# Limitations and conclusion

## Conclusion

**N/original remains the reference. No variation is recommended for deployment, and nothing was adopted, merged or
deployed.**

1. **Development (2016–2024, the only data used for any choice).**
   - No row both lowers the worst funded D1·GDX principal loss and keeps every prior winner.
   - N/original's worst development loss was 8.09 %, so only thresholds ≤ 8 % could lower it, by at most $92.81 (8 %)
     to $1,092.81 (7 %). Every such row harmed or eliminated at least one prior winner.
   - The one funded development trade the 8 % stop caught (February 2023) recovered under N/original. The emergency sale
     made that trade's loss $1,544.52 larger.
   - The frozen, preservation-first development ordering puts N/original and the 815 funded-identical rows first.
2. **Validation (2025-01-02 → 2026-10-30; one run; previously examined history).**
   - The stop caught the first exceptional funded loss (July 2026, 11.1 % marked).
   - In most rows it re-routed the GDX book and the shared slot at a cost: no exact-8 % row keeps every prior winner
     through 2026-10-30.
   - Validation profit was lower for most rows; rows above N/original got there through long restrictions after
     eliminating prior winners.
3. **The November 2026 episode (manual post-validation evaluation; it motivated the study).**
   - Every row that entered the corresponding trade cut lot 45's −$16,225.15 to about −T × $100,000.
   - Without a restriction, re-entries into the continuing decline gave most or all of the saving back (8 % stop-only:
     −$16,000 over the window).
   - With a restriction the saving held, but every exact-8 % restricted row had already eliminated 2–5 prior winners.
   - Only 9 of the 326 exact-8 % rows match N/original's full-history net.
4. **The 54 rows at 9.75–10 %** keep every prior winner and end slightly above N/original's full-history net with a lower
   DD. They should be read as what they are:
   - inert in development;
   - one costly stop in July 2026;
   - one favourable stop in the November episode that motivated the study.

   Two funded events cannot distinguish a risk-control preference from luck. Their release parameters are
   underdetermined.

**Answer to the brief's question.** An emergency exit around 8 % followed by a security-specific restriction *can*
materially reduce an individual exceptional loss and, with the restriction, the cumulative episode loss. In this
portfolio's history it **could not** do so without harming previous profitable trades. At or below 8 % it always
eliminated prior winners. Above 9.5 % it preserved them only because it almost never acted before November. A policy at
8 % may still be a reasonable, independently stated risk-control preference for a user who accepts those costs. That is
a preference, not evidence of trading edge or optimality.

## Limitations

- **Evidence category.** All evaluations are non-official CPU diagnostics, not official GPU optimization. The policy has
  no CUDA port and no acceptance, because a campaign would have competed with the running study.
- **Prior exposure and selection.** N/original was selected on 2016–2024 (informed, hindsight). 2025–2026 is previously
  examined. November 2026 and lot 45 motivated the hypothesis. None of the final figures is a holdout or prospective
  evidence.
- **Few independent events.** Development has about 7–8 informative restriction episodes at T ≤ 8 % and fewer than 3 at
  T ≥ 9 %. Funded emergency exits per row are 0–3 in 2016–2024 (stop-only: 1 at T ≤ 8 %, 0 above), 1–5 in
  2025–2026, plus November. With 4,239 rows over one
  history, multiplicity is extreme; behaviour-identical groups (1,066 in development) are reported, not counted as
  separate evidence.
- **Book-level architecture.** Under L0 an unfunded virtual emergency exit arms the restriction and re-routes the book.
  Most development activations come from unfunded trades. A funded-only design would need a funding lifecycle that feeds
  back into the book, which is outside this study.
- **Execution.** The stop is not a loss cap: gaps (June 2026: −9.04 % at an 8 % level), next-open fills and slippage
  raise realized losses (stresses §9). Marks and MAE are minute-close and session-close sampled; triggers read minute
  opens and lows.
- **The matcher.**
  - Correspondence is by setup provenance (kind, arming instant, reference high, anchor high), never by lot ordinal.
  - Classification of trades without a counterpart reads the refusal logs. "No qualifying setup" includes a busy book,
    an exit session and a missing continuation window.
  - The lot-45 rule flags 13 ambiguous correspondences, the stop-only rows' same-lineage re-entries; the earliest is
    reported.
  - A setup armed without a decision is not logged by the engine, so the state `armed-not-entered` cannot occur; such a
    case would be `no-corresponding-trade`.
- **Tests not run.** The full `npm test` was not run (it reads other studies' data and would compete with the running
  study); the scoped suites are listed in VERIFICATION.md.
- **Operational deviations** (AMENDMENTS.md):
  - O1 raised the study slice's memory cap (throughput only).
  - E1: the sealed validation record's anchor flags read false through a tool unit bug, although the values are exact.
  - Report-only tools were written after their stages, outside the frozen evaluation-code digest.
