"""MSD1-A04B final checks for VERIFY.md (read-only; no evaluation, no market data). Prints one JSON document:
  - doors: every opening in assignment04b/results/doors.jsonl (by door name, purpose, symbols per opening, the latest row
    of any file read, any FULL / validation door, the maximum number of symbols);
  - ledger: scenarios and replay seconds by stage, against the brief's bounds (5,000 replays, 8 h);
  - seals: count, sha256 and read-only state of every A04B seal (results/seals.jsonl); the freeze record's hashes against
    the current protocol, manifest, adoption and brief;
  - prior seals: A01 (results/seals.jsonl), A03 and A04 seal logs re-verified (sha256 + 0444), unchanged;
  - storage: free space now.
    python3 -I tools/multi-security-d1-pool/a04b/final_checks.py <repo root>
"""
import collections
import hashlib
import json
import os
import re
import stat
import sys

R = sys.argv[1]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04b')
out = {}


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def seals(log):
    n, ok, ro, differ, missing = 0, 0, 0, [], []
    if not os.path.exists(log):
        return {'entries': 0}
    for line in open(log):
        if not line.strip():
            continue
        x = json.loads(line)
        n += 1
        f = os.path.join(R, x['file'])
        if not os.path.exists(f):
            missing.append(x['file'])
            continue
        if sha(f) == x['sha256']:
            ok += 1
        else:
            differ.append(x['file'])
        if stat.S_IMODE(os.stat(f).st_mode) == 0o444:
            ro += 1
    return {'entries': n, 'ok': ok, 'readOnly': ro, 'differ': differ, 'missing': missing}


# ----- doors -----
doors = [json.loads(l) for l in open(os.path.join(A, 'results/doors.jsonl')) if l.strip()]
out['doors'] = {
    'openings': len(doors),
    'byDoor': dict(collections.Counter(d['door'].split('-')[2] for d in doors)),
    'byPurpose': dict(collections.Counter(d.get('purpose') for d in doors)),
    'maxSymbols': max(len(d['symbols']) for d in doors),
    'minSymbols': min(len(d['symbols']) for d in doors),
    'latestRowUtcRead': max(f['lastRowUtc'] for d in doors for f in d['files']),
    'latestDoorLast': max(d['last'] for d in doors),
    'fullOrValidation': sum(1 for d in doors if re.search(r'FULL|VAL|2025|2026', d['door']) or d['last'] > '2024-12-31'),
}

# ----- ledger -----
by = collections.defaultdict(lambda: {'subjects': 0, 'scenarios': 0, 'replaySeconds': 0.0, 'wallSeconds': 0.0, 'maxRssMiB': 0})
lf = os.path.join(A, 'results/ledger.jsonl')
for line in (open(lf) if os.path.exists(lf) else []):
    if not line.strip():
        continue
    x = json.loads(line)
    b = by[x['stage'] + (' (pilot)' if x.get('pilot') else '')]
    b['subjects'] += 1
    b['scenarios'] += x['scenarios']
    b['replaySeconds'] += x['replaySeconds']
    b['wallSeconds'] += x.get('wallSeconds', 0)
    b['maxRssMiB'] = max(b['maxRssMiB'], x.get('rssMiB', 0))
tot_sc = sum(v['scenarios'] for v in by.values())
tot_s = sum(v['replaySeconds'] for v in by.values())
out['ledger'] = {'byStage': {k: {**v, 'replaySeconds': round(v['replaySeconds'], 1), 'wallSeconds': round(v['wallSeconds'], 1)} for k, v in by.items()},
                 'scenarios': tot_sc, 'replaySeconds': round(tot_s, 1), 'boundScenarios': 5000, 'boundSeconds': 28800,
                 'withinBounds': tot_sc <= 5000 and tot_s <= 28800}

# ----- seals and the freeze -----
out['seals'] = seals(os.path.join(A, 'results/seals.jsonl'))
fz = os.path.join(A, 'results/protocol-freeze.json')
if os.path.exists(fz):
    f = json.load(open(fz))
    out['freeze'] = {
        't': f['t'], 'head': f['head'],
        'protocolUnchanged': sha(os.path.join(A, 'PROTOCOL.md')) == f['protocolSha256'],
        'manifestUnchanged': sha(os.path.join(A, 'MANIFEST.json')) == f['manifestSha256'],
        'adoptionUnchanged': sha(os.path.join(A, 'STANDARD_ADOPTION.json')) == f['adoptionSha256'],
        'briefUnchanged': sha(os.path.join(A, 'brief/BRIEF.md')) == f['briefSha256'],
        'baselineUnchanged': sha(os.path.join(A, 'results/baseline/reference.json')) == f['baselineSha256'],
        'codeDigest': f['codeDigest'],
    }

# ----- prior seals (A01, A03, A04) -----
out['priorSeals'] = {
    'A01': seals(os.path.join(S, 'results/seals.jsonl')),
    'A03': seals(os.path.join(S, 'assignment03/results/seals.jsonl')),
    'A04': seals(os.path.join(S, 'assignment04/results/seals.jsonl')),
}

st = os.statvfs(R)
out['storage'] = {'freeGiB': round(st.f_bavail * st.f_frsize / 2 ** 30, 2)}
print(json.dumps(out, indent=1))
