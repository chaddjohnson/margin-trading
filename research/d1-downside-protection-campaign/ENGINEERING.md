# ENGINEERING — D1 downside-protection campaign: runner, dimensions, verification, pilot measurements

Engineering facts only (no research outcome). Protocol: `PROTOCOL.md`; code `src/d1dp-campaign/`.

## 1. Runner components

| Module | Role | Verification |
|---|---|---|
| `space.ts` | the 80-gene genome; canonical decode/encode; `riskId3` identity; structures (pins, allowed sets, at-least-one repairs, protected factors); balanced screens; neighbourhoods; refinement moves (≤ 230) | `tests/space.test.ts`: N/original's identity `rc1-f1a8b57cb02455c3` and Assignment 3 archive key reproduced through the genome; every stratum's screens in-structure, round-tripping, obeying its mechanism pattern; neighbourhoods; moves |
| `tracks.ts` | the 45 strata (T0 3, T1 9, T1V 8, T3 3, T4 3, T5 9, T6 3, T7 7) | `checkStructures()`; the tests above |
| `search.ts` | P5-NS's lane with declared substitutions (header lists them) | the campaign mini-optimization in GPU Phase 10 (GPU = CPU; resume arms) |
| `fitness.ts` | P0 feasibility; objectives (−centre net, −robust, p90 worst funded-D1 loss) | Phase 10 Q2 (CPU = GPU decision inputs on 14,049 evaluations in development) |
| `lanes.ts`, `budget.ts` | P5-NS's two-tier lane driver; NL0 schedules; T0 ×3 matching; plan | `main.ts plan` |
| `informed.ts` | the deduplicated seed library and stratum mapping | 23 pairs (C4-refined deduplicated into VG #2), 1,620 seeds over 45 strata × 2 replicates all in-structure |
| `qualify.ts`, `select.ts`, `fold.ts` | Q1–Q6 instrument, Q7 / the 95 % rule / roles / label / Pareto, guarded fold stages | `tests/select.test.ts` (7); the pilot's qualification arm Q-D19 |
| `doors.ts`, `stages.ts`, `main.ts` | door guard (pilot: D19/D24 after the freeze), official job wrapper with the campaign domain and precommitted RC 3 parity subjects, the CLI | the guards refuse before acceptance / freeze / authorization |

## 2. Search dimensions per stratum (512 screen genomes each; Growth fixed)

| Stratum | Free categorical genes | Active numeric inputs (min–max over 512 screen genomes) | log10 level-count bound (max) | Distinct mechanism patterns |
|---|---:|---|---:|---:|
| T0/a-legacy | 2 | 16–22 | 43.0 | 1 |
| T0/b-stops | 6 | 14–28 | 57.0 | 1 |
| T0/c-gated | 6 | 17–28 | 57.3 | 1 |
| T1/GDX/clamp | 7 | 17–31 | 62.3 | 2 |
| T1/VGT/clamp | 7 | 17–31 | 62.3 | 2 |
| T1/both/clamp | 8 | 20–34 | 67.3 | 4 |
| T1/GDX/full | 6 | 17–31 | 62.0 | 1 |
| T1/VGT/full | 6 | 17–31 | 62.0 | 1 |
| T1/both/full | 6 | 20–34 | 66.7 | 1 |
| T1/GDX/market | 7 | 17–31 | 62.3 | 2 |
| T1/VGT/market | 7 | 17–31 | 62.3 | 2 |
| T1/both/market | 8 | 20–34 | 67.3 | 4 |
| T1V/GDX/ret | 7 | 18–32 | 63.5 | 2 |
| T1V/GDX/atr | 7 | 18–32 | 63.5 | 2 |
| T1V/VGT/ret | 7 | 18–32 | 63.5 | 2 |
| T1V/VGT/atr | 7 | 18–32 | 63.5 | 2 |
| T1V/both/ret | 8 | 22–36 | 69.8 | 4 |
| T1V/both/atr | 8 | 22–36 | 69.8 | 4 |
| T1V/both/GDXret-VGTatr | 8 | 22–36 | 69.8 | 4 |
| T1V/both/GDXatr-VGTret | 8 | 22–36 | 69.8 | 4 |
| T3/GDX | 7 | 16–30 | 60.5 | 2 |
| T3/VGT | 7 | 16–30 | 60.5 | 2 |
| T3/both | 8 | 18–32 | 63.7 | 4 |
| T4/adaptive/GDX | 7 | 17–32 | 65.8 | 2 |
| T4/adaptive/VGT | 7 | 17–32 | 65.8 | 2 |
| T4/adaptive/both | 8 | 20–36 | 74.4 | 4 |
| T5/upCloses/GDX | 7 | 16–31 | 62.7 | 2 |
| T5/upCloses/VGT | 7 | 16–31 | 62.7 | 2 |
| T5/upCloses/both | 8 | 18–34 | 68.2 | 4 |
| T5/sma/GDX | 7 | 16–31 | 63.5 | 2 |
| T5/sma/VGT | 7 | 16–31 | 63.5 | 2 |
| T5/sma/both | 8 | 18–34 | 69.7 | 4 |
| T5/rebound/GDX | 7 | 16–31 | 63.9 | 2 |
| T5/rebound/VGT | 7 | 16–31 | 63.9 | 2 |
| T5/rebound/both | 8 | 18–34 | 70.5 | 4 |
| T6/cooldown/GDX | 6 | 16–30 | 60.5 | 1 |
| T6/cooldown/VGT | 6 | 16–30 | 60.5 | 1 |
| T6/cooldown/both | 6 | 18–32 | 63.7 | 1 |
| T7/A1 | 12 | 17–34 | 68.9 | 35 |
| T7/A3 | 10 | 16–32 | 64.3 | 8 |
| T7/B | 12 | 16–32 | 68.1 | 80 |
| T7/A1+B | 18 | 19–38 | 81.3 | 354 |
| T7/A3+B | 16 | 18–38 | 79.1 | 231 |
| T7/A1+A3+B | 22 | 21–41 | 84.7 | 468 |
| T7/A1+A3 | 16 | 19–36 | 73.0 | 175 |

The level-count bound ignores inactive genes; the campaign never treats inactive genes as dimensions (dormant, masked in
the identity, not mutated).

## 3. Verification before the pilot

- Development parity (non-official, binary `gb-a2dev`): 21,225 tasks, 0 mismatches (records, envelopes, d1Risk).
- GPU Phase 10 acceptance: see `research/gpu-phase10/` and the program report.

## 4. Pilot measurements

To be filled from `results/pilot/summary.json` after the pilot chain (`chains/pilot.sh`).
