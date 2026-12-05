#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): read-only file inventory of the project (one device, symlinks never followed).

  python3 -I inventory.py <repo> <out listing .tsv> <out summary .json>

Per file: path, git class (tracked / untracked / ignored), bytes, allocated bytes (st_blocks*512), mtime (UTC), nlink,
inode, type. Summary: totals by class, by area (depth 2 and 3), by artifact type, the top 60 files, hard links,
sparse files, symlinks. Writes only its two outputs.
"""
import json, os, stat, subprocess, sys, time, collections

REPO, OUT, SUM = os.path.realpath(sys.argv[1]), sys.argv[2], sys.argv[3]
dev = os.lstat(REPO).st_dev
git = lambda *a: subprocess.run(['git', '-C', REPO, *a], capture_output=True).stdout.split(b'\0')
tracked = {p.decode() for p in git('ls-files', '-z') if p}
untracked = {p.decode() for p in git('ls-files', '-z', '-o', '--exclude-standard') if p}


def kind(p):
    b = os.path.basename(p)
    for suf in ('.sqlite.zst', '.tar.zst', '.jsonl.zst', '.sqlite-wal', '.sqlite-shm', '.gb2ds.json', '.gb3ds.json'):
        if b.endswith(suf):
            return suf
    e = os.path.splitext(b)[1].lower()
    return e or '(none)'


rows, links, sparse, symlinks, other_dev = [], [], [], [], []
for root, dirs, files in os.walk(REPO):
    keep = []
    for d in dirs:
        p = os.path.join(root, d)
        st = os.lstat(p)
        if stat.S_ISLNK(st.st_mode):
            symlinks.append((os.path.relpath(p, REPO), os.readlink(p)))
        elif st.st_dev != dev:
            other_dev.append(os.path.relpath(p, REPO))
        else:
            keep.append(d)
    dirs[:] = keep
    for f in files:
        p = os.path.join(root, f)
        rel = os.path.relpath(p, REPO)
        st = os.lstat(p)
        if stat.S_ISLNK(st.st_mode):
            symlinks.append((rel, os.readlink(p)))
            continue
        if not stat.S_ISREG(st.st_mode):
            continue
        cls = 'tracked' if rel in tracked else 'untracked' if rel in untracked else 'ignored'
        alloc = st.st_blocks * 512
        if st.st_nlink > 1:
            links.append((rel, st.st_ino, st.st_nlink))
        if st.st_size > 1 << 20 and alloc < st.st_size * 0.9:
            sparse.append((rel, st.st_size, alloc))
        rows.append((rel, cls, st.st_size, alloc, st.st_mtime, st.st_nlink, st.st_ino, kind(rel)))

with open(OUT, 'w') as o:
    o.write('path\tclass\tbytes\tallocated\tmtime_utc\tnlink\tinode\ttype\n')
    for r in sorted(rows):
        o.write('\t'.join([r[0], r[1], str(r[2]), str(r[3]), time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(r[4])), str(r[5]), str(r[6]), r[7]]) + '\n')

G = 2 ** 30
agg = lambda keyf: sorted(((k, {'files': v[0], 'bytes': v[1], 'allocated': v[2], 'GiB': round(v[2] / G, 3)}) for k, v in
                           _agg(keyf).items()), key=lambda kv: -kv[1]['allocated'])


def _agg(keyf):
    d = collections.defaultdict(lambda: [0, 0, 0])
    for r in rows:
        k = keyf(r)
        if k is None:
            continue
        d[k][0] += 1; d[k][1] += r[2]; d[k][2] += r[3]
    return d


area = lambda n: (lambda r: '/'.join(r[0].split('/')[:n]) if r[0].count('/') >= n else '/'.join(r[0].split('/')[:-1]) or '.')
seen_inodes = set()
summary = {
    'generated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'repo': REPO,
    'files': len(rows), 'bytes': sum(r[2] for r in rows), 'allocated': sum(r[3] for r in rows),
    'byClass': dict(agg(lambda r: r[1])),
    'byArea2': dict(agg(area(2))[:80]),
    'byArea3': dict(agg(area(3))[:150]),
    'byType': dict(agg(lambda r: r[7])[:40]),
    'byTypeIgnored': dict(agg(lambda r: r[7] if r[1] == 'ignored' else None)[:40]),
    'top60': [{'path': r[0], 'class': r[1], 'bytes': r[2], 'allocated': r[3], 'mtime': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(r[4]))}
              for r in sorted(rows, key=lambda r: -r[3])[:60]],
    'hardLinks': links[:200], 'hardLinkCount': len(links), 'sparse': sparse[:200], 'symlinks': symlinks[:200],
    'symlinkCount': len(symlinks), 'otherDeviceDirs': other_dev,
}
json.dump(summary, open(SUM, 'w'), indent=1)
print(json.dumps({k: summary[k] for k in ('files', 'bytes', 'allocated', 'byClass', 'hardLinkCount', 'symlinkCount', 'otherDeviceDirs')}, indent=1))
print('sparse', len(sparse), sparse[:5])
