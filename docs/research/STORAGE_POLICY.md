# Storage policy for research campaigns on Apollo

Status: **adopted** 2026-12-05 (the owner's MSD1 assignment 03 brief §0.3 adopts Maintenance 01's proposal). It is a
repository practice, not part of the optimization standard: it changes no standard rule, gate, budget or evidence
requirement. Provenance: the proposal and its measurements are Maintenance 01's records (branch
`cleanup/storage-2026-12-05`, `docs/storage-cleanup/2026-12-05/STORAGE_POLICY.md`, `VERIFY.md`, `helper/estimates/`).
The helper `tools/storage/storage_preflight.py` is read-only: it measures and refuses; it never deletes, moves or kills.

## 1. Facts this policy is built on (measured 2026-12-05)

- **One filesystem.** Everything the project writes lands on `/` (ext4, 1,007 GiB): the checkout,
  `~/.local/share/margin-trading-gpu`, the Strategy Lab releases and `.cache/`. `/tmp` is a RAM-backed tmpfs (it costs
  memory, not disk). Moving a file to another directory on `/` frees nothing.
- **Available** means `statvfs` `f_bavail × f_frsize` (the `Avail` column of `df -B1`); ext4's root-reserved blocks are
  already excluded. Inodes are not a constraint (about 2 % used).
- **SQLite job archives fill the disk, not results.** An evaluation archive costs about 4.0–4.4 KB per evaluation raw
  (A01 of MSD1: 4,016 B; GPU Phase 12 pool mini-jobs: 4,353 B). Lossless zstd keeps 4–9 % of it (MSD1 A01 0.0593;
  Maintenance 01: 0.0417–0.0846 on 84 archives, 0.0619 overall).
- **Per-job GPU dataset exports are mostly redundant copies** of deterministic exports of pinned data (on 2026-12-05:
  1,115 `.gb2ds` files, 52.3 GiB, 90 distinct contents). Pool datasets (`.gb3ds`) are larger per door (66.5 MB for a
  5-book D19 door, 108.4 MB for a 4-book D21 door). The job system supports a shared write-once dataset cache
  (`src/gpu-jobs/jobs.ts` `datasetCache: { shared: <absolute dir> }`).
- **Archives left uncompressed after completion refill the disk** (free space fell from 309 GiB on 2026-11-30 to
  161 GiB on 2026-12-05 before Maintenance 01).

## 2. Thresholds

| Threshold | Value on `/` | Meaning |
|---|---|---|
| Hard reserve | **100 GiB available** | No campaign, batch or maintenance operation may start if its conservative peak would leave less. |
| Warning | **120 GiB available** | Between stages: finish and checkpoint the current stage, compress completed jobs, then re-check before the next stage. |
| Nominal budget | available − 100 GiB | With 250 GiB available a campaign may add at most 150 GiB at its peak. |
| Other mounts | their own reserve | A future output mount gets its own `reserveGiB` entry; reserves are never pooled across filesystems. |

Study-level launch guards stay as they are (for example the runners' "free space below the archive estimate + 60 GiB"
refusals); this policy adds the campaign-level reserve in front of them.

## 3. Before a campaign: a peak estimate, then `plan`

1. **Write an estimate file** (format in the helper's docstring) listing every component of the **peak simultaneous**
   additional use, each with a basis: job archives at raw size while in flight; compressed archives retained; records;
   SQLite `-wal`/`-shm`; per-job and shared GPU datasets; intermediate exports and raw JSONL; logs; compression
   temporaries (the `.zst` being written); a scratch restore of the largest job.
2. **Base each component on measured sizes** (earlier jobs of the same kind, a pilot, or the study's own bytes per
   evaluation). An unmeasured component is written `"unknown"`: the helper then **refuses** the plan and names it. It is
   never counted as zero.
3. **Run the plan and keep its report with the stage records:**
   `python3 -I tools/storage/storage_preflight.py plan <estimate.json> --out <stage>/storage-preflight.json`
   - exit 2 (REFUSE): do not start; reduce the peak (smaller batches, compress at close, shared or deleted datasets) or
     reclaim space with an authorized procedure, then re-plan;
   - exit 0 with WARN (projected margin under 120 GiB): start only with `monitor` between stages.
4. A pilot measures the actual archive bytes per evaluation and dataset sizes; re-plan with them before full stages.

## 4. During a campaign

- **Between stages and job batches:** `python3 -I tools/storage/storage_preflight.py monitor research/<study>/cache`
  — exit 0 continue; exit 1 (WARN, under 120 GiB) finish and checkpoint the current stage, compress completed jobs,
  re-check; exit 2 (STOP, at or under 100 GiB) start nothing further. Test its status in fail-fast chains.
- **Batch so that one running job cannot consume the reserve.** To stop, use the runners' own controls (finish and seal
  the current job; resume from the archive; sealed stages refuse reruns). This policy adds no process killer and no
  automatic deletion.
- Record `df -B1 /` at every checkpoint update in the task's `RESEARCH_RECOVERY.md` / `WORK_RECOVERY.md`.
- **Supervised campaigns** ([CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md) §7) apply these thresholds automatically,
  reading them from `tools/storage/storage_preflight.py`:
  - `campaign.py preflight` refuses to start below the reserve;
  - before every stage attempt, admission subtracts the stage's declared `diskPeakGiB` and blocks the campaign if the
    result would cut into the 100 GiB reserve;
  - under 120 GiB it sends a resource warning.

  Declare each stage's peak temporary disk use, including compression and restore temporaries, in its manifest. The
  campaign tool deletes nothing.

## 5. After each job batch and at the end

1. **Compress at close.** Every completed, inactive job archive (pilots and engineering jobs included) is compressed
   losslessly with an established tool (for example `tools/multi-security-d1-pool/jobzstd.py`): no open handle and an
   empty WAL; `PRAGMA quick_check`; the sha256 taken in the same read that feeds zstd; `zstd -t`; a streamed
   decompression hashing equal to the original; one restore test per batch with the project's own reader; atomic
   publication of the `.zst` before the original is removed; every step appended to the study's action ledger.
2. **Datasets:** use one shared write-once cache per door or pool door, or remove per-job exports after the job's
   records are sealed (they are deterministic exports of pinned data). **Never delete the only copy of a FULL or
   validation-window export** — re-creating it would open the validation data.
3. **Do not produce detail the standard does not require** (risk envelopes, raw JSONL and per-candidate detail go to
   shortlisted candidates and finalists), but never reduce mandatory sealed, qualification or acceptance evidence.
4. **Remove read-only scratch restores** when the task that needed them closes (the `.zst` plus its manifest hash is
   the retained copy).
5. **Handoff:** record `df -B1 /` before and after, archive totals and the compression ledger. Bundles never contain
   archives, licensed market data or datasets; they list them in `EXCLUSIONS.txt` with sizes, hashes and recovery
   commands.

## 6. Cleanup and restore conventions

- **Classes:** protected or uncertain (kept); verified duplicate (identical bytes, a retained copy, references checked,
  a recovery path); reproducible disposable artifact (generated, inactive, documented rebuild); unique completed evidence
  (lossless archive only, never deletion); external or unrelated (inventoried only). Unknown means protected.
- **Ledger first:** a dry-run manifest (identity, sidecars, Git class, open handles, completion marker) and an action
  ledger before any action; small batches with a re-check; an append-only log with the `statvfs` gains.
- **Restore** is `test ! -e <a> && zstd -d <a>.zst -o <a>`, then the sha256 against the archive index. Never restore over
  an existing or newer file. Readers fail closed on a compressed archive.
- **Forbidden without separate authorization:** `git gc --prune`, `git clean -fdx`, forced worktree removal; deleting a
  whole `cache/` by pattern; global Docker or package-cache prunes; touching canonical data, live Strategy Lab state,
  acceptance pins or evidence; moving a test or verifier dependency away from its live path.

## 7. Sealed files after a checkout or merge

Git stores only the executable bit, not the ordinary read-only bit. A checkout, switch, merge or fresh clone that
creates or rewrites a sealed research file leaves it mode 0664 although its content is unchanged, and guards that
require sealed inputs to be read-only then refuse them. **After every branch switch, merge of `main` or clone that
touches `research/`:**

1. `node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check --out <json>` (read-only;
   exit 1 when a sealed file whose content verifies is writable).
2. Restore modes only with `… seal-protect.ts --apply --out <json>`, which changes the mode of exactly those sealed files
   that exist, are regular tracked unmodified files and equal their latest recorded sha256. It never changes content.
3. A file whose content does **not** verify is a finding to report — never reseal altered content to make a check pass.

## 8. Worked example

Maintenance 01's estimates for the draft MSD1 assignment 03 (`docs/storage-cleanup/2026-12-05/helper/estimates/` on
branch `cleanup/storage-2026-12-05`) show the format: raw archives at the study's bytes per evaluation, pool datasets per
book-year, records, compression temporaries and one restore, with a REFUSE example for an unmeasured component.

## 9. Tests

`python3 -I -m unittest discover -s tools/storage -p 'test_*.py' -v` (11 tests: unknown items refused, the reserve
boundary, per-mount reserves, the warning threshold, inodes, input errors, monitor levels, a read-only CLI run). The
helper is Python and evaluates nothing; it has no npm script because the repository's npm-script census lives in a file
pinned by the GPU acceptance record (`src/gpu-backend/tests/policy.test.ts`), and registering a new script there would
make the record STALE.
