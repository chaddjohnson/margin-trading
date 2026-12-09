# MSD1-SD03 — next steps: the budget-stop proposal and Gate D2 (nothing below is authorized or started)

SD03 stopped at its frozen sizing gate (`AMENDMENTS.md` I1). The brief's rule is: "If full balanced plan cannot fit, stop with a proposal rather than silently cutting some names/folds or exceeding either ceiling". This file is that
proposal. **No official evaluation runs until the owner chooses an option.** The choice is recorded as amendment AM1
(owner agreement quoted). Under it the chain continues from stage R4 (`RUN_COMMANDS.md`); no completed stage is rerun.

## 1. Why the plan does not fit

The pilot was official, balanced and timing-only (DE and ITB × the shortest and longest doors). It measured:

| Door | Requested evaluations / s | Mean broad requested / lane |
|---|---:|---:|
| D19 | 1,133.2 | 15,863 |
| D21 | 910.9 (interpolated) | 16,018 |
| D23 | 762.5 (interpolated) | 16,171 |
| D24 | 704.7 | 16,249 |

- Job overhead: 5.3 s per job.
- Refinement lanes cost 3.05 × a broad lane.

The frozen full campaign has 11 symbols × 4 cutoffs. Each symbol and cutoff runs:

- 72 broad lanes and one expected replicate round;
- qualification;
- (1 + 5) × L refinement lanes;
- matched references.

The slices for C19, C21 and C23 come on top of that.

| L (refinement lanes per refined cell) | Projected requested evaluations | Projected GPU-job hours | Fits 165 M / 30 h (frozen planning bound) |
|---:|---:|---:|---|
| 8 | 171.8 M | 56.4 | no |
| 6 | 145.0 M | 47.6 | no |
| 4 | 118.2 M | 38.8 | no |
| 3 | 104.8 M | 34.4 | no |

Wall time is the binding constraint. Evaluations are not: every option stays below the 220 M ceiling. The brief's own planning basis was about 1.8 GPU-job hours per symbol, or 19.8 h for 11 symbols. That basis underestimated two things:

- one-book D1 pool throughput on the GPU: 700–1,130 requested/s here, against ≈ 2,300/s for A01's legacy evaluator;
- the four-fold causal design: 44 searches, not 11.

## 2. Options (equal effort for every name and fold in each; no name or fold is cut)

Projections come from the sealed pilot measurements. The pilot's 0.21 h and 0.65 M are included. "2 rounds" is the worst case, where both replicate rounds fire for every symbol and cutoff.

| Option | Change (amendment AM1) | Requested (1 round / 2 rounds) | GPU-job hours (1 / 2 rounds) | Margin to the 40 h ceiling | Note |
|---|---|---:|---:|---:|---|
| **P1 (recommended)** | broad replicates 8 → **6** per cell (54 base lanes + ≤ 18 round lanes), **L = 3**; the planning bound becomes the brief's hard ceilings with a 25 % reserve kept for the worst case | 90.6 M / 97.7 M | 29.8 / 32.1 | ≥ 7.9 h | within the existing authorization; refinement and qualification unchanged; the reserve absorbs symbols slower than DE/ITB (GDX and SLV have ≈ 35 % more minute rows) |
| P2 | keep 8 replicates, **L = 3**; plan against the 40 h hard ceiling directly | 104.8 M / 111.8 M | 34.4 / 36.7 | 3.3–5.6 h | deepest search within the current ceilings; a slower-than-projected campaign can hit the ceiling during C24 (the last fold), which would stop with resumable state and an incomplete C24 |
| P3 | the owner raises the GPU-hour ceiling to **50 h**; keep 8 replicates, **L = 4** | 118.2 M / 125.2 M | 38.8 / 41.1 | ≥ 8.9 h (to 50 h) | more refinement; needs new budget authority |
| P4 | stop SD03 here | — | — | — | Gate D2 would then rest on SD02 discovery evidence only |

**Recommendation: P1.**

- It keeps the full four-fold causal design, all 11 names, the protected plain-D1 lane, matched references, slices, CPU replays and chains.
- It fits the authorized ceilings with a real reserve.
- Six broad replicates per cell are 75 % of A01’s per-cell broad depth (8).
- The two refinement-round triggers are unchanged.

In every option:

- the pilot stays timing-only;
- no constant is tuned on pilot results;
- the ceiling guards still refuse any job that would cross 40 h or 220 M.

## 3. Owner decisions requested

| # | Decision | Proposal |
|---|---|---|
| S1 | Continuation allocation | P1 (or P2/P3/P4) |
| S2 | Budget | P1/P2: unchanged (40 h, 220 M); P3: raise to 50 h |
| S3 | Gate D2 timing | Gate D2 after the continued SD03 (its banks size the SD04 plan); not on SD02 evidence alone |

## 4. Gate D2 planning (recomputed when the C24 banks exist)

Gate D2 counts must come from the actual C24 banks. With n eligible names and bank sizes bᵢ, the frozen-phenotype configurations number

  Σ over every subset S with 1 ≤ |S| ≤ 5 of Π_{i∈S} bᵢ.

For all 11 names:

| Bank size per name | Security configurations | Frozen phenotype configurations |
|---:|---:|---:|
| any (≥ 1) | 11 + 55 + 165 + 330 + 462 = **1,023** (1,012 multi-security) | — |
| 1 | 1,023 | 1,023 |
| 2 | 1,023 | 21,626 |
| 3 (brief's example) | 1,023 | **143,979** |
| 4 | 1,023 | 569,052 |
| 5 | 1,023 | 1,672,055 |

Further rules:

- An abstaining name drops out.
- Mixed bank sizes use the formula.
- At SD04's measured one-to-five-book pool throughput, these counts need a progressive screen:
  - singles and all pairs nominally;
  - larger sizes through count-capped samples, with rescue and control samples that include weaker nominal candidates;
  - a protected plain-D1 stratum per size.
- SD04 is not authorized. The 24–48 h indicative budget is not authority to start.

## 5. Comparison references (verified from sealed documentation; nothing replayed)

N/original and N/emergency on the development window (2016-01-04 → 2024-12-31,
`docs/integrations/2026-12-03-n-emergency/VERIFICATION.md` §"Costs, interest, drawdowns", row A1):

| Metric | Value |
|---|---|
| Marked net (each) | $388,031.02 |
| Interest | $61,479.45 |
| Costs | $3,424.87 |
| Max marked DD (reset) | $19,459.83 |
| Max banked DD | $10,335.73 |
| Max trade-principal loss | $8,092.81 |
| Lots | 32 |

They are multi-book configurations under the same economics: $100k non-compounding, 11 %, 5 bps. They are informed references only, never a validation benchmark. SD03 has no D1 result to compare yet.
