# MSD1-SD02 — verification (every executed check: expected / actual)

Branch `research/multi-security-d1-pool` (start `1b46cdfc` = origin; `origin/main` `256b8d3f`, which contains the reported
`1081c4d4`, already merged into the branch — no merge needed). Times UTC. Evidence: `evidence/start/`,
`evidence/runlogs/`, `evidence/final/` (`final-checks.json` from `tools/multi-security-d1-pool/sd02/final_checks.py`).

## 1. Brief, standard, preflight, freezes

| Check | Expected | Actual |
|---|---|---|
| Brief read in full | whole file incl. its final section | 149 lines, 38,186 bytes, ends "**Stop after SD02 handoff and Gate D1 recommendations.** …"; archived `brief/BRIEF.md`, sha256 `cae5bb3a96d3423dbac6b1150be3b9656109f4f412976fc73feb717038be2e6c` |
| Standard | current version read in full | 5.0.0, sha256 `68487de7…` (= registry); read before 12:02:06Z (the first clock reading after the read, recorded as `readAt`) |
| Study preflight (SD02 only) | PASS | start PASS (`evidence/start/study-preflight.txt`), end PASS (`evidence/final/study-preflight.txt`); notices: date split covered by departure DP2; non-official CPU diagnostic |
| SD01 handoff (reference) | ZIP sha256 `873051cf…`; manifests verify | ZIP 13,084,712 bytes, sha256 `873051cf5371c004…` (= brief); SD01 `CHECKSUMS.sha256` 176 files verify; SD01 final checks ALL PASS (see AM1) |
| Acceptance record (data-safe) | VERIFIED, no GPU work | `verify-acceptance.sh --expect-record-sha256 76ff80fd…` VERIFIED at start (attempt 1 given a truncated pin failed for that reason only; kept) and at the end |
| Seal protection | 0 content differences | start and end: 1,673 protected, 0 restored, 0 content differences, 11 absent, 43 untracked (= SD01's end state) |
| Freeze 1 before any SD02 acquisition or scoring | sealed and committed first | `results/protocol-freeze.json` sha256 `890a2e28bb06a09d81012799a0dbb6be934367845a15575d76c1719a2e49d6e3` (0444) sealed 2026-12-09T12:27:23Z, committed `1dd13b15` 12:27:49Z; first acquisition (snapshot pins) 12:27:54Z |
| Freeze 2 before numerical scoring | sealed and committed first | `results/data-freeze.json` sha256 `cf728f051d3508515d2310de16cf718ab4df32e62d771038cb45e06892c8b2dd` sealed 12:32:35Z, committed `bd51680c`; extraction started after |
| Frozen files at the end | unchanged | protocol, adoption, universe, calendar, storage files, bridge gate, 11 frozen code files and 11 library/ledger/SD01 files: sha256 = freeze; data manifest = freeze 2; `AMENDMENTS.md` append-only (AM1–AM3) |

## 2. Data boundary (details: `DATA_BOUNDARY_AUDIT.md`)

| Check | Expected | Actual |
|---|---|---|
| Canonical files never written | size and sha256 = snapshot pins at the end | 70/70 equal (final checks) |
| Discovery vintage = manifests | every tail, daily, overlap and minute-check file hash | equal (final checks) |
| Latest date | ≤ the snapshot session 2026-12-08 | every daily table and event ≤ 2026-12-08; no 2026-12-09 row |
| COPX / BTCUSDT | never opened | 0 entries in access and request logs |
| Global guards, ledger, acceptance record, standard | unchanged vs `origin/main` | `git diff` empty |
| SD01 | unmodified | Git clean for `security-discovery01/`, its CHECKSUMS verify (AM1 incident restored before any commit) |
| Requests | every final status 200 | 1,684 Alpaca requests (104 daily, 1,580 first-hour) + 70 `download.sh` tails, all 200 / ok; 0 retries needed |

## 3. Tests, types, lint

| Check | Expected | Actual |
|---|---|---|
| Synthetic tests (`test_sd02.py`, 31 incl. the whole driver on a synthetic tree) | pass | **31/31** at start, freeze 1 and end. Pre-freeze fixture corrections (my test errors, not library errors): six fixtures had too short a warmup for L = 10 (set L = 5); one expectation of an APR rearm kind (a close above the second event's local reference is a full rearm) |
| tsc (`extract.ts` + imported library) | 0 errors | 0 (`evidence/final/tsc.txt`; scratch tsconfig extending the repo's, with explicit typeRoots after a first run could not resolve `@types/node` from the scratch directory) |
| eslint (`extract.ts`) | 0 | 0 (one `prefer-const` finding fixed before the freeze) |
| Repository suite `npm test` | not run | not run: it reads held-out rows (the vintage test reads the row after each earlier vintage); **no full-suite pass is claimed**; skipped by design |

## 4. Real-data checks

| Check | Expected | Actual |
|---|---|---|
| Bridge gate (before freeze 1) | SD01 reproduced exactly | 67 tables = SD01 manifest; SD01 rerun 33/33 files byte-identical; SD02 legacy mode = SD01 primary and HYS cells, 2 × 2,206,176 fields, 0 mismatches; ranks equal (`results/bridge/gate.json`) |
| Prefix identity | SD02 rows ≤ 2024-12-31 = SD01 D24 rows | 67/67 identical (raw columns and split factors) |
| Bridge decomposition | B0 = SD01 | R-H and HYS ranks 67/67 equal to SD01's |
| Tail overlap | tail rows = canonical rows on the overlap session | 70/70, 0 differing, 0 missing |
| Daily-vs-minute comparability | frozen rule | PASS: median 0 bps, p99 14.0 (open) / 15.4 (close) bps; splits = ledger 12/12; turnover scale 1.0787 |
| Prefix causality + future mutation (9 names × 3 detectors × 3 cut-offs) | identical events, rearms and completed outcomes | **81/81 pass; 601,248 completed outcomes compared, 0 mismatches**; mutated futures never changed an earlier event (`results/checks/causality.json`) |
| Deterministic full rerun | byte-identical | **89/89 files identical** (`results/checks/determinism.json`) |
| Report figures | from machine-readable outputs | every table generated by `report.py` from `results/`; consolidated score independently recomputed (= mean of detector scores, 102/102); RANKINGS lists 108/108 names; CANDIDATES shows every tier name; hand-written narrative figures checked against the outputs (corrections before delivery: GDX vs EWA productivity, NVDA vs AMD cycle counts, F6 R3 hit range, a planning upper bound, QQQ overlap range) |
| Combination counts | formula = enumeration | 18/18 small cases equal; n = 20 → 21,699 sets (20 + 21,679), 4,192,467 configurations at m = 3 |
| Final checks | all pass | **24/24 PASS** (`evidence/final/final-checks.json`) |

## 5. Budget, storage, processes

| Item | Ceiling / plan | Actual |
|---|---|---|
| Official GPU evaluations; D1/pool/strategy backtests | 0 | 0; 0 |
| CPU numerical analysis (incl. reruns) | ≤ 8 h | ≈ 8.3 min: extraction 209 s, pilot 2.7 s, full analysis 124 s, bridge gate 17 s, decomposition 12 s, causality 5 s, determinism rerun 125 s; charts, reports, planning < 10 s each; tests ≈ 32 s per run |
| Acquisition (provider time, excluded from the CPU ceiling) | provider limits, bounded retries | tails ≈ 5 min; daily 89 s; first-hour minute check ≈ 27 min (≈ 58 requests/min); AM3 4 requests |
| Storage | plan before acquisition; 100 GiB reserve | plan PASS (peak estimate 2.3 GiB); free 255 → 254 GiB; monitor OK at the end; study directory 89 MB committed, 236 MB git-ignored cache |
| Background processes | none at handoff | two background downloads (tails `bnxd2xear`, minute check `bfbl54kgg`) both exited 0 and are recorded in the checkpoint; nothing running |

## 6. Failures and disclosures (kept, not hidden)

- AM1: SD01's `final_checks.py` rewrote an SD01 evidence file in the working tree at the start check; restored from Git
  (never committed); verify-acceptance attempt 1 with a truncated pin.
- Pre-freeze test-fixture errors and one lint finding (above); a `run.py` drafting clean-up and a module-name collision in
  the smoke test (both before freeze 1).
- Post-result charts fixes (layout only: subtitle wrapping, negative-dollar formatting, axis ticks, a same-scale SD01/SD02
  comparison) — presentation, AM2.
- QUAL/MTUM QBLOCK through a ledger gap (AM3 exploratory); GDXJ/OIH short local histories; XLRE early low P10.

## 7. Reproduce

`RUN_COMMANDS.md`; `sha256sum -c research/multi-security-d1-pool/security-discovery02/CHECKSUMS.sha256`;
`python3 -I -B tools/multi-security-d1-pool/sd02/final_checks.py $PWD` (writes only `security-discovery02/evidence/final/`).
