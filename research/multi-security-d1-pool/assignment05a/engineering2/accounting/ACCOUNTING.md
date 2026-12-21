# MSD1-A05A accounting reconciliation (offline continuation, brief 2026-12-20 §3B)

**Every count below is SIMULATED** (fixture evaluators, DirectLedger in temporary roots). Real spend in this assignment:
**0 requested evaluations, 0 GPU jobs, 0 GPU-job seconds, 0 market-data reads.**

Machine-readable: `ACCOUNTING.json` (verdict **PASS**), with per-try rows in `ACCOUNTING-rows.json`. Reconstruction:
`tools/multi-security-d1-pool/a05a/eng2/accounting.py`. It imports nothing from the runner or main.ts and reads only:
- the files a run leaves on disk: `journal.jsonl`, whose hash chain it recomputes, and each try's `usage-detail.json` and `usage.json`;
- the ledger's `budget.jsonl`.

## 1. The 29 gate checks, from session opening to settlement

| Step | Where | What is counted |
|---|---|---|
| 1 | `src/gpu-jobs/jobs.ts` openJob → `src/gpu-backend/official.ts` openOfficialGpuSession | The smoke kernel (step 5) and 28 precommitted pool parity subjects (`poolParitySet(poolDomain, 2 × 14)`, step 8) run on the server directly, before any study item |
| 2 | `officialEvaluator.ts:136` | `LabEvaluator` is constructed **after** the session opened; `requested = 0` |
| 3 | `evaluator.ts` LabEvaluator.eval | `requested += items.length`: submitted study items only; the gate subjects never pass through it |
| 4 | `main.ts` (usage) | `requestedEvaluations = submitted + gateOf(job)`: 29 on the GPU, 0 for a CPU-reference job (no GPU session) |
| 5 | runner_v2 result → ledger settle | Charged once per try. A retry opens its own session and pays its own 29, which is real work reserved in its own reservation |

Frozen matrix (`preparation/plan/job-matrix.json`):
- 960 jobs (720 search + 240 confirmation);
- every job has `requested.gate = 29`, so the gate totals **27,840**;
- Σ plannedBound = 38,865,156 = items 38,837,316 + gate 27,840, so the gate is counted **once**, not twice.

## 2. Separate counters, from the fixture receipts

| Root | Tries | Requested (submitted) | Gate | Executed (fresh) | Hits | In-call duplicates | Distinct phenotypes | Reserved | Settled | Outstanding | GPU s reserved / settled | CPU wall s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| EA-1 + EA-4 GPU (`ea`) | 5 | 1,793 | 145 | 1,793 | 0 | 0 | 1,657 | 2,053 | 1,938 | 0 | 600 / 7 | 0 |
| EA-2 CPU reference (`ea…-cpuref`) | 5 | 1,793 | 0 | 1,793 | 0 | 0 | 1,657 | 1,908 | 1,793 | 0 | 0 / 0 | 7 |
| EA-3 control (`ea3r`) | 1 | 416 | 29 | 416 | 0 | 0 | 416 | 445 | 445 | 0 | 120 / 2 | 0 |
| EA-3 graceful stop (`ea3s`) | 2 | 256 | 29 | 256 | 0 | 0 | 416 | 890 | 730 | 0 | 240 / 121 | 0 |
| EA-3 unit kill (`ea3k`) | 2 | 192 | 29 | 192 | 0 | 0 | 416 | 890 | 666 | 0 | 240 / 121 | 0 |
| EA-3 server-child loss (`ea3l`) | 2 | 224 | 29 | 192 | 32 | 0 | 416 | 890 | 698 | 0 | 240 / 121 | 0 |
| Fixture chain (96 jobs, 4 cutoffs) | 96 | 33,650 | 2,784 | 33,570 | 50 | 30 | 29,786 | 38,972 | 36,434 | 0 | 11,520 / 120 | 0 |

How to read the table:
- "Requested" and "executed" count only tries that left usage. An interrupted try, with no valid usage, is charged its full reservation (445 / 120), conservatively. This is why a faulted EA-3 job settles 445 for the dead try plus the resumed try's actual usage. There is no free retry.
- In-call duplicates are charged but neither executed nor hit (ER-2).
- The EA ledger is shared by EA-1–EA-4: it reserved 7,076 and settled 6,270. The reconstruction also gives 6,270 (**equal**).
- CPU requests count toward the total requested. CPU wall time is tracked separately, and CPU-reference jobs carry 0 GPU-job seconds.

## 3. Regressions on the final tree (review-2 harness, 43/43 PASS)

| ID | Assertion | Observed |
|---|---|---|
| S03 | Zero usage is never settled as success | rc 4, 0 successes |
| S04 | A valid 121 s report against 120 is charged 121, with an incident, and stops | charged 121 s, 2 incident records, rc 3 |
| S05 | A second invocation after a failed try never charges past the approval (the old 214,327 vs 162,920 case) | charged 445 / 120 against 2,684 / 420; rcs [4, 3] |
| S06 | Missing usage is charged at least the reservation and marked uncertain | outcome `failed;usage-missing;uncertain`, 445 / 120 |
| S07 | The live child deadline stops an overrunning child | stopped at 8.09 s wall, rc 3 |
| S09 | A duplicate or orphan success is reported by verification | 2 successful settlements reported |
| S21 | A MINI plan never expands to full jobs | search 445, confirmation 273 |
| S22 | The MINI confirmation confirms ≤ 4 pooled centres with ≤ 244 non-gate items | 4 pooled, 136 non-gate |
| S23 | Every settled MINI job charges submitted + 29 | 416 → 445, 136 → 165 |

## 4. 340 versus 244

The old fixture confirmed **10 × 34 = 340** pooled requests: it took the full schedule's pooledK 10 with MINI's 34 per centre, so the MINI schedule was never bound to the confirmation. Under MINI (`msd1-a05a-mini/1`) the non-gate bound of a C19 confirmation is:

> 4 pooled × 34 = 136, plus ≤ 3 arm-leader supplements × 34 = 102, plus ≤ 6 concentration = **244**.

GPU reservation: 244 + 29 = 273. In the fixture chain, the largest C19 confirmation requested 170 non-gate items, within 244. C21 and later confirmations add their previous-fold rows and neighbourhood within their own plannedBound. The full scientific schedules are unchanged: 50,000 / 2,560 / 394 / 10.
