#!/bin/bash
# D1 post-cap reentry cooldown (MSD1 A04D engineering; adapted from tools/d1-hold-cap/sandbox.sh) — the TRAINING-ONLY data sandbox of the engineering worktree. The
# brief (research/multi-security-d1-pool/assignment04d/brief/BRIEF.md §2) keeps 2025-01-01 → 2026-10-23 sealed and asks for
# bounded readers and training-only fixtures even for acceptance, tests and rebuilds. This wrapper makes that structural:
#   - the live checkout /home/chad/projects/margin-trading is mounted READ-ONLY, with its canonical data/ and its .cache/
#     (derived exports) HIDDEN behind empty tmpfs mounts — nothing inside can read a canonical file of the live checkout;
#   - the worktree's data/<SYM>/data.csv of the six ELIGIBLE MSD1 symbols (DE, DIS, GDX, ITB, IYT, VGT; COPX is excluded by the owner and is NOT bound: no COPX data exist inside) is bound READ-ONLY
#     to that symbol's verified D24 byte-prefix cut file (MSD1 A01, research/multi-security-d1-pool/cache/doors/<SYM>-D24.csv:
#     size and sha256 pinned in data/DOOR_PINS.json; last row 2024-12-31): every row a process inside can read ends on or
#     before 2024-12-31; no other symbol's data exist inside;
#   - Priority 3's D19–D24 cut files of GDX and VGT (.cache/vg-d1-growth-joint/doors, the legacy prefix doors) are bound
#     READ-ONLY at the worktree's own .cache path.
# The cut files are verified (size, sha256) against their pins before every launch; a mismatch refuses to start.
#   tools/d1-cap-cooldown/sandbox.sh <command> [args…]      (the current directory is kept)
set -euo pipefail
WT="$(cd "$(dirname "$0")/../.." && pwd)"
LIVE=/home/chad/projects/margin-trading
[ "$WT" != "$LIVE" ] || { echo "sandbox.sh: refusing to run in the live checkout" >&2; exit 2; }
CUT="$LIVE/research/multi-security-d1-pool/cache/doors"
PINS="$LIVE/research/multi-security-d1-pool/data/DOOR_PINS.json"
P3="$LIVE/.cache/vg-d1-growth-joint/doors"
SYMS="DE DIS GDX ITB IYT VGT"
python3 -I - "$CUT" "$PINS" $SYMS <<'PY' || { echo "sandbox.sh: a training cut file does not match its pin" >&2; exit 3; }
import hashlib, json, os, sys
cut, pins = sys.argv[1], json.load(open(sys.argv[2]))
for s in sys.argv[3:]:
    p = pins['symbols'][s]['doors']['D24']; f = os.path.join(cut, f'{s}-D24.csv')
    h = hashlib.sha256()
    with open(f, 'rb') as fh:
        for b in iter(lambda: fh.read(1 << 22), b''): h.update(b)
    if os.path.getsize(f) != p['bytes'] or h.hexdigest() != p['sha256']: sys.exit(f'{s}: {f} differs from DOOR_PINS D24')
PY
args=(--dev-bind / / --ro-bind "$LIVE" "$LIVE")
for s in $SYMS; do
  mkdir -p "$WT/data/$s"
  [ -e "$WT/data/$s/data.csv" ] || : > "$WT/data/$s/data.csv"
  args+=(--ro-bind "$CUT/$s-D24.csv" "$WT/data/$s/data.csv")
done
mkdir -p "$WT/.cache/vg-d1-growth-joint/doors"
args+=(--ro-bind "$P3" "$WT/.cache/vg-d1-growth-joint/doors")
args+=(--tmpfs "$LIVE/data" --tmpfs "$LIVE/.cache")
exec bwrap "${args[@]}" --chdir "$PWD" -- "$@"
