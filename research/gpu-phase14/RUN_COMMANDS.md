# RUN_COMMANDS — GPU Phase 14 (from the worktree root; every data-reading command inside the training-only sandbox)

Every Node process runs as `node --no-maglev …`. The campaign is NON-OFFICIAL (purposes parity-test / benchmark).
`NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`. Worktree:
`/home/chad/.local/share/margin-trading-worktrees/d1-cap-cooldown` (environment: `docs/integrations/2026-12-07-d1-cap-cooldown/scripts/worktree-env.sh`).
Sandbox: `tools/d1-cap-cooldown/sandbox.sh <command…>` (the live data and caches hidden; the six eligible symbols' D24 cut files —
no COPX — and Priority 3's D19–D24 cut files read-only; nothing after 2024-12-31 readable).

## Before the freeze (once)

```bash
# the integrity baseline (base commit 808c4690; Git objects only; inside the sandbox)
tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase14/baseline.ts
# the two Assignment 3 archives (training doors D21, D24), restored read-only from the MAIN checkout's .cache into
# research/gpu-phase14/cache/restore/ (outside the sandbox: the only step that reads the main checkout's caches)
python3 -I tools/gpu-phase14/restore-archives.py search-C21-broad1 search-C24-broad1
python3 -I tools/gpu-phase14/edge-subjects.py research/gpu-phase14/cache/restore/search-C21-broad1.sqlite D21
python3 -I tools/gpu-phase14/edge-subjects.py research/gpu-phase14/cache/restore/search-C24-broad1.sqlite D24
# the before-change throughput baseline on gb13 (Phase 13's own tools and host path from a TEMPORARY sparse checkout of the
# base commit 808c4690 at /home/chad/.local/share/margin-trading-worktrees/p13-baseline; the same sandbox and COPX-free symbols)
#   tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types tools/gpu-phase13/bench-legacy.ts \
#     --door D24 --n 8192 --reps 3 --binary research/gpu-phase13/build/gb13 --out <json>
#   … tools/gpu-phase13/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 \
#     --symbols GDX,VGT,DE,ITB,IYT --binary research/gpu-phase13/build/gb13 [--cap all] --out <json>
# copied into results/baseline/bench-gb13-{legacy,pool,pool-cap}.json
# the study preflight and the generator's dry run (S1 depends only on the tree)
tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/gpu-phase14
tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase14/accept.ts --dry-run
# commit, then the protocol freeze (sealed)
python3 -I tools/gpu-phase14/protocol-freeze.py
```

## The campaign (`chains/final.sh`; fail-fast; `START=<n>` resumes at step n)

```bash
tools/gpu-phase14/launch-slice.sh p14chain-final $PWD/research/gpu-phase14/results/logs/final/chain.txt -- \
  /usr/bin/env START=1 /bin/bash research/gpu-phase14/chains/final.sh
```

The step numbers are printed in the chain log (`step <n>`); a resume after a failure starts at the failed step with its
partial outputs moved to `results/superseded/` under an amendment (`AMENDMENTS.md`).

## The record (after the chain, on the committed tree)

```bash
tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase14/accept.ts
# commit the record; then the post-record checks (results/post-record/), never into the evidence paths
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 <sha256> --binary research/gpu-phase14/build/gb13 --rebuild --device
```

## Single gates (development reruns write OUTSIDE results/)

```bash
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/pool-parity.ts --door D24 --symbols DE,DIS,GDX,ITB,IYT --mode off --cap all --cooldown common --subjects 100 \
  --options base,cost10 --label X --detail --risk --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/cap-census.ts --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/cooldown-census.ts --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/msd1-off-identity.ts --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase14/job.ts --job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain cdmixed --job-name <name> --host-workers 8
```
