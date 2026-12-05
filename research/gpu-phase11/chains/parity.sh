#!/bin/bash
# gpu-phase11 parity campaign (gate A1): research/gpu-phase9/chains/parity.sh unchanged (the 54 runs WITHOUT emergency policies:
# the OFF parity of the new binary, ≥ 100,000 seeded genomes) followed by the EMERGENCY runs (tools/gpu-phase11/parity.ts
# --emergency: seeded per-D1-book policies of the whole supported domain; every real door and window, every option set
# except whole shares (refused by design; `allem` = `all` without it), Growth first, the adversarial fixtures and the
# one-ulp boundary doors; determinism with policies). Phase 9's header follows.
# gpu-phase9 parity campaign (a copy of research/gpu-phase5/chains/parity.sh with this study's tools, binary gb9 and fresh seeds; gate A1; Phase 2's campaign, chains/parity.sh of research/gpu-phase2, re-run on the FINAL
# binary with the GPU side going through the parallel host path, this study's own seeds): every door/window, ≥ 100,000
# seeded random Assignment 3 genomes, every Growth structural value, the reference identities, branch-heavy D1 designs,
# neighbourhoods, every option set and the adversarial fixtures; determinism adds the host-worker counts 0, 1, 3, 12 and
# a reversed input order. Each run is its own sub-unit; the chain stops at the first failure (fail-fast).
#   tools/gpu-phase11/launch-slice.sh p11chain-parity <abs log> -- /bin/bash research/gpu-phase11/chains/parity.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OUT=${PARITY_OUT:-research/gpu-phase11/results/parity/final}
LOG=${PARITY_LOG:-$ROOT/research/gpu-phase11/results/logs/parity}
HW=${HW:-8}
mkdir -p "$OUT" "$LOG"
n=0
P() { # P <name> <args...>
  local name=$1; shift
  n=$((n+1))
  echo "$(date -u +%FT%TZ) start [$name]"
  tools/gpu-phase11/launch-slice.sh "gpup11-par-$n-$name" "$LOG/$name.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --expose-gc --max-old-space-size=14000 \
    --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase11/parity.ts --host-workers "$HW" "$@" --out "$OUT/$name.json"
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
echo "$(date -u +%FT%TZ) chain complete"
