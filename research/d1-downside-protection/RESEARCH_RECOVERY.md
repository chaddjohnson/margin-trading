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
