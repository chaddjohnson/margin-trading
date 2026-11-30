# Storage cleanup 2026-11-30 — recovery checkpoint

**Status: COMPLETE.** Updated 2026-11-30T08:15:03Z (UTC, from `date -u`). All stages done. Category A removed and verified; every
other action is a proposal awaiting the user's approval (REPORT.md §6). Push: see "Delivery" below.

- **Brief:** the user's "Claude Code task: audit and safely reclaim storage in Apollo's margin-trading project"
  (uploaded Markdown, 12,322 bytes, sha256 `18c15bf24df886ee5ba26c44a4579075bad6420954c172d9dc16b53819a8973d`; read in
  full, final section "Decision standard" present).
  - Authorized: the audit; removal of **Category A only**; verification; the report. The user's message also asked for
    the Git commit and push.
  - Not authorized: anything in Categories B, C or D; anything outside the project.
- **Outcome:** 12 scratch Strategy Lab build directories removed (48 files, 34 directories), **36,978,688 B**
  (measured = estimated).
  - Project `du`: 568,772,747,264 → 568,736,440,320 B. `df` used: 693,843,767,296 → 693,811,757,056 B (the window
    includes unrelated writes; see REPORT.md §1).
  - Approval packages Z-A…R-3: ≈ 326 GiB estimated net.
- **Environment:**
  - host `apollo`; root `/home/chad/projects/margin-trading`, ext4 on `/dev/nvme0n1p5` mounted at `/`;
  - branch `cleanup/storage-2026-11-30`, created from `research/msft-d1-growth` @ `0e5d943b` (clean, no working-tree
    change);
  - worktrees: the main checkout, plus the locked Strategy Lab release checkout
    `~/.local/share/strategy-lab/releases/15a7b64638df` (outside the project; untouched);
  - Node from `.node-version` (v24.21.0); no memory or heap settings involved.
- **Running processes:** none started by this task. `strategy-lab.service` (PID 3202973) holds
  `state/strategy-lab/strategy-lab.sqlite{,-wal,-shm}` open, unchanged and healthy.

## Stages
| Stage | Status | Times (UTC) | Outputs |
|---|---|---|---|
| 1 Baseline + inventory (read-only) | complete | 07:46:46Z | `verify/pre/{df,du,git}*`, `inventory.json` |
| 2 Classification A–D | complete | — | REPORT.md §4; `A_MANIFEST.json` (ok, 0 pins; 12 hash hits classified as the 11-21 removal records of identical builds) |
| 3a Pre-removal checks | complete | 07:59:09–08:03:57Z | `verify/pre/`: verify-acceptance VERIFIED; preflight --all 33 PASS; seal-protect 1612/1558/11/43; npm test 1978 tests, 0 fail, 4 skipped |
| 3b Category A removal | complete | 08:06:16Z | `ACTIONS.jsonl`: 12 `a-removed`, 0 blocked; the statvfs gain of each batch = its du |
| 4 Post verification | complete | 08:06:46–08:11:34Z | `verify/post/`: all checks identical to pre; `fingerprint-diff.json` ok (82/82 removals; 0 unexplained; 94 mtime-only test or rebuild touches explained) |
| 5 Report, commit, push | complete | — | REPORT.md; commit and push in "Delivery" |

**Commands** (working directory: the repository root):
- `python3 -I -B docs/storage-cleanup/2026-11-30/tools/a-manifest.py --out docs/storage-cleanup/2026-11-30/A_MANIFEST.json`
- `bash docs/storage-cleanup/2026-11-30/tools/checks.sh pre|post <scratchpad>/checks`
- `python3 -I -B docs/storage-cleanup/2026-11-30/tools/a-remove.py --manifest docs/storage-cleanup/2026-11-30/A_MANIFEST.json --actions docs/storage-cleanup/2026-11-30/ACTIONS.jsonl`
  (idempotent: it skips targets that ACTIONS.jsonl records as removed)
- `python3 -I -B docs/storage-cleanup/2026-11-30/tools/fingerprint-diff.py <pre.tsv> <post.tsv> --manifest … --out docs/storage-cleanup/2026-11-30/verify/post/fingerprint-diff.json --explain-window 1796025549 1796025837 "<pre npm test>" --explain-path apps/strategy-lab/node_modules/.vite-temp "<vite build>"`

## Deliverables (sha256, recomputed from disk)
| File | sha256 |
|---|---|
| REPORT.md | `e7b249b99e230d71cb9f97a675828b3a6b491a0d5b2a764ce995ef227d78f1e3` |
| A_MANIFEST.json | `bf54847105b0f662d452b01ff06b7cfb3403acdb07241729bf029da5ee0800e3` |
| ACTIONS.jsonl | `e50096417e9171892eaa630abeb561cd9699f0778c046bff5e9a8fedbcf4de2c` |
| inventory.json | `677d84bb5eeb6bda8772d0c5d94ae12d43ab66cfa1993188fafb511aab160378` |
| verify/post/fingerprint-diff.json | `e66df93f7ef02c0a2bfa4181c754cbca5e4d5dadeba8d5736f2c35e2ed2425c3` |
| fingerprint listings (scratchpad only, too large to commit) | pre `a47f36f3cbb83babc51aed6536efba60751af5141543861d1611b2b20c72e6ef`, post `2132e3dfc08845d7abd74f625628105b823ba4597281d6e6249949a2397c2fca` |

## On disk versus in memory
Everything is on disk. The session scratchpad holds only the large raw listings and npm logs, whose digests are
recorded above. Nothing needed for a decision lives only in the conversation.

## Guards
- **Do not rerun:** the Category A removal is complete (the tool skips recorded targets). There is nothing to resume.
- **Never touch without the user's approval:** every B, C or D item in REPORT.md §4; the 2026-11-21 quarantine
  (keep until at least 2026-12-21); every `.zst` archive; `state/`; `data/`; Phase 9 raw state; acceptance
  evidence; `build/` binaries; anything outside the project.
- **Next gate (user):** approval of any of Z-A, Z-B, Z-C, Z-D, Z-E, R-1, R-2 or R-3 (REPORT.md §6). Each needs its own
  dry-run manifest, per-item verification, action log and post-verification, following the 2026-11-21 `zcompress.py`
  procedure.

## Disclosures
- The fingerprint diff first failed closed on 94 mtime-only changes. 93 come from the pre-cleanup `npm test` run
  (the goldenMaster tests rewrite `data/trailing-buy-entry/**`; tests regenerate `src/four-family/generated`), and one
  from the rebuild check (`apps/strategy-lab/node_modules/.vite-temp`). They are classified explicitly in the tool.
- The rebuild check wrote only to the session scratchpad, apart from Vite's own transient `.vite-temp` directory
  (now empty).
- `checks.sh`'s npm summary pattern was corrected for the spec reporter after the pre run. The pre summary was
  re-extracted from the saved log; nothing was rerun.

## Delivery
- Commit `48b56d7af6ea844759196d4da9cae4167242040f` on `cleanup/storage-2026-11-30` (parent `0e5d943b`); pushed to
  `origin`. Verified at 2026-11-30T08:15:03Z: `git ls-remote origin cleanup/storage-2026-11-30` = `48b56d7a…`, equal to the local
  commit. This delivery record is the follow-up commit on the same branch.
- Not done, as instructed: no merge into `main`, no force-push, nothing deployed. The checkout returns to
  `research/msft-d1-growth` afterwards, as the 2026-11-21 cleanup did.
