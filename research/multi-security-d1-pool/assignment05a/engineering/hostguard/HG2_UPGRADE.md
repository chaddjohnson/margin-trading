# HG-2 host-guard upgrade — tested change, compatibility, idle boundary, rollback (NOT installed)

Brief 2026-12-19 §2/§3.3. Status: **implemented and tested on disposable roots; not installed; first production use
needs the owner's approval** (bundled in the single A05A acceptance decision request).

## Change (commit 299271f6f413 on `work/msd1-a05a-eng`)

| File | Change |
|---|---|
| `tools/campaign/campaignops/hostguard.py` | every sample carries lifecycle evidence (none / starting / running / uncertain / ended); while an attempt runs, the attempt's `memory.events` and the work slice's `memory.current`, `memory.peak`, `memory.events` (and a valid `memory.high`) are essential: absent, unreadable or invalid (non-integer, negative, "max" for current/peak, events without integer oom/oom_kill) → missing telemetry → critical, latched, no dispatch, local notification, no automatic retry; absence legitimate only with evidence (no current attempt; starting/uncertain ≤ 30 s after its launch record; a recorded end); a sample without evidence is missing telemetry |
| `tools/campaign/campaignops/supervisor.py` | passes the lifecycle from its own status; after a telemetry-lost verdict it re-reads the attempt and, only if the attempt's END is recorded (teardown race), samples once more with that evidence |
| `tools/campaign/tests/test_hostguard.py` | the fixture's running attempt now has a disposable cgroup tree (the old fixture recorded `controlGroup: None` — the defect); the /proc telemetry tests pass explicit "no attempt" evidence |
| `tools/campaign/tests/test_hostguard_hg2.py` | 18 new tests: each essential file alone, every combination, invalid values, attempt events, slice/attempt absent while active, stale reading, no/contradictory lifecycle, bounded start grace, recorded end, teardown race with and without a recorded end, supervisor fail-closed latch |

Results: `python3 -I -B -m unittest discover -s tools/campaign/tests` — 258 tests (240 existing + 18 new), 0
failures, 2 skipped (the opt-in real-systemd storage runs), on disposable temporary roots only. The frozen review
regressions H00–H10 are run through `adapter_v2.py` (see the regression results file).

## Compatibility

- Only campaigns that declare `resources.hostGuard` construct a guard; every other campaign is unaffected.
- The three existing campaigns (msd1-a05a-prep, msd1-sd05, sm02-cleanup) are terminal and keep their own tool
  snapshots; a supervisor is always relaunched from its campaign's own snapshot.
- The installed watchdog (`.tools/6726b14b0120aa4c/campaign.py watchdog`) does not import `hostguard.py`; it is
  **not** reinstalled or changed.
- Thresholds file and schema unchanged (`THRESHOLDS-v2.json` `bd04a374…`).

## Installation (only after approval)

There is no separate installation step: `campaign.py init` of the approved acceptance-only manifest copies the
approved commit's `tools/campaign` into a new content-addressed snapshot `.tools/<digest16>/`. Idle-boundary checks
before that `init`: `campaign.py status` shows no active campaign; `campaign.py watchdog-status` passing (last pass
< 2 min); `git status` clean at the approved commit; the snapshot digest recorded in the checkpoint.

## Rollback

Stop the acceptance campaign at a safe point (`campaign.py stop`); later campaigns use the previous tools commit
(`b05367f0`), whose snapshot remains content-addressed under `.tools/`. Nothing in the watchdog or in existing
campaigns needs to be rolled back.
