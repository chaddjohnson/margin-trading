# D1·GDX emergency principal-loss protection for N/original (exhaustive 4,239-row study)

**Status: COMPLETE (2026-12-03).** Brief: `brief/BRIEF.md` (sha256 `e24dfec5…`). Branch
`research/d1-gdx-emergency-protection` (from `main` `ef0014bc`; never merged; nothing deployed). Standard 5.0.0, scope
`diagnostic`, **non-official CPU diagnostic** throughout. **N/original remains the reference; no variation is
recommended.** Conclusion and limits: `LIMITATIONS_AND_CONCLUSION.md`.

## What was done

An opt-in research-only extension of RC 2 (`src/d1-gdx-emergency-protection/`) adds a liquidation-equivalent
principal-loss stop to the D1·GDX book of N/original. It is a resting level solved exactly from shares, costs and
accrued interest, active from the fill through the effective maximum losing hold. Four release families are optional:
STABILITY (n sessions without a new low), RECOVERY (close ≥ low × (1 + r)), AND and OR. All 4,239 logical rows were
evaluated in the complete three-book L0 portfolio:
- on development (2016–2024) with five execution stresses;
- frozen;
- validated once (through 2026-10-30);
- run continuously to the latest pinned session (2026-12-01), including the November 2026 lot-45 episode.

## Read in this order

1. `LIMITATIONS_AND_CONCLUSION.md` — the answer and its limits.
2. `reports/DEVELOPMENT_REPORT.md` (+ `DEVELOPMENT_TABLES.md`) — written from the sealed freeze before validation.
3. `reports/VALIDATION_REPORT.md` (+ `VALIDATION_TABLES.md`) — written before any later data was read.
4. `reports/FINAL_REPORT.md` (+ `FINAL_TABLES.md`) — full history, the lot-45 episode, every behaviour class.
5. `PROTOCOL.md`, `BASELINE_AND_MECHANISM_SPEC.md`, `STANDARD_ADOPTION.json`, `AMENDMENTS.md` (O1, E1).
6. `VERIFICATION.md`, `ISOLATION_AND_RESOURCES.md`, `RUN_COMMANDS.md`, `RESEARCH_RECOVERY.md`.

## Results files

| File | Content |
|---|---|
| `results/final/all-configurations.csv` / `.jsonl` | **every logical row (4,239 × 288)**: identities and parameters; development metrics, ordering rank, tie and behaviour groups, Pareto flag, support labels, neighbour sensitivity, paired deltas; validation and historical (→ 2026-10-30) metrics; post-validation and full-history metrics; harm counts and dollars per window; the complete lot-45 episode fields (`lot45_*`); the intersections (`int_*`); reconciliation flags |
| `results/development/catalog-DEV.csv`, `episodes-DEV.csv`, `support-DEV.csv`, `release-pairs-DEV.csv`, `stresses-DEV.csv` | the frozen development catalog and its report-only comparators |
| `results/validation/catalog-VAL.csv` | validation and historical figures for every row |
| `results/final/base-gdx-near-threshold-lots.csv` | N/original's D1·GDX lots marking ≥ 6 % |
| `reports/tables/per-trade-changes-*.csv` | every changed incumbent funded trade and every new funded lot, for every row (development; through 2026-10-30; through 2026-11-11; full) |
| `results/*/details-*.jsonl.gz` + `row-detail-map*.csv` | **complete per-row records** (funded ledger with MAE / principal loss / window contributions, every D1·GDX virtual trade with provenance, emergency triggers and competing triggers, restriction events with S / R / release evaluations, refusals, decline-gate events, matching per window, episodes); content-addressed, expanded by `tools/d1-gdx-emergency-protection/expand.py` (not in git: pinned by sha256 in the sealed records; shipped in the ZIPs) |
| `results/engineering/gates.json`, `results/freeze/development-freeze.json`, `results/validation/{authorization,validation-record}.json`, `results/final/{vintage,MANIFEST}.json` | the sealed stage records (`results/seals.jsonl`) |
| `results/doors.jsonl` | every data-door opening with its pins |

## Sealed records

| Record | sha256 |
|---|---|
| engineering gates | `d288ebe523083f135566450d54797b5de407fedfc7a14f3db2ab06ac6f824b67` |
| development freeze | `8b78ca573262e3009d706f581c2f7bf7309f41d4247588059edfc7fd5dc7cf02` |
| validation authorization | `76964b2f95deab4e325fc61a4eaf8d7319e4e59f5c8c95276a987ff77c988709` |
| validation record | `2f04c69789ea6c9e99f11c088e38ef68856d32965b1eb4270a8da9654da12376` |
| final vintage | `5ea7c6d60cc523be4b6c9ee41d6d7f48af7db0ec88a080d64606d2b15f51ba17` |
| final manifest | `b348bd1580757b13241ace9f52d2eeb2b9989f8b486f767e20288561f9d019ed` |
