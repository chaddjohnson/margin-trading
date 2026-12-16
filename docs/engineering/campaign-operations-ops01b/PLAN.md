# OPS01B — gap analysis, invariants and frozen regression plan

Written before any production edit (brief §2). Baseline: `origin/main` `12cc9711d`, tool digest
`efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78` (= the archived OPS01A snapshot = the installed
production snapshot). Probe evidence: `evidence/repro/probes-baseline.stdout.txt` (byte-identical to the brief's
Appendix B). The probes simulate systemd (F3), build a gate state directly (terminal probe) and use CPU-only timing;
they show possible failure paths, not incidents that happened on Apollo.

Frozen artefacts (hashes in `evidence/frozen/FROZEN.sha256`, taken before the first production edit):

- `tools/campaign/tests/test_ops01b.py` — assertion-based conversion of every probe case plus the B1–B8 unit tests
  (systemd simulated where stated; everything else real files and real subprocesses).
- `ACCEPTANCE_MATRIX.md` — the real-unit scenarios (s25–s29) and the amended s24, with their assertions.

Labels used everywhere: **simulated** (systemd answers mocked in-process), **injected** (a real unit or process with a
test-only fault at a declared boundary, `MT_CAMPAIGN_TEST_FAULTS`), **real** (real units, real processes, no fault).

## B1 — failed supervisor relaunches are not bounded

| | |
|---|---|
| Source | `campaignops/watchdog.py` `check_campaign`: `launch_supervisor(...)` runs first and `_record_restart(...)` only after it returns (dead path, lines 169–171; hung path 217–220). `_restart_allowed` counts `status.watchdog.restarts`, which only successful launches append to. |
| Failure evidence | Probe "F3 restart limit 5": 7 failed launches at simulated 60 s intervals, state `running`, restart history `None`, critical `None`; the pass log holds only `error: SystemdError`. |
| Invariant | Every relaunch attempt is persisted (under the store lock) **before** the launch is issued and counts toward `supervisorRestartLimit` in the rolling window whatever its outcome (started, failed, exception, timeout, interrupted pass). With a limit of 5, no sixth relaunch in the window. Exhaustion: `watchdog-escalation` event, local `blocker` notification, campaign `failed` (no new work), and the existing ownership-verified safe stop or the unresolved critical state for a running attempt. Same for the hung-supervisor path. An already-running supervisor found at launch time is not a launch and is not counted. |
| Tests | `test_ops01b.B1*` (simulated): 7 passes with persistent failure → 5 launches, 5 failed records, escalation, notification, critical/safe stop; an interrupted pass (BaseException inside the launch) counts; transient failure ×2 then recovery → 3 launches, running, no escalation; hung path with failing relaunch → bounded, recognized unit stopped, escalation. Real: s25 (injected launch failures with a live worker; transient recovery; watchdog exit after the record; hung supervisor). |

## B2 — an uncertain worker launch is treated as a failed one

| | |
|---|---|
| Source | `campaignops/systemd.py` `launch()` = `systemd-run` then `show()` in one call, so a failing property read is indistinguishable from a failed start (`_run` raises `SystemdError` for a timeout too). `supervisor.py` `launch_attempt` on any `SystemdError`: attempt `ended`, `current` cleared, reservation settled at **0** (`not-started`), campaign failed closed. `reconcile()` adopts a running `starting` attempt by its unit name alone (lines 235–244). `safestop.ownership` needs a recorded InvocationID. `safestop.finalize` ignores a usage report. |
| Failure evidence | Probe "F3 ambiguous launch": `failed`, `current None`, spent `{requestedEvaluations: 0}` after an accepted start, watchdog `idle` with 0 unit queries. |
| Invariant | A start is *proven not to have executed* only when `systemd-run` returned a definite error (not a timeout) or the unit is absent/inactive, **and** the attempt left no launch evidence (`started.json`, written by `run-attempt` before it spawns the stage command, carrying the attempt's `launchId`, `$INVOCATION_ID`, boot id, campaign, stage and attempt). Only then is the reservation released at zero. Anything else keeps the attempt (`state: uncertain`), its expected identity (`launchId`, unit, boot) and its open reservation until reconciliation, which runs on every supervisor loop and start with bounded waits: running + matching evidence → adopt; running + mismatching evidence → critical (never touched); running without evidence after the grace → critical; ended with evidence → finalized normally (usage report if trustworthy, else the reservation charged in full, once); repeated query failures beyond the bound → critical. Ownership is never inferred from a unit name, prefix or PID. The safe stop accepts an identity proven by launch evidence. Initial heartbeat grace and the 60 s watchdog interval are unchanged. |
| Tests | `test_ops01b.B2*` (simulated): post-launch query failure keeps `current`, the attempt and the open reservation, campaign not failed; definite non-start → zero release, fail closed `launch` (passes on the baseline too: regression guard); `systemd-run` timeout → uncertain; adoption only with matching evidence; running without evidence → critical; foreign replacement → critical; ended with evidence → one charge; unsupervised uncertain attempt → ownership via evidence → safe stop. Real/injected: s26 a–f (post-launch read failure, definite non-start, ambiguous timeout, supervisor exit before identity capture, foreign replacement, confirmed termination while queries fail). |

## B3 — the ledger is syntactically, not semantically, validated; lost history is invisible

| | |
|---|---|
| Source | `campaignops/budget.py` `_replay` validates each amount but not `charged` against reservation/actual/telemetry; a settle's `job` is not compared with its reservation's; `_read` treats a missing or empty file as an empty ledger. |
| Failure evidence | Probe "F1 contradiction / empty / missing": after 80 of 100 spent, each fault gives `check() == ('ok', '')` and a fresh reservation of 100 is accepted. |
| Invariant | Under the ledger lock, every `settle` must equal the settlement derived from its reservation, `actual`, `invalid`, `conflicting` and telemetry (`reported`/`partial`/`missing`/`malformed` rules, malformed ≥ reservation and ≥ every stated value), with the reservation's job; every `reconcile` charges exactly the reservation with telemetry `missing`; every `reserve` states every capped counter; duplicates and double closes stay LedgerCorrupt. A small witness file `budget.witness.json` (records, bytes, sha256 of that prefix, last id; written atomically after every append, and before the first one) detects deletion, zeroing and rollback to an older valid boundary. Exactly one complete, valid record beyond a matching witness prefix (an interrupted append→witness pair, including the first mutation) is caught up deterministically and recorded in the witness; anything else is LedgerCorrupt with the evidence in the message; nothing is repaired. Campaigns initialized by 2.1.0 carry `identity.ledgerWitness: 1` (witness required even if both files vanish); a standalone ledger gets its witness at first use; a legacy ledger (no flag, no witness) keeps 2.0.0 semantics and never gets a witness written behind an older snapshot's back. Duplicate JSON keys anywhere in a ledger line are LedgerCorrupt. Acknowledgements never create headroom (unchanged). |
| Tests | `test_ops01b.B3*`: the three probe faults; witness-flagged campaign with both files deleted; valid-prefix truncation; inconsistent charges (charged ≠ actual, telemetry lie, reconcile below reservation, job mismatch, reservation missing a capped counter, duplicate key); interrupted append (one record caught up; a two-record rollback refused); first use, clean restart, idempotent retry; 8-process concurrent reservations (exactly 5 of 10 admitted under cap 50, witness = ledger); legacy ledger readable and never witnessed. |

## B4 — a lost checkpoint tail is accepted as a valid shorter prefix

| | |
|---|---|
| Source | `supervisor.py` `checkpoint_gate` only checks that files exist and the verifier's exit code; `fixtures/worker.py` `verify` checks contiguity and that each record's reservation is settled, never that every *completed* job still has its record; the worker settles before it writes the record. |
| Failure evidence | Probe "F2": job 2's record deleted after three settled jobs → gate `True True`; the resume re-ran job 2; final verifier ok with 7 charged reservations for 6 jobs (spent 70). |
| Invariant | The verifier compares surviving records with (a) durable completion evidence — every reservation of this stage's jobs settled `complete` must have its record, bound to that job and reservation; a job may be completed only once — (b) prior verified progress — `MT_CHECKPOINT_EXPECT_DONE`, the supervisor's high-water mark of checkpointed progress (`done` of `checkpoint` progress records and earlier verified `done`) — and (c) job-level accounting (record charge = settled charge; a reconciled-in-full reservation is accepted as a conservative charge of a completed job). It reports `done`. The supervisor refuses a continuation or acceptance whose verifier reports less than the high-water mark or no `done` once progress was checkpointed (contract 2.1.0). The fixture writes the record before it settles, and measures; an interrupted charge (reserved/reconciled, no record) is never completion. |
| Tests | `test_ops01b.B4*`: the probe case stops before any relaunch or new reservation (gate refuses; the worker's own resume check refuses); two trailing records lost; no-ledger stage caught by the high-water mark; a final record rebound to another job's reservation; the valid interrupted case completes 6 distinct jobs for 60 evaluations; kill between record and settle → reconciled charge, no rerun; kill between reserve and record → interrupted reservation charged, job rerun, cost kept (70). Real: s27. |

## B5 — ambiguous budget arguments and invalid disk estimates

| | |
|---|---|
| Source | `campaign.py` `_amounts` builds a dict (a duplicate `--amount` overwrites); `disk_admit` takes `--peak-gib` as `float` (NaN, negatives accepted); `manifest.normalize` never validates `diskPeakGiB`/`diskReserveGiB`/`diskWarnGiB`; `preflight`/`resource_admission` use `(peak or 0)`; `json.load` keeps the last duplicate key; `fixtures/worker.py` stops only on exit 77. |
| Failure evidence | Probe "F1 duplicate CLI amount": exit 0, ledger ok, spent 0 (120 then 0 → 0). Probe "F6": 95 GiB free, peaks 0/−10/nan → 77 / **0 (WARN)** / **0 (OK, nan B)**. |
| Invariant | Duplicate counter names: `reserve` exit 2, nothing recorded; `settle` exit 2 after recording a `malformed` settlement charging the maximum of every stated value and the reservation, with the raw values kept (incidents opened). Duplicate JSON keys refused at the manifest, ledger lines, usage reports, the `helper progress --json` input and the CLI JSON boundaries. `diskPeakGiB` must be a finite non-negative number (not a boolean, not null) at the manifest, preflight, stage admission and `disk-admit`; `diskReserveGiB` ≥ 100 and `diskWarnGiB` ≥ max(120, reserve), finite. Invalid input exits 2 (`INVALID INPUT`), a resource refusal 77 (`REFUSED`); only exit 0 lets the fixture start a job; any other nonzero result stops it (70; 77 at a safe point). |
| Tests | `test_ops01b.B5*`: CLI reserve/settle duplicates; JSON duplicate keys (manifest init, ledger, usage, progress helper); `disk-admit` at 95 GiB with 0 → 77, −10/nan/inf/true/""/abc → 2; positive controls 250 GiB → 0 OK, 115 GiB → 0 WARN; manifest validation; stage admission with a bad legacy peak fails closed without launching; the fixture stops on 2 even with `--ignore-stop`. Real: s28 (disk refusal vs bad input inside a stage; runtime safe stop and escalation remain covered by s23). |

## B6 — the terminal gate does not enforce accounting

| | |
|---|---|
| Source | `supervisor.py` `gate()`: `budget.totals()` only for a corrupt ledger; open incidents, cap breaches, open reservations and unresolved launches are not checked; `terminal.json`, `handoff-pending` and the `delivery-complete` notification follow unconditionally. |
| Failure evidence | Probe "F1 isolated gate": `complete` with an open incident and `remaining −20`. |
| Invariant | Immediately before publication, under the ledger lock: the ledger replays (else failed, integrity); every reservation recorded in the campaign's attempts exists and is closed; no open reservation; no unacknowledged incident (else blocked, budget); no counter committed above its cap, acknowledged or not (blocked); no attempt left `starting`/`uncertain`, no `current`, no active safe stop, no unresolved critical state (failed). On success the gate appends a `close` record (snapshot of the totals) in the same lock; after it every reserve/settle/charge/acknowledge is refused, and a restarted gate accepts only an identical snapshot. On rejection: no `terminal.json`, no `delivery-complete`, no handoff-ready marker; the blocker names `handoff register --kind partial|blocked`. Acknowledged incidents within the caps keep the existing owner-decision procedure. |
| Tests | `test_ops01b.B6*` (direct): exact-cap completion (close record; later mutations refused), uncapped, real overrun open / acknowledged within cap / acknowledged beyond cap, missing telemetry, malformed telemetry, open reservation, ledger deleted, reservation missing from the ledger, unresolved launch. Real (through supervision): s28. |

## B7 — the fixture clips elapsed time to the reservation

| | |
|---|---|
| Source | `fixtures/worker.py` line 409: `min(v, round(wall, 3))` with `time.time()`. |
| Failure evidence | Probe "F1 fixture time clipping": a 0.20 s job reported `gpuJobSeconds 0.05`, check ok. |
| Invariant | The fixture reports `time.monotonic()` elapsed time of the job (rounded to 1 µs), never clipped; an overrun opens the incident and stops further admission; an ordinary job settles its measured time below the reservation. Caps are never loosened. |
| Tests | `test_ops01b.B7*`: 0.20 s with 0.05 s reserved → reported ≥ 0.20 s, overrun incident, job 1 refused (exit 3); 0.05 s with 2 s reserved → reported, no incident; source check. Real: s28 through supervision. |

## B8 — the handoff policy and its checks are incomplete

| | |
|---|---|
| Source | `docs/research/CAMPAIGN_OPERATIONS.md` §16; `supervisor.verify_zip` (CRC only); `campaign.py handoff register` (no naming or overwrite rule). |
| Failure evidence | `verify_zip` accepts a ZIP whose files do not match its own SHA256SUMS (CRC is computed over the altered bytes); `register --kind partial` accepts any name; §16 has no naming, interim, size-limit or manifest-on-extraction rule. |
| Invariant | §16 (2.1.0): distinct non-overwriting names (`<task>-handoff.zip`, `<task>-partial-handoff[-N].zip`, `<task>-blocked-handoff[-N].zip`), interim deliveries numbered, earlier evidence kept; exact limitation reporting with the ZIP kept and the pending state persisted, verified smaller parts offered; ready ≠ attached; Git delivery never claimed as attachment; ZIP **and** its manifest verified on fresh extraction. `verify_zip` extracts into a temporary directory and checks every member against `SHA256SUMS` or `MANIFEST.tsv` (missing manifest, mismatch, unlisted or missing file → refused). `handoff register` enforces the name/kind rule and refuses to re-register a delivered path with different bytes. |
| Tests | `test_ops01b.B8*`: policy text, `verify_zip` positive and negative cases, register naming and overwrite refusals. `test_ops01a.HandoffPolicyTests` version assertion amended to 2.1.0 (documented in AMENDMENTS.md). Real: s24 amended (its ZIP carries a SHA256SUMS; a manifest-mismatch ZIP fails the gate). |

## Already resolved / out of scope

- Nothing in B1–B8 is already resolved on `main` `12cc9711d` (the installed snapshot is the same code). The definite
  non-start zero release (B2) already behaves correctly and is kept as a regression guard.
- No SD05/A05A adapters, no scientific code, no evaluator, no market data, no GPU evaluation.
