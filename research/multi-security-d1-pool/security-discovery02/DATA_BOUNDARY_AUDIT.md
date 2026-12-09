# MSD1-SD02 — data-boundary audit

## 1. Authorization (brief §1) and what it does not cover

The owner authorized **SD02 raw-price recovery, discovery and liquidity analysis from 2016 through the latest available
completed trading session** — SD02 used 2016-01-04 → **2026-12-08** (the latest completed NYSE session at the snapshot,
determined 2026-12-09T12:27:54Z = 07:27 ET; the 2026-12-09 session had not started). This is specific to SD02 discovery:
it is **not** an unsealing of prior research and **not** permission to optimize strategy parameters. Recorded as
departure DP2 (standard §1.1, §1.2, §1.12, §1.13) and DP4 (no `dataPins`: the preflight correctly refuses pins past the
validation end; the guard was not weakened).

| Not done | Evidence |
|---|---|
| D1, pool or strategy backtest; phenotype fitting; holdout or validation run | none exists: no engine, lot or pool code is imported by `tools/multi-security-d1-pool/sd02/` (pure raw-price analysis); 0 official GPU evaluations; 0 CPU strategy evaluations |
| Opening sealed strategy outputs of earlier studies | none opened; SD01 used only via its committed derived D24 daily tables and result files (bridge) |
| Changing global validation guards, research date ranges, the preflight, the standard, the split ledger, the acceptance record or earlier protocols | `git diff origin/main HEAD` on those paths is empty (`evidence/final/final-checks.json`) |
| Writing to canonical data | all 70 canonical files still equal their snapshot pins in size and sha256 at the end (final checks); new data only in the git-ignored discovery vintage `cache/data/v20261209/` |
| Another branch/worktree's data | untouched (single checkout; no worktree created) |
| COPX, BTCUSDT | never opened or requested (final checks: 0 log entries) |

## 2. Data openings and requests (`results/data/access.jsonl`, `requests.jsonl`, `acquisition.jsonl`)

| Log | Kind | Count |
|---|---|---|
| access.jsonl | inspection | 1 |
| access.jsonl | open-canonical-prefix | 70 |
| access.jsonl | open-daily | 100 |
| access.jsonl | open-tail | 70 |
| access.jsonl | snapshot-pin | 70 |
| requests.jsonl (Alpaca v2 bars) | timeframe 1Day, adjustment raw, HTTP 200 | 52 |
| requests.jsonl (Alpaca v2 bars) | timeframe 1Day, adjustment split, HTTP 200 | 52 |
| requests.jsonl (Alpaca v2 bars) | timeframe 1Min, adjustment raw, HTTP 200 | 1580 |
| acquisition.jsonl | daily | 76 |
| acquisition.jsonl | exploratory AM3 evidence (post-ranking; not in the frozen manifest) | 4 |
| acquisition.jsonl | minute-check | 8 |
| acquisition.jsonl | overlap | 24 |
| acquisition.jsonl | tail | 70 |

Symbols in the access and request logs (108): AAPL, AGG, AMD, AMLP, AMZN, ARKK, CIBR, DBA, DBC, DE, DIS, EDV, EEM, EFA, EMB, EWA, EWC, EWG, EWH, EWJ, EWT, EWU, EWW, EWY, EWZ, EZA, FDN, FXI, GDX, GDXJ, GLD, GOOGL, HYG, IAI, IAU, IBB, ICLN, IEF, IEMG, IGV, IHI, IJH, IJR, ILF, INDA, ITA, ITB, IWD, IWF, IWM, IWN, IYT, JETS, KBE, KIE, KRE, KWEB, LIT, LQD, META, MSFT, MTUM, NVDA, OIH, PAVE, PICK, QQQ, QUAL, RSP, SCHG, SHY, SIL, SLV, SMH, SOXX, SPLV, SPY, TAN, TIP, TLT, TSLA, UNG, URA, USMV, USO, VGK, VGT, VIG, VOO, VOOG, VPU, VUG, XBI, XHB, XLB, XLC, XLE, XLF, XLI, XLK, XLP, XLRE, XLU, XLV, XLY, XME, XOP, XRT.

- **Canonical minute files (70):** snapshot pins (size + sha256 of the whole file at 2026-12-09T12:28Z) then read as
  exactly the pinned bytes (`extract.ts`, `maxBytes`), lineage verified with `sha256Prefix`. Last rows: 68 files
  2026-10-30, GDX and VGT 2026-12-01 (= `config/market-data/vintages.json` where recorded).
- **Minute tails (70):** `scripts/download.sh` (Alpaca v2 bars, 1Min, SIP, raw) from each file's last New York date
  through 2026-12-08; overlap rows identical to the canonical rows for every symbol; the tails contain no 2026-12-09
  New York date (last row 2026-12-09T03:04Z = 2026-12-08 22:04 ET, an overnight/extended bar that sessions drop).
- **Daily (38 + 12 overlap):** 1Day raw and split; **minute check (8 names, 1,580 windows):** 1Min bars of 09:30–10:29 ET of
  past entry sessions only; **AM3 (exploratory):** QUAL and MTUM 1Day raw/split (4 requests).
- **Pre-freeze plumbing check:** one request, QQQ 1Day 2016-01-04 → 2016-01-08 (development dates), to confirm the
  daily-bar conventions (`evidence/start/plumbing-requests.jsonl`).
- **Manual inspection logged:** derived daily rows 2026-11-18 → 2026-11-27 of NVDA, SMH, EWT, SOXX, QQQ, SPY (review of the
  ≥ 15 % overnight moves; access.jsonl kind `inspection`).
- Credentials: read from the git-ignored `.env` inside the acquisition commands only; never printed, logged or committed
  (owner granted access in the session, 2026-12-09).

## 3. Consequence for the former reserved window (discovery-informed)

The window **2025-01-01 → 2026-10-23** (and every later date) is now **discovery-informed at the security-selection
level**: SD02's universe ranking, candidate tiers and liquidity labels used its prices. It **cannot be claimed as a
pristine, independent validation set** for any finalist whose universe SD02 informed — even if later phenotype fitting
excludes those dates. A later historical replay over it may be labelled **retrospective / discovery-informed** only with
separate authorization. Nothing here claims that the full-history-selected universe was knowable in 2016.

Earlier disclosures stand exactly as made: SD01's `DATA_BOUNDARY_AUDIT.md` §2 (metadata and timestamp facts viewed during
SD01's inventory — file sizes, last-row times, a pre-existing completeness statistic, split-ledger documentation) and A03's
disclosures. No price leakage into SD01 or earlier studies is implied or invented: SD01's results were reproduced byte for
byte from its D24 inputs (bridge gate), and SD02's 2025+ reads happened after SD01 was sealed.

## 4. Recommendations for future validation (owner decision; nothing chosen here)

1. **Prospective holdout / forward test:** pre-register (standard §1.15, scope `prospective`) any SD03/A05 configuration
   before sessions it observes — the first clean sessions are those after the configuration's freeze (at the earliest
   2026-12-09 for anything frozen now).
2. **Nested, historically causal universe selection:** repeat SD02's frozen discovery at earlier cutoffs (e.g. C19, C21,
   C23, C24) using only data before each cutoff, and evaluate later strategy folds only on universes selected that way.
3. Any retrospective replay over 2025-01-01 → 2026-12-08 is labelled "retrospective, discovery-informed", reported apart,
   and never used as qualification evidence. The training/validation split for SD03+ is an owner-approved protocol item.

## 5. Source and adjustment caveats

- Alpaca SIP consolidated tape, raw prices. Minute-local closes are closing-auction prints; daily-only closes match them
  on 14–98 % of sessions (pooled p99 difference 15.4 bps); opens match the first regular minute (p99 14.0 bps).
- Daily-only turnover = OHLC4 × daily volume incl. extended hours (labelled proxy), divided by 1.0787 before thresholds.
- Splits: ledger (minute-local) or the vendor's split-only adjustment (daily-only), applied causally; price-only basis
  (dividends and distributions not credited; ex-date drops remain); XLF 2016-09-19 normalized (SD01 convention).
- Known gaps: QUAL/MTUM 4-for-1 split on 2026-11-05 missing from the ledger (QBLOCK; AM3); GDXJ/OIH local files begin
  2016-05-02; XLRE misses 2016-01-25 and 2016-02-16 and its 2016–19 P10 turnover is near zero (early fund).
- Large genuine moves kept: 2020-03 crash, 2025-10-06 AMD, 2026-10-26 EWZ, 2026-11-20/23 semiconductor sell-off and
  rebound.

## 6. Unexpected access or conflicts

- AM1: SD01's `final_checks.py`, run as a start check, rewrote SD01's `evidence/final/final-checks.json` in the working
  tree; restored from Git before any commit (sha256 = HEAD); no SD01 record changed.
- No other unexpected access; no data-access disclosure beyond this section.
