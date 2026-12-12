#!/bin/bash
# MSD1-SD04 AM3 supplemental timing confirmation (PROTOCOL-1.1.0.md §3): one official process per door group (D19, D21,
# D23, D24; four sequential jobs each), then the amended sizing decision `size-am3`; fail-fast (each step's exit status
# tested; the chain stops at the first failure). Run inside msd1.slice:
#   tools/multi-security-d1-pool/launch.sh sd04-am3-timing <abs log> -- /bin/bash tools/multi-security-d1-pool/sd04/timing_chain.sh
# Machine-readable status: research/multi-security-d1-pool/security-discovery04/logs/am3-timing-status.jsonl
cd /home/chad/projects/margin-trading || exit 2
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
S=research/multi-security-d1-pool/security-discovery04
STATUS=$S/logs/am3-timing-status.jsonl
mkdir -p "$S/logs"
run() {
  local step=$1; shift
  echo "{\"t\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"step\":\"$step\",\"state\":\"start\"}" >> "$STATUS"
  GPU_POLICY_PURPOSE=official-optimization "$NODE" --no-maglev --expose-gc --experimental-transform-types \
    --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts "$S" \
    src/multi-security-d1-pool-sd04/main.ts "$@"
  local rc=$?
  echo "{\"t\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"step\":\"$step\",\"state\":\"end\",\"exit\":$rc}" >> "$STATUS"
  if [ $rc -ne 0 ]; then echo "AM3-TIMING STOP at $step (exit $rc)"; exit $rc; fi
}
for d in D19 D21 D23 D24; do
  if [ -e "$S/results/pilot-am3/timing-$d.json" ]; then echo "skip timing $d (sealed)"; continue; fi
  run "timing-$d" pilot-am3 timing --door "$d"
done
if [ -e "$S/results/plan/sizing-AM3.json" ]; then echo "skip size-am3 (sealed)"; else run size-am3 size-am3; fi
echo "AM3-TIMING COMPLETE"
