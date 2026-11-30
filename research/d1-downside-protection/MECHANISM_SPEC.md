# MECHANISM_SPEC — D1 downside-protection mechanisms (RC 3) and the existing mechanisms they build on

Status: **research-only, opt-in, default OFF.** Nothing here is deployed, merged into `main`, wired into Strategy Lab or
used by any incumbent. N/original and New L0 are unchanged. Implementation: `src/d1-risk-controls-rc3/` (`config.ts`,
`book.ts`, `run.ts`), extending — never editing — RC 1 (`src/d1-risk-controls/`), RC 2 (`src/d1-risk-controls-rc2/`) and the
frozen D1 engine (`src/shared-margin-portfolio/strategy.ts`, `src/multi-etf-allocator/shadow.ts`). Tests:
`src/d1-risk-controls-rc3/tests/` (§13). CUDA counterpart: `src/gpu-backend/cuda/gb_d1.cuh` (RC 3 block), bit-identical on a
development binary, not accepted (`ENGINEERING_VERIFICATION.md` §5).

## 1. What already exists (audit before adding anything)

| Mechanism | Exists? | Where | Semantics (summary) |
|---|---|---|---|
| Deep entry (X below the L-session high), trailing-buy rebound Y, post-exit continuation (W, P), flat-at-start rule | yes (legacy D1) | `strategy.ts` `EntryMachine`, `shadow.ts` | arming at a completed minute close; rebound decision; fill at the first trade after the decision |
| Net-profit trailing stop | yes (legacy) | `ExitManager` | level = post-entry high × (1 − stop), raised after each session (never on the entry session); **active only when a sale there would be profitable after interest** |
| Calendar maximum hold, loss-only | yes (legacy) | `ExitManager.evaluate` | due when days held ≥ H and the open is at a loss; sells at the first trade ≥ open + 60 s |
| Buffered intraday loss | yes (legacy) | `ExitManager.evaluate` | from the hold age only: first minute close with net ≤ −principal × buffer; next trade, or carried to the next opening trade |
| **A2 conventional protective stop** | **yes (RC 1)** | `src/d1-risk-controls/exit.ts` | immutable level E × (1 − d), unconditional; gap → opening print; minute open through → that open; low through → the level (`stop` fill) |
| Entry-day activation of the protective stop | yes (RC 2) | `src/d1-risk-controls-rc2/` | the stop may also act in the fill's own session, on observations demonstrably after the fill |
| Hold policies legacy / disabled / adaptive | yes (RC 1) | `RiskExitManager.holdAt` | adaptive: the extended hold once the post-entry high ≥ E × (1 + g) (latched) |
| **B1 prolonged-decline entry gate** | **yes (RC 1)** | `DeclineGate` (`src/d1-risk-controls/book.ts`) | an episode of failed attempts (virtual exits with **net ≤ 0, including interest-only losses**); after K the book stops arming; ends on a close ≥ low + r × (refHigh − low), after c sessions, or on a profitable exit |
| Material-loss / lower-price re-entry / retracement reset | **no in D1** | only the older `src/app/allIn-trailingBuy.ts` files (1% / 2% / 38%) | RC 1 SPECIFICATION §2: "None in D1" |
| Rate-of-decline exit (A1) | **no** | — | new here |
| Early-deterioration stop (A3) | **no** | — | new here (the closest existing control is the protective stop with entry-day activation) |
| Severe-loss restriction, recovery-confirmed re-entry, fixed cooldown (B2–B4) | **no** | — | new here (B1 is related but semantically different, §6) |

Consequences: **A2 is not a new mechanism.** It is RC 1/RC 2's protective stop, already a gene of the existing D1 genome
(d 30–250 tenths, i.e. 3–25%, both activations; `src/vg-l0-full-joint/space.ts`), so the protocol consolidates T2 with
T0 (OPTIMIZATION_PROTOCOL_PROPOSED.md §2). **B1 is the existing decline gate**, retained and reused. RC 3 adds A1, A3 and
one unified post-loss restriction that expresses B2, B3 (three methods) and B4 as categorical methods of a single state
machine (no duplicate filters under different labels).

## 2. Conventions common to every RC 3 control

- **Prices and observation.** A *completed minute* is a bar of the book's own symbol (only minutes with trades exist;
  missing minutes are simply absent). A rule reading a minute reads its close (A1, B2 deeper release) or, for a resting
  stop, its opening print and low (A3, as RC 1). A completed **session close** is the session's closing value (`sClose`,
  the closing print when present). No rule reads a later minute, a future session close or a completed day's high/low
  during that day. The running low of B2–B4 reads minute lows only after they complete.
- **Sessions.** Session indices are the door's exchange sessions (weekends and holidays are absent dates; early closes
  are sessions with fewer minutes and an earlier close). "k sessions back" means k exchange sessions back. The entry
  session is session `eS` of the fill; the position's *age* in session s is s − eS.
- **Fills.** A close-based decision at minute k is taken at the minute's end (`bTime + 60 s`) and fills at the first trade
  after it (`firstTradeAfterDecision`: the next minute's opening print, or the closing print if the decision precedes the
  close); if none exists in the session the sale is **carried** to the next session's opening trade. A decision never
  fills at a price of its own minute. A resting price stop (A3) keeps RC 1's stop-market model (gap → opening print;
  minute open through → that open; low through → the level under the `stop` fill, the next trade under `next-open`).
  Per-side cost 5 bps; stop slippage (a stress) applies to A3 fills as to protective fills, not to A1 (a market sale).
- **Units.** Percentages in integer tenths of a percentage point (L 50 = 5.0%); thresholds are inclusive (≥ / ≤); the
  comparisons are computed as `1 − P/E ≥ L/1000` (one expression, also for the GPU port).
- **Splits.** The engine reads the door's adjusted series. On the development door no VGT or GDX split occurs (VGT's only
  split is 8:1 on 2026-04-21, `config/market-events/splits.json`); every ratio rule is scale-invariant.
- **Book level (L0).** Every control acts on the D1 book's own **virtual** trades. Funding never feeds back into a book
  (Priority 3 / L0): the pool decides which virtual trades are funded; an exit of a funded lot is exactly its virtual
  trade's exit. A severe loss of an **unfunded** virtual trade therefore also arms that book's restriction (the decline
  gate's established convention). No rule forces or blocks any other book; there is no portfolio-wide lockout.
- **One exit per position.** Each session the position has at most one scheduled exit; once it executes, the book is
  flat and (legacy rule) cannot re-arm in that session.

## 3. A1 — rate-of-decline protective exit (`declineExit`)

**Parameters.** L (`lossTenths`), Q (`declineTenths`), k (`lookbackSessions`), the reference method (`reference`), the
activation (`activation`: next-session default, or entry-day).

**Trigger.** For a funded or virtual long position entered at raw fill E in session eS, at a completed minute of session s
with close P:

```
entryLoss(t)       = 1 − P/E
windowDecline(t,k) = 1 − P/R(s,k)
trigger            ⇔ entryLoss ≥ L/1000  AND  windowDecline ≥ Q/1000      (the first such minute of the session)
```

**Reference R(s, k)** — three structural methods (never conflated):

| Method | R(s, k) | When s − k precedes the entry session |
|---|---|---|
| `clamp` (position-local, primary) | close of session s − k | **R = E** (the window is shortened to the position's own life; then windowDecline = entryLoss and the trigger is entryLoss ≥ max(L, Q)) |
| `full` (full-window-only alternative) | close of session s − k | **inactive** (no trigger until k post-entry closes exist; it can never act on the entry session, so its activation is canonicalized to next-session) |
| `market` (market context, pre-entry history included) | close of session s − k | the pre-entry close (inactive only when s − k < 0) |

**The entry guard.** The guard against pre-entry selling liquidating a healthy new position is (i) the entry-loss
condition itself (a position at or above its entry, P ≥ E, can never trigger, however fast the market falls), and (ii) the
reference method: `clamp` and `full` never count pre-entry declines. `market` keeps only guard (i) by design — it is the
labelled market-context alternative. S2 (BASELINE_AND_PRIOR_EVIDENCE.md §5) shows that on development D1 paths
`market` and `clamp` give nearly identical joint severities, so `market` is a low-priority structural option, not a
primary track.

**Activation.** `next-session` (default): evaluated in every session the position is open at the start (the D1
convention). `entry-day`: also on the fill's own session, from the fill minute's close onwards (the fill minute's close is
an observation after the fill, which was the minute's opening print; minutes before the fill are never read). A
closing-print fill has nothing after it in its session. Entry-day is the narrowly scoped opt-in exception to D1's
"no exit on the entry session" rule, the same mechanism as RC 2's (the pool already executes a new lot's exits in its
fill session and fill minute).

**Fill.** At the first trade after the signal minute; carried to the next opening trade when none follows (e.g. a signal
in the last minute before the close, or on an early-close session's last minute).

**Precedence inside one session** (A1.6; RC 1 SPECIFICATION §4.1 extended — the first causally executable exit):

1. A resting stop gapped through at the opening print (trailing, protective or early) keeps the opening print.
2. A carried sale: a legacy buffered sale carried from an earlier session and a carried decline exit both fill at the
   opening trade; the earlier signal wins, a tie goes to the legacy sale.
3. Maximum hold due at the open (fills at k_H): the decline exit wins only if its fill bar is strictly earlier (a tie goes
   to the hold, whose order was decided at the open).
4. A price stop (trailing / protective / early) reached in minute k_T vs the decline signal of minute k_A: the stop wins
   iff k_T ≤ k_A or (k_T = k_A + 1 and the stop is reached by that minute's opening print — the decline exit's own fill
   instant, same price); otherwise the decline exit (it fills at minute k_A + 1's open, before that minute's low).
5. A buffered loss signalled in this session at minute k_S: the earlier signal minute wins; a tie goes to the legacy sale.
6. Otherwise the decline exit (or its carry). A decline exit that wins voids any buffered sale the legacy rule left
   pending.

**Log.** Per trade: the signal date and time, P, R, entryLoss, windowDecline and whether it was carried. Counters:
`declineExits`, `entryDayExits` (any exit on the entry session by an entry-session decision).

## 4. A2 — conventional unconditional protective stop (existing RC 1 / RC 2)

Unchanged. Level E × (1 − d/1000), fixed at the fill, never trailing; next-session or entry-day activation. It is a
**price** stop, not a net-loss threshold: the realized loss exceeds d by the costs and interest, and by the gap when the
market opens through the level (development examples in BASELINE_AND_PRIOR_EVIDENCE.md §5; the November 2026 lot 45 is
prior exposure only and was not used here). A stop **never guarantees a loss cap**.

## 5. A3 — early-deterioration stop (`earlyStop`)

**Parameters.** e (`stopTenths`), N (`sessions`), activation (next-session default, or entry-day).

**Rule.** A second immutable stop level L_e = E × (1 − e/1000), active on the sessions with age 1 … N after the entry
session (and on the entry session itself, after the fill, under entry-day activation). The RC 1 protective stop (if ON)
stays active throughout, and every other exit (trailing stop, maximum hold, buffer, A1) is unchanged.

**Implementation as two resting sell stops.** A falling price always reaches the higher of two levels first, so in each
session the effective protective level is max(L_p, L_e) while the early stop is active and L_p otherwise; RC 1's trigger
and precedence code is reused unchanged. The exit is labelled `early stop` / `early stop gap` when L_e is the binding
level, `protective stop` otherwise. Under entry-day activation the entry-session level is the maximum of the entry-day
levels (RC 2's trigger).

**Canonicalization (inert settings).** An early stop no tighter than an always-on protective stop (e ≥ d) whose
activation it does not extend (next-session, or both entry-day) can never change an outcome and is dropped from the
identity. A tighter one, or an entry-day early stop beside a next-session protective stop, is kept.

**Distinct from A1.** A3 is a static level confined to an early window; A1 is a rolling, close-based rate condition over
the whole holding period.

## 6. B1 — the existing decline gate (retained)

RC 1 §6, unchanged. It differs semantically from the new restriction: it counts **any** failed attempt (net ≤ 0,
including financing-only losses), needs K of them in one episode keyed to the losing entry's reference high, releases on
a retracement to low + r × (refHigh − low), a cooldown c, or a profitable exit, and never offers a deeper-price release.
The two are therefore **not merged**: both can be ON; an arming is refused while either blocks. When both block, the
post-loss restriction is checked first and its refusal is counted (the gate's refusal counters count only minutes where
the gate alone blocks; counters are report-only and change no state). *Extension* (gate kept, restriction added) and
*replacement* (gate OFF, restriction ON) are both reachable configurations and both are screened (SCREENING_PROTOCOL.md).

## 7. B2–B4 — the post-loss re-entry restriction (`reentry`)

**Arming.** At a virtual exit of the book with net ≤ −S/1000 × notional (S = `severityTenths`; net after per-side costs,
interest and any stop slippage). Default research floor S ≥ 0.5% so that financing-only losses do not arm it (the early
studies' VGT-2023 lesson). The state records the exit session x, the exit time, the exit's raw price X and the running
low (initially X). A later qualifying loss re-arms with its own reference (a new latch per loss; no re-arming by price
alone after a release).

**While armed** (from the exit onwards): every arming of a new setup by the book is refused (the frozen entry machine is
not called for that minute, exactly as the decline gate does); the book is flat, has no setup and — because only a
profitable exit opens one — no continuation window. Refused armings are logged per session with their first minute,
kind and close (the "missed opportunity" ledger). Nothing is retrospectively funded: a released book needs a fresh
arming and a fresh rebound decision under the normal D1 rules (release is not a buy signal).

**Running low.** min(X, the lows of every completed minute of the book's symbol from the exit minute onwards).

**Release (method = categorical `method`; inactive parameters are dropped from the identity):**

| Method | Parameters | Release | Effective |
|---|---|---|---|
| `adaptive` (B2) | D (`deeperTenths`), U (`reboundTenths`) | a completed minute close ≤ X × (1 − D/1000) (**deeper**), or a session close ≥ running low × (1 + U/1000) (**rebound**) | deeper: from that minute (arming may occur at the same minute's close); rebound: the next session |
| `rebound` (B3c) | U | session close ≥ running low × (1 + U/1000) | next session |
| `upCloses` (B3a) | n | n consecutive sessions after the exit session each closing above the previous close | next session |
| `sma` (B3b) | n | session close > the simple mean of the last n session closes including it (summed in ascending order) | next session |
| `cooldown` (B4) | n | armings refused through session x + n (released at that session's close) | session x + n + 1 |
| expiry (all but cooldown) | M (`maxSessions`, optional) | at the close of session x + M if not released earlier | next session |

Rebound and SMA are checked from the exit session's close onwards; at one close the recovery releases are checked before
the expiry. Because the book cannot re-arm in its exit session anyway, a release at the exit session's close is
equivalent to no restriction.

**Scope.** The affected D1 book only. The other D1 book, Growth·VGT and the allocator are untouched (pool test). No
portfolio-wide restriction exists.

## 8. Exit precedence (complete) and one-exit rule

Per session, the single exit of a position open at the start is decided from pre-session state and the session's bars:
(1) gapped resting stops at the opening print (trailing, then protective/early); (2) carried sales at the opening trade
(legacy buffered, carried decline exit; earlier signal first); (3) maximum hold at k_H (ties to the hold); (4) intraday
price stops (the trailing stop when active lies above every loss stop and is reached first; the protective/early level is
max(L_p, L_e) in the early window); (5) the decline exit by §3's rule against (3)–(4) and the buffered loss; (6) from the
hold age, the buffered loss (legacy). On the entry session (entry-day activations only): the entry-day price stop (max
level) and the entry-day decline exit, by rule (4)–(5). Nothing else acts on the entry session.

## 9. Execution chronology of one D1 book (one session)

RC 1 SPECIFICATION §7, with: in `beginSession`, the position's exit decision (adaptive hold first, then the effective
protective level, then §8); per bar k: the scheduled exit at k (accounting, the decline gate's and the restriction's
arming on a failed or severe exit), the entry fill at k (the controls of the new position are fixed; the entry-session
decision is computed) and an entry-session exit due in the fill minute itself; then the bar's completion: the
restriction's running low and deeper release, then arming (refused while the restriction or the gate blocks) or the
rebound decision; the closing print (exit, then fill); `afterSession`: the position's high and trailing stop (not on the
entry session), the continuation window, the decline gate's close update, then the restriction's close releases.

## 10. Identity, compatibility and caches

- A configuration with no RC 3 control is an RC 2 configuration: RC 2's canonical form, identity (`rc1-…`, `rc2-…` or
  Priority 3's quadId) and evaluation key byte for byte, and its D1 books run on RC 2's own code (`run.ts` dispatch).
- An RC 3 configuration: canonical version 3, identity `rc3-` + 16 hex of sha256(`rc3#` + canonical JSON + `#` + the
  canonical quad with RC 1's inactive genes masked), evaluation key `…|rc3:<canonical JSON>`; book cache keys carry the
  runner tag and the canonical controls. Distinct behaviour ⇒ distinct identity; inert settings (§5, full-window
  activation, method-foreign parameters) canonicalize away.
- Registered phenotypes (N/original `rc1-f1a8b57cb02455c3`, New L0 `a2e385640ca61012`, every RC 1/RC 2 identity) are
  unchanged; the compact record's `id` from Priority 3's `recordOf` remains the quad id, and `evaluateWithControls3` sets
  `riskId3` (as RC 2 does).

## 11. Output schema (per D1 book)

`rc.summary` adds (only on a book with an RC 3 control): `entryDayExits`, `declineExits`, `earlyExits`, `earlyGapExits`,
`reentryArms`, `reentryBlockedSessions`, `reentryBlockedMinutes`, `reentryReleases` (by reason). `rc.trades[i]` adds
`earlyLevel`, `decline` (the A1 signal log). `rc.events3`: `reentry armed` (trade, net, exit raw price, reason, method),
`arming refused (reentry)` (per session: first minute, kind, close, minutes), `reentry released` (reason, close, running
low), `reentry open at end`.

## 12. Edge cases and limitations

- **Not a loss cap.** Gaps and halts fill below any level (A2/A3); A1 sells at the next trade, which can be lower than the
  signal close. Tests show both.
- **Knife edges.** Close-based thresholds and restriction releases can flip an outcome on a sub-percent move (the early
  studies' V-bottom misses); the screening reports neighbouring grid points, not single winners.
- **Virtual arming.** Under L0 an unfunded virtual loss arms the book's restriction; a funded-only variant would need a
  funding lifecycle that feeds back into the book (outside this study's fixed allocator).
- **Volatility-normalized decline** (Q scaled by a trailing ATR or close-to-close volatility) is *considered and deferred*:
  it adds a lookback and a scale gene, S2 shows the raw joint severity already separates development winners from losers
  modestly, and the early studies found volatility scaling pro-cyclical (it recreated the 2020 miss). It is specified as
  an optional subtrack for a later assignment only if A1 shows promise (OPTIMIZATION_PROTOCOL_PROPOSED.md §2).
- **Same-minute ambiguity.** No rule buys and sells inside one minute on unknown high/low ordering: A1 fills after its
  signal minute; an entry-day stop in the fill minute uses only the minute's low below a level strictly under the fill
  (RC 2's argument), never its high.
- **Determinism.** Every rule is deterministic and causal; a run on a truncated history reproduces the full run's decisions
  through its end (tests).

## 13. Test map (`src/d1-risk-controls-rc3/tests/`, 35 tests, all pass)

| Requirement (BRIEF §6) | Test |
|---|---|
| Disabled features reproduce RC 2 exactly (books, logs, keys) | `book.test.ts` E1 (3 scenarios, 200 random paths × grids × RC 1/RC 2 controls, both stop fills, slippage) |
| … and the pooled behaviour, record, identity, key | `pool.test.ts` (synthetic), `real.test.ts` (D24: N/original, New L0 = sealed targets; 24 random existing-space configurations) |
| Rapid vs slow loss of equal magnitude | `book.test.ts` A1 |
| Pre-entry vs post-entry references | A1 (market / clamp / full) |
| Entry-day activation; fill-minute ambiguity | A1 entry-day; A3 entry-day |
| No look-ahead | causality (80 random paths × random RC 3 controls, truncated histories) |
| Gaps; missing bars; early closes / last-minute carry | A1 gap-down, missing minutes, last-minute carry; A3 gap |
| Simultaneous exit triggers; maximum hold; buffered loss | A1 coincident triggers; maximum-hold and buffer ties |
| Position already profitable | A1 |
| Ordinary vs severe exits; tiny financing-only losses; repeat losses | B2–B4 severity, financing-only, repeat |
| Cooldown expiry; rebound and deeper release; recovery methods; expiry | B2–B4 |
| Rejected entries; actual funding; other D1 book and Growth unaffected | `pool.test.ts` |
| Configuration validation, canonicalization, identities | `config.test.ts` |
| Corporate actions | no split in the development door (§2); ratio rules are scale-invariant; the FULL door's split adjustment is upstream of the engine (not exercised here) |
