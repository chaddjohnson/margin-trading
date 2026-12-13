#!/bin/bash
# MSD1-SD04 AM4 completed handoff ZIP (AM4 brief §5: bundle/multi-security-d1-pool-sd04-am4-handoff.zip). A copy of
# bundle_sd04_am4.sh, unchanged in its exclusions and checks; differences:
#   - the default name and status, and the start-here line pointing to the completed study-root reports;
#   - the identity lines of all three earlier handoff ZIPs (never inside this one, never overwritten: the script refuses
#     when bundle/<name>.zip already exists);
#   - SEALED POINTERS (PROTOCOL.md 1.0.0 §14 "census and scored records (or sealed pointers)"): the per-door round records
#     results/<C>/<round>/*.json.gz, each round's job-records tarball and the per-door replay details results/replay/<fold>/
#     are committed at COMMIT but not copied into the ZIP; SEALED_POINTERS.txt lists each with its bytes and sha256 (equal
#     to its row in results/seals.jsonl where it is sealed), so the ZIP stays below the git host's 100 MB file limit;
#   - a size guard (the ZIP must stay below 95,000,000 bytes to be committed).
#   tools/multi-security-d1-pool/sd04/bundle_sd04_final.sh <empty scratch dir> <commit> [<name> [<status line>]]
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
S=research/multi-security-d1-pool
A=$S/security-discovery04
P=$S/security-discovery03/data/DOOR_PINS.json
NAME=${3:-multi-security-d1-pool-sd04-am4-handoff}
STATUS=${4:-AM4 COMPLETE: the full O1 / Plan A campaign C19 → C21 → C23 → C24, stopped at Gate D3}
MAXZIP=95000000
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
cd "$R"
[ -e "$A/bundle/$NAME.zip" ] && { echo "$A/bundle/$NAME.zip exists: never overwritten"; exit 1; }
mkdir -p "$OUT/$NAME"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" src/multi-security-d1-pool-sd04 tools/multi-security-d1-pool/sd04 || { echo "uncommitted SD04 changes"; exit 1; }
ATT=$(git ls-tree -r --name-only "$COMMIT" -- "$S/results/gpu-attestations" | grep '/sd04-' || true)
git archive --format=tar "$COMMIT" "$A" src/multi-security-d1-pool-sd04 tools/multi-security-d1-pool/sd04 "$S/ROADMAP.md" "$S/RESEARCH_RECOVERY.md" $ATT | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name '*.gb3ds' -o -name 'data.csv' -o -name '.env' -o -path '*/cache/*' \) \
  ! -path "$D/$A/results/C[0-9][0-9]/[ABC]/job-records.tar.zst" -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
# sealed pointers: listed from the committed tree (git ls-tree at COMMIT), hashed from the extracted copy, then removed
{
  echo "Sealed pointers (PROTOCOL.md 1.0.0 §14): committed at $COMMIT on branch $(git rev-parse --abbrev-ref HEAD), not copied into this ZIP."
  echo "Each line: path, bytes, sha256 (of the committed file; a sealed record's sha256 equals its row in $A/results/seals.jsonl)."
  echo "Recover: git show $COMMIT:<path> > <file> (the .json.gz records are gzip JSON in the store encoding; the tarballs hold each round's raw job records)."
  git ls-tree -r --name-only "$COMMIT" -- "$A/results" | grep -E "^$A/results/(C[0-9]{2}/[ABC]/|replay/C[0-9]{2}/)" | while read -r f; do
    echo "$f $(stat -c %s "$D/$f") $(sha256sum "$D/$f" | cut -c1-64)"
  done
} > "$D/SEALED_POINTERS.txt"
python3 -I -B - "$D" "$A" <<'PY'
import json, sys
d, a = sys.argv[1], sys.argv[2]
seals = {}
for l in open(f'{d}/{a}/results/seals.jsonl'):
    r = json.loads(l)
    f = r.get('file') or r.get('path')
    if f and r.get('sha256'): seals[f] = r['sha256']
bad = 0; n = 0; sealed = 0
for l in open(f'{d}/SEALED_POINTERS.txt').read().splitlines()[3:]:
    f, b, h = l.split(' ')
    n += 1
    if f in seals:
        sealed += 1
        if seals[f] != h: bad += 1; print('SEAL MISMATCH', f)
print(f'sealed pointers: {n} files, {sealed} with a seal row, {bad} mismatches')
sys.exit(1 if bad else 0)
PY
grep -E "^$A/results/" "$D/SEALED_POINTERS.txt" | cut -d' ' -f1 | while read -r f; do rm -f "$D/$f"; done
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name '*.gb3ds' -o -name 'data.csv' -o -name '.env' -o -path '*/cache/*' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-SD04 handoff — exhaustive progressive shared-capital screening ($STATUS)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse origin/main) (an ancestor; unchanged by SD04)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/REPORT.md (with $A/TABLES.md), $A/RANKINGS.md, $A/POOL_BANKS.md, $A/VERIFY.md, $A/DATA_BOUNDARY_AUDIT.md, $A/NEXT.md (SD05 / A05 / A06 proposals only), $A/AMENDMENTS.md, $A/RUN_COMMANDS.md; machine-readable: $A/analysis/; sealed round records by pointer: SEALED_POINTERS.txt. Earlier STOP reports are unchanged history: $A/stop-original/, $A/continuation-o1/, $A/continuation-am4/"
  for z in multi-security-d1-pool-sd04-handoff multi-security-d1-pool-sd04-continuation-o1-handoff multi-security-d1-pool-sd04-am4-stop-handoff; do
    echo "earlier handoff (preserved, not inside this ZIP): $A/bundle/$z.zip sha256 $(sha256sum "$A/bundle/$z.zip" | cut -c1-64)"
  done
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (licensed, local or regenerable): path, bytes, sha256 — and how to recover"
  echo "Canonical market data data/<SYM>/data.csv (licensed, local only). SD04 reads only SD03's pinned byte-prefix training doors (git-ignored, under research/multi-security-d1-pool/security-discovery03/cache/doors; regenerable with tools/multi-security-d1-pool/sd03/data.ts; each must match its pin in $P). Pins of every symbol-door SD04 opened (from $A/results/doors.jsonl; last rows stamped in UTC, see $A/DATA_BOUNDARY_AUDIT.md):"
  python3 -I -B -c "
import json
d=json.load(open('$P'))
read={}
for l in open('$A/results/doors.jsonl'):
    r=json.loads(l)
    for s in r['symbols']: read.setdefault(r['door'],set()).add(s)
for k in sorted(read):
    for s in sorted(read[k]):
        x=d['symbols'][s]['doors'][k]
        print(f\"  {s} {k}: first {x['bytes']} bytes of data/{s}/data.csv sha256 {x['sha256']} (last row {x['lastRowUtc']})\")"
  echo "SD04 superset datasets (git-ignored; rebuilt by the official session from the doors above, dataset hash recorded in each attestation; removed after each job, actions in $A/storage/DATASET_ACTIONS.jsonl):"
  for f in "$A"/cache/datasets/*/*.gb3ds; do [ -f "$f" ] && echo "  $f $(stat -c %s "$f") $(sha256sum "$f" | cut -c1-64)"; done
  echo "Compressed job archives (git-ignored; restore: zstd -d -o <archive> <archive>.zst; actions in $A/storage/JOB_ACTIONS.jsonl):"
  python3 -I -B -c "
import json
for l in open('$A/storage/JOB_ACTIONS.jsonl'):
    r=json.loads(l)
    if r.get('action')=='zstd': print(f\"  {r['zst']} {r['zstBytes']} {r['zstSha256']} (original {r['bytes']} {r['sha256']})\")"
  echo "Other git-ignored local state: $A/cache/jobs/*/ (job state: owner, lock, progress, runs), $A/results/jobs/ (job events, receipts, telemetry; committed per round as results/<C>/<round>/job-records.tar.zst, see SEALED_POINTERS.txt), $A/logs/; credentials (.env) never included."
  echo "Recovery: check out $COMMIT, regenerate the doors (SD03 data.ts pins; hashes must match), restore archives with zstd -d, then follow $A/RUN_COMMANDS.md."
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite|gb3ds)$|/data/[A-Z]+/data\.csv|\.env$|/cache/' && { echo "FORBIDDEN CONTENT"; exit 1; }
SIZE=$(stat -c %s "$OUT/$NAME.zip")
[ "$SIZE" -lt "$MAXZIP" ] || { echo "ZIP $SIZE bytes ≥ $MAXZIP: too large to commit"; exit 1; }
for n in 1 2; do
  ( cd "$OUT" && rm -rf "check$n" && mkdir "check$n" && unzip -q "$NAME.zip" -d "check$n" && cd "check$n/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 ) || { echo "CHECKSUM FAILURE (extraction $n)"; exit 1; }
  rm -rf "$OUT/check$n"
done
echo "ZIP $OUT/$NAME.zip $SIZE $(sha256sum "$OUT/$NAME.zip" | cut -c1-64) files $(wc -l < "$D/CHECKSUMS.sha256") pointers $(($(wc -l < "$D/SEALED_POINTERS.txt") - 3)) (checksums verified on two fresh extractions)"
