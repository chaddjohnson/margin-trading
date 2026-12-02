# RESEARCH_RECOVERY — D1 downside protection (program checkpoint)

**Updated:** 2026-12-02T16:26:05Z (UTC, `date -u`) · **Assignment 4: COMPLETE — the research initiative is CLOSED.** The single formal validation of the frozen catalog is sealed (`research/d1-downside-protection-campaign/results/validation/validation.json` `d37f7594…`; 418 members; V1–V3 descriptive), every member and ablation ran continuously on the pinned vintage 2016-01-04 → 2026-12-01 (report-only), and the lot-45 episode diagnostic is reported. Negative chronological result unchanged; no candidate deployment-qualified; N/original remains the reference. Report: `ASSIGNMENT_04_REPORT.md`. Authoritative checkpoint: the campaign's `RESEARCH_RECOVERY.md`. Brief `brief/ASSIGNMENT_04.md` sha256 `8479e9da…`. Amendments (campaign): AM2–AM5. Follow-up gate: none (closed).

---

# (Assignment 3 program checkpoint, preserved)

**Updated:** 2026-12-02T13:30:22Z (UTC, `date -u`) · **Assignment 3: COMPLETE** — the corrected campaign ran C19 → C24 (2026-12-01T18:46:49Z → 2026-12-02T13:17:14Z) and the catalog is frozen (`research/d1-downside-protection-campaign/FROZEN_CATALOG.json` `a0f39c76…`). Result: **no D1-protection track has chronological support** (sequential verdict `sequential.json` `9a4509e2…`); T7V never triggered. Report: `ASSIGNMENT_03_REPORT.md`. STOPPED at the catalog freeze: Assignment 4 not started, FULL never opened. The authoritative Assignment 3 checkpoint is the campaign's `research/d1-downside-protection-campaign/RESEARCH_RECOVERY.md`. Assignments 1 and 2: COMPLETE (preserved below). Brief: `brief/ASSIGNMENT_03.md` sha256 `8d59ba3f…`; decisions `DECISION_REGISTER.md` §A3; program amendment AM2. ZIP: `~/Downloads/d1-downside-protection-assignment-03-handoff-2026-12-02.zip` (52,020,073 bytes, sha256 `5843a743d58f48c839895cd03312a54147c38a0fed79aae34eeb8733dafd7ac5`, source commit `7667cddf`). Follow-up gate: the user's review of the Assignment 3 ZIP and a separate Assignment 4 authorization.

---

# (Assignment 2 checkpoint, preserved)
**Updated:** 2026-12-01T17:20:38Z (UTC, `date -u`) · **Assignment 2: COMPLETE** (engineering acceptance, campaign protocol,
bounded pilot; the full campaign is NOT authorized). Assignment 1: COMPLETE (preserved verbatim in §A1 below).

| Item | Value |
|---|---|
| Brief (A2) | `brief/ASSIGNMENT_02.md` sha256 `96b84de075cabff4bfd6a156c4ac3c737fb522f535df218b8f77b1226cf1668b` (170 lines, read in full) |
| Branch | `research/d1-downside-protection`, start HEAD `28a0a25a` (= origin), base `main` `ef0014bc` (= origin/main); main checkout, no extra worktree |
| Standard | 5.0.0 sha256 `68487de7…` (verified 2026-12-01); A1 screening protocol `PROTOCOL.md` `08297987…` FROZEN (unchanged) |
| A1 seals | 9/9 re-verified (`verifySeals`), modes 0444 |
| Acceptance | **`config/gpu-backend/acceptance.json` `9dbf0962b6219368888a63bced6f6d8676c1c1ab77731fd5788787f61915c86f` ACCEPTED 2026-12-01T16:09:36Z** (GPU Phase 10, commit 8bb674a0; binary `research/gpu-phase10/build/gb10` `1d517e6e…`; out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase10-9dbf0962.json`); post-record PASS (9b440579); valid on this branch only, `main` keeps Phase 9 `9ebb33ce…` |
| Running processes | none (pilot chain, guard test and watchdog finished 17:17Z) |
| Current stage | **Assignment 2 COMPLETE** (report `ASSIGNMENT_02_REPORT.md`); readiness for Assignment 3: READY for the user's decision (not blocked) |
| Next step | **STOP — await the user's separate authorization for Assignment 3** (campaign launch: commit `research/d1-downside-protection-campaign/results/authorization/campaign-launch.json`; commands in the campaign RUN_COMMANDS.md via `tools/d1dp-campaign/guarded-launch.sh`) |

## A2. Assignment 2 stage table

| Stage | Status | What / records |
|---|---|---|
| A2-S0 setup and verification | complete | brief copy; seals 9/9; baseline figures re-read from `results/baseline/baseline.json` (sealed) |
| A2-S1 decision register, inventory | complete (commit `7102e741`) | `DECISION_REGISTER.md`, `AMENDMENTS.md` AM1, `FINAL_EVALUATION_PLAN.md`, `schemas/lot45-episode.schema.json` |
| A2-S2 T1V specification + development vol evidence | complete | `results/diagnostics/t1v-volatility.json` sealed `623526d8…` (05:33Z, before any T1V variant); `MECHANISM_SPEC_T1V.md` |
| A2-S3 T1V CPU + tests | complete | `src/d1-risk-controls-rc3/{config,book}.ts` (`scale`, `volEstimate`, `volThreshold`); `tests/t1v.test.ts`; RC 3 suite 48/48 pass |
| A2-S4 D1-only risk objective | code complete | CPU `src/d1-risk-controls-rc3/risk.ts` (`riskOf3`, `d1RiskOf`); device per-book `plBook*`/`lotsBook` (GbCandOut 768 B); `batch.ts` `TaskResult.d1Risk`; `pool.ts` delivery + mismatch check; `lab.ts` `checkD1Risk`, key `…|risk|d1risk`, `labKeyOf` (RC 3 keys); official gate `paritySubjects` |
| A2-S5 CUDA port (T1V, per-book risk), layout, encoder, domain, manifest | code complete | protocol v4; `F_D1_DECLINE_VOL` bit 39; status 48; `domain.ts d1dpCampaignDomain`; `compat.ts` cpuEntries += rc3 evaluate/risk; toolchain → gb10; dev binary `research/d1-downside-protection/build/gb-a2dev` `1dbbce28…` (git-ignored) |
| A2-S6 campaign runner | code complete (commit `7102e741` + uncommitted outcome.ts / tests) | `src/d1dp-campaign/` (+ main.ts CLI, informed, qualify, select, fold, outcome); tests space/select/outcome(8)/doors(5) pass; tools `compare-pilot.ts`, `compress-archive.py`, `pilot-summary.ts` |
| A2-S7 campaign protocol, adoption, preflight | **complete — FROZEN** 2026-12-01T16:38:11Z | `research/d1-downside-protection-campaign/results/protocol-freeze.json` `0992427c…` (commit 960eb6d2); PROTOCOL.md `68ac8b33…`; code digest `f00f66d7…`; preflight PASS |
| A2-S8 development parity (non-official) | complete | chain `cache/parity-a2/chain-dev.sh` (unit d1dp-a2-devparity, 05:45–06:06Z): 21,225 tasks, 0 mismatches (records, envelopes, d1Risk); campaign mini dev: GPU = CPU (14,049 evaluations identical; jobs `dev-cmini-*` moved to `cache/parity-a2/` before the Phase 10 baseline) |
| A2-S9 official acceptance (Phase 10) | **complete — ACCEPTED** (record `9dbf0962…`, 16:09:36Z; commits 8bb674a0, 9b440579) | attempt 2 (10:43–15:10Z, gb10 `1d517e6e…`): 38/38 steps PASS (parity 57 runs / 217,021 subjects / 0 mismatches; every recovery comparison identical incl. stop/kill/server-kill/worker-exit; Q1 30,749 and Q2 14,049 evaluations 0 differing; sanitizer 0 errors; negative 82/82; tamper 23/23); AM6 generator S1 list → steps 35–38 rerun 15:13–16:09Z (PASS); generator 44/44 gates; post-record: verifier rebuild+device VERIFIED, gate D24 open, refusals, 35 preflights, npm test 2,068/2,064/0 fail/4 skip. Attempt 1 superseded by AM2; AM1–AM6 in `research/gpu-phase10/AMENDMENTS.md` |
| A2-S10 accepted-GPU screening replay (7,125) | **complete** (unit d1dp-a2-replay 16:16:20Z → 16:37:31Z) | `GPU_POLICY_PURPOSE=parity-test node --no-maglev … tools/d1-downside-protection/screening-replay.ts`; `results/screening-replay/replay.json` sha256 `ada7b3ca8ad546b1107a044b413e9d23fb8d7b4697ee02f368c1ad680736affc` (0444, sealed in results/seals.jsonl), rows `5374077a…`: **7,125 identical, 0 differing**; ledgers 1,179; RC 3 books 9,135; decline exits 21,760; early exits 2,020; GPU 6.3 s, comparison 1,248 s; capacity retries 0. Verification only; the CPU screening and its classification unchanged. Guard: refuses if replay.json exists |
| A2-S11 bounded engineering pilot + fault/resume tests | **complete — all PASS** (16:38:32Z → 17:16:05Z) | 15 official jobs on D19/D24: 45/45 strata; stop/term/kill/srv/storage-guard resumes = reference (7,044 rows); Mode A 1.15×; D19 932 / D24 489 requested/s; ≤ 5.7 GiB per job; 4,996–5,505 B per fresh; zstd 0.0436 + restoration test; storage guard implemented (f29df096) and tested; projections 21.7–29.8 h expected / 54.1 h caps; R9 185.3 ≤ 260.8 GB; READINESS: READY for the user's decision (campaign checkpoint) |
| A2-S12 reports, ZIP, commit, push | **complete** | pushed `02b54cd3`, `b4de94c7` (remote = local, `git ls-remote`); ZIP `/home/chad/Downloads/d1-downside-protection-assignment-02-handoff-2026-12-01.zip`, 6,633,970 bytes, sha256 `f95e41170d791c1e9cad212033211cc8a939d8eb5e6fcb993f8af2ba3a358ead` (built from `b4de94c7`; unzip -t OK; 777 files checksums OK); this checkpoint and the report's ZIP line in the follow-up commit (pushed, verified) |

## A2 guards

- **Final ZIP:** `~/Downloads/d1-downside-protection-assignment-04-handoff-2026-12-02.zip` (87,321,946 bytes, sha256 `536231507a8088a8e80a842dcd421b46feeb76ee93d3400d204c05cd3f04497d`, 1,887 files, built from `c9484c11` = the remote-verified HEAD; `zip -T` / `unzip -t` clean; checksums OK after extraction, re-verified independently in a fresh directory; REPORT.md = this report; no database, market data, binary or secret). Stage ZIP: `~/Downloads/d1-downside-protection-assignment-04-validation-2026-12-02.zip` (1,767,231 bytes, sha256 `db0ca9ec…`).
- Do not rerun A1 stages S1, S1b, S2, S5, S6; never write A1 sealed files.
- No validation (2025-01-02 → 2026-10-30) or post-validation data for any new outcome; no fold search, no full campaign,
  no risk-envelope pilot, no merge into `main`, no deployment.

---

# §A1 — Assignment 1 checkpoint (preserved verbatim)

# RESEARCH_RECOVERY — D1 downside protection, Assignment 1 (handoff)

**Updated:** 2026-11-30T22:45:25Z (UTC, from `date -u`) · **Status: COMPLETE** — every Assignment 1 stage is done and committed; the
full optimization campaign is **not** launched and needs the user's review and authorization (decisions below).

| Item | Value |
|---|---|
| Brief | `brief/BRIEF.md` sha256 `795302a59d201a2ca365501b96a6afe620f07ba5c774cab2581c359529766943` (the user's assignment, 183 lines, read in full) |
| Branch / base | `research/d1-downside-protection` from `main` `ef0014bc`; main checkout; no extra worktree; pushed to `origin` (head in §8) |
| Standard | 5.0.0 (sha256 `68487de7…`), scope `diagnostic`; `STANDARD_ADOPTION.json`; preflight PASS (2026-11-30T22:08Z) |
| Protocol (screening) | `PROTOCOL.md` sha256 `0829798709abee299b794e8e3107ce6620a420810b2c81a77a9ed4c4e1e4a4f9`, FROZEN by `results/protocol-freeze.json` (sealed; design `11144224…`, 7,125 configurations; code digest `51e7205f…`); `AMENDMENTS.md`: none |
| Running processes | none (all units finished: d1dp-s6, d1dp-gpu-tp, d1dp-npm-test, d1dp-parity-dev, d1dp-parity-s7, d1dp-parity-s7b, d1dp-npm-test2) |
| Next step | the user's review; then the next assignment (§6) |

## 1. Deliverables (brief §9)

| # | File | What |
|---|---|---|
| 1 | `BASELINE_AND_PRIOR_EVIDENCE.md` | verified architecture, data identities, D24 reproduction (= sealed to the cent), loss/MAE definitions, development MAE/path diagnostics, prior studies and what transfers, exposure disclosure |
| 2 | `ENDORSED_CANDIDATES_AND_PRUNING.md` + `reports/inventory.json` | candidate catalog (confirmed / probable / uncertain), mechanism inventory with units, domains, CPU/GPU support, usage and decisions; **no existing mechanism pruned**; genome dimensions |
| 3 | `MECHANISM_SPEC.md` | existing vs new mechanisms; A1/A3/B2–B4 formulas, references, activation, fills, carry, precedence, state machine, identity, edge cases, test map |
| 4 | `PROTOCOL.md`, `results/protocol-freeze.json`, `SCREENING_RESULTS.md`, `results/screening/*`, `reports/tables/s6-screening.md` | frozen screening protocol, 7,125 development configurations (CPU diagnostic), results, sealed summaries and ledgers |
| 5 | `ENGINEERING_VERIFICATION.md` | disabled-feature parity, 36 RC 3 tests, the full suite before/after the port, the CUDA port and its parity (20,125 candidates, 0 mismatches), enforcement negatives, acceptance status |
| 6 | `OPTIMIZATION_PROTOCOL_PROPOSED.md`, `EXECUTION_PLAN.md` | T0–T7 (T2 consolidated into T0), lanes, objectives and gates, budgets, measured accepted-GPU throughput, disk/VRAM/RAM, readiness gates, commands |
| 7 | this file | handoff |

## 2. Stage table

| Stage | Status | Command (repository root; Node 24.21.0; `node --no-maglev --experimental-transform-types`) | Records |
|---|---|---|---|
| S0 setup | complete | branch, brief copy, `.gitignore` (cache, build) | — |
| S1 baseline (D24) | complete — DO NOT RERUN (refuses) | `GPU_POLICY_PURPOSE=cpu-reference … src/d1-downside-protection/baseline.ts` | `results/baseline/baseline.json` `c99d319b…`, `lots-*.csv` |
| S1b provenance | complete (sealed) | `GPU_POLICY_PURPOSE=diagnostic … src/d1-downside-protection/provenance.ts` | `results/baseline/provenance.json` |
| S2 path diagnostics | complete (sealed) | `GPU_POLICY_PURPOSE=diagnostic … src/d1-downside-protection/paths.ts`; tables `python3 -I tools/d1-downside-protection/s2_tables.py` | `results/diagnostics/paths.json`, `reports/tables/s2-paths.md` |
| S3 catalog + pruning | complete | `… tools/d1-downside-protection/inventory.ts` | `reports/inventory.json`, notes in `reports/notes/` |
| S4 RC 3 (CPU) + tests | complete | `… --test src/d1-risk-controls-rc3/tests/*.test.ts` (36 pass) | `src/d1-risk-controls-rc3/` |
| S5 protocol freeze | complete (sealed, committed `63cd29cc` before any variant) | `GPU_POLICY_PURPOSE=diagnostic … tools/d1-downside-protection/freeze.ts` | `results/protocol-freeze.json` |
| S6 screening | complete — DO NOT RERUN (runner refuses after `cache/screening/complete.json`) | `tools/d1-downside-protection/launch.sh d1dp-s6 <abs log> -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic <abs node> --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/d1-downside-protection/screen.ts --workers 12`; then `… tools/d1-downside-protection/s6_finalize.ts`; `python3 -I tools/d1-downside-protection/s6_tables.py` | `results/screening/summaries.jsonl.gz` `a38f3453…`, `ledgers-subset.jsonl.gz` `610d957c…`, `screening-record.json` (hash of the 470 MB cache ledger file) |
| S7 CUDA port + parity | complete (development binary; **no acceptance**) | `python3 -I tools/d1-downside-protection/port_rc3_cuda.py` (already applied: anchors no longer match — do not rerun); `tools/gpu-backend/build.sh research/d1-downside-protection/build/gb-rc3 $(… src/gpu-backend/compat.ts --digest)`; `GPU_POLICY_PURPOSE=parity-test … tools/d1-downside-protection/gpu-parity.ts --door D24 --set screening` etc. | `results/parity/*.json`, `summary.json`; binary sha256 `e515a865…` (git-ignored, reproducible) |
| S8 throughput (accepted gb9) | complete | `GPU_POLICY_PURPOSE=benchmark … tools/d1-downside-protection/gpu-throughput.ts --door D24 --batches 3` (and D19) | `results/throughput/gpu-D24.json` (1,541/s), `gpu-D19.json` (3,462/s) |
| S9 protocol proposal + plan | complete (for review) | — | `OPTIMIZATION_PROTOCOL_PROPOSED.md`, `EXECUTION_PLAN.md` |
| S10 reports, tests, commit, push | complete | `npm test` in unit `d1dp-npm-test2` | `ENGINEERING_VERIFICATION.md` §4 |

## 3. Key results (development only)

- N/original and New L0 reproduce their sealed D24 figures to the cent ($388,031.02 / $382,721.46; DD $19,459.83).
- No fixed overlay of any family kept ≥ 100% of N/original's development net while lowering its worst D1 MAE ($8,047);
  84 configurations did at ≥ 95% and 404 at ≥ 90%, with worst-MAE reductions ≤ ≈ $2,500. The pooled capital path
  (missed/added lots) carries most of every change; tight entry-session exits cut the March 2020 GDX recovery winners;
  B2–B4 never lowered the worst D1 MAE (B3 in 20 of 336 settings); the existing protective stop is inert at N/original's
  distances. Nothing is selected or excluded (SCREENING_RESULTS.md).
- RC 3 CPU/GPU parity on the development binary: 20,125 candidates, 0 mismatches.

## 4. Environment and state

- Working tree: clean after the final commit except two untracked directories that are NOT this task's
  (`research/msft-d1-growth/`, `research/qqq-multi-hour-feasibility/`) — never stage them.
- Git-ignored, local: `research/d1-downside-protection/cache/` (screening ledgers 470 MB + .gz, logs, GPU datasets,
  pilot outputs, parity dev runs) and `build/` (`gb-rc3`, `gb-rc3-rebuild`, `gb-rc3-perturbed`).
- **The acceptance record is STALE on this branch by design** since the S7 port (verify-acceptance "NOT VERIFIED", the
  official preflight BLOCKED, 2–3 merge-gate tests fail — ENGINEERING_VERIFICATION.md §4). `main` is unchanged (Phase 9
  ACCEPTED). Do not run any official GPU job from this branch.
- Strategy Lab service (release checkout) untouched; no data refreshed or modified; no sealed artifact of another study
  modified.

## 5. Guards (do not)

- Do not rerun S1, S1b, S2, S5, S6 (sealed, write-once; runners refuse); do not reapply the port script.
- Do not open validation (2025-01-02 → 2026-10-30) or post-validation data for any new outcome of this study.
- Do not launch the genetic campaign, an official GPU job, the acceptance campaign, the risk-envelope pilot, or a merge into
  `main` without the user's authorization.

## 6. Decisions requested from the user

- **U1** The list of additional D1 candidates you and ChatGPT regarded as promising (the repository cannot establish
  them). **U2** keep entry-day activation of the protective stop searchable (recommended)? **U3** keep the disabled-hold
  family C searchable (recommended)? **U4** S1 staged stops stay OFF? **U5** VG #2 / C4 / C4-refined still endorsed (they
  are informed seeds)?
- **D1** Accept the screening's classification as a non-official CPU development diagnostic (PROTOCOL.md AD3), or require
  it to be replayed on the accepted GPU path once RC 3 is accepted (a few minutes)?
- **D2** Authorize the next engineering assignment: the full RC 3 GPU acceptance campaign (checklist §2) **including the
  fixed-seed mini-optimization**, and decide the merge path (main or a campaign branch).
- **D3** Review the optimization proposal: tracks (T2 consolidated into T0), the D1-specific objective (worst D1 trade
  principal loss, liquidation basis) and gate Q7, the 95% retention primary rule and the material-improvement bands, the
  budgets (base ≈ 77 M requested at caps, ≈ 35 M expected; escalation cap +100%) and the disk plan (per-job zstd, or approve
  the pending `cleanup/storage-2026-11-30` package).
- **D4** The volatility-normalized A1 subtrack is deferred (MECHANISM_SPEC §12): approve deferral or request it.
- **D5** Confirm Growth·VGT fixed at N/original's `134e40dc` in every track (the brief's instruction; New L0's D1 pair is
  mapped onto it as an informed seed).

## 7. Recommended next Claude assignment

"Assignment 2 — RC 3 GPU acceptance and campaign readiness": (1) the full checklist §2 cycle on this branch's port (RC 3
strata in the parity subject sets and fixtures, determinism, sanitizer, negative and tamper suites, the fixed-seed
mini-optimization with an interrupted/resumed arm, sealed-job replays, `domain.ts` coverage), a new ACCEPTED record and the
merge decision; (2) freeze the campaign protocol from the reviewed proposal (adoption manifest `optimization`,
gpu-required; preflight PASS); (3) the pilot (throughput per track shape, interruption tests, resource contract); then stop
for authorization of the folds.

## 7a. Disclosures

- Before the screening freeze an engineering smoke test printed two variant outcomes (both mid-range points chosen before
  any result; disclosed in PROTOCOL.md §2 and SCREENING_RESULTS.md §0).
- The first random-D24 parity run flagged one trade-capacity overflow (a harness without GpuPool's capacity retry); the
  rerun with the retry is bit-identical; the first run's record is kept.
- The full test suite reads other studies' sealed doors (including validation windows) in their own regression tests; only
  pass/fail counts were read.

## 8. Git

- Commits on `research/d1-downside-protection` (from `main` `ef0014bc`): `27b4e1ac` S1 → `25fca11f` S2 → `1b4e1565` RC 3 + tests →
  `63cd29cc` protocol freeze → `07a12f60` S6 results and reports → `cd13786c` suite before the port → `8bb1350f` S7 port and
  parity → the final handoff commit (this file).
- Push: `git push origin research/d1-downside-protection` (outside the sandbox); verification: `git ls-remote origin
  research/d1-downside-protection` equals the local `HEAD` (recorded in the final report of the session).
- Final verification commands: `sha256sum -c` is not used; seals: `node --no-maglev --experimental-transform-types -e
  "import('./src/d1-downside-protection/records.ts').then(m=>console.log(m.verifySeals()))"` (every sealed record of this
  study re-hashed against `results/seals.jsonl`).
