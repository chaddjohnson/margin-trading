# MSD1-SD01 — data-boundary audit (development 2016-01-04 → 2024-12-31; reserved window 2025-01-01 → 2026-10-23 sealed)

## 1. Data openings (`results/data/doors.jsonl`, one line per opening)

| Check | Expected | Actual |
|---|---|---|
| Openings | only the 67 door files of `inputs/DOORS.json` | **73** (pilot 3: AGG, DBC, DE; full 67; extraction-determinism rerun 3: AGG, GDX, TSLA), every file and sha256 equal to the manifest |
| Door files by location | physically bounded D24 files | `data/vintages/study9-train-2024/` 65, `research/multi-security-d1-pool/cache/doors/` 4 (DE, DIS, ITB; + the DE pilot), `research/tsla-d1-growth/cache/doors/TSLA-D24.csv` 2, `research/msft-d1-growth/cache/doors/MSFT-D24.csv` 1, `research/qqq-multi-hour-feasibility/cache/doors/QQQ-D24.csv` 1 |
| Before parsing | size = pin, sha256 = pin, last byte newline, lineage = canonical prefix | all 73 (fail-closed reader `tools/multi-security-d1-pool/sd01/extract.ts`; tests `tests/doors.test.ts` 7/7) |
| Lineage | `sha256Prefix(data/<SYM>/data.csv, bytes)` = pin: reads exactly the pinned bytes of the canonical file | 73/73 equal |
| Latest session per source | 2024-12-31 | 2024-12-31 for all 67 (2,264 sessions each); latest row read `2025-01-01T00:59:00Z` = 2024-12-31 19:59 New York (TSLA; the last extended-hours minute of the development window inside its D24 pin) |
| FULL / validation doors | never | never (`MSFT-FULL.csv`, `TSLA-FULL.csv` not opened; the reader refuses any `FULL` file) |
| `data/<SYM>/data.csv` beyond a pin, `dataset-report.json` | never | never (`verifyBytePin` deliberately not used: it reads the line after a pin) |
| COPX | metadata only | no COPX data file or door file opened; refused by the reader; COPX appears only as an inventory row |
| Blocked / excluded sources | not opened | GDXJ, OIH, XLRE, BTCUSDT, every Stooq file, `data/archive/legacy-research-inputs/`, `data/trailing-buy-entry/`, `data/vintages/pre-study9-2026-11-02/`: not opened |
| Study preflight | reads only the dataPins files | `dataPins` are the 67 physical door files (DP2): `verifyBytePin` hashes them whole and reaches EOF; run 3 times (one FAIL on manifest content, then PASS twice) |
| Tests and fixtures | synthetic only | synthetic files in temporary directories; no market data |
| Unexpected access | logged in `results/data-access-disclosures.jsonl` and stop | none (the file was never created) |

## 2. Metadata viewed (disclosures; no price, volume or row was parsed from the reserved window)

During the metadata-only inventory and pin cross-checks (before the freeze) these existing records were displayed; they
contain facts about the files after 2024-12-31 but no price or volume, and none was used in any computation:

- the canonical files' recorded sizes, sha256 and last-row times (`config/market-data/vintages.json`, A01 `DOOR_PINS.json`,
  the MSFT/QQQ/TSLA `DOOR_PINS.json`, growth-etf-screening `DOORS.json`; last rows 2026-10-30 / 2026-12-02); COPX's vintage
  and D19–D24 pins were among them (metadata only);
- `data/vintages/study9-train-2024/projection.json` (each projection's last row and the next canonical **date**,
  2025-01-02, recorded by Study 9) and the QQQ pin's `nextRowUtc` (2025-01-02T09:00Z): calendar facts, not prices;
- `research/tsla-d1-growth/TSLA_DATA_AUDIT.json`, which includes a pre-existing completeness statistic of the validation
  window (missing-minute share 0) and FULL/holdout partition hashes: viewed, not used;
- growth-etf-screening `UNIVERSE_MANIFEST.json` rows of GDXJ, OIH, XLRE (file sha256, history through 2026-10-30, earlier
  studies' development statistics): used only for the blocked rows' names and structure;
- the Stooq manifest (requested end 2026-10-15, archive end 2026-09-08, adjustment note);
- documentation stating that the split ledger holds post-2024 splits (Study 9 audit: XLB/XLE/XLK/XLU/XLY 2025-12-05;
  VGT, VOOG, IWF 2026). SD01 code filters every ledger to effective dates ≤ 2024-12-31 before use and never prints later
  entries; forward adjustment uses only splits on or before each session.

## 3. Conclusion

No row, price, volume or timestamp after the 2024-12-31 New York session was read or parsed by SD01; every data opening
was a verified, physically bounded D24 door; the reserved 2025-01-01 → 2026-10-23 window remains sealed; COPX was not
opened. The metadata above is disclosed for completeness.
