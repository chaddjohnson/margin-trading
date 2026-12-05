# MSD1-A03 — summary (official frozen-phenotype shared-capital screen of the 112 supported pools)

Development window 2016-01-04 → 2024-12-31 only; the validation window 2025-01-01 → 2026-10-23 stayed sealed. Official GPU
evaluations (GPU Phase 12, record `16ca0f29…`, gb12 `0b5828e7…`, device `GPU-ae5f222c…`); every figure is an actual pooled
replay. **No configuration is deployment-qualified.** Details: `REPORT.md`; verification: `VERIFY.md`; next steps and
decisions: `NEXT.md`.

## What ran

- **Prerequisites:** the maintenance records branch pushed; the storage policy and read-only helper (`tools/storage/`,
  `docs/research/STORAGE_POLICY.md`) and the COPX/DE/DIS/ITB/IYT vintages merged into `main` (`09629c17`) and pushed; 12
  writable sealed files restored to 0444 (content unchanged); `main` merged into the study (`1779cb6c`); Phase 12 re-verified
  (19/19, reproducible rebuild, device).
- **Protocol frozen before any outcome** (`results/protocol-freeze.json` `e46c06f9…`, commit `241c1524`): 112 pools × every
  role combination = **9,072 configurations** (112 primary-only), A01's instrument applied jointly (2 × 128 selection, 3 × 128
  confirmation, one 98-column Latin hypercube, common random numbers), Q1–Q6 under re-40-25-25, ≤ 3 pools per category.
- **Pilot PASS:** 21/21 one-book pools reproduce A01's sealed C24 evidence on the official GPU; 4/4 determinism jobs
  (plain, graceful stop, unit SIGKILL, GPU-server SIGKILL — failed closed) reproduce exactly.
- **Official evaluations:** 6,012,270 counted (5,993,275 requested + 18,340 parity subjects + 655 smoke) of the 18,000,000
  ceiling, in 655 jobs, ≈ 4 h; CPU-scored 0. Storage never below 264.9 GiB (reserve 100); archives compressed at close
  (23.57 → 2.31 GiB).

## What we found

| | Result |
|---|---|
| Qualified configurations | **735 of 9,072**; primary-only **9 of 112** (7 pairs, 2 triples) |
| Pools with a qualified configuration | **96 of 112**; in all 96 the selection holds ≥ 1 alternate |
| Binding constraint | the banked-capital DD (liquidation) p90 ≤ $25,000 (Q3); qualification falls from 51 % (pairs) to 2.6 % (quintuples) |
| Provisional shortlist (3 per category, no shortfall) | neither: COPX+DE+ITB, COPX+DE+DIS+ITB, COPX+DE+DIS · VGT only: COPX+ITB+IYT+VGT, COPX+DE+ITB+IYT+VGT, COPX+IYT+VGT · GDX only: COPX+DE+GDX+ITB, COPX+DE+DIS+GDX+ITB, COPX+DE+GDX · both: COPX+DE+GDX+VGT, COPX+GDX+ITB+IYT+VGT, COPX+GDX+VGT |
| Strongest by category (selection robust net) | GDX only COPX·A1+DE·P+GDX·A2+ITB·A2 **$427k**; neither COPX·A2+DE·P+ITB·A1 $335k; both COPX·A1+DE·P+GDX·A1+VGT·A2 $312k; VGT only COPX·A2+ITB·P+IYT·A2+VGT·A1 $251k (best one-book reference: COPX·P $233k) |
| Chronology (fold-primary chain) | **0 of 112 supported**: 66 chains positive, every chained marked DD > $40,000 (best $42,965); the 2020–21 slice breaks it. Role-matched chains of the shortlist: 0 of 12 |
| COPX | in all 12 shortlisted pools; entries a median 3.3–11.2× the fill minute's dollar volume (67–90 % exceed it); 50 bps uniform: −$4k to −$104k, 5 of 12 breach a cap |
| Concentration | the largest episode 35–62 % of net; 2020 22–46 % |
| Tie order | 10 of 48 permuted runs change the funded ledger, 7 change qualification |
| Removal | COPX removal −$26k to −$149k; VGT removal raises net in 3 of 6 VGT pools; DIS removal raises it in all 3 |
| Multiplicity | selection and independent confirmation robust nets agree (median −$199); the larger risk — 9,072 comparisons on one path — remains |
| Complementarity (A02) | does not predict pooled results (ρ −0.08 overall); contending, active books earn more |

## Bottom line

On 2016–2024, pooled frozen D1 books can beat every single security, but only with re-mixed alternates, only up to the
banked-capital drawdown cap, and — in this screen — only with COPX, whose modeled fills exceed the observed minute volume.
No pool survives the chronological check, the results lean on 2020, and allocation is path-dependent. The shortlist is a
provisional research list for A04/A05, not a candidate for use. Decisions before A04 are in `NEXT.md` §2.
