# Working note: survey of the early risk-management studies (research/risk-management/)

Source: a read-only survey delegated on 2026-11-30 (no evaluation run). Citations are file:line in research/risk-management/
(RM/) and research/vg-l0-risk-controls-foundation/SPECIFICATION.md (RCSPEC). Key claims re-checked before the final report.

## Shared setup (2026-10-12/13; commits 998afed4, ab503ebf, d7b61087)
- Baseline: the daily "allIn" phenotype, NOT D1: buy $100k at the close when close ≥ 10% below the 90-session high; 8%
  profit-conditional trailing stop; 15-calendar-day loss exit at the open; 11% interest (RM/baseline/engine.py:6-18, 63-71).
- Python replica of src/app/allIn.ts; DAILY split/dividend-adjusted bars; single symbol (VGT 2005–2015, QQQ 1999–2015,
  VGT 2016-10→2026-10, QQQ 2016-10→2026-10) (RM/SPEC.md:32-37). 2025–2026 included. No GDX, no Growth, no shared pool.
- Extra stops: fill at the open on a gap through, else at the level; one fill per session (SPEC.md:42-45).
- Yardstick: matched-exposure (smaller fixed size) controls.

## Protective exits (fixed overlays; frozen in advance)
- B: unconditional stop at entry × 0.92; C: × 0.90; D (early deterioration): entry × 0.95 only on sessions entry+1..+5.
  Re-entry unchanged and immediate (PROTECTIVE_EXITS.md:51-53). No combination with re-entry rules (:520-522, :542).
- Δ net all negative on all four datasets (VGT16: B −38.8k, C −42.7k, D −51.3k) (:505-508); max DD higher in 11/12
  (VGT16 DD $38,323 → $64,530 B / $57,257 C / $47,841 D) (:162); profit/DD lower 12/12; lost to matched controls.
- Worst single loss shrank only on 2005–2015 data; on 2016–2026 it GREW from March-2020 gap fills (VGT16 −$11,151 →
  −$12,098) (:161, :205-207).
- Mechanism: 215 stop-outs re-entered within 5 sessions (211 next session) (:360); only 38% re-entries cheaper (:361);
  109 back-to-back stop-outs, chains up to 9 (:364-382). Damage concentrated in fast declines (2008, Feb–Mar 2020,
  2000–01, 2022) (:487-489); VGT16 B four consecutive gap stop-outs 2020-02-25..03-16 (:469); D cut QQQ's 2020-03-19
  winner on 03-23 (:414). Classified Unpromising (:531-535).

## Recovery-confirmed re-entry (fixed overlays)
- Armed by ANY losing exit (net < 0 incl. interest); latch without expiry; B two consecutive up closes; C close > SMA10;
  D close ≥ 1.03 × lowest close since exit (SPEC.md:152-166).
- Net lower 12/12 (−$6.6k..−$117.7k; VGT16 −57.3k/−77.5k/−52.8k) (RECOVERY_REENTRY.md:244-245); below matched controls.
- Baseline re-enters the next session after 90% of losing exits; rules blocked 62–95% of them, winners and losers alike
  (:503-505). Short bounces occur in failing bear rallies and real recoveries alike: "do not discriminate" (:723-724, :737).
  Recovery winners entered 1–13 sessions late (:679). Signal lapse: VGT16 lost ≈ $59k after −$143/−$111 interest-only
  losses armed the rule (:687-692, :739). Report itself suggested a materiality threshold (:744). Unpromising.

## Circuit breaker / staged entries / coordinator
- Size step-down on own DD: DD −23..−59% but lost to matched controls on profit and DD in 4/4; pro-cyclical.
- Staged entries: worse than matched control (DD 8/8, profit 7/8). Coordinator: "No experiment produced a convincing
  improvement"; simple deleveraging matched or beat the rules; protective exits the "clearest negative result"
  (RM/comparison/RECOMMENDATIONS.md:9-19, 96-117).

## Lower-price re-entry (fixed overlays, 3/5/8%)
- Armed by a losing exit; re-entry only at close ≤ exit × (1 − t); reset at close ≥ 0.95 × frozen 90-session high.
- Cut DD on every dataset; bear windows improved decisively (QQQ 2000–02 −$91.6k → −$11.5k..+$24.3k); beat matched
  controls only on QQQ, "mostly deleveraging" on VGT. "Inconclusive, leaning promising as a mechanism" (REPORT.md:25-28).
- Knife edges: April 2020 VGT missed bottom by 1.0% (C) / 4.1% (D), forfeiting a +$50,533 winner (:208-213); Jan 2023 a
  −$143 loss blocked a trade, missing by 1.6% (:214-218). Tighter thresholds win at V-bottoms, wider in cascades
  (:324-327); frozen 95% reset goes stale in deep bears (:255-264).

## Adaptive re-entry program (188 preregistered configs, re-entry only, exits never changed)
- Exit price is the right anchor (entry anchor −$118k on QQQ99) (RECOMMENDATIONS.md:10-18).
- Retracement reset (38% of ref-high-to-low) the clearest positive result (:30-36); no reset deadlocked up to 13 years;
  time-only resets failed (COMPARISON.md:145-147).
- Materiality trigger (arm only when the price loss ≤ −0.5%) simplest robust mechanism (RECOMMENDATIONS.md:42-48, 90-97).
- Negatives: volatility scaling procyclical; rebound-gated entries bought 2001-style rallies; intraday limits a mirage;
  "knife-edge problem conserved, not solved" (COMPARISON.md:109-118, 138-159). Out of sample on 6 fresh ETFs: advantage
  era/instrument-local; restrictions usually trailed at matched exposure (:96-106).

## Material-retrace implementation (production allIn.ts, 2026-10-13)
- Arm if exit/entry − 1 ≤ −0.5%; re-enter only at close ≤ 0.97 × loss-exit price; reset at close ≥ low + 0.38 ×
  (frozen ref high − low). VGT 2016-10→2025-12: $172,883 / DD $28,687 vs baseline $138,345 / $38,323; 90% of the gain
  over the 3% rule from ONE episode (Jan 2023, a 0.0076 pp margin) (RECOMMENDATIONS.md:23-29). Inert in 2020 and 2025.

## What reached the current D1 engine
- allIn minute conversion (1% material / 2% lower / 38% retrace in src/app/allIn-trailingBuy.ts:467-469, 562), but the
  post-exit-continuation D1 explicitly has NO re-entry restriction (src/app/allIn-trailingBuy-postExitContinuation.ts:91-95;
  RCSPEC:40 "None in D1").
- The D1 decline gate (src/d1-risk-controls/book.ts:83-232; RCSPEC:196-224): blocks arming after K failed attempts (net ≤ 0)
  in one episode; resets on close ≥ m + r(R − m), maxBlockSessions cooldown, or a profitable exit; same functional form as
  C6's retracement reset; ARMS ON ANY net ≤ 0, including interest-only losses (RCSPEC:203).
- The D1 protective stop (RCSPEC:109-122): fixed at entry × (1 − d), unconditional, gap fills; rationale: D1 lots had no
  price exit before the maximum hold (RCSPEC:17).

## Transfer assessment (survey's; to be confirmed in BASELINE_AND_PRIOR_EVIDENCE.md)
- Transfer (structural): stop + immediate re-eligibility → loss chains and gap-worse fills; short-horizon confirmations do
  not separate failing rallies from V-bottoms; knife-edge sensitivity; a reset is required; materiality matters; judge
  against matched exposure.
- Do not transfer (magnitudes): different baseline (10%/90-session dip, 15-day hold, 8% stop vs D1 ≈ 22–28% dip with
  rebound, continuation, buffer, net-profit stop); daily close fills on adjusted prices vs minute fills; fixed overlays on
  an un-optimized baseline vs optimized D1; single-symbol sleeves vs a shared pool with GDX and Growth; heavy data reuse.
- Not found in early studies: any rate-of-decline exit (D, 5% within 5 sessions, is the closest); any standalone cooldown;
  any joint exit + re-entry test.
