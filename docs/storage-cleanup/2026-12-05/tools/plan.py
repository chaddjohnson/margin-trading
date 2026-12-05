#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): READ-ONLY dry-run manifest of the planned storage actions.

  python3 -I plan.py <repo> <out DRY_RUN_MANIFEST.json>

Groups (the action ledger's candidates; nothing is changed here):
  D1  verified duplicates: GPU Phase 10's read-only scratch restores of two Assignment 3 archives, whose retained copy is
      the compressed original (.cache/vg-l0-full-joint/jobs/<job>/archive.sqlite.zst, 2026-11-21 ARCHIVE_MANIFEST).
  Z1..Z7  lossless in-place zstd of completed, inactive job archives (archive.sqlite) of superseded GPU phases on main
      (Z7 = Phase 9 is held in reserve: applied only if the measured free space after Z1..Z6 is below the preferred
      target).
Per entry it records lstat data (bytes, allocated, mode, mtime_ns, ctime_ns, inode, nlink), SQLite sidecars, the job's
terminal event (runs.jsonl), the Git class (must be ignored or untracked, never tracked), open handles (lsof), the
committed archive-digest.json used for the consumer-readability check, and the problems that block it.
"""
import glob, json, os, subprocess, sys, time

REPO, OUT = os.path.realpath(sys.argv[1]), sys.argv[2]
os.chdir(REPO)
DEV = os.lstat(REPO).st_dev
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
RATIO = 0.09  # conservative compressed/raw ratio for the forecast (measured 0.055-0.085 on 2026-11-21/30)


def git_class(rel):
    if subprocess.run(['git', 'ls-files', '--error-unmatch', rel], capture_output=True).returncode == 0:
        return 'tracked'
    return 'ignored' if subprocess.run(['git', 'check-ignore', '-q', rel]).returncode == 0 else 'untracked'


def openers(paths):
    paths = [p for p in paths if os.path.exists(p)]
    if not paths:
        return []
    r = subprocess.run(['lsof', '-n', '-w', '-F', 'pn'] + paths, capture_output=True, text=True)
    return [l for l in r.stdout.splitlines() if l.startswith('n')]


def lst(p):
    s = os.lstat(p)
    return {'bytes': s.st_size, 'allocated': s.st_blocks * 512, 'mode': oct(s.st_mode & 0o7777), 'mtime_ns': s.st_mtime_ns,
            'ctime_ns': s.st_ctime_ns, 'inode': s.st_ino, 'nlink': s.st_nlink, 'dev': s.st_dev,
            'mtime': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(s.st_mtime))}


def contained(p):
    rp = os.path.realpath(p)
    return rp.startswith(REPO + os.sep) and os.lstat(p).st_dev == DEV and not os.path.islink(p)


def terminal(jobdir):
    f = os.path.join(jobdir, 'runs.jsonl')
    if not os.path.exists(f):
        return None
    lines = [l for l in open(f) if l.strip()]
    return json.loads(lines[-1]).get('event') if lines else None


def digest_for(phase, arc):
    parts = arc.split('/')
    # research/gpu-phaseN/cache/{replay,mini-opt}/<run>/<backend>/jobs/<job>/archive.sqlite
    if parts[3] in ('replay', 'mini-opt'):
        c = f'research/{phase}/results/optimizer/{parts[4]}/{parts[5]}/archive-digest.json'
    elif parts[3] == 'a3-qualify':
        c = f'research/{phase}/results/optimizer/{parts[4]}/archive-digest.json'
    else:  # research/gpu-phaseN/cache/jobs/<job>/archive.sqlite
        c = f'research/{phase}/results/jobs/{parts[4]}/archive-digest.json'
    if os.path.exists(c) and git_class(c) == 'tracked':
        d = json.load(open(c))
        return {'file': c, 'rows': d.get('rows'), 'rowsSha256': d.get('rowsSha256'), 'configs': d.get('configs'),
                'configsSha256': d.get('configsSha256')}
    return None


def last_commit(path):
    r = subprocess.run(['git', 'log', '-1', '--format=%H %cI', 'main', '--', path], capture_output=True, text=True)
    return r.stdout.strip()


Z = [
    ('Z1', 'research/gpu-phase3', ['research/gpu-phase3/cache/replay/*/*/jobs/*/archive.sqlite',
                                   'research/gpu-phase3/cache/a3-qualify/*/jobs/*/archive.sqlite'],
     'GPU Phase 3 final acceptance replays + A3 qualify replay (acceptance 2026-11-19, superseded by Phases 5, 6, 7, 9, 11, 12)'),
    ('Z2', 'research/gpu-phase4', ['research/gpu-phase4/cache/replay/*/*/jobs/*/archive.sqlite',
                                   'research/gpu-phase4/cache/a3-qualify/*/jobs/*/archive.sqlite'],
     'GPU Phase 4 replays (gb4, never accepted) + A3 qualify replay'),
    ('Z3', 'research/gpu-phase2', ['research/gpu-phase2/cache/mini-opt/*/*/jobs/*/archive.sqlite',
                                   'research/gpu-phase2/cache/a3-qualify/*/jobs/*/archive.sqlite'],
     'GPU Phase 2 fixed-seed mini-optimizations (gb2) + A3 qualify replay (acceptance superseded)'),
    ('Z4', 'research/gpu-phase5', ['research/gpu-phase5/cache/replay/*/*/jobs/*/archive.sqlite'],
     'GPU Phase 5 final replays (evidence tracked; superseded). Phase 5 a3-qualify is NOT included (kept live, conservative)'),
    ('Z5', 'research/gpu-phase6', ['research/gpu-phase6/cache/jobs/*/archive.sqlite'],
     'GPU Phase 6 campaign job archives (superseded; datasets, locks, owner/complete files kept)'),
    ('Z6', 'research/gpu-phase7', ['research/gpu-phase7/cache/jobs/*/archive.sqlite'],
     'GPU Phase 7 acceptance campaign job archives (record bb0e3fcf superseded; FULL.gb2ds*, fixtures, datasets kept)'),
    ('Z7', 'research/gpu-phase9', ['research/gpu-phase9/cache/jobs/*/archive.sqlite'],
     'RESERVE: GPU Phase 9 acceptance campaign job archives (record 9ebb33ce superseded by Phases 11 and 12 on main)'),
]

groups = []
for gid, owner, pats, desc in Z:
    entries = []
    for arc in sorted({p for pat in pats for p in glob.glob(pat)}):
        jobdir = os.path.dirname(arc)
        e = {'archive': arc, 'job': jobdir, **lst(arc)}
        e['sidecars'] = {s: (os.path.getsize(arc + s) if os.path.exists(arc + s) else None) for s in ('-wal', '-shm', '-journal')}
        e['terminalEvent'] = terminal(jobdir)
        e['gitClass'] = git_class(arc)
        e['open'] = openers([arc, arc + '-wal', arc + '-shm', os.path.join(jobdir, 'job.lock')])
        e['zstExists'] = os.path.exists(arc + '.zst')
        e['digest'] = digest_for(owner.split('/')[1], arc)
        p = []
        if not contained(arc):
            p.append('containment')
        if e['nlink'] != 1:
            p.append('hard link')
        if e['gitClass'] == 'tracked':
            p.append('tracked')
        if e['open']:
            p.append('open')
        if e['sidecars']['-wal']:
            p.append('non-empty WAL')
        if e['sidecars']['-journal'] is not None:
            p.append('rollback journal')
        if e['zstExists']:
            p.append('.zst already exists')
        if e['terminalEvent'] not in ('job-end',) and not (e['terminalEvent'] or '').startswith('stopped: stop-after'):
            p.append(f'terminal event {e["terminalEvent"]}')
        if time.time() - e['mtime_ns'] / 1e9 < 3 * 86400:
            p.append('modified within 3 days')
        e['problems'] = p
        e['proceed'] = not p
        entries.append(e)
    raw = sum(e['bytes'] for e in entries)
    alloc = sum(e['allocated'] for e in entries)
    groups.append({'id': gid, 'kind': 'zstd-in-place', 'owner': owner, 'description': desc,
                   'ownerStatus': 'COMPLETE (RESEARCH_RECOVERY.md); record superseded on main',
                   'ownerLastCommitOnMain': last_commit(owner), 'files': len(entries), 'bytes': raw, 'allocated': alloc,
                   'forecastPeakBytes': max((e['bytes'] for e in entries), default=0) * RATIO,
                   'forecastReclaimBytes': int(alloc * (1 - RATIO)), 'entries': entries,
                   'proceedAll': all(e['proceed'] for e in entries)})

# D1: Phase 10's verified duplicates of compressed Assignment 3 archives
MAN = 'docs/storage-cleanup/2026-11-21/ARCHIVE_MANIFEST.json'
man = json.load(open(MAN))
by_job = {os.path.basename(e['job']): e for e in man['compressedArchives'] if '/vg-l0-full-joint/jobs/' in e['job']}
d_entries = []
for f in sorted(glob.glob('research/gpu-phase10/cache/restore/*.sqlite')):
    job = os.path.basename(f)[:-len('.sqlite')]
    m = by_job.get(job)
    e = {'duplicate': f, **lst(f), 'gitClass': git_class(f), 'open': openers([f, f + '-wal', f + '-shm']),
         'sidecars': {s: os.path.exists(f + s) for s in ('-wal', '-shm', '-journal')}}
    if m:
        e['retained'] = m['compressed']
        e['retainedExpected'] = {'zstSha256': m['zstSha256'], 'zstBytes': m['zstBytes'], 'sha256': m['sha256'], 'bytes': m['bytes']}
        e['retainedPresent'] = os.path.exists(m['compressed'])
        e['originalPathAbsent'] = not os.path.exists(m['original'])
    p = []
    if not m:
        p.append('no manifest entry')
    if not contained(f) or e['nlink'] != 1:
        p.append('containment or hard link')
    if e['gitClass'] == 'tracked':
        p.append('tracked')
    if e['open']:
        p.append('open')
    if any(e['sidecars'].values()):
        p.append('sidecar present')
    if m and e['bytes'] != m['bytes']:
        p.append('size differs from the manifest original')
    if m and not e['retainedPresent']:
        p.append('retained copy missing')
    e['problems'] = p
    e['proceed'] = not p
    d_entries.append(e)
groups.insert(0, {'id': 'D1', 'kind': 'verified-duplicate-removal', 'owner': 'research/gpu-phase10 (branch research/d1-downside-protection)',
                  'description': 'GPU Phase 10 read-only scratch restores (tools/gpu-phase10/restore-archives.py) of two Assignment 3 '
                                 'search archives; retained copy = the compressed original + 2026-11-21 ARCHIVE_MANIFEST (sha256 of '
                                 'the pre-compression bytes); Phase 12 removed its own identical scratch restores the same way',
                  'ownerStatus': 'COMPLETE (ACCEPTED 9dbf0962, branch record); initiative closed',
                  'manifest': MAN, 'files': len(d_entries), 'bytes': sum(e['bytes'] for e in d_entries),
                  'allocated': sum(e['allocated'] for e in d_entries), 'forecastPeakBytes': 0,
                  'forecastReclaimBytes': sum(e['allocated'] for e in d_entries), 'entries': d_entries,
                  'proceedAll': all(e['proceed'] for e in d_entries)})

st = os.statvfs(REPO)
out = {'kind': 'maintenance-01 dry-run manifest', 'generated': now(), 'repo': REPO,
       'head': subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip(),
       'rootAvailableBytes': st.f_bavail * st.f_frsize, 'reserveBytes': 100 * 2 ** 30, 'forecastRatio': RATIO,
       'groups': groups}
json.dump(out, open(OUT, 'w'), indent=1)
for g in groups:
    bad = [(e.get('archive') or e.get('duplicate'), e['problems']) for e in g['entries'] if not e['proceed']]
    print(f"{g['id']}: {g['files']} files, {g['allocated'] / 2**30:.2f} GiB allocated, forecast reclaim "
          f"{g['forecastReclaimBytes'] / 2**30:.2f} GiB, proceedAll={g['proceedAll']}, digests "
          f"{sum(1 for e in g['entries'] if e.get('digest'))}/{g['files']} {bad[:4]}")
