#!/usr/bin/env python3
"""OPS01/OPS01A acceptance matrix on Apollo: the real supervisor, watchdog and systemd user units on disposable fixtures.

Every scenario gets its own temporary campaign root, its own transient watchdog timer and its own unit names
(prefix `mtcacc`, slices mtcaccwork/mtcaccctl[.slice]); workers are tools/campaign/fixtures/* only (synthetic data, no
market data, no strategy code, zero GPU evaluations; the GPU-like stage only passes the read-only VRAM admission
check). Failures are injected only into those fixture processes and units. Intervals are compressed (heartbeat 2 s,
watchdog 5 s, stale 8 s, restart 16 s); the P1 demo uses the production intervals (heartbeat 15 s, watchdog 60 s).

  python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR [--only s01,s02] [--parallel 6] [--keep]

Writes DIR/acceptance-matrix.json and per-scenario evidence (status, events, budget, forecasts, notifications, attempt
records and logs as .txt). Stops its own units and removes its own temporary data unless --keep.

OPS01A (policy 2.0.0) added s17–s24 (F2 checkpoints, F1 budget, F3 unsupervised workers and the first heartbeat, F4
terminal notification delivery, F5 meaningful progress, F6 runtime disk reserve, the handoff marker) and replaced s08's
"leftover worker keeps running" expectation by the stronger terminal invariant (the product safe-stops it). Stages that
continue from a checkpoint (s03, s08 reboot, s10 pause-now) declare the 2.0.0 contracts (checkpoint.verify, a progress
milestone deadline, a maximum duration); their assertions are unchanged. The test-only overrides
MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS (a supervisor that is slow to beat) and MT_CAMPAIGN_TEST_DISK_FILE (an injected
free-space metric) are used only on these temporary roots; the production reserve values (100/120 GiB) are unchanged.

OPS01B (policy 2.1.0) added s25–s28 (B1 persisted relaunch bound, B2 uncertain launches, B4 checkpoint tails, B5/B6/B7
inputs, terminal gate accounting and measured time; docs/engineering/campaign-operations-ops01b/ACCEPTANCE_MATRIX.md)
and amended s24 (amendment A2: the handoff ZIP carries SHA256SUMS/MANIFEST.tsv, and a CRC-valid ZIP with a mismatching
manifest must fail the gate). Faults are injected only through MT_CAMPAIGN_TEST_FAULTS (campaignops/faults.py), a file
on the scenario's own temporary root; every hit is a `test-fault-injected` event and is counted in the file's
.state.json (copied to the evidence).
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

from campaignops import SCHEMA  # noqa: E402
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
        m = {'schema': SCHEMA, 'campaign': cid, 'workdir': self.work,
             'units': {'prefix': PREFIX, 'workSlice': WORK_SLICE, 'controlSlice': CTL_SLICE, 'sliceMemoryHigh': '6G',
                       'sliceMemoryMax': '8G', 'supervisorMemoryMax': '256M', 'stopTimeoutSeconds': 10},
             'monitor': dict(FAST), 'retry': {'backoffSeconds': [2, 3, 4]},
             'resources': {'admissionWaitSeconds': 30, 'admissionRecheckSeconds': 2},
             'notifications': {'rateLimitSeconds': 60}, 'stages': stages,
             # policy 2.2.0: these scenarios test supervision, not storage (test_sm02.py covers the lifecycle)
             'storage': {'optOut': {'kind': 'test-fixture',
                                    'reason': 'acceptance fixture: synthetic outputs in a temporary root only'}}}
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
                      'notifications.jsonl', 'heartbeat.json', 'terminal.json', 'supervisor.log.txt',
                      'budget.witness.json', 'handoff-pending.json', 'handoff-deliveries.jsonl'):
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
        for f in ('faults.json', 'faults.json.state.json'):  # OPS01B: the injected faults and their hit counts
            if os.path.exists(os.path.join(self.base, f)):
                shutil.copyfile(os.path.join(self.base, f), os.path.join(out, f))
        for cid in self.campaigns:
            for dirpath, _dirs, files in os.walk(Store(self.root, cid).p('stages')):
                if 'checkpoint-verify.jsonl' in files:
                    rel = os.path.relpath(dirpath, Store(self.root, cid).p('stages'))
                    d = os.path.join(out, cid, 'stages', rel)
                    os.makedirs(d, exist_ok=True)
                    shutil.copyfile(os.path.join(dirpath, 'checkpoint-verify.jsonl'),
                                    os.path.join(d, 'checkpoint-verify.jsonl'))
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


def cont(c, worker_args, milestone=30, stall=30, max_s=180):
    """The policy 2.0.0 contract of a stage that continues from its own checkpoint: the fixture's checkpoint verifier,
    a progress milestone deadline and a maximum attempt duration."""
    return {'resume': 'continue', 'checkpoint': {'verify': {'command': c.worker(*worker_args, '--verify-checkpoint')}},
            'progress': {'milestoneSeconds': milestone}, 'timeouts': {'stallSeconds': stall, 'maxSeconds': max_s}}


def ledger(root, cid):
    """The campaign's budget ledger reader (the tool under test)."""
    d = Store(root, cid).dir
    if hasattr(B.Budget, 'for_campaign'):
        return B.Budget.for_campaign(d)
    m = read_json(os.path.join(d, 'manifest.json'))
    return B.Budget(d, m['budget']['caps'], m['budget'].get('warnFraction', 0.9))


def free_port():
    s_ = socket.socket()
    s_.bind(('127.0.0.1', 0))
    port = s_.getsockname()[1]
    s_.close()
    return port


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
    wa = ['--jobs', 6, '--job-seconds', 0.5, '--output', 'out/s03.json']
    c.init(cid, [{'id': 'work', 'command': c.worker(*wa, '--fail', '1:3:kill'),
                  'resources': {'memoryHigh': '256M', 'memoryMax': '512M'}, **cont(c, wa),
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
    # amendment T3 (MSD1 A05A continuation, 2026-12-21; engineering2/regressions/AMENDMENTS.md): the supervisor writes
    # the event, then queues the notification (5 ms later in the failing run): the check now waits up to 10 s for the
    # queued notification instead of reading the file once, at the event. The assertion (detected AND notified) is
    # unchanged.
    try:
        noted = bool(ev) and bool(c.wait(lambda: any(n['kind'] == 'watchdog-missing' for n in read_jsonl(
            Store(c.root, cid).p('notifications.jsonl'))[0]), 10, f'{cid} watchdog-missing notification'))
    except Timeout:
        noted = False
    c.check('missing watchdog detected by the supervisor and notified', ev and noted,
            f'after {ts_of(ev["t"]) - t_wd:.0f} s')
    c.watchdog()
    s = c.wait_state(cid, 'complete', 120)
    c.check('campaign unaffected', s['state'] == 'complete')
    # (c) crash loop: restart limit 2 per hour → the third death escalates (failed, needs a human)
    cid = 's08-crash-loop'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 120, '--job-seconds', 1, '--output', 'out/c.json'),
                  'resources': mem, 'timeouts': {'stallSeconds': 60}}, gate()],
           monitor={**FAST, 'supervisorRestartLimit': 2, 'safeStopGraceSeconds': 6})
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
    att = c.attempts(cid, 'work')[-1]
    w_unit = att['unit']
    # OPS01A (owner-approved stronger invariant, replacing "the worker kept running" and the harness's own stop): the
    # product itself brings the now-unsupervised worker to a safe stop, after verifying that it owns it
    req = c.wait_event(cid, 'safe-stop-requested', 30)
    done = c.wait_event(cid, 'safe-stop-complete', 60)
    c.check('never killed blindly: ownership (unit, InvocationID, boot id) verified before the stop request',
            req.get('ownership', {}).get('ok') is True and req.get('invocationId') == att['invocationId'], req)
    c.check('leftover worker brought to a safe stop by the product (STOP_REQUESTED → safe point), no harness stop',
            not S.is_running(S.show(w_unit)) and done.get('method') == 'safe-point' and
            not [x for x in c.commands if x['argv'][1:2] == ['stop']], done)
    a_end = c.attempts(cid, 'work')[-1]
    log = open(Store(c.root, cid).p('stages', 'work', f'a{att["attempt"]}', 'output.txt')).read()
    c.check('attempt finalized with evidence preserved (outcome recorded, log kept, campaign stays failed)',
            a_end.get('state') == 'ended' and (a_end.get('outcome') or {}).get('class') == 'safe-stopped' and
            'STOP_REQUESTED seen' in log and c.status(cid)['state'] == 'failed' and not c.status(cid).get('current'),
            a_end.get('outcome'))
    # (d) simulated host restart: every unit SIGKILLed (no exit records), new boot id seen by the restarted watchdog
    for variant, after in (('resume', 'complete'), ('hold', 'paused')):
        cid = f's08-reboot-{variant}'
        wa = ['--jobs', 12, '--job-seconds', 1, '--output', f'out/{cid}.json']
        c.init(cid, [{'id': 'work', 'command': c.worker(*wa), 'resources': mem, **cont(c, wa, stall=60)}, gate()],
               afterReboot=variant)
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
        wa = ['--jobs', jobs, '--job-seconds', 1, '--output', f'out/{cid}-a.json']
        return c.init(cid, [{'id': 'a', 'command': c.worker(*wa), 'resources': mem, **cont(c, wa, stall=60)},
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
    # RF1 (A05A preparation): only a stage that declares its GPU reserves GPU-job time (VRAM admission check only)
    c.init(cid, [{'id': 'search', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/t.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 6}}, 'resources': {**mem, 'gpu': {'vramMiB': 256}},
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}}, gate()],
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
                  'budget': {'reserve': {'gpuJobSeconds': 6}}, 'resources': {**mem, 'gpu': {'vramMiB': 256}},
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}}, gate()],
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
         'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 1800, 'maxSeconds': 120},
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


# ================================================================================================ OPS01A scenarios ==
MEM = {'memoryHigh': '256M', 'memoryMax': '512M'}


def s17_checkpoint(c):
    """F2: a continuation needs a checkpoint that verifies; a corrupt one fails closed before any attempt resumes."""
    c.watchdog()
    caps = {'caps': {'requestedEvaluations': 1000}}

    def stage(cid, fail):
        wa = ['--jobs', 6, '--job-seconds', 0.4, '--output', f'out/{cid}.json', '--reserve', 'requestedEvaluations=10']
        return {'id': 'work', 'command': c.worker(*wa, '--fail', fail), **cont(c, wa),
                'exitCodes': {'70': 'integrity', '3': 'budget'}, 'resources': MEM,
                'outputs': [{'path': f'out/{cid}.json'}]}

    def post(cid):
        return {'id': 'post', 'command': c.worker('--jobs', 1, '--output', f'out/{cid}-post.json'), 'resources': MEM}
    modes = ('identity', 'hash', 'missing', 'duplicate', 'config', 'counters', 'wipe')
    cids = ['s17-valid'] + [f's17-{m}' for m in modes]
    for cid in cids:
        fail = '1:3:kill' if cid == 's17-valid' else f'1:3:corrupt-{cid[4:]}'
        c.init(cid, [stage(cid, fail), post(cid), gate()], budget=caps)
        c.cli('start', cid)
    res = {cid: c.wait_state(cid, ('complete', 'failed', 'blocked'), 150) for cid in cids}
    s = res['s17-valid']
    a = s['stages']['work']['attempts']
    log2 = open(Store(c.root, 's17-valid').p('stages', 'work', 'a2', 'output.txt')).read() if len(a) > 1 else ''
    ref = worker_digest(c.base, 6)
    out = read_json(os.path.join(c.work, 'out/s17-valid.json')) or {}
    ver = c.events('s17-valid', 'checkpoint-verified')
    c.check('valid interrupted job: checkpoint verified by the stage verifier before the continuation, then resumed',
            len(a) == 2 and a[1]['resume'] is True and any(v.get('phase') == 'resume' for v in ver), ver)
    c.check('valid resume: no checkpointed job recomputed, output identical to an uninterrupted run',
            all(f'job {j} done' not in log2 for j in (0, 1, 2)) and out.get('digest') == ref, out.get('digest'))
    ents = ledger(c.root, 's17-valid').entries()
    res_ids = [e['id'] for e in ents if e.get('kind') == 'reserve']
    settles = [e for e in ents if e.get('kind') == 'settle']
    c.check('valid resume: exactly one reservation and one settlement per job (no duplicate work or charge)',
            len(res_ids) == 6 and len(settles) == 6 and len({e['job'] for e in settles}) == 6,
            f'{len(res_ids)} reservations, {len(settles)} settlements')
    c.check('valid resume: final checkpoint verification passed before the stage was accepted',
            any(v.get('phase') == 'final' for v in ver) and s['state'] == 'complete', s['stateReason'])
    for m in modes:
        cid = f's17-{m}'
        s = res[cid]
        a = s['stages']['work']['attempts']
        rej = c.events(cid, 'checkpoint-rejected')
        c.check(f'{m}: corrupt checkpoint → fail closed (integrity) before any continuation, no next stage, no output',
                s['state'] == 'failed' and s['stateReason'].startswith('integrity') and 'checkpoint' in s['stateReason']
                and len(a) == 1 and not s['stages']['post']['attempts'] and rej and
                not os.path.exists(os.path.join(c.work, f'out/{cid}.json')), f'{len(a)} attempt(s); {s["stateReason"]}')
    c.note('Injected corruptions (fixture only, then SIGKILL of the fixture): wrong job identity, altered result hash, '
           'missing job, duplicate job record, altered configuration hash, checkpoint charge ≠ ledger charge, and a '
           'checkpoint wiped although the first attempt reported checkpoints.')


def adapter(cid, *extra, jobs=3, evals=90, gate_evals=30, job_seconds=0.3):
    return {'id': 'search', 'command': [PY, '-I', '-B', os.path.join(FIX, 'job_adapter.py'), '--jobs', str(jobs),
                                        '--evals', str(evals), '--gate-evals', str(gate_evals), '--job-seconds',
                                        str(job_seconds), '--output', f'out/{cid}.json'] + [str(x) for x in extra],
            'exitCodes': {'3': 'budget', '70': 'integrity'}, 'resources': MEM,
            'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 120}}


def s18_budget(c):
    """F1: hard caps enforced at every job boundary through the real budget CLI; truthful, append-only accounting."""
    c.watchdog()
    E = 'requestedEvaluations'

    def caps(n):
        return {'caps': {E: n}}
    runs = {'s18-boundary': ([], 300), 's18-crash': (['--fail', '1:1:crash-before-settle'], 500),
            's18-overrun': (['--fail', '1:1:overrun=50'], 1000), 's18-cap-breach': (['--fail', '1:2:overrun=40'], 300),
            's18-malformed': (['--fail', '1:0:malformed'], 1000), 's18-missing': (['--fail', '1:0:missing'], 1000),
            's18-retry': (['--fail', '1:1:job-fail'], 1000), 's18-corrupt': ([], 1000)}
    for cid, (extra, cap) in runs.items():
        c.init(cid, [adapter(cid, *extra, job_seconds=2.0 if cid == 's18-corrupt' else 0.3), gate()], budget=caps(cap))
        c.cli('start', cid)
    # corrupt the (temporary) ledger of s18-corrupt between two jobs
    c.wait(lambda: (c.attempts('s18-corrupt', 'search') or [{}])[-1].get('progress'), 60, 's18-corrupt first job')
    lp = Store(c.root, 's18-corrupt').p('budget.jsonl')
    with open(lp, 'a') as f:
        f.write('{"kind": "reserve", "id": "garbled\n')
    corrupt_bytes = open(lp, 'rb').read()
    res = {cid: c.wait_state(cid, ('complete', 'failed', 'blocked'), 150) for cid in runs}
    t = ledger(c.root, 's18-boundary').totals()
    cp = c.cli('budget', 'reserve', 's18-boundary', '--job', 'one-more', '--amount', f'{E}=1', check=False)
    c.check('exact boundary: 3 × 90 + gate 30 = cap 300 admitted and completed; one more evaluation refused (exit 3)',
            res['s18-boundary']['state'] == 'complete' and t['spent'].get(E) == 300 and t['committed'].get(E) == 300
            and cp.returncode == 3, f'spent {t["spent"]}; extra reserve exit {cp.returncode}')
    t = ledger(c.root, 's18-crash').totals()
    ents = ledger(c.root, 's18-crash').entries()
    rec = [e for e in ents if e.get('kind') == 'reconcile']
    c.check('crash before settlement: the reservation is charged in full exactly once, never released, retry completes',
            res['s18-crash']['state'] == 'complete' and len(rec) == 1 and rec[0]['charged'] == {E: 90} and
            t['spent'].get(E) == 480 and not t['open'], f'spent {t["spent"]}; reconciles {len(rec)}')
    ents = ledger(c.root, 's18-retry').entries()
    t = ledger(c.root, 's18-retry').totals()
    c.check('a failed job is settled with what it consumed and its retry reserves again (retry cost recorded)',
            res['s18-retry']['state'] == 'complete' and t['spent'].get(E) == 390 and
            len([e for e in ents if e.get('kind') == 'reserve']) == 5, f'spent {t["spent"]}')
    st = res['s18-overrun']
    ents = ledger(c.root, 's18-overrun').entries()
    over = [e for e in ents if e.get('kind') == 'settle' and (e.get('charged') or {}).get(E) == 140]
    t = ledger(c.root, 's18-overrun').totals()
    c.check('overrun (actual 140 > reserved 90): recorded truthfully, incident opened, no further job admitted, blocked',
            st['state'] == 'blocked' and over and t.get('incidents') and 'incident' in st['stateReason'] and
            t['spent'].get(E) == 230, f'{st["stateReason"]}; spent {t["spent"]}')
    inc = [i['id'] for i in (t.get('incidents') or [])]
    for i in inc:
        c.cli('budget', 'acknowledge', 's18-overrun', '--incident', i, '--note', 'acceptance: owner reviewed the overrun')
    c.cli('resume', 's18-overrun', '--note', 'acceptance: incident acknowledged')
    s = c.wait_state('s18-overrun', ('complete', 'failed', 'blocked'), 90)
    t = ledger(c.root, 's18-overrun').totals()
    c.check('after the owner acknowledgement the campaign resumes; spend never reduced (230 + 300 = 530)',
            s['state'] == 'complete' and t['spent'].get(E) == 530 and not t.get('incidents'), t['spent'])
    st = res['s18-cap-breach']
    t = ledger(c.root, 's18-cap-breach').totals()
    c.check('valid actual beyond the cap: recorded (310 > 300), incidents (overrun, cap), gate job refused, blocked',
            st['state'] == 'blocked' and t['spent'].get(E) == 310 and
            {i['reason'] for i in t.get('incidents') or []} >= {'overrun', 'cap-exceeded'}, t.get('incidents'))
    for i in [i['id'] for i in (t.get('incidents') or [])]:
        c.cli('budget', 'acknowledge', 's18-cap-breach', '--incident', i, '--note', 'acceptance: owner reviewed')
    c.cli('resume', 's18-cap-breach', '--note', 'acceptance: acknowledged; the cap still binds')
    s = c.wait_state('s18-cap-breach', ('complete', 'failed', 'blocked'), 90)
    t = ledger(c.root, 's18-cap-breach').totals()
    c.check('an acknowledgement never creates headroom: the next reservation is refused by the cap (blocked again)',
            s['state'] == 'blocked' and 'cap' in s['stateReason'] and t['spent'].get(E) >= 310, s['stateReason'])
    st = res['s18-malformed']
    ents = ledger(c.root, 's18-malformed').entries()
    se = [e for e in ents if e.get('kind') == 'settle']
    t = ledger(c.root, 's18-malformed').totals()
    c.check('malformed telemetry ("abc"): reservation charged, recorded as malformed (not missing), incident, blocked',
            st['state'] == 'blocked' and se and se[0].get('telemetry') == 'malformed' and se[0]['charged'] == {E: 90}
            and t.get('incidents'), se[:1])
    st = res['s18-missing']
    se = [e for e in ledger(c.root, 's18-missing').entries() if e.get('kind') == 'settle']
    c.check('missing telemetry: the reservation is charged and recorded explicitly as missing; no incident; complete',
            st['state'] == 'complete' and se and se[0].get('telemetry') == 'missing' and se[0]['charged'] == {E: 90},
            se[:1])
    st = res['s18-corrupt']
    chk = c.cli('budget', 'check', 's18-corrupt', check=False)
    c.check('corrupted ledger: the next reservation fails closed (integrity), the ledger is never repaired',
            st['state'] == 'failed' and st['stateReason'].startswith('integrity') and chk.returncode == 4 and
            open(lp, 'rb').read() == corrupt_bytes, f'{st["stateReason"]}; check exit {chk.returncode}')
    # concurrent contention through the CLI: 6 processes, 30 each, cap 100 → exactly 3 admitted
    cid = 's18-contention'
    c.init(cid, [adapter(cid), gate()], budget=caps(100))
    env = dict(os.environ, **c.env)
    procs = [subprocess.Popen([PY, '-I', '-B', CAMPAIGN, '--root', c.root, 'budget', 'reserve', cid, '--job', f'race-{i}',
                               '--amount', f'{E}=30'], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
             for i in range(6)]
    codes = sorted(p.wait(timeout=60) for p in procs)
    for p in procs:
        p.stdout.close()
        p.stderr.close()
    t = ledger(c.root, cid).totals()
    c.check('concurrent contention: 6 CLI reservations of 30 against cap 100 → exactly 3 admitted, 3 refused',
            codes == [0, 0, 0, 3, 3, 3] and t['committed'].get(E) == 90, f'exits {codes}; {t["committed"]}')
    # supervisor-level stage reservation settled from the worker's usage report
    for cid, usage, want in (('s18-stage-ok', [f'{E}=80'], 'complete'), ('s18-stage-over', [f'{E}=150'], 'blocked'),
                             ('s18-stage-bad', [f'{E}=abc'], 'blocked'), ('s18-stage-none', [], 'complete')):
        args = ['--jobs', 2, '--job-seconds', 0.2, '--output', f'out/{cid}.json']
        for u in usage:
            args += ['--usage', u]
        c.init(cid, [{'id': 'work', 'command': c.worker(*args), 'budget': {'reserve': {E: 100}}, 'resources': MEM,
                      'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}},
                     {'id': 'next', 'command': c.worker('--jobs', 1, '--output', f'out/{cid}-n.json'),
                      'resources': MEM}, gate()], budget=caps(1000))
        c.cli('start', cid)
        s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
        se = [e for e in ledger(c.root, cid).entries() if e.get('kind') == 'settle']
        c.check(f'{cid}: stage reservation settled from the usage report → {want}',
                s['state'] == want and se and (want == 'complete' or not s['stages']['next']['attempts']),
                f'{s["stateReason"]}; {se[:1]}')


def s19_unsupervised(c):
    """F3: the first heartbeat, ownership-verified safe stops, pending cleanup across interruptions, critical state."""
    c.watchdog()
    # (a) a supervisor that never writes its first heartbeat
    cid = 's19-no-first-heartbeat'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 6, '--job-seconds', 1, '--output', 'out/a.json'),
                  'resources': MEM}, gate()])
    t0 = time.time()
    c.cli('start', cid, env={'MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS': '300'})
    ev1 = c.wait_event(cid, 'heartbeat-missing-initial', 45)
    ev2 = c.wait_event(cid, 'watchdog-hung-supervisor', 60)
    s = c.wait_state(cid, 'complete', 120)
    c.check('no first heartbeat: investigated after the stale threshold (8 s), never treated as healthy',
            8 <= ts_of(ev1['t']) - t0 <= 8 + WD_INTERVAL + 25, round(ts_of(ev1['t']) - t0, 1))
    c.check('no first heartbeat: the supervisor restarted after the restart threshold (16 s), campaign completed',
            ts_of(ev2['t']) - t0 >= 16 and 'initial' in ev2.get('why', '') and s['state'] == 'complete' and
            s['counters'].get('supervisorStarts') == 2, ev2)
    # (b) a legitimately slow start (4 s < stale 8 s) is not disturbed
    cid = 's19-slow-start'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 4, '--job-seconds', 1, '--output', 'out/b.json'),
                  'resources': MEM}, gate()])
    c.cli('start', cid, env={'MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS': '4'})
    s = c.wait_state(cid, 'complete', 90)
    c.check('legitimate startup (first heartbeat after 4 s): no investigation, no restart',
            not c.events(cid, 'heartbeat-missing-initial') and not c.events(cid, 'watchdog-hung-supervisor') and
            s['counters'].get('supervisorStarts') == 1, s['counters'])
    # (c) restart allowance exhausted while an owned worker runs and ignores STOP_REQUESTED; the cleanup survives a
    #     watchdog interruption in its grace period
    cid = 's19-exhausted'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 300, '--job-seconds', 1, '--output', 'out/c.json',
                                                    '--ignore-stop', '--reserve', 'requestedEvaluations=1'),
                  'exitCodes': {'3': 'budget'}, 'resources': MEM, 'timeouts': {'stallSeconds': 60}}, gate()],
           monitor={**FAST, 'supervisorRestartLimit': 1, 'safeStopGraceSeconds': 6},
           budget={'caps': {'requestedEvaluations': 100000}})
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    att = c.attempts(cid, 'work')[0]
    for i in range(2):
        c.wait(lambda: c.sup_pid(cid) not in (None, '0'), 30, 'supervisor running')
        time.sleep(1)
        S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
        if i == 0:
            c.wait(lambda: len(c.events(cid, 'watchdog-restart')) >= 1, 30, 'restart 1')
    c.wait_event(cid, 'watchdog-escalation', 30)
    req = c.wait_event(cid, 'safe-stop-requested', 30)
    c.stop_watchdog()  # the cleanup is interrupted in its grace period
    time.sleep(10)
    ss = (c.status(cid).get('safeStop') or {})
    c.check('cleanup state persisted while the watchdog is away (worker untouched meanwhile)',
            ss.get('phase') in ('grace', 'requested') and S.is_running(S.show(att['unit'])), ss.get('phase'))
    c.watchdog()
    done = c.wait_event(cid, 'safe-stop-complete', 90)
    t = ledger(c.root, cid).totals()
    c.check('worker ignoring STOP_REQUESTED: after the grace, the exact owned unit is stopped (verified end)',
            not S.is_running(S.show(att['unit'])) and done.get('method') in ('stop', 'kill') and
            req.get('ownership', {}).get('ok') is True, done)
    c.check('pending cleanup resumed after the watchdog interruption: one request, no duplicate actions',
            len(c.events(cid, 'safe-stop-requested')) == 1 and len(c.events(cid, 'safe-stop-complete')) == 1,
            [e['kind'] for e in c.events(cid) if e['kind'].startswith('safe-stop')])
    c.check('after the verified termination the in-flight reservation is charged; nothing left open',
            not t['open'] and t['spent'].get('requestedEvaluations', 0) >= 1, t['spent'])
    kinds = [n['kind'] for n in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0] if n.get('state') == 'queued']
    c.check('safe stop notified locally; campaign failed (needs a human); evidence kept',
            'blocker' in kinds and c.status(cid)['state'] == 'failed' and
            os.path.exists(Store(c.root, cid).p('stages', 'work', 'a1', 'output.txt')), kinds)
    # (d) ownership mismatch: a foreign unit holds the attempt's unit name → never touched, unresolved critical state
    cid = 's19-foreign-worker'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 60, '--job-seconds', 1, '--output', 'out/d.json'),
                  'resources': MEM}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    att = c.attempts(cid, 'work')[0]
    c.stop_watchdog()
    S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
    S.stop(att['unit'])
    S.reset_failed(att['unit'])
    subprocess.run([S.SYSTEMD_RUN, '--user', f'--unit={att["unit"]}', f'--slice={WORK_SLICE}', '--quiet', '--',
                    '/usr/bin/sleep', '600'], check=True)
    c.watchdog()
    crit = c.wait_event(cid, 'critical-unresolved', 60)
    time.sleep(2 * WD_INTERVAL)
    cp = c.cli('resume', cid, '--note', 'acceptance: should be refused', check=False)
    c.check('ownership mismatch: unresolved critical state, the foreign unit is never stopped or killed',
            S.is_running(S.show(att['unit'])) and (c.status(cid).get('critical') or {}).get('state') == 'unresolved'
            and not c.events(cid, 'safe-stop-action'), crit)
    c.check('while critical: resume refused, campaign failed (no completion, no new work)',
            cp.returncode == 2 and 'critical' in cp.stderr and c.status(cid)['state'] == 'failed', cp.stderr[-300:])
    S.stop(att['unit'])
    res = c.wait_event(cid, 'critical-resolved', 60)
    c.check('critical state resolved by the watchdog once the foreign unit is gone (owner then decides)',
            not (c.status(cid).get('critical') or {}).get('state') == 'unresolved' and res, res)
    # (e) a foreign process occupies the supervisor's unit name and never beats
    cid = 's19-foreign-supervisor'
    c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 2, '--output', 'out/e.json'), 'resources': MEM}, gate()])
    Store(c.root, cid).update(lambda x: x.update({'state': 'running', 'stateReason': 'acceptance: simulated active',
                                                  'stateAt': utcnow()}))
    sup = Store(c.root, cid).supervisor_unit()
    subprocess.run([S.SYSTEMD_RUN, '--user', f'--unit={sup}', f'--slice={CTL_SLICE}', '--quiet', '--',
                    '/usr/bin/sleep', '600'], check=True)
    crit = c.wait_event(cid, 'critical-unresolved', 60)
    c.check('no heartbeat from an unrecognized supervisor unit: investigated, never stopped (unverified ownership)',
            S.is_running(S.show(sup)) and c.events(cid, 'heartbeat-missing-initial') and
            c.status(cid)['state'] == 'failed', crit)
    S.stop(sup)
    c.wait_event(cid, 'critical-resolved', 60)


class _Sink2(http.server.BaseHTTPRequestHandler):
    # OPS01A amendment A3: each scenario uses its own subclass (_sink_class), so concurrently running scenarios (s20,
    # s21) never share `received` or `delay`; the class attributes below are only the defaults
    received = []
    delay = 0

    def do_POST(self):  # noqa: N802
        n = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(n).decode()
        if type(self).delay:
            time.sleep(type(self).delay)
        type(self).received.append({'t': utcnow(), 'path': self.path, 'title': self.headers.get('Title'),
                                'event': self.headers.get('X-Event-Id'), 'body': body})
        try:
            self.send_response(200)
            self.end_headers()
        except OSError:
            pass

    def log_message(self, *a):
        pass


def _sink_class(delay):
    return type('_Sink2Scenario', (_Sink2,), {'received': [], 'delay': delay})


def _notify_cfg(c, sinks, pass_s):
    cfg = os.path.join(c.base, 'notify.json')
    with open(cfg, 'w') as f:
        json.dump({'deliveryPassSeconds': pass_s, 'sinks': sinks}, f)
    os.chmod(cfg, 0o600)
    c.env['MT_CAMPAIGN_NOTIFY_CONFIG'] = cfg


def s20_notify_terminal(c):
    """F4: notifications queued at or after the terminal state are delivered later, bounded, once, or finally failed."""
    late, dead = free_port(), free_port()
    _notify_cfg(c, [{'name': 'late', 'type': 'ntfy', 'url': f'http://127.0.0.1:{late}/late', 'attempts': 12,
                     'backoffScale': 0.02, 'timeoutSeconds': 1},
                    {'name': 'dead', 'type': 'ntfy', 'url': f'http://127.0.0.1:{dead}/dead', 'attempts': 3,
                     'backoffScale': 0.02, 'timeoutSeconds': 1}], 3)
    Sink = _sink_class(0)
    srv = None
    try:
        c.watchdog()
        c.init('s20-complete', [{'id': 'work', 'command': c.worker('--jobs', 2, '--output', 'out/a.json'),
                                 'resources': MEM}, gate()])
        c.init('s20-critical', [{'id': 'work', 'command': c.worker('--jobs', 2, '--output', 'out/b.json', '--fail',
                                                                   '1:1:exit=1'), 'resources': MEM}, gate()])
        for cid in ('s20-complete', 's20-critical'):
            c.cli('start', cid)
        sc = c.wait_state('s20-complete', 'complete', 90)
        sf = c.wait_state('s20-critical', 'failed', 90)
        t_end = max(ts_of(sc['stateAt']), ts_of(sf['stateAt']))
        time.sleep(4)
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', late), Sink)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        t_up = time.time()

        # OPS01A amendment A5: a received message is identified by its X-Event-Id (the stable id of the queued
        # notification of that kind), not by a title substring: the ntfy Title header is ASCII (non-ASCII → '?')
        def got(cid, kind):
            want = {r['id'] for r in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0]
                    if r.get('kind') == kind and r.get('state') == 'queued'}
            return [r for r in Sink.received if r['path'] == '/late' and r['event'] in want]
        c.wait(lambda: got('s20-complete', 'delivery-complete') and got('s20-critical', 'blocker'), 90,
               'late delivery of completion and failure')

        def finals():
            out = {}
            for cid in ('s20-complete', 's20-critical'):
                for r in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0]:
                    if r.get('state') == 'delivery-error' and r.get('sink') == 'dead' and r.get('final'):
                        out.setdefault(cid, []).append(r['kind'])
            return out
        f = c.wait(lambda: (lambda x: x if 'delivery-complete' in x.get('s20-complete', []) and 'blocker' in
                            x.get('s20-critical', []) else None)(finals()), 120, 'final failures on the dead sink')
        time.sleep(3 * WD_INTERVAL)  # more passes: nothing is sent twice
        ids = [r['event'] for r in Sink.received]
        c.check('endpoint down at the finish, up afterwards: completion and critical failure delivered after the end',
                all(ts_of(r['t']) >= t_up for r in got('s20-complete', 'delivery-complete') +
                    got('s20-critical', 'blocker')) and t_up > t_end,
                [(r['title'], r['t']) for r in Sink.received])
        c.check('repeated passes deliver each logical notification once (stable event ids, no duplicates)',
                len(ids) == len(set(ids)) and len(ids) >= 4, ids)
        tries = {}
        for cid in ('s20-complete', 's20-critical'):
            for r in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0]:
                if r.get('state') == 'delivery-error' and r.get('sink') == 'dead':
                    tries[(cid, r['id'])] = tries.get((cid, r['id']), 0) + 1
        c.check('permanently unavailable endpoint: bounded tries (3) then a recorded final failure, outbox emptied',
                f and all(v == 3 for v in tries.values()) and
                not any(os.listdir(Store(c.root, x).p('outbox')) for x in ('s20-complete', 's20-critical')), tries)
        c.check('terminal campaigns stay terminal: delivery never changed a state', c.status('s20-complete')['state'] ==
                'complete' and c.status('s20-critical')['state'] == 'failed')
        c.metrics['lateSinkMessages'] = [{k: r[k] for k in ('t', 'title', 'event')} for r in Sink.received]
    finally:
        if srv:
            srv.shutdown()
            srv.server_close()


def s21_notify_slow(c):
    """F4: a slow endpoint never delays heartbeats or watchdog recovery (delivery is bounded and off the monitor path)."""
    Sink = _sink_class(30)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Sink)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        _notify_cfg(c, [{'name': 'slow', 'type': 'ntfy', 'url': f'http://127.0.0.1:{srv.server_address[1]}/slow',
                         'attempts': 3, 'backoffScale': 0.01, 'timeoutSeconds': 1.5}], 2)
        c.watchdog()
        cid = 's21-slow-sink'
        c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/s.json'),
                      'resources': MEM, 'timeouts': {'stallSeconds': 60}}, gate()])
        c.cli('start', cid)
        st = Store(c.root, cid)
        beats, t_end = [], time.time() + 20
        while time.time() < t_end:
            hb = read_json(st.p('heartbeat.json'))
            if hb and (not beats or beats[-1] != hb['t']):
                beats.append(hb['t'])
            time.sleep(0.25)
        gaps = [round(ts_of(b) - ts_of(a), 1) for a, b in zip(beats, beats[1:])]
        c.metrics['heartbeatGapsSeconds'] = gaps
        c.check('heartbeats keep their cadence (≤ 2 s + one 1 s poll + 1 s) while every delivery times out',
                gaps and max(gaps) <= 4.5, gaps)
        t_kill = time.time()
        S.kill(st.supervisor_unit(), 'SIGKILL', 'all')
        ev = c.wait_event(cid, 'watchdog-restart', 40)
        lat = ts_of(ev['t']) - t_kill
        c.metrics['restartLatencySeconds'] = round(lat, 2)
        c.check('watchdog recovery not delayed by delivery (restart ≤ interval 5 s + delivery bound 2 s + 3 s)',
                lat <= WD_INTERVAL + 2 + 3, f'{lat:.2f} s')
        s = c.wait_state(cid, 'complete', 120)
        errs = [r for r in read_jsonl(st.p('notifications.jsonl'))[0] if r.get('state') == 'delivery-error']
        c.check('slow endpoint: bounded per-request timeouts recorded as delivery errors; campaign complete',
                s['state'] == 'complete' and errs and any('timed out' in (r.get('detail') or '') for r in errs),
                len(errs))
    finally:
        Sink.delay = 0
        srv.shutdown()
        srv.server_close()


def s22_progress(c):
    """F5: only monotonic milestones are progress; CPU, logs and repeated or decreasing values are not."""
    c.watchdog()
    contract = {'progress': {'milestoneSeconds': 6, 'startupSeconds': 6, 'maxPhaseSeconds': 20},
                'timeouts': {'stallSeconds': 60, 'maxSeconds': 40}, 'retry': {'max': 0}}
    cases = {'s22-spin': ['--fail', '1:2:spin'], 's22-spam': ['--fail', '1:2:spam'],
             's22-repeat': ['--fail', '1:2:repeat'], 's22-regress': ['--fail', '1:2:regress'],
             's22-quiet-phase': ['--quiet-phase', '2:15'], 's22-healthy': []}
    for cid, extra in cases.items():
        c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 5, '--job-seconds', 0.5, '--output', f'out/{cid}.json',
                                                        *extra), 'resources': MEM, **contract}, gate()])
        c.cli('start', cid)
    res = {cid: c.wait_state(cid, ('complete', 'failed', 'blocked'), 90) for cid in cases}
    for cid in ('s22-spin', 's22-spam', 's22-repeat', 's22-regress'):
        s = res[cid]
        a = s['stages']['work']['attempts']
        dl = c.events(cid, 'progress-deadline')
        lag = None
        if dl and a:
            lag = round(ts_of(dl[0]['t']) - ts_of(dl[0].get('lastMilestoneAt') or a[0]['startedAt']), 1)
        c.check(f'{cid[4:]}: stopped by the 6 s milestone deadline (CPU/log activity is not progress)',
                dl and a and a[0]['outcome']['class'] == 'stall' and lag is not None and 6 <= lag <= 6 + 4,
                f'lag {lag}; {a[0]["outcome"] if a else None}')
        if cid in ('s22-repeat', 's22-regress'):
            c.check(f'{cid[4:]}: repeated/decreasing progress values recorded as non-monotonic, never as progress',
                    c.events(cid, 'progress-nonmonotonic'), len(c.events(cid, 'progress-nonmonotonic')))
    for cid in ('s22-quiet-phase', 's22-healthy'):
        s = res[cid]
        c.check(f'{cid[4:]}: completes in one attempt, never stopped',
                s['state'] == 'complete' and len(s['stages']['work']['attempts']) == 1 and
                not c.events(cid, 'progress-deadline') and not c.events(cid, 'stall-detected'), s['stateReason'])
    c.check('quiet bounded phase declared and honoured (15 s ≤ maxPhaseSeconds 20, above the 6 s milestone deadline)',
            c.events('s22-quiet-phase', 'phase-declared'))


def s23_disk(c):
    """F6: the 100/120 GiB reserve at stage and job/batch boundaries and during a stage (injected free-space metric)."""
    disk = os.path.join(c.base, 'disk.json')

    def setdisk(gib):
        tmp = disk + '.tmp'
        with open(tmp, 'w') as f:
            json.dump({'availableBytes': int(gib * 2 ** 30), 'note': 'OPS01A test metric (no real filesystem change)'},
                      f)
        os.replace(tmp, disk)
    setdisk(150)
    c.env['MT_CAMPAIGN_TEST_DISK_FILE'] = disk
    c.watchdog()
    # (a) warning band
    setdisk(110)
    cid = 's23-warning'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 3, '--output', 'out/w.json', '--disk-admit-peak-gib', 1),
                  'resources': MEM, 'exitCodes': {'77': 'resource'}}, gate()])
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    nk = [n for n in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0] if n.get('kind') == 'resource-warning']
    c.check('110 GiB (< 120 warning, > 100 reserve): warning notified, work continues to completion',
            s['state'] == 'complete' and nk, s['stateReason'])
    # (b) start refused below the reserve
    setdisk(90)
    cid = 's23-start-refused'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 1, '--output', 'out/r.json'), 'resources': MEM}, gate()])
    cp = c.cli('start', cid, check=False)
    c.check('90 GiB: preflight refuses the start (nothing launched)', cp.returncode == 2 and 'ERROR  disk' in cp.stdout,
            cp.stdout[-300:])
    # (c) a later stage whose declared peak would cut into the reserve is not admitted
    # OPS01A amendment A4: the preflight at `start` refuses a declared peak that does not fit at that moment (1.0.0
    # behaviour, kept), so the space shrinks to 125 GiB while stage a runs; stage b's own admission must then refuse it
    setdisk(150)
    cid = 's23-stage-refused'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 4, '--job-seconds', 1, '--output', 'out/a.json'),
                  'resources': MEM},
                 {'id': 'b', 'command': c.worker('--jobs', 2, '--output', 'out/b.json'),
                  'resources': {**MEM, 'diskPeakGiB': 30}}, gate()])
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    setdisk(125)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    c.check('stage admission: 125 GiB − declared peak 30 GiB < reserve → blocked before stage b, a completed',
            s['state'] == 'blocked' and s['stages']['a']['state'] == 'complete' and not s['stages']['b']['attempts']
            and 'disk' in s['stateReason'], s['stateReason'])
    # (d) runtime breach during a long stage: safe stop at the next job boundary, checkpoint preserved, resumable
    setdisk(150)
    cid = 's23-runtime'
    wa = ['--jobs', 30, '--job-seconds', 1, '--output', 'out/long.json', '--disk-admit-peak-gib', 1]
    c.init(cid, [{'id': 'long', 'command': c.worker(*wa), **cont(c, wa), 'resources': MEM,
                  'exitCodes': {'77': 'resource'}},
                 {'id': 'post', 'command': c.worker('--jobs', 1, '--output', 'out/p.json'), 'resources': MEM}, gate()],
           monitor={**FAST, 'safeStopGraceSeconds': 6})
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'long') or [{}])[-1].get('progress') or {}).get('done', 0) >= 3, 60, '3 jobs')
    setdisk(95)
    t_b = time.time()
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    a = s['stages']['long']['attempts']
    ck = Store(c.root, cid).checkpoint_dir('long')
    files = sorted(os.listdir(ck)) if os.path.isdir(ck) else []
    log1 = open(Store(c.root, cid).p('stages', 'long', 'a1', 'output.txt')).read()
    started_after = [ln for ln in log1.splitlines() if ln.startswith('job ') and ' done in ' in ln]
    c.check('runtime breach (95 GiB): attempt stopped at a safe point, classified resource, campaign blocked',
            s['state'] == 'blocked' and a and a[0]['outcome']['class'] == 'resource' and
            a[0]['outcome'].get('code') in (76, 77) and c.events(cid, 'disk-stop') and
            ts_of(a[0]['endedAt']) - t_b <= 3 + 2 + 6, f'{a[0]["outcome"] if a else None}')
    done_at_end = (a[0].get('progress') or {}).get('done', 0)
    c.check('no further job or stage after the breach; checkpoint preserved (one verified record per finished job)',
            not s['stages']['post']['attempts'] and len(files) == done_at_end == len(started_after) and
            done_at_end <= 30, f'{len(files)} files, done {done_at_end}')
    setdisk(150)
    c.cli('resume', cid, '--note', 'acceptance: owner freed space (test metric back to 150 GiB)')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['long']['attempts']
    log2 = open(Store(c.root, cid).p('stages', 'long', f'a{len(a)}', 'output.txt')).read()
    c.check('after the owner resume the verified checkpoint is continued (no recomputation) and the campaign completes',
            s['state'] == 'complete' and a[-1]['resume'] is True and 'job 0 done' not in log2, s['stateReason'])
    # (e) a worker that ignores the stop request is escalated by the supervisor after the grace
    setdisk(150)
    cid = 's23-escalate'
    c.init(cid, [{'id': 'long', 'command': c.worker('--jobs', 3, '--slow', 40, '--job-seconds', 0, '--output',
                                                    'out/e.json', '--ignore-stop'),
                  'resources': MEM, 'timeouts': {'stallSeconds': 60}}, gate()],
           monitor={**FAST, 'safeStopGraceSeconds': 4})
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    time.sleep(3)
    setdisk(95)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    a = s['stages']['long']['attempts']
    c.check('stop ignored: escalated to a controlled stop of the exact unit after the 4 s grace; blocked (resource)',
            s['state'] == 'blocked' and a[0]['outcome']['class'] == 'resource' and
            c.events(cid, 'safe-stop-escalated'), a[0]['outcome'])
    c.note('Free space was injected through MT_CAMPAIGN_TEST_DISK_FILE (test-only); the real filesystem was not filled '
           'and the production thresholds (reserve 100 GiB, warning 120 GiB) were used unchanged.')


def s24_handoff(c):
    """Handoff policy: a ready, verified handoff ZIP is recorded with a pending conversation-delivery marker."""
    c.watchdog()
    cid = 's24-handoff'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 2, '--output', 'out/a.json'), 'resources': MEM,
                  'outputs': [{'path': 'out/a.json'}]},
                 # OPS01B amendment A2: the handoff carries the manifest its fresh extraction is verified against (B8)
                 {'id': 'zip', 'command': [PY, '-I', '-B', MAKE_HANDOFF, '--out', 'out/handoff.zip', 'out/a.json'],
                  'resources': MEM, 'outputs': [{'path': 'out/handoff.zip'}]},
                 {'id': 'gate', 'kind': 'gate', 'gate': 'Gate ACCEPTANCE', 'deliverables': [{'path': 'out/a.json'}],
                  'handoff': {'path': 'out/handoff.zip', 'kind': 'final'}}])
    c.init('s24-bad-manifest', [
        {'id': 'a', 'command': c.worker('--jobs', 2, '--output', 'out/b.json'), 'resources': MEM,
         'outputs': [{'path': 'out/b.json'}]},
        {'id': 'zip', 'command': [PY, '-I', '-B', MAKE_HANDOFF, '--out', 'out/bad-handoff.zip', '--corrupt',
                                  'out/b.json'], 'resources': MEM, 'outputs': [{'path': 'out/bad-handoff.zip'}]},
        {'id': 'gate', 'kind': 'gate', 'gate': 'Gate ACCEPTANCE', 'deliverables': [{'path': 'out/b.json'}],
         'handoff': {'path': 'out/bad-handoff.zip', 'kind': 'final'}}])
    c.cli('start', 's24-bad-manifest')
    c.cli('start', cid)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    z = os.path.join(c.work, 'out', 'handoff.zip')
    term = read_json(Store(c.root, cid).p('terminal.json')) or {}
    h = term.get('handoff') or {}
    c.check('gate records the handoff ZIP (path, size, sha256, kind) in the read-only terminal record',
            s['state'] == 'complete' and h.get('sha256') == sha256_file(z) and h.get('bytes') == os.path.getsize(z)
            and h.get('kind') == 'final', h)
    st = c.cli('handoff', 'status', cid, check=False)
    c.check('pending conversation-delivery marker: "ready, not yet attached in the conversation"',
            st.returncode == 0 and 'not yet attached' in st.stdout, st.stdout[-300:])
    bad = c.cli('handoff', 'mark-delivered', cid, '--sha256', '0' * 64, '--note', 'x', check=False)
    ok = c.cli('handoff', 'mark-delivered', cid, '--sha256', sha256_file(z), '--note',
               'acceptance: attached in the conversation (simulated)', check=False)
    st2 = c.cli('handoff', 'status', cid, check=False)
    c.check('delivery is recorded only for the verified bytes (wrong hash refused)',
            bad.returncode == 2 and ok.returncode == 0 and 'attached in the conversation' in st2.stdout,
            (bad.stderr[-200:], st2.stdout[-200:]))
    log = read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0]
    c.check('local-only notifications (no sink configured): closed locally, outbox empty, no network',
            any(r.get('state') == 'closed' for r in log) and not os.listdir(Store(c.root, cid).p('outbox')),
            len(log))
    bad = 's24-bad-manifest'
    s = c.wait_state(bad, ('complete', 'failed', 'blocked'), 60)
    zb = os.path.join(c.work, 'out', 'bad-handoff.zip')
    import zipfile as _zf
    with _zf.ZipFile(zb) as z:
        crc_ok = z.testzip() is None
    c.check('B8: a CRC-valid ZIP whose SHA256SUMS does not match its file fails the gate (integrity) on fresh '
            'extraction; no terminal record and no handoff state', crc_ok and s['state'] == 'failed' and
            (s.get('lastFailure') or {}).get('class') == 'integrity' and 'manifest' in s['stateReason'] and
            not os.path.exists(Store(c.root, bad).p('terminal.json')) and
            not os.path.exists(Store(c.root, bad).p('handoff-pending.json')), s['stateReason'][:300])



# ======================================================================================== OPS01B (policy 2.1.0) ====
EV = 'requestedEvaluations'
MAKE_HANDOFF = os.path.join(FIX, 'make_handoff.py')


def fault_file(c):
    """The scenario's test-only fault file (MT_CAMPAIGN_TEST_FAULTS): set before any unit starts, inert until armed."""
    p = os.path.join(c.base, 'faults.json')
    c.env['MT_CAMPAIGN_TEST_FAULTS'] = p
    return p


def arm(c, *faults):
    """Append faults to the scenario's fault file (indices stay stable); returns their indices."""
    lst = c.__dict__.setdefault('fault_list', [])
    first = len(lst)
    lst.extend(faults)
    p = fault_file(c)
    with open(p + '.tmp', 'w') as f:
        json.dump({'faults': lst, 'note': 'OPS01B test-only fault injection on a temporary acceptance root'}, f,
                  indent=1)
    os.replace(p + '.tmp', p)
    c.note(f'INJECTED faults armed at {utcnow()}: {json.dumps(list(faults))}')
    return list(range(first, len(lst)))


def hits(c, i):
    st = read_json(os.path.join(c.base, 'faults.json.state.json')) or {}
    return (st.get(str(i)) or {}).get('hits', 0)


def tries(c, cid):
    return ((c.status(cid) or {}).get('watchdog') or {}).get('restartAttempts') or []


def notes_of(c, cid, kind):
    return [n for n in read_jsonl(Store(c.root, cid).p('notifications.jsonl'))[0] if n.get('kind') == kind]


def closes(c, cid, rid):
    return [e for e in ledger(c.root, cid).entries() if e.get('kind') in ('settle', 'reconcile') and e.get('id') == rid]


def s25_relaunch_bound(c):
    """B1 (INJECTED launch failures): every supervisor relaunch is persisted before systemd-run and counted."""
    fault_file(c)
    c.watchdog()
    long_worker = lambda out: c.worker('--jobs', 400, '--job-seconds', 0.5, '--output', out,  # noqa: E731
                                       '--reserve', f'{EV}=1')
    c.init('s25a-fail', [{'id': 'work', 'command': long_worker('out/a.json'), 'resources': MEM,
                          'exitCodes': {'3': 'budget'}, 'timeouts': {'stallSeconds': 120}}, gate()],
           monitor={**FAST, 'safeStopGraceSeconds': 6}, budget={'caps': {EV: 100000}})
    for cid in ('s25b-transient', 's25c-interrupted'):
        c.init(cid, [{'id': 'work', 'command': c.worker('--jobs', 90, '--job-seconds', 0.5, '--output',
                                                        f'out/{cid}.json'),
                      'resources': MEM, 'timeouts': {'stallSeconds': 60}}, gate()])
    c.init('s25d-hung', [{'id': 'work', 'command': c.worker('--jobs', 3, '--output', 'out/d.json'), 'resources': MEM},
                         gate()])
    for cid in ('s25a-fail', 's25b-transient', 's25c-interrupted'):
        c.cli('start', cid)
    # `start` waits for the first heartbeat, which a stalled supervisor never writes: started in the background, and
    # its fault is armed only after the start's own launch (the fault is for the watchdog's relaunches)
    env_d = {**os.environ, **c.env, 'MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS': '600'}
    start_d = subprocess.Popen([PY, '-I', '-B', CAMPAIGN, '--root', c.root, 'start', 's25d-hung'], env=env_d,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for cid in ('s25a-fail', 's25b-transient', 's25c-interrupted'):
        c.wait_event(cid, 'attempt-start')
    c.wait_event('s25d-hung', 'test-supervisor-stall')
    time.sleep(1)
    fa, fb, fc, fd = arm(c, {'point': 'supervisor-launch', 'action': 'fail', 'campaign': 's25a-fail', 'count': 100},
                         {'point': 'supervisor-launch', 'action': 'fail', 'campaign': 's25b-transient', 'count': 2},
                         {'point': 'watchdog-after-record', 'action': 'exit', 'campaign': 's25c-interrupted',
                          'count': 1},
                         {'point': 'supervisor-launch', 'action': 'fail', 'campaign': 's25d-hung', 'count': 100})
    att_a = c.attempts('s25a-fail', 'work')[0]
    for cid in ('s25a-fail', 's25b-transient', 's25c-interrupted'):
        S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
    c.note(f'SIGKILL to the supervisors of s25a/b/c at {utcnow()} (REAL units); worker units untouched')
    out_d, _ = start_d.communicate(timeout=120)
    c.commands.append({'t': utcnow(), 'argv': ['campaign.py', 'start', 's25d-hung'], 'exit': start_d.returncode,
                       'stdout': out_d[-1500:], 'stderr': '', 'note': 'background start (stalled supervisor)'})
    # (a) every relaunch fails: bounded at 5, escalated, the owned worker safe-stopped
    s = c.wait(lambda: (lambda x: x if (x.get('safeStop') or {}).get('phase') == 'done' else None)(
        c.status('s25a-fail')), 150, 's25a safe stop done')
    time.sleep(3 * WD_INTERVAL)  # three more passes: no sixth relaunch
    s = c.status('s25a-fail')
    t = tries(c, 's25a-fail')
    c.check('s25a: exactly 5 relaunch attempts recorded failed (with their errors) and 5 injected launch failures; no '
            'sixth relaunch', [x.get('state') for x in t] == ['failed'] * 5 and all(x.get('error') for x in t) and
            hits(c, fa) == 5, ([x.get('state') for x in t], hits(c, fa)))
    req = c.events('s25a-fail', 'safe-stop-requested')
    c.check('s25a: escalated (watchdog-escalation), blocker notified, campaign failed',
            c.events('s25a-fail', 'watchdog-escalation') and notes_of(c, 's25a-fail', 'blocker') and
            s['state'] == 'failed', s.get('stateReason'))
    c.check('s25a: safe stop requested with verified ownership and completed; the worker unit is gone; no open '
            'reservation', req and req[0]['ownership']['ok'] and c.events('s25a-fail', 'safe-stop-complete') and
            not c.units('s25a-fail') and ledger(c.root, 's25a-fail').totals()['open'] == [] and
            req[0]['invocationId'] == att_a['invocationId'], (req[:1], c.units('s25a-fail')))
    # (b) two failures, then a successful relaunch that adopts the running worker
    s = c.wait_state('s25b-transient', ('complete', 'failed', 'blocked'), 120)
    t = tries(c, 's25b-transient')
    c.check('s25b: attempts failed, failed, started; no escalation; the worker adopted; campaign complete',
            [x.get('state') for x in t] == ['failed', 'failed', 'started'] and hits(c, fb) == 2 and
            not c.events('s25b-transient', 'watchdog-escalation') and c.events('s25b-transient', 'attempt-adopted')
            and s['state'] == 'complete', ([x.get('state') for x in t], s['state']))
    # (c) the first relaunching pass dies after persisting its attempt
    s = c.wait_state('s25c-interrupted', ('complete', 'failed', 'blocked'), 120)
    t = tries(c, 's25c-interrupted')
    c.check('s25c: the pass that died after recording is counted (interrupted), the next pass relaunches (started); '
            'campaign complete', [x.get('state') for x in t] == ['interrupted', 'started'] and hits(c, fc) == 1 and
            s['state'] == 'complete', ([x.get('state') for x in t], s['state']))
    # (d) a supervisor that never beats is recognized, stopped; every relaunch fails
    s = c.wait_state('s25d-hung', ('failed',), 150)
    time.sleep(2 * WD_INTERVAL)
    t = tries(c, 's25d-hung')
    c.check('s25d: the recognized hung supervisor stopped; 5 failed relaunches (the first for the hung unit); '
            'escalated; failed; no unit left',
            c.events('s25d-hung', 'watchdog-hung-supervisor') and [x.get('state') for x in t] == ['failed'] * 5 and
            'hung' in (t[0].get('why') or '') and hits(c, fd) == 5 and c.events('s25d-hung', 'watchdog-escalation')
            and c.status('s25d-hung')['state'] == 'failed' and not c.units('s25d-hung'),
            ([x.get('state') for x in t], t[0].get('why', '')[:80] if t else None, c.units('s25d-hung')))


def s26_uncertain_launch(c):
    """B2 (INJECTED at the launch boundary): uncertain launches keep the attempt and its reservation until evidence."""
    fault_file(c)
    c.watchdog()
    st_budget = {'caps': {EV: 1000}}

    def stage(cid, *wa):
        return [{'id': 'work', 'command': c.worker(*wa), 'resources': MEM, 'budget': {'reserve': {EV: 50}},
                 'progress': {'milestoneSeconds': 60}, 'timeouts': {'stallSeconds': 120, 'maxSeconds': 600}}, gate()]
    # a worker that outlives the injected window (adoption while it runs) and one that ends inside it (s26f)
    run = lambda cid: ('--jobs', 30, '--job-seconds', 0.5, '--output', f'out/{cid}.json', '--usage', f'{EV}=40')  # noqa: E731
    short = lambda cid: ('--jobs', 4, '--job-seconds', 0.5, '--output', f'out/{cid}.json', '--usage', f'{EV}=40')  # noqa: E731
    fa, fb, fc, fd, fe, ff = arm(
        c, {'point': 'attempt-show', 'action': 'fail', 'campaign': 's26a-query', 'seconds': 6},
        {'point': 'attempt-start', 'action': 'bad-property', 'campaign': 's26b-nonstart', 'count': 1},
        {'point': 'attempt-after-start', 'action': 'timeout', 'campaign': 's26c-timeout', 'count': 1},
        {'point': 'attempt-after-start', 'action': 'exit', 'campaign': 's26d-sup-dies', 'count': 1},
        {'point': 'attempt-show', 'action': 'fail', 'campaign': 's26e-foreign', 'seconds': 20},
        {'point': 'attempt-show', 'action': 'fail', 'campaign': 's26f-ended', 'seconds': 15})
    for cid in ('s26a-query', 's26b-nonstart', 's26c-timeout', 's26d-sup-dies'):
        c.init(cid, stage(cid, *run(cid)), budget=st_budget)
    c.init('s26f-ended', stage('s26f-ended', *short('s26f-ended')), budget=st_budget)
    c.init('s26e-foreign', stage('s26e-foreign', '--jobs', 400, '--job-seconds', 0.5, '--output', 'out/e.json'),
           budget=st_budget)
    for cid in ('s26a-query', 's26b-nonstart', 's26c-timeout', 's26d-sup-dies', 's26e-foreign', 's26f-ended'):
        c.cli('start', cid)
    # (e) runs alongside: while property reads fail, the real worker is stopped and a foreign unit takes its name
    cid = 's26e-foreign'
    c.wait_event(cid, 'attempt-launch-uncertain')
    att_e = c.attempts(cid, 'work')[0]
    adir_e = Store(c.root, cid).attempt_dir('work', 1)
    c.wait(lambda: (read_json(os.path.join(adir_e, 'started.json')) or {}).get('invocationId'), 30, 'evidence')
    real_inv = read_json(os.path.join(adir_e, 'started.json'))['invocationId']
    S.stop(att_e['unit'], timeout=60)
    S.reset_failed(att_e['unit'])
    S.start(att_e['unit'], ['/usr/bin/sleep', '600'], slice_name=WORK_SLICE,
            description='OPS01B s26e FOREIGN unit under the attempt name (test)')
    foreign_inv = S.show(att_e['unit']).get('InvocationID')
    c.note(f'REAL worker {att_e["unit"]} (InvocationID {real_inv}) stopped by the harness; a FOREIGN unit '
           f'(InvocationID {foreign_inv}) started under its name at {utcnow()}')
    # (a) property reads fail for 6 s after the start
    cid = 's26a-query'
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['work']['attempts'][0]
    ev = read_json(os.path.join(Store(c.root, cid).attempt_dir('work', 1), 'started.json')) or {}
    unc = c.events(cid, 'attempt-launch-uncertain')
    ad = c.events(cid, 'attempt-adopted')
    cl = closes(c, cid, a.get('reservation'))
    c.check('s26a: the post-start property read failed (injected): attempt kept as uncertain with its launch id, then '
            'adopted from its launch evidence (InvocationID equal)', hits(c, fa) >= 1 and unc and a.get('launchId') and
            ad and ad[0]['invocationId'] == ev.get('invocationId') == a.get('invocationId') and
            ev.get('launchId') == a.get('launchId'), (len(unc), ad[:1], ev.get('invocationId')))
    c.check('s26a: the reservation stayed open while uncertain and was closed once, after the adoption, with the '
            'reported usage; campaign complete', ad and len(cl) == 1 and cl[0]['charged'] == {EV: 40} and
            ts_of(cl[0]['t']) >= ts_of(ad[0]['t']) and s['state'] == 'complete', (cl, s['state']))
    # (b) definite non-start
    cid = 's26b-nonstart'
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    a = s['stages']['work']['attempts'][0]
    adir = Store(c.root, cid).attempt_dir('work', 1)
    cl = closes(c, cid, a.get('reservation'))
    c.check('s26b: systemd refused the unit (injected bad property): no unit, no launch evidence; released at 0 '
            '(not-started); campaign failed (launch)', hits(c, fb) == 1 and not c.units(cid) and
            not os.path.exists(os.path.join(adir, 'started.json')) and len(cl) == 1 and cl[0]['charged'] == {EV: 0}
            and cl[0]['outcome'] == 'not-started' and s['state'] == 'failed' and
            (s.get('lastFailure') or {}).get('class') == 'launch' and c.events(cid, 'attempt-not-started'),
            (cl, s.get('lastFailure')))
    # (c) client timeout after a real start
    cid = 's26c-timeout'
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['work']['attempts'][0]
    cl = closes(c, cid, a.get('reservation'))
    c.check('s26c: client timeout after the start (injected) → uncertain, then adopted from evidence; complete; one '
            'settlement', hits(c, fc) == 1 and c.events(cid, 'attempt-launch-uncertain') and
            c.events(cid, 'attempt-adopted') and len(cl) == 1 and cl[0]['charged'] == {EV: 40} and
            s['state'] == 'complete', (cl, s['state']))
    # (d) the supervisor dies right after systemd-run
    cid = 's26d-sup-dies'
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['work']['attempts'][0]
    cl = closes(c, cid, a.get('reservation'))
    ad = c.events(cid, 'attempt-adopted')
    c.check('s26d: the supervisor died before identity capture (injected); the watchdog relaunched it; the attempt was '
            'adopted from its launch evidence; complete; one settlement', hits(c, fd) == 1 and
            c.events(cid, 'watchdog-restart') and ad and 'evidence' in (ad[0].get('source') or '') and
            len(s['stages']['work']['attempts']) == 1 and len(cl) == 1 and s['state'] == 'complete',
            (ad[:1], cl, s['state']))
    # (f) reads fail for 15 s while the worker finishes
    cid = 's26f-ended'
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['work']['attempts'][0]
    cl = closes(c, cid, a.get('reservation'))
    c.check('s26f: the worker ended while reads failed (injected): finalized from its exit evidence; complete; one '
            'settlement with the reported usage', hits(c, ff) >= 1 and c.events(cid, 'attempt-identity-recovered')
            and s['stages']['work']['state'] == 'complete' and s['state'] == 'complete' and len(cl) == 1 and
            cl[0]['charged'] == {EV: 40}, (cl, s['state']))
    # (e) the foreign replacement: critical, untouched, resume refused; resolved after the owner stops it
    cid = 's26e-foreign'
    c.wait_event(cid, 'critical-unresolved', 60)
    time.sleep(2 * WD_INTERVAL)
    p = S.show(att_e['unit'])
    cp = c.cli('resume', cid, '--note', 'acceptance: must be refused while critical', check=False)
    c.check('s26e: a foreign InvocationID under the attempt name → critical unresolved; the foreign unit never stopped '
            'or killed by the tool; resume refused', hits(c, fe) >= 1 and
            c.status(cid)['critical']['state'] == 'unresolved' and S.is_running(p) and
            p.get('InvocationID') == foreign_inv and not c.events(cid, 'safe-stop-action') and cp.returncode == 2,
            (p.get('ActiveState'), cp.returncode))
    S.stop(att_e['unit'], timeout=60)
    S.reset_failed(att_e['unit'])
    c.note(f'the owner (harness) stopped the foreign unit at {utcnow()}')
    c.wait_event(cid, 'critical-resolved', 60)
    time.sleep(2)
    s = c.status(cid)
    a = s['stages']['work']['attempts'][0]
    cl = closes(c, cid, a.get('reservation'))
    c.check('s26e: after the owner stopped it the critical state is resolved; the attempt finalized, its reservation '
            'charged once (in full: no usage report); campaign stays failed', s['critical']['state'] == 'resolved' and
            a.get('state') == 'ended' and len(cl) == 1 and cl[0]['charged'] == {EV: 50} and s['state'] == 'failed',
            (cl, a.get('state'), s['state']))


def s27_checkpoint_tail(c):
    """B4 (REAL units; the test deletes one checkpoint record): a lost checkpoint tail is never resumed."""
    c.watchdog()
    caps = {'caps': {EV: 1000}}
    wa = lambda cid: ['--jobs', 6, '--job-seconds', 0.5, '--output', f'out/{cid}.json', '--reserve', f'{EV}=10']  # noqa: E731

    def stage(cid):
        return {'id': 'work', 'command': c.worker(*wa(cid), '--fail', '1:3:exit=75'), **cont(c, wa(cid)),
                'exitCodes': {'70': 'integrity', '3': 'budget'}, 'resources': MEM,
                'outputs': [{'path': f'out/{cid}.json'}]}
    c.init('s27a-tail-lost', [stage('s27a-tail-lost'), gate()], budget=caps, retry={'backoffSeconds': [30, 30, 30]})
    c.init('s27b-valid', [stage('s27b-valid'), gate()], budget=caps)
    for cid in ('s27a-tail-lost', 's27b-valid'):
        c.cli('start', cid)
    cid = 's27a-tail-lost'
    c.wait(lambda: (c.status(cid)['stages']['work']['state'] == 'retry-wait'), 60, 'attempt 1 ended, retry-wait')
    ck = Store(c.root, cid).checkpoint_dir('work')
    before = sorted(os.listdir(ck))
    os.unlink(os.path.join(ck, 'job-0002.json'))
    c.note(f'TEST DAMAGE at {utcnow()}: the newest checkpoint record job-0002.json deleted during the 30 s backoff '
           f'(checkpoint before: {before})')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 90)
    led = ledger(c.root, cid)
    ents = led.entries()
    ver = read_jsonl(os.path.join(Store(c.root, cid).stage_dir('work'), 'checkpoint-verify.jsonl'))[0]
    c.check('s27a: the supervisor fails closed before attempt 2 (integrity) with the verifier\'s evidence: no attempt '
            '2, 3 reservations, spent 30',
            s['state'] == 'failed' and (s.get('lastFailure') or {}).get('class') == 'integrity' and
            len(s['stages']['work']['attempts']) == 1 and len([e for e in ents if e['kind'] == 'reserve']) == 3 and
            led.totals()['spent'].get(EV) == 30 and ver and ver[-1]['exit'] != 0 and ver[-1].get('expectDone') == 3,
            (s.get('stateReason', '')[:300], ver[-1] if ver else None))
    cid = 's27b-valid'
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    ents = ledger(c.root, cid).entries()
    done = sorted(e['job'] for e in ents if e['kind'] == 'settle' and e['outcome'] == 'complete')
    a = s['stages']['work']['attempts']
    c.check('s27b: attempt 2 resumes the verified checkpoint; 6 distinct jobs settled complete once; spent 60; '
            'complete; the ledger closed by the gate',
            s['state'] == 'complete' and len(a) == 2 and a[1].get('resume') is True and
            done == [f'work-job-{j}' for j in range(6)] and ledger(c.root, cid).totals()['spent'].get(EV) == 60 and
            ents[-1]['kind'] == 'close', (done, ents[-1]['kind'] if ents else None))


def s28_inputs_gate_time(c):
    """B5/B6/B7 (REAL units): invalid disk inputs, measured time and the terminal gate's accounting."""
    disk = os.path.join(c.base, 'disk.json')
    with open(disk, 'w') as f:
        json.dump({'availableBytes': 250 * 2 ** 30, 'note': 'OPS01B test metric (no real filesystem change)'}, f)
    c.env['MT_CAMPAIGN_TEST_DISK_FILE'] = disk
    c.watchdog()
    # (a) an invalid declared peak is refused at init
    p = c.manifest('s28a-bad-peak', [{'id': 'a', 'command': c.worker('--jobs', 1, '--output', 'out/a.json'),
                                      'resources': {**MEM, 'diskPeakGiB': -10}}, gate()])
    cp = c.cli('init', p, check=False)
    c.check('s28a: diskPeakGiB −10 → init refused (exit 2, invalid input), nothing created',
            cp.returncode == 2 and not os.path.exists(Store(c.root, 's28a-bad-peak').dir), (cp.stdout + cp.stderr)[-300:])
    # (b) job-level admission with an invalid peak: the helper says invalid input, the worker stops
    c.init('s28b-job-peak', [{'id': 'a', 'command': c.worker('--jobs', 3, '--output', 'out/b.json',
                                                             '--disk-admit-peak-gib=-10'),
                              'resources': MEM, 'exitCodes': {'70': 'integrity', '77': 'resource'}}, gate()])
    # (c) measured time beyond a 0.2 s reservation
    c.init('s28c-overrun', [{'id': 'a', 'command': c.worker('--jobs', 3, '--job-seconds', 1.0, '--output', 'out/c.json',
                                                            '--reserve', 'gpuJobSeconds=0.2'),
                             'resources': MEM, 'exitCodes': {'3': 'budget'}}, gate()],
           budget={'caps': {'gpuJobSeconds': 100}})
    # (d) exact cap
    c.init('s28d-exact-cap', [{'id': 'a', 'command': c.worker('--jobs', 6, '--job-seconds', 0.2, '--output',
                                                              'out/d.json', '--reserve', f'{EV}=10'),
                               'resources': MEM, 'exitCodes': {'3': 'budget'}}, gate()], budget={'caps': {EV: 60}})
    # (e) malformed telemetry; (f) a real overrun beyond the cap
    c.init('s28e-malformed', [{'id': 'a', 'command': c.worker('--jobs', 2, '--output', 'out/e.json', '--usage',
                                                              f'{EV}=abc'),
                               'resources': MEM, 'budget': {'reserve': {EV: 50}}, 'progress': {'milestoneSeconds': 60},
                               'timeouts': {'maxSeconds': 300}}, gate()], budget={'caps': {EV: 100}})
    c.init('s28f-cap-breach', [{'id': 'a', 'command': c.worker('--jobs', 2, '--output', 'out/f.json', '--usage',
                                                               f'{EV}=80'),
                                'resources': MEM, 'budget': {'reserve': {EV: 50}}, 'progress': {'milestoneSeconds': 60},
                                'timeouts': {'maxSeconds': 300}}, gate()], budget={'caps': {EV: 60}})
    cids = ('s28b-job-peak', 's28c-overrun', 's28d-exact-cap', 's28e-malformed', 's28f-cap-breach')
    for cid in cids:
        c.cli('start', cid)
    res = {cid: c.wait_state(cid, ('complete', 'failed', 'blocked'), 90) for cid in cids}
    cid = 's28b-job-peak'
    s = res[cid]
    a = s['stages']['a']['attempts']
    out = open(Store(c.root, cid).p('stages', 'a', 'a1', 'output.txt')).read()
    c.check('s28b: disk-admit with peak −10 at 250 GiB → helper exit 2 (INVALID INPUT, not a refusal), worker exit 70, '
            'no job done; failed (integrity), not retried',
            s['state'] == 'failed' and (s.get('lastFailure') or {}).get('class') == 'integrity' and len(a) == 1 and
            a[0]['outcome'].get('code') == 70 and 'exit 2' in out and 'INVALID INPUT' in out and 'job 0 done' not in out,
            (a[0].get('outcome'), out[-300:]))
    cid = 's28c-overrun'
    s = res[cid]
    led = ledger(c.root, cid)
    se = [e for e in led.entries() if e['kind'] == 'settle']
    out = open(Store(c.root, cid).p('stages', 'a', 'a1', 'output.txt')).read()
    c.check('s28c: 1.0 s jobs, 0.2 s reserved: the measured time (≥ 1.0 s) is settled and charged, an overrun incident '
            'opens, job 1 is refused (exit 3); blocked (budget); no terminal record',
            len(se) == 1 and se[0]['actual']['gpuJobSeconds'] >= 1.0 and
            se[0]['charged']['gpuJobSeconds'] == se[0]['actual']['gpuJobSeconds'] and
            'overrun' in {i['reason'] for i in led.totals()['incidents']} and 'budget refused before job 1' in out and
            s['state'] == 'blocked' and not os.path.exists(Store(c.root, cid).p('terminal.json')),
            (se, s.get('stateReason', '')[:200]))
    cid = 's28d-exact-cap'
    s = res[cid]
    ents = ledger(c.root, cid).entries()
    cp = c.cli('budget', 'reserve', cid, '--job', 'after-the-gate', '--amount', f'{EV}=1', check=False)
    term = read_json(Store(c.root, cid).p('terminal.json')) or {}
    c.check('s28d: complete at exactly the cap (60 of 60); the gate\'s close is the last ledger record; a later '
            'reservation is refused (exit 3)', s['state'] == 'complete' and
            ledger(c.root, cid).totals()['spent'].get(EV) == 60 and ents[-1]['kind'] == 'close' and
            cp.returncode == 3 and term.get('ledgerClose') == ents[-1]['id'], (ents[-1], cp.returncode, cp.stderr[-200:]))
    cid = 's28e-malformed'
    s = res[cid]
    st = Store(c.root, cid)
    c.check('s28e: malformed usage ("abc") → the gate is blocked (budget): no terminal record, no delivery-complete, no '
            'handoff state', s['state'] == 'blocked' and 'budget' in s['stateReason'] and
            not os.path.exists(st.p('terminal.json')) and not notes_of(c, cid, 'delivery-complete') and
            not os.path.exists(st.p('handoff-pending.json')) and not c.events(cid, 'gate-reached'), s['stateReason'][:300])
    for i in ledger(c.root, cid).totals()['incidents']:
        c.cli('budget', 'acknowledge', cid, '--incident', i['id'], '--note', 'acceptance: owner reviewed the telemetry')
    c.cli('resume', cid, '--note', 'acceptance: malformed telemetry acknowledged (charged the reservation)')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    term = read_json(st.p('terminal.json')) or {}
    c.check('s28e: after the owner acknowledgement and resume: complete, the acknowledged incident named in the '
            'terminal record, 50 charged', s['state'] == 'complete' and
            (term.get('budget') or {}).get('acknowledgedIncidents') and
            ledger(c.root, cid).totals()['spent'].get(EV) == 50, term.get('budget'))
    cid = 's28f-cap-breach'
    s = res[cid]
    t = ledger(c.root, cid).totals()
    c.check('s28f: usage 80 against reserve 50 and cap 60 → recorded truthfully (80), incidents, gate blocked',
            s['state'] == 'blocked' and t['spent'].get(EV) == 80 and
            {i['reason'] for i in t['incidents']} >= {'overrun', 'cap-exceeded'}, (t['incidents'], s['stateReason']))
    for i in t['incidents']:
        c.cli('budget', 'acknowledge', cid, '--incident', i['id'], '--note', 'acceptance: owner reviewed the breach')
    c.cli('resume', cid, '--note', 'acceptance: acknowledged; the cap still binds')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    time.sleep(2)
    s = c.status(cid)
    c.check('s28f: acknowledging both incidents does not erase the breach: still blocked (cap), no terminal record, '
            'spend 80', s['state'] == 'blocked' and 'cap' in s['stateReason'] and
            not os.path.exists(Store(c.root, cid).p('terminal.json')) and
            ledger(c.root, cid).totals()['spent'].get(EV) == 80, s['stateReason'][:300])

def s29_supervision_lost(c):
    """SD05 F1 (REAL units; INJECTED watchdog check failures, faults.py `watchdog-check`): the watchdog's own liveness
    stays separate from each campaign's last successful check; a persistent failure escalates at the first pass at or
    after the bound (compressed here to 20 s; production 600 s), refuses job admission and resume, and the restored
    view reconciles by the ownership and safe-stop rules; a transient failure recovers; a healthy campaign is untouched.
    Failed checks are never relaunch attempts."""
    fault_file(c)
    c.watchdog()
    bound = 20
    mon = {**FAST, 'launchQueryFailSeconds': bound}
    caps = {'caps': {EV: 100000}}

    def stage(cid, jobs, reserve):
        args = ['--jobs', jobs, '--job-seconds', 1, '--output', f'out/{cid}.json'] + \
            (['--reserve', f'{EV}=10'] if reserve else [])
        return {'id': 'work', 'command': c.worker(*args), 'exitCodes': {'3': 'budget'}, 'resources': MEM,
                'timeouts': {'stallSeconds': 60}, 'outputs': [{'path': f'out/{cid}.json'}]}
    a1, a2, b, h = 's29a-lost-jobs', 's29b-lost-worker', 's29c-transient', 's29d-healthy'
    c.init(a1, [stage(a1, 90, True), gate()], monitor=mon, budget=caps)
    c.init(a2, [stage(a2, 120, False), gate()], monitor=mon, budget=caps)
    c.init(b, [stage(b, 20, True), gate()], monitor=mon, budget=caps)
    c.init(h, [stage(h, 20, True), gate()], monitor=mon, budget=caps)
    for cid in (a1, a2, b, h):
        c.cli('start', cid)
    for cid in (a1, a2, b):
        c.wait_event(cid, 'attempt-start', 60)
    time.sleep(2)
    arm(c, {'point': 'watchdog-check', 'action': 'fail', 'campaign': a1, 'seconds': 40},
        {'point': 'watchdog-check', 'action': 'fail', 'campaign': a2, 'seconds': 40},
        {'point': 'watchdog-check', 'action': 'fail', 'campaign': b, 'count': 2})
    f1 = c.wait_event(a1, 'supervision-check-failed', 30)
    t_on = ts_of(f1['t'])
    # while the streak runs (before the bound): status says DEGRADED; the watchdog's own liveness keeps advancing
    c.wait(lambda: ((c.status(a1).get('supervision') or {}).get('failures') or 0) >= 2, 30, 'two failed checks')
    sa = c.cli('status', a1).stdout
    root_st = c.cli('status').stdout
    wd1 = read_json(os.path.join(c.root, 'watchdog.json'))
    c.check('s29a: during the streak `status <id>` shows supervision DEGRADED (onset, count, reason) and the root '
            'list marks it; the watchdog.json pass record is fresh while the last successful check is not',
            'supervision DEGRADED' in sa and 'DEGRADED' in root_st and
            time.time() - ts_of(wd1['t']) <= WD_INTERVAL + 3 and
            (wd1.get('campaigns') or {}).get(a1, {}).get('failures', 0) >= 1, sa[-600:])
    esc = c.wait_event(a1, 'watchdog-escalation', 60, pred=lambda e: e.get('cause') == 'supervision-lost')
    lag = ts_of(esc['t']) - t_on
    c.metrics['s29EscalationAfterSeconds'] = round(lag, 2)
    c.check('s29a: escalation at the first pass at or after the bound (20 s ≤ lag ≤ 20 s + interval + 3 s), counted '
            'from the first failed pass', bound <= lag <= bound + WD_INTERVAL + 3, round(lag, 2))
    s = c.wait_state(a1, 'failed', 30)
    crit = s.get('critical') or {}
    c.check('s29a: escalation enters the unresolved critical state on the supervisor unit; the campaign is failed',
            crit.get('state') == 'unresolved' and crit.get('unit') == Store(c.root, a1).supervisor_unit(), crit)
    rr = c.cli('resume', a1, '--note', 's29 acceptance: must be refused', check=False)
    br = c.cli('budget', 'reserve', a1, '--job', 's29-probe', '--amount', f'{EV}=1', check=False)
    c.check('s29a: resume refused (exit 2) and job admission (`budget reserve`) refused (exit 3) while critical',
            rr.returncode == 2 and br.returncode == 3, (rr.returncode, br.returncode, rr.stderr[-200:]))
    bl = [n for n in notes_of(c, a1, 'blocker') if n.get('state') == 'queued']
    c.check('s29a: a local blocker notification queued (CRITICAL)', any('CRITICAL' in (n.get('title') or '') for n in bl),
            [n.get('title') for n in bl])
    # visibility returns 40 s after the first failure
    rec = c.wait_event(a1, 'supervision-check-recovered', 90)
    res = c.wait_event(a1, 'critical-resolved', 60)
    for cid in (a1, a2):
        c.wait(lambda cid=cid: not c.units(cid) and all(a.get('state') == 'ended' for a in c.attempts(cid, 'work')),
               120, f'{cid}: worker ended, no unit left')
    s1, s2 = c.status(a1), c.status(a2)
    led = ledger(c.root, a1).entries()
    late = [e for e in led if e.get('kind') == 'reserve' and ts_of(e.get('t')) and ts_of(e['t']) > ts_of(esc['t'])]
    out1 = open(Store(c.root, a1).p('stages', 'work', 'a1', 'output.txt')).read()
    c.check('s29a: no reservation after the escalation; the worker\'s next job admission was refused (exit 3); the '
            'ledger is not closed; no terminal record or delivery-complete',
            not late and 'refused' in out1.lower() and not any(e.get('kind') == 'close' for e in led) and
            not os.path.exists(Store(c.root, a1).p('terminal.json')) and
            not [n for n in notes_of(c, a1, 'delivery-complete')], (len(late), out1[-300:]))
    ev2 = c.events(a2)
    t_rec2 = ts_of(c.wait_event(a2, 'supervision-check-recovered', 10)['t'])
    ssr = [e for e in ev2 if e['kind'] == 'safe-stop-requested']
    sigs = [e for e in ev2 if e['kind'].startswith('safe-stop') and ts_of(e['t']) < t_rec2]
    c.check('s29b: nothing was signalled while the status was unknown; after the view returned, the running worker got '
            'the ownership-verified safe stop and ended at a safe point',
            not sigs and ssr and ssr[0]['ownership']['ok'] and ts_of(ssr[0]['t']) > t_rec2 and
            s2['state'] == 'failed', (len(sigs), ssr[:1]))
    for cid, s_ in ((a1, s1), (a2, s2)):
        c.check(f'{cid}: failed checks are never relaunch attempts: no watchdog-restart, empty restartAttempts, one '
                'supervisor start, one worker attempt; one supervision-check-failed event; recovery recorded with the '
                'persisted onset and count',
                not c.events(cid, 'watchdog-restart') and not tries(c, cid) and
                s_['counters'].get('supervisorStarts') == 1 and len(s_['stages']['work']['attempts']) == 1 and
                len(c.events(cid, 'supervision-check-failed')) == 1 and
                (s_.get('supervision') or {}).get('previous', {}).get('failures', 0) >= 5 and
                (s_.get('supervision') or {}).get('previous', {}).get('escalatedAt'),
                (s_['counters'], s_.get('supervision')))
    c.check('s29a: the critical state resolved only after the supervisor unit was verifiably gone (after the view '
            'returned)', ts_of(res['t']) >= ts_of(rec['t']) - 1, (res['t'], rec['t']))
    sb = c.wait_state(b, ('complete', 'failed', 'blocked'), 120)
    c.check('s29c: a transient failure (2 passes) recovers: one failed and one recovered event, no escalation, '
            'complete', sb['state'] == 'complete' and len(c.events(b, 'supervision-check-failed')) == 1 and
            len(c.events(b, 'supervision-check-recovered')) == 1 and not c.events(b, 'watchdog-escalation') and
            (sb.get('supervision') or {}).get('previous', {}).get('failures') == 2, sb.get('supervision'))
    sh = c.wait_state(h, ('complete', 'failed', 'blocked'), 120)
    c.check('s29d: the healthy simultaneous campaign is untouched: complete, no supervision event, no escalation',
            sh['state'] == 'complete' and not c.events(h, 'supervision-check-failed') and
            not c.events(h, 'watchdog-escalation') and not c.events(h, 'critical-unresolved'), sh['state'])


def s30_unit_enumeration(c):
    """SD05 F2 (REAL units; INJECTED failed listings, faults.py `list-units`): an unknown unit listing is never an
    empty one — at the gate it publishes nothing until a listing succeeds (once); persistently, it escalates to the
    critical state with no terminal record, no delivery and an open ledger; at startup reconciliation it adopts the
    running worker and launches no duplicate."""
    fault_file(c)
    c.watchdog()
    mon = {**FAST, 'launchQueryFailSeconds': 20}
    caps = {'caps': {EV: 100000}}

    def stage(cid, jobs, secs):
        return {'id': 'work', 'command': c.worker('--jobs', jobs, '--job-seconds', secs, '--output', f'out/{cid}.json',
                                                  '--reserve', f'{EV}=10'),
                'exitCodes': {'3': 'budget'}, 'resources': MEM, 'timeouts': {'stallSeconds': 60},
                'outputs': [{'path': f'out/{cid}.json'}]}
    ga, gp, rc = 's30a-gate-transient', 's30b-gate-persistent', 's30c-reconcile'
    gk = 's30d-critical-listing'  # (review R5) the watchdog's own listing fails after the escalation too
    ix = arm(c, {'point': 'list-units', 'action': 'fail', 'campaign': ga, 'where': 'gate', 'count': 2},
             {'point': 'list-units', 'action': 'fail', 'campaign': gp, 'where': 'gate', 'seconds': 60},
             {'point': 'list-units', 'action': 'fail', 'campaign': gk, 'where': 'gate', 'seconds': 60},
             {'point': 'list-units', 'action': 'fail', 'campaign': gk, 'where': 'critical', 'seconds': 40})
    c.init(ga, [stage(ga, 3, 0.5), gate()], monitor=mon, budget=caps)
    c.init(gp, [stage(gp, 3, 0.5), gate()], monitor=mon, budget=caps)
    c.init(rc, [stage(rc, 14, 1.5), gate()], monitor=mon, budget=caps)
    c.init(gk, [stage(gk, 3, 0.5), gate()], monitor=mon, budget=caps)
    for cid in (ga, gp, rc, gk):
        c.cli('start', cid)
    # (c) reconcile: the supervisor is SIGKILLed while its worker runs; the relaunched one cannot list units twice
    c.wait_event(rc, 'attempt-start', 60)
    time.sleep(3)
    att = c.attempts(rc, 'work')[0]
    arm(c, {'point': 'list-units', 'action': 'fail', 'campaign': rc, 'where': 'reconcile', 'count': 3})
    S.kill(Store(c.root, rc).supervisor_unit(), 'SIGKILL', 'all')
    c.note(f'SIGKILL to the supervisor of {rc} at {utcnow()}; worker {att["unit"]} untouched')
    sa = c.wait_state(ga, ('complete', 'failed', 'blocked'), 120)
    fa, ra = c.events(ga, 'unit-enumeration-failed'), c.events(ga, 'unit-enumeration-recovered')
    led = ledger(c.root, ga).entries()
    term = read_json(Store(c.root, ga).p('terminal.json'))
    dc = notes_of(c, ga, 'delivery-complete')
    c.check('s30a: two failed gate listings publish nothing; the third succeeds and completes ONCE (one terminal '
            'record, one delivery-complete, the ledger closed after the recovery)',
            sa['state'] == 'complete' and len(fa) == 1 and len(ra) == 1 and ra[0].get('failures') == 2 and
            term and len({n.get('id') for n in dc}) == 1 and led[-1]['kind'] == 'close' and
            ts_of(led[-1]['t']) >= ts_of(ra[0]['t']) - 1, (sa['state'], len(fa), len(ra), led[-1]['kind'] if led else None))
    esc = c.wait_event(gp, 'critical-unresolved', 90)
    fp = c.events(gp, 'unit-enumeration-failed')
    lag = ts_of(esc['t']) - ts_of(fp[0]['t'])
    sp = c.wait_state(gp, 'failed', 30)
    c.wait(lambda: c.events(gp, 'critical-resolved'), 60, 'critical resolved (supervisor gone)')
    ledp = ledger(c.root, gp).entries()
    c.check('s30b: persistent failed listings at the gate escalate at the bound (20 s ≤ lag ≤ 20 s + 4 s): critical, '
            'failed, no terminal record, no delivery-complete, the ledger not closed, no unit left',
            20 <= lag <= 24 and sp['state'] == 'failed' and not os.path.exists(Store(c.root, gp).p('terminal.json')) and
            not notes_of(c, gp, 'delivery-complete') and not any(e.get('kind') == 'close' for e in ledp) and
            not c.units(gp), (round(lag, 1), sp.get('stateReason', '')[:200]))
    ek = c.wait_event(gk, 'critical-unresolved', 90)
    c.wait(lambda: c.events(gk, 'critical-resolved'), 150, 'the unknown-listing critical state resolved')
    rk = c.events(gk, 'critical-resolved')
    werr = [e for e in c.events(gk, 'watchdog-error') if 'injected' in (e.get('error') or '')]
    held = ts_of(rk[0]['t']) - ts_of(ek['t']) if rk else None
    sk = c.status(gk) or {}
    c.check('s30d: while the watchdog itself cannot list the units, the unknown-listing critical state stays '
            'unresolved (each pass a failed check, never a resolution because the supervisor exited); it resolves '
            'only after an authoritative listing — after ≥ 40 s of injected failures — and the campaign stays failed '
            'with no terminal record',
            bool(rk) and held >= 40 and hits(c, ix[3]) >= 2 and len(werr) >= 2 and sk.get('state') == 'failed' and
            not os.path.exists(Store(c.root, gk).p('terminal.json')) and
            ((sk.get('critical') or {}).get('kind') == 'enumeration'),
            (None if held is None else round(held, 1), hits(c, ix[3]), len(werr), sk.get('state')))
    sr = c.wait_state(rc, ('complete', 'failed', 'blocked'), 150)
    ad = c.events(rc, 'attempt-adopted')
    fr, rr = c.events(rc, 'unit-enumeration-failed'), c.events(rc, 'unit-enumeration-recovered')
    ledr = ledger(c.root, rc)
    ents = ledr.entries()
    early = [e for e in ents if e.get('kind') == 'reconcile' and fr and ts_of(e['t']) < ts_of(rr[0]['t']) - 0.5] \
        if rr else ['no recovery']
    c.check('s30c: after the supervisor restart, three failed reconcile listings then one success; the worker adopted '
            'by InvocationID, no duplicate attempt, no reservation released or charged while unknown, complete with '
            'spent = 14 × 10',
            sr['state'] == 'complete' and ad and ad[0]['invocationId'] == att['invocationId'] and
            len(sr['stages']['work']['attempts']) == 1 and len(fr) == 1 and rr and rr[0].get('failures') == 3 and
            not early and ledr.totals()['spent'].get(EV) == 140, (sr['state'], len(ad), len(fr), len(rr), early[:1]))
    c.check('s30: no unit of any s30 campaign left', not any(c.units(x) for x in (ga, gp, rc, gk)))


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
    ('s17', 'checkpoint verification before any continuation', 'OPS01A F2 verified checkpoint recovery', s17_checkpoint),
    ('s18', 'hard caps at job boundaries; ledger integrity', 'OPS01A F1 budget ledger and caps', s18_budget),
    ('s19', 'first heartbeat; safe stop of unsupervised workers; ownership', 'OPS01A F3 no unsupervised worker',
     s19_unsupervised),
    ('s20', 'terminal notifications: late, failed, deduplicated', 'OPS01A F4 terminal notification retry',
     s20_notify_terminal),
    ('s21', 'slow notification endpoint off the monitoring path', 'OPS01A F4 bounded delivery', s21_notify_slow),
    ('s22', 'meaningful progress milestones', 'OPS01A F5 meaningful progress', s22_progress),
    ('s23', 'runtime disk reserve at stage, job and run time', 'OPS01A F6 runtime disk reserve', s23_disk),
    ('s24', 'handoff ZIP marker and manifest verification; local-only notifications',
     'OPS01A handoff policy; OPS01B B8 (amended)', s24_handoff),
    ('s25', 'bounded, persisted supervisor relaunches', 'OPS01B B1 relaunch bound', s25_relaunch_bound),
    ('s26', 'uncertain worker launches', 'OPS01B B2 uncertain launch', s26_uncertain_launch),
    ('s27', 'checkpoint tail against completed work', 'OPS01B B4 checkpoint tail', s27_checkpoint_tail),
    ('s28', 'invalid disk input, measured time, terminal gate accounting', 'OPS01B B5/B6/B7', s28_inputs_gate_time),
    ('s29', 'watchdog supervision loss: liveness vs last successful check, bounded escalation', 'SD05 F1',
     s29_supervision_lost),
    ('s30', 'unknown unit enumeration at the gate and at reconciliation', 'SD05 F2', s30_unit_enumeration),
    ('s31', 'RF1: GPU-time guards bind only GPU work; zero-GPU CPU stages run under their wall timeout',
     'MSD1 A05A preparation SD05-G2 (RF1)', lambda c: s31_rf1(c)),
    ('s32', 'D1 host-resource hold: mocked pressure latches a persisted hold that survives a simulated host restart; '
     'resume refused until recovery', 'MSD1 A05A preparation §4/§5 (host guard)', lambda c: s32_hostguard(c)),
]


def s31_rf1(c):
    """The frozen RF1 reproducer (rf1_regression.py, unchanged) as a matrix scenario."""
    if HERE not in sys.path:  # python3 -I leaves the script directory off sys.path
        sys.path.insert(0, HERE)
    import rf1_regression
    rf1_regression.scenario(c)


def s32_hostguard(c):
    """The D1 host-resource guard (hostguard_scenario.py) as a matrix scenario: mocked telemetry only."""
    if HERE not in sys.path:  # python3 -I leaves the script directory off sys.path
        sys.path.insert(0, HERE)
    import hostguard_scenario
    hostguard_scenario.scenario(c)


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
    print(f'[{t0}] OPS01/OPS01A/OPS01B acceptance {run_id}: {len(specs)} scenario(s), base {base}', flush=True)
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
