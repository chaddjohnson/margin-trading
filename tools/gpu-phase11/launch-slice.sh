#!/bin/bash
# gpu-phase11 (adapted from tools/gpu-phase9/launch-slice.sh): runs one command as a transient systemd user unit inside
# gpup11.slice, whose aggregate limits (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0) are re-applied before every
# launch (standard §6.2), INSIDE the read-only data sandbox tools/n-emergency/sandbox.sh (the live checkout and every
# canonical data/ entry bound read-only at this worktree's mount points; nothing is copied). For the acceptance
# campaign's contained steps.
#   tools/gpu-phase11/launch-slice.sh <unit> <absolute log file> [--wait] -- <command> [args...]
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
unit=$1; log=$2; shift 2
wait=()
if [ "${1:-}" = "--wait" ]; then wait=(--wait); shift; fi
[ "${1:-}" = "--" ] && shift
systemctl --user set-property --runtime gpup11.slice MemoryHigh=44G MemoryMax=48G MemorySwapMax=0 2>/dev/null || true
mkdir -p "$(dirname "$log")"
exec systemd-run --user --unit="$unit" --slice=gpup11.slice --collect "${wait[@]}" \
  -p MemoryHigh=44G -p MemoryMax=48G -p MemorySwapMax=0 -p KillMode=mixed -p TimeoutStopSec=120 -p Restart=no \
  -p StandardOutput=append:"$log" -p StandardError=append:"$log" \
  -E PATH="$PATH" -E HOME="$HOME" ${NEM_SANDBOX_RO_CACHES:+-E NEM_SANDBOX_RO_CACHES="$NEM_SANDBOX_RO_CACHES"} \
  --working-directory="$ROOT" "$ROOT/tools/n-emergency/sandbox.sh" "$@"
