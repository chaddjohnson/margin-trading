# Maintenance 01 — verification (2026-12-05, apollo)

All commands ran from `/home/chad/projects/margin-trading`. The raw outputs are in `verify/pre/` and `verify/post/`,
from `bash docs/storage-cleanup/2026-12-05/tools/checks.sh pre|post`. Pre ran 13:57:23Z, before any action; post ran
14:47:33Z, after the last batch. Times are UTC.

## 1. The brief

The brief is `/home/chad/.claude/uploads/0225f7f7-e3bd-4922-9aa9-15149a02bcdf/307f86e2-D1_Multi_Security_Maintenance_01_Disk_Cleanup.md`:
130 lines, 21,923 bytes, sha256 `d4e85939aafafc83f66d210064e60656d1046cbb605fa8fca49740cca7d007ce`. It was read in full,
and its final section, §7 "Deliverables and stopping point", ends with "…before authorizing the next trading research
assignment." Nothing was truncated.

## 2. Filesystem

| | Pre (13:57:23Z) | Post (14:47:33Z) | Change |
|---|---:|---:|---:|
| `/` available (`df -B1`) | 172,653,240,320 B = **160.80 GiB** | 322,288,742,400 B = **300.15 GiB** | **+149,635,502,080 B = +139.36 GiB** |
| `/` used | 853,455,581,184 B (794.84 GiB, 84 %) | 703,820,079,104 B (655.48 GiB, 69 %) | −139.36 GiB |
| Inodes used | 696,122 (2 %) | 696,261 (2 %) | +139 (84 new `.zst` files, records) |
| Project (`du -x -s -B1`) | 721,558,892,544 B | 571,932,573,696 B | −149,626,318,848 B = −139.35 GiB |

- **Reconciliation.** The action ledger's own `statvfs` figures: 158,805,512,192 B freed by the 86 removals, minus
  9,167,839,232 B allocated by the 84 `.zst` archives kept, gives **149,637,672,960 B net**. The measured `df` gain over
  the window is 149,635,502,080 B. The 2.2 MB difference is this task's own records and listings plus unrelated
  concurrent writes. No hard link, reflink or sparse file held space back: the inventory found 0 hard links and 0
  sparse files.
- **Peak temporary use.**
  - One `.zst.partial` at a time (the largest was 0.55 GB).
  - One scratch restore at a time. The largest was Z1's 9.40 GiB representative, at 14:03–14:05Z, when 161.86 GiB was
    available.
  - The lowest available at any point was **160.80 GiB**, at the start: 60.8 GiB above the 100 GiB reserve. The space
    guard re-checked before every archive and every restore test.
- **Final margin above the reserve:** 200.15 GiB.

## 3. Protected identities: byte-identical outputs before and after

| Check | Command / file | Result (pre = post) |
|---|---|---|
| GPU Phase 12 record = its out-of-band pin | `cmp config/gpu-backend/acceptance.json ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json` | equal; sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` |
| Independent verifier (documented non-rebuilding mode) | `tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f29… --binary research/gpu-phase12/build/gb12 --device` | **VERIFIED**, 18 PASS lines (pins, digests, 65 evidence files, ancestry, binary sha256, device `GPU-ae5f222c…`); output identical pre/post |
| gb12, both copies | `sha256sum research/gpu-phase12/build/gb12 ~/.local/share/margin-trading-gpu/evidence/gpu-phase12/gb12` | both `0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43` |
| Phase 12 preserved evidence bundles | `sha256sum -c BUNDLES.sha256` (in the evidence directory) | jobs and raw-large bundles OK |
| Acceptance pins of Phases 3, 5–12 | `sha256sum ~/.local/share/margin-trading-gpu/acceptance-pins/*` | 10 files, identical |
| Research preflight | `npm run research-preflight -- --study research/multi-security-d1-pool`; `-- --all` | PASS; **36 PASS, 0 FAIL** (identical lines) |
| A01 handoff ZIP | sha256 | `eaf8acc57fafed359be879a6411cb7eb3937a585a5adc1b8e54ece0199658e46` (as the brief states) |
| A02 handoff ZIP | sha256 | `3f023711699577929202d2ccee49db8fadeaf5eb14d903ebd5f9b13c45d31bdb` (as the brief states) |
| A01 checksums | `sha256sum -c research/multi-security-d1-pool/CHECKSUMS.sha256`; the external list | 1,253 OK; 35 external OK |
| A02 checksums | `sha256sum -c research/multi-security-d1-pool/assignment02/CHECKSUMS.sha256` | 120 OK |
| MSD1 frozen inputs | sha256 of `frozen_candidates.json`, `data/DOOR_PINS.json`, `storage/JOB_ACTIONS.jsonl`, both CHECKSUMS files | identical |
| MSD1 compressed job archives (A01) | every `.zst` in `storage/JOB_ACTIONS.jsonl`: sha256, size, original absent | **140/140 OK** |
| MSD1 data doors | `sha256sum research/multi-security-d1-pool/cache/doors/*` | identical (left in place) |
| Canonical data pins (no price parsed) | `python3 -I tools/multi-security-d1-pool/a02/data_check.py` (A02's hash-only tool) | identical JSON; 7 symbols match A01's sizes and sha256 |
| Earlier cleanups | the 2026-11-21 ARCHIVE_MANIFEST: 78 compressed archives and 6 quarantine bundles present with their recorded sizes | 84/84 OK |
| Sealed-file census | `node --no-maglev … tools/gpu-phase5/seal-protect.ts --check --out …` | 1,721 sealed, 1,655 protected, 0 content differs, 11 absent, 43 git-ignored pilot files; per-file rows identical |
| Git | `git ls-files -s \| sha256sum`; `git for-each-ref`; stash; worktrees; remotes; hooks | index digest `d2f50b41…` identical; 155 refs identical; stash empty; 3 worktrees, 2 of them the locked Strategy Lab releases, unchanged; HEAD `552e4460` on `research/multi-security-d1-pool` |
| Working tree | `git status --short`, every worktree | identical apart from this task's `docs/storage-cleanup/2026-12-05/` (§6) |
| Strategy Lab (live) | `systemctl --user show strategy-lab.service`; `GET /` and `/api/health` | active, same PID 1394564 and start time; HTTP 200; `ok: true`, 0 active runs |

**Pre-existing finding (not caused or changed by this task).** `seal-protect --check` exits 1 both pre and post: 12
sealed files have mode 0664 while their content matches the seal.
- Files: `research/d1-gdx-emergency-protection/results/{engineering/gates.json, final/MANIFEST.json, final/vintage.json, freeze/development-freeze.json, validation/authorization.json, validation/validation-record.json}`,
  `research/gpu-phase11/results/{dataset-identity,final-binary,protocol-freeze}.json` and
  `research/gpu-phase12/results/{dataset-identity,final-binary,protocol-freeze}.json`.
- Cause: they arrived through Git checkouts or merges, which create 0664 files.
- I left them unchanged because changing sealed records is out of scope. Restoring 0444 with `seal-protect.ts --apply`
  is proposed in NEXT.md §3.

## 4. Every change is explained

`python3 -I docs/storage-cleanup/2026-12-05/tools/fingerprint-diff.py` compares the full listings of every project
file before and after (path, class, bytes, allocated, mtime, nlink, inode; 81,099 → 81,198 files). Result
`verify/post/fingerprint-diff.json`:

- **86 expected removals:** the 84 archives and the 2 duplicates named by `z-removed` / `d-removed` events.
- **84 expected publications:** `.zst` files at the sizes recorded by `z-verified`.
- **73 maintenance-owned files.**
- **0 unexplained changes**, and 0 changes under the live service's `state/strategy-lab/`.
- No expected removal remains, and no expected publication is missing.

## 5. The archives and duplicates themselves

- **84 archives** (Z1–Z6; `ACTIONS.jsonl` `z-verified`). Each archive passed these checks, in order:
  - the dry-run identity re-check (size, mtime, ctime, inode, link count, device, Git-ignored, sidecars, WAL empty, no
    journal, no open handle via `lsof`, job terminal event `job-end` or the deliberate `stop-after` of resume tests);
  - `PRAGMA quick_check` through a read-only immutable URI, plus every table's row count;
  - the sha256 taken in the single read that fed zstd (`-3 -T8`);
  - `zstd -t`;
  - a streamed decompression whose sha256 and byte count equal the original's;
  - the source unchanged during the operation;
  - no-overwrite publication with `link(2)`, then the original removed only after a final re-check (unchanged,
    unopened, `.zst` sha256 re-verified).
  Ratios ranged 0.0417–0.0846, 0.0619 overall. Post-check: `sha256sum -c ARCHIVES.sha256` gives 84/84 OK.
- **Restore tests** (one representative per batch; `z-restore-test`). Each restored into `.cache/storage-cleanup-2026-12-05/scratch/restore-test/`
  and was then removed by exact path. Every test checked:
  - sha256 and bytes equal to the original;
  - the full `PRAGMA integrity_check` returning `ok`;
  - every table's row count equal;
  - mode and mtime restored;
  - **consumer readability:** the archive read through the project's own `Store` (read-only), recomputing the archive
    digest, which must equal the phase's committed `archive-digest.json`.

| Batch | Representative | Size | Consumer digest |
|---|---|---:|---|
| Z1 | Phase 3 `final-a2-r1` (2,196,920 rows) | 9.40 GiB | equal |
| Z2 | Phase 4 `final-a3-r1` | 5.38 GiB | equal |
| Z3 | Phase 2 `g7/cpu` | 0.14 GiB | **1st test FAILED, diagnosed, 2nd PASS** (below) |
| Z4 | Phase 5 `final-mini-resume` | 0.14 GiB | equal |
| Z5 | Phase 6 `c3-a3` | 5.38 GiB | equal |
| Z6 | Phase 7 `mini-risk-cpu` (WAL-mode archive) | 0.14 GiB | equal |

- **Disclosure: the Z3 restore-test failure.**
  - At 14:24:16Z the first Z3 restore test failed, and the chain stopped fail-safe. Before stopping it had compressed,
    verified and removed three Z3 archives: `a3-qualify/C19`, `mini-opt/a3-C19-broad1-run1` and
    `mini-opt/a3-C19-broad1`. The representative itself was not removed.
  - The restored bytes were identical to the original: sha256 `ce84715c…`, `integrity_check` ok, all row counts equal.
    Only the consumer digest differed from the committed `research/gpu-phase2/results/optimizer/g7/cpu/archive-digest.json`.
  - Cause: Phase 2's own checkpoint (`research/gpu-phase2/RESEARCH_RECOVERY.md` lines 84–85) records that the
    development runs g7 and g7p hashed rows with plain `JSON.stringify` (±Inf/NaN → null), while every later digest
    uses the store's encoding. The archive's store-encoding digest, `014239d8…`, equals the committed digest of g7f and
    of the Phase 3 and Phase 6 mini runs. With the documented legacy encoding, the same restored archive reproduces
    `e7c01e69…` exactly.
  - Fix: `consumer-digest.ts` now takes the encoding, and `zarchive.py` selects `json` for exactly the four documented
    g7/g7p digests. The diagnosis is logged as `z-restore-test-diagnosis`.
  - Z3 then resumed from its verified `.zst` (14:26:14Z). The retest passed, and the remaining batches ran with
    0 skips.
  - A side observation: the two run directories `mini-opt/a3-C19-broad1` and `…-run1` held byte-identical archives
    (sha256 `327cae43…`, 5.38 GiB each), now two `.zst` files. Their committed digests differ for the same documented
    reason.
- **2 duplicates** (D1; `d-verified`). For each Phase 10 scratch restore, the checks were:
  - sha256 equal to the 2026-11-21 manifest's pre-compression sha256;
  - the retained `.zst` matching the manifest's sha256 and bytes, passing `zstd -t`, and decompressing (streamed) to
    the duplicate's exact sha256 and bytes;
  - no open handle and no sidecar;
  - only then was the duplicate unlinked.
- **Independent copies of the catalog.** `ARCHIVE_INDEX.json` / `.csv`, `ORIGINALS.sha256`, `ARCHIVES.sha256` and
  `ACTIONS.jsonl` are in this directory, on the local branch `cleanup/storage-2026-12-05`, in the handoff ZIP, and
  copied to `.cache/storage-cleanup-2026-12-05/index-copy/`, separate from the archives.

## 6. Git and work state

- The checked-out branch `research/multi-security-d1-pool` stayed at `552e4460` throughout. The task never switched,
  reset, cleaned, garbage-collected, pruned or pushed anything.
- The five pre-existing untracked study folders of other branches, the stash, the hooks, the remotes and the worktrees
  are unchanged.
- The records are committed on a new local branch, `cleanup/storage-2026-12-05`, built with a temporary index and
  `git commit-tree` from `552e4460`. No checkout or working-tree change was involved, and nothing was pushed. After
  the commit was verified, the identical untracked copy was removed from the working tree so the checkout is exactly
  as before (`SUMMARY.md`).

## 7. Helper tests

`python3 -I -m unittest discover -s docs/storage-cleanup/2026-12-05/helper -p 'test_*.py' -v` ran **11 tests, all
OK** (`verify/post/helper-tests.txt`). They cover:
- unknown estimates (refused, never zero);
- the reserve boundary: 250 GiB available allows exactly 150 GiB, and 150 GiB + 4 KiB is refused;
- summing items on one filesystem, and separate reserves for different mounts;
- the warning threshold;
- inodes;
- input errors;
- monitor levels, with the worst mount winning;
- a read-only CLI run on the real filesystem.

## 8. Validation boundary and what was NOT run

- **No validation-window price was read or parsed.**
  - The data check hashes the canonical files' bytes and parses only the training-door cut files' last rows (A02's
    approved tool).
  - The archive checks (sha256, `quick_check`, `integrity_check`, row counts, consumer digests) are mechanical
    integrity checks. They produce hashes and counts, never statistics or observations.
  - No research evaluation, search, official GPU session or A03 step ran.
- **Not run, by design:**
  - `npm test`: its inherited regression suites read whole canonical files, held-out window included, and run CPU
    evaluations. No code, data or evaluation input was changed; A02's baseline is 2,063 tests, 0 failures.
  - Any GPU kernel, parity set or sanitizer, and the `--rebuild` verifier mode. No binary, CUDA source or manifest
    file was touched; the binary hash and device were verified.
  - The live official preflight: it appends to a study's door log.
  - The Strategy Lab test suites: the app and its state were not touched, and the live service was checked directly.
  - A full `PRAGMA integrity_check` on every archive: `quick_check` ran on all originals, and the full check on each
    batch's restored representative.
