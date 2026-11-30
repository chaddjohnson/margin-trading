# Protocol — QQQ multi-hour trading research, Priorities 1 and 2 (data, infrastructure and descriptive feasibility)

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (written and committed before any QQQ
market-outcome measurement). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only).

## 0. Standard adoption (optimization standard read and adopted)

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` version `5.0.0`, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (the registry's `current`; the brief's last supplied version 2.0.0 is superseded) |
| Read / adopted (UTC, from `date -u`) | read in full from `2026-11-30T09:03:42Z`; adopted at the time recorded in `STANDARD_ADOPTION.json` `adoptedAt` |
| Adoption manifest | `research/qqq-multi-hour-feasibility/STANDARD_ADOPTION.json` (checked by `npm run research-preflight -- --study research/qqq-multi-hour-feasibility`; enforced in code by every runner, `src/qqq-multi-hour-feasibility/guard.ts`) |
| Scope | `diagnostic` (development-only descriptive feasibility and infrastructure; see AD1) |
| Brief | `research/qqq-multi-hour-feasibility/brief/BRIEF.md`, sha256 `c213fb898aa867ec6c528bc21ca75600870409edcff9020c322ee2a2f2a80df4` (verbatim copy of the user's upload) |
| Branch / base commit | `research/qqq-multi-hour-feasibility` from `main` at `ef0014bcb7308435e6e3a730dff18c290e193def` |
| Evaluation backend (standard §9) | **non-official**: `{ policy: "non-official-cpu", purpose: "diagnostic" }`. No official evaluation exists in this study (nothing is searched, scored for selection, promoted or qualified). The GPU work of §12 is a **non-official benchmark/parity adapter** (purposes `benchmark` / `parity-test`) outside `src/gpu-backend/` and outside the official gate; it is never optimization evidence. The accepted official evaluator (`config/gpu-backend/acceptance.json`, record `9ebb33ce…`, binary `research/gpu-phase9/build/gb9`, device `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`) is inventoried and re-verified, never modified. |
| Reference method (standard §4.8) | none |

### Adaptations and departures

| ID | Standard § | Kind | What and why | User agreement |
|---|---|---|---|---|
| AD1 | §0.1, §7.2 | adaptation | Scope `diagnostic` for a development-only descriptive study that opens no validation data and has no frozen selection. §0.1 describes `diagnostic` for bounded diagnostics of frozen selections; it is the standard's only non-search scope with an adoption path, and the brief (§0.1) directs "the repository's appropriate scope for development-only diagnostics and infrastructure work … use its supported diagnostic path". The diagnostic rules that apply (§1, §2.1, §5.6–§5.7, §6, §7, §9.8) are followed; those that presuppose candidates or a search are mapped as not applicable in `STANDARD_COMPLIANCE_MAP.md`, never waived silently. | — (adaptation) |
| AD2 | §1.3 | adaptation | The study pins R1 and declares the R1 validation window 2025-01-01 → 2026-10-30 with its common complete endpoint verified **from metadata only** (timestamps); the window is never opened for market analysis (brief §2.1). `dataPins` records QQQ's byte prefix through 2026-10-30. | — |
| AD3 | §6.3, §6.5 | adaptation | As a diagnostic, the study reports observed resource use (§6.3 last line) rather than running an optimization-pilot tuning benchmark for the analytics; the brief's GPU/CPU throughput benchmark (§12.3) is run as Priority 1C content, not as a worker-count selection for a search. | — |
| AD4 | §9.3, §9.11 | adaptation | GPU timing and parity runs use an isolated, non-official CUDA adapter (§12) instead of the official gate: the official evaluator cannot express the multi-hour minute semantics (FEATURE_MATRIX: trading-session hold refused, Growth intraday resolution refused), and §9.8 permits non-official GPU tools. No result of the adapter is optimization evidence, and no file of the evaluation manifest or enforcement group is changed (the acceptance stays VERIFIED). | — |

There is **no departure** from an [M] rule.

## 1. Question, objective and outcomes

- **Program question (brief):** can a long-only strategy designed to capture multi-hour momentum or dip-recovery movements
  in QQQ generate enough gross edge to overcome realistic execution costs and deliver substantial, chronologically
  persistent net profit with acceptable drawdown?
- **This study's question:** on 2016–2024 development data, how much causally observable, economically meaningful QQQ
  movement exists at 1–4 regular-session trading hours (and, separately, 6–8 hours and overnight) after fixed
  momentum and dip-recovery observations, relative to matched unconditional baselines and after modeled friction; how
  liquid is QQQ for a $100,000 order; and what CPU/GPU infrastructure can support a later search?
- **Objective:** descriptive measurement only. No objective is optimized; `objective.prioritizes = not-applicable`.
- **Primary-selection rule, roles, Pareto set:** none (no candidate exists; no phenotype, cell or architecture is
  selected, ranked or nominated).
- **Valid outcomes:** for each family (momentum, dip recovery) one qualitative verdict — *sufficient evidence to justify
  further research*, *tentative / execution- or data-dependent*, or *insufficient evidence for the tested horizon and
  observations* (rubric §9) — and the data, execution and GPU-readiness findings. A negative or inconclusive result is
  a result.
- **Risk reference:** the program's later ceiling is a maximum minute-marked drawdown ≤ $35,000 on one fixed $100,000
  principal (35% of that fixed budget, not of peak equity; standard §2.1). This study runs **no funded replay**: no
  event's MAE or forward-return sample is presented as compliance with that portfolio-level limit.

## 2. Prior knowledge and provenance

- **Prior QQQ exposure in this repository (disclosed):** QQQ daily histories were examined by
  `research/multi-asset-optimizer/` (Stooq daily 1999-03-10 → 2026-09-08; walk-forward folds and a one-time holdout
  2024-01-02 → 2026-09-08 of a daily dip strategy) and `research/risk-management/` (legacy daily files through
  2026-10-07); `src/optimizer/goldenMaster.ts` names a 1999–2015 file. No minute-level QQQ multi-hour study exists. The R1
  validation window is therefore **previously examined history, not an untouched holdout** (standard §1.6); it is
  additionally broadly known market history (2025–2026 index moves are public knowledge of the analyst and the user).
- **Prior intraday evidence (context only, never a QQQ control):** `research/intraday-d1-vgt/` (main, `4fe5eff4`) and
  `research/intraday-dip-recovery-vgt/` (remote branch only, `97f66ae3`), verified and summarized in
  `PRIOR_EVIDENCE_AND_INFRA_AUDIT.md`. Their numbers are quoted as historical VGT context; nothing is reselected.
- **Incumbents:** none (no candidate competes).
- **Design provenance:** the diagnostic grid below is the brief's §5.1 proposal (horizons, lookbacks, bins, barriers)
  made exact; the few added settings (refractory 30 min, stabilization 15 min, re-arm at half depth, rebound 0.25/0.5 %,
  pullback precondition +0.5 %, X window 390 min, tolerance 5 min, warm-up 21 sessions, volatility bins) were fixed from
  conventions and the synthetic pilot's code checks, **before any QQQ outcome was computed**. The pre-freeze work that
  touched QQQ was data ingestion, integrity/coverage audit, corporate actions and distribution sizes (DATA_AUDIT), and a
  1-second quote-access probe; none computed a forward return or event outcome.

## 3. Data, doors and windows

- **Research date range:** R1 of `config/research/date-ranges.json` (development 2016-01-04 → 2024-12-31; validation
  2025-01-01 → 2026-10-30). Fixed now; newer data never move them (§1.12).
- **Source:** Alpaca Market Data v2 `/v2/stocks/QQQ/bars`, **SIP** feed, 1Min, `adjustment=raw`, via the repository
  workflow `scripts/download.sh QQQ 2016-01-04 2026-10-30` with the existing `.env` credentials, then
  `npm run datasets -- import QQQ` and `verify QQQ` (VERIFIED). Sessions after 2026-10-30 were deliberately not
  requested.
- **Canonical file and pin:** `data/QQQ/data.csv` — 2,101,836 rows, 119,166,356 bytes, sha256
  `54824d9cb39d21fe3239ce6dd02704188934ba570ee11875f568010fd63ba630` (= `npm run datasets -- prefix QQQ --through
  2026-10-30`, the whole file); first row 2016-01-04T09:00:00Z, last 2026-10-30T23:59:00Z. No vintage entry is added to
  `config/market-data/vintages.json` (a new symbol import, not an append; shared config untouched).
- **Common complete endpoint:** 2026-10-30, verified complete from timestamps only (459 of 459 validation sessions, 0
  missing regular minutes, close-minute bar present on every session; `results/data/data-audit.json`).
- **Doors** (`data/DOOR_PINS.json`; physical byte-prefix copies under the git-ignored `cache/doors/`, 0444, verified by
  size, sha256 and last-row time before every parse, every opening logged in `results/doors.jsonl`):

  | Door | Last session | Bytes | Rows | sha256 |
  |---|---|---:|---:|---|
  | D19 | 2019-12-31 | 36,392,143 | 640,633 | `9f84acc68cb5092890d8b3fe9a72bbbd97304f31268e2baad2fef96914373dfc` |
  | D21 | 2021-12-31 | 59,607,715 | 1,050,928 | `ea59563d6d8e022ff3317f71c584a82307e3abb4e3a51349bf0fdf8a61f7ada4` |
  | D23 | 2023-12-29 | 83,637,040 | 1,474,741 | `2b308b7fdcdad0a7e6d84adc2c95721fc6471590ed4d83784a4d2fcff7f3c863` |
  | D24 | 2024-12-31 | 95,553,992 | 1,685,349 | `dc183c211dca29ede4bf238e8b1f16698ffb73f59e4e2365b0064e33fc38d27a` |

  **Every market-behavior, liquidity and benchmark runner opens D24 (or a shorter door) only**; there is no FULL door.
  D19/D21/D23 exist for later earlier-cutoff work and for this study's causal-access gate (§12 E3); their existence
  authorizes no search or fold procedure.
- **Validation access policy:** the validation window is closed to market analysis. The only reads of canonical rows
  after the D24 prefix are metadata checks that parse the timestamp field only (counts of rows, sessions and minutes).
  No price, volume or return of 2025–2026 is printed or analyzed; no quote of 2025–2026 is requested.
- **Regular session and closing print:** the canonical grouping (`src/lib/session.ts groupMarketSessions`): bars of
  09:30–15:59 New York (12:59 on the 18 development early closes) and the **open of the scheduled close minute's bar**
  (16:00 / 13:00) as the closing-print proxy; extended-hours rows never enter any measure or execution.
- **Corporate actions:** no split, unit split, stock dividend, merger or name change 2016-01-01 → 2026-10-30 (Alpaca
  corporate actions, `data/corporate-actions/price-basis.jsonl`; no split-sized overnight move in development; the central
  ledger `config/market-events/splits.json` lists no QQQ event — a QQQ event appearing there fails the doors closed).
  37 development cash distributions (36 quarterly + one special 2023-12-27; one provider duplicate removed), median 0.18 %
  of the prior close. **Price-only convention:** raw prices are never dividend-adjusted; an observation held over an
  ex-date night carries the ex-date opening drop, which is labelled (§6) and never mistaken for a tradable dip.

## 4. Controls and comparison arms

- **Unconditional clock baseline (B0):** completed-minute anchors k = 15, 30, …, N − 15 of every analysis session.
- **Matched baseline for every observation:** the mean gross forward return of ALL every-minute unconditional anchors
  (k = 1 … N − 1) of the analysis sessions in the same cell (exit, same/cross-session mode, calendar year, trailing
  20-session volatility bin, 30-minute bucket of the anchor minute); fallback when the cell has < 30 anchors: pooled over
  years, then over volatility bins (fallback counts reported). **Uplift** = observation gross return − its matched mean;
  the matched baseline is the same population for every family and is never chosen for looking bad.
- No incumbents, no method arms, no convention-change arms (§3.1–§3.5 not applicable).

## 5. Engine and conventions

- **Engine:** `src/qqq-multi-hour-feasibility/` (frozen files listed in `guard.ts frozenEngineFiles`; their digest is in
  the freeze). Synthetic-fixture tests `src/qqq-multi-hour-feasibility/tests/engine.test.ts`.
- **Trading clock:** scheduled regular-session minutes; session s has N = 390 (210 on an early close) minutes k = 0 … N − 1;
  overnight takes zero trading minutes. Elapsed wall-clock time is reported beside it.
- **Anchor (s, k):** the end of the k-th completed minute (0 < k < N): information through bar k − 1 only. An event
  recognized at the close of minute t has anchor k = t + 1.
- **Entry proxy:** the open of the first present bar j ∈ [k, k + 5] in the session (the first observed trade after the
  anchor); none → censored "no entry". Never the bar's best price.
- **Time exit after h trading minutes:** advance h scheduled minutes from (s, k) (crossing sessions on the clock). At the
  point (s2, k2): k2 = N → the closing print; else the open of the first present bar j ∈ [k2, k2 + 5]; none and the
  window reaches the close → the closing print; else censored "no exit"; beyond the door → censored "end of door". Actual
  delays are recorded; nothing is interpolated or manufactured.
- **Reference exits (predeclared, overnight):** the next session's opening trade (first bar within 5 minutes of its open)
  and its closing print.
- **Modes:** an observation is *same-session* when k + h ≤ N (the whole horizon in the entry session; exits exactly at the
  close use the closing print), else *cross-session*; reference exits are *overnight*. They are always reported
  separately. The **primary panel** is same-session at h ∈ {60, 120, 180, 240}; 15/30 are controls; 360/480 extended (480
  is always cross-session).
- **Path, extremes and barriers:** per present bar its open, then its range; after a session's last bar its closing print.
  MFE/MAE = path max/min (the exit print included) ÷ entry − 1 — descriptive potential and adverse excursion, **never
  attainable profit**. Symmetric barriers ±{0.25, 0.5, 1, 2} %: a crossing at an open or print resolves at that price
  ("first passage at a gap" when it is a later session's first open or the first open after missing minutes); a bar whose
  range touches both levels without an open decision is **ambiguous**: reported separately, conservative (adverse first)
  and optimistic (favourable first) bounds, never assumed favourable. A *penetration* variant requires the high ≥ target +
  $0.01 (a touch of the high is not proof that a resting limit order fills). Time to the first favourable touch in trading
  minutes.
- **Economics (descriptive per observation, one $100,000 notional, fractional shares):** net return = (X ÷ E)(1 − c) −
  (1 + c) − ρ·n ÷ 365 with per-side friction c ∈ {0 (idealized), 2, **5 (base)**, 10, 20} bps and simple annual financing
  ρ = **11 %** (14 % sensitivity) on the principal over n calendar nights between the entry and exit sessions (0 for a
  same-session round trip; D1's `interestOn` convention: interest from the entry session's date to the exit session's).
  Friction scenarios are not commissions and not realized costs. "MFE covers friction": MFE ≥ (1 + c + ρn/365)/(1 − c) − 1.
  Broker settlement and debit timing are not modeled (a same-day round trip is assumed to carry no interest).
- **Overlapping observations are not trades:** cohort means describe overlapping observations; they are never summed,
  annualized or presented as portfolio P&L or drawdown. A chronological non-overlap subset (keep an observation only if
  its entry is at or after the previous kept observation's exit, per type, exit and mode) is reported as a one-slot
  *sensitivity*, still not a funded replay.

## 6. The fixed diagnostic panel (every cell published, including empty ones)

Specification as code: `src/qqq-multi-hour-feasibility/spec.ts` (`SPEC`, version 1.0.0; its sha256 is in the freeze).

- **Analysis sessions:** development sessions from index 21 (2016-02-03) onward; the first 21 sessions are warm-up for the
  causal session states. Exits may reach any session in D24.
- **Exits:** h ∈ {15, 30, 60, 120, 180, 240, 360, 480} trading minutes; nextOpen; nextClose.
- **Session states (causal, from strictly earlier sessions):** σ20 = annualized (√252) standard deviation of the 20
  previous close-to-close log returns, bins < 15 %, 15–25 %, 25–40 %, ≥ 40 %; trend20 = close(s − 1) ÷ close(s − 21) − 1
  (up ≥ 0 / down). Intraday state at the anchor: last observed price vs the session's opening trade (at-or-above / below).
- **Time of day (anchor minute k):** opening k < 60 (09:30–10:29), midday 60 ≤ k < 270 (10:30–13:59), late k ≥ 270.
- **Magnitude bins (fractions):** [0, 0.25 %), [0.25, 0.5 %), [0.5, 1 %), [1, 2 %), [2 %, ∞) on |R|, lower edge inclusive;
  sign separate (negative bins (−hi, −lo], the first (−0.25 %, 0); R = 0 is "up").
- **B0 baseline:** clock anchors (§4).
- **M1 trailing-return bins (momentum and its negative-return comparison):** at every B0 anchor with k ≥ L, R = (last
  observed close at minute k − 1) ÷ (last observed close at minute k − 1 − L, or the session's opening trade when
  k − 1 − L < 0) − 1, L ∈ {15, 30, 60, 120} same-session; 10 signed bins → 40 cells.
- **M2 breakouts:** W ∈ {30, 60, 120}: at a completed minute t ≥ W, the close > the max high of the present bars t − W …
  t − 1 of the session (the current bar's high excluded); an event only when the previous evaluable bar was not above
  (edge) and ≥ 30 minutes after the previous event of that W (refractory). **ORB:** the opening range = bars 0 … 29; the
  first completed close above its high at t ≥ 30, once per session. Each event is its own episode.
- **Dip machine (D and M3):** reference high RH; DD = 1 − close ÷ RH at completed closes. An episode ARMS at the first
  close with DD ≥ d while re-armable (re-armable again only after a close with DD < d/2). While open: Lmin = lowest low
  since arming (arming bar included); **stabilization** fires once when 15 completed minutes have passed since Lmin's
  bar without a lower low and DD ≥ d/2 then (else cancelled for that episode); **rebound confirmation** r ∈ {0.25, 0.5} %
  fires once per r at the first close ≥ Lmin × (1 + r) after the arming minute. A new arming replaces the open episode.
  - **D.S (primary dip reference):** RH = the session's running high (completed bars), arming only at t ≥ 15, episodes
    close at the session end; d ∈ {0.25, 0.5, 1, 2} %.
  - **D.X (cross-session comparison, labelled):** RH = the max high of the present bars of the previous 390 scheduled
    minutes on the global clock (crossing into the previous session, current bar included); confirmations within 390
    trading minutes of arming; d ∈ {0.25, 0.5, 1, 2} %.
  - **M3 pullback within an observable uptrend:** the D.S machine with depth p ∈ {0.25, 0.5} % and the precondition at
    arming: session high ≥ opening trade × 1.005 and close ≥ opening trade; events: arming (unconfirmed pullback) and
    rebound confirmations r ∈ {0.25, 0.5} %.
  Types: D.S/D.X × d × {entry, stab, reb25, reb50} = 32; M3 = 6; M2 = 4; M1 = 40 bins; B0 = 1. Overlapping types are
  never added: exact-anchor coincidences and same-session co-occurrence between types are reported
  (`results/market/overlaps.csv`).
- **Strata of every cell:** all; excluding 2020; each year 2016–2024; time of day; σ20 bin; trend20; intraday state;
  noncausal hindsight periods (description only, never an input): q4-2018-selloff 2018-10-01 → 2018-12-24, covid-crash
  2020-02-20 → 2020-03-23, covid-recovery 2020-03-24 → 2020-12-31, decline-2022 2022-01-03 → 2022-12-30, other.
- **Statistics per cell:** n (= unique entry times), sessions, weeks, episodes; gross mean, median, p10/p25/p75/p90,
  positive share; mean net at 0/2/5/10/20 bps (11 %), mean net 5 bps at 14 % (cross/overnight); median net 5 bps;
  positive shares net 2/5/10 bps; MFE median/p90, MAE median/p10; MFE-covers-friction shares; matched-baseline mean and
  uplift; non-overlap subset n, means and positive share; median elapsed wall minutes; delays; censoring. Barrier table:
  touches (favourable, adverse, penetration), first passage favourable / adverse / ambiguous / neither, conservative and
  optimistic shares, first passage at a gap, median minutes to the favourable touch (strata all and ex2020).
- **Ledger:** every event row (type, date, signal minute, episode, attributes, delays, entry price and the gross return of
  every exit) in `cache/market/event-ledger.csv.gz` (git-ignored; sha256 and row count in `results/market/market.stage.json`).

## 7. Search, budget and stopping

Not applicable: nothing is searched, ranked or selected; the panel is fixed and complete. No profit-driven grid extension
or post-hoc narrowing; no cell is called a winner.

## 8. Uncertainty instrument (no robustness neighbourhoods)

- **Cluster bootstrap:** resampling the ISO weeks of the analysis sessions (their count is recorded in the market stage
  record) with replacement, B = 2,000, one seeded
  multiplicity matrix (seed = first 4 bytes of sha256(`qqq-multi-hour-feasibility|bootstrap|v1`)) shared by every cell
  (common random numbers); each statistic is a ratio of week-weighted sums; 95 % percentile intervals for the mean gross
  return, the mean net (5 bps), the positive share (net 5 bps) and the mean uplift.
- **Where:** strata all, excluding 2020, and each year. Other strata: point estimates only.
- **Sparse cells:** no interval when the cell has < 20 distinct weeks or n < 30 ("insufficient evidence").
- **Multiple comparisons:** the panel has thousands of cells; at 95 % roughly 1 in 20 null cells excludes zero by chance
  even before dependence. No p-values, no significance thresholds, no pruning; intervals are descriptive. Minute rows,
  overlapping horizons and nested types are not independent evidence; evidence strength is stated in sessions, weeks and
  episodes.

## 9. Gates and the qualitative verdict rubric

No qualification gates (no candidates). The decision checkpoint is qualitative and per family (momentum = M1 positive
bins, M2, M3; dip recovery = D.S primary, D.X comparison), judged on the primary panel (same-session, h 60–240) with the
extended/overnight results reported separately:

- **Sufficient evidence to justify further research:** for at least one family-typical setup class (not a single cell),
  the conditional uplift over the matched baseline is positive with week-clustered intervals excluding zero at the base
  cost, the 5 bps net mean is positive, and the sign holds in most development years and excluding 2020, with adequate
  independent days/weeks.
- **Tentative / execution- or data-dependent:** positive gross uplift or net results that depend on ≤ 2 bps friction,
  optimistic fills, a few years or a crisis period, or intervals that include zero.
- **Insufficient evidence for the tested horizon and observations:** no consistent positive uplift, net means ≤ 0 at the
  base cost, or results explained by unconditional drift.

The rubric is a reasoned reading aid, not a numeric gate: it attaches to no strategy, selects no cell and is never a
search input. The report quotes the evidence behind each verdict.

## 10. Chronological procedure tests

Not applicable (no selection procedure). Annual (2016–2024), excluding-2020 and period strata replace them as descriptive
concentration checks. The D19/D21/D23 doors exist for Priority 6-style earlier-cutoff repeats of a future search, which
must be designed and frozen in that later study.

## 11. Validation plan

None. The validation window stays closed to market analysis; no new setup is evaluated on 2025–2026.

## 12. Engineering gates (each recorded under `results/engineering/` or `results/gpu/`)

- **E1 tests:** `node --no-maglev --experimental-transform-types --test src/qqq-multi-hour-feasibility/tests/*.test.ts`
  (synthetic fixtures: clock exits, missing minutes, the closing print, cross-session advance and nights, ambiguous bars,
  gaps, penetration, the event detectors, the bootstrap).
- **E2 doors:** `tools/qqq-multi-hour-feasibility/doors.ts --verify` (each door recomputed as a canonical prefix; copies
  verified before parsing).
- **E3 causal access:** the event signals detected on D23 equal those detected on D24 through 2023-12-29 (type, session,
  minute, attributes), and the fixed-exit returns of every-minute anchors whose exits lie inside D23 are identical
  (equality counts only).
- **E4 runner guards:** a runner without a non-official purpose, without `--no-maglev`, with a failing preflight, without
  the committed freeze, or with a changed frozen file refuses to start (tested).
- **GPU readiness (Priority 1C, non-official):**
  1. Inventory of the accepted evaluator and the CPU engines (reuse map, known gaps for minute state, active stops,
     sparse bars, trading clocks, stop/target ordering, financing, same-bar ambiguity, marks).
  2. **Analytics benchmark:** the Priority 2 runs' measured wall time, CPU time, RSS and slice memory per step.
  3. **Fixed stateful workload (FSW)** — a minimal single-slot long-only minute simulator resembling later use, implemented
     twice: a TypeScript CPU reference and an isolated CUDA kernel (one thread per configuration; binary64; `--fmad=false
     -prec-div=true -prec-sqrt=true -Xcompiler -ffp-contract=off`; the user-space CUDA 13.2 toolkit). Semantics:
     entries dip-rebound (session running high, arm at DD ≥ d at t ≥ 15, re-arm after DD < d/2, signal at close ≥ Lmin ×
     (1 + r)) or breakout (W ∈ {30, 60, 120}, edge + 30-minute refractory), each signal ignored while a lot is held, entry
     at the next present bar's open in the session (none → no trade); exits at a later bar's open: stop gap (open ≤ stop) →
     target gap (open ≥ target, when enabled) → time (≥ H trading minutes since the entry bar); intrabar: stop (low ≤ E(1 −
     S)) before target (high ≥ E(1 + T)) — the conservative same-bar order; a flat-at-close variant exits at the closing
     print, a carry variant holds overnight (financing 11 % on calendar nights, gaps at the next open); one $100,000 slot,
     per-side cost c, marked net and a strict maximum minute-marked drawdown (every present minute close while held and
     every session close). Configurations are seeded uniform draws from fixed ranges (d 0.25–3 %, r 0.1–1 %, T off or
     0.2–3 %, S 0.2–3 %, H 15–480 min, carry yes/no, c 0–20 bps); **no P&L, ranking or configuration is reported** — only
     parity, counts, hashes and throughput.
  4. **Parity (zero tolerance):** every record field and every trade (entry/exit minute, prices, reason) bit-identical
     between CPU and GPU on ≥ 4,096 real-door configurations and on adversarial synthetic fixtures (threshold-exact
     prices, a missing entry minute, a gap through a stop, entry near the close, overnight financing over a weekend, a
     synthetic 2:1 split applied by the door before both engines, stop and target in the same bar, carry across a year
     boundary). A difference is a defect and blocks any "usable" claim.
  5. **Throughput:** CPU single-thread and worker-thread pools (1, 4, 8, 12, 15 workers); GPU batches 256 … 65,536;
     warm-up and ≥ 3 repeats; kernel-only and end-to-end (file write, process start, device init, transfers, kernel,
     decode); VRAM, GPU utilization, RSS. No speedup is assumed.
  6. **Recovery:** a killed GPU process and a killed CPU worker fail the batch cleanly (no hang, no partial result).

## 13. Resources and recoverability

- **Containment:** every study process runs as a transient systemd user service in the parent slice `qqqmh.slice` with
  **MemoryHigh=44G, MemoryMax=48G, MemorySwapMax=0** on the slice (aggregate for all study processes; Claude, tmux and host
  services outside); the absolute Node path; `KillMode=mixed`. Limits are ceilings, never targets.
- **Dispatch guard:** a runner refuses to start a stage when its slice's `memory.current` exceeds 40 GiB.
- **Execution settings:** analytics single-threaded (one process); FSW CPU pools bounded (≤ 15 worker threads, bounded
  queues); GPU batches ≤ 65,536 configurations with a VRAM budget of 8 GiB (refuse when free VRAM < need + 3 GiB); a
  per-batch timeout of 600 s (the process is killed, the batch fails). No automatic restart loops.
- **Checkpoint and resume:** each analysis stage writes its outputs atomically, then a stage record bound to the freeze
  (protocol, spec, engine digest, door pin) with output hashes; a rerun skips a stage whose record matches and replays an
  incomplete stage deterministically from its start. Interruption test: SIGKILL of the analysis unit mid-stage, then a
  rerun; the outputs must equal an uninterrupted run's byte for byte.
- **Other user jobs:** none may be stopped or disturbed; contention is reported.

## 14. Integrity

- **Freeze record** `results/protocol-freeze.json`: sha256 of this protocol, `AMENDMENTS.md`, the brief,
  `STANDARD_ADOPTION.json`, `spec.ts`, the door pins; the frozen engine files and their digest; `HEAD`. Committed before any
  outcome-bearing stage; every runner verifies it (`guard.ts`).
- **Sealed records:** after each stage its result files are made read-only (0444) and appended to `results/seals.jsonl`
  (`tools/qqq-multi-hour-feasibility/seal.ts`).
- **Checkpoint:** `RESEARCH_RECOVERY.md` (docs/claude/context-recovery.md).

## 15. Reporting commitments

- **Format (standard §7.7):** written analysis, Markdown tables, CSV/JSON/JSONL only — no charts, plots, images,
  dashboards, HTML reports or PDFs.
- **Deliverables:** `PRIOR_EVIDENCE_AND_INFRA_AUDIT.md`, `DATA_AUDIT.md`, `EXECUTION_FEASIBILITY.md`, `GPU_READINESS.md`,
  `MARKET_BEHAVIOR.md`, `REPORT.md`, `RUN_COMMANDS.md`, `RESEARCH_RECOVERY.md`, `STANDARD_COMPLIANCE_MAP.md`, the
  machine-readable evidence under `results/`.
- **Evidence category (standard §0.3, §1.16):** every figure is *formal historical research — development-only
  descriptive diagnostic*; nothing is manual post-validation, prospective or live evidence.
- **Always stated:** overlapping observations are not trades; MFE is not attainable profit; target-hit frequency is not a
  win rate; costs are scenarios; quote size is not executable depth; a price stop does not cap a loss (gaps); historical
  compliance is not a guarantee; previously examined history; multiple-comparison risk; every null, negative and empty
  cell; hindsight period labels are noncausal.
- **Stop:** the study ends after Priority 2. No Priority 3, no tuning, no validation opening, no deployment.

## Appendix A. Execution-feasibility measurements (Priority 1B)

- **Minute dollar volume** (proxy: close × volume of regular minutes; the closing-auction bar excluded): median, p10, p25,
  p75, p90 by year, by minute bucket (first minute, 30-minute buckets, last minute), by σ20 bin, full vs early-close
  sessions; session totals; coverage (present ÷ scheduled minutes).
- **$100,000 order participation** at every anchor k = 1 … N − 1 (entering in bar k): order ÷ the same minute's dollar
  volume (**ex post**); order ÷ the average minute dollar volume of the preceding 5 and 30 minutes of the session
  (**causal**, known at the decision); order ÷ the total of bars k … k + 4 (**ex post, a descriptive execution-window
  proxy, not information available at order placement**). Shares above 5 %, 10 %, 25 %; ratio quantiles; the notional
  implied by 5 % and 10 % participation of the trailing-5 average minute. These are diagnostics, not guarantees or gates.
- **Ranges and spread proxies:** minute high–low range in bps (not a spread); Roll's estimator 2√(−cov(Δp_t, Δp_{t−1})) on
  1-minute close changes per session (and per time-of-day part), non-estimable when the covariance ≥ 0 (share reported);
  it assumes a constant spread, uncorrelated efficient-price changes and equally likely bid/ask trades.
- **Quote/trade sample (development only, bounded, predeclared):** historical SIP quotes and trades are accessible with
  the existing credentials (`results/execution/quote-access-probe.json`). Sample: for each calendar quarter 2016Q1–2024Q4,
  2 development sessions drawn without replacement by mulberry32(seed of `qqq-multi-hour-feasibility|quote-sample|v1`) from
  the quarter's D24 sessions (72), plus 7 predeclared hindsight-selected stress sessions labelled as such (2018-02-05,
  2018-12-26, 2020-03-12, 2020-03-16, 2022-06-13, 2022-09-13, 2024-08-05). Windows (New York, half-open): 09:30:00–09:32:00,
  10:00–10:01, 11:30–11:31, 13:00–13:01, 14:30–14:31, 15:30–15:31, 15:58–16:00 (early close: the windows before 13:00 and
  12:58–13:00); quotes from 2 seconds before each window start (the prevailing quote). Definitions: a quote is *normal*
  when bid > 0, ask > 0 and ask > bid; *locked* ask = bid; *crossed* ask < bid (time shares reported, excluded from spread
  statistics); time-weighted quoted spread and half-spread in bps of the midpoint (each state lasts until the next quote
  or the window end); event-weighted median; share of time at a one-cent spread; displayed bid/ask sizes **as delivered by
  the feed** (their unit is determined from the data and stated; displayed size is not executable depth for a whole
  order); trades: effective spread 2|p − m| ÷ m against the last normal quote with a timestamp ≤ the trade's (millisecond
  ties counted as prior — disclosed), all trades and trades ≥ 100 shares without out-of-sequence/extended-hours/derivative
  conditions (`Z U T 4 W V 7`); the minute range of the same minutes for comparison. Raw records stay in the git-ignored
  cache (hashes recorded); only per-window statistics are published.
- **Fill types (discussion):** a passive target fill (touch ≠ fill; queue position unknown), a marketable exit (spread +
  impact), a protective stop-market (gaps produce losses beyond the stop) are distinguished; no claim that 2 bps per side
  is attainable or that QQQ is immune to slippage.
