# MSD1-A04B — summary (execution feasibility and COPX capacity; non-official diagnostic)

Development window 2016-01-04 → 2024-12-31 only; the validation window 2025-01-01 → 2026-10-23 stayed sealed (D21/D23/D24
door files only). **Non-official CPU diagnostic** with a **research-only, unaccepted** causal execution adapter: 0 official
evaluations, nothing optimized, selected or deployment-qualified, no production recommendation. Every net is the actual
nominal scenario net on the unchanged $100,000 pool (smaller COPX sizes are never scaled up). Details: `REPORT.md`;
verification: `VERIFY.md`; decisions and the updated roadmap: `NEXT.md`.

## What ran

- **A research-only execution adapter** built on the canonical pieces: the accepted CPU D1 virtual books (signals, stops,
  caps unchanged), runPoolN's one-slot allocation policy and the canonical risk-metric functions. Its **legacy** fill model
  reproduces the canonical engine exactly. Its **causal** model reserves the slot at the decision, then buys from the first
  minute *after* the decision at most p × each minute's observed shares (OHLC4 price + explicit cost, accounted at the
  minute's end) until the target or the window's end (remainder cancelled, partial position kept). It liquidates from the
  minute after the exit is known, across sessions, never forced or dropped, and keeps the slot reserved until flat.
  15 unit tests cover every lifecycle case in the brief, conservation, one slot, determinism and a future-data mutation test.
- **Baseline reconciled exactly before the freeze:** for 100/100 reference subjects, the canonical CPU replay matches
  A04's sealed official detail hashes and the adapter's legacy fills match the canonical engine and ledger mark by mark;
  72/72 A03 fold chains match A03's sealed slices.
- **The frozen matrix** (frozen 2026-12-06T23:10:27Z, before any scored scenario) contains 100 reference subjects: COPX
  one-books, the strongest pool and its COPX 45-day arm, the 12 A03 shortlisted and the 12 COPX-free references (each
  uncapped and A04-best capped), 18 other one-books, COPX short-cap and VGT capital-release references, and a stratified
  2–5-book sample. The core grid is COPX $25k/$50k/$75k/$100k × participation 5/10/20 % × latency 0/5 minutes, with a
  60-minute window and 10 bps, plus legacy and unbounded comparators. On top: 40 stresses on 9 representative subjects,
  72 then-selected fold chains, liquidity diagnostics for all seven symbols and a funded-entry audit. **2,433 replays as
  frozen** (+ 76 explanatory/reproduction replays) used 364 s of the 8 h bound and 2,509 of the 5,000 replays. One sealed
  code amendment (AM1) fixed a defect in the audit stage; no criterion changed.

## What we found

| Question | Answer (central = 10 % participation, 60-minute window, 10 bps; conservative = 5 % with 5-minute latency) |
|---|---|
| Can COPX fill $100,000? | **Usually not within an hour.** In the COPX one-books, 47.5 % (central) / 36.4 % (conservative) of orders fill completely; on average 58 % / 50 % of the target is filled; exits take a median 20 minutes (p90 2 hours, up to 3 sessions). Even $25k at 20 % fills completely in only 68 % of orders. Pooled COPX orders (2,056 → 261 distinct decisions) agree. Under the frozen rubric **no COPX size is "supported"**: $25k–$75k are "partially supported", $100k is "not supported". |
| The other six? | DE, DIS, GDX, ITB and VGT fill $100k in 1–2 minutes (100 % full fills in both scenarios: "supported"). **IYT is borderline** (93 % / 79 % full fills, p90 30 minutes: "partially supported"). The COPX-free track loses a median −1.9 % of net from canonical to central, almost all cost and timing. |
| What it does to pools | The COPX shortlist loses a median **−14.6 %** (−$66k) to the central scenario and −15.4 % to the conservative one; the liquidity step alone costs $47–56k (COPX-free: < $1k). COPX's contribution to the strongest pool falls from $147.5k to $82.8k; the COPX one-books lose 41–54 %. |
| COPX vs COPX-free | The best COPX pool's canonical lead of **$68.7k** over the best COPX-free pool (COPX+DE+GDX+ITB with COPX:45 $533.7k vs DE+DIS+GDX+ITB $465.1k) **shrinks to $1.8k** in the central scenario ($458.0k vs $456.2k) and reverses by $0.7k in the conservative one. Shortlist medians keep a gap ($335k vs $267k): partly filled COPX still adds profit. |
| Smaller COPX size? | **Does not help:** in all 39 pooled COPX subjects, pool net rises monotonically with the COPX target (the unused capital idles). At $25k the strongest pool falls to $399k. COPX's net per dollar actually deployed does **not** fall (one-book P: $2,965 vs $2,641 per $1M principal-day). The problem is capacity, not trade quality. |
| When? | COPX's liquidity changed sharply. Median daily dollar volume went from $0.31M (2016) to $42.8M (2024) and active-minute coverage from 9 % to 86 %. Median minutes to fill $100k at 10 % were 523–1,098 in 2017–2020 but 8–25 in 2021–2024. In the central scenario only **19 %** of the COPX one-book P's 2017–2020 canonical profit survives, against **88 %** of its 2021–2024 profit. |
| Risk | Within the caps for every COPX shortlist subject in the core scenarios. The binding metric under causal timing is the **banked-capital DD**. The unbounded comparator (full COPX size, causal exits) breaches it in 9 COPX subjects. At P10, 3 COPX-free subjects breach it (5 at P5 L5). Stresses: a 15-minute exit latency costs GDX one-book P $42.5k and breaches the cap (a delayed sale held the slot when GDX re-entered). The joint adverse stress breaches 3 of 9 representative subjects, two of them COPX-free. Allocation is path dependent: on the 2020-03-16 halt morning one minute of exit timing moved $114.9k in a COPX-free capped row. |
| Fold chains | Execution realism does not change A03's chronology verdict: in every scenario each of the 24 reference chains has a slice drawdown above $40,000. COPX's C19-slice (2020–21) lead survives the central scenario: median $56.8k vs $22.9k. |
| Legacy figures | Reproduced exactly: 469/469 A03 and 237/237 A04 funded-entry rows; the shortlist's order-to-minute-volume ratio recomputes to 3.34–11.15× (A03: 3.3–11.2×). |

## Recommendation for A05 (the owner decides; NEXT.md §2)

1. **Do not run a COPX-dependent official A05 search on canonical fills.** It would select COPX phenotypes for 2016–2020
   profits that could not have been executed: under realistic fills COPX's contribution to the strongest pool falls by
   44 % ($147.5k → $82.8k) and its standalone net by 41–54 %.
2. **Near term: keep COPX research-eligible but outside the execution-qualified shortlist** (option 3 of the brief), and
   **let the COPX-free track and liquid books lead** (option 4). The best COPX-free pool already matches the best COPX
   pool once execution is realistic, and its results are execution-robust.
3. **If the owner wants COPX in A05,** first commission a bounded canonical integration of a participation-limited execution
   model (A04B's semantics: slot reserved until flat, partial fills, bar-end accounting, causal exit timing) in the CPU
   reference *and* CUDA, with fresh CPU/GPU parity and a new acceptance record. Then optimize and qualify under that model.
   The same timing convention should apply to every book, since execution timing moves risk and allocation for liquid books
   too.
4. **Reject a smaller fixed COPX size** as a remedy: the evidence shows it lowers net without making fills reliable.
   COPX's post-2020 liquidity is an argument for a fresh look under an accepted model and prospective evidence, not for
   changing the $100,000 policy now.
5. **Discovery (SD01/SD02):** add a minute-bar liquidity gate (coverage, minutes to fill $100k at 5–10 % participation by
   development slice, full-fill share, exit carryover) separate from the recovery ranking. Flag IYT-like names. Never
   infer capacity from daily dollar volume alone.

## Limits

- Minute OHLCV bars cannot show spreads, queue position, impact, hidden liquidity or the closing auction's volume. Every
  fill is a modelled proxy, and a participation limit bounds what an order may claim of printed volume; it does not prove
  that volume was available. These are scenario bounds, not capacity certificates.
- One development path (2016–2024), frozen A01 phenotypes, best-of-many capped arms (post-selection bias). COPX's
  liquidity regime changed inside the window, so neither era extrapolates and nothing after 2024 was examined. The causal
  adapter is unaccepted research code; nothing here is official Phase 13 output, robust net or qualification.
