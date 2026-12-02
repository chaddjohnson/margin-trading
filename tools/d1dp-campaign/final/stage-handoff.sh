#!/bin/bash
# Assignment 4 STAGE handoff ZIP (brief §8: "a ZIP handoff after each completed job/stage"), on build-handoff.sh's
# conventions: committed files only, the remote-verified HEAD, IDENTITY.txt, SHA256SUMS.txt over every member, zip -T,
# checksums re-verified after extraction, no market data / databases / binaries / credentials. Interim ZIPs are kept.
#   tools/d1dp-campaign/final/stage-handoff.sh <stage> <remote-verified commit> <summary line> <repo path>...
set -euo pipefail
cd /home/chad/projects/margin-trading
STAGE=$1; REMOTE_HEAD=$2; SUMMARY=$3; shift 3
OUT=${HANDOFF_OUT:-$HOME/Downloads}
NAME=d1-downside-protection-assignment-04-$STAGE-$(date -u +%Y-%m-%d)
HEAD_SHA=$(git rev-parse HEAD)
[ "$REMOTE_HEAD" = "$HEAD_SHA" ] || { echo "HEAD $HEAD_SHA is not the remote-verified commit $REMOTE_HEAD"; exit 1; }
C=research/d1-downside-protection-campaign
mkdir -p $C/cache/handoff
S=$(mktemp -d $C/cache/handoff/stage-XXXX); B="$S/$NAME"; mkdir -p "$B"
for f in "$@"; do
  case "$f" in data/*|*.sqlite|*.zst|*.csv.zst|.env*) echo "refused: $f"; exit 1;; esac
  if [ -d "$f" ]; then mkdir -p "$B/$f" && cp -r "$f/." "$B/$f/"; else mkdir -p "$B/$(dirname "$f")" && cp "$f" "$B/$f"; fi
done
{
  echo "D1 downside protection — Assignment 4 stage handoff: $STAGE"
  echo "Built $(date -u +%Y-%m-%dT%H:%M:%SZ) from commit $HEAD_SHA (= origin/research/d1-downside-protection, verified)."
  echo "$SUMMARY"
  echo "Every member's sha256 is in SHA256SUMS.txt. Paths are repository-relative."
} > "$B/IDENTITY.txt"
( cd "$B" && find . -type f ! -name SHA256SUMS.txt | sort | xargs sha256sum > SHA256SUMS.txt )
( cd "$S" && zip -qr -X "$NAME.zip" "$NAME" && zip -T "$NAME.zip" > /dev/null && unzip -tq "$NAME.zip" > /dev/null )
mkdir -p "$S/x" && ( cd "$S/x" && unzip -q "../$NAME.zip" && cd "$NAME" && sha256sum -c --quiet SHA256SUMS.txt )
mkdir -p "$OUT" && cp "$S/$NAME.zip" "$OUT/$NAME.zip"
echo "{\"stage\":\"$STAGE\",\"zip\":\"$OUT/$NAME.zip\",\"bytes\":$(stat -c %s "$OUT/$NAME.zip"),\"sha256\":\"$(sha256sum "$OUT/$NAME.zip" | cut -d' ' -f1)\",\"files\":$(wc -l < "$B/SHA256SUMS.txt"),\"commit\":\"$HEAD_SHA\",\"t\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}" | tee -a $C/results/bundles/A4-STAGE-HANDOFFS.jsonl
rm -rf "$S"
