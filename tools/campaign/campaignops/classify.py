"""Failure classification and the retry decision (deterministic; no code is ever changed by the supervisor).

Only explicitly classified, scientifically neutral failures are retried, from a verified checkpoint, within the stage's
retry policy (default: at most 3 retries, backoff 60/120/300 s, counters persisted in status.json):
  transient    a declared transient exit code (75 = EX_TEMPFAIL by default)
  worker-lost  the worker was killed by a signal nobody requested, or vanished (host restart, unit lost)
  stall        the supervisor stopped it: no progress, no log growth and no CPU for the stage's stall window, or (policy
               2.0.0) no new monotonic milestone before its deadline (stop reason no-progress)
  heap-oom     a Node/V8 heap exhaustion (exit 134 / SIGABRT + the V8 message): retried ONLY with the next preapproved
               larger heap and only if the host has the headroom; otherwise escalated
  cgroup-oom   the unit hit its MemoryMax (the kernel OOM-killed it inside its cgroup): retried only with a preapproved
               larger MemoryMax step and headroom; otherwise escalated
Never retried: integrity (seal/pin mismatch, parity failure), data-boundary, protocol-stop (a frozen rule stopped for the
owner), resource (disk reserve, memory headroom), budget (hard cap), unknown exits, owner stop/pause. A terminal owner
gate is success.

Supervisor stop reasons added by policy 2.0.0 (OPS01A): no-progress → stall; disk-reserve (a runtime breach of the disk
reserve) → resource; budget-incident (an overrun, malformed telemetry or a cap breach in the ledger) → budget;
ledger-integrity (the ledger does not replay) → integrity; safe-stop (an unsupervised worker stopped by the watchdog
after its supervisor could not be restarted) → safe-stopped, which fails the campaign for a human. An attempt that still
exits 0 after such a request completed its work and is classified success.

MSD1 A05A preparation (opt-in `resources.hostGuard`, hostguard.py): host-hold (a latched D1 host-resource hold) →
resource-hold (blocked); host-critical (lost telemetry, an OOM event, an untrusted state) → resource-critical (failed).
Neither is ever retried automatically. Campaigns without the guard never see these reasons.
"""
import re

from .util import stable_id

HEAP_OOM = re.compile(r'JavaScript heap out of memory|Reached heap limit|Ineffective mark-compacts near heap limit|'
                      r'FATAL ERROR: .*heap', re.I)
SIGNALS = {1: 'SIGHUP', 2: 'SIGINT', 6: 'SIGABRT', 9: 'SIGKILL', 11: 'SIGSEGV', 15: 'SIGTERM'}
DEFAULT_EXIT_CODES = {'0': 'success', '75': 'transient'}

# what each class does to the campaign when it is not retried
TERMINAL_OF = {'integrity': 'failed', 'data-boundary': 'failed', 'unknown': 'failed', 'timeout': 'failed',
               'heap-oom': 'failed', 'cgroup-oom': 'failed', 'transient': 'failed', 'worker-lost': 'failed',
               'stall': 'failed', 'protocol-stop': 'blocked', 'resource': 'blocked', 'budget': 'blocked',
               'forecast-stop': 'blocked', 'owner-stop': 'stopped', 'owner-pause': 'paused',
               'safe-stopped': 'failed', 'resource-hold': 'blocked', 'resource-critical': 'failed'}
SAFE_STOP_REASONS = {'no-progress': ('stall', 'no new monotonic progress milestone before its deadline (CPU and log '
                                               'activity are not progress): stopped by the supervisor'),
                     'disk-reserve': ('resource', 'free disk space fell below the hard reserve during the stage: '
                                                  'stopped at a safe point; nothing was deleted'),
                     'budget-incident': ('budget', 'a budget incident (overrun, malformed telemetry or cap breach) '
                                                   'stopped the stage for the owner'),
                     'ledger-integrity': ('integrity', 'the budget ledger does not replay: stopped (fail closed)'),
                     'safe-stop': ('safe-stopped', 'an unsupervised worker was brought to a safe stop after its '
                                                   'supervisor could not be restarted'),
                     'host-hold': ('resource-hold', 'a latched D1 host-resource hold stopped the stage at a safe point '
                                                    '(hostguard.py; cleared only by resume --note after recovery)'),
                     'host-critical': ('resource-critical', 'a critical host-resource state stopped the stage at a '
                                                            'safe point (fail closed; never retried automatically)')}


def classify(stage, exit_rec, unit_props, stop_reason, log_tail, oom_kills=0, runtime_guard=None):
    """Classify one ended attempt. Returns {'class', 'detail', 'code', 'signal', 'signature'}."""
    code = sig = None
    if exit_rec:
        code, sig = exit_rec.get('exitCode'), exit_rec.get('signal')
    elif unit_props and unit_props.get('LoadState') == 'loaded':
        # the wrapper did not write its exit record (killed with its unit): systemd's view of the main process
        if unit_props.get('ExecMainCode') == '1':  # CLD_EXITED
            code = _int(unit_props.get('ExecMainStatus'))
        elif unit_props.get('ExecMainCode') in ('2', '3'):  # CLD_KILLED / CLD_DUMPED
            sig = _int(unit_props.get('ExecMainStatus'))
    result = (unit_props or {}).get('Result')
    tail = log_tail or ''
    heap_line = next((ln.strip() for ln in tail.splitlines() if HEAP_OOM.search(ln)), None)

    def out(cls, detail):
        return {'class': cls, 'detail': detail, 'code': code, 'signal': sig, 'result': result,
                'signature': stable_id(cls, code, sig, heap_line or '')}

    if stop_reason in ('owner-stop', 'owner-pause'):
        return out(stop_reason, f'stopped at the owner\'s request ({stop_reason})')
    if stop_reason == 'stall':
        return out('stall', 'no progress, log growth or CPU during the stage stall window: stopped by the supervisor')
    if stop_reason in SAFE_STOP_REASONS and code != 0:
        return out(*SAFE_STOP_REASONS[stop_reason])
    if stop_reason == 'forecast-stop' and code not in (0,):
        return out('forecast-stop', 'stopped at a safe point by the forecast rule')
    if result == 'timeout' or stop_reason == 'timeout':
        if runtime_guard == 'budget':
            return out('budget', 'the hard time cap (RuntimeMaxSec from the budget) ended the unit')
        return out('timeout', 'the stage exceeded its hard maximum duration (RuntimeMaxSec)')
    if result == 'oom-kill' or (oom_kills or 0) > 0:
        return out('cgroup-oom', f'the kernel OOM killer acted inside the unit\'s cgroup ({oom_kills} kill(s))')
    codes = dict(DEFAULT_EXIT_CODES)
    codes.update(stage.get('exitCodes') or {})
    if code is not None:
        cls = codes.get(str(code))
        if cls:
            return out(cls, f'exit {code} → declared class {cls}')
        if code == 134 and heap_line:
            return out('heap-oom', f'exit 134 with "{heap_line[:120]}"')
        if code > 128 and (code - 128) in (9, 15) and not stop_reason:
            return out('worker-lost', f'exit {code} (killed by {SIGNALS.get(code - 128)} via a shell)')
        return out('unknown', f'exit {code} has no declared class: escalated, never retried blindly')
    if sig is not None:
        if sig == 6 and heap_line:
            return out('heap-oom', f'SIGABRT with "{heap_line[:120]}"')
        if sig in (9, 15, 1, 2):
            return out('worker-lost', f'killed by {SIGNALS.get(sig, sig)} (not requested by the supervisor)')
        return out('unknown', f'killed by signal {SIGNALS.get(sig, sig)}: escalated')
    return out('worker-lost', 'the worker ended without an exit record and its unit is gone (host restart or lost '
                              'unit)')


def decide(stage, campaign_retry, cls_rec, history, memory_steps_used, headroom_ok):
    """The action for a classified attempt: complete | retry | retry-memory | paused | stopped | blocked | failed.
    `history` is the stage's earlier ended attempts (dicts with 'class', 'signature', 'progressMark'),
    `memory_steps_used` the number of preapproved memory steps already applied, `headroom_ok(step) -> (bool, why)`."""
    cls = cls_rec['class']
    policy = stage.get('retry') or campaign_retry
    if cls == 'success':
        return {'action': 'complete'}
    if cls in ('owner-pause', 'owner-stop'):
        return {'action': TERMINAL_OF[cls], 'why': cls_rec['detail']}
    allowed = set(policy.get('classes') or [])
    retries_used = sum(1 for h in history if h.get('action', '').startswith('retry'))
    if cls not in allowed:
        return {'action': TERMINAL_OF.get(cls, 'failed'),
                'why': f'{cls}: never retried automatically ({cls_rec["detail"]})'}
    if retries_used >= policy['max']:
        return {'action': 'failed', 'why': f'{cls}: retry policy exhausted ({retries_used} of {policy["max"]} retries '
                                           f'used; {cls_rec["detail"]})'}
    backoff = policy['backoffSeconds'][min(retries_used, len(policy['backoffSeconds']) - 1)]
    if cls in ('heap-oom', 'cgroup-oom'):
        steps = stage.get('memoryRetry') or []
        if cls == 'cgroup-oom':
            steps = [s for s in steps if s.get('memoryMax')]
        if memory_steps_used >= len(steps):
            return {'action': 'failed', 'why': f'{cls}: no further preapproved memory step '
                                               f'({memory_steps_used} of {len(steps)} used) — diagnose; never raise '
                                               'memory indefinitely'}
        step = steps[memory_steps_used]
        ok, why = headroom_ok(step)
        if not ok:
            return {'action': 'failed', 'why': f'{cls}: the preapproved step {step} has no safe headroom ({why})'}
        return {'action': 'retry-memory', 'step': memory_steps_used, 'memory': step, 'backoffSeconds': backoff,
                'why': f'{cls}: bounded memory retry with preapproved step {memory_steps_used + 1} of {len(steps)}'}
    n = policy.get('escalateIdenticalNoProgress') or 0
    if cls in ('stall', 'worker-lost') and n >= 2 and len(history) >= n - 1:
        recent = history[-(n - 1):]
        if all(h.get('signature') == cls_rec['signature'] for h in recent) and \
                all(h.get('progressMark') == cls_rec.get('progressMark') for h in recent):
            return {'action': 'failed', 'why': f'{cls}: {n} identical failures without progress between them — no '
                                               'predefined safe action resolves it (early escalation)'}
    return {'action': 'retry', 'backoffSeconds': backoff,
            'why': f'{cls}: retry {retries_used + 1} of {policy["max"]} after {backoff} s'}


def _int(x):
    try:
        return int(x)
    except (TypeError, ValueError):
        return None
