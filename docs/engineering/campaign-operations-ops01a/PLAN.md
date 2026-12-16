# OPS01A — gap analysis and regression plan (written before any implementation change)

Written 2026-12-16 (UTC) after reading the brief (`brief/OPS01A_BRIEF.md`, sha256 `6c657dc5…`), `CLAUDE.md`, `AGENTS.md`,
`docs/research/CAMPAIGN_OPERATIONS.md` 1.0.0, the recovery guide, the storage policy, OPS01's reports and evidence, and
every module of `tools/campaign/` at the accepted baseline (tool digest `2ea226df9112d422…`, `main` `f6500133`).

## Baseline state (verified, not assumed)

| Item | Observed |
|---|---|
| `main` / `origin/main` | `f6500133` (OPS01 delivery) |
| `origin/engineering/campaign-operations` | `f6500133` |
| `origin/research/multi-security-d1-pool` | `f84eec5e` (contains `eff9eb95`, not the OPS01 delivery commit) |
| Owner checkout | `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` `f84eec5e`; untracked only (5 research dirs, one `__pycache__`); no tracked changes |
| Campaigns | none under `~/.local/state/margin-trading/campaigns` (`campaign.py status`: no campaigns) |
| Installed watchdog | `mt-campaign-watchdog.timer` enabled/active, passing every 60 s, snapshot `.tools/2ea226df9112d422` (= accepted digest) |
| OPS01 ZIP | `main:docs/engineering/campaign-operations-ops01/bundle/campaign-operations-ops01-handoff.zip` 1,228,534 B, sha256 `53e02ffd…9c142` (verified from the blob) |
| GPU compat digest | `21bd4272…faab86` (= OPS01 baseline) |
| Free space on `/` | 223 GiB (above the 120 GiB warning) |

Work happens in a temporary worktree (`~/.local/share/margin-trading-worktrees/ops01a`, branch
`engineering/campaign-operations-hardening` from `main`), removed at the end; the owner's checkout is not switched.

## Findings: reproducer → fix → acceptance criterion → files

| # | Baseline defect (code read) | Reproducer (before any fix) | Fix (extend, not replace) | Acceptance criterion | Files |
|---|---|---|---|---|---|
| F1 | `budget.py`: `settle` charges whatever `actual` says (120 after reserving 80 with cap 100 → committed 120 > cap, no incident); `reserve` accepts `nan`/`inf` (`isinstance float`, `nan < 0` false) and booleans; `charge` accepts negatives, NaN and unknown counters with no validation; `settle` accepts unknown counters; `read_jsonl` turns malformed lines into `{'_unparseable': …}` and `totals()` silently skips them and unknown kinds; a settle of a closed reservation returns `{'already': True}` whatever its amounts; caps are not validated (`inf`, `True` pass the manifest check) | `evidence/repro/f1_budget_baseline.py` on the baseline API | A documented counter schema (integer vs real counters), strict validation of caps, reservations, settlements, charges and every replayed ledger record under the lock; corrupt/truncated ledger → `LedgerCorrupt` (fail closed; an absent ledger is empty); conflicting duplicates → `BudgetConflict` + recorded incident; overruns and cap breaches recorded truthfully + a ledger **incident** that refuses all later admission until an owner acknowledgement; missing telemetry → reservation charged and recorded; malformed telemetry → reservation charged + incident; supervisor blocks/stops on an open incident | unit tests `tests/test_ops01a.py::Budget*`; acceptance `s18` (synthetic job adapter through the real supervisor and the budget CLI/API: exact boundary, contention, crash before settlement, valid/invalid settlement, overrun, corrupted ledger) | `budget.py`, `manifest.py`, `supervisor.py`, `campaign.py`, `fixtures/worker.py` |
| F2 | `fixtures/worker.py` adopts any `job-NNNN.json` in `$MT_CHECKPOINT_DIR` without checking identity or hash; the supervisor gives a `restart` stage the old checkpoint directory and `MT_RESUME=1`; nothing verifies a checkpoint before a continuation; reconciliation adopts a sealed output set without a stage-level check | baseline acceptance run of the new `s17` scenarios (corrupt checkpoint injected by the fixture) | Stage contract `checkpoint.verify` (required for `resume: "continue"`), run by the supervisor at attempt boundaries only (no live writer) before any continuation, before adopting recovered outputs and after a successful exit; a continuation whose expected checkpoint is missing fails closed; `restart` = clean restart (checkpoint and unsealed outputs quarantined, `MT_RESUME=0`, charges kept); the fixture verifies identity, configuration, contiguity, duplicates, result hashes and ledger consistency itself and through `--verify-checkpoint` | `s17`: valid resume (no recomputation, identical output, one settlement per job) + six corruptions (wrong identity, bad hash, missing, duplicate, altered configuration, inconsistent counters) each fail closed (integrity) with no next stage and no accepted output | `manifest.py`, `supervisor.py`, `fixtures/worker.py` |
| F3 | `watchdog.check_campaign` returns `idle` for every non-active campaign, so a worker left running after the crash-loop escalation (s08 asserts it keeps running and stops it by hand) is unsupervised forever; a hung supervisor at the restart limit only escalates; `hb_age is None` (no heartbeat yet) counts as healthy | baseline acceptance run of the new `s19` scenarios (fake active supervisor that never beats; crash loop with an owned worker) | `safestop.py`: an ownership-verified (unit name, InvocationID, boot id), bounded multi-pass safe stop (STOP request → grace → `systemctl stop` of that exact unit → SIGKILL of that unit → verified end → reservations charged → evidence → notification) run by the watchdog for every campaign, terminal or not; unverifiable ownership or termination → persisted `unresolved` critical state, bounded monitoring, completion and `resume` refused; heartbeat identified by the supervisor's InvocationID; a supervisor without a first heartbeat gets the stale/restart thresholds from its durable launch record | `s19`: initial heartbeat absent → restarted; normal startup not restarted; supervisor death → worker adopted; exhausted restarts with an owned worker → safe-stopped by the product, no manual cleanup; ownership mismatch → unresolved critical, foreign unit untouched; pending cleanup survives a watchdog/supervisor interruption. `s08`'s "worker kept running" expectation replaced (owner-approved stronger invariant) | `watchdog.py`, `safestop.py` (new), `supervisor.py`, `campaign.py`, `store.py` |
| F4 | `notify.deliver` runs inside the supervisor loop and inside watchdog checks of **active** campaigns only; after the terminal notification the supervisor exits and the watchdog skips the campaign, so the outbox entry is never retried (OPS01 `s15/s15-notify/notifications.jsonl`: one try, no final); delivery is synchronous in monitoring paths | baseline acceptance run of the new `s20` scenarios | Supervisor and watchdog checks only **enqueue**; a bounded delivery pass (per-root lock, pass deadline, per-request timeout, per-pass cap, tries persisted before each send) runs at the end of every watchdog pass over **every** campaign's outbox, terminal ones included; local log independent; at-least-once documented | `s20`: endpoint down at completion → later delivered when it comes up; permanently down → recorded final failure; slow endpoint → heartbeats and watchdog recovery unaffected; repeated passes → no duplicate logical notification; completion and critical failure both exercised; local-only mode with no sink | `notify.py`, `watchdog.py`, `supervisor.py`, `campaign.py` |
| F5 | `supervisor.monitor` resets the stall clock on any progress line, any log growth and CPU ≥ `stallCpuSeconds`; a busy loop or log spam is healthy forever; repeated/non-monotonic progress counts | baseline acceptance run of the new `s21` scenarios | Stage contract `progress.milestoneSeconds` (+ `startupSeconds`, `maxPhaseSeconds`; required with `timeouts.maxSeconds` for `continue`, GPU and budgeted stages): only strictly increasing `done` on `job`/`checkpoint`/`milestone` lines resets it; a bounded declared `phase` covers a legitimate quiet operation once per milestone; CPU/log stay supplementary liveness for the quiet-stall rule only | `s21`: busy loop, log spam, repeated and regressing progress → stalled at the milestone deadline; quiet bounded phase and healthy advancing worker → never stopped | `manifest.py`, `supervisor.py`, `fixtures/worker.py` |
| F6 | `sample_resources` records `diskStop` but never stops the running attempt; only the next stage is refused | `evidence/repro/f6_disk_baseline.py` (real units; a fixture threshold set just below the current free space and a 64 MiB fixture write; nothing else filled) | runtime breach → STOP request → bounded grace → supervisor stops its own attempt → `resource` → blocked; a job/batch admission helper (`helper disk-admit`) with the same thresholds; test-only injected metric `MT_CAMPAIGN_TEST_DISK_FILE` (like `MT_CAMPAIGN_TEST_BOOT_ID`) | `s22`: warning, admission refusal, runtime breach during a long stage, no further batch, checkpoint preserved, escalation of a worker that ignores the stop | `resources.py`, `supervisor.py`, `campaign.py`, `fixtures/worker.py` |
| H | Handoff delivery policy absent; OPS01's ZIP reached `main` only by fast-forward | — (policy) | One authoritative section in `CAMPAIGN_OPERATIONS.md` (scope: every assignment with a handoff); pointers from `CLAUDE.md`, `AGENTS.md`, the recovery guide, the study template, `CONTRIBUTING.md`; gate `handoff` record + pending conversation-delivery marker; `campaign.py handoff` to record actual attachment; policy test | `tests/test_ops01a.py::HandoffPolicy*`; s16 extended with the pending marker | docs, `supervisor.py`, `campaign.py` |

## Regression plan (expectations frozen before implementation)

1. **Freeze**: write `tests/test_ops01a.py` (unit level: budget schema, ledger replay, incidents, CLI parsing, manifest
   requirements, milestone logic, notification delivery pass, safe-stop decisions with a fake systemd) and the new
   acceptance scenarios `s17`–`s22` plus the s08 replacement in `acceptance/run_acceptance.py`, and the fixture modes
   they need, **before** changing `campaignops/`.
2. **Reproduce** on the baseline `campaignops/` (tool digest `2ea226df…`): `f1_budget_baseline.py`,
   `f6_disk_baseline.py`, and the new acceptance scenarios (expected to FAIL; recorded as baseline evidence, never
   reused as acceptance).
3. **Implement** F1–F6 and the handoff marker; rerun the unit tests, then the whole matrix (17 original + new) on
   disposable roots/units; a normal-interval (60 s) watchdog restart check (`p1`); the example campaign.
4. A failed run stays in the evidence. A harness defect is documented and the original result kept; assertions are
   never weakened.
5. Then: policy 2.0.0 / docs, GPU compat digest + pinned files + policy test, read-only seal checks on the research
   branch, reports, commits (reusable code first, task evidence after), `main` integration of the reusable commit only,
   watchdog deployment (only if no campaign is active), research-branch merge, handoff ZIP, conversation attachment.

## Old → new scenario mapping (planned)

| OPS01 | OPS01A | Change |
|---|---|---|
| s01–s07, s09–s16, p1 | same ids | unchanged assertions; manifests of s03/s08/s10 declare `resume: "continue"` + the fixture's checkpoint verifier (they rely on checkpoint reuse, which 2.0.0 allows only after verification) |
| s08 (c) crash loop | s08 (c) | **owner-approved stronger invariant**: the worker is no longer left running; it is safe-stopped by the product (no harness `stop`); the escalation checks and the "never killed blindly" ownership check are kept |
| — | s17–s22 | new: F2, F1, F3, F4, F5, F6 |

## Decisions recorded before implementation

- Policy **2.0.0**: `continue`, GPU and budgeted stages need new declarations (`checkpoint.verify`,
  `progress.milestoneSeconds`, `timeouts.maxSeconds`), and a `restart` stage no longer sees an earlier attempt's
  checkpoint. Those are manifest-compatibility changes, hence a major version. The JSON schema id stays `mt-campaign/1`
  (the object model is additive); manifests of other shapes validate unchanged; campaigns keep running their pinned
  snapshot.
- No change to `src/`, `config/`, `package.json`, the GPU evaluator, data import, or any study file.
- The owner gave no reboot and no off-host notification authorization: neither is attempted.
