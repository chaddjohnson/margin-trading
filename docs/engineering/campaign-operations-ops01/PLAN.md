# OPS01 — gap assessment and implementation plan (written before editing)

Written 2026-12-15T16:26Z on Apollo, branch `engineering/campaign-operations` (from `main` `256b8d3f`), worktree
`~/.local/share/margin-trading-worktrees/ops01` (temporary, data-less; removed after the merge). This is the plan the
assignment asks for before any edit; it is not a request for approval.

## 1. Starting state (verified)

- `main` = `origin/main` = `256b8d3f`; `research/multi-security-d1-pool` = origin = `e7726c8e` (SD04 delivery), a
  fast-forward of `main` (merge base `256b8d3f`). The main checkout stays on the research branch, untouched (its only
  untracked items are older studies' folders and a `__pycache__`).
- SD04 handoff ZIP on disk: `security-discovery04/bundle/multi-security-d1-pool-sd04-am4-handoff.zip`,
  sha256 `f15ad520…` = the supplied archive's hash. The repository originals are used.
- Host: systemd 259 user manager `running`, **Linger=yes** for `chad`, cgroup v2 with `cpu memory pids` delegated to
  `user@1000.service`, `memory.peak` available; 64 GB RAM (≈ 50 GiB available), 8 GiB swap; RTX 5090 32,607 MiB idle;
  `/` 225 GiB available; Python 3.14.4 (stdlib only), Node 24.21.0, zstd 1.5.7. Installed user units:
  `strategy-lab.service` (precedent for an installed user unit). Existing slices `msd1`, `gpup11/13/14`, `d1dp`.
  No notification channel exists anywhere in the repository or on the host.

## 2. Incident evidence (repository records)

| Incident | Facts (records) | Gap it shows |
|---|---|---|
| SD04 controller stopped by its own forecast after 1 job | exit 3 at 2026-12-12T22:05:36Z; drift overhead 1.753 = (16.7 s wall − 4.624 s eval) / 6.89 s, the 12.076 s including the job's cold door parse 4.955 s that the model charges per round process (10.19 s + 0.303 s); 60.17 h vs 53.0 h bound; 50.49 h with the parse excluded (`AMENDMENTS.md` "AM4 as-run"; `results/plan/reprojections.jsonl` line 1; `results/ledger.jsonl` end row of `sd04-C19-A-DE_GDX_IBB_XME_XLB`) | estimator mixes one-time load into recurring drift; a single cold job sets the drift; controller tests stubbed the reprojection |
| SD04 `chains` heap abort | started 11:39:27Z, exit 134 at 11:51:25Z (12,288 MB heap; 12.13 GB of fold JSON cached at ≈ 1.04 heap bytes/byte); rerun 16:01:22Z → 16:16:51Z at 24,576 MB in `msd1.slice` (48G max) — **4 h 09 m 56 s idle** between the stop commit (11:51:26Z) and the rerun (`evidence/am4/campaign-status.jsonl` lines 241–245; `evidence/am4/chains/`) | no watcher; a fixed heap for every stage; a safe, preapproved memory step existed (headroom was ample) but needed a human |
| SD04 tail by hand | `campaign.sh` header: "no watcher … the C24 export replays, analysis and reports follow by hand"; controller "complete" 16:17:42Z, exports/analysis/reports/ZIP by hand afterwards | the supervised scope ended before the assignment did; a successful controller exit ≠ assignment complete |
| SD03 idle gap | C23 chain ended 2026-12-10T20:17:48Z; the session watcher died with its session; next stage 2026-12-11T15:16Z (≈ 19 h) (`security-discovery03/AMENDMENTS.md` AM2 D-b) | detection depended on a live Claude session / the owner asking |
| `stop_check.py` | divided by zero once remaining overhead was 0 (RESEARCH_RECOVERY) | forecasts must handle zero remaining work |

## 3. Existing components (reuse, do not duplicate)

| Component | What it does | Use in OPS01 |
|---|---|---|
| `tools/gpu-phase2/launch.sh` (and per-study copies) | one command as a transient user unit in a slice, 44G/48G, swap 0, `KillMode=mixed`, `Restart=no` | same unit properties and slice convention for worker units; the launchers stay for one-off commands |
| `src/gpu-jobs/jobs.ts` (`openJob`, `cli.ts`) | per-job identity, kernel ownership lock, resume, records | unchanged; official jobs keep it inside a stage command; the supervisor works one level up (stages/units) and never re-implements job isolation |
| `tools/storage/storage_preflight.py` | 100 GiB reserve / 120 GiB warning, plan/monitor | imported for the disk thresholds and the available-bytes measure (no second policy) |
| SD04 `campaign.sh` | fail-fast steps, exit-code contract, commits, status JSONL | its exit-code contract (3 owner stop, 4 mismatch, 7 disk, 8 commit) becomes a declared mapping in a manifest; the script itself is frozen study code (not edited) |
| SD04 `am3.ts` `driftOf`/`forecastOf` | the defective estimator | frozen, study-only, not on `main`: not edited; a corrected reusable estimator is written for future assignments and regression-tested on SD04's recorded timing numbers |
| `docs/claude/context-recovery.md`, `CLAUDE.md`, `AGENTS.md` | session checkpoints, agent entry points | extended with a mandatory pointer to the new policy and the recovery commands |
| `strategy-lab.service` | installed user unit, linger | precedent for an installed user timer |

## 4. Gaps against the assignment

1. No persistent supervisor that runs a whole assignment's stages (optimization → replay → analysis → exports →
   reports → verification → archive/restore → commit/push → gate).
2. No independent watchdog; no heartbeat; controller death is undetected.
3. No durable campaign state separate from sealed results (status snapshot, append-only events, attempts, retries).
4. No failure classification; no bounded, persisted retry policy; no preapproved memory step; no stall detection.
5. No crash-consistent stage completion (output written but completion not recorded).
6. No single-owner guarantee across supervisor restarts; no adoption of a still-running worker.
7. No job-level hard-cap admission shared by all stages; forecasts and hard caps are mixed in one estimator.
8. No notification path; no operator status/log/pause/stop/resume commands that work from a fresh shell.
9. Policy: no rule that long-running work must be supervised, nor a completion definition beyond "the controller
   exited".

## 5. Design (repository-native, no new platform)

- **Where:** `tools/campaign/` — Python 3 stdlib (like the storage helper and the SD tools), no npm script (the npm
  script census is pinned by the GPU acceptance), nothing under `src/` (the entrypoint audit and study code manifests
  scan `src/`), no change to any pinned or enforcement file, no change to scientific code or old evidence.
- **Units:** the supervisor is a transient user unit (`<prefix>-<campaign>-supervisor`, control slice, small memory
  cap, `Restart=no`); every stage attempt is its own transient unit (`<prefix>-<campaign>-<stage>-a<n>`) in the
  campaign's work slice with per-stage `MemoryHigh/MemoryMax/MemorySwapMax=0/KillMode=mixed`, a wrapper
  (`run-attempt`) that writes the attempt's exit record even when the supervisor is gone. Killing the supervisor never
  kills a worker.
- **Watchdog:** an installed user timer (`OnUnitActiveSec=60s`, `AccuracySec=1s`, `OnBootSec`), oneshot pass over the
  campaign root: restarts a dead supervisor (bounded), investigates a heartbeat older than 300 s, then restarts a hung
  supervisor; records its own heartbeat, which the supervisor checks in turn.
- **State:** `~/.local/state/margin-trading/campaigns/<id>/` (outside Git): immutable manifest copy + identity (manifest
  sha256, tool digest, Git HEAD/branch, boot id), atomic `status.json`, append-only `events.jsonl`, `budget.jsonl`,
  per-attempt logs/progress/exit records, stage completion markers with output hashes, quarantine, notification outbox.
  Locks: `flock` for the single supervisor owner and for every read-modify-write; ownership of units by systemd
  `InvocationID` (no PID reuse problem).
- **Version identity:** the tool is snapshotted by content digest into `<root>/.tools/<digest>/`; a campaign pins its
  snapshot, so a later branch switch or tool change cannot change a running campaign's supervisor.
- **Stages:** declared in a versioned manifest (`mt-campaign/1`): command, resume semantics, resources, preapproved
  memory steps, timeouts (stall, hard), retry policy, exit-code mapping, pinned inputs, preconditions (e.g. data
  boundary), outputs with seals, completion verification, budget reservation; the last stage is a `gate`.
- **Recovery:** reconcile on every supervisor start (manifest unchanged, completed stages' outputs re-verified, running
  attempt adopted by invocation id or finalized from its exit record, boot change → interrupted, unsettled reservations
  charged); retry only classified neutral failures (transient, worker lost, stall, heap OOM with a preapproved larger
  heap and verified headroom); 3 retries max, backoff 60/120/300 s, persisted; fail closed on integrity, protocol,
  data-boundary, budget, unknown.
- **Budget:** append-only ledger with locked reserve/settle; admission refuses beyond any hard cap; unknown counters
  refuse; interrupted reservations charged in full; GPU-time caps also enforced by the unit's `RuntimeMaxSec`.
- **Forecast:** a reusable estimator (`forecast.py`): like-for-like evaluation drift, recurring overhead drift excluding
  one-time load and first-job surplus, warm-sample minimum, floors, zero remaining work; advisory unless a manifest
  declares a binding rule; "completion impossible" (best estimate beyond a hard cap) stops at a safe point as a blocker.
- **Notifications:** outbox with stable event ids, dedupe, rate limit, bounded delivery attempts; local sink always;
  optional ntfy-compatible HTTP adapter configured only by the owner (file outside Git); failures logged, never fatal.
- **Operator commands:** `init`, `start`, `status`, `logs`, `events`, `pause`, `stop`, `resume`, `reconcile`,
  `watchdog`, `install-watchdog`, `preflight`, `budget`, `notify-test`, helpers for Git commit/push with verification.

## 6. Acceptance plan

Real systemd units, a disposable root and unit namespace per run, synthetic deterministic workers (Python and a Node
heap fixture), compressed intervals plus one production-interval run (heartbeat 15 s, watchdog 60 s, stale 300 s).
Every matrix row of the assignment §5 gets a scenario with timestamps, exit codes, events, counters, hashes and a
verdict; zero official GPU evaluations; no market data (the worktree has no `data/`); a bounded SD04-shaped downstream
memory measurement. Unit tests cover state, manifests, classification, budget, forecast (incl. the SD04 regression),
notifications.

## 7. Integration plan

Docs: `docs/research/CAMPAIGN_OPERATIONS.md` (authoritative policy + quick start), `tools/campaign/README.md`
(reference), `CLAUDE.md`, `AGENTS.md`, `docs/claude/context-recovery.md`, `CONTRIBUTING.md`, `README.md`,
`docs/gpu/README.md`, `docs/research/STORAGE_POLICY.md`, `docs/research/STUDY_PROTOCOL_TEMPLATE.md`,
`docs/research/ROADMAP.md`. Handoff: this directory. Merge: `--no-ff` into `main` after the acceptance and a diff
review, push fast-forward; research branch: merge `main` if clean (only new files/docs), seal modes checked, MSD1
roadmap/recovery record Gate D3 and OPS01. Then install the watchdog timer from the merged `main`, verify it, build the
ZIP, stop at Gate OPS01.

## 8. Risks and guards

- Any change to `src/`, `package.json`, `config/gpu-backend/*` or a test in the enforcement group is out of scope
  (STALE risk) — checked by `compat.ts --digest` before/after and the policy test.
- Tests never touch real studies, the Strategy Lab service, other slices' units or `research/` evidence.
- Acceptance units are listed and stopped by their own prefix only; temp data removed by literal path after evidence
  is copied.
