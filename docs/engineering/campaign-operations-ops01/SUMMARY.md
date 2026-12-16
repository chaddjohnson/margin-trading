# OPS01 — summary: persistent campaign supervision, recovery and operational standards

**Outcome: accepted on Apollo; stopped at Gate OPS01 for the owner's review.**
- Long-running work now runs as a supervised **campaign**: one manifest for the whole authorized assignment, ending at
  its owner gate.
- A persistent supervisor and an independent watchdog run in systemd user units, so they continue after the agent's
  session disconnects or compacts.
- The repository standard is [`docs/research/CAMPAIGN_OPERATIONS.md`](../../research/CAMPAIGN_OPERATIONS.md) 1.0.0. It
  binds every agent, and `CLAUDE.md`, `AGENTS.md`, the recovery guide, `CONTRIBUTING.md`, the README, the GPU and
  storage guides and the study template all point to it.
- The tool is [`tools/campaign/`](../../../tools/campaign/README.md): Python standard library only. It adds no new
  platform, service, npm script or `src/` code.

**Acceptance:** the brief's 16-row matrix plus a production-interval demonstration ran on real systemd units with
disposable fixtures: **17/17 scenarios, 92/92 checks** (`VERIFY.md` §1). Also passing: 26 unit tests, the end-to-end
example, and the GPU policy merge gate (11/11) with the GPU compat digest unchanged. Zero official GPU evaluations, no
market data, no sealed evidence touched.

## What is now automatic

| Situation | Automatic behaviour (tested) |
|---|---|
| The agent's terminal or session disconnects, compacts or ends | Nothing changes; status and logs work from any fresh shell (s01) |
| The supervisor dies or hangs | The watchdog restarts it within one 60 s interval (49.6 s measured at production intervals); a running worker is adopted, never duplicated; a crash loop escalates after a bounded number of restarts (s02, s08, p1) |
| A worker crashes, is killed or is lost to a host restart | Classified `worker-lost` and retried from its verified checkpoint after a backoff; checkpointed work is not recomputed; outputs identical (s03, s08) |
| A worker hangs | Stopped after the stage's stall window and retried; slow or quiet-but-busy work is left alone (s04) |
| Node heap exhaustion or a cgroup OOM | Retried only on the stage's preapproved larger memory step, and only when host headroom allows; otherwise failed for diagnosis (s05) |
| A crash after the output was written but before the stage was recorded | Sealed outputs are recovered without a rerun; unsealed ones are quarantined (never deleted) and the stage reruns (s06) |
| Repeated failures | At most 3 retries (60/120/300 s), counters persisted; identical failures without progress escalate early (s07) |
| Duplicate start or resume, a foreign unit | One owner (lock); duplicates refused; fail closed (s09) |
| Hard caps, disk reserve, memory headroom | Atomic admission; interrupted work charged in full; a runtime guard on time caps; blocked for the owner, never overspent (s11) |
| A changed or missing seal, parity failure, data-boundary breach | Fail closed, never retried, nothing repaired (s12) |
| Forecasts | SD04's double count corrected (60.17 h → 50.49 h on SD04's own numbers); advisory; stops at a safe point only if completion is impossible within a hard cap (s13) |
| The whole tail of an assignment | GPU-like stage → replay → analysis → reports → verification → commit → verified push → gate, with no manual step (s14, s16) |
| Notifications | Start, failure, recovery, blocker, resource warning and delivery are logged locally with dedupe and rate limits; a broken sink never affects the campaign (s15) |

## What still needs a human

- **Owner gates and owner decisions.** Every campaign stops at its gate, and nothing further starts. A `blocked`
  campaign waits for the owner, and so does a `failed` one after a diagnosis:
  - `blocked`: a hard cap, a protocol stop, a resource blocker, or a forecast that says completion is impossible;
  - `failed`: integrity, data boundary, an unknown exit, or retries exhausted.

  The supervisor never raises a cap, edits code or changes a frozen rule.
- **Writing the manifest** for each assignment, from its brief and protocol.
- **Off-host (phone) alerts.** Not configured and not verified; this needs the owner's choice of sink (`NEXT.md` §2).
  Local detection and recovery do not depend on it.
- **Apollo powered off or offline.** Nothing monitors while the host is down. Recovery after a reboot is automatic
  (linger plus the boot timer). It was simulated, not performed (`NEXT.md` §3 offers an optional real check).

## Integration

| Item | State (verified) |
|---|---|
| `engineering/campaign-operations` | the OPS01 work, commit `4b28034d`; then fast-forwarded to `main` for the delivery commits (pushed; `git ls-remote` equal) |
| `main` | `--no-ff` merge `eff9eb95` of `4b28034d` into `256b8d3f`; policy merge gate 11/11 on the merge; pushed; `git ls-remote` equal. Main is unprotected, with no rulesets and no CI workflows, so a local merge plus push is the normal workflow (nothing bypassed). The delivery commits that follow it are fast-forwarded onto `main` (see `WORK_RECOVERY.md` for the final refs) |
| `research/multi-security-d1-pool` | `main` merged as `fcc719e0` (clean; no file under `research/`, `src/`, `config/` or `package.json` changed; seals, SD04 checksums and code digest verified); MSD1 `ROADMAP.md` (Gate D3 decisions, OPS01 row, SD05/A05A rows) and `RESEARCH_RECOVERY.md` updated in `f84eec5e`; pushed; `git ls-remote` equal |
| Production watchdog | installed and enabled (`mt-campaign-watchdog.timer`, snapshot `2ea226df…`, default root); two scheduled passes succeeded (`VERIFY.md` §10) |
| SD05 / A05 | **not started**; direction recorded only |

## Documents

| File | Content |
|---|---|
| `REPORT.md` | incident analysis, design and state machine, defaults, memory measurements, before/after comparison, exact changes, limitations |
| `VERIFY.md` | commands, the matrix, earlier runs, tests, GPU policy checks, data boundary, exclusions, evidence hashes |
| `NEXT.md` | Gate OPS01 decisions, optional phone setup, optional reboot check, SD05 as the recommended next step |
| `PLAN.md` | the gap assessment and plan written before any edit |
| `WORK_RECOVERY.md` | the task checkpoint |
| `brief/OPS01_BRIEF.md` | the owner's assignment, verbatim |
| `evidence/` | the acceptance matrix and per-scenario evidence, check logs, baselines, archived non-official runs |
