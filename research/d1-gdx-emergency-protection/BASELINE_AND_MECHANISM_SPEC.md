# Baseline and mechanism specification (as implemented and verified)

The normative definition is `PROTOCOL.md` §1–§2 (sha256 `0e92c95c…`, frozen before any policy-ON evaluation). This file
documents how the code implements it and what was verified. Code: `src/d1-gdx-emergency-protection/` (policy.ts,
level.ts, book.ts, run.ts, analysis.ts, doors.ts, context.ts), evaluation-code digest `f84d59f78046d91f…` (sealed in
`results/engineering/gates.json`, unchanged through every stage).

## 1. Baseline (N/original, immutable)

- Identity `rc1-f1a8b57cb02455c3`, read from `research/vg-l0-full-joint/FROZEN_SELECTION.json` (sha256 `4080d4b1…`,
  finalist `C24/informed/GD.VB/R2#1 profit`, track N); `cfgId(canonicalCfg(cfg))` and the cell are checked at load
  (`context.ts nOriginal`). Settings as in PROTOCOL.md §1 (verified field by field from the frozen record):
  - D1·GDX grid 277 / 2 / 61 / 13 d / 232 / 24 / 152 / 10, protective stop 15.9 % next-session, adaptive hold 13 → 28 d at
    +7.0 % (latched), decline gate K 3 / 70 % / 60 sessions;
  - D1·VGT 237 / 2 / 73 / 15 d / 70 / 42 / 103 / 41, protective stop 12.0 % next-session, legacy hold, no gate;
  - Growth·VGT `134e40dc8739b464` with Growth·GDX disabled;
  - Priority 3's L0 pool (one exclusive $100,000 slot, D1 first, GDX before VGT, no feedback, no preemption);
  - 5 bps per side, 11 % simple interest (calendar days ÷ 365 from the entry session's date), `stop` fills, no slippage;
  - harmonized arming / accounting.
- Engine path: the D1·VGT and Growth·VGT books are built exactly as RC 2's `booksWithControls2` builds them
  (`run.ts fixedBooks`). The D1·GDX book comes from `runD1BookEmergency`, which is RC 2's `runD1BookRc2` line for line
  with the subclassed book. The pool is Priority 3's unchanged `runPool`, the record is `recordOf`, and the ledger is the
  risk-metrics `toLedger`.
- **Policy OFF = RC 2 exactly.** On DEV, books, pool result, record and ledger are deep-equal to
  `runWithControls2` / risk-metrics `replay` (gate G1). On synthetic data the same holds for 27 paths × 5 control sets
  × 4 frictions. The baseline row of every stage runs through the study runner with policy `null`.

## 2. The emergency stop

- **Measure** (`level.ts`): `liq(P) = q × (P × (1 − c/10,000)) − C − I(s)`, the ShadowBook.close arithmetic in its
  operation order. q = C ÷ (entry raw × (1 + c/10,000)); C = $100,000; I(s) = `interestOn(lot, rate, sTime[s])`. The
  trigger is `−liq × 10,000 ≥ T_bps × C`, with T in exact integer basis points.
- **Level:** the largest IEEE-754 double with the trigger true, found by bisection over the positive doubles' bit
  patterns. This is exact because the predicate is monotone; verified at the level and one ulp above for 13 thresholds
  × 5 ages. A development row stopped by a low trigger realizes exactly −T × C to the cent (e.g. −$8,000.00 at 8 %).
- **Schedule** (`book.ts EmergencyExitManager.evaluate`): at each session start, H(s) comes from RC 1's `holdAt` (13 d, or
  28 d after the latch; read first, idempotent). The stop is active iff calendar age ≤ H(s), and then the session uses
  the effective level max(L_p, L_e(s)) inside RC 1's unchanged `evaluate`, so RC 1's precedence applies verbatim. The
  entry session uses RC 2's `entryDayTrigger` at L_e with I = 0 (`EmergencyShadowBook.open`).
- **Tie labelling:** a protective-type exit counts as an emergency exit only if RC 1's `protectiveTrigger` at L_p alone
  would not give the identical (bar, instant, price). Otherwise the incumbent label stays and nothing is armed. Every
  session where both levels are reached is logged (`competing`).
- **Fills and stresses:** the existing stop-market model (gap → opening print; minute open → that open; low → the level
  under `stop`, the next open under `next-open`). The stop-slippage stress applies to emergency fills as RC 1 applies it
  to protective fills.

## 3. The restriction (`EmergencyShadowBook`)

- **Armed** at an executed emergency exit (STAB / REC / AND / OR only), virtual or funded, recording the exit session,
  bar, execution and raw fill X.
- **Refusal:** while active and the book is idle (flat, no order, not the exit session), the frozen entry machine is not
  called. The `armingKind` of each refused minute is logged per session (first / last minute, kind, close, minutes,
  decline-gate state), before RC 1's gate check. The incumbent gate's own refusals are logged by pure observation.
- **Episode low:** minute lows strictly after the fill bar; the fill bar's own low only for opening-print fills; each
  session close. A new low is strictly lower (`<` on the door's doubles).
- **Stability S, recovery R and release:** evaluated at every completed session close after the exit session, exactly
  as PROTOCOL.md §2.4 specifies (integer-form recovery `close × 10,000 ≥ low × (10,000 + r_bps)`, AND / OR at one close,
  next-session eligibility, no expiry). A restriction still open at the door's end is logged with its age and low.

## 4. Verification

Engineering gates G1–G7 (sealed) and 23 unit tests: see `VERIFICATION.md` and `reports/S1_ENGINEERING.md`.
