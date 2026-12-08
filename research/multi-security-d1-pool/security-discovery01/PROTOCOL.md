# MSD1-SD01 — protocol: systematic local security discovery (raw-price pullback/recovery analysis)

Version 1.0.0 (frozen before any real-data extraction, event, grid, score or rank exists). Brief:
`brief/BRIEF.md` (sha256 `0b56bd6c5f4802264264803858a99f62690cdf92c9048db55ba840bf10dfb8ed`). Standard: 5.0.0
(`docs/research/OPTIMIZATION_STANDARD.md`, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`),
adopted with scope **diagnostic** (`STANDARD_ADOPTION.json`).
Every later change is an append-only entry in `AMENDMENTS.md`; an analysis changed after results exist is labelled
exploratory and the original is kept.

**Evidence category (standard §0.3/§1.16):** formal historical research inside R1's development window, descriptive and
exploratory. Not a D1 backtest, not an official optimization, not a qualification, not validation, not a prediction of
pooled D1 results and not a deployment recommendation. **Zero official GPU evaluations; zero D1 or pool backtests.**

## 1. Objective and scope

Rank every locally available, eligible security by measured raw-price evidence of frequent, substantial and
economically productive pullbacks and recoveries (development sessions 2016-01-04 → 2024-12-31 only), with liquidity as a
separate eligibility gate, so that the owner can review a complete numbered list (Gate D1 path) before any expensive
expansion or optimization. Non-goals: choosing D1 phenotypes; pooled simulation; any profit promise.

Owner decisions applied (brief §0): COPX excluded (metadata only); post-cap cooldown OFF and out of every search (nothing
here touches it); A04E cancelled (canonical simple execution; liquidity a basic filter only); no preference for VGT, GDX
or any symbol — the six reference symbols DE, DIS, GDX, ITB, IYT, VGT are analyzed exactly like every other name; at most
five securities in any funded pool (SD01 funds no pool; pairwise matrices are not pools).

## 2. Universe and data doors (frozen inputs)

- **Inventory** (`results/inventory/`): built from metadata only (directory listings, sizes, earlier studies' pin
  registries and descriptive classifications) by `tools/multi-security-d1-pool/sd01/build_inputs.py`. Statuses:
  ANALYZE (an audited, physically bounded D24 door exists), EXCLUDED (COPX by owner decision; BTCUSDT crypto/USDT),
  BLOCKED (no audited bounded view through 2024-12-31 — establishing one would need rows after the boundary: GDXJ, OIH,
  XLRE, and the Stooq-only daily names), DUPLICATE (overlapping vintages/aliases of an analyzed file).
- **Doors** (`inputs/DOORS.json`): 67 symbols. Each door is a physically bounded file whose bytes are exactly the first
  `bytes` bytes of the canonical file `data/<SYM>/data.csv` through the 2024-12-31 New York session:
  61 ETFs `data/vintages/study9-train-2024/<SYM>/data.csv` (pins: growth-etf-screening `DOORS.json` D24 = Study 9
  projection); DE, DIS, ITB `research/multi-security-d1-pool/cache/doors/<SYM>-D24.csv` (A01 `DOOR_PINS.json`); MSFT,
  QQQ, TSLA their studies' `cache/doors/<SYM>-D24.csv` (their `DOOR_PINS.json`). FULL/validation files are never opened.
- **Door opening (in this order; fail closed):** (1) the door file's size equals `bytes`; (2) its sha256 equals `sha256`;
  (3) lineage: `sha256Prefix(canonicalFile, bytes)` equals `sha256` (reads exactly `bytes` bytes, nothing after them);
  (4) the last byte is a newline; (5) load with `loadCsvMinuteBacktestData(sym, doorFile, { maxBytes: bytes })`;
  (6) every grouped session date ∈ [2016-01-04, 2024-12-31] and the last row's New York date ≤ 2024-12-31. Every opening is
  appended to `results/data/doors.jsonl` (time, symbol, file, bytes, sha256, lineage, sessions, last row UTC/New York).
  `verifyBytePin` is not used (it reads the line after a pin). No `dataset-report.json` is read.
- **Sessions:** `groupMarketSessions` (`src/lib/session.ts`): regular session 09:30–16:00 New York (13:00 on calendar
  early closes); open = the first regular bar's open; close = the closing print (open of the bar starting at the close)
  else the last regular bar's close; extended-hours bars dropped (counted). Expected sessions = NYSE sessions of
  `src/lib/calendar.ts` from 2016-01-04 to 2024-12-31. No interpolation across missing sessions; zero volume is not
  "missing".
- **Splits (causal forward adjustment):** prices × (product of ratios of splits with effective date in (2016-01-04,
  session date]) and share volume ÷ the same factor, i.e. every session in the first session's share units
  (`splitFactor` of `src/lib/corporateActions.ts`). Ledgers: `config/market-events/splits.json` and (TSLA only)
  `research/tsla-d1-growth/data/TSLA-splits.json`, both filtered to effective dates ≤ 2024-12-31 before use. A session's
  factor depends only on splits on or before it, so no later corporate action enters an earlier session.
- **Non-market discontinuity list (frozen, known before data opening):** XLF 2016-09-19 (in-kind XLRE special
  distribution, −18 % unadjusted in the price-only data; Study 7A amendment R1, Study 9 audit). Normalization (causal):
  from that session on, XLF prices × (previous session's close ÷ that session's open) — the whole overnight gap is
  attributed to the distribution (any small market move that night is removed too; disclosed). Dollar turnover uses raw
  prices and is unaffected.
- **Dividends:** price-only basis (no cash dividend or distribution credited; ex-date drops stay in the series). No
  total-return or back-adjusted series is used anywhere.
- **Dollar turnover:** per regular bar `(open + high + low + close) / 4 × volume` on raw prices and raw volume (split
  invariant); daily turnover = Σ over regular bars (the closing-print minute is excluded: conservative).

### 2.1 Data-quality measures and rules (per symbol; `results/data/quality.*`)

Expected / present / missing sessions (listed), sessions on closed days, sessions whose regular bars cover < 50 % of the
scheduled minutes ("sparse"), stale sessions (≥ 30 regular bars and one distinct close), bars with a non-positive price,
zero-volume bars, flat bars (O = H = L = C), share of sessions whose first regular bar is at 09:30, closing print present,
extended-hours bars, overnight moves ≥ 15 % after adjustment (listed with dates), unexplained split-sized gaps (≥ 30 %;
`unexplainedSplitGaps` logic). Rules: any unexplained split-sized gap or non-positive price → quality flag **QBLOCK**
(results kept but reported apart from the comparable ranking); missing sessions > 1 % or sparse sessions > 10 % → flag
**QREVIEW** (confidence lowered); otherwise **QOK**. Duplicated or out-of-order rows cannot pass the loader (it refuses
non-ascending timestamps).

## 3. Observation and the pullback detector (primary)

Per symbol: its own available sessions i = 0 … N−1 (ascending), adjusted closes C, opens O, highs Hi, lows Lo, dates.

- **Reference high (lookback L, primary L = 60):** for i ≥ L, `H_i = max(C_{i−L}, …, C_{i−1})` (previously completed
  closes only). Sessions i < L are warmup: no event is counted there. Sensitivities L = 20 and L = 120 (secondary; never
  used to choose a primary ranking).
- **Drawdown:** `d_i = 1 − C_i / H_i`.
- **Trigger at threshold θ** (inclusive): `C_i / H_i ≤ (1 − θ) + 1e−12`.
- **Primary rearm (R-H, the stricter rule):** after an event at session i with reference high `H_ev = H_i`, the θ-detector
  is disarmed; it rearms at the first later completed session j with `C_j ≥ H_ev × (1 − 1e−12)` (a new or equal close at
  the pre-event reference high). Rearm is evaluated before the trigger test of the same session (a rearming close cannot
  trigger). No repeated entries while a threshold remains breached.
- **Hysteresis sensitivity (HYS):** rearm at the first later completed session j with `C_j ≥ H_ev(1 − 1e−12)` **or**
  `d_j ≤ θ / 2` relative to that session's own trailing high `H_j` (captures repeated recoveries below an old high).
- **Episodes:** per symbol and lookback, the primary 3 % R-H detector defines drawdown episodes: episode k starts at its
  3 % trigger and ends at its rearm (or stays open at the boundary). Every event (any θ, either rearm rule) gets the ID of
  the episode containing its trigger session: `<SYM>-L<L>-E<kkk>` (always exists: a θ ≥ 3 % trigger implies the 3 %
  detector triggered at or before it). Unique-episode counts deduplicate nested thresholds for composites.
- **Entry:** at the open of session e = i + 1 (the next available session of the symbol; the calendar gap is recorded).
  A trigger on the last session has no entry ("boundary, no entry"): counted, never scored.

## 4. Grids and event outcomes

| Dimension | Values |
|---|---|
| θ (drawdown trigger from the known high) | 3 %, 5 %, 7.5 %, 10 %, 15 %, 20 %, 25 % |
| τ (target from the causal entry price E = O_e) | 2 %, 3 %, 5 %, 7.5 %, 10 %, 15 % |
| h (horizon, calendar days from the entry session date) | 5, 10, 15, 20, 30, 45, 60, 90 |

Per event with an entry, per (τ, h); last window session N−1 (date `last`), `D_h = date_e + h` days:
- **Target hit:** first j ≥ e with `C_j ≥ E(1 + τ)(1 − 1e−12)` (daily closes; the entry session's close counts);
  `hit_days = date_j − date_e` (calendar days), `hit_sessions = j − e`. Hit by h iff hit_days ≤ h.
- **Class:** *hit* (hit by h); *fail* (not hit by h and `D_h ≤ last`); *censored* (not hit by h and `D_h > last`).
  Hit rate = hits ÷ (hits + fails); censored events are never failures and are counted separately.
- **Horizon outcomes** (complete iff `D_h ≤ last`; k_h = the last session with date ≤ D_h): realized change
  `r_h = C_{k_h}/E − 1`; MFE = `max_{e≤j≤k_h} C_j/E − 1`; MAE = `min_{e≤j≤k_h} C_j/E − 1` (close-based).
  Intraday diagnostics (labelled, never scored): target touched by a session high, MAE by session lows.
- **Path MAE** (until the exit signal): `min C_j/E − 1` over e ≤ j ≤ k*, k* = the hit session if hit by h, else k_h;
  complete iff hit by h or `D_h ≤ last`.
- **Censor-aware time to hit:** Kaplan–Meier over calendar days per (θ, τ): an event is observed at hit_days, or censored
  at `last − date_e`; reported: KM P(hit ≤ h) for every h and the KM median (or "not reached").
- **Conditional median time to hit:** median hit_days (and sessions) among hits by h.

### 4.1 Economic proxy (comparable raw-price proxy; NOT a D1 backtest)

- Exit signal session k* (above); exit at the open of x = k* + 1 (the next available open after the target close, or
  after the last session ≤ D_h). Complete iff x ≤ N−1; otherwise **censored** (open at the development boundary; reported
  apart, marked at the last close as an unrealized figure, never completed with later data).
- With P = $100,000, c = 0.0005 (5 bps per side as a fill-price adjustment, the canonical ledger form), r = 0.11 simple,
  `days = date_x − date_e` calendar days, 365-day year (the canonical `secondsPerYear` basis), X = O_x:
  - gross $ = P (X/E − 1)
  - **net $ = P [X(1 − c) / (E(1 + c)) − 1] − P r days / 365**
- **Event-level trade:** every event with a complete exit (overlapping events allowed) → mean net per event.
- **Non-overlapping stream** per (θ, τ, h): events in trigger order; an event is taken iff it has an entry and its entry
  session e ≥ the exit session of the previously taken trade (an exit at an open precedes an entry at the same open);
  otherwise it is *missed (position active)*. A censored taken trade occupies the slot to the boundary.
  Reported: taken / complete / censored / missed, Σ net $ (non-compounding, per $100k slot), Σ gross $, Σ occupied days,
  **net per occupied day = Σ net $ ÷ Σ occupied days** (complete trades), mean and P10 net per trade, losing trades,
  win rate, utilization = Σ occupied days ÷ (last − date of session L) calendar days, hold-day quantiles, and the
  **long-hold share** = Σ net of trades with days > 30 ÷ Σ net (both dollar amounts when Σ net ≤ 0).

### 4.2 Frequency and sample size

- Events per θ (all triggers, including boundary ones) and **annualized independent opportunity frequency** = events ÷
  eligible years, eligible years = (N − L) / 252.
- Unique episodes per θ; **baseline episodes** = unique episode IDs of the 5 % R-H events (L = 60). Adequate sample:
  ≥ 20 baseline episodes, otherwise flag **LOWSAMPLE** (never a hard exclusion).
- Uncertainty: Wilson 95 % interval for hit rates on events and, separately, the effective count (unique episodes);
  normal-approximation 95 % interval for mean net per trade (labelled approximate).

## 5. Temporal analysis

- **Folds** (A04C's slices): F1 2016-01-04 → 2019-12-31; F2 2020 → 2021; F3 2022 → 2023; F4 2024. An event belongs to the
  fold of its trigger date. **Fold-local** outcomes must end in that fold: a rate counts an event when it hit by h inside
  the fold, or failed with `D_h` ≤ the fold end; economics count an event when its exit date ≤ the fold end; all other
  events are *fold-boundary censored* (counted). Fold-local metrics are distinct from full-development descriptive
  metrics; the full-development metrics use the window end as the only boundary.
- **Annual tables** (trigger year for events; exit year for stream net), **leave-2020-out** (events triggered in 2020
  removed, streams recomputed; descriptive only), **concentration**: in representative cell R1 the largest single exit
  year's share of Σ net and 2020's share; flag **CONC** if one year ≥ 50 % of a positive Σ net.
- All 67 doors start 2016-01-04 with 2,264 expected sessions (verified at extraction); a door with fewer sessions would
  be ranked in a separate short-history table (none expected).

## 6. Complementarity (descriptive; never a score input)

On L = 60, R-H, θ ∈ {5 %, 10 %} trigger sessions (common NYSE session index):
- pairwise (ordered A→B) fraction of A's events with a B event on the same session, within ±1 and ±5 sessions; expected
  fraction under independence `1 − (1 − p_B)^(2w+1)` with p_B = B's events per eligible session; lift = observed ÷
  expected; event counts reported;
- fraction of A's 5 % triggers falling inside B's occupied intervals of the R1 non-overlapping stream (entry date ≤
  trigger date < exit date) — asymmetric;
- broad-crash clustering: for each 5 % trigger, the number of distinct symbols triggering within ±5 sessions; a trigger
  is "broad" when ≥ 50 % of analyzed symbols do; each symbol's broad share; broad periods listed.
Low overlap is never read as profitability (A03: complementarity proxy vs pooled results ρ ≈ −0.08). No pooled profit,
no pool larger than five is computed.

## 7. Liquidity eligibility (a gate, not a score)

Development cohorts = folds F1–F4; a cohort is adequately covered when ≥ 90 % of its expected sessions are present.
- **Primary daily rule:** every adequately covered cohort has median daily turnover ≥ $20M **and** P10 ≥ $5M.
- **Sensitivity:** fold medians against $10M and $30M; the existing Study 9 / d1-robust D5 rule (whole-window median ≥
  $10M and median minute coverage ≥ 25 %) is reported as a column (difference: per-cohort medians and a P10 floor catch
  regime changes such as COPX's that a whole-window median hides).
- **Minute near-entry check** (observed volume, never a fill prediction): for the entry sessions of every L = 60 R-H event
  at θ ∈ {5, 7.5, 10, 15} % (distinct entry sessions), turnover of the first 60 (and 30) scheduled minutes from the open
  (09:30–10:29 New York, inside the session; never across a fold or the development boundary); ratio = $100,000 ÷ that
  turnover (∞ when 0). Flag **MINFLAG** when the ratio > 10 % in > 25 % of windows; **MININSUF** when < 10 windows.
  Also: zero-volume bars and missing scheduled minutes (separately), median and P10 minute turnover, $100k as a share of
  median daily turnover, % of days below $5M.
- **Labels:** **CLEAR FAIL** if some adequately covered cohort median < $10M; else **CLEAR PASS** if the primary rule
  holds, every cohort median ≥ $30M and no MINFLAG/MININSUF; else **REVIEW** (borderline: passes primary with a cohort
  median < $30M or MINFLAG/MININSUF; or fails primary only by a P10 or a median in [$10M, $20M)). CLEAR FAIL leaves the
  recommended primary universe; REVIEW stays out of the approved list pending owner review. COPX is never reintroduced.
  These are proposed research thresholds, not validated live capacity criteria.

## 8. Score and ranking (frozen; equal weights; no fitted weights)

**Central grid:** θ ∈ {5, 7.5, 10, 15} %, τ ∈ {3, 5, 7.5} %, h ∈ {15, 30, 60} days → 36 cells (L = 60, R-H). Per cell:

| # | Component | Cell statistic | Direction | Cell available when |
|---|---|---|---|---|
| C1 | Opportunity frequency | events per eligible year at θ | higher | always |
| C2 | Recovery success incl. failures | hits ÷ (hits + fails) | higher | hits + fails ≥ 5 |
| C3 | Productivity | Σ net $ ÷ Σ occupied days of the non-overlapping stream | higher | ≥ 3 complete trades and ≥ 30 occupied days |
| C4 | Downside-tail resilience | P10 of path MAE over complete events | higher (less negative) | ≥ 5 complete events |
| C5 | Cross-fold consistency | worst fold's mean event-level net return (fold-local) | higher | ≥ 2 folds with ≥ 3 fold-complete events |

- Symbol value of a component = the median of its available cell values; it is **unavailable** when fewer than 18 of the
  36 cells are available (never imputed optimistically).
- **Percentile:** over all analyzed symbols with the value available, average ranks (ties share the mean rank) mapped to
  `(rank − 1)/(n − 1)` (best = 1, worst = 0; a single available symbol gets 1). An unavailable component scores 0
  (pessimistic, flagged).
- **Score = mean of the five percentiles.** Ties: higher C3 value, then more baseline episodes, then ticker alphabetical.
  The full numbered ranking covers every analyzed symbol (liquidity never enters the score); liquidity, quality and
  confidence labels are separate columns and tables.
- **Quantiles:** linear interpolation between order statistics (`q = (n−1)p`), as `src/vg-d1-growth-joint/fitness.ts`.
- **Sensitivities (reported, never used to re-rank):** leave-one-component-out (5), L = 20, L = 120, HYS rearm,
  leave-2020-out, available-only averaging. Rank range across these variants = **instability**.
- **Alternative rankings:** frequency (C1); recovery probability (C2); recovery speed (median over central cells of the
  conditional median hit days, lower better; unavailable when fewer than 18 cells have a hit); productivity (C3); downside/temporal stability (mean of C4 and C5
  percentiles).
- **Confidence:** HIGH = ≥ 20 baseline episodes, all five components available, QOK; MEDIUM = 10–19 baseline episodes or
  one component unavailable or QREVIEW; LOW = < 10 baseline episodes, ≥ 2 components unavailable, or QBLOCK.
- **Profile (descriptive):** frequency (C1) vs speed (conditional median hit days) against the analyzed medians: "frequent
  & fast" (recurring recovery), "frequent & slow", "infrequent & fast", "infrequent & slow" (trend/long-hold).
- **Preliminary candidate list for SD02/SD03 review (not an approved universe):** liquidity CLEAR PASS, confidence ≠ LOW,
  not QBLOCK, score > the median score of all analyzed symbols, ordered by score; the first 20 are "proposed for review",
  the rest "reserve". REVIEW-liquidity names with score > median are listed separately. Nothing is padded to reach a size.
- Representative cells for tables: R1 = (5 %, 5 %, 30 d), R2 = (10 %, 5 %, 30 d), R3 = (15 %, 7.5 %, 60 d).

## 9. Reports, charts and machine-readable outputs

`SUMMARY.md`, `REPORT.md`, `RANKINGS.md` (complete numbered list, self-contained), `VERIFY.md`, `NEXT.md`,
`RUN_COMMANDS.md`, `AMENDMENTS.md`, `results/` (inventory, data quality, door log, full grids, compact event records with
IDs, streams for the central grid, folds, annual, complementarity, liquidity, scores, sensitivities, pool counts),
`charts/` (SVG with captions: normalized price small multiples on a common log scale from 100 at 2016-01-04, an overlay of
leading candidates plus incumbents, deterministic representative episodes, recovery-probability heatmaps with counts and
censoring, frequency and productivity charts, the pairwise overlap matrix; a chart index in REPORT). **Departure from
standard §7.7 (no visuals), authorized by the brief §5 item 4**, recorded in the adoption manifest.

Deterministic episode examples per charted symbol: (a) the R1 hit with the median hit_days (ties: earliest), (b) the R1
complete event with the worst path MAE, (c) the first 10 % event triggered in 2020, (d) the first 10 % event triggered
in 2022 (omitted when absent). Charted symbols: the top 10 by score and the six reference symbols.

Presentation-only tools (`report.py`, `charts.py`, `final_checks.py`, `bundle.sh`) are written after the freeze; they read
the frozen outputs and never change a metric, a label, a rank or a rule (recorded in `AMENDMENTS.md` as presentation, not
methodology).

## 10. Computational planning (no pool is allocated or simulated)

Pools for n candidates `Σ_{k=2}^{min(5,n)} C(n, k)`; frozen-phenotype combinations with m per security
`Σ C(n, k) m^k`; verified by independent enumeration for n ≤ 10 in tests. Scenario budgets use A03/A04C/A04D measured
anchors (planning only; no GPU run, no benchmark, no manifest generation).

## 11. Tests, determinism, budget, storage

- Synthetic tests (`tools/multi-security-d1-pool/sd01/test_sd01.py`, `tests/doors.test.ts`): threshold equality, nested
  triggers and episode IDs, repeated recovery/rearm (R-H vs HYS), non-overlap, failed recovery, gaps/holidays, right
  censoring, split adjustment, missing sessions, interest/cost arithmetic, liquidity labels, ranking ties, a future-data
  mutation test, the bounded door reader (poisoned bytes after the pin never read; hash refusal), combination counts by
  enumeration. A real-data prefix-causality check (events and complete outcomes on a truncated session prefix equal those
  of the full window) on five symbols.
- Determinism: the analysis and report generation rerun on a representative set must reproduce byte-identical outputs.
- **Budget:** zero official GPU evaluations, zero D1/pool backtests; CPU ≤ 8 elapsed hours of numerical discovery work
  including reruns; a pilot (the first three analyzable symbols alphabetically: AGG, DBC, DE) measures time before the
  full run. Storage: storage-helper plan before extraction (peak estimate), monitor between stages; 100 GiB reserve.
- Data access: only the 67 door files and the lineage prefixes; every opening logged; latest authorized session per source
  recorded; any unexpected access is logged in `results/data-access-disclosures.jsonl` and stops the run.

## 12. Stop rule

Stop after the SD01 handoff (reports, commit and push of the study branch, verified ZIP). No SD02, SD03, standalone
optimization, pooled screening or A05.
