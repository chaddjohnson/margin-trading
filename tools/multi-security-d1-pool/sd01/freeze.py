#!/usr/bin/env python3
"""MSD1 SD01 — writes and seals results/protocol-freeze.json (hashes of the brief, protocol, adoption, inputs, code and
the imported canonical library files). Refuses to overwrite an existing freeze.
   python3 -I tools/multi-security-d1-pool/sd01/freeze.py <repo> <tests-note>
"""
import hashlib, json, os, stat, sys, datetime

SD = 'research/multi-security-d1-pool/security-discovery01'
FILES = [f'{SD}/brief/BRIEF.md', f'{SD}/PROTOCOL.md', f'{SD}/AMENDMENTS.md', f'{SD}/STANDARD_ADOPTION.json',
         f'{SD}/inputs/DOORS.json', f'{SD}/results/inventory/inventory.json', f'{SD}/results/inventory/inventory.csv',
         f'{SD}/storage/estimate.json']
CODE = ['tools/multi-security-d1-pool/sd01/' + f for f in
        ('build_inputs.py', 'extract.ts', 'sd01.py', 'run.py', 'write_adoption.py', 'freeze.py', 'test_sd01.py',
         'tests/doors.test.ts')]
LIB = ['src/lib/csv.ts', 'src/lib/session.ts', 'src/lib/calendar.ts', 'src/lib/corporateActions.ts',
       'src/lib/canonicalPrefix.ts', 'src/types/session.ts', 'config/market-events/splits.json',
       'research/tsla-d1-growth/data/TSLA-splits.json']


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def main(root, tests_note):
    os.chdir(root)
    out = f'{SD}/results/protocol-freeze.json'
    if os.path.exists(out):
        raise SystemExit(f'{out} exists: the freeze is sealed; changes need an amendment')
    code = {p: sha(p) for p in CODE}
    digest = hashlib.sha256(''.join(f'{p} {h}\n' for p, h in sorted(code.items())).encode()).hexdigest()
    rec = {'kind': 'MSD1 SD01 protocol freeze', 'frozenAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
           'files': {p: sha(p) for p in FILES}, 'code': code, 'codeDigest': digest, 'library': {p: sha(p) for p in LIB},
           'tests': tests_note,
           'statement': 'Frozen before any real-data extraction, event, grid, score or rank exists. Later changes are '
                        'append-only amendments (AMENDMENTS.md); presentation tools written later never change a metric.'}
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w') as f:
        json.dump(rec, f, indent=1)
        f.write('\n')
    os.chmod(out, stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH)
    h = sha(out)
    with open(f'{SD}/results/seals.jsonl', 'a') as f:
        f.write(json.dumps({'file': out, 'sha256': h, 'sealedAt': rec['frozenAt']}) + '\n')
    print(out, h, 'codeDigest', digest)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
