#!/usr/bin/env bash
# gpu-phase11 (PROTOCOL.md §6 gate B1): builds the FINAL evaluator binary from the committed tree and seals
# results/final-binary.json (adapted from tools/gpu-phase9/build-final.sh) —
#   - research/gpu-phase12/build/gb11 with the tree's compatibility digest, built twice (reproducible: equal sha256);
#   - gb11-dev (the same binary; the dev role enables test hooks at run time), gb11-perturbed (GB_TEST_PERTURB, the
#     negative tests' wrong kernel) and gb11-stale (another digest, the negative tests' stale build);
#   - the device code of the binary in force, GPU Phase 9's research/gpu-phase9/build/gb9 (sha256 36dcc251…), recorded
#     beside gb11's: the CUDA sources CHANGED in this study (gb.h protocol v5, gb_d1.cuh: the emergency protection), so the
#     kernels differ by design and every kernel, parity, optimizer, sanitizer and reliability gate is fresh on gb11.
#   tools/gpu-phase12/build-final.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TK=${GPU_BACKEND_CUDA_HOME:-/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit}
B=research/gpu-phase12/build
P9=research/gpu-phase9/build/gb9
mkdir -p "$B" research/gpu-phase12/results
[ -z "$(git status --porcelain -- src tools config)" ] || { echo "commit the source first" >&2; exit 1; }
[ "$(sha256sum "$P9" | cut -d' ' -f1)" = 36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa ] || { echo "the accepted Phase 9 binary changed" >&2; exit 1; }
D=$("$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/compat.ts --digest)
tools/gpu-backend/build.sh "$B/gb11" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb11-rebuild" "$D" > /dev/null
cp -f "$B/gb11" "$B/gb11-dev"
GB_EXTRA_DEFINES=-DGB_TEST_PERTURB tools/gpu-backend/build.sh "$B/gb11-perturbed" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb11-stale" stale-digest-for-negative-test > /dev/null
S=research/gpu-phase12/cache/kernel-identity; rm -rf "$S"; mkdir -p "$S"
for x in gb11 gb9; do
  case $x in gb11) f="$B/gb11" ;; gb9) f="$P9" ;; esac
  # objcopy rewrites its input in place: it only ever runs on a temporary copy
  cp "$f" "$S/$x.elf"
  objcopy --dump-section .nv_fatbin="$S/$x.fatbin" "$S/$x.elf"
  "$TK/bin/cuobjdump" -sass "$S/$x.elf" | grep -v "^\s*$" > "$S/$x.sass"
done
python3 -I - "$B" "$P9" "$D" "$S" "$(git rev-parse HEAD)" "$("$TK/bin/nvcc" --version | tail -2 | head -1)" <<'PY'
import hashlib, json, os, sys, datetime
B, P9, D, S, head, nvcc = sys.argv[1:]
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
rec = {
  'kind': 'gpu-phase11 final binary',
  't': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
  'sourceCommit': head,
  'binary': {'path': f'{B}/gb11', 'sha256': sha(f'{B}/gb11')},
  'compat': {'digest': D},
  'builds': [sha(f'{B}/gb11'), sha(f'{B}/gb11-rebuild')],
  'reproducible': sha(f'{B}/gb11') == sha(f'{B}/gb11-rebuild'),
  'testBinaries': {'dev': sha(f'{B}/gb11-dev'), 'perturbed': sha(f'{B}/gb11-perturbed'), 'stale': sha(f'{B}/gb11-stale')},
  'nvcc': nvcc,
  'kernels': {
    'phase9Binary': {'path': P9, 'sha256': sha(P9)},
    'fatbin': {'gb11': sha(f'{S}/gb11.fatbin'), 'gb9': sha(f'{S}/gb9.fatbin'), 'bytes': {'gb11': os.path.getsize(f'{S}/gb11.fatbin'), 'gb9': os.path.getsize(f'{S}/gb9.fatbin')}},
    'sass': {'gb11': sha(f'{S}/gb11.sass'), 'gb9': sha(f'{S}/gb9.sass'), 'lines': {'gb11': sum(1 for _ in open(f'{S}/gb11.sass')), 'gb9': sum(1 for _ in open(f'{S}/gb9.sass'))}},
    'differFromPhase9': sha(f'{S}/gb11.fatbin') != sha(f'{S}/gb9.fatbin'),
    'note': 'the CUDA sources changed (protocol v5, the emergency protection): the device code differs from gb9 by design; every kernel gate is fresh on gb11'
  }
}
out = 'research/gpu-phase12/results/final-binary.json'
if os.path.exists(out): os.chmod(out, 0o644)
open(out, 'w').write(json.dumps(rec, indent=1) + '\n')
os.chmod(out, 0o444)
with open('research/gpu-phase12/results/seals.jsonl', 'a') as f:
    f.write(json.dumps({'t': rec['t'], 'file': out, 'sha256': sha(out)}) + '\n')
print(json.dumps({x: rec[x] for x in ('binary', 'reproducible')} | {'kernelsDifferFromPhase9': rec['kernels']['differFromPhase9']}))
PY
rm -rf "$S" "$B/gb11-rebuild"
