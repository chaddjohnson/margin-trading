# MSD1-A03 — verification evidence

Everything below ran on Apollo on 2026-12-05 (UTC) in the main checkout `/home/chad/projects/margin-trading`. Exact commands
are in `RUN_COMMANDS.md`; raw outputs are under `evidence/` and `results/` (git-ignored run logs under `cache/logs/`, key
logs copied to `evidence/logs/` as `.log.txt`).

## 1. The brief and the starting state

| Check | Result |
|---|---|
| Brief read in full | 107 lines (106 newlines), 25,834 bytes, sha256 `827f9c41ae67007103f70a85742bfb6d113007025a5c4db0ae95f770d6b90322`, ending with §7 "Stop conditions … before authorizing the next assignment." Copied to `brief/BRIEF.md`. |
| Start state (`evidence/state/start/`, 15:26:51Z) | branch `research/multi-security-d1-pool` HEAD `552e4460` = origin; `main` = `origin/main` = `b047017c`; local `cleanup/storage-2026-12-05` `0a495763` (not on origin); worktrees: the main checkout + the two locked Strategy Lab release worktrees (untouched); untracked study folders of other branches (untouched); processes: only the live Strategy Lab service; `/` 322,273,247,232 B available (300.14 GiB); GPU RTX 5090 `GPU-ae5f222c…` idle (763 MiB); acceptance `16ca0f29…` = its out-of-band pin; gb12 `0b5828e7…` (both copies); data pins OK (hash-only); A01 seals 242/242 (0444); checksums A01 1,253 + 35 external, A02 120: all OK. |

## 2. Repository and storage prerequisites (S0)

| Item | Evidence | Result |
|---|---|---|
| Maintenance branch push | secret/size scan of the 130 files (all under `docs/storage-cleanup/2026-12-05/`, largest 242 KB, 1.55 MB total; no key, token, email, `.env` or price row); `git push origin cleanup/storage-2026-12-05` (new branch, no force) | origin = `0a495763` (`git ls-remote` equal) |
| Storage helper and policy on `main` | isolated branch `maintenance/storage-policy-2026-12-05` = `236e918f` (parent `b047017c`): `tools/storage/storage_preflight.py` + 11 tests (moved; docstring paths only), `docs/research/STORAGE_POLICY.md`, pointers in `docs/gpu/README.md` §4c, `docs/research/STUDY_PROTOCOL_TEMPLATE.md` §13/§14, `docs/claude/context-recovery.md` §4 | 11/11 tests pass from a fresh export of `main`'s tree; `git diff --check` clean. **No npm script**: the script census is in `src/gpu-backend/tests/policy.test.ts`, pinned by the Phase 12 record (`policy.files[16]`); registering a utility there would make the record STALE. The optimization standard is unchanged. |
| Vintages on `main` | isolated branch `data/msd1-vintages-2026-12-05` = `a0954345`: one vintage each for COPX, DE, DIS, ITB, IYT from recorded metadata (`evidence/main-integration/vintages-registration.json`): A01's `DATA_AUDIT.json` canonical record and the import's `dataset-report.json` agree; the current files equal them (size + sha256, hash only); `latestCompleteSession` 2026-10-30 derived from the recorded last row ≥ the 16:00 New York close of 2026-10-30 (not an early close in `src/lib/calendar.ts`) and no missing session | `verifyVintages` on the candidate registry: 15/15 byte prefixes, each latest vintage the whole file (`evidence/main-integration/vintages-verify.json`). See disclosure D1. |
| Merge into `main`, push | temporary index + `commit-tree` (no checkout): `acfe49aa` (merge storage), `09629c17` (merge vintages); `git push origin main:main` | fast-forward `b047017c..09629c17`; `git ls-remote` equal. No research artifact on `main`. |
| Seal-mode repair | `tools/gpu-phase5/seal-protect.ts --check` → exactly the 12 files of Maintenance VERIFY §3 writable with verified content; independent re-hash against each study's latest seal 12/12; `lsof` none open; `--apply` | 12 restored to 0444; sha256 identical before/after; `--check` exit 0 (1,667 protected, 0 writable, 0 differ); after the study merge again exit 0 (`evidence/seal-repair/`). Git does not keep the read-only bit: documented in `docs/research/STORAGE_POLICY.md` §7 and `docs/claude/context-recovery.md` §4 (post-checkout/merge reminder). |
| Merge `main` into the study | `git merge --no-ff main` → `1779cb6c` (7 files from `main`; no study file changed) | A01 seals 242/242, checksums 1,253 + 35 + 120 OK, frozen identities unchanged (`evidence/state/after-merge/`); `verify-acceptance.sh --rebuild --device`: **VERIFIED, 19/19 PASS** (record = pin, 108 CPU + 7 CUDA + 12 host + 29 policy files to their pins, evaluation digest, 65 evidence files, source revision `7ab3df15` an ancestor, reproducible rebuild = `0b5828e7…`, device `GPU-ae5f222c…`; `evidence/phase12/`) |
| Storage | `df -B1 /` | 300.14 GiB at the start; see §6 for the campaign |

## 3. Protocol, adoption and freeze (S1)

| Check | Result |
|---|---|
| Standard | 5.0.0 `68487de7…` (current = A01/A02's pin; no migration), read in full (completed 15:23:52Z) |
| Preflight | `npm run research-preflight -- --study research/multi-security-d1-pool/assignment03`: PASS (scope continuation; acceptance ACCEPTED, `0b5828e7…`, `GPU-ae5f222c…`); `--all`: 36 PASS, 0 FAIL |
| Code checks before the freeze | A03 tests 16/16 (`src/multi-security-d1-pool-a03/tests/a03.test.ts`); `tsc --noEmit` 0 errors; eslint 0 errors/0 warnings on A03 code; the merge-gate policy tests `src/gpu-backend/tests/policy.test.ts` 11/11 (the new npm script `msd1-a03` goes through `officialRunner.ts` with `--no-maglev`; the entrypoint audit is clean) |
| Pre-freeze CPU reference (non-official) | 21/21 frozen candidates as one-book pools with A01's own rows reproduce A01's sealed C24 evidence through the A03 pipeline; the pool pipeline ran only on a synthetic door; the compressor tested on a CPU archive (`evidence/pre-freeze/`) |
| Freeze | `results/protocol-freeze.json` sha256 `e46c06f9192f07c3c85cdd0643b91e210a119b38a09cdbe5cfc82ec673e8e712`, sealed 16:04:26Z at HEAD `67880a8a`, committed `241c1524` **before any official evaluation**: protocol `c7212ad6…`, code digest `4ddef046fda31ad0…` (182 files), inputs, seeds (units `e534e080…`), 582 jobs, budget upper bound 6,012,454 of 18,000,000, the pilot storage plan |

## 4. Pilot (S2): official GPU

| Check | Result |
|---|---|
| P0-EQ (7 jobs) | the 21 frozen candidates as one-book pools with A01's own rows on the official GPU: **21/21** equal to A01's sealed C24 evidence (centre net, DD, lots exactly; envelope ≤ 1e-9 relative; selection and confirmation robust/median/p10/p90 DD exactly; unrounded confirmation p10 and envelope p90s ≤ 1e-9; Q1–Q6 and qualification equal) |
| P0-DET (4 jobs) | every rerun as a NEW job reproduces its P0-PL record exactly (evidence JSON identical): `plain` (4 books, batch 8,192); `stop` (5 books, batch 128: EvalLab graceful stop after 256 fresh → "stopped" event → `--resume`); `unitkill` (2 books, batch 128: SIGKILL of the job unit at 2 receipts → resume); `serverkill` (3 books, batch 128: SIGKILL of gb12 at 2 receipts → "GPU evaluator exited (SIGKILL)", the job **failed closed**, CPU-scored 0, 128 failed in flight → resume). Batch 128 vs 8,192 gave identical results. |
| Pilot check | `results/P0/pilot-check.json` PASS (sealed, committed `db4e87d4`) before S3 |
| Measured | archives 2,212–2,246 B/evaluation (1–2 books), 4,319–4,326 (3–5 books); zstd 0.07–0.12 with a restore test per batch; D24 pool datasets 17.9 MB (COPX) and 24.8–42.5 MB per other book |
| Storage re-plan | `storage/plan-full.json`: PASS, peak 76.3 GiB, 223.14 GiB would remain (reserve 100 GiB) |

## 5. The official campaign (S3–S5)

| Check | Result |
|---|---|
| Completeness | sealed records: P0-EQ 7, P0-PL 4, P0-DET 4, S3 112, S3-REF 7, S4 112 (9,072 configurations, 9,072 distinct identities), S5-CH 336, S5-RM 36, S5-TIE 24, S5-SENS 13 (12 shortlisted + the size-2 COPX reference); `results/selection/selection.json` (commit `d408ad72`, before any S5-RM/TIE/SENS job); `results/chronology/chronology.json` (commit `71857c75`). `npm run msd1-a03 -- verify`: **659 A03 seals OK** (sha256 and 0444). |
| Gate per job | 658 attestations for 655 jobs (`research/multi-security-d1-pool/results/gpu-attestations/a03-*`; the three interrupted P0-DET jobs have two): purpose, runtime (`--no-maglev`), acceptance ACCEPTED, pins, source, job, binary, compat, device = `nvidia-smi`, no test hooks, capability, topology (1–5 books, accepted), smoke, memory, host path, **28/28 parity subjects identical to the canonical CPU engine** on the job's own door |
| No CPU scoring | every telemetry sample: `cpuScored` 0; the GPU-server kill in P0-DET failed closed |
| Budget | ledger: 5,993,275 requested + 18,340 parity subjects + 655 smoke = **6,012,270 ≤ 18,000,000** (frozen upper bound 6,012,454); fresh 5,992,366; archive hits 896 (resumes) |
| Cap ≤ 5 books | every job admitted by `admitPool`/`assertWithinCap` before any door; door log `results/doors.jsonl` holds only 1–5-symbol pool doors of D21, D23, D24 (A03 never built a 6- or 7-book door, dataset or candidate) |
| Data access | every opening logged in `results/doors.jsonl`: 716 openings (658 official jobs, 37 diagnostic exports, 21 pre-freeze CPU reference), all pool doors of 1–5 symbols on D21 (124), D23 (124) or D24 (468) built from A01's verified prefixes; the latest row read is 2025-01-01T00:56Z = 2024-12-31 19:56 New York (the D24 cap is 2025-01-01 05:00Z); no FULL or validation door; no validation-window price parsed |
| Storage | `monitor` between steps: lowest 264.9 GiB available (warning 120, reserve 100: never reached); 655 archives compressed at close (23.57 → 2.31 GiB, ratio 0.098), each with streamed-decompression equality and 16 full restore tests (integrity_check, row counts, the Store consumer digest) — `storage/JOB_ACTIONS.jsonl`; 343 shared datasets 35.1 GB |
| Code identity | the A03 code digest at the end = the frozen `4ddef046fda31ad0…` (`evidence/final/code-digest.txt`); no code amendment; `AMENDMENTS.md`: none |

## 6. Report-only outputs

| Check | Result |
|---|---|
| Exports | `tools/multi-security-d1-pool/a03/exports.ts` (CPU canonical replays, purpose diagnostic, D24 only): **37/37 reconciled exactly** with their sealed GPU centres (net, realized, unrealized, DD, lots, funded-lot signature) — shortlist selections and primary-only, category/size references, VGT+GDX, the COPX references, the 7 one-book primaries (`results/exports/index.json`) |
| Analysis | `tools/multi-security-d1-pool/a03/analyze.ts` reads sealed records only; `report_tables.py` renders REPORT.md's 19 tables from `results/analysis/`. Every narrative number of REPORT.md and SUMMARY.md was checked against these outputs; corrections made while drafting are listed in D3 |

## 7. Tests and checks at the end (targeted; no held-out data)

| Suite / check | Result |
|---|---|
| A03 tests `src/multi-security-d1-pool-a03/tests/` | **16/16**: 112 pools and categories, 9,072 distinct configurations, the cap and refusals (0/6/7, duplicates, unknown, tie order) **before any door read** (nothing logged), doors end before 2025, the A02 mapping, the instrument = A01's neighbourhood (105 families), Latin-hypercube stratification and seed independence, common random numbers, tie orders as identity, fold role holders, selection and advancement rules, the chronological verdict, Q6 and token participation, the job map and budget, the acceptance identity |
| A02 tests (24), A01 tests (20) | 24/24, 20/20 |
| Policy merge gate `src/gpu-backend/tests/policy.test.ts` | 11/11 (the `msd1-a03` npm script goes through `officialRunner.ts` with `--no-maglev`; entrypoint audit clean) |
| Storage helper `tools/storage/` | 11/11 |
| `tsc --noEmit` / eslint (A03 code and tools) | 0 errors / 0 problems |
| Preflight | A03 PASS; `--all` 36 PASS, 0 FAIL |
| Seal modes | `seal-protect --check` exit 0 |
| Acceptance | `verify-acceptance.sh --device` VERIFIED (18/18; the rebuild was verified in S0) |
| A01/A02 identities | A01 seals 242/242 (0444), checksums 1,253 + 35 + 120 OK, data pins OK, frozen identities unchanged (`evidence/state/end/`) |
| **Not run** | the full `npm test` and `src/data-partition/tests/datasets.test.ts`: they read rows of the held-out window (whole-file regression suites; the vintage test reads the row after each earlier VGT/GDX vintage); no file they cover outside A03's code changed except the vintage registry, which was verified hash-only (§2) |

## 8. Disclosures

- **D1 (data access, S0.4):** the project's `verifyVintages`, run on the candidate registry, read the first row after each of
  the 8 earlier VGT/GDX vintages to report its timestamp; 2 of those rows (2026-10-14) lie in the sealed window. Only the
  timestamp field was extracted; nothing was printed, stored or used; it happened before the A03 protocol existed
  (`results/data-access-disclosures.jsonl`). The mandatory preflight's `dataPins` check reads the row after each 2026-10-23
  pin (dated 2026-10-26, outside this study's windows) the same way, as in A01/A02.
- **D2 (pre-freeze CPU reference):** non-official CPU replays of the 21 frozen candidates (one-book) reproduced A01's sealed
  values before the freeze; the pool pipeline was dry-run only on a synthetic door. No pooled real-data outcome existed
  before the freeze.
- **D3 (drafting corrections):** the first draft of REPORT.md overstated four ranges, which were corrected before
  publication: the primary-only shortfall of the shortlist ($8.7k–$102.5k), COPX's booked share (9–37 %) and removal cost
  ($26k–$149k for the shortlist), the VGT-removal count (3 of 6), the 20/50 bps ranges and the share of COPX entries above the
  minute volume (67–90 %); the token-member count is 4 selections.
- **D4:** the interruption logs `evidence/logs/p0-det-stop.log.txt` and `p0-det-serverkill.log.txt` contain the intended
  stop and failure; the same jobs then resumed and reproduced P0-PL exactly.
- **D5:** the S5-SENS "COPX uniform 20 bps" arm equals the "cost 20 bps" stress (identical options), so 13 of 239 requested
  items were served once (226 fresh).
- **D6:** non-monotonic stress responses (a cost increase raising a pool's net) are real outcomes of the accepted allocator
  (a changed exit changes which book is funded next), not errors: the stress records are sealed GPU evaluations.
