#!/bin/bash
# gpu-phase14 (a copy of tools/gpu-phase12/launch-slice.sh with the TRAINING-ONLY data sandbox tools/d1-cap-cooldown/sandbox.sh in
# place of tools/n-emergency/sandbox.sh: nothing after 2024-12-31 is readable inside): runs one command as a transient systemd user unit inside
# gpup14.slice, whose aggregate limits (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0) are re-applied before every
# launch (standard §6.2), INSIDE the training-only data sandbox tools/d1-cap-cooldown/sandbox.sh (the live checkout read-only
# with its data/ and .cache/ hidden; only the verified D24 cut files of the seven MSD1 symbols and Priority 3's D19–D24
# cut files are visible, read-only). For the acceptance campaign's contained steps.
#   tools/gpu-phase11/launch-slice.sh <unit> <absolute log file> [--wait] -- <command> [args...]
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
unit=$1; log=$2; shift 2
wait=()
if [ "${1:-}" = "--wait" ]; then wait=(--wait); shift; fi
[ "${1:-}" = "--" ] && shift
systemctl --user set-property --runtime gpup14.slice MemoryHigh=44G MemoryMax=48G MemorySwapMax=0 2>/dev/null || true
mkdir -p "$(dirname "$log")"
exec systemd-run --user --unit="$unit" --slice=gpup14.slice --collect "${wait[@]}" \
  -p MemoryHigh=44G -p MemoryMax=48G -p MemorySwapMax=0 -p KillMode=mixed -p TimeoutStopSec=120 -p Restart=no \
  -p StandardOutput=append:"$log" -p StandardError=append:"$log" \
  -E PATH="$PATH" -E HOME="$HOME" \
  --working-directory="$ROOT" "$ROOT/tools/d1-cap-cooldown/sandbox.sh" "$@"
