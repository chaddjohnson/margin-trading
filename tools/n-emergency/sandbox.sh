#!/bin/bash
# N/emergency integration — read-only data sandbox for the isolated worktree (brief §1): runs a command with the live
# checkout /home/chad/projects/margin-trading (the multi-security study's checkout, its caches and the canonical data)
# mounted READ-ONLY, and every canonical data entry of the live checkout (data/<SYM>/, data/archive/, data/vintages/,
# the data/*.json run records) bound READ-ONLY at the worktree's own git-ignored data/<entry> mount point. No copy, no
# symlink: nothing inside can write the canonical files (EROFS), and the worktree's tracked data/partitions.json is its
# own (byte-identical to the live one). The mount points are empty placeholders outside the sandbox: run every
# data-reading command through this script.
#   tools/n-emergency/sandbox.sh <command> [args…]      (the current directory is kept)
# Two isolation aids for the full test suite:
#   - a data entry holding the marker file .nem-local-copy is the worktree's own WRITABLE copy (a test that writes into
#     data/<entry> then writes into the copy, never into the canonical directory) and is not bound;
#   - NEM_SANDBOX_RO_CACHES="<study>/<dir> …" binds those git-ignored caches of the live checkout READ-ONLY at the
#     worktree's .cache/<study>/<dir> (derived inputs such as Priority 3's door files).
set -euo pipefail
WT="$(cd "$(dirname "$0")/../.." && pwd)"
LIVE=/home/chad/projects/margin-trading
[ "$WT" != "$LIVE" ] || { echo "sandbox.sh: refusing to run in the live checkout" >&2; exit 2; }
args=(--dev-bind / / --ro-bind "$LIVE" "$LIVE")
for p in "$LIVE"/data/*; do
  n=$(basename "$p")
  [ "$n" = partitions.json ] && continue
  [ -e "$WT/data/$n/.nem-local-copy" ] && continue
  if [ -d "$p" ]; then mkdir -p "$WT/data/$n"; else [ -e "$WT/data/$n" ] || : > "$WT/data/$n"; fi
  args+=(--ro-bind "$p" "$WT/data/$n")
done
for c in ${NEM_SANDBOX_RO_CACHES:-}; do
  case "$c" in *..*|/*) echo "sandbox.sh: bad cache path $c" >&2; exit 2;; esac
  mkdir -p "$WT/.cache/$c"
  args+=(--ro-bind "$LIVE/.cache/$c" "$WT/.cache/$c")
done
exec bwrap "${args[@]}" --chdir "$PWD" -- "$@"
