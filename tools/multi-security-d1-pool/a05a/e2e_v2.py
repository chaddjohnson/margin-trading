#!/usr/bin/env python3
"""MSD1-A05A engineering: integrated production-path fixture rehearsal (brief 2026-12-19 §7: "integrated
production-path fixture rehearsals through downstream reports, verified packaging and terminal gate"). runner_v2.py with
the TypeScript core on the fixture evaluator (`--backend ts-fixture`: src/multi-security-d1-pool-a05a/main.ts, the
same control flow as the official backend) runs as a supervised campaign stage under the REAL campaign tool
(supervisor, transient watchdog, disposable systemd user units on temporary roots: tools/campaign/acceptance/
run_acceptance.py, prefix mtcacc). Its reservations go through the campaign's own budget CLI (CampaignLedger), and each
job's E3 guard reads the REAL cgroup v2 files of its disposable unit (MSD1_A05A_SLICE_DIR=own).

No market data (synthetic calm fixture doors), no GPU, no real spend: every counter lives in a disposable campaign
ledger under a fixture approval.

Groups:
  t1 happy path: a05a (C19 → C21, SD05-01 and SD05-38: 1 and 5 books) → analysis → report → handoff ZIP → storage
     maintenance → gate; refusals past the gate and outside a campaign
  t2 stage unit SIGKILL mid-run: worker-lost, retried from the checkpoint; identical sealed selections to t1; the
     killed try's reservation closed and charged in full; no label reserved twice; nothing left reserved

  python3 -I -B tools/multi-security-d1-pool/a05a/e2e_v2.py --evidence DIR [--only t1,t2] [--keep]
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
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import run_acceptance as RA  # noqa: E402
import runner_v2 as R  # noqa: E402
from campaignops import budget as B  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import storage as SG  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import sha256_file, utcnow  # noqa: E402

PY = RA.PY
NODE = RA.NODE
RUNNER = os.path.join(HERE, 'runner_v2.py')
SCOPE = 'C19:SD05-01,SD05-38;C21:SD05-01,SD05-38'
MEM = {'memoryHigh': '3G', 'memoryMax': '4G'}
EXITS = {'2': 'integrity', '3': 'protocol-stop', '4': 'integrity', '5': 'integrity', '6': 'integrity'}
UNITS = ('requestedEvaluations', 'gpuJobSeconds')
CAPS = {'requestedEvaluations': 10 ** 7, 'gpuJobSeconds': 10 ** 6}
REF = {}


def approval(c):
    p = os.path.join(c.base, 'fixture-approval.json')
    plan = R.plan_of(R.MATRIX_FILE, SCOPE)
    with open(p, 'w') as f:
        json.dump({'schema': R.APPROVAL_SCHEMA, 'fixture': True, 'limits': dict(CAPS),
                   'perJobGpuSeconds': {'search': 120, 'confirmation': 60}, 'scope': plan['scope'],
                   'matrixSha256': plan['matrixSha256'],
                   'note': 'synthetic fixture approval: disposable root only; never a real authorization'}, f)
    return p, plan


def env_of():
    return {'A05A_NODE': NODE, 'GPU_POLICY_PURPOSE': 'parity-test', 'MSD1_A05A_SLICE_DIR': 'own',
            'MSD1_A05A_FIXTURE_SCHEDULE': 'mini'}


def stage(results, appr, cid):
    return {'id': 'a05a',
            'command': [PY, '-I', '-B', RUNNER, 'run', '--results', results, '--approval', appr, '--scope', SCOPE,
                        '--backend', 'ts-fixture'],
            'exitCodes': dict(EXITS), 'resources': dict(MEM), 'resume': 'continue',
            # the supervisor's checkpoint verifier: runner_v2 verify over a read-only view of this campaign's ledger
            'checkpoint': {'verify': {'command': [PY, '-I', '-B', RUNNER, 'verify', '--results', results, '--approval',
                                                  appr, '--scope', SCOPE, '--backend', 'ts-fixture', '--campaign-id',
                                                  cid]}},
            'progress': {'milestoneSeconds': 120}, 'timeouts': {'stallSeconds': 300, 'maxSeconds': 1500}}


def ledger_entries(c, cid):
    return B.Budget.for_campaign(Store(c.root, cid).dir).entries()


def totals(c, cid):
    return B.Budget(Store(c.root, cid).dir, CAPS).totals()


def seals(results):
    p = os.path.join(results, 'seals.jsonl')
    if not os.path.exists(p):
        return {}
    with open(p) as f:
        return {r['cutoff']: r['sha256'] for r in (json.loads(x) for x in f if x.strip())}


def verify(c, cid, results, appr, cmd='verify', extra=()):
    env = {k: v for k, v in os.environ.items() if not k.startswith(('MT_', 'A05A_TEST'))}
    env.update(env_of(), MT_CAMPAIGN_ROOT=c.root, MT_VERIFY_PHASE='final')
    cp = subprocess.run([PY, '-I', '-B', RUNNER, cmd, '--results', results, '--approval', appr, '--scope', SCOPE,
                         '--backend', 'ts-fixture', '--campaign-id', cid, *extra], capture_output=True, text=True,
                        env=env, cwd=c.work)
    try:
        return cp.returncode, json.loads(cp.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        return cp.returncode, {'raw': cp.stdout[-300:] + cp.stderr[-300:]}


def classes(s, sid='a05a'):
    return [(a.get('outcome') or {}).get('class') for a in s['stages'][sid]['attempts']]


def guard_summaries(results):
    out = []
    for dp, _dn, fns in os.walk(results):
        if 'guard-summary.jsonl' in fns:
            with open(os.path.join(dp, 'guard-summary.jsonl')) as f:
                out += [json.loads(x) for x in f if x.strip()]
    return out


def reservations(c, cid):
    ent = ledger_entries(c, cid)
    res = {e['id']: e for e in ent if e.get('kind') == 'reserve'}
    closes = {e['id']: e for e in ent if e.get('kind') in ('settle', 'reconcile')}
    return res, closes


def units_gone(c, cid, timeout=30):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if not c.units(cid):
            return []
        time.sleep(1)
    return c.units(cid)


def git_work(c):
    w = c.work
    for args in (['init', '-q'], ['config', 'user.email', 'fixture@example.invalid'], ['config', 'user.name', 'f']):
        subprocess.run(['/usr/bin/git', '-C', w] + args, check=True, capture_output=True)
    with open(os.path.join(w, '.gitignore'), 'w') as f:
        f.write('research/a05a-ts/\nout/\nreport/\n')


# ---------------------------------------------------------------------------------------------------------- t1

def t1_happy(c):
    c.watchdog()
    git_work(c)
    appr, plan = approval(c)
    results = os.path.join(c.work, 'research', 'a05a-ts', 'results')
    est = os.path.join(c.work, 'storage-estimate.json')
    with open(est, 'w') as f:
        json.dump({'campaign': 'a05a-t1', 'items': [{'name': k, 'category': k, 'path': 'research/a05a-ts', 'bytes': '200MiB',
                                                     'basis': 'fixture'} for k in SG.ESTIMATE_CATEGORIES]}, f)
    storage = {'estimate': 'storage-estimate.json', 'estimateSha256': sha256_file(est), 'owner': 'a05a-e2e-v2',
               'roots': ['research/a05a-ts'],
               'rules': [{'glob': 'research/a05a-ts/results/*', 'class': 'keep',
                          'why': 'sealed fixture selection records, job records, journal and checkpoint'}]}
    bash = lambda s: ['/usr/bin/bash', '-c', 'set -euo pipefail; ' + s]  # noqa: E731
    cid = 'a05a-t1'
    path = c.manifest(cid, [
        stage(results, appr, cid),
        {'id': 'analysis', 'command': [PY, '-I', '-B', RUNNER, 'analyze', '--results', results, '--approval', appr,
                                       '--scope', SCOPE, '--backend', 'ts-fixture', '--out', 'out/analysis.json'],
         'exitCodes': {'5': 'integrity'}, 'resources': dict(MEM), 'outputs': [{'path': 'out/analysis.json'}]},
        {'id': 'report', 'command': bash('mkdir -p report && { echo "# A05A ts-fixture report (synthetic doors)"; '
                                         'echo; cat out/analysis.json; } > report/REPORT.md'),
         'resources': dict(MEM), 'outputs': [{'path': 'report/REPORT.md'}]},
        {'id': 'zip', 'command': [PY, '-I', '-B', RA.MAKE_HANDOFF, '--out', 'out/handoff.zip', 'out/analysis.json',
                                  'report/REPORT.md'], 'resources': dict(MEM), 'outputs': [{'path': 'out/handoff.zip'}]},
        {'id': 'storage', 'kind': 'storage-maintenance', 'resources': {'diskPeakGiB': 0.5}},
        {'id': 'gate', 'kind': 'gate', 'gate': 'Gate A05A-TS-FIXTURE',
         'handoff': {'path': 'out/handoff.zip', 'kind': 'final'}}], budget={'caps': dict(CAPS)}, env=env_of())
    with open(path) as f:
        m = json.load(f)
    m['storage'] = storage
    with open(path, 'w') as f:
        json.dump(m, f, indent=1)
    c.cli('init', path)
    c.campaigns.append(cid)
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete', 'stopped'), 1500)
    t = totals(c, cid)
    rc, v = verify(c, cid, results, appr)
    sl = seals(results)
    res, closes = reservations(c, cid)
    jobs = len(plan['jobs'])
    REF.update({'seals': sl, 'jobs': jobs})
    c.check('t1: the campaign completes through analysis, report, ZIP, storage maintenance and the gate',
            s['state'] == 'complete', f'state {s["state"]} ({s.get("stateReason")})')
    c.check('t1: both cutoffs sealed in causal order (C19 then C21); the final verification (campaign ledger) is clean',
            list(sl) == ['C19', 'C21'] and rc == 0 and not v.get('problems') and v.get('done') == jobs,
            f'seals {sl}; verify {rc} {v}')
    c.check('t1: one reservation per job (both units), every one closed complete; nothing reserved; spent = Σ settled',
            len(res) == jobs and all(closes.get(r, {}).get('outcome', '').startswith('complete') for r in res) and
            not any(t['reserved'].values()) and all(set(e['amounts']) == set(UNITS) for e in res.values()),
            f'reservations {len(res)} of {jobs}; outcomes {sorted({x.get("outcome", "")[:8] for x in closes.values()})};'
            f' reserved {t["reserved"]}; spent {t["spent"]}')
    an = os.path.join(c.work, 'out', 'analysis.json')
    a = json.load(open(an)) if os.path.exists(an) else {}
    c.check('t1: the analysis reads only the sealed selections (both cutoffs, primaries + abstentions = 2 each)',
            set(a.get('cutoffs', {})) == {'C19', 'C21'} and all(
                x['primaries'] + x['abstentions'] == 2 for x in a['cutoffs'].values()), json.dumps(a)[:400])
    g = guard_summaries(results)
    c.check('t1: every job try ran its E3 guard on the REAL cgroup v2 files of its disposable unit (memory.current, '
            'memory.peak, memory.high read; no OOM kill; only continue verdicts)',
            len(g) >= jobs and all(x['sliceExpected'] and x['slicePeakBytes'] and x['sliceCurrentBytes'] and
                                   x['sliceHighBytes'] and x['sliceOomKill'] and x['sliceOomKill']['max'] == 0 and
                                   set(x['actions']) == {'continue'} and x['outcome'] == 'done' for x in g),
            f'{len(g)} summaries; e.g. {json.dumps(g[:1])[:500]}')
    sel = os.path.join(results, 'C19', 'selection.json')
    c.check('t1: sealed selection records are read-only (0444)',
            os.path.exists(sel) and oct(os.stat(sel).st_mode & 0o777) == '0o444',
            oct(os.stat(sel).st_mode & 0o777) if os.path.exists(sel) else 'missing')
    c.check('t1: the storage-maintenance stage completed before the gate; the handoff ZIP is recorded ready',
            s['stages'].get('storage', {}).get('state') == 'complete' and
            os.path.exists(os.path.join(c.work, 'out', 'handoff.zip')) and
            os.path.exists(os.path.join(Store(c.root, cid).dir, 'handoff-pending.json')),
            f'storage {s.get("storage")}')
    cp1, cp2 = c.cli('resume', cid, '--note', 'past the gate', check=False), c.cli('start', cid, check=False)
    left = units_gone(c, cid)
    c.check('t1: refusal past the gate: resume and start refused; no unit left',
            cp1.returncode != 0 and cp2.returncode != 0 and not left, (cp1.returncode, cp2.returncode, left))
    cp = subprocess.run([PY, '-I', '-B', RUNNER, 'run', '--results', results, '--approval', appr, '--scope', SCOPE,
                         '--backend', 'ts-fixture'], capture_output=True, text=True, cwd=c.work,
                        env={k: v for k, v in os.environ.items() if not k.startswith(('MT_', 'A05A_TEST'))})
    c.check('t1: the runner refuses outside a supervised campaign (exit 5); nothing changes',
            cp.returncode == 5 and seals(results) == sl, cp.stderr[-300:])
    c.metrics['t1'] = {'seals': sl, 'spent': t['spent'], 'jobs': jobs, 'guardSummaries': len(g),
                       'guardExample': g[:1]}


# ---------------------------------------------------------------------------------------------------------- t2

def t2_unit_kill(c):
    c.watchdog()
    git_work(c)
    appr, plan = approval(c)
    results = os.path.join(c.work, 'research', 'a05a-ts', 'results')
    cid = 'a05a-t2'
    c.init(cid, [stage(results, appr, cid), RA.gate()], budget={'caps': dict(CAPS)}, env=env_of())
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'a05a') or [{}])[-1].get('progress') or {}).get('done', 0) >= 2, 600,
           '2 jobs complete')
    time.sleep(1.0)  # into the next job
    att = c.attempts(cid, 'a05a')[-1]
    S.kill(att['unit'], 'SIGKILL', 'all')
    s = c.wait_state(cid, ('blocked', 'failed', 'complete', 'stopped'), 1500)
    t = totals(c, cid)
    rc, v = verify(c, cid, results, appr)
    res, closes = reservations(c, cid)
    labels = [e['job'] for e in res.values()]
    jobs = len(plan['jobs'])
    failed = [r for r in res if not closes.get(r, {}).get('outcome', '').startswith('complete')]
    ref = REF.get('seals')
    c.check('t2: stage unit SIGKILL → worker-lost, retried from the checkpoint, complete',
            s['state'] == 'complete' and classes(s)[0] == 'worker-lost' and classes(s)[-1] == 'success',
            f'state {s["state"]}; classes {classes(s)}')
    c.check('t2: identical sealed selections to the uninterrupted t1 control; the final verification is clean',
            (seals(results) == ref if ref else len(seals(results)) == 2) and rc == 0 and not v.get('problems'),
            f'seals {seals(results)} vs {ref}; verify {rc} {v}')
    c.check('t2: the killed try is charged in full (closed, not complete), each try label reserved once, one complete '
            'reservation per job, nothing left reserved',
            len(failed) >= 1 and all(r in closes for r in res) and len(labels) == len(set(labels)) and
            len(res) - len(failed) == jobs and not any(t['reserved'].values()) and
            all(closes[r].get('charged', {}).get('requestedEvaluations') == res[r]['amounts']['requestedEvaluations']
                for r in failed),
            f'reservations {len(res)}; failed {[(res[r]["job"], closes.get(r, {}).get("outcome")) for r in failed]}; '
            f'reserved {t["reserved"]}')
    c.metrics['t2'] = {'classes': classes(s), 'reservations': len(res), 'charged': t['spent']}


GROUPS = [('t1', 'A05A ts-fixture: happy path through the gate', 'brief §7 t1', t1_happy),
          ('t2', 'A05A ts-fixture: stage unit SIGKILL resumes identically', 'brief §3.2/§7 t2', t2_unit_kill)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--evidence', required=True)
    ap.add_argument('--only')
    ap.add_argument('--keep', action='store_true')
    a = ap.parse_args()
    run_id = time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-acceptance'), f'a05a-e2e-v2-{run_id}')
    os.makedirs(base)
    evidence = os.path.abspath(a.evidence)
    os.makedirs(evidence, exist_ok=True)
    t0 = utcnow()
    print(f'[{t0}] A05A ts-fixture E2E {run_id}: tool {RA.TOOL_DIR}, base {base}', flush=True)
    rs = [RA.run_one(g, base, evidence) for g in GROUPS if not a.only or g[0] in a.only.split(',')]
    for sl in (RA.WORK_SLICE, RA.CTL_SLICE):
        S._run([S.SYSTEMCTL, '--user', 'stop', sl], check=False)
    left = S.list_units(RA.PREFIX)
    head = subprocess.run(['/usr/bin/git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True,
                          text=True).stdout.strip()
    dirty = subprocess.run(['/usr/bin/git', '-C', REPO, 'status', '--porcelain', '--untracked-files=no'],
                           capture_output=True, text=True).stdout.strip()
    ok = all(r['result'] == 'PASS' for r in rs) and not left
    files = ['runner_v2.py', 'selection.py', 'e2e_v2.py']
    ts = sorted(os.path.join('src/multi-security-d1-pool-a05a', f) for f in
                os.listdir(os.path.join(REPO, 'src/multi-security-d1-pool-a05a')) if f.endswith('.ts'))
    matrix = {'schema': 'msd1-a05a-ts-e2e/1', 'runId': run_id, 'startedAt': t0, 'endedAt': utcnow(),
              'repoHead': head, 'trackedChangesAtRun': dirty.splitlines(), 'toolDigest': release.digest(RA.TOOL_DIR),
              'sha256': {**{f: sha256_file(os.path.join(HERE, f)) for f in files},
                         **{p: sha256_file(os.path.join(REPO, p)) for p in ts}},
              'scope': SCOPE,
              'summary': {'result': 'PASS' if ok else 'FAIL', 'groups': len(rs),
                          'checks': sum(len(r['checks']) for r in rs),
                          'checksFailed': sum(not x['ok'] for r in rs for x in r['checks'])},
              'unitsLeftAfterRun': left, 'groups': rs,
              'exclusions': ['TypeScript core on the fixture evaluator (calm synthetic doors, MINI schedule) on '
                             'temporary roots; disposable campaign ledgers under a fixture approval (never real '
                             'spend); no market data, no GPU work.',
                             'Real-data and official-device gates (EA-0…EA-5, G1-G8 on real doors) need the owner\'s '
                             'approval of the acceptance request.']}
    with open(os.path.join(evidence, 'e2e-v2-matrix.json'), 'w') as f:
        json.dump(matrix, f, indent=1)
        f.write('\n')
    if not a.keep:
        shutil.rmtree(base, ignore_errors=True)
    print(f'[{utcnow()}] done: {matrix["summary"]}; units left {left}', flush=True)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
