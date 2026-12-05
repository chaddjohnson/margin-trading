#!/bin/bash
# Copy of run-batches.sh (which stopped, fail-safe, at Z3 on 2026-12-05T14:24:16Z) starting at Z3.
# Maintenance 01 (2026-12-05): batches Z2..Z6 in order, fail-fast, one restore-test representative each; then Z7 ONLY
# if the measured available space on / is below the preferred 300 GiB (rule fixed in DRY_RUN_MANIFEST.json before any
# action). Between batches: the helper's monitor (stop at the 100 GiB reserve) and a df line in the log.
#   bash docs/storage-cleanup/2026-12-05/tools/run-batches-2.sh   (resume after the Z3 consumer-reference diagnosis; Z1, Z2 done)
set -u
cd /home/chad/projects/margin-trading || exit 2
T=docs/storage-cleanup/2026-12-05
run() {
  python3 -I $T/helper/storage_preflight.py monitor research --reserve-gib 100 --warn-gib 120; m=$?
  [ $m -ge 2 ] && { echo "STOP: reserve reached before $1"; exit 3; }
  echo "== $1 start $(date -u +%FT%TZ) $(df -B1 / | tail -1)"
  python3 -I $T/tools/zarchive.py --repo "$PWD" --manifest $T/DRY_RUN_MANIFEST.json --group "$1" --actions $T/ACTIONS.jsonl --restore-test "$2"
  s=$?
  echo "== $1 end $(date -u +%FT%TZ) exit=$s $(df -B1 / | tail -1)"
  [ $s -eq 0 ] || { echo "FAILED at $1"; exit $s; }
}
run Z3 research/gpu-phase2/cache/mini-opt/g7/cpu/jobs/mini-g7/archive.sqlite
run Z4 research/gpu-phase5/cache/replay/final-mini-resume/gpu/jobs/replay-final-mini-resume/archive.sqlite
run Z5 research/gpu-phase6/cache/jobs/c3-a3/archive.sqlite
run Z6 research/gpu-phase7/cache/jobs/mini-risk-cpu/archive.sqlite
A=$(df -B1 / | tail -1 | awk '{print $4}')
if [ "$A" -lt $((300 * 1024 * 1024 * 1024)) ]; then
  echo "== available $A B < 300 GiB: the reserve batch Z7 runs (pre-registered rule)"
  run Z7 research/gpu-phase9/cache/jobs/mini-risk-gpu/archive.sqlite
else
  echo "== available $A B >= 300 GiB: Z7 not needed (pre-registered rule); stop here"
fi
echo "ALL BATCHES DONE $(date -u +%FT%TZ) $(df -B1 / | tail -1)"
