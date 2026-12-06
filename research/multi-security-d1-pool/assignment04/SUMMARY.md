# MSD1-A04 — summary (unconditional maximum holding period: implementation, GPU acceptance, matched fixed-phenotype pilot over all 112 pools)

Development window 2016-01-04 → 2024-12-31 only; the validation window 2025-01-01 → 2026-10-23 stayed sealed. Official GPU
evaluations (GPU Phase 13, record `50f66897…`, gb13 `376a4dc5…`, device `GPU-ae5f222c…`; CPU-scored 0); every figure is an
actual pooled replay. **Nothing is selected, adopted or deployment-qualified; A04's results are provisional.** Details:
`REPORT.md`; verification: `VERIFY.md`; next steps and decisions: `NEXT.md`.

## What ran

- **Engineering:** an optional per-book unconditional maximum hold for D1-only pools (OFF, or exit at the first session
  open whose age reaches N calendar days, 1–3,650, behind the existing exit precedence); CPU reference and CUDA counterpart;
  OFF byte-identical to before. **GPU Phase 13 acceptance: ACCEPTED** (80 gates, full parity cycle on development doors in
  a training-only sandbox; record `50f66897…` + out-of-band pin; three tool-only amendments). Generic engineering merged
  into `main` (`293be719`, fast-forward from `09629c17`; `main` `808c4690`), merged back into the study, re-verified.
- **Protocol frozen before any outcome** (`results/protocol-freeze.json` `ecce1ed0…`): 208 starting rows (each of the 112
  pools' primary-only configuration + the 96 A03-selected qualified configurations), arms OFF + 10 common caps + 10 per
  book (single-book caps) on the grid 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 days — **9,478 arms + 231 one-book
  reference arms**; A03's instrument on OFF and every common arm and, by a frozen two-stage rule, on one single-book arm per
  capped book; fold chains of every pool under each fixed common cap.
- **Pilot PASS** (10/10 gates: OFF = A03 for every pilot row and fold; cap exit detail; determinism under graceful stop,
  unit SIGKILL and GPU-server SIGKILL with resume).
- **Official evaluations:** 3,268,515 counted (3,254,189 requested + 13,832 parity subjects + 494 smoke; +3,219 of the failed S2-RM attempt = 3,271,734) of the 4,000,000 ceiling, in 494 jobs, ≈ 4 h 47 min elapsed; CPU-scored 0. Amendments AM1
  (chain commit pathspec), AM2 (storage re-plan; ledger time field), AM3 (sealed code amendment: the role-matched fold rows'
  label; the identity gate unchanged). Storage never near the reserve (lowest 260.8 GiB available; 494 archives compressed 12.6 GB → 1.10 GB; A03's datasets reused read-only, nothing deleted).

## What we found

| | Result |
|---|---|
| Common cap (every book N) | **Rarely better than OFF.** Median Δ centre net negative at every N (−$162k at 5 days … −$12k at 60 days, the least damaging); at most 83 of 208 rows gain (60 days). Robustness moves with net (ρ 0.93). |
| Single-book cap | **Book-specific.** VGT capped at 5–90 days raises pooled net in most VGT rows (median +$5.7k to +$23.9k); GDX at 60 days (94 of 109 rows, +$3.5k), COPX at 30 days (78 of 96, +$2.1k), IYT at 5 days (66 of 107); ITB and DE caps have a negative median at every N. |
| Qualification | 25 primary-only rows qualify only when capped — but 56 of those 63 arms lower net (median −$71k): short caps buy the banked-capital p90 by shrinking exposure. In 86 of 96 OFF-qualified rows a qualified capped arm has higher selection robust (median +$10k); the strongest A03 configuration moves from $427k to $431k (COPX capped at 45 days). |
| Risk | A cap lowers marked (open) drawdown in most rows but **raises banked-capital and realized drawdowns** more often than it lowers them; centre risk-qualified rows: OFF 182, common caps 121–184. |
| Mechanism | Cap exits are mostly winners (68–100 %); the cost is the profit the position would have made afterwards: truncated winners forgo $142M over the common arms vs $26M gained on improved lots; freed capital funds new lots ($103M) that do not replace the lost ones ($117M). Short caps add trades, cut interest and refusals; 53 % of cap exits are followed by another cap exit of the same book. |
| Redeployment | After a cap exit another book is funded in the same session after 4.5 % and within five sessions after 16.3 % of cap exits; the same book re-enters within five sessions after 21.7 %. |
| Chronology (governance label) | OFF reproduces A03 (0 of 112 fold chains supported). Under a fixed common cap 9–19 of 112 chains meet the support rule; at N ≥ 30 days only VGT pools do. The 2020–21 drawdown falls but the chained DD stays above $40,000 in ≥ 92 of 112 pools under every policy. 11 policies × 112 pools on one path: a label, not validation. |
| COPX | COPX rows gain from 45–60-day common caps; COPX-free rows never gain from caps ≤ 30 days. Every COPX entry a cap adds or moves is as illiquid as before (median 4–17× the fill minute's dollar volume): A03's execution caveat applies, more so to short caps (A04B first). |

## Bottom line

On 2016–2024 with A01's frozen phenotypes, an unconditional maximum hold is not a general improvement: a common cap
mostly cuts the long winners these trend-following books depend on, and its open-drawdown relief turns into realized and
banked drawdown. Its value is per book — chiefly releasing VGT's long-held capital, and specific durations on GDX, COPX
and IYT — so the cap belongs in A05 as a per-book searchable option with re-optimized phenotypes, not as a fixed common
policy. All positive row-level results are best-of-many comparisons on one development path; the chronology, COPX
execution (A04B) and causal selection (A04C) come first. Decisions before the next assignment are in `NEXT.md` §2.
