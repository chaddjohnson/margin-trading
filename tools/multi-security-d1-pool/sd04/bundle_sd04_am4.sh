#!/bin/bash
# MSD1-SD04 AM4 handoff ZIP (AM4 brief §5; a copy of bundle_sd04_o1.sh, unchanged in its exclusions and checks;
# differences: the default name and status, the start-here line pointing to continuation-am4/, and the identity lines of
# both earlier handoff ZIPs, which are never inside this one and never overwritten). Every committed
# SD04 file (summary, report, rankings, pool banks, next, protocol, amendments, adoption, verify, data boundary audit,
# reporting errata, run commands, freeze, pilot, sizing, amendments, ledger, door log, storage actions, analysis, errata,
# evidence), the SD04 code, tools and tests, the SD04 pilot attestations, the study ROADMAP and checkpoint — as committed
# at COMMIT, with a SHA-256 manifest verified on two fresh extractions.
# EXCLUDED (EXCLUSIONS.txt: path, bytes, sha256, recovery): licensed canonical market data and SD03's git-ignored door
# prefixes (cited by their pins), SD04's superset datasets, the compressed job archives, job state, logs and credentials.
#   tools/multi-security-d1-pool/sd04/bundle_sd04_am4.sh <empty scratch dir> <commit> [<name> [<status line>]]
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
S=research/multi-security-d1-pool
A=$S/security-discovery04
P=$S/security-discovery03/data/DOOR_PINS.json
NAME=${3:-multi-security-d1-pool-sd04-am4-stop-handoff}
STATUS=${4:-AM4 continuation STOPPED by the frozen reprojection (exit 3) after the first campaign job; owner decision S6-1}
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" src/multi-security-d1-pool-sd04 tools/multi-security-d1-pool/sd04 || { echo "uncommitted SD04 changes"; exit 1; }
ATT=$(git ls-tree -r --name-only "$COMMIT" -- "$S/results/gpu-attestations" | grep '/sd04-' || true)
git archive --format=tar "$COMMIT" "$A" src/multi-security-d1-pool-sd04 tools/multi-security-d1-pool/sd04 "$S/ROADMAP.md" "$S/RESEARCH_RECOVERY.md" $ATT | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name '*.gb3ds' -o -name 'data.csv' -o -name '.env' -o -path '*/cache/*' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-SD04 handoff — exhaustive progressive shared-capital screening ($STATUS)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse origin/main) (an ancestor; unchanged by SD04)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/continuation-am4/SUMMARY.md, then $A/continuation-am4/NEXT.md (the owner's decision S6-1), $A/continuation-am4/VERIFY.md, $A/continuation-am4/DATA_BOUNDARY_AUDIT.md, $A/AMENDMENTS.md (AM4 and AM4 as-run), $A/PROTOCOL-1.2.0.md, $A/RUN_COMMANDS.md (AM4 sections); the earlier STOP handoffs' documents ($A/SUMMARY.md etc., $A/continuation-o1/) are unchanged history"
  echo "original handoff (preserved, not inside this ZIP): $A/bundle/multi-security-d1-pool-sd04-handoff.zip sha256 $(sha256sum "$A/bundle/multi-security-d1-pool-sd04-handoff.zip" | cut -c1-64)"
  echo "O1 continuation handoff (preserved, not inside this ZIP): $A/bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip sha256 $(sha256sum "$A/bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip" | cut -c1-64)"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (licensed, local or regenerable): path, bytes, sha256 — and how to recover"
  echo "Canonical market data data/<SYM>/data.csv (licensed, local only). SD04 reads only SD03's pinned byte-prefix training doors (git-ignored, under research/multi-security-d1-pool/security-discovery03/cache/doors; regenerable with tools/multi-security-d1-pool/sd03/data.ts; each must match its pin in $P). Pins of every symbol-door SD04 opened (from $A/results/doors.jsonl; last rows stamped in UTC, see $A/continuation-am4/DATA_BOUNDARY_AUDIT.md):"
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
  echo "SD04 superset datasets (git-ignored; rebuilt by the official session from the doors above, dataset hash recorded in each attestation):"
  for f in "$A"/cache/datasets/*/*.gb3ds; do [ -f "$f" ] && echo "  $f $(stat -c %s "$f") $(sha256sum "$f" | cut -c1-64)"; done
  echo "Compressed job archives (git-ignored; restore: zstd -d -o <archive> <archive>.zst; actions in $A/storage/JOB_ACTIONS.jsonl):"
  python3 -I -B -c "
import json
for l in open('$A/storage/JOB_ACTIONS.jsonl'):
    r=json.loads(l); print(f\"  {r['zst']} {r['zstBytes']} {r['zstSha256']} (original {r['bytes']} {r['sha256']})\")"
  echo "Other git-ignored local state: $A/cache/jobs/*/ (job state: owner, lock, progress, runs), $A/results/jobs/ (job events, receipts, telemetry), $A/logs/ (committed copies in $A/evidence/pilot/); credentials (.env) never included."
  echo "Recovery: check out $COMMIT, regenerate the doors (SD03 data.ts pins; hashes must match), restore archives with zstd -d, then follow $A/RUN_COMMANDS.md."
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite|gb3ds)$|/data/[A-Z]+/data\.csv|\.env$|/cache/' && { echo "FORBIDDEN CONTENT"; exit 1; }
for n in 1 2; do
  ( cd "$OUT" && rm -rf "check$n" && mkdir "check$n" && unzip -q "$NAME.zip" -d "check$n" && cd "check$n/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 ) || { echo "CHECKSUM FAILURE (extraction $n)"; exit 1; }
  rm -rf "$OUT/check$n"
done
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64) files $(wc -l < "$D/CHECKSUMS.sha256") (checksums verified on two fresh extractions)"
