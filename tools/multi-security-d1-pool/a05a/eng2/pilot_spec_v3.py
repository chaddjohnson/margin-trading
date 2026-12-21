#!/usr/bin/env python3
"""MSD1 A05A offline continuation §5.2–5.3: the standalone timing pilot v3 (no PA) and the all-60 job-boundary
forecast v3 — INERT (allowance 0 / 0 / 0 / no market data; G3b deferred; owner decisions D1, D4).

Pilot v3 (supersedes engineering/pilot/PILOT_SPEC.v2.json, preserved):
  - PA (the paired Multica comparison) is retired (D4): no PA component, charge, default or template remains in the
    active plan. The v1/v2 records keep it as history, with the 10/20/30 % throughput-loss bands.
  - P0–P8 are mapped to exact job ids and gates (G1–G8). EA evidence is credited only where scope and fidelity match:
    the D19 official gate/attestation of P0, if EA passed on the same tree, record and binary. EA's MINI calls fit one
    GPU batch on D19 and its identities are candidate-level, so determinism (P3), fault recovery (P4), prefix
    invariance (P6) and identities at D24 (P7) stay separately priced.
  - P5 sizes a full confirmation (13 centres with the arm-leader supplement, slice rows, §5.9 neighbourhood, causal
    reruns, five-book downstream memory) on a sealed prior-fold fixture built from SD04's sealed C23 selection (ids
    only), never ranked or selected.
  - P8 is a priced representative FULL-length calibration (SD05-38 C24 unseeded), excluded from research, because the
    truncated P1/P2 jobs cannot supply a measured full-job time. Truncated timing and measured full-job time are
    reported separately; the forecast uses the slower of the two extrapolations per door.
  - Repeated and interrupted attempts are costed (retries per door, P4 interruptions and resumes, conservative GPU
    time at each); an INCONCLUSIVE outcome is pre-registered.
Forecast v3 (supersedes FORECAST.v2): rebuilt from the code's actual calls (confirmation: one call of 394 per centre,
the slice, neighbourhood and causal calls; ER-18 detail reuse: no separate detail call), the supplement (≤ 3 extra
centres per confirmation job, 720 in all), causal variants (ER-16: a 1-book removal is analytic), gates, a policy
retry bound, checkpoint overhead, storage peaks and wall time; reconciled with v2 without double counting; §7.3
margins with prior applicable spend counted once.

  python3 -I -B eng2/pilot_spec_v3.py --out research/multi-security-d1-pool/assignment05a/engineering2/pilot
"""
import argparse
import hashlib
import json
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
A05A = os.path.dirname(HERE)
sys.path.insert(0, A05A)
import pilot_spec_v2 as V2  # noqa: E402  (the v2 pricing: attempt_s, price — MODEL rates unchanged)
import plan as PL  # noqa: E402

REPO = os.path.abspath(os.path.join(A05A, '..', '..', '..'))
P = 'research/multi-security-d1-pool/assignment05a'
E2 = f'{P}/engineering2'
CEIL_REQ, CEIL_S, SIZING = 50_000_000, 144_000, 1.10
SUPP_K = 3
FIXTURE_BYTES_PER_EVAL = 4372      # ea8 fixture archive: 1,818,624 B / 416 evaluations (record structure, no prices)
SD04_ZST_BYTES_PER_EVAL = 351      # SD04 sd04-C24-B-DE_GDX_IBB_XME_KBE: 63,654,753 B .zst / 181,610 fresh evaluations
CKPT_S = {'central': 0.05, 'conservative': 0.25}  # per safe point (state + archive commit): MODEL, measured in P1
RETRIES_PER_STAGE = 3              # campaign policy 2.2.0: at most 3 classified neutral retries per stage
UNIT_START_S = 2.0                 # wall between GPU jobs (unit start/teardown), not GPU-job seconds
STAGES = [(c, k) for c in ('C19', 'C21', 'C23', 'C24') for k in ('search', 'confirmation')]


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def pin(rel, role, recurse=None):
    d = {'path': rel, 'sha256': sha(os.path.join(REPO, rel)), 'bytes': os.path.getsize(os.path.join(REPO, rel)),
         'role': role}
    if recurse is not None:
        d['recurse'] = recurse
    return d


# ----------------------------------------------------------------------------------------------- the forecast v3

def over_s(door, case):
    return PL.PLANNING['jobOverheadS'][door] if case == 'central' else PL.interp(PL.PLANNING['freshProcessOverheadS'], door)


def search_calls(door):
    return [(n, 'p1') for _, c, n in PL.SEARCH for _ in range(c)] + [(PL.K_SEL * PL.SEL_DRAWS, 'p1')]


def confirm_calls(job, k):
    """The confirmation job's actual calls (confirm.ts): one call of 394 per centre (its detail item first, ER-18),
    the slice rows and the §5.9 neighbourhood of the previous fold, the causal variants of the primary."""
    calls = [(PL.CONF_PER_CENTRE, 'p2')] * k
    if job['requested']['previousFoldSliceRows']:
        calls += [(job['requested']['previousFoldSliceRows'], 'p2'), (job['requested']['previousFoldNextSliceNbhd'], 'p1')]
    variants = job['size'] + 1 - (1 if job['size'] == 1 else 0)  # ER-16: removing the only book is analytic
    calls.append((variants, 'p2'))
    return calls


def job_s(door, calls, case):
    return over_s(door, case) + sum(PL.call_s(door, n, m, case) for n, m in calls) + len(calls) * CKPT_S[case]


def forecast(matrix):
    rows = []
    for j in matrix['search'] + matrix['confirmation']:
        d = j['door']
        if j['kind'] == 'search':
            calls = search_calls(d)
            r = {'requested': j['plannedBound'], 'calls': len(calls)}
            for case in ('central', 'conservative'):
                r[case] = job_s(d, calls, case)
                r['v2' + case.capitalize()] = PL.job_gpu_s(j, case)
        else:
            calls, calls13 = confirm_calls(j, PL.K_CONF), confirm_calls(j, PL.K_CONF + SUPP_K)
            r = {'requested': j['plannedBound'], 'calls': len(calls), 'supplementRequested': SUPP_K * PL.CONF_PER_CENTRE}
            for case in ('central', 'conservative'):
                r[case] = job_s(d, calls, case)
                r['supplement' + case.capitalize()] = job_s(d, calls13, case) - r[case]
                r['v2' + case.capitalize()] = PL.job_gpu_s(j, case)
        r.update(job=j['job'], kind=j['kind'], cutoff=j['cutoff'], door=d, size=j['size'],
                 bytesUncompressed=j['plannedBound'] * FIXTURE_BYTES_PER_EVAL,
                 bytesCompressed=j['plannedBound'] * SD04_ZST_BYTES_PER_EVAL)
        rows.append(r)
    order = {c: i for i, c in enumerate(('C19', 'C21', 'C23', 'C24'))}
    rows.sort(key=lambda r: (order[r['cutoff']], r['kind'] != 'search', r['job']))
    return rows


def retry_reserve(rows):
    """Policy bound: ≤ 3 classified neutral retries per campaign stage (4 cutoffs × search/confirmation), each charged
    its full planned bound + gate and the conservative time of the stage's most expensive job (with supplement)."""
    out = {'requested': 0, 'conservative': 0.0, 'perStage': []}
    for c, k in STAGES:
        st = [r for r in rows if r['cutoff'] == c and r['kind'] == k]
        w = max(st, key=lambda r: r['conservative'] + r.get('supplementConservative', 0))
        req = w['requested'] + w.get('supplementRequested', 0)
        s = w['conservative'] + w.get('supplementConservative', 0)
        out['perStage'].append({'stage': f'{c} {k}', 'job': w['job'], 'requested': req, 'conservativeS': round(s, 3)})
        out['requested'] += RETRIES_PER_STAGE * req
        out['conservative'] += RETRIES_PER_STAGE * s
    out['conservative'] = round(out['conservative'], 1)
    return out


def storage(rows):
    """Peak bytes: each cutoff's archives are compressed (zst) by the storage lifecycle before the next cutoff starts;
    the peak is the largest cutoff uncompressed + every earlier cutoff compressed. Without compression: the total."""
    by = {}
    for r in rows:
        b = by.setdefault(r['cutoff'], [0, 0])
        b[0] += r['bytesUncompressed']
        b[1] += r['bytesCompressed']
    cuts = ['C19', 'C21', 'C23', 'C24']
    peak = max(by[c][0] + sum(by[x][1] for x in cuts[:i]) for i, c in enumerate(cuts))
    gib = 1 << 30
    return {'label': 'MODEL: fixture record bytes per evaluation (uncompressed) and SD04 actual .zst bytes per fresh '
                     'evaluation (compressed); real archives may differ',
            'byCutoffGiB': {c: {'uncompressed': round(by[c][0] / gib, 1), 'compressed': round(by[c][1] / gib, 2)}
                            for c in cuts},
            'peakWithPerCutoffCompressionGiB': round(peak / gib, 1),
            'allUncompressedGiB': round(sum(v[0] for v in by.values()) / gib, 1),
            'allCompressedGiB': round(sum(v[1] for v in by.values()) / gib, 2),
            'flag': 'keeping every archive uncompressed would exceed the 120 GiB warning reserve on a disk with less '
                    'free space than that total; the campaign manifest must compress each cutoff\'s archives '
                    '(storage lifecycle, policy 2.2.0 §18) before the next cutoff starts'}


def margins(prior, remaining):
    return {'prior': round(prior, 1), 'remaining': round(remaining, 1), 'sized': round(prior + SIZING * remaining, 1),
            'margin': round(CEIL_S - prior - SIZING * remaining, 1), 'passes': prior + SIZING * remaining <= CEIL_S}


# --------------------------------------------------------------------------------------------------- pilot v3

def prior_fold_fixture(books):
    """A sealed prior-fold fixture for P5 (ids and keys only): SD04's sealed C23 selection for the P5 composition's
    books supplies the previous fold's composition primary and up to three further qualified centres of the same subset
    standing in for the arm primaries (timing only: they set the slice rows and the §5.9 neighbourhood)."""
    rel = 'research/multi-security-d1-pool/security-discovery04/results/C23/selection.json'
    d = json.load(open(os.path.join(REPO, rel)))
    sub = '+'.join(books)
    s = next(x for x in d['subsets'] if x['subset'] == sub)
    assert s['selected'], f'SD04 C23 abstained on {sub}'
    keys = [x['key'] for x in d['ranking'] if x['subset'] == sub and x['key'] != s['selected']['key']][:3]
    return {'schema': 'msd1-a05a-pilot-prior-fold/1', 'status': 'FIXTURE for pilot P5 timing only: never ranked, '
            'selected, reported or used as evidence', 'source': pin(rel, 'sealed SD04 C23 selection (development)'),
            'composition': 'SD05-38', 'books': books, 'previousCutoff': 'C23', 'forCutoff': 'C24',
            'compositionPrimary': {'key': s['selected']['key'], 'id': s['selected']['id']},
            'armStandIns': [{'arm': a, 'key': k} for a, k in zip(('seeded', 'unseeded', 'plain'), keys)],
            'sliceRows': PL.SLICE_ROWS, 'nextSliceNeighbourhood': PL.NEXT_SLICE_NBHD}


def components(by_size, rep):
    full = PL.E_SEARCH + PL.K_SEL * PL.SEL_DRAWS + PL.GATE
    trunc = 3 * 4096 + 4 * 1024 + PL.GATE
    conf5 = (PL.K_CONF + SUPP_K) * PL.CONF_PER_CENTRE + PL.SLICE_ROWS + PL.NEXT_SLICE_NBHD + 6 + PL.GATE
    doors = ['D19', 'D21', 'D23', 'D24']
    C = []

    def add(cid, purpose, gates, normal, extra, jobs, notes, credit=None):
        C.append({'component': cid, 'purpose': purpose, 'gates': gates, 'normal': normal, 'extra': extra,
                  'jobs': jobs, 'notes': notes, 'eaCredit': credit})

    add('P0 smoke and attestation', 'official gate (28 pool parity subjects + 1 smoke), device, acceptance record and '
        'door pins per door; no search', ['G1'], [(d, 'gate', PL.GATE) for d in doors],
        [(d, 'gate', PL.GATE) for d in doors], [f'a05a-pilot-P0-{d}' for d in doors],
        'one retry per door (each a full gate)',
        {'credited': 'D19 only: EA-1\'s official gate on D19 is the same check at the same fidelity',
         'condition': 'EA passed with the same tree digest, acceptance record (76ff80fd…) and gb14 binary (3bdfc8bd…) '
                      'as the pilot; otherwise P0 D19 runs', 'requested': PL.GATE, 'attempts': 1})
    add('P1 sizing by size × door (truncated)', 'per-call rates by book count and door; checkpoint time per safe point',
        ['G3'], [(d, 'trunc', trunc) for d in ('D19', 'D24') for _ in by_size], [('D24', 'trunc', trunc)] * 2,
        [f'a05a-pilot-P1-{d}-{c}-unseeded' for d in ('D19', 'D24') for c in by_size],
        'truncated: screen 3 × 4,096 + rung 4 × 1,024 + gate; both retries at D24, the most expensive door')
    add('P2 worker/batch sweep (truncated)', 'GpuPool workers {4, 8} × batch {4096, 8192}: the approved stable-throughput '
        'rule', ['G3'], [('D24', 'trunc', trunc)] * 4, [('D24', 'trunc', trunc)],
        [f'a05a-pilot-P2-D24-{rep}-unseeded-w{w}-b{b}' for w in (4, 8) for b in (4096, 8192)],
        f'{rep} unseeded at C24')
    add('P3 determinism repeat (G8)', 'canonical records and optimizer state identical on a repeat at pilot fidelity',
        ['G8'], [('D24', 'trunc', trunc)], [('D24', 'trunc', trunc)], [f'a05a-pilot-P3-D24-{rep}-unseeded-repeat'],
        'repeats P2\'s chosen setting; the uninterrupted control for P4',
        {'credited': None, 'why': 'EA-3 is MINI on D19: every call fits one GPU batch; the pilot\'s 4,096-item calls span '
                                  'several batches on the longest door'})
    add('P4 recovery: graceful stop, unit kill, own evaluator-server child kill (G7)',
        'identical resumption vs the P3 control', ['G7'], [('D24', 'trunc', trunc)] * 6, [('D24', 'trunc', trunc)] * 3,
        [f'a05a-pilot-P4-D24-{rep}-unseeded-{x}' for x in ('stop', 'kill', 'lose')],
        'each interruption = an interrupted attempt and its resumed completion (plannedTries 2), each charged planned '
        'bound + gate; worst: one more attempt per interruption. Fresh points 6,000 / 10,000 / 14,000 fire at the '
        'distinct call boundaries 8,192 / 12,288 / 14,336 inside the 16,384 fresh evaluations',
        {'credited': None, 'why': 'EA-3 proves targeting, checkpoint validity and exact resume at MINI scale; the '
                                  'multi-batch call boundaries and D24 checkpoints are not covered'})
    add('P5 confirmation job sizing (full size, prior sealed fold)', 'confirmation of 13 centres (10 pooled + 3 '
        'arm-leader supplement), 8 slice rows, §5.9 neighbourhood 256, causal reruns, five-book downstream memory',
        ['G3', 'G6'], [('D24', 'conf5', conf5)], [('D24', 'conf5', conf5)], [f'a05a-pilot-P5-D24-{rep}-confirm'],
        f'{rep} at C24 on the sealed prior-fold fixture P5_PRIOR_FOLD.v3.json (SD04 C23); centres: the P2 outputs\' '
        'top 13 distinct centres (never ranked); peak host RSS and VRAM recorded')
    add('P5c CPU detail sample (option b, report-only)', 'the §9.2 CPU detail of the P5 prior fold (8 rows: composition '
        '+ 3 stand-ins × legacy/flat): CPU time per row-path for the separately priced report-only diagnostic',
        ['G6'], [('D24', 'cpu', 8)], [('D24', 'cpu', 8)], ['a05a-pilot-P5c-D24-SD05-38-detail-cpuref'],
        'CPU only: no GPU-job seconds')
    add('P6 causal prefix invariance (G2)', 'a C19 truncated job on the D21 door with its training window cut at C19 '
        'equals its D19 run decision for decision (optimizer trajectory)', ['G2'], [('D21', 'trunc', trunc)],
        [('D21', 'trunc', trunc)], [f'a05a-pilot-P6-D21-{by_size[0]}-unseeded-C19cut'],
        f'{by_size[0]} at C19; its D19 twin is P1\'s a05a-pilot-P1-D19-{by_size[0]}-unseeded',
        {'credited': None, 'why': 'EA-5 G2 compares 8 candidates\' decisions, not a whole optimization trajectory'})
    add('P7 identity checks at D24 (G4, G5)', 'single-book identity and superset-door identity on the longest door',
        ['G4', 'G5'], [('D24', 'ident', 38 + PL.GATE)], [('D24', 'ident', 38 + PL.GATE)],
        ['a05a-pilot-P7-D24-identities'], ', '.join(by_size) + ' (G4 with the non-vacuity control)',
        {'credited': None, 'why': 'EA-5 ran on D19; the door differs'})
    add('P8 representative full-length calibration', 'measured full search-job time (excluded from research: never '
        'ranked, selected or reported as evidence)', ['G3'], [('D24', 'full', full)], [('D24', 'full', full)],
        [f'a05a-pilot-P8-D24-{rep}-unseeded-full'],
        'needed because P1/P2 are truncated and cannot supply a measured full-job time')
    return C, trunc, full, conf5


CALLS = {'gate': 0, 'trunc': 7, 'full': len(search_calls('D24')), 'conf5': PL.K_CONF + SUPP_K + 3, 'ident': 1}


def attempt_s(door, kind, case):
    """v2's attempt time (pilot_spec_v2.attempt_s, the same MODEL rates) + the forecast's checkpoint term per call."""
    return V2.attempt_s(door, kind, case) + CALLS[kind] * CKPT_S['central' if case == 'normal' else 'conservative']


def price(c):
    cpu = all(k == 'cpu' for _, k, _ in c['normal'])
    if cpu:
        n_req = sum(r for _, _, r in c['normal'])
        out = dict(c, normal=None, extra=None, attempts={'normal': len(c['normal']), 'extra': len(c['extra'])},
                   normalRequested=0, worstRequested=0, normalCpuRequested=n_req,
                   worstCpuRequested=n_req + sum(r for _, _, r in c['extra']), normalGpuS=0, worstGpuS=0)
    else:
        n_req = sum(r for _, _, r in c['normal'])
        out = dict(c, normal=None, extra=None, attempts={'normal': len(c['normal']), 'extra': len(c['extra'])},
                   extraDoors={d: sum(1 for x, _, _ in c['extra'] if x == d) for d, _, _ in c['extra']},
                   normalRequested=n_req, worstRequested=n_req + sum(r for _, _, r in c['extra']),
                   normalGpuS=math.ceil(sum(attempt_s(d, k, 'normal') for d, k, _ in c['normal'])),
                   worstGpuS=math.ceil(sum(attempt_s(d, k, 'worst') for d, k, _ in c['normal'] + c['extra'])))
        out['normalCpuRequested'] = out['worstCpuRequested'] = 0
    out['jobs'] = c['jobs']
    out['gates'] = c['gates']
    out['eaCredit'] = c['eaCredit']
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    a = ap.parse_args(argv)
    matrix = json.load(open(os.path.join(REPO, P, 'preparation/plan/job-matrix.json')))
    ea = json.load(open(os.path.join(REPO, E2, 'acceptance/EA_PROPOSAL.v2.json')))
    v2 = json.load(open(os.path.join(REPO, P, 'engineering/pilot/PILOT_SPEC.v2.json')))
    f2 = json.load(open(os.path.join(REPO, P, 'engineering/pilot/FORECAST.v2.json')))
    comps = sorted({(j['composition'], j['size']) for j in matrix['search']})
    by_size = [next(c for c, n in comps if n == s) for s in range(1, 6)]
    rep = by_size[-1]
    books = next(j['books'] for j in matrix['search'] if j['composition'] == rep)
    books = [b.split(':')[-1] for b in books]
    fold = prior_fold_fixture(books)
    C, trunc, full, conf5 = components(by_size, rep)
    priced = [price(c) for c in C]
    keys = ('normalRequested', 'worstRequested', 'normalCpuRequested', 'worstCpuRequested', 'normalGpuS', 'worstGpuS')
    tot = {k: sum(c[k] for c in priced) for k in keys}
    credit = next(c for c in priced if c['component'].startswith('P0'))['eaCredit']
    p0 = next(c for c in priced if c['component'].startswith('P0'))
    credit_s = math.ceil(attempt_s('D19', 'gate', 'normal'))
    tot_credit = dict(tot, normalRequested=tot['normalRequested'] - credit['requested'],
                      normalGpuS=tot['normalGpuS'] - credit_s)
    # wall and storage of the pilot: each GPU attempt's hard stop = ceil(1.5 × its conservative time), deadline grace
    attempts = [(d, k, r) for c in C for (d, k, r) in c['normal'] + c['extra'] if k != 'cpu']
    hard = [math.ceil(1.5 * attempt_s(d, k, 'worst')) for d, k, _ in attempts]
    wall_s = sum(h + max(5, min(60, h // 10)) + UNIT_START_S for h in hard)
    pilot_storage = sum(r for _, _, r in attempts) * FIXTURE_BYTES_PER_EVAL
    # forecast v3
    F = forecast(matrix)
    req = sum(r['requested'] for r in F)
    supp_req = sum(r.get('supplementRequested', 0) for r in F)
    S = {case: sum(r[case] for r in F) for case in ('central', 'conservative')}
    SS = {case: sum(r.get('supplement' + case.capitalize(), 0) for r in F) for case in ('central', 'conservative')}
    V = {case: sum(r['v2' + case.capitalize()] for r in F) for case in ('central', 'conservative')}
    rr = retry_reserve(F)
    st = storage(F)
    corr = {case: {
        'v2Model': round(V[case], 1),
        'searchUnchangedCalls': round(sum(r[case] - r['v2' + case.capitalize()] for r in F if r['kind'] == 'search'), 1),
        'confirmationPerCentreCallsAndVariants': round(sum(r[case] - r['v2' + case.capitalize()] for r in F
                                                           if r['kind'] == 'confirmation'), 1),
        'v3Total': round(S[case], 1)} for case in ('central', 'conservative')}
    ckpt = {case: round(sum(r['calls'] for r in F) * CKPT_S[case], 1) for case in ('central', 'conservative')}
    by_cut = {}
    for r in F:
        b = by_cut.setdefault(r['cutoff'], {'jobs': 0, 'requested': 0, 'central': 0.0, 'conservative': 0.0})
        b['jobs'] += 1
        b['requested'] += r['requested']
        b['central'] += r['central']
        b['conservative'] += r['conservative']
    for b in by_cut.values():
        b['central'], b['conservative'] = round(b['central'], 1), round(b['conservative'], 1)
    ea_s = ea['maxima']['gpuJobSeconds']
    ea_req = ea['maxima']['requestedWithOneRetry']
    scen = {}
    for name, rem in (('central', S['central']), ('central+supplement', S['central'] + SS['central']),
                      ('conservative', S['conservative']),
                      ('conservative+supplement', S['conservative'] + SS['conservative']),
                      ('conservative+supplement+retries', S['conservative'] + SS['conservative'] + rr['conservative'])):
        scen[name] = {'prior0': margins(0, rem), 'priorEA': margins(ea_s, rem),
                      'priorEA+pilotWorst': margins(ea_s + tot['worstGpuS'], rem)}
    admissible = {k: round((CEIL_S - p) / SIZING, 1) for k, p in
                  (('prior0', 0), ('priorEA', ea_s), ('priorEA+pilotWorst', ea_s + tot['worstGpuS']))}
    cum = {'campaign': req, 'supplement': supp_req, 'retryReserve': rr['requested'], 'eaWorst': ea_req,
           'pilotWorst': tot['worstRequested'], 'contingency1pct': math.ceil((req + supp_req) / 100)}
    cum_total = cum['campaign'] + cum['supplement'] + cum['retryReserve'] + cum['eaWorst'] + cum['pilotWorst']
    gpu_wall_h = {case: round((S[case] + SS[case] + len(F) * UNIT_START_S) / 3600, 1) for case in ('central', 'conservative')}
    fc = {
        'schema': 'msd1-a05a-forecast/3', 'status': 'MODEL, not measurement — INERT',
        'supersedes': pin(f'{P}/engineering/pilot/FORECAST.v2.json', 'superseded, preserved', False),
        'rates': 'preparation planning rates (plan.py PLANNING: SD04 measurements), unchanged; checkpoint overhead '
                 f'{CKPT_S} s per safe point (unmeasured MODEL, measured by P1)',
        'jobs': len(F), 'requested': req, 'gpuS': {k: round(v, 1) for k, v in S.items()},
        'supplement': {'jobs': sum(1 for r in F if r['kind'] == 'confirmation'), 'extraCentres': SUPP_K * 240,
                       'requested': supp_req, 'gpuS': {k: round(v, 1) for k, v in SS.items()}},
        'retryReserve': rr, 'checkpointOverheadIncludedS': ckpt,
        'corrections': corr,
        'reconciliation': {
            'v2': {'gpuS': f2['gpuS'], 'supplementGpuS': f2['supplementGpuS'], 'requested': f2['requested']},
            'v2ModelRecomputed': {k: round(v, 1) for k, v in V.items()},
            'requestedUnchanged': req == f2['requested'],
            'detailReuse': 'ER-18: the primary\'s detail is the first item of its centre call; no separate detail call',
            'causal': 'requested keeps the size + 1 bound (996); time uses the dispatched variants (ER-16: a 1-book '
                      'removal is analytic)',
            'contingency': 'the plan\'s 1 % (388,652 on the matrix; ' f'{cum["contingency1pct"]:,} with the supplement) '
                           'is a forecast margin only: never added to the retry reserve, never retry authority, never '
                           'counted twice',
            'noDoubleCounting': 'supplement, retry reserve, EA and pilot are separate lines; the EA maximum counts its '
                                'single retry once (requestedWithOneRetry)'},
        'cumulativeRequested': dict(cum, total=cum_total, marginToCeiling=CEIL_REQ - cum_total),
        'sizingRule': {'rule': 'prior applicable actual spend + 1.10 × remaining projected GPU-job seconds ≤ 144,000, at '
                               'the sizing gate and every job boundary; outstanding commitments (open reservations) '
                               'counted once, in prior', 'scenarios': scen, 'largestAdmissibleRemainingS': admissible,
                       'flags': [
                           'MODELED INFEASIBILITY: the conservative projection fails the rule even with zero prior '
                           'spend (every conservative scenario has a negative margin)',
                           'the central projection passes with a wide margin; the truth is measured by the pilot',
                           'MEASURED SIZING STOP: after the pilot, the measured rates replace this MODEL; if the measured '
                           'projection fails the rule, the study stops at the sizing gate for an owner decision. '
                           'Nothing is removed, shrunk or relaxed to fit, and no extra budget is assumed']},
        'wall': {'gpuSequentialHours': gpu_wall_h, 'note': 'one GPU job at a time; plus unit start/teardown '
                 f'{UNIT_START_S} s per job; CPU paths below are separate'},
        'cpuPaths': {'sliceDetail': {'rows': PL.SLICE_ROWS * sum(1 for r in F if r['kind'] == 'confirmation'
                                                                 and r['cutoff'] != 'C24'),
                                     'note': '§9.2 CPU detail of every previous-fold slice row (composition + 3 arm '
                                             'primaries × legacy/flat) for C19/C21/C23 folds; wall from P5c'},
                     'optionBDiagnostic': 'report-only, after seals, separately priced (D3): the same detail rows '
                                          'feed diag_b.py (no further evaluations)'},
        'storage': st, 'byCutoff': by_cut,
        'perJob': [{k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()} for r in F]}
    spec = {
        'schema': 'msd1-a05a-pilot-spec/3',
        'status': 'INERT: not authorized (G3b deferred; D1: allowance 0 requested evaluations, 0 GPU jobs, 0 GPU-job '
                  'seconds, no market data). Planned only for after the platform evaluation and a successful, '
                  'separately approved EA (D4). Nothing may start, queue or reserve resources.',
        'supersedes': dict(pin(f'{P}/engineering/pilot/PILOT_SPEC.v2.json', 'superseded, preserved', False),
                           why='PA retired (D4); exact jobs and gates; EA credit only at matching scope and fidelity; '
                               'P5 on a sealed prior fold; full-length calibration P8; CPU detail sample P5c; '
                               'inconclusive outcome; amendments A2/A3/O3/O4 appended'),
        'pins': {'protocol': pin(f'{P}/PROTOCOL.md', 'frozen protocol', False),
                 'amendments': pin(f'{P}/AMENDMENTS.md', 'amendment log, full current bytes', False),
                 'jobMatrix': pin(f'{P}/preparation/plan/job-matrix.json', 'the 960-job matrix', False),
                 'plan': pin(f'{P}/preparation/plan/plan.json', 'planning model (MODEL)', False),
                 'hostThresholds': pin(f'{P}/preparation/host/THRESHOLDS-v2.json', 'host guard thresholds', False),
                 'eaProposal': pin(f'{E2}/acceptance/EA_PROPOSAL.v2.json', 'the inert EA proposal v2', False),
                 'priorFold': None},
        'representative': {'composition': rep, 'cutoff': 'C24', 'arm': 'unseeded',
                           'rule': 'the first size-5 composition in registry order; fixed before any outcome'},
        'sizingSubjects': by_size,
        'jobRequested': {'truncated': trunc, 'full': full, 'confirmation13WithSupplement': conf5},
        'components': priced,
        'totals': {'all': tot, 'withEaCreditP0D19': tot_credit,
                   'creditNote': 'only P0\'s D19 gate can be credited, and only under its condition; every other '
                                 'control stays priced'},
        'paRetired': {'decision': 'D4 (2026-12-20)', 'removed': ['PA component', 'PA charges', 'PA approval template',
                                                               'PA defaults', 'paired-window rules'],
                      'history': 'preparation/pilot/PILOT_SPEC.json and engineering/pilot/PILOT_SPEC.v2.json keep PA, '
                                 'its overlap rule and the 10/20/30 % bands unchanged as history'},
        'stableThroughputRule': 'unchanged (approved): among the safe settings (GpuPool workers {4, 8} × batch {4096, '
                                '8192}; host workers ≤ 8; slice 44G/48G/0 swap; one GPU job) the fastest whose three '
                                'consecutive steady batch rates lie within ±5 % of their median and whose memory and '
                                'pressure stay inside THRESHOLDS-v2 for the whole run; ties → fewer workers, then the '
                                'smaller batch; changed only by an O* amendment',
        'timingSeparation': {'truncated': 'P1, P2, P3, P4, P6: per-call rates and overheads only; never reported as a '
                                          'full-job time',
                             'measuredFullJob': 'P8 (search) and P5 (confirmation): measured full-job GPU-job seconds',
                             'extrapolation': 'per door, the forecast uses the larger of (a) the P1 truncated rates '
                                              'applied to the full call list and (b) P8\'s measured full-job time scaled '
                                              'by sessions; a disagreement above 30 % is reported'},
        'inconclusive': {'outcome': 'INCONCLUSIVE: no forecast is published as measured; the study stops at the sizing '
                                    'gate for an owner decision (no automatic extra runs)',
                         'when': ['the stable-throughput rule is not met by any setting in P2 (and its one retry)',
                                  'P8 or P5 does not complete within its hard stop, or fails',
                                  'the truncated and full-length extrapolations disagree by more than 30 % at D24',
                                  'any timing attempt overlaps a host-guard hold, a pressure warning or a resource '
                                  'adjustment (the attempt is kept, classified and charged, never used as a rate)',
                                  'the evidence for any door × size cell is missing']},
        'wallCpuStorage': {'gpuAttempts': len(attempts), 'hardStopRule': 'per attempt ceil(1.5 × conservative '
                           'attempt seconds), deadline grace 10 % (5–60 s)', 'totalWallHoursMax': round(wall_s / 3600, 2),
                           'cpuRequestedMax': tot['worstCpuRequested'], 'storageMiB': round(pilot_storage / (1 << 20)),
                           'storageNote': 'fixture record bytes per evaluation; archives compressed at the end'},
        'gateCoverage': {g: [c['component'] for c in priced if g in c['gates']] for g in
                         ('G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8')},
        'approvalTemplate': {'schema': 'msd1-a05a-approval-template/2', 'phase': 'pilot',
                             'status': 'TEMPLATE — inert: not an approval; the runner refuses this schema',
                             'limits': {'requestedEvaluations': None, 'gpuJobSeconds': None},
                             'perJobGpuSeconds': {'search': None, 'confirmation': None}, 'plannedTries': {},
                             'caps': {'retries': None}, 'decision': None},
    }
    os.makedirs(a.out, exist_ok=True)
    fp = os.path.join(a.out, 'P5_PRIOR_FOLD.v3.json')
    with open(fp, 'w') as f:
        json.dump(fold, f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write('\n')
    spec['pins']['priorFold'] = dict(pin(os.path.relpath(fp, REPO), 'sealed prior-fold fixture for P5', False),
                                     path=f'{E2}/pilot/P5_PRIOR_FOLD.v3.json')  # canonical path, whatever --out
    for name, doc in (('PILOT_SPEC.v3.json', spec), ('FORECAST.v3.json', fc)):
        with open(os.path.join(a.out, name), 'w') as f:
            json.dump(doc, f, indent=1, ensure_ascii=False)
            f.write('\n')
    with open(os.path.join(a.out, 'PILOT_RESULT_TEMPLATE.v3.json'), 'w') as f:
        json.dump(result_template(spec), f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write('\n')
    with open(os.path.join(a.out, 'PILOT_V3.md'), 'w') as f:
        f.write(markdown(spec, fc, v2))
    print(json.dumps({'totals': tot, 'gpuS': fc['gpuS'], 'supp': fc['supplement']['gpuS'], 'retry': rr['conservative'],
                      'cum': fc['cumulativeRequested']['total'],
                      'margins0': {k: v['prior0']['margin'] for k, v in scen.items()}}, ensure_ascii=False))
    return 0


def result_template(spec):
    blank = {'attempts': [], 'requested': None, 'gpuJobSeconds': None, 'wallSeconds': None, 'classification': None,
             'evidence': []}
    return {'schema': 'msd1-a05a-pilot-result/3', 'status': 'BLANK TEMPLATE — no pilot has run (allowance 0)',
            'spec': {'path': f'{E2}/pilot/PILOT_SPEC.v3.json', 'sha256': None},
            'approval': {'decisionRecord': None, 'limits': None},
            'components': {c['component'].split(' ')[0]: dict(blank, jobs=c['jobs']) for c in spec['components']},
            'stableSetting': None, 'rates': {'truncatedPerCall': None, 'measuredFullJob': None},
            'forecast': {'measured': None, 'sizingRule': None}, 'outcome': None,
            'spend': {'requestedEvaluations': None, 'cpuRequested': None, 'gpuJobSeconds': None, 'storageBytes': None}}


def markdown(spec, fc, v2):
    t = spec['totals']['all']
    L = ['# MSD1-A05A standalone timing pilot v3 and all-60 forecast v3 — INERT', '',
         'Records: `PILOT_SPEC.v3.json`, `FORECAST.v3.json`, `P5_PRIOR_FOLD.v3.json`, blank `PILOT_RESULT_TEMPLATE.v3.json`, '
         'generated by `tools/multi-security-d1-pool/a05a/eng2/pilot_spec_v3.py`. Everything is MODEL, not measurement.', '',
         f'**Status:** {spec["status"]}', '',
         '**PA retired (D4).** No PA component, charge, default or approval template remains in the active plan. v1 and v2 '
         'keep it unchanged as history, with the 10/20/30 % bands.', '',
         '## Components (requested / GPU-job seconds, normal and worst; MODEL rates)', '',
         '| Component | Gates | Jobs | Normal req. | Worst req. | CPU req. (worst) | Normal GPU s | Worst GPU s | EA credit |',
         '|---|---|---|---:|---:|---:|---:|---:|---|']
    for c in spec['components']:
        cr = c['eaCredit']
        cr = 'n/a' if cr is None else (cr['credited'] if cr.get('credited') else 'none: ' + cr['why'])
        L.append(f'| {c["component"]} | {", ".join(c["gates"])} | {len(c["jobs"])} | {c["normalRequested"]:,} | '
                 f'{c["worstRequested"]:,} | {c["worstCpuRequested"]:,} | {c["normalGpuS"]:,} | {c["worstGpuS"]:,} | {cr} |')
    tc = spec['totals']['withEaCreditP0D19']
    L += [f'| **total** | | | **{t["normalRequested"]:,}** | **{t["worstRequested"]:,}** | {t["worstCpuRequested"]} | '
          f'**{t["normalGpuS"]:,}** | **{t["worstGpuS"]:,}** | |',
          f'| with the P0 D19 credit | | | {tc["normalRequested"]:,} | | | {tc["normalGpuS"]:,} | | |', '',
          f'v2 for comparison: timing-only {v2["totals"]["timingOnlyAfterEA"]["worstRequested"]:,} / '
          f'{v2["totals"]["timingOnlyAfterEA"]["worstGpuS"]:,} s worst (with PA 2,524,272 / 6,403 s of it), all components '
          f'{v2["totals"]["allComponents"]["worstRequested"]:,} / {v2["totals"]["allComponents"]["worstGpuS"]:,} s.', '',
          'Exact job ids for every component are in `PILOT_SPEC.v3.json` (`components[].jobs`). Gate coverage:', '']
    for g, cs in spec['gateCoverage'].items():
        L.append(f'- {g}: {"; ".join(cs) if cs else "—"}')
    w = spec['wallCpuStorage']
    L += ['', f'Wall at most {w["totalWallHoursMax"]} h over {w["gpuAttempts"]} GPU attempts ({w["hardStopRule"]}); CPU '
          f'reference ≤ {w["cpuRequestedMax"]} evaluations (P5c); storage ≈ {w["storageMiB"]:,} MiB ({w["storageNote"]}).',
          '', '## Timing: truncated versus measured full job', '']
    L += [f'- **{k}:** {v}' for k, v in spec['timingSeparation'].items()]
    L += ['', f'**Inconclusive outcome:** {spec["inconclusive"]["outcome"]}. When:', '']
    L += [f'- {x}' for x in spec['inconclusive']['when']]
    L += ['', f'Stable-throughput rule: {spec["stableThroughputRule"]}.', '',
          '## All-60 forecast v3 (job boundaries; MODEL)', '',
          '| Line | Central GPU s | Conservative GPU s |', '|---|---:|---:|']
    co = fc['corrections']
    L += [f'| v2 model (grouped confirmation calls) | {co["central"]["v2Model"]:,} | {co["conservative"]["v2Model"]:,} |',
          f'| search: checkpoint overhead added | {co["central"]["searchUnchangedCalls"]:+,} | '
          f'{co["conservative"]["searchUnchangedCalls"]:+,} |',
          f'| confirmation: per-centre calls, variants, checkpoints | {co["central"]["confirmationPerCentreCallsAndVariants"]:+,} | '
          f'{co["conservative"]["confirmationPerCentreCallsAndVariants"]:+,} |',
          f'| **v3 campaign (960 jobs)** | **{fc["gpuS"]["central"]:,}** | **{fc["gpuS"]["conservative"]:,}** |',
          f'| supplement (≤ 720 extra centres) | {fc["supplement"]["gpuS"]["central"]:,} | '
          f'{fc["supplement"]["gpuS"]["conservative"]:,} |',
          f'| retry reserve (≤ 3 per stage × 8 stages) | 0 | {fc["retryReserve"]["conservative"]:,} |', '',
          f'Checkpoint overhead included: {fc["checkpointOverheadIncludedS"]["central"]:,} / '
          f'{fc["checkpointOverheadIncludedS"]["conservative"]:,} s. Sequential GPU wall: '
          f'{fc["wall"]["gpuSequentialHours"]["central"]} h central, {fc["wall"]["gpuSequentialHours"]["conservative"]} h '
          'conservative (with supplement).', '',
          '### Requested evaluations (cumulative ceiling 50,000,000)', '', '| Line | Requested |', '|---|---:|']
    cu = fc['cumulativeRequested']
    for k in ('campaign', 'supplement', 'retryReserve', 'eaWorst', 'pilotWorst'):
        L.append(f'| {k} | {cu[k]:,} |')
    L += [f'| **total** | **{cu["total"]:,}** |', f'| margin to 50,000,000 | {cu["marginToCeiling"]:,} |',
          f'| (1 % contingency, a forecast margin only, not added) | {cu["contingency1pct"]:,} |', '',
          '### §7.3 sizing rule: prior + 1.10 × remaining ≤ 144,000 GPU-job s', '',
          '| Scenario | Remaining s | Prior 0: margin | Prior EA 1,170: margin | Prior EA + pilot worst: margin |',
          '|---|---:|---:|---:|---:|']
    for k, v in fc['sizingRule']['scenarios'].items():
        L.append(f'| {k} | {v["prior0"]["remaining"]:,} | {v["prior0"]["margin"]:+,} | {v["priorEA"]["margin"]:+,} | '
                 f'{v["priorEA+pilotWorst"]["margin"]:+,} |')
    L += ['', 'Largest admissible remaining forecast: ' + ', '.join(f'{k} {v:,} s' for k, v in
                                                                    fc['sizingRule']['largestAdmissibleRemainingS'].items()) + '.', '']
    L += [f'- {x}' for x in fc['sizingRule']['flags']]
    s = fc['storage']
    L += ['', '### Storage (MODEL)', '',
          f'All archives uncompressed ≈ {s["allUncompressedGiB"]} GiB; compressed ≈ {s["allCompressedGiB"]} GiB; peak with '
          f'per-cutoff compression ≈ {s["peakWithPerCutoffCompressionGiB"]} GiB. {s["flag"]}.', '',
          '### Reconciliation', '']
    L += [f'- {k}: {v if isinstance(v, str) else json.dumps(v)}' for k, v in fc['reconciliation'].items()]
    L.append('')
    return '\n'.join(L)


if __name__ == '__main__':
    sys.exit(main())
