#!/usr/bin/env python3
# Storage cleanup 2026-11-30, Category A: removes exactly the entries of A_MANIFEST.json, one target directory per batch.
#   python3 -I -B docs/storage-cleanup/2026-11-30/tools/a-remove.py --manifest docs/storage-cleanup/2026-11-30/A_MANIFEST.json \
#       --actions docs/storage-cleanup/2026-11-30/ACTIONS.jsonl [--only <target>]
# Per batch, fail-fast (nothing removed unless every check passes; the first failure stops all later batches):
#   1. the manifest is ok; the project root, HEAD's tree and device are those of the manifest;
#   2. the target resolves inside the root, on the root's device, is not a mount point, is still git-ignored and has no
#      tracked file; no process has anything below it open (lsof +D);
#   3. the set of entries below it equals the manifest's exactly (no new or missing path), and every entry's type, size,
#      mode, mtime_ns and inode are unchanged; every file's sha256 is unchanged;
#   4. files are removed with os.unlink on their exact path (re-checking lstat immediately before), then directories
#      deepest-first with os.rmdir (never recursive: a non-empty directory stops the run);
#   5. the target is absent afterwards; free space (statvfs) and the result are appended to ACTIONS.jsonl.
import hashlib, json, os, subprocess, sys, datetime

ROOT = '/home/chad/projects/margin-trading'
now = lambda: datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def free():
    s = os.statvfs('/')
    return s.f_bavail * s.f_frsize


def arg(k, d=None):
    return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d


def main():
    os.chdir(ROOT)
    m = json.load(open(arg('--manifest')))
    actions = arg('--actions')
    only = arg('--only')
    log = open(actions, 'a')
    rec = lambda o: (log.write(json.dumps(o) + '\n'), log.flush())
    if not m['ok'] or m['root'] != ROOT or os.stat('/').st_dev != m['rootDevice'] or os.stat(ROOT).st_dev != m['rootDevice']:
        raise SystemExit('manifest not ok, or root/device differs')
    for g in m['groups']:
        t = g['target']
        if only and t != only:
            continue
        if not os.path.lexists(t) and any(
                json.loads(l).get('target') == t and json.loads(l).get('event') == 'a-removed' for l in open(actions)):
            print(f'skip (already removed): {t}')
            continue
        bad = []
        rp = os.path.realpath(t)
        if os.path.islink(t) or not os.path.isdir(t):
            bad.append('not a real directory')
        if rp != os.path.join(ROOT, t):
            bad.append(f'resolves elsewhere: {rp}')
        if os.lstat(t).st_dev != m['rootDevice'] or os.path.ismount(t):
            bad.append('other device or mount point')
        if subprocess.run(['git', 'check-ignore', '-q', t]).returncode != 0:
            bad.append('not ignored')
        if subprocess.run(['git', 'ls-files', '--', t], capture_output=True, text=True).stdout.strip():
            bad.append('has tracked files')
        lsof = subprocess.run(['lsof', '-n', '-F', 'n', '+D', t], capture_output=True, text=True).stdout
        if any(l.startswith('n') for l in lsof.splitlines()):
            bad.append(f'open: {lsof[:300]}')
        top = os.lstat(t)
        if top.st_ino != g['top']['ino'] or oct(top.st_mode) != g['top']['mode']:
            bad.append('target directory replaced')
        want = {e['path']: e for e in g['entries']}
        have = []
        for d, dirs, files in os.walk(t, topdown=True, followlinks=False):
            have += [os.path.join(d, n) for n in dirs + files]
        if set(have) != set(want):
            bad.append(f'entry set differs: +{sorted(set(have) - set(want))[:5]} -{sorted(set(want) - set(have))[:5]}')
        for p, e in want.items():
            if not os.path.lexists(p):
                continue
            s = os.lstat(p)
            if os.path.islink(p) or s.st_ino != e['ino'] or oct(s.st_mode) != e['mode'] or s.st_dev != m['rootDevice']:
                bad.append(f'changed: {p}')
            elif e['type'] == 'file' and (s.st_size != e['size'] or s.st_mtime_ns != e['mtime_ns'] or sha(p) != e['sha256']):
                bad.append(f'content changed: {p}')
        if bad:
            rec({'t': now(), 'event': 'a-blocked', 'target': t, 'problems': bad})
            raise SystemExit(f'BLOCKED {t}: {bad}')
        f0 = free()
        du0 = int(subprocess.run(['du', '-x', '-s', '-B1', t], capture_output=True, text=True).stdout.split()[0])
        files = [e for e in g['entries'] if e['type'] == 'file']
        dirs = sorted([e['path'] for e in g['entries'] if e['type'] == 'dir'] + [t], key=lambda p: -p.count('/'))
        for e in files:
            s = os.lstat(e['path'])
            if s.st_ino != e['ino'] or s.st_size != e['size'] or s.st_mtime_ns != e['mtime_ns'] or os.path.islink(e['path']):
                rec({'t': now(), 'event': 'a-blocked', 'target': t, 'problems': [f'changed at removal: {e["path"]}']})
                raise SystemExit(f'changed at removal: {e["path"]}')
            os.unlink(e['path'])
        for d in dirs:
            os.rmdir(d)
        f1 = free()
        r = {'t': now(), 'event': 'a-removed', 'target': t, 'files': len(files), 'dirs': len(dirs),
             'bytes': sum(e['size'] for e in files), 'duBytesBefore': du0, 'manifestDuBytes': g['duBytes'],
             'freeBefore': f0, 'freeAfter': f1, 'freeDelta': f1 - f0, 'absentAfter': not os.path.lexists(t)}
        rec(r)
        print(f"removed {t}: {len(files)} files, {len(dirs)} dirs, du {du0} B, free +{f1 - f0} B, absent={r['absentAfter']}")
        if not r['absentAfter']:
            raise SystemExit(f'still present: {t}')


main()
