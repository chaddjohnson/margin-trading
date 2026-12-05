#!/usr/bin/env bash
# Maintenance 01 (2026-12-05): the read-only verification set, run before (pre) and after (post) the actions.
#   bash docs/storage-cleanup/2026-12-05/tools/checks.sh pre|post
# Small results -> docs/storage-cleanup/2026-12-05/verify/<phase>/; the full file listing ->
# .cache/storage-cleanup-2026-12-05/listings/files-<phase>.tsv (its sha256 is recorded). Nothing else is written:
# the verifier, the preflight, sha256sum and the data-pin check only read; seal-protect --check writes only --out.
# NOT run here (by design): npm test (its regression suites read whole canonical files, i.e. held-out-window prices, and
# run CPU evaluations), any GPU kernel, the live official preflight (it appends to a study's door log), any rebuild.
P=$1
R=/home/chad/projects/margin-trading
T=docs/storage-cleanup/2026-12-05/tools
D=$R/docs/storage-cleanup/2026-12-05/verify/$P
L=$R/.cache/storage-cleanup-2026-12-05/listings
mkdir -p "$D" "$L"
cd "$R" || exit 2
N="node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
st() { echo "$1 exit=$2" >> "$D/status.txt"; }
: > "$D/status.txt"
date -u +%FT%TZ > "$D/started.txt"
bash $T/snapshot.sh "$D"; st snapshot $?
# GPU Phase 12 acceptance: record = out-of-band pin; independent verifier (no rebuild; binary sha256; device uuid)
G=$HOME/.local/share/margin-trading-gpu
PIN=$G/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json
{ sha256sum config/gpu-backend/acceptance.json "$PIN"; cmp config/gpu-backend/acceptance.json "$PIN" && echo "record == pin"; } > "$D/acceptance-record.txt" 2>&1; st record-vs-pin $?
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 "$(sha256sum "$PIN" | cut -c1-64)" \
  --binary research/gpu-phase12/build/gb12 --device > "$D/verify-acceptance.txt" 2>&1; st verify-acceptance $?
sha256sum research/gpu-phase12/build/gb12 $G/evidence/gpu-phase12/gb12 > "$D/gb12-sha256.txt" 2>&1; st gb12 $?
( cd $G/evidence/gpu-phase12 && sha256sum -c BUNDLES.sha256 && sha256sum BUNDLES.sha256 FILES.sha256 README.txt RESTORE-CHECK.txt ) > "$D/phase12-evidence.txt" 2>&1; st phase12-evidence $?
( cd $G/acceptance-pins && sha256sum * ) > "$D/acceptance-pins.txt" 2>&1; st pins $?
ls -la $G $G/evidence $G/handoffs > "$D/gpu-share-listing.txt" 2>&1
# research preflight
npm run --silent research-preflight -- --study research/multi-security-d1-pool > "$D/preflight-msd1.txt" 2>&1; st preflight-msd1 $?
npm run --silent research-preflight -- --all > "$D/preflight-all.txt" 2>&1; st preflight-all $?
# MSD1 A01/A02: handoff ZIPs, checksum manifests, frozen inputs, the 140 compressed job archives (JOB_ACTIONS.jsonl)
S=research/multi-security-d1-pool
sha256sum $S/bundle/multi-security-d1-pool-assignment01-handoff.zip $S/assignment02/bundle/multi-security-d1-pool-assignment02-handoff.zip \
  $S/frozen_candidates.json $S/data/DOOR_PINS.json $S/CHECKSUMS.sha256 $S/assignment02/CHECKSUMS.sha256 $S/storage/JOB_ACTIONS.jsonl > "$D/msd1-identities.txt" 2>&1; st msd1-identities $?
{ sha256sum -c --quiet $S/CHECKSUMS.sha256 && echo "A01 CHECKSUMS OK ($(grep -c . $S/CHECKSUMS.sha256) files)"; } > "$D/a01-checksums.txt" 2>&1; st a01-checksums $?
{ grep -v '^#' $S/CHECKSUMS.external.sha256 | sha256sum -c --quiet && echo "A01 external OK ($(grep -vc '^#' $S/CHECKSUMS.external.sha256) files)"; } > "$D/a01-external.txt" 2>&1; st a01-external $?
{ sha256sum -c --quiet $S/assignment02/CHECKSUMS.sha256 && echo "A02 CHECKSUMS OK ($(grep -c . $S/assignment02/CHECKSUMS.sha256) files)"; } > "$D/a02-checksums.txt" 2>&1; st a02-checksums $?
python3 -I - "$S/storage/JOB_ACTIONS.jsonl" > "$D/msd1-job-archives.txt" 2>&1 <<'PY'; st msd1-job-archives $?
import hashlib, json, os, sys
bad = n = 0
for l in open(sys.argv[1]):
    r = json.loads(l); n += 1
    h = hashlib.sha256()
    with open(r['zst'], 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''): h.update(b)
    ok = h.hexdigest() == r['zstSha256'] and os.path.getsize(r['zst']) == r['zstBytes'] and not os.path.exists(r['archive'])
    bad += not ok
    if not ok: print('BAD', r['zst'])
print(f'{n} compressed job archives: {n - bad} sha256+size OK, {bad} bad')
sys.exit(1 if bad else 0)
PY
ls -la $S/cache/doors > "$D/msd1-doors-listing.txt" 2>&1; sha256sum $S/cache/doors/* > "$D/msd1-doors-sha256.txt" 2>&1; st msd1-doors $?
python3 -I tools/multi-security-d1-pool/a02/data_check.py "$R" > "$D/data-pin-check.json" 2>&1; st data-pin-check $?
# sealed-file protection census (as 2026-11-30)
$N tools/gpu-phase5/seal-protect.ts --check --out "$D/seal-protect.json" > "$D/seal-protect.txt" 2>&1; st seal-protect $?
# earlier cleanups' compressed archives and quarantine: present with their recorded sizes
python3 -I - > "$D/earlier-archives.txt" 2>&1 <<'PY'; st earlier-archives $?
import json, os, subprocess
bad = n = 0
m = json.loads(subprocess.run(['git', 'show', 'cleanup/storage-2026-11-21:docs/storage-cleanup/2026-11-21/ARCHIVE_MANIFEST.json'], capture_output=True, text=True).stdout)
for e in m['compressedArchives']:
    n += 1
    ok = os.path.exists(e['compressed']) and os.path.getsize(e['compressed']) == e['zstBytes']
    bad += not ok
    if not ok: print('BAD', e['compressed'])
for q in m.get('quarantine', []):
    p = q.get('bundle') or q.get('path')
    n += 1
    ok = bool(p) and os.path.exists(p) and os.path.getsize(p) == q.get('bundleBytes')
    bad += not ok
    if not ok: print('BAD quarantine', q)
print(f'2026-11-21 records: {n} compressed archives + quarantine bundles present with recorded sizes: {n - bad} OK, {bad} bad')
raise SystemExit(1 if bad else 0)
PY
# Strategy Lab (live service): untouched
{ systemctl --user show strategy-lab.service -p ActiveState -p MainPID -p ExecMainStartTimestamp; curl -s -m 5 -o /dev/null -w 'GET / %{http_code}\n' http://127.0.0.1:4317/; curl -s -m 5 http://127.0.0.1:4317/api/health; echo; } > "$D/strategy-lab.txt" 2>&1; st strategy-lab $?
# full file inventory of the project (fingerprint: path, class, bytes, allocated, mtime, nlink, inode)
python3 -I $T/inventory.py "$R" "$L/files-$P.tsv" "$D/inventory.json" > "$D/inventory.txt" 2>&1; st inventory $?
sha256sum "$L/files-$P.tsv" > "$D/files-listing.sha256"
du -x -s -B1 . > "$D/du-repo.txt"
date -u +%FT%TZ > "$D/finished.txt"
echo "CHECKS $P DONE"; cat "$D/status.txt"
