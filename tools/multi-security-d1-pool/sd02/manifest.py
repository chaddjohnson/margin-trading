#!/usr/bin/env python3
"""MSD1 SD02 — writes MANIFEST.json (inputs, derived tables, code and library hashes) and CHECKSUMS.sha256 (every committed
SD02 file except the checksum file itself, bundle/ and the git-ignored cache/). Verification tool (post-freeze, AM2).
   python3 -I -B tools/multi-security-d1-pool/sd02/manifest.py <repo>
"""
import hashlib, json, os, sys

SD = 'research/multi-security-d1-pool/security-discovery02'
TOOLS = 'tools/multi-security-d1-pool/sd02'


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''):
            h.update(c)
    return h.hexdigest()


def files_under(d, skip=()):
    out = []
    for base, dirs, fs in os.walk(d):
        dirs[:] = [x for x in dirs if os.path.join(base, x) not in skip and x != '__pycache__']
        for f in fs:
            out.append(os.path.join(base, f))
    return sorted(out)


def main(root):
    os.chdir(root)
    with open(f'{SD}/inputs/DATA_MANIFEST.json') as f:
        dm = json.load(f)
    syms = sorted(list(dm['minute']) + list(dm['daily']))
    daily = {s: {'path': f'{SD}/cache/daily/{s}.csv', 'bytes': os.path.getsize(f'{SD}/cache/daily/{s}.csv'),
                 'sha256': sha(f'{SD}/cache/daily/{s}.csv')} for s in syms}
    man = {
        'kind': 'MSD1 SD02 input/output manifest',
        'dataManifest': {'path': f'{SD}/inputs/DATA_MANIFEST.json', 'sha256': sha(f'{SD}/inputs/DATA_MANIFEST.json')},
        'freezes': {p: sha(p) for p in (f'{SD}/results/protocol-freeze.json', f'{SD}/results/data-freeze.json')},
        'minuteCheckManifest': {'path': f'{SD}/inputs/DATA_MANIFEST_MINUTECHECK.json',
                                'sha256': sha(f'{SD}/inputs/DATA_MANIFEST_MINUTECHECK.json')},
        'ledgers': {p: sha(p) for p in ('config/market-events/splits.json', 'research/tsla-d1-growth/data/TSLA-splits.json')},
        'derivedDailyTables (git-ignored, regenerable by extract.ts / daily.py)': daily,
        'code': {p: sha(p) for p in files_under(TOOLS)},
        'library': {p: sha(p) for p in ('src/lib/csv.ts', 'src/lib/session.ts', 'src/lib/calendar.ts', 'src/lib/corporateActions.ts',
                                        'src/lib/canonicalPrefix.ts', 'src/types/session.ts', 'scripts/download.sh',
                                        'tools/multi-security-d1-pool/sd01/sd01.py', 'tools/multi-security-d1-pool/sd01/run.py')},
    }
    with open(f'{SD}/MANIFEST.json', 'w') as f:
        json.dump(man, f, indent=1)
        f.write('\n')
    lines = [f'{sha(p)}  {p}' for p in files_under(SD, skip=(f'{SD}/cache', f'{SD}/bundle')) if not p.endswith('CHECKSUMS.sha256')]
    with open(f'{SD}/CHECKSUMS.sha256', 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print('MANIFEST.json', sha(f'{SD}/MANIFEST.json'), 'CHECKSUMS.sha256', len(lines), 'files')


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
