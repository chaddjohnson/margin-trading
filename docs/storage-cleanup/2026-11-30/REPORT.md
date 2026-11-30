# Storage audit and cleanup 2026-11-30 — `margin-trading` on Apollo

**Scope:** the user's brief "audit and safely reclaim storage in Apollo's `margin-trading` project" (2026-11-30; brief
file sha256 `18c15bf2…`). The brief authorizes the audit, removing **Category A only**, verification and this report.
Category B, C and D items are proposals that need the user's approval.
**Project:** `/home/chad/projects/margin-trading` on host `apollo`. ext4 on `/dev/nvme0n1p5`, mounted at `/`. Checked
out on `research/msft-d1-growth` @ `0e5d943b` (clean); this work is on `cleanup/storage-2026-11-30`, created from that
commit.
**Units:** GiB = 2^30 bytes of **allocated blocks** (`du -x`, `stat %b`), which is what removal returns. ext4 here
has no compression or deduplication; the tree has **no hard links and no sparse files**, so nothing is double-counted.
Logical size differs from allocated size by ≈ 0.04 % (568,535,687,785 vs 568,772,747,264 B). Times are UTC.

---

## 1. Executive summary

| Measure | Before (07:46:46Z) | After (08:06:46Z, right after removal) | Change |
|---|---:|---:|---:|
| Root filesystem `/` used (`df -B1`) | 693,843,767,296 B = 646.19 GiB (68 %) | 693,811,757,056 B = 646.16 GiB (68 %) | −32,010,240 B (−30.5 MiB) |
| Root filesystem `/` available | 332,265,054,208 B = 309.45 GiB | 332,297,064,448 B = 309.48 GiB | +32,010,240 B (+30.5 MiB) |
| Project (`du -x -s -B1`) | 568,772,747,264 B = 529.71 GiB | 568,736,440,320 B = 529.68 GiB | −36,306,944 B (−34.6 MiB) |
| Inodes used on `/` | 635,932 of 67,108,864 (1 %) | 635,892 (1 %) | |

- **Actually reclaimed: 36,978,688 B = 35.27 MiB = 0.034 GiB (Category A only).** Removed: 12 directory trees of
  disposable Strategy Lab build output (48 files, 34 directories).
  - Estimated 36,978,688 B (`du`); measured exactly the same. That figure is the sum of the twelve batches' `statvfs`
    free-space gains, and each batch's gain equals its `du`.
  - Over the whole 07:46→08:06Z window, `df` shows a smaller gain (−32.0 MB used), because `/` also carried unrelated
    writes: this session's scratchpad listings and logs in `/tmp`, this task's records and live service state.
  - The project `du` fell by 36,306,944 B: the removal, minus 671,744 B of new records and state.
  - `/` benefited by the full amount; no hard link, reflink or sparse allocation held space back.
- **The honest result is that almost nothing in the project is both conclusively disposable and large.** The
  2026-11-21 cleanup already took the true transient caches. Every scratch build, log, `.prev` checkpoint, `__pycache__`,
  SQLite sidecar and temporary directory left in the project totals about 0.1 GiB. The rest is research raw state:
  evaluation archives, GPU acceptance campaigns, pilots and exported datasets. That state is regenerable only by
  expensive, often historical-commit, GPU or CPU replays, or it belongs to studies still awaiting the user's review.
- **The real lever needs your approval:** **333.48 GiB of uncompressed SQLite evaluation archives** (809 files).
  Lossless zstd compresses them to 5.5–8.5 % (measured on four new archives today: 0.0548–0.0853; P9-MSFT's 73
  archives averaged 0.0653). The approval packages in §6 would return an estimated **≈ 288 GiB net on `/`** from
  compression alone (Z-A to Z-E), with no loss of history. A further ≈ 38 GiB would come from removals and the quarantine
  purge (R-1 to R-3): **≈ 326 GiB in all**.
- **Why the disk filled again:** the project grew from 239.36 GiB (after the 2026-11-21 cleanup) to 529.71 GiB in
  nine days (+290 GiB), and free space fell from 609.35 to 309.45 GiB. MSFT, GDX, TSLA and the N/original successor
  compressed their archives at close; the jobs alone were 447 GB → 29 GB for MSFT. The staged-stop study (62 GiB),
  GPU Phases 7–9 (69 GiB of archives), risk-envelope Stage B (17 GiB) and all the pilots (27 GiB) did not.
- **No archive destination outside `/` exists** (§5): nothing else is mounted. The only other partition is a 2.6 TiB
  NTFS volume on the same NVMe device, unmounted (presumably the Windows installation); it is neither suitable nor
  authorized. Moving files elsewhere on `/` frees nothing, so no archive move was made.
- **Verification** (§7): every check matched its pre-cleanup baseline.
  - GPU acceptance verifier (binary, device and out-of-band record pin): VERIFIED, with identical output.
  - `research-preflight --all`: 33 PASS.
  - Seal-protection counts identical (1,612 sealed / 1,558 protected / 11 absent / 43 git-ignored pilot files).
  - `npm test`: 1,978 tests, 1,974 pass, **0 fail**, 4 skipped, before and after.
  - Git index digest unchanged.
  - Fingerprint diff: no project path changed except the 82 removed. Its only other findings were 94 mtime-only
    touches, all from the test suite's own writes and the rebuild check (disclosed in §7).
  - Strategy Lab is healthy.

---

## 2. Biggest disk consumers

### 2.1 Tracked / untracked / ignored (07:46Z)

| Class | Files | Allocated | Notes |
|---|---:|---:|---|
| Git-tracked working-tree files | 27,731 | 4.82 GiB | largest tracked file 28.2 MiB (`research/d1-standalone-etf-opportunity-audit/results/runs/joint.jsonl`) |
| Untracked, not ignored | 0 | 0 | the tree was clean |
| **Git-ignored** | 40,160 | **523.43 GiB (98.8 %)** | caches, archives, data, state, `node_modules` |
| `.git` (history) | 7,077 | 1.43 GiB | 6 packs 1.15 GiB + 6,882 loose objects 270.81 MiB; `garbage 0`, `prune-packable 0` |

Deleting a tracked file from the working tree would not shrink `.git`: its blobs stay in history. No history
operation was considered (§8). Git LFS is not used, and there are no nested repositories, submodules, bind mounts or
mount points under the project. The only symlinks are 37 in `node_modules/.bin` and one relative registry link inside
`research/risk-management/`. Registered worktrees: the main checkout, plus the **locked** Strategy Lab release checkout
`~/.local/share/strategy-lab/releases/15a7b64638df`, which is outside the project and was not touched.

### 2.2 Top-level areas

| Area | GiB | Comment |
|---|---:|---|
| `research/` | 448.09 | study and GPU-phase caches (ignored) + tracked records |
| `.cache/` | 67.63 | older study caches (mostly compressed on 2026-11-21) + the 2026-11-21 quarantine |
| `data/` | 10.94 | canonical minute data 4.67, vintages 6.27 |
| `.git` | 1.43 | |
| `state/` | 1.14 | **live** Strategy Lab state (`strategy-lab.service` PID 3202973 holds `strategy-lab.sqlite{,-wal,-shm}` open) |
| `apps/`, `evaluations/`, `node_modules/`, `src/`, `docs/`, `config/`, `tools/` | 0.48 | |

### 2.3 Top 20 directories (useful nested level; no double counting within the list)

| # | Directory | GiB | Last write | What |
|---:|---|---:|---|---|
| 1 | `research/vg-l0-staged-stop/cache/jobs` | 62.49 | 11-23 | Priority 4 (staged trailing stop) official job archives, **uncompressed**; study COMPLETE, awaiting review, branch `research/vg-l0-staged-trailing-stop` unmerged |
| 2 | `research/gpu-phase3/cache/replay` | 35.95 | 11-19 | Phase 3 final acceptance replays (acceptance superseded by Phases 5, 6, 7 and 9) |
| 3 | `research/msft-d1-growth/cache/jobs` | 31.60 | 11-30 | P9-MSFT: 73 `archive.sqlite.zst` (27.18 GiB; decision **U6**: keep while under review) + per-job datasets |
| 4 | `research/gpu-phase7/cache/jobs` | 24.75 | 11-22 | Phase 7 acceptance campaign raw state (record `bb0e3fcf…`, superseded by Phase 9) |
| 5 | `research/gdx-d1-growth/cache/jobs` | 24.39 | 11-27 | GDX D1+Growth: 81 `.zst` archives (19.43 GiB) + per-job datasets |
| 6 | `research/gpu-phase8/cache/jobs` | 24.00 | 11-23 | Phase 8 acceptance raw state (record `c02a8a92…` of the unmerged staged-stop branch) |
| 7 | `research/gpu-phase9/cache/jobs` | 22.29 | 11-28 | **Current ACCEPTED** record `9ebb33ce…` raw state |
| 8 | `research/gpu-phase6/cache/jobs` | 21.70 | 11-21 | Phase 6 campaign jobs (job-isolation evidence) |
| 9 | `research/gpu-phase4/cache/replay` | 21.24 | 11-20 | gb4 replays (gb4 never accepted) |
| 10 | `research/gpu-phase5/cache/replay` | 21.10 | 11-21 | Phase 5 final replays (evidence carried into Phase 9's record; the evidence files are tracked) |
| 11 | `research/vg-l0-risk-envelope-stage-b/cache/jobs` | 17.06 | 11-22 | risk-envelope Stage B archives, uncompressed; COMPLETE |
| 12 | `research/vg-l0-n-successor/cache/jobs` | 16.69 | 11-24 | N/original successor: 29 `.zst` (15.04 GiB, compressed by TSLA P5) + per-job datasets |
| 13 | `research/tsla-d1-growth/cache/jobs` | 16.51 | 11-25 | TSLA: 82 `.zst` (11.49 GiB) + per-job datasets |
| 14 | `research/vg-l0-n-successor/cache/pilot` | 16.32 | 11-24 | two non-official pilot benchmark archives (11.82 + 4.38 GiB), uncompressed |
| 15 | `research/study9-phase-b/results/cache` | 15.64 | 11-03 | Study 9 Phase B JSONL point caches (in-code retention statement) |
| 16 | `.cache/vg-d1-growth-expanded/jobs` | 12.53 | 11-10 | 3B jobs (8 byte-pinned by the optimization-process audit) |
| 17 | `research/gpu-phase2/cache/mini-opt` | 11.76 | 11-19 | Phase 2 fixed-seed mini-optimization archives (gb2) |
| 18 | `.cache/vg-l0-risk-families/jobs` | 9.70 | 11-21 | Assignment 2: compressed on 2026-11-21 (Z1) |
| 19 | `research/gpu-phase3/results/raw-large` | 6.84 | 11-19 | Phase 3 record dumps (1.33 GiB are `map` references of committed bench verifications) |
| 20 | `.cache/vg-l0-full-joint/jobs` | 6.40 | 11-21 | Assignment 3: compressed on 2026-11-21 (Z2) |

Next in size: `data/vintages` 6.27, `.cache/storage-cleanup-2026-11-21/quarantine` 5.80,
`research/msft-d1-growth/cache/pilot` 4.46, `research/study7-stability-first-d1/results/cache` 4.37, `.cache/vg-l0-shadow-eligibility` 4.84 (Z3,
compressed).

### 2.4 Top 30 files (all git-ignored)

All 30 are SQLite evaluation archives (`archive.sqlite`) of GPU replays or optimizer jobs; none is open. **Same-size
groups are not byte duplicates.** The four 1,142,829,056-byte `a3-qualify` archives of Phases 2–5 have four different
sha256 values. They are logically identical (the same committed row digests) but carry different job metadata. The
9.40 GiB `a2` archives of Phases 3–9 (10,096,365,568 B each, checked for Phases 5–9) are the same campaign replayed per
phase. They were not hashed (≈ 47 GB of reads), and they are not treated as duplicates.

| # | Path | GiB | Modified (UTC) | Purpose |
|---:|---|---:|---|---|
| 1 | `research/vg-l0-n-successor/cache/pilot/jobs/pilot-broad-D21/archive.sqlite` | 11.82 | 2026-11-24 13:18 | N/original successor non-official pilot benchmark (uncompressed) |
| 2 | `research/vg-l0-staged-stop/cache/jobs/C21-search/archive.sqlite` | 11.19 | 2026-11-23 19:24 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 3 | `research/vg-l0-staged-stop/cache/jobs/C19-search/archive.sqlite` | 10.58 | 2026-11-23 18:36 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 4 | `research/gpu-phase9/cache/jobs/a2-plain/archive.sqlite` | 9.40 | 2026-11-28 01:33 | Phase 9 acceptance campaign (current ACCEPTED record) — retain |
| 5 | `research/gpu-phase8/cache/jobs/a2-plain/archive.sqlite` | 9.40 | 2026-11-23 16:03 | Phase 8 acceptance campaign (staged-stop branch record) |
| 6 | `research/gpu-phase6/cache/jobs/c4-a2/archive.sqlite` | 9.40 | 2026-11-21 10:41 | Phase 6 campaign job (superseded) |
| 7 | `research/gpu-phase7/cache/jobs/a2-plain/archive.sqlite` | 9.40 | 2026-11-21 22:55 | Phase 7 acceptance campaign (superseded by Phase 9) |
| 8 | `research/gpu-phase3/cache/replay/final-a2-r1/gpu/jobs/replay-final-a2-r1/archive.sqlite` | 9.40 | 2026-11-19 19:52 | Phase 3 final replay (superseded) |
| 9 | `research/gpu-phase3/cache/replay/final-a2-r2/gpu/jobs/replay-final-a2-r2/archive.sqlite` | 9.40 | 2026-11-19 20:05 | Phase 3 final replay (superseded) |
| 10 | `research/gpu-phase5/cache/replay/final-a2-r1/gpu/jobs/replay-final-a2-r1/archive.sqlite` | 9.40 | 2026-11-21 02:50 | Phase 5 final replay (superseded; evidence carried, tracked) |
| 11 | `research/gpu-phase4/cache/replay/final-a2-r1/gpu/jobs/replay-final-a2-r1/archive.sqlite` | 9.40 | 2026-11-20 13:01 | Phase 4 replay (gb4, never accepted) |
| 12 | `research/vg-l0-staged-stop/cache/jobs/C24-search/archive.sqlite` | 8.80 | 2026-11-23 20:26 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 13 | `research/vg-l0-staged-stop/cache/jobs/C21-extend/archive.sqlite` | 5.94 | 2026-11-23 19:44 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 14 | `research/vg-l0-staged-stop/cache/jobs/C24-informed/archive.sqlite` | 5.89 | 2026-11-23 21:09 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 15 | `research/vg-l0-staged-stop/cache/jobs/C24-extend/archive.sqlite` | 5.53 | 2026-11-23 20:51 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 16 | `research/vg-l0-staged-stop/cache/jobs/C19-extend/archive.sqlite` | 5.42 | 2026-11-23 18:50 | Priority 4 staged-stop official job archive (uncompressed; awaiting review) |
| 17 | `research/gpu-phase9/cache/jobs/a3-risk/archive.sqlite` | 5.40 | 2026-11-28 01:20 | Phase 9 acceptance campaign (current ACCEPTED record) — retain |
| 18 | `research/gpu-phase8/cache/jobs/a3-risk/archive.sqlite` | 5.40 | 2026-11-23 15:50 | Phase 8 acceptance campaign (staged-stop branch record) |
| 19 | `research/gpu-phase7/cache/jobs/a3-risk/archive.sqlite` | 5.40 | 2026-11-21 22:42 | Phase 7 acceptance campaign (superseded by Phase 9) |
| 20 | `research/gpu-phase3/cache/replay/final-a3-cpu/cpu/jobs/replay-final-a3-cpu/archive.sqlite` | 5.38 | 2026-11-19 22:54 | Phase 3 CPU reference replay (≈97 CPU-min) |
| 21 | `research/gpu-phase9/cache/jobs/a3-plain/archive.sqlite` | 5.38 | 2026-11-28 01:08 | Phase 9 acceptance campaign (current ACCEPTED record) — retain |
| 22 | `research/gpu-phase8/cache/jobs/a3-plain/archive.sqlite` | 5.38 | 2026-11-23 15:38 | Phase 8 acceptance campaign (staged-stop branch record) |
| 23 | `research/gpu-phase6/cache/jobs/c4-a3/archive.sqlite` | 5.38 | 2026-11-21 10:40 | Phase 6 campaign job (superseded) |
| 24 | `research/gpu-phase6/cache/jobs/c3-a3/archive.sqlite` | 5.38 | 2026-11-21 10:22 | Phase 6 campaign job (superseded) |
| 25 | `research/gpu-phase7/cache/jobs/a3-plain/archive.sqlite` | 5.38 | 2026-11-21 22:29 | Phase 7 acceptance campaign (superseded by Phase 9) |
| 26 | `research/gpu-phase3/cache/replay/final-a3-r1/gpu/jobs/replay-final-a3-r1/archive.sqlite` | 5.38 | 2026-11-19 19:25 | Phase 3 final replay (superseded) |
| 27 | `research/gpu-phase3/cache/replay/final-a3-r2/gpu/jobs/replay-final-a3-r2/archive.sqlite` | 5.38 | 2026-11-19 19:36 | Phase 3 final replay (superseded) |
| 28 | `research/gpu-phase2/cache/mini-opt/a3-C19-broad1/gpu/jobs/mini-a3-C19-broad1/archive.sqlite` | 5.38 | 2026-11-19 02:23 | Phase 2 mini-optimization (gb2) |
| 29 | `research/gpu-phase2/cache/mini-opt/a3-C19-broad1-run1/gpu/jobs/mini-a3-C19-broad1/archive.sqlite` | 5.38 | 2026-11-19 02:02 | Phase 2 mini-optimization (gb2) |
| 30 | `research/gpu-phase5/cache/replay/final-a3-r2/gpu/jobs/replay-final-a3-r2/archive.sqlite` | 5.38 | 2026-11-21 02:34 | Phase 5 final replay (superseded; evidence carried, tracked) |

### 2.5 Outside the project (inspected read-only; nothing touched)

| Consumer | Size | Relation to this project |
|---|---:|---|
| `/srv/ai-trading` | 67.51 GiB | **A separate project** (`data/` 38.53, `research/` 28.79, an empty `mongodb/`). Not `margin-trading`; out of scope |
| `/home/chad` excluding the project | 22.16 GiB | `~/.local/share/strategy-lab` 4.6 GiB (release checkout of the live service), `~/.local/share/margin-trading-gpu` 3.3 GiB (CUDA toolkit, venv, installers, **acceptance pins**, handoffs 92 MiB), `~/backups/strategy-lab` 1.21 GiB, browser/editor caches |
| `/tmp/preview-repo-*` | 2.93 GiB (95 dirs, 11-21 → 11-28) | **Leaked by this project's tests:** `repoCopy()` in `apps/strategy-lab/tests/preview-identity.test.ts:250` creates a `mkdtemp` copy and never removes it |
| `/tmp/claude-1000` | 1.91 GiB | Claude Code session scratchpads (including a 0.36 GiB staged-stop bundle work dir) |
| `/usr`, `/var` (partial without root), `/opt`, `/boot` | 10.09, 4.83, 0.44, 0.30 GiB | system |
| `/swap.img` | 8.00 GiB | swap file |
| Docker | 3.29 GB images (2, unused), 0 containers, 25 anonymous volumes of 0 B, build cache 0.3 MB | **no project relation**: the repository has no Docker, compose or MongoDB dependency and no bind mount |

---

## 3. Deleted items (Category A)

**Removed on 2026-11-30 at 08:06:16Z:** 12 directory trees, 48 files and 34 directories, 36,717,232 B logical and
**36,978,688 B allocated (35.27 MiB = 0.034 GiB)**. They hold disposable Strategy Lab production builds (`index.html`,
one JS bundle, its source map, one CSS file each).

| Target (git-ignored) | Files | Dirs | Bytes | Allocated (`du`) | Free-space gain (statvfs, this batch) |
|---|---:|---:|---:|---:|---:|
| `research/gpu-phase5/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/gpu-phase7/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/gpu-phase8/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/gpu-phase9/cache/strategy-lab-scratch/` | 4 | 3 | 3,136,821 | 3,158,016 | 3,158,016 |
| `research/vg-l0-risk-envelope-pilot/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/vg-l0-risk-envelope-stage-b/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/vg-l0-n-successor/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/tsla-d1-growth/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/gdx-d1-growth/cache/strategy-lab-scratch/` | 4 | 3 | 3,044,404 | 3,067,904 | 3,067,904 |
| `research/msft-d1-growth/cache/strategy-lab-scratch/` | 4 | 3 | 3,136,821 | 3,158,016 | 3,158,016 |
| `.cache/storage-cleanup-2026-11-21/scratch/sl-dist-pre/` | 4 | 2 | 3,044,179 | 3,059,712 | 3,059,712 |
| `.cache/storage-cleanup-2026-11-21/scratch/sl-dist-post/` | 4 | 2 | 3,044,179 | 3,059,712 | 3,059,712 |
| **Total** | **48** | **34** | **36,717,232** | **36,978,688** | **36,978,688** |

**Why these were Category A:**
- **What they are:** the `--outDir` of `npx vite build --emptyOutDir` in each owner's own test chain
  (`research/<owner>/chains/tests.sh` or `regression.sh`; on the staged-stop branch for Phase 8). The chain served
  them to Playwright through `STRATEGY_LAB_STATIC_DIR` **only while that chain ran**. The two `sl-dist-*` builds are
  the 2026-11-21 cleanup's scratch e2e builds; its checkpoint calls `scratch/` "disposable".
- **No other reader**, on this branch or on the owners' branches. The only tracked mentions are the chains, which
  recreate the directory (`mkdir -p`, `--emptyOutDir`), the textual build logs `results/**/strategy-lab-build.txt`,
  `research/tsla-d1-growth/RUN_COMMANDS.md`, TSLA's `storage/OTHER_CACHE_AUDIT.json` and an `eslint.config.js`
  comment. The live service serves its release checkout's own `dist` (its environment sets only
  `STRATEGY_LAB_STATE_DIR`). No tmux pane, unit or process used them.
- **Not evidence:** no tracked file pins any of their sha256 values (full or 12-hex prefix). The only hash matches are
  the 2026-11-21 `DRY_RUN_MANIFEST.json` records of the identical Phase 3/4/6 scratch builds removed then. Those show
  the build is byte-reproducible; they are not pins (`A_MANIFEST.json` `hashHitsAcceptedAsPriorRemovalRecords`, 12
  lines, classified by the tool).
- **Regenerable in seconds:** a `vite build` of the current tree into the scratchpad reproduced the MSFT and Phase 9
  builds' `index.html`, JS bundle and CSS **byte for byte**. Only the source map differs, because its `sources` are
  relative to the output directory. The older builds (`index-BO0n9G6s.js`) come from earlier app versions and rebuild
  at their own commits.
- **No quarantine bundle was kept:** these are build outputs with a deterministic rebuild, so a bundle would only
  have reduced the gain.

**How it was done** (`tools/a-manifest.py`, then `tools/a-remove.py`):
1. The dry-run manifest (`A_MANIFEST.json`, `ok: true`) recorded every entry: type, size, allocated bytes, mode,
   mtime_ns, inode, link count and sha256. It checked each target:
   - resolves inside the verified root, on the `/` device;
   - not a mount point; no symlinks or hard links;
   - nothing tracked; git-ignored;
   - nothing open (`lsof +D`).
2. The removal ran one target per batch, fail-fast. Immediately before each batch the tool re-checked:
   - all of the above;
   - the exact entry set (no new or missing path);
   - each entry's inode, mode, size, mtime_ns and sha256.
3. Files were removed with `os.unlink` on exact paths (lstat re-checked first), then directories deepest-first with
   `os.rmdir`; nothing recursive, no wildcards.
4. After each batch the target was confirmed absent and the statvfs free-space gain recorded (`ACTIONS.jsonl`, 12
   `a-removed` events, 0 blocked).

**Restore:** rerun the owner's build step, e.g.
`cd apps/strategy-lab && npx vite build --outDir ../../research/<owner>/cache/strategy-lab-scratch/dist --emptyOutDir`
(at the owner's commit for a byte-identical older build).

---

## 4. Ranked candidate inventory, and what is retained

### 4.1 How each candidate was judged

For every candidate root I checked:
- the owner's checkpoint status (every `research/*/RESEARCH_RECOVERY.md` is COMPLETE; staged-stop and Phase 8 are
  COMPLETE on their own branch);
- seal manifests (only the 46 known Priority 2/3 `pilot/` files under `.cache` are sealed);
- code, script and config readers on this branch and on the owners' branches;
- the GPU acceptance record's evidence list (56 path strings, none under a `cache/` or `raw-large/` directory);
- running processes, user units, timers, cron and tmux (only `strategy-lab.service` touches the project);
- earlier inventories: the 2026-11-21 audit and cleanup, TSLA's P5 other-cache audit
  (`research/tsla-d1-growth/storage/OTHER_CACHE_AUDIT.json`), and MSFT's `STORAGE_PRESERVATION_REPORT.md`.

**The earlier findings mostly still apply.** All of the 2026-11-21 audit's open items (C1–C7, Z4–Z8) are still
present, at the same sizes. Two conditions have changed:
- Phases 5 and 6 are now superseded twice, by Phase 7 and then Phase 9.
- The C4 premise ("duplicate qualify archives") is corrected: the copies are not byte-identical (§2.4).

TSLA's 2026-11-25 audit is consistent with this one: it recommended the n-successor pilots, superseded engineering
jobs and exported datasets as removal candidates, but deliberately deleted nothing.

Regeneration costs below assume a deterministic replay with the owner's frozen code, at its own commit where its
digest is pinned (`tools/historical-repro/env.ts` builds that environment). "zstd" means lossless in-place
compression with a verified restore, as on 2026-11-21. Savings for zstd use the measured worst sample ratio (0.07–0.09);
for JSONL they use 0.22 (measured on 2026-11-21).

### 4.2 Candidate table (ranked by reclaimable GiB, risk and regeneration cost considered)

| # | Path | GiB | Cat. | Git | Last modified | Referenced / active? | Regeneration cost | Proposed action | Confidence | Risk | Potential GiB on `/` |
|---:|---|---:|:---:|:---:|---|---|---|---|:---:|:---:|---:|
| 1 | `research/gpu-phase3/cache/replay/` (12 archives incl. `final-a3-cpu` 5.38) | 35.95 | B/C | I | 2026-11-19 | No reader in `src/`, `tools/` or `config/`; raw state behind the Phase 3 acceptance, superseded 4×; row digests committed; inactive | ≈ 10–18 GPU-min per replay with the kept `build/`; `final-a3-cpu` ≈ 97 CPU-min | **zstd** (alternative: delete all but `final-a3-cpu`) | high | very low | 33.4 (zstd) / 30.6 (delete) |
| 2 | `research/vg-l0-staged-stop/cache/{jobs,bench,dryrun}/*.sqlite` (22) | 62.13 | B | I | 2026-11-23 | Owner COMPLETE, **awaiting review**, branch unmerged; archives hashed in the branch's `reports/diagnostics/job-archives.sha256`; inactive | GPU hours (paired CTRL/EXP search, 3 cutoffs) | **zstd** (keeps the byte hashes valid after restore) | high | very low | 56.5 |
| 3 | `research/gpu-phase7/cache/jobs/*/archive.sqlite` (29) | 23.79 | B | I | 2026-11-22 | Read only by the report tool `tools/gpu-phase7/qualify-archives.ts`; acceptance `bb0e3fcf…` superseded by Phase 9 | campaign replay, hours | **zstd** (keep `FULL.gb2ds*` and the fixtures, which `npm test` and `gpu-check.ts` read; `cache/shared-datasets`, named by `campaign-verify.ts`, did not exist at baseline) | high | very low | 22.1 |
| 4 | `research/gpu-phase8/cache/jobs/*/archive.sqlite` (34) | 23.01 | B | I | 2026-11-23 | Raw state of the unmerged branch's acceptance `c02a8a92…` | campaign replay, hours | **zstd** | high | very low | 21.4 |
| 5 | `research/gpu-phase6/cache/jobs/*/archive.sqlite` (12) | 21.44 | B | I | 2026-11-21 | `campaign-verify.ts` reads `dataset/`, locks and owner/complete files, not the archives; superseded | replay, hours | **zstd archives only** | high | very low | 19.9 |
| 6 | `research/gpu-phase4/cache/replay/` (11) | 20.92 | C | I | 2026-11-20 | No reader; gb4 was **never accepted** | replay with gb4 (`build/` kept) | **zstd** or delete | high | low | 19.5 / 20.9 |
| 7 | `research/gpu-phase5/cache/replay/` (8) | 20.88 | B | I | 2026-11-21 | Raw state behind evidence carried into Phase 9's record (the evidence itself is tracked); no reader | replay, hours | **zstd** | high | very low | 19.4 |
| 8 | `research/vg-l0-risk-envelope-stage-b/cache/**/*.sqlite` (20) | 16.65 | B | I | 2026-11-22 | Owner and its diagnostics study COMPLETE; no reader on this branch | GPU hours | **zstd** | high | very low | 15.2 |
| 9 | `research/vg-l0-n-successor/cache/pilot/jobs/` (2) | 16.20 | C | I | 2026-11-24 | Non-official BENCH-seed pilot; sealed planning figures in `results/engineering/pilot.json`; TSLA audit: "removal candidate, high" | deterministic rerun at `7d911b4b` (historical environment, GPU) | **zstd** (alternative: delete) | high | low | 14.7 / 16.2 |
| 10 | `research/*/cache/jobs/*/dataset/` (MSFT, GDX, TSLA, n-successor; 530 files) | 16.04 | C | I | 11-24 → 11-30 | Each job's own GPU dataset export; used only to **resume** that job (every stage is sealed and refuses reruns); part of the job namespace (docs/gpu/README.md §4c) | seconds (deterministic, hash-verified export) | delete `.gb2ds`, keep the `.json` sidecars, **after** the studies' review | medium | low | ≈ 15.9 |
| 11 | `research/study9-phase-b/results/cache/` | 15.64 | C | I | 2026-11-03 | sha256s sealed in `cache-manifest.json`; `src/study9-phase-b/context.ts:58` says "retained, never deleted as cleanup" | ≈ CPU hours | zstd **only with explicit override** | medium | low | 12.2 |
| 12 | `.cache/vg-d1-growth-expanded/jobs/` (3B) | 12.53 | B | I | 2026-11-10 | 8 jobs byte-pinned by `research/optimization-process-audit/SOURCE_MANIFEST.json`; compression keeps the pins valid after restore | CPU hours | **zstd** (restore before re-auditing) | high | low | 11.6 |
| 13 | `.cache/{vg-l0-session-hold, c4-gdx-growth-partner, vgt-d1-growth-joint, growth-etf-screening, vg-l0-risk-envelope-sensitivity, growth140-vgt-s8m}` archives | 13.47 | B | I | 11-07 → 11-22 | Completed studies; no live reader (session-hold's parity gate reads the 5B archives, not its own) | CPU hours | **zstd** | med–high | low | 12.4 |
| 14 | `research/{msft,gdx,tsla}-d1-growth/cache/pilot/jobs/` (3) | 10.63 | C | I | 11-25 → 11-28 | Pilot calibration archives; not covered by MSFT's U6; studies under review | GPU, < 1 h each | **zstd** | high | very low | 9.7 |
| 15 | `research/gpu-phase{2,3,4}/results/raw-large/` | 9.71 | C | I | 11-19 → 11-20 | 1.33 GiB of P3 `optimizer/{final-a3-cpu,final-mini,final-a2-r1}` are `map` references of committed bench verifications (**keep**); the rest is read only by finished compare tools | dumps from archives | delete the non-reference part (≈ 8.4), or zstd | med–high | low | 8.4 |
| 16 | `research/gpu-phase2/cache/mini-opt/` | 11.76 | C | I | 2026-11-19 | Results committed; exact replay needs `research/gpu-phase2/build/` (kept) | replay with gb2 | **zstd** or delete | high | low | 10.9 / 11.8 |
| 17 | `.cache/storage-cleanup-2026-11-21/quarantine/` | 5.80 | C | I | 2026-11-21 | Rollback of the 11-21 cleanup; **keep until at least 2026-12-21** | — | purge after 2026-12-21, with approval | high | low | 5.8 |
| 18 | `.cache/growth140-vgt-stable` + `.cache/growth140-vgt-s8m` SQLite | 4.09 | C | I | 2026-11-07 | Exported losslessly to tracked `results/archive/` (`MANIFEST.json` `sqliteSha256`); `audit.ts` hash-checks only if present | — | delete or zstd | med–high | low | 4.1 |
| 19 | `research/study7-stability-first-d1/results/cache/` | 4.37 | C | I | 2026-11-01 | "local, regenerable" (≈ 16 CPU-h) | CPU hours | zstd | medium | low | ≈ 3.4 (unmeasured) |
| 20 | `research/gpu-phase{2,3,4}/cache/a3-qualify/` (3) | 3.19 | C | I | 11-19 → 11-20 | Logical duplicates of the Phase 5 copy (**bytes differ**, verified today) | replay | delete or zstd (keep Phase 5's) | medium | low | 3.2 |
| 21 | `research/vg-l0-n-successor/cache/engineering/jobs/` (53) | 2.62 | C | I | 2026-11-24 | ≈ 1.2 GiB are pre-final runs superseded by `-final` (TSLA audit: removal, high); the `-final` ones back sealed gates (keep or zstd) | rerun | delete superseded, zstd the rest | high | low | ≈ 2.4 |
| 22 | `research/vg-l0-risk-envelope-pilot/cache/**/*.sqlite` | 2.53 | B | I | 2026-11-22 | COMPLETE | GPU | **zstd** | high | very low | 2.3 |
| 23 | `research/study9-etf-pool-discovery/results/cache/` | 1.01 | C | I | 2026-11-02 | "kept until the user's Phase B decision"; Phase B has run | — | delete | medium | low | 1.0 |
| 24 | **Category A:** 12 `strategy-lab-scratch/` + 2 `sl-dist-*` build outputs | 0.03 | **A** | I | 11-21 → 11-29 | Read only by the owner's own `chains/tests.sh`, which rebuilds them (`vite build --emptyOutDir`) | seconds | **removed** (§3) | high | none | 0.03 |

### 4.3 Retain (Category D) and why

| What | GiB | Why it stays |
|---|---:|---|
| `research/gpu-phase9/cache/` (archives 21.71, datasets, fixtures) | 23.28 | Raw state of the **current ACCEPTED** GPU record (`9ebb33ce…`); `tools/gpu-phase9/qualify-archives.ts` reads the archives in place. Reconsider only after the next acceptance supersedes it |
| `research/gpu-phase{3..9}/cache/*.gb2ds{,.json}` (door datasets, fixtures, sidecars) | 2.40 | Read by `src/manual-eval/tests/manualEval.test.ts:24` (`gpu-phase7/cache/FULL.gb2ds.json`, part of `npm test`), `tools/data-boundaries/gpu-check.ts:114` and `tools/gpu-phase5/dataset-identity.ts` (evidence 26) |
| Every `archive.sqlite.zst` (MSFT 27.18 under U6; the others 66.18) | 93.36 | These are the archives now. Deleting one ends replay-from-archive for that job. MSFT U6: keep while under review |
| `.cache/vg-d1-growth-joint` jobs (P3 C24 archives), `doors/`, `folds/`, sealed `pilot/` | 4.27 | C24 archives byte-pinned and read in place (`src/vg-d1-growth-diagnostic/context.ts:40`); doors used by every L0 study; 22 sealed pilot files |
| `.cache/vgt-d1-growth-joint/{pilot,doors}` | ≈ 0.4 | 21 sealed files (+3 already absent); the seal-protection baseline counts must not change |
| `.cache/vg-lifecycle-matched-optimization` (5B) | 4.08 | New L0's origin; read in place by `src/vg-l0-shadow-eligibility/parity.ts:72` |
| `.cache/gdx-growth-standalone` (4A pinned jobs) | 1.44 | sha256 in 4A's archive manifest |
| All L0 `folds/`, `lot-rows/`, `doors/` (including the study caches' `lot-rows`) | ≈ 1.5 | Walk-forward pins (`folds/study/*-closes.json`), sealed-form outcome code joins `cache/lot-rows` |
| `research/gpu-phase3/cache/captures`, `research/gpu-phase*/build/` | 0.34 | Captures feed `offline-check.ts` (evidence 6); `build/` binaries are the only exact replays of their phases; `gpu-phase9/build/gb9` is the accepted binary |
| `research/gpu-phase5/cache/a3-qualify`, `research/gpu-phase{5..9}/results/raw-large` | 10.77 | Inputs of compare tools behind current or carried evidence |
| `data/<SYM>/` (66 `data.csv`), `data/archive/legacy-research-inputs` | 4.67 | Canonical minute data (grows only by `npm run datasets -- append`); legacy inputs used by `npm test` |
| `data/vintages/` | 6.27 | Exact byte prefixes of `data/`, but referenced by Study 9 doors and `DATA_MANIFEST.md`; compress only as a later, separate decision |
| `data/BTCUSDT` | 0.42 | Unknown origin, no reader, not re-downloadable without a source: **ask before touching** (unchanged since 11-21) |
| `state/strategy-lab` | 1.14 | **Live** service state, open by PID 3202973 |
| `apps/strategy-lab/{node_modules,dist}`, root `node_modules`, `evaluations/` | 0.37 | Running application, tooling, inputs of code and tests |
| `.cache/gpu-backend`, `.cache/phenotype`, `.cache/frozen-sources` | 0.15 | Live official preflight dataset cache; used by code and `npm test` |
| Tracked files, `.git` | 6.25 | Source, sealed records, history |
| Out of the project: `~/.local/share/margin-trading-gpu` (CUDA toolkit for `--rebuild`, acceptance pins), the Strategy Lab release checkout | 7.9 | Required by the verifier and the live service |

---

## 5. Archive plan (Category B): no destination exists yet

**Finding:** `lsblk` and `findmnt` show only `/` (`nvme0n1p5`, ext4) and `/boot/efi`. No external disk, NAS, network
or cloud mount is available. The 2.6 TiB NTFS partition `nvme0n1p3` is on the **same physical NVMe**: it adds no
redundancy, is presumably the Windows installation, and is not authorized. **Nothing was archived.** Moving files to
another directory on `/` frees nothing.

**What can still be done on `/` without a destination** is lossless in-place compression (§6, Z-A to Z-E). It needs
no temporary capacity beyond one `.zst` at a time: at most ≈ 1.0 GiB for the largest 11.8 GiB archive, against
309 GiB free. Net saving ≈ 91–94 % of each archive's size.

**If you provide a destination** (external drive or NAS), the procedure would be:
1. **Requirements:** a separate physical device; at least ≈ 30 GiB if the candidates are compressed first (≈ 335 GiB if
   raw); a filesystem that supports files over 12 GiB (ext4, xfs, btrfs, NTFS or exFAT, not FAT32); a stable mount
   path; ideally redundancy (NAS RAID, or two copies).
2. **Layout:** `<dest>/margin-trading-archive/2026-MM-DD/<repository-relative path>.zst`, plus `ARCHIVE_MANIFEST.json`
   and `SHA256SUMS` at the top level, plus a copy of the manifest committed under `docs/storage-cleanup/`.
3. **Manifest fields, per file:** original path, bytes, sha256, mode, mtime_ns; `.zst` bytes and sha256; owner
   study, branch and commit; the job-completion evidence (`runs.jsonl` `job-end`, `progress.json` stage); the restore
   command.
4. **Order:**
   - compress in place with the 2026-11-21 `zcompress.py` checks: job complete; WAL empty; no journal; `PRAGMA
     quick_check` through an immutable URI; sha256 taken in the read that feeds zstd; `zstd -t`; a streamed restore
     equal to the original; nothing has it open;
   - copy the `.zst` to the destination and recompute its sha256 there;
   - test-restore one file per study from the destination;
   - only then, with your approval, remove the local `.zst`.
5. **Space reclaimable on `/`:** compression in place alone returns ≈ 92 % of the raw size. Moving the `.zst` off the
   disk returns the remaining ≈ 8 % (≈ 25 GiB for packages Z-A to Z-D).
6. **Retrieval:** copy back the `.zst`, then `zstd -d … -o <original path>` and check the sha256 against the manifest.
   Every byte pin then verifies again. A compressed or absent archive fails closed ("unable to open database file").
   Study runners refuse to rerun sealed stages, so nothing is silently recomputed.

---

## 6. Approval-required actions (prioritized)

None of these was done. Each would get its own dry-run manifest, per-item verification, an append-only action log and
post-verification, as on 2026-11-21. Estimates use the worst measured ratio.

| ID | Action | Raw GiB | Expected net GiB on `/` | Risk | Notes |
|---|---|---:|---:|---|---|
| **Z-A** | zstd the **superseded GPU raw state**: Phase 3 replays (incl. `final-a3-cpu`), Phase 4 replays, Phase 2 mini-opt, Phase 5 replays, Phase 6 job archives, Phase 7 job archives | 134.73 | **≈ 125.3** | very low | Byte-exact. Keep every `dataset/`, lock, owner/complete file, `FULL.gb2ds*`, fixtures and `captures/`. Phase 7's `qualify-archives.ts` would need a restore first |
| **Z-B** | zstd **completed studies awaiting review**: staged-stop jobs/bench/dryrun, Stage B, risk-envelope pilot, plus Phase 8 job archives | 104.32 | **≈ 95.4** | very low | Reviewers restore one job in minutes. The staged-stop hashes stay valid after restore. Optionally wait for each review |
| **Z-C** | zstd the **pilot and engineering archives** of n-successor, MSFT, GDX and TSLA | 29.99 | **≈ 27.3** | very low | Or delete the n-successor pilots and superseded pre-final engineering jobs (TSLA's audit) for ≈ +3 GiB more |
| **Z-D** | zstd **3B and the other completed `.cache` study archives** (row 13) | 26.00 | **≈ 24.1** | low | 3B's byte pins verify after restore; restore before any process-audit re-run |
| **R-1** | Delete the per-job **exported datasets** (`jobs/*/dataset/*.gb2ds`, keep the `.json` sidecars) of MSFT, GDX, TSLA and n-successor | 16.04 | ≈ 15.9 | low | Best after each study's review: a `--resume` would re-export (deterministic, hash-checked) |
| **R-2** | Purge the 2026-11-21 quarantine bundles **after 2026-12-21** | 5.80 | 5.8 | low | The rollback of H1–H6 then ends; regeneration remains possible |
| **Z-E** | zstd `study9-phase-b` (overrides an in-code retention statement) and `study7` point caches | 20.00 | ≈ 15.6 | low | Ratio 0.22 measured on 11-21 for Study 9B; Study 7 is unmeasured |
| **R-3** | Delete logical duplicates and exported copies: `a3-qualify` P2–P4 (3.19), growth140 SQLite (4.09), non-reference raw-large P2–P4 (≈ 8.4), the Study 9 pool-discovery cache (1.01) | 16.69 | ≈ 16.7 | low | Additive to Z-A (none of these is in Z-A) |
| | **Total if all are approved** | | **≈ 326** | | Disk use (`df` basis) would fall from 68 % to ≈ 34 % |

Out of the project (each needs a **separate** authorization; listed for completeness):
- `/tmp/preview-repo-*` (2.93 GiB). Also fix the test so that `repoCopy()` copies are removed in `after()`; that is a
  code change, not part of a storage cleanup.
- Unused Docker images (3.29 GB).
- Old Claude session scratchpads in `/tmp/claude-1000` (1.91 GiB).
- `/srv/ai-trading` (67.51 GiB, a different project).

---

## 7. Verification

`tools/checks.sh` ran the same read-only set twice: **pre** (07:59:09–08:03:57Z, before removal) and **post**
(08:06:46–08:11:34Z, after removal). Raw outputs are in `verify/pre/` and `verify/post/`.

| Check | Command | Pre | Post |
|---|---|---|---|
| GPU acceptance (independent verifier) | `tools/gpu-backend/verify-acceptance.sh --device --expect-record-sha256 <sha256 of ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json>` | VERIFIED (binary `gb9` `36dcc251…`, device `GPU-ae5f222c…`) | VERIFIED, output byte-identical |
| Research preflight, every study | `node --no-maglev … src/research-standard/main.ts --all` | exit 0, 33 PASS | exit 0, 33 PASS, identical (apart from informational notices) |
| Sealed-file protection | `node --no-maglev … tools/gpu-phase5/seal-protect.ts --check --out …` | 1,612 sealed, 1,558 protected, 0 writable, 0 content differs, 11 absent, 43 git-ignored pilot files (hash-equal, 0444) | identical counts and identical per-file rows |
| Unit and policy tests (includes the GPU merge gate `policy.test.ts` and the manual-eval test that reads `gpu-phase7/cache/FULL.gb2ds.json`) | `npm test` | 1,978 tests, 1,974 pass, **0 fail**, 4 skipped (data-pinned), 286 s | 1,978 tests, 1,974 pass, **0 fail**, 4 skipped, 286 s |
| Git state | `git rev-parse HEAD`; `git ls-files -s \| sha256sum`; `git status` | `0e5d943b`, index digest `17dc8744…`, clean | `0e5d943b`, index digest `17dc8744…`; only this task's new, untracked `docs/storage-cleanup/2026-11-30/` |
| Nothing else changed | fingerprint of every project path (type, size, mtime, inode), pre vs post: `tools/fingerprint-diff.py` | 79,195 paths | 79,134 paths: **all 82 expected removals confirmed, 0 unexplained changes**, no file added outside this directory |
| Regenerability of the removed builds | `npx vite build --outDir <scratchpad>/sl-rebuild/dist --emptyOutDir` | — | built; `index.html`, JS and CSS byte-identical to the removed MSFT and Phase 9 builds (source map differs only by outDir-relative paths) |
| Live service unaffected | `systemctl --user is-active strategy-lab.service`; `curl 127.0.0.1:4317/` and `/api/health` | active, PID 3202973 | active, same PID and start time; HTTP 200; health `ok: true`, 0 active runs |
| Key assets present | listing | — | 66 `data/*/data.csv`; `gb9` sha256 `36dcc251…`; 343 `.sqlite.zst`; 18 quarantine files; Phase 7 `FULL.gb2ds.json`; Strategy Lab database |

**Disclosure: the fingerprint diff first failed closed.** It found 94 mtime-only changes: same size, same inode,
same type.
- 93 of them carry mtimes inside the **pre-cleanup** `npm test` window (07:59:36–08:03:21Z). They are the test suite's
  own writes, which happen on every run:
  - `src/trailing-buy/tests/goldenMaster.test.ts` rewrites `data/trailing-buy-entry/{fixtures,reference,test-golden}`;
  - tests regenerate the self-ignored `src/four-family/generated/*.ts` and write
    `research/vgt-minute-optimizer/tmp/test-variants`;
  - the parent directories of temporary test directories change their mtime.
- The 94th is `apps/strategy-lab/node_modules/.vite-temp` (now empty), touched by the regenerability build at 08:06:29Z.

The tool classifies these explicitly: mtime-only, inside a named window or at a named path. With that
classification, 0 remain unexplained (`verify/post/fingerprint-diff.json`, `okStrict: false`, `ok: true`). These
writes predate and are unrelated to the cleanup. Nonetheless, a test that rewrites files under the git-ignored
`data/` is worth knowing about.

**Not run, and why:**
- **The live official preflight** (`tools/gpu-backend/official-preflight.ts`). It appends to a study's tracked door
  log and allocates a job, so it would change research records. Its components are covered by the verifier, the
  preflight and the tests.
- **A GPU parity mini-set or fixed-seed mini-optimization.** No evaluation input, binary, dataset or manifest file was
  touched, and the verifier confirms the record and binary. A GPU run would only add load.
- **The Strategy Lab Vitest and Playwright suites.** The removed builds are recreated by those suites' own chains,
  and the live app was checked directly. Vitest's `repoCopy()` would also leak further `/tmp/preview-repo-*` copies
  (§2.5).
- **Backtests or optimizations.** None was needed to assess removing build output.

**Disk usage, initial vs final:** see §1. `/` went from 646.19 to 646.16 GiB used, and the project from 529.71 to
529.68 GiB. The removal itself returned exactly 36,978,688 B to `/`.

---

## 8. Next steps (highest impact, lowest risk)

1. **Approve Z-A (≈ 125 GiB).** It covers superseded GPU-phase raw state only, uses the tested 2026-11-21 procedure,
   and is byte-exact and reversible. It alone brings `/` from 68 % to ≈ 55 % used.
2. **Approve Z-B and Z-C (≈ 123 GiB)** now, or as each study's review closes. All the owners are COMPLETE and idle.
3. **Adopt "compress at close" for every study and GPU phase, pilots and engineering jobs included.** MSFT, GDX and
   TSLA did it for their official jobs, and their growth was modest. Material left uncompressed since 2026-11-21
   accounts for ≈ 175 GiB of the 290 GiB growth: staged-stop 62, Phases 7–9 69, Stage B 17 and the pilots 27 GiB.
   Changing the standard or templates needs your agreement.
4. **Fix the `/tmp` leak** in `apps/strategy-lab/tests/preview-identity.test.ts` (95 copies, 2.93 GiB in 9 days), and
   authorize removing the leaked copies.
5. **Decide on an off-disk archive destination** only if you want raw archives off `/`; compression makes it optional.
   Also leave `.git` as it is: 270 MiB of loose objects would pack to less, but `git gc` is not worth touching history
   that seals and acceptance records pin.

---

## 9. Records in this directory

| File | Content |
|---|---|
| `REPORT.md` | this report |
| `WORK_RECOVERY.md` | the task checkpoint |
| `A_MANIFEST.json` | the Category A dry-run manifest: every entry with lstat data and sha256, all checks, references, hash cross-check |
| `ACTIONS.jsonl` | the append-only removal log (one `a-removed` event per target, with free-space deltas) |
| `inventory.json` | the candidate groups with sizes, file counts, dates and estimated savings |
| `tools/a-manifest.py`, `tools/a-remove.py`, `tools/checks.sh`, `tools/fingerprint-diff.py` | the tools used (commands in their headers) |
| `verify/pre/`, `verify/post/` | raw outputs of every check (df, du, Git state, verifier, preflight, seal protection, npm test summary, fingerprint digest, `post/fingerprint-diff.json`); the full listings and npm logs stayed in the session scratchpad (too large; their sha256 is recorded) |
