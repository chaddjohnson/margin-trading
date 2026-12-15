"""`run-attempt`: the main process of every stage-attempt unit.

It starts the stage command as its child (same cgroup, the unit's limits), forwards SIGTERM/SIGINT/SIGHUP, and writes
the attempt's exit record (exit code or signal, times, the unit cgroup's memory peak and CPU) atomically before it exits
with the child's status. The record survives the supervisor: a supervisor that was dead when the worker ended reads it
on its next start. If the whole unit is killed (cgroup OOM, SIGKILL of the unit), there is no record and the supervisor
falls back to systemd's view of the unit.
"""
import os
import signal
import subprocess
import sys

from .resources import cgroup_sample, own_cgroup
from .util import atomic_write_json, utcnow


def run_attempt(attempt_dir, argv):
    os.makedirs(attempt_dir, exist_ok=True)
    cg = own_cgroup()
    child = subprocess.Popen(argv)  # stdout/stderr: the unit's log (StandardOutput=append:…)
    atomic_write_json(os.path.join(attempt_dir, 'started.json'),
                      {'t': utcnow(), 'wrapperPid': os.getpid(), 'childPid': child.pid, 'cgroup': cg, 'argv': argv})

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
           'oomKill': sample.get('oomKill'), 'childPid': child.pid}
    atomic_write_json(os.path.join(attempt_dir, 'exit.json'), rec)
    sys.stdout.flush()
    os._exit(rc if rc >= 0 else 128 - rc)
