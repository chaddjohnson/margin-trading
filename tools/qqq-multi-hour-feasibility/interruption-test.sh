#!/usr/bin/env bash
# The analysis interruption test (PROTOCOL.md §13): launch the market-stage replay in qqqmh.slice, SIGKILL its unit after
# 25 s, check that nothing final was left, rerun it to completion and compare every CSV with the sealed stage outputs.
# Writes research/qqq-multi-hour-feasibility/results/engineering/interruption-test.json.
set -uo pipefail
cd "$(dirname "$0")/../.."
S=research/qqq-multi-hour-feasibility
D=$PWD/$S/cache/interruption
L=$PWD/$S/cache/logs/interruption.log
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
rm -rf "$D" && mkdir -p "$D"
export GPU_POLICY_PURPOSE=diagnostic
T0=$(date -u +%FT%TZ)
tools/qqq-multi-hour-feasibility/launch.sh qqqmh-int1 "$L" -- $N --no-maglev --max-old-space-size=16384 --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/interruption-run.ts "$D"
sleep 25
systemctl --user kill --signal=SIGKILL qqqmh-int1
for i in $(seq 1 30); do systemctl --user is-active --quiet qqqmh-int1 || break; sleep 1; done
KILLED=$(date -u +%FT%TZ)
DONE_AFTER_KILL=$([ -f "$D/DONE.json" ] && echo true || echo false)
FILES_AFTER_KILL=$(cd "$D" && find . -type f | sort | tr '\n' ' ')
tools/qqq-multi-hour-feasibility/launch.sh qqqmh-int2 "$L" --wait -- $N --no-maglev --max-old-space-size=16384 --experimental-transform-types --disable-warning=ExperimentalWarning tools/qqq-multi-hour-feasibility/interruption-run.ts "$D" > /dev/null
RERUN_EXIT=$?
T1=$(date -u +%FT%TZ)
CMP=""
ALL=true
for f in summary.csv barriers.csv censoring.csv overlaps.csv event-counts.csv; do
  a=$(sha256sum "$S/results/market/$f" | cut -c1-64); b=$(sha256sum "$D/$f" 2>/dev/null | cut -c1-64)
  [ "$a" = "$b" ] || ALL=false
  CMP="$CMP{\"file\":\"$f\",\"sealed\":\"$a\",\"rerun\":\"$b\",\"equal\":$([ "$a" = "$b" ] && echo true || echo false)},"
done
LA=$(python3 -c "import json;print(json.load(open('$S/results/market/market.stage.json'))['ledger']['sha256'])")
LB=$(sha256sum "$D/cache/event-ledger.csv.gz" | cut -c1-64)
[ "$LA" = "$LB" ] || ALL=false
cat > "$S/results/engineering/interruption-test.json" <<JSON
{"kind":"analysis interruption test (SIGKILL mid-stage, deterministic replay)","started":"$T0","killedAt":"$KILLED","finished":"$T1",
 "doneMarkerAfterKill":$DONE_AFTER_KILL,"filesAfterKill":"$FILES_AFTER_KILL","rerunExit":$RERUN_EXIT,
 "comparisons":[${CMP%,}],"ledger":{"sealed":"$LA","rerun":"$LB","equal":$([ "$LA" = "$LB" ] && echo true || echo false)},
 "pass":$([ "$ALL" = true ] && [ "$DONE_AFTER_KILL" = false ] && [ $RERUN_EXIT -eq 0 ] && echo true || echo false)}
JSON
cat "$S/results/engineering/interruption-test.json"
