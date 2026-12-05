#!/usr/bin/env bash
# MSD1-A03 state snapshot (brief §0.1): Git, processes, disk, VRAM, the acceptance identity, the data pins (hash-only; no
# price parsed after 2024-12-31), A01/A02 seals and checksums. Read-only: it writes only into <out dir>.
#   bash tools/multi-security-d1-pool/a03/snapshot.sh <out dir>
set -u
out=${1:?usage: snapshot.sh <out dir>}
cd "$(dirname "$0")/../../.." || exit 2
mkdir -p "$out"
S=research/multi-security-d1-pool
date -u +%Y-%m-%dT%H:%M:%SZ >"$out/time.txt"
{
  echo "branch $(git branch --show-current)"
  echo "head $(git rev-parse HEAD)"
  echo "origin/main $(git rev-parse origin/main 2>/dev/null)"
  echo "main $(git rev-parse main)"
  echo "origin/study $(git rev-parse origin/research/multi-security-d1-pool 2>/dev/null)"
  for b in cleanup/storage-2026-12-05 ; do echo "$b $(git rev-parse --verify -q "$b")"; done
} >"$out/git-refs.txt"
git status --short >"$out/git-status.txt"
git worktree list >"$out/git-worktrees.txt"
git stash list >"$out/git-stash.txt"
ps -eo pid,etime,uunit,args | grep -E '[n]ode |[g]b1[0-9]|[z]std' | cut -c1-240 >"$out/processes.txt"
df -B1 / >"$out/df.txt"
df -B1 --output=avail / | tail -1 >"$out/root-avail-bytes.txt"
nvidia-smi --query-gpu=name,uuid,driver_version,memory.used,memory.total,utilization.gpu --format=csv >"$out/nvidia-smi.txt" 2>&1
{
  sha256sum config/gpu-backend/acceptance.json
  sha256sum ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json
  cmp config/gpu-backend/acceptance.json ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json && echo "record = out-of-band pin"
  sha256sum research/gpu-phase12/build/gb12 ~/.local/share/margin-trading-gpu/evidence/gpu-phase12/gb12
} >"$out/acceptance-identity.txt" 2>&1
python3 -I tools/multi-security-d1-pool/a02/data_check.py "$PWD" >"$out/data-pin-check.json" 2>&1
python3 -I - "$S" >"$out/a01-seals.txt" 2>&1 <<'PY'
import hashlib, json, os, sys
s = sys.argv[1]; ok = bad = ro = 0
for line in open(os.path.join(s, 'results/seals.jsonl')):
    r = json.loads(line); f = r['file']
    h = hashlib.sha256(open(f, 'rb').read()).hexdigest()
    if h == r['sha256']: ok += 1
    else: bad += 1; print('DIFFERS', f)
    if (os.stat(f).st_mode & 0o222) == 0: ro += 1
    else: print('WRITABLE', f)
print(f'seals {ok} ok, {bad} differ, {ro} read-only')
PY
for c in $S/CHECKSUMS.sha256 $S/CHECKSUMS.external.sha256 $S/assignment02/CHECKSUMS.sha256; do
  n=$(grep -vc '^#' "$c")
  if sha256sum -c --quiet "$c" >/dev/null 2>&1; then echo "$c $n OK"; else echo "$c FAILED"; fi
done >"$out/checksums.txt"
sha256sum $S/frozen_candidates.json $S/data/DOOR_PINS.json $S/results/protocol-freeze.json $S/STANDARD_ADOPTION.json \
  $S/PROTOCOL.md $S/assignment02/amendment/A03-candidate-manifest.json $S/assignment02/amendment/A03-pools.csv \
  $S/assignment02/amendment/AMENDMENT_A03_DRAFT.md $S/assignment02/amendment/STANDARD_ADOPTION.A03.draft.json \
  docs/research/OPTIMIZATION_STANDARD.md >"$out/frozen-identities.txt"
echo done
