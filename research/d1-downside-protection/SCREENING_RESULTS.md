# SCREENING_RESULTS — development-only fixed-phenotype screening of the D1 downside-protection mechanisms (S6)

**Evidence category:** development diagnostic (non-official CPU, the authoritative engine), fixed incumbent phenotypes,
D24 = 2016-01-04 → 2024-12-31 only — history from which both incumbents were selected and which many studies examined.
Nothing here is a selection, nomination, ranking for adoption or family exclusion (PROTOCOL.md §7). Every figure is one
historical path of a fixed configuration; local stability, chronological reliability and validation are not assessed.

## 0. Integrity

| Item | Value |
|---|---|
| Protocol / design / code | PROTOCOL.md sha256 `08297987…` (frozen and committed in `63cd29cc` before any variant ran); design `11144224…` (7,125 canonical configurations); code digest `51e7205f…` (verified by the runner at start) |
| Run | `screen.ts`, 12 worker threads in unit `d1dp-s6` (slice MemoryHigh 44G / MemoryMax 48G; peak 28.5 GB), 2026-11-30 22:09:02Z → 22:21:19Z, 737 s, 9.7 configurations/s, **0 failures** |
| Per configuration | identity recomputed (`riskId3`) = the frozen design's; ledger rebuilt from raw bars and reconciled to the engine's minute marks (risk-metrics `reconcile`); Σ lots = net |
| Records (sealed) | `results/screening/summaries.jsonl.gz` `a38f3453…` (all 7,125); `ledgers-subset.jsonl.gz` `610d957c…` (1,179 complete ledgers); `screening-record.json` (hashes of the full 470 MB ledger file kept in the cache) |
| Tables | `reports/tables/s6-screening.md` (generated from the sealed summaries by `tools/d1-downside-protection/s6_tables.py`), `reports/tables/s6-distribution.json` |
| Disclosed prior exposure | two smoke-test points printed before the freeze (RESEARCH_RECOVERY.md); 2025–2026 and November 2026 never read |

Benchmarks (unchanged): **N/original $388,031 / marked DD $19,460 / worst D1 MAE $8,047 / worst D1 realized −$6,455 /
32 lots, 4 losses**; New L0 $382,721 / $19,460 / $8,047 / −$6,455 / 34 lots. The worst D1 lot of both is D1·GDX entered
2023-02-06 (maximum-hold exit 2023-02-21).

## 1. Headline findings (development only)

1. **Most overlays cost development profit; few reduce the worst D1 loss, and none does both materially.** Over 7,125
   configurations, no configuration of any family keeps ≥ 100% of N/original's development net while lowering its worst
   D1 MAE; 84 do so at ≥ 95% retention and 404 at ≥ 90% (bands, PROTOCOL §6). The largest worst-D1-MAE reductions within
   95% are ≈ $2,000–$2,500 (from $8,047 to ≈ $5,600–$6,000), at a cost of ≈ $1,200–$6,200 of net.
2. **The pooled capital path dominates.** An earlier D1 exit frees the one slot; the book's own re-entry, the other D1
   book or Growth then takes trades the incumbent never funded, and later winners are missed. The A1 representative point on
   VGT (L 5%, Q 5%, k 2) loses $30,890 *without changing any VGT lot's loss*: its March 2020 VGT decline exits and
   re-entries occupy the slot and displace D1·GDX's 2020-03-19 and 2020-03-23 recovery winners (+$27,980). Counting
   "interrupted trades" would miss most of the effect; it is visible only in the continuous marked path (§5).
3. **Rapid-decline exits that act on the entry session cut the fast-recovery winners.** A1 at L 3% / Q 4% / k 1 with
   entry-day activation on D1·GDX exits the 2020-03-16 and 2020-03-19 lots within their fill sessions (+$38,896 and
   +$10,921 → −$4,331 and −$4,955): −$63,034 overall. The tight early stop (A3t, 3% for 2 sessions, entry-day) does the
   same (−$95,850 on GDX). This is the development evidence the brief anticipated (BASELINE_AND_PRIOR_EVIDENCE.md §5).
4. **The worst development D1 loss is a slow, late loss.** D1·GDX 2023-02-06 fell 7.67% by its 9th session and exited at
   the maximum hold. Mechanisms that cut it (late-acting A1 with the full window, A3 with a long window, tight A2) lower
   its loss to −$3,392…−$6,935 — but each also exits other positions that later recovered or frees the slot for weaker
   trades.
5. **The post-loss restrictions (B2, B4) never lowered the portfolio's worst D1 MAE (B3 rarely)** and mostly reduced profit: their effect is to delay
   re-entries after the 2021, 2022 and early-2023 GDX losses, which were followed by profitable recoveries (2021-03-03,
   2021-10-05, 2023-03-08 lots missed). (In every B2 and B4 configuration the worst lot, D1·GDX 2023-02-06, was still entered unchanged; only a few B3 settings avoided it, at large cost.) B2 (adaptive) is the mildest (median −$1,317 on GDX; the representative point
   −$12,191), B3 and B4 cost more (median −$28,000 to −$30,000 on GDX; −$51,000 to −$56,000 on VGT, where they block the
   2022 recovery entries). A few B points are slightly positive (B2 S 3% D 1% +$2,463; B3 upCloses n 1 +$695 with DD −$1,970;
   B4 cooldown 2 sessions +$807 with DD −$2,131) — single-path effects of shifting one or two GDX entries.
6. **The existing protective stop (A2) is inert at N/original's distances and harmful when tight.** At ≥ 10–12% (both
   books, both activations) the ledger is unchanged in most cases; at 3–6% on GDX it costs up to $119,771. New L0 with a 6%
   GDX stop: −$48,311 and DD +$8,122. This repeats Assignments 2–3 ("almost never reached").
7. **Combinations** of a late A1 or a tight A2 with the cooldown (A1m + B4m, A2t + B4m on GDX) are the only points that
   lowered both the marked DD (−$1,242 / −$1,782) and the worst D1 MAE (−$1,112 / −$1,652) at −$7,105…−$7,645 of net
   (98.0–98.2% retention). They are representative points chosen a priori, not optimized; whether they are stable is unknown.
8. **New L0 behaves like N/original** at the representative points (A1m GDX −$51,712 with DD +$13,655; A3t GDX −$111,958 with
   DD +$19,273 and 17 losses; B2m −$15,538), so the findings are not an artefact of N/original's own RC controls.

## 2. Per-family results (N/original; Δ vs the benchmark; full tables in `reports/tables/s6-screening.md`)

| Arm | Target | n | Inert (same ledger) | Δ net median (min / max) | Δ marked DD median (max) | Configurations ≥ 95% / ≥ 90% retention with a lower worst D1 MAE |
|---|---|---:|---:|---|---|---|
| A1 decline exit | GDX | 1,575 | 525 | −$10,274 (−$154,034 / +$894) | $0 (+$11,535) | 35 / 197 |
| A1 | VGT | 1,575 | 877 | $0 (−$74,943 / +$996) | $0 (+$14,212) | 0 / 0 (167 lower VGT's own worst MAE at ≥ 95%) |
| A1 | BOTH | 1,575 | 407 | −$22,211 (−$170,847 / +$894) | +$610 (+$19,243) | 41 / 179 |
| A2 protective stop | GDX / VGT / BOTH | 22 / 22 / 21 | 10 / 14 / 9 | −$1,274 / $0 / −$1,274 | $0 | 0 / 2; 0 / 0; 1 / 3 |
| A3 early stop | GDX | 96 | 15 | −$25,750 (−$157,470 / $0) | +$851 | 0 / 6 |
| A3 | VGT | 96 | 50 | $0 (−$48,157 / $0) | $0 | 0 / 0 (30 lower VGT's own) |
| A3 | BOTH | 96 | 15 | −$29,613 (−$168,992 / +$8) | +$1,584 | 2 / 8 |
| B1 decline gate (existing) | GDX / VGT / BOTH | 64 / 64 / 63 | 3 / 48 / 3 | −$32,014 / $0 / −$32,014 | $0 | 0 / 0 everywhere |
| B2 adaptive | GDX | 420 | 138 | −$1,317 (−$102,349 / +$2,463) | $0 (+$18,982) | 0 / 0 |
| B2 | VGT / BOTH | 420 / 420 | 224 / 98 | $0 / −$24,748 | $0 | 0 / 0 |
| B3 recovery-confirmed | GDX / VGT / BOTH | 112 each | 22 / 15 / 6 | −$28,322 / −$55,789 / −$68,509 | $0 / $0 / +$1,344 | 0 / 1 (GDX) |
| B4 cooldown | GDX / VGT / BOTH | 49 each | 9 / 4 / 1 | −$30,306 / −$55,789 / −$59,952 | $0 / $0 / +$2,763 | 0 / 0 |
| B replacement (GDX gate OFF) | GDX | 27 | 0 | −$37,062 (−$106,539 / −$4,956) | +$4,125 | 0 / 0 |
| Combinations | GDX / VGT / BOTH | 14 each | 0 / 2 / 0 | −$22,197 / −$30,621 / −$52,412 | +$1,155 / $0 / +$1,610 | 4 / 7; 0 / 0; 1 / 1 |

Every configuration kept the marked DD ≤ $35,000 except 43: B2 on GDX (12) and BOTH (12), A1 on BOTH (7), B replacement (6), B4 on GDX (3) and BOTH (3); the largest is $49,862.69.

**A1 (rate-of-decline exit).** About a third of the GDX grid and over half of the VGT grid is inert (thresholds above the
development paths' joint severities, Q ≥ 10–15%, or long full windows). Where it acts, it mostly exits losing positions
earlier — but the losses it shortens are small, and the freed slot changes later funding. The frontier within 95%
retention is formed by **late-acting, entry-loss-led settings** (Q ≤ L, k = 4–5, full or clamp references): e.g.
`GDX L 3.0% Q 2.0% k 5 full next-session` −$1,199 (99.7%), worst D1 MAE $6,047 (−$2,000), DD $19,175 (−$285), one lot
interrupted (2023-02-06: −$6,455 → −$3,392 on 2023-02-14), three missed and four added GDX lots; `BOTH L 4.0% Q 2.0% k 4
clamp` −$6,178 (98.4%), worst MAE $5,591. These behave like a late static stop with a weak rate filter, not like the
"rapid deterioration" hypothesis. **Genuinely rate-led settings (Q ≥ L, small k, entry-day) are the most harmful**: they
fire in fast crashes whose positions recover (March 2020). The three reference methods give almost identical frontiers
(the clamp, full and market versions of the best VGT point coincide), consistent with S2.

**A3 (early stop).** Short, tight windows with entry-day activation are the most harmful configurations of the whole
screen (A3t on GDX −$95,850; New L0 −$111,958 with 17 losses). Long windows (7–10 sessions) at 4% on both books are on the
frontier (−$5,569, 98.6%; worst MAE $5,591) — but of the three D1 lots it cut earlier, the two VGT lots lost **more**
(2022-06-13: −$963 → −$4,186; 2022-09-22: −$2,903 → −$4,307) and only the GDX 2023-02-06 lot lost less (−$6,455 →
−$4,367); four lots were missed and seven added.

**B2–B4 (post-loss restriction).** Activity is real (B2m GDX: 11 armings, 22 blocked sessions, releases 3 deeper / 8
rebound; B4m: 10 armings, 48 blocked sessions) but the blocked armings were mostly followed by profitable recoveries in
2021–2023. Replacing N/original's GDX decline gate by a restriction is worse than extending it (all 27 replacement points
lose $4,956 or more; removing the gate alone costs $4,956, and the B1 grid's median K/r/c variant $32,014). Severity thresholds ≥ 8–12% make B inert on GDX (few
losses reach them). B3's SMA method is the most expensive on VGT (n 10: −$58,783, exposure −4.9 points): it blocks the
re-entries of 2020 and 2022.

**B1 (existing decline gate).** Varying K/r/c on GDX never improved N/original's development net (it was selected on this
history); turning the gate ON for VGT is mostly inert (48 of 64). This is a re-screen of an existing gene, reported for
comparison with B2–B4 only.

## 3. Representative points (both subjects; full list in the tables file)

| Subject | Point (target) | Net | Δ net | Marked DD | Worst D1 MAE | Worst D1 realized | Lots / losses | Interrupted (recovered winners lost) |
|---|---|---:|---:|---:|---:|---:|---|---|
| N/original | A1m (GDX) L 5% Q 5% k 2 clamp | $332,001 | −$56,030 | $25,392 | $6,935 | −$6,935 | 33 / 7 | 1 (0) |
| N/original | A1t (GDX) L 3% Q 4% k 1 clamp entry-day | $324,997 | −$63,034 | $19,460 | $8,047 | −$6,455 | 35 / 8 | 2 (2: $49,817 → −$9,285) |
| N/original | A1w (GDX) L 8% Q 8% k 3 | $388,031 | $0 | $19,460 | $8,047 | −$6,455 | inert | — |
| N/original | A3m (GDX) 5% 3 sessions | $367,348 | −$20,683 | $21,900 | $8,047 | −$6,455 | 33 / 6 | 0 |
| N/original | A3t (GDX) 3% 2 sessions entry-day | $292,181 | −$95,850 | $20,896 | $8,047 | −$6,455 | 33 / 9 | 3 (2: $40,645 → −$6,431) |
| N/original | B2m (GDX) S 2% D 3% U 3% | $375,840 | −$12,191 | $19,308 | $8,047 | −$6,455 | 32 / 4 | 0 |
| N/original | B3m (GDX) rebound S 2% U 3% | $354,502 | −$33,529 | $20,919 | $8,047 | −$6,455 | 32 / 5 | 0 |
| N/original | B4m (GDX) cooldown S 2% 5 sessions | $357,110 | −$30,921 | $23,584 | $8,047 | −$6,455 | 31 / 6 | 0 |
| N/original | A1m + B4m (GDX) | $380,386 | −$7,645 | $18,218 | $6,935 | −$6,935 | 30 / 3 | 1 (0) |
| N/original | A2t (6%) + B4m (GDX) | $380,926 | −$7,105 | $17,678 | $6,395 | −$6,395 | 30 / 3 | 1 (0) |
| N/original | A1m (VGT) | $357,141 | −$30,890 | $19,460 | $8,047 | −$6,455 | 32 / 5 | 0 (slot displacement of 2 GDX winners) |
| New L0 | A1m (GDX) | $331,009 | −$51,712 | $33,114 | $6,935 | −$6,935 | 38 / 10 | 2 (0) |
| New L0 | A2 stop 6% (GDX) | $334,411 | −$48,311 | $27,582 | $6,456 | −$6,456 | 37 / 8 | 3 (0) |
| New L0 | A3t (GDX) | $270,763 | −$111,958 | $38,733 | $9,520 | −$9,520 | 45 / 17 | 4 (3: $51,566 → −$9,528) |

**Per-year attribution** (BOTH books, Δ vs N/original): every representative point's damage lies in 2020, 2021–2023
(none before 2020 or in 2024): A1m −$30,890 (2020), −$25,626 (2022), −$30,213 (2023); A1t −$58,615 entirely in the 2020
crash window; A3t −$65,694 in the 2020 crash window; B3s −$55,789 in 2020 (the rebound window) and −$35,615 in 2022; B4m
−$17,389 in 2022. The 2018Q4 episode is unaffected everywhere. Development's two regime breaks (the 2020 crash, the
2022 bear) carry the entire effect — few independent episodes.

## 4. What did not work (reported as thoroughly as what did)

- Entry-session activation of either new exit at tight levels (it cuts the fast-recovery entries D1 is designed to buy).
- Every B method as a standalone overlay on N/original, and every replacement of the GDX decline gate.
- The market-context reference as a distinct structure (no observable difference from clamp on this history).
- Rate-led A1 settings (Q ≥ L, k 1–2): they act in crashes, the incumbent's most profitable episodes.
- Tight A2 stops (3–8%) on GDX.
- No fixed overlay improved the worst D1 MAE by more than ≈ $2,500 without losing ≥ 1.5% of net, and none improved it at
  100% retention.

These are fixed-phenotype results: the D1 parameters were not re-optimized around the mechanisms. They do **not** exclude
any family from the optimization (PROTOCOL.md §7); in particular a re-optimized D1 entry (X, L, Y, W, P) could change which
trades the slot funds after an early exit.

## 5. How changed capital paths were reconciled

Every configuration's P&L comes from its own continuous marked-equity path (minute marks rebuilt from raw bars and
reconciled to the engine). Lot matching by (book, entry instant) is used only to attribute: across the representative
points, the profit change is carried mostly by **missed** and **added** lots, not by the interrupted ones (e.g. A2t + B4m
on GDX: 4 missed lots worth $32,897 in the benchmark, 2 added worth $25,732, 1 interrupted −$6,455 → −$6,395). The
"recovered winners lost" column counts benchmark winners cut to a smaller net by a decline, early or protective exit.
Exposure changes are small (median Δ −0.0 to −5.0 points); no reported risk reduction is explained by trading less except
B3/B4 on VGT (exposure −4.7 points with no risk gain).

## 6. Implications for the proposed optimization (no domain or family changed)

- Every family keeps its full Appendix A domain and its protected strata in the proposal; the screening supplies
  hypotheses, not exclusions: (i) a D1 re-optimization must be allowed to adapt entries to an earlier exit (the main
  harm is the slot path); (ii) late, entry-loss-led A1 and long-window A3 are where fixed overlays came closest; (iii) the
  entry-day alternatives must stay protected (their failure here is a fixed-phenotype result).
- The D1-specific objective (worst D1 trade principal loss) is necessary: the pooled marked DD barely moves while the
  worst D1 lot changes by $2,000–$2,500, and Growth's profitable lots dominate the pooled DD window.
- The development history offers few independent loss episodes (2016–2017 GDX, 2020, 2021, 2022–2023): chronological folds
  and neighbourhoods, not single paths, must decide.

## 7. Limitations

One market history; fixed incumbents selected on this window; many near-equivalent grid points (knife edges on sub-percent
thresholds); no neighbourhood, fold or validation evidence; CPU diagnostic (the GPU cross-check of S7 is pending, ENGINEERING_
VERIFICATION.md §5); historical compliance is not a guarantee, and no stop or exit is a loss cap (gaps).
