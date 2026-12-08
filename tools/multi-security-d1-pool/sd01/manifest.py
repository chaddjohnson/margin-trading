#!/usr/bin/env python3
"""MSD1 SD01 — writes MANIFEST.json (inputs, code and output hashes) and CHECKSUMS.sha256 (every committed SD01 file except
the checksum file itself, bundle/ and the git-ignored cache/). Presentation/verification tool (post-freeze).
   python3 -I -B tools/multi-security-d1-pool/sd01/manifest.py <repo>
"""
import hashlib, json, os, sys

SD = 'research/multi-security-d1-pool/security-discovery01'
TOOLS = 'tools/multi-security-d1-pool/sd01'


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
    doors = json.load(open(f'{SD}/inputs/DOORS.json'))['doors']
    daily = {s: {'path': f'{SD}/cache/daily/{s}.csv', 'bytes': os.path.getsize(f'{SD}/cache/daily/{s}.csv'),
                 'sha256': sha(f'{SD}/cache/daily/{s}.csv')} for s in sorted(doors)}
    man = {
        'kind': 'MSD1 SD01 input/output manifest',
        'doors': {s: {'file': d['doorFile'], 'bytes': d['bytes'], 'sha256': d['sha256'], 'lastRowUtc': d['lastRowUtc'],
                      'canonicalFile': d['canonicalFile'], 'pinSources': d['pinSources'], 'devSplits': d['devSplits']}
                  for s, d in sorted(doors.items())},
        'ledgers': {p: sha(p) for p in ('config/market-events/splits.json', 'research/tsla-d1-growth/data/TSLA-splits.json')},
        'metadataInputs': {p: sha(p) for p in (
            'research/growth-etf-screening/results/doors/DOORS.json', 'data/vintages/study9-train-2024/projection.json',
            'research/multi-security-d1-pool/data/DOOR_PINS.json', 'research/tsla-d1-growth/data/DOOR_PINS.json',
            'research/growth-etf-screening/UNIVERSE_MANIFEST.json', 'research/multi-security-d1-pool/DATA_AUDIT.json',
            'data/stooq/manifest.json', 'config/market-data/vintages.json')},
        'derivedDailyTables (git-ignored, regenerable by extract.ts)': daily,
        'code': {p: sha(p) for p in files_under(TOOLS)},
        'library': {p: sha(p) for p in ('src/lib/csv.ts', 'src/lib/session.ts', 'src/lib/calendar.ts',
                                        'src/lib/corporateActions.ts', 'src/lib/canonicalPrefix.ts', 'src/types/session.ts')},
    }
    with open(f'{SD}/MANIFEST.json', 'w') as f:
        json.dump(man, f, indent=1)
        f.write('\n')
    lines = []
    for p in files_under(SD, skip=(f'{SD}/cache', f'{SD}/bundle')):
        if p.endswith('CHECKSUMS.sha256'):
            continue
        lines.append(f'{sha(p)}  {p}')
    with open(f'{SD}/CHECKSUMS.sha256', 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print('MANIFEST.json', sha(f'{SD}/MANIFEST.json'), 'CHECKSUMS.sha256', len(lines), 'files')


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
