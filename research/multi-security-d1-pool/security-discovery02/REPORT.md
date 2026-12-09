# MSD1-SD02 — report: expanded security discovery and recurring-recovery detection

Brief `brief/BRIEF.md` (sha256 `cae5bb3a…`); protocol 1.0.0 (`PROTOCOL.md`, freeze 1 `results/protocol-freeze.json`
`890a2e28…`, commit `1dd13b15`); data manifest frozen at freeze 2 (`results/data-freeze.json` `cf728f05…`, commit
`bd51680c`); amendments AM1–AM3 (`AMENDMENTS.md`). Standard 5.0.0, scope diagnostic (departures DP1–DP4).

**Evidence category:** descriptive raw-price discovery under the owner's SD02-only full-history authorization. Every
dollar figure is the frozen **economic proxy** on one hypothetical $100,000 non-compounding slot (5 bps per side, 11 %
simple interest, next-open entry and exit) — never a D1 backtest, never a pooled result, never realizable profit.
**Zero official GPU evaluations; zero D1, pool or strategy backtests; no parameter fitted.** Raw-price ranks are not
shown to predict D1 profitability; that is SD03's empirical question.

## 1. What was done

| Stage | Result |
|---|---|
| SD02A detectors | R-H (full recovery), HYS (hysteresis) and the new APR (actual partial recovery: observed rebound ≥ θ/2 from the post-trigger trough, then a local reference) in one frozen state machine; **initial-crossing correction** for all three (an event counts only on a genuine downward crossing after a full L-session warmup; a left-truncated initial decline must reset first); parent full-cycle IDs (E000 for the initial decline) and detector-specific local-cycle IDs; rearm diagnostics. 31 synthetic tests incl. future mutation and truncated prefixes for all three detectors. |
| Bridge to SD01 | SD01's 67 D24 tables = its manifest; SD01's own code rerun → 33/33 result files byte-identical; SD02 legacy mode → SD01's R-H and HYS cell records, 2 × 2,206,176 fields, 0 mismatches; SD01's ranks reproduced 67/67. Decomposition B0→B4 (§6). |
| SD02B data | Snapshot session **2026-12-08** (latest completed NYSE session; determined 2026-12-09 07:27 ET). 108 analyzed: 70 from the local Alpaca SIP minute files (read-only snapshot pins + SIP minute tails from each file's last date, overlap rows identical) and 38 from Alpaca SIP daily bars (raw + split-only); all 14 SD01-blocked names recovered; 0 unavailable; no cost. |
| SD02C ranking | Full grids (7 θ × 6 τ × 8 h) for the three detectors at L 60/20/120; per-detector equal-weight scores and the predeclared consolidated score (1/3 each) over 102 comparable (MAIN) names; 4 SHORT and 2 NONCOMPARABLE names placed separately; 17 sensitivity variants + 2 descriptive views; liquidity gate; complementarity; candidate tiers (`CANDIDATES.md`). |
| Budget | CPU: extraction 209 s, analysis 124 s (pilot 2.7 s), bridge 17 + 12 s, causality 5 s, report/charts < 1 min; total numerical CPU < 10 min of the 8 h ceiling. Acquisition: 70 minute tails, 100 + 4 daily requests, 1,580 first-hour windows (§4.4). |

## 2. Data, conventions and quality

### 2.1 Universe and the 14 previously blocked names

Metadata-only selection before any SD02 data were acquired (`inputs/UNIVERSE.json`): the 67 SD01 locals, GDXJ/OIH/XLRE,
the 11 Stooq-only names and 27 new names chosen for exposure gaps; 53 further names considered and not analyzed (each with
a reason: near-identical exposure, expected illiquidity, product-type exclusions, COPX by owner decision, Stooq aliases).
**All 14 SD01-blocked names were recovered at no cost:**

| Symbol | Outcome | Source | Coverage | Group | Cons. # (~ would-be) | Liquidity | Cost |
|---|---|---|---|---|---|---|---|
| GDXJ | RECOVERED | local canonical minute file (snapshot pin) + Alpaca SIP minute tail | 2016-05-02 → 2026-12-08 | SHORT | ~26 | PASS | no cost (existing entitlement) |
| OIH | RECOVERED | local canonical minute file (snapshot pin) + Alpaca SIP minute tail | 2016-05-02 → 2026-12-08 | SHORT | ~94 | PASS | no cost (existing entitlement) |
| XLRE | RECOVERED | local canonical minute file (snapshot pin) + Alpaca SIP minute tail | 2016-01-04 → 2026-12-08 | MAIN | 92 | REVIEW | no cost (existing entitlement) |
| AAPL | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 38 | DAILY-PASS (pending) | no cost (existing entitlement) |
| AMD | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 9 | PASS (min-verified) | no cost (existing entitlement) |
| AMZN | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 33 | DAILY-PASS (pending) | no cost (existing entitlement) |
| GOOGL | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 24 | PASS (min-verified) | no cost (existing entitlement) |
| META | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 76 | DAILY-PASS (pending) | no cost (existing entitlement) |
| NVDA | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 6 | PASS (min-verified) | no cost (existing entitlement) |
| SCHG | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 41 | REVIEW | no cost (existing entitlement) |
| SOXX | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 7 | PASS (min-verified) | no cost (existing entitlement) |
| SPY | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 51 | DAILY-PASS (pending) | no cost (existing entitlement) |
| VOO | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 31 | DAILY-PASS (pending) | no cost (existing entitlement) |
| VUG | RECOVERED | Alpaca SIP 1Day raw + split-only (vendor split steps) | 2016-01-04 → 2026-12-08 | MAIN | 48 | DAILY-PASS (pending) | no cost (existing entitlement) |

Full inventory of every considered name with its status, source, coverage and reason:

<details><summary>Inventory (161 rows)</summary>

| Symbol | Status | Source | Type | Exposure | Overlap group | Coverage | Origin / reason |
|---|---|---|---|---|---|---|---|
| AGG | ANALYZED (MAIN) | MINUTE-LOCAL | aggregate bond ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| DBC | ANALYZED (MAIN) | MINUTE-LOCAL | diversified commodity futures fund | commodity / precious metals | G-COMMOD | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| DE | ANALYZED (MAIN) | MINUTE-LOCAL | single stock (common) | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| DIS | ANALYZED (MAIN) | MINUTE-LOCAL | single stock (common) | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EDV | ANALYZED (MAIN) | MINUTE-LOCAL | Treasury STRIPS ETF | bonds | G-TREAS-LONG | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EEM | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-EM | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EFA | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-EUROPE | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EMB | ANALYZED (MAIN) | MINUTE-LOCAL | EM sovereign bond ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EWJ | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EWW | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-LATAM | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EWY | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| EWZ | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-LATAM | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| FXI | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-CHINA | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| GDX | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity (commodity-linked: gold miners) | G-GOLDMINERS | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| GLD | ANALYZED (MAIN) | MINUTE-LOCAL | physical gold trust | commodity / precious metals | G-GOLD | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| HYG | ANALYZED (MAIN) | MINUTE-LOCAL | high-yield bond ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IAU | ANALYZED (MAIN) | MINUTE-LOCAL | physical gold trust | commodity / precious metals | G-GOLD | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IBB | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-BIOTECH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IEF | ANALYZED (MAIN) | MINUTE-LOCAL | Treasury bond ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IEMG | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-EM | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IGV | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-SOFTWARE | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IJH | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IJR | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-SMALL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| ILF | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-LATAM | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| INDA | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| ITB | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-HOMEBUILD | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IWD | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IWF | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-LCGROWTH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IWM | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-SMALL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IWN | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-SMALL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| IYT | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-TRANSPORT | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| KBE | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-BANKS | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| KIE | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| KRE | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-BANKS | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| LQD | ANALYZED (MAIN) | MINUTE-LOCAL | corporate bond ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| MSFT | ANALYZED (MAIN) | MINUTE-LOCAL | single stock (common) | equity | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| MTUM | ANALYZED (NONCOMPARABLE) | MINUTE-LOCAL | index equity ETF | equity | G-LCGROWTH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| QQQ | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF (unit investment trust) | equity | G-TECH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| QUAL | ANALYZED (NONCOMPARABLE) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| RSP | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-SP500 | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| SHY | ANALYZED (MAIN) | MINUTE-LOCAL | Treasury bond ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| SLV | ANALYZED (MAIN) | MINUTE-LOCAL | physical silver trust | commodity / precious metals | G-SILVER | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| SMH | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-SEMI | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| SPLV | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-MINVOL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| TIP | ANALYZED (MAIN) | MINUTE-LOCAL | TIPS ETF | bonds |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| TLT | ANALYZED (MAIN) | MINUTE-LOCAL | Treasury bond ETF | bonds | G-TREAS-LONG | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| TSLA | ANALYZED (MAIN) | MINUTE-LOCAL | single stock (common) | equity | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| USMV | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-MINVOL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| VGK | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-EUROPE | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| VGT | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-TECH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| VIG | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| VOOG | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-LCGROWTH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| VPU | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-UTIL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XBI | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-BIOTECH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XHB | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-HOMEBUILD | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLB | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLE | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-ENERGY | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLF | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-FIN | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLI | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLK | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-TECH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLP | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLU | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-UTIL | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLV | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-HEALTH | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XLY | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XME | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-METALS | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XOP | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity | G-ENERGY | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| XRT | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | equity |  | 2016-01-04 → 2026-12-08 | SD01 analyzed (67) |
| GDXJ | ANALYZED (SHORT) | MINUTE-LOCAL | index equity ETF | gold miners (junior) | G-GOLDMINERS | 2016-05-02 → 2026-12-08 | SD01 BLOCKED (no D24 view) → recovered under SD02 full-history authorization |
| OIH | ANALYZED (SHORT) | MINUTE-LOCAL | index equity ETF | energy services | G-ENERGY | 2016-05-02 → 2026-12-08 | SD01 BLOCKED (no D24 view) → recovered under SD02 full-history authorization |
| XLRE | ANALYZED (MAIN) | MINUTE-LOCAL | index equity ETF | real estate (REITs) |  | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (no D24 view) → recovered under SD02 full-history authorization |
| AAPL | ANALYZED (MAIN) | DAILY-ALPACA | single stock (common) | mega-cap technology | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| AMD | ANALYZED (MAIN) | DAILY-ALPACA | single stock (common) | semiconductors | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| AMZN | ANALYZED (MAIN) | DAILY-ALPACA | single stock (common) | mega-cap consumer/cloud | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| GOOGL | ANALYZED (MAIN) | DAILY-ALPACA | single stock (common) | mega-cap communication | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| META | ANALYZED (MAIN) | DAILY-ALPACA | single stock (common) | mega-cap communication | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| NVDA | ANALYZED (MAIN) | DAILY-ALPACA | single stock (common) | semiconductors | G-MEGACAP | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| SCHG | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | US large-cap growth | G-LCGROWTH | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| SOXX | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | semiconductors | G-SEMI | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| SPY | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF (unit investment trust) | US large-cap blend (S&P 500) | G-SP500 | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| VOO | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | US large-cap blend (S&P 500) | G-SP500 | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| VUG | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | US large-cap growth | G-LCGROWTH | 2016-01-04 → 2026-12-08 | SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily |
| XLC | ANALYZED (SHORT) | DAILY-ALPACA | index equity ETF | communication services |  | 2018-06-19 → 2026-12-08 | SD02 new (metadata selection: sector gap) |
| FDN | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | US internet |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: industry gap) |
| KWEB | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | China internet | G-CHINA | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country thematic) |
| CIBR | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | cybersecurity software | G-SOFTWARE | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: software peer) |
| SIL | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | silver miners | G-SILVER | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: silver miners gap) |
| LIT | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | lithium / battery materials |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: industrial metals / thematic) |
| PICK | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | global metals & mining | G-METALS | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: industrial metals gap) |
| ITA | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | aerospace & defense |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: industry gap) |
| JETS | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | airlines | G-TRANSPORT | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: industry gap) |
| IAI | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | capital markets / brokers | G-FIN | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: financials sub-industry) |
| URA | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | uranium |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: uranium gap) |
| ICLN | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | clean energy | G-CLEAN | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: thematic gap) |
| TAN | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | solar | G-CLEAN | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: thematic gap) |
| IHI | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | medical devices | G-HEALTH | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: healthcare sub-industry) |
| USO | ANALYZED (MAIN) | DAILY-ALPACA | commodity futures fund (commodity pool, unleveraged) | WTI crude oil futures | G-ENERGY | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: commodity-linked) |
| UNG | ANALYZED (MAIN) | DAILY-ALPACA | commodity futures fund (commodity pool, unleveraged) | natural gas futures |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: commodity-linked) |
| AMLP | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | midstream energy MLPs | G-ENERGY | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: energy sub-industry) |
| DBA | ANALYZED (MAIN) | DAILY-ALPACA | commodity futures fund (commodity pool, unleveraged) | agricultural futures | G-COMMOD | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: commodity-linked) |
| EWG | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | Germany | G-EUROPE | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country) |
| EWU | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | United Kingdom | G-EUROPE | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country) |
| EWT | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | Taiwan |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country) |
| EWC | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | Canada |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country) |
| EWA | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | Australia |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country) |
| EWH | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | Hong Kong | G-CHINA | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country) |
| EZA | ANALYZED (MAIN) | DAILY-ALPACA | index equity ETF | South Africa |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: single-country (EM)) |
| ARKK | ANALYZED (MAIN) | DAILY-ALPACA | actively managed equity ETF | disruptive-innovation growth |  | 2016-01-04 → 2026-12-08 | SD02 new (metadata selection: thematic / active) |
| PAVE | ANALYZED (SHORT) | DAILY-ALPACA | index equity ETF | US infrastructure |  | 2017-03-08 → 2026-12-08 | SD02 new (metadata selection: thematic (short history)) |
| VNQ | DUPLICATE (exposure) |  |  |  |  |  | US REITs: near-identical exposure to XLRE (analyzed from local minute data) |
| IYR | DUPLICATE (exposure) |  |  |  |  |  | US real estate: near-identical exposure to XLRE |
| MDY | DUPLICATE (exposure) |  |  |  |  |  | S&P MidCap 400: same index as IJH (analyzed) |
| IVV | DUPLICATE (exposure) |  |  |  |  |  | S&P 500: same index as SPY and VOO (both analyzed, labelled near-identical) |
| DIA | DUPLICATE (exposure) |  |  |  |  |  | Dow 30 large-cap blend: high overlap with SPY/VOO |
| GLDM | DUPLICATE (exposure) |  |  |  |  |  | physical gold: same exposure as GLD/IAU (analyzed) |
| SGOL | DUPLICATE (exposure) |  |  |  |  |  | physical gold: same exposure as GLD/IAU |
| SIVR | DUPLICATE (exposure) |  |  |  |  |  | physical silver: same exposure as SLV (analyzed) |
| VTI | DUPLICATE (exposure) |  |  |  |  |  | US total market: near-identical to SPY/VOO |
| MCHI | DUPLICATE (exposure) |  |  |  |  |  | China large/mid cap: high overlap with FXI (analyzed) and KWEB |
| KBWB | DUPLICATE (exposure) |  |  |  |  |  | US banks: high overlap with KBE (analyzed) |
| XAR | DUPLICATE (exposure) |  |  |  |  |  | aerospace & defense: overlap with ITA (selected) |
| XSD | DUPLICATE (exposure) |  |  |  |  |  | semiconductors (equal weight): overlap with SMH/SOXX; lower turnover expected |
| SKYY | DUPLICATE (exposure) |  |  |  |  |  | cloud software: overlap with IGV/CIBR |
| HACK | DUPLICATE (exposure) |  |  |  |  |  | cybersecurity: same exposure as CIBR (selected) |
| SILJ | DUPLICATE (exposure) |  |  |  |  |  | junior silver miners: overlap with SIL; lower turnover expected |
| URNM | DUPLICATE (exposure) |  |  |  |  |  | uranium miners: overlap with URA; inception 2019 (short history) |
| XES | DUPLICATE (exposure) |  |  |  |  |  | oil & gas equipment: overlap with OIH; lower turnover expected |
| VTV | DUPLICATE (exposure) |  |  |  |  |  | US large-cap value: overlap with IWD (analyzed) |
| SCHD | DUPLICATE (exposure) |  |  |  |  |  | US dividend: overlap with VIG (analyzed) |
| BND | DUPLICATE (exposure) |  |  |  |  |  | US aggregate bonds: same exposure as AGG (analyzed) |
| CPER | NOT SELECTED (liquidity expected low) |  |  |  |  |  | copper futures fund; expected median turnover well below $10M |
| PPLT | NOT SELECTED (liquidity expected low) |  |  |  |  |  | platinum trust; expected median turnover below $10M |
| SLX | NOT SELECTED (liquidity expected low) |  |  |  |  |  | steel producers; expected median turnover below $10M |
| IAK | NOT SELECTED (liquidity expected low) |  |  |  |  |  | US insurance; expected median turnover below $10M (KIE already analyzed) |
| IWC | NOT SELECTED (liquidity expected low) |  |  |  |  |  | US micro-cap; expected median turnover near $10M |
| EIDO | NOT SELECTED (liquidity expected low) |  |  |  |  |  | Indonesia; expected low turnover |
| TUR | NOT SELECTED (liquidity expected low) |  |  |  |  |  | Turkey; expected low turnover |
| EPOL | NOT SELECTED (liquidity expected low) |  |  |  |  |  | Poland; expected low turnover |
| BOTZ | NOT SELECTED (overlap / later inception) |  |  |  |  |  | robotics & AI thematic; inception 2016-09, overlap with tech/semis |
| COPX | EXCLUDED (owner decision) |  |  |  |  |  | COPX permanently excluded from MSD1 research (A04C/SD01/SD02 briefs); metadata only, no file opened |
| BTCUSDT | EXCLUDED (crypto) |  |  |  |  |  | crypto pair, non-US-listed, incompatible currency/venue; not opened |
| IBIT | EXCLUDED (crypto) |  |  |  |  |  | spot bitcoin ETF: crypto exposure excluded by the brief |
| BITO | EXCLUDED (crypto) |  |  |  |  |  | bitcoin futures ETF: crypto exposure excluded by the brief |
| TQQQ | EXCLUDED (leveraged) |  |  |  |  |  | leveraged ETF excluded by the brief |
| SOXL | EXCLUDED (leveraged) |  |  |  |  |  | leveraged ETF excluded by the brief |
| NUGT | EXCLUDED (leveraged) |  |  |  |  |  | leveraged ETF excluded by the brief |
| JNUG | EXCLUDED (leveraged) |  |  |  |  |  | leveraged ETF excluded by the brief |
| LABU | EXCLUDED (leveraged) |  |  |  |  |  | leveraged ETF excluded by the brief |
| SQQQ | EXCLUDED (inverse) |  |  |  |  |  | inverse ETF excluded by the brief |
| SH | EXCLUDED (inverse) |  |  |  |  |  | inverse ETF excluded by the brief |
| VXX | NOT SELECTED (structure) |  |  |  |  |  | volatility-futures ETN: structural roll decay and repeated reverse splits make price-recovery discovery inapplicable |
| UVXY | EXCLUDED (leveraged) |  |  |  |  |  | leveraged volatility product excluded by the brief |
| IGV (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| IWF (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| IWN (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| MSFT (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| QQQ (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| SMH (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| VGT (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| VOOG (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| XLK (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |
| XLY (Stooq copy) | DUPLICATE (alias) |  |  |  |  |  | Stooq daily copy of an analyzed canonical minute file; not opened |

</details>

Survivorship and selection: the universe was chosen in December 2026 from funds alive today; delisted funds are absent;
the full-history-selected universe could not have been known in 2016 and no retrospective claim is made. GDXJ and OIH
are SHORT only because the local canonical files begin 2016-05-02 (data availability, not fund inception); XLC (first
session 2018-06-19) and PAVE (2017-03-09) are genuinely later inceptions. Annualized frequencies use each name's own
eligible years.

### 2.2 Sources, sessions, adjustments

- **Minute-local (70):** canonical files read as snapshot byte pins (68 end 2026-10-30, GDX/VGT 2026-12-01), plus SIP
  minute tails downloaded with `scripts/download.sh` from each file's last New York date through 2026-12-08; on every
  overlap session the tail rows equal the canonical rows (0 differing, 0 missing). Regular-session bars only (the tail's
  extended-hours bars to 22:04 ET are dropped); close = the closing print; turnover exact (Σ OHLC4 × volume of regular
  minutes). All 70 end 2026-12-08.
- **Daily-only (38):** Alpaca SIP 1Day bars. **Comparability rule (frozen) passed** on the 12-name overlap sample (32,988
  common sessions): pooled median |Δopen| = |Δclose| = 0.0 bps, p99 14.0 / 15.4 bps (limits 5 / 50 bps); vendor-derived
  splits = the ledger for all 12. Per name the close matches exactly on 14–98 % of sessions (QQQ 14 %, DIS 28 %: the daily
  bar's close is not always the closing-auction print; DIS p99 47.8 bps is the largest). Daily volume includes
  extended-hours trades: the proxy/exact turnover ratio has a median 1.079 (range of names 1.01–1.28), so daily-only
  turnover is divided by **1.0787** before every liquidity threshold.
- **Splits:** ledger for minute-local names (the ledger's entries incl. 2025-12-05 XLE/XLU/XLY/XLB/XLK, 2026 VGT/VOOG/IWF);
  vendor split steps for daily names (e.g. NVDA 2021-07-20 ×4 and 2024-06-10 ×10, AMZN/GOOGL ×20 in 2022, USO 1/8 2020,
  UNG 1/4 in 2018 and 2024, SOXX and ITA ×3 on 2026-11-05, VUG ×6 2026-04-21). Causal forward factors; ratio metrics
  are base-invariant. **Price-only** (no dividends); XLF 2016-09-19 special distribution normalized as SD01.
- **Quality:** QOK 100, QREVIEW 6 (EDV, IGV, IYT, KIE, VOOG, VPU: > 10 % sparse minute sessions), **QBLOCK 2: QUAL and
  MTUM** — an unexplained −75 % gap on 2026-11-05, a 4-for-1 split absent from the ledger (compiled 2026-10-25). They are
  NONCOMPARABLE in every frozen table; AM3 (exploratory) confirms the vendor's ×4 split and would place them ≈ #41 / #30.
  Overnight moves ≥ 15 % are listed per name in `results/data/quality.csv`; all are genuine market moves (e.g. the
  2026-11-20 sell-off and 2026-11-23 rebound: NVDA +33 %, EWT +23 %, SMH +17 %, SOXX +15 % at the open, consistent across
  both sources; AMD +37.5 % 2025-10-06; EWZ −25.5 % 2026-10-26), not data errors.

### 2.3 Liquidity gate (a basic eligibility filter, never a score input)

Cohorts F1–F6 (F6 = 2026 through 12-08). Labels: **CLEAR PASS 60, DAILY-PASS 20 (minute-unverified), REVIEW 12,
CLEAR FAIL 16** (before the minute check of §4.4). The MININSUF fix works as intended: SD01's seven bond ETFs labelled
REVIEW only for too few windows are now CLEAR PASS (AGG and SHY through the ≥ $100M exception; EMB, HYG, IEF, LQD, TIP now
have ≥ 10 windows). MTUM moves from CLEAR PASS to REVIEW only through its QBLOCK. Strong recovery scorers **CIBR (#2),
EZA (#12), KIE (#14), PICK (#16), SIL (#30)** are CLEAR FAIL because one historical cohort median is below $10M (CIBR
$2M in 2016–19 but $121M in 2026; SIL $4M → $113M; EZA has fallen to $5–11M) — excluded from the tiers by the frozen
rule; shown for the owner (NEXT.md D4). **IYT:** cohort medians $39M/37M/34M/30M/26M/46M (F1→F6), P10 $13–24M, 122
first-hour windows with none above 10 % of turnover → **REVIEW** under the uniform rule (two cohorts below $30M), as in
SD01; A04B's minute-level borderline evidence (≈ 11 minutes for $100k at 10 % participation) stands; no waiver.

| Symbol | SD02 label | SD01 rule label | Min cohort median $M | Min cohort P10 $M | F1 | F2 | F3 | F4 | F5 | F6 (to 12-08) | Entry windows | Windows > 10 % | Reasons |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | PASS | CLEAR PASS | 235.2 | 151.8 | 235.2 | 343.9 | 485.0 | 400.6 | 467.0 | 579.9 | 186 | 0 % |  |
| CIBR | FAIL | CLEAR FAIL | 2.5 | 0.4 | 2.5 | 19.8 | 22.8 | 28.3 | 53.8 | 121.1 | n/a | n/a | a covered cohort median < $10M |
| EWT | PASS (min-verified) | n/a (daily-only) | 124.3 | 73.3 | 124.3 | 185.8 | 133.2 | 134.7 | 162.9 | 458.5 | n/a | n/a | minute-unverified (daily-only source) |
| SMH | PASS | CLEAR PASS | 350.8 | 107.1 | 350.8 | 701.6 | 1,013.5 | 1,531.4 | 1,872.1 | 3,999.8 | 207 | 0 % |  |
| GDX | PASS | CLEAR PASS | 569.4 | 331.8 | 797.5 | 713.9 | 569.4 | 594.1 | 949.7 | 1,564.3 | 254 | 0 % |  |
| NVDA | PASS (min-verified) | n/a (daily-only) | 1,807.0 | 383.2 | 1,807.0 | 4,528.1 | 11,106.9 | 32,612.2 | 27,965.4 | 27,548.1 | n/a | n/a | minute-unverified (daily-only source) |
| SOXX | PASS (min-verified) | n/a (daily-only) | 72.5 | 32.2 | 72.5 | 256.8 | 398.2 | 665.3 | 1,161.2 | 3,691.7 | n/a | n/a | minute-unverified (daily-only source) |
| IBB | PASS | CLEAR PASS | 174.9 | 108.1 | 266.0 | 364.9 | 212.5 | 174.9 | 218.2 | 285.2 | 152 | 0 % |  |
| AMD | PASS (min-verified) | n/a (daily-only) | 747.5 | 78.0 | 747.5 | 3,691.3 | 6,165.0 | 6,837.8 | 5,442.2 | 11,130.8 | n/a | n/a | minute-unverified (daily-only source) |
| EWA | PASS (min-verified) | n/a (daily-only) | 37.4 | 21.7 | 41.3 | 54.9 | 60.3 | 37.4 | 55.5 | 72.3 | n/a | n/a | minute-unverified (daily-only source) |
| XLB | PASS | CLEAR PASS | 260.3 | 154.9 | 260.3 | 434.9 | 456.3 | 349.4 | 473.9 | 586.9 | 116 | 0 % |  |
| EZA | FAIL | CLEAR FAIL | 5.2 | 2.6 | 27.9 | 14.9 | 8.0 | 5.2 | 6.9 | 10.9 | n/a | n/a | a covered cohort median < $10M |
| QQQ | PASS | CLEAR PASS | 3,942.2 | 1,897.7 | 3,942.2 | 10,573.9 | 16,291.7 | 14,403.0 | 22,360.0 | 25,898.1 | 113 | 0 % |  |
| KIE | FAIL | CLEAR FAIL | 7.2 | 3.0 | 7.2 | 11.7 | 36.6 | 42.6 | 52.1 | 73.6 | 104 | 19 % | a covered cohort median < $10M |
| XME | PASS | CLEAR PASS | 79.9 | 37.5 | 79.9 | 95.4 | 177.2 | 123.0 | 122.5 | 203.3 | 236 | 0 % |  |
| PICK | FAIL | CLEAR FAIL | 2.5 | 0.9 | 2.5 | 6.4 | 10.2 | 5.9 | 9.4 | 36.6 | n/a | n/a | a covered cohort median < $10M |
| VGT | PASS | CLEAR PASS | 67.6 | 31.4 | 67.6 | 178.7 | 189.4 | 219.6 | 311.0 | 440.8 | 143 | 0 % |  |
| EWU | PASS (min-verified) | n/a (daily-only) | 36.7 | 17.3 | 57.3 | 79.1 | 70.7 | 36.7 | 64.9 | 55.3 | n/a | n/a | minute-unverified (daily-only source) |
| VIG | PASS | CLEAR PASS | 68.6 | 41.6 | 68.6 | 177.9 | 203.7 | 137.7 | 194.3 | 254.5 | 59 | 0 % |  |
| IGV | PASS | CLEAR PASS | 33.0 | 8.4 | 33.0 | 264.5 | 300.7 | 261.3 | 446.3 | 1,124.0 | 164 | 0 % |  |
| XLK | PASS | CLEAR PASS | 598.5 | 300.6 | 598.5 | 974.6 | 974.4 | 1,016.3 | 1,378.3 | 1,801.0 | 130 | 0 % |  |
| SLV | PASS | CLEAR PASS | 115.9 | 67.4 | 115.9 | 481.1 | 358.7 | 461.3 | 670.2 | 1,053.6 | 197 | 0 % |  |
| XLV | PASS | CLEAR PASS | 600.6 | 360.1 | 600.6 | 978.1 | 1,141.4 | 1,014.3 | 1,493.2 | 1,594.7 | 73 | 0 % |  |
| GOOGL | PASS (min-verified) | n/a (daily-only) | 1,604.3 | 1,006.9 | 1,604.3 | 3,005.8 | 3,480.0 | 3,642.7 | 6,041.2 | 8,861.1 | n/a | n/a | minute-unverified (daily-only source) |
| XLF | PASS | CLEAR PASS | 1,247.1 | 749.4 | 1,247.1 | 1,454.3 | 1,369.9 | 1,470.3 | 1,815.1 | 1,881.2 | 114 | 0 % |  |
| IWF | PASS | CLEAR PASS | 171.2 | 106.9 | 171.2 | 315.5 | 389.8 | 365.4 | 442.6 | 614.6 | 112 | 0 % |  |
| FDN | PASS (min-verified) | n/a (daily-only) | 40.1 | 19.4 | 40.1 | 59.6 | 63.8 | 60.1 | 79.0 | 70.4 | n/a | n/a | minute-unverified (daily-only source) |
| EWW | PASS | CLEAR PASS | 88.6 | 55.8 | 137.0 | 88.6 | 104.8 | 110.0 | 96.4 | 90.2 | 169 | 0 % |  |
| KBE | PASS | CLEAR PASS | 83.0 | 48.1 | 88.4 | 105.4 | 98.4 | 83.0 | 92.7 | 111.5 | 177 | 0 % |  |
| SIL | FAIL | CLEAR FAIL | 3.9 | 1.4 | 3.9 | 13.6 | 9.8 | 17.3 | 67.6 | 113.4 | n/a | n/a | a covered cohort median < $10M |
| VOO | DAILY-PASS (pending) | n/a (daily-only) | 496.8 | 279.6 | 496.8 | 1,240.5 | 1,550.9 | 2,119.0 | 3,418.6 | 4,541.6 | n/a | n/a | minute-unverified (daily-only source) |
| XHB | PASS | CLEAR PASS | 77.6 | 38.5 | 77.6 | 121.6 | 221.3 | 216.0 | 206.9 | 206.5 | 171 | 0 % |  |
| AMZN | DAILY-PASS (pending) | n/a (daily-only) | 4,408.7 | 2,059.7 | 4,408.7 | 10,834.9 | 7,100.8 | 6,312.1 | 8,006.8 | 9,270.7 | n/a | n/a | minute-unverified (daily-only source) |
| IYT | REVIEW | REVIEW | 26.1 | 13.4 | 38.8 | 36.9 | 33.8 | 29.5 | 26.1 | 45.8 | 122 | 0 % | a covered cohort median < $30M or P10 < $5M |
| IHI | REVIEW | n/a (daily-only) | 18.3 | 7.1 | 18.3 | 48.5 | 48.3 | 37.6 | 47.7 | 120.8 | n/a | n/a | a covered cohort median < $30M or P10 < $5M |
| IEMG | PASS | CLEAR PASS | 432.6 | 193.0 | 443.0 | 611.5 | 607.0 | 432.6 | 524.6 | 881.2 | 118 | 0 % |  |
| XLP | PASS | CLEAR PASS | 575.0 | 349.0 | 575.0 | 628.6 | 796.1 | 714.9 | 999.2 | 1,055.5 | 58 | 0 % |  |
| AAPL | DAILY-PASS (pending) | n/a (daily-only) | 4,409.4 | 2,813.3 | 4,409.4 | 11,984.5 | 10,758.9 | 9,352.1 | 10,247.8 | 12,047.9 | n/a | n/a | minute-unverified (daily-only source) |
| USMV | PASS | CLEAR PASS | 129.7 | 51.0 | 129.7 | 233.2 | 188.8 | 130.7 | 176.3 | 165.8 | 46 | 0 % |  |
| MSFT | PASS | CLEAR PASS | 1,814.2 | 993.9 | 1,814.2 | 5,391.0 | 6,100.5 | 5,497.3 | 6,533.7 | 9,379.1 | 145 | 0 % |  |
| SCHG | REVIEW | n/a (daily-only) | 19.2 | 8.1 | 19.2 | 48.8 | 71.5 | 116.8 | 258.6 | 294.8 | n/a | n/a | a covered cohort median < $30M or P10 < $5M |
| IJR | PASS | CLEAR PASS | 197.0 | 87.7 | 197.0 | 340.6 | 380.0 | 374.4 | 460.8 | 491.3 | 115 | 0 % |  |
| EEM | PASS | CLEAR PASS | 960.7 | 654.1 | 2,165.5 | 1,784.7 | 1,272.6 | 960.7 | 1,053.8 | 1,510.7 | 129 | 0 % |  |
| EFA | PASS | CLEAR PASS | 839.4 | 519.3 | 1,212.7 | 1,432.5 | 1,234.2 | 839.4 | 1,075.7 | 1,299.0 | 72 | 0 % |  |
| LIT | FAIL | CLEAR FAIL | 3.1 | 0.9 | 3.1 | 31.6 | 30.4 | 13.6 | 10.5 | 16.2 | n/a | n/a | a covered cohort median < $10M |
| VPU | REVIEW | REVIEW | 16.0 | 8.2 | 16.0 | 24.7 | 28.5 | 24.3 | 26.5 | 46.8 | 96 | 0 % | a covered cohort median < $30M or P10 < $5M |
| EWY | PASS | CLEAR PASS | 155.2 | 91.5 | 155.2 | 266.8 | 194.0 | 169.2 | 234.4 | 2,029.9 | 184 | 0 % |  |
| VUG | DAILY-PASS (pending) | n/a (daily-only) | 80.6 | 50.8 | 80.6 | 188.5 | 251.9 | 313.8 | 422.2 | 572.3 | n/a | n/a | minute-unverified (daily-only source) |
| IAI | FAIL | CLEAR FAIL | 1.5 | 0.5 | 1.5 | 2.4 | 3.2 | 5.5 | 17.2 | 12.0 | n/a | n/a | a covered cohort median < $10M |
| VOOG | FAIL | CLEAR FAIL | 6.5 | 3.2 | 6.5 | 23.6 | 30.4 | 39.6 | 81.4 | 107.8 | 97 | 0 % | a covered cohort median < $10M |
| SPY | DAILY-PASS (pending) | n/a (daily-only) | 18,065.0 | 12,118.0 | 18,065.0 | 24,966.6 | 32,012.6 | 26,372.4 | 39,064.8 | 36,174.1 | n/a | n/a | minute-unverified (daily-only source) |
| XBI | PASS | CLEAR PASS | 329.5 | 205.1 | 329.5 | 608.5 | 773.0 | 779.9 | 837.2 | 1,137.9 | 229 | 0 % |  |
| KRE | PASS | CLEAR PASS | 308.7 | 165.5 | 308.7 | 440.3 | 591.0 | 595.7 | 746.2 | 1,017.8 | 191 | 0 % |  |
| XLY | PASS | CLEAR PASS | 400.1 | 242.7 | 400.1 | 594.0 | 792.2 | 578.2 | 962.8 | 852.9 | 118 | 0 % |  |
| IWM | PASS | CLEAR PASS | 2,871.8 | 1,939.3 | 2,871.8 | 4,585.4 | 4,678.6 | 5,240.7 | 6,388.4 | 6,590.2 | 120 | 0 % |  |
| IAU | PASS | CLEAR PASS | 113.2 | 54.3 | 113.2 | 345.2 | 168.7 | 199.3 | 459.2 | 440.4 | 70 | 0 % |  |
| GLD | PASS | CLEAR PASS | 816.7 | 476.2 | 816.7 | 1,309.2 | 1,072.2 | 1,190.6 | 2,866.5 | 3,154.1 | 71 | 0 % |  |
| ARKK | FAIL | CLEAR FAIL | 6.3 | 0.0 | 6.3 | 437.6 | 861.2 | 411.5 | 610.8 | 477.2 | n/a | n/a | a covered cohort median < $10M |
| TSLA | PASS | CLEAR PASS | 1,674.8 | 717.6 | 1,674.8 | 15,708.3 | 22,936.2 | 17,192.3 | 28,552.2 | 16,779.3 | 364 | 0 % |  |
| ITB | PASS | CLEAR PASS | 78.8 | 42.3 | 78.8 | 158.9 | 195.1 | 173.2 | 227.4 | 199.3 | 175 | 0 % |  |
| IJH | PASS | CLEAR PASS | 184.9 | 107.8 | 184.9 | 251.5 | 309.6 | 371.6 | 473.3 | 536.7 | 100 | 0 % |  |
| EWJ | PASS | CLEAR PASS | 290.5 | 158.8 | 357.8 | 382.3 | 290.5 | 362.2 | 335.5 | 437.1 | 85 | 0 % |  |
| USO | DAILY-PASS (pending) | n/a (daily-only) | 215.3 | 123.1 | 263.0 | 215.3 | 257.7 | 222.4 | 286.6 | 761.1 | n/a | n/a | minute-unverified (daily-only source) |
| SPLV | PASS | CLEAR PASS | 84.0 | 41.3 | 84.0 | 158.2 | 143.4 | 99.4 | 145.7 | 178.1 | 54 | 0 % |  |
| ITA | REVIEW | n/a (daily-only) | 22.5 | 6.1 | 30.4 | 22.5 | 45.0 | 43.9 | 89.2 | 169.6 | n/a | n/a | a covered cohort median < $30M or P10 < $5M |
| ILF | REVIEW | REVIEW | 25.2 | 11.5 | 34.9 | 33.7 | 27.0 | 25.2 | 38.7 | 83.7 | 181 | 1 % | a covered cohort median < $30M or P10 < $5M |
| EWZ | PASS | CLEAR PASS | 550.6 | 331.6 | 680.8 | 816.6 | 725.8 | 550.6 | 611.8 | 928.8 | 215 | 0 % |  |
| XRT | PASS | CLEAR PASS | 194.8 | 111.4 | 195.9 | 194.8 | 330.9 | 352.5 | 376.6 | 368.2 | 175 | 0 % |  |
| VGK | PASS | CLEAR PASS | 108.9 | 67.6 | 171.1 | 228.6 | 209.0 | 108.9 | 218.6 | 215.0 | 95 | 0 % |  |
| XOP | PASS | CLEAR PASS | 357.6 | 228.4 | 539.2 | 507.5 | 680.8 | 382.7 | 357.6 | 503.1 | 268 | 0 % |  |
| IWN | PASS | CLEAR PASS | 109.2 | 55.3 | 109.2 | 180.9 | 190.4 | 164.7 | 118.9 | 125.5 | 116 | 0 % |  |
| TAN | FAIL | CLEAR FAIL | 2.6 | 1.1 | 2.6 | 78.2 | 58.9 | 38.9 | 24.6 | 55.1 | n/a | n/a | a covered cohort median < $10M |
| EWG | REVIEW | n/a (daily-only) | 24.3 | 10.0 | 86.8 | 103.2 | 71.6 | 24.3 | 81.6 | 43.4 | n/a | n/a | a covered cohort median < $30M or P10 < $5M |
| EWH | DAILY-PASS (pending) | n/a (daily-only) | 35.9 | 21.0 | 79.3 | 111.7 | 56.3 | 35.9 | 54.5 | 67.6 | n/a | n/a | minute-unverified (daily-only source) |
| URA | FAIL | CLEAR FAIL | 1.9 | 0.6 | 1.9 | 5.1 | 38.4 | 73.0 | 115.8 | 154.2 | n/a | n/a | a covered cohort median < $10M |
| META | DAILY-PASS (pending) | n/a (daily-only) | 2,685.6 | 1,748.4 | 2,685.6 | 4,939.2 | 5,046.8 | 5,800.9 | 8,235.9 | 8,943.8 | n/a | n/a | minute-unverified (daily-only source) |
| XLE | PASS | CLEAR PASS | 876.7 | 578.7 | 876.7 | 1,163.3 | 1,828.1 | 1,176.5 | 1,209.6 | 1,957.0 | 184 | 0 % |  |
| XLI | PASS | CLEAR PASS | 647.9 | 399.5 | 647.9 | 965.2 | 960.7 | 969.2 | 1,348.8 | 1,366.6 | 94 | 0 % |  |
| XLU | PASS | CLEAR PASS | 727.4 | 456.4 | 727.4 | 734.5 | 910.1 | 765.5 | 824.0 | 913.1 | 99 | 0 % |  |
| DBC | REVIEW | REVIEW | 12.8 | 4.6 | 23.9 | 26.2 | 48.1 | 18.0 | 12.8 | 22.5 | 104 | 0 % | a covered cohort median < $30M or P10 < $5M |
| FXI | PASS | CLEAR PASS | 695.8 | 397.3 | 745.8 | 782.3 | 844.2 | 744.4 | 1,012.2 | 695.8 | 198 | 0 % |  |
| DBA | FAIL | CLEAR FAIL | 5.7 | 3.0 | 7.6 | 11.6 | 18.0 | 8.1 | 5.7 | 25.6 | n/a | n/a | a covered cohort median < $10M |
| IWD | PASS | CLEAR PASS | 197.5 | 116.1 | 197.5 | 320.8 | 331.8 | 252.4 | 411.4 | 459.0 | 67 | 0 % |  |
| RSP | PASS | CLEAR PASS | 57.3 | 32.4 | 57.3 | 241.5 | 497.7 | 902.2 | 1,870.6 | 1,963.5 | 74 | 0 % |  |
| EWC | DAILY-PASS (pending) | n/a (daily-only) | 56.6 | 32.3 | 56.6 | 75.5 | 79.3 | 63.1 | 82.8 | 102.9 | n/a | n/a | minute-unverified (daily-only source) |
| KWEB | REVIEW | n/a (daily-only) | 28.5 | 1.6 | 28.5 | 179.9 | 508.2 | 443.0 | 649.5 | 540.7 | n/a | n/a | a covered cohort median < $30M or P10 < $5M |
| EDV | FAIL | CLEAR FAIL | 7.4 | 2.7 | 7.4 | 27.4 | 27.3 | 38.7 | 56.3 | 68.4 | 140 | 5 % | a covered cohort median < $10M |
| TLT | PASS | CLEAR PASS | 857.4 | 533.2 | 857.4 | 1,551.8 | 2,016.0 | 2,714.1 | 2,372.4 | 2,190.7 | 77 | 0 % |  |
| UNG | DAILY-PASS (pending) | n/a (daily-only) | 48.6 | 21.6 | 53.7 | 48.6 | 135.2 | 95.7 | 122.4 | 117.4 | n/a | n/a | minute-unverified (daily-only source) |
| DIS | PASS | CLEAR PASS | 673.5 | 460.6 | 673.5 | 1,284.5 | 957.6 | 732.2 | 692.1 | 740.2 | 174 | 0 % |  |
| INDA | PASS | CLEAR PASS | 90.0 | 42.5 | 90.0 | 129.6 | 109.7 | 203.6 | 267.1 | 282.9 | 96 | 0 % |  |
| XLRE | REVIEW | REVIEW | 70.4 | 0.1 | 70.4 | 180.2 | 210.2 | 217.1 | 236.9 | 261.9 | 98 | 1 % | a covered cohort median < $30M or P10 < $5M |
| JETS | FAIL | CLEAR FAIL | 0.6 | 0.2 | 0.6 | 90.0 | 75.5 | 46.2 | 60.9 | 92.3 | n/a | n/a | a covered cohort median < $10M |
| ICLN | FAIL | CLEAR FAIL | 0.6 | 0.2 | 0.6 | 75.2 | 74.0 | 37.9 | 31.4 | 93.4 | n/a | n/a | a covered cohort median < $10M |
| AMLP | DAILY-PASS (pending) | n/a (daily-only) | 54.4 | 35.5 | 120.2 | 78.3 | 62.2 | 54.4 | 61.7 | 67.6 | n/a | n/a | minute-unverified (daily-only source) |
| HYG | PASS | CLEAR PASS | 1,026.4 | 596.0 | 1,026.4 | 1,771.5 | 2,654.4 | 2,432.5 | 2,641.6 | 2,801.7 | 17 | 0 % |  |
| LQD | PASS | CLEAR PASS | 628.4 | 333.9 | 628.4 | 1,552.0 | 2,059.9 | 2,627.1 | 2,757.4 | 3,044.3 | 21 | 0 % |  |
| EMB | PASS | CLEAR PASS | 230.6 | 112.3 | 230.6 | 389.2 | 491.7 | 474.0 | 514.5 | 624.0 | 30 | 0 % |  |
| TIP | PASS | CLEAR PASS | 102.4 | 64.5 | 102.4 | 277.9 | 323.6 | 167.1 | 231.1 | 199.9 | 11 | 0 % |  |
| AGG | PASS | REVIEW | 282.0 | 183.9 | 282.0 | 543.4 | 714.3 | 647.5 | 669.5 | 763.5 | 8 | 0 % | MININSUF exception: every covered cohort median ≥ $100M, P10 ≥ $5M, no adverse evidence |
| IEF | PASS | CLEAR PASS | 223.3 | 114.3 | 223.3 | 606.7 | 660.4 | 565.2 | 632.4 | 706.6 | 18 | 0 % |  |
| SHY | PASS | REVIEW | 108.2 | 51.5 | 108.2 | 200.5 | 346.2 | 205.0 | 212.1 | 243.2 | 0 | — | MININSUF exception: every covered cohort median ≥ $100M, P10 ≥ $5M, no adverse evidence |
| GDXJ | PASS | CLEAR PASS | 176.0 | 108.9 | 301.4 | 296.9 | 190.0 | 176.0 | 280.4 | 445.3 | 290 | 0 % |  |
| PAVE | FAIL | CLEAR FAIL | 0.3 | 0.1 | 0.3 (covered-live) | 16.0 | 17.9 | 36.7 | 35.7 | 75.6 | n/a | n/a | a covered cohort median < $10M |
| QUAL | REVIEW | REVIEW | 21.9 | 6.6 | 21.9 | 107.8 | 144.0 | 157.5 | 221.9 | 249.1 | 68 | 0 % | daily data confidence (QBLOCK); a covered cohort median < $30M or P10 < $5M |
| MTUM | REVIEW | CLEAR PASS | 50.4 | 11.9 | 50.4 | 119.9 | 75.9 | 115.6 | 177.9 | 252.2 | 110 | 0 % | daily data confidence (QBLOCK) |
| XLC | DAILY-PASS (pending) | n/a (daily-only) | 120.5 | 15.0 | 120.5 (covered-live) | 240.8 | 326.8 | 330.2 | 509.4 | 617.7 | n/a | n/a | minute-unverified (daily-only source) |
| OIH | PASS | CLEAR PASS | 97.3 | 36.7 | 133.5 | 97.3 | 190.3 | 119.1 | 99.9 | 126.5 | 265 | 0 % |  |

## 3. Detectors (SD02A)

### 3.1 Raw counts and rearm behaviour (MAIN, L = 60)

| θ | R-H events | HYS events | APR events | Parents | APR events / parent | HYS partial rearms | of which decay-dependent | below APR rebound | no rebound at all | APR rebound rearms | APR median rebound at rearm | APR events in E000 | Names starting below (all detectors) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 3 % | 2273 | 5792 | 14856 | 2286 | 6.5 | 5002 | 1246 | 20 | 867 | 13998 | 2.2 % | 124 | 29 |
| 5 % | 1459 | 3967 | 8107 | 1466 | 5.5 | 3702 | 1162 | 28 | 725 | 7882 | 3.3 % | 78 | 14 |
| 7.5 % | 997 | 2689 | 4705 | 999 | 4.7 | 2586 | 1081 | 60 | 561 | 4638 | 4.6 % | 35 | 9 |
| 10 % | 720 | 1890 | 2924 | 715 | 4.1 | 1818 | 926 | 92 | 415 | 2901 | 6.0 % | 23 | 7 |
| 15 % | 444 | 1039 | 1323 | 436 | 3.0 | 993 | 629 | 101 | 208 | 1316 | 8.6 % | 9 | 4 |
| 20 % | 280 | 581 | 668 | 277 | 2.4 | 551 | 384 | 74 | 109 | 661 | 11.3 % | 3 | 4 |
| 25 % | 192 | 316 | 345 | 186 | 1.9 | 297 | 219 | 40 | 61 | 341 | 14.3 % | 0 | 2 |

- **HYS rearms are often not recoveries.** At θ = 5 % 1,162 of 3,702 partial HYS rearms (31 %) would not have happened with
  the trigger's reference frozen (decay-dependent), and 725 (20 %) came with no rebound at all (close ≤ the trigger close);
  the decay share rises with θ (θ = 15 %: 629 of 993). HYS's later events in a parent cycle succeed less often than first
  events (§3.2).
- **APR counts genuine local cycles.** Every APR rearm needs an observed close-to-close rebound (median 3.3 % at θ = 5 %,
  6.0 % at 10 %); APR finds 8,107 5 % events in 1,466 parent cycles (5.5 per parent) versus R-H's 1,459. Its local
  reference sits below the trailing high at 5 % (median ratio 0.979).
- **The initial-crossing correction** affects names whose first eligible session (2016-03-31 at L = 60) was already below a
  threshold — 14 names at 5 %, 29 at 3 % — and moves ranks little (median |Δ| 1 place R-H, 0 HYS on D24; consolidated
  legacy-init variant median 1, max 23).

### 3.2 Do apparent recoveries lead to successful new entries?

| Detector | Cell θ/τ/h | Events (MAIN) | Hit rate | First in parent: hits/(h+f) | Later in parent: hits/(h+f) | Stream trades | Losing trades | Σ stream net (102 names) | Pooled $/occupied day |
|---|---|---|---|---|---|---|---|---|---|
| RH | 5 % / 5 % / 30 d | 1459 | 46.3 % | 671/1449 (46.3 %) | 1/2 (50.0 %) | 1447 | 539 | $824,844 | $23.9 |
| RH | 10 % / 5 % / 30 d | 720 | 58.0 % | 408/700 (58.3 %) | 3/9 (33.3 %) | 709 | 227 | $933,354 | $64.2 |
| RH | 15 % / 7.5 % / 60 d | 444 | 61.8 % | 260/416 (62.5 %) | 4/11 (36.4 %) | 426 | 120 | $1,017,638 | $62.2 |
| HYS | 5 % / 5 % / 30 d | 3967 | 43.1 % | 677/1458 (46.4 %) | 1023/2485 (41.2 %) | 3608 | 1473 | $403,178 | $4.6 |
| HYS | 10 % / 5 % / 30 d | 1890 | 51.0 % | 411/704 (58.4 %) | 544/1169 (46.5 %) | 1856 | 721 | $615,425 | $15.0 |
| HYS | 15 % / 7.5 % / 60 d | 1039 | 59.6 % | 262/419 (62.5 %) | 339/590 (57.5 %) | 1000 | 321 | $1,394,882 | $35.6 |
| APR | 5 % / 5 % / 30 d | 8107 | 51.7 % | 677/1458 (46.4 %) | 3468/6561 (52.9 %) | 5712 | 2263 | $1,803,621 | $13.7 |
| APR | 10 % / 5 % / 30 d | 2924 | 58.2 % | 411/704 (58.4 %) | 1265/2178 (58.1 %) | 2545 | 895 | $2,016,760 | $38.3 |
| APR | 15 % / 7.5 % / 60 d | 1323 | 64.3 % | 262/419 (62.5 %) | 561/861 (65.2 %) | 1113 | 347 | $1,762,472 | $41.4 |

APR's later entries inside a parent cycle succeed at least as often as first entries (5 %: 52.9 % vs 46.4 %; 15 %: 65.2 % vs
62.5 %); HYS's do worse (10 %: 46.5 % vs 58.4 %). But the non-overlapping streams show the central tension of SD02:
**R-H is the most capital-productive per occupied day** ($64/day at 10 %/5 %/30 d vs APR $38, HYS $15), while **APR
makes the most total proxy net** because it occupies the slot more often ($2.02M vs $0.93M summed over 102 names at the
same cell). The brief ranks capital productivity above turnover; C3 measures exactly that, and it is one of five equal
components in every detector score. Event counts are dependent (local cycles share parents; nested thresholds share
episodes): Wilson intervals on events and on distinct parents are in `results/grid/*.csv.gz`.

## 4. Rankings (SD02C)

### 4.1 Consolidated ranking (MAIN, 102 names) — complete list in `RANKINGS.md`

The consolidated score is the predeclared mean of the three detector scores (a starting hypothesis for owner review, not
a verdict on which detector is best). Detector agreement is moderate: Spearman ρ R-H/HYS 0.63, R-H/APR 0.62, HYS/APR 0.71.
Stable leaders (consolidated rank range over the 17 variants ≤ 8): **DE (#1, range 1–5), CIBR (#2, 2–8; liquidity FAIL),
SMH (#4, 4–12)**; large movers among the top 20: EWA (#10, 1–60), EWU (#18, 7–71), KIE (#14, 3–64), PICK (#16, 7–46), VIG
(#19, 8–45). Median instability over all MAIN names is 39 places (35 without the single-detector views): rankings beyond
the leaders are fragile.

| Variant | median abs. rank change vs primary | p90 | max |
|---|---|---|---|
| ex-2020 | 8 | 31 | 51 |
| APR-only / HYS-only / R-H-only | 9 / 9 / 7.5 | 25 / 28 / 25 | 43 / 47 / 50 |
| leave out C1 / C2 / C3 / C4 / C5 | 7 / 5.5 / 4 / 5.5 / 5 | 17 / 18 / 17 / 23 / 18 | 27 / 29 / 28 / 32 / 25 |
| L20 / L120 | 6 / 5 | 21 / 27 | 50 / 53 |
| ex-2022 | 4 | 22 | 50 |
| APR ρ = θ/4 / ρ = θ | 2 / 3 | 8 / 12 | 21 / 28 |
| 50/25/25 weights | 2 | 8 | 15 |
| available-only | 3 | 8 | 19 |
| legacy initialization | 1 | 3 | 23 |
| *descriptive:* recent 2025+ / common period 2019+ | 16 / 10 | | |

Rank variants of the top 40 and the watched names:

| Symbol | Primary | LOO-C1 | LOO-C2 | LOO-C3 | LOO-C4 | LOO-C5 | available-only | L20 | L120 | legacy-init | APR-rho25 | APR-rho100 | ex-2020 | ex-2022 | w50-25-25 | APR-only | RH-only | HYS-only | recent-2025+ (desc.) | common-period (desc.) | Instability |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DE | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 5 | 1 | 3 | 1 | 4 |
| CIBR | 2 | 2 | 2 | 2 | 6 | 3 | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 3 | 3 | 2 | 8 | 4 | 5 | 2 | 6 |
| EWT | 3 | 3 | 3 | 3 | 7 | 7 | 3 | 10 | 4 | 4 | 3 | 2 | 2 | 2 | 2 | 28 | 2 | 2 | 9 | 4 | 26 |
| SMH | 4 | 12 | 8 | 4 | 4 | 9 | 6 | 5 | 6 | 5 | 5 | 6 | 6 | 5 | 7 | 7 | 9 | 9 | 2 | 7 | 8 |
| GDX | 5 | 10 | 10 | 10 | 8 | 4 | 7 | 12 | 15 | 7 | 4 | 11 | 19 | 7 | 5 | 11 | 3 | 24 | 12 | 3 | 21 |
| NVDA | 6 | 15 | 14 | 12 | 1 | 5 | 8 | 4 | 9 | 6 | 10 | 5 | 11 | 8 | 9 | 10 | 11 | 8 | 6 | 6 | 14 |
| SOXX | 7 | 13 | 11 | 5 | 5 | 12 | 9 | 6 | 7 | 9 | 7 | 8 | 12 | 9 | 8 | 4 | 6 | 21 | 4 | 8 | 17 |
| IBB | 8 | 6 | 4 | 8 | 9 | 13 | 10 | 14 | 3 | 3 | 8 | 7 | 15 | 10 | 10 | 5 | 16 | 10 | 46 | 10 | 13 |
| AMD | 9 | 17 | 15 | 14 | 2 | 6 | 11 | 11 | 5 | 8 | 6 | 9 | 5 | 6 | 6 | 18 | 4 | 15 | 1 | 9 | 16 |
| EWA | 10 | 4 | 6 | 7 | 16 | 11 | 13 | 60 | 38 | 10 | 13 | 4 | 4 | 22 | 4 | 39 | 1 | 12 | 20 | 70 | 59 |
| XLB | 11 | 5 | 7 | 11 | 15 | 10 | 4 | 18 | 11 | 11 | 12 | 13 | 7 | 12 | 12 | 8 | 21 | 6 | 58 | 5 | 17 |
| EZA | 12 | 14 | 16 | 16 | 12 | 2 | 5 | 8 | 12 | 12 | 14 | 10 | 10 | 13 | 14 | 6 | 26 | 7 | 23 | 52 | 24 |
| QQQ | 13 | 11 | 9 | 13 | 10 | 20 | 14 | 9 | 8 | 14 | 11 | 14 | 17 | 4 | 11 | 15 | 12 | 16 | 40 | 12 | 16 |
| KIE | 14 | 7 | 12 | 9 | 20 | 14 | 12 | 3 | 13 | 13 | 18 | 12 | 14 | 31 | 20 | 3 | 64 | 3 | 77 | 21 | 61 |
| XME | 15 | 19 | 18 | 6 | 11 | 8 | 16 | 13 | 10 | 15 | 9 | 15 | 18 | 18 | 15 | 12 | 30 | 5 | 41 | 15 | 25 |
| PICK | 16 | 27 | 17 | 15 | 18 | 17 | 19 | 26 | 29 | 16 | 17 | 17 | 16 | 16 | 13 | 46 | 7 | 17 | 32 | 40 | 39 |
| VGT | 17 | 21 | 23 | 18 | 13 | 16 | 20 | 22 | 17 | 18 | 16 | 21 | 13 | 14 | 18 | 14 | 22 | 28 | 28 | 29 | 15 |
| EWU | 18 | 9 | 13 | 25 | 34 | 21 | 15 | 7 | 71 | 17 | 30 | 19 | 9 | 33 | 16 | 25 | 18 | 22 | 89 | 62 | 64 |
| VIG | 19 | 8 | 24 | 30 | 26 | 19 | 17 | 34 | 19 | 19 | 20 | 25 | 45 | 40 | 22 | 17 | 43 | 14 | 93 | 48 | 37 |
| IGV | 20 | 22 | 21 | 24 | 14 | 25 | 22 | 21 | 14 | 20 | 15 | 16 | 39 | 17 | 17 | 37 | 15 | 23 | 59 | 41 | 25 |
| XLK | 21 | 26 | 29 | 20 | 17 | 24 | 23 | 31 | 22 | 21 | 21 | 27 | 22 | 26 | 21 | 9 | 34 | 37 | 25 | 30 | 28 |
| SLV | 22 | 30 | 27 | 22 | 24 | 15 | 18 | 52 | 16 | 22 | 24 | 23 | 26 | 30 | 19 | 50 | 17 | 20 | 29 | 25 | 37 |
| XLV | 23 | 16 | 5 | 38 | 43 | 33 | 21 | 20 | 28 | 23 | 23 | 22 | 42 | 54 | 27 | 20 | 47 | 18 | 92 | 42 | 49 |
| GOOGL | 24 | 34 | 30 | 17 | 21 | 29 | 27 | 23 | 20 | 24 | 19 | 29 | 32 | 27 | 31 | 13 | 62 | 19 | 26 | 23 | 49 |
| XLF | 25 | 24 | 31 | 23 | 32 | 26 | 30 | 24 | 45 | 25 | 22 | 18 | 8 | 41 | 26 | 45 | 33 | 11 | 35 | 24 | 37 |
| IWF | 26 | 25 | 35 | 29 | 23 | 34 | 31 | 30 | 25 | 28 | 25 | 36 | 56 | 19 | 23 | 32 | 24 | 33 | 51 | 27 | 37 |
| FDN | 27 | 35 | 32 | 19 | 25 | 43 | 32 | 16 | 33 | 27 | 34 | 26 | 59 | 24 | 28 | 30 | 28 | 31 | 54 | 38 | 43 |
| EWW | 28 | 29 | 43 | 26 | 46 | 18 | 24 | 17 | 56 | 30 | 29 | 20 | 30 | 49 | 33 | 42 | 50 | 13 | 64 | 11 | 43 |
| KBE | 29 | 46 | 34 | 31 | 31 | 22 | 25 | 39 | 51 | 26 | 33 | 41 | 33 | 59 | 35 | 16 | 52 | 43 | 63 | 34 | 43 |
| SIL | 30 | 52 | 59 | 37 | 19 | 23 | 28 | 32 | 75 | 32 | 27 | 40 | 49 | 38 | 37 | 19 | 48 | 53 | 21 | 26 | 56 |
| VOO | 31 | 23 | 42 | 59 | 33 | 31 | 26 | 48 | 44 | 33 | 32 | 30 | 24 | 37 | 32 | 51 | 32 | 26 | 88 | 43 | 36 |
| XHB | 32 | 39 | 47 | 21 | 37 | 36 | 36 | 46 | 31 | 34 | 53 | 38 | 41 | 32 | 38 | 22 | 45 | 46 | 48 | 18 | 32 |
| AMZN | 33 | 55 | 41 | 32 | 22 | 35 | 37 | 15 | 18 | 31 | 26 | 28 | 62 | 11 | 30 | 23 | 25 | 70 | 13 | 28 | 59 |
| IYT | 34 | 48 | 20 | 27 | 55 | 46 | 38 | 28 | 35 | 35 | 37 | 35 | 38 | 29 | 25 | 48 | 13 | 79 | 39 | 47 | 66 |
| IHI | 35 | 28 | 36 | 41 | 42 | 47 | 40 | 43 | 34 | 36 | 28 | 24 | 50 | 56 | 24 | 78 | 10 | 49 | 83 | 59 | 68 |
| IEMG | 36 | 33 | 22 | 33 | 60 | 52 | 41 | 66 | 67 | 37 | 50 | 45 | 23 | 36 | 39 | 63 | 29 | 29 | 31 | 51 | 45 |
| XLP | 37 | 20 | 19 | 53 | 66 | 60 | 35 | 59 | 40 | 39 | 40 | 39 | 65 | 39 | 50 | 24 | 69 | 32 | 37 | 17 | 50 |
| AAPL | 38 | 58 | 48 | 42 | 29 | 28 | 42 | 40 | 30 | 40 | 39 | 31 | 43 | 42 | 40 | 40 | 39 | 52 | 11 | 14 | 30 |
| USMV | 39 | 18 | 26 | 65 | 57 | 58 | 33 | 65 | 52 | 38 | 42 | 67 | 82 | 89 | 47 | 35 | 57 | 30 | 95 | 90 | 71 |
| MSFT | 40 | 53 | 37 | 34 | 44 | 40 | 48 | 19 | 23 | 41 | 31 | 37 | 71 | 23 | 29 | 53 | 14 | 81 | 53 | 71 | 67 |
| DIS | 90 | 91 | 88 | 89 | 92 | 84 | 91 | 90 | 91 | 90 | 91 | 90 | 91 | 88 | 88 | 92 | 79 | 93 | 44 | 100 | 14 |
| ITB | 60 | 70 | 63 | 46 | 53 | 62 | 64 | 57 | 46 | 62 | 60 | 50 | 63 | 60 | 58 | 27 | 55 | 86 | 49 | 22 | 59 |

### 4.2 Divergent profiles

Names favoured by recurring detectors but not by R-H, and vice versa, are kept visible (`CANDIDATES.md` review list):
e.g. KIE (R-H #64, HYS #3, APR #3), XLF (HYS #11, APR #45), GOOGL (R-H #62, APR #13), XLV (R-H #47, APR #20) versus EWA
(R-H #1, APR #39), IHI (R-H #10, APR #78), IYT (R-H #13, HYS #79), MSFT (R-H #14, HYS #81), PICK (R-H #7, APR #46).

### 4.3 Alternative rankings (APR shown; R-H and HYS in `RANKINGS.md` and `results/scores/rankings.csv`)

| Det. # | Symbol | Frequency | Recovery prob. | Speed | Productivity | Downside tail | Temporal | Appreciation # (context) | CAGR price-only (context) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | DE | 27 | 7 | 68 | 3 | 19 | 3 | 8 | 21.7 % |
| 2 | CIBR | 45 | 8 | 42 | 4 | 24 | 2 | 14 | 18.6 % |
| 3 | KIE | 68 | 9 | 11 | 5 | 11 | 4 | 44 | 9.9 % |
| 4 | SOXX | 15 | 4 | 5 | 8 | 75 | 10 | 6 | 26.7 % |
| 5 | IBB | 47 | 18 | 66 | 10 | 27 | 12 | 60 | 6.8 % |
| 6 | EZA | 14 | 21 | 48 | 9 | 34 | 39 | 84 | 2.8 % |
| 7 | SMH | 18 | 6 | 22 | 12 | 72 | 11 | 4 | 28.9 % |
| 8 | XLB | 67 | 16 | 90 | 22 | 21 | 5 | 54 | 8.3 % |
| 9 | XLK | 44 | 14 | 7 | 17 | 38 | 18 | 11 | 20.3 % |
| 10 | NVDA | 4 | 1 | 1 | 1 | 94 | 34 | 1 | 59.2 % |
| 11 | GDX | 12 | 15 | 34 | 6 | 53 | 55 | 17 | 17.4 % |
| 12 | XME | 13 | 17 | 14 | 25 | 37 | 51 | 16 | 17.5 % |
| 13 | GOOGL | 36 | 20 | 76 | 35 | 52 | 8 | 12 | 20.2 % |
| 14 | VGT | 42 | 19 | 59 | 21 | 46 | 23 | 10 | 20.7 % |
| 15 | QQQ | 52 | 37 | 55 | 20 | 42 | 9 | 15 | 17.7 % |
| 16 | KBE | 26 | 3 | 52 | 33 | 62 | 36 | 70 | 5.7 % |
| 17 | VIG | 91 | 10 | 3 | 11 | 35 | 20 | 34 | 11.2 % |
| 18 | AMD | 1 | 2 | 4 | 2 | 95 | 63 | 2 | 58.3 % |
| 19 | SIL | 5 | 22 | 21 | 26 | 78 | 40 | 24 | 13.2 % |
| 20 | XLV | 82 | 82 | 87 | 7 | 14 | 1 | 49 | 9.2 % |
| 21 | VPU | 72 | 74 | 88 | 19 | 13 | 13 | 63 | 6.6 % |
| 22 | XHB | 39 | 42 | 26 | 59 | 28 | 24 | 40 | 10.6 % |
| 23 | AMZN | 25 | 25 | 10 | 14 | 74 | 52 | 9 | 21.2 % |
| 24 | XLP | 93 | 80 | 13 | 16 | 3 | 6 | 69 | 5.8 % |
| 25 | EWU | 75 | 68 | 64 | 24 | 16 | 16 | 79 | 3.8 % |
| 26 | ITA | 65 | 27 | 36 | 23 | 66 | 21 | 26 | 12.8 % |
| 27 | ITB | 37 | 43 | 18 | 47 | 43 | 33 | 30 | 12.2 % |
| 28 | EWT | 48 | 30 | 45 | 13 | 67 | 46 | 31 | 12.1 % |
| 29 | IAI | 58 | 62 | 77 | 38 | 12 | 38 | 23 | 14.3 % |
| 30 | FDN | 38 | 23 | 65 | 57 | 50 | 44 | 25 | 12.8 % |

### 4.4 Daily-only serious contenders — minute check

| Symbol | Cons. # | Entry windows | Windows > 10 % | Median $100k ÷ first-hour turnover | P90 | Median first-hour turnover $M | Median 30-min ratio | Result |
|---|---|---|---|---|---|---|---|---|
| EWT | 3 | 134 | 0 | 0.17 % | 0.43 % | 57.6 | 0.30 % | CLEAR PASS (minute-verified) |
| NVDA | 6 | 306 | 0 | 0.00 % | 0.01 % | 2,615.4 | 0.01 % | CLEAR PASS (minute-verified) |
| SOXX | 7 | 214 | 0 | 0.07 % | 0.27 % | 137.8 | 0.12 % | CLEAR PASS (minute-verified) |
| AMD | 9 | 372 | 0 | 0.01 % | 0.04 % | 1,281.1 | 0.01 % | CLEAR PASS (minute-verified) |
| EWA | 10 | 113 | 0 | 0.70 % | 2.03 % | 14.2 | 1.49 % | CLEAR PASS (minute-verified) |
| EWU | 18 | 95 | 0 | 0.63 % | 1.49 % | 15.8 | 1.19 % | CLEAR PASS (minute-verified) |
| GOOGL | 24 | 185 | 0 | 0.01 % | 0.02 % | 951.4 | 0.02 % | CLEAR PASS (minute-verified) |
| FDN | 27 | 161 | 0 | 0.66 % | 1.42 % | 15.1 | 1.11 % | CLEAR PASS (minute-verified) |

DAILY-PASS names not checked (rank > 30; minute check pending before any SD03 advancement): VOO, AMZN, AAPL, VUG, SPY, USO, EWH, META, EWC, UNG, AMLP, XLC.

### 4.5 SHORT and NONCOMPARABLE names

| Symbol | Group | Reason | First session | Years | Cons. score | Would-be # | R-H | HYS | APR | Common-period # | Liquidity | Conf. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| GDXJ | SHORT | short history (first session 2016-05-02) | 2016-05-02 | 10.6 | 0.562 | 26 | 49 | 46 | 11 | 13 | PASS | HIGH |
| PAVE | SHORT | short history (first session 2017-03-08) | 2017-03-08 | 9.8 | 0.545 | 30 | 48 | 23 | 32 | 16 | FAIL | HIGH |
| QUAL | NONCOMPARABLE | QBLOCK | 2016-01-04 | 10.9 | 0.459 | 58 | 72 | 24 | 69 | 33 | REVIEW | LOW |
| MTUM | NONCOMPARABLE | QBLOCK | 2016-01-04 | 10.9 | 0.434 | 66 | 40 | 62 | 86 | 44 | REVIEW | LOW |
| XLC | SHORT | short history (first session 2018-06-19) | 2018-06-19 | 8.5 | 0.369 | 80 | 87 | 77 | 46 | 50 | DAILY-PASS (pending) | HIGH |
| OIH | SHORT | short history (first session 2016-05-02) | 2016-05-02 | 10.6 | 0.215 | 94 | 100 | 92 | 80 | 99 | PASS | HIGH |

## 5. Economics and regimes

Fold-local results by cohort, summed over the 102 MAIN names (events / hit rate / median of names' mean fold-local event
net / mean stream net by exit per name):

| Det. | Cell | F1 2016–19 | F2 2020–21 | F3 2022–23 | F4 2024 | F5 2025 | F6 2026 (to 12-08) |
|---|---|---|---|---|---|---|---|
| RH | R1 | 557 / 47 % / 1.3 % / $9,077 | 396 / 51 % / -0.2 % / −$1,276 | 73 / 29 % / -3.0 % / −$1,015 | 140 / 52 % / 2.7 % / $2,232 | 118 / 51 % / 1.7 % / $389 | 175 / 38 % / -1.3 % / −$1,320 |
| RH | R2 | 248 / 58 % / 2.4 % / $5,171 | 174 / 64 % / 3.1 % / $1,592 | 73 / 44 % / 0.0 % / −$139 | 51 / 67 % / 4.9 % / $1,243 | 57 / 67 % / 4.5 % / $611 | 117 / 58 % / 1.2 % / $672 |
| RH | R3 | 131 / 60 % / 5.4 % / $2,207 | 110 / 57 % / 2.6 % / $1,812 | 72 / 57 % / 5.8 % / $363 | 24 / 67 % / 6.8 % / $719 | 42 / 75 % / 7.2 % / $2,653 | 65 / 77 % / 6.5 % / $2,222 |
| HYS | R1 | 1180 / 43 % / 0.7 % / $11,732 | 907 / 48 % / -0.5 % / −$439 | 693 / 34 % / -2.2 % / −$11,251 | 432 / 46 % / 1.8 % / $3,866 | 357 / 55 % / 1.7 % / $3,508 | 397 / 37 % / -0.9 % / −$3,462 |
| HYS | R2 | 508 / 52 % / 1.7 % / $6,963 | 393 / 57 % / 1.1 % / −$351 | 434 / 40 % / -0.8 % / −$4,668 | 180 / 61 % / 2.9 % / $2,631 | 144 / 62 % / 4.0 % / $1,138 | 231 / 53 % / 0.8 % / $322 |
| HYS | R3 | 229 / 63 % / 4.7 % / $5,962 | 212 / 54 % / 0.0 % / −$1,122 | 313 / 56 % / 1.9 % / $328 | 80 / 66 % / 5.4 % / $1,788 | 85 / 73 % / 7.1 % / $3,923 | 120 / 72 % / 5.2 % / $2,797 |
| APR | R1 | 1988 / 47 % / 1.0 % / $11,191 | 1987 / 62 % / 1.5 % / $10,057 | 1979 / 47 % / -0.9 % / −$12,873 | 680 / 54 % / 2.3 % / $5,833 | 627 / 58 % / 1.6 % / $3,763 | 842 / 49 % / -0.2 % / −$288 |
| APR | R2 | 635 / 57 % / 2.0 % / $11,586 | 726 / 67 % / 2.2 % / $2,837 | 787 / 50 % / -0.1 % / −$2,993 | 212 / 65 % / 3.8 % / $3,486 | 212 / 67 % / 2.7 % / $3,201 | 352 / 56 % / 0.9 % / $1,655 |
| APR | R3 | 269 / 64 % / 4.2 % / $6,587 | 307 / 65 % / 2.6 % / $496 | 391 / 62 % / 2.2 % / $2,051 | 83 / 63 % / 5.3 % / $1,193 | 110 / 73 % / 7.1 % / $4,328 | 163 / 74 % / 5.7 % / $2,624 |

- **2022–2023 (F3) is the loss cohort** at shallow triggers for every detector (R1 hit rates 29–47 %, median event net
  −0.9 % to −3.0 %); **2020–2021 (F2) is strong for APR** (R1 62 % hits, +1.5 %) but not for R-H (−0.2 %): APR's local
  rearms caught the 2020 rebound legs that R-H, waiting for full recovery, did not. **2026 (F6, partial)** is weak at
  5 % but strong at 15 %/7.5 %/60 d (72–77 % hits). Deep triggers (R3) are positive in every cohort for R-H and APR.
- Concentration: one exit year carries ≥ 50 % of a positive R1 net (CONC) for 51 (R-H), 40 (HYS) and 38 (APR) of 102
  names; 37 / 51 / 32 names have a negative R1 stream. Deepest tails (APR R1 P10 path MAE): UNG −21.9 %, TSLA −21.5 %,
  ARKK −20.2 %, AMD −18.2 %, JETS −17.5 %, URA −17.2 %, KWEB −17.0 %, NVDA −16.8 %.

Per-name cohort view for the consolidated top 12 and the six references (R1 cell; events / hit rate / mean net):

| Symbol | Det. | F1 2016–19 | F2 2020–21 | F3 2022–23 | F4 2024 | F5 2025 | F6 2026 (to 12-08) |
|---|---|---|---|---|---|---|---|
| DE | RH | 5/20 %/1.0 % | 6/83 %/3.0 % | 5/60 %/0.1 % | 1/—/— | 2/0 %/-2.6 % | 2/0 %/-4.9 % |
| DE | APR | 26/54 %/1.7 % | 27/65 %/2.5 % | 24/62 %/0.5 % | 8/71 %/2.6 % | 10/40 %/0.7 % | 11/40 %/1.1 % |
| CIBR | RH | 10/60 %/2.7 % | 7/43 %/-1.3 % | 0/—/— | 4/67 %/3.6 % | 3/0 %/-2.6 % | 4/100 %/5.9 % |
| CIBR | APR | 15/53 %/2.8 % | 14/57 %/1.9 % | 24/58 %/-0.4 % | 8/71 %/3.7 % | 6/40 %/0.1 % | 12/75 %/4.0 % |
| EWT | RH | 6/50 %/2.5 % | 7/50 %/0.8 % | 1/0 %/-3.1 % | 0/—/— | 0/—/— | 5/40 %/-1.3 % |
| EWT | APR | 16/44 %/1.2 % | 16/60 %/0.8 % | 15/36 %/-1.5 % | 8/71 %/3.9 % | 7/33 %/-1.2 % | 13/58 %/0.9 % |
| SMH | RH | 9/44 %/0.2 % | 12/58 %/1.9 % | 2/0 %/-2.6 % | 4/50 %/1.0 % | 4/67 %/4.7 % | 5/80 %/3.4 % |
| SMH | APR | 22/55 %/1.4 % | 26/77 %/3.9 % | 27/56 %/-0.7 % | 14/62 %/2.4 % | 12/73 %/2.9 % | 17/67 %/1.6 % |
| GDX | RH | 6/83 %/3.6 % | 4/100 %/7.4 % | 0/—/— | 0/—/— | 6/60 %/3.3 % | 2/50 %/-6.8 % |
| GDX | APR | 40/50 %/0.4 % | 32/66 %/3.2 % | 29/59 %/0.0 % | 13/67 %/1.7 % | 10/78 %/4.8 % | 17/50 %/-2.3 % |
| NVDA | RH | 20/75 %/3.5 % | 11/60 %/-0.1 % | 5/60 %/4.9 % | 6/67 %/4.6 % | 4/50 %/-0.1 % | 3/33 %/-8.2 % |
| NVDA | APR | 50/76 %/2.0 % | 34/84 %/3.8 % | 46/74 %/2.1 % | 18/76 %/4.3 % | 17/65 %/0.7 % | 18/67 %/-0.8 % |
| SOXX | RH | 10/50 %/1.2 % | 12/67 %/1.9 % | 1/0 %/-5.4 % | 4/50 %/-0.4 % | 3/100 %/5.3 % | 6/83 %/3.5 % |
| SOXX | APR | 24/58 %/2.1 % | 24/83 %/3.7 % | 26/54 %/-1.3 % | 14/62 %/1.9 % | 10/78 %/2.7 % | 22/70 %/1.2 % |
| IBB | RH | 3/33 %/0.7 % | 6/67 %/1.8 % | 0/—/— | 0/—/— | 0/—/— | 4/50 %/2.7 % |
| IBB | APR | 26/46 %/1.3 % | 16/44 %/0.3 % | 15/40 %/-0.8 % | 6/40 %/1.5 % | 3/33 %/-0.4 % | 9/67 %/3.4 % |
| AMD | RH | 17/71 %/3.4 % | 9/50 %/2.6 % | 0/—/— | 2/50 %/-6.8 % | 2/100 %/5.6 % | 8/75 %/4.8 % |
| AMD | APR | 69/72 %/3.3 % | 41/69 %/4.6 % | 49/71 %/0.3 % | 18/65 %/0.7 % | 18/65 %/-0.9 % | 30/86 %/5.5 % |
| EWA | RH | 6/50 %/3.3 % | 3/33 %/0.2 % | 0/—/— | 0/—/— | 1/0 %/1.7 % | 3/0 %/-1.1 % |
| EWA | APR | 17/35 %/1.7 % | 19/56 %/-0.9 % | 15/53 %/0.4 % | 6/60 %/4.1 % | 3/33 %/1.6 % | 7/17 %/1.0 % |
| XLB | RH | 3/33 %/0.6 % | 4/75 %/2.0 % | 1/0 %/-4.4 % | 2/0 %/-1.0 % | 0/—/— | 3/0 %/-3.0 % |
| XLB | APR | 12/33 %/0.6 % | 18/78 %/3.2 % | 16/50 %/-0.5 % | 6/40 %/2.3 % | 5/20 %/-0.5 % | 5/50 %/0.6 % |
| EZA | RH | 8/50 %/1.5 % | 0/—/— | 0/—/— | 0/—/— | 0/—/— | 2/50 %/-1.6 % |
| EZA | APR | 45/58 %/1.8 % | 26/65 %/-0.1 % | 24/50 %/0.0 % | 10/78 %/3.3 % | 8/86 %/5.2 % | 12/45 %/0.1 % |
| DIS | RH | 9/50 %/1.3 % | 2/50 %/0.2 % | 0/—/— | 0/—/— | 0/—/— | 0/—/— |
| DIS | APR | 22/38 %/0.4 % | 21/57 %/2.2 % | 23/41 %/-2.1 % | 5/0 %/-5.9 % | 6/33 %/-2.6 % | 10/30 %/-0.8 % |
| ITB | RH | 4/50 %/-2.1 % | 7/57 %/-2.4 % | 1/100 %/4.7 % | 5/60 %/3.0 % | 0/—/— | 0/—/— |
| ITB | APR | 17/65 %/1.2 % | 25/72 %/2.8 % | 25/44 %/-0.6 % | 8/57 %/2.7 % | 11/33 %/-0.6 % | 10/60 %/0.5 % |
| IYT | RH | 7/29 %/0.4 % | 4/50 %/1.1 % | 1/0 %/-3.3 % | 2/0 %/-1.7 % | 0/—/— | 3/33 %/2.8 % |
| IYT | APR | 20/42 %/2.1 % | 16/56 %/-0.4 % | 16/31 %/-1.2 % | 4/0 %/1.4 % | 7/71 %/2.9 % | 5/25 %/0.9 % |
| VGT | RH | 9/67 %/3.4 % | 7/43 %/-1.1 % | 1/0 %/-5.7 % | 3/67 %/3.6 % | 2/50 %/2.1 % | 2/0 %/-6.3 % |
| VGT | APR | 16/62 %/2.6 % | 15/73 %/3.3 % | 20/40 %/-0.8 % | 5/80 %/4.8 % | 7/50 %/1.2 % | 11/44 %/-0.5 % |

## 6. Bridge to SD01 — what changed and why

| Symbol | SD01 # (B0) | B1 R-H | B1 HYS | B2 APR | B2 cons. | B3 R-H | B3 HYS | B3 APR | B3 cons. | B4 cons. (expanded) | R-H 5 % events D24→full | APR 5 % events D24→full |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| IYT | 1 | 1 | 47 | 23 | 16 | 5 | 50 | 28 | 20 | 34 | 14→17 | 56→68 |
| IBB | 2 | 16 | 6 | 6 | 5 | 8 | 5 | 3 | 3 | 8 | 9→13 | 63→75 |
| IGV | 3 | 2 | 2 | 5 | 1 | 6 | 12 | 23 | 9 | 20 | 21→23 | 70→91 |
| DE | 4 | 9 | 3 | 2 | 3 | 2 | 1 | 1 | 1 | 1 | 17→21 | 85→106 |
| MSFT | 5 | 3 | 33 | 9 | 11 | 7 | 53 | 34 | 27 | 40 | 20→24 | 64→82 |
| QQQ | 6 | 4 | 12 | 15 | 7 | 4 | 11 | 9 | 7 | 13 | 16→20 | 51→63 |
| XLY | 7 | 5 | 55 | 40 | 26 | 13 | 58 | 32 | 36 | 54 | 15→18 | 52→62 |
| SLV | 8 | 7 | 14 | 7 | 8 | 10 | 13 | 30 | 14 | 22 | 8→13 | 72→98 |
| GDX | 9 | 8 | 5 | 3 | 4 | 1 | 15 | 8 | 5 | 5 | 10→18 | 114→141 |
| SMH | 10 | 6 | 8 | 8 | 6 | 3 | 6 | 4 | 2 | 4 | 27→36 | 89→118 |
| XME | 11 | 10 | 1 | 1 | 2 | 24 | 3 | 7 | 8 | 15 | 14→19 | 97→122 |
| XLB | 12 | 11 | 7 | 17 | 10 | 12 | 4 | 5 | 4 | 11 | 10→13 | 52→62 |
| IWM | 13 | 15 | 40 | 33 | 23 | 25 | 39 | 40 | 35 | 55 | 9→12 | 60→68 |
| XHB | 14 | 12 | 31 | 13 | 13 | 29 | 28 | 15 | 19 | 32 | 15→15 | 66→89 |
| IJR | 15 | 14 | 46 | 19 | 21 | 18 | 42 | 24 | 26 | 42 | 11→13 | 58→65 |
| VGT | 16 | 13 | 19 | 14 | 12 | 14 | 19 | 10 | 11 | 17 | 20→24 | 56→74 |
| XBI | 17 | 29 | 24 | 37 | 30 | 43 | 18 | 35 | 34 | 52 | 12→12 | 111→128 |
| IWF | 18 | 17 | 16 | 32 | 20 | 15 | 22 | 19 | 16 | 26 | 16→20 | 45→58 |
| XLV | 19 | 18 | 9 | 18 | 14 | 26 | 10 | 13 | 12 | 23 | 12→16 | 36→43 |
| KRE | 20 | 27 | 42 | 21 | 25 | 34 | 45 | 18 | 33 | 53 | 11→11 | 88→103 |
| KBE | 21 | 22 | 27 | 10 | 17 | 31 | 31 | 11 | 18 | 29 | 9→11 | 79→92 |
| XLK | 22 | 19 | 28 | 11 | 15 | 27 | 26 | 6 | 13 | 21 | 19→25 | 53→73 |
| TSLA | 23 | 21 | 49 | 24 | 29 | 39 | 48 | 25 | 40 | 59 | 17→18 | 159→205 |
| EWW | 24 | 20 | 17 | 29 | 22 | 30 | 8 | 22 | 17 | 28 | 9→11 | 78→91 |
| ILF | 25 | 23 | 38 | 39 | 31 | 28 | 38 | 50 | 43 | 66 | 9→9 | 90→104 |
| EWY | 26 | 25 | 37 | 51 | 39 | 11 | 40 | 48 | 28 | 47 | 7→12 | 78→102 |
| ITB | 27 | 26 | 32 | 12 | 18 | 38 | 56 | 17 | 42 | 60 | 17→17 | 75→97 |
| MTUM | 28 | 24 | 11 | 22 | 19 | 22 | 44 | 54 | 44 | ~66 | 11→16 | 41→57 |
| IWN | 29 | 28 | 57 | 25 | 38 | 32 | 57 | 38 | 46 | 71 | 9→12 | 60→67 |
| XRT | 30 | 30 | 50 | 27 | 35 | 42 | 54 | 36 | 49 | 68 | 11→11 | 79→91 |
| XLP | 31 | 31 | 35 | 20 | 24 | 45 | 21 | 16 | 22 | 37 | 10→11 | 30→36 |
| GLD | 32 | 33 | 18 | 48 | 33 | 19 | 25 | 47 | 31 | 57 | 7→11 | 29→41 |
| KIE | 33 | 32 | 4 | 4 | 9 | 37 | 2 | 2 | 6 | 14 | 16→17 | 46→56 |
| XLE | 34 | 34 | 53 | 56 | 50 | 33 | 52 | 56 | 51 | 77 | 12→15 | 79→94 |
| DIS | 35 | 38 | 60 | 58 | 56 | 52 | 60 | 60 | 59 | 90 | 11→11 | 71→87 |
| XLF | 36 | 36 | 13 | 42 | 28 | 23 | 7 | 31 | 15 | 25 | 14→19 | 56→63 |
| EWJ | 37 | 57 | 56 | 52 | 59 | 41 | 29 | 39 | 37 | 62 | 4→11 | 37→46 |
| VOOG | 38 | 37 | 36 | 36 | 36 | 44 | 35 | 20 | 32 | 50 | 14→18 | 43→54 |
| EWZ | 39 | 35 | 41 | 31 | 34 | 47 | 46 | 33 | 45 | 67 | 10→10 | 117→133 |
| SPLV | 40 | 39 | 48 | 45 | 45 | 40 | 47 | 27 | 41 | 64 | 9→12 | 29→33 |
| VPU | 41 | 40 | 39 | 16 | 27 | 48 | 36 | 14 | 29 | 46 | 12→15 | 40→49 |
| DBC | 42 | 42 | 22 | 49 | 42 | 54 | 34 | 51 | 54 | 80 | 14→16 | 52→61 |
| XLU | 43 | 43 | 51 | 41 | 48 | 53 | 51 | 44 | 53 | 79 | 13→16 | 41→50 |
| QUAL | 44 | 41 | 10 | 47 | 32 | 46 | 14 | 45 | 38 | ~58 | 12→15 | 37→43 |
| INDA | 45 | 45 | 59 | 61 | 58 | 55 | 59 | 59 | 60 | 91 | 11→11 | 51→60 |
| XOP | 46 | 44 | 44 | 43 | 46 | 49 | 43 | 43 | 48 | 70 | 10→13 | 123→143 |
| EFA | 47 | 47 | 54 | 28 | 47 | 21 | 41 | 21 | 24 | 44 | 6→10 | 40→45 |
| IJH | 48 | 46 | 29 | 26 | 37 | 50 | 27 | 29 | 39 | 61 | 15→17 | 52→58 |
| USMV | 49 | 48 | 25 | 34 | 40 | 35 | 16 | 26 | 25 | 39 | 7→10 | 26→29 |
| IAU | 50 | 50 | 20 | 46 | 44 | 16 | 24 | 49 | 30 | 56 | 7→10 | 29→40 |
| EEM | 51 | 51 | 26 | 50 | 49 | 9 | 23 | 53 | 23 | 43 | 6→10 | 63→75 |
| TLT | 52 | 49 | 52 | 55 | 55 | 57 | 55 | 57 | 58 | 88 | 5→5 | 35→41 |
| VIG | 53 | 52 | 30 | 30 | 41 | 20 | 9 | 12 | 10 | 19 | 10→15 | 29→35 |
| VGK | 54 | 53 | 45 | 53 | 53 | 36 | 37 | 55 | 47 | 69 | 6→11 | 47→53 |
| IEMG | 55 | 54 | 15 | 44 | 43 | 17 | 17 | 41 | 21 | 36 | 6→10 | 59→71 |
| EDV | 56 | 55 | 23 | 57 | 54 | 58 | 30 | 58 | 57 | 87 | 4→4 | 53→62 |
| XLI | 57 | 56 | 43 | 59 | 57 | 51 | 32 | 52 | 50 | 78 | 10→13 | 44→51 |
| FXI | 58 | 58 | 34 | 35 | 52 | 60 | 20 | 37 | 52 | 81 | 6→6 | 86→103 |
| IWD | 59 | 59 | 21 | 38 | 51 | 59 | 33 | 42 | 55 | 83 | 8→10 | 35→39 |
| RSP | 60 | 60 | 58 | 54 | 60 | 56 | 49 | 46 | 56 | 84 | 11→15 | 39→45 |
| LQD | 61 | 61 | 64 | 60 | 61 | 61 | 64 | 61 | 62 | 97 | 3→3 | 13→14 |
| TIP | 62 | 62 | 61 | 64 | 64 | 62 | 62 | 64 | 64 | 99 | 2→2 | 5→5 |
| AGG | 63 | 63 | 65 | 65 | 65 | 63 | 65 | 65 | 65 | 100 | 2→2 | 5→5 |
| HYG | 64 | 64 | 62 | 62 | 62 | 64 | 61 | 62 | 61 | 96 | 2→2 | 10→11 |
| IEF | 65 | 65 | 66 | 66 | 66 | 65 | 66 | 66 | 66 | 101 | 2→2 | 11→12 |
| EMB | 66 | 66 | 63 | 63 | 63 | 66 | 63 | 63 | 63 | 98 | 1→1 | 16→18 |
| SHY | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 67 | 102 | 0→0 | 0→0 |

- **B0 = SD01 exactly** (R-H and HYS ranks 67/67). **Crossing correction (B0→B1):** median |Δ| 1 place (R-H), 0 (HYS);
  the largest effects are on names that started below a threshold (IBB 2→16, EWJ 37→57, XBI 17→29 under R-H on D24).
- **Detector change (B1→B2):** median |Δ| R-H vs APR 6 places on the same data; IYT, SD01's #1, is #23 under APR and #16
  consolidated on D24 — its R-H lead rests on few, sparse full cycles (14 events at 5 %).
- **Period (B2/B1→B3):** extending to 2026-12-08 moves R-H ranks by a median 7 places (HYS 3, APR 3); IYT falls to #20
  consolidated among the 67, IGV 9, XME 8, while DE (#1) and GDX (#5) hold. Raw counts grow (e.g. APR 5 % events of GDX
  114 → 141).
- **Universe (B3→B4):** percentiles over 102 MAIN names; new competitors (CIBR, EWT, NVDA, SOXX, AMD, EWA, EZA, PICK…)
  push the 67 down without any change in their own counts (e.g. VGT 11 → 17, IGV 9 → 20, IYT 20 → 34, DIS 59 → 90).

## 7. Overlap and complementarity (descriptive)

Pullbacks are synchronized. Median mean lift at ±1 session vs independence: R-H 7.0, HYS 3.4, APR 3.4. A "broad" trigger
(≥ 54 of 108 names within ±5 sessions) covers a median 5 % (R-H), 13 % (HYS) and **47 % (APR)** of a name's 5 % triggers:
APR's extra events cluster in market-wide corrections (41 broad periods incl. 2018-01/02, 2018-10/12, 2020-02/05). Low
overlap is not profitability (A03 ρ ≈ −0.08); no pooled figure is computed; no funded pool exists. Tier names:

| Symbol | Mean lift ±1 R-H | HYS | APR | Broad-crash share R-H | HYS | APR | Share of own APR 5 % triggers inside others' R1 trades |
|---|---|---|---|---|---|---|---|
| DE | 4.8 | 2.9 | 2.9 | 5 % | 13 % | 38 % | 41 % |
| EWT | 7.0 | 3.3 | 3.7 | 5 % | 13 % | 47 % | 42 % |
| SMH | 5.2 | 3.5 | 3.0 | 3 % | 13 % | 45 % | 40 % |
| GDX | 3.7 | 1.9 | 2.0 | 0 % | 8 % | 26 % | 33 % |
| NVDA | 3.8 | 2.4 | 2.1 | 2 % | 7 % | 36 % | 37 % |
| SOXX | 5.7 | 3.5 | 3.1 | 3 % | 16 % | 41 % | 39 % |
| IBB | 5.5 | 3.1 | 3.2 | 8 % | 8 % | 41 % | 35 % |
| AMD | 1.9 | 1.6 | 1.8 | 0 % | 8 % | 28 % | 33 % |
| EWA | 7.3 | 4.5 | 4.4 | 8 % | 21 % | 58 % | 44 % |
| XLB | 8.0 | 4.3 | 4.4 | 8 % | 16 % | 63 % | 45 % |
| QQQ | 9.1 | 5.2 | 4.7 | 5 % | 21 % | 65 % | 47 % |
| XME | 3.7 | 2.6 | 2.7 | 5 % | 8 % | 39 % | 36 % |
| VGT | 7.9 | 5.6 | 4.2 | 4 % | 27 % | 54 % | 42 % |
| EWU | 10.2 | 3.9 | 5.0 | 12 % | 14 % | 62 % | 46 % |
| VIG | 8.4 | 5.9 | 6.0 | 7 % | 38 % | 83 % | 57 % |
| IGV | 7.3 | 4.1 | 3.6 | 4 % | 21 % | 47 % | 39 % |
| XLK | 6.9 | 5.4 | 4.3 | 4 % | 26 % | 56 % | 43 % |
| SLV | 2.2 | 2.1 | 2.0 | 0 % | 11 % | 28 % | 33 % |
| XLV | 7.6 | 5.4 | 5.1 | 6 % | 27 % | 67 % | 47 % |
| GOOGL | 5.3 | 2.7 | 3.0 | 4 % | 10 % | 39 % | 41 % |
| DIS | 3.6 | 3.3 | 3.5 | 0 % | 15 % | 44 % | 39 % |
| ITB | 6.9 | 3.1 | 2.5 | 6 % | 15 % | 33 % | 37 % |
| IYT | 6.3 | 4.7 | 4.3 | 6 % | 22 % | 53 % | 39 % |

## 8. Recovery failures as well as successes

- Shallow pullbacks fail often: R1 hit rates median 45.5 % (R-H), 41.2 % (HYS), 50.0 % (APR); losing proxy trades
  are 37–41 % of stream trades at R1.
- 2022–2023 and the 2026 autumn sell-offs produced the worst cohorts; slow-recovering names (bonds, staples, utilities) rank
  at the bottom (AGG #100, IEF #101, SHY #102) — little frequency and low productivity, not data defects.
- Thematic/high-beta names show the deepest adverse paths (UNG, TSLA, ARKK, AMD, JETS, URA, KWEB, NVDA); high C1 frequency
  does not offset C4 for most of them.

## 9. Planning for SD03/SD04 (no execution; `results/pools/planning.json`)

Counts include one-security configurations (1–5 securities, never more):

| n | Security sets Σ C(n,k), k = 1…5 | one-book / multi-book | by k (1/2/3/4/5) | m = 3 frozen phenotypes: configurations (one-book / multi-book) |
|---|---|---|---|---|
| 12 | 1,585 | 12 / 1,573 | 12/66/220/495/792 | 239,121 (36 / 239,085) |
| 15 | 4,943 | 15 / 4,928 | 15/105/455/1,365/3,003 | 853,569 (45 / 853,524) |
| 20 | 21,699 | 20 / 21,679 | 20/190/1,140/4,845/15,504 | 4,192,467 (60 / 4,192,407) |
| 25 | 68,405 | 25 / 68,380 | 25/300/2,300/12,650/53,130 | 14,000,115 |
| 30 | 174,436 | 30 / 174,406 | 30/435/4,060/27,405/142,506 | 36,962,388 |

Formulas verified by independent enumeration for n ≤ 12 and m ∈ {1, 3} (18 cases, all equal).

| Workload (n = 12 / 15 / 20) | Evaluations | Hours, mid (range) | Basis |
|---|---|---|---|
| SD03 standalone causal fold search (4 cutoffs per name) | A01-scale per name-cutoff | 21.6 (16–43) / 27.0 (20–54) / 36.0 (27–72) | A01: 103.9 M evals in 12.6 GPU-job h for 28 symbol-cutoffs (0.45 h each); ×0.75–×2 for the larger SD03 domain (hold cap, emergency ON/OFF) |
| SD04 nominal centres (m = 3, 1–5 securities) | 0.24 M / 0.85 M / 4.19 M | 0.16 / 0.57 / 2.8 at A03's end-to-end 1.50 M/h (0.06 / 0.23 / 1.1 at A04D's 1,038/s centre-stage rate) | A03 6,012,270 evals ≈ 4 h 01 min; A04D S1 |
| SD04 count-capped progressive (all centres → best 20,000 + 2,000 rescue/control at a 16-draw rung → best 1,000 + 200 with the full A03 instrument on 4 doors) | 3.8 M / 4.4 M / 7.7 M | 2.5 (1.3–5.1) / 3.0 (1.5–5.9) / 5.2 (2.6–10.4) | rung 17 evals; full ≈ 4 × 663 evals per configuration |
| SD04 full A03-density screen (illustration) | 159 M / 566 M / 2.78 B | 106 / 378 / 1,856 | infeasible beyond n ≈ 8 |
| A05 full joint optimization | per finalist pool and cutoff ≈ k × A01 per-name cost | e.g. 10 finalists × 4 cutoffs × 3 books × 0.45 h ≈ 54 h (27–160) | every eligible per-book parameter searchable, seeded and from scratch; no cooldown |

A04D's Phase-14-era job wall (1.54 M evaluations in 9.7 h, fold slices with full detail at 16–25 items/s) shows that
orchestration and detail, not kernel speed, dominate; estimates are ranges, never guarantees. Inside the indicative 24–48
GPU hours (not an authorization): SD03 on 12–15 names (≈ 22–27 h mid) + SD04 count-capped (≈ 3–10 h); A05 needs its own
budget. Rescue/control samples and protected strata (plain-D1, every cardinality k = 1…5 incl. one-security references)
keep early filters from erasing joint winners; chronological improvement is required before expensive escalation; the
strongest candidate per cardinality is kept as a reference, not forced forward; comparisons against N/original and
N/emergency use equivalent economics, dates and risk ($388,031.02 2024 marked net each is an informed reference to be
re-verified).

## 10. Verification and charts

Checks, seals, hashes, budget and disclosures: `VERIFY.md`. Data boundary: `DATA_BOUNDARY_AUDIT.md`. Charts
(supplementary; authorized by brief §7): `charts/INDEX.md`.
