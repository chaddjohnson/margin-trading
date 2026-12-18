#!/usr/bin/env python3
"""MSD1 A05A preparation: the deterministic job plan, budget reconciliation, GPU-time model, all-60 projections and the
proposed (inert) pilot allowance. Pure arithmetic over sealed records and frozen planning inputs: no market data, no
evaluation, no GPU. Every figure the A05A protocol, NEXT.md and the pilot specification quote comes from here.

  python3 -I -B plan.py --repo <root> --out <dir>     # writes the plan files (byte-deterministic for fixed inputs)
  python3 -I -B plan.py --self-test                    # checks the arithmetic and the invariants

Inputs (verified by sha256 before use):
  security-discovery05/results/SD05_FREEZE.json   the frozen 60 (file sha256 cba0f002…, content ea06a208…)
  security-discovery03/data/DOOR_PINS.json        SD03 per-symbol byte-prefix pins of D19/D21/D23/D24 (b3d62ac4…)
Planning constants (SD04 measured, quoted with their sources in PLANNING below; never measurements of A05A).
"""
import argparse
import csv
import hashlib
import io
import json
import math
import os
import sys

FREEZE_SHA = 'cba0f002f7ce70143bcd30e0d49737eeaea750c73de72eed90cc60992ab3806b'
DOORPINS_SHA = 'b3d62ac496f2f34778609ca11c099cb64bcacee69c77d26f5ae99fcfb6ea7967'
CANON = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB']
CUTOFFS = [('C19', 'D19'), ('C21', 'D21'), ('C23', 'D23'), ('C24', 'D24')]
NEXT_DOOR = {'C19': 'D21', 'C21': 'D23', 'C23': 'D24', 'C24': None}  # the door holding each fold's forward slice
ARMS = ['seeded', 'unseeded', 'plain']
NS = 'msd1-a05a'

# ---- the frozen per-job schedule (PROTOCOL.md §7); every number is a requested-evaluation count ------------------
SEARCH = [  # (stage, calls, evaluations per call)
    ('screen', 3, 4096),            # scrambled Sobol over the joint per-book genome (seeded arm: ≤64 seeds replace points)
    ('rung1', 1, 1024),             # 64 promoted centres × 16 neighbours
    ('nsga2', 30, 1024),            # 8 islands × population 128 × 30 generations (one call per generation, all islands)
    ('rung2', 1, 1024),             # 16 centres × 64
    ('rung3', 1, 1024),             # 8 centres × 128
    ('refine', 8, 490),             # one refinement pass around the top 4 (≤ 980 moves each)
]
E_SEARCH = sum(c * n for _, c, n in SEARCH)
K_SEL = 10          # centres per job ranked on independent selection families
SEL_DRAWS = 2 * 128  # selection families per ranked centre
K_CONF = 10         # centres per composition and cutoff confirmed across arms
CONF_PER_CENTRE = 394  # detail centre + centre + 8 stresses + 3 × 128 (SD03/SD04)
GATE = 29           # per job attempt: 28 parity subjects + 1 smoke (gpu-backend official.ts; SD04 jobs.ts)
SLICE_ROWS = 8      # per composition and fold: composition primary + 3 arm primaries, legacy + flat start
NEXT_SLICE_NBHD = 256  # standard 5.9: the fold primary's selection draws replayed on the next slice
CONTINGENCY = 0.01

# ---- planning constants (SD04 measured on the official GPU, RTX 5090; never A05A measurements) ------------------
PLANNING = {
    'source': 'security-discovery04/NEXT.md §4 (results/plan/job-timing.jsonl, pilot-D19/D24.json, sizing.json); '
              'SD04 door-timing.json; survey evidence/survey/SD03_SD04_MECHANICS_SURVEY.md §1',
    'sessions': {'D19': 1006, 'D21': 1511, 'D23': 2012, 'D24': 2264},
    'p1BatchedMs': {'D19': 0.659, 'D21': 0.858, 'D23': 0.983, 'D24': 1.081},      # mixed 1–5 books, batched
    'p2BatchedMs': {'D19': 1.528, 'D21': 2.070, 'D23': 2.307, 'D24': 2.447},
    'p1SmallCall5BookMs': {'D19': 1.77, 'D21': 2.08, 'D23': 2.39, 'D24': 2.55},  # conservative
    'p2SmallCall5BookMs': {'D19': 2.42, 'D24': 3.97},                              # D21/D23 interpolated by sessions
    'callFloorS': {'D19': 0.884, 'D24': 1.209},                                   # a 5-evaluation call; interpolated
    'jobOverheadS': {'D19': 6.6, 'D21': 10.4, 'D23': 14.2, 'D24': 15.6},         # gate + session + memoized door
    'freshProcessOverheadS': {'D19': 11.5, 'D24': 25.0},                          # conservative; interpolated
}


def interp(table, door):
    if door in table:
        return table[door]
    s = PLANNING['sessions']
    a, b = 'D19', 'D24'
    w = (s[door] - s[a]) / (s[b] - s[a])
    return table[a] + w * (table[b] - table[a])


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for blk in iter(lambda: f.read(1 << 20), b''):
            h.update(blk)
    return h.hexdigest()


def derive_seed(labels):
    """src/optimizer/rng.ts deriveSeed: SHA-256 of labels.join('|'); the sfc32 state is the first four 32-bit words,
    each read little-endian (readUInt32LE at 0, 4, 8, 12). Returned as those four words in hex (the digest's first 16
    bytes, word by word)."""
    d = hashlib.sha256('|'.join(str(x) for x in labels).encode()).digest()
    return '-'.join(f'{int.from_bytes(d[o:o + 4], "little"):08x}' for o in (0, 4, 8, 12))


# ================================================================================================== the plan ==
def load(repo):
    r = os.path.join(repo, 'research/multi-security-d1-pool')
    fz = os.path.join(r, 'security-discovery05/results/SD05_FREEZE.json')
    dp = os.path.join(r, 'security-discovery03/data/DOOR_PINS.json')
    for p, exp in ((fz, FREEZE_SHA), (dp, DOORPINS_SHA)):
        got = sha256_file(p)
        if got != exp:
            raise SystemExit(f'input refused: {p} sha256 {got} != {exp}')
    freeze = json.load(open(fz))
    pins = json.load(open(dp))
    comps = []
    for x in freeze['freeze']:
        books = list(x['bookOrder'])
        if books != [s for s in CANON if s in books]:
            raise SystemExit(f'{x["id"]}: book order {books} is not canonical')
        comps.append({'id': x['id'], 'books': books, 'size': len(books), 'slot': x.get('slot') or x.get('group')})
    return freeze, pins, comps


def check_membership(comps):
    sizes = [sum(1 for c in comps if c['size'] == n) for n in range(1, 6)]
    ids = [c['id'] for c in comps]
    sets = ['+'.join(c['books']) for c in comps]
    problems = []
    if len(comps) != 60:
        problems.append(f'{len(comps)} compositions, not 60')
    if sizes != [11, 12, 11, 9, 17]:
        problems.append(f'sizes {sizes} != 11/12/11/9/17')
    if len(set(ids)) != 60 or len(set(sets)) != 60:
        problems.append('duplicate id or set')
    if ids != [f'SD05-{i:02d}' for i in range(1, 61)]:
        problems.append('ids are not SD05-01..60 in order')
    if any(b not in CANON for c in comps for b in c['books']):
        problems.append('a book outside the eleven')
    return sizes, problems


def jobs_of(comps, pins):
    search, confirm = [], []
    for k, door in CUTOFFS:
        for c in comps:
            dpins = {s: {f: pins['symbols'][s]['doors'][door][f] for f in ('bytes', 'sha256', 'lastRowUtc', 'sessions')}
                     for s in c['books']}
            for arm in ARMS:
                jid = f'a05a-{k}-{c["id"]}-{arm}'
                search.append({
                    'job': jid, 'kind': 'search', 'cutoff': k, 'door': door, 'composition': c['id'],
                    'books': c['books'], 'size': c['size'], 'arm': arm,
                    'requested': {'search': E_SEARCH, 'selection': K_SEL * SEL_DRAWS, 'gate': GATE},
                    'plannedBound': E_SEARCH + K_SEL * SEL_DRAWS + GATE,
                    'seed': {'labels': [NS, k, c['id'], arm, 'search'], 'hex': derive_seed([NS, k, c['id'], arm, 'search'])},
                    'selectionSeeds': [derive_seed([NS, k, c['id'], arm, 'select', rep]) for rep in (1, 2)],
                    'doorPins': dpins,
                    'seedSources': ('SD03 banks at ' + k + ' and SD04 ' + k + ' selections for this composition '
                                    '(cutoff-eligible only)') if arm == 'seeded' else 'none',
                })
            slice_rows = SLICE_ROWS if k != 'C19' else 0
            nbhd = NEXT_SLICE_NBHD if k != 'C19' else 0
            jid = f'a05a-{k}-{c["id"]}-confirm'
            confirm.append({
                'job': jid, 'kind': 'confirmation', 'cutoff': k, 'door': door, 'composition': c['id'],
                'books': c['books'], 'size': c['size'],
                'requested': {'confirmation': K_CONF * CONF_PER_CENTRE, 'previousFoldSliceRows': slice_rows,
                              'previousFoldNextSliceNbhd': nbhd, 'concentrationReruns': c['size'] + 1, 'gate': GATE},
                'plannedBound': K_CONF * CONF_PER_CENTRE + slice_rows + nbhd + c['size'] + 1 + GATE,
                'confirmationSeeds': [derive_seed([NS, k, c['id'], 'confirm', rep]) for rep in (1, 2, 3)],
                'dependsOn': [f'a05a-{k}-{c["id"]}-{a}' for a in ARMS],
                'carriesForwardSliceOf': {'C21': 'C19', 'C23': 'C21', 'C24': 'C23'}.get(k),
            })
    return search, confirm


# ============================================================================================ the GPU model ==
def call_s(door, n, mode, case):
    floor = interp(PLANNING['callFloorS'], door)
    if case == 'central':
        r = (PLANNING['p1BatchedMs'] if mode == 'p1' else PLANNING['p2BatchedMs'])[door] / 1000.0
        return max(floor, n * r)
    r = (interp(PLANNING['p1SmallCall5BookMs'], door) if mode == 'p1'
         else interp(PLANNING['p2SmallCall5BookMs'], door)) / 1000.0
    return floor + n * r


def job_gpu_s(job, case):
    d = job['door']
    over = PLANNING['jobOverheadS'][d] if case == 'central' else interp(PLANNING['freshProcessOverheadS'], d)
    if job['kind'] == 'search':
        t = sum(c * call_s(d, n, 'p1', case) for _, c, n in SEARCH)
        t += call_s(d, K_SEL * SEL_DRAWS, 'p1', case)
        return over + t
    t = call_s(d, K_CONF * 2, 'p2', case) + call_s(d, K_CONF * 8, 'p2', case) + call_s(d, K_CONF * 384, 'p2', case)
    t += call_s(d, job['requested']['concentrationReruns'], 'p2', case)
    if job['requested']['previousFoldSliceRows']:
        t += call_s(d, job['requested']['previousFoldSliceRows'], 'p2', case)
        t += call_s(d, job['requested']['previousFoldNextSliceNbhd'], 'p1', case)
    return over + t


# =============================================================================================== the budget ==
def reconcile(search, confirm):
    lines = [
        ('core search', 'search', len(search), E_SEARCH),
        ('selection families (2 × 128 per ranked centre, 10 per job)', 'selection', len(search), K_SEL * SEL_DRAWS),
        ('confirmation (10 centres × 394 per composition and cutoff)', 'confirmation', len(confirm), K_CONF * CONF_PER_CENTRE),
        ('search-job gate charges', 'gate', len(search), GATE),
        ('confirmation-job gate charges', 'gate', len(confirm), GATE),
    ]
    rows = [{'line': a, 'unit': 'requested evaluations', 'jobs': j, 'perJob': p, 'total': j * p} for a, _, j, p in lines]
    sr = sum(c['requested']['previousFoldSliceRows'] for c in confirm)
    nb = sum(c['requested']['previousFoldNextSliceNbhd'] for c in confirm)
    rows.append({'line': 'forward-slice rows (composition + 3 arm primaries, legacy + flat; C19/C21/C23 folds)',
                 'unit': 'requested evaluations', 'jobs': sum(1 for c in confirm if c['requested']['previousFoldSliceRows']),
                 'perJob': SLICE_ROWS, 'total': sr})
    rows.append({'line': 'standard §5.9 next-slice neighbourhood of each fold primary (256)', 'unit': 'requested evaluations',
                 'jobs': sum(1 for c in confirm if c['requested']['previousFoldNextSliceNbhd']), 'perJob': NEXT_SLICE_NBHD, 'total': nb})
    cr = sum(c['requested']['concentrationReruns'] for c in confirm)
    rows.append({'line': 'standard §2.6 causal removal reruns of each composition primary (each book disabled + top episode blacked out)',
                 'unit': 'requested evaluations', 'jobs': len(confirm), 'perJob': 'size + 1', 'total': cr})
    sub = sum(r['total'] for r in rows)
    cont = math.ceil(sub * CONTINGENCY)
    basis = {'core search': 36_000_000, 'confirmation': 945_600, 'gate (720 × 29)': 20_880, 'subtotal': 36_966_480,
             'with 1 % contingency': 37_336_145}
    unpriced = {'selection families': K_SEL * SEL_DRAWS * len(search), 'confirmation-job gates': GATE * len(confirm),
                'forward-slice rows': sr, '§5.9 next-slice neighbourhoods': nb, '§2.6 causal removal reruns': cr}
    return {
        'lines': rows, 'subtotal': sub, 'contingency': cont, 'total': sub + cont,
        'ceiling': 50_000_000, 'marginToCeiling': 50_000_000 - (sub + cont),
        'planningBasis': basis,
        'planningBasisCheck': {'search': 720 * 50_000 == basis['core search'], 'confirm': 60 * 4 * 10 * 394 == basis['confirmation'],
                               'gate': 720 * 29 == basis['gate (720 × 29)'],
                               'subtotal': 36_000_000 + 945_600 + 20_880 == basis['subtotal'],
                               'contingency': math.ceil(36_966_480 * 1.01) == basis['with 1 % contingency']},
        'unpricedByBasis': unpriced, 'unpricedTotal': sum(unpriced.values()),
        'contingencyRule': 'the 1 % is a forecast margin; it is never retry authority and never counted twice',
    }


def selection_proof(search):
    return {
        'question': 'Does the 50,000 per job include the selection neighbourhoods?',
        'answer': 'No — the planning basis does not price them, and A05A does not hide them inside E.',
        'evidence': [
            'SD04 NEXT.md §5 and SD05 NEXT.md §2 define the basis: E per (composition, cutoff, arm) job, plus 394 per '
            'confirmed centre = detail centre + centre + 8 stresses + 3 × 128 confirmation draws (SD04 evidence.ts:200-205). '
            '394 contains no selection family.',
            'Selection R = ½ P50 + ½ P10 is computed on 2 × 128 selection families (SD03 select.ts:36-61; SD04 strata.ts:270-294). '
            'In SD04 the P1 stage paid them (257 = centre + 256 per centre) and P2 reused them by identity, so P2 = 394 '
            '(SD04 evidence.ts:13-18). A05A has no P1 stage: its selection families must be paid somewhere.',
            'SD03 precedent: "symbol job = lanes × lane caps + 650 per shortlisted member" (SD03 PROTOCOL.md:153), '
            '650 = 2 + 8 + 2 × 128 + 3 × 128: selection families were added to the search budget, not inside it.',
            'No planning document states that E includes them; the brief requires that extra work is never hidden in E '
            'and that the core search is never silently reduced.',
        ],
        'resolution': f'additive line: {K_SEL} ranked centres × {SEL_DRAWS} per search job = {K_SEL * SEL_DRAWS} per job, '
                      f'{K_SEL * SEL_DRAWS * len(search):,} over the 720 jobs; the core search keeps E = {E_SEARCH:,}.',
        'alternativeNotProposed': {'inclusive': f'E_search = {E_SEARCH - K_SEL * SEL_DRAWS:,} (−{K_SEL * SEL_DRAWS / E_SEARCH:.2%} '
                                                f'of the core search) would keep the basis total; it reduces search and needs '
                                                f'the owner\'s decision (standard §4.6).'},
        'coverage': {
            'perJobDistinctProposalsAtMost': E_SEARCH,
            'independentSearchPerCompositionAndCutoff': 'two independent searches (seeded, unseeded) of E each over the full '
                                                        'joint domain + one protected plain-D1 search of E',
            'comparison': 'E = 50,000 is ≈ 2.5 % of one SD03 symbol-cutoff job (≈ 1.97 M requested) and ≈ 2.8 SD03 broad lanes '
                          '(17,882 each), for a genome of up to five books; budget exhaustion is never convergence (standard §4.5).',
        },
    }


# ============================================================================================ the pilot ==
def pilot(comps, pins):
    """The proposed pilot matrix (inert; PROTOCOL.md §11). Subjects are fixed by rule before any outcome: the first
    size-5 composition (registry order) is the representative component; one composition per size for sizing."""
    rep = next(c for c in comps if c['size'] == 5)
    by_size = [next(c for c in comps if c['size'] == n) for n in range(1, 6)]
    short = 3 * 4096 + 4 * 1024  # screen + four NSGA-II generations: a truncated search job (timing only)
    full_job = E_SEARCH + K_SEL * SEL_DRAWS + GATE
    comp = []

    def add(name, purpose, jobs, per, doors, retries_worst, separate, notes):
        comp.append({'component': name, 'purpose': purpose, 'jobs': jobs, 'requestedPerJob': per,
                     'doors': doors, 'normalRequested': jobs * per, 'worstExtraAttempts': retries_worst,
                     'worstRequested': (jobs + retries_worst) * per, 'separateFromSteadyTiming': separate, 'notes': notes})

    add('P0 smoke and attestation', 'official gate, device, acceptance, door pins verified (no search)', 4, GATE, ['D19', 'D21', 'D23', 'D24'],
        4, True, 'one gate per door: 28 parity subjects + smoke on the A05A door; door pins and superset identity')
    add('P1 sizing by size × door', 'per-call rates by book count and door', 10, short + GATE, ['D19', 'D24'], 2, False,
        'one truncated job per size 1–5 at D19 and D24: ' + ', '.join(c['id'] for c in by_size))
    add('P2 worker/batch sweep', 'safe GpuPool workers {4, 8} × batch {4096, 8192}; stable-throughput rule', 4, short + GATE, ['D24'],
        1, False, f'representative component {rep["id"]} unseeded at C24, truncated')
    add('P3 determinism repeat', 'canonical records and optimizer state identical on a repeat', 1, short + GATE, ['D24'], 1, True,
        'the uninterrupted control for P4')
    add('P4 recovery (graceful, unit kill, worker kill)', 'identical resumption vs the P3 control', 3, short + GATE, ['D24'], 3, True,
        'each resumed attempt is charged conservatively: planned bound + gate (OPS ledger pairing)')
    add('P5 confirmation job sizing', 'confirmation + slice rows + §5.9 neighbourhood, five-book downstream memory', 1,
        K_CONF * CONF_PER_CENTRE + SLICE_ROWS + NEXT_SLICE_NBHD + 6 + GATE, ['D24'], 1, True, f'{rep["id"]} at C24 with synthetic centre list from P2 outputs (never ranked)')
    add('P6 causal prefix invariance (G2)', 'the C19 truncated sizing job of the size-1 subject rerun on the D21 door with '
        'its training window cut at C19 equals its D19 run decision for decision', 1, short + GATE, ['D21'], 1, True,
        f'{by_size[0]["id"]} at C19 (the P1 D19 run is the reference)')
    add('P7 identity checks (G4, G5)', 'single-book identity (each book of one composition per size 2–5 disabled vs its '
        'standalone run: 14 + 14 detail evaluations) and superset-door identity (one composition per size: own door vs '
        'SD04 superset row, 5 + 5)', 1, 38 + GATE, ['D24'], 1, True, ', '.join(c['id'] for c in by_size))
    ordinary = [c for c in comp]
    paired = {'component': 'PA paired A/B (two pairs, A→B then B→A)', 'purpose': 'shared-host throughput loss',
              'jobs': 4, 'requestedPerJob': full_job, 'doors': ['D24'], 'normalRequested': 4 * full_job,
              'worstExtraAttempts': 2, 'worstRequested': 6 * full_job, 'separateFromSteadyTiming': False,
              'notes': f'one full search job ({rep["id"]}, C24, unseeded) per run; the same workload in every run; '
                       'rejected/mixed windows count; at most 2 extra attempts'}
    # GPU seconds (conservative model: fresh-process overhead + floor + small-call rates)
    d24 = 'D24'
    short_s = {case: interp(PLANNING['freshProcessOverheadS'], d24) if case == 'worst' else PLANNING['jobOverheadS'][d24]
               for case in ('normal', 'worst')}

    def search_s(n_calls_list, door, case):
        c = 'central' if case == 'normal' else 'conservative'
        return sum(k * call_s(door, n, 'p1', c) for k, n in n_calls_list)

    trunc_calls = [(3, 4096), (4, 1024)]
    full_calls = [(c, n) for _, c, n in SEARCH] + [(1, K_SEL * SEL_DRAWS)]

    def gpu(cmp, case):
        doors = cmp['doors']
        n = cmp['jobs'] + (cmp['worstExtraAttempts'] if case == 'worst' else 0)
        per_door = n / len(doors)
        tot = 0.0
        for d in doors:
            over = PLANNING['jobOverheadS'][d] if case == 'normal' else interp(PLANNING['freshProcessOverheadS'], d)
            if cmp['component'].startswith('P0'):
                body = 0.0
            elif cmp['component'].startswith('P5'):
                c = 'central' if case == 'normal' else 'conservative'
                body = (call_s(d, 20, 'p2', c) + call_s(d, 80, 'p2', c) + call_s(d, 3840, 'p2', c)
                        + call_s(d, SLICE_ROWS, 'p2', c) + call_s(d, NEXT_SLICE_NBHD, 'p1', c))
            elif cmp['component'].startswith('P7'):
                c = 'central' if case == 'normal' else 'conservative'
                body = call_s(d, 38, 'p2', c)
            elif cmp['component'].startswith('PA'):
                body = search_s(full_calls, d, case)
            else:
                body = search_s(trunc_calls, d, case)
            tot += per_door * (over + body)
        return tot

    for c in ordinary + [paired]:
        c['normalGpuS'] = math.ceil(gpu(c, 'normal'))
        c['worstGpuS'] = math.ceil(gpu(c, 'worst'))
    o_req_n = sum(c['normalRequested'] for c in ordinary)
    o_req_w = sum(c['worstRequested'] for c in ordinary)
    o_s_n = sum(c['normalGpuS'] for c in ordinary)
    o_s_w = sum(c['worstGpuS'] for c in ordinary)
    allowance = {
        'ordinaryPilot': {'requested': {'normal': o_req_n, 'worst': o_req_w}, 'gpuJobSeconds': {'normal': o_s_n, 'worst': o_s_w}},
        'pairedIncrement': {'requested': {'normal': paired['normalRequested'], 'worst': paired['worstRequested']},
                            'gpuJobSeconds': {'normal': paired['normalGpuS'], 'worst': paired['worstGpuS']}},
        'optionalRetest': {'requested': 2 * full_job, 'gpuJobSeconds': math.ceil(2 * (interp(PLANNING['freshProcessOverheadS'], d24) + search_s(full_calls, d24, 'worst'))),
                           'note': 'one extra matched pair at identical new settings (band 20–30 %), only if separately approved'},
    }
    prop_req = o_req_w + paired['worstRequested']
    prop_s = o_s_w + paired['worstGpuS']
    allowance['proposed'] = {
        'requestedEvaluations': prop_req, 'gpuJobSeconds': prop_s,
        'rule': 'ordinary pilot worst case + paired increment worst case (bounded retries included; the optional retest '
                'is NOT included and needs its own approval)',
        'shareOfCeilings': {'requested': prop_req / 50_000_000, 'gpuJobSeconds': prop_s / 144_000},
    }
    return {'representative': rep['id'], 'sizing': [c['id'] for c in by_size], 'truncatedJobRequested': short,
            'fullJobRequested': full_job, 'components': ordinary + [paired], 'allowance': allowance}


def projections(comps, search, confirm):
    rows = []
    for c in comps:
        js = [j for j in search + confirm if j['composition'] == c['id']]
        req = sum(j['plannedBound'] for j in js)
        cen = sum(job_gpu_s(j, 'central') for j in js)
        con = sum(job_gpu_s(j, 'conservative') for j in js)
        rows.append({'composition': c['id'], 'set': '+'.join(c['books']), 'size': c['size'], 'jobs': len(js),
                     'requested': req, 'gpuS_A_central': round(cen, 1), 'gpuS_A_conservative': round(con, 1),
                     **{f'gpuS_B{int(L * 100)}_conservative': round(con / (1 - L), 1) for L in (0.10, 0.20, 0.30)}})
    tot = {k: round(sum(r[k] for r in rows), 1) for k in rows[0] if k.startswith('gpuS') or k == 'requested'}
    by_size = {n: {'compositions': sum(1 for r in rows if r['size'] == n),
                   'gpuS_A_central': round(sum(r['gpuS_A_central'] for r in rows if r['size'] == n), 1)} for n in range(1, 6)}
    return rows, {'totals': tot, 'hours': {k: round(v / 3600, 2) for k, v in tot.items() if k.startswith('gpuS')},
                  'bySize': by_size, 'ceilingS': 144_000,
                  'label': 'MODEL, not measurement: SD04 planning rates; B columns are illustrative loss scenarios at the '
                           'band edges (10/20/30 %), not measured A/B results; the pilot measures A and B',
                  'sd04Context': 'SD04 estimated 12.0–25.9 GPU-job hours for the A05A-L basis (context only)'}


def build(repo):
    freeze, pins, comps = load(repo)
    sizes, problems = check_membership(comps)
    if problems:
        raise SystemExit(f'membership refused: {problems}')
    search, confirm = jobs_of(comps, pins)
    rec = reconcile(search, confirm)
    gpu = {case: sum(job_gpu_s(j, case) for j in search + confirm) for case in ('central', 'conservative')}
    gpu_by = {case: {k: round(sum(job_gpu_s(j, case) for j in search + confirm if j['cutoff'] == k), 1) for k, _ in CUTOFFS}
              for case in ('central', 'conservative')}
    proj_rows, proj = projections(comps, search, confirm)
    return {
        'schema': 'msd1-a05a-plan/1', 'inputs': {'freezeSha256': FREEZE_SHA, 'freezeContentSha256': freeze.get('contentSha256'),
                                                 'doorPinsSha256': DOORPINS_SHA},
        'membership': {'compositions': 60, 'sizes1to5': sizes, 'canonicalOrder': CANON},
        'schedule': {'search': SEARCH, 'eSearch': E_SEARCH, 'kSel': K_SEL, 'selDraws': SEL_DRAWS, 'kConf': K_CONF,
                     'confPerCentre': CONF_PER_CENTRE, 'gate': GATE, 'sliceRows': SLICE_ROWS, 'nextSliceNbhd': NEXT_SLICE_NBHD},
        'jobs': {'search': len(search), 'confirmation': len(confirm), 'byCutoff': {k: sum(1 for j in search if j['cutoff'] == k) for k, _ in CUTOFFS}},
        'budget': rec, 'selectionProof': selection_proof(search),
        'gpuModel': {'planning': PLANNING, 'totalS': {k: round(v, 1) for k, v in gpu.items()},
                     'totalH': {k: round(v / 3600, 2) for k, v in gpu.items()}, 'byCutoffS': gpu_by,
                     'marginS': {k: round(144_000 - v, 1) for k, v in gpu.items()},
                     'model': 'per call: central max(floor, n × batched rate); conservative floor + n × 5-book small-call rate; '
                              'per job: + overhead (central memoized 6.6–15.6 s; conservative fresh process 11.5–25.0 s)'},
        'projections': proj, 'pilot': pilot(comps, pins),
    }, search, confirm, proj_rows


def write(out, plan, search, confirm, proj_rows):
    os.makedirs(out, exist_ok=True)

    def dump(name, obj):
        with open(os.path.join(out, name), 'w') as f:
            json.dump(obj, f, indent=1, sort_keys=False)
            f.write('\n')
    dump('plan.json', plan)
    dump('job-matrix.json', {'schema': 'msd1-a05a-job-matrix/1', 'search': search, 'confirmation': confirm})
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\n')
    w.writerow(['job', 'kind', 'cutoff', 'door', 'composition', 'size', 'arm', 'plannedBound', 'gpuS_central', 'gpuS_conservative', 'seedHex'])
    for j in search + confirm:
        w.writerow([j['job'], j['kind'], j['cutoff'], j['door'], j['composition'], j['size'], j.get('arm', ''), j['plannedBound'],
                    round(job_gpu_s(j, 'central'), 2), round(job_gpu_s(j, 'conservative'), 2), j.get('seed', {}).get('hex', '')])
    open(os.path.join(out, 'job-matrix.csv'), 'w').write(buf.getvalue())
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(proj_rows[0]), lineterminator='\n')
    w.writeheader()
    w.writerows(proj_rows)
    open(os.path.join(out, 'projections-60.csv'), 'w').write(buf.getvalue())


def self_test():
    res = []

    def chk(n, ok):
        res.append((n, bool(ok)))
    chk('E_search is exactly 50,000', E_SEARCH == 50_000)
    chk('basis arithmetic', 36_000_000 + 945_600 + 20_880 == 36_966_480 and math.ceil(36_966_480 * 1.01) == 37_336_145)
    chk('confirmation 394 = 2 + 8 + 384', CONF_PER_CENTRE == 2 + 8 + 3 * 128)
    chk('selection per job 2,560', K_SEL * SEL_DRAWS == 2560)
    chk('interp endpoints', interp(PLANNING['callFloorS'], 'D19') == 0.884 and interp(PLANNING['callFloorS'], 'D24') == 1.209)
    chk('central ≤ conservative per call', all(call_s(d, n, 'p1', 'central') <= call_s(d, n, 'p1', 'conservative')
                                               for d in ('D19', 'D21', 'D23', 'D24') for n in (5, 512, 4096)))
    chk('seed derivation = deriveSeed (LE words)', derive_seed(['a', 1]) == '-'.join(f'{int.from_bytes(hashlib.sha256(b"a|1").digest()[o:o + 4], "little"):08x}' for o in (0, 4, 8, 12)))
    ok = all(x for _, x in res)
    for n, x in res:
        print(('ok  ' if x else 'BAD ') + n)
    print('verdict', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    ap.add_argument('--out')
    ap.add_argument('--self-test', action='store_true')
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    plan, search, confirm, proj_rows = build(os.path.abspath(a.repo))
    write(a.out, plan, search, confirm, proj_rows)
    b = plan['budget']
    print(json.dumps({'budgetTotal': b['total'], 'subtotal': b['subtotal'], 'margin': b['marginToCeiling'],
                      'unpricedByBasis': b['unpricedTotal'], 'gpuH': plan['gpuModel']['totalH'],
                      'pilotProposed': plan['pilot']['allowance']['proposed']}, indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main())
