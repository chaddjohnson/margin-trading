#!/bin/bash
# D1 emergency GPU integration — the handoff ZIP (brief §9): reports, the acceptance study's protocol / decision records /
# sealed evidence (without large raw outputs, logs or caches), the source of the new modules and the source DIFF of every
# changed file against the starting main, the acceptance record, test and parity evidence, manifests and commands, with
# a SHA-256 manifest (CHECKSUMS.sha256) verified from a fresh extraction. No secrets, no market data, no binaries.
#   docs/integrations/2026-12-03-d1-emergency-gpu/scripts/bundle.sh <empty scratch dir> <commit> <out zip>
set -euo pipefail
OUT=$1; COMMIT=$2; ZIP=$3
BASE=9a73a4ec75891d73dcc61b55647b76cfc1f34d5d
NAME=d1-emergency-gpu-integration-handoff
R=$(cd "$(dirname "$0")/../../../.." && pwd)
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
D="$OUT/$NAME"
# the committed files of the integration's own namespaces at COMMIT
git archive --format=tar "$COMMIT" docs/integrations/2026-12-03-d1-emergency-gpu research/gpu-phase11 src/d1-emergency \
  src/gpu-phase11 tools/gpu-phase11 docs/gpu config/gpu-backend config/market-data/vintages.json | tar -x -C "$D"
# large or regenerable parts stay out (listed in EXCLUSIONS.txt): restored archives and edge-subject configs are local
# caches or multi-MB copies of sealed Assignment 3 records
mkdir -p "$D/source-diff"
git diff "$BASE" "$COMMIT" -- src/gpu-backend tools/gpu-backend src/gdx-emergency-overlay src/d1-emergency \
  docs/research config .gitignore > "$D/source-diff/diff-vs-main-9a73a4ec.patch"
git diff --stat "$BASE" "$COMMIT" > "$D/source-diff/stat-vs-main-9a73a4ec.txt"
{
  echo "D1 emergency protection — CPU/CUDA integration, GPU Phase 11 acceptance"
  echo "built: $(date -u +%FT%TZ)"
  echo "commit: $COMMIT"
  echo "base main: $BASE"
  echo "remote main: $(git ls-remote origin refs/heads/main 2>/dev/null | cut -f1 || true)"
  echo "acceptance record sha256: $(git show "$COMMIT":config/gpu-backend/acceptance.json | sha256sum | cut -c1-64)"
  echo "start here: docs/integrations/2026-12-03-d1-emergency-gpu/REPORT.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded (large, local, regenerable or licensed): path — why"
  echo "data/<SYM>/data.csv — canonical market data (local; vintages in config/market-data/vintages.json)"
  echo "research/gpu-phase11/build/gb11 — the accepted binary (git-ignored; rebuilt reproducibly: tools/gpu-backend/verify-acceptance.sh --rebuild)"
  echo "research/gpu-phase11/cache/ — job archives, datasets, restored Assignment 3 archives (git-ignored)"
  echo "research/gpu-phase11/results/raw-large/, results/logs/ — key maps and unit logs (git-ignored)"
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$ZIP" "$NAME" )
unzip -tq "$ZIP"
( cd "$OUT" && rm -rf check && mkdir check && unzip -q "$ZIP" -d check && cd "check/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 )
rm -rf "$OUT/check"
echo "ZIP $ZIP $(stat -c %s "$ZIP") $(sha256sum "$ZIP" | cut -c1-64) files $(unzip -Z1 "$ZIP" | grep -vc '/$')"
