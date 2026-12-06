# RUN_COMMANDS — GPU Phase 13 (from the worktree root; every data-reading command inside the training-only sandbox)

Every Node process runs as `node --no-maglev …`. The campaign is NON-OFFICIAL (purposes parity-test / benchmark).
`NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`. Worktree:
`/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap` (environment: `docs/integrations/2026-12-06-d1-hold-cap/scripts/worktree-env.sh`).
Sandbox: `tools/d1-hold-cap/sandbox.sh <command…>` (the live data and caches hidden; the seven symbols' D24 cut files and
Priority 3's D19–D24 cut files read-only; nothing after 2024-12-31 readable).

## Before the freeze (once)

```bash
# the integrity baseline (base commit 09629c17; Git objects only; inside the sandbox)
tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase13/baseline.ts
# the two Assignment 3 archives (training doors D21, D24), restored read-only from the MAIN checkout's .cache into
# research/gpu-phase13/cache/restore/ (outside the sandbox: the only step that reads the main checkout's caches)
python3 -I tools/gpu-phase13/restore-archives.py search-C21-broad1 search-C24-broad1
python3 -I tools/gpu-phase13/edge-subjects.py research/gpu-phase13/cache/restore/search-C21-broad1.sqlite D21
python3 -I tools/gpu-phase13/edge-subjects.py research/gpu-phase13/cache/restore/search-C24-broad1.sqlite D24
# the study preflight and the generator's dry run (S1 depends only on the tree)
tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/gpu-phase13
tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase13/accept.ts --dry-run
# commit, then the protocol freeze (sealed)
python3 -I tools/gpu-phase13/protocol-freeze.py
```

## The campaign (`chains/final.sh`; fail-fast; `START=<n>` resumes at step n)

```bash
tools/gpu-phase13/launch-slice.sh p13chain-final $PWD/research/gpu-phase13/results/logs/final/chain.txt -- \
  /usr/bin/env START=1 /bin/bash research/gpu-phase13/chains/final.sh
```

The step numbers are printed in the chain log (`step <n>`); a resume after a failure starts at the failed step with its
partial outputs moved to `results/superseded/` under an amendment (`AMENDMENTS.md`).

## The record (after the chain, on the committed tree)

```bash
tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase13/accept.ts
# commit the record; then the post-record checks (results/post-record/), never into the evidence paths
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 <sha256> --binary research/gpu-phase13/build/gb13 --rebuild --device
```

## Single gates (development reruns write OUTSIDE results/)

```bash
GPU_POLICY_PURPOSE=parity-test tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/pool-parity.ts --door D24 --symbols COPX,DE,DIS,GDX,ITB --mode off --cap common --subjects 100 \
  --options base,cost10 --label X --detail --risk --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/cap-census.ts --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/msd1-off-identity.ts --out <json>
GPU_POLICY_PURPOSE=parity-test tools/d1-hold-cap/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase13/job.ts --job poolmini --pool-door D19:GDX,VGT,COPX,ITB,IYT --pm-domain capmixed --job-name <name> --host-workers 8
```
