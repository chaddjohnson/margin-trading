# Maintenance 01 — safe storage reclamation and research-campaign storage safeguards (summary)

**Date:** 2026-12-05 (apollo; times UTC). **Status: COMPLETE.** A03 was not started.

## Result

| | Before (13:57:23Z) | After (14:47:33Z) |
|---|---:|---:|
| `/` available (`df -B1`) | 172,653,240,320 B = **160.80 GiB** | 322,288,742,400 B = **300.15 GiB** |
| `/` used | 794.84 GiB (84 %) | 655.48 GiB (69 %) |
| Project allocated | 671.94 GiB | 532.59 GiB |

- **Reclaimed: +149,635,502,080 B = 139.36 GiB**, measured on the filesystem.
  - The action ledger accounts for it: 158,805,512,192 B freed − 9,167,839,232 B of `.zst` kept =
    149,637,672,960 B net. The 2.2 MB difference is this task's records and listings plus concurrent writes.
- **Targets: the minimum of 250 GiB is met (+50.15 GiB), and so is the preferred 300 GiB (+0.15 GiB).**
- The lowest free space at any point was 160.80 GiB, at the start: 60.8 GiB above the 100 GiB reserve. The peak
  temporary use was one 9.40 GiB scratch restore plus one 0.55 GB `.zst.partial`.
- The final margin above the reserve is **200.15 GiB**.

## What was done

Everything was preceded by the dry-run manifest (`DRY_RUN_MANIFEST.json`) and the action ledger (`LEDGER.plan.csv`),
and was applied in batches.

| Batch | What | Treatment | Files | Freed | Net |
|---|---|---|---:|---:|---:|
| D1 | GPU Phase 10's two read-only scratch restores of Assignment 3 archives | **verified duplicates removed**: sha256 = the 2026-11-21 manifest's original, and the retained `.zst` decompresses to the same bytes | 2 | 9.98 GiB | 9.98 GiB |
| Z1 | GPU Phase 3 final replays + A3 qualify replay | **lossless zstd in place** (`archive.sqlite` → `archive.sqlite.zst`) | 13 | 37.01 | 34.77 |
| Z2 | GPU Phase 4 replays (gb4, never accepted) + A3 qualify | lossless zstd | 12 | 21.98 | 20.64 |
| Z3 | GPU Phase 2 mini-optimizations + A3 qualify | lossless zstd | 10 | 12.82 | 11.98 |
| Z4 | GPU Phase 5 final replays | lossless zstd | 8 | 20.88 | 19.60 |
| Z5 | GPU Phase 6 campaign jobs | lossless zstd | 12 | 21.44 | 20.14 |
| Z6 | GPU Phase 7 acceptance-campaign jobs | lossless zstd | 29 | 23.79 | 22.26 |
| Z7 | GPU Phase 9 jobs (reserve) | **not applied**: the pre-registered rule ran it only below 300 GiB | 0 | — | — |

- **Superseded GPU phases on `main` only.** Every owner is COMPLETE, and no verifier, preflight, test or live reader
  uses the archives. The only readers are the phases' own completed report tools, which fail closed until a restore.
- **Lossless, nothing deleted.** Nothing of unique evidence was deleted: every archive is kept as `.zst` beside its
  original path. Datasets, fixtures, captures, locks, progress and owner files, builds, `FULL.gb2ds*` and every earlier
  `.zst` were left untouched.
- **Every archive verified:** the single-read sha256 equals a streamed decompression's sha256 and byte count; the
  source was unchanged; publication was atomic and no-overwrite.
- **One restore test per batch.** Each checked byte equality, the full `integrity_check`, row counts, mode and mtime,
  and the project's own Store reader reproducing the committed `archive-digest.json`.
- **Disclosed in VERIFY.md §5:** the first Z3 restore test failed and stopped the chain fail-safe.
  - The bytes were identical. The reference digest had been computed with Phase 2's documented legacy JSON encoding.
  - The check was corrected, and the retest passed.
- **Catalog:** `ARCHIVE_INDEX.json` / `.csv` lists 86 entries with unique IDs `M01-<batch>-<n>`, hashes, provenance and
  restore commands. `ORIGINALS.sha256` and `ARCHIVES.sha256` hold the checksums. Copies are kept apart from the
  archives.
- **Restore** one archive with `test ! -e <a> && zstd -d <a>.zst -o <a>`, then `sha256sum -c` against
  `ORIGINALS.sha256`.

## Protection and verification (VERIFY.md)

- These are identical before and after:
  - the GPU Phase 12 record (`16ca0f29…` = its out-of-band pin);
  - the independent verifier: VERIFIED, binary `0b5828e7…`, device;
  - gb12 in both locations, the Phase 12 evidence bundles, and all 10 acceptance pins;
  - research preflight: 36 PASS, MSD1 PASS;
  - the A01 and A02 handoff ZIPs (`eaf8acc5…`, `3f023711…`) and checksums (1,253 + 35; 120);
  - MSD1's 140 compressed job archives, its doors and frozen inputs, and the canonical data pins (hash-only);
  - the 2026-11-21 archives and quarantine;
  - the sealed-file census, the Git index, refs, stash, hooks and worktrees;
  - the live Strategy Lab service (same PID, healthy).
- A whole-project fingerprint diff found **0 unexplained changes**.
- **Pre-existing, unchanged:** 12 sealed files are mode 0664 with verified-equal content (GDX emergency, Phase 11 and
  Phase 12 results). They are reported, not modified.
- **Not run:** `npm test` (its suites read held-out-window prices and run CPU evaluations), GPU kernels, the rebuild
  verifier mode, the live official preflight. Nothing those cover was changed.

## Storage safeguards (STORAGE_POLICY.md, helper/)

- **Policy:**
  - a 100 GiB hard reserve and a 120 GiB warning;
  - a measured peak estimate before every campaign, in which unknowns are refused;
  - checks between stages using the runners' own checkpoint and stop;
  - compress-at-close for every completed job, pilots included;
  - per-job dataset exports removed after sealing, or a shared write-once cache;
  - disk figures recorded in every handoff.
- **Helper:** `helper/storage_preflight.py` (`plan` / `monitor`) is read-only and never deletes or kills. Its 11 tests
  all pass.

## A03 storage readiness (planning only; A03 is not authorized and nothing was generated)

**Storage is sufficient for A03.**

| Scenario | Peak estimate | Verdict at 300.14 GiB |
|---|---:|---|
| 18 M-evaluation ceiling, worst case (nothing compressed or cleaned until the end) | 138.19 GiB | **PASS** (161.95 GiB remain) |
| 18 M with compress-at-close and shared or deleted datasets | 83.60 GiB | **PASS** (216.55 GiB remain) |
| Primary-only screen at the draft's 2 M ceiling | 66.67 GiB | **PASS** |
| 18 M worst case with every pool-door dataset exported twice | 182.61 GiB | **WARN** (117.53 GiB remain) |

- The inputs are measured: 4,016–4,353 B per evaluation raw (the study's own 4,800 B is used) and a 0.0593 compression
  ratio from A01; 66.5–108.4 MB pool datasets from Phase 12.
- The main uncertainty is A03's undecided job structure, which governs the dataset term.
- Recommendation: put compress-at-close (already in MSD1's protocol) and a dataset policy in A03's protocol, and run
  `plan` with pilot-measured sizes before the first official stage.

## Residual risks and decisions needed (NEXT.md)

**Risks:**
- The remaining uncompressed raw state is about 228 GiB of `.sqlite`. It sits mostly in completed studies under
  review, plus 49.8 GiB of byte-identical dataset copies.
- The disk will refill if new campaigns do not compress at close.
- The 300 GiB preferred target was met by only 0.15 GiB. The next lossless packages are listed in NEXT.md §2:
  - datasets, about 50 GiB;
  - staged-stop, about 58 GiB;
  - Phase 10, about 42 GiB;
  - Phase 8, about 21 GiB;
  - Phase 9, about 20 GiB.

**Decisions:**
1. Accept the records, which are on the local branch `cleanup/storage-2026-12-05` (not pushed).
2. Authorize any further package.
3. Adopt the policy and helper, and require a storage plan in A03's protocol.
4. Decide whether to purge the 2026-11-21 quarantine after 2026-12-21.

## Records

| File | Content |
|---|---|
| `SUMMARY.md`, `VERIFY.md`, `INVENTORY.md`, `NEXT.md`, `STORAGE_POLICY.md` | the reports |
| `DRY_RUN_MANIFEST.json`, `LEDGER.plan.csv`, `LEDGER.csv`, `ACTIONS.jsonl` | the plan, the ledger before and after, the append-only action log |
| `ARCHIVE_INDEX.json`, `ARCHIVE_INDEX.csv`, `ORIGINALS.sha256`, `ARCHIVES.sha256` | the archive catalog and checksums |
| `inventory/`, `verify/pre/`, `verify/post/` | measured inventories and every check's raw output |
| `tools/` | snapshot, inventory, plan, ledger, dedupe, zarchive, consumer-digest, checks, fingerprint-diff, archive-index, inventory-report, run-batches (+ `-2`), bundle |
| `helper/` | `storage_preflight.py`, its tests, and the A03 estimates with their reports |
| `WORK_RECOVERY.md` | the task checkpoint |
