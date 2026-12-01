#!/bin/bash
# The campaign's GUARDED launcher (PROTOCOL.md §13 storage guard; RUN_COMMANDS.md): the storage admission check
# (tools/d1dp-campaign/storage-guard.ts admit: 40 GiB guard + the job's expected archive × 1.5 + running jobs' remaining
# growth + the compression working space), then the storage watchdog unit d1dpc-storage-watch (started if not running:
# free < 40 GiB → graceful stop of every campaign job unit, resumable with --resume), then the contained unit
# (tools/d1-downside-protection/launch.sh: d1dp.slice, MemoryHigh 44G / MemoryMax 48G / swap 0). A refused admission
# launches nothing (exit 3).
#   tools/d1dp-campaign/guarded-launch.sh <unit> <absolute log file> [--wait] -- <command> [args...]
set -uo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
unit=$1; log=$2; shift 2
wait=()
if [ "${1:-}" = "--wait" ]; then wait=(--wait); shift; fi
[ "${1:-}" = "--" ] && shift
"$NODE" $TS tools/d1dp-campaign/storage-guard.ts admit --unit "$unit" -- "$@" || { echo "storage guard: $unit NOT launched"; exit 3; }
if ! systemctl --user is-active --quiet d1dpc-storage-watch; then
  tools/d1-downside-protection/launch.sh d1dpc-storage-watch "$ROOT/research/d1-downside-protection-campaign/results/logs/storage-watch.txt" -- \
    "$NODE" $TS tools/d1dp-campaign/storage-guard.ts watch --until-idle || { echo "storage guard: the watchdog did not start"; exit 3; }
fi
exec tools/d1-downside-protection/launch.sh "$unit" "$log" "${wait[@]}" -- "$@"
