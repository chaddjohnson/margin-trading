# Host tests of the candidate campaign tool (brief §3D)

All runs used **disposable systemd user units only**: the harness's own prefix `mtcacc`, its own slices and transient watchdogs, under `~/.cache/mt-campaign-acceptance/`. Nothing was installed. The production watchdog (snapshot `6726b14b0120aa4c`) and the production campaign root were not touched.

Every run was low priority (`nice 10`, `ionice -c3`), and every run ended with **no unit left** (`units left []`). There was no artificial load, no guest inspection and no service restart. Times are UTC, from the clock.

## Runs

| Run | Candidate tool digest | Acceptance (33 scenarios) | RF1 | HG-2 scenario (s32) | Evidence |
|---|---|---|---|---|---|
| Pass 1, unrepaired (HEAD `427c6f61f`), 00:55–01:07Z | `902fdb8d…` | 31 PASS, **2 FAIL** (s08, s32) | PASS (15 checks) | **FAIL** (3 of 16 checks) | `evidence/pass1-unrepaired/` |
| Pass 2, repaired, 01:07–01:19Z | `9dce154c…` | 32 PASS, 1 FAIL (s08, one check, see T3) | PASS (15) | PASS (16) | `evidence/pass2-repaired/` |
| Pass 2b, s08 alone after T3, 01:19–01:23Z | `9dce154c…` | s08 PASS (14 checks) | n/a | n/a | `evidence/pass2b-s08-after-T3/` |

Commands, run from the worktree root:
- `python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR [--only s08]`
- `rf1_regression.py --evidence DIR`
- `hostguard_scenario.py --evidence DIR`

## Findings and repairs (ER-26)

Each defect was frozen as a failing unit test **before** the repair. That test fails on the unrepaired code and passes after the repair; outputs are in `evidence/*-frozen-before-repair.output.txt` and `*-after-repair.output.txt`.

1. **W1, watchdog start race** (`campaignops/watchdog.py`; also present in the installed `6726b14b`).
   - What happened: in pass 1, s08 failed because a watchdog pass landed between `start` writing `running` and the supervisor's launch. The pass saw no supervisor and counted a restart.
   - Repair: a pass now returns `start-settling` when all of these hold: state reason `started`, no invocation, no heartbeat, and inside the heartbeat-stale window.
   - Unchanged: a campaign past the window, or one that was resumed, is relaunched exactly as before.
   - Tests: `tools/campaign/tests/test_a05a_eng2_host.py` (3 tests; the first failed before the repair).
2. **HG-2 teardown race** (`campaignops/supervisor.py`, the candidate's host guard).
   - What happened: in pass 1, s32 B failed because the attempt's cgroup was gone before the supervisor recorded the end. The guard re-read a status that could never change and treated it as telemetry loss.
   - Repair: when the cgroup is gone and the attempt's own wrapper `exit.json` (verified launch evidence, same launch id) records the end, the guard observes the attempt as ended.
   - Unchanged: a foreign exit record, or a live cgroup, still fails closed.
   - Tests: `tools/campaign/tests/test_hostguard_hg2.py` (3 tests added; the race test failed before the repair).
3. **T3, a test-side read race** (`tools/campaign/acceptance/run_acceptance.py`; outside the tool's release digest).
   - What happened: in pass 2, s08's check "missing watchdog detected by the supervisor and notified" read the notifications file once, at the event. The notification was queued 5 ms later (01:09:14.375Z vs 01:09:14.380Z).
   - Repair: the check now waits up to 10 s for the notification. The assertion is unchanged. Recorded in `../regressions/AMENDMENTS.md` T3.
   - Result: s08 then passed alone on the same candidate (pass 2b).

## Release state

| Item | State |
|---|---|
| Production watchdog | `6726b14b0120aa4c`, unchanged, protecting existing work |
| Candidate snapshot (HG-2, F1, W1, HG-2 teardown) | digest `9dce154c98434a88…`, **not installed** (D5) |
| Campaign suite on the candidate | 264 OK (2 opt-in real-systemd skips) |
| Compatibility | Both repairs only narrow failure paths: a start pass that used to count a restart now waits; a teardown that used to fail closed now completes on verified evidence. Manifests, state files and CLI are unchanged |
| Rollback | Keep `6726b14b` installed; the candidate would be installed as a new snapshot by the controlled upgrade procedure, with `6726b14b` kept for rollback |
| Needs | Owner approval of the release (`../NEXT.md` R1). Until then, production campaigns, including this continuation's own handoff campaign, run on `6726b14b` |

## Not verified (deferred)

These were not exercised: a real host reboot, production units, a real GPU-server child, and off-host notifications.
