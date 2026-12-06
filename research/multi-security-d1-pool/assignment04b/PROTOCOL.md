# MSD1-A04B 1.0.0 — protocol: execution feasibility and COPX capacity (non-official diagnostic)

Study `research/multi-security-d1-pool` (branch `research/multi-security-d1-pool`), assignment 04B. Brief:
`brief/BRIEF.md` (sha256 `d5df24b7730c55a44086518399b11a2ec9720b6a320a6b2b641e29bd28fe5bff`). **Adoption:** optimization
standard version 5.0.0, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (`docs/research/OPTIMIZATION_STANDARD.md`),
scope `diagnostic`, evaluation backend non-official CPU (`STANDARD_ADOPTION.json`; departures DP1 risk caps, DP2 door-file
data pins). This protocol and `MANIFEST.json` are committed and sealed by
`results/protocol-freeze.json` **before any scored scenario** (brief §3.1). Amendments are append-only in
`AMENDMENTS.md`; nothing is revised because a scenario produces an unattractive result.

## 1. Objective, status and evidence category

- **Question.** Can COPX credibly contribute to a $100,000 D1 shared-capital pool when execution is limited by the
  observed minute volume, delays, partial fills and costs; how do the other six books compare on the same basis; what
  should A05 assume. Preserve a COPX-free reference track.
- **Evidence category:** formal historical research, development window only (2016-01-04 → 2024-12-31), **non-official
  CPU diagnostic** (`GPU_POLICY_PURPOSE=diagnostic`). The causal execution model is a **research-only, unaccepted
  diagnostic**: its figures are never official Phase 13 output, never "robust net", never qualification, selection or
  deployment evidence. 0 new official GPU evaluations; no optimization, no search, no new phenotype, no parameter tuning.
- **Nothing is selected.** Every subject is a frozen configuration identity from sealed A03/A04 records (§4). The
  decision for A05 is the owner's; A04B provides evidence and options (§10).

## 2. Data and doors

- Market data: A01's verified byte-prefix door files `research/multi-security-d1-pool/cache/doors/<SYM>-<D>.csv`
  (Alpaca SIP 1-minute OHLCV, raw prices, UTC bar-start times; `data/DOOR_PINS.json`), D24 (through 2024-12-31) for every
  reference replay and the liquidity diagnostics; D21 and D23 only for the fold-chain slices (§6.4). Each door file is
  verified by size, sha256 and last-row time **before** parsing (`src/multi-security-d1-pool/doors.ts verifyDoorFile`);
  canonical session grouping (regular session 09:30–15:59 New York, 12:59 on early closes; the closing print = the first
  trade of the minute starting at the close) and the pinned split ledger (IYT 4-for-1 on 2024-03-07; prices × factor,
  volume ÷ factor, so price × volume is invariant). Every opening is logged in `results/doors.jsonl`.
- **The validation window 2025-01-01 → 2026-10-23 stays sealed**, including for tests, inventories and execution
  models: no FULL door, no read of `data/<SYM>/data.csv` rows or `dataset-report.json`, no parse of a timestamp after
  2024-12-31. Unit tests use synthetic doors only. A03's two disclosed held-out timestamp accesses (vintage checks) are
  preserved as history; A04B does not claim a pristine retrospective holdout.
- The data carry **no quotes, spreads, trade conditions, trade sequence or auction volume**. Minutes without trades have
  no bar; a missing minute is never filled or given volume. The closing-auction volume is not separable in the minute
  bars, so no order uses it (§5.2).

## 3. Engines (reuse, not reimplementation)

- **Virtual (signal) books:** the canonical CPU D1 books exactly as the accepted reference builds them
  (`src/d1-pools/evaluate.ts booksOfPool`: RC 2, cap and emergency paths unchanged; friction = the canonical 5 bps, 11 %).
  They never see funding or execution: every scenario of a subject shares the same virtual books, so signals, stops,
  maximum holds, caps and continuation are the canonical ones. Costs and liquidity act on funded fills only (not A03's
  whole-engine cost stress, which also changed the books' own decisions).
- **Allocator:** runPoolN's policy unchanged (one exclusive slot; a virtual trade can be funded only at its own decision
  from the state known then; same-instant decisions in the lexical tie order; refusals never feed back; no new priority,
  late funding, cooldown or shadow funding).
- **Adapter:** `src/multi-security-d1-pool-a04b/exec.ts runPoolExec`, one code path with two fill models: **legacy**
  (the canonical fills; at $100,000 and 5 bps it reproduces runPoolN and the canonical ledger exactly — §6.1) and
  **causal** (§5). Research-only, never merged into `main`, no change to any accepted file.
- **Risk metrics:** the unchanged canonical functions (`src/vg-l0-risk-metrics/metrics.ts`: `portfolioPath`,
  `strictDrawdown`, `bankedDrawdown`, `realizedDrawdown`, `tradeRisk`) on the replay's ledger. Legacy: identical to the
  official record. Causal: the same definitions on a non-canonical diagnostic ledger (labelled so).

## 4. Reference population (frozen identities; `MANIFEST.json`)

Rows and arms are A04's (`src/multi-security-d1-pool-a04/population.ts`), identities checked against the sealed A04 S1 /
S1-REF job records (centre net and detail hash):

| Group | Rule | Subjects |
|---|---|---|
| G1 | COPX one-book references (A01 P, A1, A2), OFF | 3 |
| G2 | the strongest A03 pool `COPX+DE+GDX+ITB` selected (COPX·A1, DE·P, GDX·A2, ITB·A2): OFF and A04's matched COPX 45-day cap | 2 |
| G3 | the 12 A03 shortlisted pools (selected configuration), OFF + the **A04 best capped arm** | 24 |
| G4 | the 12 predeclared COPX-free reference pools (sealed qualified configuration), OFF + the A04 best capped arm | 24 |
| G5 | one-book references of DE, DIS, GDX, ITB, IYT, VGT (P, A1, A2), OFF | 18 |
| G6 | COPX short-cap high-turnover references on the G2 row: `single:D1:COPX:5`, `common:5` | 2 |
| G7 | VGT capital-release references: `single:D1:VGT:15` on GDX+VGT primary and selected and on every VGT pool of G3/G4 (selected) | 14 |
| G8 | stratified sample: per pool size 2–5 × {COPX, COPX-free}, the first 2 pools by sha256(`MSD1-A04B|stratified|<pool>`) outside the named/shortlist/COPX-free sets; primary-only row, OFF (qualified or not) | 16 |

- **A04 best capped arm (frozen rule):** among the row's capped (common or single), instrumented arms whose sealed Q1–Q6
  verdict is qualified, the highest selection robust; ties → higher centre net, then the canonical identity; none → not
  replaced. It reproduces the brief's named references (G2: `single:D1:COPX:45`, robust $431,295; DE+GDX+ITB+VGT:
  `single:D1:GDX:15`, $346,494). **Post-selection bias:** a best of up to 70 arms on one development path.
- **Fixed N for G6/G7** from A04's report before any A04B outcome: 5 days = the shortest grid cap (A04 §3/§10: 9,931 funded
  COPX cap exits under common:5); 15 days = the VGT single cap with the highest median Δ centre net (A04 §5: +$23,887).
- Union: **100 subjects** (42 with COPX, 58 COPX-free) after merging duplicates (a subject keeps every group label).
- **Fold subjects:** A03's topology-level fold-primary chains (A03 S5-CH: each member's then-selected A01 fold primary
  at C19/C21/C23 on the fold door D21/D23/D24, boundary 2019-12-31 / 2021-12-31 / 2023-12-29) of the 12 shortlisted and the
  12 COPX-free reference pools: **72 fold subjects**. D24-selected winners are never projected backwards as out-of-sample.
- **Representative stress subset:** COPX one-book P; the rank-1 shortlisted pool of each A03 category (COPX+DE+ITB,
  COPX+ITB+IYT+VGT, COPX+DE+GDX+ITB, COPX+DE+GDX+VGT; selected, OFF); COPX-free: DE+GDX+ITB+VGT, DE+GDX, DE+DIS+ITB
  (selected, OFF) and GDX one-book P. **Exports** (order timelines, lot details): `main.ts EXPORT_SUBJECTS` ×
  `EXPORT_SCENARIOS`.
- Every topology has 1–5 distinct known books (`doors.ts admitSymbols`, checked before any data access; the adapter
  refuses more than five books). No 6- or 7-book replay exists anywhere.

## 5. The causal execution model (specification)

### 5.1 Instants and clocks

- Unix seconds; minute bars are stamped at their start `T` and span `[T, T + 60)`. A D1 decision is made at the close of
  a completed minute: `dT = T_signal + 60` (a minute boundary; asserted).
- **Scheduled regular-session minutes** (`clock.ts`): clock time between each session's 09:30 New York open and its
  scheduled close (16:00; 13:00 on early closes); overnight, weekends and holidays do not count; minutes without a bar do.
  `advance(t, m)`: the instant after m scheduled minutes from t (a t outside a session starts at the next open; a t equal
  to a close belongs to the next session).

### 5.2 Order lifecycle (states: accepted → pending → held → liquidating → closed; or cancelled)

1. **Acceptance.** At a granted decision (`dT`), an entry order for the book's **target notional** is accepted and the
   shared slot is **reserved from that instant** (no other book can be funded until the order ends without fills or the
   last share is sold). Target: $100,000 for every book except COPX under the size axis ($25k/$50k/$75k/$100k); the
   remainder of the $100,000 stays idle (no splitting, no other book funded beside it).
2. **Release.** `release = advance(dT, L)` (L = entry latency, scheduled minutes). L = 0 means the first causally
   eligible interval: the first bar **starting at or after the decision instant** — never the signal bar, whose close
   caused the decision (the canonical "first trade after the decision" bar).
3. **Entry fills.** At each bar j of the book's symbol with `release ≤ T_j < deadline`: shares_j = min(remaining target
   ÷ buy price, p × volume_j); buy price = proxy_j × (1 + c). The fill is accounted at the **bar's end** (`T_j + 60`):
   it is known only then, and decisions stamped at or after it see it. Fractional shares (the research convention); the
   last tranche takes exactly the remaining principal. Zero-volume minutes and minutes without a bar give nothing; there
   is no fill across a gap (a missing bar is skipped, the next bar's own price applies). The closing print is never used.
4. **Deadline.** `deadline = advance(release, W)` (W = 15/30/60 scheduled minutes; or the close of the release's session
   for "session"); a bar is eligible if it **starts before** the deadline. At the deadline the unfilled remainder is
   cancelled: no fills → the order ends (`expired-unfilled`) and the slot is free; a partial position is **kept**
   (`expired-partial`) and follows its virtual trade's exit — unless the minimum-fill stress applies (5.2.7).
5. **Exit trigger.** The funded position exits when, and only when, its virtual trade exits (the canonical stop, maximum
   hold, unconditional cap, emergency, buffered-loss exit — reason kept). The trigger is known at the **end of the virtual
   exit's minute** (`T_x + 60`; for a closing-print exit, the close). Conservative by at most one minute for exits whose
   decision preceded their fill minute (opening maximum-hold/cap exits, buffered losses); the canonical stop fill inside
   its own minute is not assumed. If the entry is still live at the trigger, its remainder is cancelled
   (`cancelled-by-exit-partial` / `-unfilled`); a bar's entry fill stands when the trigger falls at that bar's end.
6. **Liquidation.** Released at `advance(trigger, Lx)`; at each subsequent bar: sold_j = min(remaining shares, px ×
   volume_j) at sell price = proxy_j × (1 − c); accounted at the bar's end. It continues across sessions and gaps until
   flat; it is **never dropped** and never forced beyond the participation limit. Open at the door's end: terminal
   unresolved exposure, marked at the last close and reported separately (liquidation carryover = a liquidation crossing a
   session close).
7. **Minimum fill (stress only).** At the deadline, a partial position below `minFill × target` is liquidated (released
   `advance(deadline, Lx)`; reason `minimum-fill liquidation`): a causal decision at the deadline, no fill is undone.
8. **Decisions while the slot is reserved** (pending, held or liquidating — including the book's own liquidation) are
   refused (`slot occupied`, occupant named). No queue, priority or late funding.
9. **Same-instant convention:** fills of the bar ending at u, the deadline at u, the exit trigger at u and a minimum-fill
   liquidation at u are applied before decisions stamped u; ties between books' decisions keep the lexical tie order.
10. **Holding cap / maximum hold time origin under partial entries:** the virtual entry-fill session (canonical; the cap
    is a virtual-book rule, unchanged).

### 5.3 Prices, costs, interest and accounting

- **Price proxy** (raw, before cost): **OHLC4** = (open + high + low + close) ÷ 4 of the fill bar (core: an interval-price
  proxy for a participation order spread over the minute; not a VWAP, which the data cannot give). Stresses: **open** of
  the fill bar; **adverse** (buys at the bar high, sells at the bar low). Explicit cost c per side on every funded fill
  (core 10 bps; stresses 5/20/50, COPX-only or every book). No separate stop slippage (the delayed fill price replaces it);
  no double counting: the proxy difference vs the virtual raw price ("price-proxy slippage", delay + proxy) and the
  explicit cost are reported apart.
- **Interest:** 11 % simple annual on each tranche's outstanding principal, calendar days between **session dates**
  (the canonical basis; intraday holding accrues nothing, as canonically). Exits repay every tranche pro rata; the final
  exit repays the rest exactly. Marks: pnl = realized + shares × price − outstanding principal − accrued interest at every
  minute close of the held symbol while shares are held and at every session close; liquidation basis = pnl − shares ×
  price × c. The legacy fill model reproduces the canonical expressions bit for bit.
- **Risk:** marked DD = `strictDrawdown` of the portfolio path; banked DD and principal loss on the liquidation basis;
  limits re-40-25-25@1.0.0 in dollars ($40,000 / $25,000 / $25,000, value ≤ limit passes) on the unchanged $100,000 pool;
  $35,000 marked DD reported as a secondary diagnostic. Delayed or partial liquidation can exceed a stop's price and a risk
  limit: reported, never forced. A smaller COPX size is never scaled back up to $100,000.

## 6. Stages and the scenario matrix (frozen; `src/multi-security-d1-pool-a04b/scenarios.ts`)

### 6.1 B0 baseline (no model outcome; before the freeze)

For every subject: (a) the canonical CPU replay (`evaluatePoolDetail`) hashes to A04's sealed official detail hash
(`figures.detailHash`, bit-exact); (b) the adapter's **legacy** fill model equals runPoolN and the canonical ledger
**exactly** (`identity.ts`: every lot, fill, funding decision, decision counter, session close, ledger mark, the minute DD
with its instants, banked DD and principal loss on both bases). For every fold subject: the adapter's legacy slice net,
slice DD, boundary equity and whole-run net/DD/lots equal A03's sealed S5-CH figures, and the legacy identity holds on the
fold door. **Any mismatch stops A04B** (no scored scenario).

### 6.2 Main matrix (every reference subject)

| Family | Mode | Scenarios | Purpose |
|---|---|---|---|
| CANON | legacy, $100k, 5 bps | 1 | canonical identity (= A04's sealed centre net, checked per subject; stop on mismatch) |
| LEG-c10-S{size} | legacy, 10 bps, COPX target size | 4 | cost and size effect at canonical timing and prices (no liquidity limit) |
| UNB-S{size} | causal, p = ∞ | 4 | **unbounded diagnostic comparator**: timing + proxy, no volume limit — never a realistic qualification |
| CORE-S{size}-P{p}-L{L} | causal | 4 × 3 × 2 = 24 | sizes 25/50/75/100k × p ∈ {5, 10, 20} % × L ∈ {0, 5}; W = 60, c = 10 bps, OHLC4, exit p and L = entry |

COPX subjects: 33 scenarios; COPX-free subjects: 9 (the size axis is void; only the $100k members). The core rules apply
to every book (a COPX-only constraint would be unfair); the size axis to COPX only.

### 6.3 Stress matrix (the representative subset; COPX at $100k and $50k unless stated)

1 % participation (4 sizes); latency 1 and 15 (entry and exit); windows 15, 30 and the rest of the session; costs 5 (all),
COPX 20 and 50 (others 10), 20 and 50 (all); exit participation 1 %; exit latency 15; adverse and open proxies; minimum
fill 50 % with W 60 and 15; the **joint adverse stress** (p 5 %, L 15, W 15, 20 bps, adverse proxy; 4 sizes). COPX
subjects 40 + CANON; COPX-free 16 + CANON.

### 6.4 Fold matrix

CANON (reconciled with A03 per fold, stop on mismatch), CORE-S100k-P10-L0, CORE-S50k-P10-L0 (COPX pools),
CORE-S100k-P5-L5, on each fold subject's door with the slice figures after the boundary close (slice net; slice DD reset
at the boundary close). Labelled: then-selected fold primaries on pinned chronological slices; a diagnostic of A03's
chains under execution assumptions, not a new chronology method (A04C).

### 6.5 Counts and budget

Main 1,908 (42 × 33 + 58 × 9) + stress 273 (5 × (40 + 1) + 4 × (16 + 1): each stress subject also replays its own CANON
as the displacement reference) + fold 252 (12 × 3 × 4 + 12 × 3 × 3) = **2,433 replays** (`MANIFEST.json counts` is
authoritative). **Bounds:** ≤ 5,000 full
diagnostic replays and ≤ 8 h cumulative replay wall-clock (brief §5), whichever first; the runner refuses a subject whose
scenarios would exceed either (`main.ts guard`). **Pilot first** (three subjects: G2 OFF, DE+GDX+ITB+VGT OFF, COPX P —
their main matrix, sealed as the stage's first records): measured runtime and storage project the full matrix; if a
projection exceeds a bound, the frozen priority order is main (G2, G3, G4, G1, G5, G6, G7, G8) → stress → fold, and the
missing coverage is reported; a stop for a revised budget if the main matrix of G1–G4 cannot fit.

## 7. Per-replay outcomes (`metrics.ts summarize`)

Net, realized, unrealized, marked/banked/realized DD, principal loss (both bases), risk-qualified (dollar caps), $35k
secondary, lots/wins/losses, interest, costs, price-proxy slippage (entry/exit), orders and their end states, fill-rate
distribution, filled vs target principal, minutes to first and to full fill, exit delay (minutes, sessions), liquidation
carryover, decisions/grants/refusals, sessions held and reserved (time in market, slot reservation), principal-days and
net per $1M principal-day (utilization-adjusted, never annualized as a promise), turnover, annual marked and realized
P&L, per-book figures (contribution, fills, slippage), displacement vs the subject's CANON funded set (lost/new funded
virtual trades by book), terminal exposure, pending orders at the end, the three worst-slippage lots' timelines, fold
slice figures. Exports: every order's timeline and every lot's tranches and exit fills for the export cases.

## 8. Liquidity diagnostics (descriptive; brief §2)

- **Inventory** per symbol, by year and by development slice (2016–19, 2020–21, 2022–23, 2024): sessions, early closes,
  sessions without a closing print / without regular bars, scheduled and active minutes, coverage, missing-minute share,
  zero-volume bars, daily dollar volume, dollar volume per active and per scheduled minute (p10/median/p90/p95/max),
  absolute overnight gap (bps).
- **Decision-level capacity** on the same basis for all seven symbols: every distinct decision of the symbol's three A01
  frozen phenotypes as standalone books: order ÷ observed dollar volume of the canonical entry and exit minutes for
  $25k/$50k/$75k/$100k (p10/median/p90/p95; shares above 100 %, 20 %, 10 %, 5 %; fills without a regular minute bar);
  dollar volume of the next 1/5/15/30/60 scheduled minutes after the decision (**retrospective, not decision-time
  information**); time to fill at 5/10/20 % participation (OHLC4 dollars) for entries from the decision and exits from
  the trigger (censored after 10 sessions), sessions crossed, and the proxy price move during execution vs the virtual
  price; by year, slice and a causal volatility regime (trailing 20-session close-to-close volatility known before the
  session; terciles of the symbol's development sessions). Distinct decisions and role-decisions are both counted.
- **Funded-entry audit** (§8.3 of the runner): every canonical funded lot of every reference subject with a traceable
  identifier (subject, lot, book, virtual trade id, entry minute): entry/exit minute and session dollar volume; origin =
  A03 original (OFF) / capped arm also funded uncapped / **A04 cap-added or moved**. Reproduction: the per-lot fill-minute
  dollar volumes of A03's `copx-liquidity.csv` (shortlist) and A04's `entries-reference-rows.csv`, and their medians
  (A03 3.3–11.2×; A04 4–17×), are recomputed from the same lots; discrepancies reported.

## 9. Verification

Unit tests (`src/multi-security-d1-pool-a04b/tests/a04b.test.ts`, synthetic doors only): clock; topology refusals (0, 6, 7,
duplicates, unknown); legacy = canonical on random 1–5-book pools with emergency and cap modes; zero volume; partial entry
and cancel; partial exit; gap/holiday; order spanning sessions; stop while the entry is pending; adverse liquidation; no
fill; expiry; blocked competing decision; own-liquidation refusal; no overlapping slots; latency/window boundaries;
unbounded comparator; minimum fill; deterministic replay; interest/principal/fee conservation; **future-data mutation**
(every bar after an instant ×1.3 in price and ÷7 in volume changes no decision, fill or mark before it). B0 (§6.1) on
real doors. Seals (`results/seals.jsonl`), A01–A04 seals and checksums unchanged, the Phase 13 record and binary
verified, seal-protect, door log (no door after 2024-12-31), topology, storage (§11). Full `npm test` is not run (it reads
held-out rows; memory note); the targeted suites are.

## 10. Reporting and the feasibility rubric (report-only; declared before outcomes)

- **Assumption tiers:** optimistic upper bounds = CANON, LEG, UNB and CORE at 20 %; **central** = CORE at 10 % (L 0 and
  5); **conservative** = CORE at 5 % with L 5, ST-P1 and ST-JOINT.
- **Fillability per symbol and size s** — computed on the **one-book references** (G1 for COPX, G5 for the other six: the
  orders of the three frozen phenotypes' books P, A1, A2, each funding every decision its own slot allows; the same basis for
  all seven symbols; role orders, with distinct decision instants reported beside them): FR = Σ filled principal ÷ Σ
  target; FULL = share of orders filled to target; CARRY = share of completed liquidations crossing a session close (the
  virtual exit and the last sale in different sessions); NONE = share of orders ending without fills. The COPX orders of
  the pooled COPX subjects (G2, G3, G6–G8) are reported beside it, deduplicated by decision instant and outcome.
- **Labels per size (research classification, never a capacity certificate):** *supported by the minute-bar evidence* if,
  under the conservative CORE-S{s}-P5-L5, FULL ≥ 90 % and CARRY ≤ 10 %; *partially supported* if, under the central
  CORE-S{s}-P10-L0, FULL ≥ 50 % and CARRY ≤ 33 %; otherwise *not supported*. The same labels are computed for every other
  book at $100k (comparable controls).
- **Economics:** the strongest COPX pools vs the COPX-free track under the same scenario (same denominator: the $100,000
  pool; actual nominal scenario net, never "robust net"); the canonical baseline beside it. Daily dollar volume or a
  fixed-cost stress never establishes capacity; no production recommendation. The A05 decision options (brief §4) are
  presented with their evidence and trade-offs for the owner.

## 11. Storage, resources and stop conditions

- Storage preflight (`tools/storage/storage_preflight.py`, 100 GiB reserve, 120 GiB warning) with the pilot-measured
  estimate before the full matrix; the runner checks free space before every subject (stop ≤ 100 GiB). Expected outputs
  are small (records and exports ≪ 1 GiB); A03's 35.1 GB datasets and every earlier archive are untouched.
- Every long command runs in a transient systemd user unit inside `msd1.slice` (MemoryHigh 44G, MemoryMax 48G,
  MemorySwapMax 0); one diagnostic process at a time; CPU only; no GPU process.
- **Stop** (checkpoint, report, no silent retry, no weakened gate) on: B0 mismatch; a CANON ≠ A04/A03 sealed figure; a
  budget bound; the storage reserve; a door after 2024-12-31 or any held-out access; an unsupported topology; a material
  semantic ambiguity. Failed attempts and negative evidence are preserved.

## 12. Deliverables

`SUMMARY.md`, `PROTOCOL.md`, `MANIFEST.json`, `AMENDMENTS.md`, `STANDARD_ADOPTION.json`, `RUN_COMMANDS.md`, `REPORT.md`,
`VERIFY.md`, `NEXT.md`, `results/` (sealed records, ledger, door log, liquidity, audit, exports, analysis CSV/JSON),
`evidence/`, `CHECKSUMS.sha256`, the handoff ZIP (`bundle/`). Code: `src/multi-security-d1-pool-a04b/`, tools
`tools/multi-security-d1-pool/a04b/`. Reports are written analysis, Markdown tables and machine-readable results only
(CLAUDE.md standing preference; the brief's "plots where useful" is not an explicit request for a visual, so none are made).
