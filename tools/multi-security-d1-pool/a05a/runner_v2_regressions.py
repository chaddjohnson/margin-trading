"""Runner v2's set-up of the FROZEN runner regressions R00–R17 (review_regressions.py; called by adapter_v2.py).

Each scenario first produces a clean, fully settled and sealed run with the REAL runner v2 (synthetic backend, the
campaign tool's own Budget ledger on a disposable directory), then applies the scenario's defect and runs the full
verification. The defects mirror adapter_v1.py in v2's formats. Ledger-side defects (R05–R07, R10–R12) are applied to
the ledger VIEW handed to the verifier — a component finding with a mocked ledger, as in the review — because the real
ledger is hash-chained and refuses such edits; R09 is stronger than v1's (the runner journal is rewritten and
re-chained too: only the external ledger's binding catches it)."""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import runner_v2 as R  # noqa: E402

SCOPE = 'C19:SD05-01'


def approval(td, msha, scope=None, **kw):
    d = {'schema': R.APPROVAL_SCHEMA, 'fixture': True,
         'limits': {'requestedEvaluations': 10_000_000, 'gpuJobSeconds': 1_000_000},
         'perJobGpuSeconds': {'search': 120, 'confirmation': 60},
         'scope': R.parse_scope(scope or SCOPE), 'matrixSha256': msha}
    d.update(kw)
    os.makedirs(td, exist_ok=True)
    p = os.path.join(td, 'approval.json')
    with open(p, 'w') as f:
        json.dump(d, f)
    return p


def clean_run(td, scope=SCOPE, extra_env=None, inject=(), **ap_kw):
    os.makedirs(td, exist_ok=True)
    msha = R.sha_file(R.MATRIX_FILE)
    ap = approval(td, msha, scope, **ap_kw)
    env = dict(os.environ, A05A_TEST_LEDGER=os.path.join(td, 'ledger'), **(extra_env or {}))
    cmd = [sys.executable, '-I', '-B', os.path.join(HERE, 'runner_v2.py'), 'run', '--results',
           os.path.join(td, 'res'), '--approval', ap, '--scope', scope]
    for x in inject:
        cmd += ['--inject', x]
    cp = subprocess.run(cmd, env=env, capture_output=True, text=True)
    return cp, ap


def _w(p, x):
    p = str(p)
    if os.path.exists(p):
        os.chmod(p, 0o644)
    R.write_atomic(p, R.canon(x))


def _rechain(path, entries):
    prev = '0' * 64
    out = []
    for n, e in enumerate(entries):
        e = {k: v for k, v in e.items() if k != 'sha'}
        e.update(n=n, prev=prev)
        e['sha'] = R.sha(R.canon(e))
        prev = e['sha']
        out.append(json.dumps(e, sort_keys=True, ensure_ascii=False) + '\n')
    with open(path, 'w') as f:
        f.writelines(out)


def scenario(root, td, sid):
    base = os.path.join(td, 'rv2-' + sid)
    if os.path.exists(base):
        shutil.rmtree(base)
    cp, ap_path = clean_run(base)
    if cp.returncode != 0:
        return {'accepted': False, 'problems': [f'the clean run failed: {cp.stderr[-400:]}']}
    with open(ap_path) as f:
        ap = json.load(f)
    plan = R.plan_of(R.MATRIX_FILE, SCOPE)
    rec = R.Records(os.path.join(base, 'res'))
    ledger = R.DirectLedger(os.path.join(base, 'ledger'))
    view = list(ledger.entries())
    jobs = plan['jobs']
    f = Path(rec.job_dir(jobs[0])) / 'complete.json'
    v = json.loads(f.read_text())
    phase, expect = 'final', None
    res = {e['id']: e for e in view if e['kind'] == 'reserve'}
    close = {e['id']: k for k, e in enumerate(view) if e['kind'] in ('settle', 'reconcile')}
    rid0 = v['reservation']
    if sid == 'R01-duplicate-reservation':
        v1 = json.loads((Path(rec.job_dir(jobs[1])) / 'complete.json').read_text())
        _w(f, dict(v, reservation=v1['reservation']))
    elif sid == 'R02-wrong-usage-and-job':
        _w(f, dict(v, usage={'requestedEvaluations': 0, 'gpuJobSeconds': 0}, job='other'))
    elif sid == 'R03-empty-completion':
        _w(f, {})
    elif sid == 'R04-broken-local-hash':
        _w(f, dict(v, resultSha256='bad'))
    elif sid in ('R05-missing-settlement-resume', 'R06-missing-settlement-final'):
        view.pop(close[rid0])
        phase = 'resume' if sid.endswith('resume') else 'final'
    elif sid == 'R07-reconciled-only':
        e = view[close[rid0]]
        view[close[rid0]] = {'t': e['t'], 'kind': 'reconcile', 'id': rid0, 'job': e['job'], 'outcome': 'interrupted',
                             'charged': res[rid0]['amounts'], 'telemetry': 'missing'}
    elif sid in ('R08-changed-output-local-rehash', 'R09-full-local-rewrite'):
        rr = f.parent / 'result.json'
        a = json.loads(rr.read_text())
        a['centres'][0]['selR'] += 1
        _w(rr, a)
        _w(f, dict(v, resultSha256=R.sha_file(rr)))
        if sid == 'R09-full-local-rewrite':
            # every local record rewritten consistently: try copy, completion, journal (re-chained), selection, seals,
            # checkpoint — only the campaign ledger (external, hash-chained) still binds the original result
            tr = Path(rec.try_dir(jobs[0], v['attempt'], v['try'])) / 'result.json'
            _w(tr, a)
            ents = rec.journal.read()
            for e in ents:
                if e.get('label') == v['label'] and e['kind'] == 'result':
                    e['resultSha256'] = R.sha_file(rr)
                if e.get('label') == v['label'] and e['kind'] == 'complete':
                    e['completeSha256'] = R.sha_file(f)
            q = Path(rec.selection_path('C19'))
            sel = R.selection_for(rec, plan, 'C19', ap)
            _w(q, sel)
            os.chmod(q, 0o444)
            H = R.sha_file(q)
            for e in ents:
                if e['kind'] == 'seal' and e['cutoff'] == 'C19':
                    e['sha256'] = H
            _rechain(rec.journal.path, ents)
            ents = rec.journal.read()
            with open(rec.seals, 'w') as fh:
                fh.write(json.dumps({'cutoff': 'C19', 'path': 'C19/selection.json', 'sha256': H}) + '\n')
            rec.save_checkpoint(plan['planSha256'], R.done_of(ents), R.sealed_of(ents), ents)
    elif sid == 'R10-orphan-success':
        e = view[close[rid0]]
        view.append(dict(e, id='idX', job=jobs[0]['job'] + '-a2-t2'))
    elif sid == 'R11-settlement-amount-mismatch':
        e = view[close[rid0]]
        view[close[rid0]] = dict(e, charged=dict(e['charged'], requestedEvaluations=e['charged']['requestedEvaluations']
                                                 - 1))
    elif sid == 'R12-settlement-wrong-job':
        e = view[close[rid0]]
        view[close[rid0]] = dict(e, job=jobs[1]['job'] + '-a1-t1')
    elif sid == 'R13-attempt-mismatch':
        _w(f, dict(v, attempt=2))
    elif sid == 'R14-runner-ledger-tail-loss':
        lines = open(rec.journal.path).read().splitlines(True)
        with open(rec.journal.path, 'w') as fh:
            fh.writelines(lines[:-1])
    elif sid == 'R15-failed-attempt-uncharged':
        # a real abandoned try: reserved in the ledger and journaled, never closed (no charge of its own)
        ents = rec.journal.read()
        lab = jobs[0]['job'] + '-a1-t9'
        rid = ledger.reserve(lab, R.reservation_of(jobs[0], ap))
        rec.journal.append(ents, 'intent', label=lab, job=jobs[0]['job'], attempt=1, try_=9)
        rec.journal.append(ents, 'reserve', label=lab, job=jobs[0]['job'], attempt=1, try_=9, reservation=rid,
                           reserved=R.reservation_of(jobs[0], ap))
        rec.save_checkpoint(plan['planSha256'], R.done_of(ents), R.sealed_of(ents), ents)
        view = list(ledger.entries())
    elif sid == 'R16-selection-inputs-mismatch':
        q = Path(rec.selection_path('C19'))
        sel = json.loads(q.read_text())
        sel['inputs'][jobs[0]['job']] = '0' * 64
        _w(q, sel)
        os.chmod(q, 0o444)
        H = R.sha_file(q)
        with open(rec.seals, 'w') as fh:
            fh.write(json.dumps({'cutoff': 'C19', 'path': 'C19/selection.json', 'sha256': H}) + '\n')
    elif sid == 'R17-checkpoint-tail-loss':
        ents = rec.journal.read()
        ck = rec.load_checkpoint(plan['planSha256'])
        body = {k: x for k, x in ck.items() if k != 'selfSha256'}
        body['done'] = body['done'][:-1]
        R.write_atomic(rec.ck, R.canon(dict(body, selfSha256=R.sha(R.canon(body)))))
        os.remove(Path(rec.job_dir(jobs[-1])) / 'complete.json')
        phase, expect = 'resume', len(jobs)
    try:
        ents = rec.journal.read()
        P = R.verify_all(rec, plan, ents, view, phase, expect, ap)
    except R.Refusal as x:
        P = [f'refused: {x}']
    return {'accepted': not P, 'problems': P}


if __name__ == '__main__':
    import tempfile
    with tempfile.TemporaryDirectory(dir=os.environ.get('A05A_TMP')) as t:
        for s in sys.argv[1:]:
            print(s, json.dumps(scenario(R.REPO, t, s))[:300])
