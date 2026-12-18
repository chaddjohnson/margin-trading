#!/usr/bin/env python3
"""Synthetic research outputs for the policy 2.2.0 storage-maintenance tests (no market data, no GPU).

  python3 -I storage_fixture.py gen --dir <workdir> [--corrupt j2] [--fail-unless <flag file>]
      writes research/example/{results/summary.json, cache/jobs/j{1,2}/{archive.sqlite, job.lock, dataset/D19.gb2ds(+.json)},
      cache/datasets/D19.gb2ds(+.json), cache/rows.jsonl}; deterministic (seed 7). --corrupt j2 damages j2's archive
      after its header (a corrupted archive that still has SQLite's file size); --fail-unless exits 3 (integrity) while
      the flag file is missing (a failing science stage).
"""
import argparse, hashlib, json, os, random, sqlite3, sys

ap = argparse.ArgumentParser()
ap.add_argument('cmd')
ap.add_argument('--dir', required=True)
ap.add_argument('--corrupt')
ap.add_argument('--fail-unless')
a = ap.parse_args()
if a.fail_unless and not os.path.exists(a.fail_unless):
    print(f'science stage: {a.fail_unless} missing -> integrity failure (fixture)', flush=True)
    sys.exit(3)
rnd = random.Random(7)
base = os.path.join(a.dir, 'research', 'example')
os.makedirs(os.path.join(base, 'results'), exist_ok=True)
os.makedirs(os.path.join(base, 'cache', 'datasets'), exist_ok=True)
blob = bytes(rnd.getrandbits(8) for _ in range(400_000))
side = lambda p: json.dump({'kind': 'gb2 dataset', 'door': 'D19', 'last': '2019-12-31',
                            'fileSha256': hashlib.sha256(blob).hexdigest(), 'bytes': len(blob)}, open(p + '.json', 'w'))
for rel in ('cache/datasets/D19.gb2ds',):
    p = os.path.join(base, rel)
    if not os.path.exists(p):
        open(p, 'wb').write(blob)
        side(p)
for j in ('j1', 'j2'):
    d = os.path.join(base, 'cache', 'jobs', j)
    os.makedirs(os.path.join(d, 'dataset'), exist_ok=True)
    open(os.path.join(d, 'job.lock'), 'a').close()
    ds = os.path.join(d, 'dataset', 'D19.gb2ds')
    if not os.path.exists(ds):
        open(ds, 'wb').write(blob)
        side(ds)
    db = os.path.join(d, 'archive.sqlite')
    if not os.path.exists(db):
        c = sqlite3.connect(db)
        c.execute('PRAGMA journal_mode=DELETE')
        c.execute('CREATE TABLE points (k TEXT PRIMARY KEY, v BLOB)')
        c.executemany('INSERT INTO points VALUES (?, ?)',
                      [(f'{j}-{i}', bytes(rnd.getrandbits(8) for _ in range(48)) * 6) for i in range(5000)])
        c.commit()
        c.close()
        if a.corrupt == j:
            with open(db, 'r+b') as f:
                f.seek(8192)
                f.write(b'\xff' * 65536)
rows = os.path.join(base, 'cache', 'rows.jsonl')
if not os.path.exists(rows):
    with open(rows, 'w') as f:
        for i in range(2000):
            f.write(json.dumps({'i': i}) + '\n')
json.dump({'ok': True, 'jobs': 2}, open(os.path.join(base, 'results', 'summary.json'), 'w'))
print('fixture written', flush=True)
