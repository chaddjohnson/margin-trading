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


def read_usage(attempt_dir):
    """(amounts, conflicts) of the attempt's last usage report: amounts None when it reported none (missing telemetry);
    conflicts maps a counter given more than once in that report to all its values (malformed telemetry, charged at
    least the largest valid value), or names a duplicated record field."""
    path = os.path.join(attempt_dir, 'progress.jsonl')
    try:
        with open(path, 'rb') as f:
            data = f.read()
    except FileNotFoundError:
        return None, {}
    last = None
    for raw in data[:data.rfind(b'\n') + 1].split(b'\n'):
        if not raw.strip():
            continue
        try:
            r = json.loads(raw.decode('utf-8'), object_pairs_hook=_keep_dups)
        except (ValueError, UnicodeDecodeError):
            continue
        if isinstance(r, dict) and r.get('kind') == 'usage':
            last = r
    if last is None:
        return None, {}
    conflicts = {}
    if last.dups:
        conflicts['_record'] = [f'duplicate field(s) {sorted(last.dups)} in the usage record']
    amounts = last.get('amounts')
    if isinstance(amounts, _Dups) and amounts.dups:
        conflicts.update({k: list(v) for k, v in amounts.dups.items()})
    if isinstance(amounts, _Dups):
        amounts = dict(amounts)
    return amounts, conflicts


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
