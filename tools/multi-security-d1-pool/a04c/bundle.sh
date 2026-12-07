#!/bin/bash
# MSD1-A04C handoff ZIP (brief §7): assignment 04C's reports (SUMMARY, REPORT, CAUSAL_SELECTION_DESIGN, VERIFY, NEXT,
# RUN_COMMANDS), protocol, manifest, adoption, amendments, freeze, every sealed A04C record (B0, T, selection, O, F, N10, R,
# attribution, chains, audit), ledger, door log, analysis tables and CSV/JSON, evidence, checksums, the A04C code, tests and
# tools (as committed at COMMIT), the study checkpoint and roadmap, and the small A01 inputs (frozen_candidates.json,
# data/DOOR_PINS.json, DATA_AUDIT.json).
# EXCLUDED (listed in EXCLUSIONS.txt with exact paths, bytes and sha256): the large read-only inputs A04C read (A01
# selection/qualification/slice records, A03 S5-CH and A04 S2-CH fold records, the A03/A04 chronology records, A04B
# folds.csv) — all committed in Git at COMMIT —, A01's byte-prefix door files, licensed canonical data (never read), the
# git-ignored gb13 binary and run logs (copies in evidence/runlogs/). No validation market data exists in the tree.
#   tools/multi-security-d1-pool/a04c/bundle.sh <empty scratch dir> <commit>
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=/home/chad/projects/margin-trading
S=research/multi-security-d1-pool
A=$S/assignment04c
NAME=multi-security-d1-pool-assignment04c-handoff
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" src/multi-security-d1-pool-a04c tools/multi-security-d1-pool/a04c "$S/ROADMAP.md" "$S/RESEARCH_RECOVERY.md" || { echo "uncommitted assignment-04C changes"; exit 1; }
git archive --format=tar "$COMMIT" "$A" src/multi-security-d1-pool-a04c tools/multi-security-d1-pool/a04c \
  "$S/RESEARCH_RECOVERY.md" "$S/ROADMAP.md" "$S/frozen_candidates.json" "$S/data/DOOR_PINS.json" "$S/DATA_AUDIT.json" \
  config/gpu-backend/acceptance.json | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name '*.gb3ds' -o -name '*.gb2ds' -o -name '*.csv' -path '*cache/doors*' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-A04C handoff — assignment 04C (chronological failure diagnosis and causal pooled selection; non-official CPU diagnostic; COPX excluded; A04E cancelled)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse main) (unchanged by A04C)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/REPORT.md and $A/CAUSAL_SELECTION_DESIGN.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP — committed in Git at $COMMIT (or local, licensed or git-ignored) — with exact path, bytes and sha256"
  echo "Inputs A04C read (read-only; the MANIFEST.json 'inputs' list carries the same sha256):"
  python3 -I - "$R/$A/MANIFEST.json" "$R" <<'PY'
import json, os, sys
m = json.load(open(sys.argv[1]))
for i in m['inputs']:
    p = os.path.join(sys.argv[2], i['file'])
    if i['file'].endswith(('DOOR_PINS.json',)):
        continue
    print(f"  {i['file']} {os.path.getsize(p)} {i['sha256']}")
PY
  echo "A01 byte-prefix door files (the only market data A04C read; development only, last bar 2024-12-31 New York):"
  for f in $S/cache/doors/{DE,DIS,GDX,ITB,IYT,VGT}-D{19,21,23,24}.csv; do echo "  $f $(stat -c %s "$f") $(sha256sum "$f" | cut -c1-64)"; done
  echo "data/<SYM>/data.csv: licensed canonical market data, never read or hashed by A04C; byte-prefix pins in $S/data/DOOR_PINS.json (included)"
  echo "A03 pool datasets and A03/A04 job archives: untouched (see assignment03/assignment04 EXCLUSIONS and storage/JOB_ACTIONS.jsonl)"
  echo "GPU Phase 13 binary research/gpu-phase13/build/gb13 (git-ignored; verified, not used for evaluation; sha256 in config/gpu-backend/acceptance.json, included)"
  echo "A04C run logs $A/cache/logs/*.log.txt (git-ignored; copies in $A/evidence/runlogs/)"
  echo "Recovery: check out $COMMIT; restore the door files (pins in DOOR_PINS.json); rerun a stage per $A/RUN_COMMANDS.md into a scratch copy (sealed records refuse reruns; every replay is deterministic)"
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite|gb2ds|gb3ds)$|/data/[A-Z]+/data\.csv|\.env$|cache/doors/' && { echo "FORBIDDEN CONTENT"; exit 1; }
( cd "$OUT" && rm -rf check && mkdir check && unzip -q "$NAME.zip" -d check && cd "check/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 && sha256sum -c --quiet "$A/CHECKSUMS.sha256" )
rm -rf "$OUT/check"
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64)"
