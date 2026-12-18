#!/usr/bin/env python3
"""MSD1 A05A passive host observation (read-only; Python standard library only).

Reads host counters only: /proc/meminfo, /proc/vmstat, /proc/pressure, /proc/loadavg, /proc/stat, /proc/diskstats,
statvfs, read-only `nvidia-smi` queries, the D1 slice cgroup, and for a QEMU process minimal host metadata (its cgroup
line, aggregate CPU ticks, RSS, I/O byte counters, thread count, and whether it holds a GPU device node). It never reads a
command line, guest content, disk image, console, log, traffic or memory of any other workload, and it never signals,
starts, stops or reprioritizes anything.

Commands:
  sample    --seconds S --interval I --out FILE.jsonl   raw time series (one JSON line per sample)
  summarize --in FILE.jsonl --thresholds THRESHOLDS-v1.json --out SUMMARY.json [--derive-out THRESHOLDS-v2.json]
  gpu-ownership --out FILE.json                          host-side GPU sharing classification
  once                                                   one sample to stdout
"""
import argparse
import json
import math
import os
import re
import subprocess
import sys
import time

NVIDIA_SMI = '/usr/bin/nvidia-smi'
D1_SLICES = ('mtcwork.slice', 'mtcsdwork.slice', 'mtca5work.slice')
CG_USER = '/sys/fs/cgroup/user.slice/user-%d.slice/user@%d.service' % (os.getuid(), os.getuid())
GPU_NODE = re.compile(r'^/dev/(nvidia[a-z0-9-]*|vfio/[0-9a-z]+|dri/[a-zA-Z0-9]+)$')
VMSTAT_KEYS = ('pswpin', 'pswpout', 'pgmajfault', 'pgpgin', 'pgpgout', 'oom_kill')
MEM_KEYS = ('MemTotal', 'MemAvailable', 'MemFree', 'Cached', 'SwapTotal', 'SwapFree', 'Dirty', 'Writeback',
            'Shmem', 'AnonPages')


def _read(path):
    with open(path) as f:
        return f.read()


def meminfo():
    out = {}
    for line in _read('/proc/meminfo').splitlines():
        k, v = line.split(':', 1)
        if k in MEM_KEYS:
            p = v.split()
            out[k] = int(p[0]) * 1024 if len(p) > 1 and p[1] == 'kB' else int(p[0])
    return out


def vmstat():
    out = {}
    for line in _read('/proc/vmstat').splitlines():
        k, v = line.split()
        if k in VMSTAT_KEYS:
            out[k] = int(v)
    return out


def psi(kind):
    out = {}
    for line in _read('/proc/pressure/%s' % kind).splitlines():
        parts = line.split()
        rec = dict(p.split('=') for p in parts[1:])
        out[parts[0]] = {'avg10': float(rec['avg10']), 'avg60': float(rec['avg60']), 'avg300': float(rec['avg300']),
                         'total': int(rec['total'])}
    return out


def loadavg():
    p = _read('/proc/loadavg').split()
    run, tot = p[3].split('/')
    return {'l1': float(p[0]), 'l5': float(p[1]), 'l15': float(p[2]), 'runnable': int(run), 'tasks': int(tot)}


def cpu_stat():
    line = _read('/proc/stat').splitlines()[0].split()
    v = [int(x) for x in line[1:]]
    # user nice system idle iowait irq softirq steal guest guest_nice
    return {'busy': v[0] + v[1] + v[2] + v[5] + v[6] + v[7], 'idle': v[3], 'iowait': v[4], 'total': sum(v[:8])}


def diskstats(dev=None):
    out = {}
    for line in _read('/proc/diskstats').splitlines():
        p = line.split()
        name = p[2]
        if dev and name != dev:
            continue
        if not dev and not re.match(r'^nvme\d+n\d+$', name):
            continue
        out[name] = {'reads': int(p[3]), 'readSectors': int(p[5]), 'readMs': int(p[6]), 'writes': int(p[7]),
                     'writeSectors': int(p[9]), 'writeMs': int(p[10]), 'inFlight': int(p[11]),
                     'ioMs': int(p[12]), 'weightedMs': int(p[13])}
    return out


def disk_space(path='/'):
    s = os.statvfs(path)
    return {'path': path, 'availBytes': s.f_bavail * s.f_frsize, 'totalBytes': s.f_blocks * s.f_frsize}


def nvidia(timeout=5):
    if not os.path.exists(NVIDIA_SMI):
        return {'error': 'nvidia-smi absent'}
    q = ('uuid,utilization.gpu,memory.used,memory.free,memory.total,temperature.gpu,power.draw,'
         'clocks_event_reasons.active,pstate')
    try:
        r = subprocess.run([NVIDIA_SMI, '--query-gpu=' + q, '--format=csv,noheader,nounits'], capture_output=True,
                           text=True, timeout=timeout)
        a = subprocess.run([NVIDIA_SMI, '--query-compute-apps=pid,process_name,used_memory',
                            '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=timeout)
    except (subprocess.TimeoutExpired, OSError) as e:
        return {'error': type(e).__name__}
    if r.returncode != 0:
        return {'error': 'exit %d' % r.returncode}
    f = [x.strip() for x in r.stdout.strip().split(',')]

    def num(x):
        try:
            return float(x)
        except ValueError:
            return None
    apps = []
    for line in a.stdout.strip().splitlines():
        p = [x.strip() for x in line.split(',')]
        if len(p) == 3:
            apps.append({'pid': int(p[0]), 'name': os.path.basename(p[1]), 'usedMiB': num(p[2])})
    return {'uuid': f[0], 'util': num(f[1]), 'usedMiB': num(f[2]), 'freeMiB': num(f[3]), 'totalMiB': num(f[4]),
            'tempC': num(f[5]), 'powerW': num(f[6]), 'eventReasons': f[7], 'pstate': f[8], 'computeApps': apps}


def qemu_pids():
    out = []
    for d in os.listdir('/proc'):
        if not d.isdigit():
            continue
        try:
            comm = _read('/proc/%s/comm' % d).strip()
        except OSError:
            continue
        if comm.startswith('qemu-system') or comm == 'qemu-kvm':
            out.append(int(d))
    return sorted(out)


def qemu_counters(pid):
    """Host-side process counters only (no command line, no guest content)."""
    try:
        st = _read('/proc/%d/stat' % pid)
        rest = st[st.rindex(')') + 2:].split()
        utime, stime, threads = int(rest[11]), int(rest[12]), int(rest[17])
        rss_pages = int(_read('/proc/%d/statm' % pid).split()[1])
        io = {}
        try:
            for line in _read('/proc/%d/io' % pid).splitlines():
                k, v = line.split(':')
                if k in ('read_bytes', 'write_bytes'):
                    io[k] = int(v)
        except OSError:
            io = None
        cg = _read('/proc/%d/cgroup' % pid).strip()
        return {'pid': pid, 'cpuTicks': utime + stime, 'rssBytes': rss_pages * os.sysconf('SC_PAGE_SIZE'),
                'threads': threads, 'io': io, 'cgroup': cg}
    except (OSError, ValueError, IndexError):
        return {'pid': pid, 'error': 'gone or unreadable'}


def cgroup_counters(path):
    if not os.path.isdir(path):
        return None
    out = {}
    for k in ('memory.current', 'memory.peak', 'memory.swap.current'):
        try:
            s = _read(os.path.join(path, k)).strip()
            out[k] = None if s == 'max' else int(s)
        except (OSError, ValueError):
            out[k] = None
    for k in ('memory.events', 'cpu.stat'):
        try:
            out[k] = {a: int(b) for a, b in (ln.split() for ln in _read(os.path.join(path, k)).splitlines())}
        except (OSError, ValueError):
            out[k] = None
    return out


def d1_slices():
    out = {}
    for s in D1_SLICES:
        c = cgroup_counters(os.path.join(CG_USER, s))
        if c is not None:
            out[s] = c
    return out


def sample(with_gpu=True):
    t0w, t0m, c0 = time.time(), time.monotonic(), time.process_time()
    rec = {'utc': t0w, 'mono': t0m, 'mem': meminfo(), 'vm': vmstat(), 'psi': {k: psi(k) for k in ('cpu', 'memory', 'io')},
           'load': loadavg(), 'cpu': cpu_stat(), 'disk': diskstats(), 'space': [disk_space('/')],
           'qemu': [qemu_counters(p) for p in qemu_pids()], 'd1': d1_slices()}
    if with_gpu:
        rec['gpu'] = nvidia()
    rec['cost'] = {'cpuSeconds': round(time.process_time() - c0, 6), 'wallSeconds': round(time.monotonic() - t0m, 6)}
    return rec


def run_sampler(seconds, interval, out, with_gpu=True):
    end = time.monotonic() + seconds
    n = 0
    nxt = time.monotonic()
    with open(out, 'a') as f:
        while True:
            now = time.monotonic()
            if now >= end and n > 0:
                break
            if now < nxt:
                time.sleep(nxt - now)
            rec = sample(with_gpu)
            rec['seq'] = n
            f.write(json.dumps(rec, sort_keys=True, separators=(',', ':')) + '\n')
            f.flush()
            n += 1
            nxt += interval
    return n


def _q(vals, p):
    v = sorted(x for x in vals if x is not None and math.isfinite(x))
    if not v:
        return None
    k = (len(v) - 1) * p
    lo, hi = math.floor(k), math.ceil(k)
    return v[lo] + (v[hi] - v[lo]) * (k - lo)


def _stats(vals):
    v = [x for x in vals if x is not None]
    return {'n': len(v), 'min': min(v) if v else None, 'p50': _q(v, .5), 'p95': _q(v, .95), 'p99': _q(v, .99),
            'max': max(v) if v else None}


def summarize(path, thresholds):
    recs = [json.loads(l) for l in open(path) if l.strip()]
    if len(recs) < 2:
        raise SystemExit('need at least 2 samples')
    gib = 1024 ** 3
    series = {k: [] for k in ('memAvailGiB', 'swapUsedGiB', 'pagingPps', 'majfPps', 'memPsiSome', 'memPsiFull',
                              'ioPsiFull', 'ioPsiSome', 'cpuPsiSome', 'load1', 'runnable', 'cpuBusyPct', 'iowaitPct',
                              'diskAwaitMs', 'diskReadMBps', 'diskWriteMBps', 'diskUtilPct', 'availGiB',
                              'gpuUtil', 'gpuUsedMiB', 'gpuFreeMiB', 'gpuTempC', 'gpuPowerW', 'qemuCores',
                              'qemuRssGiB', 'qemuReadMBps', 'qemuWriteMBps', 'sampleCpuMs', 'sampleWallMs',
                              'intervalS')}
    gpu_reasons, gpu_apps, qemu_seen, cg = set(), set(), set(), set()
    hz = os.sysconf('SC_CLK_TCK')
    for a, b in zip(recs, recs[1:]):
        dt = b['mono'] - a['mono']
        series['intervalS'].append(dt)
        m = b['mem']
        series['memAvailGiB'].append(m['MemAvailable'] / gib)
        series['swapUsedGiB'].append((m['SwapTotal'] - m['SwapFree']) / gib)
        series['pagingPps'].append(((b['vm']['pswpin'] - a['vm']['pswpin']) + (b['vm']['pswpout'] - a['vm']['pswpout'])) / dt)
        series['majfPps'].append((b['vm']['pgmajfault'] - a['vm']['pgmajfault']) / dt)
        series['memPsiSome'].append(b['psi']['memory']['some']['avg10'])
        series['memPsiFull'].append(b['psi']['memory']['full']['avg10'])
        series['ioPsiFull'].append(b['psi']['io']['full']['avg10'])
        series['ioPsiSome'].append(b['psi']['io']['some']['avg10'])
        series['cpuPsiSome'].append(b['psi']['cpu']['some']['avg10'])
        series['load1'].append(b['load']['l1'])
        series['runnable'].append(b['load']['runnable'])
        dtot = b['cpu']['total'] - a['cpu']['total']
        series['cpuBusyPct'].append(100.0 * (b['cpu']['busy'] - a['cpu']['busy']) / dtot if dtot else None)
        series['iowaitPct'].append(100.0 * (b['cpu']['iowait'] - a['cpu']['iowait']) / dtot if dtot else None)
        dio = rsec = wsec = ioms = 0
        ms = 0
        for dev, s in b['disk'].items():
            p = a['disk'].get(dev)
            if not p:
                continue
            dio += (s['reads'] - p['reads']) + (s['writes'] - p['writes'])
            ms += (s['readMs'] - p['readMs']) + (s['writeMs'] - p['writeMs'])
            rsec += s['readSectors'] - p['readSectors']
            wsec += s['writeSectors'] - p['writeSectors']
            ioms = max(ioms, s['ioMs'] - p['ioMs'])
        series['diskAwaitMs'].append(ms / dio if dio else 0.0)
        series['diskReadMBps'].append(rsec * 512 / dt / 1e6)
        series['diskWriteMBps'].append(wsec * 512 / dt / 1e6)
        series['diskUtilPct'].append(min(100.0, 100.0 * ioms / (dt * 1000)))
        series['availGiB'].append(b['space'][0]['availBytes'] / gib)
        g = b.get('gpu') or {}
        if 'error' not in g and g:
            series['gpuUtil'].append(g['util'])
            series['gpuUsedMiB'].append(g['usedMiB'])
            series['gpuFreeMiB'].append(g['freeMiB'])
            series['gpuTempC'].append(g['tempC'])
            series['gpuPowerW'].append(g['powerW'])
            gpu_reasons.add(g['eventReasons'])
            for ap in g['computeApps']:
                gpu_apps.add(ap['name'])
        qa = {q['pid']: q for q in a['qemu'] if 'error' not in q}
        cores = rss = rd = wr = 0.0
        for q in b['qemu']:
            if 'error' in q or q['pid'] not in qa:
                continue
            qemu_seen.add(q['pid'])
            cg.add(q['cgroup'])
            p = qa[q['pid']]
            cores += (q['cpuTicks'] - p['cpuTicks']) / hz / dt
            rss += q['rssBytes'] / gib
            if q['io'] and p['io']:
                rd += (q['io']['read_bytes'] - p['io']['read_bytes']) / dt / 1e6
                wr += (q['io']['write_bytes'] - p['io']['write_bytes']) / dt / 1e6
        series['qemuCores'].append(cores if qemu_seen else None)
        series['qemuRssGiB'].append(rss if qemu_seen else None)
        series['qemuReadMBps'].append(rd if qemu_seen else None)
        series['qemuWriteMBps'].append(wr if qemu_seen else None)
        series['sampleCpuMs'].append(b['cost']['cpuSeconds'] * 1000)
        series['sampleWallMs'].append(b['cost']['wallSeconds'] * 1000)
    summ = {'schema': 'msd1-a05a-host-baseline-summary/1', 'source': os.path.basename(path), 'samples': len(recs),
            'startUtc': recs[0]['utc'], 'endUtc': recs[-1]['utc'],
            'durationSeconds': recs[-1]['mono'] - recs[0]['mono'],
            'stats': {k: _stats(v) for k, v in series.items()},
            'gpuEventReasons': sorted(gpu_reasons), 'gpuComputeApps': sorted(gpu_apps),
            'qemuProcesses': len(qemu_seen), 'qemuCgroups': sorted(cg),
            'd1SlicesPresent': sorted(set(k for r in recs for k in r.get('d1', {}))),
            'missingTelemetry': {'gpu': sum(1 for r in recs if 'error' in (r.get('gpu') or {'error': 1}))}}
    derived = None
    if thresholds:
        brt = thresholds['hold']['baselineRelativeTriggers']
        mapping = {'pagingPagesPerSecond': 'pagingPps', 'majorFaultsPerSecond': 'majfPps',
                   'memoryPsiSomeAvg10': 'memPsiSome', 'memoryPsiFullAvg10': 'memPsiFull',
                   'ioPsiFullAvg10': 'ioPsiFull', 'cpuPsiSomeAvg10': 'cpuPsiSome', 'diskAwaitMs': 'diskAwaitMs'}
        derived = {}
        for key, ser in mapping.items():
            rule = brt[key]
            p99 = summ['stats'][ser]['p99'] or 0.0
            val = max(rule['absoluteFloor'], rule['multiplierOfBaselineP99'] * p99)
            derived[key] = {'value': round(val, 4), 'absoluteFloor': rule['absoluteFloor'],
                            'baselineP99': round(p99, 6), 'multiplier': rule['multiplierOfBaselineP99'],
                            'binding': 'floor' if val == rule['absoluteFloor'] else 'baseline'}
        qp99 = summ['stats']['qemuCores']['p99'] or 0.0
        derived['guestCpuDemandCores'] = {'value': round(max(2.0, 3 * qp99), 4), 'baselineP99': round(qp99, 6),
                                          'rule': brt['guestCpuDemand']['rule']}
        summ['derivedTriggers'] = derived
    return summ, derived


def gpu_ownership():
    out = {'schema': 'msd1-a05a-gpu-ownership/1', 'utc': time.time(), 'method': [
        'lspci -Dnnk: kernel driver bound to each NVIDIA display controller (nvidia = host-owned; vfio-pci = passthrough)',
        '/dev/vfio: IOMMU group nodes present',
        'for each QEMU process: count of file descriptors pointing at /dev/nvidia*, /dev/vfio/<group>, /dev/dri/* (count only; no other fd, no command line)',
        'nvidia-smi compute/graphics clients (process names only)']}
    try:
        r = subprocess.run(['/usr/bin/lspci', '-Dnnk'], capture_output=True, text=True, timeout=10)
        devs, cur = [], None
        for line in r.stdout.splitlines():
            if not line.startswith('\t'):
                cur = None
                if 'NVIDIA' in line and re.search(r'VGA|3D controller', line):
                    cur = {'slot': line.split()[0], 'desc': line.split(': ', 1)[1], 'driver': None}
                    devs.append(cur)
            elif cur is not None and 'Kernel driver in use:' in line:
                cur['driver'] = line.split(':', 1)[1].strip()
        out['nvidiaDevices'] = devs
    except (OSError, subprocess.TimeoutExpired) as e:
        out['nvidiaDevices'] = {'error': type(e).__name__}
    try:
        out['vfioNodes'] = sorted(os.listdir('/dev/vfio'))
    except OSError:
        out['vfioNodes'] = []
    qs = []
    for pid in qemu_pids():
        n, kinds = 0, {}
        try:
            for fd in os.listdir('/proc/%d/fd' % pid):
                try:
                    t = os.readlink('/proc/%d/fd/%s' % (pid, fd))
                except OSError:
                    continue
                m = GPU_NODE.match(t)
                if m:
                    n += 1
                    kind = m.group(1).split('/')[0]
                    kinds[kind] = kinds.get(kind, 0) + 1
            readable = True
        except OSError:
            readable = False
        qs.append({'pid': pid, 'fdTableReadable': readable, 'gpuDeviceFds': n, 'byKind': kinds,
                   'cgroup': qemu_counters(pid).get('cgroup')})
    out['qemu'] = qs
    g = nvidia()
    out['gpuClients'] = g.get('computeApps') if 'error' not in g else g
    try:
        r = subprocess.run([NVIDIA_SMI], capture_output=True, text=True, timeout=10)
        names = re.findall(r'^\|\s+\d+\s+\S+\s+\S+\s+(\d+)\s+(\S+)\s+(\S+)\s+(\d+)MiB', r.stdout, re.M)
        out['gpuProcessTable'] = [{'pid': int(p), 'type': t, 'name': os.path.basename(n), 'MiB': int(mb)}
                                  for p, t, n, mb in names]
    except (OSError, subprocess.TimeoutExpired):
        out['gpuProcessTable'] = None
    host_owned = isinstance(out['nvidiaDevices'], list) and out['nvidiaDevices'] and all(
        d['driver'] == 'nvidia' for d in out['nvidiaDevices'])
    vm_holds = any(q['gpuDeviceFds'] > 0 for q in qs)
    unreadable = any(not q['fdTableReadable'] for q in qs)
    qemu_pids_set = {q['pid'] for q in qs}
    in_table = any(p['pid'] in qemu_pids_set for p in (out['gpuProcessTable'] or []))
    if not qs:
        verdict, why = 'no VM observed', 'no QEMU process on the host at this observation'
    elif unreadable:
        verdict, why = 'unknown', 'a QEMU file-descriptor table was not readable'
    elif host_owned and not vm_holds and not in_table:
        verdict, why = 'verified separate', ('every NVIDIA device is bound to the host nvidia driver (no vfio-pci '
                                             'passthrough), no QEMU process holds a GPU device node, and no QEMU '
                                             'process is a GPU client')
    elif not host_owned:
        verdict, why = 'verified passthrough (GPU unavailable to D1)', 'an NVIDIA device is bound to a non-nvidia driver'
    else:
        verdict, why = 'verified shared', 'a QEMU process holds a GPU device node or is a GPU client'
    out['vmGpuRelation'] = {'verdict': verdict, 'why': why,
                            'hostDesktopClients': 'the GPU is also used by host desktop processes (gpuProcessTable)',
                            'validity': 'point-in-time; recheck before every GPU attempt'}
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('sample')
    s.add_argument('--seconds', type=float, required=True)
    s.add_argument('--interval', type=float, default=5.0)
    s.add_argument('--out', required=True)
    s.add_argument('--no-gpu', action='store_true')
    m = sub.add_parser('summarize')
    m.add_argument('--in', dest='inp', required=True)
    m.add_argument('--thresholds')
    m.add_argument('--out', required=True)
    m.add_argument('--derive-out')
    g = sub.add_parser('gpu-ownership')
    g.add_argument('--out', required=True)
    sub.add_parser('once')
    a = ap.parse_args(argv)
    if a.cmd == 'sample':
        n = run_sampler(a.seconds, a.interval, a.out, not a.no_gpu)
        print(json.dumps({'samples': n, 'out': a.out}))
    elif a.cmd == 'summarize':
        th = json.load(open(a.thresholds)) if a.thresholds else None
        summ, derived = summarize(a.inp, th)
        with open(a.out, 'w') as f:
            json.dump(summ, f, indent=1, sort_keys=True)
            f.write('\n')
        if a.derive_out and derived is not None:
            v2 = dict(th)
            v2['version'] = '2'
            v2['derivedFrom'] = {'thresholdsV1Sha256': _sha256(a.thresholds), 'baseline': os.path.basename(a.inp),
                                 'baselineSha256': _sha256(a.inp), 'summary': os.path.basename(a.out)}
            v2['hold'] = dict(th['hold'])
            v2['hold']['baselineRelativeTriggersResolved'] = derived
            with open(a.derive_out, 'w') as f:
                json.dump(v2, f, indent=1)
                f.write('\n')
        print(json.dumps({'samples': summ['samples'], 'durationSeconds': round(summ['durationSeconds'], 1)}))
    elif a.cmd == 'gpu-ownership':
        o = gpu_ownership()
        with open(a.out, 'w') as f:
            json.dump(o, f, indent=1, sort_keys=True)
            f.write('\n')
        print(json.dumps(o['vmGpuRelation']))
    else:
        print(json.dumps(sample(), sort_keys=True))
    return 0


def _sha256(path):
    import hashlib
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


if __name__ == '__main__':
    sys.exit(main())
