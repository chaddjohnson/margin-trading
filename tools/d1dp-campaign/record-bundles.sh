#!/bin/bash
# Bundles every SEALED record-only stage of the campaign (round decisions, refinement plans, T7V triggers, selections, the
# sequential verdict, the frozen catalog) that is not yet in results/bundles/BUNDLES.jsonl, with
# tools/d1dp-campaign/stage-bundle.py --record (PROTOCOL_R2.md §15: every completed stage gets its compact bundle; the
# evaluating jobs are bundled by the orchestrator right after they complete). Idempotent; reads sealed records only.
#   tools/d1dp-campaign/record-bundles.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
C=research/d1-downside-protection-campaign
M=$C/results/bundles/BUNDLES.jsonl
done_names() { [ -f "$M" ] && python3 -I -c "import json,sys;[print(json.loads(l)['job']) for l in open(sys.argv[1]) if l.strip()]" "$M" || true; }
have=$(done_names)
for f in $C/results/rounds/*.json $C/results/refine-plan/*.json $C/results/t7v/*.json $C/results/selection/*.json $C/results/sequential.json $C/FROZEN_CATALOG.json; do
  [ -f "$f" ] || continue
  [ "$(stat -c %a "$f")" = 444 ] || { echo "skip (not sealed): $f"; continue; }
  d=$(basename "$(dirname "$f")"); b=$(basename "$f" .json)
  case "$d" in d1-downside-protection-campaign) name="stage-$b" ;; results) name="stage-$b" ;; *) name="stage-$d-$b" ;; esac
  grep -qxF "$name" <<< "$have" && continue
  python3 -I tools/d1dp-campaign/stage-bundle.py --record "$f" "$name" | cut -c1-200
done
