#!/bin/bash
# MSD1-SD04 pilot chain (PROTOCOL.md §11.1): the six pilot steps then the frozen sizing decision, one official job at a
# time, fail-fast (each step's exit status tested; the chain stops at the first failure). Run inside msd1.slice:
#   tools/multi-security-d1-pool/launch.sh sd04-pilot <abs log> -- /bin/bash tools/multi-security-d1-pool/sd04/pilot_chain.sh
# Machine-readable status: research/multi-security-d1-pool/security-discovery04/logs/pilot-status.jsonl
cd /home/chad/projects/margin-trading || exit 2
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
S=research/multi-security-d1-pool/security-discovery04
STATUS=$S/logs/pilot-status.jsonl
mkdir -p "$S/logs"
run() {
  local step=$1; shift
  echo "{\"t\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"step\":\"$step\",\"state\":\"start\"}" >> "$STATUS"
  GPU_POLICY_PURPOSE=official-optimization "$NODE" --no-maglev --expose-gc --experimental-transform-types \
    --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts "$S" \
    src/multi-security-d1-pool-sd04/main.ts "$@"
  local rc=$?
  echo "{\"t\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"step\":\"$step\",\"state\":\"end\",\"exit\":$rc}" >> "$STATUS"
  if [ $rc -ne 0 ]; then echo "PILOT-CHAIN STOP at $step (exit $rc)"; exit $rc; fi
}
for step in negative pilot-D19 pilot-D24 pilot-D19-rerun pilot-D24-rerun pilot-D19-stop; do
  if [ -e "$S/results/pilot/$step.json" ] || [ -e "$S/results/pilot/pilot-$step.json" ]; then
    echo "skip $step (sealed)"; continue
  fi
  run "$step" pilot "$step"
done
run size size
echo "PILOT-CHAIN COMPLETE"
