# ROBUSTNESS_AND_RISK — P9-MSFT (brief Phase 6; PROTOCOL.md §15–§17)

Everything here is **report-only**. It was computed from the sealed records or by the non-official diagnostics after the
sealed outcome, and none of it is a selection, qualification or validation input.

**Basis.** Dollars are in the fixed $100,000 allocation. "Development" means the C24 centre on D24, 2016-01-04 →
2024-12-31. "Validation" means 2025-01-02 → 2026-10-30 on FULL: retrospective, previously examined history. Every
drawdown is the strict minute tracker of the marked net. The per-arm figures and every finalist are in the arm reports,
sections E–I; this document draws the comparisons across arms.

## 1. Drawdown composition: giving back gains versus losing principal

The risk-envelope metrics are defined in `src/risk-envelope/policy.ts`:
- **Marked DD** is the conventional drawdown and includes gains given back by open lots.
- **Banked DD** is the fall below the best realized (banked) level.
- **Principal loss** is the deepest any single funded lot went below its entry principal.

The gap between marked DD and banked DD is giveback of unrealized gains.

| Primary (C24) | Marked DD (dev.) | Banked DD (dev.) | Principal loss (dev.) | Giveback share of marked DD | Largest single-lot giveback | Whole-run marked DD (2016–2026) |
|---|---:|---:|---:|---:|---|---:|
| D `D.D1/R108#1` | $28,924 | $7,007 | $7,007 | 76 % | $21,917 (D1 2020-09-18 → 2022-01-10, closed +$42,692) | $28,924 |
| G `G.h0.s1/R103#1` | $26,480 | $17,342 | $17,342 | 35 % | $18,545 (Growth 2020-03-16 → 09-08, closed +$42,521) | $31,532 |
| C `DF1×GF1` | $28,924 | $17,342 | $17,342 | 40 % | $21,917 (its D1 side, as D) | $28,924 |
| J `J.D1.h0.s1/R104#1` | $30,472 | $6,892 | $5,184 | 77 % | $22,385 (Growth 2016-07-13 → 2018-10-31, closed +$69,942) | $30,472 |
| S `S.C24F1.h2.s0/R105#1` | $32,761 | $7,007 | $7,007 | 79 % | $23,435 (Growth 2016-06-24 → 2018-10-31, closed +$84,641) | $32,761 |
| New L0 on MSFT (D control) | $19,078 | $9,679 | $5,954 | 49 % | — | $21,234 |
| N/original on MSFT (D control) | $13,257 | $5,510 | $5,510 | 58 % | — | $22,665 |

- **In development, the searched primaries' drawdowns are mostly giveback.** D, J and S never had a lot more than
  $5,200–$7,000 underwater. Their $29k–$33k drawdowns come from long-held lots that rose far above entry and fell back
  before their trailing exits.
- **Out of sample the composition changed.** The 2022–2023 fold breaches were mostly realized principal losses: D's
  twelve stop-outs, DF3's three lots of −$12,659 to −$15,799, and J's −$29,214 lot (`CHRONOLOGICAL_VALIDATION.md` §2). The
  development profile is not the risk profile that showed up in the folds.
- The G-family primaries carry a $17,342 principal loss (a Growth lot's worst mark) and are less giveback-dominated.

## 2. Neighbourhood distributions (confirmation family, 3 × 128 draws, development)

| Primary | Centre net | Conf. median | Conf. p10 | Conf. robust | Conf. p90 / p95 DD | Worst-10 % mean DD | Worst DD | Breach share | Small (0.5×) / wide (1.5×) breach share |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| D | $165,257 | $92,158 | $47,409 | $69,784 | $29,909 / $30,312 | $30,376 | $31,844 | 0.0 % | 0.0 % / 0.0 % |
| G | $208,006 | $166,859 | $135,670 | $151,264 | $29,809 / $31,006 | $31,568 | $38,110 | 0.8 % | 0.0 % / 6.3 % |
| C | $240,495 | $185,775 | $150,214 | $167,994 | $31,247 / $32,137 | $32,683 | $40,705 | 0.8 % | 0.0 % / 5.5 % |
| J | $267,631 | $145,693 | $87,339 | $116,516 | $33,559 / $35,873 | $36,773 | $46,108 | **6.5 %** | **8.6 % / 14.1 %** |
| S | $290,956 | $179,388 | $128,385 | $153,887 | $32,414 / $33,421 | $34,092 | $40,032 | 2.1 % | 0.0 % / 8.6 % |

- The centres sit at the top of their regions. Every confirmation median is 20–46 % below its centre: D −44 %, J −46 %, S
  −38 %, G −20 %, C −23 %.
- J's region is the least safe: its p95 DD already exceeds the ceiling, and 14.1 % of the wide family breaches.
- **In the folds the same kind of region failed wholesale.** On the 2022–2023 slice, 60.5–100 % of each fold primary's
  training draws breached the ceiling, against 2.7–7.4 % on training (`CHRONOLOGICAL_VALIDATION.md` §2). Training
  neighbourhoods measured robustness to parameter perturbation, not to a regime change.
- In the validation, the D, G, C and J neighbourhoods had no breach. S's had 4 of 256 (1.6 %).

## 3. Costs, financing and slippage

**Gross → interest → costs → net** (development):

| Primary | Gross | Interest (11 % simple) | Costs (5 bps) | Net | Interest share of gross |
|---|---:|---:|---:|---:|---:|
| D | $208,108 | $42,101 | $750 | $165,257 | 20.2 % |
| G | $280,415 | $71,569 | $840 | $208,006 | 25.5 % |
| C | $322,919 | $81,317 | $1,107 | $240,495 | 25.2 % |
| J | $348,402 | $79,551 | $1,220 | $267,631 | 22.8 % |
| S | $370,858 | $78,771 | $1,131 | $290,956 | 21.2 % |

Financing is the dominant friction: 20–26 % of gross, against under 0.5 % for costs. It scales with occupancy (D 42.8 %
of sessions funded; C, J and S 80–82 %).

**Sensitivity** (net / DD):

| Primary | Dev. 10 bps | Dev. 20 bps | Dev. 14 % interest | Dev. stop slippage +25 bps | Dev. next-open stops | Val. 20 bps | Val. 14 % interest |
|---|---:|---:|---:|---:|---:|---:|---:|
| D | $164,488 / $29,039 | $162,857 / $29,268 | $153,931 | $163,510 | $165,102 | −$5,238 | −$3,894 |
| G | $207,026 / $26,576 | $205,071 / $26,767 | $188,487 | $207,474 | $208,006 | −$10,004 | −$11,180 |
| C | $239,312 / $29,039 | $236,853 / $29,268 | $218,474 | $239,087 | $240,395 | −$4,131 | −$15,074 |
| J | $266,238 / $30,473 | $261,126 / $30,475 | $245,935 | $265,526 | $267,567 | +$40,999 | +$41,913 |
| S | $289,725 / $32,756 | $287,171 / $32,747 | $269,629 | $289,113 | $290,802 | **−$2,854** | +$3,724 |

- **No development conclusion depends on costs or slippage.**
- **In the validation, S's gain does not survive 20 bps.**
- The 14 % interest runs take slightly different paths (the drawdowns differ), so they are not a pure cost add-on.

## 4. Gaps and the tail (standard §5.9)

- **Realized gaps.** J's development has an initial-stop gap (Growth 2018-11-16, −$5,184) and a trailing-stop gap (D1
  2020-03-12, −$2,501). D, C and S have one trailing-stop gap exit, a winner (+$4,839, 2022-11-04). In the folds, D's
  2022 slice had two gap-throughs (−$5,348 and −$7,091) and a carried-in one (−$6,345), and DF3 one (−$15,799).
- **Maximum-hold-window tail stress** (daily, a $100,000 lot at every close, marked at the next H days' lows). On the
  disjoint pre-2016 MSFT history (1986–2015: the 1987 crash, 2000–2002, 2008), the C24 primaries' D1 books lose at most
  $19,821–$24,491. No entry exceeds $35,000 (share 0.0 %), and the worst gap through a protective stop is 5.0–6.0 % below
  the stop (2000-04-24). In-sample (2016–2024) the worst is −$17,766 to −$20,686.
- **Families without a protective stop are exposed.** Their worst pre-2016 windows reach −$47,163 to −$52,848 in October
  1987 (fold primaries, role holders and the New L0 control with family A; arm reports §G).

## 5. Annual and episode concentration (development 2016–2024)

| Primary | 2016–2019 | 2020 | 2021 | 2022 | 2023 | 2024 | Top year share | 2020–2021 share | Episodes | Top episode share |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| D | $0 | $59,601 | $46,887 | −$5,820 | $54,942 | $9,646 | 36.1 % | 64.4 % | 3 | 55.7 % |
| G | $78,672 | $57,536 | $43,367 | −$10,939 | $32,905 | $6,465 | 27.7 % | 48.5 % | 6 | 24.2 % |
| C | $78,672 | $64,074 | $46,887 | −$5,820 | $46,356 | $10,325 | 26.6 % | 46.1 % | 5 | 35.3 % |
| J | $106,544 | $60,465 | $44,471 | −$9,012 | $56,279 | $8,885 | 22.6 % | 39.2 % | 7 | 26.1 % |
| S | $113,779 | $71,521 | $46,887 | −$5,820 | $54,942 | $9,646 | 24.6 % | 40.7 % | 5 | 31.6 % |

- **Every primary's only losing development year is 2022, and every one is concentrated in 2020–2021** (39–64 %).
- D earned nothing before 2020, and its entire result rests on 3 episodes. That is why it fails ES1–ES3.
- The validation repeats the pattern: 2025 was a losing year for every primary (−$260 to −$14,843). J's and S's 2026 gains
  rest largely on lots entered in mid-2026 that were still open at the last close (§7).

## 6. Contribution and displacement (combined arms; causal removals on the development centre)

| Primary | Both books | Without D1 (Growth only) | Without Growth (D1 only) | Booked D1 / Growth | Refusals by the occupant (2016–2026 replay) |
|---|---:|---:|---:|---:|---|
| C `DF1×GF1` | $240,495 / $28,924 | $208,006 / $26,480 | $165,257 / $28,924 | $92,031 / $148,464 | D1 refused ← Growth 2; Growth refused ← D1 3 |
| J `J.D1.h0.s1/R104#1` | $267,631 / $30,472 | $117,401 / $30,472 | $148,330 / $25,640 | $148,330 / $119,301 | Growth refused ← D1 1 |
| S `S.C24F1.h2.s0/R105#1` | $290,956 / $32,761 | $138,103 / **$36,317** | $165,257 / $28,924 | $165,257 / $125,699 | Growth refused ← D1 19 |

- In C, the combination earns more than either book alone but **less than their sum**: D1 alone earns $165,257 and
  books only $92,031 when paired. The two books displace each other in the one slot.
- In S, the Growth book searched beside the frozen D1 would breach the ceiling on its own ($36,317). It is acceptable
  only because D1 occupies the slot first.
- In J, both books contribute, but the pair's DD equals the Growth-only DD.

## 7. Open lots at the end of the data

J's and S's validation results are marked, not realized.
- J's open D1 lot (entered 2026-06-18) is +$33,635 at 2026-10-30, about 81 % of its +$41,699.
- S's open Growth lot (entered 2026-07-31) is +$13,183, more than its +$5,077.
- G and C hold the same open Growth lot (entered 2026-08-04), marked +$5,872.

Any decision that relied on these figures would be relying on unrealized marks at an arbitrary data end.

## 8. Dividends (price-only convention)

No dividend is credited to a trading lot (A9; the strategies' convention). The figures below are what the funded lots
would have received as holders of record. They come from the independent Yahoo series: 43 ex-dates, $6.13 per share in
the validation window. The 2025–2026 part was fetched only after the sealed validation.

| Primary | Development dividends entitled | Validation dividends entitled |
|---|---:|---:|
| D | $4,277 | $0 |
| G | $10,612 | $732 |
| C | $11,776 | $544 |
| J | $13,419 | $491 |
| S | $13,200 | $753 |

Dividends are small against the nets: at most 5.1 % of development net (G). **In the validation they are under $800 for
every primary and change no V1 result:** D, G and C remain negative.
