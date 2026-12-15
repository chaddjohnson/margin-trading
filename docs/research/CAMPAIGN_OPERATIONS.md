# Campaign operations policy — supervised long-running work on Apollo

**Version 1.0.0, effective 2026-12-15** (adopted by OPS01: `docs/engineering/campaign-operations-ops01/`, the owner's
brief in its `brief/OPS01_BRIEF.md`). This is the repository's **only authoritative** policy for running long work. It
binds **every agent** (Claude Code, Codex or any other) and human operators alike. The tool is
[`tools/campaign/`](../../tools/campaign/README.md) (its README is the technical reference: manifest fields, the
progress protocol, the stage adapters). Changes to this policy need the owner's agreement and a change-log entry (§15).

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
5. **Recover only from a verified checkpoint** (§6):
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
   - A unit being active proves nothing about progress.
   - A healthy worker is never killed because its log is quiet; only the stage's stall rule (§4) may stop it.
10. **The supervisor performs only preapproved actions.** It never edits code or a protocol.
    - A code-134/137 or OOM event is evidence to diagnose, not permission to raise memory indefinitely; only the
      stage's declared `memoryRetry` steps may be used.
    - Agent-authored repairs follow normal versioned changes, tests and scope controls.
11. **No secrets or licensed price data in logs, events or notifications** (§10).
12. **Monitoring runs only while Apollo is powered on.** A heartbeat on Apollo is no off-host alert during a total
    host or network outage (§11).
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
| `supervisorRestartLimit` / `…WindowSeconds` | 5 per 3,600 s | beyond it the campaign fails ("supervisor keeps dying"); the worker is left running and the owner is notified |

**Detection.** A dead supervisor is detected and restarted within one watchdog interval.
- Measured at production intervals: 49.6 s from the kill to the restart (acceptance `p1`, OPS01 run 2026-12-15T17:22Z; the check allows one 60 s interval + 1 s).
- The restarted supervisor reconciles from disk and adopts or finalizes the attempt.
- Neither path depends on any Claude session, terminal or login.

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
- `restart` reruns the stage after its unsealed partial outputs are moved to `quarantine/`;
- `continue` reruns it with `MT_RESUME=1` and its own checkpoint directory (`MT_CHECKPOINT_DIR`, optional
  `resumeCommand`). This is the mode for stages with an accepted job-level resume, such as `openJob` jobs.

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
    `tools/storage/storage_preflight.py`; there is no second policy.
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
- the campaign reached its gate (`state: complete`);
- every declared deliverable verifies;
- the delivery evidence exists (for a push, the `git-push` helper's ls-remote record);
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
python3 tools/campaign/campaign.py budget show <id>
python3 tools/campaign/campaign.py notify-test            # local log; configured sinks if any
```

Unit view: `systemctl --user list-units 'mtc*'` and `journalctl --user -u <unit>`. The example campaign
(`tools/campaign/examples/run_example.py`) runs a complete small campaign with the same API.

## 14. Relation to other documents

- `CLAUDE.md` and `AGENTS.md`: agents must read and follow this policy before launching relevant work.
- [Context recovery](../claude/context-recovery.md): checkpoints still record task state. A campaign's checkpoint also
  names its ID, root, manifest hash and the next owner decision.
- [Storage policy](STORAGE_POLICY.md): its thresholds are enforced by campaign admission.
- [GPU operations](../gpu/README.md): official jobs inside stages.
- [Study protocol template](STUDY_PROTOCOL_TEMPLATE.md) §13: a study declares its campaign manifest and per-stage
  resources.

## 15. Change log

| Version | Date | Change |
|---|---|---|
| 1.0.0 | 2026-12-15 | First version (OPS01): scope and opt-out, rules, architecture, states, watchdog thresholds, failure classes and retries, admission, hard caps, advisory forecasts, notifications, restart limits, agent duties, quick start. |
