# MSD1-A04 — verification evidence

Everything below ran on Apollo on 2026-12-06 (UTC) in the main checkout `/home/chad/projects/margin-trading` (branch
`research/multi-security-d1-pool`), except the GPU Phase 13 engineering campaign, which ran in a temporary worktree (removed)
inside a training-only sandbox. Exact commands: `RUN_COMMANDS.md` (this study) and
`docs/integrations/2026-12-06-d1-hold-cap/RUN_COMMANDS.md` (engineering). Raw outputs: `evidence/`, `results/`,
`storage/`; git-ignored run logs under `cache/logs/`, key logs copied to `evidence/logs/` as `.log.txt`.

## 1. The brief and the starting state

| Check | Result |
|---|---|
| Brief read in full | `brief/BRIEF.md`: 124 lines + a final line without newline, 31,456 bytes, sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`, read to its last section "Stop conditions" ("… No deployment, broker access or production strategy configuration changes."); nothing truncated. Identical copies: `docs/integrations/2026-12-06-d1-hold-cap/BRIEF.md`, `research/gpu-phase13/brief/BRIEF.md`. |
| Start state (`evidence/state/start/`, 2026-12-06T00:21:42Z) | branch HEAD `b779bb5b` = origin (A03 complete); `main` = `origin/main` = `09629c17`; worktrees: the main checkout + two locked Strategy Lab release worktrees (untouched); `/` 284,188,123,136 B available; GPU RTX 5090 `GPU-ae5f222c…`; record `16ca0f29…` (Phase 12) = its out-of-band pin; gb12 `0b5828e7…` (both copies); A01 seals 242/242 and A03 seals 659/659 OK and read-only; checksums A01 1,253 + 35 external, A02 120, A03 4,196 OK; A03 counts = the brief (112 pools, 9,072 configurations, 112 primary-only, 96 selected, 16 without, chronology 0/112); data pins checked hash-only (bytes after 2024-12-31 hashed as part of a byte prefix, never parsed). |

## 2. Engineering, acceptance and main integration (brief §2–§3.1)

| Check | Evidence | Result |
|---|---|---|
| The cap (CPU reference, CUDA, enforcement, records) | `docs/integrations/2026-12-06-d1-hold-cap/REPORT.md` §2 | one CUDA implementation of the D1 rules carries the cap step; OFF byte-identical; refusals before evaluation (legacy topology, disabled book, days outside 1…3,650 or non-integer, a cap domain under a record without `holdCap`, > 5 books) |
| GPU Phase 13 acceptance | `research/gpu-phase13/` (PROTOCOL frozen `34428b15…`, AMENDMENTS A1–A3, results), `docs/integrations/…/VERIFICATION.md` | **ACCEPTED** 2026-12-06T14:28:19Z: 80/80 gates (parity campaign 0 mismatches incl. 105,612 capped evaluations, cap invariants 0 violations, planted scenarios 27/27, OFF identity for the 21 A01 candidates and 62 A03 configurations, mini-optimizations, stop/kill/resume, sanitizer 0 errors, negative suite 164/164, tamper suite 33/33, reproducible build); every data-reading step inside the training-only sandbox; record `config/gpu-backend/acceptance.json` sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361` = out-of-band pin `acceptance-gpu-phase13-50f66897.json`; binary gb13 `376a4dc559b86f92…` |
| Amendments A1–A3 of Phase 13 | `research/gpu-phase13/AMENDMENTS.md`; failed attempts under `research/gpu-phase13/results/superseded/` | tool defects only (census rule, copied run count, benchmark capacity statuses); no engine, kernel, host-path or enforcement file changed after its freeze; no criterion relaxed |
| Tests (engineering) | `docs/integrations/…/REPORT.md` §5.1 | inside the training-only sandbox: 2,037 tests, 1,947 pass, 16 fail, 28 cancelled, 46 skipped — 0 unexpected (every failure a predeclared data-bounded file, the pre-existing environment test, or the every-study preflight test failing only on data pins past the cut); record-in-force tests 96/96; root `tsc` 0 errors. **Not a full-suite pass** (the suite never ran on real data outside the sandbox in this task; the last full-suite pass is Phase 12's, 2,018 tests, 0 failures). |
| Integration into `main` | `docs/integrations/…/REPORT.md` §5.3 | feature branch `feature/d1-unconditional-max-hold` `5ff3358f` pushed; `--no-ff` merge `293be719` (tree = the verified feature tree) pushed as a fast-forward `09629c17..293be719`; later `385caca9`, `808c4690` (evidence and docs only); `git ls-remote` equal; no force push; no study outcome on `main`. On the merged commit: `verify-acceptance.sh --rebuild --device` VERIFIED, record-in-force tests 96/96, the live official gate open for cap domains (28/28 parity subjects). |
| Merge back into the study (R0) | `evidence/integration/` | `fb6ec410`, `ddb1261a` (no study file changed); seal-protect: 3 merged Phase 13 seals restored to 0444, 1,670 protected, 0 content differences; `verify-acceptance.sh --rebuild --device` **VERIFIED, 19/19 PASS** (`verify-acceptance-r0.txt`); policy and enforcement tests 16/16 (`policy-enforcement-tests-r0.txt`) |

## 3. Protocol, adoption and freeze

| Check | Result |
|---|---|
| Standard | 5.0.0 `68487de7…` (the version A01–A03 pinned; no migration), read in full (completed 2026-12-06T02:12:06Z) |
| Preflight | the A04 study preflight only (`evidence/freeze/preflight-a04.txt`: PASS, scope continuation, acceptance ACCEPTED on `GPU-ae5f222c…`); the all-studies preflight was **not** run (PROTOCOL.md §5, DP2: it parses the row after each canonical pin) |
| Code checks before the freeze | A04 targeted tests 8/8 (`src/multi-security-d1-pool-a04/tests/a04.test.ts`: grid, population 208 / 112 / 96 / 21 references, arms 9,478 + 231 = 9,709, OFF byte-identity and arm shapes, refusals incl. a sixth book, fold arms, the two-stage rule, budget 494 jobs / 3,318,790); root `tsc` 0 errors; ESLint clean on A04 code |
| Freeze | `results/protocol-freeze.json` sha256 `ecce1ed01f275cf48c1d7eb7dd10343a63f813371ed8c79fc7b7a7cce66361cf`, sealed 2026-12-06T14:55:34Z at HEAD `2dfad6c6`, committed `bb3106f5` **before any official A04 evaluation**: protocol `e490e8cd…`, adoption `a303aa49…`, code digest `c9c062df…` (191 files), acceptance `50f66897…`, arm manifest `21605d69…` (9,709 unique arms), job map `6700e918…` (494 jobs), upper bound 3,318,790 ≤ 4,000,000 |

## 4. Pilot (official GPU)

| Check | Result |
|---|---|
| Pilot jobs (`708f7e3f`) | S1 of GDX+VGT, COPX+DE+GDX, COPX+DE+GDX+ITB, DE+DIS+GDX+ITB+VGT; S2-CH of GDX+VGT (C19, C21, C23): these ARE the stages' official records |
| P0-DET (`b51c73ea`) | the GDX+VGT S1 job rerun under new names, batch 256: graceful stop after 2,048 fresh → "stopped" event → resume; SIGKILL of the job unit after ≥ 2 receipts → resume; SIGKILL of the gb13 server after ≥ 2 receipts → "GPU evaluator exited (SIGKILL)", the job **failed closed** (256 evaluations failed in flight, CPU-scored 0) → resume. Each reproduces the reference rows exactly. |
| Pilot check | `results/P0/pilot-check.json` sha256 `0b99af260d5585b9761e91b203fe9aac36efeca0679de264162df20a98be64ff`, **PASS** (pilotPoolsSealed, offIdentityEveryRow, foldJobsSealed, foldOffIdentity, capExitDetail (278 capped arms fired), determinismSealed, determinismIdentical, determinismInterrupted, acceptanceUnchanged, budget), committed `71d32e0f` before S1 |
| Storage re-plan (AM2) | measured 3,137 B raw / 315 B zstd per archived evaluation; `storage/plan-full-replanned.json` PASS (peak 16.15 GiB, 245.75 GiB projected to remain) |

## 5. The official campaign

| Check | Result |
|---|---|
| Completeness | sealed records: P0-DET 3, S1 112 (208 starting rows, 9,478 arms; 2,288 + 642 instrumented), S1-REF 7 (21 references, 231 arms), S2-CH 336, S2-RM 36 (every role-matched cutoff available), the pilot check, `results/chronology/chronology.json` (commit `9b8145e8`), AM3; `GPU_POLICY_PURPOSE=official-optimization $OFF status`: every stage's jobs sealed (`evidence/final/status.txt`) |
| Identity gates | every S1 and S1-REF row's OFF evidence = A03's sealed evidence field by field (store encoding; enforced in-job, nothing sealed on failure); every S2-CH and S2-RM OFF arm = A03's sealed S5-CH / S5-RM record (row incl. every close and lot, whole run, slice lots, neighbourhood); every instrument centre = its arm's detail centre. One gate stop (S2-RM, the row label; AM3); after the sealed amendment all 36 S2-RM jobs passed the unchanged gate. |
| Gate per job | 498 attestations (`research/multi-security-d1-pool/results/gpu-attestations/a04-*`: 494 jobs, 3 P0-DET resumes, the failed S2-RM attempt): purpose official-optimization, `--no-maglev`, acceptance `50f66897…` ACCEPTED, binary gb13 `376a4dc5…`, compat, device `GPU-ae5f222c…`, capability incl. `holdCap` for capped domains, topology 1–5 books, smoke, memory, host path, **28/28 parity subjects identical to the canonical CPU engine** on the job's own door |
| No CPU scoring | telemetry of 495 job directories: `cpuScored` 0, `gpuReturned` = `submitted` (3,252,903), capacity retries 0, device mismatches 0; the GPU-server kill in P0-DET failed closed (256 failed in flight) |
| Budget | ledger 3,268,515 (3,254,189 requested + 13,832 parity + 494 smoke) + the failed S2-RM attempt 3,219 = 3,271,734 ≤ 4,000,000 (upper bound 3,318,790) |
| ≤ 5 books | every job admitted by `assertWithinCap` before any door; the door log holds only 1–5-symbol doors (no 6- or 7-book door, dataset, candidate or test, CPU or GPU) |
| Data access | `results/doors.jsonl`: 685 openings, all pool doors of 1–5 symbols built from A01's verified byte prefixes: D24 436, D21 125, D23 124; 498 official (494 jobs + 3 P0-DET resumes + the failed S2-RM attempt) and 187 non-official (CPU diagnostic 119, COPX liquidity 58 incl. two one-pool test runs, report-arm exports 9, one timing probe); the latest row read is 2025-01-01T00:56Z = 2024-12-31 19:56 New York (the D24 cap); **no FULL, validation or post-2024 door**; no validation-window price parsed; the canonical files `data/<SYM>/data.csv` were not read by any A04 code path (the state snapshots hash them whole, as byte-prefix integrity checks, without parsing) |
| Storage | lowest 260.79 GiB available (warning 120, reserve 100: never reached); 494 archives compressed at close (12.63 GB → 1.10 GB), 13 full restore tests; A03's datasets read-only and unmodified; `storage/JOB_ACTIONS.jsonl` |
| Code identity | frozen code digest `c9c062df…` (191 files) until AM3; afterwards `acc8bd6b51191452…` = `results/amendments/AM3.json` (one file changed, `main.ts`); the final digest is recorded in `evidence/final/code-digest.txt` |

## 6. Report-only outputs (non-official)

| Output | Result |
|---|---|
| CPU diagnostic (`tools/multi-security-d1-pool/a04/diagnostic.ts`, purpose diagnostic) | 119 sealed records (`diagnostics/S1/` 112, `diagnostics/S1-REF/` 7; commit `4eae049f`): **9,709 of 9,709 centre arms replayed on the CPU reference and reconciled bit-exactly** to their official detail-record hashes (0 mismatches); virtual cap exits, grants/refusals by occupant, the next same-book decision after each funded cap exit, annual marked; trade exports for the predeclared subset (`diagnostics/exports/trades/`, 118 files) |
| Supplementary exports (`export_arms.ts`) | the per-category representative winners and losers (largest / smallest Δ selection robust; PROTOCOL.md §7) and every arm `REPORT.md` cites, with their OFF: 30 entries, 16 already exported by the diagnostic, 14 replayed and reconciled (0 mismatches); trades + annual CSVs (`diagnostics/exports/report-arms/`) |
| COPX liquidity (`copx_liquidity.ts`) | 4,646 replays (every arm of the 96 COPX rows), **all reconciled** with their sealed official centres (net and funded lots); `diagnostics/copx-liquidity/summary.json`, `entries-reference-rows.csv` (10,021 rows) |
| Analysis (`analyze.ts`; no evaluation) | `analysis/`: arms.csv (9,709 rows; every arm `reconciled` true), books.csv (per arm × book), rule.csv, distributions, duration, singles, capfiring, redeployment, attribution, rowbest, chronology, references, copx, tables.md; regenerated deterministically from the sealed records |

## 7. Checks at the end

| Check | Result (`evidence/final/`, 2026-12-06T20:10–20:16Z) |
|---|---|
| Stage status | `status.txt`: P0-DET 3/3, S1 112/112, S1-REF 7/7, S2-CH 336/336, S2-RM 36/36 sealed; ledger 3,268,515 of 4,000,000 |
| A04 seals | `verify-seals.txt`: 617 OK, 0 failed (`checks.json`: 617 read-only, 0 differ) |
| Code digest | `code-digest.txt`: `acc8bd6b51191452948c681b62a226a5b21728dd912c939bdb74327b97f927fc` (191 files) = AM3's sealed digest |
| A04 targeted tests | `a04-tests.txt`: 8/8 pass |
| Acceptance | `verify-acceptance.txt`: `verify-acceptance.sh --expect-record-sha256 50f66897… --binary research/gpu-phase13/build/gb13 --rebuild --device`: **VERIFIED, 19/19 PASS** (record = pin, pinned groups, 75 evidence files, reproducible rebuild = `376a4dc5…`, device) |
| Sealed-file modes | `seal-protect-check.txt`: exit 0; 1,670 protected, 0 restored, 0 content differences (the 11 absent and 43 untracked entries are another study's `.cache/vg-d1-growth-joint` files, identical to the start state) |
| Prior records | `evidence/state/final/`: A01 seals 242/242 and A03 seals 659/659 OK and read-only; checksums A01 1,253 + 35 external, A02 120, A03 4,196 OK; A03's counts unchanged; frozen identities unchanged; record `50f66897…` = out-of-band pin `acceptance-gpu-phase13-50f66897.json`; gb13 = its preserved copy |
| Final checks | `checks.json` (`tools/multi-security-d1-pool/a04/final_checks.py`): doors, attestations (498: purpose, record, binary, device, parity 28/28), telemetry (CPU-scored 0), ledger, storage (494 archives compressed, none left uncompressed; lowest 260.79 GiB), seals |
| Logs | every run log copied to `evidence/logs/*.log.txt` (25 files, 520 KB; no credential or personal identifier) |
| Repository suite | not run in A04 (the brief's data rule: only the Phase 13 sandbox classification, §2); **no full-suite pass is claimed** |

## 8. Disclosures

- **AM3 — an identity-gate stop and a sealed code amendment.** The first S2-RM job stopped at its OFF = A03 gate on the
  row label only (every numeric block identical); the closure change (one file) was sealed before any official stage
  continued (`results/amendments/AM3.json` sha256 `5fe7dd170964ada6ce31c8e4c3199fa4c23af779b3e68f99a2a38edc4a0f2adc`); the
  rerun passed the unchanged gate. The failed attempt is preserved (`results/superseded/S2RM-attempt-1/`), its 3,190
  evaluations counted in the budget statement (§5).
- **AM1, AM2** (operational and storage; no rule or code change) — `AMENDMENTS.md`.
- **Ledger time field:** `evalSeconds` is 0 in every ledger line (AM2); evaluation time is taken from the sealed records.
- **GPU attestations** were not committed by the chain; committed with AM3 (`26587375`) and at the close.
- **Non-official door openings** (all D24 training doors; logged): the CPU diagnostic, the COPX liquidity diagnostic, its
  one-pool test run, and a timing probe (2026-12-06T19:26:45Z, three CPU replays of COPX+DE+DIS+GDX+ITB, no record).
- **Held-out data:** no access. A03's disclosure (two held-out timestamp accesses during its vintage verification) is
  preserved unchanged in `assignment03/results/data-access-disclosures.jsonl`; A04 prevented its mechanism (DP2, no
  all-studies preflight, bounded door readers, the training-only sandbox for every engineering data read).
- **Diagnostic coverage:** the CPU diagnostic lacked two PROTOCOL.md §7 items (per-category winners/losers exports; COPX
  fill-minute liquidity); both were added as separate reconciled non-official tools (§6). No sealed record changed.
- **Not a full-suite pass:** see §2.
