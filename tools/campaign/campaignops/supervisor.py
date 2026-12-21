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

Policy 2.1.0 (OPS01B):
- B2 An attempt's launch is confirmed only by systemd's answer for that exact unit. Until then the attempt is `starting`,
  and after a client timeout, an unreadable property query or the supervisor's own death it is `uncertain`: it stays
  current, its reservation stays open and nothing else starts. It is resolved only from evidence — the unit running
  with the InvocationID its own launch record (started.json, written by run-attempt before the stage command with the
  supervisor's launch id) names is adopted; a unit that ended with launch evidence is finalized once (reported usage,
  else charged in full); a unit that runs without matching evidence (after launchGraceSeconds) or under another
  InvocationID is a critical state and never touched; only no unit and no evidence (at once after a definite systemd
  error, else after the grace) proves non-execution and releases the reservation at zero. Never by the unit name alone.
- B4 A continue stage's checkpoint must hold at least the high-water mark of checkpointed units the campaign recorded
  (attempt progress, `checkpointDone`, the stage's `verifiedDone`); the verifier receives it as
  MT_CHECKPOINT_EXPECT_DONE and must report its own count (a JSON line with "done"); fewer, or none, fails closed.
- B5 Disk admission inputs are validated: an invalid diskPeakGiB/diskReserveGiB/diskWarnGiB fails the stage closed as
  invalid input, never as a resource refusal and never read as zero. Usage reports with a duplicated counter are
  malformed telemetry.
- B6 The terminal gate refuses while any launch, attempt, safe stop or critical state is unresolved, and it closes the
  budget ledger under the ledger lock only when the ledger replays, every attempt's reservation exists and is closed,
  nothing is open and no cap is exceeded (Budget.gate_close); otherwise no terminal record, no handoff-ready state and no
  success notification are written, and the owner is pointed to a partial or blocked handoff.
- B8 A handoff ZIP is verified on extraction against its own manifest (SHA256SUMS and/or MANIFEST.tsv), not by CRC
  alone, and its name must match its kind (…-handoff.zip, …-partial-handoff[-N].zip, …-blocked-handoff[-N].zip).

MSD1 A05A preparation (opt-in `resources.hostGuard`; campaignops/hostguard.py): the supervisor samples host telemetry
at startup, at every admission (and again before the reservation when time has passed), periodically at
min(resourceSampleSeconds, the thresholds' sampling interval) while the campaign is active, and after every attempt end
and stage transition. A dispatch stop makes admission wait (bounded by admissionWaitSeconds); a hold or a critical
verdict latches the persisted hold record (hold.json), asks the running attempt to stop at its next safe point (stop
reasons host-hold / host-critical, escalated after safeStopGraceSeconds like the other safe stops) and blocks
(`resource-hold`) or fails (`resource-critical`) the campaign. A latched record found at any start is acted on the same
way; only `campaign.py resume --note` after the recovery criteria clears it. With the guard, an OOM event in an attempt
is `resource-critical` (never retried). Without the block nothing here runs.
"""
import glob
import json
import os
import re
import shutil
import tempfile
import zipfile
import subprocess
import sys
import time
import traceback

from . import classify as C
from . import faults as FX
from . import forecast as F
from . import hostguard as HG
from . import notify as N
from . import progress as P
from . import resources as R
from . import safestop as SS
from . import systemd as S
from .attempt import launch_evidence, read_usage
from .budget import Budget, BudgetError, BudgetRefused
from .manifest import disk_limits_problem, disk_peak_problem, manifest_sha256, resolve
from .store import ACTIVE
from .util import (GiB, MiB, FileLock, LockBusy, append_jsonl, atomic_write_json, boot_id, canonical, fmt_bytes,
                   iso_of, parse_size, read_json, read_jsonl, sha256_bytes, sha256_file, ts_of, utcnow)

EXIT_DUPLICATE = 73
EXIT_INTERNAL = 70


class CriticalPending(Exception):
    """An unresolved critical state was recorded (by the watchdog, another process) after this supervisor last checked:
    the guarded status write that found it applied nothing, and the supervisor yields (policy 2.1.1, SD05 review R1)."""
# environment passed from the launching process to the supervisor (tests only, except the notification config path)
PASS_ENV = ('MT_CAMPAIGN_TEST_BOOT_ID', 'MT_CAMPAIGN_NOTIFY_CONFIG', 'MT_CAMPAIGN_TEST_DISK_FILE',
            'MT_CAMPAIGN_TEST_SUPERVISOR_STALL_SECONDS', FX.ENV, HG.TEST_HOST_ENV)
# supervisor stop reasons that first ask for a safe point (STOP_REQUESTED) and escalate only after the grace period
SAFE_STOP_REASONS = ('disk-reserve', 'budget-incident', 'ledger-integrity', 'host-hold', 'host-critical')
UNCONFIRMED = ('starting', 'uncertain')  # an attempt whose launch systemd has not (yet) confirmed (B2)
PARTIAL_HINT = ('nothing is marked complete; deliver what exists as a partial or blocked handoff (campaign.py handoff '
                'register --kind partial|blocked, policy §16)')


# ----------------------------------------------------------------------------------------------- launching ----------
def launch_supervisor(store, reason, env_extra=None, props=None):
    """Start the campaign's supervisor unit unless one is running. Returns 'started' | 'already-running'. `props`: the
    unit's properties as the caller has just read them (the watchdog reads before it records a relaunch attempt)."""
    m = store.manifest()
    ident = store.identity()
    unit = store.supervisor_unit()
    props = S.show(unit) if props is None else props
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
    if FX.hit('supervisor-launch', store) == 'fail':
        raise S.SystemdError(f'injected test fault: systemd-run of {unit} refused (simulated launch failure)')
    S.start(unit, [ident['python'], '-I', '-B', tool, 'supervise', '--root', store.root, store.cid],
            slice_name=m['units']['controlSlice'],
            properties={'MemoryMax': m['units']['supervisorMemoryMax'], 'MemorySwapMax': '0',
                        'KillMode': 'mixed', 'TimeoutStopSec': '30', 'Restart': 'no'},
            env=env, cwd=store.dir, log=store.p('supervisor.log.txt'),
            description=f'mt-campaign supervisor {store.cid}', collect=True)
    # the launch record lets the watchdog recognize this exact unit invocation and time its first heartbeat (F3); a
    # property read that fails after a successful start leaves the InvocationID unknown, never the launch unrecorded
    try:
        p = S.show(unit)
    except S.SystemdError as e:
        p = {}
        store.event('supervisor-launch-unconfirmed', unit=unit, error=str(e)[:300])
    rec = {'at': utcnow(), 'unit': unit, 'invocationId': (p or {}).get('InvocationID') or None, 'bootId': boot_id(),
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
        # startup reconciliation could not list this campaign's units authoritatively (F2): no step runs until it can
        self.reconcile_pending = False
        self.pending_host_restart = False
        self.hg = HG.Guard.for_campaign(store.dir, store.cid, self.m)  # MSD1 A05A host guard (None: not declared)
        # systemd gives every service process its own InvocationID; the property read is only a fallback
        self.invocation = os.environ.get('INVOCATION_ID') or S.show(self.unit, ('InvocationID',)).get('InvocationID', '')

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

    def guarded_update(self, fn):
        """A status write that never overrides an unresolved critical state recorded by another process (the
        watchdog's escalation, SD05 review R1): checked under the state lock, so the write either precedes the
        escalation or applies nothing and raises CriticalPending (the supervisor then yields). Every campaign-level
        state change, the launch record, a stage completion and the terminal publication go through it."""
        def g(x):
            c = x.get('critical') or {}
            if c.get('state') == 'unresolved':
                raise CriticalPending(c.get('why') or 'unresolved critical state')
            fn(x)
        return self.st.update(g)

    def set_campaign(self, state, reason, **extra):
        def fn(s):
            s['state'] = state
            s['stateReason'] = reason
            s['stateAt'] = utcnow()
            s.update(extra)
        self.guarded_update(fn)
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
            self.hostguard_tick('startup', force=True)  # a latched hold is acted on before anything is admitted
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
                if self.reconcile_pending:  # F2: retried (bounded by reconcile_units' escalation)
                    self.reconcile_units()
                    s = self.status()
                    if s['state'] not in ACTIVE:
                        continue
                if self.hg is not None and self.hostguard_tick():
                    s = self.status()
                    if s['state'] not in ACTIVE:
                        continue
                self.step(s)  # while the listing is unknown it only monitors the current attempt (review R4)
                time.sleep(self.mon['pollSeconds'])
        except CriticalPending as e:  # the watchdog escalated after this supervisor last checked (review R1)
            self.event('supervisor-yields-critical', why=str(e)[:500],
                       note='nothing was written over the critical state; the supervisor exits')
            self.heartbeat(force=True)
            return 0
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
        if cur and s['stages'][cur['stage']]['attempts'][-1].get('state') in UNCONFIRMED:
            # an unconfirmed launch (the previous supervisor died, or systemd's answer was lost): resolved only from
            # systemd and the attempt's own launch evidence, never by the unit name alone (B2)
            st = self.stage(cur['stage'])
            r = self.resolve_launch(st, s['stages'][cur['stage']]['attempts'][-1], host_restart=host_restart)
            if r in ('critical', 'failed', 'not-started'):
                return
        elif cur:
            st = self.stage(cur['stage'])
            att = s['stages'][cur['stage']]['attempts'][-1]
            try:
                props = self.show_attempt(att['unit'])
            except S.SystemdError as e:  # a failed read is not evidence that the worker is gone (B2): bounded wait
                props = None
                if self.query_failed(st['id'], att, e) == 'critical':
                    return
            if props is None:  # the unit listing below still runs (review R2): the attempt itself is kept
                pass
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
        self.pending_host_restart = host_restart
        return self.reconcile_units()

    def reconcile_units(self):
        """The rest of reconciliation, retried while the units cannot be listed (F2): orphans — only from an
        authoritative listing; a failed or unusable one is UNKNOWN, so nothing is admitted, no orphan is cleared and no
        reservation is charged or released until it succeeds (bounded: list_campaign_units escalates) — then the
        reservations of attempts that are not live."""
        host_restart = self.pending_host_restart
        s = self.status()
        cur = s.get('current')
        keep = {self.unit}
        if cur:
            keep.add(s['stages'][cur['stage']]['attempts'][-1]['unit'])
        units = self.list_campaign_units('reconcile')
        if units is None:
            self.reconcile_pending = True
            return
        self.reconcile_pending = False
        for name, active, _sub in units:
            if name.endswith('.service') and name[:-8] not in keep and S.is_running_state(active):
                return self.fail_closed(None, 'integrity', f'orphan unit {name} of this campaign is running '
                                                           f'({active}): duplicate work is never started next to it')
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

    # ----- unit enumeration (F2) -----
    def list_campaign_units(self, where):
        """This campaign's units from an authoritative listing, or None when the listing failed or was unusable (an
        UNKNOWN answer, never an empty one). The uncertainty is persisted (status.enumeration: onset, count, last
        reason) and bounded by monitor.launchQueryFailSeconds (the existing query-failure bound): at the first check at
        or after it, the campaign enters the unresolved critical state."""
        try:
            if FX.hit('list-units', self.st, where=where) == 'fail':  # acceptance tests only (faults.py)
                raise S.SystemdEnumerationError(f'systemctl --user list-units {self.st.unit_prefix()}*: injected '
                                                'failure (test-only)')
            units = S.list_units(self.st.unit_prefix())
        except S.SystemdError as e:
            self.enumeration_failed(where, e)
            return None
        en = self.status().get('enumeration') or {}
        if en.get('failingSince'):
            now = time.time()
            rec = {'failingSince': None, 'failures': 0, 'lastSuccessAt': iso_of(now),
                   'previous': {k: en.get(k) for k in ('failingSince', 'failures', 'lastError', 'where')}}
            self.st.update(lambda x: x.update({'enumeration': rec}))
            self.event('unit-enumeration-recovered', where=where, failingSince=en.get('failingSince'),
                       failures=en.get('failures'))
        return units

    def enumeration_failed(self, where, err):
        now = time.time()
        en = dict(self.status().get('enumeration') or {})
        first = en.get('failingSince') or iso_of(now)
        n = (en.get('failures') or 0) + 1
        limit = self.mon.get('launchQueryFailSeconds', 600)
        en.update({'failingSince': first, 'failures': n, 'lastError': str(err)[:500], 'lastFailureAt': iso_of(now),
                   'where': where, 'boundSeconds': limit})
        self.st.update(lambda x: x.update({'enumeration': en}))
        if n == 1:
            self.event('unit-enumeration-failed', where=where, error=str(err)[:500], boundSeconds=limit,
                       note='which units of this campaign run is unknown: nothing is admitted, cleared, released or '
                            'published until a listing succeeds')
        elapsed = now - (ts_of(first) or now)
        if elapsed >= limit:
            SS.critical(self.st, self.m, f'the units of this campaign could not be listed for {int(elapsed)} s ({n} '
                                         f'failed listings since {first}, {where}; last: {str(err)[:300]}): orphan or '
                                         'duplicate work can be neither ruled out nor confirmed',
                        self.unit, {'InvocationID': self.invocation}, kind='enumeration')
            return 'critical'
        return 'unknown'

    def critical_unresolved(self):
        return ((self.status().get('critical') or {}).get('state')) == 'unresolved'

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
        if self.critical_unresolved():  # F1: an escalation since `s` was read (a stale view never launches anything)
            return
        cur = s.get('current')
        if cur:  # monitored even while the startup listing is unknown (review R4): it decides from this unit only
            st = self.stage(cur['stage'])
            att = s['stages'][cur['stage']]['attempts'][-1]
            return self.monitor(st, att)
        ctl = s.get('control') or {}
        if ctl.get('stop'):
            return self.set_campaign('stopped', f'owner stop ({ctl["stop"].get("by", "owner")}) at a stage boundary')
        if ctl.get('pause'):
            return self.set_campaign('paused', f'owner pause ({ctl["pause"].get("by", "owner")}) at a stage boundary')
        if self.reconcile_pending:  # F2: no authoritative unit listing since startup: nothing is admitted, no gate
            return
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
        # 5. resources (B5: invalid disk inputs are invalid input, never a resource refusal and never read as zero)
        bad = disk_peak_problem(st['resources'].get('diskPeakGiB', 0)) or disk_limits_problem(self.m['resources'])
        if bad:
            return self.fail_closed(sid, 'invalid-input', f'disk admission input: {bad} (not a resource refusal: the '
                                                          'stored manifest is invalid; nothing was launched)')
        mem = self.memory_of(st, ss.get('memoryStep', 0))
        if self.hg is not None and not self.hostguard_admission(st, mem):  # MSD1 A05A host guard
            return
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
        # 8. budget (hard caps; stage-level reservation) — never while the campaign is critical (F1)
        if self.critical_unresolved():
            return
        if self.hg is not None and self.hg.due() and not self.hostguard_admission(st, mem):  # time has passed (F2)
            return
        rid = None
        guard, guard_kind = st['timeouts'].get('maxSeconds'), 'stage'
        if st.get('budget'):
            # RF1: the GPU-job-time reservation is a runtime guard only for a stage that declares its GPU; a CPU-only
            # stage's zero reservation never becomes a 1-second guard (the manifest refuses mislabeling and
            # sub-second GPU reservations; this re-check fails closed before anything is reserved)
            gs = st['budget']['reserve'].get('gpuJobSeconds')
            is_gpu = bool(st['resources'].get('gpu'))
            if gs is not None and ((is_gpu and gs < 1) or (not is_gpu and gs > 0)):
                return self.fail_closed(sid, 'integrity', f'GPU-job-time reservation {gs!r} is invalid for a '
                                                          f'{"GPU" if is_gpu else "CPU-only"} stage (RF1)')
            try:
                rid, tot = self.budget.reserve(f'{sid}-a{n}', st['budget']['reserve'],
                                               owner={'stage': sid, 'attempt': n})
            except BudgetRefused as e:
                return self.block(sid, 'budget', f'admission refused: {e.reason}')
            except BudgetError as e:
                return self.fail_closed(sid, 'integrity', f'budget ledger: {e.reason}')
            if is_gpu and gs is not None and (guard is None or gs < guard):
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

    def checkpoint_high_water(self, ss):
        """The most checkpointed units the campaign ever recorded for a stage (B4): attempt progress that names a
        checkpoint, each attempt's checkpointDone, and the stage's verifiedDone. A checkpoint never shrinks below it."""
        hw = ss.get('verifiedDone') or 0
        for h in ss.get('attempts') or []:
            p = h.get('progress') or {}
            for v in ((p.get('done') if p.get('checkpoint') else None), h.get('checkpointDone')):
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    hw = max(hw, v)
        return int(hw) if float(hw).is_integer() else hw

    @staticmethod
    def reported_done(out):
        """The count a verifier reports on its last JSON line with "done" (contract 2.1.0), else None."""
        for line in reversed((out or '').splitlines()):
            line = line.strip()
            if not line.startswith('{'):
                continue
            try:
                d = json.loads(line)
            except ValueError:
                continue
            v = d.get('done') if isinstance(d, dict) else None
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                return v
        return None

    def verify_checkpoint(self, st, phase, n, expect_done=None):
        """Run the stage's checkpoint verifier (phase resume | final). Returns (ok, detail); records the result. The
        verifier must accept the checkpoint AND report at least the recorded high-water mark of checkpointed units."""
        sid = st['id']
        v = st['checkpoint']['verify']
        if expect_done is None:
            expect_done = self.checkpoint_high_water(self.status()['stages'][sid])
        vars_ = {**self.stage_vars(st, n), 'MT_VERIFY_PHASE': phase}
        env = {'PATH': self.ident['env']['PATH'], 'HOME': self.ident['env']['HOME'], 'MT_CAMPAIGN_ROOT': self.st.root,
               'MT_CHECKPOINT_EXPECT_DONE': str(expect_done)}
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
        done = self.reported_done(out) if code == 0 else None
        if code == 0 and expect_done and done is None:
            code, out = 1, (out + f'\nthe verifier did not report its count of checkpointed units (a JSON line with '
                            f'"done", contract 2.1.0) while the campaign recorded {expect_done}: refused').strip()
        elif code == 0 and done is not None and done < expect_done:
            code, out = 1, (out + f'\nthe checkpoint holds {done} checkpointed unit(s), the campaign recorded '
                            f'{expect_done}: a lost tail is never resumed or accepted').strip()
        append_jsonl(os.path.join(self.st.stage_dir(sid), 'checkpoint-verify.jsonl'),
                     {'t': utcnow(), 'stage': sid, 'attempt': n, 'phase': phase, 'exit': code, 'expectDone': expect_done,
                      'done': done, 'output': out[-4000:]})
        if code == 0:
            if done is not None:
                self.st.update(lambda x: x['stages'][sid].update(
                    {'verifiedDone': max(done, x['stages'][sid].get('verifiedDone') or 0)}))
            self.event('checkpoint-verified', stage=sid, attempt=n, phase=phase, expectDone=expect_done, done=done,
                       detail=out[-300:])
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
        ok, detail = self.verify_checkpoint(st, 'resume', n, expect_done=self.checkpoint_high_water(ss))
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
        peak = st['resources'].get('diskPeakGiB', 0) * GiB  # validated by admit_and_launch (B5)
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
        self.guarded_update(fn)
        if s.get('state') != 'waiting':
            self.event('admission-waiting', stage=sid, why=why)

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
        launch_id = os.urandom(8).hex()
        env = {'PATH': self.ident['env']['PATH'], 'HOME': self.ident['env']['HOME'],
               'MT_CAMPAIGN_ROOT': self.st.root, 'MT_STOP_FILE': os.path.join(adir, 'STOP_REQUESTED'),
               'MT_LAUNCH_ID': launch_id,
               'MT_CHECKPOINT_EXPECT_DONE': str(self.checkpoint_high_water(self.status()['stages'][sid])
                                                if st.get('resume') == 'continue' else 0)}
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
               'launchId': launch_id, 'launchAt': utcnow(),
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
        self.guarded_update(pre)  # persisted before systemd-run (B2); refused once critical (review R1): no launch
        if FX.hit('attempt-start', self.st, stage=sid, attempt=n) == 'bad-property':
            unit_props['MemoryMax'] = 'not-a-size'  # test-only: systemd refuses to create the unit (definite error)
        try:
            S.start(unit, [self.ident['python'], '-I', '-B', vars_['MT_TOOL'], 'run-attempt', '--attempt-dir',
                           adir, '--'] + argv,
                    slice_name=u['workSlice'], properties=unit_props, env=env, cwd=self.m['workdir'],
                    log=os.path.join(adir, 'output.txt'), description=f'mt-campaign {self.st.cid} {sid} a{n}')
            fault = FX.hit('attempt-after-start', self.st, stage=sid, attempt=n)
            if fault == 'exit':
                os._exit(EXIT_INTERNAL)  # test-only: the supervisor dies before it records the identity
            if fault == 'timeout':
                raise S.SystemdTimeout('injected test fault: systemd-run timed out after the unit was started')
        except S.SystemdTimeout as e:
            self.mark_uncertain(sid, n, f'systemd-run: {e}')
            return self.resolve_launch(st, self.status()['stages'][sid]['attempts'][-1])
        except S.SystemdError as e:
            self.mark_uncertain(sid, n, f'systemd-run: {e}', definite=True)
            return self.resolve_launch(st, self.status()['stages'][sid]['attempts'][-1])
        try:
            p = self.show_attempt(unit)
        except S.SystemdError as e:
            return self.mark_uncertain(sid, n, f'the unit was started but its properties could not be read: {e}')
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
    # ----- unconfirmed launches (B2) -----
    def show_attempt(self, unit):
        """An attempt unit's properties (the acceptance harness may inject a read failure here; faults.py)."""
        if FX.hit('attempt-show', self.st, unit=unit) == 'fail':
            raise S.SystemdError(f'injected test fault: the properties of {unit} could not be read')
        return S.show(unit)

    def mark_uncertain(self, sid, n, why, definite=False):
        upd = {'state': 'uncertain', 'launchError': why[:600], 'launchDefinite': definite, 'uncertainSince': utcnow()}
        self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update(upd))
        self.event('attempt-launch-uncertain', stage=sid, attempt=n, why=why[:600], definite=definite,
                   note='the attempt stays current and its reservation open until systemd and its launch evidence '
                        'decide what happened')
        return 'uncertain'

    def query_failed(self, sid, att, err):
        """A failed property read of an attempt unit: bounded (monitor.launchQueryFailSeconds), then critical."""
        now = time.time()
        first = att.get('queryFailingSince')
        if not first:
            first = utcnow()
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'queryFailingSince': first}))
            att['queryFailingSince'] = first
            self.event('attempt-query-failed', stage=sid, attempt=att['attempt'], unit=att['unit'], error=str(err)[:300])
        limit = self.mon.get('launchQueryFailSeconds', 600)
        if now - (ts_of(first) or now) > limit:
            SS.critical(self.st, self.m, f'the state of attempt unit {att["unit"]} could not be read for '
                                         f'{int(now - ts_of(first))} s: its execution can be neither confirmed nor '
                                         'ruled out', att['unit'], {})
            return 'critical'
        return 'query-failed'

    def adopt(self, sid, att, props, source):
        upd = {'state': 'running', 'invocationId': props.get('InvocationID'), 'mainPid': props.get('MainPID'),
               'controlGroup': props.get('ControlGroup'), 'adoptedFrom': source}
        self.st.update(lambda x: (x['stages'][sid]['attempts'][-1].update(upd),
                                  x['stages'][sid]['attempts'][-1].pop('queryFailingSince', None)))
        self.event('attempt-adopted', stage=sid, attempt=att['attempt'], unit=att['unit'],
                   invocationId=props.get('InvocationID'), mainPid=props.get('MainPID'), source=source)
        self.act = None

    def resolve_launch(self, st, att, host_restart=False):
        """Decide an unconfirmed launch from systemd and the attempt's launch evidence (B2). Returns adopted | waiting |
        query-failed | finalized | not-started | critical | failed."""
        sid, n, unit = st['id'], att['attempt'], att['unit']
        adir = self.st.attempt_dir(sid, n)
        try:
            props = self.show_attempt(unit)
        except S.SystemdError as e:
            return self.query_failed(sid, att, e)
        if att.get('queryFailingSince'):
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].pop('queryFailingSince', None))
        ev, p1 = launch_evidence(adir, att)
        xev, p2 = launch_evidence(adir, att, 'exit.json')
        running, inv = S.is_running(props), props.get('InvocationID') or ''
        now = time.time()
        since = ts_of(att.get('launchAt') or att.get('startedAt')) or now
        grace = self.mon.get('launchGraceSeconds', 60)
        if p1 or p2:
            if running:
                SS.critical(self.st, self.m, f'unit {unit} is running but the launch evidence in its attempt directory '
                                             f'is not this attempt\'s ({p1 or p2}): not touched', unit, props)
                return 'critical'
            self.fail_closed(sid, 'integrity', f'attempt {n}: launch evidence does not belong to it ({p1 or p2})')
            return 'failed'
        if running:
            if ev and inv and ev.get('invocationId') == inv and not host_restart:
                self.adopt(sid, att, props, 'launch evidence (started.json: launch id and InvocationID)')
                return 'adopted'
            if ev:
                SS.critical(self.st, self.m, f'unit {unit} runs InvocationID {inv or "?"}, but attempt {n}\'s launch '
                                             f'evidence names {ev.get("invocationId")}: foreign or duplicate work — '
                                             'not touched', unit, props)
                return 'critical'
            if now - since < grace:
                return 'waiting'
            SS.critical(self.st, self.m, f'unit {unit} has been running for over {grace} s without launch evidence of '
                                         f'attempt {n} (launch {att.get("launchId")}): never adopted by its name alone '
                                         '— not touched', unit, props)
            return 'critical'
        if ev or xev:
            src = ev or xev
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update(
                {'state': 'running', 'invocationId': src.get('invocationId'), 'adoptedFrom': 'launch evidence (ended)'}))
            self.event('attempt-identity-recovered', stage=sid, attempt=n, unit=unit,
                       invocationId=src.get('invocationId'), note='the attempt ran and ended while its launch was '
                                                                  'unconfirmed: finalized from its own records')
            self.finalize(st, self.status()['stages'][sid]['attempts'][-1], props, host_restart=host_restart)
            return 'finalized'
        if not att.get('launchDefinite') and now - since < grace:
            return 'waiting'
        # no unit and no launch evidence: the stage command never ran (run-attempt writes its evidence first)
        why = (f'attempt {n} was never executed: {att.get("launchError") or "launch unconfirmed"}; systemd reports '
               f'{props.get("LoadState")}/{props.get("ActiveState")} and there is no launch evidence')
        self.st.update(lambda x: (x['stages'][sid]['attempts'][-1].update(
            {'state': 'ended', 'endedAt': utcnow(), 'launchOutcome': 'not-started'}), x.update({'current': None})))
        rid = att.get('reservation')
        if rid:
            try:
                self.budget.settle(rid, {k: 0 for k in (st.get('budget') or {}).get('reserve') or {}}, 'not-started')
            except BudgetError as e2:
                self.event('budget-error', detail=e2.reason)
        self.event('attempt-not-started', stage=sid, attempt=n, unit=unit, reservation=rid, why=why)
        self.fail_closed(sid, 'launch', why)
        return 'not-started'

    def monitor(self, st, att):
        sid = st['id']
        if att.get('state') in UNCONFIRMED:
            return self.resolve_launch(st, att)
        try:
            props = self.show_attempt(att['unit'])
        except S.SystemdError as e:
            return self.query_failed(sid, att, e)
        if att.get('queryFailingSince'):
            self.st.update(lambda x: x['stages'][sid]['attempts'][-1].pop('queryFailingSince', None))
            att.pop('queryFailingSince', None)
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
        ck = [r.get('done') for r in recs if r.get('kind') == 'checkpoint' and isinstance(r.get('done'), (int, float))
              and not isinstance(r.get('done'), bool)]
        if ck:  # the high-water mark of checkpointed units (B4)
            prev = self.status()['stages'][st['id']]['attempts'][-1].get('checkpointDone') or 0
            upd['checkpointDone'] = max(ck + [prev])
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
        if self.hg is not None:  # MSD1 A05A: an OOM event is critical for a guarded campaign (never retried)
            cls = self.hostguard_classify(sid, n, cls, exit_rec)
            self.hg.force('attempt-end')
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
            usage, conflicts = read_usage(adir)
            if conflicts:
                self.event('usage-telemetry-ambiguous', stage=sid, attempt=n, reservation=att.get('reservation'),
                           conflicts={k: [str(v)[:200] for v in vs][:20] for k, vs in list(conflicts.items())[:20]},
                           note='malformed telemetry: charged at least the reservation and the largest valid value; '
                                'the raw progress.jsonl is kept in the attempt directory')
            try:
                if att.get('reservation'):
                    self.budget.settle(att['reservation'], usage, 'complete' if cls['class'] == 'success' else
                                       'interrupted' if cls['class'] in ('worker-lost', 'stall', 'owner-stop',
                                                                          'owner-pause') else 'failed',
                                       conflicts=conflicts or None)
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
            self.guarded_update(fn)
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
        """The attempt's last usage report (amounts only; read_usage also returns duplicated counters)."""
        return read_usage(adir)[0]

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
        if self.critical_unresolved():  # nothing is marked complete while critical (review R1); re-checked below
            raise CriticalPending((self.status().get('critical') or {}).get('why') or 'unresolved critical state')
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
        self.guarded_update(fn)
        self.event('stage-recovered-from-outputs' if recovered else 'stage-complete', stage=sid, attempt=attempt,
                   outputs=[(o['path'], o['sha256']) for o in outs])
        if self.hg is not None:
            self.hg.force('stage-transition')

    def unresolved(self, s):
        """Why the campaign cannot be terminal yet (B6): an unresolved critical state, safe stop, current attempt or
        an attempt that never ended (an unconfirmed launch included). None when nothing is unresolved."""
        if (s.get('critical') or {}).get('state') == 'unresolved':
            return f'an unresolved critical state ({s["critical"].get("why")})'
        if (s.get('safeStop') or {}).get('phase') in SS.ACTIVE_PHASES:
            return f'a safe stop is still in progress ({s["safeStop"].get("phase")})'
        if s.get('current'):
            return f'attempt {s["current"]} is still current'
        for sid, ss in s['stages'].items():
            for a in ss.get('attempts') or []:
                if a.get('state') != 'ended':
                    return f'{sid} attempt {a.get("attempt")} never ended (state {a.get("state")}): its execution and ' \
                           'charges are unresolved'
        return None

    def gate(self, st):
        """The terminal owner-review gate: nothing unresolved, every completed stage re-verified, the deliverables
        checked, no worker unit of this campaign left running, the handoff verified, and — last, under the ledger lock —
        the budget ledger closed (B6); then COMPLETE (success). Nothing after it is ever started."""
        s = self.status()
        why = self.unresolved(s)
        if why:
            return self.fail_closed(st['id'], 'integrity', f'gate: {why} — {PARTIAL_HINT}')
        # no worker unit of this campaign may still run: only an authoritative listing says so (F2); an unknown one
        # publishes nothing and is retried (bounded by list_campaign_units' escalation)
        units = self.list_campaign_units('gate')
        if units is None:
            return
        others = [n for n, act, _ in units if n.endswith('.service') and n[:-8] != self.unit
                  and S.is_running_state(act)]
        if others:
            return self.fail_closed(st['id'], 'integrity', f'gate: units still running: {others}')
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
        from . import storage as SG
        sok, swhy, ssum = SG.gate_check(self.m, self.st.dir, self.ident)
        if not sok:
            return self.fail_closed(st['id'], 'integrity', f'gate: storage maintenance (policy 2.2.0): {swhy} — '
                                                           f'{PARTIAL_HINT}')
        handoff = None
        if st.get('handoff'):
            path = resolve(self.m, st['handoff']['path'])
            bad = handoff_name_problem(path, st['handoff']['kind'])
            if bad:
                return self.fail_closed(st['id'], 'integrity', f'gate: handoff ZIP: {bad}')
            ok, why, entries = verify_zip(path)
            if not ok:
                return self.fail_closed(st['id'], 'integrity', f'gate: handoff ZIP {path}: {why}')
            handoff = {'path': path, 'sha256': sha256_file(path), 'bytes': os.path.getsize(path),
                       'kind': st['handoff']['kind'], 'entries': entries, 'readyAt': utcnow()}
        res = self.budget.gate_close([a.get('reservation') for x in s['stages'].values() for a in x.get('attempts') or []
                                      if a.get('reservation')])
        if res['verdict'] == 'failed':
            return self.fail_closed(st['id'], 'integrity', f'gate: budget: {res["detail"]} — {PARTIAL_HINT}')
        if res['verdict'] != 'ok':
            return self.block(st['id'], 'budget', f'gate: budget: {res["detail"]} — {PARTIAL_HINT}')
        self.event('budget-closed', close=(res.get('close') or {}).get('id'), detail=res['detail'],
                   spent=(res.get('totals') or {}).get('spent'))
        btot = res['totals'] if self.budget.caps else None
        term = {'state': 'complete', 'gate': st['gate'], 'at': utcnow(), 'deliverables': dels, 'budget': btot,
                'ledgerClose': (res.get('close') or {}).get('id'), 'storage': ssum}
        if handoff:
            term['handoff'] = handoff
        reason = f'stopped at {st["gate"]} for owner review (terminal success; nothing further is started)'

        def publish(x):
            # one transaction under the state lock, after the critical check (review R1): an escalation either came
            # first (nothing below happens) or comes after the complete state (it never overrides it, safestop.critical)
            atomic_write_json(self.st.p('terminal.json'), term, mode=0o444)
            if handoff:
                write_handoff_pending(self.st, handoff, 'gate')
            # queued (and, in local-only mode, closed) before the terminal state is published (the status write
            # follows this function); the notification store takes no state lock
            self.notify('delivery-complete', f'complete — {st["gate"]}', f'all stages complete; {len(dels)} '
                        f'deliverable(s) verified; stopped at {st["gate"]} for owner review' +
                        (f'; handoff ZIP ready ({handoff["bytes"]} B, sha256 {handoff["sha256"][:16]}…) — not yet '
                         'attached in the conversation' if handoff else ''), key='gate')
            x['stages'][st['id']]['state'] = 'complete'
            x['stages'][st['id']]['completedAt'] = term['at']
            x['terminal'] = term
            x['state'] = 'complete'
            x['stateReason'] = reason
            x['stateAt'] = utcnow()
        self.guarded_update(publish)
        if handoff:
            self.event('handoff-ready', path=handoff['path'], sha256=handoff['sha256'], bytes=handoff['bytes'],
                       handoffKind=handoff['kind'])
        self.event('gate-reached', gate=st['gate'], deliverables=dels)
        self.event('campaign-state', state='complete', reason=reason)

    def fail_closed(self, sid, cls, why):
        def fn(x):
            if sid:
                x['stages'][sid]['state'] = 'failed'
                x['stages'][sid]['reason'] = f'{cls}: {why}'
            x['lastFailure'] = {'stage': sid, 'class': cls, 'detail': why, 'at': utcnow()}
        self.guarded_update(fn)
        self.event('fail-closed', stage=sid, cls=cls, why=why)
        self.notify('blocker', f'FAILED (needs a human): {cls}', f'{sid or "campaign"}: {why}', key=f'fail-{sid}-{cls}')
        self.set_campaign('failed', f'{cls}: {why}')

    def block(self, sid, cls, why):
        def fn(x):
            if sid:
                x['stages'][sid]['state'] = 'blocked'
                x['stages'][sid]['reason'] = f'{cls}: {why}'
            x['lastFailure'] = {'stage': sid, 'class': cls, 'detail': why, 'at': utcnow()}
        self.guarded_update(fn)
        self.event('blocked', stage=sid, cls=cls, why=why)
        self.notify('blocker', f'BLOCKED (owner decision): {cls}', f'{sid or "campaign"}: {why}',
                    key=f'block-{sid}-{cls}')
        self.set_campaign('blocked', f'{cls}: {why}')

    # ----- the D1 host guard (MSD1 A05A preparation; hostguard.py) -----
    def hostguard_tick(self, where='periodic', force=False):
        """Sample, evaluate and act when due (or forced). Returns the verdict, or None when nothing was sampled."""
        hg = self.hg
        if hg is None or (not force and not hg.due()) or self.critical_unresolved():
            return None
        s = self.status()
        if s['state'] not in ACTIVE:
            return None
        cur = s.get('current')
        att = s['stages'][cur['stage']]['attempts'][-1] if cur else None
        try:
            v = hg.observe(where, attempt_cgroup=(att or {}).get('controlGroup'), lifecycle=self.lifecycle_of(cur, att))
            if v['verdict'] == 'critical' and v.get('cause') == 'telemetry-lost' and att:
                # a teardown race (HG-2): the attempt may have ended between the status read and the sample. Only its
                # RECORDED end makes the absence legitimate; then one fresh sample with that evidence decides.
                s2 = self.status()
                cur2 = s2.get('current')
                att2 = s2['stages'][att.get('stage') or cur['stage']]['attempts'][-1] if cur else None
                if att2 and att2.get('attempt') == att.get('attempt') and att2.get('state') == 'ended':
                    v = hg.observe(where, attempt_cgroup=None, lifecycle=self.lifecycle_of(cur2, att2, ended=True))
                elif not os.path.isdir(HG.CGROUP_ROOT + (att.get('controlGroup') or '/')) or not att.get('controlGroup'):
                    # the attempt's wrapper records its end (exit.json, this attempt's launch id) before it exits and
                    # systemd removes the unit's cgroup; the supervisor's own record follows in its next step (MSD1
                    # A05A continuation §3D, acceptance s32-B). Only a verified exit record makes the absence
                    # legitimate; a foreign or missing record, or a cgroup that still exists, stays a loss.
                    xr, xp = launch_evidence(self.st.attempt_dir(att.get('stage') or cur['stage'], att['attempt']),
                                             att, 'exit.json')
                    if xr is not None and xp is None and xr.get('t'):
                        lc = {'state': 'ended', 'endedAt': xr['t'],
                              'source': f'attempt {att["attempt"]} exit.json (wrapper exit record, launch '
                                        f'{att.get("launchId")}); supervisor finalization pending'}
                        v = hg.observe(where, attempt_cgroup=None, lifecycle=lc)
        except HG.HostGuardError as e:  # the thresholds no longer match their pin: an untrusted state
            hg.last_mono, hg.forced = HG._mono(), None
            v = HG.untrusted_verdict(f'host guard thresholds: {e}')
        except Exception as e:  # a sampling failure is lost telemetry, never a healthy reading
            hg.last_mono, hg.forced = HG._mono(), None
            v = HG._verdict('critical', 'telemetry-lost', f'host sampling failed ({where}): {type(e).__name__}: {e}',
                            [], None)
        self.hostguard_act(v, s, cur, att)
        return v

    @staticmethod
    def lifecycle_of(cur, att, ended=False):
        """The attempt's lifecycle evidence for the host guard (HG-2), from the supervisor's own status record."""
        if not cur or not att:
            return {'state': 'none', 'source': 'supervisor status: no current attempt'}
        st = att.get('state')
        src = f'supervisor status: {cur.get("stage")} attempt {att.get("attempt")} {st}'
        if ended or st == 'ended':
            return {'state': 'ended', 'source': src, 'endedAt': att.get('endedAt')}
        if st in ('starting', 'uncertain'):
            return {'state': st, 'source': src, 'launchTs': ts_of(att.get('launchAt') or att.get('startedAt'))}
        return {'state': 'running', 'source': src}

    def hostguard_latch(self, v, sid, n):
        rec, changed = HG.latch(self.st.dir, self.st.cid, v, stage=sid, attempt=n, source='supervisor',
                                thresholds=v.get('thresholds'))
        if changed:
            last = v.get('sample') or {}
            self.event('host-hold-latched', severity=rec['severity'], cause=rec['cause'], why=rec['why'][:600],
                       stage=sid, attempt=n, firstTriggerAt=rec['firstTriggerAt'], spanSeconds=rec.get('spanSeconds'),
                       samples=len(rec.get('samples') or []), injected=last.get('source') == 'injected',
                       hold=HG.hold_path(self.st.dir))
            self.notify('blocker', f'HOST {rec["severity"].upper()} latched ({rec["cause"]})',
                        f'{rec["why"][:500]} — nothing new starts; cleared only by resume --note after recovery',
                        key=f'host-hold-{rec.get("latchCount")}-{rec["severity"]}')
        return rec

    def hostguard_act(self, v, s, cur, att):
        """A hold or critical verdict latches the record; a latched record (new, or found at any start) stops the
        running attempt at a safe point, else blocks (hold) or fails (critical) the campaign. Dispatch stops are
        mirrored in the status and make admission wait."""
        sid, n = (cur['stage'], att['attempt']) if cur and att else (None, None)
        try:
            rec = self.hg.hold()
        except HG.HoldUntrusted as e:
            rec, v = None, HG.untrusted_verdict(str(e), v.get('sample'))
        else:
            if v['verdict'] in ('hold', 'critical'):
                try:
                    rec = self.hostguard_latch(v, sid, n)
                except HG.HoldUntrusted as e:
                    rec, v = None, HG.untrusted_verdict(str(e), v.get('sample'))
        self.hostguard_mirror(v, rec)
        if rec is None and v['verdict'] == 'critical':  # the record itself cannot be trusted: fail closed anyway
            severity, why = 'critical', f'host guard critical (untrusted-state): {v["why"]}'
        elif HG.is_latched(rec):
            severity, why = rec['severity'], f'host guard {rec["severity"]} ({rec["cause"]}): {rec["why"]}'
        else:
            return
        reason = 'host-critical' if severity == 'critical' else 'host-hold'
        if cur and att and att.get('state') != 'ended':
            if not att.get('stopReason'):
                self.request_safe_stop(sid, att, reason, why)
            elif att['stopReason'] == 'host-hold' and reason == 'host-critical':  # escalated while stopping
                self.st.update(lambda x: x['stages'][sid]['attempts'][-1].update({'stopReason': reason}))
                att['stopReason'] = reason
                self.event('stop-reason-escalated', stage=sid, attempt=n, reason=reason, why=why[:600])
            return
        nxt = next((x['id'] for x in self.m['stages'] if s['stages'][x['id']]['state'] != 'complete'), None)
        if severity == 'critical':
            self.fail_closed(nxt, 'resource-critical', why)
        else:
            self.block(nxt, 'resource-hold', why)

    def hostguard_mirror(self, v, rec):
        """status.hostGuard mirrors the latest verdict (written only when it changes; hold.json is authoritative)."""
        hold = (rec or {}).get('state') if rec else None
        new = {'verdict': v['verdict'], 'cause': v.get('cause'), 'hold': hold}
        old = self.status().get('hostGuard') or {}
        if {k: old.get(k) for k in new} == new:
            return
        last = v.get('sample') or {}
        mirror = {**new, 'why': (v.get('why') or '')[:400], 'since': v.get('since'), 'at': utcnow(),
                  'where': last.get('where'), 'memAvailableBytes': last.get('memAvailableBytes'),
                  'injected': last.get('source') == 'injected'}
        self.st.update(lambda x: x.update({'hostGuard': mirror}))
        self.event('host-guard-verdict', previous=old.get('verdict'), verdict=v['verdict'], cause=v.get('cause'),
                   why=(v.get('why') or '')[:600], hold=hold, where=last.get('where'))
        if v['verdict'] == 'dispatch-stop':
            self.notify('resource-warning', f'host guard: dispatch stopped ({v.get("cause")})', v.get('why', '')[:600],
                        key=f'host-dispatch-{v.get("since")}', rate_key='host-guard')

    def hostguard_admission(self, st, mem):
        """A fresh sample before a launch: nothing is admitted under a dispatch stop, a hold or a critical state, and
        only with MemAvailable ≥ MemoryHigh + max(hostMemoryReserve, the thresholds' admission floor)."""
        v = self.hostguard_tick('admission', force=True)
        s = self.status()
        if v is None or s['state'] not in ACTIVE or v['verdict'] in ('hold', 'critical'):
            return False
        try:
            if HG.is_latched(self.hg.hold()):
                return False
        except HG.HoldUntrusted:
            return False
        if v['verdict'] == 'dispatch-stop':
            self.wait_admission(st, s, f'host guard: dispatch stopped — {v["why"]}')
            return False
        floor = (v.get('T') or {}).get('admissionFloorBytes') or 0
        reserve = max(parse_size(self.m['resources']['hostMemoryReserve']), floor)
        need = parse_size(mem['memoryHigh']) + reserve
        avail = (v.get('sample') or {}).get('memAvailableBytes')
        if avail is None or avail < need:
            self.wait_admission(st, s, f'host guard admission: MemAvailable {fmt_bytes(avail)} < MemoryHigh '
                                       f'{mem["memoryHigh"]} + max(hostMemoryReserve, admission floor) '
                                       f'{fmt_bytes(reserve)}')
            return False
        return True

    def hostguard_classify(self, sid, n, cls, exit_rec):
        """With the guard, any OOM event of an attempt (the kernel acted in its cgroup) is critical: latched and
        resource-critical (fail closed, never retried)."""
        oom = (exit_rec or {}).get('oomKill') or 0
        if cls['class'] != 'cgroup-oom' and not oom:
            return cls
        why = f'an OOM event in the campaign\'s cgroup ({cls["detail"]}; oom_kill {oom})'
        try:
            self.hostguard_latch(HG._verdict('critical', 'oom-event', why, [], None), sid, n)
        except HG.HostGuardError as e:
            self.event('host-hold-record-error', error=str(e)[:500])
        return {**cls, 'class': 'resource-critical', 'detail': f'{cls["detail"]}; host guard: an OOM event is '
                                                                'critical (fail closed, never retried)'}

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
MANIFEST_NAMES = ('SHA256SUMS', 'MANIFEST.tsv')
_SUMS_LINE = re.compile(r'^([0-9a-f]{64}) [ *](.+)$')


def handoff_name_problem(path, kind):
    """None, or why the file name does not fit its handoff kind (policy 2.1.0 §16)."""
    base = os.path.basename(path)
    if kind == 'partial':
        ok = re.search(r'-partial-handoff(?:-\d+)?\.zip$', base)
    elif kind == 'blocked':
        ok = re.search(r'-blocked-handoff(?:-\d+)?\.zip$', base)
    elif kind == 'final':
        ok = base.endswith('handoff.zip') and not re.search(r'-(?:partial|blocked)-handoff', base)
    else:
        return f'unknown handoff kind {kind!r}'
    if ok:
        return None
    want = {'final': '<task>-handoff.zip', 'partial': '<task>-partial-handoff.zip (then -partial-handoff-2.zip …)',
            'blocked': '<task>-blocked-handoff.zip (then -blocked-handoff-2.zip …)'}[kind]
    return f'{base} is not a {kind} handoff name: expected {want}'


def _verify_extracted(root, members):
    """Problems of an extracted handoff tree against its own SHA256SUMS / MANIFEST.tsv (every listed file present
    with its hash and size, no file unlisted)."""
    listed, problems, sources = {}, [], []
    sums = os.path.join(root, 'SHA256SUMS')
    if os.path.isfile(sums):
        sources.append('SHA256SUMS')
        with open(sums, encoding='utf-8') as f:
            for i, ln in enumerate(f.read().splitlines(), 1):
                if not ln.strip():
                    continue
                m = _SUMS_LINE.match(ln)
                if not m:
                    problems.append(f'SHA256SUMS line {i} is malformed')
                    continue
                listed.setdefault(os.path.normpath(m.group(2)), []).append((m.group(1), None, 'SHA256SUMS'))
    tsv = os.path.join(root, 'MANIFEST.tsv')
    if os.path.isfile(tsv):
        sources.append('MANIFEST.tsv')
        with open(tsv, encoding='utf-8') as f:
            rows = f.read().splitlines()
        if not rows or rows[0].split('\t') != ['path', 'bytes', 'sha256']:
            problems.append('MANIFEST.tsv: the header must be path<TAB>bytes<TAB>sha256')
        for i, ln in enumerate(rows[1:], 2):
            if not ln.strip():
                continue
            parts = ln.split('\t')
            if len(parts) != 3 or not parts[1].isdigit() or not re.fullmatch(r'[0-9a-f]{64}', parts[2]):
                problems.append(f'MANIFEST.tsv line {i} is malformed')
                continue
            listed.setdefault(os.path.normpath(parts[0]), []).append((parts[2], int(parts[1]), 'MANIFEST.tsv'))
    if not listed:
        problems.append('the manifest lists no file')
    present = set()
    for dp, _dn, fns in os.walk(root):
        for fn in fns:
            present.add(os.path.relpath(os.path.join(dp, fn), root))
    for rel in sorted(present - set(listed) - set(MANIFEST_NAMES)):
        problems.append(f'{rel} is not listed in the manifest')
    for rel in sorted(members):
        problems.append(f'{rel} lies outside the manifest\'s directory')
    for rel, wants in sorted(listed.items()):
        p = os.path.join(root, rel)
        if rel.startswith('..') or os.path.isabs(rel):
            problems.append(f'manifest entry {rel} points outside the archive')
            continue
        if not os.path.isfile(p):
            problems.append(f'{rel} is listed but missing')
            continue
        got, size = sha256_file(p), os.path.getsize(p)
        for want, wsize, src in wants:
            if got != want:
                problems.append(f'{rel}: sha256 {got[:16]}… ≠ {src} {want[:16]}…')
            if wsize is not None and wsize != size:
                problems.append(f'{rel}: {size} bytes ≠ {src} {wsize}')
    return problems, sources, len(listed)


def verify_zip(path):
    """(ok, why, entries): the handoff ZIP exists, every member passes its CRC check and has a safe name, and its fresh
    extraction (into a temporary directory) matches the archive's own manifest — SHA256SUMS and/or MANIFEST.tsv beside
    the files — with no file missing, altered or unlisted. CRC alone is not enough (policy 2.1.0 §16)."""
    if not os.path.exists(path):
        return False, 'missing', 0
    try:
        with zipfile.ZipFile(path) as z:
            infos = z.infolist()
            n = len(infos)
            bad = z.testzip()
            if bad:
                return False, f'member {bad} fails its CRC check', n
            for i in infos:
                parts = i.filename.split('/')
                if i.filename.startswith('/') or '\\' in i.filename or '..' in parts or \
                        (i.external_attr >> 16) & 0o170000 == 0o120000:
                    return False, f'unsafe member {i.filename!r} (absolute, parent or link)', n
            files = [i.filename for i in infos if not i.is_dir()]
            mans = [f for f in files if os.path.basename(f) in MANIFEST_NAMES]
            if not mans:
                return False, ('no SHA256SUMS or MANIFEST.tsv: a handoff ZIP carries the manifest its fresh extraction '
                               'is verified against (CRC alone is not enough)'), n
            bases = {os.path.dirname(f) for f in mans}
            if len(bases) != 1:
                return False, f'manifests in more than one directory: {sorted(mans)}', n
            base = bases.pop()
            outside = [f for f in files if base and not f.startswith(base + '/')]
            try:
                td = tempfile.TemporaryDirectory(prefix='.mt-zip-verify-', dir=os.path.dirname(os.path.abspath(path)))
            except OSError:
                td = tempfile.TemporaryDirectory(prefix='mt-zip-verify-')
            with td as d:
                z.extractall(d)
                problems, sources, k = _verify_extracted(os.path.join(d, base) if base else d, outside)
    except (zipfile.BadZipFile, OSError, ValueError, UnicodeDecodeError) as e:
        return False, f'not a readable ZIP ({e})', 0
    if problems:
        more = f' (+{len(problems) - 6} more)' if len(problems) > 6 else ''
        return False, 'fresh extraction does not match its manifest: ' + '; '.join(problems[:6]) + more, n
    return True, f'{k} file(s) verified on fresh extraction against {" and ".join(sources)}', n


def write_handoff_pending(store, handoff, source):
    """The pending conversation-delivery marker (policy §16): ready ≠ attached in the conversation."""
    rec = {'state': 'ready-not-attached', 'campaign': store.cid, 'source': source, **handoff,
           'note': 'ready, not yet attached in the conversation: the agent attaches this exact file as a '
                   'downloadable file and then records it with campaign.py handoff mark-delivered'}
    atomic_write_json(store.p('handoff-pending.json'), rec)
    return rec
