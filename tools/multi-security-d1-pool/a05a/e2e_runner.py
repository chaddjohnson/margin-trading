#!/usr/bin/env python3
"""MSD1-A05A runner end-to-end fault acceptance (engineering gate G7, PROTOCOL.md §12; preparation scope): the A05A
runner as a supervised campaign stage under the REAL campaign tool (supervisor, transient watchdog, disposable systemd
user units on temporary roots: the acceptance harness tools/campaign/acceptance/run_acceptance.py), with the SYNTHETIC
backend and a fixture plan cut from the real job matrix (same identities and seeds, planned bounds scaled down).
No market data, no strategy code, no GPU, no real spend: every counter lives in a disposable campaign ledger.

Groups (each a harness scenario):
  r1 happy path → analysis → report → handoff ZIP → storage-maintenance → gate (handoff ready); refusal past the gate
  r2 interruptions resume to the reference: owner stop + resume, stage unit SIGKILL, backend worker loss,
     SIGKILL between result and settlement, supervisor SIGKILL (watchdog restart)
  r3 fail closed: corrupt checkpoint, overrun / malformed / missing usage, nondeterministic rerun, retry exhaustion
  r4 refusals before spend: budget cap, no approval, official backend pending, campaign phase without pilot review,
     disk admission

  python3 -I -B tools/multi-security-d1-pool/a05a/e2e_runner.py --evidence DIR [--only r1,r2] [--keep]
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ACC = os.path.join(REPO, 'tools', 'campaign', 'acceptance')
sys.path.insert(0, ACC)
sys.dont_write_bytecode = True

import run_acceptance as RA  # noqa: E402
from campaignops import budget as B  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import storage as SG  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import sha256_file, utcnow  # noqa: E402

PY = RA.PY
RUNNER = os.path.join(HERE, 'runner.py')
MEM = {'memoryHigh': '256M', 'memoryMax': '512M'}
EXITS = {'2': 'integrity', '3': 'protocol-stop', '4': 'integrity', '5': 'integrity'}
E = 'requestedEvaluations'
REF = {}


def fixture(c):
    """The fixture plan (2 compositions × C19, C21; bounds ÷ 1000) and a fixture approval in the scenario's base."""
    plan = os.path.join(c.base, 'fixture-plan.json')
    cp = subprocess.run([PY, '-I', '-B', RUNNER, 'fixture-plan', '--out', plan, '--compositions', '2', '--cutoffs',
                         'C19,C21', '--bound-scale', '1000'], capture_output=True, text=True, check=True)
    info = json.loads(cp.stdout.strip().splitlines()[-1])
    appr = os.path.join(c.base, 'fixture-approval.json')
    with open(appr, 'w') as f:
        json.dump({'schema': 'msd1-a05a-approval/1', 'phase': 'pilot', 'requestedEvaluations': 10 ** 6,
                   'gpuJobSeconds': 1, 'fixture': True,
                   'note': 'synthetic fixture approval: disposable root only; never a real authorization'}, f)
    with open(plan) as f:
        m = json.load(f)
    order = [j for cut in ('C19', 'C21') for j in
             [x['job'] for x in m['search'] if x['cutoff'] == cut] + [x['job'] for x in m['confirmation']
                                                                        if x['cutoff'] == cut]]
    return plan, appr, info, order


def stage(c, plan, results, appr, *extra, job_seconds=0.2, max_s=300, backend='synthetic', phase='pilot', res=None):
    cmd = [PY, '-I', '-B', RUNNER, 'run', '--jobs', plan, '--results', results, '--backend', backend, '--phase', phase,
           '--job-seconds', str(job_seconds)]
    if appr:
        cmd += ['--approval', appr]
    cmd += [str(x) for x in extra]
    return {'id': 'a05a', 'command': cmd, 'exitCodes': dict(EXITS), 'resources': res or dict(MEM),
            'resume': 'continue',
            'checkpoint': {'verify': {'command': [PY, '-I', '-B', RUNNER, 'verify', '--jobs', plan, '--results',
                                                  results]}},
            'progress': {'milestoneSeconds': 60}, 'timeouts': {'stallSeconds': 60, 'maxSeconds': max_s}}


def totals(c, cid, caps):
    return B.Budget(Store(c.root, cid).dir, caps).totals()


def seals(results):
    p = os.path.join(results, 'seals.jsonl')
    if not os.path.exists(p):
        return {}
    with open(p) as f:
        return {r['cutoff']: r['sha256'] for r in (json.loads(x) for x in f if x.strip())}


def completes(results):
    p = os.path.join(results, 'ledger.jsonl')
    if not os.path.exists(p):
        return []
    with open(p) as f:
        return [r for r in (json.loads(x) for x in f if x.strip()) if r['kind'] == 'end' and r['outcome'] == 'complete']


def run_verify(plan, results):
    cp = subprocess.run([PY, '-I', '-B', RUNNER, 'verify', '--jobs', plan, '--results', results],
                        capture_output=True, text=True, env={**os.environ, 'MT_VERIFY_PHASE': 'final'})
    try:
        return cp.returncode, json.loads(cp.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        return cp.returncode, {'raw': cp.stdout[-300:] + cp.stderr[-300:]}


def classes(s, sid='a05a'):
    return [(a.get('outcome') or {}).get('class') for a in s['stages'][sid]['attempts']]


# ---------------------------------------------------------------------------------------------------------- r1

def units_gone(c, cid, timeout=30):
    """Units of the campaign still present after `timeout` s ([] when all exited): a terminal supervisor leaves on its
    own, so an immediate listing can race its exit."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        u = c.units(cid)
        if not u:
            return []
        time.sleep(1)
    return c.units(cid)


def init_storage(c, cid, stages, storage, **over):
    """The harness merges dict overrides into its test-fixture storage opt-out; r1 declares a real storage lifecycle,
    so its block replaces the opt-out entirely."""
    path = c.manifest(cid, stages, **over)
    with open(path) as f:
        m = json.load(f)
    m['storage'] = storage
    with open(path, 'w') as f:
        json.dump(m, f, indent=1)
    c.cli('init', path)
    c.campaigns.append(cid)
    return Store(c.root, cid)


def r1_happy(c):
    c.watchdog()
    plan, appr, info, order = fixture(c)
    w = c.work
    for args in (['init', '-q'], ['config', 'user.email', 'fixture@example.invalid'], ['config', 'user.name', 'f']):
        subprocess.run(['/usr/bin/git', '-C', w] + args, check=True, capture_output=True)
    with open(os.path.join(w, '.gitignore'), 'w') as f:
        f.write('research/a05a-fixture/\nout/\nreport/\n')
    results = os.path.join(w, 'research', 'a05a-fixture', 'results')
    est = os.path.join(w, 'storage-estimate.json')
    with open(est, 'w') as f:
        json.dump({'campaign': 'a05a-r1', 'items': [{'name': k, 'category': k, 'path': 'research/a05a-fixture',
                                                     'bytes': '50MiB', 'basis': 'fixture'} for k in
                                                    SG.ESTIMATE_CATEGORIES]}, f)
    storage = {'estimate': 'storage-estimate.json', 'estimateSha256': sha256_file(est), 'owner': 'a05a-e2e',
               'roots': ['research/a05a-fixture'],
               'rules': [{'glob': 'research/a05a-fixture/results/*', 'class': 'keep',
                          'why': 'sealed fixture selection records, job records and the runner checkpoint'}]}
    bash = lambda s: ['/usr/bin/bash', '-c', 'set -euo pipefail; ' + s]  # noqa: E731
    cid = 'a05a-r1'
    caps = {E: 10 ** 6}
    init_storage(c, cid, [
        stage(c, plan, results, appr),
        {'id': 'analysis', 'command': [PY, '-I', '-B', RUNNER, 'analyze', '--results', results, '--out',
                                       'out/analysis.json'], 'exitCodes': {'5': 'integrity'}, 'resources': MEM,
         'outputs': [{'path': 'out/analysis.json'}]},
        {'id': 'report', 'command': bash('mkdir -p report && { echo "# A05A fixture report (synthetic)"; echo; '
                                         'cat out/analysis.json; } > report/REPORT.md'),
         'resources': MEM, 'outputs': [{'path': 'report/REPORT.md'}]},
        {'id': 'zip', 'command': [PY, '-I', '-B', RA.MAKE_HANDOFF, '--out', 'out/handoff.zip', 'out/analysis.json',
                                  'report/REPORT.md'], 'resources': MEM, 'outputs': [{'path': 'out/handoff.zip'}]},
        {'id': 'storage', 'kind': 'storage-maintenance', 'resources': {'diskPeakGiB': 0.1}},
        {'id': 'gate', 'kind': 'gate', 'gate': 'Gate A05A-FIXTURE', 'handoff': {'path': 'out/handoff.zip',
                                                                             'kind': 'final'}}],
        storage, budget={'caps': caps})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete', 'stopped'), 400)
    t = totals(c, cid, caps)
    rc, v = run_verify(plan, results)
    sl = seals(results)
    REF.update({'seals': sl, 'spent': t['spent'].get(E), 'planned': info['plannedTotal'], 'jobs': info['jobs']})
    c.check('r1: the campaign completes through analysis, report, ZIP, storage maintenance and the gate',
            s['state'] == 'complete', f'state {s["state"]} ({s.get("stateReason")})')
    c.check('r1: both cutoffs sealed in causal order (C19 then C21), the final checkpoint verifies',
            list(sl) == ['C19', 'C21'] and rc == 0 and v.get('done') == info['jobs'], f'seals {sl}; verify {rc} {v}')
    c.check('r1: spend reconciles exactly: spent = Σ reported usage = the planned total; nothing reserved',
            t['spent'].get(E) == info['plannedTotal'] == sum(x['used'] for x in completes(results)) and
            not any(t['reserved'].values()), f'spent {t["spent"]} planned {info["plannedTotal"]} reserved {t["reserved"]}')
    c.check('r1: one completion per job (no duplicate), one attempt',
            len(completes(results)) == info['jobs'] and len(s['stages']['a05a']['attempts']) == 1,
            f'completions {len(completes(results))} of {info["jobs"]}')
    sel = os.path.join(results, 'C19', 'selection.json')
    c.check('r1: sealed selection records are read-only (0444)', oct(os.stat(sel).st_mode & 0o777) == '0o444',
            oct(os.stat(sel).st_mode & 0o777))
    sm = (s.get('storage') or {})
    c.check('r1: the storage-maintenance stage completed before the gate',
            s['stages'].get('storage', {}).get('state') == 'complete', f'storage {sm}')
    c.check('r1: the handoff ZIP is recorded ready (not yet attached)',
            os.path.exists(os.path.join(c.work, 'out', 'handoff.zip')) and
            os.path.exists(os.path.join(Store(c.root, cid).dir, 'handoff-pending.json')),
            os.listdir(Store(c.root, cid).dir))
    cp1, cp2 = c.cli('resume', cid, '--note', 'past the gate', check=False), c.cli('start', cid, check=False)
    left = units_gone(c, cid)
    c.check('r1: refusal past the gate: resume and start are refused; no unit runs (the completed supervisor exits '
            'on its own within 30 s)',
            cp1.returncode != 0 and cp2.returncode != 0 and not left,
            (cp1.returncode, cp1.stderr.strip()[-200:], cp2.returncode, cp2.stderr.strip()[-200:], left))
    cp = subprocess.run([PY, '-I', '-B', RUNNER, 'run', '--jobs', plan, '--results', results, '--backend', 'synthetic',
                         '--phase', 'pilot', '--approval', appr], capture_output=True, text=True,
                        env={k: v for k, v in os.environ.items() if not k.startswith('MT_')})
    c.check('r1: the runner refuses outside a supervised campaign (exit 5), nothing changes',
            cp.returncode == 5 and seals(results) == sl, cp.stdout[-300:])
    c.metrics['r1'] = {'seals': sl, 'spent': t['spent'], 'jobs': info['jobs']}


# ---------------------------------------------------------------------------------------------------------- r2

def _resume_case(c, cid, plan, appr, act, inject=(), job_seconds=0.5, wait_done=3):
    results = os.path.join(c.work, cid, 'results')
    caps = {E: 10 ** 6}
    c.init(cid, [stage(c, plan, results, appr, *sum((['--inject', x] for x in inject), []),
                       job_seconds=job_seconds), RA.gate()], budget={'caps': caps})
    c.cli('start', cid)
    if act:
        c.wait(lambda: ((c.attempts(cid, 'a05a') or [{}])[-1].get('progress') or {}).get('done', 0) >= wait_done, 120,
               f'{wait_done} jobs')
        act(cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete', 'stopped'), 400)
    if s['state'] == 'stopped':
        c.cli('resume', cid, '--note', 'e2e: resume after the owner stop')
        s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 400)
    t = totals(c, cid, caps)
    rc, v = run_verify(plan, results)
    return s, t, results, rc, v


def r2_interruptions(c):
    c.watchdog()
    plan, appr, info, order = fixture(c)
    ref = REF.get('seals')

    def same(results):
        return seals(results) == ref if ref else len(seals(results)) == 2

    def stop(cid):
        c.cli('stop', cid)

    s, t, res, rc, v = _resume_case(c, 'a05a-r2-stop', plan, appr, stop)
    cl = classes(s)
    c.check('r2 owner stop: stopped at a safe point (owner-stop), resumed, identical sealed selections, one completion '
            'per job, spent ≥ planned (an interrupted job is charged)',
            s['state'] == 'complete' and cl[0] == 'owner-stop' and same(res) and rc == 0 and
            len(completes(res)) == info['jobs'] and t['spent'].get(E, 0) >= info['plannedTotal'] and
            not any(t['reserved'].values()),
            f'state {s["state"]}; classes {cl}; seals {seals(res)}; verify {rc} {v}; spent {t["spent"]}')

    def kill_unit(cid):
        att = c.attempts(cid, 'a05a')[-1]
        S.kill(att['unit'], 'SIGKILL', 'all')

    s, t, res, rc, v = _resume_case(c, 'a05a-r2-unitkill', plan, appr, kill_unit)
    cl = classes(s)
    c.check('r2 stage unit SIGKILL: worker-lost, retried from the checkpoint, identical sealed selections, no '
            'duplicate completion, ledger closed',
            s['state'] == 'complete' and cl[0] == 'worker-lost' and cl[-1] == 'success' and same(res) and rc == 0 and
            len(completes(res)) == info['jobs'] and not any(t['reserved'].values()),
            f'state {s["state"]}; classes {cl}; verify {rc} {v}; spent {t["spent"]} reserved {t["reserved"]}')

    j = order[4]
    s, t, res, rc, v = _resume_case(c, 'a05a-r2-workerkill', plan, appr, None, inject=[f'1:{j}:kill-child'],
                                    job_seconds=0.1)
    cl = classes(s)
    c.check(f'r2 backend worker loss in {j}: settled as charged, the runner ends as worker-lost, the retry resumes; '
            'identical sealed selections; the lost try is charged (spent = planned + that job\'s bound)',
            s['state'] == 'complete' and cl == ['worker-lost', 'success'] and same(res) and rc == 0 and
            t['spent'].get(E) > info['plannedTotal'] and not any(t['reserved'].values()),
            f'classes {cl}; spent {t["spent"]} planned {info["plannedTotal"]}; verify {rc} {v}')

    j = order[order.index(next(x for x in order if x.endswith('-confirm')))]
    s, t, res, rc, v = _resume_case(c, 'a05a-r2-crashsettle', plan, appr, None,
                                    inject=[f'1:{j}:crash-before-settle'], job_seconds=0.1)
    cl = classes(s)
    c.check(f'r2 SIGKILL between the result and the settlement ({j}, a confirmation job): the open reservation is '
            'reconciled (charged), the rerun reproduces the result byte for byte, identical sealed selections',
            s['state'] == 'complete' and cl == ['worker-lost', 'success'] and same(res) and rc == 0 and
            len(completes(res)) == info['jobs'] and not any(t['reserved'].values()),
            f'classes {cl}; spent {t["spent"]}; verify {rc} {v}')

    def kill_sup(cid):
        S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')

    s, t, res, rc, v = _resume_case(c, 'a05a-r2-supkill', plan, appr, kill_sup, job_seconds=0.4)
    c.check('r2 supervisor SIGKILL: the watchdog restarts the supervisor, the stage continues and completes; identical '
            'sealed selections; spent = planned',
            s['state'] == 'complete' and same(res) and rc == 0 and t['spent'].get(E) == info['plannedTotal'],
            f'state {s["state"]}; classes {classes(s)}; spent {t["spent"]}; verify {rc} {v}')


# ---------------------------------------------------------------------------------------------------------- r3

def r3_fail_closed(c):
    c.watchdog()
    plan, appr, info, order = fixture(c)
    caps = {E: 10 ** 6}

    cid = 'a05a-r3-corrupt'
    res = os.path.join(c.work, cid, 'results')
    c.init(cid, [stage(c, plan, res, appr, job_seconds=1.0), RA.gate()], budget={'caps': caps})
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'a05a') or [{}])[-1].get('progress') or {}).get('done', 0) >= 3, 120, '3 jobs')
    # an owner stop ends the attempt at its next safe point (a pause only withholds the NEXT attempt)
    c.cli('stop', cid, '--note', 'e2e: stop to corrupt the checkpoint')
    c.wait_state(cid, 'stopped', 120)
    ck = os.path.join(res, 'runner-checkpoint.json')
    with open(ck) as f:
        d = json.load(f)
    d['done'] = d['done'][:-1]  # a rolled-back tail without its hash
    with open(ck, 'w') as f:
        json.dump(d, f)
    before = len(completes(res))
    c.cli('resume', cid, '--note', 'e2e: resume onto a corrupt checkpoint')
    s = c.wait_state(cid, ('blocked', 'failed', 'complete', 'stopped', 'paused'), 180)
    c.check('r3 corrupt checkpoint: never resumed (the verifier or the runner fails closed), the campaign fails for '
            'the owner, no further job completes',
            s['state'] in ('failed', 'blocked') and len(completes(res)) == before,
            f'state {s["state"]} ({s.get("stateReason")}); classes {classes(s)}; completions {before} → '
            f'{len(completes(res))}')

    for mode, what in (('overrun=5', 'overrun'), ('malformed', 'malformed usage'), ('missing', 'missing usage')):
        cid = f'a05a-r3-{mode.split("=")[0]}'
        res = os.path.join(c.work, cid, 'results')
        c.init(cid, [stage(c, plan, res, appr, '--inject', f'*:{order[1]}:{mode}', job_seconds=0.05), RA.gate()],
               budget={'caps': caps})
        c.cli('start', cid)
        s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 180)
        t = totals(c, cid, caps)
        # an overrun settles above its reservation: the campaign ledger records a budget incident, which blocks the
        # campaign for the owner's acknowledgement (stricter than the runner's own exit 4 → integrity, and taking
        # precedence over it); malformed or missing usage is the runner's exit 4 → integrity
        if mode.startswith('overrun'):
            ok_state = s['state'] == 'blocked' and classes(s) == ['budget'] and bool(t['incidents'])
        else:
            ok_state = s['state'] == 'failed' and classes(s) == ['integrity']
        c.check(f'r3 {what}: fail closed without retry ({"blocked: budget incident" if mode.startswith("overrun") else "exit 4 → integrity"}); '
                'the job is charged; nothing stays reserved; no later job ran',
                ok_state and not any(t['reserved'].values()) and len(completes(res)) == 1 and t['spent'].get(E, 0) > 0,
                f'state {s["state"]}; classes {classes(s)}; incidents {[i.get("reason") for i in t["incidents"]]}; '
                f'spent {t["spent"]}; completions {len(completes(res))}')

    cid = 'a05a-r3-nondet'
    res = os.path.join(c.work, cid, 'results')
    j = order[2]
    c.init(cid, [stage(c, plan, res, appr, '--inject', f'1:{j}:crash-before-settle', '--inject',
                       f'2:{j}:nondeterministic', job_seconds=0.05), RA.gate()], budget={'caps': caps})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 180)
    c.check('r3 nondeterministic rerun: the second try does not reproduce the stored result → exit 5, failed closed',
            s['state'] == 'failed' and classes(s) == ['worker-lost', 'integrity'],
            f'state {s["state"]}; classes {classes(s)}')

    # identical failures without progress: the tool escalates early (retry.escalateIdenticalNoProgress = 2)
    cid = 'a05a-r3-escalate'
    res = os.path.join(c.work, cid, 'results')
    c.init(cid, [stage(c, plan, res, appr, '--inject', f'*:{order[0]}:kill-child', job_seconds=0.05), RA.gate()],
           budget={'caps': caps})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 240)
    t = totals(c, cid, caps)
    cl = classes(s)
    c.check('r3 identical worker loss without progress: early escalation after 2 attempts (no blind retry), failed; '
            'every try charged; nothing reserved',
            s['state'] == 'failed' and cl == ['worker-lost'] * 2 and 'early escalation' in (s.get('stateReason') or '')
            and not any(t['reserved'].values()) and t['spent'].get(E, 0) > 0 and len(completes(res)) == 0,
            f'state {s["state"]} ({s.get("stateReason")}); classes {cl}; spent {t["spent"]}')

    # worker loss with progress between the failures: 1 + 3 retries, then the retry policy is exhausted
    cid = 'a05a-r3-exhaust'
    res = os.path.join(c.work, cid, 'results')
    inj = []
    for n in range(1, 5):
        inj += ['--inject', f'{n}:{order[n]}:kill-child']
    c.init(cid, [stage(c, plan, res, appr, *inj, job_seconds=0.05), RA.gate()], budget={'caps': caps})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 300)
    t = totals(c, cid, caps)
    cl = classes(s)
    c.check('r3 retry exhaustion: worker loss with progress between → 1 + 3 retries, then failed (policy exhausted); '
            'each attempt resumed from the checkpoint (4 jobs complete, none twice); every lost try charged; nothing '
            'reserved',
            s['state'] == 'failed' and cl == ['worker-lost'] * 4 and 'exhausted' in (s.get('stateReason') or '')
            and len(completes(res)) == 4 and not any(t['reserved'].values()) and t['spent'].get(E, 0) > 0,
            f'state {s["state"]} ({s.get("stateReason")}); classes {cl}; completions {len(completes(res))}; '
            f'spent {t["spent"]}')


# ---------------------------------------------------------------------------------------------------------- r4

def r4_refusals(c):
    c.watchdog()
    plan, appr, info, order = fixture(c)

    cid = 'a05a-r4-cap'
    res = os.path.join(c.work, cid, 'results')
    cap = info['plannedTotal'] // 2
    c.init(cid, [stage(c, plan, res, appr, job_seconds=0.05), RA.gate()], budget={'caps': {E: cap}})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 180)
    t = totals(c, cid, {E: cap})
    c.check('r4 budget cap: the reservation that would cross the cap is refused → exit 3 → blocked for the owner; '
            'spent ≤ cap; nothing reserved',
            s['state'] == 'blocked' and classes(s) == ['protocol-stop'] and t['spent'].get(E, 0) <= cap and
            not any(t['reserved'].values()), f'state {s["state"]}; classes {classes(s)}; spent {t["spent"]} cap {cap}')

    cases = [('a05a-r4-noappr', dict(appr=None), 'no approval'),
             ('a05a-r4-official', dict(backend='official'), 'official backend pending'),
             ('a05a-r4-campaign', dict(phase='campaign'), 'campaign phase without pilot review')]
    for cid, kw, what in cases:
        res = os.path.join(c.work, cid, 'results')
        a = kw.pop('appr', appr)
        c.init(cid, [stage(c, plan, res, a, job_seconds=0.05, **kw), RA.gate()], budget={'caps': {E: 10 ** 6}})
        c.cli('start', cid)
        s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 120)
        t = totals(c, cid, {E: 10 ** 6})
        c.check(f'r4 {what}: refused before any reservation (exit 5 → integrity, failed); zero spend; no record '
                'written',
                s['state'] == 'failed' and classes(s) == ['integrity'] and not t['spent'].get(E) and
                not any(t['reserved'].values()) and not os.path.exists(os.path.join(res, 'ledger.jsonl')),
                f'state {s["state"]}; classes {classes(s)}; spent {t["spent"]}')

    cid = 'a05a-r4-disk'
    res = os.path.join(c.work, cid, 'results')
    c.init(cid, [stage(c, plan, res, appr, res={**MEM, 'diskPeakGiB': 10 ** 6}), RA.gate()],
           budget={'caps': {E: 10 ** 6}})
    cp = c.cli('start', cid, check=False)
    time.sleep(3)
    s = c.status(cid) or {}
    att = ((s.get('stages') or {}).get('a05a') or {}).get('attempts') or []
    c.check('r4 disk admission: a stage whose declared disk peak cannot fit above the reserve is refused before launch '
            '(the start preflight refuses with a disk ERROR); the runner never started, no attempt, no unit',
            cp.returncode == 2 and 'ERROR' in cp.stdout and 'disk' in cp.stdout and not os.path.exists(res) and
            not att and not units_gone(c, cid, 5),
            f'start exit {cp.returncode}; {[ln for ln in cp.stdout.splitlines() if "ERROR" in ln][:3]}; state '
            f'{s.get("state")}; attempts {len(att)}')


GROUPS = [('r1', 'A05A runner: happy path, downstream chain, gate', 'G7 r1', r1_happy),
          ('r2', 'A05A runner: interruptions resume to the reference', 'G7 r2', r2_interruptions),
          ('r3', 'A05A runner: fail-closed integrity and accounting', 'G7 r3', r3_fail_closed),
          ('r4', 'A05A runner: refusals before spend', 'G7 r4', r4_refusals)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--evidence', required=True)
    ap.add_argument('--only')
    ap.add_argument('--keep', action='store_true')
    a = ap.parse_args()
    run_id = time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-acceptance'), f'a05a-e2e-{run_id}')
    os.makedirs(base)
    evidence = os.path.abspath(a.evidence)
    os.makedirs(evidence, exist_ok=True)
    t0 = utcnow()
    print(f'[{t0}] A05A runner E2E {run_id}: tool {RA.TOOL_DIR}, base {base}', flush=True)
    rs = [RA.run_one(g, base, evidence) for g in GROUPS if not a.only or g[0] in a.only.split(',')]
    for sl in (RA.WORK_SLICE, RA.CTL_SLICE):
        S._run([S.SYSTEMCTL, '--user', 'stop', sl], check=False)
    left = S.list_units(RA.PREFIX)
    head = subprocess.run(['/usr/bin/git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True,
                          text=True).stdout.strip()
    ok = all(r['result'] == 'PASS' for r in rs) and not left
    matrix = {'schema': 'msd1-a05a-runner-e2e/1', 'runId': run_id, 'startedAt': t0, 'endedAt': utcnow(),
              'repoHead': head, 'toolDigest': release.digest(RA.TOOL_DIR), 'runnerSha256': sha256_file(RUNNER),
              'selectionSha256': sha256_file(os.path.join(HERE, 'selection.py')),
              'scriptSha256': sha256_file(os.path.abspath(__file__)),
              'summary': {'result': 'PASS' if ok else 'FAIL', 'groups': len(rs),
                          'checks': sum(len(r['checks']) for r in rs),
                          'checksFailed': sum(not x['ok'] for r in rs for x in r['checks'])},
              'unitsLeftAfterRun': left, 'groups': rs,
              'exclusions': ['Synthetic backend and fixture plan on temporary roots; disposable ledgers (fixture '
                             'counters, never real spend); no market data, no strategy code, no GPU work.',
                             'Real-data gates (G1-G6, G8 on real doors) are pending a funded pilot.']}
    with open(os.path.join(evidence, 'e2e-matrix.json'), 'w') as f:
        json.dump(matrix, f, indent=1)
        f.write('\n')
    if not a.keep:
        shutil.rmtree(base, ignore_errors=True)
    print(f'[{utcnow()}] done: {matrix["summary"]}; units left {left}', flush=True)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
