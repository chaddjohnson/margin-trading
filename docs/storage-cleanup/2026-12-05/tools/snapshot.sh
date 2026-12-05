#!/bin/bash
# Maintenance 01 (2026-12-05): read-only identity and filesystem snapshot.
#   docs/storage-cleanup/2026-12-05/tools/snapshot.sh <out dir>
# Records host, time, real path, Git state of every worktree, mounts, df (-hT, -B1, -i), block devices.
# Writes only into <out dir>.
set -uo pipefail
O=$1; mkdir -p "$O"
R=/home/chad/projects/margin-trading
cd "$R" || exit 1
{
  echo "host: $(hostname)"; echo "utc: $(date -u +%FT%TZ)"; echo "realpath: $(realpath "$R")"
  echo "mount: $(findmnt -no TARGET,SOURCE,FSTYPE,OPTIONS -T "$R")"
  echo "user: $(id -un) uid=$(id -u)"
} > "$O/identity.txt"
git worktree list --porcelain > "$O/git-worktrees.txt"
git for-each-ref --format='%(refname) %(objectname) %(upstream:short) %(upstream:track)' > "$O/git-refs.txt"
git stash list > "$O/git-stash.txt"
git reflog -n 20 --format='%h %gd %gs' > "$O/git-reflog-head.txt"
git remote -v > "$O/git-remotes.txt"
for w in $(git worktree list --porcelain | awk '/^worktree /{print $2}'); do
  echo "== $w"; git -C "$w" rev-parse HEAD 2>&1; git -C "$w" rev-parse --abbrev-ref HEAD 2>&1
  git -C "$w" status --short 2>&1 | head -200
done > "$O/git-status-all.txt"
git ls-files -s | sha256sum > "$O/git-index-digest.txt"
ls -la .git/hooks > "$O/git-hooks.txt"
df -hT > "$O/df-hT.txt"; df -B1 > "$O/df-B1.txt"; df -i > "$O/df-i.txt"
df -B1 / | awk 'NR==2{printf "root available %d B = %.2f GiB; used %d B = %.2f GiB; size %d B\n",$4,$4/2^30,$3,$3/2^30,$2}' > "$O/root-avail.txt"
tune2fs -l "$(findmnt -no SOURCE /)" 2>&1 | grep -i -e 'reserved block count' -e 'block size' -e '^block count' > "$O/ext4-reserved.txt" || true
lsblk -b -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS > "$O/lsblk.txt" 2>&1
findmnt -l -o TARGET,SOURCE,FSTYPE > "$O/findmnt.txt"
echo done > "$O/finished.txt"
