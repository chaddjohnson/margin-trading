#!/bin/bash
# MSD1-A03's official stages in the frozen order (assignment03/PROTOCOL.md §8). Fail-fast: every step's status is tested.
# Each official step is its own transient unit in msd1.slice (tools/multi-security-d1-pool/launch.sh --wait). Between job
# batches: the storage monitor (docs/research/STORAGE_POLICY.md: exit 1 WARN → compress first; exit 2 STOP → stop), and
# compress-at-close of the batch's completed archives (tools/multi-security-d1-pool/a03/jobzstd_a03.py); sealed records are
# committed (only A03's result/storage paths) before any stage that guards on them.
# IDEMPOTENT: a job whose sealed record exists is skipped by the runner; a job that exists without a record is resumed
# (--resume: the official gate runs again and the Lab reads its archive back).
# Usage (as its own unit or in a terminal):
#   /bin/bash research/multi-security-d1-pool/chains/a03.sh p0 | s3 | s4 [size] | select | s5 | chain
R=/home/chad/projects/margin-trading
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
F="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384"
A03=research/multi-security-d1-pool/assignment03
OFF="$N $F src/gpu-backend/officialRunner.ts $A03 src/multi-security-d1-pool-a03/main.ts"
L=$R/tools/multi-security-d1-pool/launch.sh
RS=$R/$A03/results
LOG=$R/$A03/cache/logs
LOCK=$R/$A03/cache/chain-commit.lock
P="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization"
cd $R || exit 1
mkdir -p "$LOG"

step() { echo "=== $(date -u +%FT%TZ) begin $1: ${*:2}"; "${@:2}"; local s=$?; echo "=== $(date -u +%FT%TZ) end [$s] $1"; return $s; }
must() { step "$@" || { echo "FAILED: $1"; exit 1; }; }
# one official step as its own unit (waits)
unit() { local n=$1; shift; must "$n" $L "msd1a03-$n" "$LOG/$n.log" --wait -- $P $OFF "$@"; }
commit() {
  (
    flock 9 || exit 1
    local paths=("$A03/results" "$A03/storage")
    git add -- "${paths[@]}" || exit 1
    if git diff --cached --quiet -- "${paths[@]}"; then echo "=== nothing to commit for: $1"; exit 0; fi
    git commit -q -m "msd1 A03: $1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01DuunkQ9uCNArWaqq8YsFua" -- "${paths[@]}" || exit 1
    echo "=== $(date -u +%FT%TZ) committed $(git rev-parse --short HEAD): $1"
  ) 9>"$LOCK" || { echo "FAILED: git commit ($1)"; exit 1; }
}
monitor() {
  python3 -I tools/storage/storage_preflight.py monitor $A03/cache
  local s=$?
  [ $s -eq 2 ] && { echo "STORAGE STOP (at or below the 100 GiB reserve): no further batch"; exit 2; }
  return $s
}
compress() {
  must "zstd $1" python3 -I tools/multi-security-d1-pool/a03/jobzstd_a03.py compress --repo $R --prefix "$1" \
    --actions $A03/storage/JOB_ACTIONS.jsonl --scratch $R/.cache/msd1-a03-restore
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
  unit p0-eq run P0-EQ; compress a03-P0EQ-; commit "A03 P0-EQ: one-book equivalence with A01's sealed C24 evidence (official GPU)"
  unit p0-pl run P0-PL; compress a03-P0PL-; commit "A03 P0-PL: pilot pools, primary-only (official GPU)"
  # determinism and recoverability (PROTOCOL.md §8, P0-DET): each must reproduce its P0-PL record exactly
  local J
  J=a03-P0DET-COPX.DE.DIS.GDX-D24-plain
  sealedrec P0-DET $J || unit p0-det-plain run P0-DET --only COPX+DE+DIS+GDX
  # graceful stop after 256 fresh (the runner exits non-zero by design), then resume
  J=a03-P0DET-COPX.DE.DIS.GDX.ITB-D24-stop
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then step p0-det-stop $L msd1a03-p0-det-stop "$LOG/p0-det-stop.log" --wait -- $P $OFF run P0-DET --only COPX+DE+DIS+GDX+ITB && { echo "FAILED: the graceful stop did not stop"; exit 1; }; fi
    grep -q '"stopped' "$(jobdir $J)/events.jsonl" || { echo "FAILED: $J has no stopped event"; exit 1; }
    unit p0-det-stop-resume run P0-DET --only COPX+DE+DIS+GDX+ITB --resume
  fi
  # abrupt SIGKILL of the job unit after ≥ 2 batch receipts, then resume
  J=a03-P0DET-COPX.DE-D24-unitkill
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then
      must p0-det-unitkill-launch $L msd1a03-p0-det-unitkill "$LOG/p0-det-unitkill.log" -- $P $OFF run P0-DET --only COPX+DE
      wait_receipts $J 2 900 || { echo "FAILED: $J never reached 2 receipts"; exit 1; }
      systemctl --user kill --signal=SIGKILL msd1a03-p0-det-unitkill.service; sleep 3
      echo "=== $(date -u +%FT%TZ) killed unit msd1a03-p0-det-unitkill at $(receipts $J) receipts"
      sealedrec P0-DET $J && { echo "FAILED: the job completed before the kill (no interruption tested)"; exit 1; }
    fi
    unit p0-det-unitkill-resume run P0-DET --only COPX+DE --resume
  fi
  # SIGKILL of the job's GPU server after ≥ 2 receipts: the job must fail closed (no CPU scoring), then resume
  J=a03-P0DET-COPX.DE.DIS-D24-serverkill
  if ! sealedrec P0-DET $J; then
    if ! exists $J; then
      must p0-det-serverkill-launch $L msd1a03-p0-det-serverkill "$LOG/p0-det-serverkill.log" -- $P $OFF run P0-DET --only COPX+DE+DIS
      wait_receipts $J 2 900 || { echo "FAILED: $J never reached 2 receipts"; exit 1; }
      local gp; gp=$(ps -eo pid,uunit,args | awk '$2=="msd1a03-p0-det-serverkill.service" && /[g]b12/ {print $1}' | head -1)
      [ -n "$gp" ] || { echo "FAILED: no gb12 server in the unit"; exit 1; }
      kill -9 "$gp"; echo "=== $(date -u +%FT%TZ) killed gb12 pid $gp at $(receipts $J) receipts"
      local t=0; while systemctl --user is-active -q msd1a03-p0-det-serverkill.service; do sleep 1; t=$((t + 1)); [ $t -gt 600 ] && { echo "FAILED: the job did not stop after its server died"; exit 1; }; done
      sealedrec P0-DET $J && { echo "FAILED: the job completed despite the killed server"; exit 1; }
    fi
    unit p0-det-serverkill-resume run P0-DET --only COPX+DE+DIS --resume
  fi
  compress a03-P0DET-
  commit "A03 P0-DET: determinism and recoverability jobs (official GPU)"
  unit p0-check pilot-check
  commit "A03 pilot check (sealed)"
}

s3() {
  monitor || { compress a03-; monitor || true; }
  unit s3 run S3; compress a03-S3-; commit "A03 S3: 112 primary-only configurations (official GPU)"
  unit s3-ref run S3-REF; compress a03-S3REF-; commit "A03 S3-REF: 21 one-book references (official GPU)"
}

s4() {
  local sizes=("$@"); [ ${#sizes[@]} -eq 0 ] && sizes=(2 3 4 5)
  for k in "${sizes[@]}"; do
    monitor || { compress a03-S4-; monitor || true; }
    unit s4-size$k run S4 --size $k; compress a03-S4-; commit "A03 S4: the remaining configurations of the $k-book pools (official GPU)"
  done
}

selectc() { unit select select; commit "A03 selection and provisional shortlist (sealed)"; }

s5() {
  monitor || { compress a03-; monitor || true; }
  for k in 2 3 4 5; do unit s5-ch-size$k run S5-CH --size $k; compress a03-S5CH-; commit "A03 S5-CH: fold-primary slices of the $k-book pools (official GPU)"; done
  unit s5-rm run S5-RM; compress a03-S5RM-; commit "A03 S5-RM: role-matched fold slices (official GPU)"
  unit s5-tie run S5-TIE; compress a03-S5TIE-; commit "A03 S5-TIE: tie-order sensitivity (official GPU)"
  unit s5-sens run S5-SENS; compress a03-S5SENS-; commit "A03 S5-SENS: removal, stresses, COPX costs (official GPU)"
}

chainc() { unit chain chain; commit "A03 chronology (sealed)"; }

case "${1:-}" in
  p0) p0 ;;
  s3) s3 ;;
  s4) shift; s4 "$@" ;;
  select) selectc ;;
  s5) s5 ;;
  chain) chainc ;;
  *) echo "usage: a03.sh p0 | s3 | s4 [size…] | select | s5 | chain"; exit 2 ;;
esac
echo "=== $(date -u +%FT%TZ) A03 CHAIN STEP COMPLETE: $*"
