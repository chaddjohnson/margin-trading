#!/bin/bash
# gpu-phase12 parity campaign (PROTOCOL.md gates A1 and PA): research/gpu-phase11/chains/parity.sh's runs on the final gb12
# with this study's own seeds (the LEGACY topology: D1·GDX + D1·VGT + Growth, without and with per-D1-book emergency
# policies, ≥ 100,000 seeded Assignment 3 genomes, every door, window, option set, fixture and boundary door; determinism),
# followed by the D1-ONLY POOL runs (tools/gpu-phase12/pool-parity.ts, ≥ 100,000 seeded pool genomes): sizes 1–5 on seeded
# synthetic pool doors (dense and sparse, every emergency mode, every pool option set, book orders and tie orders that
# differ from the door's slots), the one-ulp boundary pool doors (sizes 3–5) and real pinned development doors D19, D21,
# D23, D24 of the seven pinned symbols (sizes 3–5, several symbol sets and orders). Zero tolerance; each run its own
# sub-unit; fail-fast. Phase 11's header follows.
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OUT=${PARITY_OUT:-research/gpu-phase12/results/parity/final}
LOG=${PARITY_LOG:-$ROOT/research/gpu-phase12/results/logs/parity}
HW=${HW:-8}
mkdir -p "$OUT" "$LOG"
n=0
P() { # P <name> <args...>
  local name=$1; shift
  n=$((n+1))
  echo "$(date -u +%FT%TZ) start [$name]"
  tools/gpu-phase12/launch-slice.sh "gpup12-par-$n-$name" "$LOG/$name.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --expose-gc --max-old-space-size=14000 \
    --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase12/parity.ts --host-workers "$HW" "$@" --out "$OUT/$name.json"
  local rc=$?
  if [ $rc -ne 0 ]; then echo "$(date -u +%FT%TZ) FAILED [$name] rc=$rc"; exit 1; fi
  echo "$(date -u +%FT%TZ) end [$name]"
}
DET="--batches 1,7,13,16,32,50,64,128 --determinism-subset 256 --worker-counts 0,1,3,12"
# references, strata, branch-heavy designs and neighbourhoods on the main doors (records and detailed records)
P D24-core      --door D24  --options base --refs --strata 8 --branch --neighbours 32 --random 2000 --label A0 $DET
P FULL-core     --door FULL --options base --refs --strata 4 --branch --neighbours 32 --random 2000 --label A0 $DET
P D24-detail    --door D24  --options base --refs --strata 4 --fine 3000 --label A1 --detail --risk $DET
P FULL-detail   --door FULL --options base --refs --strata 2 --fine 2000 --label A1 --detail --risk
# the bulk of the random genomes (coarse and fine grids), every cutoff door
P D24-bulk      --door D24  --options base --random 26000 --label A2 --from 0
P D24-bulk-fine --door D24  --options base --fine 8000 --label A3
P FULL-bulk     --door FULL --options base --random 12000 --label A2
P D19-bulk      --door D19  --options base --refs --random 9000 --fine 1000 --label A4 --strata 2
P D21-bulk      --door D21  --options base --refs --random 9000 --fine 1000 --label A5 --strata 2
P D23-bulk      --door D23  --options base --refs --random 9000 --fine 1000 --label A6 --strata 2
# regime windows and episodes
for w in W-QUIET W-CRASH W-BEAR W-TREND E-2020 E-2022 E-2025; do
  P "$w" --door "$w" --options base --refs --random 3000 --strata 2 --label "A7-$w" --detail --risk
done
# every option set (D24), alone and all at once
for o in cost0 cost10 cost20 rate14 slip25 nextopen native fund whole blackout periods tie ggdx d1only gonly vgtonly all; do
  P "D24-$o" --door D24 --options "$o" --refs --random 1500 --strata 2 --label "O-$o" --detail --risk
done
P D24-growth-first --door D24 --options base --growth-first --refs --random 1500 --strata 2 --label O-gfirst --detail --risk
for o in nextopen periods all; do
  P "FULL-$o" --door FULL --options "$o" --refs --random 1000 --strata 1 --label "OF-$o" --detail --risk
done
# adversarial synthetic doors (this study's seeds)
for s in 0 1 2 3 4 5 6 7; do
  P "S$s-base" --fixture "$s" --sessions 420 --options base --random 400 --strata 2 --label "S-$s" --detail --risk $DET
  P "S$s-all"  --fixture "$s" --sessions 420 --options all  --random 300 --strata 1 --label "SA-$s" --detail --risk
done
# ----- the per-D1-book emergency protection (≈ 65,000 subjects with policies) -----
P D24-em-core     --door D24  --options base --emergency mixed --refs --strata 4 --branch --neighbours 32 --random 3000 --label EA0 $DET
P D24-em-detail   --door D24  --options base --emergency both  --refs --strata 2 --fine 1500 --label EA1 --detail --risk $DET
P D24-em-adopted  --door D24  --options base --emergency adopted --refs --random 2500 --fine 500 --label EA2
P D24-em-bulk     --door D24  --options base --emergency mixed --random 8000 --label EA3
P FULL-em         --door FULL --options base --emergency mixed --refs --random 3000 --label EA4 --detail --risk
P D19-em          --door D19  --options base --emergency mixed --refs --random 3000 --label EA5
P D21-em          --door D21  --options base --emergency mixed --refs --random 3000 --label EA6
P D23-em          --door D23  --options base --emergency both  --refs --random 3000 --label EA7
for w in W-QUIET W-CRASH W-BEAR W-TREND E-2020 E-2022 E-2025; do
  P "$w-em" --door "$w" --options base --emergency mixed --refs --random 1500 --strata 1 --label "EA8-$w" --detail --risk
done
for o in cost0 cost10 cost20 rate14 slip25 nextopen native fund blackout periods tie ggdx d1only vgtonly allem; do
  P "D24-em-$o" --door D24 --options "$o" --emergency mixed --refs --random 1000 --strata 1 --label "EO-$o" --detail --risk
done
P D24-em-gfirst --door D24 --options base --growth-first --emergency mixed --refs --random 1000 --strata 1 --label EO-gfirst --detail --risk
for o in nextopen periods allem; do
  P "FULL-em-$o" --door FULL --options "$o" --emergency mixed --random 800 --label "EOF-$o" --detail --risk
done
for s in 0 1 2 3 4 5 6 7; do
  P "S$s-em-both"  --fixture "$s" --sessions 420 --options base  --emergency both  --random 500 --strata 1 --label "SE-$s" --detail --risk $DET
  P "S$s-em-allem" --fixture "$s" --sessions 420 --options allem --emergency mixed --random 400 --label "SEA-$s" --detail --risk
done
# the one-ulp boundary doors (src/gpu-phase11/boundary.ts): exactly the planted subjects and policies (label BOUNDARY-<b>)
for b in 0 1 2 3 4 5 6 7; do
  P "B$b-em" --boundary "$b" --sessions 420 --options base --emergency both --random 12 --label "BOUNDARY-$b" --detail --risk $DET
done

# ----- the D1-only pool (≥ 100,000 seeded pool genomes; tools/gpu-phase12/pool-parity.ts) -----
PP() { # PP <name> <args...>
  local name=$1; shift
  n=$((n+1))
  echo "$(date -u +%FT%TZ) start [$name]"
  tools/gpu-phase12/launch-slice.sh "gpup12-pp-$n-$name" "$LOG/$name.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --expose-gc --max-old-space-size=14000 \
    --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase12/pool-parity.ts --host-workers "$HW" --workers 12 "$@" --out "$OUT/$name.json"
  local rc=$?
  if [ $rc -ne 0 ]; then echo "$(date -u +%FT%TZ) FAILED [$name] rc=$rc"; exit 1; fi
  echo "$(date -u +%FT%TZ) end [$name]"
}
POPT=base,cost0,cost10,cost20,rate14,slip25,nextopen,native,fund,blackout,periods,enabled,whole,all
# synthetic pool doors: every size, every emergency mode, every option set (dense seeds 0-5, sparse 6-7)
for k in 1 2 3 4 5; do
  for s in 0 1 2 3 4 5; do
    PP "PF$s-n$k-mixed" --fixture "$s" --n "$k" --sessions 420 --mode mixed --subjects 120 --options "$POPT" --label "PFM-$s-$k" --detail --risk --tie rotate --books rotate
    PP "PF$s-n$k-all"   --fixture "$s" --n "$k" --sessions 420 --mode all   --subjects 100 --options base,slip25,nextopen,all --label "PFA-$s-$k" --detail --risk
    PP "PF$s-n$k-off"   --fixture "$s" --n "$k" --sessions 420 --mode off   --subjects 100 --options base,whole,enabled,fund --label "PFO-$s-$k" --tie reverse
  done
  for s in 6 7; do
    PP "PF$s-n$k-sparse" --fixture "$s" --sparse --n "$k" --sessions 420 --mode mixed --subjects 150 --options base,nextopen,periods,all --label "PFS-$s-$k" --detail --risk --books reverse
  done
  PP "PF0-n$k-first"  --fixture 0 --n "$k" --sessions 420 --mode first  --subjects 300 --options base,slip25 --label "PFF-$k" --detail --risk
  PP "PF1-n$k-fixedN" --fixture 1 --n "$k" --sessions 420 --mode fixedN --subjects 300 --options base,nextopen --label "PFN-$k" --detail --risk
  PP "PF2-n$k-det"    --fixture 2 --n "$k" --sessions 420 --mode mixed  --subjects 256 --options base --label "PFD-$k" --detail --risk --determinism
done
# the one-ulp boundary pool doors (src/gpu-phase12/poolBoundary.ts): the planted subjects (every book ON)
for k in 3 4 5; do
  for b in 0 1 2 3; do
    PP "PB$b-n$k" --pool-boundary "$b" --n "$k" --sessions 420 --mode all --subjects 8 --exact-label --label "POOL-BOUNDARY-$b-$k" --options base,slip25,nextopen --detail --risk --determinism
  done
done
# real pinned development doors (the seven pinned symbols; sizes 3-5; symbol sets, book orders and tie orders)
PP D19-r5-mixed  --door D19 --symbols GDX,VGT,COPX,ITB,IYT --mode mixed --subjects 1200 --options base,slip25,nextopen,periods,enabled,all --label PR19A --detail --risk --determinism
PP D19-r5-all    --door D19 --symbols DE,DIS,IYT,ITB,COPX  --mode all   --subjects 800  --options base,cost10,fund,blackout --label PR19B --detail --risk --tie reverse
PP D19-r4-mixed  --door D19 --symbols VGT,DE,GDX,DIS       --mode mixed --subjects 1000 --options base,native,rate14,whole --label PR19C --books rotate --tie rotate
PP D19-r3-fixedN --door D19 --symbols COPX,IYT,ITB         --mode fixedN --subjects 800 --options base,slip25,cost20 --label PR19D --detail --risk
PP D21-r5-mixed  --door D21 --symbols GDX,VGT,DE,DIS,ITB   --mode mixed --subjects 1000 --options base,nextopen,all --label PR21A --detail --risk
PP D21-r3-off    --door D21 --symbols IYT,GDX,COPX         --mode off   --subjects 800  --options base,whole,cost0 --label PR21B --tie reverse
PP D23-r4-all    --door D23 --symbols ITB,COPX,VGT,DE      --mode all   --subjects 800  --options base,slip25,periods --label PR23A --detail --risk --books reverse
PP D23-r5-first  --door D23 --symbols DIS,IYT,GDX,VGT,ITB  --mode first --subjects 600  --options base,fund,blackout --label PR23B
PP D24-r5-mixed  --door D24 --symbols GDX,VGT,COPX,ITB,IYT --mode mixed --subjects 1000 --options base,nextopen,all --label PR24A --detail --risk --determinism
PP D24-r5-all    --door D24 --symbols COPX,DE,DIS,ITB,IYT  --mode all   --subjects 600  --options base,cost10,rate14 --label PR24B --detail --risk --tie rotate
PP D24-r4-mixed  --door D24 --symbols GDX,VGT,IYT,DE       --mode mixed --subjects 600  --options base,native,enabled --label PR24C --books rotate
PP D24-r3-fixedN --door D24 --symbols GDX,ITB,DIS          --mode fixedN --subjects 600 --options base,slip25 --label PR24D --detail --risk
echo "$(date -u +%FT%TZ) chain complete"
