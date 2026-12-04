# RUN_COMMANDS — GPU Phase 12 (from the worktree root; every data-reading command inside the read-only sandbox)

Every Node process runs as `node --no-maglev …`. The campaign is NON-OFFICIAL (purposes parity-test / benchmark).
`NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`.

## Before the freeze (once)

```bash
# the integrity baseline (base commit 53568e1e; Git objects only)
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase12/baseline.ts
# the two Assignment 3 archives, restored read-only into cache/restore/ (git-ignored), and the threshold-edge subjects
tools/n-emergency/sandbox.sh python3 -I tools/gpu-phase12/restore-archives.py search-C21-broad1 search-C24-broad1
python3 -I tools/gpu-phase12/edge-subjects.py research/gpu-phase12/cache/restore/search-C21-broad1.sqlite D21
python3 -I tools/gpu-phase12/edge-subjects.py research/gpu-phase12/cache/restore/search-C24-broad1.sqlite D24
# the study preflight and the generator's dry run (S1, the declared change, depends only on the tree)
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/gpu-phase12
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase12/accept.ts --dry-run
# commit, then the protocol freeze (sealed)
python3 -I tools/gpu-phase12/protocol-freeze.py
```

## The campaign (`chains/final.sh`; fail-fast; `START=<n>` resumes at step n)

```bash
tools/gpu-phase12/launch-slice.sh p12chain-final $PWD/research/gpu-phase12/results/logs/final/chain.txt -- \
  /usr/bin/env START=1 /bin/bash research/gpu-phase12/chains/final.sh
```

Step map (for `START=<n>`): 1 B1 build · 2 A1 + PA parity campaign (legacy then pool) · 3 A1 summary · 4 PA summary ·
5 D1 · 6 PD · 7–8 PO overlap D19 / D24 · 9 A2 finalists · 10–13 R1–R3 · 14–15 R4 (emergency) · 16–18 A3 replays ·
19 A3 comparisons · 20–23 mini GPU w8 / CPU / w1 / w0 · 24 mini stop + resume · 25 mini kill + resume · 26–27 mini risk
GPU / CPU · 28 two jobs at once · 29 A4 comparisons · 30–32 emmini GPU w8 / CPU / w0 · 33 emmini stop + resume ·
34 emmini kill + resume · 35–36 emmini fixed GPU / CPU · 37 A4-EM comparisons · 38–40 pool mini GPU w8 / CPU / w0 ·
41 pool mini stop + resume · 42 pool mini kill + resume · 43 four-book pool mini (D21) · 44 two pool jobs at once ·
45–46 pool mini fixed GPU / CPU · 47 PM comparisons · 48 Q1 · 49 Q2 · 50 Q3 · 51 EM1 anchors · 52 EM2 census ·
53 PB pool census · 54 A5 sanitizer · 55 E3 negative · 56 E4 tamper · 57 A6 reliability (legacy + pool) · 58 P2 legacy ·
59 P2 pool by size · 60 P2 sensitivity · 61 E7–E10 suites.

## The record (after the chain, on the committed tree)

```bash
tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types tools/gpu-phase12/accept.ts
# commit the record; then the post-record checks (results/post-record/), never into the evidence paths
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 <sha256> --binary research/gpu-phase12/build/gb12 --rebuild --device
```

## Single gates (development reruns write OUTSIDE results/)

```bash
GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase12/pool-parity.ts --door D24 --symbols GDX,VGT,COPX,ITB,IYT --mode mixed --subjects 200 \
  --options base,nextopen --label X --detail --risk --out <json>
GPU_POLICY_PURPOSE=parity-test $NODE --no-maglev --experimental-transform-types tools/gpu-phase12/pool-parity.ts \
  --fixture 0 --n 5 --sessions 420 --mode mixed --subjects 100 --options base --label X --out <json>
GPU_POLICY_PURPOSE=parity-test $NODE --no-maglev --experimental-transform-types tools/gpu-phase12/pool-boundary-census.ts \
  --seeds 0,1 --sizes 5 --out <json>
GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh $NODE --no-maglev --expose-gc --experimental-transform-types \
  tools/gpu-phase12/job.ts --job poolmini --pool-door D19:GDX,VGT,COPX,ITB,IYT --pm-domain mixed --job-name <name> --host-workers 8
GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase12/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 [--cpu] --out <json>
GPU_POLICY_PURPOSE=benchmark tools/n-emergency/sandbox.sh $NODE --no-maglev --experimental-transform-types \
  tools/gpu-phase12/bench-legacy.ts --door D24 --n 8192 --reps 3 [--binary <gb>] --out <json>
```
