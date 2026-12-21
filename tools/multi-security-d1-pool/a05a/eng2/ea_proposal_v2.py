#!/usr/bin/env python3
"""MSD1 A05A offline continuation §5.1: the engineering-acceptance (EA) proposal v2 — INERT.

It recalculates every EA-0…EA-5 line item from the runner's own reservation rule (runner_v2.reservation_of on the
MINI schedule) and reconciles the superseded 2026-12-19 request (engineering/acceptance/ACCEPTANCE_REQUEST.json:
5,613 GPU + 2,355 CPU requested, 13 GPU jobs, 1,170 GPU-job s, 120 s per job, 90 min CPU wall, 4 h, 3 GiB, eight
prefix files). Every allowed sequence (no retry, or the single neutral retry at any reservation of the package, each
try charged its FULL reservation) is replayed through runner_v2.cap_refusal on one shared in-memory ledger, together
with the package-ledger caps, and must complete; a second retry anywhere must be refused before it reserves. The
superseded 120 s / 1,170 s shape is replayed the same way and its precise refusal point recorded.

Nothing here is an approval. The approval shapes are written with a TEMPLATE schema that runner_v2.check_approval
refuses (tests/test_ea_proposal.py), carry no decision record and no dispatch scope, and the simulation's in-memory
approvals are fixture approvals that never leave this process. Actual spend stays 0 / 0 / 0 / no market data.

  python3 -I -B eng2/ea_proposal_v2.py --out research/multi-security-d1-pool/assignment05a/engineering2/acceptance
"""
import argparse
import copy
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
A05A = os.path.dirname(HERE)
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import runner_v2 as R  # noqa: E402

REPO = R.REPO
ENG = os.path.join(REPO, 'research/multi-security-d1-pool/assignment05a/engineering')
ENG2 = os.path.join(REPO, 'research/multi-security-d1-pool/assignment05a/engineering2')
OLD = os.path.join(ENG, 'acceptance/ACCEPTANCE_REQUEST.json')
TRACE = os.path.join(ENG2, 'ea-mini/ea-mini-corrected-points.json')
SCHEMA = 'msd1-a05a-ea-proposal/2'
TEMPLATE_SCHEMA = 'msd1-a05a-approval-template/2'  # never R.APPROVAL_SCHEMA: an inert shape, not an approval
SCOPE = 'C19:SD05-01,SD05-38'
SEARCH = ['a05a-C19-SD05-38-seeded', 'a05a-C19-SD05-38-unseeded', 'a05a-C19-SD05-38-plain', 'a05a-C19-SD05-01-unseeded']
CONFIRM = 'a05a-C19-SD05-38-confirm'
CONTROL = 'a05a-C19-SD05-38-unseeded'
EA3 = [('ea3r', 'G8 repeat of the control', None, 1), ('ea3s', 'graceful stop', 150, 2),
       ('ea3k', 'SIGKILL of the disposable D1 job unit', 250, 2),
       ('ea3l', "SIGKILL of the job's own evaluator server child (lost server, exit 78)", 200, 2)]
EA5 = {'G4': 10, 'G4-control': 10, 'G5': 5, 'G2': 16}  # the G4 non-vacuity control is the v2 correction (+10)
BOOKS = {'SD05-01': ['DE'], 'SD05-12': ['DE', 'SLV'], 'SD05-24': ['DE', 'XLB', 'SLV'],
         'SD05-32': ['DE', 'GDX', 'XME', 'KBE'], 'SD05-38': ['DE', 'GDX', 'IBB', 'XME', 'KBE']}
DOOR_USE = {'D19': ['SD05-01', 'SD05-12', 'SD05-24', 'SD05-32', 'SD05-38'], 'D21': ['SD05-01']}  # G2 alone opens D21
PER_JOB_S = 90          # v2: floor(1,170 / 13 reservations); the aggregate 1,170 is kept and enforced on its own
OLD_PER_JOB_S = 120
AGG_S = 1170
CPU_JOB_WALL_S = 600    # proposed per CPU-reference job; no measured CPU-reference rate for this domain exists
EA5_WALL_S = 900
CEILINGS = {'requestedEvaluations': 50_000_000, 'gpuJobSeconds': 144_000}


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def plans():
    """The package's runner plans (namespace, variant) with their jobs, items and planned tries."""
    gpu_items = {**{j: 'EA-1' for j in SEARCH}, CONFIRM: 'EA-4'}
    cpu_items = {**{j: 'EA-2' for j in SEARCH}, CONFIRM: 'EA-4-cpu'}
    out = [{'key': 'ea-gpu', 'ns': 'ea', 'variant': None, 'subset': SEARCH + [CONFIRM], 'items': gpu_items},
           {'key': 'ea-cpu', 'ns': 'ea', 'variant': 'cpuref', 'subset': SEARCH + [CONFIRM], 'items': cpu_items}]
    for ns, _t, _p, _n in EA3:
        out.append({'key': ns, 'ns': ns, 'variant': None, 'subset': [CONTROL], 'items': {CONTROL: 'EA-3'}})
    for p in out:
        p['plan'] = R.plan_of(R.MATRIX_FILE, SCOPE, 'mini', p['ns'], p['variant'], p['subset'], p['items'])
        tries = {ns: n for ns, _t, _p, n in EA3}
        p['tries'] = {j['job']: tries.get(p['ns'], 1) for j in p['plan']['jobs']}
    return out


def all_jobs(ps):
    return [j['job'] for p in ps for j in p['plan']['jobs']]


def approval_of(p, ps, per_job_s, planned=True, fixture=True):
    """The in-memory approval of one plan: its planned tries plus room for ONE retry of its largest job; the package
    retry cap (1) counted over every EA job (retryPool)."""
    a = {'schema': R.APPROVAL_SCHEMA if fixture else TEMPLATE_SCHEMA, 'fixture': fixture, 'schedule': 'mini',
         'namespace': p['ns'], 'variant': p['variant'], 'jobs': sorted(p['subset']), 'items': p['items'],
         'scope': R.parse_scope(SCOPE), 'matrixSha256': R.sha_file(R.MATRIX_FILE),
         'perJobGpuSeconds': {'search': per_job_s, 'confirmation': per_job_s}}
    res = {j['job']: R.reservation_of(j, a) for j in p['plan']['jobs']}
    n = sum(p['tries'].values())
    req = sum(res[j]['requestedEvaluations'] * k for j, k in p['tries'].items())
    big = max(r['requestedEvaluations'] for r in res.values())
    cpu = p['variant'] == 'cpuref'
    a['limits'] = {'requestedEvaluations': req + big, 'gpuJobSeconds': 1 if cpu else (n + 1) * per_job_s}
    a['caps'] = {'byBackend': {'cpu' if cpu else 'gpu': {'requestedEvaluations': req + big}}, 'jobs': n + 1,
                 'maxTriesPerJob': max(p['tries'].values()) + 1, 'retries': 1}
    if planned:
        a['plannedTries'] = {j: k for q in ps for j, k in q['tries'].items() if k > 1}  # the whole retry pool
        a['retryPool'] = all_jobs(ps)
    if cpu:
        a['perJobWallSeconds'] = {'search': CPU_JOB_WALL_S, 'confirmation': CPU_JOB_WALL_S}
    return a


def sequence(ps):
    """The package's reservations in stage order (EA-0 reserves nothing): EA-1+EA-4 GPU, EA-2+EA-4 CPU, EA-3, EA-5."""
    seq = []
    for p in ps:
        for j in p['plan']['jobs']:
            seq += [(p['key'], j['job'])] * p['tries'][j['job']]
    seq.append(('ea5', 'EA-5'))
    return seq


def replay(ps, per_job_s, retries_at=(), planned=True, package_room=True, agg_s=AGG_S, pkg_req=None):
    """Replay one sequence; every try charged its full reservation (the worst case). retries_at: positions of the
    planned sequence after which a neutral failure is retried. Returns {'ok', 'refusedAt', 'why', 'spent'...}."""
    by = {p['key']: p for p in ps}
    aps = {p['key']: approval_of(p, ps, per_job_s, planned) for p in ps}
    seq = sequence(ps)
    order = []
    for i, s in enumerate(seq):
        order.append(s)
        order += [s] * sum(1 for r in retries_at if r == i)
    total = {}
    for s in order:
        total[s] = total.get(s, 0) + 1
    ledger, entries, seen = [], {k: [] for k in by}, {}
    pkg = {'requestedEvaluations': 0, 'gpuJobSeconds': 0}
    gpu_req = cpu_req = 0
    ea5_tries = 0
    amounts_of = {}
    for (k, job) in seq:
        if k == 'ea5':
            amounts_of[(k, job)] = {'requestedEvaluations': sum(EA5.values()), 'gpuJobSeconds': 0}
        else:
            j = next(x for x in by[k]['plan']['jobs'] if x['job'] == job)
            amounts_of[(k, job)] = R.reservation_of(j, aps[k])
    caps = {'requestedEvaluations': pkg_req, 'gpuJobSeconds': agg_s}
    for i, (k, job) in enumerate(order):
        seen[(k, job)] = seen.get((k, job), 0) + 1
        t = seen[(k, job)]
        amt = amounts_of[(k, job)]
        label = f'{job}-a{t}-t{t}' if k != 'ea5' else f'EA-5-t{t}'
        if k == 'ea5':
            # the EA-5 stage reserves its 41 CPU-reference evaluations on the package ledger and applies the same
            # package retry rule (tries beyond the planned 1, over every EA job)
            extra = sum(max(0, n - (by[kk]['tries'].get(jj, 1) if kk in by else 1)) for (kk, jj), n in seen.items())
            if extra > 1:
                return dict(ok=False, refusedAt=i + 1, label=label, why='EA-5: neutral retry 2 of the package; 1 allowed')
            ea5_tries += 1
        else:
            j = next(x for x in by[k]['plan']['jobs'] if x['job'] == job)
            why = R.cap_refusal(by[k]['plan'], aps[k], entries[k], ledger, j, t)
            if why:
                return dict(ok=False, refusedAt=i + 1, label=label, why=why)
        # the package ledger (the campaign budget ledger): committed + this reservation within each cap; with
        # package_room it also keeps room for every remaining PLANNED reservation of the package (mandatory work)
        rest = {u: 0 for u in pkg}
        if package_room:
            done_n = {}
            for s in order[:i + 1]:
                done_n[s] = done_n.get(s, 0) + 1
            for s in set(seq):
                left = max(0, sum(1 for x in seq if x == s) - done_n.get(s, 0))
                if s == (k, job):
                    left = max(0, sum(1 for x in seq if x == s) - t)
                for u in rest:
                    rest[u] += amounts_of[s][u] * left
        for u in pkg:
            if caps[u] is not None and pkg[u] + amt[u] + rest[u] > caps[u]:
                return dict(ok=False, refusedAt=i + 1, label=label,
                            why=f'package ledger {u}: committed {pkg[u]:,} + {amt[u]:,} + room {rest[u]:,} for the '
                                f'remaining planned reservations > {caps[u]:,}')
        for u in pkg:
            pkg[u] += amt[u]
        if k != 'ea5':
            rid = f'r{i + 1}'
            ledger.append({'kind': 'reserve', 'id': rid, 'job': label, 'amounts': amt})
            ledger.append({'kind': 'settle', 'id': rid, 'charged': amt})
            if by[k]['plan']['jobs'][0].get('variant') == 'cpuref':
                cpu_req += amt['requestedEvaluations']
            else:
                gpu_req += amt['requestedEvaluations']
            if t == total[(k, job)]:
                entries[k].append({'kind': 'complete', 'job': job})
        else:
            cpu_req += amt['requestedEvaluations']
    return dict(ok=True, reservations=len(order), gpuReservations=sum(1 for k, _ in order if k not in ('ea-cpu', 'ea5')),
                spent=dict(pkg), gpuRequested=gpu_req, cpuRequested=cpu_req)


def line_items(ps):
    aps = {p['key']: approval_of(p, ps, PER_JOB_S) for p in ps}
    by = {p['key']: p for p in ps}

    def res(k, job):
        j = next(x for x in by[k]['plan']['jobs'] if x.get('matrixJob', x['job']) == job)
        return R.reservation_of(j, aps[k])
    ea1 = [res('ea-gpu', j) for j in SEARCH]
    ea4 = res('ea-gpu', CONFIRM)
    ea2 = [res('ea-cpu', j) for j in SEARCH]
    ea4c = res('ea-cpu', CONFIRM)
    ea3 = [(ns, title, pt, n, res(ns, CONTROL)) for ns, title, pt, n in EA3]
    items = [
        {'id': 'EA-0', 'title': 'preflight (no evaluation)', 'gates': ['G1 (pins)'], 'gpuRequested': 0, 'cpuRequested': 0,
         'gpuReservations': 0, 'what': [
             'research-preflight; repository acceptance record in force (sha256 76ff80fd…, pin out of band)',
             'tools/gpu-backend/verify-acceptance.sh --rebuild --expect-record-sha256 76ff80fd… (reproducible gb14 build, '
             'CPU compile only; binary sha256 3bdfc8bd… required)',
             'door pins: the 8 SD03 verified prefix files below (size, sha256, last row, splits, sessions): the ONLY '
             'market-data reads of the package, each logged in A05A\'s own door log',
             'host admission (HG-2 snapshot of the approved commit, if separately approved; else the installed watchdog '
             '6726b14b… unchanged): MemAvailable ≥ stage MemoryHigh + 8 GiB, disk ≥ 120 GiB, VRAM headroom ≥ 3,072 MiB']},
        {'id': 'EA-1', 'title': 'official MINI searches on D19 (GPU)', 'gates': ['G1', 'G3', 'G6'],
         'jobs': [f'a05a-ea-{j[5:]}' for j in SEARCH], 'perTry': ea1[0],
         'gpuRequested': sum(r['requestedEvaluations'] for r in ea1), 'cpuRequested': 0, 'gpuReservations': 4},
        {'id': 'EA-2', 'title': 'CPU-reference mini-optimization (parity-test)', 'gates': ['parity'],
         'jobs': [f'a05a-ea-{j[5:]}-cpuref' for j in SEARCH], 'perTry': ea2[0],
         'gpuRequested': 0, 'cpuRequested': sum(r['requestedEvaluations'] for r in ea2), 'gpuReservations': 0},
        {'id': 'EA-3', 'title': 'G8 determinism repeat + G7 official-backend faults', 'gates': ['G7', 'G8'],
         'control': 'a05a-ea-C19-SD05-38-unseeded (EA-1, independent, uninterrupted)',
         'runs': [{'namespace': ns, 'job': f'a05a-{ns}-{CONTROL[5:]}', 'run': title, 'freshPoint': pt,
                   'plannedTries': n, 'perTry': r} for ns, title, pt, n, r in ea3],
         'gpuRequested': sum(n * r['requestedEvaluations'] for _ns, _t, _p, n, r in ea3), 'cpuRequested': 0,
         'gpuReservations': sum(n for _ns, _t, _p, n, _r in ea3)},
        {'id': 'EA-4', 'title': 'MINI confirmation SD05-38 C19 (GPU) + CPU reference', 'gates': ['G1', 'G3', 'G6'],
         'jobs': ['a05a-ea-C19-SD05-38-confirm', 'a05a-ea-C19-SD05-38-confirm-cpuref'],
         'what': ['pooled k = 4 × 34 = 136; arm-leader supplement ≤ 3 × 34 = 102; causal reruns ≤ 5 + 1 = 6; gate 29 '
                  '(GPU only); the same non-gate items on the CPU reference, bit for bit'],
         'perTry': {'gpu': ea4, 'cpu': ea4c}, 'gpuRequested': ea4['requestedEvaluations'],
         'cpuRequested': ea4c['requestedEvaluations'], 'gpuReservations': 1},
        {'id': 'EA-5', 'title': 'identities and causal access (CPU reference)', 'gates': ['G2', 'G4', 'G5'],
         'what': ['G4: SD05-38\'s sealed SD04 C19 selection with all but one book disabled (5) = each member\'s standalone '
                  '1-book run (5)',
                  'G4 non-vacuity control (v2 correction, +10): the EA-1 SD05-38 unseeded top centre, the same 5 + 5; at '
                  'least one member must trade, or G4 fails as vacuous',
                  'G5: SD04\'s sealed C19 selections of SD05-01/-12/-24/-32/-38 on the A05A own door (5) = the sealed '
                  'superset-door rows',
                  'G2: 8 SD05-01 candidates on D19 and on D21 (16): every decision on or before 2019-12-31 identical'],
         'evaluations': EA5, 'gpuRequested': 0, 'cpuRequested': sum(EA5.values()), 'gpuReservations': 0},
    ]
    return items, {'ea1': ea1, 'ea2': ea2, 'ea3': ea3, 'ea4': ea4, 'ea4c': ea4c}


def door_files():
    out = []
    for door, comps in DOOR_USE.items():
        syms = []
        for c in comps:
            for s in BOOKS[c]:
                if s not in syms:
                    syms.append(s)
        out += [{'door': door, 'symbol': s} for s in sorted(syms)]
    return out


def trace_agreement(ps, items, res):
    """The corrected fixture trace (ea-mini-corrected-points.json) against the proposal: the same jobs and tries, every
    try reserved exactly the proposal's requested evaluations, charged ≤ reserved, the fault points fire at distinct
    boundaries inside the control, G4/G5/G2 counts and the control equal."""
    d = json.load(open(TRACE))
    rows, ok = [], True

    def chk(name, cond, obs):
        nonlocal ok
        ok = ok and bool(cond)
        rows.append({'check': name, 'pass': bool(cond), 'observed': obs})
    acc = d['accounting']
    want = {f'a05a-ea-{j[5:]}': res['ea1'][0]['requestedEvaluations'] for j in SEARCH}
    want.update({f'a05a-ea-{j[5:]}-cpuref': res['ea2'][0]['requestedEvaluations'] for j in SEARCH})
    want['a05a-ea-C19-SD05-38-confirm'] = res['ea4']['requestedEvaluations']
    want['a05a-ea-C19-SD05-38-confirm-cpuref'] = res['ea4c']['requestedEvaluations']
    for job, w in sorted(want.items()):
        lg = acc[job]['ledger']
        chk(f'{job}: one try reserved {w}', len(lg) == 1 and lg[0]['reserved']['requestedEvaluations'] == w,
            [x['reserved']['requestedEvaluations'] for x in lg])
        chk(f'{job}: charged ≤ reserved', all(x['charged']['requestedEvaluations'] <= x['reserved']['requestedEvaluations']
                                              for x in lg), [x['charged']['requestedEvaluations'] for x in lg])
    for ns, _t, pt, n, r in res['ea3']:
        lg = d['ea3']['runs'][ns]['ledger']
        chk(f'EA-3 {ns}: {n} planned tries, each reserved {r["requestedEvaluations"]}',
            len(lg) == n and all(x['reserved']['requestedEvaluations'] == r['requestedEvaluations'] for x in lg),
            [x['reserved']['requestedEvaluations'] for x in lg])
    pts = d['points']
    chk('EA-3 fresh points are the proposal\'s (stop 150, kill 250, lose 200)', pts == {'stop': 150, 'kill': 250, 'lose': 200}, pts)
    fired = d['ea3']['firedAt']
    chk('EA-3 points fire at distinct checkpoint boundaries inside the control', d['ea3']['distinctBoundaries'] and
        len(set(fired.values())) == 3 and max(fired.values()) < d['ea3']['controlFreshPerTry'][0],
        {'firedAt': fired, 'controlFresh': d['ea3']['controlFreshPerTry']})
    ev = d['ea5']['evaluations']
    chk('EA-5 counts: G4 10, G5 5, G2 16 and the G4 control 10 (= 41)',
        (ev['G4'], ev['G5'], ev['G2'], ev['controls']) == (EA5['G4'], EA5['G5'], EA5['G2'], EA5['G4-control']), ev)
    chk('the trace is simulated with zero actual spend', d['simulated'] is True and d['actualSpend'] ==
        {'gpuJobSeconds': 0, 'gpuJobs': 0, 'marketDataReads': 0, 'requestedEvaluations': 0}, d['actualSpend'])
    chk('the trace passed every check', d['summary']['fail'] == 0, d['summary'])
    return ok, rows, {'path': os.path.relpath(TRACE, REPO), 'sha256': sha(TRACE)}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    a = ap.parse_args(argv)
    ps = plans()
    items, res = line_items(ps)
    gpu_planned = sum(i['gpuRequested'] for i in items)
    cpu_planned = sum(i['cpuRequested'] for i in items)
    gpu_res = sum(i['gpuReservations'] for i in items)
    retry = {'gpuRequested': res['ea1'][0]['requestedEvaluations'], 'cpuRequested': res['ea2'][0]['requestedEvaluations'],
             'gpuReservations': 1, 'gpuJobSeconds': PER_JOB_S}
    maxima = {'gpuRequestedEvaluations': gpu_planned + retry['gpuRequested'],
              'cpuReferenceEvaluations': cpu_planned + retry['cpuRequested'],
              'requestedEvaluations': gpu_planned + cpu_planned + retry['gpuRequested'] + retry['cpuRequested'],
              'requestedWithOneRetry': gpu_planned + cpu_planned + max(retry['gpuRequested'], retry['cpuRequested']),
              'gpuJobs': gpu_res + 1, 'gpuJobSeconds': AGG_S, 'perJobHardStopSeconds': PER_JOB_S,
              'perJobDeadlineSeconds': R.deadline_of(PER_JOB_S), 'cpuJobWallSeconds': CPU_JOB_WALL_S,
              'cpuWallMinutes': 90, 'totalWallHours': 4, 'storageGiB': 3, 'marketDataFiles': len(door_files())}
    old = json.load(open(OLD))
    # every allowed sequence: no retry, or the single neutral retry after any planned reservation
    seq = sequence(ps)
    allowed = [()] + [(i,) for i in range(len(seq))]
    runs = []
    for r in allowed:
        x = replay(ps, PER_JOB_S, r, pkg_req=maxima['requestedEvaluations'])
        runs.append({'retryAfter': None if not r else f'{seq[r[0]][1]} (reservation {r[0] + 1})', **x})
    worst = {u: max(x['spent'][u] for x in runs if x['ok']) for u in ('requestedEvaluations', 'gpuJobSeconds')}
    second = []
    for i in range(len(seq)):
        for j in range(i, len(seq)):
            x = replay(ps, PER_JOB_S, (i, j), pkg_req=maxima['requestedEvaluations'])
            second.append(x)
    old_shape = {
        'packageRoom': replay(ps, OLD_PER_JOB_S, (), pkg_req=old['maxima']['requestedEvaluations']),
        'packageLedgerOnly': replay(ps, OLD_PER_JOB_S, (), package_room=False, pkg_req=old['maxima']['requestedEvaluations']),
        'v1RunnerRoomNoPlannedTries': replay(ps, OLD_PER_JOB_S, (), planned=False, package_room=False,
                                             pkg_req=old['maxima']['requestedEvaluations']),
    }
    # the aggregate binds on its own: one second more per job (91 s) refuses at the first reservation
    b91 = [(r, replay(ps, PER_JOB_S + 1, r, pkg_req=maxima['requestedEvaluations'])) for r in allowed]
    refused91 = [(r, x) for r, x in b91 if not x['ok']]
    bind = {'ok': not refused91, 'allowedSequences': len(b91), 'refused': len(refused91),
            'refusedAreExactlyTheGpuRetries': sorted(r[0] for r, _x in refused91) ==
            sorted(i for i, s in enumerate(seq) if s[0] not in ('ea-cpu', 'ea5')),
            'first': None if not refused91 else {'retryAfter': f'{seq[refused91[0][0][0]][1]}', **refused91[0][1]}}
    trace_ok, trace_rows, trace_src = trace_agreement(ps, items, res)
    gpu_wall = maxima['gpuJobs'] * R.deadline_of(PER_JOB_S)
    cpu_wall = (5 + 1) * R.deadline_of(CPU_JOB_WALL_S) + EA5_WALL_S
    templates = {p['key']: approval_of(p, ps, PER_JOB_S, fixture=False) for p in ps}
    for k, t in templates.items():
        t.pop('fixture')
        t['status'] = 'TEMPLATE — inert: not an approval; no decision record, no dispatch scope, never readable as one'
    rec = {
        'schema': SCHEMA,
        'status': 'PROPOSAL — INERT. Current allowance 0 requested evaluations, 0 GPU jobs, 0 GPU-job seconds, no '
                  'market data (owner decision D1, 2026-12-20). Nothing here authorizes, queues or reserves anything.',
        'supersedes': {'path': os.path.relpath(OLD, REPO), 'sha256': sha(OLD), 'role': 'superseded request, preserved'},
        'schedule': R.SCHEDULES['mini'], 'gatePerGpuTry': R.GATE,
        'dataScope': {'files': door_files(), 'derivation': 'union of the EA subjects\' books per door: D19 all five '
                      'compositions (EA-1/3/4 SD05-01, SD05-38; EA-5 G4/G5 SD05-01/-12/-24/-32/-38); D21 only G2 '
                      '(SD05-01 = DE)', 'refused': 'D23, D24, FULL, any 2025+ data, validation inputs, refreshed data'},
        'items': items,
        'planned': {'gpuRequested': gpu_planned, 'cpuRequested': cpu_planned, 'gpuReservations': gpu_res,
                    'gpuJobSeconds': gpu_res * PER_JOB_S},
        'retry': {**retry, 'rule': 'at most ONE neutral retry in the whole package (caps.retries 1 over retryPool = every '
                  'EA job; the EA-5 stage applies the same count): a classified, scientifically neutral failure only '
                  '(e.g. a transient unit start failure before any evaluation). Never a safety, integrity, '
                  'authorization, parity, budget, guard (exit 75–77) or lost-evaluator (exit 78) stop. The EA-3 resumes '
                  'are planned tries (plannedTries 2), never retries.'},
        'maxima': maxima,
        'reconciliation': [
            {'line': 'GPU requested', 'v1': old['maxima']['gpuRequestedEvaluations'], 'v2': maxima['gpuRequestedEvaluations'],
             'why': 'unchanged: EA-1 4 × 445 + EA-3 7 × 445 + EA-4 273 = 5,168, + one 445 retry'},
            {'line': 'CPU-reference requested', 'v1': old['maxima']['cpuReferenceEvaluations'],
             'v2': maxima['cpuReferenceEvaluations'], 'why': '+10: the G4 non-vacuity control (EA-5 31 → 41); EA-2 4 × 416, '
             'EA-4 244, one 416 retry'},
            {'line': 'requested (both maxima)', 'v1': old['maxima']['requestedEvaluations'], 'v2': maxima['requestedEvaluations'],
             'why': 'the sum of the two backend maxima (each with its retry room); with the single retry the actual '
             f'worst is {maxima["requestedWithOneRetry"]:,}'},
            {'line': 'GPU reservations ("jobs")', 'v1': old['maxima']['gpuJobs'], 'v2': maxima['gpuJobs'],
             'why': '12 planned tries (EA-1 4, EA-3 1 + 2 + 2 + 2, EA-4 1) + 1 retry'},
            {'line': 'GPU-job seconds, aggregate', 'v1': old['maxima']['gpuJobSeconds'], 'v2': AGG_S,
             'why': 'kept and enforced on its own (package ledger cap and every plan\'s limit)'},
            {'line': 'per-job hard stop (s)', 'v1': old['maxima']['perJobHardStopSeconds'], 'v2': PER_JOB_S,
             'why': '13 × 120 = 1,560 > 1,170: the worst allowed sequence is refused (below); floor(1,170 / 13) = 90 is '
             'the smallest compliant revision that keeps every other limit. Evidence: SD04 P0/P1 D19 5-book MINI-size '
             'jobs need a fresh-process overhead of 11.5 s plus < 2 s of calls; the planned worst was 60 s'},
            {'line': 'CPU wall (min)', 'v1': old['maxima']['cpuWallMinutes'], 'v2': 90,
             'why': f'deadlines: 6 CPU-reference tries × {R.deadline_of(CPU_JOB_WALL_S)} s + EA-5 {EA5_WALL_S} s = '
             f'{cpu_wall} s = {cpu_wall / 60:.1f} min ≤ 90 (no measured CPU-reference rate exists: SD04 used 0 CPU replays)'},
            {'line': 'total wall (h)', 'v1': old['maxima']['totalWallHours'], 'v2': 4,
             'why': f'GPU deadlines {gpu_wall} s + CPU {cpu_wall} s + EA-0 rebuild/pins ≤ 45 min + verification ≤ 20 min '
             f'= {(gpu_wall + cpu_wall) / 3600 + 65 / 60:.2f} h ≤ 4'},
            {'line': 'storage (GiB)', 'v1': old['maxima']['storageGiB'], 'v2': 3,
             'why': 'the whole fixture miniature wrote 23.3 MiB (the same record counts; archives, logs, checkpoints); '
             'real GPU attestations and server logs are added; 3 GiB kept as the cap'},
            {'line': 'market-data files', 'v1': old['maxima']['marketDataFiles'], 'v2': len(door_files()),
             'why': 'the same eight files, now derived from the subjects\' books'},
        ],
        'sequences': {
            'allowed': len(allowed), 'allComplete': all(x['ok'] for x in runs), 'worstSpent': worst,
            'worstRequestedByBackend': {'gpu': max(x['gpuRequested'] for x in runs), 'cpu': max(x['cpuRequested'] for x in runs)},
            'runs': runs,
            'secondRetry': {'tried': len(second), 'allRefusedBeforeReserving': all(not x['ok'] for x in second),
                            'refusalReasons': sorted({x['why'].split(':')[-1].strip() for x in second if not x['ok']})},
            'v1Shape120s': old_shape,
            'aggregateBindsOnItsOwn': {'perJobSeconds': PER_JOB_S + 1, **bind},
        },
        'traceAgreement': {'source': trace_src, 'pass': trace_ok, 'checks': trace_rows},
        'stopConditions': [
            'any GPU ≠ CPU difference in a compared record, optimizer state or selection (parity)',
            'an official gate, attestation or acceptance-record failure (STALE), or a door pin mismatch',
            'any G2/G4/G5/G7/G8 mismatch, or a vacuous G4/G2 identity',
            'a reservation the runner or the package ledger refuses (never spend past a limit; room is kept for every '
            'remaining planned try)',
            f'a GPU try reaching {PER_JOB_S} s (deadline {R.deadline_of(PER_JOB_S)} s, charged in full); a CPU try reaching '
            f'{CPU_JOB_WALL_S} s; CPU wall above 90 min; total wall above 4 h',
            'a host-guard hold or critical verdict, MemAvailable < stage MemoryHigh + 8 GiB at admission, disk < 100 GiB '
            '(warn 120), VRAM headroom < 3,072 MiB, any D1 swap',
            'any attempt to open a door or file outside the data scope',
            'a second neutral retry anywhere in the package'],
        'approvalTemplates': templates,
        'execution': {'manifest': 'a separate supervised ACCEPTANCE-ONLY campaign (policy 2.2.0), written only after '
                      'the owner confirms the platform evaluation is finished and approves this package and its limits; '
                      'terminal owner gate; nothing later queued',
                      'resources': 'one GPU job at a time; ≤ 8 host workers; MemoryHigh 44 GiB / MemoryMax 48 GiB, swap 0; '
                      'nice 10, idle I/O class',
                      'cumulative': 'every charge counts toward 50,000,000 requested evaluations and 144,000 GPU-job '
                      'seconds across phases'},
        'shareOfCeilings': {'requested': maxima['requestedEvaluations'] / CEILINGS['requestedEvaluations'],
                            'gpuJobSeconds': AGG_S / CEILINGS['gpuJobSeconds']},
        'actualSpend': {'requestedEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0, 'marketDataReads': 0},
    }
    os.makedirs(a.out, exist_ok=True)
    p = os.path.join(a.out, 'EA_PROPOSAL.v2.json')
    with open(p, 'w') as f:
        json.dump(rec, f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write('\n')
    with open(os.path.join(a.out, 'EA_RESULT_TEMPLATE.v2.json'), 'w') as f:
        json.dump(result_template(rec), f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write('\n')
    with open(os.path.join(a.out, 'EA_PROPOSAL.v2.md'), 'w') as f:
        f.write(markdown(rec))
    ok = rec['sequences']['allComplete'] and rec['sequences']['secondRetry']['allRefusedBeforeReserving'] and \
        trace_ok and not bind['ok'] and bind['refusedAreExactlyTheGpuRetries'] and worst['gpuJobSeconds'] <= AGG_S
    print(json.dumps({'ok': ok, 'worst': worst, 'maxima': maxima, 'v1': {k: (v['ok'], v.get('refusedAt'), v.get('label'))
                                                                        for k, v in old_shape.items()}}))
    return 0 if ok else 1


def result_template(rec):
    """The blank result record a future, separately approved EA fills in (never pre-filled)."""
    blank = {'status': None, 'requested': None, 'charged': None, 'gpuJobSeconds': None, 'wallSeconds': None,
             'evidence': [], 'mismatches': None}
    return {'schema': 'msd1-a05a-ea-result/2', 'status': 'BLANK TEMPLATE — no EA has run (allowance 0)',
            'proposal': {'path': 'research/multi-security-d1-pool/assignment05a/engineering2/acceptance/EA_PROPOSAL.v2.json',
                         'sha256': None},
            'approval': {'decisionRecord': None, 'approvedAt': None, 'limits': None},
            'items': {i['id']: copy.deepcopy(blank) for i in rec['items']},
            'gates': {g: None for g in ('G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'parity')},
            'retryUsed': None, 'spend': {'requestedEvaluations': None, 'gpuJobs': None, 'gpuJobSeconds': None,
                                         'cpuWallSeconds': None, 'marketDataFiles': None, 'storageBytes': None},
            'verdict': None}


def markdown(r):
    m = r['maxima']
    L = ['# MSD1-A05A engineering acceptance (EA) proposal v2 — INERT', '',
         '**Status:** proposal only. The allowance is 0 requested evaluations, 0 GPU jobs, 0 GPU-job seconds and no '
         'market data (owner decision D1). Nothing here authorizes, queues or reserves work. A real EA needs the owner\'s '
         'confirmation that the platform evaluation is finished and a separate explicit approval of this package and '
         'its limits.', '',
         'Generated by `tools/multi-security-d1-pool/a05a/eng2/ea_proposal_v2.py` from `runner_v2.reservation_of` (MINI '
         'schedule). Every allowed sequence is replayed through `runner_v2.cap_refusal` on one shared ledger, together '
         'with the package-ledger caps. Superseded: `engineering/acceptance/ACCEPTANCE_REQUEST.json` '
         f'(`{r["supersedes"]["sha256"][:8]}…`), preserved.', '',
         '## Line items (requested evaluations per try = the runner reservation)', '',
         '| Item | Gates | GPU tries | GPU requested | CPU requested |', '|---|---|---:|---:|---:|']
    for i in r['items']:
        L.append(f'| {i["id"]} {i["title"]} | {", ".join(i["gates"])} | {i["gpuReservations"]} | {i["gpuRequested"]:,} | '
                 f'{i["cpuRequested"]:,} |')
    pl = r['planned']
    L += [f'| **planned** | | **{pl["gpuReservations"]}** | **{pl["gpuRequested"]:,}** | **{pl["cpuRequested"]:,}** |',
          f'| one neutral retry (package) | | 1 | ≤ {r["retry"]["gpuRequested"]} | ≤ {r["retry"]["cpuRequested"]} |', '',
          'EA-3 runs, each against the independent uninterrupted control a05a-ea-C19-SD05-38-unseeded (EA-1):', '',
          '| Namespace | Run | Fresh point | Planned tries | Requested per try |', '|---|---|---:|---:|---:|']
    for x in next(i for i in r['items'] if i['id'] == 'EA-3')['runs']:
        L.append(f'| {x["namespace"]} | {x["run"]} | {x["freshPoint"] or "—"} | {x["plannedTries"]} | '
                 f'{x["perTry"]["requestedEvaluations"]} |')
    L += ['', 'The lost-server point moves from 100 to 200 fresh evaluations: at 100 it fired at the same checkpoint '
          'boundary (160) as the graceful stop, so the two faults were not distinct. At 200 it fires at 224, the stop at '
          '160 and the kill at 256, all inside the control\'s 416 fresh evaluations (fixture trace).', '',
          '## Data scope (the only market-data reads)', '', '| Door | Files |', '|---|---|']
    for door in ('D19', 'D21'):
        L.append(f'| {door} | {", ".join(f["symbol"] for f in r["dataScope"]["files"] if f["door"] == door)} |')
    L += ['', f'Refused: {r["dataScope"]["refused"]}.', '', '## Reconciliation with the superseded request', '',
          '| Line | v1 | v2 | Why |', '|---|---:|---:|---|']
    for x in r['reconciliation']:
        L.append(f'| {x["line"]} | {x["v1"]:,} | {x["v2"]:,} | {x["why"]} |')
    s = r['sequences']
    v1 = s['v1Shape120s']
    L += ['', '## Every allowed sequence fits; the v1 shape is refused', '',
          f'- **{s["allowed"]} allowed sequences** (no retry, or the single retry after any of the '
          f'{s["allowed"] - 1} planned reservations), each try charged its full reservation: '
          f'{"all complete" if s["allComplete"] else "NOT all complete"}. Worst package spend '
          f'{s["worstSpent"]["requestedEvaluations"]:,} requested (GPU {s["worstRequestedByBackend"]["gpu"]:,}, CPU '
          f'{s["worstRequestedByBackend"]["cpu"]:,}) and {s["worstSpent"]["gpuJobSeconds"]:,} GPU-job s ≤ {m["gpuJobSeconds"]:,}.',
          f'- **A second retry** ({s["secondRetry"]["tried"]} placements): '
          f'{"every one refused before it reserves" if s["secondRetry"]["allRefusedBeforeReserving"] else "NOT always refused"}.',
          f'- **v1 shape (120 s per try, 1,170 s aggregate):** with room kept for the remaining planned tries, refused at '
          f'reservation {v1["packageRoom"].get("refusedAt")} (`{v1["packageRoom"].get("label")}`): '
          f'{v1["packageRoom"].get("why")}. On the package ledger alone (no room kept), refused at reservation '
          f'{v1["packageLedgerOnly"].get("refusedAt")} (`{v1["packageLedgerOnly"].get("label")}`, the kill resume): '
          f'{v1["packageLedgerOnly"].get("why")}. With the v1 runner room rule (one try per remaining job, no planned '
          f'tries) it is refused at reservation {v1["v1RunnerRoomNoPlannedTries"].get("refusedAt")}.',
          f'- **The aggregate binds on its own:** at 91 s per try (1,170 unchanged), {s["aggregateBindsOnItsOwn"]["refused"]} '
          f'of the {s["aggregateBindsOnItsOwn"]["allowedSequences"]} allowed sequences are refused, exactly those whose '
          f'retry is a GPU try{"" if s["aggregateBindsOnItsOwn"]["refusedAreExactlyTheGpuRetries"] else " (NOT verified)"}; the first at '
          f'reservation {s["aggregateBindsOnItsOwn"]["first"]["refusedAt"]}: {s["aggregateBindsOnItsOwn"]["first"]["why"]}.',
          '- Runner change (v2, opt-in): `plannedTries` keeps room for an interrupted control\'s planned resume; '
          '`caps.retries` with `retryPool` counts neutral retries over the whole package on the shared ledger. Without '
          'them the earlier rule is unchanged (tests/test_eng2_repairs.py).', '',
          '## Agreement with the fixture trace', '',
          f'Source `{r["traceAgreement"]["source"]["path"]}` (`{r["traceAgreement"]["source"]["sha256"][:8]}…`, simulated '
          f'counters, zero spend): {"PASS" if r["traceAgreement"]["pass"] else "FAIL"}, '
          f'{sum(1 for c in r["traceAgreement"]["checks"] if c["pass"])}/{len(r["traceAgreement"]["checks"])} checks.', '',
          '## Retry eligibility and stop rules', '', r['retry']['rule'], '']
    L += [f'- {x}' for x in r['stopConditions']]
    L += ['', '## Maxima (proposal)', '', '| Limit | Value |', '|---|---:|']
    for k, v in m.items():
        L.append(f'| {k} | {v:,} |')
    L += ['', f'Share of the cumulative ceilings: requested {r["shareOfCeilings"]["requested"]:.6%}, GPU-job seconds '
          f'{r["shareOfCeilings"]["gpuJobSeconds"]:.4%}. Actual spend: 0 / 0 / 0 / no market data.', '',
          'Approval templates (`approvalTemplates`) use the schema `msd1-a05a-approval-template/2`, which the runner '
          'refuses. They carry no decision record and no dispatch scope. The blank result record is '
          '`EA_RESULT_TEMPLATE.v2.json`.', '']
    return '\n'.join(L)


if __name__ == '__main__':
    sys.exit(main())
