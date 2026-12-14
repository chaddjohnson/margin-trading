#!/usr/bin/env python3
"""MSD1-SD04 AM4 stop check (read-only; no evaluation, no market data).

Independently of the TypeScript code it:
  1. reproduces the last sealed reprojection's projected GPU-job hours from its own record (the rule of PROTOCOL-1.1.0
     section 5: actual spend + (evaluation x mE + overhead x mO) x 1.01);
  2. recomputes the drift of the campaign jobs from the per-job timing log and the ledger. Two overhead bases:
     - sealed: wall - evaluation calls;
     - like-for-like: also minus the job's door phase (its symbol parse), the basis of the model's per-job overhead;
  3. projects again with the overhead multiplier on the like-for-like basis (floored at 1.25) and gives the break-even
     overhead multiplier for the planning bound;
  4. verifies every row of results/seals.jsonl (sha256 and bytes of the file as it is now);
  5. checks that AMENDMENTS.md at the AM4 freeze is a byte prefix of the current file, once the head paragraph that the
     log allows to be rewritten is put back as it was at the freeze.
Writes one JSON object to stdout and exits 1 if any check fails.
  python3 -I -B tools/multi-security-d1-pool/sd04/stop_check.py <repo>
"""
import hashlib
import json
import subprocess
import sys

R = sys.argv[1]
S = 'research/multi-security-d1-pool/security-discovery04'
MULT, ALLOW, BOUND_H, BOUND_E = 1.25, 0.01, 53.0, 36_000_000


def jl(p):
    with open(f'{R}/{p}') as f:
        return [json.loads(x) for x in f if x.strip()]


def sha(b):
    return hashlib.sha256(b).hexdigest()


out = {'problems': []}
rp = jl(f'{S}/results/plan/reprojections.jsonl')[-1]
sz = json.load(open(f'{R}/{S}/results/plan/sizing-AM4.json'))
M = sz['model']
ev = sum(x['evaluationHours'] for x in rp['remaining'])
ov = sum(x['overheadHours'] for x in rp['remaining'])
spent = rp['actual']['gpuJobHours']


def proj(mE, mO):
    return spent + (ev * mE + ov * mO) * (1 + ALLOW)


m = rp['multipliers']
sealed = proj(m['evaluation'], m['overhead'])
out['sealed'] = {
    'where': rp['where'], 'fits': rp['fits'], 'projectedHours': rp['projected']['gpuJobHours'],
    'recomputedHours': sealed, 'requested': rp['projected']['evaluations'], 'multipliers': m,
    'remainingEvaluationHoursUnmultiplied': ev, 'remainingOverheadHoursUnmultiplied': ov, 'spentHours': spent
}
if abs(sealed - rp['projected']['gpuJobHours']) > 1e-9:
    out['problems'].append('the sealed projection does not reproduce')

# drift from the timing log and the ledger (complete end rows), both overhead bases
ends = {r['job']: r for r in jl(f'{S}/results/ledger.jsonl') if r['kind'] == 'end' and r.get('outcome') == 'complete'}
door = {'C19': 'D19', 'C21': 'D21', 'C23': 'D23', 'C24': 'D24'}
spe, slc = M['secondsPerEvaluation'], M['sliceCallSeconds']
expE = actE = expO = actO = actOlfl = 0.0
jobs = []
for t in jl(f'{S}/results/plan/job-timing.jsonl'):
    e = ends.get(t['job'])
    if not e:
        continue
    d, x = door[t['cutoff']], t['timing']
    n = lambda k: x.get(k, {}).get('n', 0)
    ex = (n('census') * spe[f'nominal {d}'] + n('p1') * spe[f'p1 {d}'] + (n('p2') + n('p2RunnerUps')) * spe[f'p2 {d}']
          + (slc[f'slice-detail {d}'] if 'slices' in x else 0) + (slc[f'slice-diagnostics {d}'] if 'sliceDiagnostics' in x else 0))
    ms = sum(v['ms'] for v in x.values()) / 1000
    o = max(0.0, e['wallSeconds'] - ms)
    olfl = max(0.0, o - e.get('phases', {}).get('door', 0))
    expE += ex; actE += ms; expO += M['overheadSeconds'][f'job {d}']; actO += o; actOlfl += olfl
    jobs.append({'job': t['job'], 'wall': e['wallSeconds'], 'evaluationSeconds': ms, 'doorPhase': e.get('phases', {}).get('door'),
                 'overhead': o, 'overheadParseExcluded': olfl, 'modelOverhead': M['overheadSeconds'][f'job {d}']})
drift = {'evaluation': actE / expE, 'overheadSealedBasis': actO / expO, 'overheadParseExcluded': actOlfl / expO}
out['drift'] = {'jobs': jobs, **drift}
if abs(drift['evaluation'] - rp['drift']['evaluation']) > 1e-9 or abs(drift['overheadSealedBasis'] - rp['drift']['overhead']) > 1e-9:
    out['problems'].append('the sealed drift does not reproduce')
mE = max(MULT, drift['evaluation'])
lfl = proj(mE, max(MULT, drift['overheadParseExcluded']))
out['likeForLike'] = {
    'multipliers': {'evaluation': mE, 'overhead': max(MULT, drift['overheadParseExcluded'])},
    'projectedHours': lfl, 'fits': lfl <= BOUND_H and rp['projected']['evaluations'] <= BOUND_E,
    'marginToPlanHours': BOUND_H - lfl, 'marginToCeilingHours': 55.0 - lfl,
    # None once no overhead remains (the campaign complete): no multiplier can reach the bound
    'breakEvenOverheadMultiplier': ((BOUND_H - spent) / (1 + ALLOW) - ev * mE) / ov if ov > 0 else None
}

# seals
bad = []
rows = jl(f'{S}/results/seals.jsonl')
for r in rows:
    try:
        b = open(f"{R}/{r['file']}", 'rb').read()
    except OSError:
        bad.append(r['file']); continue
    if sha(b) != r['sha256'] or len(b) != r['bytes']:
        bad.append(r['file'])
out['seals'] = {'rows': len(rows), 'verified': len(rows) - len(bad), 'failed': bad}
if bad:
    out['problems'].append(f'{len(bad)} seal(s) do not verify')

# AMENDMENTS.md: the freeze-time file is a byte prefix of the current one, after the living head paragraph is restored
fz = json.load(open(f'{R}/{S}/results/protocol-freeze-AM4.json'))
want = fz['amendmentsLog']['sha256AtFreeze']
commit = subprocess.run(['git', '-C', R, 'log', '--format=%H', '-n', '1', '--', f'{S}/results/protocol-freeze-AM4.json'],
                        capture_output=True, text=True, check=True).stdout.strip()
then = subprocess.run(['git', '-C', R, 'show', f'{commit}:{S}/AMENDMENTS.md'], capture_output=True, check=True).stdout
now = open(f'{R}/{S}/AMENDMENTS.md', 'rb').read()
out['amendments'] = {'freezeCommit': commit, 'sha256AtFreeze': want, 'fileAtFreezeCommit': sha(then),
                     'freezeFileIsPrefix': now.startswith(then), 'bytesAtFreeze': len(then), 'bytesNow': len(now)}
if sha(then) != want:
    out['problems'].append('AMENDMENTS.md at the freeze commit does not hash to the freeze pin')
if not now.startswith(then):
    out['problems'].append('AMENDMENTS.md is not an append-only extension of its freeze-time content')

out['ok'] = not out['problems']
print(json.dumps(out, indent=1))
sys.exit(0 if out['ok'] else 1)
