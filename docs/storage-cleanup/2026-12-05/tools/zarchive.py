#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): lossless in-place zstd of completed, inactive job archives — one database at a time.
Adapted from the 2026-11-21 cleanup's zcompress.py (same layout: <archive>.zst next to the original; sidecars untouched).

  python3 -I zarchive.py --repo <repo> --manifest <DRY_RUN_MANIFEST.json> --group Z1 --actions <ACTIONS.jsonl>
          [--restore-test <archive rel path>] [--scratch <dir on /, bounded>] [--reserve-gib 100]

Per archive (the dry-run manifest entry; the source is only read until its verified removal):
  0. space guard: free bytes after the forecast .zst (raw x 0.15 + 1 GiB) must stay >= the reserve, else STOP;
  1. re-check: size, mtime_ns, ctime_ns, inode as in the manifest; nlink 1; not a symlink; same device; Git-ignored or
     untracked (never tracked); sidecars unchanged; WAL empty or absent; no rollback journal; no process has the
     database, a sidecar or the job lock open (lsof); no .zst yet (unless this tool verified it before); else SKIP;
  2. PRAGMA quick_check through a read-only immutable URI (creates nothing) and the row count of every table;
  3. ONE streaming read: sha256 of the original while feeding `zstd -3 -T8` into <archive>.zst.partial-<pid>; fsync;
  4. zstd -t, then a streamed decompression hashed again (sha256 and byte count must equal the original's); the source's
     size/mtime/ctime/inode unchanged during the operation; the .partial gets the original's mode and mtime; atomic,
     no-overwrite publication with link(2) to <archive>.zst (fails if it exists), then the .partial is unlinked; fsync dir;
  5. record z-verified (ACTIONS.jsonl, fsync'd);
  6. --restore-test (one representative per batch): decompress the published .zst into the scratch directory, then sha256,
     bytes, mode, mtime, FULL PRAGMA integrity_check, every table's row count, and the consumer-readability check
     (consumer-digest.ts through the project's own Store reader, compared with the phase's committed
     archive-digest.json); remove the scratch copy and the sidecars the reader created (exact paths); a failure STOPS;
  7. removal: re-check the source unchanged and unopened and the .zst's sha256, then unlink ONLY the original; record
     z-removed with the statvfs free-space gain.
Restartable: an archive with a z-removed record is skipped; a .zst without a z-verified record is never trusted.
"""
import hashlib, json, os, sqlite3, subprocess, sys, time

a = sys.argv[1:]
opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
REPO = os.path.realpath(opt('--repo'))
os.chdir(REPO)
M = json.load(open(opt('--manifest')))
G = opt('--group')
ACT = opt('--actions')
RT = opt('--restore-test')
SCRATCH = opt('--scratch', '.cache/storage-cleanup-2026-12-05/scratch/restore-test')
RESERVE = int(float(opt('--reserve-gib', '100')) * 2 ** 30)
DEV = os.lstat(REPO).st_dev
NODE = ['node', '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']
CONSUMER = 'docs/storage-cleanup/2026-12-05/tools/consumer-digest.ts'
# committed digests computed with plain JSON.stringify (documented in research/gpu-phase2/RESEARCH_RECOVERY.md, G7 runs
# g7 and g7p); every other archive-digest.json uses the store's encoding
LEGACY_JSON_DIGESTS = {f'research/gpu-phase2/results/optimizer/{r}/{b}/archive-digest.json'
                       for r, b in (('g7', 'cpu'), ('g7', 'gpu'), ('g7p', 'gpu'), ('g7p-resume', 'gpu'))}
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def free():
    s = os.statvfs(REPO)
    return s.f_bavail * s.f_frsize


def act(rec):
    rec = {'t': now(), 'group': G, **rec}
    with open(ACT, 'a') as f:
        f.write(json.dumps(rec) + '\n')
        f.flush()
        os.fsync(f.fileno())
    print(json.dumps(rec)[:500], flush=True)


def records(archive, kind):
    if not os.path.exists(ACT):
        return []
    return [r for r in map(json.loads, open(ACT)) if r.get('archive') == archive and r.get('event') == kind and r.get('ok')]


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


def stream_sha(cmd):
    h, n = hashlib.sha256(), 0
    pr = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    for b in iter(lambda: pr.stdout.read(1 << 22), b''):
        h.update(b)
        n += len(b)
    return h.hexdigest(), n, pr.wait()


def openers(paths):
    paths = [p for p in paths if os.path.exists(p)]
    if not paths:
        return []
    r = subprocess.run(['lsof', '-n', '-w', '-F', 'pn'] + paths, capture_output=True, text=True)
    return [l for l in r.stdout.splitlines() if l.startswith('n')]


def git_class(rel):
    if subprocess.run(['git', 'ls-files', '--error-unmatch', rel], capture_output=True).returncode == 0:
        return 'tracked'
    return 'ignored' if subprocess.run(['git', 'check-ignore', '-q', rel]).returncode == 0 else 'untracked'


def ident(p):
    s = os.lstat(p)
    return (s.st_size, s.st_mtime_ns, s.st_ctime_ns, s.st_ino)


def counts(path):
    c = sqlite3.connect(f'file:{os.path.abspath(path)}?mode=ro&immutable=1', uri=True)
    tables = [r[0] for r in c.execute("select name from sqlite_master where type='table' order by name")]
    n = {t: c.execute(f'select count(*) from "{t}"').fetchone()[0] for t in tables}
    c.close()
    return n


def check_sql(path, pragma):
    c = sqlite3.connect(f'file:{os.path.abspath(path)}?mode=ro&immutable=1', uri=True)
    r = c.execute(f'PRAGMA {pragma}').fetchall()
    c.close()
    return r


g = next(x for x in M['groups'] if x['id'] == G)
owner_cache = os.path.join(REPO, g['owner'], 'cache') + os.sep
t_group = time.time()
free_group0 = free()
done = 0
for j in g['entries']:
    arc = j['archive']
    src = os.path.join(REPO, arc)
    zst = src + '.zst'
    if records(arc, 'z-removed'):
        print(f'{arc}: already compressed and removed', flush=True)
        continue
    if not j.get('proceed'):
        act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': f'dry-run problems {j["problems"]}'})
        continue
    if not os.path.realpath(src).startswith(owner_cache):
        act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': 'containment'})
        continue
    # 0. space guard
    if free() - (j['bytes'] * 0.15 + 2 ** 30) < RESERVE:
        act({'event': 'z-stop', 'ok': False, 'archive': arc, 'reason': f'reserve: free {free()} B'})
        sys.exit(3)
    t0 = time.time()
    # 1. re-check
    st = os.lstat(src)
    side = {s: (os.path.getsize(src + s) if os.path.exists(src + s) else None) for s in ('-wal', '-shm', '-journal')}
    why = []
    if (st.st_size, st.st_mtime_ns, st.st_ctime_ns, st.st_ino) != (j['bytes'], j['mtime_ns'], j['ctime_ns'], j['inode']):
        why.append('changed since the dry run')
    if os.path.islink(src) or st.st_nlink != 1 or st.st_dev != DEV:
        why.append('link or device')
    if git_class(arc) == 'tracked':
        why.append('tracked')
    if side != j['sidecars']:
        why.append(f'sidecars changed {side} != {j["sidecars"]}')
    if side['-wal']:
        why.append('non-empty WAL')
    if side['-journal'] is not None:
        why.append('rollback journal')
    op = openers([src, src + '-wal', src + '-shm', os.path.join(os.path.dirname(src), 'job.lock')])
    if op:
        why.append(f'open: {op[:5]}')
    ver = records(arc, 'z-verified')
    ver = ver[-1] if ver else None
    if os.path.exists(zst) and not ver:
        why.append('.zst exists without a z-verified record')
    if why:
        act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': '; '.join(why)})
        continue
    side_sha = {s: sha256(src + s) for s in ('-wal', '-shm') if side[s] is not None}
    if not (ver and os.path.exists(zst) and os.path.getsize(zst) == ver['zstBytes'] and sha256(zst) == ver['zstSha256']):
        # 2. read-only integrity and counts
        qc = check_sql(src, 'quick_check')
        n0 = counts(src)
        if qc != [('ok',)]:
            act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': f'quick_check {qc[:3]}'})
            continue
        # 3. one streaming read -> sha256 + zstd
        part = f'{zst}.partial-{os.getpid()}'
        h, n = hashlib.sha256(), 0
        z = subprocess.Popen(['nice', '-n', '10', 'zstd', '-3', '-T8', '-q', '-o', part], stdin=subprocess.PIPE)
        with open(src, 'rb') as f:
            for b in iter(lambda: f.read(1 << 22), b''):
                h.update(b)
                n += len(b)
                z.stdin.write(b)
        z.stdin.close()
        if z.wait() != 0 or n != j['bytes']:
            act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': f'zstd exit {z.returncode} or short read {n}'})
            os.path.exists(part) and os.unlink(part)
            continue
        orig = h.hexdigest()
        with open(part, 'rb') as f:
            os.fsync(f.fileno())
        # 4. verify
        t_ok = subprocess.run(['zstd', '-t', '-q', part]).returncode == 0
        dsha, dn, rc = stream_sha(['zstd', '-dc', '-q', part])
        if not (t_ok and rc == 0 and dsha == orig and dn == j['bytes']):
            act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': f'verification failed t={t_ok} rc={rc} sha={dsha == orig} n={dn}'})
            os.unlink(part)
            continue
        if ident(src) != (j['bytes'], j['mtime_ns'], j['ctime_ns'], j['inode']):
            act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': 'source changed during compression'})
            os.unlink(part)
            continue
        os.chmod(part, int(j['mode'], 8))
        os.utime(part, ns=(st.st_atime_ns, j['mtime_ns']))
        try:
            os.link(part, zst)  # atomic, never overwrites
        except FileExistsError:
            act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': '.zst appeared concurrently'})
            os.unlink(part)
            continue
        os.unlink(part)
        dfd = os.open(os.path.dirname(zst), os.O_RDONLY)
        os.fsync(dfd)
        os.close(dfd)
        zs = os.stat(zst)
        ver = {'event': 'z-verified', 'ok': True, 'archive': arc, 'zst': arc + '.zst', 'bytes': j['bytes'],
               'allocated': st.st_blocks * 512, 'sha256': orig, 'mode': j['mode'], 'mtime_ns': j['mtime_ns'],
               'zstBytes': zs.st_size, 'zstAllocated': zs.st_blocks * 512, 'zstSha256': sha256(zst),
               'ratio': round(zs.st_size / j['bytes'], 4), 'quickCheck': 'ok', 'rowCounts': n0, 'sidecars': side,
               'sidecarSha256': side_sha, 'digestFile': (j.get('digest') or {}).get('file'),
               'checks': 'quick_check(ro,immutable); single-read sha256; zstd -t; streamed decompression sha256+bytes equal; '
                         'source size/mtime/ctime/inode unchanged; link(2) no-overwrite publication',
               'seconds': round(time.time() - t0, 1)}
        act(ver)
    # 6. restore test (representative)
    if RT == arc:
        os.makedirs(SCRATCH, exist_ok=True)
        dst = os.path.join(SCRATCH, 'archive.sqlite')
        if free() - j['bytes'] - 2 ** 30 < RESERVE:
            act({'event': 'z-restore-test', 'ok': False, 'archive': arc, 'reason': 'reserve would be breached'})
            sys.exit(3)
        for s in ('', '-wal', '-shm'):
            if os.path.exists(dst + s):
                os.unlink(dst + s)
        r = subprocess.run(['zstd', '-d', '-q', zst, '-o', dst])
        rs = os.stat(dst)
        rsha = sha256(dst)
        ic = check_sql(dst, 'integrity_check')
        n1 = counts(dst)
        dig = (j.get('digest') or None)
        cons, cons_ok = None, None
        if dig:
            encoding = 'json' if dig['file'] in LEGACY_JSON_DIGESTS else 'store'
            cp = subprocess.run(NODE + [CONSUMER, dst, encoding], capture_output=True, text=True)
            cons = json.loads(cp.stdout.strip().splitlines()[-1]) if cp.returncode == 0 else {'error': cp.stderr[-400:]}
            cons_ok = all(cons.get(k) == dig.get(k) for k in ('rows', 'rowsSha256', 'configs', 'configsSha256'))
        ok = (r.returncode == 0 and rsha == ver['sha256'] and rs.st_size == ver['bytes'] and ic == [('ok',)]
              and n1 == ver['rowCounts'] and oct(rs.st_mode & 0o7777) == ver['mode']
              and rs.st_mtime_ns // 10 ** 9 == ver['mtime_ns'] // 10 ** 9 and cons_ok is not False)
        act({'event': 'z-restore-test', 'ok': ok, 'archive': arc, 'restoredTo': os.path.relpath(dst, REPO),
             'sha256Equal': rsha == ver['sha256'], 'bytesEqual': rs.st_size == ver['bytes'], 'integrityCheck': ic[:3],
             'rowCounts': n1, 'mode': oct(rs.st_mode & 0o7777), 'mtimeEqualSeconds': rs.st_mtime_ns // 10 ** 9 == ver['mtime_ns'] // 10 ** 9,
             'consumer': {'reader': 'src/growth140-vgt-s8m/store.ts Store(readOnly) via ' + CONSUMER, 'digestFile': (dig or {}).get('file'),
                          'computed': cons, 'equal': cons_ok}})
        for s in ('', '-wal', '-shm'):
            if os.path.exists(dst + s):
                os.unlink(dst + s)
        if not ok:
            print('restore test FAILED: stopping', flush=True)
            sys.exit(2)
    # 7. remove only the verified original
    op = openers([src, src + '-wal', src + '-shm', os.path.join(os.path.dirname(src), 'job.lock')])
    if ident(src) != (j['bytes'], j['mtime_ns'], j['ctime_ns'], j['inode']) or op or not os.path.exists(zst) \
            or sha256(zst) != ver['zstSha256']:
        act({'event': 'z-skip', 'ok': False, 'archive': arc, 'reason': f'pre-removal re-check failed (open {op[:3]})'})
        continue
    f0 = free()
    alloc = os.lstat(src).st_blocks * 512
    os.unlink(src)
    dfd = os.open(os.path.dirname(src), os.O_RDONLY)
    os.fsync(dfd)
    os.close(dfd)
    f1 = free()
    done += 1
    act({'event': 'z-removed', 'ok': True, 'archive': arc, 'allocatedFreed': alloc, 'statvfsGain': f1 - f0,
         'freeAfter': f1, 'zstKept': arc + '.zst',
         'restore': f'test ! -e {arc} && zstd -d {arc}.zst -o {arc} && sha256sum {arc}  # must be {ver["sha256"]}'})
act({'event': 'z-group-end', 'ok': True, 'archive': None, 'removed': done, 'freeBefore': free_group0, 'freeAfter': free(),
     'gain': free() - free_group0, 'seconds': round(time.time() - t_group, 1)})
