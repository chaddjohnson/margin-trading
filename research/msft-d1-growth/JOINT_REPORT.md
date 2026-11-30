# Fully joint D1 + Growth (arm J)

**Verdict: development-qualified at C24, chronologically UNSUPPORTED (sequential net +$89,749, DD $56,076), and the C24
primary PASSES V1–V3 in 2025–2026 (+$41,699, reset DD $22,568) with sufficient evidence.** Its label is
**development-qualified without chronological support: not a deployment-qualified candidate without an explicit user
decision** (standard §1.8; condition (b) fails). Not a candidate. Research only; nothing adopted.

## What the arm is

One genome holds a D1·MSFT and a Growth·MSFT book, searched together: 48 protected cells = 8 D1 structures × 6 Growth
structures. Each cell had 8 base replicates and 8 lanes per refined cell, and the two books compete for the one slot
under the accepted allocator. Neither book is frozen, and every configuration is scored as the pair. Report-only J-P
(protected Growth) and J-U (unrestricted Growth) sub-populations and the New L0 / N/original projections (external
controls) sit beside it.

## Findings

1. **Chronology.**
   - C19 `J.A0.h2.s0/R104#1` → 2020–2021: +$89,479 but **DD $38,988 (breach)**, mostly giveback. A D1 lot closed +$62,453
     on 2020-02-24; the next, entered 2020-02-28, was marked −$15,003 at its worst before exiting at −$2,672.
   - C21 `J.C0.h0.s0/R104#1` → 2022–2023: +$1,690, **DD $51,682 (breach)**. Its one 2022 D1 lot was held from 2022-01-24
     to 2022-10-11 and lost −$29,214 on its protective stop.
   - C23 `J.D0.h1.s1/R102#1` → 2024: −$1,221, DD $16,660.
   - Chained: **+$89,749 / $56,076 → unsupported**. The profit comes from 2020–2021; the drawdown from 2022. The report-only
     J-P chains +$85,676 / $50,454 and J-U +$44,215 / $70,262.
2. **C24 primary `C24/J/refine/J.D1.h0.s1/R104#1 profit`** (`rc2-e3599483f1a18904`; also the J-P primary):
   - Development: $267,631, DD $30,472. Confirmation robust $116,516, p90 DD $33,559, **6.5 % of draws breach**. In the
     report-only small and wide families, 8.6 % and 14.1 % of draws breach.
   - 11 lots: 8 D1, booking $148,330, and 3 Growth, booking $119,301. Without D1 the arm makes $117,401 / $30,472;
     without Growth, $148,330 / $25,640.
   - (d) passes: 7 episodes, entries in 7 years, top episode 26.1 %.
   - Its largest development giveback is a Growth lot (2016-07-13 → 2018-10-31, +$69,942, $22,385 below its best mark).
3. **Validation (FULL, once): +$41,699, reset DD $22,568** (2025 −$3,846, 2026 +$45,545).
   - **About 81 % of it is one open lot:** D1·MSFT entered 2026-06-18 and was marked +$33,635 at the 2026-10-30 close. It
     is not a realized gain, and the window ends while it is open.
   - The result is stable across the neighbourhood (256 draws: median +$41,624, p10 +$36,254, no breach) and the stresses
     (20 bps +$40,999; 14 % interest +$41,913; next-open stops +$41,562), because nearby vectors hold the same lot.
4. **Against the other arms** (the outcome's development comparisons; report labels):
   - Against G, J is **not a material improvement**. Its centre net is +$59,625, but its confirmation robust net is
     −$34,748 lower.
   - Against S, J's centre net is −$23,325 and its DD −$2,289. **S is a material, replicated type-P improvement over J**,
     with qualified members of 8 replicates meeting the same type.
   - Joint optimization found no use of the two books that the D1-first sequence did not also find.
5. **Roles.**
   - J/balanced `J.A1.h0.s0/R103#3` passes V1–V3 (+$40,603 / $22,774).
   - J/robust-profit breaches (−$7,544 / $51,291).
   - J/lower-drawdown `J.D1.h1.s0/R104#4` loses −$15,942. It is a Growth strategy with 45 lots and a token D1 book.
6. **The controls** (New L0 / N/original; fixed; descriptive): development $66,706 / $19,078 and $67,155 / $16,136,
   validation +$44,682 / $20,096 and +$43,123 / $21,021. That is about the J primary's validation P&L, at a quarter of its
   development net and with no chronological search behind it. Not an independent test.

Sections A–I below carry every figure.

---

_Sections A–I below are generated from the sealed records by `tools/msft-d1-growth/arm-reports.ts` (report-only; no evaluation)._

## A. Search effort, coverage and convergence per cutoff

| Cutoff | Lanes (broad / refine) | Replicates | Rounds (✓ fired) | Requested | Fresh | GPU wall (s) | Islands per lane (count) | Stop reasons | Cells with a feasible fit | Label |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | 384 / 128 | 8 | 1✗ | 10,694,567 | 9,970,689 | 5,058.6 | 2: 142, 3: 182, 4: 181, 5: 6, 6: 1 | triggers not met 512 | 48 / 48 | converged by the frozen rules |
| C21 | 384 / 128 | 8 | 1✗ | 11,620,370 | 10,838,175 | 6,904.5 | 2: 90, 3: 188, 4: 177, 5: 47, 6: 10 | triggers not met 512 | 48 / 48 | converged by the frozen rules |
| C23 | 384 / 128 | 8 | 1✗ | 11,921,775 | 11,109,463 | 8,498.6 | 2: 93, 3: 151, 4: 195, 5: 57, 6: 16 | triggers not met 512 | 48 / 48 | converged by the frozen rules |
| C24 | 384 / 128 | 8 | 1✗ | 12,152,447 | 11,232,547 | 9,592.5 | 2: 78, 3: 143, 4: 225, 5: 51, 6: 13, 7: 1, 8: 1 | triggers not met 512 | 48 / 48 | converged by the frozen rules |

## B. Qualification (Q1–Q6) per cutoff and stage

| Cutoff | Stage | Members | Qualified | Failed gates (count) | External controls (qualified? failed gates) |
|---|---:|---:|---:|---:|---:|
| C19 | broad | 1,152 | 1,133 | Q3 8, Q4 11 | New L0: no (Q4 Q6); N/original: no (Q4 Q6) |
| C19 | refine | 678 | 659 | Q4 18, Q3 1 | — |
| C21 | broad | 1,152 | 1,141 | Q3 10, Q4 1 | New L0: yes; N/original: yes |
| C21 | refine | 658 | 649 | Q4 1, Q3 8 | — |
| C23 | broad | 1,152 | 1,126 | Q3 23, Q4 3 | New L0: yes; N/original: yes |
| C23 | refine | 697 | 680 | Q3 12, Q4 5 | — |
| C24 | broad | 1,152 | 1,130 | Q4 6, Q3 15, Q5 2 | New L0: yes; N/original: yes |
| C24 | refine | 653 | 638 | Q3 13, Q4 2 | — |

## C. Primaries (NL0 original rule) and roles per cutoff

| Cutoff | Population | Members / qualified | Primary | Centre net | Centre DD | Lots | Sel. robust / p90 DD | Conf. p10 / p90 DD | RA1 (report-only) agrees |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | J | 1,830 / 1,792 | `C19/J/refine/J.A0.h2.s0/R104#1 profit` | $151,803 | $23,373 | 3 | $43,599 / $25,078 | $28,825 / $25,369 | no (`C19/J/broad/J.B1.h2.s1/R105#1 profit`) |
| C19 | J-P | 1,547 / 1,512 | `C19/J/refine/J.A0.h2.s0/R104#1 profit` | $151,803 | $23,373 | 3 | $43,599 / $25,078 | $28,825 / $25,369 | no (`C19/J/broad/J.B1.h2.s1/R105#1 profit`) |
| C19 | J-U | 283 / 280 | `C19/J/refine/J.B0.h0.s0/R107#1 profit` | $150,438 | $23,373 | 3 | $105,363 / $27,520 | $81,178 / $27,729 | no (`C19/J/broad/J.C0.h0.s0/R103#1 profit`) |
| C21 | J | 1,810 / 1,790 | `C21/J/refine/J.C0.h0.s0/R104#1 profit` | $241,123 | $32,533 | 4 | $204,970 / $34,053 | $196,342 / $34,194 | no (`C21/J/refine/J.D1.h1.s0/R104#5 profit order`) |
| C21 | J-P | 1,373 / 1,360 | `C21/J/refine/J.A1.h1.s1/R105#1 profit` | $240,986 | $31,938 | 4 | $138,219 / $32,934 | $104,543 / $32,962 | no (`C21/J/refine/J.D1.h1.s0/R104#5 profit order`) |
| C21 | J-U | 437 / 430 | `C21/J/refine/J.C0.h0.s0/R104#1 profit` | $241,123 | $32,533 | 4 | $204,970 / $34,053 | $196,342 / $34,194 | no (`C21/J/broad/J.B0.h0.s0/R102#2 robust`) |
| C23 | J | 1,849 / 1,806 | `C23/J/refine/J.D0.h1.s1/R102#1 profit` | $249,789 | $23,662 | 23 | $141,111 / $34,269 | $119,923 / $34,287 | no (`C23/J/refine/J.B0.h0.s1/R101#5 control alternative`) |
| C23 | J-P | 1,394 / 1,364 | `C23/J/refine/J.D0.h1.s1/R102#1 profit` | $249,789 | $23,662 | 23 | $141,111 / $34,269 | $119,923 / $34,287 | no (`C23/J/refine/J.B0.h0.s1/R101#5 control alternative`) |
| C23 | J-U | 455 / 442 | `C23/J/refine/J.D0.h0.s0/R106#1 profit` | $242,855 | $33,429 | 11 | $153,187 / $33,206 | $134,605 / $33,798 | no (`C23/J/refine/J.A1.h0.s0/R107#1 profit`) |
| C24 | J | 1,805 / 1,768 | `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $267,631 | $30,472 | 11 | $117,261 / $34,357 | $87,339 / $33,559 | no (`C24/J/refine/J.D1.h0.s1/R107#6 profit order`) |
| C24 | J-P | 1,313 / 1,284 | `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $267,631 | $30,472 | 11 | $117,261 / $34,357 | $87,339 / $33,559 | no (`C24/J/refine/J.D1.h0.s1/R107#6 profit order`) |
| C24 | J-U | 492 / 484 | `C24/J/refine/J.A1.h0.s0/R108#1 profit` | $242,395 | $29,437 | 13 | $157,100 / $31,285 | $149,591 / $31,288 | no (`C24/J/refine/J.C1.h0.s0/R102#5 profit order`) |

Roles of the arm’s population (actual-profit = the primary):

| Cutoff | robust-profit | balanced | lower-drawdown |
|---|---:|---:|---:|
| C19 | `C19/J/refine/J.B0.h0.s0/R106#2 robust` | `C19/J/refine/J.B0.h1.s0/R102#3 balanced` | `C19/J/broad/J.D0.h0.s0/R101#3 Growth entry alternative` |
| C21 | `C21/J/refine/J.A1.h1.s1/R105#2 robust` | `C21/J/refine/J.A1.h1.s0/R102#2 robust` | `C21/J/refine/J.A1.h2.s1/R103#4 Growth gate alternative` |
| C23 | `C23/J/refine/J.A1.h0.s0/R102#2 robust` | `C23/J/refine/J.A1.h0.s1/R102#3 balanced` | `C23/J/refine/J.A0.h0.s0/R101#3 balanced` |
| C24 | `C24/J/refine/J.A0.h0.s0/R102#2 robust` | `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` |

## D. Chronological evidence (retrospective, previously examined broader-market history)

| Fold | Subject | Roles | Net at the cutoff | Next-slice P&L | Next-slice reset DD | Whole-run DD | Next-slice lots | Worst next-slice lot MAE | Training nbhd breaching on the slice (training breach share) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/J/refine/J.A0.h2.s0/R104#1 profit` | primary J/original; primary J-P/original; role J/actual-profit; role J-P/actual-profit | $151,803 | $89,479 | $38,988 | $38,988 | 3 (1 losing) | −$15,003 | 202 / 256 (training 0.0 %) |
| C19 | `C19/J/refine/J.B0.h0.s0/R107#1 profit` | primary J-U/original; role J-U/actual-profit | $150,438 | $32,772 | $40,497 | $40,497 | 2 (1 losing) | −$15,003 | 233 / 256 (training 0.0 %) |
| C19 | `C19/J/refine/J.B0.h0.s0/R106#2 robust` | role J/robust-profit; role J-U/robust-profit | $142,077 | $31,016 | $40,698 | $40,698 | 2 (1 losing) | −$15,003 | 256 / 256 (training 0.0 %) |
| C19 | `C19/J/refine/J.B0.h1.s0/R102#3 balanced` | role J/balanced; role J-P/balanced | $87,672 | $28,832 | $46,145 | $46,145 | 3 (2 losing) | −$7,504 | 256 / 256 (training 0.0 %) |
| C19 | `C19/J/broad/J.D0.h0.s0/R101#3 Growth entry alternative` | role J/lower-drawdown | $39,152 | $37,985 | $18,866 | $18,866 | 10 (2 losing) | −$6,923 | 1 / 256 (training 0.0 %) |
| C19 | `C19/J/refine/J.D0.h2.s0/R106#2 robust` | role J-P/robust-profit | $139,181 | $95,558 | $40,031 | $40,031 | 4 (1 losing) | −$10,900 | 255 / 256 (training 0.0 %) |
| C19 | `C19/J/broad/J.D0.h1.s0/R104#3 Growth gate alternative` | role J-P/lower-drawdown | $37,403 | $8,053 | $35,902 | $35,902 | 6 (3 losing) | −$15,991 | 52 / 256 (training 0.0 %) |
| C19 | `C19/J/broad/J.B0.h0.s0/R102#2 robust` | role J-U/balanced | $108,488 | $31,986 | $40,497 | $40,497 | 2 (1 losing) | −$15,003 | 256 / 256 (training 0.0 %) |
| C19 | `C19/J/refine/J.B0.h0.s0/R103#4 Growth entry alternative` | role J-U/lower-drawdown | $67,529 | $35,818 | $55,737 | $55,737 | 7 (5 losing) | −$6,923 | 256 / 256 (training 0.0 %) |
| C19 | `control: New L0 on MSFT (arm J; external VGT phenotype)` | control control: New L0 on MSFT (arm J; external VGT phenotype) | $15,931 | $19,312 | $19,078 | $19,078 | 4 (2 losing) | −$5,954 | 0 / 256 (training 0.8 %) |
| C19 | `control: N/original on MSFT (arm J; external VGT phenotype)` | control control: N/original on MSFT (arm J; external VGT phenotype) | $11,846 | $24,316 | $13,257 | $16,136 | 5 (2 losing) | −$5,510 | 0 / 256 (training 0.0 %) |
| C21 | `C21/J/refine/J.C0.h0.s0/R104#1 profit` | primary J/original; primary J-U/original; role J/actual-profit; role J-U/actual-profit | $241,123 | $1,690 | $51,682 | $58,957 | 3 (1 losing) | −$29,214 | 256 / 256 (training 3.9 %) |
| C21 | `C21/J/refine/J.A1.h1.s1/R105#1 profit` | primary J-P/original; role J-P/actual-profit | $240,986 | −$2,433 | $46,069 | $53,462 | 11 (8 losing) | −$5,627 | 198 / 256 (training 3.5 %) |
| C21 | `C21/J/refine/J.A1.h1.s1/R105#2 robust` | role J/robust-profit; role J-P/robust-profit | $237,463 | −$20,854 | $27,301 | $31,891 | 9 (4 losing) | −$5,351 | 51 / 256 (training 0.0 %) |
| C21 | `C21/J/refine/J.A1.h1.s0/R102#2 robust` | role J/balanced; role J-P/balanced | $190,772 | −$11,522 | $28,428 | $33,227 | 5 (3 losing) | −$12,746 | 63 / 256 (training 0.0 %) |
| C21 | `C21/J/refine/J.A1.h2.s1/R103#4 Growth gate alternative` | role J/lower-drawdown | $135,991 | −$13,078 | $13,425 | $20,671 | 1 (1 losing) | −$801 | 0 / 256 (training 0.0 %) |
| C21 | `C21/J/refine/J.C0.h1.s0/R105#4 Growth gate alternative` | role J-P/lower-drawdown | $80,020 | $17,556 | $39,005 | $44,979 | 3 (0 losing) | −$17,813 | 172 / 256 (training 0.0 %) |
| C21 | `C21/J/refine/J.C0.h0.s0/R101#2 robust` | role J-U/robust-profit; role J-U/balanced | $217,945 | $7,128 | $44,137 | $51,412 | 4 (1 losing) | −$17,082 | 256 / 256 (training 0.0 %) |
| C21 | `C21/J/broad/J.D0.h0.s0/R107#3 balanced` | role J-U/lower-drawdown | $173,372 | −$12,265 | $28,705 | $36,050 | 2 (1 losing) | −$14,942 | 0 / 256 (training 0.0 %) |
| C21 | `control: New L0 on MSFT (arm J; external VGT phenotype)` | control control: New L0 on MSFT (arm J; external VGT phenotype) | $35,243 | $29,019 | $11,145 | $19,078 | 4 (0 losing) | −$2,945 | 0 / 256 (training 0.0 %) |
| C21 | `control: N/original on MSFT (arm J; external VGT phenotype)` | control control: N/original on MSFT (arm J; external VGT phenotype) | $36,163 | $28,535 | $12,865 | $16,136 | 4 (0 losing) | −$3,884 | 0 / 256 (training 0.0 %) |
| C23 | `C23/J/refine/J.D0.h1.s1/R102#1 profit` | primary J/original; primary J-P/original; role J/actual-profit; role J-P/actual-profit | $249,789 | −$1,221 | $16,660 | $23,662 | 1 (1 losing) | −$2,694 | 0 / 256 (training 7.0 %) |
| C23 | `C23/J/refine/J.D0.h0.s0/R106#1 profit` | primary J-U/original; role J-U/actual-profit | $242,855 | $9,903 | $17,819 | $33,429 | 1 (0 losing) | −$78 | 0 / 256 (training 3.1 %) |
| C23 | `C23/J/refine/J.A1.h0.s0/R102#2 robust` | role J/robust-profit; role J-U/robust-profit | $211,677 | $124 | $20,568 | $28,645 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/J/refine/J.A1.h0.s1/R102#3 balanced` | role J/balanced; role J-P/balanced | $211,898 | $4,901 | $10,702 | $24,389 | 1 (0 losing) | −$848 | 0 / 256 (training 0.4 %) |
| C23 | `C23/J/refine/J.A0.h0.s0/R101#3 balanced` | role J/lower-drawdown | $74,825 | −$4,362 | $10,794 | $10,794 | 2 (0 losing) | −$5,645 | 0 / 256 (training 0.0 %) |
| C23 | `C23/J/refine/J.D0.h0.s1/R101#2 robust` | role J-P/robust-profit | $207,980 | −$1,857 | $26,620 | $29,743 | 0 (0 losing) | — | 0 / 256 (training 1.2 %) |
| C23 | `C23/J/refine/J.A1.h1.s0/R102#3 balanced` | role J-P/lower-drawdown | $86,796 | −$603 | $6,371 | $13,688 | 1 (1 losing) | −$905 | 0 / 256 (training 0.0 %) |
| C23 | `C23/J/refine/J.A0.h0.s0/R104#2 robust` | role J-U/balanced | $199,506 | $7,011 | $14,955 | $28,213 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/J/refine/J.A0.h0.s0/R105#3 balanced` | role J-U/lower-drawdown | $132,240 | −$7,053 | $22,966 | $22,966 | 1 (0 losing) | −$14,069 | 0 / 256 (training 0.0 %) |
| C23 | `control: New L0 on MSFT (arm J; external VGT phenotype)` | control control: New L0 on MSFT (arm J; external VGT phenotype) | $64,262 | $2,443 | $10,169 | $19,078 | 1 (1 losing) | −$2,514 | 0 / 256 (training 0.4 %) |
| C23 | `control: N/original on MSFT (arm J; external VGT phenotype)` | control control: N/original on MSFT (arm J; external VGT phenotype) | $64,698 | $2,458 | $10,179 | $16,136 | 1 (1 losing) | −$2,514 | 0 / 256 (training 0.4 %) |

Sequential procedures (each fold’s primary over its next slice; 5 bps per switched lot; exact drawdown):

| Procedure | Fold primaries (C19 → C21 → C23) | Sequential net 2020–2024 | Sequential DD | Verdict |
|---|---:|---:|---:|---:|
| J/original | `C19/J/refine/J.A0.h2.s0/R104#1 profit` → `C21/J/refine/J.C0.h0.s0/R104#1 profit` → `C23/J/refine/J.D0.h1.s1/R102#1 profit` | $89,749 | $56,076 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| J-P/original (report-only) | `C19/J/refine/J.A0.h2.s0/R104#1 profit` → `C21/J/refine/J.A1.h1.s1/R105#1 profit` → `C23/J/refine/J.D0.h1.s1/R102#1 profit` | $85,676 | $50,454 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| J-U/original (report-only) | `C19/J/refine/J.B0.h0.s0/R107#1 profit` → `C21/J/refine/J.C0.h0.s0/R104#1 profit` → `C23/J/refine/J.D0.h0.s0/R106#1 profit` | $44,215 | $70,262 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

| Descriptive path | Subjects | Net | DD | Verdict (descriptive only) |
|---|---:|---:|---:|---:|
| J: role robust-profit (descriptive) | `C19/J/refine/J.B0.h0.s0/R106#2 robust` → `C21/J/refine/J.A1.h1.s1/R105#2 robust` → `C23/J/refine/J.A1.h0.s0/R102#2 robust` | $10,187 | $42,701 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| J: role balanced (descriptive) | `C19/J/refine/J.B0.h1.s0/R102#3 balanced` → `C21/J/refine/J.A1.h1.s0/R102#2 robust` → `C23/J/refine/J.A1.h0.s1/R102#3 balanced` | $22,110 | $48,750 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| J: role lower-drawdown (descriptive) | `C19/J/broad/J.D0.h0.s0/R101#3 Growth entry alternative` → `C21/J/refine/J.A1.h2.s1/R103#4 Growth gate alternative` → `C23/J/refine/J.A0.h0.s0/R101#3 balanced` | $20,395 | $21,508 | supported (every fold produced a primary; sequential net > 0 and sequential drawdown ≤ $35,000) |

## E. C24 finalists and external controls: development, validation and full history

Development = 2016-01-04 → 2024-12-31 (every choice); validation = 2025-01-02 → 2026-10-30 on FULL, once, after the frozen selection (retrospective, previously examined broader-market history; never tuned on); full = the continuous run to 2026-10-30. Figures are the centre configuration unless labelled as neighbourhood statistics.

| Kind | Label | Roles | Q1–Q6 | Dev net | Gross | Interest | Costs | Dev DD (% of $100k) | Lots W/L | Val. P&L | Val. reset DD | Full net | Full DD | V1 V2 V3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| finalist | `C24/J/refine/J.D1.h0.s1/R104#1 profit` | primary J | pass | $267,630.80 | $348,402 | $79,551 | $1,220 | $30,471.52 (30.5 %) | 11 7/3 | $41,698.65 | $22,567.77 | $309,329.45 | $30,471.52 | ✓ ✓ ✓ |
| finalist | `C24/J/refine/J.A0.h0.s0/R102#2 robust` | role J/robust-profit | pass | $226,913.35 | $311,193 | $82,877 | $1,403 | $32,406.55 (32.4 %) | 13 8/4 | −$7,544.00 | $51,291.27 | $219,369.35 | $57,270.21 | ✗ ✗ ✗ |
| finalist | `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | role J/balanced | pass | $199,096.92 | $265,936 | $65,307 | $1,532 | $25,546.76 (25.6 %) | 14 11/3 | $40,602.63 | $22,773.52 | $239,699.55 | $25,546.76 | ✓ ✓ ✓ |
| finalist | `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | role J/lower-drawdown | pass | $78,298.06 | $119,201 | $36,345 | $4,557 | $14,741.02 (14.7 %) | 45 27/18 | −$15,942.12 | $26,407.50 | $62,355.94 | $26,407.50 | ✗ ✓ ✓ |
| control | `control: New L0 on MSFT (arm J; external VGT phenotype)` | external control | pass | $66,705.71 | $87,547 | $19,499 | $1,343 | $19,077.60 (19.1 %) | 13 9/4 | $44,682.05 | $20,095.86 | $111,387.76 | $20,095.86 | ✓ ✓ ✓ |
| control | `control: N/original on MSFT (arm J; external VGT phenotype)` | external control | pass | $67,155.16 | $88,499 | $19,800 | $1,544 | $16,136.13 (16.1 %) | 15 10/5 | $43,123.25 | $21,021.20 | $110,278.41 | $21,021.20 | ✓ ✓ ✓ |

### Risk decomposition (development; dollars of the fixed $100,000 allocation)

| Label | Marked minute DD | Principal loss marked / liquidation | Banked-capital DD marked / liquidation | Worst lot MAE | Worst realized lot | Occupancy | Open-lot share | Top episode share | D1 / Growth booked |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $30,472 | $5,184 / $5,184 | $6,892 / $6,940 | −$5,184 | −$5,184 | 80.9 % | 1.1 % | 26.1 % | $148,330 / $119,301 |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | $32,407 | $11,359 / $11,408 | $11,359 / $11,408 | −$11,359 | −$1,731 | 84.1 % | 0.7 % | 34.5 % | $146,813 / $80,100 |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | $25,547 | $10,152 / $10,197 | $10,152 / $10,197 | −$10,152 | −$2,445 | 66.6 % | 0.0 % | 25.7 % | $113,744 / $85,353 |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | $14,741 | $10,152 / $10,197 | $10,536 / $10,583 | −$10,152 | −$5,116 | 38.3 % | 0.0 % | 16.8 % | $7,563 / $70,735 |
| `control: New L0 on MSFT (arm J; external VGT phenotype)` | $19,078 | $5,954 / $6,001 | $9,679 / $9,726 | −$5,954 | −$3,725 | 20.3 % | 0.0 % | 38.5 % | $30,917 / $35,788 |
| `control: N/original on MSFT (arm J; external VGT phenotype)` | $16,136 | $5,510 / $5,557 | $9,630 / $9,678 | −$5,510 | −$4,043 | 20.8 % | 0.0 % | 38.3 % | $34,666 / $32,489 |

### Neighbourhood distributions (development; confirmation family 3 × 128 unless labelled) and stresses

| Label | Conf. median / p10 / robust | Conf. p90 / p95 DD | Worst-10 % mean / worst DD | Breach share (Wilson 95 %) | Sel. robust / p90 DD | 10 bps net / DD | 20 bps net / DD | 14 % interest | +25 bps slippage | Next-open stops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $145,693 / $87,339 / $116,516 | $33,559 / $35,873 | $36,773 / $46,108 | 6.5 % (4.5 %–9.4 %) | $117,261 / $34,357 | $266,238 / $30,473 | $261,126 / $30,475 | $245,935 | $265,526 / $30,552 | $267,567 / $30,472 |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | $214,288 / $191,050 / $202,669 | $34,030 / $34,792 | $35,557 / $41,395 | 4.4 % (2.8 %–7.0 %) | $205,016 / $33,750 | $225,356 / $32,518 | $222,246 / $32,739 | $204,311 | $224,143 / $32,771 | $227,466 / $32,478 |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | $188,447 / $170,505 / $179,476 | $26,208 / $27,168 | $27,413 / $31,051 | 0.0 % (0.0 %–1.0 %) | $178,908 / $26,422 | $197,433 / $25,657 | $194,111 / $25,876 | $181,286 | $195,682 / $25,909 | $198,873 / $25,547 |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | $75,207 / $58,170 / $66,689 | $17,399 / $18,551 | $19,758 / $25,444 | 0.0 % (0.0 %–1.0 %) | $68,267 / $17,622 | $73,686 / $15,036 | $65,718 / $15,626 | $69,730 | $71,465 / $15,008 | $79,038 / $14,778 |
| `control: New L0 on MSFT (arm J; external VGT phenotype)` | $46,343 / $15,584 / $30,963 | $26,538 / $29,123 | $30,015 / $41,135 | 0.8 % (0.3 %–2.3 %) | $31,249 / $27,079 | $65,320 / $19,166 | $62,553 / $19,344 | $55,560 | $63,974 / $19,319 | $67,580 / $19,078 |
| `control: N/original on MSFT (arm J; external VGT phenotype)` | $48,912 / $17,890 / $33,401 | $26,968 / $29,295 | $30,558 / $39,314 | 1.3 % (0.6 %–3.0 %) | $33,107 / $27,413 | $63,288 / $19,440 | $60,325 / $19,619 | $55,616 | $64,162 / $16,399 | $68,026 / $16,136 |

### Causal removals (development centre; the other book switched off)

| Label | Without D1: net / DD | Without Growth: net / DD | Participation (funded principal-days share) |
|---|---:|---:|---:|
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $117,401 / $30,472 | $148,330 / $25,640 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | $112,870 / $32,407 | $146,813 / $30,313 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | $105,340 / $27,894 | $113,744 / $24,642 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | $70,735 / $14,741 | $7,563 / $4,702 | {"D1:GDX":"disabled","D1:VGT":"token","G:GDX":"disabled","G:VGT":"funded"} |
| `control: New L0 on MSFT (arm J; external VGT phenotype)` | $35,788 / $12,105 | $30,917 / $19,078 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `control: N/original on MSFT (arm J; external VGT phenotype)` | $32,489 / $16,136 | $34,666 / $13,257 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |

### Annual results (development centre; validation years from the FULL run)

| Label | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $10,894 | $32,642 | $21,223 | $41,785 | $60,465 | $44,471 | −$9,012 | $56,279 | $8,885 | −$3,846 | $45,545 |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | $3,356 | $29,548 | −$7,638 | $47,095 | $56,027 | $46,887 | −$6,825 | $51,991 | $6,473 | −$6,431 | −$1,113 |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | $1,632 | $27,993 | $4,514 | $22,494 | $66,441 | $45,629 | −$2,155 | $27,448 | $5,100 | $4,359 | $36,244 |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | −$2,737 | $11,185 | $3,248 | $8,811 | $23,804 | $19,443 | −$146 | $9,483 | $5,206 | −$6,697 | −$9,246 |
| `control: New L0 on MSFT (arm J; external VGT phenotype)` | $4,139 | $3,540 | $0 | $8,252 | $19,312 | $0 | $12,262 | $16,757 | $2,443 | $11,755 | $32,927 |
| `control: N/original on MSFT (arm J; external VGT phenotype)` | $4,085 | $3,540 | −$4,043 | $8,265 | $24,316 | $0 | $11,076 | $17,459 | $2,458 | $11,827 | $31,296 |

### Parameter vectors

- `C24/J/refine/J.D1.h0.s1/R104#1 profit` — cell `J.D1.h0.s1`
  - D1·MSFT: targetPercentChange 257, trailingBuyPercentage 15, trailingStopPercentage 113, maximumHoldDays 29, tickWindowSize 64, intradayLossBuffer 54, pullback 91, continuationWindow 110; controls {"d":185,"hx":52,"g":83,"k":4,"r":990,"c":225}; D1 arming from the first day: true
  - Growth·MSFT: entryMethod rise_from_recent_low, advanceFromRecentLowPercent 10.5, recentLowLookbackBars 130, trendFilterEnabled true, trendMethod momentum, trendMomentumShortSessions 16, trendMomentumLongSessions 123, trendMomentumMinimumShortReturnPercent 4, trendMomentumMinimumLongReturnPercent -2.5, eligibilityEnabled false, drawdownRecoveryGateEnabled false, trailingStopPercent 13, maximumHoldEnabled false, initialStopEnabled true, initialStopAtrSessions 53, initialStopAtrMultiple 1.7, retentionEnabled true, retentionSellPercent 17, retentionSmaSessions 10, retentionClosesBelow 1, continuationEnabled true, continuationMethod shallow_pullback, continuationWindowSessions 127, uptrendSmaBars 105, uptrendSlopeBars 15, uptrendMinimumRisePercent 2.5, pullbackMinimumPercent 2.2, pullbackMaximumPercent 10, recoveryPercent 2.62
- `C24/J/refine/J.A0.h0.s0/R102#2 robust` — cell `J.A0.h0.s0`
  - D1·MSFT: targetPercentChange 244, trailingBuyPercentage 2, trailingStopPercentage 121, maximumHoldDays 20, tickWindowSize 107, intradayLossBuffer 24, pullback 80, continuationWindow 145; controls {}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 106, breakoutSlopeComparisonSessions 39, breakoutPriorHighSessions 119, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 62, trendSlopeMinimumPercent 2.5, drawdownRecoveryGateEnabled false, trailingStopPercent 12.5, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled false, continuationEnabled false
- `C24/J/refine/J.A1.h0.s0/R103#3 balanced` — cell `J.A1.h0.s0`
  - D1·MSFT: targetPercentChange 296, trailingBuyPercentage 2, trailingStopPercentage 104, maximumHoldDays 11, tickWindowSize 171, intradayLossBuffer 22, pullback 102, continuationWindow 124; controls {"k":4,"r":610,"c":97}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 55, breakoutSlopeComparisonSessions 60, breakoutPriorHighSessions 116, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 111, trendSlopeMinimumPercent 6.8, drawdownRecoveryGateEnabled false, trailingStopPercent 8.6, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled false, continuationEnabled false
- `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` — cell `J.D1.h1.s0`
  - D1·MSFT: targetPercentChange 295, trailingBuyPercentage 2, trailingStopPercentage 31, maximumHoldDays 15, tickWindowSize 83, intradayLossBuffer 35, pullback 106, continuationWindow 96; controls {"d":177,"hx":18,"g":12,"k":1,"r":820,"c":85}; D1 arming from the first day: true
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 178, breakoutSlopeComparisonSessions 66, breakoutPriorHighSessions 6, trendFilterEnabled true, trendMethod price_change, trendChangeLookbackSessions 64, trendChangeMinimumReturnPercent -5, drawdownRecoveryGateEnabled true, dipLookbackSessions 64, dipThresholdPercent 9.6, recoveryRetracementPercent 65, recoveryConfirmationSessions 5, trailingStopPercent 3.3, maximumHoldEnabled true, maximumHoldDays 24, intradayLossBufferEnabled false, initialStopEnabled false, retentionEnabled false, continuationEnabled true, continuationMethod shallow_pullback, continuationWindowSessions 146, uptrendSmaBars 118, uptrendSlopeBars 8, uptrendMinimumRisePercent 0.5, pullbackMinimumPercent 1, pullbackMaximumPercent 10, recoveryPercent 2.65
- `control: New L0 on MSFT (arm J; external VGT phenotype)` — cell `J.A0.h1.s1`
  - D1·MSFT: targetPercentChange 237, trailingBuyPercentage 9, trailingStopPercentage 73, maximumHoldDays 15, tickWindowSize 72, intradayLossBuffer 42, pullback 103, continuationWindow 41; controls {}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod rise_from_recent_low, advanceFromRecentLowPercent 5.6, recentLowLookbackBars 84, trendFilterEnabled false, eligibilityEnabled true, eligibilityPolicy time_limited, eligibilityMaxAgeSessions 20, drawdownRecoveryGateEnabled true, dipLookbackSessions 64, dipThresholdPercent 11.9, recoveryRetracementPercent 46.2, recoveryConfirmationSessions 5, trailingStopPercent 5.7, maximumHoldEnabled true, maximumHoldDays 22, intradayLossBufferEnabled false, initialStopEnabled true, initialStopAtrSessions 16, initialStopAtrMultiple 1.2, retentionEnabled false, continuationEnabled true, continuationMethod classic_d1, continuationWindowSessions 67, classicPullbackPercent 11.5, classicReboundPercent 3.01
- `control: N/original on MSFT (arm J; external VGT phenotype)` — cell `J.B0.h1.s1`
  - D1·MSFT: targetPercentChange 237, trailingBuyPercentage 2, trailingStopPercentage 73, maximumHoldDays 15, tickWindowSize 70, intradayLossBuffer 42, pullback 103, continuationWindow 41; controls {"d":120}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod rise_from_recent_low, advanceFromRecentLowPercent 5.6, recentLowLookbackBars 84, trendFilterEnabled false, eligibilityEnabled true, eligibilityPolicy time_limited, eligibilityMaxAgeSessions 20, drawdownRecoveryGateEnabled true, dipLookbackSessions 64, dipThresholdPercent 11.9, recoveryRetracementPercent 44.9, recoveryConfirmationSessions 5, trailingStopPercent 5.7, maximumHoldEnabled true, maximumHoldDays 22, intradayLossBufferEnabled false, initialStopEnabled true, initialStopAtrSessions 16, initialStopAtrMultiple 1.2, retentionEnabled false, continuationEnabled true, continuationMethod classic_d1, continuationWindowSessions 67, classicPullbackPercent 11.2, classicReboundPercent 2.96

## F. Lot-level diagnostics (CPU reference replays on FULL with the 2024-12-31 boundary; report-only)

Basis: each subject’s continuous run 2016-01-04 → 2026-10-30 on FULL with the 2024-12-31 boundary, the canonical CPU engine in detail mode (gate E4: CPU = GPU on every record field); giveback = the lot’s best mark − its final net; worst = the lot’s lowest mark (realized fills + remainder, after costs and interest); refusals with their occupant; margin rows are ILLUSTRATIVE (the lot fully financed; maintenance m of market value; no broker’s house rules).

| Subject | Roles | Net 2016–2026 | Lots | Win rate | Median / max days | Occupancy (sessions) | Total / max giveback | Worst marked lot | Refused decisions by occupant | Illustrative cash at the worst mark (25 / 30 / 50 % maintenance) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/J/refine/J.A0.h2.s0/R104#1 profit` | C19 primary J | $230,285.26 | 32 | 29.0 % | 28 / 839 | 70.0 % (1,907 / 2,723) | $296,405 / $23,985 | −$15,100 | Growth refused (slot occupied) ← occupant D1: 22; D1 refused (slot occupied) ← occupant Growth: 3 | $36,325 / $40,570 / $57,550 |
| `C21/J/refine/J.C0.h0.s0/R104#1 profit` | C21 primary J | $246,094.21 | 9 | 87.5 % | 338 / 855 | 89.6 % (2,439 / 2,723) | $187,642 / $39,067 | −$34,554 | D1 refused (slot occupied) ← occupant Growth: 4; Growth refused (slot occupied) ← occupant D1: 2 | $50,915 / $54,188 / $67,277 |
| `C23/J/refine/J.D0.h1.s1/R102#1 profit` | C23 primary J | $260,655.00 | 38 | 57.9 % | 25 / 594 | 65.9 % (1,794 / 2,723) | $299,665 / $23,125 | −$12,890 | D1 refused (slot occupied) ← occupant Growth: 6; Growth refused (slot occupied) ← occupant D1: 10 | $34,668 / $39,023 / $56,445 |
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | C24 primary J | $309,329.45 | 13 | 66.7 % | 171 / 840 | 72.9 % (1,984 / 2,723) | $199,954 / $22,385 | −$8,048 | Growth refused (slot occupied) ← occupant D1: 1 | $31,036 / $35,634 / $54,024 |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | C24 role J/robust-profit | $219,369.35 | 14 | 61.5 % | 130 / 714 | 82.5 % (2,246 / 2,723) | $219,169 / $24,695 | −$38,098 | Growth refused (slot occupied) ← occupant D1: 4; D1 refused (slot occupied) ← occupant Growth: 5 | $53,574 / $56,669 / $69,049 |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | C24 role J/balanced | $239,699.55 | 20 | 68.4 % | 66.5 / 470 | 62.7 % (1,708 / 2,723) | $222,193 / $19,519 | −$10,152 | Growth refused (slot occupied) ← occupant D1: 4 | $32,614 / $37,106 / $55,076 |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | C24 role J/lower-drawdown | $62,355.94 | 50 | 60.0 % | 25 / 63 | 32.6 % (888 / 2,723) | $200,429 / $13,833 | −$14,772 | none | $36,079 / $40,341 / $57,386 |
| `control: New L0 on MSFT (arm J; external VGT phenotype)` | control | $111,387.76 | 21 | 55.0 % | 22 / 163 | 24.2 % (660 / 2,723) | $148,182 / $13,124 | −$11,458 | none | $33,593 / $38,021 / $55,729 |
| `control: N/original on MSFT (arm J; external VGT phenotype)` | control | $110,278.41 | 23 | 54.5 % | 20 / 163 | 24.6 % (669 / 2,723) | $162,151 / $10,505 | −$11,194 | none | $33,396 / $37,836 / $55,597 |

Worst closed trades of each subject (net after costs and interest):

- `C19/J/refine/J.A0.h2.s0/R104#1 profit`: D1·MSFT 2026-01-20 → 2026-02-17 (maximum hold, 28 d) −$12,989.78; D1·MSFT 2022-08-31 → 2022-09-28 (maximum hold, 28 d) −$11,968.49; D1·MSFT 2025-03-10 → 2025-04-07 (maximum hold, 28 d) −$8,245.83; D1·MSFT 2022-05-18 → 2022-06-15 (maximum hold, 28 d) −$6,413.17; D1·MSFT 2022-04-19 → 2022-05-17 (maximum hold, 28 d) −$5,767.24
  - largest giveback: D1·MSFT 2018-12-26 → 2020-02-24 best mark $86,438.44, final $62,453.01 (giveback $23,985.43)
  - open at 2026-10-30: D1·MSFT from 2026-07-08 marked $32,504.44
- `C21/J/refine/J.C0.h0.s0/R104#1 profit`: D1·MSFT 2022-01-24 → 2022-10-11 (protective stop, 260 d) −$29,214.28; D1·MSFT 2024-10-14 → 2025-11-19 (trailing stop, 401 d) $2,563.30; D1·MSFT 2023-10-02 → 2024-08-02 (trailing stop, 305 d) $18,213.36; D1·MSFT 2022-10-13 → 2023-08-11 (trailing stop, 302 d) $31,857.91; D1·MSFT 2020-09-22 → 2022-01-10 (trailing stop, 475 d) $34,516.95
  - largest giveback: D1·MSFT 2022-01-24 → 2022-10-11 best mark $9,853.16, final −$29,214.28 (giveback $39,067.43)
  - open at 2026-10-30: Growth·MSFT from 2025-11-26 marked −$2,923.61
- `C23/J/refine/J.D0.h1.s1/R102#1 profit`: D1·MSFT 2026-01-30 → 2026-02-24 (maximum hold, 25 d) −$12,831.39; Growth·MSFT 2026-01-08 → 2026-01-21 (initial stop, 13 d) −$8,306.68; D1·MSFT 2022-09-14 → 2022-10-10 (maximum hold, 26 d) −$8,084.30; D1·MSFT 2026-03-16 → 2026-04-10 (maximum hold, 25 d) −$7,026.92; Growth·MSFT 2025-03-06 → 2025-03-31 (maximum hold, 25 d) −$6,774.51
  - largest giveback: Growth·MSFT 2018-12-27 → 2020-02-24 best mark $79,215.63, final $56,090.75 (giveback $23,124.88)
- `C24/J/refine/J.D1.h0.s1/R104#1 profit`: Growth·MSFT 2018-11-16 → 2018-11-20 (initial stop gap, 4 d) −$5,183.78; D1·MSFT 2020-03-12 → 2020-03-16 (trailing stop gap, 4 d) −$2,500.62; D1·MSFT 2022-01-24 → 2022-04-13 (maximum hold, 79 d) −$1,935.67; D1·MSFT 2024-08-05 → 2025-02-03 (maximum hold, 182 d) −$956.98; D1·MSFT 2022-11-04 → 2022-12-22 (trailing stop, 48 d) $5,946.26
  - largest giveback: Growth·MSFT 2016-07-13 → 2018-10-31 best mark $92,326.64, final $69,942.09 (giveback $22,384.55)
  - open at 2026-10-30: D1·MSFT from 2026-06-18 marked $33,634.63
- `C24/J/refine/J.A0.h0.s0/R102#2 robust`: D1·MSFT 2022-01-21 → 2022-02-14 (maximum hold, 24 d) −$1,731.08; D1·MSFT 2022-05-11 → 2022-06-10 (maximum hold, 30 d) −$1,245.78; D1·MSFT 2022-10-13 → 2022-11-03 (maximum hold, 21 d) −$1,018.63; D1·MSFT 2022-09-15 → 2022-10-05 (maximum hold, 20 d) −$572.57; D1·MSFT 2024-10-31 → 2025-01-13 (maximum hold, 74 d) −$134.67
  - largest giveback: Growth·MSFT 2018-03-12 → 2020-02-24 best mark $75,793.22, final $51,098.66 (giveback $24,694.56)
  - open at 2026-10-30: Growth·MSFT from 2025-06-13 marked −$5,747.93
- `C24/J/refine/J.A1.h0.s0/R103#3 balanced`: D1·MSFT 2026-03-20 → 2026-03-31 (maximum hold, 11 d) −$5,285.80; D1·MSFT 2026-06-11 → 2026-06-22 (maximum hold, 11 d) −$3,642.13; D1·MSFT 2022-09-20 → 2022-10-03 (maximum hold, 13 d) −$2,444.85; D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$1,582.57; D1·MSFT 2023-07-27 → 2023-08-07 (maximum hold, 11 d) −$292.08
  - largest giveback: D1·MSFT 2020-10-30 → 2022-01-06 best mark $62,016.73, final $42,498.12 (giveback $19,518.61)
  - open at 2026-10-30: D1·MSFT from 2026-06-23 marked $36,350.31
- `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative`: Growth·MSFT 2025-10-29 → 2025-11-24 (maximum hold, 26 d) −$14,031.20; D1·MSFT 2026-06-05 → 2026-06-22 (maximum hold, 17 d) −$10,260.96; Growth·MSFT 2018-03-12 → 2018-04-05 (maximum hold, 24 d) −$5,116.34; Growth·MSFT 2019-07-11 → 2019-08-05 (maximum hold, 25 d) −$4,705.97; Growth·MSFT 2024-02-12 → 2024-03-07 (maximum hold, 24 d) −$4,429.96
  - largest giveback: Growth·MSFT 2025-10-29 → 2025-11-24 best mark −$198.54, final −$14,031.20 (giveback $13,832.66)
- `control: New L0 on MSFT (arm J; external VGT phenotype)`: D1·MSFT 2026-06-08 → 2026-06-23 (maximum hold, 15 d) −$10,625.42; D1·MSFT 2026-01-29 → 2026-02-13 (maximum hold, 15 d) −$5,679.54; Growth·MSFT 2025-01-23 → 2025-01-27 (initial stop gap, 4 d) −$4,611.65; D1·MSFT 2020-03-12 → 2020-03-16 (trailing stop gap, 4 d) −$3,725.16; Growth·MSFT 2019-01-23 → 2019-01-29 (initial stop, 6 d) −$3,106.88
  - largest giveback: D1·MSFT 2020-03-12 → 2020-03-16 best mark $9,398.92, final −$3,725.16 (giveback $13,124.08)
  - open at 2026-10-30: D1·MSFT from 2026-06-25 marked $44,032.97
- `control: N/original on MSFT (arm J; external VGT phenotype)`: D1·MSFT 2026-06-05 → 2026-06-22 (maximum hold, 17 d) −$10,518.54; D1·MSFT 2026-01-29 → 2026-02-13 (maximum hold, 15 d) −$4,974.49; Growth·MSFT 2025-01-23 → 2025-01-27 (initial stop gap, 4 d) −$4,539.67; Growth·MSFT 2018-12-06 → 2018-12-17 (initial stop, 11 d) −$4,043.15; Growth·MSFT 2019-01-23 → 2019-01-29 (initial stop, 6 d) −$3,094.66
  - largest giveback: D1·MSFT 2026-06-05 → 2026-06-22 best mark −$13.57, final −$10,518.54 (giveback $10,504.97)
  - open at 2026-10-30: D1·MSFT from 2026-06-25 marked $42,740.88

## G. D1 maximum-hold-window tail stress (standard §5.9; daily resolution; report-only)

Basis: loss of a $100,000 lot bought at each daily close and marked at the daily lows of the next H calendar days (H = the book’s maximum hold; family C: a declared 60-day bound; D: the extended bound); for a book with a protective stop, the lot exits at the stop or — gapped through — at the open, and the worst excess of the gap fill below the stop is reported; no interest or costs; DAILY resolution (labelled). Reference: pre-2016 MSFT daily (Yahoo Finance, 1986-03-13 → 2015-12-31, split-adjusted closes, not dividend-adjusted; disjoint from every door; it includes the 1987 crash, 2000–2002 and 2008) and, labelled in-sample stress, 2016-01-04 → 2024-12-31 (D24).

| Subject | D1 structure | Hold window (days) | Protective stop | Pre-2016 worst (date) | Pre-2016 p5 | Pre-2016 share beyond $35k | Worst gap through the stop | 2016–2024 worst (date) | 2016–2024 share beyond $35k |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/J/refine/J.A0.h2.s0/R104#1 profit` | A0 | 28 (calendar maximum hold) | none (family A) | −$52,848 (1987-10-05) | −$16,486 | 0.3 % | — | −$27,915 (2020-02-19) | 0.0 % |
| `C21/J/refine/J.C0.h0.s0/R104#1 profit` | C0 | 60 (hold disabled: a declared 60-calendar-day bound) | 21.3 % | −$26,553 (2000-02-28) | −$21,300 | 0.0 % | 5.3 % below the stop (2000-04-24) | −$22,708 (2020-02-10) | 0.0 % |
| `C23/J/refine/J.D0.h1.s1/R102#1 profit` | D0 | 40 (adaptive hold: the extended bound) | 22.5 % | −$25,997 (2000-04-03) | −$18,910 | 0.0 % | 3.5 % below the stop (2000-04-24) | −$22,708 (2020-02-10) | 0.0 % |
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | D1 | 52 (adaptive hold: the extended bound) | 18.5 % | −$24,491 (2000-04-07) | −$18,500 | 0.0 % | 6.0 % below the stop (2000-04-24) | −$20,686 (2020-02-07) | 0.0 % |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | A0 | 20 (calendar maximum hold) | none (family A) | −$49,491 (1987-10-06) | −$14,272 | 0.2 % | — | −$22,403 (2020-02-21) | 0.0 % |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | A1 | 11 (calendar maximum hold) | none (family A) | −$47,163 (1987-10-15) | −$10,914 | 0.1 % | — | −$19,803 (2020-03-02) | 0.0 % |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | D1 | 18 (adaptive hold: the extended bound) | 17.7 % | −$21,859 (2000-04-10) | −$13,640 | 0.0 % | 4.2 % below the stop (2000-04-24) | −$19,226 (2020-02-10) | 0.0 % |
| `control: New L0 on MSFT (arm J; external VGT phenotype)` | A0 | 15 (calendar maximum hold) | none (family A) | −$49,147 (1987-10-13) | −$13,000 | 0.1 % | — | −$21,875 (2020-03-02) | 0.0 % |
| `control: N/original on MSFT (arm J; external VGT phenotype)` | B0 | 15 (calendar maximum hold) | 12.0 % | −$16,524 (2000-04-18) | −$12,000 | 0.0 % | 4.5 % below the stop (2000-04-24) | −$14,654 (2020-02-21) | 0.0 % |

## H. Small (0.5×) and wide (1.5×) neighbourhood families of the finalists (D24; non-official GPU; report-only)

| Finalist | Family | Draws | Median / p10 net | p90 / p95 / worst DD | Worst-10 % mean DD | Breaches (share; Wilson 95 %) |
|---|---:|---:|---:|---:|---:|---:|
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | small | 128 | $171,141 / $119,162 | $34,210 / $37,044 / $38,970 | $37,028 | 11 (8.6 %; 4.9 %–14.7 %) |
| `C24/J/refine/J.D1.h0.s1/R104#1 profit` | wide | 128 | $120,937 / $82,512 | $37,370 / $42,181 / $46,841 | $42,381 | 18 (14.1 %; 9.1 %–21.1 %) |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | small | 128 | $221,897 / $216,256 | $32,740 / $32,751 / $33,442 | $32,893 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/J/refine/J.A0.h0.s0/R102#2 robust` | wide | 128 | $183,931 / $147,844 | $35,788 / $40,245 / $43,821 | $40,086 | 17 (13.3 %; 8.5 %–20.2 %) |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | small | 128 | $195,600 / $188,771 | $25,547 / $25,547 / $25,831 | $25,581 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/J/refine/J.A1.h0.s0/R103#3 balanced` | wide | 128 | $172,681 / $155,084 | $27,915 / $29,811 / $33,043 | $30,343 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | small | 128 | $78,082 / $66,471 | $16,383 / $16,857 / $17,184 | $16,786 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/J/refine/J.D1.h1.s0/R104#4 Growth gate alternative` | wide | 128 | $69,552 / $45,943 | $23,506 / $26,340 / $32,611 | $26,888 | 0 (0.0 %; 0.0 %–2.9 %) |

## I. Standard §5.9 exposure of the fold primaries (training evidence, then the next slice; labelled)

| Cutoff | Primary | Training net | Open-lot share | Largest open lot at the cutoff | Its outcome on the next slice | Training lot MAE median / p90 / worst | Next-slice MAE median / worst |
|---|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/J/refine/J.A0.h2.s0/R104#1 profit` | $151,803 | 35.4 % | D1·MSFT from 2018-12-26: unrealized $53,673 (market value 1.648× the lot's principal) | trailing stop gap 2020-02-24: lot net $53,673 at the cutoff (partial exits included) → final $62,453; change on the slice $8,780 | −$230 / −$855 / −$1,012 | −$2,061 / −$15,003 |
| C21 | `C21/J/refine/J.C0.h0.s0/R104#1 profit` | $241,123 | 20.8 % | D1·MSFT from 2020-09-22: unrealized $50,043 (market value 1.641× the lot's principal) | trailing stop 2022-01-10: lot net $50,043 at the cutoff (partial exits included) → final $34,517; change on the slice −$15,526 | −$3,193 / −$3,686 / −$3,741 | −$6,593 / −$29,214 |
| C23 | `C23/J/refine/J.D0.h1.s1/R102#1 profit` | $249,789 | 5.8 % | Growth·MSFT from 2023-10-03: unrealized $14,519 (market value 1.171× the lot's principal) | trailing stop 2024-04-25: lot net $14,519 at the cutoff (partial exits included) → final $15,092; change on the slice $574 | −$2,829 / −$8,228 / −$12,094 | −$2,694 / −$2,694 |
| C24 | `C24/J/refine/J.D1.h0.s1/R104#1 profit` | $267,631 | 1.1 % | D1·MSFT from 2024-08-05: unrealized $2,889 (market value 1.074× the lot's principal) | maximum hold 2025-02-03: lot net $2,889 at the cutoff (partial exits included) → final −$957; change on the slice −$3,846 | −$1,969 / −$5,007 / −$5,184 | −$4,881 / −$8,048 |

