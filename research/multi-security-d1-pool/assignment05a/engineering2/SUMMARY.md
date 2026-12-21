# MSD1-A05A offline engineering continuation — summary (Gate A05A-ENG-READY-2)

**Final status: WAIT FOR PLATFORM EVALUATION.** All the safe offline work in the brief of 2026-12-20 is done and verified. What remains needs either the real device and data (engineering acceptance, EA) or a production release of the campaign tool. Both need the owner's separate approval (`NEXT.md`).

**Real spend: 0 requested evaluations, 0 GPU jobs, 0 GPU-job seconds, 0 market-data reads.** Every count produced by a fixture run is simulated and is labelled as such in its record.

## What was done

1. **Starting state recovered and the review reproduced** (§2).
   - Work ran in an isolated worktree from `a6ec9dd6` (= origin at start); the user's checkout stays at `b05367f0`, untouched.
   - The prior partial ZIP `d3d915e7…` was recovered exactly.
   - The review's three probes were rerun unchanged against an isolated copy, and their outputs are byte-identical to the review's.
   - 43 regressions were **frozen before any repair** (11 controls PASS; 32 defects FAIL on the old tree and on the pre-repair tree).
2. **Execution path corrected** (§3A–C): runner v2, main.ts, confirm.ts, selection.py, select.ts and guard.ts.
   - Job labels and scope now hold, and MINI vs full scheduling is bound by the approval.
   - The cpu-reference entry refuses without authority before any side effect.
   - The 29 gate checks are charged once per try. A 121 s report against 120 s is charged 121 and recorded as an incident.
   - Uncertain usage is charged conservatively, and is visible as uncertain.
   - Cumulative caps hold across invocations, and a live child deadline stops overruns.
   - Results are validated semantically before success.
   - Durable confirmation substeps make every resume exact (ER-18: no causal-detail call).
   - Matrix, door and identity checks are in place, and the seed manifests are regenerated (10,696 = reported).
   - The miniature EA-0…EA-5 runs end to end on fixtures: **48/48**.
   - Accounting is reconciled by an independent reconstruction: **PASS**.
   - Parity: **neither §2 nor §2a**.
   - Final regressions: **43/43** (review 2) and **39/39** (review 1, adapter_v3).
3. **Host protection verified on disposable units** (§3D; `hostguard/HOST_TESTS.md`).
   - The rerun of the acceptance harness, RF1 and the HG-2 scenario found **two real races** in the candidate tool.
   - **W1:** a watchdog pass inside `start` counted a restart. It is pre-existing in the installed snapshot.
   - **HG-2 teardown:** the cgroup vanished before the supervisor recorded the attempt's end, and the guard called that telemetry loss.
   - Both were frozen as failing tests, then repaired. The repaired candidate passes, after one test-side read race was amended (T3).
   - Nothing was installed. The production watchdog `6726b14b` is unchanged.
4. **Downstream research code finished offline** (§4).
   - The report generator regenerates from seals alone, and any unresolved integrity issue blocks publication.
   - It covers every cutoff, size and arm, with forward slices, a blocked row, abstention and incomplete and unsupported chains. There is no C24 forward slice.
   - The option (b) diagnostic is segregated and exact to the cent (half-up, 1.005 → 1.01). It agrees with an independent event ledger, including the +80/+60/+100 split case.
   - `tests/test_report.py`: 32/32.
5. **Inert specifications** (§5).
   - **EA proposal v2:** 19 allowed sequences fit. The smallest compliant revision is **90 s per try**, which keeps the 1,170 s aggregate binding; the v1 120 s shape is refused at reservation 1. One neutral retry is enforced package-wide (ER-19).
   - **Pilot v3 without PA:** P0–P8 map to exact jobs and gates. EA credit applies only to P0's D19 gate. P5 uses a sealed prior fold, P8 is a full-length calibration, and an inconclusive outcome is prepared.
   - **All-60 forecast v3:** central 57,157.8 GPU-job s, conservative 151,039.0 GPU-job s. At prior spend 0 the conservative case is a **modeled infeasibility** (−22,142.9 s against 144,000 with the 1.10 × rule), flagged. The measured sizing stop governs.

## Where to look

| Topic | File |
|---|---|
| Evidence matrix (brief, prior brief, review, regressions) | `MATRIX.md` (+ `MATRIX.json`) |
| Owner decisions after the gate | `NEXT.md` |
| Verification commands and results | `VERIFY.md`, `verify/eng2-verify.json` |
| Resolutions ER-19 to ER-25 | `ENGINEERING_RESOLUTIONS.md` |
| Decisions D1–D5 (quoted) | `DECISIONS.v3.json` |
| Regressions, freeze, amendments T1–T3 | `regressions/` |
| Host tests (§3D) | `hostguard/HOST_TESTS.md`, `hostguard/evidence/` |
| Accounting | `accounting/ACCOUNTING.md` |
| EA proposal | `acceptance/EA_PROPOSAL.v2.md` |
| Pilot and all-60 forecast | `pilot/PILOT_V3.md` |
| Report example and fixture campaign | `report/` |
| Integrity successor | `integrity/PINS.v3.json`, `nested-pins.v3.json` |
| Parity | `parity/` |
| Seeds | `seeds/SEED_SUMMARY.json` |

## Remaining gaps (unverified)

- There is no real-device or real-data evidence for any A05A path: parity on the device, timings, VRAM peak, throughput and door reads.
- The candidate campaign tool (HG-2, F1, W1 and the teardown fix) is tested on disposable units only and is not installed.
- Real host reboot, real GPU-server faults and off-host notifications stay deferred.
