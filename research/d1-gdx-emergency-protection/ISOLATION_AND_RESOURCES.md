# Isolation and resources

## 1. The running multi-security study (protected; read-only inspection only)

- **As found** (2026-12-02 23:21Z):
  - `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` (HEAD then `52c14a84`, advancing with its
    own chain commits);
  - its chain unit `msd1-chain` (`chains/chain.sh C19 C21 C23 C24`, `MSD1_PARALLEL=2`) with two official GPU jobs
    `msd1-C23-*` on `research/gpu-phase9/build/gb9`, RTX 5090 at 100 % utilization (≈ 9.5–11.7 GiB VRAM);
  - its slice `msd1.slice` (MemoryHigh 44G / MemoryMax 48G); its own locks and job directories under
    `research/multi-security-d1-pool/cache/`; `strategy-lab.service` running from its release worktree.
- **Throughout this study:** no unit, process, file, lock, cache, job, branch or worktree of it was touched. Inside the
  bwrap sandbox the whole live checkout was mounted read-only for every process of this study. No GPU process was
  started, and no acceptance campaign was run. The live checkout's branch and HEAD were inspected only with read-only
  git commands. Its chain kept running and committing (C19 → C24 stages advanced during this study: for example
  `msd1-C24-COPX-refine` and `msd1-C24-ITB-rx1` at S4).
- **The shared object database:**
  - git objects and refs were written only by this branch's commits (`git -c gc.auto=0`, so no automatic gc ran on the
    shared repository);
  - the worktree registration `.git/worktrees/d1-gdx-emergency-protection/` was added;
  - the push added the branch's tracking entry to the shared `.git/config` (as every pushed branch has);
  - `extensions.worktreeConfig` was **not** enabled: sparse checkout uses per-command `-c` settings and the worktree's
    own `info/sparse-checkout` file.

## 2. This study's footprint

| Item | Value |
|---|---|
| Worktree | `/home/chad/.local/share/margin-trading-worktrees/d1-gdx-emergency-protection` (sparse checkout ≈ 0.72 GB of the 4.3 GB tracked tree; `node_modules` real copy 102 MB) |
| Data | none copied: the canonical files are read in place (bounded prefixes) through read-only bind mounts at `data/GDX`, `data/VGT` (empty directories outside the sandbox) |
| Caches / outputs | `.cache/d1-gdx-emergency-protection/` (row records of S2, S4, S5 and logs: 2.0 GB uncompressed JSONL, regenerable; the compressed detail bundles hold the same records) and `research/d1-gdx-emergency-protection/results/` (catalogs, sealed records, detail bundles 43 + 63 + 76 MB gzip) |
| Disk free | 163 GiB at the start; 144 GiB at the end of S5 (the running study grows too); never near the 60 GiB guard (40 GiB floor) |
| Slice | `d1gep.slice`: CPUWeight 20, IOWeight 20, nice 19, ≤ 4 units, per-unit MemoryHigh 3G / MemoryMax 4G, slice 10G / 12G (13G / 14G from S4, amendment O1) |
| Memory | per unit ≤ 2.7 GB RSS (logged); slice peak 12.4 GB incl. page cache; host "available" never below ≈ 25 GB |
| CPU | ≈ 5.4 CPU-hours in total (slice `CPUUsageNSec` 19,462 s at the end of S5); CPU pressure of this slice ≤ 2 %; no GPU process |

## 3. Stage durations (measured, wall clock)

| Stage | Units | Duration |
|---|---|---|
| S1 baseline / gates | 1 foreground process each | 7 s door + < 1 s per row; gates 25 s |
| S2 development grid (4,239 rows) | 4 | 491–525 s per shard |
| S2 stresses (5 × 327 rows) | ≤ 4 | 97–175 s each |
| S3 freeze | 1 | ≈ 8 s |
| S4 validation (4,239 rows) | 4 | 1,001–1,019 s per shard (slowed for ≈ 3 min by the slice's own memory limit until O1) |
| S5 final (4,239 rows) | 4 | 1,766–1,948 s per shard; assembly 14 s |

## 4. Storage guard and integrity

Every runner checks ≥ 60 GiB free before it starts and every 100 rows. No destructive cleanup was done, and no data
outside this study's directories was written. At the end the live checkout's working tree is as found (apart from
its own progress); `git worktree list` shows this worktree beside the live checkout and the Strategy Lab release.
