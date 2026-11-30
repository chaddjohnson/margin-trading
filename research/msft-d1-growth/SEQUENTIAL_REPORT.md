# Sequential D1 → Growth (arm S)

**Verdict: development-qualified at C24, chronologically UNSUPPORTED (sequential net −$7,727, DD $85,176), and the C24
primary PASSES V1–V3 in 2025–2026, thinly (+$5,077, reset DD $23,661), with sufficient evidence.** Its label is
**development-qualified without chronological support: not a deployment-qualified candidate without an explicit user
decision** (standard §1.8; condition (b) fails). Not a candidate. Research only; nothing adopted.

## What the arm is

At each cutoff, arm D's sealed D1 finalists (F1–F3) are frozen one at a time, and a Growth·MSFT book is searched beside
each (cells `S.<cut>F<k>.h*.s*`). The replicates per cell follow the frozen matching rule R_S(F) = max(8, ⌈320 / (6F)⌉).
The D1 book never changes during the Growth search. Report-only S-P and S-U sub-populations sit beside it.

## Findings

1. **Chronology.**
   - C19 `S.C19F1.h1.s0/R108#1` → 2020–2021: +$39,674, DD $33,514. Close to the ceiling, but no breach.
   - C21 `S.C21F3.h2.s0/R104#1` → 2022–2023: **−$52,205, DD $82,729 (breach)**. The frozen D1 finalist DF3 lost on three
     2022 lots: −$15,070, −$15,799 (gap) and −$12,659.
   - C23 `S.C23F1.h2.s0/R101#1` → 2024: +$5,003, DD $19,431.
   - Chained: **−$7,727 / $85,176 → unsupported**, the worst sequential drawdown of the five arms. The report-only S-U
     chains +$11,203 / $64,913.
2. **C24 primary `C24/S/refine/S.C24F1.h2.s0/R105#1 profit`** (`rc2-790d70a8d5a2cae1`; also the S-P primary):
   - Its frozen D1 is F1, arm D's C24 primary: the D1 book alone is $165,257 / $28,924.
   - Development: **$290,956, DD $32,761**, the highest centre net of every arm and the centre DD closest to the ceiling.
     Confirmation robust $153,887, p90 DD $32,414, 2.1 % of draws breach. In the report-only wide family, 8.6 % breach.
   - 10 lots: 7 D1 and 3 Growth, booking Growth $125,699. **The Growth book alone (without D1) makes $138,103 with a DD of
     $36,317, above the ceiling.** Over the full 2016–2026 replay, D1 occupying the slot refused 19 Growth decisions.
   - (d) passes: 5 episodes, 6 entry years, top episode 31.6 %. Its largest giveback is a Growth lot
     (2016-06-24 → 2018-10-31, +$84,641, $23,435 below its best mark).
3. **Validation (FULL, once): +$5,077, reset DD $23,661** (2025 −$260, 2026 +$5,336). The margin is thin:
   - At 10 bps it is +$4,665, and at **20 bps −$2,854**.
   - The neighbourhood median is +$2,206 and its p10 −$10,229; 4 of 256 draws breach (1.6 %).
   - A Growth lot entered 2026-07-31 was still open at the 2026-10-30 close, marked +$13,183, more than the whole
     validation P&L. The worst validation trade was a 6-day Growth lot, −$7,167.
4. **Comparisons** (report labels):
   - Against G, S is **not a material improvement**: its centre DD is $6,281 higher, beyond the $2,500 band.
   - Against J, S is a **material, replicated type-P improvement** (centre net +$23,325, confirmation robust +$37,371).
   - These are development comparisons on one historical path, and the arms' chronological paths do not support either.
5. **Roles.**
   - S/robust-profit (+$1,398 / $28,209) and S/lower-drawdown (+$35,627 / $23,445) pass V1–V3.
   - S/balanced breaches (+$815 / $52,098).

Sections A–I below carry every figure.

---

_Sections A–I below are generated from the sealed records by `tools/msft-d1-growth/arm-reports.ts` (report-only; no evaluation)._

## A. Search effort, coverage and convergence per cutoff

| Cutoff | Lanes (broad / refine) | Replicates | Rounds (✓ fired) | Requested | Fresh | GPU wall (s) | Islands per lane (count) | Stop reasons | Cells with a feasible fit | Label |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | 324 / 96 | 18 | 1✗ | 6,152,489 | 5,891,544 | 2,770.7 | 2: 226, 3: 76, 4: 106, 5: 12 | triggers not met 420 | 18 / 18 | converged by the frozen rules |
| C21 | 324 / 96 | 18 | 1✗ | 5,963,957 | 5,599,283 | 3,575.9 | 2: 260, 3: 57, 4: 99, 5: 4 | triggers not met 420 | 18 / 18 | converged by the frozen rules |
| C23 | 324 / 96 | 18 | 1✗ | 8,091,519 | 7,714,115 | 5,436.1 | 2: 153, 3: 110, 4: 133, 5: 21, 6: 2, 7: 1 | triggers not met 420 | 18 / 18 | converged by the frozen rules |
| C24 | 324 / 96 | 18 | 1✗ | 8,217,252 | 7,901,048 | 6,078.5 | 2: 189, 3: 101, 4: 114, 5: 14, 6: 2 | triggers not met 420 | 18 / 18 | converged by the frozen rules |

## B. Qualification (Q1–Q6) per cutoff and stage

| Cutoff | Stage | Members | Qualified | Failed gates (count) | External controls (qualified? failed gates) |
|---|---:|---:|---:|---:|---:|
| C19 | broad | 972 | 970 | Q4 1, Q3 1 | — |
| C19 | refine | 512 | 512 | — | — |
| C21 | broad | 972 | 952 | Q3 19, Q5 1 | — |
| C21 | refine | 492 | 489 | Q3 3 | — |
| C23 | broad | 972 | 891 | Q3 81 | — |
| C23 | refine | 501 | 473 | Q3 28 | — |
| C24 | broad | 972 | 961 | Q3 11 | — |
| C24 | refine | 504 | 499 | Q3 5 | — |

## C. Primaries (NL0 original rule) and roles per cutoff

| Cutoff | Population | Members / qualified | Primary | Centre net | Centre DD | Lots | Sel. robust / p90 DD | Conf. p10 / p90 DD | RA1 (report-only) agrees |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | S | 1,484 / 1,482 | `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` | $156,339 | $16,988 | 12 | $46,104 / $18,268 | $33,418 / $17,668 | no (`C19/S/refine/S.C19F1.h0.s0/R106#5 profit order`) |
| C19 | S-P | 1,191 / 1,189 | `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` | $156,339 | $16,988 | 12 | $46,104 / $18,268 | $33,418 / $17,668 | yes |
| C19 | S-U | 293 / 293 | `C19/S/refine/S.C19F1.h0.s0/R104#1 profit` | $156,288 | $14,232 | 13 | $52,885 / $22,143 | $38,577 / $21,784 | no (`C19/S/refine/S.C19F1.h0.s0/R106#5 profit order`) |
| C21 | S | 1,464 / 1,441 | `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` | $233,066 | $30,555 | 8 | $173,347 / $28,435 | $153,449 / $28,625 | no (`C21/S/broad/S.C21F1.h1.s1/R107#2 balanced`) |
| C21 | S-P | 1,226 / 1,209 | `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` | $233,066 | $30,555 | 8 | $173,347 / $28,435 | $153,449 / $28,625 | no (`C21/S/broad/S.C21F1.h1.s1/R107#2 balanced`) |
| C21 | S-U | 238 / 232 | `C21/S/refine/S.C21F1.h0.s0/R101#1 profit` | $228,275 | $25,802 | 24 | $144,711 / $33,311 | $113,421 / $33,514 | no (`C21/S/broad/S.C21F1.h0.s0/R101#3 balanced`) |
| C23 | S | 1,473 / 1,364 | `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | $271,256 | $29,722 | 9 | $125,695 / $34,792 | $97,914 / $34,809 | no (`C23/S/refine/S.C23F1.h1.s1/R101#5 profit order`) |
| C23 | S-P | 1,221 / 1,127 | `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | $271,256 | $29,722 | 9 | $125,695 / $34,792 | $97,914 / $34,809 | no (`C23/S/refine/S.C23F1.h1.s1/R101#5 profit order`) |
| C23 | S-U | 252 / 237 | `C23/S/refine/S.C23F2.h0.s0/R104#1 profit` | $253,767 | $30,503 | 12 | $231,587 / $34,852 | $226,481 / $34,668 | no (`C23/S/refine/S.C23F3.h0.s0/R105#6 profit order`) |
| C24 | S | 1,476 / 1,460 | `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $290,956 | $32,761 | 10 | $153,899 / $32,869 | $128,385 / $32,414 | no (`C24/S/refine/S.C24F2.h0.s1/R102#1 profit`) |
| C24 | S-P | 1,183 / 1,169 | `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $290,956 | $32,761 | 10 | $153,899 / $32,869 | $128,385 / $32,414 | no (`C24/S/refine/S.C24F2.h0.s1/R102#1 profit`) |
| C24 | S-U | 293 / 291 | `C24/S/refine/S.C24F1.h0.s0/R103#1 profit` | $278,039 | $30,294 | 9 | $125,155 / $31,929 | $88,148 / $31,907 | no (`C24/S/refine/S.C24F2.h0.s0/R101#4 Growth entry alternative`) |

Roles of the arm’s population (actual-profit = the primary):

| Cutoff | robust-profit | balanced | lower-drawdown |
|---|---:|---:|---:|
| C19 | `C19/S/refine/S.C19F2.h0.s0/R104#2 robust` | `C19/S/broad/S.C19F3.h0.s1/R114#2 robust` | `C19/S/broad/S.C19F1.h0.s0/R107#3 balanced` |
| C21 | `C21/S/refine/S.C21F3.h0.s1/R101#1 profit` | `C21/S/refine/S.C21F3.h0.s1/R108#2 robust` | `C21/S/refine/S.C21F3.h0.s0/R104#3 balanced` |
| C23 | `C23/S/refine/S.C23F2.h0.s0/R104#2 robust` | `C23/S/refine/S.C23F3.h0.s0/R103#3 balanced` | `C23/S/broad/S.C23F3.h0.s0/R101#3 Growth entry alternative` |
| C24 | `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` |

- C19: frozen D1 finalists `C19F1` = `C19/D/refine/D.D1/R104#1 profit`, `C19F2` = `C19/D/refine/D.B0/R104#2 robust`, `C19F3` = `C19/D/refine/D.A0/R103#3 balanced`
- C21: frozen D1 finalists `C21F1` = `C21/D/refine/D.C1/R108#1 profit`, `C21F2` = `C21/D/refine/D.C1/R103#2 robust`, `C21F3` = `C21/D/refine/D.C1/R101#4 profit order`
- C23: frozen D1 finalists `C23F1` = `C23/D/refine/D.B1/R102#1 profit`, `C23F2` = `C23/D/refine/D.C0/R103#2 robust`, `C23F3` = `C23/D/refine/D.B1/R106#2 robust`
- C24: frozen D1 finalists `C24F1` = `C24/D/refine/D.D1/R108#1 profit`, `C24F2` = `C24/D/refine/D.D1/R105#2 robust`, `C24F3` = `C24/D/refine/D.B0/R107#2 robust`

## D. Chronological evidence (retrospective, previously examined broader-market history)

| Fold | Subject | Roles | Net at the cutoff | Next-slice P&L | Next-slice reset DD | Whole-run DD | Next-slice lots | Worst next-slice lot MAE | Training nbhd breaching on the slice (training breach share) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` | primary S/original; primary S-P/original; role S/actual-profit; role S-P/actual-profit | $156,339 | $39,674 | $33,514 | $33,514 | 13 (4 losing) | −$12,596 | 84 / 256 (training 0.0 %) |
| C19 | `C19/S/refine/S.C19F1.h0.s0/R104#1 profit` | primary S-U/original; role S-U/actual-profit | $156,288 | $38,175 | $29,207 | $29,207 | 11 (3 losing) | −$12,596 | 57 / 256 (training 0.0 %) |
| C19 | `C19/S/refine/S.C19F2.h0.s0/R104#2 robust` | role S/robust-profit; role S-U/robust-profit | $136,151 | $90,089 | $38,583 | $38,583 | 7 (4 losing) | −$3,708 | 256 / 256 (training 0.0 %) |
| C19 | `C19/S/broad/S.C19F3.h0.s1/R114#2 robust` | role S/balanced; role S-P/balanced | $117,476 | −$2,918 | $36,080 | $36,080 | 21 (14 losing) | −$6,651 | 56 / 256 (training 0.0 %) |
| C19 | `C19/S/broad/S.C19F1.h0.s0/R107#3 balanced` | role S/lower-drawdown; role S-U/lower-drawdown | $50,951 | $19,779 | $30,032 | $30,032 | 6 (2 losing) | −$12,596 | 49 / 256 (training 0.0 %) |
| C19 | `C19/S/refine/S.C19F2.h1.s1/R105#2 robust` | role S-P/robust-profit | $131,346 | $90,089 | $38,583 | $38,583 | 7 (4 losing) | −$3,708 | 256 / 256 (training 0.0 %) |
| C19 | `C19/S/broad/S.C19F1.h0.s1/R109#3 balanced` | role S-P/lower-drawdown | $130,230 | $26,073 | $19,008 | $19,008 | 2 (0 losing) | −$2,553 | 28 / 256 (training 0.0 %) |
| C19 | `C19/S/broad/S.C19F3.h0.s0/R107#2 robust` | role S-U/balanced | $117,476 | $37,373 | $21,887 | $21,887 | 14 (5 losing) | −$7,361 | 48 / 256 (training 0.0 %) |
| C21 | `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` | primary S/original; primary S-P/original; role S/actual-profit; role S-P/actual-profit | $233,066 | −$52,205 | $82,729 | $91,836 | 9 (3 losing) | −$15,799 | 256 / 256 (training 2.7 %) |
| C21 | `C21/S/refine/S.C21F1.h0.s0/R101#1 profit` | primary S-U/original; role S-U/actual-profit | $228,275 | −$21,935 | $62,343 | $71,552 | 1 (0 losing) | −$39,240 | 251 / 256 (training 7.8 %) |
| C21 | `C21/S/refine/S.C21F3.h0.s1/R101#1 profit` | role S/robust-profit; role S-P/robust-profit | $226,442 | −$41,893 | $72,411 | $81,467 | 9 (3 losing) | −$15,799 | 256 / 256 (training 2.3 %) |
| C21 | `C21/S/refine/S.C21F3.h0.s1/R108#2 robust` | role S/balanced; role S-P/balanced | $194,590 | −$37,337 | $71,897 | $80,697 | 7 (3 losing) | −$15,799 | 256 / 256 (training 1.6 %) |
| C21 | `C21/S/refine/S.C21F3.h0.s0/R104#3 balanced` | role S/lower-drawdown; role S-U/balanced; role S-U/lower-drawdown | $159,153 | −$11,767 | $52,939 | $59,097 | 1 (0 losing) | −$37,927 | 256 / 256 (training 0.0 %) |
| C21 | `C21/S/broad/S.C21F3.h0.s1/R114#2 balanced` | role S-P/lower-drawdown | $154,088 | −$21,662 | $50,692 | $56,850 | 5 (2 losing) | −$15,070 | 251 / 256 (training 0.0 %) |
| C21 | `C21/S/refine/S.C21F3.h0.s0/R107#2 robust` | role S-U/robust-profit | $192,869 | −$37,085 | $72,411 | $81,467 | 7 (3 losing) | −$15,799 | 256 / 256 (training 12.5 %) |
| C23 | `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | primary S/original; primary S-P/original; role S/actual-profit; role S-P/actual-profit | $271,256 | $5,003 | $19,431 | $29,722 | 1 (1 losing) | −$1,803 | 0 / 256 (training 5.9 %) |
| C23 | `C23/S/refine/S.C23F2.h0.s0/R104#1 profit` | primary S-U/original; role S-U/actual-profit | $253,767 | −$4,886 | $28,213 | $30,503 | 2 (1 losing) | −$6,544 | 0 / 256 (training 9.4 %) |
| C23 | `C23/S/refine/S.C23F2.h0.s0/R104#2 robust` | role S/robust-profit; role S-U/robust-profit | $247,372 | −$4,749 | $29,853 | $30,465 | 2 (1 losing) | −$7,285 | 0 / 256 (training 9.0 %) |
| C23 | `C23/S/refine/S.C23F3.h0.s0/R103#3 balanced` | role S/balanced; role S-U/balanced | $219,156 | $5,429 | $14,535 | $22,701 | 0 (0 losing) | — | 0 / 256 (training 0.8 %) |
| C23 | `C23/S/broad/S.C23F3.h0.s0/R101#3 Growth entry alternative` | role S/lower-drawdown | $86,040 | $0 | $0 | $20,195 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/S/refine/S.C23F2.h0.s1/R101#3 Growth entry alternative` | role S-P/robust-profit | $239,260 | $580 | $22,569 | $29,754 | 1 (1 losing) | −$6,544 | 0 / 256 (training 10.2 %) |
| C23 | `C23/S/refine/S.C23F3.h0.s1/R102#3 balanced` | role S-P/balanced | $202,297 | −$4,084 | $16,435 | $23,576 | 1 (1 losing) | −$9,606 | 0 / 256 (training 0.8 %) |
| C23 | `C23/S/broad/S.C23F3.h0.s1/R109#3 Growth entry alternative` | role S-P/lower-drawdown | $59,146 | $0 | $0 | $20,195 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/S/refine/S.C23F3.h0.s0/R101#3 balanced` | role S-U/lower-drawdown | $218,627 | −$4,822 | $21,000 | $26,207 | 1 (0 losing) | −$14,069 | 0 / 256 (training 0.0 %) |

Sequential procedures (each fold’s primary over its next slice; 5 bps per switched lot; exact drawdown):

| Procedure | Fold primaries (C19 → C21 → C23) | Sequential net 2020–2024 | Sequential DD | Verdict |
|---|---:|---:|---:|---:|
| S/original | `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` → `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` → `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | −$7,727 | $85,176 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| S-P/original (report-only) | `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` → `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` → `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | −$7,727 | $85,176 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| S-U/original (report-only) | `C19/S/refine/S.C19F1.h0.s0/R104#1 profit` → `C21/S/refine/S.C21F1.h0.s0/R101#1 profit` → `C23/S/refine/S.C23F2.h0.s0/R104#1 profit` | $11,203 | $64,913 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

| Descriptive path | Subjects | Net | DD | Verdict (descriptive only) |
|---|---:|---:|---:|---:|
| S: role robust-profit (descriptive) | `C19/S/refine/S.C19F2.h0.s0/R104#2 robust` → `C21/S/refine/S.C21F3.h0.s1/R101#1 profit` → `C23/S/refine/S.C23F2.h0.s0/R104#2 robust` | $43,247 | $76,687 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| S: role balanced (descriptive) | `C19/S/broad/S.C19F3.h0.s1/R114#2 robust` → `C21/S/refine/S.C21F3.h0.s1/R108#2 robust` → `C23/S/refine/S.C23F3.h0.s0/R103#3 balanced` | −$34,975 | $98,130 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| S: role lower-drawdown (descriptive) | `C19/S/broad/S.C19F1.h0.s0/R107#3 balanced` → `C21/S/refine/S.C21F3.h0.s0/R104#3 balanced` → `C23/S/broad/S.C23F3.h0.s0/R101#3 Growth entry alternative` | $7,913 | $62,166 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

## E. C24 finalists and external controls: development, validation and full history

Development = 2016-01-04 → 2024-12-31 (every choice); validation = 2025-01-02 → 2026-10-30 on FULL, once, after the frozen selection (retrospective, previously examined broader-market history; never tuned on); full = the continuous run to 2026-10-30. Figures are the centre configuration unless labelled as neighbourhood statistics.

| Kind | Label | Roles | Q1–Q6 | Dev net | Gross | Interest | Costs | Dev DD (% of $100k) | Lots W/L | Val. P&L | Val. reset DD | Full net | Full DD | V1 V2 V3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| finalist | `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | primary S | pass | $290,956.18 | $370,858 | $78,771 | $1,131 | $32,760.96 (32.8 %) | 10 7/2 | $5,076.64 | $23,660.94 | $296,032.83 | $32,760.96 | ✓ ✓ ✓ |
| finalist | `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | role S/robust-profit | pass | $263,207.49 | $338,337 | $74,161 | $969 | $31,657.89 (31.7 %) | 8 6/2 | $1,397.64 | $28,209.15 | $264,605.13 | $31,657.89 | ✓ ✓ ✓ |
| finalist | `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | role S/balanced | pass | $234,410.42 | $310,458 | $74,544 | $1,504 | $24,764.20 (24.8 %) | 14 11/2 | $815.17 | $52,097.95 | $235,225.60 | $52,097.95 | ✓ ✗ ✗ |
| finalist | `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | role S/lower-drawdown | pass | $73,027.71 | $89,335 | $15,563 | $744 | $19,991.31 (20.0 %) | 7 5/2 | $35,626.95 | $23,445.39 | $108,654.66 | $23,445.39 | ✓ ✓ ✓ |

### Risk decomposition (development; dollars of the fixed $100,000 allocation)

| Label | Marked minute DD | Principal loss marked / liquidation | Banked-capital DD marked / liquidation | Worst lot MAE | Worst realized lot | Occupancy | Open-lot share | Top episode share | D1 / Growth booked |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $32,761 | $7,007 / $7,053 | $7,007 / $7,053 | −$7,007 | −$430 | 80.0 % | 1.3 % | 31.6 % | $165,257 / $125,699 |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | $31,658 | $8,571 / $8,618 | $8,571 / $8,618 | −$8,571 | −$1,663 | 75.4 % | 0.0 % | 33.6 % | $148,042 / $115,166 |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | $24,764 | $6,948 / $6,995 | $6,948 / $6,995 | −$6,948 | −$1,177 | 76.0 % | -0.1 % | 21.8 % | $114,905 / $119,505 |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | $19,991 | $5,465 / $5,513 | $5,465 / $5,513 | −$5,465 | −$1,177 | 28.5 % | 0.0 % | 70.7 % | $21,258 / $51,769 |

### Neighbourhood distributions (development; confirmation family 3 × 128 unless labelled) and stresses

| Label | Conf. median / p10 / robust | Conf. p90 / p95 DD | Worst-10 % mean / worst DD | Breach share (Wilson 95 %) | Sel. robust / p90 DD | 10 bps net / DD | 20 bps net / DD | 14 % interest | +25 bps slippage | Next-open stops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $179,388 / $128,385 / $153,887 | $32,414 / $33,421 | $34,092 / $40,032 | 2.1 % (1.1 %–4.1 %) | $153,899 / $32,869 | $289,725 / $32,756 | $287,171 / $32,747 | $269,629 | $289,113 / $32,817 | $290,802 / $32,761 |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | $247,105 / $223,400 / $235,252 | $33,291 / $34,043 | $34,244 / $36,538 | 2.1 % (1.1 %–4.1 %) | $235,231 / $33,209 | $262,071 / $31,771 | $259,800 / $31,997 | $242,943 | $261,660 / $32,046 | $263,338 / $31,790 |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | $221,679 / $205,747 / $213,713 | $26,234 / $26,476 | $26,836 / $29,371 | 0.0 % (0.0 %–1.0 %) | $213,941 / $26,212 | $232,753 / $24,880 | $229,443 / $25,112 | $214,080 | $232,396 / $25,153 | $234,553 / $24,469 |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | $90,420 / $68,877 / $79,648 | $21,797 / $24,194 | $25,651 / $32,215 | 0.0 % (0.0 %–1.0 %) | $79,564 / $21,671 | $72,240 / $20,041 | $70,665 / $20,139 | $68,783 | $71,660 / $20,287 | $72,770 / $19,991 |

### Causal removals (development centre; the other book switched off)

| Label | Without D1: net / DD | Without Growth: net / DD | Participation (funded principal-days share) |
|---|---:|---:|---:|
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $138,103 / $36,317 | $165,257 / $28,924 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | $145,458 / $30,632 | $148,042 / $31,658 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | $164,675 / $22,257 | $114,905 / $24,764 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | $81,780 / $19,991 | $114,905 / $24,764 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |

### Annual results (development centre; validation years from the FULL run)

| Label | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $19,056 | $35,925 | $29,660 | $29,138 | $71,521 | $46,887 | −$5,820 | $54,942 | $9,646 | −$260 | $5,336 |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | $10,894 | $32,642 | $26,928 | $32,425 | $69,476 | $46,691 | −$17,091 | $56,596 | $4,646 | $1,035 | $363 |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | $6,120 | $30,756 | $13,882 | $23,342 | $71,323 | $45,708 | −$1,219 | $39,088 | $5,410 | $2,630 | −$1,815 |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | $0 | $0 | $0 | $0 | $44,164 | $14,070 | $4,202 | $10,591 | $0 | $0 | $35,627 |

### Parameter vectors

- `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` — cell `S.C24F1.h2.s0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 1, trailingStopPercentage 115, maximumHoldDays 10, tickWindowSize 196, intradayLossBuffer 3, pullback 84, continuationWindow 74; controls {"d":148,"hx":34,"g":79,"k":1,"r":830,"c":183}; D1 arming from the first day: true
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 16, breakoutSlopeComparisonSessions 23, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod price_change, trendChangeLookbackSessions 91, trendChangeMinimumReturnPercent 1.2, drawdownRecoveryGateEnabled false, trailingStopPercent 12.8, maximumHoldEnabled true, maximumHoldDays 6, intradayLossBufferEnabled true, intradayLossBufferPercent 2.6, initialStopEnabled false, retentionEnabled true, retentionSellPercent 11, retentionSmaSessions 21, retentionClosesBelow 1, continuationEnabled true, continuationMethod breakout, continuationWindowSessions 105, breakoutBufferPercent 2.5, breakoutFormationBars 10
- `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` — cell `S.C24F2.h0.s1`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 6, trailingStopPercentage 122, maximumHoldDays 10, tickWindowSize 199, intradayLossBuffer 8, pullback 82, continuationWindow 56; controls {"d":141,"hx":58,"g":59,"k":1,"r":700,"c":56}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 11, breakoutSlopeComparisonSessions 33, breakoutPriorHighSessions 48, trendFilterEnabled true, trendMethod price_change, trendChangeLookbackSessions 105, trendChangeMinimumReturnPercent -3, drawdownRecoveryGateEnabled true, dipLookbackSessions 33, dipThresholdPercent 13.9, recoveryRetracementPercent 47.7, recoveryConfirmationSessions 5, trailingStopPercent 13.2, maximumHoldEnabled false, initialStopEnabled true, initialStopAtrSessions 33, initialStopAtrMultiple 4.6, retentionEnabled true, retentionSellPercent 10, retentionSmaSessions 10, retentionClosesBelow 1, continuationEnabled true, continuationMethod classic_d1, continuationWindowSessions 84, classicPullbackPercent 11.5, classicReboundPercent 2.52
- `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` — cell `S.C24F3.h0.s0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 3, trailingStopPercentage 105, maximumHoldDays 15, tickWindowSize 162, intradayLossBuffer 41, pullback 102, continuationWindow 68; controls {"d":113}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 113, breakoutSlopeComparisonSessions 20, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 46, trendSlopeMinimumPercent 1.8, drawdownRecoveryGateEnabled false, trailingStopPercent 10.4, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 10, retentionSmaSessions 10, retentionClosesBelow 1, continuationEnabled true, continuationMethod breakout, continuationWindowSessions 169, breakoutBufferPercent 3.8, breakoutFormationBars 6
- `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` — cell `S.C24F3.h0.s0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 3, trailingStopPercentage 105, maximumHoldDays 15, tickWindowSize 162, intradayLossBuffer 41, pullback 102, continuationWindow 68; controls {"d":113}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod rise_from_recent_low, advanceFromRecentLowPercent 18, recentLowLookbackBars 210, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 90, trendSlopeMinimumPercent 7, eligibilityEnabled false, drawdownRecoveryGateEnabled false, trailingStopPercent 11, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 80, retentionSmaSessions 150, retentionClosesBelow 4, continuationEnabled true, continuationMethod classic_d1, continuationWindowSessions 190, classicPullbackPercent 14.5, classicReboundPercent 0.6

## F. Lot-level diagnostics (CPU reference replays on FULL with the 2024-12-31 boundary; report-only)

Basis: each subject’s continuous run 2016-01-04 → 2026-10-30 on FULL with the 2024-12-31 boundary, the canonical CPU engine in detail mode (gate E4: CPU = GPU on every record field); giveback = the lot’s best mark − its final net; worst = the lot’s lowest mark (realized fills + remainder, after costs and interest); refusals with their occupant; margin rows are ILLUSTRATIVE (the lot fully financed; maintenance m of market value; no broker’s house rules).

| Subject | Roles | Net 2016–2026 | Lots | Win rate | Median / max days | Occupancy (sessions) | Total / max giveback | Worst marked lot | Refused decisions by occupant | Illustrative cash at the worst mark (25 / 30 / 50 % maintenance) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` | C19 primary S | $192,818.64 | 48 | 56.3 % | 23 / 588 | 60.7 % (1,653 / 2,723) | $304,346 / $19,617 | −$25,602 | Growth refused (slot occupied) ← occupant D1: 25; D1 refused (slot occupied) ← occupant Growth: 10 | $44,201 / $47,921 / $62,801 |
| `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` | C21 primary S | $182,881.41 | 30 | 65.5 % | 49 / 885 | 84.8 % (2,310 / 2,723) | $341,025 / $38,929 | −$17,179 | D1 refused (slot occupied) ← occupant Growth: 20; Growth refused (slot occupied) ← occupant D1: 5 | $37,885 / $42,026 / $58,590 |
| `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | C23 primary S | $259,063.27 | 14 | 50.0 % | 58.5 / 853 | 66.3 % (1,806 / 2,723) | $174,079 / $23,559 | −$8,399 | D1 refused (slot occupied) ← occupant Growth: 2; Growth refused (slot occupied) ← occupant D1: 1 | $31,300 / $35,880 / $54,200 |
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | C24 primary S | $296,032.83 | 14 | 61.5 % | 173.5 / 859 | 75.0 % (2,043 / 2,723) | $192,439 / $23,435 | −$7,325 | Growth refused (slot occupied) ← occupant D1: 19 | $30,493 / $35,127 / $53,662 |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | C24 role S/robust-profit | $264,605.13 | 12 | 72.7 % | 180.5 / 840 | 72.5 % (1,973 / 2,723) | $179,752 / $23,086 | −$9,618 | Growth refused (slot occupied) ← occupant D1: 4 | $32,214 / $36,733 / $54,809 |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | C24 role S/balanced | $235,225.60 | 15 | 85.7 % | 165 / 566 | 78.2 % (2,130 / 2,723) | $199,040 / $19,641 | −$40,539 | Growth refused (slot occupied) ← occupant D1: 2; D1 refused (slot occupied) ← occupant Growth: 5 | $55,404 / $58,377 / $70,270 |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | C24 role S/lower-drawdown | $108,654.66 | 12 | 54.5 % | 37 / 679 | 29.6 % (807 / 2,723) | $117,943 / $13,711 | −$10,359 | D1 refused (slot occupied) ← occupant Growth: 2; Growth refused (slot occupied) ← occupant D1: 1 | $32,769 / $37,251 / $55,180 |

Worst closed trades of each subject (net after costs and interest):

- `C19/S/refine/S.C19F1.h1.s0/R108#1 profit`: Growth·MSFT 2026-06-01 → 2026-07-01 (maximum hold, 30 d) −$19,568.22; Growth·MSFT 2022-08-15 → 2022-09-14 (maximum hold, 30 d) −$13,914.50; Growth·MSFT 2024-07-08 → 2024-08-07 (maximum hold, 30 d) −$13,530.90; Growth·MSFT 2021-12-08 → 2022-01-07 (maximum hold, 30 d) −$7,231.80; Growth·MSFT 2023-08-24 → 2023-09-25 (maximum hold, 32 d) −$5,719.43
  - largest giveback: Growth·MSFT 2026-06-01 → 2026-07-01 best mark $48.93, final −$19,568.22 (giveback $19,617.16)
- `C21/S/refine/S.C21F3.h2.s0/R104#1 profit`: D1·MSFT 2025-08-08 → 2026-01-14 (protective stop, 159 d) −$17,179.44; D1·MSFT 2024-12-27 → 2025-03-31 (protective stop gap, 94 d) −$16,203.71; D1·MSFT 2022-06-03 → 2022-09-22 (protective stop gap, 111 d) −$15,798.96; D1·MSFT 2024-07-11 → 2024-08-05 (protective stop gap, 25 d) −$15,394.26; D1·MSFT 2022-02-11 → 2022-05-11 (protective stop, 89 d) −$15,069.85
  - largest giveback: Growth·MSFT 2020-03-18 → 2022-01-24 best mark $126,188.59, final $87,259.47 (giveback $38,929.12)
  - open at 2026-10-30: D1·MSFT from 2026-10-30 marked $571.50
- `C23/S/refine/S.C23F1.h2.s0/R101#1 profit`: D1·MSFT 2026-01-23 → 2026-02-03 (maximum hold, 11 d) −$8,399.39; Growth·MSFT 2025-01-23 → 2025-02-07 (maximum hold, 15 d) −$6,382.50; D1·MSFT 2025-03-05 → 2025-03-17 (maximum hold, 12 d) −$2,444.46; D1·MSFT 2022-01-24 → 2022-02-22 (maximum hold, 29 d) −$1,125.82; D1·MSFT 2020-02-28 → 2020-03-10 (maximum hold, 11 d) −$697.73
  - largest giveback: D1·MSFT 2018-12-26 → 2020-02-24 best mark $82,844.80, final $59,285.75 (giveback $23,559.05)
- `C24/S/refine/S.C24F1.h2.s0/R105#1 profit`: Growth·MSFT 2026-06-02 → 2026-06-08 (maximum hold, 6 d) −$7,167.31; D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$679.25; D1·MSFT 2022-01-21 → 2022-02-11 (buffered intraday loss, 21 d) −$429.55; D1·MSFT 2024-08-05 → 2025-02-03 (buffered intraday loss, 182 d) −$368.14; Growth·MSFT 2019-02-25 → 2019-03-06 (maximum hold, 9 d) −$138.57
  - largest giveback: Growth·MSFT 2016-06-24 → 2018-10-31 best mark $108,075.90, final $84,641.38 (giveback $23,434.52)
  - open at 2026-10-30: Growth·MSFT from 2026-07-31 marked $13,182.86
- `C24/S/refine/S.C24F2.h0.s1/R107#2 robust`: D1·MSFT 2026-06-11 → 2026-06-22 (maximum hold, 11 d) −$3,407.10; D1·MSFT 2022-09-19 → 2022-09-29 (maximum hold, 10 d) −$1,663.31; D1·MSFT 2022-01-24 → 2022-04-07 (maximum hold, 73 d) −$209.18; Growth·MSFT 2025-05-13 → 2025-11-21 (trend exit, 192 d) $1,034.72; D1·MSFT 2026-02-23 → 2026-06-08 (trailing stop, 105 d) $1,833.62
  - largest giveback: D1·MSFT 2020-09-18 → 2022-01-10 best mark $64,006.61, final $40,920.17 (giveback $23,086.43)
  - open at 2026-10-30: Growth·MSFT from 2026-08-07 marked $1,936.41
- `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced`: D1·MSFT 2022-09-20 → 2022-10-07 (maximum hold, 17 d) −$1,177.37; D1·MSFT 2022-01-24 → 2022-02-18 (maximum hold, 25 d) −$122.63; D1·MSFT 2022-10-13 → 2022-11-02 (trailing stop, 20 d) $1,325.52; D1·MSFT 2022-06-13 → 2022-08-30 (trailing stop, 78 d) $4,832.66; D1·MSFT 2022-11-03 → 2022-12-22 (trailing stop, 49 d) $5,809.34
  - largest giveback: D1·MSFT 2020-10-30 → 2022-01-06 best mark $62,258.91, final $42,617.81 (giveback $19,641.10)
  - open at 2026-10-30: Growth·MSFT from 2025-10-23 marked −$11,358.51
- `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative`: D1·MSFT 2026-06-11 → 2026-06-26 (maximum hold, 15 d) −$8,620.53; D1·MSFT 2026-03-20 → 2026-04-06 (maximum hold, 17 d) −$3,307.56; D1·MSFT 2022-09-20 → 2022-10-07 (maximum hold, 17 d) −$1,177.37; D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$854.04; D1·MSFT 2022-01-24 → 2022-02-18 (maximum hold, 25 d) −$122.63
  - largest giveback: D1·MSFT 2023-01-06 → 2023-03-01 best mark $24,302.23, final $10,590.93 (giveback $13,711.30)
  - open at 2026-10-30: D1·MSFT from 2026-06-29 marked $37,865.17

## G. D1 maximum-hold-window tail stress (standard §5.9; daily resolution; report-only)

Basis: loss of a $100,000 lot bought at each daily close and marked at the daily lows of the next H calendar days (H = the book’s maximum hold; family C: a declared 60-day bound; D: the extended bound); for a book with a protective stop, the lot exits at the stop or — gapped through — at the open, and the worst excess of the gap fill below the stop is reported; no interest or costs; DAILY resolution (labelled). Reference: pre-2016 MSFT daily (Yahoo Finance, 1986-03-13 → 2015-12-31, split-adjusted closes, not dividend-adjusted; disjoint from every door; it includes the 1987 crash, 2000–2002 and 2008) and, labelled in-sample stress, 2016-01-04 → 2024-12-31 (D24).

| Subject | D1 structure | Hold window (days) | Protective stop | Pre-2016 worst (date) | Pre-2016 p5 | Pre-2016 share beyond $35k | Worst gap through the stop | 2016–2024 worst (date) | 2016–2024 share beyond $35k |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` | D1 | 59 (adaptive hold: the extended bound) | 13.9 % | −$19,821 (2000-04-11) | −$13,900 | 0.0 % | 5.9 % below the stop (2000-04-24) | −$16,759 (2024-07-05) | 0.0 % |
| `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` | C1 | 60 (hold disabled: a declared 60-calendar-day bound) | 12.3 % | −$16,777 (2001-09-10) | −$12,300 | 0.0 % | 4.5 % below the stop (2001-09-21) | −$15,533 (2024-07-03) | 0.0 % |
| `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | B1 | 11 (calendar maximum hold) | 12.1 % | −$16,524 (2000-04-18) | −$10,914 | 0.0 % | 4.4 % below the stop (2000-04-24) | −$14,654 (2020-02-21) | 0.0 % |
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | D1 | 34 (adaptive hold: the extended bound) | 14.8 % | −$19,821 (2000-04-11) | −$14,800 | 0.0 % | 5.0 % below the stop (2000-04-24) | −$17,766 (2020-02-14) | 0.0 % |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | D1 | 58 (adaptive hold: the extended bound) | 14.1 % | −$19,821 (2000-04-11) | −$14,100 | 0.0 % | 5.7 % below the stop (2000-04-24) | −$17,113 (2020-02-07) | 0.0 % |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | B0 | 15 (calendar maximum hold) | 11.3 % | −$16,524 (2000-04-18) | −$11,300 | 0.0 % | 5.2 % below the stop (2000-04-24) | −$12,749 (2020-03-02) | 0.0 % |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | B0 | 15 (calendar maximum hold) | 11.3 % | −$16,524 (2000-04-18) | −$11,300 | 0.0 % | 5.2 % below the stop (2000-04-24) | −$12,749 (2020-03-02) | 0.0 % |

## H. Small (0.5×) and wide (1.5×) neighbourhood families of the finalists (D24; non-official GPU; report-only)

| Finalist | Family | Draws | Median / p10 net | p90 / p95 / worst DD | Worst-10 % mean DD | Breaches (share; Wilson 95 %) |
|---|---:|---:|---:|---:|---:|---:|
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | small | 128 | $210,612 / $127,204 | $32,837 / $32,889 / $34,336 | $33,223 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | wide | 128 | $173,450 / $111,778 | $34,703 / $36,779 / $45,555 | $38,019 | 11 (8.6 %; 4.9 %–14.7 %) |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | small | 128 | $260,792 / $251,161 | $32,317 / $33,487 / $34,257 | $33,264 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/S/refine/S.C24F2.h0.s1/R107#2 robust` | wide | 128 | $213,274 / $177,302 | $34,879 / $36,686 / $39,833 | $37,010 | 12 (9.4 %; 5.4 %–15.7 %) |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | small | 128 | $230,760 / $222,227 | $25,111 / $25,287 / $25,637 | $25,300 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/S/refine/S.C24F3.h0.s0/R101#3 balanced` | wide | 128 | $202,406 / $173,455 | $29,764 / $48,497 / $60,052 | $45,796 | 7 (5.5 %; 2.7 %–10.9 %) |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | small | 128 | $74,534 / $68,875 | $20,672 / $20,741 / $21,074 | $20,807 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/S/broad/S.C24F3.h0.s0/R103#3 Growth entry alternative` | wide | 128 | $87,945 / $57,697 | $28,965 / $30,207 / $32,184 | $30,601 | 0 (0.0 %; 0.0 %–2.9 %) |

## I. Standard §5.9 exposure of the fold primaries (training evidence, then the next slice; labelled)

| Cutoff | Primary | Training net | Open-lot share | Largest open lot at the cutoff | Its outcome on the next slice | Training lot MAE median / p90 / worst | Next-slice MAE median / worst |
|---|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/S/refine/S.C19F1.h1.s0/R108#1 profit` | $156,339 | 10.0 % | D1·MSFT from 2019-08-05: unrealized $15,700 (market value 1.202× the lot's principal) | trailing stop gap 2020-02-24: lot net $15,700 at the cutoff (partial exits included) → final $21,651; change on the slice $5,951 | −$1,325 / −$2,717 / −$2,903 | −$4,203 / −$12,596 |
| C21 | `C21/S/refine/S.C21F3.h2.s0/R104#1 profit` | $233,066 | 47.8 % | Growth·MSFT from 2020-03-18: unrealized $111,352 (market value 2.179× the lot's principal) | trend exit 2022-01-24: lot net $116,579 at the cutoff (partial exits included) → final $87,259; change on the slice −$29,319 | −$3,614 / −$7,439 / −$13,634 | −$10,062 / −$15,799 |
| C23 | `C23/S/refine/S.C23F1.h2.s0/R101#1 profit` | $271,256 | 5.4 % | D1·MSFT from 2023-10-02: unrealized $14,573 (market value 1.172× the lot's principal) | trailing stop 2024-07-31: lot net $14,573 at the cutoff (partial exits included) → final $20,025; change on the slice $5,452 | −$2,995 / −$5,335 / −$5,465 | −$1,803 / −$1,803 |
| C24 | `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | $290,956 | 1.3 % | D1·MSFT from 2024-08-05: unrealized $3,860 (market value 1.083× the lot's principal) | buffered intraday loss 2025-02-03: lot net $3,860 at the cutoff (partial exits included) → final −$368; change on the slice −$4,228 | −$554 / −$4,006 / −$7,007 | −$1,112 / −$7,325 |

