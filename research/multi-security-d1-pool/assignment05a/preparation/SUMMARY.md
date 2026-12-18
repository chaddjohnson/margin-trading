# MSD1-A05A preparation — summary (stopped at Gate A05A-PREP)

**Status: preparation complete; stopped at Gate A05A-PREP for the owner's decision. The pilot and the full A05A are
not authorized and nothing is scheduled.** Spend: **0 requested evaluations, 0 GPU-job seconds**. No market data was
read, no strategy was evaluated, no GPU computation ran, and the QEMU/KVM workload was never touched.

Authority: owner authorization of 2026-12-18 (`../brief/CONTINUATION_2026-12-18_PREPARATION_AUTHORIZATION.md`),
decisions SD05-G1, G2, G3a, G3b (deferred, 0 / 0), G4, C1 and C2 (`DECISIONS.json`). Details: `REPORT.md`; decisions
requested: `NEXT.md`; how to check: `VERIFY.md`.

## Readiness verdict

**Ready for the pilot decision; not runnable until the official search core exists (decision P-E1).** Everything
that can be verified without market data or evaluation passed. The official A05A backend was deliberately not built:
its acceptance needs real strategy evaluation and the GPU parity procedure, which this preparation forbids.

## Decision table

| ID | Request | Recommendation |
|---|---|---|
| P-E1 | Implement and accept the official A05A search core and the seeded-arm import (parity checks on development data, outside the A05A budget) | approve; required before any pilot |
| G3b | Pilot allowance **767,529 requested evaluations AND 3,410 GPU-job seconds** (inside 50 M / 144,000 s) | approve after P-E1 |
| D-R1 | Continuous-risk basis for the supplementary report: A04D, gap-aware, or both labelled | both, labelled |
| ALT6 | Name the six "alternatives" (not identifiable from the records) | owner list |
| GPU-M | Conservative model 39.0 h of 40 h (margin ≈ 1.0 h); 10 % throughput loss → 43.33 h | decide at the pilot's sizing stop |

## What was done

| Item | Result |
|---|---|
| C1 integration | `main` `5e13b610` merged (`1f068036`), tree equal to the reviewed trial merge; standard 6.0.0 / policy 2.2.0 for A05A; 12 prior preflights PASS on their pinned 5.0.0; integration verifier 13/13 PASS |
| G2 RF1 | frozen reproducer: old tool 6/15 FAIL, fixed tool 15/15 PASS; GPU-time guard binds only GPU stages |
| D1 host guard (§4/§5) | opt-in persisted resource holds from the frozen THRESHOLDS-v2; 240 unit tests OK; s32 16/16 |
| Campaign tool acceptance (final tool `6726b14b…`) | full matrix **33/33 PASS (231 checks)**, RF1 15/15, 240 unit tests OK |
| G4 continuous risk | SD04 paths found (1,709 / 1,709 legacy); 204 / 204 sealed values reproduced to the cent; **D-R1 escalated** |
| Integration verifier (final tree) | 13/13 PASS |
| Protocol | `../PROTOCOL.md` 1.0.0 + `../AMENDMENTS.md` (A1, O1, O2); standard 6.0.0 adoption; preflight PASS (data-less) |
| Plan (MODEL) | 720 search + 240 confirmation jobs; **39,253,808 requested** (margin 10.75 M to 50 M); GPU 15.35 h central / **39.0 h conservative** |
| Runner | synthetic backend, causal sealing, reserve/settle, checkpoint/resume; official backend refuses; **E2E fault matrix PASS (4 groups, 26 checks)**; 3 runner defects found by the trials and fixed |
| Pilot | inert spec P0–P7 + paired A/B; allowance 767,529 / 3,410 proposed; result tables empty by design |
| C2 watchdog | production watchdog upgraded `ad6d5ffc` → **`6726b14b`** at an idle boundary (precheck, compat, rehearsal, install, verify, 3 natural passes); rollback proven, not needed |
| Host | passive only; clean baseline-2; THRESHOLDS-v2 frozen; VM untouched |

**No measured A/B claim or concurrent clearance exists at this gate.** All projections are MODEL figures.
