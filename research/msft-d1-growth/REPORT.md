# REPORT — Priority 9: MSFT D1 + Growth, comprehensive GPU research (P9-MSFT)

Branch `research/msft-d1-growth`. Protocol P9-MSFT 1.0.0 (`PROTOCOL.md` sha256 `a0ff207e…`, frozen 2026-11-28T09:31:30Z),
amendment A1 (code). Optimization standard 5.0.0, research range R1. Evaluator: GPU Phase 9, ACCEPTED (`9ebb33ce…`;
RTX 5090). **Research only: nothing was traded, adopted, merged into `main` or deployed.**

## 1. Outcome

> **NO QUALIFYING MSFT CANDIDATE.** None of the five approaches passes the independent chronological test. These are
> D1 alone (D), Growth alone (G), the fixed combination of the separately optimized books (C), fully joint optimization (J)
> and D1-first sequential optimization (S). Every chained 2020–2024 procedure breaches the $35,000 drawdown ceiling, and
> every arm breached it in 2022–2023. Condition (b) therefore fails for every finalist, whatever the 2025–2026 validation
> shows.

| Arm | C24 development net / DD | Chronology 2020–2024 net / DD | Validation 2025–2026 P&L / reset DD | Determination |
|---|---:|---:|---:|---|
| D | $165,257 / $28,924 | −$26,145 / $76,766 ✗ | −$4,908 / $11,937 (V1 ✗) | not a candidate; insufficient evidence (ES1–ES3) |
| G | $208,006 / $26,480 | +$2,542 / $74,057 ✗ | −$8,971 / $21,227 (V1 ✗) | not a candidate; insufficient evidence (ES1) |
| C | $240,495 / $28,924 | −$22,911 / $84,784 ✗ | −$3,037 / $21,906 (V1 ✗) | not a candidate |
| J | $267,631 / $30,472 | +$89,749 / $56,076 ✗ | +$41,699 / $22,568 (V1–V3 ✓) | **development-qualified without chronological support** |
| S | $290,956 / $32,761 | −$7,727 / $85,176 ✗ | +$5,077 / $23,661 (V1–V3 ✓) | **development-qualified without chronological support** |

By standard §1.8, J's and S's primaries are "not deployment-qualified candidates without an explicit user decision".
**This study recommends no such decision** (§4).

## 2. What was done

1. **Lineage (Phase 0).** The branch starts from `main` at `ef0014bc`, which already holds standard 5.0.0, GPU Phase 9 and the
   identity-join module. Nothing was cherry-picked again. The TSLA and GDX studies are unchanged.
2. **Data (Phase 1, `MSFT_DATA_AUDIT.md`).**
   - Alpaca SIP minute bars, 2016-01-04 → 2026-10-30, regular session; no IEX fallback.
   - No split in the window (central ledger, raw gaps, Yahoo); 21 early closes ending at 13:00.
   - The 2020-03-18 closing-print proxy (1.42 %) and 115 missing minutes (0.01 %) are disclosed, not repaired.
3. **Functionality (`FUNCTIONALITY_AUDIT.md`).** Every supported D1 structure (families A–D) and Growth structure, with
   their exit controls. MSFT trades in the engine's VGT-named slot; GPU gates E2 and E6 prove the single-slot identities.
4. **Protocol (Phase 3).** Frozen before any official evaluation:
   - folds C19 → 2020–2021, C21 → 2022–2023, C23 → 2024; then C24 → the 2025–2026 validation, run once;
   - NL0's original selector; the precommitted evidence-sufficiency thresholds ES1–ES3 (DP1);
   - a 250 M-evaluation hard ceiling; the identity-joined outcome; the stop rules.
5. **Engineering gates (Phase 4, `GPU_PARITY_AND_ACCEPTANCE.md`).** E1–E9 passed before the freeze, including CPU/GPU
   parity on the MSFT domain: 0 of 2,852 record comparisons differ per door. The study's tests pass 182/182, and the full
   `npm test` has 0 failures. Strategy Lab is unchanged.
6. **Search (Phase 5, `SEARCH_AND_CONVERGENCE_REPORT.md`).**
   - 73 official GPU jobs; 105.8 M requested by the search lanes (42.3 % of the ceiling); 111.5 M evaluations in all.
   - 0 CPU-scored; every job attested (16/16 checks, 18/18 parity).
   - Every one of the 5,016 lanes stopped on its frozen convergence rule, and no lane was budget-bound.
7. **Chronology and validation (`CHRONOLOGICAL_VALIDATION.md`).** Each fold's selection was sealed and committed before its
   next slice opened. The sequential verdicts were sealed before the final training window opened. The final selection was
   frozen in `FROZEN_SELECTION.json` before FULL was authorized and opened once.
8. **Amendment A1 (`AMENDMENTS.md`).**
   - The first C24 run stopped fail-fast at `freeze-selection` (2026-11-30T05:07:48Z), before the FULL door opened.
   - The cause was a code defect: the evidence-sufficiency step read per-lot rows that the sealed records do not keep.
   - The fix joins those rows from the same official jobs' outputs, verified against every exact field of the sealed
     evidence, and embeds them in the frozen selection. It was sealed as a chained code amendment, with new tests. It
     changed no rule, input or selection.
9. **Diagnostics and reports (Phase 6).** All report-only, after the sealed outcome: buy-and-hold controls, lot-level
   replays, tail stress, small and wide neighbourhoods, dividends, and the independent reconciliation (473/473 checks,
   20/20 mutation cases).

## 3. Findings

### 3.1 Can MSFT D1, Growth or their combinations become chronologically qualified, robust candidates?

**No, under this protocol.** The decisive slice is 2022–2023, MSFT's 2022 decline and 2023 recovery:
- Every fold primary breached the ceiling, with reset drawdowns of $44,378–$82,729.
- **60.5–100 % of each primary's training neighbourhood breached with it**, against 2.7–7.4 % on its training window.
- The losses were realized principal: D's twelve protective-stop exits, the frozen D1 finalist DF3's three 2022 lots
  (−$12,659 to −$15,799), and J's −$29,214 lot. These were not just giveback.

In 2020–2021, G, C and J also breached, mostly by giving back gains. The development drawdowns ($26k–$33k) measured the
fit; they did not predict the out-of-sample risk.

### 3.2 Does Growth add value beyond D1, after capital contention and costs?

**In development, yes. Out of sample, no.**
- Development: pairing or co-optimizing the books raises the centre net from $165k (D1) to $240k–$291k. The two books
  displace each other in the one slot: C earns less than the sum of its books.
- Chronology: no combined arm's procedure is supported.
- Validation: the combinations range from −$3,037 (C) to +$41,699 (J).
- S's Growth book, searched beside the frozen D1, would breach the ceiling on its own ($36,317). The D1 book occupying
  the slot first is what keeps the pair inside.

### 3.3 Which architecture is best?

Among the development comparisons (report labels, frozen bands):
- C is a material type-P improvement over the better standalone primary (G), but as a single pair it cannot be replicated.
- **S is a material, replicated improvement over J** (8 replicates).
- Neither J nor S is material against G, or against C (report-only).

**No architecture is supported chronologically, so no architecture ranking has evidential weight.** The 2025–2026 window
favoured J, but most of that gain is one open lot at the data end (§3.6).

### 3.4 How do the strategies compare with buy-and-hold under equivalent financing?

Two buy-and-hold controls are shown (`COMPARISON.md` §3):
- **Whole-history buy-and-hold** ($100,000 at the 2016 open, financed at 11 %) earns +$740k but with a **$380,598 drawdown,
  3.8× the allocation**. It is not comparable risk.
- **The like-for-like control is one financed $100,000 MSFT lot per window.** It breaches the ceiling in 2020–2021
  ($37,492), 2022–2023 ($46,180, P&L −$9,713) and the validation ($56,260). It does not breach in 2024.

The strategies' only claim is therefore drawdown control at similar exposure:
- In the 2022–2023 test they did not deliver it. Three of the five fold primaries did worse than the financed lot on both
  P&L and drawdown.
- In the validation, D, G and C stayed under half the lot's drawdown but lost money.

Dividends (never credited to the strategies) are under $800 per primary in the validation.

### 3.5 Did the search converge? Was anything budget-limited?

**Converged by the frozen rules everywhere, and nothing was budget-limited** (`SEARCH_AND_CONVERGENCE_REPORT.md`).
- One replicate round fired in the whole study (D at C24). Every cell had a feasible fit at every cutoff.
- Seeds still disagree within cells (median spread of the best centre nets: G 27–36 %, D 7–33 %, J 15–25 %, S 6–13 %), so
  the primaries are draws from wide distributions of local optima.
- Nothing suggests that a larger budget would change the outcome. The failure is out-of-sample regime behaviour.

### 3.6 What uncertainty remains?

- **The 2025–2026 validation is retrospective, previously examined history**, never a pristine holdout. The external
  controls were chosen with it in view.
- **J's +$41,699 is ≈ 81 % one open lot** (D1, entered 2026-06-18, +$33,635 marked at 2026-10-30). S's +$5,077 turns
  negative at 20 bps, and its validation neighbourhood's p10 is −$10,229.
- The evidence base is thin: the primaries have 7–11 development lots, and D's entire result rests on 3 episodes. The
  development nets are 39–64 % from 2020–2021, and 2022 is every primary's only losing development year.
- There is one security, one slot and one financing assumption. Stops are not execution caps: pre-2016 gap fills were
  5–6 % below the stop. The retrospective ceiling is not a live risk guarantee.

### 3.7 Does any configuration merit further research consideration?

**Not as a candidate.**
- **J and S primaries.** These are the only development-qualified primaries that pass V1–V3, but their chronology failed
  in the same regime that breached every arm. Their validation results rest on open marks (J) or a cost-sensitive margin
  (S). The brief forbids labelling an attractive development-only result as qualified.
- **The fixed VGT phenotypes (New L0, N/original) projected onto MSFT.** They stay inside the ceiling on every window,
  2022–2023 included, at a fifth to a quarter of the searched nets. They are the only profiles here whose risk held up.
  Their selection used VGT data and hindsight, so they are not evidence. They are a **hypothesis** a future,
  separately authorized study could test with its own precommitted chronology or a pre-registered prospective (shadow)
  design under standard §1.15.

## 4. Go / no-go recommendations

| Decision | Recommendation | Why |
|---|---|---|
| Adopt, deploy or trade any MSFT strategy from this study | **NO-GO** | No qualifying candidate (§1) |
| Override standard §1.8 for J's primary `rc2-e3599483f1a18904` | **NO-GO** | Chronology unsupported (DD $56,076); validation gain ≈ 81 % one open lot; training region 6.5 % breach, wide family 14.1 % |
| Override §1.8 for S's primary `rc2-790d70a8d5a2cae1` | **NO-GO** | Chronology unsupported (DD $85,176, the worst of the arms); validation gain negative at 20 bps; its Growth book alone breaches |
| More search for MSFT D1 + Growth with this design or a larger budget | **NO-GO** | Converged by the frozen rules, with no lane budget-bound; the failure is out-of-sample |
| Treat the external controls' MSFT results as evidence | **NO-GO** | Chosen with hindsight, on other data; descriptive only |
| A new, separately authorized study of fixed (transfer) phenotypes on MSFT, precommitted, or prospective under §1.15 | **Optional; the user's call** | The only profiles here whose risk held across 2022–2023. Worth a question, not a conclusion |
| Close this study as NO QUALIFYING MSFT CANDIDATE | **GO** (recommended) | The precommitted determination; reproduced independently |

## 5. Disclosures

1. **Amendment A1** (code, after the freeze, before FULL). See §2 item 8, `AMENDMENTS.md` A1 and
   `GPU_PARITY_AND_ACCEPTANCE.md` §4–§5. The C24 chain was relaunched as `msft9-chain-C24b`; both logs are kept.
2. **Pre-freeze MSFT FULL reads for integrity gates.** The data audit and gate E2 read MSFT FULL for counts and equality
   only. They are recorded in their gate records, not in the door log. No strategy was evaluated on MSFT FULL before the
   validation (`CHRONOLOGICAL_VALIDATION.md` §5).
3. **Report-only tool corrections after the outcome.**
   - The reconciler crashed on a null validation; it now reports the named failure.
   - A mutation case's semantic check was too narrow.
   - Two A1 cases were added.
   - The bundle now includes the relaunch log.
   See `DECISION_REGISTER.md` §R. No sealed record changed.
4. **Draft corrections before publication.** The chronology draft said 9 of 15 fold slices breach (sealed: **8**) and that
   11 of 14 role holders pass V1–V3 (sealed: **5**). Both are fixed. Every figure in the reports was checked against the
   sealed records.
5. **Checkpoint timestamps.** Two checkpoint revisions quoted times estimated instead of read from the clock. They were
   corrected and disclosed in `RESEARCH_RECOVERY.md`. The sealed records' own timestamps are machine-written.
6. **Pilot planning summary re-run before the freeze** (A12): its arithmetic had used P6-TSLA's lane counts.
7. **Conventions.**
   - Price-only results: dividends are reported, never credited.
   - Calendar-day holds, 11 % simple interest and 5 bps costs throughout.
   - I1 (the staged trailing-stop candidate) was not used.
   - MSFT was never combined with another security.

## 6. Where everything is

`READ_FIRST.md` gives the reading order. Per-arm detail, including exact vectors and IDs, is in
`STANDALONE_D1_REPORT.md`, `STANDALONE_GROWTH_REPORT.md`, `FIXED_COMBINATION_REPORT.md`, `JOINT_REPORT.md` and
`SEQUENTIAL_REPORT.md`. The finalists and their identities are in `FINAL_CANDIDATES.md` and `FROZEN_SELECTION.json`.
Cross-arm analysis is in `COMPARISON.md` and `ROBUSTNESS_AND_RISK.md`. Reproduction is in `RUN_COMMANDS.md` and
`RESEARCH_RECOVERY.md`. Storage is in `STORAGE_PRESERVATION_REPORT.md`.

**No trading strategy was automatically adopted or deployed.**
