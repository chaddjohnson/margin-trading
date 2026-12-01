#!/bin/bash
# The D1 downside-protection campaign's bounded ENGINEERING PILOT (PROTOCOL.md §12; Assignment 2 stage A2-S11), ONCE,
# after the GPU Phase 10 record is ACCEPTED and committed and the campaign protocol is frozen. Every evaluation is an
# OFFICIAL job (src/gpu-backend/officialRunner.ts → main.ts → openOfficialGpuSession) on D19 / D24 only; engineering-only
# (never selection evidence; reported as counts, rates and resources). Faults are applied ONLY to this pilot's own units
# and their own server processes. Fail-fast; START=<n> resumes from step n (jobs refuse recreation: JOB_EXISTS).
# Never edit this file while it runs.
#   tools/d1-downside-protection/launch.sh d1dpc-pilot-chain <abs log> -- /usr/bin/env START=1 /bin/bash research/d1-downside-protection-campaign/chains/pilot.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OFF="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization $NODE --no-maglev --expose-gc --max-old-space-size=14000 --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/officialRunner.ts research/d1-downside-protection-campaign src/d1dp-campaign/main.ts"
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
R=research/d1-downside-protection-campaign/results
LOG=$ROOT/$R/logs/pilot
START=${START:-1}
mkdir -p "$LOG" "$R/pilot"
say() { echo "$(date -u +%FT%TZ) $*"; }
fail() { say "FAILED: $*"; exit 1; }
k=0
S() { k=$((k+1)); if [ $k -lt "$START" ]; then say "skip $k"; return 1; fi; say "step $k"; return 0; }
run() { # run <name> <expected rc> <unit> -- <command...>
  local name=$1 want=$2 unit=$3; shift 4
  say "start [$name] unit $unit"
  tools/d1-downside-protection/launch.sh "$unit" "$LOG/$name.txt" --wait -- "$@"
  local rc=$?
  say "end [$name] rc=$rc (want $want)"
  [ "$rc" = "$want" ] || fail "$name rc=$rc"
}
receipts() { local f=$R/jobs/$1/receipts.jsonl; [ -f "$f" ] && wc -l < "$f" || echo 0; }
waitReceipts() { for i in $(seq 1 600); do [ "$(receipts "$1")" -ge "$2" ] && return 0; sleep 0.5; done; return 1; }
waitInactive() { for i in $(seq 1 600); do systemctl --user is-active --quiet "$1" || return 0; sleep 0.5; done; return 1; }
CMP() { $NODE $TS tools/d1dp-campaign/compare-pilot.ts "$1" "$2" --out "$R/pilot/compare-$2.json" > "$LOG/compare-$2.txt" 2>&1 || fail "compare $2"; say "compare [$2] $(tail -1 "$LOG/compare-$2.txt")"; }

[ -z "$(git status --porcelain -- src tools config research/d1-downside-protection-campaign/PROTOCOL.md research/d1-downside-protection-campaign/STANDARD_ADOPTION.json)" ] || fail "commit the code and the protocol first"

# throughput on the study schedule (D19, D24)
S && run TP-D19 0 d1dpc-p-tp19 -- $OFF pilot --shape TP-D19
S && run TP-D24 0 d1dpc-p-tp24 -- $OFF pilot --shape TP-D24
# reachability and every lane path
S && run P-D19-all 0 d1dpc-p-all19 -- $OFF pilot --shape P-D19-all
S && run P-D24-mix 0 d1dpc-p-mix24 -- $OFF pilot --shape P-D24-mix
S && run P-D24-informed 0 d1dpc-p-inf24 -- $OFF pilot --shape P-D24-informed
S && run P-D24-refine 0 d1dpc-p-ref24 -- $OFF pilot --shape P-D24-refine
# recovery: the uninterrupted reference and four interrupted arms, each resumed
S && run R-D19 0 d1dpc-p-r19 -- $OFF pilot --shape R-D19
if S; then
  run R-D19-stop 75 d1dpc-p-r19-stop -- $OFF pilot --shape R-D19 --suffix stop --stop-after 3000
  run R-D19-stop-resume 0 d1dpc-p-r19-stop-r -- $OFF pilot --shape R-D19 --suffix stop --resume
fi
if S; then
  tools/d1-downside-protection/launch.sh d1dpc-p-r19-term "$LOG/R-D19-term.txt" -- $OFF pilot --shape R-D19 --suffix term || fail "term launch"
  waitReceipts pilot-R-D19-term 3 || fail "term: no progress"
  say "term: SIGTERM (systemctl stop) after $(receipts pilot-R-D19-term) batches"
  systemctl --user stop d1dpc-p-r19-term; waitInactive d1dpc-p-r19-term || fail "term: still active"
  run R-D19-term-resume 0 d1dpc-p-r19-term-r -- $OFF pilot --shape R-D19 --suffix term --resume
fi
if S; then
  tools/d1-downside-protection/launch.sh d1dpc-p-r19-kill "$LOG/R-D19-kill.txt" -- $OFF pilot --shape R-D19 --suffix kill || fail "kill launch"
  waitReceipts pilot-R-D19-kill 3 || fail "kill: no progress"
  say "kill: unit SIGKILL after $(receipts pilot-R-D19-kill) batches"
  systemctl --user kill --signal=SIGKILL d1dpc-p-r19-kill; waitInactive d1dpc-p-r19-kill || fail "kill: still active"
  run R-D19-kill-resume 0 d1dpc-p-r19-kill-r -- $OFF pilot --shape R-D19 --suffix kill --resume
fi
if S; then
  tools/d1-downside-protection/launch.sh d1dpc-p-r19-srv "$LOG/R-D19-srv.txt" -- $OFF pilot --shape R-D19 --suffix srv || fail "srv launch"
  waitReceipts pilot-R-D19-srv 3 || fail "srv: no progress"
  CG=$(systemctl --user show -p ControlGroup --value d1dpc-p-r19-srv)
  PID=$(for p in $(cat "/sys/fs/cgroup$CG/cgroup.procs"); do [ "$(readlink -f /proc/$p/exe 2>/dev/null)" = "$ROOT/research/gpu-phase10/build/gb10" ] && echo "$p"; done | head -1)
  [ -n "$PID" ] || fail "srv: the pilot's own GPU server process was not found in its unit"
  say "srv: SIGKILL of the pilot's own GPU server pid $PID after $(receipts pilot-R-D19-srv) batches"
  kill -9 "$PID"; waitInactive d1dpc-p-r19-srv || fail "srv: still active"
  run R-D19-srv-resume 0 d1dpc-p-r19-srv-r -- $OFF pilot --shape R-D19 --suffix srv --resume
fi
if S; then
  for a in stop term kill srv; do CMP pilot-R-D19 "pilot-R-D19-$a"; done
fi
# the qualification instrument end to end (3 shortlisted members of R-D19 + N/original; D19)
S && run Q-D19 0 d1dpc-p-q19 -- $OFF pilot-qualify --source pilot-R-D19
# Mode A: two concurrent jobs (TP-D19 twice, own job names) — throughput, memory, VRAM
if S; then
  tools/d1-downside-protection/launch.sh d1dpc-p-c1 "$LOG/conc-1.txt" -- $OFF pilot --shape TP-D19 --suffix conc1 || fail "conc1"
  tools/d1-downside-protection/launch.sh d1dpc-p-c2 "$LOG/conc-2.txt" -- $OFF pilot --shape TP-D19 --suffix conc2 || fail "conc2"
  sleep 5; waitInactive d1dpc-p-c1; while systemctl --user is-active --quiet d1dpc-p-c1 || systemctl --user is-active --quiet d1dpc-p-c2; do sleep 5; done
  for j in pilot-TP-D19-conc1 pilot-TP-D19-conc2; do [ -f "$R/jobs/$j/complete.json" ] || fail "$j did not complete"; done
  CMP pilot-TP-D19 pilot-TP-D19-conc1
  CMP pilot-TP-D19 pilot-TP-D19-conc2
fi
# lossless compression of one completed pilot archive with its restoration test (the D3 procedure)
S && { python3 -I tools/d1dp-campaign/compress-archive.py pilot-P-D19-all > "$LOG/compress.txt" 2>&1 || fail compress; say "compress $(tail -1 "$LOG/compress.txt")"; }
# a compact report bundle per completed pilot job (PROTOCOL.md §15; cache/bundles/<job>.zip, manifest results/bundles/BUNDLES.jsonl)
if S; then
  for j in $(ls "$R/jobs" | grep '^pilot-'); do
    if [ -f "$R/jobs/$j/complete.json" ]; then python3 -I tools/d1dp-campaign/stage-bundle.py "$j" >> "$LOG/bundles.txt" 2>&1 || fail "bundle $j"; fi
  done
  say "bundles $(wc -l < "$LOG/bundles.txt")"
fi
# the pilot summary (resources, throughput, storage, recovery)
S && { $NODE $TS tools/d1dp-campaign/pilot-summary.ts > "$LOG/summary.txt" 2>&1 || fail summary; say "summary $(tail -1 "$LOG/summary.txt" | cut -c1-300)"; }
say "pilot chain complete"
