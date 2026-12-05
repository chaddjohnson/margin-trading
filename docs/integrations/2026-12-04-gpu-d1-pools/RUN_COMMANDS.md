# RUN_COMMANDS — D1-only pools of up to five books on the GPU (verified; from the repository root on `main`)

Every evaluating Node process runs as `node --no-maglev …`. None of these commands starts an official optimization; an
official study needs the user's authorization, its own protocol and the preflight. `NODE` below is any Node v24.21.0
(`.node-version`); on Apollo `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`.

## Rebuild and verify the accepted binary (any checkout of `main`, including a fresh one)

```bash
sha256sum config/gpu-backend/acceptance.json   # 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d (GPU Phase 12)
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d \
  --binary research/gpu-phase12/build/gb12 --rebuild --device
# expected: VERIFIED; the rebuilt binary's sha256 = 0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43
```

`research/gpu-phase12/build/gb12` is git-ignored. `--rebuild` builds it reproducibly from the pinned sources with
`tools/gpu-backend/build.sh` (CUDA 13.2 user-space toolkit at `/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit`,
`--fmad=false`, stripped) and compares its sha256 with the record; `--device` checks the RTX 5090's identity and runs
the smoke kernel. A clone also needs the git-ignored generated sources (`src/four-family/generated`) and, for data, the
canonical files under `data/` (never copied by these commands). The out-of-band pin of the record is
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json`.

## The record-in-force checks, the live gates and the preflight (post-record; `results/post-record/`)

```bash
# needs .cache/gpu-backend/datasets as a writable directory of THIS checkout (the gates export pool datasets there)
docs/integrations/2026-12-04-gpu-d1-pools/scripts/post-record.sh 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d <out dir> [--no-npm-test]
```

It runs (each in the read-only data sandbox `tools/n-emergency/sandbox.sh`): the record-in-force tests (policy / merge
gate, enforcement, the emergency and pool suites), `verify-acceptance.sh --rebuild --device`, the live official gate for
the legacy topology (`tools/gpu-backend/official-preflight.ts`, pilot domain) and with an emergency domain
(`tools/gpu-phase12/live-gate-emergency.ts`), the live official gate with D1-pool domains
(`tools/gpu-phase12/live-gate-pool.ts`: five books with every policy searchable, five books with N/emergency's policy
fixed on the first book, four books (DE, DIS, GDX, VGT) searchable, three books OFF), the two refusals (purpose
`diagnostic`; a process without `--no-maglev`: exit 3), every study's preflight (`src/research-standard/main.ts --all`)
and `npm test` in a contained unit.

## Use the capability (in a study that opts in)

`docs/gpu/D1_POOLS.md` §4 (verified example) and §7 (commands). The example programs:

```bash
GPU_POLICY_PURPOSE=cpu-reference $NODE --no-maglev --experimental-transform-types docs/gpu/examples/d1-pool-adoption.example.ts
GPU_POLICY_PURPOSE=cpu-reference $NODE --no-maglev --experimental-transform-types docs/gpu/examples/msd1-pool-adapter.example.ts
```

## Engineering parity and benchmarks (non-official)

```bash
# pool parity of seeded subjects on a pinned development door (CPU reference vs GPU through the parallel host path)
GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase12/pool-parity.ts --door D24 --symbols GDX,VGT,COPX,ITB,IYT --mode mixed --subjects 200 \
  --options base,nextopen --label X --detail --risk --out <json>
# throughput by size (P2's command) and the legacy path (the before-change tool and seeds)
GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase12/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --cpu --out <json>
GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase12/bench-legacy.ts --door D24 --n 8192 --reps 3 --out <json>
# the CPU reference's evaluation-only throughput (12 child processes), after the campaign on an idle machine
GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  docs/integrations/2026-12-04-gpu-d1-pools/scripts/cpu-pool-throughput.ts --workers 12 --n 480 --one 24 --out <json>
# the REPORT's benchmark tables from the raw JSON
$NODE --no-maglev docs/integrations/2026-12-04-gpu-d1-pools/scripts/bench-tables.mjs --cpu <cpu json>
# compiler resources
/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit/bin/cuobjdump --dump-resource-usage research/gpu-phase12/build/gb12
```

## Reproduce the accepted campaign

`research/gpu-phase12/RUN_COMMANDS.md`: the pre-freeze inputs, the 61-step `chains/final.sh` (fail-fast, `START=<n>`
resumes; launched through `tools/gpu-phase12/launch-slice.sh`, a contained systemd unit inside the data sandbox) and the
generator `tools/gpu-phase12/accept.ts`.
