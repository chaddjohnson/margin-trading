# OPS01B — verification

Candidate: branch `engineering/campaign-operations-ops01b`, commit `9d856cb0476680da2960c1ffedf20666da7acadc` (tool
digest `e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`, policy 2.1.0), from `main` `12cc9711`
(tool digest `efc24c83…`, policy 2.0.0). Evidence paths are relative to `evidence/`; labels (real / injected /
simulated) are explained in `evidence/README.md`.

## 1. Acceptance on real systemd units (the recorded run)

`python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence docs/engineering/campaign-operations-ops01b/evidence/acceptance --parallel 29`,
run `20261216T181234Z`, 18:12:34Z–18:16:07Z, HEAD `9d856cb0`, tool digest `e566dae3…`, Python 3.14, Node 24.21.0, boot
`e3c1c36e…`: **29 scenarios pass, 183 checks, 0 failed; units left after the run: none**
(`acceptance/acceptance-matrix.json`, `run.output.txt`, `run.exit.txt` = 0).

| Group | Scenarios | Checks | Result |
|---|---|---|---|
| OPS01 + OPS01A (unchanged) | s01–s16, p1, s17–s23 | 154 | pass |
| s24 amended (A2: handoff manifest + negative control) | s24 | 5 (4 original + 1) | pass |
| OPS01B new | s25 (B1), s26 (B2), s27 (B4), s28 (B5/B6/B7) | 24 for the matrix's 18 rows | pass |

OPS01A's 25 scenarios carried 158 assertions; here they carry 159 (A2 adds one). The production-interval watchdog
demonstration `p1` (heartbeat 15 s, watchdog 60 s) is kept unchanged and passes. Every frozen matrix row is matched by a
passing check (s25a 3 checks; s26a, s26e, s28e, s28f 2 each; `AMENDMENTS.md` errata).

**Fixture end states before cleanup** (`checks/fixture-end-states.txt`, from the collected evidence with the
candidate's own ledger reader): 96 fixture campaigns — 46 complete, 32 failed, 12 blocked, 5 created (refused at
`start`, by design), 1 stopped. No critical state left unresolved (s19's two and s26e's were resolved by the scenario's
simulated owner action). Open reservations remain only in `s18-contention` (3: the six concurrent CLI reservations of
the contention test, 3 admitted, on a campaign that is never started) and the deliberately damaged `s18-corrupt` ledger.
Every such state was intentional and recorded; the run then stopped its `mtcacc*` units (none left) and removed its
temporary root. Nothing on the production root was created.

Development runs before the recorded one (failed trials preserved, causes and harness corrections with their effect on
assertions): `acceptance-dev/`, `AMENDMENTS.md`. None changed an assertion.

## 2. Requirement → test traceability

| Item | Frozen unit tests (`tests/test_ops01b.py`) | Real units | Code |
|---|---|---|---|
| B1 relaunch bound | `B1RelaunchBoundTests` (4): failed relaunches persisted, bounded at 5, escalated; interrupted pass counted; transient failure then recovery; hung path bounded | s25a–d (injected) | `watchdog.py` `_relaunch`, `_restart_allowed`, `_close_interrupted` |
| B2 uncertain launch | `B2UncertainLaunchTests` (8): post-launch read failure, definite non-start (0), timeout, no adoption by name, adoption by evidence, foreign replacement critical and untouched, ended → settled once, unsupervised uncertain attempt stopped by evidence | s26a–f (injected) | `supervisor.py` `launch_attempt`, `resolve_launch`, `query_failed`, `reconcile`; `attempt.py` launch evidence; `safestop.py` `recover_identity` |
| B3 ledger meaning, witness | `B3LedgerTests` (10) | s18 (all ledgers witnessed), s27, s28 | `budget.py` replay meaning checks, `budget.witness.json` |
| B4 checkpoint tail | `B4CheckpointTailTests` (7), incl. the valid interrupted case: 6 distinct jobs, 60 evaluations | s27a (damage → fail closed), s27b (6 jobs, 60) | `supervisor.py` high-water mark, `verify_checkpoint`; `fixtures/worker.py` verifier |
| B5 inputs | `B5InputTests` (8), incl. 95 GiB free with peaks 0 (refusal, 77), −10 and NaN (invalid input, 2); thresholds 100/120 GiB kept | s28a, s28b | `util.py`, `manifest.py`, `campaign.py` `disk-admit`, `supervisor.py` admission |
| B6 gate accounting | `B6GateTests` (11) | s28d–f, s27b | `budget.py` `gate_close`/`close`; `supervisor.py` `gate` |
| B7 measured time | `B7ElapsedTimeTests` (3): 0.20 s job, 0.05 s reserved → real time, incident, admission stopped; ordinary under-budget settlement; monotonic, never clipped | s28c (1.0 s vs 0.2 s) | `fixtures/worker.py` |
| B8 handoff | `B8HandoffTests` (3): policy §16 phrases, manifest verified on extraction (CRC not enough), names per kind and no overwrite | s24 (A2) | `supervisor.py` `verify_zip`, `handoff_name_problem`; policy §16 |

## 3. Unit tests

`python3 -B -W error::ResourceWarning -m unittest -v test_ops01a test_campaignops test_ops01b` (cwd `tools/campaign/tests`):
**115 tests, OK** (`checks/unit-tests.output.txt`). The README's `python3 -I -B -m unittest discover -s
tools/campaign/tests` from the repository root also gives 115, OK. Before the fix, the frozen `test_ops01b.py` gave 41
failures and 3 errors with 10 regression guards passing (`baseline-failures/`).

## 4. End-to-end example

`python3 -I -B tools/campaign/examples/run_example.py`: complete at Gate EXAMPLE, including the bounded heap-OOM memory
retry and the ledger close; its root removed; 0 `mtcex*` units before and after (`checks/example-campaign.output.txt`).

## 5. Static checks and compatibility

- **Static check** (OPS01A's stdlib checker, reused unchanged): 26 files, 2 findings — `shutil` and `SS` imported but
  unused in the frozen `tests/test_ops01b.py`, left unchanged because the file is frozen. Product code: 0 findings
  (`checks/static-check.output.txt`).
- **Manifests across versions** (`checks/compat-probe.output.txt`): the 2.0.0 snapshot accepts 98 of the run's 99
  manifests (refusing only s11's deliberately oversized one) and a manifest with the new `monitor` keys; 2.1.0 refuses
  the same one plus `s28a-bad-peak` (B5). 2.1.0 accepts all 28 manifests of OPS01A's official run.
- **Ledgers across versions** (`checks/ledger-rollback-probe.output.txt`): the 23 ledgers without a gate `close` record
  get identical verdicts from 2.0.0 and 2.1.0; the 45 closed ledgers are reported corrupt by the 2.0.0 reader
  (unknown record kind `close`), fail closed. Effect and handling: `ROLLBACK.md` §3.

## 6. GPU policy, enforcement and pins (unchanged)

| Check | Result | Evidence |
|---|---|---|
| `node --no-maglev --experimental-transform-types src/gpu-backend/compat.ts --digest`, before / after | `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86` both times | `baseline/compat-digest-before.txt`, `checks/compat-digest-after.txt` |
| Pinned files `config/gpu-backend/acceptance.json`, `package.json`, `src/gpu-backend/tests/policy.test.ts` | `sha256sum -c` OK | `checks/pinned-files-after.check.txt` |
| `node --no-maglev --experimental-transform-types --test src/gpu-backend/tests/policy.test.ts` (with the MERGE GATE) | 11/11 pass | `checks/policy-test.output.txt` |
| Changes under `src/`, `config/`, `package*.json`, `tsconfig.json`, `research/` against `main` | none | `git diff --name-only origin/main HEAD -- …` (0 files) |

## 7. No market data, no GPU evaluation, no external notification, no host disruption

- **Market data: none read.** The worktree's `data/` holds only the tracked `partitions.json` (no market data); the fixtures generate synthetic data; the only TypeScript run
  was the policy test and `compat.ts --digest` (source files and the acceptance record).
- **GPU: zero evaluations.** The only GPU contact was the read-only `nvidia-smi` VRAM telemetry used for admission.
- **Notifications:** loopback sinks only; no owner sink is configured.
- **No reboot, logout, shutdown, suspend or user-manager restart**; host restarts were simulated (s08). Only `mtcacc*` and
  `mtcex*` units were started or stopped by the tests; the production watchdog and root were untouched by testing.
- **Not run:** the full `npm test` and Strategy Lab e2e (no TypeScript change; parts read market data); a real reboot;
  phone delivery.
