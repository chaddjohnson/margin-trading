# MSD1-A05A — acceptance checks pending funding or implementation (preparation; nothing here is authorized)

Every check below needs real data, real evaluation or code not built in this preparation. It is **pending**; any
acceptance that depends on it is **blocked** until it passes. Costs are MODEL figures from `../plan/plan.json`
(requested evaluations / GPU-job seconds, normal / worst) and count against a separately approved pilot allowance.

## 1. Implementation pending (no spend; engineering)

| Item | Why pending | Blocks | Acceptance needed |
|---|---|---|---|
| Official A05A search core (TypeScript, `openOfficialGpuSession` → `GpuPool` → `EvalLab`, `openJob`): Sobol screen, rungs, NSGA-II 8 × 128 × 30 islands, refinement, selection families, confirmation jobs, slice rows, §5.9, §2.6 reruns | not implemented in preparation; `runner.py --backend official` refuses (exit 5) | pilot and campaign | unit tests; CPU-reference mini-optimization parity (`GPU_POLICY_PURPOSE=parity-test`); an entrypoint registration check against `config/gpu-backend/entrypoints.json` and `docs/gpu/PARITY_CHECKLIST.md` (§2a if only the enforcement group changes; a full §2 cycle if the evaluation manifest changes); fault acceptance repeated with the official backend |
| Seeded-arm seed import (SD03 banks at the cutoff + SD04 Ck selections, cutoff-eligible) | needs the TS core | pilot P1 seeded runs, campaign | a reviewed manifest of seeds per (composition, cutoff) with sources and hashes; a test that no later-cutoff source is reachable |
| Owner list of the six "alternatives" | not identifiable from repository records (`../risk/RISK_RECONSTRUCTION.md` §5) | their context reporting only | owner names the six configurations |
| D-R1 decision (continuous-risk basis) | owner decision | the continuous-risk report section | owner chooses A04D, gap-aware or both (labelled) |

## 2. Real-data checks pending a funded pilot (PROTOCOL.md §§11–12)

| Gate | Check | Pilot component | Requested normal / worst | GPU-job s normal / worst |
|---|---|---|---:|---:|
| G1 | canonical parity per job (28 subjects + smoke) on each A05A door; door pins verified (size, sha256, last row, splits, sessions) | P0 | 116 / 232 | 47 / 152 |
| G2 | causal data access: a C19 job on the D21 door cut at C19 = its D19 run | P6 | 16,413 / 32,826 | 26 / 117 |
| G3 | accounting reconciliation (Σ lots = net; principal ≤ budget) on real job outputs | P1, P5 (no extra spend) | — | — |
| G4 | single-book identity (a pool with other books disabled = the book's standalone run) | P7 | 67 / 134 (with G5) | 17 / 53 |
| G5 | superset-door identity: own door = SD04 superset row, one composition per size | P7 | (above) | (above) |
| G6 | sealed-form regression: selection, chains and reports from sealed records only | P5 outputs (no extra spend) | — | — |
| G7 | runner fault acceptance with the OFFICIAL backend (graceful stop, unit kill, worker kill) | P4 | 49,239 / 98,478 | 102 / 452 |
| G8 | rerun/resume equivalence (deterministic records and optimizer state) | P3 | 16,413 / 32,826 | 34 / 151 |
| — | per-call rates by size × door; sizing stop | P1 | 164,130 / 196,956 | 260 / 732 |
| — | safe worker/batch settings (stable-throughput rule) | P2 | 65,652 / 82,065 | 135 / 377 |
| — | confirmation-job sizing and five-book downstream memory | P5 | 4,239 / 8,478 | 30 / 95 |
| — | paired A/B shared-host comparison (two pairs) | PA | 210,356 / 315,534 | 325 / 1,281 |
| | **Proposed allowance (ordinary worst + paired worst)** | | **767,529** | **3,410** |

The synthetic counterparts already passed here: the runner's E2E fault matrix (`../runner/`), the selection reference
self-test, the plan self-test, and the campaign tool's acceptance matrix with RF1 and the D1 host guard.

## 3. Optional, costed only (not proposed)

- **D-R1 recovery replay:** a CPU diagnostic replay (`GPU_POLICY_PURPOSE=diagnostic`) of SD04's 612 legacy slice
  subjects retaining boundary lot state, to settle the continuous-risk basis exactly; CPU-only (no GPU spend, no
  requested evaluations against the A05A ceiling), roughly SD04's replay cost for those subjects; needs its own owner
  authorization.
- **Optional paired retest** (band 20–30 %): 105,178 requested / 427 GPU-job s, only if separately approved.
