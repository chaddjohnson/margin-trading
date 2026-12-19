#!/usr/bin/env python3
"""MSD1-A05A: the INERT pilot specification, version 2 (brief 2026-12-19 §8; supersedes preparation/pilot/
PILOT_SPEC.json, which is preserved unchanged) and the job-boundary campaign forecast. Deterministic: generated from
the frozen job matrix and the preparation's planning model (plan.py: PLANNING rates, call_s, job_gpu_s — reused
unchanged, MODEL not measurement) and the engineering acceptance request. It authorizes nothing (allowance 0 / 0;
G3b deferred): no pilot, paired measurement or campaign may start, queue or reserve resources.

Changes from v1 (review §6 and brief §8):
  - every nested pin regenerated at the current bytes (v1's amendments pin covered only the first 2,250 bytes);
  - retries allocated explicitly to the most expensive door (P0 one per door; P1's two at D24), each retried or
    interrupted attempt charged its planned bound + gate;
  - P4's ordinary case includes each interrupted attempt AND its resumed completion (+ gates);
  - P5 includes its separate concentration call and the §5 arm-leader supplement (3 × 394);
  - PA: a matched SEQUENCE of n identical full jobs (SD05-38, C24, unseeded) per measured window, n pre-registered so
    the window covers ≥ 375 s of wall time at the fastest planning rate (300 s of overlap at the 80 % coverage rule);
  - P3, P4, P6, P7 are conditional: satisfied by the pre-pilot engineering acceptance (EA-3, EA-5) when it passes,
    otherwise retained here (both totals are given);
  - the forecast is rebuilt per job (960 matrix jobs, each with its own overhead and calls) and the §7.3 sizing rule
    (prior + 1.10 × remaining ≤ 144,000 s) is evaluated with exact margins; nothing is removed or shrunk.

  python3 -I -B pilot_spec_v2.py --repo . --out research/multi-security-d1-pool/assignment05a/engineering/pilot
"""
import argparse
import hashlib
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import plan as PL  # noqa: E402  (the preparation's planning model, unchanged)

P = 'research/multi-security-d1-pool/assignment05a'
CEIL_REQ, CEIL_S, SIZING = 50_000_000, 144_000, 1.10
SUPP = 3 * PL.CONF_PER_CENTRE  # 1,182: up to three arm-leader confirmations per confirmation job
PA_MIN_WALL_S, PA_N_MIN, PA_N_MAX = 375, 5, 8


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def pin(R, rel, role):
    return {'path': rel, 'sha256': sha(os.path.join(R, rel)), 'bytes': os.path.getsize(os.path.join(R, rel)),
            'role': role}


def conf_s(job, case, k):
    """A confirmation job's GPU seconds with k confirmed centres (k = 10 pooled, 13 with the full supplement)."""
    d = job['door']
    over = PL.PLANNING['jobOverheadS'][d] if case == 'central' else PL.interp(PL.PLANNING['freshProcessOverheadS'], d)
    t = PL.call_s(d, k * 2, 'p2', case) + PL.call_s(d, k * 8, 'p2', case) + PL.call_s(d, k * 384, 'p2', case)
    t += PL.call_s(d, job['requested']['concentrationReruns'], 'p2', case)
    if job['requested']['previousFoldSliceRows']:
        t += PL.call_s(d, job['requested']['previousFoldSliceRows'], 'p2', case)
        t += PL.call_s(d, job['requested']['previousFoldNextSliceNbhd'], 'p1', case)
    return over + t


def forecast(matrix):
    """Per job (job boundaries): requested and GPU seconds central/conservative, with and without the supplement."""
    jobs = []
    for j in matrix['search'] + matrix['confirmation']:
        row = {'job': j['job'], 'kind': j['kind'], 'cutoff': j['cutoff'], 'door': j['door'], 'size': j['size'],
               'requested': j['plannedBound'], 'central': PL.job_gpu_s(j, 'central'),
               'conservative': PL.job_gpu_s(j, 'conservative')}
        if j['kind'] == 'confirmation':
            assert abs(conf_s(j, 'central', 10) - row['central']) < 1e-9
            row['supplementRequested'] = SUPP
            row['supplementCentral'] = conf_s(j, 'central', 13) - row['central']
            row['supplementConservative'] = conf_s(j, 'conservative', 13) - row['conservative']
        jobs.append(row)
    order = {c: i for i, c in enumerate(('C19', 'C21', 'C23', 'C24'))}
    jobs.sort(key=lambda r: (order[r['cutoff']], r['kind'] != 'search', r['job']))
    return jobs


def components(rep, by_size):
    """The pilot v2 components with explicit attempt lists: (door, kind, requested) per attempt."""
    short = 3 * 4096 + 4 * 1024
    trunc = short + PL.GATE
    full = PL.E_SEARCH + PL.K_SEL * PL.SEL_DRAWS + PL.GATE
    conf5 = PL.K_CONF * PL.CONF_PER_CENTRE + SUPP + PL.SLICE_ROWS + PL.NEXT_SLICE_NBHD + 6 + PL.GATE
    doors4 = ['D19', 'D21', 'D23', 'D24']
    C = []

    def add(cid, purpose, normal, extra, notes, conditional=None):
        C.append({'component': cid, 'purpose': purpose, 'normal': normal, 'extra': extra, 'notes': notes,
                  'conditional': conditional})

    add('P0 smoke and attestation', 'official gate, device, acceptance record and door pins per door (no search)',
        [(d, 'gate', PL.GATE) for d in doors4], [(d, 'gate', PL.GATE) for d in doors4],
        'retries allocated explicitly: one per door (each a full gate)')
    add('P1 sizing by size × door', 'per-call rates by book count and door (timing)',
        [(d, 'trunc', trunc) for d in ('D19', 'D24') for _ in by_size], [('D24', 'trunc', trunc)] * 2,
        'one truncated job per size 1–5 at D19 and D24 (' + ', '.join(by_size) + '); both retries allocated to D24, '
        'the most expensive door')
    add('P2 worker/batch sweep', 'GpuPool workers {4, 8} × batch {4096, 8192}; the stable-throughput rule',
        [('D24', 'trunc', trunc)] * 4, [('D24', 'trunc', trunc)], f'{rep} unseeded at C24, truncated')
    add('P3 determinism repeat (G8)', 'canonical records and optimizer state identical on a repeat',
        [('D24', 'trunc', trunc)], [('D24', 'trunc', trunc)], 'the uninterrupted control for P4',
        'satisfied by EA-3 (G8 repeat on the official backend) when the engineering acceptance passes')
    add('P4 recovery (graceful, unit kill, worker kill) (G7)', 'identical resumption vs the P3 control',
        [('D24', 'trunc', trunc)] * 6, [('D24', 'trunc', trunc)] * 3,
        'ordinary case: each of the three interruptions is an interrupted attempt AND its resumed completion, each '
        'charged planned bound + gate; worst: one more attempt per interruption',
        'satisfied by EA-3 (G7 faults on the official backend) when the engineering acceptance passes')
    add('P5 confirmation job sizing', 'confirmation + arm-leader supplement + slice rows + §5.9 neighbourhood + causal '
        'reruns, five-book downstream memory', [('D24', 'conf5', conf5)], [('D24', 'conf5', conf5)],
        f'{rep} at C24 with a synthetic centre list from P2 outputs (never ranked); the separate concentration call '
        'is priced (review §6)')
    add('P6 causal prefix invariance (G2)', 'a C19 truncated job rerun on the D21 door with its training window cut at '
        'C19 equals its D19 run decision for decision', [('D21', 'trunc', trunc)], [('D21', 'trunc', trunc)],
        f'{by_size[0]} at C19', 'satisfied by EA-5 (G2 on D19 vs D21) when the engineering acceptance passes')
    add('P7 identity checks (G4, G5)', 'single-book identity and superset-door identity', [('D24', 'ident', 38 + PL.GATE)],
        [('D24', 'ident', 38 + PL.GATE)], ', '.join(by_size), 'satisfied by EA-5 (G4, G5) when the engineering '
        'acceptance passes')
    return C, trunc, full, conf5


def attempt_s(door, kind, case):
    c = 'central' if case == 'normal' else 'conservative'
    over = PL.PLANNING['jobOverheadS'][door] if case == 'normal' else PL.interp(PL.PLANNING['freshProcessOverheadS'],
                                                                               door)
    if kind == 'gate':
        return over
    if kind == 'trunc':
        return over + sum(k * PL.call_s(door, n, 'p1', c) for k, n in [(3, 4096), (4, 1024)])
    if kind == 'full':
        return over + sum(k * PL.call_s(door, n, 'p1', c) for _, k, n in PL.SEARCH) + \
            PL.call_s(door, PL.K_SEL * PL.SEL_DRAWS, 'p1', c)
    if kind == 'conf5':
        k = 13
        return over + PL.call_s(door, k * 2, 'p2', c) + PL.call_s(door, k * 8, 'p2', c) + \
            PL.call_s(door, k * 384, 'p2', c) + PL.call_s(door, 6, 'p2', c) + \
            PL.call_s(door, PL.SLICE_ROWS, 'p2', c) + PL.call_s(door, PL.NEXT_SLICE_NBHD, 'p1', c)
    if kind == 'ident':
        return over + PL.call_s(door, 38, 'p2', c)
    raise ValueError(kind)


def price(c):
    n_req = sum(r for _, _, r in c['normal'])
    w_req = n_req + sum(r for _, _, r in c['extra'])
    n_s = sum(attempt_s(d, k, 'normal') for d, k, _ in c['normal'])
    w_s = sum(attempt_s(d, k, 'worst') for d, k, _ in c['normal'] + c['extra'])
    return dict(c, normal=None, extra=None, attempts={'normal': len(c['normal']), 'extra': len(c['extra'])},
                extraDoors={d: sum(1 for x, _, _ in c['extra'] if x == d) for d, _, _ in c['extra']},
                normalRequested=n_req, worstRequested=w_req, normalGpuS=math.ceil(n_s), worstGpuS=math.ceil(w_s))


def margins(prior, remaining):
    return {'prior': prior, 'remaining': remaining, 'sized': round(prior + SIZING * remaining, 2),
            'margin': round(CEIL_S - prior - SIZING * remaining, 2), 'passes': prior + SIZING * remaining <= CEIL_S}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    R = os.path.abspath(a.repo)
    mpath = os.path.join(R, P, 'preparation/plan/job-matrix.json')
    with open(mpath) as f:
        matrix = json.load(f)
    with open(os.path.join(R, P, 'preparation/plan/plan.json')) as f:
        plan1 = json.load(f)
    with open(os.path.join(R, P, 'engineering/acceptance/ACCEPTANCE_REQUEST.json')) as f:
        ea = json.load(f)
    comps = sorted({(j['composition'], j['size']) for j in matrix['search']})
    by_size = [next(c for c, n in comps if n == s) for s in range(1, 6)]
    rep = by_size[-1]
    C, trunc, full, conf5 = components(rep, by_size)
    priced = [price(c) for c in C]
    # PA: the matched sequence (n identical full jobs per measured window)
    t_c = attempt_s('D24', 'full', 'normal')
    t_w = attempt_s('D24', 'full', 'worst')
    n = max(PA_N_MIN, math.ceil(PA_MIN_WALL_S / t_c))
    pa = {'component': 'PA paired A/B as matched sequences', 'purpose': 'shared-host throughput loss (two pairs, '
          'A→B then B→A)', 'sequence': {'job': f'{rep} C24 unseeded full search job', 'nPlanned': n,
                                        'nRule': f'n = max({PA_N_MIN}, ceil({PA_MIN_WALL_S} s / the measured full-job '
                                                 f'wall time from P1/P2)), at most {PA_N_MAX}; fixed before PA starts; '
                                                 f'above {PA_N_MAX} → stop for an owner decision',
                                        'centralJobGpuS': round(t_c, 2), 'conservativeJobGpuS': round(t_w, 2),
                                        'windowWallS': {'centralFloor': round(n * t_c, 1)}},
          'runs': {'normal': 4, 'extra': 2},
          'normalRequested': 4 * n * full, 'worstRequested': 6 * PA_N_MAX * full,
          'normalGpuS': math.ceil(4 * n * t_c),
          'worstGpuS': math.ceil(6 * max(PA_N_MIN * t_w, PA_N_MAX * t_c)),
          'overlapRule': 'validity is measured in WALL time from the runner\'s timestamped milestones (UTC and '
                         'monotonic), never inferred from GPU-job seconds: a B window needs ≥ 300 s of confirmed '
                         'platform activity overlapping measured D1 work and ≥ 80 % coverage; a shorter or mixed '
                         'window is kept, classified and charged; at most 2 extra runs in total',
          'conditional': None}
    priced.append(pa)
    cond = [c for c in priced if c['conditional']]
    timing = [c for c in priced if not c['conditional']]

    def tot(cs):
        return {k: sum(c[k] for c in cs) for k in ('normalRequested', 'worstRequested', 'normalGpuS', 'worstGpuS')}
    totals = {'timingOnlyAfterEA': tot(timing), 'allComponents': tot(priced), 'conditionalOnly': tot(cond)}
    # the job-boundary forecast
    F = forecast(matrix)
    req = sum(r['requested'] for r in F)
    supp_req = sum(r.get('supplementRequested', 0) for r in F)
    sums = {case: sum(r[case] for r in F) for case in ('central', 'conservative')}
    supp = {case: sum(r.get('supplement' + case.capitalize(), 0) for r in F) for case in ('central', 'conservative')}
    byc = {}
    for r in F:
        b = byc.setdefault(r['cutoff'], {'jobs': 0, 'requested': 0, 'central': 0.0, 'conservative': 0.0})
        b['jobs'] += 1
        b['requested'] += r['requested']
        b['central'] += r['central']
        b['conservative'] += r['conservative']
    for b in byc.values():
        b['central'] = round(b['central'], 1)
        b['conservative'] = round(b['conservative'], 1)
    ea_s = ea['maxima']['gpuJobSeconds']
    ea_req = ea['maxima']['requestedEvaluations']
    scen = {}
    for case in ('central', 'conservative'):
        for with_supp in (False, True):
            rem = sums[case] + (supp[case] if with_supp else 0)
            key = f'{case}{"+supplement" if with_supp else ""}'
            scen[key] = {
                'remainingS': round(rem, 1),
                'prior0': margins(0, round(rem, 1)),
                'priorEA': margins(ea_s, round(rem, 1)),
                'priorEA+pilotTimingWorst': margins(ea_s + totals['timingOnlyAfterEA']['worstGpuS'], round(rem, 1)),
                'priorEA+pilotAllWorst': margins(ea_s + totals['allComponents']['worstGpuS'], round(rem, 1))}
            if case == 'conservative':
                for L in (0.10, 0.20, 0.30):
                    scen[key][f'B{int(L * 100)}prior0'] = margins(0, round(rem / (1 - L), 1))
    # the largest remaining forecast the sizing rule admits at each prior
    admissible = {k: round((CEIL_S - p) / SIZING, 1) for k, p in (('prior0', 0), ('priorEA', ea_s))}
    v1 = plan1['budget']
    recon = {
        'matrixSearch': {'jobs': len(matrix['search']), 'perJob': matrix['search'][0]['plannedBound'],
                         'total': sum(j['plannedBound'] for j in matrix['search'])},
        'matrixConfirmation': {'jobs': len(matrix['confirmation']),
                               'total': sum(j['plannedBound'] for j in matrix['confirmation']),
                               'lines': {k: sum(j['requested'][k] for j in matrix['confirmation'])
                                         for k in matrix['confirmation'][0]['requested']}},
        'matrixTotal': req, 'planSubtotal': v1['subtotal'], 'equal': req == v1['subtotal'],
        'planContingency': v1['contingency'], 'planTotal': v1['total'],
        'contingencyCheck': v1['subtotal'] + v1['contingency'] == v1['total'] and
        v1['contingency'] == math.ceil(v1['subtotal'] / 100),
        'supplementMaximum': supp_req, 'withSupplement': req + supp_req,
        'withSupplementAndContingency': req + supp_req + math.ceil((req + supp_req) / 100),
        'eaMaximum': ea_req,
        'pilotV2Worst': {'timingOnlyAfterEA': totals['timingOnlyAfterEA']['worstRequested'],
                         'allComponents': totals['allComponents']['worstRequested']},
        'cumulativeWorst': {
            'campaign+supplement+EA+pilotTiming': req + supp_req + ea_req + totals['timingOnlyAfterEA']['worstRequested'],
            'campaign+supplement+EA+pilotAll': req + supp_req + ea_req + totals['allComponents']['worstRequested']},
        'rule': 'the 1 % contingency is a forecast margin, never retry authority, never counted twice'}
    recon['marginToCeiling'] = {k: CEIL_REQ - v for k, v in recon['cumulativeWorst'].items()}
    old = os.path.join(R, P, 'preparation/pilot/PILOT_SPEC.json')
    spec = {
        'schema': 'msd1-a05a-pilot-spec/2',
        'supersedes': {'path': f'{P}/preparation/pilot/PILOT_SPEC.json', 'sha256': sha(old),
                       'role': 'superseded, preserved', 'recurse': False,
                       'why': 'its amendments pin matched only the first 2,250 bytes of AMENDMENTS.md (before O2); '
                              'retry allocation, P4 completion, P5 concentration call and PA overlap repriced (review '
                              '§6); the v1 record is preserved unchanged'},
        'status': 'INERT: not authorized (G3b deferred). Allowance 0 requested evaluations / 0 GPU-job seconds. '
                  'Neither the old 767,529 / 3,410 proposal nor unused headroom is a spending allowance. No pilot, '
                  'paired measurement, campaign, A05B–D or validation may start, queue or reserve resources.',
        'pins': {
            'protocol': pin(R, f'{P}/PROTOCOL.md', 'frozen protocol'),
            'amendments': pin(R, f'{P}/AMENDMENTS.md', 'amendment log, full current bytes'),
            'jobMatrix': pin(R, f'{P}/preparation/plan/job-matrix.json', 'the 960-job matrix'),
            'plan': pin(R, f'{P}/preparation/plan/plan.json', 'planning model (MODEL)'),
            'hostThresholds': pin(R, f'{P}/preparation/host/THRESHOLDS-v2.json', 'host guard thresholds'),
            'acceptanceRequest': pin(R, f'{P}/engineering/acceptance/ACCEPTANCE_REQUEST.json',
                                     'pre-pilot engineering acceptance (EA) request'),
            'pilotSpecV1': dict(pin(R, f'{P}/preparation/pilot/PILOT_SPEC.json', 'superseded, preserved'),
                                recurse=False)},
        'representative': {'composition': rep, 'cutoff': 'C24', 'arm': 'unseeded',
                           'rule': 'the first size-5 composition in registry order; fixed before any outcome'},
        'sizingSubjects': by_size,
        'jobRequested': {'truncated': trunc, 'full': full, 'confirmation5WithSupplement': conf5},
        'components': priced,
        'totals': totals,
        'resolution': 'P-E1 vs P4/G7: G7 and G8 (P4, P3) and G2, G4, G5 (P6, P7) are engineering acceptance, run '
                      'pre-pilot in miniature (EA-3, EA-5). When EA passes, the pilot is timing-only (P0, P1, P2, P5, '
                      'PA); otherwise the conditional components stay in the pilot as priced. G1 on D23/D24 comes '
                      'with P0 (one official gate per door).',
        'sizingRule': {'rule': 'prior actual spend + 1.10 × remaining forecast ≤ 144,000 GPU-job seconds, evaluated '
                               'before the campaign and at every job boundary; requested ≤ 50,000,000 cumulatively',
                       'scenarios': scen, 'largestAdmissibleRemainingS': admissible,
                       'statement': 'the historical conservative estimate fails the rule even with zero prior spend; '
                                    'the pilot measures the rates that replace the MODEL; nothing is removed or shrunk '
                                    'to fit: a failing measured forecast stops at the sizing gate for an owner decision'},
        'requestedReconciliation': recon,
        'stableThroughputRule': 'unchanged from v1 (fastest safe setting with three consecutive steady batch rates '
                                'within ±5 % of their median, inside THRESHOLDS-v2; ties → fewer workers, smaller batch)',
        'pairedComparison': 'unchanged from v1 except the matched sequence (PA above): conditions A/B, windows, order, '
                            'metrics, loss formula, bands and override as in the superseded record, which stays the '
                            'text of record for them',
        'approvalTemplate': {'schema': 'msd1-a05a-approval/2', 'phase': 'pilot', 'fixture': False,
                             'limits': {'requestedEvaluations': '<integer, owner>', 'gpuJobSeconds': '<integer, owner>'},
                             'perJobGpuSeconds': {'search': '<integer>', 'confirmation': '<integer>'},
                             'decision': {'path': '<decision record>', 'sha256': '<sha256>'}},
    }
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'PILOT_SPEC.v2.json'), 'w') as f:
        json.dump(spec, f, indent=1, ensure_ascii=False)
        f.write('\n')
    fc = {'schema': 'msd1-a05a-forecast/2', 'label': 'MODEL, not measurement (preparation planning rates, unchanged)',
          'jobs': len(F), 'requested': req, 'gpuS': {k: round(v, 1) for k, v in sums.items()},
          'supplementGpuS': {k: round(v, 1) for k, v in supp.items()}, 'byCutoff': byc,
          'matchesPlanV1': {'central': abs(round(sums['central'], 1) - plan1['gpuModel']['totalS']['central']) < 0.15,
                            'conservative': abs(round(sums['conservative'], 1) -
                                                plan1['gpuModel']['totalS']['conservative']) < 0.15},
          'perJob': [{k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()} for r in F]}
    with open(os.path.join(a.out, 'FORECAST.v2.json'), 'w') as f:
        json.dump(fc, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print(json.dumps({'spec': sha(os.path.join(a.out, 'PILOT_SPEC.v2.json')),
                      'forecast': sha(os.path.join(a.out, 'FORECAST.v2.json')), 'totals': totals,
                      'gpuS': fc['gpuS'], 'supplement': fc['supplementGpuS'], 'matchesV1': fc['matchesPlanV1'],
                      'reconcile': {k: recon[k] for k in ('matrixTotal', 'equal', 'contingencyCheck',
                                                          'withSupplement')},
                      'margins0': {k: v['prior0']['margin'] for k, v in scen.items()}}, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
