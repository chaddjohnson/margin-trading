# OPS01 — report: persistent campaign supervision, recovery and operational standards

Engineering assignment on Apollo, 2026-12-15. Brief: `brief/OPS01_BRIEF.md` (sha256 `a8c87ebb…`). Branch
`engineering/campaign-operations` from `main` `256b8d3f`. Policy: `docs/research/CAMPAIGN_OPERATIONS.md` 1.0.0. Tool:
`tools/campaign/`. Verification: `VERIFY.md` and `evidence/`.

## 1. What problem this solves

Recoverable long-running research work went idle silently, or ended early in an "everything done" state, whenever:
- the session that launched or watched it disappeared;
- a recoverable failure needed a human; or
- the automated part of an assignment ended before the assignment did.

The owner found out by asking. OPS01 makes supervision a repository standard backed by a working tool:
- an agent launches a deterministic campaign covering the whole authorized assignment, and may disconnect;
- a systemd-supervised controller and an independent watchdog carry the campaign to its owner gate;
- they recover only what is safe to recover, and stop cleanly with a notification otherwise.

## 2. Incident analysis (repository evidence)

Facts are from the cited records. Estimates are marked.

| Incident | Facts | Root cause | What now happens instead |
|---|---|---|---|
| **SD03 idle gap** | The C23 chain ended 2026-12-10T20:17:48Z. The next stage started 2026-12-11T15:16Z, ≈ 19 h later (`research/multi-security-d1-pool/security-discovery03/AMENDMENTS.md`, AM2 D-b). The session-bound watcher died with its session. | Detection depended on a live Claude session or on the owner asking. | Stage transitions belong to the supervisor unit; the next stage starts within one poll (5 s) of the previous one's verified completion. A dead supervisor is restarted by the watchdog within one 60 s interval (measured 49.6 s at production intervals, `p1`). |
| **SD04 forecast stop** | The controller exited 3 at 2026-12-12T22:05:36Z after its first job. Recurring-overhead drift was (16.7 s wall − 4.624 s evaluation) / 6.89 s = 1.753, where the 12.076 s included the job's cold door parse of 4.955 s, which the model already charges once per process (10.19 s + 0.303 s). Projection 60.17 h > 53.0 h bound; 50.49 h with the parse excluded (`security-discovery04/AMENDMENTS.md` "AM4 as-run"; `results/plan/reprojections.jsonl` line 1; `results/ledger.jsonl`). The owner resolved it with S6-1 on 2026-12-13; the campaign later fit easily (23.223 GPU-job h). | One cold job set recurring drift. A one-time load was counted as recurring. The controller tests used a substitute estimator, so the defect was never exercised. | `campaignops/forecast.py` measures overhead drift on warm jobs only (≥ 3 samples) and charges one-time loads once per remaining process. The unit test and acceptance s13 reproduce 60.169447 h (legacy) and 50.493696 h (corrected) from SD04's recorded numbers. The supervisor's forecast is the same function, and a forecast is advice unless the best estimate already exceeds a hard cap. |
| **SD04 `chains` heap abort** | Started 11:39:27Z. Exit 134 at 11:51:25Z with a 12,288 MB heap (12.13 GB of fold JSON cached at ≈ 1.04 heap bytes per byte). Rerun 16:01:22Z → 16:16:51Z at 24,576 MB in `msd1.slice` (48G max). **4 h 09 m 56 s idle** between the stop commit (11:51:26Z) and the rerun (`security-discovery04/evidence/am4/campaign-status.jsonl` lines 241–245; `evidence/am4/chains/`). | One fixed heap for every stage. A safe larger heap existed (headroom ample) but applying it needed a human; there was no watcher. | Per-stage memory with preapproved `memoryRetry` steps. Exit 134 with the V8 message is classified `heap-oom`. The next step is applied automatically only if host headroom covers it, then escalates (s05: one step, then byte-identical success; without a step → failed for diagnosis). The backoff is 60 s, not hours. |
| **SD04 tail by hand** | `tools/multi-security-d1-pool/sd04/campaign.sh` header: "no watcher … the C24 export replays, analysis and reports follow by hand". The controller reported complete at 16:17:42Z; exports, analysis, reports and the ZIP were done by hand afterwards. | The supervised scope ended before the assignment did. | A manifest must cover the **whole** assignment through commit/push and end in exactly one owner gate; validation refuses anything else. A successful stage exit is not completion (s14 runs GPU-like work → replay → analysis → report → verification → commit → verified push → gate with no manual step). |
| **SD04 `stop_check.py` division by zero** | It failed once remaining overhead reached 0 (SD04 `RESEARCH_RECOVERY.md`). | No zero-remaining case. | Zero remaining work forecasts exactly the spend (unit test; s13). |

## 3. Design

### 3.1 Components

| Piece | Responsibility |
|---|---|
| Manifest (`mt-campaign/1`) | The whole authorized assignment as ordered stages. For each stage: command, resume semantics, resources and preapproved memory steps, stall and hard timeouts, retry policy, exit-code classes, pinned inputs, preconditions (data boundary), outputs with seals, verification, budget reservation. The last stage is the gate. Pinned at `init` (immutable copy, sha256). |
| Tool snapshot | The CLI and package copied read-only to `<root>/.tools/<digest16>`. Every unit of the campaign runs the snapshot, so a branch switch cannot change a running campaign. |
| Supervisor unit | The one owner (`flock`). It reconciles, admits, launches, monitors, classifies, retries, completes stages and writes the gate. It writes a heartbeat every 15 s. |
| Attempt units | One transient unit per stage attempt, with its own cgroup limits. The wrapper writes `started.json` / `exit.json` (exit or signal, cgroup peak, CPU, OOM kills) even when no supervisor runs. |
| Watchdog | An installed user timer every 60 s (`OnBootSec=60s`). It restarts a dead supervisor (bounded: 5 per hour). For a stale heartbeat it investigates at 300 s and restarts at 600 s. It writes its own heartbeat, which the supervisor checks in turn. |
| Ledger | `budget.jsonl`: reserve / settle / charge / reconcile under a lock. Unknown counters refuse. Unsettled reservations are charged in full. |
| Outbox | Stable-ID notifications, dedupe, per-kind rate limits, bounded delivery. Always logged locally; an optional ntfy sink. |

### 3.2 State machine

Campaign states:

```
created → running ⇄ waiting (admission)
running → retry-wait → running                (classified neutral failure, bounded)
running → paused | stopped                    (owner; resume --note)
running → blocked                             (cap, protocol stop, resource, forecast impossible; owner)
running → failed                              (integrity, data boundary, unknown, retries exhausted)
running → complete                            (gate reached: terminal, nothing further)
```

Stage states: `pending → running → complete`, or `retry-wait`, `waiting`, `blocked`, `failed`. Attempts go
`starting → running → ended`, each with its outcome (class, code or signal, peak memory) and the decision taken.

### 3.3 One attempt, end to end

1. **Admission:**
   - preconditions, pinned inputs, Git branch;
   - memory headroom (`MemAvailable` ≥ `MemoryHigh` + 4G reserve, `MemoryMax` inside the slice);
   - disk (available − stage peak ≥ 100 GiB reserve);
   - VRAM (declared + 3,072 MiB headroom);
   - budget reservation.

   A busy resource waits, rechecked every 60 s, and blocks after an hour. A blocker blocks immediately.
2. **Launch** of `<prefix>-<id>-<stage>-a<n>` with `MemoryHigh`/`MemoryMax`, `MemorySwapMax=0`, `KillMode=mixed` and,
   if a time cap applies, `RuntimeMaxSec`. The record is persisted as `starting`, then as `running` with the unit's
   `InvocationID`.
3. **Monitoring** every 5 s:
   - progress lines, log growth, cgroup CPU;
   - cgroup memory, OOM kills and VRAM sampled every 30 s;
   - the stall window per stage;
   - the forecast after each `job` / `remaining` record.
4. **Classification** of the end, from the exit record or, without one, from systemd's view. The decision follows
   policy §6.
5. **Completion:**
   - `verify` command;
   - declared outputs present, hashed and (if sidecar-sealed) verified;
   - a completion marker (0444) with the hashes;
   - budget settled.

   Then the next stage.
6. **Recovery after any interruption** (`reconcile` on every supervisor start):
   - the manifest and snapshot are verified;
   - completed stages are re-verified;
   - a running attempt is adopted by `InvocationID`, or finalized from its exit record;
   - a changed boot ID → `worker-lost`;
   - unsettled reservations are charged;
   - unsealed partial outputs are quarantined before a `restart`;
   - a pre-existing seal that changed → `integrity`.

### 3.4 Why these defaults

| Setting | Value | Reason |
|---|---|---|
| Watchdog interval / heartbeat / stale / restart | 60 s / 15 s / 300 s / 600 s | The brief's defaults (interval 60 s, heartbeat ≤ 60 s, investigate after 5 min). The restart waits a further 5 min, so a supervisor busy in a slow system call is investigated before it is replaced. |
| Retries / backoff | 3 / 60, 120, 300 s | The brief's defaults. Two identical stalls or losses without progress escalate early. |
| Work slice | 44G / 48G, swap 0 | The repository's existing containment convention (`tools/gpu-phase2/launch.sh`, msd1/gpup slices). |
| Stage memory | 6G / 8G unless declared | Forces stages to declare their real needs; no blanket 12 GB heap. |
| Host memory reserve | 4G | Keeps the desktop, the Strategy Lab service and the supervisor alive when a stage approaches its cap. |
| VRAM headroom | 3,072 MiB | Room for the display and another small context on the 32,607 MiB RTX 5090. |
| Disk | 100 GiB reserve / 120 GiB warning | The storage policy, imported from `tools/storage/storage_preflight.py`, not redefined. |
| Admission wait | 1 h, recheck 60 s | Busy GPU or memory is normal (another job finishing); an hour without the resource needs a human. |

## 4. Downstream memory: a bounded fixture

The SD04 chain abort came from caching every parsed fold before use. `tools/campaign/fixtures/downstream.mjs`
reproduces the shape at a bounded size: 36 gzip'd JSON files of 40,000 records each, seed 7. It runs the same analysis
two ways:
- `cache-all`: the SD04 pattern, every parsed file kept;
- `bounded`: an LRU of 4 parsed files.

Both produce **byte-identical** outputs (acceptance s05's compare stage and the example campaign's `cmp` stage).

Measured in the official acceptance run (`evidence/acceptance/run-20261215T172242Z/acceptance-matrix.json`, s05
metrics; cgroup peak from `memory.peak` of the attempt's unit):

| Mode | Heap limit | Result | Peak heap used | Peak RSS | Cgroup peak | Parses | Output sha256 |
|---|---|---|---|---|---|---|---|
| bounded (LRU 4) | 96 MiB | success | 44.2 MiB | 171.1 MiB | 147.9 MiB | 72 | `97ac5611…` |
| cache-all (SD04 pattern) | 96 MiB | **heap-oom** (exit 134, V8 message) | — | — | 170.9 MiB | — | — |
| cache-all, preapproved step 1 | 512 MiB | success | 167.2 MiB | 301.0 MiB | 281.3 MiB | 36 | `97ac5611…` (identical) |

The bounded mode trades parses for memory: 72 parses instead of 36, with peak heap 44.2 against 167.2 MiB (3.8×
less). The same s05 run also shows the kernel path:
- a `MemoryMax` of 160M with a 140 MiB heap ended in a cgroup OOM kill (`unitResult` `oom-kill`, class `cgroup-oom`);
- the one preapproved step (1G / 512 MiB heap) then succeeded.

Other measured latencies:
- s02, restart of a SIGKILLed supervisor at the compressed 5 s watchdog interval: 0.99 s after the next pass;
- p1, production intervals: restart 49.6 s after the kill, within the 60 s interval; supervisor heartbeat gaps
  15.0–15.2 s; watchdog pass gaps 60.1–60.5 s;
- s13, the supervisor's forecast on SD04's recorded numbers: 50.4937 h, equal to the offline estimator, against the
  legacy 60.1694 h (the recorded SD04 value is 60.16944675527505 h); the naive overhead drift of 1.7527 was ignored
  (one cold sample).

No SD04 helper or archived code was changed: the measurement is guidance for future stage adapters. Size a replay
stage's heap from a pilot of its own peak and give it one or two preapproved steps. Prefer bounded caching and
streaming in new code. Prove any memory-only change byte-identical on fixtures before using it.

## 5. Previous versus new behaviour

| Situation | Before OPS01 | Now |
|---|---|---|
| The launching session disconnects or compacts | Watchers died with the session (SD03: ≈ 19 h idle) | Nothing changes: the units belong to the user manager (linger); `status` works from any fresh shell (s01) |
| The controller dies | Undetected until someone looked | The watchdog restarts it within one interval and the running worker is adopted, never duplicated (s02, p1) |
| A worker crashes | A human reran it | Classified, retried from its checkpoint after 60 s; checkpointed jobs are not recomputed; output identical (s03) |
| A worker hangs | Undetected | The stall window stops and retries it; slow or quiet-but-busy work is not touched (s04) |
| Heap exhaustion | 4 h idle, a human raised the heap | A preapproved step, applied only with headroom; otherwise failed for diagnosis (s05) |
| Crash after output, before the stage was recorded | Manual reconstruction | Sealed outputs are recovered without a rerun; unsealed ones are quarantined and the stage reruns (s06) |
| Repeated failure | Unbounded or manual | ≤ 3 retries, persisted; identical failures without progress escalate early (s07) |
| Duplicate launch | Possible | The flock owner, refused `start`, idempotent `resume`, a foreign unit in the namespace → fail closed (s09) |
| Hard caps | Each study's own controller | One ledger with atomic admission, full charge of interrupted work, `RuntimeMaxSec` time guard (s11) |
| Seal, parity or data-boundary problems | Study-specific checks | Declared preconditions, pins and seals fail closed before launch or at the gate (s12) |
| Forecast | SD04's cold-load double count stopped work | The corrected estimator is advisory; it stops at a safe point only if completion is impossible within a hard cap (s13) |
| The tail of an assignment | By hand | Through to a verified push and the gate (s14, s16) |
| Alerts | None | Local log always; optional phone sink; failures never affect the campaign (s15) |

## 5a. Changes (exact paths)

**New:**
- `tools/campaign/` (all files):
  - `campaign.py`, `README.md`;
  - `campaignops/{__init__, attempt, budget, classify, forecast, manifest, notify, release, resources, store, supervisor, systemd, util, watchdog}.py`;
  - `fixtures/{worker.py, downstream.mjs, sd04-forecast-regression.json}`;
  - `examples/{example-campaign.template.json, run_example.py}`;
  - `tests/test_campaignops.py`;
  - `acceptance/run_acceptance.py`.
- `docs/research/CAMPAIGN_OPERATIONS.md`.
- `docs/engineering/campaign-operations-ops01/`: this handoff, the brief copy, the plan, the checkpoint, evidence.

**Edited (documentation only):**
- `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `README.md`;
- `docs/claude/context-recovery.md` (§1 item 6, §2.6 step 2, new §5);
- `docs/gpu/README.md` §3;
- `docs/research/STORAGE_POLICY.md` §4;
- `docs/research/STUDY_PROTOCOL_TEMPLATE.md` §13;
- `docs/research/ROADMAP.md` (rows OPS01 and MSD1, Gate D3 decisions).

**Unchanged:** nothing under `src/`, `config/`, `package.json` or lockfiles; no study file; no sealed evidence. The
GPU compat digest stays `21bd4272…`, and the policy merge gate passes 11/11 (`VERIFY.md`).

## 6. Limitations and non-goals

- **No monitoring while Apollo is off or suspended.** A heartbeat on Apollo is not an off-host alert during a total
  host or network outage (documented; out of scope).
- **Reboot recovery was simulated, not performed.** All units were SIGKILLed and a test-only boot ID was set. The real
  boot path is the installed timer (`OnBootSec=60s`) under the lingering user manager. `NEXT.md` §3 gives an
  owner-authorized 5-minute check.
- **Phone delivery is not configured or verified.** It needs the owner's choice of sink (`NEXT.md` §2).
- **Logout was not performed.** Persistence across logout rests on `Linger=yes` (verified) and the units' placement
  under `user@1000.service`, outside any session scope (s01).
- **The supervisor cannot see inside a stage.** Its progress signals are what the stage reports, plus log and CPU.
  Stages that are silent for long legitimate periods need a conservative `stallSeconds`. A GPU job whose host process
  idles shows CPU from its server process within the same unit.
- **What a stage does is unchanged.** Official GPU jobs keep `openJob` and their own job ledgers. The supervisor works
  one level up and never evaluates strategies or relabels results.
- **The installed service's `Documentation=` line is ignored.** It holds a relative `file:` URL, which systemd
  rejects at unit load ("Invalid URL, ignoring"). This is cosmetic: the line is skipped and the watchdog runs normally.
  It was found after acceptance; the fix (an absolute URL or none) belongs in the tool's next version, with
  re-acceptance.
- **Notification titles are ASCII.** HTTP header values cannot carry UTF-8 here, so a character such as "→" in a
  title arrives as "?" (s15's local sink shows `complete ? Gate ACCEPTANCE`). The message body is UTF-8 and unchanged.
- **Non-goals:** no new orchestration platform, always-on LLM, SaaS, container stack, npm script or `src/` code; no
  change to scientific code, sealed evidence or the GPU path; no SD05/A05 work.
