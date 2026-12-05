# Final report — continuous runs to 2026-12-01, the November 2026 lot-45 episode, and every variation

**Evidence categories.**
- Through 2026-10-30: formal historical research. The development and validation prefixes of every row reproduce the
  frozen and sealed records exactly.
- 2026-11-02 → 2026-12-01: **manual post-validation evaluation**. It is informational, never a selection, ranking or
  adoption input, and it is not prospective.
- November 2026 and lot 45 motivated this study, so they are prior exposure, not a holdout.
- All of it is a non-official CPU diagnostic.

Sealed manifest: `results/final/MANIFEST.json` sha256 `b348bd1580757b13241ace9f52d2eeb2b9989f8b486f767e20288561f9d019ed`.

Every row and column (4,239 × 288) is in `results/final/all-configurations.csv` / `.jsonl`. Every trade, event and
match is in `results/final/details-FINAL.jsonl.gz` via `row-detail-map-FINAL.csv` (`tools/d1-gdx-emergency-protection/expand.py`).
Tables are in `FINAL_TABLES.md`. Per-trade changes for every row are in `reports/tables/per-trade-changes-{development,
through-2026-10-30,through-2026-11-11,full}.csv`.

## 1. Integrity

- **Vintage:**
  - pinned before any later byte was read (`results/final/vintage.json` `5ea7c6d6…`, committed and pushed
    `1c83df01`), after the sealed validation was committed and pushed;
  - endpoint **2026-12-01**, the latest common complete session already in the canonical files (no refresh, no
    append);
  - whole-file prefixes: GDX 80,853,143 bytes `f5115089…`, VGT 54,059,045 bytes `7a65befc…`. The validation pins are
    still exact byte prefixes. VGT's 8:1 split on 2026-04-21 is forward-adjusted by the loader (GDX has none).
- **S5 runs:** 4 contained units, 1,766–1,948 s per shard, one continuous causal run per row from 2016-01-04, with
  marks at 2024-12-31, 2026-10-30, 2026-11-11 and 2026-11-20.
- **Reconciliation: 4,239 / 4,239 rows exact** against both the frozen development records and the sealed validation
  records (equity, DD and every lot through each boundary, plus the boundary lot's mark).
- **N/original through 2026-12-01:** net **$477,002.83**, DD **$25,794.56**, 46 lots, post-validation **−$5,697.90**.
  All equal the committed references.
- **Lot-45 reference, identified in the FINAL baseline run by instant and book:**
  - entry 2026-11-12 09:33 ET at $82.94;
  - protective stop 2026-11-20 11:01 ET at $69.75254;
  - net **−$16,225.15**;
  - setup reference high $117.175, armed 09:31 ET, decided 09:33 ET.

## 2. The November episode (window: 2026-11-11 close → 2026-11-20 close)

**Initial trade loss versus cumulative episode loss.**
- *Initial trade loss avoided* compares the corresponding funded trade's net with lot 45's −$16,225.15.
- *Cumulative episode loss avoided* compares the row's total D1·GDX funded marked contribution over the fixed window
  with N/original's −$16,225.15, so re-entries in the same decline count.
- The two can diverge: a stop that cuts the first trade and then re-enters can lose the saving again.

1. **Every policy row reduces the corresponding trade's loss.**
   - 4,236 of 4,238 entered the corresponding setup (reference high $117.175) and the emergency stop sold it at
     −T × $100,000 (7.00 %: −$7,652 after a gap; 8.00 %: −$8,000.00; 10.00 %: −$10,000.00).
   - 4,206 of those entered at lot 45's own instant (2026-11-12 09:33 ET); 30 entered on 11-13 or 11-16 after a
     different path.
   - The other 2 (`E-T0700-AND-n09-r0800`, `E-T0700-AND-n10-r0800`) never entered: an earlier restriction was still
     active (restriction-blocked).
   - The predeclared rule flags 13 correspondences as ambiguous (the stop-only rows' re-entries from the same setup
     lineage); the earliest is reported.
2. **Cumulative episode loss:**
   - 4,230 rows also reduce the window's D1·GDX loss.
   - **The 8 stop-only rows at T ≥ 8.25 % worsen it** ($16,500–$18,487 against $16,225.15): they re-enter the continuing
     decline and are stopped out a second time.
   - The 8 % stop-only control's window loss is −$16,000.00: it saves $8,225.15 on lot 45 and gives back $8,000 on the
     re-entry.
   - **Every restricted row that entered** (3,250 / 3,250 at 7.75–10 %; 973 / 973 at 7.00–7.50 %) ends the window at
     exactly one stopped trade (−T × $100,000): the restriction blocked the re-entry. The restriction, not the stop,
     makes the episode saving durable.
3. **Exact-8 % rows (326):**
   - all reduce both the matched loss (to −$8,000) and the episode loss (restricted rows: −$8,000, i.e. $8,225.15
     avoided; stop-only: −$16,000);
   - post-validation P&L −$12,952 (stop-only) or +$2,123 … +$16,646 (restricted), against −$5,697.90;
   - **full-history net $409,570 – $480,561 (median $437,680), only 9 of 326 at or above N/original**;
   - full-history DD above the $35,000 research budget in 77 of them;
   - **all 326 harmed or eliminated 2–5 prior winners before November.**
4. **Descriptive intersections (all 4,238 policy rows):**
   - (a) reduce the corresponding trade's loss: 4,236 (plus 2 not entered);
   - (b) reduce the cumulative episode loss: 4,230;
   - (c) both: 4,230;
   - (d) harm no prior profitable trade through 2026-10-30: **54**;
   - (e) (a) ∧ (b) ∧ (d) with ≥ 95 % development and full-history net retention: **54**;
   - exact-8 % subset: 326 / 326 / 326 / **0** / **0**.

   These are not selection gates.
5. **The 54 rows that satisfy (e)** are all at T = **9.75 % or 10.00 %** (OR 48, STAB 2, REC 2, AND 2; 14 behaviour
   groups). Their history:
   - **Development:** behaviourally identical to N/original in funded trades.
   - **Validation:** stop one funded 2026 GDX trade, lot 40, by a gap on 2026-07-17. The sale realizes −$10,436.07
     against N/original's −$9,113.94 at its maximum hold: −$1,322.12 of validation P&L, DD $21,550.66, worst GDX loss
     lowered from $11,113.57 to $10,436.07.
   - **November:** stop lot 45 at −$9,750 / −$10,000 with no re-entry in the window.
   - **Full history:** $482,155.86 / $481,905.86 (+$5,153 / +$4,903 against N/original), DD $21,550.66, no prior winner
     harmed, no restriction open at the end.

   Their whole record rests on **two funded events**: the July 2026 trade, where the stop cost money, and lot 45, which
   motivated the study. In development they were tied with N/original, so the frozen ordering could not distinguish
   them from it.

## 3. The June / July 2026 GDX losses and the near-threshold trades (N/original's lots marking ≥ 6 %)

| Lot | Incumbent | Worst liq. loss | Effect of the 326 exact-8 % rows |
|---|---|---:|---|
| 26 (2023-02) | −$6,455.48, maximum hold | 8.09 % | **worse in all 326** (stopped at −$8,000) |
| 38 (2026-06-08) | **+$5,350.88**, trailing stop | 7.89 % | identical in all 326 (a 7 % threshold would stop it) |
| 39 (2026-06-22) | −$2,410.94, maximum hold | 9.60 % | **worse in all 326**: stopped by a gap on 06-24 at −$9,041.32 |
| 40 (2026-07-07) | −$9,113.94, maximum hold | 11.11 % | better in 27; replaced (no qualifying setup) in 218; prevented by the restriction in 81 |
| 44 (2026-10-23) | **+$5,483.48**, trailing stop | 7.11 % | identical in all 326 (a 7 % threshold would stop it) |
| 45 (2026-11-12) | −$16,225.15, protective stop | 16.23 % | **better in all 326** (−$8,000) |

The incumbent's maximum hold often realizes much less than the deepest mark: lots 26 and 39 recovered from 8.1 % and 9.6 %
marked losses to −6.5 % and −2.4 %. An emergency sale at the mark locks in the larger loss. Under the 8 % stop-only
control, the extra June 2026 losses also tripped the incumbent decline gate. That gate then blocked N/original's
+$32,197.52 July 2026 winner (lot 42; `per-trade-changes-through-2026-10-30.csv`).

## 4. Behaviour classes (brief §11)

| Class | Rows |
|---|---|
| Behaviourally identical to N/original before November (through 2026-10-30, funded and virtual) | **0** (every row has at least one virtual emergency exit in development) |
| Identical funded trades in development | 815 (all at T ≥ 8.25 %; only unfunded virtual trades differ) |
| Harm zero prior winners through 2026-10-30 but change a prior loser | 54 (§2.5; lot 40 made worse by $1,322.12) |
| Harm zero prior winners through the 2026-11-11 close | 54 (the same rows) |
| Reduce the individual (lot-45) principal loss but worsen the cumulative episode loss | 8 (stop-only, T ≥ 8.25 %) |
| Reduce both | 4,230 |
| Full-history net ≥ N/original | 495 (of which 54 harm no prior winner through 2026-10-30) |
| Full-history DD > $35,000 (the research budget) | 976 (N/original $25,794.56) |
| Restriction still open at 2026-12-01 | 1,456 (each recorded with its age and tracked low) |

**Indirect effects.** The only books changed outside D1·GDX are D1·VGT funded trades displaced by allocator occupancy:
1,902 trade changes in 1,466 rows, of which 1,268 rows displace a prior VGT winner. Growth·VGT funding never changed in
any row. These indirect effects are counted in every harm figure.

## 5. Representative adverse outcomes (not only improvements)

- **Repeated stop-outs:** stop-only rows re-enter the same decline. At 9 %, the window loses −$18,000 against
  −$16,225.15 (two stops). The 7 % stop-only control's full DD is $43,849.
- **Missed recoveries:** the stopped lots 26 and 39 later recovered most of their marked losses. Long restrictions miss
  re-entries that paid: `E-T0800-AND-n08-r0100` has development net −$70,933 and full net $409,627.
- **Path effects:** 230 development rows have a worse worst funded GDX loss than N/original (up to $9,320.88). The 8 %
  rows' worst all-history GDX loss is $9,041.32, not $8,000, because the June 2026 gap went through the level.

## 6. Reading

- An emergency principal-loss stop at 7–10 % would have cut the November lot-45 loss roughly in half on the trade
  itself.
- Without a restriction, the stop re-entered and gave most or all of the saving back.
- With a restriction, the saving held through the window. Every restricted row at 8 % or below had already eliminated
  prior winners in 2016–2026 and, in most cases, cost far more full-history profit than November returned.
- The rows that kept every prior winner are the 9.75–10 % rows. Their entire evidence is one losing 2026 trade (where
  the stop cost money) and the November episode that motivated the study.

None of this is chronological evidence or a recommendation. The conclusion and limitations are in
`LIMITATIONS_AND_CONCLUSION.md`.
