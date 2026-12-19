"""The D1 host-resource guard (MSD1 A05A preparation §4/§5): host telemetry, rolling-window holds, a persisted latch.

Opt-in per campaign: `resources.hostGuard: {"thresholds": <path>, "sha256": <sha256 of that file>}` names a frozen
threshold file (schema `msd1-a05a-host-thresholds/1`, e.g. research/multi-security-d1-pool/assignment05a/preparation/host/
THRESHOLDS-v2.json). `init` refuses a missing, unparsable or mismatching file and keeps a read-only snapshot
(`hostguard/thresholds.json`, verified against the pin on every use). A campaign without the block behaves exactly as
before. There is no second watchdog: the campaign's own supervisor samples and acts, the existing watchdog keeps it
alive, and only an explicit `campaign.py resume <id> --note …` can clear a latched hold.

Telemetry (read-only; /proc and the campaign's cgroups only), one sample per `min(monitor.resourceSampleSeconds,
sampling.intervalSeconds)` while the supervisor drives the campaign, plus boundary samples (startup, admission, attempt
end, stage transition, before detachment in start/resume):
  /proc/meminfo MemAvailable · /proc/vmstat pswpin + pswpout (pages/s) and pgmajfault (faults/s) as deltas per second ·
  /proc/pressure/{cpu,memory,io} avg10 · statvfs of the campaign's disk path · /proc/diskstats await (ms per completed
  I/O) of the whole block device holding the campaign root, or `unavailable` with the reason (never invented) · the
  current attempt's cgroup memory.events (oom, oom_kill) and its slice's memory.current/peak/high/events.
Every sample carries UTC and monotonic times and the boot id; raw samples go to `hostguard/samples.jsonl` (bounded:
rotated at 4 MiB, 8 rotated files kept).

Verdicts (evaluate): ok | dispatch-stop | hold | critical.
  critical   no sample, a sample older than sampling.telemetryMaxAgeSeconds, missing essential telemetry, an OOM event
             in the campaign's cgroup (or its slice), an untrusted state (thresholds file ≠ its pin, an unreadable hold
             record): the hold is latched as critical and the campaign fails closed (no automatic retry).
  hold       memory below memory.runtimeFloorGiB for holdBelowFloorSeconds (15 s); sustained paging (pswpin+pswpout
             or major faults above their frozen triggers) together with degradation (any frozen PSI/await trigger
             exceeded) for 30 s; the work slice at nearLimitFraction × its MemoryHigh (immediate); a material
             interference declared by `campaign.py hold` (immediate). The hold is latched in `hold.json`, the running
             attempt is asked to stop at its next safe point (the existing bounded safe stop; never killed first) and
             the campaign is blocked with class `resource-hold`.
  dispatch-stop  the first reading below the memory floor, or paging with degradation not yet sustained: nothing new
             is admitted (the running attempt continues) until it clears or becomes a hold.
A latched hold survives supervisor restarts, reconciliation and host restarts (it is a file, read at every start), and
is never cleared by a timer, a reboot, a retry or progress. `resume --note` clears it only after a fresh window of
samples (recovery.stableSeconds, 120 s) in which every sample shows MemAvailable ≥ recovery.requireAvailableGiB (12
GiB) + the next stage's MemoryHigh, no paging, major-fault or degradation trigger, complete telemetry and no OOM event;
otherwise it refuses with the reason and the hold stays latched. Clearing and refusals are recorded in the hold record.

Lifecycle (MSD1 A05A engineering, brief 2026-12-19 §3.3; HG-2): every sample carries the attempt's lifecycle evidence
(`lifecycle`: state none | starting | running | uncertain | ended, its source and times). While an attempt is running,
the attempt cgroup's memory.events and its work slice's memory.current, memory.peak and memory.events are ESSENTIAL:
each must exist, be readable and hold a valid value (memory.current/peak a non-negative integer, never "max";
memory.events with integer oom and oom_kill), else it is missing telemetry (critical, no dispatch, no retry). Absence is
legitimate only with explicit evidence: no current attempt (state none, recorded by the supervisor from its status),
an attempt still `starting` (or `uncertain`) for at most START_GRACE_SECONDS after its launch record, or an attempt
whose end is recorded (state ended; the supervisor re-reads the attempt after a teardown race and samples again with
that evidence). A sample without lifecycle evidence while no attempt cgroup is named is missing telemetry
(`lifecycle`), never a healthy idle reading.

Test override (acceptance and unit tests only): MT_CAMPAIGN_TEST_HOST_FILE names a JSON file whose values replace the
host readings: memAvailableBytes, pagingPerSecond, majorFaultsPerSecond, psi {cpuSomeAvg10, memorySomeAvg10,
memoryFullAvg10, ioFullAvg10}; an absent or null essential value is missing telemetry. Optional: diskAwaitMs,
diskAvailableBytes, oomEvents (the attempt cgroup's), sliceMemoryCurrentBytes / sliceMemoryHighBytes. An unreadable file
is lost telemetry. Samples are marked `injected`. The production watchdog and the supervisors it launches never carry it.
"""
import math
import os
import re
import shutil
import time

from .util import (GiB, MiB, FileLock, LockBusy, append_jsonl, atomic_write_json, boot_id, fmt_bytes, parse_size,
                   read_json_strict, read_jsonl, sha256_file, utcnow)

SCHEMA = 'msd1-a05a-host-thresholds/1'
HOLD_SCHEMA = 'mt-campaign-host-hold/1'
TEST_HOST_ENV = 'MT_CAMPAIGN_TEST_HOST_FILE'
HOLD_FILE = 'hold.json'
DIR = 'hostguard'
SNAPSHOT = 'thresholds.json'
SAMPLES = 'samples.jsonl'
SAMPLES_MAX_BYTES = 4 * MiB
SAMPLES_KEEP = 8
HISTORY_SECONDS = 600      # samples kept in memory for the rolling windows (the longest window is 120 s)
HOLD_SAMPLES = 40          # triggering samples persisted with a hold
CGROUP_ROOT = '/sys/fs/cgroup'

# frozen trigger values (hold.frozenTriggerValues, else hold.baselineRelativeTriggers[*].absoluteFloor)
PAGING = ('pagingPagesPerSecond', 'majorFaultsPerSecond')
DEGRADATION = ('memoryPsiSomeAvg10', 'memoryPsiFullAvg10', 'ioPsiFullAvg10', 'cpuPsiSomeAvg10', 'diskAwaitMs')
TRIGGERS = PAGING + DEGRADATION
# trigger → the sample value it reads
METRIC = {'pagingPagesPerSecond': ('pagingPerSecond',), 'majorFaultsPerSecond': ('majorFaultsPerSecond',),
          'memoryPsiSomeAvg10': ('psi', 'memorySomeAvg10'), 'memoryPsiFullAvg10': ('psi', 'memoryFullAvg10'),
          'ioPsiFullAvg10': ('psi', 'ioFullAvg10'), 'cpuPsiSomeAvg10': ('psi', 'cpuSomeAvg10'),
          'diskAwaitMs': ('disk', 'awaitMs')}
PSI = (('cpu', 'some', 'cpuSomeAvg10'), ('cpu', 'full', 'cpuFullAvg10'), ('memory', 'some', 'memorySomeAvg10'),
       ('memory', 'full', 'memoryFullAvg10'), ('io', 'some', 'ioSomeAvg10'), ('io', 'full', 'ioFullAvg10'))
PSI_REQUIRED = ('cpuSomeAvg10', 'memorySomeAvg10', 'memoryFullAvg10', 'ioFullAvg10')
SEVERITY = {'hold': 1, 'critical': 2}
LIFECYCLE_STATES = ('none', 'starting', 'running', 'uncertain', 'ended')
START_GRACE_SECONDS = 30   # an attempt may run without a known cgroup this long after its launch record (HG-2)
ESSENTIAL_SLICE = ('memory.current', 'memory.peak', 'memory.events')


class HostGuardError(Exception):
    """The guard cannot be trusted (thresholds missing, unparsable or not matching their pin)."""


class HoldUntrusted(HostGuardError):
    """The persisted hold record is unreadable or malformed: fail closed, never repaired automatically."""


# clocks (module-level so tests can replace them; the CLI and the supervisor use the real ones)
def _mono():
    return time.monotonic()


def _wall():
    return time.time()


def _sleep(s):
    time.sleep(s)


# ======================================================================================================= thresholds ==
def _finite(v, positive=True):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and (v > 0 if positive
                                                                                             else v >= 0)


def parse_thresholds(doc):
    """The normalized guard thresholds of a threshold document, or HostGuardError listing every problem."""
    p = []
    if not isinstance(doc, dict):
        raise HostGuardError('the thresholds file must be a JSON object')
    if doc.get('schema') != SCHEMA:
        p.append(f'schema must be {SCHEMA!r}')

    def get(*path):
        x = doc
        for k in path:
            if not isinstance(x, dict) or k not in x:
                return None
            x = x[k]
        return x

    def num(*path, positive=True):
        v = get(*path)
        if not _finite(v, positive):
            p.append(f'{".".join(path)}: a finite {"positive" if positive else "non-negative"} number is required '
                     f'(got {v!r})')
            return None
        return v

    floor = num('memory', 'runtimeFloorGiB')
    adm = num('memory', 'admissionFloorGiB')
    hold_floor = num('memory', 'holdBelowFloorSeconds')
    persisted = get('hold', 'persisted')
    pf, pp = [], []
    if not isinstance(persisted, list):
        p.append('hold.persisted: the list of persisted hold triggers is required')
        persisted = []
    for i, e in enumerate(persisted):
        t = str((e or {}).get('trigger', '')).lower() if isinstance(e, dict) else ''
        s = (e or {}).get('forSeconds') if isinstance(e, dict) else None
        if not _finite(s):
            p.append(f'hold.persisted[{i}].forSeconds: a positive number is required')
            continue
        if 'floor' in t and 'memory' in t:
            pf.append(s)
        elif 'paging' in t:
            pp.append(s)
    if not pp:
        p.append('hold.persisted: no "sustained paging AND degradation" trigger with forSeconds')
    max_age = num('sampling', 'telemetryMaxAgeSeconds')
    interval = num('sampling', 'intervalSeconds')
    trig = {}
    for k in TRIGGERS:
        v = get('hold', 'frozenTriggerValues', k, 'value')
        if v is None:
            v = get('hold', 'baselineRelativeTriggers', k, 'absoluteFloor')
        if not _finite(v):
            p.append(f'hold trigger {k}: a frozen positive value (hold.frozenTriggerValues.{k}.value or the absolute '
                     f'floor) is required (got {v!r})')
        else:
            trig[k] = float(v)
    req = num('recovery', 'requireAvailableGiB')
    stable = num('recovery', 'stableSeconds')
    plus = get('recovery', 'plusStageHeadroom')
    if plus is not None and not isinstance(plus, bool):
        p.append('recovery.plusStageHeadroom: a boolean')
    frac = get('memory', 'nearLimitFraction')
    if frac is not None and not (_finite(frac) and frac <= 1):
        p.append('memory.nearLimitFraction: a number in (0, 1]')
        frac = None
    slice_high = get('memory', 'slice', 'MemoryHigh')
    sh = None
    if slice_high is not None:
        try:
            sh = parse_size(slice_high)
        except ValueError:
            p.append(f'memory.slice.MemoryHigh: not a size: {slice_high!r}')
    if floor is not None and req is not None and req < floor:
        p.append('recovery.requireAvailableGiB below memory.runtimeFloorGiB')
    if p:
        raise HostGuardError('invalid host thresholds: ' + '; '.join(p))
    return {'schema': SCHEMA, 'version': doc.get('version'), 'frozenAt': doc.get('frozenAt'),
            'floorBytes': int(floor * GiB), 'admissionFloorBytes': int(adm * GiB),
            'holdBelowFloorSeconds': min([hold_floor] + pf), 'pagingHoldSeconds': min(pp),
            'maxAgeSeconds': max_age, 'intervalSeconds': interval, 'triggers': trig,
            'recoveryAvailableBytes': int(req * GiB), 'recoveryPlusStageHeadroom': plus is not False,
            'recoveryStableSeconds': stable, 'nearLimitFraction': frac, 'sliceMemoryHighBytes': sh}


def resolve(workdir, path):
    return path if os.path.isabs(path) else os.path.join(workdir or '', path)


def load_thresholds(path, sha256=None):
    """(thresholds, sha256 of the file): the file must exist, match its pin (when given) and parse."""
    try:
        with open(path, 'rb') as f:
            data = f.read()
    except OSError as e:
        raise HostGuardError(f'thresholds file {path}: {e}') from None
    import hashlib
    h = hashlib.sha256(data).hexdigest()
    if sha256 is not None and h != sha256:
        raise HostGuardError(f'thresholds file {path}: sha256 {h} ≠ the pinned {sha256} (a changed threshold file is a '
                             'new campaign; never loosened in place)')
    from .util import loads_strict
    try:
        doc = loads_strict(data)
    except ValueError as e:
        raise HostGuardError(f'thresholds file {path}: invalid JSON ({e})') from None
    return parse_thresholds(doc), h


def manifest_problems(hg, workdir):
    """Validation of `resources.hostGuard` (manifest.normalize): the block's shape, the file, its pin and content."""
    if not isinstance(hg, dict) or set(hg) - {'thresholds', 'sha256'} or not isinstance(hg.get('thresholds'), str) \
            or not hg['thresholds'] or not re.fullmatch(r'[0-9a-f]{64}', str(hg.get('sha256', ''))):
        return ['resources.hostGuard: {"thresholds": <repo-relative or absolute path>, "sha256": <64 hex>} (nothing '
                'else)']
    if not isinstance(workdir, str) or not os.path.isabs(workdir):
        return []  # reported by the workdir check
    try:
        load_thresholds(resolve(workdir, hg['thresholds']), hg['sha256'])
    except HostGuardError as e:
        return [f'resources.hostGuard: {e}']
    return []


def declared(m):
    return ((m or {}).get('resources') or {}).get('hostGuard')


def snapshot_path(cdir):
    return os.path.join(cdir, DIR, SNAPSHOT)


def install_snapshot(cdir, m):
    """At init: a read-only copy of the pinned thresholds in the campaign directory (verified after the copy)."""
    hg = declared(m)
    if not hg:
        return None
    src = resolve(m['workdir'], hg['thresholds'])
    load_thresholds(src, hg['sha256'])
    dst = snapshot_path(cdir)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = dst + f'.tmp-{os.getpid()}'
    shutil.copyfile(src, tmp)
    os.chmod(tmp, 0o444)
    if sha256_file(tmp) != hg['sha256']:
        os.unlink(tmp)
        raise HostGuardError('the thresholds snapshot did not verify after the copy')
    os.replace(tmp, dst)
    return dst


def campaign_thresholds(cdir, m):
    """(thresholds, path, sha256) from the campaign's snapshot (else the manifest's path), verified against the pin."""
    hg = declared(m)
    if not hg:
        raise HostGuardError('the campaign declares no resources.hostGuard')
    snap = snapshot_path(cdir)
    path = snap if os.path.exists(snap) else resolve(m['workdir'], hg['thresholds'])
    t, h = load_thresholds(path, hg['sha256'])
    return t, path, h


# ======================================================================================================= telemetry ===
def _read_kv_file(path):
    out = {}
    with open(path) as f:
        for line in f:
            parts = line.split()
            if len(parts) >= 2:
                k = parts[0].rstrip(':')
                try:
                    out[k] = int(parts[1])
                except ValueError:
                    pass
    return out


def _psi(proc):
    """{key: avg10} for cpu/memory/io some/full; the files absent → OSError."""
    out = {}
    for res, kind, key in PSI:
        with open(os.path.join(proc, 'pressure', res)) as f:
            for line in f:
                w = line.split()
                if w and w[0] == kind:
                    for kv in w[1:]:
                        if kv.startswith('avg10='):
                            out[key] = float(kv[6:])
    return out


def block_device(path, sys_root='/sys'):
    """(device name, None) of the whole block device holding `path`, or (None, why) when there is none."""
    try:
        st = os.stat(path)
    except OSError as e:
        return None, f'stat {path}: {e}'
    maj, mi = os.major(st.st_dev), os.minor(st.st_dev)
    link = os.path.join(sys_root, 'dev', 'block', f'{maj}:{mi}')
    if not os.path.exists(link):
        return None, f'no block device for {path} (st_dev {maj}:{mi}: a virtual, network or pooled filesystem)'
    real = os.path.realpath(link)
    if os.path.exists(os.path.join(real, 'partition')):
        real = os.path.dirname(real)
    return os.path.basename(real), None


def _diskstats(proc, dev):
    with open(os.path.join(proc, 'diskstats')) as f:
        for line in f:
            w = line.split()
            if len(w) >= 14 and w[2] == dev:
                ios = int(w[3]) + int(w[7]) + (int(w[14]) if len(w) > 17 else 0)
                ms = int(w[6]) + int(w[10]) + (int(w[17]) if len(w) > 17 else 0)
                return {'ios': ios, 'ms': ms}
    return None


def _cg_read(d, name):
    try:
        with open(os.path.join(d, name)) as f:
            s = f.read().strip()
        return None if s == 'max' else int(s)
    except (OSError, ValueError):
        return None


def _cg_strict(d, name, allow_max=False):
    """(value, problem): a cgroup counter that must exist and hold a non-negative integer ("max" only when allowed)."""
    try:
        with open(os.path.join(d, name)) as f:
            s = f.read().strip()
    except OSError as e:
        return None, f'unreadable ({e.__class__.__name__})'
    if s == 'max':
        return (None, None) if allow_max else (None, 'invalid value "max"')
    if not re.fullmatch(r'[0-9]+', s):
        return None, f'invalid value {s[:40]!r}'
    return int(s), None


def _cg_events_strict(d):
    """(events, problem): memory.events must exist and carry integer oom and oom_kill lines."""
    try:
        with open(os.path.join(d, 'memory.events')) as f:
            text = f.read()
    except OSError as e:
        return None, f'unreadable ({e.__class__.__name__})'
    ev = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) != 2 or not re.fullmatch(r'[0-9]+', parts[1]):
            return None, f'invalid line {line[:60]!r}'
        ev[parts[0]] = int(parts[1])
    if 'oom' not in ev or 'oom_kill' not in ev:
        return None, 'no oom / oom_kill counters'
    return {'oom': ev['oom'], 'oomKill': ev['oom_kill']}, None


def _cg_events(d):
    try:
        ev = _read_kv_file(os.path.join(d, 'memory.events'))
    except OSError:
        return None
    return {'oom': ev.get('oom', 0), 'oomKill': ev.get('oom_kill', 0)}


def _load_injected(path):
    from .util import loads_strict
    with open(path, 'rb') as f:
        d = loads_strict(f.read())
    if not isinstance(d, dict):
        raise ValueError('a JSON object is required')
    return d


class Sampler:
    """Host telemetry samples. Rates are deltas per second against this sampler's previous reading (None on its first
    reading: warming, not missing). Read-only."""

    def __init__(self, disk_path=None, proc='/proc', sys_root='/sys', cgroup_root=CGROUP_ROOT):
        self.disk_path, self.proc, self.sys_root, self.cgroup_root = disk_path, proc, sys_root, cgroup_root
        self.prev = None
        self.dev, self.dev_why = (block_device(disk_path, sys_root) if disk_path else (None, 'no disk path'))
        self.slice_oom_base = {}

    def sample(self, where='periodic', attempt_cgroup=None, slice_high_bytes=None, lifecycle=None):
        """One sample. `lifecycle` is the attempt's lifecycle evidence (HG-2): {'state': none|starting|running|
        uncertain|ended, 'source': str, 'launchTs': UTC seconds (starting/uncertain), 'endedAt': str (ended)}. Naming an
        attempt cgroup implies state running."""
        now, mono = _wall(), _mono()
        from .util import iso_of
        x = {'t': iso_of(now), 'ts': round(now, 3), 'mono': round(mono, 3), 'bootId': boot_id(), 'where': where,
             'source': 'proc', 'missing': [], 'errors': []}
        inj = os.environ.get(TEST_HOST_ENV)
        raw = {'mono': mono}
        if inj:
            x['source'] = 'injected'
            x['injectedFrom'] = inj
            try:
                d = _load_injected(inj)
            except (OSError, ValueError) as e:
                d = None
                x['errors'].append(f'{TEST_HOST_ENV}: unreadable test telemetry ({e})')
            self._injected(x, d)
        else:
            self._proc(x, raw)
        self._disk(x, raw, d if inj else None)
        self._cgroups(x, attempt_cgroup, slice_high_bytes, d if inj else None)
        self._lifecycle(x, attempt_cgroup, lifecycle, now)
        self.prev = raw
        return x

    # ----- the attempt's lifecycle evidence and the essential cgroup counters (HG-2) -----
    def _lifecycle(self, x, attempt_cgroup, lifecycle, now):
        lc = dict(lifecycle) if isinstance(lifecycle, dict) else None
        if attempt_cgroup:
            if lc is not None and lc.get('state') not in (None, 'running'):
                x['missing'].append('lifecycle')
                x['errors'].append(f'lifecycle {lc.get("state")!r} contradicts the named attempt cgroup')
            lc = dict(lc or {}, state='running')
            lc.setdefault('source', 'attempt cgroup named')
        x['lifecycle'] = lc
        if lc is None or lc.get('state') not in LIFECYCLE_STATES:
            x['missing'].append('lifecycle')
            x['errors'].append('no attempt lifecycle evidence: absence of the attempt and slice counters cannot be '
                               'told from loss')
            return
        st = lc['state']
        if st in ('starting', 'uncertain'):
            launch = lc.get('launchTs')
            if not _finite(launch, positive=False):
                x['missing'].append('lifecycle')
                x['errors'].append(f'{st} attempt without a launch time')
            elif now - launch > START_GRACE_SECONDS:
                x['missing'].append('attempt-cgroup')
                x['errors'].append(f'{st} attempt without a known cgroup {now - launch:.0f} s after its launch '
                                   f'(> {START_GRACE_SECONDS} s)')
            return
        if st == 'ended' and not lc.get('endedAt'):
            x['missing'].append('lifecycle')
            x['errors'].append('ended attempt without its recorded end')
        if st != 'running':
            return
        # running: the attempt's and the slice's essential counters
        if (x.get('slice') or {}).get('path') == 'injected':
            return  # test override of the slice readings (marked injected)
        if not attempt_cgroup:
            x['missing'].append('attempt-cgroup')
            x['errors'].append('a running attempt without a recorded cgroup')
            return
        ad = self.cgroup_root + attempt_cgroup
        if not os.path.isdir(ad):
            x['missing'].append('attempt-cgroup')
            x['errors'].append(f'attempt cgroup {attempt_cgroup} absent while the attempt runs')
        elif x.get('attemptOom') is None:
            _, why = _cg_events_strict(ad)
            x['missing'].append('attempt-memory.events')
            x['errors'].append(f'{attempt_cgroup}/memory.events: {why}')
        sp = os.path.dirname(attempt_cgroup)
        sd = self.cgroup_root + sp
        if not sp.endswith('.slice') or not os.path.isdir(sd):
            x['missing'].append('slice')
            x['errors'].append(f'work slice {sp} absent while the attempt runs')
            return
        for name in ESSENTIAL_SLICE:
            if name == 'memory.events':
                _, why = _cg_events_strict(sd)
            else:
                _, why = _cg_strict(sd, name)
            if why:
                x['missing'].append(f'slice-{name}')
                x['errors'].append(f'{sp}/{name}: {why}')
        _, why = _cg_strict(sd, 'memory.high', allow_max=True)
        if why:
            x['missing'].append('slice-memory.high')
            x['errors'].append(f'{sp}/memory.high: {why}')

    # ----- the real host -----
    def _proc(self, x, raw):
        try:
            mi = _read_kv_file(os.path.join(self.proc, 'meminfo'))
            if 'MemAvailable' not in mi:
                raise OSError('no MemAvailable line')
            x['memAvailableBytes'] = mi['MemAvailable'] * 1024
            x['memTotalBytes'] = mi.get('MemTotal', 0) * 1024
            x['swapFreeBytes'] = mi.get('SwapFree', 0) * 1024
        except OSError as e:
            x['memAvailableBytes'] = None
            x['missing'].append('meminfo')
            x['errors'].append(f'meminfo: {e}')
        try:
            vm = _read_kv_file(os.path.join(self.proc, 'vmstat'))
            c = {k: vm[k] for k in ('pswpin', 'pswpout', 'pgmajfault')}
            x['counters'] = c
            raw['vm'] = c
        except (OSError, KeyError) as e:
            x['counters'] = None
            x['missing'].append('vmstat')
            x['errors'].append(f'vmstat: {e!r}')
        x['pagingPerSecond'] = x['majorFaultsPerSecond'] = x['rateSeconds'] = None
        p = self.prev
        if p and p.get('vm') and raw.get('vm'):
            dt = raw['mono'] - p['mono']
            dp = (raw['vm']['pswpin'] + raw['vm']['pswpout']) - (p['vm']['pswpin'] + p['vm']['pswpout'])
            df = raw['vm']['pgmajfault'] - p['vm']['pgmajfault']
            if dt > 0 and dp >= 0 and df >= 0:
                x['pagingPerSecond'] = round(dp / dt, 3)
                x['majorFaultsPerSecond'] = round(df / dt, 3)
                x['rateSeconds'] = round(dt, 3)
        try:
            psi = _psi(self.proc)
            x['psi'] = psi
            if any(k not in psi for k in PSI_REQUIRED):
                x['missing'].append('pressure')
        except (OSError, ValueError) as e:
            x['psi'] = None
            x['missing'].append('pressure')
            x['errors'].append(f'pressure: {e}')

    # ----- the test override -----
    def _injected(self, x, d):
        d = d or {}
        v = d.get('memAvailableBytes')
        x['memAvailableBytes'] = v if _finite(v, positive=False) else None
        if x['memAvailableBytes'] is None:
            x['missing'].append('meminfo')
        for k in ('pagingPerSecond', 'majorFaultsPerSecond'):
            v = d.get(k)
            x[k] = float(v) if _finite(v, positive=False) else None
        if x['pagingPerSecond'] is None or x['majorFaultsPerSecond'] is None:
            x['missing'].append('vmstat')
        x['rateSeconds'] = None
        psi = d.get('psi')
        if isinstance(psi, dict) and all(_finite(psi.get(k), positive=False) for k in PSI_REQUIRED):
            x['psi'] = {k: float(v) for k, v in psi.items() if _finite(v, positive=False)}
        else:
            x['psi'] = None
            x['missing'].append('pressure')

    # ----- disk: statvfs (essential) and await (best effort) -----
    def _disk(self, x, raw, d):
        disk = {'device': self.dev, 'awaitMs': None, 'status': 'unavailable', 'availableBytes': None}
        if d is not None and _finite(d.get('diskAvailableBytes'), positive=False):
            disk['availableBytes'] = d['diskAvailableBytes']
        elif self.disk_path:
            try:
                sv = os.statvfs(self.disk_path)
                disk['availableBytes'] = sv.f_bavail * sv.f_frsize
            except OSError as e:
                x['missing'].append('statvfs')
                x['errors'].append(f'statvfs {self.disk_path}: {e}')
        if d is not None and 'diskAwaitMs' in d:
            v = d.get('diskAwaitMs')
            if _finite(v, positive=False):
                disk.update({'awaitMs': float(v), 'status': 'ok'})
            else:
                disk['why'] = 'injected as unavailable'
        elif d is not None:
            disk['why'] = 'not injected'
        elif not self.dev:
            disk['why'] = self.dev_why
        else:
            try:
                ds = _diskstats(self.proc, self.dev)
            except OSError as e:
                ds = None
                disk['why'] = f'diskstats: {e}'
            if ds is None:
                disk.setdefault('why', f'{self.dev} not in diskstats')
            else:
                raw['disk'] = ds
                p = (self.prev or {}).get('disk')
                if p is None:
                    disk['why'] = 'first reading (no interval yet)'
                else:
                    dios, dms = ds['ios'] - p['ios'], ds['ms'] - p['ms']
                    if dios >= 0 and dms >= 0:
                        disk.update({'awaitMs': round(dms / dios, 3) if dios else 0.0, 'status': 'ok',
                                     'ios': dios})
                    else:
                        disk['why'] = 'counter reset'
        x['disk'] = disk

    # ----- the campaign's cgroups -----
    def _cgroups(self, x, attempt_cgroup, slice_high_bytes, d):
        x['attemptOom'] = None
        x['slice'] = None
        x['sliceOomDelta'] = None
        if d is not None and _finite(d.get('oomEvents'), positive=False):
            x['attemptOom'] = int(d['oomEvents'])
        elif attempt_cgroup:
            ad = self.cgroup_root + attempt_cgroup
            if os.path.isdir(ad):
                ev, _why = _cg_events_strict(ad)
                if ev is not None:
                    x['attemptOom'] = ev['oom'] + ev['oomKill']
                    x['attemptCgroup'] = {'path': attempt_cgroup, **ev}
        if d is not None and _finite(d.get('sliceMemoryCurrentBytes'), positive=False):
            high = d.get('sliceMemoryHighBytes')
            x['slice'] = {'path': 'injected', 'memoryCurrentBytes': int(d['sliceMemoryCurrentBytes']),
                          'memoryHighBytes': int(high) if _finite(high) else None}
        elif attempt_cgroup:
            sp = os.path.dirname(attempt_cgroup)
            sd = self.cgroup_root + sp
            if sp.endswith('.slice') and os.path.isdir(sd):
                ev = _cg_events_strict(sd)[0] or {}
                x['slice'] = {'path': sp, 'memoryCurrentBytes': _cg_read(sd, 'memory.current'),
                              'memoryPeakBytes': _cg_read(sd, 'memory.peak'),
                              'memoryHighBytes': _cg_read(sd, 'memory.high'), **ev}
                if ev:
                    n = ev['oom'] + ev['oomKill']
                    base = self.slice_oom_base.setdefault(sp, n)
                    x['sliceOomDelta'] = n - base
        if x['slice'] is not None:
            highs = [h for h in (x['slice'].get('memoryHighBytes'), slice_high_bytes) if h]
            x['slice']['effectiveHighBytes'] = min(highs) if highs else None


# ======================================================================================================= evaluation ==
def _metric(x, trigger):
    v = x
    for k in METRIC[trigger]:
        v = (v or {}).get(k) if isinstance(v, dict) else None
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def above(x, T, names):
    """The triggers among `names` that sample `x` exceeds (strictly above their frozen value)."""
    out = []
    for k in names:
        v = _metric(x, k)
        if v is not None and v > T['triggers'][k]:
            out.append(f'{k} {v:g} > {T["triggers"][k]:g}')
    return out


def below_floor(x, T):
    v = x.get('memAvailableBytes')
    return v is not None and v < T['floorBytes']


def near_limit(x, T):
    sl = x.get('slice') or {}
    cur, high, f = sl.get('memoryCurrentBytes'), sl.get('effectiveHighBytes') or sl.get('memoryHighBytes'), \
        T.get('nearLimitFraction')
    if cur is None or not high or not f or cur < f * high:
        return None
    return f'work slice {sl.get("path")} memory.current {fmt_bytes(cur)} ≥ {f:g} × MemoryHigh {fmt_bytes(high)}'


def _trailing(samples, pred, max_gap):
    """The trailing run of consecutive samples satisfying `pred` with no gap above `max_gap` (oldest first)."""
    run = []
    for x in reversed(samples):
        if not pred(x):
            break
        if run and run[-1]['mono'] - x['mono'] > max_gap:
            break
        run.append(x)
    run.reverse()
    return run


def _verdict(kind, cause, why, run, last, **extra):
    v = {'verdict': kind, 'cause': cause, 'why': why, 'sample': last,
         'since': run[0]['t'] if run else (last or {}).get('t'), 'sinceMono': run[0]['mono'] if run else None,
         'samples': run[-HOLD_SAMPLES:], 'spanSeconds': round(run[-1]['mono'] - run[0]['mono'], 3) if run else 0}
    v.update(extra)
    return v


def evaluate(samples, T, now_mono=None):
    """The guard's verdict over its recent samples (oldest first): critical, hold, dispatch-stop or ok."""
    if not samples:
        return _verdict('critical', 'telemetry-lost', 'no host telemetry sample', [], None)
    last = samples[-1]
    now = last['mono'] if now_mono is None else now_mono
    age = now - last['mono']
    if age > T['maxAgeSeconds']:
        return _verdict('critical', 'telemetry-stale', f'the latest host sample is {age:.1f} s old (> '
                        f'{T["maxAgeSeconds"]:g} s): stale telemetry is never treated as healthy', [last], last)
    if last.get('missing'):
        return _verdict('critical', 'telemetry-lost', 'essential host telemetry missing: ' +
                        ', '.join(last['missing']) + ('; ' + '; '.join(last['errors'])[:300] if last.get('errors')
                                                      else ''), [last], last)
    if last.get('attemptOom') or last.get('sliceOomDelta'):
        return _verdict('critical', 'oom-event', f'OOM event(s) in the campaign\'s cgroup: attempt '
                        f'{last.get("attemptOom") or 0}, slice {last.get("sliceOomDelta") or 0}', [last], last)
    gap = T['maxAgeSeconds']
    nl = near_limit(last, T)
    if nl:
        return _verdict('hold', 'slice-near-limit', f'{nl} (pressure near the D1 limits)', [last], last)
    below = _trailing(samples, lambda x: below_floor(x, T), gap)
    pdg = _trailing(samples, lambda x: bool(above(x, T, PAGING)) and bool(above(x, T, DEGRADATION)), gap)
    if below and below[-1]['mono'] - below[0]['mono'] >= T['holdBelowFloorSeconds']:
        return _verdict('hold', 'memory-below-floor', f'host MemAvailable below the {fmt_bytes(T["floorBytes"])} '
                        f'runtime floor for {below[-1]["mono"] - below[0]["mono"]:.1f} s (≥ '
                        f'{T["holdBelowFloorSeconds"]:g} s; last {fmt_bytes(last["memAvailableBytes"])})', below, last)
    if pdg and pdg[-1]['mono'] - pdg[0]['mono'] >= T['pagingHoldSeconds']:
        return _verdict('hold', 'paging-degradation', f'sustained paging with degradation for '
                        f'{pdg[-1]["mono"] - pdg[0]["mono"]:.1f} s (≥ {T["pagingHoldSeconds"]:g} s): '
                        + '; '.join(above(last, T, PAGING) + above(last, T, DEGRADATION)), pdg, last)
    if below:
        return _verdict('dispatch-stop', 'memory-below-floor', f'host MemAvailable '
                        f'{fmt_bytes(last["memAvailableBytes"])} below the {fmt_bytes(T["floorBytes"])} runtime floor '
                        f'(since {below[0]["t"]})', below, last)
    if pdg:
        return _verdict('dispatch-stop', 'paging-degradation', 'paging with degradation (not yet sustained): '
                        + '; '.join(above(last, T, PAGING) + above(last, T, DEGRADATION)), pdg, last)
    watch = above(last, T, TRIGGERS)
    return _verdict('ok', None, 'within the thresholds' + (f' (watch: {"; ".join(watch)})' if watch else ''), [last],
                    last, watch=watch)


def recovery_problem(x, T, need_bytes):
    """Why one sample does not meet the recovery criteria, or None."""
    if x.get('missing'):
        return 'essential host telemetry missing: ' + ', '.join(x['missing'])
    if x.get('attemptOom') or x.get('sliceOomDelta'):
        return 'an OOM event in the campaign\'s cgroup'
    v = x.get('memAvailableBytes')
    if v is None or v < need_bytes:
        return f'MemAvailable {fmt_bytes(v)} < {fmt_bytes(need_bytes)} (the recovery level plus the next stage\'s ' \
               'MemoryHigh)'
    t = above(x, T, TRIGGERS)
    if t:
        return 'paging/degradation trigger: ' + '; '.join(t)
    nl = near_limit(x, T)
    if nl:
        return nl
    return None


def evaluate_recovery(samples, T, need_bytes):
    """(ok, why, evidence) of a recovery window (oldest first): every sample meets the criteria, no gap above the
    telemetry max age, and the samples span at least recovery.stableSeconds."""
    ev = {'samples': len(samples), 'requiredAvailableBytes': need_bytes, 'stableSecondsRequired':
          T['recoveryStableSeconds']}
    if not samples:
        return False, 'no host sample was taken', ev
    ev.update({'firstSampleAt': samples[0]['t'], 'lastSampleAt': samples[-1]['t'],
               'spanSeconds': round(samples[-1]['mono'] - samples[0]['mono'], 3),
               'minMemAvailableBytes': min((x.get('memAvailableBytes') or 0) for x in samples),
               'maxPagingPerSecond': max((x.get('pagingPerSecond') or 0) for x in samples),
               'maxMajorFaultsPerSecond': max((x.get('majorFaultsPerSecond') or 0) for x in samples),
               'injected': any(x.get('source') == 'injected' for x in samples)})
    for x in samples:
        bad = recovery_problem(x, T, need_bytes)
        if bad:
            return False, f'sample {x["t"]}: {bad}', ev
    for a, b in zip(samples, samples[1:]):
        if b['mono'] - a['mono'] > T['maxAgeSeconds']:
            return False, f'a {b["mono"] - a["mono"]:.1f} s gap in the samples before {b["t"]} (> ' \
                          f'{T["maxAgeSeconds"]:g} s)', ev
    if ev['spanSeconds'] < T['recoveryStableSeconds']:
        ev['pending'] = True  # every sample so far is fine: the window is not yet long enough
        return False, f'only {ev["spanSeconds"]:.1f} s of stable samples; {T["recoveryStableSeconds"]:g} s are ' \
                      'required', ev
    return True, f'{len(samples)} samples over {ev["spanSeconds"]:.1f} s met every recovery criterion', ev


# ======================================================================================================= the record ==
def hold_path(cdir):
    return os.path.join(cdir, HOLD_FILE)


def read_hold(cdir):
    """The persisted hold record or None. Unreadable or malformed → HoldUntrusted (fail closed)."""
    try:
        rec = read_json_strict(hold_path(cdir))
    except (OSError, ValueError) as e:
        raise HoldUntrusted(f'{hold_path(cdir)} is unreadable ({e}): fail closed, never repaired automatically') \
            from None
    if rec is None:
        return None
    if not isinstance(rec, dict) or rec.get('schema') != HOLD_SCHEMA or rec.get('state') not in ('latched', 'cleared'):
        raise HoldUntrusted(f'{hold_path(cdir)} is not a {HOLD_SCHEMA} record: fail closed, never repaired '
                            'automatically')
    return rec


def is_latched(rec):
    return bool(rec) and rec.get('state') == 'latched'


def _lock(cdir):
    return FileLock(os.path.join(cdir, DIR, 'hold.lock'), timeout=30)


def latch(cdir, cid, v, stage=None, attempt=None, source='supervisor', thresholds=None):
    """Persist (or keep) the latched hold for verdict `v` (hold | critical). Returns (record, changed): changed is True
    when a new hold was latched or a latched hold escalated to critical. Atomic, under the record's lock."""
    now = utcnow()
    with _lock(cdir):
        rec = read_hold(cdir)
        sev = 'critical' if v['verdict'] == 'critical' else 'hold'
        if is_latched(rec):
            rec['lastTriggerAt'] = now
            rec['triggerCount'] = rec.get('triggerCount', 1) + 1
            changed = SEVERITY[sev] > SEVERITY.get(rec.get('severity'), 1)
            if changed:
                rec['history'].append({'event': 'escalated', 'at': now, 'from': rec['severity'], 'to': sev,
                                       'cause': v.get('cause'), 'why': v.get('why'), 'source': source})
                rec.update({'severity': sev, 'cause': v.get('cause'), 'why': v.get('why'),
                            'samples': v.get('samples') or rec.get('samples')})
            atomic_write_json(hold_path(cdir), rec)
            return rec, changed
        prev = rec or {}
        rec = {'schema': HOLD_SCHEMA, 'campaign': cid, 'state': 'latched', 'severity': sev, 'cause': v.get('cause'),
               'why': v.get('why'), 'source': source, 'firstTriggerAt': v.get('since') or now, 'lastTriggerAt': now,
               'latchedAt': now, 'triggerCount': 1, 'bootId': boot_id(), 'stage': stage, 'attempt': attempt,
               'spanSeconds': v.get('spanSeconds'), 'samples': v.get('samples') or [],
               'thresholds': thresholds, 'latchCount': prev.get('latchCount', 0) + 1,
               'history': (prev.get('history') or []) + [{'event': 'latched', 'at': now, 'severity': sev,
                                                          'cause': v.get('cause'), 'why': v.get('why'),
                                                          'source': source, 'stage': stage, 'attempt': attempt}],
               'refusals': prev.get('refusals') or [],
               'note': 'a latched hold is cleared only by `campaign.py resume <id> --note …` after the recovery '
                       'criteria hold; never by a timer, a reboot, a retry or progress'}
        atomic_write_json(hold_path(cdir), rec)
        return rec, True


def clear(cdir, by, note, evidence):
    with _lock(cdir):
        rec = read_hold(cdir)
        if not is_latched(rec):
            raise HostGuardError('no latched hold to clear')
        now = utcnow()
        rec['history'].append({'event': 'cleared', 'at': now, 'by': by, 'note': note, 'evidence': evidence})
        rec.update({'state': 'cleared', 'clearedAt': now, 'clearedBy': by})
        atomic_write_json(hold_path(cdir), rec)
        return rec


def record_refusal(cdir, by, note, why, evidence):
    with _lock(cdir):
        rec = read_hold(cdir)
        if not rec:
            return None
        rec.setdefault('refusals', []).append({'at': utcnow(), 'by': by, 'note': note, 'why': why,
                                               'evidence': evidence})
        rec['refusals'] = rec['refusals'][-50:]
        atomic_write_json(hold_path(cdir), rec)
        return rec


# ======================================================================================================= raw series ==
def samples_path(cdir):
    return os.path.join(cdir, DIR, SAMPLES)


def append_sample(cdir, x):
    """Append one raw sample; rotate at SAMPLES_MAX_BYTES, keeping SAMPLES_KEEP rotated files (bounded)."""
    p = samples_path(cdir)
    try:
        if os.path.getsize(p) >= SAMPLES_MAX_BYTES:
            with FileLock(os.path.join(cdir, DIR, 'samples.lock'), timeout=0):
                if os.path.getsize(p) >= SAMPLES_MAX_BYTES:
                    oldest = os.path.join(cdir, DIR, f'samples.{SAMPLES_KEEP}.jsonl')
                    if os.path.exists(oldest):
                        os.unlink(oldest)
                    for k in range(SAMPLES_KEEP - 1, 0, -1):
                        a = os.path.join(cdir, DIR, f'samples.{k}.jsonl')
                        if os.path.exists(a):
                            os.replace(a, os.path.join(cdir, DIR, f'samples.{k + 1}.jsonl'))
                    os.replace(p, os.path.join(cdir, DIR, 'samples.1.jsonl'))
    except (FileNotFoundError, LockBusy):
        pass
    append_jsonl(p, x)


def recent_samples(cdir, n=1, tail_bytes=256 * 1024):
    """The last `n` complete raw samples (read from the file's tail only)."""
    p = samples_path(cdir)
    try:
        start = max(0, os.path.getsize(p) - tail_bytes)
    except OSError:
        return []
    recs, _ = read_jsonl(p, start)
    if start and recs:
        recs = recs[1:]  # the first line read from the middle of the file may be partial
    return [r for r in recs if '_unparseable' not in r][-n:]


# ======================================================================================================= the guard ===
def next_stage_memory_high(m, status):
    """(stage id, MemoryHigh bytes) of the next stage that would be admitted (its current memory step), or (None, 0)."""
    for st in m['stages']:
        ss = (status.get('stages') or {}).get(st['id']) or {}
        if ss.get('state') == 'complete':
            continue
        if st.get('kind') != 'command':
            return st['id'], 0
        hi = st['resources']['memoryHigh']
        step = ss.get('memoryStep') or 0
        if step and st.get('memoryRetry') and step <= len(st['memoryRetry']):
            hi = st['memoryRetry'][step - 1].get('memoryHigh') or hi
        return st['id'], parse_size(hi)
    return None, 0


class Guard:
    """One campaign's guard: thresholds verified against the pin on every observation, a sampler, the in-memory
    rolling window, the raw series and the persisted hold record."""

    def __init__(self, cdir, cid, m):
        self.cdir, self.cid, self.m = cdir, cid, m
        self.sampler = Sampler(disk_path=(m.get('resources') or {}).get('diskPath') or m.get('workdir'),
                               cgroup_root=CGROUP_ROOT)  # looked up at construction (tests use a disposable tree)
        self.history = []
        self.last_mono = None
        self.forced = None
        try:
            self.slice_high = parse_size((m.get('units') or {}).get('sliceMemoryHigh'))
        except ValueError:
            self.slice_high = None
        try:
            t, _p, _h = campaign_thresholds(cdir, m)
            iv = t['intervalSeconds']
        except HostGuardError:
            iv = 5
        self.cadence = min(iv, (m.get('monitor') or {}).get('resourceSampleSeconds') or iv)

    @classmethod
    def for_campaign(cls, cdir, cid, m):
        return cls(cdir, cid, m) if declared(m) else None

    def thresholds(self):
        t, path, h = campaign_thresholds(self.cdir, self.m)
        return t, {'path': path, 'sha256': h}

    def due(self):
        return self.forced is not None or self.last_mono is None or _mono() - self.last_mono >= self.cadence

    def force(self, where):
        self.forced = where

    def observe(self, where='periodic', attempt_cgroup=None, lifecycle=None):
        """Verify the thresholds, take and record one sample, evaluate the window. Raises HostGuardError when the
        thresholds cannot be trusted."""
        T, ref = self.thresholds()
        if self.forced and where == 'periodic':
            where = self.forced
        self.forced = None
        x = self.sampler.sample(where, attempt_cgroup=attempt_cgroup, slice_high_bytes=self.slice_high,
                                lifecycle=lifecycle)
        self.last_mono = x['mono']
        try:
            append_sample(self.cdir, x)
        except OSError as e:
            x['errors'].append(f'raw series not written: {e}')
        self.history.append(x)
        cut = x['mono'] - HISTORY_SECONDS
        while self.history and (self.history[0]['mono'] < cut or self.history[0].get('bootId') != x['bootId']):
            self.history.pop(0)
        v = evaluate(self.history, T, now_mono=_mono())
        v['thresholds'] = ref
        v['T'] = T
        return v

    def hold(self):
        return read_hold(self.cdir)


def untrusted_verdict(why, sample=None):
    return _verdict('critical', 'untrusted-state', why, [sample] if sample else [], sample)


def one_sample_verdict(T, m, where, cdir=None):
    """A fresh instantaneous check (preflight, before detachment). Two readings 1 s apart so the rates are measured;
    the window rules need the supervisor's history, so a reading below the floor is a dispatch stop here. The readings
    are appended to the campaign's raw series when `cdir` is given."""
    s = Sampler(disk_path=(m.get('resources') or {}).get('diskPath') or m.get('workdir'))
    none = {'state': 'none', 'source': f'{where}: a check outside any running attempt'}
    a = s.sample(where, lifecycle=none)
    _sleep(1)
    b = s.sample(where, lifecycle=none)
    for x in (a, b):
        if cdir:
            try:
                append_sample(cdir, x)
            except OSError:
                pass
    v = evaluate([a, b], T, now_mono=_mono())
    v['T'] = T
    return v


def collect_recovery(cdir, m, need_bytes, out=None, where='resume-recovery'):
    """A fresh recovery window: one sample per sampling.intervalSeconds until the samples span recovery.stableSeconds
    (accepted) or a sample fails a criterion (refused at once). Returns (ok, why, evidence). Every sample is appended to
    the raw series."""
    T, path, h = campaign_thresholds(cdir, m)
    s = Sampler(disk_path=(m.get('resources') or {}).get('diskPath') or m.get('workdir'))
    samples = []
    if out:
        out(f'host guard: collecting {T["recoveryStableSeconds"]:g} s of fresh samples (every '
            f'{T["intervalSeconds"]:g} s; MemAvailable ≥ {fmt_bytes(need_bytes)}, no paging/degradation trigger)')
    while True:
        x = s.sample(where, lifecycle={'state': 'none', 'source': f'{where}: recovery window (no running attempt)'})
        try:
            append_sample(cdir, x)
        except OSError:
            pass
        samples.append(x)
        ok, why, ev = evaluate_recovery(samples, T, need_bytes)
        ev['thresholds'] = {'path': path, 'sha256': h}
        ev['samplesFile'] = samples_path(cdir)
        if ok:
            return True, why, ev
        if not ev.get('pending'):  # a failed criterion or a gap: refused at once
            return False, why, ev
        _sleep(T['intervalSeconds'])


def view(cdir, m, status):
    """The status view of the guard (None when the campaign declares none)."""
    hg = declared(m)
    if not hg:
        return None
    out = {'thresholds': hg.get('thresholds'), 'sha256': hg.get('sha256'), 'verdict': (status or {}).get('hostGuard')}
    try:
        rec = read_hold(cdir)
        out['hold'] = None if not rec else {k: rec.get(k) for k in (
            'state', 'severity', 'cause', 'why', 'latchedAt', 'firstTriggerAt', 'lastTriggerAt', 'triggerCount',
            'latchCount', 'clearedAt', 'clearedBy', 'stage', 'attempt')}
        if rec and rec.get('refusals'):
            out['hold']['lastRefusal'] = rec['refusals'][-1]
    except HoldUntrusted as e:
        out['hold'] = {'state': 'untrusted', 'why': str(e)}
    last = recent_samples(cdir, 1)
    if last:
        x = last[0]
        out['lastSample'] = {k: x.get(k) for k in ('t', 'where', 'source', 'memAvailableBytes', 'pagingPerSecond',
                                                   'majorFaultsPerSecond', 'psi', 'missing')}
    return out
