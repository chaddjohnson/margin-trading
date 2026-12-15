"""The persistent campaign supervisor: one deterministic loop that runs a campaign's declared stages to its gate.

It runs as its own transient user unit (<prefix>-<campaign>-supervisor, control slice, Restart=no). Only the watchdog
restarts it. It owns the campaign through an flock on supervisor.lock (a second supervisor exits 73), reconciles the
persisted state on every start (adopting a still-running worker by its systemd InvocationID, finalizing one that ended
while it was gone, verifying completed stages' outputs, charging unsettled reservations), then:
  admission (Git guard, pinned inputs, output reconciliation, preconditions, memory/disk/GPU headroom, budget)
  → launch the attempt unit → monitor (progress, log, CPU, memory, disk, GPU, stall, hard time, forecast)
  → classify the end → complete (outputs verified, marker written) | retry (bounded, persisted) | escalate.
It never edits code, never raises a cap, never starts another assignment, and stops at the terminal gate.
"""
import glob
import os
import shutil
import subprocess
import sys
import time
import traceback

from . import classify as C
from . import forecast as F
from . import notify as N
from . import resources as R
from . import systemd as S
from .budget import Budget, BudgetRefused
from .manifest import resolve
from .store import ACTIVE
from .util import (GiB, MiB, FileLock, LockBusy, atomic_write_json, boot_id, fmt_bytes, iso_of, parse_size, read_json,
                   read_jsonl, sha256_file, ts_of, utcnow)

EXIT_DUPLICATE = 73
EXIT_INTERNAL = 70


# ----------------------------------------------------------------------------------------------- launching ----------
def launch_supervisor(store, reason, env_extra=None):
    """Start the campaign's supervisor unit unless one is running. Returns 'started' | 'already-running'."""
    m = store.manifest()
    ident = store.identity()
    unit = store.supervisor_unit()
    props = S.show(unit)
    if S.is_running(props):
        return 'already-running'
    if props.get('LoadState') == 'loaded':
        S.reset_failed(unit)
    tool = os.path.join(ident['toolDir'], 'campaign.py')
    if not os.path.exists(tool):
        raise RuntimeError(f'the pinned tool snapshot {ident["toolDir"]} is missing: reinstall it (campaign.py '
                           'reinstall-tool) — refusing to run another version')
    env = {'PATH': ident['env']['PATH'], 'HOME': ident['env']['HOME'], 'MT_CAMPAIGN_ROOT': store.root}
    for k in ('MT_CAMPAIGN_TEST_BOOT_ID', 'MT_CAMPAIGN_NOTIFY_CONFIG'):
        if os.environ.get(k):
            env[k] = os.environ[k]
    env.update(env_extra or {})
    S.set_slice(m['units']['controlSlice'], None, None)
    S.launch(unit, [ident['python'], '-I', '-B', tool, 'supervise', '--root', store.root, store.cid],
             slice_name=m['units']['controlSlice'],
             properties={'MemoryMax': m['units']['supervisorMemoryMax'], 'MemorySwapMax': '0', 'KillMode': 'mixed',
                         'TimeoutStopSec': '30', 'Restart': 'no'},
             env=env, cwd=store.dir, log=store.p('supervisor.log.txt'),
             description=f'mt-campaign supervisor {store.cid}', collect=True)
    store.event('supervisor-launched', unit=unit, reason=reason)
    return 'started'


# ----------------------------------------------------------------------------------------------- supervisor ---------
class Supervisor:
    def __init__(self, store):
        self.st = store
        self.m = store.manifest()
        self.ident = store.identity()
        self.mon = self.m['monitor']
        self.budget = Budget(store.dir, self.m['budget']['caps'], self.m['budget'].get('warnFraction', 0.9))
        self.unit = os.environ.get('MT_SUPERVISOR_UNIT') or store.supervisor_unit()
        self.loop = 0
        self.last_hb = 0
        self.last_sample = 0
        self.last_watchdog_check = 0
        self.prog_offset = {}
        self.act = None  # in-memory activity tracking of the running attempt
        self.invocation = S.show(self.unit, ('InvocationID',)).get('InvocationID', '')

    # ----- small helpers -----
    def event(self, kind, **f):
        return self.st.event(kind, **f)

    def notify(self, kind, title, message, key=None, rate_key=''):
        try:
            N.enqueue(self.st.dir, self.st.root, self.st.cid, kind, f'[{self.st.cid}] {title}', message, key=key,
                      rate_limit_s=self.m['notifications'].get('rateLimitSeconds', 600), rate_key=rate_key)
        except Exception as e:  # never fatal
            self.event('notification-error', detail=f'{type(e).__name__}: {e}')

    def deliver(self):
        N.deliver(self.st.dir, event=self.event)

    def status(self):
        return self.st.status()

    def stage(self, sid):
        return next(s for s in self.m['stages'] if s['id'] == sid)

    def set_campaign(self, state, reason, **extra):
        def fn(s):
            s['state'] = state
            s['stateReason'] = reason
            s['stateAt'] = utcnow()
            s.update(extra)
        self.st.update(fn)
        self.event('campaign-state', state=state, reason=reason)

    def heartbeat(self, force=False):
        now = time.time()
        if force or now - self.last_hb >= self.mon['heartbeatSeconds']:
            self.st.heartbeat({'pid': os.getpid(), 'unit': self.unit, 'invocationId': self.invocation,
                               'bootId': boot_id(), 'loop': self.loop})
            self.last_hb = now

    # ----- entry -----
    def run(self):
        lock = FileLock(self.st.p('supervisor.lock'), timeout=0)
        try:
            lock.acquire()
        except LockBusy:
            self.event('duplicate-supervisor-refused', pid=os.getpid(), unit=self.unit)
            print(f'mt-campaign: another supervisor owns {self.st.cid}: exiting {EXIT_DUPLICATE}', flush=True)
            return EXIT_DUPLICATE
        try:
            self.st.update(lambda s: s.setdefault('supervisor', {}).update(
                {'pid': os.getpid(), 'unit': self.unit, 'invocationId': self.invocation, 'startedAt': utcnow()}))
            self.st.update(lambda s: s.setdefault('counters', {}).update(
                {'supervisorStarts': s.get('counters', {}).get('supervisorStarts', 0) + 1}))
            self.event('supervisor-start', pid=os.getpid(), unit=self.unit, invocationId=self.invocation,
                       bootId=boot_id())
            self.heartbeat(force=True)
            self.reconcile()
            while True:
                self.loop += 1
                self.heartbeat()
                self.deliver()
                self.check_watchdog()
                s = self.status()
                if s['state'] not in ACTIVE:
                    self.deliver()
                    self.heartbeat(force=True)
                    self.event('supervisor-exit', state=s['state'], reason=s.get('stateReason'))
                    return 0
                self.step(s)
                time.sleep(self.mon['pollSeconds'])
        except Exception as e:
            tb = traceback.format_exc()
            try:
                self.event('supervisor-error', error=f'{type(e).__name__}: {e}', traceback=tb[-4000:])
            except Exception:
                pass
            print(tb, file=sys.stderr, flush=True)
            return EXIT_INTERNAL
        finally:
            lock.release()

    # ----- reconciliation (every start) -----
    def reconcile(self):
        s = self.status()
        ident = self.ident
        from .manifest import manifest_sha256
        if manifest_sha256(self.m) != ident['manifestSha256']:
            return self.fail_closed(None, 'integrity', 'the stored manifest no longer matches the campaign identity')
        bid = boot_id()
        prev_bid = s.get('bootId')
        host_restart = prev_bid is not None and prev_bid != bid
        if host_restart:
            self.event('host-restart-detected', previousBootId=prev_bid, bootId=bid)
        self.st.update(lambda x: x.update({'bootId': bid}))
        # completed stages: their recorded outputs must still verify (never skip on an unverified marker)
        for st in self.m['stages']:
            ss = s['stages'][st['id']]
            if ss['state'] == 'complete' and st['kind'] == 'command':
                ok, why = self.verify_marker(st)
                if not ok:
                    return self.fail_closed(st['id'], 'integrity', f'completed stage {st["id"]}: {why}')
        cur = s.get('current')
        if cur:
            st = self.stage(cur['stage'])
            att = s['stages'][cur['stage']]['attempts'][-1]
            props = S.show(att['unit'])
            if S.is_running(props) and not att.get('invocationId') and att.get('state') == 'starting' \
                    and not host_restart:
                # the previous supervisor died between launching this attempt's unit (a name only this campaign uses)
                # and recording its InvocationID: record it now and adopt it
                self.st.update(lambda x: x['stages'][st['id']]['attempts'][-1].update(
                    {'state': 'running', 'invocationId': props.get('InvocationID'), 'mainPid': props.get('MainPID'),
                     'controlGroup': props.get('ControlGroup')}))
                self.event('attempt-adopted', stage=st['id'], attempt=att['attempt'], unit=att['unit'],
                           invocationId=props.get('InvocationID'), mainPid=props.get('MainPID'),
                           note='InvocationID recorded at adoption (launch was not recorded)')
            elif S.is_running(props) and props.get('InvocationID') == att.get('invocationId') and not host_restart:
                self.event('attempt-adopted', stage=st['id'], attempt=att['attempt'], unit=att['unit'],
                           invocationId=att.get('invocationId'), mainPid=props.get('MainPID'))
            elif S.is_running(props):
                return self.fail_closed(st['id'], 'integrity',
                                        f'unit {att["unit"]} is running with InvocationID {props.get("InvocationID")}, '
                                        f'not the recorded {att.get("invocationId")}: foreign or duplicate work — not '
                                        'touched')
            else:
                self.finalize(st, att, props, host_restart=host_restart)
        # orphans: any running unit of this campaign that is neither the supervisor nor the adopted attempt
        s = self.status()
        cur = s.get('current')
        keep = {self.unit}
        if cur:
            keep.add(s['stages'][cur['stage']]['attempts'][-1]['unit'])
        for name, active, _sub in S.list_units(self.st.unit_prefix()):
            if name.endswith('.service') and name[:-8] not in keep and active in ('active', 'activating',
                                                                                     'deactivating'):
                return self.fail_closed(None, 'integrity', f'orphan unit {name} of this campaign is running: '
                                                           'duplicate work is never started next to it')
        # reservations whose owner attempt is not live are charged in full
        live = None
        if cur:
            a = s['stages'][cur['stage']]['attempts'][-1]
            live = (cur['stage'], a['attempt'])
        charged = self.budget.reconcile(lambda o: live is not None and (o.get('stage'), o.get('attempt')) == live)
        if charged:
            self.event('budget-reconciled', charged=charged)
        if host_restart and self.m['afterReboot'] == 'hold' and self.status()['state'] in ACTIVE:
            self.set_campaign('paused', 'host restart with afterReboot=hold: resume by hand after checking')

    def verify_marker(self, st):
        mk = read_json(os.path.join(self.st.stage_dir(st['id']), 'complete.json'))
        if not mk:
            return False, 'completion marker missing'
        for o in mk.get('outputs', []):
            path = o['path']
            if not os.path.exists(path):
                return False, f'output {path} is missing'
            if sha256_file(path) != o['sha256']:
                return False, f'output {path} changed since the stage completed'
        return True, ''

    # ----- one loop step -----
    def step(self, s):
        cur = s.get('current')
        if cur:
            st = self.stage(cur['stage'])
            att = s['stages'][cur['stage']]['attempts'][-1]
            return self.monitor(st, att)
        ctl = s.get('control') or {}
        if ctl.get('stop'):
            return self.set_campaign('stopped', f'owner stop ({ctl["stop"].get("by", "owner")}) at a stage boundary')
        if ctl.get('pause'):
            return self.set_campaign('paused', f'owner pause ({ctl["pause"].get("by", "owner")}) at a stage boundary')
        st = next((x for x in self.m['stages'] if s['stages'][x['id']]['state'] != 'complete'), None)
        if st is None:
            return self.set_campaign('failed', 'no gate stage reached (manifest invariant broken)')
        ss = s['stages'][st['id']]
        if st['kind'] == 'gate':
            return self.gate(st)
        if ss['state'] in ('failed', 'blocked', 'stopped'):
            return self.set_campaign(ss['state'], ss.get('reason', ''))
        if ss['state'] == 'retry-wait' and time.time() < (ts_of(ss.get('nextAttemptAt')) or 0):
            if s['state'] != 'retry-wait':
                self.set_campaign('retry-wait', f'{st["id"]}: next attempt at {ss["nextAttemptAt"]}')
            return
        if ss['state'] == 'waiting' and time.time() < (ts_of(ss.get('nextAdmissionAt')) or 0):
            return
        if s.get('diskStop'):
            return self.block(st['id'], 'resource', f'free disk at or under the hard reserve ({s["diskStop"]}): no '
                                                    'further stage is started (STORAGE_POLICY §4)')
        if s.get('forecastStop'):
            return self.block(st['id'], 'forecast-stop', s['forecastStop'])
        self.admit_and_launch(st, s)

    # ----- admission -----
    def admit_and_launch(self, st, s):
        sid = st['id']
        ss = s['stages'][sid]
        n = len(ss['attempts']) + 1
        # 1. Git guard
        g = self.m.get('git')
        if g:
            ok, why = self.git_guard(g)
            if not ok:
                return self.fail_closed(sid, 'integrity', why)
        # 2. pinned inputs (missing or altered → fail closed; never repaired)
        for x in st['inputs']:
            path = resolve(self.m, x['path'])
            if not os.path.exists(path):
                return self.fail_closed(sid, 'integrity', f'pinned input {path} is missing')
            h = sha256_file(path)
            if h != x['sha256']:
                return self.fail_closed(sid, 'integrity', f'pinned input {path} changed: sha256 {h} ≠ {x["sha256"]}')
        # 3. outputs: crash after output but before the marker; sealed outputs are never overwritten
        r = self.reconcile_outputs(st, n)
        if r == 'complete' or r == 'failed':
            return
        # 4. preconditions (data boundary, protocol rules): fail closed
        for pc in st['preconditions']:
            cp = self.run_check(pc['command'], f'precondition {pc.get("name", "")}'.strip())
            if cp.returncode != 0:
                cls = pc.get('class', 'integrity')
                why = f'precondition {pc.get("name") or pc["command"][0]} failed (exit {cp.returncode}): ' \
                      f'{(cp.stdout + cp.stderr).strip()[-400:]}'
                if cls in ('integrity', 'data-boundary'):
                    return self.fail_closed(sid, cls, why)
                return self.block(sid, cls, why)
        # 5. resources
        mem = self.memory_of(st, ss.get('memoryStep', 0))
        ok, wait, why = self.resource_admission(st, mem)
        if not ok:
            if wait:
                return self.wait_admission(st, s, why)
            return self.block(sid, 'resource', why)
        if s.get('state') == 'waiting' or ss.get('waitingSince'):
            self.event('admission-granted', stage=sid, waitedSince=ss.get('waitingSince'))
            self.st.update(lambda x: [x['stages'][sid].pop(k, None) for k in ('waitingSince', 'nextAdmissionAt')])
        # 6. budget (hard caps; stage-level reservation)
        rid = None
        guard, guard_kind = st['timeouts'].get('maxSeconds'), 'stage'
        if st.get('budget'):
            try:
                rid, tot = self.budget.reserve(f'{sid}-a{n}', st['budget']['reserve'],
                                               owner={'stage': sid, 'attempt': n})
            except BudgetRefused as e:
                return self.block(sid, 'budget', f'admission refused: {e.reason}')
            gs = st['budget']['reserve'].get('gpuJobSeconds')
            if gs is not None and (guard is None or gs < guard):
                guard, guard_kind = gs, 'budget'
        elif st['resources'].get('gpu') and 'gpuJobSeconds' in self.budget.caps:
            rem = self.budget.totals()['remaining']['gpuJobSeconds']
            if rem <= 0:
                return self.block(sid, 'budget', 'the GPU-job-time cap is exhausted')
            if guard is None or rem < guard:
                guard, guard_kind = rem, 'budget'
        # 7. launch
        self.launch_attempt(st, n, mem, rid, guard, guard_kind)

    def git_guard(self, g):
        repo = g.get('repo') or self.m['workdir']
        try:
            br = subprocess.run(['/usr/bin/git', '-C', repo, 'symbolic-ref', '--short', 'HEAD'], capture_output=True,
                                text=True, timeout=30).stdout.strip()
            if br != g['requireBranch']:
                return False, f'Git guard: {repo} is on {br or "a detached HEAD"!r}, not {g["requireBranch"]!r} ' \
                              '(a branch switch under a running campaign is never followed)'
            start = self.ident.get('git', {}).get('head')
            if start:
                rc = subprocess.run(['/usr/bin/git', '-C', repo, 'merge-base', '--is-ancestor', start, 'HEAD'],
                                    capture_output=True, timeout=30).returncode
                if rc != 0:
                    return False, f'Git guard: HEAD no longer contains the campaign\'s start commit {start[:12]}'
        except (OSError, subprocess.TimeoutExpired) as e:
            return False, f'Git guard: {e}'
        return True, ''

    def run_check(self, argv, what):
        env = dict(os.environ)
        env.update(self.m.get('env') or {})
        try:
            return subprocess.run(self.subst(argv, {}), cwd=self.m['workdir'], capture_output=True, text=True,
                                  timeout=600, env=env)
        except subprocess.TimeoutExpired:
            return subprocess.CompletedProcess(argv, 124, '', f'{what}: timeout after 600 s')

    def reconcile_outputs(self, st, n):
        """Before an attempt: a stage whose declared outputs all exist and verify (and whose verify command passes) is
        recorded complete without a rerun; a mismatching seal fails closed; unsealed partial outputs of a 'restart'
        stage are moved to quarantine (never deleted)."""
        self.pre_seals = {}
        outs = st['outputs']
        if not outs:
            return 'launch'
        present, verified, problems = [], [], []
        for o in outs:
            path = resolve(self.m, o['path'])
            if not os.path.exists(path):
                continue
            present.append((o, path))
            if o.get('seal', 'record') == 'sidecar':
                ok, why = self.verify_sidecar(path)
                if ok:
                    verified.append(path)
                elif why.startswith('mismatch'):
                    problems.append(why)
        if problems:
            self.fail_closed(st['id'], 'integrity', '; '.join(problems))
            return 'failed'
        # only a complete set of SEALED (sidecar) outputs proves a finished stage without its marker; a 'record'
        # output is trusted only through the completion marker the supervisor writes
        if len(present) == len(outs) and len(verified) == len(outs):
            v = st.get('verify')
            if v is None or self.run_check(v['command'], 'verify').returncode == 0:
                self.complete_stage(st, None, recovered=True)
                return 'complete'
        self.pre_seals = {p: sha256_file(p) for p in verified}
        if st['resume'] == 'restart':
            loose = [p for _o, p in present if p not in self.pre_seals]
            if loose:
                q = self.st.p('quarantine', f'{st["id"]}-a{n}-{int(time.time())}')
                os.makedirs(q, exist_ok=True)
                for p in loose:
                    dst = os.path.join(q, p.lstrip('/').replace('/', '__'))
                    shutil.move(p, dst)
                    side = p + '.sha256'
                    if os.path.exists(side):
                        shutil.move(side, dst + '.sha256')
                self.event('outputs-quarantined', stage=st['id'], attempt=n, paths=loose, quarantine=q)
        return 'launch'

    def verify_sidecar(self, path):
        side = path + '.sha256'
        if not os.path.exists(side):
            return False, f'unsealed: {path} has no {os.path.basename(side)}'
        with open(side) as f:
            words = f.read().split()
        want = words[0] if words else ''
        got = sha256_file(path)
        if got != want:
            return False, f'mismatch: sealed output {path} sha256 {got} ≠ its seal {want}'
        return True, ''

    def memory_of(self, st, step):
        res = st['resources']
        base = {'heapMiB': res.get('heapMiB'), 'memoryHigh': res['memoryHigh'], 'memoryMax': res['memoryMax']}
        if step:
            base.update({k: v for k, v in st['memoryRetry'][step - 1].items() if v is not None})
        return base

    def headroom(self, mem):
        """Is there host headroom for a memory configuration? (MemAvailable ≥ MemoryHigh + the host reserve; the
        unit's MemoryMax inside the work slice's MemoryMax.)"""
        host = R.host_memory()
        need = parse_size(mem['memoryHigh']) + parse_size(self.m['resources']['hostMemoryReserve'])
        if host['availableBytes'] < need:
            return False, f'host MemAvailable {fmt_bytes(host["availableBytes"])} < MemoryHigh {mem["memoryHigh"]} + ' \
                          f'reserve {self.m["resources"]["hostMemoryReserve"]}'
        if parse_size(mem['memoryMax']) > parse_size(self.m['units']['sliceMemoryMax']):
            return False, f'MemoryMax {mem["memoryMax"]} above the work slice ceiling {self.m["units"]["sliceMemoryMax"]}'
        if mem.get('heapMiB') and mem['heapMiB'] * MiB > parse_size(mem['memoryMax']):
            return False, f'heap {mem["heapMiB"]} MiB does not fit MemoryMax {mem["memoryMax"]}'
        return True, ''

    def resource_admission(self, st, mem):
        """(ok, wait, why): wait=True for a legitimately busy resource (rechecked), False for a blocker."""
        ok, why = self.headroom(mem)
        if not ok:
            return False, True, f'memory: {why}'
        r = self.m['resources']
        lvl, d = R.disk_level(r['diskPath'], r['diskReserveGiB'], r['diskWarnGiB'])
        peak = (st['resources'].get('diskPeakGiB') or 0) * GiB
        if d['availableBytes'] - peak < r['diskReserveGiB'] * GiB:
            return False, False, f'disk: {fmt_bytes(d["availableBytes"])} available − stage peak {fmt_bytes(peak)} ' \
                                 f'would leave less than the {r["diskReserveGiB"]} GiB hard reserve'
        if lvl == 'WARN' or d['availableBytes'] - peak < r['diskWarnGiB'] * GiB:
            self.notify('resource-warning', 'disk below the warning threshold',
                        f'{fmt_bytes(d["availableBytes"])} available on {d["mount"]} (warning {r["diskWarnGiB"]} GiB)',
                        key=f'disk-warn-{st["id"]}', rate_key='disk')
        g = st['resources'].get('gpu')
        if g:
            gs = R.gpu_state()
            if gs is None:
                return False, False, 'GPU: no GPU answers (nvidia-smi): a GPU stage never falls back to the CPU'
            need = g['vramMiB'] + r['gpuHeadroomMiB']
            if need > gs['totalMiB']:
                return False, False, f'GPU: needs {need} MiB with headroom, the device has {gs["totalMiB"]} MiB'
            if gs['freeMiB'] < need:
                return False, True, f'GPU: {gs["freeMiB"]} MiB free < {need} MiB (VRAM + headroom); other work holds it'
        return True, False, ''

    def wait_admission(self, st, s, why):
        sid = st['id']
        ss = s['stages'][sid]
        since = ss.get('waitingSince') or utcnow()
        waited = time.time() - ts_of(since)
        if waited > self.m['resources']['admissionWaitSeconds']:
            return self.block(sid, 'resource', f'admission waited {int(waited)} s without the resource: {why}')

        def fn(x):
            x['stages'][sid]['waitingSince'] = since
            x['stages'][sid]['state'] = 'waiting'
            x['stages'][sid]['nextAdmissionAt'] = iso_of(time.time() + self.m['resources']['admissionRecheckSeconds'])
            x['state'] = 'waiting'
            x['stateReason'] = f'{sid}: {why}'
        if s.get('state') != 'waiting':
            self.event('admission-waiting', stage=sid, why=why)
        self.st.update(fn)

    # ----- launch -----
    def subst(self, argv, vars_):
        out = []
        for a in argv:
            for k, v in vars_.items():
                a = a.replace('${' + k + '}', str(v))
            out.append(a)
        return out

    def launch_attempt(self, st, n, mem, rid, guard, guard_kind):
        sid = st['id']
        adir = self.st.attempt_dir(sid, n)
        os.makedirs(adir, exist_ok=True)
        ckpt = self.st.checkpoint_dir(sid)
        os.makedirs(ckpt, exist_ok=True)
        resume = n > 1 or bool(os.listdir(ckpt))
        vars_ = {'MT_CAMPAIGN_ID': self.st.cid, 'MT_CAMPAIGN_DIR': self.st.dir, 'MT_STAGE': sid,
                 'MT_STAGE_DIR': self.st.stage_dir(sid), 'MT_ATTEMPT': n, 'MT_ATTEMPT_DIR': adir,
                 'MT_CHECKPOINT_DIR': ckpt, 'MT_PROGRESS_FILE': os.path.join(adir, 'progress.jsonl'),
                 'MT_HEAP_MIB': mem.get('heapMiB') or '', 'MT_RESUME': '1' if resume else '0',
                 'MT_TOOL': os.path.join(self.ident['toolDir'], 'campaign.py'), 'MT_PYTHON': self.ident['python'],
                 'MT_WORKDIR': self.m['workdir']}
        cmd = st['resumeCommand'] if (resume and st['resume'] == 'continue' and st.get('resumeCommand')) \
            else st['command']
        argv = self.subst(cmd, vars_)
        env = {'PATH': self.ident['env']['PATH'], 'HOME': self.ident['env']['HOME'],
               'MT_CAMPAIGN_ROOT': self.st.root, 'MT_STOP_FILE': os.path.join(adir, 'STOP_REQUESTED')}
        env.update({k: str(v) for k, v in vars_.items()})
        env.update(self.m.get('env') or {})
        env.update(st.get('env') or {})
        unit = self.st.attempt_unit(sid, n)
        props = S.show(unit)
        if S.is_running(props):
            return self.fail_closed(sid, 'integrity', f'unit {unit} is already running before its launch: refusing a '
                                                      'duplicate')
        if props.get('LoadState') == 'loaded':
            S.reset_failed(unit)
        u = self.m['units']
        S.set_slice(u['workSlice'], u['sliceMemoryHigh'], u['sliceMemoryMax'])
        unit_props = {'MemoryHigh': mem['memoryHigh'], 'MemoryMax': mem['memoryMax'], 'MemorySwapMax': '0',
                      'KillMode': 'mixed', 'TimeoutStopSec': str(u['stopTimeoutSeconds']), 'Restart': 'no',
                      'LimitCORE': '0', 'CPUQuota': st['resources'].get('cpuQuota')}
        if guard is not None:
            unit_props['RuntimeMaxSec'] = str(max(1, int(guard)))
        rec = {'attempt': n, 'unit': unit, 'startedAt': utcnow(), 'state': 'starting', 'argv': argv,
               'resume': resume, 'heapMiB': mem.get('heapMiB'), 'memoryHigh': mem['memoryHigh'],
               'memoryMax': mem['memoryMax'], 'runtimeMaxSec': unit_props.get('RuntimeMaxSec'),
               'runtimeGuard': guard_kind if guard is not None else None, 'reservation': rid,
               'memoryStep': self.status()['stages'][sid].get('memoryStep', 0),
               'preexistingSeals': getattr(self, 'pre_seals', {}) or {}}

        def pre(x):
            x['stages'][sid]['attempts'].append(rec)
            x['stages'][sid]['state'] = 'running'
            x['current'] = {'stage': sid, 'attempt': n}
            x['state'] = 'running'
            x['stateReason'] = f'{sid} attempt {n}'
        self.st.update(pre)
        try:
            p = S.launch(unit, [self.ident['python'], '-I', '-B', vars_['MT_TOOL'], 'run-attempt', '--attempt-dir',
                                adir, '--'] + argv,
                         slice_name=u['workSlice'], properties=unit_props, env=env, cwd=self.m['workdir'],
                         log=os.path.join(adir, 'output.txt'), description=f'mt-campaign {self.st.cid} {sid} a{n}')
        except S.SystemdError as e:
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'state': 'ended', 'launchError': str(e)}))
            self.st.update(lambda x: x.update({'current': None}))
            if rid:
                self.budget.settle(rid, {k: 0 for k in st['budget']['reserve']}, 'not-started')
            return self.fail_closed(sid, 'unknown', f'launch failed: {e}')
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update(
            {'state': 'running', 'invocationId': p.get('InvocationID'), 'mainPid': p.get('MainPID'),
             'controlGroup': p.get('ControlGroup')}))
        self.act = None
        self.event('attempt-start', stage=sid, attempt=n, unit=unit, invocationId=p.get('InvocationID'),
                   mainPid=p.get('MainPID'), resume=resume, memory=mem, runtimeMaxSec=unit_props.get('RuntimeMaxSec'),
                   runtimeGuard=rec['runtimeGuard'])
        if n == 1 and sid == self.m['stages'][0]['id']:
            self.notify('campaign-start', 'campaign started', f'first stage {sid} launched', key='start')
        if n > 1:
            self.notify('recovery-initiated', f'{sid}: recovery attempt {n}',
                        f'automatic recovery of stage {sid}: attempt {n} launched (resume={resume}, heap '
                        f'{mem.get("heapMiB")} MiB, MemoryMax {mem["memoryMax"]})', key=f'{sid}-a{n}',
                        rate_key=sid)

    # ----- monitoring -----
    def monitor(self, st, att):
        sid = st['id']
        props = S.show(att['unit'])
        running = S.is_running(props)
        if running and props.get('InvocationID') != att.get('invocationId'):
            return self.fail_closed(sid, 'integrity', f'unit {att["unit"]} now has InvocationID '
                                                      f'{props.get("InvocationID")} ≠ {att.get("invocationId")}')
        if not running:
            return self.finalize(st, att, props)
        now = time.time()
        adir = self.st.attempt_dir(sid, att['attempt'])
        a = self.act
        if a is None or a.get('attempt') != (sid, att['attempt']):
            a = self.act = self.restore_activity(st, att, adir)
        # progress lines
        if self.drain_progress(st, att, a, adir):
            a['lastProgress'] = now
        # log growth
        try:
            sz = os.path.getsize(os.path.join(adir, 'output.txt'))
        except OSError:
            sz = 0
        if sz > a['logSize']:
            a['logSize'] = sz
            a['lastLog'] = now
        # cgroup sample
        cg = R.cgroup_sample(att.get('controlGroup') or props.get('ControlGroup'))
        if cg:
            cpu = cg.get('cpuUsageUsec') or 0
            if cpu - a['cpuMark'] >= st['progress']['stallCpuSeconds'] * 1e6:
                a['cpuMark'] = cpu
                a['lastCpu'] = now
            a['peakMemory'] = max(a['peakMemory'], cg.get('memoryPeak') or cg.get('memoryCurrent') or 0)
            mx = cg.get('memoryMax')
            if mx and (cg.get('memoryCurrent') or 0) >= self.mon['memoryWarnFraction'] * mx and not a.get('memWarned'):
                a['memWarned'] = True
                self.event('memory-warning', stage=sid, attempt=att['attempt'], current=cg['memoryCurrent'], max=mx)
                self.notify('resource-warning', f'{sid}: memory near its ceiling',
                            f'{fmt_bytes(cg["memoryCurrent"])} of MemoryMax {fmt_bytes(mx)}',
                            key=f'mem-{sid}-a{att["attempt"]}', rate_key='memory')
        # periodic resource samples (disk, GPU) and persisted activity
        if now - self.last_sample >= self.mon['resourceSampleSeconds']:
            self.last_sample = now
            self.sample_resources(st, att, a, cg)
            self.persist_activity(sid, a)
        # stall: no activity from any enabled source during the stall window
        srcs = [a['lastProgress'], a['startedTs']]
        if st['progress'].get('logIsProgress', True):
            srcs.append(a['lastLog'])
        if st['progress'].get('cpuIsProgress', True):
            srcs.append(a['lastCpu'])
        quiet = now - max(x for x in srcs if x)
        if quiet > st['timeouts']['stallSeconds'] and not att.get('stopReason'):
            self.event('stall-detected', stage=sid, attempt=att['attempt'], quietSeconds=round(quiet, 1),
                       stallSeconds=st['timeouts']['stallSeconds'], sources=self.activity_view(a))
            self.request_stop(sid, att, 'stall')
            return
        # owner stop / pause --now
        ctl = (self.status().get('control') or {})
        if ctl.get('stop') and not att.get('stopReason'):
            self.request_stop(sid, att, 'owner-stop')
        elif (ctl.get('pause') or {}).get('now') and not att.get('stopReason'):
            self.request_stop(sid, att, 'owner-pause')

    def drain_progress(self, st, att, a, adir):
        """Read the attempt's new progress lines (from the last offset) and act on them; True if there were any."""
        recs, off = read_jsonl(os.path.join(adir, 'progress.jsonl'), a['progressOffset'])
        if not recs:
            return False
        a['progressOffset'] = off
        self.on_progress(st, att, recs, a)
        return True

    def restore_activity(self, st, att, adir):
        """Activity clocks for an attempt this process did not launch: from persisted values and file times."""
        s = self.status()['stages'][st['id']]['attempts'][-1]
        saved = s.get('activity') or {}
        pf = os.path.join(adir, 'progress.jsonl')
        lf = os.path.join(adir, 'output.txt')
        mt = lambda p: os.path.getmtime(p) if os.path.exists(p) else None  # noqa: E731
        # lines after the last persisted offset are (re)processed: harmless (status and forecasts are idempotent)
        a = {'attempt': (st['id'], att['attempt']), 'startedTs': ts_of(att['startedAt']),
             'progressOffset': saved.get('progressOffset', 0),
             'lastProgress': max(filter(None, [mt(pf), saved.get('lastProgress')]), default=None),
             'logSize': os.path.getsize(lf) if os.path.exists(lf) else 0,
             'lastLog': max(filter(None, [mt(lf), saved.get('lastLog')]), default=None),
             'cpuMark': saved.get('cpuMark', 0), 'lastCpu': saved.get('lastCpu') or time.time(),
             'peakMemory': saved.get('peakMemory', 0), 'peakVramMiB': saved.get('peakVramMiB', 0), 'jobs': 0}
        if not saved:
            cg = R.cgroup_sample(att.get('controlGroup'))
            a['cpuMark'] = (cg or {}).get('cpuUsageUsec') or 0
        return a

    def activity_view(self, a):
        return {k: (iso_of(a[k]) if a.get(k) else None) for k in ('lastProgress', 'lastLog', 'lastCpu')}

    def persist_activity(self, sid, a):
        keep = {k: a[k] for k in ('lastProgress', 'lastLog', 'lastCpu', 'cpuMark', 'peakMemory', 'peakVramMiB',
                                  'progressOffset')}
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'activity': keep}))

    def sample_resources(self, st, att, a, cg):
        r = self.m['resources']
        try:
            lvl, d = R.disk_level(r['diskPath'], r['diskReserveGiB'], r['diskWarnGiB'])
        except OSError:
            lvl, d = 'OK', {}
        if lvl in ('WARN', 'STOP'):
            self.notify('resource-warning', f'disk {lvl}', f'{fmt_bytes(d.get("availableBytes"))} available '
                        f'(reserve {r["diskReserveGiB"]} GiB, warning {r["diskWarnGiB"]} GiB)', key=f'disk-{lvl}',
                        rate_key='disk')
        if lvl == 'STOP':
            self.st.update(lambda x: x.update({'diskStop': f'{fmt_bytes(d.get("availableBytes"))} at {utcnow()}'}))
            self.event('disk-stop', available=d.get('availableBytes'), stage=st['id'])
        if st['resources'].get('gpu') and cg:
            gs = R.gpu_state()
            if gs:
                used = sum(p['usedMiB'] or 0 for p in gs['processes'] if p['pid'] in set(cg.get('pids') or []))
                a['peakVramMiB'] = max(a['peakVramMiB'], used)
        warns = self.budget.totals()['warnings'] if self.budget.caps else []
        for w in warns:
            self.notify('resource-warning', 'hard cap approached', w, key=f'cap-{w.split(":")[0]}', rate_key='cap')

    def on_progress(self, st, att, recs, a):
        last = None
        for r in recs:
            k = r.get('kind')
            if k in ('progress', 'checkpoint'):
                last = r
            if k == 'job':
                a['jobs'] += 1
        upd = {}
        if last:
            upd = {'progress': {k: last.get(k) for k in ('done', 'total', 'unit', 'checkpoint', 'id') if k in last},
                   'lastProgressAt': utcnow()}
        if upd:
            self.st.update(lambda x: x['stages'][st['id']]['attempts'][-1].update(upd))
        if self.m.get('forecast') and any(r.get('kind') in ('job', 'remaining') for r in recs):
            self.run_forecast(st, att)

    # ----- forecasts (advisory unless the manifest declares a binding rule) -----
    def samples_and_remaining(self):
        """Every timing sample of every attempt (incremental: each progress file is read once, from its offset) and the
        latest remaining-work record."""
        cache = self.__dict__.setdefault('fc_cache', {})
        for st in self.m['stages']:
            for f in sorted(glob.glob(os.path.join(self.st.stage_dir(st['id']), 'a*', 'progress.jsonl'))):
                off, smp, rem = cache.get(f, (0, [], None))
                recs, off = read_jsonl(f, off)
                for r in recs:
                    if r.get('kind') == 'job' and r.get('sample'):
                        smp.append(r['sample'])
                    elif r.get('kind') == 'remaining':
                        rem = (r['t'] if 't' in r else '', r.get('remaining'))
                cache[f] = (off, smp, rem)
        samples = [x for f in sorted(cache) for x in cache[f][1]]
        rems = [cache[f][2] for f in sorted(cache) if cache[f][2] is not None]
        remaining = max(rems, key=lambda x: x[0])[1] if rems else None  # the latest record by its time
        return samples, remaining

    def run_forecast(self, st, att):
        fc = self.m['forecast']
        samples, remaining = self.samples_and_remaining()
        if remaining is None:
            return
        key = fc.get('budgetKey', 'gpuJobSeconds')
        spent = self.budget.totals()['spent'].get(key, 0)
        try:
            out = F.estimate(fc['model'], samples, remaining, spent, fc.get('policy'), fc.get('planBoundSeconds'),
                             self.budget.caps.get(key), binding_rule=bool(fc.get('binding')))
        except F.ForecastError as e:
            self.event('forecast-error', error=str(e))
            return
        rec = {'t': utcnow(), 'stage': st['id'], 'attempt': att['attempt'], 'samples': out['drift']['samples'],
               'warmSamples': out['drift']['warmSamples'], 'drift': {k: out['drift'][k] for k in
                                                                     ('evaluation', 'overhead', 'naiveOverhead')},
               'multipliers': out['multipliers'], 'spentSeconds': spent, 'projectedSeconds': out['projectedSeconds'],
               'bestProjectedSeconds': out['bestProjectedSeconds'], 'planBoundSeconds': out['planBoundSeconds'],
               'hardCapSeconds': out['hardCapSeconds'], 'advice': out['advice'], 'zeroRemaining': out['zeroRemaining']}
        from .util import append_jsonl
        append_jsonl(self.st.p('forecast.jsonl'), rec)
        self.st.update(lambda x: x.update({'forecast': rec}))
        if out['advice'] == 'warn':
            self.notify('resource-warning', 'forecast near a bound',
                        f'projected {out["projectedSeconds"] / 3600:.2f} h (plan {fc.get("planBoundSeconds")}, cap '
                        f'{self.budget.caps.get(key)} s) — advisory',
                        key=f'forecast-warn-{int(out["projectedSeconds"] // 3600)}',
                        rate_key='forecast')
        if out['advice'] in ('impossible', 'binding-stop'):
            why = ('completion is impossible within the hard cap: best estimate '
                   f'{out["bestProjectedSeconds"] / 3600:.2f} h > cap') if out['advice'] == 'impossible' else \
                f'the declared binding planning rule is exceeded: {out["projectedSeconds"] / 3600:.2f} h'
            self.event('forecast-stop-requested', why=why)
            self.st.update(lambda x: x.update({'forecastStop': why}))
            adir = self.st.attempt_dir(st['id'], att['attempt'])
            atomic_write_json(os.path.join(adir, 'STOP_REQUESTED'), {'t': utcnow(), 'reason': 'forecast', 'why': why})

    # ----- stopping and finalizing -----
    def request_stop(self, sid, att, reason):
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'stopReason': reason,
                                                                          'stopRequestedAt': utcnow()}))
        att['stopReason'] = reason
        self.event('stop-requested', stage=sid, attempt=att['attempt'], unit=att['unit'], reason=reason)
        S.stop(att['unit'], no_block=True)

    def finalize(self, st, att, props, host_restart=False):
        sid = st['id']
        n = att['attempt']
        adir = self.st.attempt_dir(sid, n)
        exit_rec = read_json(os.path.join(adir, 'exit.json'))
        if exit_rec is None and props.get('LoadState') == 'loaded' and props.get('ActiveState') == 'deactivating':
            return  # still stopping
        # the last progress lines written just before the exit (status, forecast) are processed before classifying
        a = self.act if self.act and self.act.get('attempt') == (sid, n) else self.restore_activity(st, att, adir)
        self.drain_progress(st, att, a, adir)
        tail = ''
        try:
            with open(os.path.join(adir, 'output.txt'), 'rb') as f:
                f.seek(max(0, os.path.getsize(f.name) - 65536))
                tail = f.read().decode('utf-8', 'replace')
        except OSError:
            pass
        sr = att.get('stopReason') or self.status()['stages'][sid]['attempts'][-1].get('stopReason')
        cls = C.classify(st, exit_rec, props, sr, tail, oom_kills=(exit_rec or {}).get('oomKill') or 0,
                         runtime_guard=att.get('runtimeGuard'))
        if host_restart and exit_rec is None:
            cls = {**cls, 'class': 'worker-lost', 'detail': 'host restart: the unit did not survive it'}
        if props.get('LoadState') == 'loaded':
            S.reset_failed(att['unit'])
        atts = self.status()['stages'][sid]['attempts']
        prog = atts[-1].get('progress')
        if prog:
            cls['progressMark'] = f'{prog.get("done")}/{prog.get("checkpoint") or prog.get("id")}'
        else:  # no progress at all during this attempt: the checkpoint state is the previous attempt's
            prev = [h.get('outcome', {}).get('progressMark') for h in atts[:-1] if h.get('outcome')]
            cls['progressMark'] = prev[-1] if prev else 'none'
        peak = max((exit_rec or {}).get('memoryPeakBytes') or 0, (self.act or {}).get('peakMemory', 0)
                   if self.act and self.act.get('attempt') == (sid, n) else 0)
        # budget: the stage reservation and any job reservation of this attempt
        usage = self.usage_reported(adir)
        if att.get('reservation'):
            self.budget.settle(att['reservation'], usage, 'complete' if cls['class'] == 'success' else
                               'interrupted' if cls['class'] in ('worker-lost', 'stall', 'owner-stop', 'owner-pause')
                               else 'failed')
        self.budget.reconcile(lambda o: not ((o.get('stage'), o.get('attempt')) == (sid, n)))
        ssn = self.status()['stages'][sid]
        epoch = ssn.get('retryEpoch', 0)  # an owner `resume --reset-retries` starts a new retry budget
        hist = [h for h in ssn['attempts'][epoch:-1] if h.get('state') == 'ended']
        dec = C.decide(st, self.m['retry'], cls, [h.get('outcome', {}) for h in hist],
                       self.status()['stages'][sid].get('memoryStep', 0), self.headroom)
        outcome = {**cls, **dec, 'peakMemoryBytes': peak or None,
                   'peakVramMiB': (self.act or {}).get('peakVramMiB') if self.act else None}
        if exit_rec is None and not tail:
            outcome['note'] = 'no exit record and no log'
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update(
            {'state': 'ended', 'endedAt': utcnow(), 'exit': exit_rec, 'unitResult': props.get('Result'),
             'outcome': outcome}))
        atomic_write_json(os.path.join(adir, 'attempt.json'), self.status()['stages'][sid]['attempts'][-1])
        self.event('attempt-end', stage=sid, attempt=n, cls=cls['class'], detail=cls['detail'], action=dec['action'],
                   why=dec.get('why'), exitCode=cls['code'], signal=cls['signal'], unitResult=props.get('Result'),
                   peakMemoryBytes=outcome['peakMemoryBytes'])
        self.act = None
        self.st.update(lambda x: x.update({'current': None}))
        act = dec['action']
        if act == 'complete':
            ok, why = self.check_outputs(st, att)
            if not ok:
                return self.fail_closed(sid, 'integrity', f'stage exited 0 but its outputs do not verify: {why}')
            self.complete_stage(st, n)
            if n > 1:
                self.notify('recovery-completed', f'{sid}: recovered', f'stage {sid} completed on attempt {n}',
                            key=f'{sid}-recovered', rate_key=sid)
        elif act in ('retry', 'retry-memory'):
            nxt = time.time() + dec['backoffSeconds']

            def fn(x):
                ss = x['stages'][sid]
                ss['state'] = 'retry-wait'
                ss['nextAttemptAt'] = iso_of(nxt)
                ss['retriesUsed'] = ss.get('retriesUsed', 0) + 1
                if act == 'retry-memory':
                    ss['memoryStep'] = dec['step'] + 1
                x['state'] = 'retry-wait'
                x['stateReason'] = f'{sid}: {dec["why"]}'
                x['lastFailure'] = {'stage': sid, 'attempt': n, 'class': cls['class'], 'detail': cls['detail'],
                                    'at': utcnow()}
            self.st.update(fn)
            self.event('retry-scheduled', stage=sid, attempt=n, nextAttemptAt=iso_of(nxt), why=dec['why'],
                       memory=dec.get('memory'))
            self.notify('failure', f'{sid} attempt {n}: {cls["class"]}',
                        f'{cls["detail"]}; automatic recovery: {dec["why"]}', key=f'{sid}-a{n}-fail', rate_key=sid)
        elif act in ('paused', 'stopped'):
            self.st.update(lambda x: x['stages'][sid].update({'state': 'pending'}))
            self.set_campaign(act, f'{sid}: {dec["why"]}')
        else:
            self.preserve_diagnostics(adir, tail, cls, dec)
            if act == 'blocked':
                self.block(sid, cls['class'], dec['why'])
            else:
                self.fail_closed(sid, cls['class'], dec['why'])

    def usage_reported(self, adir):
        recs = read_jsonl(os.path.join(adir, 'progress.jsonl'))[0]
        u = [r for r in recs if r.get('kind') == 'usage']
        return u[-1].get('amounts') if u else {}

    def preserve_diagnostics(self, adir, tail, cls, dec):
        try:
            with open(os.path.join(adir, 'diagnostics.txt'), 'w') as f:
                f.write(f'class: {cls["class"]}\ndetail: {cls["detail"]}\naction: {dec["action"]}\nwhy: {dec.get("why")}\n'
                        f'--- log tail ---\n{tail[-16000:]}\n')
        except OSError:
            pass

    def check_outputs(self, st, att=None):
        for path, sha in ((att or {}).get('preexistingSeals') or {}).items():
            if not os.path.exists(path) or sha256_file(path) != sha:
                return False, f'a sealed output that existed before the attempt was removed or overwritten: {path}'
        for o in st['outputs']:
            path = resolve(self.m, o['path'])
            if not os.path.exists(path):
                return False, f'declared output {path} is missing'
            if o.get('seal') == 'sidecar':
                ok, why = self.verify_sidecar(path)
                if not ok:
                    return False, why
        v = st.get('verify')
        if v is not None:
            cp = self.run_check(v['command'], 'verify')
            if cp.returncode != 0:
                return False, f'verify command exit {cp.returncode}: {(cp.stdout + cp.stderr).strip()[-300:]}'
        return True, ''

    def complete_stage(self, st, attempt, recovered=False):
        sid = st['id']
        outs = []
        for o in st['outputs']:
            path = resolve(self.m, o['path'])
            outs.append({'path': path, 'sha256': sha256_file(path), 'bytes': os.path.getsize(path),
                         'seal': o.get('seal', 'record')})
        marker = {'t': utcnow(), 'campaign': self.st.cid, 'stage': sid, 'attempt': attempt, 'recovered': recovered,
                  'outputs': outs}
        mp = os.path.join(self.st.stage_dir(sid), 'complete.json')
        if os.path.exists(mp):
            os.chmod(mp, 0o644)
        atomic_write_json(mp, marker, mode=0o444)

        def fn(x):
            ss = x['stages'][sid]
            ss['state'] = 'complete'
            ss['completedAt'] = marker['t']
            ss['recoveredFromOutputs'] = recovered
            ss.pop('nextAttemptAt', None)
            ss.pop('waitingSince', None)
            x['state'] = 'running'
            x['stateReason'] = f'{sid} complete'
        self.st.update(fn)
        self.event('stage-recovered-from-outputs' if recovered else 'stage-complete', stage=sid, attempt=attempt,
                   outputs=[(o['path'], o['sha256']) for o in outs])

    def gate(self, st):
        """The terminal owner-review gate: every completed stage re-verified, the deliverables checked, no worker unit
        of this campaign left running; then COMPLETE (success). Nothing after it is ever started."""
        for x in self.m['stages']:
            if x['kind'] == 'command':
                ok, why = self.verify_marker(x)
                if not ok:
                    return self.fail_closed(st['id'], 'integrity', f'gate: stage {x["id"]}: {why}')
        dels = []
        for d in st.get('deliverables') or []:
            path = resolve(self.m, d['path'])
            if not os.path.exists(path):
                return self.fail_closed(st['id'], 'integrity', f'gate: deliverable {path} is missing')
            h = sha256_file(path)
            if d.get('sha256') and h != d['sha256']:
                return self.fail_closed(st['id'], 'integrity', f'gate: deliverable {path} sha256 {h} ≠ {d["sha256"]}')
            dels.append({'path': path, 'sha256': h, 'bytes': os.path.getsize(path)})
        others = [n for n, act, _ in S.list_units(self.st.unit_prefix())
                  if n.endswith('.service') and n[:-8] != self.unit and act in ('active', 'activating', 'deactivating')]
        if others:
            return self.fail_closed(st['id'], 'integrity', f'gate: units still running: {others}')
        term = {'state': 'complete', 'gate': st['gate'], 'at': utcnow(), 'deliverables': dels,
                'budget': self.budget.totals() if self.budget.caps else None}
        atomic_write_json(self.st.p('terminal.json'), term, mode=0o444)

        def fn(x):
            x['stages'][st['id']]['state'] = 'complete'
            x['stages'][st['id']]['completedAt'] = term['at']
            x['terminal'] = term
        self.st.update(fn)
        self.event('gate-reached', gate=st['gate'], deliverables=dels)
        self.set_campaign('complete', f'stopped at {st["gate"]} for owner review (terminal success; nothing further '
                                      'is started)')
        self.notify('delivery-complete', f'complete — {st["gate"]}', f'all stages complete; {len(dels)} '
                    f'deliverable(s) verified; stopped at {st["gate"]} for owner review', key='gate')

    def fail_closed(self, sid, cls, why):
        def fn(x):
            if sid:
                x['stages'][sid]['state'] = 'failed'
                x['stages'][sid]['reason'] = f'{cls}: {why}'
            x['lastFailure'] = {'stage': sid, 'class': cls, 'detail': why, 'at': utcnow()}
        self.st.update(fn)
        self.event('fail-closed', stage=sid, cls=cls, why=why)
        self.set_campaign('failed', f'{cls}: {why}')
        self.notify('blocker', f'FAILED (needs a human): {cls}', f'{sid or "campaign"}: {why}', key=f'fail-{sid}-{cls}')

    def block(self, sid, cls, why):
        def fn(x):
            if sid:
                x['stages'][sid]['state'] = 'blocked'
                x['stages'][sid]['reason'] = f'{cls}: {why}'
            x['lastFailure'] = {'stage': sid, 'class': cls, 'detail': why, 'at': utcnow()}
        self.st.update(fn)
        self.event('blocked', stage=sid, cls=cls, why=why)
        self.set_campaign('blocked', f'{cls}: {why}')
        self.notify('blocker', f'BLOCKED (owner decision): {cls}', f'{sid or "campaign"}: {why}',
                    key=f'block-{sid}-{cls}')

    def check_watchdog(self):
        now = time.time()
        if now - self.last_watchdog_check < self.mon['watchdogIntervalSeconds']:
            return
        self.last_watchdog_check = now
        w = read_json(os.path.join(self.st.root, 'watchdog.json'))
        age = None if not w else now - (ts_of(w.get('t')) or 0)
        if age is None or age > 3 * self.mon['watchdogIntervalSeconds'] + 30:
            self.event('watchdog-missing', lastPassAge=age)
            self.notify('watchdog-missing', 'watchdog not running',
                        f'no watchdog pass for {int(age) if age else "ever"} s: install or start it '
                        '(campaign.py install-watchdog)', key=f'wd-{int(now // 3600)}', rate_key='watchdog')
