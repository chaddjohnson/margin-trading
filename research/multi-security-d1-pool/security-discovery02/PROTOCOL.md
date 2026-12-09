# MSD1-SD02 — protocol: expanded security discovery and recurring-recovery detection

Version 1.0.0 (frozen at freeze 1, before any SD02 acquisition of new market data and before any SD02 detector,
event, grid, score or rank exists on real data other than SD01's own pinned D24 bridge reproduction). Brief:
`brief/BRIEF.md` (sha256 `cae5bb3a96d3423dbac6b1150be3b9656109f4f412976fc73feb717038be2e6c`). Standard: 5.0.0
(`docs/research/OPTIMIZATION_STANDARD.md`, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`),
adopted with scope **diagnostic** (`STANDARD_ADOPTION.json`; departures DP1–DP4, adaptations AD1–AD3).
Every later change is an append-only entry in `AMENDMENTS.md`; an analysis changed after results exist is labelled
exploratory and the original is kept. The exact data manifest (`inputs/DATA_MANIFEST.json`) is frozen separately at
freeze 2, after acquisition and before any numerical scoring (brief §2.1).

**Evidence category (standard §0.3/§1.16):** descriptive raw-price security discovery under the owner's
brief-specific full-history authorization (brief §1; departure DP2). It is **not** a D1 or pool backtest, not an
official optimization, not a qualification, not validation, not prospective evidence and not a prediction of D1
profitability. **Zero official GPU evaluations; zero D1, pool or strategy backtests; no strategy parameter is fitted.**

## 1. Objective and scope

Discover securities with recurring, substantial pullbacks and economically productive recoveries, so that the owner can
choose (Gate D1) a universe for later D1-only standalone research (SD03) and, eventually, funded configurations of
**one to five** securities. SD02 = SD02A (three frozen detectors, bridge to SD01), SD02B (expanded, repaired universe
over the full available history), SD02C (uniform re-evaluation, complete rankings, candidate proposals, planning).

Owner decisions applied (brief §0): COPX permanently excluded (never opened; metadata only); no crypto, leveraged or
inverse products; equities and ETFs both eligible, unleveraged ETFs the primary expansion; DE, DIS, GDX, ITB, IYT, VGT
are ordinary candidates (IYT a liquidity-review case); post-cap cooldown OFF and excluded; A04E cancelled; no execution
engine, fill/latency model or allocation feature; liquidity a simple eligibility filter; no funded pool constructed
(universe and pairwise analyses may exceed five names); no new costs (existing Alpaca SIP entitlement, free sources);
no strategy optimization. Capital productivity matters more than turnover; pool cardinality is neutral; no preference
for incumbents or sectors.

## 2. Data authorization and boundary (brief §1)

- SD02 may read **raw market data from the first regular session on/after 2016-01-01 (2016-01-04) through the latest
  completed NYSE session at the data snapshot** for discovery, recovery, liquidity and data-quality analysis only. The
  primary view analyzes each symbol's entire available range.
- It must not run D1/pool backtests, phenotype fitting or holdout runs, open sealed strategy outputs of earlier studies,
  change global validation guards (`src/lib/evaluation.ts`, the research date ranges, the preflight) or earlier
  protocols, or write to canonical data. Canonical files `data/<SYM>/data.csv` are read only, as snapshot byte-prefix
  pins (size and sha256 at the snapshot; the loader reads exactly the pinned bytes). New data are written only to the
  git-ignored discovery vintage `cache/data/v20261209/`. Every data opening is logged (`results/data/access.jsonl`;
  requests in `results/data/requests.jsonl`, acquisition steps in `results/data/acquisition.jsonl`).
- **Consequence (recorded in `../ROADMAP.md` and `DATA_BOUNDARY_AUDIT.md`):** the previous reserved window 2025-01-01 →
  2026-10-23 (and later dates) becomes **discovery-informed at the security-selection level**. It cannot be claimed as a
  pristine independent validation set for any finalist whose universe this study informed, even if later phenotype
  fitting excludes those dates. A later historical replay over it may be labelled retrospective/discovery-informed only
  with separate authorization; stronger generalization claims need a new prospective holdout or a nested, historically
  causal universe-selection design under an owner-approved protocol. SD02 chooses no new training/validation split.

## 3. Universe (metadata only; `inputs/UNIVERSE.json`, `results/inventory/universe-planned.csv`)

- Built by `tools/multi-security-d1-pool/sd02/universe.py` from SD01's inventory and fund/issuer facts compiled from
  product knowledge before any SD02 acquisition. Planned **ANALYZE 108**: the 67 SD01-analyzed locals; the three
  SD01-blocked locals with canonical minute files (GDXJ, OIH, XLRE); the 11 SD01 Stooq-only names re-acquired as raw
  SIP daily bars (AAPL, AMD, AMZN, GOOGL, META, NVDA, SCHG, SOXX, SPY, VOO, VUG); 27 new names chosen for exposure gaps
  (communication services, internet, China internet, cybersecurity, silver miners, lithium, global metals & mining,
  aerospace & defense, airlines, broker-dealers, uranium, clean energy, solar, medical devices, crude oil, natural gas,
  MLPs, agriculture, Germany, United Kingdom, Taiwan, Canada, Australia, Hong Kong, South Africa, active innovation,
  US infrastructure). 53 considered names are not analyzed, each with a reason (near-identical exposure, expected
  inadequate liquidity, product-type exclusions, COPX by owner decision, Stooq aliases).
- Overlap groups and near-identical pairs are labels only (SPY/VOO, GLD/IAU, EEM/IEMG, XLU/VPU, VGT/XLK, SMH/SOXX,
  IWF/VUG/SCHG/VOOG); nobody is removed for overlap.
- A name that cannot be obtained at no cost, or only with incompatible conventions, is logged as BLOCKED with the
  reason; acquisition continues with the others. The final inventory gives every considered name an explicit status.
- Classification normalization (no SD01 result changes): GDX is an equity ETF of gold miners (commodity-linked).
  QQQ and ITB are ETFs (SD01 already classified them so).
- Survivorship: the universe is chosen in 2026 from funds alive today; delisted funds are not represented; later
  inceptions are labelled. No claim that the full-history-selected universe was knowable in 2016.

## 4. Data, conventions and quality

### 4.1 Snapshot and sources

- **Snapshot session** = the latest NYSE session (`src/lib/calendar.ts`) whose 20:00 ET extended-hours close passed by
  15 minutes at the determination time (`acquire.py session`); never a partial current session. Recorded with UTC and
  New York times. Every symbol's actual first and last session, lag and source are recorded.
- **MINUTE-LOCAL (70):** the canonical Alpaca SIP 1-minute files (adjustment raw) read as snapshot pins, plus a minute
  **tail** from the canonical last New York date through the snapshot session downloaded by the repository's
  `scripts/download.sh` (same API, feed, adjustment and format). The tail's overlap session is compared row by row with
  the canonical rows (identical / differing / missing counts recorded); the combined series uses canonical rows through
  the canonical last row and tail rows strictly after it. A failed tail leaves the series ending at the canonical last
  row (stale, labelled).
- **DAILY-ALPACA (38):** Alpaca SIP 1Day bars, `adjustment=raw` and `adjustment=split`, request 2016-01-01 → snapshot.
  Daily bars are stamped 00:00 New York time; the UTC date is the session date.
- **Overlap sample (frozen):** AGG, DE, DIS, GDX, ITB, IYT, QQQ, SLV, TSLA, VGT, XLE, XLF also fetched as 1Day bars
  (raw and split) only to compare bases (§4.5) — never analyzed from the daily source.

### 4.2 Sessions and turnover

- Minute-derived daily bars: `groupMarketSessions` (regular session 09:30–16:00 New York, 13:00 on early closes; open =
  first regular bar's open; close = the closing print, else the last regular bar's close; extended hours dropped).
  Turnover = Σ over regular bars of (O+H+L+C)/4 × volume (exact regular-session minute turnover; the closing-print minute
  excluded, conservative), plus first-30/60-minute turnover (dv30, dv60).
- Daily-only bars: open/high/low/close/volume of the vendor's daily bar. Turnover = (O+H+L+C)/4 × daily volume, a
  **labelled proxy** (the daily volume includes extended-hours trades; not exact traded dollar volume). Before the
  liquidity thresholds it is divided by the frozen calibration scale (§4.5). No intraday checks exist for these names:
  they are reported "n/a (daily granularity)", never as passes.
- No interpolation, no fake sessions; zero volume is not "missing".

### 4.3 Price basis and splits

- Price-only, split-consistent basis as SD01: no dividend, distribution or total-return adjustment; ex-date drops stay.
- Causal forward split normalization: prices × Π ratios of splits with effective date in (first session, date], volume ÷
  the same factor (`splitFactor`, `src/lib/corporateActions.ts`). Ledgers: `config/market-events/splits.json`
  (TSLA: `research/tsla-d1-growth/data/TSLA-splits.json`) for minute-local names, filtered to effective dates ≤ the
  snapshot session. Daily-only names: the vendor's own split adjustment — a day-over-day change of raw close ÷
  split-adjusted close above 2 % is a split step at that session with ratio = the step rounded to the nearest fraction
  with denominator ≤ 40 (refused if > 1 % away) — applied causally in the same way. The method is verified against the
  ledger on the overlap sample (§4.5). Ratio-based metrics are invariant to the share-unit base; `load_daily(start=…)`
  renormalizes to the first kept session.
- Frozen discontinuity list (SD01 §2): XLF 2016-09-19 (XLRE in-kind special distribution), normalized from that session
  on by (previous close ÷ that open). Overnight moves ≥ 15 % are listed per symbol for review; unexplained split-sized
  gaps (≥ 30 %) after normalization are QBLOCK.

### 4.4 Quality, short history, staleness

- MINUTE-LOCAL: SD01's rules — QBLOCK for an unexplained split-sized gap or a non-positive price; QREVIEW for missing
  sessions > 1 % of expected (from the symbol's first session) or sparse sessions > 10 %; else QOK.
- DAILY-ALPACA: QBLOCK for an unexplained split-sized gap, a non-positive price or an OHLC inconsistency (high below
  max(open, close) or low above min(open, close), 1e-9 relative); QREVIEW for missing sessions > 1 % or zero-volume
  sessions > 1 %; else QOK.
- **Short history:** first session after 2016-01-08 → group SHORT (ranked apart, with actual sample years).
- **Staleness:** lag = expected sessions after the symbol's last session through the snapshot session; lag > 5 →
  materially stale → NONCOMPARABLE. QBLOCK → NONCOMPARABLE. A daily source failing §4.5 → NONCOMPARABLE.
- **Groups:** MAIN (comparable; ranked), SHORT and NONCOMPARABLE (analyzed identically and shown in separate tables with
  their would-be position, §9.5). No hidden pruning.

### 4.5 Daily-versus-minute comparability (frozen rule)

Over all common sessions of the overlap sample (raw prices): **comparable** iff the pooled median |Δclose| ≤ 5 bps and
its 99th percentile ≤ 50 bps, the pooled median |Δopen| ≤ 5 bps and its 99th percentile ≤ 50 bps, and the vendor-derived
splits equal the ledger for every sample name. **Turnover scale** = max(1, median over sample names of the per-name median
ratio proxy ÷ exact minute turnover). Reported per name: open/high/low/close differences, exact-match shares, volume and
turnover ratios, splits. If the rule fails, every DAILY-ALPACA name is NONCOMPARABLE (separate table).

## 5. Detectors (SD02A; `tools/multi-security-d1-pool/sd02/sd02.py` `detect`)

### 5.1 Common definitions

Per symbol: its sessions i = 0 … N−1, adjusted closes C. Reference lookback L (primary 60; sensitivities 20, 120):
`H_i = max(C_{i−L}, …, C_{i−1})` for i ≥ L (previous completed closes only; the current close excluded); sessions i < L
are warmup. Trigger at threshold θ (inclusive): `C_i / Ref_i ≤ 1 − θ + 1e−12`. A trigger at close i implies the
earliest proxy entry at the next available regular-session open (i + 1), never earlier. No perfect-bottom or
future-dependent quantity enters any state.

### 5.2 Initial crossing (all three detectors; SD02 correction)

The state is initialized at i = L from `C_L / H_L` (full L-session warmup): **armed** if above the threshold; otherwise
an **uncounted initial decline** — a phantom disarmed state with reference `H_L` and trough `C_L` that must reset under
the detector's own rearm rule (§5.3–§5.5) before any event can count. Events are counted from i = L + 1 only. Because
the armed state is entered only above the threshold (initially, or at a rearm whose close is above it), every counted
event is a genuine downward crossing. SD01's initialization (armed at L; an event may count at L) is preserved only as
the labelled bridge/legacy variant (`init='legacy'`).

### 5.3 R-H — full recovery (SD01 primary)

After a trigger at i with reference `H_ev = Ref_i`, disarmed; rearm at the first later session j with
`C_j ≥ H_ev (1 − 1e−12)`. A rearming session is never a trigger session.

### 5.4 HYS — hysteresis (SD01 alternative; SD01's exact test)

Rearm at the first later j with `C_j ≥ H_ev (1 − 1e−12)` **or** `1 − C_j / H_j ≤ θ/2` (current trailing high; no
tolerance term, as SD01). Each non-full HYS rearm is classified: **decay-dependent** = `1 − C_j / H_ev > θ/2` (no rearm
with the trigger's reference frozen); **no APR rebound** = `C_j / T − 1 < θ/2` (T the minimum close from the trigger
session through j − 1); **no rebound** = `C_j ≤ C_trigger`. Counts are reported per symbol and threshold.

### 5.5 APR — actual partial recovery (new)

- Before the first rearm the reference is the trailing high H (§5.1).
- After a trigger at i (reference `H_ev`), disarmed with trough `T = C_i`. At each later session j, the rearm test uses
  T = the minimum close from the trigger session through j − 1: rearm iff `C_j ≥ H_ev (1 − 1e−12)` (**full**: the
  event's own reference, which for a local event is its local peak) or `C_j / T − 1 ≥ ρ − 1e−12` (**rebound**; baseline
  ρ = θ/2; sensitivities ρ = θ/4 and ρ = θ). If no rearm, T ← min(T, C_j). (Testing before or after the trough update
  is equivalent because ρ > 0.)
- At a rearm at session r the detector switches permanently to the **local reference**: for k > r,
  `Ref_k = max(C_m : max(r, k − L) ≤ m ≤ k − 1)` — the maximum of observed closes since the rearm (the rearming close
  included), over at most the trailing lookback, the current close excluded. After L sessions it equals the trailing
  high. The next event requires a fresh downward crossing from this reference; the rearm session never triggers.
- Old peaks ageing out, flat prices or further declines never rearm APR (only an observed close-to-close rebound or a
  full recovery does). An initial phantom state resets the same way and also starts the local reference.

### 5.6 Episodes, identifiers and dependence

- **Parent full-cycle IDs:** per symbol and lookback the 3 % R-H detector (same initialization) defines spans from each
  counted event to its rearm (`<SYM>-L<L>-E001` …); with init 'cross' an uncounted initial decline is span `E000` (from
  L to its reset). Every event of every detector and threshold carries the parent containing its trigger session (it
  always exists, §5.1: a θ ≥ 3 % trigger against a reference ≤ H implies the 3 % R-H detector is disarmed or triggers).
- **Local-cycle IDs:** every event is its own detector-specific local cycle `<SYM>-L<L>-<MODE>-T<θ>-<nnn>`; its
  position within its parent (`seq_in_parent`) is recorded. Nested thresholds are separate per-θ series (cells are
  per θ and never pooled across θ as independent observations).
- Frequency (C1) counts a detector's own events at θ (not deduplicated to the old full-cycle grouping). Dependence is
  shown by parent-cluster counts and by Wilson intervals on events and on distinct parents.
- **Recurring-entry success:** per cell, hit rate and mean event net for the first event of each parent vs later events
  in the same parent (raw event counts alone are never "success").
- Per detector, threshold and symbol (`results/detectors/summary.json`): events, parents, max events per parent, events
  in E000, rearms by kind, open at the end, HYS decay classes, APR rebound magnitudes at rearm (median, p10, p90),
  local-reference events and their reference ÷ trailing high.

### 5.7 Differences from SD01 (complete list)

(1) the initial-crossing rule (§5.2; legacy kept as a variant); (2) APR (§5.5); (3) parent IDs with E000 and local IDs;
(4) folds F5 2025 and F6 2026-to-snapshot (§7); (5) the full-history window and expanded universe; (6) the SD02
liquidity rule (§8; SD01's label kept as a column); (7) the consolidated ranking (§9.2); (8) the baseline sample count
used for confidence and tie-breaking is the detector's own 5 % local cycles (SD01: distinct parents of 5 % R-H events);
(9) daily-only sources and their quality rules (§4). Everything else (grids, outcomes, proxy, components, percentiles,
availability rules, quantiles) is SD01's code path, reproduced exactly by the bridge gate (§6.1).

## 6. Bridge to SD01 (`bridge.py`, `run.py bridge`)

1. **Gate (run before this freeze; `results/bridge/gate.json`):** SD01's 67 derived D24 daily tables match SD01's
   MANIFEST; SD01's own frozen driver rerun into scratch reproduces its 33 result files byte for byte; the SD02 library
   in legacy mode reproduces SD01's recorded primary (R-H) and HYS cell records field by field for all 67 symbols and the
   full grid, and SD01's primary ranks. If any part fails, nothing new is trusted until diagnosed (it passed: 0
   mismatches in 2 × 2,206,176 fields).
2. **Prefix identity:** for the 67, SD02's full-history daily rows through 2024-12-31 equal SD01's D24 rows (raw columns
   and split factors).
3. **Decomposition (common set = SD01's 67, percentiles among them):** B0 legacy R-H/HYS on D24 (= SD01); B1
   first-crossing correction on D24; B2 APR on D24 and the D24 consolidated score (detector effect); B3 the same 67 on
   the full history (period effect); B4 their ranks in the expanded MAIN universe (cross-sectional effect). Reported per
   name with raw event counts beside ranks; IYT, IBB, XME, IGV, DE, GDX and the six references discussed explicitly.
   Diagnostic only; never a restriction on the primary full-history view.

## 7. Grids, outcomes, economic proxy and time structure

- Grids exactly SD01's: θ ∈ {3, 5, 7.5, 10, 15, 20, 25} %, τ ∈ {2, 3, 5, 7.5, 10, 15} %, h ∈ {5, 10, 15, 20, 30, 45, 60,
  90} calendar days; L 60 (primary), 20, 120. Outcomes, hit/fail/censored classes, Kaplan–Meier, conditional speed,
  horizon and path MAE/MFE, intraday diagnostics (labelled), event-level trades, non-overlapping per-symbol streams,
  utilization, long-hold share and open-at-the-end marks exactly as SD01 PROTOCOL §4 (code shared via the bridge).
- **Economic proxy (unchanged):** net $ = P [X(1 − c)/(E(1 + c)) − 1] − P r days/365, P = $100,000, c = 0.0005,
  r = 0.11, actual calendar days, entry E = next open, exit X = the open after the exit signal. Reported as a proxy,
  never as realizable D1 profit. A trade whose exit would need a session after the snapshot is **censored** (marked at
  the last close as unrealized, never a win or a loss); an event without an entry session is "boundary, no entry".
- Stream productivity: Σ net ÷ Σ occupied days (complete trades); annual net = Σ net ÷ (window years); the per-symbol
  non-overlapping stream is not shared-pool productivity.
- **Folds (cohorts):** F1 2016–2019, F2 2020–2021, F3 2022–2023, F4 2024, F5 2025, F6 2026 through the snapshot (partial
  year; actual sessions). Fold-local outcomes are causally censored at the fold end (SD01 rule); full-history outcomes use
  the snapshot as the only boundary. Per fold and representative cell (R1 = 5 %/5 %/30 d, R2 = 10 %/5 %/30 d,
  R3 = 15 %/7.5 %/60 d): events, fold-local hits/fails/censored, hit rate, mean net, path-MAE median/p10, median hit
  days, stream exits and net, occupied days and occupancy; folds with < 3 events flagged sparse.
- Annual table 2016 → snapshot year (events at 5 %/10 %; R1–R3 stream net by exit year). Year concentration (CONC: one
  exit year ≥ 50 % of a positive R1 Σ net) and episode concentration (largest parent's share of R1 net) per detector.
- Descriptive variants: events triggered in 2020 removed; in 2022 removed; **recent** (events triggered from 2025-01-01
  only; full warmup) — descriptive only, never used to re-rank or select; **common period** (series truncated to start
  2019-01-02, fresh warmup; every analyzed name incl. SHORT and NONCOMPARABLE).

## 8. Liquidity — a basic eligibility gate, not an execution model (`sd02.py` `liquidity`)

### 8.1 Cohorts

Cohorts = folds F1–F6 (F6 to the snapshot). Expected sessions = NYSE sessions of the cohort (≤ snapshot); live = those
on/after the symbol's first session. Status: **covered** (present ≥ 90 % of expected); **pre-inception** (no live
session); **covered-live** (a partial-inception cohort with ≥ 60 sessions and present ≥ 90 % of live); **inception-stub**
(partial-inception cohort with < 60 sessions: not evaluated, not penalized); **insufficient** (anything else: evidence
missing — never a pass). Thresholds apply to covered and covered-live cohorts ("evaluated").

### 8.2 Labels (turnover in $; daily-only turnover ÷ the §4.5 scale)

- **CLEAR FAIL:** some evaluated cohort median < $10M. (COPX is never reintroduced whatever its turnover.)
- **CLEAR PASS** (minute-local): no insufficient cohort; ≥ 1 evaluated cohort; quality not QBLOCK and not materially
  stale; every evaluated cohort median ≥ $30M and P10 ≥ $5M; and minute evidence: ≥ 10 entry windows without MINFLAG,
  **or the MININSUF exception** — fewer than 10 windows but every evaluated cohort median ≥ $100M and P10 ≥ $5M and no
  window ratio > 10 % (fixes SD01's MININSUF: few recovery events lower discovery confidence, not liquidity).
- **DAILY-PASS (minute-unverified)** (daily-only): the same daily conditions without minute evidence — a distinct
  provisional status, never reported as a minute pass.
- **REVIEW:** everything else (turnover between $10M and $30M, low P10, insufficient coverage, QBLOCK, material
  staleness, MINFLAG, MININSUF without the exception). REVIEW is not automatically eligible for SD03; the owner reviews.
- Continuity columns: SD01's primary daily rule (median ≥ $20M and P10 ≥ $5M) and SD01's label recomputed on SD02
  cohorts.

### 8.3 First-hour diagnostic (minute data)

Windows = distinct entry sessions of all L = 60 events at central θ (5, 7.5, 10, 15 %) of the three primary detectors.
ratio60 = $100,000 ÷ the 09:30–10:29 regular-session turnover of that session (∞ if zero); also 30-minute ratios.
**MINFLAG** = ratio60 > 10 % in > 25 % of windows, only with ≥ 10 windows; **MININSUF** = < 10 windows. Observed volume
only — never a fill prediction.

### 8.4 Daily-only serious contenders — minute check (frozen procedure; after the ranking, no cost)

Daily-only names with DAILY-PASS whose consolidated rank (MAIN) or would-be rank (others) is ≤ 30 get the §8.3 check
from 1-minute SIP bars of exactly their windows (09:30–10:29 ET of each distinct entry session; `acquire.py minute`;
files pinned in `inputs/DATA_MANIFEST_MINUTECHECK.json`). Result: MINFLAG → REVIEW; < 10 windows → REVIEW unless every
evaluated cohort median ≥ $100M and no window > 10 %; otherwise **CLEAR PASS (minute-verified)** (the daily turnover
remains a proxy). Names not checked keep "DAILY-PASS (minute check pending)"; the owner sees the pending evidence.
Proposed handling for SD03 advancement: a daily-only name advances only after this check or an owner decision.

### 8.5 IYT

Shown explicitly with historical and recent cohort turnover, its SD01 label (REVIEW: 2024 median $29.5M), A04B's
minute-level concern and the SD02 label under the uniform rule; any change of classification is explained, never waived.

## 9. Ranking (SD02C; `run.py analyze`)

### 9.1 Per detector (R-H, HYS, APR at L = 60, init cross)

SD01 §8 unchanged: components on the 36 central cells (θ 5/7.5/10/15 %, τ 3/5/7.5 %, h 15/30/60 d): C1 frequency
(events per eligible year at θ), C2 recovery success incl. failures (hits ÷ (hits + fails), ≥ 5), C3 productivity
(stream Σ net ÷ Σ occupied days, ≥ 3 complete trades and ≥ 30 days), C4 downside tail (P10 path MAE, ≥ 5), C5 cross-fold
consistency (worst fold's mean fold-local event net among folds with ≥ 3, ≥ 2 such folds; folds F1–F6). Symbol value =
median over available cells, unavailable if < 18 cells. Percentiles over the **MAIN** group (average ranks; best 1,
worst 0); unavailable = 0 (pessimistic, flagged). **Score = mean of the five percentiles.** Ties: higher C3, more
5 % local cycles of that detector, ticker. Confidence per detector: HIGH ≥ 20 local 5 % cycles, all components, QOK;
MEDIUM 10–19 or one component unavailable or QREVIEW; else LOW. Profile: frequency vs speed against MAIN medians.

### 9.2 Consolidated (predeclared starting hypothesis for owner review)

**Consolidated score = 1/3 R-H score + 1/3 HYS score + 1/3 APR score** (2/3 to recurring detectors). Missing data: each
detector score always exists (pessimistic zeros), so the consolidated score always exists. Ties: higher APR C3, then
more APR 5 % local cycles, then ticker. Consolidated confidence = the median of the three detector confidences.

### 9.3 Variants (reported; never used to re-rank or select)

Consolidated ranks under: weights 50/25/25 and APR-only (brief), R-H-only and HYS-only; L20; L120; legacy
initialization; APR ρ = θ/4 and ρ = θ; events in 2020 removed; events in 2022 removed; leave-one-component-out (×5);
available-only averaging. **Instability** = the range of the consolidated rank over these variants. Descriptive only and
outside instability: recent-only (2025+) and the common-period view (§7). Per-detector ranks for every variant are
reported. Divergence between detectors is shown with raw counts and rates beside ranks.

### 9.4 Alternative rankings and context

Per detector: frequency (C1), recovery probability (C2), recovery speed (conditional median hit days; lower better,
with sample sizes), productivity (C3), downside tail (C4), temporal consistency (C5). Context only: total price
appreciation and CAGR (full and from 2019-01-02), opportunity overlap (mean lift ±1 session, broad-crash share,
occupancy blocking).

### 9.5 SHORT and NONCOMPARABLE names

Scored identically; their **would-be rank** = 1 + the number of MAIN names with a higher consolidated score, where each
of their percentiles is computed by inserting them into the MAIN distribution (MAIN ranks untouched). Listed in separate
complete tables with sample years and reasons; also in the common-period ranking of all names.

### 9.6 Complementarity (descriptive; never a score input)

Per primary detector at θ 5 % and 10 % over every analyzed name: pairwise same-session, ±1 and ±5 session co-trigger
fractions and lifts against independence (SD01 §6), asymmetric blocking by R1 occupied intervals, broad-crash clustering
(≥ 50 % of names within ±5 sessions) and broad periods. Low overlap is not profitability (A03 ρ ≈ −0.08); no pooled
profit is computed; no funded pool exists here.

## 10. Candidate proposal policy (frozen; `run.py candidates`)

Eligible: MAIN, consolidated score > the MAIN median, consolidated confidence ≠ LOW, not QBLOCK, liquidity CLEAR PASS or
DAILY-PASS (not flagged by §8.4). In consolidated order: **Tier A** = first 15 (A-core 1–12, A-ext 13–15); **Tier B** =
16–20; **reserve** = 21–30. Review lists (no override, owner decides): REVIEW-liquidity names above the median; names in
any single detector's top 15 outside the tiers (divergent profiles, incl. recurring-detector favourites ranked low by
R-H); SHORT/NONCOMPARABLE names with a would-be rank ≤ 20. No forced count, no forced inclusion of DE, DIS, GDX, ITB,
IYT or VGT, no sector quota, no minimum pool size; one-security outcomes remain legitimate future finalists. SD02
approves nothing.

## 11. Verification

Synthetic tests (`test_sd02.py`, 31): threshold equality; first eligible observation already below; full return;
repeated local recoveries below the old high; flat/falling prices with an ageing high (HYS decay vs APR/R-H); rebound
without a later pullback; crossing from the local reference; APR ρ variants and tolerance; no same-session rearm/trigger;
duplicate prevention; nested thresholds and parent IDs; E000; future-price mutation (all detectors, events and resolved
rearms before the cutoff unchanged); legacy equivalence with SD01's detector; every counted event a crossing; holidays
and next-session entries; right censoring; fold-local censoring; non-overlap; net arithmetic; split adjustment and
renormalization; truncated-prefix reproduction of observable outputs; deterministic reruns; percentiles, placement and
consolidated tie-breaks; liquidity labels, MINFLAG ≥ 10 windows, cohort statuses; 1–5 combination counts by
enumeration; vendor split detection; the whole driver on a synthetic tree incl. a deterministic rerun.
Real data (after freeze 2): the bridge (§6); prefix causality and future mutation at cut-offs 2019-12-31, 2023-12-29,
2025-12-31 for AGG, DE, GDX, IYT, TSLA, XLF, AAPL, NVDA, USO, all three detectors (`run.py causality`); a complete
deterministic rerun of `analyze` compared byte for byte; report figures checked against machine-readable outputs;
independent ranking and combination counts. Repository-wide `npm test` is not run (it reads held-out rows; disclosed).

## 12. Planning (no execution)

Configuration counts for n approved names, 1–5 distinct securities: sets `Σ_{k=1..min(5,n)} C(n,k)` and with m = 3
frozen phenotypes per security `Σ C(n,k) 3^k`, per size, one-book (k = 1) and multi-book subtotals separately, verified by
enumeration for small n (n = 20: 21,699 sets = 20 + 21,679). SD03/SD04 compute estimates use measured A03 (6,012,270
evaluations ≈ 4 h), A04/A04C/A04D and Phase 14 anchors with explicit overhead ranges, never kernel-only speeds as
guarantees; a count-capped progressive screening design with rescue/control samples and protected plain-D1/size strata;
the A03-density full screen as a cost illustration. 24–48 GPU hours are indicative only. No GPU work here.

## 13. Budget, resources, storage

Zero official GPU evaluations; zero D1/pool backtests. CPU numerical analysis ≤ 8 elapsed hours incl. reruns (a ceiling,
not a target; provider waits excluded); pilot first on AGG, DE and AAPL (timing, rows, disk) before the full run;
acquisition bounded by provider limits (≤ 4 retries per request, paced ≤ ~170 requests/minute). Storage: the helper plan
(`storage/estimate.json` → `storage/plan.json`) before acquisition; 100 GiB reserve, 120 GiB warning; monitor between
stages; stop before a reserve breach. Compact outputs (gzip grids/events/matrices); no duplicated raw market data in Git.

## 14. Reports and charts

`SUMMARY.md`, `REPORT.md`, `RANKINGS.md` (+ `results/scores/rankings.csv`), `CANDIDATES.md`, `NEXT.md`, `VERIFY.md`,
`DATA_BOUNDARY_AUDIT.md`, `RUN_COMMANDS.md`, `AMENDMENTS.md`, `MANIFEST.json`, `CHECKSUMS.sha256`; `../ROADMAP.md`
updated. **Charts (departure DP1, authorized by brief §7)** in `charts/` (SVG, actual dates and coverage, no hindsight
bottoms) with an index: normalized price small multiples (log scale, 100 at each name's first session), selected
overlays, deterministic representative episodes with all three detectors' triggers and observed rearm points, recovery
probability grids with counts, rank comparison, productivity, overlap. Charted names: the six references plus the
consolidated top 10 (MAIN). Episode rule per charted name (APR R1 cell): (a) the hit with the median hit days (earliest
tie), (b) the complete event with the worst path MAE, (c) the first 10 % APR event of 2020, (d) of 2022, (e) the first
R1 event from 2025-01-01. Markdown tables remain the decision surface. Presentation tools (report/charts/manifest/bundle)
are written after the freezes; they never change a metric, label, rank or rule (recorded as presentation amendments).

## 15. Freezes, amendments, stop rule

Freeze 1 (`results/protocol-freeze.json`, sealed 0444 in `results/seals.jsonl`, committed): brief, protocol, adoption,
universe, calendar, storage estimate, bridge gate, frozen code (sd02 tools) and library/ledger hashes. Freeze 2
(`results/data-freeze.json`): `inputs/DATA_MANIFEST.json` and the canonical pins, before any numerical scoring. Post-result
changes are exploratory amendments; failures are kept. **Stop after the SD02 handoff and the Gate D1 recommendations**:
no SD03, no official pool evaluation, no phenotype optimization, no validation, no spending, no approval of a universe.
