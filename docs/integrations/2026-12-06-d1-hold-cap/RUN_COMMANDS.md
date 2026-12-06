# RUN_COMMANDS — the optional unconditional maximum hold per D1-pool book (GPU Phase 13; from the repository root on `main`)

Every evaluating Node process runs as `node --no-maglev …`. None of these commands starts an official optimization; an
official study needs the user's authorization, its own protocol and the preflight. `NODE` below is Node v24.21.0
(`.node-version`; on Apollo `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`).

## Rebuild and verify the accepted binary (any checkout of `main`)

```bash
sha256sum config/gpu-backend/acceptance.json   # 50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361 (GPU Phase 13)
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361 \
  --binary research/gpu-phase13/build/gb13 --rebuild --device
# expected: VERIFIED; the rebuilt binary's sha256 = 376a4dc559b86f922d11bff3fe26d83a554eba2cd6ad019c3c4dbaf48dcca7ce
```

`research/gpu-phase13/build/gb13` is git-ignored: `--rebuild` builds it reproducibly from the pinned sources
(`tools/gpu-backend/build.sh`, CUDA 13.2 user-space toolkit, `--fmad=false`, stripped) and compares the sha256 with the
record; or copy the preserved binary (REPORT §8). Out-of-band pin:
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase13-50f66897.json`. The verifier reads no market data.

## Post-record checks (record in force; inside the training-only sandbox)

```bash
# .cache/gpu-backend/datasets must be a local writable directory of THIS checkout (the gates export pool datasets there)
docs/integrations/2026-12-06-d1-hold-cap/scripts/post-record.sh 50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361 <out dir> [--no-npm-test]
```

`tools/d1-hold-cap/sandbox.sh` binds the verified D24 byte-prefix cut files of the MSD1 symbols (through 2024-12-31) and
Priority 3's D19–D24 GDX/VGT cut files read-only and hides the checkout's `data/` and `.cache/`; it expects them in the
worktree layout of `scripts/worktree-env.sh`.

## Use the capability (a study that opts in, under its own protocol and authorization)

```ts
import { A04_CAP_GRID } from '../d1-hold-cap/domain.ts';
// a candidate: { ..., cap: { version: 1, books: { 'D1:COPX': { mode: 'on', days: 30 } } } }   (OFF: absent)
// a domain:    { version: 1, topology, books, emergency, cap: { version: 1, books: {
//                  'D1:COPX': { mode: 'search', allowOff: true, days: [...A04_CAP_GRID] }, 'D1:DE': { mode: 'fixed', days: 30 } } } }
// then d1PoolDomain(domain, { risk: true }) → openOfficialGpuSession({ ..., domain, poolDomain }) as docs/gpu/D1_POOLS.md §4
```

The live gate with cap domains (one preflight job; evaluates only the precommitted parity subjects):

```bash
GPU_POLICY_PURPOSE=official-optimization tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase13/live-gate-pool.ts --study research/<study> --door D24 --symbols COPX,DE,DIS,GDX,ITB \
  --policies search|fixed|off --caps search|fixed|single|off
```

## Engineering parity and benchmarks (non-official)

```bash
# capped pool parity of seeded subjects on a pinned development door (CPU reference vs GPU)
GPU_POLICY_PURPOSE=parity-test tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/pool-parity.ts --door D24 --symbols COPX,DE,DIS,GDX,ITB --mode off --cap common --subjects 100 \
  --options base,cost10 --label X --detail --risk --out <json outside results/>
# the planted cap scenarios and the CPU census
GPU_POLICY_PURPOSE=parity-test tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/cap-census.ts --out <json>
# throughput by size with a cap on every book (P2's command; capacity statuses re-evaluated on the GPU as GpuPool does)
GPU_POLICY_PURPOSE=benchmark tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --cap all --out <json>
# the REPORT's benchmark tables from the raw JSON
python3 -I docs/integrations/2026-12-06-d1-hold-cap/scripts/bench-tables.py
```

## Reproduce the accepted campaign

`research/gpu-phase13/RUN_COMMANDS.md` (the frozen protocol's chain `chains/final.sh` with `START=<n>`, the generator
`tools/gpu-phase13/accept.ts`); about 7 hours on Apollo (the parity step 4.3 h, steps 5–73 2.7 h); a linked worktree with real
`node_modules` copies and the training-only sandbox (`scripts/worktree-env.sh`).
