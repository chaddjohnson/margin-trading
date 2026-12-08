# MSD1-SD01 — verification (every executed check: expected / actual)

Branch `research/multi-security-d1-pool` (start `7046aebf` = origin = the A04D anchor; `main` `1081c4d4`, unchanged).
Evidence: `evidence/start/`, `evidence/runlogs/`, `evidence/final/` (`final-checks.json` from
`tools/multi-security-d1-pool/sd01/final_checks.py`). Times UTC.

## 1. Brief, standard, preflight, freeze

| Check | Expected | Actual |
|---|---|---|
| Brief read in full | whole file incl. its final section | 99 lines, 28,999 bytes, ends "**Stop after SD01 handoff. Do not start SD02, standalone optimization, pooled screening or A05 without a new owner brief.**"; archived `brief/BRIEF.md`, sha256 `0b56bd6c5f4802264264803858a99f62690cdf92c9048db55ba840bf10dfb8ed` |
| Standard | current version read in full | 5.0.0, sha256 `68487de7…` (= registry); `STANDARD_ADOPTION.json` (scope diagnostic; departures DP1 charts, DP2 dataPins = door files, DP3 the program risk policy; adaptations AD1, AD2) |
| Study preflight (SD01 only; never the all-studies preflight) | PASS | run 1 FAIL (protocol lacked the full standard sha256; risk 40,000 without a departure) → fixed before the freeze; run 2 PASS (`evidence/start/study-preflight.txt`); run 3 at the end PASS (`evidence/final/study-preflight.txt`) |
| Git ancestry | `main` an ancestor; no destructive change | `git fetch`: `origin/main` = `1081c4d4` ancestor of HEAD `7046aebf` = origin study branch; no merge needed; no reset or force push |
| A04D anchors | study `7046aebf`, main `1081c4d4`, record `76ff80fd…`, ZIP `d727d537…` | all present and equal (ZIP sha256 recomputed `d727d537ed6e…`; record = pin) |
| Acceptance (data-safe) | VERIFIED without GPU work | `verify-acceptance.sh --expect-record-sha256 76ff80fd…` VERIFIED at the start and the end (pins, digests, 87 evidence files, binary sha256; no `--rebuild`, no `--device`) |
| Seal protection | 0 content differences | exit 0 at start and end: 1,673 protected, 0 restored, 0 content differences, 11 absent, 43 untracked (= A04D's end) |
| Freeze before real data | sealed and committed before any door opening | `results/protocol-freeze.json` sha256 `2388ddeb43592884150a727f20821ae6b9398fa1523f5286d871ac8547533af2` (0444, `results/seals.jsonl`), sealed 2026-12-08T21:40:27Z, committed `7fb78ee0` at 2026-12-08T21:40:40Z; first door opening 2026-12-08T21:40:55Z |
| Frozen files at the end | unchanged | protocol, adoption, inputs, inventory, storage estimate, the 8 frozen code files and the 8 library/ledger files: sha256 equal to the freeze; AMENDMENTS.md append-only (the frozen text minus its "(none yet)" placeholder is a byte prefix of the current file) |

## 2. Data boundary (details: `DATA_BOUNDARY_AUDIT.md`)

| Check | Expected | Actual |
|---|---|---|
| Door openings | manifest doors only, verified before parsing | 73 (3 pilot + 67 + 3 rerun), all equal to `inputs/DOORS.json`, lineage = canonical prefix |
| Latest row / session | ≤ the 2024-12-31 New York session | 2025-01-01T00:59Z = 2024-12-31 19:59 ET (TSLA D24); every derived date (daily tables, events, trades) ≤ 2024-12-31 |
| COPX, FULL, validation, `dataset-report.json`, rows after a pin | never | never; no data-access disclosure file created |

## 3. Tests, types, lint

| Check | Expected | Actual |
|---|---|---|
| Door reader tests (`tests/doors.test.ts`) | pass | **7/7** (start and end) |
| Analysis tests (`test_sd01.py`) | pass | **25/25** (start and end). Pre-freeze corrections of two fixture expectations: a calendar-day count (2016-01-08 → 2016-01-11 is 3 days, not 4) and a P10 fixture (too few low days to move the 10th percentile) — the library was right in both |
| tsc (SD01 TypeScript + imported library) | 0 errors | 0 (`evidence/final/tsc.txt`) |
| eslint (SD01 TypeScript) | 0 errors | 0 |
| Repository suite | not run (reads data past the boundary) | not run; **no full-suite pass is claimed** |
| A04D test accounting | resolve the 74 | from `research/gpu-phase14/results/post-record/npm-test-after-record.tap.txt` (sha256 `38500dbc…`, lines 3859–3866) and its classification (`…-classified.txt`, sha256 `2db24454…`): 2,063 = 1,973 pass + 16 fail + 28 cancelled + 46 skipped + 0 todo; 0 unexpected; not rerun |

## 4. Real-data checks

| Check | Expected | Actual |
|---|---|---|
| Prefix causality (AGG, DBC, DE, DIS, EDV; cut 2023-12-29) | identical events; identical completed outcomes | identical events; 9,645 completed (θ, τ, h) outcomes compared, 0 mismatches (`results/checks/causality.json`) |
| Deterministic rerun of the analysis | byte-identical | 33/33 output files identical (`results/checks/determinism.json`) |
| Extraction rerun (AGG, GDX, TSLA) | byte-identical | daily tables and facts identical (`results/checks/extraction-determinism.txt`) |
| Manual spot check | trailing high, dates, prices coherent | DE 5 % events: the reference high equals max of the previous 60 closes; entry = next open; hits and rearms coherent (run log in the session; GDX R1 trades inspected) |
| Final checks | all pass | 17/17 PASS (`evidence/final/final-checks.json`) |

## 5. Budget, storage, processes

| Check | Expected | Actual |
|---|---|---|
| Official GPU evaluations; D1/pool backtests | 0 | 0; 0 |
| CPU numerical work | ≤ 8 h incl. reruns | ≈ 4 min (extraction 149 s + pilot 6 s + rerun 9 s; analysis 11 s × 2; causality, reports, charts ≈ 5 s) |
| Storage | plan before extraction; monitor | plan attempt 1 REFUSE (`/tmp` tmpfs; preserved), attempt 2 PASS (peak 0.85 GiB); free 254.64 GiB at the start, 254.54 GiB at the end (monitor OK); never below the warning |
| Background processes | none at handoff | none started (every step ran in the foreground) |

## 6. Reproduce

`RUN_COMMANDS.md` §2–§3 (deterministic); `python3 -I -B tools/multi-security-d1-pool/sd01/final_checks.py $PWD`;
`sha256sum -c research/multi-security-d1-pool/security-discovery01/CHECKSUMS.sha256` (from the repository root).
