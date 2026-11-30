# Standalone D1·MSFT (arm D)

**Verdict: development-qualified at C24, chronologically UNSUPPORTED (sequential net −$26,145, DD $76,766), the C24 primary
LOSES in the validation (V1 fails: −$4,908) and its evidence is INSUFFICIENT (7 lots, 3 episodes, top episode 55.7 %).**
Not a candidate. Research only; nothing adopted.

## What the arm is

D1·MSFT alone in the one $100,000 slot, with the Growth book disabled. The search covered 8 protected D1 cells: structures
A0/A1 (no protective stop), B0/B1, C0/C1 and D0/D1 (protective stops and adaptive holds). Each cell had 8 base replicates
and 8 lanes per refined cell, under NL0's original selection rule. Two external controls sit beside it: New L0's and
N/original's VGT D1 books projected unchanged onto MSFT. They are descriptive, never seeds or finalists.

## Findings

1. **Chronology.**
   - C19 `D.D1/R104#1` → 2020–2021: +$19,779, DD $30,032.
   - C21 `D.C1/R108#1` → 2022–2023: **−$50,778, DD $67,539 (breach)**. It entered 16 lots, and 12 of them lost, ten on the
     protective stop at about −$5,100 to −$5,500 each and two gapped through it.
   - C23 `D.B1/R102#1` → 2024: +$5,003, DD $19,431.
   - Chained: **−$26,145 / $76,766 → unsupported**. The report-only D-A sub-population (family A only) chains
     +$35,789 / $70,873, also unsupported.
2. **C24 primary `C24/D/refine/D.D1/R108#1 profit`** (`rc2-a30872b6f620c3d7`):
   - Development: $165,257 with a DD of $28,924. The confirmation robust net is $69,784, the p90 DD $29,909, and 0 % of
     draws breach.
   - It took only **7 lots**, all entered from 2020 onwards (2016–2019 is flat). One lot, 2020-09-18 → 2022-01-10, made
     +$42,692 after giving back $21,917 from its best mark.
   - (d) fails on all three items: ES1 (7 < 10 lots), ES2 (3 < 5 episodes) and ES3 (top winning episode 55.7 % > 50 %).
3. **Validation (FULL, once): −$4,908, reset DD $11,937** (2025 −$4,228, 2026 −$679). The lot carried in from 2024-08-05
   (+$3,860 at the boundary) exited 2025-02-03 at −$368. The one further lot ended at its maximum hold (−$679). The
   validation neighbourhood agrees (median −$679, p10 −$4,230, no breach).
4. **Roles.**
   - D/balanced `D.B0/R107#2` (+$35,627 / $23,445) and D/lower-drawdown `D.C0/R108#5` (+$6,820 / $16,002) pass V1–V3 in
     the validation.
   - D/robust-profit `D.D1/R105#2` loses (−$1,573).
   - Role holders are descriptive and never nominated. Their development evidence is thin (4–8 lots).
5. **The controls** (fixed VGT D1 books, chosen with later data in view; descriptive):
   - New L0's D1 on MSFT: development $30,917 / $19,078, validation +$32,927 / $20,096.
   - N/original's: $34,666 / $13,257 development, +$31,296 / $21,021 validation.
   - In 2022–2023 they earned about +$26k at DDs of $11k–$13k, the slice where every searched D1 primary breached. This
     contrast is the arm's clearest lesson, but it is not an independent test.

Sections A–I below carry every figure.

---

_Sections A–I below are generated from the sealed records by `tools/msft-d1-growth/arm-reports.ts` (report-only; no evaluation)._

## A. Search effort, coverage and convergence per cutoff

| Cutoff | Lanes (broad / refine) | Replicates | Rounds (✓ fired) | Requested | Fresh | GPU wall (s) | Islands per lane (count) | Stop reasons | Cells with a feasible fit | Label |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | 64 / 64 | 8 | 1✗ | 3,746,912 | 3,577,228 | 1,201.2 | 2: 36, 3: 25, 4: 67 | triggers not met 128 | 8 / 8 | converged by the frozen rules |
| C21 | 64 / 64 | 8 | 1✗ | 3,694,015 | 3,517,912 | 1,317.2 | 2: 40, 3: 18, 4: 62, 5: 8 | triggers not met 128 | 8 / 8 | converged by the frozen rules |
| C23 | 64 / 64 | 8 | 1✗ | 3,838,948 | 3,641,314 | 1,307 | 2: 17, 3: 34, 4: 72, 5: 5 | triggers not met 128 | 8 / 8 | converged by the frozen rules |
| C24 | 72 / 64 | 9 | 1✓ 2✗ | 3,945,314 | 3,749,844 | 1,614.4 | 2: 25, 3: 30, 4: 74, 5: 7 | triggers not met 136 | 8 / 8 | converged by the frozen rules |

## B. Qualification (Q1–Q6) per cutoff and stage

| Cutoff | Stage | Members | Qualified | Failed gates (count) | External controls (qualified? failed gates) |
|---|---:|---:|---:|---:|---:|
| C19 | broad | 192 | 191 | Q4 1 | New L0: no (Q1 Q4 Q5 Q6); N/original: no (Q1 Q4 Q5 Q6) |
| C19 | refine | 336 | 334 | Q4 2 | — |
| C21 | broad | 191 | 180 | Q4 8, Q3 3 | New L0: yes; N/original: yes |
| C21 | refine | 345 | 321 | Q3 2, Q4 20, Q5 2 | — |
| C23 | broad | 192 | 182 | Q3 4, Q4 5, Q5 1 | New L0: yes; N/original: yes |
| C23 | refine | 320 | 310 | Q3 5, Q4 5 | — |
| C24 | broad | 216 | 203 | Q5 1, Q4 10, Q3 2 | New L0: yes; N/original: yes |
| C24 | refine | 314 | 290 | Q4 22, Q3 2 | — |

## C. Primaries (NL0 original rule) and roles per cutoff

| Cutoff | Population | Members / qualified | Primary | Centre net | Centre DD | Lots | Sel. robust / p90 DD | Conf. p10 / p90 DD | RA1 (report-only) agrees |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | D | 528 / 525 | `C19/D/refine/D.D1/R104#1 profit` | $134,721 | $15,032 | 8 | $29,506 / $16,869 | $20,938 / $16,884 | yes |
| C19 | D-A | 72 / 70 | `C19/D/refine/D.A0/R104#1 profit` | $131,593 | $19,891 | 5 | $57,896 / $22,490 | $31,468 / $22,533 | no (`C19/D/refine/D.A0/R101#1 profit`) |
| C21 | D | 536 / 501 | `C21/D/refine/D.C1/R108#1 profit` | $198,079 | $17,371 | 38 | $110,639 / $32,302 | $85,107 / $32,323 | no (`C21/D/refine/D.C1/R108#4 profit order`) |
| C21 | D-A | 67 / 64 | `C21/D/refine/D.A0/R105#1 profit` | $150,302 | $28,232 | 22 | $74,407 / $34,117 | $62,642 / $33,850 | no (`C21/D/broad/D.A0/R102#1 profit`) |
| C23 | D | 512 / 492 | `C23/D/refine/D.B1/R102#1 profit` | $159,151 | $28,529 | 7 | $74,371 / $32,828 | $54,490 / $32,605 | no (`C23/D/refine/D.B1/R104#3 control alternative`) |
| C23 | D-A | 60 / 58 | `C23/D/refine/D.A0/R108#1 profit` | $154,825 | $28,639 | 9 | $72,093 / $30,004 | $51,992 / $29,920 | no (`C23/D/refine/D.A0/R107#6 profit order`) |
| C24 | D | 530 / 493 | `C24/D/refine/D.D1/R108#1 profit` | $165,257 | $28,924 | 7 | $72,193 / $30,088 | $47,409 / $29,909 | yes |
| C24 | D-A | 64 / 63 | `C24/D/refine/D.A0/R102#1 profit` | $165,126 | $26,527 | 10 | $79,841 / $31,023 | $67,164 / $31,126 | no (`C24/D/refine/D.A0/R105#1 profit`) |

Roles of the arm’s population (actual-profit = the primary):

| Cutoff | robust-profit | balanced | lower-drawdown |
|---|---:|---:|---:|
| C19 | `C19/D/refine/D.B0/R104#2 robust` | `C19/D/refine/D.A0/R103#3 balanced` | `C19/D/refine/D.A0/R105#5 profit order` |
| C21 | `C21/D/refine/D.C1/R103#2 robust` | `C21/D/refine/D.C1/R101#4 profit order` | `C21/D/refine/D.C1/R103#6 profit order` |
| C23 | `C23/D/refine/D.C0/R103#2 robust` | `C23/D/refine/D.B1/R106#2 robust` | `C23/D/refine/D.C0/R108#6 profit order` |
| C24 | `C24/D/refine/D.D1/R105#2 robust` | `C24/D/refine/D.B0/R107#2 robust` | `C24/D/refine/D.C0/R108#5 profit order` |

## D. Chronological evidence (retrospective, previously examined broader-market history)

| Fold | Subject | Roles | Net at the cutoff | Next-slice P&L | Next-slice reset DD | Whole-run DD | Next-slice lots | Worst next-slice lot MAE | Training nbhd breaching on the slice (training breach share) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/D/refine/D.D1/R104#1 profit` | primary D/original; role D/actual-profit | $134,721 | $19,779 | $30,032 | $30,032 | 6 (2 losing) | −$12,596 | 62 / 256 (training 0.0 %) |
| C19 | `C19/D/refine/D.A0/R104#1 profit` | primary D-A/original; role D-A/actual-profit | $131,593 | $33,846 | $43,084 | $43,084 | 4 (2 losing) | −$17,950 | 192 / 256 (training 0.0 %) |
| C19 | `C19/D/refine/D.B0/R104#2 robust` | role D/robust-profit | $122,285 | $90,089 | $38,583 | $38,583 | 7 (4 losing) | −$3,708 | 256 / 256 (training 0.0 %) |
| C19 | `C19/D/refine/D.A0/R103#3 balanced` | role D/balanced; role D-A/balanced | $120,104 | $16,537 | $29,331 | $29,331 | 13 (7 losing) | −$6,651 | 25 / 256 (training 0.0 %) |
| C19 | `C19/D/refine/D.A0/R105#5 profit order` | role D/lower-drawdown | $47,394 | $29,214 | $24,994 | $24,994 | 10 (4 losing) | −$11,545 | 2 / 256 (training 0.0 %) |
| C19 | `C19/D/refine/D.A0/R104#2 robust` | role D-A/robust-profit | $114,127 | $80,685 | $43,096 | $43,096 | 4 (1 losing) | −$20,187 | 256 / 256 (training 0.0 %) |
| C19 | `C19/D/refine/D.A0/R106#6 profit order` | role D-A/lower-drawdown | $48,579 | $35,303 | $43,877 | $43,877 | 2 (1 losing) | −$15,815 | 250 / 256 (training 0.0 %) |
| C19 | `control: New L0 on MSFT (arm D; external VGT phenotype)` | control control: New L0 on MSFT (arm D; external VGT phenotype) | $0 | $4,226 | $19,078 | $19,078 | 2 (1 losing) | −$5,954 | 0 / 256 (training 0.0 %) |
| C19 | `control: N/original on MSFT (arm D; external VGT phenotype)` | control control: N/original on MSFT (arm D; external VGT phenotype) | $0 | $8,625 | $13,257 | $13,257 | 3 (1 losing) | −$5,510 | 0 / 256 (training 0.0 %) |
| C21 | `C21/D/refine/D.C1/R108#1 profit` | primary D/original; role D/actual-profit | $198,079 | −$50,778 | $67,539 | $73,307 | 16 (12 losing) | −$7,091 | 245 / 256 (training 5.5 %) |
| C21 | `C21/D/refine/D.A0/R105#1 profit` | primary D-A/original; role D-A/actual-profit | $150,302 | −$7,777 | $56,930 | $61,700 | 18 (13 losing) | −$13,636 | 256 / 256 (training 3.9 %) |
| C21 | `C21/D/refine/D.C1/R103#2 robust` | role D/robust-profit | $159,048 | −$6,312 | $59,356 | $66,440 | 7 (2 losing) | −$17,739 | 256 / 256 (training 0.0 %) |
| C21 | `C21/D/refine/D.C1/R101#4 profit order` | role D/balanced | $161,961 | −$37,716 | $67,919 | $74,077 | 9 (3 losing) | −$15,799 | 256 / 256 (training 1.6 %) |
| C21 | `C21/D/refine/D.C1/R103#6 profit order` | role D/lower-drawdown | $74,754 | −$21,291 | $21,478 | $23,785 | 1 (1 losing) | −$20,320 | 0 / 256 (training 0.0 %) |
| C21 | `C21/D/refine/D.A0/R102#2 robust` | role D-A/robust-profit; role D-A/balanced | $105,318 | −$13,759 | $16,402 | $23,773 | 1 (1 losing) | −$4,209 | 0 / 256 (training 0.0 %) |
| C21 | `C21/D/refine/D.A0/R102#6 profit order` | role D-A/lower-drawdown | $43,834 | $0 | $0 | $15,909 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C21 | `control: New L0 on MSFT (arm D; external VGT phenotype)` | control control: New L0 on MSFT (arm D; external VGT phenotype) | $4,226 | $26,692 | $11,145 | $19,078 | 3 (0 losing) | −$2,945 | 0 / 256 (training 0.0 %) |
| C21 | `control: N/original on MSFT (arm D; external VGT phenotype)` | control control: N/original on MSFT (arm D; external VGT phenotype) | $8,625 | $26,041 | $12,865 | $13,257 | 3 (0 losing) | −$3,884 | 0 / 256 (training 0.0 %) |
| C23 | `C23/D/refine/D.B1/R102#1 profit` | primary D/original; role D/actual-profit | $159,151 | $5,003 | $19,431 | $28,529 | 1 (1 losing) | −$1,803 | 0 / 256 (training 3.5 %) |
| C23 | `C23/D/refine/D.A0/R108#1 profit` | primary D-A/original; role D-A/actual-profit | $154,825 | $9,869 | $17,774 | $28,639 | 1 (0 losing) | −$78 | 0 / 256 (training 0.0 %) |
| C23 | `C23/D/refine/D.C0/R103#2 robust` | role D/robust-profit | $133,986 | $580 | $22,569 | $29,754 | 1 (1 losing) | −$6,544 | 0 / 256 (training 9.0 %) |
| C23 | `C23/D/refine/D.B1/R106#2 robust` | role D/balanced | $114,872 | $0 | $0 | $22,701 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/D/refine/D.C0/R108#6 profit order` | role D/lower-drawdown | $62,600 | $0 | $0 | $15,664 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/D/refine/D.A0/R106#2 robust` | role D-A/robust-profit | $110,793 | $5,212 | $20,657 | $28,708 | 1 (0 losing) | −$1,391 | 0 / 256 (training 0.0 %) |
| C23 | `C23/D/refine/D.A0/R108#3 balanced` | role D-A/balanced | $110,488 | $0 | $0 | $24,759 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/D/refine/D.A0/R105#6 profit order` | role D-A/lower-drawdown | $63,402 | $0 | $0 | $16,752 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `control: New L0 on MSFT (arm D; external VGT phenotype)` | control control: New L0 on MSFT (arm D; external VGT phenotype) | $30,917 | $0 | $0 | $19,078 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `control: N/original on MSFT (arm D; external VGT phenotype)` | control control: N/original on MSFT (arm D; external VGT phenotype) | $34,666 | $0 | $0 | $13,257 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |

Sequential procedures (each fold’s primary over its next slice; 5 bps per switched lot; exact drawdown):

| Procedure | Fold primaries (C19 → C21 → C23) | Sequential net 2020–2024 | Sequential DD | Verdict |
|---|---:|---:|---:|---:|
| D/original | `C19/D/refine/D.D1/R104#1 profit` → `C21/D/refine/D.C1/R108#1 profit` → `C23/D/refine/D.B1/R102#1 profit` | −$26,145 | $76,766 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| D-A/original (report-only) | `C19/D/refine/D.A0/R104#1 profit` → `C21/D/refine/D.A0/R105#1 profit` → `C23/D/refine/D.A0/R108#1 profit` | $35,789 | $70,873 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

| Descriptive path | Subjects | Net | DD | Verdict (descriptive only) |
|---|---:|---:|---:|---:|
| D: role robust-profit (descriptive) | `C19/D/refine/D.B0/R104#2 robust` → `C21/D/refine/D.C1/R103#2 robust` → `C23/D/refine/D.C0/R103#2 robust` | $84,157 | $63,948 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| D: role balanced (descriptive) | `C19/D/refine/D.A0/R103#3 balanced` → `C21/D/refine/D.C1/R101#4 profit order` → `C23/D/refine/D.B1/R106#2 robust` | −$21,279 | $75,638 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| D: role lower-drawdown (descriptive) | `C19/D/refine/D.A0/R105#5 profit order` → `C21/D/refine/D.C1/R103#6 profit order` → `C23/D/refine/D.C0/R108#6 profit order` | $7,872 | $29,581 | supported (every fold produced a primary; sequential net > 0 and sequential drawdown ≤ $35,000) |

## E. C24 finalists and external controls: development, validation and full history

Development = 2016-01-04 → 2024-12-31 (every choice); validation = 2025-01-02 → 2026-10-30 on FULL, once, after the frozen selection (retrospective, previously examined broader-market history; never tuned on); full = the continuous run to 2026-10-30. Figures are the centre configuration unless labelled as neighbourhood statistics.

| Kind | Label | Roles | Q1–Q6 | Dev net | Gross | Interest | Costs | Dev DD (% of $100k) | Lots W/L | Val. P&L | Val. reset DD | Full net | Full DD | V1 V2 V3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| finalist | `C24/D/refine/D.D1/R108#1 profit` | primary D | pass | $165,256.82 | $208,108 | $42,101 | $750 | $28,924.10 (28.9 %) | 7 5/1 | −$4,907.62 | $11,937.44 | $160,349.19 | $28,924.10 | ✗ ✓ ✓ |
| finalist | `C24/D/refine/D.D1/R105#2 robust` | role D/robust-profit | pass | $148,041.69 | $186,617 | $37,882 | $693 | $31,657.89 (31.7 %) | 6 4/2 | −$1,573.48 | $18,743.10 | $146,468.21 | $31,657.89 | ✗ ✓ ✓ |
| finalist | `C24/D/refine/D.B0/R107#2 robust` | role D/balanced | pass | $114,905.10 | $141,120 | $25,345 | $870 | $24,764.20 (24.8 %) | 8 6/2 | $35,626.95 | $23,445.39 | $150,532.05 | $24,764.20 | ✓ ✓ ✓ |
| finalist | `C24/D/refine/D.C0/R108#5 profit order` | role D/lower-drawdown | pass | $72,775.60 | $82,227 | $9,011 | $441 | $17,048.51 (17.1 %) | 4 4/0 | $6,820.40 | $16,002.04 | $79,596.00 | $20,801.77 | ✓ ✓ ✓ |
| control | `control: New L0 on MSFT (arm D; external VGT phenotype)` | external control | pass | $30,917.34 | $34,991 | $3,556 | $517 | $19,077.60 (19.1 %) | 5 4/1 | $32,926.84 | $20,095.86 | $63,844.17 | $21,234.28 | ✓ ✓ ✓ |
| control | `control: N/original on MSFT (arm D; external VGT phenotype)` | external control | pass | $34,666.29 | $38,811 | $3,526 | $619 | $13,257.26 (13.3 %) | 6 5/1 | $31,296.06 | $21,021.20 | $65,962.34 | $22,664.67 | ✓ ✓ ✓ |

### Risk decomposition (development; dollars of the fixed $100,000 allocation)

| Label | Marked minute DD | Principal loss marked / liquidation | Banked-capital DD marked / liquidation | Worst lot MAE | Worst realized lot | Occupancy | Open-lot share | Top episode share | D1 / Growth booked |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/D/refine/D.D1/R108#1 profit` | $28,924 | $7,007 / $7,053 | $7,007 / $7,053 | −$7,007 | −$430 | 42.8 % | 2.3 % | 55.7 % | $165,257 / $0 |
| `C24/D/refine/D.D1/R105#2 robust` | $31,658 | $8,571 / $8,618 | $8,571 / $8,618 | −$8,571 | −$1,663 | 38.6 % | 0.0 % | 59.8 % | $148,042 / $0 |
| `C24/D/refine/D.B0/R107#2 robust` | $24,764 | $5,123 / $5,171 | $5,123 / $5,171 | −$5,123 | −$1,177 | 26.1 % | 0.0 % | 44.4 % | $114,905 / $0 |
| `C24/D/refine/D.C0/R108#5 profit order` | $17,049 | $2,811 / $2,860 | $2,811 / $2,860 | −$2,811 | $0 | 9.4 % | 0.0 % | 74.6 % | $72,776 / $0 |
| `control: New L0 on MSFT (arm D; external VGT phenotype)` | $19,078 | $5,954 / $6,001 | $9,679 / $9,726 | −$5,954 | −$3,725 | 3.8 % | 0.0 % | 46.7 % | $30,917 / $0 |
| `control: N/original on MSFT (arm D; external VGT phenotype)` | $13,257 | $5,510 / $5,557 | $5,510 / $5,557 | −$5,510 | −$25 | 3.9 % | 0.0 % | 43.2 % | $34,666 / $0 |

### Neighbourhood distributions (development; confirmation family 3 × 128 unless labelled) and stresses

| Label | Conf. median / p10 / robust | Conf. p90 / p95 DD | Worst-10 % mean / worst DD | Breach share (Wilson 95 %) | Sel. robust / p90 DD | 10 bps net / DD | 20 bps net / DD | 14 % interest | +25 bps slippage | Next-open stops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/D/refine/D.D1/R108#1 profit` | $92,158 / $47,409 / $69,784 | $29,909 / $30,312 | $30,376 / $31,844 | 0.0 % (0.0 %–1.0 %) | $72,193 / $30,088 | $164,488 / $29,039 | $162,857 / $29,268 | $153,931 | $163,510 / $29,317 | $165,102 / $28,943 |
| `C24/D/refine/D.D1/R105#2 robust` | $141,332 / $118,688 / $130,010 | $33,121 / $33,726 | $33,955 / $35,192 | 1.3 % (0.6 %–3.0 %) | $129,659 / $32,890 | $147,256 / $31,771 | $145,687 / $31,997 | $137,672 | $146,578 / $32,046 | $148,172 / $31,790 |
| `C24/D/refine/D.B0/R107#2 robust` | $112,431 / $101,363 / $106,897 | $25,843 / $26,241 | $26,284 / $27,908 | 0.0 % (0.0 %–1.0 %) | $108,000 / $25,883 | $113,965 / $24,880 | $112,089 / $25,112 | $107,993 | $113,054 / $25,153 | $115,048 / $24,469 |
| `C24/D/refine/D.C0/R108#5 profit order` | $58,224 / $22,703 / $40,464 | $18,901 / $19,597 | $19,649 / $21,443 | 0.0 % (0.0 %–1.0 %) | $40,323 / $18,921 | $72,294 / $17,170 | $71,332 / $17,412 | $70,318 | $71,571 / $17,447 | $72,847 / $17,090 |
| `control: New L0 on MSFT (arm D; external VGT phenotype)` | $26,763 / $11,143 / $18,953 | $19,132 / $20,865 | $21,169 / $29,145 | 0.0 % (0.0 %–1.0 %) | $19,828 / $19,509 | $30,383 / $19,166 | $29,316 / $19,344 | $29,947 | $29,581 / $19,319 | $31,792 / $19,078 |
| `control: N/original on MSFT (arm D; external VGT phenotype)` | $30,459 / $14,964 / $22,712 | $19,350 / $19,350 | $19,968 / $24,136 | 0.0 % (0.0 %–1.0 %) | $22,975 / $19,350 | $31,747 / $19,440 | $30,678 / $19,619 | $33,705 | $33,071 / $13,699 | $35,537 / $13,270 |

### Annual results (development centre; validation years from the FULL run)

| Label | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/D/refine/D.D1/R108#1 profit` | $0 | $0 | $0 | $0 | $59,601 | $46,887 | −$5,820 | $54,942 | $9,646 | −$4,228 | −$679 |
| `C24/D/refine/D.D1/R105#2 robust` | $0 | $0 | $0 | $0 | $57,199 | $46,691 | −$17,091 | $56,596 | $4,646 | $0 | −$1,573 |
| `C24/D/refine/D.B0/R107#2 robust` | $0 | $0 | $0 | $0 | $59,825 | $45,708 | −$1,219 | $10,591 | $0 | $0 | $35,627 |
| `C24/D/refine/D.C0/R108#5 profit order` | $0 | $0 | $0 | $0 | $54,317 | $0 | $18,459 | $0 | $0 | $0 | $6,820 |
| `control: New L0 on MSFT (arm D; external VGT phenotype)` | $0 | $0 | $0 | $0 | $4,226 | $0 | $12,262 | $14,430 | $0 | $0 | $32,927 |
| `control: N/original on MSFT (arm D; external VGT phenotype)` | $0 | $0 | $0 | $0 | $8,625 | $0 | $11,076 | $14,965 | $0 | $0 | $31,296 |

### Parameter vectors

- `C24/D/refine/D.D1/R108#1 profit` — cell `D.D1`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 1, trailingStopPercentage 115, maximumHoldDays 10, tickWindowSize 196, intradayLossBuffer 3, pullback 84, continuationWindow 74; controls {"d":148,"hx":34,"g":79,"k":1,"r":830,"c":183}; D1 arming from the first day: true
- `C24/D/refine/D.D1/R105#2 robust` — cell `D.D1`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 6, trailingStopPercentage 122, maximumHoldDays 10, tickWindowSize 199, intradayLossBuffer 8, pullback 82, continuationWindow 56; controls {"d":141,"hx":58,"g":59,"k":1,"r":700,"c":56}; D1 arming from the first day: false
- `C24/D/refine/D.B0/R107#2 robust` — cell `D.B0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 3, trailingStopPercentage 105, maximumHoldDays 15, tickWindowSize 162, intradayLossBuffer 41, pullback 102, continuationWindow 68; controls {"d":113}; D1 arming from the first day: false
- `C24/D/refine/D.C0/R108#5 profit order` — cell `D.C0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 1, trailingStopPercentage 89, maximumHoldDays 3, tickWindowSize 146, intradayLossBuffer 0, pullback 199, continuationWindow 107; controls {"d":77}; D1 arming from the first day: true
- `control: New L0 on MSFT (arm D; external VGT phenotype)` — cell `D.A0`
  - D1·MSFT: targetPercentChange 237, trailingBuyPercentage 9, trailingStopPercentage 73, maximumHoldDays 15, tickWindowSize 72, intradayLossBuffer 42, pullback 103, continuationWindow 41; controls {}; D1 arming from the first day: false
- `control: N/original on MSFT (arm D; external VGT phenotype)` — cell `D.B0`
  - D1·MSFT: targetPercentChange 237, trailingBuyPercentage 2, trailingStopPercentage 73, maximumHoldDays 15, tickWindowSize 70, intradayLossBuffer 42, pullback 103, continuationWindow 41; controls {"d":120}; D1 arming from the first day: false

## F. Lot-level diagnostics (CPU reference replays on FULL with the 2024-12-31 boundary; report-only)

Basis: each subject’s continuous run 2016-01-04 → 2026-10-30 on FULL with the 2024-12-31 boundary, the canonical CPU engine in detail mode (gate E4: CPU = GPU on every record field); giveback = the lot’s best mark − its final net; worst = the lot’s lowest mark (realized fills + remainder, after costs and interest); refusals with their occupant; margin rows are ILLUSTRATIVE (the lot fully financed; maintenance m of market value; no broker’s house rules).

| Subject | Roles | Net 2016–2026 | Lots | Win rate | Median / max days | Occupancy (sessions) | Total / max giveback | Worst marked lot | Refused decisions by occupant | Illustrative cash at the worst mark (25 / 30 / 50 % maintenance) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/D/refine/D.D1/R104#1 profit` | C19 primary D | $211,498.80 | 33 | 54.5 % | 8 / 588 | 50.9 % (1,386 / 2,723) | $212,662 / $17,592 | −$12,596 | none | $34,447 / $38,817 / $56,298 |
| `C21/D/refine/D.C1/R108#1 profit` | C21 primary D | $173,755.17 | 77 | 59.2 % | 16 / 207 | 72.6 % (1,978 / 2,723) | $528,494 / $10,784 | −$8,758 | none | $31,569 / $36,131 / $54,379 |
| `C23/D/refine/D.B1/R102#1 profit` | C23 primary D | $153,340.93 | 11 | 45.5 % | 37 / 589 | 43.7 % (1,189 / 2,723) | $144,462 / $23,559 | −$8,399 | none | $31,300 / $35,880 / $54,200 |
| `C24/D/refine/D.D1/R108#1 profit` | C24 primary D | $160,349.19 | 8 | 62.5 % | 173.5 / 479 | 36.8 % (1,001 / 2,723) | $121,525 / $21,917 | −$7,007 | none | $30,255 / $34,905 / $53,503 |
| `C24/D/refine/D.D1/R105#2 robust` | C24 role D/robust-profit | $146,468.21 | 8 | 62.5 % | 137 / 479 | 34.8 % (947 / 2,723) | $117,246 / $23,086 | −$9,618 | none | $32,214 / $36,733 / $54,809 |
| `C24/D/refine/D.B0/R107#2 robust` | C24 role D/balanced | $150,532.05 | 13 | 58.3 % | 49 / 433 | 27.6 % (752 / 2,723) | $146,678 / $19,641 | −$10,359 | none | $32,769 / $37,251 / $55,180 |
| `C24/D/refine/D.C0/R108#5 profit order` | C24 role D/lower-drawdown | $79,596.00 | 6 | 83.3 % | 55.5 / 165 | 10.2 % (278 / 2,723) | $73,596 / $15,650 | −$8,757 | none | $31,567 / $36,130 / $54,378 |
| `control: New L0 on MSFT (arm D; external VGT phenotype)` | control | $63,844.17 | 11 | 50.0 % | 16 / 127 | 8.6 % (235 / 2,723) | $91,627 / $13,124 | −$11,458 | none | $33,593 / $38,021 / $55,729 |
| `control: N/original on MSFT (arm D; external VGT phenotype)` | control | $65,962.34 | 12 | 54.5 % | 16.5 / 127 | 8.7 % (237 / 2,723) | $97,216 / $10,505 | −$11,194 | none | $33,396 / $37,836 / $55,597 |

Worst closed trades of each subject (net after costs and interest):

- `C19/D/refine/D.D1/R104#1 profit`: D1·MSFT 2026-06-23 → 2026-06-26 (maximum hold, 3 d) −$4,366.74; D1·MSFT 2022-05-09 → 2022-05-12 (maximum hold, 3 d) −$4,087.45; D1·MSFT 2022-09-21 → 2022-09-26 (maximum hold, 5 d) −$3,040.57; D1·MSFT 2025-11-04 → 2025-11-07 (maximum hold, 3 d) −$2,651.32; D1·MSFT 2022-01-21 → 2022-01-24 (maximum hold, 3 d) −$2,376.96
  - largest giveback: D1·MSFT 2019-08-05 → 2020-02-24 best mark $39,243.26, final $21,651.23 (giveback $17,592.03)
- `C21/D/refine/D.C1/R108#1 profit`: D1·MSFT 2026-01-28 → 2026-01-29 (protective stop gap, 1 d) −$8,758.30; D1·MSFT 2022-10-25 → 2022-10-26 (protective stop gap, 1 d) −$7,090.50; D1·MSFT 2025-11-19 → 2026-01-14 (protective stop, 56 d) −$6,582.82; D1·MSFT 2021-12-02 → 2022-01-06 (protective stop gap, 35 d) −$6,344.67; D1·MSFT 2024-12-27 → 2025-02-07 (protective stop, 42 d) −$6,160.91
  - largest giveback: D1·MSFT 2022-01-10 → 2022-01-24 best mark $5,466.46, final −$5,317.07 (giveback $10,783.53)
  - open at 2026-10-30: D1·MSFT from 2026-10-30 marked −$101.66
- `C23/D/refine/D.B1/R102#1 profit`: D1·MSFT 2026-01-23 → 2026-02-03 (maximum hold, 11 d) −$8,399.39; D1·MSFT 2025-03-05 → 2025-03-17 (maximum hold, 12 d) −$2,444.46; D1·MSFT 2020-09-22 → 2020-10-29 (maximum hold, 37 d) −$1,463.67; D1·MSFT 2022-01-24 → 2022-02-22 (maximum hold, 29 d) −$1,125.82; D1·MSFT 2020-02-28 → 2020-03-10 (maximum hold, 11 d) −$697.73
  - largest giveback: D1·MSFT 2018-12-26 → 2020-02-24 best mark $82,844.80, final $59,285.75 (giveback $23,559.05)
- `C24/D/refine/D.D1/R108#1 profit`: D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$679.25; D1·MSFT 2022-01-21 → 2022-02-11 (buffered intraday loss, 21 d) −$429.55; D1·MSFT 2024-08-05 → 2025-02-03 (buffered intraday loss, 182 d) −$368.14; D1·MSFT 2022-11-04 → 2023-01-04 (trailing stop gap, 61 d) $4,838.79; D1·MSFT 2023-09-26 → 2024-07-31 (trailing stop, 309 d) $23,455.23
  - largest giveback: D1·MSFT 2020-09-18 → 2022-01-10 best mark $64,609.24, final $42,692.03 (giveback $21,917.21)
- `C24/D/refine/D.D1/R105#2 robust`: D1·MSFT 2026-06-11 → 2026-06-22 (maximum hold, 11 d) −$3,407.10; D1·MSFT 2022-09-19 → 2022-09-29 (maximum hold, 10 d) −$1,663.31; D1·MSFT 2022-01-24 → 2022-04-07 (maximum hold, 73 d) −$209.18; D1·MSFT 2026-02-23 → 2026-06-08 (trailing stop, 105 d) $1,833.62; D1·MSFT 2023-09-26 → 2024-08-02 (trailing stop, 311 d) $21,999.41
  - largest giveback: D1·MSFT 2020-09-18 → 2022-01-10 best mark $64,006.61, final $40,920.17 (giveback $23,086.43)
- `C24/D/refine/D.B0/R107#2 robust`: D1·MSFT 2026-06-11 → 2026-06-26 (maximum hold, 15 d) −$8,620.53; D1·MSFT 2026-03-20 → 2026-04-06 (maximum hold, 17 d) −$3,307.56; D1·MSFT 2022-09-20 → 2022-10-07 (maximum hold, 17 d) −$1,177.37; D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$854.04; D1·MSFT 2022-01-24 → 2022-02-18 (maximum hold, 25 d) −$122.63
  - largest giveback: D1·MSFT 2020-10-30 → 2022-01-06 best mark $62,258.91, final $42,617.81 (giveback $19,641.10)
  - open at 2026-10-30: D1·MSFT from 2026-06-29 marked $37,865.17
- `C24/D/refine/D.C0/R108#5 profit order`: D1·MSFT 2026-02-23 → 2026-03-27 (protective stop, 32 d) −$8,756.64; D1·MSFT 2022-10-13 → 2022-10-27 (trailing stop, 14 d) $3,328.53; D1·MSFT 2022-06-13 → 2022-08-26 (trailing stop, 74 d) $7,132.27; D1·MSFT 2022-11-03 → 2022-12-19 (trailing stop, 46 d) $7,998.10; D1·MSFT 2026-03-30 → 2026-06-03 (trailing stop, 65 d) $15,577.04
  - largest giveback: D1·MSFT 2020-03-23 → 2020-09-04 best mark $69,967.07, final $54,316.70 (giveback $15,650.36)
- `control: New L0 on MSFT (arm D; external VGT phenotype)`: D1·MSFT 2026-06-08 → 2026-06-23 (maximum hold, 15 d) −$10,625.42; D1·MSFT 2026-01-29 → 2026-02-13 (maximum hold, 15 d) −$5,679.54; D1·MSFT 2020-03-12 → 2020-03-16 (trailing stop gap, 4 d) −$3,725.16; D1·MSFT 2026-03-24 → 2026-04-09 (maximum hold, 16 d) −$1,759.97; D1·MSFT 2026-02-17 → 2026-03-13 (maximum hold, 24 d) −$85.52
  - largest giveback: D1·MSFT 2020-03-12 → 2020-03-16 best mark $9,398.92, final −$3,725.16 (giveback $13,124.08)
  - open at 2026-10-30: D1·MSFT from 2026-06-25 marked $44,032.97
- `control: N/original on MSFT (arm D; external VGT phenotype)`: D1·MSFT 2026-06-05 → 2026-06-22 (maximum hold, 17 d) −$10,518.54; D1·MSFT 2026-01-29 → 2026-02-13 (maximum hold, 15 d) −$4,974.49; D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$1,582.57; D1·MSFT 2026-03-24 → 2026-04-09 (maximum hold, 16 d) −$1,096.06; D1·MSFT 2020-03-12 → 2020-03-13 (trailing stop, 1 d) −$24.86
  - largest giveback: D1·MSFT 2026-06-05 → 2026-06-22 best mark −$13.57, final −$10,518.54 (giveback $10,504.97)
  - open at 2026-10-30: D1·MSFT from 2026-06-25 marked $42,740.88

## G. D1 maximum-hold-window tail stress (standard §5.9; daily resolution; report-only)

Basis: loss of a $100,000 lot bought at each daily close and marked at the daily lows of the next H calendar days (H = the book’s maximum hold; family C: a declared 60-day bound; D: the extended bound); for a book with a protective stop, the lot exits at the stop or — gapped through — at the open, and the worst excess of the gap fill below the stop is reported; no interest or costs; DAILY resolution (labelled). Reference: pre-2016 MSFT daily (Yahoo Finance, 1986-03-13 → 2015-12-31, split-adjusted closes, not dividend-adjusted; disjoint from every door; it includes the 1987 crash, 2000–2002 and 2008) and, labelled in-sample stress, 2016-01-04 → 2024-12-31 (D24).

| Subject | D1 structure | Hold window (days) | Protective stop | Pre-2016 worst (date) | Pre-2016 p5 | Pre-2016 share beyond $35k | Worst gap through the stop | 2016–2024 worst (date) | 2016–2024 share beyond $35k |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/D/refine/D.D1/R104#1 profit` | D1 | 59 (adaptive hold: the extended bound) | 13.9 % | −$19,821 (2000-04-11) | −$13,900 | 0.0 % | 5.9 % below the stop (2000-04-24) | −$16,759 (2024-07-05) | 0.0 % |
| `C21/D/refine/D.C1/R108#1 profit` | C1 | 60 (hold disabled: a declared 60-calendar-day bound) | 4.8 % | −$16,524 (2000-04-18) | −$5,251 | 0.0 % | 11.7 % below the stop (2000-04-24) | −$11,139 (2020-03-13) | 0.0 % |
| `C23/D/refine/D.B1/R102#1 profit` | B1 | 11 (calendar maximum hold) | 12.1 % | −$16,524 (2000-04-18) | −$10,914 | 0.0 % | 4.4 % below the stop (2000-04-24) | −$14,654 (2020-02-21) | 0.0 % |
| `C24/D/refine/D.D1/R108#1 profit` | D1 | 34 (adaptive hold: the extended bound) | 14.8 % | −$19,821 (2000-04-11) | −$14,800 | 0.0 % | 5.0 % below the stop (2000-04-24) | −$17,766 (2020-02-14) | 0.0 % |
| `C24/D/refine/D.D1/R105#2 robust` | D1 | 58 (adaptive hold: the extended bound) | 14.1 % | −$19,821 (2000-04-11) | −$14,100 | 0.0 % | 5.7 % below the stop (2000-04-24) | −$17,113 (2020-02-07) | 0.0 % |
| `C24/D/refine/D.B0/R107#2 robust` | B0 | 15 (calendar maximum hold) | 11.3 % | −$16,524 (2000-04-18) | −$11,300 | 0.0 % | 5.2 % below the stop (2000-04-24) | −$12,749 (2020-03-02) | 0.0 % |
| `C24/D/refine/D.C0/R108#5 profit order` | C0 | 60 (hold disabled: a declared 60-calendar-day bound) | 7.7 % | −$16,524 (2000-04-18) | −$7,719 | 0.0 % | 8.8 % below the stop (2000-04-24) | −$11,139 (2020-03-13) | 0.0 % |
| `control: New L0 on MSFT (arm D; external VGT phenotype)` | A0 | 15 (calendar maximum hold) | none (family A) | −$49,147 (1987-10-13) | −$13,000 | 0.1 % | — | −$21,875 (2020-03-02) | 0.0 % |
| `control: N/original on MSFT (arm D; external VGT phenotype)` | B0 | 15 (calendar maximum hold) | 12.0 % | −$16,524 (2000-04-18) | −$12,000 | 0.0 % | 4.5 % below the stop (2000-04-24) | −$14,654 (2020-02-21) | 0.0 % |

## H. Small (0.5×) and wide (1.5×) neighbourhood families of the finalists (D24; non-official GPU; report-only)

| Finalist | Family | Draws | Median / p10 net | p90 / p95 / worst DD | Worst-10 % mean DD | Breaches (share; Wilson 95 %) |
|---|---:|---:|---:|---:|---:|---:|
| `C24/D/refine/D.D1/R108#1 profit` | small | 128 | $153,598 / $50,177 | $29,443 / $29,628 / $29,906 | $29,638 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/D/refine/D.D1/R108#1 profit` | wide | 128 | $87,231 / $45,840 | $30,324 / $31,065 / $34,906 | $31,311 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/D/refine/D.D1/R105#2 robust` | small | 128 | $146,573 / $142,002 | $32,317 / $33,487 / $34,257 | $33,264 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/D/refine/D.D1/R105#2 robust` | wide | 128 | $114,618 / $66,722 | $32,949 / $33,440 / $35,269 | $33,700 | 1 (0.8 %; 0.1 %–4.3 %) |
| `C24/D/refine/D.B0/R107#2 robust` | small | 128 | $111,983 / $108,214 | $25,111 / $25,287 / $25,637 | $25,300 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/D/refine/D.B0/R107#2 robust` | wide | 128 | $101,524 / $62,886 | $27,220 / $28,520 / $31,150 | $29,059 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/D/refine/D.C0/R108#5 profit order` | small | 128 | $63,245 / $23,951 | $17,882 / $17,961 / $18,098 | $17,978 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/D/refine/D.C0/R108#5 profit order` | wide | 128 | $50,311 / $14,437 | $20,312 / $20,806 / $21,743 | $20,825 | 0 (0.0 %; 0.0 %–2.9 %) |

## I. Standard §5.9 exposure of the fold primaries (training evidence, then the next slice; labelled)

| Cutoff | Primary | Training net | Open-lot share | Largest open lot at the cutoff | Its outcome on the next slice | Training lot MAE median / p90 / worst | Next-slice MAE median / worst |
|---|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/D/refine/D.D1/R104#1 profit` | $134,721 | 11.7 % | D1·MSFT from 2019-08-05: unrealized $15,700 (market value 1.202× the lot's principal) | trailing stop gap 2020-02-24: lot net $15,700 at the cutoff (partial exits included) → final $21,651; change on the slice $5,951 | −$793 / −$1,674 / −$1,996 | −$1,775 / −$12,596 |
| C21 | `C21/D/refine/D.C1/R108#1 profit` | $198,079 | 0.4 % | D1·MSFT from 2021-12-02: unrealized $895 (market value 1.018× the lot's principal) | protective stop gap 2022-01-06: lot net $895 at the cutoff (partial exits included) → final −$6,345; change on the slice −$7,239 | −$2,353 / −$4,964 / −$5,076 | −$5,181 / −$7,091 |
| C23 | `C23/D/refine/D.B1/R102#1 profit` | $159,151 | 9.2 % | D1·MSFT from 2023-10-02: unrealized $14,573 (market value 1.172× the lot's principal) | trailing stop 2024-07-31: lot net $14,573 at the cutoff (partial exits included) → final $20,025; change on the slice $5,452 | −$1,126 / −$3,785 / −$4,970 | −$1,803 / −$1,803 |
| C24 | `C24/D/refine/D.D1/R108#1 profit` | $165,257 | 2.3 % | D1·MSFT from 2024-08-05: unrealized $3,860 (market value 1.083× the lot's principal) | buffered intraday loss 2025-02-03: lot net $3,860 at the cutoff (partial exits included) → final −$368; change on the slice −$4,228 | −$300 / −$3,854 / −$7,007 | −$1,678 / −$1,678 |

