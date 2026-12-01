#!/bin/bash
# gpu-phase10 (PROTOCOL.md §5–§6): the FULL acceptance campaign for the D1 downside-protection campaign's evaluator change
# (RC 3 with T1V, the per-book D1-only risk outputs; development doors only), adapted from Phase 9's campaign for the research-date-boundaries integration
# (docs/gpu/PARITY_CHECKLIST.md §2; a copy of research/gpu-phase7/chains/final.sh with this study's namespace, the D1
# dataset-identity step and checkout-relative paths), ONCE, on the committed final tree and the final binary
# research/gpu-phase10/build/gb10. NON-OFFICIAL (purposes parity-test / benchmark): nothing here is official optimization
# evidence; the only optimization is the fixed-seed engineering mini schedule on the development door D19 (step A4);
# NOTHING OF THE RISK-ENVELOPE PILOT RUNS; no door after 2024-12-31 is read (no FULL, no 2025 window: Phase 10).
# Every Node process runs as `node --no-maglev …` inside gpup10.slice (MemoryHigh 44G, MemoryMax 48G, swap 0). Strictly
# sequential except the declared concurrency pair and the two-process reliability run; fail-fast; START=<n> resumes from
# step n (each step's jobs refuse to be recreated: JOB_EXISTS). Never edit this file while it runs.
#   tools/gpu-phase10/launch-slice.sh p10chain-final <abs log> -- /usr/bin/env START=1 /bin/bash research/gpu-phase10/chains/final.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning"
R=research/gpu-phase10/results
LOG=$ROOT/$R/logs/final
START=${START:-1}
HW=8
mkdir -p "$LOG" "$R/compare" "$R/parity" "$R/policy" "$R/risk-parity" "$R/qualify" "$R/sustained"
say() { echo "$(date -u +%FT%TZ) $*"; }
fail() { say "FAILED: $*"; exit 1; }
k=0
S() { k=$((k+1)); if [ $k -lt "$START" ]; then say "skip $k"; return 1; fi; say "step $k"; return 0; }
run() { # run <name> <expected rc> <unit> -- <command...>   (a contained sub-unit; waits)
  local name=$1 want=$2 unit=$3; shift 4
  say "start [$name] unit $unit"
  tools/gpu-phase10/launch-slice.sh "$unit" "$LOG/$name.txt" --wait -- "$@"
  local rc=$?
  say "end [$name] rc=$rc (want $want)"
  [ "$rc" = "$want" ] || fail "$name rc=$rc"
}
N() { "$NODE" $TS --max-old-space-size=14000 "$@"; }
JOB() { echo /usr/bin/env GPU_POLICY_PURPOSE=${P:-parity-test} "$NODE" $TS --max-old-space-size=12000 tools/gpu-phase10/job.ts "$@"; }
CMP() { local name=$1; shift; N tools/gpu-phase10/compare.ts "$@" --out "$R/compare/$name.json" > "$LOG/compare-$name.txt" 2>&1 || fail "compare $name"; say "compare [$name] $(tail -1 "$LOG/compare-$name.txt")"; }
RP() { local name=$1; shift; run "risk-parity-$name" 0 "gpup10-rp-$name" -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase10/risk-parity.ts --label "$name" --host-workers $HW --workers 12 "$@" --out "$R/risk-parity/$name.json"; }
units_active() { systemctl --user is-active "$@" 2>/dev/null | grep -c '^active$'; }

[ -z "$(git status --porcelain -- src tools config)" ] || fail "the source is not committed"

# B1 the final binary (reproducible; kernels identical to the accepted gb7)
S && { tools/gpu-phase10/build-final.sh > "$LOG/build-final.txt" 2>&1 || fail build-final; say "build-final $(tail -1 "$LOG/build-final.txt")"; }
# A1 the parity campaign (54 runs through the host path; ≥ 100,000 seeded genomes; zero tolerance) and its summary
S && { /usr/bin/env HW=$HW PARITY_OUT=$R/parity/final PARITY_LOG=$LOG/parity /bin/bash research/gpu-phase10/chains/parity.sh > "$LOG/parity-chain.txt" 2>&1 || fail parity-campaign; say "parity campaign complete"; }
S && { N tools/gpu-phase10/parity-summary.ts $R/parity/final > "$LOG/parity-summary.txt" 2>&1 || fail parity-summary; say "parity-summary $(tail -1 "$LOG/parity-summary.txt" | cut -c1-200)"; }
# D1 the GPU input: every real-data door's dataset = GPU Phase 7's accepted export (from the parity records)
S && { N tools/gpu-phase10/dataset-identity.ts > "$LOG/dataset-identity.txt" 2>&1 || fail dataset-identity; say "dataset-identity $(tail -1 "$LOG/dataset-identity.txt")"; }
# A2 Assignment 3's 48 sealed finalists on D24 (CPU = GPU = sealed C24 figures)
S && run finalists 0 gpup10-finalists -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=14000 tools/gpu-phase10/parity-finalists.ts --host-workers $HW --out "$R/parity/finalists.json"
# R1–R3 the risk-delivery parity through the EvalLab: threshold edges from Assignment 3's restored C21/C24 archives on
# their own doors, the sealed finalists on D24 under four option sets, fresh random genomes on D19
S && RP edge-D21 --door D21 --edge research/gpu-phase10/results/risk-parity/edge-subjects-D21.json --options base,cost10
S && RP edge-D24 --door D24 --edge research/gpu-phase10/results/risk-parity/edge-subjects-D24.json --options base,cost10
S && RP finalists-D24 --door D24 --finalists --options base,cost10,cost0,rate14
S && RP random-D19 --door D19 --random 1000 --options base,cost0
# A3 sealed optimizer replays: Assignment 3 C19 broad1 plain, then with the risk envelope requested (the control-arm
# invariance; its timing is the pilot's throughput measurement), Assignment 2 C19 base
S && run a3-plain 0 gpup10-a3-plain -- $(P=benchmark JOB --job a3:C19:broad1 --job-name a3-plain --host-workers $HW --batch 8192)
S && run a3-risk 0 gpup10-a3-risk -- $(P=benchmark JOB --job a3:C19:broad1 --job-name a3-risk --risk --host-workers $HW --batch 8192)
S && run a2-plain 0 gpup10-a2-plain -- $(P=benchmark JOB --job a2:C19:base --job-name a2-plain --host-workers $HW --batch 8192)
if S; then
  CMP a3-plain-vs-sealed sealed a3-plain a3 C19 broad1
  CMP a3-risk-vs-sealed sealed a3-risk a3 C19 broad1 --strip-envelope
  CMP a2-plain-vs-sealed sealed a2-plain a2 C19 base
fi
# A4 the fixed-seed mini-optimization: CPU and GPU, worker counts, a graceful stop and a SIGKILL with resume; with the
# envelope requested on both backends; two jobs at once
S && run mini-gpu-w8 0 gpup10-mini-w8 -- $(JOB --job mini --job-name mini-gpu-w8 --host-workers 8 --batch 8192)
S && run mini-cpu 0 gpup10-mini-cpu -- $(JOB --job mini --job-name mini-cpu --backend cpu --workers 12)
S && run mini-gpu-w1 0 gpup10-mini-w1 -- $(JOB --job mini --job-name mini-gpu-w1 --host-workers 1 --batch 8192)
S && run mini-gpu-w0 0 gpup10-mini-w0 -- $(JOB --job mini --job-name mini-gpu-w0 --batch 8192)
if S; then
  run mini-stop 75 gpup10-mini-stop -- $(JOB --job mini --job-name mini-stop --host-workers 8 --batch 8192 --stop-after 8000)
  run mini-stop-resume 0 gpup10-mini-stop-r -- $(JOB --job mini --job-name mini-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase10/launch-slice.sh gpup10-mini-kill "$LOG/mini-kill.txt" -- $(JOB --job mini --job-name mini-kill --host-workers 8 --batch 8192) || fail "kill launch"
  K=$R/jobs/mini-kill/receipts.jsonl
  for i in $(seq 1 240); do [ -f "$K" ] && [ "$(wc -l < "$K")" -ge 4 ] && break; sleep 0.5; done
  [ "$(wc -l < "$K")" -ge 4 ] || fail "kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup10-mini-kill; sleep 3
  say "mini-kill: SIGKILLed after $(wc -l < "$K") batches"
  run mini-kill-resume 0 gpup10-mini-kill-r -- $(JOB --job mini --job-name mini-kill --resume --host-workers 8 --batch 8192)
fi
S && run mini-risk-gpu 0 gpup10-mini-risk-gpu -- $(JOB --job mini --job-name mini-risk-gpu --risk --host-workers 8 --batch 8192)
S && run mini-risk-cpu 0 gpup10-mini-risk-cpu -- $(JOB --job mini --job-name mini-risk-cpu --risk --backend cpu --workers 12)
if S; then
  tools/gpu-phase10/launch-slice.sh gpup10-conc-plain "$LOG/mini-conc-plain.txt" -- $(JOB --job mini --job-name mini-conc-plain --host-workers 8 --batch 8192) || fail "conc plain"
  tools/gpu-phase10/launch-slice.sh gpup10-conc-risk "$LOG/mini-conc-risk.txt" -- $(JOB --job mini --job-name mini-conc-risk --risk --host-workers 8 --batch 8192) || fail "conc risk"
  sleep 5
  while [ "$(units_active gpup10-conc-plain gpup10-conc-risk)" -gt 0 ]; do sleep 5; done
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
# A4c the CAMPAIGN mini-optimization (the D1 downside-protection campaign genome: one stratum per track T0–T7, the D1
# objective; every item requests the envelope and the per-book risk outputs): CPU = GPU, the serial path, a graceful stop
# (exit 75), a unit SIGKILL, a GPU-server SIGKILL and a host-worker exit, each resumed and compared with the reference
S && run cmini-gpu-w8 0 gpup10-cmini-w8 -- $(JOB --job cmini --job-name cmini-gpu-w8 --host-workers 8 --batch 8192)
S && run cmini-cpu 0 gpup10-cmini-cpu -- $(JOB --job cmini --job-name cmini-cpu --backend cpu --workers 12)
S && run cmini-gpu-w0 0 gpup10-cmini-w0 -- $(JOB --job cmini --job-name cmini-gpu-w0 --batch 8192)
if S; then
  run cmini-stop 75 gpup10-cmini-stop -- $(JOB --job cmini --job-name cmini-stop --host-workers 8 --batch 8192 --stop-after 6000)
  run cmini-stop-resume 0 gpup10-cmini-stop-r -- $(JOB --job cmini --job-name cmini-stop --resume --host-workers 8 --batch 8192)
fi
if S; then
  tools/gpu-phase10/launch-slice.sh gpup10-cmini-kill "$LOG/cmini-kill.txt" -- $(JOB --job cmini --job-name cmini-kill --host-workers 8 --batch 8192) || fail "cmini kill launch"
  K=$R/jobs/cmini-kill/receipts.jsonl
  for i in $(seq 1 240); do [ -f "$K" ] && [ "$(wc -l < "$K")" -ge 4 ] && break; sleep 0.5; done
  [ "$(wc -l < "$K")" -ge 4 ] || fail "cmini kill: no progress"
  systemctl --user kill --signal=SIGKILL gpup10-cmini-kill; sleep 3
  say "cmini-kill: SIGKILLed after $(wc -l < "$K") batches"
  run cmini-kill-resume 0 gpup10-cmini-kill-r -- $(JOB --job cmini --job-name cmini-kill --resume --host-workers 8 --batch 8192)
fi
if S; then
  run cmini-srvkill 1 gpup10-cmini-srvkill -- $(JOB --job cmini --job-name cmini-srvkill --host-workers 8 --batch 8192 --server-kill-after 3)
  run cmini-srvkill-resume 0 gpup10-cmini-srvkill-r -- $(JOB --job cmini --job-name cmini-srvkill --resume --host-workers 8 --batch 8192)
fi
if S; then
  run cmini-wkexit 1 gpup10-cmini-wkexit -- $(JOB --job cmini --job-name cmini-wkexit --host-workers 8 --batch 8192 --worker-exit-after 3)
  run cmini-wkexit-resume 0 gpup10-cmini-wkexit-r -- $(JOB --job cmini --job-name cmini-wkexit --resume --host-workers 8 --batch 8192)
fi
if S; then
  CMP cmini-gpu-vs-cpu arms cmini-gpu-w8 cmini-cpu
  CMP cmini-w0-vs-w8 arms cmini-gpu-w8 cmini-gpu-w0
  CMP cmini-stopped-resumed-vs-ref arms cmini-gpu-w8 cmini-stop
  CMP cmini-killed-resumed-vs-ref arms cmini-gpu-w8 cmini-kill
  CMP cmini-server-killed-resumed-vs-ref arms cmini-gpu-w8 cmini-srvkill
  CMP cmini-worker-killed-resumed-vs-ref arms cmini-gpu-w8 cmini-wkexit
fi
# Q2 the campaign's decision inputs on the campaign mini archives (P0 plausibility and violation, the D1 loss, the order)
S && { N tools/gpu-phase10/qualify-archives.ts cmini-cpu cmini-gpu-w8 --out $R/qualify/cmini.json > "$LOG/qualify-cmini.txt" 2>&1 || fail qualify-cmini; say "qualify-cmini $(tail -1 "$LOG/qualify-cmini.txt" | cut -c1-200)"; }
# Q1 qualification and ranking parity on the risk mini archives (both policies, every evaluation)
S && { N tools/gpu-phase10/qualify-archives.ts mini-risk-cpu mini-risk-gpu --out $R/qualify/mini-risk.json > "$LOG/qualify.txt" 2>&1 || fail qualify; say "qualify $(tail -1 "$LOG/qualify.txt" | cut -c1-200)"; }
# A5 compute-sanitizer on the final binary (risk mode included)
S && run sanitizer 0 gpup10-sanitizer -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase10/sanitize.ts --door W-CRASH --per 1 --random 64 --out-dir sanitizer-final --host-workers 4
# E3 negative suite (final binaries); E4 tamper suite (sandbox clone)
S && { N tools/gpu-phase10/negative.ts --out $R/policy/negative-final.json --host-workers 3 > "$LOG/negative.txt" 2>&1 || fail negative; say "negative $(tail -1 "$LOG/negative.txt")"; }
S && { N tools/gpu-phase10/tamper.ts --out $R/policy/tamper-final.json > "$LOG/tamper.txt" 2>&1 || fail tamper; say "tamper $(tail -1 "$LOG/tamper.txt" | cut -c1-200)"; }
# A6 the bounded reliability run, Mode A: two concurrent processes × 32 minutes (joint, detail + risk, all options, …)
if S; then
  pids=()
  for i in 0 1; do
    tools/gpu-phase10/launch-slice.sh "gpup10-sustained-p$i" "$LOG/sustained-p$i.txt" --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test "$NODE" $TS --max-old-space-size=20000 tools/gpu-phase10/sustained.ts --minutes 32 --out-dir $R/sustained/p$i --host-workers 8 --proc "$i" --ref-workers 2 &
    pids+=($!)
  done
  rc=0; for p in "${pids[@]}"; do wait "$p" || rc=1; done
  [ $rc -eq 0 ] || fail sustained
  say "sustained ok"
fi
# E7–E10 the repository suite, Strategy Lab (suites, portfolio parity), integrity
S && { /bin/bash research/gpu-phase10/chains/tests.sh > "$LOG/tests.txt" 2>&1 || fail tests; say "tests $(tail -1 "$LOG/tests.txt")"; }
say "chain final complete"
