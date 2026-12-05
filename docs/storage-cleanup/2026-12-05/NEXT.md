# Maintenance 01 — next steps and decisions (2026-12-05)

Maintenance 01 stops here. **Nothing below has been started**, and each item needs the owner's decision. A03 was not
started, and no A03 dataset was generated.

## 1. Is storage sufficient for A03?

**Yes, for storage.** On 2026-12-05 `/` has 300.15 GiB available, so 200.15 GiB is usable above the 100 GiB reserve.
The helper's plans for the draft A03 (STORAGE_POLICY.md §7) give:
- **PASS** for the provisional 18 M-evaluation ceiling even in the worst case: 138.19 GiB peak, 161.95 GiB remain;
- **PASS** with compress-at-close: 83.60 GiB peak;
- **PASS** for the primary-only screen at the draft's 2 M ceiling: 66.67 GiB peak;
- **WARN** only in a sensitivity case where every pool-door dataset is exported twice and nothing is cleaned (182.61 GiB
  peak, 117.53 GiB remain).

Conditions recommended for A03's protocol (the owner's decision; this maintenance does not change any protocol):
1. Compress each job's archive at close. MSD1's PROTOCOL AD10 / §13 already requires it.
2. Remove or share per-job dataset exports.
3. Before the first official stage, run `plan` on an estimate built from pilot-measured sizes.
4. Run `monitor` between stages.

Storage readiness is not an authorization. A03, its adoption and any official GPU session still need the owner's
separate approval.

## 2. Remaining safe opportunities (measured; not applied because the target was reached)

Each item is lossless or a verified duplicate. Each would use this maintenance's procedure: dry-run manifest, ledger,
`tools/zarchive.py` or `tools/dedupe.py`, a restore test per batch, and an archive index.

| # | Opportunity | GiB on `/` now | Expected net gain | Why it waits |
|---|---|---:|---:|---|
| 1 | Byte-identical per-job GPU dataset exports (`*/dataset/*.gb2ds`): 1,115 files, 90 distinct contents | 52.3 | ≈ 49.8 | These copies sit inside official job namespaces, whose sidecars pin them. Several owners are under review, and MSD1 is active. Removal needs one retained copy per hash, chosen by the owner. FULL-door exports must never lose their last copy, because re-exporting would open the validation window. |
| 2 | Staged-stop official job archives (`research/vg-l0-staged-stop/cache`, branch unmerged) | 63.3 | ≈ 58 | The study has been COMPLETE and awaiting review since 2026-11-23. Its branch's `job-archives.sha256` stays valid after a restore. |
| 3 | GPU Phase 10 raw state: jobs and failed attempt 1 (branch record `9dbf0962`; initiative closed) | 45.9 | ≈ 42 | The archives are the branch's acceptance evidence, and attempt 1 is preserved failure evidence. Compression is lossless and keeps both. |
| 4 | GPU Phase 8 raw state (staged-stop branch record `c02a8a92`) | 25.1 | ≈ 21 | Same as #2. |
| 5 | GPU Phase 9 job archives (superseded by Phases 11 and 12 on `main`; the reserve batch Z7, not run) | 21.7 | ≈ 20 | Not needed for the target. |
| 6 | n-successor pilots and engineering jobs; MSFT, GDX and TSLA pilots; Stage B; risk-envelope pilot; D1 downside-protection campaign leftovers | ≈ 52 | ≈ 47 | Completed studies under review. |
| 7 | Older `.cache` study archives (3B, P3, 5B, session-hold, C4, growth140, …) | ≈ 35 | ≈ 32 | Some are byte-pinned or read in place: 3B by the process audit, 5B by shadow-eligibility parity, P3 C24 by the diagnostic. Restore before any audit. |
| 8 | GPU raw-large JSONL dumps (Phases 2–10) | 23.4 | ≈ 18 | They are compare-tool inputs, and Phase 3 holds `map` references of committed bench verifications. |
| 9 | 2026-11-21 quarantine bundles | 5.8 | 5.8 | Its retention period ends on 2026-12-21. Purging needs the owner's separate authorization. |

Outside the project, each item needs a separate authorization:
- the previous Strategy Lab release `~/.local/share/strategy-lab/releases/15a7b64638df` (4.5 GiB, locked "do not
  prune"; it is the rollback target);
- 2 unused Docker images (3.29 GB);
- the desktop trash (0.95 GiB);
- `/srv/ai-trading` (67.5 GiB), which belongs to another project.

## 3. Proposed reusable changes (not committed to `main`, not merged)

- Move `helper/storage_preflight.py` and its tests to `tools/storage/`.
- Add a root npm script, `storage-preflight`.
  - This needs a purpose-gate classification in `src/gpu-backend/tests/policy.test.ts`'s script census, as a
    non-evaluating script.
  - It does not need `--no-maglev`, because it is Python and evaluates nothing. The census may still require the flag
    for every root script: check it, and see the memory note on npm scripts.
- Put `STORAGE_POLICY.md` under `docs/research/` with a one-line pointer from `docs/gpu/README.md` §4c.
- Add a "storage plan" line to `docs/research/STUDY_PROTOCOL_TEMPLATE.md`. This is a template change only; the standard
  itself would change only with the owner's agreement (CLAUDE.md).
- Fix the `/tmp/preview-repo-*` leak in `apps/strategy-lab/tests/preview-identity.test.ts` `repoCopy()`. It is on
  tmpfs, so it costs RAM, not disk.
- Optionally restore read-only modes on the 12 writable sealed files (VERIFY.md §3) with
  `tools/gpu-phase5/seal-protect.ts --apply`. Their content is verified equal, so only the modes would change.

## 4. Decisions needed

1. Accept this maintenance's records. They are on local branch `cleanup/storage-2026-12-05`, which has not been pushed;
   pushing it is the owner's call.
2. Authorize any of §2's packages, highest value first: #1 (dataset copies, with an owner-chosen retained copy), then
   #2 to #4 once their branches' reviews close.
3. Adopt `STORAGE_POLICY.md` and the helper (§3), and require a storage estimate in A03's protocol.
4. Purge the 2026-11-21 quarantine after 2026-12-21, or keep it.
