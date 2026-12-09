#!/usr/bin/env python3
"""MSD1 SD02 — freezes (PROTOCOL.md §15). Each record is written once, sealed 0444 and appended to results/seals.jsonl;
an existing record is never overwritten (changes are amendments).

  python3 -I -B tools/multi-security-d1-pool/sd02/freeze.py protocol <repo> <tests-note>   → results/protocol-freeze.json
  python3 -I -B tools/multi-security-d1-pool/sd02/freeze.py data     <repo> <note>         → results/data-freeze.json
"""
import datetime, hashlib, json, os, stat, sys

SD = 'research/multi-security-d1-pool/security-discovery02'
T = 'tools/multi-security-d1-pool/sd02/'
FILES = [f'{SD}/brief/BRIEF.md', f'{SD}/PROTOCOL.md', f'{SD}/AMENDMENTS.md', f'{SD}/STANDARD_ADOPTION.json',
         f'{SD}/inputs/UNIVERSE.json', f'{SD}/inputs/calendar.json', f'{SD}/results/inventory/universe-planned.csv',
         f'{SD}/storage/estimate.json', f'{SD}/storage/plan.json', f'{SD}/results/bridge/gate.json']
CODE = [T + f for f in ('universe.py', 'alpaca.py', 'acquire.py', 'extract.ts', 'daily.py', 'sd02.py', 'run.py', 'bridge.py',
                        'write_adoption.py', 'freeze.py', 'test_sd02.py')]
LIB = ['src/lib/csv.ts', 'src/lib/session.ts', 'src/lib/calendar.ts', 'src/lib/corporateActions.ts',
       'src/lib/canonicalPrefix.ts', 'src/types/session.ts', 'config/market-events/splits.json',
       'research/tsla-d1-growth/data/TSLA-splits.json', 'scripts/download.sh',
       'tools/multi-security-d1-pool/sd01/sd01.py', 'tools/multi-security-d1-pool/sd01/run.py']


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''):
            h.update(c)
    return h.hexdigest()


def seal(out, rec):
    if os.path.exists(out):
        raise SystemExit(f'{out} exists: sealed; changes need an amendment')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w') as f:
        json.dump(rec, f, indent=1, ensure_ascii=False)
        f.write('\n')
    os.chmod(out, stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH)
    h = sha(out)
    with open(f'{SD}/results/seals.jsonl', 'a') as f:
        f.write(json.dumps({'file': out, 'sha256': h, 'sealedAt': rec['frozenAt']}) + '\n')
    return h


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def main(kind, root, note):
    os.chdir(root)
    if kind == 'protocol':
        code = {p: sha(p) for p in CODE}
        digest = hashlib.sha256(''.join(f'{p} {h}\n' for p, h in sorted(code.items())).encode()).hexdigest()
        rec = {'kind': 'MSD1 SD02 freeze 1 (protocol, code, universe, rules)', 'frozenAt': now(),
               'files': {p: sha(p) for p in FILES}, 'code': code, 'codeDigest': digest, 'library': {p: sha(p) for p in LIB},
               'tests': note,
               'statement': 'Frozen before any SD02 acquisition of new market data and before any SD02 detector, event, grid, '
                            'score or rank exists on real data (except SD01\'s own pinned D24 bridge reproduction). Detector '
                            'definitions, sensitivity ranges, data-quality rules, liquidity thresholds, score weights, cohort '
                            'policy, missing-data handling, candidate policy and reporting rules are in PROTOCOL.md.'}
        h = seal(f'{SD}/results/protocol-freeze.json', rec)
        print('protocol-freeze', h, 'codeDigest', digest)
    elif kind == 'data':
        files = [f'{SD}/inputs/DATA_MANIFEST.json', f'{SD}/inputs/staging/canonical-pins.json',
                 f'{SD}/inputs/staging/snapshot.json']
        man = json.load(open(f'{SD}/inputs/DATA_MANIFEST.json'))
        rec = {'kind': 'MSD1 SD02 freeze 2 (exact data manifest, before numerical scoring)', 'frozenAt': now(),
               'files': {p: sha(p) for p in files}, 'snapshot': man['snapshot'],
               'counts': {'minute': len(man['minute']), 'daily': len(man['daily']), 'overlap': len(man['overlap']),
                          'unavailable': len(man['unavailable'])},
               'note': note}
        h = seal(f'{SD}/results/data-freeze.json', rec)
        print('data-freeze', h)
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3])
