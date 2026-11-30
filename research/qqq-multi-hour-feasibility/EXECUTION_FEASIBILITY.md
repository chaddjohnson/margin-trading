# Execution economics and capacity (Priority 1B)

**Summary.** On development data QQQ is one to two orders of magnitude more liquid than the VGT of the earlier studies. A
$100,000 marketable order is a median **0.5–0.7 %** of a typical regular minute's dollar volume (VGT study: 12–25 %), and the
predeclared quote/trade sample shows a median quoted spread of **0.57 bps** (about one cent) and a median effective spread of
**0.50 bps** outside stress. **The $100,000 capacity concern of the VGT study is materially reduced for QQQ** in ordinary
conditions. Two caveats bound the claim: stress opens (March 2020) show quoted spreads up to 57 bps and effective spreads up
to 24 bps, and **the market-behavior results (MARKET_BEHAVIOR.md) show no gross edge for friction to erode**. Friction
scenarios (0/2/5/10/20 bps per side, 11 %/14 % financing) are research assumptions, not realized costs; nothing here
promises attainable 2 bps per side, and price stops do not cap losses (gaps). Evidence category: formal historical research,
development-only descriptive diagnostic.

## 1. Cost and financing assumptions (scenarios, not facts)

| Item | Base | Sensitivities | Status |
|---|---|---|---|
| Friction per side (applied to notional, exact fractional-share accounting) | **5 bps** | 0 (idealized), 2, 10, 20 bps | assumption; round trip ≈ 2× per side |
| Financing on the $100,000 principal | **11 % simple**, calendar nights between the entry and exit session dates (D1's `interestOn`): 0 for a same-session round trip, 1 night ≈ 3.0 bps, a weekend ≈ 9.0 bps | 14 % | assumption; broker settlement and debit timing not modeled |
| Dividends | price-only (not credited) | ≈ 0.30 bps/night average shortfall for overnight observations (`results/data/exdate-check.json`) | convention, disclosed |
| Slot | one fixed $100,000 notional, no compounding, no overlapping funded positions | — | program design; this study runs no funded replay |

## 2. Volume and dollar volume (development D24, `results/execution/clean/liquidity-dollar-volume.csv`)

Dollar volume proxy = close × volume of a regular minute (closing-auction bar excluded).

| Year | Median minute $ | p10 | p90 | Median session $ (regular minutes) |
|---|---:|---:|---:|---:|
| 2016 | 3.65 M | 0.98 M | 14.0 M | 2.32 B |
| 2017 | 4.29 M | 1.10 M | 19.9 M | 3.09 B |
| 2018 | 11.1 M | 3.06 M | 40.2 M | 5.97 B |
| 2019 | 7.23 M | 2.21 M | 27.2 M | 4.52 B |
| 2020 | 17.3 M | 5.83 M | 53.8 M | 8.73 B |
| 2021 | 23.1 M | 8.19 M | 77.6 M | 12.2 B |
| 2022 | 34.4 M | 13.6 M | 100.0 M | 17.3 B |
| 2023 | 29.6 M | 12.9 M | 81.6 M | 15.7 B |
| 2024 | 26.2 M | 10.5 M | 76.4 M | 14.4 B |
| **all** | **15.7 M** | 2.61 M | 61.2 M | 9.20 B |

**Time of day:** median minute $ 34.7 M at 09:30–09:59 (the first minute alone 144.5 M), falling to 10.8 M around
13:00–13:59, rising to 28.0 M at 15:30–15:59 (the last regular minute 189.7 M). **Volatility regime:** 8.2 M (σ20 < 15 %),
19.6 M (15–25 %), 23.7 M (25–40 %), 28.6 M (≥ 40 %). **Early-close sessions:** median 15.3 M (similar to full days).
**Sparse minutes:** essentially none (99.987 % present; DATA_AUDIT.md).

## 3. A $100,000 order against minute volume (`results/execution/clean/liquidity-participation.csv`)

Evaluated at every anchor k = 1 … N − 1 of every analysis session (the order entering in bar k). "Causal" proxies use only
the preceding minutes of the session (known at the decision); the same-minute and forward-window proxies are **ex post**
(not information available at order placement; the forward 5-minute window is a descriptive execution-window proxy).

| Proxy (order ÷ …) | Median | p90 | p99 | > 5 % | > 10 % | > 25 % |
|---|---:|---:|---:|---:|---:|---:|
| same minute's $ volume (ex post) | 0.64 % | 3.8 % | 14.7 % | 7.0 % | 2.2 % | 0.28 % |
| trailing 5-minute average minute (causal) | 0.56 % | 2.8 % | 7.7 % | 3.3 % | 0.41 % | 0.003 % |
| trailing 30-minute average minute (causal) | 0.54 % | 2.3 % | 5.3 % | 1.2 % | 0.04 % | 0.001 % |
| forward 5-minute total (ex post, descriptive) | 0.11 % | 0.57 % | 1.5 % | 0.003 % | 0 % | 0 % |

By year the exceedances concentrate in 2016–2017 (trailing-30 causal > 5 %: 7.5 % and 4.1 % of anchors; > 10 %: 0.32 % and
0.04 %); from 2018 on the causal > 10 % share is ≈ 0, and from 2020 on even the ex-post same-minute share above 5 % is
< 0.6 %. Notional implied by **5 % / 10 % participation of the trailing-5-minute average minute**: median **$0.89 M / $1.79 M
per minute** (p10 $0.18 M / $0.35 M); 2016 median $0.21 M / $0.43 M; 2022 $1.87 M / $3.75 M
(`liquidity-implied-notional.csv`). These are diagnostics, not liquidity guarantees or strategy gates.

**Comparison with the VGT study (brief question 2).** With the **same definition** as Study B's `participationCausal` ($100,000
÷ the median minute dollar volume of the 30 minutes before the decision; amendment A2, `capacity-vgt-style.json`), QQQ's
median is **0.70 %** (2016 3.2 %, 2017 2.7 %, 2024 0.43 %) and only **0.34 %** of anchors exceed 10 % (2016 2.4 %, 2017 0.9 %,
0 from 2018). Study B reported **25 %** (exploratory phenotype; 1,133 of 1,296 entries above 10 %) and **12 %** (primary; 43 of
67 above 10 %) on VGT. **This is a comparison with the historical VGT report, not a controlled comparison**: Study B measured
its own trades' entries on VGT data, while QQQ is measured at every anchor; no VGT data were analyzed here. The difference
(≈ 35× on the median) is far larger than the definitional difference.

## 4. Ranges and spread proxies from bars

| Measure | Value (development) | Interpretation |
|---|---|---|
| Minute high–low range (bps of close), median (p10–p90) | **4.8** (1.9–12.6); 2017 2.5, 2022 8.9; first minute 13.5, 13:30 3.7, last minute 8.5; σ20 ≥ 40 %: 13.0 | a bar's range is **not** its bid–ask spread (here ≈ 12× the measured quoted spread) |
| Roll estimator 2√(−cov(Δp_t, Δp_{t−1})) on 1-minute closes, per session | median **1.5 bps** where estimable (p10 0.6, p90 3.3); **non-estimable in 50 % of sessions** (cov ≥ 0); 2020 74 % non-estimable; opening part 3.1 bps | assumes a constant spread, uncorrelated efficient-price changes and random bid/ask trades — at 1-minute frequency it mixes spread with short-term dynamics: about 3× the quoted spread measured below; **not** an actual spread |

## 5. Historical quotes and trades (predeclared development-only sample)

**Access audit:** historical SIP quotes and trades are reachable with the existing credentials (HTTP 200,
`results/execution/quote-access-probe.json`) — no new paid service. **Sample** (PROTOCOL.md Appendix A, drawn by a seeded
PRNG over the NYSE calendar before any quote was requested): 72 random development sessions (2 per quarter 2016Q1–2024Q4) +
7 predeclared hindsight-selected stress sessions (2018-02-05, 2018-12-26, 2020-03-12, 2020-03-16, 2022-06-13, 2022-09-13,
2024-08-05) × 7 windows = **553 windows**, 1,617 requests, **7,400,032 quotes and 1,264,721 trades** (raw records in the
git-ignored cache, 70 MB, hashes in `quote-sample-manifest.json`). Feed `sip`; timestamps RFC 3339 at µs resolution as
delivered; NBBO = the SIP quote record as delivered (bid/ask with exchange codes); sizes delivered in **round lots** (inferred
from the data: < 0.5 % of sizes are multiples of 100 while trade sizes are in shares) and converted at 100 shares; normal /
locked / crossed / invalid states as defined in the protocol; effective spreads against the last normal quote with a
timestamp ≤ the trade's (ties counted as prior). Per-window rows: `quote-sample-windows.csv`; aggregates:
`quote-sample-summary.csv`.

| Group | Windows | Time-weighted quoted spread (bps), median / p90 / max | Time at a 1-cent spread (median) | Effective spread, filtered trades (bps), median / p90 / max | Displayed ask covers a $100k buy (median time share) | Minute range (bps, median) |
|---|---:|---|---:|---|---:|---:|
| all | 553 | **0.57** / 0.90 / 56.9 | 88 % | **0.50** / 1.18 / 24.3 | 73 % | 6.9 |
| random sessions | 504 | 0.55 / 0.85 / 1.97 | 90 % | 0.48 / 1.00 / 5.7 | 76 % | 6.4 |
| stress sessions | 49 | 0.80 / 2.34 / 56.9 | 33 % | 0.96 / 2.84 / 24.3 | 31 % | 20.3 |
| 09:30–09:32 | 79 | 0.64 / 1.00 / 56.9 | 58 % | 1.09 / 2.95 / 24.3 | 61 % | 12.0 |
| 13:00–13:01 | 79 | 0.55 / 0.85 / 2.64 | 90 % | 0.39 / 0.85 / 2.9 | 76 % | 4.5 |
| 15:58–16:00 | 79 | 0.48 / 0.86 / 1.02 | 97 % | 0.48 / 0.90 / 1.5 | 88 % | 7.0 |
| 2016 | 56 | 0.90 / 0.97 / 1.10 | 100 % | 0.87 / 1.39 / 1.9 | 94 % | 4.9 |
| 2021 | 56 | 0.34 / 0.47 / 0.58 | 83 % | 0.29 / 0.46 / 3.7 | 73 % | 6.3 |
| 2024 | 63 | 0.39 / 0.79 / 1.77 | 29 % | 0.28 / 0.80 / 3.2 | 61 % | 7.4 |

Locked or crossed quote time is negligible (median 0.09 % of window time). The widest windows are the 2020-03-16 opening
(quoted 56.9 bps time-weighted) and 2020-03-12 (effective 24.3 bps at the open). The spread in bps falls over time as QQQ's
price rose (one cent is a smaller fraction); the one-cent share falls in 2022–2024 as the price passed $300–500.

**Implications (descriptive).** In ordinary conditions a $100,000 marketable order in QQQ costs roughly half the quoted or
effective spread — about **0.25–0.5 bps per side** — plus impact for the part beyond displayed size (the displayed ask, in
round lots, covered the whole order about three-quarters of the time); at stress opens costs of several to tens of bps occur.
The 5 bps base case is therefore **conservative for marketable QQQ execution in normal minutes**, and 2 bps per side looks
plausible for marketable orders outside the open and stress, **but this sample does not establish realized costs**: it
covers 553 minutes-scale windows, not the minutes a strategy would choose (which cluster in volatile periods), and it
contains no queue/fill model.

## 6. Fill types (discussion; no claim of attainability)

- **Passive target fills (resting limit sells):** a print at or through the target is not proof of a fill — queue position
  is unknown. The market-behavior barrier tables report a *penetration* variant (high ≥ target + $0.01); at 0.25–1 % levels
  it is within 0.1–1 percentage point of the touch rate, so "touch ≈ fill" assumptions would not move the descriptive
  conclusion, but a fill model is still required later.
- **Marketable exits:** spread plus impact (§5); small for $100,000 in ordinary minutes.
- **Protective stop-market exits:** executed after the trigger at the next available price; gaps through the stop at the
  open (overnight carry) or after halts produce losses beyond the stop (e.g. −10.2 % overnight on 2020-03-16, four 14-minute
  halts in March 2020). The diagnostics count first passages at a gap separately.
- **Same-bar target/stop ambiguity:** from OHLC alone the order is unknown; ambiguous bars are reported both ways (≈ 0.04 %
  of 2-hour baseline observations at ±0.25 %; negligible at wider levels).

## 7. What a later quote-data study would need

A fill model for limit and stop orders (queue position or a conservative touch-through rule), quotes and trades for the
actual decision minutes of candidate strategies (not a random sample), impact estimates for orders above displayed size,
auction (open/close) participation rules, and a validation-period quote audit only after a frozen selection.
