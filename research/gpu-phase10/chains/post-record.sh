#!/bin/bash
# gpu-phase10 post-record checks (PROTOCOL.md §5 "then"; RUN_COMMANDS.md "after the record"), run ONCE after the
# ACCEPTED record is committed: the independent verifier (rebuild + device + out-of-band sha256), the record-in-force
# tests, the live official gate on this study (D24) and its refusals (wrong purpose, Maglev), every study preflight, and
# `npm test` after the record (0 failures expected). Outputs go to results/post-record/ only (never rewrites evidence the
# record hashes); results/tests/record-in-force-after.txt is the rerun the tests record names (tests-record.ts rule A4).
#   /bin/bash research/gpu-phase10/chains/post-record.sh <record sha256>
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
SHA=${1:?record sha256}
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
OUT=research/gpu-phase10/results/post-record
mkdir -p "$OUT"
say() { echo "$(date -u +%FT%TZ) $*"; }
r() { local name=$1 want=$2; shift 2; "$@" > "$OUT/$name.txt" 2>&1; local rc=$?; echo "exit=$rc" >> "$OUT/$name.txt"; say "$name rc=$rc (want $want)"; [ "$rc" = "$want" ]; }
ok=0
r verify-acceptance 0 tools/gpu-backend/verify-acceptance.sh --rebuild --device --expect-record-sha256 "$SHA" || ok=1
r record-in-force-tests 0 "$NODE" $TS --test src/gpu-backend/tests/policy.test.ts src/gpu-backend/tests/enforcement.test.ts src/research-standard/tests/preflight.test.ts || ok=1
cp "$OUT/record-in-force-tests.txt" research/gpu-phase10/results/tests/record-in-force-after.txt
r official-gate-D24 0 /usr/bin/env GPU_POLICY_PURPOSE=official-optimization "$NODE" $TS tools/gpu-backend/official-preflight.ts --study research/gpu-phase10 --door D24 || ok=1
r official-gate-wrong-purpose 3 /usr/bin/env GPU_POLICY_PURPOSE=diagnostic "$NODE" $TS tools/gpu-backend/official-preflight.ts --study research/gpu-phase10 --door D24 || ok=1
r official-gate-maglev 3 /usr/bin/env GPU_POLICY_PURPOSE=official-optimization "$NODE" --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-backend/official-preflight.ts --study research/gpu-phase10 --door D24 || ok=1
r preflight-all 0 /usr/bin/env GPU_POLICY_PURPOSE=diagnostic "$NODE" $TS src/research-standard/main.ts --all || ok=1
r npm-test-after-record 0 npm test || ok=1
say "post-record $([ $ok = 0 ] && echo PASS || echo FAILED)"
exit $ok
