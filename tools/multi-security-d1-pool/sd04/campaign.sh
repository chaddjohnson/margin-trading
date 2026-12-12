#!/bin/bash
# MSD1-SD04 campaign controller (PROTOCOL-1.2.0.md §6–§7; PROTOCOL-1.1.0.md §8; outside the code digest). A durable,
# fail-fast chain: one official GPU job at a time, every command's exit status tested, every step's outputs committed and
# the commit verified before the next step, a machine-readable status file, safe resume, no watcher. Per cutoff C19, C21,
# C23, C24:
#   1. round A --limit 1 → commit → R1a (recon.ts r1a) → commit; at C21 also R2 (replay.ts replay --fold C19 → recon.ts r2;
#      one more round-A job while the record holding C19 slice rows is not yet sealed) → commit;
#   2. round A (the rest) → zstd at close + the round's job-records tarball → commit; at C21/C23/C24 the CPU replay of the
#      previous fold's slice rows (replay.ts replay-all) → commit;
#   3. plan-b → commit → round B --limit 1 until R1b has its subjects (recon.ts r1b) → R1b → commit → round B (the rest) →
#      close → commit → plan-c → commit → round C → close → commit → the training door's leftover datasets removed
#      (dataset_close.py) → select → commit → reproject (exit 3 stops at that safe point) → commit;
# then replay.ts chains → commit. It never continues past SD04 (the C24 export replays, analysis and reports follow by
# hand). Every round command carries --drop-datasets and --resume (resume acts only on a door whose job directory exists
# without a sealed record: an interrupted job); a free-space check (100 GiB hard reserve, 120 GiB warning) precedes every
# round.
#
# Exit: 0 complete; 3 a reprojection beyond the plan bounds (safe stop for the owner); 4 a reconciliation mismatch (the
# evidence is sealed and committed as it is: STOP, blocker); 6 a checkpoint without subjects (round finished without the
# record it needs); 7 free space below the hard reserve; 8 a commit that did not verify; any other non-zero: that
# command's exit (an operational failure: inspect, then rerun the controller to resume).
#
# Run inside msd1.slice (one unit; every command inherits its limits):
#   tools/multi-security-d1-pool/launch.sh sd04-campaign <abs log> -- /bin/bash tools/multi-security-d1-pool/sd04/campaign.sh
# Status: research/multi-security-d1-pool/security-discovery04/evidence/am4/campaign-status.jsonl (committed with each step).
# Test hooks (tests/campaign.test.ts only): SD04_REPO, SD04_CUTOFFS, SD04_STUBS (a file sourced after the defaults that
# redefines official/recon/replay/pending/zstdclose/datasetclose/free_bytes).
set -u
REPO=${SD04_REPO:-/home/chad/projects/margin-trading}
cd "$REPO" || exit 2
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
S=research/multi-security-d1-pool/security-discovery04
T=tools/multi-security-d1-pool/sd04
STATUS=$S/evidence/am4/campaign-status.jsonl
CUTOFFS=${SD04_CUTOFFS:-"C19 C21 C23 C24"}
RESERVE=$((100 * 1024 * 1024 * 1024))
WARN=$((120 * 1024 * 1024 * 1024))
PATHS=("$S/results" "$S/storage" "$S/evidence/am4")
ATT=research/multi-security-d1-pool/results/gpu-attestations # every job's GPU attestation (shared directory: sd04-* only)
CO_AUTHOR='Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
mkdir -p "$S/evidence/am4" "$S/storage" "$S/results"

# ----- commands (stubbed in tests) -----
official() {
  GPU_POLICY_PURPOSE=official-optimization "$NODE" --no-maglev --expose-gc --experimental-transform-types \
    --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts "$S" \
    src/multi-security-d1-pool-sd04/main.ts "$@"
}
diag() {
  GPU_POLICY_PURPOSE=diagnostic "$NODE" --no-maglev --expose-gc --experimental-transform-types \
    --disable-warning=ExperimentalWarning --max-old-space-size=12288 "$@"
}
recon() { diag "$T/recon.ts" "$@"; }
replay() { diag "$T/replay.ts" "$@"; }
pending() { diag "$T/pending.ts" --cutoff "$1" --round "$2"; }
zstdclose() {
  python3 -I "$T/jobzstd_sd04.py" compress --repo "$PWD" --prefix "$1" --actions "$S/storage/JOB_ACTIONS.jsonl" \
    --scratch "$PWD/.cache/msd1-sd04-restore"
}
datasetclose() { python3 -I "$T/dataset_close.py" --repo "$PWD" --door "$1" --cutoff "$2"; }
free_bytes() { df -B1 --output=avail "$REPO" | tail -n 1 | tr -d ' '; }
if [ -n "${SD04_STUBS:-}" ]; then
  # shellcheck disable=SC1090
  source "$SD04_STUBS"
fi

# ----- status, stop, commit -----
now() { date -u +%Y-%m-%dT%H:%M:%SZ; }
st() { # step state [extra json members]
  local extra=${3:-}
  printf '{"t":"%s","step":"%s","state":"%s"%s}\n' "$(now)" "$1" "$2" "${extra:+,$extra}" >> "$STATUS"
}
commit() { # message
  local gd i ps=("${PATHS[@]}")
  # the SD04 attestations as a git glob pathspec (never expanded by the shell; only when one exists)
  compgen -G "$ATT/sd04-*" > /dev/null && ps+=("$ATT/sd04-*")
  gd=$(git rev-parse --git-dir) || exit 8
  for i in 1 2 3 4 5 6 7 8 9 10; do
    if [ -e "$gd/index.lock" ]; then sleep 3; continue; fi
    git add -- "${ps[@]}" || { sleep 3; continue; }
    if git diff --cached --quiet -- "${ps[@]}"; then break; fi
    # only the staged files of the campaign paths (never another staged change; an empty directory is no pathspec)
    if git diff --cached --name-only -z -- "${ps[@]}" |
      git commit -q -m "msd1 SD04 campaign: $1" -m "$CO_AUTHOR" --pathspec-from-file=- --pathspec-file-nul; then
      break
    fi
    sleep 3
  done
  if [ -n "$(git status --porcelain -- "${ps[@]}")" ]; then
    st "commit: $1" fail '"exit":8'
    echo "SD04-CAMPAIGN STOP: the commit '$1' did not verify (exit 8)"
    exit 8
  fi
  st "commit: $1" ok "\"head\":\"$(git rev-parse HEAD)\""
}
stop() { # step code — commits what the step left (sealed evidence included), then exits with the code
  st "$1" stop "\"exit\":$2"
  commit "stop at $1 (exit $2)"
  echo "SD04-CAMPAIGN STOP at $1 (exit $2)"
  exit "$2"
}
try() { # step command... — runs and logs; returns the exit status (the caller decides)
  local name=$1 rc
  shift
  st "$name" start
  "$@"
  rc=$?
  st "$name" end "\"exit\":$rc"
  return $rc
}
run() { # step command... — runs; any non-zero exit stops the controller with that code
  local name=$1 rc
  shift
  try "$name" "$@"
  rc=$?
  [ $rc -eq 0 ] || stop "$name" $rc
}
NP=0
npending() { # cutoff round → sets NP to the pending door count (in this shell: a helper failure stops the controller)
  local n
  n=$(pending "$1" "$2") || stop "pending $1 $2" 2
  case $n in '' | *[!0-9]*) stop "pending $1 $2 (not a count)" 2 ;; esac
  NP=$n
}
storage_check() { # where
  local free cache
  free=$(free_bytes)
  case $free in '' | *[!0-9]*) stop "storage $1 (free space unreadable)" 7 ;; esac
  cache=$(du -sb "$S/cache" 2>/dev/null | cut -f1)
  case $cache in '' | *[!0-9]*) cache=0 ;; esac
  st "storage $1" measure "\"freeBytes\":$free,\"cacheBytes\":$cache"
  [ "$free" -ge "$RESERVE" ] || stop "storage $1 (free $free < reserve $RESERVE)" 7
  [ "$free" -ge "$WARN" ] || st "storage $1" warn "\"freeBytes\":$free"
}
round() { # cutoff round [--limit 1]
  official round --cutoff "$1" --round "$2" "${@:3}" --resume --drop-datasets
}
close_round() { # cutoff round — zstd of the round's archives, the job-records tarball, commit
  local c=$1 r=$2 tb jobs
  run "zstd $c $r" zstdclose "sd04-$c-$r-"
  tb=$S/results/$c/$r/job-records.tar.zst
  if [ ! -e "$tb" ]; then
    jobs=$(cd "$S/results/jobs" 2>/dev/null && ls -d "sd04-$c-$r-"* 2>/dev/null)
    if [ -n "$jobs" ]; then
      mkdir -p "$S/results/$c/$r"
      # shellcheck disable=SC2086
      tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner --zstd -cf "$tb.partial" -C "$S/results/jobs" $jobs ||
        stop "job-records $c $r" 2
      mv "$tb.partial" "$tb" && (cd "$(dirname "$tb")" && sha256sum job-records.tar.zst > job-records.tar.zst.sha256) ||
        stop "job-records $c $r" 2
      st "job-records $c $r" ok "\"jobs\":$(echo "$jobs" | wc -l),\"sha256\":\"$(cut -d' ' -f1 "$tb.sha256")\""
    fi
  fi
  commit "$c round $r closed"
}
prev_of() { case $1 in C21) echo C19 ;; C23) echo C21 ;; C24) echo C23 ;; *) echo "" ;; esac; }
door_of() { echo "D${1#C}"; }
nrec() { ls "$S/results/$1/$2/"*.json.gz 2>/dev/null | wc -l; }
done_marker() { grep -q "\"step\":\"$1\",\"state\":\"end\",\"exit\":0" "$STATUS" 2>/dev/null; }
check() { # step rc — a reconciliation outcome: 0 ok, 4 mismatch (stop 4), 5 pending (returns 5), other (stop)
  case $2 in
    0) return 0 ;;
    5) return 5 ;;
    *) stop "$1" "$2" ;;
  esac
}

# ----- the campaign -----
st controller start "\"pid\":$$,\"cutoffs\":\"$CUTOFFS\""
commit "controller start (pending outputs of an interrupted step)"
for C in $CUTOFFS; do
  P=$(prev_of "$C")
  if [ -e "$S/results/$C/selection.json" ] && done_marker "reproject $C"; then
    st "cutoff $C" skip
    continue
  fi
  # 1. the first round-A job, R1a (and R2 at C21)
  if [ ! -e "$S/results/$C/selection.json" ]; then
    storage_check "$C A"
    if [ "$(nrec "$C" A)" -eq 0 ]; then
      run "A1 $C" round "$C" A --limit 1
      commit "$C round A first job"
    fi
    while true; do
      try "R1a $C" recon r1a --cutoff "$C"
      check "R1a $C" $? && break
      stop "R1a $C (no sealed round-A record)" 6
    done
    commit "$C R1a"
    if [ "$C" = C21 ]; then
      while true; do
        run "replay C19 (R2)" replay replay --fold C19
        try "R2" recon r2
        check "R2" $? && break
        npending C21 A
        [ "$NP" -gt 0 ] || stop "R2 (round A complete without C19 slice rows)" 6
        run "A1+ $C (R2)" round "$C" A --limit 1
        commit "$C round A job (R2)"
      done
      commit "R2"
    fi
    # 2. the rest of round A, its close, the previous fold's slice replay
    npending "$C" A
    if [ "$NP" -gt 0 ]; then
      run "A $C" round "$C" A
      commit "$C round A"
    fi
    done_marker "close $C A" || { close_round "$C" A && st "close $C A" end '"exit":0'; }
    if [ -n "$P" ] && [ ! -e "$S/results/replay/$P.json" ]; then
      run "replay-all $P" replay replay-all --fold "$P" --workers 6
      commit "replay $P slices"
    fi
    # 3. round B with R1b, round C, select
    if [ ! -e "$S/results/$C/plan-B.json" ]; then
      run "plan-b $C" official plan-b --cutoff "$C"
      commit "$C plan-b"
    fi
    storage_check "$C B"
    while true; do
      try "R1b $C" recon r1b --cutoff "$C"
      check "R1b $C" $? && break
      npending "$C" B
      [ "$NP" -gt 0 ] || stop "R1b $C (round B complete without P2 evidence)" 6
      run "B1 $C" round "$C" B --limit 1
      commit "$C round B job (R1b)"
    done
    commit "$C R1b"
    npending "$C" B
    if [ "$NP" -gt 0 ]; then
      run "B $C" round "$C" B
      commit "$C round B"
    fi
    done_marker "close $C B" || { close_round "$C" B && st "close $C B" end '"exit":0'; }
    if [ ! -e "$S/results/$C/plan-C.json" ]; then
      run "plan-c $C" official plan-c --cutoff "$C"
      commit "$C plan-c"
    fi
    storage_check "$C C"
    npending "$C" C
    if [ "$NP" -gt 0 ]; then
      run "C $C" round "$C" C
      commit "$C round C"
    fi
    done_marker "close $C C" || { close_round "$C" C && st "close $C C" end '"exit":0'; }
    run "datasets $(door_of "$C")" datasetclose "$(door_of "$C")" "$C"
    run "select $C" official select --cutoff "$C"
    commit "$C select"
  fi
  run "reproject $C" official reproject --cutoff "$C" --note "after select $C (controller)"
  commit "$C reproject"
done
if [ ! -e "$S/results/chronology/chains.json.gz" ]; then
  run chains replay chains
  commit chains
fi
st controller complete
commit "controller complete"
echo "SD04-CAMPAIGN COMPLETE"
