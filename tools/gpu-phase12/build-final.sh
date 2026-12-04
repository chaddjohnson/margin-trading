#!/usr/bin/env bash
# gpu-phase12 (PROTOCOL.md gate B1): builds the FINAL evaluator binary from the committed tree and seals
# results/final-binary.json (adapted from tools/gpu-phase11/build-final.sh) —
#   - research/gpu-phase12/build/gb12 with the tree's compatibility digest, built twice (reproducible: equal sha256);
#   - gb12-dev (the same binary; the dev role enables test hooks at run time), gb12-perturbed (GB_TEST_PERTURB, the
#     negative tests' wrong kernel: the shared d1Book, hence every topology's D1 books) and gb12-stale (another digest,
#     the negative tests' stale build);
#   - the device code of the binary in force, GPU Phase 11's research/gpu-phase11/build/gb11 (sha256 2607f2bf…, rebuilt
#     reproducibly by verify-acceptance.sh --rebuild), recorded beside gb12's: the CUDA sources CHANGED in this study
#     (protocol v6: the shared d1Book and poolCore, the D1-pool kernels, the v3 dataset), so the device code differs by
#     design and every kernel, parity, optimizer, sanitizer and reliability gate is fresh on gb12; per-kernel resources
#     (registers, stack, local memory) of both binaries are recorded (cuobjdump --dump-resource-usage).
#   BUILD_DIR=<dir> FINAL_BINARY_OUT=<json> override the outputs (pre-checks only, from an uncommitted tree; the
#   campaign uses research/gpu-phase12/build and research/gpu-phase12/results/final-binary.json from a committed one).
#   tools/gpu-phase12/build-final.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TK=${GPU_BACKEND_CUDA_HOME:-/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit}
B=${BUILD_DIR:-research/gpu-phase12/build}
P11=research/gpu-phase11/build/gb11
OUT=${FINAL_BINARY_OUT:-research/gpu-phase12/results/final-binary.json}
mkdir -p "$B" "$(dirname "$OUT")"
[ -n "${BUILD_DIR:-}" ] || [ -z "$(git status --porcelain -- src tools config)" ] || { echo "commit the source first" >&2; exit 1; }
[ "$(sha256sum "$P11" | cut -d' ' -f1)" = 2607f2bfa27d8abbf439d00c598341728a372fabc264712bec5822171c9c689c ] || { echo "the accepted Phase 11 binary is missing or changed (rebuild it: verify-acceptance.sh --rebuild)" >&2; exit 1; }
D=$("$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/compat.ts --digest)
tools/gpu-backend/build.sh "$B/gb12" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb12-rebuild" "$D" > /dev/null
cp -f "$B/gb12" "$B/gb12-dev"
GB_EXTRA_DEFINES=-DGB_TEST_PERTURB tools/gpu-backend/build.sh "$B/gb12-perturbed" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb12-stale" stale-digest-for-negative-test > /dev/null
S=$B/kernel-identity; rm -rf "$S"; mkdir -p "$S"
for x in gb12 gb11; do
  case $x in gb12) f="$B/gb12" ;; gb11) f="$P11" ;; esac
  # objcopy rewrites its input in place: it only ever runs on a temporary copy
  cp "$f" "$S/$x.elf"
  objcopy --dump-section .nv_fatbin="$S/$x.fatbin" "$S/$x.elf"
  "$TK/bin/cuobjdump" -sass "$S/$x.elf" | grep -v "^\s*$" > "$S/$x.sass"
  "$TK/bin/cuobjdump" --dump-resource-usage "$S/$x.elf" > "$S/$x.res" 2>&1
done
python3 -I - "$B" "$P11" "$D" "$S" "$(git rev-parse HEAD)" "$("$TK/bin/nvcc" --version | tail -2 | head -1)" "$OUT" <<'PY'
import hashlib, json, os, re, sys, datetime
B, P11, D, S, head, nvcc, out = sys.argv[1:]
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
def resources(f):
    res, fn = {}, None
    for line in open(f):
        m = re.search(r'Function ([^:\s]+):', line)
        if m: fn = m.group(1); continue
        m = re.search(r'REG:(\d+) STACK:(\d+) SHARED:(\d+) LOCAL:(\d+)', line)
        if m and fn: res[fn] = {'reg': int(m.group(1)), 'stack': int(m.group(2)), 'shared': int(m.group(3)), 'local': int(m.group(4))}
    return res
rec = {
  'kind': 'gpu-phase12 final binary',
  't': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
  'sourceCommit': head,
  'binary': {'path': 'research/gpu-phase12/build/gb12', 'sha256': sha(f'{B}/gb12')},
  'compat': {'digest': D},
  'builds': [sha(f'{B}/gb12'), sha(f'{B}/gb12-rebuild')],
  'reproducible': sha(f'{B}/gb12') == sha(f'{B}/gb12-rebuild'),
  'testBinaries': {'dev': sha(f'{B}/gb12-dev'), 'perturbed': sha(f'{B}/gb12-perturbed'), 'stale': sha(f'{B}/gb12-stale')},
  'nvcc': nvcc,
  'kernels': {
    'phase11Binary': {'path': P11, 'sha256': sha(P11)},
    'fatbin': {'gb12': sha(f'{S}/gb12.fatbin'), 'gb11': sha(f'{S}/gb11.fatbin'), 'bytes': {'gb12': os.path.getsize(f'{S}/gb12.fatbin'), 'gb11': os.path.getsize(f'{S}/gb11.fatbin')}},
    'sass': {'gb12': sha(f'{S}/gb12.sass'), 'gb11': sha(f'{S}/gb11.sass'), 'lines': {'gb12': sum(1 for _ in open(f'{S}/gb12.sass')), 'gb11': sum(1 for _ in open(f'{S}/gb11.sass'))}},
    'resources': {'gb12': resources(f'{S}/gb12.res'), 'gb11': resources(f'{S}/gb11.res')},
    'differFromPhase11': sha(f'{S}/gb12.fatbin') != sha(f'{S}/gb11.fatbin'),
    'note': 'the CUDA sources changed (protocol v6: the shared d1Book and poolCore, the D1-pool kernels, the v3 dataset): the device code differs from gb11 by design; every kernel gate is fresh on gb12'
  }
}
if os.path.exists(out): os.chmod(out, 0o644)
open(out, 'w').write(json.dumps(rec, indent=1) + '\n')
os.chmod(out, 0o444)
seals = os.path.join(os.path.dirname(out), 'seals.jsonl')
with open(seals, 'a') as f:
    f.write(json.dumps({'t': rec['t'], 'file': out, 'sha256': sha(out)}) + '\n')
print(json.dumps({x: rec[x] for x in ('binary', 'reproducible')} | {'kernelsDifferFromPhase11': rec['kernels']['differFromPhase11']}))
PY
rm -rf "$S" "$B/gb12-rebuild"
