#!/usr/bin/env python3
"""Storage preflight for research campaigns on Apollo (written in Maintenance 01, 2026-12-05; adopted with the policy
docs/research/STORAGE_POLICY.md). READ-ONLY: it measures, never deletes.

Two commands:

  plan     python3 -I tools/storage/storage_preflight.py plan <estimate.json> [--out <report.json>]
           Refuses (exit 2) a campaign whose conservative PEAK additional disk use would leave less than the reserve on
           any filesystem that receives outputs, or whose estimate has an unknown / missing / negative item. Exit 0 = may
           start (a WARN line when the projected margin is under the warning threshold), 3 = usage or input error.

  monitor  python3 -I tools/storage/storage_preflight.py monitor <path> [<path> ...] [--reserve-gib 100] [--warn-gib 120]
           For chains between stages: exit 0 = above the warning threshold, 1 = WARN (below warn, above reserve: finish
           the current stage, checkpoint, archive before the next), 2 = STOP (at or below the reserve: do not start
           another stage; use the runner's own checkpoint/stop). It never signals or kills a process.

Estimate file (JSON):
  {
    "campaign": "MSD1-A03 primary-only screen",
    "reserveGiB": {"/": 100},            # per mount point; default 100 GiB for every mount
    "warnGiB":    {"/": 120},            # default reserve + 20 GiB
    "inodeReserve": 100000,              # free inodes that must remain per filesystem (default 100,000)
    "items": [                           # every component of the PEAK (simultaneous) additional use
      {"name": "job archives (raw, in flight)", "path": "research/x/cache/jobs", "bytes": "12.5GiB",
       "basis": "measured: A01 4,016 B/eval x 3.1M evals", "files": 400},
      {"name": "per-job datasets", "path": "research/x/cache/jobs", "bytes": null, "basis": "unknown"}
    ]
  }
  `bytes` is an integer or a string with a unit (B, KiB, MiB, GiB, TiB, KB, MB, GB, TB). null, "unknown", a missing
  field or a negative value is an UNKNOWN estimate: the plan is refused and the item is named (never treated as zero).
  `path` is where the item will be written (it need not exist yet; its nearest existing ancestor decides the filesystem).
  `category` (required by the campaign tool from policy 2.2.0, ignored by this helper): outputs | temporary |
  verification | archive-restore | evidence | handoff; a campaign estimate names at least one item per category.
  Items on the same filesystem are summed; each filesystem is checked against its own reserve.

Measurement: available bytes = statvfs f_bavail x f_frsize (what an unprivileged writer can use; the ext4 root-reserved
blocks are excluded and reported separately); inodes = f_favail.
"""
import json, os, re, sys

GiB = 2 ** 30
UNITS = {'b': 1, 'kib': 2 ** 10, 'mib': 2 ** 20, 'gib': 2 ** 30, 'tib': 2 ** 40,
         'kb': 10 ** 3, 'mb': 10 ** 6, 'gb': 10 ** 9, 'tb': 10 ** 12}
DEFAULT_RESERVE_GIB = 100.0
DEFAULT_WARN_MARGIN_GIB = 20.0
DEFAULT_INODE_RESERVE = 100_000


class EstimateError(ValueError):
    pass


def parse_bytes(v):
    """Return an int byte count, or None for an unknown estimate."""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return int(v) if v >= 0 else None
    if isinstance(v, str):
        s = v.strip().replace(',', '').replace('_', '')
        if s.lower() in ('', 'unknown', 'tbd', '?', 'null', 'none'):
            return None
        m = re.fullmatch(r'(-?\d+(?:\.\d+)?)\s*([A-Za-z]*)', s)
        if not m:
            raise EstimateError(f'unparseable byte value {v!r}')
        n, u = float(m.group(1)), (m.group(2) or 'b').lower()
        if u not in UNITS:
            raise EstimateError(f'unknown unit {m.group(2)!r} in {v!r}')
        return int(n * UNITS[u]) if n >= 0 else None
    raise EstimateError(f'unsupported byte value {v!r}')


def existing_ancestor(path, exists=os.path.exists):
    p = os.path.abspath(path)
    while not exists(p):
        q = os.path.dirname(p)
        if q == p:
            break
        p = q
    return p


def mount_point(path, stat=os.stat, exists=os.path.exists):
    """The mount point containing `path` (walks up while st_dev stays the same)."""
    p = existing_ancestor(path, exists)
    dev = stat(p).st_dev
    while True:
        q = os.path.dirname(p)
        if q == p or stat(q).st_dev != dev:
            return p
        p = q


def measure(path, statvfs=os.statvfs, stat=os.stat, exists=os.path.exists):
    p = existing_ancestor(path, exists)
    s = statvfs(p)
    return {'device': stat(p).st_dev, 'mount': mount_point(p, stat, exists), 'probe': p,
            'availableBytes': s.f_bavail * s.f_frsize, 'freeBytesIncludingRootReserve': s.f_bfree * s.f_frsize,
            'rootReservedBytes': (s.f_bfree - s.f_bavail) * s.f_frsize, 'sizeBytes': s.f_blocks * s.f_frsize,
            'availableInodes': s.f_favail}


def plan(est, base='.', statvfs=os.statvfs, stat=os.stat, exists=os.path.exists):
    """Evaluate an estimate dict. Returns a report dict with verdict 'PASS' | 'WARN' | 'REFUSE'."""
    items = est.get('items')
    if not isinstance(items, list) or not items:
        raise EstimateError('the estimate has no items: list every component of the peak additional use')
    reserve = est.get('reserveGiB', {}) or {}
    warn = est.get('warnGiB', {}) or {}
    inode_reserve = int(est.get('inodeReserve', DEFAULT_INODE_RESERVE))
    unknown, fs = [], {}
    for it in items:
        name = it.get('name') or '<unnamed item>'
        if 'path' not in it:
            raise EstimateError(f'item {name!r} has no path (where will it be written?)')
        b = parse_bytes(it.get('bytes')) if 'bytes' in it else None
        if b is None:
            unknown.append({'name': name, 'bytes': it.get('bytes'), 'basis': it.get('basis')})
            continue
        path = it['path'] if os.path.isabs(it['path']) else os.path.join(base, it['path'])
        m = measure(path, statvfs, stat, exists)
        f = fs.setdefault(m['device'], {**m, 'items': [], 'peakBytes': 0, 'peakFiles': 0})
        f['items'].append({'name': name, 'bytes': b, 'GiB': round(b / GiB, 3), 'basis': it.get('basis'), 'path': it['path']})
        f['peakBytes'] += b
        f['peakFiles'] += int(it.get('files', 0) or 0)
    report = {'campaign': est.get('campaign'), 'unknownItems': unknown, 'filesystems': [], 'reasons': [], 'warnings': []}
    if unknown:
        report['reasons'].append(f'{len(unknown)} item(s) without a usable estimate: ' + ', '.join(u['name'] for u in unknown)
                                 + ' — measure them (previous jobs of the same kind, a pilot) or give a conservative upper bound')
    for f in fs.values():
        r = float(reserve.get(f['mount'], DEFAULT_RESERVE_GIB)) * GiB
        w = float(warn.get(f['mount'], r / GiB + DEFAULT_WARN_MARGIN_GIB)) * GiB
        remaining = f['availableBytes'] - f['peakBytes']
        nominal = f['availableBytes'] - r
        row = {'mount': f['mount'], 'device': f['device'], 'availableBytes': f['availableBytes'],
               'availableGiB': round(f['availableBytes'] / GiB, 2), 'rootReservedGiB': round(f['rootReservedBytes'] / GiB, 2),
               'reserveGiB': round(r / GiB, 2), 'warnGiB': round(w / GiB, 2),
               'nominalMaxAdditionalGiB': round(max(nominal, 0) / GiB, 2), 'peakGiB': round(f['peakBytes'] / GiB, 3),
               'projectedRemainingGiB': round(remaining / GiB, 2), 'availableInodes': f['availableInodes'],
               'peakFiles': f['peakFiles'], 'items': sorted(f['items'], key=lambda x: -x['bytes'])}
        report['filesystems'].append(row)
        if remaining < r:
            report['reasons'].append(f"{f['mount']}: projected remaining {remaining / GiB:.2f} GiB < reserve {r / GiB:.2f} GiB "
                                     f"(available {f['availableBytes'] / GiB:.2f} GiB, peak {f['peakBytes'] / GiB:.2f} GiB; "
                                     f"the nominal maximum before the reserve is {max(nominal, 0) / GiB:.2f} GiB) — "
                                     'reduce the peak (smaller batches, compress each job at close, delete per-job datasets '
                                     'after sealing, shared dataset cache) or reclaim space first')
        elif remaining < w:
            report['warnings'].append(f"{f['mount']}: projected remaining {remaining / GiB:.2f} GiB is under the warning "
                                      f"threshold {w / GiB:.2f} GiB: run `monitor` between stages")
        if f['availableInodes'] - f['peakFiles'] < inode_reserve:
            report['reasons'].append(f"{f['mount']}: projected free inodes {f['availableInodes'] - f['peakFiles']} < {inode_reserve}")
    report['verdict'] = 'REFUSE' if report['reasons'] else 'WARN' if report['warnings'] else 'PASS'
    return report


def monitor(paths, reserve_gib=DEFAULT_RESERVE_GIB, warn_gib=None, statvfs=os.statvfs, stat=os.stat, exists=os.path.exists):
    warn_gib = reserve_gib + DEFAULT_WARN_MARGIN_GIB if warn_gib is None else warn_gib
    seen, rows, code = set(), [], 0
    for p in paths:
        m = measure(p, statvfs, stat, exists)
        if m['device'] in seen:
            continue
        seen.add(m['device'])
        a = m['availableBytes'] / GiB
        level = 2 if a <= reserve_gib else 1 if a < warn_gib else 0
        code = max(code, level)
        rows.append({**m, 'availableGiB': round(a, 2), 'status': ['OK', 'WARN', 'STOP'][level]})
    return code, rows


def main(argv):
    if len(argv) < 2 or argv[0] not in ('plan', 'monitor'):
        print(__doc__)
        return 3
    if argv[0] == 'plan':
        out = argv[argv.index('--out') + 1] if '--out' in argv else None
        try:
            with open(argv[1]) as fh:
                est = json.load(fh)
            rep = plan(est, base=os.getcwd())
        except (OSError, json.JSONDecodeError, EstimateError) as e:
            print(f'ERROR: {e}')
            return 3
        print(f"storage preflight — {rep['campaign']}: {rep['verdict']}")
        for f in rep['filesystems']:
            print(f"  {f['mount']}: available {f['availableGiB']} GiB (root-reserved {f['rootReservedGiB']} GiB excluded), "
                  f"reserve {f['reserveGiB']} GiB, nominal max additional {f['nominalMaxAdditionalGiB']} GiB, "
                  f"peak {f['peakGiB']} GiB -> remaining {f['projectedRemainingGiB']} GiB")
            for it in f['items']:
                print(f"    {it['GiB']:>10.3f} GiB  {it['name']}  [{it.get('basis') or 'no basis given'}]")
        for u in rep['unknownItems']:
            print(f"  UNKNOWN: {u['name']} (bytes={u['bytes']!r}, basis={u['basis']!r})")
        for r in rep['reasons']:
            print(f'  REFUSED: {r}')
        for w in rep['warnings']:
            print(f'  WARN: {w}')
        if out:
            with open(out, 'w') as fh:
                json.dump(rep, fh, indent=1)
        return 2 if rep['verdict'] == 'REFUSE' else 0
    opts = {'--reserve-gib': DEFAULT_RESERVE_GIB, '--warn-gib': None}
    paths, i = [], 1
    while i < len(argv):
        if argv[i] in opts:
            opts[argv[i]] = float(argv[i + 1])
            i += 2
        else:
            paths.append(argv[i])
            i += 1
    code, rows = monitor(paths or ['.'], opts['--reserve-gib'], opts['--warn-gib'])
    for r in rows:
        print(f"{r['status']} {r['mount']}: available {r['availableGiB']} GiB (reserve {opts['--reserve-gib']} GiB), "
              f"inodes {r['availableInodes']}")
    return code


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
