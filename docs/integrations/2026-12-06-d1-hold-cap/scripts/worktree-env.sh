#!/bin/bash
# D1 unconditional maximum hold (MSD1 A04 engineering; adapted from GPU Phase 12's worktree-env.sh): give the TEMPORARY
# engineering worktree the git-ignored inputs of the main checkout (removed with the worktree at the end). Read-only
# towards the main checkout. Canonical market data are NOT copied and NOT reachable: every data-reading command runs inside
# tools/d1-hold-cap/sandbox.sh, which hides the live data/ and binds only TRAINING-ONLY byte-prefix cut files (through
# 2024-12-31) read-only.
#   - node_modules (root and Strategy Lab): REAL copies (Strategy Lab's implementation-fingerprint tests refuse links)
#   - state/strategy-lab/imports/study8: a copy (the e2e server imports the vg-balanced replay from it)
#   - src/four-family/generated: copies (self-ignored generated sources; the GPU entrypoint audit hashes them)
#   - .cache: NO links to the main checkout's caches (they may hold derived full-history exports); the sandbox binds only
#     Priority 3's D19–D24 cut files; .cache/gpu-backend is a worktree-local writable directory
#   - git-ignored research inputs of studies on main (small; never raw-large/, logs/, cache/, build/): real copies
#   - Phase 12's binary gb12 (the record in force; the before-change baseline)
#   - the 0444 mode of every tracked file that is 0444 in the main checkout, after a byte-for-byte content check
set -euo pipefail
M=/home/chad/projects/margin-trading
W=/home/chad/.local/share/margin-trading-worktrees/d1-hold-cap
cd "$W"
[ "$(git rev-parse --show-toplevel)" = "$W" ] || { echo "not the worktree"; exit 1; }
rm -rf node_modules apps/strategy-lab/node_modules
cp -a "$M/node_modules" node_modules
cp -a "$M/apps/strategy-lab/node_modules" apps/strategy-lab/node_modules
mkdir -p state/strategy-lab/imports && rm -rf state/strategy-lab/imports/study8 && cp -a "$M/state/strategy-lab/imports/study8" state/strategy-lab/imports/study8
cp -a "$M"/src/four-family/generated/. src/four-family/generated/
mkdir -p .cache/gpu-backend .cache/vg-d1-growth-joint/doors
( cd "$M" && git status --ignored --porcelain | awk '/^!!/{print $2}' | grep '^research/' \
    | grep -v -E 'raw-large|/logs/?$|/cache/?$|/cache/|/build/?$|DS_Store' ) > "$W/.git-ignored-inputs.txt" || true
while read -r p; do
  top=$(echo "$p" | cut -d/ -f1-2)
  [ -d "$W/$top" ] || continue   # only studies that exist on this branch
  mkdir -p "$(dirname "${p%/}")"
  cp -a "$M/${p%/}" "$(dirname "${p%/}")/"
done < "$W/.git-ignored-inputs.txt"
rm -f "$W/.git-ignored-inputs.txt"
mkdir -p research/gpu-phase12/build && cp -a "$M/research/gpu-phase12/build/gb12" research/gpu-phase12/build/gb12
# Phase 9's binary gb9 (the negative suite's stale-protocol server)
mkdir -p research/gpu-phase9/build && cp -a "$M/research/gpu-phase9/build/gb9" research/gpu-phase9/build/gb9
python3 -I - "$M" "$W" <<'PY'
import os, subprocess, filecmp, stat, sys
M, W = sys.argv[1:]
n = bad = 0
for f in subprocess.run(['git', '-C', M, 'ls-files', '-z'], capture_output=True).stdout.split(b'\0'):
    if not f: continue
    f = f.decode(); p = os.path.join(M, f); q = os.path.join(W, f)
    try: st = os.lstat(p)
    except FileNotFoundError: continue
    if not os.path.exists(q): continue
    if stat.S_ISREG(st.st_mode) and (st.st_mode & 0o777) == 0o444:
        if filecmp.cmp(p, q, shallow=False): os.chmod(q, 0o444); n += 1
        else: bad += 1; print('mode not mirrored (content differs):', f)
print('0444 mirrored', n, 'differing', bad)
PY
sha256sum research/gpu-phase12/build/gb12
