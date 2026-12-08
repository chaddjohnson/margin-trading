"""MSD1-A04D final checks for VERIFY.md (read-only; no evaluation, no market data: reads only A04D's own records, logs and
attestations). Prints one JSON document:
  - doors: every opening in results/doors.jsonl (by door, by purpose, symbols per door, the latest row of any file read,
    any FULL / validation door);
  - attestations: every a04-* attestation (purpose, acceptance sha256, binary sha256, device, parity subjects identical,
    failed checks) and every sealed job record's attestation present;
  - telemetry: cpuScored, failed and capacity retries summed over every job's telemetry (the last sample per job);
  - ledger: requested, parity subjects, smoke, by stage; plus the evaluations outside the ledger (the failed S2-RM attempt
    and the interrupted P0-DET attempts' gates) for the budget statement;
  - storage: the lowest "available" reading of the storage monitor in the chain logs; compressed archives;
  - seals: count, sha256 and read-only state of every A04 seal (results/seals.jsonl).
    python3 -I tools/multi-security-d1-pool/a04d/final_checks.py <repo root>
"""
import collections
import glob
import hashlib
import json
import os
import re
import sys

R = sys.argv[1]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04d')
out = {}

# ----- doors -----
doors = [json.loads(line) for line in open(os.path.join(A, 'results/doors.jsonl'))]
by_door = collections.Counter(d['door'].split('-')[1] if d['door'].startswith('MSD1-') else d['door'] for d in doors)
last = max((f.get('lastRowUtc', '') for d in doors for f in d.get('files', [])), default='')
out['doors'] = {
    'openings': len(doors),
    'byDoor': dict(by_door),
    'maxSymbols': max(len(d['symbols']) for d in doors),
    'minSymbols': min(len(d['symbols']) for d in doors),
    'latestRowUtcRead': last,
    'latestDoorLast': max(d['last'] for d in doors),
    'fullOrValidation': sum(1 for d in doors if re.search(r'FULL|VAL|2025|2026', d['door'])),
    'copxOpenings': sum(1 for d in doors if 'COPX' in d['symbols']),
    'lastAfterDevelopment': sum(1 for d in doors if str(d['last']) > '2024-12-31'),
    'nonOfficial': sum(1 for d in doors if re.search(r'diagnostic|probe', json.dumps(d))),
}

# ----- attestations -----
att = sorted(glob.glob(os.path.join(S, 'results/gpu-attestations/a04d-*.json')))
acc, binaries, devices, purposes = collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter()
parity_bad, failed_checks = [], []
for f in att:
    a = json.load(open(f))
    acc[a['acceptance'].get('sha256', '?')] += 1
    binaries[a['binary'].get('sha256', '?')] += 1
    devices[a['device'].get('uuid', '?')] += 1
    purposes[a['purpose']] += 1
    p = a['parity']
    if p['subjects'] != p['identical']:
        parity_bad.append(os.path.basename(f))
    for c in a.get('checks', []):
        if isinstance(c, dict) and c.get('ok') is False:
            failed_checks.append((os.path.basename(f), c.get('name')))
records = [f for st in ('P0-DET', 'S1', 'F19', 'F21', 'F23', 'F24', 'S1-SEL') for f in glob.glob(os.path.join(A, 'results', st, '*.json'))]
missing_att = []
for f in records:
    r = json.load(open(f))
    if 'attestation' in r and not os.path.exists(os.path.join(R, r['attestation'])):
        missing_att.append(os.path.relpath(f, R))
out['attestations'] = {
    'files': len(att),
    'purposes': dict(purposes),
    'acceptanceSha256': dict(acc),
    'binarySha256': dict(binaries),
    'devices': dict(devices),
    'parityNotIdentical': parity_bad,
    'failedChecks': failed_checks,
    'sealedRecordsChecked': len(records),
    'recordsWithMissingAttestation': missing_att,
}

# ----- telemetry (the last sample of each job: cumulative counters) -----
tel = collections.Counter()
jobs = 0
for f in glob.glob(os.path.join(A, 'results/jobs/*/telemetry.jsonl')) + glob.glob(os.path.join(A, 'results/superseded/*/jobs/*/telemetry.jsonl')):
    lines = [json.loads(x) for x in open(f) if x.strip()]
    if not lines:
        continue
    jobs += 1
    for k in ('cpuScored', 'failed', 'capacityRetries', 'gpuReturned', 'submitted'):
        tel[k] += max(int(x.get(k, 0) or 0) for x in lines)
    tel['uuidMismatch'] += sum(1 for x in lines if x.get('uuidMatches') is False)
out['telemetry'] = {'jobDirectories': jobs, **tel, 'note': 'per job directory the maximum of each cumulative counter over its samples (a resumed job continues in the same directory)'}

# ----- ledger and evaluations outside it -----
L = [json.loads(x) for x in open(os.path.join(A, 'results/ledger.jsonl'))]
st = collections.defaultdict(collections.Counter)
for x in L:
    c = st[x['stage']]
    c['jobs'] += 1
    c['requested'] += x['requested']
    c['paritySubjects'] += x['paritySubjects']
    c['smoke'] += x['smoke']
    c['wallSeconds'] += x.get('wallSeconds') or 0
total = sum(x['requested'] + x['paritySubjects'] + x['smoke'] for x in L)
outside = []
for f in glob.glob(os.path.join(A, 'results/superseded/*/progress.json')):
    p = json.load(open(f))
    outside.append({'what': os.path.relpath(f, A), 'fresh': p['body']['fresh'], 'paritySubjects': 28, 'smoke': 1})
out['ledger'] = {
    'lines': len(L),
    'byStage': {k: dict(v) for k, v in st.items()},
    'counted': total,
    'ceiling': 2_000_000,
    'outsideLedger': outside,
    'countedPlusOutside': total + sum(o['fresh'] + o['paritySubjects'] + o['smoke'] for o in outside),
}

# ----- storage -----
avail = []
for f in glob.glob(os.path.join(A, 'cache/logs/*.log')):
    for line in open(f, errors='replace'):
        m = re.search(r'available ([0-9.]+) GiB', line)
        if m:
            avail.append(float(m.group(1)))
zst = glob.glob(os.path.join(A, 'cache/jobs/*/archive.sqlite.zst'))
raw = glob.glob(os.path.join(A, 'cache/jobs/*/archive.sqlite'))
actions = [json.loads(x) for x in open(os.path.join(A, 'storage/JOB_ACTIONS.jsonl'))]
out['storage'] = {
    'monitorReadings': len(avail),
    'lowestAvailableGiB': min(avail) if avail else None,
    'compressedArchives': len(zst),
    'compressedBytes': sum(os.path.getsize(f) for f in zst),
    'uncompressedArchivesLeft': [os.path.relpath(f, A) for f in raw],
    'jobActions': len(actions),
    'jobActionKinds': dict(collections.Counter(a.get('action', a.get('kind', '?')) for a in actions)),
}

# ----- A04 seals -----
seals = [json.loads(x) for x in open(os.path.join(A, 'results/seals.jsonl'))]
ok = ro = 0
bad = []
for s in seals:
    f = os.path.join(R, s['file'])
    h = hashlib.sha256(open(f, 'rb').read()).hexdigest()
    if h == s['sha256']:
        ok += 1
    else:
        bad.append(s['file'])
    if os.stat(f).st_mode & 0o222 == 0:
        ro += 1
out['seals'] = {'entries': len(seals), 'ok': ok, 'readOnly': ro, 'differ': bad,
                'byStage': dict(collections.Counter(s['stage'].split(' ')[0] for s in seals))}

# ----- the NON-OFFICIAL CPU diagnostic ledger (<= 5,000 replays) -----
cl = os.path.join(A, 'diagnostics/cpu-ledger.jsonl')
cpu = [json.loads(x) for x in open(cl)] if os.path.exists(cl) else []
out['cpuDiagnostic'] = {'lines': len(cpu), 'replays': sum(int(x.get('runs', 1)) for x in cpu), 'ceiling': 5_000,
                        'byPart': dict(collections.Counter(x.get('part', '?') for x in cpu))}

print(json.dumps(out, indent=1))
