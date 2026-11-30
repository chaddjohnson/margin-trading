# QQQ data audit (Priority 1A)

**Verdict: the QQQ development data (2016-01-04 → 2024-12-31) are adequate for multi-hour minute research.** Every NYSE
session is present (2,264 of 2,264), 99.987 % of scheduled regular minutes have a bar, there is no OHLC inconsistency,
duplicate or out-of-order row, no split or other price-basis event, and the closing print is present on every session. The
**future validation window is 2025-01-02 → 2026-10-30** (research date range R1), verified complete **from timestamps only**
(459 of 459 sessions, 0 missing regular minutes). Remaining issues are small and disclosed below (one 46-minute feed gap in
2016, four March 2020 halts, the price-only treatment of 37 distributions). Machine-readable records:
`results/data/data-audit.json`, `data/DOOR_PINS.json`, `data/corporate-actions/`, `results/data/dividends.json`,
`results/data/exdate-check.json`, `data/QQQ/dataset-report.json` (local, git-ignored).

## 1. Source, acquisition and canonical file

| Item | Value |
|---|---|
| Vendor / feed | Alpaca Market Data v2 `/v2/stocks/QQQ/bars`, **SIP** (consolidated; never IEX), 1Min, `adjustment=raw` — the repository's canonical source and convention |
| Workflow | `( set -a; . ./.env; set +a; OUTPUT_DIR=data scripts/download.sh QQQ 2016-01-04 2026-10-30 )`, then `npm run datasets -- import QQQ --dry-run`, `import QQQ --keep-source`, `verify QQQ` (VERIFIED); the staging file was removed after its sha256 matched |
| Attempt 1 (failed, preserved) | 2026-11-30T09:06:45Z → 09:09:17Z: `curl: (56) Recv failure: Connection reset by peer` on page 75; the partial file (740,000 rows, sha256 `b99e4b6d…`) equals the first 42,013,576 bytes of attempt 2 — the source is deterministic. Logs `cache/logs/download-attempt1.*` (git-ignored) |
| Attempt 2 | 2026-11-30T09:09:36Z → 09:13:51Z, **211 requests**, 2,101,836 bars, exit 0 |
| Credentials / cost | the existing `.env` keys, loaded only into the download subshell, never printed or logged (log scanned); the account's existing historical SIP entitlement — no new service, purchase or provider change |
| Canonical file | `data/QQQ/data.csv` — **2,101,836 rows, 119,166,356 bytes, sha256 `54824d9cb39d21fe3239ce6dd02704188934ba570ee11875f568010fd63ba630`**, first row 2016-01-04T09:00:00Z, last 2026-10-30T23:59:00Z (a new symbol: nothing was overwritten; single file per symbol) |
| Import scan | 0 malformed, 0 out of order, 0 duplicates, 0 out of range, 0 unaligned seconds, 0 inconsistent prices; 1,043,761 extended-hours rows (kept in the file, never used); note: bars after 1 p.m. on 21 early-close days (after the scheduled close; never used) |
| Partitions (`data/partitions.json`) | training 1,474,741 rows (2016-01-04 → 2023-12-29, sha256 `2b308b7f…` = door D23), holdout 384,359, final 242,736 |
| Formal pin (standard §1.3) | `npm run datasets -- prefix QQQ --through 2026-10-30` = the whole file (bytes 119,166,356, sha256 `54824d9c…`, `nextRowUtc` null) — `STANDARD_ADOPTION.json` `dataPins.QQQ` |
| Later sessions | not requested: the file ends at the R1 validation end; no data after 2026-10-30 exist, so nothing implies they were examined. A later append (`npm run datasets -- append QQQ`) would be manual post-validation material only (standard §1.12–§1.13) |

The bars are timestamped at the start of their UTC minute. No vintage entry was added to `config/market-data/vintages.json`
(a first import, not an append; the shared config is untouched).

## 2. Doors (`data/DOOR_PINS.json`, sha256 `0fc970c464e5bfc50b800d79051cb50968a14f7b0d250c4e020dfe158f480d29`)

Physical byte-prefix copies under `cache/doors/` (git-ignored, 0444), each holding every canonical row whose New York date
is ≤ its last session (cut with the repository's `prefixThroughDate`), verified by size, sha256 and last-row time **before**
every parse; every opening is logged in `results/doors.jsonl`.

| Door | Last session | Rows | Bytes | sha256 | Next canonical row |
|---|---|---:|---:|---|---|
| D19 | 2019-12-31 | 640,633 | 36,392,143 | `9f84acc68cb5…` | 2020-01-02T09:00Z |
| D21 | 2021-12-31 | 1,050,928 | 59,607,715 | `ea59563d6d8e…` | 2022-01-03T09:00Z |
| D23 | 2023-12-29 | 1,474,741 | 83,637,040 | `2b308b7fdcda…` (= the training partition) | 2024-01-02T09:00Z |
| **D24** | **2024-12-31** | **1,685,349** | **95,553,992** | `dc183c211dca29ede4bf238e8b1f16698ffb73f59e4e2365b0064e33fc38d27a` | 2025-01-02T09:00Z |

**Access policy.** Every market-behavior, liquidity, quote and benchmark runner opens D24 or a shorter door — physically
unable to read a 2025–2026 row. There is no FULL door. The only reads after the D24 prefix were the timestamp-only metadata
scan below and the repository's own import/verify scan. Gates E2 (each door recomputed as a canonical prefix) and E3 (D23's
signals and fixed-exit returns equal D24's through 2023-12-29: 7,714,389 returns compared, 0 differing) passed
(`results/engineering/E2-E4.json`). D19/D21/D23 are prepared for later earlier-cutoff work; they authorize nothing now.

## 3. Development coverage and quality (D24; `results/data/data-audit.json`)

| Measure | Value |
|---|---|
| Sessions (NYSE calendar `src/lib/calendar.ts`) | 2,264 of 2,264; 0 missing, 0 extra |
| Early closes (data / calendar) | 18 / 18, identical |
| Scheduled regular minutes | 879,720 |
| Present minutes | 879,605 (**115 missing, 0.013 %**: 59 in 2016, 56 in 2020; every other year 0) |
| Sessions missing > 5 minutes | 6 (below) |
| First / last regular minute missing | 0 / 0 sessions |
| Closing print (open of the 16:00 / 13:00 bar) | present on 2,264 sessions; vs the last regular bar's close: p1 −0.021 %, median 0, p99 +0.019 %, max \|0.068 %\| |
| OHLC inconsistent / non-positive / zero-volume regular bars | 0 / 0 / 0 |
| Minute close-to-close moves ≥ 1 % | 17 (largest +2.19 % 2020-03-03 10:00, the Fed's emergency cut; others on 2020-03, 2022 FOMC/CPI days, 2018-12-19 14:00) — real market events, not data errors |
| Overnight gaps | p1 −2.50 %, p99 +2.24 %; 22 beyond ±3 %; largest −10.2 % (2020-03-16), −7.1 % (2020-03-09), −6.8 % (2020-03-12), −5.7 % (2020-03-18), +5.5 % (2020-03-13, 2020-03-24), −5.4 % (2024-08-05), +4.8 % (2022-11-10) |
| Split-sized overnight moves (ratio outside [0.6, 1.6]) | **0** |

**The six gaps ≥ 5 minutes — kept as they are, never filled:**

| Session | Minutes (ET) | Length | IWM bars in the same minutes | Classification |
|---|---|---:|---:|---|
| 2016-02-02 | 11:18–11:26 | 9 | 1 of 9 | gap in both feeds (also in VGT's file per earlier studies): source/feed gap |
| 2016-02-22 | 10:26–11:11 | 46 | **46 of 46** | QQQ-specific: IWM (NYSE Arca) traded, and the MSFT and TSLA audits found the same gap in those Nasdaq-listed files → most likely a gap of the source's Nasdaq-tape data, not a QQQ halt |
| 2020-03-09 | 09:35–09:48 | 14 | 0 | market-wide Level-1 circuit-breaker halt: legitimate no-trade minutes |
| 2020-03-12 | 09:36–09:49 | 14 | 0 | same |
| 2020-03-16 | 09:31–09:44 | 14 | 0 | same |
| 2020-03-18 | 12:57–13:10 | 14 | 0 | same |

Treatment: a minute without a bar has no price (no interpolation, no manufactured fill). The engine's entry/exit rule
takes the first present bar within 5 trading minutes, else censors (PROTOCOL.md §5); the delays are recorded. The 2016-02-22
gap can delay or censor a handful of observations; its effect on any aggregate is negligible (one session of 2,243).

**Liquidity coverage** (`results/execution/clean/liquidity-coverage.csv`): QQQ trades in essentially every regular minute
of every year — unlike VGT, whose median coverage in the earlier studies was 83.6 % of scheduled minutes.

## 4. Regular session, clock and closing print

- The canonical grouping (`src/lib/session.ts groupMarketSessions`): bars of 09:30–15:59 New York (12:59 on early closes);
  the **open of the scheduled close minute's bar** is the closing-print proxy; extended-hours rows never enter any
  measurement, signal, mark or execution. Extended hours are not an execution venue in this study.
- **Trading clock:** scheduled regular-session minutes (390, or 210 on an early close); overnight = 0 trading minutes; actual
  elapsed wall time is reported beside every horizon (e.g. a 120-minute cross-session observation takes a median 1,170 wall
  minutes, `results/market/clean/summary.csv` `medianElapsedMin`).
- **Timezones / DST:** New York offsets come from the IANA zone per UTC hour (`newYorkOffset`); every session has exactly 390
  (210) scheduled minutes and every bar maps to an integer minute index (asserted by `buildPanel`).

## 5. Corporate actions and the price basis

| Check | Result |
|---|---|
| Central split ledger `config/market-events/splits.json` (sha256 `e5bde427…`, pinned by the doors) | **0 QQQ events**; a QQQ event appearing there fails every door closed |
| Alpaca corporate actions, price-basis types (forward/reverse/unit split, stock dividend, mergers, spin-off, name change), 2016-01-01 → 2026-10-30 | **none** (`data/corporate-actions/price-basis.jsonl`, sha256 `63bf306e…`) |
| Split-sized raw overnight moves in development | 0 |
| Cash distributions, development only (2016–2024; no 2025–2026 amount was requested) | 38 provider records → **37 distinct** (36 quarterly + one special of $0.21584 ex 2023-12-27; one duplicate record of 2022-09-19 with two payable dates removed) (`dividends-development.jsonl`, sha256 `3a5408d0…`) |
| Distribution ÷ prior close | min 0.053 %, **median 0.18 %**, max 0.30 %; sum 6.88 % over nine years (`results/data/dividends.json`) |

**Treatment (price-only convention, unchanged repository practice):** raw prices are never dividend-adjusted, and no
distribution is converted into a price adjustment. Same-session observations never span an ex-date night. An overnight or
cross-session observation that spans an ex-date night carries the ex-date opening drop (≈ 0.18 %) without the distribution
a holder would be owed; averaged over all 2,263 development nights this understates overnight returns by **≈ 0.30 bps per
night** (`results/data/exdate-check.json`) — negligible against the friction scenarios. Ex-date drops are not mistaken for
tradable dips in any material way: at most 8 cross-session dip entries per type (0.2–1.5 % of a type's events) fall in the
first 30 minutes of an ex-date session.

## 6. Validation-period metadata (timestamps only)

| Measure | 2025 | 2026 (to 10-30) |
|---|---:|---:|
| Sessions (calendar) | 250 / 250 | 209 / 209 |
| Scheduled regular minutes | 96,960 | 81,510 |
| Missing regular minutes | 0 | 0 |
| Sessions with the close-minute bar | 250 | 209 |
| Sessions after 2026-10-30 | — | 0 |

Rows after the D24 prefix: 416,487 (237,558 outside regular minutes). **Latest complete session: 2026-10-30** = the R1
validation end = the study's common complete endpoint. Only the timestamp field of these rows was parsed; no price,
volume or return of 2025–2026 was printed, computed or analyzed. **Prior exposure:** QQQ's 2024–2026 daily history was
examined by `research/multi-asset-optimizer/` (a one-time holdout to 2026-09-08) and is public market history — the window
is "previously examined history, not an untouched holdout" (standard §1.6).

## 7. Remaining issues

1. One QQQ-specific 46-minute feed gap (2016-02-22) and a 9-minute gap (2016-02-02): disclosed, not repaired.
2. The closing print is a proxy (the open of the close-minute bar); on volatile closes the official auction print can lie
   elsewhere in that minute (the MSFT audit found a 1.4 % difference on 2020-03-18). It is the frozen repository convention.
3. Price-only returns (§5): an ≈ 0.3 bps/night downward bias of overnight observations.
4. Bars, not ticks: intrabar order is unknown (handled by the ambiguous-bar rule); the quote/trade sample of
   EXECUTION_FEASIBILITY.md covers 553 development windows only.
