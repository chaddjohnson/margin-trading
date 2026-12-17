#!/usr/bin/env bash
# margin-replay task (2026-12-17): the protected worktree's after-state, in the fields of evidence/before-state.txt, and a
# comparison. Read-only. Expected ref changes (this task's own): refs/heads/main (the authorized local fast-forward),
# refs/heads/ops/new-l0-replay (the task branch), refs/heads/integration/margin-replay (temporary, removed at the end).
#   scripts/after-state.sh <before-state.txt>
set -uo pipefail
P=/home/chad/projects/margin-trading
B=$1
g() { git -C "$P" "$@"; }
sha() { sha256sum | cut -d' ' -f1; }
echo "captured_utc: $(date -u +%FT%TZ)"
echo "protected_worktree: $P"
echo "branch: $(g rev-parse --abbrev-ref HEAD)"
echo "HEAD: $(g rev-parse HEAD)"
echo "status_porcelain_sha256: $(g status --porcelain -uall | sha)"
echo "status_porcelain_lines: $(g status --porcelain -uall | wc -l)"
echo "tracked_diff_sha256: $(g diff HEAD | sha)"
echo "refs_heads_sha256: $(g for-each-ref --format='%(refname) %(objectname)' refs/heads | sha)"
echo "refs_heads_sha256_excluding_task_refs: $(g for-each-ref --format='%(refname) %(objectname)' refs/heads | grep -v -e '^refs/heads/main ' -e '^refs/heads/ops/new-l0-replay ' -e '^refs/heads/integration/margin-replay ' | sha)"
echo "main: $(g rev-parse main)"
echo "origin/main: $(g rev-parse origin/main)"
for f in data/VGT/data.csv data/GDX/data.csv; do echo "$f: $(stat -c '%s %Y' "$P/$f") $(sha256sum < "$P/$f" | cut -d' ' -f1)"; done
for f in data/VGT/dataset-report.json data/GDX/dataset-report.json data/partitions.json config/market-data/vintages.json; do echo "$f: $(sha256sum < "$P/$f" | cut -d' ' -f1)"; done
echo "strategy-lab.service: $(systemctl --user show strategy-lab.service -p ActiveState -p MainPID | tr '\n' ' ')"
echo "campaigns:"; python3 "$P/tools/campaign/campaign.py" status 2>&1 | sed 's/^/  /'
echo "docker: $(docker ps -q 2>/dev/null | wc -l) running containers"
echo
echo "comparison with $B:"
before() { grep -m1 "^$1:" "$B" | cut -d' ' -f2-; }
for k in branch HEAD status_porcelain_sha256 status_porcelain_lines tracked_diff_sha256 data/VGT/data.csv data/GDX/data.csv data/VGT/dataset-report.json data/GDX/dataset-report.json data/partitions.json config/market-data/vintages.json; do
  case "$k" in
    branch) now=$(g rev-parse --abbrev-ref HEAD) ;;
    HEAD) now=$(g rev-parse HEAD) ;;
    status_porcelain_sha256) now=$(g status --porcelain -uall | sha) ;;
    status_porcelain_lines) now=$(g status --porcelain -uall | wc -l) ;;
    tracked_diff_sha256) now=$(g diff HEAD | sha) ;;
    data/*/data.csv) now="$(stat -c '%s %Y' "$P/$k") $(sha256sum < "$P/$k" | cut -d' ' -f1)" ;;
    *) now=$(sha256sum < "$P/$k" | cut -d' ' -f1) ;;
  esac
  [ "$now" = "$(before "$k")" ] && echo "  unchanged  $k" || echo "  CHANGED    $k: before $(before "$k"), now $now"
done
