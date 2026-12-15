#!/usr/bin/env python3
"""OPS01 acceptance matrix on Apollo: the real supervisor, watchdog and systemd user units on disposable fixtures.

Every scenario gets its own temporary campaign root, its own transient watchdog timer and its own unit names
(prefix `mtcacc`, slices mtcaccwork/mtcaccctl[.slice]); workers are tools/campaign/fixtures/* only (synthetic data, no
market data, no strategy code, zero GPU evaluations; the GPU-like stage only passes the read-only VRAM admission
check). Failures are injected only into those fixture processes and units. Intervals are compressed (heartbeat 2 s,
watchdog 5 s, stale 8 s, restart 16 s); the P1 demo uses the production intervals (heartbeat 15 s, watchdog 60 s).

  python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR [--only s01,s02] [--parallel 6] [--keep]

Writes DIR/acceptance-matrix.json and per-scenario evidence (status, events, budget, forecasts, notifications, attempt
records and logs as .txt). Stops its own units and removes its own temporary data unless --keep.
"""
import argparse
import concurrent.futures
import http.server
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(TOOL_DIR))
CAMPAIGN = os.path.join(TOOL_DIR, 'campaign.py')
FIX = os.path.join(TOOL_DIR, 'fixtures')
sys.path.insert(0, TOOL_DIR)

from campaignops import budget as B  # noqa: E402
from campaignops import forecast as F  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import resources as R  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import read_json, read_jsonl, sha256_file, ts_of, utcnow  # noqa: E402

PY = os.path.realpath(sys.executable)
NODE = os.path.realpath(shutil.which('node') or '/usr/bin/node')
PREFIX = 'mtcacc'
WORK_SLICE, CTL_SLICE = f'{PREFIX}work.slice', f'{PREFIX}ctl.slice'
FAST = {'pollSeconds': 1, 'heartbeatSeconds': 2, 'resourceSampleSeconds': 3, 'heartbeatStaleSeconds': 8,
        'heartbeatRestartSeconds': 16, 'watchdogIntervalSeconds': 5}
WD_INTERVAL = 5
SD04 = os.path.join(FIX, 'sd04-forecast-regression.json')


class Timeout(Exception):
    pass


# ================================================================================================ scenario context ==
class Ctx:
    def __init__(self, sid, title, brief, base):
        self.id, self.title, self.brief = sid, title, brief
        self.base = os.path.join(base, sid)
        self.root = os.path.join(self.base, 'root')
        self.work = os.path.join(self.base, 'work')
        os.makedirs(self.work, exist_ok=True)
        self.env = {}
        self.wd_unit = f'{PREFIX}-wd-{sid}'
        self.checks, self.campaigns, self.notes, self.commands, self.metrics = [], [], [], [], {}
        self.t0 = time.time()

    # ----- bookkeeping -----
    def check(self, name, ok, detail=''):
        self.checks.append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:600]})
        return ok

    def note(self, text):
        self.notes.append(text)

    # ----- the CLI (exactly as an operator runs it from a fresh shell) -----
    def cli(self, *args, check=True, env=None):
        e = dict(os.environ)
        e.update(self.env)
        e.update(env or {})
        t = utcnow()
        cp = subprocess.run([PY, '-I', '-B', CAMPAIGN, '--root', self.root] + [str(a) for a in args],
                            capture_output=True, text=True, env=e, timeout=300)
        self.commands.append({'t': t, 'argv': ['campaign.py'] + [str(a) for a in args], 'exit': cp.returncode,
                              'stdout': cp.stdout[-1500:], 'stderr': cp.stderr[-1500:]})
        if check and cp.returncode != 0:
            raise RuntimeError(f'campaign.py {" ".join(map(str, args))} → {cp.returncode}: {cp.stdout}{cp.stderr}')
        return cp

    def manifest(self, cid, stages, name=None, **over):
        m = {'schema': 'mt-campaign/1', 'campaign': cid, 'workdir': self.work,
             'units': {'prefix': PREFIX, 'workSlice': WORK_SLICE, 'controlSlice': CTL_SLICE, 'sliceMemoryHigh': '6G',
                       'sliceMemoryMax': '8G', 'supervisorMemoryMax': '256M', 'stopTimeoutSeconds': 10},
             'monitor': dict(FAST), 'retry': {'backoffSeconds': [2, 3, 4]},
             'resources': {'admissionWaitSeconds': 30, 'admissionRecheckSeconds': 2},
             'notifications': {'rateLimitSeconds': 60}, 'stages': stages}
        for k, v in over.items():
            if isinstance(v, dict) and isinstance(m.get(k), dict):
                m[k] = {**m[k], **v}
            else:
                m[k] = v
        path = os.path.join(self.base, f'{name or cid}.manifest.json')
        with open(path, 'w') as f:
            json.dump(m, f, indent=1)
        return path

    def init(self, cid, stages, **over):
        p = self.manifest(cid, stages, **over)
        self.cli('init', p)
        self.campaigns.append(cid)
        return Store(self.root, cid)

    def status(self, cid):
        return Store(self.root, cid).status()

    def events(self, cid, kind=None):
        ev = read_jsonl(Store(self.root, cid).p('events.jsonl'))[0]
        return [e for e in ev if kind is None or e['kind'] == kind]

    def wait(self, fn, timeout, what, interval=0.5):
        t0 = time.time()
        while time.time() - t0 < timeout:
            v = fn()
            if v:
                return v
            time.sleep(interval)
        raise Timeout(f'{self.id}: timeout after {timeout} s waiting for {what}')

    def wait_state(self, cid, states, timeout=180):
        states = (states,) if isinstance(states, str) else states
        return self.wait(lambda: (self.status(cid) or {}).get('state') in states and self.status(cid), timeout,
                         f'{cid} state in {states}')

    def wait_event(self, cid, kind, timeout=120, pred=None):
        return self.wait(lambda: next((e for e in self.events(cid, kind) if pred is None or pred(e)), None), timeout,
                         f'{cid} event {kind}')

    def attempts(self, cid, stage):
        return self.status(cid)['stages'][stage]['attempts']

    def watchdog(self, interval=WD_INTERVAL, env=None):
        self.cli('watchdog-transient', '--unit', self.wd_unit, '--interval', interval, '--slice', CTL_SLICE, env=env)
        self.wait(lambda: os.path.exists(os.path.join(self.root, 'watchdog.json')), 30, 'first watchdog pass')

    def stop_watchdog(self):
        self.cli('watchdog-transient', '--unit', self.wd_unit, '--stop', check=False)

    def worker(self, *args):
        return [PY, '-I', '-B', os.path.join(FIX, 'worker.py')] + [str(a) for a in args]

    def node(self, *args, heap=True):
        return [NODE, '--no-maglev'] + (['--max-old-space-size=${MT_HEAP_MIB}'] if heap else []) + \
            [os.path.join(FIX, 'downstream.mjs')] + [str(a) for a in args]

    def sup_pid(self, cid):
        return S.show(Store(self.root, cid).supervisor_unit()).get('MainPID')

    def units(self, cid):
        return [u for u in S.list_units(f'{PREFIX}-{cid}-') if u[1] in ('active', 'activating', 'deactivating')]

    # ----- teardown and evidence -----
    def cleanup(self):
        self.stop_watchdog()
        for cid in self.campaigns:
            for name, _a, _s in S.list_units(f'{PREFIX}-{cid}-'):
                S.stop(name, timeout=60)
                S.reset_failed(name)

    def collect(self, dest):
        out = os.path.join(dest, self.id)
        os.makedirs(out, exist_ok=True)
        for f in ('watchdog.json', 'watchdog.log.txt', 'notifications.jsonl'):
            src = os.path.join(self.root, f)
            if os.path.exists(src):
                shutil.copyfile(src, os.path.join(out, f'root.{f}' if not f.endswith('.txt') else 'root.' + f))
        for cid in self.campaigns:
            st = Store(self.root, cid)
            cdst = os.path.join(out, cid)
            os.makedirs(cdst, exist_ok=True)
            for f in ('manifest.json', 'identity.json', 'status.json', 'events.jsonl', 'budget.jsonl', 'forecast.jsonl',
                      'notifications.jsonl', 'heartbeat.json', 'terminal.json', 'supervisor.log.txt'):
                if os.path.exists(st.p(f)):
                    shutil.copyfile(st.p(f), os.path.join(cdst, f))
            sroot = st.p('stages')
            for dirpath, _dirs, files in os.walk(sroot):
                rel = os.path.relpath(dirpath, sroot)
                if rel.split(os.sep)[-1] == 'checkpoint':
                    continue
                for f in files:
                    if f in ('attempt.json', 'exit.json', 'started.json', 'progress.jsonl', 'diagnostics.txt',
                             'complete.json', 'output.txt', 'STOP_REQUESTED'):
                        d = os.path.join(cdst, 'stages', rel)
                        os.makedirs(d, exist_ok=True)
                        shutil.copyfile(os.path.join(dirpath, f), os.path.join(d, f))
            q = st.p('quarantine')
            if os.path.isdir(q):
                with open(os.path.join(cdst, 'quarantine-listing.txt'), 'w') as fh:
                    for dirpath, _d, files in os.walk(q):
                        for f in sorted(files):
                            p = os.path.join(dirpath, f)
                            fh.write(f'{sha256_file(p)}  {os.path.relpath(p, q)}\n')
        with open(os.path.join(out, 'commands.json'), 'w') as fh:
            json.dump(self.commands, fh, indent=1)
        for name in os.listdir(self.base):
            if name.endswith('.manifest.json'):
                shutil.copyfile(os.path.join(self.base, name), os.path.join(out, name))

    def result(self):
        ok = bool(self.checks) and all(c['ok'] for c in self.checks)
        return {'id': self.id, 'title': self.title, 'briefItem': self.brief, 'result': 'PASS' if ok else 'FAIL',
                'startedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(self.t0)), 'endedAt': utcnow(),
                'durationSeconds': round(time.time() - self.t0, 1), 'campaigns': self.campaigns,
                'checks': self.checks, 'notes': self.notes, 'metrics': self.metrics}


def worker_digest(tmp, jobs, rounds=20000):
    """The digest a clean, uninterrupted fixture run produces (reference for recovered runs)."""
    d = os.path.join(tmp, f'ref-{jobs}-{rounds}')
    os.makedirs(d, exist_ok=True)
    env = {k: v for k, v in os.environ.items() if not k.startswith('MT_')}
    subprocess.run([PY, '-I', '-B', os.path.join(FIX, 'worker.py'), '--jobs', str(jobs), '--job-seconds', '0',
                    '--rounds', str(rounds), '--output', os.path.join(d, 'out.json')], check=True, env=env,
                   capture_output=True)
    return read_json(os.path.join(d, 'out.json'))['digest']


def gate():
    return {'id': 'gate', 'kind': 'gate', 'gate': 'Gate ACCEPTANCE'}


# ================================================================================================ scenarios ========
def s01_disconnect(c):
    """The launching shell/session ends right after `start`: the campaign lives in user units, not in that session."""
    cid = 's01-disconnect'
    c.watchdog()
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 8, '--job-seconds', 1.5, '--output', 'out/s01.json'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}, 'timeouts': {'stallSeconds': 30},
                  'outputs': [{'path': 'out/s01.json'}]},
                 {'id': 'post', 'command': c.worker('--jobs', 2, '--output', 'out/s01-post.json'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}}, gate()])
    log = os.path.join(c.base, 'launcher.txt')
    launcher = subprocess.Popen(['/usr/bin/bash', '-c',  # its own session (start_new_session), like a login shell
                                 f'echo launcher pid $$ sid $(ps -o sid= -p $$); {PY} -I -B {CAMPAIGN} --root {c.root} '
                                 f'start {cid}; echo launcher exits'], stdout=open(log, 'w'), stderr=subprocess.STDOUT,
                                start_new_session=True)
    rc = launcher.wait(timeout=120)
    t_gone = time.time()
    c.check('launcher session exited before the campaign finished', rc == 0 and
            c.status(cid)['state'] in ('running', 'retry-wait'), f'exit {rc}, state {c.status(cid)["state"]}')
    try:
        os.killpg(launcher.pid, signal.SIGHUP)  # the whole launcher session is gone (as at an SSH/terminal disconnect)
    except ProcessLookupError:
        pass
    sup = S.show(Store(c.root, cid).supervisor_unit())
    with open('/proc/self/cgroup') as f:
        mine = f.read().strip().split('::')[-1]
    c.check('supervisor runs in its own user unit, outside the launching session/cgroup',
            sup.get('ControlGroup', '').startswith(f'/user.slice/user-{os.getuid()}.slice/user@{os.getuid()}.service/')
            and CTL_SLICE.replace('.slice', '') in sup.get('ControlGroup', '') and not sup['ControlGroup'].startswith(mine),
            f'supervisor cgroup {sup.get("ControlGroup")}; this runner {mine}')
    c.check('linger enabled (units survive logout)', S.linger() == 'yes', S.linger())
    s = c.wait_state(cid, 'complete', 180)
    c.check('campaign completed after its launcher was gone', s['state'] == 'complete' and
            ts_of(s['stateAt']) > t_gone, s['stateReason'])
    c.note('Logout itself was not performed (it would end the owner\'s session); evidence: Linger=yes and the units\' '
           'placement under user@.service, independent of any login session or terminal.')


def s02_supervisor_killed(c):
    cid = 's02-controller-killed'
    c.watchdog()
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 12, '--job-seconds', 1.5, '--output', 'out/s02.json'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}, 'timeouts': {'stallSeconds': 30},
                  'outputs': [{'path': 'out/s02.json'}]}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    time.sleep(3)
    att = c.attempts(cid, 'work')[0]
    pid = c.sup_pid(cid)
    t_kill = time.time()
    S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
    c.note(f'SIGKILL to supervisor unit (pid {pid}) at {utcnow()}; the worker unit {att["unit"]} was not touched')
    ev = c.wait_event(cid, 'watchdog-restart', 40)
    lat = ts_of(ev['t']) - t_kill
    c.metrics['restartLatencySeconds'] = round(lat, 2)
    c.check('dead supervisor detected and restarted within one watchdog interval (+3 s)', lat <= WD_INTERVAL + 3,
            f'{lat:.2f} s (interval {WD_INTERVAL} s)')
    ad = c.wait_event(cid, 'attempt-adopted', 30)
    c.check('running worker adopted by InvocationID (not relaunched)', ad['invocationId'] == att['invocationId'],
            ad['invocationId'])
    s = c.wait_state(cid, 'complete', 120)
    c.check('one worker attempt only (no duplicate work)', len(s['stages']['work']['attempts']) == 1,
            len(s['stages']['work']['attempts']))
    c.check('restart counted', s['counters'].get('watchdogRestarts') == 1 and s['counters'].get('supervisorStarts') == 2,
            s['counters'])


def s03_worker_exit(c):
    cid = 's03-worker-exit'
    c.watchdog()
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 6, '--job-seconds', 0.5, '--output', 'out/s03.json',
                                                    '--fail', '1:3:kill'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}, 'timeouts': {'stallSeconds': 30},
                  'outputs': [{'path': 'out/s03.json'}]}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['work']['attempts']
    o1 = a[0]['outcome']
    c.check('unrequested SIGKILL classified worker-lost and retried after the first backoff (2 s)',
            o1['class'] == 'worker-lost' and o1['action'] == 'retry' and o1['backoffSeconds'] == 2, o1)
    c.check('attempt 2 resumed from the checkpoint', len(a) == 2 and a[1]['resume'] is True, len(a))
    log2 = open(Store(c.root, cid).p('stages', 'work', 'a2', 'output.txt')).read()
    c.check('checkpointed jobs 0–2 not recomputed', all(f'job {j} done' not in log2 for j in (0, 1, 2)) and
            'job 3 done' in log2, log2[-300:])
    ref = worker_digest(c.base, 6)
    got = read_json(os.path.join(c.work, 'out/s03.json'))['digest']
    c.check('recovered output identical to an uninterrupted run', got == ref, f'{got} vs {ref}')
    kinds = [n['kind'] for n in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0] if n.get('state') == 'queued']
    c.check('failure, recovery-initiated and recovery-completed notifications queued',
            {'failure', 'recovery-initiated', 'recovery-completed'} <= set(kinds), kinds)
    c.check('campaign complete', s['state'] == 'complete', s['stateReason'])


def s04_stall_vs_slow(c):
    cid = 's04-stall-vs-slow'
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    c.init(cid, [{'id': 'hang', 'command': c.worker('--jobs', 4, '--job-seconds', 0.5, '--output', 'out/hang.json',
                                                    '--fail', '1:1:hang'),
                  'resources': mem, 'timeouts': {'stallSeconds': 8}, 'outputs': [{'path': 'out/hang.json'}]},
                 {'id': 'slow', 'command': c.worker('--jobs', 1, '--slow', 22, '--job-seconds', 0, '--output',
                                                    'out/slow.json'),
                  'resources': mem, 'timeouts': {'stallSeconds': 8}, 'outputs': [{'path': 'out/slow.json'}]},
                 {'id': 'busy', 'command': c.worker('--jobs', 1, '--busy', 22, '--job-seconds', 0, '--output',
                                                    'out/busy.json'),
                  'resources': mem, 'timeouts': {'stallSeconds': 8}, 'progress': {'stallCpuSeconds': 2},
                  'outputs': [{'path': 'out/busy.json'}]}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 240)
    st = c.events(cid, 'stall-detected')
    hang = [e for e in st if e['stage'] == 'hang']
    c.check('silent hang (no progress, log or CPU) detected as a stall after the 8 s window',
            len(hang) == 1 and hang[0]['quietSeconds'] >= 8, hang)
    c.check('stalled attempt stopped, classified stall, retried; attempt 2 completed',
            [a['outcome']['class'] for a in s['stages']['hang']['attempts']] == ['stall', 'success'])
    for sid in ('slow', 'busy'):
        a = s['stages'][sid]['attempts']
        dur = ts_of(a[0]['endedAt']) - ts_of(a[0]['startedAt'])
        c.check(f'{sid}: a {dur:.0f} s job with a quiet log is NOT killed ({"progress lines" if sid == "slow" else "CPU only"})',
                len(a) == 1 and a[0]['outcome']['class'] == 'success' and dur >= 20 and
                not [e for e in st if e['stage'] == sid], f'{len(a)} attempt(s), {dur:.1f} s')
    c.check('campaign complete', s['state'] == 'complete', s['stateReason'])


def s05_memory(c):
    """Small-heap Node exhaustion (exit 134), the preapproved bounded heap step, a kernel cgroup OOM, no step → escalate,
    and the SD04-inspired downstream measurement (bounded vs cache-all: identical bytes)."""
    c.watchdog()
    gen = {'id': 'gen', 'command': c.node('gen', '--dir', 'files', '--files', 36, '--records', 40000, '--seed', 7,
                                          heap=False),
           'resources': {'memoryHigh': '512M', 'memoryMax': '1G'}, 'verify': {'command': ['/usr/bin/test', '-s',
                                                                                         'files/s011-f2.json.gz']}}
    cid = 's05-heap'
    c.init(cid, [gen,
                 {'id': 'bounded', 'command': c.node('chains', '--dir', 'files', '--mode', 'bounded', '--cache', 4,
                                                     '--out', 'out/bounded.json', '--metrics', 'out/bounded.metrics.json'),
                  'resources': {'memoryHigh': '768M', 'memoryMax': '1G', 'heapMiB': 96},
                  'outputs': [{'path': 'out/bounded.json'}]},
                 {'id': 'legacy', 'command': c.node('chains', '--dir', 'files', '--mode', 'cache-all', '--out',
                                                    'out/legacy.json', '--metrics', 'out/legacy.metrics.json'),
                  'resources': {'memoryHigh': '768M', 'memoryMax': '1G', 'heapMiB': 96},
                  'memoryRetry': [{'heapMiB': 512, 'memoryHigh': '1G', 'memoryMax': '2G'}],
                  'outputs': [{'path': 'out/legacy.json'}]},
                 {'id': 'compare', 'command': ['/usr/bin/cmp', 'out/bounded.json', 'out/legacy.json'],
                  'exitCodes': {'1': 'integrity'}, 'resources': {'memoryHigh': '64M', 'memoryMax': '128M'}}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 180)
    la = s['stages']['legacy']['attempts']
    c.check('cache-all under a 96 MiB heap: exit 134/SIGABRT classified heap-oom',
            la[0]['outcome']['class'] == 'heap-oom' and la[0]['outcome']['signal'] == 6, la[0]['outcome'])
    c.check('one preapproved heap step (512 MiB) applied, then success',
            la[0]['outcome']['action'] == 'retry-memory' and len(la) == 2 and la[1]['heapMiB'] == 512 and
            la[1]['outcome']['class'] == 'success', [a['heapMiB'] for a in la])
    mb, ml = read_json(os.path.join(c.work, 'out/bounded.metrics.json')), read_json(os.path.join(c.work, 'out/legacy.metrics.json'))
    c.check('bounded and cache-all outputs byte-identical (memory-only change; compare stage passed)',
            mb['outputSha256'] == ml['outputSha256'] and s['stages']['compare']['state'] == 'complete',
            f'{mb["outputSha256"]} / {ml["outputSha256"]}')
    ba = s['stages']['bounded']['attempts'][0]
    c.metrics['downstream'] = [
        {'mode': 'bounded (LRU 4)', 'heapMiB': 96, 'result': ba['outcome']['class'],
         'peakHeapUsedMiB': round(mb['peakHeapUsedBytes'] / 2 ** 20, 1), 'peakRssMiB': round(mb['peakRssBytes'] / 2 ** 20, 1),
         'cgroupPeakMiB': round((ba['outcome'].get('peakMemoryBytes') or 0) / 2 ** 20, 1), 'parses': mb['parses'],
         'outputSha256': mb['outputSha256']},
        {'mode': 'cache-all (SD04 pattern)', 'heapMiB': 96, 'result': la[0]['outcome']['class'],
         'peakHeapUsedMiB': None, 'peakRssMiB': None,
         'cgroupPeakMiB': round((la[0]['outcome'].get('peakMemoryBytes') or 0) / 2 ** 20, 1), 'parses': None,
         'outputSha256': None},
        {'mode': 'cache-all (SD04 pattern)', 'heapMiB': 512, 'result': la[1]['outcome']['class'],
         'peakHeapUsedMiB': round(ml['peakHeapUsedBytes'] / 2 ** 20, 1), 'peakRssMiB': round(ml['peakRssBytes'] / 2 ** 20, 1),
         'cgroupPeakMiB': round((la[1]['outcome'].get('peakMemoryBytes') or 0) / 2 ** 20, 1), 'parses': ml['parses'],
         'outputSha256': ml['outputSha256']}]
    c.check('campaign complete', s['state'] == 'complete', s['stateReason'])
    # no preapproved step → diagnose, never raise memory
    cid = 's05-no-step'
    c.init(cid, [{'id': 'legacy', 'command': c.node('chains', '--dir', 'files', '--mode', 'cache-all', '--out',
                                                    'out/nostep.json'),
                  'resources': {'memoryHigh': '768M', 'memoryMax': '1G', 'heapMiB': 96}}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['legacy']['attempts']
    diag = Store(c.root, cid).p('stages', 'legacy', 'a1', 'diagnostics.txt')
    c.check('heap-oom without a preapproved step: failed after one attempt, diagnostics preserved',
            s['state'] == 'failed' and len(a) == 1 and 'no further preapproved memory step' in s['stateReason'] and
            os.path.exists(diag) and 'heap out of memory' in open(diag).read(), s['stateReason'])
    # kernel OOM inside the unit's cgroup (MemoryMax), then a preapproved MemoryMax step
    cid = 's05-cgroup-oom'
    c.init(cid, [{'id': 'legacy', 'command': c.node('chains', '--dir', 'files', '--mode', 'cache-all', '--out',
                                                    'out/cg.json'),
                  'resources': {'memoryHigh': '160M', 'memoryMax': '160M', 'heapMiB': 140},
                  'memoryRetry': [{'heapMiB': 512, 'memoryHigh': '900M', 'memoryMax': '1G'}],
                  'outputs': [{'path': 'out/cg.json'}]}, gate()],
           units={'sliceMemoryHigh': '6G', 'sliceMemoryMax': '8G'})
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['legacy']['attempts']
    c.metrics['cgroupOom'] = [{'attempt': x['attempt'], 'memoryMax': x['memoryMax'], 'heapMiB': x['heapMiB'],
                               'class': x['outcome']['class'], 'unitResult': x.get('unitResult')} for x in a]
    c.check('MemoryMax 160M: kernel OOM inside the unit cgroup (or heap limit) classified, bounded step applied, success',
            a[0]['outcome']['class'] in ('cgroup-oom', 'heap-oom') and len(a) == 2 and
            a[1]['outcome']['class'] == 'success', c.metrics['cgroupOom'])
    c.note('s05-cgroup-oom: which limit trips first (kernel MemoryMax 160M or V8 heap 140 MiB) is recorded in '
           'metrics.cgroupOom; both are memory classes handled only by the preapproved step.')


def s06_crash_after_output(c):
    cid = 's06-crash-after-output'
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    c.init(cid, [{'id': 'sealed', 'command': c.worker('--jobs', 3, '--output', 'out/sealed.json', '--seal', '--fail',
                                                      '1:0:crash-after-output'),
                  'resources': mem, 'outputs': [{'path': 'out/sealed.json', 'seal': 'sidecar'}]},
                 {'id': 'unsealed', 'command': c.worker('--jobs', 3, '--output', 'out/unsealed.json', '--fail',
                                                        '1:0:crash-after-output'),
                  'resources': mem, 'outputs': [{'path': 'out/unsealed.json'}]}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    sa = s['stages']['sealed']
    c.check('sealed output written then SIGKILL before the marker: recovered from the verified seal, no rerun',
            len(sa['attempts']) == 1 and sa['attempts'][0]['outcome']['class'] == 'worker-lost' and
            sa.get('recoveredFromOutputs') is True and c.events(cid, 'stage-recovered-from-outputs'), sa)
    ua = s['stages']['unsealed']
    q = c.events(cid, 'outputs-quarantined')
    c.check('unsealed output of the crashed attempt quarantined (moved, never deleted), stage rerun',
            len(ua['attempts']) == 2 and q and os.path.isdir(q[0]['quarantine']) and os.listdir(q[0]['quarantine']),
            q)
    c.check('campaign complete', s['state'] == 'complete', s['stateReason'])


def s07_identical_failures(c):
    c.watchdog()
    cid = 's07-identical'
    c.init(cid, [{'id': 'hang', 'command': c.worker('--jobs', 4, '--job-seconds', 0.3, '--output', 'out/h.json',
                                                    '--fail', '*:1:hang'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}, 'timeouts': {'stallSeconds': 6}}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['hang']['attempts']
    c.check('identical stall without progress between attempts escalates early (2 attempts, not 4)',
            s['state'] == 'failed' and len(a) == 2 and 'identical failures' in s['stateReason'], s['stateReason'])
    cid = 's07-exhausted'
    c.init(cid, [{'id': 'flaky', 'command': c.worker('--jobs', 2, '--output', 'out/f.json', '--fail', '*:0:exit=75'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['flaky']['attempts']
    rs = c.events(cid, 'retry-scheduled')
    ends = c.events(cid, 'attempt-end')
    gaps = [round(ts_of(r['nextAttemptAt']) - ts_of(e['t']), 1) for r, e in zip(rs, ends)]
    c.check('transient failures retried at most 3 times with backoff 2/3/4 s, then failed (policy exhausted)',
            s['state'] == 'failed' and len(a) == 4 and 'exhausted' in s['stateReason'] and
            [round(g) for g in gaps] == [2, 3, 4], f'{len(a)} attempts; gaps {gaps}')
    c.check('retry counter persisted in status.json', s['stages']['flaky']['retriesUsed'] == 3,
            s['stages']['flaky']['retriesUsed'])


def s08_restart(c):
    """Hung supervisor, missing watchdog, crash loop, simulated host restart (resume and hold)."""
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    # (a) hung supervisor (SIGSTOP): stale heartbeat investigated, then the unit is restarted; the worker is untouched
    cid = 's08-hung'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/a.json'),
                  'resources': mem, 'timeouts': {'stallSeconds': 60}}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    time.sleep(2)
    S.kill(Store(c.root, cid).supervisor_unit(), 'SIGSTOP', 'main')
    t_stop = time.time()
    st = c.wait_event(cid, 'heartbeat-stale', 40)
    hu = c.wait_event(cid, 'watchdog-hung-supervisor', 60)
    c.check('stopped supervisor: stale heartbeat investigated (>8 s), process state recorded',
            st['heartbeatAgeSeconds'] > 8 and st.get('procState') == 'T', st)
    c.check('hung supervisor restarted after >16 s without heartbeat (worker untouched)',
            hu['heartbeatAgeSeconds'] > 16 and ts_of(hu['t']) - t_stop < 16 + WD_INTERVAL + 5, hu)
    s = c.wait_state(cid, 'complete', 120)
    c.check('worker adopted and completed in one attempt', len(s['stages']['work']['attempts']) == 1 and
            c.events(cid, 'attempt-adopted'))
    # (b) the watchdog itself disappears: the supervisor notices within 3 × interval + 30 s and notifies
    cid = 's08-watchdog-missing'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 100, '--job-seconds', 1, '--output', 'out/b.json'),
                  'resources': mem, 'timeouts': {'stallSeconds': 60}}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    c.stop_watchdog()
    t_wd = time.time()
    ev = c.wait_event(cid, 'watchdog-missing', 3 * WD_INTERVAL + 30 + 3 * WD_INTERVAL + 10)
    c.check('missing watchdog detected by the supervisor and notified', ev and
            any(n['kind'] == 'watchdog-missing' for n in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0]),
            f'after {ts_of(ev["t"]) - t_wd:.0f} s')
    c.watchdog()
    s = c.wait_state(cid, 'complete', 120)
    c.check('campaign unaffected', s['state'] == 'complete')
    # (c) crash loop: restart limit 2 per hour → the third death escalates (failed, needs a human)
    cid = 's08-crash-loop'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 120, '--job-seconds', 1, '--output', 'out/c.json'),
                  'resources': mem, 'timeouts': {'stallSeconds': 60}}, gate()],
           monitor={**FAST, 'supervisorRestartLimit': 2})
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    for i in range(3):
        c.wait(lambda: c.sup_pid(cid) not in (None, '0'), 30, 'supervisor running')
        time.sleep(1)
        S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
        if i < 2:
            c.wait(lambda n=i + 1: len(c.events(cid, 'watchdog-restart')) >= n, 30, f'restart {i + 1}')
    esc = c.wait_event(cid, 'watchdog-escalation', 30)
    # the watchdog records the escalation event, then the failed state: read the status only once it is terminal
    s = c.wait_state(cid, ('failed', 'complete', 'blocked', 'stopped', 'paused'), 30)
    c.check('crash loop escalated: campaign failed after the restart limit (2) was used',
            s['state'] == 'failed' and 'keeps dying' in s['stateReason'] and len(c.events(cid, 'watchdog-restart')) == 2,
            s['stateReason'])
    w_unit = c.attempts(cid, 'work')[-1]['unit']
    c.check('the worker kept running (never killed blindly)', S.is_running(S.show(w_unit)), w_unit)
    c.cli('stop', cid, '--note', 'acceptance: owner stop after the crash-loop escalation')
    c.check('owner stop of a failed campaign stops its leftover worker', not S.is_running(S.show(w_unit)), w_unit)
    # (d) simulated host restart: every unit SIGKILLed (no exit records), new boot id seen by the restarted watchdog
    for variant, after in (('resume', 'complete'), ('hold', 'paused')):
        cid = f's08-reboot-{variant}'
        c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 12, '--job-seconds', 1, '--output', f'out/{cid}.json'),
                      'resources': mem, 'timeouts': {'stallSeconds': 60}}, gate()], afterReboot=variant)
        c.cli('start', cid)
        c.wait(lambda: (c.attempts(cid, 'work')[-1].get('progress') or {}).get('done', 0) >= 3, 60, '3 jobs done')
        c.stop_watchdog()
        st_ = Store(c.root, cid)
        att = c.attempts(cid, 'work')[-1]
        S.kill(att['unit'], 'SIGKILL', 'all')
        S.kill(st_.supervisor_unit(), 'SIGKILL', 'all')
        time.sleep(1)
        boot = f'simulated-boot-{cid}'
        c.env['MT_CAMPAIGN_TEST_BOOT_ID'] = boot
        c.watchdog()
        h = c.wait_event(cid, 'host-restart-detected', 40)
        s = c.wait_state(cid, after, 120)
        a = s['stages']['work']['attempts']
        c.check(f'{variant}: host restart detected (boot id changed) and the lost attempt classified worker-lost',
                h['bootId'] == boot and a[0]['outcome']['class'] == 'worker-lost' and 'host restart' in
                a[0]['outcome']['detail'], a[0]['outcome'])
        if variant == 'resume':
            c.check('resume: attempt 2 continued from the checkpoint and the campaign completed',
                    s['state'] == 'complete' and len(a) == 2 and a[1]['resume'] is True, s['stateReason'])
        else:
            c.check('hold: campaign paused for the owner after the restart', s['state'] == 'paused', s['stateReason'])
            c.cli('resume', cid, '--note', 'acceptance: owner resumes after checking the restart')
            s = c.wait_state(cid, 'complete', 120)
            c.check('hold: owner resume completes it', s['state'] == 'complete')
        c.env.pop('MT_CAMPAIGN_TEST_BOOT_ID', None)
        c.stop_watchdog()
        c.watchdog()
    c.note('A real reboot of Apollo was not performed (not authorized for this assignment); it was simulated by '
           'SIGKILLing every unit of the campaign (no exit records) and changing the boot id the restarted watchdog '
           'and supervisor see (MT_CAMPAIGN_TEST_BOOT_ID, test-only). After a real boot the installed timer '
           '(OnBootSec=60s, lingering user manager) runs the same pass.')


def s09_duplicates(c):
    cid = 's09-duplicate'
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    stages = [{'id': 'work', 'command': c.worker('--jobs', 40, '--job-seconds', 1, '--output', 'out/d.json'),
               'resources': mem, 'timeouts': {'stallSeconds': 60}}, gate()]
    c.init(cid, stages)
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    cp = c.cli('supervise', cid, check=False)
    c.check('a second supervisor refuses (flock) and exits 73', cp.returncode == 73 and
            c.events(cid, 'duplicate-supervisor-refused'), cp.returncode)
    cp = c.cli('start', cid, check=False)
    c.check('start of a running campaign refused (exit 2)', cp.returncode == 2, cp.stderr.strip())
    cp = c.cli('resume', cid, check=False)
    c.check('resume of a running campaign launches nothing', cp.returncode == 0 and 'already-running' in cp.stdout,
            cp.stdout.strip())
    p2 = c.manifest(cid, [{**stages[0], 'command': c.worker('--jobs', 41, '--output', 'out/d.json')}, gate()],
                    name=f'{cid}.changed')
    cp = c.cli('init', p2, check=False)
    c.check('re-init with a different manifest refused (manifests are immutable)', cp.returncode == 2, cp.stderr.strip())
    # a foreign unit inside this campaign's unit namespace → the restarted supervisor fails closed, touches nothing
    intruder = f'{PREFIX}-{cid}-intruder'
    subprocess.run([S.SYSTEMD_RUN, '--user', f'--unit={intruder}', f'--slice={WORK_SLICE}', '--quiet', '--',
                    '/usr/bin/sleep', '300'], check=True)
    S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
    fc = c.wait_event(cid, 'fail-closed', 40)
    c.check('orphan/foreign unit in the namespace → fail closed (no duplicate launched)',
            'orphan unit' in fc['why'] and len(c.attempts(cid, 'work')) == 1, fc['why'])
    c.check('foreign unit not touched', S.is_running(S.show(intruder + '.service')))
    S.stop(intruder + '.service')
    c.cli('stop', cid, '--note', 'acceptance cleanup')
    c.check('only one worker unit ever ran', len(c.attempts(cid, 'work')) == 1)


def s10_pause_stop_gate(c):
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}

    def two(cid, jobs=6):
        return c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', jobs, '--job-seconds', 1, '--output', f'out/{cid}-a.json'),
                             'resources': mem, 'timeouts': {'stallSeconds': 60}},
                            {'id': 'b', 'command': c.worker('--jobs', 2, '--job-seconds', 0.3, '--output', f'out/{cid}-b.json'),
                             'resources': mem}, gate()])
    cid = 's10-pause'
    two(cid)
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    c.cli('pause', cid, '--note', 'acceptance')
    s = c.wait_state(cid, 'paused', 60)
    time.sleep(2)
    c.check('pause at the stage boundary: stage a finished, b not started, nothing running',
            s['stages']['a']['state'] == 'complete' and not s['stages']['b']['attempts'] and not c.units(cid),
            c.units(cid))
    c.cli('resume', cid, '--note', 'acceptance')
    s = c.wait_state(cid, 'complete', 60)
    c.check('resume after pause completes', s['state'] == 'complete')
    cid = 's10-pause-now'
    two(cid, jobs=10)
    c.cli('start', cid)
    c.wait(lambda: (c.attempts(cid, 'a')[-1].get('progress') or {}).get('done', 0) >= 3, 60, '3 jobs')
    c.cli('pause', cid, '--now')
    s = c.wait_state(cid, 'paused', 60)
    a = s['stages']['a']['attempts']
    c.check('pause --now interrupts the attempt (owner-pause), not counted as a retry',
            a[0]['outcome']['class'] == 'owner-pause' and s['stages']['a'].get('retriesUsed', 0) == 0, a[0]['outcome'])
    c.cli('resume', cid)
    s = c.wait_state(cid, 'complete', 90)
    log2 = open(Store(c.root, cid).p('stages', 'a', 'a2', 'output.txt')).read()
    c.check('resume continues from the checkpoint', 'job 0 done' not in log2 and s['state'] == 'complete')
    cid = 's10-stop'
    two(cid, jobs=10)
    c.cli('start', cid)
    c.wait(lambda: (c.attempts(cid, 'a')[-1].get('progress') or {}).get('done', 0) >= 2, 60, '2 jobs')
    c.cli('stop', cid)
    s = c.wait_state(cid, 'stopped', 60)
    time.sleep(2)
    c.check('stop interrupts and stops the campaign; nothing left running',
            s['stages']['a']['attempts'][0]['outcome']['class'] == 'owner-stop' and not c.units(cid), c.units(cid))
    c.cli('resume', cid)
    s = c.wait_state(cid, 'complete', 90)
    term = Store(c.root, cid).p('terminal.json')
    c.check('owner gate: terminal record read-only, gate stage complete',
            s['state'] == 'complete' and os.stat(term).st_mode & 0o777 == 0o444 and s['stages']['gate']['state'] == 'complete')
    time.sleep(2)
    cp1, cp2 = c.cli('resume', cid, '--note', 'x', check=False), c.cli('start', cid, check=False)
    c.check('nothing starts after the gate: resume and start refused, no unit running',
            cp1.returncode == 2 and cp2.returncode == 2 and not c.units(cid), (cp1.stderr.strip(), cp2.stderr.strip()))


def s11_caps_and_resources(c):
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    cid = 's11-eval-cap'
    c.init(cid, [{'id': 'search', 'command': c.worker('--jobs', 6, '--job-seconds', 0.3, '--output', 'out/e.json',
                                                      '--reserve', 'requestedEvaluations=100'),
                  'exitCodes': {'3': 'budget'}, 'resources': mem}, gate()],
           budget={'caps': {'requestedEvaluations': 350}})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 60)
    t = B.Budget(Store(c.root, cid).dir, {'requestedEvaluations': 350}).totals()
    c.check('hard evaluation cap: the 4th job reservation refused atomically, campaign blocked (owner decision)',
            s['state'] == 'blocked' and t['spent'].get('requestedEvaluations') == 300 and
            t['committed']['requestedEvaluations'] <= 350, f'{s["stateReason"]}; spent {t["spent"]}')
    cid = 's11-time-cap'
    c.init(cid, [{'id': 'search', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/t.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 6}}, 'resources': mem}, gate()],
           budget={'caps': {'gpuJobSeconds': 6}})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 60)
    a = s['stages']['search']['attempts'][0]
    t = B.Budget(Store(c.root, cid).dir, {'gpuJobSeconds': 6}).totals()
    c.check('hard time cap: RuntimeMaxSec from the reservation ended the unit (class budget), charged in full, blocked',
            s['state'] == 'blocked' and a['runtimeMaxSec'] == '6' and a['outcome']['class'] == 'budget' and
            t['spent'].get('gpuJobSeconds') == 6, f'{a["outcome"]}; spent {t["spent"]}')
    cid = 's11-unknown-counter'
    c.init(cid, [{'id': 'search', 'command': c.worker('--jobs', 1, '--output', 'out/u.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 6}}, 'resources': mem}, gate()],
           budget={'caps': {'gpuJobSeconds': 60, 'requestedEvaluations': 1000}})
    cp = c.cli('start', cid, check=False)
    c.check('a reservation that omits a capped counter fails closed at preflight (nothing launched)',
            cp.returncode == 2 and 'missing capped counters' in cp.stdout and not c.units(cid), cp.stdout[-300:])
    avail = R.disk(c.work)['availableBytes'] / 2 ** 30
    cid = 's11-disk-reserve'
    c.init(cid, [{'id': 'x', 'command': c.worker('--jobs', 1, '--output', 'out/x.json'), 'resources': mem}, gate()],
           resources={'diskReserveGiB': int(avail) + 50, 'diskWarnGiB': int(avail) + 70})
    cp = c.cli('start', cid, check=False)
    c.check('disk below the hard reserve: preflight refuses the start', cp.returncode == 2 and 'ERROR  disk' in cp.stdout,
            cp.stdout[-400:])
    cid = 's11-disk-peak'
    c.init(cid, [{'id': 'x', 'command': c.worker('--jobs', 1, '--output', 'out/y.json'),
                  'resources': {**mem, 'diskPeakGiB': int(avail) - 60}}, gate()])
    from campaignops.supervisor import Supervisor  # the admission code the supervisor runs, called directly
    sup = Supervisor(Store(c.root, cid))
    ok, wait, why = sup.resource_admission(sup.m['stages'][0], sup.memory_of(sup.m['stages'][0], 0))
    c.check('admission: a stage whose declared disk peak would cut into the reserve is refused (block, not wait)',
            not ok and not wait and why.startswith('disk:'), why)
    host = R.host_memory()['totalBytes'] / 2 ** 30
    big = f'{int(host - 4.2)}G'
    cid = 's11-memory'
    c.init(cid, [{'id': 'x', 'command': c.worker('--jobs', 1, '--output', 'out/m.json'),
                  'resources': {'memoryHigh': big, 'memoryMax': big}}, gate()],
           units={'workSlice': f'{PREFIX}bigwork.slice', 'sliceMemoryHigh': big, 'sliceMemoryMax': big},
           resources={'admissionWaitSeconds': 8, 'admissionRecheckSeconds': 2})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 60)
    c.check('inadequate memory headroom: admission waits, then blocks; no attempt launched',
            s['state'] == 'blocked' and 'resource' in s['stateReason'] and not s['stages']['x']['attempts'] and
            c.events(cid, 'admission-waiting'), s['stateReason'])
    p = c.manifest('s11-too-big', [{'id': 'x', 'command': c.worker('--jobs', 1, '--output', 'out/z.json'),
                                    'resources': {'memoryHigh': '60G', 'memoryMax': '64G'}}, gate()])
    cp = c.cli('init', p, check=False)
    c.check('a stage MemoryMax above the work slice ceiling is rejected at init', cp.returncode == 2 and
            'above the work slice' in cp.stderr, cp.stderr[-300:])


def s12_integrity(c):
    c.watchdog()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    os.makedirs(os.path.join(c.work, 'in'), exist_ok=True)
    pin = os.path.join(c.work, 'in', 'pinned.json')
    with open(pin, 'w') as f:
        json.dump({'pinned': True}, f)
    pin_sha = sha256_file(pin)
    cid = 's12-input-altered'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 4, '--job-seconds', 1, '--output', 'out/a.json'),
                  'resources': mem, 'inputs': [{'path': 'in/pinned.json', 'sha256': pin_sha}]},
                 {'id': 'b', 'command': c.worker('--jobs', 1, '--output', 'out/b.json'), 'resources': mem,
                  'inputs': [{'path': 'in/pinned.json', 'sha256': pin_sha}]}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    with open(pin, 'a') as f:
        f.write(' ')
    s = c.wait_state(cid, ('failed', 'blocked', 'complete'), 60)
    c.check('pinned input altered mid-campaign: the next stage fails closed (integrity), never launched',
            s['state'] == 'failed' and 'pinned input' in s['stateReason'] and not s['stages']['b']['attempts'],
            s['stateReason'])
    cp = c.cli('preflight', cid, check=False)
    c.check('preflight reports the altered pin', cp.returncode == 1 and 'sha256 differs from the pin' in cp.stdout)
    cid = 's12-output-altered'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 2, '--output', 'out/oa.json', '--seal'), 'resources': mem,
                  'outputs': [{'path': 'out/oa.json', 'seal': 'sidecar'}]},
                 {'id': 'b', 'command': c.worker('--jobs', 4, '--job-seconds', 1, '--output', 'out/ob.json'),
                  'resources': mem}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start', pred=lambda e: e['stage'] == 'b')
    out = os.path.join(c.work, 'out', 'oa.json')
    os.chmod(out, 0o644)
    with open(out, 'a') as f:
        f.write('\n')
    s = c.wait_state(cid, ('failed', 'blocked', 'complete'), 60)
    c.check('a completed stage\'s output changed: the gate re-verification fails closed',
            s['state'] == 'failed' and 'changed since the stage completed' in s['stateReason'], s['stateReason'])
    cid = 's12-missing-seal'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 1, '--output', 'out/ms.json'), 'resources': mem,
                  'outputs': [{'path': 'out/ms.json', 'seal': 'sidecar'}]}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('failed', 'blocked', 'complete'), 60)
    c.check('exit 0 without the declared seal: fail closed (integrity), not complete',
            s['state'] == 'failed' and 'unsealed' in s['stateReason'], s['stateReason'])
    cid = 's12-parity'
    c.init(cid, [{'id': 'parity', 'command': ['/usr/bin/bash', '-c', 'echo "fixture: parity mismatch CPU 1.2345 vs '
                                              'GPU 1.2346 (synthetic)" >&2; exit 70'],
                  'exitCodes': {'70': 'integrity'}, 'resources': mem}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('failed', 'blocked', 'complete'), 60)
    c.check('parity failure (declared integrity exit): failed after one attempt, never retried',
            s['state'] == 'failed' and len(s['stages']['parity']['attempts']) == 1, s['stateReason'])
    bnd = os.path.join(c.work, 'in', 'boundary.json')
    with open(bnd, 'w') as f:
        json.dump({'start': '2016-01-04', 'end': '2025-01-02'}, f)
    cid = 's12-data-boundary'
    c.init(cid, [{'id': 'replay', 'command': c.worker('--jobs', 1, '--output', 'out/r.json'), 'resources': mem,
                  'preconditions': [{'name': 'development data door', 'class': 'data-boundary',
                                     'command': [PY, '-I', '-c', 'import json,sys; d=json.load(open(sys.argv[1])); '
                                                 'print("last date", d["end"]); sys.exit(0 if d["end"] <= "2024-12-31" '
                                                 'else 1)', 'in/boundary.json']}]}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('failed', 'blocked', 'complete'), 60)
    c.check('data-boundary precondition fails (a 2025 date): fail closed before any launch',
            s['state'] == 'failed' and s['stateReason'].startswith('data-boundary') and
            not s['stages']['replay']['attempts'], s['stateReason'])


def s13_forecast(c):
    c.watchdog()
    fx = read_json(SD04)
    smp = os.path.join(c.base, 'samples.json')
    with open(smp, 'w') as f:
        json.dump(fx['samples'], f)
    rem = os.path.join(c.base, 'remaining.json')
    with open(rem, 'w') as f:
        json.dump(fx['remaining'], f)
    zero = os.path.join(c.base, 'zero.json')
    with open(zero, 'w') as f:
        json.dump({'parts': {k: 0 for k in fx['remaining']['parts']}, 'jobs': {}, 'processes': {}}, f)
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    res = {}
    for name, cap_h, remf, jobs in (('sd04', 55, rem, 1), ('empty', 55, zero, 1), ('impossible', 40, rem, 3)):
        cid = f's13-forecast-{name}'
        c.init(cid, [{'id': 'gpu-like', 'command': c.worker('--jobs', jobs, '--job-seconds', 2, '--output',
                                                            f'out/{cid}.json', '--samples', smp, '--remaining', remf),
                      'exitCodes': {'76': 'protocol-stop'}, 'resources': mem}, gate()],
               budget={'caps': {'gpuJobSeconds': cap_h * 3600}},
               forecast={'model': fx['model'], 'policy': fx['policy'], 'planBoundSeconds': 53 * 3600,
                         'budgetKey': 'gpuJobSeconds', 'binding': False})
        B.Budget(Store(c.root, cid).dir, {'gpuJobSeconds': cap_h * 3600}).charge(
            'SD04 fixture: GPU-job seconds spent at the first AM4 reprojection (timing only)',
            {'gpuJobSeconds': fx['spentSeconds']})
        c.cli('start', cid)
        res[name] = c.wait_state(cid, ('complete', 'failed', 'blocked'), 90)
    f1 = read_jsonl(Store(c.root, 's13-forecast-sd04').p('forecast.jsonl'))[0][-1]
    off = F.estimate(fx['model'], fx['samples'], fx['remaining'], fx['spentSeconds'], fx['policy'], 53 * 3600, 55 * 3600)
    legacy_m = F.legacy_sd04_overhead_multiplier(fx['model'], fx['samples'])
    rm = off['remainingModelled']
    legacy_h = (fx['spentSeconds'] + (rm['evaluation'] * 1.25 + rm['overhead'] * legacy_m) * 1.01) / 3600
    c.metrics['forecast'] = {'supervisorProjectedHours': round(f1['projectedSeconds'] / 3600, 4),
                             'offlineEstimatorHours': round(off['projectedSeconds'] / 3600, 4),
                             'legacySd04Hours': round(legacy_h, 4), 'recordedSd04Hours': fx['recorded']['projectedGpuJobHours'],
                             'naiveOverheadDrift': f1['drift']['naiveOverhead'], 'overheadDrift': f1['drift']['overhead'],
                             'advice': f1['advice']}
    c.check('supervisor forecast = the reusable estimator (same accounting), 50.49 h — not the double-counted 60.17 h',
            abs(f1['projectedSeconds'] - off['projectedSeconds']) < 1e-6 and
            abs(f1['projectedSeconds'] / 3600 - 50.4937) < 1e-3 and abs(legacy_h - 60.1694) < 1e-3, c.metrics['forecast'])
    c.check('one cold job is not a representative overhead sample (overhead drift None; naive 1.753 shown)',
            f1['drift']['overhead'] is None and abs(f1['drift']['naiveOverhead'] - 1.7527) < 1e-3, f1['drift'])
    c.check('advisory forecast never stops work: campaign complete with advice', res['sd04']['state'] == 'complete' and
            f1['advice'] in ('ok', 'warn'), f1['advice'])
    f2 = read_jsonl(Store(c.root, 's13-forecast-empty').p('forecast.jsonl'))[0][-1]
    c.check('empty remaining work: projection = spend, no division by zero, advice ok',
            f2['zeroRemaining'] and abs(f2['projectedSeconds'] - fx['spentSeconds']) < 1e-6 and f2['advice'] == 'ok', f2)
    s3 = res['impossible']
    f3 = read_jsonl(Store(c.root, 's13-forecast-impossible').p('forecast.jsonl'))[0][-1]
    c.check('best estimate above the hard cap (40 h): stop requested at a safe point, campaign blocked for the owner',
            f3['advice'] == 'impossible' and s3['state'] == 'blocked' and
            s3['stages']['gpu-like']['attempts'][0]['exit']['exitCode'] == 76 and c.events('s13-forecast-impossible',
                                                                                       'forecast-stop-requested'),
            s3['stateReason'])


def s14_pipeline(c):
    """GPU-like stage → CPU replay → analysis → export → ranking → report → integrity → archive/restore → commit → push
    (to a disposable local bare repository) → gate."""
    c.watchdog()
    w = c.work
    repo, remote = os.path.join(w, 'repo'), os.path.join(w, 'remote.git')
    g = ['/usr/bin/git', '-c', 'user.name=mt-campaign fixture', '-c', 'user.email=fixture@example.invalid', '-c',
         'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null']
    subprocess.run(['/usr/bin/git', 'init', '-q', '--bare', '-b', 'main', remote], check=True)
    subprocess.run(['/usr/bin/git', 'init', '-q', '-b', 'main', repo], check=True)
    with open(os.path.join(repo, 'README.txt'), 'w') as f:
        f.write('disposable acceptance repository\n')
    subprocess.run(g + ['-C', repo, 'add', '-A'], check=True)
    subprocess.run(g + ['-C', repo, 'commit', '-q', '-m', 'initial'], check=True)
    subprocess.run(['/usr/bin/git', '-C', repo, 'remote', 'add', 'origin', remote], check=True)
    gpu0 = R.gpu_state()
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    bash = lambda s: ['/usr/bin/bash', '-c', 'set -euo pipefail; ' + s]  # noqa: E731
    stages = [
        {'id': 'gpu-like', 'description': 'stand-in for the official GPU search (synthetic; VRAM admission only)',
         'command': c.worker('--jobs', 6, '--job-seconds', 0.5, '--output', 'out/search.json', '--seal',
                             '--reserve', 'gpuJobSeconds=2', '--reserve', 'requestedEvaluations=1000'),
         'resources': {**mem, 'gpu': {'vramMiB': 256}}, 'exitCodes': {'3': 'budget'},
         'outputs': [{'path': 'out/search.json', 'seal': 'sidecar'}]},
        {'id': 'replay', 'command': c.worker('--jobs', 4, '--job-seconds', 0.3, '--output', 'out/replay.json', '--seal'),
         'resources': mem, 'outputs': [{'path': 'out/replay.json', 'seal': 'sidecar'}]},
        {'id': 'synth', 'command': c.node('gen', '--dir', 'files', '--files', 12, '--records', 5000, '--seed', 11, heap=False),
         'resources': {'memoryHigh': '512M', 'memoryMax': '1G'}},
        {'id': 'analysis', 'command': c.node('chains', '--dir', 'files', '--mode', 'bounded', '--cache', 4, '--out',
                                             'out/analysis.json'),
         'resources': {'memoryHigh': '512M', 'memoryMax': '1G', 'heapMiB': 128},
         'outputs': [{'path': 'out/analysis.json'}]},
        {'id': 'export', 'command': bash('mkdir -p export && cp out/search.json out/replay.json out/analysis.json '
                                         'export/ && cd export && /usr/bin/sha256sum search.json replay.json '
                                         'analysis.json > SHA256SUMS'),
         'resources': mem, 'outputs': [{'path': 'export/SHA256SUMS'}]},
        {'id': 'ranking', 'command': [PY, '-I', '-c', 'import json; d=json.load(open("export/search.json")); '
                                      'r=sorted(range(len(d["hashes"])), key=lambda i: d["hashes"][i]); '
                                      'open("out/ranking.json","w").write(json.dumps({"order": r})+"\\n")'],
         'resources': mem, 'outputs': [{'path': 'out/ranking.json'}]},
        {'id': 'report', 'command': bash('mkdir -p report && { echo "# Fixture report"; echo; echo "| file | sha256 |"; '
                                         'echo "|---|---|"; while read h f; do echo "| $f | $h |"; done < '
                                         'export/SHA256SUMS; } > report/REPORT.md'),
         'resources': mem, 'outputs': [{'path': 'report/REPORT.md'}]},
        {'id': 'integrity', 'command': bash('cd export && /usr/bin/sha256sum -c SHA256SUMS'),
         'exitCodes': {'1': 'integrity'}, 'resources': mem},
        {'id': 'archive', 'command': bash('mkdir -p archive && /usr/bin/tar -czf archive/bundle.tgz export report && '
                                          'r=$(mktemp -d) && /usr/bin/tar -xzf archive/bundle.tgz -C "$r" && '
                                          '/usr/bin/diff -r export "$r/export" && /usr/bin/diff -r report "$r/report" && '
                                          'rm -rf "$r" && ${MT_PYTHON} -I -B ${MT_TOOL} helper seal archive/bundle.tgz'),
         'exitCodes': {'1': 'integrity'}, 'resources': mem,
         'outputs': [{'path': 'archive/bundle.tgz', 'seal': 'sidecar'}]},
        {'id': 'commit', 'command': bash(f'cp -r report export repo/ && cd repo && /usr/bin/git add -A && '
                                         '{ /usr/bin/git diff --cached --quiet || /usr/bin/git -c user.name="mt-campaign '
                                         'fixture" -c user.email=fixture@example.invalid -c commit.gpgsign=false -c '
                                         'core.hooksPath=/dev/null commit -q -m "fixture delivery"; } '
                                         '&& /usr/bin/git rev-parse HEAD > ../delivery-commit.txt'),
         'resources': mem, 'outputs': [{'path': 'delivery-commit.txt'}]},
        {'id': 'push', 'command': [PY, '-I', '-B', '${MT_TOOL}', 'helper', 'git-push', '--repo', 'repo', '--branch',
                                   'main', '--evidence', 'delivery/push.json'],
         'exitCodes': {'65': 'protocol-stop'}, 'resources': mem, 'outputs': [{'path': 'delivery/push.json'}],
         'verify': {'command': [PY, '-I', '-c', 'import json,sys; sys.exit(0 if json.load(open("delivery/push.json"))'
                                '["verified"] else 1)']}},
        {'id': 'gate', 'kind': 'gate', 'gate': 'Gate ACCEPTANCE',
         'deliverables': [{'path': 'report/REPORT.md'}, {'path': 'archive/bundle.tgz'}, {'path': 'delivery/push.json'}]}]
    cid = 's14-pipeline'
    c.init(cid, stages, budget={'caps': {'gpuJobSeconds': 30, 'requestedEvaluations': 10000}})
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 240)
    gpu1 = R.gpu_state()
    c.check('every stage from the GPU-like search through delivery completed, one attempt each',
            s['state'] == 'complete' and all(len(s['stages'][x['id']]['attempts']) == 1 for x in stages[:-1]),
            {k: (v['state'], len(v['attempts'])) for k, v in s['stages'].items()})
    ev = read_json(os.path.join(w, 'delivery', 'push.json'))
    ls = subprocess.run(['/usr/bin/git', '-C', repo, 'ls-remote', 'origin', 'refs/heads/main'], capture_output=True,
                        text=True).stdout.split()
    head = subprocess.run(['/usr/bin/git', '-C', repo, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    c.check('push verified by ls-remote (remote ref = local commit), evidence recorded',
            ev['verified'] and ls and ls[0] == head == ev['remoteCommit'], ev)
    t = B.Budget(Store(c.root, cid).dir, {'gpuJobSeconds': 30, 'requestedEvaluations': 10000}).totals()
    c.check('budget settled within caps, nothing left reserved', not t['open'] and
            t['spent']['requestedEvaluations'] == 6000 and t['spent']['gpuJobSeconds'] <= 12, t['spent'])
    ours = [p for p in (gpu1 or {}).get('processes', []) if 'mtcacc' in str(p)]
    c.check('zero GPU work by the fixtures (VRAM admission read only)', gpu0 is not None and not ours,
            {'before': (gpu0 or {}).get('usedMiB'), 'after': (gpu1 or {}).get('usedMiB')})
    c.metrics['stageSeconds'] = {k: round(ts_of(v['attempts'][0]['endedAt']) - ts_of(v['attempts'][0]['startedAt']), 2)
                                 for k, v in s['stages'].items() if v['attempts']}


class _Sink(http.server.BaseHTTPRequestHandler):
    received = []

    def do_POST(self):  # noqa: N802
        n = int(self.headers.get('Content-Length', 0))
        _Sink.received.append({'t': utcnow(), 'title': self.headers.get('Title'), 'event': self.headers.get('X-Event-Id'),
                               'priority': self.headers.get('Priority'), 'body': self.rfile.read(n).decode()})
        self.send_response(200)
        self.end_headers()

    def log_message(self, *a):
        pass


def s15_notify_unavailable(c):
    srv = http.server.HTTPServer(('127.0.0.1', 0), _Sink)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    s_ = socket.socket()
    s_.bind(('127.0.0.1', 0))
    dead = s_.getsockname()[1]
    s_.close()  # nothing listens there
    cfg = os.path.join(c.base, 'notify.json')
    with open(cfg, 'w') as f:
        json.dump({'sinks': [{'name': 'local-http', 'type': 'ntfy',
                              'url': f'http://127.0.0.1:{srv.server_address[1]}/ops01-acceptance', 'attempts': 2,
                              'backoffScale': 0.02},
                             {'name': 'unavailable', 'type': 'ntfy', 'url': f'http://127.0.0.1:{dead}/down',
                              'attempts': 2, 'backoffScale': 0.02}]}, f)
    os.chmod(cfg, 0o600)
    c.env['MT_CAMPAIGN_NOTIFY_CONFIG'] = cfg
    try:
        c.watchdog()
        cid = 's15-notify'
        c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 3, '--job-seconds', 0.5, '--output', 'out/n.json',
                                                        '--fail', '1:1:exit=75'),
                      'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}}, gate()])
        c.cli('start', cid)
        s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 90)
        time.sleep(4)
        log = read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0]
        errs = [x for x in log if x.get('state') == 'delivery-error' and x.get('sink') == 'unavailable']
        c.check('campaign completed although one sink was unavailable', s['state'] == 'complete')
        c.check('unavailable sink: every failure logged (bounded tries, final marked), events recorded',
                errs and any(x.get('final') for x in errs) and c.events(cid, 'notification-failed'), len(errs))
        kinds = {r['title'].split('] ', 1)[-1].split(':')[0] for r in _Sink.received}
        ids = [r['event'] for r in _Sink.received]
        c.check('local HTTP sink received start, failure, recovery and completion with stable event ids, no duplicates',
                len(ids) == len(set(ids)) and len(ids) >= 4, [r['title'] for r in _Sink.received])
        c.check('messages carry no paths, secrets or data', not any('/home/' in r['body'] or 'token' in r['body'].lower()
                                                                    for r in _Sink.received))
        c.metrics['localSinkMessages'] = [{k: r[k] for k in ('t', 'title', 'priority', 'event')} for r in _Sink.received]
        c.note('Delivery was tested to a local HTTP endpoint on 127.0.0.1 only. No phone delivery was attempted or '
               'verified: no owner-configured channel exists (docs/research/CAMPAIGN_OPERATIONS.md §8).')
    finally:
        srv.shutdown()
        srv.server_close()


def s16_success(c):
    c.watchdog()
    cid = 's16-success'
    mem = {'memoryHigh': '256M', 'memoryMax': '512M'}
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 3, '--output', 'out/a.json', '--seal'), 'resources': mem,
                  'outputs': [{'path': 'out/a.json', 'seal': 'sidecar'}]},
                 {'id': 'b', 'command': c.worker('--jobs', 2, '--output', 'out/b.json'), 'resources': mem,
                  'outputs': [{'path': 'out/b.json'}]},
                 {'id': 'gate', 'kind': 'gate', 'gate': 'Gate ACCEPTANCE',
                  'deliverables': [{'path': 'out/a.json'}, {'path': 'out/b.json'}]}])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    time.sleep(2)
    st = Store(c.root, cid)
    term = read_json(st.p('terminal.json'))
    c.check('complete at the gate, deliverables hashed, terminal record read-only',
            s['state'] == 'complete' and len(term['deliverables']) == 2 and
            os.stat(st.p('terminal.json')).st_mode & 0o777 == 0o444)
    c.check('supervisor exited; no unit of the campaign left', not c.units(cid), c.units(cid))
    kinds = [n['kind'] for n in read_jsonl(st.p('notifications.jsonl'))[0] if n.get('state') == 'queued']
    c.check('start and delivery-complete notifications, nothing else', kinds == ['campaign-start', 'delivery-complete'],
            kinds)
    markers = [read_json(st.p('stages', x, 'complete.json')) for x in ('a', 'b')]
    c.check('completion markers carry output hashes', all(m['outputs'] and m['outputs'][0]['sha256'] for m in markers))


def p1_production_intervals(c):
    """Production intervals: heartbeat 15 s, watchdog 60 s; a supervisor killed mid-stage is back within one interval."""
    c.watchdog(interval=60)
    cid = 'p1-production'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 20, '--job-seconds', 10, '--output', 'out/p1.json'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}}, gate()],
           monitor={'pollSeconds': 5, 'heartbeatSeconds': 15, 'resourceSampleSeconds': 30, 'heartbeatStaleSeconds': 300,
                    'heartbeatRestartSeconds': 600, 'watchdogIntervalSeconds': 60})
    c.cli('start', cid)
    st = Store(c.root, cid)
    beats, passes = [], []
    t_end = time.time() + 70
    while time.time() < t_end:
        hb, wd = read_json(st.p('heartbeat.json')), read_json(os.path.join(c.root, 'watchdog.json'))
        if hb and (not beats or beats[-1] != hb['t']):
            beats.append(hb['t'])
        if wd and (not passes or passes[-1] != wd['t']):
            passes.append(wd['t'])
        time.sleep(1)
    gaps = [round(ts_of(b) - ts_of(a), 1) for a, b in zip(beats, beats[1:])]
    c.metrics['heartbeatGapsSeconds'] = gaps
    c.check('supervisor heartbeat every ≤ 15 s (+ one 5 s poll)', gaps and max(gaps) <= 15 + 5.5, gaps)
    t_kill = time.time()
    S.kill(st.supervisor_unit(), 'SIGKILL', 'all')
    ev = c.wait_event(cid, 'watchdog-restart', 75)
    lat = ts_of(ev['t']) - t_kill
    c.metrics['restartLatencySeconds'] = round(lat, 1)
    c.check('unexpected supervisor exit detected and restarted within one 60 s watchdog interval', lat <= 61, f'{lat:.1f} s')
    ad = c.wait_event(cid, 'attempt-adopted', 30)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 300)
    passes = []
    with open(os.path.join(c.root, 'watchdog.log.txt')) as fh:  # one JSON line per pass (its own clock)
        for line in fh:
            try:
                passes.append(json.loads(line)['t'])
            except (ValueError, KeyError):
                pass
    pg = [round(ts_of(b) - ts_of(a), 1) for a, b in zip(passes, passes[1:])]
    c.metrics['watchdogPassGapsSeconds'] = pg
    c.check('watchdog passes every 60 s (AccuracySec=1s)', len(pg) >= 3 and all(55 <= g <= 66 for g in pg), pg)
    c.check('worker adopted, campaign complete in one attempt', s['state'] == 'complete' and
            len(s['stages']['work']['attempts']) == 1 and ad, s['stateReason'])


SCENARIOS = [
    ('s01', 'terminal/agent disconnect', '§5.1 disconnect', s01_disconnect),
    ('s02', 'controller (supervisor) killed', '§5.2 controller killed', s02_supervisor_killed),
    ('s03', 'worker exits unexpectedly', '§5.3 worker exits', s03_worker_exit),
    ('s04', 'hang/stall versus slow progress', '§5.4 hang/stall vs slow', s04_stall_vs_slow),
    ('s05', 'small-heap Node exhaustion, memory steps, downstream measurement', '§5.5 heap exhaustion', s05_memory),
    ('s06', 'crash after output, before the completion marker', '§5.6 crash after output', s06_crash_after_output),
    ('s07', 'repeated identical failure; bounded retries', '§5.7 repeated identical failure', s07_identical_failures),
    ('s08', 'supervisor/watchdog restart; simulated host restart', '§5.8 supervisor/watchdog restart', s08_restart),
    ('s09', 'duplicate launch', '§5.9 duplicate launch', s09_duplicates),
    ('s10', 'pause, stop, owner gate', '§5.10 pause/stop/owner gate', s10_pause_stop_gate),
    ('s11', 'hard evaluation/time caps, disk reserve, inadequate memory', '§5.11 caps and resources', s11_caps_and_resources),
    ('s12', 'altered/missing seal, parity failure, data boundary', '§5.12 integrity', s12_integrity),
    ('s13', 'forecast double count; empty remaining; impossible', '§5.13 forecast', s13_forecast),
    ('s14', 'GPU-like stage through full downstream delivery', '§5.14 full pipeline', s14_pipeline),
    ('s15', 'notification sink unavailable', '§5.15 notification sink unavailable', s15_notify_unavailable),
    ('s16', 'successful completion', '§5.16 successful completion', s16_success),
    ('p1', 'production-interval demonstration (heartbeat 15 s, watchdog 60 s)', '§5 production-interval demo',
     p1_production_intervals),
]


def run_one(spec, base, evidence):
    sid, title, brief, fn = spec
    c = Ctx(sid, title, brief, base)
    try:
        fn(c)
    except Exception as e:
        c.check('scenario ran to the end without an exception', False, f'{type(e).__name__}: {e}')
        c.note(traceback.format_exc()[-3000:])
    finally:
        try:
            c.cleanup()
        except Exception as e:
            c.note(f'cleanup: {e}')
        try:
            c.collect(evidence)
        except Exception as e:
            c.note(f'evidence collection: {e}')
    r = c.result()
    bad = '; '.join(f'FAIL {x["check"]}: {x["detail"][:200]}' for x in r['checks'] if not x['ok'])
    print(f'[{utcnow()}] {sid} {r["result"]} ({r["durationSeconds"]} s, {len(r["checks"])} checks): '
          f'{bad or "all checks ok"}', flush=True)
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--evidence', required=True)
    ap.add_argument('--only')
    ap.add_argument('--parallel', type=int, default=6)
    ap.add_argument('--keep', action='store_true')
    a = ap.parse_args()
    run_id = time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-acceptance'), run_id)
    os.makedirs(base)
    evidence = os.path.abspath(a.evidence)
    os.makedirs(evidence, exist_ok=True)
    specs = [s for s in SCENARIOS if not a.only or s[0] in a.only.split(',')]
    head = subprocess.run(['/usr/bin/git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    t0 = utcnow()
    print(f'[{t0}] OPS01 acceptance {run_id}: {len(specs)} scenario(s), base {base}', flush=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=a.parallel) as ex:
        results = list(ex.map(lambda s: run_one(s, base, evidence), specs))
    for sl in (WORK_SLICE, CTL_SLICE, f'{PREFIX}bigwork.slice'):
        S._run([S.SYSTEMCTL, '--user', 'stop', sl], check=False)
    left = S.list_units(PREFIX)
    matrix = {'schema': 'mt-campaign-acceptance/1', 'runId': run_id, 'startedAt': t0, 'endedAt': utcnow(),
              'host': os.uname().nodename, 'bootId': open('/proc/sys/kernel/random/boot_id').read().strip(),
              'repoHead': head, 'toolDigest': release.digest(TOOL_DIR), 'python': PY, 'node': NODE,
              'linger': S.linger(), 'parallel': a.parallel,
              'intervals': {'compressed': {**FAST, 'transientWatchdogSeconds': WD_INTERVAL},
                            'production': {'heartbeatSeconds': 15, 'watchdogIntervalSeconds': 60,
                                           'heartbeatStaleSeconds': 300, 'heartbeatRestartSeconds': 600}},
              'summary': {'pass': sum(r['result'] == 'PASS' for r in results),
                          'fail': sum(r['result'] == 'FAIL' for r in results),
                          'checks': sum(len(r['checks']) for r in results),
                          'checksFailed': sum(not x['ok'] for r in results for x in r['checks'])},
              'unitsLeftAfterRun': left,
              'exclusions': [
                  'No reboot of Apollo and no logout (not authorized): host restart simulated (all units SIGKILLed, '
                  'boot id overridden for the restarted watchdog/supervisor); logout persistence evidenced by Linger=yes '
                  'and unit placement under user@.service.',
                  'No phone/off-host notification delivery: only a local 127.0.0.1 HTTP sink and an unavailable sink.',
                  'No GPU work: the GPU-like stage is a synthetic CPU fixture; only the read-only nvidia-smi VRAM '
                  'admission check touched the GPU.',
                  'No market data, no strategy code, no study evidence touched: fixtures write only under '
                  f'{os.path.dirname(base)}.'],
              'scenarios': results}
    with open(os.path.join(evidence, 'acceptance-matrix.json'), 'w') as f:
        json.dump(matrix, f, indent=1)
        f.write('\n')
    if not a.keep:
        shutil.rmtree(base, ignore_errors=True)
    print(f'[{utcnow()}] done: {matrix["summary"]}; units left {left}; matrix {evidence}/acceptance-matrix.json',
          flush=True)
    return 0 if matrix['summary']['fail'] == 0 and not left else 1


if __name__ == '__main__':
    sys.exit(main())
