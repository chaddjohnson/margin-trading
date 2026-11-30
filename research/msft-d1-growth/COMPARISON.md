# COMPARISON — P9-MSFT: D1 alone, Growth alone, fixed combination, joint and sequential (brief Phase 6)

**Report-only.** No figure here selected, ranked or qualified anything. Selection used NL0's original rule on development
evidence only (PROTOCOL.md §10), and the outcome is sealed (`results/outcome.json`).

**Basis.**
- One $100,000 slot, 5 bps per side, 11 % simple interest and calendar-day holds.
- Price-only convention: no dividend is credited to a trading lot.
- Strict minute drawdowns of the marked net, in dollars of the allocation. The $35,000 ceiling applies to every DD.
- Development is the C24 centre, 2016-01-04 → 2024-12-31. The validation is 2025-01-02 → 2026-10-30, run once on FULL:
  retrospective, previously examined history.
- The chronology chains each arm's fold primaries C19 → 2020–2021, C21 → 2022–2023 and C23 → 2024.

## 1. The comparison table

| Arm (C24 primary) | Dev. net / DD | Conf. robust / p90 DD | Lots (D1 + Growth) | ES1–ES3 | Sequential 2020–2024 net / DD | Validation P&L / reset DD | Whole-run net / DD | Outcome label |
|---|---:|---:|---:|:---:|---:|---:|---:|---|
| **D** D1 alone `D.D1/R108#1` | $165,257 / $28,924 | $69,784 / $29,909 | 7 (7 + 0) | ✗✗✗ | −$26,145 / **$76,766** | −$4,908 / $11,937 | $160,349 / $28,924 | dev.-qualified; no chronological support; V1 fails; insufficient evidence |
| **G** Growth alone `G.h0.s1/R103#1` | $208,006 / $26,480 | $151,264 / $29,809 | 7 (0 + 7) | ✗✓✓ | +$2,542 / **$74,057** | −$8,971 / $21,227 | $199,035 / $31,532 | dev.-qualified; no chronological support; V1 fails; insufficient evidence (ES1) |
| **C** fixed pair `DF1×GF1` | $240,495 / $28,924 | $167,994 / $31,247 | 10 (5 + 5) | ✓✓✓ | −$22,911 / **$84,784** | −$3,037 / $21,906 | $237,458 / $28,924 | dev.-qualified; no chronological support; V1 fails |
| **J** joint `J.D1.h0.s1/R104#1` | $267,631 / $30,472 | $116,516 / $33,559 | 11 (8 + 3) | ✓✓✓ | +$89,749 / **$56,076** | **+$41,699** / $22,568 | $309,329 / $30,472 | **development-qualified without chronological support** (passes V1–V3) |
| **S** sequential `S.C24F1.h2.s0/R105#1` | $290,956 / $32,761 | $153,887 / $32,414 | 10 (7 + 3) | ✓✓✓ | −$7,727 / **$85,176** | **+$5,077** / $23,661 | $296,033 / $32,761 | **development-qualified without chronological support** (passes V1–V3) |
| Control: New L0 on MSFT (D) | $30,917 / $19,078 | — / $19,132 | 5 | — | +$30,917 (D)\* | +$32,927 / $20,096 | $63,844 / $21,234 | external control (descriptive) |
| Control: N/original on MSFT (D) | $34,666 / $13,257 | — / $19,350 | 6 | — | +$34,666 (D)\* | +$31,296 / $21,021 | $65,962 / $22,665 | external control |
| Control: New L0 on MSFT (J) | $66,706 / $19,078 | — / $26,538 | 13 | — | +$50,775 (J)\* | +$44,682 / $20,096 | $111,388 / $20,096 | external control |
| Control: N/original on MSFT (J) | $67,155 / $16,136 | — / $26,968 | 15 | — | +$55,309 (J)\* | +$43,123 / $21,021 | $110,278 / $21,021 | external control |

\* Controls are single fixed vectors, not selection procedures. Their figures are the projected books' development or
2020–2024 results (`CHRONOLOGICAL_VALIDATION.md` §3), not a sequential verdict. They were chosen with this history in view
and are not independent evidence.

**Reading.**
- **Development rewards combining the books.** Centre net rises from $165k (D1) and $208k (Growth) to $240k–$291k
  (C, J, S), at drawdowns of $26k–$33k.
- **The chronology rewards none of it.** All five sequential procedures breach the ceiling, in 2022–2023 where every arm
  breached. Only J's is net positive, and that comes from 2020–2021.
- **The validation splits the arms.** D, G and C lose, J gains (mostly on an open lot) and S gains thinly.
- **The fixed external controls**, at a fifth to a quarter of the development nets, stay inside the ceiling on every
  window shown, including 2022–2023.

## 1b. Trades, occupancy, tails and seed stability (C24 primaries)

Lot-level figures come from the CPU reference replay of each primary on FULL with the 2024-12-31 boundary (2016–2026,
report-only; gate E4: CPU = GPU). Occupancy is shown for development and for the full replay.

| Primary | Lots dev. / full | Lots per dev. year | Win rate (full) | Median / max days held | Occupancy dev. / full | Worst marked lot (principal loss) | Realized gap exits (development) | Worst gap through the D1 stop, pre-2016 tail | Seed spread of the arm at C24 |
|---|---:|---:|---:|---:|---:|---:|---|---|---:|
| D | 7 / 8 | 0.8 | 62.5 % | 173.5 / 479 | 42.8 % / 36.8 % | −$7,007 | 1 (a trailing-stop gap, +$4,839) | 5.0 % below a 14.8 % stop | 33 % |
| G | 7 / 11 | 0.8 | 80.0 % | 176 / 552 | 72.6 % / 67.1 % | −$17,342 | none | — (no D1 book) | 36 % |
| C | 10 / 14 | 1.1 | 69.2 % | 179 / 552 | 82.4 % / 75.7 % | −$17,342 | 1 (+$4,839) | 5.0 % below 14.8 % | fixed pair |
| J | 11 / 13 | 1.2 | 66.7 % | 171 / 840 | 80.9 % / 72.9 % | −$8,048 | 2 (Growth initial-stop gap −$5,184, 2018-11-16; D1 trailing-stop gap −$2,501, 2020-03-12) | 6.0 % below 18.5 % | 25 % |
| S | 10 / 14 | 1.1 | 61.5 % | 173.5 / 859 | 80.0 % / 75.0 % | −$7,325 | 1 (+$4,839) | 5.0 % below 14.8 % | 10 %† |

† S's primary sits in its arm's widest cell, `S.C24F1.h2.s0`: the best feasible centre nets of its replicates range
$217,089 / $253,746 / $263,625 (min / median / max).

- These are **low-turnover, long-hold** profiles: about one lot a year, held for about six months at the median, with the
  slot funded three quarters of the time in the combined arms.
- A stop level is not an execution-price cap. Gaps took the pre-2016 tail fills 5–6 % below the stop. In-sample they
  turned a −$5,100 stop into −$7,091 (D, 2022), and one DF3 lot into −$15,799 (2022).
- The searched profiles' largest single-lot exposures are long-held positions. The worst losing positions in the folds
  were G's 2022 Growth lot (marked −$35,231 at its worst, while open) and J's 2022 D1 lot (closed −$29,214 at its
  protective stop).

## 1c. Lookahead and data limitations

- **Causality.** Every door is a byte-prefix of the next. Gate E6(c) showed identical boundary equity and funded lots up to
  each cutoff across D19 → D24 (136 configurations, 0 differences). The FULL door was opened once for the official
  validation, after the frozen selection.
- **The 2025–2026 window is previously examined history**, examined by many studies of the program, never a pristine
  holdout. The external controls were chosen with it in view.
- **Data.** These are Alpaca SIP regular-session minute bars. The 2020-03-18 closing-print proxy (1.42 % from Yahoo) is
  disclosed, not repaired. 115 development minutes are missing (0.01 %), and six intra-session gaps are kept as recorded.
  There was no split in the window (`MSFT_DATA_AUDIT.md`).
- **One security, one slot.** MSFT alone in a $100,000 slot with 11 % simple financing. Results do not transfer to other
  securities, sizes or financing.
- **Corporate actions and distributions.** MSFT had no split in 2016–2026. It paid 43 quarterly dividends, which the
  price-only convention ignores (§3 and `ROBUSTNESS_AND_RISK.md` §8). The effect is under $800 per primary in the
  validation.

## 2. Materiality decisions (the outcome's frozen development comparisons, PROTOCOL.md §12.3)

Bands: type P needs centre net ≥ B + $10,000, robust ≥ B + $5,000, centre DD ≤ B + $2,500 and p90 ≤ B + $2,500. Type R
needs p90 ≤ B − $2,500, centre DD ≤ B + $2,500, net ≥ B − $2,500 and robust ≥ B − $2,500. "Replicated" means qualified
members of K from ≥ 2 replicate numbers meet the same type. B is the better standalone primary, **G** (higher centre net).

| K vs B | Δ centre net | Δ robust | Δ centre DD | Δ p90 DD | Type | Replicated | Decision |
|---|---:|---:|---:|---:|:---:|---|---|
| C vs G | +$32,489 | +$16,730 | +$2,444 | +$1,439 | P | not applicable (fixed pairs: no seeds) | **material** (single pair) |
| J vs G | +$59,625 | −$34,748 | +$3,992 | +$3,750 | — | — | not material (robust and DD outside the bands) |
| S vs G | +$82,951 | +$2,622 | +$6,281 | +$2,605 | — | — | not material (centre DD and p90 outside the bands) |
| J vs S | −$23,325 | −$37,371 | −$2,289 | +$1,145 | — | — | not material |
| S vs J | +$23,325 | +$37,371 | +$2,289 | −$1,145 | P | **yes** (8 replicates: R101–R108) | **material, replicated** |

**Against the corresponding fixed combination (report-only; not part of the frozen determination).** The frozen rule
compares the combined arms with the better standalone primary and J with S. Applying the same bands to J and S against
C's primary `DF1×GF1`:
- J − C: centre net +$27,136, robust −$51,478, centre DD +$1,547, p90 +$2,312. **Not material.**
- S − C: centre net +$50,461, robust −$14,108, centre DD +$3,837, p90 +$1,167. **Not material** (the centre DD exceeds
  the band).

Searching the two books jointly or in sequence bought no material development improvement over pairing the two
standalone finalists.

**What the materiality decisions do not mean.** They compare development centres on one historical path. A single
historical pair never proves an architecture superior (standard §3.4). The repeated evidence is the chronology, and there
every architecture failed. The development-only C > G and S > J decisions carry no weight towards a candidate.

## 3. Buy-and-hold under equivalent financing (report-only; `reports/diagnostics/buy-and-hold.json`)

Two buy-and-hold controls are shown:
- **Whole history:** $100,000 of MSFT bought at the 2016-01-04 open (+5 bps), held to 2026-10-30, financed at 11 % simple
  (the strategies' convention), or unfinanced.
- **Exposure-normalized "fresh lot":** a new $100,000 bought at the first open of each fold slice and of the validation,
  held to the window's end, interest from that day. This puts it at the scale of one strategy lot.

| Window | Financed whole-history P&L / DD | Fresh financed lot: P&L / DD | Fresh lot unfinanced: P&L / DD | Searched primaries in the window (range) |
|---|---:|---:|---:|---|
| Development 2016–2024 | $575,502 / **$260,397** | — | — | $165k–$291k / $26k–$33k |
| 2020–2021 (C19 slice) | — | +$89,919 / **$37,492** | +$111,889 / $36,257 | −$2,995 … +$89,479 / $30,032 … $47,430 |
| 2022–2023 (C21 slice) | — | −$9,713 / **$46,180** | +$12,137 / $36,876 | −$52,205 … +$1,690 / $44,378 … $82,729 |
| 2024 (C23 slice) | — | +$1,712 / $22,895 | +$12,682 / $21,960 | −$1,221 … +$7,374 / $16,568 … $19,431 |
| Validation 2025–2026 | $164,821 / **$380,598** (from the 2024 close) | +$2,515 / **$56,260** | +$22,586 / $47,705 | −$8,971 … +$41,699 / $11,937 … $23,661 |
| Full 2016–2026 | $740,323 / $380,598 | — | — | $160k–$309k / $28.9k–$32.8k |

- **Whole-history buy-and-hold is not comparable risk.** Its marked DD is 2.6× the allocation in development and 3.8×
  over the full history, because the position compounds to several times the $100,000 principal.
- **The fresh-lot control is the like-for-like benchmark:** one fully financed $100,000 MSFT lot per window. It
  **breaches the ceiling in three of the four windows** (2020–2021, 2022–2023 and the validation), and loses −$9,713 in
  2022–2023 after financing.
- The searched strategies' value proposition is therefore drawdown control at similar exposure.
  - In 2022–2023, three of the five fold primaries (D, C and S) did worse than simply holding the financed lot on both
    P&L and drawdown. G (−$1,688 / $44,378) did better on both. J (+$1,690) did better on P&L, but with a larger
    drawdown ($51,682).
  - In the validation, D, G and C earned less than the fresh lot, but at less than half its drawdown.
- **Dividends** (independent series; never credited to the strategies) add $35,792 to the financed whole-history P&L
  in development ($611,294 with dividends held as cash) and $11,269 in the validation ($176,090). The funded lots of the
  primaries would have been entitled to $4,277–$13,419 in development and at most $753 in the validation
  (`ROBUSTNESS_AND_RISK.md` §8).

## 4. The rest of the brief's comparison items (detail in `ROBUSTNESS_AND_RISK.md`)

| Item | Where | Finding in one line |
|---|---|---|
| Gross / interest / cost decomposition | R&R §3 | interest is 20–26 % of gross for every primary; costs < 0.5 % |
| Giveback separately from principal loss | R&R §1 | development DDs are 35–79 % giveback; the 2022–2023 fold losses were realized principal |
| Neighbourhood quantiles | R&R §2 | confirmation medians are 20–46 % below the centres; J's p95 DD is above the ceiling |
| Contribution and displacement | R&R §6 | C earns less than the sum of its books; S's Growth book alone breaches; J's pair DD = its Growth DD |
| Episodes and annual concentration | R&R §5 | every primary's only losing development year is 2022; 39–64 % of each net is 2020–2021 |
| Financing and slippage sensitivity | R&R §3 | no development conclusion changes; S's validation gain turns negative at 20 bps |
| Dividends | R&R §8, §3 above | under $800 per primary in the validation; changes no V1 result |
