# mt-campaign — the campaign supervisor (technical reference)

**Policy (authoritative): [docs/research/CAMPAIGN_OPERATIONS.md](../../docs/research/CAMPAIGN_OPERATIONS.md).** This
file is the reference for writing manifests and stage adapters. It covers the files, the manifest fields, the variables
a stage receives, the progress protocol, exit codes, the helpers and the tests. Built by OPS01 (2026-12-15).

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
| `campaignops/attempt.py` | the attempt wrapper: runs the stage command, forwards signals, writes `exit.json` (exit code or signal, cgroup memory peak, CPU, OOM kills) |
| `campaignops/classify.py` | failure classes and the retry decision |
| `campaignops/budget.py` | hard caps: reserve / settle / charge / reconcile with atomic admission |
| `campaignops/forecast.py` | the reusable runtime estimator (advisory; SD04 regression) |
| `campaignops/notify.py` | outbox, stable IDs, dedupe, rate limits, the local log and the optional ntfy sink |
| `campaignops/resources.py` | host memory, cgroup samples, read-only `nvidia-smi` telemetry, disk thresholds (from `tools/storage/storage_preflight.py`) |
| `campaignops/systemd.py` | thin `systemctl --user` / `systemd-run --user` wrappers |
| `campaignops/store.py`, `util.py`, `release.py` | the campaign directory, atomic JSON, locks; the content-addressed tool snapshot |
| `fixtures/worker.py`, `fixtures/downstream.mjs` | synthetic deterministic workers for tests and acceptance (no market data, no strategy code) |
| `fixtures/sd04-forecast-regression.json` | SD04's recorded timing numbers (timing only), with provenance |
| `examples/example-campaign.template.json`, `examples/run_example.py` | a small end-to-end campaign using the same API |
| `tests/test_campaignops.py` | unit tests (26) |
| `acceptance/run_acceptance.py` | the OPS01 acceptance matrix on real systemd units (17 scenarios) |

## The campaign directory

`<root>/<campaign>/` (root default `~/.local/state/margin-trading/campaigns`; `MT_CAMPAIGN_ROOT` or `--root`):

```
manifest.json  identity.json              # immutable (0444): normalized manifest; its sha256, tool digest, Git, host, boot
status.json  heartbeat.json               # atomic snapshots (status written only under state.lock)
events.jsonl  budget.jsonl  forecast.jsonl  notifications.jsonl  outbox/
supervisor.log.txt
stages/<stage>/complete.json              # completion marker with output hashes (0444)
stages/<stage>/checkpoint/                # the stage's own checkpoint directory (kept across attempts)
stages/<stage>/a<n>/{output.txt, progress.jsonl, started.json, exit.json, attempt.json, diagnostics.txt}
quarantine/                               # unsealed partial outputs moved aside (never deleted)
terminal.json                             # the gate record (0444) once complete
```

The root also holds:
- `.tools/<digest16>/`, the read-only tool snapshots;
- `watchdog.json` and `watchdog.log.txt`, one JSON line per pass;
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
| `monitor.*` | poll 5, heartbeat 15, sample 30, stale 300, restart 600, watchdog 60, restart limit 5 per 3,600 s | policy §5; heartbeat ≤ 60 is enforced |
| `resources.hostMemoryReserve` | `4G` | kept free on the host beyond a stage's `MemoryHigh` |
| `resources.diskReserveGiB` / `diskWarnGiB` | 100 / 120 | the storage policy; `diskPath` defaults to `workdir` |
| `resources.gpuHeadroomMiB` | 3072 | VRAM kept free beyond a GPU stage's `vramMiB` |
| `resources.admissionWaitSeconds` / `admissionRecheckSeconds` | 3600 / 60 | waiting for a busy resource, then blocked |
| `retry` | max 3, backoff [60, 120, 300], classes transient, worker-lost, stall, heap-oom, cgroup-oom; escalateIdenticalNoProgress 2 | policy §6; `timeout` may be added; nothing else can be |
| `budget.caps` | `{}` | counter → hard cap (e.g. `{"evaluations": 50000000, "gpuJobSeconds": 144000}`) |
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
| `resume` | `restart` | `restart`: quarantine unsealed outputs and rerun. `continue`: rerun with `MT_RESUME=1` and the stage's checkpoint (optional `resumeCommand`) |
| `resources` | memoryHigh 6G, memoryMax 8G | plus `heapMiB` (exported as `MT_HEAP_MIB`), `diskPeakGiB`, `gpu: {"vramMiB": n}`, `cpuQuota` (e.g. `"800%"`) |
| `memoryRetry` | `[]` | preapproved steps `{"heapMiB", "memoryHigh", "memoryMax"}`, each inside the slice ceiling; used one at a time after `heap-oom`/`cgroup-oom`, only with host headroom |
| `timeouts.stallSeconds` | 1800 | no progress, log growth or CPU for this long → stall |
| `timeouts.maxSeconds` | null | hard duration (`RuntimeMaxSec`) |
| `progress` | cpuIsProgress, logIsProgress true; stallCpuSeconds 5 | which signals count as progress (CPU must advance by ≥ 5 s in the window) |
| `retry` | campaign policy | per-stage override (merged) |
| `exitCodes` | `{"0": "success", "75": "transient"}` | code → `success`, `transient`, `worker-lost`, `protocol-stop`, `integrity`, `data-boundary`, `resource`, `budget`; anything undeclared is `unknown` (failed) |
| `inputs` | `[]` | `{"path", "sha256"}` pins, verified at preflight and before launch (`integrity`) |
| `preconditions` | `[]` | `{"command": argv, "class": "integrity" \| "data-boundary" \| "resource" \| "protocol-stop"}`; a non-zero exit fails closed with that class, before launch |
| `outputs` | `[]` | `{"path", "seal": "record" \| "sidecar"}`. `record`: hashed into the completion marker. `sidecar`: the stage writes `<path>.sha256` (`helper seal`), which allows recovery without a rerun |
| `verify` | null | `{"command": argv}` run after a successful exit; non-zero → `integrity` |
| `budget.reserve` | null | counters reserved before each attempt (all capped counters must be named), settled from the attempt's report or charged in full |
| `env` | `{}` | stage environment |

**Gate stage:** `{"id": "gate", "kind": "gate", "gate": "Gate SD05", "description": "…", "deliverables": [{"path": …}]}`.
The supervisor:
- hashes the deliverables;
- re-verifies every completed stage's outputs (a change is `integrity`);
- writes `terminal.json` (0444) and notifies `delivery-complete`;
- exits.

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

`python3 "$MT_TOOL" helper progress --done 12 --total 720 --unit jobs` appends a line. Any program may append JSON lines
directly; append whole lines, because a partial last line is ignored until it is complete.

### Safe-point stop

When the forecast says completion is impossible within a hard cap, the supervisor writes `$MT_STOP_FILE`. A stage that
checks it between jobs should exit with a declared `protocol-stop` code; the fixture uses 76. An unaware stage keeps
running until it ends, and its hard caps still bound it.

### Helpers

- `helper seal FILE…`: writes `<file>.sha256` sidecars (0444) and makes the files read-only.
- `helper git-push --repo R --branch B [--remote origin] [--evidence OUT.json]`:
  - plain push (never force), with retries at 0/15/45/120 s;
  - verifies by `git ls-remote` that the remote ref equals the local commit;
  - exit 0 when verified, 75 when the network failure persists (transient), 65 when the push is rejected
    (protection, non-fast-forward: an owner decision, never retried).
- `budget reserve <id> --job J --amount k=v…` / `budget settle <id> --reservation R --amount k=v…`: per-job hard-cap
  admission from inside a stage. Refused → exit 3.

## Stage adapters (writing a manifest for a study)

- **Official GPU jobs:** keep `openOfficialGpuSession`/`openJob` and the study's runner exactly as they are. The stage
  command is the runner:
  - `resume: "continue"`; the runner's own job ledger provides the resume;
  - `resources.gpu.vramMiB`;
  - `budget.reserve` or per-job `budget reserve`;
  - `exitCodes` for the runner's own stop codes;
  - a progress line per job.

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
   "resources": {"memoryHigh": "20G", "memoryMax": "24G", "gpu": {"vramMiB": 12000}},
   "timeouts": {"stallSeconds": 3600}, "exitCodes": {"3": "protocol-stop", "4": "integrity", "7": "resource"}},
  {"id": "chains", "command": ["/abs/path/to/node", "--no-maglev", "--max-old-space-size=${MT_HEAP_MIB}", "…"],
   "resources": {"memoryHigh": "14G", "memoryMax": "18G", "heapMiB": 12288},
   "memoryRetry": [{"heapMiB": 24576, "memoryHigh": "28G", "memoryMax": "32G"}],
   "outputs": [{"path": "research/<study>/results/chains.json", "seal": "sidecar"}]},
  {"id": "reports", "command": ["/abs/path/to/node", "--no-maglev", "…report script…"],
   "verify": {"command": ["/abs/path/to/node", "--no-maglev", "…verify script…"]}},
  {"id": "commit", "command": ["/usr/bin/bash", "-c", "git add research/<study> && git commit -m '…'"]},
  {"id": "push", "command": ["/usr/bin/python3", "-I", "-B", "${MT_TOOL}", "helper", "git-push", "--repo", ".",
                             "--branch", "research/<study-branch>", "--evidence", "research/<study>/evidence/push.json"]},
  {"id": "gate", "kind": "gate", "gate": "Gate A05A", "deliverables": [{"path": "research/<study>/REPORT.md"}]}]}
```

`argv[0]` must be an absolute path (a placeholder such as `${MT_PYTHON}` is refused there); `${MT_TOOL}` points the
push stage at the campaign's own tool snapshot. Every Node command keeps `--no-maglev` (`CLAUDE.md`). The runnable,
tested example is `examples/example-campaign.template.json`.

## Tests

```bash
python3 -I -B -m unittest discover -s tools/campaign/tests                    # 26 unit tests, ~2 s
python3 -I -B tools/campaign/examples/run_example.py                          # a complete small campaign (~1 min)
python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR      # 17 scenarios on real units (~4 min)
```

The acceptance runner:
- uses its own unit prefix (`mtcacc`), slices and temporary roots under `~/.cache/mt-campaign-acceptance/<run>/`;
- uses only the synthetic fixtures;
- stops its units and removes its temporary data at the end (unless `--keep`).

It reads no market data and evaluates no strategy. Its only GPU contact is read-only `nvidia-smi` telemetry.
