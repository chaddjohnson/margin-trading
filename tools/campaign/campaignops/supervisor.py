"""The persistent campaign supervisor: one deterministic loop that runs a campaign's declared stages to its gate.

It runs as its own transient user unit (<prefix>-<campaign>-supervisor, control slice, Restart=no). Only the watchdog
restarts it. It owns the campaign through an flock on supervisor.lock (a second supervisor exits 73), reconciles the
persisted state on every start (adopting a still-running worker by its systemd InvocationID, finalizing one that ended
while it was gone, verifying completed stages' outputs, charging unsettled reservations), then:
  admission (Git guard, pinned inputs, output reconciliation, preconditions, memory/disk/GPU headroom, budget)
  → launch the attempt unit → monitor (progress, log, CPU, memory, disk, GPU, stall, hard time, forecast)
  → classify the end → complete (outputs verified, marker written) | retry (bounded, persisted) | escalate.
It never edits code, never raises a cap, never starts another assignment, and stops at the terminal gate.

Policy 2.0.0 (OPS01A): it verifies a continue stage's checkpoint with the stage's own verifier before any continuation
and before accepting the stage (F2); it validates the budget ledger at every admission and while a stage runs, and stops
at a safe point on an incident or a corrupt ledger (F1); it enforces monotonic progress milestones (F5) and stops a stage
at a safe point when free disk falls below the reserve during the stage (F6). It only enqueues notifications: delivery is
the watchdog's bounded pass (F4). It records every launch of itself (status.supervisorLaunch) so the watchdog can tell a
missing first heartbeat from a legitimate start (F3).
"""
import glob
import os
import shutil
import zipfile
import subprocess
import sys
import time
import traceback

from . import classify as C
from . import forecast as F
from . import notify as N
from . import progress as P
from . import resources as R
from . import safestop as SS
from . import systemd as S
from .budget import Budget, BudgetError, BudgetRefused
from .manifest import manifest_sha256, resolve
from .store import ACTIVE
from .util import (GiB, MiB, FileLock, LockBusy, append_jsonl, atomic_write_json, boot_id, canonical, fmt_bytes,
                   iso_of, parse_size, read_json, read_jsonl, sha256_bytes, sha256_file, ts_of, utcnow)

EXIT_DUPLICATE = 73
EXIT_INTERNAL = 70
# environment passed from the launching process to the supervisor (tests only, except the notification config path)
PASS_ENV = ('MT_CAMPAIGN_TEST_BOOT_ID', 'MT_CAMPAIGN_NOTIFY_CONFIG', 'MT_CAMPAIGN_TEST_DISK_FILE',
            'MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS')
# supervisor stop reasons that first ask for a safe point (STOP_REQUESTED) and escalate only after the grace period
SAFE_STOP_REASONS = ('disk-reserve', 'budget-incident', 'ledger-integrity')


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
    for k in PASS_ENV:
        if os.environ.get(k):
            env[k] = os.environ[k]
    env.update(env_extra or {})
    S.set_slice(m['units']['controlSlice'], None, None)
    p = S.launch(unit, [ident['python'], '-I', '-B', tool, 'supervise', '--root', store.root, store.cid],
                 slice_name=m['units']['controlSlice'],
                 properties={'MemoryMax': m['units']['supervisorMemoryMax'], 'MemorySwapMax': '0',
                             'KillMode': 'mixed', 'TimeoutStopSec': '30', 'Restart': 'no'},
                 env=env, cwd=store.dir, log=store.p('supervisor.log.txt'),
                 description=f'mt-campaign supervisor {store.cid}', collect=True)
    # the launch record lets the watchdog recognize this exact unit invocation and time its first heartbeat (F3)
    rec = {'at': utcnow(), 'unit': unit, 'invocationId': (p or {}).get('InvocationID'), 'bootId': boot_id(),
           'reason': reason}
    store.update(lambda x: x.update({'supervisorLaunch': rec}))
    store.event('supervisor-launched', unit=unit, reason=reason, invocationId=rec['invocationId'])
    return 'started'


# ----------------------------------------------------------------------------------------------- supervisor ---------
class Supervisor:
    def __init__(self, store):
        self.st = store
        self.m = store.manifest()
        self.ident = store.identity()
        self.mon = self.m['monitor']
        self.budget = Budget.for_campaign(store.dir)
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
        self.deliver_local()

    def deliver_local(self):
        """Local-only mode (no enabled sink): close queued entries at once — no network, so it cannot block. With a
        sink configured, delivery is only the watchdog's bounded pass (F4), never the supervisor's."""
        try:
            cfg = N.load_config()
            if any(x.get('enabled', True) for x in cfg.get('sinks', [])) or not N._pending(self.st.dir):
                return
            N.deliver(self.st.dir, config=cfg, event=self.event)
        except Exception as e:  # never fatal
            self.event('notification-error', detail=f'{type(e).__name__}: {e}')

    def budget_relevant(self):
        return bool(self.budget.caps) or os.path.exists(self.budget.path)

    def budget_summary(self):
        try:
            t = self.budget.totals()
        except BudgetError as e:
            return f'ledger unreadable: {e.reason}'
        parts = [f'{k} committed {t["committed"].get(k, 0)} of cap {cap}' for k, cap in t['caps'].items()]
        if t['incidents']:
            parts.append('open incident(s): ' + ', '.join(f'{i["id"]} ({i["reason"]})' for i in t['incidents']))
        return '; '.join(parts) or 'no caps'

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
            stall = os.environ.get('MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS')
            if stall:  # acceptance tests only: a supervisor that is slow to write its first heartbeat
                self.event('test-supervisor-stall', seconds=float(stall))
                time.sleep(float(stall))
            self.heartbeat(force=True)
            crit = (self.status().get('critical') or {})
            if crit.get('state') == 'unresolved':
                self.event('supervisor-refused-critical', why=crit.get('why'))
                return 0
            self.reconcile()
            while True:
                self.loop += 1
                self.heartbeat()
                self.deliver_local()
                self.check_watchdog()
                s = self.status()
                if s['state'] not in ACTIVE:
                    self.deliver_local()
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
                # never stopped: what runs under the attempt's name is not verifiably this campaign's (F3)
                SS.critical(self.st, self.m, f'unit {att["unit"]} is running with InvocationID '
                                             f'{props.get("InvocationID")}, not the recorded {att.get("invocationId")}'
                                             + (' (recorded in an earlier boot)' if host_restart else '') +
                                             ': foreign or duplicate work — not touched', att['unit'], props)
                return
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
        try:
            charged = self.budget.reconcile(lambda o: live is not None and (o.get('stage'), o.get('attempt')) == live)
        except BudgetError as e:
            return self.fail_closed(None, 'integrity', f'budget ledger: {e.reason}')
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
        # 6. the budget ledger: it must replay (else fail closed) and carry no open incident (else the owner decides)
        if self.budget_relevant():
            bstate, bdetail = self.budget.check()
            if bstate == 'corrupt':
                return self.fail_closed(sid, 'integrity', f'budget ledger: {bdetail} (never repaired automatically)')
            if bstate == 'incident':
                return self.block(sid, 'budget', f'open budget incident(s): {bdetail} — acknowledge with campaign.py '
                                                 'budget acknowledge after review; the caps still bind')
        # 7. the checkpoint a continuation would start from (F2)
        ok, resume = self.checkpoint_gate(st, ss, n)
        if not ok:
            return
        # 8. budget (hard caps; stage-level reservation)
        rid = None
        guard, guard_kind = st['timeouts'].get('maxSeconds'), 'stage'
        if st.get('budget'):
            try:
                rid, tot = self.budget.reserve(f'{sid}-a{n}', st['budget']['reserve'],
                                               owner={'stage': sid, 'attempt': n})
            except BudgetRefused as e:
                return self.block(sid, 'budget', f'admission refused: {e.reason}')
            except BudgetError as e:
                return self.fail_closed(sid, 'integrity', f'budget ledger: {e.reason}')
            gs = st['budget']['reserve'].get('gpuJobSeconds')
            if gs is not None and (guard is None or gs < guard):
                guard, guard_kind = gs, 'budget'
        elif st['resources'].get('gpu') and 'gpuJobSeconds' in self.budget.caps:
            try:
                rem = self.budget.totals()['remaining']['gpuJobSeconds']
            except BudgetError as e:
                return self.fail_closed(sid, 'integrity', f'budget ledger: {e.reason}')
            if rem <= 0:
                return self.block(sid, 'budget', 'the GPU-job-time cap is exhausted')
            if guard is None or rem < guard:
                guard, guard_kind = rem, 'budget'
        # 9. launch
        self.launch_attempt(st, n, mem, rid, guard, guard_kind, resume)

    # ----- checkpoints (F2) -----
    def stage_vars(self, st, n, resume=False, mem=None):
        sid = st['id']
        adir = self.st.attempt_dir(sid, n)
        return {'MT_CAMPAIGN_ID': self.st.cid, 'MT_CAMPAIGN_DIR': self.st.dir, 'MT_STAGE': sid,
                'MT_STAGE_DIR': self.st.stage_dir(sid), 'MT_ATTEMPT': n, 'MT_ATTEMPT_DIR': adir,
                'MT_CHECKPOINT_DIR': self.st.checkpoint_dir(sid),
                'MT_PROGRESS_FILE': os.path.join(adir, 'progress.jsonl'),
                'MT_HEAP_MIB': (mem or {}).get('heapMiB') or '', 'MT_RESUME': '1' if resume else '0',
                'MT_TOOL': os.path.join(self.ident['toolDir'], 'campaign.py'), 'MT_PYTHON': self.ident['python'],
                'MT_WORKDIR': self.m['workdir'], 'MT_STAGE_SHA256': sha256_bytes(canonical(st).encode('utf-8')),
                'MT_MANIFEST_SHA256': self.ident['manifestSha256']}

    def verify_checkpoint(self, st, phase, n):
        """Run the stage's checkpoint verifier (phase resume | final). Returns (ok, detail); records the result."""
        sid = st['id']
        v = st['checkpoint']['verify']
        vars_ = {**self.stage_vars(st, n), 'MT_VERIFY_PHASE': phase}
        env = {'PATH': self.ident['env']['PATH'], 'HOME': self.ident['env']['HOME'], 'MT_CAMPAIGN_ROOT': self.st.root}
        env.update({k: str(x) for k, x in vars_.items()})
        env.update(self.m.get('env') or {})
        env.update(st.get('env') or {})
        argv = self.subst(v['command'], vars_)
        try:
            cp = subprocess.run(argv, cwd=self.m['workdir'], capture_output=True, text=True, env=env,
                                timeout=v.get('timeoutSeconds') or 300)
            code, out = cp.returncode, (cp.stdout + cp.stderr).strip()
        except subprocess.TimeoutExpired:
            code, out = 124, f'checkpoint verifier timed out after {v.get("timeoutSeconds") or 300} s'
        except OSError as e:
            code, out = 127, f'checkpoint verifier could not run: {e}'
        append_jsonl(os.path.join(self.st.stage_dir(sid), 'checkpoint-verify.jsonl'),
                     {'t': utcnow(), 'stage': sid, 'attempt': n, 'phase': phase, 'exit': code, 'output': out[-4000:]})
        if code == 0:
            self.event('checkpoint-verified', stage=sid, attempt=n, phase=phase, detail=out[-300:])
            return True, out
        self.event('checkpoint-rejected', stage=sid, attempt=n, phase=phase, exit=code, detail=out[-600:])
        return False, f'verifier exit {code}: {out[-400:]}'

    def checkpoint_gate(self, st, ss, n):
        """(ok, resume) before attempt n. A restart stage starts clean (its checkpoint is quarantined, never deleted;
        charges are kept). A continue stage continues only from a checkpoint its verifier accepts; a checkpoint that
        an earlier attempt reported but that is now missing fails closed; none at all is a fresh start."""
        sid = st['id']
        ckpt = self.st.checkpoint_dir(sid)
        os.makedirs(ckpt, exist_ok=True)
        files = sorted(os.listdir(ckpt))
        if st['resume'] != 'continue':
            if files:
                q = self.st.p('quarantine', f'{sid}-a{n}-checkpoint-{int(time.time())}')
                os.makedirs(q, exist_ok=True)
                for f in files:
                    shutil.move(os.path.join(ckpt, f), os.path.join(q, f))
                self.event('checkpoint-quarantined', stage=sid, attempt=n, files=len(files), quarantine=q,
                           why='resume "restart": an idempotent rerun from a clean state (charges are kept)')
            return True, False
        reported = [h['attempt'] for h in ss['attempts']
                    if (h.get('progress') or {}).get('checkpoint') or ((h.get('progress') or {}).get('done') or 0) > 0]
        if not files:
            if reported:
                why = (f'the checkpoint of {sid} is missing although attempt(s) {reported} reported checkpointed '
                       'progress: a continuation requires it (never silently restarted)')
                self.event('checkpoint-rejected', stage=sid, attempt=n, phase='resume', detail=why)
                self.fail_closed(sid, 'integrity', f'checkpoint: {why}')
                return False, False
            return True, False
        ok, detail = self.verify_checkpoint(st, 'resume', n)
        if not ok:
            self.fail_closed(sid, 'integrity', f'checkpoint verification failed before attempt {n}: {detail}')
            return False, False
        return True, True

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
                if st.get('checkpoint'):
                    ok, detail = self.verify_checkpoint(st, 'final', n)
                    if not ok:
                        self.fail_closed(st['id'], 'integrity', f'outputs present but the final checkpoint '
                                                                f'verification failed: {detail}')
                        return 'failed'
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

    def launch_attempt(self, st, n, mem, rid, guard, guard_kind, resume=False):
        sid = st['id']
        adir = self.st.attempt_dir(sid, n)
        os.makedirs(adir, exist_ok=True)
        os.makedirs(self.st.checkpoint_dir(sid), exist_ok=True)
        vars_ = self.stage_vars(st, n, resume, mem)
        cmd = st['resumeCommand'] if (resume and st['resume'] == 'continue' and st.get('resumeCommand')) \
            else st['command']
        argv = self.subst(cmd, vars_)
        env = {'PATH': self.ident['env']['PATH'], 'HOME': self.ident['env']['HOME'],
               'MT_CAMPAIGN_ROOT': self.st.root, 'MT_STOP_FILE': os.path.join(adir, 'STOP_REQUESTED')}
        if os.environ.get('MT_CAMPAIGN_TEST_DISK_FILE'):  # acceptance tests only (the injected free-space metric)
            env['MT_CAMPAIGN_TEST_DISK_FILE'] = os.environ['MT_CAMPAIGN_TEST_DISK_FILE']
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
               'preexistingSeals': getattr(self, 'pre_seals', {}) or {}, 'bootId': boot_id()}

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
                try:
                    self.budget.settle(rid, {k: 0 for k in st['budget']['reserve']}, 'not-started')
                except BudgetError as e2:
                    self.event('budget-error', detail=e2.reason)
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
            SS.critical(self.st, self.m, f'unit {att["unit"]} now has InvocationID {props.get("InvocationID")} ≠ '
                                         f'{att.get("invocationId")}: not touched', att['unit'], props)
            return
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
        # a supervisor-requested safe stop (disk reserve, budget incident, ledger) escalates after its grace period
        if att.get('stopReason') in SAFE_STOP_REASONS:
            self.escalate_safe_stop(st, att, now)
        # meaningful progress: a monotonic milestone before each deadline (F5)
        ms = a.get('ms')
        if ms is not None and ms.overdue(now) and not att.get('stopReason'):
            self.event('progress-deadline', stage=sid, attempt=att['attempt'], deadline=iso_of(ms.deadline()),
                       lastMilestoneAt=iso_of(ms.last_at) if ms.last_at else None, lastDone=ms.last_done,
                       milestoneSeconds=ms.every, note='CPU, log output and heartbeats are not progress')
            self.persist_activity(sid, a)
            self.request_stop(sid, att, 'no-progress')
            return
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
             'peakMemory': saved.get('peakMemory', 0), 'peakVramMiB': saved.get('peakVramMiB', 0), 'jobs': 0,
             'ms': P.Milestones(st['progress'], ts_of(att['startedAt']), saved.get('milestones')),
             'nonmono': saved.get('nonmono', 0)}
        if not saved:
            cg = R.cgroup_sample(att.get('controlGroup'))
            a['cpuMark'] = (cg or {}).get('cpuUsageUsec') or 0
        return a

    def activity_view(self, a):
        return {k: (iso_of(a[k]) if a.get(k) else None) for k in ('lastProgress', 'lastLog', 'lastCpu')}

    def persist_activity(self, sid, a):
        keep = {k: a[k] for k in ('lastProgress', 'lastLog', 'lastCpu', 'cpuMark', 'peakMemory', 'peakVramMiB',
                                  'progressOffset')}
        if a.get('ms') is not None:
            keep['milestones'] = a['ms'].state()
            keep['nonmono'] = a.get('nonmono', 0)
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'activity': keep}))

    def record_disk_stop(self, st, d):
        """The runtime reserve is breached: record it once (status.diskStop + event `disk-stop`); no further stage starts
        until the owner resumes. Returns the reason text."""
        r = self.m['resources']
        why = (f'{fmt_bytes(d.get("availableBytes"))} available on {d.get("mount")} ≤ the '
               f'{r["diskReserveGiB"]} GiB hard reserve during {st["id"]}')
        if not self.status().get('diskStop'):
            self.st.update(lambda x: x.update({'diskStop': f'{fmt_bytes(d.get("availableBytes"))} at {utcnow()}'}))
            self.event('disk-stop', available=d.get('availableBytes'), stage=st['id'],
                       injected=bool(d.get('injected')))
        return why

    def disk_breach_at_end(self, st):
        """One disk sample when an attempt ends unsuccessfully: a worker that refused its next job through `helper
        disk-admit` (or failed for lack of space) can end between two supervisor samples, so the breach is recorded
        here as well. Returns the reason, or None."""
        r = self.m['resources']
        try:
            lvl, d = R.disk_level(r['diskPath'], r['diskReserveGiB'], r['diskWarnGiB'])
        except OSError:
            return None
        return self.record_disk_stop(st, d) if lvl == 'STOP' else None

    def sample_resources(self, st, att, a, cg):
        r = self.m['resources']
        try:
            lvl, d = R.disk_level(r['diskPath'], r['diskReserveGiB'], r['diskWarnGiB'])
        except OSError as e:
            lvl, d = 'UNKNOWN', {}
            self.event('disk-sample-error', stage=st['id'], error=str(e)[:300])
        if lvl in ('WARN', 'STOP'):
            self.notify('resource-warning', f'disk {lvl}', f'{fmt_bytes(d.get("availableBytes"))} available '
                        f'(reserve {r["diskReserveGiB"]} GiB, warning {r["diskWarnGiB"]} GiB)', key=f'disk-{lvl}',
                        rate_key='disk')
        if lvl == 'STOP':
            why = self.record_disk_stop(st, d)
            # stop at the next safe point; nothing is ever deleted to make room (STORAGE_POLICY §4)
            self.request_safe_stop(st['id'], att, 'disk-reserve', why)
        if self.budget_relevant():
            bstate, bdetail = self.budget.check()
            if bstate == 'corrupt':
                if att.get('stopReason') != 'ledger-integrity':
                    self.event('budget-ledger-corrupt', stage=st['id'], detail=bdetail[:600])
                self.request_safe_stop(st['id'], att, 'ledger-integrity', f'budget ledger: {bdetail}')
            elif bstate == 'incident':
                if att.get('stopReason') != 'budget-incident':
                    self.event('budget-incident', stage=st['id'], detail=bdetail[:600])
                self.request_safe_stop(st['id'], att, 'budget-incident', bdetail)
        if st['resources'].get('gpu') and cg:
            gs = R.gpu_state()
            if gs:
                used = sum(p['usedMiB'] or 0 for p in gs['processes'] if p['pid'] in set(cg.get('pids') or []))
                a['peakVramMiB'] = max(a['peakVramMiB'], used)
        try:
            warns = self.budget.totals()['warnings'] if self.budget.caps else []
        except BudgetError:
            warns = []
        for w in warns:
            self.notify('resource-warning', 'hard cap approached', w, key=f'cap-{w.split(":")[0]}', rate_key='cap')

    def on_progress(self, st, att, recs, a):
        ms = a.get('ms')
        if ms is not None and ms.enabled():
            now = time.time()
            for r in recs:
                for kind, info in ms.observe(r, now):
                    if kind == 'nonmonotonic':
                        a['nonmono'] = a.get('nonmono', 0) + 1
                        if a['nonmono'] <= 20:  # bounded: a worker repeating itself cannot flood the event log
                            self.event('progress-nonmonotonic', stage=st['id'], attempt=att['attempt'], **info)
                    elif kind in ('phase', 'phase-refused'):
                        self.event('phase-declared' if kind == 'phase' else 'phase-refused', stage=st['id'],
                                   attempt=att['attempt'], **{k: (iso_of(v) if k == 'deadline' and v else v)
                                                              for k, v in info.items()})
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
        try:
            spent = self.budget.totals()['spent'].get(key, 0)
        except BudgetError as e:
            self.event('forecast-error', error=f'budget ledger: {e.reason}')
            return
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

    def request_safe_stop(self, sid, att, reason, why):
        """Ask the attempt to stop at its next safe point (STOP_REQUESTED); escalated after monitor.safeStopGraceSeconds
        by escalate_safe_stop. Idempotent."""
        if att.get('stopReason'):
            return
        grace = self.mon.get('safeStopGraceSeconds', 300)
        until = iso_of(time.time() + grace)
        adir = self.st.attempt_dir(sid, att['attempt'])
        atomic_write_json(os.path.join(adir, 'STOP_REQUESTED'), {'t': utcnow(), 'reason': reason, 'why': why[:600]})
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update(
            {'stopReason': reason, 'stopRequestedAt': utcnow(), 'safeStopUntil': until}))
        att['stopReason'], att['safeStopUntil'] = reason, until
        self.event('stop-requested', stage=sid, attempt=att['attempt'], unit=att['unit'], reason=reason,
                   mode='safe-point', graceSeconds=grace, why=why[:600])
        self.notify('blocker' if reason != 'disk-reserve' else 'resource-warning',
                    f'{sid}: stopping at a safe point ({reason})', why[:600], key=f'safe-{sid}-a{att["attempt"]}-{reason}')

    def escalate_safe_stop(self, st, att, now):
        """After the grace period: a controlled stop of the exact unit; after the stop timeout: SIGKILL of that unit."""
        sid = st['id']
        until = ts_of(att.get('safeStopUntil'))
        if until is None or now < until:
            return
        if not att.get('stopEscalatedAt'):
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'stopEscalatedAt': utcnow()}))
            att['stopEscalatedAt'] = utcnow()
            self.event('safe-stop-escalated', stage=sid, attempt=att['attempt'], unit=att['unit'],
                       reason=att.get('stopReason'), action='stop',
                       note='the worker did not stop at a safe point within the grace period')
            S.stop(att['unit'], no_block=True)
            return
        if not att.get('stopKilledAt') and now > ts_of(att['stopEscalatedAt']) + \
                self.m['units']['stopTimeoutSeconds'] + 15:
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'stopKilledAt': utcnow()}))
            att['stopKilledAt'] = utcnow()
            self.event('safe-stop-escalated', stage=sid, attempt=att['attempt'], unit=att['unit'],
                       reason=att.get('stopReason'), action='kill')
            S.kill(att['unit'], 'SIGKILL', 'all')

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
        if cls['class'] != 'success':
            dwhy = self.disk_breach_at_end(st)
            if dwhy:
                cls = {**cls, 'detail': f'{cls["detail"]}; disk reserve: {dwhy}'}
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
        # budget: the stage reservation (settled from the usage report: reported | partial | missing | malformed) and
        # any job reservation of this attempt still open (charged in full); then the ledger must replay
        ledger_problem = None
        if self.budget_relevant() or att.get('reservation'):
            usage = self.usage_reported(adir)
            try:
                if att.get('reservation'):
                    self.budget.settle(att['reservation'], usage, 'complete' if cls['class'] == 'success' else
                                       'interrupted' if cls['class'] in ('worker-lost', 'stall', 'owner-stop',
                                                                          'owner-pause') else 'failed')
                self.budget.reconcile(lambda o: not ((o.get('stage'), o.get('attempt')) == (sid, n)))
            except BudgetError as e:
                ledger_problem = e.reason
            bstate, bdetail = self.budget.check()
            if ledger_problem or bstate == 'corrupt':
                cls = {**cls, 'class': 'integrity',
                       'detail': f'budget ledger: {ledger_problem or bdetail} (fail closed; never repaired)'}
            elif bstate == 'incident' and cls['class'] != 'success':
                cls = {**cls, 'class': 'budget', 'detail': f'{cls["detail"]}; open budget incident(s): {bdetail}'}
            elif cls['class'] == 'budget':
                refused = [ln.strip() for ln in tail.splitlines() if 'budget refused' in ln]
                cls = {**cls, 'detail': f'{cls["detail"]}; ledger: {self.budget_summary()}' +
                       (f'; worker: {refused[-1][-300:]}' if refused else '')}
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
            if st.get('checkpoint'):
                ok, detail = self.verify_checkpoint(st, 'final', n)
                if not ok:
                    return self.fail_closed(sid, 'integrity', f'final checkpoint verification failed: {detail}')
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
        """The attempt's last usage report: None when it reported none (missing telemetry), else its raw amounts
        (validated by the ledger: invalid values are recorded as malformed telemetry)."""
        recs = read_jsonl(os.path.join(adir, 'progress.jsonl'))[0]
        u = [r for r in recs if r.get('kind') == 'usage']
        return u[-1].get('amounts') if u else None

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
        handoff = None
        if st.get('handoff'):
            path = resolve(self.m, st['handoff']['path'])
            ok, why, entries = verify_zip(path)
            if not ok:
                return self.fail_closed(st['id'], 'integrity', f'gate: handoff ZIP {path}: {why}')
            handoff = {'path': path, 'sha256': sha256_file(path), 'bytes': os.path.getsize(path),
                       'kind': st['handoff']['kind'], 'entries': entries, 'readyAt': utcnow()}
        try:
            btot = self.budget.totals() if self.budget.caps else None
        except BudgetError as e:
            return self.fail_closed(st['id'], 'integrity', f'gate: budget ledger: {e.reason}')
        term = {'state': 'complete', 'gate': st['gate'], 'at': utcnow(), 'deliverables': dels, 'budget': btot}
        if handoff:
            term['handoff'] = handoff
        atomic_write_json(self.st.p('terminal.json'), term, mode=0o444)
        if handoff:
            write_handoff_pending(self.st, handoff, 'gate')
            self.event('handoff-ready', path=handoff['path'], sha256=handoff['sha256'], bytes=handoff['bytes'],
                       handoffKind=handoff['kind'])

        def fn(x):
            x['stages'][st['id']]['state'] = 'complete'
            x['stages'][st['id']]['completedAt'] = term['at']
            x['terminal'] = term
        self.st.update(fn)
        self.event('gate-reached', gate=st['gate'], deliverables=dels)
        # queued (and, in local-only mode, closed) before the terminal state is published
        self.notify('delivery-complete', f'complete — {st["gate"]}', f'all stages complete; {len(dels)} '
                    f'deliverable(s) verified; stopped at {st["gate"]} for owner review' +
                    (f'; handoff ZIP ready ({handoff["bytes"]} B, sha256 {handoff["sha256"][:16]}…) — not yet '
                     'attached in the conversation' if handoff else ''), key='gate')
        self.set_campaign('complete', f'stopped at {st["gate"]} for owner review (terminal success; nothing further '
                                      'is started)')

    def fail_closed(self, sid, cls, why):
        def fn(x):
            if sid:
                x['stages'][sid]['state'] = 'failed'
                x['stages'][sid]['reason'] = f'{cls}: {why}'
            x['lastFailure'] = {'stage': sid, 'class': cls, 'detail': why, 'at': utcnow()}
        self.st.update(fn)
        self.event('fail-closed', stage=sid, cls=cls, why=why)
        self.notify('blocker', f'FAILED (needs a human): {cls}', f'{sid or "campaign"}: {why}', key=f'fail-{sid}-{cls}')
        self.set_campaign('failed', f'{cls}: {why}')

    def block(self, sid, cls, why):
        def fn(x):
            if sid:
                x['stages'][sid]['state'] = 'blocked'
                x['stages'][sid]['reason'] = f'{cls}: {why}'
            x['lastFailure'] = {'stage': sid, 'class': cls, 'detail': why, 'at': utcnow()}
        self.st.update(fn)
        self.event('blocked', stage=sid, cls=cls, why=why)
        self.notify('blocker', f'BLOCKED (owner decision): {cls}', f'{sid or "campaign"}: {why}',
                    key=f'block-{sid}-{cls}')
        self.set_campaign('blocked', f'{cls}: {why}')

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


# ----------------------------------------------------------------------------------------------- handoff ------------
def verify_zip(path):
    """(ok, why, entries): the handoff ZIP exists and every member passes its CRC check."""
    if not os.path.exists(path):
        return False, 'missing', 0
    try:
        with zipfile.ZipFile(path) as z:
            bad = z.testzip()
            n = len(z.infolist())
    except (zipfile.BadZipFile, OSError) as e:
        return False, f'not a readable ZIP ({e})', 0
    if bad:
        return False, f'member {bad} fails its CRC check', n
    return True, '', n


def write_handoff_pending(store, handoff, source):
    """The pending conversation-delivery marker (policy §16): ready ≠ attached in the conversation."""
    rec = {'state': 'ready-not-attached', 'campaign': store.cid, 'source': source, **handoff,
           'note': 'ready, not yet attached in the conversation: the agent attaches this exact file as a '
                   'downloadable file and then records it with campaign.py handoff mark-delivered'}
    atomic_write_json(store.p('handoff-pending.json'), rec)
    return rec
