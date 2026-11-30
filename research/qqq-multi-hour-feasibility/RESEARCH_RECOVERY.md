# RESEARCH_RECOVERY — QQQ multi-hour trading research, Priorities 1 and 2 (data/infrastructure + descriptive feasibility)

## Top screen

- **Updated:** 2026-11-30T10:11Z (clock, UTC). **Status: COMPLETE** — Priorities 1 and 2 done; **stopped at the end of Priority 2
  for user review** (brief §9 item 6). No strategy was searched, tuned, selected, validated or deployed; no 2025–2026 market
  outcome was analyzed; nothing was merged into `main`.
- **Outcome:** momentum — *insufficient evidence for the tested horizon and observations*; dip recovery — *insufficient
  evidence* (pre-registered dip families), with a *tentative / data-dependent* rapid-decline reversal; QQQ data adequate;
  capacity concern materially reduced; GPU acceleration demonstrated (≈ 12×, bit-identical parity) but no official
  multi-hour evaluator exists yet (REPORT.md).
- **Authority:** `PROTOCOL.md` sha256 `7ee2df7798014eb3a9ee02f60bf533795b9724487d6e545b17e03e0e4224986f` (frozen
  2026-11-30T09:35:38Z, freeze record `results/protocol-freeze.json` `74ab7acf…`, commit `4f903add`); `AMENDMENTS.md`
  head `7db7c8c1…` (O1, A1, A2); standard 5.0.0 `68487de7…` (pinned; preflight PASS); engine digest `b71cf9fa…`
  (unchanged since the freeze).
- **Running processes:** none (all `qqqmh-*` units finished; check `systemctl --user list-units 'qqqmh-*'`).
- **Next step (user decision):** review REPORT.md §"Decision checkpoint" and §"Proposed Priority 3 scope". Priority 3,
  any search, any GPU acceptance study, any validation opening and any merge need a new user instruction.
- **Do not rerun:** the market and liquidity stages, the quote sample, the FSW parity/throughput/recovery runs (sealed);
  never replace `data/QQQ/data.csv` (doors and pins depend on its bytes).

## Environment

- Repository `/home/chad/projects/margin-trading` (main checkout, no extra worktree), branch
  `research/qqq-multi-hour-feasibility` from `main` `ef0014bcb7308435e6e3a730dff18c290e193def`; commits `4f903add` (freeze),
  `de4fac62` (stages), `03284c64` (GPU readiness, quotes), then the reports/final commit (see "Delivery").
- Working tree: only this study's paths are staged/committed. The previous branch's (`research/msft-d1-growth`, complete,
  pushed) git-ignored leftovers `research/msft-d1-growth/cache/` (38 GB) and `results/jobs/*` logs appear untracked here
  because that study's `.gitignore` is not on `main` — never stage them.
- Host: Apollo, AMD Ryzen 7 9800X3D (8 cores / 16 threads), ≈ 59 GiB RAM, RTX 5090 `GPU-ae5f222c…` (driver 595.91.07), CUDA
  13.2 user-space toolkit, Node v24.21.0 (`--no-maglev` everywhere). No other research job ran; Strategy Lab's permanent
  service untouched.
- Containment: `qqqmh.slice` with MemoryHigh=44G, MemoryMax=48G, MemorySwapMax=0 applied at runtime
  (`tools/qqq-multi-hour-feasibility/launch.sh`; O1 discloses that the first three units had the limits on the unit only).
  Observed unit peaks: analysis 1.15 GiB, FSW parity 1.2 GiB, npm test 7.9 GiB; GPU device use ≤ 70 MB per process.
- Credentials: Alpaca keys from the git-ignored `.env`, loaded only into download/quote subprocesses; never printed.

## Data and doors (no data in git)

- `data/QQQ/data.csv` 2,101,836 rows, 119,166,356 bytes, sha256 `54824d9cb39d21fe3239ce6dd02704188934ba570ee11875f568010fd63ba630`
  (2016-01-04T09:00Z → 2026-10-30T23:59Z); `data/QQQ/dataset-report.json` `c7285ba0…`.
- Doors (`cache/doors/`, 0444; pins `data/DOOR_PINS.json` `0fc970c4…`): D19 `9f84acc6…`, D21 `ea59563d…`, D23 `2b308b7f…`,
  D24 `dc183c21…` (95,553,992 bytes). Recreate with `doors.ts --cut` only if the pins file is absent; otherwise `--verify`.
- Every door opening is logged in `results/doors.jsonl`.
- **Git-ignored storage and retention** (482 MB `cache/` + 0.8 MB `build/`): `cache/doors/` 263 MB (regenerable from the
  canonical file, verified by the pins), `cache/bench/` 127 MB (FSW datasets/configs/results; regenerable), `cache/quotes/`
  70 MB (the raw SIP quote/trade sample — re-fetchable from the provider but keep it: it is the sample behind
  `quote-sample-*.csv`), `cache/market/event-ledger.csv.gz` 4.7 MB (deterministic replay), `cache/interruption/` 19 MB
  (scratch replay; deletable), `cache/logs/` (download, stage and test logs; no secrets), `cache/prior_evidence_notes.md`
  (the delegated read-only notes), `build/fsw` (reproducible binary). Keep everything at least until the user's Priority 3
  decision; nothing here holds a decision the committed records do not.

## Stage table

| Stage | Status | Record (sha256) |
|---|---|---|
| Acquisition, import, verify | complete | DATA_AUDIT.md §1 |
| Doors, data audit, corporate actions, dividends | complete, sealed | `data/DOOR_PINS.json` `0fc970c4…`; `results/data/data-audit.json` `bd03e4c1…` |
| GPU acceptance verification (start, end) | VERIFIED both | `results/gpu/verify-acceptance-{start,end}.txt` |
| Synthetic pilot; E1 tests (18 pre-freeze, 25 final) | complete | `results/engineering/` |
| Protocol freeze | complete, committed `4f903add` | `results/protocol-freeze.json` `74ab7acf…` |
| E2–E4 | PASS | `results/engineering/E2-E4.json` `26509b27…` |
| Liquidity stage | complete, sealed | `results/execution/liquidity.stage.json` `437c1d51…` |
| Market stage | complete, sealed (44.4 s) | `results/market/market.stage.json` `4005eae5…`; ledger `cache/market/event-ledger.csv.gz` `9e067c7e…` (93,095 rows) |
| A1 clean CSVs | complete, sealed | `results/market/clean/summary.csv` `90178a72…`, `barriers.csv` `68d7d4c1…` |
| Quote/trade sample (553 windows) + analysis | complete, sealed | `results/execution/quote-sample-summary.csv` `e842ee45…` |
| FSW fixtures / real parity / throughput / utilization / recovery / re-verify | PASS (run-1 real-parity ledger-capacity record preserved) | `fsw-parity-real.json` `242e2c2a…`, `fsw-parity-fixtures.json` `5bcdfb14…`, `fsw-throughput.json` `75b7227b…`, `fsw-recovery.json` `844a4e15…` |
| Interruption test | PASS | `results/engineering/interruption-test.json` `1d65f9e1…` |
| A2 checks | complete, sealed | `capacity-vgt-style.json` `7816197b…`, `results/data/exdate-check.json` |
| Reports | complete | REPORT.md, MARKET_BEHAVIOR.md, EXECUTION_FEASIBILITY.md, GPU_READINESS.md, DATA_AUDIT.md, PRIOR_EVIDENCE_AND_INFRA_AUDIT.md |
| Final checks | `npm test` 1,959 tests: 1,955 pass, **0 fail**, 4 skipped (the known data-pinned skips), 4 m 44 s; preflight PASS; seals 56/56 verified; policy test 11/11; acceptance VERIFIED (end) | `results/final/` |

Seals: `results/seals.jsonl` (verify with `tools/qqq-multi-hour-feasibility/seal.ts --verify`). Resume semantics: every
stage is complete; a replay of the market stage is deterministic (interruption test) but must not overwrite the sealed
outputs (write to a scratch directory, as `interruption-run.ts` does).

## Constants

Frozen in `src/qqq-multi-hour-feasibility/spec.ts` (sha256 `d02453e4…`): horizons 15–480 + next open/close, tolerance 5
minutes, clock step 15, warm-up 21 sessions, bins, event settings, barriers ±0.25/0.5/1/2 %, costs 0/2/5/10/20 bps,
financing 11 %/14 %, bootstrap B = 2,000 (seed from `qqq-multi-hour-feasibility|bootstrap|v1` = 3497637343, 466 weeks).
Quote sample seed label `qqq-multi-hour-feasibility|quote-sample|v1`; FSW configuration seed labels
`qqq-multi-hour-feasibility|fsw|parity|v1` and `…|throughput|v1`. Data access: D24 (development) only; 2025–2026 timestamps
only.

## Disclosures

- Download attempt 1 failed (connection reset); preserved and shown to be a byte prefix of attempt 2.
- O1: slice-level cap applied at runtime after the first three units (which had unit-level limits; equivalent containment).
- A1: the frozen CSV writer did not quote labels containing commas; lossless re-encoding, values unaffected.
- A2: two report-only checks added after the stages (capacity with the VGT study's definition; ex-date exposure).
- FSW real parity run 1: ledger buffer of 8,192 overflowed for one configuration (records were identical); rerun with
  16,384: PASS. The first throughput record has 0 nvidia-smi samples (sampler defect, fixed; supplementary record).
- The dispatch guard refuses to run outside `qqqmh.slice` when the enclosing user slice holds > 40 GiB (it measured
  `user-1000.slice` once and refused): fail-closed behaviour; study runs use the slice.
- Prior exposure: QQQ daily 2024–2026 history examined by `research/multi-asset-optimizer/`; validation window is previously
  examined history.

## Delivery

- Reports commit `9301c961` pushed to `origin/research/qqq-multi-hour-feasibility` and verified with `git ls-remote`
  (remote = local `9301c961f28cf84b3254eda4f1df2df48065d13f`; committed 10:08:28Z, pushed 10:08:42Z per the remote-tracking reflog). The full `npm test` ran
  10:06:11Z → 10:10:55Z on the working tree that became `9301c961` during the run (no source file changed; the sealed
  summary's wording "HEAD 9301c961" refers to that tree).
- The final commit (this checkpoint, `results/final/npm-test.txt`, `seals-verify.txt`) is pushed the same way
  (`getent hosts github.com && timeout 120 git push origin research/qqq-multi-hour-feasibility`, outside the sandbox) and
  verified with `git ls-remote origin research/qqq-multi-hour-feasibility`; its hash is reported in the session's final
  message. Nothing was merged into `main`, force-pushed or deployed.
