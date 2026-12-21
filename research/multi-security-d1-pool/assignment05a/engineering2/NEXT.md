# MSD1-A05A — after Gate A05A-ENG-READY-2 (owner review)

**Status at the gate: WAIT FOR PLATFORM EVALUATION.** All the offline work in the brief of 2026-12-20 is done and verified (`MATRIX.md`). What remains needs either the real device and data, or a production change to the host's campaign tooling. Both need the owner's separate, explicit approval.

**Nothing is authorized beyond the gate.** Nothing is queued, reserved, scheduled or reachable by automatic recovery. The allowance stays at 0 requested evaluations, 0 GPU jobs, 0 GPU-job seconds and no market data (D1). Every figure below is a proposal.

## A1 — the smallest real acceptance request (for later review)

Prerequisite: the owner confirms the platform evaluation is finished. Only then can the owner approve, amend or decline the request below. The full itemization is `acceptance/EA_PROPOSAL.v2.md`, with a blank result template in `EA_RESULT_TEMPLATE.v2.json`; it supersedes `../engineering/acceptance/ACCEPTANCE_REQUEST.json`.

| Limit | Proposed (v2) | v1 (19 Dec) |
|---|---:|---:|
| GPU requested evaluations (incl. room for one retry) | 5,613 | 5,613 |
| CPU-reference requested evaluations (incl. room for one retry) | 2,365 | 2,355 |
| Worst actual total with the single neutral retry | **7,562** | — |
| GPU reservations ("jobs") | 13 (12 planned + 1 retry) | 13 |
| GPU-job seconds, aggregate (enforced on its own) | **1,170** | 1,170 |
| Per-try hard stop / live deadline | **90 s** / 99 s | 120 s |
| Neutral retries across the package | 1 (`caps.retries`, ER-19) | 1 (not enforced package-wide) |
| CPU wall / total wall | 90 min (modeled 81 min) / 4 h (modeled ≤ 2.79 h) | 90 min / 4 h |
| Storage | 3 GiB | 3 GiB |
| Market-data files (SD03 prefix doors, re-verified at use) | 8: D19 DE, GDX, IBB, KBE, SLV, XLB, XME; D21 DE | 8 |

Refused in every case: D23, D24, FULL, any 2025+ data, validation inputs and refreshed data.

If approved, the agent writes a decision record that quotes the approval. A separate acceptance-only campaign (policy 2.2.0, a terminal owner gate) then runs EA-0 to EA-5 and stops at **Gate A05A-ENG**. Each charge counts toward the cumulative 50,000,000 requested and 144,000 GPU-job-second ceilings.

## R1 — release decisions (production tooling; not deployed)

| Item | What it changes | Tested on | Needs |
|---|---|---|---|
| HG-2 host guard (campaign tool) | Required, fresh and valid `memory.current`/`memory.peak`/`memory.events` for the live slice; fails closed on loss | Disposable D1 units: campaign suite, the acceptance matrix, `hostguard_scenario.py` (`hostguard/HOST_TESTS.md`) | Owner approval of `../engineering/hostguard/HG2_UPGRADE.md`; then installation as a new snapshot by the controlled upgrade procedure, with the old snapshot `6726b14b` kept for rollback |
| F1 watchdog onset fix | Stores `failingSinceEpoch` exactly, so escalation can no longer fire one pass late from sub-microsecond rounding | S36/S37, campaign suite 258 OK | Same release as HG-2 (one new snapshot), approved by the owner (D5 restricts it to offline) |
| W1 start race and HG-2 teardown race (ER-26) | The watchdog no longer counts a restart for a campaign that is still starting; HG-2 accepts the attempt's own verified exit record when the cgroup is gone first | Frozen-before-repair tests, the campaign suite (264 OK), acceptance pass 2 and the s08 rerun after T3, RF1, and `hostguard_scenario.py` (`hostguard/HOST_TESTS.md`) | The same single candidate snapshot as HG-2 and F1, under the same approval |

Until approved, the production watchdog `6726b14b0120aa4c` stays installed and protects existing work. The A05A runner's own in-job guard (E3, `guard.ts`) is part of the job code and needs no host release.

## Deferred host tests (unverified)

- Real host reboot recovery (deferred since OPS01A: simulated restarts only).
- G7 faults on the official backend with a real GPU server child (EA-3; mocked here).
- A05A's real-device VRAM peak (declared 12,288 MiB, to be replaced by the EA measurement), real call timings and throughput stability.
- HG-2 on production units (disposable units only so far).
- Off-host notifications (deferred; local outbox only).

## After A1 (each a separate approval)

1. **Review of the EA evidence** at Gate A05A-ENG.
2. **Standalone pilot (G3b)**, by `pilot/PILOT_SPEC.v3.json`, without PA (D4). Its cost is 419,279 requested and 850 GPU s normally, 608,776 and 2,905 GPU s in the worst case; EA credit applies only to P0's D19 gate. The pilot has a prepared inconclusive outcome.
3. **Sizing review.** `pilot/FORECAST.v3.json` puts the conservative all-60 projection at 151,039 GPU-job s. At prior spend 0 that is **modeled infeasible** against the 144,000 s ceiling with the 1.10 × rule (margin −22,142.9 s); the central projection passes (+81,126.5 s). The measured sizing stop governs: if measured pilot time fails §7.3, the campaign stops for an owner decision. The research is never shrunk to fit.
4. **Full 60-composition campaign**, only with a separate explicit approval. A05B onward and validation stay unauthorized.

## What remains unverified

There is no real-data or real-device evidence for any A05A code path: device parity, timing, VRAM, real door reads. Every A05A count is from fixtures and is simulated.
