#!/bin/bash
# D1GEP read-only sandbox (PROTOCOL.md §4): runs a command with the live checkout /home/chad/projects/margin-trading
# (the running multi-security study's worktree, its caches and the canonical data) mounted READ-ONLY, and the two
# canonical directories data/GDX and data/VGT bound read-only at this worktree's data/<SYM> mount points (empty
# directories outside the sandbox; the worktree keeps its own tracked data/partitions.json). Nothing in the sandbox can
# write the live checkout or the canonical files; the worktree itself stays writable.
set -euo pipefail
WT="$(cd "$(dirname "$0")/../.." && pwd)"
LIVE=/home/chad/projects/margin-trading
mkdir -p "$WT/data/GDX" "$WT/data/VGT"
exec bwrap --dev-bind / / \
  --ro-bind "$LIVE" "$LIVE" \
  --ro-bind "$LIVE/data/GDX" "$WT/data/GDX" \
  --ro-bind "$LIVE/data/VGT" "$WT/data/VGT" \
  --chdir "$WT" -- "$@"
