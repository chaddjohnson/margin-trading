# mt-campaign — the campaign supervisor (technical reference)

**Policy (authoritative): [docs/research/CAMPAIGN_OPERATIONS.md](../../docs/research/CAMPAIGN_OPERATIONS.md) 2.2.0.**
This file is the reference for writing manifests and stage adapters. It covers the files, the manifest fields, the
variables a stage receives, the progress protocol, exit codes, the helpers and the tests. Built by OPS01 (2026-12-15);
hardened by OPS01A (2026-12-16: ledger integrity, verified checkpoints, safe stops, delivery after the end, milestones,
runtime disk reserve, and the handoff commands of CAMPAIGN_OPERATIONS.md §16); closed by OPS01B (2026-12-16: bounded,
persisted relaunches; uncertain launches resolved from launch evidence; ledger meaning, witness and close; checkpoint
high-water mark; unambiguous inputs; the terminal gate's accounting check; measured time; ZIP manifest verification —
policy §15.7). Storage Maintenance 02 (2026-12-17, policy 2.2.0 §18) added the mandatory storage lifecycle (§Storage).
MSD1 A05A preparation (2026-12-18) added the opt-in D1 host-resource guard with persisted holds (§Host guard).

Requirements: Python 3 (standard library only), a systemd user manager and `systemd-run --user` (systemd ≥ 250 has
been used; Apollo runs 259), cgroup v2 memory delegation, and linger for unattended operation.

- **Running it.** `python3 -I -B tools/campaign/campaign.py …`. `-I` keeps the environment's Python paths out, and the
  CLI adds its own directory itself.
- **Nothing to build.** No npm script and nothing under `src/`, so the GPU acceptance manifest and the enforcement
  group are unaffected.

## Files

| Path | Role |
|---|---|
| `campaign.py` | the CLI: operator commands, internal unit entry points (`supervise`, `run-attempt`, `watchdog`), stage helpers |
| `campaignops/manifest.py` | schema `mt-campaign/1`: validation, defaults, the identity hash |
| `campaignops/supervisor.py` | the per-campaign supervisor: reconcile, admission, launch, monitor, classify, retry, complete, gate |
| `campaignops/watchdog.py` | the independent watchdog pass and the installed timer |
| `campaignops/attempt.py` | the attempt wrapper: writes the launch evidence `started.json` (launch id, `$INVOCATION_ID`, boot, identity) before the stage command, runs it, forwards signals, writes `exit.json` (exit code or signal, cgroup memory peak, CPU, OOM kills); `read_usage` (2.1.0) |
| `campaignops/classify.py` | failure classes and the retry decision |
| `campaignops/budget.py` | hard caps: strict replay and values, reserve / settle / charge / reconcile with atomic admission, telemetry states, incidents and acknowledgements (2.0.0); meaning checks on replay, the witness `budget.witness.json`, `gate_close` and the `close` record (2.1.0) |
| `campaignops/progress.py` | the milestone contract: monotonic milestones, deadlines, one bounded quiet phase per milestone (2.0.0) |
| `campaignops/safestop.py` | ownership verification (unit, InvocationID, boot ID), the bounded safe stop of an unsupervised worker, the critical state (2.0.0); identity recovery only from launch evidence, usage-aware finalization (2.1.0) |
| `campaignops/faults.py` | test-only fault points (`MT_CAMPAIGN_TEST_FAULTS`; inert without it): launch failures, a dying watchdog pass, refused or timed-out attempt starts, failed property reads (2.1.0 acceptance); a failed watchdog check and a failed unit listing in the supervisor or in the watchdog's check of an unknown-visibility critical state (2.1.1, SD05) |
| `campaignops/forecast.py` | the reusable runtime estimator (advisory; SD04 regression) |
| `campaignops/notify.py` | outbox, stable IDs, dedupe, rate limits, the local log, the optional ntfy sink, and the bounded root-wide delivery pass (`deliver_root`) |
| `campaignops/hostguard.py` | the opt-in D1 host guard (MSD1 A05A): pinned thresholds, host sampling (`/proc/meminfo`, `/proc/vmstat`, PSI, `/proc/diskstats`, cgroup `memory.events`), rolling-window verdicts, the persisted `hold.json`, the recovery evaluation (§Host guard) |
| `campaignops/resources.py` | host memory, cgroup samples, read-only `nvidia-smi` telemetry, disk thresholds (from `tools/storage/storage_preflight.py`) |
| `campaignops/systemd.py` | thin `systemctl --user` / `systemd-run --user` wrappers; `start` (no property read) and `SystemdTimeout` (outcome unknown) since 2.1.0 |
| `campaignops/storage.py` | the storage lifecycle (2.2.0): the `storage` block, the generated `storage-maintenance` stage and its placement, the estimate and capacity check (with other campaigns' reservations), the admission lock, the stage itself (`run_maintenance`), inventory, the deferred pass, the gate check, the status view |
| `../storage/storage_maintenance.py` | the maintenance engine (plans, verified compression and duplicate removal, transaction log, verify, restore, inventory, campaign plans from rules); copied into every tool snapshot that has it |
| `campaignops/store.py`, `util.py`, `release.py` | the campaign directory, atomic JSON, locks; the content-addressed tool snapshot |
| `fixtures/worker.py`, `fixtures/downstream.mjs` | synthetic deterministic workers for tests and acceptance (no market data, no strategy code); `worker.py` has a verifiable checkpoint format (`mt-fixture-checkpoint/2`, `--verify-checkpoint`) and injectable pathologies |
| `fixtures/job_adapter.py` | a synthetic capped-job adapter through the real budget CLI (reference for SD05/A05 adapters) |
| `fixtures/sd04-forecast-regression.json` | SD04's recorded timing numbers (timing only), with provenance |
| `examples/example-campaign.template.json`, `examples/run_example.py` | a small end-to-end campaign using the same API |
| `fixtures/storage_fixture.py` | synthetic research outputs for the storage tests (SQLite job archives, per-job and shared datasets with sidecars, JSONL; `--corrupt`, `--fail-unless`) |
| `examples/example-storage-estimate.json` | the example's storage estimate (every category, with bases) |
| `fixtures/make_handoff.py` | builds a handoff-shaped ZIP with `SHA256SUMS` and `MANIFEST.tsv` (`--corrupt`: a CRC-valid ZIP whose manifest does not match) |
| `tests/test_campaignops.py`, `tests/test_ops01a.py`, `tests/test_ops01b.py`, `tests/test_sd05_f1f3.py`, `tests/test_sd05_review.py`, `tests/test_sm02.py`, `tests/test_rf1.py`, `tests/test_hostguard.py` | unit tests (26 from OPS01, 35 from OPS01A, 54 from OPS01B, 31 from SD05 F1–F3, 23 from the review of SD05 F1–F3, 21 from SM02 — two of them real supervised runs, only with `MT_CAMPAIGN_E2E=1` —, 10 from RF1, 40 from the host guard, mocked telemetry only) |
| `acceptance/run_acceptance.py` | the acceptance matrix on real systemd units (OPS01's 16 scenarios + `p1`, OPS01A's s17–s24, OPS01B's s25–s28, SD05's s29–s30 with s30d from its review, RF1's s31, the host guard's s32) |
| `acceptance/hostguard_scenario.py` | s32: the host guard on real units with mocked telemetry (`--only s32`, or standalone with `--evidence DIR`) |

## The campaign directory

`<root>/<campaign>/` (root default `~/.local/state/margin-trading/campaigns`; `MT_CAMPAIGN_ROOT` or `--root`):

```
manifest.json  identity.json              # immutable (0444): normalized manifest; its sha256, tool digest, Git, host, boot
status.json  heartbeat.json               # atomic snapshots (status written only under state.lock)
events.jsonl  budget.jsonl  forecast.jsonl  notifications.jsonl  outbox/  outbox.lock
budget.witness.json                       # the ledger's independent witness (2.1.0 campaigns; size, sha256, records, last id)
handoff-pending.json  handoff-deliveries.jsonl  # the handoff ZIP: ready, then attached in the conversation (§16)
supervisor.log.txt
stages/<stage>/complete.json              # completion marker with output hashes (0444)
stages/<stage>/checkpoint/                # the stage's own checkpoint directory (kept across attempts)
stages/<stage>/checkpoint-verify.jsonl    # every checkpoint verification (phase, exit, output)
stages/<stage>/a<n>/{output.txt, progress.jsonl, started.json, exit.json, attempt.json, diagnostics.txt}
quarantine/                               # unsealed partial outputs moved aside (never deleted)
terminal.json                             # the gate record (0444) once complete
```

The root also holds:
- `.tools/<digest16>/`, the read-only tool snapshots;
- `watchdog.json` and `watchdog.log.txt`, one JSON line per pass; `watchdog.json` is the watchdog's own liveness and
  also carries, per campaign, the outcome of that pass's check (`campaigns`: last successful check, failure count and
  onset — policy 2.1.1, mirrored in each campaign's `status.supervision`);
- the root `notifications.jsonl`.

Attempt logs are named `output.txt` because the repository's `.gitignore` ignores `log.txt` and `*.log`. Evidence
copied into a study keeps its logs.

## Manifest (`mt-campaign/1`)

JSON object. Unknown top-level keys are kept but unused. Defaults are in `campaignops/manifest.py` (`DEFAULTS`,
`STAGE_DEFAULTS`).

| Field | Default | Meaning |
|---|---|---|
| `schema` | — | `"mt-campaign/1"` |
| `campaign` | — | durable ID `[a-z0-9][a-z0-9-]{1,47}`, e.g. `msd1-sd05` |
| `description` | — | free text |
| `workdir` | — | absolute path. Stage commands run here, relative output paths resolve here, and the disk check measures here |
| `units.prefix` | `mtc` | unit-name prefix (no hyphen) |
| `units.workSlice` / `controlSlice` | `mtcwork.slice` / `mtcctl.slice` | slices for attempts / supervisor |
| `units.sliceMemoryHigh` / `sliceMemoryMax` | `44G` / `48G` | the work slice ceiling (the repository's containment convention) |
| `units.supervisorMemoryMax` | `1G` | |
| `units.stopTimeoutSeconds` | 120 | `TimeoutStopSec` for attempts (graceful stop before SIGKILL) |
| `monitor.*` | poll 5, heartbeat 15, sample 30, stale 300, restart 600, watchdog 60, restart limit 5 per 3,600 s, `safeStopGraceSeconds` 300, `launchGraceSeconds` 60, `launchQueryFailSeconds` 600 | policy §5, §15.7, §15.8; heartbeat ≤ 60 is enforced; `launchQueryFailSeconds` also bounds failed watchdog checks and failed unit listings (2.1.1) |
| `resources.hostMemoryReserve` | `4G` | kept free on the host beyond a stage's `MemoryHigh` |
| `resources.diskReserveGiB` / `diskWarnGiB` | 100 / 120 | the storage policy; `diskPath` defaults to `workdir` |
| `resources.gpuHeadroomMiB` | 3072 | VRAM kept free beyond a GPU stage's `vramMiB` |
| `resources.admissionWaitSeconds` / `admissionRecheckSeconds` | 3600 / 60 | waiting for a busy resource, then blocked |
| `resources.hostGuard` | absent | opt-in: `{"thresholds": <path, absolute or relative to workdir>, "sha256": <its sha256>}` (§Host guard); absent → behaviour unchanged |
| `retry` | max 3, backoff [60, 120, 300], classes transient, worker-lost, stall, heap-oom, cgroup-oom; escalateIdenticalNoProgress 2 | policy §6; `timeout` may be added; nothing else can be |
| `budget.caps` | `{}` | counter → hard cap (e.g. `{"evaluations": 50000000, "gpuJobSeconds": 144000}`) |
| `budget.counters` | `{}` | uncapped counters, or the kind of a capped one: `"integer"` / `"real"` (default: real for names ending in `Seconds`/`Hours`, otherwise integer) |
| `budget.warnFraction` | 0.9 | |
| `forecast` | null | `{"model": <sealed sizing model>, "budgetKey": "gpuJobSeconds", "planBoundSeconds": …, "policy": {…}, "binding": false}` (see `forecast.py`) |
| `afterReboot` | `resume` | `resume` or `hold` (pause for the owner after a host restart) |
| `notifications.rateLimitSeconds` | 600 | |
| `env` | `{}` | extra environment for every stage (strings) |
| `git.requireBranch` | null | the branch the workdir must stay on (checked at preflight and before every stage) |
| `stages` | — | ordered; exactly one `gate`, last |

**Command stage** (`kind` `command`, the default):

| Field | Default | Meaning |
|---|---|---|
| `id` | — | `[a-z0-9][a-z0-9-]{0,31}` |
| `command` | — | argv list; `argv[0]` absolute. It is executed directly, **never through a shell**; use `["/usr/bin/bash", "-c", "…"]` explicitly if a shell is needed. `${MT_*}` placeholders are substituted |
| `resume` | `restart` | `restart`: quarantine unsealed outputs and the checkpoint, rerun with `MT_RESUME=0`. `continue`: rerun with `MT_RESUME=1` and the stage's checkpoint (optional `resumeCommand`), only after `checkpoint.verify` accepts it |
| `checkpoint.verify` | null | `{"command": argv, "timeoutSeconds": 300}`; required for `continue`. Run with `MT_VERIFY_PHASE=resume` before a continuation and `final` before the stage is accepted, with `MT_CHECKPOINT_EXPECT_DONE` (the campaign's high-water mark of checkpointed units); it must print a JSON line with its verified count `"done"` (2.1.0). Non-zero, or a count below the mark (or none while a mark exists) → `integrity` |
| `resources` | memoryHigh 6G, memoryMax 8G | plus `heapMiB` (exported as `MT_HEAP_MIB`), `diskPeakGiB`, `gpu: {"vramMiB": n}`, `cpuQuota` (e.g. `"800%"`) |
| `memoryRetry` | `[]` | preapproved steps `{"heapMiB", "memoryHigh", "memoryMax"}`, each inside the slice ceiling; used one at a time after `heap-oom`/`cgroup-oom`, only with host headroom |
| `timeouts.stallSeconds` | 1800 | no progress, log growth or CPU for this long → stall |
| `timeouts.maxSeconds` | null | hard duration (`RuntimeMaxSec`); required for `continue`, GPU and budgeted stages |
| `progress` | cpuIsProgress, logIsProgress true; stallCpuSeconds 5 | which signals count as progress for the stall rule (CPU must advance by ≥ 5 s in the window) |
| `progress.milestoneSeconds` / `startupSeconds` / `maxPhaseSeconds` | null / = milestone / = milestone | the milestone contract (policy §4, §15.5): a strictly increasing `done` before each deadline; required for `continue`, GPU and budgeted stages |
| `retry` | campaign policy | per-stage override (merged) |
| `exitCodes` | `{"0": "success", "75": "transient"}` | code → `success`, `transient`, `worker-lost`, `protocol-stop`, `integrity`, `data-boundary`, `resource`, `budget`; anything undeclared is `unknown` (failed) |
| `inputs` | `[]` | `{"path", "sha256"}` pins, verified at preflight and before launch (`integrity`) |
| `preconditions` | `[]` | `{"command": argv, "class": "integrity" \| "data-boundary" \| "resource" \| "protocol-stop"}`; a non-zero exit fails closed with that class, before launch |
| `outputs` | `[]` | `{"path", "seal": "record" \| "sidecar"}`. `record`: hashed into the completion marker. `sidecar`: the stage writes `<path>.sha256` (`helper seal`), which allows recovery without a rerun |
| `verify` | null | `{"command": argv}` run after a successful exit; non-zero → `integrity` |
| `budget.reserve` | null | counters reserved before each attempt (all capped counters must be named; only declared counters), settled from the attempt's `usage` report (`reported` / `partial` / `missing` / `malformed`) |
| `env` | `{}` | stage environment |

**Gate stage:** `{"id": "gate", "kind": "gate", "gate": "Gate SD05", "description": "…", "deliverables": [{"path": …}],
"handoff": {"path": "…/bundle/<task>-handoff.zip", "kind": "final"}}`. The supervisor:
- hashes the deliverables;
- re-verifies every completed stage's outputs (a change is `integrity`);
- refuses while a launch, attempt, safe stop or critical state is unresolved (2.1.0);
- verifies the handoff ZIP: its name fits its kind, every member passes CRC with a safe name, and a fresh extraction
  matches the archive's `SHA256SUMS`/`MANIFEST.tsv` (2.1.0); records its path, size, SHA-256 and kind in `terminal.json`;
- closes the budget ledger (`Budget.gate_close`): every attempt reservation present and closed, nothing open, no open
  incident, no cap exceeded (acknowledged or not); otherwise blocked or failed with no terminal record, no handoff state
  and no success notification (2.1.0);
- writes `terminal.json` (0444), the pending-delivery marker `handoff-pending.json` ("ready, not yet attached in the
  conversation") and notifies `delivery-complete`;
- exits.

The agent then attaches the ZIP in the conversation and records it: `campaign.py handoff mark-delivered <id> --sha256
<hash> --note "…"` (refused unless the hash equals the registered one and the file on disk). `handoff status <id>` says
"ready, not yet attached" or "attached in the conversation" (policy §16). A partial or blocked handoff is registered
with `handoff register <id> --path ZIP --kind partial|blocked` (names `…-partial-handoff[-N].zip`,
`…-blocked-handoff[-N].zip`; the ZIP is verified on extraction; a delivered path is never registered with other bytes).

Nothing after a gate exists or runs.

## What a stage receives

**Variables.** These are substituted in `command`/`resumeCommand` and exported:

| Variable | Value |
|---|---|
| `MT_CAMPAIGN_ID`, `MT_CAMPAIGN_DIR` | the campaign and its directory |
| `MT_STAGE`, `MT_STAGE_DIR` | the stage and its directory |
| `MT_ATTEMPT`, `MT_ATTEMPT_DIR` | the attempt number and its directory |
| `MT_CHECKPOINT_DIR` | the stage's checkpoint directory, kept across attempts |
| `MT_PROGRESS_FILE` | where progress lines go |
| `MT_HEAP_MIB` | the heap for this attempt (changes with a `memoryRetry` step) |
| `MT_RESUME` | `1` on a resumed attempt |
| `MT_TOOL`, `MT_PYTHON` | the snapshot's `campaign.py` and the Python to run it with |
| `MT_WORKDIR` | the workdir |
| `MT_STAGE_SHA256`, `MT_MANIFEST_SHA256` | the identity of the stage definition and of the campaign manifest (a checkpoint records and checks them) |
| `MT_VERIFY_PHASE` | `resume` or `final` (only in the checkpoint verifier) |
| `MT_CHECKPOINT_EXPECT_DONE` | the campaign's high-water mark of checkpointed units for a `continue` stage (0 otherwise); a verifier and a resuming worker refuse fewer (2.1.0) |
| `MT_LAUNCH_ID` | this attempt's launch id, written by the wrapper into `started.json` with `$INVOCATION_ID` (2.1.0) |

Also exported: `MT_CAMPAIGN_ROOT` and `MT_STOP_FILE` (the attempt's `STOP_REQUESTED` path).

**Environment.** `PATH` and `HOME` are taken from `init`; the manifest's `env` is added.

**Behaviour.** The command runs in its own unit. It receives SIGTERM on a stop and SIGKILL after
`stopTimeoutSeconds`.

### Progress protocol (`$MT_PROGRESS_FILE`, JSON lines)

| `kind` | Fields | Effect |
|---|---|---|
| `progress` | `done`, `total`, `unit`, optional `id` | shown by `status`; counts as progress |
| `checkpoint` | `checkpoint` (an ID), `done`, `total` | progress, and the last verified checkpoint shown by `status` |
| `job` | `sample` (forecast timing sample: `job`, `overheadKey`, `parts`, `wallSeconds`, `loadSeconds`, `firstInProcess`) | counts a job; feeds the forecast |
| `remaining` | `remaining` (`parts`, `jobs`, `processes`) | the remaining work for the forecast |
| `milestone` | `done` | a milestone without other meaning (progress and checkpoint records with `done` are milestones too) |
| `phase` | `name`, `expectSeconds` | one bounded quiet phase per milestone: the deadline moves to now + min(expectSeconds, maxPhaseSeconds) |
| `usage` | `amounts` | the attempt's actual use of its stage reservation (settled at the end; absent = missing telemetry) |

A milestone's `done` must increase strictly; a repeated or decreasing value is recorded (`progress-nonmonotonic`) and does
not move the deadline.

`python3 "$MT_TOOL" helper progress --done 12 --total 720 --unit jobs` appends a line. Any program may append JSON lines
directly; append whole lines, because a partial last line is ignored until it is complete.

### Safe-point stop

The supervisor writes `$MT_STOP_FILE` (JSON: `reason`, `why`) when the forecast says completion is impossible within a
hard cap, when free disk falls below the hard reserve during the stage (`disk-reserve`), when a budget incident opens
or the ledger turns corrupt (`budget-incident`, `ledger-integrity`); the watchdog writes it for an unsupervised worker
(`safe-stop`). A stage that checks it between jobs exits with a non-zero code (the fixture uses 76); the class follows
the reason (`resource`, `budget`, `integrity`, `stall`, `safe-stopped`). After `monitor.safeStopGraceSeconds` the
exact unit is stopped, then SIGKILLed after `units.stopTimeoutSeconds` + 15 s.

### Helpers

- `helper seal FILE…`: writes `<file>.sha256` sidecars (0444) and makes the files read-only.
- `helper git-push --repo R --branch B [--remote origin] [--evidence OUT.json]`:
  - plain push (never force), with retries at 0/15/45/120 s;
  - verifies by `git ls-remote` that the remote ref equals the local commit;
  - exit 0 when verified, 75 when the network failure persists (transient), 65 when the push is rejected
    (protection, non-fast-forward: an owner decision, never retried).
- `budget reserve <id> --job J --amount k=v…` / `budget settle <id> --reservation R [--amount k=v…]`: per-job hard-cap
  admission from inside a stage (`--stage`/`--attempt` default to `$MT_STAGE`/`$MT_ATTEMPT`). Exit codes: 0 ok, 2
  invalid amount (a reservation takes only finite, non-negative values; integers for integer counters), 3 refused (cap
  or open incident), 4 ledger integrity (fail closed), 5 conflicting settlement (incident recorded). A settlement
  without `--amount` records missing telemetry (charged in full); an unparsable value records malformed telemetry.
- `budget check <id>`: 0 ok, 3 open incident, 4 corrupt. `budget acknowledge <id> --incident I --note …`: the owner's
  acknowledgement after review (never changes a total).
- `helper disk-admit --peak-gib X`: before a job or batch, whether free disk minus X stays above the hard reserve
  (0 yes, 77 no: stop at this safe point; 2 invalid input — a negative, non-finite, boolean or unparsable peak, or an
  invalid stored reserve — never a refusal and never read as zero). Only 0 permits the next job (2.1.0).
- Duplicate inputs (2.1.0): `--amount` naming a counter twice is refused (exit 2, nothing recorded); duplicate JSON
  keys are refused in manifests and in `helper progress --json`; a usage record with a duplicated counter is malformed
  telemetry.
- `notify-deliver`: one bounded delivery pass over every campaign's outbox (the watchdog runs it after each pass).

## Stage adapters (writing a manifest for a study)

- **Official GPU jobs:** keep `openOfficialGpuSession`/`openJob` and the study's runner exactly as they are. The stage
  command is the runner:
  - `resume: "continue"`; the runner's own job ledger provides the resume, and `checkpoint.verify` names a command that
    verifies that ledger (identity, record hashes, completed jobs) without evaluating anything;
  - `resources.gpu.vramMiB`;
  - `budget.reserve` or per-job `budget reserve` (an integration test of the adapter through the real CLI first; the
    reference is `fixtures/job_adapter.py`);
  - `exitCodes` for the runner's own stop codes;
  - a checkpoint line with a strictly increasing `done` per job, `progress.milestoneSeconds` above the longest job and
    `timeouts.maxSeconds`;
  - per job: reserve → work → durable record bound to that job's reservation → settle → progress (2.1.0); the verifier
    checks both directions against the ledger and prints `{"done": N}` (`fixtures/worker.py --verify-checkpoint` is the
    reference);
  - `helper disk-admit` before a disk-heavy batch.

  The campaign tool never evaluates strategies.
- **Existing study controllers** (e.g. SD04's `campaign.sh` exit contract: 3 owner stop, 4 mismatch, 7 disk): map them
  as `{"3": "protocol-stop", "4": "integrity", "7": "resource"}`. Leave anything else undeclared, so it fails as
  `unknown` and is never retried.
- **CPU replay and chain construction:**
  - give the stage its own `heapMiB` and `memoryMax`, sized from a pilot (no blanket 12 GB heap);
  - one or two `memoryRetry` steps inside the slice;
  - `stallSeconds` long enough for the slowest legitimate quiet phase.

  Prefer bounded caches. On a fixture of 36 gzip'd JSON files with 40,000 records each, the cache-all analysis needed
  more than a 96 MiB heap and the LRU-4 version did not, with byte-identical results (OPS01 `REPORT.md`).
- **Data boundary:** a `preconditions` entry with `class: "data-boundary"` that checks the doors or dates the stage
  will read. The acceptance's s12 uses a date check.
- **Reports, verification, ZIPs:** ordinary command stages with `outputs` and `verify`.
- **Commit and push:**
  - one stage that commits only the task's paths;
  - then `helper git-push … --evidence …`;
  - the gate lists the evidence file as a deliverable.

### Example shape (SD05/A05-like, illustrative only; nothing here authorizes a study)

```json
{"schema": "mt-campaign/1", "campaign": "example-a05a", "workdir": "/abs/path/to/margin-trading",
 "units": {"prefix": "mtc"}, "git": {"requireBranch": "research/<study-branch>"},
 "budget": {"caps": {"evaluations": 50000000, "gpuJobSeconds": 144000}},
 "stages": [
  {"id": "preflight", "command": ["/abs/path/to/node", "--no-maglev", "…research preflight entry…", "--study",
                                 "research/<study>"],
   "exitCodes": {"1": "protocol-stop"}, "resources": {"memoryHigh": "2G", "memoryMax": "4G"}},
  {"id": "search", "command": ["/usr/bin/bash", "-c", "…the study's official runner…"], "resume": "continue",
   "checkpoint": {"verify": {"command": ["/abs/path/to/node", "--no-maglev", "…ledger verifier…"]}},
   "progress": {"milestoneSeconds": 7200}, "resources": {"memoryHigh": "20G", "memoryMax": "24G", "gpu": {"vramMiB": 12000}},
   "timeouts": {"stallSeconds": 3600, "maxSeconds": 144000},
   "exitCodes": {"3": "protocol-stop", "4": "integrity", "7": "resource"}},
  {"id": "chains", "command": ["/abs/path/to/node", "--no-maglev", "--max-old-space-size=${MT_HEAP_MIB}", "…"],
   "resources": {"memoryHigh": "14G", "memoryMax": "18G", "heapMiB": 12288},
   "memoryRetry": [{"heapMiB": 24576, "memoryHigh": "28G", "memoryMax": "32G"}],
   "outputs": [{"path": "research/<study>/results/chains.json", "seal": "sidecar"}]},
  {"id": "reports", "command": ["/abs/path/to/node", "--no-maglev", "…report script…"],
   "verify": {"command": ["/abs/path/to/node", "--no-maglev", "…verify script…"]}},
  {"id": "commit", "command": ["/usr/bin/bash", "-c", "git add research/<study> && git commit -m '…'"]},
  {"id": "push", "command": ["/usr/bin/python3", "-I", "-B", "${MT_TOOL}", "helper", "git-push", "--repo", ".",
                             "--branch", "research/<study-branch>", "--evidence", "research/<study>/evidence/push.json"]},
  {"id": "gate", "kind": "gate", "gate": "Gate A05A", "deliverables": [{"path": "research/<study>/REPORT.md"}],
   "handoff": {"path": "research/<study>/bundle/<study>-handoff.zip", "kind": "final"}}]}
```

`argv[0]` must be an absolute path (a placeholder such as `${MT_PYTHON}` is refused there); `${MT_TOOL}` points the
push stage at the campaign's own tool snapshot. Every Node command keeps `--no-maglev` (`CLAUDE.md`). The runnable,
tested example is `examples/example-campaign.template.json`.

## Storage

Policy 2.2.0 §18; the rules are [STORAGE_POLICY.md](../../docs/research/STORAGE_POLICY.md) §10 (with the commands for
dry run, apply, resume, verify, restore and rollback).

```json
"storage": {
  "estimate": "research/<study>/campaign/storage-estimate.json",       // storage_preflight.py format; every item has a
  "estimateSha256": "<sha256 of that file>",                           //   category: outputs | temporary | verification |
  "owner": "<study>",                                                  //   archive-restore | evidence | handoff
  "roots": ["research/<study>/cache"],                                 // under research/, .cache/ or evaluations/
  "rules": [                                                           // first match wins; unmatched = never touched
    {"glob": "research/<study>/cache/jobs/*/archive.sqlite", "class": "compress", "reader": "sqlite",
     "minBytes": 67108864, "readerCheck": "first", "why": "completed job archives (unique evidence)"},
    {"glob": "research/<study>/cache/jobs/*/dataset/*.gb2ds", "class": "duplicate",
     "retain": "research/<study>/cache/datasets/{name}", "why": "deterministic per-job exports of pinned doors"},
    {"glob": "research/<study>/cache/jobs/*/rows.jsonl", "class": "compress", "reader": "jsonl",
     "deferred": true, "why": "read by the review: compressed by the deferred pass after the gate"},
    {"glob": "research/<study>/cache/datasets/*", "class": "keep", "why": "the retained datasets"}
  ]
}
```
and, immediately before the gate:
```json
{"id": "storage", "kind": "storage-maintenance", "resources": {"memoryHigh": "1G", "memoryMax": "2G", "diskPeakGiB": 8},
 "timeouts": {"stallSeconds": 900, "maxSeconds": 21600}}
```

- `kind: storage-maintenance` expands to a command stage the tool owns (`storageMaintenance: true`, the command
  `campaign.py storage-maintain --campaign-dir $MT_CAMPAIGN_DIR` from the snapshot, `resume: "restart"`, exit classes
  2 protocol-stop / 3 integrity / 4 resource / 5 transient). `command`, `exitCodes`, `resume`, `checkpoint` and
  `budget` are refused in it; `diskPeakGiB` is required (`.zst` temporaries plus one restored copy for reader checks).
- `duplicate` → `retain` uses `{name}` (the file name) or `{dir}` (the file's directory); the counterpart must lie in
  the declared roots and be byte-identical (hashed in full; sidecars are not trusted).
- `deferred: true` → acted on only by `campaign.py storage deferred-pass <id> --note …` after the gate;
  `notBefore: "YYYY-MM-DD"` → deferred until that UTC date (the engine's `campaign-plan --now` simulates the clock).
- No outputs to maintain: `"storage": {"optOut": {"kind": "non-research" | "test-fixture" | "no-outputs", "reason":
  "<≥ 20 characters>"}}` and no stage (`non-research` still pins an estimate).
- Records in the campaign directory: `storage/{inventory-before,plan,txlog,verify,dry-run-2,report,inventory-after,
  record}.json[l]`, `storage/inventory-<time>.json` (inventory only), `storage/deferred/…` (the deferred pass).
- Commands: `campaign.py storage status|inventory|verify|restore|deferred-pass <id>` (`restore --action <id> [--to
  PATH]`, `deferred-pass --note`); `status <id>` prints a `storage` line; `--json` and `terminal.storage` carry it.

## Host guard (opt-in; MSD1 A05A preparation §4/§5)

A campaign that declares `resources.hostGuard` is watched by its own supervisor against a pinned thresholds file
(schema `msd1-a05a-host-thresholds/1`, e.g. `research/multi-security-d1-pool/assignment05a/preparation/host/
THRESHOLDS-v2.json`). No second watchdog: the existing supervisor, watchdog, locks and notifications carry it.

- **Pin.** `init` refuses a file whose sha256 differs from the manifest's and keeps a read-only verified copy
  (`hostguard/thresholds.json`); a later mismatch of that copy is an untrusted state (critical). Nothing in the file is
  overridable from the manifest.
- **Sampling.** At startup, before every admission, at attempt ends and stage transitions, and periodically every
  `min(monitor.resourceSampleSeconds, sampling.intervalSeconds)` (5 s with the frozen file): MemAvailable, swap-in/out
  and major-fault rates, CPU/memory/IO PSI avg10, whole-device disk await of `diskPath`, the attempt's cgroup
  `memory.events` (oom, oom_kill) and, while an attempt runs, its slice's `memory.current` against the lower of the
  slice's `memory.high` and `units.sliceMemoryHigh`. Raw samples go to
  `hostguard/samples.jsonl` (rotated at 4 MiB, 8 files kept).
- **Verdicts** (rolling window, gaps over the telemetry age bound break it):
  - `dispatch-stop` — the first reading below the runtime floor, or paging with degradation not yet sustained:
    admission waits (`admission-waiting`), the running attempt continues;
  - `hold` — below the floor for `holdBelowFloorSeconds` (15 s), paging AND degradation for 30 s, the work slice above
    `nearLimitFraction` of its MemoryHigh, or `campaign.py hold` (material interference, an owner/agent observation);
  - `critical` — missing or stale essential telemetry (meminfo, vmstat, PSI), an OOM event in the campaign's cgroup
    (also an attempt classified `cgroup-oom`: with the guard it is not retried), an untrusted thresholds copy or hold
    record.
  Paging alone or degradation alone is watched, never a hold.
- **Hold.** `hold.json` in the campaign directory (`mt-campaign-host-hold/1`) is written atomically under
  `hostguard/hold.lock` with
  the triggering samples, the first trigger time and the thresholds' sha256. The supervisor requests the safe stop
  (`STOP_REQUESTED`, reason `host-hold` / `host-critical`, escalation only after `safeStopGraceSeconds`), never kills
  first; the attempt ends as `resource-hold` (campaign **blocked**) or `resource-critical` (campaign **failed**); neither
  is retried. Without a running attempt the campaign is blocked or fails at once. A blocker notification is queued.
- **Latch.** The record is never cleared by time, a host restart, a retry, a new supervisor or progress: every
  supervisor start reads it and acts on it. `preflight`/`start` refuse while it is latched, or while a fresh reading is
  not `ok`.
- **Recovery.** Only `campaign.py resume <id> --note "<what was checked>"` clears it, after sampling the host itself for
  `recovery.stableSeconds` (120 s) at the sampling interval: every sample needs MemAvailable ≥ 12 GiB + the next
  stage's MemoryHigh (`plusStageHeadroom`), no paging, degradation or critical condition, and no gap. The first failing
  sample refuses at once (exit 2; the reason, the evidence and the note go to `refusals` in the record and the event
  `host-hold-resume-refused`); success records `cleared` (who, when, note, evidence) in the record's `history` and the
  event `host-hold-cleared`, then the normal resume runs. A resume without a latched hold still takes one fresh reading
  before detaching.
- **Visibility.** `status <id>` prints a `host guard` line (verdict, last sample, hold state, last refusal) and the
  hint; `--json` carries `hostGuard`; `status.json` mirrors the latest verdict (`hostGuard`).
- **Tests.** `MT_CAMPAIGN_TEST_HOST_FILE` names a JSON file of injected telemetry (`memAvailableBytes`,
  `pagingPerSecond`, `majorFaultsPerSecond`, `psi{cpuSomeAvg10, memorySomeAvg10, memoryFullAvg10, ioFullAvg10}`,
  optional `diskAwaitMs`, `oomEvents`, `sliceMemoryCurrentBytes`/`sliceMemoryHighBytes`); a missing value is missing
  telemetry, an unreadable file is lost telemetry. Such samples are marked `injected`; production units never carry
  the variable.
- **Not covered by the tool.** The throughput-degradation and imminent-OOM projections of the thresholds file, and a
  worker-side check at job/batch boundaries: a D1 runner keeps its own boundary checks (its exit 76 at
  `STOP_REQUESTED` is the safe point the hold uses).

## Tests

```bash
python3 -I -B -m unittest discover -s tools/campaign/tests                    # 240 tests (2 skipped), ~25 s
MT_CAMPAIGN_E2E=1 python3 -I -B -m unittest discover -s tools/campaign/tests  # + the 2 real supervised storage runs (~45 s)
python3 -I -B tools/campaign/examples/run_example.py                          # a complete small campaign (~1 min)
python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR      # 33 scenarios on real units
python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR --only s32   # the host guard alone (~4 min)
```

The acceptance runner:
- uses its own unit prefix (`mtcacc`), slices and temporary roots under `~/.cache/mt-campaign-acceptance/<run>/`;
- uses only the synthetic fixtures;
- stops its units and removes its temporary data at the end (unless `--keep`).

It reads no market data and evaluates no strategy. Its only GPU contact is read-only `nvidia-smi` telemetry.
