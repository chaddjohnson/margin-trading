# Storage policy for research campaigns on Apollo (proposal, Maintenance 01, 2026-12-05)

Status: **proposed, not adopted.** It lives in this maintenance record. A later reviewed change could move it to
`docs/research/` or `docs/gpu/`, and the helper to `tools/storage/` (NEXT.md §3). It changes no standard, protocol,
engine, job runner or mandatory evidence rule. The helper is read-only: it measures and refuses, and never deletes or
kills anything.

## 1. Facts this policy is built on (measured on 2026-12-05)

- **One filesystem.** Everything the project writes lands on `/` (ext4, `/dev/nvme0n1p5`, 1,007 GiB). That includes
  the checkout, `~/.local/share/margin-trading-gpu`, the Strategy Lab releases and `.cache/`.
  - `/tmp` is a RAM-backed tmpfs, so files there use memory, not disk.
  - No other mount or archive destination exists. The NTFS partitions on the same NVMe are neither mounted nor
    authorized.
  - Moving a file to another directory on `/` frees nothing.
- **Available space.** "Available" means `statvfs` `f_bavail × f_frsize` (the `Avail` column of `df -B1`).
  - About 51 GiB of ext4 root-reserved blocks are already excluded from it.
  - Inodes are not a constraint: 2 % are used.
- **What fills the disk is SQLite job archives,** not results.
  - An evaluation archive costs **≈ 4.0–4.4 KB per evaluation raw** (A01: 403 GiB for 107.8 M points, 4,016 B/point;
    Phase 12 pool mini-jobs: 4,353 B per evaluation).
  - Lossless zstd keeps **4–9 %** of that: A01 0.0593 (238 B/point); this maintenance, 0.0417–0.0846 on 84
    GPU-phase archives (0.0619 overall: 147.90 GiB → 8.54 GiB).
  - A01 alone would have needed 403 GiB had it not compressed each job after its records were committed. It kept
    23.9 GiB.
- **Per-job dataset exports are mostly redundant copies.** 1,115 `.gb2ds` files hold 52.3 GiB but only 90 distinct
  contents (2.5 GiB); 49.8 GiB are byte-identical copies.
  - Pool datasets (`.gb3ds`) are larger: 66.5 MB for D19 with 5 books, 108.4 MB for D21 with 4 books.
  - The job system already supports a shared, write-once dataset cache (`src/gpu-jobs/jobs.ts`: `datasetCache: { shared: … }`).
- **What was left uncompressed after completion is what refilled the disk.** That covers the GPU acceptance campaigns,
  the staged-stop study, Stage B, the pilots and the scratch restores. Free space fell from 309 GiB (2026-11-30) to
  161 GiB (2026-12-05).

## 2. Thresholds

| Threshold | Value on `/` | Meaning |
|---|---|---|
| Hard reserve | **100 GiB available** | No campaign or batch may start if its conservative peak would leave less. No maintenance operation may cross it either. |
| Warning | **120 GiB available** | Between stages, finish and checkpoint the current stage, then compress or archive completed jobs before starting the next stage. |
| Nominal budget | available − 100 GiB | With 250 GiB available, a campaign may add at most **150 GiB** at its peak, not 250. |
| Other mounts | their own reserve | If an output mount is ever added, it gets its own reserve in the estimate (`reserveGiB` per mount). Reserves are never pooled across filesystems. |

The study-level guards that already exist stay as they are. MSD1, TSLA, GDX and n-successor `launchGuard` refuse a stage
when free space falls below its archive estimate plus 60 GiB, and `tools/d1-gdx-emergency-protection` uses a 60 GiB guard.
This policy adds the campaign-level 100 GiB reserve **in front of** those guards.

## 3. Before a campaign: a peak estimate, then `plan`

1. **Write an estimate file** (format in `helper/storage_preflight.py`) listing every component of the **peak
   simultaneous** extra use, each with a basis:
   - job archives at their raw size while jobs are in flight;
   - compressed archives retained;
   - candidate, qualification and selection records;
   - SQLite `-wal` and `-shm` sidecars;
   - per-job and shared GPU datasets (`.gb2ds` / `.gb3ds`);
   - intermediate exports and raw JSONL;
   - logs;
   - archive construction (the `.zst` being written);
   - restore verification (a scratch restore of the largest job).
2. **Base each component on measured sizes,** in this order of preference:
   - earlier jobs of the same kind (`storage/JOB_ACTIONS.jsonl`, the archive manifests);
   - a pilot;
   - the study's own `archiveBytesPerFresh`.
   A component that has not been measured is written as `"unknown"`. The helper then **refuses** the plan and names the
   item. It never counts an unknown as zero.
3. **Run the plan and keep the result with the stage records:**
   `python3 -I docs/storage-cleanup/2026-12-05/helper/storage_preflight.py plan <estimate.json> --out <stage>/storage-preflight.json`
   - **Exit 2 (REFUSE):** do not start. Reduce the peak (smaller batches, compress at close, a shared dataset cache,
     delete per-job datasets after sealing) or reclaim space first. Then re-run.
   - **Exit 0 with WARN:** the projected margin is under 120 GiB. Start only with `monitor` between stages.

## 4. During a campaign

- **Between stages and job batches,** run
  `python3 -I docs/storage-cleanup/2026-12-05/helper/storage_preflight.py monitor research/<study>/cache`:
  - exit 0: continue;
  - exit 1 (WARN, under 120 GiB): finish and checkpoint the current stage, compress the completed jobs, re-check;
  - exit 2 (STOP, at or under 100 GiB): start nothing further.
  Use it in fail-fast chains (`set -e`, test its status).
- **To stop safely,** use the runners' own controls: let the current job finish and seal; stop or kill with
  `--resume`, which resumes from the archive; sealed stages refuse reruns. This policy adds no process killer and no
  automatic deletion.
- **If a runner cannot checkpoint safely mid-stage,** run smaller batches so that one batch's peak fits the margin.
  That limitation goes in the study's checkpoint.
- Check `df -B1 /` at every checkpoint update and record it in `RESEARCH_RECOVERY.md`.

## 5. After a campaign (or after each symbol / cutoff / pool batch)

1. **Compress at close.** Every completed, inactive job archive, **pilots and engineering jobs included**, is compressed
   losslessly in place. The proven procedure is `tools/multi-security-d1-pool/jobzstd.py`, or this maintenance's
   `tools/zarchive.py`:
   - nothing has the archive open; its WAL is empty;
   - `PRAGMA quick_check` through a read-only immutable URI;
   - the sha256 is taken during the same read that feeds zstd;
   - `zstd -t`, then a streamed decompression must hash equal to the original;
   - one restore test per batch, including a read with the project's own reader;
   - the `.zst` is published atomically next to the original, and only then is the original removed;
   - every step is logged with its hashes in the study's `storage/JOB_ACTIONS.jsonl`.
2. **Remove per-job dataset exports after the job's records are sealed,** or use one shared write-once cache per door
   or pool-door.
   - They are deterministic exports of pinned canonical data.
   - **Never delete the only copy of a FULL or validation-window export.** Re-creating it would mean opening the
     validation data.
3. **Do not produce detail the standard does not require.**
   - Risk envelopes, raw JSONL and per-candidate detail go to shortlisted candidates and finalists.
   - Mandatory sealed, qualification and acceptance evidence is never reduced to save space.
4. **Remove read-only scratch restores** of compressed archives when the task that needed them closes. Their retained
   copy is the `.zst` plus its manifest hash. Phase 10's two copies (10.7 GB) had stayed behind.
5. **Record disk usage in the handoff:** `df -B1 /` before and after, the archive totals, and the compression ledger.
   - Keep local evidence (archives, ledgers, manifests) separate from handoff bundles. Bundles never contain archives,
     licensed data or datasets; they list them in `EXCLUSIONS.txt` with sizes, hashes and recovery commands.

## 6. Cleanup and restore conventions

- **Classes:**
  - protected or uncertain: kept;
  - verified duplicate: identical bytes, a retained copy, references checked, a recovery path;
  - reproducible disposable artifact: generated and inactive, with a documented rebuild;
  - unique completed evidence: lossless archive only, never deletion;
  - external or unrelated: inventoried only.
  Unknown means protected.
- **Ledger first.** Every action is preceded by a dry-run manifest (lstat identity, sidecars, Git class, open handles,
  completion marker) and an action ledger. Actions run in small batches with a re-check, logged append-only with
  `statvfs` gains.
- **Restore** is always `test ! -e <a> && zstd -d <a>.zst -o <a>`, then compare the sha256 with the archive index. Never
  restore over an existing or newer file. Readers fail closed on a compressed job ("unable to open database file").
- **Forbidden:**
  - `git gc --prune`, `git clean -fdx`, forced worktree removal;
  - deleting a whole `cache/` by pattern;
  - global Docker or package-cache prunes;
  - touching canonical data, live Strategy Lab state, acceptance pins or evidence;
  - a test or verifier dependency at its live path.

## 7. A03 storage readiness (planning input only; A03 is not authorized and nothing was generated)

The estimates were computed with the helper on the measured post-maintenance state. The inputs are in
`helper/estimates/*.json` and the outputs in `helper/estimates/*.report.json`.

Verdicts are at 300.14 GiB available after this maintenance. The reserve is 100 GiB, so the nominal maximum
additional use is 200.14 GiB.

| Scenario (draft A03 plan: 112 pools, 9,072 configurations, provisional 18 M-evaluation ceiling) | Peak GiB | Projected remaining | Verdict |
|---|---:|---:|---|
| 18 M, worst case: nothing compressed or cleaned until the end | 138.19 | 161.95 GiB | **PASS** |
| 18 M with compress-at-close and shared or deleted per-job datasets | 83.60 | 216.55 GiB | **PASS** |
| Primary-only screen at the draft's 2 M ceiling, worst case | 66.67 | 233.48 GiB | **PASS** |
| Sensitivity: the 18 M worst case with every pool-door dataset exported twice | 182.61 | 117.53 GiB | **WARN** (under 120) |
| The same 18 M worst case at the 250 GiB minimum target | 138.19 | 111.81 GiB | WARN (arithmetic; not run) |
| An estimate with an unmeasured component | — | — | **REFUSE** (by design) |

**Components:**
- Raw archives: 18 M × 4,800 B = 80.5 GiB. The 4,800 B per evaluation is the study's own `archiveBytesPerFresh`; the
  measured values are 4,016 (A01) and 4,353 (Phase 12 pool mini-jobs).
- Pool datasets for 112 pools × 4 doors at 4.5 MB per book-year with 3.5 books on average: 44.4 GiB. This is an upper
  bound with no sharing.
- Records: 2 GiB.
- Compression temp plus one restore test: 11.3 GiB.

**Uncertainty, stated plainly:**
- A03's job structure (jobs per pool and door, and whether selection and confirmation share a job) is undecided. It
  scales the dataset term, from 0.6 GiB when datasets are deleted after each job to about 90 GiB if each pool-door is
  exported twice.
- The per-evaluation size of pool records is measured only on Phase 12's 414-evaluation mini-jobs.
- The book-year dataset rate is measured on two pools only.
- The 18 M ceiling is the brief's provisional figure. The draft amendment proposes 2 M (primary-only) or 12 M (with
  alternates; expected about 13 M including folds).

**Recommendation:** adopt compress-at-close (the MSD1 protocol already requires it, AD10 / §13) and a shared or
delete-after-seal dataset policy in A03's protocol. Measure the per-job archive and dataset sizes in A03's pilot, and
run `plan` with those measured values before the first official stage.
