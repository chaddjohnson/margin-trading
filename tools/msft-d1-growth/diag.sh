#!/bin/bash
# P9-MSFT report-only diagnostics (PROTOCOL.md §16), after the sealed outcome: bh, tail, lots (CPU, purpose diagnostic) and
# nbhd (non-official GPU, purpose diagnostic). Fail-fast: each step's status is tested. Run it contained:
#   tools/msft-d1-growth/launch.sh msft9-diag $PWD/research/msft-d1-growth/cache/logs/diag.log --wait -- /bin/bash $PWD/tools/msft-d1-growth/diag.sh
# With MSFT_DIAG_TEST=D19 in the environment it is the engineering test of the tool (C19 stand-in, outputs in cache/diag-test).
# Outputs: research/msft-d1-growth/reports/diagnostics/. Rerunning overwrites only those report-only outputs.
cd "$(dirname "$0")/../.." || exit 1
export GPU_POLICY_PURPOSE=diagnostic
for c in bh tail lots nbhd; do
  echo "=== $(date -u +%FT%TZ) begin $c${MSFT_DIAG_TEST:+ (MSFT_DIAG_TEST=$MSFT_DIAG_TEST)}"
  npm run msft9-diag -- "$c"
  rc=$?
  echo "=== $(date -u +%FT%TZ) end [$rc] $c"
  [ "$rc" -eq 0 ] || { echo "=== DIAG FAILED at $c"; exit "$rc"; }
done
echo "=== DIAG COMPLETE"
