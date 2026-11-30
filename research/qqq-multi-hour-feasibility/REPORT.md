# QQQ multi-hour trading research — Priorities 1 and 2: report and decision checkpoint

**Status: COMPLETE — stopped at the end of Priority 2 for user review.** No strategy was searched, tuned, selected or
deployed; no 2025–2026 market outcome was analyzed; nothing was merged. Evidence category of every figure: **formal
historical research — development-only descriptive diagnostic** (2016-01-04 → 2024-12-31, door D24). Governing documents:
`PROTOCOL.md` (frozen 2026-11-30T09:35:38Z, standard 5.0.0, scope `diagnostic`, no departure), `AMENDMENTS.md` (O1
operational, A1 lossless CSV re-encoding, A2 two report-only checks), `STANDARD_COMPLIANCE_MAP.md`.

## Executive summary

- **Data (P1A):** the QQQ development data are adequate — 2,264/2,264 sessions, 99.987 % of scheduled minutes present, no
  defects, no split; the future validation window is **2025-01-02 → 2026-10-30** (R1), verified complete from timestamps
  only. Physically bounded doors D19/D21/D23/D24 are pinned. (DATA_AUDIT.md)
- **Execution (P1B):** QQQ removes the VGT study's capacity problem in ordinary conditions — a $100,000 order is a median
  **0.5–0.7 %** of a regular minute's dollar volume (VGT study: 12–25 %), and a predeclared quote/trade sample shows median
  quoted and effective spreads of **0.57 and 0.50 bps**; stress opens reach tens of bps. (EXECUTION_FEASIBILITY.md)
- **GPU (P1C):** a minimal multi-hour minute simulator ran **bit-identically on CPU and GPU** (4,096/4,096 real-door
  records, 122,881/122,881 trades, 7/7 adversarial fixtures) and **≈ 12× faster on the RTX 5090** than on the best CPU pool;
  but the accepted official evaluator cannot express these semantics — an official multi-hour GPU evaluator still has to be
  built and accepted. (GPU_READINESS.md)
- **Market behavior (P2):** QQQ moves plenty over 1–4 hours (median 2-hour excursions ±23 bps), but **symmetrically**: the
  unconditional same-session drift is +0.4 to +1.6 bps, and **none of the tested momentum or dip-recovery observations
  shows a conditional edge** over a matched baseline (typical uplifts within ±5 bps, intervals including zero; deep
  cross-session dips continue *down*). After 5 bps per side the mean of every tested event cohort is negative (−3.5 to −33 bps,
  typically −8 to −15) — the only exceptions are the sparse rapid-decline bins below; at 2 bps still negative; at 0 bps ≈
  zero. The only positive pattern — a rebound after **rapid** 1–2 % declines within
  15–120 minutes — is sparse (50–61 sessions), about half from 2020, and at the chance rate of a large panel: **tentative**.
  (MARKET_BEHAVIOR.md)
- **Verdicts:** momentum — **insufficient evidence for the tested horizon and observations**; dip recovery — **insufficient
  evidence for the tested horizon and observations**, with the rapid-decline reversal labelled **tentative / data-dependent**.
  Practical economics: the problem is the missing gross edge, not friction or capacity.

## Answers to the checkpoint questions (brief §7)

### 1. Is QQQ's 2016–2024 data adequate, and what is the verified future validation endpoint? Which issues remain?

Yes. Alpaca SIP 1-minute raw bars via the repository workflow (`data/QQQ/data.csv`, 2,101,836 rows, sha256 `54824d9c…`;
attempt 1 failed with a connection reset and is preserved). Development: 2,264 of 2,264 NYSE sessions, 18/18 early closes,
879,605 of 879,720 scheduled minutes (115 missing), 0 OHLC inconsistencies, closing print on every session, no split or
price-basis event (central ledger and provider metadata), 37 distributions (price-only convention; ≈ 0.3 bps/night of
overnight understatement). **Validation endpoint: 2026-10-30** (R1's authorized end; 459/459 sessions, 0 missing minutes,
from timestamps only). Remaining issues: a QQQ-specific 46-minute source gap (2016-02-22) and a 9-minute gap (2016-02-02);
four March-2020 market-wide halts (legitimate no-trade minutes); the closing-print proxy; bars not ticks. The validation
window is previously examined history (QQQ daily history was used by an earlier repository study), not an untouched holdout.

### 2. How liquid is QQQ for $100,000 orders? Does that reduce the VGT capacity concern?

Median regular-minute dollar volume **$15.7 M** (2016 $3.7 M → 2022 $34 M). Order ÷ trailing-30-minute average minute
(causal): median **0.54 %**, > 10 % in **0.04 %** of anchors (0.32 % in 2016; ≈ 0 from 2018). With the VGT study's own
definition (÷ the median minute of the previous 30 minutes): QQQ median **0.70 %**, > 10 % in 0.34 % (2016 2.4 %), against
VGT's reported **25 %** (exploratory; 1,133 of 1,296 entries > 10 %) and **12 %** (primary). Quotes: median quoted spread
0.57 bps, effective 0.50 bps, displayed ask covering $100k ≈ 73 % of the time (31 % on stress days); stress-open spreads up
to 57 bps quoted / 24 bps effective. **Yes — the capacity concern is materially reduced.** The VGT comparison is with the
historical report (its own entries on VGT), **not a controlled comparison** (no VGT data were analyzed here).

### 3. Distribution of 1–4-hour moves — unconditional, momentum, dip recovery; are 6–8 h or overnight different?

| Same-session, 2 h (bps) | n | mean gross | uplift [95 % CI] | net 5 bps | gross > 0 |
|---|---:|---:|---:|---:|---:|
| Unconditional clock anchors (B0) | 40,153 | +0.8 | — | −9.2 | 54.6 % |
| Breakout above the previous 60-min high (BO60) | 4,706 | +0.9 | +0.1 [−1.4, +1.7] | −9.1 | 54.5 % |
| Opening-range breakout | 1,450 | +0.7 | −0.1 [−2.6, +2.5] | −9.3 | 54.8 % |
| Pullback 0.25 % in an uptrend, rebound-confirmed (M3) | 1,655 | −3.4 | −3.7 [−9.1, +1.3] | −13.4 | 52.8 % |
| Dip 0.5 % from the session high (D.S arming) | 2,384 | −1.2 | −2.0 [−5.6, +1.6] | −11.2 | 53.1 % |
| Dip 1 % from the session high, rebound +0.25 % | 888 | +0.4 | +0.1 [−5.7, +5.6] | −9.6 | 53.4 % |
| Dip 1 % from the trailing 390-min high (D.X arming) | 794 | −2.9 | −3.7 [−9.2, +2.0] | −12.9 | 52.0 % |

At 1–4 h the same picture holds for every one of the 42 event types and 40 trailing-return bins (MARKET_BEHAVIOR.md
T3–T6): moderate momentum ≈ 0 to +4 bps of uplift; sharp rallies reverse; dips (0.25–1 %) −5 to +3 bps; deep cross-session
dips −5 to −19 bps. **6–8 trading hours and overnight windows** have larger gross means (+5.6 to +9.8 bps) because they
include QQQ's general overnight drift, not because of any setup (event uplifts ≈ 0 or negative); after 5 bps per side and
financing they are −5 to −9 bps, and ≈ 0 at 2 bps. No historical cell is a winner.

### 4. How often do favourable moves exceed friction, and how large are adverse excursions? 2 vs 5 bps; fill assumptions

A favourable excursion of at least the 5-bps round trip occurs in 68–84 % of baseline observations (1–4 h) — and an adverse
one of the same size about as often (2-hour median MFE +23 bps, MAE −23 bps). Symmetric barriers at 2 h: ±0.25 % →
favourable first 38.5 %, adverse first 39.1 %; ±0.5 % → 19.1 % / 22.1 %; ±1 % → 4.7 % / 7.1 %. Event classes have higher
volatility, not better asymmetry (1 % dips, ±0.5 %: 37.8 % vs 44.0 %). **Cost dependence:** the sign does not depend on 2
vs 5 bps — at 2 bps the cohorts' means are still negative, at 0 bps they are ≈ 0 (median −1.0 bps across the 168
same-session event cells). **Fill dependence:** ambiguous same-bar barrier touches are ≤ 0.11 % of observations
(conservative and optimistic bounds coincide to 0.1 point); requiring a one-cent penetration lowers touch rates by ≤ 1 point.
Plausible actual QQQ marketable friction (≈ 0.3–1 bps per side in ordinary minutes) would not change the conclusion.

### 5. Ordinary years or crisis episodes? Evidence strength in independent days and episodes

Effects (all ≈ 0) look the same in ordinary years; year-by-year uplifts of representative types sit within ±5 bps with
alternating signs; 2020 contributes the largest *negative* dip uplifts (dips kept falling in the crash; σ20 ≥ 40 % and the
covid crash are the worst strata); excluding 2020 changes no conclusion. The one positive pattern (rapid declines → rebound)
draws about half of its 50–61 sessions from 2020 and survives exclusion only on 30–84 observations. Evidence strength: the
baseline spans 2,243 sessions in 466 weeks; event types span 235–2,241 sessions (132–466 weeks). Across 303 primary-panel
cells with intervals, 7 are positive (chance rate) and 20 negative (mostly deep cross-session dips).

### 6. Hypotheses to carry forward to Priority 3; what remains unproven

Both families remain in scope by default; the evidence supports a **user decision about effort**, not an automatic
selection:

- **H-M (momentum):** the tested breakout, opening-range, pullback and trailing-return observations show no multi-hour
  continuation in QQQ 2016–2024; sharp rallies mean-revert. A momentum architecture would need a *different* conditioning
  (e.g. regime or cross-asset information) to be worth searching; nothing here identifies one.
- **H-D (dip recovery):** dips measured by depth from a high do not rebound on average; deep cross-session dips continue.
  **H-R (tentative):** *speed* of decline (≥ 1–2 % within 15–120 minutes) may precede a rebound of tens of bps over 1–2 h; it
  is sparse and crisis-weighted and was found by inspecting a large panel. It is the only observation that would justify a
  narrowly scoped, pre-registered follow-up.
- **Exits cannot manufacture an entry edge:** where forward paths are close to symmetric after an observation, targets,
  trailing stops and protective stops reshape the outcome distribution (win rate vs loss size) but cannot make its mean
  positive before costs; a Priority 4 exit study would need an entry with gross edge first.
- **Unproven:** realized execution cost and fills for the minutes a strategy would actually choose; any edge outside these
  fixed definitions; chronological persistence (no folds were run); any claim about the $35,000 drawdown ceiling.

### 7. Can a GPU reliably accelerate the minute workload? What was measured, what is ready, what remains?

Measured: FSW (a minimal multi-hour minute simulator) on D24 — CPU best **1,080 configurations/s** (8 workers on the 8-core
Ryzen 9800X3D), GPU kernel **13,273/s** at batch 65,536 (**≈ 12×**), 12,896/s end to end; latency floor ≈ 1.6 s per batch
(batches ≥ 16k needed); 58–70 MB of device memory; deterministic across batch and block sizes; parity zero-tolerance
**PASS**; a killed GPU process and a crashing CPU worker fail cleanly. The Priority 2 analytics themselves need no GPU
(45 s on one core). **Ready:** the FSW reference + CUDA kernel as a template; the accepted evaluator's machinery (gate,
receipts, pool, job isolation). **Not ready:** an official multi-hour evaluator — its reachable domain must be specified,
implemented in TypeScript, ported to CUDA and accepted through the full parity checklist in its own authorized study before
any official Priority 3 search (standard §9). CPU fallback for non-official work exists and is adequate for diagnostics.

## Decision checkpoint (qualitative; brief §7)

| Family | Verdict | Evidence |
|---|---|---|
| **Growth-style momentum** | **Insufficient evidence for the tested horizon and observations** | Breakouts, ORB, uptrend pullbacks and positive trailing returns: uplift ≈ 0 (−10.5 to +5.2 bps across 40 primary cells, intervals including zero except one at the chance rate); sharp rallies reverse; net at 5 bps −3.5 to −20 bps; no year-by-year pattern. |
| **Dip recovery (D1-inspired)** | **Insufficient evidence for the tested horizon and observations** | Same-session dips/stabilizations/confirmations: −4.9 to +3.1 bps (d ≤ 1 %); 2 % dips noisy; cross-session dips continue lower (15 of 64 cells significantly negative). |
| Rapid-decline reversal (from the M1 comparison panel; not a pre-registered dip family) | **Tentative / data-dependent** | +29 to +36 bps uplift at 1–2 h with intervals above zero, on 50–61 sessions, about half in 2020; one of 7 positive cells among 303; requires independent confirmation. |

**Practical economics:** QQQ's execution cost and capacity are not the obstacle (sub-basis-point spreads, < 1 % of minute
volume); the obstacle is that these fixed multi-hour observations carry no gross directional edge for friction to erode.
**No numeric gate, phenotype or deployment follows from this checkpoint.**

## Unresolved blockers

1. **No official GPU evaluator for multi-hour semantics** (GPU_READINESS.md §6): any official Priority 3 search first needs a
   GPU acceptance study (user authorization).
2. **No untouched data for confirming exploratory patterns:** the canonical minute history starts 2016-01-04; the whole
   development window has now been examined; 2025–2026 is reserved for one-time evaluation of development-frozen
   candidates (and is previously examined history). A confirmation of H-R would need a pre-registered design (e.g. a
   prospective/shadow evaluation under standard §1.15, or a frozen candidate's one-time validation).
3. **Execution realism:** no queue/fill model for limit targets and stop-market exits; the quote sample is a random/stress
   sample, not the minutes a strategy would trade.

## Proposed Priority 3 scope (for review; not a new implementation prompt)

- **Recommendation:** do **not** launch a broad multi-hour entry search for either family on the strength of this
  evidence. If the user still wishes to invest, keep both families in scope (brief §8) but size the effort to the evidence:
  1. A small, pre-registered **confirmation design for H-R** (rapid-decline reversal) whose acceptance criteria are fixed
     before any new observation (prospective/shadow evaluation of a frozen fixed rule), rather than a search over its
     parameters on already-examined data.
  2. If a search is authorized anyway: first the **official multi-hour GPU evaluator** (domain: the brief's momentum and dip
     entries on a scheduled-minute clock; exits A–D with protective stop and bounded time; CUDA port; parity campaign;
     acceptance), then a Priority 3 study with equal protected budgets per family, the prepared earlier-cutoff doors
     (D19/D21/D23), 5 bps base and 2/10/20 bps stresses, the $35,000 minute-DD ceiling on one $100,000 slot, and a frozen
     chronological consequence — all designed and frozen before searching.
  3. Treat "overnight holding of QQQ" (the only positive gross drift measured) as a separate question for daily-horizon
     research if desired; it is not a multi-hour intraday edge.
- Not proposed: other symbols, pooling, leverage changes, options, shorts, ML, live execution.

## Deliverables (this directory)

`brief/BRIEF.md` (verbatim) · `PROTOCOL.md` · `AMENDMENTS.md` · `STANDARD_ADOPTION.json` · `STANDARD_COMPLIANCE_MAP.md` ·
`PRIOR_EVIDENCE_AND_INFRA_AUDIT.md` · `DATA_AUDIT.md` · `EXECUTION_FEASIBILITY.md` · `GPU_READINESS.md` ·
`MARKET_BEHAVIOR.md` · `REPORT.md` · `RUN_COMMANDS.md` · `RESEARCH_RECOVERY.md` · `README.md` · machine-readable
evidence under `results/` (sealed; `results/seals.jsonl`) and `data/` (door pins, corporate actions). Code:
`src/qqq-multi-hour-feasibility/` (frozen engine + `bench/`), `tools/qqq-multi-hour-feasibility/`.
