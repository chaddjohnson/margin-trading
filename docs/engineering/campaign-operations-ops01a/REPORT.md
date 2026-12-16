# OPS01A — report

Campaign reliability hardening (F1–F6) and the permanent handoff-delivery policy. The owner's brief of 2026-12-16
(`brief/OPS01A_BRIEF.md`, sha256 `6c657dc5…`, 115 lines) was read in full, including its final section, before any
change. The gap analysis and regression plan (`PLAN.md`) were written before the implementation. Verification
details are in `VERIFY.md`; the finding-to-test map is in `TRACEABILITY.md`.

## 1. Outcome

| Item | Status |
|---|---|
| F1 budget ledger integrity | **Reproduced and fixed** |
| F2 verified checkpoint recovery | **Reproduced and fixed** |
| F3 no unsupervised worker | **Reproduced and fixed** |
| F4 notification delivery after terminal states | **Reproduced and fixed** |
| F5 meaningful progress | **Reproduced and fixed** |
| F6 runtime disk reserve | **Reproduced and fixed** (within the stated sampling limit, §2.6) |
| H handoff delivery policy | **Implemented** (policy 2.0.0 §16, pointers, the gate marker and CLI) and **applied** to this assignment's own ZIP |
| Acceptance | 25/25 real-unit scenarios, 158/158 checks; 61/61 unit tests; example campaign complete; GPU policy 11/11; GPU fingerprint unchanged |
| `main` integration | Done: `12cc9711`, reusable files only (27) |
| Research-branch integration | Done: merge `d7dc04b2` and roadmap/recovery `d7cf580c`; seals verified |
| Production watchdog | Deployed: snapshot `efc24c8304ad1f1d`; previous snapshot kept for rollback (§10) |

No finding was disproven, and none remains open. The remaining limits are in §5.

## 2. Findings and fixes

### 2.1 F1: budget ledger integrity (high)

**Defect.** The baseline probe found 15 of 16 cases defective:
- A settlement charged whatever it was told: 120 after a reservation of 80 under a cap of 100. Committed then exceeded
  the cap, and no trace was left.
- Reservations accepted NaN, ±inf, booleans and fractional evaluation counts.
- Charges accepted negative, NaN and unknown counters.
- A malformed ledger line, an unknown record kind and a settlement of an unknown reservation were skipped silently.
- Conflicting duplicate settlements were accepted, and caps were not validated.

**Change** (`budget.py`, `manifest.py`, `supervisor.py`, `campaign.py budget`):
- **Counter schema.** Integer counters (`requestedEvaluations`) and real counters are declared.
- **Strict validation** of caps (at manifest time), reservations, settlements and charges.
- **Fail-closed replay** of every record under the ledger lock: a corrupt or truncated ledger raises `LedgerCorrupt`;
  an absent ledger is empty.
- **Conflicts.** A conflicting duplicate settlement raises `BudgetConflict` and opens an incident.
- **Truthful settlement.** Overruns, cap breaches, malformed telemetry and invalid charges are recorded as they
  happened, and each opens an **incident**. The settlement or charge record lists the incident ids it opened, and replay
  verifies them.
- **Telemetry.** Missing telemetry charges the full reservation. Malformed telemetry charges it in full and opens an
  incident. Invalid actual values never create headroom.
- **Incidents block work.** While an incident is open, every admission is refused and a running stage stops at a safe
  point, until the owner acknowledges it (`campaign.py budget acknowledge`).
- **CLI.** `campaign.py budget` exit codes are 0 ok, 2 invalid, 3 refused or incident, 4 ledger integrity, 5 conflict.

**Verification.**
- Unit tests: `BudgetSchemaTests`, `BudgetSettlementTests`, `LedgerIntegrityTests`, `BudgetCliTests`.
- s18, with a synthetic job adapter driving the real CLI through the real supervisor. It covers the exact boundary
  (integer and real), contention, a crash before settlement, valid, missing, partial and malformed telemetry, an
  overrun incident with owner acknowledgement, and a corrupted ledger failing closed.
- The probe on the final tool: 0 defective.
- **1.0.0 ledgers** still replay (`LedgerIntegrityTests.test_policy_1_ledger_format_replays`).

### 2.2 F2: verified checkpoint recovery (high)

**Defect.** The baseline reproducer:
- the continuation launched without verifying the checkpoint;
- the campaign reached its gate with an output built on a corrupted checkpoint;
- a `restart` stage received the earlier attempt's checkpoint and `MT_RESUME=1`.

**Change:**
- A `continue` stage must declare `checkpoint.verify`. The supervisor runs it at attempt boundaries only, with no live
  writer: before any continuation from a non-empty checkpoint (`MT_VERIFY_PHASE=resume`) and before accepting a
  successful stage (`final`). It passes the stage and manifest identity (`MT_STAGE_SHA256`, `MT_MANIFEST_SHA256`).
- A rejection fails closed (class `integrity`) before any launch or reservation.
- A missing checkpoint after reported progress fails closed. An empty one is a fresh start only if nothing was
  checkpointed.
- A `restart` stage quarantines its checkpoint (`quarantine/<stage>-a<n>-checkpoint-<ts>`) and starts clean; its charges
  are kept.
- The reference fixture checks identity, configuration, contiguity, duplicates, result hashes and counters
  (`fixtures/worker.py --verify-checkpoint`).

**Verification.** s17 shows:
- a valid resume with no recomputation, identical output and one settlement per job;
- seven corruptions (identity, hash, missing, duplicate, configuration, counters, wipe), each failing closed before
  any continuation, with no next stage and no accepted output.

### 2.3 F3: no unsupervised worker (high)

**Defect.**
- After the crash-loop escalation, the watchdog marked a campaign failed and then ignored it, because non-active
  campaigns were `idle`. A worker unit could therefore keep running unsupervised. OPS01's own s08 even asserted
  "worker keeps running", and the harness stopped it.
- A supervisor without a first heartbeat counted as healthy.

**Change** (`safestop.py` new; `watchdog.py`, `supervisor.py`, `campaign.py`):
- **Ownership** is verified by unit name, InvocationID and boot id, never by PID.
- **Safe stop.** A persisted, resumable phase machine: `STOP_REQUESTED` → grace → `systemctl stop` of that exact unit →
  SIGKILL of that unit → verified end. Open reservations are then charged, the attempt is finalized with its evidence,
  and a notification is sent.
- **Watchdog scope.** The watchdog checks every campaign, terminal ones included.
- **Heartbeats.** A heartbeat counts only if it comes from the current supervisor invocation. A missing first heartbeat
  is judged from the durable launch record (`heartbeat-missing-initial` once, then a restart at the restart threshold).
  At the restart limit, or in a crash loop, the campaign fails and its worker is safe-stopped.
- **Critical state.** When ownership cannot be verified, nothing is stopped or killed. The campaign enters an
  `unresolved` critical state that refuses `start` and `resume` and is escalated hourly until the unit is gone.

**Verification.**
- s19 (12 checks).
- s08 (14 checks): the crash-loop leftover worker is now safe-stopped by the product. This is the brief's stronger
  invariant, replacing OPS01's "keeps running".
- Unit tests: `OwnershipTests`, `ClassifyStopReasonTests`.

### 2.4 F4: notification delivery after terminal states (medium)

**Defect.** Delivery ran only inside the supervisor loop and inside watchdog checks of active campaigns. A notification
queued at the end was tried once and never again (OPS01 s15's log).

**Change:**
- **Enqueue only.** The supervisor and the watchdog checks only enqueue.
- **Delivery passes.** After every pass, and outside its lock, the watchdog runs one bounded delivery pass
  (`notify.deliver_root`) over every campaign's outbox, terminal ones included. A root lock and per-outbox locks
  serialize passes. Bounds: a per-request timeout, a pass deadline and a per-sink retry limit, after which a final
  failure is recorded.
- **At-least-once.** The try counter is persisted before each send, and receivers deduplicate by `X-Event-Id`.
- **Local-only mode** (no sink): entries are closed at once.
- **Ordering.** Terminal notifications are queued before the terminal state is published.
- **On demand:** `campaign.py notify-deliver`.

**Verification:**
- s20: the endpoint is down at the finish and comes up later; the completion and the critical failure are both
  delivered after the end. A permanently dead endpoint gets 3 tries, then a recorded final failure. No duplicates
  occur over repeated passes, and states stay unchanged.
- s21: with a 30 s-slow endpoint, heartbeat gaps stay at 2.1–2.3 s and the watchdog restart comes in 4.14 s.
- s24: local-only mode. s15 is unchanged.
- Unit tests: `DeliveryTests`.

### 2.5 F5: meaningful progress (medium)

**Defect.** Any progress line, any log growth or enough CPU reset the stall clock. Busy loops, log spam and repeated or
regressing progress counted as healthy indefinitely.

**Change** (`progress.py` new; `manifest.py`, `supervisor.py`):
- A stage contract `progress.milestoneSeconds`, `startupSeconds` and `maxPhaseSeconds`. It is required, with
  `timeouts.maxSeconds`, for `continue`, GPU and budgeted stages.
- Only a strictly increasing `done` on a job, checkpoint or milestone record resets the deadline. Repeated or decreasing
  values are recorded as non-monotonic.
- A declared quiet phase is honoured once per milestone, up to `maxPhaseSeconds`.
- CPU and log activity remain supplementary liveness for the quiet-stall rule only.

**Verification:**
- s22: spin, spam, repeat and regress are stopped at the 6 s deadline; a 15 s declared quiet phase and a healthy worker
  complete untouched.
- s04 (hang versus slow) is unchanged.
- Unit tests: `MilestoneTests`.
- The runner contract for SD05 and A05 is in policy §15.5.

### 2.6 F6: runtime disk reserve (medium)

**Defect.** `diskStop` was recorded during a stage, but the running stage kept launching jobs to its end.

**Change:**
- **Runtime breach.** Below the 100 GiB hard reserve, the supervisor records `disk-stop` and writes `STOP_REQUESTED`.
  The stage exits at its next safe point and the campaign is `blocked` (class `resource`). After the grace period the
  exact unit is stopped.
- **Job and batch admission.** `campaign.py helper disk-admit --peak-gib X` admits a job or batch (exit 77 = refused).
- **Stage admission** uses the declared `diskPeakGiB`.
- **Breaches between samples.** If an attempt ends unsuccessfully between two samples (for example after a worker-side
  admission refusal), the breach is still recorded.
- **Nothing is deleted.** The thresholds (100/120 GiB) are unchanged.
- **Testing.** A test-only metric (`MT_CAMPAIGN_TEST_DISK_FILE`) was used; the real filesystem was never filled.

**Verification.** s23: warning band; start refused; stage admission refused after the space shrank; a runtime breach
stopped at a safe point with the checkpoint kept and a verified resume; a worker that ignored the stop escalated.

**Limit:** this is a sampling-based guarantee (policy §15.6). Between two measurements a stage can write more than the
margin, so `diskPeakGiB` and per-batch admission must cover a batch's peak.

### 2.7 Handoff delivery (mandatory)

**Policy.** `docs/research/CAMPAIGN_OPERATIONS.md` §16 is the single authoritative rule:
- **Scope:** every assignment and every final, partial or blocked handoff.
- **Verification:** one verified ZIP with an identity record and a manifest (sha256 and size per member), verified on a
  fresh extraction.
- **Delivery:** the ZIP is attached **directly in the Claude conversation**, and the attached file's hash is verified.
  A path, commit, branch or link is not a substitute.
- **Detached campaigns:** "ready" is distinguished from "attached".
- **Location:** task ZIPs stay on task branches; OPS01's ZIP on `main` is kept.

**Pointers.** `CLAUDE.md` (a new mandatory section), `AGENTS.md`, `CONTRIBUTING.md`, the recovery guide §2.8, the study
template §13 and the tool README all point to §16. `HandoffPolicyTests` checks the section's required content and that
these pointers exist.

**Tooling.**
- The gate verifies a declared ZIP (path, sha256, size, kind) and writes `handoff-pending.json`, a `handoff-ready` event
  and a notification ("ready, not yet attached in the conversation").
- `campaign.py handoff status|register|mark-delivered` records the actual attachment. `mark-delivered` is refused for
  any other hash.
- Shown by s24.

**Applied** to this assignment: `bundle/campaign-operations-ops01a-handoff.zip` is attached to the final message, and its
hash and size are recorded in `bundle/DELIVERY.md`.

## 3. Policy 2.0.0 and compatibility

**Version.** `CAMPAIGN_OPERATIONS.md` is now **2.0.0**: §15 reliability guarantees, §16 handoff delivery, §17 change log
and migration. It is a major version because some manifests change meaning:
- `continue` stages need `checkpoint.verify`, a milestone contract and `timeouts.maxSeconds`;
- GPU and budgeted stages need the last two;
- `budget.reserve` may name only declared counters;
- `restart` stages no longer see the old checkpoint.

**Compatibility.**
- The schema id stays `mt-campaign/1`.
- Existing campaigns keep their pinned snapshot. None existed.
- The 1.0.0 snapshot accepts all 28 policy-2.0.0 manifests probed from the acceptance run, but does not enforce the new
  fields.
- The CLI help, the tool README and the recovery instructions were updated. The example template needed no change:
  it declares no `continue` stage, no GPU stage and no budget, and it validates and completes under 2.0.0 (VERIFY §4).

**Per-stage adapter acceptance before SD05 and A05A** (policy §15.1, §15.5, §17). Each runner needs its own integration
test before its campaign starts:
- a real checkpoint identity, and a `checkpoint.verify` command that checks identity, configuration, contiguity,
  duplicates and result hashes;
- real budget reservations and settlements through `campaign.py budget`, treating exits 3, 4 and 5 correctly;
- `helper disk-admit` before each batch, with a declared `diskPeakGiB`;
- milestone records with a strictly increasing `done`, and stage-appropriate `milestoneSeconds` and `maxSeconds`;
- complete downstream progression (analysis, verified artifacts, gate).

The synthetic `fixtures/job_adapter.py` (s18) and `fixtures/worker.py` (s17, s22, s23) are the references.

## 4. Deviations and amendments

- **Harness and fixture amendments A1–A5** (`evidence/frozen-expectations/AMENDMENTS.md`). Each one corrects a defect in
  a fixture or in the harness, found in a trial run:
  - A1: the quiet-phase declaration;
  - A2: the adapter's output directory;
  - A3: an HTTP handler shared by concurrent scenarios;
  - A4: the ordering of s23(c) against the preflight;
  - A5: s20 matching a title fragment the ASCII header cannot carry.

  No assertion was weakened, and the unit tests are byte-identical to the frozen copy. The original failing trial
  results are kept in `evidence/trials/`.
- **Scenario numbering.** `PLAN.md` was written before the harness was extended and numbers F4–F6 and the handoff
  scenario differently. `TRACEABILITY.md` gives the final mapping.
- **s08's crash-loop expectation** was replaced by the stronger invariant the brief requires (F3).
- **No campaign for the matrix.** The official matrix (3 min 33 s) and the other checks were short interactive work,
  watched to the end in this session (policy §1 opt-out). No production campaign was started. Per the brief, the new
  supervisor was tested only on isolated disposable units, and no long-running work depended on it.

## 5. Limitations

- **Unverified.** Real reboot recovery (the owner decided against a reboot test; s08 simulates it with a changed boot
  id) and phone or off-host notification delivery (deferred; loopback only).
- **Delivery is at-least-once.** A pass that dies mid-send can repeat a send, never beyond the per-sink bound.
  Receivers deduplicate by event id.
- **Disk protection is sampling-based** (§2.6). A root filesystem that fills completely can still stop state writes.
- **Detection latency.** At production intervals (60 s watchdog, 300 s stale and 600 s restart thresholds),
  detecting a hung supervisor takes minutes. A supervisor that exits is restarted at the next watchdog pass. p1 shows
  both: watchdog pass gaps of 60.0–60.5 s, and an unexpected supervisor exit restarted within 49.4 s.
- **Critical state needs the owner.** An unresolved critical state is cleared only when the foreign unit is gone; the
  owner then decides what to do.
- **Adapters.** Real research adapters (SD05, A05) are not yet written. Their acceptance is a precondition of their
  campaigns (§3).

## 6–9. Integration

`VERIFY.md` §8 (`main`) and §9 (research branch) hold the evidence. In summary:
- `main` = `12cc9711`, a fast-forward: reusable code, tests, policy, documentation and the compact provenance
  `README.md`. No evidence and no ZIP.
- `research/multi-security-d1-pool` = `d7cf580c`: the merge `d7dc04b2` plus the roadmap/recovery update. All seals
  and checksums verify.
- The task branch `engineering/campaign-operations-hardening` keeps the reports, evidence and ZIP.

## 10. Production watchdog deployment

**Deployed** on 2026-12-16 at 09:48:34Z with the existing `install-watchdog` mechanism, with no campaign present:
- Snapshot `efc24c8304ad1f1d` (2.0.0) replaced `2ea226df9112d422` (1.0.0, kept).
- The unit files changed only in the snapshot path.
- One enabled, active timer.
- Real passes every ~61 s ran the 2.0.0 code (`watchdog.json` `lastDelivery`).

Rollback is one command (`ROLLBACK.md` §1). Evidence: `VERIFY.md` §10, `evidence/deploy/`.

## 11. Scope statements

- No market data was read.
- Zero GPU evaluations of any kind.
- No external notification configuration: `~/.config/margin-trading/` does not exist.
- No reboot, shutdown, suspend, logout or user-manager restart.
- No unrelated workload was disrupted: only `mtcacc*` and `mtcex*` test units were created or stopped, and the
  production watchdog was replaced through its own install path with no campaign present.
- No change to the trading engine, optimizer, execution, data import, GPU evaluator or sealed evidence.
