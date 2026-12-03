#!/bin/bash
# gpu-phase11 (PROTOCOL.md §5–§6): the FULL acceptance campaign for the per-D1-book emergency principal-loss protection
# (docs/gpu/PARITY_CHECKLIST.md §2: the CPU closure, the CUDA sources and the host path changed; adapted from
# research/gpu-phase9/chains/final.sh), ONCE, on the committed final tree and the final binary research/gpu-phase11/build/
# gb11. NON-OFFICIAL (purposes parity-test / benchmark): nothing here is official optimization evidence; the only
# optimizations are the fixed-seed engineering mini schedules on the development door D19 (gates A4, A4-EM); the real-data
# anchors read the pinned N/emergency endpoints through 2026-12-01 under the engineering purpose parity-test (EM1).
# Every Node process runs as `node --no-maglev …` inside gpup11.slice (MemoryHigh 44G, MemoryMax 48G, swap 0) and inside
# the read-only data sandbox (tools/gpu-phase11/launch-slice.sh). Strictly sequential except the declared concurrency
# pair and the two-process reliability run; fail-fast; START=<n> resumes from step n (each step's jobs refuse to be
# recreated: JOB_EXISTS). Never edit this file while it runs.
#   tools/gpu-phase11/launch-slice.sh p11chain-final <abs log> -- /usr/bin/env START=1 /bin/bash research/gpu-phase11/chains/final.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning"
R=research/gpu-phase11/results
LOG=$ROOT/$R/logs/final
START=${START:-1}
HW=8
mkdir -p "$LOG" "$R/compare" "$R/parity" "$R/policy" "$R/risk-parity" "$R/qualify" "$R/sustained" "$R/anchors" "$R/boundary" "$R/throughput"
say() { echo "$(date -u +%FT%TZ) $*"; }
fail() { say "FAILED: $*"; exit 1; }
k=0
S() { k=$((k+1)); if [ $k -lt "$START" ]; then say "skip $k"; return 1; fi; say "step $k"; return 0; }
run() { # run <name> <expected rc> <unit> -- <command...>   (a contained sub-unit in the data sandbox; waits)
  local name=$1 want=$2 unit=$3; shift 4
  say "start [$name] unit $unit"
  tools/gpu-phase11/launch-slice.sh "$unit" "$LOG/$name.txt" --wait -- "$@"
  local rc=$?
  say "end [$name] rc=$rc (want $want)"
  [ "$rc" = "$want" ] || fail "$name rc=$rc"
}
N() { "$NODE" $TS --max-old-space-size=14000 "$@"; }
JOB() { echo /usr/bin/env GPU_POLICY_PURPOSE=${P:-parity-test} "$NODE" $TS --max-old-space-size=12000 tools/gpu-phase11/job.ts "$@"; }
CMP() { local name=$1; shift; N tools/gpu-phase11/compare.ts "$@" --out "$R/compare/$name.json" > "$LOG/compare-$name.txt" 2>&1 || fail "compare $name"; say "compare [$name] $(tail -1 "$LOG/compare-$name.txt")"; }
RP() { local name=$1; shift; run "risk-parity-$name" 0 "gpup11-rp-$name" -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase11/risk-parity.ts --label "$name" --host-workers $HW --workers 12 "$@" --out "$R/risk-parity/$name.json"; }
units_active() { systemctl --user is-active "$@" 2>/dev/null | grep -c '^active$'; }

[ -z "$(git status --porcelain -- src tools config)" ] || fail "the source is not committed"

# B1 the final binary (reproducible; the CUDA sources changed: the kernels differ from gb9 by design)
S && { tools/gpu-phase11/build-final.sh > "$LOG/build-final.txt" 2>&1 || fail build-final; say "build-final $(tail -1 "$LOG/build-final.txt")"; }
# A1 the parity campaign (Phase 9's 54 runs without policies + the emergency runs; zero tolerance) and its summary
S && { /usr/bin/env HW=$HW PARITY_OUT=$R/parity/final PARITY_LOG=$LOG/parity /bin/bash research/gpu-phase11/chains/parity.sh > "$LOG/parity-chain.txt" 2>&1 || fail parity-campaign; say "parity campaign complete"; }
S && { N tools/gpu-phase11/parity-summary.ts $R/parity/final > "$LOG/parity-summary.txt" 2>&1 || fail parity-summary; say "parity-summary $(tail -1 "$LOG/parity-summary.txt" | cut -c1-200)"; }
# D1 the GPU input: every real-data run's dataset = GPU Phase 9's accepted export (= Phase 7's)
S && { N tools/gpu-phase11/dataset-identity.ts > "$LOG/dataset-identity.txt" 2>&1 || fail dataset-identity; say "dataset-identity $(tail -1 "$LOG/dataset-identity.txt")"; }
# A2 Assignment 3's 48 sealed finalists on D24 (CPU = GPU = sealed C24 figures)
S && run finalists 0 gpup11-finalists -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase11/parity-finalists.ts --host-workers $HW --out "$R/parity/finalists.json"
# R1–R3 the risk-delivery parity through the EvalLab (Phase 9's four runs); R4 with emergency policies
S && RP edge-D21 --door D21 --edge research/gpu-phase11/results/risk-parity/edge-subjects-D21.json --options base,cost10
S && RP edge-D24 --door D24 --edge research/gpu-phase11/results/risk-parity/edge-subjects-D24.json --options base,cost10
S && RP finalists-D24 --door D24 --finalists --options base,cost10,cost0,rate14
S && RP random-D19 --door D19 --random 1000 --options base,cost0
S && RP em-random-D19 --door D19 --random 800 --options base,slip25,nextopen --emergency mixed
S && RP em-finalists-D24 --door D24 --finalists --options base,cost10,rate14 --emergency both
# A3 sealed optimizer replays (the OFF path reproduces sealed official jobs; the a3-plain wall time is the throughput
# comparison with Phase 9's identical replay on gb9)
S && run a3-plain 0 gpup11-a3-plain -- $(P=benchmark JOB --job a3:C19:broad1 --job-name a3-plain --host-workers $HW --batch 8192)
S && run a3-risk 0 gpup11-a3-risk -- $(P=benchmark JOB --job a3:C19:broad1 --job-name a3-risk --risk --host-workers $HW --batch 8192)
S && run a2-plain 0 gpup11-a2-plain -- $(P=benchmark JOB --job a2:C19:base --job-name a2-plain --host-workers $HW --batch 8192)
if S; then
  CMP a3-plain-vs-sealed sealed a3-plain a3 C19 broad1
  CMP a3-risk-vs-sealed sealed a3-risk a3 C19 broad1 --strip-envelope
  CMP a2-plain-vs-sealed sealed a2-plain a2 C19 base
fi
# A4 the fixed-seed mini-optimization without policies (Phase 9's schedule)
S && run mini-gpu-w8 0 gpup11-mini-w8 -- $(JOB --job mini --job-name mini-gpu-w8 --host-workers 8 --batch 8192)
S && run mini-cpu 0 gpup11-mini-cpu -- $(JOB --job mini --job-name mini-cpu --backend cpu --workers 12)
S && run mini-gpu-w1 0 gpup11-mini-w1 -- $(JOB --job mini --job-name mini-gpu-w1 --host-workers 1 --batch 8192)
S && run mini-gpu-w0 0 gpup11-mini-w0 -- $(JOB --job mini --job-name mini-gpu-w0 --batch 8192)
if S; then
  run mini-stop 75 gpup11-mini-stop -- $(JOB --job mini --job-name mini-stop --host-workers 8 --batch 8192 --stop-after 8000)
  run mini-stop-resume 0 gpup11-mini-stop-r -- $(JOB --job mini --job-name mini-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase11/launch-slice.sh gpup11-mini-kill "$LOG/mini-kill.txt" -- $(JOB --job mini --job-name mini-kill --host-workers 8 --batch 8192) || fail "kill launch"
  K=$R/jobs/mini-kill/receipts.jsonl
  for i in $(seq 1 240); do [ -f "$K" ] && [ "$(wc -l < "$K")" -ge 4 ] && break; sleep 0.5; done
  [ "$(wc -l < "$K")" -ge 4 ] || fail "kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup11-mini-kill; sleep 3
  say "mini-kill: SIGKILLed after $(wc -l < "$K") batches"
  run mini-kill-resume 0 gpup11-mini-kill-r -- $(JOB --job mini --job-name mini-kill --resume --host-workers 8 --batch 8192)
fi
S && run mini-risk-gpu 0 gpup11-mini-risk-gpu -- $(JOB --job mini --job-name mini-risk-gpu --risk --host-workers 8 --batch 8192)
S && run mini-risk-cpu 0 gpup11-mini-risk-cpu -- $(JOB --job mini --job-name mini-risk-cpu --risk --backend cpu --workers 12)
if S; then
  tools/gpu-phase11/launch-slice.sh gpup11-conc-plain "$LOG/mini-conc-plain.txt" -- $(JOB --job mini --job-name mini-conc-plain --host-workers 8 --batch 8192) || fail "conc plain"
  tools/gpu-phase11/launch-slice.sh gpup11-conc-risk "$LOG/mini-conc-risk.txt" -- $(JOB --job mini --job-name mini-conc-risk --risk --host-workers 8 --batch 8192) || fail "conc risk"
  sleep 5
  while [ "$(units_active gpup11-conc-plain gpup11-conc-risk)" -gt 0 ]; do sleep 5; done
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
# A4-EM the fixed-seed emergency mini-optimization (tools/gpu-phase11/emmini.ts): GPU (8 and 0 host workers), CPU, a
# graceful stop and a SIGKILL with resume, and the fixed adopted policy on GPU and CPU
EM="--job emmini --em-domain mixed --population 32 --generations 8"
S && run emmini-gpu-w8 0 gpup11-emmini-w8 -- $(JOB $EM --job-name emmini-gpu-w8 --host-workers 8 --batch 8192)
S && run emmini-cpu 0 gpup11-emmini-cpu -- $(JOB $EM --job-name emmini-cpu --backend cpu --workers 12)
S && run emmini-gpu-w0 0 gpup11-emmini-w0 -- $(JOB $EM --job-name emmini-gpu-w0 --batch 8192)
if S; then
  run emmini-stop 75 gpup11-emmini-stop -- $(JOB $EM --job-name emmini-stop --host-workers 8 --batch 8192 --stop-after 100)
  run emmini-stop-resume 0 gpup11-emmini-stop-r -- $(JOB $EM --job-name emmini-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase11/launch-slice.sh gpup11-emmini-kill "$LOG/emmini-kill.txt" -- $(JOB $EM --job-name emmini-kill --host-workers 8 --batch 8192) || fail "emmini kill launch"
  K=$R/jobs/emmini-kill/receipts.jsonl
  for i in $(seq 1 600); do [ -f "$K" ] && [ "$(grep -c nonce "$K")" -ge 3 ] && break; sleep 0.2; done
  [ "$(grep -c nonce "$K")" -ge 3 ] || fail "emmini kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup11-emmini-kill; sleep 3
  say "emmini-kill: SIGKILLed after $(grep -c nonce "$K") batches"
  run emmini-kill-resume 0 gpup11-emmini-kill-r -- $(JOB $EM --job-name emmini-kill --resume --host-workers 8 --batch 8192)
fi
EMF="--job emmini --em-domain fixed --population 16 --generations 4"
S && run emmini-fixed-gpu 0 gpup11-emmini-fixed-gpu -- $(JOB $EMF --job-name emmini-fixed-gpu --host-workers 8 --batch 8192)
S && run emmini-fixed-cpu 0 gpup11-emmini-fixed-cpu -- $(JOB $EMF --job-name emmini-fixed-cpu --backend cpu --workers 12)
if S; then
  CMP emmini-gpu-vs-cpu arms emmini-gpu-w8 emmini-cpu
  CMP emmini-w0-vs-w8 arms emmini-gpu-w8 emmini-gpu-w0
  CMP emmini-stopped-resumed-vs-ref arms emmini-gpu-w8 emmini-stop
  CMP emmini-killed-resumed-vs-ref arms emmini-gpu-w8 emmini-kill
  CMP emmini-fixed-gpu-vs-cpu arms emmini-fixed-gpu emmini-fixed-cpu
fi
# Q1 / Q2 qualification and ranking parity on the risk mini archives (both policies, every evaluation; CPU = GPU)
S && { N tools/gpu-phase11/qualify-archives.ts mini-risk-cpu mini-risk-gpu --out $R/qualify/mini-risk.json > "$LOG/qualify.txt" 2>&1 || fail qualify; say "qualify $(tail -1 "$LOG/qualify.txt" | cut -c1-200)"; }
S && { N tools/gpu-phase11/qualify-archives.ts emmini-cpu emmini-gpu-w8 --out $R/qualify/emmini.json > "$LOG/qualify-emmini.txt" 2>&1 || fail qualify-emmini; say "qualify-emmini $(tail -1 "$LOG/qualify-emmini.txt" | cut -c1-200)"; }
# EM1 the mandatory real-data anchors (production CPU = generic CPU = GPU; generic = the sealed study details)
S && run anchors 0 gpup11-anchors -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase11/anchors.ts --out "$R/anchors/anchors.json"
# EM2 the one-ulp boundary census on the CPU reference (the GPU equality on the same doors is part of A1)
S && run boundary-census 0 gpup11-boundary -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase11/boundary-census.ts --seeds 0,1,2,3,4,5,6,7 --out "$R/boundary/census.json"
# A5 compute-sanitizer on the final binary (risk mode and emergency policies included)
S && run sanitizer 0 gpup11-sanitizer -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase11/sanitize.ts --door W-CRASH --per 1 --random 64 --emergency mixed --out-dir sanitizer-final --host-workers 4
# E3 negative suite (final binaries); E4 tamper suite (sandbox clone)
S && { N tools/gpu-phase11/negative.ts --out $R/policy/negative-final.json --host-workers 3 > "$LOG/negative.txt" 2>&1 || fail negative; say "negative $(tail -1 "$LOG/negative.txt")"; }
S && { N tools/gpu-phase11/tamper.ts --out $R/policy/tamper-final.json > "$LOG/tamper.txt" 2>&1 || fail tamper; say "tamper $(tail -1 "$LOG/tamper.txt" | cut -c1-200)"; }
# A6 the bounded reliability run, Mode A: two concurrent processes × 32 minutes (emergency policies in the load)
if S; then
  pids=()
  for i in 0 1; do
    tools/gpu-phase11/launch-slice.sh "gpup11-sustained-p$i" "$LOG/sustained-p$i.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=20000 tools/gpu-phase11/sustained.ts --minutes 32 --out-dir $R/sustained/p$i --host-workers 8 --proc "$i" --ref-workers 2 &
    pids+=($!)
  done
  rc=0; for p in "${pids[@]}"; do wait "$p" || rc=1; done
  [ $rc -eq 0 ] || fail sustained
  say "sustained ok"
fi
# P2 throughput of the OFF and ON paths (report-only benchmark)
S && run throughput 0 gpup11-throughput -- /usr/bin/env GPU_POLICY_PURPOSE=benchmark "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase11/throughput.ts --door D24 --n 8192 --reps 3 --out "$R/throughput/throughput.json"
# E7–E10 the repository suite, Strategy Lab (suites, portfolio parity), integrity
S && run tests 0 gpup11-tests -- /bin/bash research/gpu-phase11/chains/tests.sh
say "chain final complete"
