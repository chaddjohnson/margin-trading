#!/usr/bin/env bash
# Storage Maintenance 02: identical-scope measurements (before/after). Read-only; low priority.
# usage: measure.sh <outdir>
set -u
O=$1; mkdir -p "$O"; R=/home/chad/projects/margin-trading
date -u +%FT%TZ > "$O/time.txt"
{ hostname; id -un; getent passwd "$(id -un)" | cut -d: -f6; readlink -f "$R"; } > "$O/identity.txt"
df -B1 --output=source,fstype,size,used,avail,pcent,itotal,iused,iavail,target / > "$O/df-B1.txt"
python3 -I -c 'import os,json;s=os.statvfs("/");print(json.dumps({"f_bavail":s.f_bavail,"f_frsize":s.f_frsize,"availBytes":s.f_bavail*s.f_frsize,"f_blocks":s.f_blocks,"f_bfree":s.f_bfree,"f_files":s.f_files,"f_ffree":s.f_ffree}))' > "$O/statvfs.json"
findmnt -rn -o TARGET,SOURCE,FSTYPE,OPTIONS > "$O/findmnt.txt"
for s in "$R" /home/chad/.local/share; do ionice -c3 nice -n19 du -x -B1 -s "$s"; done > "$O/du-scopes.txt"
ionice -c3 nice -n19 du -x -B1 -s "$R"/research/* "$R"/.cache/* 2>/dev/null > "$O/du-children.txt"
git -C "$R" --no-optional-locks status --porcelain=v1 -uall --ignored=no > "$O/git-status.txt"
git -C "$R" --no-optional-locks rev-parse HEAD > "$O/git-head.txt"
git -C "$R" --no-optional-locks worktree list --porcelain > "$O/git-worktrees.txt"
git -C "$R" --no-optional-locks for-each-ref --format='%(refname) %(objectname)' > "$O/git-refs.txt"
python3 "$R/tools/campaign/campaign.py" status > "$O/campaigns.txt" 2>&1
python3 "$R/tools/campaign/campaign.py" watchdog-status > "$O/watchdog.txt" 2>&1
systemctl --user list-units --all --no-pager --plain 'mtc*' 'strategy-lab*' 'mt-*' > "$O/units.txt" 2>&1
systemctl --user list-timers --all --no-pager > "$O/timers.txt" 2>&1
systemctl --user is-active strategy-lab.service > "$O/strategy-lab-active.txt" 2>&1
crontab -l > "$O/crontab.txt" 2>&1
ps -eo pid,ppid,etimes,uunit:60,args --sort=pid | grep -v ' \[' | cut -c1-300 > "$O/ps.txt"
for p in /proc/[0-9]*; do ls -l $p/fd 2>/dev/null | awk -v pid=${p#/proc/} '/-> \/home\/chad\/projects\/margin-trading/{print pid, $NF}'; done | sort -u > "$O/open-files.txt"
