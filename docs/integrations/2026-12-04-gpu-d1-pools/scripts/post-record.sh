#!/bin/bash
# GPU Phase 12 POST-RECORD checks (not campaign evidence), after the record is committed. From the repository root:
#   docs/integrations/2026-12-04-gpu-d1-pools/scripts/post-record.sh <record sha256> <out dir> [--no-npm-test]
# Every data-reading step runs in the read-only data sandbox (tools/n-emergency/sandbox.sh); the live official gates
# need a WRITABLE dataset cache at .cache/gpu-backend/datasets in this checkout (a worktree-local directory, never a link
# into another checkout: the gates export the pool doors' v3 datasets there, write-once). Each step's output goes to
# <out dir>/<name>.txt ending with "exit=<rc>"; the summary line per step is printed. Expected: every gate open (exit 0)
# except the two refusals (exit 3).
set -u
SHA=$1
mkdir -p "$2" || exit 2
OUT=$(cd "$2" && pwd)
NODE=${NODE:-/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node}
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
SB=tools/n-emergency/sandbox.sh

if [ -L .cache/gpu-backend ] || [ ! -d .cache/gpu-backend/datasets ]; then
  echo "post-record: .cache/gpu-backend/datasets must be a local writable directory of this checkout" >&2
  exit 2
fi
r() { # r <name> <expected rc> <command...>
  local name=$1 want=$2; shift 2
  "$@" > "$OUT/$name.txt" 2>&1
  local rc=$?
  echo "exit=$rc" >> "$OUT/$name.txt"
  echo "$(date -u +%FT%TZ) $name rc=$rc (want $want)$( [ "$rc" = "$want" ] || echo '  <-- UNEXPECTED')"
}
OFF=(env GPU_POLICY_PURPOSE=official-optimization)
# 1 the tests that check the record in force against the tree (policy / merge gate, enforcement), the emergency and pool suites
r record-in-force-tests 0 $SB $NODE $TS --test --test-concurrency=1 \
  src/gpu-backend/tests/policy.test.ts src/gpu-backend/tests/enforcement.test.ts src/d1-emergency/tests/*.test.ts src/d1-pools/tests/*.test.ts
# 2 the independent verifier: record, pins, evidence hashes, the reproducible rebuild and the device
r verify-acceptance 0 tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 "$SHA" --binary research/gpu-phase12/build/gb12 --rebuild --device
# 3 the live official gate: the legacy topology (pinned tool, pilot domain) and an emergency search domain on it
r official-gate-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-backend/official-preflight.ts --study research/gpu-phase12 --door D24
r official-gate-emergency-search-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-phase12/live-gate-emergency.ts --study research/gpu-phase12 --door D24
# 4 the live official gate with D1-pool domains (every book searchable; policies searchable / N/emergency's fixed / OFF)
r official-gate-pool5-search-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols GDX,VGT,COPX,ITB,IYT --policies search
r official-gate-pool5-fixed-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols GDX,VGT,COPX,ITB,IYT --policies fixed
r official-gate-pool4-search-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols DE,DIS,GDX,VGT --policies search
r official-gate-pool3-off-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols COPX,ITB,IYT --policies off
# 5 refusals: a non-official purpose; a process without --no-maglev
r official-gate-pool-wrong-purpose 3 env GPU_POLICY_PURPOSE=diagnostic $SB $NODE $TS tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols GDX,VGT,COPX,ITB,IYT --policies search
r official-gate-pool-maglev 3 "${OFF[@]}" $SB $NODE --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols GDX,VGT,COPX,ITB,IYT --policies search
# 6 every study's standard preflight
r preflight-all 0 $SB $NODE $TS src/research-standard/main.ts --all
# 7 the whole repository suite with the record in force (a contained unit; PATH passed for the npm-spawning tests)
if [ "${3:-}" != "--no-npm-test" ]; then
  r npm-test-after-record 0 tools/gpu-phase12/launch-slice.sh "gpup12-npm-test-post-$(date -u +%H%M%S)" "$OUT/npm-test-after-record.unit.txt" --wait -- \
    /bin/bash -c "npm test > '$OUT/npm-test-after-record.tap.txt' 2>&1"
fi
