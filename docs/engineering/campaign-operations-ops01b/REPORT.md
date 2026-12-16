# OPS01B — report: campaign reliability closure B1–B8

**Status:** complete, stopped at **Gate OPS01B** (owner review). SD05 and A05A were not started.
**Policy:** `docs/research/CAMPAIGN_OPERATIONS.md` 2.1.0 (§15.7, §16, §17). **Tool:** `tools/campaign/`, digest
`e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`. Verification details: `VERIFY.md`; evidence labels:
`evidence/README.md`.

## 1. Before and after, item by item

"Before" is the OPS01A tool (`efc24c83…`, identical to the installed snapshot at the start): the review probes, run
unmodified, reproduced the brief's Appendix B byte for byte (`evidence/repro/`), and the frozen tests failed (41 failures +
3 errors; `evidence/baseline-failures/`). "After" is the candidate, through the frozen tests (simulated systemd where
stated) and the real-unit acceptance (injected faults where labelled).

| Item | Before (reproduced) | Fix | After (verified) |
|---|---|---|---|
| **B1** relaunch bound | 7 failed relaunches at a limit of 5: still `running`, no restart history, no escalation; only an error line in the pass log | each relaunch persisted (`launching`) under the store lock before `systemd-run`, then `started` / `failed` / `interrupted`; all count toward the limit on the dead and hung paths; exhaustion escalates, notifies a blocker, fails the campaign and drives the ownership-verified safe stop or the critical path | unit tests (4); s25a: exactly 5 failed attempts and 5 injected failures, no sixth, escalation, blocker, safe stop completed, worker gone, no open reservation; s25b: `failed, failed, started`, no escalation; s25c: the pass that died after recording counts (`interrupted`); s25d: hung supervisor stopped, 5 attempts, escalated |
| **B2** uncertain launch | a successful start followed by a failed property read: attempt erased, the 80-unit reservation settled at 0, campaign failed, watchdog idle with no query | `systemd.start` separated from the property read; a launch id and the wrapper's `started.json` (with `$INVOCATION_ID`) as launch evidence; `starting`/`uncertain` attempts keep their reservation and are resolved only from systemd plus evidence; zero only for a definite error or an absent unit without evidence after the grace; never adopted by unit name, prefix or PID; a failed read is a bounded query failure (`launchQueryFailSeconds`, then critical) | unit tests (8); s26a post-start read failure → uncertain → adopted, one settlement; s26b definite non-start → released at 0, failed `launch`; s26c timeout after start → uncertain → adopted; s26d supervisor dies before identity capture → watchdog relaunch → adopted from evidence; s26e foreign unit under the name → critical, never touched, resume refused, resolved after the owner stops it, charged once; s26f worker ended during failed reads → finalized from exit evidence |
| **B3** ledger meaning | contradictory, emptied or deleted ledger after 80 of 100 spent → `check` ok and a fresh 100 admitted | replay checks every settlement against its reservation, actual use and telemetry rule, and job binding; the witness `budget.witness.json` (records, bytes, prefix hash, last id) detects truncation, deletion and rollback; legacy ledgers stay readable, never witnessed | unit tests (10), including 8-process concurrency and an interrupted append; all acceptance ledgers witnessed |
| **B4** checkpoint tail | a deleted record → the gate passed, job 2 rerun, 7 charges for 6 jobs (spent 70) | the supervisor's high-water mark `MT_CHECKPOINT_EXPECT_DONE`; the verifier checks records against completed reservations both ways and reports `done`; record before settle | unit tests (7); s27a lost tail → fails closed before attempt 2 (3 reservations, spent 30); s27b valid interruption → 6 distinct jobs, 60 evaluations, ledger closed |
| **B5** inputs | duplicate `--amount` → 120 then 0 recorded as 0; 95 GiB free with peaks −10 and NaN → admitted (WARN / OK) | duplicates refused at the CLI and every JSON boundary (a duplicated usage counter is malformed telemetry); `diskPeakGiB` finite and ≥ 0 everywhere; invalid input exits 2, distinct from the resource refusal 77; thresholds 100/120 GiB kept | unit tests (8): 95 GiB with 0 → 77, −10/NaN/inf/… → 2; s28a init refused; s28b helper exit 2, worker stops, no job, failed (integrity) |
| **B6** gate accounting | a gate state with an open incident and remaining −20 → `complete` | the gate refuses unresolved launches or attempts (failed), an unreadable ledger (failed), open reservations, open incidents and any cap breach, acknowledged or not (blocked), before any terminal record, success notification or handoff state; success appends a `close` record after which the ledger refuses changes | unit tests (11); s28d exact cap → complete, `close` last, later reserve exit 3; s28e malformed → blocked, complete after acknowledgement; s28f breach → still blocked after acknowledgement |
| **B7** elapsed time | a 0.20 s job reported 0.05 s (clipped to its reservation) | monotonic measured time, rounded to 1 µs, never clipped | unit tests (3): 0.20 s vs 0.05 s → ≥ 0.20 s reported, incident, admission stopped; ordinary under-budget job settles its measured time; s28c (1.0 s vs 0.2 s) → blocked, no terminal record |
| **B8** handoff | `verify_zip` checked CRC only (a ZIP disagreeing with its own SHA256SUMS passed); any name accepted for a partial handoff; §16 lacked naming, limitation and fresh-extraction rules | §16 items 1–8 (distinct non-overwriting names, verification on fresh extraction, exact limitation and smaller parts, ready ≠ attached); `verify_zip` extracts and checks every member against `SHA256SUMS`/`MANIFEST.tsv`; names per kind; a delivered path never re-registered with other bytes | unit tests (3); s24 (amended A2): a manifest-mismatched ZIP fails the gate with no handoff state |

## 2. Reproduced, fixed, disproved, skipped, open

- **Reproduced:** all eight items, on the archived OPS01A tool (probes byte-identical to Appendix B) and by the frozen
  tests on the baseline.
- **Fixed:** B1–B8 as above, with the smallest changes to the existing modules; no new service or dependency.
- **Disproved / already correct:** the definite non-start path of B2 already released a reservation at zero correctly
  on the baseline; it is kept as a regression guard. Nothing else was already resolved.
- **Skipped (not authorized or not applicable):** a real reboot or logout; phone or off-host notification; the full
  `npm test` and Strategy Lab e2e (no TypeScript change; parts read market data); any market data, backtest or GPU
  evaluation.
- **Open / limitations:**
  - real host-reboot recovery remains unverified (owner decision; s08 simulates it);
  - after a rollback to 2.0.0, the 2.0.0 reader reports the ledgers of *finished* 2.1.0 campaigns as corrupt (unknown
    `close` record); active campaigns are unaffected (`ROLLBACK.md` §3);
  - the frozen `test_ops01b.py` has two unused imports, left as frozen;
  - SD05/A05A runners and adapters do not exist yet; each must pass its own checkpoint (verifier `done` contract), budget,
    progress, storage and integration checks before launch (policy §15.7; no new infrastructure project).

## 3. Synthetic validation versus production observation

- **Synthetic (simulated or injected):** every failure path above — relaunch failures, uncertain launches, foreign
  units, lost tails, bad inputs, gate refusals, overruns — was exercised either in-process (unit tests, simulated
  systemd) or on disposable `mtcacc*` units with test-only faults at declared boundaries. None of these failures has been
  observed occurring naturally on Apollo.
- **Production observation:** the replacement watchdog on the production root (no campaign present): three successful
  passes from the 2.1.0 snapshot (§4). It shows that 2.1.0 is installed and passes, not that it has handled a real
  failure.
- **Missing evidence:** a naturally occurring systemd failure, a real reboot, a real study runner under 2.1.0, and the
  owner's confirmation of the attached ZIP's bytes on their side.

## 4. Branches and deployment

| Ref | State |
|---|---|
| Task branch `engineering/campaign-operations-ops01b` | all commits pushed (verified by `git ls-remote`); reports, evidence and the handoff ZIP; never force-pushed |
| `main` | `b0129ece` (fast-forward from `12cc9711`): tool, tests, policy 2.1.0, docs and compact provenance (25 files) |
| `research/multi-security-d1-pool` | `8ec0c924`: merge `22a6e687` of `main` plus the study's living roadmap and recovery files; seals, checksums, SD04 code digest and the GPU compat digest unchanged |
| Production watchdog | **deployed**: snapshot `.tools/e566dae3817bd59c`; one enabled, active timer; three successful passes 18:27:40Z, 18:28:41Z, 18:29:42Z; OPS01A snapshot kept for rollback (`VERIFY.md` §10) |

## 5. Scope confirmations

No reboot, logout, shutdown, suspend or user-manager restart. No market data, backtest, optimization or GPU evaluation
(only read-only `nvidia-smi` telemetry and source-only checks). No change to trading logic, scientific code, the
evaluator, search design, eligibility rules, budgets, data boundaries or seals: no file under `src/`, `config/`,
`research/` (except the study's living `ROADMAP.md` and `RESEARCH_RECOVERY.md`) or `package*.json` changed. No external
notification, credential, new service, dependency or spending. No force push or history rewrite; the owner's checkout
was not switched. Faults were injected only into disposable test roots and `mtcacc*` units. SD05 and A05A were not
started.
