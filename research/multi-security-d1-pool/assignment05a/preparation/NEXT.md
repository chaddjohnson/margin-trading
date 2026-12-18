# MSD1-A05A — next: owner decisions at Gate A05A-PREP

Nothing below is authorized or started. **No pilot or full A05A stage exists, is scheduled or holds a reservation**,
and the preparation campaign ends at its terminal gate (restarts cannot cross it). Authorized spend so far:
**0 requested evaluations / 0 GPU-job seconds** (G3b deferred).

## 1. Readiness verdict

**Ready for an owner decision on the pilot. Not ready to run a pilot today.** The preparation is complete and
verified for everything that can be checked without market data or evaluation. One engineering item stands between an
approval and a runnable pilot: the official A05A search core (§3, item E1). It was deliberately not built here
because its own acceptance needs real strategy evaluation (a CPU-reference mini-optimization) and the GPU parity
procedure, which this preparation forbids. Registering it as an official entrypoint would also make the GPU
acceptance record STALE, with no in-scope way to re-accept it.

## 2. Decisions requested

Each item can be approved, changed or rejected separately. The quoted text is what an approval would record.

| ID | Text to confirm or change | Unlocks | If deferred or rejected |
|---|---|---|---|
| P-E1 | "Authorize the implementation and acceptance of the official A05A search core (E1) and the seeded-arm seed import (E2), including the CPU-reference parity mini-optimization (`GPU_POLICY_PURPOSE=parity-test`) and the GPU parity procedure (`docs/gpu/PARITY_CHECKLIST.md` §2a, or §2 if the evaluation manifest changes) on development data, outside the A05A budget." | a runnable pilot | the pilot cannot run; the runner's official backend keeps refusing (exit 5) |
| G3b | "Authorize the bounded A05A pilot of `pilot/PILOT_SPEC.json` with allowances of **767,529 requested evaluations AND 3,410 GPU-job seconds**, inside the cumulative A05A ceilings of 50,000,000 / 144,000 s, after P-E1 passes. Stop at the pilot review gate." | pilot P0–P7 and the paired A/B (PA) | no measurement exists; all-60 projections stay MODEL |
| D-R1 | "For A05A's supplementary continuous-risk report use: (a) the sealed A04D rule only / (b) the gap-aware rule only / (c) both, labelled." Recommended: **(c)**. Neither is a qualification rule (G4). | the continuous-risk report section | A05A reports both, labelled, pending the decision (protocol §9.3) |
| ALT6 | "The six alternatives referred to in the authorization are: …" (names or configuration IDs). | their context rows | the comparison omits them, disclosed |
| GPU-M | Note (no approval needed now): the conservative model is **39.0 h of 40 h** (margin 3,596 s ≈ 1.0 h); a 10 % uniform throughput loss already exceeds 40 h (43.33 h). The pilot's sizing stop (protocol §7.3) decides with measured rates. If measured rates do not fit, the options in §4 are owner decisions. | — | — |

A full A05A campaign needs **another separate explicit approval** after the pilot review. Nothing later is
authorized.

## 3. Engineering items before a pilot can run (need P-E1)

| ID | Item | Acceptance |
|---|---|---|
| E1 | Official A05A search core (TypeScript; `openOfficialGpuSession` → `GpuPool` → `EvalLab`, `openJob`, started through `officialRunner.ts`): Sobol screen, rungs, NSGA-II, refinement, selection families, confirmation jobs, slice rows, §5.9, §2.6 reruns | unit tests; CPU-reference mini-optimization parity; entrypoint registration; parity checklist §2a/§2; the runner's E2E fault matrix repeated with the official backend |
| E2 | Seeded-arm seed import (SD03 banks at the cutoff + SD04 Ck selections, cutoff-eligible only) | a reviewed seed manifest per (composition, cutoff) with sources and hashes; a test that no later-cutoff source is reachable |
| E3 | Worker-side host-guard boundary checks in the official backend (job/batch boundaries) | synthetic fault test with mocked telemetry (s32 pattern) |

## 4. If the pilot's measured rates do not fit 40 GPU-job hours (owner options, none pre-approved)

| Option | Effect | Decision needed |
|---|---|---|
| O-a | Stop at the sizing gate; report the measured shortfall | none (default, protocol §7.3) |
| O-b | Raise the GPU-time ceiling for A05A | owner; standard budget amendment |
| O-c | Reduce E per job (core search below 50,000) | owner; changes the frozen search design (new protocol version) |
| O-d | Fewer compositions or cutoffs | owner; changes SD05-G1 membership use |
| O-e | Split A05A into two campaigns under one cumulative ceiling | owner |

## 5. Open issues carried forward

1. D-R1 (escalated): the sealed A04D continuous rule ignores the boundary gap (`risk/RISK_RECONSTRUCTION.md` §4).
2. The six "alternatives": not identifiable from repository records.
3. The official backend and every real-data gate G1–G8 are pending (`pilot/FUTURE_ACCEPTANCE.md`).
4. Host guard limits (`REPORT.md` §2): sampling every 5 s for guarded campaigns; a slice near its MemoryHigh is an
   immediate hold (page cache counts, so false holds are possible); an OOM is critical, never retried; interference is
   declared with `campaign.py hold`, not detected; the throughput-degradation and imminent-OOM rules of THRESHOLDS-v2 are
   not implemented in the supervisor (the runner/pilot apply them).
5. Real reboot recovery and off-host notification remain unverified (earlier owner deferrals).
6. Preflight data pins were not re-hashed (no market data reads); the pilot's P0 verifies them.
