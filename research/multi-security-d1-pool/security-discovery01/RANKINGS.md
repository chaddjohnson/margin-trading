# MSD1-SD01 — complete numbered ranking of every analyzed security (self-contained)

Development window **2016-01-04 → 2024-12-31 only** (New York regular sessions; the validation window 2025-01-01 → 2026-10-23 stayed sealed). 67 securities analyzed uniformly from audited, physically bounded D24 doors; COPX excluded (owner decision, metadata only); GDXJ, OIH, XLRE and 11 Stooq-only names blocked (no bounded view). Evidence category: formal historical research, **exploratory and descriptive** — raw-price recovery proxies, **not D1 backtests, not optimized results, not a prediction of pooled results and not a deployment recommendation**. Frozen method: `PROTOCOL.md` (freeze `results/protocol-freeze.json`); amendments `AMENDMENTS.md`.

**How the score works (frozen, PROTOCOL.md §8).** Detector: close ≤ (1 − θ) × the highest of the previous 60 closes; one event per threshold per drawdown episode (rearm only after a close at or above the event's reference high); entry at the next session's open; exit at the next open after the first close ≥ entry × (1 + τ) or after the horizon h (calendar days); net = $100k × [X(1 − 5 bps)/(E(1 + 5 bps)) − 1] − $100k × 11 % × days/365. For each of 36 central cells (θ 5/7.5/10/15 %, τ 3/5/7.5 %, h 15/30/60 d) five statistics are computed; each symbol's value is the **median over the cells**; the score is the mean of the five percentile ranks across the 67 symbols (1 = best; an unavailable component counts 0): **C1** events per year · **C2** hit rate incl. failures · **C3** net $ per occupied day (non-overlapping stream, per $100k) · **C4** P10 of the adverse path to the exit · **C5** worst development fold's mean net per event. Liquidity is a separate gate, never a score input. Representative cells: **R1** (5 %, 5 %, 30 d), **R2** (10 %, 5 %, 30 d), **R3** (15 %, 7.5 %, 60 d).

All 67 have the full common history (2,264 sessions, first eligible event session 2016-03-31 after the 60-session warmup): there is no shorter-history table. The six reference securities (DE, DIS, GDX, ITB, IYT, VGT) are marked ★ and were treated exactly like every other name.

## 1. Complete ranking (all 67, by score)

| # | Ticker | Name | Asset class | Score | C1 ev/yr | C2 hit | C3 $/day | C4 P10 path | C5 worst fold | Baseline episodes | Confidence | Quality | Liquidity | Candidate | Rank range (11 variants) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | ★ IYT | iShares U.S. Transportation ETF | equity | 0.792 | 1.03 | 46 % | $112 | -3.8 % | 0.65 % | 14 | MEDIUM | QREVIEW | REVIEW | review-liquidity | 1–46 |
| 2 | IBB | iShares Biotechnology ETF | equity | 0.782 | 0.91 | 60 % | $79 | -6.4 % | 0.32 % | 10 | MEDIUM | QOK | CLEAR PASS | proposed | 1–25 |
| 3 | IGV | iShares Expanded Tech-Software Sector ETF | equity | 0.758 | 1.09 | 64 % | $61 | -8.5 % | 0.69 % | 21 | MEDIUM | QREVIEW | CLEAR PASS | proposed | 1–17 |
| 4 | ★ DE | Deere & Company | equity | 0.720 | 1.31 | 59 % | $80 | -8.2 % | -0.75 % | 18 | MEDIUM | QOK | CLEAR PASS | proposed | 3–11 |
| 5 | MSFT | Microsoft Corporation | equity | 0.704 | 1.20 | 54 % | $51 | -7.9 % | 0.71 % | 20 | HIGH | QOK | CLEAR PASS | proposed | 3–35 |
| 6 | QQQ | Invesco QQQ Trust, Series 1 (Nasdaq-100) | equity | 0.696 | 1.14 | 55 % | $50 | -8.3 % | 0.87 % | 16 | MEDIUM | QOK | CLEAR PASS | proposed | 4–16 |
| 7 | XLY | Consumer Discretionary Select Sector SPDR Fund | equity | 0.663 | 0.74 | 56 % | $63 | -7.0 % | 0.01 % | 15 | MEDIUM | QOK | CLEAR PASS | proposed | 4–56 |
| 8 | SLV | iShares Silver Trust | commodity / precious metals | 0.655 | 0.57 | 75 % | $203 | -4.7 % | – | 8 | LOW | QOK | CLEAR PASS | — | 1–43 |
| 9 | ★ GDX | VanEck Gold Miners ETF | commodity / precious metals | 0.651 | 0.51 | 90 % | $612 | -4.5 % | – | 10 | MEDIUM | QOK | CLEAR PASS | proposed | 2–57 |
| 10 | SMH | VanEck Semiconductor ETF | equity | 0.648 | 1.83 | 61 % | $58 | -15.4 % | -0.37 % | 27 | HIGH | QOK | CLEAR PASS | proposed | 2–15 |
| 11 | XME | SPDR S&P Metals & Mining ETF | equity | 0.618 | 1.09 | 65 % | $67 | -9.4 % | -1.67 % | 14 | MEDIUM | QOK | CLEAR PASS | proposed | 1–15 |
| 12 | XLB | Materials Select Sector SPDR Fund | equity | 0.588 | 0.63 | 53 % | $112 | -3.6 % | – | 10 | MEDIUM | QOK | CLEAR PASS | proposed | 1–20 |
| 13 | IWM | iShares Russell 2000 ETF | equity | 0.565 | 0.46 | 67 % | $110 | -6.7 % | – | 9 | LOW | QOK | CLEAR PASS | — | 8–41 |
| 14 | XHB | SPDR S&P Homebuilders ETF | equity | 0.561 | 1.03 | 60 % | $21 | -7.2 % | -2.29 % | 15 | MEDIUM | QOK | CLEAR PASS | proposed | 6–31 |
| 15 | IJR | iShares Core S&P Small-Cap ETF | equity | 0.561 | 0.63 | 57 % | $102 | -6.2 % | – | 11 | MEDIUM | QOK | CLEAR PASS | proposed | 9–47 |
| 16 | ★ VGT | Vanguard Information Technology ETF | equity | 0.559 | 1.26 | 57 % | $47 | -10.5 % | -1.19 % | 20 | HIGH | QOK | CLEAR PASS | proposed | 1–23 |
| 17 | XBI | SPDR S&P Biotech ETF | equity | 0.555 | 0.91 | 60 % | $47 | -14.9 % | -0.43 % | 13 | MEDIUM | QOK | CLEAR PASS | proposed | 9–31 |
| 18 | IWF | iShares Russell 1000 Growth ETF | equity | 0.515 | 0.74 | 60 % | $45 | -9.0 % | -1.46 % | 16 | MEDIUM | QOK | CLEAR PASS | proposed | 15–29 |
| 19 | XLV | Health Care Select Sector SPDR Fund | equity | 0.503 | 0.86 | 33 % | $87 | -5.0 % | – | 12 | MEDIUM | QOK | CLEAR PASS | proposed | 9–29 |
| 20 | KRE | SPDR S&P Regional Banking ETF | equity | 0.488 | 0.86 | 56 % | $56 | -8.1 % | – | 12 | MEDIUM | QOK | CLEAR PASS | proposed | 16–40 |
| 21 | KBE | SPDR S&P Bank ETF | equity | 0.486 | 0.97 | 44 % | $67 | -7.6 % | – | 10 | MEDIUM | QOK | CLEAR PASS | proposed | 13–30 |
| 22 | XLK | Technology Select Sector SPDR Fund | equity | 0.480 | 1.20 | 47 % | $34 | -11.8 % | -0.54 % | 19 | MEDIUM | QOK | CLEAR PASS | proposed | 15–32 |
| 23 | TSLA | Tesla, Inc. | equity | 0.467 | 1.43 | 67 % | $1 | -18.9 % | -2.42 % | 17 | MEDIUM | QOK | CLEAR PASS | proposed | 6–49 |
| 24 | EWW | iShares MSCI Mexico ETF | equity | 0.467 | 0.63 | 50 % | $46 | -4.2 % | – | 9 | LOW | QOK | CLEAR PASS | — | 12–31 |
| 25 | ILF | iShares Latin America 40 ETF | equity | 0.456 | 0.63 | 50 % | $50 | -5.1 % | – | 9 | LOW | QOK | REVIEW | — | 8–38 |
| 26 | EWY | iShares MSCI South Korea ETF | equity | 0.449 | 0.46 | 41 % | $109 | -5.1 % | – | 7 | LOW | QOK | CLEAR PASS | — | 16–37 |
| 27 | ★ ITB | iShares U.S. Home Construction ETF | equity | 0.440 | 1.20 | 53 % | −$15 | -8.8 % | -2.21 % | 17 | MEDIUM | QOK | CLEAR PASS | reserve | 17–38 |
| 28 | MTUM | iShares MSCI USA Momentum Factor ETF | equity | 0.437 | 0.80 | 43 % | $57 | -7.2 % | – | 11 | MEDIUM | QOK | CLEAR PASS | reserve | 10–34 |
| 29 | IWN | iShares Russell 2000 Value ETF | equity | 0.417 | 0.63 | 38 % | $58 | -6.3 % | – | 9 | LOW | QOK | CLEAR PASS | — | 22–57 |
| 30 | XRT | SPDR S&P Retail ETF | equity | 0.405 | 0.97 | 45 % | $0 | -9.5 % | -1.24 % | 11 | MEDIUM | QOK | CLEAR PASS | reserve | 20–50 |
| 31 | XLP | Consumer Staples Select Sector SPDR Fund | equity | 0.372 | 0.46 | 40 % | $38 | -3.8 % | – | 10 | MEDIUM | QOK | CLEAR PASS | reserve | 25–52 |
| 32 | GLD | SPDR Gold Shares | commodity / precious metals | 0.367 | 0.51 | 20 % | $56 | -4.9 % | – | 7 | LOW | QOK | CLEAR PASS | — | 19–54 |
| 33 | KIE | SPDR S&P Insurance ETF | equity | 0.362 | 0.91 | 40 % | −$4 | -7.1 % | – | 16 | MEDIUM | QREVIEW | CLEAR FAIL | — | 4–39 |
| 34 | XLE | Energy Select Sector SPDR Fund | equity | 0.357 | 0.80 | 33 % | −$27 | -8.5 % | -1.00 % | 12 | MEDIUM | QOK | CLEAR PASS | — | 28–55 |
| 35 | ★ DIS | The Walt Disney Company | equity | 0.352 | 0.74 | 36 % | $4 | -6.2 % | – | 11 | MEDIUM | QOK | CLEAR PASS | — | 31–60 |
| 36 | XLF | Financial Select Sector SPDR Fund | equity | 0.350 | 0.63 | 59 % | $15 | -10.8 % | -4.62 % | 14 | MEDIUM | QOK | CLEAR PASS | — | 3–47 |
| 37 | EWJ | iShares MSCI Japan ETF | equity | 0.350 | 0.46 | 30 % | $39 | -2.6 % | – | 5 | LOW | QOK | CLEAR PASS | — | 28–55 |
| 38 | VOOG | Vanguard S&P 500 Growth ETF | equity | 0.345 | 0.69 | 57 % | $28 | -11.3 % | – | 14 | MEDIUM | QREVIEW | CLEAR FAIL | — | 26–43 |
| 39 | EWZ | iShares MSCI Brazil ETF | equity | 0.343 | 0.86 | 57 % | −$65 | -9.0 % | – | 10 | MEDIUM | QOK | CLEAR PASS | — | 4–44 |
| 40 | SPLV | Invesco S&P 500 Low Volatility ETF | equity | 0.317 | 0.46 | 32 % | $79 | -8.5 % | – | 9 | LOW | QOK | CLEAR PASS | — | 32–50 |
| 41 | VPU | Vanguard Utilities ETF | equity | 0.300 | 0.80 | 36 % | $17 | -9.1 % | -3.23 % | 12 | MEDIUM | QREVIEW | REVIEW | — | 36–52 |
| 42 | DBC | Invesco DB Commodity Index Tracking Fund | commodity / precious metals | 0.277 | 0.80 | 50 % | −$26 | -10.8 % | – | 14 | MEDIUM | QOK | REVIEW | — | 23–50 |
| 43 | XLU | Utilities Select Sector SPDR Fund | equity | 0.276 | 0.74 | 40 % | −$1 | -10.1 % | -2.58 % | 13 | MEDIUM | QOK | CLEAR PASS | — | 41–54 |
| 44 | QUAL | iShares MSCI USA Quality Factor ETF | equity | 0.274 | 0.57 | 54 % | $1 | -10.5 % | – | 12 | MEDIUM | QREVIEW | REVIEW | — | 10–52 |
| 45 | INDA | iShares MSCI India ETF | equity | 0.268 | 0.51 | 36 % | −$12 | -6.8 % | – | 11 | MEDIUM | QOK | CLEAR PASS | — | 40–59 |
| 46 | XOP | SPDR S&P Oil & Gas Exploration & Production ETF | equity | 0.266 | 0.80 | 50 % | −$32 | -11.1 % | – | 10 | MEDIUM | QOK | CLEAR PASS | — | 33–53 |
| 47 | EFA | iShares MSCI EAFE ETF | equity | 0.240 | 0.57 | – | $67 | – | – | 6 | LOW | QOK | CLEAR PASS | — | 18–54 |
| 48 | IJH | iShares Core S&P Mid-Cap ETF | equity | 0.237 | 0.51 | 59 % | −$42 | -12.3 % | – | 15 | MEDIUM | QOK | CLEAR PASS | — | 29–56 |
| 49 | USMV | iShares MSCI USA Min Vol Factor ETF | equity | 0.211 | 0.40 | – | $107 | – | – | 7 | LOW | QOK | CLEAR PASS | — | 26–54 |
| 50 | IAU | iShares Gold Trust | commodity / precious metals | 0.192 | 0.46 | – | $62 | – | – | 7 | LOW | QOK | CLEAR PASS | — | 20–55 |
| 51 | EEM | iShares MSCI Emerging Markets ETF | equity | 0.191 | 0.40 | – | $76 | – | – | 6 | LOW | QOK | CLEAR PASS | — | 27–55 |
| 52 | TLT | iShares 20+ Year Treasury Bond ETF | bonds | 0.189 | 0.46 | 20 % | $12 | -8.8 % | – | 5 | LOW | QOK | CLEAR PASS | — | 48–59 |
| 53 | VIG | Vanguard Dividend Appreciation ETF | equity | 0.188 | 0.40 | – | $72 | – | – | 10 | LOW | QOK | CLEAR PASS | — | 30–56 |
| 54 | VGK | Vanguard FTSE Europe ETF | equity | 0.152 | 0.57 | – | $15 | – | – | 6 | LOW | QOK | CLEAR PASS | — | 44–57 |
| 55 | IEMG | iShares Core MSCI Emerging Markets ETF | equity | 0.147 | 0.40 | – | $53 | – | – | 6 | LOW | QOK | CLEAR PASS | — | 15–57 |
| 56 | EDV | Vanguard Extended Duration Treasury ETF | bonds | 0.092 | 0.34 | – | $18 | – | – | 4 | LOW | QREVIEW | CLEAR FAIL | — | 24–60 |
| 57 | XLI | Industrial Select Sector SPDR Fund | equity | 0.086 | 0.51 | – | −$38 | – | – | 10 | LOW | QOK | CLEAR PASS | — | 43–58 |
| 58 | FXI | iShares China Large-Cap ETF | equity | 0.063 | 0.46 | – | −$39 | – | – | 6 | LOW | QOK | CLEAR PASS | — | 34–59 |
| 59 | IWD | iShares Russell 1000 Value ETF | equity | 0.049 | 0.40 | – | −$34 | – | – | 8 | LOW | QOK | CLEAR PASS | — | 22–59 |
| 60 | RSP | Invesco S&P 500 Equal Weight ETF | equity | 0.035 | 0.40 | – | −$47 | – | – | 11 | LOW | QOK | CLEAR PASS | — | 56–60 |
| 61 | LQD | iShares iBoxx $ Investment Grade Corporate Bond ETF | bonds | 0.017 | 0.23 | – | – | – | – | 3 | LOW | QOK | REVIEW | — | 61–64 |
| 62 | TIP | iShares TIPS Bond ETF | bonds | 0.017 | 0.23 | – | – | – | – | 2 | LOW | QOK | REVIEW | — | 61–65 |
| 63 | AGG | iShares Core U.S. Aggregate Bond ETF | bonds | 0.009 | 0.17 | – | – | – | – | 2 | LOW | QOK | REVIEW | — | 62–65 |
| 64 | HYG | iShares iBoxx $ High Yield Corporate Bond ETF | bonds | 0.009 | 0.17 | – | – | – | – | 2 | LOW | QOK | REVIEW | — | 62–65 |
| 65 | IEF | iShares 7-10 Year Treasury Bond ETF | bonds | 0.009 | 0.17 | – | – | – | – | 2 | LOW | QOK | REVIEW | — | 61–66 |
| 66 | EMB | iShares J.P. Morgan USD Emerging Markets Bond ETF | bonds | 0.003 | 0.11 | – | – | – | – | 1 | LOW | QOK | REVIEW | — | 63–66 |
| 67 | SHY | iShares 1-3 Year Treasury Bond ETF | bonds | 0.000 | 0.00 | – | – | – | – | 0 | LOW | QOK | REVIEW | — | 67–67 |

## 2. Measured values by rank (representative cells; complete events only; censored events excluded, never failures)

| # | Ticker | Events θ 5/10/15 % | Ev/yr 5 % | R1 hit (n; cens.) | R2 hit (n) | R3 hit (n) | R1 median days to hit | R1 event net median / P10 | R1 P10 path MAE | R1 stream net (trades) | R1 $/occupied day | R1 utilization | R1 long-hold share | R1 hold median d | Folds with R1 net > 0 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | ★ IYT | 14/7/2 | 1.60 | 31 % (13; 1) | 50 % (6) | 50 % (2) | 13 | -1.2 % / -4.4 % | -5.3 % | $4,782 (13) | $14 | 10.8 % | -344 % | 31 | 2/4 |
| 2 | IBB | 10/8/5 | 1.14 | 60 % (10; 0) | 62 % (8) | 80 % (5) | 8 | 4.6 % / -4.9 % | -5.5 % | $21,463 (10) | $119 | 5.7 % | -68 % | 13 | 2/2 |
| 3 | IGV | 21/7/4 | 2.40 | 60 % (20; 1) | 71 % (7) | 75 % (4) | 12 | 5.0 % / -4.6 % | -8.2 % | $36,452 (20) | $84 | 13.5 % | -86 % | 20 | 1/2 |
| 4 | ★ DE | 18/10/6 | 2.06 | 59 % (17; 1) | 80 % (10) | 33 % (6) | 5 | 3.8 % / -6.1 % | -8.5 % | $29,830 (17) | $93 | 10.0 % | -82 % | 19 | 3/3 |
| 5 | MSFT | 20/8/4 | 2.29 | 55 % (20; 0) | 38 % (8) | 75 % (4) | 14 | 3.9 % / -5.5 % | -7.5 % | $36,880 (20) | $83 | 13.9 % | -63 % | 26 | 3/4 |
| 6 | QQQ | 16/9/3 | 1.83 | 47 % (15; 0) | 67 % (9) | 100 % (3) | 25 | 3.5 % / -3.2 % | -8.8 % | $13,333 (15) | $33 | 12.8 % | -127 % | 31 | 2/3 |
| 7 | XLY | 15/4/3 | 1.72 | 36 % (14; 1) | 75 % (4) | 33 % (3) | 9 | 3.9 % / 0.8 % | -5.0 % | $24,302 (14) | $70 | 10.8 % | -1 % | 31 | 2/2 |
| 8 | SLV | 8/5/4 | 0.91 | 62 % (8; 0) | 80 % (5) | 67 % (3) | 7 | 4.3 % / -5.4 % | -7.2 % | $18,329 (8) | $134 | 4.3 % | -67 % | 14 | 2/3 |
| 9 | ★ GDX | 10/4/2 | 1.14 | 90 % (10; 0) | 100 % (4) | 100 % (2) | 4 | 6.8 % / -0.2 % | -3.9 % | $51,032 (10) | $646 | 2.5 % | -15 % | 6 | 2/2 |
| 10 | SMH | 27/12/6 | 3.09 | 48 % (27; 0) | 58 % (12) | 67 % (6) | 11 | 4.0 % / -6.7 % | -12.4 % | $22,635 (27) | $37 | 19.1 % | -227 % | 31 | 3/4 |
| 11 | XME | 14/8/7 | 1.60 | 43 % (14; 0) | 57 % (7) | 67 % (6) | 8 | 0.6 % / -12.4 % | -11.3 % | −$21,068 (14) | −$69 | 9.6 % | – | 31 | 1/4 |
| 12 | XLB | 10/4/3 | 1.14 | 40 % (10; 0) | 100 % (3) | 67 % (3) | 22 | 0.9 % / -5.0 % | -3.7 % | $3,194 (10) | $11 | 8.9 % | -480 % | 31 | 2/4 |
| 13 | IWM | 9/2/2 | 1.03 | 56 % (9; 0) | 0 % (2) | 0 % (2) | 11 | 4.3 % / -3.4 % | -7.2 % | $20,561 (9) | $110 | 5.8 % | -25 % | 14 | 2/2 |
| 14 | XHB | 15/8/5 | 1.72 | 60 % (15; 0) | 57 % (7) | 25 % (4) | 9 | 4.5 % / -7.8 % | -7.2 % | $2,787 (15) | $9 | 9.8 % | -1672 % | 27 | 1/3 |
| 15 | IJR | 11/3/2 | 1.26 | 50 % (10; 1) | 67 % (3) | 50 % (2) | 12 | 3.9 % / -2.3 % | -6.2 % | $22,933 (10) | $98 | 7.3 % | -25 % | 26 | 2/2 |
| 16 | ★ VGT | 20/8/4 | 2.29 | 55 % (20; 0) | 62 % (8) | 50 % (4) | 14 | 4.4 % / -3.2 % | -10.2 % | $28,531 (20) | $58 | 15.3 % | -82 % | 30 | 2/4 |
| 17 | XBI | 13/6/4 | 1.49 | 54 % (13; 0) | 67 % (6) | 50 % (4) | 8 | 5.3 % / -12.1 % | -14.9 % | $18,610 (13) | $66 | 8.8 % | -178 % | 29 | 2/2 |
| 18 | IWF | 16/5/3 | 1.83 | 56 % (16; 0) | 80 % (5) | 100 % (3) | 21 | 4.1 % / -2.8 % | -9.0 % | $23,156 (16) | $57 | 12.8 % | -69 % | 30 | 3/4 |
| 19 | XLV | 12/7/3 | 1.37 | 8 % (12; 0) | 71 % (7) | 100 % (3) | 8 | -0.3 % / -3.0 % | -6.3 % | $4,144 (12) | $12 | 11.1 % | -48 % | 31 | 3/4 |
| 20 | KRE | 12/6/4 | 1.37 | 33 % (12; 0) | 83 % (6) | 50 % (4) | 10 | 0.2 % / -5.3 % | -8.2 % | $5,652 (12) | $19 | 9.5 % | -277 % | 31 | 1/3 |
| 21 | KBE | 10/7/3 | 1.14 | 22 % (9; 1) | 67 % (6) | 33 % (3) | 10 | -0.6 % / -5.3 % | -7.8 % | −$4,150 (9) | −$17 | 7.6 % | – | 31 | 1/3 |
| 22 | XLK | 19/8/4 | 2.17 | 47 % (19; 0) | 38 % (8) | 75 % (4) | 20 | 2.9 % / -4.2 % | -10.2 % | $18,189 (19) | $37 | 15.3 % | -130 % | 31 | 2/4 |
| 23 | TSLA | 17/11/10 | 1.94 | 62 % (16; 1) | 73 % (11) | 78 % (9) | 4 | 5.6 % / -16.0 % | -17.9 % | −$22,995 (16) | −$87 | 8.3 % | – | 14 | 0/2 |
| 24 | EWW | 9/4/5 | 1.03 | 56 % (9; 0) | 50 % (4) | 40 % (5) | 22 | 4.3 % / -3.8 % | -4.0 % | $19,965 (9) | $85 | 7.4 % | -24 % | 28 | 2/3 |
| 25 | ILF | 9/5/2 | 1.03 | 56 % (9; 0) | 40 % (5) | 50 % (2) | 16 | 2.6 % / -4.8 % | -5.4 % | $11,248 (9) | $57 | 6.2 % | -66 % | 24 | 1/1 |
| 26 | EWY | 7/3/2 | 0.80 | 43 % (7; 0) | 33 % (3) | 0 % (2) | 19 | 0.9 % / -1.8 % | -5.2 % | $14,405 (7) | $79 | 5.7 % | -18 % | 31 | 1/2 |
| 27 | ★ ITB | 17/9/5 | 1.94 | 59 % (17; 0) | 38 % (8) | 50 % (4) | 10 | 4.3 % / -7.6 % | -9.8 % | −$5,082 (17) | −$14 | 11.0 % | – | 19 | 2/4 |
| 28 | MTUM | 11/7/4 | 1.26 | 30 % (10; 1) | 86 % (7) | 50 % (4) | 19 | -0.5 % / -7.0 % | -11.2 % | −$11,758 (10) | −$43 | 8.6 % | – | 31 | 2/3 |
| 29 | IWN | 9/4/2 | 1.03 | 38 % (8; 1) | 67 % (3) | 50 % (2) | 7 | 2.9 % / -3.6 % | -7.2 % | $11,561 (8) | $61 | 5.9 % | -28 % | 31 | 1/2 |
| 30 | XRT | 11/7/3 | 1.26 | 45 % (11; 0) | 43 % (7) | 33 % (3) | 11 | 0.4 % / -10.1 % | -13.8 % | −$7,296 (11) | −$28 | 8.0 % | – | 31 | 1/2 |
| 31 | XLP | 10/3/1 | 1.14 | 20 % (10; 0) | 33 % (3) | 100 % (1) | 12 | 0.5 % / -2.5 % | -3.8 % | $8,182 (10) | $30 | 8.6 % | -26 % | 31 | 2/4 |
| 32 | GLD | 7/5/1 | 0.80 | 29 % (7; 0) | 20 % (5) | 100 % (1) | 23 | 2.0 % / -0.2 % | -4.2 % | $15,922 (7) | $76 | 6.6 % | 70 % | 31 | 3/3 |
| 33 | KIE | 16/5/4 | 1.83 | 40 % (15; 1) | 75 % (4) | 75 % (4) | 20 | 2.9 % / -3.3 % | -6.7 % | $919 (15) | $2 | 12.6 % | -2951 % | 31 | 3/4 |
| 34 | XLE | 12/6/4 | 1.37 | 42 % (12; 0) | 33 % (6) | 50 % (4) | 8 | 1.0 % / -6.7 % | -8.3 % | −$5,956 (12) | −$21 | 8.9 % | – | 31 | 1/3 |
| 35 | ★ DIS | 11/6/3 | 1.26 | 45 % (11; 0) | 50 % (6) | 67 % (3) | 17 | -0.6 % / -4.7 % | -5.5 % | $5,971 (11) | $21 | 8.8 % | -264 % | 31 | 2/2 |
| 36 | XLF | 14/4/3 | 1.60 | 46 % (13; 1) | 75 % (4) | 0 % (3) | 10 | 3.7 % / -1.8 % | -5.9 % | $6,647 (13) | $22 | 9.6 % | -384 % | 31 | 2/4 |
| 37 | EWJ | 5/3/3 | 0.57 | 20 % (5; 0) | 0 % (3) | 0 % (3) | 12 | -0.3 % / -1.5 % | -2.6 % | $5,679 (5) | $41 | 4.3 % | -22 % | 31 | 1/2 |
| 38 | VOOG | 14/5/3 | 1.60 | 43 % (14; 0) | 60 % (5) | 100 % (3) | 14 | 2.9 % / -3.4 % | -8.9 % | $13,650 (14) | $38 | 11.3 % | -122 % | 31 | 2/4 |
| 39 | EWZ | 10/7/4 | 1.14 | 50 % (10; 0) | 71 % (7) | 25 % (4) | 8 | 0.9 % / -7.8 % | -9.0 % | $633 (10) | $3 | 6.8 % | -4618 % | 24 | 1/2 |
| 40 | SPLV | 9/3/2 | 1.03 | 12 % (8; 1) | 67 % (3) | 50 % (2) | 20 | -0.9 % / -10.3 % | -14.7 % | −$20,706 (8) | −$86 | 7.6 % | – | 31 | 1/3 |
| 41 | VPU | 12/6/4 | 1.37 | 18 % (11; 1) | 40 % (5) | 50 % (4) | 18 | -0.7 % / -13.9 % | -15.7 % | −$27,602 (11) | −$84 | 10.3 % | – | 32 | 1/4 |
| 42 | DBC | 14/6/2 | 1.60 | 43 % (14; 0) | 67 % (6) | 50 % (2) | 8 | 1.3 % / -10.4 % | -10.8 % | −$6,859 (13) | −$22 | 9.6 % | – | 31 | 1/3 |
| 43 | XLU | 13/5/4 | 1.49 | 25 % (12; 1) | 40 % (5) | 25 % (4) | 20 | 0.1 % / -14.6 % | -16.2 % | −$25,333 (12) | −$71 | 11.2 % | – | 32 | 2/4 |
| 44 | QUAL | 12/3/3 | 1.37 | 50 % (12; 0) | 100 % (3) | 67 % (3) | 24 | 4.1 % / -6.6 % | -6.2 % | $12,931 (12) | $41 | 9.9 % | -127 % | 29 | 2/4 |
| 45 | INDA | 11/4/4 | 1.26 | 36 % (11; 0) | 25 % (4) | 50 % (4) | 10 | 2.4 % / -5.7 % | -5.0 % | −$1,970 (11) | −$7 | 8.7 % | – | 31 | 1/3 |
| 46 | XOP | 10/6/2 | 1.14 | 70 % (10; 0) | 50 % (6) | 0 % (2) | 10 | 2.9 % / -7.4 % | -8.2 % | $4,644 (10) | $25 | 5.8 % | -445 % | 20 | 1/1 |
| 47 | EFA | 6/5/3 | 0.69 | 33 % (6; 0) | 50 % (4) | 67 % (3) | 20 | 1.6 % / -1.7 % | -3.6 % | $7,951 (6) | $47 | 5.3 % | -2 % | 31 | 3/3 |
| 48 | IJH | 15/3/3 | 1.72 | 64 % (14; 1) | 67 % (3) | 67 % (3) | 10 | 4.4 % / -0.6 % | -5.0 % | $24,644 (14) | $81 | 9.6 % | -88 % | 26 | 2/3 |
| 49 | USMV | 7/3/2 | 0.80 | 17 % (6; 1) | 100 % (3) | 50 % (2) | 20 | -0.4 % / -12.8 % | -17.1 % | −$17,813 (6) | −$96 | 5.8 % | – | 33 | 1/3 |
| 50 | IAU | 7/4/1 | 0.80 | 29 % (7; 0) | 25 % (4) | 100 % (1) | 22 | 2.0 % / -0.2 % | -4.2 % | $13,757 (7) | $67 | 6.4 % | 42 % | 31 | 3/3 |
| 51 | EEM | 6/3/2 | 0.69 | 50 % (6; 0) | 100 % (3) | 50 % (2) | 9 | 2.9 % / -2.4 % | -5.6 % | $12,651 (6) | $90 | 4.4 % | -25 % | 29 | 2/2 |
| 52 | TLT | 5/3/3 | 0.57 | 20 % (5; 0) | 33 % (3) | 33 % (3) | 21 | -0.2 % / -2.0 % | -8.6 % | $1,026 (5) | $7 | 4.7 % | -304 % | 31 | 1/2 |
| 53 | VIG | 10/3/3 | 1.14 | 50 % (10; 0) | 100 % (3) | 67 % (3) | 19 | 3.9 % / -6.1 % | -6.6 % | $9,925 (10) | $38 | 8.2 % | -100 % | 32 | 2/4 |
| 54 | VGK | 6/5/3 | 0.69 | 33 % (6; 0) | 50 % (4) | 67 % (3) | 8 | 0.9 % / -3.9 % | -4.2 % | $5,108 (6) | $36 | 4.5 % | -116 % | 31 | 2/3 |
| 55 | IEMG | 6/3/2 | 0.69 | 33 % (6; 0) | 100 % (3) | 50 % (2) | 9 | 0.0 % / -3.1 % | -6.6 % | $3,033 (6) | $21 | 4.6 % | -203 % | 31 | 2/2 |
| 56 | EDV | 4/3/2 | 0.46 | 25 % (4; 0) | 67 % (3) | 50 % (2) | 23 | 0.3 % / -1.6 % | -10.7 % | $2,199 (4) | $18 | 3.8 % | -56 % | 31 | 1/2 |
| 57 | XLI | 10/4/3 | 1.14 | 56 % (9; 1) | 50 % (4) | 67 % (3) | 13 | 4.2 % / -8.0 % | -12.0 % | $125 (9) | $1 | 6.9 % | -16060 % | 31 | 2/4 |
| 58 | FXI | 6/4/2 | 0.69 | 0 % (6; 0) | 50 % (4) | 0 % (2) | – | 2.0 % / -9.2 % | -11.0 % | −$7,399 (6) | −$39 | 5.9 % | – | 32 | 1/2 |
| 59 | IWD | 8/3/3 | 0.91 | 71 % (7; 1) | 100 % (3) | 67 % (3) | 16 | 4.0 % / -7.8 % | -15.1 % | $1,490 (7) | $9 | 5.2 % | -1160 % | 21 | 3/4 |
| 60 | RSP | 11/3/3 | 1.26 | 40 % (10; 1) | 67 % (3) | 67 % (3) | 12 | 3.6 % / -4.6 % | -8.1 % | $1,341 (10) | $5 | 7.9 % | -1416 % | 31 | 2/4 |
| 61 | LQD | 3/2/1 | 0.34 | 33 % (3; 0) | 50 % (2) | 100 % (1) | 28 | -2.4 % / -2.5 % | -11.1 % | $1,819 (3) | $19 | 2.9 % | 100 % | 31 | 1/2 |
| 62 | TIP | 2/2/0 | 0.23 | 50 % (2; 0) | 50 % (2) | – (0) | 13 | 3.6 % / 2.0 % | -3.7 % | $7,199 (2) | $160 | 1.4 % | 23 % | 22 | 2/2 |
| 63 | AGG | 2/1/0 | 0.23 | 50 % (2; 0) | 0 % (1) | – (0) | 27 | 0.6 % / -2.1 % | -4.2 % | $1,154 (2) | $18 | 2.0 % | 100 % | 32 | 1/2 |
| 64 | HYG | 2/1/1 | 0.23 | 0 % (2; 0) | 0 % (1) | 100 % (1) | – | -0.3 % / -1.7 % | -15.5 % | −$540 (2) | −$8 | 2.1 % | – | 34 | 1/2 |
| 65 | IEF | 2/1/0 | 0.23 | 0 % (2; 0) | 0 % (1) | – (0) | – | -2.8 % / -3.5 % | -2.7 % | −$5,507 (2) | −$89 | 1.9 % | – | 31 | 0/2 |
| 66 | EMB | 1/1/1 | 0.11 | 0 % (1; 0) | 0 % (1) | 0 % (1) | – | -0.4 % / -0.4 % | -0.9 % | −$421 (1) | −$14 | 1.0 % | – | 31 | 0/1 |
| 67 | SHY | 0/0/0 | 0.00 | – (0; 0) | – (0) | – (0) | – | – / – | – | $0 (0) | – | 0.0 % | – | – | 0/0 |

## 3. Liquidity by rank (daily regular-session turnover, OHLC4 × volume; cohorts = F1 2016–19, F2 2020–21, F3 2022–23, F4 2024)

| # | Ticker | Median daily $ | P10 daily $ | Lowest cohort median | Lowest cohort P10 | $100k ÷ median day | Entry windows (> 10 % of first hour) | Study 9 D5 | Label | Why |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | ★ IYT | $35.9M | $16.1M | $29.5M | $13.9M | 0.28 % | 33 (0) | pass | REVIEW | F4 median $29.5M |
| 2 | IBB | $263.4M | $147.7M | $174.9M | $108.1M | 0.04 % | 28 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 3 | IGV | $159.8M | $13.2M | $33.0M | $8.4M | 0.06 % | 39 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 4 | ★ DE | $328.8M | $168.9M | $235.2M | $151.8M | 0.03 % | 39 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 5 | MSFT | $4,283.3M | $1,198.9M | $1,814.2M | $993.9M | 0.00 % | 42 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 6 | QQQ | $9,138.8M | $2,520.1M | $3,942.2M | $1,897.7M | 0.00 % | 35 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 7 | XLY | $538.4M | $291.8M | $400.1M | $242.7M | 0.02 % | 30 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 8 | SLV | $267.8M | $84.5M | $115.9M | $67.4M | 0.04 % | 19 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 9 | ★ GDX | $686.3M | $404.3M | $569.4M | $331.8M | 0.01 % | 15 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 10 | SMH | $652.9M | $153.5M | $350.8M | $107.1M | 0.02 % | 59 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 11 | XME | $110.5M | $43.9M | $79.9M | $37.5M | 0.09 % | 35 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 12 | XLB | $343.1M | $183.5M | $260.3M | $154.9M | 0.03 % | 24 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 13 | IWM | $3,860.3M | $2,182.9M | $2,871.8M | $1,939.3M | 0.00 % | 18 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 14 | XHB | $124.2M | $48.6M | $77.6M | $38.5M | 0.08 % | 37 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 15 | IJR | $291.1M | $129.3M | $197.0M | $87.7M | 0.03 % | 22 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 16 | ★ VGT | $139.2M | $43.1M | $67.6M | $31.4M | 0.07 % | 41 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 17 | XBI | $510.6M | $244.3M | $329.5M | $205.1M | 0.02 % | 30 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 18 | IWF | $267.4M | $126.5M | $171.2M | $106.9M | 0.04 % | 32 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 19 | XLV | $856.0M | $446.4M | $600.6M | $360.1M | 0.01 % | 29 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 20 | KRE | $410.7M | $211.7M | $308.7M | $165.5M | 0.02 % | 29 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 21 | KBE | $93.1M | $50.3M | $83.0M | $48.1M | 0.11 % | 27 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 22 | XLK | $835.7M | $382.4M | $598.5M | $300.6M | 0.01 % | 39 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 23 | TSLA | $10,357.9M | $1,034.6M | $1,674.8M | $717.6M | 0.00 % | 36 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 24 | EWW | $113.6M | $68.8M | $88.6M | $57.6M | 0.09 % | 23 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 25 | ILF | $31.6M | $14.8M | $25.2M | $11.5M | 0.32 % | 18 (0) | pass | REVIEW | F3 median $27.0M; F4 median $25.2M |
| 26 | EWY | $186.3M | $107.8M | $155.2M | $91.5M | 0.05 % | 17 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 27 | ★ ITB | $129.5M | $52.2M | $78.8M | $42.3M | 0.08 % | 41 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 28 | MTUM | $85.2M | $16.9M | $50.4M | $11.9M | 0.12 % | 25 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 29 | IWN | $149.9M | $67.3M | $109.2M | $55.3M | 0.07 % | 19 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 30 | XRT | $235.8M | $128.8M | $194.8M | $111.4M | 0.04 % | 28 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 31 | XLP | $655.9M | $398.4M | $575.0M | $349.0M | 0.02 % | 17 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 32 | GLD | $1,030.2M | $550.6M | $816.7M | $476.2M | 0.01 % | 17 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 33 | KIE | $13.8M | $4.0M | $7.2M | $3.0M | 0.72 % | 35 (4) | pass | CLEAR FAIL | F1 median $7.2M; F1 P10 $3.0M; F2 median $11.7M; F2 P10 $4.8M |
| 34 | XLE | $1,117.2M | $647.0M | $876.7M | $578.7M | 0.01 % | 27 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 35 | ★ DIS | $847.0M | $512.6M | $673.5M | $460.6M | 0.01 % | 27 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 36 | XLF | $1,355.9M | $840.7M | $1,247.1M | $749.4M | 0.01 % | 26 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 37 | EWJ | $343.3M | $189.7M | $290.5M | $158.8M | 0.03 % | 15 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 38 | VOOG | $18.2M | $4.2M | $6.5M | $3.2M | 0.55 % | 29 (0) | pass | CLEAR FAIL | F1 median $6.5M; F1 P10 $3.2M; F2 median $23.6M |
| 39 | EWZ | $706.4M | $412.1M | $550.6M | $331.6M | 0.01 % | 24 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 40 | SPLV | $115.5M | $52.4M | $84.0M | $41.3M | 0.09 % | 18 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 41 | VPU | $22.0M | $10.7M | $16.0M | $8.2M | 0.45 % | 29 (0) | pass | REVIEW | F1 median $16.0M; F2 median $24.7M; F3 median $28.5M; F4 median $24.3M |
| 42 | DBC | $25.8M | $10.9M | $18.0M | $9.6M | 0.39 % | 28 (0) | pass | REVIEW | F1 median $23.9M; F2 median $26.2M; F4 median $18.0M |
| 43 | XLU | $769.8M | $496.4M | $727.4M | $456.4M | 0.01 % | 30 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 44 | QUAL | $92.2M | $10.3M | $21.9M | $6.6M | 0.11 % | 23 (0) | pass | REVIEW | F1 median $21.9M |
| 45 | INDA | $113.2M | $55.7M | $90.0M | $42.5M | 0.09 % | 23 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 46 | XOP | $537.6M | $318.9M | $382.7M | $247.1M | 0.02 % | 24 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 47 | EFA | $1,211.4M | $728.4M | $839.4M | $519.3M | 0.01 % | 17 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 48 | IJH | $244.7M | $130.4M | $184.9M | $107.8M | 0.04 % | 26 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 49 | USMV | $169.4M | $65.5M | $129.7M | $51.0M | 0.06 % | 16 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 50 | IAU | $173.5M | $73.3M | $113.2M | $54.3M | 0.06 % | 16 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 51 | EEM | $1,723.7M | $900.8M | $960.7M | $654.1M | 0.01 % | 15 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 52 | TLT | $1,372.2M | $637.9M | $857.4M | $533.2M | 0.01 % | 14 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 53 | VIG | $130.7M | $48.6M | $68.6M | $41.6M | 0.08 % | 19 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 54 | VGK | $181.6M | $96.4M | $108.9M | $67.6M | 0.06 % | 18 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 55 | IEMG | $524.6M | $258.5M | $432.6M | $193.0M | 0.02 % | 15 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 56 | EDV | $17.8M | $3.9M | $7.4M | $2.7M | 0.56 % | 12 (3) | pass | CLEAR FAIL | F1 median $7.4M; F1 P10 $2.7M; F2 median $27.4M; F3 median $27.3M |
| 57 | XLI | $825.9M | $465.1M | $647.9M | $399.5M | 0.01 % | 20 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 58 | FXI | $777.3M | $454.7M | $744.4M | $397.3M | 0.01 % | 16 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 59 | IWD | $257.3M | $137.3M | $197.5M | $116.1M | 0.04 % | 17 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 60 | RSP | $178.8M | $39.8M | $57.3M | $32.4M | 0.06 % | 20 (0) | pass | CLEAR PASS | all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear |
| 61 | LQD | $1,302.2M | $422.4M | $628.4M | $333.9M | 0.01 % | 7 (0) | pass | REVIEW | only 7 entry windows (< 10) |
| 62 | TIP | $180.8M | $74.6M | $102.4M | $64.5M | 0.06 % | 6 (0) | pass | REVIEW | only 6 entry windows (< 10) |
| 63 | AGG | $464.6M | $214.8M | $282.0M | $183.9M | 0.02 % | 5 (0) | pass | REVIEW | only 5 entry windows (< 10) |
| 64 | HYG | $1,658.2M | $721.9M | $1,026.4M | $596.0M | 0.01 % | 5 (0) | pass | REVIEW | only 5 entry windows (< 10) |
| 65 | IEF | $413.8M | $150.0M | $223.3M | $114.3M | 0.02 % | 5 (0) | pass | REVIEW | only 5 entry windows (< 10) |
| 66 | EMB | $349.8M | $152.2M | $230.6M | $112.3M | 0.03 % | 4 (0) | pass | REVIEW | only 4 entry windows (< 10) |
| 67 | SHY | $189.0M | $67.9M | $108.2M | $51.5M | 0.05 % | 0 (0) | pass | REVIEW | only 0 entry windows (< 10) |

## 4. The ranking split by the liquidity gate (rank numbers within each table; overall rank in brackets)

### Liquidity CLEAR PASS (eligible for the primary universe) — 52 securities

| # | Ticker | Score | Confidence | Status |
|---|---|---|---|---|
| 1 [2] | IBB | 0.782 | MEDIUM | PROPOSED for SD02/SD03 review |
| 2 [3] | IGV | 0.758 | MEDIUM | PROPOSED for SD02/SD03 review |
| 3 [4] | ★ DE | 0.720 | MEDIUM | PROPOSED for SD02/SD03 review |
| 4 [5] | MSFT | 0.704 | HIGH | PROPOSED for SD02/SD03 review |
| 5 [6] | QQQ | 0.696 | MEDIUM | PROPOSED for SD02/SD03 review |
| 6 [7] | XLY | 0.663 | MEDIUM | PROPOSED for SD02/SD03 review |
| 7 [8] | SLV | 0.655 | LOW | NOT PROPOSED — LOW confidence (8 baseline episodes; unavailable: C5) |
| 8 [9] | ★ GDX | 0.651 | MEDIUM | PROPOSED for SD02/SD03 review |
| 9 [10] | SMH | 0.648 | HIGH | PROPOSED for SD02/SD03 review |
| 10 [11] | XME | 0.618 | MEDIUM | PROPOSED for SD02/SD03 review |
| 11 [12] | XLB | 0.588 | MEDIUM | PROPOSED for SD02/SD03 review |
| 12 [13] | IWM | 0.565 | LOW | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) |
| 13 [14] | XHB | 0.561 | MEDIUM | PROPOSED for SD02/SD03 review |
| 14 [15] | IJR | 0.561 | MEDIUM | PROPOSED for SD02/SD03 review |
| 15 [16] | ★ VGT | 0.559 | HIGH | PROPOSED for SD02/SD03 review |
| 16 [17] | XBI | 0.555 | MEDIUM | PROPOSED for SD02/SD03 review |
| 17 [18] | IWF | 0.515 | MEDIUM | PROPOSED for SD02/SD03 review |
| 18 [19] | XLV | 0.503 | MEDIUM | PROPOSED for SD02/SD03 review |
| 19 [20] | KRE | 0.488 | MEDIUM | PROPOSED for SD02/SD03 review |
| 20 [21] | KBE | 0.486 | MEDIUM | PROPOSED for SD02/SD03 review |
| 21 [22] | XLK | 0.480 | MEDIUM | PROPOSED for SD02/SD03 review |
| 22 [23] | TSLA | 0.467 | MEDIUM | PROPOSED for SD02/SD03 review |
| 23 [24] | EWW | 0.467 | LOW | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) |
| 24 [26] | EWY | 0.449 | LOW | NOT PROPOSED — LOW confidence (7 baseline episodes; unavailable: C5) |
| 25 [27] | ★ ITB | 0.440 | MEDIUM | RESERVE (qualifies, beyond the first 20) |
| 26 [28] | MTUM | 0.437 | MEDIUM | RESERVE (qualifies, beyond the first 20) |
| 27 [29] | IWN | 0.417 | LOW | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) |
| 28 [30] | XRT | 0.405 | MEDIUM | RESERVE (qualifies, beyond the first 20) |
| 29 [31] | XLP | 0.372 | MEDIUM | RESERVE (qualifies, beyond the first 20) |
| 30 [32] | GLD | 0.367 | LOW | NOT PROPOSED — LOW confidence (7 baseline episodes; unavailable: C5) |
| 31 [34] | XLE | 0.357 | MEDIUM | NOT PROPOSED — score not above the median |
| 32 [35] | ★ DIS | 0.352 | MEDIUM | NOT PROPOSED — score not above the median |
| 33 [36] | XLF | 0.350 | MEDIUM | NOT PROPOSED — score not above the median |
| 34 [37] | EWJ | 0.350 | LOW | NOT PROPOSED — score not above the median |
| 35 [39] | EWZ | 0.343 | MEDIUM | NOT PROPOSED — score not above the median |
| 36 [40] | SPLV | 0.317 | LOW | NOT PROPOSED — score not above the median |
| 37 [43] | XLU | 0.276 | MEDIUM | NOT PROPOSED — score not above the median |
| 38 [45] | INDA | 0.268 | MEDIUM | NOT PROPOSED — score not above the median |
| 39 [46] | XOP | 0.266 | MEDIUM | NOT PROPOSED — score not above the median |
| 40 [47] | EFA | 0.240 | LOW | NOT PROPOSED — score not above the median |
| 41 [48] | IJH | 0.237 | MEDIUM | NOT PROPOSED — score not above the median |
| 42 [49] | USMV | 0.211 | LOW | NOT PROPOSED — score not above the median |
| 43 [50] | IAU | 0.192 | LOW | NOT PROPOSED — score not above the median |
| 44 [51] | EEM | 0.191 | LOW | NOT PROPOSED — score not above the median |
| 45 [52] | TLT | 0.189 | LOW | NOT PROPOSED — score not above the median |
| 46 [53] | VIG | 0.188 | LOW | NOT PROPOSED — score not above the median |
| 47 [54] | VGK | 0.152 | LOW | NOT PROPOSED — score not above the median |
| 48 [55] | IEMG | 0.147 | LOW | NOT PROPOSED — score not above the median |
| 49 [57] | XLI | 0.086 | LOW | NOT PROPOSED — score not above the median |
| 50 [58] | FXI | 0.063 | LOW | NOT PROPOSED — score not above the median |
| 51 [59] | IWD | 0.049 | LOW | NOT PROPOSED — score not above the median |
| 52 [60] | RSP | 0.035 | LOW | NOT PROPOSED — score not above the median |

### Liquidity REVIEW (borderline or insufficient minute observations: not approved pending owner review) — 12 securities

| # | Ticker | Score | Confidence | Status |
|---|---|---|---|---|
| 1 [1] | ★ IYT | 0.792 | MEDIUM | REVIEW — liquidity borderline (F4 median $29.5M) |
| 2 [25] | ILF | 0.456 | LOW | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) |
| 3 [41] | VPU | 0.300 | MEDIUM | NOT PROPOSED — score not above the median |
| 4 [42] | DBC | 0.277 | MEDIUM | NOT PROPOSED — score not above the median |
| 5 [44] | QUAL | 0.274 | MEDIUM | NOT PROPOSED — score not above the median |
| 6 [61] | LQD | 0.017 | LOW | NOT PROPOSED — score not above the median |
| 7 [62] | TIP | 0.017 | LOW | NOT PROPOSED — score not above the median |
| 8 [63] | AGG | 0.009 | LOW | NOT PROPOSED — score not above the median |
| 9 [64] | HYG | 0.009 | LOW | NOT PROPOSED — score not above the median |
| 10 [65] | IEF | 0.009 | LOW | NOT PROPOSED — score not above the median |
| 11 [66] | EMB | 0.003 | LOW | NOT PROPOSED — score not above the median |
| 12 [67] | SHY | 0.000 | LOW | NOT PROPOSED — score not above the median |

### Liquidity CLEAR FAIL (excluded from the recommended primary universe; price evidence kept) — 3 securities

| # | Ticker | Score | Confidence | Status |
|---|---|---|---|---|
| 1 [33] | KIE | 0.362 | MEDIUM | NOT PROPOSED — liquidity CLEAR FAIL (F1 median $7.2M; F1 P10 $3.0M; F2 median $11.7M; F2 P10 $4.8M) |
| 2 [38] | VOOG | 0.345 | MEDIUM | NOT PROPOSED — liquidity CLEAR FAIL (F1 median $6.5M; F1 P10 $3.2M; F2 median $23.6M) |
| 3 [56] | EDV | 0.092 | LOW | NOT PROPOSED — liquidity CLEAR FAIL (F1 median $7.4M; F1 P10 $2.7M; F2 median $27.4M; F3 median $27.3M) |

## 5. Reasons for every security (rule-based, from measured values)

| # | Ticker | Status | Strengths (percentile ≥ 0.75) | Weaknesses (≤ 0.25 or unavailable) | Flags |
|---|---|---|---|---|---|
| 1 | ★ IYT | REVIEW — liquidity borderline (F4 median $29.5M) | opportunity frequency 1.03 events/yr (pct 0.84); net per occupied day $112/day (pct 0.95); downside tail (P10 path MAE) -3.8 % (pct 0.96); cross-fold consistency (worst fold mean net) 0.65 % (pct 0.85) | — | CONC (2016 = 123 % of R1 net); LOWSAMPLE; QREVIEW; unstable rank (1–46) |
| 2 | IBB | PROPOSED for SD02/SD03 review | opportunity frequency 0.91 events/yr (pct 0.77); recovery success (incl. failures) 60 % (pct 0.82); net per occupied day $79/day (pct 0.81); cross-fold consistency (worst fold mean net) 0.32 % (pct 0.80) | — | CONC (2020 = 62 % of R1 net); LOWSAMPLE |
| 3 | IGV | PROPOSED for SD02/SD03 review | opportunity frequency 1.09 events/yr (pct 0.87); recovery success (incl. failures) 64 % (pct 0.89); cross-fold consistency (worst fold mean net) 0.69 % (pct 0.90) | — | QREVIEW |
| 4 | ★ DE | PROPOSED for SD02/SD03 review | opportunity frequency 1.31 events/yr (pct 0.97); net per occupied day $80/day (pct 0.85) | — | LOWSAMPLE |
| 5 | MSFT | PROPOSED for SD02/SD03 review | opportunity frequency 1.20 events/yr (pct 0.92); cross-fold consistency (worst fold mean net) 0.71 % (pct 0.95) | — | unstable rank (3–35) |
| 6 | QQQ | PROPOSED for SD02/SD03 review | opportunity frequency 1.14 events/yr (pct 0.89); cross-fold consistency (worst fold mean net) 0.87 % (pct 1.00) | — | CONC (2021 = 99 % of R1 net); LOWSAMPLE |
| 7 | XLY | PROPOSED for SD02/SD03 review | cross-fold consistency (worst fold mean net) 0.01 % (pct 0.75) | — | LOWSAMPLE; unstable rank (4–56) |
| 8 | SLV | NOT PROPOSED — LOW confidence (8 baseline episodes; unavailable: C5) | recovery success (incl. failures) 75 % (pct 0.98); net per occupied day $203/day (pct 0.98); downside tail (P10 path MAE) -4.7 % (pct 0.87) | cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 88 % of R1 net); LOWSAMPLE; unstable rank (1–43) |
| 9 | ★ GDX | PROPOSED for SD02/SD03 review | recovery success (incl. failures) 90 % (pct 1.00); net per occupied day $612/day (pct 1.00); downside tail (P10 path MAE) -4.5 % (pct 0.89) | cross-fold consistency (worst fold mean net) unavailable | CONC (2020 = 58 % of R1 net); LOWSAMPLE; unstable rank (2–57) |
| 10 | SMH | PROPOSED for SD02/SD03 review | opportunity frequency 1.83 events/yr (pct 1.00); recovery success (incl. failures) 61 % (pct 0.87) | downside tail (P10 path MAE) -15.4 % (pct 0.02) | CONC (2021 = 97 % of R1 net) |
| 11 | XME | PROPOSED for SD02/SD03 review | opportunity frequency 1.09 events/yr (pct 0.87); recovery success (incl. failures) 65 % (pct 0.91) | — | LOWSAMPLE |
| 12 | XLB | PROPOSED for SD02/SD03 review | net per occupied day $112/day (pct 0.97); downside tail (P10 path MAE) -3.6 % (pct 0.98) | cross-fold consistency (worst fold mean net) unavailable | CONC (2020 = 157 % of R1 net); LOWSAMPLE |
| 13 | IWM | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) | recovery success (incl. failures) 67 % (pct 0.95); net per occupied day $110/day (pct 0.93) | cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 72 % of R1 net); LOWSAMPLE; unstable rank (8–41) |
| 14 | XHB | PROPOSED for SD02/SD03 review | opportunity frequency 1.03 events/yr (pct 0.84); recovery success (incl. failures) 60 % (pct 0.82) | cross-fold consistency (worst fold mean net) -2.29 % (pct 0.20) | CONC (2021 = 599 % of R1 net); LOWSAMPLE |
| 15 | IJR | PROPOSED for SD02/SD03 review | net per occupied day $102/day (pct 0.88) | cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 85 % of R1 net); LOWSAMPLE; unstable rank (9–47) |
| 16 | ★ VGT | PROPOSED for SD02/SD03 review | opportunity frequency 1.26 events/yr (pct 0.95) | downside tail (P10 path MAE) -10.5 % (pct 0.21) | — |
| 17 | XBI | PROPOSED for SD02/SD03 review | opportunity frequency 0.91 events/yr (pct 0.77); recovery success (incl. failures) 60 % (pct 0.82) | downside tail (P10 path MAE) -14.9 % (pct 0.04) | CONC (2020 = 93 % of R1 net); LOWSAMPLE |
| 18 | IWF | PROPOSED for SD02/SD03 review | recovery success (incl. failures) 60 % (pct 0.82) | — | CONC (2021 = 58 % of R1 net); LOWSAMPLE |
| 19 | XLV | PROPOSED for SD02/SD03 review | net per occupied day $87/day (pct 0.86); downside tail (P10 path MAE) -5.0 % (pct 0.83) | recovery success (incl. failures) 33 % (pct 0.10); cross-fold consistency (worst fold mean net) unavailable | CONC (2021 = 157 % of R1 net); LOWSAMPLE |
| 20 | KRE | PROPOSED for SD02/SD03 review | — | cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 212 % of R1 net); LOWSAMPLE |
| 21 | KBE | PROPOSED for SD02/SD03 review | opportunity frequency 0.97 events/yr (pct 0.81) | cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 22 | XLK | PROPOSED for SD02/SD03 review | opportunity frequency 1.20 events/yr (pct 0.92) | downside tail (P10 path MAE) -11.8 % (pct 0.09) | CONC (2021 = 76 % of R1 net); LOWSAMPLE |
| 23 | TSLA | PROPOSED for SD02/SD03 review | opportunity frequency 1.43 events/yr (pct 0.98); recovery success (incl. failures) 67 % (pct 0.95) | downside tail (P10 path MAE) -18.9 % (pct 0.00); cross-fold consistency (worst fold mean net) -2.42 % (pct 0.15) | LOWSAMPLE; unstable rank (6–49) |
| 24 | EWW | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) | downside tail (P10 path MAE) -4.2 % (pct 0.91) | cross-fold consistency (worst fold mean net) unavailable | CONC (2023 = 100 % of R1 net); LOWSAMPLE |
| 25 | ILF | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) | downside tail (P10 path MAE) -5.1 % (pct 0.81) | cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 55 % of R1 net); LOWSAMPLE; unstable rank (8–38) |
| 26 | EWY | NOT PROPOSED — LOW confidence (7 baseline episodes; unavailable: C5) | net per occupied day $109/day (pct 0.92); downside tail (P10 path MAE) -5.1 % (pct 0.79) | cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 27 | ★ ITB | RESERVE (qualifies, beyond the first 20) | opportunity frequency 1.20 events/yr (pct 0.92) | net per occupied day −$15/day (pct 0.15); cross-fold consistency (worst fold mean net) -2.21 % (pct 0.25) | LOWSAMPLE |
| 28 | MTUM | RESERVE (qualifies, beyond the first 20) | — | cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 29 | IWN | NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5) | — | recovery success (incl. failures) 38 % (pct 0.19); cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 91 % of R1 net); LOWSAMPLE; unstable rank (22–57) |
| 30 | XRT | RESERVE (qualifies, beyond the first 20) | opportunity frequency 0.97 events/yr (pct 0.81) | net per occupied day $0/day (pct 0.22) | LOWSAMPLE; unstable rank (20–50) |
| 31 | XLP | RESERVE (qualifies, beyond the first 20) | downside tail (P10 path MAE) -3.8 % (pct 0.94) | recovery success (incl. failures) 40 % (pct 0.23); cross-fold consistency (worst fold mean net) unavailable | CONC (2020 = 126 % of R1 net); LOWSAMPLE |
| 32 | GLD | NOT PROPOSED — LOW confidence (7 baseline episodes; unavailable: C5) | downside tail (P10 path MAE) -4.9 % (pct 0.85) | recovery success (incl. failures) 20 % (pct 0.01); cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE; unstable rank (19–54) |
| 33 | KIE | NOT PROPOSED — liquidity CLEAR FAIL (F1 median $7.2M; F1 P10 $3.0M; F2 median $11.7M; F2 P10 $4.8M) | opportunity frequency 0.91 events/yr (pct 0.77) | recovery success (incl. failures) 40 % (pct 0.23); net per occupied day −$4/day (pct 0.19); cross-fold consistency (worst fold mean net) unavailable | CONC (2024 = 982 % of R1 net); LOWSAMPLE; QREVIEW; unstable rank (4–39) |
| 34 | XLE | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) 33 % (pct 0.10); net per occupied day −$27/day (pct 0.12) | LOWSAMPLE |
| 35 | ★ DIS | NOT PROPOSED — score not above the median | downside tail (P10 path MAE) -6.2 % (pct 0.77) | recovery success (incl. failures) 36 % (pct 0.15); cross-fold consistency (worst fold mean net) unavailable | CONC (2018 = 165 % of R1 net); LOWSAMPLE |
| 36 | XLF | NOT PROPOSED — score not above the median | recovery success (incl. failures) 59 % (pct 0.77) | downside tail (P10 path MAE) -10.8 % (pct 0.17); cross-fold consistency (worst fold mean net) -4.62 % (pct 0.00) | CONC (2024 = 154 % of R1 net); LOWSAMPLE; unstable rank (3–47) |
| 37 | EWJ | NOT PROPOSED — score not above the median | downside tail (P10 path MAE) -2.6 % (pct 1.00) | recovery success (incl. failures) 30 % (pct 0.04); cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 156 % of R1 net); LOWSAMPLE |
| 38 | VOOG | NOT PROPOSED — liquidity CLEAR FAIL (F1 median $6.5M; F1 P10 $3.2M; F2 median $23.6M) | — | downside tail (P10 path MAE) -11.3 % (pct 0.11); cross-fold consistency (worst fold mean net) unavailable | CONC (2021 = 67 % of R1 net); LOWSAMPLE; QREVIEW |
| 39 | EWZ | NOT PROPOSED — score not above the median | — | net per occupied day −$65/day (pct 0.00); cross-fold consistency (worst fold mean net) unavailable | CONC (2018 = 967 % of R1 net); LOWSAMPLE; unstable rank (4–44) |
| 40 | SPLV | NOT PROPOSED — score not above the median | net per occupied day $79/day (pct 0.83) | recovery success (incl. failures) 32 % (pct 0.06); cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 41 | VPU | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) 36 % (pct 0.15); cross-fold consistency (worst fold mean net) -3.23 % (pct 0.05) | LOWSAMPLE; QREVIEW |
| 42 | DBC | NOT PROPOSED — score not above the median | — | net per occupied day −$26/day (pct 0.14); downside tail (P10 path MAE) -10.8 % (pct 0.15); cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 43 | XLU | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) 40 % (pct 0.23); net per occupied day −$1/day (pct 0.20); downside tail (P10 path MAE) -10.1 % (pct 0.23); cross-fold consistency (worst fold mean net) -2.58 % (pct 0.10) | LOWSAMPLE |
| 44 | QUAL | NOT PROPOSED — score not above the median | — | net per occupied day $1/day (pct 0.24); downside tail (P10 path MAE) -10.5 % (pct 0.19); cross-fold consistency (worst fold mean net) unavailable | CONC (2024 = 74 % of R1 net); LOWSAMPLE; QREVIEW; unstable rank (10–52) |
| 45 | INDA | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) 36 % (pct 0.15); net per occupied day −$12/day (pct 0.17); cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 46 | XOP | NOT PROPOSED — score not above the median | — | net per occupied day −$32/day (pct 0.10); downside tail (P10 path MAE) -11.1 % (pct 0.13); cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 452 % of R1 net); LOWSAMPLE |
| 47 | EFA | NOT PROPOSED — score not above the median | net per occupied day $67/day (pct 0.76) | recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2021 = 87 % of R1 net); LOWSAMPLE; unstable rank (18–54) |
| 48 | IJH | NOT PROPOSED — score not above the median | — | net per occupied day −$42/day (pct 0.03); downside tail (P10 path MAE) -12.3 % (pct 0.06); cross-fold consistency (worst fold mean net) unavailable | CONC (2021 = 77 % of R1 net); LOWSAMPLE |
| 49 | USMV | NOT PROPOSED — score not above the median | net per occupied day $107/day (pct 0.90) | opportunity frequency 0.40 events/yr (pct 0.16); recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 50 | IAU | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE; unstable rank (20–55) |
| 51 | EEM | NOT PROPOSED — score not above the median | net per occupied day $76/day (pct 0.80) | opportunity frequency 0.40 events/yr (pct 0.16); recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 52 | TLT | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) 20 % (pct 0.01); cross-fold consistency (worst fold mean net) unavailable | CONC (2019 = 404 % of R1 net); LOWSAMPLE |
| 53 | VIG | NOT PROPOSED — score not above the median | net per occupied day $72/day (pct 0.78) | opportunity frequency 0.40 events/yr (pct 0.16); recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2018 = 53 % of R1 net); LOWSAMPLE |
| 54 | VGK | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2021 = 122 % of R1 net); LOWSAMPLE |
| 55 | IEMG | NOT PROPOSED — score not above the median | — | opportunity frequency 0.40 events/yr (pct 0.16); recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 80 % of R1 net); LOWSAMPLE; unstable rank (15–57) |
| 56 | EDV | NOT PROPOSED — liquidity CLEAR FAIL (F1 median $7.4M; F1 P10 $2.7M; F2 median $27.4M; F3 median $27.3M) | — | opportunity frequency 0.34 events/yr (pct 0.11); recovery success (incl. failures) unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2019 = 156 % of R1 net); LOWSAMPLE; QREVIEW; unstable rank (24–60) |
| 57 | XLI | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) unavailable; net per occupied day −$38/day (pct 0.07); downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2021 = 8731 % of R1 net); LOWSAMPLE |
| 58 | FXI | NOT PROPOSED — score not above the median | — | recovery success (incl. failures) unavailable; net per occupied day −$39/day (pct 0.05); downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE |
| 59 | IWD | NOT PROPOSED — score not above the median | — | opportunity frequency 0.40 events/yr (pct 0.16); recovery success (incl. failures) unavailable; net per occupied day −$34/day (pct 0.08); downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2024 = 576 % of R1 net); LOWSAMPLE; unstable rank (22–59) |
| 60 | RSP | NOT PROPOSED — score not above the median | — | opportunity frequency 0.40 events/yr (pct 0.16); recovery success (incl. failures) unavailable; net per occupied day −$47/day (pct 0.02); downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2016 = 814 % of R1 net); LOWSAMPLE |
| 61 | LQD | NOT PROPOSED — score not above the median | — | opportunity frequency 0.23 events/yr (pct 0.08); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2020 = 371 % of R1 net); LOWSAMPLE; MININSUF |
| 62 | TIP | NOT PROPOSED — score not above the median | — | opportunity frequency 0.23 events/yr (pct 0.08); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2020 = 77 % of R1 net); LOWSAMPLE; MININSUF |
| 63 | AGG | NOT PROPOSED — score not above the median | — | opportunity frequency 0.17 events/yr (pct 0.05); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | CONC (2020 = 342 % of R1 net); LOWSAMPLE; MININSUF |
| 64 | HYG | NOT PROPOSED — score not above the median | — | opportunity frequency 0.17 events/yr (pct 0.05); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE; MININSUF |
| 65 | IEF | NOT PROPOSED — score not above the median | — | opportunity frequency 0.17 events/yr (pct 0.05); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE; MININSUF |
| 66 | EMB | NOT PROPOSED — score not above the median | — | opportunity frequency 0.11 events/yr (pct 0.02); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE; MININSUF |
| 67 | SHY | NOT PROPOSED — score not above the median | — | opportunity frequency 0.00 events/yr (pct 0.00); recovery success (incl. failures) unavailable; net per occupied day unavailable; downside tail (P10 path MAE) unavailable; cross-fold consistency (worst fold mean net) unavailable | LOWSAMPLE; MININSUF |

## 6. The six reference securities on the same footing

| Ticker | Rank | Score | Liquidity | Confidence | Candidate | Rank range | Note |
|---|---|---|---|---|---|---|---|
| DE | 4 | 0.720 | CLEAR PASS | MEDIUM | proposed | 3–11 | PROPOSED for SD02/SD03 review |
| DIS | 35 | 0.352 | CLEAR PASS | MEDIUM | — | 31–60 | NOT PROPOSED — score not above the median |
| GDX | 9 | 0.651 | CLEAR PASS | MEDIUM | proposed | 2–57 | PROPOSED for SD02/SD03 review |
| ITB | 27 | 0.440 | CLEAR PASS | MEDIUM | reserve | 17–38 | RESERVE (qualifies, beyond the first 20) |
| IYT | 1 | 0.792 | REVIEW | MEDIUM | review-liquidity | 1–46 | REVIEW — liquidity borderline (F4 median $29.5M) |
| VGT | 16 | 0.559 | CLEAR PASS | HIGH | proposed | 1–23 | PROPOSED for SD02/SD03 review |

## 7. Top 20 by score — candidate cards

### 1. ★ IYT — iShares U.S. Transportation ETF (equity)

- **Status:** REVIEW — liquidity borderline (F4 median $29.5M). Score 0.792; confidence MEDIUM; liquidity REVIEW; profile frequent & slow; rank range 1–46 over the 11 variants.
- **Events:** 14 at 5 % (1.60/yr), 7 at 10 %, 2 at 15 %; 14 baseline episodes.
- **Recovery:** R1 31 % of 13 complete events (1 censored), median 13 days to the target; R2 50 % (n 6); R3 50 % (n 2). By fold (R1 hit rate, n): F1 29 % (7), F2 50 % (4), F3 0 % (1), F4 0 % (1).
- **Economics (R1 proxy, $100k slot):** 13 non-overlapping trades, Σ net $4,782 over 344 occupied days = $14/day; event net median -1.2 %, P10 -4.4 %; P10 adverse path -5.3 %; 7 losing trades; long-hold (> 30 d) share -344 %.
- **Central-grid medians:** C1 1.03/yr, C2 46 %, C3 $112/day, C4 -3.8 %, C5 0.65 %.
- **Strengths:** opportunity frequency 1.03 events/yr (pct 0.84); net per occupied day $112/day (pct 0.95); downside tail (P10 path MAE) -3.8 % (pct 0.96); cross-fold consistency (worst fold mean net) 0.65 % (pct 0.85). **Weaknesses:** —. **Flags:** CONC (2016 = 123 % of R1 net); LOWSAMPLE; QREVIEW; unstable rank (1–46).
- **Liquidity:** median day $35.9M, lowest cohort median $29.5M; 33 entry windows, 0 with $100k > 10 % of the first hour.

### 2. IBB — iShares Biotechnology ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.782; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 1–25 over the 11 variants.
- **Events:** 10 at 5 % (1.14/yr), 8 at 10 %, 5 at 15 %; 10 baseline episodes.
- **Recovery:** R1 60 % of 10 complete events (0 censored), median 8 days to the target; R2 62 % (n 8); R3 80 % (n 5). By fold (R1 hit rate, n): F1 50 % (4), F2 67 % (6), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 10 non-overlapping trades, Σ net $21,463 over 181 occupied days = $119/day; event net median 4.6 %, P10 -4.9 %; P10 adverse path -5.5 %; 4 losing trades; long-hold (> 30 d) share -68 %.
- **Central-grid medians:** C1 0.91/yr, C2 60 %, C3 $79/day, C4 -6.4 %, C5 0.32 %.
- **Strengths:** opportunity frequency 0.91 events/yr (pct 0.77); recovery success (incl. failures) 60 % (pct 0.82); net per occupied day $79/day (pct 0.81); cross-fold consistency (worst fold mean net) 0.32 % (pct 0.80). **Weaknesses:** —. **Flags:** CONC (2020 = 62 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $263.4M, lowest cohort median $174.9M; 28 entry windows, 0 with $100k > 10 % of the first hour.

### 3. IGV — iShares Expanded Tech-Software Sector ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.758; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 1–17 over the 11 variants.
- **Events:** 21 at 5 % (2.40/yr), 7 at 10 %, 4 at 15 %; 21 baseline episodes.
- **Recovery:** R1 60 % of 20 complete events (1 censored), median 12 days to the target; R2 71 % (n 7); R3 75 % (n 4). By fold (R1 hit rate, n): F1 64 % (11), F2 56 % (9), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 20 non-overlapping trades, Σ net $36,452 over 432 occupied days = $84/day; event net median 5.0 %, P10 -4.6 %; P10 adverse path -8.2 %; 5 losing trades; long-hold (> 30 d) share -86 %.
- **Central-grid medians:** C1 1.09/yr, C2 64 %, C3 $61/day, C4 -8.5 %, C5 0.69 %.
- **Strengths:** opportunity frequency 1.09 events/yr (pct 0.87); recovery success (incl. failures) 64 % (pct 0.89); cross-fold consistency (worst fold mean net) 0.69 % (pct 0.90). **Weaknesses:** —. **Flags:** QREVIEW.
- **Liquidity:** median day $159.8M, lowest cohort median $33.0M; 39 entry windows, 0 with $100k > 10 % of the first hour.

### 4. ★ DE — Deere & Company (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.720; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 3–11 over the 11 variants.
- **Events:** 18 at 5 % (2.06/yr), 10 at 10 %, 6 at 15 %; 18 baseline episodes.
- **Recovery:** R1 59 % of 17 complete events (1 censored), median 5 days to the target; R2 80 % (n 10); R3 33 % (n 6). By fold (R1 hit rate, n): F1 33 % (6), F2 83 % (6), F3 60 % (5), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 17 non-overlapping trades, Σ net $29,830 over 320 occupied days = $93/day; event net median 3.8 %, P10 -6.1 %; P10 adverse path -8.5 %; 5 losing trades; long-hold (> 30 d) share -82 %.
- **Central-grid medians:** C1 1.31/yr, C2 59 %, C3 $80/day, C4 -8.2 %, C5 -0.75 %.
- **Strengths:** opportunity frequency 1.31 events/yr (pct 0.97); net per occupied day $80/day (pct 0.85). **Weaknesses:** —. **Flags:** LOWSAMPLE.
- **Liquidity:** median day $328.8M, lowest cohort median $235.2M; 39 entry windows, 0 with $100k > 10 % of the first hour.

### 5. MSFT — Microsoft Corporation (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.704; confidence HIGH; liquidity CLEAR PASS; profile frequent & fast; rank range 3–35 over the 11 variants.
- **Events:** 20 at 5 % (2.29/yr), 8 at 10 %, 4 at 15 %; 20 baseline episodes.
- **Recovery:** R1 55 % of 20 complete events (0 censored), median 14 days to the target; R2 38 % (n 8); R3 75 % (n 4). By fold (R1 hit rate, n): F1 71 % (7), F2 56 % (9), F3 50 % (2), F4 0 % (2).
- **Economics (R1 proxy, $100k slot):** 20 non-overlapping trades, Σ net $36,880 over 444 occupied days = $83/day; event net median 3.9 %, P10 -5.5 %; P10 adverse path -7.5 %; 6 losing trades; long-hold (> 30 d) share -63 %.
- **Central-grid medians:** C1 1.20/yr, C2 54 %, C3 $51/day, C4 -7.9 %, C5 0.71 %.
- **Strengths:** opportunity frequency 1.20 events/yr (pct 0.92); cross-fold consistency (worst fold mean net) 0.71 % (pct 0.95). **Weaknesses:** —. **Flags:** unstable rank (3–35).
- **Liquidity:** median day $4,283.3M, lowest cohort median $1,814.2M; 42 entry windows, 0 with $100k > 10 % of the first hour.

### 6. QQQ — Invesco QQQ Trust, Series 1 (Nasdaq-100) (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.696; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & slow; rank range 4–16 over the 11 variants.
- **Events:** 16 at 5 % (1.83/yr), 9 at 10 %, 3 at 15 %; 16 baseline episodes.
- **Recovery:** R1 47 % of 15 complete events (0 censored), median 25 days to the target; R2 67 % (n 9); R3 100 % (n 3). By fold (R1 hit rate, n): F1 43 % (7), F2 50 % (6), F3 – (0), F4 50 % (2).
- **Economics (R1 proxy, $100k slot):** 15 non-overlapping trades, Σ net $13,333 over 409 occupied days = $33/day; event net median 3.5 %, P10 -3.2 %; P10 adverse path -8.8 %; 6 losing trades; long-hold (> 30 d) share -127 %.
- **Central-grid medians:** C1 1.14/yr, C2 55 %, C3 $50/day, C4 -8.3 %, C5 0.87 %.
- **Strengths:** opportunity frequency 1.14 events/yr (pct 0.89); cross-fold consistency (worst fold mean net) 0.87 % (pct 1.00). **Weaknesses:** —. **Flags:** CONC (2021 = 99 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $9,138.8M, lowest cohort median $3,942.2M; 35 entry windows, 0 with $100k > 10 % of the first hour.

### 7. XLY — Consumer Discretionary Select Sector SPDR Fund (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.663; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & slow; rank range 4–56 over the 11 variants.
- **Events:** 15 at 5 % (1.72/yr), 4 at 10 %, 3 at 15 %; 15 baseline episodes.
- **Recovery:** R1 36 % of 14 complete events (1 censored), median 9 days to the target; R2 75 % (n 4); R3 33 % (n 3). By fold (R1 hit rate, n): F1 50 % (6), F2 29 % (7), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 14 non-overlapping trades, Σ net $24,302 over 345 occupied days = $70/day; event net median 3.9 %, P10 0.8 %; P10 adverse path -5.0 %; 1 losing trades; long-hold (> 30 d) share -1 %.
- **Central-grid medians:** C1 0.74/yr, C2 56 %, C3 $63/day, C4 -7.0 %, C5 0.01 %.
- **Strengths:** cross-fold consistency (worst fold mean net) 0.01 % (pct 0.75). **Weaknesses:** —. **Flags:** LOWSAMPLE; unstable rank (4–56).
- **Liquidity:** median day $538.4M, lowest cohort median $400.1M; 30 entry windows, 0 with $100k > 10 % of the first hour.

### 8. SLV — iShares Silver Trust (commodity / precious metals)

- **Status:** NOT PROPOSED — LOW confidence (8 baseline episodes; unavailable: C5). Score 0.655; confidence LOW; liquidity CLEAR PASS; profile infrequent & fast; rank range 1–43 over the 11 variants.
- **Events:** 8 at 5 % (0.91/yr), 5 at 10 %, 4 at 15 %; 8 baseline episodes.
- **Recovery:** R1 62 % of 8 complete events (0 censored), median 7 days to the target; R2 80 % (n 5); R3 67 % (n 3). By fold (R1 hit rate, n): F1 75 % (4), F2 100 % (1), F3 – (0), F4 33 % (3).
- **Economics (R1 proxy, $100k slot):** 8 non-overlapping trades, Σ net $18,329 over 137 occupied days = $134/day; event net median 4.3 %, P10 -5.4 %; P10 adverse path -7.2 %; 2 losing trades; long-hold (> 30 d) share -67 %.
- **Central-grid medians:** C1 0.57/yr, C2 75 %, C3 $203/day, C4 -4.7 %, C5 –.
- **Strengths:** recovery success (incl. failures) 75 % (pct 0.98); net per occupied day $203/day (pct 0.98); downside tail (P10 path MAE) -4.7 % (pct 0.87). **Weaknesses:** cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2016 = 88 % of R1 net); LOWSAMPLE; unstable rank (1–43).
- **Liquidity:** median day $267.8M, lowest cohort median $115.9M; 19 entry windows, 0 with $100k > 10 % of the first hour.

### 9. ★ GDX — VanEck Gold Miners ETF (commodity / precious metals)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.651; confidence MEDIUM; liquidity CLEAR PASS; profile infrequent & fast; rank range 2–57 over the 11 variants.
- **Events:** 10 at 5 % (1.14/yr), 4 at 10 %, 2 at 15 %; 10 baseline episodes.
- **Recovery:** R1 90 % of 10 complete events (0 censored), median 4 days to the target; R2 100 % (n 4); R3 100 % (n 2). By fold (R1 hit rate, n): F1 83 % (6), F2 100 % (4), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 10 non-overlapping trades, Σ net $51,032 over 79 occupied days = $646/day; event net median 6.8 %, P10 -0.2 %; P10 adverse path -3.9 %; 1 losing trades; long-hold (> 30 d) share -15 %.
- **Central-grid medians:** C1 0.51/yr, C2 90 %, C3 $612/day, C4 -4.5 %, C5 –.
- **Strengths:** recovery success (incl. failures) 90 % (pct 1.00); net per occupied day $612/day (pct 1.00); downside tail (P10 path MAE) -4.5 % (pct 0.89). **Weaknesses:** cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2020 = 58 % of R1 net); LOWSAMPLE; unstable rank (2–57).
- **Liquidity:** median day $686.3M, lowest cohort median $569.4M; 15 entry windows, 0 with $100k > 10 % of the first hour.

### 10. SMH — VanEck Semiconductor ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.648; confidence HIGH; liquidity CLEAR PASS; profile frequent & slow; rank range 2–15 over the 11 variants.
- **Events:** 27 at 5 % (3.09/yr), 12 at 10 %, 6 at 15 %; 27 baseline episodes.
- **Recovery:** R1 48 % of 27 complete events (0 censored), median 11 days to the target; R2 58 % (n 12); R3 67 % (n 6). By fold (R1 hit rate, n): F1 44 % (9), F2 58 % (12), F3 0 % (2), F4 50 % (4).
- **Economics (R1 proxy, $100k slot):** 27 non-overlapping trades, Σ net $22,635 over 612 occupied days = $37/day; event net median 4.0 %, P10 -6.7 %; P10 adverse path -12.4 %; 11 losing trades; long-hold (> 30 d) share -227 %.
- **Central-grid medians:** C1 1.83/yr, C2 61 %, C3 $58/day, C4 -15.4 %, C5 -0.37 %.
- **Strengths:** opportunity frequency 1.83 events/yr (pct 1.00); recovery success (incl. failures) 61 % (pct 0.87). **Weaknesses:** downside tail (P10 path MAE) -15.4 % (pct 0.02). **Flags:** CONC (2021 = 97 % of R1 net).
- **Liquidity:** median day $652.9M, lowest cohort median $350.8M; 59 entry windows, 0 with $100k > 10 % of the first hour.

### 11. XME — SPDR S&P Metals & Mining ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.618; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 1–15 over the 11 variants.
- **Events:** 14 at 5 % (1.60/yr), 8 at 10 %, 7 at 15 %; 14 baseline episodes.
- **Recovery:** R1 43 % of 14 complete events (0 censored), median 8 days to the target; R2 57 % (n 7); R3 67 % (n 6). By fold (R1 hit rate, n): F1 17 % (6), F2 75 % (4), F3 67 % (3), F4 0 % (1).
- **Economics (R1 proxy, $100k slot):** 14 non-overlapping trades, Σ net −$21,068 over 307 occupied days = −$69/day; event net median 0.6 %, P10 -12.4 %; P10 adverse path -11.3 %; 7 losing trades; long-hold (> 30 d) share –.
- **Central-grid medians:** C1 1.09/yr, C2 65 %, C3 $67/day, C4 -9.4 %, C5 -1.67 %.
- **Strengths:** opportunity frequency 1.09 events/yr (pct 0.87); recovery success (incl. failures) 65 % (pct 0.91). **Weaknesses:** —. **Flags:** LOWSAMPLE.
- **Liquidity:** median day $110.5M, lowest cohort median $79.9M; 35 entry windows, 0 with $100k > 10 % of the first hour.

### 12. XLB — Materials Select Sector SPDR Fund (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.588; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & slow; rank range 1–20 over the 11 variants.
- **Events:** 10 at 5 % (1.14/yr), 4 at 10 %, 3 at 15 %; 10 baseline episodes.
- **Recovery:** R1 40 % of 10 complete events (0 censored), median 22 days to the target; R2 100 % (n 3); R3 67 % (n 3). By fold (R1 hit rate, n): F1 33 % (3), F2 75 % (4), F3 0 % (1), F4 0 % (2).
- **Economics (R1 proxy, $100k slot):** 10 non-overlapping trades, Σ net $3,194 over 286 occupied days = $11/day; event net median 0.9 %, P10 -5.0 %; P10 adverse path -3.7 %; 5 losing trades; long-hold (> 30 d) share -480 %.
- **Central-grid medians:** C1 0.63/yr, C2 53 %, C3 $112/day, C4 -3.6 %, C5 –.
- **Strengths:** net per occupied day $112/day (pct 0.97); downside tail (P10 path MAE) -3.6 % (pct 0.98). **Weaknesses:** cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2020 = 157 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $343.1M, lowest cohort median $260.3M; 24 entry windows, 0 with $100k > 10 % of the first hour.

### 13. IWM — iShares Russell 2000 ETF (equity)

- **Status:** NOT PROPOSED — LOW confidence (9 baseline episodes; unavailable: C5). Score 0.565; confidence LOW; liquidity CLEAR PASS; profile infrequent & slow; rank range 8–41 over the 11 variants.
- **Events:** 9 at 5 % (1.03/yr), 2 at 10 %, 2 at 15 %; 9 baseline episodes.
- **Recovery:** R1 56 % of 9 complete events (0 censored), median 11 days to the target; R2 0 % (n 2); R3 0 % (n 2). By fold (R1 hit rate, n): F1 67 % (6), F2 33 % (3), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 9 non-overlapping trades, Σ net $20,561 over 187 occupied days = $110/day; event net median 4.3 %, P10 -3.4 %; P10 adverse path -7.2 %; 2 losing trades; long-hold (> 30 d) share -25 %.
- **Central-grid medians:** C1 0.46/yr, C2 67 %, C3 $110/day, C4 -6.7 %, C5 –.
- **Strengths:** recovery success (incl. failures) 67 % (pct 0.95); net per occupied day $110/day (pct 0.93). **Weaknesses:** cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2016 = 72 % of R1 net); LOWSAMPLE; unstable rank (8–41).
- **Liquidity:** median day $3,860.3M, lowest cohort median $2,871.8M; 18 entry windows, 0 with $100k > 10 % of the first hour.

### 14. XHB — SPDR S&P Homebuilders ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.561; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 6–31 over the 11 variants.
- **Events:** 15 at 5 % (1.72/yr), 8 at 10 %, 5 at 15 %; 15 baseline episodes.
- **Recovery:** R1 60 % of 15 complete events (0 censored), median 9 days to the target; R2 57 % (n 7); R3 25 % (n 4). By fold (R1 hit rate, n): F1 50 % (4), F2 71 % (7), F3 – (0), F4 50 % (4).
- **Economics (R1 proxy, $100k slot):** 15 non-overlapping trades, Σ net $2,787 over 314 occupied days = $9/day; event net median 4.5 %, P10 -7.8 %; P10 adverse path -7.2 %; 4 losing trades; long-hold (> 30 d) share -1672 %.
- **Central-grid medians:** C1 1.03/yr, C2 60 %, C3 $21/day, C4 -7.2 %, C5 -2.29 %.
- **Strengths:** opportunity frequency 1.03 events/yr (pct 0.84); recovery success (incl. failures) 60 % (pct 0.82). **Weaknesses:** cross-fold consistency (worst fold mean net) -2.29 % (pct 0.20). **Flags:** CONC (2021 = 599 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $124.2M, lowest cohort median $77.6M; 37 entry windows, 0 with $100k > 10 % of the first hour.

### 15. IJR — iShares Core S&P Small-Cap ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.561; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 9–47 over the 11 variants.
- **Events:** 11 at 5 % (1.26/yr), 3 at 10 %, 2 at 15 %; 11 baseline episodes.
- **Recovery:** R1 50 % of 10 complete events (1 censored), median 12 days to the target; R2 67 % (n 3); R3 50 % (n 2). By fold (R1 hit rate, n): F1 71 % (7), F2 0 % (3), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 10 non-overlapping trades, Σ net $22,933 over 234 occupied days = $98/day; event net median 3.9 %, P10 -2.3 %; P10 adverse path -6.2 %; 3 losing trades; long-hold (> 30 d) share -25 %.
- **Central-grid medians:** C1 0.63/yr, C2 57 %, C3 $102/day, C4 -6.2 %, C5 –.
- **Strengths:** net per occupied day $102/day (pct 0.88). **Weaknesses:** cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2016 = 85 % of R1 net); LOWSAMPLE; unstable rank (9–47).
- **Liquidity:** median day $291.1M, lowest cohort median $197.0M; 22 entry windows, 0 with $100k > 10 % of the first hour.

### 16. ★ VGT — Vanguard Information Technology ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.559; confidence HIGH; liquidity CLEAR PASS; profile frequent & slow; rank range 1–23 over the 11 variants.
- **Events:** 20 at 5 % (2.29/yr), 8 at 10 %, 4 at 15 %; 20 baseline episodes.
- **Recovery:** R1 55 % of 20 complete events (0 censored), median 14 days to the target; R2 62 % (n 8); R3 50 % (n 4). By fold (R1 hit rate, n): F1 67 % (9), F2 43 % (7), F3 0 % (1), F4 67 % (3).
- **Economics (R1 proxy, $100k slot):** 20 non-overlapping trades, Σ net $28,531 over 489 occupied days = $58/day; event net median 4.4 %, P10 -3.2 %; P10 adverse path -10.2 %; 7 losing trades; long-hold (> 30 d) share -82 %.
- **Central-grid medians:** C1 1.26/yr, C2 57 %, C3 $47/day, C4 -10.5 %, C5 -1.19 %.
- **Strengths:** opportunity frequency 1.26 events/yr (pct 0.95). **Weaknesses:** downside tail (P10 path MAE) -10.5 % (pct 0.21). **Flags:** —.
- **Liquidity:** median day $139.2M, lowest cohort median $67.6M; 41 entry windows, 0 with $100k > 10 % of the first hour.

### 17. XBI — SPDR S&P Biotech ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.555; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 9–31 over the 11 variants.
- **Events:** 13 at 5 % (1.49/yr), 6 at 10 %, 4 at 15 %; 13 baseline episodes.
- **Recovery:** R1 54 % of 13 complete events (0 censored), median 8 days to the target; R2 67 % (n 6); R3 50 % (n 4). By fold (R1 hit rate, n): F1 43 % (7), F2 67 % (6), F3 – (0), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 13 non-overlapping trades, Σ net $18,610 over 280 occupied days = $66/day; event net median 5.3 %, P10 -12.1 %; P10 adverse path -14.9 %; 4 losing trades; long-hold (> 30 d) share -178 %.
- **Central-grid medians:** C1 0.91/yr, C2 60 %, C3 $47/day, C4 -14.9 %, C5 -0.43 %.
- **Strengths:** opportunity frequency 0.91 events/yr (pct 0.77); recovery success (incl. failures) 60 % (pct 0.82). **Weaknesses:** downside tail (P10 path MAE) -14.9 % (pct 0.04). **Flags:** CONC (2020 = 93 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $510.6M, lowest cohort median $329.5M; 30 entry windows, 0 with $100k > 10 % of the first hour.

### 18. IWF — iShares Russell 1000 Growth ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.515; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 15–29 over the 11 variants.
- **Events:** 16 at 5 % (1.83/yr), 5 at 10 %, 3 at 15 %; 16 baseline episodes.
- **Recovery:** R1 56 % of 16 complete events (0 censored), median 21 days to the target; R2 80 % (n 5); R3 100 % (n 3). By fold (R1 hit rate, n): F1 67 % (6), F2 57 % (7), F3 0 % (1), F4 50 % (2).
- **Economics (R1 proxy, $100k slot):** 16 non-overlapping trades, Σ net $23,156 over 409 occupied days = $57/day; event net median 4.1 %, P10 -2.8 %; P10 adverse path -9.0 %; 4 losing trades; long-hold (> 30 d) share -69 %.
- **Central-grid medians:** C1 0.74/yr, C2 60 %, C3 $45/day, C4 -9.0 %, C5 -1.46 %.
- **Strengths:** recovery success (incl. failures) 60 % (pct 0.82). **Weaknesses:** —. **Flags:** CONC (2021 = 58 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $267.4M, lowest cohort median $171.2M; 32 entry windows, 0 with $100k > 10 % of the first hour.

### 19. XLV — Health Care Select Sector SPDR Fund (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.503; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & fast; rank range 9–29 over the 11 variants.
- **Events:** 12 at 5 % (1.37/yr), 7 at 10 %, 3 at 15 %; 12 baseline episodes.
- **Recovery:** R1 8 % of 12 complete events (0 censored), median 8 days to the target; R2 71 % (n 7); R3 100 % (n 3). By fold (R1 hit rate, n): F1 25 % (4), F2 0 % (4), F3 0 % (2), F4 0 % (2).
- **Economics (R1 proxy, $100k slot):** 12 non-overlapping trades, Σ net $4,144 over 356 occupied days = $12/day; event net median -0.3 %, P10 -3.0 %; P10 adverse path -6.3 %; 6 losing trades; long-hold (> 30 d) share -48 %.
- **Central-grid medians:** C1 0.86/yr, C2 33 %, C3 $87/day, C4 -5.0 %, C5 –.
- **Strengths:** net per occupied day $87/day (pct 0.86); downside tail (P10 path MAE) -5.0 % (pct 0.83). **Weaknesses:** recovery success (incl. failures) 33 % (pct 0.10); cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2021 = 157 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $856.0M, lowest cohort median $600.6M; 29 entry windows, 0 with $100k > 10 % of the first hour.

### 20. KRE — SPDR S&P Regional Banking ETF (equity)

- **Status:** PROPOSED for SD02/SD03 review. Score 0.488; confidence MEDIUM; liquidity CLEAR PASS; profile frequent & slow; rank range 16–40 over the 11 variants.
- **Events:** 12 at 5 % (1.37/yr), 6 at 10 %, 4 at 15 %; 12 baseline episodes.
- **Recovery:** R1 33 % of 12 complete events (0 censored), median 10 days to the target; R2 83 % (n 6); R3 50 % (n 4). By fold (R1 hit rate, n): F1 43 % (7), F2 25 % (4), F3 0 % (1), F4 – (0).
- **Economics (R1 proxy, $100k slot):** 12 non-overlapping trades, Σ net $5,652 over 304 occupied days = $19/day; event net median 0.2 %, P10 -5.3 %; P10 adverse path -8.2 %; 6 losing trades; long-hold (> 30 d) share -277 %.
- **Central-grid medians:** C1 0.86/yr, C2 56 %, C3 $56/day, C4 -8.1 %, C5 –.
- **Strengths:** —. **Weaknesses:** cross-fold consistency (worst fold mean net) unavailable. **Flags:** CONC (2016 = 212 % of R1 net); LOWSAMPLE.
- **Liquidity:** median day $410.7M, lowest cohort median $308.7M; 29 entry windows, 0 with $100k > 10 % of the first hour.

## 8. Alternative rankings (top 15 each; full ranks in `results/scores/rankings.csv`)

| Position | frequency | recovery probability | recovery speed | productivity | downside temporal stability |
|---|---|---|---|---|---|
| 1 | SMH | GDX | TSLA | GDX | IYT |
| 2 | TSLA | SLV | TLT | SLV | IBB |
| 3 | DE | IWM | XLP | XLB | MSFT |
| 4 | VGT | TSLA | GDX | IYT | QQQ |
| 5 | ITB | XME | IWF | IWM | XLY |
| 6 | MSFT | IGV | VIG | EWY | IGV |
| 7 | XLK | SMH | IBB | USMV | DE |
| 8 | QQQ | IBB | XME | IJR | EWJ |
| 9 | IGV | IWF | DE | XLV | XLB |
| 10 | XME | XBI | DIS | DE | XLP |
| 11 | IYT | XHB | ITB | SPLV | EWW |
| 12 | XHB | XLF | MTUM | IBB | XLE |
| 13 | KBE | DE | IGV | EEM | GDX |
| 14 | XRT | IJH | SLV | VIG | SLV |
| 15 | IBB | EWZ | EDV | EFA | GLD |

## 9. Rank instability (primary and ten frozen variants; never used to re-rank)

| # | Ticker | primary | LOO-C1 | LOO-C2 | LOO-C3 | LOO-C4 | LOO-C5 | L20 | L120 | HYS | L2020O | available-only | Range |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | IYT | 1 | 2 | 1 | 3 | 6 | 3 | 3 | 1 | 46 | 11 | 3 | 45 |
| 2 | IBB | 2 | 1 | 2 | 2 | 3 | 4 | 25 | 2 | 5 | 23 | 4 | 24 |
| 3 | IGV | 3 | 3 | 5 | 1 | 1 | 7 | 17 | 5 | 2 | 8 | 5 | 16 |
| 4 | DE | 4 | 7 | 6 | 6 | 4 | 5 | 5 | 11 | 3 | 5 | 7 | 8 |
| 5 | MSFT | 5 | 8 | 3 | 4 | 7 | 12 | 8 | 4 | 35 | 9 | 9 | 32 |
| 6 | QQQ | 6 | 9 | 4 | 5 | 5 | 16 | 7 | 7 | 11 | 7 | 11 | 12 |
| 7 | XLY | 7 | 6 | 7 | 7 | 10 | 13 | 4 | 9 | 56 | 12 | 12 | 52 |
| 8 | SLV | 8 | 5 | 11 | 11 | 12 | 1 | 37 | 43 | 14 | 37 | 1 | 42 |
| 9 | GDX | 9 | 4 | 12 | 14 | 13 | 2 | 6 | 48 | 6 | 57 | 2 | 55 |
| 10 | SMH | 10 | 13 | 10 | 8 | 2 | 14 | 11 | 15 | 8 | 2 | 13 | 13 |
| 11 | XME | 11 | 14 | 13 | 10 | 8 | 10 | 2 | 3 | 1 | 10 | 15 | 14 |
| 12 | XLB | 12 | 11 | 8 | 19 | 20 | 6 | 1 | 10 | 7 | 18 | 6 | 19 |
| 13 | IWM | 13 | 10 | 24 | 21 | 18 | 8 | 19 | 16 | 41 | 13 | 8 | 33 |
| 14 | XHB | 14 | 18 | 18 | 9 | 16 | 11 | 12 | 14 | 31 | 6 | 21 | 25 |
| 15 | IJR | 15 | 12 | 14 | 20 | 19 | 9 | 23 | 21 | 47 | 14 | 10 | 38 |
| 16 | VGT | 16 | 19 | 15 | 12 | 11 | 19 | 16 | 17 | 21 | 1 | 23 | 22 |
| 17 | XBI | 17 | 15 | 20 | 13 | 9 | 26 | 20 | 19 | 16 | 31 | 24 | 22 |
| 18 | IWF | 18 | 17 | 28 | 15 | 17 | 23 | 26 | 18 | 18 | 29 | 28 | 14 |
| 19 | XLV | 19 | 21 | 9 | 29 | 25 | 15 | 22 | 23 | 9 | 27 | 14 | 20 |
| 20 | KRE | 20 | 23 | 26 | 23 | 21 | 17 | 29 | 28 | 40 | 24 | 16 | 24 |
| 21 | KBE | 21 | 24 | 16 | 27 | 22 | 18 | 30 | 13 | 25 | 25 | 17 | 17 |
| 22 | XLK | 22 | 29 | 17 | 18 | 15 | 32 | 24 | 24 | 28 | 17 | 30 | 17 |
| 23 | TSLA | 23 | 31 | 37 | 16 | 14 | 25 | 21 | 6 | 49 | 26 | 33 | 43 |
| 24 | EWW | 24 | 20 | 21 | 22 | 31 | 20 | 14 | 12 | 17 | 20 | 19 | 19 |
| 25 | ILF | 25 | 22 | 25 | 25 | 29 | 21 | 9 | 8 | 38 | 21 | 20 | 30 |
| 26 | EWY | 26 | 16 | 19 | 37 | 30 | 22 | 18 | 22 | 37 | 22 | 22 | 21 |
| 27 | ITB | 27 | 33 | 31 | 17 | 23 | 28 | 28 | 26 | 32 | 19 | 38 | 21 |
| 28 | MTUM | 28 | 27 | 23 | 31 | 27 | 24 | 10 | 27 | 12 | 34 | 25 | 24 |
| 29 | IWN | 29 | 26 | 22 | 35 | 34 | 27 | 32 | 25 | 57 | 30 | 27 | 35 |
| 30 | XRT | 30 | 35 | 32 | 24 | 24 | 38 | 31 | 20 | 50 | 42 | 42 | 30 |
| 31 | XLP | 31 | 25 | 33 | 34 | 50 | 29 | 48 | 30 | 33 | 52 | 34 | 27 |
| 32 | GLD | 32 | 30 | 27 | 41 | 46 | 30 | 49 | 52 | 19 | 54 | 35 | 35 |
| 33 | KIE | 33 | 39 | 35 | 30 | 39 | 31 | 13 | 32 | 4 | 15 | 36 | 35 |
| 34 | XLE | 34 | 38 | 30 | 28 | 33 | 45 | 39 | 36 | 55 | 32 | 46 | 27 |
| 35 | DIS | 35 | 36 | 34 | 32 | 45 | 33 | 36 | 31 | 60 | 33 | 37 | 29 |
| 36 | XLF | 36 | 34 | 45 | 33 | 28 | 34 | 27 | 29 | 13 | 3 | 47 | 44 |
| 37 | EWJ | 37 | 28 | 29 | 38 | 52 | 35 | 35 | 55 | 52 | 28 | 39 | 27 |
| 38 | VOOG | 38 | 37 | 43 | 36 | 26 | 36 | 34 | 34 | 36 | 36 | 40 | 17 |
| 39 | EWZ | 39 | 40 | 44 | 26 | 32 | 37 | 15 | 39 | 42 | 4 | 41 | 40 |
| 40 | SPLV | 40 | 32 | 36 | 47 | 41 | 39 | 43 | 35 | 48 | 50 | 43 | 18 |
| 41 | VPU | 41 | 44 | 38 | 44 | 36 | 40 | 44 | 38 | 39 | 44 | 52 | 16 |
| 42 | DBC | 42 | 50 | 48 | 39 | 35 | 41 | 38 | 44 | 23 | 35 | 48 | 27 |
| 43 | XLU | 43 | 48 | 41 | 42 | 42 | 46 | 47 | 41 | 51 | 41 | 54 | 13 |
| 44 | QUAL | 44 | 42 | 52 | 46 | 40 | 42 | 46 | 42 | 10 | 16 | 49 | 42 |
| 45 | INDA | 45 | 41 | 40 | 43 | 54 | 43 | 53 | 40 | 59 | 40 | 50 | 19 |
| 46 | XOP | 46 | 53 | 51 | 40 | 37 | 44 | 33 | 37 | 44 | 38 | 51 | 20 |
| 47 | EFA | 47 | 49 | 39 | 49 | 38 | 47 | 50 | 47 | 54 | 43 | 18 | 36 |
| 48 | IJH | 48 | 45 | 56 | 45 | 43 | 48 | 41 | 46 | 29 | 39 | 53 | 27 |
| 49 | USMV | 49 | 43 | 42 | 54 | 44 | 49 | 42 | 33 | 26 | 53 | 26 | 28 |
| 50 | IAU | 50 | 51 | 46 | 52 | 47 | 50 | 52 | 53 | 20 | 55 | 29 | 35 |
| 51 | EEM | 51 | 46 | 47 | 55 | 48 | 51 | 51 | 49 | 27 | 46 | 31 | 28 |
| 52 | TLT | 52 | 52 | 50 | 48 | 55 | 52 | 54 | 51 | 53 | 59 | 55 | 11 |
| 53 | VIG | 53 | 47 | 49 | 56 | 49 | 53 | 45 | 54 | 30 | 48 | 32 | 26 |
| 54 | VGK | 54 | 56 | 53 | 50 | 51 | 54 | 57 | 45 | 45 | 47 | 44 | 13 |
| 55 | IEMG | 55 | 54 | 54 | 57 | 53 | 55 | 55 | 50 | 15 | 49 | 45 | 42 |
| 56 | EDV | 56 | 55 | 55 | 60 | 56 | 56 | 60 | 57 | 24 | 60 | 56 | 36 |
| 57 | XLI | 57 | 58 | 57 | 51 | 57 | 57 | 58 | 56 | 43 | 45 | 57 | 15 |
| 58 | FXI | 58 | 59 | 58 | 53 | 58 | 58 | 40 | 58 | 34 | 51 | 58 | 25 |
| 59 | IWD | 59 | 57 | 59 | 58 | 59 | 59 | 56 | 59 | 22 | 58 | 59 | 37 |
| 60 | RSP | 60 | 60 | 60 | 59 | 60 | 60 | 59 | 60 | 58 | 56 | 60 | 4 |
| 61 | LQD | 61 | 61 | 61 | 61 | 61 | 61 | 61 | 61 | 64 | 62 | 61 | 3 |
| 62 | TIP | 62 | 65 | 62 | 62 | 62 | 62 | 62 | 62 | 61 | 64 | 62 | 4 |
| 63 | AGG | 63 | 62 | 63 | 63 | 63 | 63 | 65 | 63 | 65 | 63 | 63 | 3 |
| 64 | HYG | 64 | 63 | 64 | 64 | 64 | 64 | 63 | 64 | 62 | 65 | 64 | 3 |
| 65 | IEF | 65 | 64 | 65 | 65 | 65 | 65 | 66 | 65 | 66 | 61 | 65 | 5 |
| 66 | EMB | 66 | 66 | 66 | 66 | 66 | 66 | 64 | 66 | 63 | 66 | 66 | 3 |
| 67 | SHY | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 0 |

Variants: LOO-Cx = leave one component out; L20 / L120 = 20- and 120-session reference highs; HYS = hysteresis rearm (also rearms when the drawdown from the current trailing high is ≤ θ/2); L2020O = events triggered in 2020 removed; available-only = unavailable components dropped from the mean instead of counting 0.

## 10. Preliminary candidate list for SD02/SD03 review (not an approved universe)

Rule (frozen): liquidity CLEAR PASS, confidence not LOW, not QBLOCK, score above the median of all 67 (0.357); ordered by score; the first 20 proposed, the rest reserve; above-median REVIEW-liquidity names listed apart.

- **Proposed (20):** IBB, IGV, DE ★, MSFT, QQQ, XLY, GDX ★, SMH, XME, XLB, XHB, IJR, VGT ★, XBI, IWF, XLV, KRE, KBE, XLK, TSLA
- **Reserve (4):** ITB, MTUM, XRT, XLP
- **Liquidity review (1):** IYT
- Every other analyzed security stays in the discovery record (sections 1–5) with its reason; nothing is deleted.

## 11. Not analyzed (inventory)

| Ticker | Status | Reason |
|---|---|---|
| AAPL | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| AMD | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| AMZN | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| BTCUSDT | EXCLUDED | non-equity / non-ETF instrument and incompatible currency/venue (brief §2); not opened |
| COPX | EXCLUDED | owner decision (A04C brief §0; SD01 brief §0): COPX excluded from all candidate analysis; metadata only, no file opened |
| GDXJ | BLOCKED | no audited byte-prefix pin / bounded view through 2024-12-31 exists; establishing one would require reading the rows after the boundary (forbidden, brief §2); not opened. Earlier metadata: late start 2016-05-02 |
| GOOGL | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| IGV | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| IWF | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| IWN | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| META | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| MSFT | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| NVDA | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| OIH | BLOCKED | no audited byte-prefix pin / bounded view through 2024-12-31 exists; establishing one would require reading the rows after the boundary (forbidden, brief §2); not opened. Earlier metadata: late start 2016-05-02 |
| QQQ | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| SCHG | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| SMH | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| SOXX | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| SPY | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| VGT | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| VOO | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| VOOG | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| VUG | BLOCKED | daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded view would require reading later rows) and back-adjusted for splits and distributions with future-known factors (incompatible with the causal comparable basis); not opened; SD02 candidate for a bounded re-acquisition |
| XLK | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |
| XLRE | BLOCKED | no audited byte-prefix pin / bounded view through 2024-12-31 exists; establishing one would require reading the rows after the boundary (forbidden, brief §2); not opened. Earlier metadata: two 2016 sessions missing |
| XLY | DUPLICATE (alias of an analyzed canonical minute file) | the canonical minute file is the primary source; the Stooq daily copy is an overlapping vintage, not opened |

## 12. Exploratory disclosure (AMENDMENTS.md AM1; not the frozen ranking)

16 securities have at least one event on the first eligible session (2016-03-31: the detector is armed after the 60-session warmup while the close is already below the threshold). Excluding those events changes ranks by at most 20 places; top 20 without them: IYT, IGV, MSFT, QQQ, XLY, SMH, SLV, GDX, DE, XME, XLB, XHB, VGT, IJR, IWM, IBB, IWF, XLV, XLK, EWW. Details: `results/analysis/am1-first-session.json`.

