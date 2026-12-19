# MSD1-A05A engineering completion — summary (Gate A05A-ENG-READY, partial)

**Status.** The engineering work in the 2026-12-19 brief is complete and verified offline. Real engineering
acceptance (EA) has not been approved. The allowance therefore stayed at **0 requested evaluations, 0 GPU-job seconds
and no market-data reads**, and nothing real ran. This is the partial handoff at **Gate A05A-ENG-READY**. The next
step is the owner's decision in `NEXT.md`.

## What was built

| Area | Deliverable | Verification |
|---|---|---|
| Official TypeScript backend (E1) | `src/multi-security-d1-pool-a05a/`: arms, instrument, fitness, checkpointed search (Sobol, rungs, NSGA-II, refinement, selection), confirmation (394 per centre, stresses, arm-leader supplement, causal reruns, slice rows, §5.9 neighbourhoods), doors, seed importer, job CLI; `npm run msd1-a05a` through `officialRunner` | 44 TS tests; `tsc` clean; official refusals before any write; policy gate 11/11 |
| Worker safeguards (E3) | `guard.ts`: in-job host guard with essential cgroup readings, stale and invalid values failing closed, OOM, projection, floor, reserves, latching, per-try summaries | 20 guard tests; fake `/proc` and cgroup trees; real cgroup v2 files in the rehearsal |
| Runner and accounting (E2) | `tools/multi-security-d1-pool/a05a/runner_v2.py`: hash-chained journal, two-unit reservations, failed and abandoned tries charged in full, seals verified at use, resume only from a verified checkpoint, the campaign ledger and its read-only view | 20 unit tests; 39 frozen review regressions (old 10/39, new 39/39); integration 7/7; real-supervisor rehearsal |
| Campaign host guard (HG-2) | `tools/campaign`: essential slice and attempt counters fail closed | 258 campaign tests; H00–H10; **not installed** (approval with EA) |
| Integrity | `integrity/PINS.v2.json`, recursive nested pins, attribution v2 (39/0, 34/5), seed manifests | `pins.py` 9 tests; negative tests |
| Measure B | `risk/MEASURE_B.md`, `measure_b.py` + TS twin | 14 tests; 3,000 random chains; +80/+60/+100 → 0/0 |
| Pilot v2 | `pilot/PILOT_SPEC.v2.json`, `FORECAST.v2.json`, `PILOT_V2.md` (inert, timing-only) | regenerates byte for byte |
| Acceptance request | `acceptance/ACCEPTANCE_REQUEST.json` + `DECISION_REQUEST.md` (EA-0…EA-5, exact maxima) | sent 2026-12-19T11:52:50Z, unchanged |
| Resolutions and decisions | `ENGINEERING_RESOLUTIONS.md` (ER-1…ER-17), `DECISIONS.v2.json` | quotes verbatim |
| Parity branch | `parity/PARITY_BRANCH.v2.json` from the final diff | **neither §2 nor §2a**; `verify-acceptance.sh` VERIFIED vs `76ff80fd…` |

## Outstanding (see `MATRIX.md`)

- **EA:** awaiting the owner's approval of the itemized limits. The official GPU path, real doors and VRAM telemetry
  have not run on real hardware.
- **HG-2 production installation:** approved together with EA, or separately.
- **Integrated study report generator:** must be built before the campaign's analysis. It is not needed for EA or the
  pilot.
- **Measure B path retention in future runs:** option (b), a report-only diagnostic replay, is recommended. It needs
  its own limit.
- **Re-runs not repeated for HG-2:** the preparation's real-systemd acceptance harness and RF1 were not rerun for the
  HG-2 tool; they last ran on `6726b14b`. The HG-2 install proposal documents its tested scope.

## Spend

| | This assignment | Cumulative MSD1-A05A | Ceiling |
|---|---:|---:|---:|
| Requested evaluations | 0 | 0 | 50,000,000 |
| GPU-job seconds | 0 | 0 | 144,000 |
| Market-data reads | 0 | 0 | — |
