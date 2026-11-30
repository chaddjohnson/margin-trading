# Fixed D1 + Growth combination (arm C)

**Verdict: development-qualified at C24, chronologically UNSUPPORTED (sequential net −$22,911, DD $84,784), and the C24
primary LOSES in the validation (V1 fails: −$3,037).** Its evidence is sufficient (10 lots, 5 + 5 by family). It is not a
candidate. Research only; nothing adopted.

## What the arm is

No new search. At each cutoff the frozen D1 finalists of arm D (DF1–DF3) are paired with the Growth finalists of arm G
(GF1–GF3), all from the same cutoff's sealed selections. Each pair shares the one slot under the accepted allocator, and
the 9 pairs are scored together. This tests whether two independently optimized books combine well without being
re-optimized together. There are no seeds, so "replicated" is not applicable.

## Findings

1. **Chronology.**
   - C19 `DF1×GF1` → 2020–2021: +$3,955, **DD $47,430 (breach)**. G's Growth lot gave back the same equity as in arm G.
   - C21 `DF3×GF1` → 2022–2023: **−$31,719, DD $62,054 (breach)**. The frozen D1 finalist DF3 lost on three 2022 lots:
     −$15,070, −$15,799 (gap) and −$12,659.
   - C23 `DF1×GF3` → 2024: +$5,003, DD $19,431.
   - Chained: **−$22,911 / $84,784 → unsupported**.
2. **C24 primary `C24/C/pair DF1×GF1`** (`rc2-d13135ab7ca69eb5`): the D primary's D1 book plus the G primary's Growth book.
   - Development: $240,495, DD $28,924 (= D's). Confirmation robust $167,994, p90 DD $31,247, breach share 0.8 %.
   - 10 lots, booking D1 $92,031 and Growth $148,464. Without D1 it is $208,006 / $26,480 (= G); without Growth,
     $165,257 / $28,924 (= D).
   - In the outcome's development comparison, C's primary is a **material type-P improvement over the better standalone
     primary (G)**: centre net +$32,489, robust +$16,730, DD +$2,444, p90 +$1,439. This is a single fixed pair, so it is not
     replicable, and the chronological paths do not support it.
3. **Validation (FULL, once): −$3,037, reset DD $21,906** (2025 −$8,230, 2026 +$5,193). Most of the loss is G's 2025
   initial-stop exit (−$9,479); D1 contributed the −$368 and −$679 lots. The validation neighbourhood is centred lower
   (median −$9,043, p10 −$14,896, no breach).
4. **The other C pairs (DF2×GF3, DF3×GF3) breach in the validation** with the identical −$796 / $54,061 of G/balanced, the
   Growth book they share.

Sections A–I below carry every figure.

---

_Sections A–I below are generated from the sealed records by `tools/msft-d1-growth/arm-reports.ts` (report-only; no evaluation)._

## A. Search effort, coverage and convergence per cutoff

Arm C is never searched: at each cutoff it pairs arm D’s and arm G’s finalists (primary, robust-profit, balanced; ≤ 3 × 3), vectors unchanged, and qualifies the pairs with the joint instrument.

## B. Qualification (Q1–Q6) per cutoff and stage

| Cutoff | Stage | Members | Qualified | Failed gates (count) | External controls (qualified? failed gates) |
|---|---:|---:|---:|---:|---:|
| C19 | fixed | 9 | 2 | Q6 7 | — |
| C21 | fixed | 9 | 3 | Q3 2, Q6 5 | — |
| C23 | fixed | 9 | 6 | Q3 3 | — |
| C24 | fixed | 9 | 9 | — | — |

## C. Primaries (NL0 original rule) and roles per cutoff

| Cutoff | Population | Members / qualified | Primary | Centre net | Centre DD | Lots | Sel. robust / p90 DD | Conf. p10 / p90 DD | RA1 (report-only) agrees |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | C | 9 / 2 | `C19/C/pair DF1×GF1` | $139,893 | $15,032 | 7 | $96,292 / $29,189 | $75,348 / $29,321 | yes |
| C21 | C | 9 / 3 | `C21/C/pair DF3×GF1` | $187,654 | $26,272 | 12 | $154,508 / $32,646 | $144,243 / $32,653 | no (`C21/C/pair DF3×GF3`) |
| C23 | C | 9 / 6 | `C23/C/pair DF1×GF3` | $242,384 | $29,722 | 10 | $188,029 / $34,749 | $171,272 / $34,749 | no (`C23/C/pair DF3×GF1`) |
| C24 | C | 9 / 9 | `C24/C/pair DF1×GF1` | $240,495 | $28,924 | 10 | $169,963 / $31,227 | $150,214 / $31,247 | no (`C24/C/pair DF1×GF3`) |

Roles of the arm’s population (actual-profit = the primary):

| Cutoff | robust-profit | balanced | lower-drawdown |
|---|---:|---:|---:|
| C19 | `C19/C/pair DF2×GF2` | `C19/C/pair DF2×GF2` | `C19/C/pair DF2×GF2` |
| C21 | `C21/C/pair DF3×GF1` | `C21/C/pair DF2×GF1` | `C21/C/pair DF3×GF3` |
| C23 | `C23/C/pair DF3×GF1` | `C23/C/pair DF3×GF3` | `C23/C/pair DF3×GF3` |
| C24 | `C24/C/pair DF2×GF3` | `C24/C/pair DF3×GF3` | `C24/C/pair DF3×GF3` |

- C19: 9 pairs — `C19/C/pair DF1×GF1` = D1 `C19/D/refine/D.D1/R104#1 profit` × Growth `C19/G/refine/G.h1.s1/R104#1 profit`; `C19/C/pair DF1×GF2` = D1 `C19/D/refine/D.D1/R104#1 profit` × Growth `C19/G/refine/G.h1.s0/R101#5 profit order`; `C19/C/pair DF1×GF3` = D1 `C19/D/refine/D.D1/R104#1 profit` × Growth `C19/G/broad/G.h2.s1/R122#2 robust`; `C19/C/pair DF2×GF1` = D1 `C19/D/refine/D.B0/R104#2 robust` × Growth `C19/G/refine/G.h1.s1/R104#1 profit`; `C19/C/pair DF2×GF2` = D1 `C19/D/refine/D.B0/R104#2 robust` × Growth `C19/G/refine/G.h1.s0/R101#5 profit order`; `C19/C/pair DF2×GF3` = D1 `C19/D/refine/D.B0/R104#2 robust` × Growth `C19/G/broad/G.h2.s1/R122#2 robust`; `C19/C/pair DF3×GF1` = D1 `C19/D/refine/D.A0/R103#3 balanced` × Growth `C19/G/refine/G.h1.s1/R104#1 profit`; `C19/C/pair DF3×GF2` = D1 `C19/D/refine/D.A0/R103#3 balanced` × Growth `C19/G/refine/G.h1.s0/R101#5 profit order`; `C19/C/pair DF3×GF3` = D1 `C19/D/refine/D.A0/R103#3 balanced` × Growth `C19/G/broad/G.h2.s1/R122#2 robust`
- C21: 9 pairs — `C21/C/pair DF1×GF1` = D1 `C21/D/refine/D.C1/R108#1 profit` × Growth `C21/G/refine/G.h0.s0/R105#1 profit`; `C21/C/pair DF1×GF2` = D1 `C21/D/refine/D.C1/R108#1 profit` × Growth `C21/G/refine/G.h0.s0/R107#2 robust`; `C21/C/pair DF1×GF3` = D1 `C21/D/refine/D.C1/R108#1 profit` × Growth `C21/G/broad/G.h2.s1/R115#2 robust`; `C21/C/pair DF2×GF1` = D1 `C21/D/refine/D.C1/R103#2 robust` × Growth `C21/G/refine/G.h0.s0/R105#1 profit`; `C21/C/pair DF2×GF2` = D1 `C21/D/refine/D.C1/R103#2 robust` × Growth `C21/G/refine/G.h0.s0/R107#2 robust`; `C21/C/pair DF2×GF3` = D1 `C21/D/refine/D.C1/R103#2 robust` × Growth `C21/G/broad/G.h2.s1/R115#2 robust`; `C21/C/pair DF3×GF1` = D1 `C21/D/refine/D.C1/R101#4 profit order` × Growth `C21/G/refine/G.h0.s0/R105#1 profit`; `C21/C/pair DF3×GF2` = D1 `C21/D/refine/D.C1/R101#4 profit order` × Growth `C21/G/refine/G.h0.s0/R107#2 robust`; `C21/C/pair DF3×GF3` = D1 `C21/D/refine/D.C1/R101#4 profit order` × Growth `C21/G/broad/G.h2.s1/R115#2 robust`
- C23: 9 pairs — `C23/C/pair DF1×GF1` = D1 `C23/D/refine/D.B1/R102#1 profit` × Growth `C23/G/refine/G.h2.s1/R103#1 profit`; `C23/C/pair DF1×GF2` = D1 `C23/D/refine/D.B1/R102#1 profit` × Growth `C23/G/refine/G.h0.s0/R104#2 robust`; `C23/C/pair DF1×GF3` = D1 `C23/D/refine/D.B1/R102#1 profit` × Growth `C23/G/refine/G.h0.s0/R107#3 balanced`; `C23/C/pair DF2×GF1` = D1 `C23/D/refine/D.C0/R103#2 robust` × Growth `C23/G/refine/G.h2.s1/R103#1 profit`; `C23/C/pair DF2×GF2` = D1 `C23/D/refine/D.C0/R103#2 robust` × Growth `C23/G/refine/G.h0.s0/R104#2 robust`; `C23/C/pair DF2×GF3` = D1 `C23/D/refine/D.C0/R103#2 robust` × Growth `C23/G/refine/G.h0.s0/R107#3 balanced`; `C23/C/pair DF3×GF1` = D1 `C23/D/refine/D.B1/R106#2 robust` × Growth `C23/G/refine/G.h2.s1/R103#1 profit`; `C23/C/pair DF3×GF2` = D1 `C23/D/refine/D.B1/R106#2 robust` × Growth `C23/G/refine/G.h0.s0/R104#2 robust`; `C23/C/pair DF3×GF3` = D1 `C23/D/refine/D.B1/R106#2 robust` × Growth `C23/G/refine/G.h0.s0/R107#3 balanced`
- C24: 9 pairs — `C24/C/pair DF1×GF1` = D1 `C24/D/refine/D.D1/R108#1 profit` × Growth `C24/G/refine/G.h0.s1/R103#1 profit`; `C24/C/pair DF1×GF2` = D1 `C24/D/refine/D.D1/R108#1 profit` × Growth `C24/G/refine/G.h0.s0/R108#1 profit`; `C24/C/pair DF1×GF3` = D1 `C24/D/refine/D.D1/R108#1 profit` × Growth `C24/G/refine/G.h0.s0/R102#2 robust`; `C24/C/pair DF2×GF1` = D1 `C24/D/refine/D.D1/R105#2 robust` × Growth `C24/G/refine/G.h0.s1/R103#1 profit`; `C24/C/pair DF2×GF2` = D1 `C24/D/refine/D.D1/R105#2 robust` × Growth `C24/G/refine/G.h0.s0/R108#1 profit`; `C24/C/pair DF2×GF3` = D1 `C24/D/refine/D.D1/R105#2 robust` × Growth `C24/G/refine/G.h0.s0/R102#2 robust`; `C24/C/pair DF3×GF1` = D1 `C24/D/refine/D.B0/R107#2 robust` × Growth `C24/G/refine/G.h0.s1/R103#1 profit`; `C24/C/pair DF3×GF2` = D1 `C24/D/refine/D.B0/R107#2 robust` × Growth `C24/G/refine/G.h0.s0/R108#1 profit`; `C24/C/pair DF3×GF3` = D1 `C24/D/refine/D.B0/R107#2 robust` × Growth `C24/G/refine/G.h0.s0/R102#2 robust`

## D. Chronological evidence (retrospective, previously examined broader-market history)

| Fold | Subject | Roles | Net at the cutoff | Next-slice P&L | Next-slice reset DD | Whole-run DD | Next-slice lots | Worst next-slice lot MAE | Training nbhd breaching on the slice (training breach share) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/C/pair DF1×GF1` | primary C/original; role C/actual-profit | $139,893 | $3,955 | $47,430 | $47,430 | 3 (1 losing) | −$6,604 | 151 / 256 (training 0.0 %) |
| C19 | `C19/C/pair DF2×GF2` | role C/robust-profit; role C/balanced; role C/lower-drawdown | $122,156 | $75,665 | $52,993 | $52,993 | 4 (2 losing) | −$3,708 | 256 / 256 (training 0.0 %) |
| C21 | `C21/C/pair DF3×GF1` | primary C/original; role C/actual-profit; role C/robust-profit | $187,654 | −$31,719 | $62,054 | $68,855 | 9 (3 losing) | −$15,799 | 256 / 256 (training 5.5 %) |
| C21 | `C21/C/pair DF2×GF1` | role C/balanced | $167,866 | $1,529 | $51,649 | $58,450 | 7 (2 losing) | −$17,739 | 256 / 256 (training 1.6 %) |
| C21 | `C21/C/pair DF3×GF3` | role C/lower-drawdown | $141,676 | −$35,852 | $59,283 | $65,440 | 11 (6 losing) | −$15,799 | 225 / 256 (training 1.2 %) |
| C23 | `C23/C/pair DF1×GF3` | primary C/original; role C/actual-profit | $242,384 | $5,003 | $19,431 | $29,722 | 1 (1 losing) | −$1,803 | 0 / 256 (training 2.3 %) |
| C23 | `C23/C/pair DF3×GF1` | role C/robust-profit | $235,090 | $7,374 | $16,568 | $30,890 | 1 (1 losing) | −$1,068 | 0 / 256 (training 0.8 %) |
| C23 | `C23/C/pair DF3×GF3` | role C/balanced; role C/lower-drawdown | $197,478 | $8,607 | $15,074 | $22,701 | 0 (0 losing) | — | 0 / 256 (training 0.0 %) |

Sequential procedures (each fold’s primary over its next slice; 5 bps per switched lot; exact drawdown):

| Procedure | Fold primaries (C19 → C21 → C23) | Sequential net 2020–2024 | Sequential DD | Verdict |
|---|---:|---:|---:|---:|
| C/original | `C19/C/pair DF1×GF1` → `C21/C/pair DF3×GF1` → `C23/C/pair DF1×GF3` | −$22,911 | $84,784 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

| Descriptive path | Subjects | Net | DD | Verdict (descriptive only) |
|---|---:|---:|---:|---:|
| C: role robust-profit (descriptive) | `C19/C/pair DF2×GF2` → `C21/C/pair DF3×GF1` → `C23/C/pair DF3×GF1` | $51,120 | $66,513 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| C: role balanced (descriptive) | `C19/C/pair DF2×GF2` → `C21/C/pair DF2×GF1` → `C23/C/pair DF3×GF3` | $85,601 | $56,107 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |
| C: role lower-drawdown (descriptive) | `C19/C/pair DF2×GF2` → `C21/C/pair DF3×GF3` → `C23/C/pair DF3×GF3` | $48,220 | $63,873 | unsupported (sequential net ≤ 0 or sequential drawdown > $35,000) |

## E. C24 finalists and external controls: development, validation and full history

Development = 2016-01-04 → 2024-12-31 (every choice); validation = 2025-01-02 → 2026-10-30 on FULL, once, after the frozen selection (retrospective, previously examined broader-market history; never tuned on); full = the continuous run to 2026-10-30. Figures are the centre configuration unless labelled as neighbourhood statistics.

| Kind | Label | Roles | Q1–Q6 | Dev net | Gross | Interest | Costs | Dev DD (% of $100k) | Lots W/L | Val. P&L | Val. reset DD | Full net | Full DD | V1 V2 V3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| finalist | `C24/C/pair DF1×GF1` | primary C | pass | $240,494.95 | $322,919 | $81,317 | $1,107 | $28,924.10 (28.9 %) | 10 8/1 | −$3,036.89 | $21,906.22 | $237,458.06 | $28,924.10 | ✗ ✓ ✓ |
| finalist | `C24/C/pair DF2×GF3` | role C/robust-profit | pass | $222,473.54 | $297,924 | $74,353 | $1,098 | $31,657.89 (31.7 %) | 10 7/2 | −$795.77 | $54,061.40 | $221,677.77 | $54,061.40 | ✗ ✗ ✗ |
| finalist | `C24/C/pair DF3×GF3` | role C/balanced; role C/lower-drawdown | pass | $220,401.91 | $296,539 | $74,640 | $1,497 | $24,764.20 (24.8 %) | 14 11/2 | −$795.77 | $54,061.40 | $219,606.14 | $54,061.40 | ✗ ✗ ✗ |

### Risk decomposition (development; dollars of the fixed $100,000 allocation)

| Label | Marked minute DD | Principal loss marked / liquidation | Banked-capital DD marked / liquidation | Worst lot MAE | Worst realized lot | Occupancy | Open-lot share | Top episode share | D1 / Growth booked |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/C/pair DF1×GF1` | $28,924 | $17,342 / $17,384 | $17,342 / $17,384 | −$17,342 | −$430 | 82.4 % | 1.6 % | 35.3 % | $92,031 / $148,464 |
| `C24/C/pair DF2×GF3` | $31,658 | $8,571 / $8,618 | $8,571 / $8,618 | −$8,571 | −$1,663 | 75.6 % | -0.1 % | 37.3 % | $100,290 / $122,184 |
| `C24/C/pair DF3×GF3` | $24,764 | $6,948 / $6,995 | $6,948 / $6,995 | −$6,948 | −$1,177 | 76.1 % | -0.1 % | 20.9 % | $63,876 / $156,526 |

### Neighbourhood distributions (development; confirmation family 3 × 128 unless labelled) and stresses

| Label | Conf. median / p10 / robust | Conf. p90 / p95 DD | Worst-10 % mean / worst DD | Breach share (Wilson 95 %) | Sel. robust / p90 DD | 10 bps net / DD | 20 bps net / DD | 14 % interest | +25 bps slippage | Next-open stops |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/C/pair DF1×GF1` | $185,775 / $150,214 / $167,994 | $31,247 / $32,137 | $32,683 / $40,705 | 0.8 % (0.3 %–2.3 %) | $169,963 / $31,227 | $239,312 / $29,039 | $236,853 / $29,268 | $218,474 | $239,087 / $29,317 | $240,395 / $28,943 |
| `C24/C/pair DF2×GF3` | $217,037 / $200,129 / $208,583 | $33,121 / $33,726 | $33,955 / $35,192 | 1.3 % (0.6 %–3.0 %) | $210,192 / $32,890 | $221,228 / $31,771 | $218,741 / $31,997 | $202,157 | $221,076 / $32,046 | $222,444 / $31,790 |
| `C24/C/pair DF3×GF3` | $209,032 / $194,399 / $201,715 | $26,499 / $27,464 | $27,613 / $29,877 | 0.0 % (0.0 %–1.0 %) | $201,731 / $26,467 | $218,758 / $24,880 | $215,477 / $25,112 | $200,045 | $218,483 / $25,153 | $220,440 / $24,469 |

### Causal removals (development centre; the other book switched off)

| Label | Without D1: net / DD | Without Growth: net / DD | Participation (funded principal-days share) |
|---|---:|---:|---:|
| `C24/C/pair DF1×GF1` | $208,006 / $26,480 | $165,257 / $28,924 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/C/pair DF2×GF3` | $185,674 / $23,880 | $148,042 / $31,658 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |
| `C24/C/pair DF3×GF3` | $185,674 / $23,880 | $114,905 / $24,764 | {"D1:GDX":"disabled","D1:VGT":"funded","G:GDX":"disabled","G:VGT":"funded"} |

### Annual results (development centre; validation years from the FULL run)

| Label | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C24/C/pair DF1×GF1` | $4,939 | $30,154 | $4,394 | $39,185 | $64,074 | $46,887 | −$5,820 | $46,356 | $10,325 | −$8,230 | $5,193 |
| `C24/C/pair DF2×GF3` | $4,939 | $30,154 | $11,045 | $23,342 | $62,450 | $46,691 | −$17,091 | $56,596 | $4,347 | $941 | −$1,737 |
| `C24/C/pair DF3×GF3` | $4,939 | $30,154 | $11,045 | $23,342 | $61,799 | $45,708 | −$1,219 | $38,956 | $5,679 | $941 | −$1,737 |

### Parameter vectors

- `C24/C/pair DF1×GF1` — cell `C.D1.h0.s1`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 1, trailingStopPercentage 115, maximumHoldDays 10, tickWindowSize 196, intradayLossBuffer 3, pullback 84, continuationWindow 74; controls {"d":148,"hx":34,"g":79,"k":1,"r":830,"c":183}; D1 arming from the first day: true
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 92, breakoutSlopeComparisonSessions 24, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod price_change, trendChangeLookbackSessions 62, trendChangeMinimumReturnPercent 2.5, drawdownRecoveryGateEnabled false, trailingStopPercent 10.1, maximumHoldEnabled false, initialStopEnabled true, initialStopAtrSessions 27, initialStopAtrMultiple 5, retentionEnabled true, retentionSellPercent 22, retentionSmaSessions 12, retentionClosesBelow 1, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 142, crossSmaBars 194, crossRisingBars 15, crossMinimumSlopePercent 1, crossMarginPercent 1.45
- `C24/C/pair DF2×GF3` — cell `C.D1.h0.s0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 6, trailingStopPercentage 122, maximumHoldDays 10, tickWindowSize 199, intradayLossBuffer 8, pullback 82, continuationWindow 56; controls {"d":141,"hx":58,"g":59,"k":1,"r":700,"c":56}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 103, breakoutSlopeComparisonSessions 22, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 65, trendSlopeMinimumPercent 2.5, drawdownRecoveryGateEnabled false, trailingStopPercent 11, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 23, retentionSmaSessions 20, retentionClosesBelow 1, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 105, crossSmaBars 198, crossRisingBars 15, crossMinimumSlopePercent 1, crossMarginPercent 0.25
- `C24/C/pair DF3×GF3` — cell `C.B0.h0.s0`
  - D1·MSFT: targetPercentChange 300, trailingBuyPercentage 3, trailingStopPercentage 105, maximumHoldDays 15, tickWindowSize 162, intradayLossBuffer 41, pullback 102, continuationWindow 68; controls {"d":113}; D1 arming from the first day: false
  - Growth·MSFT: entryMethod trend_breakout, breakoutSmaSessions 103, breakoutSlopeComparisonSessions 22, breakoutPriorHighSessions 5, trendFilterEnabled true, trendMethod regression_slope, trendSlopeLookbackSessions 65, trendSlopeMinimumPercent 2.5, drawdownRecoveryGateEnabled false, trailingStopPercent 11, maximumHoldEnabled false, initialStopEnabled false, retentionEnabled true, retentionSellPercent 23, retentionSmaSessions 20, retentionClosesBelow 1, continuationEnabled true, continuationMethod ma_cross, continuationWindowSessions 105, crossSmaBars 198, crossRisingBars 15, crossMinimumSlopePercent 1, crossMarginPercent 0.25

## F. Lot-level diagnostics (CPU reference replays on FULL with the 2024-12-31 boundary; report-only)

Basis: each subject’s continuous run 2016-01-04 → 2026-10-30 on FULL with the 2024-12-31 boundary, the canonical CPU engine in detail mode (gate E4: CPU = GPU on every record field); giveback = the lot’s best mark − its final net; worst = the lot’s lowest mark (realized fills + remainder, after costs and interest); refusals with their occupant; margin rows are ILLUSTRATIVE (the lot fully financed; maintenance m of market value; no broker’s house rules).

| Subject | Roles | Net 2016–2026 | Lots | Win rate | Median / max days | Occupancy (sessions) | Total / max giveback | Worst marked lot | Refused decisions by occupant | Illustrative cash at the worst mark (25 / 30 / 50 % maintenance) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/C/pair DF1×GF1` | C19 primary C | $141,853.51 | 42 | 39.0 % | 17.5 / 588 | 62.7 % (1,708 / 2,723) | $329,836 / $39,576 | −$10,337 | Growth refused (slot occupied) ← occupant D1: 10; D1 refused (slot occupied) ← occupant Growth: 12 | $32,753 / $37,236 / $55,168 |
| `C21/C/pair DF3×GF1` | C21 primary C | $157,954.93 | 34 | 72.7 % | 52 / 456 | 82.0 % (2,233 / 2,723) | $350,668 / $21,753 | −$17,179 | Growth refused (slot occupied) ← occupant D1: 4; D1 refused (slot occupied) ← occupant Growth: 16 | $37,885 / $42,026 / $58,590 |
| `C23/C/pair DF1×GF3` | C23 primary C | $235,961.43 | 13 | 58.3 % | 211 / 589 | 76.8 % (2,090 / 2,723) | $195,817 / $23,559 | −$40,133 | Growth refused (slot occupied) ← occupant D1: 4; D1 refused (slot occupied) ← occupant Growth: 2 | $55,100 / $58,093 / $70,067 |
| `C24/C/pair DF1×GF1` | C24 primary C | $237,458.06 | 14 | 69.2 % | 179 / 552 | 75.7 % (2,062 / 2,723) | $186,490 / $21,917 | −$17,342 | D1 refused (slot occupied) ← occupant Growth: 2; Growth refused (slot occupied) ← occupant D1: 3 | $38,007 / $42,139 / $58,671 |
| `C24/C/pair DF2×GF3` | C24 role C/robust-profit | $221,677.77 | 11 | 80.0 % | 311 / 553 | 79.2 % (2,156 / 2,723) | $163,724 / $23,086 | −$40,940 | D1 refused (slot occupied) ← occupant Growth: 3; Growth refused (slot occupied) ← occupant D1: 3 | $55,705 / $58,658 / $70,470 |
| `C24/C/pair DF3×GF3` | C24 role C/balanced; C24 role C/lower-drawdown | $219,606.14 | 15 | 85.7 % | 176 / 553 | 79.4 % (2,162 / 2,723) | $204,195 / $19,641 | −$40,940 | D1 refused (slot occupied) ← occupant Growth: 6; Growth refused (slot occupied) ← occupant D1: 1 | $55,705 / $58,658 / $70,470 |

Worst closed trades of each subject (net after costs and interest):

- `C19/C/pair DF1×GF1`: Growth·MSFT 2026-02-26 → 2026-03-25 (initial stop, 27 d) −$9,071.01; Growth·MSFT 2026-02-10 → 2026-02-23 (initial stop, 13 d) −$8,270.90; Growth·MSFT 2024-07-25 → 2024-08-05 (initial stop gap, 11 d) −$7,794.92; Growth·MSFT 2026-06-05 → 2026-06-11 (initial stop, 6 d) −$7,791.90; Growth·MSFT 2022-04-26 → 2022-05-12 (initial stop gap, 16 d) −$7,735.35
  - largest giveback: Growth·MSFT 2018-12-20 → 2020-03-13 best mark $72,675.92, final $33,099.79 (giveback $39,576.13)
  - open at 2026-10-30: Growth·MSFT from 2026-06-29 marked $33,532.15
- `C21/C/pair DF3×GF1`: D1·MSFT 2025-08-08 → 2026-01-14 (protective stop, 159 d) −$17,179.44; D1·MSFT 2024-12-27 → 2025-03-31 (protective stop gap, 94 d) −$16,203.71; D1·MSFT 2022-06-03 → 2022-09-22 (protective stop gap, 111 d) −$15,798.96; D1·MSFT 2024-07-11 → 2024-08-05 (protective stop gap, 25 d) −$15,394.26; D1·MSFT 2022-02-11 → 2022-05-11 (protective stop, 89 d) −$15,069.85
  - largest giveback: D1·MSFT 2022-06-03 → 2022-09-22 best mark $5,954.47, final −$15,798.96 (giveback $21,753.43)
  - open at 2026-10-30: D1·MSFT from 2026-10-30 marked $571.50
- `C23/C/pair DF1×GF3`: D1·MSFT 2025-03-05 → 2025-03-17 (maximum hold, 12 d) −$2,444.46; D1·MSFT 2020-09-22 → 2020-10-29 (maximum hold, 37 d) −$1,463.67; D1·MSFT 2022-01-24 → 2022-02-22 (maximum hold, 29 d) −$1,125.82; D1·MSFT 2020-02-28 → 2020-03-10 (maximum hold, 11 d) −$697.73; D1·MSFT 2024-08-05 → 2024-11-01 (maximum hold, 88 d) −$448.88
  - largest giveback: D1·MSFT 2018-12-26 → 2020-02-24 best mark $82,844.80, final $59,285.75 (giveback $23,559.05)
  - open at 2026-10-30: Growth·MSFT from 2025-06-26 marked −$8,981.54
- `C24/C/pair DF1×GF1`: Growth·MSFT 2025-09-16 → 2025-11-20 (initial stop, 65 d) −$9,479.18; D1·MSFT 2026-02-23 → 2026-03-19 (maximum hold, 24 d) −$679.25; D1·MSFT 2022-01-21 → 2022-02-11 (buffered intraday loss, 21 d) −$429.55; D1·MSFT 2024-08-05 → 2025-02-03 (buffered intraday loss, 182 d) −$368.14; D1·MSFT 2022-11-04 → 2023-01-04 (trailing stop gap, 61 d) $4,838.79
  - largest giveback: D1·MSFT 2020-09-18 → 2022-01-10 best mark $64,609.24, final $42,692.03 (giveback $21,917.21)
  - open at 2026-10-30: Growth·MSFT from 2026-08-04 marked $5,872.27
- `C24/C/pair DF2×GF3`: D1·MSFT 2022-09-19 → 2022-09-29 (maximum hold, 10 d) −$1,663.31; D1·MSFT 2022-01-24 → 2022-04-07 (maximum hold, 73 d) −$209.18; Growth·MSFT 2018-02-16 → 2018-10-25 (trend exit, 251 d) $6,709.73; Growth·MSFT 2024-10-31 → 2025-09-08 (trend exit, 312 d) $10,312.63; D1·MSFT 2023-09-26 → 2024-08-02 (trailing stop, 311 d) $21,999.41
  - largest giveback: D1·MSFT 2020-09-18 → 2022-01-10 best mark $64,006.61, final $40,920.17 (giveback $23,086.43)
  - open at 2026-10-30: Growth·MSFT from 2025-09-16 marked −$11,407.21
- `C24/C/pair DF3×GF3`: D1·MSFT 2022-09-20 → 2022-10-07 (maximum hold, 17 d) −$1,177.37; D1·MSFT 2022-01-24 → 2022-02-18 (maximum hold, 25 d) −$122.63; D1·MSFT 2022-10-13 → 2022-11-02 (trailing stop, 20 d) $1,325.52; D1·MSFT 2022-06-13 → 2022-08-30 (trailing stop, 78 d) $4,832.66; D1·MSFT 2022-11-03 → 2022-12-22 (trailing stop, 49 d) $5,809.34
  - largest giveback: D1·MSFT 2020-10-30 → 2022-01-06 best mark $62,258.91, final $42,617.81 (giveback $19,641.10)
  - open at 2026-10-30: Growth·MSFT from 2025-09-16 marked −$11,407.21

## G. D1 maximum-hold-window tail stress (standard §5.9; daily resolution; report-only)

Basis: loss of a $100,000 lot bought at each daily close and marked at the daily lows of the next H calendar days (H = the book’s maximum hold; family C: a declared 60-day bound; D: the extended bound); for a book with a protective stop, the lot exits at the stop or — gapped through — at the open, and the worst excess of the gap fill below the stop is reported; no interest or costs; DAILY resolution (labelled). Reference: pre-2016 MSFT daily (Yahoo Finance, 1986-03-13 → 2015-12-31, split-adjusted closes, not dividend-adjusted; disjoint from every door; it includes the 1987 crash, 2000–2002 and 2008) and, labelled in-sample stress, 2016-01-04 → 2024-12-31 (D24).

| Subject | D1 structure | Hold window (days) | Protective stop | Pre-2016 worst (date) | Pre-2016 p5 | Pre-2016 share beyond $35k | Worst gap through the stop | 2016–2024 worst (date) | 2016–2024 share beyond $35k |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `C19/C/pair DF1×GF1` | D1 | 59 (adaptive hold: the extended bound) | 13.9 % | −$19,821 (2000-04-11) | −$13,900 | 0.0 % | 5.9 % below the stop (2000-04-24) | −$16,759 (2024-07-05) | 0.0 % |
| `C21/C/pair DF3×GF1` | C1 | 60 (hold disabled: a declared 60-calendar-day bound) | 12.3 % | −$16,777 (2001-09-10) | −$12,300 | 0.0 % | 4.5 % below the stop (2001-09-21) | −$15,533 (2024-07-03) | 0.0 % |
| `C23/C/pair DF1×GF3` | B1 | 11 (calendar maximum hold) | 12.1 % | −$16,524 (2000-04-18) | −$10,914 | 0.0 % | 4.4 % below the stop (2000-04-24) | −$14,654 (2020-02-21) | 0.0 % |
| `C24/C/pair DF1×GF1` | D1 | 34 (adaptive hold: the extended bound) | 14.8 % | −$19,821 (2000-04-11) | −$14,800 | 0.0 % | 5.0 % below the stop (2000-04-24) | −$17,766 (2020-02-14) | 0.0 % |
| `C24/C/pair DF2×GF3` | D1 | 58 (adaptive hold: the extended bound) | 14.1 % | −$19,821 (2000-04-11) | −$14,100 | 0.0 % | 5.7 % below the stop (2000-04-24) | −$17,113 (2020-02-07) | 0.0 % |
| `C24/C/pair DF3×GF3` | B0 | 15 (calendar maximum hold) | 11.3 % | −$16,524 (2000-04-18) | −$11,300 | 0.0 % | 5.2 % below the stop (2000-04-24) | −$12,749 (2020-03-02) | 0.0 % |

## H. Small (0.5×) and wide (1.5×) neighbourhood families of the finalists (D24; non-official GPU; report-only)

| Finalist | Family | Draws | Median / p10 net | p90 / p95 / worst DD | Worst-10 % mean DD | Breaches (share; Wilson 95 %) |
|---|---:|---:|---:|---:|---:|---:|
| `C24/C/pair DF1×GF1` | small | 128 | $214,344 / $160,735 | $30,184 / $30,679 / $32,092 | $30,915 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/C/pair DF1×GF1` | wide | 128 | $177,895 / $140,907 | $32,191 / $35,815 / $47,052 | $37,836 | 7 (5.5 %; 2.7 %–10.9 %) |
| `C24/C/pair DF2×GF3` | small | 128 | $220,540 / $212,845 | $32,317 / $33,487 / $34,257 | $33,264 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/C/pair DF2×GF3` | wide | 128 | $200,386 / $166,628 | $33,246 / $34,515 / $60,135 | $40,277 | 6 (4.7 %; 2.2 %–9.8 %) |
| `C24/C/pair DF3×GF3` | small | 128 | $214,099 / $206,224 | $25,677 / $26,167 / $26,818 | $26,202 | 0 (0.0 %; 0.0 %–2.9 %) |
| `C24/C/pair DF3×GF3` | wide | 128 | $192,704 / $166,287 | $29,519 / $30,807 / $60,180 | $40,661 | 5 (3.9 %; 1.7 %–8.8 %) |

## I. Standard §5.9 exposure of the fold primaries (training evidence, then the next slice; labelled)

| Cutoff | Primary | Training net | Open-lot share | Largest open lot at the cutoff | Its outcome on the next slice | Training lot MAE median / p90 / worst | Next-slice MAE median / worst |
|---|---:|---:|---:|---:|---:|---:|---:|
| C19 | `C19/C/pair DF1×GF1` | $139,893 | 30.4 % | Growth·MSFT from 2018-12-20: unrealized $42,546 (market value 1.427× the lot's principal) | trend exit 2020-03-13: lot net $44,343 at the cutoff (partial exits included) → final $33,100; change on the slice −$11,243 | −$801 / −$3,430 / −$5,581 | −$5,465 / −$6,604 |
| C21 | `C21/C/pair DF3×GF1` | $187,654 | 20.1 % | Growth·MSFT from 2020-10-13: unrealized $37,719 (market value 1.511× the lot's principal) | trend exit 2022-01-12: lot net $37,719 at the cutoff (partial exits included) → final $28,886; change on the slice −$8,833 | −$2,721 / −$10,092 / −$14,648 | −$10,062 / −$15,799 |
| C23 | `C23/C/pair DF1×GF3` | $242,384 | 6.0 % | D1·MSFT from 2023-10-02: unrealized $14,573 (market value 1.172× the lot's principal) | trailing stop 2024-07-31: lot net $14,573 at the cutoff (partial exits included) → final $20,025; change on the slice $5,452 | −$2,578 / −$5,614 / −$6,948 | −$1,803 / −$1,803 |
| C24 | `C24/C/pair DF1×GF1` | $240,495 | 1.6 % | D1·MSFT from 2024-08-05: unrealized $3,860 (market value 1.083× the lot's principal) | buffered intraday loss 2025-02-03: lot net $3,860 at the cutoff (partial exits included) → final −$368; change on the slice −$4,228 | −$4,243 / −$8,966 / −$17,342 | −$1,405 / −$9,479 |

