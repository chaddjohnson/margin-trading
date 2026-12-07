#!/usr/bin/env bash
# gpu-phase14 (PROTOCOL.md gate B1): builds the FINAL evaluator binary from the committed tree and seals
# results/final-binary.json (adapted from tools/gpu-phase13/build-final.sh) —
#   - research/gpu-phase14/build/gb14 with the tree's compatibility digest, built twice (reproducible: equal sha256);
#   - gb14-dev (the same binary; the dev role enables test hooks at run time), gb14-perturbed (GB_TEST_PERTURB, the
#     negative tests' wrong kernel: the shared d1Book, hence every topology's D1 books) and gb14-stale (another digest,
#     the negative tests' stale build);
#   - the device code of the binary in force, GPU Phase 13's research/gpu-phase13/build/gb13 (sha256 376a4dc5…, rebuilt
#     reproducibly by verify-acceptance.sh --rebuild), recorded beside gb14's: the CUDA sources CHANGED in this study
#     (protocol v8: the post-cap cooldown in the shared poolCore, the pool structs, the server's cooldown admission), so the
#     device code differs by design
#     and every kernel, parity, optimizer, sanitizer and reliability gate is fresh on gb14; per-kernel resources
#     (registers, stack, local memory) of both binaries are recorded (cuobjdump --dump-resource-usage).
#   BUILD_DIR=<dir> FINAL_BINARY_OUT=<json> override the outputs (pre-checks only, from an uncommitted tree; the
#   campaign uses research/gpu-phase14/build and research/gpu-phase14/results/final-binary.json from a committed one).
#   tools/gpu-phase14/build-final.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TK=${GPU_BACKEND_CUDA_HOME:-/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit}
B=${BUILD_DIR:-research/gpu-phase14/build}
P11=research/gpu-phase13/build/gb13
OUT=${FINAL_BINARY_OUT:-research/gpu-phase14/results/final-binary.json}
mkdir -p "$B" "$(dirname "$OUT")"
[ -n "${BUILD_DIR:-}" ] || [ -z "$(git status --porcelain -- src tools config)" ] || { echo "commit the source first" >&2; exit 1; }
[ "$(sha256sum "$P11" | cut -d' ' -f1)" = 376a4dc559b86f922d11bff3fe26d83a554eba2cd6ad019c3c4dbaf48dcca7ce ] || { echo "the accepted Phase 13 binary is missing or changed (rebuild it: verify-acceptance.sh --rebuild)" >&2; exit 1; }
D=$("$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/compat.ts --digest)
tools/gpu-backend/build.sh "$B/gb14" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb14-rebuild" "$D" > /dev/null
cp -f "$B/gb14" "$B/gb14-dev"
GB_EXTRA_DEFINES=-DGB_TEST_PERTURB tools/gpu-backend/build.sh "$B/gb14-perturbed" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb14-stale" stale-digest-for-negative-test > /dev/null
S=$B/kernel-identity; rm -rf "$S"; mkdir -p "$S"
for x in gb14 gb13; do
  case $x in gb14) f="$B/gb14" ;; gb13) f="$P11" ;; esac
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
  'kind': 'gpu-phase14 final binary',
  't': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
  'sourceCommit': head,
  'binary': {'path': 'research/gpu-phase14/build/gb14', 'sha256': sha(f'{B}/gb14')},
  'compat': {'digest': D},
  'builds': [sha(f'{B}/gb14'), sha(f'{B}/gb14-rebuild')],
  'reproducible': sha(f'{B}/gb14') == sha(f'{B}/gb14-rebuild'),
  'testBinaries': {'dev': sha(f'{B}/gb14-dev'), 'perturbed': sha(f'{B}/gb14-perturbed'), 'stale': sha(f'{B}/gb14-stale')},
  'nvcc': nvcc,
  'kernels': {
    'phase13Binary': {'path': P11, 'sha256': sha(P11)},
    'fatbin': {'gb14': sha(f'{S}/gb14.fatbin'), 'gb13': sha(f'{S}/gb13.fatbin'), 'bytes': {'gb14': os.path.getsize(f'{S}/gb14.fatbin'), 'gb13': os.path.getsize(f'{S}/gb13.fatbin')}},
    'sass': {'gb14': sha(f'{S}/gb14.sass'), 'gb13': sha(f'{S}/gb13.sass'), 'lines': {'gb14': sum(1 for _ in open(f'{S}/gb14.sass')), 'gb13': sum(1 for _ in open(f'{S}/gb13.sass'))}},
    'resources': {'gb14': resources(f'{S}/gb14.res'), 'gb13': resources(f'{S}/gb13.res')},
    'differFromPhase13': sha(f'{S}/gb14.fatbin') != sha(f'{S}/gb13.fatbin'),
    'note': 'the CUDA sources changed (protocol v8: the post-cap cooldown in the shared poolCore allocator, the pool structs, the cooldown admission): the device code differs from gb13 by design; every kernel gate is fresh on gb14'
  }
}
if os.path.exists(out): os.chmod(out, 0o644)
open(out, 'w').write(json.dumps(rec, indent=1) + '\n')
os.chmod(out, 0o444)
seals = os.path.join(os.path.dirname(out), 'seals.jsonl')
with open(seals, 'a') as f:
    f.write(json.dumps({'t': rec['t'], 'file': out, 'sha256': sha(out)}) + '\n')
print(json.dumps({x: rec[x] for x in ('binary', 'reproducible')} | {'kernelsDifferFromPhase12': rec['kernels']['differFromPhase13']}))
PY
rm -rf "$S" "$B/gb14-rebuild"
