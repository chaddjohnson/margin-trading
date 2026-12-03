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

Step map (for `START=<n>`): 1 B1 build · 2 A1 parity campaign · 3 parity summary · 4 D1 · 5 A2 finalists · 6–9 R1–R3 ·
10–11 R4 (emergency) · 12–14 A3 replays · 15 A3 comparisons · 16–19 mini GPU w8 / CPU / w1 / w0 · 20 mini stop + resume ·
21 mini kill + resume · 22–23 mini risk GPU / CPU · 24 two jobs at once · 25 A4 comparisons · 26–28 emmini GPU w8 / CPU /
w0 · 29 emmini stop + resume · 30 emmini kill + resume · 31–32 emmini fixed GPU / CPU · 33 A4-EM comparisons · 34 Q1 ·
35 Q2 · 36 EM1 anchors · 37 EM2 census · 38 A5 sanitizer · 39 E3 negative · 40 E4 tamper · 41 A6 reliability · 42 P2
throughput · 43 E7–E10 suites.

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
