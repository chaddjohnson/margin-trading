#!/bin/bash
# MSD1-A04's official stages in the frozen order (assignment04/PROTOCOL.md §8). A03's chain (chains/a03.sh) with A04's
# stages. Fail-fast: every step's status is tested. Each official step is its own transient unit in msd1.slice
# (tools/multi-security-d1-pool/launch.sh --wait). Between job batches: the storage monitor (docs/research/STORAGE_POLICY.md:
# exit 1 WARN → compress first; exit 2 STOP → stop) and compress-at-close of the batch's completed archives
# (tools/multi-security-d1-pool/a04/jobzstd_a04.py); sealed records are committed (only A04's result/storage/diagnostic
# paths) before any stage that guards on them.
# IDEMPOTENT: a job whose sealed record exists is skipped by the runner; a job that exists without a record is resumed
# (--resume: the official gate runs again and the Lab reads its archive back).
# Usage (as its own unit or in a terminal):
#   /bin/bash research/multi-security-d1-pool/chains/a04.sh p0 | s1 | s1ref | s2 | chain | diag
R=/home/chad/projects/margin-trading
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
F="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384"
A04=research/multi-security-d1-pool/assignment04
OFF="$N $F src/gpu-backend/officialRunner.ts $A04 src/multi-security-d1-pool-a04/main.ts"
DIAG="$N $F tools/multi-security-d1-pool/a04/diagnostic.ts"
L=$R/tools/multi-security-d1-pool/launch.sh
RS=$R/$A04/results
LOG=$R/$A04/cache/logs
LOCK=$R/$A04/cache/chain-commit.lock
P="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization"
PD="/usr/bin/env GPU_POLICY_PURPOSE=diagnostic"
cd $R || exit 1
mkdir -p "$LOG"

step() { echo "=== $(date -u +%FT%TZ) begin $1: ${*:2}"; "${@:2}"; local s=$?; echo "=== $(date -u +%FT%TZ) end [$s] $1"; return $s; }
must() { step "$@" || { echo "FAILED: $1"; exit 1; }; }
# one official step as its own unit (waits)
unit() { local n=$1; shift; must "$n" $L "msd1a04-$n" "$LOG/$n.log" --wait -- $P $OFF "$@"; }
commit() {
  (
    flock 9 || exit 1
    local paths=("$A04/results" "$A04/storage" "$A04/diagnostics")
    mkdir -p "${paths[@]}"
    git add -- "${paths[@]}" || exit 1
    # amendment AM1: a path with no tracked or staged file (e.g. the still empty diagnostics/) is not a valid commit pathspec
    local use=() q
    for q in "${paths[@]}"; do [ -n "$(git ls-files -- "$q" | head -1)" ] && use+=("$q"); done
    [ ${#use[@]} -gt 0 ] || { echo "=== nothing to commit for: $1"; exit 0; }
    if git diff --cached --quiet -- "${use[@]}"; then echo "=== nothing to commit for: $1"; exit 0; fi
    git commit -q -m "msd1 A04: $1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01DuunkQ9uCNArWaqq8YsFua" -- "${use[@]}" || exit 1
    echo "=== $(date -u +%FT%TZ) committed $(git rev-parse --short HEAD): $1"
  ) 9>"$LOCK" || { echo "FAILED: git commit ($1)"; exit 1; }
}
monitor() {
  python3 -I tools/storage/storage_preflight.py monitor $A04/cache
  local s=$?
  [ $s -eq 2 ] && { echo "STORAGE STOP (at or below the 100 GiB reserve): no further batch"; exit 2; }
  return $s
}
compress() {
  must "zstd $1" python3 -I tools/multi-security-d1-pool/a04/jobzstd_a04.py compress --repo $R --prefix "$1" \
    --actions $A04/storage/JOB_ACTIONS.jsonl --scratch $R/.cache/msd1-a04-restore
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
  unit p0 run P0; compress a04-S1-; compress a04-S2CH-; commit "A04 P0: pilot pools' S1 jobs and the pilot fold pool's S2-CH jobs (official GPU)"
  local J
  # graceful stop after 2,048 fresh (the runner exits non-zero by design), then resume
  J=a04-P0DET-GDX.VGT-D24-stop
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then step p0-det-stop $L msd1a04-p0-det-stop "$LOG/p0-det-stop.log" --wait -- $P $OFF run P0-DET --only GDX+VGT --det stop && { echo "FAILED: the graceful stop did not stop"; exit 1; }; fi
    grep -q '"stopped' "$(jobdir $J)/events.jsonl" || { echo "FAILED: $J has no stopped event"; exit 1; }
    unit p0-det-stop-resume run P0-DET --only GDX+VGT --det stop --resume
  fi
  # abrupt SIGKILL of the job unit after ≥ 2 batch receipts, then resume
  J=a04-P0DET-GDX.VGT-D24-unitkill
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then
      must p0-det-unitkill-launch $L msd1a04-p0-det-unitkill "$LOG/p0-det-unitkill.log" -- $P $OFF run P0-DET --only GDX+VGT --det unitkill
      wait_receipts $J 2 900 || { echo "FAILED: $J never reached 2 receipts"; exit 1; }
      systemctl --user kill --signal=SIGKILL msd1a04-p0-det-unitkill.service; sleep 3
      echo "=== $(date -u +%FT%TZ) killed unit msd1a04-p0-det-unitkill at $(receipts $J) receipts"
      sealedrec P0-DET $J && { echo "FAILED: the job completed before the kill (no interruption tested)"; exit 1; }
    fi
    unit p0-det-unitkill-resume run P0-DET --only GDX+VGT --det unitkill --resume
  fi
  # SIGKILL of the job's GPU server after ≥ 2 receipts: the job must fail closed (no CPU scoring), then resume
  J=a04-P0DET-GDX.VGT-D24-serverkill
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then
      must p0-det-serverkill-launch $L msd1a04-p0-det-serverkill "$LOG/p0-det-serverkill.log" -- $P $OFF run P0-DET --only GDX+VGT --det serverkill
      wait_receipts $J 2 900 || { echo "FAILED: $J never reached 2 receipts"; exit 1; }
      local gp; gp=$(ps -eo pid,uunit,args | awk '$2=="msd1a04-p0-det-serverkill.service" && /[g]b13/ {print $1}' | head -1)
      [ -n "$gp" ] || { echo "FAILED: no gb13 server in the unit"; exit 1; }
      kill -9 "$gp"; echo "=== $(date -u +%FT%TZ) killed gb13 pid $gp at $(receipts $J) receipts"
      local t=0; while systemctl --user is-active -q msd1a04-p0-det-serverkill.service; do sleep 1; t=$((t + 1)); [ $t -gt 600 ] && { echo "FAILED: the job did not stop after its server died"; exit 1; }; done
      sealedrec P0-DET $J && { echo "FAILED: the job completed despite the killed server"; exit 1; }
    fi
    unit p0-det-serverkill-resume run P0-DET --only GDX+VGT --det serverkill --resume
  fi
  compress a04-P0DET-
  commit "A04 P0-DET: determinism and recoverability jobs (official GPU)"
  unit p0-check pilot-check
  commit "A04 pilot check (sealed)"
}

s1() {
  for k in 2 3 4 5; do
    monitor || { compress a04-; monitor || true; }
    unit s1-size$k run S1 --size $k; compress a04-S1-; commit "A04 S1: the $k-book pools (official GPU)"
  done
}

s1ref() {
  monitor || { compress a04-; monitor || true; }
  unit s1-ref run S1-REF; compress a04-S1REF-; commit "A04 S1-REF: the 21 one-book references (official GPU)"
}

s2() {
  for k in 2 3 4 5; do
    monitor || { compress a04-; monitor || true; }
    unit s2-ch-size$k run S2-CH --size $k; compress a04-S2CH-; commit "A04 S2-CH: fold-primary chains of the $k-book pools under OFF and the common caps (official GPU)"
  done
  unit s2-rm run S2-RM; compress a04-S2RM-; commit "A04 S2-RM: role-matched fold chains under OFF and the common caps (official GPU)"
}

chainc() { unit chain chain; commit "A04 chronology (sealed)"; }

# the NON-OFFICIAL CPU diagnostic (purpose diagnostic; report-only; every arm reconciled to its official detail hash)
diag() {
  must diag-s1 $L msd1a04-diag-s1 "$LOG/diag-s1.log" --wait -- $PD $DIAG --stage S1
  must diag-s1ref $L msd1a04-diag-s1ref "$LOG/diag-s1ref.log" --wait -- $PD $DIAG --stage S1-REF
  commit "A04 non-official CPU diagnostic (reconciled to the official records)"
}

case "${1:-}" in
  p0) p0 ;;
  s1) s1 ;;
  s1ref) s1ref ;;
  s2) s2 ;;
  chain) chainc ;;
  diag) diag ;;
  *) echo "usage: a04.sh p0 | s1 | s1ref | s2 | chain | diag"; exit 2 ;;
esac
echo "=== $(date -u +%FT%TZ) A04 CHAIN STEP COMPLETE: $*"
