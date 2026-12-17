# MSD1-SD05 — summary: 60 D1 pool compositions frozen for joint optimization

**Status:** stops at **Gate SD05** for the owner's review. A05A is not begun. Brief: `brief/BRIEF.md`
(owner authorization 17 Dec 2026). Protocol 1.0.0 (`PROTOCOL.md`, sha256 `da42126f…`) and `RULES.json` 1.0.0
(`c7c11630…`) were frozen and committed before any addition was computed (`freeze/protocol-freeze.json`, commit
`e9d82184`).

**Evidence class.** This is a retrospective, evidence-informed freeze of membership only. It is built from sealed
SD04 records (development window 2016-01-04 → 2024-12-31) by deterministic transformations. No strategy evaluation,
CPU replay, GPU job, market-data read or new cutoff was used, and no phenotype was chosen. Chronology on this
retrospectively selected universe is conditional. Nothing here is validation evidence or a claim of future
profitability or deployment readiness.

## The freeze

| Record | Content hash (canonical JSON; no timestamps or paths) |
|---|---|
| `results/SD05_FREEZE.json` (60 compositions, rationale, metrics, logs, alternatives, audit) | `ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7` |
| `results/registry.json` (all 1,023 subsets: eligibility, positions, disposition, reasons) | `384dacf238279f5d7233f4ab9f311eabe6761e072688806991e8e71da04f41f0` |
| `results/continuous-risk-exposure.json` (continuous risk, exposure, comparator) | `0fdc23ccfb32e39fb33960344062019e4526ff3a1ac87ee45478171b5eb3fcbd` |

- **All 40 compositions of SD04 Shortlist B are retained** (SD05-01 … SD05-40), in SD04 NEXT §2 order: 11 singles,
  12 pairs, 8 triples, 6 four-security sets and 3 five-security sets. All 8 strict chains are included.
- **20 additions outside B**, allocated exactly 5 / 5 / 3 / 4 / 3. No group fell short, no duplicate was used as
  padding and no quota changed.

| ID | Set | Group | Why (frozen rule) |
|---|---|---|---|
| SD05-41 | DE+GDX+IBB+XME+ITB | G1 omitted leader | nominal position 1, robust 16; C24 qualified, 10 of 78 tested centres qualified |
| SD05-42 | DE+GDX+XME+SLV+KBE | G1 omitted leader | robust position 2; 28 of 54 tested centres qualified |
| SD05-43 | DE+GDX+XME+XLV+KBE | G1 omitted leader | robust position 3; 11 of 48 qualified |
| SD05-44 | DE+GDX+XME+KBE+ITB | G1 omitted leader | robust and nominal position 4; 26 of 70 qualified |
| SD05-45 | DE+GDX+IBB+XME+SLV | G1 omitted leader | robust and nominal position 6; 25 of 103 qualified |
| SD05-46 | IBB+XLB+EWA+XLV | G2 risk near-miss | profitable legacy chain ($13,996); C19 banked DD over the cap by $1,217 |
| SD05-47 | XLB+EWA+SLV+XLV | G2 risk near-miss | $27,281; C19 banked DD over by $4,310 |
| SD05-48 | IBB+EWA+XLV | G2 risk near-miss | $9,504; C19 banked DD over by $4,465 |
| SD05-49 | DE+XLV+XBI | G2 risk near-miss | $84,789; three caps exceeded, worst by $5,178 (total $10,836) |
| SD05-50 | DE+SLV+XBI | G2 risk near-miss | $19,598; banked DD over in C19 and C21, worst by $6,021 |
| SD05-51 | DE+GDX+XME+EWA+KBE | G3 incomplete, promising | C21 and C23 abstained; C24 qualified, overall rank 9 |
| SD05-52 | DE+GDX+XME+XLB+KBE | G3 incomplete, promising | C23 abstained; overall rank 10 |
| SD05-53 | DE+GDX+IBB+XLV+KBE | G3 incomplete, promising | C21 abstained; overall rank 12 |
| SD05-54 | DE+IBB+SLV+XBI+ITB | G4 rescue (S6) | qualified rescue probe, C24 robust order 356 |
| SD05-55 | DE+GDX+IBB+SLV+ITB | G4 rescue (S6) | qualified rescue probe, robust order 409 |
| SD05-56 | DE+GDX+IBB+SLV+KBE | G4 control (S7) | qualified control probe, robust order 345 |
| SD05-57 | DE+GDX+XME+SLV | G4 control (S7) | qualified control probe, robust order 352 |
| SD05-58 | GDX+IBB+EWA+SLV+XBI | G5 weaker, W1 | median of the 606 C24-selected subsets (overall rank 303) |
| SD05-59 | DE+XME+EWA+KBE+XBI | G5 weaker, W2 | median of the 373 C24 abstentions selected at an earlier cutoff (rank 826) |
| SD05-60 | DE+IBB+EWA+SLV+KBE | G5 weaker, W3 | median of the 44 subsets never selected at any cutoff (rank 739) |

Of the eight audit examples, four are selected (all in G1: DE+GDX+XME+SLV+KBE, DE+GDX+XME+XLV+KBE,
DE+GDX+XME+KBE+ITB, DE+GDX+IBB+XME+ITB). The other four are eligible but not selected, because better-ordered
candidates filled every group they qualify for:

- DE+GDX+XME+KBE+XBI is the first G1 alternative (position 6).
- DE+XLB+EWA+SLV+XLV is the first G2 alternative (position 6).
- GDX+XME+SLV+KBE+XBI is at G2 position 14.
- GDX+XME+SLV+XLV+XBI is at G2 position 71.

## What the evidence says (report-only; nothing is requalified)

- **Reconciliation passed:**
  - 1,023 subsets;
  - C24 606 selected / 417 abstained;
  - legacy chain classes 8 strict / 12 legacy-only / 184 unsupported / 819 incomplete / 0 blocked;
  - 204 complete chains.
- **Continuous risk.** Only **2 of 204** complete legacy chains meet all three caps when banked-capital drawdown is
  carried across slice boundaries without reset: IBB+KBE and EWA, both strict and both in B.
  - Six of the eight strict chains fail the continuous banked-DD cap: DE, DE+SLV, DE+XBI, DE+XLB, DE+XLB+SLV and
    EWA+SLV.
  - The diagnostic DE+XBI is $54,510.86 (published ≈ $54,511).
  - 184 of 204 chains exceed the $35,000 report-only flag.
  - Flat-start continuous banked DD is **unavailable**: SD04 did not compute it, and it is never inferred.
- **Exposure is concentrated:**
  - GDX is in 33 of the 60 sets and DE in 31; DE+GDX appears together in 21.
  - One high-overlap cluster (Jaccard ≥ 0.6) holds 31 sets.
  - 14 of the 20 additions are five-security pools.
  - The additions add strong C24 neighbourhoods (G1, G3), repairable near-misses and probe and weak contrasts, but
    **no** complete chain that passes the continuous test (0 of 8).
- **Comparator.** 22 of the 60 C24 selected centres have a nominal net above N/original = N/emergency ($388,031,
  same window and economics). These are in-sample selections from about 1.15 M configurations, so **no claim** that
  any pool beats N is made.

## Verification and operations

- **Verification:**
  - The independent verifier (separate code reading 988 raw sealed SD04 records) passes 59 of 59 checks and
    reconstructs the freeze exactly.
  - Five permuted input orders give identical hashes.
  - 39 synthetic-fixture tests pass.
  - The handoff ZIP encloses the SD04 inputs needed to rerun the selection and the risk analysis offline. Its
    packaging stage proved this on a fresh extraction; the result is in `bundle/package.json`.
- **Preliminary phase (brief §3): PASS.** F1, F2 and F3 were each reproduced by frozen tests, then corrected:
  - F1: per-campaign supervision is distinguished from watchdog liveness.
  - F2: unknown worker enumeration fails closed with bounded escalation.
  - F3: ambiguous usage telemetry is charged conservatively.
  - Review findings R1–R7 were fixed after their own frozen regression tests.
  - Checks: unit suite 169/169, acceptance 31/31 (200 checks), compatibility probe 0 differences.
  - Delivery: `main` integration `aad74708`; watchdog snapshot `ad6d5ffc…` deployed at a 60 s interval.
  - Details: `preliminary/RESULTS.md`.
- **Campaign.** The supervised campaign `msd1-sd05` (policy 2.1.1, prefix `mtcsd`, the installed 60 s watchdog) runs
  these stages: preflight, selection, risk, verification, reports, seal, storage, commit, push and packaging, then
  Gate SD05.
  - The ledger caps evaluations and GPU-job seconds at 0.
  - Before launch it was rehearsed on synthetic fixtures with real user units (`rehearsal/`). The rehearsal found:
    - RF1: a zero GPU-time stage reservation becomes a 1-second runtime cap, so no stage reserves.
    - RF2: a missing rehearsal flag on a precondition (fixed).
  - Live health, the source commit, the ZIP's bytes and SHA-256, and conversation delivery are recorded after the
    gate in `bundle/DELIVERY.md`.

## Status labels

- **Verified:** reconciliation; the freeze, registry and risk derivations (independent reconstruction and
  determinism); continuous risk where SD04 retained the data; seals and checksums; the rehearsal scenarios R1–R5;
  offline reproduction from the ZIP.
- **Simulated:** host-restart recovery (no reboot was authorized).
- **Unavailable:** flat-start continuous banked DD; continuous banked DD through C19 and C21 (the slice paths were
  not retained); C24 metrics of the 5 C24 abstentions among the 60.
- **Untested:** any A05 runner (none exists or was built).
- **Pending owner decision:** acceptance of the freeze at Gate SD05; RF1 (a campaign-tool follow-up); A05A (a separate
  brief, pilot and sizing gate). See `NEXT.md`.
