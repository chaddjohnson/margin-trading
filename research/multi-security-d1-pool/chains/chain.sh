#!/bin/bash
# MSD1-A01's official stages in the frozen order (PROTOCOL.md §14). Fail-fast: every step's status is tested; each sealed
# record is committed (only the study's result paths, frozen_candidates.json and the storage log; commits serialized by
# flock) before the next stage that guards on it and, for a cutoff selection, before its next door opens. Each official
# stage is its own transient unit in msd1.slice (launch.sh --wait).
# IDEMPOTENT: a stage whose sealed record exists is skipped; a stage whose job exists without a record is resumed
# (--resume: the official gate runs again and the job replays from its archive). After a symbol-cutoff's records are
# committed, its completed job archives are preserved with zstd (verified; tools/multi-security-d1-pool/jobzstd.py).
# CONCURRENCY: up to $MSD1_PARALLEL symbol pipelines of one cutoff run at once (the pilot's frozen decision, PROTOCOL.md §13;
# results never depend on it: seeds derive from lane keys).
# Usage (run as its own unit):
#   MSD1_PARALLEL=<1|2> /bin/bash research/multi-security-d1-pool/chains/chain.sh [C19|C21|C23|C24 …]   (default: all)
R=/home/chad/projects/margin-trading
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
F="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288"
OFF="$N $F src/gpu-backend/officialRunner.ts research/multi-security-d1-pool src/multi-security-d1-pool/main.ts"
L=$R/tools/multi-security-d1-pool/launch.sh
S=research/multi-security-d1-pool
RS=$R/$S/results
LOG=$R/$S/cache/logs/chain
LOCK=$R/$S/cache/chain-commit.lock
P="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization"
SYMS=(COPX ITB DE DIS IYT VGT GDX)
PAR=${MSD1_PARALLEL:-1}
cd $R || exit 1
mkdir -p "$LOG"
CUTS=("$@")
[ ${#CUTS[@]} -eq 0 ] && CUTS=(C19 C21 C23 C24)

step() { echo "=== $(date -u +%FT%TZ) begin $1: ${*:2}"; "${@:2}"; local s=$?; echo "=== $(date -u +%FT%TZ) end [$s] $1"; return $s; }
must() { step "$@" || { echo "FAILED: $1"; exit 1; }; }
# an official stage as its own unit; --resume when its job already exists (an interrupted run)
unit() {
  local n=$1 job=$2; shift 2
  local res=()
  [ -f "$RS/jobs/$job/job.json" ] && res=(--resume)
  must "$n" $L "msd1-$n" "$LOG/$n.log" --wait -- $P $OFF "$@" "${res[@]}"
}
commit() {
  local paths=("$S/results")
  [ -f "$S/frozen_candidates.json" ] && paths+=("$S/frozen_candidates.json")
  [ -f "$S/storage/JOB_ACTIONS.jsonl" ] && paths+=("$S/storage/JOB_ACTIONS.jsonl")
  (
    flock 9 || exit 1
    git add -- "${paths[@]}" || exit 1
    if git diff --cached --quiet -- "${paths[@]}"; then echo "=== nothing to commit for: $1"; exit 0; fi
    git commit -q -m "msd1 A01: $1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01DuunkQUozpzTYwzJoeB8aA" -- "${paths[@]}" || exit 1
    echo "=== $(date -u +%FT%TZ) committed $(git rev-parse --short HEAD): $1"
  ) 9>"$LOCK" || { echo "FAILED: git commit ($1)"; exit 1; }
}
sealed() { [ -f "$R/$1" ] && [ ! -w "$R/$1" ]; }
fired() { python3 -I -c "import json,sys; print(json.load(open(sys.argv[1]))['fired'])" "$1"; }
cells() { python3 -I -c "import json,sys; print(len(json.load(open(sys.argv[1]))['cells']))" "$1"; }

# the replicate rounds of a symbol: each `round` seals its decision and, if it fires, runs and seals its lanes
rounds() {
  local cut=$1 sym=$2
  for k in 1 2 3 4; do
    local dec=$S/results/rounds/$cut/$sym-$k.json lanes=$S/results/search/$cut/$sym-rx$k.json
    if ! sealed "$dec" || { [ "$(fired $R/$dec)" = True ] && ! sealed "$lanes"; }; then
      unit $cut-$sym-rx$k $cut-$sym-rx$k round --cutoff $cut --symbol $sym --k $k
      commit "$cut $sym replicate round $k (decision sealed; lanes official GPU if it fired)"
    fi
    [ "$(fired $R/$dec)" = True ] || break
  done
}

# one symbol at a cutoff: broad → rounds → qualify broad → refine plan → refine → qualify refine → symbol selection → zstd
pipeline() {
  local cut=$1 s=$2
  sealed $S/results/search/$cut/$s-broad.json || { unit $cut-$s-broad $cut-$s-broad search --cutoff $cut --symbol $s --part broad; commit "$cut $s broad lanes (official GPU, sealed)"; }
  rounds $cut $s
  sealed $S/results/qualification/$cut/$s-broad.json || { unit $cut-$s-qualify-broad $cut-$s-qualify-broad qualify --cutoff $cut --symbol $s --stage broad; commit "$cut $s broad qualification (official GPU, sealed)"; }
  sealed $S/results/refine-plan/$cut/$s.json || { must $cut-$s-refine-plan $P $OFF refine-plan --cutoff $cut --symbol $s; commit "$cut $s refinement plan (sealed; no evaluation)"; }
  if [ "$(cells $R/$S/results/refine-plan/$cut/$s.json)" != 0 ]; then
    sealed $S/results/search/$cut/$s-refine.json || { unit $cut-$s-refine $cut-$s-refine search --cutoff $cut --symbol $s --part refine; commit "$cut $s refinement lanes (official GPU, sealed)"; }
    sealed $S/results/qualification/$cut/$s-refine.json || { unit $cut-$s-qualify-refine $cut-$s-qualify-refine qualify --cutoff $cut --symbol $s --stage refine; commit "$cut $s refinement qualification (official GPU, sealed)"; }
  fi
  sealed $S/results/selection/$cut/$s.json || { must $cut-$s-select $P $OFF select-symbol --cutoff $cut --symbol $s; commit "$cut $s selection (sealed)"; }
  must $cut-$s-zstd python3 -I $R/tools/multi-security-d1-pool/jobzstd.py compress --repo $R --prefix "$cut-$s-" --actions $R/$S/storage/JOB_ACTIONS.jsonl --scratch $R/$S/cache/zstd-scratch
  commit "$cut $s job archives preserved (zstd, verified)"
}
slicestep() {
  local cut=$1 s=$2
  sealed $S/results/slices/$cut/$s.json || { unit $cut-$s-slice $cut-$s-slice slice --cutoff $cut --symbol $s; commit "$cut $s fold slice (official GPU, sealed; inside the development window)"; }
  must $cut-$s-slice-zstd python3 -I $R/tools/multi-security-d1-pool/jobzstd.py compress --repo $R --prefix "$cut-$s-slice" --actions $R/$S/storage/JOB_ACTIONS.jsonl --scratch $R/$S/cache/zstd-scratch
}

# run a function for every symbol, at most $PAR at once; any failure stops new launches and fails the chain
foreach() {
  local fn=$1 cut=$2 failed=0
  local -a pids=()
  for s in "${SYMS[@]}"; do
    while [ "$(jobs -rp | wc -l)" -ge "$PAR" ]; do wait -n || failed=1; done
    [ $failed -ne 0 ] && break
    ( "$fn" "$cut" "$s" ) > "$LOG/$cut-$s-$fn.out" 2>&1 &
    echo "=== $(date -u +%FT%TZ) started $fn $cut $s (pid $!)"
  done
  while [ "$(jobs -rp | wc -l)" -gt 0 ]; do wait -n || failed=1; done
  if [ $failed -ne 0 ]; then echo "FAILED: $fn $cut (see $LOG/$cut-*-$fn.out)"; exit 1; fi
}

for CUT in "${CUTS[@]}"; do
  echo "=== $(date -u +%FT%TZ) CUTOFF $CUT (free $(df -BG --output=avail $R | tail -1), parallel $PAR)"
  foreach pipeline $CUT
  sealed $S/results/selection/$CUT.json || { must $CUT-select $P $OFF select --cutoff $CUT; commit "$CUT selection of every symbol (sealed) — committed before the next door opens"; }
  if [ "$CUT" != C24 ]; then
    foreach slicestep $CUT
    commit "$CUT slice job archives preserved (zstd, verified)"
    sealed $S/results/slices/$CUT.json || { must $CUT-slices $P $OFF slices --cutoff $CUT; commit "$CUT slices of every symbol (sealed) — committed before the next door opens"; }
    if [ "$CUT" = C23 ]; then
      sealed $S/results/sequential.json || { must sequential $P $OFF sequential; commit "sequential paths and frozen verdicts per symbol (sealed) — committed before D24 training opens"; }
    fi
  else
    sealed $S/frozen_candidates.json || { must freeze-candidates $P $OFF freeze-candidates; commit "frozen_candidates.json (sealed): per symbol the primary, alternates or diagnostic candidate"; }
  fi
  echo "=== $(date -u +%FT%TZ) CUTOFF $CUT COMPLETE"
done
echo "=== $(date -u +%FT%TZ) CHAIN COMPLETE"
