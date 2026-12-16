# OPS01 — verification

Every check below was **run independently on Apollo during OPS01** (2026-12-15), unless marked *inspection* (read from
files) or *prior evidence* (from earlier records). Times are UTC. Evidence paths are relative to this directory.
`§5.n` in scenario labels means the n-th row of the brief's §5 acceptance table.

## 1. Acceptance matrix on real systemd units (official run)

- Command (worktree root):

  ```bash
  python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence docs/engineering/campaign-operations-ops01/evidence/acceptance/run-20261215T172242Z --parallel 17
  ```

- Machine-readable matrix: `evidence/acceptance/run-20261215T172242Z/acceptance-matrix.json` (sha256 `cc463e4ac683773e272215dde775f9741bb7b56129c9039a4b7ef129d1f851d7`), runner
  output `runner-output.txt` (sha256 `76efab08f77c251895e500906aee34c6529f6a74d93b50107ec9168b698bed02`).
- Per-scenario evidence in the same directory:
  - `commands.json`: every CLI call with its exit code, stdout and stderr;
  - each fixture campaign's full state: `status.json`, `events.jsonl`, `identity.json`, the budget ledger, the
    notification log;
  - every attempt's `output.txt` / `progress.jsonl` / `exit.json`;
  - the watchdog log.

**What the runner exercises:**
- real `systemd-run --user` units and the real supervisor, watchdog and attempt entry points (`campaign.py supervise`,
  `watchdog`, `run-attempt`);
- real signals (SIGKILL, SIGSTOP, SIGTERM), a real V8 heap exhaustion and a real kernel cgroup OOM kill;
- a real local Git remote for the push stage, and a real local HTTP sink.

**Isolation and intervals:**
- Each scenario has its own temporary campaign root, its own transient watchdog timer and its own unit names (prefix
  `mtcacc`, slices `mtcaccwork.slice` / `mtcaccctl.slice`).
- Intervals are compressed (poll 1 s, heartbeat 2 s, stale 8 s, restart 16 s, watchdog 5 s, backoff 2/3/4 s), except
  `p1`, which runs at production intervals (heartbeat 15 s, watchdog 60 s).
- Unit-level mocks are used only in the unit tests (§3), never instead of these scenarios.

Run `20261215T172242Z` on `apollo`: 2026-12-15T17:22:42.723Z → 2026-12-15T17:26:11.240Z, boot `e3c1c36e…`, repo HEAD `256b8d3f`, tool digest `2ea226df9112d422…`, linger `yes`, 17 scenarios in parallel. Summary: **17 PASS / 0 FAIL, 92 checks, 0 failed**; units left after the run: none.

| Scenario | Brief row | Result | Duration (s) | Checks | Evidence |
|---|---|---|---|---|---|
| s01 — terminal/agent disconnect | §5.1 disconnect | **PASS** | 19.7 | 4/4 | `s01/` |
| s02 — controller (supervisor) killed | §5.2 controller killed | **PASS** | 23.1 | 4/4 | `s02/` |
| s03 — worker exits unexpectedly | §5.3 worker exits | **PASS** | 10.7 | 6/6 | `s03/` |
| s04 — hang/stall versus slow progress | §5.4 hang/stall vs slow | **PASS** | 65.6 | 5/5 | `s04/` |
| s05 — small-heap Node exhaustion, memory steps, downstream measurement | §5.5 heap exhaustion | **PASS** | 26.0 | 6/6 | `s05/` |
| s06 — crash after output, before the completion marker | §5.6 crash after output | **PASS** | 15.1 | 3/3 | `s06/` |
| s07 — repeated identical failure; bounded retries | §5.7 repeated identical failure | **PASS** | 35.8 | 3/3 | `s07/` |
| s08 — supervisor/watchdog restart; simulated host restart | §5.8 supervisor/watchdog restart | **PASS** | 195.1 | 13/13 | `s08/` |
| s09 — duplicate launch | §5.9 duplicate launch | **PASS** | 7.4 | 7/7 | `s09/` |
| s10 — pause, stop, owner gate | §5.10 pause/stop/owner gate | **PASS** | 51.7 | 7/7 | `s10/` |
| s11 — hard evaluation/time caps, disk reserve, inadequate memory | §5.11 caps and resources | **PASS** | 20.0 | 7/7 | `s11/` |
| s12 — altered/missing seal, parity failure, data boundary | §5.12 integrity | **PASS** | 22.9 | 6/6 | `s12/` |
| s13 — forecast double count; empty remaining; impossible | §5.13 forecast | **PASS** | 16.0 | 5/5 | `s13/` |
| s14 — GPU-like stage through full downstream delivery | §5.14 full pipeline | **PASS** | 31.2 | 4/4 | `s14/` |
| s15 — notification sink unavailable | §5.15 notification sink unavailable | **PASS** | 13.6 | 4/4 | `s15/` |
| s16 — successful completion | §5.16 successful completion | **PASS** | 11.6 | 4/4 | `s16/` |
| p1 — production-interval demonstration (heartbeat 15 s, watchdog 60 s) | §5 production-interval demo | **PASS** | 208.5 | 4/4 | `p1/` |

**s01 — terminal/agent disconnect**

- PASS: launcher session exited before the campaign finished — `exit 0, state running`
- PASS: supervisor runs in its own user unit, outside the launching session/cgroup — `supervisor cgroup /user.slice/user-1000.slice/user@1000.service/mtcaccctl.slice/mtcacc-s01-disconnect-supervisor.service; this runner /user.slice/user-1000.s…`
- PASS: linger enabled (units survive logout) — `yes`
- PASS: campaign completed after its launcher was gone — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`

**s02 — controller (supervisor) killed**

- PASS: dead supervisor detected and restarted within one watchdog interval (+3 s) — `0.99 s (interval 5 s)`
- PASS: running worker adopted by InvocationID (not relaunched) — `5df72598b4864e3e85dfb28413b4b3d8`
- PASS: one worker attempt only (no duplicate work) — `1`
- PASS: restart counted — `{'supervisorStarts': 2, 'watchdogRestarts': 1}`

**s03 — worker exits unexpectedly**

- PASS: unrequested SIGKILL classified worker-lost and retried after the first backoff (2 s) — `{'action': 'retry', 'backoffSeconds': 2, 'class': 'worker-lost', 'code': None, 'detail': 'killed by SIGKILL (not requested by the supervisor)', 'peakMemoryBy…`
- PASS: attempt 2 resumed from the checkpoint — `2`
- PASS: checkpointed jobs 0–2 not recomputed — `fixture worker: attempt 2, 6 jobs, resume=1 job 3 done in 0.50 s: ac08f6f5eb936963 job 4 done in 0.50 s: b4d9d51326edc72d job 5 done in 0.51 s: a65a49605339b…`
- PASS: recovered output identical to an uninterrupted run — `92303ddd2f38105373b465770f87558ba3945ef2796c25d75f643a6e7a5f7fc0 vs 92303ddd2f38105373b465770f87558ba3945ef2796c25d75f643a6e7a5f7fc0`
- PASS: failure, recovery-initiated and recovery-completed notifications queued — `['campaign-start', 'failure', 'recovery-initiated', 'recovery-completed', 'delivery-complete']`
- PASS: campaign complete — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`

**s04 — hang/stall versus slow progress**

- PASS: silent hang (no progress, log or CPU) detected as a stall after the 8 s window — `[{'attempt': 1, 'campaign': 's04-stall-vs-slow', 'kind': 'stall-detected', 'quietSeconds': 8.2, 'sources': {'lastCpu': '2026-12-15T17:22:46.542Z', 'lastLog':…`
- PASS: stalled attempt stopped, classified stall, retried; attempt 2 completed
- PASS: slow: a 22 s job with a quiet log is NOT killed (progress lines) — `1 attempt(s), 22.4 s`
- PASS: busy: a 22 s job with a quiet log is NOT killed (CPU only) — `1 attempt(s), 22.3 s`
- PASS: campaign complete — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`

**s05 — small-heap Node exhaustion, memory steps, downstream measurement**

- PASS: cache-all under a 96 MiB heap: exit 134/SIGABRT classified heap-oom — `{'action': 'retry-memory', 'backoffSeconds': 2, 'class': 'heap-oom', 'code': None, 'detail': 'SIGABRT with "FATAL ERROR: Ineffective mark-compacts near heap …`
- PASS: one preapproved heap step (512 MiB) applied, then success — `[96, 512]`
- PASS: bounded and cache-all outputs byte-identical (memory-only change; compare stage passed) — `97ac56110b7155d3767a4741580cee72045935efc84e92b09fdaa1d85bd6154b / 97ac56110b7155d3767a4741580cee72045935efc84e92b09fdaa1d85bd6154b`
- PASS: campaign complete — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`
- PASS: heap-oom without a preapproved step: failed after one attempt, diagnostics preserved — `heap-oom: heap-oom: no further preapproved memory step (0 of 0 used) — diagnose; never raise memory indefinitely`
- PASS: MemoryMax 160M: kernel OOM inside the unit cgroup (or heap limit) classified, bounded step applied, success — `[{'attempt': 1, 'memoryMax': '160M', 'heapMiB': 140, 'class': 'cgroup-oom', 'unitResult': 'oom-kill'}, {'attempt': 2, 'memoryMax': '1G', 'heapMiB': 512, 'cla…`

**s06 — crash after output, before the completion marker**

- PASS: sealed output written then SIGKILL before the marker: recovered from the verified seal, no rerun — `{'attempts': [{'activity': {'cpuMark': 82676, 'lastCpu': 1797355366.5517569, 'lastLog': 1797355366.527463, 'lastProgress': 1797355366.55169, 'peakMemory': 25…`
- PASS: unsealed output of the crashed attempt quarantined (moved, never deleted), stage rerun — `[{'attempt': 2, 'campaign': 's06-crash-after-output', 'kind': 'outputs-quarantined', 'paths': ['/home/chad/.cache/mt-campaign-acceptance/20261215T172242Z/s06…`
- PASS: campaign complete — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`

**s07 — repeated identical failure; bounded retries**

- PASS: identical stall without progress between attempts escalates early (2 attempts, not 4) — `stall: stall: 2 identical failures without progress between them — no predefined safe action resolves it (early escalation)`
- PASS: transient failures retried at most 3 times with backoff 2/3/4 s, then failed (policy exhausted) — `4 attempts; gaps [2.0, 3.0, 4.0]`
- PASS: retry counter persisted in status.json — `3`

**s08 — supervisor/watchdog restart; simulated host restart**

- PASS: stopped supervisor: stale heartbeat investigated (>8 s), process state recorded — `{'campaign': 's08-hung', 'heartbeatAgeSeconds': 12.3, 'invocationId': '7fe026fad6a24ea6a5e549708f61364f', 'kind': 'heartbeat-stale', 'mainPid': '777503', 'pr…`
- PASS: hung supervisor restarted after >16 s without heartbeat (worker untouched) — `{'action': 'stop-and-restart', 'campaign': 's08-hung', 'heartbeatAgeSeconds': 17.4, 'invocationId': '7fe026fad6a24ea6a5e549708f61364f', 'kind': 'watchdog-hun…`
- PASS: worker adopted and completed in one attempt
- PASS: missing watchdog detected by the supervisor and notified — `after 46 s`
- PASS: campaign unaffected
- PASS: crash loop escalated: campaign failed after the restart limit (2) was used — `unknown: the supervisor keeps dying (2 restarts within 3600 s): needs a human; see supervisor.log.txt`
- PASS: the worker kept running (never killed blindly) — `mtcacc-s08-crash-loop-work-a1`
- PASS: owner stop of a failed campaign stops its leftover worker — `mtcacc-s08-crash-loop-work-a1`
- PASS: resume: host restart detected (boot id changed) and the lost attempt classified worker-lost — `{'action': 'retry', 'backoffSeconds': 2, 'class': 'worker-lost', 'code': None, 'detail': 'host restart: the unit did not survive it', 'peakMemoryBytes': None…`
- PASS: resume: attempt 2 continued from the checkpoint and the campaign completed — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`
- PASS: hold: host restart detected (boot id changed) and the lost attempt classified worker-lost — `{'action': 'retry', 'backoffSeconds': 2, 'class': 'worker-lost', 'code': None, 'detail': 'host restart: the unit did not survive it', 'peakMemoryBytes': None…`
- PASS: hold: campaign paused for the owner after the restart — `host restart with afterReboot=hold: resume by hand after checking`
- PASS: hold: owner resume completes it

**s09 — duplicate launch**

- PASS: a second supervisor refuses (flock) and exits 73 — `73`
- PASS: start of a running campaign refused (exit 2) — `mt-campaign: s09-duplicate is running: `start` is only for a new campaign (use `resume` or `status`)`
- PASS: resume of a running campaign launches nothing — `s09-duplicate is already running; supervisor already-running`
- PASS: re-init with a different manifest refused (manifests are immutable) — `mt-campaign: campaign s09-duplicate already exists under /home/chad/.cache/mt-campaign-acceptance/20261215T172242Z/s09/root with a different manifest: a chan…`
- PASS: orphan/foreign unit in the namespace → fail closed (no duplicate launched) — `orphan unit mtcacc-s09-duplicate-intruder.service of this campaign is running: duplicate work is never started next to it`
- PASS: foreign unit not touched
- PASS: only one worker unit ever ran

**s10 — pause, stop, owner gate**

- PASS: pause at the stage boundary: stage a finished, b not started, nothing running — `[]`
- PASS: resume after pause completes
- PASS: pause --now interrupts the attempt (owner-pause), not counted as a retry — `{'action': 'paused', 'class': 'owner-pause', 'code': None, 'detail': "stopped at the owner's request (owner-pause)", 'peakMemoryBytes': 25862144, 'peakVramMi…`
- PASS: resume continues from the checkpoint
- PASS: stop interrupts and stops the campaign; nothing left running — `[]`
- PASS: owner gate: terminal record read-only, gate stage complete
- PASS: nothing starts after the gate: resume and start refused, no unit running — `('mt-campaign: s10-stop is complete at its gate: a later assignment is a new campaign, never a resume', 'mt-campaign: s10-stop is complete: `start` is only f…`

**s11 — hard evaluation/time caps, disk reserve, inadequate memory**

- PASS: hard evaluation cap: the 4th job reservation refused atomically, campaign blocked (owner decision) — `budget: budget: never retried automatically (exit 3 → declared class budget); spent {'requestedEvaluations': 300.0}`
- PASS: hard time cap: RuntimeMaxSec from the reservation ended the unit (class budget), charged in full, blocked — `{'action': 'blocked', 'class': 'budget', 'code': None, 'detail': 'the hard time cap (RuntimeMaxSec from the budget) ended the unit', 'peakMemoryBytes': 25964…`
- PASS: a reservation that omits a capped counter fails closed at preflight (nothing launched) — `] (would fail closed) {'gpuJobSeconds': 6}   OK     gate: gate                             Gate ACCEPTANCE; 0 deliverable(s)   OK     watchdog               …`
- PASS: disk below the hard reserve: preflight refuses the start — `12M / heap None MiB   WARN   x: hard duration                       no maxSeconds and no budget reservation: only the stall detector bounds it   OK     gate:…`
- PASS: admission: a stage whose declared disk peak would cut into the reserve is refused (block, not wait) — `disk: 219.96 GiB available − stage peak 159.00 GiB would leave less than the 100 GiB hard reserve`
- PASS: inadequate memory headroom: admission waits, then blocks; no attempt launched — `resource: admission waited 8 s without the resource: memory: host MemAvailable 49.25 GiB < MemoryHigh 55G + reserve 4G`
- PASS: a stage MemoryMax above the work slice ceiling is rejected at init — `mt-campaign: invalid campaign manifest:   - stages[0].resources.memoryMax above the work slice MemoryMax `

**s12 — altered/missing seal, parity failure, data boundary**

- PASS: pinned input altered mid-campaign: the next stage fails closed (integrity), never launched — `integrity: pinned input /home/chad/.cache/mt-campaign-acceptance/20261215T172242Z/s12/work/in/pinned.json changed: sha256 b59f4a4eeae0e01fecb8aceb0cc5327fffb…`
- PASS: preflight reports the altered pin
- PASS: a completed stage's output changed: the gate re-verification fails closed — `integrity: gate: stage a: output /home/chad/.cache/mt-campaign-acceptance/20261215T172242Z/s12/work/out/oa.json changed since the stage completed`
- PASS: exit 0 without the declared seal: fail closed (integrity), not complete — `integrity: stage exited 0 but its outputs do not verify: unsealed: /home/chad/.cache/mt-campaign-acceptance/20261215T172242Z/s12/work/out/ms.json has no ms.j…`
- PASS: parity failure (declared integrity exit): failed after one attempt, never retried — `integrity: integrity: never retried automatically (exit 70 → declared class integrity)`
- PASS: data-boundary precondition fails (a 2025 date): fail closed before any launch — `data-boundary: precondition development data door failed (exit 1): last date 2025-01-02`

**s13 — forecast double count; empty remaining; impossible**

- PASS: supervisor forecast = the reusable estimator (same accounting), 50.49 h — not the double-counted 60.17 h — `{'supervisorProjectedHours': 50.4937, 'offlineEstimatorHours': 50.4937, 'legacySd04Hours': 60.1694, 'recordedSd04Hours': 60.16944675527505, 'naiveOverheadDri…`
- PASS: one cold job is not a representative overhead sample (overhead drift None; naive 1.753 shown) — `{'evaluation': None, 'naiveOverhead': 1.752685050798258, 'overhead': None}`
- PASS: advisory forecast never stops work: campaign complete with advice — `warn`
- PASS: empty remaining work: projection = spend, no division by zero, advice ok — `{'advice': 'ok', 'attempt': 1, 'bestProjectedSeconds': 608.7999999999998, 'drift': {'evaluation': None, 'naiveOverhead': 1.752685050798258, 'overhead': None}…`
- PASS: best estimate above the hard cap (40 h): stop requested at a safe point, campaign blocked for the owner — `protocol-stop: protocol-stop: never retried automatically (exit 76 → declared class protocol-stop)`

**s14 — GPU-like stage through full downstream delivery**

- PASS: every stage from the GPU-like search through delivery completed, one attempt each — `{'analysis': ('complete', 1), 'archive': ('complete', 1), 'commit': ('complete', 1), 'export': ('complete', 1), 'gate': ('complete', 0), 'gpu-like': ('comple…`
- PASS: push verified by ls-remote (remote ref = local commit), evidence recorded — `{'branch': 'main', 'localCommit': '835957b5bde94d114ee9f4349c264fa3dd6e2fc7', 'remote': 'origin', 'remoteCommit': '835957b5bde94d114ee9f4349c264fa3dd6e2fc7',…`
- PASS: budget settled within caps, nothing left reserved — `{'gpuJobSeconds': 3.02, 'requestedEvaluations': 6000.0}`
- PASS: zero GPU work by the fixtures (VRAM admission read only) — `{'before': 1107, 'after': 1107}`

**s15 — notification sink unavailable**

- PASS: campaign completed although one sink was unavailable
- PASS: unavailable sink: every failure logged (bounded tries, final marked), events recorded — `9`
- PASS: local HTTP sink received start, failure, recovery and completion with stable event ids, no duplicates — `['[s15-notify] campaign started', '[s15-notify] work attempt 1: transient', '[s15-notify] work: recovery attempt 2', '[s15-notify] work: recovered', '[s15-no…`
- PASS: messages carry no paths, secrets or data

**s16 — successful completion**

- PASS: complete at the gate, deliverables hashed, terminal record read-only
- PASS: supervisor exited; no unit of the campaign left — `[]`
- PASS: start and delivery-complete notifications, nothing else — `['campaign-start', 'delivery-complete']`
- PASS: completion markers carry output hashes

**p1 — production-interval demonstration (heartbeat 15 s, watchdog 60 s)**

- PASS: supervisor heartbeat every ≤ 15 s (+ one 5 s poll) — `[15.2, 15.0, 15.1, 15.0]`
- PASS: unexpected supervisor exit detected and restarted within one 60 s watchdog interval — `49.6 s`
- PASS: watchdog passes every 60 s (AccuracySec=1s) — `[60.1, 60.5, 60.3]`
- PASS: worker adopted, campaign complete in one attempt — `stopped at Gate ACCEPTANCE for owner review (terminal success; nothing further is started)`

## 2. Earlier acceptance runs (non-official, archived byte-exact)

Kept in `evidence/acceptance/non-official/` as `.tar.zst`. Each archive was verified by extracting it and comparing
it with its source tree (`diff -r`) before the source was removed.

| Run | Tool digest | Result | Why superseded | Archive sha256 |
|---|---|---|---|---|
| `run-20261215T170742Z` | `72fe1c4a…` | 17/17 PASS, 92 checks | The per-attempt log was named `log.txt`, which the repository's `.gitignore` ignores, so the logs would have been lost from committed evidence. Renamed to `output.txt` (tool change). | `9417de71…` |
| `run-20261215T171214Z` | `3024935a…` | **16/17**: s08's crash-loop check failed | A **test-harness race**: the check read `status` about 15 ms after the watchdog's `watchdog-escalation` event (17:14:50.671Z) and before its `failed` state write (17:14:50.686Z). The archived `events.jsonl` shows the correct behaviour: two restarts, escalation, failed. Fixed by making the check wait for the terminal state. The **criterion is unchanged** (failed, "keeps dying", exactly 2 restarts). | `b611b70e…` |
| `run-20261215T171705Z` | `3024935a…` | 17/17 PASS, 92 checks | `notify._send` did not close an `HTTPError` response: a ResourceWarning at garbage collection in one unit test. Fixed (tool change), so the matrix was rerun on the final digest. | `ac2fcf16…` |

Trial runs of individual scenarios during development went to a temporary directory and are not evidence. Their
failures were fixed before the runs above:
- **Tool bugs:**
  - `preflight` printed a GPU name that `resources.gpu_state` did not return (KeyError at `start` on a GPU stage);
  - progress lines written just before an attempt's exit were not read before classification, so its last forecast
    record was missing. The supervisor now drains progress before classifying and persists the processed offset.
- **Harness bug:** the s01 launcher forked under `setsid` and returned before `start` ran.

## 3. Unit tests

```bash
python3 -I -B -W error::ResourceWarning -m unittest discover -v -s tools/campaign/tests
```

**26 tests, all OK, no ResourceWarning** (`evidence/checks/unit-tests.log.txt`). They cover:
- **Utilities:** atomic JSON, partial JSONL lines, locks released by SIGKILL, sizes and IDs.
- **Manifest:** defaults, rejections, the example template.
- **Classification and retry decisions:** classes, bounded retries and backoff, never-retried integrity, blocked
  protocol, early escalation, memory steps bounded by preapproved steps and headroom.
- **Budget:** atomic admission across processes, unknown counters, settlement, full charge of interrupted
  reservations.
- **Forecast, on the real estimator:**
  - the SD04 double count reproduced (60.169447 h) and corrected (50.493696 h);
  - a cold job alone is not representative;
  - warm jobs and mixed shapes;
  - small samples stay at the floor;
  - zero remaining work;
  - a genuinely slow campaign is forecast slow;
  - unknown work fails closed.
- **Notifications:** dedupe and stable IDs, the per-key rate limit, a sink failure logged and never raised, a
  world-readable config refused.
- **Release snapshot:** read-only, verified, never overwritten.

## 4. End-to-end example campaign

```bash
python3 -I -B tools/campaign/examples/run_example.py
```

Evidence: `evidence/checks/example-campaign.log.txt`.

**Result: COMPLETE at `Gate EXAMPLE`**, using the same API as a real campaign (manifest, `init`, transient watchdog,
`start`, `status`, `events`):
1. `chains-bounded` succeeded in a 96 MiB heap.
2. `chains-legacy` hit `heap-oom` (SIGABRT, V8 "Reached heap limit"), then succeeded on its one preapproved step
   (512 MiB heap, 2G `MemoryMax`).
3. `compare` (`cmp`) confirmed byte-identical outputs: `97ac5611…` for both.
4. No `mtcex*` unit was left, and the temporary directory was removed.

Run 2026-12-15T17:26:41Z → 17:27:11Z on tool snapshot `2ea226df9112d422` (manifest sha256 `50c09233…`); exit 0.

## 5. GPU policy, enforcement and pins (unchanged)

| Check | Result | Evidence |
|---|---|---|
| `node --no-maglev --experimental-transform-types src/gpu-backend/compat.ts --digest` before / after | `21bd42724585f39b…` both, **unchanged** | `evidence/baseline/compat-digest-before.txt`, `evidence/checks/compat-digest-after.txt` |
| Pinned files `config/gpu-backend/acceptance.json`, `package.json`, `src/gpu-backend/tests/policy.test.ts` | identical before/after (`sha256sum -c` OK) | `evidence/baseline/pinned-files-before.sha256.txt`, `evidence/checks/pinned-files-after.sha256.txt` |
| `node --no-maglev --experimental-transform-types --test src/gpu-backend/tests/policy.test.ts` (includes the MERGE GATE) | **11/11 pass**, 0 fail | `evidence/checks/policy-test.log.txt` |
| Changes under `src/`, `config/`, `package*.json`, `tsconfig.json` | none (`git diff --name-only main -- src config package.json package-lock.json tsconfig.json` empty) | this branch's diff |

## 6. Zero official GPU evaluations; no market data; data boundary

- **No strategy evaluation of any kind, and zero official GPU evaluations.**
  - Acceptance s14's "GPU-like" stage is a synthetic CPU fixture.
  - Its check "zero GPU work by the fixtures (VRAM admission read only)" passed: the GPU's compute processes before and
    after contained none of ours.
  - The only GPU contact was read-only `nvidia-smi` telemetry for VRAM admission.
- **No market data read.**
  - The worktree is data-less (`data/` holds only the versioned `partitions.json`).
  - The fixtures generate their own deterministic data (`worker.py` hash chains; `downstream.mjs` seeded records).
  - The SD04 forecast fixture contains only timing numbers (`fixtures/sd04-forecast-regression.json`, with
    provenance).
- **No prices after 2024-12-31**, nor any prices at all. The tests run:
  - `tools/campaign` unit tests;
  - the acceptance runner;
  - the example;
  - `src/gpu-backend/tests/policy.test.ts`, which reads source files, the acceptance record and its evidence hashes,
    not prices.
- **Exclusions (not run):**
  - the full `npm test` suite and the Strategy Lab e2e suites (no TypeScript, npm or app change; parts of the suite
    read market data);
  - a real reboot of Apollo and a real logout (not authorized; s08 simulates the reboot, s01 shows the units outside
    any session);
  - phone or off-host notification delivery (not configured; s15 uses a local HTTP sink and an unavailable sink).
- **Data-boundary enforcement exercised:** s12's precondition with a 2025 date failed closed (`data-boundary`) before
  any launch.

## 7. Sealed evidence and study files

- *Inspection:* the engineering branch changes nothing under `research/` (`git diff --name-only main -- research`
  empty).
- No scientific code, study file, sealed record or SD04 archive was modified. SD04's code digest covers its import
  closure, `package.json` and its study files (`src/multi-security-d1-pool-sd04/records.ts`), none of which changed.
- **Research-branch integration** (run independently in the main checkout after `git merge --no-ff main` →
  `fcc719e0` on `research/multi-security-d1-pool`):
  - the merge changed no file under `research/`, `src/`, `config/` or `package.json`;
  - `node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check`: restored 0,
    content differs 0, matches-an-earlier-seal-only 0, 1,673 protected. The 43 "untracked or modified" entries are
    git-ignored `.cache` files whose content matches their seal, mode 0444;
  - `sha256sum -c security-discovery04/CHECKSUMS.sha256`: 5,616/5,616 OK;
  - SD04 code digest (`tools/multi-security-d1-pool/sd04/digest_check.ts`, read-only, purpose `diagnostic`):
    `c7cb2a5c…` = AM4 freeze = code amendment A3, `ok: true`.
  - Then only the living `ROADMAP.md` and `RESEARCH_RECOVERY.md` were edited (`f84eec5e`). Neither is in any
    `CHECKSUMS` file.

## 8. Clean fixture shutdown

- After the official run: `systemctl --user list-units --all 'mtcacc*'` → 0 units; no `mtcacc*` slice;
  `~/.cache/mt-campaign-acceptance/` empty.
- The runner records `unitsLeftAfterRun: []` in the matrix.
- After the example: 0 `mtcex*` units; `~/.cache/mt-campaign-example/` empty.
- No other unit or slice (Strategy Lab, `msd1`, `gpup*`) was touched; the runner only lists and stops its own prefix.

## 9. Tool identity at acceptance

- Tool digest (`campaignops/release.py`: `campaign.py`, `campaignops/*.py`, `tools/storage/storage_preflight.py`):
  `2ea226df9112d42256970f0713762b344ec64765ac5d044f3843a1eac329b20d`.
- sha256 of every tool, fixture, example, test and runner file at acceptance:
  `evidence/checks/tool-files-at-acceptance.sha256.txt`. Each of the 23 files' committed blob in `4b28034d` (and so
  in `main`) equals its acceptance-time hash: 23 checked, 0 mismatches.
- The matrix records `repoHead 256b8d3f` (the branch base), because acceptance ran on the then-uncommitted tree. The
  digest and the file hashes tie it to the committed code.

## 10. Production watchdog installed (after the merge)

```bash
PATH=/home/chad/.local/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 -I -B tools/campaign/campaign.py install-watchdog
python3 -I -B tools/campaign/campaign.py watchdog-status
```

Evidence: `evidence/checks/watchdog-install.log.txt`.
- `mt-campaign-watchdog.timer` is enabled and active, running snapshot `2ea226df9112d422` on the default root
  `~/.local/state/margin-trading/campaigns`.
- Two scheduled passes, 17:29:31Z and 17:30:32Z, both `Result=success`; Linger=yes.
- The PATH was set explicitly so that no per-shell directory is written into a permanent unit.
- **Cosmetic finding:** at unit load, systemd logs "Invalid URL, ignoring" for the service's
  `Documentation=file:docs/research/CAMPAIGN_OPERATIONS.md` (the field needs an absolute URL). The line is ignored and
  nothing else is affected. It is recorded as a limitation (`REPORT.md` §6) and left unchanged, since changing the
  tool would alter the accepted digest.
- Remove with `python3 tools/campaign/campaign.py uninstall-watchdog`.

## 11. Evidence hashes

| File | Bytes | sha256 |
|---|---|---|
| `evidence/acceptance/run-20261215T172242Z/acceptance-matrix.json` | 34,979 | `cc463e4ac683773e272215dde775f9741bb7b56129c9039a4b7ef129d1f851d7` |
| `evidence/acceptance/run-20261215T172242Z/runner-output.txt` | 1,614 | `76efab08f77c251895e500906aee34c6529f6a74d93b50107ec9168b698bed02` |
| `evidence/acceptance/non-official/run-20261215T170742Z-tool72fe1c4a-pass17.tar.zst` | 113,789 | `9417de710996968594f7d03ef4562e1eb9049a2ae2f8e99f77c25ad4988a40e6` |
| `evidence/acceptance/non-official/run-20261215T171214Z-tool3024935a-s08race.tar.zst` | 114,129 | `b611b70e91cb8045a38fe507b41d25ad8f962233c0e81d1bd559e3e33ff76359` |
| `evidence/acceptance/non-official/run-20261215T171705Z-tool3024935a-pass17.tar.zst` | 113,832 | `ac2fcf168d3d9d4ddfdff6fa0613b99d7606e55dbf94cc854a95d39e070bbc50` |
| `evidence/checks/compat-digest-after.txt` | 65 | `beebc820cb6c37a272316bab78b4fbb6e1030b253a032fabc3b9f7395db53438` |
| `evidence/checks/example-campaign.log.txt` | 9,470 | `e627220e53d94379a4faff46115bb8959e94985b8ad781cffe8cebef16999f05` |
| `evidence/checks/pinned-files-after.sha256.txt` | 283 | `ad67ac281097ca595a1765aa7accd07385dc339e60bc9f3228baeddb6df0e329` |
| `evidence/checks/policy-test.log.txt` | 1,545 | `9cf37943be19b77562a9d8c2b6bdff718bc90e4ec0abd4980e8fe657b1f1f904` |
| `evidence/checks/tool-files-at-acceptance.sha256.txt` | 2,421 | `0661bd5f9c56c132198a8f78f8939de785cd8a12c141087649a29c8cd59e0421` |
| `evidence/checks/watchdog-install.log.txt` | 3,820 | `fe4a3be810e8a74e33c5d50e03c2b340b65da63b568ace59dbf7714b3e64d7a1` |
| `evidence/checks/unit-tests.log.txt` | 3,000 | `ec1ec11a92f253e8bdb87caca7a41ebd878a5768d1ffe1dc5f3514430792b06a` |
| `evidence/baseline/compat-digest-before.txt` | 65 | `beebc820cb6c37a272316bab78b4fbb6e1030b253a032fabc3b9f7395db53438` |
| `evidence/baseline/pinned-files-before.sha256.txt` | 283 | `ad67ac281097ca595a1765aa7accd07385dc339e60bc9f3228baeddb6df0e329` |

The official run directory holds 753 files in all; the handoff ZIP's `SHA256SUMS` lists every one.
