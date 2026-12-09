# MSD1-SD02 — summary (expanded security discovery and recurring-recovery detection)

**Status: complete; for the owner's Gate D1 review.** Descriptive raw-price discovery only — zero official GPU
evaluations, zero D1/pool/strategy backtests, no parameter fitted, no money spent. Every dollar figure is a frozen proxy
on a hypothetical $100k slot (5 bps per side, 11 % simple interest), not a D1 result.

## Data snapshot

- **Window: 2016-01-04 → 2026-12-08** (latest completed NYSE session at the snapshot, determined 2026-12-09 07:27 ET;
  the 2026-12-09 session excluded). Authorized for SD02 discovery only (brief §1).
- **108 analyzed** (target 100–120): 70 from local Alpaca SIP minute files (read-only snapshot pins + SIP minute tails to
  2026-12-08, overlap rows identical) and 38 from Alpaca SIP daily bars (raw + vendor split steps; comparable to minute
  data: median 0 bps, p99 ≤ 15 bps). **All 14 SD01-blocked names recovered**; 0 unavailable; 53 more names considered and
  not analyzed, each with a reason; COPX never opened.
- Groups: **MAIN 102** (ranked), SHORT 4 (GDXJ, OIH, PAVE, XLC), NONCOMPARABLE 2 (QUAL, MTUM: a 4-for-1 split on
  2026-11-05 missing from the split ledger; exploratory AM3 places them ≈ #41 / #30).

## Major results

- **Three frozen detectors** — R-H (full recovery), HYS (hysteresis), new **APR** (observed rebound ≥ θ/2, then a local
  reference) — all with the new initial-crossing rule; SD01 reproduced exactly (bridge: 0 mismatches in 2 × 2.2 M fields;
  ranks 67/67).
- **Consolidated top 10 (MAIN):** DE, CIBR, EWT, SMH, GDX, NVDA, SOXX, IBB, AMD, EWA. CIBR fails liquidity (2016–19
  turnover $2M), so the **proposed Tier A-core is DE, EWT, SMH, GDX, NVDA, SOXX, IBB, AMD, EWA, XLB, QQQ, XME**; A-ext VGT,
  EWU, VIG; Tier B IGV, XLK, SLV, XLV, GOOGL (`CANDIDATES.md`). Daily-only contenders passed a first-hour minute check.
- **Reference six:** DE #1 (the most stable leader), GDX #5, VGT #17, IYT #34 (liquidity REVIEW, as in SD01), ITB #60,
  DIS #90.
- **Recurring detection:** APR finds 5.6× more 5 % events than R-H and its re-entries within a cycle succeed as often as
  first entries (52.9 % vs 46.4 % at 5 %); 31 % of HYS's partial rearms happen only because the rolling high decays.
  **Per occupied day R-H is the most productive** ($64 vs APR $38 at 10 %/5 %/30 d); APR earns the most total proxy net.
- **Fragility:** detectors agree only moderately (Spearman 0.62–0.71); median rank range over 17 variants is 39 places;
  excluding 2020 moves ranks most. Pullbacks cluster in market-wide episodes; 2022–2023 is the loss cohort at shallow
  triggers; the semiconductor names (SMH, SOXX, NVDA, AMD, EWT) are one exposure cluster inside Tier A.
- **Liquidity (uniform gate):** CLEAR PASS 60 + 8 minute-verified daily names, DAILY-PASS pending 12, REVIEW 12, CLEAR FAIL
  16. The MININSUF fix clears SD01's bond-ETF review cases.

## Caveats

- **The former reserved window 2025-01-01 → 2026-10-23 (and later) is now discovery-informed** at the security-selection
  level: never again a pristine holdout for finalists of this universe (`DATA_BOUNDARY_AUDIT.md`).
- Survivorship (universe chosen from funds alive in 2026); price-only basis (no dividends); daily turnover is a calibrated
  proxy for 38 names; ranks are not shown to predict D1 profits.
- Process disclosures: AM1 (an SD01 evidence file rewritten by a start check, restored from Git), AM2 (post-freeze
  presentation tools), AM3 (exploratory QUAL/MTUM).

## Suggested next decisions (`NEXT.md`)

Approve an SD03 universe (12–15 names; ≈ 22–27 GPU-job hours mid), decide the liquidity review cases (IYT, CIBR/SIL),
require minute history/checks for daily-only names, and commission an SD03 protocol whose data boundary treats 2025–2026
as discovery-informed.
