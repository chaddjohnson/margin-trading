#!/bin/bash
# The D1 downside-protection program's portable HANDOFF ZIP (Assignment 2 brief §9; recurring for every assignment and
# official stage; PROTOCOL.md §15 of the campaign). One self-contained, reasonably sized ZIP for upload: the main report and
# decision documents at the top level, the program, campaign and GPU Phase 10 study directories (committed files, bulky
# sealed records listed instead of copied), compact summaries and small logs, the branch's code patch against main, a file
# manifest with sha256, OMITTED_ARTIFACTS.md (large artifacts by path, bytes, sha256 and retrieval commands), IDENTITY.txt.
# Never: raw market data, databases, binaries, caches, credentials, tokens, environment dumps, later-window outputs.
# Verified: zip -T, every checksum after extraction, a secrets / personal-data scan, no database or market-data file.
#   tools/d1-downside-protection/build-handoff.sh <assignment number, e.g. 02> <remote-verified commit> [<output dir>]
set -euo pipefail
cd /home/chad/projects/margin-trading
A=$1; REMOTE_HEAD=$2; OUT=${3:-$HOME/Downloads}
NAME=d1-downside-protection-assignment-$A-handoff-$(date -u +%Y-%m-%d)
P=research/d1-downside-protection
C=research/d1-downside-protection-campaign
G=research/gpu-phase10
BASE=ef0014bcb7308435e6e3a730dff18c290e193def
BRANCH=$(git rev-parse --abbrev-ref HEAD); HEAD_SHA=$(git rev-parse HEAD)
[ "$REMOTE_HEAD" = "$HEAD_SHA" ] || { echo "HEAD $HEAD_SHA is not the remote-verified commit $REMOTE_HEAD"; exit 1; }
[ -z "$(git status --porcelain -- $P $C $G src tools config package.json)" ] || { echo "uncommitted changes"; exit 1; }
mkdir -p $C/cache/handoff
S=$(mktemp -d $C/cache/handoff/build-XXXX)   # git-ignored scratch inside the campaign cache
B="$S/$NAME"; mkdir -p "$B"

# 1. top-level documents (the reading order is in IDENTITY.txt)
[ -f $P/ASSIGNMENT_${A}_REPORT.md ] || { echo "$P/ASSIGNMENT_${A}_REPORT.md missing"; exit 1; }
cp $P/ASSIGNMENT_${A}_REPORT.md "$B/REPORT.md"
for f in DECISION_REGISTER.md AMENDMENTS.md MECHANISM_SPEC_T1V.md FINAL_EVALUATION_PLAN.md RESEARCH_RECOVERY.md; do cp "$P/$f" "$B/$f"; done
for f in PROTOCOL.md PROTOCOL_R2.md AMENDMENTS.md FINAL_EVALUATION_EXECUTION.md PREFLIGHT_A3.md STANDARD_ADOPTION.json ENGINEERING.md EXECUTION_PLAN.md READINESS.md RUN_COMMANDS.md RESEARCH_RECOVERY.md FROZEN_CATALOG.json; do [ -f "$C/$f" ] && cp "$C/$f" "$B/CAMPAIGN_$f"; done
cp $G/PROTOCOL.md "$B/GPU_PHASE10_PROTOCOL.md"
[ -f $G/ACCEPTANCE_REPORT.md ] && cp $G/ACCEPTANCE_REPORT.md "$B/GPU_PHASE10_ACCEPTANCE_REPORT.md"
cp config/gpu-backend/acceptance.json "$B/acceptance.json"

# 2. the study directories (committed files; bulky files listed instead: ≥ 2 MB in general, ≥ 40 MB for the campaign's
# decision records, summaries and reports; every sealed search record is listed — its per-lane summary is in
# results/summary/searches.json). Assignment 2 added GPU Phase 10; later assignments carry only its record and report.
STUDIES="$P $C"; [ "$A" = "02" ] && STUDIES="$P $C $G"
for d in $STUDIES; do
  git ls-files "$d" | while read -r f; do
    lim=2000000
    case "$f" in
      $C/results/search/*) echo "$f" >> "$S/big.txt"; continue ;;
      $C/results/summary/*|$C/reports/*|$C/results/qualification/*|$C/results/selection/*|$C/results/slices/*|$C/results/t7v/*|$C/results/rounds/*|$C/results/refine-plan/*|$C/results/sequential.json|$C/FROZEN_CATALOG.json|$C/results/diagnostics/*|$C/results/validation/*|$C/results/final/*) lim=40000000 ;;  # Assignment 4: the validation record and the final tables / runs
    esac
    if [ "$(stat -c %s "$f")" -ge $lim ]; then echo "$f" >> "$S/big.txt"; continue; fi
    mkdir -p "$B/studies/$(dirname "$f")"; cp "$f" "$B/studies/$f"
  done
done
# small logs of the Phase 10 chain and the pilot chain (git-ignored originals)
for l in $G/results/logs/final-chain.txt $G/results/logs/final/parity-chain.txt $C/results/logs/pilot-chain.txt $C/results/logs/orchestrator.txt $C/results/logs/npm-test-a3.txt $C/results/logs/C24-validation.txt $C/results/logs/C24-validation-2.txt $C/results/logs/a4-final-runs.txt $C/results/logs/a4-npm-test.txt $C/results/logs/a4-npm-test-2.txt; do
  [ -f "$l" ] && { mkdir -p "$B/logs/$(dirname "$l")"; tail -c 400000 "$l" > "$B/logs/$l"; }
done

# per-job / per-stage report bundles of the campaign (git-ignored ZIPs; manifest results/bundles/BUNDLES.jsonl is in
# studies/): those ≤ 3 MB are copied; larger ones (they hold sealed search records) are listed with their sha256
if [ -d $C/cache/bundles ]; then
  mkdir -p "$B/bundles"
  for z in $C/cache/bundles/*.zip; do
    [ -f "$z" ] || continue
    if [ "$(stat -c %s "$z")" -le 3000000 ]; then cp "$z" "$B/bundles/"; else echo "$z" >> "$S/bigbundles.txt"; fi
  done
fi

# 3. source: the branch's code patch against main and the new modules
git diff $BASE "$HEAD_SHA" -- src tools config package.json .gitignore > "$B/branch-code.patch"
for d in src/d1-risk-controls-rc3 src/d1dp-campaign src/gpu-phase10 tools/d1dp-campaign tools/gpu-phase10 tools/d1-downside-protection; do
  git ls-files "$d" | while read -r f; do mkdir -p "$B/source/$(dirname "$f")"; cp "$f" "$B/source/$f"; done
done

# 4. omitted artifacts
{
  echo "# OMITTED ARTIFACTS — D1 downside protection, Assignment $A"
  echo
  echo "## 1. Committed files ≥ 2 MB (in the repository at \`$HEAD_SHA\`; \`git fetch origin $BRANCH && git checkout $HEAD_SHA -- <path>\`)"
  echo
  echo "| Path | Bytes | sha256 |"; echo "|---|---:|---|"
  [ -f "$S/big.txt" ] && while read -r f; do echo "| \`$f\` | $(stat -c %s "$f") | \`$(sha256sum "$f" | cut -d' ' -f1)\` |"; done < "$S/big.txt"
  echo
  if [ -f "$S/bigbundles.txt" ]; then
    echo "## 1b. Report bundles over 3 MB (Apollo, git-ignored; rebuilt by \`python3 -I tools/d1dp-campaign/stage-bundle.py <job>\`)"
    echo
    echo "| Path | Bytes | sha256 |"; echo "|---|---:|---|"
    while read -r f; do echo "| \`$f\` | $(stat -c %s "$f") | \`$(sha256sum "$f" | cut -d' ' -f1)\` |"; done < "$S/bigbundles.txt"
    echo
  fi
  echo "## 2. Git-ignored local artifacts (Apollo only)"
  echo
  echo "| Path | Bytes | Note |"; echo "|---|---:|---|"
  for f in $G/build/gb10 research/d1-downside-protection/build/gb-a2dev; do [ -f "$f" ] && echo "| \`$f\` | $(stat -c %s "$f") | sha256 \`$(sha256sum "$f" | cut -d' ' -f1)\`; rebuilt reproducibly: \`tools/gpu-backend/build.sh <out> \$(node --no-maglev --experimental-transform-types src/gpu-backend/compat.ts --digest)\` |"; done
  for d in $G/cache $C/cache $P/cache; do [ -d "$d" ] && echo "| \`$d/\` | $(du -sb "$d" | cut -f1) | job archives, datasets, scratch restores, development parity outputs; regenerated by the commands in RUN_COMMANDS.md |"; done
  echo
  echo "## 3. Market data"
  echo
  echo "\`data/VGT/data.csv\`, \`data/GDX/data.csv\` (local, git-ignored; never in a handoff). Doors are byte-prefix pins (Priority 3's doorSpecs); vintages in \`config/market-data/vintages.json\`."
} > "$B/OMITTED_ARTIFACTS.md"

# 5. identity
{
  echo "D1 downside protection — Assignment $A handoff identity"
  echo "branch: $BRANCH"
  echo "commit: $HEAD_SHA (remote head verified with git ls-remote before packaging)"
  echo "base: main $BASE (untouched: $(git rev-parse main))"
  echo "GPU acceptance record: config/gpu-backend/acceptance.json sha256 $(sha256sum config/gpu-backend/acceptance.json | cut -d' ' -f1)"
  echo "campaign protocol: $C/PROTOCOL.md sha256 $(sha256sum $C/PROTOCOL.md | cut -d' ' -f1) (revision 1, superseded)"
  [ -f $C/PROTOCOL_R2.md ] && echo "campaign protocol revision 2: $C/PROTOCOL_R2.md sha256 $(sha256sum $C/PROTOCOL_R2.md | cut -d' ' -f1); freeze $C/results/protocol-freeze-r2.json sha256 $(sha256sum $C/results/protocol-freeze-r2.json | cut -d' ' -f1)"
  [ -f $C/FROZEN_CATALOG.json ] && echo "frozen catalog: $C/FROZEN_CATALOG.json sha256 $(sha256sum $C/FROZEN_CATALOG.json | cut -d' ' -f1)"
  [ -f $C/results/validation/validation.json ] && echo "formal validation (Assignment 4, once): $C/results/validation/validation.json sha256 $(sha256sum $C/results/validation/validation.json | cut -d' ' -f1)"
  [ -f $C/results/final/vintage.json ] && echo "evaluation vintage (Assignment 4): $C/results/final/vintage.json sha256 $(sha256sum $C/results/final/vintage.json | cut -d' ' -f1); final tables studies/$C/results/final/, reports studies/$C/reports/A4/ (README.md)"
  echo "built: $(date -u +%FT%TZ)"
  echo
  echo "Reading order: REPORT.md → DECISION_REGISTER.md → CAMPAIGN_PROTOCOL_R2.md (if present; else CAMPAIGN_PROTOCOL.md) → CAMPAIGN_AMENDMENTS.md → CAMPAIGN_READINESS.md → CAMPAIGN_EXECUTION_PLAN.md →"
  echo "  GPU_PHASE10_ACCEPTANCE_REPORT.md → MECHANISM_SPEC_T1V.md → FINAL_EVALUATION_PLAN.md → CAMPAIGN_ENGINEERING.md →"
  echo "  RESEARCH_RECOVERY.md → studies/ → source/ → OMITTED_ARTIFACTS.md"
} > "$B/IDENTITY.txt"

# 6. checks: no database, market data, binary or secret
if find "$B" -type f \( -name '*.sqlite' -o -name '*.sqlite.zst' -o -name 'data.csv' -o -name '*.gb2ds' -o -name 'gb10*' -o -name '.env' \) | grep -q .; then echo "forbidden file in the bundle"; exit 1; fi
# secret patterns are assembled from parts so that this script's own copy (source/, the patch) never matches them; the
# personal-data check reads the committer address from git at run time (never written into the repository)
SECRETS="(gh""p_[A-Za-z0-9]{20,}|AK""IA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIV""ATE KEY|APCA-API-SEC""RET)"
EMAIL=$(git config user.email || true)
if grep -rIlE "$SECRETS" "$B" | grep -q .; then echo "secret found: $(grep -rIlE "$SECRETS" "$B" | head -3)"; exit 1; fi
if [ -n "$EMAIL" ] && grep -rIlF "$EMAIL" "$B" | grep -q .; then echo "personal data found: $(grep -rIlF "$EMAIL" "$B" | head -3)"; exit 1; fi

# 7. checksums, zip, verification
( cd "$B" && find . -type f ! -name SHA256SUMS.txt | sort | xargs sha256sum > SHA256SUMS.txt )
( cd "$S" && zip -qr -X "$NAME.zip" "$NAME" && zip -T "$NAME.zip" > /dev/null && unzip -tq "$NAME.zip" )
mkdir -p "$S/x" && ( cd "$S/x" && unzip -q "../$NAME.zip" && cd "$NAME" && sha256sum -c --quiet SHA256SUMS.txt && echo "checksums OK after extraction: $(wc -l < SHA256SUMS.txt) files" )
mkdir -p "$OUT"; cp "$S/$NAME.zip" "$OUT/$NAME.zip"
echo "ZIP $OUT/$NAME.zip $(stat -c %s "$OUT/$NAME.zip") bytes sha256 $(sha256sum "$OUT/$NAME.zip" | cut -d' ' -f1)"
rm -rf "$S"
