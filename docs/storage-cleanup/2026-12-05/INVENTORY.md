# Maintenance 01 — storage inventory (before / after), 2026-12-05

Measured, not estimated: allocated bytes (`st_blocks × 512`, the space removal returns) from a full walk of the project
(one device, symlinks never followed; 0 hard links, 0 sparse files), plus `df -B1 /` for the filesystem. GiB = 2^30 B.
Classes: **tracked** = in Git on the checked-out branch; **untracked** = neither tracked nor ignored here (the other
branches' study folders); **ignored** = Git-ignored caches, archives, data and state.

## 1. Filesystem `/` (ext4, /dev/nvme0n1p5)

| | Before (2026-12-05T13:57:23Z, pre-checks) | After (2026-12-05T14:47:33Z, post-checks) | Change |
|---|---:|---:|---:|
| Used | 853,455,581,184 B = 794.84 GiB | 703,820,070,912 B = 655.48 GiB | -149,635,510,272 B |
| Available | 172,653,240,320 B = 160.80 GiB | 322,288,750,592 B = 300.15 GiB | +149,635,510,272 B = +139.36 GiB |
| Project (allocated, all files) | 721,489,895,424 B = 671.94 GiB (81,099 files) | 571,864,522,752 B = 532.59 GiB (81,198 files) | -139.35 GiB |

## 2. Project by Git class

| Class | Files before | GiB before | Files after | GiB after |
|---|---:|---:|---:|---:|
| ignored | 47,159 | 622.60 | 47,166 | 493.22 |
| untracked | 2,917 | 44.50 | 3,009 | 34.52 |
| tracked | 31,023 | 4.84 | 31,023 | 4.84 |

`.git` (history, packs and loose objects) is counted inside "ignored" above: 1.50 GiB, untouched.

## 3. Project by artifact type (ignored files)

| Type | Files before | GiB before | Files after | GiB after |
|---|---:|---:|---:|---:|
| `.sqlite` | 905 | 366.03 | 821 | 228.11 |
| `.sqlite.zst` | 664 | 137.67 | 748 | 146.21 |
| `.gb2ds` | 1,046 | 50.07 | 1,046 | 50.07 |
| `.jsonl` | 1,879 | 39.15 | 1,879 | 39.15 |
| `.csv` | 2,589 | 13.21 | 2,589 | 13.21 |
| `.tar.zst` | 6 | 5.80 | 6 | 5.80 |
| `.json` | 11,707 | 5.51 | 11,707 | 5.51 |
| `.gz` | 283 | 2.96 | 283 | 2.96 |
| `.pack` | 8 | 1.46 | 8 | 1.46 |
| `.bin` | 14 | 0.19 | 14 | 0.19 |
| `(none)` | 3,813 | 0.15 | 3,813 | 0.15 |
| `.js` | 9,373 | 0.13 | 9,373 | 0.13 |
| `.log` | 3,007 | 0.04 | 3,007 | 0.04 |
| `.txt` | 2,073 | 0.03 | 2,079 | 0.04 |

## 4. Ranked areas (depth 3; before → after)

| # | Area | GiB before | GiB after |
|---:|---|---:|---:|
| 1 | `research/vg-l0-staged-stop/cache` | 63.25 | 63.25 |
| 2 | `research/gpu-phase10/cache` | 56.62 | 46.65 |
| 3 | `research/multi-security-d1-pool/cache` | 42.99 | 42.99 |
| 4 | `research/gpu-phase3/cache` | 37.60 | 2.83 |
| 5 | `research/d1-downside-protection-campaign/cache` | 37.12 | 37.12 |
| 6 | `research/msft-d1-growth/cache` | 37.05 | 37.05 |
| 7 | `research/vg-l0-n-successor/cache` | 36.11 | 36.11 |
| 8 | `research/gdx-d1-growth/cache` | 29.30 | 29.30 |
| 9 | `research/gpu-phase7/cache` | 25.75 | 3.48 |
| 10 | `research/gpu-phase8/cache` | 25.13 | 25.13 |
| 11 | `research/gpu-phase5/cache` | 23.77 | 4.17 |
| 12 | `research/gpu-phase9/cache` | 23.28 | 23.28 |
| 13 | `research/gpu-phase4/cache` | 22.69 | 2.05 |
| 14 | `research/gpu-phase6/cache` | 21.84 | 1.71 |
| 15 | `research/tsla-d1-growth/cache` | 20.08 | 20.08 |
| 16 | `research/vg-l0-risk-envelope-stage-b/cache` | 17.46 | 17.46 |
| 17 | `research/study9-phase-b/results` | 16.16 | 16.16 |
| 18 | `research/gpu-phase2/cache` | 13.20 | 1.22 |
| 19 | `.cache/vg-d1-growth-expanded/jobs` | 12.53 | 12.53 |
| 20 | `.cache/vg-l0-risk-families/jobs` | 9.70 | 9.70 |
| 21 | `research/gpu-phase3/results` | 6.91 | 6.91 |
| 22 | `.cache/vg-l0-full-joint/jobs` | 6.40 | 6.40 |
| 23 | `.cache/storage-cleanup-2026-11-21/quarantine` | 5.80 | 5.80 |
| 24 | `research/study7-stability-first-d1/results` | 4.40 | 4.40 |
| 25 | `.cache/vg-l0-shadow-eligibility/jobs` | 4.32 | 4.32 |
| 26 | `research/gpu-phase10/results` | 3.97 | 3.97 |
| 27 | `.cache/vg-d1-growth-joint/jobs` | 3.82 | 3.82 |
| 28 | `.cache/vg-lifecycle-matched-optimization/jobs` | 3.68 | 3.68 |
| 29 | `data/vintages/pre-study9-2026-11-02` | 3.51 | 3.51 |
| 30 | `.cache/vg-l0-session-hold/jobs` | 3.38 | 3.38 |
| 31 | `.cache/c4-gdx-growth-partner/jobs` | 3.22 | 3.22 |
| 32 | `.cache/growth140-vgt-stable/jobs` | 3.21 | 3.21 |
| 33 | `research/vg-l0-risk-envelope-pilot/cache` | 3.07 | 3.07 |
| 34 | `data/vintages/study9-train-2024` | 2.74 | 2.74 |
| 35 | `.cache/vgt-d1-growth-joint/jobs` | 2.48 | 2.48 |
| 36 | `.cache/growth-etf-screening/jobs` | 2.29 | 2.29 |
| 37 | `research/gpu-phase7/results` | 2.09 | 2.09 |
| 38 | `research/gpu-phase8/results` | 2.02 | 2.02 |
| 39 | `research/gpu-phase4/results` | 1.95 | 1.95 |
| 40 | `research/gpu-phase9/results` | 1.95 | 1.95 |

## 5. Classification and action of every candidate group (the action ledger, `LEDGER.csv`)

| ID | Paths | Owner | GiB | Files | Classification | Action | Result | Freed (statvfs) | Net of the kept .zst |
|---|---|---|---:|---:|---|---|---|---:|---:|
| D1 | `research/gpu-phase10/cache/restore/*` | gpu-phase10 (branch research/d1-downside-protection; COMPLET | 9.98 | 2 | verified duplicate | remove (after sha256 = manifest original and retained .zst decompresses to the s | 2/2 done; 0 skipped | 9.98 GiB | 9.98 GiB |
| Z1 | `research/gpu-phase3/cache/replay/*/archive.sqlite | research/gpu-phase3/cache/a3-qualify/*` | gpu-phase3 (main; COMPLETE; acceptance superseded 6x) | 37.01 | 13 | unique completed evidence | lossless zstd in place (archive.sqlite -> .zst) | 13/13 done; 0 skipped | 37.01 GiB | 34.77 GiB |
| Z2 | `research/gpu-phase4/cache/replay/*/archive.sqlite | research/gpu-phase4/cache/a3-qualify/*` | gpu-phase4 (main; COMPLETE; gb4 never accepted) | 21.98 | 12 | unique completed evidence | lossless zstd in place | 12/12 done; 0 skipped | 21.98 GiB | 20.64 GiB |
| Z3 | `research/gpu-phase2/cache/mini-opt/*/archive.sqlite | research/gpu-phase2/cache/a3-qualify` | gpu-phase2 (main; COMPLETE; superseded) | 12.82 | 10 | unique completed evidence | lossless zstd in place | 10/10 done; 0 skipped | 12.82 GiB | 11.98 GiB |
| Z4 | `research/gpu-phase5/cache/replay/*/archive.sqlite` | gpu-phase5 (main; COMPLETE; superseded) | 20.88 | 8 | unique completed evidence | lossless zstd in place | 8/8 done; 0 skipped | 20.88 GiB | 19.60 GiB |
| Z5 | `research/gpu-phase6/cache/jobs/*/archive.sqlite` | gpu-phase6 (main; COMPLETE; superseded) | 21.44 | 12 | unique completed evidence | lossless zstd in place (datasets, locks, owner/complete files kept) | 12/12 done; 0 skipped | 21.44 GiB | 20.14 GiB |
| Z6 | `research/gpu-phase7/cache/jobs/*/archive.sqlite` | gpu-phase7 (main; COMPLETE; record bb0e3fcf superseded) | 23.79 | 29 | unique completed evidence | lossless zstd in place (FULL.gb2ds*, fixtures, datasets kept) | 29/29 done; 0 skipped | 23.79 GiB | 22.26 GiB |
| Z7 | `research/gpu-phase9/cache/jobs/*/archive.sqlite` | gpu-phase9 (main; COMPLETE; record 9ebb33ce superseded by P1 | 21.71 | 21 | unique completed evidence | RESERVE: lossless zstd only if free space after Z1-Z6 < 300 GiB | not applied | — | — |
| C01 | `research/gpu-phase8/cache/*` | gpu-phase8 (branch research/vg-l0-staged-trailing-stop recor | 25.13 | 446 | unique completed evidence | defer (eligible for lossless zstd; target met without it) | — | — | — |
| C02 | `research/gpu-phase10/cache/jobs/* | research/gpu-phase10/cache/attempt-1/*` | gpu-phase10 (branch record 9dbf0962) | 45.92 | 517 | unique completed evidence | defer (eligible for lossless zstd) | — | — | — |
| R01 | `research/gpu-phase5/cache/a3-qualify/*` | gpu-phase5 | 1.06 | 3 | protected or uncertain | retain | — | — | — |
| R02 | `research/gpu-phase[2-9]/cache/* | research/gpu-phase10/cache/*` | GPU phases | 8.15 | 1096 | protected or uncertain | retain (everything in these caches that is not in D1/Z1-Z7) | — | — | — |
| R03 | `research/gpu-phase*/build/*` | GPU phases | 0.11 | 44 | protected or uncertain | retain | — | — | — |
| C03 | `research/vg-l0-staged-stop/cache/*` | vg-l0-staged-stop (branch; COMPLETE, awaiting review) | 63.25 | 160 | unique completed evidence | defer (eligible for lossless zstd; hashes in the branch job-archives.sha256 stay | — | — | — |
| C04 | `research/vg-l0-risk-envelope-stage-b/cache/* | research/vg-l0-risk-envelope-pilot/cache/*` | risk-envelope Stage B / pilot (COMPLETE) | 20.54 | 251 | unique completed evidence | defer (eligible for lossless zstd) | — | — | — |
| C05 | `research/vg-l0-n-successor/cache/*` | vg-l0-n-successor (COMPLETE) | 36.11 | 480 | unique completed evidence | defer (pilot/engineering archives eligible for zstd) | — | — | — |
| C06 | `research/msft-d1-growth/cache/* | research/gdx-d1-growth/cache/* | research/tsla-d1-growth` | completed single-security studies / closed D1 downside-prote | 124.70 | 6309 | unique completed evidence | defer (jobs already .zst; pilots and per-job datasets are candidates for owner r | — | — | — |
| C07 | `.cache/vg-d1-growth-expanded/* | .cache/vg-d1-growth-joint/jobs/* | .cache/vg-lifecycle-ma` | older studies in .cache | 38.48 | 3692 | unique completed evidence | defer / retain (some archives are byte-pinned or read in place) | — | — | — |
| C08 | `research/gpu-phase*/results/raw-large/*` | GPU phases | 23.39 | 728 | unique completed evidence | defer (JSONL dumps; P3 holds map references of committed bench verifications) | — | — | — |
| C09 | `research/study7-stability-first-d1/results/cache/*` | study7 | 4.37 | 35 | reproducible disposable artifact (≈16 CPU-h) | defer | — | — | — |
| P01 | `research/multi-security-d1-pool/*` | MSD1 (ACTIVE: A03 pending) | 43.46 | 3277 | protected or uncertain | retain unchanged | — | — | — |
| P02 | `research/study9-phase-b/results/cache/*` | study9-phase-b | 15.64 | 70 | protected or uncertain | retain | — | — | — |
| P03 | `.cache/storage-cleanup-2026-11-21/*` | 2026-11-21 cleanup | 5.80 | 26 | protected or uncertain | retain (rollback bundles; purge needs authorization, not before 2026-12-21) | — | — | — |
| P04 | `data/*` | canonical market data | 11.25 | 686 | protected or uncertain | retain unchanged | — | — | — |
| P05 | `state/*` | Strategy Lab live state | 1.14 | 2739 | protected or uncertain | retain unchanged | — | — | — |
| P06 | `.git/*` | Git | 1.50 | 2653 | protected or uncertain | retain unchanged (no gc/prune/repack) | — | — | — |
| P07 | `.cache/gpu-backend/* | .cache/phenotype/* | .cache/frozen-sources/*` | official preflight caches | 0.15 | 25 | protected or uncertain | retain | — | — | — |
| X01 | `*/dataset/*.gb2ds and other .gb2ds copies (cross-cutting; already counted in the rows abov` | many studies and GPU phases | 49.80 | 1025 | verified-duplicate candidates | defer: owner decision (job namespaces; one retained copy per hash; FULL exports  | — | — | — |
| REST | `everything else in the project (tracked files, results, src, apps, node_modules, small cac` | project | 32.19 | 57790 | protected or uncertain | retain | — | — | — |

The planning version of this ledger, written before any action, is `LEDGER.plan.csv`; rows are measured from the
pre-action listing. X01 is cross-cutting (its bytes are already inside other rows).

## 6. Outside the project on `/` (inventoried read-only; nothing touched)

| GiB | Path | Relation | Treatment |
|---:|---|---|---|
| 67.51 | `/srv/ai-trading` | a separate project (not margin-trading) | external/unrelated: not modified |
| 4.55 | `/home/chad/.local/share/strategy-lab/releases/08b86ccac4d0` | the live Strategy Lab service release (locked worktree) | protected |
| 4.51 | `/home/chad/.local/share/strategy-lab/releases/15a7b64638df` | previous Strategy Lab release (locked: "do not prune") | owner review only |
| 4.94 | `/home/chad/.local/share/margin-trading-gpu` | CUDA toolkit (verifier --rebuild), acceptance pins, Phase 12 evidence, handoffs | protected |
| 0.95 | `/home/chad/.local/share/Trash` | desktop trash (user files) | external: not modified |
| 0.81 | `/home/chad/.local/share/claude` | Claude Code versions | external |
| 3.46 | `/home/chad/.cache` | user caches (browsers, tools) | external |
| 3.09 | `/home/chad/.config` | user configuration | external |
| 1.63 | `/home/chad/.vscode` | editor extensions | external |
| 1.21 | `/home/chad/backups` | backups (incl. Strategy Lab) | protected |
| 0.72 | `/home/chad/.npm` | npm cache | external (no broad package-cache purge) |
| 0.72 | `/home/chad/.codex` | another tool's data | external |
| 0.63 | `/home/chad/.claude` | Claude Code data | external |
| 0.57 | `/home/chad/snap` | snap user data | external |
| 10.09 | `/usr` | operating system | external |
| 4.87 | `/var` | operating system (partial without root; Docker data inside) | external |
| 0.44 | `/opt` | operating system | external |
| 0.30 | `/boot` | operating system | external |
| 8.00 | `/swap.img` | swap file | external |
| 3.29 GB | Docker: 2 unused images, 25 empty volumes, 0 containers | no project relation | external: no prune |
| — | `/tmp` (tmpfs: RAM, not on `/`) | test leftovers `/tmp/preview-repo-*` (30) and session scratch | not a `/` consumer |

No deleted-but-open file holds space on `/` (`lsof +L1`: only memfd objects).
