#!/bin/bash
# D1GEP contained launch (PROTOCOL.md §5): one transient systemd user unit in the slice d1gep.slice (low CPU / IO weight,
# nice 19, a per-unit memory cap; the slice capped at 12G), running one runner inside the read-only sandbox under the
# non-official purpose `diagnostic`. Refuses below 60 GiB free.
#   launch.sh <unit-name> <log-file> <runner.ts> [args…]
set -euo pipefail
WT="$(cd "$(dirname "$0")/../.." && pwd)"
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
UNIT="$1"; LOG="$2"; RUNNER="$3"; shift 3
FREE_GIB=$(df --output=avail -B1G "$WT" | tail -1 | tr -d ' ')
if [ "$FREE_GIB" -lt 60 ]; then echo "storage guard: ${FREE_GIB} GiB free < 60 GiB" >&2; exit 4; fi
mkdir -p "$(dirname "$LOG")"
systemctl --user set-property --runtime d1gep.slice MemoryHigh=10G MemoryMax=12G MemorySwapMax=0 CPUWeight=20 IOWeight=20 2>/dev/null || true
systemd-run --user --unit="$UNIT" --slice=d1gep.slice --collect \
  -p MemoryHigh=3G -p MemoryMax=4G -p MemorySwapMax=0 -p CPUWeight=20 -p IOWeight=20 -p Nice=19 -p KillMode=mixed \
  -p StandardOutput=append:"$LOG" -p StandardError=append:"$LOG" \
  -E GPU_POLICY_PURPOSE=diagnostic -E HOME="$HOME" -E PATH="$PATH" \
  --working-directory="$WT" \
  "$WT/tools/d1-gdx-emergency-protection/sandbox.sh" "$NODE" --no-maglev --expose-gc --experimental-transform-types \
  --disable-warning=ExperimentalWarning --max-old-space-size=3072 src/gpu-backend/legacyRunner.ts "d1gep-$UNIT" "$RUNNER" "$@"
