# RUN_COMMANDS — the optional post-cap reentry cooldown per D1-pool book (GPU Phase 14; from the repository root on `main`)

Every evaluating Node process runs as `node --no-maglev …`. None of these commands starts an official optimization; an
official study needs the user's authorization, its own protocol and the preflight. `NODE` below is Node v24.21.0
(`.node-version`; on Apollo `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`).

## Rebuild and verify the accepted binary (any checkout of `main`)

```bash
sha256sum config/gpu-backend/acceptance.json   # 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87 (GPU Phase 14)
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87 \
  --binary research/gpu-phase14/build/gb14 --rebuild --device
# expected: VERIFIED; the rebuilt binary's sha256 = 3bdfc8bdd709088770cf4bdac38699a1dea7a628781c1204d57da9934067cf4c
```

`research/gpu-phase14/build/gb14` is git-ignored: `--rebuild` builds it reproducibly from the pinned sources
(`tools/gpu-backend/build.sh`, CUDA 13.2 user-space toolkit, `--fmad=false`, stripped) and compares the sha256 with the
record; or copy the preserved binary (REPORT §8). Out-of-band pin:
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json`. The verifier reads no market data.

## Post-record checks (record in force; inside the training-only sandbox)

```bash
# .cache/gpu-backend/datasets must be a local writable directory of THIS checkout (the gates export pool datasets there)
docs/integrations/2026-12-07-d1-cap-cooldown/scripts/post-record.sh 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87 <out dir> [--no-npm-test]
```

`tools/d1-cap-cooldown/sandbox.sh` binds the verified D24 byte-prefix cut files of the six eligible MSD1 symbols (DE, DIS,
GDX, ITB, IYT, VGT; through 2024-12-31; no COPX) and Priority 3's D19–D24 GDX/VGT cut files read-only and hides the
checkout's `data/` and `.cache/`; it expects them in the worktree layout of `scripts/worktree-env.sh`.

## Use the capability (a study that opts in, under its own protocol and authorization)

```ts
import { A04_CAP_GRID } from '../d1-hold-cap/domain.ts';
import { A04D_COOLDOWN_GRID } from '../d1-cap-cooldown/domain.ts';
// a candidate: { ..., cap: { version: 1, books: { 'D1:DE': { mode: 'on', days: 30 } } },
//                     cooldown: { version: 1, books: { 'D1:DE': { mode: 'on', sessions: 5 } } } }   (OFF: absent)
// a domain:    { version: 1, topology, books, emergency,
//                cap:      { version: 1, books: { 'D1:DE': { mode: 'search', allowOff: true, days: [...A04_CAP_GRID] } } },
//                cooldown: { version: 1, books: { 'D1:DE': { mode: 'search', allowOff: true, sessions: [...A04D_COOLDOWN_GRID] } } } }
// then d1PoolDomain(domain, { risk: true }) → openOfficialGpuSession({ ..., domain, poolDomain }) as docs/gpu/D1_POOLS.md §4
```

The live gate with cooldown domains (one preflight job; evaluates only the precommitted parity subjects):

```bash
GPU_POLICY_PURPOSE=official-optimization tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase14/live-gate-pool.ts --study research/<study> --door D24 --symbols DE,DIS,GDX,ITB,VGT \
  --policies search|fixed|off --caps search|fixed|single --cooldown search|fixed|single|off
```

## Engineering parity and benchmarks (non-official)

```bash
# cooled pool parity of seeded subjects on a pinned development door (CPU reference vs GPU; window check on the GPU logs)
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/pool-parity.ts --door D24 --symbols DE,DIS,GDX,ITB,IYT --mode off --cap all --cooldown common --subjects 100 \
  --options base,cost10 --label X --detail --risk --out <json outside results/>
# the planted cooldown classes and the CPU census with the removal oracle
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/cooldown-census.ts --out <json>
# throughput by size with a cap and a cooldown on every book (P2's command)
GPU_POLICY_PURPOSE=benchmark tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --cap all --cooldown all --out <json>
# the REPORT's benchmark tables from the raw JSON
python3 -I docs/integrations/2026-12-07-d1-cap-cooldown/scripts/bench-tables.py
```

## Reproduce the accepted campaign

`research/gpu-phase14/RUN_COMMANDS.md` (the frozen protocol's chain `chains/final.sh` with `START=<n>`, the generator
`tools/gpu-phase14/accept.ts`); about 8.3 hours on Apollo (the parity step 5.3 h, steps 3–84 3.0 h); a linked worktree with
real `node_modules` copies and the training-only sandbox (`scripts/worktree-env.sh`, `tools/d1-cap-cooldown/sandbox.sh`).
