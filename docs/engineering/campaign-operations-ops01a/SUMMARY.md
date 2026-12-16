# OPS01A — summary

**Status: COMPLETE. Stopped at Gate OPS01A (owner review). Nothing further has been started: no SD05 or A05A.**

The OPS01 campaign tool had six review findings. All six were reproduced on the accepted OPS01 tool, fixed and
verified on real systemd units. A permanent handoff-delivery rule was added. The reusable result is on `main`, merged
into the research branch, and the production watchdog now runs it.

## Findings

| Finding | Reproduced | Fixed | Evidence |
|---|---|---|---|
| F1: budget ledger integrity: strict values, truthful overruns with incidents, fail-closed replay | yes (15/16 probe cases defective) | yes | s18, 16 budget unit tests, probe 0 defective |
| F2: checkpoints verified before any continuation; clean restarts | yes | yes | s17 (valid resume + 7 corruptions fail closed) |
| F3: no unsupervised worker: ownership-verified safe stop, unresolved critical state, first-heartbeat rule | yes | yes | s19, s08 (stronger invariant) |
| F4: notifications delivered after terminal states, bounded, deduplicated | yes | yes | s20, s21, s24 |
| F5: only meaningful, monotonic progress resets the deadline | yes | yes | s22 |
| F6: runtime disk reserve stops a running stage at a safe point | yes | yes (sampling-based) | s23 |
| H: handoff ZIPs attached directly in the Claude conversation | — (policy) | yes: policy §16, pointers, gate marker, CLI | s24; this assignment's ZIP |

## Acceptance

| Check | Result |
|---|---|
| Official real-unit matrix (17 OPS01 scenarios + p1 + s17–s24) | **25/25 PASS, 158/158 checks**, no unit left |
| Unit tests | 61/61 |
| End-to-end example campaign | COMPLETE at Gate EXAMPLE |
| GPU policy test (merge gate) | 11/11 |
| GPU fingerprint | unchanged (`21bd4272…`) |
| Seals on the research branch | SD04 5,616/5,616; study 1,253/1,253; seal-protect 0 differences; SD04 code digest = AM4 freeze |

Every trial failure was either a product bug that was fixed (four) or a harness/fixture defect, documented as
amendments A1–A5 with no assertion weakened.

## Delivery

| Where | Result |
|---|---|
| Task branch | `engineering/campaign-operations-hardening`: reports, evidence and the handoff ZIP |
| `main` | `12cc9711`: reusable code, tests, policy **2.0.0**, documentation and provenance only; OPS01's ZIP kept |
| Research branch | `research/multi-security-d1-pool` `d7cf580c`: `main` merged, roadmap and recovery updated |
| Production watchdog | Upgraded to snapshot `efc24c8304ad1f1d` and verified with real 60 s passes; rollback kept |
| Handoff ZIP | `bundle/campaign-operations-ops01a-handoff.zip`, attached in the conversation (size and sha256 in `bundle/DELIVERY.md`) |

## Scope

- No market data; zero GPU evaluations; no external notification configuration; no reboot or logout; no unrelated work
  disturbed.
- Not verified: real reboot recovery and phone delivery. Both are owner-deferred.

## Next

Gate OPS01A (`NEXT.md`), then SD05 under its own brief. The plan is unchanged: 60 compositions; A05A at 720 core jobs,
≈ 37.3 M evaluations, ceilings 50 M / 40 GPU-job hours. This is not an authorization.
