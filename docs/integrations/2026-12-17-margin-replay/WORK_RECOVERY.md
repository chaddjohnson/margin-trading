# WORK_RECOVERY — margin-replay: refresh VGT/GDX minute data and a repeatable full-history replay CLI

## Top screen

- **Updated:** 2026-12-17T16:15Z (clock, UTC). **Status: COMPLETE** — all stages done; handoff ZIP attached in the conversation and verified (sha256 `7c73f3a3b93a6e6ca0e9a82ee85879c85e1677ce2dae29169de862669ffa1d72`, 646,120 B). Follow-up gate: the owner's authorization to push `main` (local main = 5e13b6100, origin/main = f584e3d5b).
- **Authority:** `BRIEF.md` (this directory; sha256 `1839999bee310a947f33dc79a6632fb006be705438446541c1ad2b2b24642cbe`,
  the user's assignment "Refresh VGT/GDX minute data and provide a repeatable full-history replay CLI").
- **Running:** nothing.
- **Next:** nothing. Do not rerun the data update, the regression or the integration. Pushing main needs the owner's separate authorization: `git -C /home/chad/projects/margin-trading-replay push origin 5e13b61009f627b3417628791ed0ffca544b490e:refs/heads/main` (only while origin/main is f584e3d5b).

## Environment

- Dedicated persistent worktree: `/home/chad/projects/margin-trading-replay`, branch `ops/new-l0-replay` from `main`
  `f584e3d5b4f89fcdd4a44c995e195db018b85bf5` (= origin/main, not fetched). `node_modules` and `src/four-family/generated` are REAL
  copies of the protected checkout's (lockfile byte-identical). Sealed modes restored with seal-protect --apply (1,431 protected, 0 differ).
- Node v24.21.0, always `--no-maglev`.
- Protected worktree: `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` `9dd7b4736` — never switched, never written.
  Before-state: `evidence/before-state.txt` (sha256 `1814aad3…`).
- Replay data area (outside Git): `~/.local/share/margin-replay/` (datasets/<id>/ immutable, CURRENT symlink). Wrapper config:
  `~/.config/margin-replay/`. Credentials: read from the protected checkout's `.env` (keys ALPACA_API_KEY/SECRET), never printed.

## Design decisions (stage 1)

1. Reuse the verified manual-eval path (src/manual-eval execute: planManualRun → openPlanDoor → evaluatePlan; RC2 replay for N/original,
   src/gdx-emergency-overlay overlayReplay for N/emergency) and the engine-reconciled ledger (src/vg-l0-risk-metrics toLedger/reconcile).
   No new engine; no pinned file (GPU compat manifest / enforcement group) is edited. New code only in `tools/margin-replay/`,
   plus a gated npm script and the test glob in package.json (neither is pinned).
2. Data pinning: each replay mounts ONE immutable dataset version read-only (bubblewrap) at the worktree's `data/VGT`, `data/GDX`
   (the engine reads <repo>/data and cwd-relative data); the canonical shared `data/` is never written.
3. Main integration: implementation commits only (tools/margin-replay, package.json, README pointer); task records/evidence stay on
   `ops/new-l0-replay`. Remote: push of the task branch per the user's chat request and CLAUDE.md; main is NOT pushed (brief §0).

## Stage table

| # | Stage | Status | Notes |
|---|---|---|---|
| 1 | Discovery, before-state, reading, worktree | complete | evidence/before-state.txt; no active campaign; GPU idle; other Claude sessions + a QEMU VM (agent-platform-evaluation) running — keep load light |
| 2 | Data refresh (staging, append, validation, publish) | complete | dataset `vggdx-2026-12-16-58ef188d22` published 2026-12-17T15:31Z at ~/.local/share/margin-replay/datasets/ (CURRENT); VGT 54,386,757 B sha256 634d8e4a…, GDX 81,314,829 B sha256 dd0d3902…; 5,770 / 8,750 rows appended, overlap 557 / 748 rows identical, 0 different, 0 missing; 11 new sessions 2026-12-02 → 12-16 all 390 regular bars + closing print; common complete session 2026-12-16; NEW: overnight-session rows (≈21:00–04:00 ET, from the 2026-12-07 session, some dated Sundays) — stored as returned, engine ignores them (to be proven by a stripped-copy replay in stage 4) |
| 3 | CLI implementation + tests | complete | tools/margin-replay/{margin-replay.sh,replay.ts,run.ts,accounting.ts,format.ts,args.ts,calendar.ts,dataset.ts} + tests/{args,accounting,dataset,realdata}.test.ts: 27/27 pass (2026-12-17T15:46Z, dataset mounted; evidence/tests/margin-replay-tests.output.txt sha256 448e52428a63736b…); npm test glob extended. Fixes found by tests: impossible --to dates (RangeError → usage), out-of-calendar --to (usage), history norms ignore empty sessions (published VALIDATION.json unaffected: no empty session in the 248-session norm). N/original 10-30 realized = 488,265.48 (unrounded; sealed per-lot rows sum to .49 by rounding) |
| 4 | Regression (sealed ranges, prefix invariance, tests) | complete | implementation commit `5e13b6100` (ops/new-l0-replay). verify-replay.ts on the new dataset: DEV/VAL/FINAL OFF+ON BYTE-IDENTICAL to the sealed study details, data prefixes = study pins (evidence/regression/verify-replay.*); prefix invariance PASS (previous vintage vs new dataset through 12-01: outputs identical except data facts; 10-30/12-01 closed trades byte-identical rows in the 12-16 ledger; evidence/regression/prefix/); overnight invariance PASS (appended rows outside 04:00–20:00 ET/weekends stripped after the sealed prefix: outputs identical; attempt 1 stripping the whole file → exit 4 by the research door's byte-prefix pin, fail closed, kept); committed validator re-validates the published dataset identically (evidence/data/revalidation.output.txt); policy test 11/11; tsc + eslint clean; verify-acceptance VERIFIED, record = out-of-band pin 76ff80fd |
| 5 | Full-history runs through 2026-12-16 (both variants) | complete | wrapper ~/.local/bin/margin-replay installed (sha256 7e7d86c6…, thin exec, nothing clobbered); exact commands from /tmp, all exit 0 ~14 s (evidence/runs/console/1–6): N/emergency combined $476,958.32 (realized 482,155.86, unrealized −5,197.54, 46 closed + open #47 D1:GDX), N/original $471,805.29 (477,002.83 / −5,197.54); marked DD 24,371.99 vs 30,847.14; differ only in trades 40 and 45; --to 2026-12-16 = latest (summary equal apart from requestedEnd) |
| 6 | Commit, integration worktree, main fast-forward, push task branch | complete | implementation `5e13b6100`; integration worktree (removed) full npm test: main 2,079/2,068/6 fail/5 skip vs integrated 2,106/2,095/6/5, identical environmental failures; main fast-forwarded LOCALLY f584e3d5b → 5e13b6100 at 16:12:15Z (update-ref compare-and-swap), NOT pushed (origin/main f584e3d5b); CLI verified from main's commit (evidence/integration/from-main/). evidence commit `190d1a745`; ops/new-l0-replay pushed, ls-remote = 190d1a74507901d227013656b9cd028f64a2f28a (2026-12-17T16:14Z); origin/main still f584e3d5b |
| 7 | Wrapper install, isolation after-check, ZIP handoff | complete | wrapper installed and tested from /tmp; after-state all unchanged (evidence/after-state.txt); storage review done (REPORT §8, scratch removed). ZIP handoff/margin-replay-handoff-2026-12-17.zip, 646,120 B, 130 files, sha256 7c73f3a3b93a6e6ca0e9a82ee85879c85e1677ce2dae29169de862669ffa1d72, attached in the conversation 2026-12-17T16:15Z and verified after attachment (handoff/DELIVERY.json) |

## Guards

- Never write in /home/chad/projects/margin-trading (protected), never switch its branch, never touch its data/, caches, units.
- Never edit pinned files (config/gpu-backend/acceptance.json lists them), sealed research, or the sealed N/emergency study.
- No reoptimization, no parameter change. Data after 2026-10-30 = manual post-validation evaluation only.
- Never force-push; never push main without separate authorization.
