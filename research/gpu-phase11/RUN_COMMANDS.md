# RUN_COMMANDS — GPU Phase 11 (from the worktree root; every data-reading command inside the read-only sandbox)

Every Node process runs as `node --no-maglev …`. The campaign is NON-OFFICIAL (purposes parity-test / benchmark).
`NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`.

## Before the freeze (once)

```bash
# the integrity baseline (base commit 9a73a4ec; Git objects only)
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase11/baseline.ts
# the two Assignment 3 archives, restored read-only into cache/restore/ (git-ignored), and the threshold-edge subjects
tools/n-emergency/sandbox.sh python3 -I tools/gpu-phase11/restore-archives.py search-C21-broad1 search-C24-broad1
python3 -I tools/gpu-phase11/edge-subjects.py research/gpu-phase11/cache/restore/search-C21-broad1.sqlite D21
python3 -I tools/gpu-phase11/edge-subjects.py research/gpu-phase11/cache/restore/search-C24-broad1.sqlite D24
# the generator's dry run (S1, the declared change, depends only on the tree)
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase11/accept.ts --dry-run
# commit, then the protocol freeze (sealed)
python3 -I tools/gpu-phase11/protocol-freeze.py
```

## The campaign (`chains/final.sh`; fail-fast; `START=<n>` resumes at step n)

```bash
tools/gpu-phase11/launch-slice.sh p11chain-final $PWD/research/gpu-phase11/results/logs/final/chain.txt -- \
  /usr/bin/env START=1 /bin/bash research/gpu-phase11/chains/final.sh
```

## The record (after the chain, on the committed tree)

```bash
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase11/accept.ts
# commit the record; then the post-record checks (results/post-record/), never into the evidence paths
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 <sha256> --binary research/gpu-phase11/build/gb11 --rebuild --device
```

## Single gates (development reruns write OUTSIDE results/)

```bash
GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase11/parity.ts --door D24 --options base --emergency mixed --random 200 --label X --out <json>
GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase11/anchors.ts --out <json>
GPU_POLICY_PURPOSE=parity-test $NODE --no-maglev --experimental-transform-types tools/gpu-phase11/boundary-census.ts --seeds 0,1 --out <json>
GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase11/job.ts --job emmini --em-domain mixed --job-name <name> --host-workers 8
GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase11/throughput.ts --door D24 --n 8192 --reps 3 --out <json>
```
