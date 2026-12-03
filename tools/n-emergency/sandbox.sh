#!/bin/bash
# N/emergency integration — read-only data sandbox for the isolated worktree (brief §1): runs a command with the live
# checkout /home/chad/projects/margin-trading (the multi-security study's checkout, its caches and the canonical data)
# mounted READ-ONLY, and every canonical data entry of the live checkout (data/<SYM>/, data/archive/, data/vintages/,
# the data/*.json run records) bound READ-ONLY at the worktree's own git-ignored data/<entry> mount point. No copy, no
# symlink: nothing inside can write the canonical files (EROFS), and the worktree's tracked data/partitions.json is its
# own (byte-identical to the live one). The mount points are empty placeholders outside the sandbox: run every
# data-reading command through this script.
#   tools/n-emergency/sandbox.sh <command> [args…]      (the current directory is kept)
set -euo pipefail
WT="$(cd "$(dirname "$0")/../.." && pwd)"
LIVE=/home/chad/projects/margin-trading
[ "$WT" != "$LIVE" ] || { echo "sandbox.sh: refusing to run in the live checkout" >&2; exit 2; }
args=(--dev-bind / / --ro-bind "$LIVE" "$LIVE")
for p in "$LIVE"/data/*; do
  n=$(basename "$p")
  [ "$n" = partitions.json ] && continue
  if [ -d "$p" ]; then mkdir -p "$WT/data/$n"; else [ -e "$WT/data/$n" ] || : > "$WT/data/$n"; fi
  args+=(--ro-bind "$p" "$WT/data/$n")
done
exec bwrap "${args[@]}" --chdir "$PWD" -- "$@"
