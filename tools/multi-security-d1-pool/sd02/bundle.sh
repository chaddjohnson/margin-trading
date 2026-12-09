#!/bin/bash
# MSD1-SD02 handoff ZIP (brief §7): every committed SD02 file (reports, complete rankings, candidates, protocol, amendments,
# adoption, inputs incl. the frozen data manifests, compact results, charts, evidence), the SD02 tools and tests, the
# study ROADMAP and checkpoint — as committed at COMMIT.
# EXCLUDED (listed in EXCLUSIONS.txt with path, bytes, sha256 and recovery): licensed canonical market data (cited by their
# snapshot pins), the discovery-vintage market data (minute tails, daily, overlap, minute-check and exploratory JSON),
# the derived daily tables cache/daily/*.csv (regenerable byte-identically), scratch reruns, credentials.
#   tools/multi-security-d1-pool/sd02/bundle.sh <empty scratch dir> <commit>
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=/home/chad/projects/margin-trading
S=research/multi-security-d1-pool
A=$S/security-discovery02
NAME=multi-security-d1-pool-sd02-handoff
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" tools/multi-security-d1-pool/sd02 || { echo "uncommitted SD02 changes"; exit 1; }
git archive --format=tar "$COMMIT" "$A" tools/multi-security-d1-pool/sd02 "$S/ROADMAP.md" "$S/RESEARCH_RECOVERY.md" | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
# compactness: the six lookback-sensitivity full grids stay in Git only (listed in EXCLUSIONS.txt)
XGRIDS=$(cd "$D" && ls $A/results/grid/*-L20-cells.csv.gz $A/results/grid/*-L120-cells.csv.gz)
for g in $XGRIDS; do rm "$D/$g"; done
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name 'data.csv' -o -name '.env' -o -path '*/cache/*' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-SD02 handoff — expanded security discovery and recurring-recovery detection (raw-price discovery, 2016-01-04 → 2026-12-08)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse origin/main) (unchanged by SD02)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/RANKINGS.md (complete rankings), $A/CANDIDATES.md, $A/NEXT.md (Gate D1) and $A/REPORT.md; charts: $A/charts/INDEX.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (licensed, local or regenerable): path, bytes, sha256 — and how to recover"
  echo "data/<SYM>/data.csv: licensed canonical market data (Alpaca SIP), local only; SD02 read the snapshot pins below (never wrote):"
  python3 -I -B -c "
import json
d=json.load(open('$A/inputs/DATA_MANIFEST.json'))
for s,v in sorted(d['minute'].items()): print(f\"  {v['canonicalFile']} first {v['bytes']} bytes sha256 {v['sha256']} (last row {v['lastRowUtc']})\")
print('Discovery vintage (git-ignored; Alpaca SIP; re-downloadable with acquire.py, see RUN_COMMANDS.md):')
for s,v in sorted(d['minute'].items()):
    if v['tailFile']: print(f\"  {v['tailFile']} {v['tailBytes']} {v['tailSha256']}\")
for k in ('daily','overlap'):
    for s,v in sorted(d[k].items()):
        for a in ('raw','split'): print(f\"  {v[a]['file']} {v[a]['bytes']} {v[a]['sha256']}\")
m=json.load(open('$A/inputs/DATA_MANIFEST_MINUTECHECK.json'))
for s,v in sorted(m['files'].items()): print(f\"  {v['file']} {v['bytes']} {v['sha256']}\")"
  echo "Derived daily tables $A/cache/daily/<SYM>.csv (git-ignored; regenerable byte-identically with extract.ts / daily.py):"
  ( cd "$R" && for f in $A/cache/daily/*.csv; do echo "  $f $(stat -c %s "$f") $(sha256sum "$f" | cut -c1-64)"; done )
  echo "Exploratory AM3 evidence: $A/cache/data/v20261209/exploratory/*.json (hashes in $A/results/data/acquisition.jsonl)."
  echo "Lookback-sensitivity full grids (committed in Git at $COMMIT; omitted from the ZIP for size):"
  for g in $XGRIDS; do echo "  $g $(stat -c %s "$R/$g") $(sha256sum "$R/$g" | cut -c1-64)  (git show $COMMIT:$g > <file>)"; done
  echo "Scratch reruns ($A/cache/scratch/): regenerable (RUN_COMMANDS.md)."
  echo "Recovery: check out $COMMIT, restore or re-download the files above (sha256 must match), run $A/RUN_COMMANDS.md §3."
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite)$|/data/[A-Z]+/data\.csv|\.env$|/cache/' && { echo "FORBIDDEN CONTENT"; exit 1; }
for n in 1 2; do
  ( cd "$OUT" && rm -rf "check$n" && mkdir "check$n" && unzip -q "$NAME.zip" -d "check$n" && cd "check$n/$NAME" && \
    sha256sum -c --quiet CHECKSUMS.sha256 && \
    missing=$( { sha256sum -c "$A/CHECKSUMS.sha256" 2>/dev/null || true; } | { grep -v ": OK$" || true; } | sed "s/: FAILED open or read$//" | sort) && \
    [ "$missing" = "$(printf "%s\n" $XGRIDS | sort)" ] ) || { echo "CHECKSUM FAILURE (extraction $n)"; exit 1; }
  rm -rf "$OUT/check$n"
done
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64) (checksums verified on two fresh extractions)"
