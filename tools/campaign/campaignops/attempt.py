"""`run-attempt`: the main process of every stage-attempt unit.

It starts the stage command as its child (same cgroup, the unit's limits), forwards SIGTERM/SIGINT/SIGHUP, and writes
the attempt's exit record (exit code or signal, times, the unit cgroup's memory peak and CPU) atomically before it exits
with the child's status. The record survives the supervisor: a supervisor that was dead when the worker ended reads it
on its next start. If the whole unit is killed (cgroup OOM, SIGKILL of the unit), there is no record and the supervisor
falls back to systemd's view of the unit.

Launch evidence (policy 2.1.0, OPS01B B2): before the stage command starts, started.json records the launch id the
supervisor generated for this attempt (MT_LAUNCH_ID), the unit's own InvocationID as systemd gives it to the process
($INVOCATION_ID), the boot id and the campaign/stage/attempt identity. A supervisor that could not read the unit's
properties after its launch (a query failure, a client timeout, its own death) proves from this record — never from the
unit name alone — that the running unit is its attempt. exit.json repeats the launch id and InvocationID.
"""
import json
import os
import signal
import subprocess
import sys

from .resources import cgroup_sample, own_cgroup
from .util import atomic_write_json, boot_id, read_json, utcnow


def launch_evidence(attempt_dir, att, name='started.json'):
    """(record, problem) of an attempt's launch evidence: (None, None) when there is none yet; a record whose launch id
    is not the attempt's is a problem (never adopted)."""
    rec = read_json(os.path.join(attempt_dir, name))
    if rec is None:
        return None, None
    if not isinstance(rec, dict) or not att.get('launchId') or rec.get('launchId') != att.get('launchId'):
        return None, (f'{name} names launch {rec.get("launchId") if isinstance(rec, dict) else None!r}, the attempt '
                      f'{att.get("launchId")!r}')
    return rec, None


class _Dups(dict):
    """A JSON object that remembers the values of its duplicated keys (usage reports: never "last value wins")."""
    dups = None


def _keep_dups(pairs):
    out, dups = _Dups(), {}
    for k, v in pairs:
        if k in out:
            dups.setdefault(k, [out[k]]).append(v)
        out[k] = v
    out.dups = dups
    return out


def _all_values(obj, key):
    """Every value `obj` gives `key` (a duplicated field keeps all of them, in order); [] when absent."""
    if isinstance(obj, _Dups) and obj.dups and key in obj.dups:
        return list(obj.dups[key])
    return [obj[key]] if key in obj else []


def read_usage(attempt_dir):
    """(amounts, conflicts) of the attempt's usage report: amounts None when it reported none (missing telemetry).

    Normal case: every record that may be a usage report is unambiguous — the last one is the report (distinct valid
    reports keep their meaning). Ambiguity is detected BEFORE a record is selected or discarded (policy 2.1.1, SD05
    F3): a record any of whose `kind` values is "usage" is a possible usage report, so a duplicated or conflicting
    `kind` in either order, a repeated enclosing `amounts` object, a counter given twice, an `amounts` that is not an
    object, or a complete line that does not parse but names "usage" — anywhere in the file, before or after a valid
    report — makes the whole report malformed. Then nothing is read last-key-wins: amounts is {} and `conflicts` holds,
    per counter, every value any possible usage record gave it (charged at least the reservation and the largest valid
    value) plus `_record`, the reasons. The raw progress.jsonl stays in the attempt directory as the evidence.

    It is read at finalization, after the worker has ended (review of 2.1.1): a final line without its newline is a
    record like any other (a JSON object cannot be cut into another valid one), and when it does not parse but names
    "usage" it is a malformed record. When there is more than one possible usage record, one without usable amounts
    (absent, empty or not an object) makes the report malformed too: it never discards an earlier valid value. A lone
    usage record without amounts stays missing telemetry."""
    path = os.path.join(attempt_dir, 'progress.jsonl')
    try:
        with open(path, 'rb') as f:
            data = f.read()
    except FileNotFoundError:
        return None, {}
    cands = []  # (amounts objects, reasons) of every possible usage record, in file order
    lines = data.split(b'\n')
    for i, raw in enumerate(lines):
        if not raw.strip():
            continue
        last = i == len(lines) - 1  # no newline after it: the worker has ended, so it is final, not in progress
        try:
            r = json.loads(raw.decode('utf-8'), object_pairs_hook=_keep_dups)
        except (ValueError, UnicodeDecodeError):
            if b'"usage"' in raw:
                cands.append(([], [f'a{" final unterminated" if last else " complete"} line that does not parse '
                                   f'names "usage": {raw[:120]!r}']))
            continue
        if not isinstance(r, dict) or 'usage' not in _all_values(r, 'kind'):
            continue
        why = []
        if r.dups:
            why.append(f'duplicate field(s) {sorted(r.dups)}'
                       + (f' (kind values {r.dups["kind"]})' if 'kind' in r.dups else ''))
        objs = _all_values(r, 'amounts')
        for o in objs:
            if not isinstance(o, dict):
                why.append(f'amounts is not an object: {str(o)[:80]}')
            elif isinstance(o, _Dups) and o.dups:
                why.append(f'counter(s) given more than once: {sorted(o.dups)}')
        cands.append((objs, why))
    if not cands:
        return None, {}
    if len(cands) > 1:  # a usage record without usable amounts next to another one: never a silent "missing"
        for objs, why in cands:
            if not why and not any(isinstance(o, dict) and o for o in objs):
                why.append('a usage record without amounts (absent or empty) next to other usage records')
    if not any(why for _o, why in cands):
        amounts = cands[-1][0][0] if cands[-1][0] else None
        return (dict(amounts) if isinstance(amounts, dict) else amounts), {}
    conflicts = {'_record': []}
    for i, (objs, why) in enumerate(cands, 1):
        if why:
            conflicts['_record'].append(f'usage record {i} of {len(cands)}: ' + '; '.join(why))
        for o in objs:
            if isinstance(o, dict):
                for k in o:
                    conflicts.setdefault(k, []).extend(_all_values(o, k))
    return {}, conflicts


def run_attempt(attempt_dir, argv):
    os.makedirs(attempt_dir, exist_ok=True)
    cg = own_cgroup()
    att = os.environ.get('MT_ATTEMPT', '')
    ident = {'t': utcnow(), 'launchId': os.environ.get('MT_LAUNCH_ID'), 'invocationId': os.environ.get('INVOCATION_ID'),
             'bootId': boot_id(), 'campaign': os.environ.get('MT_CAMPAIGN_ID'), 'stage': os.environ.get('MT_STAGE'),
             'attempt': int(att) if att.isdigit() else None, 'wrapperPid': os.getpid(), 'cgroup': cg, 'argv': argv}
    # the launch evidence is durable before the stage command does anything
    atomic_write_json(os.path.join(attempt_dir, 'started.json'), ident)
    child = subprocess.Popen(argv)  # stdout/stderr: the unit's log (StandardOutput=append:…)
    atomic_write_json(os.path.join(attempt_dir, 'started.json'), {**ident, 'childPid': child.pid})

    def forward(signum, _frame):
        try:
            child.send_signal(signum)
        except ProcessLookupError:
            pass

    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, forward)
    while True:
        try:
            rc = child.wait()
            break
        except InterruptedError:
            continue
    sample = cgroup_sample(cg) or {}
    rec = {'t': utcnow(), 'exitCode': rc if rc >= 0 else None, 'signal': -rc if rc < 0 else None,
           'memoryPeakBytes': sample.get('memoryPeak'), 'cpuUsageUsec': sample.get('cpuUsageUsec'),
           'oomKill': sample.get('oomKill'), 'childPid': child.pid, 'launchId': ident['launchId'],
           'invocationId': ident['invocationId']}
    atomic_write_json(os.path.join(attempt_dir, 'exit.json'), rec)
    sys.stdout.flush()
    os._exit(rc if rc >= 0 else 128 - rc)
