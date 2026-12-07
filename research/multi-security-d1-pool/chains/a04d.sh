#!/bin/bash
# MSD1-A04D's official stages in the frozen order (assignment04d/PROTOCOL.md §8). A04's chain (chains/a04.sh) with A04D's
# stages. Fail-fast: every step's status is tested. Each official step is its own transient unit in msd1.slice
# (tools/multi-security-d1-pool/launch.sh --wait). Between job batches: the storage monitor (docs/research/STORAGE_POLICY.md:
# exit 1 WARN → compress first; exit 2 STOP → stop) and compress-at-close of the batch's completed archives
# (tools/multi-security-d1-pool/a04d/jobzstd_a04d.py); sealed records are committed (only A04D's result/storage/diagnostic
# paths) before any stage that guards on them. One job at a time (every unit waits).
# IDEMPOTENT: a job whose sealed record exists is skipped by the runner; a job that exists without a record is resumed
# (--resume: the official gate runs again and the Lab reads its archive back).
# Usage (as its own unit or in a terminal):
#   /bin/bash research/multi-security-d1-pool/chains/a04d.sh p0 | s1 | folds | sel | chain | diag
R=/home/chad/projects/margin-trading
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
F="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384"
A04D=research/multi-security-d1-pool/assignment04d
OFF="$N $F src/gpu-backend/officialRunner.ts $A04D src/multi-security-d1-pool-a04d/main.ts"
DIAG="$N $F tools/multi-security-d1-pool/a04d/diagnostic.ts"
L=$R/tools/multi-security-d1-pool/launch.sh
RS=$R/$A04D/results
LOG=$R/$A04D/cache/logs
LOCK=$R/$A04D/cache/chain-commit.lock
P="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization"
PD="/usr/bin/env GPU_POLICY_PURPOSE=diagnostic"
cd $R || exit 1
mkdir -p "$LOG"

step() { echo "=== $(date -u +%FT%TZ) begin $1: ${*:2}"; "${@:2}"; local s=$?; echo "=== $(date -u +%FT%TZ) end [$s] $1"; return $s; }
must() { step "$@" || { echo "FAILED: $1"; exit 1; }; }
# one official step as its own unit (waits)
unit() { local n=$1; shift; must "$n" $L "msd1a04d-$n" "$LOG/$n.log" --wait -- $P $OFF "$@"; }
commit() {
  (
    flock 9 || exit 1
    local paths=("$A04D/results" "$A04D/storage" "$A04D/diagnostics")
    mkdir -p "${paths[@]}"
    git add -- "${paths[@]}" || exit 1
    local use=() q
    for q in "${paths[@]}"; do [ -n "$(git ls-files -- "$q" | head -1)" ] && use+=("$q"); done
    [ ${#use[@]} -gt 0 ] || { echo "=== nothing to commit for: $1"; exit 0; }
    if git diff --cached --quiet -- "${use[@]}"; then echo "=== nothing to commit for: $1"; exit 0; fi
    git commit -q -m "msd1 A04D: $1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01DuunkKngeHMpW8dKx5uAYu" -- "${use[@]}" || exit 1
    echo "=== $(date -u +%FT%TZ) committed $(git rev-parse --short HEAD): $1"
  ) 9>"$LOCK" || { echo "FAILED: git commit ($1)"; exit 1; }
}
monitor() {
  python3 -I tools/storage/storage_preflight.py monitor $A04D/cache
  local s=$?
  [ $s -eq 2 ] && { echo "STORAGE STOP (at or below the 100 GiB reserve): no further batch"; exit 2; }
  return $s
}
compress() {
  must "zstd $1" python3 -I tools/multi-security-d1-pool/a04d/jobzstd_a04d.py compress --repo $R --prefix "$1" \
    --actions $A04D/storage/JOB_ACTIONS.jsonl --scratch $R/.cache/msd1-a04d-restore
}
jobdir() { echo "$RS/jobs/$1"; }
exists() { [ -f "$(jobdir "$1")/job.json" ]; }
sealedrec() { [ -f "$RS/$1/$2.json" ] && [ ! -w "$RS/$1/$2.json" ]; }
receipts() { local f="$(jobdir "$1")/receipts.jsonl"; [ -f "$f" ] && wc -l <"$f" || echo 0; }
wait_receipts() { # $1 job, $2 minimum receipts, $3 timeout seconds
  local t=0
  while [ "$(receipts "$1")" -lt "$2" ]; do sleep 1; t=$((t + 1)); [ $t -gt "$3" ] && return 1; done
  return 0
}

p0() {
  monitor || true
  unit p0 run P0; compress a04d-S1-; compress a04d-F; commit "A04D P0: the pilot pools' S1 and fold jobs (official GPU)"
  local J
  # graceful stop after the frozen fresh count (the runner exits non-zero by design), then resume
  J=a04d-P0DET-GDX.VGT-D24-stop
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then step p0-det-stop $L msd1a04d-p0-det-stop "$LOG/p0-det-stop.log" --wait -- $P $OFF run P0-DET --only GDX+VGT --det stop && { echo "FAILED: the graceful stop did not stop"; exit 1; }; fi
    grep -q '"stopped' "$(jobdir $J)/events.jsonl" || { echo "FAILED: $J has no stopped event"; exit 1; }
    unit p0-det-stop-resume run P0-DET --only GDX+VGT --det stop --resume
  fi
  # abrupt SIGKILL of the job unit after ≥ 2 batch receipts, then resume
  J=a04d-P0DET-GDX.VGT-D24-unitkill
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then
      must p0-det-unitkill-launch $L msd1a04d-p0-det-unitkill "$LOG/p0-det-unitkill.log" -- $P $OFF run P0-DET --only GDX+VGT --det unitkill
      wait_receipts $J 2 900 || { echo "FAILED: $J never reached 2 receipts"; exit 1; }
      systemctl --user kill --signal=SIGKILL msd1a04d-p0-det-unitkill.service; sleep 3
      echo "=== $(date -u +%FT%TZ) killed unit msd1a04d-p0-det-unitkill at $(receipts $J) receipts"
      sealedrec P0-DET $J && { echo "FAILED: the job completed before the kill (no interruption tested)"; exit 1; }
    fi
    unit p0-det-unitkill-resume run P0-DET --only GDX+VGT --det unitkill --resume
  fi
  # SIGKILL of the job's GPU server after ≥ 2 receipts: the job must fail closed (no CPU scoring), then resume
  J=a04d-P0DET-GDX.VGT-D24-serverkill
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then
      must p0-det-serverkill-launch $L msd1a04d-p0-det-serverkill "$LOG/p0-det-serverkill.log" -- $P $OFF run P0-DET --only GDX+VGT --det serverkill
      wait_receipts $J 2 900 || { echo "FAILED: $J never reached 2 receipts"; exit 1; }
      local gp; gp=$(ps -eo pid,uunit,args | awk '$2=="msd1a04d-p0-det-serverkill.service" && /[g]b14/ {print $1}' | head -1)
      [ -n "$gp" ] || { echo "FAILED: no gb14 server in the unit"; exit 1; }
      kill -9 "$gp"; echo "=== $(date -u +%FT%TZ) killed gb14 pid $gp at $(receipts $J) receipts"
      local t=0; while systemctl --user is-active -q msd1a04d-p0-det-serverkill.service; do sleep 1; t=$((t + 1)); [ $t -gt 600 ] && { echo "FAILED: the job did not stop after its server died"; exit 1; }; done
      sealedrec P0-DET $J && { echo "FAILED: the job completed despite the killed server"; exit 1; }
    fi
    unit p0-det-serverkill-resume run P0-DET --only GDX+VGT --det serverkill --resume
  fi
  compress a04d-P0DET-
  commit "A04D P0-DET: determinism and recoverability jobs (official GPU)"
  unit p0-check pilot-check
  commit "A04D pilot check (sealed)"
}

s1() {
  for k in 2 3 4 5; do
    monitor || { compress a04d-; monitor || true; }
    unit s1-size$k run S1 --size $k; compress a04d-S1-; commit "A04D S1: the $k-book pools (official GPU)"
  done
}

folds() {
  for s in F19 F21 F23 F24; do
    for k in 2 3 4 5; do
      monitor || { compress a04d-; monitor || true; }
      unit $(echo $s | tr F f)-size$k run $s --size $k; compress a04d-$s-; commit "A04D $s: fold jobs of the $k-book pools (official GPU)"
    done
  done
}

sel() {
  unit s1-sel-select select; commit "A04D S1-SEL selection (sealed; a selection effect, labelled)"
  monitor || { compress a04d-; monitor || true; }
  unit s1-sel run S1-SEL; compress a04d-S1SEL-; commit "A04D S1-SEL: instruments of the selected extremes (official GPU)"
}

chainc() { unit chain chain; commit "A04D chronology (sealed)"; }

# the NON-OFFICIAL CPU diagnostic (purpose diagnostic; report-only; every replay reconciled to its official detail hash)
diag() {
  must diag-traces $L msd1a04d-diag-traces "$LOG/diag-traces.log" --wait -- $PD $DIAG --part traces
  must diag-chains $L msd1a04d-diag-chains "$LOG/diag-chains.log" --wait -- $PD $DIAG --part chains
  commit "A04D non-official CPU diagnostic (reconciled to the official records)"
}

case "${1:-}" in
  p0) p0 ;;
  s1) s1 ;;
  folds) folds ;;
  sel) sel ;;
  chain) chainc ;;
  diag) diag ;;
  *) echo "usage: a04d.sh p0 | s1 | folds | sel | chain | diag"; exit 2 ;;
esac
echo "=== $(date -u +%FT%TZ) A04D CHAIN STEP COMPLETE: $*"
