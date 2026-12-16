# OPS01B evidence — index and labels

Every artifact here is raw output, copied unedited. Each is labelled by what produced it:

- **real** — real code on real systemd user units, files or processes, with nothing injected (disposable `mtcacc*` /
  `mtcex*` units and temporary roots only; never the production campaign root or units);
- **injected** — a real run in which a test-only fault point (`MT_CAMPAIGN_TEST_FAULTS`, `campaignops/faults.py`) or the
  harness altered one thing; every hit is an event `test-fault-injected` labelled `injected (test-only)`, and the
  harness notes start with `INJECTED` / `REAL` / `SIGKILL` and name what was done by whom;
- **simulated** — no real system event: a fake clock, fake systemd, a mocked boot id or disk reading (unit tests; the
  host restart in s08).

| Path | What | Label |
|---|---|---|
| `baseline/` | before any change: `HEAD` (`12cc9711`), GPU compat digest `21bd4272…`, pinned files, tool digest `efc24c83…`, the OPS01A review probes as received | real (read-only) |
| `repro/` | the OPS01A review probes run against the baseline, byte-identical to the brief's Appendix B (`probes-baseline-vs-appendix-b.diff.txt` is empty: 0 bytes) | real (temporary roots, simulated systemd inside the probes as written by the reviewer) |
| `frozen/FROZEN.sha256` | the frozen tests, matrix and plan, hashed before the first production edit | real |
| `baseline-failures/` | the frozen `test_ops01b.py` on the unchanged baseline: 41 failures + 3 errors, 10 regression guards pass | real (unit tests: simulated systemd/clock where the test says so) |
| `acceptance-dev/acc-dev1…3` | development runs of s24–s28 on the uncommitted candidate (digest `a7c890a6…`), failed trials kept (`../AMENDMENTS.md`) | real + injected |
| `acceptance/` | **the recorded run**: 29 scenarios, 183 checks, all pass; commit `9d856cb0`, tool digest `e566dae3…`; `acceptance-matrix.json` (per scenario: checks, notes, commands, timings), per-campaign directories (events, ledgers, witness, attempts, faults with their hit counts) | real; injected where the scenario's notes and events say so (s25, s26, s27a damage, s28b disk reading); s08's host restart simulated |
| `checks/unit-tests.output.txt` | 115 unit tests (26 OPS01, 35 OPS01A, 54 OPS01B) | simulated + real (temporary directories; no systemd unit started) |
| `checks/example-campaign.output.txt` | `examples/run_example.py`, a complete small campaign on `mtcex*` units | real |
| `checks/static-check.output.txt`, `static_check.py` | OPS01A's stdlib static check, reused unchanged: 26 files, 2 findings, both unused imports in the frozen `test_ops01b.py` (left as frozen) | real (source only) |
| `checks/compat-digest-after.txt`, `pinned-files-after.check.txt`, `policy-test.output.txt` | GPU compat digest unchanged, pinned files OK, GPU policy test 11/11 (source and acceptance record only) | real (source only) |
| `checks/fixture-end-states.txt`, `fixture_end_states.py` | the final state of all 96 fixture campaigns of the recorded run, read from its evidence | real (read-only) |
| `checks/compat-probe.output.txt`, `compat_probe.py`, `compat-manifests-*` | manifests across versions: 2.1.0 under 2.0.0 and 2.0.0 under 2.1.0 | real (normalization only) |
| `checks/ledger-rollback-probe.output.txt`, `ledger_rollback_probe.py` | the 68 ledgers of the recorded run read by the 2.0.0 and 2.1.0 code (copies in temporary directories) | real (read-only) |
| `deploy/` | the production watchdog deployment: before/after units, snapshot verification, three passes | real (`VERIFY.md` §10) |
| `integration/`, `research-integration/` | `main` and research-branch integration checks | real (`VERIFY.md` §8–§9) |

No artifact here comes from market data, a strategy evaluation or a GPU kernel; no notification left the host.
