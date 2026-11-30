# Amendments — P9-MSFT 1.0.0 (append-only)

Rules (PROTOCOL.md §18): pre-freeze `E*` refine the implementation; after the freeze disclosures `D*`, operational `O*` and
code `A*` (defect fixes changing no rule, each with a sealed record of the changed digest). Criteria are never loosened, and
no arm, cell, cutoff, replicate, statistic, margin or threshold is added, removed or changed once a result it governs exists.
Each entry: ID, UTC time (from the clock), the change, why, which results existed, its effect.

## A1 — code amendment: ES1–ES3 read the finalists' per-lot rows (2026-11-30T05:14:42Z)

- **Change.** `src/msft-d1-growth/outcome.ts`: `finalistsOf` joins each C24 finalist's per-lot development rows by label from
  the lot-rows files of the same official qualification jobs (`cache/lot-rows/C24-<arm>-<stage>.json`, over `qStagesOfArm`
  in order: `lotRowsFilesOf`, `lotRowsFor`). It fails closed unless they match the sealed evidence on every exact field the
  evidence keeps: the row count (`rowsKept`, the risk lots, the centre lots), the lots per family (each row a D1·MSFT or
  Growth·MSFT book), the losing closed lots, the worst realized lot, the worst MAE, the worst MAE by book and the open lot.
  The marked net must agree within $0.01, because the sealed net is rounded to cents, and every occurrence must be identical.
  The rows and their source files' sha256 are embedded in each finalist (`lotRows`), so `FROZEN_SELECTION.json` pins them.
  `sufficiencyOf` refuses evidence without rows. New tests in `src/msft-d1-growth/tests/outcome.test.ts` cover the sealed
  form refused, the join, identical and differing duplicates, and eleven fail-closed disagreements. Commit `483acb8d`.
  Sealed record `results/amendments/A1.json` sha256 `686ab9cd90f5d9e3da4b5803b842cc113fe3422830f332aee1c8a9b47234390a`
  moves the code digest `e014f8db…` → `e72340ea…`.
- **Why.** `freeze-selection` stopped fail-fast at 2026-11-30T05:07:48Z with `TypeError: Cannot read properties of undefined
  (reading 'map')` at `outcome.ts` `sufficiencyOf`. `finalistsOf` passed the sealed selection subjects, and
  `qualify.ts` `sealedEvidence` strips their per-lot `risk.rows` and keeps only `rowsKept`. ES2's entry years (PROTOCOL.md
  §12.2: funded entries in ≥ 4 distinct calendar years on the C24 development centre) could therefore not be computed. The
  unit tests built evidence with rows, so gate E7 never exercised the sealed path. This is a defect in the implementation,
  not in the rule.
- **Results that existed.** Every C19–C24 search, qualification and selection record, the three fold slices and the sealed
  sequential verdicts (all five procedures unsupported). No `FROZEN_SELECTION.json`, FULL authorization, validation or outcome
  existed. **The FULL door had not been opened**: the only FULL entry in `results/doors.jsonl` is the pre-freeze E3
  known-target reproduction of the VGT/GDX references, not MSFT.
- **Effect.** No rule, threshold, statistic, input, finalist or selection changes. ES1–ES3 are computed exactly as frozen,
  from the C24 development rows. A report-only cross-check at 2026-11-30T05:10Z found the cached rows of all 19 C24
  finalists equal to their sealed evidence on every exact field, with Σ net within $0.005. The determination itself is
  unaffected in any case: no arm's chronological procedure is supported, so no finalist can be a candidate. The
  reconciler (`tools/msft-d1-growth/reconcile.py`, non-official) recomputes (d) from the embedded rows and checks them
  against the sealed selection's evidence.
