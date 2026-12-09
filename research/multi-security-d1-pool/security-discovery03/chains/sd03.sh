#!/bin/bash
# MSD1-SD03's official stages in the frozen order (security-discovery03/PROTOCOL.md §13). A04D's chain pattern: fail-fast
# (every step's status tested), each official step its own transient unit in msd1.slice (tools/multi-security-d1-pool/
# launch.sh --wait; one job at a time), the storage monitor between jobs (exit 1 WARN → compress first; exit 2 STOP → stop),
# compress-at-close of completed archives (tools/multi-security-d1-pool/sd03/jobzstd_sd03.py), and a commit of SD03's
# result/storage paths ONLY before any stage that guards on them.
# IDEMPOTENT: a complete step (its sealed record exists) is skipped; a job that exists without its final record is resumed
# (--resume: the official gate runs again and the Lab reads its archive back).
# Usage:  /bin/bash research/multi-security-d1-pool/security-discovery03/chains/sd03.sh pilot | fold C19|C21|C23|C24 | chains
R=/home/chad/projects/margin-trading
N=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
F="--no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288"
SD=research/multi-security-d1-pool/security-discovery03
OFF="$N $F src/gpu-backend/officialRunner.ts $SD src/multi-security-d1-pool-sd03/main.ts"
REPLAY="$N $F tools/multi-security-d1-pool/sd03/replay.ts"
L=$R/tools/multi-security-d1-pool/launch.sh
RS=$R/$SD/results
LOG=$R/$SD/cache/logs
LOCK=$R/$SD/cache/chain-commit.lock
P="/usr/bin/env GPU_POLICY_PURPOSE=official-optimization"
PD="/usr/bin/env GPU_POLICY_PURPOSE=diagnostic"
SYMS="DE GDX IBB XME XLB EWA SLV XLV KBE XBI ITB"
cd $R || exit 1
mkdir -p "$LOG"

step() { echo "=== $(date -u +%FT%TZ) begin $1: ${*:2}"; "${@:2}"; local s=$?; echo "=== $(date -u +%FT%TZ) end [$s] $1"; return $s; }
must() { step "$@" || { echo "FAILED: $1"; exit 1; }; }
unit() { local n=$1; shift; must "$n" $L "msd1sd03-$n" "$LOG/$n.log.txt" --wait -- $P $OFF "$@"; }
dunit() { local n=$1; shift; must "$n" $L "msd1sd03-$n" "$LOG/$n.log.txt" --wait -- $PD $REPLAY "$@"; }
commit() {
  (
    flock 9 || exit 1
    local paths=("$SD/results" "$SD/storage")
    mkdir -p "${paths[@]}"
    git add -- "${paths[@]}" || exit 1
    if git diff --cached --quiet -- "${paths[@]}"; then echo "=== nothing to commit for: $1"; exit 0; fi
    git commit -q -m "msd1 SD03: $1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "${paths[@]}" || exit 1
    echo "=== $(date -u +%FT%TZ) committed $(git rev-parse --short HEAD): $1"
  ) 9>"$LOCK" || { echo "FAILED: git commit ($1)"; exit 1; }
}
monitor() {
  python3 -I tools/storage/storage_preflight.py monitor $SD/cache
  local s=$?
  [ $s -eq 2 ] && { echo "STORAGE STOP (at or below the 100 GiB reserve): no further job"; exit 2; }
  return $s
}
compress() {
  must "zstd $1" python3 -I tools/multi-security-d1-pool/sd03/jobzstd_sd03.py compress --repo $R --prefix "$1" \
    --actions $SD/storage/JOB_ACTIONS.jsonl --scratch $R/.cache/msd1-sd03-restore
}
sealed() { [ -f "$1" ] && [ ! -w "$1" ]; }
jobexists() { [ -f "$RS/jobs/$1/job.json" ]; }
resumeflag() { jobexists "$1" && echo --resume; }

pilot() {
  local s d
  for s in DE ITB; do
    for d in D19 D24; do
      sealed "$RS/pilot/$s-$d.json" && continue
      monitor || compress sd03-
      unit "pilot-$s-$d" pilot --symbol $s --door $d $(resumeflag "sd03-pilot-$s-$d")
      compress "sd03-pilot-$s-$d"
    done
  done
  commit "pilot: DE and ITB × D19/D24 (official GPU, timing only)"
  sealed "$RS/plan/sizing.json" || unit size size
  commit "the sealed sizing decision (PROTOCOL.md §8.3)"
}

fold() {
  local C=$1 s
  for s in $SYMS; do
    sealed "$RS/matched/$C/$s.json" && continue
    monitor || compress sd03-
    unit "$C-$s" symbol --cutoff $C --symbol $s $(resumeflag "sd03-$C-$s")
    compress "sd03-$C-$s"
    commit "$C $s: search, qualification, bank and matched references (official GPU)"
  done
  sealed "$RS/selection/$C.json" || unit "select-$C" select --cutoff $C
  commit "$C selection (every symbol's bank; committed before the next door opens)"
  [ "$C" = C24 ] && return 0
  for s in $SYMS; do
    sealed "$RS/slices/$C/$s.json" && continue
    monitor || compress sd03-
    unit "slice-$C-$s" slice --cutoff $C --symbol $s $(resumeflag "sd03-$C-$s-slice")
    compress "sd03-$C-$s-slice"
  done
  commit "$C slices (official GPU)"
  for s in $SYMS; do
    sealed "$RS/replay/$C/$s.json" || dunit "replay-$C-$s" replay --cutoff $C --symbol $s
  done
  commit "$C slice CPU replays (diagnostic; GPU/CPU detail-hash identity)"
  sealed "$RS/slices/$C.json" || unit "slices-$C" slices --cutoff $C
  commit "$C aggregated slice record"
}

chains() {
  sealed "$RS/chronology/chains.json" || dunit chains chains
  commit "the chronology (chained fold leaders and plain-D1 members; diagnostic CPU replay of sealed choices)"
}

case "$1" in
  pilot) pilot ;;
  fold) [ -n "$2" ] || { echo "fold C19|C21|C23|C24"; exit 2; }; fold "$2" ;;
  chains) chains ;;
  *) echo "usage: sd03.sh pilot | fold C19|C21|C23|C24 | chains"; exit 2 ;;
esac
echo "=== $(date -u +%FT%TZ) chain $* complete"
