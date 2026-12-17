# Campaign operations policy — supervised long-running work on Apollo

**Version 2.2.0, effective 2026-12-17** (Storage Maintenance 02: the mandatory post-campaign storage lifecycle, §18;
the owner's brief `docs/storage-cleanup/2026-12-16/brief/BRIEF.md` on branch `engineering/storage-maintenance-02`.
Version 2.1.1 of 2026-12-17 was SD05's corrections F1–F3 of the OPS01B tool, authorized by §3 of the MSD1-SD05
brief: `docs/engineering/campaign-operations-sd05-f1f3/`, the brief in its `brief/BRIEF.md`; version 2.1.0
of 2026-12-16 was adopted by OPS01B's reliability closure B1–B8 and the completed handoff-delivery policy,
`docs/engineering/campaign-operations-ops01b/`, the owner's brief in its `brief/OPS01B_BRIEF.md`; version 2.0.0 of
2026-12-16 was adopted by OPS01A, `docs/engineering/campaign-operations-ops01a/`, and version 1.0.0 of 2026-12-15 by
OPS01, `docs/engineering/campaign-operations-ops01/`). This is the repository's **only
authoritative** policy for running long work. It binds **every agent** (Claude Code, Codex or any other) and human
operators alike. The tool is [`tools/campaign/`](../../tools/campaign/README.md) (its README is the technical reference:
manifest fields, the progress protocol, the stage adapters). Changes to this policy need the owner's agreement and a
change-log entry (§17). Every assignment's handoff is a directly downloadable ZIP attached in the conversation (§16).

It governs **execution**, not scientific method. The [optimization standard](OPTIMIZATION_STANDARD.md), a study's
frozen `PROTOCOL.md`/`AMENDMENTS.md`, the GPU-only rule (`CLAUDE.md`, standard §9), the
[storage policy](STORAGE_POLICY.md) and the [context-recovery procedure](../claude/context-recovery.md) all stay in
force. Where two rules overlap, the stricter one applies. This policy never overrides a frozen assignment rule, never
raises an approved hard cap and never authorizes work.

## 1. Scope: what must run as a campaign

A **campaign** is the supervised execution of one authorized assignment. It is **required** for any work that:

- runs detached or in the background, or is expected to outlive the agent session that starts it;
- is expected to take more than **30 minutes** of wall time; or
- has more than one stage, where a later stage depends on someone noticing that an earlier one ended.

This covers optimization and search (official GPU jobs through `openOfficialGpuSession`/`openJob`, which still run
inside a stage's own command), CPU replay and chronological-chain construction, aggregation, analysis, ranking and
exports, reports, verification, compression/archiving and restore checks, commit/push and delivery.

**Opt-out (no campaign needed):** genuinely short or interactive work that the agent runs in the foreground and watches
to its end in the same session, expected under 30 minutes, with no later step waiting on it. Examples: a unit-test or
`npm test` run, a single preflight, a build, a read-only query, one bounded diagnostic command. Long-running work has
**no opt-out** without the owner's written approval, recorded in the task's checkpoint (`RESEARCH_RECOVERY.md` /
`WORK_RECOVERY.md`) before launch.

## 2. Rules

1. **The manifest declares the whole authorized assignment.** Every stage, from the first expensive step through
   replay, analysis, exports, reports, verification, archive/restore checks and commit/push, ends in **exactly one**
   terminal owner gate (`kind: "gate"`, e.g. `Gate SD05`). A controller's or stage's successful exit is not assignment
   completion (SD04's controller ended at "complete" while its exports, analysis and reports were still to be done by
   hand).
2. **Nothing starts after the gate.** A later scientific assignment is never launched automatically. It needs the
   owner's authorization and a new manifest. Reaching the gate is success, not a failure to retry.
3. **Supervision lives in systemd user units, never in an agent shell, terminal or LLM session.** The agent launches
   the campaign and may disconnect. A persistent supervisor and an independent watchdog continue (§3, §5).
4. **The state is durable and separate from scientific results:**
   - atomic `status.json`, append-only `events.jsonl`, per-attempt records, the budget ledger;
   - all outside Git, under `~/.local/state/margin-trading/campaigns/<id>/`.
   Durable summaries and required evidence are committed at checkpoints by the assignment's own stages.
5. **Recover only from a verified checkpoint** (§6, §15.2):
   - a `continue` stage continues only after its own checkpoint verifier accepts the checkpoint; a missing or invalid
     checkpoint that an earlier attempt reported fails closed and is never silently restarted;
   - unsealed partial outputs are quarantined, never deleted or overwritten;
   - a seal is never rewritten;
   - a completed official job is never blindly rerun.
6. **Retry automatically only classified, scientifically neutral failures:**
   - at most 3 retries per stage, with backoff 60/120/300 s;
   - counters persist across supervisor restarts;
   - identical failures without progress between them escalate early.
7. **Fail closed** on integrity or parity failure, changed or missing seals, data-boundary breach, protocol violation,
   hard-resource risk, unauthorized inputs, exhausted retries or an unverifiable checkpoint. Diagnostics are preserved
   and the owner is notified.
8. **Hard caps are enforced by atomic admission; forecasts are advice** (§8, §9). Unknown counters fail closed.
9. **Liveness is not progress, and quiet is not a stall.**
   - A unit being active proves nothing about progress; neither do CPU time or log output (§15.5).
   - A healthy worker is never killed because its log is quiet; only the stage's milestone contract or stall rule
     (§4) may stop it.
10. **The supervisor performs only preapproved actions.** It never edits code or a protocol.
    - A code-134/137 or OOM event is evidence to diagnose, not permission to raise memory indefinitely; only the
      stage's declared `memoryRetry` steps may be used.
    - Agent-authored repairs follow normal versioned changes, tests and scope controls.
11. **No secrets or licensed price data in logs, events or notifications** (§10).
12. **Monitoring runs only while Apollo is powered on.** A heartbeat on Apollo is no off-host alert during a total
    host or network outage (§11).
14. **No worker outlives its supervision** (§15.3). A worker that keeps running while no supervisor can run is brought
    to a bounded, ownership-verified safe stop; a process whose ownership cannot be verified is never touched and puts
    the campaign in an unresolved critical state that refuses completion, resume and new work.
15. **Every assignment ends with a verified, downloadable handoff ZIP** (§16).
16. **Every new campaign declares its storage lifecycle** (§18, from 2.2.0): a pinned storage estimate and capacity
    check before launch, its output roots with explicit classification rules, and the generated storage-maintenance
    stage immediately before the gate — or a reasoned opt-out. A clean maintenance record is part of a clean completion;
    a failed or resumable campaign gets inventory only.
13. **GPU rules are unchanged.** A GPU stage that finds no attested GPU, a stale acceptance record or too little VRAM
    stops with a classified error (`resource` or `integrity`). It never falls back to the CPU, and the supervisor
    never relabels CPU results as official.

## 3. Architecture

| Piece | What it is | Where |
|---|---|---|
| CLI | `python3 tools/campaign/campaign.py <command>` (Python 3 standard library only) | `tools/campaign/` |
| Campaign root | one directory per campaign: manifest copy, identity, status, events, stages/attempts, budget, outbox | `~/.local/state/margin-trading/campaigns/<id>/` (`MT_CAMPAIGN_ROOT` or `--root` override) |
| Tool snapshot | read-only, content-addressed copy of the tool that every unit of a campaign runs. A branch switch or tool change cannot alter a running campaign | `<root>/.tools/<digest16>/` |
| Watchdog | installed user timer `mt-campaign-watchdog.timer` (`OnBootSec=60s`, `OnUnitActiveSec=60s`, `AccuracySec=1s`) → oneshot `mt-campaign-watchdog.service` | `~/.config/systemd/user/` |
| Supervisor | one transient unit per campaign, `<prefix>-<id>-supervisor.service`, in the control slice, small memory cap. A `flock` makes it the single owner | `systemd-run --user` |
| Attempt | one transient unit per stage attempt, `<prefix>-<id>-<stage>-a<n>.service`, in the work slice, with per-stage `MemoryHigh`/`MemoryMax`, `MemorySwapMax=0`, `KillMode=mixed`, optional `RuntimeMaxSec`. A wrapper writes its exit record even when no supervisor runs | `systemd-run --user` |
| Slices | defaults `mtcwork.slice` (`MemoryHigh` 44G / `MemoryMax` 48G, the repository's containment convention) and `mtcctl.slice` | per manifest |

Killing the supervisor never kills a worker. A restarted supervisor **adopts** a running attempt by its systemd
`InvocationID`; it never relies on a PID, which could be reused, and never launches a duplicate. Linger must be enabled
for the user (`loginctl show-user $USER -p Linger` → `Linger=yes`, verified on Apollo 2026-12-15), so units survive
logout and start at boot. The preflight checks it.

## 4. States, progress and stalls

| Campaign state | Meaning | Who moves it on |
|---|---|---|
| `created` | initialized (manifest pinned), not started | `start` |
| `running` | a stage attempt runs, or the supervisor is between stages | supervisor |
| `waiting` | admission waits for a busy resource (memory headroom, VRAM); rechecked every 60 s; after `admissionWaitSeconds` (3,600 s) it becomes `blocked` | supervisor |
| `retry-wait` | a classified neutral failure; the next attempt is due at `nextAttemptAt` | supervisor |
| `paused` | owner pause (or `afterReboot: "hold"` after a host restart) | owner: `resume --note` |
| `stopped` | owner stop | owner: `resume --note` |
| `blocked` | needs an owner decision: hard cap, protocol stop, resource blocker, forecast says completion is impossible | owner |
| `failed` | fail-closed or retries exhausted; diagnostics preserved | owner (diagnose first) |
| `complete` | the terminal gate was reached, deliverables hashed, terminal record read-only | nothing: the assignment stops here |

**Progress signals** (per stage, `progress`):
- progress lines in `$MT_PROGRESS_FILE` (`campaign.py helper progress …`, or JSON lines written directly);
- log growth;
- CPU time from the unit's cgroup (`cpu.stat`).

A **stall** means none of the enabled signals has moved for the stage's `timeouts.stallSeconds` (default 1,800 s).
The supervisor then stops the attempt and classifies it `stall`.

**Meaningful progress (2.0.0, §15.5).** Log growth and CPU are supplementary signals only: a busy loop or a chatty log
is not progress. A stage with a milestone contract (`progress.milestoneSeconds`; required for `continue`, GPU and
budgeted stages) must report a **strictly increasing** `done` count (a `progress`, `checkpoint` or `milestone` record)
before each deadline; a repeated or decreasing count is recorded (`progress-nonmonotonic`) and never resets the
deadline. A worker may declare one bounded quiet phase per milestone (`{"kind": "phase", "expectSeconds": S}`,
capped by `progress.maxPhaseSeconds`). A missed deadline stops the attempt (`progress-deadline`, class `stall`).

Stall settings for slow or quiet work:
- Set `stallSeconds` conservatively for stages that are legitimately silent: a long GPU batch, a large decompression,
  a single huge sort.
- Have long stages emit a progress line per job or batch.
- A slow stage that progresses is never stopped; acceptance scenario s04 runs a 25 s job with a quiet log and another
  with CPU only.
- `timeouts.maxSeconds` is a separate hard duration bound, enforced by `RuntimeMaxSec`.

## 5. Heartbeats and the watchdog

| Setting (manifest `monitor`) | Default | Rule |
|---|---|---|
| `heartbeatSeconds` | 15 s | supervisor heartbeat; validation refuses > 60 s |
| `pollSeconds` | 5 s | the supervisor polls its attempt: an attempt exit is seen within one poll |
| `watchdogIntervalSeconds` | 60 s | the installed timer's interval; the supervisor checks the watchdog's own heartbeat (`<root>/watchdog.json`) once per interval and reports `watchdog-missing` when no pass came for 3 intervals + 30 s |
| `heartbeatStaleSeconds` | 300 s | the watchdog **investigates**: records `heartbeat-stale` with the process state, notifies |
| `heartbeatRestartSeconds` | 600 s | the watchdog stops and relaunches a hung supervisor (never its worker) |
| `supervisorRestartLimit` / `…WindowSeconds` | 5 per 3,600 s | beyond it the campaign fails ("supervisor keeps dying"), the owner is notified, and the still-running worker is brought to an ownership-verified safe stop (§15.3; 1.0.0 left it running) |
| `safeStopGraceSeconds` | 300 s | after `STOP_REQUESTED`, how long a worker has to reach its safe point before the controlled stop of its exact unit (then SIGKILL after `units.stopTimeoutSeconds` + 15 s) |

**First heartbeat (2.0.0).** A heartbeat counts only for the supervisor unit's current `InvocationID`. A supervisor
that has not yet written its first heartbeat is timed from its recorded launch (`status.supervisorLaunch`): after
`heartbeatStaleSeconds` the watchdog investigates (`heartbeat-missing-initial`), after `heartbeatRestartSeconds` it stops
and restarts it like a hung one. A unit whose `InvocationID` the campaign never launched is never stopped (§15.3).

**Detection.** A dead supervisor is detected and restarted within one watchdog interval.
- Measured at production intervals: 49.6 s from the kill to the restart (acceptance `p1`, OPS01 run 2026-12-15T17:22Z; the check allows one 60 s interval + 1 s).
- The restarted supervisor reconciles from disk and adopts or finalizes the attempt.
- Neither path depends on any Claude session, terminal or login.

**Supervision failures (2.1.1).** The watchdog's own liveness (`<root>/watchdog.json`, one record per pass) is not
evidence that any campaign was checked. Each campaign keeps its **last successful check** separately
(`status.supervision`, mirrored per campaign in `watchdog.json`). A check that cannot be made — the supervisor's
properties cannot be read, the user manager does not answer — starts or extends a persisted failure streak (onset,
count, last reason; across passes and watchdog restarts). It is never a relaunch attempt, and nothing is launched,
stopped or signalled on an unknown status. The first pass at or after `monitor.launchQueryFailSeconds` (default 600 s)
from the streak's onset escalates to the unresolved critical state (§15.8 F1). `status` shows the condition as
**DEGRADED** from the first failed check.

## 6. Failures, retries and recovery

| Class | Cause | Automatic action |
|---|---|---|
| `transient` | a declared transient exit (75 = `EX_TEMPFAIL` by default; the Git push helper's network failure) | retry with backoff |
| `worker-lost` | killed by a signal nobody requested, or gone without an exit record (lost unit, host restart) | retry from the checkpoint; two identical losses without progress between them → **failed** early |
| `stall` | stopped by the supervisor's stall rule | retry; two identical stalls without progress between them → **failed** early (`retry.escalateIdenticalNoProgress`) |
| `heap-oom` | exit 134 / SIGABRT with the V8 heap message | retry **only** with the next preapproved `memoryRetry` step and verified host headroom; otherwise **failed** |
| `cgroup-oom` | the kernel OOM-killed the unit inside its cgroup (`memory.events` `oom_kill`) | as `heap-oom`, with a preapproved larger `MemoryMax` |
| `timeout` | `maxSeconds` (`RuntimeMaxSec`) ended the unit | failed (retry only if the manifest lists it) |
| `budget` | a hard cap refused a reservation, or the time cap ended the unit | **blocked** |
| `protocol-stop` | a frozen rule stopped for the owner (declared exit code) | **blocked** |
| `resource` | disk reserve, inadequate memory, GPU unavailable | **blocked** |
| `forecast-stop` | the best estimate exceeds a hard cap (or a declared binding planning rule) | stop at a safe point → **blocked** |
| `integrity` | seal/pin mismatch, missing declared output, CPU/GPU parity failure, failed verification | **failed**, never retried |
| `data-boundary` | a precondition found a forbidden date or door | **failed**, never retried |
| `unknown` | any undeclared exit code or signal | **failed**, never retried blindly |
| `owner-pause` / `owner-stop` | the owner's command | paused / stopped; not a retry, not counted |

**Defaults.** Retries: `retry.max` 3, `retry.backoffSeconds` [60, 120, 300]. The counters are in `status.json` and
survive supervisor restarts. `resume --reset-retries` starts a new retry budget, as an owner decision.

**Reconciliation**, on every supervisor start and every stage transition:
- the pinned manifest hash and the tool snapshot are verified;
- completed stages' outputs are re-verified against their completion markers before they are skipped;
- a running attempt is adopted by `InvocationID`;
- an attempt that ended while no supervisor ran is finalized from its exit record;
- a changed boot ID marks the old attempt `worker-lost`;
- unsettled budget reservations are charged in full.

**Stage resume** (`resume`):
- `restart` reruns the stage from a clean state with `MT_RESUME=0`: its unsealed partial outputs and any checkpoint are
  moved to `quarantine/` (never deleted); charges already made are kept. Use it only for idempotent, unsealed work.
- `continue` reruns it with `MT_RESUME=1` and its own checkpoint directory (`MT_CHECKPOINT_DIR`, optional
  `resumeCommand`), **only after the stage's `checkpoint.verify` command accepts the checkpoint** (§15.2). This is the
  mode for stages with an accepted job-level resume, such as `openJob` jobs.

**Crash between output and marker.** Outputs declared with `seal: "sidecar"` that are all present and verify against
their `.sha256` sidecars are recovered without a rerun. A partial set is quarantined and the stage reruns. A seal that
existed before the attempt and changed during it is an `integrity` failure.

Every attempt keeps its directory: `output.txt` (stdout and stderr), `progress.jsonl`, `started.json`, `exit.json`, diagnostics.

## 7. Resources and admission

- **Per-stage resources, never a blanket heap.** Each stage declares `memoryHigh`/`memoryMax`, an optional `heapMiB`
  (passed as `${MT_HEAP_MIB}`, e.g. `--max-old-space-size=${MT_HEAP_MIB}`), `diskPeakGiB` and, for GPU stages,
  `gpu.vramMiB`. Swap is off for attempts.
- **Admission before every attempt:**
  - **Memory.** Host `MemAvailable` must cover `MemoryHigh` + `hostMemoryReserve` (4G), and `MemoryMax` must fit
    inside the work slice; otherwise the attempt **waits**, then blocks.
  - **Disk.** Available space − the stage's `diskPeakGiB` must stay above the **100 GiB hard reserve**; otherwise
    **blocked**. Below 120 GiB a `resource-warning` is sent. These are the storage policy's thresholds, read from
    `tools/storage/storage_preflight.py`; there is no second policy. **While a stage runs** (2.0.0, §15.6) the same
    reserve is enforced at every resource sample and, through `campaign.py helper disk-admit --peak-gib X`, before
    each job or batch: below it the stage stops at a safe point and no further work starts. Nothing is ever deleted
    to make room.
  - **VRAM.** Free VRAM must cover `vramMiB` + `gpuHeadroomMiB` (3,072); otherwise the attempt waits. If no GPU
    answers, the stage is **blocked** and never falls back.
- **Memory retries are bounded:**
  - each `memoryRetry` step must sit inside the slice ceiling (validated at `init`);
  - a step is used only if host headroom covers it at that moment;
  - once the steps run out, the stage fails for diagnosis.
  - Future replay paths should prefer bounded caching and streaming. `tools/campaign/fixtures/downstream.mjs`
    measures the difference on an SD04-shaped fixture with byte-identical outputs (OPS01 `REPORT.md`).
- **Sampling.** Every `resourceSampleSeconds` (30 s): the attempt's cgroup memory (current and peak), CPU, OOM kills,
  VRAM and disk. Peaks go into `status.json`.
- **Preflight** (`campaign.py preflight`) checks every stage before `start`:
  - executables and pinned inputs;
  - memory against the host and the slice;
  - disk against the reserve and VRAM against the device;
  - budget reservations against the caps;
  - the Git branch;
  - linger and the watchdog.

  `start` refuses on any error.

## 8. Hard caps: the budget ledger

- **Caps.** `budget.caps` declares each capped counter: for example `evaluations` and `gpuJobSeconds`, the assignment's
  approved ceilings.
- **Reservation.**
  - A stage reserves its maximum before launch (`budget.reserve`). Work inside a stage can instead reserve per job:
    `campaign.py budget reserve <id> --job J --amount evaluations=N --amount gpuJobSeconds=S`, then `settle`.
  - Admission is atomic: totals are recomputed under a lock, so two processes can never both take the last headroom.
  - A refused reservation makes the job exit 3 → `budget` → **blocked**.
- **Fail closed.** A reservation that omits a capped counter is refused, and so is a settlement with unknown counters.
- **Interruptions.** A reservation never settled (crash, kill, reboot) is charged in full at reconciliation. Failed,
  interrupted and gate charges are all recorded.
- **Time caps.** A duration cap is enforced on the running unit by `RuntimeMaxSec`, taken from its reservation (the
  runtime guard), so an active job cannot silently overrun.
- **Warning.** `resource-warning` at `warnFraction` (0.9) of a cap.
- **No cap is ever raised** by the tool or an agent. A blocked campaign waits for the owner.
- **Integrity and incidents (2.0.0, §15.1).** The ledger is replayed strictly at every admission and while a stage
  runs. A corrupt ledger fails closed and is never repaired automatically. Every value is validated (finite,
  non-negative; integer counters take integers; no booleans). An overrun, malformed telemetry, a conflicting
  settlement, an invalid charge or a cap breach opens an **incident**: admission is refused and the running stage stops
  at a safe point until the owner acknowledges it (`campaign.py budget acknowledge <id> --incident I --note …`). An
  acknowledgement never changes a total and never raises a cap.

## 9. Forecasts (advisory)

`tools/campaign/campaignops/forecast.py` is the reusable runtime estimator. It corrects the SD04 defect, in which the
first job's one-time dataset load was counted as recurring overhead: 60.17 h forecast against 50.49 h when the load is
charged once. It is regression-tested on SD04's recorded timing numbers.

**How it estimates:**
- evaluation drift is like-for-like;
- recurring overhead drift is measured only on **warm** jobs, with at least 3 samples;
- one-time loads are charged once per remaining process;
- policy floors apply;
- zero remaining work forecasts exactly the spend;
- a genuinely slow campaign is forecast slow.

**What its output does:**
- It is **advice** (`ok` / `warn`) and never stops work.
- The supervisor stops at a safe point (`STOP_REQUESTED` in the attempt directory; the stage exits at its next safe
  point) only when:
  - the **best** estimate already exceeds a **hard cap** (`impossible`), or
  - the manifest declares a binding planning rule (`forecast.binding: true`) and it is exceeded.
- Minor deviations never generate repeated approval requests.

## 10. Notifications and operator visibility

- **Always local.** Every notification goes to the campaign's `notifications.jsonl` and the root's
  `notifications.jsonl`. `campaign.py status` shows the counts (queued, sent, delivery errors); `events` shows the
  log.
- **Notified kinds:**
  - `campaign-start`, `failure`, `recovery-initiated`, `recovery-completed`;
  - `blocker`, `resource-warning`, `delivery-complete`;
  - `supervisor-restarted`, `heartbeat-stale`, `watchdog-missing`.
- **Dedupe and rate limits.** Each event has a stable ID, so the same event is never queued twice. Repeated kinds are
  rate-limited per campaign (`notifications.rateLimitSeconds`, 600 s).
- **Delivery failures** are logged (`notification-failed`) and retried at most 3 times (30/120/600 s). They never
  change the campaign's state or stop a healthy campaign.
- **Delivery after the end (2.0.0, §15.4).** Supervisors only queue notifications. The watchdog runs one bounded
  delivery pass over every campaign's outbox after each pass, terminal campaigns included, so a completion or failure
  notice queued at the very end is still delivered, retried or recorded as finally failed. Delivery is
  at-least-once (receivers deduplicate by `X-Event-Id`), bounded per request and per pass, and can never delay a
  heartbeat check, a restart or a recovery.
- **Optional off-host sink**, owner-configured only. An ntfy-compatible HTTP POST, configured in
  `~/.config/margin-trading/campaign-notify.json`, which is outside Git and must be mode `0600` (a world-readable
  config is ignored):

  ```json
  {"sinks": [{"name": "phone", "type": "ntfy", "url": "https://ntfy.example/<long-random-private-topic>",
              "tokenFile": "~/.config/margin-trading/ntfy-token", "enabled": true}]}
  ```

  **Rules for this sink:**
  - Use a self-hosted ntfy, or an access-controlled topic with a token in its own `0600` file.
  - Never a public unauthenticated topic carrying project details, a paid service or a new external account without
    the owner's decision.
  - Test it with `campaign.py notify-test`.
  - Messages carry the campaign ID, stage, state and a short reason. They never carry paths to credentials, secrets or
    market data.
- **No phone delivery yet.** As of 2026-12-15 **no off-host sink is configured**. Local alerts are tested (OPS01
  acceptance s15); phone delivery is **not** verified (OPS01 `NEXT.md`).
- **Detection does not need a phone.** Detection and recovery run entirely on Apollo.

## 11. Host restarts, power and known limits

- **After a reboot:**
  - The user manager starts at boot (linger), and the watchdog timer runs 60 s later.
  - It relaunches the supervisor of every active campaign.
  - Reconciliation sees the new boot ID and classifies the interrupted attempt `worker-lost`.
  - With `afterReboot: "resume"` (default) the attempt is retried from its checkpoint. With `"hold"` the campaign
    pauses for the owner.
  - Unsettled reservations are charged in full.
- **What was tested.** OPS01 simulated this with a test-only boot ID (s08); **no real reboot was performed**, since the
  brief did not authorize one.
- **Recovery command after a restart:** `campaign.py status`, then `campaign.py reconcile <id>`. It is idempotent: it
  starts only a missing supervisor.
- **Not covered:**
  - Nothing monitors while Apollo is off, suspended or has lost its user manager.
  - Off-host alerting during a total host or network outage is out of scope.
  - A disk-full root filesystem can stop state writes; the 100 GiB reserve and admission exist to prevent that.

## 12. Agent duties

**Before launching.**
1. Read this policy and the assignment.
2. Write the manifest for **the whole authorized assignment**, from §1 scope through the terminal gate.
3. Record the campaign ID, manifest path and hash in the task's checkpoint.
4. Run `preflight`, then `start`.
5. Never start work the assignment does not authorize. Never put a later assignment's stages in the manifest.

**While it runs.**
1. Read `campaign.py status` instead of guessing.
2. Never launch a stage by hand beside a running campaign; use `pause`/`stop`/`resume`.
3. Never kill attempt units directly. If an intervention is needed, `campaign.py stop`, so the stop is recorded as
   the owner's or agent's, not a crash.
4. Don't poll from a session in place of the watchdog: the campaign does not need a live agent.

**After compaction or in a new session.**
1. Follow the context-recovery guide.
2. `campaign.py status <id>` and `campaign.py events <id> -n 50` are the authoritative execution state.
3. Never relaunch a campaign that `status` shows active.

**On `blocked`/`failed`.**
1. Read `status`, the attempt log and the diagnostics.
2. Diagnose.
3. Fix only through a normal versioned change within the assignment's scope.
4. `resume --note "<decision and reason>"` only when the decision is within the authorization. Raising a cap,
   changing a frozen rule or extending a data window is the owner's decision.

**Completion.** An assignment is complete only when all of the following hold:
- the campaign reached its gate (`state: complete`), which for a 2.2.0 campaign includes its clean storage
  maintenance record (§18) — the checkpoint and the report quote its outcome (`status` line `storage`);
- every declared deliverable verifies;
- the delivery evidence exists (for a push, the `git-push` helper's ls-remote record);
- the handoff ZIP is verified and **attached in the conversation** (§16);
- no unit of the campaign runs;
- the checkpoint says COMPLETE.

Then stop at the gate.

**Tests during embargoed studies.** Use only boundary-safe tests that read no prices after 2024-12-31, and state the
exclusions.

## 13. Operator quick start

```bash
cd /home/chad/projects/margin-trading                     # any checkout of main
python3 tools/campaign/campaign.py watchdog-status        # installed? last pass? (once per host: install-watchdog)
python3 tools/campaign/campaign.py init research/<study>/campaign/<id>.manifest.json
python3 tools/campaign/campaign.py preflight <id>
python3 tools/campaign/campaign.py start <id>             # refuses without a live watchdog
python3 tools/campaign/campaign.py status                 # every campaign; `status <id>` for one; --json
python3 tools/campaign/campaign.py logs <id> --stage <stage> -n 100   # --supervisor | --watchdog
python3 tools/campaign/campaign.py events <id> -n 50
python3 tools/campaign/campaign.py pause <id>             # at the next stage boundary; --now interrupts (charged)
python3 tools/campaign/campaign.py stop <id>              # owner stop: interrupts, nothing retried
python3 tools/campaign/campaign.py resume <id> --note "why"   # after pause/stop/blocked/failed (owner decision)
python3 tools/campaign/campaign.py reconcile <id>         # after a host restart: starts a missing supervisor only
python3 tools/campaign/campaign.py budget show <id>      # check (0 ok / 3 incident / 4 corrupt), acknowledge
python3 tools/campaign/campaign.py handoff status <id>    # ready vs attached in the conversation (§16)
python3 tools/campaign/campaign.py storage status <id>    # the storage lifecycle (§18): record, inventory, verify, restore
python3 tools/campaign/campaign.py notify-test            # local log; configured sinks if any
```

Unit view: `systemctl --user list-units 'mtc*'` and `journalctl --user -u <unit>`. The example campaign
(`tools/campaign/examples/run_example.py`) runs a complete small campaign with the same API.

## 14. Relation to other documents

- `CLAUDE.md` and `AGENTS.md`: agents must read and follow this policy before launching relevant work.
- [Context recovery](../claude/context-recovery.md): checkpoints still record task state. A campaign's checkpoint also
  names its ID, root, manifest hash and the next owner decision.
- [Storage policy](STORAGE_POLICY.md): its thresholds are enforced by campaign admission; its §10 is the post-campaign
  maintenance rule set that §18 enforces.
- [GPU operations](../gpu/README.md): official jobs inside stages.
- [Study protocol template](STUDY_PROTOCOL_TEMPLATE.md) §13: a study declares its campaign manifest and per-stage
  resources, and its handoff ZIP (§16).
- `CONTRIBUTING.md` and `tools/campaign/README.md`: point to this policy, including §16.

## 15. Reliability guarantees (2.0.0, 2.1.0, 2.1.1)

These guarantees were added by OPS01A after an independent review found six gaps in 1.0.0 (F1–F6), and closed by
OPS01B after a second independent review found eight more (B1–B8, §15.7). Each is enforced by the tool and covered by
unit tests and real-unit acceptance scenarios (`tools/campaign/tests/test_ops01a.py`, `test_ops01b.py`;
`tools/campaign/acceptance/` s17–s28).

### 15.1 Budget ledger integrity (F1)

- **Counters.** `budget.caps` and `budget.counters` declare every counter; a name ending in `Seconds`/`Hours` is real,
  anything else an integer (or as declared: `"integer"` / `"real"`). A stage reservation may name only declared
  counters.
- **Strict values.** Every amount must be a finite, non-negative number, an integer for an integer counter, never a
  boolean, NaN or infinity. The CLI refuses an invalid reservation (exit 2) before it reaches the ledger.
- **Strict replay.** A truncated or unparsable line, an unknown record kind, a duplicate id, a settlement of an unknown
  or closed reservation, an invalid stored value → the ledger is **corrupt**: admission fails closed (exit 4, class
  `integrity`); a running stage stops at a safe point; nothing is repaired automatically.
- **Settlements** are idempotent for an identical repeat and record an incident for a conflicting one. Telemetry is
  `reported`, `partial` (unreported counters charged at the reservation), `missing` (charged in full) or `malformed`
  (charged at least the reservation; the invalid text is kept). **Invalid actuals never create headroom.**
- **Incidents.** An overrun (actual > reservation), malformed telemetry, a conflicting settlement, an invalid charge
  and a cap breach (committed > cap) open incidents. While one is open, every admission is refused (exit 3, campaign
  `blocked`, class `budget`) and a running stage stops at a safe point. The owner acknowledges an incident after
  review; the caps still bind afterwards.
- **Reconciliation** charges every open reservation whose owner is not live in full (telemetry `missing`).
- **Adapters.** Every job adapter (the SD05 and A05 runners included) needs its own integration test through the real
  budget CLI before its campaign starts; the synthetic adapter `tools/campaign/fixtures/job_adapter.py` (acceptance
  s18) is the reference.

### 15.2 Verified checkpoint recovery (F2)

- A `continue` stage declares `checkpoint.verify` (a command; `timeoutSeconds` default 300). The supervisor runs it
  (`MT_VERIFY_PHASE=resume`) before every continuation from a non-empty checkpoint and (`final`) before it accepts the
  stage, with the stage's identity (`MT_STAGE_SHA256`, `MT_MANIFEST_SHA256`). A rejection fails closed (class
  `integrity`) before any launch or reservation.
- An empty checkpoint is a fresh start only if no earlier attempt reported checkpointed progress; otherwise the missing
  checkpoint fails closed.
- The worker verifies again itself before it reuses a checkpoint (`MT_RESUME=1`).
- A `restart` stage starts clean: its checkpoint is quarantined, charges are kept. Only unsealed, idempotent work may
  restart.

### 15.3 No unsupervised worker (F3)

- **Ownership** of a running unit is verified by its unit name (the campaign's prefix), its `InvocationID` (recorded at
  launch) and the boot ID recorded at launch, never by a PID.
- **Safe stop.** When the campaign can no longer be supervised (crash loop or hung supervisor at the restart limit, or
  any non-active campaign left with a running attempt), the watchdog writes `STOP_REQUESTED`, waits
  `safeStopGraceSeconds`, then stops that exact unit, then SIGKILLs it; it records `safe-stop-requested`,
  `safe-stop-action`, `safe-stop-complete`, finalizes the attempt with its evidence, charges its open reservations and
  notifies. The state is persisted (`status.safeStop`) and resumes after any interruption without repeating an action.
- **Critical state.** A process whose ownership cannot be verified (a foreign `InvocationID`, another boot, a unit that
  survives SIGKILL) is **never** stopped or killed: the campaign fails into an unresolved critical state
  (`critical-unresolved`), `start`/`resume` and new work are refused, and the watchdog escalates hourly until the unit
  is gone (`critical-resolved`); the owner then decides.
- The 60 s watchdog interval is unchanged; the first-heartbeat rule is in §5.

### 15.4 Notification delivery after the end (F4)

See §10. Bounds: `timeoutSeconds` per request (default 5 s), `deliveryPassSeconds` per pass (default 15 s), the
per-sink retry limit (default 3) after which an entry is recorded as finally failed. The try counter is persisted
before each send (at-least-once, never beyond its bound).

### 15.5 Meaningful progress (F5)

The milestone contract (`progress.milestoneSeconds`, `startupSeconds`, `maxPhaseSeconds`) is in §4; the hard maximum is
`timeouts.maxSeconds`. **Contract for future runners (SD05, A05):** report a checkpoint/milestone record with a strictly
increasing `done` after each job or batch; declare a bounded quiet phase only for a known silent step; set
`milestoneSeconds` above the longest expected job (with margin) and `maxSeconds` to the stage's approved hard bound.

### 15.6 Runtime disk reserve (F6)

- Measured at stage admission, at every resource sample (`resourceSampleSeconds`, 30 s) and before each job or batch
  (`helper disk-admit`, exit 77 = refused).
- Below the hard reserve during a stage: `disk-stop`, `STOP_REQUESTED`, the stage exits at its next safe point (class
  `resource`, campaign `blocked`), and no later work starts until the owner resumes; after `safeStopGraceSeconds` the
  unit is stopped. Nothing is deleted.
- **Sampling limit:** between two measurements a stage can write more than the margin; `diskPeakGiB` and per-batch
  admission must therefore cover a batch's peak. A root filesystem that fills completely can still stop state writes.

### 15.7 Reliability closure (2.1.0, OPS01B B1–B7)

- **B1 Bounded relaunches.** The watchdog persists every supervisor relaunch in `status.watchdog.restartAttempts`
  *before* `systemd-run` (`launching`), then marks it `started` or `failed` (with the error); a `launching` entry found
  by a later pass is `interrupted` (the pass died mid-launch). Every entry counts toward `supervisorRestartLimit` within
  `supervisorRestartWindowSeconds`, on the dead and on the hung path: a supervisor that cannot be launched is escalated
  (campaign failed, `watchdog-escalation`, blocker notification, ownership-verified safe stop or critical state) exactly
  like a crash loop. No exception escapes a pass without its record.
- **B2 Uncertain launches.** An attempt is `starting` until systemd confirms its unit, and `uncertain` after a client
  timeout, an unreadable property query or the supervisor's own death before it recorded the unit's identity. It stays
  `current`, its reservation stays open and nothing else starts. The attempt's wrapper writes **launch evidence**
  (`started.json`: the supervisor's launch id, the unit's `InvocationID`, the boot id, campaign/stage/attempt) before
  the stage command starts. Resolution uses only systemd and that evidence: running with matching evidence → adopted
  (`attempt-adopted`); ended with evidence → finalized once (its own usage report, else charged in full); running
  without matching evidence after `monitor.launchGraceSeconds` (default 60 s) or under another `InvocationID` →
  critical, never touched; no unit and no evidence (at once after a definite systemd error, else after the grace) →
  proven non-execution, the reservation is released at zero (`attempt-not-started`). Property reads that keep failing
  are bounded by `monitor.launchQueryFailSeconds` (default 600 s), then critical. **Ownership is never inferred from a
  unit name, prefix or PID**; a safe stop of an unsupervised attempt first recovers its `InvocationID` from verified
  launch evidence (`attempt-identity-recovered`) or declares the critical state.
- **B3 Ledger meaning and lost history.** Replay checks the accounting relationships, not only the syntax: a
  reservation names every capped counter and keeps its job; a settlement's charge, telemetry and reserved-for counters
  must equal what the rule derives from the reservation and the reported values; a reconciliation charges exactly the
  reservation; nothing follows the gate's `close` record; duplicate JSON keys are corruption. A small independent
  **witness** (`budget.witness.json`: the ledger's size, SHA-256, record count and last id, written atomically after
  every append) detects deletion, emptying, zeroing and rollback to an older valid boundary. Exactly one complete record
  beyond the witness (an interruption between the two writes) is caught up deterministically and logged (`catchUps`);
  anything else fails closed (exit 4). A campaign created by 2.1.0 `init` requires the witness (`ledgerWitness: 1` in
  its identity); a ledger created before 2.1.0 stays usable as **legacy** (never silently witnessed or migrated).
- **B4 Checkpoint tails.** A continue stage's checkpoint must reach the campaign's **high-water mark** of checkpointed
  units (attempt progress that names a checkpoint, `checkpointDone`, the stage's `verifiedDone`). The supervisor
  passes it to the verifier and the worker as `MT_CHECKPOINT_EXPECT_DONE`; the verifier must print a JSON line with its
  verified count `"done"`, and fewer (or no count while a mark exists) fails closed before any reservation. Job
  adapters write a job's record **before** its settlement and bind it to that job's reservation; the verifier checks
  both directions (every record's reservation is its own job's and closed; every reservation the ledger settled as
  complete has its record; no job completed twice). An interrupted charge (reconciled in full) is never proof of
  completion: the job runs again and its cost is kept.
- **B5 Unambiguous inputs.** The budget CLI refuses a counter given twice (`--amount a=120 --amount a=0`, exit 2,
  nothing recorded); a usage report with a duplicated counter is malformed telemetry (charged at least the largest
  valid value); JSON at budget boundaries (manifests, `helper progress --json`, usage records) refuses duplicate keys.
  `diskPeakGiB`, `diskReserveGiB` and `diskWarnGiB` must be finite, non-negative numbers (not booleans or text), with
  `diskReserveGiB` ≥ 100 and `diskWarnGiB` ≥ 120 and ≥ the reserve; `init`/`preflight` refuse otherwise, stage
  admission fails a stored invalid value closed as **invalid input** (never as a resource refusal and never read as
  zero), and `helper disk-admit` exits **2** for invalid input, **77** for a refusal. Only exit 0 permits the next job:
  an adapter stops on any other result.
- **B6 Terminal gate.** Immediately before terminal publication the gate refuses unless no launch, attempt, safe stop
  or critical state is unresolved, every attempt's reservation is present and closed in a ledger that replays, nothing
  is open (reservations, incidents) and no cap is exceeded — an acknowledgement neither erases a breach nor raises a
  cap. Then, under the ledger lock, it appends the ledger's **`close`** record; any later reserve, charge or settlement
  is refused (`LedgerClosed`), so nothing can change the accounting behind a published outcome. On rejection there is
  no `terminal.json`, no handoff-ready state and no success notification; the owner is pointed to a partial or blocked
  handoff (§16).
- **B7 Measured time.** Elapsed time is measured with a monotonic clock and reported as measured, never clipped to its
  reservation; a real overrun is charged and opens its incident.

### 15.8 Corrections (2.1.1, SD05 F1–F3)

- **F1 Lost supervision is bounded.** A failed watchdog check of a campaign (§5) is persisted in `status.supervision`
  (`failingSince`, `failures`, `lastError`, `lastFailureAt`, `boundSeconds`) and recorded once as
  `supervision-check-failed`; a later successful check ends the streak (`supervision-check-recovered`, the streak kept
  under `previous`). The bound is `monitor.launchQueryFailSeconds` (default 600 s), measured from the first failed
  pass; the first pass at or after it records `watchdog-escalation` (`cause: supervision-lost`) and enters the
  unresolved critical state on the supervisor unit: the campaign fails, a rate-limited local blocker notification is
  queued (hourly reminders while checks keep failing), and admission, launches, duplicate launches, `resume`,
  `reconcile`, `start`, job admission (every reservation, by the CLI or in-process: `budget.py` reads the campaign's
  status beside the ledger, and an unreadable status counts as critical; `helper disk-admit` answers 77, stop at a safe
  point), the ledger's `close` and the gate are refused. Open reservations stay open. When visibility returns, the
  existing rules decide: the critical state (kind `supervision`) resolves only when an authoritative unit listing shows
  no unit of the campaign other than its recorded attempt and the supervisor unit is verifiably gone; the campaign
  stays failed for the owner, and a worker left running gets the ownership-verified safe stop (§15.3). A supervisor
  that reads a status written before the escalation never launches from it: every campaign-level state change, the
  launch record (written before `systemd-run`), a stage completion, a retry or admission wait, a block or failure and
  the terminal publication are written only after a check of the critical state **under the state lock**; when one
  finds it, nothing is written and the supervisor yields (`supervisor-yields-critical`) and exits. The gate publishes in
  one such transaction (terminal record, handoff-ready, the success notice queued, the complete state), and the
  critical state is entered under the same lock, never over an earlier one and never over a published success (a
  later problem is then `critical-after-terminal` and a notice). Only a campaign whose failed check can hide live work
  escalates (active, an attempt not ended, a safe stop or a critical state); others record the streak. A failed read
  of the supervisor unit inside a relaunch is a failed check, never a counted relaunch attempt. When the campaign's
  own status or manifest cannot be read or written, the streak is kept in `watchdog.json` (`campaigns`) and the
  default bound queues a rate-limited local blocker notice.
- **F2 Unit enumeration is authoritative or unknown.** `systemctl --user list-units` is accepted only when it exits 0
  in time and every line is usable (four fields, a name under the campaign's prefix, a known active state); anything
  else — a non-zero exit even with partial output, a timeout, an unusable line — is **unknown**, never empty.
  `reloading` counts as running, like `active`, `activating` and `deactivating` (and, from systemd 254, `refreshing`
  and `maintenance`: such a unit is not gone). An unknown listing blocks admission, orphan clearance, the
  reconciliation of reservations, the ledger's `close`, terminal publication and delivery; it is persisted in
  `status.enumeration` (`unit-enumeration-failed` / `-recovered`), retried every poll, and escalates to the critical
  state (kind `enumeration`) at the same bound; that state resolves only on an authoritative listing (as F1's). Both
  entry points (startup reconciliation and the terminal gate) use it; startup reconciliation lists the units even when
  the current attempt cannot be read, and while the listing is unknown the current attempt stays monitored (runtime
  guard, owner stop, finalization from its own unit), and an owner stop or pause at a stage boundary is honoured, but
  nothing new is admitted. Job admission by a running, adopted attempt continues during the bounded wait (its ledger
  reservations do not depend on the listing) and is refused once the state is critical.
- **F3 Ambiguous usage telemetry is charged conservatively.** The attempt's usage records are inspected for
  duplicate fields **before** one is selected: a counter given twice, a repeated `amounts` object, a conflicting
  `kind` (either order) or a malformed usage record after a valid one makes the report ambiguous. It is settled as
  malformed telemetry: the charge is at least the reservation and at least the largest valid value of each conflicting
  counter, and a resulting cap breach opens its incident (an acknowledgement neither erases it nor lets the gate
  pass). The records are read after the worker has ended, so a final line without its newline is a record like any
  other (malformed when it does not parse but names `usage`), and when there is more than one usage record, one
  without usable amounts (absent or empty) makes the report malformed instead of discarding an earlier value.
  Distinct valid reports keep the last-record rule; fractional time, integer counters, missing telemetry (a lone usage
  record without amounts included; the reservation is charged) and idempotent retries are unchanged. The ledger format
  is unchanged.
- **Review (2.1.1, before integration).** An independent review of the first candidate found seven further defects
  (R1–R7: a live supervisor could overwrite the watchdog's escalation; startup reconciliation skipped the listing when
  the current attempt could not be read; an unterminated final or amount-less later usage record downgraded a report;
  an adopted worker was unmonitored while the listing was unknown; an unknown-visibility critical state resolved as
  soon as the supervisor exited; a failed read inside a relaunch counted as a relaunch; an unreadable status left only
  an error) and two minor ones; the corrections above include them, with regression tests
  (`tests/test_sd05_review.py`) and the acceptance case s30d. Known limitation, unchanged: a campaign id that extends
  another with a dash (`x`, `x-y`) shares its unit prefix, so each sees the other's units as its own (it fails closed:
  orphan or still-running at the gate); choose ids that are not dash-extensions of one another.

## 16. Handoff delivery

**Scope.** This applies to **every assignment** — research, engineering, maintenance, documentation and negative
results alike — and to every handoff it produces: the final one at its gate, a **partial** one (work stopped early or
interrupted, including an interim delivery while work continues) and a **blocked** one (stopped for an owner decision).
Agents must apply it without being reminded; it is pointed to from `CLAUDE.md`, `AGENTS.md`, the context-recovery
guide, `CONTRIBUTING.md`, the study protocol template and the tool's README.

1. **One verified ZIP per handoff.** Each handoff is a single ZIP in the task directory: the summary, report,
   verification, next steps, evidence and commands, with an identity record and a **manifest** beside the files that
   lists every member with its SHA-256 (`SHA256SUMS`, and/or `MANIFEST.tsv` with `path`, `bytes`, `sha256`). No
   credentials, licensed market data or unnecessary bulk archives.
2. **Distinct names, never overwritten.** Final: `<assignment>-handoff.zip`. Partial: `<assignment>-partial-handoff.zip`,
   then `-partial-handoff-2.zip`, `-partial-handoff-3.zip` … for each further interim delivery. Blocked:
   `<assignment>-blocked-handoff.zip`, then `-blocked-handoff-2.zip` …. A delivered archive is **never overwritten** or
   rebuilt in place: a changed handoff gets the next name, and earlier ones stay as evidence. The tool enforces the
   names (`handoff register --kind`, the gate's `handoff` {path, kind}) and refuses to register a different file at a
   path that already has a delivery record.
3. **Verified before delivery.** A CRC check alone does **not** establish integrity. The ZIP's members must have safe
   relative names, and a **fresh extraction** into an empty directory must match the archive's own manifest: every
   listed file present with its SHA-256 (and size), nothing unlisted, nothing missing (`verify_zip`, used by the gate and
   by `handoff register`). Its SHA-256 and size are recorded.
4. **Attached in the conversation.** The agent attaches the exact verified file so that it is
   **directly downloadable** in the Claude conversation, then confirms that the attached file's SHA-256 equals the
   recorded one. A repository path, a commit, a branch, Git delivery or a link is **not a substitute**, and
   attachment is never claimed on the strength of a push. The owner is never asked to fetch a branch or to use an
   unapproved external host. Final, partial and blocked handoffs are all attached.
5. **When attaching is not possible.** If the Claude surface genuinely cannot attach a ZIP, or limits its size, the
   agent reports the **exact limitation** (the error or stated limit), keeps the verified archive and its **pending**
   status (it is *not* attached), and offers the nearest supported direct download — for example verified
   **smaller parts** (a split archive, each part with its own SHA-256, and the whole archive's SHA-256 to check
   after joining), each attached and confirmed in the same way. The pending marker stays until the whole handoff has been attached.
6. **Ready is not attached.** A detached campaign cannot attach anything. Its gate verifies the ZIP and records it as
   **ready** (`terminal.json`, `handoff-pending.json`, a `handoff-ready` event, a notification). The pending marker
   stays until the agent has attached the file and recorded it: `campaign.py handoff mark-delivered <id> --sha256
   <hash> --note "…"` (refused for any other hash). Only then does `handoff status` say **attached in the conversation**.
   A partial or blocked handoff built outside a gate is registered with `campaign.py handoff register <id> --path …
   --kind partial|blocked`. A gate that refuses (§15.7 B6) records no ready handoff: the owner gets a partial or
   blocked one instead.
7. **Where ZIPs live.** A task's ZIP is committed on its **task branch** (with its delivery record). Only reusable code
   and documentation are integrated into `main`; a task ZIP is never merged into `main`. ZIPs that are already on
   `main` (OPS01's) are never removed.
8. **Reporting.** The final message names the ZIP, its size and SHA-256, and says that it is attached (or, under 5, why
   it is not and what was attached instead); the task's checkpoint records the same.

## 17. Change log and migration

| Version | Date | Change |
|---|---|---|
| 1.0.0 | 2026-12-15 | First version (OPS01): scope and opt-out, rules, architecture, states, watchdog thresholds, failure classes and retries, admission, hard caps, advisory forecasts, notifications, restart limits, agent duties, quick start. |
| 2.0.0 | 2026-12-16 | OPS01A: budget ledger integrity, incidents and strict values (F1); verified checkpoint recovery (F2); no unsupervised worker: ownership-verified safe stop, critical state, first-heartbeat rule (F3); notification delivery after terminal states (F4); milestone progress contract (F5); runtime disk reserve (F6); handoff delivery policy (§16). Rules 14–15; §15–§17. |
| 2.1.0 | 2026-12-16 | OPS01B: persisted, bounded supervisor relaunches (B1); uncertain launches kept under control with launch evidence, never adopted by name (B2); ledger meaning checks, witness and `close` record (B3, B6); checkpoint high-water mark and record/reservation binding (B4); duplicate keys and invalid disk inputs refused (B5); terminal gate re-checks accounting and closes the ledger (B6); measured elapsed time (B7); §16 completed: distinct non-overwriting names, manifest verification on fresh extraction, attachment limits (B8). §15.7. |
| 2.1.1 | 2026-12-17 | SD05 F1–F3 (corrections, no new feature): watchdog liveness separated from each campaign's last successful check; a persistent check failure escalates to the critical state at `launchQueryFailSeconds` and every admission path honours it (F1); failed or unusable unit listings are unknown, `reloading` is running, both reconcile and gate wait or escalate (F2); ambiguous usage telemetry is detected before record selection and charged conservatively (F3). §5, §15.8. |
| 2.2.0 | 2026-12-17 | Storage Maintenance 02: the mandatory storage lifecycle (§18, rule 16): `storage` manifest block (pinned estimate with every peak category, roots, explicit rules, reasoned opt-outs), the generated `storage-maintenance` stage before the gate, other campaigns' reservations in the capacity check, the root admission lock, the gate's record check, final handoff only when complete under the policy, inventory on partial handoffs, the deferred pass, `campaign.py storage …`. |

**Migration from 1.0.0** (incompatible for some manifests; hence a major version):
- The manifest schema id stays `mt-campaign/1`; existing campaigns keep the tool snapshot they were started with.
- A `resume: "continue"` stage now needs `checkpoint.verify`, `progress.milestoneSeconds` and `timeouts.maxSeconds`;
  GPU and budgeted stages need the last two. `init` refuses a manifest without them.
- A stage `budget.reserve` may name only declared counters (`budget.caps` or `budget.counters`).
- A `restart` stage no longer receives `MT_RESUME=1` on a retry: its checkpoint is quarantined.
- Job adapters must treat exit 4 (ledger integrity) and 5 (conflict) of `campaign.py budget` as fatal, and exit 77 of
  `helper disk-admit` as a safe-point stop.
- After the merge, reinstall the watchdog (`install-watchdog`) so it runs the 2.0.0 snapshot; rollback is the same
  command run from the 1.0.0 snapshot (OPS01A `ROLLBACK.md`).

**Migration from 2.0.0** (compatible for valid manifests; hence a minor version):
- Existing campaigns keep their tool snapshot. Their ledgers have no witness and stay usable as legacy ledgers (§15.7
  B3); only campaigns created by 2.1.0 `init` require one. Whenever 2.1.0 code reads a 2.0.0 ledger (`campaign.py
  budget`, `status`), it checks meaning on replay: a ledger with contradictory records fails closed (exit 4) instead of
  being used.
- A checkpoint verifier of a continue stage must print its verified count as a JSON line with `"done"` (the fixture's
  `--verify-checkpoint` does); job adapters write a job's record before its settlement and bind it
  to the job's reservation (§15.7 B4). The SD05 and A05 adapters must be written to this contract.
- Adapters treat any nonzero `helper disk-admit` exit as a stop (77 refused, 2 invalid input); manifests with an
  invalid or out-of-range disk value are refused by `init`/`preflight`.
- `handoff register` and the gate check the ZIP's name against its kind and verify its manifest on extraction: a
  handoff ZIP needs `SHA256SUMS` and/or `MANIFEST.tsv` beside its files.
- New optional monitor keys: `launchGraceSeconds` (60) and `launchQueryFailSeconds` (600).
- After the merge, reinstall the watchdog (`install-watchdog`) from the 2.1.0 snapshot; rollback is the same command run
  from the 2.0.0 snapshot (OPS01B `ROLLBACK.md`).

**Migration from 2.1.0** (compatible; hence a patch version):
- Manifests, ledgers and identities are unchanged; existing campaigns keep their tool snapshot.
- New status fields `supervision` and `enumeration`; `watchdog.json` gains `campaigns`. Older readers ignore them.
- A worker's reservation is refused (exit 3 at the CLI, `BudgetRefused` in-process) while its campaign is critical;
  adapters already stop on it.
- After the merge, reinstall the watchdog (`install-watchdog`) from the 2.1.1 snapshot; rollback is the same command run
  from the 2.1.0 snapshot `e566dae3817bd59c` (`docs/engineering/campaign-operations-sd05-f1f3/ROLLBACK.md`).

**Migration from 2.1.1** (compatible for existing campaigns; new manifests need one block; hence a minor version):
- `init` refuses a manifest without `storage` (§18.1). Existing campaigns keep their manifest and tool snapshot; their
  `preflight` shows `WARN storage policy … legacy manifest` and their gate needs no storage record. Completed and sealed
  studies are not retrofitted.
- The tool snapshot now carries `storage_maintenance.py`; a snapshot without it keeps its own digest and verifies.
- The installed watchdog need not change: a 2.2.0 campaign's supervisor runs from that campaign's snapshot. Reinstalling
  the watchdog from a 2.2.0 snapshot is optional (`install-watchdog`, an owner decision); rollback is the same command
  run from the 2.1.1 snapshot.

## 18. Storage lifecycle (2.2.0)

The rules are [STORAGE_POLICY.md](STORAGE_POLICY.md) §10; this section is how the campaign tool enforces them.
Manifest fields: [tools/campaign/README.md](../../tools/campaign/README.md) §Storage.

### 18.1 Before launch

- `init` refuses a manifest without a `storage` block, with an invalid one, or with an estimate that the storage
  preflight refuses (§7: reserve and warning thresholds unchanged). The estimate file is pinned by sha256 and must name
  every category of the peak (`outputs`, `temporary`, `verification`, `archive-restore`, `evidence`, `handoff`); its
  peak must cover every stage's `diskPeakGiB`; the peaks declared by other active campaigns under the same root are
  subtracted first. The identity records `storagePolicy: "2.2.0"`.
- Rules: roots under `research/`, `.cache/` or `evaluations/` (two components deep), classes `compress` | `duplicate` |
  `keep` with a `why`, duplicate counterparts inside the roots, optional `deferred` and `notBefore`. Nothing else
  is ever acted on.
- A `{"kind": "storage-maintenance"}` stage, exactly one, immediately before the gate, with `resources.diskPeakGiB`. The
  tool generates its command, exit classes (2 protocol stop, 3 integrity, 4 resource, 5 transient) and `resume:
  "restart"`; a manifest may not supply them.
- Opt-outs (`non-research`, `test-fixture`, `no-outputs`, a reason of at least 20 characters) carry no stage and no
  rules.
- **Monitoring throughout** is the existing admission before every attempt and the runtime reserve check (§7, §15.6).

### 18.2 The stage, the gate and the handoff

- The stage runs only when every earlier command stage is complete, holds the root's admission lock
  (`<root>/storage-maintenance.lock`; `start` and `resume` of any campaign under the root refuse with exit 5
  meanwhile), and writes `storage/` in the campaign directory: inventories, the immutable plan, the transaction log,
  verification, the second dry run, the report and `record.json` (STORAGE_POLICY §10.3).
- The gate refuses a clean completion without a `clean` record bound to the campaign and manifest hash whose plan and
  log are unchanged; the terminal summary carries the storage outcome (`status` line `storage`, `--json` key
  `storage`, `terminal.storage`).
- `handoff register --kind final` requires a COMPLETE campaign; `--kind partial` or `blocked` runs `storage inventory`
  first and records it in `handoff-pending.json`. A failed maintenance never blocks a verified partial handoff.
- `campaign.py storage status | inventory | verify | restore | deferred-pass <id>`: STORAGE_POLICY §10.5 lists them
  with resume and rollback.

### 18.3 Tests

`tools/campaign/tests/test_sm02.py` (21 tests; `MT_CAMPAIGN_E2E=1` includes two real supervised runs with a
transient watchdog on an isolated root: a clean completion with status and restore; a science failure with inventory
and partial handoff, then a corrupted archive failing the maintenance closed, then a resume that reruns only the
maintenance stage). The example campaign (`examples/run_example.py`) carries a storage block and stage.

