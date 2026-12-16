"""Host and unit resource measurement: host memory, a unit's cgroup (memory, peak, CPU, OOM events), GPU, disk.

Disk thresholds come from the repository's storage policy helper (tools/storage/storage_preflight.py: the 100 GiB hard
reserve and the 120 GiB warning) so there is one policy, not two. Everything here is read-only.
"""
import importlib.util
import os
import subprocess

from .util import GiB, MiB

CGROUP_ROOT = '/sys/fs/cgroup'
NVIDIA_SMI = '/usr/bin/nvidia-smi'


def _load_storage():
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for cand in (os.path.join(here, 'storage_preflight.py'),  # an installed tool snapshot
                 os.path.join(os.path.dirname(here), 'storage', 'storage_preflight.py')):  # the repository layout
        if os.path.exists(cand):
            spec = importlib.util.spec_from_file_location('mt_storage_preflight', cand)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            return mod, cand
    raise ImportError('tools/storage/storage_preflight.py not found (the storage policy helper is required)')


storage, STORAGE_HELPER = _load_storage()
DEFAULT_RESERVE_GIB = storage.DEFAULT_RESERVE_GIB
DEFAULT_WARN_GIB = storage.DEFAULT_RESERVE_GIB + storage.DEFAULT_WARN_MARGIN_GIB


def meminfo():
    out = {}
    with open('/proc/meminfo') as f:
        for line in f:
            k, v = line.split(':', 1)
            parts = v.split()
            out[k] = int(parts[0]) * 1024 if len(parts) > 1 and parts[1] == 'kB' else int(parts[0])
    return out


def host_memory():
    m = meminfo()
    return {'totalBytes': m.get('MemTotal'), 'availableBytes': m.get('MemAvailable'),
            'swapFreeBytes': m.get('SwapFree'), 'swapTotalBytes': m.get('SwapTotal')}


def cgroup_dir(control_group):
    if not control_group:
        return None
    d = CGROUP_ROOT + control_group
    return d if os.path.isdir(d) else None


def _read_int(path):
    try:
        with open(path) as f:
            s = f.read().strip()
        return None if s == 'max' else int(s)
    except (OSError, ValueError):
        return None


def _read_kv(path):
    out = {}
    try:
        with open(path) as f:
            for line in f:
                k, _, v = line.partition(' ')
                try:
                    out[k] = int(v)
                except ValueError:
                    pass
    except OSError:
        pass
    return out


def cgroup_sample(control_group):
    """A unit's cgroup: memory.current, memory.peak, memory.max/high, CPU usage, OOM events; None if gone."""
    d = cgroup_dir(control_group)
    if not d:
        return None
    ev = _read_kv(os.path.join(d, 'memory.events'))
    return {'memoryCurrent': _read_int(os.path.join(d, 'memory.current')),
            'memoryPeak': _read_int(os.path.join(d, 'memory.peak')),
            'memoryMax': _read_int(os.path.join(d, 'memory.max')),
            'memoryHigh': _read_int(os.path.join(d, 'memory.high')),
            'cpuUsageUsec': _read_kv(os.path.join(d, 'cpu.stat')).get('usage_usec'),
            'oomKill': ev.get('oom_kill', 0), 'oom': ev.get('oom', 0), 'high': ev.get('high', 0),
            'pids': _cgroup_pids(d)}


def _cgroup_pids(d):
    pids = []
    for root, _dirs, files in os.walk(d):
        if 'cgroup.procs' in files:
            try:
                with open(os.path.join(root, 'cgroup.procs')) as f:
                    pids += [int(x) for x in f.read().split()]
            except OSError:
                pass
    return pids


def own_cgroup():
    try:
        with open('/proc/self/cgroup') as f:
            for line in f:
                if line.startswith('0::'):
                    return line.strip()[3:]
    except OSError:
        pass
    return None


def gpu_state(timeout=15):
    """Total/used/free VRAM (MiB) and the compute processes; None when no GPU/driver answers (read-only telemetry)."""
    if not os.path.exists(NVIDIA_SMI):
        return None
    try:
        cp = subprocess.run([NVIDIA_SMI, '--query-gpu=uuid,name,memory.total,memory.used,utilization.gpu',
                             '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=timeout)
        if cp.returncode != 0 or not cp.stdout.strip():
            return None
        uuid, name, total, used, util = [x.strip() for x in cp.stdout.splitlines()[0].split(',')]
        apps = subprocess.run([NVIDIA_SMI, '--query-compute-apps=pid,used_memory', '--format=csv,noheader,nounits'],
                              capture_output=True, text=True, timeout=timeout)
        procs = []
        for line in apps.stdout.splitlines():
            f = [x.strip() for x in line.split(',')]
            if len(f) == 2 and f[0].isdigit():
                procs.append({'pid': int(f[0]), 'usedMiB': int(f[1]) if f[1].isdigit() else None})
        return {'uuid': uuid, 'name': name, 'totalMiB': int(total), 'usedMiB': int(used), 'freeMiB': int(total) - int(used),
                'utilization': int(util) if util.isdigit() else None, 'processes': procs}
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None


TEST_DISK_ENV = 'MT_CAMPAIGN_TEST_DISK_FILE'


def disk(path):
    """Available bytes on the filesystem holding `path` (the storage helper's statvfs measure).

    Acceptance tests only: when MT_CAMPAIGN_TEST_DISK_FILE names a JSON file {"availableBytes": n}, that value replaces
    the measured free space (marked `injected`), so the reserve rules are exercised without filling a real filesystem.
    The production watchdog unit and the supervisors it launches never carry this variable."""
    m = dict(storage.measure(path))
    f = os.environ.get(TEST_DISK_ENV)
    if f:
        import json
        try:
            with open(f, 'rb') as fh:
                v = json.loads(fh.read().decode('utf-8'))['availableBytes']
        except (OSError, ValueError, KeyError, TypeError) as e:
            raise OSError(f'{TEST_DISK_ENV}={f}: unreadable test metric ({e})') from None
        if isinstance(v, bool) or not isinstance(v, int) or v < 0:
            raise OSError(f'{TEST_DISK_ENV}={f}: availableBytes must be a non-negative integer')
        m.update({'availableBytes': v, 'measuredBytes': m.get('availableBytes'), 'injected': True,
                  'injectedFrom': f})
    return m


def disk_level(path, reserve_gib=DEFAULT_RESERVE_GIB, warn_gib=DEFAULT_WARN_GIB):
    m = disk(path)
    a = m['availableBytes'] / GiB
    return ('STOP' if a <= reserve_gib else 'WARN' if a < warn_gib else 'OK'), m


def fmt_mib(n):
    return '—' if n is None else f'{n / MiB:.0f} MiB'
