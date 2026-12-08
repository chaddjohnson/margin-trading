# MSD1-SD01 — systematic local security discovery: raw-price pullback/recovery analysis of every eligible local security (report)

Development window **2016-01-04 → 2024-12-31 only**; the reserved window 2025-01-01 → 2026-10-23 stayed sealed (no price,
volume or timestamp row after 2024-12-31 was read; audit §10). **Evidence category:** formal historical research,
exploratory and descriptive. **Zero official GPU evaluations; zero D1 or pool backtests; no download; no SD02.** Every
dollar figure is a comparable raw-price **proxy** for one hypothetical $100,000 slot (5 bps per side, 11 % simple
interest), **not a D1 result, not an optimized result and not a prediction of pooled performance**. No configuration is
deployment-qualified. The complete numbered ranking is `RANKINGS.md` (self-contained); the frozen method is
`PROTOCOL.md`; machine-readable results are in `results/`; charts in `charts/` (index §13).

## 1. What was done

1. **Preflight** (`evidence/start/`): brief archived and hashed (`brief/BRIEF.md`, 99 lines, 28,999 bytes, sha256
   `0b56bd6c…`); standard 5.0.0 read in full and adopted with scope *diagnostic* (`STANDARD_ADOPTION.json`; study
   preflight PASS); the study branch already contained `origin/main` `1081c4d4` (no merge; HEAD = origin `7046aebf`, the
   A04D anchor); GPU Phase 14 record `76ff80fd…` VERIFIED by `verify-acceptance.sh` (pins, digests, 87 evidence files,
   binary sha256; no rebuild, no device, no GPU process); seal-protect exit 0 (1,673 protected, 0 content differences);
   storage 254.64 GiB free, plan PASS (peak 0.85 GiB; attempt 1 REFUSE on `/tmp` preserved). A04D's unclassified 74 tests
   resolved from its TAP log (§11).
2. **Inventory from metadata only** (`results/inventory/`): every symbol directory of `data/`, the vintage, archive, Stooq
   and trailing-buy locations and the documented study door caches; no unrelated home directory scanned.
3. **Protocol, code, inputs, thresholds, tie rules, budget and tests frozen and committed before any real data was opened**
   (`results/protocol-freeze.json` sha256 `2388ddeb…`, 0444; commit `7fb78ee0`; code digest `3acb79d0…`).
4. **Pilot** (AGG, DBC, DE; 6.2 s extraction, 0.45 s analysis) → **full extraction** of 67 bounded doors (149 s) →
   **analysis** of five frozen configurations (10.9 s) → causality check, determinism rerun, extraction rerun → reports
   and charts (post-freeze presentation tools, AMENDMENTS.md AM2). Total CPU wall time of numerical work ≈ 4 minutes
   (budget 8 hours).

## 2. Universe and data quality

**Inventory (metadata only; `results/inventory/inventory.{json,csv}`; RANKINGS.md §11):**

| Status | Count | Securities |
|---|---|---|
| ANALYZE (audited physically bounded D24 door) | 67 | 61 ETFs with Study 9 training projections (pins = growth-etf-screening `DOORS.json` D24, cross-checked equal), DE, DIS, ITB (A01 doors), MSFT, QQQ, TSLA (their studies' doors) |
| EXCLUDED | 2 | COPX (owner decision; metadata only, no file opened), BTCUSDT (crypto, USDT: non-equity/ETF, incompatible currency/venue) |
| BLOCKED | 14 | GDXJ, OIH, XLRE (canonical files exist but no audited pin through 2024-12-31; establishing one would require reading rows after the boundary); AAPL, AMD, AMZN, GOOGL, META, NVDA, SCHG, SOXX, SPY, VOO, VUG (Stooq daily only: no bounded view, and back-adjusted for splits and distributions with future-known factors) |
| DUPLICATE | 10 | Stooq daily copies of IGV, IWF, IWN, MSFT, QQQ, SMH, VGT, VOOG, XLK, XLY (the canonical minute files are primary) |

Other locations (aliases / older vintages, not opened): `data/vintages/pre-study9-2026-11-02/`, `data/archive/legacy-research-inputs/`
(older 2016–2025 minute exports of IWM, IWN, KRE, VGT, VOOG, XBI, XLE), `data/trailing-buy-entry/` (VGT daily), independent
Yahoo checks in study caches. The analyzed 67 are 48 index equity ETFs, QQQ (UIT), 4 single stocks (DE, DIS, MSFT, TSLA),
9 bond ETFs (AGG, EDV, EMB, HYG, IEF, LQD, SHY, TIP, TLT) and 5 commodity-linked products (GLD, IAU, SLV, DBC, GDX); all US-listed,
USD, Alpaca SIP 1-minute bars (raw prices, extended hours in the file; the regular session is used). None is leveraged or
inverse. **This is the locally available universe, not a point-in-time market census:** it was assembled by earlier studies
(several chosen because they were interesting or liquid in hindsight), so survivorship and availability bias are present
and SD02 should broaden it.

**Quality (`results/data/quality.{json,csv}`; tables in `results/analysis/tables.md`):** all 67 doors: 2,264 regular
sessions 2016-01-04 → 2024-12-31 = the NYSE calendar exactly (0 missing, 0 on closed days), sha256 = pin, lineage = the
canonical file's prefix, last row's New York date 2024-12-31 (latest row 2025-01-01T00:59Z = 19:59 ET); 0 non-positive
prices, 0 zero-volume bars, 0 stale sessions, 0 unexplained split-sized gaps after adjustment. Twelve development splits were
applied causally: ten ETF splits from the program ledger (EWJ, IJR, KIE, IBB, XOP, IAU, IJH, SMH, IGV, IYT) plus TSLA
2020-08-31 ×5 and 2022-08-25 ×3 from its study ledger. The frozen XLF 2016-09-19 distribution normalization applied (later prices × 1.2207, i.e. the −18.1 % gap removed). Seven
thinly traded names have > 10 % sparse sessions (< 50 % of scheduled minutes with a trade) and carry **QREVIEW**: EDV, IGV,
IYT, KIE, QUAL, VOOG, VPU. Cash dividends are not credited (price-only basis, ex-date drops remain in the series; bond ETFs'
price paths understate their total return). Overnight moves ≥ 15 % are listed per symbol (the March 2020 crash days and
EWZ 2017-05-18 are genuine market moves).

## 3. Method (frozen; PROTOCOL.md §3–§8)

- **Observation:** daily regular-session open/close (canonical `groupMarketSessions`: open = first regular bar, close =
  closing print else last regular bar), forward split-adjusted into first-session units (causal), price-only.
- **Detector:** at each close, drawdown from the highest of the previous 60 completed closes; event at the first close with
  drawdown ≥ θ (inclusive, 1e−12 tolerance); **primary rearm R-H** only after a close at or above the event's reference
  high (one event per threshold per drawdown episode; no repeated entries while breached); episode IDs from the 3 % detector
  group nested thresholds. Sensitivities: lookbacks 20 and 120; hysteresis rearm (HYS: also when the drawdown from the
  current trailing high is ≤ θ/2); events triggered in 2020 removed (L2020O).
- **Outcome:** entry at the next session's open; target = first close ≥ entry × (1 + τ) within h calendar days; censored
  (never failure) when the horizon passes 2024-12-31 unresolved; full grid θ {3, 5, 7.5, 10, 15, 20, 25} % × τ {2, 3, 5,
  7.5, 10, 15} % × h {5, 10, 15, 20, 30, 45, 60, 90} d (336 cells per security and configuration, `results/grid/`).
- **Economic proxy:** exit at the next open after the target close or after the horizon; net = $100k × [X(1 − 5 bps)/(E(1 +
  5 bps)) − 1] − $100k × 11 % × calendar days/365 (the canonical ledger's cost and interest form); non-overlapping stream
  per cell; losing and expired trades included; open trades at the boundary reported apart (never completed with later data).
- **Score:** median over 36 central cells (θ 5/7.5/10/15 %, τ 3/5/7.5 %, h 15/30/60 d) of C1 events/yr, C2 hit rate incl.
  failures, C3 net $ per occupied day, C4 P10 adverse path to exit, C5 worst fold's mean net per event; percentile ranks over
  the 67, equal weights, unavailable = 0; liquidity a separate gate. Folds: F1 2016–19, F2 2020–21, F3 2022–23, F4 2024.

## 4. The ranking (complete list: RANKINGS.md §1–§5)

Scores range from 0.792 (#1) to 0.000 (#67); the median is 0.357; #20 scores 0.488.

| # | Ticker | Score | C1 ev/yr | C2 hit | C3 $/day | C4 P10 path | Baseline episodes | Confidence | Liquidity | Candidate | Rank range |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | ★ IYT | 0.792 | 1.03 | 46 % | $112 | −3.8 % | 14 | MEDIUM | REVIEW | review (liquidity) | 1–46 |
| 2 | IBB | 0.782 | 0.91 | 60 % | $79 | −6.4 % | 10 | MEDIUM | CLEAR PASS | proposed | 1–25 |
| 3 | IGV | 0.758 | 1.09 | 64 % | $61 | −8.5 % | 21 | MEDIUM | CLEAR PASS | proposed | 1–17 |
| 4 | ★ DE | 0.720 | 1.31 | 59 % | $80 | −8.2 % | 18 | MEDIUM | CLEAR PASS | proposed | 3–11 |
| 5 | MSFT | 0.704 | 1.20 | 54 % | $51 | −7.9 % | 20 | HIGH | CLEAR PASS | proposed | 3–35 |
| 6 | QQQ | 0.696 | 1.14 | 55 % | $50 | −8.3 % | 16 | MEDIUM | CLEAR PASS | proposed | 4–16 |
| 7 | XLY | 0.663 | 0.74 | 56 % | $63 | −7.0 % | 15 | MEDIUM | CLEAR PASS | proposed | 4–56 |
| 8 | SLV | 0.655 | 0.57 | 75 % | $203 | −4.7 % | 8 | LOW | CLEAR PASS | — (LOW) | 1–43 |
| 9 | ★ GDX | 0.651 | 0.51 | 90 % | $612 | −4.5 % | 10 | MEDIUM | CLEAR PASS | proposed | 2–57 |
| 10 | SMH | 0.648 | 1.83 | 61 % | $58 | −15.4 % | 27 | HIGH | CLEAR PASS | proposed | 2–15 |
| 11 | XME | 0.618 | 1.09 | 65 % | $67 | −9.4 % | 14 | MEDIUM | CLEAR PASS | proposed | 1–15 |
| 12 | XLB | 0.588 | 0.63 | 53 % | $112 | −3.6 % | 10 | MEDIUM | CLEAR PASS | proposed | 1–20 |
| 13 | IWM | 0.565 | 0.46 | 67 % | $110 | −6.7 % | 9 | LOW | CLEAR PASS | — (LOW) | 8–41 |
| 14 | XHB | 0.561 | 1.03 | 60 % | $21 | −7.2 % | 15 | MEDIUM | CLEAR PASS | proposed | 6–31 |
| 15 | IJR | 0.561 | 0.63 | 57 % | $102 | −6.2 % | 11 | MEDIUM | CLEAR PASS | proposed | 9–47 |
| 16 | ★ VGT | 0.559 | 1.26 | 57 % | $47 | −10.5 % | 20 | HIGH | CLEAR PASS | proposed | 1–23 |
| 17 | XBI | 0.555 | 0.91 | 60 % | $47 | −14.9 % | 13 | MEDIUM | CLEAR PASS | proposed | 9–31 |
| 18 | IWF | 0.515 | 0.74 | 60 % | $45 | −9.0 % | 16 | MEDIUM | CLEAR PASS | proposed | 15–29 |
| 19 | XLV | 0.503 | 0.86 | 33 % | $87 | −5.0 % | 12 | MEDIUM | CLEAR PASS | proposed | 9–29 |
| 20 | KRE | 0.488 | 0.86 | 56 % | $56 | −8.1 % | 12 | MEDIUM | CLEAR PASS | proposed | 16–40 |

(C5 and the R1/R2/R3 values for every name are in RANKINGS.md §1–§2; ranks 21–67 there.) **What the evidence says:**

- **Pullbacks under the primary rule are sparse.** One event per threshold per drawdown episode yields 709 events at 5 %
  across the 67 securities in nine years (≈ 1.2 per security-year; 330 at 10 %, 201 at 15 %); the hysteresis rule finds
  1,934 at 5 %. Baseline sample sizes are small: only 3 securities (MSFT, SMH, VGT) reach HIGH confidence (≥ 20 baseline
  episodes and all five components); 35 are MEDIUM and 29 LOW. Every rate in this report carries wide uncertainty (Wilson
  intervals in `results/grid/`).
- **The top is led by broad growth/technology, biotech, industrial-cyclical and materials exposures** (IBB, IGV, DE, MSFT,
  QQQ, XLY, SMH, XME, XLB, VGT): they combine above-median frequency (≈ 0.7–1.8 events/yr), 54–65 % recovery to +3–7.5 %
  within 15–60 days, positive productivity and moderate adverse paths. **Precious metals score high on productivity but on
  few events** (SLV, GDX: 8 and 10 baseline episodes; GDX's 10 R1 trades all occurred in 2016 and 2020 — under R-H a
  security that does not regain its old high generates no new event, so GDX had none in 2017–2019 or 2021–2024).
- **Bond ETFs and low-volatility funds rank last** (SHY, EMB, IEF, HYG, AGG, TIP, LQD: 0–3 baseline episodes, most components
  unavailable) — they rarely pull back 5 % and their score reflects missing evidence, not proven failure. Thirteen
  securities have negative median productivity (C3 < 0): ITB, KIE, XLE, EWZ, DBC, XLU, INDA, XOP, IJH, XLI, FXI, IWD, RSP.
- **Rank instability is large** (median range 24 places over the 11 variants). Stable leaders: DE (3–11), QQQ (4–16), SMH
  (2–15), XME (1–15), IGV (1–17), IWF (15–29). Unstable: GDX (2–57; leave-2020-out 57), XLY (4–56; HYS 56), IYT (1–46; HYS 46),
  SLV (1–43), IJR (9–47), MSFT (3–35; HYS 35). The HYS top 5 are XME, IGV, DE, KIE, IBB; the leave-2020-out top 5 are VGT, SMH,
  XLF, EWZ, DE; L20 leads with XLB, XME, IYT; L120 with IYT, IBB, XME (RANKINGS.md §9).
- **Alternative rankings** (RANKINGS.md §8): frequency — SMH, TSLA, DE, VGT, ITB; recovery probability — GDX, SLV, IWM,
  TSLA, XME; recovery speed — TSLA, TLT, XLP, GDX, IWF; productivity — GDX, SLV, XLB, IYT, IWM; downside/temporal stability —
  IYT, IBB, MSFT, QQQ, XLY. TSLA is the clearest split profile: frequent, fast and often recovering (67 % hit) but with the
  deepest adverse paths (C4 −18.9 %) and almost zero net per day ($1).
- **Exploratory (AM1):** 16 securities have an event on the first eligible session (2016-03-31, already below their fully
  warmed 60-session high). Excluding those events moves IBB from 2 to 16, XBI 17 → 29, EWJ 37 → 57; 18 of the top 20 stay.
  The frozen ranking is unchanged; the owner may prefer an initial-crossing rule in SD02 (NEXT.md).

## 5. The six reference securities on the same footing

| Ticker | Rank | Score | Liquidity | Candidate | Range (variants) | HYS / L2020O / L20 / L120 rank | Reading |
|---|---|---|---|---|---|---|---|
| IYT | 1 | 0.792 | REVIEW | review (liquidity) | 1–46 | 46 / 11 / 3 / 1 | Top on central-cell medians (shallow adverse paths, positive worst fold) but only 4 of 13 complete R1 events hit (R1 stream +$4.8k); its rank collapses under HYS. Liquidity: primary rule passes, 2024 cohort median $29.5M < $30M → REVIEW; the first-hour check found 0 of 33 entry windows above 10 % (A04B's minute-level evidence: ≈ 11 minutes to fill $100k at 10 % participation, borderline). **Not automatically qualified.** |
| DE | 4 | 0.720 | CLEAR PASS | proposed | 3–11 | 3 / 5 / 5 / 11 | The most stable leader: frequent (1.31/yr), 59 % hit, $80/day, robust to every variant. |
| GDX | 9 | 0.651 | CLEAR PASS | proposed | 2–57 | 6 / 57 / 6 / 48 | Highest recovery probability (90 %) and productivity ($612/day) on only 10 episodes, all in 2016 and 2020 (CONC 2020 = 58 % of R1 net); fragile to leave-2020-out and L120. |
| VGT | 16 | 0.559 | CLEAR PASS | proposed | 1–23 | 21 / 1 / 16 / 17 | Frequent (1.26/yr, 20 episodes, HIGH confidence), modest productivity ($47/day); #1 without 2020 events. |
| ITB | 27 | 0.440 | CLEAR PASS | reserve | 17–38 | 32 / 19 / 28 / 26 | Frequent (1.20/yr) but negative median productivity (−$15/day) and a negative worst fold. |
| DIS | 35 | 0.352 | CLEAR PASS | — (score ≤ median) | 31–60 | 60 / 33 / 36 / 31 | 36 % hit rate and $4/day; ranks low in every variant. |

None of the six received any allowance; four (DE, GDX, VGT, IYT) are in the top 16, two (ITB, DIS) are not.

## 6. Temporal analysis (RANKINGS.md §2; `results/analysis/tables.md`; `results/annual/annual.csv`)

- **Fold-local (outcomes ending inside the fold), across the 20 proposed names at R1:** median hit rate F1 2016–19 47 %
  (128 events), F2 2020–21 57 % (126), **F3 2022–23 0 %** (21 events; 11 names with any complete event), F4 2024 50 %
  (30); median mean event net +2.16 %, +0.32 %, **−2.09 %**, +1.13 %. Under the primary rule the 2022 bear market produced
  few events and almost none recovered within 30 days.
- **By year (R1 non-overlapping proxy, the 20 proposed names summed):** 2016 +$117k, 2017 +$20k, 2018 +$70k, 2019 +$37k,
  **2020 −$30k**, 2021 +$99k, **2022 −$32k**, 2023 +$4k, 2024 +$30k. The two loss years are exactly A04C's two failure
  episodes (the 2020 crash; 2022). All 67: 5 % events per year 136, 58, 99, 34, 98, 137, 45, 14, 88.
- **Concentration:** with streams of ≈ 5–20 trades, one exit year contributes ≥ 50 % of a positive R1 net for 40 of 67
  securities (CONC; shares above 100 % occur when the other years net negative). Among the top 20: IYT 2016, IBB 2020, QQQ
  2021, SLV 2016, GDX 2020, SMH 2021, XLB 2020, IWM 2016, XHB 2021, IJR 2016, XBI 2020, IWF 2021, XLV 2021, KRE 2016.
- **Leave-2020-out (descriptive, not an independent validation):** GDX 9 → 57, SLV 8 → 37, IBB 2 → 23, XBI 17 → 31,
  IWF 18 → 29; VGT 16 → 1, SMH 10 → 2, XHB 14 → 6. The 2020 episode materially shapes several ranks.
- No shorter-history cohort exists (all 67 cover the full window), so no common-coverage sub-ranking was needed.

## 7. Complementarity (descriptive; never a score input; `results/complementarity/`)

- **Pullbacks are synchronized.** For 5 % triggers within ±1 session, the median lift over independent base rates is 5.9
  across all pairs and 7.4 among the 20 proposed names (median fraction of a name's events coinciding with another's: 15 %).
  Lowest overlaps among proposed names involve GDX (0 coincident events with DE, IJR, IWF, KBE, SMH, TSLA at ±1 session), the
  gold-miner diversifier. Matrices for ±0/±1/±5 sessions and θ 5/10 % (fraction and lift), the occupied-interval matrix
  (share of A's triggers inside B's R1 holding periods) and counts are in CSV; the ±1-session lift matrices are charted.
- **Broad-crash clustering:** a 5 % trigger is "broad" when ≥ 34 of 67 securities trigger within ±5 sessions; only
  2018-01-29 → 2018-02-08 meets it under R-H (in 2020 many securities were already inside an open episode and could not
  re-trigger); a security's median share of broad events is 7 %.
- Consequence for pooling (descriptive): more names do not diversify a single funded slot in a correlated decline; the
  low-overlap names (gold miners, precious metals, some bonds) are also the sparse, concentrated ones. A03 found the
  complementarity proxy uncorrelated with pooled results (ρ ≈ −0.08).

## 8. Liquidity (gate, not score; RANKINGS.md §3–§4)

| Label | Count | Securities |
|---|---|---|
| CLEAR PASS | 52 | every cohort median ≥ $30M, P10 ≥ $5M, the first-hour check clear |
| REVIEW | 12 | IYT (2024 median $29.5M), ILF ($25–35M), VPU ($16–28M), DBC ($18–48M), QUAL (2016–19 median $21.9M); AGG, EMB, HYG, IEF, LQD, SHY, TIP (MININSUF: fewer than 10 entry windows because they rarely pull back — very liquid otherwise; AM3) |
| CLEAR FAIL | 3 | KIE (2016–19 median $7.2M), VOOG ($6.5M), EDV ($7.4M) — early-cohort regimes below $10M; price evidence kept (ranks 33, 38, 56) |

No MINFLAG occurred: $100k never exceeded 10 % of the first-hour turnover in more than 25 % of any security's entry windows.
The existing Study 9 / d1-robust D5 rule (whole-window median ≥ $10M and median minute coverage ≥ 25 %) is reported per
security; the per-cohort rule is stricter by design (it catches regime changes such as COPX's). These thresholds are
proposed research design, not validated live capacity; a daily pass plus the first-hour check is not a fill model.

## 9. Preliminary candidate list for SD02/SD03 review (not an approved universe)

Frozen rule: CLEAR PASS, confidence not LOW, not QBLOCK, score above the median (0.357), ordered by score.

- **Proposed (20):** IBB, IGV, DE ★, MSFT, QQQ, XLY, GDX ★, SMH, XME, XLB, XHB, IJR, VGT ★, XBI, IWF, XLV, KRE, KBE, XLK, TSLA.
- **Reserve (4):** ITB ★, MTUM, XRT, XLP. **Liquidity review (1):** IYT ★.
- **High score but LOW confidence (not proposed):** SLV (#8; 8 baseline episodes, C5 unavailable), IWM (#13; 9), EWW, EWY,
  ILF, IWN (≤ 9). They remain in the record and are natural SD02 re-tests with the HYS rule or longer history.
- **Profiles (descriptive):** among the proposed, "frequent & fast" (recurring recovery): IBB, IGV, DE, MSFT, XME, XHB, IJR,
  XBI, IWF, XLV, TSLA; "frequent & slow": QQQ, XLY, SMH, XLB, VGT, KRE, KBE, XLK; "infrequent & fast": GDX. Long-hold
  ("infrequent & slow") profiles are not excluded; none reached the proposed list on this evidence (e.g. IWM, SPLV, IJH).
- The proposed set is heavily US-equity, growth- and cyclical-tilted and strongly co-moving (§7): it is a list of
  candidates for standalone study, not a diversified pool.

## 10. Computational planning for later gates (no pool allocated or simulated; `results/pools/pool-counts.json`)

| n candidates | Pools Σ C(n,k), k = 2…5 | by k (2/3/4/5) | Frozen configurations, m = 3 per security |
|---|---|---|---|
| 6 | 56 | 15/20/15/6 | 3,348 |
| 8 | 210 | 28/56/70/56 | 21,042 |
| 10 | 627 | 45/120/210/252 | 81,891 |
| 12 | 1,573 | 66/220/495/792 | 239,085 |
| 15 | 4,928 | 105/455/1,365/3,003 | 853,524 |
| 20 (the proposed list) | 21,679 | 190/1,140/4,845/15,504 | 4,192,407 |
| 52 (every CLEAR PASS) | 2,893,111 | 1,326/22,100/270,725/2,598,960 | 654,084,639 |

Counts verified by independent enumeration for n ≤ 10 and m ∈ {1, 2, 3} (tests); the six current symbols give 56 pools
(15/20/15/6). Planning anchors (measured, planning only): A03 — 6,012,270 official evaluations for 9,072 frozen
configurations (≈ 663 per configuration incl. the selection/confirmation neighbourhoods) in ≈ 4 h 01 min end to end (≈ 1.5 M
evaluations/hour; 935–1,243 fresh/s raw; ≈ 10 s gate per job); A01 — 103.9 M search evaluations in 12.6 GPU-job hours for
7 symbols × 4 cutoffs (≈ 0.45 h per symbol-cutoff); A04D — 1.54 M evaluations in 9.7 h of job wall, fold slices with full
detail at 16–25 items/s (raw throughput is not end-to-end throughput).

| n | Nominal centre-only screen (m = 3) | Full A03 instrument on every configuration | Percentage-progressive (centres → top 5 % + 1 % rescue at 17 evals → top 1 % full × 4 doors) | SD03 standalone search (4 cutoffs) |
|---|---|---|---|---|
| 12 | 0.24 M evals ≈ 0.2 h | 158 M ≈ 106 h | 6.8 M ≈ 4.6 h | ≈ 22 GPU-job h |
| 15 | 0.85 M ≈ 0.6 h | 566 M ≈ 378 h | 24 M ≈ 16 h | ≈ 27 h |
| 20 | 4.2 M ≈ 2.8 h | 2.8 B ≈ 1,856 h | 120 M ≈ 80 h | ≈ 36 h |

Uncertainty ×0.5 to ×2 (gates, fold detail, compression, disk peaks). A full instrument on every configuration is infeasible
beyond n ≈ 8; a percentage-based third stage is too expensive at n = 20. **Recommended staging** (owner decision, NEXT.md):
SD02 first (cheap daily data, ≈ 50–100 names, the same frozen discovery code), then SD03 standalone searches on 12–15 names
(≈ 22–27 GPU-job hours at A01's rate), then SD04 with a **count-capped** progressive screen (all centres; the best 20,000 +
2,000 rescue/control at a 16-draw rung; the best 1,000 + 200 rescue/control with the full instrument on four doors — for
n = 20 ≈ 7.7 M evaluations in total (4.2 M centres + 0.37 M rung + 3.2 M full) ≈ 5.2 h at A03's rate, plausibly 3–10 h end
to end), protecting plain-D1 and diverse composition groups.
Storage scales with A03's 3.9 KB/evaluation raw and ≈ 0.1 compressed: ≈ 15–30 GB raw per 4–8 M-evaluation stage before
compression at close — inside the 100 GiB reserve with per-job compression.

## 11. Verification, tests and accounting (details: VERIFY.md)

- Tests: door reader 7/7 (poisoned bytes after the pin never read; size/hash/lineage/COPX/FULL/late-end refusals; calendar);
  analysis 25/25 (threshold equality, nested triggers and episodes, R-H vs HYS rearm, non-overlap, failure, holidays/gaps,
  right censoring, split adjustment, the frozen discontinuity, missing sessions, cost/interest arithmetic, liquidity labels,
  ranking ties, Kaplan–Meier, a future-data mutation test, a prefix-ranking invariance test, combination counts by
  enumeration, an end-to-end deterministic pipeline smoke test). Two fixture expectations were corrected before the freeze
  (a calendar-day count and a P10 fixture). tsc 0 errors. The repository-wide `npm test` was not run (it reads data past the
  boundary; memory and A04D practice).
- Real-data checks: prefix causality on AGG, DBC, DE, DIS, EDV (cut 2023-12-29): events identical, 9,645 completed outcomes
  compared, 0 mismatches; deterministic rerun of the full analysis: 33/33 files byte-identical; extraction rerun of AGG, GDX,
  TSLA byte-identical.
- **A04D test accounting clarified** from its existing TAP log (`research/gpu-phase14/results/post-record/npm-test-after-record.tap.txt`,
  sha256 `38500dbc…`, lines 3859–3866): 2,063 tests = 1,973 pass + 16 fail + **28 cancelled + 46 skipped** + 0 todo; the 74
  are the cancelled and skipped tests (A04D's REPORT §3 lists them; its SUMMARY/VERIFY omitted them). Not rerun.
- Budget: 0 official GPU evaluations; 0 D1/pool backtests; numerical CPU wall ≈ 4 min of the 8 h limit. Storage: 254.64 GiB
  free at the start, never below the warning; final in VERIFY.md.

## 12. Caveats and what could not be measured

- **Proxies, not strategies:** raw-price recoveries with a simple next-open entry and fixed targets/horizons; D1's actual
  entry families, filters, stops, holds, emergency policy and pooled capital competition are not modelled; good proxy
  numbers do not imply good D1 results and vice versa (A03's complementarity lesson).
- **Primary-rule sparsity:** one event per episode makes samples small (median baseline episodes 10); confidence labels and
  instability matter more than score decimals. HYS (repeated recoveries below an old high) changes ranks materially.
- **One market history:** 2020 and 2022 dominate failures; folds are development periods examined by many studies, not
  independent validation.
- **Adjustment basis:** split-adjusted, price-only; dividends and distributions not credited (bond and high-yield ETFs
  look worse than their total return). The frozen XLF normalization removes the 2016-09-19 overnight gap entirely.
- **Liquidity:** turnover excludes the closing-print minute; the first-hour ratio is observed volume, not a fill model; no
  market impact or queue modelling (A04E cancelled).
- **Not measured:** blocked symbols (GDXJ, OIH, XLRE; Stooq-only names), pre-2016 history, anything after 2024-12-31,
  intraday entry timing (daily closes only; intraday touches are labelled diagnostics in the grid).
- **Universe:** locally available, hindsight-assembled; not a market census (survivorship/availability bias).

## 13. Chart index (static SVG with captions; `charts/INDEX.md`)

| File | Caption |
|---|---|
| `charts/prices-p1.svg` … `prices-p5.svg` | Normalized closes (100 = 2016-01-04), all 67 in rank order, 16 per page, one common log scale. |
| `charts/overlay-top8.svg` | The top 8 by score on one log scale (legend + end labels). |
| `charts/overlay-reference6.svg` | DE, DIS, GDX, ITB, IYT, VGT on one log scale. |
| `charts/episodes-<SYM>.svg` (13: top 10 + DE, DIS, ITB, VGT, GDX, IYT) | Deterministic examples: R1 median-time success, R1 worst adverse path, first 10 % event of 2020 and of 2022 (omitted when absent), with reference high, trigger, next-open entry, target, horizon and exit. |
| `charts/heatmaps-tau3.svg`, `heatmaps-tau5.svg` | Recovery probability by θ × h for the top 20 and the reference six, counts and censoring per cell. |
| `charts/frequency.svg`, `charts/productivity.svg` | C1 and C3 for all 67 in rank order (productivity diverging around zero). |
| `charts/overlap-theta5-w1.svg`, `overlap-theta10-w1.svg` | 67 × 67 trigger-overlap lift (±1 session) vs independence. |

Charts are a **departure from standard §7.7 authorized by the brief** (§5 item 4; DP1 in the adoption manifest).

## 14. Deviations, amendments and disclosures

- Departures (adoption manifest): DP1 charts (brief §5), DP2 dataPins = physical door files (brief §2), DP3 the program's
  re-40-25-25 risk policy recorded (brief §0; no risk metric computed). Adaptations AD1 (validation end 2026-10-23), AD2 (no
  search/roles/gates; tests instead).
- Amendments: AM1 (first-eligible-session events: disclosure + exploratory sensitivity), AM2 (post-freeze presentation tools
  and a report-tool lookup fix), AM3 (bytecode commit removed; storage plan attempt 1; MININSUF on bond ETFs).
- Data-boundary audit: `DATA_BOUNDARY_AUDIT.md` (73 door openings, all ≤ 2024-12-31; metadata disclosures).
