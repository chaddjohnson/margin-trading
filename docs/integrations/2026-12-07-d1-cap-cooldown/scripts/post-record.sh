#!/bin/bash
# GPU Phase 14 POST-RECORD checks (not campaign evidence), after the record is committed. From the repository root:
#   docs/integrations/2026-12-07-d1-cap-cooldown/scripts/post-record.sh <record sha256> <out dir> [--no-npm-test]
# GPU Phase 13's post-record script (docs/integrations/2026-12-06-d1-hold-cap/scripts/post-record.sh) under MSD1 A04D's data
# rule: EVERY step that can read market data runs inside the TRAINING-ONLY sandbox tools/d1-cap-cooldown/sandbox.sh (nothing
# after 2024-12-31 is readable), the npm suite included (classified as E8: only the predeclared data-bounded files of
# tools/gpu-phase14/tests-record.ts may fail; never claimed as a full-suite pass). Every live gate uses ELIGIBLE securities
# only (DE, DIS, GDX, ITB, IYT, VGT; COPX is excluded by the owner from new empirical work, brief §0). Added: the record-in-force
# tests of the cooldown (src/d1-cap-cooldown/tests) and the live official gate with COOLDOWN domains
# (tools/gpu-phase14/live-gate-pool.ts --cooldown, post-record). Not run: the all-studies preflight (E10 ran the 36 study
# preflights inside the sandbox; MSD1 A04D DP2).
# The live official gates need a WRITABLE dataset cache at .cache/gpu-backend/datasets in this checkout (a local directory,
# never a link into another checkout). Each step's output goes to <out dir>/<name>.txt ending with "exit=<rc>"; one summary
# line per step is printed. Expected: every gate open (exit 0) except the refusals (exit 3).
set -u
SHA=$1
mkdir -p "$2" || exit 2
OUT=$(cd "$2" && pwd)
NODE=${NODE:-/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node}
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
SB=tools/d1-cap-cooldown/sandbox.sh
ST=research/gpu-phase14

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
GATE="tools/gpu-phase14/live-gate-pool.ts --study $ST --door D24"
# 1 the tests that check the record in force against the tree (policy / merge gate, enforcement) and the emergency, pool, cap
#   and cooldown suites
r record-in-force-tests 0 $SB $NODE $TS --test --test-concurrency=1 \
  src/gpu-backend/tests/policy.test.ts src/gpu-backend/tests/enforcement.test.ts src/d1-emergency/tests/*.test.ts src/d1-pools/tests/*.test.ts \
  src/d1-hold-cap/tests/*.test.ts src/d1-cap-cooldown/tests/*.test.ts
# 2 the independent verifier: record, pins, evidence hashes, the reproducible rebuild and the device
r verify-acceptance 0 $SB tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 "$SHA" --binary research/gpu-phase14/build/gb14 --rebuild --device
# 3 the live official gate: the legacy topology (pinned tool, pilot domain) and an emergency search domain on it
r official-gate-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-backend/official-preflight.ts --study $ST --door D24
r official-gate-emergency-search-D24 0 "${OFF[@]}" $SB $NODE $TS tools/gpu-phase14/live-gate-emergency.ts --study $ST --door D24
# 4 the live official gate with D1-pool domains (caps and cooldowns OFF: Phase 12's domain shapes, eligible symbols)
r official-gate-pool5-search-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols GDX,VGT,DE,ITB,IYT --policies search
r official-gate-pool5-fixed-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols GDX,VGT,DE,ITB,IYT --policies fixed
r official-gate-pool4-search-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols DE,DIS,GDX,VGT --policies search
r official-gate-pool3-off-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols DIS,ITB,IYT --policies off
# 5 the live official gate with CAP domains (cooldown OFF: Phase 13's shapes)
r official-gate-pool5-cap-search-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols DE,DIS,GDX,ITB,VGT --policies search --caps search
r official-gate-pool4-cap-single-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols DE,DIS,ITB,VGT --policies off --caps single
# 6 the live official gate with COOLDOWN domains: per-book cooldowns searchable over A04D's grid with OFF on searchable caps
#   (five books, policies searchable), a fixed 30-day cap with a fixed 5-session cooldown on every book (five books,
#   N/emergency's policy fixed; A04D's common C arm shape), a fixed cap and cooldown on the first book only (three books;
#   A04D's single C arm shape), a two-book pool with searchable caps and cooldowns, and a one-book pool
r official-gate-pool5-cd-search-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols DE,DIS,GDX,ITB,VGT --policies search --caps search --cooldown search
r official-gate-pool5-cd-fixed-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols GDX,VGT,DE,ITB,IYT --policies fixed --caps fixed --cooldown fixed
r official-gate-pool3-cd-single-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols DE,DIS,ITB --policies off --caps single --cooldown single
r official-gate-pool2-cd-search-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols GDX,VGT --policies off --caps search --cooldown search
r official-gate-pool1-cd-fixed-D24 0 "${OFF[@]}" $SB $NODE $TS $GATE --symbols IYT --policies off --caps fixed --cooldown fixed
# 7 refusals: a non-official purpose; a process without --no-maglev (the cooldown domain)
r official-gate-cd-wrong-purpose 3 env GPU_POLICY_PURPOSE=diagnostic $SB $NODE $TS $GATE --symbols DE,DIS,GDX,ITB,VGT --policies search --caps search --cooldown search
r official-gate-cd-maglev 3 "${OFF[@]}" $SB $NODE --experimental-transform-types --disable-warning=ExperimentalWarning $GATE --symbols DE,DIS,GDX,ITB,VGT --policies search --caps search --cooldown search
# 8 the repository suite with the record in force, INSIDE the training-only sandbox (a contained unit; E8's command), classified
if [ "${3:-}" != "--no-npm-test" ]; then
  r npm-test-after-record 0 tools/gpu-phase14/launch-slice.sh "gpup14-npm-test-post-$(date -u +%H%M%S)" "$OUT/npm-test-after-record.unit.txt" --wait -- \
    /bin/bash -c "$NODE $TS --test --test-concurrency=4 --test-timeout=180000 'src/**/*.test.ts' > '$OUT/npm-test-after-record.tap.txt' 2>&1; echo \"node-test-exit=\$?\" >> '$OUT/npm-test-after-record.tap.txt'; exit 0"
  r npm-test-after-record-classified 0 python3 -I "$(dirname "$0")/classify-tests.py" tools/gpu-phase14/tests-record.ts "$OUT/npm-test-after-record.tap.txt"
fi
