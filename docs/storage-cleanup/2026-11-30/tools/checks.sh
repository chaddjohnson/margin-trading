#!/usr/bin/env bash
# Storage cleanup 2026-11-30: the read-only verification set, run before (pre) and after (post) the Category A removal.
#   bash docs/storage-cleanup/2026-11-30/tools/checks.sh pre|post <scratch-dir>
# Writes small results to docs/storage-cleanup/2026-11-30/verify/<phase>/ and large logs/listings to <scratch-dir>/<phase>/.
# Nothing here writes inside the project outside verify/<phase>/ (npm test uses temporary roots; seal-protect --check
# only writes --out; research-preflight and verify-acceptance.sh only read).
P=$1; X=$2
R=/home/chad/projects/margin-trading
D=$R/docs/storage-cleanup/2026-11-30/verify/$P
mkdir -p "$D" "$X/$P"
cd "$R" || exit 2
N="node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
st() { echo "$1 exit=$2" >> "$D/status.txt"; }
: > "$D/status.txt"
date -u +%FT%TZ > "$D/started.txt"
df -B1 / > "$D/df-B1.txt"; df -h / > "$D/df-h.txt"; df -i / > "$D/df-i.txt"
du -x -s -B1 . > "$D/du-repo.txt"
git rev-parse HEAD > "$D/git-head.txt"
git status --porcelain=v1 --untracked-files=all > "$D/git-status.txt"
git ls-files -s | sha256sum > "$D/git-index-digest.txt"
git diff --stat HEAD > "$D/git-diff-stat.txt"
# fingerprint of every file and directory in the project (path, type, size, mtime_ns, inode), excluding .git internals
find . -xdev -path ./.git -prune -o -printf '%y\t%s\t%T@\t%i\t%p\n' | LC_ALL=C sort -t$'\t' -k5 > "$X/$P/fingerprint.tsv"
sha256sum "$X/$P/fingerprint.tsv" | cut -d' ' -f1 > "$D/fingerprint.sha256"; wc -l < "$X/$P/fingerprint.tsv" > "$D/fingerprint.lines"
PIN=$(sha256sum ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json | cut -d' ' -f1)
tools/gpu-backend/verify-acceptance.sh --device --expect-record-sha256 "$PIN" > "$D/verify-acceptance.txt" 2>&1; st verify-acceptance $?
$N src/research-standard/main.ts --all > "$D/research-preflight-all.txt" 2>&1; st research-preflight-all $?
$N tools/gpu-phase5/seal-protect.ts --check --out "$D/seal-protect.json" > "$D/seal-protect.txt" 2>&1; st seal-protect $?
npm test > "$X/$P/npm-test.log" 2>&1; st npm-test $?
grep -E '^(ℹ|#) (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)' "$X/$P/npm-test.log" > "$D/npm-test-summary.txt"
grep -E '^(not ok |\s*✖)' "$X/$P/npm-test.log" > "$D/npm-test-failing.txt"
date -u +%FT%TZ > "$D/finished.txt"
echo "CHECKS $P DONE"
