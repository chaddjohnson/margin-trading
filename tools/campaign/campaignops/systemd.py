"""The systemd user-manager adapter: transient units (systemd-run --user), properties, stop/kill, slices, timers.

Units are identified by name AND by systemd's InvocationID (unique per run), never by PID, so a recycled PID can never be
mistaken for a worker. Every call has a timeout; a failing systemctl is reported, never retried blindly.
"""
import os
import subprocess

SYSTEMCTL = '/usr/bin/systemctl'
SYSTEMD_RUN = '/usr/bin/systemd-run'
JOURNALCTL = '/usr/bin/journalctl'


class SystemdError(RuntimeError):
    pass


class SystemdTimeout(SystemdError):
    """The client timed out: whether the request took effect is UNKNOWN (policy 2.1.0, OPS01B B2) — never read as a
    definite failure."""


class SystemdEnumerationError(SystemdError):
    """A unit listing that is not a trustworthy answer (a non-zero exit even with partial output, a timeout, a line
    that does not parse): which units run is UNKNOWN, never an empty list (policy 2.1.1, SD05 F2)."""


# One running-state rule for every check (properties and listings): a unit may still have live processes while it is
# active, activating, reloading or deactivating, and it is not gone while it is refreshing or in maintenance (systemd
# 254+; 2.1.1 review). A listing that shows any state outside RUNNING_STATES and NOT_RUNNING_STATES is unusable
# (unknown), never read as "not running".
RUNNING_STATES = ('active', 'activating', 'reloading', 'deactivating', 'refreshing', 'maintenance')
NOT_RUNNING_STATES = ('inactive', 'failed')


def _run(argv, timeout=60, check=True):
    try:
        cp = subprocess.run(argv, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired as e:
        raise SystemdTimeout(f'timeout after {timeout}s: {" ".join(argv)}') from e
    if check and cp.returncode != 0:
        raise SystemdError(f'{" ".join(argv[:4])}… exit {cp.returncode}: {cp.stderr.strip()[:500]}')
    return cp


def show(unit, props=('LoadState', 'ActiveState', 'SubState', 'Result', 'InvocationID', 'MainPID',
                      'ExecMainCode', 'ExecMainStatus', 'ControlGroup', 'NRestarts', 'ActiveEnterTimestamp',
                      'InactiveEnterTimestamp')):
    """Properties of a user unit as a dict ({'LoadState': 'not-found', ...} when the unit does not exist)."""
    argv = [SYSTEMCTL, '--user', 'show', unit] + [f'--property={p}' for p in props]
    cp = _run(argv, timeout=30)
    out = {}
    for line in cp.stdout.splitlines():
        if '=' in line:
            k, v = line.split('=', 1)
            out[k] = v
    return out


def is_loaded(props):
    return props.get('LoadState') == 'loaded'


def is_running(props):
    """A unit counts as running in any RUNNING_STATES state (its processes may live; it is not gone)."""
    return is_running_state(props.get('ActiveState'))


def is_running_state(active_state):
    return active_state in RUNNING_STATES


def start(unit, argv, *, slice_name=None, properties=None, env=None, cwd=None, log=None, description=None,
          collect=False):
    """Start argv as a transient service unit (systemd-run only; no property read). Raises SystemdError for a definite
    client error and SystemdTimeout when the outcome is unknown."""
    cmd = [SYSTEMD_RUN, '--user', f'--unit={unit}', '--quiet']
    if collect:
        cmd.append('--collect')
    if slice_name:
        cmd.append(f'--slice={slice_name}')
    if description:
        cmd.append(f'--description={description}')
    if cwd:
        cmd.append(f'--working-directory={cwd}')
    for k, v in (properties or {}).items():
        if v is None:
            continue
        cmd += ['-p', f'{k}={v}']
    if log:
        os.makedirs(os.path.dirname(log), exist_ok=True)
        cmd += ['-p', f'StandardOutput=append:{log}', '-p', f'StandardError=append:{log}']
    for k, v in (env or {}).items():
        cmd += ['-E', f'{k}={v}']
    cmd += ['--'] + list(argv)
    _run(cmd, timeout=120)


def launch(unit, argv, **kw):
    """start() then show(): the unit's properties after the start job (InvocationID, MainPID). A failure of either is
    raised; callers that must tell the two apart (OPS01B B1/B2) call start() and show() themselves."""
    start(unit, argv, **kw)
    return show(unit)


def launch_timer(unit, argv, *, interval_s, first_s=1, accuracy_s=1, env=None, cwd=None, log=None, description=None,
                 slice_name=None):
    """A transient timer + oneshot service (used by tests and by `watchdog --transient`)."""
    cmd = [SYSTEMD_RUN, '--user', f'--unit={unit}', '--quiet', f'--on-active={first_s}',
           f'--on-unit-active={interval_s}', f'--timer-property=AccuracySec={accuracy_s}s', '-p', 'Type=oneshot']
    if slice_name:
        cmd.append(f'--slice={slice_name}')
    if description:
        cmd.append(f'--description={description}')
    if cwd:
        cmd.append(f'--working-directory={cwd}')
    if log:
        cmd += ['-p', f'StandardOutput=append:{log}', '-p', f'StandardError=append:{log}']
    for k, v in (env or {}).items():
        cmd += ['-E', f'{k}={v}']
    cmd += ['--'] + list(argv)
    _run(cmd, timeout=60)


def stop(unit, no_block=False, timeout=300):
    argv = [SYSTEMCTL, '--user', 'stop', unit] + (['--no-block'] if no_block else [])
    return _run(argv, timeout=timeout, check=False).returncode


def kill(unit, signal='SIGTERM', whom='all'):
    return _run([SYSTEMCTL, '--user', 'kill', f'--signal={signal}', f'--kill-whom={whom}', unit], timeout=30,
                check=False).returncode


def reset_failed(unit):
    return _run([SYSTEMCTL, '--user', 'reset-failed', unit], timeout=30, check=False).returncode


def set_slice(slice_name, memory_high=None, memory_max=None):
    """Re-apply a slice's aggregate limits (the established convention of the containment launchers)."""
    props = []
    if memory_high:
        props.append(f'MemoryHigh={memory_high}')
    if memory_max:
        props.append(f'MemoryMax={memory_max}')
    props.append('MemorySwapMax=0')
    return _run([SYSTEMCTL, '--user', 'set-property', '--runtime', slice_name] + props, timeout=30, check=False).returncode


def list_units(prefix):
    """Every loaded user unit whose name starts with `prefix` (services, timers, slices) as [(name, active, sub)].

    Only a successful, fully parsed listing is an answer (policy 2.1.1, SD05 F2): a non-zero exit — even with partial
    output —, a timeout, or any line that does not parse as `UNIT LOAD ACTIVE SUB …` with a known ACTIVE state for a
    unit under `prefix` raises SystemdEnumerationError. An empty list therefore means verified empty."""
    argv = [SYSTEMCTL, '--user', 'list-units', '--all', '--plain', '--no-legend', '--no-pager', f'{prefix}*']
    try:
        cp = _run(argv, timeout=30, check=False)
    except SystemdTimeout as e:
        raise SystemdEnumerationError(f'unit listing {prefix}*: {e}') from e
    if cp.returncode != 0:
        n = len([x for x in cp.stdout.splitlines() if x.strip()])
        raise SystemdEnumerationError(f'unit listing {prefix}*: exit {cp.returncode}: {cp.stderr.strip()[:300]}'
                                      + (f' ({n} line(s) of partial output not trusted)' if n else ''))
    out = []
    for line in cp.stdout.splitlines():
        if not line.strip():
            continue
        f = line.split()
        if len(f) < 4 or not f[0].startswith(prefix) or f[2] not in RUNNING_STATES + NOT_RUNNING_STATES:
            raise SystemdEnumerationError(f'unit listing {prefix}*: unusable line {line.strip()[:200]!r}')
        out.append((f[0], f[2], f[3]))
    return out


def user_manager_state():
    cp = _run([SYSTEMCTL, '--user', 'is-system-running'], timeout=30, check=False)
    return cp.stdout.strip() or cp.stderr.strip()


def linger():
    cp = subprocess.run(['/usr/bin/loginctl', 'show-user', str(os.getuid()), '--property=Linger'],
                        capture_output=True, text=True, timeout=30)
    return cp.stdout.strip().split('=', 1)[-1] if cp.returncode == 0 else 'unknown'


def daemon_reload():
    return _run([SYSTEMCTL, '--user', 'daemon-reload'], timeout=60, check=False).returncode


def journal(unit, lines=50):
    cp = _run([JOURNALCTL, '--user', '-u', unit, '-n', str(lines), '--no-pager', '-o', 'short-iso-precise'],
              timeout=30, check=False)
    return cp.stdout
