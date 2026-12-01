#!/bin/bash
# The storage guard's live test (PROTOCOL.md §13; Assignment 2 A2-S11, engineering only, D19): a guarded pilot job
# (pilot-R-D19-guard: the R-D19 recovery shape) is admitted and launched by tools/d1dp-campaign/guarded-launch.sh (which
# also starts the 40 GiB watchdog unit d1dpc-storage-watch); after 3 device batches a ONE-SHOT test watchdog with its
# guard raised above the free space (--guard-gib 100000, recorded as a test in results/storage/guard.jsonl) stops every
# campaign job unit gracefully; the job must checkpoint and stop, resume through the guarded launcher with --resume, and
# equal the uninterrupted reference pilot-R-D19 (tools/d1dp-campaign/compare-pilot.ts). Then its report bundle and the
# refreshed pilot summary. Fail-fast. Never edit this file while it runs.
#   tools/d1-downside-protection/launch.sh d1dpc-guard-test <abs log> -- /bin/bash research/d1-downside-protection-campaign/chains/guard-test.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OFF="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization $NODE --no-maglev --expose-gc --max-old-space-size=14000 --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/officialRunner.ts research/d1-downside-protection-campaign src/d1dp-campaign/main.ts"
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
R=research/d1-downside-protection-campaign/results
LOG=$ROOT/$R/logs/pilot
say() { echo "$(date -u +%FT%TZ) $*"; }
fail() { say "FAILED: $*"; exit 1; }
receipts() { local f=$R/jobs/$1/receipts.jsonl; [ -f "$f" ] && wc -l < "$f" || echo 0; }
[ -z "$(git status --porcelain -- src tools config research/d1-downside-protection-campaign/PROTOCOL.md research/d1-downside-protection-campaign/STANDARD_ADOPTION.json)" ] || fail "commit the code and the tools first"

say "guard-test: guarded launch of pilot-R-D19-guard"
tools/d1dp-campaign/guarded-launch.sh d1dpc-p-r19-guard "$LOG/R-D19-guard.txt" -- $OFF pilot --shape R-D19 --suffix guard || fail "guarded launch"
systemctl --user is-active --quiet d1dpc-storage-watch || fail "the watchdog unit is not running"
for i in $(seq 1 600); do [ "$(receipts pilot-R-D19-guard)" -ge 3 ] && break; sleep 0.5; done
[ "$(receipts pilot-R-D19-guard)" -ge 3 ] || fail "no progress"
say "guard-test: test watchdog (guard raised above free space) after $(receipts pilot-R-D19-guard) batches"
"$NODE" $TS tools/d1dp-campaign/storage-guard.ts watch --once --guard-gib 100000 >> "$LOG/guard-test-watch.txt" 2>&1 || fail "test watchdog"
for i in $(seq 1 600); do systemctl --user is-active --quiet d1dpc-p-r19-guard || break; sleep 0.5; done
systemctl --user is-active --quiet d1dpc-p-r19-guard && fail "the job did not stop"
grep -q "graceful stop" "$LOG/R-D19-guard.txt" || fail "no graceful stop in the job log"
say "guard-test: stopped gracefully; resume through the guarded launcher"
tools/d1dp-campaign/guarded-launch.sh d1dpc-p-r19-guard-r "$LOG/R-D19-guard-resume.txt" --wait -- $OFF pilot --shape R-D19 --suffix guard --resume || fail "resume"
[ -f "$R/jobs/pilot-R-D19-guard/complete.json" ] || fail "the resumed job did not complete"
"$NODE" $TS tools/d1dp-campaign/compare-pilot.ts pilot-R-D19 pilot-R-D19-guard --out "$R/pilot/compare-pilot-R-D19-guard.json" > "$LOG/compare-pilot-R-D19-guard.txt" 2>&1 || fail "compare"
say "compare [pilot-R-D19-guard] $(tail -1 "$LOG/compare-pilot-R-D19-guard.txt")"
python3 -I tools/d1dp-campaign/stage-bundle.py pilot-R-D19-guard >> "$LOG/bundles.txt" 2>&1 || fail "bundle"
"$NODE" $TS tools/d1dp-campaign/pilot-summary.ts > "$LOG/summary.txt" 2>&1 || fail summary
say "summary $(tail -1 "$LOG/summary.txt" | cut -c1-200)"
say "guard test complete"
