# RUN_COMMANDS — D1 emergency protection on the GPU (verified; from the repository root on `main`)

Every evaluating Node process runs as `node --no-maglev …`. None of these commands starts an official optimization; an
official study needs the user's authorization, its own protocol and the preflight.

## Verify the inherited acceptance

```bash
sha256sum config/gpu-backend/acceptance.json   # 475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3 (GPU Phase 11)
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3 --binary research/gpu-phase11/build/gb11 --rebuild --device
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test \
  src/gpu-backend/tests/policy.test.ts src/gpu-backend/tests/enforcement.test.ts src/d1-emergency/tests/*.test.ts
```

`research/gpu-phase11/build/gb11` is git-ignored: `verify-acceptance.sh --rebuild` rebuilds it reproducibly from the
pinned sources (`tools/gpu-backend/build.sh`) and compares the sha256.

## Use the capability (in a study that opts in)

- **Fixed policy:** declare `{ mode: 'fixed', policy }` for the book in the study's `EmergencyDomain` and pass the decoded
  configuration on every `EvalLab.evalMany` item (`emergency`). N/emergency's policy: `{ family: 'AND', tBps: 975, n: 1,
  rBps: 100 }` on `D1:GDX` (or `emergencyOfOverlay(nEmergencyOverlay())`).
- **Optimizable policy:** declare `{ mode: 'search', allowOff, families, tBps, n?, rBps? }` inside the supported domain;
  append `emergencyGenes(domain)` to the genome; decode with `decodeEmergencyGenes`.
- **Official gate:** `domain = withEmergencyDomain(baseDomain, grid, emergencyDomain)` in `openOfficialGpuSession`.
- Worked, tested examples: `docs/gpu/D1_EMERGENCY.md` §3, `tools/gpu-phase11/emmini.ts` (a fixed-seed search on the
  common machinery), `src/d1-emergency/tests/gpu-interface.test.ts` (EvalLab items and keys).

## Engineering parity and verification (non-official)

```bash
# parity of seeded emergency subjects on a door (CPU reference vs GPU, the parallel host path)
GPU_POLICY_PURPOSE=parity-test node --no-maglev --expose-gc --experimental-transform-types tools/gpu-phase11/parity.ts \
  --door D24 --options base --emergency mixed --random 200 --label X --out /tmp/<dir>/x.json
# N/emergency at the pinned endpoints: production overlay replay = generic CPU = GPU; the sealed study details
GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase11/anchors.ts --out /tmp/<dir>/anchors.json
# the one-ulp boundary census (CPU reference)
GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase11/boundary-census.ts --seeds 0,1 --out /tmp/<dir>/census.json
# throughput OFF vs ON
GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/gpu-phase11/throughput.ts --door D24 --n 8192 --reps 3 --out /tmp/<dir>/t.json
# diagnostics of one CPU run (exits funded/virtual, episodes, releases): src/d1-emergency/diagnostics.ts emergencyDiagnostics
```

## Reproduce the accepted campaign

`research/gpu-phase11/RUN_COMMANDS.md` (the pre-freeze inputs, the 43-step `chains/final.sh`, the generator).

## The vintage registry

```bash
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/data-partition/tests/datasets.test.ts
npm run datasets -- vintages          # the recorded vintages (VGT, GDX through 2026-12-01)
```

## N/emergency (unchanged; CPU)

```bash
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window all
```
