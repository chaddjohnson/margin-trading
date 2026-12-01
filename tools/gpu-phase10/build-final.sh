#!/usr/bin/env bash
# gpu-phase10 (PROTOCOL.md §6 gate B1): builds the FINAL evaluator binary from the committed tree and seals
# results/final-binary.json (a copy of tools/gpu-phase7/build-final.sh with this study's namespace) —
#   - research/gpu-phase10/build/gb10 with the tree's compatibility digest, built twice (reproducible: equal sha256);
#   - gb10-dev (the same binary; the dev role enables test hooks at run time), gb10-perturbed (GB_TEST_PERTURB, the
#     negative tests' wrong kernel) and gb10-stale (another digest, the negative tests' stale build);
#   - the kernels versus the binary of the record in force, GPU Phase 9's research/gpu-phase9/build/gb9 (sha256
#     36dcc251…): the device code section (.nv_fatbin) and its SASS are compared and RECORDED — they are expected to DIFFER
#     (Phase 10 changes the CUDA sources: protocol v4, the T1V threshold, the per-book principal-loss outputs); the
#     evidence of the new kernels is this campaign's fresh parity, sanitizer and reliability runs, not an identity.
#   tools/gpu-phase10/build-final.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TK=${GPU_BACKEND_CUDA_HOME:-/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit}
B=research/gpu-phase10/build
P7=research/gpu-phase9/build/gb9
mkdir -p "$B" research/gpu-phase10/results
[ -z "$(git status --porcelain -- src tools config)" ] || { echo "commit the source first" >&2; exit 1; }
[ "$(sha256sum "$P7" | cut -d' ' -f1)" = 36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa ] || { echo "the accepted Phase 9 binary changed" >&2; exit 1; }
D=$("$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/compat.ts --digest)
tools/gpu-backend/build.sh "$B/gb10" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb10-rebuild" "$D" > /dev/null
cp -f "$B/gb10" "$B/gb10-dev"
GB_EXTRA_DEFINES=-DGB_TEST_PERTURB tools/gpu-backend/build.sh "$B/gb10-perturbed" "$D" > /dev/null
tools/gpu-backend/build.sh "$B/gb10-stale" stale-digest-for-negative-test > /dev/null
S=research/gpu-phase10/cache/kernel-identity; rm -rf "$S"; mkdir -p "$S"
for x in gb10 gb9; do
  case $x in gb10) f="$B/gb10" ;; gb9) f="$P7" ;; esac
  # objcopy rewrites its input in place: it only ever runs on a temporary copy
  cp "$f" "$S/$x.elf"
  objcopy --dump-section .nv_fatbin="$S/$x.fatbin" "$S/$x.elf"
  "$TK/bin/cuobjdump" -sass "$S/$x.elf" | grep -v "^\s*$" > "$S/$x.sass"
done
python3 -I - "$B" "$P7" "$D" "$S" "$(git rev-parse HEAD)" "$("$TK/bin/nvcc" --version | tail -2 | head -1)" <<'PY'
import hashlib, json, os, sys, datetime
B, P7, D, S, head, nvcc = sys.argv[1:]
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
rec = {
  'kind': 'gpu-phase10 final binary',
  't': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
  'sourceCommit': head,
  'binary': {'path': f'{B}/gb10', 'sha256': sha(f'{B}/gb10')},
  'compat': {'digest': D},
  'builds': [sha(f'{B}/gb10'), sha(f'{B}/gb10-rebuild')],
  'reproducible': sha(f'{B}/gb10') == sha(f'{B}/gb10-rebuild'),
  'testBinaries': {'dev': sha(f'{B}/gb10-dev'), 'perturbed': sha(f'{B}/gb10-perturbed'), 'stale': sha(f'{B}/gb10-stale')},
  'nvcc': nvcc,
  'kernels': {
    'phase9Binary': {'path': P7, 'sha256': sha(P7)},
    'fatbin': {'gb10': sha(f'{S}/gb10.fatbin'), 'gb9': sha(f'{S}/gb9.fatbin'), 'bytes': os.path.getsize(f'{S}/gb10.fatbin')},
    'fatbinIdenticalToPhase9': sha(f'{S}/gb10.fatbin') == sha(f'{S}/gb9.fatbin'),
    'sass': {'gb10': sha(f'{S}/gb10.sass'), 'gb9': sha(f'{S}/gb9.sass'), 'lines': sum(1 for _ in open(f'{S}/gb10.sass'))},
    'sassIdenticalToPhase9': sha(f'{S}/gb10.sass') == sha(f'{S}/gb9.sass'),
    'expectedToDiffer': 'the CUDA sources changed (protocol v4: T1V, per-book principal loss)'
  }
}
out = 'research/gpu-phase10/results/final-binary.json'
if os.path.exists(out): os.chmod(out, 0o644)
open(out, 'w').write(json.dumps(rec, indent=1) + '\n')
os.chmod(out, 0o444)
with open('research/gpu-phase10/results/seals.jsonl', 'a') as f:
    f.write(json.dumps({'t': rec['t'], 'file': out, 'sha256': sha(out)}) + '\n')
k = rec['kernels']
print(json.dumps({x: rec[x] for x in ('binary', 'reproducible')} | {'kernelsIdenticalToPhase9': k['fatbinIdenticalToPhase9'] and k['sassIdenticalToPhase9']}))
PY
rm -rf "$S" "$B/gb10-rebuild"
