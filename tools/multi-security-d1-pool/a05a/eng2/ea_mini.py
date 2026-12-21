#!/usr/bin/env python3
"""MSD1 A05A offline continuation §3A: the MINIATURE engineering-acceptance program EA-0…EA-5 on FIXTURES ONLY.

It runs the EA proposal's exact subjects and schedule through the production control path: runner v2, then the
TypeScript job (main.ts), then the E3 guard, then EvalLab. The backend is always ts-fixture (synthetic calm doors, the
in-process fixture evaluator). It never opens a GPU, market data, the campaign budget or any approval that could
dispatch.

  * EA-0  offline preflight. Checks the matrix against its independent pins, refuses every real dispatch, and checks the
          approval shapes. No evaluation.
  * EA-1  the GPU namespace `ea` with the MINI schedule: the four searches a05a-ea-C19-SD05-38-{seeded,unseeded,plain}
          and a05a-ea-C19-SD05-01-unseeded. Each is reserved at 416 + 29 = 445.
  * EA-4  the same plan: the MINI confirmation a05a-ea-C19-SD05-38-confirm (k = 4 × 34 = 136, supplement ≤ 102,
          causal ≤ 6, gate 29; total ≤ 273).
  * EA-2  the CPU-reference copy (variant cpuref, label suffix -cpuref) of the same five jobs. No gate, no GPU-job
          seconds; CPU tracked separately (byBackend). Every result must equal its GPU-namespace counterpart bit for bit
          after the job-id normalization (the parity recompute). The EA-4 CPU line is ≤ 244.
  * EA-3  the G8 repeat and three G7 faults against the INDEPENDENT control EA-1 a05a-ea-C19-SD05-38-unseeded, each in
          its own namespace:
            ea3r  the repeat (1 attempt);
            ea3s  a graceful stop at 150 FRESH evaluations, then a resume;
            ea3k  a SIGKILL of the disposable D1 job process at 250 FRESH, then a resume;
            ea3l  a SIGKILL of the job's OWN evaluator server child at 100 FRESH (lost server: exit 78), then a resume.
          Each resumed result must equal the control. Each attempt is charged separately and conservatively.
  * EA-5  identities and causal access, run by eaIdentities.ts on the fixture CPU reference. G4: a 5-book candidate
          with all but one book disabled equals that book's standalone 1-book run. G5: own door = superset door. G2: D19
          vs D21 decisions identical up to the D19 cutoff.

Every counter in the outputs is SIMULATED: fixture evaluations on synthetic doors, which are never real requested
evaluations and are never charged to any allowance. They are reported separately from actual spend, which is zero.

  python3 -I -B ea_mini.py --out DIR/ea-mini.json --work DIR
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
A05A = os.path.dirname(HERE)
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import runner_v2 as R  # noqa: E402

REPO = R.REPO
NODE = os.environ.get('A05A_NODE') or shutil.which('node')
SCOPE = 'C19:SD05-01,SD05-38'
SEARCH = ['a05a-C19-SD05-38-seeded', 'a05a-C19-SD05-38-unseeded', 'a05a-C19-SD05-38-plain', 'a05a-C19-SD05-01-unseeded']
CONFIRM = 'a05a-C19-SD05-38-confirm'
CONTROL = 'a05a-C19-SD05-38-unseeded'
GPU_ITEMS = {**{j: 'EA-1' for j in SEARCH}, CONFIRM: 'EA-4'}
CPU_ITEMS = {**{j: 'EA-2' for j in SEARCH}, CONFIRM: 'EA-4-cpu'}
# the proposal's item limits (ACCEPTANCE_REQUEST §items; the EA v2 proposal); the fixture approvals use them unchanged
LIMITS = {'EA-1': 1780, 'EA-2': 1664, 'EA-3': 3115, 'EA-4': 273, 'EA-4-cpu': 244, 'EA-5': 31}
FAULTS = {  # namespace: (title, mode, fresh point)
    'ea3r': ('G8 repeat (1 attempt)', None, None),
    'ea3s': ('graceful stop at 150 fresh, resume', 'stop', 150),
    'ea3k': ('SIGKILL of the D1 job process at 250 fresh, resume', 'kill', 250),
    'ea3l': ('SIGKILL of the job\'s own evaluator server child at 100 fresh (lost server), resume', 'lose', 100),
}


def sha_file(p):
    return R.sha_file(p)


def ns_id(job, ns, variant=None):
    x = job.replace('a05a-', f'a05a-{ns}-', 1) if ns else job
    return x + ('-cpuref' if variant == 'cpuref' else '')


def approval(path, items, ns, variant, subset, per_item_limits, extra=None, tries=1):
    req = sum(per_item_limits.values())
    d = {'schema': R.APPROVAL_SCHEMA, 'fixture': True, 'schedule': 'mini', 'namespace': ns, 'variant': variant,
         'jobs': subset, 'items': items, 'scope': R.parse_scope(SCOPE), 'matrixSha256': sha_file(R.MATRIX_FILE),
         'limits': {'requestedEvaluations': req, 'gpuJobSeconds': 1 if variant == 'cpuref' else 120 * tries * len(subset)},
         'perJobGpuSeconds': {'search': 120, 'confirmation': 120},
         'caps': {'byItem': {k: {'requestedEvaluations': v} for k, v in per_item_limits.items()},
                  'byBackend': {'cpu' if variant == 'cpuref' else 'gpu': {'requestedEvaluations': req}},
                  'maxTriesPerJob': 2, 'jobs': 2 * len(subset)}}
    if variant == 'cpuref':
        d['perJobWallSeconds'] = {'search': 300, 'confirmation': 300}
    d.update(extra or {})
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(d, f, sort_keys=True)
    return path


def runner(cmd, res, ap, ledger, attempt=1, env_extra=None, timeout=1800):
    env = {k: v for k, v in os.environ.items()
           if k not in ('MSD1_A05A_TS_FAULT', 'MT_STOP_FILE', 'MSD1_A05A_INTERFERENCE_FILE', 'MSD1_A05A_SLICE_DIR',
                        'MSD1_A05A_DISPATCH', 'MSD1_A05A_FIXTURE_SCHEDULE')}
    env.update(A05A_TEST_LEDGER=ledger, GPU_POLICY_PURPOSE='parity-test', A05A_NODE=NODE, MT_ATTEMPT=str(attempt))
    env.update(env_extra or {})
    c = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), cmd, '--results', res, '--approval', ap,
         '--scope', SCOPE, '--backend', 'ts-fixture']
    t0 = time.monotonic()
    cp = subprocess.run(c, env=env, capture_output=True, text=True, timeout=timeout)
    # the disposable root is written as <work> (no machine path in the record)
    tail = cp.stderr[-1200:].replace(os.path.dirname(os.path.dirname(os.path.abspath(res))), '<work>')
    return {'rc': cp.returncode, 'seconds': round(time.monotonic() - t0, 2), 'stderrTail': tail}


def ledger_entries(ledger):
    return R.DirectLedger(ledger, {'requestedEvaluations': 10 ** 9, 'gpuJobSeconds': 10 ** 9}).entries()


def closes_of(ledger, job):
    res, closes = R.ledger_view(ledger_entries(ledger))
    out = []
    for rid, le in sorted(res.items()):
        m = R.LABEL_RE.match(str(le.get('job')))
        if not m or m.group(1) != job:
            continue
        cl = closes.get(rid)
        out.append({'label': le['job'], 'reserved': le.get('amounts'),
                    'outcome': cl[0].get('outcome') if cl else None,
                    'charged': cl[0].get('charged') if cl else None})
    return out


def job_dir(res, job):
    return os.path.join(res, 'C19', 'jobs', job)


def norm(obj, job, ref):
    """A result with this job's id replaced by the reference id (the label/namespace is an attempt identity, never a
    scientific one: everything else must be identical)."""
    s = json.dumps(obj, sort_keys=True, separators=(',', ':'))
    return json.loads(s.replace(job, ref))


def result_of(res, job):
    p = os.path.join(job_dir(res, job), 'result.json')
    with open(p) as f:
        return json.load(f)


def detail_files(res, job):
    """Every try's usage-detail.json of a job, in try order."""
    out = []
    root = job_dir(res, job)
    for dp, _, fs in sorted(os.walk(root)):
        if 'usage-detail.json' in fs:
            with open(os.path.join(dp, 'usage-detail.json')) as f:
                out.append({'dir': os.path.relpath(dp, root), **json.load(f)})
    return out


def fault_marks(res, job):
    st = os.path.join(job_dir(res, job), 'state')
    out = {}
    if os.path.isdir(st):
        for n in sorted(os.listdir(st)):
            if n.startswith('fault-fired-'):
                with open(os.path.join(st, n)) as f:
                    t = f.read().strip()
                try:
                    out[n] = json.loads(t)
                except ValueError:
                    out[n] = t
    return out


def counters(res, job, ledger):
    """The separately reported counters of one job (review 2 §3B): requested (items submitted, every try), distinct
    (distinct phenotypes in the job's evaluation log), executed (fresh evaluations), hit (cache hits), reserved,
    settled (charged) and outstanding (reserved, not yet settled). All SIMULATED (fixture)."""
    det = detail_files(res, job)
    led = closes_of(ledger, job)
    ids, n = set(), 0
    pts = os.path.join(job_dir(res, job), 'state', 'points.jsonl')
    if os.path.exists(pts):
        with open(pts) as f:
            for line in f:
                if line.strip():
                    n += 1
                    v = json.loads(line).get('v') or {}
                    pid = (v.get('p') or {}).get('id')
                    if pid:
                        ids.add(pid)
    return {'requested': sum(d['submitted'] for d in det), 'distinct': len(ids), 'loggedPoints': n,
            'executed': sum(d.get('fresh', 0) for d in det), 'hit': sum(d.get('hits', 0) for d in det),
            'gate': sum(d['gate'] for d in det),
            'reserved': sum(x['reserved']['requestedEvaluations'] for x in led),
            'settled': sum(x['charged']['requestedEvaluations'] for x in led if x['charged']),
            'outstanding': sum(x['reserved']['requestedEvaluations'] for x in led if not x['charged']),
            'gpuJobSecondsReserved': sum(x['reserved']['gpuJobSeconds'] for x in led),
            'gpuJobSecondsSettled': sum(x['charged']['gpuJobSeconds'] for x in led if x['charged']),
            'cpuWallSeconds': sum(d.get('cpuWallSeconds', 0) for d in det), 'tries': len(led)}


class Checks:
    def __init__(self):
        self.rows = []

    def __call__(self, gate, name, ok, detail=None):
        self.rows.append({'gate': gate, 'check': name, 'ok': bool(ok), 'detail': detail})
        return ok


def ea0(C, work):
    """Offline preflight: the matrix against its pins; dispatch refused for every real backend; no evaluation."""
    with open(R.MATRIX_FILE) as f:
        prob = R.validate_matrix(json.load(f))
    C('G1', 'EA-0: the job matrix validates against SD05_FREEZE and DOOR_PINS (independent pins)', not prob, prob[:4])
    ap = approval(os.path.join(work, 'ea0', 'approval.json'), GPU_ITEMS, 'ea', None, SEARCH + [CONFIRM],
                  {k: LIMITS[k] for k in ('EA-1', 'EA-4')}, {'fixture': False})
    for backend in ('official', 'cpu-reference'):
        c = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), 'run', '--results',
             os.path.join(work, 'ea0', f'res-{backend}'), '--approval', ap, '--scope', SCOPE, '--backend', backend]
        env = {k: v for k, v in os.environ.items() if k != 'MSD1_A05A_DISPATCH'}
        env.update(A05A_NODE=NODE)
        cp = subprocess.run(c, env=env, capture_output=True, text=True, timeout=300)
        C('G1', f'EA-0: a non-fixture EA approval without a decision record is refused on {backend} (no dispatch '
          'credential exists)', cp.returncode == R.EXIT['integrity'] and 'approval refused' in cp.stderr,
          {'rc': cp.returncode, 'stderr': cp.stderr[-300:]})
        C('G1', f'EA-0: nothing was written for {backend}',
          not os.path.exists(os.path.join(work, 'ea0', f'res-{backend}', 'journal.jsonl')))


def main():
    ap_ = argparse.ArgumentParser()
    ap_.add_argument('--work', required=True)
    ap_.add_argument('--out', required=True)
    ap_.add_argument('--points', default='150,250,100',
                     help='EA-3 fresh points stop,kill,lose (the proposal: 150,250,100; the correction: 150,250,200)')
    a = ap_.parse_args()
    pts = [int(x) for x in a.points.split(',')]
    if len(pts) != 3 or min(pts) < 1:
        raise SystemExit('--points: three positive integers')
    for ns, p in zip(('ea3s', 'ea3k', 'ea3l'), pts):
        t, mode, _ = FAULTS[ns]
        FAULTS[ns] = (re.sub(r'at \d+ fresh', f'at {p} fresh', t), mode, p)
    work = os.path.abspath(a.work)
    if os.path.exists(work):
        raise SystemExit(f'{work} exists: a fresh disposable root is required')
    os.makedirs(work)
    C = Checks()
    out = {'schema': 'msd1-a05a-ea-mini/1', 'simulated': True, 'points': dict(zip(('stop', 'kill', 'lose'), pts)),
           'note': 'fixture evaluations on synthetic doors: simulated counters, never real requested evaluations; '
                   'actual spend 0 requested / 0 GPU jobs / 0 GPU-job seconds / 0 market-data reads',
           'actualSpend': {'requestedEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0, 'marketDataReads': 0},
           'treeHead': subprocess.run(['git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True,
                                      text=True).stdout.strip(),
           'runs': {}}
    ledger = os.path.join(work, 'ledger')  # ONE shared fixture ledger for the whole miniature package

    ea0(C, work)

    # EA-1 + EA-4: the GPU namespace (MINI), one plan
    gpu_res = os.path.join(work, 'ea-gpu', 'res')
    ap = approval(os.path.join(work, 'ea-gpu', 'approval.json'), GPU_ITEMS, 'ea', None, SEARCH + [CONFIRM],
                  {k: LIMITS[k] for k in ('EA-1', 'EA-4')})
    out['runs']['EA-1+EA-4'] = runner('run', gpu_res, ap, ledger)
    out['runs']['EA-1+EA-4 verify'] = runner('verify', gpu_res, ap, ledger)
    C('G6', 'EA-1/EA-4: the GPU-namespace plan completes and its sealed form verifies (final verification from the '
      'journal, ledger and seals)', out['runs']['EA-1+EA-4']['rc'] == 0 and
      out['runs']['EA-1+EA-4 verify']['rc'] == 0, out['runs']['EA-1+EA-4'])

    # EA-2 + EA-4 CPU: the CPU-reference copy
    cpu_res = os.path.join(work, 'ea-cpu', 'res')
    apc = approval(os.path.join(work, 'ea-cpu', 'approval.json'), CPU_ITEMS, 'ea', 'cpuref', SEARCH + [CONFIRM],
                   {k: LIMITS[k] for k in ('EA-2', 'EA-4-cpu')})
    out['runs']['EA-2'] = runner('run', cpu_res, apc, ledger)
    out['runs']['EA-2 verify'] = runner('verify', cpu_res, apc, ledger)
    C('parity', 'EA-2: the CPU-reference plan completes and verifies', out['runs']['EA-2']['rc'] == 0 and
      out['runs']['EA-2 verify']['rc'] == 0, out['runs']['EA-2'])

    # G6: the downstream analysis regenerated from the seals alone, identical for the GPU-namespace and CPU copies
    an = {}
    for name, res_, ap__ in (('gpu', gpu_res, ap), ('cpu', cpu_res, apc)):
        f = os.path.join(work, f'analysis-{name}.json')
        env = {k: v for k, v in os.environ.items() if not k.startswith('MSD1_A05A_')}
        env.update(A05A_TEST_LEDGER=ledger, GPU_POLICY_PURPOSE='parity-test', A05A_NODE=NODE)
        cp = subprocess.run([sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), 'analyze', '--results',
                             res_, '--approval', ap__, '--scope', SCOPE, '--backend', 'ts-fixture', '--out', f],
                            env=env, capture_output=True, text=True, timeout=600)
        an[name] = json.load(open(f)) if cp.returncode == 0 and os.path.exists(f) else {'rc': cp.returncode,
                                                                                         'err': cp.stderr[-400:]}
    an_c = {k: {kk: vv for kk, vv in v.items() if kk != 'selectionSha256'} for k, v in
            (an['cpu'].get('cutoffs') or {}).items()}
    an_g = {k: {kk: vv for kk, vv in v.items() if kk != 'selectionSha256'} for k, v in
            (an['gpu'].get('cutoffs') or {}).items()}
    C('G6', 'G6: the analysis regenerates from the seals alone (both copies) and agrees between them',
      'cutoffs' in an['gpu'] and 'cutoffs' in an['cpu'] and an_c == an_g, an)
    out['analysis'] = an

    acct = {}
    if out['runs']['EA-1+EA-4']['rc'] == 0 and out['runs']['EA-2']['rc'] == 0:
        for j in SEARCH + [CONFIRM]:
            g, c = ns_id(j, 'ea'), ns_id(j, 'ea', 'cpuref')
            rg, rc = result_of(gpu_res, g), result_of(cpu_res, c)
            same = norm(rc, c, g) == rg
            C('parity', f'EA-2 parity recompute: {c} = {g} bit for bit (after the job-id normalization)', same,
              None if same else 'results differ')
            dg, dc = detail_files(gpu_res, g), detail_files(cpu_res, c)
            acct[g] = {'item': GPU_ITEMS[j], 'detail': dg, 'ledger': closes_of(ledger, g),
                       'counters': counters(gpu_res, g, ledger), 'backend': 'gpu'}
            acct[c] = {'item': CPU_ITEMS[j], 'detail': dc, 'ledger': closes_of(ledger, c),
                       'counters': counters(cpu_res, c, ledger), 'backend': 'cpu'}
            kind = 'confirmation' if j == CONFIRM else 'search'
            res_g = acct[g]['ledger'][0]['reserved']['requestedEvaluations']
            res_c = acct[c]['ledger'][0]['reserved']['requestedEvaluations']
            if kind == 'search':
                C('ledger', f'{g}: reserved 445 = 352 + 64 + 29 (MINI), charged submitted + 29', res_g == 445 and
                  dg[0]['submitted'] + 29 == acct[g]['ledger'][0]['charged']['requestedEvaluations'],
                  {'reserved': res_g, 'detail': dg[0]})
                C('ledger', f'{c}: reserved 416 (no gate), 0 GPU-job seconds; charged = submitted', res_c == 416 and
                  acct[c]['ledger'][0]['charged'] == {'requestedEvaluations': dc[0]['submitted'], 'gpuJobSeconds': 0},
                  {'reserved': res_c, 'detail': dc[0]})
            else:
                C('ledger', f'{g}: reserved 273 = 136 + 102 + 6 + 29; charged ≤ 273', res_g == 273 and
                  acct[g]['ledger'][0]['charged']['requestedEvaluations'] <= 273, {'reserved': res_g, 'detail': dg[0]})
                C('ledger', f'{c}: reserved 244 = 136 + 102 + 6 (the 340 of review 2 was 10 × 34 pooled: the full k = 10 '
                  'under MINI)', res_c == 244 and acct[c]['ledger'][0]['charged']['requestedEvaluations'] <= 244,
                  {'reserved': res_c, 'detail': dc[0]})
        sg = os.path.join(gpu_res, 'C19', 'selection.json')
        sc = os.path.join(cpu_res, 'C19', 'selection.json')
        if os.path.exists(sg) and os.path.exists(sc):
            with open(sg) as f:
                selg = json.load(f)
            with open(sc) as f:
                selc = json.load(f)
            selc_n = json.loads(re.sub(r'(a05a-ea-C19-SD05-\d\d-\w+)-cpuref', r'\1',
                                       json.dumps(selc, sort_keys=True)))
            # `inputs` are the sha256 of the result FILES, which name their job (an attempt identity): they differ by
            # construction and are covered by the per-job normalized equality above; everything else must be equal
            same = {k: v for k, v in selc_n.items() if k != 'inputs'} == {k: v for k, v in selg.items() if k != 'inputs'}
            C('parity', 'EA-2: the C19 selection of the CPU copy = the GPU-namespace selection (all but the '
              'job-named input file hashes)', same and sorted(selc_n.get('inputs', {})) == sorted(selg.get('inputs', {})))
    out['accounting'] = acct

    # the ledger never holds an unsettled reservation at the end, and no settlement is duplicated
    res_all, closes_all = R.ledger_view(ledger_entries(ledger))
    C('ledger', 'the shared fixture ledger: every reservation settled exactly once at the end of the GPU/CPU plans',
      all(len(closes_all.get(r, [])) == 1 for r in res_all), {'reservations': len(res_all)})

    # EA-3: the G8 repeat and the G7 faults, each against the independent control (EA-1's unseeded SD05-38)
    ctrl = ns_id(CONTROL, 'ea')
    ctrl_res = result_of(gpu_res, ctrl) if out['runs']['EA-1+EA-4']['rc'] == 0 else None
    ctrl_fresh = [d.get('fresh') for d in detail_files(gpu_res, ctrl)] if ctrl_res else None
    out['ea3'] = {'control': ctrl, 'controlResultSha256': sha_file(os.path.join(job_dir(gpu_res, ctrl), 'result.json'))
                  if ctrl_res else None, 'runs': {}}
    for ns, (title, mode, point) in FAULTS.items():
        res = os.path.join(work, ns, 'res')
        j = ns_id(CONTROL, ns)
        ap3 = approval(os.path.join(work, ns, 'approval.json'), {CONTROL: 'EA-3'}, ns, None, [CONTROL],
                       {'EA-3': 445 if mode is None else 890}, tries=1 if mode is None else 2)
        env = {}
        if mode:
            env['MSD1_A05A_TS_FAULT'] = f'{j}:{mode}@{point}fresh'
        if mode == 'stop':
            env['MT_STOP_FILE'] = os.path.join(work, ns, 'STOP')
        r1 = runner('run', res, ap3, ledger, 1, env)
        rr = {'title': title, 'attempts': [r1], 'marks': fault_marks(res, j)}
        if mode:
            if mode == 'stop' and os.path.exists(env['MT_STOP_FILE']):
                os.remove(env['MT_STOP_FILE'])  # the authorized resume clears the stop request
            r2 = runner('run', res, ap3, ledger, 2, env)
            rr['attempts'].append(r2)
            rr['marks'] = fault_marks(res, j)
        rr['verify'] = runner('verify', res, ap3, ledger)
        rr['ledger'] = closes_of(ledger, j)
        rr['detail'] = detail_files(res, j)
        rr['counters'] = counters(res, j, ledger)
        out['accounting'][j] = {'item': 'EA-3', 'detail': rr['detail'], 'ledger': rr['ledger'],
                                'counters': rr['counters'], 'backend': 'gpu'}
        ok_end = rr['attempts'][-1]['rc'] == 0 and rr['verify']['rc'] == 0
        same = ok_end and ctrl_res is not None and norm(result_of(res, j), j, ctrl) == ctrl_res
        gate = 'G8' if mode is None else 'G7'
        C(gate, f'EA-3 {ns}: {title}: the final result equals the independent control', same, rr['attempts'][-1])
        if mode:
            want_rc = {'stop': R.EXIT['stop'], 'kill': -9, 'lose': R.EXIT['stop']}[mode]
            C('G7', f'EA-3 {ns}: the fault fired at the declared FRESH point and ended the first attempt as designed',
              rr['attempts'][0]['rc'] == want_rc and any(isinstance(v, dict) and v.get('counter') == 'fresh' and
                                                         v.get('at', -1) >= point for v in rr['marks'].values()),
              {'rc': rr['attempts'][0]['rc'], 'marks': rr['marks']})
            if mode == 'lose':
                tgt = [v.get('target') for v in rr['marks'].values() if isinstance(v, dict)]
                C('G7', 'EA-3 ea3l: the killed process was the job\'s OWN server child (its parent was the job)',
                  tgt and tgt[0] and tgt[0]['parent'] not in (None, 1, os.getpid()), tgt)
            outs = [x['outcome'] for x in rr['ledger']]
            C('ledger', f'EA-3 {ns}: two separate reservations, the interrupted one charged its full 445 (conservative), '
              'no double charge, no free retry',
              len(rr['ledger']) == 2 and sorted(o.split(';')[0] for o in outs) == ['complete', 'failed'] and
              [x['charged']['requestedEvaluations'] for x in rr['ledger'] if x['outcome'].startswith('failed')]
              == [445], rr['ledger'])
        else:
            C('ledger', 'EA-3 ea3r: one reservation, settled once', len(rr['ledger']) == 1, rr['ledger'])
        out['ea3']['runs'][ns] = rr
    out['ea3']['controlFreshPerTry'] = ctrl_fresh
    # the EA-3 counter: faults are checked at evaluation-call boundaries, so a point fires at the first boundary at
    # or after it; distinct faults need distinct boundaries (review 2: verify the points are reachable)
    fired = {ns: next((v.get('at') for v in r['marks'].values() if isinstance(v, dict)), None)
             for ns, r in out['ea3']['runs'].items() if ns != 'ea3r'}
    out['ea3']['firedAt'] = fired
    C('G7', 'EA-3: every declared fresh point is reachable within the control\'s fresh evaluations',
      ctrl_fresh is not None and all(p <= ctrl_fresh[0] for p in pts), {'points': pts, 'controlFresh': ctrl_fresh})
    out['ea3']['distinctBoundaries'] = len(set(fired.values())) == len(fired)

    # EA-5: identities and causal access on the fixture CPU reference
    idf = os.path.join(work, 'ea5.json')
    cp = subprocess.run([NODE, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                         os.path.join(REPO, 'src', 'multi-security-d1-pool-a05a', 'eaIdentities.ts'), '--gpu-results',
                         gpu_res, '--out', idf], env=dict(os.environ, GPU_POLICY_PURPOSE='parity-test'),
                        capture_output=True, text=True, timeout=1200)
    ea5 = None
    if cp.returncode == 0 and os.path.exists(idf):
        with open(idf) as f:
            ea5 = json.load(f)
        for r in ea5['checks']:
            C(r['gate'], 'EA-5 ' + r['check'], r['ok'], r.get('detail'))
    else:
        C('G2', 'EA-5 identities ran', False, cp.stderr[-1500:])
    out['ea5'] = ea5

    res_all, closes_all = R.ledger_view(ledger_entries(ledger))
    C('ledger', 'the whole package: every reservation settled exactly once (no duplicate settlement, nothing outstanding)',
      all(len(closes_all.get(r, [])) == 1 for r in res_all), {'reservations': len(res_all)})
    tot = {}
    for jid, x in out['accounting'].items():
        t = tot.setdefault(f'{x["item"]}|{x["backend"]}', {})
        for f, v in x['counters'].items():
            t[f] = t.get(f, 0) + v
    out['totals'] = tot
    out['checks'] = C.rows
    out['summary'] = {'checks': len(C.rows), 'pass': sum(r['ok'] for r in C.rows),
                      'fail': sum(not r['ok'] for r in C.rows),
                      'byGate': {g: [sum(1 for r in C.rows if r['gate'] == g and r['ok']),
                                     sum(1 for r in C.rows if r['gate'] == g)]
                                 for g in sorted({r['gate'] for r in C.rows})}}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w') as f:
        json.dump(out, f, indent=1, sort_keys=True)
        f.write('\n')
    print(json.dumps(out['summary']))
    for r in C.rows:
        if not r['ok']:
            print('FAIL', r['gate'], r['check'], json.dumps(r['detail'])[:400])
    return 0 if out['summary']['fail'] == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
