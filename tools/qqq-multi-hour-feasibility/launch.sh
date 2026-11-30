#!/usr/bin/env bash
# Containment (PROTOCOL.md §13, standard §6.2): runs one command as a transient systemd user service inside qqqmh.slice,
# whose AGGREGATE limits (MemoryHigh=44G, MemoryMax=48G, MemorySwapMax=0) are (re)applied at runtime first; the unit gets
# the same ceilings. Usage (repository root):
#   tools/qqq-multi-hour-feasibility/launch.sh <unit> <absolute log> [--wait] -- <command…>
set -euo pipefail
unit=$1 log=$2
shift 2
wait=()
[ "${1:-}" = "--wait" ] && { wait=(--wait); shift; }
[ "${1:-}" = "--" ] && shift
systemctl --user set-property --runtime qqqmh.slice MemoryHigh=44G MemoryMax=48G MemorySwapMax=0
exec systemd-run --user --unit="$unit" --slice=qqqmh.slice --collect "${wait[@]}" \
  -p MemoryHigh=44G -p MemoryMax=48G -p MemorySwapMax=0 -p KillMode=mixed \
  --working-directory="$(pwd)" -E HOME="$HOME" -E PATH="$PATH" -E GPU_POLICY_PURPOSE="${GPU_POLICY_PURPOSE:?set GPU_POLICY_PURPOSE}" \
  -p StandardOutput="append:$log" -p StandardError="append:$log" "$@"
