"""The watchdog: an independent, short-lived pass over every campaign under a root, run by a systemd user timer.

Production: the installed units `mt-campaign-watchdog.timer` / `.service` in ~/.config/systemd/user (OnBootSec=60s,
OnUnitActiveSec=60s, AccuracySec=1s), running from a read-only tool snapshot. They survive logout (Linger=yes),
terminal disconnects and agent context loss, and start again after a host restart. Acceptance tests use a transient
timer on a temporary root (`watchdog --transient`), never the production units.

One pass, for each campaign whose persisted state is active (running | retry-wait | waiting):
  supervisor unit not running          → restart it (bounded: monitor.supervisorRestartLimit per window), notify;
                                         beyond the bound → the campaign FAILS closed (a crash loop needs a human)
  heartbeat older than heartbeatStale  → investigate (unit state, main PID state, CPU) and notify; never kill yet
  heartbeat older than heartbeatRestart→ the supervisor is alive but hung: stop its unit (workers are separate units
                                         and are not touched) and restart it, counted like a restart
Then `<root>/watchdog.json` is written (time, boot id, linger, user-manager state) so supervisors can tell that the
watchdog is alive. A pass never starts a campaign that is not already active, never deletes anything, and never raises
a cap. Monitoring cannot run while the host is powered off: after a restart the timer's first pass (OnBootSec) and the
supervisor's reconciliation take over.

Policy 2.0.0 (OPS01A F3, F4):
  * A heartbeat counts only for the supervisor unit's current InvocationID. A supervisor that has not written its first
    heartbeat is timed from its recorded launch (status.supervisorLaunch; else the unit's activation time): after
    heartbeatStaleSeconds `heartbeat-missing-initial` is investigated, after heartbeatRestartSeconds a recognized unit
    (its InvocationID matches the launch or the supervisor record) is stopped and restarted like a hung one. An
    unrecognized one is never stopped: the campaign enters the unresolved CRITICAL state (campaignops/safestop.py).
  * No unsupervised worker: when the restart allowance is exhausted (crash loop, or hung at the limit), the campaign
    fails AND its still-running attempt is brought to a bounded, ownership-verified safe stop (safestop.py); the same
    holds for any non-active campaign that is left with a running attempt and no supervisor. A pending safe stop or
    critical state is driven by every pass, whatever the campaign's state, and resumes after any interruption.

Policy 2.1.0 (OPS01B B1): every supervisor relaunch is recorded in status.watchdog.restartAttempts BEFORE systemd-run
({id, at, why, state: launching}) and then marked started or failed (with the error). A launch that raises is a failed
relaunch, never an escaped exception that leaves nothing behind; a `launching` entry a later pass finds is a pass that
died mid-launch (`interrupted`). Every entry — failed and interrupted included — counts toward
supervisorRestartLimit within supervisorRestartWindowSeconds, on the dead and the hung path alike, so a launch that
keeps failing is escalated (campaign failed, blocker notification, ownership-verified safe stop or critical state)
exactly like a crash loop. The legacy `restarts` list is kept for older readers.
  * Notifications are only queued during the checks; delivery runs once per pass, after watchdog.json is written and
    the pass lock is released, bounded by the configuration's deliveryPassSeconds, across every campaign of the root,
    terminal ones included (notify.deliver_root). A slow or dead sink can never delay a heartbeat check or a restart.

Policy 2.1.1 (SD05 F1): the watchdog's own liveness (watchdog.json, one record per pass) is kept apart from the last
SUCCESSFUL check of each campaign (status.supervision, mirrored in watchdog.json `campaigns`). A check that raises — the
supervisor's properties cannot be read, the user manager does not answer — is a supervision failure: its onset, count
and last reason are persisted across passes and process restarts; it is never a relaunch attempt and nothing is ever
launched, stopped or signalled on an unknown status. A later successful check ends the streak (transient errors
recover). The bound is the existing query-failure bound monitor.launchQueryFailSeconds (default 600 s), measured from
the streak's first failed pass: the first pass at or after it escalates — `watchdog-escalation`, the unresolved
critical state on the supervisor unit (safestop.critical: the campaign fails; admission, launches, resume, reconcile,
job admission and the gate are refused; reservations stay open; a rate-limited local blocker notification), and
hourly reminders while reads keep failing. When visibility returns, the existing rules decide: the critical state
resolves once the supervisor unit is verifiably gone, the campaign stays failed for the owner, and a worker left
running gets the ownership-verified safe stop. A dry-run pass (launch=False) records nothing.
"""
import os
import time
import traceback

from . import faults as FX
from . import notify as N
from . import safestop as SS
from . import systemd as S
from .store import ACTIVE, Store, campaigns
from .util import FileLock, LockBusy, atomic_write_json, boot_id, iso_of, read_json, ts_of, utcnow

UNIT = 'mt-campaign-watchdog'
UNIT_DIR = os.path.expanduser('~/.config/systemd/user')


def _proc_state(pid):
    try:
        with open(f'/proc/{int(pid)}/stat') as f:
            s = f.read()
        return s[s.rindex(')') + 2:].split()[0]  # R, S, D, T (stopped), Z …
    except (OSError, ValueError):
        return None


def _notify(store, m, kind, title, message, key, rate_key=''):
    try:
        N.enqueue(store.dir, store.root, store.cid, kind, f'[{store.cid}] {title}', message, key=key,
                  rate_limit_s=m['notifications'].get('rateLimitSeconds', 600), rate_key=rate_key)
    except Exception as e:  # notifications never break a pass
        try:
            store.event('notification-error', detail=f'{type(e).__name__}: {e}')
        except Exception:
            pass


def _close_interrupted(store):
    """A `launching` relaunch entry left behind belongs to a pass that died mid-launch (the root pass lock rules out a
    concurrent one): it is marked interrupted, and it keeps counting toward the limit."""
    s = store.status() or {}
    tries = (s.get('watchdog') or {}).get('restartAttempts') or []
    stale = [t.get('id') for t in tries if t.get('state') == 'launching']
    if not stale:
        return

    def fn(x):
        for t in x['watchdog']['restartAttempts']:
            if t.get('id') in stale and t.get('state') == 'launching':
                t.update({'state': 'interrupted', 'finishedAt': utcnow(),
                          'error': 'the watchdog pass that launched it ended before recording the result'})
    store.update(fn)
    for i in stale:
        store.event('watchdog-restart-interrupted', restartId=i)


def _restart_allowed(store, m, now):
    """Bounded relaunches: at most supervisorRestartLimit within supervisorRestartWindowSeconds, counting every
    persisted relaunch attempt (started, failed, interrupted) and any legacy `restarts` entry not covered by one."""
    mon = m['monitor']
    _close_interrupted(store)
    s = store.status() or {}
    w = s.get('watchdog') or {}
    win = mon['supervisorRestartWindowSeconds']
    tries = [t for t in w.get('restartAttempts') or [] if now - (ts_of(t.get('at')) or 0) < win]
    covered = {t.get('at') for t in w.get('restartAttempts') or []}
    legacy = [t for t in w.get('restarts', []) if t not in covered and now - (ts_of(t) or 0) < win]
    recent = [t.get('at') for t in tries] + legacy
    return len(recent) < mon['supervisorRestartLimit'], recent


def _relaunch(store, m, now, why, recent):
    """Persist the attempt, launch, record the result. Returns (ok, detail); never raises an Exception."""
    from .supervisor import launch_supervisor  # late import: supervisor imports this package's other modules
    # read before anything is recorded (2.1.1, SD05 review R6): a failed read raises here — a failed check of this
    # campaign (the supervision streak), never a relaunch attempt counted against the restart allowance
    props = S.show(store.supervisor_unit())
    rid = f'r{int(now * 1000)}-{os.urandom(3).hex()}'
    entry = {'id': rid, 'at': iso_of(now), 'why': why[:600], 'state': 'launching'}

    def rec(x):
        w = x.setdefault('watchdog', {})
        w['restartAttempts'] = (w.get('restartAttempts') or [])[-49:] + [entry]
        c = x.setdefault('counters', {})
        c['watchdogRestarts'] = c.get('watchdogRestarts', 0) + 1
    store.update(rec)
    if FX.hit('watchdog-after-record', store) == 'exit':
        os._exit(75)  # test-only: the pass dies after recording, before the launch
    try:
        r = launch_supervisor(store, f'watchdog: {why}', props=props)
    except Exception as e:
        err = f'{type(e).__name__}: {e}'[:600]

        def failed(x):
            for t in x['watchdog']['restartAttempts']:
                if t.get('id') == rid:
                    t.update({'state': 'failed', 'error': err, 'finishedAt': utcnow()})
        store.update(failed)
        store.event('watchdog-restart-failed', restartId=rid, why=why, error=err)
        _notify(store, m, 'blocker', 'supervisor relaunch FAILED', f'{why}; launch error: {err}',
                key=f'restart-failed-{rid}', rate_key='restart-failed')
        return False, err

    def started(x):
        w = x['watchdog']
        for t in w['restartAttempts']:
            if t.get('id') == rid:
                t.update({'state': 'started', 'finishedAt': utcnow(), 'result': r})
        w['restarts'] = [a for a in recent if isinstance(a, str)] + [iso_of(now)]
        w['lastRestart'] = {'at': iso_of(now), 'why': why}
    store.update(started)
    return True, r


def _launch_time(store, s, props, inv, now):
    """(seconds since this supervisor invocation was launched, recognized?) — recognized when the InvocationID is the
    one recorded at launch or by the supervisor itself (a foreign process under the unit name is not)."""
    rec = s.get('supervisorLaunch') or {}
    sup = s.get('supervisor') or {}
    if inv and rec.get('invocationId') == inv:
        return now - (ts_of(rec.get('at')) or now), True, 'launch record'
    if inv and sup.get('invocationId') == inv:
        return now - (ts_of(sup.get('startedAt')) or now), True, 'supervisor record'
    mono = S.show(store.supervisor_unit(), ('ActiveEnterTimestampMonotonic',)).get('ActiveEnterTimestampMonotonic')
    try:
        age = time.monotonic() - int(mono) / 1e6 if mono and int(mono) > 0 else 0.0
    except ValueError:
        age = 0.0
    return age, False, 'unit activation time'


def _fail(store, reason, cls='unknown'):
    def fn(x):
        x['state'] = 'failed'
        x['stateReason'] = reason
        x['stateAt'] = utcnow()
        x['lastFailure'] = {'stage': None, 'class': cls, 'detail': reason, 'at': utcnow()}
    store.update(fn)


def _unsupervised(store, m, s, now, launch):
    """A non-active campaign: is an attempt still running without a supervisor? Bring it to a safe stop. An attempt
    whose launch was never confirmed (starting/uncertain, B2) is included: safestop.request proves its identity from its
    launch evidence or declares the critical state."""
    cur = s.get('current')
    if not cur or s.get('state') in ('created', 'complete'):
        return 'idle'
    att = s['stages'][cur['stage']]['attempts'][-1]
    if att.get('state') == 'ended':
        return 'idle'
    if S.is_running(S.show(store.supervisor_unit())):
        return 'idle'  # its supervisor is still finishing (it exits once it has finalized)
    settle = m['monitor']['heartbeatStaleSeconds']
    if now - (ts_of(s.get('stateAt')) or now) < settle:
        return 'unsupervised-settling'
    if not launch:
        return 'would-safe-stop'
    return SS.request(store, m, f'the campaign is {s["state"]} ({s.get("stateReason")}) and no supervisor runs, '
                                f'but attempt {att["attempt"]} of {cur["stage"]} has not ended', now)


def check_campaign(store, now, launch):
    """One campaign; returns a short action string for the pass log."""
    s = store.status()
    if not s:
        return 'idle'
    m = store.manifest()
    if FX.hit('watchdog-check', store) == 'fail':  # acceptance tests only (faults.py): the check cannot be made
        raise S.SystemdError(f'systemctl --user show {store.supervisor_unit()}: injected failure (test-only): the user '
                             'manager did not answer')
    if (s.get('critical') or {}).get('state') == 'unresolved':
        return SS.check_critical(store, m, now) if launch else 'critical-unresolved'
    if (s.get('safeStop') or {}).get('phase') in SS.ACTIVE_PHASES:
        return SS.advance(store, m, now) if launch else 'would-advance-safe-stop'
    if s.get('state') not in ACTIVE:
        return _unsupervised(store, m, s, now, launch)
    mon = m['monitor']
    unit = store.supervisor_unit()
    props = S.show(unit)
    inv = props.get('InvocationID') or ''
    hb = store.read_heartbeat()
    if hb and inv and hb.get('invocationId') and hb.get('invocationId') != inv:
        hb = None  # a heartbeat of an earlier invocation says nothing about this one
    hb_age = None if not hb else now - (ts_of(hb.get('t')) or 0)
    if not S.is_running(props) and s.get('stateReason') == 'started' and not inv and hb is None and \
            now - (ts_of(s.get('stateAt')) or 0) < mon['heartbeatStaleSeconds']:
        # `campaign.py start` writes `running` and then launches the supervisor: a pass inside that window is not a
        # dead supervisor (MSD1 A05A continuation §3D, acceptance s08). Bounded by the stale-heartbeat interval; a
        # supervisor that has run (an InvocationID) or beaten, or any later transition, is judged as before.
        return 'start-settling'
    if not S.is_running(props):
        ok, recent = _restart_allowed(store, m, now)
        why = f'supervisor unit {unit} not running (ActiveState={props.get("ActiveState")}, ' \
              f'Result={props.get("Result")}) while the campaign is {s["state"]}; heartbeat age ' \
              f'{None if hb_age is None else int(hb_age)} s'
        if not ok:
            store.event('watchdog-escalation', why=f'{why}; restart limit {mon["supervisorRestartLimit"]} per '
                                                   f'{mon["supervisorRestartWindowSeconds"]} s reached',
                        restartAttempts=[t.get('state') for t in (store.status().get('watchdog') or {})
                                         .get('restartAttempts') or []][-mon['supervisorRestartLimit']:])
            _fail(store, f'unknown: the supervisor keeps dying or cannot be relaunched ({len(recent)} relaunch '
                         f'attempts within {mon["supervisorRestartWindowSeconds"]} s): needs a human; see '
                         'supervisor.log.txt and status.watchdog.restartAttempts')
            store.event('campaign-state', state='failed', reason='supervisor crash loop (watchdog)')
            _notify(store, m, 'blocker', 'FAILED: supervisor crash loop', why, key=f'crashloop-{int(now // 3600)}')
            if launch:  # no worker may outlive its supervision: an ownership-verified safe stop
                return f'escalated; {SS.request(store, m, "supervisor crash loop: restart allowance exhausted", now)}'
            return 'escalated'
        if not launch:
            return 'would-restart'
        store.event('watchdog-restart', why=why, previousResult=props.get('Result'))
        ok, r = _relaunch(store, m, now, why, recent)
        if not ok:
            return f'restart-failed ({r})'
        _notify(store, m, 'supervisor-restarted', 'supervisor restarted by the watchdog', why,
                key=f'restart-{len(recent) + 1}-{int(now)}', rate_key='restart')
        return f'restarted ({r})'
    # running: liveness of the supervisor itself (heartbeat of this invocation), not the worker's progress
    initial = hb_age is None
    recognized, source = True, 'heartbeat'
    if initial:
        hb_age, recognized, source = _launch_time(store, s, props, inv, now)
    if hb_age is not None and hb_age > mon['heartbeatStaleSeconds']:
        pid = props.get('MainPID')
        pstate = _proc_state(pid) if pid and pid != '0' else None
        info = {'heartbeatAgeSeconds': round(hb_age, 1), 'mainPid': pid, 'procState': pstate,
                'unitState': f'{props.get("ActiveState")}/{props.get("SubState")}', 'invocationId': inv,
                'initial': initial, 'measuredFrom': source, 'recognized': recognized}
        if initial and (s.get('watchdog') or {}).get('initialMissingFor') != inv:
            store.update(lambda x: x.setdefault('watchdog', {}).update({'initialMissingFor': inv}))
            store.event('heartbeat-missing-initial', **info,
                        note='no heartbeat yet from this supervisor invocation: never treated as healthy')
            _notify(store, m, 'heartbeat-stale', 'supervisor has not written its first heartbeat',
                    f'{int(hb_age)} s since its launch ({source}); restart after {mon["heartbeatRestartSeconds"]} s',
                    key=f'initial-{inv}', rate_key='stale')
        if hb_age > mon['heartbeatRestartSeconds']:
            what = 'no first heartbeat (initial)' if initial else 'heartbeat stale'
            if not recognized:
                return SS.critical(store, m, f'supervisor unit {unit} runs InvocationID {inv}, which this campaign '
                                             f'never launched, and has written no heartbeat for {int(hb_age)} s: '
                                             'foreign or unverifiable process, never stopped', unit, props) \
                    if launch else 'would-critical'
            ok, recent = _restart_allowed(store, m, now)
            if not ok:
                store.event('watchdog-escalation', why=f'hung supervisor ({what}) and restart limit reached', **info)
                _notify(store, m, 'blocker', 'supervisor hung; restart limit reached',
                        f'{what}: {int(hb_age)} s; process state {pstate}', key=f'hung-limit-{int(now // 3600)}')
                if not launch:
                    return 'escalated'
                _fail(store, f'unknown: the supervisor is hung ({what}, {int(hb_age)} s) and its restart allowance '
                             'is exhausted: needs a human')
                store.event('campaign-state', state='failed', reason='hung supervisor at the restart limit (watchdog)')
                S.stop(unit, timeout=120)  # the recognized, hung supervisor (its InvocationID was verified above)
                S.reset_failed(unit)
                return f'escalated; {SS.request(store, m, "hung supervisor at the restart limit", now)}'
            if not launch:
                return 'would-restart-hung'
            store.event('watchdog-hung-supervisor', action='stop-and-restart', why=f'{what} for {int(hb_age)} s',
                        **info)
            S.stop(unit, timeout=120)
            S.reset_failed(unit)
            ok, r = _relaunch(store, m, now, f'hung supervisor ({what}: {int(hb_age)} s, state {pstate})', recent)
            if not ok:
                return f'restart-failed-hung ({r})'
            _notify(store, m, 'supervisor-restarted', 'hung supervisor restarted',
                    f'{what}: {int(hb_age)} s, process state {pstate}: unit stopped and restarted (workers '
                    'untouched)', key=f'hung-{int(now)}', rate_key='restart')
            return f'restarted-hung ({r})'
        if not initial:
            store.event('heartbeat-stale', **info)
            _notify(store, m, 'heartbeat-stale', 'supervisor heartbeat stale',
                    f'heartbeat {int(hb_age)} s old (stale after {mon["heartbeatStaleSeconds"]} s); process state '
                    f'{pstate}; restart after {mon["heartbeatRestartSeconds"]} s', key=f'stale-{int(now // 600)}',
                    rate_key='stale')
        return 'stale-initial' if initial else 'stale'
    return 'ok'


def _supervised(s):
    """Whether a failed check can hide live work (2.1.1): an active campaign, an attempt that has not ended, a safe stop
    in progress or an unresolved critical state. A failed check of any other campaign is recorded, never escalated."""
    if s.get('state') in ACTIVE or (s.get('critical') or {}).get('state') == 'unresolved':
        return True
    if (s.get('safeStop') or {}).get('phase') in SS.ACTIVE_PHASES:
        return True
    cur = s.get('current') or {}
    atts = ((s.get('stages') or {}).get(cur.get('stage')) or {}).get('attempts') or [] if cur else []
    return bool(atts) and atts[-1].get('state') != 'ended'


# F1 onset precision (A05A review 2 D5; repro research/multi-security-d1-pool/assignment05a/engineering/evidence/
# f1-onset-rounding): an ISO onset (iso_of: microsecond rounding, then millisecond truncation) can lie up to 1 µs AFTER
# the true onset, so a streak reached its bound one pass late. The onset is now also stored exactly (epoch seconds,
# `failingSinceEpoch`); a legacy record with only the ISO onset is compared with a 1 µs allowance.
ONSET_ISO_SLACK = 1e-6


def _onset_elapsed(now, rec, first):
    ep = rec.get('failingSinceEpoch')
    if isinstance(ep, (int, float)) and not isinstance(ep, bool):
        return now - ep
    t = ts_of(first)
    return 0.0 if t is None else now - t + ONSET_ISO_SLACK


def _record_check(store, now, launch, ok, err):
    """Persist the outcome of this pass's check of one campaign (F1); returns its summary for watchdog.json."""
    s = store.status() or {}
    m = store.manifest()
    sv = dict(s.get('supervision') or {})
    bound = m['monitor'].get('launchQueryFailSeconds', 600)
    if ok:
        streak = sv.get('failingSince')
        if launch and (streak or s.get('state') in ACTIVE):
            rec = {'lastSuccessAt': iso_of(now), 'failures': 0, 'failingSince': None, 'failingSinceEpoch': None,
                   'boundSeconds': bound}
            if streak:
                rec['previous'] = {k: sv.get(k) for k in ('failingSince', 'failures', 'lastError', 'lastFailureAt',
                                                          'escalatedAt')}
                rec['previous']['recoveredAt'] = iso_of(now)
            elif sv.get('previous'):
                rec['previous'] = sv['previous']
            store.update(lambda x: x.update({'supervision': rec}))
            if streak:
                store.event('supervision-check-recovered', failingSince=streak, failures=sv.get('failures'),
                            afterSeconds=round(now - (ts_of(streak) or now), 1), escalated=bool(sv.get('escalatedAt')))
            sv = rec
        return {'lastSuccessAt': sv.get('lastSuccessAt'), 'failures': sv.get('failures') or 0,
                'failingSince': sv.get('failingSince')}
    if not launch:
        return {'lastSuccessAt': sv.get('lastSuccessAt'), 'failures': sv.get('failures') or 0,
                'failingSince': sv.get('failingSince'), 'dryRunError': str(err)[:300]}
    first = sv.get('failingSince') or iso_of(now)
    if not sv.get('failingSince'):
        sv['failingSinceEpoch'] = now
    n = (sv.get('failures') or 0) + 1
    sv.update({'failingSince': first, 'failures': n, 'lastError': str(err)[:500], 'lastFailureAt': iso_of(now),
               'boundSeconds': bound})
    elapsed = _onset_elapsed(now, sv, first)
    escalate = elapsed >= bound and not sv.get('escalatedAt') and _supervised(s)
    if escalate:
        sv['escalatedAt'] = iso_of(now)
    store.update(lambda x: x.update({'supervision': sv}))
    if n == 1:
        store.event('supervision-check-failed', error=str(err)[:500], boundSeconds=bound,
                    note='the watchdog could not check this campaign: never a relaunch or a stop on an unknown status')
    summary = {'lastSuccessAt': sv.get('lastSuccessAt'), 'failures': n, 'failingSince': first,
               'lastError': str(err)[:300]}
    why = (f'the watchdog could not check campaign {store.cid} for {int(elapsed)} s ({n} consecutive failed checks '
           f'since {first}; last: {str(err)[:300]}): its supervisor and workers can be neither confirmed nor ruled out')
    if escalate:
        store.event('watchdog-escalation', why=why, cause='supervision-lost', failures=n, failingSince=first,
                    boundSeconds=bound)
        if (s.get('critical') or {}).get('state') == 'unresolved':
            _notify(store, m, 'blocker', 'supervision lost (critical state unresolved)', why,
                    key=f'supervision-lost-{int(now // 3600)}', rate_key='supervision-lost')
        else:
            sup = s.get('supervisor') or {}
            SS.critical(store, m, why, store.supervisor_unit(), {'InvocationID': sup.get('invocationId') or ''},
                        kind='supervision')
        summary['escalated'] = sv['escalatedAt']
    elif sv.get('escalatedAt'):
        _notify(store, m, 'blocker', 'supervision still lost', why, key=f'supervision-lost-{int(now // 3600)}',
                rate_key='supervision-lost')
    return summary


def _record_unreadable(store, now, launch, prev, err, rerr):
    """The campaign's status or manifest cannot be read or written (2.1.1, SD05 review R7): its check streak is kept in
    watchdog.json instead (onset, count, reason), bounded by the default bound (the manifest may be what is unreadable),
    and at the bound a rate-limited local blocker notice is queued. Nothing is started or stopped, and no critical state
    can be recorded in a status that cannot be read."""
    prev = prev or {}
    rerr = f'{type(rerr).__name__}: {rerr}'[:300]
    rec = {'lastSuccessAt': prev.get('lastSuccessAt'), 'recordError': rerr}
    if not launch:
        return {**rec, 'failures': prev.get('failures') or 0, 'failingSince': prev.get('failingSince'),
                'dryRunError': (err or rerr)[:300]}
    first = prev.get('failingSince') or iso_of(now)
    rec['failingSinceEpoch'] = prev.get('failingSinceEpoch') if prev.get('failingSince') else now
    n = (prev.get('failures') or 0) + 1
    bound = UNREADABLE_BOUND
    rec.update({'failingSince': first, 'failures': n, 'lastError': (err or rerr)[:300], 'boundSeconds': bound})
    elapsed = _onset_elapsed(now, rec, first)
    if elapsed >= bound:
        rec['escalated'] = prev.get('escalated') or iso_of(now)
        try:
            N.enqueue(store.dir, store.root, store.cid, 'blocker', f'[{store.cid}] CRITICAL: campaign state unreadable',
                      f'the watchdog could not read or record campaign {store.cid} for {int(elapsed)} s ({n} '
                      f'consecutive passes since {first}; last: {rerr}): its supervisor and workers can be neither '
                      'confirmed nor ruled out; nothing is started or stopped — needs a human',
                      key=f'unreadable-{int(now // 3600)}', rate_limit_s=600, rate_key='unreadable')
        except Exception:
            pass
    return rec


UNREADABLE_BOUND = 600  # the default monitor.launchQueryFailSeconds


def run_pass(root, launch=True, unit_name=None):
    """One watchdog pass over `root`. Never raises for one campaign's problem."""
    root = os.path.abspath(root)
    os.makedirs(root, exist_ok=True)
    try:
        lock = FileLock(os.path.join(root, 'watchdog.lock'), timeout=0).acquire()
    except LockBusy:
        return {'skipped': 'another watchdog pass is running'}
    try:
        now = time.time()
        actions, checks = {}, {}
        prev = read_json(os.path.join(root, 'watchdog.json')) or {}
        for cid in campaigns(root):
            st = Store(root, cid)
            err = None
            try:
                actions[cid] = check_campaign(st, now, launch)
            except Exception as e:
                err = f'{type(e).__name__}: {e}'
                actions[cid] = f'error: {err}'
                try:
                    st.event('watchdog-error', error=err, traceback=traceback.format_exc()[-3000:])
                except Exception:
                    pass
            try:  # the campaign's own check record (F1): separate from this pass's liveness record below
                checks[cid] = _record_check(st, now, launch, err is None, err)
                if checks[cid].get('escalated'):
                    actions[cid] += '; escalated: supervision lost (critical)'
            except Exception as e:  # the campaign's own record cannot be made (R7): kept here, bounded, noticed
                checks[cid] = _record_unreadable(st, now, launch, (prev.get('campaigns') or {}).get(cid), err, e)
                if checks[cid].get('escalated'):
                    actions[cid] += '; escalated: campaign state unreadable (notice)'
        rec = {'t': utcnow(), 'pid': os.getpid(), 'unit': unit_name or os.environ.get('MT_WATCHDOG_UNIT') or UNIT,
               'bootId': boot_id(), 'linger': S.linger(), 'userManager': S.user_manager_state(),
               'passes': (prev.get('passes') or 0) + 1, 'actions': actions, 'campaigns': checks,
               'lastDelivery': prev.get('lastDelivery')}
        atomic_write_json(os.path.join(root, 'watchdog.json'), rec)
    finally:
        lock.release()
    # notification delivery: after the checks and outside the pass lock, bounded (F4)
    if launch:
        try:
            d = N.deliver_root(root)
        except Exception as e:  # delivery never breaks a pass
            d = {'error': f'{type(e).__name__}: {e}'}
        rec['lastDelivery'] = {'t': utcnow(), **{k: v for k, v in d.items() if k != 'errors'},
                               'errors': (d.get('errors') or [])[-5:] if isinstance(d.get('errors'), list)
                               else d.get('errors')}
        try:
            cur = read_json(os.path.join(root, 'watchdog.json')) or {}
            if cur.get('pid') == rec['pid'] and cur.get('t') == rec['t']:
                atomic_write_json(os.path.join(root, 'watchdog.json'), rec)
        except Exception:
            pass
    return rec


def watchdog_age(root, now=None):
    w = read_json(os.path.join(root, 'watchdog.json'))
    if not w:
        return None, None
    return (now or time.time()) - (ts_of(w.get('t')) or 0), w


# ----------------------------------------------------------------------------------- production installation ------
def unit_texts(python, tool, root, path_env, interval_s=60):
    svc = f"""# Installed by tools/campaign/campaign.py install-watchdog (OPS01). Do not edit by hand: reinstall instead.
[Unit]
Description=mt-campaign watchdog pass (margin-trading campaign supervision)
Documentation=file:docs/research/CAMPAIGN_OPERATIONS.md

[Service]
Type=oneshot
Slice=mtcctl.slice
Environment=MT_CAMPAIGN_ROOT={root}
Environment=PATH={path_env}
Environment=MT_WATCHDOG_UNIT={UNIT}.service
ExecStart={python} -I -B {tool} watchdog --root {root}
TimeoutStartSec=180
MemoryMax=512M
MemorySwapMax=0
StandardOutput=append:{root}/watchdog.log.txt
StandardError=append:{root}/watchdog.log.txt
"""
    tmr = f"""# Installed by tools/campaign/campaign.py install-watchdog (OPS01). Do not edit by hand: reinstall instead.
[Unit]
Description=mt-campaign watchdog timer (every {interval_s} s; starts after boot through the lingering user manager)

[Timer]
OnBootSec=60s
OnUnitActiveSec={interval_s}s
AccuracySec=1s
Unit={UNIT}.service

[Install]
WantedBy=timers.target
"""
    return svc, tmr


def install(python, tool, root, path_env, interval_s=60):
    """Write and enable the production units (idempotent; replaces only this tool's own two unit files)."""
    os.makedirs(UNIT_DIR, exist_ok=True)
    os.makedirs(root, exist_ok=True)
    svc, tmr = unit_texts(python, tool, root, path_env, interval_s)
    paths = {}
    for name, text in ((f'{UNIT}.service', svc), (f'{UNIT}.timer', tmr)):
        p = os.path.join(UNIT_DIR, name)
        if os.path.exists(p):
            with open(p) as f:
                old = f.read()
            if not old.startswith('# Installed by tools/campaign/campaign.py install-watchdog'):
                raise RuntimeError(f'{p} exists and was not written by this tool: refusing to overwrite it')
        tmp = p + '.tmp'
        with open(tmp, 'w') as f:
            f.write(text)
        os.replace(tmp, p)
        paths[name] = p
    S.daemon_reload()
    S._run([S.SYSTEMCTL, '--user', 'enable', '--now', f'{UNIT}.timer'], timeout=60)
    return paths


def uninstall():
    S._run([S.SYSTEMCTL, '--user', 'disable', '--now', f'{UNIT}.timer'], timeout=60, check=False)
    removed = []
    for name in (f'{UNIT}.service', f'{UNIT}.timer'):
        p = os.path.join(UNIT_DIR, name)
        if os.path.exists(p):
            with open(p) as f:
                if not f.read().startswith('# Installed by tools/campaign/campaign.py install-watchdog'):
                    continue
            os.unlink(p)
            removed.append(p)
    S.daemon_reload()
    return removed


def installed_state():
    t = S.show(f'{UNIT}.timer', ('LoadState', 'ActiveState', 'UnitFileState', 'NextElapseUSecMonotonic',
                                 'LastTriggerUSec'))
    sv = S.show(f'{UNIT}.service', ('LoadState', 'ActiveState', 'Result', 'ExecMainStatus'))
    return {'timer': t, 'service': sv}
