# MSD1-A02 — compact summary of findings

Training-only, descriptive work (2016–2024). No official evaluation, no search, no pooled profit, and validation stayed
closed.

1. **Integration is clean and the baseline is unchanged.**
   - `main` `b047017c` was merged (`79c8b170`, 0 conflicts).
   - The Phase 12 record `16ca0f29…` = pin. gb12 was rebuilt = `0b5828e7…`, and the verifier reports VERIFIED 19/19.
   - All 21 frozen candidates reproduce A01 byte for byte on the merged code. As one-book Phase 12 pools (`D1:<SYM>`,
     emergency OFF) they reproduce the same lots, sealed centres and envelopes. No migration decision is needed.
   - `npm test`: 2,063 tests, 0 failures. The A01 vintage failure is resolved.
2. **No exact collisions, but strong co-timing.**
   - No two primaries ever decide at the same instant, so the tie order is moot for the primary screen. It matters for 9
     of 189 alternate combinations.
   - Same-session co-decisions run at a median 8.7× chance.
   - 2020 and 2022 hold 71 % of all contended pair-opportunities: D1 dip-buys arrive together under common market stress.
3. **Long-holding books block.**
   - VGT's intervals hold 124 of the other primaries' decisions (DE 79, GDX 75, COPX 36), and VGT itself is almost never
     refused.
   - 65–100 % of each symbol's decisions fall inside some other primary's interval (cross-sectional, not a pool).
   - The contended decisions' standalone win rates match each symbol's overall rate; these are counterfactual proxies
     only.
4. **Coverage versus refusals.** Under the accepted one-slot rule (timing emulated, verified 28/28 against the CPU
   allocator), refusals grow with pool size: a median 29 % of decisions for pairs, 62 % for quintuples. Complementarity
   falls from 0.80 to 0.52. DIS is in 14 and ITB in 12 of the 16 size × category leaders; pools with VGT are less
   complementary at every size.
5. **No stable pairwise structure across folds.** The then-selected fold primaries were reproduced exactly (21/21), and
   their co-activity does not track the frozen primaries'. Pair rankings are in-sample descriptions.
6. **Holding tails are winners.** ITB, DE and VGT earn 60–94 % of their net from lots held more than 90 days. A cap trades
   that tail against freed slot-time for other books. The cap must be optimized jointly per security with OFF; the
   design, precedence and tests are in `HOLD_AND_EMERGENCY_DESIGN.md`.
7. **Chronological weakness** has these root causes: 2020 concentration, a different selected cell at almost every
   cutoff, sparse slices (2024 nearly empty), and neighbourhood robustness that does not transfer (C19: 0–16 % of draws
   breach $35k in training, 94–100 % breach $40k on 2020–21 for ITB, DIS and VGT). Only DE's plain-D1 family passes.
8. **Execution:** COPX's $100k entries are a median 5.6× the fill minute's dollar volume (70 of 86 exceed it), so its
   5 bps cost is not credible. An execution stress is designed for A09; COPX is kept.
9. **A03 is ready to authorize but not adopted.**
   - The draft amendment passes preflight when instantiated.
   - The 112-pool manifest is ready, with categories 26/30/30/26, 9,072 distinct role configurations, 1,596 fixed
     emergency-mask domains, door and domain hashes, and guardrails refusing 0/6/7 books before evaluation.
   - The official gate was not opened.
