#!/bin/bash
# MSD1-SD01 handoff ZIP (brief §7): every committed SD01 file (reports, complete ranking, protocol, amendments, adoption,
# inputs, inventory, results incl. full grids/events/streams, charts, evidence), the SD01 tools and tests, the study
# ROADMAP and checkpoint, and A01's DOOR_PINS.json — as committed at COMMIT.
# EXCLUDED (listed in EXCLUSIONS.txt with path, bytes, sha256 and recovery): licensed canonical market data and the door
# files (cited by their pins), the derived daily tables cache/daily/*.csv (regenerable byte-identically by extract.ts),
# the determinism scratch, run caches.
#   tools/multi-security-d1-pool/sd01/bundle.sh <empty scratch dir> <commit>
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=/home/chad/projects/margin-trading
S=research/multi-security-d1-pool
A=$S/security-discovery01
NAME=multi-security-d1-pool-sd01-handoff
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" tools/multi-security-d1-pool/sd01 || { echo "uncommitted SD01 changes"; exit 1; }
git archive --format=tar "$COMMIT" "$A" tools/multi-security-d1-pool/sd01 "$S/ROADMAP.md" "$S/RESEARCH_RECOVERY.md" \
  "$S/data/DOOR_PINS.json" | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name 'data.csv' -o -name '*-D2?.csv' -o -name '.env' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-SD01 handoff — systematic local security discovery (raw-price pullback/recovery ranking; development 2016-01-04 → 2024-12-31 only)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse main) (unchanged by SD01)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/RANKINGS.md (complete numbered ranking) and $A/REPORT.md; charts: $A/charts/INDEX.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (licensed, local or regenerable): path, bytes, sha256 — and how to recover"
  echo "data/<SYM>/data.csv: licensed canonical market data (Alpaca SIP), local only, NOT read or hashed by this bundle."
  echo "Door files (physically bounded D24 prefixes; the only market data SD01 read): path, bytes, sha256 from $A/inputs/DOORS.json:"
  python3 -I -B -c "
import json
d=json.load(open('$A/inputs/DOORS.json'))['doors']
for s,v in sorted(d.items()): print(f\"  {v['doorFile']} {v['bytes']} {v['sha256']}\")"
  echo "  recovery: the first <bytes> bytes of data/<SYM>/data.csv (head -c <bytes> data/<SYM>/data.csv | sha256sum = the pin)"
  echo "Derived daily tables $A/cache/daily/<SYM>.csv (git-ignored; regenerable byte-identically with tools/multi-security-d1-pool/sd01/extract.ts):"
  ( cd "$R" && for f in $A/cache/daily/*.csv; do echo "  $f $(stat -c %s "$f") $(sha256sum "$f" | cut -c1-64)"; done )
  echo "Determinism scratch $A/cache/determinism/ and other cache/ files: regenerable (RUN_COMMANDS.md §2)."
  echo "Recovery: check out $COMMIT, ensure the door files (or rebuild them from the canonical prefixes), run $A/RUN_COMMANDS.md §2–§3."
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite)$|/data/[A-Z]+/data\.csv|-D2[0-9]\.csv|\.env$' && { echo "FORBIDDEN CONTENT"; exit 1; }
for n in 1 2; do
  ( cd "$OUT" && rm -rf "check$n" && mkdir "check$n" && unzip -q "$NAME.zip" -d "check$n" && cd "check$n/$NAME" && \
    sha256sum -c --quiet CHECKSUMS.sha256 && sha256sum -c --quiet "$A/CHECKSUMS.sha256" ) || { echo "CHECKSUM FAILURE (extraction $n)"; exit 1; }
  rm -rf "$OUT/check$n"
done
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64) (checksums verified on two fresh extractions)"
