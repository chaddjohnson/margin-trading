#!/bin/bash
# GPU D1 pools (GPU Phase 12), adapted from Phase 11's script: give the temporary engineering worktree the git-ignored inputs of the main checkout
# (removed with the worktree at the end). Read-only towards the main checkout. Canonical market data are NOT copied:
# every data-reading command runs inside tools/n-emergency/sandbox.sh, which binds the live data/ entries read-only.
#   - node_modules (root and Strategy Lab): REAL copies (Strategy Lab's implementation-fingerprint tests refuse links)
#   - state/strategy-lab/imports/study8: a copy (the e2e server imports the vg-balanced replay from it)
#   - src/four-family/generated: copies (self-ignored generated sources; the GPU entrypoint audit hashes them)
#   - .cache: a directory of links to the main checkout's per-study caches (read-only inside the sandbox)
#   - git-ignored research inputs of studies on main (small; never raw-large/, logs/, cache/): real copies
#   - Phase 9's binary gb9 (lineage) and Phase 7's export metadata; gb11 is rebuilt by verify-acceptance.sh --rebuild
#   - the 0444 mode of every tracked file that is 0444 in the main checkout, after a byte-for-byte content check
set -euo pipefail
M=/home/chad/projects/margin-trading
W=/home/chad/.local/share/margin-trading-worktrees/gpu-d1-pools-5
cd "$W"
[ "$(git rev-parse --show-toplevel)" = "$W" ] || { echo "not the worktree"; exit 1; }
rm -rf node_modules apps/strategy-lab/node_modules
cp -a "$M/node_modules" node_modules
cp -a "$M/apps/strategy-lab/node_modules" apps/strategy-lab/node_modules
mkdir -p state/strategy-lab/imports && rm -rf state/strategy-lab/imports/study8 && cp -a "$M/state/strategy-lab/imports/study8" state/strategy-lab/imports/study8
cp -a "$M"/src/four-family/generated/. src/four-family/generated/
mkdir -p .cache
for d in "$M"/.cache/*/; do n=$(basename "$d"); ln -sfn "$M/.cache/$n" ".cache/$n"; done
( cd "$M" && git status --ignored --porcelain | awk '/^!!/{print $2}' | grep '^research/' \
    | grep -v -E 'raw-large|/logs/?$|/cache/?$|/cache/|/build/?$|DS_Store' ) > "$W/.git-ignored-inputs.txt" || true
while read -r p; do
  top=$(echo "$p" | cut -d/ -f1-2)
  [ -d "$W/$top" ] || continue   # only studies that exist on this branch
  mkdir -p "$(dirname "${p%/}")"
  cp -a "$M/${p%/}" "$(dirname "${p%/}")/"
done < "$W/.git-ignored-inputs.txt"
rm -f "$W/.git-ignored-inputs.txt"
mkdir -p research/gpu-phase9/build && cp -a "$M/research/gpu-phase9/build/gb9" research/gpu-phase9/build/gb9
mkdir -p research/gpu-phase7/cache && cp -a "$M"/research/gpu-phase7/cache/*.gb2ds.json research/gpu-phase7/cache/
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
sha256sum research/gpu-phase9/build/gb9
