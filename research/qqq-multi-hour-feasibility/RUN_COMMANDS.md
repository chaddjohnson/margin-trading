# Run commands — exact reproduction (repository root `/home/chad/projects/margin-trading`)

Every Node process: `node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning …` with an
explicit non-official `GPU_POLICY_PURPOSE`. Long or data-reading runs go through
`tools/qqq-multi-hour-feasibility/launch.sh <unit> <absolute log> [--wait] -- <command…>`, which (re)applies the aggregate
slice limits (`qqqmh.slice`: MemoryHigh=44G, MemoryMax=48G, MemorySwapMax=0) and starts a transient systemd user service
in it. `N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node` (systemd needs the absolute path);
`L=$PWD/research/qqq-multi-hour-feasibility/cache/logs`. Logs, doors, quotes, the event ledger and benchmark files are
git-ignored under `research/qqq-multi-hour-feasibility/cache/`; the FSW binary under `build/`.

## Stage table (as executed, 2026-11-30 UTC)

| # | Stage | Command | Time / result | Outputs | Resume / rerun |
|---|---|---|---|---|---|
| 1 | Acquire QQQ | `( set -a; . ./.env; set +a; OUTPUT_DIR=data scripts/download.sh QQQ 2016-01-04 2026-10-30 )` | attempt 1 failed (page 75, connection reset; preserved); attempt 2 09:09:36Z → 09:13:51Z, 211 requests | `data/QQQ.csv` (staging, removed after import) | the script does not resume: remove a partial staging file and rerun |
| 2 | Import / verify | `npm run datasets -- import QQQ --dry-run`; `npm run datasets -- import QQQ --keep-source`; `npm run datasets -- verify QQQ` | VERIFIED | `data/QQQ/data.csv` (sha256 `54824d9c…`), `data/QQQ/dataset-report.json` | import refuses an existing file without `--replace`; **never replace** (the pins depend on these bytes) |
| 3 | Doors | `GPU_POLICY_PURPOSE=diagnostic node … tools/qqq-multi-hour-feasibility/doors.ts --cut` then `--verify` | 4 doors | `cache/doors/QQQ-D{19,21,23,24}.csv` (0444), `data/DOOR_PINS.json` | `--cut` refuses when the pins exist; `--verify` recomputes (a missing copy can be recut and must match) |
| 4 | Data audit | `GPU_POLICY_PURPOSE=diagnostic node … tools/qqq-multi-hour-feasibility/data-audit.ts` | 5 s | `results/data/data-audit.json` | deterministic (except `writtenAt`); sealed |
| 5 | Corporate actions | `tools/qqq-multi-hour-feasibility/corporate-actions.sh research/qqq-multi-hour-feasibility/data/corporate-actions`; `GPU_POLICY_PURPOSE=diagnostic node … tools/qqq-multi-hour-feasibility/dividends.ts` | — | `data/corporate-actions/*.jsonl`, `results/data/dividends.json` | provider data can change: sealed copies are the record |
| 6 | Quote-access probe | `tools/qqq-multi-hour-feasibility/alpaca-probe.sh research/qqq-multi-hour-feasibility/results/execution/quote-access-probe.json` | HTTP 200 | probe JSON | sealed |
| 7 | GPU acceptance (start) | `tools/gpu-backend/verify-acceptance.sh --binary research/gpu-phase9/build/gb9 --device --expect-record-sha256 9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4` | VERIFIED | `results/gpu/verify-acceptance-start.txt` | read-only |
| 8 | Synthetic pilot | `GPU_POLICY_PURPOSE=benchmark tools/qqq-multi-hour-feasibility/launch.sh qqqmh-pilot $L/synthetic-pilot.log --wait -- $N --no-maglev --max-old-space-size=16384 --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/synthetic-pilot.ts` | 48 s | `results/engineering/synthetic-pilot.json` | no market data |
| 9 | E1 tests | `GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/qqq-multi-hour-feasibility/tests/*.test.ts` | 25/25 (18 before the freeze) | `results/engineering/E1-tests-*.txt` | — |
| 10 | Preflight + freeze | `npm run research-preflight -- --study research/qqq-multi-hour-feasibility`; `GPU_POLICY_PURPOSE=diagnostic node … tools/qqq-multi-hour-feasibility/freeze.ts`; seal; commit | 2026-11-30T09:35:38Z, commit `4f903add` | `results/protocol-freeze.json` (`74ab7acf…`) | write-once; a change is an amendment |
| 11 | E2–E4 | `GPU_POLICY_PURPOSE=diagnostic tools/qqq-multi-hour-feasibility/launch.sh qqqmh-eng $L/engineering.log --wait -- $N --no-maglev --max-old-space-size=8192 --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/engineering.ts` | PASS | `results/engineering/E2-E4.json` | deterministic |
| 12 | Liquidity + market stages | `GPU_POLICY_PURPOSE=diagnostic tools/qqq-multi-hour-feasibility/launch.sh qqqmh-analysis $L/analysis-run1.log --wait -- $N --no-maglev --max-old-space-size=16384 --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/run-analysis.ts liquidity market` | 44.4 s, 1.15 GiB | `results/execution/liquidity-*.csv`, `results/market/*.csv`, `*.stage.json`, `cache/market/event-ledger.csv.gz` | **sealed — do not rerun**; the runner skips stages whose records match the freeze; an interrupted stage replays from its start (byte-identical, step 18) |
| 13 | A1 re-encoding | `python3 -I tools/qqq-multi-hour-feasibility/repair-csv.py` | lossless | `results/market/clean/`, `results/execution/clean/` | deterministic; sealed |
| 14 | Quote/trade sample | `GPU_POLICY_PURPOSE=diagnostic tools/qqq-multi-hour-feasibility/launch.sh qqqmh-quotes $L/quote-sample.log -- $N --no-maglev --env-file=.env --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/quote-sample.ts` (`--plan` prints the predeclared sample) | 553 windows, 1,617 requests | `cache/quotes/<date>/<window>.{quotes,trades}.jsonl.gz` + `.done.json`, `results/execution/quote-sample-manifest.json` | resumes per window (done markers) |
| 15 | Quote analysis | `GPU_POLICY_PURPOSE=diagnostic tools/qqq-multi-hour-feasibility/launch.sh qqqmh-quote-analysis $L/quote-analysis.log --wait -- $N --no-maglev --max-old-space-size=8192 --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/quote-analysis.ts` | 11 s | `results/execution/quote-sample-{windows,summary}.csv` | deterministic from the cached quotes |
| 16 | FSW build | `tools/qqq-multi-hour-feasibility/build-fsw.sh` | sha256 `901fa632…` (reproducible) | `research/qqq-multi-hour-feasibility/build/fsw` | rebuild any time |
| 17 | FSW parity / throughput / recovery | `GPU_POLICY_PURPOSE=parity-test tools/qqq-multi-hour-feasibility/launch.sh qqqmh-fsw-fix $L/fsw-fixtures.log --wait -- $N --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/fsw-bench.ts fixtures`; the same with `parity` (purpose parity-test), `throughput`, `gpu-util`, `recovery` (purpose benchmark); `fsw-reverify.ts` (parity-test) | PASS; see GPU_READINESS.md | `results/gpu/fsw-*.json` | each mode rewrites its own record (sealed records refuse overwrite: write elsewhere to repeat) |
| 18 | Interruption test | `tools/qqq-multi-hour-feasibility/interruption-test.sh` | PASS (SIGKILL at 26 s; replay identical) | `results/engineering/interruption-test.json` | scratch dir `cache/interruption/` |
| 19 | A2 checks | `… launch.sh qqqmh-capacity … tools/qqq-multi-hour-feasibility/capacity-vgt-style.ts`; `python3 -I tools/qqq-multi-hour-feasibility/exdate-check.py` | — | `results/execution/capacity-vgt-style.json`, `results/data/exdate-check.json` | deterministic |
| 20 | Tables | `python3 -I tools/qqq-multi-hour-feasibility/tables.py` | — | `results/report/market-tables.md` (appended to MARKET_BEHAVIOR.md) | deterministic |
| 21 | Final verification | `npm run research-preflight -- --study research/qqq-multi-hour-feasibility`; `node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/seal.ts --verify`; `tools/gpu-backend/verify-acceptance.sh --binary research/gpu-phase9/build/gb9 --device --expect-record-sha256 9ebb33ce…`; `npm test` | see RESEARCH_RECOVERY.md | `results/final/*` | read-only |

## Checking the record without rerunning anything

```bash
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/seal.ts --verify
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/doors.ts --verify
npm run research-preflight -- --study research/qqq-multi-hour-feasibility
```

A fresh checkout lacks the git-ignored data, doors, caches and binary: re-download is deterministic for development rows
(attempt 1 vs 2), then `doors.ts --verify` must reproduce `data/DOOR_PINS.json` exactly before any stage is trusted.
