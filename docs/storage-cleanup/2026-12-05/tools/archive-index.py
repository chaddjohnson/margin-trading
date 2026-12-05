#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): the archive catalog, built from the append-only ACTIONS.jsonl (the only source of truth)
and the dry-run manifest (identity of each original). Read-only on the archives.

  python3 -I archive-index.py <repo> <DRY_RUN_MANIFEST.json> <ACTIONS.jsonl> <out dir>

Writes <out dir>/ARCHIVE_INDEX.json (every archive and removed duplicate with a unique ID), ARCHIVE_INDEX.csv,
ORIGINALS.sha256 (`sha256sum -c` format: the pre-compression bytes at their original paths, to check a restore) and
ARCHIVES.sha256 (the .zst files as published). Each entry carries its restore command and provenance (owner study,
branch, last commit touching the owner on main, the job's progress.json kind / door / backend / code digest).
"""
import csv, json, os, subprocess, sys, time

REPO, MAN, ACT, OUT = sys.argv[1:5]
os.chdir(REPO)
man = json.load(open(MAN))
acts = [json.loads(l) for l in open(ACT)]
groups = {g['id']: g for g in man['groups']}


def ev(kind, key, val):
    return [a for a in acts if a.get('event') == kind and a.get(key) == val and a.get('ok')]


def progress(jobdir):
    f = os.path.join(jobdir, 'progress.json')
    if not os.path.exists(f):
        return None
    p = json.load(open(f))
    return {k: p.get(k) for k in ('kind', 'job', 'door', 'backend', 'codeDigest', 'written')}


entries = []
for gid, g in groups.items():
    n = 0
    for e in g['entries']:
        if g['kind'] == 'zstd-in-place':
            arc = e['archive']
            rem, ver = ev('z-removed', 'archive', arc), ev('z-verified', 'archive', arc)
            if not rem:
                continue
            v, r = ver[-1], rem[-1]
            rt = ev('z-restore-test', 'archive', arc)
            n += 1
            entries.append({
                'id': f'M01-{gid}-{n:03d}', 'group': gid, 'type': 'lossless zstd archive (in place; original removed)',
                'owner': g['owner'], 'ownerBranch': 'main (and every branch that merged it)', 'ownerLastCommitOnMain': g.get('ownerLastCommitOnMain'),
                'original': arc, 'archive': v['zst'], 'archiveLocation': 'same directory as the original (git-ignored cache)',
                'bytes': v['bytes'], 'allocatedFreed': r['allocatedFreed'], 'sha256': v['sha256'], 'mode': v['mode'], 'mtime_ns': v['mtime_ns'],
                'zstBytes': v['zstBytes'], 'zstSha256': v['zstSha256'], 'ratio': v['ratio'], 'rowCounts': v['rowCounts'],
                'sidecarsLeftInPlace': v['sidecars'], 'sidecarSha256': v['sidecarSha256'], 'digestFile': v.get('digestFile'),
                'terminalEvent': e.get('terminalEvent'), 'producer': progress(e['job']),
                'verified': v['checks'], 'verifiedAt': v['t'], 'removedAt': r['t'], 'statvfsGain': r['statvfsGain'],
                'restoreTested': bool(rt), 'restoreTest': ({k: rt[-1][k] for k in ('t', 'sha256Equal', 'integrityCheck', 'rowCounts', 'consumer')} if rt else None),
                'restore': [f'cd {REPO}', f'test ! -e {arc}', f'zstd -d {v["zst"]} -o {arc}   # keeps the .zst; restores mode and mtime',
                            f'sha256sum {arc}   # must be {v["sha256"]}'],
                'readersNote': 'readers fail closed on the compressed job ("unable to open database file"); restore first'})
        else:
            f = e['duplicate']
            rem, ver = ev('d-removed', 'duplicate', f), ev('d-verified', 'duplicate', f)
            if not rem:
                continue
            v, r = ver[-1], rem[-1]
            n += 1
            entries.append({
                'id': f'M01-{gid}-{n:03d}', 'group': gid, 'type': 'verified duplicate removed (retained copy kept)', 'owner': g['owner'],
                'original': f, 'archive': v['retained'], 'archiveLocation': 'the retained compressed original (2026-11-21 cleanup)',
                'bytes': v['bytes'], 'allocatedFreed': r['allocatedFreed'], 'sha256': v['sha256'], 'mode': e['mode'], 'mtime_ns': e['mtime_ns'],
                'zstBytes': v['retainedBytes'], 'zstSha256': v['retainedSha256'], 'verified': v['checks'], 'verifiedAt': v['t'],
                'removedAt': r['t'], 'statvfsGain': r['statvfsGain'], 'restoreTested': 'streamed: the retained .zst decompresses to the duplicate\'s sha256',
                'restore': [f'cd {REPO}', f'test ! -e {f}', f'zstd -d {v["retained"]} -o {f}', f'chmod 0444 {f}', f'sha256sum {f}   # must be {v["sha256"]}']})
os.makedirs(OUT, exist_ok=True)
idx = {'kind': 'maintenance-01 archive index', 'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'repo': REPO,
       'actions': os.path.relpath(ACT, REPO), 'manifest': os.path.relpath(MAN, REPO), 'entries': entries,
       'totals': {'entries': len(entries), 'bytes': sum(e['bytes'] for e in entries), 'zstBytesKept': sum(e['zstBytes'] for e in entries if e['group'] != 'D1'),
                  'allocatedFreed': sum(e['allocatedFreed'] for e in entries), 'statvfsGain': sum(e['statvfsGain'] for e in entries)}}
json.dump(idx, open(os.path.join(OUT, 'ARCHIVE_INDEX.json'), 'w'), indent=1)
cols = ['id', 'group', 'type', 'owner', 'original', 'archive', 'bytes', 'sha256', 'zstBytes', 'zstSha256', 'ratio', 'allocatedFreed',
        'statvfsGain', 'verifiedAt', 'removedAt', 'restoreTested', 'digestFile']
with open(os.path.join(OUT, 'ARCHIVE_INDEX.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=cols, extrasaction='ignore')
    w.writeheader()
    for e in entries:
        w.writerow({**e, 'restoreTested': e['restoreTested'] if isinstance(e['restoreTested'], bool) else 'streamed'})
with open(os.path.join(OUT, 'ORIGINALS.sha256'), 'w') as f:
    for e in entries:
        f.write(f"{e['sha256']}  {e['original']}\n")
with open(os.path.join(OUT, 'ARCHIVES.sha256'), 'w') as f:
    for e in entries:
        if e['group'] != 'D1':
            f.write(f"{e['zstSha256']}  {e['archive']}\n")
print(json.dumps(idx['totals']))
