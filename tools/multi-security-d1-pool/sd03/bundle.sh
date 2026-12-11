#!/bin/bash
# MSD1-SD03 handoff ZIP (brief §5–§6): every committed SD03 file (summary, report, rankings, next/proposal, protocol,
# amendments, adoption, verify, data boundary audit, run commands, data pins, liquidity, freeze, pilot, sizing, ledger,
# storage actions, evidence), the SD03 code, tools and tests, the pilot attestations, the study ROADMAP and checkpoint — as
# committed at COMMIT, with a SHA-256 manifest verified on two fresh extractions.
# EXCLUDED (EXCLUSIONS.txt: path, bytes, sha256, recovery): licensed canonical market data and the git-ignored door
# prefixes (cited by their pins), the compressed job archives, datasets, logs and credentials.
#   tools/multi-security-d1-pool/sd03/bundle.sh <empty scratch dir> <commit> [<name> [<status line>]]
# (the continuation passes a versioned name so that every earlier handoff ZIP is preserved)
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=/home/chad/projects/margin-trading
S=research/multi-security-d1-pool
A=$S/security-discovery03
NAME=${3:-multi-security-d1-pool-sd03-handoff}
STATUS=${4:-STOPPED at the frozen sizing gate with a proposal}
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" src/multi-security-d1-pool-sd03 tools/multi-security-d1-pool/sd03 || { echo "uncommitted SD03 changes"; exit 1; }
ATT=$(git ls-tree -r --name-only "$COMMIT" -- "$S/results/gpu-attestations" | grep '/sd03-' || true)
git archive --format=tar "$COMMIT" "$A" src/multi-security-d1-pool-sd03 tools/multi-security-d1-pool/sd03 "$S/ROADMAP.md" "$S/RESEARCH_RECOVERY.md" $ATT | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name 'data.csv' -o -name '.env' -o -path '*/cache/*' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-SD03 handoff — comparable standalone D1 optimization of the non-technology universe ($STATUS)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse origin/main) (merged; unchanged by SD03)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/NEXT.md (the owner's decision / Gate D2), $A/REPORT.md, $A/RANKINGS.md, $A/VERIFY.md, $A/PROTOCOL.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (licensed, local or regenerable): path, bytes, sha256 — and how to recover"
  echo "Canonical market data data/<SYM>/data.csv (licensed, local only); SD03 reads only the byte-prefix doors below (git-ignored, regenerable with tools/multi-security-d1-pool/sd03/data.ts pins; each must match its pin):"
  python3 -I -B -c "
import json
d=json.load(open('$A/data/DOOR_PINS.json'))
for s,v in d['symbols'].items():
    for k,x in v['doors'].items(): print(f\"  {s} {k}: first {x['bytes']} bytes of data/{s}/data.csv sha256 {x['sha256']} (last row {x['lastRowUtc']})\")"
  echo "Compressed job archives (git-ignored; restore: zstd -d -o <archive> <archive>.zst):"
  python3 -I -B -c "
import json
for l in open('$A/storage/JOB_ACTIONS.jsonl'):
    r=json.loads(l); print(f\"  {r['zst']} {r['zstBytes']} {r['zstSha256']} (original {r['bytes']} {r['sha256']})\")"
  echo "Other git-ignored local state: $A/cache/ (doors, datasets, job state, logs *.log.txt) — regenerable or listed above; credentials (.env) never included."
  echo "Recovery: check out $COMMIT, regenerate the doors (data.ts pins; hashes must match), restore archives with zstd -d, then follow $A/RUN_COMMANDS.md."
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite)$|/data/[A-Z]+/data\.csv|\.env$|/cache/' && { echo "FORBIDDEN CONTENT"; exit 1; }
for n in 1 2; do
  ( cd "$OUT" && rm -rf "check$n" && mkdir "check$n" && unzip -q "$NAME.zip" -d "check$n" && cd "check$n/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 ) || { echo "CHECKSUM FAILURE (extraction $n)"; exit 1; }
  rm -rf "$OUT/check$n"
done
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64) (checksums verified on two fresh extractions)"
