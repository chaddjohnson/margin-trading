# WORK_RECOVERY — Storage Maintenance 02 (one-time cleanup + mandatory post-campaign storage maintenance) — INCOMPLETE

## Top screen

- **Updated:** 2026-12-17T00:29:14Z (clock, UTC).
- **Stage:** S7 (commit, push, integration branch, handoff ZIP). S5 COMPLETE: campaign `sm02-cleanup` reached Gate
  SM02-cleanup 2026-12-16T23:50:21Z (626/626 done, verify --deep 626 ok, dry run 2 pending 0, no unit left); free
  bytes 233,844,699,136 → 473,378,586,624. S6 COMPLETE (code, docs, tests: verify/TESTS.md). REPORT.md written.
- **Authority:** owner brief `brief/BRIEF.md` (sha256 2187acd99c79880ea8eb406d9e16c89c70b21d58e29a3ff0af8f467f122e946c);
  scope decisions with evidence `DECISIONS.md`.
- **Engine:** `tools/storage/storage_maintenance.py` + `tools/storage/test_storage_maintenance.py` (22 fixture tests OK,
  temp dirs under `~/.cache/mt-storage-tests`, never project data). Planner `tools/plan.py`, stage driver
  `tools/cleanup_stages.py`, runner snapshot built by `tools/build_runner.py` at
  `~/.local/state/margin-trading/storage-maint-02/runner/d8d9c927b8c562b9/` (digest d8d9c927b8c562b94759ee3d369f39f2…,
  files 0444; RUNNER.json there and in `evidence/RUNNER.json`).
- **Running:** see Running work (campaign status is authoritative: `python3 tools/campaign/campaign.py status sm02-cleanup`).
- **Next:** after the campaign's gate: S6 (tools/campaign 2.2.0 enforcement + docs), tests, S7 (report, commits, push,
  integration branch, handoff ZIP). While it runs: S6 code on the worktree only (no commit until the gate; the
  campaign writes into docs/storage-cleanup/2026-12-16/{plan,ledger,verify,measure/after}).

## Environment

- Host `apollo`, user `chad`, home `/home/chad`; root `/` = `/dev/nvme0n1p5` ext4 (verified 22:53Z; no bind or nested
  mounts under /home).
- **Original physical artifact tree (cleanup target):** `/home/chad/projects/margin-trading` — the owner's checkout on
  branch `research/multi-security-d1-pool` at `8ec0c9246`. Never switched, cleaned or reset by this task; only
  git-ignored/untracked artifact files named in the checked plan are changed there.
- **Engineering worktree (code/docs):** `/home/chad/.local/share/margin-trading-worktrees/storage-maint-02`, branch
  `engineering/storage-maintenance-02` from `origin/main` `b0129ece3` (local `main` ref is stale at `f6500133c`; not
  touched). Remove at the end after `git status --ignored` check (memory: no extra worktree folders).
- Task records: `docs/storage-cleanup/2026-12-16/` on the task branch only (never on `main`).

## Running work

- **Campaign `sm02-cleanup`** started 2026-12-16T23:26:27Z (verified: "supervisor started; heartbeat seen").
  Root `~/.local/state/margin-trading/campaigns/sm02-cleanup/`; normalized manifest sha256
  a7ac7bc52f63481fac5e0269a05c4663836e63c58f1790aa121c6265be052d32; source manifest `campaign/sm02-cleanup.json`
  sha256 7e3ec6ccd39b83160b9e99f95e35eb018f961be9ffa449bdf5285b2981a6c38b; tool snapshot `.tools/e566dae3817bd59c` (the production 2.1.0 snapshot, reused, not replaced);
  units prefix `mtcsm`; ends at `Gate SM02-cleanup`. State: `python3 tools/campaign/campaign.py status sm02-cleanup`
  / `events sm02-cleanup -n 50`. Never relaunch it; never kill its units (pause/stop/resume --note only).
- Outputs: `plan/PLAN.json` (+ .sha256, dry-run-1.json), `ledger/txlog.jsonl`, `verify/{pilot-*,verify-deep,dry-run-2}.json`,
  `ledger/REPORT.json`, `measure/after/`. Scratch for restore checks: `~/.local/state/margin-trading/storage-maint-02/scratch`.
- Exclusion: the engine holds `~/.local/state/margin-trading/campaigns/storage-maintenance.lock` exclusively while
  applying and refuses while any other campaign is active (`--require-quiet-root`); job locks taken per action.

## Before measurements (`measure/before/`, tools/measure.sh)

- 22:56:23Z: `/` avail 233,844,703,232 B (78 %), used 792,264,118,272 B; inodes used 942,606.
- Project `du -x -B1` 648,641,826,816 B; `~/.local/share` 27,329,769,472 B — **includes this task's engineering
  worktree (~4.4 GiB, created 22:55Z)**. Pre-worktree baseline (audit 22:27Z): avail 238,718,103,552 B,
  `~/.local/share` 22,463,901,696 B.

## Stage table

| Stage | Status | Notes |
|---|---|---|
| S1 state + docs read | complete | CLAUDE.md, AGENTS.md, context-recovery, CAMPAIGN_OPERATIONS 2.1.0, STORAGE_POLICY, standard §§ needed |
| S2 investigation per item (A–D) | complete | DECISIONS.md; evidence/candidate-path-references.txt (89 origin branches scanned) |
| S3 engine + fixture tests | complete | 22/22 OK (python3 -I -W ignore::ResourceWarning tools/storage/test_storage_maintenance.py) |
| S4 plan | complete (campaign stage `plan`, 23:30:53Z) | plan/PLAN.json sha256 473c392d5fbae826c5faa4c83f468c64f2d6b6f45f8e5d8e72aa5067181cda79: 626 actions, 244.46 GiB source bytes; 439 exclusions (431 P10 attempt-1, 6 validation/holdout, C21-slice D23, 1 retained copy); dry-run-1 pending 626 |
| S5 supervised cleanup campaign | complete | gate 23:50:21Z; report/SUMMARY.json; ledger freed 244,556,738,560 B; observed avail +239,533,887,488 B (−5.02 GB = another session's sd05 worktrees, REPORT §1) |
| S6 maintenance policy implementation + tests | complete | verify/TESTS.md: campaign 136 OK (E2E), engine 29, preflight 11, example COMPLETE, acceptance 28/29 (s10: verify/S10_INVESTIGATION.md), standard 35, GPU policy 11, verify-acceptance VERIFIED, seal check 0 differs |
| S7 verification, report, ZIP, push | running (2026-12-17T00:29:14Z) | engineering `62c7cab13` pushed (ls-remote equal); integration `f584e3d5b` pushed (ls-remote equal; on main `aad747083`, 2.1.1 reconciled; 190 tests, acceptance 31/31; verify/MERGE_CHECK.md); REPORT.md final; next: handoff ZIP `handoff/storage-maintenance-02-handoff.zip` → register (kind final) → SendUserFile → mark-delivered → final commit → remove worktree |

Resume semantics of every campaign stage: idempotent restart. The engine's transaction log
`ledger/txlog.jsonl` records intent → done per action (fsync'd); an interrupted action is recovered from the files
(unpublished .partial removed; a published .zst re-verified by full decompression before the source is retired); a
completed action is never redone. PLAN.json is immutable (0444 + PLAN.sha256; a changed plan makes the log refuse).

## Key constraints found

- Acceptance record (Phase 14, `config/gpu-backend/acceptance.json`) pins `src/research-standard/{preflight,main,gpuPolicy}.ts`,
  `src/gpu-backend/**` policy files, `src/gpu-jobs/**`, `tools/gpu-backend/*`, `tools/gpu-phase14/accept.ts` and 278 CPU/CUDA
  files. NOT pinned: `docs/**`, `tools/campaign/**`, `tools/storage/**`. The record's `standard` field is informational
  (no checker compares it with the registry). ⇒ enforcement goes into tools/campaign + tools/storage (Python), no npm
  script (policy.test.ts census is pinned), no new `src/**/*.ts` (study code manifests span src/**).
- Production watchdog runs snapshot `.tools/e566dae3817bd59c` (2.1.0); must not be replaced (brief §6).
- Job ownership lock = exclusive SQLite txn on `<job>/job.lock` (src/gpu-jobs/lock.ts) — usable from Python sqlite3.
- Prior tooling to reuse: branch `cleanup/storage-2026-12-05` `docs/storage-cleanup/2026-12-05/tools/{zarchive,dedupe,consumer-digest.ts,...}`.

## Guards

- Do not touch: `research/multi-security-d1-pool/**`, `state/`, `data/`, Strategy Lab, `~/.local/share/**` (except this
  worktree), GPU evidence/pins, other projects, the old `tail -F` (PID 2685797).
- No research, GPU evaluation, replay, data refresh. No sudo, reboot, service disruption. No force-push, no merge into main.

## Disclosures

- (none yet)
