#!/usr/bin/env python3
"""MSD1-A01: lossless, per-file, restartable zstd preservation of this study's COMPLETED official job archives
(research/multi-security-d1-pool/cache/jobs/<job>/archive.sqlite) after the job's sealed record is committed — P9-MSFT's
storage/tools/jobzstd.py procedure without its MSFT-specific smoke test:

  python3 -I jobzstd.py compress --repo <repo> --prefix <job prefix, e.g. C19-COPX-> --actions <jsonl> --scratch <dir>

Per archive: the job is complete (results/jobs/<job>/complete.json exists); no process holds the file (lsof); one
streaming read gives the original's sha256 while zstd -3 -T8 writes <archive>.zst; zstd -t; the .zst is restored into an
isolated scratch file whose sha256 and bytes must equal the original's; a read-only PRAGMA quick_check of the restored copy;
only then is the original removed. Every action is appended to the actions log (the restoration manifest). Restartable:
an archive whose .zst exists and whose original is gone is skipped; a stale partial .zst is rebuilt.
Restore: zstd -d -o <archive> <archive>.zst   (then sha256 must equal the logged one).
"""
import glob, hashlib, json, os, sqlite3, subprocess, sys, time

argv = sys.argv[1:]
cmd = argv[0] if argv else ''
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
REPO = os.path.realpath(opt('--repo', '.'))
STUDY = 'research/multi-security-d1-pool'
os.chdir(REPO)


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


def held(p):
    r = subprocess.run(['lsof', '-n', '-w', '-F', 'n', p], capture_output=True, text=True)
    return any(l.startswith('n') for l in r.stdout.splitlines())


def compress():
    prefix = opt('--prefix')
    actions = opt('--actions')
    scratch = opt('--scratch')
    if not prefix or not actions or not scratch:
        sys.exit('compress --prefix <job prefix> --actions <jsonl> --scratch <dir>')
    os.makedirs(scratch, exist_ok=True)
    os.makedirs(os.path.dirname(actions), exist_ok=True)
    done = 0
    for archive in sorted(glob.glob(f'{STUDY}/cache/jobs/{prefix}*/archive.sqlite')):
        job = archive.split('/')[-2]
        if not os.path.exists(f'{STUDY}/results/jobs/{job}/complete.json'):
            sys.exit(f'{job}: not complete (no results/jobs/{job}/complete.json) — refusing')
        if held(archive):
            sys.exit(f'{archive}: held by a process — refusing')
        for side in (archive + '-wal', archive + '-shm', archive + '-journal'):
            if os.path.exists(side) and os.path.getsize(side) > 0:
                sys.exit(f'{side}: a non-empty sidecar — refusing')
        zst = archive + '.zst'
        t0 = time.time()
        size = os.path.getsize(archive)
        h = hashlib.sha256()
        p = subprocess.Popen(['zstd', '-q', '-f', '-3', '-T8', '-o', zst], stdin=subprocess.PIPE)
        with open(archive, 'rb') as f:
            for b in iter(lambda: f.read(1 << 22), b''):
                h.update(b)
                p.stdin.write(b)
        p.stdin.close()
        if p.wait() != 0:
            sys.exit(f'{archive}: zstd failed')
        orig = h.hexdigest()
        if subprocess.run(['zstd', '-q', '-t', zst]).returncode != 0:
            sys.exit(f'{zst}: zstd -t failed')
        restored = os.path.join(scratch, f'{job}.restored.sqlite')
        if os.path.exists(restored):
            os.remove(restored)
        if subprocess.run(['zstd', '-q', '-d', '-o', restored, zst]).returncode != 0:
            sys.exit(f'{zst}: restore failed')
        rsha = sha256(restored)
        rbytes = os.path.getsize(restored)
        if rsha != orig or rbytes != size:
            sys.exit(f'{job}: the restored copy differs (sha256 {rsha[:12]} vs {orig[:12]}, bytes {rbytes} vs {size})')
        con = sqlite3.connect(f'file:{restored}?mode=ro&immutable=1', uri=True)
        ok = con.execute('PRAGMA quick_check').fetchone()[0]
        rows = {t: con.execute(f'SELECT count(*) FROM {t}').fetchone()[0] for (t,) in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        con.close()
        os.remove(restored)
        if ok != 'ok':
            sys.exit(f'{job}: quick_check {ok}')
        os.remove(archive)
        rec = {'t': now(), 'action': 'zstd', 'job': job, 'archive': archive, 'bytes': size, 'sha256': orig, 'zst': zst, 'zstBytes': os.path.getsize(zst), 'zstSha256': sha256(zst), 'rows': rows, 'quickCheck': ok, 'seconds': round(time.time() - t0, 1), 'restore': f'zstd -d -o {archive} {zst}'}
        with open(actions, 'a') as f:
            f.write(json.dumps(rec) + '\n')
        print(f"{job}: {size / 1e9:.2f} GB → {rec['zstBytes'] / 1e9:.2f} GB, verified, original removed")
        done += 1
    print(f'{done} archive(s) preserved for prefix {prefix}')


if cmd == 'compress':
    compress()
else:
    sys.exit(__doc__)
