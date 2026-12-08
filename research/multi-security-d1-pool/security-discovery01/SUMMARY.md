# MSD1-SD01 — summary (systematic local security discovery: raw-price pullback/recovery ranking)

Development window 2016-01-04 → 2024-12-31 only; the reserved window 2025-01-01 → 2026-10-23 stayed sealed. COPX excluded
(metadata only); A04E cancelled; cooldown OFF and untouched. **Zero official GPU evaluations; no D1 or pool backtests; no
downloads.** Every dollar figure is a raw-price proxy for one hypothetical $100k slot, not a D1 result. Nothing is
selected for optimization or deployment. Details: `REPORT.md`; complete list: `RANKINGS.md`; decisions: `NEXT.md`.

## What ran

- **Inventory (metadata only):** 93 local symbol entries → 67 analyzable (61 ETFs + DE, DIS, ITB, MSFT, QQQ, TSLA, all
  with audited, physically bounded D24 doors), 2 excluded (COPX, BTCUSDT), 14 blocked (GDXJ, OIH, XLRE: no bounded view;
  11 Stooq-only daily names), 10 duplicates.
- **Frozen before any data was opened** (`results/protocol-freeze.json` `2388ddeb…`, commit `7fb78ee0`): detector (60-session
  high of previous closes, next-open entry, one event per threshold per episode), full grids (7 θ × 6 τ × 8 h), economic
  proxy (5 bps per side, 11 % simple interest), folds, liquidity gate, equal-weight five-component score, ties, sensitivities.
- **Executed:** 73 verified door openings (all ≤ 2024-12-31), 2,264 sessions per security, five configurations, causality
  check (0 mismatches in 9,645 outcomes), deterministic rerun (33/33 identical), 26 SVG charts; ≈ 4 minutes of CPU.

## What we found

| | Result |
|---|---|
| Leaders (score) | IYT, IBB, IGV, DE, MSFT, QQQ, XLY, SLV, GDX, SMH, XME, XLB, IWM, XHB, IJR, VGT, XBI, IWF, XLV, KRE |
| Proposed for SD02/SD03 review (frozen rule) | IBB, IGV, DE, MSFT, QQQ, XLY, GDX, SMH, XME, XLB, XHB, IJR, VGT, XBI, IWF, XLV, KRE, KBE, XLK, TSLA; reserve ITB, MTUM, XRT, XLP; liquidity review IYT |
| Reference six | DE #4, GDX #9, VGT #16 (proposed); ITB #27 (reserve); DIS #35 (below median); IYT #1 but liquidity REVIEW (2024 median $29.5M) and fragile (HYS rank 46) |
| Liquidity | 52 CLEAR PASS, 12 REVIEW (IYT, ILF, VPU, DBC, QUAL + 7 bond ETFs with too few events for the minute check), 3 CLEAR FAIL (KIE, VOOG, EDV: 2016–19 medians < $10M) |
| Sample size | events are sparse under the primary rule: 709 at 5 % across 67 securities; median 10 baseline episodes; 3 HIGH, 35 MEDIUM, 29 LOW confidence |
| Stability | median rank range 24 places over 11 variants; DE, QQQ, SMH, XME, IGV stable; GDX (2–57), XLY, IYT, SLV, IJR, MSFT unstable |
| Time | the proposed names' R1 proxy lost in 2020 (−$30k summed) and 2022 (−$32k), gained in every other year; fold F3 (2022–23) median R1 hit rate 0 % |
| Complementarity | pullbacks are synchronized (median ±1-session lift 7.4 among proposed names); GDX is the main low-overlap name |
| Laggards | bond and low-volatility ETFs (rare 5 % pullbacks: missing evidence, not proven failure); 13 names with negative median productivity |

## Bottom line

A broad, mostly US-equity growth/cyclical set (IBB, IGV, DE, MSFT, QQQ, SMH, XME, …) shows the most frequent and
productive pullback recoveries on 2016–2024 raw prices, but samples are small, ranks depend on the rearm rule and on 2020,
and pullbacks co-move — more names will not diversify one slot in a crash. The list is a starting point for **SD02**
(≈ 50–100 more ETFs with bounded split-only daily data, the same frozen code) and then **Gate D1**; SD03 on 12–15 names
would cost ≈ 22–27 GPU-job hours. Owner decisions: `NEXT.md` §2.
