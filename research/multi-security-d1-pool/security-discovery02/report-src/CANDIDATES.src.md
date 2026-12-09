# MSD1-SD02 — proposed SD03 candidates (for the owner's Gate D1 decision; nothing is approved here)

Rule (PROTOCOL.md §10, frozen before results): MAIN group, consolidated score above the MAIN median (0.473),
consolidated confidence ≠ LOW, not QBLOCK, liquidity CLEAR PASS or DAILY-PASS not flagged by the minute check; tiers in
consolidated order. **39 names are eligible.** No forced count, no forced inclusion of DE, DIS, GDX, ITB, IYT or VGT, no
sector quota, no minimum pool size; a one-security outcome remains a legitimate future finalist. SD02 approves nothing.

## 1. Tiers

{{frag:candidates}}

Columns: ranks and scores per detector (R-H/HYS/APR); minimum cohort median turnover (daily-only names after the 1.0787
calibration); instability = consolidated rank range over 17 variants; APR R1 = 5 % trigger, 5 % target, 30 days; C3 =
proxy net $ per occupied day; C4 = P10 path MAE.

### 1.1 Rationale and risks (one line each)

| Name | Why it ranks | Main risk / caveat |
|---|---|---|
| **DE** | #1 in HYS and APR, #5 R-H; HIGH confidence; most stable leader (range 1–5); the least synchronized with other tier names (R-H co-trigger with GDX, SLV, AMD = 0) | single stock (earnings/event risk); "frequent & slow" APR profile |
| EWT | #2 R-H and HYS; minute-verified liquidity | APR #28 (instability 26); Taiwan/semiconductor exposure overlaps SMH/SOXX/NVDA |
| SMH | top 10 in all three detectors; stable (4–12) | semiconductor cluster: SMH/SOXX co-trigger 0.87–0.89 within ±1 session |
| **GDX** | R-H #3; R-H productivity $258/day (second in the tier after EWA's $281) | HYS #24; gold-miner regimes; GDX/SLV co-trigger 0.46 (R-H) |
| NVDA | top 11 in all detectors; 183 APR and 49 R-H 5 % local cycles (only AMD has more APR cycles: 225) | deep adverse paths (APR R1 P10 path MAE −17.8 %); single stock; part of the semiconductor cluster |
| SOXX | APR #4, R-H #6 | HYS #21; near-identical exposure to SMH |
| IBB | APR #5, HYS #10 | crossing correction moved its R-H rank (SD01 #2 → #16 on D24) |
| AMD | R-H #4; high productivity ($124/day APR) | deepest tail of the tier (−18.6 %); single stock; semiconductor cluster |
| EWA | R-H #1 with the tier's highest R-H productivity ($281/day) | APR #39, very unstable (range 1–60); few events (R-H 13 cycles); turnover $37M minimum (calibrated daily proxy; minute ratio 0.70 %) |
| XLB | HYS #6, APR #8 | R-H #21; "infrequent & slow" |
| QQQ | balanced 12/16/15; stable (4–20) | technology cluster with VGT/XLK (co-trigger 0.54–0.71) |
| XME | HYS #5, APR #12 | R-H #30 (R-H productivity −$1.9/day) |
| **VGT** | APR #14 | near-identical to XLK (co-trigger 0.82–0.93); HYS #28 |
| EWU | 18/22/25 | instability 64 (range 7–71); R-H only 8 cycles; turnover minimum $37M |
| VIG | HYS #14, APR #17 | R-H #43; low frequency (R-H 15 cycles) |
| IGV | R-H #15 | MEDIUM confidence (QREVIEW sparse minutes); APR #37 |
| XLK | APR #9 | R-H #34, HYS #37; technology cluster |
| SLV | R-H #17 (R-H productivity $179/day) | APR #50; silver regimes; co-triggers with GDX |
| XLV | HYS #18, APR #20 | R-H #47; "infrequent & slow" |
| GOOGL | APR #13 | R-H #62 (R-H productivity −$10.3/day); single stock |

### 1.2 Concentration of exposures inside the tiers (labels, not removals)

Semiconductors: SMH, SOXX, NVDA, AMD and EWT (Taiwan); technology: QQQ, VGT, XLK, IGV, GOOGL; precious metals: GDX, SLV;
international developed: EWA, EWU; defensive/quality: VIG, XLV. A 12-name SD03 universe built strictly by rank would
contain five semiconductor-linked names. SD02 does not eliminate any of them (the brief forbids quotas); SD04's pool
screening will measure whether they crowd each other out in one slot. Pairwise matrices: `results/complementarity/`,
chart `charts/overlap-tiers.svg`, REPORT.md §7.

## 2. Review lists (owner decides; no override)

- **Liquidity REVIEW above the median:** IYT (#34; cohorts $26–46M, two below $30M; A04B borderline minute evidence),
  IHI (#35; 2016–19 median $18M), SCHG (#41; 2016–19 median $19M), VPU (#46; medians $16–47M).
- **Divergent profiles** (a single detector's top 15, outside the tiers): CIBR (#2; top 15 in all three detectors;
  **CLEAR FAIL** only because 2016–19 turnover was $2M — $121M in 2026), EZA (#12; CLEAR FAIL, turnover has fallen to
  $5–11M), KIE (#14; HYS #3, APR #3; CLEAR FAIL $7–74M), PICK (#16; R-H #7; CLEAR FAIL), XLF (#25; HYS #11), EWW (#28;
  HYS #13), IYT (#34; R-H #13), IHI (#35; R-H #10), MSFT (#40; R-H #14, HYS #81).
- **Reserve (21–30):** XLF, IWF, FDN, EWW, KBE, VOO, XHB, AMZN, IEMG, XLP — VOO and AMZN are DAILY-PASS with the minute
  check pending (rank > 30 rule).
- **Non-MAIN:** none has a would-be rank ≤ 20 (GDXJ ≈ 26, PAVE ≈ 30, XLC ≈ 80, OIH ≈ 94; QUAL ≈ 58 / MTUM ≈ 66 frozen,
  ≈ 41 / 30 exploratory with the split).

## 3. Excluded, blocked and below-threshold names (exact reasons)

| Category | Names | Reason |
|---|---|---|
| CLEAR FAIL (16) | ARKK, CIBR, DBA, EDV, EZA, IAI, ICLN, JETS, KIE, LIT, PAVE, PICK, SIL, TAN, URA, VOOG | some covered cohort median below $10M (frozen rule; several are liquid today: CIBR, SIL, URA, ARKK) |
| REVIEW (12) | DBC, EWG, IHI, ILF, ITA, IYT, KWEB, MTUM, QUAL, SCHG, VPU, XLRE | turnover $10–30M or P10 < $5M in a cohort (MTUM, QUAL also QBLOCK) |
| NONCOMPARABLE (2) | QUAL, MTUM | QBLOCK: 4-for-1 split 2026-11-05 missing from the ledger (AM3) |
| SHORT (4) | GDXJ, OIH (local data from 2016-05-02), PAVE (2017-03), XLC (2018-06) | ranked apart with would-be ranks |
| Below the median or LOW confidence | the remaining MAIN names (`RANKINGS.md` §1) | rule, not a judgment of quality |
| Excluded by owner/product rules | COPX (permanent owner exclusion), crypto (BTCUSDT, IBIT, BITO), leveraged/inverse (TQQQ, SOXL, NUGT, JNUG, LABU, SQQQ, SH, UVXY) | brief §0 |
| Considered, not analyzed | 21 near-identical exposures, 8 expected-illiquid funds, BOTZ (overlap, 2016-09 inception), VXX (structure), 10 Stooq aliases of analyzed files | `REPORT.md` inventory |
| Blocked | none — all 14 SD01-blocked names recovered at no cost | — |

## 4. Data needs before SD03

1. **Minute data for SD03 names already exist** for every minute-local tier name (canonical files + SD02 tails); daily-only
   tier names (EWT, NVDA, SOXX, AMD, EWA, EWU, GOOGL) would need SIP minute history for D1 standalone research (the
   repository's `npm run datasets -- import` path; existing entitlement, no cost) under SD03's own protocol and doors.
2. SD03's development/validation split must account for the discovery-informed 2025–2026 window (`DATA_BOUNDARY_AUDIT.md`
   §3–§4).
3. QUAL/MTUM: add the 2026-11-05 split to the ledger through the normal corporate-action procedure if either is wanted.

## 5. Computational estimates (REPORT.md §9; `results/pools/planning.json`)

| Universe | Security sets (1–5) | Configurations, 3 phenotypes each | SD03 standalone search, GPU-job h mid (range) | SD04 count-capped progressive screen, h mid (range) |
|---|---|---|---|---|
| 12 (A-core) | 1,585 | 239,121 | 21.6 (16–43) | 2.5 (1.3–5.1) |
| 15 (Tier A) | 4,943 | 853,569 | 27.0 (20–54) | 3.0 (1.5–5.9) |
| 20 (A + B) | 21,699 | 4,192,467 | 36.0 (27–72) | 5.2 (2.6–10.4) |

The indicative 24–48 GPU hours (not an authorization) cover SD03 on 12–15 names plus SD04's count-capped screen; 20 names
or any full-instrument stage need a larger, separately approved budget.
