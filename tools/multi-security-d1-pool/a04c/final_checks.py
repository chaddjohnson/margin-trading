"""MSD1-A04C final checks (read-only; no evaluation). Exit 0 iff every check passes; prints one JSON line per check.
    python3 -I tools/multi-security-d1-pool/a04c/final_checks.py <repo root>
"""
import hashlib, json, os, sys
from datetime import datetime
from zoneinfo import ZoneInfo

R = sys.argv[1]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04c')
RES = os.path.join(A, 'results')
ok_all = True


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def ny_date(utc):  # the New York session date of a UTC bar time (an after-hours bar of 12-31 has a 01-01 UTC stamp)
    return datetime.fromisoformat(utc.replace('Z', '+00:00')).astimezone(ZoneInfo('America/New_York')).date().isoformat()


def report(name, ok, **kw):
    global ok_all
    ok_all &= bool(ok)
    print(json.dumps({'check': name, 'ok': bool(ok), **kw}))


# 1. seal logs of A01, A03, A04, A04B, A04C: every sealed file present, sha256 equal, 0444
for name, log in [('A01', 'results/seals.jsonl'), ('A03', 'assignment03/results/seals.jsonl'), ('A04', 'assignment04/results/seals.jsonl'),
                  ('A04B', 'assignment04b/results/seals.jsonl'), ('A04C', 'assignment04c/results/seals.jsonl')]:
    lines = [json.loads(l) for l in open(os.path.join(S, log)) if l.strip()]
    bad = []
    for s in lines:
        f = os.path.join(R, s['file'])
        if not os.path.exists(f) or sha(f) != s['sha256'] or (os.stat(f).st_mode & 0o777) != 0o444:
            bad.append(s['file'])
    report(f'seals {name}', not bad, sealed=len(lines), failed=bad[:5])

# 2. earlier assignments' checksum lists (frozen deliverables unchanged)
for name, lst in [('A01', 'CHECKSUMS.sha256'), ('A02', 'assignment02/CHECKSUMS.sha256'), ('A03', 'assignment03/CHECKSUMS.sha256'),
                  ('A04', 'assignment04/CHECKSUMS.sha256'), ('A04B', 'assignment04b/CHECKSUMS.sha256')]:
    p = os.path.join(S, lst)
    base = os.path.dirname(p)
    bad, n, missing = [], 0, 0
    for line in open(p):
        if not line.strip():
            continue
        h, f = line.rstrip('\n').split('  ', 1)
        n += 1
        fp = os.path.join(R, f) if f.split('/', 1)[0] in ('research', 'src', 'tools', 'docs', 'config') else os.path.join(base, f)
        if not os.path.exists(fp):
            missing += 1
            continue
        if sha(fp) != h:
            bad.append(f)
    report(f'checksums {name}', not bad, files=n, missing=missing, mismatched=bad[:5])

# 3. the freeze: protocol, manifest, adoption, brief unchanged since the freeze
fz = json.load(open(os.path.join(RES, 'protocol-freeze.json')))
report('freeze hashes', fz['protocolSha256'] == sha(os.path.join(A, 'PROTOCOL.md')) and fz['manifestSha256'] == sha(os.path.join(A, 'MANIFEST.json'))
       and fz['adoptionSha256'] == sha(os.path.join(A, 'STANDARD_ADOPTION.json')) and fz['briefSha256'] == sha(os.path.join(A, 'brief/BRIEF.md')),
       frozen=fz['t'], protocol=fz['protocolSha256'][:12], manifest=fz['manifestSha256'][:12])

# 4. the door log: only D19/D21/D23/D24, 1–5 distinct active symbols, never COPX, last row ≤ 2024-12-31 (development)
doors = [json.loads(l) for l in open(os.path.join(RES, 'doors.jsonl')) if l.strip()]
bad = [d['door'] for d in doors if d['last'] > '2024-12-31' or 'COPX' in d['symbols'] or not (1 <= len(d['symbols']) <= 5)
       or len(set(d['symbols'])) != len(d['symbols']) or any(f['door'] not in ('D19', 'D21', 'D23', 'D24') for f in d['files'])
       or any(ny_date(f['lastRowUtc']) > '2024-12-31' for f in d['files'])]
report('door log', not bad, openings=len(doors), purposes=sorted({d['purpose'] for d in doors}), bad=bad[:5],
       latestRowUtc=max(f['lastRowUtc'] for d in doors for f in d['files']), latestRowNewYorkDate=max(ny_date(f['lastRowUtc']) for d in doors for f in d['files']))

# 5. the ledger within the bounds
led = [json.loads(l) for l in open(os.path.join(RES, 'ledger.jsonl')) if l.strip()]
tot = sum(l['replays'] for l in led)
sec = sum(l['seconds'] for l in led)
report('budget', tot <= 5000 and sec <= 8 * 3600, replays=tot, seconds=round(sec, 2), failedBatches=sum(l.get('failed', 0) for l in led))

# 6. provenance: selections read the sealed T records; every chosen configuration has an outer replay (B0 or O)
fine = True
counts = {}
for cut in ['C19', 'C21', 'C23']:
    sel = json.load(open(os.path.join(RES, 'selection', f'{cut}.json')))
    t = os.path.join(R, sel['tRecord']['file'])
    fine &= sha(t) == sel['tRecord']['sha256']
    T = json.load(open(t))
    fine &= all(e['metrics']['door'].startswith(f"MSD1-A04C-{T['door']}-") for e in T['entries'])
    fine &= T['door'] == {'C19': 'D19', 'C21': 'D21', 'C23': 'D23'}[cut]
    b0 = {r['outer']['id'] for r in json.load(open(os.path.join(RES, 'B0', f'{cut}.json')))['rows']}
    o = {r['id'] for r in json.load(open(os.path.join(RES, 'O', f'{cut}.json')))['rows']}
    chosen = {r['id'] for r in sel['rows'] if not r['abstain']}
    missing = chosen - b0 - o
    fine &= not missing
    counts[cut] = {'choices': len(sel['rows']), 'abstain': sum(r['abstain'] for r in sel['rows']), 'distinctChosen': len(chosen), 'outerMissing': len(missing)}
report('selection provenance', fine, **counts)

# 7. identity stages
b0m = sum(json.load(open(os.path.join(RES, 'B0', f)))['mismatches'] for f in ['C19.json', 'C21.json', 'C23.json', 'cap.json'])
rr = json.load(open(os.path.join(RES, 'R', 'repeat.json')))
n10 = sum(json.load(open(os.path.join(RES, 'N10', f'{c}.json')))['a01Mismatches'] for c in ['C19', 'C21', 'C23'])
report('identity', b0m == 0 and rr['notIdentical'] == 0 and n10 == 0, b0Mismatches=b0m, repeatNotIdentical=rr['notIdentical'], repeated=len(rr['rows']), n10A01Mismatches=n10)

# 8. no COPX configuration anywhere in A04C's sealed records
copx = []
for root, _, files in os.walk(RES):
    for f in files:
        if f.endswith('.json') and f != 'baselines.json':
            txt = open(os.path.join(root, f)).read()
            if 'COPX' in txt:
                copx.append(os.path.relpath(os.path.join(root, f), A))
report('COPX absent from new configurations', not copx, files=copx[:5], note='results/audit/baselines.json quotes the historical 112-pool counts with provenance')

# 9. the historical baselines reproduce
aud = json.load(open(os.path.join(RES, 'audit', 'baselines.json')))
report('historical baselines', aud['a03']['supported'] == 0 and aud['a04']['distinctSupportedOverCaps'] == 34 and aud['a04']['distinctCopxFree'] == 16
       and min(aud['a04']['supportedPerArm'][a] for a in aud['a04']['supportedPerArm'] if a != 'OFF') == 9
       and max(aud['a04']['supportedPerArm'].values()) == 19 and aud['a04b']['aboveCeilingInEveryScenario'] == 24 and aud['a04b']['copxFreeAboveCeilingInEveryScenario'] == 12
       and aud['copxFree56']['a03OffEqualsA04Off'], a03=aud['a03'], a04=aud['a04']['supportedPerArm'], a04b=aud['a04b'])

# 10. the manifest's enumeration
m = json.load(open(os.path.join(A, 'MANIFEST.json')))
report('enumeration', m['enumeration']['pools'] == 56 and m['enumeration']['bySize'] == {'2': 15, '3': 20, '4': 15, '5': 6}
       and m['enumeration']['threeRoleCombinationsTotalPerCutoff'] == 3348 and all(len(p['symbols']) <= 5 and 'COPX' not in p['symbols'] for p in m['pools']),
       enumeration=m['enumeration'])

print(json.dumps({'all': ok_all}))
sys.exit(0 if ok_all else 2)
