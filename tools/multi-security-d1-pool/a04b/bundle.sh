#!/bin/bash
# MSD1-A04B handoff ZIP (brief §6): assignment 04B's reports, protocol, manifest, adoption, freeze, sealed records (main,
# stress, fold, baseline, liquidity, audit, exports), ledger, door log, analysis tables, evidence, storage plan, checksums,
# the research-only adapter and its tests and tools (as committed at COMMIT), the study checkpoint and the A01 inputs it
# reads (frozen_candidates.json, data/DOOR_PINS.json).
# EXCLUDED (listed in EXCLUSIONS.txt with recovery instructions; sizes and sha256 where the file is local and not licensed):
# licensed canonical market data (cited by its pins, never read or hashed here), A01 door files, A03/A04 archives and
# datasets (untouched), the git-ignored gb13 binary, git-ignored run logs (key logs copied into evidence/ as .log.txt).
#   tools/multi-security-d1-pool/a04b/bundle.sh <empty scratch dir> <commit>
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=/home/chad/projects/margin-trading
S=research/multi-security-d1-pool
A=$S/assignment04b
NAME=multi-security-d1-pool-assignment04b-handoff
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" src/multi-security-d1-pool-a04b tools/multi-security-d1-pool/a04b || { echo "uncommitted assignment-04B changes"; exit 1; }
git archive --format=tar "$COMMIT" "$A" src/multi-security-d1-pool-a04b tools/multi-security-d1-pool/a04b \
  "$S/RESEARCH_RECOVERY.md" "$S/frozen_candidates.json" "$S/data/DOOR_PINS.json" "$S/DATA_AUDIT.json" docs/research/STORAGE_POLICY.md tools/storage \
  "$S/assignment04/SUMMARY.md" "$S/assignment04/NEXT.md" config/gpu-backend/acceptance.json | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name '*.gb3ds' -o -name '*.gb2ds' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-A04B handoff — assignment 04B (execution feasibility and COPX capacity; non-official CPU diagnostic; research-only causal execution adapter, unaccepted)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse main) (unchanged by A04B)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/REPORT.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (large, local, licensed or regenerable) — and how to recover"
  echo "data/<SYM>/data.csv: licensed canonical market data, local only, NOT read or hashed by A04B or this bundle; byte-prefix pins in $S/data/DOOR_PINS.json (included)"
  echo "A01 byte-prefix door files (the only market data A04B read; training only, through 2024-12-31):"
  for f in $S/cache/doors/*-D21.csv $S/cache/doors/*-D23.csv $S/cache/doors/*-D24.csv; do echo "  $f $(stat -c %s "$f") $(sha256sum "$f" | cut -c1-64)"; done
  echo "A03 job archives and pool datasets, A04 job archives: untouched by A04B (see assignment03/assignment04 EXCLUSIONS and storage/JOB_ACTIONS.jsonl)"
  echo "GPU Phase 13 binary research/gpu-phase13/build/gb13 (git-ignored; not used by A04B; sha256 in config/gpu-backend/acceptance.json, included)"
  echo "A04B run logs $A/cache/logs/*.log.txt (git-ignored; copies in $A/evidence/runlogs/)"
  echo "Recovery: check out $COMMIT; restore data and the door files (pins in DOOR_PINS.json); rerun a stage with $A/RUN_COMMANDS.md into a scratch copy (sealed records refuse reruns; every scenario is deterministic)"
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite|gb2ds|gb3ds)$|/data/[A-Z]+/data\.csv|\.env$|cache/doors/' && { echo "FORBIDDEN CONTENT"; exit 1; }
( cd "$OUT" && rm -rf check && mkdir check && unzip -q "$NAME.zip" -d check && cd "check/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 && sha256sum -c --quiet "$A/CHECKSUMS.sha256" )
rm -rf "$OUT/check"
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64)"
