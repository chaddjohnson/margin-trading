#!/bin/bash
# N/emergency integration — builds the self-contained handoff ZIP from a COMMITTED revision (git archive; nothing is
# read from a working tree except the generated status files given on the command line), with MANIFEST.json and
# CHECKSUMS.sha256 inside, then verifies it from a fresh extraction. No market data, credentials, caches or binaries.
#   tools/n-emergency/bundle.sh <commit> <out zip> <staging dir (empty or absent)> [extra file …]
set -euo pipefail
COMMIT=$(git rev-parse --verify "${1:?commit}^{commit}")
OUT=${2:?out zip}
STAGE=${3:?staging dir}
shift 3
TOP=n-emergency-integration-handoff-2026-12-03
[ -e "$OUT" ] && { echo "exists: $OUT" >&2; exit 1; }
[ -e "$STAGE" ] && [ -n "$(ls -A "$STAGE")" ] && { echo "staging not empty: $STAGE" >&2; exit 1; }
mkdir -p "$STAGE/$TOP"
D="$STAGE/$TOP"
git archive "$COMMIT" docs/integrations/2026-12-03-n-emergency | tar -x -C "$D"
mv "$D/docs/integrations/2026-12-03-n-emergency" "$D/integration" && rm -r "$D/docs"
cp "$D/integration/HANDOFF_START_HERE.md" "$D/START_HERE.md"
git archive --prefix=source/ "$COMMIT" src/gdx-emergency-overlay tools/n-emergency tools/manual-eval/pooled.ts \
  apps/strategy-lab/runner/portfolio-bridge.ts apps/strategy-lab/runner/portfolio-catalog.ts apps/strategy-lab/runner/portfolio-ledgers.ts \
  apps/strategy-lab/shared/portfolio.ts apps/strategy-lab/src/components/PortfolioView.tsx apps/strategy-lab/tests/portfolio-emergency.test.ts \
  apps/strategy-lab/tests/portfolio-catalog.test.ts apps/strategy-lab/tests/portfolio-parity.test.ts apps/strategy-lab/e2e/portfolios.spec.ts \
  docs/gpu/FEATURE_MATRIX.md docs/strategy-lab/POOLED_CANDIDATES.md | tar -x -C "$D"
git archive --prefix=study-reference/ "$COMMIT" research/d1-gdx-emergency-protection/README.md research/d1-gdx-emergency-protection/PROTOCOL.md \
  research/d1-gdx-emergency-protection/BASELINE_AND_MECHANISM_SPEC.md research/d1-gdx-emergency-protection/AMENDMENTS.md \
  research/d1-gdx-emergency-protection/VERIFICATION.md research/d1-gdx-emergency-protection/LIMITATIONS_AND_CONCLUSION.md \
  research/d1-gdx-emergency-protection/reports/FINAL_REPORT.md research/d1-gdx-emergency-protection/results/seals.jsonl | tar -x -C "$D"
mkdir -p "$D/diffs"
git diff --no-color ef0014bcb7308435e6e3a730dff18c290e193def "$COMMIT" -- . ':!research/d1-gdx-emergency-protection' \
  ':!src/d1-gdx-emergency-protection' ':!tools/d1-gdx-emergency-protection' ':!docs/integrations' > "$D/diffs/integration-vs-main-ef0014bc.patch"
git diff --no-color --stat ef0014bcb7308435e6e3a730dff18c290e193def "$COMMIT" > "$D/diffs/all-changes-vs-main-ef0014bc.stat.txt"
{ echo "# files the merge of research/d1-gdx-emergency-protection (d6d4a7cc) added, unchanged (mode, blob, path)";
  git ls-tree -r d6d4a7cc157fa620191b82fc241619a22021c29f -- research/d1-gdx-emergency-protection src/d1-gdx-emergency-protection tools/d1-gdx-emergency-protection; } > "$D/diffs/study-merge-files.txt"
for f in "$@"; do cp "$f" "$D/"; done
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 ! -name MANIFEST.json -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
python3 -I - "$D" "$COMMIT" <<'PY'
import json, os, sys, hashlib
d, commit = sys.argv[1:]
files = []
for line in open(os.path.join(d, 'CHECKSUMS.sha256')):
    h, p = line.rstrip('\n').split('  ', 1)
    files.append({'path': p[2:], 'sha256': h, 'bytes': os.path.getsize(os.path.join(d, p))})
json.dump({'kind': 'n-emergency integration handoff', 'commit': commit, 'files': len(files), 'bytes': sum(f['bytes'] for f in files), 'contents': files,
           'excluded': 'market data, credentials (the Strategy Lab token), node_modules, caches, binaries, the study detail bundles (recovered details for BASE and the selected row are in integration/evidence/reference-details)'},
          open(os.path.join(d, 'MANIFEST.json'), 'w'), indent=1)
PY
( cd "$STAGE" && python3 -I -c "
import zipfile, os, sys
top = sys.argv[1]; out = sys.argv[2]
with zipfile.ZipFile(out, 'x', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for root, dirs, fs in os.walk(top):
        dirs.sort()
        for f in sorted(fs):
            p = os.path.join(root, f); z.write(p, p)
" "$TOP" "$OUT" )
echo "$OUT"
