#!/usr/bin/env python3
"""Storage Maintenance 02: the campaign stages of the one-time cleanup. Runs from the immutable runner snapshot (this
file, plan.py, storage_maintenance.py, measure.sh, reader/ — all 0444, content-addressed; RUNNER.json lists their
sha256). Every stage is idempotent: it resumes from the engine's transaction log and never redoes a completed action.

  python3 -I cleanup_stages.py <stage> --task <task dir> --root <artifact tree> --state <state dir> --campaign-root <R>
    plan      planner (hashes every candidate) → plan/PLAN.json (0444) + PLAN.sha256; dry run 1 → plan/dry-run-1.json
    pilot     a small real batch (one action per op/kind, reader checks with restore) + a recovery check
              (write-once restores of a compressed archive, a removed duplicate and a raw dump into scratch, sha256)
    batch G…  apply the pending actions of the groups G… (prefix match), bounded by the engine's per-action checks
    verify    verify --deep (every .zst decompressed and hashed), dry run 2 (idempotence: nothing pending), report
    after     measure.sh into measure/after (identical scopes to measure/before)
Exit codes: the engine's (0 ok, 2 refused, 3 integrity, 4 resource, 5 busy).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import storage_maintenance as SM  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('stage')
ap.add_argument('groups', nargs='*')
ap.add_argument('--task', required=True)
ap.add_argument('--root', required=True)
ap.add_argument('--state', required=True)
ap.add_argument('--campaign-root', required=True)
ap.add_argument('--self-campaign', required=True)
ap.add_argument('--node', default='/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node')
a = ap.parse_args()
T = a.task
PLAN = os.path.join(T, 'plan', 'PLAN.json')
LOG = os.path.join(T, 'ledger', 'txlog.jsonl')
SCRATCH = os.path.join(a.state, 'scratch')
ENG = os.path.join(HERE, 'storage_maintenance.py')
LOCK = os.path.join(a.campaign_root, 'storage-maintenance.lock')


def eng(*args, ok=(0,)):
    argv = [sys.executable, '-I', ENG] + [str(x) for x in args]
    print('$ ' + ' '.join(argv[2:]), flush=True)
    r = subprocess.run(argv)
    if r.returncode not in ok:
        sys.exit(r.returncode)
    return r.returncode


def apply(*extra):
    return eng('apply', PLAN, '--log', LOG, '--scratch', SCRATCH, '--admission-lock', LOCK,
               '--require-quiet-root', a.campaign_root, '--self-campaign', a.self_campaign, *extra)


def plan_ok():
    if not os.path.exists(PLAN):
        return False
    want = open(PLAN + '.sha256').read().split()[0]
    if SM.sha256_file(PLAN)[0] != want:
        print(f'{PLAN}: sha256 differs from PLAN.sha256 — the plan is immutable', file=sys.stderr)
        sys.exit(3)
    return True


if a.stage == 'plan':
    os.makedirs(os.path.join(T, 'plan'), exist_ok=True)
    if not plan_ok():
        r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'plan.py'), '--root', a.root, '--evidence',
                            os.path.join(T, 'evidence'), '--engine', HERE, '--reader', os.path.join(HERE, 'reader'),
                            '--node', a.node, '--out', PLAN])
        if r.returncode != 0:
            sys.exit(r.returncode if r.returncode in (2, 3) else 3)
        h = SM.sha256_file(PLAN)[0]
        with open(PLAN + '.sha256', 'w') as f:
            f.write(f'{h}  PLAN.json\n')
    eng('check', PLAN, '--out', os.path.join(T, 'plan', 'dry-run-1.json'))
elif a.stage == 'pilot':
    plan_ok()
    p = SM.load_json(PLAN)
    acts = p['actions']

    def first(pred):
        return next((x['id'] for x in acts if pred(x)), None)
    ids = [first(lambda x: x['group'] == 'D:H4'),
           first(lambda x: x['group'] == 'A:vg-l0-n-successor'),
           first(lambda x: x['group'] == 'A:tsla-d1-growth'),
           first(lambda x: x['group'].startswith('B1:') and x.get('consumer')),
           first(lambda x: x['group'].startswith('C:') and x.get('readerCheck')),
           first(lambda x: x['group'].startswith('B:') and x.get('readerCheck'))]
    ids = [i for i in ids if i]
    apply('--ids', *ids)
    os.makedirs(SCRATCH, exist_ok=True)
    rec = {'ids': ids, 'restores': []}
    for i in ids:
        x = next(y for y in acts if y['id'] == i)
        if x['op'] == 'remove-verified':
            continue
        if SM.TxLog(LOG, p, PLAN).state(i) != 'done':
            continue
        to = os.path.join(SCRATCH, f'pilot-restore-{i}')
        if os.path.exists(to):
            os.unlink(to)
        eng('restore', PLAN, '--action', i, '--to', to)
        h, n = SM.sha256_file(to)
        rec['restores'].append({'id': i, 'op': x['op'], 'path': x['path'], 'restoredSha256': h, 'bytes': n,
                                'equal': h == x['sha256'] and n == x['bytes']})
        os.unlink(to)
        if h != x['sha256']:
            print(f'pilot restore of {i} differs', file=sys.stderr)
            sys.exit(3)
    os.makedirs(os.path.join(T, 'verify'), exist_ok=True)
    SM.write_json(os.path.join(T, 'verify', 'pilot-restores.json'), rec)
    eng('verify', PLAN, '--log', LOG, '--deep', '--out', os.path.join(T, 'verify', 'pilot-verify.json'))
elif a.stage == 'batch':
    plan_ok()
    if not a.groups:
        sys.exit(2)
    apply('--only', *a.groups)
elif a.stage == 'verify':
    plan_ok()
    eng('verify', PLAN, '--log', LOG, '--deep', '--out', os.path.join(T, 'verify', 'verify-deep.json'))
    eng('check', PLAN, '--log', LOG, '--out', os.path.join(T, 'verify', 'dry-run-2.json'))
    d2 = SM.load_json(os.path.join(T, 'verify', 'dry-run-2.json'))
    pending = [x for x in d2['actions'] if x['state'] == 'pending']
    if pending:
        print(f'dry run 2: {len(pending)} action(s) still pending: not idempotent / incomplete', file=sys.stderr)
        sys.exit(3)
    eng('report', PLAN, '--log', LOG, '--out', os.path.join(T, 'ledger', 'REPORT.json'))
elif a.stage == 'after':
    out = os.path.join(T, 'measure', 'after')
    if os.path.isdir(out):
        shutil.rmtree(out)
    r = subprocess.run(['/bin/bash', os.path.join(HERE, 'measure.sh'), out])
    sys.exit(r.returncode)
else:
    sys.exit(2)
