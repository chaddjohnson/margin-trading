#!/usr/bin/env python3
"""MSD1-A05A review-2 regressions (brief 2026-12-20 §2: "Freeze failing assertions and positive controls before each
corresponding repair. Run old and new, keeping raw outcomes, versions, adapters and test amendments. Add production-path
fixture regressions where the probes isolated components. No relaxed checks.")

Every scenario states ONE assertion about the tree under test (a checkout or an extracted snapshot whose root holds
tools/, src/ and research/). `kind` says what the evidence is:
  control      a positive control: must hold on the old and on the new tree
  component    a component-level assertion (one module with synthetic inputs)
  integrated   the production control flow (runner_v2 → main.ts on the fixture evaluator, or main.ts alone)
  static       a source-level property (used only where no behaviour can be observed offline)
A FAIL on the old tree is the defect demonstrated; the repair must turn it into PASS without changing the assertion.
Version-specific call conventions live ONLY in the adapter functions (`_runner`, `_ts`); each later change to an adapter
is a recorded test amendment (engineering2/regressions/AMENDMENTS.md).

No market data, no GPU, no real ledger: synthetic and fixture backends, disposable approvals and DirectLedger roots in
temporary directories (TMPDIR; keep it on a disk with ≥ 120 GiB free: the E3 guard's storage reserve applies to it).

  python3 -I -B review2_regressions.py --tree ROOT --label old|new --out FILE.json [--only S01,S02]
"""
import argparse
import contextlib
import copy
import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
from types import SimpleNamespace

sys.dont_write_bytecode = True
SCHEMA = 'msd1-a05a-review2-regressions/1'
NODE = os.environ.get('A05A_NODE') or shutil.which('node') or 'node'
NODE_FLAGS = [NODE, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']
GiB = 2 ** 30
SCEN = []


def scenario(sid, kind, title):
    def deco(f):
        SCEN.append({'id': sid, 'kind': kind, 'title': title, 'fn': f})
        return f
    return deco


# ------------------------------------------------------------------------------------------------------- adapters

class Tree:
    def __init__(self, root):
        self.root = os.path.abspath(root)
        self.a05a = os.path.join(self.root, 'tools', 'multi-security-d1-pool', 'a05a')
        self.src = os.path.join(self.root, 'src', 'multi-security-d1-pool-a05a')
        self._mods = {}

    def mod(self, name, sub=''):
        key = (name, sub)
        if key not in self._mods:
            d = os.path.join(self.a05a, sub) if sub else self.a05a
            if d not in sys.path:
                sys.path.insert(0, d)
            spec = importlib.util.spec_from_file_location(f'r2_{name}_{abs(hash(self.root))}', os.path.join(d, name + '.py'))
            m = importlib.util.module_from_spec(spec)
            sys.modules[spec.name] = m
            spec.loader.exec_module(m)
            self._mods[key] = m
        return self._mods[key]

    @property
    def R(self):
        return self.mod('runner_v2')

    def node(self, code, *args, env=None, timeout=600):
        """Run an ES module snippet with the tree root as argv[2] (its imports resolve inside the tree)."""
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as td:
            f = os.path.join(td, 'probe.mjs')
            with open(f, 'w') as fh:
                fh.write(code)
            cp = subprocess.run(NODE_FLAGS + [f, self.root] + [str(a) for a in args], capture_output=True, text=True,
                                cwd=self.root, env=dict(os.environ, **(env or {})), timeout=timeout)
            return cp


def _approval(T, td, scope, limits=None, **kw):
    R = T.R
    plan = R.plan_of(R.MATRIX_FILE, scope)
    lim = limits or {'requestedEvaluations': 10_000_000, 'gpuJobSeconds': 1_000_000}
    d = {'schema': R.APPROVAL_SCHEMA, 'fixture': True, 'limits': lim,
         'perJobGpuSeconds': {'search': 120, 'confirmation': 60}, 'scope': plan['scope'],
         'matrixSha256': plan['matrixSha256']}
    d.update(kw)
    p = os.path.join(td, 'approval.json')
    with open(p, 'w') as f:
        json.dump(d, f)
    return p, plan


POST = r'''
import json, subprocess, sys
mode, out, usage = sys.argv[1:4]
cmd = sys.argv[sys.argv.index('--') + 1:]
rc = subprocess.run(cmd).returncode
if rc == 0:
    if mode == 'wrong-job':
        r = json.load(open(out)); r['job'] = 'unrelated'; r['kind'] = 'wrong'; json.dump(r, open(out, 'w'))
    elif mode == 'zero':
        json.dump({'requestedEvaluations': 0, 'gpuJobSeconds': 0}, open(usage, 'w'))
    elif mode == 'overrun':
        u = json.load(open(usage)); u['gpuJobSeconds'] = 121; json.dump(u, open(usage, 'w'))
    elif mode == 'zero-books':
        r = json.load(open(out))
        for e in (r.get('evidence') or {}).values():
            e['books'] = 0; e['fundedBooks'] = 0
        json.dump(r, open(out, 'w'))
sys.exit(rc)
'''


def _runner(T, td, scope, backend='synthetic', post=None, post_job=None, limits=None, inject=None, attempts=1,
            sleep_child=None, env=None, **approval_kw):
    """Run runner_v2 in-process on a disposable root and DirectLedger. post: a wrapper that rewrites the FIRST matching
    child's result/usage after it exits (between the child and the runner's validation). Returns a summary."""
    R = T.R
    led = os.path.join(td, 'ledger')
    ap, plan = _approval(T, td, scope, limits, **approval_kw)
    postf = os.path.join(td, 'post.py')
    with open(postf, 'w') as f:
        f.write(POST)
    fired = [False]
    real_cmd = R.backend_command

    def cmd(backend_, spec, out, usage_f, mode):
        c = real_cmd(backend_, spec, out, usage_f, mode)
        job = json.load(open(spec))['job']['job']
        if sleep_child is not None:
            return [sys.executable, '-c', f'import time; time.sleep({sleep_child})']
        if post and not fired[0] and (post_job is None or job == post_job):
            fired[0] = True
            return [sys.executable, '-I', '-B', postf, post, out, usage_f, '--'] + c
        return c
    rcs = []
    envs = {'A05A_TEST_LEDGER': led, 'GPU_POLICY_PURPOSE': 'parity-test', 'MSD1_A05A_FIXTURE_SCHEDULE': 'mini'}
    envs.update(env or {})
    old_env = {k: os.environ.get(k) for k in list(envs) + ['MT_ATTEMPT']}
    try:
        os.environ.update(envs)
        R.backend_command = cmd
        for att in range(1, attempts + 1):
            os.environ['MT_ATTEMPT'] = str(att)
            a = SimpleNamespace(results=os.path.join(td, 'res'), scope=scope, approval=ap, backend=backend, matrix=None,
                                inject=(inject or {}).get(att, []))
            t0 = time.monotonic()
            with contextlib.redirect_stderr(io.StringIO()) as er, contextlib.redirect_stdout(io.StringIO()):
                try:
                    rc = R.run(a)
                except R.Refusal as x:
                    rc = x.code
            rcs.append({'rc': rc, 'wall': round(time.monotonic() - t0, 2), 'log': er.getvalue()[-1500:]})
        rec = R.Records(os.path.join(td, 'res'))
        entries = rec.journal.read()
        view = R.DirectLedger(led).entries()
        with open(ap) as f:
            apj = json.load(f)
        fin = R.verify_all(rec, plan, entries, view, 'final', None, apj)
    finally:
        R.backend_command = real_cmd
        for k, v in old_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
    closes = [e for e in view if e.get('kind') in ('settle', 'reconcile')]
    total = {u: sum((c.get('charged') or {}).get(u, 0) or 0 for c in closes) for u in R.UNITS}
    succ = [c for c in closes if R.parse_success(c.get('outcome'))]
    return {'rcs': rcs, 'final': fin, 'closes': closes, 'total': total, 'success': succ, 'entries': entries,
            'results': os.path.join(td, 'res'), 'plan': plan, 'approval': apj, 'ledger': view}


def _tmp():
    return tempfile.TemporaryDirectory(prefix='r2-', dir=os.environ.get('TMPDIR'))


def _ok(cond, **obs):
    return bool(cond), obs


# ---------------------------------------------------------------------------------------------- runner / accounting

@scenario('S01', 'control', 'a clean synthetic C19:SD05-01 run completes and passes final verification')
def s01(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01')
    return _ok(r['rcs'][0]['rc'] == 0 and r['final'] == [], rc=r['rcs'][0]['rc'], final=r['final'][:3])


@scenario('S02', 'integrated', 'a result naming another job is rejected before any successful settlement')
def s02(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01', post='wrong-job')
    bad = [c for c in r['success'] if c['job'].startswith('a05a-C19-SD05-01-seeded')]
    return _ok(r['rcs'][0]['rc'] != 0 and not bad, rc=r['rcs'][0]['rc'], successfulSettlementsOfTheJob=len(bad),
               final=r['final'][:2])


@scenario('S03', 'integrated', 'an impossible zero usage (0 requested, 0 GPU-job s) is rejected, never settled as success')
def s03(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01', post='zero')
    zero = [c for c in r['success'] if (c.get('charged') or {}).get('requestedEvaluations') == 0]
    return _ok(r['rcs'][0]['rc'] != 0 and not zero, rc=r['rcs'][0]['rc'], zeroSuccesses=len(zero))


@scenario('S04', 'integrated', 'a valid 121 s report against a 120 s per-job limit is charged 121, recorded as an '
                               'incident, and the run stops')
def s04(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01', post='overrun')
        inc = []
        p = os.path.join(r['results'], 'incidents.jsonl')
        if os.path.exists(p):
            inc = [json.loads(x) for x in open(p).read().splitlines() if x.strip()]
        inc += [e for e in r['entries'] if e.get('kind') == 'incident']
    first = r['closes'][0] if r['closes'] else {}
    charged = (first.get('charged') or {}).get('gpuJobSeconds')
    return _ok(r['rcs'][0]['rc'] != 0 and charged == 121 and any('121' in json.dumps(i) for i in inc),
               rc=r['rcs'][0]['rc'], chargedGpuJobSeconds=charged, incidents=len(inc))


@scenario('S05', 'integrated', 'an explicit second invocation after a failed try never charges past the approval '
                               '(cumulative, across invocations, under a looser outer ledger)')
def s05(T):
    with _tmp() as td:
        R = T.R
        plan = R.plan_of(R.MATRIX_FILE, 'C19:SD05-01')
        lim = {'requestedEvaluations': sum(j['plannedBound'] for j in plan['jobs']) + R.SUPPLEMENT_BOUND,
               'gpuJobSeconds': 420}
        r = _runner(T, td, 'C19:SD05-01', limits=lim, attempts=2,
                    inject={1: ['1:a05a-C19-SD05-01-seeded:missing-usage']})
    return _ok(r['total']['requestedEvaluations'] <= lim['requestedEvaluations'],
               charged=r['total'], approval=lim, rcs=[x['rc'] for x in r['rcs']], final=r['final'][:2])


@scenario('S06', 'integrated', 'missing usage is charged conservatively (at least the reservation) and the uncertainty '
                               'stays visible in the ledger outcome')
def s06(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01', inject={1: ['1:a05a-C19-SD05-01-seeded:missing-usage']})
    c = r['closes'][0] if r['closes'] else {}
    res = next((e for e in r['ledger'] if e.get('kind') == 'reserve' and e.get('id') == c.get('id')), {})
    full = all((c.get('charged') or {}).get(u, -1) >= (res.get('amounts') or {}).get(u, 10 ** 12) for u in T.R.UNITS)
    vis = any(w in str(c.get('outcome')) for w in ('uncertain', 'ambiguous'))
    return _ok(full and vis, outcome=c.get('outcome'), charged=c.get('charged'), reserved=res.get('amounts'))


@scenario('S07', 'integrated', 'a child running past its per-job limit is stopped by a live deadline (no unbounded wait)')
def s07(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01', sleep_child=40, perJobGpuSeconds={'search': 3, 'confirmation': 3})
    wall = r['rcs'][0]['wall']
    return _ok(wall < 25 and r['rcs'][0]['rc'] != 0, wall=wall, rc=r['rcs'][0]['rc'],
               charged=[c.get('charged') for c in r['closes']][:1])


@scenario('S08', 'integrated', 'a confirmation result whose evidence has 0 books (planned size 1) is blocked before '
                               'success')
def s08(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01', post='zero-books', post_job='a05a-C19-SD05-01-confirm')
    bad = [c for c in r['success'] if c['job'].startswith('a05a-C19-SD05-01-confirm')]
    return _ok(r['rcs'][0]['rc'] != 0 and not bad, rc=r['rcs'][0]['rc'], confirmSuccesses=len(bad))


@scenario('S09', 'control', 'two successful settlements of one job are reported by verification (orphan success)')
def s09(T):
    with _tmp() as td:
        r = _runner(T, td, 'C19:SD05-01')
        R = T.R
        b = R.DirectLedger(os.path.join(td, 'ledger'))
        c = r['success'][0]
        rid = b.reserve(c['job'].replace('-t1', '-t9'), {'requestedEvaluations': 1, 'gpuJobSeconds': 1})
        b.settle(rid, c['outcome'], {'requestedEvaluations': 1, 'gpuJobSeconds': 1})
        rec = R.Records(r['results'])
        P = R.verify_all(rec, r['plan'], rec.journal.read(), b.entries(), 'final', None, r['approval'])
    return _ok(any('orphan' in p for p in P), problems=P[:3])


# ------------------------------------------------------------------------------------------------------- matrix

def _mutated(T, fault):
    R = T.R
    with open(R.MATRIX_FILE) as f:
        x = json.load(f)
    if fault == 'missing pins':
        del x['search'][0]['doorPins']
    elif fault == 'changed door hash':
        x['search'][0]['doorPins']['DE']['sha256'] = '0' * 64
    elif fault in ('zero forward charge', 'empty causal charge'):
        j = next(z for z in x['confirmation'] if z['cutoff'] == 'C21')
        j['requested']['previousFoldNextSliceNbhd' if fault == 'zero forward charge' else 'concentrationReruns'] = 0
        j['plannedBound'] = sum(j['requested'].values())
    elif fault == 'duplicate membership':
        for j in x['search'] + x['confirmation']:
            if j['composition'] == 'SD05-02':
                j['books'] = ['DE']
                j['size'] = 1
    return x


for _i, _fault in enumerate(('missing pins', 'changed door hash', 'zero forward charge', 'empty causal charge',
                             'duplicate membership')):
    def _mk(fault):
        def f(T):
            P = T.R.validate_matrix(_mutated(T, fault))
            return _ok(len(P) > 0, problems=P[:2])
        return f
    scenario(f'S{10 + _i:02d}', 'component', f'the job-matrix validator rejects: {_fault}')(_mk(_fault))


@scenario('S15', 'control', 'the frozen job matrix validates (720 search + 240 confirmation)')
def s15(T):
    R = T.R
    with open(R.MATRIX_FILE) as f:
        P = R.validate_matrix(json.load(f))
    return _ok(P == [], problems=P[:2])


# ------------------------------------------------------------------------------------------------- qualification

GOOD = {'centre': {'net': 5, 'markedDd': 1, 'principalLoss': 1, 'bankedDd': 1},
        'confirm': {'p90MarkedDd': 1, 'p90PrincipalLoss': 1, 'p90BankedDd': 1, 'p10Net': 1},
        'stress10': {'net': 1, 'pass': True}, 'fundedBooks': 2, 'books': 2, 'detailIdentity': True}


def _qual_py(T, ev):
    S = T.mod('selection')
    try:
        v = S.qualify({}, ev)
        return 'qualified' if v['qualified'] else 'not-qualified'
    except Exception as e:  # a blocking identity failure is an exception, not a verdict
        return f'blocked: {type(e).__name__}'


@scenario('S16', 'component', 'selection.py: evidence without detailIdentity never qualifies')
def s16(T):
    ev = {k: v for k, v in GOOD.items() if k != 'detailIdentity'}
    o = _qual_py(T, ev)
    return _ok(o != 'qualified', outcome=o)


@scenario('S17', 'component', 'selection.py: 0 funded of 0 books never qualifies')
def s17(T):
    o = _qual_py(T, dict(GOOD, fundedBooks=0, books=0))
    return _ok(o != 'qualified', outcome=o)


@scenario('S18', 'control', 'selection.py: complete good evidence qualifies; 1 of 2 funded is Q6 attrition')
def s18(T):
    S = T.mod('selection')
    a = S.qualify({}, GOOD)['qualified']
    b = S.qualify({}, dict(GOOD, fundedBooks=1))
    return _ok(a and b['failed'] == ['Q6'], good=a, attrition=b['failed'])


@scenario('S19', 'component', 'select.ts: 0 funded of 0 books never qualifies')
def s19(T):
    cp = T.node("""
import path from 'node:path'; import {pathToFileURL} from 'node:url';
const m = await import(pathToFileURL(path.join(process.argv[2], 'src/multi-security-d1-pool-a05a/select.ts')));
const e = {centre:{net:5,markedDd:1,principalLoss:1,bankedDd:1},confirm:{p90MarkedDd:1,p90PrincipalLoss:1,p90BankedDd:1,p10Net:1},
  stress10:{net:1,pass:true},fundedBooks:0,books:0,detailIdentity:true};
let o; try { o = m.qualify(e).qualified ? 'qualified' : 'not-qualified' } catch (x) { o = 'blocked: ' + x.name }
console.log(JSON.stringify({o}));""")
    o = json.loads(cp.stdout.strip().splitlines()[-1])['o'] if cp.returncode == 0 else f'error {cp.stderr[-300:]}'
    return _ok(o != 'qualified' and not o.startswith('error'), outcome=o)


# --------------------------------------------------------------------------------------------- EA / MINI scheduling

EA_JOBS = ['a05a-ea-C19-SD05-38-seeded', 'a05a-ea-C19-SD05-38-unseeded', 'a05a-ea-C19-SD05-38-plain',
           'a05a-ea-C19-SD05-01-unseeded']


@scenario('S20', 'component', 'the EA-1 job names are valid runner labels')
def s20(T):
    return _ok(all(T.R.LABEL_RE.fullmatch(j + '-a1-t1') for j in EA_JOBS),
               matches=[bool(T.R.LABEL_RE.fullmatch(j + '-a1-t1')) for j in EA_JOBS])


@scenario('S21', 'component', 'a MINI plan never expands to full jobs: C19:SD05-38 under schedule mini reserves ≤ 445 per '
                              'search and ≤ 273 per confirmation')
def s21(T):
    R = T.R
    try:
        plan = R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', schedule='mini')
    except TypeError as e:
        return _ok(False, error=f'TypeError: {e}')
    ap = {'perJobGpuSeconds': {'search': 120, 'confirmation': 120}, 'supplement': True, 'schedule': 'mini'}
    bounds = {j['job']: R.reservation_of(j, ap)['requestedEvaluations'] for j in plan['jobs']}
    return _ok(len(plan['jobs']) == 4 and all(v <= (273 if k.endswith('confirm') else 445) for k, v in bounds.items()),
               bounds=bounds)


_TSF = {}


def _ts_fixture_run(T, scope):
    """One cached ts-fixture runner run per tree and scope (MINI fixture schedule; DirectLedger; disposable)."""
    key = (T.root, scope)
    if key not in _TSF:
        td = tempfile.mkdtemp(prefix='r2-tsf-', dir=os.environ.get('TMPDIR'))
        _TSF[key] = (td, _runner(T, td, scope, backend='ts-fixture'))
    return _TSF[key]


@scenario('S22', 'integrated', 'the MINI fixture confirmation of SD05-38 C19 confirms ≤ 4 pooled centres and requests ≤ '
                               '244 non-gate items')
def s22(T):
    td, r = _ts_fixture_run(T, 'C19:SD05-38')
    if r['rcs'][0]['rc'] != 0:
        return _ok(False, rc=r['rcs'][0]['rc'], log=r['rcs'][0]['log'][-400:])
    j = os.path.join(r['results'], 'C19', 'jobs', 'a05a-C19-SD05-38-confirm', 'result.json')
    res = json.load(open(j))
    c = res.get('confirmation') or {}
    nongate = sum(v for k, v in (c.get('requested') or {}).items())
    return _ok(len(c.get('pooled') or []) <= 4 and nongate <= 244, pooled=len(c.get('pooled') or []),
               nonGateRequested=nongate, byStep=c.get('requested'))


@scenario('S23', 'integrated', 'every settled MINI fixture job charges its submitted items plus the 29 gate checks')
def s23(T):
    td, r = _ts_fixture_run(T, 'C19:SD05-38')
    if r['rcs'][0]['rc'] != 0:
        return _ok(False, rc=r['rcs'][0]['rc'])
    out = {}
    for j in r['plan']['jobs']:
        d = os.path.join(r['results'], j['cutoff'], 'jobs', j['job'])
        res = json.load(open(os.path.join(d, 'result.json')))
        comp = json.load(open(os.path.join(d, 'complete.json')))
        rq = res.get('requested') if j['kind'] == 'search' else (res.get('confirmation') or {}).get('requested')
        sub = rq if isinstance(rq, int) else (sum(rq.values()) if isinstance(rq, dict) else None)
        out[j['job']] = {'submitted': sub, 'charged': comp['usage']['requestedEvaluations']}
    return _ok(all(isinstance(v['submitted'], int) and v['charged'] == v['submitted'] + 29 for v in out.values()),
               jobs=out)


# ---------------------------------------------------------------------------------------- confirmation resume

def _main_job(T, spec, state_root, fault=None, extra_env=None):
    """main.ts job (fixture) on a copy of a runner try spec, in its own job directory; returns (rc, result bytes)."""
    jd = os.path.join(state_root, 'job')
    td_ = os.path.join(jd, 'try-01-a1')
    os.makedirs(td_, exist_ok=True)
    sp = os.path.join(td_, 'job.json')
    shutil.copyfile(spec, sp)
    out, us = os.path.join(td_, 'result.json'), os.path.join(td_, 'usage.json')
    env = dict(os.environ, GPU_POLICY_PURPOSE='parity-test', MSD1_A05A_FIXTURE_SCHEDULE='mini', **(extra_env or {}))
    env.pop('MSD1_A05A_TS_FAULT', None)
    if fault:
        env['MSD1_A05A_TS_FAULT'] = fault
    cp = subprocess.run(NODE_FLAGS + [os.path.join(T.src, 'main.ts'), 'job', '--backend', 'fixture', '--spec', sp,
                                      '--out', out, '--usage', us], capture_output=True, text=True, cwd=T.root,
                        env=env, timeout=900)
    return cp.returncode, (open(out, 'rb').read() if os.path.exists(out) else None), cp.stderr[-600:]


def _resume_case(T, scope, job, step_tag):
    td, r = _ts_fixture_run(T, scope)
    if r['rcs'][0]['rc'] != 0:
        return _ok(False, rc=r['rcs'][0]['rc'], log=r['rcs'][0]['log'][-300:])
    cut = job.split('-')[1]
    jd = os.path.join(r['results'], cut, 'jobs', job)
    spec = os.path.join(jd, 'try-01-a1', 'job.json')
    res = json.load(open(os.path.join(jd, 'result.json')))
    by = (res.get('confirmation') or {}).get('requested') or {}
    order = ['pooled', 'supplementary', 'slices', 'nbhd', 'causal-detail', 'causal']
    # the cumulative submitted count just after the step's call (fault fires after the call, before journaling)
    n, at = 0, None
    for k in order:
        n += by.get(k, 0)
        if k == step_tag:
            at = n
    if at is None or by.get(step_tag, 0) == 0:
        return _ok(False, why=f'step {step_tag} has no submitted items in the control', byStep=by)
    with tempfile.TemporaryDirectory(prefix='r2-res-', dir=os.environ.get('TMPDIR')) as w:
        rc0, ctl, e0 = _main_job(T, spec, os.path.join(w, 'control'))
        rc1, _, e1 = _main_job(T, spec, os.path.join(w, 'faulted'), fault=f'{job}:kill@{at}')
        rc2, rsm, e2 = _main_job(T, spec, os.path.join(w, 'faulted'))
    return _ok(rc0 == 0 and rc1 != 0 and rc2 == 0 and ctl == rsm and ctl is not None, rcs=[rc0, rc1, rc2],
               identical=ctl == rsm, killedAt=at, step=step_tag,
               control=(json.loads(ctl).get('confirmation') or {}).get('requested') if ctl else None,
               resumed=(json.loads(rsm).get('confirmation') or {}).get('requested') if rsm else None)


@scenario('S24', 'integrated', 'a confirmation killed after its causal call resumes to the identical result (counters '
                               'included; SD05-01 C19)')
def s24(T):
    return _resume_case(T, 'C19:SD05-01', 'a05a-C19-SD05-01-confirm', 'causal')


@scenario('S25', 'integrated', 'a C21 confirmation killed after its next-slice neighbourhood call resumes to the identical '
                               'result (previous-fold sequence, second call; SD05-01 C21)')
def s25(T):
    return _resume_case(T, 'C19:SD05-01;C21:SD05-01', 'a05a-C21-SD05-01-confirm', 'nbhd')


@scenario('S41', 'control', 'a C21 confirmation killed after its forward-slice rows call resumes to the identical result '
                               '(previous-fold sequence, first call; SD05-01 C21)')
def s41(T):
    return _resume_case(T, 'C19:SD05-01;C21:SD05-01', 'a05a-C21-SD05-01-confirm', 'slices')


@scenario('S42', 'integrated', 'a multi-book C21 confirmation killed after its causal call (the second causal call of the '
                               'old flow) resumes to the identical result (SD05-23 C21; amendment T1: SD05-12 C21 has no '
                               'causal call once MINI confirms 4 pooled centres)')
def s42(T):
    return _resume_case(T, 'C19:SD05-23;C21:SD05-23', 'a05a-C21-SD05-23-confirm', 'causal')


@scenario('S43', 'control', 'a confirmation killed after its pooled centres resumes to the identical result (SD05-01 C19)')
def s43(T):
    return _resume_case(T, 'C19:SD05-01', 'a05a-C19-SD05-01-confirm', 'pooled')


@scenario('S26', 'static', 'the official job identity (openJob) does not contain the changing attempt label')
def s26(T):
    src = open(os.path.join(T.src, 'main.ts')).read()
    return _ok('identity: { label: spec.label' not in src, found='identity: { label: spec.label' in src)


# ---------------------------------------------------------------------------------------------------- host guard

GUARD = r"""
import fs from 'node:fs'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
const root = process.argv[2], mode = process.argv[3], tmp = process.argv[4];
const g = await import(pathToFileURL(path.join(root, 'src/multi-security-d1-pool-a05a/guard.ts')));
const T = g.loadThresholds(path.join(root, 'research/multi-security-d1-pool/assignment05a/preparation/host/THRESHOLDS-v2.json'));
const GiB = 2 ** 30;
const proc = path.join(tmp, 'proc'), parent = path.join(tmp, 'cg', 'msd1.slice'), child = path.join(parent, 'mtcx-job.service');
fs.mkdirSync(path.join(proc, 'pressure'), {recursive: true}); fs.mkdirSync(child, {recursive: true});
fs.writeFileSync(path.join(proc, 'meminfo'), `MemTotal: ${64*1024*1024} kB\nMemAvailable: ${40*1024*1024} kB\n`);
fs.writeFileSync(path.join(proc, 'vmstat'), 'pswpin 0\npswpout 0\n');
fs.writeFileSync(path.join(proc, 'pressure', 'memory'), 'some avg10=0.00 avg60=0.00 avg300=0.00 total=0\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n');
for (const d of [parent, child]) {
  fs.writeFileSync(path.join(d, 'memory.current'), String(29 * GiB)); fs.writeFileSync(path.join(d, 'memory.peak'), String(30 * GiB));
  fs.writeFileSync(path.join(d, 'memory.events'), 'low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\n');
  fs.writeFileSync(path.join(d, 'memory.max'), 'max'); fs.writeFileSync(path.join(d, 'memory.swap.current'), '0');
}
fs.writeFileSync(path.join(parent, 'memory.high'), String(32 * GiB));
if (mode === 'child-explicit') fs.writeFileSync(path.join(child, 'memory.high'), String(32 * GiB));
if (mode === 'child-max') fs.writeFileSync(path.join(child, 'memory.high'), 'max');
// mode child-missing: no memory.high file in the child
const tel = new g.LinuxTelemetry({proc, cgroupDir: child, disks: [tmp]});
const fakeDisk = {read: (q) => { const s = tel.read(q); s.disks = [{path: tmp, freeBytes: 400 * GiB}]; return s; }};
const guard = new g.JobGuard(T, fakeDisk, {sliceExpected: true, gpuStage: false, declaredVramPeakMiB: 0});
const v = guard.check({where: 'batch', items: 10, evalsDone: 0, remainingWriteBytes: 1000, checkpointMs: 1, stopRequest: null, interference: null});
console.log(JSON.stringify({action: v.action, cause: v.cause}));
"""


def _guard(T, mode):
    with _tmp() as td:
        cp = T.node(GUARD, mode, td)
    if cp.returncode != 0:
        return {'error': cp.stderr[-400:]}
    return json.loads(cp.stdout.strip().splitlines()[-1])


@scenario('S27', 'control', 'guard: 29 GiB under an explicit child MemoryHigh of 32 GiB holds')
def s27(T):
    v = _guard(T, 'child-explicit')
    return _ok(v.get('action') in ('hold', 'critical'), verdict=v)


@scenario('S28', 'component', 'guard: a child memory.high of "max" inherits the parent slice\'s 32 GiB (29 GiB holds), '
                              'never the 44 GiB planning value')
def s28(T):
    v = _guard(T, 'child-max')
    return _ok(v.get('action') in ('hold', 'critical'), verdict=v)


@scenario('S29', 'component', 'guard: a MISSING child memory.high file is lost telemetry (critical), never a silent 44 GiB')
def s29(T):
    v = _guard(T, 'child-missing')
    return _ok(v.get('action') == 'critical', verdict=v)


@scenario('S30', 'integrated', 'main.ts: a critical host reading at admission stops the job before any evaluator cache, '
                               'door log or result is created')
def s30(T):
    td, r = _ts_fixture_run(T, 'C19:SD05-38')
    if r['rcs'][0]['rc'] != 0:
        return _ok(False, rc=r['rcs'][0]['rc'])
    spec = os.path.join(r['results'], 'C19', 'jobs', 'a05a-C19-SD05-38-unseeded', 'try-01-a1', 'job.json')
    with tempfile.TemporaryDirectory(prefix='r2-adm-', dir=os.environ.get('TMPDIR')) as w:
        proc = os.path.join(w, 'proc')
        os.makedirs(os.path.join(proc, 'pressure'))
        open(os.path.join(proc, 'meminfo'), 'w').write('MemAvailable: 1024 kB\n')
        open(os.path.join(proc, 'vmstat'), 'w').write('pswpin 0\npswpout 0\n')
        open(os.path.join(proc, 'pressure', 'memory'), 'w').write('some avg10=0.00 avg60=0 avg300=0 total=0\n')
        rc, out, err = _main_job(T, spec, w, extra_env={'MSD1_A05A_GUARD_PROC': proc})
        state = os.path.join(w, 'job', 'state')
        made = sorted(os.listdir(state)) if os.path.isdir(state) else []
    side = [x for x in made if x in ('cache', 'doors.jsonl', 'state.json', 'points.jsonl', 'official')]
    return _ok(rc in (75, 76, 77) and not side and out is None, rc=rc, stateEntries=made)


# ------------------------------------------------------------------------------------------------------ measure B

MB = r"""
import path from 'node:path'; import {pathToFileURL} from 'node:url';
const m = await import(pathToFileURL(path.join(process.argv[2], 'src/multi-security-d1-pool-a05a/measureB.ts')));
const s = (kind, t, liq) => ({boundary: {kind, t}, path: [{t: t + 1, r: 0, liq}], end: {t: t + 2, r: 0, liq: 0}});
const out = {};
for (const [k, sl] of [['decreasing', [s('start', 100, 0), s('carry', 10, 0)]], ['missingLiq', [s('start', 0, undefined)]]]) {
  try { out[k] = 'accepted ' + m.composeB(sl).value() } catch (e) { out[k] = 'rejected' }
}
out.half = m.rd(1.005); out.half2 = m.rd(2.675); out.neg = m.rd(-1.005);
console.log(JSON.stringify(out));
"""


def _mb(T):
    cp = T.node(MB)
    return json.loads(cp.stdout.strip().splitlines()[-1]) if cp.returncode == 0 else {'error': cp.stderr[-300:]}


@scenario('S31', 'component', 'measureB.ts rejects decreasing timestamps across slices')
def s31(T):
    o = _mb(T)
    return _ok(o.get('decreasing') == 'rejected', out=o)


@scenario('S32', 'component', 'measureB.ts rejects a missing liquidation value')
def s32(T):
    o = _mb(T)
    return _ok(o.get('missingLiq') == 'rejected', out=o)


@scenario('S33', 'component', 'measureB.ts rounds exact cent ties half-up: rd(1.005) = 1.01, rd(2.675) = 2.68')
def s33(T):
    o = _mb(T)
    return _ok(o.get('half') == 1.01 and o.get('half2') == 2.68, out=o)


@scenario('S34', 'component', 'measure_b.py rounds exact cent ties half-up and rejects missing liquidation values and '
                              'decreasing cross-slice times')
def s34(T):
    M = T.mod('measure_b')
    half = M.rd(1.005)
    res = {}
    for k, sl in (('missingLiq', [{'boundary': {'kind': 'start', 't': 0}, 'path': [{'t': 1, 'r': 0}],
                                   'end': {'t': 2, 'r': 0, 'liq': 0}}]),
                  ('decreasing', [{'boundary': {'kind': 'start', 't': 100}, 'path': [], 'end': {'t': 101, 'r': 0, 'liq': 0}},
                                  {'boundary': {'kind': 'carry', 't': 10}, 'path': [], 'end': {'t': 11, 'r': 0, 'liq': 0}}])):
        try:
            res[k] = f'accepted {M.compose(sl).value()}'
        except Exception as e:
            res[k] = f'rejected ({type(e).__name__})'
    return _ok(half == 1.01 and all(v.startswith('rejected') for v in res.values()), half=half, **res)


@scenario('S35', 'control', 'measure B: the +80/+60/+100 split example composes to the single-ledger value')
def s35(T):
    M = T.mod('measure_b')
    q = M.regression_q00()
    return _ok(q['split'] == q['unsplit'] == 0, values=q)


# -------------------------------------------------------------------------------------------- watchdog F1 onset

F1 = r"""
import json, os, sys, time, unittest
root = sys.argv[1]
sys.path.insert(0, os.path.join(root, 'tools/campaign/tests')); sys.path.insert(0, os.path.join(root, 'tools/campaign'))
import test_sd05_f1f3 as M
out = {}
class P(M.F1SupervisionLossTests):
    def test(self):
        for frac in (0.5, 0.1239996, 0.0009996):
            st, sup, fs, unit, w = self.failing_campaign()
            states = self.run13(st, fs, float(int(M.time.time())) + frac)
            out[str(frac)] = next((i for i, x in enumerate(states) if x == 'unresolved'), None)
unittest.TextTestRunner(verbosity=0, stream=open(os.devnull, 'w')).run(unittest.TestSuite([P('test')]))
print(json.dumps(out))
"""


def _f1(T):
    with _tmp() as td:
        f = os.path.join(td, 'f1.py')
        open(f, 'w').write(F1)
        cp = subprocess.run([sys.executable, '-I', '-B', f, T.root], capture_output=True, text=True, timeout=600)
    return json.loads(cp.stdout.strip().splitlines()[-1]) if cp.returncode == 0 and cp.stdout.strip() else \
        {'error': cp.stderr[-300:]}


@scenario('S36', 'component', 'watchdog F1: an onset whose sub-microsecond part rounds up escalates at the first pass at '
                              'or after the bound (pass 10, never 11)')
def s36(T):
    o = _f1(T)
    return _ok(o.get('0.1239996') == 10 and o.get('0.0009996') == 10, passes=o)


@scenario('S37', 'control', 'watchdog F1: a mid-millisecond onset escalates at pass 10')
def s37(T):
    o = _f1(T)
    return _ok(o.get('0.5') == 10, passes=o)


# ------------------------------------------------------------------------------------- CPU reference / official

def _refusal(T, backend):
    td, r = _ts_fixture_run(T, 'C19:SD05-38')
    spec = os.path.join(r['results'], 'C19', 'jobs', 'a05a-C19-SD05-38-unseeded', 'try-01-a1', 'job.json')
    with tempfile.TemporaryDirectory(prefix='r2-ref-', dir=os.environ.get('TMPDIR')) as w:
        jd = os.path.join(w, 'job', 'try-01-a1')
        os.makedirs(jd)
        sp = os.path.join(jd, 'job.json')
        shutil.copyfile(spec, sp)
        env = {k: v for k, v in os.environ.items() if not k.startswith('MSD1_A05A_')}
        env['GPU_POLICY_PURPOSE'] = 'cpu-reference' if backend == 'cpu-reference' else 'official-optimization'
        cp = subprocess.run(NODE_FLAGS + [os.path.join(T.src, 'main.ts'), 'job', '--backend', backend, '--spec', sp,
                                          '--out', os.path.join(jd, 'result.json'), '--usage',
                                          os.path.join(jd, 'usage.json')], capture_output=True, text=True,
                            cwd=T.root, env=env, timeout=300)
        made = sorted(os.listdir(os.path.join(w, 'job')))
    return cp.returncode, made, cp.stderr[-300:]


@scenario('S38', 'integrated', 'main.ts --backend cpu-reference exists and refuses without authority before any side '
                               'effect (exit 6)')
def s38(T):
    rc, made, err = _refusal(T, 'cpu-reference')
    return _ok(rc == 6 and made == ['try-01-a1'], rc=rc, jobDirEntries=made, stderr=err)


@scenario('S39', 'control', 'main.ts --backend official refuses without authority before any side effect (exit 6)')
def s39(T):
    rc, made, err = _refusal(T, 'official')
    return _ok(rc == 6 and made == ['try-01-a1'], rc=rc, jobDirEntries=made, stderr=err)


# ------------------------------------------------------------------------------------------------- seeds

SEEDS = r"""
import fs from 'node:fs'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
const root = process.argv[2];
const S = await import(pathToFileURL(path.join(root, 'src/multi-security-d1-pool-a05a/seeds.ts')));
const D = await import(pathToFileURL(path.join(root, 'src/multi-security-d1-pool-a05a/domain.ts')));
const m = JSON.parse(fs.readFileSync(path.join(root, 'research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json'), 'utf8'));
let total = 0, jobs = 0, sd04 = 0, rejected = 0;
for (const j of m.search.filter((x) => x.arm === 'seeded')) {
  const space = new D.Space(D.armDomain(j.books, 'seeded'), 'seeded');
  const r = S.buildSeedManifest({repoRoot: root, cutoff: j.cutoff, composition: j.composition, books: j.books, job: j.job, space});
  jobs++; total += r.candidates.length; rejected += (r.manifest.rejected ?? []).length;
  if ((r.manifest.sources ?? r.manifest.entries ?? []).some?.((s) => JSON.stringify(s).includes('SD04'))) sd04++;
}
console.log(JSON.stringify({jobs, total, rejected}));
"""


@scenario('S40', 'control', 'the seeded arm\'s manifests regenerate from the sealed SD03/SD04 records: 240 jobs, 10,696 '
                            'seeds, 0 rejected')
def s40(T):
    cp = T.node(SEEDS, timeout=1800)
    o = json.loads(cp.stdout.strip().splitlines()[-1]) if cp.returncode == 0 else {'error': cp.stderr[-400:]}
    return _ok(o.get('jobs') == 240 and o.get('total') == 10696 and o.get('rejected') == 0, out=o)


# ---------------------------------------------------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tree', required=True)
    ap.add_argument('--label', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--only')
    a = ap.parse_args()
    T = Tree(a.tree)
    only = set(a.only.split(',')) if a.only else None
    rows = []
    for s in SCEN:
        if only and s['id'] not in only:
            continue
        t0 = time.monotonic()
        try:
            ok, obs = s['fn'](T)
        except Exception as e:
            ok, obs = False, {'exception': f'{type(e).__name__}: {e}', 'traceback': traceback.format_exc()[-1200:]}
        rows.append({'id': s['id'], 'kind': s['kind'], 'title': s['title'], 'pass': ok, 'observed': obs,
                     'seconds': round(time.monotonic() - t0, 2)})
        print(f"{s['id']} {'PASS' if ok else 'FAIL'} {s['title'][:90]}", file=sys.stderr, flush=True)
    for td, _ in _TSF.values():
        shutil.rmtree(td, ignore_errors=True)
    head = subprocess.run(['git', '-C', a.tree, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    out = {'schema': SCHEMA, 'label': a.label, 'tree': a.tree, 'gitHead': head or None,
           'harnessSha256': __import__('hashlib').sha256(open(__file__, 'rb').read()).hexdigest(),
           'node': subprocess.run([NODE, '--version'], capture_output=True, text=True).stdout.strip(),
           'python': sys.version.split()[0], 'scenarios': len(rows),
           'pass': sum(r['pass'] for r in rows), 'fail': sum(not r['pass'] for r in rows), 'rows': rows}
    with open(a.out, 'w') as f:
        json.dump(out, f, indent=1, default=str)
    print(json.dumps({k: out[k] for k in ('label', 'scenarios', 'pass', 'fail')}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
