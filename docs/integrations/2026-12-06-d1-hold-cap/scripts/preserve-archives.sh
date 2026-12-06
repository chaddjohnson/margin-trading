#!/bin/bash
# GPU Phase 13 (a copy of Phase 12's script): lossless preservation of the campaign's engineering job archives and raw JSONL before the temporary
# worktree is removed (MSD1 A04 brief §3, §6: retain raw evidence through verified compression).
# From the worktree root:
#   docs/integrations/2026-12-06-d1-hold-cap/scripts/preserve-archives.sh <dest dir>
# Writes into <dest dir> (outside every checkout):
#   gpu-phase13-jobs.tar.zst       research/gpu-phase13/cache/jobs (every job's archive.sqlite, manifests, checkpoints)
#   gpu-phase13-raw-large.tar.zst  research/gpu-phase13/results/raw-large (the jobs' raw JSONL)
#   FILES.sha256                   sha256 of every source file (paths relative to the worktree root)
#   BUNDLES.sha256                 sha256 of the two bundles
#   RESTORE-CHECK.txt              the restore verification: every file streamed back out of the bundles and hashed
# Restore: zstd -dc <bundle> | tar -x -C <checkout root>   (then: sha256sum -c FILES.sha256 from that root)
set -euo pipefail
DEST=$1
mkdir -p "$DEST"
[ ! -e "$DEST/FILES.sha256" ] || { echo "preserve-archives: $DEST already holds a bundle" >&2; exit 2; }
SRC=(research/gpu-phase13/cache/jobs research/gpu-phase13/results/raw-large)
NAMES=(gpu-phase13-jobs gpu-phase13-raw-large)
# no writer may be active on the archives
if ps -eo args | grep -E '[g]pu-phase12/cache/jobs' | grep -q .; then echo "preserve-archives: a process uses the job archives" >&2; exit 3; fi
find "${SRC[@]}" -type f -print0 | sort -z | xargs -0 sha256sum > "$DEST/FILES.sha256"
for i in 0 1; do
  tar -cf - "${SRC[$i]}" | zstd -q -T0 -9 -o "$DEST/${NAMES[$i]}.tar.zst"
done
(cd "$DEST" && sha256sum ./*.tar.zst > BUNDLES.sha256)
# restore verification: stream every member back out and hash it, compare with the source manifest
: > "$DEST/restored.sha256"
for i in 0 1; do
  zstd -dc "$DEST/${NAMES[$i]}.tar.zst" | tar -xf - --to-command='h=$(sha256sum | cut -d" " -f1); echo "$h  $TAR_FILENAME"' >> "$DEST/restored.sha256"
done
sort -k2 "$DEST/FILES.sha256" > "$DEST/.a"; sort -k2 "$DEST/restored.sha256" > "$DEST/.b"
if cmp -s "$DEST/.a" "$DEST/.b"; then
  n=$(wc -l < "$DEST/FILES.sha256")
  { echo "$(date -u +%FT%TZ) restore check: $n files streamed back out of the bundles, every sha256 equal to the source";
    echo "source bytes: $(du -sb "${SRC[@]}" | awk '{s+=$1} END {print s}')";
    echo "bundle bytes: $(du -cb "$DEST"/*.tar.zst | tail -n 1 | cut -f1)"; } > "$DEST/RESTORE-CHECK.txt"
  rm -f "$DEST/.a" "$DEST/.b" "$DEST/restored.sha256"
  cat "$DEST/RESTORE-CHECK.txt"
else
  echo "preserve-archives: RESTORE MISMATCH (kept $DEST/.a, $DEST/.b); do not remove the sources" >&2
  exit 4
fi
