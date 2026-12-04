# VERIFICATION — brief requirements and how each was verified

Brief: `BRIEF.md` (sha256 `70438ffad737a208e2adbae1b5679926ab3c1c5723e744fdbe39916cdc2ad756`, 161 lines, read in full
through §10 and the definition of done). Acceptance: `config/gpu-backend/acceptance.json` sha256
`16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` (GPU Phase 12, 70 gates PASS, 65 evidence files), binary gb12 `0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43`.

## 1. Requirements

| Brief requirement | Verified by | Result |
|---|---|---|
| §1 Up to five distinct D1 securities in one shared-capital pool; four the minimum; five preferred | `poolCapability` maxBooks 5, sizes [1…5]; PA (every size, every five-book slot funded); PM (five-book mini-optimization); A6 p1 (five-book reliability); CAPACITY_DECISION.md | **five accepted** |
| §1 Every book independently supports every accepted D1 feature, including the Phase 11 emergency policy OFF / fixed / searchable | PA coverage checks (every family, every exit class, every option set; heterogeneous policies), PB (all 12 book slots), PM (OFF / fixed / searchable per book), E3 (refusals) | pass |
| §1, §3 One shared CUDA D1 implementation; no duplicate trading rules | `d1Book` called by both `d1Kernel` and `d1PoolKernel`; one `poolCore` template for both allocators (REPORT §2.1; `docs/gpu/D1_POOLS.md` §2); A1 and PA on the same binary | pass |
| §1, §3 Legacy path and its performance preserved | A1 (209,773 subjects), A2, A3, A4, R1–R4, EM1, PO; P2 legacy before / after (REPORT §3) | pass; end to end −1.1 % … +0.2 % evaluations/s, device kernel time +0.6 … +0.9 % (within the runs' 0.5–3.3 % wall range) |
| §1 TypeScript CPU engine authoritative | the CPU reference was never changed to agree with the GPU; the legacy `runPool` and the sealed emergency files byte-identical (S1) | pass |
| §2 Baseline verified before changing anything; next unused identifiers | `evidence/baseline/` (verify-acceptance VERIFIED, legacy benchmark before edits); protocol v6, bit 41, statuses 54–55, dataset v3 checked on every branch | pass |
| §2 Isolated worktree from `origin/main`; the main checkout never switched, written or merged into | worktree `/home/chad/.local/share/margin-trading-worktrees/gpu-d1-pools-5`; main checkout still `research/multi-security-d1-pool` `e96ec5ca` with its own untracked folders | pass |
| §2 No market data downloaded or appended; ≥ 40 GiB free | data read only through the read-only sandbox (`tools/n-emergency/sandbox.sh`); no `datasets append` run; lowest free space observed 111 GiB | pass |
| §3 Design committed before invasive edits; bounded vs specialized compared | `5882fb9d` (DESIGN.md); CAPACITY_DECISION.md (+8.3 % at most for specialization, below the 10 % rule) | pass |
| §4 Sealed files byte-for-byte; N/emergency unchanged; default OFF | S1; EM1; no study, phenotype or registry changed (`git diff` touches no research file outside `research/gpu-phase12/`) | pass |
| §5 Incremental gates: N-book CPU reference and overlap first; 3/4 then 5; capacity decision before the freeze | stages 2–6 of WORK_RECOVERY.md; `00656f6d` before `e24275ab` | pass |
| §6 Benchmarks: kernel and end-to-end throughput, CPU reference and matched speedup, VRAM, RSS, clocks, registers, local memory, occupancy, batch and worker sensitivity, concurrency, sustained, duration estimates | REPORT §3 (P2 raw JSON, cuobjdump; `ncu` unavailable — stated) | measured |
| §7 Official integration (`openOfficialGpuSession` → `GpuPool` → `EvalLab`), explicit capability, reachable-domain derivation, fail closed | E3 pool group; E4 T28–T31; the post-record live gates for 3, 4 and 5 books (§2) | pass: five-book search and fixed, four-book search, three-book OFF gates open; wrong purpose and Maglev refused |
| §7 API example with mixed fixed and searchable policies across four and five actual book IDs; illustrative next-study adapter | `docs/gpu/examples/d1-pool-adoption.example.ts`, `msd1-pool-adapter.example.ts` (outputs in `evidence/docs-example/`); post-record live gates | pass |
| §8.1–§8.3 Parity, fail-closed and engineering tests | TEST_COVERAGE.md; gates A1, PA, PB, PD, PO, R1–R4, A3, A4, A4-EM, PM, Q1–Q3, EM1, EM2, A5, A6, E3, E4 | pass |
| §8 A mismatch: evidence preserved and the first divergent field identified before repair | A1 (`results/superseded/parity-attempt-1/`, the lot excursion fields) | done |
| §8.3 Negative and tamper suites rerun against the final pins after any amendment | E3 140/140 and E4 31/31 at the final pins (attempt 4, after A3) | pass |
| §9 Full acceptance on the committed final tree; record with explicit capability; independent pin; independent verification with rebuild and device | the record; `results/post-record/verify-acceptance.txt`; the out-of-band pin | ACCEPTED (70 gates, 65 evidence files); VERIFIED with rebuild and device; pin `acceptance-gpu-phase12-16ca0f29.json` 0444 + `pins.jsonl` |
| §9 Merge into `main` after rechecking the remote, worktrees and jobs; final `main` verified; pushed without force | §3 below | merged `e3d12f17`, fast-forward push, VERIFIED |
| §9 Optional trial merge into the research branch, isolated | `git merge-tree --write-tree` (no checkout, no ref changed) | clean, 0 conflicts; not performed on the branch (not authorized) |
| §9 No Strategy Lab deployment needed | no file under `apps/` changed; E7, E9 | no UI change |
| §10 Report, adoption guide, capability matrix, ZIP with START_HERE and checksums, cleanup | this directory; `docs/gpu/D1_POOLS.md`; the ZIP (checksums verified from a fresh extraction; `WORK_RECOVERY.md`); archives preserved and restore-verified, the worktree removed (REPORT §8) | done |

## 2. Post-record checks (on the feature branch, record in force; `research/gpu-phase12/results/post-record/`)

Command: `scripts/post-record.sh 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d research/gpu-phase12/results/post-record`
(2026-12-04T23:33Z–23:41Z, record commit `4da50bfa`, the worktree's dataset cache a local directory). Every step in the
read-only data sandbox; each output ends with its exit code.

| Check | Output | Result |
|---|---|---|
| Record-in-force tests (policy / merge gate, enforcement, emergency, pools; serial) | `record-in-force-tests.txt` | 60/60 pass (the merge gate and the independent re-verification now pass) |
| `verify-acceptance.sh --expect-record-sha256 … --binary research/gpu-phase12/build/gb12 --rebuild --device` | `verify-acceptance.txt` | VERIFIED: the out-of-band pin; CPU 108, CUDA 7, host 12, policy 29 pinned files and group digests; 65 evidence files; source revision an ancestor; pinned files committed and unchanged; binary sha256; reproducible rebuild from the pinned sources; device |
| Live official gate, legacy topology (pilot domain), D24 | `official-gate-D24.txt` | GATE OPEN, parity 18/18 |
| Live official gate, emergency search domain, D24 | `official-gate-emergency-search-D24.txt` | GATE OPEN, parity 33/33 |
| Live official gate, five books GDX, VGT, COPX, ITB, IYT, every policy searchable | `official-gate-pool5-search-D24.txt` | GATE OPEN, parity 28/28 (domain hash `1e837f46…`, 5.7e156 candidates) |
| Live official gate, the same five books, N/emergency's policy FIXED | `official-gate-pool5-fixed-D24.txt` | GATE OPEN, parity 28/28 (`c5180221…`) |
| Live official gate, four books DE, DIS, GDX, VGT, searchable | `official-gate-pool4-search-D24.txt` | GATE OPEN, parity 28/28 (`d9faf382…`) |
| Live official gate, three books COPX, ITB, IYT, emergency OFF | `official-gate-pool3-off-D24.txt` | GATE OPEN, parity 28/28 (`4de1c403…`) |
| Refusal: purpose `diagnostic` | `official-gate-pool-wrong-purpose.txt` | REFUSED, exit 3 (preflight-purpose) |
| Refusal: a process without `--no-maglev` | `official-gate-pool-maglev.txt` | REFUSED, exit 3 (preflight-runtime) |
| Every study's standard preflight (`src/research-standard/main.ts --all`) | `preflight-all.txt` | 35/35 PASS (34 at the base commit + `research/gpu-phase12`; before the record 5 were stale-blocked by design) |
| `npm test` with the record in force (contained unit) | `npm-test-after-record.tap.txt` | 2,018 tests: 2,014 pass, 0 fail, 4 skipped |

Each gate is a preflight job (`research/gpu-phase12/results/jobs/preflight-*`, attestation in `results/gpu-attestations/`):
it evaluates only the precommitted parity subjects, never a search candidate.

## 3. Final `main`

- `origin/main` before the merge: `53568e1e3d61a0a12e59629427c7459dfb958c31` (= local `main`, checked with `git ls-remote`
  immediately before the merge and again before the push).
- Feature branch pushed first: `feature/gpu-d1-pools-5` = `9e7dbc9ba18aedbb7a68ef0a456a40d8f65a304f` (ls-remote equal).
- Merge: `e3d12f17160e9a7426fd622619cda9567f79b616`, `--no-ff` (parents `53568e1e`, `9e7dbc9b`), tree identical to the
  verified feature tree. Pushed as a fast-forward `53568e1e..e3d12f17`; `git ls-remote origin refs/heads/main` =
  `e3d12f17…`.
- Independent acceptance on the merged commit (`research/gpu-phase12/results/final-main/`): `verify-acceptance.sh
  --expect-record-sha256 16ca0f29… --binary research/gpu-phase12/build/gb12 --rebuild --device` **VERIFIED**; record-in-force
  tests 60/60; the live official gate open for the legacy pilot domain (18/18 parity subjects), five books with
  N/emergency's policy fixed (28/28) and four books searchable (28/28); `research-preflight` of `research/gpu-phase12` PASS.
- Trial merge into `research/multi-security-d1-pool` (`git merge-tree --write-tree`, isolated): clean, 0 conflicts, no
  file of that study changed (`results/final-main/trial-merge-research-branch.txt`).
- Later commits on `main` (evidence, documentation, closing checkpoint) touch no pinned file; the final `main` is
  re-verified after the last one (`WORK_RECOVERY.md`).
