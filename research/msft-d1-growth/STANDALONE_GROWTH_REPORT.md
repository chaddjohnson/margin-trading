# Standalone Growth·MSFT (arm G)

**Verdict: development-qualified at C24, chronologically UNSUPPORTED (sequential net +$2,542, DD $74,057), the C24 primary
LOSES in the validation (V1 fails: −$8,971) and its evidence is INSUFFICIENT (ES1: 7 lots).** Not a candidate. Research
only; nothing adopted.

## What the arm is

Growth·MSFT alone in the one $100,000 slot, with the D1 book disabled. The search covered 6 protected Growth cells
(`h0`–`h2` × `s0`/`s1`, including the unrestricted `G.h0.s0`) with 24 base replicates per cell. Decision A5 doubled
Growth's base replicates because P8-GDX measured its largest cross-seed spread in arm G. The report-only G-P (protected)
and G-U (unrestricted) sub-populations sit beside it, together with New L0's and N/original's VGT Growth books as external
controls.

## Findings

1. **Chronology.**
   - C19 `G.h1.s1/R104#1` → 2020–2021: −$2,995, **DD $47,430 (breach)**. This is mostly giveback: the equity rose from
     $146,413 at the boundary to $173,361 by 2020-02-10, then fell to $127,506 by 2020-03-12. The open lot still closed
     +$33,100.
   - C21 `G.h0.s0/R105#1` → 2022–2023: −$1,688, **DD $44,378 (breach)**. Its Growth lot opened 2022-02-25 and reached
     −$35,231 marked at its worst.
   - C23 `G.h2.s1/R103#1` → 2024: +$7,374, DD $16,568.
   - Chained: **+$2,542 / $74,057 → unsupported**. The report-only G-P chains −$22,355 / $68,882 and G-U −$8,096 / $84,968.
2. **C24 primary `C24/G/refine/G.h0.s1/R103#1 profit`** (`4252f10133d916fa`; also the G-P primary):
   - Development: $208,006, DD $26,480. Confirmation robust $151,264, p90 DD $29,809, breach share 0.8 %.
   - All 7 lots won. One lot, 2020-03-16 → 2020-09-08, made +$42,521 after a giveback of $18,545.
   - (d) fails ES1 (7 < 10 lots); ES2 (6 episodes, 4 entry years) and ES3 (24.2 %) pass.
3. **Validation (FULL, once): −$8,971, reset DD $21,227** (2025 −$14,843, 2026 +$5,872). Two initial-stop exits made the
   losses: 2025-01-23 → 02-25 at −$10,841 and 2025-09-16 → 11-20 at −$9,479. The validation neighbourhood agrees (median
   −$9,206, p10 −$14,811, no breach).
4. **The unrestricted sub-population's primary** `G.h0.s0/R107#1` (G-U, report-only) gains +$15,587 with a reset DD of
   $20,530 in the validation. Its fold path (−$8,096 / $84,968) is no better.
5. **The other G roles breach the ceiling in the validation**: G/robust-profit (−$7,804 / $51,934), G/balanced
   (−$796 / $54,061) and G/lower-drawdown (+$2,156 / $53,767). They are descriptive, but they show how fragile the
   2025–2026 Growth result is.
6. **The controls** (fixed VGT Growth books; descriptive) **fail Q4 on MSFT development**: their confirmation p10 nets
   are −$5,512 and −$6,553. They gain +$11,755 and +$11,827 in the validation at DDs of about $6,300.

Sections A–I below carry every figure.

---

_Sections A–I below are generated from the sealed records by `tools/msft-d1-growth/arm-reports.ts` (report-only; no evaluation)._

## A. Search effort, coverage and convergence per cutoff

| Cutoff | Lanes (broad / refine) | Replicates | Rounds (✓ fired) | Requested | Fresh | GPU wall (s) | Islands per lane (count) | Stop reasons | Cells with a feasible fit | Label |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | 144 / 48 | 24 | 1✗ | 3,896,510 | 3,716,103 | 1,738.4 | 2: 57, 3: 59, 4: 67, 5: 9 | triggers not met 192 | 6 / 6 | converged by the frozen rules |
| C21 | 144 / 48 | 24 | 1✗ | 3,948,649 | 3,763,829 | 2,330.3 | 2: 40, 3: 55, 4: 77, 5: 17, 6: 3 | triggers not met 192 | 6 / 6 | converged by the frozen rules |
| C23 | 144 / 48 | 24 | 1✗ | 4,008,307 | 3,809,642 | 2,945.5 | 2: 38, 3: 66, 4: 64, 5: 20, 6: 4 | triggers not met 192 | 6 / 6 | converged by the frozen rules |
| C24 | 144 / 48 | 24 | 1✗ | 3,882,793 | 3,699,922 | 3,180.1 | 2: 38, 3: 60, 4: 73, 5: 20, 6: 1 | triggers not met 192 | 6 / 6 | converged by the frozen rules |

## B. Qualification (Q1–Q6) per cutoff and stage

| Cutoff | Stage | Members | Qualified | Failed gates (count) | External controls (qualified? failed gates) |
|---|---:|---:|---:|---:|---:|
| C19 | broad | 432 | 415 | Q4 16, Q5 2 | New L0: no (Q4); N/original: no (Q4) |
| C19 | refine | 253 | 248 | Q4 5 | — |
| C21 | broad | 432 | 397 | Q4 29, Q3 6 | New L0: no (Q4); N/original: no (Q4) |
| C21 | refine | 217 | 193 | Q4 16, Q3 8 | — |
| C23 | broad | 432 | 374 | Q4 52, Q3 5, Q5 3 | New L0: no (Q4); N/original: no (Q4) |
| C23 | refine | 245 | 204 | Q4 37, Q3 4 | — |
| C24 | broad | 432 | 363 | Q4 59, Q3 10, Q5 1 | New L0: no (Q4); N/original: no (Q4) |
| C24 | refine | 264 | 216 | Q3 5, Q4 43 | — |

## C. Primaries (NL0 original rule) and roles per cutoff

| Cutoff | Population | Members / qualified | Primary | Centre net | Centre DD | Lots | Sel. robust / p90 DD | Conf. p10 / p90 DD | RA1 (report-only) agrees |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | G | 685 / 663 | `C19/G/refine/G.h1.s1/R104#1 profit` | $146,413 | $23,373 | 4 | $105,621 / $29,651 | $90,000 / $29,651 | no (`C19/G/broad/G.h1.s1/R104#3 Growth entry alternative`) |
| C19 | G-P | 571 / 551 | `C19/G/refine/G.h1.s1/R104#1 profit` | $146,413 | $23,373 | 4 | $105,621 / $29,651 | $90,000 / $29,651 | no (`C19/G/broad/G.h1.s1/R104#3 Growth entry alternative`) |
| C19 | G-U | 114 / 112 | `C19/G/refine/G.h0.s0/R104#1 profit` | $142,353 | $23,914 | 2 | $72,724 / $29,051 | $43,869 / $29,489 | no (`C19/G/refine/G.h0.s0/R103#1 profit`) |
| C21 | G | 649 / 590 | `C21/G/refine/G.h0.s0/R105#1 profit` | $231,083 | $32,629 | 4 | $145,133 / $34,244 | $116,768 / $34,227 | no (`C21/G/refine/G.h2.s1/R101#1 profit`) |
| C21 | G-P | 541 / 495 | `C21/G/refine/G.h0.s1/R108#1 profit` | $230,476 | $28,046 | 8 | $94,787 / $32,324 | $63,947 / $31,555 | no (`C21/G/refine/G.h2.s1/R101#1 profit`) |
| C21 | G-U | 108 / 95 | `C21/G/refine/G.h0.s0/R105#1 profit` | $231,083 | $32,629 | 4 | $145,133 / $34,244 | $116,768 / $34,227 | no (`C21/G/broad/G.h0.s0/R104#2 Growth entry alternative`) |
| C23 | G | 677 / 578 | `C23/G/refine/G.h2.s1/R103#1 profit` | $216,083 | $30,890 | 12 | $146,984 / $34,449 | $123,132 / $34,516 | no (`C23/G/refine/G.h0.s1/R104#1 profit`) |
| C23 | G-P | 559 / 483 | `C23/G/refine/G.h2.s1/R103#1 profit` | $216,083 | $30,890 | 12 | $146,984 / $34,449 | $123,132 / $34,516 | no (`C23/G/refine/G.h0.s1/R104#1 profit`) |
| C23 | G-U | 118 / 95 | `C23/G/refine/G.h0.s0/R104#1 profit` | $203,117 | $27,967 | 7 | $174,037 / $30,881 | $163,161 / $31,439 | no (`C23/G/refine/G.h0.s0/R103#4 profit order`) |
| C24 | G | 696 / 579 | `C24/G/refine/G.h0.s1/R103#1 profit` | $208,006 | $26,480 | 7 | $150,713 / $30,454 | $135,670 / $29,809 | yes |
| C24 | G-P | 576 / 484 | `C24/G/refine/G.h0.s1/R103#1 profit` | $208,006 | $26,480 | 7 | $150,713 / $30,454 | $135,670 / $29,809 | yes |
| C24 | G-U | 120 / 95 | `C24/G/refine/G.h0.s0/R107#1 profit` | $207,325 | $29,218 | 6 | $101,557 / $34,078 | $74,065 / $34,093 | no (`C24/G/refine/G.h0.s0/R102#2 robust`) |

Roles of the arm’s population (actual-profit = the primary):

| Cutoff | robust-profit | balanced | lower-drawdown |
|---|---:|---:|---:|
| C19 | `C19/G/refine/G.h1.s0/R101#5 profit order` | `C19/G/broad/G.h2.s1/R122#2 robust` | `C19/G/refine/G.h0.s1/R105#6 profit order` |
| C21 | `C21/G/refine/G.h0.s0/R107#2 robust` | `C21/G/broad/G.h2.s1/R115#2 robust` | `C21/G/refine/G.h2.s1/R103#3 balanced` |
| C23 | `C23/G/refine/G.h0.s0/R104#2 robust` | `C23/G/refine/G.h0.s0/R107#3 balanced` | `C23/G/refine/G.h0.s0/R108#6 profit order` |
| C24 | `C24/G/refine/G.h0.s0/R108#1 profit` | `C24/G/refine/G.h0.s0/R102#2 robust` | `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` |

## D. Chronological evidence (retrospective, previously examined broader-market history)

| Fold | Subject | Roles | Net at the cutoff | Next-slice P&L | Next-slice reset DD | Whole-run DD | Next-slice lots | Worst next-slice lot MAE | Training nbhd breaching on the slice (training breach share) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/G/refine/G.h1.s1/R104#1 profit` | primary G/original; primary G-P/original; role G/actual-profit; role G-P/actual-profit | $146,413 | −$2,995 | $47,430 | $47,430 | 2 (1 losing) | −$6,604 | 174 / 256 (training 0.4 %) |
| C19 | `C19/G/refine/G.h0.s0/R104#1 profit` | primary G-U/original; role G-U/actual-profit | $142,353 | −$9,808 | $51,471 | $51,471 | 1 (0 losing) | −$1,401 | 222 / 256 (training 0.0 %) |
| C19 | `C19/G/refine/G.h1.s0/R101#5 profit order` | role G/robust-profit; role G-P/robust-profit | $139,928 | $25,616 | $51,001 | $51,001 | 1 (0 losing) | −$6,207 | 256 / 256 (training 0.0 %) |
| C19 | `C19/G/broad/G.h2.s1/R122#2 robust` | role G/balanced; role G-P/balanced | $127,377 | $32,509 | $44,393 | $44,393 | 1 (0 losing) | −$5,465 | 253 / 256 (training 0.0 %) |
| C19 | `C19/G/refine/G.h0.s1/R105#6 profit order` | role G/lower-drawdown; role G-P/lower-drawdown | $67,601 | $33,534 | $31,321 | $31,321 | 2 (0 losing) | −$7,154 | 5 / 256 (training 0.0 %) |
| C19 | `C19/G/refine/G.h0.s0/R101#2 robust` | role G-U/robust-profit | $136,119 | −$12,362 | $54,168 | $54,168 | 0 (0 losing) | — | 256 / 256 (training 0.0 %) |
| C19 | `C19/G/broad/G.h0.s0/R108#1 profit` | role G-U/balanced | $121,464 | $34,659 | $40,413 | $40,413 | 1 (0 losing) | −$1,614 | 186 / 256 (training 0.0 %) |
| C19 | `C19/G/refine/G.h0.s0/R107#6 profit order` | role G-U/lower-drawdown | $80,648 | $15,471 | $27,902 | $27,902 | 2 (0 losing) | −$6,923 | 3 / 256 (training 0.0 %) |
| C19 | `control: New L0 on MSFT (arm G; external VGT phenotype)` | control control: New L0 on MSFT (arm G; external VGT phenotype) | $15,931 | $15,087 | $10,608 | $12,105 | 2 (1 losing) | −$2,951 | 0 / 256 (training 0.8 %) |
| C19 | `control: N/original on MSFT (arm G; external VGT phenotype)` | control control: N/original on MSFT (arm G; external VGT phenotype) | $11,846 | $15,691 | $10,003 | $16,136 | 2 (1 losing) | −$2,990 | 0 / 256 (training 0.0 %) |
| C21 | `C21/G/refine/G.h0.s0/R105#1 profit` | primary G/original; primary G-U/original; role G/actual-profit; role G-U/actual-profit | $231,083 | −$1,688 | $44,378 | $51,179 | 1 (0 losing) | −$35,231 | 155 / 256 (training 7.4 %) |
| C21 | `C21/G/refine/G.h0.s1/R108#1 profit` | primary G-P/original; role G-P/actual-profit | $230,476 | −$26,635 | $39,240 | $46,543 | 10 (7 losing) | −$6,760 | 106 / 256 (training 1.2 %) |
| C21 | `C21/G/refine/G.h0.s0/R107#2 robust` | role G/robust-profit; role G-U/robust-profit | $196,726 | −$4,377 | $48,316 | $55,590 | 1 (0 losing) | −$34,598 | 256 / 256 (training 0.0 %) |
| C21 | `C21/G/broad/G.h2.s1/R115#2 robust` | role G/balanced; role G-P/balanced | $123,778 | −$7,887 | $28,274 | $31,350 | 11 (8 losing) | −$5,301 | 69 / 256 (training 0.0 %) |
| C21 | `C21/G/refine/G.h2.s1/R103#3 balanced` | role G/lower-drawdown | $126,537 | $7,487 | $21,313 | $24,029 | 7 (3 losing) | −$12,746 | 34 / 256 (training 0.0 %) |
| C21 | `C21/G/refine/G.h0.s1/R106#2 robust` | role G-P/robust-profit | $178,413 | $668 | $51,662 | $58,099 | 3 (1 losing) | −$26,522 | 256 / 256 (training 0.4 %) |
| C21 | `C21/G/refine/G.h1.s1/R107#3 Growth entry alternative` | role G-P/lower-drawdown | $74,787 | −$2,336 | $19,056 | $20,385 | 3 (2 losing) | −$11,820 | 0 / 256 (training 0.0 %) |
| C21 | `C21/G/broad/G.h0.s0/R111#2 robust` | role G-U/balanced | $160,135 | −$8,068 | $49,345 | $55,783 | 1 (0 losing) | −$37,927 | 255 / 256 (training 0.0 %) |
| C21 | `C21/G/refine/G.h0.s0/R104#3 Growth gate alternative` | role G-U/lower-drawdown | $109,624 | −$9,687 | $10,454 | $18,010 | 0 (0 losing) | — | 4 / 256 (training 0.0 %) |
| C21 | `control: New L0 on MSFT (arm G; external VGT phenotype)` | control control: New L0 on MSFT (arm G; external VGT phenotype) | $31,018 | $2,327 | $5,732 | $12,105 | 1 (0 losing) | −$510 | 0 / 256 (training 0.0 %) |
| C21 | `control: N/original on MSFT (arm G; external VGT phenotype)` | control control: N/original on MSFT (arm G; external VGT phenotype) | $27,537 | $2,494 | $5,741 | $16,136 | 1 (0 losing) | −$350 | 0 / 256 (training 0.0 %) |
| C23 | `C23/G/refine/G.h2.s1/R103#1 profit` | primary G/original; primary G-P/original; role G/actual-profit; role G-P/actual-profit | $216,083 | $7,374 | $16,568 | $30,890 | 1 (1 losing) | −$1,068 | 0 / 256 (training 8.2 %) |
| C23 | `C23/G/refine/G.h0.s0/R104#1 profit` | primary G-U/original; role G-U/actual-profit | $203,117 | $3,550 | $18,611 | $27,967 | 1 (0 losing) | −$2,991 | 0 / 256 (training 7.8 %) |
| C23 | `C23/G/refine/G.h0.s0/R104#2 robust` | role G/robust-profit; role G-U/robust-profit | $183,477 | $1,029 | $22,904 | $28,643 | 1 (0 losing) | −$7,285 | 0 / 256 (training 4.7 %) |
| C23 | `C23/G/refine/G.h0.s0/R107#3 balanced` | role G/balanced; role G-U/balanced | $181,657 | $8,607 | $15,074 | $21,559 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |
| C23 | `C23/G/refine/G.h0.s0/R108#6 profit order` | role G/lower-drawdown | $77,239 | −$3,826 | $16,971 | $16,971 | 1 (0 losing) | −$5,645 | 0 / 256 (training 0.0 %) |
| C23 | `C23/G/refine/G.h2.s1/R103#2 robust` | role G-P/robust-profit | $182,578 | $4,978 | $19,367 | $33,608 | 0 (0 losing) | — | 0 / 256 (training 9.8 %) |
| C23 | `C23/G/refine/G.h2.s1/R108#3 balanced` | role G-P/balanced | $129,202 | −$7,178 | $14,328 | $17,664 | 4 (4 losing) | −$4,006 | 0 / 256 (training 0.0 %) |
| C23 | `C23/G/refine/G.h1.s1/R106#3 balanced` | role G-P/lower-drawdown | $93,515 | −$3,439 | $8,331 | $14,930 | 1 (1 losing) | −$4,311 | 0 / 256 (training 0.0 %) |
| C23 | `C23/G/broad/G.h0.s0/R120#2 balanced` | role G-U/lower-drawdown | $133,249 | $5,861 | $14,831 | $21,818 | 0 (0 losing) | — | 0 / 256 (training 2.7 %) |
| C23 | `control: New L0 on MSFT (arm G; external VGT phenotype)` | control control: New L0 on MSFT (arm G; external VGT phenotype) | $33,345 | $2,443 | $10,169 | $12,105 | 1 (1 losing) | −$2,514 | 0 / 256 (training 0.4 %) |
| C23 | `control: N/original on MSFT (arm G; external VGT phenotype)` | control control: N/original on MSFT (arm G; external VGT phenotype) | $30,031 | $2,458 | $10,179 | $16,136 | 1 (1 losing) | −$2,514 | 0 / 256 (training 0.4 %) |

Sequential procedures (each fold’s primary over its next slice; 5 bps per switched lot; exact drawdown):

| Procedure | Fold primaries (C19 → C21 → C23) | Sequential net 2020–2024 | Sequential DD | Verdict |
|---|---:|---:|---:|---:|
| G/original | `C19/G/refine/G.h1.s1/R104#1 profit` → `C21/G/refine/G.h0.s0/R105#1 profit` → `C23/G/refine/G.h2.s1/R103#1 profit` | $2,542 | $74,057 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| G-P/original (report-only) | `C19/G/refine/G.h1.s1/R104#1 profit` → `C21/G/refine/G.h0.s1/R108#1 profit` → `C23/G/refine/G.h2.s1/R103#1 profit` | −$22,355 | $68,882 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| G-U/original (report-only) | `C19/G/refine/G.h0.s0/R104#1 profit` → `C21/G/refine/G.h0.s0/R105#1 profit` → `C23/G/refine/G.h0.s0/R104#1 profit` | −$8,096 | $84,968 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

| Descriptive path | Subjects | Net | DD | Verdict (descriptive only) |
|---|---:|---:|---:|---:|
| G: role robust-profit (descriptive) | `C19/G/refine/G.h1.s0/R101#5 profit order` → `C21/G/refine/G.h0.s0/R107#2 robust` → `C23/G/refine/G.h0.s0/R104#2 robust` | $22,117 | $69,293 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| G: role balanced (descriptive) | `C19/G/broad/G.h2.s1/R122#2 robust` → `C21/G/broad/G.h2.s1/R115#2 robust` → `C23/G/refine/G.h0.s0/R107#3 balanced` | $33,079 | $48,499 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| G: role lower-drawdown (descriptive) | `C19/G/refine/G.h0.s1/R105#6 profit order` → `C21/G/refine/G.h2.s1/R103#3 balanced` → `C23/G/refine/G.h0.s0/R108#6 profit order` | $36,995 | $31,321 | supported (every fold produced a primary; sequential net > 0 and sequential drawdown ≤ $35,000) |

## E. C24 finalists and external controls: development, validation and full history

Development = 2016-01-04 → 2024-12-31 (every choice); validation = 2025-01-02 → 2026-10-30 on FULL, once, after the frozen selection (retrospective, previously examined broader-market history; never tuned on); full = the continuous run to 2026-10-30. Figures are the centre configuration unless labelled as neighbourhood statistics.

| Kind | Label | Roles | Q1–Q6 | Dev net | Gross | Interest | Costs | Dev DD (% of $100k) | Lots W/L | Val. P&L | Val. reset DD | Full net | Full DD | V1 V2 V3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| finalist | `C24/G/refine/G.h0.s1/R103#1 profit` | primary G | pass | $208,005.52 | $280,415 | $71,569 | $840 | $26,479.85 (26.5 %) | 7 7/0 | −$8,970.73 | $21,226.98 | $199,034.80 | $31,532.29 | ✗ ✓ ✓ |
| finalist | `C24/G/refine/G.h0.s0/R108#1 profit` | role G/robust-profit | pass | $204,654.23 | $278,612 | $73,119 | $839 | $29,884.61 (29.9 %) | 7 7/0 | −$7,803.75 | $51,933.62 | $196,850.47 | $51,933.62 | ✗ ✗ ✗ |
| finalist | `C24/G/refine/G.h0.s0/R102#2 robust` | role G/balanced | pass | $185,673.52 | $252,519 | $65,970 | $875 | $23,880.22 (23.9 %) | 8 7/0 | −$795.77 | $54,061.40 | $184,877.75 | $54,061.40 | ✗ ✗ ✗ |
| finalist | `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | role G/lower-drawdown | pass | $94,977.44 | $151,378 | $55,573 | $828 | $23,098.06 (23.1 %) | 8 7/0 | $2,155.67 | $53,767.11 | $97,133.11 | $53,767.11 | ✓ ✗ ✗ |
| control | `control: New L0 on MSFT (arm G; external VGT phenotype)` | external control | fails Q4 | $35,788.38 | $52,557 | $15,942 | $826 | $12,105.20 (12.1 %) | 8 5/3 | $11,755.21 | $6,291.91 | $47,543.59 | $15,788.51 | ✓ ✓ ✓ |
| control | `control: N/original on MSFT (arm G; external VGT phenotype)` | external control | fails Q4 | $32,488.87 | $49,687 | $16,274 | $924 | $16,136.13 (16.1 %) | 9 5/4 | $11,827.19 | $6,295.80 | $44,316.07 | $16,136.13 | ✓ ✓ ✓ |

### Risk decomposition (development; dollars of the fixed $100,000 allocation)

| Label | Marked minute DD | Principal loss marked / liquidation | Banked-capital DD marked / liquidation | Worst lot MAE | Worst realized lot | Occupancy | Open-lot share | Top episode share | D1 / Growth booked |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/G/refine/G.h0.s1/R103#1 profit` | $26,480 | $17,342 / $17,384 | $17,342 / $17,384 | −$17,342 | $0 | 72.6 % | 0.0 % | 24.2 % | $0 / $208,006 |
| `C24/G/refine/G.h0.s0/R108#1 profit` | $29,885 | $17,342 / $17,384 | $17,342 / $17,384 | −$17,342 | $0 | 74.2 % | 0.0 % | 41.5 % | $0 / $204,654 |
| `C24/G/refine/G.h0.s0/R102#2 robust` | $23,880 | $6,948 / $6,995 | $6,948 / $6,995 | −$6,948 | −$299 | 66.9 % | -0.2 % | 24.9 % | $0 / $185,674 |
| `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | $23,098 | $15,612 / $15,655 | $15,612 / $15,655 | −$15,612 | −$12,204 | 56.6 % | -12.8 % | 40.4 % | $0 / $94,977 |
| `control: New L0 on MSFT (arm G; external VGT phenotype)` | $12,105 | $3,107 / $3,107 | $5,599 / $5,648 | −$3,107 | −$3,107 | 16.5 % | 0.0 % | 71.8 % | $0 / $35,788 |
| `control: N/original on MSFT (arm G; external VGT phenotype)` | $16,136 | $4,043 / $4,043 | $9,630 / $9,678 | −$4,043 | −$4,043 | 16.8 % | 0.0 % | 79.1 % | $0 / $32,489 |

### Neighbourhood distributions (development; confirmation family 3 × 128 unless labelled) and stresses

| Label | Conf. median / p10 / robust | Conf. p90 / p95 DD | Worst-10 % mean / worst DD | Breach share (Wilson 95 %) | Sel. robust / p90 DD | 10 bps net / DD | 20 bps net / DD | 14 % interest | +25 bps slippage | Next-open stops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/G/refine/G.h0.s1/R103#1 profit` | $166,859 / $135,670 / $151,264 | $29,809 / $31,006 | $31,568 / $38,110 | 0.8 % (0.3 %–2.3 %) | $150,713 / $30,454 | $207,026 / $26,576 | $205,071 / $26,767 | $188,487 | $207,474 / $26,542 | $208,006 / $26,480 |
| `C24/G/refine/G.h0.s0/R108#1 profit` | $193,133 / $178,144 / $185,638 | $30,290 / $31,503 | $37,323 / $59,633 | 2.3 % (1.2 %–4.4 %) | $186,024 / $30,449 | $203,677 / $29,977 | $201,725 / $30,163 | $184,713 | $204,219 / $29,935 | $204,654 / $29,885 |
| `C24/G/refine/G.h0.s0/R102#2 robust` | $184,996 / $171,660 / $178,328 | $26,580 / $27,948 | $28,124 / $31,500 | 0.0 % (0.0 %–1.0 %) | $178,432 / $26,583 | $184,673 / $23,990 | $182,675 / $24,208 | $167,682 | $185,134 / $23,962 | $185,674 / $23,880 |
| `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | $98,110 / $85,836 / $91,973 | $24,310 / $25,268 | $25,320 / $27,435 | 0.0 % (0.0 %–1.0 %) | $92,752 / $24,300 | $94,074 / $23,193 | $92,270 / $23,383 | $93,299 | $94,558 / $23,151 | $94,977 / $23,098 |
| `control: New L0 on MSFT (arm G; external VGT phenotype)` | $20,008 / −$5,512 / $7,248 | $25,306 / $28,102 | $29,070 / $41,135 | 0.8 % (0.3 %–2.3 %) | $7,738 / $25,729 | $34,937 / $12,300 | $33,237 / $12,690 | $25,613 | $34,392 / $12,368 | $35,788 / $12,105 |
| `control: N/original on MSFT (arm G; external VGT phenotype)` | $19,816 / −$6,553 / $6,631 | $25,989 / $29,190 | $30,066 / $39,314 | 1.3 % (0.6 %–3.0 %) | $6,277 / $26,831 | $31,541 / $16,428 | $29,647 / $17,010 | $21,911 | $31,091 / $16,399 | $32,489 / $16,136 |

### Annual results (development centre; validation years from the FULL run)

| Label | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/G/refine/G.h0.s1/R103#1 profit` | $4,939 | $30,154 | $4,394 | $39,185 | $57,536 | $43,367 | −$10,939 | $32,905 | $6,465 | −$14,843 | $5,872 |
| `C24/G/refine/G.h0.s0/R108#1 profit` | $6,120 | $30,756 | $161 | $39,185 | $54,840 | $43,367 | −$12,887 | $33,583 | $9,529 | −$6,067 | −$1,737 |
| `C24/G/refine/G.h0.s0/R102#2 robust` | $4,939 | $30,154 | $11,045 | $23,342 | $53,704 | $40,819 | −$12,373 | $28,365 | $5,679 | $941 | −$1,737 |
| `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | −$1,849 | $26,107 | $10,684 | $27,002 | $15,755 | $28,531 | −$9,460 | $5,548 | −$7,341 | $2,788 | −$633 |
| `control: New L0 on MSFT (arm G; external VGT phenotype)` | $4,139 | $3,540 | $0 | $8,252 | $15,087 | $0 | $0 | $2,327 | $2,443 | $11,755 | $0 |
| `control: N/original on MSFT (arm G; external VGT phenotype)` | $4,085 | $3,540 | −$4,043 | $8,265 | $15,691 | $0 | $0 | $2,494 | $2,458 | $11,827 | $0 |

### Parameter vectors

- `C24/G/refine/G.h0.s1/R103#1 profit` — cell `G.h0.s1`
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 92, breakoutSlopeComparisonSessions 24, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod price_change, trendChangeLookbackSessions 62, trendChangeMinimumReturnPercent 2.5, drawdownRecoveryGateEnabled false, trailingStopPercent 10.1, maximumHoldEnabled false, initialStopEnabled true, initialStopAtrSessions 27, initialStopAtrMultiple 5, retentionEnabled true, retentionSellPercent 22, retentionSmaSessions 12, retentionClosesBelow 1, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 142, crossSmaBars 194, crossRisingBars 15, crossMinimumSlopePercent 1, crossMarginPercent 1.45
- `C24/G/refine/G.h0.s0/R108#1 profit` — cell `G.h0.s0`
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 107, breakoutSlopeComparisonSessions 19, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod price_change, trendChangeLookbackSessions 108, trendChangeMinimumReturnPercent 6.7, drawdownRecoveryGateEnabled false, trailingStopPercent 10.6, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 18, retentionSmaSessions 15, retentionClosesBelow 2, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 105, crossSmaBars 200, crossRisingBars 14, crossMinimumSlopePercent 1, crossMarginPercent 1.55
- `C24/G/refine/G.h0.s0/R102#2 robust` — cell `G.h0.s0`
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 103, breakoutSlopeComparisonSessions 22, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 65, trendSlopeMinimumPercent 2.5, drawdownRecoveryGateEnabled false, trailingStopPercent 11, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 23, retentionSmaSessions 20, retentionClosesBelow 1, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 105, crossSmaBars 198, crossRisingBars 15, crossMinimumSlopePercent 1, crossMarginPercent 0.25
- `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` — cell `G.h0.s0`
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 111, breakoutSlopeComparisonSessions 108, breakoutPriorHighSessions 109, trendFilterEnabled true, trendMethod momentum, trendMomentumShortSessions 16, trendMomentumLongSessions 135, trendMomentumMinimumShortReturnPercent 4, trendMomentumMinimumLongReturnPercent -4.6, drawdownRecoveryGateEnabled true, dipLookbackSessions 65, dipThresholdPercent 8.5, recoveryRetracementPercent 65, recoveryConfirmationSessions 5, trailingStopPercent 9.9, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 20, retentionSmaSessions 11, retentionClosesBelow 1, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 80, crossSmaBars 196, crossRisingBars 15, crossMinimumSlopePercent 1, crossMarginPercent 1.5
- `control: New L0 on MSFT (arm G; external VGT phenotype)` — cell `G.h1.s1`
  - Growth·MSFT: entryMethod rise_from_recent_low, advanceFromRecentLowPercent 5.6, recentLowLookbackBars 84, trendFilterEnabled false, eligibilityEnabled true, eligibilityPolicy time_limited, eligibilityMaxAgeSessions 20, drawdownRecoveryGateEnabled true, dipLookbackSessions 64, dipThresholdPercent 11.9, recoveryRetracementPercent 46.2, recoveryConfirmationSessions 5, trailingStopPercent 5.7, maximumHoldEnabled true, maximumHoldDays 22, intradayLossBufferEnabled false, initialStopEnabled true, initialStopAtrSessions 16, initialStopAtrMultiple 1.2, retentionEnabled false, continuationEnabled true, continuationMethod classic_d1, continuationWindowSessions 67, classicPullbackPercent 11.5, classicReboundPercent 3.01
- `control: N/original on MSFT (arm G; external VGT phenotype)` — cell `G.h1.s1`
  - Growth·MSFT: entryMethod rise_from_recent_low, advanceFromRecentLowPercent 5.6, recentLowLookbackBars 84, trendFilterEnabled false, eligibilityEnabled true, eligibilityPolicy time_limited, eligibilityMaxAgeSessions 20, drawdownRecoveryGateEnabled true, dipLookbackSessions 64, dipThresholdPercent 11.9, recoveryRetracementPercent 44.9, recoveryConfirmationSessions 5, trailingStopPercent 5.7, maximumHoldEnabled true, maximumHoldDays 22, intradayLossBufferEnabled false, initialStopEnabled true, initialStopAtrSessions 16, initialStopAtrMultiple 1.2, retentionEnabled false, continuationEnabled true, continuationMethod classic_d1, continuationWindowSessions 67, classicPullbackPercent 11.2, classicReboundPercent 2.96

## F. Lot-level diagnostics (CPU reference replays on FULL with the 2024-12-31 boundary; report-only)

Basis: each subject’s continuous run 2016-01-04 → 2026-10-30 on FULL with the 2024-12-31 boundary, the canonical CPU engine in detail mode (gate E4: CPU = GPU on every record field); giveback = the lot’s best mark − its final net; worst = the lot’s lowest mark (realized fills + remainder, after costs and interest); refusals with their occupant; margin rows are ILLUSTRATIVE (the lot fully financed; maintenance m of market value; no broker’s house rules).

| Subject | Roles | Net 2016–2026 | Lots | Win rate | Median / max days | Occupancy (sessions) | Total / max giveback | Worst marked lot | Refused decisions by occupant | Illustrative cash at the worst mark (25 / 30 / 50 % maintenance) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/G/refine/G.h1.s1/R104#1 profit` | C19 primary G | $172,982.87 | 31 | 36.7 % | 20 / 835 | 65.2 % (1,776 / 2,723) | $312,206 / $39,576 | −$9,071 | none | $31,803 / $36,350 / $54,536 |
| `C21/G/refine/G.h0.s0/R105#1 profit` | C21 primary G | $235,138.59 | 7 | 100.0 % | 426 / 893 | 86.9 % (2,366 / 2,723) | $123,878 / $23,760 | −$35,231 | none | $51,423 / $54,661 / $67,615 |
| `C23/G/refine/G.h2.s1/R103#1 profit` | C23 primary G | $200,239.00 | 25 | 24.0 % | 16 / 854 | 67.3 % (1,832 / 2,723) | $195,774 / $25,424 | −$5,465 | none | $29,099 / $33,826 / $52,733 |
| `C24/G/refine/G.h0.s1/R103#1 profit` | C24 primary G | $199,034.80 | 11 | 80.0 % | 176 / 552 | 67.1 % (1,826 / 2,723) | $147,048 / $18,545 | −$17,342 | none | $38,007 / $42,139 / $58,671 |
| `C24/G/refine/G.h0.s0/R108#1 profit` | C24 role G/robust-profit | $196,850.47 | 9 | 100.0 % | 340 / 567 | 74.2 % (2,021 / 2,723) | $137,851 / $20,370 | −$40,940 | none | $55,705 / $58,658 / $70,470 |
| `C24/G/refine/G.h0.s0/R102#2 robust` | C24 role G/balanced | $184,877.75 | 9 | 100.0 % | 312 / 553 | 72.0 % (1,961 / 2,723) | $139,627 / $19,560 | −$40,940 | none | $55,705 / $58,658 / $70,470 |
| `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | C24 role G/lower-drawdown | $97,133.11 | 8 | 100.0 % | 275.5 / 864 | 63.7 % (1,734 / 2,723) | $101,835 / $19,252 | −$44,564 | none | $58,423 / $61,195 / $72,282 |
| `control: New L0 on MSFT (arm G; external VGT phenotype)` | control | $47,543.59 | 10 | 60.0 % | 40.5 / 163 | 15.6 % (425 / 2,723) | $56,556 / $7,895 | −$4,612 | none | $28,459 / $33,228 / $52,306 |
| `control: N/original on MSFT (arm G; external VGT phenotype)` | control | $44,316.07 | 11 | 54.5 % | 29 / 163 | 15.9 % (432 / 2,723) | $64,935 / $8,814 | −$4,540 | none | $28,405 / $33,178 / $52,270 |

Worst closed trades of each subject (net after costs and interest):

- `C19/G/refine/G.h1.s1/R104#1 profit`: Growth·MSFT 2026-02-26 → 2026-03-25 (initial stop, 27 d) −$9,071.01; Growth·MSFT 2022-09-29 → 2022-10-13 (initial stop gap, 14 d) −$8,525.57; Growth·MSFT 2022-10-14 → 2022-11-03 (initial stop, 20 d) −$8,380.37; Growth·MSFT 2026-02-10 → 2026-02-23 (initial stop, 13 d) −$8,270.90; Growth·MSFT 2024-07-25 → 2024-08-05 (initial stop gap, 11 d) −$7,794.92
  - largest giveback: Growth·MSFT 2018-12-20 → 2020-03-13 best mark $72,675.92, final $33,099.79 (giveback $39,576.13)
  - open at 2026-10-30: Growth·MSFT from 2026-06-29 marked $33,532.15
- `C21/G/refine/G.h0.s0/R105#1 profit`: Growth·MSFT 2025-02-06 → 2025-11-21 (trend exit, 288 d) $6,848.58; Growth·MSFT 2022-02-25 → 2024-08-06 (trend exit, 893 d) $8,963.46; Growth·MSFT 2020-10-13 → 2022-01-12 (trend exit, 456 d) $28,885.86; Growth·MSFT 2020-03-18 → 2020-09-10 (trend exit, 176 d) $48,898.69; Growth·MSFT 2018-12-27 → 2020-02-26 (trend exit, 426 d) $57,509.74
  - largest giveback: Growth·MSFT 2022-02-25 → 2024-08-06 best mark $32,723.57, final $8,963.46 (giveback $23,760.11)
  - open at 2026-10-30: Growth·MSFT from 2025-11-26 marked −$2,923.61
- `C23/G/refine/G.h2.s1/R103#1 profit`: Growth·MSFT 2022-02-25 → 2022-03-07 (initial stop, 10 d) −$3,465.59; Growth·MSFT 2025-01-16 → 2025-01-30 (initial stop gap, 14 d) −$2,851.03; Growth·MSFT 2025-02-20 → 2025-02-24 (initial stop, 4 d) −$2,275.25; Growth·MSFT 2025-11-11 → 2025-11-18 (initial stop, 7 d) −$2,268.69; Growth·MSFT 2025-03-06 → 2025-03-07 (initial stop, 1 d) −$2,260.60
  - largest giveback: Growth·MSFT 2018-12-27 → 2020-03-13 best mark $79,215.63, final $53,791.20 (giveback $25,424.43)
- `C24/G/refine/G.h0.s1/R103#1 profit`: Growth·MSFT 2025-01-23 → 2025-02-25 (initial stop, 33 d) −$10,841.46; Growth·MSFT 2025-09-16 → 2025-11-20 (initial stop, 65 d) −$9,479.18; Growth·MSFT 2025-06-04 → 2025-08-27 (trend exit, 84 d) $5,477.65; Growth·MSFT 2018-02-16 → 2018-10-12 (trend exit, 238 d) $9,438.44; Growth·MSFT 2023-08-24 → 2024-07-26 (trend exit, 337 d) $15,548.01
  - largest giveback: Growth·MSFT 2020-03-16 → 2020-09-08 best mark $61,065.97, final $42,521.00 (giveback $18,544.97)
  - open at 2026-10-30: Growth·MSFT from 2026-08-04 marked $5,872.27
- `C24/G/refine/G.h0.s0/R108#1 profit`: Growth·MSFT 2025-06-06 → 2025-09-09 (trend exit, 95 d) $3,603.45; Growth·MSFT 2018-02-16 → 2018-10-26 (trend exit, 252 d) $6,033.67; Growth·MSFT 2023-08-24 → 2024-07-29 (trend exit, 340 d) $18,611.97; Growth·MSFT 2023-03-06 → 2023-08-04 (trend exit, 151 d) $24,499.92; Growth·MSFT 2020-09-29 → 2022-01-10 (trend exit, 468 d) $33,772.28
  - largest giveback: Growth·MSFT 2020-09-29 → 2022-01-10 best mark $54,142.05, final $33,772.28 (giveback $20,369.77)
  - open at 2026-10-30: Growth·MSFT from 2025-09-16 marked −$11,407.21
- `C24/G/refine/G.h0.s0/R102#2 robust`: Growth·MSFT 2018-02-16 → 2018-10-25 (trend exit, 251 d) $6,709.73; Growth·MSFT 2024-10-31 → 2025-09-08 (trend exit, 312 d) $10,312.63; Growth·MSFT 2023-11-03 → 2024-08-01 (trend exit, 272 d) $11,781.08; Growth·MSFT 2023-03-06 → 2023-08-03 (trend exit, 150 d) $22,560.91; Growth·MSFT 2020-12-17 → 2022-01-10 (trend exit, 389 d) $29,147.87
  - largest giveback: Growth·MSFT 2020-12-17 → 2022-01-10 best mark $48,707.57, final $29,147.87 (giveback $19,559.70)
  - open at 2026-10-30: Growth·MSFT from 2025-09-16 marked −$11,407.21
- `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative`: Growth·MSFT 2020-06-11 → 2020-09-08 (trend exit, 89 d) $4,427.87; Growth·MSFT 2023-05-08 → 2023-07-28 (trend exit, 81 d) $4,844.98; Growth·MSFT 2018-03-12 → 2018-10-12 (trend exit, 214 d) $5,437.77; Growth·MSFT 2023-11-13 → 2024-04-26 (trend exit, 165 d) $5,566.84; Growth·MSFT 2021-02-04 → 2022-01-07 (trend exit, 337 d) $19,070.94
  - largest giveback: Growth·MSFT 2024-06-18 → open best mark $9,203.44, final −$10,048.59 (giveback $19,252.03)
  - open at 2026-10-30: Growth·MSFT from 2024-06-18 marked −$10,048.59
- `control: New L0 on MSFT (arm G; external VGT phenotype)`: Growth·MSFT 2025-01-23 → 2025-01-27 (initial stop gap, 4 d) −$4,611.65; Growth·MSFT 2019-01-23 → 2019-01-29 (initial stop, 6 d) −$3,106.88; Growth·MSFT 2024-09-19 → 2024-09-24 (initial stop, 5 d) −$2,514.39; Growth·MSFT 2020-11-18 → 2020-12-10 (maximum hold, 22 d) −$2,052.49; Growth·MSFT 2020-04-14 → 2020-05-13 (trailing stop, 29 d) $2,797.19
  - largest giveback: Growth·MSFT 2019-10-10 → 2020-02-21 best mark $33,595.95, final $25,701.20 (giveback $7,894.75)
- `control: N/original on MSFT (arm G; external VGT phenotype)`: Growth·MSFT 2025-01-23 → 2025-01-27 (initial stop gap, 4 d) −$4,539.67; Growth·MSFT 2018-12-06 → 2018-12-17 (initial stop, 11 d) −$4,043.15; Growth·MSFT 2019-01-23 → 2019-01-29 (initial stop, 6 d) −$3,094.66; Growth·MSFT 2024-09-19 → 2024-09-24 (initial stop, 5 d) −$2,513.66; Growth·MSFT 2020-11-18 → 2020-12-10 (maximum hold, 22 d) −$2,091.61
  - largest giveback: Growth·MSFT 2018-12-06 → 2018-12-17 best mark $4,770.95, final −$4,043.15 (giveback $8,814.10)

## H. Small (0.5×) and wide (1.5×) neighbourhood families of the finalists (D24; non-official GPU; report-only)

| Finalist | Family | Draws | Median / p10 net | p90 / p95 / worst DD | Worst-10 % mean DD | Breaches (share; Wilson 95 %) |
|---|---:|---:|---:|---:|---:|---:|
| `C24/G/refine/G.h0.s1/R103#1 profit` | small | 128 | $178,702 / $148,524 | $29,534 / $30,456 / $32,092 | $30,549 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/G/refine/G.h0.s1/R103#1 profit` | wide | 128 | $157,588 / $127,915 | $32,328 / $35,728 / $41,253 | $35,976 | 8 (6.3 %; 3.2 %–11.8 %) |
| `C24/G/refine/G.h0.s0/R108#1 profit` | small | 128 | $199,222 / $190,160 | $31,166 / $31,603 / $31,776 | $31,560 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/G/refine/G.h0.s0/R108#1 profit` | wide | 128 | $182,498 / $148,548 | $58,111 / $59,042 / $60,207 | $59,078 | 20 (15.6 %; 10.3 %–22.9 %) |
| `C24/G/refine/G.h0.s0/R102#2 robust` | small | 128 | $187,434 / $180,198 | $25,284 / $26,167 / $26,818 | $26,170 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/G/refine/G.h0.s0/R102#2 robust` | wide | 128 | $173,121 / $145,458 | $48,838 / $56,711 / $60,180 | $57,059 | 18 (14.1 %; 9.1 %–21.1 %) |
| `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | small | 128 | $99,489 / $89,815 | $23,184 / $23,227 / $23,422 | $23,259 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/G/refine/G.h0.s0/R105#3 Growth gate alternative` | wide | 128 | $96,047 / $79,688 | $29,209 / $31,056 / $55,328 | $33,323 | 1 (0.8 %; 0.1 %–4.3 %) |

## I. Standard §5.9 exposure of the fold primaries (training evidence, then the next slice; labelled)

| Cutoff | Primary | Training net | Open-lot share | Largest open lot at the cutoff | Its outcome on the next slice | Training lot MAE median / p90 / worst | Next-slice MAE median / worst |
|---|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/G/refine/G.h1.s1/R104#1 profit` | $146,413 | 29.1 % | Growth·MSFT from 2018-12-20: unrealized $42,546 (market value 1.427× the lot's principal) | trend exit 2020-03-13: lot net $44,343 at the cutoff (partial exits included) → final $33,100; change on the slice −$11,243 | −$220 / −$3,976 / −$5,581 | −$6,035 / −$6,604 |
| C21 | `C21/G/refine/G.h0.s0/R105#1 profit` | $231,083 | 16.3 % | Growth·MSFT from 2020-10-13: unrealized $37,719 (market value 1.511× the lot's principal) | trend exit 2022-01-12: lot net $37,719 at the cutoff (partial exits included) → final $28,886; change on the slice −$8,833 | −$3,193 / −$8,628 / −$10,801 | −$35,231 / −$35,231 |
| C23 | `C23/G/refine/G.h2.s1/R103#1 profit` | $216,083 | 7.0 % | Growth·MSFT from 2023-10-05: unrealized $15,162 (market value 1.177× the lot's principal) | trend exit 2024-08-01: lot net $15,162 at the cutoff (partial exits included) → final $22,866; change on the slice $7,704 | −$2,170 / −$3,402 / −$5,465 | −$1,068 / −$1,068 |
| C24 | `C24/G/refine/G.h0.s1/R103#1 profit` | $208,006 | 0.0 % | none open | none open | −$5,665 / −$11,758 / −$17,342 | −$5,306 / −$10,841 |

