#!/bin/bash
# Maintenance 01 (2026-12-05): the compact handoff ZIP — reports, ledgers, manifests, the archive index and checksum
# manifests, the helper with its tests and estimates, the tools, and the verification outputs. EXCLUDED (listed in
# EXCLUSIONS.txt with sizes, hashes and locations): the .zst archives themselves, licensed market data, job datasets,
# acceptance evidence kept elsewhere, the full file listings and logs (git-ignored, under .cache/storage-cleanup-2026-12-05/).
#   bash docs/storage-cleanup/2026-12-05/tools/bundle.sh <empty output dir>
set -euo pipefail
OUT=$1
R=/home/chad/projects/margin-trading
M=docs/storage-cleanup/2026-12-05
NAME=maintenance-01-storage-handoff
[ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ] && { echo "$OUT is not empty"; exit 1; }
mkdir -p "$OUT/$NAME"
cd "$R"
# copy the record directory as files (no symlinks exist in it; -L refuses none, -p keeps modes and times)
( cd "$R" && find "$M" -type f ! -path "*/__pycache__/*" -print0 | tar --null -T - -cf - ) | tar -xf - -C "$OUT/$NAME"
D="$OUT/$NAME"
L=.cache/storage-cleanup-2026-12-05/listings
{
  echo "Maintenance 01 handoff (2026-12-05): safe storage reclamation and research-campaign storage safeguards"
  echo "built: $(date -u +%FT%TZ)"
  echo "host: $(hostname); repository: $R"
  echo "checked-out branch: $(git rev-parse --abbrev-ref HEAD) @ $(git rev-parse HEAD) (unchanged by this task)"
  echo "records branch (local, not pushed): cleanup/storage-2026-12-05 @ $(git rev-parse -q --verify refs/heads/cleanup/storage-2026-12-05 || echo 'not yet committed')"
  echo "start here: $M/SUMMARY.md, then VERIFY.md, INVENTORY.md, STORAGE_POLICY.md, NEXT.md"
} > "$D/IDENTITY.txt"
{
  echo "Excluded from the ZIP — path, bytes, sha256 (or where the hashes are) — and how to recover"
  echo "1. The compressed archives (.zst) created by this maintenance: every one is listed with bytes and sha256 in"
  echo "   $M/ARCHIVE_INDEX.json / ARCHIVES.sha256; they stay beside their original paths in the git-ignored caches."
  echo "   Restore: the 'restore' commands of each ARCHIVE_INDEX entry; check with: sha256sum -c $M/ORIGINALS.sha256 (after restoring)."
  echo "2. The retained compressed originals of the two removed Phase 10 duplicates: .cache/vg-l0-full-joint/jobs/search-C2{1,4}-broad1/archive.sqlite.zst"
  for f in .cache/vg-l0-full-joint/jobs/search-C21-broad1/archive.sqlite.zst .cache/vg-l0-full-joint/jobs/search-C24-broad1/archive.sqlite.zst; do
    echo "   $f $(stat -c %s $f) $(sha256sum $f | cut -c1-64)"; done
  echo "3. Full file listings (pre/post) and logs: $L/files-pre.tsv $(stat -c %s $L/files-pre.tsv) $(sha256sum $L/files-pre.tsv | cut -c1-64)"
  [ -f $L/files-post.tsv ] && echo "   $L/files-post.tsv $(stat -c %s $L/files-post.tsv) $(sha256sum $L/files-post.tsv | cut -c1-64)"
  echo "   $L/gb2ds-sha256.txt $(stat -c %s $L/gb2ds-sha256.txt) $(sha256sum $L/gb2ds-sha256.txt | cut -c1-64) (the dataset duplicate census)"
  echo "   batch logs: .cache/storage-cleanup-2026-12-05/{z1,batches}.log.txt (every event is also in $M/ACTIONS.jsonl)"
  echo "4. Licensed canonical market data data/<SYM>/data.csv and vintages: never copied; untouched (verify/*/data-pin-check.json)."
  echo "5. GPU acceptance evidence: config/gpu-backend/acceptance.json (in Git), the out-of-band pins and the Phase 12 evidence"
  echo "   bundles under ~/.local/share/margin-trading-gpu/ (hashes in verify/*/acceptance-pins.txt, phase12-evidence.txt)."
  echo "6. The A01/A02 handoff ZIPs: research/multi-security-d1-pool/bundle/ and assignment02/bundle/ (hashes in verify/*/msd1-identities.txt)."
} > "$D/EXCLUSIONS.txt"
( cd "$D" && find . -type f ! -name CHECKSUMS.sha256 -print0 | sort -z | xargs -0 sha256sum > CHECKSUMS.sha256 )
( cd "$OUT" && zip -q -r -X "$NAME.zip" "$NAME" )
unzip -tq "$OUT/$NAME.zip"
if unzip -l "$OUT/$NAME.zip" | grep -Eiq '\.(zst|sqlite|gb2ds|gb3ds|csv\.gz)$|/data/[A-Z]+/|api-token|\.env$'; then echo "FORBIDDEN CONTENT"; exit 1; fi
( cd "$OUT" && rm -rf check && mkdir check && unzip -q "$NAME.zip" -d check && cd "check/$NAME" && sha256sum -c --quiet CHECKSUMS.sha256 && echo "fresh extraction: $(grep -c . CHECKSUMS.sha256) files OK" )
rm -rf "$OUT/check" "$OUT/$NAME"
echo "ZIP $(realpath "$OUT/$NAME.zip") $(stat -c %s "$OUT/$NAME.zip") $(sha256sum "$OUT/$NAME.zip" | cut -c1-64)"
