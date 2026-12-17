# Acceptance scenario s10 — intermittent failure (investigation, 2026-12-16/17 UTC)

**Result.** The full 2.2.0 acceptance matrix (`acceptance-2.2.0/`, `--parallel 6`, 23:45–23:52Z): 28 of 29 scenarios
pass (180 checks, 1 failed); `s10` failed. Standalone reruns of `s10`:

| Tree | Runs | Pass | Fail | When the failures happened |
|---|---:|---:|---:|---|
| 2.2.0 (this branch) | 10 (+ the matrix run) | 7 | 3 (+1 in the matrix) | 23:50 (matrix), 23:55 (rerun 2), 00:04 (rerun 6); reruns 7–11 all pass |
| 2.1.0 baseline (`b0129ece3`, `git archive` of tools/campaign + tools/storage) | 11 (interleaved with the 2.2.0 reruns from 00:00) | 11 | 0 | — |

Evidence: `acceptance-2.2.0-s10-rerun{1,2,5..11}/`, `s10-baseline-2.1.0/run{1..11}-acceptance-matrix.json`.

**Mechanism (identical in every failure).** `pause --now` or `stop` sends SIGTERM to the synthetic worker
(`fixtures/worker.py`) while it is inside its atomic job write (`open(tmp) → write → fsync → chmod → os.replace`,
`worker.py:87–93`; it installs no SIGTERM handler). The interrupted write leaves `job-000N.json.tmp-<pid>`; on resume
the stage's checkpoint verifier refuses it (`"unexpected file … (an interrupted write)"`) and the campaign fails
closed (`integrity`), so the scenario's 90 s wait for `complete` times out. The fail-closed outcome is the designed
(OPS01B B4) behaviour; the scenario assumes the signal lands between two writes.

**Relation to 2.2.0.** No file on this path changed: `git diff b0129ece3 -- tools/campaign/fixtures
tools/campaign/campaignops/attempt.py tools/campaign/campaignops/systemd.py` is empty, `cmd_stop`/`cmd_pause` are
unchanged, the 2.2.0 additions to `start`/`resume` only check the admission lock (never held in these roots), and the
supervisor change runs only at the gate. The CLI's `status --json` takes 78 ms against 75 ms (11-run medians). The
signal's phase relative to the 1-second job cycle is set by the scenario's status polling, the CLI and the supervisor's
reaction, and the window's width by `fsync` latency on ext4 (`~/.cache`) — both depend on host I/O; the failures
cluster in the period when this session's cleanup verification and another session's work were running.

**Not established.** Whether the rate difference (3/10 against 0/11; two-sided p ≈ 0.09) is chance or a small
timing effect. It is reported as an open item for the integration review, not as pre-existing. A robust fix lies
outside this assignment and was not made: either the fixture finishes its in-flight atomic write on SIGTERM (as real
runners finish and seal the current job), or the scenario accepts either outcome (resume completes, or fails closed
naming the interrupted write). No assertion was changed.

**Concurrent acceptance runs.** Another session (SD05, branch `engineering/campaign-operations-sd05-f1f3`) ran the same
acceptance runner from its own tree with the same unit prefix `mtcacc` (`run1` 23:42:01–23:45:34Z, overlapping the
first minutes of this matrix; `run2` from 00:15:30Z, after the last rerun here). Neither overlaps the standalone
failures at 23:55 and 00:04Z, so a unit-name collision does not explain them; the shared unit namespace of concurrent
acceptance runs is itself worth fixing (a per-run prefix).

**Later evidence.** The full matrix on the integration tree (2.1.1 + 2.2.0, `acceptance-integration/`, 00:23–00:28Z,
`--parallel 6`) passed all 31 scenarios including s10; the other session's 2.1.1 runs (23:42Z, 00:15Z) also passed s10.
On this tree s10 has now passed 8 of the last 8 standalone runs and the integrated matrix. The failure remains a real,
timing-dependent fixture race worth fixing, not a 2.2.0 regression shown by the evidence.
