"""No unsupervised worker (policy 2.0.0 §4.3, OPS01A F3): the ownership-verified, bounded safe stop, and the critical
state for what cannot be verified.

A worker unit must never keep running without a supervisor. When the watchdog finds an attempt unit running while its
campaign is not active and no supervisor runs (a crash loop that exhausted the restart allowance, a hung supervisor at
the limit, a supervisor that failed closed during the stage), it brings that worker to a safe stop — but only after it
has verified that the unit IS the campaign's attempt:

  ownership   the unit name is under the campaign's unit prefix, the unit's InvocationID equals the one recorded at
              launch, and the boot id recorded at launch equals the current one (a PID is never used)
  requested   STOP_REQUESTED is written in the attempt directory (the worker stops at its next safe point)
  grace       monitor.safeStopGraceSeconds (default 300 s)
  terminating `systemctl stop` of that exact unit (SIGTERM, then systemd's own TimeoutStopSec)
  killing     after units.stopTimeoutSeconds + 15 s: SIGKILL to that unit's control group
  done        the unit has ended: the attempt is finalized (evidence kept, open reservations charged in full), the
              campaign stays failed for a human, and a notification is queued

The state is persisted in status.json (`safeStop`), so a pass that is interrupted (the watchdog stopped, a host
restart) resumes it without repeating an action. If ownership cannot be verified, or the unit survives SIGKILL, the
campaign enters an unresolved CRITICAL state (`critical`): the process is never touched, completion, resume and new work
are refused, and the watchdog escalates hourly until the unit is gone, which it then records as resolved (the owner
decides what follows).

Policy 2.1.0 (OPS01B B2): an attempt whose launch was never confirmed (no InvocationID recorded) is never stopped by
its unit name. Its identity is recovered only from its own launch evidence (started.json: the attempt's launch id, the
unit's InvocationID, this boot, this campaign/stage/attempt) matching the running unit; otherwise ownership fails and
the critical state applies. An attempt finalized here is charged from its own usage report when it made one (the same
rule as the supervisor's), else its open reservations are charged in full.

Policy 2.1.1 (SD05 F1/F2 and their review): the critical state is entered under the state lock, never over an earlier
unresolved one and never over a published terminal success (a later problem is then an event and a notice). A critical
state of kind `supervision` (the watchdog could not check the campaign) or `enumeration` (its units could not be listed)
resolves only when an authoritative unit listing succeeds and shows no running unit of the campaign other than its
recorded current attempt, and the unit it names is gone; until then it stays unresolved.
"""
import os
import time

from . import classify as C
from . import faults as FX
from . import notify as N
from . import systemd as S
from .attempt import launch_evidence, read_usage
from .budget import Budget, BudgetError
from .manifest import stage_by_id
from .util import atomic_write_json, boot_id, iso_of, read_json, ts_of, utcnow

ACTIVE_PHASES = ('grace', 'terminating', 'killing')


def ownership(prefix, att, props, boot):
    """(ok, why): is the running unit the campaign's recorded attempt? Unit name, InvocationID and boot id."""
    unit = att.get('unit') or ''
    if not unit.startswith(prefix):
        return False, f'unit {unit!r} is not under this campaign\'s prefix {prefix!r}'
    if not S.is_running(props):
        return False, f'unit {unit} is not running (ActiveState={props.get("ActiveState")})'
    rec, inv = att.get('invocationId'), props.get('InvocationID') or ''
    if not rec:
        return False, 'no InvocationID was recorded when the attempt was launched'
    if not inv:
        return False, f'unit {unit} reports no InvocationID'
    if inv != rec:
        return False, f'unit {unit} runs InvocationID {inv}, not the recorded {rec}: not this campaign\'s attempt'
    if not att.get('bootId'):
        return False, 'no boot id was recorded when the attempt was launched'
    if att['bootId'] != boot:
        return False, f'the attempt was launched in boot {att["bootId"]}, this is boot {boot}'
    return True, 'unit name, InvocationID and boot id match the attempt record'


def _notify(store, m, kind, title, message, key):
    try:
        N.enqueue(store.dir, store.root, store.cid, kind, f'[{store.cid}] {title}', message, key=key,
                  rate_limit_s=m['notifications'].get('rateLimitSeconds', 600))
    except Exception as e:  # never fatal
        store.event('notification-error', detail=f'{type(e).__name__}: {e}')


def _current_attempt(s):
    cur = s.get('current')
    if not cur:
        return None, None
    return cur['stage'], s['stages'][cur['stage']]['attempts'][-1]


def critical(store, m, why, unit, props, kind=None):
    """Enter (or keep) the unresolved critical state. Nothing is stopped or killed. Decided under the state lock: an
    unresolved critical state already recorded is kept, and a published terminal success is never overridden (2.1.1)."""
    now = time.time()
    s = store.status()
    if (s.get('critical') or {}).get('state') == 'unresolved':
        return 'critical-unresolved'
    crit = {'state': 'unresolved', 'why': why, 'unit': unit, 'invocationId': (props or {}).get('InvocationID'),
            'mainPid': (props or {}).get('MainPID'), 'since': utcnow()}
    if kind:
        crit['kind'] = kind
    outcome = {}

    def fn(x):
        if (x.get('critical') or {}).get('state') == 'unresolved':
            outcome['kept'] = 'critical-unresolved'
            return
        if x.get('state') == 'complete':
            outcome['kept'] = 'terminal-complete'
            return
        x['critical'] = crit
        if (x.get('safeStop') or {}).get('phase') in ACTIVE_PHASES:
            x['safeStop']['phase'] = 'unresolved'
        if x.get('state') != 'failed':
            x['state'] = 'failed'
            x['stateAt'] = utcnow()
        x['stateReason'] = f'critical (unresolved): {why}'
        x['lastFailure'] = {'stage': None, 'class': 'critical', 'detail': why, 'at': utcnow()}
    store.update(fn)
    if outcome.get('kept') == 'critical-unresolved':
        return 'critical-unresolved'
    if outcome.get('kept') == 'terminal-complete':
        store.event('critical-after-terminal', why=why, unit=unit, criticalKind=kind,
                    note='the terminal success was published first and is never overridden; recorded for the owner')
        _notify(store, m, 'blocker', 'after completion: a problem was detected', f'{why}; unit {unit}',
                key=f'critical-after-terminal-{int(now // 3600)}')
        return 'terminal-complete'
    store.event('critical-unresolved', why=why, unit=unit, invocationId=crit['invocationId'], criticalKind=kind,
                note='never stopped or killed: ownership is not verified; resume, completion and new work are refused')
    _notify(store, m, 'blocker', 'CRITICAL: unverified process (needs a human)', f'{why}; unit {unit}',
            key=f'critical-{int(now // 3600)}')
    return 'critical-unresolved'


def check_critical(store, m, now):
    """A pass over an unresolved critical state: escalate hourly while the unit runs; resolve when it is gone."""
    s = store.status()
    crit = s['critical']
    if crit.get('kind') in ('supervision', 'enumeration'):
        # an unknown-visibility critical state (2.1.1): only an authoritative listing can end the uncertainty; a failed
        # one raises (the watchdog records a failed check and keeps escalating hourly)
        if FX.hit('list-units', store, where='critical') == 'fail':  # acceptance tests only (faults.py)
            raise S.SystemdEnumerationError(f'systemctl --user list-units {store.unit_prefix()}*: injected failure '
                                            '(test-only)')
        units = S.list_units(store.unit_prefix())
        _sid, cur = _current_attempt(s)
        known = {store.supervisor_unit()} | ({cur['unit']} if cur else set())
        others = sorted(n for n, act, _ in units if n.endswith('.service') and n[:-8] not in known
                        and S.is_running_state(act))
        if others:
            _notify(store, m, 'blocker', 'CRITICAL still unresolved: unknown units of this campaign run',
                    f'{crit["why"]} (since {crit["since"]}); running, not this campaign\'s recorded units: {others}',
                    key=f'critical-{int(now // 3600)}')
            return 'critical-unresolved'
    props = S.show(crit['unit'])
    if S.is_running(props) and (props.get('InvocationID') or '') == (crit.get('invocationId') or ''):
        _notify(store, m, 'blocker', 'CRITICAL still unresolved', f'{crit["why"]} (since {crit["since"]})',
                key=f'critical-{int(now // 3600)}')
        return 'critical-unresolved'
    if S.is_running(props):  # the same name now runs another invocation: still nothing this campaign owns
        _notify(store, m, 'blocker', 'CRITICAL: the unit was replaced by another process',
                f'{crit["unit"]} now runs InvocationID {props.get("InvocationID")}', key=f'critical-{int(now // 3600)}')
        return 'critical-unresolved'

    resolution = 'the unverified unit is no longer running (owner decides what follows)'
    if crit.get('kind') in ('supervision', 'enumeration'):
        resolution = ('visibility restored: an authoritative unit listing shows no unit of this campaign other than its '
                      'recorded attempt, and the unit named is no longer running (owner decides what follows; a recorded '
                      'attempt still running is brought to an ownership-verified safe stop)')

    def fn(x):
        x['critical'] = {**crit, 'state': 'resolved', 'resolvedAt': utcnow(), 'resolution': resolution}
    store.update(fn)
    store.event('critical-resolved', unit=crit['unit'], since=crit['since'])
    _notify(store, m, 'blocker', 'critical state resolved: the unverified unit is gone',
            f'{crit["unit"]} is no longer running; the campaign stays failed for the owner', key=f'critical-resolved-'
            f'{crit["since"]}')
    # an attempt left open behind it is finalized (its reservations charged in full)
    sid, att = _current_attempt(store.status())
    if att and att.get('unit') == crit['unit'] and att.get('state') != 'ended':
        finalize(store, m, att, S.show(att['unit']), 'ended-unverified', crit['why'])
    return 'critical-resolved'


def request(store, m, why, now=None):
    """Ask the campaign's current, unsupervised attempt to stop at a safe point (after verifying ownership)."""
    now = now or time.time()
    s = store.status()
    sid, att = _current_attempt(s)
    if att is None:
        return 'no-current-attempt'
    if (s.get('safeStop') or {}).get('phase') in ACTIVE_PHASES:
        return advance(store, m, now)
    props = S.show(att['unit'])
    if not S.is_running(props):
        if att.get('state') != 'ended':
            return finalize(store, m, att, props, 'ended-unsupervised', why)
        return 'nothing-running'
    if not att.get('invocationId'):
        att = recover_identity(store, sid, att, props)
    ok, owhy = ownership(store.unit_prefix(), att, props, boot_id())
    if not ok:
        return critical(store, m, f'an unsupervised worker could not be verified as this campaign\'s attempt: {owhy}',
                        att['unit'], props)
    grace = m['monitor'].get('safeStopGraceSeconds', 300)
    adir = store.attempt_dir(sid, att['attempt'])
    atomic_write_json(os.path.join(adir, 'STOP_REQUESTED'), {'t': utcnow(), 'reason': 'safe-stop', 'why': why[:600]})
    ss = {'phase': 'grace', 'stage': sid, 'attempt': att['attempt'], 'unit': att['unit'],
          'invocationId': att['invocationId'], 'why': why, 'requestedAt': utcnow(), 'graceUntil': iso_of(now + grace)}

    def fn(x):
        x['safeStop'] = ss
        x['stages'][sid]['attempts'][-1].update({'stopReason': 'safe-stop', 'stopRequestedAt': utcnow()})
    store.update(fn)
    store.event('safe-stop-requested', stage=sid, attempt=att['attempt'], unit=att['unit'],
                invocationId=att['invocationId'], ownership={'ok': True, 'why': owhy}, graceSeconds=grace, why=why)
    _notify(store, m, 'blocker', f'unsupervised worker: safe stop requested ({sid} a{att["attempt"]})',
            f'{why}; STOP_REQUESTED written, grace {grace} s, then a controlled stop of {att["unit"]}',
            key=f'safe-stop-{sid}-a{att["attempt"]}')
    return 'safe-stop-requested'


def recover_identity(store, sid, att, props):
    """The attempt record with its InvocationID recovered from verified launch evidence (B2), else unchanged."""
    ev, problem = launch_evidence(store.attempt_dir(sid, att['attempt']), att)
    inv = props.get('InvocationID') or ''
    boot = boot_id()
    if problem or not ev or not inv:
        return att
    checks = {'invocationId': inv, 'bootId': boot, 'campaign': store.cid, 'stage': sid, 'attempt': att['attempt']}
    if any(ev.get(k) != v for k, v in checks.items()) or (att.get('bootId') and att['bootId'] != boot):
        return att
    upd = {'invocationId': inv, 'bootId': att.get('bootId') or boot, 'identityFrom': 'launch evidence (started.json)'}
    store.update(lambda x: x['stages'][sid]['attempts'][-1].update(upd))
    store.event('attempt-identity-recovered', stage=sid, attempt=att['attempt'], unit=att['unit'], invocationId=inv,
                launchId=att.get('launchId'), note='InvocationID proven by the attempt\'s own launch evidence')
    return {**att, **upd}


def advance(store, m, now):
    """Drive a pending safe stop one step (idempotent; resumable after any interruption)."""
    s = store.status()
    ss = dict(s.get('safeStop') or {})
    if ss.get('phase') not in ACTIVE_PHASES:
        return 'idle'
    att = s['stages'][ss['stage']]['attempts'][-1]
    if att.get('attempt') != ss['attempt']:
        return critical(store, m, f'safe-stop record names attempt {ss["attempt"]}, the stage\'s last is '
                                  f'{att.get("attempt")}', ss['unit'], S.show(ss['unit']))
    props = S.show(ss['unit'])
    if not S.is_running(props):
        method = {'grace': 'safe-point', 'terminating': 'stop', 'killing': 'kill'}[ss['phase']]
        return finalize(store, m, att, props, method, ss['why'])
    ok, owhy = ownership(store.unit_prefix(), att, props, boot_id())
    if not ok:
        return critical(store, m, f'safe stop interrupted: ownership no longer verified: {owhy}', ss['unit'], props)
    stop_t = m['units']['stopTimeoutSeconds']
    if ss['phase'] == 'grace' and now >= ts_of(ss['graceUntil']):
        S.stop(ss['unit'], no_block=True)
        ss.update({'phase': 'terminating', 'terminateAt': utcnow(), 'killAfter': iso_of(now + stop_t + 15)})
        store.event('safe-stop-action', action='stop', stage=ss['stage'], attempt=ss['attempt'], unit=ss['unit'],
                    invocationId=props.get('InvocationID'), note='no safe point reached within the grace period')
    elif ss['phase'] == 'terminating' and now >= ts_of(ss['killAfter']):
        S.kill(ss['unit'], 'SIGKILL', 'all')
        ss.update({'phase': 'killing', 'killAt': utcnow(), 'giveUpAfter': iso_of(now + 60)})
        store.event('safe-stop-action', action='kill', stage=ss['stage'], attempt=ss['attempt'], unit=ss['unit'],
                    invocationId=props.get('InvocationID'))
    elif ss['phase'] == 'killing' and now >= ts_of(ss['giveUpAfter']):
        return critical(store, m, f'{ss["unit"]} survived SIGKILL for 60 s: termination cannot be verified',
                        ss['unit'], props)
    else:
        return f'safe-stop-{ss["phase"]}'
    store.update(lambda x: x.update({'safeStop': ss}))
    return f'safe-stop-{ss["phase"]}'


def finalize(store, m, att, props, method, why):
    """Record the end of an attempt that ended while unsupervised: outcome, evidence, charges; campaign stays failed."""
    s = store.status()
    sid = next((k for k, v in s['stages'].items() if v['attempts'] and v['attempts'][-1] is not None and
                v['attempts'][-1].get('attempt') == att['attempt'] and v['attempts'][-1].get('unit') == att['unit']),
               None)
    if sid is None:
        return 'unknown-attempt'
    n = att['attempt']
    adir = store.attempt_dir(sid, n)
    exit_rec = read_json(os.path.join(adir, 'exit.json'))
    tail = ''
    try:
        with open(os.path.join(adir, 'output.txt'), 'rb') as f:
            f.seek(max(0, os.path.getsize(f.name) - 65536))
            tail = f.read().decode('utf-8', 'replace')
    except OSError:
        pass
    st = stage_by_id(m, sid)
    stop_reason = 'safe-stop' if method in ('safe-point', 'stop', 'kill') else None
    cls = C.classify(st, exit_rec, props, stop_reason, tail, oom_kills=(exit_rec or {}).get('oomKill') or 0,
                     runtime_guard=att.get('runtimeGuard'))
    outcome = {**cls, 'action': 'failed', 'safeStop': method,
               'why': f'{method}: {why}' if method != 'safe-point' else f'stopped at a safe point: {why}'}
    if props.get('LoadState') == 'loaded':
        S.reset_failed(att['unit'])

    def fn(x):
        a = x['stages'][sid]['attempts'][-1]
        a.update({'state': 'ended', 'endedAt': utcnow(), 'exit': exit_rec, 'unitResult': props.get('Result'),
                  'outcome': outcome})
        x['stages'][sid]['state'] = 'failed'
        x['stages'][sid]['reason'] = f'{cls["class"]}: {outcome["why"]}'
        if (x.get('current') or {}).get('stage') == sid:
            x['current'] = None
        if x.get('safeStop'):
            x['safeStop'].update({'phase': 'done', 'method': method, 'doneAt': utcnow()})
        if x.get('state') != 'failed':
            x['state'] = 'failed'
            x['stateReason'] = f'{cls["class"]}: {outcome["why"]}'
            x['stateAt'] = utcnow()
    store.update(fn)
    atomic_write_json(os.path.join(adir, 'attempt.json'), store.status()['stages'][sid]['attempts'][-1])
    try:
        b = Budget.for_campaign(store.dir)
        rid = att.get('reservation')
        usage, conflicts = read_usage(adir)
        if rid and usage is not None and rid in b.totals()['open']:
            b.settle(rid, usage, 'complete' if cls['class'] == 'success' else 'interrupted',
                     conflicts=conflicts or None)
            store.event('budget-settled-from-usage', reservation=rid, note='the attempt\'s own usage report')
        charged = b.reconcile(lambda o: (o.get('stage'), o.get('attempt')) != (sid, n))
        if charged:
            store.event('budget-reconciled', charged=charged, note='open reservations of the stopped attempt charged '
                                                                   'in full')
    except BudgetError as e:
        store.event('budget-error', detail=e.reason)
    # a safe stop this module drove ends in safe-stop-complete; an attempt that ended by itself (or by someone else)
    # while unsupervised or unverified is only finalized
    store.event('safe-stop-complete' if method in ('safe-point', 'stop', 'kill') else 'attempt-finalized-unsupervised',
                stage=sid, attempt=n, unit=att['unit'], method=method, cls=cls['class'], exitCode=cls['code'],
                signal=cls['signal'])
    _notify(store, m, 'blocker', f'unsupervised worker ended ({method}); campaign failed',
            f'{sid} attempt {n}: {cls["class"]} ({cls["detail"]}); evidence kept; needs a human',
            key=f'safe-stop-done-{sid}-a{n}')
    return f'safe-stop-done ({method})'
