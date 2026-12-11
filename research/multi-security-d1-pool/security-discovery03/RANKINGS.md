# MSD1-SD03 — complete ranked results of the eleven securities

> **Evidence category:** formal historical research on the development window 2016-01-04 → 2024-12-31, under the owner's
> P1 continuation (AM1). **Conditional, discovery-informed chronological evidence:** the universe came from SD02's
> full-history raw-price discovery. Nothing here is validation or deployment qualification, and the study stops at Gate D2.
>
> **Sources:** the sealed selections and chronology, `analysis/rankings.json` (analyze.ts) and `analysis/tables.md`. All
> are verified with 0 differences (`VERIFY.md` §6). Corrected fields follow errata E1 and E2 (`AMENDMENTS.md` AM2).
> The stop-time version of this file (universe, SD02 ranks and eligibility only) is at commit `dcc5e16e`.

## 1. The eleven securities — complete numbered list

Every name is listed. **No name abstained** at any cutoff (C19, C21, C23, C24). Each has a qualified C24 bank of 4–5
distinct members. **No name is deployment-qualified**; the study stops at Gate D2.

| # | Symbol | Robust-net rank | Nominal-net rank | Chronological rank | Risk-qualified rank | SD02 rank | Status |
|---|---|---:|---:|---:|---:|---:|---|
| 1 | DE | 1 | 1 | 1 | — (fails $35k) | 1 | qualified bank (4). Fold-leader chain: legacy and strict three-cap support. Fails the $35k flag (conf. p90 DD $35,332). |
| 2 | XBI | 2 | 2 | 8 | 1 | 52 | qualified bank (4). **No chronological support** (chain −$21,523; DD $59,542). |
| 3 | GDX | 3 | 3 | 5 | 2 | 5 | qualified bank (5). **No support** (chain +$29,042 but DD $64,702 > $40k). |
| 4 | XME | 4 | 4 | 3 | 3 | 15 | qualified bank (4). **No support** (chain +$60,174 but DD $46,552 > $40k). |
| 5 | SLV | 5 | 5 | 6 | 4 | 22 | qualified bank (5). **No support** (chain +$76; DD $59,527). |
| 6 | KBE | 6 | 6 | 4 | 5 | 29 | qualified bank (4). **No support** (chain +$46,007; DD $53,431). |
| 7 | ITB | 7 | 7 | 10 | — (fails $35k) | 60 | qualified bank (5). **No support** (chain −$26,366). Fails the $35k flag (conf. p90 DD $37,870). |
| 8 | IBB | 8 | 8 | 7 | 6 | 8 | qualified bank (5). **No support** (chain −$684). |
| 9 | XLB | 9 | 9 | 11 | 7 | 11 | qualified bank (5). **No support** (chain −$31,916). |
| 10 | EWA | 10 | 10 | 2 | 8 | 10 | qualified bank (5). Fold-leader chain: legacy and strict three-cap support, but **marginal** (chain net +$115.89). |
| 11 | XLV | 11 | 11 | 9 | 9 | 23 | qualified bank (5). **No support** (chain −$25,110). |

### 1.1 The four rankings, separately

- **Robust-net (training) ranking** (C24 robust leader R = ½ selection P50 + ½ selection P10, training door D24):
  1 DE $180,071 · 2 XBI $173,069 · 3 GDX $172,055 · 4 XME $169,815 · 5 SLV $148,472 · 6 KBE $139,707 · 7 ITB $133,684 ·
  8 IBB $105,341 · 9 XLB $97,781 · 10 EWA $81,610 · 11 XLV $59,674.
- **Nominal-net ranking** (C24 leader centre net, report-only):
  1 DE $187,294 · 2 XBI $181,870 · 3 GDX $180,059 · 4 XME $173,153 · 5 SLV $169,339 · 6 KBE $155,164 · 7 ITB $155,072 ·
  8 IBB $122,092 · 9 XLB $102,345 · 10 EWA $85,091 · 11 XLV $61,221. This is the same order as the robust ranking.
- **Chronological ranking** (fold leaders C19 → C21 → C23 chained under the legacy convention; strict three-cap support
  first, then the chained net):
  1 DE (three-cap; +$64,330) · 2 EWA (three-cap; +$116) · 3 XME (+$60,174) · 4 KBE (+$46,007) · 5 GDX (+$29,042) ·
  6 SLV (+$76) · 7 IBB (−$684) · 8 XBI (−$21,523) · 9 XLV (−$25,110) · 10 ITB (−$26,366) · 11 XLB (−$31,916).
  Only DE and EWA have support (legacy and strict). The others fail on the net (≤ 0) or on the chained marked DD (> $40k).
- **Risk-qualified ranking** (the robust ranking among names whose C24 leader passes the $35,000 secondary flag):
  1 XBI · 2 GDX · 3 XME · 4 SLV · 5 KBE · 6 IBB · 7 XLB · 8 EWA · 9 XLV. DE and ITB fail the flag.
- **Uncertainty:** the selection P10–P50 spread of the C24 leaders runs from $2,745 (XLV) to $24,135 (GDX), and the
  confirmation P10 is within 5 % of the selection P10 for every leader (largest gap IBB −4.9 %; §2, T3). These are neighbourhood statistics on the
  training door. They are not out-of-sample uncertainty; the chronology is (§5).

### 1.2 Relationship to SD02's raw-price ranks (no retuning)

- **Robust-net vs SD02:** Spearman ρ = 0.16. The discovery screen barely predicted training profitability.
- **Chronology vs SD02:** ρ = 0.52.
- **Robust-net vs chronology:** ρ = 0.42.
- **Where SD02 predicted D1 well:** DE was first in both, and also first chronologically.
- **Where it failed:**
  - XBI (SD02 rank 52) was robust-net rank 2 but has no chronological support.
  - ITB (SD02 rank 60) was rank 7 with no support.
  - EWA (SD02 rank 10) was rank 10 in training yet second chronologically.

SD02's ranks are used exactly as sealed (`security-discovery02/results/scores/rankings.csv`, sha256 `53178608…`).

## 2. C24 robust leaders — net, risk, activity and robustness

The C24 bank is the frozen output of the training-only search on 2016-01-04 → 2024-12-31. Its historical profitability is
**in-sample** and distinct from the causal fold chain (§5).

## T2. C24 robust leader — development-window centre (2016-01-04 → 2024-12-31; CPU-reconciled)

| Symbol | Cell | Cap | Emergency | Net | Interest | Costs | Marked DD | Banked DD (liq.) | Realized-equity DD | Worst PL (liq.) | Worst MAE | Trades | W/L | Cap exits (E2) | Emergency exits | Hold mean / median / max (cal. days) | Occupied sessions | Net / occupied session | Win / loss years | Top trade share | Top-3 share | Best year share |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | D.A1 | OFF | OFF | $187,294.00 | $20,794.52 | $1,104.10 | $31,716.91 | $12,746.32 | $1,389.68 | $12,702.64 | −$12,702.64 | 10 | 6/4 | 0 | 0 | 69 / 26.5 / 329 | 487 | $384.59 | 3/1 | 69 % | 88 % | 52 % |
| XBI | D.D1 | 120 d | OFF | $181,870.33 | $25,947.95 | $1,103.96 | $23,773.59 | $12,588.23 | $2,680.37 | $12,544.35 | −$12,544.35 | 10 | 6/4 | 5 | 0 | 86.1 / 104.5 / 122 | 596 | $305.15 | 5/2 | 36 % | 78 % | 55 % |
| GDX | D.C1 | 15 d | OFF | $180,058.86 | $19,739.73 | $4,799.95 | $20,051.25 | $18,161.93 | $14,807.73 | $13,116.99 | −$13,116.99 | 47 | 32/15 | 41 | 0 | 13.94 / 15 / 18 | 502 | $358.68 | 7/1 | 21 % | 49 % | 62 % |
| XME | D.C1 | 45 d | ON | $173,153.02 | $14,013.70 | $1,493.63 | $19,160.20 | $14,532.24 | $9,750.00 | $9,750.00 | −$9,750.00 | 14 | 11/3 | 9 | 3 | 33.21 / 45 / 47 | 340 | $509.27 | 3/0 | 22 % | 57 % | 44 % |
| SLV | D.B1 | 60 d | ON | $169,339.14 | $24,320.55 | $1,948.08 | $17,614.27 | $4,524.59 | $3,972.20 | $3,972.20 | −$3,972.20 | 19 | 12/6 | 11 | 0 | 42.47 / 60 / 62 | 569 | $297.61 | 6/1 | 24 % | 52 % | 26 % |
| KBE | D.B1 | 180 d | ON | $155,163.59 | $30,769.86 | $993.01 | $22,276.43 | $14,182.38 | $11,835.64 | $6,510.75 | −$6,510.75 | 9 | 5/4 | 5 | 0 | 113.44 / 180 / 182 | 707 | $219.47 | 6/2 | 38 % | 84 % | 31 % |
| ITB | D.B1 | 180 d | OFF | $155,071.66 | $24,832.88 | $1,390.00 | $31,221.67 | $15,607.31 | $11,648.78 | $6,005.21 | −$6,005.21 | 13 | 5/8 | 3 | 0 | 63.38 / 32 / 182 | 579 | $267.83 | 5/0 | 68 % | 105 % | 69 % |
| IBB | D.A1 | 60 d | ON | $122,091.77 | $16,364.38 | $1,169.26 | $11,991.73 | $6,386.24 | $2,089.41 | $6,339.35 | −$6,339.35 | 11 | 10/1 | 6 | 0 | 49.36 / 60 / 62 | 385 | $317.12 | 5/0 | 22 % | 55 % | 29 % |
| XLB | D.D1 | 90 d | OFF | $102,344.90 | $22,421.92 | $962.41 | $19,327.45 | $12,658.03 | $328.38 | $12,614.17 | −$12,614.17 | 9 | 7/2 | 7 | 0 | 82.67 / 90 / 91 | 523 | $195.69 | 5/1 | 33 % | 62 % | 61 % |
| EWA | D.C1 | 120 d | ON | $85,090.93 | $25,646.58 | $906.31 | $31,108.66 | $19,234.90 | $11,171.31 | $11,171.31 | −$11,171.31 | 9 | 7/1 | 7 | 0 | 94.56 / 120 / 120 | 596 | $142.77 | 5/0 | 47 % | 96 % | 53 % |
| XLV | D.D0 | 120 d | OFF | $61,221.45 | $12,747.95 | $437.00 | $11,948.33 | $3,156.13 | $579.57 | $3,107.45 | −$3,107.45 | 4 | 3/1 | 3 | 0 | 105.75 / 120 / 120 | 297 | $206.13 | 2/0 | 63 % | 101 % | 76 % |

- **Shares:** a top-3 share above 100 % means the remaining trades lost money in total.
- **Activity:** several leaders made no trade in 2016–2019 (DE, XME, EWA, XLV; see §4). Their decline gates waited for
  the 2020 crash.
- **Cap exits:** these are hold-cap ("unconditional maximum hold") exits (erratum E2).

## T3. C24 robust leader — selection and confirmation robustness (training door D24)

| Symbol | Centre net (nominal) | Selection P50 | Selection P10 | Robust R | Selection p90 marked DD | Confirmation robust | Confirmation P10 | Confirmation p90 marked DD | $40k breach share (conf.) | $35k flag |
|---|---|---|---|---|---|---|---|---|---|---|
| DE | $187,294.00 | $183,861.02 | $176,281.42 | $180,071.22 | $35,380.77 | $178,955.94 | $174,153.81 | $35,332.41 | 0 % | FAIL |
| XBI | $181,870.33 | $182,231.67 | $163,906.94 | $173,069.30 | $30,720.42 | $171,406.68 | $162,546.65 | $31,311.78 | 2 % | pass |
| GDX | $180,058.86 | $184,122.94 | $159,987.70 | $172,055.32 | $26,694.68 | $173,923.60 | $163,337.62 | $26,967.87 | 0 % | pass |
| XME | $173,153.02 | $173,255.65 | $166,373.39 | $169,814.52 | $23,784.60 | $169,551.36 | $165,966.52 | $23,784.60 | 0 % | pass |
| SLV | $169,339.14 | $154,036.87 | $142,907.91 | $148,472.39 | $18,965.12 | $147,480.44 | $140,940.33 | $18,815.27 | 0 % | pass |
| KBE | $155,163.59 | $150,874.05 | $128,540.74 | $139,707.39 | $23,979.77 | $138,985.88 | $126,096.29 | $23,990.97 | 0 % | pass |
| ITB | $155,071.66 | $144,032.14 | $123,335.28 | $133,683.71 | $37,908.41 | $133,485.07 | $123,923.85 | $37,869.66 | 2 % | FAIL |
| IBB | $122,091.77 | $115,015.41 | $95,666.47 | $105,340.94 | $15,377.40 | $103,048.50 | $90,980.66 | $15,713.48 | 0 % | pass |
| XLB | $102,344.90 | $99,303.83 | $96,257.95 | $97,780.89 | $20,764.99 | $97,578.80 | $96,214.32 | $19,929.19 | 0 % | pass |
| EWA | $85,090.93 | $84,547.41 | $78,672.79 | $81,610.10 | $31,108.66 | $81,987.98 | $79,179.98 | $31,108.66 | 0 % | pass |
| XLV | $61,221.45 | $61,046.17 | $58,301.12 | $59,673.65 | $12,029.45 | $59,594.17 | $58,151.32 | $12,029.45 | 0 % | pass |

## 3. Annual results of the C24 leaders

Realized net is booked by exit year. Marked net is the change in marked equity at year-end. SLV and EWA each hold a lot
opened in late December 2024; it is marked −$2,789.47 and −$2,030.64 at 2024-12-31, which is why their realized totals
exceed their net.

## T4a. C24 robust leader — annual realized net (by exit year)

| Symbol | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | Total |
|---|---|---|---|---|---|---|---|---|---|---|
| DE | 0.0k | 0.0k | 0.0k | 0.0k | 24.7k | 127.6k | 18.4k | 16.5k | 0.0k | 187.3k |
| XBI | 0.0k | 0.0k | 0.0k | 13.3k | 65.3k | 32.4k | 20.4k | 11.1k | 39.3k | 181.9k |
| GDX | −4.6k | 9.5k | 2.1k | 0.0k | 112.1k | 14.8k | 5.5k | 28.6k | 12.1k | 180.1k |
| XME | 0.0k | 0.0k | 0.0k | 0.0k | 54.6k | 67.0k | 51.6k | 0.0k | 0.0k | 173.2k |
| SLV | 0.0k | 25.2k | 0.0k | 0.0k | 33.3k | 37.1k | 6.7k | 55.9k | 14.0k | 172.1k |
| KBE | 47.4k | 0.0k | 12.8k | 0.0k | −5.3k | 59.0k | 18.3k | −1.4k | 24.5k | 155.2k |
| ITB | 0.0k | 0.0k | −0.6k | 24.6k | 106.5k | 0.0k | −7.2k | 31.8k | 0.0k | 155.1k |
| IBB | 22.0k | 0.0k | 0.0k | 38.6k | 26.3k | 0.0k | 35.2k | 0.0k | 0.0k | 122.1k |
| XLB | 0.0k | 0.0k | 0.0k | 14.1k | 62.5k | 14.0k | 12.1k | −0.3k | 0.0k | 102.3k |
| EWA | 0.0k | 0.0k | 0.0k | 0.0k | 28.7k | 21.0k | 0.0k | 28.4k | 9.1k | 87.1k |
| XLV | 0.0k | 0.0k | 0.0k | 0.0k | 38.9k | 22.4k | 0.0k | 0.0k | 0.0k | 61.2k |

## T4b. C24 robust leader — annual marked net (marked at year-end)

| Symbol | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | Total |
|---|---|---|---|---|---|---|---|---|---|---|
| DE | 0.0k | 0.0k | 0.0k | 0.0k | 97.7k | 54.6k | 44.7k | −9.7k | 0.0k | 187.3k |
| XBI | 0.0k | 0.0k | −1.5k | 14.8k | 99.7k | −2.0k | 26.3k | 40.1k | 4.4k | 181.9k |
| GDX | −9.1k | 14.1k | 2.1k | 0.0k | 112.1k | 14.8k | 4.6k | 29.5k | 12.1k | 180.1k |
| XME | 0.0k | 0.0k | 0.0k | 0.0k | 54.6k | 75.7k | 42.9k | 0.0k | 0.0k | 173.2k |
| SLV | −1.3k | 26.4k | 0.0k | 0.0k | 44.5k | 30.7k | 22.6k | 35.2k | 11.2k | 169.3k |
| KBE | 47.4k | 13.6k | −0.9k | 0.0k | 22.9k | 39.8k | 10.4k | 28.0k | −6.1k | 155.2k |
| ITB | 0.0k | 0.0k | 1.4k | 22.7k | 106.5k | 0.0k | 1.2k | 23.3k | 0.0k | 155.1k |
| IBB | 22.0k | 0.0k | 6.2k | 32.4k | 26.3k | 0.0k | 35.2k | 0.0k | 0.0k | 122.1k |
| XLB | 0.0k | 0.0k | 4.7k | 9.4k | 62.5k | 14.0k | 12.1k | −0.3k | 0.0k | 102.3k |
| EWA | 0.0k | 0.0k | 0.0k | 0.0k | 45.3k | 4.4k | 7.7k | 20.7k | 7.0k | 85.1k |
| XLV | 0.0k | 0.0k | 0.0k | 0.0k | 46.7k | 14.6k | 0.0k | 0.0k | 0.0k | 61.2k |

**Concentration in 2020.** 2020 is the largest marked year for 8 of the 11 leaders. The exceptions are XME (second),
IBB (third) and KBE (fourth). The 2020 marked year is 15–76 % of each leader's development-window net:

| Leader | 2020 share of net |
|---|---:|
| XLV | 76 % |
| ITB | 69 % |
| GDX | 62 % |
| XLB | 61 % |
| XBI | 55 % |
| EWA | 53 % |
| DE | 52 % |
| XME | 32 % |
| SLV | 26 % |
| IBB | 22 % |
| KBE | 15 % |

The training results lean heavily on the 2020 crash and rebound.

## 4. Chronology (the causal fold chain; not the C24 phenotypes)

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

- The chain uses each fold's own leader, chosen on its own training door before the slice door opened.
- **It is never attributed to a C24 phenotype.**
- **Continuous banked DD** (A04D's rule, report-only) runs from $19,647 (EWA) to $109,039 (XLB).

## 5. Bank composition

The full bank per name, including diagnostic seeds and shortfalls, is in `REPORT.md` §4 and `analysis/tables.md` T5/T5b.
Phenotype listings and identifiers are in `analysis/exports/phenotypes.json`; per-trade and annual exports in
`analysis/exports/{trades,yearly}/<SYM>__<role>.csv` (84 + 84 files).
