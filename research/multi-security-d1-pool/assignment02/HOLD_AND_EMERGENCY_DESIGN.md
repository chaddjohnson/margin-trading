# MSD1-A02 — Unconditional maximum hold and per-book emergency protection: diagnostic evidence and design for later assignments

**Status: DESIGN ONLY.** Nothing here is implemented, optimized, evaluated officially or adopted. The unconditional maximum
hold is to be implemented and freshly accepted in A04. The emergency ablation runs no earlier than A05 (an A03 sub-arm only
if authorized). Each needs the user's separate authorization. Evidence is training-only (2016-01-04 → 2024-12-31), from the
frozen A01 ledgers and A02's path diagnostics (`results/hold/`). It is descriptive, not a capped backtest.

## 1. What the existing rules do (verified in source)

| Rule | Source | Semantics |
|---|---|---|
| Conditional maximum hold (legacy) | `src/app/allIn-trailingBuy-episodeLatch.ts` `evaluateSessionExit` | `daysHeld = (session date − entry-fill session date)` in calendar days. At a session open with `daysHeld ≥ maximumHoldDays`, the lot exits at the opening trade **only if `profitAt(open) < 0`**. A profitable lot runs on to its trailing stop. |
| Adaptive hold (RC 1/RC 2) | `src/d1-risk-controls/exit.ts` `holdAt` | The base days are replaced by `extendedDays` once the post-entry high reaches the progress price (latched). The same break-even condition applies. |
| Disabled hold (cells C0/C1) | `holdAt` → `Infinity` | There is no maximum-hold exit. A losing lot is bounded only by the protective stop. |
| Trailing stop | episodeLatch | Active only when a fill at the stop would be profitable after interest (`isStopActive = profitAt(stop) > 0`). |
| Post-exit handling | `src/multi-etf-allocator/shadow.ts` `close` → `machine.onExit` | Every exit opens the **continuation window** if its net is > 0 (`postExit` on). A losing exit feeds the decline gate's loss episode (`src/d1-risk-controls/book.ts`). |
| Emergency stop window | `src/d1-gdx-emergency-protection/book.ts` | Active from the fill through every session with calendar age ≤ H(s) = `holdAt(s)`. **For a hold-disabled book H = ∞, so the emergency stop is active for the lot's whole life.** This affects VGT P/A1/A2 and COPX A1. |

Consequence: by construction, **the long holds are winners**. The conditional hold removes losers at the hold date, and
the trailing stop never sells below break-even, so a lot still held after its maximum hold is profitable at the open.

## 2. Holding-time evidence (frozen candidates; `results/hold/profiles.csv`, `caps.csv`)

Closed-lot holding days of the primaries (censored lots reported separately):

| Primary | Lots | Median / p90 / max days | Share > 30 d | Share > 90 d | Share > 180 d | Net share of lots held > 90 d |
|---|---:|---|---:|---:|---:|---:|
| COPX | 86 (1 open) | 10 / 23 / 42 | 4 % | 0 % | 0 % | 0 % |
| DIS | 21 | 20 / 35 / 49 | 24 % | 0 % | 0 % | 0 % |
| IYT | 27 | 10 / 59 / 89 | 22 % | 0 % | 0 % | 0 % |
| GDX | 48 | 5 / 46 / 108 | 25 % | 2 % | 0 % | 7 % |
| ITB | 23 | 17 / 146 / 447 | 39 % | 13 % | 9 % | 60 % |
| DE | 9 | 24 / 169 / 329 | 33 % | 22 % | 11 % | 75 % |
| VGT | 8 (1 open, 154 d) | 150 / 235 / 323 | 86 % | 71 % | 14 % | 94 % |

So there are two groups. **Short-hold books** (COPX, DIS, IYT, GDX) almost never exceed 60 days. **Long-tail books** (ITB,
DE, VGT) earn most of their net from lots held more than 90 days. VGT's primary (cell C0, no maximum hold) is invested 37 %
of all sessions with 8 lots.

**Path diagnostic at a cap.** For each lot open past entry + C days, it marks the exit at the first regular-session open on
or after that date. The fill is the raw first-minute open × (1 − 5 bps), with interest to that date. Lots still open at
2024-12-31 are censored. Only lots that the cap would actually cut are counted:

| Primary | Cap | Lots cut (closed winners / losers / censored) | Original net of those lots | Path mark at the cap | Difference | Other primaries' decisions inside the cut tails |
|---|---:|---|---:|---:|---:|---:|
| ITB | 30 d | 9 (9 / 0 / 0) | $186,128 | $104,047 | −$82,081 | 38 |
| ITB | 90 d | 3 (3 / 0 / 0) | $114,286 | $46,720 | −$67,567 | 22 |
| DE | 30 d | 3 (3 / 0 / 0) | $158,365 | $51,167 | −$107,197 | 28 |
| DE | 90 d | 2 (2 / 0 / 0) | $143,054 | $66,523 | −$76,532 | 13 |
| VGT | 30 d | 7 (6 / 0 / 1) | $124,261 | $39,252 | −$85,009 | 68 |
| VGT | 90 d | 6 (5 / 0 / 1) | $117,779 | $93,253 | −$24,526 | 29 |
| GDX | 30 d | 12 (12 / 0 / 0) | $172,617 | $163,728 | −$8,889 | 11 |
| GDX | 60 d | 4 (4 / 0 / 0) | $64,144 | $79,233 | +$15,089 | 3 |
| IYT | 60 d | 3 (3 / 0 / 0) | $48,097 | $61,803 | +$13,706 | 1 |
| COPX | 30 d | 3 (3 / 0 / 0) | $27,956 | $31,472 | +$3,516 | 1 |
| DIS | 30 d | 5 (4 / 1 / 0) | $56,255 | $58,042 | +$1,787 | 2 |

(All caps 5–180 d for all 21 candidates: `results/hold/caps.csv`. Per-lot marks: `cap-path-marks.csv`. Competing decisions
per lot: `cap-competition-primaries.csv`.)

Reading, with the limits stated:

- **A cap mostly truncates winners.** Above about 30 days every cut lot of every primary except one DIS lot was a winner.
  This is the expected result of the conditional-hold design, not a finding about markets.
- On the long-tail books the path mark at the cap is far below the lot's eventual net (ITB, DE, VGT: −$25k to −$107k at
  30–90 days). On the short-hold books the difference is small and of either sign.
- **What a cap frees is slot-time.** For example, 65–80 % of ITB's, DE's and VGT's virtually active sessions lie beyond
  day 30 (ITB 69 %, DE 65 %, VGT 80 %). Those tails hold 28–68 decisions of the other six primaries (counted per primary, overlapping across primaries,
  never summed).
- Whether freeing that slot-time pays depends on the **other** books' opportunities and on what the capped book does next.
  It cannot be inferred from these traces:
  - a capped winner's exit opens its own continuation window (profitable exit, §1), so it can re-enter quickly;
  - a capped loser feeds the decline gate;
  - the funded slot frees earlier and refused decisions of other books become fundable;
  - the emergency recovery state is untouched by a cap exit, since a cap exit is not an emergency exit.
- So the path marks are **not** a capped backtest and do not show that a cap would lose or make money in a pool. They only
  show where the trade-off lies.
- They also support the brief's plan: optimize the hold duration **jointly** at pool level, per security, with OFF included,
  never standalone.

## 3. Proposed implementation: `unconditionalMaxHold` (A04; name illustrative, repository conventions)

**Where.** As an optional per-book D1 control alongside RC 2's `hold` (`src/d1-risk-controls-rc2/config.ts`), e.g.
`cap: { mode: 'off' } | { mode: 'on', days: N }` with N an integer in the declared grid. It needs a version bump of the
control schema only if the repository's convention requires one. The canonical form **omits `off`**, so every existing
identity (`rc1-/rc2-/dp1-/em1-`), archive key and record is byte-identical when OFF.

**Semantics (to be frozen in A04's protocol):**

1. **Time origin and age.** The same as the existing maximum hold: `daysHeld = (sTime[s] − holdTimestamp) / 86,400`,
   calendar days from the **entry-fill session's** date. Weekends and holidays count. The age is the **virtual** trade's
   age.
2. **When.** Checked only at a session open, as the existing hold is. At the first session with `daysHeld ≥ N`, the lot
   exits at that session's **opening trade** (`firstTradeFrom(session, openTime)`: the first regular minute with trades,
   else the closing print), with the per-side cost and **regardless of P&L**. Reason label: `unconditional maximum hold`.
3. **Precedence at the same open** (all fills identical, so only the label and stress options differ):
   - (a) a resting stop that the open gaps through keeps the existing label (trailing/protective/emergency, with
     emergency's E4 tie rule) and its stop-slippage stress;
   - (b) else, if the conditional maximum hold is due (open below break-even), the existing `maximum hold` label;
   - (c) else the cap.

   So the cap never replaces or relabels an existing exit. With N ≥ the conditional hold days it acts only on lots
   profitable at the open. With N < those days it acts on every lot at N.
4. **Intraday.** No intraday cap exit. Early-close sessions are ordinary sessions.
5. **After the exit.** The exit goes through the book's existing `close` → `machine.onExit`: a profitable cap exit opens
   the continuation window and a losing one counts in the decline gate. **Decision needed (user):** keep this (default:
   no special-casing), or suppress continuation after a cap exit for M sessions. The second is a separate, explicit option,
   never implied.
6. **Emergency.** The cap does not change the emergency window H(s), which stays `holdAt(s)` (∞ for hold-disabled books).
   A cap exit is not an emergency exit and never arms the restriction. At an open where the emergency stop gaps and the
   cap is due, rule 3(a) applies (an emergency exit, restriction armed).
7. **Pool.** The cap is a book rule, so funded lots exit exactly as their virtual trades (the allocator's existing rule).
   Funded age = virtual age, because funding happens only at the decision and the funded lot shares the virtual fill.
   Decisions of other books at the cap-exit instant are still refused (decisions precede same-instant exits). Exits of
   several books at one instant are independent (one slot).
8. **Late-funded shadow entries (A07, not existing).** If introduced, the cap must be defined on the **virtual** trade's
   age (a late-funded lot inherits the virtual age), unless A07's protocol explicitly decides otherwise.
9. **OFF.** Byte-identical behaviour, identities, keys and records. It is required by tests and by the A04 acceptance.

**CPU/GPU.** The rule changes an evaluation dependency (D1 exits), so it needs the CUDA counterpart in `d1Book`
(`gb_d1.cuh`), a new capability bit, the parity checklist §2 cycle and a **new acceptance record** (A04). Phase 12's record
does not cover it. Until then any official domain that reaches the cap is refused by the gate (§9.4).

**Matched tests (A04):**

- OFF equals A01/A02 for all 21 frozen candidates: ledgers, signals, records, envelopes and identities, byte for byte
  (the A02 baseline tool, reused).
- Synthetic fixtures for each precedence case:
  - cap only;
  - cap and conditional hold at the same open;
  - cap and a gapped trailing / protective / emergency stop;
  - cap on an early-close day, a holiday-spanning lot and the entry session;
  - day N exactly versus N − 1;
  - cap and the continuation window (profitable cut);
  - cap and the decline gate (losing cut);
  - cap on a hold-disabled book.
- A CPU/GPU parity campaign whose genes include the cap, with a boundary census at day N, the sanitizer, determinism and
  stop/kill + resume.
- Refusal of off-grid or invalid N before evaluation.
- The same seeds, budgets, risk caps and doors in every matched arm.

## 4. Experiment design for the hold (A04 → A05)

1. **A04 pilot (fixed phenotypes; small).**
   - On the A03 frozen-primary pools (or the A03 shortlist, decided before A03's outcomes are known), with emergency OFF.
   - Arms: OFF, a **common** cap C ∈ {5, 10, 15, 20, 30, 45, 60, 90, 120, 180} on every book (10 arms), and per-book caps
     on one book at a time (k × 10 arms).
   - This is a few thousand evaluations per pool set: minutes of GPU time at Phase 12's measured throughput.
   - Purpose: to identify which books and durations deserve search arms. It is **not** a selection.
2. **A05 joint searches (matched).**
   - Each pool's books get D1 parameters searchable together against the whole-pool objective, including COPX. No
     standalone values are locked.
   - The cap is searchable per security over {OFF, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180}. Refinement between grid
     points is predeclared under the standard (§4.5), for example the neighbours ±1 step of a qualified centre.
   - Four arms with the same data, doors, risk caps (40/25/25), seeds and budgets: **baseline** (cap OFF, emergency OFF),
     **hold-only**, **emergency-only** (§5), and **combined**.
   - The baseline need not be an expensive full search if the bounded baseline plus the A04 pilot already identify the
     arms. That choice is predeclared in A05's protocol.
3. **Interaction with the conditional hold.** It is reported, never replaced. In A05 every cut lot is labelled by which
   rule exited it (§3.3), so the two holds stay separable.

## 5. Emergency protection: verified semantics and the ablation design

**Policy (approved for research, numerically fixed):** `{ family: 'AND', tBps: 975, n: 1, rBps: 100 }` (N/emergency's).
Verified in `src/d1-gdx-emergency-protection/{book,level,policy}.ts` (sealed, commit `d6d4a7cc`) and
`docs/gpu/D1_EMERGENCY.md`:

- **Reference and trigger.** `liq(P) = q × P × (1 − 5 bps) − C − I(s)`, the liquidation-equivalent loss including accrued
  interest and the exit cost. The trigger is inclusive at `−liq × 10,000 ≥ 975 × C`: a loss of 9.75 % of the principal.
- **Level.** The resting level is the largest IEEE-754 double that triggers (exact bisection), combined with a protective
  stop as `max(L_p, L_e)` inside RC 1's precedence.
- **When.** Active on the entry session after the fill and through every session with calendar age ≤ H(s) (∞ for a
  hold-disabled book).
- **Fills.** Gaps fill at the gapped open (a stop does not cap a loss).
- **Restriction.** Armed by **every executed emergency exit, virtual or funded**. While active, the book's own arming is
  refused.
- **Release** happens at a completed close when **both** hold:
  - stability S ≥ 1: one completed close after the exit session without a new low (a new low resets S);
  - recovery: close ≥ episode low × 1.01.

  Trading is eligible again from the next session. The exit session never counts.
- **Scope.** It restricts **only that book**: it never blocks another D1 book, and the allocator never feeds back into a
  book.
- **Whole shares are refused** with any policy. MSD1 uses fractional $100,000 lots, so this is unaffected.

**Ablation (A05, or an A03 sub-arm if authorized):**

- For a pool of k books, all **2^k activation masks** (≤ 32). Each enabled book carries the same fixed policy, as a
  hypothesis, not a proven cross-symbol policy. There is no policy on a disabled book.
- The API expresses this exactly as **fixed domains**: `fixedPoolDomain(candidate, { books: { 'D1:<SYM>': { mode: 'fixed',
  policy } } })`, with 0 genes and 1 candidate each. Over the 112 pools that is 1,596 mask domains, with hashes in
  `amendment/A03-emergency-masks.csv`.
- No searchable emergency domain is widened, and the numerical search (T, family, n, r) is a separate later experiment.
- **Matched budget:** every mask is evaluated with the identical qualification instrument, seeds and doors as the OFF
  mask, so arms differ only in the mask.
- The hold-disabled books (VGT's cells, COPX A1) carry the stop for the whole life of a lot. Their masks are therefore the
  strongest test of the policy, and their results are reported separately.

## 6. What remains undecided (user decisions)

1. Post-cap continuation: the default (same as any exit), or suppression for M sessions (§3.5).
2. The cap grid's refinement rule and whether per-book caps are independent genes (recommended) or one common gene.
3. Whether the emergency ablation runs inside A03 (all 1,596 fixed masks) or waits for A05's shortlist (recommended: A05,
   after A03's screen, so A03 stays a clean OFF screen).
4. Whether A04's pilot uses all 112 pools or an A03 shortlist fixed before A03's outcomes are known.
