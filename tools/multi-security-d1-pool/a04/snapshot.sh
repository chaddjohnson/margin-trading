#!/usr/bin/env bash
# MSD1-A04 state snapshot (brief §1): Git, worktrees, processes, disk, VRAM, the acceptance identity, the data pins
# (hash-only: bytes after 2024-12-31 are hashed as part of a byte prefix, never parsed), A01/A03 seals and checksums, and the
# sealed A03 counts the brief names (112 pools, 9,072 configurations, 112 primary-only, 96 selected, 16 without, 0/112
# chronology). Read-only: it writes only into <out dir>.
#   bash tools/multi-security-d1-pool/a04/snapshot.sh <out dir>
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
  echo "a03-handoff 3a8f15e23ed1285fd476178454a0c33fbf625c96 ancestor-of-head $(git merge-base --is-ancestor 3a8f15e23ed1285fd476178454a0c33fbf625c96 HEAD && echo yes || echo no)"
  echo "main-a03 09629c172b9b926c1302818b883831890d150c39 ancestor-of-head $(git merge-base --is-ancestor 09629c172b9b926c1302818b883831890d150c39 HEAD && echo yes || echo no)"
  echo "main ancestor-of-head $(git merge-base --is-ancestor main HEAD && echo yes || echo no)"
} >"$out/git-refs.txt"
git status --short >"$out/git-status.txt"
git worktree list >"$out/git-worktrees.txt"
git stash list >"$out/git-stash.txt"
ps -eo pid,etime,uunit,args | grep -E '[n]ode |[g]b1[0-9]|[z]std' | cut -c1-240 >"$out/processes.txt"
systemctl --user list-units --type=service --state=running --no-legend 2>/dev/null | cut -c1-200 >"$out/user-units.txt"
df -B1 / >"$out/df.txt"
df -B1 --output=avail / | tail -1 >"$out/root-avail-bytes.txt"
nvidia-smi --query-gpu=name,uuid,driver_version,memory.used,memory.total,utilization.gpu --format=csv >"$out/nvidia-smi.txt" 2>&1
nvidia-smi --query-compute-apps=pid,process_name,used_memory --format=csv >"$out/nvidia-apps.txt" 2>&1
{
  # the record in force and its out-of-band pin (Phase 12 at the start of A04, Phase 13 after the integration)
  rec=$(sha256sum config/gpu-backend/acceptance.json | cut -c1-64)
  sha256sum config/gpu-backend/acceptance.json
  pin=""
  for p in ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase1[23]-*.json; do
    sha256sum "$p"
    [ "$(sha256sum "$p" | cut -c1-64)" = "$rec" ] && pin=$p
  done
  if [ -n "$pin" ] && cmp -s config/gpu-backend/acceptance.json "$pin"; then echo "record = out-of-band pin $(basename "$pin")"; else echo "record has NO matching out-of-band pin"; fi
  for b in research/gpu-phase12/build/gb12 ~/.local/share/margin-trading-gpu/evidence/gpu-phase12/gb12 \
    research/gpu-phase13/build/gb13 ~/.local/share/margin-trading-gpu/evidence/gpu-phase13/gb13; do
    [ -e "$b" ] && sha256sum "$b"
  done
} >"$out/acceptance-identity.txt" 2>&1
python3 -I tools/multi-security-d1-pool/a02/data_check.py "$PWD" >"$out/data-pin-check.json" 2>&1
python3 -I - "$S" >"$out/seals.txt" 2>&1 <<'PY'
import hashlib, json, os, sys
s = sys.argv[1]
for name, ledger in (('A01', 'results/seals.jsonl'), ('A03', 'assignment03/results/seals.jsonl')):
    ok = bad = ro = n = 0
    for line in open(os.path.join(s, ledger)):
        r = json.loads(line); f = r['file']; n += 1
        h = hashlib.sha256(open(f, 'rb').read()).hexdigest()
        if h == r['sha256']: ok += 1
        else: bad += 1; print(name, 'DIFFERS', f)
        if (os.stat(f).st_mode & 0o222) == 0: ro += 1
        else: print(name, 'WRITABLE', f)
    print(f'{name} seals {n} entries: {ok} ok, {bad} differ, {ro} read-only')
PY
for c in $S/CHECKSUMS.sha256 $S/CHECKSUMS.external.sha256 $S/assignment02/CHECKSUMS.sha256 $S/assignment03/CHECKSUMS.sha256; do
  n=$(grep -vc '^#' "$c")
  if sha256sum -c --quiet "$c" >/dev/null 2>&1; then echo "$c $n OK"; else echo "$c FAILED"; fi
done >"$out/checksums.txt"
sha256sum $S/frozen_candidates.json $S/data/DOOR_PINS.json $S/results/protocol-freeze.json $S/STANDARD_ADOPTION.json \
  $S/PROTOCOL.md $S/assignment03/PROTOCOL.md $S/assignment03/STANDARD_ADOPTION.json $S/assignment03/results/protocol-freeze.json \
  $S/assignment03/results/selection/selection.json $S/assignment03/results/chronology/chronology.json \
  $S/assignment02/HOLD_AND_EMERGENCY_DESIGN.md docs/research/OPTIMIZATION_STANDARD.md >"$out/frozen-identities.txt"
python3 -I - "$S" >"$out/a03-counts.json" <<'PY'
import collections, json, os, sys
s = sys.argv[1]
sel = json.load(open(os.path.join(s, 'assignment03/results/selection/selection.json')))
ch = json.load(open(os.path.join(s, 'assignment03/results/chronology/chronology.json')))
P = sel['pools']
selected = [p for p in P if p['selected'] and p['selected'].get('qualified')]
out = {
  'pools': len(P), 'configurations': sel['configurations'], 'qualifiedConfigurations': sel['qualified'],
  'primaryOnlyRows': sum(1 for p in P if p['primary']), 'primaryOnlyQualified': sum(1 for p in P if p['primary']['qualified']),
  'selectedQualified': len(selected), 'withoutSelection': len(P) - len(selected),
  'selectedEqualsPrimary': sum(1 for p in selected if p['selected']['id'] == p['primary']['id']),
  'categories': dict(collections.Counter(p['category'] for p in P)), 'sizes': {str(k): v for k, v in sorted(collections.Counter(p['size'] for p in P).items())},
  'sumBooksPrimary': sum(p['size'] for p in P), 'sumBooksSelected': sum(p['size'] for p in selected),
  'chronologyPools': len(ch['pools']), 'chronologySupported': sum(1 for p in ch['pools'] if p.get('supported')),
  'roleMatched': len(ch['roleMatched']), 'roleMatchedSupported': sum(1 for p in ch['roleMatched'] if p.get('supported')),
  'shortlist': sel['shortlist'],
}
expected = {'pools': 112, 'configurations': 9072, 'primaryOnlyRows': 112, 'selectedQualified': 96, 'withoutSelection': 16, 'chronologyPools': 112, 'chronologySupported': 0}
out['expected'] = expected
out['ok'] = all(out[k] == v for k, v in expected.items())
print(json.dumps(out, indent=1))
PY
echo done
