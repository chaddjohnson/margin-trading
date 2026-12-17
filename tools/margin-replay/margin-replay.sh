#!/usr/bin/env bash
# margin-replay — deterministic historical replay of the sealed pooled VGT/GDX strategies N/emergency and N/original
# (no optimization, no parameter change, no orders), and the explicit update of a pinned replay dataset.
#
#   margin-replay N/emergency [--to YYYY-MM-DD] [--out DIR | --no-out] [--dataset ID]
#   margin-replay N/original  [--to YYYY-MM-DD] [--out DIR | --no-out] [--dataset ID]
#   margin-replay update-data [--through YYYY-MM-DD] [--dry-run] [--seed-from DATA_DIR]
#   margin-replay datasets                  the published datasets (CURRENT marked)
#   margin-replay check [--dataset ID]      every file of a dataset against its manifest
#   margin-replay help
#
# Data location (the only Apollo-specific part, kept out of Git): MARGIN_REPLAY_DATA_HOME, from the environment or from
# ${XDG_CONFIG_HOME:-~/.config}/margin-replay/config.env (KEY=VALUE lines; the environment wins).
#   - unset: the replay reads the checkout's own data/VGT and data/GDX (the repository's canonical layout), unchanged;
#   - set:   <home>/datasets/<id>/ are immutable published datasets and <home>/CURRENT links the latest; a replay
#            mounts ONE of them (CURRENT, or --dataset ID) read-only over the checkout's data/VGT and data/GDX with
#            bubblewrap, for that process only, and verifies every byte read against the dataset's manifest. Nothing is
#            downloaded by a replay and no dataset is ever modified.
# Other settings: MARGIN_REPLAY_NODE (the node binary; default: node on PATH), MARGIN_REPLAY_ENV_FILE (the file holding
# ALPACA_API_KEY and ALPACA_SECRET_KEY for update-data; default: <repo>/.env; never printed), MARGIN_REPLAY_RUNS (where
# a replay writes its CSV/JSON when --out is not given; default <home>/runs, else <repo>/.cache/margin-replay/runs),
# MARGIN_REPLAY_REPO (the checkout; default: the one holding this script).
#
# Exit status: 0 ok; 2 invalid arguments; 3 refused by the GPU policy gate; 4 data incomplete, incompatible or not
# matching its manifest; 5 a canonical configuration missing or not the sealed one; 6 inconsistent accounting or a
# failed verification; 1 anything else.
set -euo pipefail

self=$(readlink -f "${BASH_SOURCE[0]}")
REPO=${MARGIN_REPLAY_REPO:-$(cd "$(dirname "$self")/../.." && pwd)}
CONFIG=${MARGIN_REPLAY_CONFIG:-${XDG_CONFIG_HOME:-$HOME/.config}/margin-replay/config.env}

if [ -f "$CONFIG" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in '#'*|'') continue ;; esac
    key=${line%%=*}
    value=${line#*=}
    value=${value%\"}; value=${value#\"}
    case "$key" in
      MARGIN_REPLAY_DATA_HOME|MARGIN_REPLAY_NODE|MARGIN_REPLAY_ENV_FILE|MARGIN_REPLAY_RUNS)
        if [ -z "${!key:-}" ]; then export "$key=${value/#\~/$HOME}"; fi ;;
      *) echo "margin-replay: ignoring unknown setting '$key' in $CONFIG" >&2 ;;
    esac
  done < "$CONFIG"
fi

NODE=${MARGIN_REPLAY_NODE:-$(command -v node || true)}
HOME_DIR=${MARGIN_REPLAY_DATA_HOME:-}
die() { echo "margin-replay: $2" >&2; exit "$1"; }
[ -n "$NODE" ] && [ -x "$NODE" ] || die 1 "no node binary (set MARGIN_REPLAY_NODE)"
[ -f "$REPO/src/manual-eval/execute.ts" ] || die 1 "$REPO is not a margin-trading checkout"
NODE_FLAGS=(--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning)
dataset_tool() { (cd "$REPO" && "$NODE" "${NODE_FLAGS[@]}" tools/margin-replay/dataset.ts "$@"); }

usage() { sed -n '2,10p' "$self" | sed 's/^# \{0,1\}//'; }

resolve_dataset() { # $1 = id or empty → prints the dataset directory
  [ -n "$HOME_DIR" ] || die 2 "--dataset needs MARGIN_REPLAY_DATA_HOME"
  local id=$1
  if [ -z "$id" ]; then
    [ -L "$HOME_DIR/CURRENT" ] || die 4 "no published dataset in $HOME_DIR (run: margin-replay update-data)"
    id=$(basename "$(readlink "$HOME_DIR/CURRENT")")
  fi
  case "$id" in */*|.*|'') die 2 "bad dataset id '$id'" ;; esac
  [ -f "$HOME_DIR/datasets/$id/MANIFEST.json" ] || die 4 "no dataset '$id' in $HOME_DIR/datasets"
  echo "$HOME_DIR/datasets/$id"
}

cmd=${1:-help}

case "$cmd" in
  help|-h|--help)
    usage ;;

  datasets)
    [ -n "$HOME_DIR" ] || die 2 "no MARGIN_REPLAY_DATA_HOME: the replay reads $REPO/data directly"
    dataset_tool list --home "$HOME_DIR" ;;

  check)
    shift
    id=""
    while [ $# -gt 0 ]; do
      case "$1" in --dataset) id=${2:?--dataset needs an id}; shift 2 ;; *) die 2 "unknown argument '$1'" ;; esac
    done
    dir=$(resolve_dataset "$id")
    dataset_tool check --dir "$dir" ;;

  update-data)
    shift
    through="" ; dry=0 ; seed_from=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --through) through=${2:?--through needs a date}; shift 2 ;;
        --dry-run) dry=1; shift ;;
        --seed-from) seed_from=${2:?--seed-from needs a data directory}; shift 2 ;;
        *) die 2 "unknown argument '$1'" ;;
      esac
    done
    [ -n "$HOME_DIR" ] || die 2 "update-data needs MARGIN_REPLAY_DATA_HOME (it never writes the checkout's data/)"
    env_file=${MARGIN_REPLAY_ENV_FILE:-$REPO/.env}
    [ -r "$env_file" ] || die 2 "no credentials file $env_file (MARGIN_REPLAY_ENV_FILE)"
    mkdir -p "$HOME_DIR/datasets" "$HOME_DIR/staging"
    exec 9>"$HOME_DIR/.update.lock"
    flock -n 9 || die 1 "another update-data is running ($HOME_DIR/.update.lock)"

    df_avail=$(df -B1 --output=avail "$HOME_DIR" | tail -1)
    [ "$df_avail" -gt $((2 * 1024 * 1024 * 1024)) ] || die 1 "under 2 GiB free at $HOME_DIR: refusing to stage a dataset"

    staging="$HOME_DIR/staging/$(date -u +%Y%m%dT%H%M%SZ)-$$"
    mkdir -p "$staging/data"
    through_args=(); [ -n "$through" ] && through_args=(--through "$through")
    if [ -L "$HOME_DIR/CURRENT" ]; then
      [ -z "$seed_from" ] || die 2 "--seed-from applies only to the first dataset (CURRENT exists)"
      base=$(resolve_dataset "")
      planned=$(dataset_tool plan --base "$base" "${through_args[@]}") || die 4 "cannot plan the update"
      dataset_tool copy-base --base "$base" --staging "$staging" >/dev/null || die 4 "cannot copy the base dataset"
    else
      [ -n "$seed_from" ] || die 2 "no published dataset yet: give --seed-from <the canonical data directory> for the first one"
      planned=$(dataset_tool plan-seed --source "$seed_from" "${through_args[@]}") || die 4 "cannot plan the update"
      dataset_tool seed --source "$seed_from" --staging "$staging" >/dev/null || die 4 "cannot seed from $seed_from"
    fi
    start=$(echo "$planned" | jq -r .start); through=$(echo "$planned" | jq -r .through)
    echo "margin-replay update-data: base $(echo "$planned" | jq -r .base), overlap session $start, through $through ($(echo "$planned" | jq -r '.newSessions | length') new sessions)"
    if [ "$start" = "$through" ]; then
      echo "margin-replay update-data: already complete through $through; nothing to do"
      rm -r -- "$staging"
      exit 0
    fi
    for s in VGT GDX; do
      # credentials only inside this subshell, never echoed; retries are curl's (--retry 5), pages are followed
      ( set -a; . "$env_file"; set +a; cd "$REPO"; OUTPUT_DIR="$staging/data" scripts/download.sh "$s" "$start" "$through" ) \
        > "$staging/download-$s.log.txt" 2>&1 || { tail -3 "$staging/download-$s.log.txt" >&2; die 4 "the $s download failed (staging kept: $staging)"; }
      echo "  $s: $(grep -E '^Total bars' "$staging/download-$s.log.txt") ($(grep -c '^Page ' "$staging/download-$s.log.txt") pages)"
    done
    mkdir -p "$staging/source" && mv "$staging"/download-*.log.txt "$staging/source/"
    id=$(dataset_tool finalize --staging "$staging" --through "$through") || die 4 "validation failed (staging kept: $staging; see $staging/VALIDATION.json)"
    if [ "$dry" = 1 ]; then
      echo "margin-replay update-data: dry run — dataset $id validated in $staging (not published)"
      exit 0
    fi
    if [ -e "$HOME_DIR/datasets/$id" ]; then
      echo "margin-replay update-data: dataset $id is already published (identical files); staging removed"
      chmod -R u+w "$staging" && rm -r -- "$staging"
    else
      find "$staging" -type f -exec chmod 0444 {} +
      find "$staging" -mindepth 1 -type d -exec chmod 0555 {} +
      mv -T "$staging" "$HOME_DIR/datasets/$id"          # one rename: the dataset appears complete or not at all
      chmod 0555 "$HOME_DIR/datasets/$id"                # (a directory being moved must stay writable until then)
      dataset_tool check --dir "$HOME_DIR/datasets/$id" >/dev/null || die 4 "the published dataset does not verify"
    fi
    ln -sfn "datasets/$id" "$HOME_DIR/CURRENT.tmp-$$" && mv -T "$HOME_DIR/CURRENT.tmp-$$" "$HOME_DIR/CURRENT"
    echo "margin-replay update-data: CURRENT → $id" ;;

  N/emergency|N/original|-*|*)
    # a replay: the variant is validated by the CLI itself (unknown names exit 2)
    args=() ; id=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --dataset) id=${2:?--dataset needs an id}; shift 2 ;;
        *) args+=("$1"); shift ;;
      esac
    done
    export GPU_POLICY_PURPOSE=cpu-reference
    run=("$NODE" "${NODE_FLAGS[@]}" --max-old-space-size=8192 src/gpu-backend/legacyRunner.ts margin-replay tools/margin-replay/replay.ts)
    if [ -n "$HOME_DIR" ]; then
      dir=$(resolve_dataset "$id")
      dsid=$(basename "$dir")
      cmp -s "$dir/data/partitions.json" "$REPO/data/partitions.json" || die 4 "the dataset's partitions.json differs from $REPO/data/partitions.json"
      command -v bwrap >/dev/null || die 1 "bubblewrap (bwrap) is needed to mount a pinned dataset"
      binds=()
      for s in VGT GDX; do
        [ -d "$REPO/data/$s" ] || mkdir -p "$REPO/data/$s"   # an empty mount point in a checkout without data
        binds+=(--ro-bind "$dir/data/$s" "$REPO/data/$s")
      done
      export MARGIN_REPLAY_RUNS=${MARGIN_REPLAY_RUNS:-$HOME_DIR/runs}
      exec bwrap --dev-bind / / "${binds[@]}" --chdir "$REPO" -- \
        env MARGIN_REPLAY_DATASET_ID="$dsid" MARGIN_REPLAY_DATASET_MANIFEST="$dir/MANIFEST.json" \
        "${run[@]}" "${args[@]}"
    fi
    cd "$REPO"
    exec "${run[@]}" "${args[@]}" ;;
esac
