#!/bin/bash
# gpu-phase14 (PROTOCOL.md §5–§6): the FULL acceptance campaign for the OPTIONAL POST-CAP REENTRY COOLDOWN per D1-pool
# book (MSD1 A04D; docs/gpu/PARITY_CHECKLIST.md §2: the CPU closure, the CUDA sources, the host path and the enforcement
# group changed; adapted from research/gpu-phase13/chains/final.sh, whose legacy, pool and cap steps it keeps fresh on the
# final binary — the allocator poolCore is shared by every topology — on DEVELOPMENT data only: no FULL door, no 2025
# episode, the anchors at their DEV endpoint only; every real pool door COPX-free — and to which it adds the cooldown gates
# CDA (in the parity chain), CDM (the cooled pool mini-optimization), Q5, CDB (the cooldown census) and the cooled
# throughput), ONCE, on the committed final tree and the final binary research/gpu-phase14/build/gb14. NON-OFFICIAL
# (purposes parity-test / benchmark): nothing here is official optimization evidence; the only optimizations are the
# fixed-seed engineering mini schedules on development doors (gates A4, A4-EM, PM, CM, CDM). Every Node process runs as
# `node --no-maglev …` inside gpup14.slice (MemoryHigh 44G, MemoryMax 48G, swap 0) and inside the TRAINING-ONLY data
# sandbox (tools/gpu-phase14/launch-slice.sh → tools/d1-cap-cooldown/sandbox.sh: the six eligible symbols only, nothing
# after 2024-12-31 is readable). Storage (docs/research/STORAGE_POLICY.md): ≥ 160 GiB free to start, every step refused
# under 110 GiB (the 100 GiB reserve). Strictly sequential except the declared concurrency pairs and the two-process
# reliability run; fail-fast; START=<n> resumes from step n (each step's jobs refuse to be recreated: JOB_EXISTS). Never
# edit this file while it runs.
#   tools/gpu-phase14/launch-slice.sh p14chain-final <abs log> -- /usr/bin/env START=1 /bin/bash research/gpu-phase14/chains/final.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning"
R=research/gpu-phase14/results
LOG=$ROOT/$R/logs/final
START=${START:-1}
HW=8
mkdir -p "$LOG" "$R/compare" "$R/parity" "$R/policy" "$R/risk-parity" "$R/qualify" "$R/sustained" "$R/anchors" "$R/boundary" "$R/throughput" "$R/overlap" "$R/msd1"
say() { echo "$(date -u +%FT%TZ) $*"; }
fail() { say "FAILED: $*"; exit 1; }
k=0
S() { k=$((k+1)); if [ $k -lt "$START" ]; then say "skip $k"; return 1; fi; [ "$(df --output=avail -B1G "$ROOT" | tail -1 | tr -d ' ')" -ge 110 ] || fail "step $k: less than 110 GiB free (the storage policy's 100 GiB reserve)"; say "step $k"; return 0; }
run() { # run <name> <expected rc> <unit> -- <command...>   (a contained sub-unit in the data sandbox; waits)
  local name=$1 want=$2 unit=$3; shift 4
  say "start [$name] unit $unit"
  tools/gpu-phase14/launch-slice.sh "$unit" "$LOG/$name.txt" --wait -- "$@"
  local rc=$?
  say "end [$name] rc=$rc (want $want)"
  [ "$rc" = "$want" ] || fail "$name rc=$rc"
}
N() { "$NODE" $TS --max-old-space-size=14000 "$@"; }
JOB() { echo /usr/bin/env GPU_POLICY_PURPOSE=${P:-parity-test} "$NODE" $TS --max-old-space-size=12000 tools/gpu-phase14/job.ts "$@"; }
CMP() { local name=$1; shift; N tools/gpu-phase14/compare.ts "$@" --out "$R/compare/$name.json" > "$LOG/compare-$name.txt" 2>&1 || fail "compare $name"; say "compare [$name] $(tail -1 "$LOG/compare-$name.txt")"; }
RP() { local name=$1; shift; run "risk-parity-$name" 0 "gpup14-rp-$name" -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/risk-parity.ts --label "$name" --host-workers $HW --workers 12 "$@" --out "$R/risk-parity/$name.json"; }
BENCH() { echo /usr/bin/env GPU_POLICY_PURPOSE=benchmark "$NODE" $TS --max-old-space-size=14000 "$@"; }
units_active() { systemctl --user is-active "$@" 2>/dev/null | grep -c '^active$'; }

[ -z "$(git status --porcelain -- src tools config research/gpu-phase14/PROTOCOL.md research/gpu-phase14/chains)" ] || fail "the source is not committed"
[ "$(df --output=avail -B1G "$ROOT" | tail -1 | tr -d ' ')" -ge 160 ] || fail "less than 160 GiB free before the campaign (the 100 GiB reserve + the campaign's peak)"

# 1 B1 the final binary (reproducible; the CUDA sources changed: the kernels differ from gb12 by design)
S && { tools/gpu-phase14/build-final.sh > "$LOG/build-final.txt" 2>&1 || fail build-final; say "build-final $(tail -1 "$LOG/build-final.txt")"; }
# 2 A1 + PA + CA the parity campaign (Phase 12's legacy runs on development doors + the D1-pool runs + the capped pool runs; zero tolerance)
S && { /usr/bin/env HW=$HW PARITY_OUT=$R/parity/final PARITY_LOG=$LOG/parity /bin/bash research/gpu-phase14/chains/parity.sh > "$LOG/parity-chain.txt" 2>&1 || fail parity-campaign; say "parity campaign complete"; }
# 3 A1 summary (the legacy runs); 4 PA summary (the pool runs, the predeclared coverage checks)
S && { N tools/gpu-phase14/parity-summary.ts $R/parity/final > "$LOG/parity-summary.txt" 2>&1 || fail parity-summary; say "parity-summary $(tail -1 "$LOG/parity-summary.txt" | cut -c1-200)"; }
S && { N tools/gpu-phase14/pool-parity-summary.ts $R/parity/final > "$LOG/pool-parity-summary.txt" 2>&1 || fail pool-parity-summary; say "pool-parity-summary $(tail -1 "$LOG/pool-parity-summary.txt" | cut -c1-300)"; }
# 5 D1 the legacy GPU input = GPU Phase 9's accepted export (= Phase 11's); 6 PD the pool dataset identity
S && { N tools/gpu-phase14/dataset-identity.ts > "$LOG/dataset-identity.txt" 2>&1 || fail dataset-identity; say "dataset-identity $(tail -1 "$LOG/dataset-identity.txt")"; }
S && { N tools/gpu-phase14/pool-dataset-identity.ts --out $R/pool-dataset-identity.json > "$LOG/pool-dataset-identity.txt" 2>&1 || fail pool-dataset-identity; say "pool-dataset-identity $(tail -1 "$LOG/pool-dataset-identity.txt" | cut -c1-200)"; }
# 7–8 PO the overlap of the legacy and pool execution paths (sizes 1–2)
for d in D19 D24; do
  S && run "overlap-$d" 0 "gpup14-overlap-$d" -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/pool-overlap.ts --door $d --subjects 600 --out "$R/overlap/overlap-$d.json"
done
# 9 A2 Assignment 3's 48 sealed finalists on D24 (CPU = GPU = sealed C24 figures)
S && run finalists 0 gpup14-finalists -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/parity-finalists.ts --host-workers $HW --out "$R/parity/finalists.json"
# 10–15 R1–R3 the risk-delivery parity through the EvalLab (Phase 9's four runs); R4 with emergency policies
S && RP edge-D21 --door D21 --edge research/gpu-phase14/results/risk-parity/edge-subjects-D21.json --options base,cost10
S && RP edge-D24 --door D24 --edge research/gpu-phase14/results/risk-parity/edge-subjects-D24.json --options base,cost10
S && RP finalists-D24 --door D24 --finalists --options base,cost10,cost0,rate14
S && RP random-D19 --door D19 --random 1000 --options base,cost0
S && RP em-random-D19 --door D19 --random 800 --options base,slip25,nextopen --emergency mixed
S && RP em-finalists-D24 --door D24 --finalists --options base,cost10,rate14 --emergency both
# 16–19 A3 sealed optimizer replays
S && run a3-plain 0 gpup14-a3-plain -- $(P=benchmark JOB --job a3:C19:broad1 --job-name a3-plain --host-workers $HW --batch 8192)
S && run a3-risk 0 gpup14-a3-risk -- $(P=benchmark JOB --job a3:C19:broad1 --job-name a3-risk --risk --host-workers $HW --batch 8192)
S && run a2-plain 0 gpup14-a2-plain -- $(P=benchmark JOB --job a2:C19:base --job-name a2-plain --host-workers $HW --batch 8192)
if S; then
  CMP a3-plain-vs-sealed sealed a3-plain a3 C19 broad1
  CMP a3-risk-vs-sealed sealed a3-risk a3 C19 broad1 --strip-envelope
  CMP a2-plain-vs-sealed sealed a2-plain a2 C19 base
fi
# 20–29 A4 the fixed-seed mini-optimization without policies (Phase 9's schedule)
S && run mini-gpu-w8 0 gpup14-mini-w8 -- $(JOB --job mini --job-name mini-gpu-w8 --host-workers 8 --batch 8192)
S && run mini-cpu 0 gpup14-mini-cpu -- $(JOB --job mini --job-name mini-cpu --backend cpu --workers 12)
S && run mini-gpu-w1 0 gpup14-mini-w1 -- $(JOB --job mini --job-name mini-gpu-w1 --host-workers 1 --batch 8192)
S && run mini-gpu-w0 0 gpup14-mini-w0 -- $(JOB --job mini --job-name mini-gpu-w0 --batch 8192)
if S; then
  run mini-stop 75 gpup14-mini-stop -- $(JOB --job mini --job-name mini-stop --host-workers 8 --batch 8192 --stop-after 8000)
  run mini-stop-resume 0 gpup14-mini-stop-r -- $(JOB --job mini --job-name mini-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-mini-kill "$LOG/mini-kill.txt" -- $(JOB --job mini --job-name mini-kill --host-workers 8 --batch 8192) || fail "kill launch"
  K=$R/jobs/mini-kill/receipts.jsonl
  for i in $(seq 1 240); do [ -f "$K" ] && [ "$(wc -l < "$K")" -ge 4 ] && break; sleep 0.5; done
  [ "$(wc -l < "$K")" -ge 4 ] || fail "kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup14-mini-kill; sleep 3
  say "mini-kill: SIGKILLed after $(wc -l < "$K") batches"
  run mini-kill-resume 0 gpup14-mini-kill-r -- $(JOB --job mini --job-name mini-kill --resume --host-workers 8 --batch 8192)
fi
S && run mini-risk-gpu 0 gpup14-mini-risk-gpu -- $(JOB --job mini --job-name mini-risk-gpu --risk --host-workers 8 --batch 8192)
S && run mini-risk-cpu 0 gpup14-mini-risk-cpu -- $(JOB --job mini --job-name mini-risk-cpu --risk --backend cpu --workers 12)
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-conc-plain "$LOG/mini-conc-plain.txt" -- $(JOB --job mini --job-name mini-conc-plain --host-workers 8 --batch 8192) || fail "conc plain"
  tools/gpu-phase14/launch-slice.sh gpup14-conc-risk "$LOG/mini-conc-risk.txt" -- $(JOB --job mini --job-name mini-conc-risk --risk --host-workers 8 --batch 8192) || fail "conc risk"
  sleep 5
  while [ "$(units_active gpup14-conc-plain gpup14-conc-risk)" -gt 0 ]; do sleep 5; done
  for j in mini-conc-plain mini-conc-risk; do [ -f "$R/jobs/$j/complete.json" ] || fail "$j did not complete"; done
fi
if S; then
  CMP mini-gpu-vs-cpu arms mini-gpu-w8 mini-cpu
  CMP mini-w1-vs-w8 arms mini-gpu-w8 mini-gpu-w1
  CMP mini-w0-vs-w8 arms mini-gpu-w8 mini-gpu-w0
  CMP mini-stopped-resumed-vs-ref arms mini-gpu-w8 mini-stop
  CMP mini-killed-resumed-vs-ref arms mini-gpu-w8 mini-kill
  CMP mini-risk-gpu-vs-cpu arms mini-risk-gpu mini-risk-cpu
  CMP mini-risk-vs-plain arms mini-gpu-w8 mini-risk-gpu --strip-envelope
  CMP mini-concurrent-plain-vs-ref arms mini-gpu-w8 mini-conc-plain
  CMP mini-concurrent-risk-vs-ref arms mini-risk-gpu mini-conc-risk
fi
# 30–37 A4-EM the fixed-seed emergency mini-optimization (Phase 11's schedule)
EM="--job emmini --em-domain mixed --population 32 --generations 8"
S && run emmini-gpu-w8 0 gpup14-emmini-w8 -- $(JOB $EM --job-name emmini-gpu-w8 --host-workers 8 --batch 8192)
S && run emmini-cpu 0 gpup14-emmini-cpu -- $(JOB $EM --job-name emmini-cpu --backend cpu --workers 12)
S && run emmini-gpu-w0 0 gpup14-emmini-w0 -- $(JOB $EM --job-name emmini-gpu-w0 --batch 8192)
if S; then
  run emmini-stop 75 gpup14-emmini-stop -- $(JOB $EM --job-name emmini-stop --host-workers 8 --batch 8192 --stop-after 100)
  run emmini-stop-resume 0 gpup14-emmini-stop-r -- $(JOB $EM --job-name emmini-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-emmini-kill "$LOG/emmini-kill.txt" -- $(JOB $EM --job-name emmini-kill --host-workers 8 --batch 8192) || fail "emmini kill launch"
  K=$R/jobs/emmini-kill/receipts.jsonl
  for i in $(seq 1 600); do [ -f "$K" ] && [ "$(grep -c nonce "$K")" -ge 3 ] && break; sleep 0.2; done
  [ "$(grep -c nonce "$K")" -ge 3 ] || fail "emmini kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup14-emmini-kill; sleep 3
  say "emmini-kill: SIGKILLed after $(grep -c nonce "$K") batches"
  run emmini-kill-resume 0 gpup14-emmini-kill-r -- $(JOB $EM --job-name emmini-kill --resume --host-workers 8 --batch 8192)
fi
EMF="--job emmini --em-domain fixed --population 16 --generations 4"
S && run emmini-fixed-gpu 0 gpup14-emmini-fixed-gpu -- $(JOB $EMF --job-name emmini-fixed-gpu --host-workers 8 --batch 8192)
S && run emmini-fixed-cpu 0 gpup14-emmini-fixed-cpu -- $(JOB $EMF --job-name emmini-fixed-cpu --backend cpu --workers 12)
if S; then
  CMP emmini-gpu-vs-cpu arms emmini-gpu-w8 emmini-cpu
  CMP emmini-w0-vs-w8 arms emmini-gpu-w8 emmini-gpu-w0
  CMP emmini-stopped-resumed-vs-ref arms emmini-gpu-w8 emmini-stop
  CMP emmini-killed-resumed-vs-ref arms emmini-gpu-w8 emmini-kill
  CMP emmini-fixed-gpu-vs-cpu arms emmini-fixed-gpu emmini-fixed-cpu
fi
# 38–47 PM the fixed-seed D1-pool mini-optimization (tools/gpu-phase14/poolmini.ts): five books on D19, the mixed domain
PM="--job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain mixed --population 48 --generations 8"
PM4="--job poolmini --pool-door D21:VGT,DE,GDX,DIS --pm-domain mixed --population 48 --generations 8"
S && run pm-gpu-w8 0 gpup14-pm-w8 -- $(JOB $PM --job-name pm-gpu-w8 --host-workers 8 --batch 8192)
S && run pm-cpu 0 gpup14-pm-cpu -- $(JOB $PM --job-name pm-cpu --backend cpu --workers 12)
S && run pm-gpu-w0 0 gpup14-pm-w0 -- $(JOB $PM --job-name pm-gpu-w0 --batch 8192)
if S; then
  run pm-stop 75 gpup14-pm-stop -- $(JOB $PM --job-name pm-stop --host-workers 8 --batch 8192 --stop-after 150)
  run pm-stop-resume 0 gpup14-pm-stop-r -- $(JOB $PM --job-name pm-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-pm-kill "$LOG/pm-kill.txt" -- $(JOB $PM --job-name pm-kill --host-workers 8 --batch 8192) || fail "pm kill launch"
  K=$R/jobs/pm-kill/receipts.jsonl
  for i in $(seq 1 600); do [ -f "$K" ] && [ "$(grep -c nonce "$K")" -ge 3 ] && break; sleep 0.2; done
  [ "$(grep -c nonce "$K")" -ge 3 ] || fail "pm kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup14-pm-kill; sleep 3
  say "pm-kill: SIGKILLed after $(grep -c nonce "$K") batches"
  run pm-kill-resume 0 gpup14-pm-kill-r -- $(JOB $PM --job-name pm-kill --resume --host-workers 8 --batch 8192)
fi
S && run pm4-gpu 0 gpup14-pm4-gpu -- $(JOB $PM4 --job-name pm4-gpu --host-workers 8 --batch 8192)
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-pm-conc5 "$LOG/pm-conc5.txt" -- $(JOB $PM --job-name pm-conc5 --host-workers 8 --batch 8192) || fail "pm conc5"
  tools/gpu-phase14/launch-slice.sh gpup14-pm-conc4 "$LOG/pm-conc4.txt" -- $(JOB $PM4 --job-name pm-conc4 --host-workers 8 --batch 8192) || fail "pm conc4"
  sleep 5
  while [ "$(units_active gpup14-pm-conc5 gpup14-pm-conc4)" -gt 0 ]; do sleep 5; done
  for j in pm-conc5 pm-conc4; do [ -f "$R/jobs/$j/complete.json" ] || fail "$j did not complete"; done
fi
PMF="--job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain fixed --population 24 --generations 4"
S && run pm-fixed-gpu 0 gpup14-pm-fixed-gpu -- $(JOB $PMF --job-name pm-fixed-gpu --host-workers 8 --batch 8192)
S && run pm-fixed-cpu 0 gpup14-pm-fixed-cpu -- $(JOB $PMF --job-name pm-fixed-cpu --backend cpu --workers 12)
if S; then
  CMP pm-gpu-vs-cpu arms pm-gpu-w8 pm-cpu
  CMP pm-w0-vs-w8 arms pm-gpu-w8 pm-gpu-w0
  CMP pm-stopped-resumed-vs-ref arms pm-gpu-w8 pm-stop
  CMP pm-killed-resumed-vs-ref arms pm-gpu-w8 pm-kill
  CMP pm-concurrent-5-vs-ref arms pm-gpu-w8 pm-conc5
  CMP pm-concurrent-4-vs-ref arms pm4-gpu pm-conc4
  CMP pm-fixed-gpu-vs-cpu arms pm-fixed-gpu pm-fixed-cpu
fi
# CM the fixed-seed CAPPED pool mini-optimization (poolmini.ts --pm-domain capmixed: per-book cap genes; capfixed: fixed caps)
CM="--job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain capmixed --population 48 --generations 8"
S && run cm-gpu-w8 0 gpup14-cm-w8 -- $(JOB $CM --job-name cm-gpu-w8 --host-workers 8 --batch 8192)
S && run cm-cpu 0 gpup14-cm-cpu -- $(JOB $CM --job-name cm-cpu --backend cpu --workers 12)
S && run cm-gpu-w0 0 gpup14-cm-w0 -- $(JOB $CM --job-name cm-gpu-w0 --batch 8192)
if S; then
  run cm-stop 75 gpup14-cm-stop -- $(JOB $CM --job-name cm-stop --host-workers 8 --batch 8192 --stop-after 150)
  run cm-stop-resume 0 gpup14-cm-stop-r -- $(JOB $CM --job-name cm-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-cm-kill "$LOG/cm-kill.txt" -- $(JOB $CM --job-name cm-kill --host-workers 8 --batch 8192) || fail "cm kill launch"
  K=$R/jobs/cm-kill/receipts.jsonl
  for i in $(seq 1 600); do [ -f "$K" ] && [ "$(grep -c nonce "$K")" -ge 3 ] && break; sleep 0.2; done
  [ "$(grep -c nonce "$K")" -ge 3 ] || fail "cm kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup14-cm-kill; sleep 3
  say "cm-kill: SIGKILLed after $(grep -c nonce "$K") batches"
  run cm-kill-resume 0 gpup14-cm-kill-r -- $(JOB $CM --job-name cm-kill --resume --host-workers 8 --batch 8192)
fi
CMF="--job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain capfixed --population 24 --generations 4"
S && run cm-fixed-gpu 0 gpup14-cm-fixed-gpu -- $(JOB $CMF --job-name cm-fixed-gpu --host-workers 8 --batch 8192)
S && run cm-fixed-cpu 0 gpup14-cm-fixed-cpu -- $(JOB $CMF --job-name cm-fixed-cpu --backend cpu --workers 12)
if S; then
  CMP cm-gpu-vs-cpu arms cm-gpu-w8 cm-cpu
  CMP cm-w0-vs-w8 arms cm-gpu-w8 cm-gpu-w0
  CMP cm-stopped-resumed-vs-ref arms cm-gpu-w8 cm-stop
  CMP cm-killed-resumed-vs-ref arms cm-gpu-w8 cm-kill
  CMP cm-fixed-gpu-vs-cpu arms cm-fixed-gpu cm-fixed-cpu
fi
# CDM the fixed-seed COOLED pool mini-optimization (poolmini.ts --pm-domain cdmixed: per-book cooldown genes conditional on
# the per-book cap genes; cdfixed: fixed cooldowns)
CDM="--job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain cdmixed --population 48 --generations 8"
S && run cdm-gpu-w8 0 gpup14-cdm-w8 -- $(JOB $CDM --job-name cdm-gpu-w8 --host-workers 8 --batch 8192)
S && run cdm-cpu 0 gpup14-cdm-cpu -- $(JOB $CDM --job-name cdm-cpu --backend cpu --workers 12)
S && run cdm-gpu-w0 0 gpup14-cdm-w0 -- $(JOB $CDM --job-name cdm-gpu-w0 --batch 8192)
if S; then
  run cdm-stop 75 gpup14-cdm-stop -- $(JOB $CDM --job-name cdm-stop --host-workers 8 --batch 8192 --stop-after 150)
  run cdm-stop-resume 0 gpup14-cdm-stop-r -- $(JOB $CDM --job-name cdm-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-cdm-kill "$LOG/cdm-kill.txt" -- $(JOB $CDM --job-name cdm-kill --host-workers 8 --batch 8192) || fail "cdm kill launch"
  K=$R/jobs/cdm-kill/receipts.jsonl
  for i in $(seq 1 600); do [ -f "$K" ] && [ "$(grep -c nonce "$K")" -ge 3 ] && break; sleep 0.2; done
  [ "$(grep -c nonce "$K")" -ge 3 ] || fail "cdm kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup14-cdm-kill; sleep 3
  say "cdm-kill: SIGKILLed after $(grep -c nonce "$K") batches"
  run cdm-kill-resume 0 gpup14-cdm-kill-r -- $(JOB $CDM --job-name cdm-kill --resume --host-workers 8 --batch 8192)
fi
CDMF="--job poolmini --pool-door D19:GDX,VGT,DE,ITB,IYT --pm-domain cdfixed --population 24 --generations 4"
S && run cdm-fixed-gpu 0 gpup14-cdm-fixed-gpu -- $(JOB $CDMF --job-name cdm-fixed-gpu --host-workers 8 --batch 8192)
S && run cdm-fixed-cpu 0 gpup14-cdm-fixed-cpu -- $(JOB $CDMF --job-name cdm-fixed-cpu --backend cpu --workers 12)
if S; then
  CMP cdm-gpu-vs-cpu arms cdm-gpu-w8 cdm-cpu
  CMP cdm-w0-vs-w8 arms cdm-gpu-w8 cdm-gpu-w0
  CMP cdm-stopped-resumed-vs-ref arms cdm-gpu-w8 cdm-stop
  CMP cdm-killed-resumed-vs-ref arms cdm-gpu-w8 cdm-kill
  CMP cdm-fixed-gpu-vs-cpu arms cdm-fixed-gpu cdm-fixed-cpu
fi
# 48–50 Q1 / Q2 / Q3 qualification and ranking parity on the risk, emergency and pool mini archives (CPU = GPU)
S && { N tools/gpu-phase14/qualify-archives.ts mini-risk-cpu mini-risk-gpu --out $R/qualify/mini-risk.json > "$LOG/qualify.txt" 2>&1 || fail qualify; say "qualify $(tail -1 "$LOG/qualify.txt" | cut -c1-200)"; }
S && { N tools/gpu-phase14/qualify-archives.ts emmini-cpu emmini-gpu-w8 --out $R/qualify/emmini.json > "$LOG/qualify-emmini.txt" 2>&1 || fail qualify-emmini; say "qualify-emmini $(tail -1 "$LOG/qualify-emmini.txt" | cut -c1-200)"; }
S && { N tools/gpu-phase14/qualify-archives.ts pm-cpu pm-gpu-w8 --out $R/qualify/poolmini.json > "$LOG/qualify-poolmini.txt" 2>&1 || fail qualify-poolmini; say "qualify-poolmini $(tail -1 "$LOG/qualify-poolmini.txt" | cut -c1-200)"; }
# Q4 the capped pool mini archives
S && { N tools/gpu-phase14/qualify-archives.ts cm-cpu cm-gpu-w8 --out $R/qualify/capmini.json > "$LOG/qualify-capmini.txt" 2>&1 || fail qualify-capmini; say "qualify-capmini $(tail -1 "$LOG/qualify-capmini.txt" | cut -c1-200)"; }
# Q5 the cooled pool mini archives
S && { N tools/gpu-phase14/qualify-archives.ts cdm-cpu cdm-gpu-w8 --out $R/qualify/cdmini.json > "$LOG/qualify-cdmini.txt" 2>&1 || fail qualify-cdmini; say "qualify-cdmini $(tail -1 "$LOG/qualify-cdmini.txt" | cut -c1-200)"; }
# EM1 the real-data anchors at the DEVELOPMENT endpoint only (production CPU = generic CPU = GPU; generic = the sealed study details)
S && run anchors 0 gpup14-anchors -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/anchors.ts --out "$R/anchors/anchors.json"
# 52 EM2 the legacy one-ulp boundary census; 53 PB the pool one-ulp boundary census (CPU reference)
S && run boundary-census 0 gpup14-boundary -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/boundary-census.ts --seeds 0,1,2,3,4,5,6,7 --out "$R/boundary/census.json"
S && run pool-boundary-census 0 gpup14-pool-boundary -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/pool-boundary-census.ts --seeds 0,1,2,3 --sizes 3,4,5 --out "$R/boundary/pool-census.json"
# CB the cap census (planted scenarios CPU = GPU; the CPU census); MO the multi-security study's sealed OFF configurations
S && run cap-census 0 gpup14-cap-census -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/cap-census.ts --out "$R/boundary/cap-census.json"
# CDB the cooldown census (the planted cooldown scenarios CPU = GPU with their expiry twin; the CPU census and removal oracle)
S && run cooldown-census 0 gpup14-cooldown-census -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/cooldown-census.ts --out "$R/boundary/cooldown-census.json"
S && run msd1-off-identity 0 gpup14-msd1-off -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase14/msd1-off-identity.ts --out "$R/msd1/off-identity.json"
# 54 A5 compute-sanitizer on the final binary (risk mode, emergency policies and a five-book pool batch included)
S && run sanitizer 0 gpup14-sanitizer -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase14/sanitize.ts --door W-CRASH --per 1 --random 64 --emergency mixed --pool 32 --out-dir sanitizer-final --host-workers 4
# 55 E3 negative suite (final binaries); 56 E4 tamper suite (sandbox clone)
S && { N tools/gpu-phase14/negative.ts --out $R/policy/negative-final.json --host-workers 3 > "$LOG/negative.txt" 2>&1 || fail negative; say "negative $(tail -1 "$LOG/negative.txt")"; }
S && { N tools/gpu-phase14/tamper.ts --out $R/policy/tamper-final.json > "$LOG/tamper.txt" 2>&1 || fail tamper; say "tamper $(tail -1 "$LOG/tamper.txt" | cut -c1-200)"; }
# 57 A6 the bounded reliability run, Mode A: two concurrent processes × 32 minutes — p0 legacy, p1 the five-book pool
if S; then
  tools/gpu-phase14/launch-slice.sh gpup14-sustained-p0 "$LOG/sustained-p0.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=20000 tools/gpu-phase14/sustained.ts --minutes 32 --out-dir $R/sustained/p0 --host-workers 8 --proc 0 --ref-workers 2 &
  a=$!
  tools/gpu-phase14/launch-slice.sh gpup14-sustained-p1 "$LOG/sustained-p1.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=20000 tools/gpu-phase14/pool-sustained.ts --minutes 32 --out-dir $R/sustained/p1 --host-workers 8 --ref-workers 3 &
  b=$!
  rc=0; wait "$a" || rc=1; wait "$b" || rc=1
  [ $rc -eq 0 ] || fail sustained
  say "sustained ok"
fi
# 58 P2 the legacy path (the before-change tool and seeds); 59 the pool path by size with the CPU reference
S && run bench-legacy 0 gpup14-bench-legacy -- $(BENCH tools/gpu-phase14/bench-legacy.ts --door D24 --n 8192 --reps 3 --out "$R/throughput/legacy.json")
S && run bench-pool 0 gpup14-bench-pool -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --cpu --out "$R/throughput/pool.json")
# P2 the pool path by size with a cap on EVERY book (cap mode all; report-only)
S && run bench-pool-cap 0 gpup14-bench-pool-cap -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --cap all --out "$R/throughput/pool-cap.json")
# P2 the pool path by size with a cap AND a post-cap cooldown on every book (report-only)
S && run bench-pool-cooldown 0 gpup14-bench-pool-cd -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --cap all --cooldown all --out "$R/throughput/pool-cooldown.json")
# 60 P2 sensitivity (five books, D24, mixed): batch sizes, host-worker counts, two concurrent processes (report-only)
if S; then
  run bench-batch-2048 0 gpup14-bench-b2048 -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 5 --modes mixed --n 2048 --reps 3 --out "$R/throughput/pool-batch-2048.json")
  run bench-batch-32768 0 gpup14-bench-b32768 -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 5 --modes mixed --n 32768 --reps 3 --out "$R/throughput/pool-batch-32768.json")
  for w in 1 4 12; do
    run "bench-hw-$w" 0 "gpup14-bench-hw$w" -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 5 --modes mixed --n 8192 --reps 3 --host-workers $w --out "$R/throughput/pool-hw-$w.json")
  done
  tools/gpu-phase14/launch-slice.sh gpup14-bench-conc-a "$LOG/bench-conc-a.txt" --wait -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 5 --modes mixed --n 8192 --reps 3 --out "$R/throughput/pool-conc-a.json") &
  a=$!
  tools/gpu-phase14/launch-slice.sh gpup14-bench-conc-b "$LOG/bench-conc-b.txt" --wait -- $(BENCH tools/gpu-phase14/bench-pool.ts --door D24 --sizes 5 --modes mixed --n 8192 --reps 3 --out "$R/throughput/pool-conc-b.json") &
  b=$!
  rc=0; wait "$a" || rc=1; wait "$b" || rc=1
  [ $rc -eq 0 ] || fail bench-concurrent
  say "bench sensitivity ok"
fi
# 61 E7–E10 the repository suite, Strategy Lab (suites, portfolio parity), integrity
S && run tests 0 gpup14-tests -- /bin/bash research/gpu-phase14/chains/tests.sh
say "chain final complete"
