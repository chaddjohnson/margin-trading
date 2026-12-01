# ENGINEERING — D1 downside-protection campaign: runner, dimensions, verification, pilot measurements

Engineering facts only (no research outcome). Protocol: `PROTOCOL.md`; code `src/d1dp-campaign/`.

## 1. Runner components

| Module | Role | Verification |
|---|---|---|
| `space.ts` | the 80-gene genome; canonical decode/encode; `riskId3` identity; structures (pins, allowed sets, at-least-one repairs, protected factors); balanced screens; neighbourhoods; refinement moves (≤ 230) | `tests/space.test.ts`: N/original's identity `rc1-f1a8b57cb02455c3` and Assignment 3 archive key reproduced through the genome; every stratum's screens in-structure, round-tripping, obeying its mechanism pattern; neighbourhoods; moves |
| `tracks.ts` | the 45 strata (T0 3, T1 9, T1V 8, T3 3, T4 3, T5 9, T6 3, T7 7) | `checkStructures()`; the tests above |
| `search.ts` | P5-NS's lane with declared substitutions (header lists them) | the campaign mini-optimization in GPU Phase 10 (GPU = CPU; resume arms) |
| `fitness.ts` | P0 feasibility; objectives (−centre net, −robust, p90 worst funded-D1 loss) | Phase 10 Q2 (CPU = GPU decision inputs on 14,049 evaluations in development) |
| `lanes.ts`, `budget.ts` | P5-NS's two-tier lane driver; NL0 schedules; T0 ×3 matching; plan | `main.ts plan` |
| `informed.ts` | the deduplicated seed library and stratum mapping | 23 pairs (C4-refined deduplicated into VG #2), 1,620 seeds over 45 strata × 2 replicates all in-structure |
| `qualify.ts`, `select.ts`, `fold.ts` | Q1–Q6 instrument, Q7 / the 95 % rule / roles / label / Pareto, guarded fold stages | `tests/select.test.ts` (7); the pilot's qualification arm Q-D19 |
| `doors.ts`, `stages.ts`, `main.ts` | door guard (pilot: D19/D24 after the freeze), official job wrapper with the campaign domain and precommitted RC 3 parity subjects, the CLI | the guards refuse before acceptance / freeze / authorization |

## 2. Search dimensions per stratum (512 screen genomes each; Growth fixed)

| Stratum | Free categorical genes | Active numeric inputs (min–max over 512 screen genomes) | log10 level-count bound (max) | Distinct mechanism patterns |
|---|---:|---|---:|---:|
| T0/a-legacy | 2 | 16–22 | 43.0 | 1 |
| T0/b-stops | 6 | 14–28 | 57.0 | 1 |
| T0/c-gated | 6 | 17–28 | 57.3 | 1 |
| T1/GDX/clamp | 7 | 17–31 | 62.3 | 2 |
| T1/VGT/clamp | 7 | 17–31 | 62.3 | 2 |
| T1/both/clamp | 8 | 20–34 | 67.3 | 4 |
| T1/GDX/full | 6 | 17–31 | 62.0 | 1 |
| T1/VGT/full | 6 | 17–31 | 62.0 | 1 |
| T1/both/full | 6 | 20–34 | 66.7 | 1 |
| T1/GDX/market | 7 | 17–31 | 62.3 | 2 |
| T1/VGT/market | 7 | 17–31 | 62.3 | 2 |
| T1/both/market | 8 | 20–34 | 67.3 | 4 |
| T1V/GDX/ret | 7 | 18–32 | 63.5 | 2 |
| T1V/GDX/atr | 7 | 18–32 | 63.5 | 2 |
| T1V/VGT/ret | 7 | 18–32 | 63.5 | 2 |
| T1V/VGT/atr | 7 | 18–32 | 63.5 | 2 |
| T1V/both/ret | 8 | 22–36 | 69.8 | 4 |
| T1V/both/atr | 8 | 22–36 | 69.8 | 4 |
| T1V/both/GDXret-VGTatr | 8 | 22–36 | 69.8 | 4 |
| T1V/both/GDXatr-VGTret | 8 | 22–36 | 69.8 | 4 |
| T3/GDX | 7 | 16–30 | 60.5 | 2 |
| T3/VGT | 7 | 16–30 | 60.5 | 2 |
| T3/both | 8 | 18–32 | 63.7 | 4 |
| T4/adaptive/GDX | 7 | 17–32 | 65.8 | 2 |
| T4/adaptive/VGT | 7 | 17–32 | 65.8 | 2 |
| T4/adaptive/both | 8 | 20–36 | 74.4 | 4 |
| T5/upCloses/GDX | 7 | 16–31 | 62.7 | 2 |
| T5/upCloses/VGT | 7 | 16–31 | 62.7 | 2 |
| T5/upCloses/both | 8 | 18–34 | 68.2 | 4 |
| T5/sma/GDX | 7 | 16–31 | 63.5 | 2 |
| T5/sma/VGT | 7 | 16–31 | 63.5 | 2 |
| T5/sma/both | 8 | 18–34 | 69.7 | 4 |
| T5/rebound/GDX | 7 | 16–31 | 63.9 | 2 |
| T5/rebound/VGT | 7 | 16–31 | 63.9 | 2 |
| T5/rebound/both | 8 | 18–34 | 70.5 | 4 |
| T6/cooldown/GDX | 6 | 16–30 | 60.5 | 1 |
| T6/cooldown/VGT | 6 | 16–30 | 60.5 | 1 |
| T6/cooldown/both | 6 | 18–32 | 63.7 | 1 |
| T7/A1 | 12 | 17–34 | 68.9 | 35 |
| T7/A3 | 10 | 16–32 | 64.3 | 8 |
| T7/B | 12 | 16–32 | 68.1 | 80 |
| T7/A1+B | 18 | 19–38 | 81.3 | 354 |
| T7/A3+B | 16 | 18–38 | 79.1 | 231 |
| T7/A1+A3+B | 22 | 21–41 | 84.7 | 468 |
| T7/A1+A3 | 16 | 19–36 | 73.0 | 175 |

The level-count bound ignores inactive genes; the campaign never treats inactive genes as dimensions (dormant, masked in
the identity, not mutated).

## 3. Verification before the pilot

- Development parity (non-official, binary `gb-a2dev`): 21,225 tasks, 0 mismatches (records, envelopes, d1Risk).
- GPU Phase 10 acceptance: see `research/gpu-phase10/` and the program report.

## 4. Pilot measurements

The pilot chain is `chains/pilot.sh`, unit `d1dpc-pilot-chain`, 2026-12-01 16:38:32Z → 17:09:09Z (31 min).
- **Scope:** 14 OFFICIAL jobs (plus the storage-guard arm, 15), each opened through `officialRunner.ts` → `openOfficialGpuSession` → `GpuPool` → `EvalLab`, on
  record `9dbf0962…` and binary `1d517e6e…`. Doors D19 and D24 only (door log `results/doors.jsonl`).
- **Engineering only:** no outcome is reported or used.
- **Integrity:** every job has CPU-scored = 0. At every session start the live gate checked 29 parity subjects identical,
  including the 11 campaign subjects with d1Risk. Records: `results/pilot/summary.json` and `summary.md`, the job
  directories `results/jobs/pilot-*`, and the attestations.

**Coverage.**
- **Strata:** P-D19-all ran all 45 strata, one lane each, on the pilot schedule. Every lane ran its whole lane: 48
  screened, 8 promoted, 3 islands, 86–229 refinement moves, 32 R1 centres and a non-empty frontier. None was empty or
  refused.
- **Lane kinds:** P-D24-mix ran 23 lanes; P-D24-informed exercised the informed path with seeds; P-D24-refine the
  refinement path.
- **Qualification:** Q-D19 ran the qualification instrument end to end on 3 shortlisted R-D19 members plus N/original: 2,620
  evaluations, with gates and D1 statistics computed. No outcome is reported.

**Throughput** (requested = cache hits + device evaluations; fresh = unique device evaluations).

| Job | Door | Schedule | Lanes | Requested | Fresh (device) | Cache hits | Wall s | Requested/s | GPU util % | VRAM MiB | RSS GiB | Archive bytes/fresh |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| TP-D19 | D19 | study broad | 8 | 239,296 | 238,334 | 919 | 257 | 932 | 95 | 6,377 | 3.72 | 4,996 |
| TP-D24 | D24 | study broad | 8 | 203,615 | 202,550 | 1,013 | 416 | 489 | 94 | 6,671 | 4.14 | 5,035 |
| TP-D19 ×2 at once (Mode A) | D19 | study broad | 8 + 8 | 2 × 239,296 | 2 × 238,334 | 2 × 919 | 446 | 537 + 536 = 1,073 | 85 | 11,532 (both) | 3.86 / 3.70 | 4,996 |
| P-D19-all | D19 | pilot | 45 | 38,384 | 37,336 | 977 | 66 | 578 | 69 | 6,363 | 2.64 | 5,352 |
| P-D24-mix | D24 | pilot | 23 | 22,873 | 22,282 | 555 | 107 | 214 | 100 | 6,649 | 3.87 | 5,347 |
| P-D24-informed | D24 | pilot | 4 | 11,441 | 9,398 | 2,005 | 107 | 107 | 78 | 2,981 | 3.14 | 5,505 |
| P-D24-refine | D24 | pilot | 4 | 3,231 | 3,175 | 54 | 85 | 38 | 100 | 2,877 | 2.98 | 5,104 |
| R-D19 (reference) | D19 | pilot | 8 | 7,231 | 7,044 | 173 | 51 | 142 | 100 | 3,717 | 1.65 | 5,431 |
| Q-D19 | D19 | qualification | 4 members | 2,620 | 2,620 | 0 | 2 | 1,089 | 56 | 3,717 | — | 4,800 |

- **Representative rates:** the throughput shapes (study broad schedule, 8 lanes) are the campaign's rates, 932 requested/s
  on D19 and 489/s on D24.
- **Few-lane jobs are latency-bound.** Pilot jobs with 4 lanes (informed, refine) are bound by lane latency, not by the
  GPU, at 38–107/s. Campaign refinement and informed jobs should run with ≥ 8 lanes per job or beside another job.
- **Mode A (two jobs at once):** combined throughput is 1.15 × one job. Each job was identical to its isolated reference
  (238,334 rows).
- **Memory:** unit memory peaks were 5.0–5.7 GiB per TP job, including the GPU server, and ≤ 4.2 GiB for the pilot shapes.
  No swap was used, far below the 44 G / 48 G slice limits.

**Recovery.** Four interrupted arms of R-D19 (8 lanes, 7,231 requested) were each resumed with the same command plus
`--resume` and compared with the uninterrupted reference by `tools/d1dp-campaign/compare-pilot.ts`
(`results/pilot/compare-*.json`).

| Arm | Fault | Exit | Resumed = reference |
|---|---|---|---|
| stop | the Lab's graceful stop after 3,000 fresh evaluations | 75 | identical: 7,044 rows, 0 differing, lanes identical |
| term | `systemctl --user stop` (SIGTERM → graceful stop) after 3 batches | stopped | identical: 7,044 / 0 |
| kill | `systemctl --user kill --signal=SIGKILL` of the unit after 3 batches | killed | identical: 7,044 / 0 |
| srv | SIGKILL of the job's own GPU server process (pid found in its unit's cgroup) after 3 batches | failed closed ("GPU evaluator exited (SIGKILL)") | identical: 7,044 / 0 |
| guard | the storage watchdog (`tools/d1dp-campaign/storage-guard.ts watch`, test threshold above the free space) after 3 batches, through the guarded launcher (`chains/guard-test.sh`, job pilot-R-D19-guard) | stopped (graceful, SIGTERM) | identical: 7,044 / 0 (`compare-pilot-R-D19-guard.json`) |
| worker | host-worker exit | — | an official session refuses fault injection by design, and host workers are threads of the job process, so an OS kill of one is the `kill` arm. The worker-exit fault ran in GPU Phase 10 on the same campaign lane code (`cmini-wkexit`: resumed = uninterrupted, 14,049 rows) |

**Storage and compression (D3).**
- **Archive size:** 4,996–5,505 bytes per fresh evaluation in the job archive (SQLite).
- **Compression procedure:** `tools/d1dp-campaign/compress-archive.py` on the completed pilot-P-D19-all:
  - checks the archive first: complete, WAL empty, not open, `quick_check` ok;
  - zstd ratio 0.0436 (199,831,552 → 8,710,155 bytes);
  - streamed decompression equal;
  - a restoration test (sha256 equal, `integrity_check` ok, rows equal);
  - only then removes the uncompressed copy.
- **Recovery command and hashes:** recorded in `results/storage/ARCHIVE_MANIFEST.jsonl` (original sha256
  `228fc38e…`, zst `6cef26df…`).
- **Never compressed:** live DBs and incomplete jobs.

**Storage guard** (PROTOCOL.md §13; `tools/d1dp-campaign/storage-guard.ts`, `guarded-launch.sh`; operational, outside the
frozen code closure, so the code digest `f00f66d7…` is unchanged):
- **Admission:** free ≥ 40 GiB + the expected archive × 1.5 + the running jobs' remaining growth + the compression working
  space, else exit 3.
- **Watchdog:** below 40 GiB free, a graceful stop of every campaign job unit.
- **Tests:** admit (44.4 GB needed of 260.8 GB free), refuse (a test override to 1,000 GiB, exit 3), and the live
  stop/resume arm above.
- **Records:** `results/storage/admissions.jsonl`, `guard.jsonl`.

**Handoffs.** Each of the 15 completed pilot jobs has its compact report bundle: `cache/bundles/<job>.zip`, 4–16 KB, with
the manifest in `results/bundles/BUNDLES.jsonl`.

**Disk** at the end of the pilot: 260.8 GB free of 1,081 GB. The campaign cache is 5.6 GB after compression.

## 5. Revision 2 (Assignment 3; PROTOCOL_R2.md, AMENDMENTS.md AM1) — engineering verification before the launch

**New and changed modules** (`src/d1dp-campaign/`): `tracks.ts` (T0's four stop-presence strata `T0/r2-*`; the conditional
T7V strata; `campaignStructures()` = 46 unconditional + 4 conditional; `structures()` unchanged, 45), `space.ts`
(`asymmetric2`), `budget.ts` (multiplier 3 constant; `roundReplicates`; `planSummary`), `rounds.ts` (round decisions, T0
mirroring and matching), `t7v.ts` (the trigger), `fold.ts` (sealed search records, parts from sealed records, refine plan,
qualification parts, the trigger stage, `selectionOf`), `plan.ts` (the stage planner), `slice.ts`, `sequential.ts` (P5-NS's
chain imported unchanged), `catalog.ts`, `validation.ts` (Assignment 4 interface), `freeze.ts` (the freeze chain and the
authorization), `pilotSlice.ts`; `stages.ts` (active freeze, authorization, ledger, sealed search records, revision-2 parity
subjects, FULL refused before the door opens), `doors.ts` (revision-2 requirements), `design.ts`, `informed.ts` (T7V
projection), `main.ts` (CLI). Tools: `orchestrate.ts` (new), `rev2-parity.ts` (new), `storage-guard.ts`, `stage-bundle.py`.

| Check | Result | Evidence |
|---|---|---|
| Campaign + RC 3 unit tests | **204 / 204 pass** (t0coverage 11, t7v 18, rounds 10, orchestration 16, freeze 7, space/strata, select, outcome, doors, RC 3) | `npm test` subset; `src/d1dp-campaign/tests/` |
| T0 coverage proof | 196 legal architectures × 5 ordinal settings: each in exactly one revision-2 stratum (counts 20 / 120 / 120 / 720); the 12 asymmetric no-gate architectures in no revision-1 stratum and in exactly one revision-2 stratum; revision 1's overlap shown; screens legal, RC 3-free, round-tripping, all protected combinations covered; inactive invariance; projections legal; device-domain membership | `tests/t0coverage.test.ts` |
| Root type check; ESLint (campaign) | 0 errors; 0 errors (formatting warnings only) | `npx tsc --noEmit`; `npx eslint src/d1dp-campaign tools/d1dp-campaign/*.ts` |
| Acceptance impact | record `9dbf0962…` **VERIFIED**; no file of its cpu / cuda / host / policy pins changed since Assignment 2 (`git diff 54e2bf2e..HEAD` over the pinned paths: empty) → no renewal | `tools/gpu-backend/verify-acceptance.sh` |
| Targeted CPU/GPU parity of the new strata (non-official, parity-test, accepted gb10) | **D19 384 / 384, D24 768 / 768 identical** (8 strata × 4 option sets; books trade by trade, pooled replay, record, envelope, per-book d1Risk) | `results/parity-r2/D19.json`, `D24.json` |
| Revision-2 freeze | sealed 18:35:27Z: `results/protocol-freeze-r2.json` `c7ae5054…` supersedes `0992427c…`; PROTOCOL_R2.md `fe182493…`; code digest `9fbde500…`; design `results/design-r2/` | commit `0a1c37af` |
| Engineering pilot on the official path (D19 / D24 pilot use) | P2-D19-new 8 lanes 6,562 fresh 53 s; P2-D24-new 8 lanes 6,952 fresh 95 s; P2-D24-informed 2 lanes 4,826 fresh 105 s — all new strata reached, CPU-scored 0; the live gate's 37 precommitted parity subjects (incl. the 8 revision-2 subjects) identical at every session start | `results/jobs/pilot-P2-*`, attestations |
| Slice / sequential / validation machinery on real GPU rows (SL-D24, D24 pilot use, C23 boundary, 4 subjects, 168 requested) | every check true: closes = 252 sessions, boundary + slice net = whole-run net, last close = net, Σ lot nets = net, slice DD ≥ 0; D1 slice statistics, exposure, stresses, neighbourhood present; the sequential chain over the rows (one and two folds, absent primaries flat); the validation interface's catalog subjects reproduce their identities | `results/pilot/slice-engineering.json` (booleans and counts only) |
| Study preflights | 35 / 35 PASS (`--all`) | `npm run research-preflight -- --all` |
| Full `npm test` (contained unit `d1dp-a3-npm-test`, PATH set; pass/fail counts only — other studies' sealed regression tests read their own doors, as disclosed in Assignment 2) | **2,138 tests: 2,134 pass, 0 fail, 0 cancelled, 4 skipped** (the known data-pinned skips; Assignment 2: 2,068 / 0 fail / 4 skipped; +70 = the new campaign tests) | `results/logs/npm-test-a3.txt` (git-ignored) |
