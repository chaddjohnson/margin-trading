# WORK_RECOVERY — Maintenance 01 (2026-12-05): safe storage reclamation and storage safeguards — COMPLETE

**Updated:** 2026-12-05T14:51:57Z (UTC, `date -u`). **Stage: COMPLETE.** Nothing is running. **Do not start A03** (it needs the
owner's authorization). Follow-ups need the owner's decisions (NEXT.md §4).

- **Brief:** `/home/chad/.claude/uploads/0225f7f7-e3bd-4922-9aa9-15149a02bcdf/307f86e2-D1_Multi_Security_Maintenance_01_Disk_Cleanup.md`
  (130 lines, sha256 `d4e85939aafafc83f66d210064e60656d1046cbb605fa8fca49740cca7d007ce`; read in full).
- **Result:** `/` available 172,653,240,320 B (160.80 GiB, 13:57:23Z) → 322,288,742,400 B (300.15 GiB, 14:47:33Z),
  a gain of +139.36 GiB. The 250 and 300 GiB targets are met; the reserve margin is 200.15 GiB.
- **Environment:**
  - host apollo; repository `/home/chad/projects/margin-trading` (ext4 `/dev/nvme0n1p5` on `/`);
  - checked-out branch `research/multi-security-d1-pool` @ `552e4460`, never switched;
  - the records are on the local branch `cleanup/storage-2026-12-05` (not pushed; the brief authorizes no push).
- **Maintenance-owned paths:** this directory (committed on the records branch, then removed from the study
  checkout's working tree) and `.cache/storage-cleanup-2026-12-05/`, which is git-ignored and holds:
  - `listings/`: full file listings pre/post, the dataset hash census;
  - `index-copy/`: an independent copy of the archive index and the action log;
  - `records/`: a readable copy of this directory as committed;
  - `handoff/`: the ZIP;
  - the batch logs.

## Stages

| # | Stage | Status | Output |
|---|---|---|---|
| S1 | Inventory (snapshot, du, file inventory, readers, owners, dataset hashes) | complete | `inventory/`, `verify/pre/` |
| S1b | Dry-run manifest (D1, Z1–Z7) | complete | `DRY_RUN_MANIFEST.json` |
| S2 | Pre-verification `bash docs/storage-cleanup/2026-12-05/tools/checks.sh pre` (13:57Z) | complete | `verify/pre/` (seal-protect exit 1 = pre-existing 12 writable seals) |
| S3 | Action ledger before actions | complete | `LEDGER.plan.csv` |
| S4 | Batches D1, Z1–Z6 (13:59:38Z → 14:47:21Z); Z7 not needed (≥ 300 GiB) | complete | `ACTIONS.jsonl` (86 removals, 84 .zst, 0 skips; Z3's first restore test failed on a reference-encoding mismatch, was diagnosed and retested PASS) |
| S5 | Post-verification `checks.sh post` (14:47Z) + fingerprint diff | complete | `verify/post/` (all identical; 0 unexplained changes) |
| S6 | Policy, helper (11/11 tests), A03 estimate | complete | `STORAGE_POLICY.md`, `helper/` |
| S7 | Reports, archive index, local commit, ZIP | complete | `SUMMARY.md`, `VERIFY.md`, `INVENTORY.md`, `NEXT.md`, `ARCHIVE_INDEX.*`; ZIP in `.cache/storage-cleanup-2026-12-05/handoff/` |

## Guards

- **Never delete** a `.zst` created here: they are the archives now. To restore: `ARCHIVE_INDEX.json` → `restore`
  commands, then check against `ORIGINALS.sha256`. Readers fail closed on a compressed job.
- **No rerun is needed.** `zarchive.py` and `dedupe.py` are restartable and would skip everything recorded as removed.
- **Not authorized here:** A03, adoption of the draft protocol, official GPU sessions, optimization, trading-logic
  changes, vintages, merges, pushes, validation access, deployment.

## Delivery (local only; no push is authorized)

- **Records commit:** `a92518bd34c8d692fbb50a45310ef86ae6ad35cf` on `cleanup/storage-2026-12-05`, parent `552e4460`.
  It adds this directory's 130 files and nothing else. This checkpoint line is in the next commit on the same branch.
- **Handoff ZIP:** `/home/chad/projects/margin-trading/.cache/storage-cleanup-2026-12-05/handoff/maintenance-01-storage-handoff.zip`
  (git-ignored), built 2026-12-05T14:52:20Z from `a92518bd`.
  - 278,849 bytes, sha256 `94200a5fc6243ffec67bf61563a5fdc116f5807b795a90ba3c59d269cd010280`.
  - `unzip -t` clean; a fresh extraction verified 132 files against the inner `CHECKSUMS.sha256`.
  - It contains no archive, data or dataset.
- **Readable copy** of the committed records: `.cache/storage-cleanup-2026-12-05/records/docs/storage-cleanup/2026-12-05/`
  (from `git archive`). The identical untracked copy was removed from the study checkout's working tree, so `git
  status` there is as before the task and `git switch cleanup/storage-2026-12-05` is not blocked.
- **View the records** without switching: `git show cleanup/storage-2026-12-05:docs/storage-cleanup/2026-12-05/SUMMARY.md`.
