# MSD1-SD02 — report: expanded security discovery and recurring-recovery detection

Brief `brief/BRIEF.md` (sha256 `cae5bb3a…`); protocol 1.0.0 (`PROTOCOL.md`, freeze 1 `results/protocol-freeze.json`
`890a2e28…`, commit `1dd13b15`); data manifest frozen at freeze 2 (`results/data-freeze.json` `cf728f05…`, commit
`bd51680c`); amendments AM1–AM3 (`AMENDMENTS.md`). Standard 5.0.0, scope diagnostic (departures DP1–DP4).

**Evidence category:** descriptive raw-price discovery under the owner's SD02-only full-history authorization. Every
dollar figure is the frozen **economic proxy** on one hypothetical $100,000 non-compounding slot (5 bps per side, 11 %
simple interest, next-open entry and exit) — never a D1 backtest, never a pooled result, never realizable profit.
**Zero official GPU evaluations; zero D1, pool or strategy backtests; no parameter fitted.** Raw-price ranks are not
shown to predict D1 profitability; that is SD03's empirical question.

## 1. What was done

| Stage | Result |
|---|---|
| SD02A detectors | R-H (full recovery), HYS (hysteresis) and the new APR (actual partial recovery: observed rebound ≥ θ/2 from the post-trigger trough, then a local reference) in one frozen state machine; **initial-crossing correction** for all three (an event counts only on a genuine downward crossing after a full L-session warmup; a left-truncated initial decline must reset first); parent full-cycle IDs (E000 for the initial decline) and detector-specific local-cycle IDs; rearm diagnostics. 31 synthetic tests incl. future mutation and truncated prefixes for all three detectors. |
| Bridge to SD01 | SD01's 67 D24 tables = its manifest; SD01's own code rerun → 33/33 result files byte-identical; SD02 legacy mode → SD01's R-H and HYS cell records, 2 × 2,206,176 fields, 0 mismatches; SD01's ranks reproduced 67/67. Decomposition B0→B4 (§6). |
| SD02B data | Snapshot session **2026-12-08** (latest completed NYSE session; determined 2026-12-09 07:27 ET). 108 analyzed: 70 from the local Alpaca SIP minute files (read-only snapshot pins + SIP minute tails from each file's last date, overlap rows identical) and 38 from Alpaca SIP daily bars (raw + split-only); all 14 SD01-blocked names recovered; 0 unavailable; no cost. |
| SD02C ranking | Full grids (7 θ × 6 τ × 8 h) for the three detectors at L 60/20/120; per-detector equal-weight scores and the predeclared consolidated score (1/3 each) over 102 comparable (MAIN) names; 4 SHORT and 2 NONCOMPARABLE names placed separately; 17 sensitivity variants + 2 descriptive views; liquidity gate; complementarity; candidate tiers (`CANDIDATES.md`). |
| Budget | CPU: extraction 209 s, analysis 124 s (pilot 2.7 s), bridge 17 + 12 s, causality 5 s, report/charts < 1 min; total numerical CPU < 10 min of the 8 h ceiling. Acquisition: 70 minute tails, 100 + 4 daily requests, 1,580 first-hour windows (§4.4). |

## 2. Data, conventions and quality

### 2.1 Universe and the 14 previously blocked names

Metadata-only selection before any SD02 data were acquired (`inputs/UNIVERSE.json`): the 67 SD01 locals, GDXJ/OIH/XLRE,
the 11 Stooq-only names and 27 new names chosen for exposure gaps; 53 further names considered and not analyzed (each with
a reason: near-identical exposure, expected illiquidity, product-type exclusions, COPX by owner decision, Stooq aliases).
**All 14 SD01-blocked names were recovered at no cost:**

{{frag:blocked14}}

Full inventory of every considered name with its status, source, coverage and reason:

<details><summary>Inventory (161 rows)</summary>

{{frag:inventory}}

</details>

Survivorship and selection: the universe was chosen in December 2026 from funds alive today; delisted funds are absent;
the full-history-selected universe could not have been known in 2016 and no retrospective claim is made. GDXJ and OIH
are SHORT only because the local canonical files begin 2016-05-02 (data availability, not fund inception); XLC (first
session 2018-06-19) and PAVE (2017-03-09) are genuinely later inceptions. Annualized frequencies use each name's own
eligible years.

### 2.2 Sources, sessions, adjustments

- **Minute-local (70):** canonical files read as snapshot byte pins (68 end 2026-10-30, GDX/VGT 2026-12-01), plus SIP
  minute tails downloaded with `scripts/download.sh` from each file's last New York date through 2026-12-08; on every
  overlap session the tail rows equal the canonical rows (0 differing, 0 missing). Regular-session bars only (the tail's
  extended-hours bars to 22:04 ET are dropped); close = the closing print; turnover exact (Σ OHLC4 × volume of regular
  minutes). All 70 end 2026-12-08.
- **Daily-only (38):** Alpaca SIP 1Day bars. **Comparability rule (frozen) passed** on the 12-name overlap sample (32,988
  common sessions): pooled median |Δopen| = |Δclose| = 0.0 bps, p99 14.0 / 15.4 bps (limits 5 / 50 bps); vendor-derived
  splits = the ledger for all 12. Per name the close matches exactly on 14–98 % of sessions (QQQ 14 %, DIS 28 %: the daily
  bar's close is not always the closing-auction print; DIS p99 47.8 bps is the largest). Daily volume includes
  extended-hours trades: the proxy/exact turnover ratio has a median 1.079 (range of names 1.01–1.28), so daily-only
  turnover is divided by **1.0787** before every liquidity threshold.
- **Splits:** ledger for minute-local names (the ledger's entries incl. 2025-12-05 XLE/XLU/XLY/XLB/XLK, 2026 VGT/VOOG/IWF);
  vendor split steps for daily names (e.g. NVDA 2021-07-20 ×4 and 2024-06-10 ×10, AMZN/GOOGL ×20 in 2022, USO 1/8 2020,
  UNG 1/4 in 2018 and 2024, SOXX and ITA ×3 on 2026-11-05, VUG ×6 2026-04-21). Causal forward factors; ratio metrics
  are base-invariant. **Price-only** (no dividends); XLF 2016-09-19 special distribution normalized as SD01.
- **Quality:** QOK 100, QREVIEW 6 (EDV, IGV, IYT, KIE, VOOG, VPU: > 10 % sparse minute sessions), **QBLOCK 2: QUAL and
  MTUM** — an unexplained −75 % gap on 2026-11-05, a 4-for-1 split absent from the ledger (compiled 2026-10-25). They are
  NONCOMPARABLE in every frozen table; AM3 (exploratory) confirms the vendor's ×4 split and would place them ≈ #41 / #30.
  Overnight moves ≥ 15 % are listed per name in `results/data/quality.csv`; all are genuine market moves (e.g. the
  2026-11-20 sell-off and 2026-11-23 rebound: NVDA +33 %, EWT +23 %, SMH +17 %, SOXX +15 % at the open, consistent across
  both sources; AMD +37.5 % 2025-10-06; EWZ −25.5 % 2026-10-26), not data errors.

### 2.3 Liquidity gate (a basic eligibility filter, never a score input)

Cohorts F1–F6 (F6 = 2026 through 12-08). Labels: **CLEAR PASS 60, DAILY-PASS 20 (minute-unverified), REVIEW 12,
CLEAR FAIL 16** (before the minute check of §4.4). The MININSUF fix works as intended: SD01's seven bond ETFs labelled
REVIEW only for too few windows are now CLEAR PASS (AGG and SHY through the ≥ $100M exception; EMB, HYG, IEF, LQD, TIP now
have ≥ 10 windows). MTUM moves from CLEAR PASS to REVIEW only through its QBLOCK. Strong recovery scorers **CIBR (#2),
EZA (#12), KIE (#14), PICK (#16), SIL (#30)** are CLEAR FAIL because one historical cohort median is below $10M (CIBR
$2M in 2016–19 but $121M in 2026; SIL $4M → $113M; EZA has fallen to $5–11M) — excluded from the tiers by the frozen
rule; shown for the owner (NEXT.md D4). **IYT:** cohort medians $39M/37M/34M/30M/26M/46M (F1→F6), P10 $13–24M, 122
first-hour windows with none above 10 % of turnover → **REVIEW** under the uniform rule (two cohorts below $30M), as in
SD01; A04B's minute-level borderline evidence (≈ 11 minutes for $100k at 10 % participation) stands; no waiver.

{{frag:liquidity}}

## 3. Detectors (SD02A)

### 3.1 Raw counts and rearm behaviour (MAIN, L = 60)

{{frag:detector-diag}}

- **HYS rearms are often not recoveries.** At θ = 5 % 1,162 of 3,702 partial HYS rearms (31 %) would not have happened with
  the trigger's reference frozen (decay-dependent), and 725 (20 %) came with no rebound at all (close ≤ the trigger close);
  the decay share rises with θ (θ = 15 %: 629 of 993). HYS's later events in a parent cycle succeed less often than first
  events (§3.2).
- **APR counts genuine local cycles.** Every APR rearm needs an observed close-to-close rebound (median 3.3 % at θ = 5 %,
  6.0 % at 10 %); APR finds 8,107 5 % events in 1,466 parent cycles (5.5 per parent) versus R-H's 1,459. Its local
  reference sits below the trailing high at 5 % (median ratio 0.979).
- **The initial-crossing correction** affects names whose first eligible session (2016-03-31 at L = 60) was already below a
  threshold — 14 names at 5 %, 29 at 3 % — and moves ranks little (median |Δ| 1 place R-H, 0 HYS on D24; consolidated
  legacy-init variant median 1, max 23).

### 3.2 Do apparent recoveries lead to successful new entries?

{{frag:first-later}}

APR's later entries inside a parent cycle succeed at least as often as first entries (5 %: 52.9 % vs 46.4 %; 15 %: 65.2 % vs
62.5 %); HYS's do worse (10 %: 46.5 % vs 58.4 %). But the non-overlapping streams show the central tension of SD02:
**R-H is the most capital-productive per occupied day** ($64/day at 10 %/5 %/30 d vs APR $38, HYS $15), while **APR
makes the most total proxy net** because it occupies the slot more often ($2.02M vs $0.93M summed over 102 names at the
same cell). The brief ranks capital productivity above turnover; C3 measures exactly that, and it is one of five equal
components in every detector score. Event counts are dependent (local cycles share parents; nested thresholds share
episodes): Wilson intervals on events and on distinct parents are in `results/grid/*.csv.gz`.

## 4. Rankings (SD02C)

### 4.1 Consolidated ranking (MAIN, 102 names) — complete list in `RANKINGS.md`

The consolidated score is the predeclared mean of the three detector scores (a starting hypothesis for owner review, not
a verdict on which detector is best). Detector agreement is moderate: Spearman ρ R-H/HYS 0.63, R-H/APR 0.62, HYS/APR 0.71.
Stable leaders (consolidated rank range over the 17 variants ≤ 8): **DE (#1, range 1–5), CIBR (#2, 2–8; liquidity FAIL),
SMH (#4, 4–12)**; large movers among the top 20: EWA (#10, 1–60), EWU (#18, 7–71), KIE (#14, 3–64), PICK (#16, 7–46), VIG
(#19, 8–45). Median instability over all MAIN names is 39 places (35 without the single-detector views): rankings beyond
the leaders are fragile.

| Variant | median abs. rank change vs primary | p90 | max |
|---|---|---|---|
| ex-2020 | 8 | 31 | 51 |
| APR-only / HYS-only / R-H-only | 9 / 9 / 7.5 | 25 / 28 / 25 | 43 / 47 / 50 |
| leave out C1 / C2 / C3 / C4 / C5 | 7 / 5.5 / 4 / 5.5 / 5 | 17 / 18 / 17 / 23 / 18 | 27 / 29 / 28 / 32 / 25 |
| L20 / L120 | 6 / 5 | 21 / 27 | 50 / 53 |
| ex-2022 | 4 | 22 | 50 |
| APR ρ = θ/4 / ρ = θ | 2 / 3 | 8 / 12 | 21 / 28 |
| 50/25/25 weights | 2 | 8 | 15 |
| available-only | 3 | 8 | 19 |
| legacy initialization | 1 | 3 | 23 |
| *descriptive:* recent 2025+ / common period 2019+ | 16 / 10 | | |

Rank variants of the top 40 and the watched names:

{{frag:variants}}

### 4.2 Divergent profiles

Names favoured by recurring detectors but not by R-H, and vice versa, are kept visible (`CANDIDATES.md` review list):
e.g. KIE (R-H #64, HYS #3, APR #3), XLF (HYS #11, APR #45), GOOGL (R-H #62, APR #13), XLV (R-H #47, APR #20) versus EWA
(R-H #1, APR #39), IHI (R-H #10, APR #78), IYT (R-H #13, HYS #79), MSFT (R-H #14, HYS #81), PICK (R-H #7, APR #46).

### 4.3 Alternative rankings (APR shown; R-H and HYS in `RANKINGS.md` and `results/scores/rankings.csv`)

{{frag:alt-APR}}

### 4.4 Daily-only serious contenders — minute check

{{frag:minutecheck}}

### 4.5 SHORT and NONCOMPARABLE names

{{frag:nonmain}}

## 5. Economics and regimes

Fold-local results by cohort, summed over the 102 MAIN names (events / hit rate / median of names' mean fold-local event
net / mean stream net by exit per name):

{{frag:regime-agg}}

- **2022–2023 (F3) is the loss cohort** at shallow triggers for every detector (R1 hit rates 29–47 %, median event net
  −0.9 % to −3.0 %); **2020–2021 (F2) is strong for APR** (R1 62 % hits, +1.5 %) but not for R-H (−0.2 %): APR's local
  rearms caught the 2020 rebound legs that R-H, waiting for full recovery, did not. **2026 (F6, partial)** is weak at
  5 % but strong at 15 %/7.5 %/60 d (72–77 % hits). Deep triggers (R3) are positive in every cohort for R-H and APR.
- Concentration: one exit year carries ≥ 50 % of a positive R1 net (CONC) for 51 (R-H), 40 (HYS) and 38 (APR) of 102
  names; 37 / 51 / 32 names have a negative R1 stream. Deepest tails (APR R1 P10 path MAE): UNG −21.9 %, TSLA −21.5 %,
  ARKK −20.2 %, AMD −18.2 %, JETS −17.5 %, URA −17.2 %, KWEB −17.0 %, NVDA −16.8 %.

Per-name cohort view for the consolidated top 12 and the six references (R1 cell; events / hit rate / mean net):

{{frag:regime-top}}

## 6. Bridge to SD01 — what changed and why

{{frag:bridge}}

- **B0 = SD01 exactly** (R-H and HYS ranks 67/67). **Crossing correction (B0→B1):** median |Δ| 1 place (R-H), 0 (HYS);
  the largest effects are on names that started below a threshold (IBB 2→16, EWJ 37→57, XBI 17→29 under R-H on D24).
- **Detector change (B1→B2):** median |Δ| R-H vs APR 6 places on the same data; IYT, SD01's #1, is #23 under APR and #16
  consolidated on D24 — its R-H lead rests on few, sparse full cycles (14 events at 5 %).
- **Period (B2/B1→B3):** extending to 2026-12-08 moves R-H ranks by a median 7 places (HYS 3, APR 3); IYT falls to #20
  consolidated among the 67, IGV 9, XME 8, while DE (#1) and GDX (#5) hold. Raw counts grow (e.g. APR 5 % events of GDX
  114 → 141).
- **Universe (B3→B4):** percentiles over 102 MAIN names; new competitors (CIBR, EWT, NVDA, SOXX, AMD, EWA, EZA, PICK…)
  push the 67 down without any change in their own counts (e.g. VGT 11 → 17, IGV 9 → 20, IYT 20 → 34, DIS 59 → 90).

## 7. Overlap and complementarity (descriptive)

Pullbacks are synchronized. Median mean lift at ±1 session vs independence: R-H 7.0, HYS 3.4, APR 3.4. A "broad" trigger
(≥ 54 of 108 names within ±5 sessions) covers a median 5 % (R-H), 13 % (HYS) and **47 % (APR)** of a name's 5 % triggers:
APR's extra events cluster in market-wide corrections (41 broad periods incl. 2018-01/02, 2018-10/12, 2020-02/05). Low
overlap is not profitability (A03 ρ ≈ −0.08); no pooled figure is computed; no funded pool exists. Tier names:

{{frag:overlap}}

## 8. Recovery failures as well as successes

- Shallow pullbacks fail often: R1 hit rates median 45.5 % (R-H), 41.2 % (HYS), 50.0 % (APR); losing proxy trades
  are 37–41 % of stream trades at R1.
- 2022–2023 and the 2026 autumn sell-offs produced the worst cohorts; slow-recovering names (bonds, staples, utilities) rank
  at the bottom (AGG #100, IEF #101, SHY #102) — little frequency and low productivity, not data defects.
- Thematic/high-beta names show the deepest adverse paths (UNG, TSLA, ARKK, AMD, JETS, URA, KWEB, NVDA); high C1 frequency
  does not offset C4 for most of them.

## 9. Planning for SD03/SD04 (no execution; `results/pools/planning.json`)

Counts include one-security configurations (1–5 securities, never more):

| n | Security sets Σ C(n,k), k = 1…5 | one-book / multi-book | by k (1/2/3/4/5) | m = 3 frozen phenotypes: configurations (one-book / multi-book) |
|---|---|---|---|---|
| 12 | 1,585 | 12 / 1,573 | 12/66/220/495/792 | 239,121 (36 / 239,085) |
| 15 | 4,943 | 15 / 4,928 | 15/105/455/1,365/3,003 | 853,569 (45 / 853,524) |
| 20 | 21,699 | 20 / 21,679 | 20/190/1,140/4,845/15,504 | 4,192,467 (60 / 4,192,407) |
| 25 | 68,405 | 25 / 68,380 | 25/300/2,300/12,650/53,130 | 14,000,115 |
| 30 | 174,436 | 30 / 174,406 | 30/435/4,060/27,405/142,506 | 36,962,388 |

Formulas verified by independent enumeration for n ≤ 12 and m ∈ {1, 3} (18 cases, all equal).

| Workload (n = 12 / 15 / 20) | Evaluations | Hours, mid (range) | Basis |
|---|---|---|---|
| SD03 standalone causal fold search (4 cutoffs per name) | A01-scale per name-cutoff | 21.6 (16–43) / 27.0 (20–54) / 36.0 (27–72) | A01: 103.9 M evals in 12.6 GPU-job h for 28 symbol-cutoffs (0.45 h each); ×0.75–×2 for the larger SD03 domain (hold cap, emergency ON/OFF) |
| SD04 nominal centres (m = 3, 1–5 securities) | 0.24 M / 0.85 M / 4.19 M | 0.16 / 0.57 / 2.8 at A03's end-to-end 1.50 M/h (0.06 / 0.23 / 1.1 at A04D's 1,038/s centre-stage rate) | A03 6,012,270 evals ≈ 4 h 01 min; A04D S1 |
| SD04 count-capped progressive (all centres → best 20,000 + 2,000 rescue/control at a 16-draw rung → best 1,000 + 200 with the full A03 instrument on 4 doors) | 3.8 M / 4.4 M / 7.7 M | 2.5 (1.3–5.1) / 3.0 (1.5–5.9) / 5.2 (2.6–10.4) | rung 17 evals; full ≈ 4 × 663 evals per configuration |
| SD04 full A03-density screen (illustration) | 159 M / 566 M / 2.78 B | 106 / 378 / 1,856 | infeasible beyond n ≈ 8 |
| A05 full joint optimization | per finalist pool and cutoff ≈ k × A01 per-name cost | e.g. 10 finalists × 4 cutoffs × 3 books × 0.45 h ≈ 54 h (27–160) | every eligible per-book parameter searchable, seeded and from scratch; no cooldown |

A04D's Phase-14-era job wall (1.54 M evaluations in 9.7 h, fold slices with full detail at 16–25 items/s) shows that
orchestration and detail, not kernel speed, dominate; estimates are ranges, never guarantees. Inside the indicative 24–48
GPU hours (not an authorization): SD03 on 12–15 names (≈ 22–27 h mid) + SD04 count-capped (≈ 3–10 h); A05 needs its own
budget. Rescue/control samples and protected strata (plain-D1, every cardinality k = 1…5 incl. one-security references)
keep early filters from erasing joint winners; chronological improvement is required before expensive escalation; the
strongest candidate per cardinality is kept as a reference, not forced forward; comparisons against N/original and
N/emergency use equivalent economics, dates and risk ($388,031.02 2024 marked net each is an informed reference to be
re-verified).

## 10. Verification and charts

Checks, seals, hashes, budget and disclosures: `VERIFY.md`. Data boundary: `DATA_BOUNDARY_AUDIT.md`. Charts
(supplementary; authorized by brief §7): `charts/INDEX.md`.
