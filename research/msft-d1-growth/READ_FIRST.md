# READ FIRST — P9-MSFT: MSFT D1 + Growth, comprehensive GPU research (Priority 9)

Research only. **No trading strategy was automatically adopted or deployed.** Nothing was traded, merged into `main`,
sent to a broker or combined with another security.

## Executive conclusions

1. **Outcome: NO QUALIFYING MSFT CANDIDATE.** We tried five approaches: D1 alone (D), Growth alone (G), the fixed
   combination of the separately optimized books (C), fully joint optimization (J) and D1-first sequential optimization
   (S). **All five chronological walk-forward procedures fail.** Each one's chained 2020–2024 drawdown exceeds the $35,000
   ceiling: D $76,766, G $74,057, C $84,784, J $56,076, S $85,176.
2. **The breaking period is 2022–2023.**
   - Every arm's fold primary breached the ceiling there, with reset drawdowns of $44,378–$82,729.
   - 60.5–100 % of each primary's training neighbourhood breached with it, against 2.7–7.4 % on training.
   - The losses were realized principal losses, mostly protective-stop and gap exits of D1 lots.
3. **The validation, 2025-01-02 → 2026-10-30, run once on FULL** (retrospective, previously examined history):
   - D, G and C lose: −$4,908, −$8,971, −$3,037.
   - J gains **+$41,699** (reset DD $22,568), but about 81 % of that is one D1 lot still open at the last close.
   - S gains +$5,077 (DD $23,661), which turns negative at 20 bps.
   - J's and S's primaries are therefore **"development-qualified without chronological support: not deployment-qualified
     without an explicit user decision"** (standard §1.8). **We recommend no such decision.**
4. **Development looked strong**: $165k (D) to $291k (S) at drawdowns of $26k–$33k on the $100,000 slot. It did not
   predict out-of-sample risk. The development drawdowns were mostly giveback of open gains (35–79 %). The fold losses
   were not.
5. **Buy-and-hold under equivalent financing:**
   - One financed $100,000 MSFT lot per window breaches the ceiling in 2020–2021, 2022–2023 and the validation.
   - The whole-history position earns +$740k with a $380,598 drawdown (3.8× the allocation): not comparable risk.
   - The strategies did not deliver their one claim, drawdown control, where it mattered (2022–2023).
6. **The fixed external controls** (New L0's and N/original's VGT books projected onto MSFT) stayed inside the ceiling on
   every window, at a fifth to a quarter of the searched nets. They were chosen with hindsight on other data, so they are
   descriptive only, a hypothesis and not evidence.
7. **Process integrity.**
   - Every official evaluation ran on the accepted RTX 5090 evaluator: 73 jobs, 111.5 M evaluations, 0 CPU-scored, every
     job attested with 16/16 checks and 18/18 parity.
   - The search converged by its frozen rules, with no lane budget-bound (105.8 M requested, 42.3 % of the ceiling).
   - Every door opened in order; FULL was opened once for the validation.
   - The outcome joins by identity and was reproduced independently: 473/473 checks, 20/20 tamper cases.
   - One post-freeze **code amendment (A1)** fixed a fail-fast defect before FULL opened, and changed no rule.

## Evidence labels used throughout

| Label | Meaning |
|---|---|
| **Development** | C24 centre, 2016-01-04 → 2024-12-31 (door D24): the training evidence the selection used |
| **Chronological / fold slice** | Each fold primary on the next, unseen slice (2020–2021, 2022–2023, 2024), chained into the sequential verdict: the independent test |
| **Validation** | 2025-01-02 → 2026-10-30 on FULL, once, after the frozen selection: **retrospective, previously examined broader-market history, never a pristine holdout** |
| **Report-only / diagnostic** | Computed after the sealed outcome (buy-and-hold, lot replays, tail stress, small/wide neighbourhoods, dividends): never selection, qualification or validation evidence |
| **External control** | A fixed VGT phenotype projected onto MSFT: descriptive, never a seed, member, finalist or primary |

## Reading order

1. **`REPORT.md`**: outcome, findings, **go/no-go recommendations** (§4), disclosures.
2. **`COMPARISON.md`**: the one comparison table for D, G, C, J and S; materiality decisions; buy-and-hold under
   equivalent financing.
3. **`CHRONOLOGICAL_VALIDATION.md`**: the folds, the sequential verdicts, the validation and the data-door timeline.
4. **`ROBUSTNESS_AND_RISK.md`**: giveback versus principal loss, neighbourhoods, costs, financing, gaps, concentration,
   contribution, dividends.
5. **`FINAL_CANDIDATES.md`**: the finalists by identity and the determination.
6. **`DECISION_REGISTER.md`**: decisions before the freeze (A), the amendment (A′), report choices (R), and **the
   decisions that are yours (U)**.
7. The arm reports, each with exact finalist vectors and IDs, lot-level and tail diagnostics: `STANDALONE_D1_REPORT.md`,
   `STANDALONE_GROWTH_REPORT.md`, `FIXED_COMBINATION_REPORT.md`, `JOINT_REPORT.md`, `SEQUENTIAL_REPORT.md`.
8. **`SEARCH_AND_CONVERGENCE_REPORT.md`**: budgets, seed dispersion, extensions, convergence, GPU resources.
9. **`GPU_PARITY_AND_ACCEPTANCE.md`**: gates, tests, negative and tamper evidence, Strategy Lab nonregression, the
   outcome-identity reconciliation. **`OUTCOME_IDENTITY_RECONCILIATION.md`** gives the reconciliation in full.
10. **`MSFT_DATA_AUDIT.md`** (and `MSFT_DATA_AUDIT.json`) and **`FUNCTIONALITY_AUDIT.md`**.
11. **`PROTOCOL.md`**, `PROTOCOL_FREEZE.json`, `STANDARD_ADOPTION.json`, `AMENDMENTS.md`, `FROZEN_SELECTION.json`,
    `DATA_DOOR_LOG.jsonl`: the frozen rules and their records.
12. **`STORAGE_PRESERVATION_REPORT.md`**, **`RESEARCH_RECOVERY.md`** and **`RUN_COMMANDS.md`**: archives, the
    checkpoint, and exact reproduction commands.
13. **`IDENTITY.txt`**, **`OMITTED_ARTIFACTS.md`** and **`SHA256SUMS.txt`**: commit and hashes, what was left out and where
    it is, and checksums of every file in the ZIP.

## What is in the ZIP

- The documents above at the top level.
- `study/`: every committed file of `research/msft-d1-growth/` except the bulky per-lane search and qualification records,
  which are listed with hashes in `OMITTED_ARTIFACTS.md`. It includes the sealed `results/`, the tables
  (`reports/tables/`), the diagnostics (`reports/diagnostics/`) and the chain logs (`results/logs/`).
- `source/`: the study's code, the npm scripts, and the branch's code patch against its base.
- `reference/`: the unchanged inputs it cites (the standard, the acceptance record, the New L0 method, the identity join,
  the TSLA and GDX read-firsts).
- No market data, database, archive, binary, `node_modules` or secret. The scan and the per-file checksums were verified
  after extraction.

## The decisions that are yours (`DECISION_REGISTER.md` §U)

- **U1:** accept NO QUALIFYING MSFT CANDIDATE (recommended).
- **U2:** override §1.8 for J or S (not recommended).
- **U3:** whether to authorize a separate study of fixed transfer phenotypes on MSFT (optional).
- **U4:** whether to require sealed-form outcome tests in future templates (recommended).
- **U5:** the additional-stocks/ETFs study (not started).
- **U6:** archive retention.
- **U7:** any docs-only status note on `main`.
