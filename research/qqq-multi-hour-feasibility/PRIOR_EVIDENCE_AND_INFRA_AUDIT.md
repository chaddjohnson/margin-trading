# Prior evidence and infrastructure audit (brief §1, §4.1 item 1)

Source-backed reconstruction of the two completed VGT intraday studies, the D1/Growth mechanisms, and what the
repository's CPU/GPU infrastructure can and cannot do for multi-hour QQQ minute research. Nothing was reopened, rerun or
edited; the second study was read only with `git show` at its remote-branch revision. VGT figures are **historical VGT
context, not QQQ evidence and not a matched QQQ control**. Working notes with line-level citations:
`cache/prior_evidence_notes.md` (git-ignored; produced read-only by a delegated agent and spot-checked against the sources
listed in §6).

## 1. Study A — Intraday D1 on VGT (`research/intraday-d1-vgt/`, on `main`, final commit `4fe5eff4`)

- **Design.** Canonical D1 "statement for statement with **the session replaced by a period**" of B ∈ {5 … 130} regular
  minutes; holds in scheduled trading minutes (H 5–3,949); D1's profit-conditioned stop; overnight carry as in D1; 5 bps per
  side; 11 % calendar-night interest; strict minute DD. Pre-dates the standard (no `STANDARD_ADOPTION.json`); Study 8
  methodology; CPU only (182,054 evaluations in 48.6 s on 14 worker threads).
- **Result: no qualifying configuration.** Rung 1 "7,890 configurations, **0 feasible**"; rungs 2/3 0/192 and 0/54; "no
  role holder" (`REPORT.md` §4.1, `FROZEN_SELECTION.json`).
- **Best near-miss was daily-like:** B 130 min, **X 4.96 % and H 3,949 trading minutes — both at the box maximum**; centre
  $71,246 ($7,997/yr), DD $17,280; 66 of 83 trades held overnight; median hold 4,185 wall-clock minutes; confirmation
  neighbourhood median **$6,444/yr < the $10,000/yr bar (E1 fails)**. "Profitability rises steadily as the parameters become
  more daily-like" (§4.2); 7,867 of 7,890 archive configurations had X ≥ 2 %.
- **The genuinely intraday region failed on costs:** X < 0.5 % configurations had a median net of −$173,904 (median 2,446
  trades); the best one grossed "only 23.7 bp per trade" before costs ($91,277 at 0 bps → $41,659 at 5 bps).
- **Recorded lessons:** turnover × cost overwhelms a gross edge of a few tens of bps; VGT's median minute dollar volume was
  $62k–$89k in 2016–2017 (a $100,000 order exceeded a typical minute); bars not ticks; 45 % of exits assumed stop-level
  fills; 2020 supplied 41 % of profit.
- **Verdict check (brief §1 bullet 1): VERIFIED.**

## 2. Study B — short-term VGT dip recovery (`research/intraday-dip-recovery-vgt/`, remote branch only, `97f66ae3`)

- **Design.** Standard 2.0.0 (`2005a88c…`), scope optimization, CPU only (12 child-process workers, ≈ 284 evaluations/s;
  2,009,904 evaluations). Intraday D1 generalized by five switches: **unconditional protective stop** (`stopWhileLosing`),
  **same-period** exit and re-entry, legacy H/U, continuation, and a **completed-minute ratchet** ("a high seen in minute m
  can raise the executable stop from minute m + 1 only"). Families F1 CORE … F4 CORE+C+H/U isolate H/U and continuation.
  No profit target existed.
- **Unconditional-stop ablation (L0 → L1), development net (B:TABLES §6, `ablation.csv`):** A1 $71,246 → $10,941;
  **A2 $41,659 → −$83,738** (sign change); A3 $89,743 → $17,434; A4 $99,033 → $9,547; daily D1 $135,359 → $126,005. The
  report's "cuts A1–A4 by 80–90 %" fits A1, A3, A4; A2 changed sign. "The profit-conditioned stop was Intraday D1's profit
  engine" — it held losers until they recovered. This shows that *those fixed vectors* depended on not stopping out at a
  loss; it does not show that every unconditional-stop architecture fails.
- **Exploratory high-frequency phenotype (2 bps lane, never selectable)** `F4-6.8.20.18.1g.r.a.14.1f`: median hold **104
  min**, **145 trades/yr** (1,296), 64 % same-session; development **$98,690 at 2 bps, $20,688 at 5 bps, −$108,784 at
  10 bps** ($150,250 at 0 bps); validation at 2 bps **+$6,562** (2025 +$8,555, 2026 −$1,992); **capacity: median order 25 %
  of the causal median minute dollar volume, 1,133 of 1,296 entries above 10 %**. **VERIFIED.**
- **Primary** `F2-4.1v.m.1x.0.u.0.1r.1e` (B 30, X 4.96 %, S 2.79 %): development **$85,809** (DD $15,270, 67 trades, 7.5/yr,
  all stop exits); **2020 alone $56,885 = 66 %** of the net; validation **+$5,645** (2025 +$8,109, 2026 −$2,464; −68 % pace);
  neighbourhood confirmation median $23,093 ("a sharp peak"). **Independent earlier-cutoff procedure: "unsupported"** —
  chained minute DD **$46,082** (> $35,000; 2020-01-24 → 2020-03-23), the C21 fold's 2022–2023 slice **−$16,018**, chained
  net still **+$9,710**. **VERIFIED** (nuance: the procedure as a whole was net positive; the loss is one slice).
- **Recorded lessons:** "Local neighbourhood stability did not translate into chronological reliability"; "Nothing here is
  a high-frequency intraday edge at the study's 5-bps primary friction"; the only lead "needs an effective cost of ≤ 2 bps
  per side and more liquidity than VGT minute volume showed in 2016–2019"; a limit-order/cost model would need tick or quote
  data.

**What the VGT studies do and do not establish.** They tested specific D1-derived dip entries with D1-style exits on a
thin ETF. They do not establish that all multi-hour strategies are unviable, and they say nothing about QQQ's own movement
structure or about momentum entries. Their two transferable lessons are economic: per-trade gross edges of a few bps to a
few tens of bps do not survive 5 bps per side at high turnover, and capacity/fill realism matters. This study measures
both for QQQ directly.

## 3. Current D1 and Growth mechanisms (inventory, `main` at `ef0014bc`)

| Mechanism | Definition | Clock / units | Execution | Exits |
|---|---|---|---|---|
| **D1** (`src/app/allIn-trailingBuy-postExitContinuation.ts`, phenotypes `config/phenotypes/D1/`; minute-stepped ports `src/shared-margin-portfolio/strategy.ts`, `src/multi-etf-allocator/shadow.ts`) | deep arm at 1 − close/refHigh ≥ X on a completed minute; refHigh = max session high of the previous L sessions; trailing buy at low × (1 + Y); continuation window W/P after a profitable exit | X/Y/stop in %; hold in **calendar days**; L, W in **sessions** | decision at bar end; fill at the next minute's open, the closing print or the next session's opening trade; entries only in sessions that start flat (every trade held overnight) | profit-conditioned net trailing stop (active only when the lot is in profit after interest), maximum losing hold, buffered loss; RC 1/RC 2 add an unconditional protective stop |
| **Growth 1.4.0** (`src/growth-trading/`, `src/entry-signals/riseFromRecentLow.ts`) | edge-triggered rise of x above the N-bar low; optional trend filters, breakout entry, eligibility, drawdown recovery gate | resolutions 1m–60m and 1d (**no multi-hour bucket**); holds in calendar days | daily signal → next session's opening trade; intraday → next minute's open | D1's exit book; ATR initial stop active from the fill; trend retention |

Neither mechanism has a fixed profit target, a trading-minute hold (D1), or a multi-hour signal resolution; both are
session/day-clocked. Priority 3 must build new multi-hour entry architectures rather than reparameterize them (brief §8).

## 4. CPU/GPU infrastructure inventory and reuse map

| Component | What it is | Reusable for QQQ multi-hour work? |
|---|---|---|
| **Accepted GPU evaluator** (`src/gpu-backend/`, CUDA `gb_d1.cuh`/`gb_growth.cuh`/`gb_pool.cuh`; record `config/gpu-backend/acceptance.json` `9ebb33ce…`, binary `research/gpu-phase9/build/gb9`, RTX 5090 `GPU-ae5f222c…`; re-verified VERIFIED at the start and end of this study) | Official, attested, bit-exact port of D1 + RC, Growth 1.4.0 and the one-slot pool; one GPU thread walks one (candidate, book) over the whole door; batches of 8,192; parallel host path (8 worker threads); receipts, conservation, job isolation, atomic dataset cache | **As-is: no.** Its semantics are daily-signal books with calendar-day holds; the FEATURE_MATRIX **refuses** the trading-session hold unit (`SESSION_HOLD_UNIT`) and Growth intraday resolutions (`G_INTRADAY_RESOLUTION`); it has no profit target, no trading-minute hold, no multi-hour entry. **Reusable patterns:** the official gate, receipts and conservation, the dataset export/cache, job isolation, the host pipeline, the parity-campaign and acceptance procedure (docs/gpu/PARITY_CHECKLIST.md), the build flags (`--fmad=false -prec-div=true -prec-sqrt=true -ffp-contract=off`), `v8math.cuh` |
| `src/intraday-d1/` (main) | CPU minute engine, period clocks of any B ≥ 1, trading-minute holds, calendar-night interest, `worker_threads` lab | Partly (period clock, interest convention); hard-wired to VGT symbol/doors; D1 stop only; no targets |
| `src/intraday-dip-recovery/` (remote branch only) | Intraday D1 + 5 switches; unconditional stop from the fill; same-period exits; minute ratchet; independent reference oracle; capacity columns | Ideas and tests only (not on `main`); hard-wired to VGT; no targets |
| `src/optimizer/` (library), Study 8 / Priority 2 pipelines (Sobol screen, NSGA-II islands, rungs) | Search machinery | Reusable for Priority 3+ **only behind the official GPU gate** (standard §9) or as non-official CPU reference work |
| **This study's FSW adapter** (`src/qqq-multi-hour-feasibility/bench/`: TypeScript reference + isolated CUDA kernel) | A minimal single-slot minute simulator with the semantics a multi-hour engine needs (trading-minute holds, fixed target, protective stop, stop/target same-bar order, gaps, flat-at-close vs overnight carry, financing, marked DD); bit-identical CPU/GPU on fixtures and 4,096 real-door configurations | A **proof of feasibility and a template**, not an accepted evaluator: it is non-official, has two entry families only, and no receipts/acceptance (GPU_READINESS.md) |
| This study's analytics engine (`src/qqq-multi-hour-feasibility/`) | Scheduled-minute panel, causal event detectors, forward outcomes, matched baselines, bootstrap | Reusable for later descriptive diagnostics; CPU-only by design (≈ 45 s per complete panel) |

## 5. Assumptions that must change for a genuine multi-hour engine (known gaps)

1. **Hold units:** trading minutes (with wall time reported), not calendar days or sessions; a time exit that lands on a
   missing minute or at the close needs an explicit rule (this study: first present bar within 5 minutes, else the closing
   print or censoring).
2. **Entry/exit clocks:** decisions on completed minutes; entries possibly late in the session (flat-at-close vs carry must
   be explicit); an entry bar's own range must never feed back into its own exit levels except as a conservative stop
   test.
3. **Profit targets:** absent from every existing engine; stop-versus-target ordering inside one bar must be conservative
   and frozen (FSW: stop first; diagnostics: ambiguous bars reported both ways).
4. **Unconditional protective stops** (RC-style) from the fill, with gap-through fills at the opening trade — a stop does
   not cap a loss.
5. **Financing:** the calendar-night convention charges nothing for a same-session round trip and a full night for a
   minute held over the close; Priority 3 should keep it as the base case and report an exposure-time sensitivity.
6. **Costs must be re-simulated** (decisions can depend on cost); friction scenarios ≠ realized costs.
7. **Sparse bars:** QQQ is nearly complete (99.987 % of minutes), unlike VGT; the "next observed trade" rule still matters
   for halts and the 2016 feed gaps.
8. **GPU mandate:** any official Priority 3 search must run on an accepted GPU evaluator whose features cover the whole
   reachable domain (standard §9.4); none exists for these semantics yet (GPU_READINESS.md §6).

## 6. Sources (paths and revisions)

- `research/intraday-d1-vgt/{REPORT.md, PROTOCOL.md, RESEARCH_RECOVERY.md, FROZEN_SELECTION.json, audit/*.md,
  results/search/search.json}` at `main` (`4fe5eff4` last touching the study).
- `research/intraday-dip-recovery-vgt/{REPORT.md, REPORT_TABLES.md, PROTOCOL.md, STANDARD_ADOPTION.json,
  RESEARCH_RECOVERY.md, results/ablation/ablation.csv, results/validation/validation.json,
  results/diagnostics/diagnostics.json, results/folds/sequential.json, results/pilot/PILOT.md}` and
  `src/intraday-dip-recovery/*` at `origin/research/intraday-dip-recovery-vgt` `97f66ae3` (via `git show`).
- `docs/gpu/{README.md, FEATURE_MATRIX.md, PARITY_CHECKLIST.md}`, `docs/research/OPTIMIZATION_STANDARD.md` (5.0.0),
  `docs/strategy-lab/GROWTH_TRADING.md`, `src/entry-signals/README.md`, `config/gpu-backend/acceptance.json` at `ef0014bc`.
- Spot checks made directly in this session: Study B's $98,690 / $20,688 / −$108,784, $85,809, $5,645, 66 %, $46,082,
  −$16,018, +$9,710, 25 % and 1,133/1,296 (`REPORT.md` lines 9–334 @ `97f66ae3`); Study A's 7,890 / 0 feasible, B 130,
  X 4.96 %, H 3,949, $6,444/yr (`REPORT.md` §4.1).
