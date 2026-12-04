#!/bin/bash
# GPU Phase 12 handoff ZIP: the committed tree of <commit> (docs, the study's protocol / amendments / results, the changed
# sources and tools), the source diff against the base, the acceptance pin, START_HERE.md and a checksum manifest,
# verified from a fresh extraction. Excludes credentials, market data, binaries and the large raw archives (those are
# retained locally; see REPORT.md §8). From the repository root:
#   docs/integrations/2026-12-04-gpu-d1-pools/scripts/build-handoff.sh <commit> <zip path> <pin json> <scratch dir>
set -euo pipefail
C=$1
ZIP=$2
PIN=$3
SCR=$4
BASE=53568e1e3d61a0a12e59629427c7459dfb958c31
NAME=$(basename "$ZIP" .zip)
[ ! -e "$ZIP" ] || { echo "build-handoff: $ZIP exists" >&2; exit 2; }
STAGE="$SCR/$NAME"
rm -rf "$STAGE" "$SCR/verify-$NAME"
mkdir -p "$STAGE/repo"
git archive "$C" \
  docs/integrations/2026-12-04-gpu-d1-pools research/gpu-phase12 \
  docs/gpu config/gpu-backend/acceptance.json config/gpu-backend/entrypoints.json \
  src/d1-pools src/d1-emergency src/gpu-backend src/gpu-phase12 tools/gpu-phase12 tools/gpu-backend \
  CLAUDE.md docs/research/ROADMAP.md | tar -x -C "$STAGE/repo"
git diff "$BASE" "$C" -- src config tools docs/gpu CLAUDE.md docs/research/ROADMAP.md .gitignore > "$STAGE/source-diff-${BASE:0:8}..${C:0:8}.patch"
git diff --stat "$BASE" "$C" > "$STAGE/diffstat-${BASE:0:8}..${C:0:8}.txt"
git log --format='%H %s' "$BASE..$C" > "$STAGE/commits-${BASE:0:8}..${C:0:8}.txt"
mkdir -p "$STAGE/acceptance-pin"
cp "$PIN" "$STAGE/acceptance-pin/"
cp "$STAGE/repo/docs/integrations/2026-12-04-gpu-d1-pools/START_HERE.md" "$STAGE/START_HERE.md"
# no binaries, market data or credentials
if find "$STAGE" -type f \( -name '*.gb2ds' -o -name '*.gb3ds' -o -name '*.sqlite' -o -name '*.zst' -o -name 'gb1[0-9]*' -o -name '*.csv' -o -name '.env*' -o -name '*credential*' \) | grep -q .; then
  echo "build-handoff: excluded file types present" >&2
  find "$STAGE" -type f \( -name '*.gb2ds' -o -name '*.gb3ds' -o -name '*.sqlite' -o -name '*.zst' -o -name 'gb1[0-9]*' -o -name '*.csv' -o -name '.env*' -o -name '*credential*' \) >&2
  exit 3
fi
(cd "$STAGE" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256)
(cd "$SCR" && zip -q -r -X "$ZIP" "$NAME")
mkdir -p "$SCR/verify-$NAME"
unzip -q "$ZIP" -d "$SCR/verify-$NAME"
(cd "$SCR/verify-$NAME/$NAME" && sha256sum --quiet -c CHECKSUMS.sha256)
n1=$(cd "$STAGE" && find . -type f | wc -l)
n2=$(cd "$SCR/verify-$NAME/$NAME" && find . -type f | wc -l)
[ "$n1" = "$n2" ] || { echo "build-handoff: file count $n1 != $n2" >&2; exit 4; }
echo "files: $n1 (checksums verified from a fresh extraction)"
echo "zip: $ZIP $(stat -c %s "$ZIP") bytes, sha256 $(sha256sum "$ZIP" | cut -d' ' -f1)"
rm -rf "$STAGE" "$SCR/verify-$NAME"
