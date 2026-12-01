#!/bin/bash
# gpu-phase10 parity campaign (Phase 9's chain with development doors only and the campaign / RC 3 limit subjects; a copy of research/gpu-phase5/chains/parity.sh with this study's tools, binary gb10 and fresh seeds; gate A1; Phase 2's campaign, chains/parity.sh of research/gpu-phase2, re-run on the FINAL
# binary with the GPU side going through the parallel host path, this study's own seeds): every door/window, ≥ 100,000
# seeded random Assignment 3 genomes, every Growth structural value, the reference identities, branch-heavy D1 designs,
# neighbourhoods, every option set and the adversarial fixtures; determinism adds the host-worker counts 0, 1, 3, 12 and
# a reversed input order. Each run is its own sub-unit; the chain stops at the first failure (fail-fast).
#   tools/gpu-phase10/launch-slice.sh p10chain-parity <abs log> -- /bin/bash research/gpu-phase10/chains/parity.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OUT=${PARITY_OUT:-research/gpu-phase10/results/parity/final}
LOG=${PARITY_LOG:-$ROOT/research/gpu-phase10/results/logs/parity}
HW=${HW:-8}
mkdir -p "$OUT" "$LOG"
n=0
P() { # P <name> <args...>
  local name=$1; shift
  n=$((n+1))
  echo "$(date -u +%FT%TZ) start [$name]"
  tools/gpu-phase10/launch-slice.sh "gpup10-par-$n-$name" "$LOG/$name.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --expose-gc --max-old-space-size=14000 \
    --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase10/parity.ts --host-workers "$HW" "$@" --out "$OUT/$name.json"
  local rc=$?
  if [ $rc -ne 0 ]; then echo "$(date -u +%FT%TZ) FAILED [$name] rc=$rc"; exit 1; fi
  echo "$(date -u +%FT%TZ) end [$name]"
}
DET="--batches 1,7,13,16,32,50,64,128 --determinism-subset 256 --worker-counts 0,1,3,12"
# Phase 10: DEVELOPMENT DOORS ONLY (D19–D24 and their windows; no FULL, no 2025 episode — Assignment 2 brief §7). Every
# run also carries the D1 downside-protection CAMPAIGN genome (--campaign: every protected stratum in turn) and, where
# stated, RC 3 / T1V engineering-limit books (--limits); risk runs compare the per-book (d1Risk) outputs too.
# references, strata, branch-heavy designs and neighbourhoods on the main door (records and detailed records)
P D24-core      --door D24  --options base --refs --strata 8 --branch --neighbours 32 --random 2000 --campaign 2000 --limits 500 --label A0 $DET
P D24-detail    --door D24  --options base --refs --strata 4 --fine 3000 --campaign 1000 --label A1 --detail --risk $DET
P D19-detail    --door D19  --options base --refs --strata 2 --fine 2000 --campaign 2000 --limits 500 --label A1b --detail --risk
# the bulk of the random genomes (coarse and fine grids), every cutoff door
P D24-bulk      --door D24  --options base --random 26000 --label A2 --from 0
P D24-bulk-fine --door D24  --options base --fine 8000 --label A3
P D24-bulk2     --door D24  --options base --random 15000 --label A2b --from 26000
P D19-bulk      --door D19  --options base --refs --random 9000 --fine 1000 --label A4 --strata 2
P D19-bulk2     --door D19  --options base --random 9000 --label A4b --from 9000
P D21-bulk      --door D21  --options base --refs --random 9000 --fine 1000 --campaign 4000 --limits 500 --label A5 --strata 2
P D23-bulk      --door D23  --options base --refs --random 9000 --fine 1000 --campaign 4000 --limits 500 --label A6 --strata 2
# the campaign genome in bulk (plain records, and the risk envelope with the per-book outputs)
P D24-campaign      --door D24 --options base --campaign 14000 --limits 2500 --label C0
P D24-campaign-risk --door D24 --options base --campaign 3000 --limits 500 --label C1 --risk
P D19-campaign      --door D19 --options base --campaign 6000 --limits 1500 --label C2
P D19-campaign-risk --door D19 --options base --campaign 4000 --limits 500 --label C3 --risk
# regime windows and development episodes (all within 2016–2024)
for w in W-QUIET W-CRASH W-BEAR W-TREND E-2020 E-2022; do
  P "$w" --door "$w" --options base --refs --random 3000 --campaign 1000 --strata 2 --label "A7-$w" --detail --risk
done
# every option set (D24), alone and all at once
for o in cost0 cost10 cost20 rate14 slip25 nextopen native fund whole blackout periods tie ggdx d1only gonly vgtonly all; do
  P "D24-$o" --door D24 --options "$o" --refs --random 1500 --campaign 300 --strata 2 --label "O-$o" --detail --risk
done
P D24-growth-first --door D24 --options base --growth-first --refs --random 1500 --campaign 300 --strata 2 --label O-gfirst --detail --risk
for o in nextopen periods all; do
  P "D19-$o" --door D19 --options "$o" --refs --random 1000 --campaign 500 --strata 1 --label "OD-$o" --detail --risk
done
# adversarial synthetic doors (this study's seeds)
for s in 0 1 2 3 4 5 6 7; do
  P "S$s-base" --fixture "$s" --sessions 420 --options base --random 400 --campaign 300 --limits 300 --strata 2 --label "S-$s" --detail --risk $DET
  P "S$s-all"  --fixture "$s" --sessions 420 --options all  --random 300 --campaign 100 --strata 1 --label "SA-$s" --detail --risk
done
echo "$(date -u +%FT%TZ) chain complete"
