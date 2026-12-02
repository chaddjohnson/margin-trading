# Protocol MSD1-A01 1.0.0 — Multi-security D1, assignment 01: comparable standalone optimization and frozen training baseline

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (written and committed before any
official evaluation). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only). Research only: nothing
here adopts a candidate, changes an official configuration, replaces New L0 or N/original, merges into `main`, deploys,
sends an order or alert, or touches a broker. Reports are written analysis, Markdown tables and machine-readable results
only (standard §7.7).

- **Study:** `research/multi-security-d1-pool/`; official code `src/multi-security-d1-pool/` started by
  `npm run msd1 -- <command>` through `src/gpu-backend/officialRunner.ts`; non-official data, engineering, pilot,
  diagnostic and export tools in `tools/multi-security-d1-pool/`; the chain `chains/chain.sh`.
- **Brief:** `brief/BRIEF.md` (the user's "Claude assignment 01 — Multi-security D1: comparable standalone optimization
  and research baseline", 178 lines, 32,396 bytes, sha256 `687d84fc549883538b56a3345676c7e3cb37695bbc1cbe8f2cb675f6f48cdc25`,
  read in full to its final §9 on 2026-12-02 before 17:09Z). **Assignment 01 only:** no shared-pool optimization, no
  validation-period evaluation, no later stage.
- **Branch:** `research/multi-security-d1-pool` (main checkout) from `main` at `ef0014bcb7308435e6e3a730dff18c290e193def`
  (standard 5.0.0, research date range R1, GPU Phase 9 ACCEPTED, the identity-join module, P6-TSLA/P8-GDX study code).
- **Lineage of the code:** `src/multi-security-d1-pool/` is P9-MSFT's study code (`research/msft-d1-growth` at
  `0e5d943b1950c61c773323faf09b1c8108d9b650`, `src/msft-d1-growth/`, the latest executed standalone-D1 arm of the program)
  restricted to its arm D, with the SYMBOL as a new job dimension, the brief's risk policy, the brief's robust-profit
  primary rule, and no validation door. The search lane `search.ts` is re-derived mechanically from the pilot's frozen lane
  (`derive.ts`; byte equality tested; it differs from P9-MSFT's derived lane only in its header comment and the arm type's
  name). No engine, allocator, optimizer, GPU kernel, strategy rule or evaluation-manifest file is changed.
- **Pre-freeze evidence:** `DATA_AUDIT.json` / `.csv`, `data/DOOR_PINS.json`, the engineering gates E1–E9 (§12).

## 0. Standard adoption, adaptations and departures

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` **5.0.0**, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, read in full on 2026-12-02 (completed before 17:14:47Z, a clock reading) |
| Adoption manifest | `STANDARD_ADOPTION.json` (`npm run research-preflight -- --study research/multi-security-d1-pool`); every official stage calls `requireStandardAdoption` (`stages.ts officialGuards`) |
| Scope | `optimization` |
| Research date range | **R1** (`config/research/date-ranges.json`): development 2016-01-04 → 2024-12-31; this study's validation window 2025-01-01 → **2026-10-23** (AD7) |
| Data pins (§1.3) | each symbol's canonical file as its verified byte prefix through 2026-10-23 (`STANDARD_ADOPTION.json dataPins`; `npm run datasets -- prefix <SYM> --through 2026-10-23`: a hash of bytes, no price parsed) |
| Evaluation backend (§9) | official evaluations only through `openOfficialGpuSession` → `GpuPool` → `EvalLab`; acceptance `config/gpu-backend/acceptance.json` (GPU Phase 9, sha256 `9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4`, binary `research/gpu-phase9/build/gb9` `36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa`, device `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`; out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json`); no CPU fallback; `node --no-maglev` |
| Reference method (§4.8) | `docs/research/methods/NEW_L0_METHOD.md` id `NL0` 1.0.0, as Assignment 3, Priority 5, P6-TSLA, P8-GDX and P9-MSFT executed it; stage map §7.7 |

| ID | Standard § | Kind | What and why |
|---|---|---|---|
| **DP1** | **§2.1 [M]** (and §1.8's ceiling, §5.5's ceiling) | **departure** | **The risk budget is the brief's three pilot caps instead of the single $35,000 marked-DD ceiling**: policy `re-40-25-25@1.0.0` (`src/risk-envelope/policy.ts RE_EXPERIMENTAL`, the risk-envelope pilot's EXP arm, `src/vg-l0-risk-envelope-pilot/context.ts arms.EXP`): maximum minute marked DD ≤ **$40,000** (40 % of the fixed $100,000 C0), every funded trade's principal loss ≤ **$25,000** (25 % of its funded entry principal, liquidation basis), banked-capital DD ≤ **$25,000** (25 % of C0, liquidation basis); a value equal to its limit passes; dollars on unrounded record values. It acts in the search's feasibility, the plausibility screen, qualification (Q2, Q3, Q5), the hypervolume reference (0, $40,000) and the chronological verdict ($40,000). The $35,000 marked-DD rule is reported for every member as a **secondary diagnostic only** (the pilot's CTRL verdict on the same evaluations; never a gate, rank or selection input). The marked bases of PL and BD are reported beside the gated liquidation bases. **User agreement:** brief §5 ("Pilot risk thresholds (apply consistently …)" table; "use $40k/$25k/$25k as the primary research screen, and report pass/fail at $35k marked DD as a secondary diagnostic") |
| AD1 | §4.1, §4.3, §4.8 | adaptation | **The space** (`space.ts`): P9-MSFT's genome unchanged in code (Assignment 3's semantics: Study 8's D1 box and grid, Assignment 2's RC 2 control families and boxes, coarse and fine grids, canonical identity `riskId2`, NL0's strata, instrument and moves), **only arm D**: the 8 cells `D.<f><g>` (D1 family A–D × decline gate 0/1). Each symbol in the engine's VGT-named slot of its own door (both slots one SymDoor; the GDX-named slot's books and Growth disabled in every evaluation). §6 |
| AD2 | §4.2, §4.5, §4.8 | adaptation | **The budget = P9-MSFT's arm D**, identically for every symbol: 8 cells × 8 base replicates, convergence-driven replicate rounds (≤ 4, 2 %), refinement ≤ 8 cells × 8 lanes, the two-tier island rule (NL0's cap, then performance components to 16). §7 |
| AD3 | §2.3, §2.5 | adaptation | **The primary rule is the brief's robust-profit rule** (brief §6.1): the highest selection robust net among the Q1–Q6 qualified; ties: lower centre banked-capital DD (liquidation), lower centre marked DD, lower centre principal loss (liquidation), canonical id, label. Roles: actual-profit, robust-profit (= the primary), balanced, lower-drawdown (≥ 50 % of the primary's robust). Up to two alternates with distinct funded-lot ledgers; without a qualified member a labelled diagnostic candidate. §10 |
| AD4 | §5.3 | adaptation | The neighbourhood instrument is Assignment 3's on the trading slot (P9-MSFT §8) in **this study's seed namespace** (`deriveSeed('multi-security-d1-pool', …)`), with common random numbers across a cutoff's centres **and across symbols**; the gated neighbourhood statistics are the pilot EXP arm's unrounded p90 of each gated metric. §8 |
| AD5 | §5.1 | adaptation | Priority 5's eight stresses (cost 0 / 2 / 10 / 20 bps, interest 14 %, stop slippage +10 / +25 bps, next-open stops); Q5 uses 10 bps; the rest report-only |
| AD6 | §1.8 | adaptation | The chronological verdict per symbol (C19 → C21 → C23 chained over 2020–2024): supported iff every fold produced a primary, the sequential net > 0 and the sequential marked drawdown ≤ $40,000 (DP1's ceiling; the $35,000 status reported beside it). Consequence (default): no chronological support → the symbol's final candidate is not deployment-qualified without an explicit user decision. In assignment 01 every frozen candidate is a research baseline in any case. §11 |
| AD7 | §0.3, §1.3 | adaptation | **The validation end is 2026-10-23** (the brief's §4.1), an earlier date than R1's authorized 2026-10-30, as §0.3 permits ("or an earlier date its protocol fixes"). Sessions 2026-10-26 → 2026-10-30 are outside every formal window of this study. **The validation window is not opened in assignment 01**: the study has no door after 2024-12-31 (`doors.ts`). The brief calls 2026-10-23 "the existing project convention"; the repository's recorded convention (R1) is 2026-10-30 — the conflict is recorded here and in the report; it does not affect assignment 01 (the development split is identical) and the user should confirm the end before a validation assignment |
| AD8 | §3.1–§3.4, §4.4 | adaptation | **No incumbent-informed lane** (brief §1, §6.1: equal opportunity, no warm starts, no preferential VGT/GDX search). No prior phenotype seeds, enters or ranges any lane. N/original's D1·VGT and D1·GDX books are evaluated **after the freeze of the candidates**, on the identical D24 development window of their own symbol, as **labelled historical references only** (report-only; selection history: Assignment 3's informed C24 lane, which descends from incumbents chosen with 2025–2026 in view) |
| AD9 | §5.9 | adaptation | The D1 maximum-hold-window tail stress uses each symbol's **pre-2016 daily closes** (Yahoo Finance, split-adjusted, from 2006 or the fund's inception to 2015-12-31; disjoint from every door; daily resolution, labelled) as the declared reference history; report-only |
| AD10 | §6.2–§6.5 | adaptation | Resource contract: every official stage a transient unit in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0); GPU batch 8,192, linger 30 ms, 8 host workers; at most the number of concurrent symbol jobs the pilot justifies (§13); job archives compressed (zstd, verified) after each symbol-cutoff's records are committed |

**DP1 is the only departure.** No other [M] rule is changed. No evidence-sufficiency, activity, trade-count or
annual-return threshold acts anywhere (standard §2.6; brief §6.1): trade counts, years with trades and concentration are
reported as diagnostics.

## 1. Question, hypotheses, objective and outcomes

- **Question (brief §1, §6).** For each of seven securities — COPX, ITB, DE, DIS, IYT, VGT, GDX, all first-class — what is
  the most profitable robust D1-only configuration on one $100,000 margin-financed slot over 2016–2024, under the brief's
  three risk caps after costs and interest, found by an identical, comparable, GPU-accelerated search; and does each
  symbol's complete search-and-selection procedure survive the program's chronological test?
- **Objective.** Maximize robust net P&L (½ median + ½ p10 of the selection neighbourhood's net; net = realized + marked
  unrealized, after 5 bps per side and 11 % interest) under the three caps (DP1), with training-only chronological and
  neighbourhood robustness. The risk/profit Pareto set, the nominal centre results and the roles are retained.
- **Hypotheses** (each may fail; a null is a result):
  - **H1.** Each symbol has a Q1–Q6-qualified C24 member (a qualified primary).
  - **H2.** Each symbol's independent procedure is chronologically supported (§11).
  - **H3.** The searches converge by the frozen rules (≤ 10 % of a symbol's lanes budget-bound at a cutoff; replicate
    rounds stop on their trigger).
- **Valid outcomes:** per symbol a qualified primary (with alternates), a diagnostic-only candidate, or no candidate.
  Negative, infeasible and unsupported results are valid. Nothing is adopted or deployed.
- **Not in this assignment:** opportunity/contention analysis, the 120-subset pool screen, joint or allocator work,
  validation, final evaluation (brief §2, stages 2–8).

## 2. Prior knowledge and provenance (labelled)

- **VGT and GDX** were optimized many times by this program (Study 8 → Priority 5, Assignments 1–4 of the D1-protection
  study); N/original (VGT D1 + GDX D1 + VGT Growth) is the program's reference. Their 2016–2026 histories, including
  2025–2026, were examined repeatedly; New L0/N-original were chosen with 2025–2026 in view at earlier stages.
- **IYT** was in the program's earlier universes (Study 9 / the 61-ETF D1 work, 2026-10, pre-standard, other engines and
  splits; Priority 7A's Growth-only screening); **COPX, ITB, DE, DIS** were never optimized by this program (COPX/ITB/DE/DIS were never downloaded before this
  study). No archived search of any of the seven is comparable to this protocol (§7.6 reuse matrix): every symbol is a
  fresh search here.
- The brief's hypothesis that COPX and ITB may complement one another comes from a visual comparison of five-year charts;
  it is not D1 evidence and plays no role in eligibility, scoring or budget. The brief's priority pools are for later
  assignments only.
- **Previously examined history:** the broad-market episodes of 2020, 2022 and 2025–2026 were examined by many studies; the
  common validation interval 2025-01-01 → 2026-10-23 is **not a pristine holdout** (VGT/GDX results published; the user's
  recent visual charts). Assignment 01 never reads it.
- **Real-data exposure before this freeze:** the data audit (development prices: integrity, liquidity, corporate actions,
  independent closes; the validation window from timestamps only), the engineering gates (equality counts, hashes), the
  pilot (counts, timings; BENCH seed keys never used by the study). **No box, threshold, budget, cell or rule was derived
  from a profit or drawdown of any of the seven symbols.**

## 3. Data, doors and windows

- **Canonical files** `data/<SYM>/data.csv` (Alpaca Markets Data API v2, SIP, 1Min, `adjustment=raw`, extended hours kept in
  the file, never a bar). COPX, ITB, DE, DIS downloaded for this study on 2026-12-02 (`scripts/download.sh <SYM> 2016-01-04
  2026-10-30`, the user's existing entitlement, credentials from the git-ignored `.env`, nothing bought) and imported /
  verified by `npm run datasets -- import / verify`; IYT, VGT, GDX are the existing canonical files (VGT/GDX hold appended
  sessions after 2026-10-30 that no door reads). Hashes: `DATA_AUDIT.json`, `data/DOOR_PINS.json`.
- **Doors** (`data/DOOR_PINS.json`): per symbol the byte prefixes **D19, D21, D23, D24** (through 2019-12-31, 2021-12-31,
  2023-12-29, 2024-12-31; 1,006 / 1,511 / 2,012 / 2,264 sessions for every symbol), verified by size, sha256 and last row
  before parsing; equal to the canonical formal development path (gate E2). **No door reaches 2025.**
- **Splits:** the central ledger (sha256-pinned) forward-adjusts the doors; inside development it lists only **IYT 4-for-1
  on 2024-03-07**, which the doors apply (prices × 4 from that date, volumes ÷ 4; the run keeps first-session units). The
  frozen expectation (`doors.ts expectedSplits`) fails the doors closed on any other event. Independent check (Yahoo):
  the only 2016–2024 split of the seven is IYT's; no unexplained split-sized raw overnight move exists (data audit).
- **Dividends:** the program's **price-only** convention (no dividend credited to a trading lot; the ex-date drop is in the
  lot's P&L); report-only counts in the audit.
- **Common effective interval:** 2016-01-04 → 2024-12-31 for all seven; every canonical file starts on 2016-01-04, so no
  symbol has extra history and the cold start (D1 arming harmonized from 2016-01-04; the L-session reference high fills
  from the first session) is identical for all. No warm-up before 2016-01-04; no truncation.
- **Folds:** C19 → slice 2020-01-02 → 2021-12-31 (D21); C21 → 2022-01-03 → 2023-12-29 (D23); C23 → 2024-01-02 →
  2024-12-31 (D24); **C24** (D24) → the frozen candidates (no slice in assignment 01). Every run is continuous from
  2016-01-04; slice P&L = the marked change from the cutoff close; slice DD restarts at the cutoff close; open positions at
  a boundary are carried and marked, never liquidated.
- **End-of-window treatment (canonical):** a lot open at a door's last close is marked (shares × the last price −
  outstanding principal − accrued interest; its exit cost not yet charged): the marked net includes it, the realized net
  does not; exports flag it `open`. No post-boundary price closes a trade or chooses a phenotype.
- Every opening goes through `doors.ts` (guards) and is logged in `results/doors.jsonl`.

## 4. References and comparators

| Row | What | Role |
|---|---|---|
| N/original | Assignment 3 `C24/informed/GD.VB/R2#1 profit` (`rc1-f1a8b57cb02455c3`): VGT D1 + GDX D1 + VGT Growth | the program's frozen reference (brief §2 stage 8); not evaluated in assignment 01 except its two D1 books standalone (below) |
| Historical references (report-only, after the candidate freeze) | N/original's D1·VGT book on VGT D24 and its D1·GDX book on GDX D24, each standalone in the study's slot | labelled with their selection history (informed; validation-era incumbents in their ancestry); never members, seeds, ranks or candidates (AD8) |
| Buy-and-hold | none in assignment 01 | — |

## 5. Engine and conventions (unchanged)

Priority 3's pooled engine through RC 2 (`src/vg-l0-risk-families/evaluate.ts` → `src/d1-risk-controls-rc2/` →
`src/vg-d1-growth-joint/{books,pool,evaluate}.ts`) on the accepted GPU evaluator (the TypeScript engine stays the
reference): **one exclusive funded $100,000 slot**, here traded by ONE D1 book; a D1 decision is funded at its own instant
when the slot is free (with one book the D1 state machine itself never overlaps lots); no compounding, leverage multiplier,
averaging, preemption or extra capital; **5 bps per executed side inside the fill prices**, $0 commission (no double
count); **11 % simple annual interest** on the outstanding principal (the whole $100,000 is financed) accrued by calendar
day from the entry session's date to the exit session's date ÷ 365 (weekends and holidays count; a same-day round trip
accrues none); fills at the next minute's open, the closing print or the next session's opening trade (engine rule);
stops at the stop level or the gapped open; fractional shares; harmonized D1 arming from 2016-01-04; calendar-day maximum
holds; staged trailing stops (S1) absent; no Growth; shadow-entry eligibility OFF; price only. Every evaluation requests
the risk envelope (trade principal loss, banked-capital DD; marked and liquidation bases).

**Risk metric definitions** (`research/vg-l0-risk-metrics/METRIC_SPECIFICATION.md` §3–§5; `src/risk-envelope/policy.ts`):
- **Marked DD** — the maximum decline of the marked net M(t) (realized + Σ open lots' marked P&L) from its running peak, a
  strict tracker updated at every regular-session minute close while a lot is held and at every session close, from the
  run's first session; dollars; % = ÷ the fixed $100,000 C0.
- **Trade principal loss** (liquidation basis) — max over funded lots of max(0, −min λ_i), λ_i the lot's liquidation-
  equivalent P&L (marked P&L minus the open shares' sale cost) over every mark of its life and its exit; ÷ the funded
  entry principal ($100,000).
- **Banked-capital DD** (liquidation basis) — max_t [H(t) − M^L(t)], H(t) = max(0, max_{u≤t} R(u)) the best banked
  (realized) level, M^L the liquidation-equivalent marked net; ÷ C0. It counts realized erosion and open losses below the
  best banked level, never giveback of profit that was never banked.
- Marked twins of PL and BD, the realized-equity DD, per-lot MAE and the drawdown attribution are report-only.

## 6. Space (`src/multi-security-d1-pool/space.ts`)

- **Genome:** the 75-gene layout of P9-MSFT; in arm D the free genes are the D1 family's controls activation, the decline
  gate's K and the D1/control ordinal genes; Growth pinned to its placeholder and disabled. Boxes: D1 Study 8's
  (X 8.0–30.0 %, Y 0.1–5.0 %, stop 3.0–15.0 %, hold 3–30 calendar days, L 20–250, buffer 0.0–6.0 %, P 3.0–20.0 %, W 10–200);
  controls Assignment 2's (d 3.0–25.0 %, hx 6–60 days, g 1.0–15.0 %, K 1–4, r 10–100 %, c 5–250 sessions). Coarse grid for
  broad lanes; fine grid for refinement, moves and neighbourhoods.
- **Cells:** `D.A0 D.A1 D.B0 D.B1 D.C0 D.C1 D.D0 D.D1` — family A (no optional control), B (protective stop), C (stop,
  hold disabled), D (stop, adaptive hold) × the prolonged-decline entry gate OFF/ON. These optional RC 1 / RC 2 controls are
  **existing canonical D1 options** (in every D1 search domain since Assignment 3 and in N/original's D1 books), not new
  rules (brief §3: "Do not add … early-exit/cooldown rules or new toggles" — the D1-protection study's new RC 3 mechanisms
  are absent from this branch). The plain D1 (`D.A0`) is reported as a separate, report-only population **D-A**.
- Identity `riskId2` of the engine quad and canonical controls (symbol-independent: a phenotype is identified by
  (symbol, id)); behavioural equivalence = the funded-lot ledger signature.
- **Equal opportunity:** every cell of every symbol gets the identical budget and the identical seeds.

## 7. Search, budgets and stopping

### 7.1 Broad lanes (independent; every cutoff; every symbol)

One lane = NL0's V-cell schedule on one cell: screen 512 (coarse, structure pinned, strata) → plausibility (centre net > 0,
the centre envelope passes DP1's caps, D1 funded) → promotion 64 → rung 1 (16, centre-first) → **2 base islands × 256**
(population 32, NL0's NSGA-II operators; objectives −centre net, −robust net, p90 marked DD; violation under the policy)
→ extension islands (§7.4) → rung 2 12 × 64 → rung 3 6 × 128 → refinement (robust and profit starts, one pass, $2,000
rule) → shortlist 3. **Seed key = lane key `<cutoff>/D/broad/<cell>/R<r>`, replicates from R101 — the symbol never enters a
seed** (common random numbers across symbols: identical screens, GA streams and neighbourhood draws).

### 7.2 Base replicates and refinement

- Base: 8 cells × **8 replicates** (R101–R108) = 64 broad lanes per symbol and cutoff (P9-MSFT arm D).
- Stage-2 refinement (frozen rule `select.ts refineCells`, from the symbol's qualified broad members only): profit 4,
  robust 4, lower drawdown 2, balanced 2 cells, then coverage (every D1 family, the gate ON and OFF, a protective stop), then
  the remaining qualified cells by best centre net; **quota 8**. Each refined cell gets **8 lanes** (R101–R108) of NL0's
  informed schedule seeded by the cell's ≤ 24 qualified broad members (each + 12 near (1.5) + 12 broad (3) designs; focus
  seeds = the cell's actual-profit and robust-profit members + 64 (0.5) + 64 (1.0)): 4 base islands × 384, extensions,
  rung 2 16 × 64, rung 3 8 × 128, refinement robust / profit / profit-2 (one pass) and focus starts (two passes), shortlist 6;
  fine grid; the cell fixed. A cell with no qualified broad member is not refined; a symbol with none has no refinement.

### 7.3 Replicate rounds (tier 2)

After the base replicates of a symbol at a cutoff and after each round, one more replicate of **every** cell runs iff the
**last** replicate raised the symbol's union of feasible rung-3 and shortlist fits (hypervolume of (−robust net, p90 DD)
against (0, $40,000), best robust net or best centre net) by **> 2 %**, or gave a cell its first feasible fit; at most
**4 rounds**. Each decision is sealed before its lanes run.

### 7.4 Island extension (tier 1) and stopping

After each island a lane runs one more iff (a) it has run fewer than NL0's cap (6 broad; 8 refinement) and NL0's trigger
fired on its last island — hypervolume of (−robust net, p90 DD) against (0, $40,000), best feasible robust net or best
feasible centre net raised by > 5 %, or a new feasible behaviour class; or (b) it has run at least NL0's cap and fewer than
16 islands and a performance component fired. Stop reasons: *triggers not met*; *class trigger only beyond NL0's cap*
(coverage-limited); *extension cap reached* (**budget-bound, not converged**); *resource guard*. If more than 10 % of a
symbol's lanes at a cutoff end *extension cap reached*, or its rounds end *replicate cap reached*, that symbol's search at
that cutoff is labelled **"budget-limited (not converged)"**; no further search is run. Budget exhausted is never
described as convergence; convergence by these local rules is not a global optimum.

### 7.5 Budgets (`budget.ts`; frozen)

- Per-lane deterministic bounds (`budget.ts laneCaps`); per qualified member **650** requested (detailed centre, centre,
  8 stresses, selection 2 × 128, confirmation 3 × 128); per slice subject ≤ 306.
- **Hard ceiling (resource safeguard, never convergence): 250,000,000 requested official evaluations.** A stage launches
  only if the remaining ceiling covers 1.5 × its expected cost and the disk keeps 60 GiB free after its archive. If the
  safeguard stops a stage, the study stops at that checkpoint, labels it resource/operational, reports what was not run
  and never selects from partial results.
- Expected effort (planning only): P9-MSFT measured arm D at 3.69–3.95 M requested per cutoff on one symbol → ≈ 7 × 4 ×
  3.8 M ≈ 106 M before qualification; the pilot's measurement is recorded in the freeze (`expected`).
- Units reported: distinct proposals (centres), requested evaluations, fresh evaluations, archive hits, islands, refinement
  starts and moves, per symbol and cutoff.

### 7.6 Reuse-first decision per symbol (brief §6.1; frozen before any search)

| Symbol | Archived standalone D1 searches found | Comparable? | Decision |
|---|---|---|---|
| COPX | none (never downloaded before 2026-12-02) | — | **NEW_GPU_SEARCH** |
| ITB | none (never downloaded before 2026-12-02) | — | **NEW_GPU_SEARCH** |
| DE | none (never downloaded before 2026-12-02) | — | **NEW_GPU_SEARCH** |
| DIS | none (never downloaded before 2026-12-02) | — | **NEW_GPU_SEARCH** |
| IYT | 61-ETF D1 studies of 2026-10 (`research/d1-robust-pool-discovery`, `d1-standalone-etf-opportunity-audit`, `d1-wide-library-chronological-selection`, `study9-etf-pool-discovery`); Priority 7A's Growth screening (`research/growth-etf-screening`: Growth, not D1) | no: pre-standard CPU engines and families, other windows/splits, $35k or other risk rules, no envelope gates, other objectives and budgets | **NEW_GPU_SEARCH** |
| VGT | Study 8 → Priority 5, Assignment 3's VGT D1 book, the D1-protection campaign (C19–C24) | no: VGT searched jointly with GDX/Growth in a shared slot, $35k ceiling (no PL/BD gates), actual-profit selector, informed lanes with validation-era incumbents | **NEW_GPU_SEARCH** |
| GDX | P8-GDX arm D (standalone D1, C19–C24, GPU), Assignment 3's GDX D1 book, the D1-protection campaign | no: P8-GDX arm D is closest (same engine and schedule family) but used the $35k NL0 control policy, the actual-profit selector, a different seed namespace and budget (P9-MSFT × 3/4), and its selection ran with FULL later opened; the policy change alters the search trajectory itself (feasibility, promotion, hypervolume) so no replay can make it equivalent | **NEW_GPU_SEARCH** |

No archive is reused as a primary baseline; none is replayed. Equal methodological opportunity: all seven run the same
fresh search.

### 7.7 Stage map against NL0 1.0.0 (§4.8)

| NL0 stage | Here | Adaptation |
|---|---|---|
| Independent lanes, replicates per cutoff | per symbol: 8 cells × 8 replicates + rounds, NL0's V-cell schedule | AD1, AD2 |
| Island extension to cap 6 / 8 | tier 1: NL0's trigger to NL0's cap, performance components to 16 | AD2 |
| (none) | tier 2 replicate rounds; stage-2 refinement (8 lanes per refined cell) | AD2 |
| Informed lane (C24) | none (no incumbent lane; AD8) — its budget reassigned to the stage-2 refinement as in P9-MSFT | AD8 |
| Qualification, roles, primary | Q1–Q6 under DP1; robust-profit primary | DP1, AD3 |
| Folds C19 → C21 → C23, sequential verdict | unchanged, per symbol, at $40,000 | AD6 |
| Frozen selection, validation once | frozen candidates; **no validation in assignment 01** | AD7 |

## 8. Robustness instrument (AD4)

One Latin hypercube of u ∈ [−1, 1] over the numeric columns per family (`deriveSeed('multi-security-d1-pool', 'nbhd', …)`),
common random numbers across a cutoff's centres and across symbols; radii: D1 genes Study 8's N1 grid radii (X ±10, Y ±2,
stop ±10, hold ±2, L ±10, buffer ±10, P ±10, W ±20), control genes Assignment 2's (d ±10, hx ±2, g ±10, r ±5, c ±10; K
fixed); clipped to the box widened to include the centre (counted); categorical inputs fixed; inactive inputs untouched;
duplicates dropped. Families: rung 1 / refinement 16, rung 2 64, rung 3 128, **selection 2 × 128** (ranking), **confirmation
3 × 128 = 384** (qualification only). Statistics: median, p10, p90 net; robust = ½ median + ½ p10; p90 / p95 / worst /
worst-10 % mean of each metric; **breach share at the study limits** (marked DD > $40,000; PL, BD > $25,000; Wilson 95 %),
mean excess and worst (report-only, `qualify.ts policyTail`); the instrument's $35,000 breach fields reported as secondary.

## 9. Qualification (per cutoff, symbol and stage; `qualify.ts`)

Gates (all must hold; the pilot's EXP verdict, `src/vg-l0-risk-envelope-pilot/qualify.ts verdictOf`, with arm D's Q6):
**Q1** centre net > 0; **Q2** the centre envelope passes (marked DD ≤ $40,000, PL ≤ $25,000, BD ≤ $25,000; liquidation
basis); **Q3** the unrounded confirmation p90 of each gated metric ≤ its limit; **Q4** confirmation p10 net (unrounded) > 0;
**Q5** at 10 bps per side: net > 0 and the envelope passes; **Q6** the symbol's D1 book funded at the centre. No activity,
concentration, tail or evidence-sufficiency gate. Report-only per member: the eight stresses, the secondary $35,000 verdict,
the policy tail, participation, the detailed training centre (realized / unrealized, conservative net, open lot and its
multiple, open-lot share, occupancy, per-lot MAE, worst realized lot), the risk envelope of every evaluation. A
configuration already qualified at a cutoff keeps its evidence.

## 10. Selection (no evaluation; `select.ts`)

- **Rule (AD3):** among a symbol's Q1–Q6 qualified members, the highest **selection robust net**; ties: lower centre
  banked-capital DD (liquidation), lower centre marked DD, lower centre principal loss (liquidation), canonical id, label.
  No qualified member → **no primary**; the **diagnostic candidate** is the first of the same ordering over all members with
  qualification measured by the number of failed gates (fewest first) — labelled diagnostic-only, never a qualified primary.
- **Roles** (selection families; qualified members): actual-profit (highest centre net; NL0's original order), robust-profit
  (= the primary), balanced (highest selection robust ÷ selection p90 DD), lower-drawdown (lowest selection p90 DD with
  robust ≥ 50 % of the primary's). Pareto set on centre net, centre DD, selection p10, selection p90 DD (reported).
- **Alternates:** the actual-profit, balanced and lower-drawdown holders, then the robust ordering, each kept only if its
  funded-lot ledger differs from every earlier pick; **at most two**.
- **Populations:** **D** (THE procedure, every cell) and **D-A** (plain D1 `D.A0`; report-only, never nominates).
- Each symbol's selection is sealed and committed; the cutoff's selection of every symbol is sealed and **committed before
  the next door opens**.

## 11. Chronology and the consequence (AD6)

- **Fold slices (C19, C21, C23):** after the cutoff's committed selection, every symbol's subjects (the D and D-A primaries
  or diagnostics and the D roles) are evaluated on the next slice (official GPU): the detailed centre, the centre with the
  cutoff boundary, the eight stresses, the selection family 2 × 128 replayed (slice DD breaches at $40,000 and $35,000), the
  session-close series. Label: chronological fold slices inside the development window — previously examined history.
- **Sequential path per symbol:** the fold primaries (C19 → 2020–2021, C21 → 2022–2023, C23 → 2024) chained
  (`src/vg-l0-n-successor/sequential.ts chain`: 5 bps of $100,000 per open lot closed or adopted at a switch; the strict
  drawdown over every exactly observed GPU mark). **Verdict:** supported iff every fold produced a primary, the sequential
  net > 0 and the sequential drawdown ≤ $40,000; else unsupported / chronologically incomplete. The $35,000 status, and the
  worst realized slice lot, are reported beside it. D-A and the role paths are report-only / descriptive.
- **Consequence:** a symbol whose procedure is not supported has a frozen candidate that is **not deployment-qualified
  without an explicit user decision** (standard §1.8 default). Local stability (neighbourhoods) is not chronological
  reliability (§5.4).

## 12. Engineering gates (sealed in `results/engineering/gates.json` before the freeze)

| Gate | What |
|---|---|
| E1 | the acceptance record verified (reproducible rebuild, device); the entrypoint audit clean |
| E2 | every symbol's doors = the canonical formal development path, prefix-causal, splits as expected, regular-session semantics (sessions without a closing-print bar disclosed: they close at their last regular trade, the canonical rule) |
| E4 | CPU/GPU bit-identical parity of every record field (detailed and compact records, lot rows, the risk envelope) on random and box-extreme arm-D configurations × base / a stress / a boundary / 16-boundary series, **every symbol on D19 and D24** |
| E5 | determinism and recoverability (COPX D19 mini lanes): graceful stop + resume, process kill + resume, GPU-server kill (fails closed) + resume, CPU reference — identical |
| E6 | every symbol: disabled books inert; causal data access D19 → D21 → D23 → D24 (boundary equity and lots); accounting (Σ lots = net, net = realized + unrealized, principal ≤ $100,000) |
| E7 | the study's unit tests (incl. the sealed-form regression) and the reused modules' suites (128/128), the project suite (`npm test`, run with the study code in place; `main` `ef0014bc` has 0 failures; here ONE environmental failure — `src/data-partition/tests/datasets.test.ts:501`, the local VGT/GDX canonical files carry the 2026-12-01 appends of branch `research/d1-downside-protection`, whose vintage records are not on this branch — recorded as known with its explanation in `E7-tests.json`), root tsc, eslint of the study code, `research-preflight --all` |
| E9 | the pilot: 64-lane arm-D jobs on D21 (BENCH seeds), one symbol alone and two symbols concurrently — throughput, VRAM, memory; the concurrency decision |

Every official job additionally passes the official gate (purpose, acceptance, server and device, capability coverage of
the reachable domain, smoke kernel, memory, the parity mini-set on the job's own door) and writes an attestation.

## 13. Resources and recoverability

`msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0); every official stage its own transient unit (KillMode=mixed,
no restart). Concurrency: at most **two** symbol jobs at once, and only if the pilot measured ≥ 1.25 × combined throughput
(the decision is recorded in `pilot.json` and the freeze; it never changes a result — seeds derive from lane keys). Results
persist as they arrive (each job's archive, bound to study, job, door pin, code digest and backend); an interrupted job
resumes from its archive (`--resume`); a stage whose record exists refuses to rerun. Completed jobs' archives are compressed
after each symbol-cutoff (`tools/multi-security-d1-pool/jobzstd.py`: zstd, test, restore-and-compare sha256, quick_check,
then removal; logged in `storage/JOB_ACTIONS.jsonl`).

## 14. Stage order and commands (exact commands: `RUN_COMMANDS.md`; chain `chains/chain.sh`, fail-fast)

Per cutoff C19 → C21 → C23 → C24, per symbol: `search --part broad` → `round --k 1…` → `qualify --stage broad` →
`refine-plan` → `search --part refine` → `qualify --stage refine` → `select-symbol` (each sealed record committed); then
`select --cutoff` (committed) → per symbol `slice` → `slices` (committed) → after C23 `sequential` (committed) → C24 training
… → after C24 `freeze-candidates` (committed). Then report-only, non-official exports and diagnostics (§15).

## 15. Report-only analyses and exports (training only; after the sealed records they read; never a selection input)

- **Frozen-candidate replays** (canonical CPU engine, purpose diagnostic, `src/vg-l0-risk-metrics/engine.ts replay /
  toLedger / reconcile` with arm D's options) of every frozen primary, alternate and diagnostic candidate on its symbol's
  D24 door: the full machine-readable trade ledger (entry and exit timestamps UTC and ET, raw and cost-adjusted prices,
  shares, principal, gross and net P&L, costs, interest, reason, calendar days and sessions held, MAE $ / % with timestamp,
  best mark, peak-to-trough giveback, open/terminal flags), annual tables (net, realized, trades, wins, zero-trade years),
  the three canonical downside metrics with peak/trough instants, realized-equity DD, losing streaks, time invested; the
  engine reconciliation must be exact (else the export is withheld and reported).
- **D1 signal/eligibility trace** of every frozen candidate (event format; training only): the D1 book's virtual trades
  (arming / entry decision, fill, exit, reason, continuation) with what each event type means; documented limitations.
- §5.9 items: open-lot share at 2024-12-31 and at each fold cutoff, largest open lot's multiple, per-lot MAE distribution,
  the max-hold-window tail stress on pre-2016 daily data (AD9), the fold primaries' training neighbourhoods on the next slice
  (from the sealed slice records).
- The historical references (AD8).
- No validation-period output of any kind.

## 16. No-go rules and amendments

- No search, selection, threshold, budget or rule changes after a result exists except by an `AMENDMENTS.md` entry that
  states the results in existence and never loosens a criterion that governs them.
- A code change to the closure after the freeze needs a sealed code amendment (`npm run msd1 -- code-amendment`) before any
  official stage continues; a parity failure stops every dependent stage.
- The validation window is never opened in this assignment; no 2025–2026 price is read by any stage or tool.
- Nothing continues into assignment 02.
