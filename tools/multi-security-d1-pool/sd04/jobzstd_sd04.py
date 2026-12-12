#!/usr/bin/env python3
"""MSD1-SD04 compress-at-close (a copy of tools/multi-security-d1-pool/sd03/jobzstd_sd03.py with the SD04 root; archive_digest.ts copied beside it) (docs/research/STORAGE_POLICY.md §5): lossless zstd of COMPLETED, inactive A04D job archives
(research/multi-security-d1-pool/assignment04d/cache/jobs/<job>/archive.sqlite) whose sealed record exists — A01's
tools/multi-security-d1-pool/jobzstd.py procedure with A04's roots, an atomic no-overwrite publication and a project-reader
check:

  python3 -I tools/multi-security-d1-pool/a04d/jobzstd_a04d.py compress --repo <repo> --prefix <job prefix> \
      --actions research/multi-security-d1-pool/assignment04d/storage/JOB_ACTIONS.jsonl --scratch <dir under .cache>

Per archive: results/jobs/<job>/complete.json exists; no process holds it (lsof); -wal/-shm/-journal absent or empty;
PRAGMA quick_check through a read-only immutable URI; the consumer digest with the project's own Store reader
(archive_digest.ts); ONE streaming read gives the original's sha256 and bytes while zstd -3 -T8 writes <archive>.zst.partial;
zstd -t; a STREAMED decompression must hash to the same sha256 and byte count; the .partial is published with link(2) as
<archive>.zst (never over an existing file) and unlinked; the source is re-checked unchanged; only then is the original
removed. The first archive of each call (one per batch) is also restored in full into the scratch directory: sha256,
bytes, PRAGMA integrity_check and the Store consumer digest must equal the original's; the restore is then removed. Every
action is appended to the actions log (the restoration manifest). Restartable: an archive whose .zst exists and whose
original is gone is skipped. Restore: test ! -e <archive> && zstd -d -o <archive> <archive>.zst
"""
import glob, hashlib, json, os, sqlite3, subprocess, sys, time

argv = sys.argv[1:]
cmd = argv[0] if argv else ''
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
HERE = os.path.dirname(os.path.realpath(__file__))
REPO = os.path.realpath(opt('--repo', '.'))
A03 = 'research/multi-security-d1-pool/security-discovery04'  # (the SD04 root; the variable name is kept from the copied tool)
os.chdir(REPO)
NODE = ['node', '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


def held(p):
    r = subprocess.run(['lsof', '-n', '-w', '-F', 'n', p], capture_output=True, text=True)
    return any(l.startswith('n') for l in r.stdout.splitlines())


def digest(p):
    env = dict(os.environ, GPU_POLICY_PURPOSE='diagnostic')
    r = subprocess.run(NODE + [os.path.join(HERE, 'archive_digest.ts'), p], capture_output=True, text=True, env=env)
    if r.returncode != 0:
        sys.exit(f'{p}: consumer digest failed: {r.stderr[-400:]}')
    return json.loads(r.stdout.strip().splitlines()[-1])


def quick(p, pragma='quick_check'):
    con = sqlite3.connect(f'file:{p}?mode=ro&immutable=1', uri=True)
    ok = con.execute(f'PRAGMA {pragma}').fetchone()[0]
    rows = {t: con.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0] for (t,) in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    con.close()
    return ok, rows


def stamp(p):
    s = os.stat(p)
    return (s.st_size, s.st_mtime_ns, s.st_ino)


def compress():
    prefix, actions, scratch = opt('--prefix'), opt('--actions'), opt('--scratch')
    if not prefix or not actions or not scratch:
        sys.exit('compress --prefix <job prefix> --actions <jsonl> --scratch <dir>')
    os.makedirs(scratch, exist_ok=True)
    os.makedirs(os.path.dirname(actions), exist_ok=True)
    done = 0
    for archive in sorted(glob.glob(f'{A03}/cache/jobs/{prefix}*/archive.sqlite')):
        job = archive.split('/')[-2]
        if not os.path.exists(f'{A03}/results/jobs/{job}/complete.json'):
            sys.exit(f'{job}: not complete (no results/jobs/{job}/complete.json) — refusing')
        if held(archive):
            sys.exit(f'{archive}: held by a process — refusing')
        for side in (archive + '-wal', archive + '-shm', archive + '-journal'):
            if os.path.exists(side) and os.path.getsize(side) > 0:
                sys.exit(f'{side}: a non-empty sidecar — refusing')
        zst, partial = archive + '.zst', archive + '.zst.partial'
        if os.path.exists(zst):
            sys.exit(f'{zst} exists beside its original — refusing (inspect by hand)')
        t0 = time.time()
        before = stamp(archive)
        ok, rows = quick(archive)
        if ok != 'ok':
            sys.exit(f'{job}: quick_check {ok}')
        ref = digest(archive)
        if os.path.exists(partial):
            os.remove(partial)
        size, h = 0, hashlib.sha256()
        p = subprocess.Popen(['zstd', '-q', '-3', '-T8', '-o', partial], stdin=subprocess.PIPE)
        with open(archive, 'rb') as f:
            for b in iter(lambda: f.read(1 << 22), b''):
                h.update(b)
                size += len(b)
                p.stdin.write(b)
        p.stdin.close()
        if p.wait() != 0:
            sys.exit(f'{archive}: zstd failed')
        orig = h.hexdigest()
        if size != before[0] or subprocess.run(['zstd', '-q', '-t', partial]).returncode != 0:
            sys.exit(f'{partial}: size changed or zstd -t failed')
        d = subprocess.Popen(['zstd', '-q', '-dc', partial], stdout=subprocess.PIPE)
        sh, sb = hashlib.sha256(), 0
        for b in iter(lambda: d.stdout.read(1 << 22), b''):
            sh.update(b)
            sb += len(b)
        if d.wait() != 0 or sh.hexdigest() != orig or sb != size:
            sys.exit(f'{job}: streamed decompression differs ({sh.hexdigest()[:12]} vs {orig[:12]}, {sb} vs {size})')
        restore = None
        if done == 0:
            restored = os.path.join(scratch, f'{job}.restored.sqlite')
            if os.path.exists(restored):
                os.remove(restored)
            if subprocess.run(['zstd', '-q', '-d', '-o', restored, partial]).returncode != 0:
                sys.exit(f'{job}: restore failed')
            rok, rrows = quick(restored, 'integrity_check')
            rdig = digest(restored)
            rsha, rbytes = sha256(restored), os.path.getsize(restored)
            os.remove(restored)
            if rsha != orig or rbytes != size or rok != 'ok' or rrows != rows or rdig != ref:
                sys.exit(f'{job}: the restore test failed (sha {rsha == orig}, bytes {rbytes == size}, integrity {rok}, rows {rrows == rows}, digest {rdig == ref})')
            restore = {'integrityCheck': rok, 'rowsEqual': True, 'consumerDigestEqual': True, 'sha256Equal': True}
        os.link(partial, zst)  # atomic, never over an existing file
        os.remove(partial)
        if stamp(archive) != before or held(archive):
            sys.exit(f'{archive}: changed or opened during compression — the .zst is kept, the original NOT removed')
        zsha = sha256(zst)
        os.remove(archive)
        for side in (archive + '-wal', archive + '-shm'):  # orphaned sidecars of the removed original (the reader's -shm)
            if os.path.exists(side) and not held(side) and not (side.endswith('-wal') and os.path.getsize(side) > 0):
                os.remove(side)
        rec = {'t': now(), 'action': 'zstd', 'job': job, 'archive': archive, 'bytes': size, 'sha256': orig, 'zst': zst,
               'zstBytes': os.path.getsize(zst), 'zstSha256': zsha, 'rows': rows, 'quickCheck': ok, 'consumerDigest': ref,
               'restoreTest': restore, 'seconds': round(time.time() - t0, 1),
               'restore': f'test ! -e {archive} && zstd -d -o {archive} {zst}'}
        with open(actions, 'a') as f:
            f.write(json.dumps(rec) + '\n')
        print(f"{job}: {size / 1e6:.1f} MB → {rec['zstBytes'] / 1e6:.1f} MB, verified{' (restore-tested)' if restore else ''}, original removed")
        done += 1
    print(f'{done} archive(s) preserved for prefix {prefix}')


if cmd == 'compress':
    compress()
else:
    sys.exit(__doc__)
