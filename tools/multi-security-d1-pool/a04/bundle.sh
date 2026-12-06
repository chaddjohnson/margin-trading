#!/bin/bash
# MSD1-A04 handoff ZIP (brief §7; a copy of tools/multi-security-d1-pool/a03/bundle.sh with A04's paths): assignment 04's reports, protocol, adoption, freeze, sealed records, ledger, analysis
# tables, exports, evidence, storage ledgers, checksums, the official and report-only code with its tests (as committed at
# COMMIT), the stage chain, the study checkpoint, the A04 GPU attestations and the A01 inputs it reads (frozen_candidates.json,
# data/DOOR_PINS.json).
# EXCLUDED (listed with paths, sizes and sha256 in EXCLUSIONS.txt, with recovery instructions): licensed canonical market
# data (cited by its recorded pins, never read or hashed here), door files, A04's job archives (.zst), A03's pool datasets
# (reused read-only), the git-ignored gb13 binary and run logs.
#   tools/multi-security-d1-pool/a04/bundle.sh <empty scratch dir> <commit>
set -euo pipefail
export LC_ALL=C
OUT=$1; COMMIT=$2
R=/home/chad/projects/margin-trading
S=research/multi-security-d1-pool
A=$S/assignment04
NAME=multi-security-d1-pool-assignment04-handoff
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || { echo "HEAD is not $COMMIT"; exit 1; }
git diff --quiet HEAD -- "$A" src/multi-security-d1-pool-a04 tools/multi-security-d1-pool/a04 "$S/chains/a04.sh" || { echo "uncommitted assignment-04 changes"; exit 1; }
git archive --format=tar "$COMMIT" "$A" src/multi-security-d1-pool-a04 src/d1-hold-cap tools/multi-security-d1-pool/a04 "$S/chains/a04.sh" \
  "$S/RESEARCH_RECOVERY.md" "$S/frozen_candidates.json" "$S/data/DOOR_PINS.json" docs/research/STORAGE_POLICY.md tools/storage \
  docs/integrations/2026-12-06-d1-hold-cap docs/gpu/D1_POOLS.md docs/gpu/FEATURE_MATRIX.md research/gpu-phase13/PROTOCOL.md research/gpu-phase13/AMENDMENTS.md \
  research/gpu-phase13/RUN_COMMANDS.md config/gpu-backend/acceptance.json "$S/results/gpu-attestations/a04-*" | tar -x -C "$OUT/$NAME"
D="$OUT/$NAME"
rm -rf "$D/$A/bundle"
# A01's precedent: the raw sealed per-job records (results/<stage>/<job>.json, results/jobs/) stay in Git at COMMIT and are
# listed per file in EXCLUSIONS.txt; their arm-level content is in $A/analysis/ and $A/diagnostics/ (included)
EXCL_DIRS="S1 S1-REF P0-DET S2-CH S2-RM jobs"
( cd "$D/$A/results" && for x in $EXCL_DIRS; do find "$x" -type f; done ) | sed "s#^#$A/results/#" | sort > "$OUT/excluded.txt"
for x in $EXCL_DIRS; do rm -rf "$D/$A/results/$x"; done
find "$D" -type f \( -name '*.zst' -o -name '*.sqlite' -o -name '*.gb3ds' -o -name '*.gb2ds' \) -print | grep -q . && { echo "FORBIDDEN CONTENT in the bundle tree"; exit 1; }
{
  echo "MSD1-A04 handoff — assignment 04 (unconditional maximum hold: implementation, GPU Phase 13 acceptance, main integration, matched fixed-phenotype pilot over all 112 pools)"
  echo "built: $(date -u +%FT%TZ)"
  echo "branch: $(git rev-parse --abbrev-ref HEAD)"
  echo "commit: $COMMIT"
  echo "main: $(git rev-parse main) (the cap integration; merged into the study branch before the A04 freeze: see $A/VERIFY.md)"
  echo "remote: $(git ls-remote origin "refs/heads/$(git rev-parse --abbrev-ref HEAD)" 2>/dev/null | cut -f1 || true)"
  echo "start here: $A/SUMMARY.md, then $A/REPORT.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP (large, local, licensed or regenerable): path, bytes, sha256 — and how to recover"
  echo "data/<SYM>/data.csv: licensed canonical market data, local only, NOT read or hashed by this bundle; their byte-prefix pins through 2026-10-23 are in $S/data/DOOR_PINS.json (included) and config/market-data/vintages.json on main"
  echo "A01 byte-prefix doors $S/cache/doors/<SYM>-D19|D21|D23|D24.csv: pins in $S/data/DOOR_PINS.json (included)"
  echo "A04 job archives (lossless .zst, local): $A/cache/jobs/<job>/archive.sqlite.zst — the restoration manifest $A/storage/JOB_ACTIONS.jsonl (included) lists every archive's original sha256, bytes, .zst sha256 and the restore command (test ! -e <a> && zstd -d -o <a> <a>.zst)"
  echo "  total .zst bytes: $(find $A/cache/jobs -name 'archive.sqlite.zst' -printf '%s\n' 2>/dev/null | awk '{s+=$1} END {print s+0}') in $(find $A/cache/jobs -name 'archive.sqlite.zst' 2>/dev/null | wc -l) files"
  echo "A03 pool datasets $S/assignment03/cache/datasets/*.gb3ds (reused read-only by A04; deterministic exports of the pinned training doors): $(find $S/assignment03/cache/datasets -name '*.gb3ds' -printf '%s\n' 2>/dev/null | awk '{s+=$1} END {print s+0}') bytes"
  echo "GPU Phase 13 binary research/gpu-phase13/build/gb13 (git-ignored; sha256 in config/gpu-backend/acceptance.json, included): tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 <record sha256> --binary research/gpu-phase13/build/gb13 --rebuild --device"
  echo "A04 run logs $A/cache/logs/*.log (git-ignored; key logs copied into $A/evidence/logs/ as .log.txt)"
  echo "Sealed per-job records kept in Git at $COMMIT (not in the ZIP; verify in the repository with sha256sum -c $A/CHECKSUMS.sha256): $(wc -l <"$OUT/excluded.txt") files, $(cd "$R" && cat "$OUT/excluded.txt" | xargs -d '\n' stat -c %s | awk '{s+=$1} END {print s}') bytes:"
  ( cd "$R" && cat "$OUT/excluded.txt" | xargs -d '\n' sha256sum | sed 's/^/  /' )
  echo "Recovery: check out $COMMIT, restore data/<SYM>/data.csv (pins in DOOR_PINS.json), restore an archive from its .zst, then rerun a stage with $A/RUN_COMMANDS.md (sealed records refuse reruns; analysis and exports are deterministic)"
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite|gb2ds|gb3ds)$|/data/[A-Z]+/data\.csv|\.env$' && { echo "FORBIDDEN CONTENT"; exit 1; }
( cd "$OUT" && rm -rf check && mkdir check && unzip -q "$NAME.zip" -d check && cd "check/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 && sha256sum -c --quiet --ignore-missing "$A/CHECKSUMS.sha256" && \
  comm -13 <(find . -type f | sed 's#^\./##' | sort) <(cut -c67- "$A/CHECKSUMS.sha256" | sort) | diff - "$OUT/excluded.txt" )
rm -rf "$OUT/check"
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64)"
