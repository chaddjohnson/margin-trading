# MSD1 A05A — next: owner decisions at Gate SD05 (blocked handoff)

Nothing below is authorized or started. A05A preparation, any pilot and any full A05A run remain unauthorized. **Never
queue or pre-schedule A05A.**

## 1. Minimum approval needed to continue

These items match the brief's §1.2 proposals. Each needs an explicit owner decision, recorded in the study
`ROADMAP.md` with its source and scope. A reply can approve, change or reject each item separately.

| ID | Text to confirm or change | If approved, unlocks | If rejected or deferred |
|---|---|---|---|
| SD05-G1 | "Accept the exact frozen 60 (`SD05_FREEZE.json` content `ea06a208…`) as conditional research membership, unchanged." | A05A membership; fixtures; pilot subject choice; 60-composition projections | A05A stays blocked; a different membership needs its own decision |
| SD05-G2 | "Fix RF1 inside A05A preparation, with its own narrow frozen test and acceptance record (no disabled budget enforcement)." | RF1 reproduction, fix, acceptance rerun, compatibility and policy suites | RF1 stays open. A05A CPU-only stages must then avoid zero-second GPU reservations, as SD05 did |
| SD05-G3a | "Authorize A05A preparation (brief §1.3, §3–§5): reconciliation, scoped implementation, protocol, offline tests, synthetic rehearsals, passive host observation, pilot design and costing. No market replay, official evaluation or real GPU work." | All preparation | Nothing further |
| SD05-G3b | "Authorize / do not authorize a bounded pilot, with allowances of __ requested evaluations and __ GPU-job seconds, inside the cumulative A05A ceilings of 50,000,000 / 144,000 s." | The paired A/B pilot (draft §6), only after preparation passes | Preparation ends with a proposed pilot matrix and exact bounds for review, before any charged operation |
| SD05-G4 | "Keep `re-40-25-25@1.0.0` strict three-cap chronology. Continuous-risk verification and reporting are supplementary for A05A. Any stronger qualification or deployment rule is a separate decision." | The A05A protocol's risk section | The protocol cannot be frozen |

Also needed once preparation is authorized: a choice on conflict **C1**.

- **Recommended:** merge `main` into the study branch and adopt standard 6.0.0 / policy 2.2.0. These are the
  stricter current rules (a new storage lifecycle stage).
- **Alternative:** retain 5.0.0 by explicit amendment. That is permitted only where no stricter current rule is
  weakened.

## 2. Known costs (planning basis, unchanged; not a guarantee)

The arithmetic below was rechecked. Nothing was measured: no pilot, no timing, no host baseline.

| Component | Calculation | Requested |
|---|---|---:|
| Core search | 60 × 4 cutoffs × 3 arms × 50,000 | 36,000,000 |
| Confirmation | 60 × 4 × 10 centres × 394 | 945,600 |
| Job-gate charges | 720 × 29 | 20,880 |
| Subtotal | | 36,966,480 |
| +1 % contingency, rounded up | 36,966,480 × 1.01 = 37,336,144.8 | 37,336,145 |
| Cumulative ceilings | | 50,000,000 requested; 144,000 GPU-job s (40 h) |

**Unmeasured, to be supplied by preparation and the pilot:**

- selection draws (2 × 128 per selection) and whether they fit inside or add to the 50,000;
- slice replays and detail;
- per-job setup and the session smoke and parity gates;
- one-time dataset loads;
- GPU-job seconds per book size, cutoff and arm;
- CPU downstream memory (SD04 chains needed a 24,576 MiB old space);
- storage peaks;
- Multica impact in both directions;
- shared-or-separate GPU status.

SD04's 12.0–25.9 GPU-job-hour estimate is context only.

## 3. Order of work after approval (plan only)

1. Record the decisions, and merge `main` if C1 is approved. Then rerun `evidence/verify_gate_sd05.sh`, seals and
   checksums.
2. RF1: reproduce with a frozen failing test in a temporary root, fix it, rerun acceptance, compatibility and policy
   tests (if G2 is approved).
3. A05A protocol, adoption and preflight. Then:
   - reconstruct the SD04 continuous paths from the sealed `security-discovery04/results/replay/` records. SD05
     reported per-slice and flat-start continuous DD as unavailable; check that claim against `replay.ts` and
     `replay_core.ts` before proposing any costed recovery;
   - concentration-diagnostics plan.
4. Build the actual runner as a supervised campaign adapter, with D1 resource sampling and holds. Test it end to end on
   synthetic workloads with mocked telemetry.
5. Passive host baseline (≥ 5 min) under frozen machine-readable thresholds. Determine whether the GPU is shared with
   Multica from host device ownership only.
6. Pilot design, frozen and costed. Stop for review before the first charged operation unless G3b gave allowances.

## 4. Guards

- Never relaunch `msd1-sd05` or the SD04 controller. Never restart SD05 from the packaged snapshot.
- Never enter, inspect, pause or reprioritize the Multica VM. No host-wide changes.
- No market data, no 2025+ reads, no evaluation and no GPU work until the applicable approval is recorded.
