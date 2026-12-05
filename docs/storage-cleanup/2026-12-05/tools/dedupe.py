#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): remove VERIFIED duplicates (group D1) — one file at a time, exact paths only.

  python3 -I dedupe.py --repo <repo> --manifest <DRY_RUN_MANIFEST.json> --group D1 --actions <ACTIONS.jsonl>

For each duplicate (a read-only scratch restore of a compressed archive):
  1. re-check: size, mtime_ns, ctime_ns, inode as in the dry run; nlink 1; not a symlink; not tracked; no sidecar; no
     process has it open (lsof); the retained copy's original path still holds no restored file;
  2. the duplicate's sha256 equals the manifest's sha256 of the pre-compression original (bytes equal too);
  3. the RETAINED copy (.zst): bytes and sha256 equal the manifest's zstBytes / zstSha256; zstd -t; a streamed
     decompression hashes to the same sha256 and byte count (so the retained copy reproduces the duplicate exactly);
  4. re-check 1 again, then unlink ONLY the duplicate; record d-removed with the statvfs gain and the restore command.
"""
import hashlib, json, os, subprocess, sys, time

a = sys.argv[1:]
opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
REPO = os.path.realpath(opt('--repo'))
os.chdir(REPO)
M = json.load(open(opt('--manifest')))
G = opt('--group')
ACT = opt('--actions')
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
    r = subprocess.run(['lsof', '-n', '-w', '-F', 'pn'] + paths, capture_output=True, text=True) if paths else None
    return [l for l in r.stdout.splitlines() if l.startswith('n')] if r else []


def recheck(e):
    f = e['duplicate']
    s = os.lstat(f)
    why = []
    if (s.st_size, s.st_mtime_ns, s.st_ctime_ns, s.st_ino) != (e['bytes'], e['mtime_ns'], e['ctime_ns'], e['inode']):
        why.append('changed since the dry run')
    if os.path.islink(f) or s.st_nlink != 1:
        why.append('link')
    if subprocess.run(['git', 'ls-files', '--error-unmatch', f], capture_output=True).returncode == 0:
        why.append('tracked')
    if any(os.path.exists(f + x) for x in ('-wal', '-shm', '-journal')):
        why.append('sidecar')
    op = openers([f])
    if op:
        why.append(f'open {op[:3]}')
    if os.path.exists(e['retained'][:-len('.zst')]):
        why.append('the retained copy\'s original path holds a file')
    return why


g = next(x for x in M['groups'] if x['id'] == G)
f_group = free()
for e in g['entries']:
    f = e['duplicate']
    if not os.path.exists(f):
        print(f'{f}: absent (already removed?)', flush=True)
        continue
    if not e['proceed']:
        act({'event': 'd-skip', 'ok': False, 'duplicate': f, 'reason': e['problems']})
        continue
    t0 = time.time()
    why = recheck(e)
    if why:
        act({'event': 'd-skip', 'ok': False, 'duplicate': f, 'reason': why})
        continue
    x = e['retainedExpected']
    dsha = sha256(f)
    zsha = sha256(e['retained'])
    zbytes = os.path.getsize(e['retained'])
    t_ok = subprocess.run(['zstd', '-t', '-q', e['retained']]).returncode == 0
    rsha, rn, rc = stream_sha(['zstd', '-dc', '-q', e['retained']])
    checks = {'duplicateSha256EqualsManifest': dsha == x['sha256'], 'duplicateBytesEqualManifest': e['bytes'] == x['bytes'],
              'retainedSha256EqualsManifest': zsha == x['zstSha256'], 'retainedBytesEqualManifest': zbytes == x['zstBytes'],
              'retainedZstdTest': t_ok, 'retainedDecompressesToDuplicate': rc == 0 and rsha == dsha and rn == e['bytes']}
    rec = {'duplicate': f, 'retained': e['retained'], 'sha256': dsha, 'bytes': e['bytes'], 'retainedSha256': zsha,
           'retainedBytes': zbytes, 'checks': checks, 'seconds': round(time.time() - t0, 1)}
    if not all(checks.values()):
        act({'event': 'd-skip', 'ok': False, **rec, 'reason': 'verification failed'})
        continue
    act({'event': 'd-verified', 'ok': True, **rec})
    why = recheck(e)
    if why:
        act({'event': 'd-skip', 'ok': False, 'duplicate': f, 'reason': ['pre-removal re-check'] + why})
        continue
    f0 = free()
    alloc = os.lstat(f).st_blocks * 512
    os.unlink(f)
    dfd = os.open(os.path.dirname(f), os.O_RDONLY)
    os.fsync(dfd)
    os.close(dfd)
    act({'event': 'd-removed', 'ok': True, 'duplicate': f, 'allocatedFreed': alloc, 'statvfsGain': free() - f0,
         'freeAfter': free(), 'restore': f'zstd -d {e["retained"]} -o {f} && chmod 0444 {f} && sha256sum {f}  # must be {dsha} '
                                         f'(or, on branch research/d1-downside-protection: python3 -I tools/gpu-phase10/restore-archives.py '
                                         f'{os.path.basename(f)[:-7]})'})
act({'event': 'd-group-end', 'ok': True, 'freeBefore': f_group, 'freeAfter': free(), 'gain': free() - f_group})
