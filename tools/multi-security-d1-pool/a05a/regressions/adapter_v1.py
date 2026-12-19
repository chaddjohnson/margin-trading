"""Adapter of the frozen review regressions for the REVIEWED implementation (preparation source 9e098b6e: runner.py v1,
hostguard.py of tool 057762ca, selection.py, risk_reconstruct.py, the preparation records). Mirrors the review's
probes.py setup (a temporary root, a mocked campaign-ledger lookup, injected ambient host counters, a real disposable
cgroup-like directory tree). Written and frozen together with review_regressions.py, before any repair."""
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import types
from pathlib import Path
from unittest.mock import patch

PREP = 'research/multi-security-d1-pool/assignment05a/preparation'


def _mods(root):
    for p in (os.path.join(root, 'tools/multi-security-d1-pool/a05a'), os.path.join(root, 'tools/campaign')):
        if p not in sys.path:
            sys.path.insert(0, p)
    import runner as r  # noqa: E402
    from campaignops import hostguard as h  # noqa: E402
    return r, h


def IDENTITY(root):
    try:
        head = subprocess.run(['git', '-C', root, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    except OSError:
        head = ''
    ident = os.path.join(root, 'IDENTITY.txt')
    return {'root': root, 'gitHead': head or None,
            'identityTxt': open(ident).read()[:400] if os.path.exists(ident) else None}


def _read(p):
    return json.loads(Path(p).read_bytes())


# ------------------------------------------------------------------------------------------------------- runner
def _build(root, td, sid):
    r, _ = _mods(root)
    base = Path(td) / ('run-' + sid)
    if base.exists():
        shutil.rmtree(base)
    base.mkdir(parents=True)

    def write(p, x):
        r.write_atomic(str(p), r.canon(x))
    obj = _read(os.path.join(root, PREP, 'plan/job-matrix.json'))
    for k in ('search', 'confirmation'):
        obj[k] = [j for j in obj[k] if j['cutoff'] == 'C19' and j['composition'] == 'SD05-01']
    path = base / 'plan.json'
    write(path, obj)
    jobs, sha, _ = r.load_jobs(str(path))
    res = base / 'results'
    rec = r.Records(str(res))
    closed = {}
    for i, j in enumerate(jobs):
        if j['kind'] == 'confirmation':
            j = dict(j, confirmList=r.confirm_list_of(rec, jobs, j))
        y, n = r.synthetic_job(j, None)
        dest = Path(rec.job_dir(j))
        write(dest / 'result.json', y)
        rid = 'id' + str(i)
        closed[rid] = {'id': rid, 'kind': 'settle', 'job': j['job'] + '-a1-t1', 'outcome': 'complete',
                       'charged': {'requestedEvaluations': n}}
        write(dest / 'complete.json', {'job': j['job'], 'resultSha256': r.sha_file(dest / 'result.json'),
                                       'reservation': rid, 'used': n, 'attempt': 1, 'try': 1})
        r.append_line(rec.ledger, {'kind': 'start', 'job': j['job'], 'attempt': 1, 'reservation': rid, 'reserved': n,
                                   'try': 1})
        r.append_line(rec.ledger, {'kind': 'end', 'job': j['job'], 'reservation': rid, 'outcome': 'complete',
                                   'used': n})
    sel = r.selection_for(rec, jobs, 'C19')
    q = Path(rec.selection_path('C19'))
    write(q, sel)
    H = r.sha_file(q)
    r.append_line(rec.seals, {'cutoff': 'C19', 'path': 'C19/selection.json', 'sha256': H})
    rec.save_checkpoint({'schema': 'msd1-a05a-runner-checkpoint/1', 'planSha256': sha,
                         'done': [j['job'] for j in jobs], 'sealed': {'C19': H}})
    return types.SimpleNamespace(r=r, rec=rec, jobs=jobs, closed=closed, plan=path, res=res, write=write, sel=sel)


def _verify(c, phase):
    r = c.r
    env = {'MT_VERIFY_PHASE': phase, 'MT_TOOL': 'mock', 'MT_CHECKPOINT_EXPECT_DONE': '4'}
    with patch.dict(os.environ, env), \
            patch.object(r, 'CampaignLedger', lambda: types.SimpleNamespace(closed=lambda: c.closed)), \
            contextlib.redirect_stdout(io.StringIO()) as out:
        rc = r.verify(types.SimpleNamespace(jobs=str(c.plan), results=str(c.res)))
    try:
        d = json.loads(out.getvalue().strip().splitlines()[-1])
    except (ValueError, IndexError):
        d = {'problems': [out.getvalue()[-300:]]}
    return {'accepted': rc == 0, 'problems': d.get('problems', [])}


def runner_scenario(root, td, sid):
    c = _build(root, td, sid)
    r, rec, jobs = c.r, c.rec, c.jobs
    f = Path(rec.job_dir(jobs[0])) / 'complete.json'
    v = _read(f)
    phase = 'final'
    if sid == 'R01-duplicate-reservation':
        c.write(f, dict(v, reservation='id1'))
    elif sid == 'R02-wrong-usage-and-job':
        c.write(f, dict(v, used=0, job='other'))
    elif sid == 'R03-empty-completion':
        c.write(f, {})
    elif sid == 'R04-broken-local-hash':
        c.write(f, dict(v, resultSha256='bad'))
    elif sid == 'R05-missing-settlement-resume':
        c.closed.pop('id0')
        phase = 'resume'
    elif sid == 'R06-missing-settlement-final':
        c.closed.pop('id0')
    elif sid == 'R07-reconciled-only':
        c.closed['id0'] = dict(c.closed['id0'], kind='reconcile', outcome='interrupted')
    elif sid in ('R08-changed-output-local-rehash', 'R09-full-local-rewrite'):
        rr = f.parent / 'result.json'
        a = _read(rr)
        a['centres'][0]['selR'] += 1
        c.write(rr, a)
        c.write(f, dict(v, resultSha256=r.sha_file(rr)))
        if sid == 'R09-full-local-rewrite':
            q = Path(rec.selection_path('C19'))
            os.chmod(q, 0o644)
            sel = r.selection_for(rec, jobs, 'C19')
            c.write(q, sel)
            H = r.sha_file(q)
            with open(rec.seals, 'w') as fh:
                fh.write(json.dumps({'cutoff': 'C19', 'path': 'C19/selection.json', 'sha256': H}) + '\n')
            ck = rec.load_checkpoint(r.load_jobs(str(c.plan))[1])
            ck['sealed'] = {'C19': H}
            rec.save_checkpoint(ck)
    elif sid == 'R10-orphan-success':
        c.closed['idX'] = {'id': 'idX', 'kind': 'settle', 'job': jobs[0]['job'] + '-a2-t2', 'outcome': 'complete',
                           'charged': {'requestedEvaluations': v['used']}}
    elif sid == 'R11-settlement-amount-mismatch':
        c.closed['id0'] = dict(c.closed['id0'], charged={'requestedEvaluations': v['used'] - 1})
    elif sid == 'R12-settlement-wrong-job':
        c.closed['id0'] = dict(c.closed['id0'], job=jobs[1]['job'] + '-a1-t1')
    elif sid == 'R13-attempt-mismatch':
        c.write(f, dict(v, attempt=2))
    elif sid == 'R14-runner-ledger-tail-loss':
        lines = open(rec.ledger).read().splitlines(True)
        with open(rec.ledger, 'w') as fh:
            fh.writelines(lines[:-1])
    elif sid == 'R15-failed-attempt-uncharged':
        lines = open(rec.ledger).read().splitlines(True)
        lines.insert(0, json.dumps({'kind': 'start', 'job': jobs[0]['job'], 'attempt': 1, 'reservation': 'idF',
                                    'reserved': v['used'], 'try': 0}) + '\n')
        with open(rec.ledger, 'w') as fh:
            fh.writelines(lines)
    elif sid == 'R16-selection-inputs-mismatch':
        q = Path(rec.selection_path('C19'))
        os.chmod(q, 0o644)
        sel = _read(q)
        sel['inputs'][jobs[0]['job']] = '0' * 64
        c.write(q, sel)
        H = r.sha_file(q)
        with open(rec.seals, 'w') as fh:
            fh.write(json.dumps({'cutoff': 'C19', 'path': 'C19/selection.json', 'sha256': H}) + '\n')
        ck = rec.load_checkpoint(r.load_jobs(str(c.plan))[1])
        ck['sealed'] = {'C19': H}
        rec.save_checkpoint(ck)
    elif sid == 'R17-checkpoint-tail-loss':
        ck = rec.load_checkpoint(r.load_jobs(str(c.plan))[1])
        ck['done'] = ck['done'][:-1]
        rec.save_checkpoint(ck)
        os.remove(Path(rec.job_dir(jobs[-1])) / 'complete.json')
        phase = 'resume'
    return _verify(c, phase)


# ------------------------------------------------------------------------------------------------------- matrix
def matrix_scenario(root, td, sid):
    r, _ = _mods(root)
    m = _read(os.path.join(root, PREP, 'plan/job-matrix.json'))
    if sid == 'M01-duplicate-job':
        m['search'].append(dict(m['search'][0]))
    elif sid == 'M02-missing-job':
        m['search'] = [j for j in m['search'] if j['job'] != 'a05a-C19-SD05-01-plain']
    elif sid == 'M03-wrong-door':
        m['search'][0] = dict(m['search'][0], door='D24')
    elif sid == 'M04-malformed-job':
        m['search'][0] = {k: v for k, v in m['search'][0].items() if k != 'seed'}
    elif sid == 'M05-wrong-plan-bound':
        m['search'][0] = dict(m['search'][0], plannedBound=m['search'][0]['plannedBound'] - 1)
    p = os.path.join(td, f'matrix-{sid}.json')
    with open(p, 'w') as f:
        json.dump(m, f)
    try:
        jobs = r.load_jobs(p)[0]
        return {'loaded': True, 'why': f'{len(jobs)} jobs'}
    except Exception as e:  # noqa: BLE001 — any refusal counts
        return {'loaded': False, 'why': f'{type(e).__name__}: {e}'}


# --------------------------------------------------------------------------------------------------------- host
def host_scenario(root, td, sid):
    _, h = _mods(root)
    T = h.parse_thresholds(_read(os.path.join(root, PREP, 'host/THRESHOLDS-v2.json')))
    base = Path(td) / ('cg-' + sid)
    if base.exists():
        shutil.rmtree(base)
    attempt = '/u/test.slice/attempt.service'
    sl = base / 'u/test.slice'
    if sid != 'H07-slice-absent-while-active' and sid != 'H09-before-creation':
        (base / attempt[1:]).mkdir(parents=True)
        for k, n in (('memory.current', str(10 ** 9)), ('memory.peak', str(10 ** 9)), ('memory.high', str(44 * 2 ** 30)),
                     ('memory.events', 'oom 0\noom_kill 0')):
            (sl / k).write_text(n)
        (sl / 'attempt.service/memory.events').write_text('oom 0\noom_kill 0')
    ambient = {'memAvailableBytes': 30 * 2 ** 30, 'majorFaultsPerSecond': 0, 'pagingPerSecond': 0,
               'psi': {k: 0 for k in h.PSI_REQUIRED}, 'diskAvailableBytes': 200 * 2 ** 30, 'diskAwaitMs': 0}
    if sid == 'H01-missing-memory.current':
        (sl / 'memory.current').unlink()
    elif sid == 'H02-missing-memory.peak':
        (sl / 'memory.peak').unlink()
    elif sid == 'H03-missing-memory.events':
        (sl / 'memory.events').unlink()
    elif sid == 'H04-missing-all-three':
        for k in ('memory.current', 'memory.peak', 'memory.events'):
            (sl / k).unlink()
    elif sid == 'H05-invalid-memory.current':
        (sl / 'memory.current').write_text('not-a-number')
    elif sid == 'H06-attempt-events-missing':
        (sl / 'attempt.service/memory.events').unlink()
    elif sid == 'H10-meminfo-missing':
        ambient['memAvailableBytes'] = None
    inj = base / 'host.json'
    base.mkdir(parents=True, exist_ok=True)
    inj.write_text(json.dumps(ambient))
    with patch.dict(os.environ, {h.TEST_HOST_ENV: str(inj)}):
        s = h.Sampler(cgroup_root=str(base))
        x = s.sample(attempt_cgroup=None if sid == 'H09-before-creation' else attempt, slice_high_bytes=44 * 2 ** 30)
    now = x['mono'] + (T['maxAgeSeconds'] + 30 if sid == 'H08-stale-sample' else 0)
    v = h.evaluate([x], T, now_mono=now)
    return {'verdict': v['verdict'], 'cause': v.get('cause'), 'missing': x.get('missing')}


# ------------------------------------------------------------------------------------------------------- method
def method_scenario(root, td, sid):
    r, _ = _mods(root)
    if sid == 'Q00-banked-split-invariance':
        import risk_reconstruct as risk
        full = risk.GapAware()
        full.slice([{'liq': 80, 'r': 0}, {'liq': 60, 'r': 0}, {'liq': 100, 'r': 100}], 100, 100, 0, 0)
        split = risk.GapAware()
        split.slice([{'liq': 80, 'r': 0}], 80, 0, 0, 0)
        split.slice([{'liq': -20, 'r': 0}, {'liq': 20, 'r': 100}], 20, 100, 0, -80)
        return {'split': split.value(), 'unsplit': full.value(), 'measure': 'GapAware (A04D successor candidate)'}
    if sid == 'Q01-arm-leader-supplement':
        def point(i, arm, score, p10):
            return {'id': i, 'key': i, 'arm': arm, 'selR': score, 'selP10': p10, 'selP90Dd': 1, 'centreBankedDd': 1,
                    'centreMarkedDd': 1, 'centrePrincipalLoss': 1, 'activeInputs': 1}
        pool = [point(str(i), 'seeded', 1000 - i, 800 - i) for i in range(10)] + \
            [point('u', 'unseeded', 900, 850), point('p1', 'plain', 500, 400), point('p2', 'plain', 495, 490)]
        pooled = [x['id'] for x in r.SEL.confirm_list(pool)]
        sup = getattr(r.SEL, 'arm_leader_supplement', None)
        return {'pooled': pooled, 'pooledWithoutDiagnostic': pooled,
                'supplementary': None if sup is None else [x['id'] for x in sup(pool, pooled)]}
    if sid == 'Q02-nested-pin-current':
        import hashlib
        spec = _read(os.path.join(root, PREP, 'pilot/PILOT_SPEC.json'))
        stale = []
        for k, pin in spec.get('pins', {}).items():
            p = os.path.join(root, pin['path'])
            if not os.path.exists(p) or hashlib.sha256(open(p, 'rb').read()).hexdigest() != pin['sha256']:
                stale.append(k)
        return {'stale': stale}
    if sid == 'Q03-attribution-counts':
        d = _read(os.path.join(root, PREP, 'evidence/historical/verify_gate_sd05.post-integration.attribution.json'))
        return {'pre': [d['preIntegration']['pass'], d['preIntegration']['fail']],
                'post': [d['postIntegration']['pass'], d['postIntegration']['fail']]}
    raise ValueError(sid)
