# Integration into `main` (prepared, not merged)

- **Engineering branch** `engineering/storage-maintenance-02` = base `b0129ece3` (main at 2.1.0) + `62c7cab13` (code,
  docs, the cleanup's task records) + this record commit.
- **Integration branch** `integration/storage-maintenance-02` = `origin/main` `aad747083` (which already contains
  campaign operations 2.1.1, SD05 F1–F3; `git diff origin/engineering/campaign-operations-sd05-f1f3 origin/main --
  tools/campaign docs/research/CAMPAIGN_OPERATIONS.md` is empty) + `f584e3d5b`: the code and documentation of
  `62c7cab13` without `docs/storage-cleanup/2026-12-16/`.
- **Reconciled conflicts** (5 files): CLAUDE.md heading (2.2.0); CAMPAIGN_OPERATIONS.md header (2.2.0, then 2.1.1,
  2.1.0 …), change-log rows in order 2.1.0 → 2.1.1 → 2.2.0, main's "Migration from 2.1.0" kept and this change's
  section renamed "Migration from 2.1.1" (rollback to the 2.1.1 snapshot); `campaign.py` status view keeps
  `supervision`/`enumeration` and adds `storage`; `supervisor.py` gate keeps main's unit-enumeration check (moved
  earlier on main) and adds only the storage-record check; README test table and counts (190). STORAGE_POLICY §10.6
  says the watchdog may stay on its current 2.1.x snapshot.
- **Verification on the integration tree** (`f584e3d5b`): campaign tests 190 OK with `MT_CAMPAIGN_E2E=1` (2 real
  supervised storage runs); engine 29 OK; storage preflight 11 OK; standard + GPU policy node suites 46 OK;
  `--hash` 6.0.0 `ff6b9022…` = registry; `verify-acceptance.sh` VERIFIED; example campaign COMPLETE with a clean
  storage stage; **acceptance matrix 31/31 scenarios, 200 checks, 0 failed, no unit left**
  (`acceptance-integration/`, 00:23:47–00:28:22Z; s10 passed).
- `git merge-tree --write-tree origin/main origin/integration/storage-maintenance-02`: clean (fast-forward possible).
- **Owner gate:** merge `integration/storage-maintenance-02` into `main`. Not done (brief §1/§6: no merge into
  protected branches).
