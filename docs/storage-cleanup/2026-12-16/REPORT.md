# Storage Maintenance 02 — report

**Status:** the authorized one-time cleanup is COMPLETE and verified; the mandatory post-campaign storage lifecycle
(campaign operations 2.2.0, STORAGE_POLICY §10, optimization standard 6.0.0) is implemented and tested on branch
`engineering/storage-maintenance-02` (`62c7cab13` + records) and prepared for `main` on
`integration/storage-maintenance-02` (`f584e3d5b`, pushed, not merged: owner gate). Brief: `brief/BRIEF.md` (sha256 `2187acd99c79880e…`). Scope decisions with evidence: `DECISIONS.md`.

## 1. Outcome in numbers

- **Free space on `/` (`/dev/nvme0n1p5`):** 233,844,699,136 B (217.78 GiB) at 2026-12-16T22:56:23Z →
  473,378,586,624 B (440.87 GiB) at 23:50:11Z: **+239,533,887,488 B (+223.08 GiB)**.
- **Realized by the ledger (626 of 626 actions done, 0 skipped, 0 failed):** 244,556,738,560 B of allocated blocks
  freed (227.76 GiB); per-action `statvfs` gains 244,451,180,544 B.
- **Discrepancy:** observed change minus ledger = −5,022,851,072 B. Cause: another session created the worktree
  `~/.local/share/margin-trading-worktrees/sd05-f1f3` at 23:26:13Z (4,864,598,016 B) and `sd05-work`
  (44,089,344 B) during the run; the remaining 114,163,712 B are other concurrent writes (campaign records, test
  roots, session data). Inside the cleaned tree the change agrees with the ledger: `du -sB1` of the project fell by
  244,539,809,792 B against 244,556,738,560 B freed (the 16.9 MB difference is files written there meanwhile,
  mainly the other session's MSD1 SD05 records).
- **Input volume, not savings:** the audit's ~150 GiB of unique uncompressed archives was the candidate volume; the
  compressed sources totalled 212.05 GiB (archives and raw JSON/JSONL) and now occupy 16.69 GiB of `.zst`.

## 2. Savings by study (all actions)

| Study / area | Actions | Done | Freed, allocated (GiB) | Freed (bytes) |
|---|---:|---:|---:|---:|
| vg-l0-staged-stop | 14 | 14 | 56.86 | 61,050,859,520 |
| gpu-phase8 | 24 | 24 | 22.85 | 24,537,399,296 |
| gpu-phase10 | 23 | 23 | 22.29 | 23,932,502,016 |
| gpu-phase9 | 16 | 16 | 21.84 | 23,448,666,112 |
| vg-l0-n-successor | 35 | 35 | 18.55 | 19,920,977,920 |
| vg-l0-risk-envelope-stage-b | 11 | 11 | 15.05 | 16,158,965,760 |
| d1-downside-protection-campaign | 202 | 202 | 15.01 | 16,113,844,224 |
| msft-d1-growth | 73 | 73 | 8.43 | 9,048,612,864 |
| gdx-d1-growth | 81 | 81 | 8.43 | 9,046,650,880 |
| tsla-d1-growth | 82 | 82 | 7.16 | 7,685,636,096 |
| gpu-phase3 | 12 | 12 | 5.96 | 6,401,445,888 |
| .cache/storage-cleanup-2026-11-21 | 6 | 6 | 5.80 | 6,228,811,776 |
| .cache/vg-l0-session-hold | 9 | 9 | 2.94 | 3,152,769,024 |
| .cache/c4-gdx-growth-partner | 9 | 9 | 2.88 | 3,093,340,160 |
| .cache/growth140-vgt-stable | 4 | 4 | 2.56 | 2,747,731,968 |
| vg-l0-risk-envelope-pilot | 6 | 6 | 2.08 | 2,228,506,624 |
| .cache/vgt-d1-growth-joint | 5 | 5 | 1.95 | 2,093,264,896 |
| gpu-phase7 | 3 | 3 | 1.58 | 1,700,962,304 |
| gpu-phase5 | 3 | 3 | 1.58 | 1,694,789,632 |
| gpu-phase4 | 3 | 3 | 1.58 | 1,694,785,536 |
| gpu-phase6 | 3 | 3 | 1.58 | 1,694,785,536 |
| gpu-phase2 | 2 | 2 | 0.82 | 881,430,528 |

## 3. Savings by action group

| Group | Actions | Done | Skipped | Source bytes (GiB) | .zst created (GiB) | Freed, allocated (GiB) |
|---|---:|---:|---:|---:|---:|---:|
| D:H1 | 1 | 1 | 0 | 2.74 | 0.00 | 2.74 |
| D:H2 | 1 | 1 | 0 | 0.56 | 0.00 | 0.56 |
| D:H3 | 1 | 1 | 0 | 1.91 | 0.00 | 1.91 |
| D:H4 | 1 | 1 | 0 | 0.10 | 0.00 | 0.10 |
| D:H5 | 1 | 1 | 0 | 0.42 | 0.00 | 0.42 |
| D:H6 | 1 | 1 | 0 | 0.07 | 0.00 | 0.07 |
| A:d1-downside-protection-campaign | 197 | 197 | 0 | 10.94 | 0.00 | 10.94 |
| A:tsla-d1-growth | 81 | 81 | 0 | 4.92 | 0.00 | 4.92 |
| A:gdx-d1-growth | 80 | 80 | 0 | 4.86 | 0.00 | 4.86 |
| A:msft-d1-growth | 72 | 72 | 0 | 4.32 | 0.00 | 4.32 |
| A:vg-l0-n-successor | 28 | 28 | 0 | 1.56 | 0.00 | 1.56 |
| B1:vg-l0-staged-stop | 14 | 14 | 0 | 61.83 | 4.97 | 56.86 |
| C:gpu-phase2 | 2 | 2 | 0 | 0.92 | 0.10 | 0.82 |
| C:gpu-phase3 | 12 | 12 | 0 | 6.66 | 0.69 | 5.96 |
| C:gpu-phase4 | 3 | 3 | 0 | 1.76 | 0.18 | 1.58 |
| C:gpu-phase5 | 3 | 3 | 0 | 1.76 | 0.18 | 1.58 |
| C:gpu-phase6 | 3 | 3 | 0 | 1.76 | 0.18 | 1.58 |
| C:gpu-phase7 | 3 | 3 | 0 | 1.77 | 0.18 | 1.58 |
| C:gpu-phase8 | 3 | 3 | 0 | 1.77 | 0.18 | 1.58 |
| C:gpu-phase9 | 3 | 3 | 0 | 1.77 | 0.18 | 1.58 |
| C:gpu-phase10 | 3 | 3 | 0 | 1.77 | 0.18 | 1.58 |
| B:gpu-phase8 | 21 | 21 | 0 | 22.67 | 1.40 | 21.27 |
| B:gpu-phase9 | 13 | 13 | 0 | 21.60 | 1.35 | 20.25 |
| B:gpu-phase10 | 20 | 20 | 0 | 22.08 | 1.37 | 20.70 |
| B:vg-l0-risk-envelope-stage-b | 11 | 11 | 0 | 16.32 | 1.27 | 15.05 |
| B:vg-l0-risk-envelope-pilot | 6 | 6 | 0 | 2.26 | 0.18 | 2.08 |
| B:vg-l0-n-successor | 7 | 7 | 0 | 18.54 | 1.54 | 17.00 |
| B:msft-d1-growth | 1 | 1 | 0 | 4.41 | 0.30 | 4.11 |
| B:gdx-d1-growth | 1 | 1 | 0 | 3.83 | 0.27 | 3.56 |
| B:tsla-d1-growth | 1 | 1 | 0 | 2.39 | 0.16 | 2.24 |
| B:d1-downside-protection-campaign | 5 | 5 | 0 | 4.39 | 0.32 | 4.07 |
| B:.cache/c4-gdx-growth-partner | 9 | 9 | 0 | 3.21 | 0.33 | 2.88 |
| B:.cache/growth140-vgt-stable | 4 | 4 | 0 | 2.95 | 0.39 | 2.56 |
| B:.cache/vg-l0-session-hold | 9 | 9 | 0 | 3.36 | 0.42 | 2.94 |
| B:.cache/vgt-d1-growth-joint | 5 | 5 | 0 | 2.28 | 0.33 | 1.95 |
| **Total** | 626 | 626 | 0 | 244.45 | 16.69 | 227.76 |

By operation:

| Operation | Actions | Done | Source (GiB) | .zst (GiB) | Freed (GiB) |
|---|---:|---:|---:|---:|---:|
| remove-verified | 6 | 6 | 5.80 | 0.00 | 5.80 |
| remove-duplicate | 458 | 458 | 26.60 | 0.00 | 26.60 |
| compress | 162 | 162 | 212.05 | 16.69 | 195.36 |

## 4. Before and after (identical scopes, `tools/measure.sh`)

| Measure | Before | After | Change |
|---|---:|---:|---:|
| `/` available to the user (statvfs f_bavail × f_frsize), bytes | 233,844,699,136 | 473,378,586,624 | +239,533,887,488 |
| `/` available, GiB | 217.78 | 440.87 | +223.08 |
| du -sB1 `/home/chad/projects/margin-trading` | 648,641,826,816 | 404,102,017,024 | -244,539,809,792 |
| du -sB1 `/home/chad/.local/share` | 27,329,769,472 | 32,252,043,264 | +4,922,273,792 |

Measured at 2026-12-16T22:56:23Z (before) and 2026-12-16T23:50:11Z (after). Ledger: freed allocated 244,556,738,560 B; per-action statvfs gains 244,451,180,544 B; observed change in available bytes minus ledger = -5,022,851,072 B.

The `~/.local/share` growth is the other session's worktrees (§1). Nothing under `~/.local/share` was changed by this
assignment except its own engineering worktree (present at both measurements) and its campaign state under
`~/.local/state` (outside both scopes).

## 5. What was done, per brief item

- **A — duplicate per-job development datasets (458 removals, 26.60 GiB).** In 5 studies
  (d1-downside-protection-campaign, tsla/gdx/msft-d1-growth, vg-l0-n-successor). Every candidate AND its retained
  copy were hashed in full immediately before removal (equal to the plan); one retained copy per content inside the
  same study; sidecars kept; development window only (sidecar `last` ≤ 2024-12-31, `door` = file name); job locks held
  (`<job>/job.lock` exclusive transaction). `d1-downside-protection-campaign/cache/jobs/C21-slice/dataset/D23.gb2ds`
  was excluded by the brief and kept. FULL exports and validation material: none touched. Restore: `cp
  --reflink=never <retained> <path>` (`report/RESTORE_MAP.tsv`); exportDataset is deterministic, a missing file is
  also re-created byte for byte with its kept sidecar.
- **B — Zstandard of closed archives (staged-stop first: 14 archives, 61.83 GiB → 4.97 GiB).** Before compression
  the staged-stop reader was verified on its own branch (`origin/research/vg-l0-staged-trailing-stop`, `store.ts`
  blob `91857390…`, identical on `main`); 12 of the 14 archives equal the study's recorded hashes
  (`reports/diagnostics/job-archives.sha256`; the other 2 are not in that record), two archives got the full consumer
  check (the branch's reader on the restored copy, row counts matched to SQLite). Then the other closed archives
  (GPU Phases 8–10 jobs, risk-envelope stage-b and pilot, n-successor, the msft/gdx/tsla and d1dp-campaign pilots,
  four `.cache` studies): 113 more files (130.30 GiB → 9.65 GiB), 127 with B1, validation/holdout/prospective job names excluded, any non-empty
  WAL or journal excluded.
- **C — GPU Phase 2–10 raw-large (35 files ≥ 64 MiB, 19.92 GiB → 2.07 GiB, compressed in place).** No phase record
  allows another phase's copy to stand in for its own, so no file was removed; identical content across phases is
  listed for information in `report/C_IDENTICAL_GROUPS.tsv` (4 groups, 34 files, 17.24 GiB redundant uncompressed).
  No hard links or symlinks were created. Phase 10's `attempt-1` (pinned by its preservation MANIFEST) was excluded
  (431 files).
- **D — 2026-11-21 quarantine bundles H1–H6: permanently deleted (5.80 GiB).** The owner waived the 2026-12-21
  retention date (brief §3D). Each bundle was verified immediately before deletion: sha256 and bytes equal to the
  2026-11-21 `bundle-verified` record, `zstd -t` ok, the tar member list equal to its `H*.members.json`:

  | Bundle | Bytes | sha256 (16) | Members | Deleted (UTC) |
  |---|---:|---|---:|---|
  | H1 | 2,946,874,746 | 22c4128c9cb0eaa8 | 114 | 23:31:46 |
  | H2 | 598,127,526 | 51bd716f10e876d3 | 1,872 | 23:31:52 |
  | H3 | 2,051,536,686 | 9203a45beb2f571e | 306 | 23:32:06 |
  | H4 | 107,935,219 | 25ffb57a4f28e615 | 30 | 23:30:59 |
  | H5 | 453,290,424 | 32e6d72ca4b0cb22 | 322 | 23:32:09 |
  | H6 | 71,011,873 | 0065d5a2103f7df5 | 390 | 23:32:09 |

  The inventories (`H*.list`, `H*.members.json`), logs and scratch of `.cache/storage-cleanup-2026-11-21/` are kept;
  no replacement quarantine was created and no later purge is scheduled.

## 6. Preserved or deferred, and why

- Excluded by plan (439 paths, `report/EXCLUSIONS.tsv`): 431 Phase 10 `attempt-1` files (pinned by its preservation
  MANIFEST), 6 validation/holdout files, the brief's C21-slice D23 dataset, 1 retained copy.
- Deferred by investigation (`DECISIONS.md` B): Study 9B (retained by its own record, raw paths pinned); Study 7 point
  caches (read in place, ~3 GiB); the `.cache` directories with foreign readers or pins (vg-d1-growth-expanded,
  gdx-growth-standalone, growth140-vgt-s8m, vg-lifecycle-matched-optimization, vg-d1-growth-joint,
  vg-l0-risk-envelope-sensitivity); `gpu-phase5/cache/a3-qualify` (under review since 11-30); every validation-window
  archive.
- Out of scope (brief): all of `research/multi-security-d1-pool/`, canonical data, seals, manifests, logs, checkpoints,
  acceptance evidence, handoffs, `state/`, Strategy Lab, `~/.local/share/` (Trash included), CUDA, GPU evidence, other
  projects, system storage. The old log follower (`tail -F`, PID 2685797) was not touched.

## 7. Verification

- The cleanup ran as the supervised campaign `sm02-cleanup` (manifest sha256 `a7ac7bc52f63481f…`, production
  watchdog snapshot `e566dae3817bd59c`, not replaced): plan → pilot (6 real actions, 6 restores verified) → D → A →
  B1 → C → B → verify → after → **Gate SM02-cleanup** (2026-12-16T23:50:21Z, 5 deliverables verified, no unit left).
- `verify --deep`: 626 of 626 verified (every `.zst` fully decompressed and hashed equal to its source; every retained
  dataset re-hashed), 0 failed. Second dry run: 0 pending, 626 done, 0 skipped (idempotent).
- Reader checks: 25 planned (sqlite `integrity_check` with table counts on restored copies: 16 ok; JSON/JSONL parses
  9), plus the 2 staged-stop consumer checks.
- Results and seals unchanged: the original checkout's `HEAD` and tracked state are identical before and after; the
  only `git status` changes are the 4 untracked files of the plan (→ `.zst`) and the other session's MSD1 files; the
  read-only seal check reports 0 content differences and 0 writable sealed files, with the same pre-existing 11 absent
  / 43 untracked counts as the Phase 12 baseline and none of them a path of the plan. The GPU acceptance record
  verifies (`verify-acceptance.sh`: VERIFIED) and the merge gate passes: the evaluator is unchanged.
- Tests: `verify/TESTS.md` (campaign 136 OK incl. 2 real supervised runs; engine 29; preflight 11; example; acceptance
  matrix 28/29 on the engineering tree — `s10` intermittent, `verify/S10_INVESTIGATION.md`; standard 35; GPU policy
  11). On the integration tree (with main's 2.1.1): campaign 190 OK, the full acceptance matrix 31/31 (200 checks,
  0 failed), node suites 46 OK (`verify/MERGE_CHECK.md`).

## 8. The permanent workflow (what is implemented, tested, active, pending)

| Enforcement point | Where | State |
|---|---|---|
| `init` refuses a manifest without `storage` (or with invalid rules, an unpinned estimate, a missing category, a REFUSE capacity verdict, a stage peak above the estimate, other active campaigns' reservations) | `tools/campaign/campaign.py`, `campaignops/storage.py`, `campaignops/manifest.py` | implemented, tested; active once merged |
| The generated `storage-maintenance` stage, exactly one, immediately before the gate; command, exit classes and resume owned by the tool | `campaignops/manifest.py`, `storage.py` | implemented, tested |
| The stage: refuses before the science is complete; admission lock; inventory, immutable plan, verified apply, deep verify, dry run 2, record | `storage.py` `run_maintenance`, `tools/storage/storage_maintenance.py` | implemented, tested (unit + real supervised) |
| The gate refuses a missing, unbound, failed or changed record | `campaignops/supervisor.py` | implemented, tested |
| Final handoff only when COMPLETE; partial/blocked handoff records an inventory | `campaign.py handoff register` | implemented, tested |
| Status, records and handoff show the outcome | `status` line `storage`, `--json`, `terminal.storage`, `storage/record.json` | implemented, tested |
| `start`/`resume` refused while maintenance holds the root lock | `campaign.py` | implemented, tested |
| Policy texts | STORAGE_POLICY §10, CAMPAIGN_OPERATIONS 2.2.0 §18 + rule 16, OPTIMIZATION_STANDARD 6.0.0 §6.6 (registry), STUDY_PROTOCOL_TEMPLATE §13, context-recovery §5, CLAUDE.md, AGENTS.md, tools/campaign/README.md §Storage | written; on `main` once merged |

**Active on Apollo now:** nothing of the new workflow (no merge; the installed watchdog stays on its 2.1.0 snapshot
`e566dae3…`). Existing and running campaigns are unaffected. **Activation steps** (owner decisions): (1) merge
`integration/storage-maintenance-02` (`f584e3d5b`, already reconciled with main's 2.1.1) into `main`; (2) nothing else is
required — every new campaign's supervisor runs from its own 2.2.0 snapshot; reinstalling the watchdog from a 2.2.0
snapshot is optional (`python3 tools/campaign/campaign.py install-watchdog`), rollback by the same command from the
2.1.0 snapshot.

## 9. Recovery and rollback of this cleanup

- One file: `test ! -e <path> && zstd -d <path>.zst -o <path> && sha256sum <path>` against `report/RESTORE_MAP.tsv`
  (or `python3 -I tools/storage/storage_maintenance.py restore plan/PLAN.json --action <id> [--to <path>]`, write-once).
- A removed duplicate: `cp --reflink=never <retained> <path>` and the sha256 check (RESTORE_MAP.tsv).
- Everything compressed: loop over the `compress` rows of RESTORE_MAP.tsv; the `.zst` stays until you remove it.
- H1–H6: not restorable (permanent deletion authorized); their member inventories remain.

## 10. Open items and remaining gates

- **Owner gate: merge** `integration/storage-maintenance-02` (`f584e3d5b`) into `main`. It is based on the current
  `main` (`aad747083`, which already carries the parallel SD05 F1–F3 policy 2.1.1); five conflicting files were
  reconciled (2.2.0 follows 2.1.1) and the merge is a fast-forward. See `verify/MERGE_CHECK.md`.
- **s10 acceptance scenario:** intermittent fail-closed after an interrupt lands inside the fixture's atomic write;
  3 of 10 standalone runs and the first matrix on the engineering tree failed, 0/11 on the 2.1.0 baseline, then 8/8
  standalone and the full integrated matrix passed; no changed code on that path (`verify/S10_INVESTIGATION.md`). Suggested fix (not made): the fixture finishes its in-flight write on SIGTERM.
- Deferred items of §6 stay for their owners' decisions (Phase 10 `attempt-1` needs an amendment of its recovery
  record; the pinned `.cache` studies need their pins re-pointed).
- The full `npm test` was not run (no `src/` change; the relevant node suites were).
