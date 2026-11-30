# BASELINE_AND_PRIOR_EVIDENCE — D1 downside protection, Assignment 1

Evidence categories (standard 5.0.0 §0.3): every new figure in this file is **formal historical research on the
development window only** (D24, 2016-01-04 → 2024-12-31), a non-official CPU diagnostic. Validation, full-run and
post-validation figures are quoted **from sealed or committed records** (integrity-verified, no door reopened) and are
labelled; the post-validation ones are prior exposure only.

## 1. Verified architecture of the benchmarks

| Item | N/original | New L0 | Source (verified) |
|---|---|---|---|
| Identity | `rc1-f1a8b57cb02455c3` (Assignment 3 Track N `C24/informed/GD.VB/R2#1 profit`, cell GD1.VB0; Priority 3 quad `ebde8a24d63a0211`) | `a2e385640ca61012` (5B `C24/L0/informed/R1#1 profit`, cfgId `67cfdd9b62d1e16f`) | `research/vg-l0-full-joint/FROZEN_SELECTION.json` (sha256 `4080d4b1…`), `research/vg-lifecycle-matched-optimization/FROZEN_SELECTION.json` (sha256 `cd223a0d…`), read by `src/d1-downside-protection/subjects.ts` with the pins checked |
| D1·VGT grid (X, Y, stop, hold, L, buffer, P, W) | 237, 2, 73, 15 d, 70, 42, 103, 41 | 237, 9, 73, 15 d, 72, 42, 103, 41 | idem |
| D1·VGT controls | protective stop 12.0%, next-session; legacy hold; no gate | none (legacy) | idem |
| D1·GDX grid | 277, 2, 61, 13 d, 232, 24, 152, 10 | 277, 1, 61, 13 d, 232, 25, 152, 10 | idem |
| D1·GDX controls | protective stop 15.9%, next-session; adaptive hold 13 → 28 d once the post-entry high ≥ entry × 1.070; decline gate K 3, r 70%, c 60 sessions | none (legacy) | idem |
| Growth·VGT (frozen in every run) | `134e40dc8739b464` | `6b5f909b30cfa516` | idem |
| Growth·GDX | OFF (Priority 3's placeholder, never run or funded) | OFF | V options `{ enabled: { 'G:GDX': false } }` |
| Allocator | Priority 3's L0 pool: one exclusive funded $100,000 slot, no compounding, no preemption; D1 first, then GDX before VGT at one instant; a refusal never feeds back (the book keeps its virtual trade); a partial exit keeps the slot | same | `src/vg-d1-growth-joint/pool.ts` header |
| Economics | 5 bps per executed side, $0 commission; 11% simple interest on outstanding principal, calendar days ÷ 365, from the entry session's date; stops fill at the level or the gapped open, no extra slippage; fractional shares; price only | same | `src/vg-d1-growth-joint/context.ts` economics |
| D1 arming / accounting | harmonized: arming from the door's first session, accounting from the 2016-01-04 close | same | evaluate.ts (`d1Arm` not native) |
| Maximum hold | calendar days, loss-only at the open (legacy); GDX adaptive in N/original | calendar, legacy | `ExitManager.evaluate` |
| Shadow / delayed-entry eligibility, staged stops, session hold | OFF | OFF | — |
| Engine path | RC 2 `runWithControls2` on Priority 3's books and pool + `recordOf` (the path of `npm run manual-eval` and Strategy Lab's catalog) | same (legacy controls = Priority 3's `run`) | `src/d1-risk-controls-rc2/run.ts` |

## 2. Data identity and chronology

- R1 (`config/research/date-ranges.json`): development 2016-01-04 → 2024-12-31; validation 2025-01-01 (first session
  2025-01-02) → 2026-10-30. The standard defines no "reserved final holdout" window: sessions after 2026-10-30
  (2026-11-02 → the latest common complete session 2026-11-25 in the files) are **manual post-validation evaluation**
  only (standard 5.0.0 §1.13); calling them a final holdout does not make the examined November observations
  independent.
- Canonical files: one per symbol (`data/VGT/data.csv`, `data/GDX/data.csv`), unchanged by this study (no refresh, no
  append, no new partition). Today's files end 2026-11-25 (VGT 53,976,698 bytes, sha256 `dfde0f77…`; GDX 80,741,665
  bytes); every earlier version is a verified byte prefix (`config/market-data/vintages.json`).
- **Development door used for every new figure: D24** — Priority 3's physical byte-prefix files (an established cache,
  not a new partition): GDX 63,940,594 bytes / 1,189,831 rows / sha256 `f78dbe2a1f88666b0095bde886903af4453df79147bc96da7dc916011ff5094c`
  / last row 2025-01-01T00:56Z; VGT 42,469,694 / 743,918 / `c144619f0104403710098911b31cb1e84982ca6b724e29003a4ab40770bf9ecb`
  / 2024-12-31T21:11Z; 2,264 common sessions. Each file is verified by size, sha256 and last row before parsing
  (`verifyDoorFile`); every opening is logged in `results/doors.jsonl`. VGT's only split (8:1, 2026-04-21) lies outside
  development; GDX has none, so D24 needs no forward split adjustment.
- Manifest pins (hashes only): the canonical prefixes through 2026-10-30 (VGT 53,395,054 bytes `2ee06310…`; GDX
  80,036,100 bytes `77dba9b2…`), verified by the preflight (PASS).

## 3. Development-prefix reproduction (stage S1, sealed `results/baseline/baseline.json` `c99d319b…`)

| | N/original | New L0 | Sealed target |
|---|---:|---:|---|
| D24 net | $388,031.02 | $382,721.46 | equal to the cent (GPU Phase 3 finalist parity `final-finalists.json`: CPU = GPU = Assignment 3's sealed centre) |
| Marked minute DD (strict) | $19,459.83 | $19,459.83 | equal |
| Funded lots | 32 (28 wins, 4 losses) | 34 (29 / 5) | equal |
| Ledger reconciliation (risk-metrics `reconcile`) | 453,480 engine minute marks rebuilt, 0 unmatched; Σ lots = net | 458,837, 0 unmatched | — |
| Liquidation-basis DD / banked DD (liq.) / realized DD | $19,448.94 / $10,383.82 / $6,821.01 | identical | — |
| Worst trade principal loss (marked / liq.) | $8,046.67 / $8,092.81 (D1·GDX lot 26, 2023-02-06) | identical | — |
| Worst realized trade | −$6,455.48 (D1·GDX, maximum hold, 2023-02-21) | identical | — |
| Booked by book | D1·GDX $195,841.81 (18 lots); D1·VGT $102,701.13 (7); Growth·VGT $89,488.08 (7) | D1·GDX $193,865.45 (22); D1·VGT $99,367.92 (5); Growth·VGT $89,488.08 (7) | — |
| Decisions granted / refused | D1·GDX 18 / 19; D1·VGT 7 / 4; Growth·VGT 7 / 3 | — | — |
| Interest / costs | $61,479.45 / $3,424.87 | $62,112.33 / $3,622.53 | — |
| Exposure (sessions with a funded lot at the close) | 63.4% | 64.1% | — |

**Standalone D1 diagnostics** (each D1 book alone in the pool; equal to the book's own standalone run to the cent — the
single-family identity; residues ≤ $0.005 from arithmetic order): N/original D1·GDX $163,924.96, DD $27,053.38, 37 lots,
worst realized −$10,070.26, worst principal loss (liq.) $12,364.80; D1·VGT $96,150.10, DD $23,074.95, 11 lots, worst
−$12,419.46. **The pooled D1·GDX book earned more ($195,842) than its standalone run and its worst funded loss was smaller
(−$6,455): the slot was occupied during most of the standalone book's severe losses** (19 of its 37 decisions were
refused). Severe D1 losses in this portfolio are therefore partly a capital-path phenomenon; summing standalone results
would misstate both profit and risk (brief §1).

**Historical full-run and post-validation figures, verified by integrity only** (`results/baseline/provenance.json`; no
door reopened): N/original's sealed Assignment 3 validation record (`research/vg-l0-full-joint/results/validation/validation.json`,
sha256 `05cddeeb…`, sealed 2026-11-17) — development $388,031.02 (= S1), validation P&L $94,669.70 (reset DD $20,385.99),
full net through 2026-10-30 **$482,700.73**, DD **$20,385.99**, 44 lots; New L0 $479,605.18 / $20,385.99 / 46 lots.
P5-NS validation record (sha256 `451cdce6…`) verified. The manual post-validation evaluation through 2026-11-25
(`docs/data-updates/2026-11-27/n-original/all-through-2026-11-25/`, committed in `1bb425cc`, blobs unchanged) —
$477,002.83 net, $25,794.56 marked DD, 46 lots; lot 45 = D1·GDX entered 2026-11-12 09:33 ET at 82.94, protective stop
2026-11-20 11:01 ET at 69.75254 (= 82.94 × (1 − 0.159), the stop level), net −$16,225.15 (MAE −16.23% of principal).
Every figure quoted in the brief matches. **These post-validation numbers are prior exposure; none is used for any
choice in this study.**

## 4. Loss and MAE definitions (kept apart; units explicit)

| Quantity | Definition | Units / sign |
|---|---|---|
| Price-only adverse excursion (close) | min over the lot's marking instants (its symbol's minute closes from the fill minute, then each session close) of price ÷ raw entry − 1 | fraction, ≤ 0 typically |
| Price-only adverse excursion (low) | min of the minute lows from the fill minute to (excluding) the exit minute, and the exit's raw fill | fraction (intraminute) |
| Signed worst mark ("canonical MAE", the engine's `worst`) | min(lowest marked P&L, final net); marked P&L = shares × price − principal − accrued interest (no exit cost) | dollars on the lot's principal; **may be positive** (a lot that never marked below cost net of interest; e.g. N/original lot 17, +$432.88) |
| Adverse magnitude | max(0, −signed worst mark) | dollars ≥ 0 |
| Trade principal loss (marked / liquidation-equivalent) | risk-metrics METRIC_SPECIFICATION §4: the deepest marked (or marked − open shares' sale cost) lot P&L below its funded principal, intratrade and at the exit, floored at 0 | dollars ≥ 0 |
| Realized loss | max(0, −net) of a closed lot | dollars ≥ 0 |
| Conventional marked DD | strict-tracker maximum minute drawdown of the portfolio's marked net | dollars; % of the fixed $100,000 budget |
| Banked-capital DD | largest shortfall of the marked (liq.) net below the banked high-water mark max(0, best realized net so far) | dollars |

Conventions: the funded principal is $100,000 per lot (per-lot denominators are that principal; portfolio DDs use the fixed
$100,000 budget, never peak equity); interest 11% simple from the entry session's date (an MAE at a later date includes more
interest); costs 5 bps per side (the entry cost is inside the cost basis; the exit cost only in the liquidation basis and
the realized net); fills are actual simulated fills (opening prints, stop levels, gaps); share units are fractional; the
sampling is the lot's own symbol's completed minutes plus each session close. MAE is never a realized loss: development
lots marked as low as −$8,046.67 and realized −$6,455.48 (lot 26); N/original's lot 8 marked −$4,895.68 and realized
+$38,895.56.

## 5. Development MAE and path diagnostics (S1 funded lots; S2 D1 virtual trades, sealed `results/diagnostics/paths.json`)

Full tables: `reports/tables/s2-paths.md`; funded-lot ledgers: `results/baseline/lots-*.csv`.

**Funded D1 lots (N/original, 25 lots).** Floored adverse magnitude median $2,084, p90 $5,313, p95 $5,956, worst $8,047
(worst-10% mean $6,561). The four losses: D1·VGT 2022-06-13 (−$962.56, maximum hold), D1·VGT 2022-09-22 (−$2,902.77,
maximum hold, MAE −5.76% at session 6), D1·GDX 2023-02-06 (−$6,455.48, maximum hold, MAE −7.67% at session 9), D1·GDX
2023-02-22 (−$365.53). Every funded D1 loss is a maximum-hold exit; MAE comes late (sessions 3–9).

**D1 virtual trades (83 unique trades of either benchmark's books; funded lots are a subset).**

| Deepest close-based entry loss reached | Trades | Winners | Losers | Winners' net | Losers' net | Median sessions to first reach |
|---|---:|---:|---:|---:|---:|---:|
| ≥ 2% | 48 | 16 | 32 | $158,273 | −$143,895 | 1 |
| ≥ 3% | 36 | 7 | 29 | $85,771 | −$137,703 | 2 |
| ≥ 5% | 22 | 3 | 19 | $33,322 | −$123,657 | 4 |
| ≥ 8% | 6 | 0 | 6 | $0 | −$56,911 | 5 |
| ≥ 10% | 3 | 0 | 3 | $0 | −$32,621 | 4 |

Joint severity (max over minutes of min(entry loss, k-session decline)): winners median ≈ 1.1%, max 6.5%; losers median
3.7–4.6%, max 8.6–10.8% (k = 1…5). The **market-context** reference (pre-entry closes) gives almost the same joint
severities as the **entry-clamped** reference (the counts above 3%/5%/8% differ by at most two trades), because the deepest losses occur
several sessions after entry; the market context at the fill is modest (1 − entry ÷ the close k sessions before: median
1.0% at k = 1, 5.5% at k = 5). **Losers are mostly D1·GDX maximum-hold exits with 4–12% deepest losses reached late
(median 5 sessions)**, many in 2016–2017 and 2021–2022 (strings of losses inside one regime).

**Recovery trades that a fixed or rapid-decline exit would interrupt (development evidence).** Three winners fell ≥ 5%:
D1·VGT 2020-03-17 (−6.10% at session 4, then +$5,641), **D1·GDX 2020-03-19 (−5.54% within 3 minutes of the fill, then
+$10,921; N/original's funded lot 9)** and D1·GDX 2022-10-25 (−6.50% at session 7, then +$16,760). N/original's March 2020
GDX lots illustrate the risk at the first minutes: lot 7 (03-12, −3.67% within 19 minutes, +$1,749), lot 8 (03-16, −4.85%
close / −5.49% low within 7 minutes, then **+$38,895.56**), lot 9 (03-19, −5.54% / −5.79% within 9 minutes, +$10,921.13),
lot 10 (03-23, −2.04%, +$17,058.80). A 5% entry-session stop or an entry-day decline exit would have cut lots 8–9 (≈ $50k of
development profit). **A rapid decline is not automatically a bad trade**; the screening reports every such interruption.

## 6. Prior evidence and what transfers

Working notes with full citations: `reports/notes/survey-early-risk-studies.md`, `reports/notes/survey-vg-l0-lineage.md`.

**The early studies (research/risk-management/, 2026-10-12/13).** Verified from their reports: a daily-bar Python replica
of the old allIn phenotype (10% dip below the 90-session high, 8% profit-conditional trailing stop, 15-day loss exit),
single-symbol VGT/QQQ sleeves (2005–2015 and 2016-10 → 2026-10, 2025–2026 included), **fixed predetermined overlays**
on that unoptimized baseline, the strategy's own parameters never re-optimized, and **exit families and re-entry families
always tested separately** (a stop paired with a re-entry delay was explicitly deferred). Protective exits (8%, 10%, 5%
for 5 sessions) lowered profit on all datasets, raised DD in 11 of 12 cases and created chains of stop-outs with immediate
re-entry; recovery-confirmed re-entry (two up closes, SMA10, +3% from the post-exit low; armed by any loss) lowered profit
12 of 12, partly because micro/interest-only losses armed it; lower-price re-entry (3/5/8% below the loss exit) cut DD
but mostly by deleveraging, with knife-edge misses at V-bottoms; the adaptive program found the exit price the right
anchor, a retracement reset necessary and a materiality trigger (≈ 0.5%) helpful, but its advantage was era- and
instrument-local. No rate-of-decline exit and no standalone cooldown was ever tested.

**What remains applicable (structural lessons):** a stop with immediate re-eligibility can turn one loss into a chain;
gaps make stop fills worse than the level; short recovery confirmations do not separate failing rallies from V-bottoms;
releases need a reset (no-reset latches deadlock; time-only resets were weak); arm only on material losses; judge risk
reduction against exposure (deleveraging explains much of it); outcomes swing on sub-percent thresholds.

**What does not transfer:** the magnitudes (a different baseline: ≈ 22–28% dip with a trailing-buy rebound, continuation,
buffer, loss-only maximum hold and a net-profit trailing stop); daily-close fills on adjusted prices vs minute fills with
costs; fixed overlays on an unoptimized baseline vs an optimized D1 whose other genes can co-adapt; single-symbol sleeves vs
a pooled VGT + GDX + Growth slot where a mechanism also changes **which** trades get capital (§3); and the early studies'
heavy reuse of the same two tech ETFs.

**The VG L0 lineage (2026-11-12 → 11-25).** The walk-forward diagnostic found D1 had no loss exit before the maximum hold
(62 of 64 losing D1 lots in failing slices exited at the hold or buffer) and recommended "a D1 loss protection before the
maximum hold"; RC 1 (protective stop, hold policies, decline gate) and RC 2 (entry-day activation) followed; in
Assignments 2–3 and P5-NS the protective stops (9–25%) were "almost never reached" and inert at the C24 primaries, the hold
policies did most of the work (from losers that later recovered) and the decline gate mattered (N/original's edge over
New L0 is mostly its GDX gate). P5-NS (44.6 M GPU evaluations) found no material successor; the independent search failed
chronologically. The risk-envelope pilot ($40k / $25k / $25k) **ran and completed (2026-11-22, outcome "worse")**; its
follow-ups recommended not adopting it — this study neither launches, alters nor substitutes it.

## 7. Prior exposure disclosure

2016–2024 selected both benchmarks (informed lanes, hindsight); 2020 and 2022 were examined by many studies; 2025–2026 is
previously examined validation history; the November 2026 sessions (manual post-validation, 2026-11-27) and lot 45 were
inspected by the user and motivated this hypothesis. This study derived no threshold, mechanism, range or gate from them;
it reads only D24 for new outcomes. Future prospective evidence needs a configuration frozen before the observed sessions
and a pre-registered prospective study (standard §1.15).
