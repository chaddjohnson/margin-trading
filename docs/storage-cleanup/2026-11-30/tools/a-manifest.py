#!/usr/bin/env python3
# Storage cleanup 2026-11-30, Category A: writes the dry-run manifest of the exact removal targets (read-only on them).
#   python3 -I -B docs/storage-cleanup/2026-11-30/tools/a-manifest.py --out docs/storage-cleanup/2026-11-30/A_MANIFEST.json
# For every target directory and every entry below it: lstat (type, size, allocated bytes, mode, mtime_ns, inode, links),
# sha256 of every regular file, and these checks (any failure -> exit 1, manifest marked "ok": false):
#   - the resolved path is inside the verified project root and on the root's device (the filesystem mounted at /);
#   - no symlink, no hard link (nlink 1), no mount point, nothing but regular files and directories;
#   - nothing tracked by Git below the target, and the target is git-ignored;
#   - no process has anything below the target open (lsof +D);
#   - no tracked file quotes the sha256 (full, or its first 12 hex digits) of any target file;
#   - every tracked file that names the target path is listed (references, for the report).
import hashlib, json, os, subprocess, sys, datetime

ROOT = '/home/chad/projects/margin-trading'
TARGETS = [
    'research/gpu-phase5/cache/strategy-lab-scratch',
    'research/gpu-phase7/cache/strategy-lab-scratch',
    'research/gpu-phase8/cache/strategy-lab-scratch',
    'research/gpu-phase9/cache/strategy-lab-scratch',
    'research/vg-l0-risk-envelope-pilot/cache/strategy-lab-scratch',
    'research/vg-l0-risk-envelope-stage-b/cache/strategy-lab-scratch',
    'research/vg-l0-n-successor/cache/strategy-lab-scratch',
    'research/tsla-d1-growth/cache/strategy-lab-scratch',
    'research/gdx-d1-growth/cache/strategy-lab-scratch',
    'research/msft-d1-growth/cache/strategy-lab-scratch',
    '.cache/storage-cleanup-2026-11-21/scratch/sl-dist-pre',
    '.cache/storage-cleanup-2026-11-21/scratch/sl-dist-post',
]
now = lambda: datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def git(*a, check=True):
    r = subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True)
    if check and r.returncode not in (0, 1):
        raise SystemExit(f'git {a} failed: {r.stderr}')
    return r


def main():
    out = sys.argv[sys.argv.index('--out') + 1]
    os.chdir(ROOT)
    assert os.path.realpath(os.getcwd()) == ROOT
    assert git('rev-parse', '--show-toplevel').stdout.strip() == ROOT
    root_dev = os.stat('/').st_dev
    assert os.stat(ROOT).st_dev == root_dev, 'project root is not on the / filesystem'
    problems, groups, all_hashes = [], [], {}
    for t in TARGETS:
        g = {'target': t, 'entries': [], 'files': 0, 'dirs': 0, 'bytes': 0, 'allocated': 0, 'checks': {}}
        st = os.lstat(t)
        rp = os.path.realpath(t)
        g['checks']['isDirNotSymlink'] = os.path.isdir(t) and not os.path.islink(t)
        g['checks']['insideRoot'] = rp.startswith(ROOT + '/') and rp == os.path.join(ROOT, t)
        g['checks']['sameDevice'] = st.st_dev == root_dev
        g['checks']['notMountPoint'] = not os.path.ismount(t)
        g['checks']['tracked'] = git('ls-files', '--', t).stdout.splitlines()
        g['checks']['ignored'] = git('check-ignore', '-q', t).returncode == 0
        lsof = subprocess.run(['lsof', '-n', '-F', 'pn', '+D', t], capture_output=True, text=True)
        g['checks']['openBy'] = [l for l in lsof.stdout.splitlines() if l.startswith('n')]
        for d, dirs, files in os.walk(t, topdown=True, followlinks=False):
            for name in sorted(dirs) + sorted(files):
                p = os.path.join(d, name)
                s = os.lstat(p)
                e = {'path': p, 'mode': oct(s.st_mode), 'mtime_ns': s.st_mtime_ns, 'ino': s.st_ino, 'nlink': s.st_nlink}
                if os.path.islink(p):
                    problems.append(f'symlink {p}')
                    e['type'] = 'symlink'
                elif os.path.isdir(p):
                    e['type'] = 'dir'
                    g['dirs'] += 1
                elif os.path.isfile(p):
                    e.update(type='file', size=s.st_size, allocated=s.st_blocks * 512, sha256=sha(p))
                    g['files'] += 1
                    g['bytes'] += s.st_size
                    g['allocated'] += s.st_blocks * 512
                    all_hashes.setdefault(e['sha256'], []).append(p)
                    if s.st_nlink != 1:
                        problems.append(f'hard link {p}')
                else:
                    problems.append(f'not a regular file or directory {p}')
                    e['type'] = 'other'
                if s.st_dev != root_dev:
                    problems.append(f'other device {p}')
                g['entries'].append(e)
        top = os.lstat(t)
        g['allocated'] += top.st_blocks * 512  # the target directory itself
        g['dirs'] += 1
        g['top'] = {'mode': oct(top.st_mode), 'mtime_ns': top.st_mtime_ns, 'ino': top.st_ino}
        g['duBytes'] = int(subprocess.run(['du', '-x', '-s', '-B1', t], capture_output=True, text=True).stdout.split()[0])
        refs = git('grep', '-l', '-F', t, 'HEAD', '--').stdout.splitlines()
        g['referencedBy'] = [r.split(':', 1)[1] for r in refs]
        c = g['checks']
        if not (c['isDirNotSymlink'] and c['insideRoot'] and c['sameDevice'] and c['notMountPoint'] and c['ignored']):
            problems.append(f'target check failed {t}: {c}')
        if c['tracked'] or c['openBy']:
            problems.append(f'tracked or open {t}: {c["tracked"]} {c["openBy"]}')
        groups.append(g)
    # sha256 pins in tracked files (full hash or its 12-hex prefix)
    pats = sorted({h for h in all_hashes} | {h[:12] for h in all_hashes})
    pf = os.path.join(os.path.dirname(os.path.abspath(out)), '.a-hash-patterns.txt')
    with open(pf, 'w') as f:
        f.write('\n'.join(pats) + '\n')
    hits = git('grep', '-n', '-F', '-f', pf, 'HEAD', '--').stdout.splitlines()
    os.unlink(pf)
    # A hit is accepted only when it is the 2026-11-21 cleanup's removal record of an earlier, byte-identical scratch
    # build (an entry whose path is a strategy-lab-scratch file it removed): evidence that the build is reproducible,
    # not a pin that needs these files. Any other hit fails the manifest.
    prior = 'docs/storage-cleanup/2026-11-21/DRY_RUN_MANIFEST.json'
    prior_paths = {}
    def collect(o):
        if isinstance(o, dict):
            if isinstance(o.get('sha256'), str) and isinstance(o.get('path'), str):
                prior_paths.setdefault(o['sha256'], set()).add(o['path'])
            for v in o.values():
                collect(v)
        elif isinstance(o, list):
            for v in o:
                collect(v)
    collect(json.loads(git('show', f'HEAD:{prior}').stdout))
    pin_hits, accepted = [], []
    for h in hits:
        f = h.split(':', 2)[1]
        hexes = [x for x in pats if x in h]
        full = [x for x in all_hashes if any(x.startswith(y) for y in hexes)]
        ok = f == prior and full and all(
            prior_paths.get(x) and all('/strategy-lab-scratch/' in p for p in prior_paths[x]) for x in full)
        (accepted if ok else pin_hits).append(h[:300])
    if pin_hits:
        problems.append(f'{len(pin_hits)} tracked line(s) quote a target file hash (inspect hashPins)')
    m = {
        'generatedAt': now(), 'root': ROOT, 'head': git('rev-parse', 'HEAD').stdout.strip(),
        'rootDevice': root_dev, 'targets': TARGETS, 'groups': groups,
        'totals': {k: sum(g[k] for g in groups) for k in ('files', 'dirs', 'bytes', 'allocated', 'duBytes')},
        'hashPins': pin_hits, 'hashHitsAcceptedAsPriorRemovalRecords': accepted,
        'problems': problems, 'ok': not problems,
    }
    with open(out, 'w') as f:
        json.dump(m, f, indent=1)
        f.write('\n')
    print(json.dumps({'ok': m['ok'], 'totals': m['totals'], 'problems': problems[:20], 'hashPins': pin_hits[:20]}, indent=1))
    for g in groups:
        print(f"{g['duBytes']:>10} B du  {g['files']:3d} files  refs={len(g['referencedBy'])}  {g['target']}")
    sys.exit(0 if m['ok'] else 1)


main()
