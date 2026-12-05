#!/usr/bin/env python3
"""MSD1-A02 S3: verify the study's data pins against the local canonical files WITHOUT parsing a price.

For each of the seven symbols: the canonical file's current size/sha256 against A01's DOOR_PINS canonical record; each
A01 door (D19-D24) as (a) its cut file (size, sha256, last row before the cap) and (b) a byte prefix of today's canonical
file; the STANDARD_ADOPTION dataPins (through 2026-10-23) as byte prefixes (hash only: the validation-window bytes are
hashed, never parsed). Also lists the vintage registry coverage. Output: JSON on stdout.
  python3 -I tools/multi-security-d1-pool/a02/data_check.py <repo root>
"""
import hashlib, json, os, sys

root = sys.argv[1]
study = os.path.join(root, 'research/multi-security-d1-pool')
pins = json.load(open(os.path.join(study, 'data/DOOR_PINS.json')))
adoption = json.load(open(os.path.join(study, 'STANDARD_ADOPTION.json')))
vint = json.load(open(os.path.join(root, 'config/market-data/vintages.json')))['symbols']
caps = {'D19': '2020-01-01T05:00:00Z', 'D21': '2022-01-01T05:00:00Z', 'D23': '2024-01-01T05:00:00Z', 'D24': '2025-01-01T05:00:00Z'}


def sha_prefix(path, n):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        left = n
        while left > 0:
            b = f.read(min(1 << 22, left))
            if not b:
                return None
            h.update(b)
            left -= len(b)
    return h.hexdigest()


def sha_file(path):
    return sha_prefix(path, os.path.getsize(path))


def last_row_time(path):
    size = os.path.getsize(path)
    with open(path, 'rb') as f:
        f.seek(max(0, size - 300))
        tail = f.read().decode('utf8').strip().split('\n')[-1]
    return tail.split(',')[0].replace('"', '')


out = {'kind': 'MSD1-A02 data pin check (hash-only for bytes after 2024-12-31)', 'symbols': {}, 'ok': True}
for sym, sp in pins['symbols'].items():
    canon = os.path.join(root, sp['canonical']['file'])
    size = os.path.getsize(canon)
    sha = sha_file(canon)
    r = {
        'canonical': {'file': sp['canonical']['file'], 'bytesNow': size, 'sha256Now': sha, 'bytesA01': sp['canonical']['bytes'],
                      'sha256A01': sp['canonical']['sha256'], 'unchangedSinceA01': size == sp['canonical']['bytes'] and sha == sp['canonical']['sha256'],
                      'a01IsPrefixOfNow': sha_prefix(canon, sp['canonical']['bytes']) == sp['canonical']['sha256']},
        'doors': {}, 'dataPin20261023': None,
        'vintageRegistry': [v['latestCompleteSession'] for v in vint.get(sym, [])] or None,
    }
    for d, p in sp['doors'].items():
        df = os.path.join(study, 'cache/doors', f'{sym}-{d}.csv')
        cut_ok = os.path.exists(df) and os.path.getsize(df) == p['bytes'] and sha_file(df) == p['sha256']
        lr = last_row_time(df) if os.path.exists(df) else None
        r['doors'][d] = {'bytes': p['bytes'], 'sha256': p['sha256'], 'sessions': p['sessions'], 'cutFileOk': cut_ok,
                         'lastRowUtc': lr, 'lastRowOk': lr == p['lastRowUtc'] and lr < caps[d],
                         'prefixOfCanonical': sha_prefix(canon, p['bytes']) == p['sha256']}
        if not (cut_ok and r['doors'][d]['lastRowOk'] and r['doors'][d]['prefixOfCanonical']):
            out['ok'] = False
    dp = adoption['dataPins'][sym]
    r['dataPin20261023'] = {'bytes': dp['bytes'], 'sha256': dp['sha256'], 'prefixOfCanonical': sha_prefix(canon, dp['bytes']) == dp['sha256']}
    if not (r['canonical']['a01IsPrefixOfNow'] and r['dataPin20261023']['prefixOfCanonical']):
        out['ok'] = False
    out['symbols'][sym] = r
out['splitsLedger'] = {'file': pins['splitsLedger']['file'], 'sha256Pinned': pins['splitsLedger']['sha256'],
                       'sha256Now': sha_file(os.path.join(root, pins['splitsLedger']['file']))}
out['splitsLedger']['ok'] = out['splitsLedger']['sha256Now'] == out['splitsLedger']['sha256Pinned']
out['ok'] = out['ok'] and out['splitsLedger']['ok']
print(json.dumps(out, indent=1))
