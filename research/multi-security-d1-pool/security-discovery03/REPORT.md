# MSD1-SD03 — report: comparable standalone D1 optimization of eleven non-technology securities (P1 continuation)

> **Evidence category:** formal historical research on the development window 2016-01-04 → 2024-12-31.
> **Conditional, discovery-informed chronological evidence.** SD02 chose the universe from full-history raw prices.
> Nothing here is validation, prospective evidence or deployment qualification. The study stops at **Gate D2**.
>
> **Status:** the campaign and reporting are complete (`SUMMARY.md`). The stop-time report of 2026-12-09 is at commit `dcc5e16e`.

## 1. Assignment and authorization

- **Original brief** (`brief/BRIEF.md`, sha256 `60291f6b…`): comparable standalone official GPU D1 research for the eleven
  non-technology names DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI and ITB, with hard ceilings of 40 GPU-job hours
  and 220 M official evaluations (pilot included). On 2026-12-09 the frozen sizing rule stopped it (incident I1): every
  frozen allocation projected above the 30 h planning bound.
- **Owner decision** (verbatim): "I’ll go with your recommendations". These words approve proposal **P1 only**
  (`AMENDMENTS.md` AM1). The decisions it approves:
  - S1: the P1 allocation — 6 broad replicates per cell, at most 2 rounds, L = 3;
  - S2: the budget — hard ceilings unchanged (40 h / 220 M, pilot included); planning bound 165 M and 32.1 h at one decimal;
  - S3: Gate D2 after the continued SD03.

  P2, P3 and P4 were not authorized. The actual worst-case margin was 7.88 h (19.7 %), not 25 %.
- **Continuation brief** (`brief/CONTINUATION_P1_AM1.md`, sha256 `9ec7387d…`, 114 lines, read in full).
- **Implementation:**
  - AM1 recorded (`aaa69f1b`);
  - code amendment A1 sealed through the guarded runner (`9956fb93`; code `260d2156…` → `a3a3baa4…`);
  - new sizing record `results/plan/sizing-AM1.json` (`fdca81f5`). The original `sizing.json` (STOP) is unchanged.

## 2. Method (unchanged from PROTOCOL.md 1.0.0 except the AM1 allocation)

- **Per symbol and cutoff:** a one-book D1-only official GPU search.
  - 9 lane cells: families A–D × decline gate OFF/ON, plus the protected plain-D1 lane P.A0.
  - Hold cap OFF or 5–180 days; fixed emergency policy ON/OFF; no cooldown.
  - 6 broad replicates per cell (R101–R106), plus at most 2 replicate rounds (R107, R108).
  - Refinement of the plain cell plus at most 5 full cells × L = 3 lanes.
  - Q1–Q6 qualification under `re-40-25-25@1.0.0`, liquidation basis.
  - The 2 % band rule.
  - A bank of 3–5 distinct roles, plus a diagnostic seed bank.
- **Folds:**

  | Fold | Training data | Out-of-sample slice |
  |---|---|---|
  | C19 | 2016–2019 | 2020-01-02 → 2021-12-31 |
  | C21 | 2016–2021 | 2022-01-03 → 2023-12-29 |
  | C23 | 2016–2023 | 2024-01-02 → 2024-12-31 |
  | C24 | 2016–2024 | none: it produces the final banks |

- **Causal order:** each selection was sealed and committed before its slice door opened.
- **Chronology:** the fold leaders and plain-D1 members are chained C19 → C21 → C23. Legacy support means chained net > 0
  and chained marked DD ≤ $40k. Strict three-cap support also requires principal loss ≤ $25k and banked DD ≤ $25k in
  every slice.
- **Economics:** one funded $100,000 slot, non-compounding; 11 % simple interest; 5 bps per side.
- **Coverage:** AM1 gives 55,296 base proposals per symbol-cutoff, against 73,728 under the frozen plan: 75 % of A01's
  broad depth (AM1).

## 3. Execution, budget and as-run record

| | Value |
|---|---|
| Official jobs | 81: pilot 4, symbol 44, slice 33. All complete. 0 failed, retried, skipped or cancelled. |
| GPU-job hours | **13.61** of 40 (planning bound 32.1). Worst-case reprojections: 28.7 h after C19, 24.2 h after C21, 19.1 h after C23. |
| Requested evaluations | **87,390,346** of 220 M: 85,231,926 fresh + 2,158,420 archive hits |
| Replicate rounds | C19 none. C21: GDX. C23: DE, ITB, KBE, XBI, XLV (XBI twice). C24: ITB, KBE, SLV, XBI, XLB (KBE twice). |
| Abstentions | none at any cutoff |
| Seals | `verify` 458/458. Slice CPU replays 33/33 identical to the GPU detail hashes. |
| Storage | 81 archives, 168.5 GiB → 14.4 GiB (zstd, 81 restore tests). Lowest free disk 236 GiB. |
| Elapsed | 2026-12-10T09:51Z → 2026-12-11T19:54Z. This includes an idle gap of 19 h (AM2 D-b). |

Measured job time ran at 0.42–0.47 × the pilot projection per symbol (`evidence/budget/REPROJECTIONS.md`).

**Deviations and disclosures:**

- **AM2 D-a:** `chains` and `fold C24` ran in one fail-fast unit.
- **AM2 D-b:** the C23 → `chains` gap, after a lost session watcher.
- **AM2 D-c:** new read-only report helpers.
- **AM2 D-d:** a type-only test fix.
- **Erratum E1:** the sealed slice-replay occupancy is the flat share, corrected in reporting.
- **Erratum E2:** `analyze.ts` counts 0 cap exits, corrected from the exit reasons.

No decision outside the brief was taken. P2, P3, SD04, A05 and A06 were not started.

## 4. The C24 banks (training-only, 2016-01-04 → 2024-12-31)

All eleven names have a qualified bank. 7 have 5 members. 4 have 4 members (DE, XME, KBE, XBI), each missing the
extended-recovery role. Every bank contains a qualified plain-D1 member.

## T5. C24 banks — every role (centre on D24; CPU-reconciled)

| Symbol | Role | Label | Id | Plain/full | Cap | Em. | Net | Robust R | Sel. P10 | Marked DD | Banked DD (liq.) | Worst PL (liq.) | Trades | Hold mean | $35k |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | robust-leader | `refine/D.A1/R101#2 robust` | `rc1-817d8eb5beb91299` | full | OFF | OFF | $187,294.00 | $180,071.22 | $176,281.42 | $31,716.91 | $12,746.32 | $12,702.64 | 10 | 69 | fail |
| DE | frequent-recovery | `broad/D.D0/R106#2 robust` | `rc1-9970119c87b0983e.h120.e1` | full | 120 d | ON | $155,220.29 | $144,330.38 | $140,021.15 | $26,637.37 | $15,512.47 | $7,894.81 | 17 | 37.53 | pass |
| DE | lower-risk | `refine/D.B0/R102#3 balanced` | `rc2-d439576cd7f2bfef` | full | OFF | OFF | $135,815.58 | $126,897.90 | $121,177.29 | $21,016.04 | $13,771.18 | $10,849.53 | 14 | 33.86 | pass |
| DE | plain-d1 | `refine/P.A0/R101#2 robust` | `39bdf2b42122470d` | plain | OFF | OFF | $184,617.82 | $179,146.68 | $175,454.78 | $32,315.24 | $12,746.32 | $12,702.64 | 10 | 69 | fail |
| GDX | robust-leader | `refine/D.C1/R101#2 robust` | `rc1-fecd6a9fc36f0bf4.h15` | full | 15 d | OFF | $180,058.86 | $172,055.32 | $159,987.70 | $20,051.25 | $18,161.93 | $13,116.99 | 47 | 13.94 | pass |
| GDX | frequent-recovery | `broad/D.B1/R104#2 robust` | `rc1-76415a4752e69994.h5` | full | 5 d | OFF | $161,440.45 | $140,237.11 | $130,765.57 | $23,803.82 | $17,176.67 | $10,234.93 | 97 | 5.55 | pass |
| GDX | extended-recovery | `refine/D.B0/R101#6 profit order` | `rc1-5d7af5ce8f72656f.h60` | full | 60 d | OFF | $190,404.45 | $138,715.75 | $115,099.37 | $17,744.39 | $9,831.59 | $7,070.55 | 19 | 23.68 | pass |
| GDX | lower-risk | `refine/D.C1/R103#2 balanced` | `rc1-b215d0ed59eb0ce6.h15.e1` | full | 15 d | ON | $173,829.35 | $143,929.72 | $130,884.51 | $17,280.74 | $12,640.17 | $8,421.79 | 21 | 11.19 | pass |
| GDX | plain-d1 | `refine/P.A0/R101#2 robust` | `2efa261e4f433eed` | plain | OFF | OFF | $170,231.40 | $138,308.26 | $115,259.70 | $20,563.67 | $13,150.04 | $9,878.82 | 18 | 25.28 | pass |
| IBB | robust-leader | `refine/D.A1/R102#6 profit order` | `rc1-6357fc7387d3fbfc.h60.e1` | full | 60 d | ON | $122,091.77 | $105,340.94 | $95,666.47 | $11,991.73 | $6,386.24 | $6,339.35 | 11 | 49.36 | pass |
| IBB | frequent-recovery | `broad/D.D0/R105#2 robust` | `rc1-69c1ed1da4e90ff4.h15.e1` | full | 15 d | ON | $82,946.30 | $80,008.28 | $74,844.86 | $13,422.03 | $11,643.40 | $5,614.20 | 24 | 13.04 | pass |
| IBB | extended-recovery | `refine/D.C0/R102#2 robust` | `rc1-789bae9b0c307338.h90` | full | 90 d | OFF | $130,295.61 | $104,043.46 | $93,628.51 | $16,052.13 | $13,463.41 | $9,844.08 | 15 | 87.2 | pass |
| IBB | lower-risk | `refine/D.B1/R101#3 balanced` | `rc2-6bab162725440aae.h60` | full | 60 d | OFF | $58,237.45 | $59,270.13 | $58,237.45 | $10,410.64 | $7,368.92 | $7,322.52 | 4 | 51.25 | pass |
| IBB | plain-d1 | `refine/P.A0/R103#2 robust` | `c806710601f95a0d` | plain | OFF | OFF | $89,764.29 | $75,100.93 | $65,880.84 | $16,082.61 | $6,386.24 | $6,339.35 | 10 | 53.5 | pass |
| XME | robust-leader | `refine/D.C1/R102#2 robust` | `rc2-8c86cf8532e24479.h45.e1` | full | 45 d | ON | $173,153.02 | $169,814.52 | $166,373.39 | $19,160.20 | $14,532.24 | $9,750.00 | 14 | 33.21 | pass |
| XME | frequent-recovery | `refine/D.A0/R101#2 robust` | `f4a333a60296393a.h10.e1` | full | 10 d | ON | $152,687.18 | $143,952.43 | $136,707.35 | $23,111.34 | $18,451.89 | $12,636.72 | 69 | 10.35 | pass |
| XME | lower-risk | `refine/D.B1/R102#3 balanced` | `rc2-14db9394cddf5d83.h30.e1` | full | 30 d | ON | $124,302.86 | $101,295.02 | $89,622.90 | $15,036.68 | $11,305.28 | $9,750.00 | 21 | 26.76 | pass |
| XME | plain-d1 | `refine/P.A0/R102#2 robust` | `96d2496eb180cd6c` | plain | OFF | OFF | $103,945.63 | $89,264.13 | $81,874.58 | $20,675.93 | $20,611.80 | $20,572.06 | 13 | 24.92 | pass |
| XLB | robust-leader | `refine/D.D1/R103#4 profit order` | `rc1-1f0814df98d38268.h90` | full | 90 d | OFF | $102,344.90 | $97,780.89 | $96,257.95 | $19,327.45 | $12,658.03 | $12,614.17 | 9 | 82.67 | pass |
| XLB | frequent-recovery | `refine/D.C0/R101#2 robust` | `rc1-5dc0913b39cedbb9.h45.e1` | full | 45 d | ON | $109,485.41 | $98,820.84 | $88,035.50 | $23,423.87 | $21,478.82 | $10,388.87 | 24 | 39.88 | pass |
| XLB | extended-recovery | `broad/D.D1/R106#2 robust` | `rc2-ecc31f6fc3854de2.h180` | full | 180 d | OFF | $81,925.92 | $82,499.25 | $81,701.75 | $20,024.61 | $13,530.64 | $12,614.17 | 6 | 147.33 | pass |
| XLB | lower-risk | `refine/D.D1/R102#3 balanced` | `rc2-8a073d3901b5caa5.h180` | full | 180 d | OFF | $62,429.12 | $53,599.17 | $42,757.74 | $12,031.06 | $8,314.58 | $8,233.22 | 22 | 16.23 | pass |
| XLB | plain-d1 | `refine/P.A0/R101#2 robust` | `13199b56ea03d0ce` | plain | OFF | OFF | $72,855.25 | $72,464.68 | $69,254.76 | $32,217.09 | $4,701.14 | $4,653.43 | 2 | 354.5 | pass |
| EWA | robust-leader | `refine/D.C1/R103#2 robust` | `rc1-5b3069d9d26e3da9.h120.e1` | full | 120 d | ON | $85,090.93 | $81,610.10 | $78,672.79 | $31,108.66 | $19,234.90 | $11,171.31 | 9 | 94.56 | pass |
| EWA | frequent-recovery | `refine/D.B0/R103#2 robust` | `rc1-709f40dcacda4f0c.h90.e1` | full | 90 d | ON | $74,299.01 | $67,669.07 | $62,911.63 | $26,731.57 | $18,308.32 | $9,750.00 | 8 | 63.25 | pass |
| EWA | extended-recovery | `broad/D.D1/R105#2 robust` | `rc1-d2ac42e91c72a27e` | full | OFF | OFF | $58,089.30 | $56,008.83 | $53,978.65 | $31,574.34 | $17,373.26 | $11,631.58 | 3 | 263.67 | pass |
| EWA | lower-risk | `refine/D.B1/R103#3 control alternative` | `rc1-36621933d3f904ea.h20` | full | 20 d | OFF | $97,758.61 | $41,304.50 | $32,095.46 | $18,134.32 | $12,075.63 | $8,769.58 | 30 | 17.9 | pass |
| EWA | plain-d1 | `refine/P.A0/R101#4 profit order` | `023449fdb286c2ae` | plain | OFF | OFF | $67,603.96 | $52,477.97 | $43,511.49 | $30,249.20 | $18,952.11 | $12,431.96 | 4 | 193 | pass |
| SLV | robust-leader | `refine/D.B1/R101#2 robust` | `rc2-3230dceb3c34dad7.h60.e1` | full | 60 d | ON | $169,339.14 | $148,472.39 | $142,907.91 | $17,614.27 | $4,524.59 | $3,972.20 | 19 | 42.47 | pass |
| SLV | frequent-recovery | `refine/D.C1/R103#3 balanced` | `rc1-4ebf2573f016725f.h30` | full | 30 d | OFF | $139,437.26 | $114,726.51 | $108,792.62 | $11,911.59 | $7,992.52 | $4,303.48 | 23 | 24.43 | pass |
| SLV | extended-recovery | `refine/D.C1/R101#2 robust` | `rc1-1facd8dfb6e38756.h180` | full | 180 d | OFF | $146,083.27 | $138,285.01 | $134,211.84 | $33,213.65 | $7,572.36 | $6,453.93 | 5 | 106.8 | fail |
| SLV | lower-risk | `refine/D.C1/R101#3 balanced` | `rc2-98a7a2f64fd89074.h30` | full | 30 d | OFF | $100,395.59 | $89,339.62 | $78,040.66 | $9,616.33 | $7,016.57 | $4,151.75 | 19 | 22.42 | pass |
| SLV | plain-d1 | `refine/P.A0/R103#2 robust` | `529013e3b8cbfdef` | plain | OFF | OFF | $141,236.09 | $134,995.40 | $132,238.39 | $31,551.90 | $9,897.40 | $8,919.86 | 8 | 68 | fail |
| XLV | robust-leader | `refine/D.D0/R102#2 robust` | `rc1-8a8585500397020f.h120` | full | 120 d | OFF | $61,221.45 | $59,673.65 | $58,301.12 | $11,948.33 | $3,156.13 | $3,107.45 | 4 | 105.75 | pass |
| XLV | frequent-recovery | `refine/D.C1/R102#2 robust` | `rc1-ee86590f609a027c.h60` | full | 60 d | OFF | $72,035.30 | $58,030.93 | $54,168.34 | $20,284.41 | $14,976.29 | $14,933.59 | 9 | 60.89 | pass |
| XLV | extended-recovery | `broad/P.A0/R105#2 robust` | `184bdf529fc73744` | plain | OFF | OFF | $51,701.34 | $50,486.36 | $50,024.02 | $18,948.86 | $1,478.90 | $1,429.61 | 1 | 672 | pass |
| XLV | lower-risk | `refine/D.C0/R103#3 balanced` | `rc2-bdb8b3323d03c58b.h30` | full | 30 d | OFF | $41,005.91 | $39,040.73 | $35,812.85 | $7,291.26 | $3,648.17 | $3,599.97 | 4 | 31.25 | pass |
| XLV | plain-d1 | `refine/P.A0/R103#4 profit order` | `63b12819095c51e4` | plain | OFF | OFF | $53,462.66 | $50,328.58 | $49,589.58 | $19,222.58 | $1,478.90 | $1,429.61 | 2 | 369.5 | pass |
| KBE | robust-leader | `refine/D.B1/R103#2 robust` | `rc2-7c54dadec4657705.h180.e1` | full | 180 d | ON | $155,163.59 | $139,707.39 | $128,540.74 | $22,276.43 | $14,182.38 | $6,510.75 | 9 | 113.44 | pass |
| KBE | frequent-recovery | `refine/D.D0/R103#1 profit` | `rc2-873e07eb3809aae7.h60` | full | 60 d | OFF | $125,930.26 | $112,304.10 | $105,240.93 | $23,423.88 | $14,843.86 | $5,432.37 | 39 | 14.38 | pass |
| KBE | lower-risk | `broad/D.D1/R106#2 robust` | `rc1-42ab2d9a848bc277.h45.e1` | full | 45 d | ON | $96,033.99 | $70,513.11 | $50,281.87 | $18,809.77 | $16,473.99 | $7,254.80 | 20 | 30.25 | pass |
| KBE | plain-d1 | `refine/P.A0/R101#2 robust` | `7b06d4e673183d9b` | plain | OFF | OFF | $88,854.25 | $74,107.52 | $66,984.66 | $24,882.99 | $18,648.89 | $18,474.55 | 30 | 11.3 | pass |
| XBI | robust-leader | `refine/D.D1/R102#2 robust` | `rc1-6e3a789cc0b7843c.h120` | full | 120 d | OFF | $181,870.33 | $173,069.30 | $163,906.94 | $23,773.59 | $12,588.23 | $12,544.35 | 10 | 86.1 | pass |
| XBI | frequent-recovery | `refine/D.D1/R101#2 robust` | `rc1-aef57dd508362dbc.h120` | full | 120 d | OFF | $157,820.60 | $147,437.43 | $140,119.58 | $22,331.86 | $11,781.68 | $9,750.63 | 10 | 56.4 | pass |
| XBI | lower-risk | `refine/D.B1/R101#3 balanced` | `rc2-a8ef0db6bb39ee0c.h60` | full | 60 d | OFF | $109,656.04 | $90,987.52 | $79,141.55 | $17,467.21 | $10,359.91 | $10,314.99 | 6 | 50.67 | pass |
| XBI | plain-d1 | `refine/P.A0/R103#2 robust` | `6e1229ec66f7eafc` | plain | OFF | OFF | $98,953.50 | $88,724.59 | $84,934.23 | $29,218.54 | $13,634.22 | $9,374.51 | 8 | 59.5 | pass |
| ITB | robust-leader | `refine/D.B1/R101#2 robust` | `rc2-282e9197fb6b59d0.h180` | full | 180 d | OFF | $155,071.66 | $133,683.71 | $123,335.28 | $31,221.67 | $15,607.31 | $6,005.21 | 13 | 63.38 | fail |
| ITB | frequent-recovery | `refine/D.C1/R103#2 robust` | `rc1-8bb1b9d24d9fb3be.h120.e1` | full | 120 d | ON | $141,948.24 | $128,368.70 | $116,937.48 | $22,950.13 | $18,437.15 | $10,262.68 | 41 | 31.44 | pass |
| ITB | extended-recovery | `refine/D.C0/R101#1 profit` | `rc2-829a6deeceec0930.h180` | full | 180 d | OFF | $159,450.26 | $112,742.47 | $103,673.48 | $27,075.57 | $17,346.18 | $10,562.05 | 12 | 100 | pass |
| ITB | lower-risk | `refine/D.B0/R101#6 profit order` | `rc2-a92bbd4390dcb9f9.h15.e1` | full | 15 d | ON | $96,678.92 | $75,817.92 | $69,101.02 | $16,377.81 | $13,225.82 | $3,556.83 | 28 | 5.46 | pass |
| ITB | plain-d1 | `refine/P.A0/R103#2 robust` | `043b84102d7b3758` | plain | OFF | OFF | $72,091.80 | $65,185.04 | $60,287.75 | $18,904.16 | $15,555.57 | $8,057.40 | 27 | 4.74 | pass |

### T5b. Shortfalls (a missing role is reported, never padded) and diagnostic seeds

| Symbol | Bank size | Missing roles | Diagnostic seeds (non-qualified; failed gates) |
|---|---|---|---|
| DE | 4 | extended-recovery | Q4; Q4; Q4 |
| GDX | 5 | — | Q3; Q3; Q3 |
| IBB | 5 | — | Q4; Q4; Q4 |
| XME | 4 | extended-recovery | Q3; Q3; Q3 |
| XLB | 5 | — | Q3; Q3; Q3 |
| EWA | 5 | — | Q4; Q4; Q4 |
| SLV | 5 | — | Q3; Q3; Q4 |
| XLV | 5 | — | Q4; Q4; Q4 |
| KBE | 4 | extended-recovery | Q3; Q3; Q3 |
| XBI | 4 | extended-recovery | Q3; Q3; Q3 |
| ITB | 5 | — | Q4; Q4; Q4 |

### T5b. Shortfalls (a missing role is reported, never padded) and diagnostic seeds

| Symbol | Bank size | Missing roles | Diagnostic seeds (non-qualified; failed gates) |
|---|---|---|---|
| DE | 4 | extended-recovery | Q4; Q4; Q4 |
| GDX | 5 | — | Q3; Q3; Q3 |
| IBB | 5 | — | Q4; Q4; Q4 |
| XME | 4 | extended-recovery | Q3; Q3; Q3 |
| XLB | 5 | — | Q3; Q3; Q3 |
| EWA | 5 | — | Q4; Q4; Q4 |
| SLV | 5 | — | Q3; Q3; Q4 |
| XLV | 5 | — | Q4; Q4; Q4 |
| KBE | 4 | extended-recovery | Q3; Q3; Q3 |
| XBI | 4 | extended-recovery | Q3; Q3; Q3 |
| ITB | 5 | — | Q4; Q4; Q4 |

**Bank diversity caveat.** Distinct identifiers and ledger signatures do not always mean distinct behaviour. DE's plain-D1
member has the same lot count (10), mean hold (69 days), interest, banked DD and principal loss as its robust leader:
net $184,618 against $187,294. XLV's
extended-recovery member is itself a plain phenotype. Gate D2's counts use the sealed bank sizes. A screening design
should consider deduplicating near-identical members (NEXT §4).

**The hold cap carries most of the risk control** (matched references, report-only, re-qualified with the feature OFF on
the same draws):

## T6. Matched references (report-only): C24 leaders with the cap and/or emergency ON, re-qualified with the feature OFF

| Symbol | Leader | Variant | Variant verdict | Leader net | Variant net | Leader marked DD | Variant marked DD | Variant robust R |
|---|---|---|---|---|---|---|---|---|
| GDX | cap 15 d, em OFF | cap OFF | not qualified (Q2, Q3, Q5) | $180,058.86 | $71,268.84 | $20,051.25 | $56,241.83 | $75,883.77 |
| IBB | cap 60 d, em ON | cap OFF | qualified | $122,091.77 | $84,367.83 | $11,991.73 | $17,135.22 | $65,548.18 |
| IBB | cap 60 d, em ON | emergency OFF | qualified | $122,091.77 | $122,091.77 | $11,991.73 | $11,991.73 | $105,340.94 |
| IBB | cap 60 d, em ON | cap and emergency OFF | qualified | $122,091.77 | $84,367.83 | $11,991.73 | $17,135.22 | $67,137.51 |
| XME | cap 45 d, em ON | cap OFF | qualified | $173,153.02 | $21,224.37 | $19,160.20 | $28,442.33 | $34,320.75 |
| XME | cap 45 d, em ON | emergency OFF | not qualified (Q2, Q3, Q5) | $173,153.02 | $140,458.29 | $19,160.20 | $39,725.22 | $135,871.70 |
| XME | cap 45 d, em ON | cap and emergency OFF | not qualified (Q2, Q3, Q5) | $173,153.02 | $4,592.66 | $19,160.20 | $41,972.66 | $24,433.72 |
| XLB | cap 90 d, em OFF | cap OFF | not qualified (Q3, Q5) | $102,344.90 | $46,643.01 | $19,327.45 | $39,732.66 | $45,823.51 |
| EWA | cap 120 d, em ON | cap OFF | not qualified (Q2, Q3, Q5) | $85,090.93 | $21,947.47 | $31,108.66 | $51,821.39 | $18,500.11 |
| EWA | cap 120 d, em ON | emergency OFF | qualified | $85,090.93 | $85,090.93 | $31,108.66 | $31,108.66 | $81,870.27 |
| EWA | cap 120 d, em ON | cap and emergency OFF | not qualified (Q2, Q3, Q5) | $85,090.93 | $20,855.56 | $31,108.66 | $55,070.91 | $19,302.35 |
| SLV | cap 60 d, em ON | cap OFF | not qualified (Q3) | $169,339.14 | $100,565.79 | $17,614.27 | $37,981.37 | $96,463.09 |
| SLV | cap 60 d, em ON | emergency OFF | qualified | $169,339.14 | $169,339.14 | $17,614.27 | $17,614.27 | $148,472.39 |
| SLV | cap 60 d, em ON | cap and emergency OFF | not qualified (Q3) | $169,339.14 | $100,565.79 | $17,614.27 | $37,981.37 | $96,463.09 |
| XLV | cap 120 d, em OFF | cap OFF | qualified | $61,221.45 | $48,717.30 | $11,948.33 | $27,528.27 | $47,565.60 |
| KBE | cap 180 d, em ON | cap OFF | not qualified (Q3) | $155,163.59 | $84,008.78 | $22,276.43 | $36,607.12 | $72,771.65 |
| KBE | cap 180 d, em ON | emergency OFF | qualified | $155,163.59 | $155,163.59 | $22,276.43 | $22,276.43 | $139,707.39 |
| KBE | cap 180 d, em ON | cap and emergency OFF | not qualified (Q3) | $155,163.59 | $84,008.78 | $22,276.43 | $36,607.12 | $72,771.65 |
| XBI | cap 120 d, em OFF | cap OFF | not qualified (Q3) | $181,870.33 | $86,602.33 | $23,773.59 | $29,935.47 | $78,962.80 |
| ITB | cap 180 d, em OFF | cap OFF | not qualified (Q2, Q3, Q5) | $155,071.66 | $129,970.94 | $31,221.67 | $47,074.33 | $74,538.35 |

- **Cap OFF:**
  - fails qualification for 7 of the 10 capped leaders (GDX, XLB, EWA, SLV, KBE, XBI, ITB);
  - cuts the net by 16–88 %;
  - raises the marked DD (GDX $20.1k → $56.2k; EWA $31.1k → $51.8k).
- **Emergency OFF:**
  - changes nothing at the centre for IBB, EWA, SLV and KBE (no emergency exit fired);
  - is decisive for XME, which fails Q2/Q3/Q5 without it (DD $19.2k → $39.7k).
- **Emergency use:** only XME's leader exits by the emergency rule, 3 times.

## 5. Fold-by-fold results — the 2020–21 and 2022–23 failures

Each fold leader was chosen on its own training door. The slice is its first out-of-sample period. Figures are slice-only:
net, marked DD, and banked DD and principal loss on the liquidation basis, reset at the boundary.

## T7-C19. Fold C19: the leader chosen on its training door, then its out-of-sample slice 2020-01-02 → 2021-12-31

| Symbol | Leader (cell, cap, em.) | Training robust R | Bank | Slice net (legacy) | Slice net (flat start) | Slice marked DD | Slice banked DD (liq.) | Slice PL (liq.) | Three caps | Bank members with slice net > 0 | Plain-D1 slice net |
|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | D.B0, OFF, ON | $112,142.44 | 5 | $51,652.60 | $56,741.75 | $25,478.95 | $19,305.41 | $9,750.00 | pass | 4/5 | $59,994.80 |
| GDX | D.D1, 45 d, ON | $91,695.12 | 5 | $38,793.37 | $38,793.37 | $38,183.74 | $26,815.87 | $14,661.95 | FAIL | 4/5 | −$14,501.73 |
| IBB | D.B1, 90 d, OFF | $69,954.57 | 5 | $4,408.08 | $4,408.08 | $15,504.63 | $11,601.93 | $5,558.21 | pass | 5/5 | $4,116.30 |
| XME | D.C1, 45 d, OFF | $108,124.25 | 5 | $7,520.31 | $7,520.31 | $46,551.59 | $46,459.96 | $20,925.47 | FAIL | 4/5 | $23,472.20 |
| XLB | D.C1, 60 d, ON | $30,129.13 | 5 | $8,226.71 | $8,226.71 | $42,043.19 | $42,091.78 | $11,513.10 | FAIL | 5/5 | $21,216.24 |
| EWA | D.C1, 30 d, ON | $39,808.38 | 5 | −$6,911.07 | −$6,911.07 | $20,623.44 | $19,647.11 | $17,029.72 | pass | 0/5 | −$32,238.62 |
| SLV | D.A0, 30 d, OFF | $39,316.76 | 5 | −$18,730.94 | −$19,288.44 | $48,363.37 | $41,093.85 | $33,187.05 | FAIL | 1/5 | −$12,543.07 |
| XLV | D.C0, 30 d, OFF | $33,759.13 | 5 | $9,703.44 | $9,703.44 | $35,373.88 | $27,900.89 | $8,166.30 | FAIL | 5/5 | $17,561.16 |
| KBE | D.A0, 180 d, OFF | $80,236.54 | 4 | $64,639.89 | $74,542.34 | $53,431.42 | $43,259.28 | $42,890.46 | FAIL | 2/4 | −$20,973.01 |
| XBI | D.C0, 60 d, OFF | $89,294.92 | 5 | −$11,475.27 | −$11,475.27 | $36,311.52 | $30,051.04 | $24,987.89 | FAIL | 2/5 | −$1,356.36 |
| ITB | D.B1, OFF, OFF | $94,890.86 | 4 | −$4,358.71 | −$4,287.04 | $46,945.65 | $27,549.67 | $22,469.74 | FAIL | 2/4 | $71,575.15 |

**C19 → 2020–21 (the crash and rebound).**

- **Profitable:** 7 of 11 leaders. The largest were KBE +$64.6k, DE +$51.7k and GDX +$38.8k.
- **Passed all three caps:** only 3 (DE, IBB, EWA).
- **Failure mechanism — risk, not profit.** The leaders chosen on 2016–2019 entered during or just before the February–
  March 2020 collapse:
  - marked DD > $40k: XME $46.6k, XLB $42.0k, SLV $48.4k, KBE $53.4k, ITB $46.9k;
  - banked DD > $25k: GDX, XME, XLB, SLV, XLV, KBE, XBI, ITB;
  - principal loss > $25k: SLV $33.2k, KBE $42.9k (one KBE lot lost $30.0k).
- **Losers:** EWA −$6.9k (4 of 5 lots exited at the hold cap), SLV −$18.7k (20 lots, 10/10), XBI −$11.5k and
  ITB −$4.4k lost outright.

## T7-C21. Fold C21: the leader chosen on its training door, then its out-of-sample slice 2022-01-03 → 2023-12-29

| Symbol | Leader (cell, cap, em.) | Training robust R | Bank | Slice net (legacy) | Slice net (flat start) | Slice marked DD | Slice banked DD (liq.) | Slice PL (liq.) | Three caps | Bank members with slice net > 0 | Plain-D1 slice net |
|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | D.D0, OFF, ON | $161,004.15 | 5 | $12,677.26 | $12,677.26 | $34,240.75 | $20,426.96 | $5,726.16 | pass | 5/5 | $28,562.09 |
| GDX | D.C0, 60 d, OFF | $181,314.26 | 4 | −$1,906.72 | $6,367.99 | $64,702.11 | $52,881.59 | $21,458.44 | FAIL | 3/4 | $18,734.49 |
| IBB | D.A0, 120 d, ON | $96,624.03 | 5 | −$5,042.40 | $2,508.18 | $29,858.04 | $25,745.60 | $7,679.57 | FAIL | 1/5 | −$32,672.40 |
| XME | D.A0, 60 d, ON | $163,715.91 | 4 | $52,753.25 | $55,773.31 | $28,187.66 | $19,667.11 | $10,083.77 | pass | 3/4 | $5,809.17 |
| XLB | D.A0, OFF, OFF | $101,413.08 | 5 | −$36,044.23 | −$1,676.89 | $40,011.15 | $1,676.89 | $1,676.89 | FAIL | 0/5 | −$38,849.65 |
| EWA | D.C1, 90 d, OFF | $58,129.94 | 5 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | pass | 1/5 | −$18,198.98 |
| SLV | D.B1, 60 d, OFF | $136,980.26 | 3 | $18,907.43 | $21,294.74 | $40,643.26 | $33,316.07 | $15,536.37 | FAIL | 1/3 | −$913.94 |
| XLV | D.A1, OFF, ON | $68,947.20 | 4 | −$29,285.77 | −$178.87 | $30,279.12 | $799.86 | $1,478.90 | pass | 0/4 | −$29,376.00 |
| KBE | D.A1, 180 d, ON | $127,291.06 | 5 | −$18,632.49 | −$18,632.49 | $24,826.43 | $22,933.28 | $9,887.53 | pass | 1/5 | $13,069.39 |
| XBI | D.D0, 120 d, OFF | $129,476.10 | 5 | −$10,370.07 | −$10,370.07 | $41,926.30 | $37,948.72 | $7,894.65 | FAIL | 0/5 | −$6,950.33 |
| ITB | D.C0, 180 d, OFF | $153,993.52 | 4 | −$11,748.73 | −$11,748.73 | $25,309.16 | $14,061.63 | $5,789.77 | pass | 2/4 | $1,386.67 |

**C21 → 2022–23 (the bear market and range).**

- **Profitable:** only 3 of 11 leaders (DE +$12.7k, XME +$52.8k, SLV +$18.9k). EWA made no trade.
- **Two failure mechanisms:**
  1. **Giveback of carried lots** opened before the boundary (2020–21 gains marked at the cutoff and lost before exit):
     - XLB −$34.4k: a lot entered on 2020-03-24 exited on 2022-06-13;
     - XLV −$29.1k;
     - GDX −$8.3k;
     - IBB −$7.6k;
     - XME −$3.0k;
     - SLV −$2.4k.

     The flat-start nets show it: XLB −$36.0k legacy against −$1.7k flat; XLV −$29.3k against −$0.2k.
  2. **New lots losing in the 2022 decline:**
     - XBI 3/12, −$10.4k;
     - KBE 0/4, −$18.6k;
     - ITB 1/3, −$11.7k;
     - IBB new lots 3/7.
- **Three caps:** 6 of 11 pass. The fails are GDX (DD $64.7k, banked $52.9k), IBB (banked $25.7k), XLB (DD $40.0k),
  SLV (DD $40.6k, banked $33.3k) and XBI (DD $41.9k, banked $37.9k).

## T7-C23. Fold C23: the leader chosen on its training door, then its out-of-sample slice 2024-01-02 → 2024-12-31

| Symbol | Leader (cell, cap, em.) | Training robust R | Bank | Slice net (legacy) | Slice net (flat start) | Slice marked DD | Slice banked DD (liq.) | Slice PL (liq.) | Three caps | Bank members with slice net > 0 | Plain-D1 slice net |
|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | D.A0, OFF, OFF | $180,507.93 | 4 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | pass | 0/4 | $0.00 |
| GDX | D.B1, 20 d, OFF | $167,080.30 | 5 | −$7,694.86 | −$7,555.51 | $7,694.86 | $7,591.72 | $4,907.59 | pass | 1/5 | $0.00 |
| IBB | D.C0, 60 d, ON | $106,167.04 | 5 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | pass | 0/5 | $0.00 |
| XME | D.C1, 45 d, ON | $173,747.05 | 4 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | pass | 0/4 | $0.00 |
| XLB | D.C0, 45 d, ON | $106,515.86 | 5 | −$4,048.61 | −$4,048.61 | $4,842.90 | $4,890.66 | $4,890.66 | pass | 0/5 | $0.00 |
| EWA | D.C0, 120 d, OFF | $76,342.47 | 5 | $7,026.96 | $7,026.96 | $9,874.50 | $3,803.74 | $3,803.74 | pass | 1/5 | $0.00 |
| SLV | D.D1, 60 d, OFF | $147,561.34 | 5 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | pass | 2/5 | $11,104.57 |
| XLV | D.C0, 30 d, OFF | $61,823.21 | 5 | −$5,477.81 | −$5,477.81 | $8,848.70 | $6,502.27 | $6,502.27 | pass | 0/5 | $0.00 |
| KBE | D.B0, 60 d, ON | $110,382.01 | 5 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | pass | 0/5 | $0.00 |
| XBI | D.A1, 120 d, OFF | $142,368.00 | 4 | $421.88 | −$5,613.40 | $12,774.09 | $9,494.79 | $9,494.79 | pass | 2/4 | $0.00 |
| ITB | D.D1, OFF, ON | $159,780.94 | 4 | −$10,208.06 | −$12,209.93 | $26,276.56 | $12,209.93 | $9,750.00 | pass | 0/4 | $0.00 |

**C23 → 2024.** The leaders were mostly idle: 5 of 11 made no trade (DE, IBB, XME, SLV, KBE). EWA +$7.0k and XBI
+$0.4k were positive; GDX, XLB, XLV and ITB were negative (−$4.0k to −$10.2k). All 11 pass the three caps in 2024.

## T12. Fold leaders in their slices — mechanism digest (sealed CPU replays `results/replay/<C>/<S>.json`)

A carried lot is one open at the cutoff close and kept under the legacy convention.
“Carried lots’ slice contribution” is the slice net minus the net of the lots opened in the slice: the giveback (or further gain) of
positions opened before the boundary. It equals the legacy minus flat-start difference when no flat-start lot differs.
Occupancy is corrected per erratum E1 (AMENDMENTS.md AM2): the sealed replay field `occupancy` is the share of slice
sessions FLAT at the close, so the share held = 1 − field.

| Fold | Symbol | Slice net (legacy) | Carried lots | Carried lots’ slice contribution | New lots | New lots’ net | New W/L | Cap exits | Worst realized lot | Occupancy (corrected, E1) | New-lot exit reasons |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C19 | DE | $51,652.60 | 1 | −$5,089.15 | 26 | $56,741.75 | 13/13 | 0 | −$9,750.00 | 58 % | trailing stop 12; emergency stop 3; trailing stop gap 2; maximum hold 9 |
| C19 | GDX | $38,793.37 | 0 | — | 15 | $38,793.37 | 6/9 | 3 | −$14,661.95 | 45 % | emergency stop gap 2; emergency stop 1; trailing stop 1; unconditional maximum hold 3; maximum hold 7; open 1 |
| C19 | IBB | $4,408.08 | 0 | — | 7 | $4,408.08 | 4/3 | 0 | −$5,275.83 | 5 % | trailing stop gap 3; trailing stop 4 |
| C19 | XME | $7,520.31 | 0 | — | 10 | $7,520.31 | 7/3 | 7 | −$20,925.47 | 56 % | protective stop 2; unconditional maximum hold 7; open 1 |
| C19 | XLB | $8,226.71 | 0 | — | 10 | $8,226.71 | 6/4 | 5 | −$11,513.10 | 48 % | protective stop gap 3; protective stop 1; trailing stop 1; unconditional maximum hold 5 |
| C19 | EWA | −$6,911.07 | 0 | — | 5 | −$6,911.07 | 4/1 | 4 | −$17,029.72 | 18 % | protective stop gap 1; unconditional maximum hold 4 |
| C19 | SLV | −$18,730.94 | 1 | $557.50 | 20 | −$19,288.44 | 10/10 | 7 | −$18,034.58 | 77 % | maximum hold 10; unconditional maximum hold 6; trailing stop gap 2; trailing stop 1; open 1 |
| C19 | XLV | $9,703.44 | 0 | — | 10 | $9,703.44 | 5/5 | 5 | −$8,166.30 | 25 % | trailing stop gap 1; protective stop gap 1; protective stop 2; trailing stop 1; unconditional maximum hold 5 |
| C19 | KBE | $64,639.89 | 1 | −$9,902.45 | 8 | $74,542.34 | 5/3 | 2 | −$30,027.51 | 74 % | maximum hold 2; trailing stop gap 3; trailing stop 2; unconditional maximum hold 1 |
| C19 | XBI | −$11,475.27 | 0 | — | 8 | −$11,475.27 | 5/3 | 3 | −$24,987.89 | 41 % | protective stop 1; trailing stop 2; trailing stop gap 1; unconditional maximum hold 3; open 1 |
| C19 | ITB | −$4,358.71 | 1 | −$71.67 | 4 | −$4,287.04 | 1/3 | 0 | −$22,469.74 | 37 % | protective stop 1; trailing stop 1; maximum hold 2 |
| C21 | DE | $12,677.26 | 0 | — | 7 | $12,677.26 | 3/4 | 0 | −$5,726.16 | 41 % | trailing stop gap 1; protective stop 3; trailing stop 2; maximum hold 1 |
| C21 | GDX | −$1,906.72 | 1 | −$8,274.71 | 9 | $6,367.99 | 5/4 | 4 | −$21,458.44 | 69 % | trailing stop 4; protective stop 1; unconditional maximum hold 4 |
| C21 | IBB | −$5,042.40 | 1 | −$7,550.58 | 10 | $2,508.18 | 3/7 | 1 | −$7,679.57 | 64 % | maximum hold 8; trailing stop 1; unconditional maximum hold 1 |
| C21 | XME | $52,753.25 | 1 | −$3,020.06 | 16 | $55,773.31 | 10/6 | 2 | −$10,083.77 | 69 % | trailing stop 7; emergency stop 3; emergency stop gap 1; trailing stop gap 1; maximum hold 2; unconditional maximum hold 2 |
| C21 | XLB | −$36,044.23 | 1 | −$34,367.34 | 1 | −$1,676.89 | 0/1 | 0 | −$1,676.89 | 25 % | maximum hold 1 |
| C21 | EWA | $0.00 | 0 | — | 0 | $0.00 | 0/0 | 0 | — | 0 % | — |
| C21 | SLV | $18,907.43 | 1 | −$2,387.31 | 11 | $21,294.74 | 3/8 | 3 | −$12,884.02 | 53 % | unconditional maximum hold 3; maximum hold 8 |
| C21 | XLV | −$29,285.77 | 1 | −$29,106.90 | 1 | −$178.87 | 0/1 | 0 | −$178.87 | 23 % | maximum hold 1 |
| C21 | KBE | −$18,632.49 | 0 | — | 4 | −$18,632.49 | 0/4 | 0 | −$9,887.53 | 8 % | maximum hold 3; emergency stop gap 1 |
| C21 | XBI | −$10,370.07 | 0 | — | 15 | −$10,370.07 | 3/12 | 0 | −$7,894.65 | 25 % | protective stop 4; protective stop gap 4; buffered intraday loss 2; trailing stop 2; maximum hold 3 |
| C21 | ITB | −$11,748.73 | 0 | — | 4 | −$11,748.73 | 1/3 | 0 | −$5,789.77 | 24 % | protective stop 3; trailing stop 1 |
| C23 | DE | $0.00 | 0 | — | 0 | $0.00 | 0/0 | 0 | — | 0 % | — |
| C23 | GDX | −$7,694.86 | 1 | −$139.35 | 3 | −$7,555.51 | 0/3 | 1 | −$4,289.27 | 4 % | maximum hold 3 |
| C23 | IBB | $0.00 | 0 | — | 0 | $0.00 | 0/0 | 0 | — | 0 % | — |
| C23 | XME | $0.00 | 0 | — | 0 | $0.00 | 0/0 | 0 | — | 0 % | — |
| C23 | XLB | −$4,048.61 | 0 | — | 1 | −$4,048.61 | 0/1 | 0 | — | 4 % | open 1 |
| C23 | EWA | $7,026.96 | 0 | — | 3 | $7,026.96 | 2/1 | 2 | $2,741.84 | 68 % | unconditional maximum hold 2; open 1 |
| C23 | SLV | $0.00 | 0 | — | 0 | $0.00 | 0/0 | 0 | — | 0 % | — |
| C23 | XLV | −$5,477.81 | 0 | — | 1 | −$5,477.81 | 0/1 | 1 | −$5,477.81 | 8 % | unconditional maximum hold 1 |
| C23 | KBE | $0.00 | 0 | — | 0 | $0.00 | 0/0 | 0 | — | 0 % | — |
| C23 | XBI | $421.88 | 1 | $6,035.28 | 1 | −$5,613.40 | 0/1 | 1 | −$5,613.40 | 21 % | maximum hold 1 |
| C23 | ITB | −$10,208.06 | 1 | $2,001.87 | 3 | −$12,209.93 | 0/3 | 0 | −$9,750.00 | 67 % | maximum hold 1; trailing stop gap 1; emergency stop 1 |

## 6. Chronology and its consequence

## T8. Chronology — fold leaders C19 → C21 → C23 chained (legacy and flat start) and the plain-D1 chain

| Symbol | Leader chain net | Chain marked DD | Legacy support | Strict three-cap | ≤ $35k | Continuous banked DD (liq.) | Slice nets C19 / C21 / C23 | Flat-start chain net | Plain-D1 chain net | Plain chain DD | Plain support / three-cap |
|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | $64,329.86 | $34,240.75 | supported | yes | yes | $30,013.14 | 51.7k / 12.7k / 0.0k | $69,419.01 | $88,556.89 | $32,715.78 | supported / no |
| GDX | $29,041.79 | $64,702.11 | no | no | no | $61,719.47 | 38.8k / −1.9k / −7.7k | $37,555.85 | $4,182.76 | $53,005.26 | no / no |
| IBB | −$684.32 | $33,489.52 | no | no | yes | $30,201.44 | 4.4k / −5.0k / 0.0k | $6,916.26 | −$28,606.10 | $48,727.43 | no / no |
| XME | $60,173.56 | $46,551.59 | no | no | no | $46,459.96 | 7.5k / 52.8k / 0.0k | $63,243.62 | $29,231.37 | $50,040.78 | no / no |
| XLB | −$31,916.13 | $43,651.99 | no | no | no | $109,039.09 | 8.2k / −36.0k / −4.0k | $2,501.21 | −$17,733.41 | $49,739.38 | no / no |
| EWA | $115.89 | $20,623.44 | supported | yes | yes | $19,647.11 | −6.9k / 0.0k / 7.0k | $115.89 | −$50,537.60 | $51,545.00 | no / no |
| SLV | $76.49 | $59,527.27 | no | no | no | $56,171.85 | −18.7k / 18.9k / 0.0k | $1,956.30 | −$2,452.44 | $41,153.56 | no / no |
| XLV | −$25,110.14 | $37,662.28 | no | no | no | $75,773.63 | 9.7k / −29.3k / −5.5k | $4,046.76 | −$11,864.84 | $35,118.56 | no / no |
| KBE | $46,007.40 | $53,431.42 | no | no | no | $57,107.98 | 64.6k / −18.6k / 0.0k | $55,909.85 | −$7,903.62 | $56,607.17 | no / no |
| XBI | −$21,523.46 | $59,541.76 | no | no | no | $51,553.24 | −11.5k / −10.4k / 0.4k | −$27,508.74 | −$8,306.69 | $44,209.55 | no / no |
| ITB | −$26,365.50 | $46,945.65 | no | no | no | $69,049.83 | −4.4k / −11.7k / −10.2k | −$28,245.70 | $72,911.82 | $68,708.06 | no / no |

- **Legacy and strict three-cap support:** only **DE** and **EWA**. EWA's support is marginal: +$115.89 over 2020–2024,
  with no trade in 2022–23.
- **Plain-D1 chain:** no name has strict support. DE's plain chain has legacy support (+$88.6k, DD $32.7k) but fails
  the principal-loss cap (C19 slice $25,228 > $25k).
- **Consequence (PROTOCOL §11):** the nine names without strict support have C24 banks that are **not deployment-
  qualified without an explicit owner decision**. In SD03, no name is deployment-qualified regardless (Gate D2). A
  security with a qualified bank but no chronological support is different from a security without a bank; SD03 has
  none of the latter (no abstention).
- **The C24 bank's training results are not the chain.** DE's C24 leader (cell D.A1) differs from its fold leaders
  (C19 D.B0 with emergency ON, C21 D.D0 with emergency ON, C23 the plain cell).

## 7. Relationship to SD02 (no retuning)

- **Spearman correlations with SD02's consolidated ranks:**
  - training robust-net rank ρ = 0.16;
  - chronological rank ρ = 0.52.
- **Where the discovery screen predicted D1 well:** DE (SD02 rank 1; first everywhere) and GDX (rank 5; training 3).
- **Where it failed to predict D1:**
  - XBI (SD02 rank 52) and ITB (60) trained 2nd and 7th but have negative chains;
  - IBB (8) trained 8th with no support;
  - EWA (10) is 10th in training but 2nd chronologically.

The SD02 ranks were used as sealed (`security-discovery02/results/scores/rankings.csv`, `53178608…`). Nothing was retuned.

## 8. Comparison with N/original and N/emergency (informed references, not validation)

**Source and definitions** were verified in `docs/integrations/2026-12-03-n-emergency/VERIFICATION.md`, period table row
"A1 development":

- the same window, 2016-01-04 → 2024-12-31 continuous;
- the same economics: one $100k slot, non-compounding, 11 % interest, 5 bps;
- multi-book configurations, D1 GDX with Growth books.

No reference was replayed.

| Metric | N/original = N/emergency | Best SD03 C24 leader (DE) | Range over the 11 C24 leaders | SD03 basis |
|---|---:|---:|---|---|
| Marked net | $388,031.02 | $187,294.00 (48 %) | $61,221 – $187,294 (16–48 %) | centre, CPU-reconciled |
| Interest | $61,479.45 | $20,794.52 | $12,748 – $30,770 | — |
| Costs | $3,424.87 | $1,104.10 | $437 – $4,800 | — |
| Max marked DD (reset) | $19,459.83 | $31,716.91 | $11,948 – $31,717 | minute marked, reset |
| Max banked DD | $10,335.73 | $12,746.32 | $3,156 – $19,235 | liquidation (*) |
| Max trade principal loss | $8,092.81 | $12,702.64 | $3,107 – $13,117 | liquidation |
| Lots | 32 | 10 | 4 – 47 | funded lots |

(\*) The reference's "max banked DD" basis is not stated in its source table. SD03's is the liquidation basis.
Its trade principal loss is liquidation-based, as is SD03's.

- **Net:** no single-security C24 leader reaches half of the multi-book references' development net.
- **Marked DD:** only XLV ($11.9k), IBB ($12.0k), SLV ($17.6k) and XME ($19.2k) have a lower marked DD than the
  references, and they earn $61k–$173k.
- **Chronology:** the references' figures are not a fold chain either.

These are in-sample C24 figures on the training window, compared with informed multi-book references. They imply nothing
about pools of these securities, which are Gate D2's question.

## 9. Gate D2 (summary; the plan is in `NEXT.md`)

- **Banks:** eligible C24 banks for all 11 names, sizes b = DE 4, GDX 5, IBB 5, XME 4, XLB 5, EWA 5, SLV 5, XLV 5,
  KBE 4, XBI 4, ITB 5.
- **Security subsets:** 1,023 (11 singles + 1,012 multi-security).
- **Frozen-phenotype configurations:** Σ_S Π b_i = **1,148,099**, against 143,979 if every bank had three:

  | Pool size | Configurations |
  |---|---:|
  | 1 | 51 |
  | 2 | 1,181 |
  | 3 | 16,391 |
  | 4 | 151,491 |
  | 5 | 978,985 |

- **Over the strictly supported names only** (DE, EWA): 29 configurations.

## 10. Limitations

- **Evidence label:** discovery-informed universe, development window only, no validation. 2025–2026 is not a pristine
  holdout (ROADMAP 2026-12-09).
- **2020 concentration:** the development-window profitability is dominated by the 2020 crash and rebound (RANKINGS §3).
- **Thin chronology:** three slices, one fold leader each. A slice is a single path; legacy support is a coarse test.
- **Reduced depth:** AM1 searched at 75 % of A01's broad depth with the lightest refinement (L = 3). Better optima may
  exist, and the chain might change with them.
- **Bank sizes overstate diversity** (§4).
- **Errata:** E1 and E2 affect report-only fields only.
