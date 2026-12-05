# Protocol MSD1-A02 1.0.0 — Multi-security D1, assignment 02: opportunity complementarity, holding-time and Phase 12 adoption preparation (diagnostic)

- **Study:** `research/multi-security-d1-pool` (MSD1), assignment 02. Diagnostic sub-study directory
  `research/multi-security-d1-pool/assignment02/` (this protocol, its own `STANDARD_ADOPTION.json`, results and reports).
- **Brief:** `assignment02/brief/BRIEF.md` (revision 2026-12-05; sha256 `770cd43f7dae45fd469aed9e128a0526bbbbe2b621280607c2f5d0d1ecb3a172`).
- **Standard:** `docs/research/OPTIMIZATION_STANDARD.md` version **5.0.0**, sha256
  `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (read in full 2026-12-05). Scope **diagnostic**: no
  search, no selection, no qualification, no official evaluation (§0.1, §9.1). Assignment 01 keeps its own frozen protocol
  (`../PROTOCOL.md`, sha256 `a2554e6d…`), its pinned standard 5.0.0 and every sealed record; nothing here amends them.
- **Research date range:** R1 (`config/research/date-ranges.json`); this study's validation end is **2026-10-23**
  (study-specific, A01 AD7; R1's global end 2026-10-30 is unchanged). Assignment 02 never opens the validation window.

## 1. Questions (descriptive only)

1. Is the merged branch (main `b047017c`: GPU Phase 11/12, N/emergency) behaviourally identical to assignment 01 with every
   new feature OFF (emergency OFF; there is no unconditional maximum hold)? Does the Phase 12 pool path reproduce each frozen
   candidate when the legacy VGT-named slot is mapped to `D1:<SYM>`?
2. How do the seven symbols' frozen standalone opportunity streams coincide, overlap and contend in time (pairs, both
   directions, every 3 × 3 role combination; cross-sectionally over the seven independent traces)?
3. How long do frozen lots hold, how much capital-time do long tails occupy, and what competing opportunities fall inside
   them (input to the later unconditional maximum-hold design)?
4. What does existing evidence say about the chronological weakness and the execution risk (COPX liquidity)?
5. What exact, verifiable Phase 12 adoption inputs does assignment 03 need (112 pools, ≤ 5 books)?

No question here is answered by a pooled profit. The study never computes, reports or ranks the pooled net of any
multi-book pool.

## 2. Hard limits (brief, authoritative)

- **At most five distinct books per pool** in every topology, manifest, replay, test, screen or design. No six- or
  seven-book configuration, even on the CPU, and no batching of a larger pool. Cross-sectional statistics over the seven
  independent standalone traces are not a pool (no shared capital, no allocation).
- No official evaluation; no `openOfficialGpuSession` for any candidate; no new search; no change to a phenotype, a risk
  definition, the engine or any trading semantic; no unconditional-hold implementation; no emergency ablation.
- Data: development only. CPU diagnostic replays read only the A01 pinned door files D19–D24 (byte prefixes through
  2019-12-31 … 2024-12-31), each verified (size, sha256, last row) before parsing; every opening is appended to
  `assignment02/results/doors.jsonl`. No byte after 2024-12-31 is parsed. (Hash-only checks of the 2026-10-23 prefix pins
  read bytes for a digest and never parse a price.)

## 3. Inputs (sealed A01 records; never modified)

`frozen_candidates.json` (`1ada4ff8…`), `trades/`, `signals/`, `annual/`, `results/diagnostics/exports.json`,
`results/selection/<cut>/<SYM>.json`, `results/slices/<cut>/<SYM>.json`, `results/sequential.json`, `robustness/`,
`DATA_AUDIT.json`, `data/DOOR_PINS.json`. Their hashes are verified against A01's `CHECKSUMS.sha256` before use.

## 4. Stage S4 — disabled-mode baseline and Phase 12 mapping (CPU diagnostic, D24)

For each of the 21 frozen candidates (exact `cfg`, identity (symbol, `riskId2`)):

- **L (legacy path, merged code):** A01's replay (`src/vg-l0-risk-metrics/engine.ts` `replay` with arm D's options, the
  symbol in the VGT-named slot), its ledger and `reconcile` (fail closed).
- **P (Phase 12 path):** a ONE-book D1 pool, topology `[D1:<SYM>]`, `d1['D1:<SYM>'] = cfg.d1.VGT`,
  `controls['D1:<SYM>'] = cfg.controls.books['D1:VGT']`, `emergency = null` (OFF), default friction (5 bps per side,
  11 %), fractional shares, no blackouts, `d1Arm` default; `src/d1-pools/evaluate.ts` on a pool door built from the same
  verified D24 sessions.
- **Comparisons (zero tolerance):** L's exported trade and signal fields, formatted exactly as A01 formatted them, equal
  A01's `trades/<SYM>-<role>.csv` and `signals/<SYM>-<role>.csv` cell for cell; L's record net, DD and lot count equal the
  sealed GPU centre; P's funded lots and virtual trades equal L's field for field (IEEE-754 equality; the book label
  excepted); P's record net, DD and lots equal the sealed centre; P's envelope (BD and PL, both bases) equals the sealed
  envelope within A01's relative 1e-9; P evaluated twice gives an identical record (determinism).
- **Outcome rule:** any difference is a blocker to migration (brief §5), reported with its fields; never relabelled.

## 5. Stage S5 — opportunity complementarity (trace sweeps; no allocation profit)

**Units.** An *opportunity* is a `decision` event of a book's trace (A01 `signals/`), identified by (symbol, role, trade
id); in a standalone D1 book each decision maps to exactly one lot (verified). Its *kind* is deep or continuation. Its
*virtual interval* is the closed interval [decision instant dT, final exit fill instant xT]; a lot open at the window end
is *censored* at the 2024-12-31 close (21:00Z) and reported separately. Rationale (the accepted allocator,
`src/d1-pools/pool.ts` `runPoolN`): a grant reserves the slot at dT; the slot is free only after the final exit fill;
decisions stamped at an instant are decided before that instant's exits (`decideUntil(T)` precedes `exitsAt`), so a
decision at xT is still blocked. Identical decision instants are resolved by the tie order (baseline: lexical by symbol,
COPX < DE < DIS < GDX < ITB < IYT < VGT; reported separately as *exact ties*).

**Sessions.** The common NYSE calendar of the D24 doors (2,264 sessions, verified identical across the seven symbols
including session and close times). A lot is *virtually active* in every session from its decision session to its exit
session (inclusive; to the last session when censored). A ±w window is |session index difference| ≤ w.

**Coincidence (both directions).** For an ordered pair (A, B) and w ∈ {exact instant, same session (w = 0), ±1, ±3, ±5}:
`matched(A→B, w)` = number of A decisions with at least one B decision within the window (each A decision counted once);
rate = matched ÷ #A decisions. Symmetric: decision-session Jaccard |S_A ∩ S_B| ÷ |S_A ∪ S_B| (w = 0) and the symmetric
matched share (matched(A→B, w) + matched(B→A, w)) ÷ (#A + #B) for every w; the independence benchmark is
|dilate_w(S_B)| ÷ 2,264 (share of sessions within w of a B decision). Broad windows are labelled "nearby", never "collision";
only exact instants are collisions.

**Contention (both directions).** `blocked(B|A)` = B decisions whose dT lies in some A virtual interval (with dT_B = dT_A
reported as an exact tie, contended only when A precedes B in the tie order; both counts given); also B entry fills inside A
intervals. Normalizations: ÷ #B decisions and ÷ A's virtual-active sessions. Overlap exposure: sessions in which both books
are virtually active; neither / A only / B only / both session counts; calendar seconds of interval intersection.
Cross-sectional: per session, the number of the seven independent standalone traces that are virtually active (0…7) —
descriptive, NOT a seven-book pool.

**Attached outcomes.** Each contended B decision carries its original standalone lot net (realized; marked when censored).
Reported: counts positive / negative / zero, sums of positive and negative, net, quantiles, censored separately. These are
**counterfactual opportunity proxies, not attainable pooled P&L or proven losses**; an opportunity contended by several
blockers is listed under each (never summed across blockers or pairs).

**Delayed-entry availability.** For each contended B lot: whether B's virtual interval is still active after the blocking A
lot's exit (xT_A < xT_B), and the remaining B sessions/days. Availability only: the accepted allocator has no late entry
(funding only at dT); a late-funded trade would have another price, P&L, MAE and stop — none is inferred.

**Funded occupancy (timing only).** Because refusals never feed back into a book, the accepted allocation's grant/refusal
sequence is a deterministic function of the books' (dT, xT, tie order). The study computes it from the traces for pairs and
for the 112 groups (timing and counts only: granted/refused decisions per book, funded-occupied sessions), and verifies the
emulator against the CPU reference `runPoolN` funding log on a predeclared verification set (§4 doors; pools: the first k
symbols of the lexical order for k = 2…5, with the lexical and the reversed tie order; plus every pair of primaries with the
lexical tie order). **No pooled net, drawdown or profit of any multi-book pool is computed into an output or report**; the
verification compares funding decisions and lot identities only.

**Roles.** Primaries: all 21 unordered pairs, 42 ordered measurements. All 3 × 3 role combinations per pair (189 unordered
phenotype pairs); per pair the min / median / max over the 9 combinations of each key metric; a relationship is *consistent*
when its direction (A blocks B more than B blocks A, or the reverse) is the same in all 9 combinations.

**Annual and folds.** Annual counts per year. Folds: the then-selected fold primaries (C19 → 2020–21, C21 → 2022–23,
C23 → 2024; exact `cfg` from the sealed selection records) are replayed on the CPU on D21 / D23 / D24 (continuous from
2016-01-04, exactly A01's slice runs) to obtain timestamped traces; each replay must reproduce the sealed slice record
(slice net, slice DD, lot count and lot dates/nets) or the fold is marked unavailable. Within each slice the pairwise
coincidence/contention is computed on the slice's decisions; lots carried into the slice are flagged *carried*, never new
observations. The frozen C24 primaries restricted to the same slices are in-sample descriptive only.

**Groups (3–5 and pairs).** For all 112 pools of 2–5 primaries: union of decision sessions, sessions with ≥ 1 / ≥ 2 active
virtual books, mean active books, the complementarity index CI = |union of virtually active sessions| ÷ Σ members' virtually
active sessions (1 = no overlap), the share of member decisions inside another member's virtual interval, and the emulated
refused share (timing only). **Predeclared descriptive ordering (not a ranking of profitability):** within each size, by
CI descending, then the refused share ascending, then the lexical symbol list. Every examined group is published; the
original brief's seven prioritized pools are kept as historical hypotheses with their positions. Standalone profit sums
are never used to order groups.

## 6. Stage S6 — holding time and unconditional-cap diagnostics (design input only)

Per frozen phenotype: hold in calendar days from the entry fill date to the final exit date (censored lots to 2024-12-31,
separately): count, mean, median, p10/p25/p75/p90, max, the share > 5/10/15/20/30/45/60/90/120/180 days; capital occupancy
(lot-sessions); profit concentration by hold bucket; MAE by bucket. For each cap C in {5, 10, 15, 20, 30, 45, 60, 90, 120,
180}: lots beyond C (wins/losses), the remaining days and sessions beyond C, other primaries' decisions inside those tails,
and a **path diagnostic** mark at C: the lot's value if exited at the first regular-session open on or after entry date +
C calendar days (raw first-minute open × (1 − 5 bps), interest accrued to that date), only for lots still open at that
instant. Labelled "path diagnostic, not a capped backtest": a capped run changes the virtual state, re-entries, emergency
recovery and funding, which no trace can show.

## 7. Stage S7 — chronology and execution (existing evidence)

From the sealed fold, sequential, annual and lot records: per symbol the failure mode (net loss / DD breach), slice lot
counts, the share of training net from 2020 and from the largest lot, the dispersion of the fold primaries' cells. Execution:
training-only liquidity from `DATA_AUDIT.json`, plus per-lot participation ($100,000 ÷ the session's regular-session dollar
volume on the entry and exit sessions; the entry/exit minute's dollar volume) computed from D24 bars. No fill model is
implemented.

## 8. Stage S8 — assignment 03 preparation (no evaluation)

The candidate manifest (112 pools; categories; tie orders; counts 112 / 9,072; per pool `topologyId`, `poolDomainHash` of
the fixed-primary, emergency-OFF domain, the pool door pin of a D24 pool door), the draft amendment and the guardrail tests
(sizes 0 / 6 / 7, duplicates, unknown tickers, invalid tie permutations refused before evaluation). Door and domain hashes
are computed only from development doors.

## 9. Resources

CPU diagnostic replays run in transient systemd units in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0;
`tools/multi-security-d1-pool/launch.sh`), `node --no-maglev`, `GPU_POLICY_PURPOSE=diagnostic`. No GPU job is run.

## 10. Amendments

Append-only in `assignment02/AMENDMENTS.md`.
