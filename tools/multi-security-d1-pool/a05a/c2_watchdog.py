#!/usr/bin/env python3
"""MSD1-A05A preparation C2: controlled upgrade of the D1 production watchdog to the final tested campaign-tool release
(owner decision C2). Uses only the supported mechanism (`campaign.py install-watchdog`, which installs a verified
snapshot under <root>/.tools and rewrites only this tool's two unit files) and keeps every prior snapshot.

  precheck  --old DIGEST16                 idle boundary: every production campaign idle, no attempt/launch unresolved,
                                           watchdog healthy; the prior snapshot verifies; the installed units equal
                                           unit_texts(old snapshot) byte for byte (= a rollback reproduces them exactly)
  compat    --new-tool DIR --old DIGEST16  isolated roots (copies of the production root's state): old and new tools
                                           each run a dry watchdog pass, status and storage view on every campaign;
                                           the new tool reports the same actions (idle) and reads every campaign
  rehearse  --new-tool DIR --old DIGEST16  transient watchdog timers (fixture mechanism) on isolated roots: new, then
                                           rollback to old, then new again; each passes >= 2 natural passes
  install   --new-tool DIR                 the production upgrade (install-watchdog from the new tool)
  observe   --passes N --interval S        >= N natural passes at the normal interval after the install
  verify    --digest DIGEST                installed ExecStart names the snapshot; exactly one active production timer;
                                           unit diff = the snapshot path only
  rollback  --old DIGEST16                 reinstall from the prior snapshot (used only on failure)

Writes JSON evidence to --evidence DIR. Never touches campaigns, other units or services.
"""
import argparse
import difflib
import glob
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True
ROOT = os.path.expanduser('~/.local/state/margin-trading/campaigns')
UNIT_DIR = os.path.expanduser('~/.config/systemd/user')
UNIT = 'mt-campaign-watchdog'
PY = os.path.realpath(shutil.which('python3') or sys.executable)


def now():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def run(argv, **kw):
    return subprocess.run(argv, capture_output=True, text=True, timeout=kw.pop('timeout', 300), **kw)


def tool_mod(tool_dir):
    """Import a tool copy's modules in a subprocess-free way (fresh module namespace per tool)."""
    import importlib
    for k in [k for k in sys.modules if k == 'campaignops' or k.startswith('campaignops.')]:
        del sys.modules[k]
    sys.path.insert(0, tool_dir)
    try:
        W = importlib.import_module('campaignops.watchdog')
        R = importlib.import_module('campaignops.release')
    finally:
        sys.path.remove(tool_dir)
    return W, R


def unit_files():
    out = {}
    for n in (f'{UNIT}.service', f'{UNIT}.timer'):
        p = os.path.join(UNIT_DIR, n)
        with open(p) as f:
            out[n] = f.read()
    return out


def status_json(tool, root, cid=None):
    cp = run([PY, '-I', '-B', os.path.join(tool, 'campaign.py'), '--root', root, 'status'] + ([cid, '--json'] if cid
                                                                                              else ['--json']))
    try:
        return cp.returncode, json.loads(cp.stdout)
    except ValueError:
        return cp.returncode, {'raw': (cp.stdout + cp.stderr)[-1500:]}


def campaigns(root):
    return sorted(d for d in os.listdir(root) if not d.startswith('.') and
                  os.path.exists(os.path.join(root, d, 'status.json')))


def precheck(a):
    old = os.path.join(ROOT, '.tools', a.old)
    W, R = tool_mod(old)
    res = {'t': now(), 'root': ROOT, 'oldSnapshot': old}
    res['oldSnapshotDigest'] = R.verify(old)
    res['oldSnapshotIntact'] = res['oldSnapshotDigest'].startswith(a.old)
    cur = unit_files()
    res['installedUnits'] = {k: hashlib.sha256(v.encode()).hexdigest() for k, v in cur.items()}
    env_path = next(ln.split('=', 2)[2] for ln in cur[f'{UNIT}.service'].splitlines()
                    if ln.startswith('Environment=PATH='))
    exe = next(ln for ln in cur[f'{UNIT}.service'].splitlines() if ln.startswith('ExecStart=')).split()[0][10:]
    svc, tmr = W.unit_texts(exe, os.path.join(old, 'campaign.py'), ROOT, env_path, 60)
    res['rollbackReproducesInstalledUnitsExactly'] = (svc == cur[f'{UNIT}.service'] and tmr == cur[f'{UNIT}.timer'])
    res['python'] = exe
    res['pathEnv'] = env_path
    sts = {}
    for cid in campaigns(ROOT):
        with open(os.path.join(ROOT, cid, 'status.json')) as f:
            s = json.load(f)
        open_att = [(sid, x.get('attempt'), x.get('state')) for sid, st in (s.get('stages') or {}).items()
                    for x in (st.get('attempts') or []) if x.get('state') in ('starting', 'running', 'uncertain')
                    or (x.get('endedAt') is None and x.get('startedAt'))]
        sts[cid] = {'state': s.get('state'), 'openAttempts': open_att}
    res['campaigns'] = sts
    idle = ('created', 'paused', 'stopped', 'blocked', 'failed', 'complete')
    res['idleBoundary'] = all(v['state'] in idle and not v['openAttempts'] for v in sts.values())
    with open(os.path.join(ROOT, 'watchdog.json')) as f:
        w = json.load(f)
    res['lastPass'] = {'t': w.get('t'), 'actions': w.get('actions')}
    cp = run(['systemctl', '--user', 'list-units', '--all', '--plain', '--no-legend', 'mtc*', f'{UNIT}*'])
    res['activeUnits'] = [ln.split()[:4] for ln in cp.stdout.splitlines() if ln.strip()]
    res['ok'] = res['oldSnapshotIntact'] and res['rollbackReproducesInstalledUnitsExactly'] and res['idleBoundary']
    return res


def _copy_root(dst):
    shutil.copytree(ROOT, dst, ignore=shutil.ignore_patterns('*.lock', 'watchdog.log.txt'), symlinks=True)


def compat(a):
    old = os.path.join(ROOT, '.tools', a.old)
    new = os.path.abspath(a.new_tool)
    res = {'t': now(), 'old': old, 'new': new, 'runs': {}}
    base = tempfile.mkdtemp(prefix='a05a-c2-compat-', dir=os.path.expanduser('~/.cache'))
    try:
        for label, tool in (('old', old), ('new', new)):
            r = os.path.join(base, label)
            _copy_root(r)
            env = {k: v for k, v in os.environ.items() if not k.startswith('MT_')}
            env['MT_CAMPAIGN_NOTIFY_CONFIG'] = os.path.join(base, 'no-notify.json')
            cp = run([PY, '-I', '-B', os.path.join(tool, 'campaign.py'), '--root', r, 'watchdog', '--dry-run'],
                     env=env)
            out = {'watchdogDryRun': {'exit': cp.returncode, 'stdout': cp.stdout[-1500:], 'stderr': cp.stderr[-800:]}}
            try:
                out['actions'] = json.loads(cp.stdout.strip().splitlines()[-1]).get('actions')
            except (ValueError, IndexError):
                out['actions'] = None
            for cid in campaigns(r):
                rc, s = status_json(tool, r, cid)
                out.setdefault('status', {})[cid] = {'exit': rc, 'state': s.get('state') if isinstance(s, dict) else None}
                cp2 = run([PY, '-I', '-B', os.path.join(tool, 'campaign.py'), '--root', r, 'events', cid, '-n', '3'],
                          env=env)
                out.setdefault('events', {})[cid] = cp2.returncode
            res['runs'][label] = out
        o, n = res['runs']['old'], res['runs']['new']
        res['ok'] = (o['watchdogDryRun']['exit'] == 0 and n['watchdogDryRun']['exit'] == 0 and
                     o['actions'] == n['actions'] and
                     all(v['exit'] == 0 for v in n['status'].values()) and
                     {k: v['state'] for k, v in o['status'].items()} == {k: v['state'] for k, v in n['status'].items()}
                     and all(v == 0 for v in n['events'].values()))
    finally:
        shutil.rmtree(base, ignore_errors=True)
    return res


def _transient(tool, root, unit, stop=False):
    return run([PY, '-I', '-B', os.path.join(tool, 'campaign.py'), '--root', root, 'watchdog-transient', '--unit', unit,
                '--interval', '20'] + (['--stop'] if stop else []))


def _passes(root, n, timeout):
    p = os.path.join(root, 'watchdog.json')
    seen, t0 = [], time.time()
    while time.time() - t0 < timeout and len(seen) < n:
        if os.path.exists(p):
            try:
                with open(p) as f:
                    t = json.load(f).get('t')
                if t and t not in seen:
                    seen.append(t)
            except ValueError:
                pass
        time.sleep(1)
    return seen


def rehearse(a):
    """Install → rollback → reinstall on an isolated root with transient timers (the acceptance mechanism; never the
    production unit). Proves both snapshots run passes on a copy of the production state and swap cleanly."""
    old = os.path.join(ROOT, '.tools', a.old)
    new = os.path.abspath(a.new_tool)
    res = {'t': now(), 'steps': []}
    base = tempfile.mkdtemp(prefix='a05a-c2-rehearse-', dir=os.path.expanduser('~/.cache'))
    r = os.path.join(base, 'root')
    _copy_root(r)
    unit = 'mtcacc-wd-a05a-c2'
    try:
        for label, tool in (('new', new), ('rollback-old', old), ('new-again', new)):
            cp = _transient(tool, r, unit)
            seen = _passes_after(r, 2, 90)
            cps = _transient(tool, r, unit, stop=True)
            res['steps'].append({'step': label, 'install': cp.returncode, 'passes': seen, 'stop': cps.returncode,
                                 'err': (cp.stderr + cps.stderr)[-500:]})
        res['ok'] = all(s['install'] == 0 and len(s['passes']) >= 2 and s['stop'] == 0 for s in res['steps'])
    finally:
        _transient(new, r, unit, stop=True)
        shutil.rmtree(base, ignore_errors=True)
    cp = run(['systemctl', '--user', 'list-units', '--all', '--plain', '--no-legend', f'{unit}*'])
    res['unitsLeft'] = [ln.split()[:4] for ln in cp.stdout.splitlines() if ln.strip()]
    res['ok'] = res['ok'] and not [u for u in res['unitsLeft'] if u[2] in ('active', 'activating')]
    return res


def _passes_after(root, n, timeout):
    p = os.path.join(root, 'watchdog.json')
    start = None
    if os.path.exists(p):
        try:
            with open(p) as f:
                start = json.load(f).get('t')
        except ValueError:
            pass
    return [t for t in _passes(root, n + 1, timeout) if t != start][:n]


def unit_env(texts):
    """The environment install-watchdog sees: the installed unit's own PATH (install-watchdog writes the caller's
    PATH into the unit, so the caller's shell PATH would be an unplanned unit difference)."""
    path = next(ln.split('=', 2)[2] for ln in texts[f'{UNIT}.service'].splitlines() if ln.startswith('Environment=PATH='))
    env = {k: v for k, v in os.environ.items() if not k.startswith('MT_')}
    env['PATH'] = path
    return env


def install(a):
    before = unit_files()
    old16 = next(ln for ln in before[f'{UNIT}.service'].splitlines() if ln.startswith('ExecStart=')).split(
        '/.tools/')[1][:16]
    new16 = a.digest[:16]
    cp = run([PY, '-I', '-B', os.path.join(os.path.abspath(a.new_tool), 'campaign.py'), 'install-watchdog'],
             env=unit_env(before))
    after = unit_files()
    expected = {k: v.replace(f'/.tools/{old16}/', f'/.tools/{new16}/') for k, v in before.items()}
    diff = {k: [ln for ln in difflib.unified_diff(before[k].splitlines(), after[k].splitlines(), lineterm='', n=0)
                if ln[:1] in '+-' and not ln.startswith(('+++', '---'))] for k in before}
    return {'t': now(), 'exit': cp.returncode, 'stdout': cp.stdout[-1500:], 'stderr': cp.stderr[-800:],
            'before': {k: hashlib.sha256(v.encode()).hexdigest() for k, v in before.items()},
            'after': {k: hashlib.sha256(v.encode()).hexdigest() for k, v in after.items()}, 'diff': diff,
            'oldSnapshot': old16, 'newSnapshot': new16,
            'onlyTheSnapshotPathChanged': after == expected and old16 != new16,
            'ok': cp.returncode == 0 and after == expected and old16 != new16}


def verify(a):
    after = unit_files()
    ex = next(ln for ln in after[f'{UNIT}.service'].splitlines() if ln.startswith('ExecStart='))
    snap = os.path.join(ROOT, '.tools', a.digest[:16])
    _W, R = tool_mod(snap)
    d = R.verify(snap)
    cp = run(['systemctl', '--user', 'list-timers', '--all', '--plain', '--no-legend'])
    timers = [ln for ln in cp.stdout.splitlines() if 'watchdog' in ln]
    st = run(['systemctl', '--user', 'show', f'{UNIT}.timer', '-p', 'ActiveState', '-p', 'UnitFileState'])
    res = {'t': now(), 'execStart': ex, 'snapshot': snap, 'snapshotDigest': d, 'watchdogTimers': timers,
           'timerState': st.stdout.strip().splitlines()}
    res['ok'] = (snap + '/campaign.py' in ex and d == a.digest and len(timers) == 1 and
                 'ActiveState=active' in st.stdout and 'UnitFileState=enabled' in st.stdout)
    return res


def observe(a):
    p = os.path.join(ROOT, 'watchdog.json')
    seen = _passes_after(ROOT, a.passes, a.passes * a.interval + 90)
    recs = []
    with open(p) as f:
        last = json.load(f)
    log = os.path.join(ROOT, 'watchdog.log.txt')
    tail = ''
    if os.path.exists(log):
        with open(log, 'rb') as f:
            f.seek(max(0, os.path.getsize(log) - 3000))
            tail = f.read().decode(errors='replace')
    gaps = []
    import datetime
    ts = [datetime.datetime.fromisoformat(t.replace('Z', '+00:00')).timestamp() for t in seen]
    gaps = [round(b - x, 1) for x, b in zip(ts, ts[1:])]
    recs = {'t': now(), 'passes': seen, 'gapsSeconds': gaps, 'lastPass': {'actions': last.get('actions'),
                                                                          'unit': last.get('unit')},
            'logTail': tail[-1500:]}
    recs['ok'] = len(seen) >= a.passes and all(40 <= g <= 90 for g in gaps) and \
        all(v == 'idle' for v in (last.get('actions') or {}).values())
    return recs


def rollback(a):
    old = os.path.join(ROOT, '.tools', a.old)
    before = unit_files()
    cp = run([PY, '-I', '-B', os.path.join(old, 'campaign.py'), 'install-watchdog'], env=unit_env(before))
    after = unit_files()
    return {'t': now(), 'exit': cp.returncode, 'stdout': cp.stdout[-1500:], 'stderr': cp.stderr[-800:],
            'after': {k: hashlib.sha256(v.encode()).hexdigest() for k, v in after.items()},
            'execStart': next(ln for ln in after[f'{UNIT}.service'].splitlines() if ln.startswith('ExecStart=')),
            'ok': cp.returncode == 0 and f'/.tools/{a.old}/' in after[f'{UNIT}.service']}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=('precheck', 'compat', 'rehearse', 'install', 'verify', 'observe', 'rollback'))
    ap.add_argument('--old')
    ap.add_argument('--new-tool')
    ap.add_argument('--digest')
    ap.add_argument('--passes', type=int, default=3)
    ap.add_argument('--interval', type=int, default=60)
    ap.add_argument('--evidence', required=True)
    a = ap.parse_args()
    res = globals()[a.cmd](a)
    os.makedirs(a.evidence, exist_ok=True)
    out = os.path.join(a.evidence, f'c2-{a.cmd}.json')
    k = 2
    while os.path.exists(out):
        out = os.path.join(a.evidence, f'c2-{a.cmd}.{k}.json')
        k += 1
    with open(out, 'w') as f:
        json.dump(res, f, indent=1, default=str)
        f.write('\n')
    print(json.dumps({'cmd': a.cmd, 'ok': res.get('ok'), 'evidence': out}))
    return 0 if res.get('ok') else 1


if __name__ == '__main__':
    sys.exit(main())
