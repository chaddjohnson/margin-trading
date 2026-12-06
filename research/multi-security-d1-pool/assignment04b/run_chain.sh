#!/bin/bash
# MSD1-A04B scored stages in order (idempotent; a sealed subject is skipped): main → stress → fold → liquidity → audit.
# Fail fast: each step's exit status is tested; the chain stops at the first failure.
cd /home/chad/projects/margin-trading || exit 9
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
R=("$N" --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 src/multi-security-d1-pool-a04b/main.ts)
for step in "run --stage main" "run --stage stress" "run --stage fold" "liquidity" "audit"; do
  echo "== $(date -u +%FT%TZ) start [$step]"
  GPU_POLICY_PURPOSE=diagnostic "${R[@]}" $step
  rc=$?
  echo "== $(date -u +%FT%TZ) end [$step] exit $rc"
  if [ $rc -ne 0 ]; then echo "CHAIN FAILED at [$step]"; exit $rc; fi
  python3 -I tools/storage/storage_preflight.py monitor /home/chad/projects/margin-trading --reserve-gib 100 --warn-gib 120 || { echo "STORAGE STOP"; exit 4; }
done
echo "CHAIN COMPLETE"
