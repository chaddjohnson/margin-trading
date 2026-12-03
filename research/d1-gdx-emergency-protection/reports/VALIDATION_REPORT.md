# Validation report — the single formal validation of all 4,239 frozen rows (S4)

Evidence category: **formal historical research** (validation window 2025-01-02 → 2026-10-30, one continuous causal
run per row from 2016-01-04, boundary at the 2024-12-31 close), **non-official CPU diagnostic**. **Previously examined
history, not an untouched holdout:** 2025–2026 was examined by many studies and N/original was chosen with it in view.
Written from the sealed record (`results/validation/validation-record.json` sha256
`2f04c69789ea6c9e99f11c088e38ef68856d32965b1eb4270a8da9654da12376`, commit `577d73ee`, pushed) **before any final-stage
output was read**. Tables: `VALIDATION_TABLES.md`; every row: `results/validation/catalog-VAL.csv`; trades and events:
`details-VAL.jsonl.gz` via `row-detail-map-VAL.csv`.

## 1. Integrity

- Authorization sealed and pushed (`76964b2f…`, bound to the freeze `8b78ca57…`) before the VAL door opened
  (2026-12-03 00:13:45Z). One validation run per row, with the frozen code (`f84d59f7…`) and semantics; no row added,
  removed, promoted or tuned.
- **Development prefixes reconciled 4,239 / 4,239 exactly** with the frozen S2 records: equity and DD at 2024-12-31,
  every lot closed by then, and the boundary lot's mark.
- N/original through 2026-10-30: net **$482,700.73**, whole-run DD **$20,385.99**, 44 funded lots, validation P&L
  **$94,669.70** (reset DD $20,385.99) — equal to the committed anchors to the cent. The sealed record's
  `anchorChecks.net` / `.dd` read `false` because of a unit bug in the seal tool (erratum E1); the recorded values
  themselves agree.
- Operational amendment O1 (the study slice's memory cap) changed throughput only.

## 2. Findings (validation, descriptive)

1. **N/original's validation contains the first exceptional funded GDX loss of the formal windows:** its worst funded
   D1·GDX liquidation-basis principal loss through 2026-10-30 is **$11,113.57** (11.1 %), against $8,092.81 in
   development.
2. **The emergency stop does catch it**, but the outcomes depend on the path:
   - Every row with T ≤ 9.00 % caps the worst funded GDX loss through 2026-10-30 at about $9,041 (a gap below the level).
   - At 9.25 % and 9.50 %, the cap is $9,250 and $9,500.
   - At 9.75 % and 10.00 %, it is $10,436.07.
3. **Most policy rows lose validation P&L.** The exact-8 % stop-only control earns $60,093 against N/original's $94,670
   (−$34,577), with a validation reset DD of $29,175 against $20,386. Stop-only rows at 7.00–9.50 % sit at
   $53.8k–$60.5k; at 9.75 % and 10.00 % they reach $95,062 (+$392), but they keep their development harm.
4. **Restrictions change the validation picture strongly and irregularly.** At 8 %:
   - **STAB:** validation P&L spans $53.8k–$97.8k (median $89.5k).
   - **REC:** spans $48.6k–$96.5k (median $54.3k).
   - **AND:** median $90.6k; 59 of 150 rows exceed N/original's validation P&L.
   - **OR:** median $54.3k; 14 of 150 exceed it.
   - In all, 79 of the 326 exact-8 % rows exceed N/original's validation P&L.
   - The highest are `E-T0800-STAB-n10` and the behaviour-identical `E-T0800-AND-n10-r…` rows, at $97,783.27 with a
     validation reset DD of $17,534.15. Each stops one funded validation trade, and its single validation restriction
     refused fresh GDX armings in 26 sessions.

   These rows eliminate incumbent winners in development, as every exact-8 % row does. Through 2026-10-30 every exact-8 %
   row has 2–5 incumbent winners harmed or eliminated (AND median 4, OR median 4; $24k–$88k of foregone or reduced
   winner profit). The 79 rows above N/original in validation still carry 2–5 harmed or eliminated winners ($24,121.51–$87,951.15; 42 of them
   4 winners, $80,326.96).
5. **No exact-8 % row harms zero prior winners through 2026-10-30** (0 of 326), and **none is behaviourally identical
   to N/original** through 2026-10-30.
6. **The only rows that harm no prior winner through 2026-10-30 (54, all at T = 9.75 % or 10.00 %)** were tied with
   N/original in development (no funded change). They stop exactly one funded 2026 GDX trade in validation:
   - it lowers the worst funded GDX loss from $11,113.57 to $10,436.07 (−$677.50);
   - it costs $1,322.12 of validation P&L ($93,347.58);
   - it raises the validation and whole-run DD from $20,385.99 to $21,550.66.

   The emergency sale realized a larger loss than N/original's own exit of that trade. These rows form 12 behaviour
   groups; the release parameters did not matter in validation.
7. **The frozen development frontier does not carry over consistently.** For example:
   - `E-T0700-OR-n04-r0500` loses $5.8k of validation P&L.
   - `E-T0725-AND-n02-r0350` loses $42.3k.
   - The development tie groups show validation P&L spreads of $40k or more inside a single group (for example T0001:
     $53.8k–$95.4k).

   Development preservation does not predict validation behaviour.

## 3. Reading

The validation is consistent with development:
- An emergency principal-loss stop at 7–10 % can shorten a severe losing trade.
- In the pooled L0 portfolio, it mostly re-routes the GDX book and the shared slot. That costs prior winners and, for
  most rows, validation profit.
- Rows whose validation P&L exceeds N/original's do so through long restrictions that stayed out of the 2025–2026 GDX
  re-entries, and they had already eliminated incumbent winners in development.

Nothing here is chronological support, a selection or a recommendation; the frozen development ordering is unchanged.
N/original remains the reference.
