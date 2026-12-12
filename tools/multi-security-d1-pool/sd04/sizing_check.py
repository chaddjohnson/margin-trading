#!/usr/bin/env python3
# MSD1-SD04 AM3 — independent recomputation of the sealed sizing (brief §5: "independently recompute from counts and
# timing table"). Standard library only; reads the RAW timing tables (per-call n/fresh/ms and per-job ledger phases of the
# sealed AM3 timing records, the batched calls of the original pilot records), the ledger and the sealed sizing record's
# per-cutoff counts; recomputes every measurement, the per-door model, the per-cutoff seconds, the three scenarios, the
# requested total and the decision under PROTOCOL-1.1.0.md §4, and compares each with the sealed values (|Δ| ≤ 1e-9
# relative). It then quantifies alternatives for the owner — computed, NEVER applied (each needs the owner's approval).
#
#   python3 -I tools/multi-security-d1-pool/sd04/sizing_check.py <security-discovery04 dir> [--record AM3|AM4] [--out <json>]
#
# --record AM4 (PROTOCOL-1.2.0.md §3.5): the same independent recomputation compared with results/plan/sizing-AM4.json
# under the AM4 planning bound 53.0 h (hard 55 h, 36 M / 40 M unchanged), plus: every input's sha256 against the hashes
# pinned in sizing-AM3.json, the AM4 record's model, measurements, counts and totals equal to the AM3 record's, and its
# margins. The owner alternatives of the AM3 STOP are not recomputed in this mode (the owner decided AM4).
import hashlib
import json
import math
import sys
from pathlib import Path

base = Path(sys.argv[1])
out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else None
RECORD = sys.argv[sys.argv.index('--record') + 1] if '--record' in sys.argv else 'AM3'
if RECORD not in ('AM3', 'AM4'):
    sys.exit('--record AM3|AM4')
R = base / 'results'
sizing = json.loads((R / 'plan' / f'sizing-{RECORD}.json').read_text())
DOORS = ['D19', 'D21', 'D23', 'D24']
CUT = {'C19': 'D19', 'C21': 'D21', 'C23': 'D23', 'C24': 'D24'}
PLAN_H, PLAN_N, HARD_H, HARD_N = (49.5 if RECORD == 'AM3' else 53.0), 36_000_000, 55.0, 40_000_000
MUL, ALLOW = 1.25, 0.01
GATE = 29
JOBS_PER_ROUND = 462
P2_PER_CENTRE = 394  # 1 centre + the confirm families (1,182 items per 3 centres in every timing call)
RUNNER_UP_CENTRES = 1023  # K = 1 per subset (worst case)
SLICE_DIAG_CALLS = 50

timing = {d: json.loads((R / 'pilot-am3' / f'timing-{d}.json').read_text())['jobs'] for d in DOORS}
orig = {d: json.loads((R / 'pilot' / f'pilot-{d}.json').read_text())['modes'] for d in ('D19', 'D24')}

# ----- measurements (raw → seconds) -----
rate_calls = {'nominal': (['nominal-five'], ['census']), 'p1': (['p1-two', 'p1-five'], ['p1RoundA', 'p1RoundB']),
              'p2': (['p2-two', 'p2-five'], ['p2', 'p2RunnerUp'])}
rates, slice_calls, job_oh, first_sur, parse11 = {}, {}, {}, {}, {}
rate_src = {}
for d in DOORS:
    for mode, (ok, ak) in rate_calls.items():
        xs, src = [], []
        for k in ok:
            x = orig.get(d, {}).get(k)
            if x and x['fresh'] > 0:
                xs.append(x['ms'] / 1000 / x['fresh'])
                src.append(f'pilot-{d}:{k}')
        for j in timing[d]:
            for k in ak:
                x = j['calls'].get(k)
                if x and x['fresh'] > 0:
                    xs.append(x['ms'] / 1000 / x['fresh'])
                    src.append(f'timing-{d}:{j["id"]}:{k}')
        rates[f'{mode} {d}'] = xs
        rate_src[f'{mode} {d}'] = src
    for mode, ok, ak in (('slice-detail', 'slice-detail', 'sliceDetail'), ('slice-diagnostics', 'slice-diagnostics', 'sliceDiagnostics')):
        xs = []
        if d in orig and ok in orig[d]:
            xs.append(orig[d][ok]['ms'] / 1000)
        xs += [j['calls'][ak]['ms'] / 1000 for j in timing[d] if ak in j['calls']]
        if xs:
            slice_calls[f'{mode} {d}'] = xs
    J = {j['id']: j for j in timing[d]}
    memo = J['J3']['ledger']['phases']['door']
    ev = lambda j: sum(x['ms'] for x in j['calls'].values()) / 1000
    parse = lambda j: max(0.0, j['ledger']['phases']['door'] - memo)
    oh = lambda j: j['ledger']['wallSeconds'] - ev(j) - parse(j)
    job_oh[d] = [oh(J[i]) for i in ('J2', 'J3', 'J4')]
    first_sur[d] = [max(0.0, oh(J['J1']) - max(job_oh[d]))]
    parse11[d] = [(parse(J['J1']) + parse(J['J2'])) * 11 / 10]


def model(d, p2_rate=None):
    return {
        'nominal': max(rates[f'nominal {d}']),
        'p1': max(rates[f'p1 {d}']),
        'p2': max(rates[f'p2 {d}']) if p2_rate is None else p2_rate,
        'sd': 0.0 if d == 'D19' else max(slice_calls[f'slice-detail {d}']),
        'sg': 0.0 if d == 'D19' else max(slice_calls[f'slice-diagnostics {d}']),
        'job': max(job_oh[d]),
        'first': max(first_sur[d]),
        'parse': max(parse11[d]),
    }


counts = {x['cutoff']: x['counts'] for x in sizing['counts']}


def seconds(c, n, m, p2_split=None):
    p2 = n['p2Evaluations'] * m['p2'] if p2_split is None else p2_split
    ev = n['census'] * m['nominal'] + n['p1Evaluations'] * m['p1'] + p2 + n['sliceDetailCalls'] * m['sd'] + n['sliceDiagnosticCalls'] * m['sg']
    ov = n['jobs'] * m['job'] + n['roundProcesses'] * (m['parse'] + m['first'])
    return ev, ov


def requested(c, n):
    slices = 0 if c == 'C19' else 2 * 1023
    diags = 0 if c == 'C19' else SLICE_DIAG_CALLS * 256
    return n['census'] + n['p1Evaluations'] + n['p2Evaluations'] + slices + diags + n['gateCharges']


# ----- spend (the ledger: every end row; every start paired) -----
rows = [json.loads(l) for l in (R / 'ledger.jsonl').read_text().splitlines() if l.strip()]
ends = [r for r in rows if r.get('kind') == 'end']
starts = [r for r in rows if r.get('kind') == 'start']
spent_h = sum(r['wallSeconds'] for r in ends) / 3600
spent_n = sum(r['requested'] + r.get('gateCharge', GATE) for r in ends)


def project(cnt=counts, scen=None, p2_mode='max', jobs_override=None):
    ev = ov = 0.0
    req = 0
    for c, d in CUT.items():
        n = dict(cnt[c])
        if jobs_override:
            n.update(jobs_override(c, n))
        m = model(d)
        p2_split = None
        if p2_mode == 'shape':
            batched = max(r for r, s in zip(rates[f'p2 {d}'], rate_src[f'p2 {d}']) if not s.endswith('p2RunnerUp'))
            small = max(r for r, s in zip(rates[f'p2 {d}'], rate_src[f'p2 {d}']) if s.endswith('p2RunnerUp'))
            ru = min(n['p2Evaluations'], n.get('runnerUpCentres', RUNNER_UP_CENTRES) * P2_PER_CENTRE)
            p2_split = (n['p2Evaluations'] - ru) * batched + ru * small
        e, o = seconds(c, n, m, p2_split)
        ev += e
        ov += o
        req += requested(c, n)
    out = {}
    for k, (me, mo) in {'expected': (1, 1), 'evaluation125': (MUL, 1), 'binding': (MUL, MUL)}.items():
        f = (ev * me + ov * mo) * (1 + ALLOW) / 3600
        out[k] = {'evaluationHours': ev * me / 3600, 'overheadHours': ov * mo / 3600, 'forecastHours': f, 'totalHours': spent_h + f}
    total_req = spent_n + math.ceil(req * (1 + ALLOW))
    b = out['binding']['totalHours']
    return {'scenarios': out, 'forecastRequested': req, 'requested': total_req,
            'decision': 'GO' if b <= PLAN_H and total_req <= PLAN_N else 'STOP',
            'withinHard': b <= HARD_H and total_req <= HARD_N}


base_p = project()

# ----- comparison with the sealed record -----
checks = []


def close(a, b):
    return abs(a - b) <= 1e-9 * max(1.0, abs(a), abs(b))


def cmp(name, mine, sealed):
    ok = (mine == sealed) if isinstance(mine, (str, int)) and not isinstance(mine, bool) and isinstance(sealed, (str, int)) else close(float(mine), float(sealed))
    checks.append({'check': name, 'independent': mine, 'sealed': sealed, 'ok': ok})


for k, xs in rates.items():
    cmp(f'rates {k} (max)', max(xs), max(sizing['measurements']['rates'][k]))
    cmp(f'rates {k} (n)', len(xs), len(sizing['measurements']['rates'][k]))
for k, xs in slice_calls.items():
    cmp(f'sliceCalls {k} (max)', max(xs), max(sizing['measurements']['sliceCalls'][k]))
for d in DOORS:
    cmp(f'job overhead {d}', max(job_oh[d]), sizing['model']['overheadSeconds'][f'job {d}'])
    cmp(f'first-job surplus {d}', max(first_sur[d]), sizing['model']['overheadSeconds'][f'first {d}'])
    cmp(f'parse11 {d}', max(parse11[d]), sizing['model']['parseSeconds'][d])
for k in ('expected', 'evaluation125', 'binding'):
    for f in ('evaluationHours', 'overheadHours', 'forecastHours', 'totalHours'):
        cmp(f'{k} {f}', base_p['scenarios'][k][f], sizing['scenarios'][k][f])
cmp('forecast requested (before allowance)', base_p['forecastRequested'], sizing['worstCaseRequestedBeforeAllowance'])
cmp('requested (cumulative)', base_p['requested'], sizing['requested'])
cmp('spent GPU-job hours', spent_h, sizing['spent']['gpuJobHours'])
cmp('spent requested', spent_n, sizing['spent']['requested'])
cmp('decision', base_p['decision'], sizing['decision'])
checks.append({'check': 'ledger starts = ends (no unpaired job)', 'independent': [len(starts), len(ends)], 'sealed': sizing['spent']['jobs'], 'ok': len(starts) == len(ends) == sizing['spent']['jobs']})

# count identities (frozen design): P2 = (1,023 × 2 + 950) × 394; C24 census = Σ by size (brief §3)
for c in CUT:
    n = counts[c]
    checks.append({'check': f'{c} P2 = 2,996 × 394', 'independent': 2996 * 394, 'sealed': n['p2Evaluations'], 'ok': n['p2Evaluations'] == 2996 * 394})
    checks.append({'check': f'{c} jobs = 3 × 462; gates = jobs × 29', 'independent': [3 * 462, 3 * 462 * GATE], 'sealed': [n['jobs'], n['gateCharges']], 'ok': n['jobs'] == 1386 and n['gateCharges'] == 1386 * GATE})
checks.append({'check': 'C24 census = 51 + 1,181 + 16,391 + 151,491 + 978,985', 'independent': 51 + 1181 + 16391 + 151491 + 978985, 'sealed': counts['C24']['census'], 'ok': counts['C24']['census'] == 51 + 1181 + 16391 + 151491 + 978985})

# AM4 only: the same sealed inputs and identical model as the AM3 record; the AM4 identity and margins
if RECORD == 'AM4':
    am3 = json.loads((R / 'plan' / 'sizing-AM3.json').read_text())
    repo = base.parents[2]
    for x in am3['inputs']['originalPilot'] + am3['inputs']['timing']:
        h = hashlib.sha256((repo / x['file']).read_bytes()).hexdigest()
        checks.append({'check': f"input sha256 {x['file'].split('/')[-1]} = AM3 pin", 'independent': h, 'sealed': x['sha256'], 'ok': h == x['sha256']})
    hl = hashlib.sha256((R / 'ledger.jsonl').read_bytes()).hexdigest()
    checks.append({'check': 'ledger sha256 = the AM4 record input', 'independent': hl, 'sealed': sizing['inputs']['ledger']['sha256'], 'ok': hl == sizing['inputs']['ledger']['sha256']})
    for k in ('measurements', 'model', 'counts', 'worstCaseRequestedBeforeAllowance', 'requested', 'scenarios'):
        same = json.dumps(sizing[k], sort_keys=True) == json.dumps(am3[k], sort_keys=True)
        checks.append({'check': f'AM4 {k} = AM3 {k}', 'independent': same, 'sealed': True, 'ok': same})
    checks.append({'check': 'AM4 identity (amendment, plan bounds, ceilings)', 'independent': [sizing.get('amendment'), sizing.get('planBounds'), sizing.get('ceilings')],
                   'sealed': ['AM4', {'evaluations': PLAN_N, 'gpuJobHours': 53}, {'evaluations': HARD_N, 'gpuJobHours': 55}],
                   'ok': sizing.get('amendment') == 'AM4' and sizing.get('planBounds') == {'evaluations': PLAN_N, 'gpuJobHours': 53} and sizing.get('ceilings') == {'evaluations': HARD_N, 'gpuJobHours': 55}})
    fz = R / 'protocol-freeze-AM4.json'
    hf = hashlib.sha256(fz.read_bytes()).hexdigest()
    checks.append({'check': 'freeze = sha256(protocol-freeze-AM4.json)', 'independent': hf, 'sealed': sizing.get('freeze'), 'ok': hf == sizing.get('freeze')})
    bb = base_p['scenarios']['binding']['totalHours']
    cmp('margin binding → planning bound (h)', PLAN_H - bb, sizing['margins']['bindingToPlanBoundHours'])
    cmp('margin binding → hard ceiling (h)', HARD_H - bb, sizing['margins']['bindingToHardCeilingHours'])
    cmp('margin requested → planning bound', PLAN_N - base_p['requested'], sizing['margins']['requestedToPlanBound'])
    for k, v in (('plan', 'A' if base_p['decision'] == 'GO' else None), ('runnerUps', 1 if base_p['decision'] == 'GO' else 0), ('diagnosticDraws', 256 if base_p['decision'] == 'GO' else 0)):
        checks.append({'check': f'AM4 {k}', 'independent': v, 'sealed': sizing.get(k), 'ok': v == sizing.get(k)})

# ----- what drives the binding total (expected-model seconds, before multipliers) -----
drivers = {}
for c, d in CUT.items():
    n, m = counts[c], model(d)
    drivers[c] = {
        'census': n['census'] * m['nominal'] / 3600, 'p1': n['p1Evaluations'] * m['p1'] / 3600, 'p2': n['p2Evaluations'] * m['p2'] / 3600,
        'sliceDetail': n['sliceDetailCalls'] * m['sd'] / 3600, 'sliceDiagnostics': n['sliceDiagnosticCalls'] * m['sg'] / 3600,
        'jobOverhead': n['jobs'] * m['job'] / 3600, 'roundProcesses': n['roundProcesses'] * (m['parse'] + m['first']) / 3600,
    }
p2_detail = {d: {'max': max(rates[f'p2 {d}']), 'argmax': rate_src[f'p2 {d}'][rates[f'p2 {d}'].index(max(rates[f'p2 {d}']))],
                 'batchedMax': max(r for r, s in zip(rates[f'p2 {d}'], rate_src[f'p2 {d}']) if not s.endswith('p2RunnerUp'))} for d in DOORS}

# ----- alternatives (computed, NOT applied; every one needs the owner's explicit approval; AM3 mode only) -----
alts = {}
b = base_p['scenarios']['binding']['totalHours']
alts['A1 planning bound raised (hard 55 h / 40 M unchanged)'] = {
    'minimumPlanningHours': math.ceil(b * 100) / 100, 'binding': b,
    'reserveToHardHours': HARD_H - b, 'reserveShareOfHard': (HARD_H - b) / HARD_H, 'decisionUnderFrozenModel': 'GO if the planning bound ≥ the binding total'}
sh = project(p2_mode='shape')
alts['A2 sizing rule: shape-specific P2 rate (single-centre runner-up call rate only on round-C runner-up P2)'] = {
    'scenarios': sh['scenarios'], 'requested': sh['requested'], 'decision': sh['decision'],
    'note': 'a rule change after the timing result: needs owner approval; round-C runner-up P2 = 1,023 × 394 per cutoff at the single-centre rate, the other 1,973 × 394 at the batched maximum'}
pb = project(jobs_override=lambda c, n: {'p2Evaluations': 1973 * P2_PER_CENTRE, 'jobs': 2 * JOBS_PER_ROUND, 'roundProcesses': 2, 'gateCharges': 2 * JOBS_PER_ROUND * GATE})
alts['A3 Plan B (K = 0: no runner-ups, round C not run)'] = {
    'scenarios': pb['scenarios'], 'requested': pb['requested'], 'decision': pb['decision'],
    'note': 'a scope reduction (frozen Plan B): needs owner approval; the brief forbids an automatic switch'}
alts['A4 binding = evaluation × 1.25 only (overhead × 1.0)'] = {
    'totalHours': base_p['scenarios']['evaluation125']['totalHours'],
    'note': 'weaker than the owner-approved binding stress; listed for completeness, not recommended'}

def round_c_share(f):
    return project(jobs_override=lambda c, n: {
        'p2Evaluations': round((1973 + f * RUNNER_UP_CENTRES) * P2_PER_CENTRE),
        'runnerUpCentres': round(f * RUNNER_UP_CENTRES),
        'jobs': round((2 + f) * JOBS_PER_ROUND), 'gateCharges': round((2 + f) * JOBS_PER_ROUND) * GATE})


lo, hi = 0.0, 1.0
for _ in range(60):
    mid = (lo + hi) / 2
    if round_c_share(mid)['scenarios']['binding']['totalHours'] <= PLAN_H:
        lo = mid
    else:
        hi = mid
alts['A6 sensitivity: share f of the worst-case round-C load (runner-up centres and round-C jobs) that fits 49.5 h'] = {
    'maxShare': lo, 'bindingAtMaxShare': round_c_share(lo)['scenarios']['binding']['totalHours'],
    'bindingAt': {str(f): round_c_share(f)['scenarios']['binding']['totalHours'] for f in (0.25, 0.5, 0.75, 0.9, 1.0)},
    'note': 'the frozen rule sizes the worst case (1,023 runner-ups, 462 round-C jobs per cutoff); the actual round-C load is data-dependent and known only when each plan-C is sealed. Using it would mean GO on a worst case above the planning bound and relying on reprojection: a rule change needing owner approval'}
need = b - PLAN_H
ov_b = base_p['scenarios']['binding']['overheadHours'] * (1 + ALLOW)
alts['A5 per-job overhead reduction needed (engineering; GPU enforcement change → acceptance STALE → parity checklist)'] = {
    'overshootHours': need, 'bindingOverheadHours': ov_b, 'requiredOverheadReductionShare': need / ov_b,
    'note': 'e.g. one gate per round process instead of per job, or a cached superset dataset: new GPU capability engineering, out of SD04 scope'}
if RECORD == 'AM4':
    alts = {}

res = {
    'purpose': f'diagnostic: independent recomputation of results/plan/sizing-{RECORD}.json (no evaluation, no market data)',
    'record': RECORD,
    'planningBoundHours': PLAN_H,
    'inputs': {p.name: p.stat().st_size for p in [R / 'plan' / f'sizing-{RECORD}.json', R / 'ledger.jsonl'] + [R / 'pilot-am3' / f'timing-{d}.json' for d in DOORS] + [R / 'pilot' / f'pilot-{d}.json' for d in ('D19', 'D24')]},
    'allOk': all(c['ok'] for c in checks),
    'checks': checks,
    'independent': base_p,
    'spent': {'gpuJobHours': spent_h, 'requested': spent_n, 'jobs': len(ends)},
    'driversExpectedHours': drivers,
    'p2RateDetail': p2_detail,
    'alternatives': alts,
}
text = json.dumps(res, indent=1, ensure_ascii=False)
if out:
    Path(out).write_text(text + '\n')
print(f"independent recomputation: {'ALL OK' if res['allOk'] else 'MISMATCH'} ({sum(c['ok'] for c in checks)}/{len(checks)} checks)")
for k, v in base_p['scenarios'].items():
    print(f"  {k:14s} total {v['totalHours']:.4f} h (evaluation {v['evaluationHours']:.3f} h, overhead {v['overheadHours']:.3f} h)")
print(f"  requested {base_p['requested']:,}; decision {base_p['decision']}; within hard {base_p['withinHard']}")
for k, v in alts.items():
    t = v.get('scenarios', {}).get('binding', {}).get('totalHours', v.get('totalHours', v.get('binding')))
    if t is None and 'maxShare' in v:
        print(f"  {k}: f ≤ {v['maxShare']:.3f} (binding {v['bindingAtMaxShare']:.3f} h)")
        continue
    if t is None:
        print(f"  {k}: overshoot {v['overshootHours']:.3f} h = {v['requiredOverheadReductionShare']:.1%} of the binding overhead")
        continue
    print(f"  {k}: binding {t:.3f} h" + (f", decision {v['decision']}" if 'decision' in v else '') + (f", requested {v['requested']:,}" if 'requested' in v else ''))
for c in checks:
    if not c['ok']:
        print('  MISMATCH', c)
sys.exit(0 if res['allOk'] else 1)
