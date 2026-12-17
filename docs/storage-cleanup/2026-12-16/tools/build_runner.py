#!/usr/bin/env python3
"""Storage Maintenance 02: install the immutable runner snapshot <state>/runner/<digest16>/ (files 0444, dir 0555)
from the task's tools and the engine, and print its RUNNER.json. An existing snapshot is verified, never overwritten.
  python3 -I build_runner.py <worktree> <state dir>"""
import hashlib, json, os, shutil, sys
W, ST = sys.argv[1], sys.argv[2]
T = os.path.join(W, 'docs/storage-cleanup/2026-12-16/tools')
FILES = [('storage_maintenance.py', os.path.join(W, 'tools/storage/storage_maintenance.py')),
         ('plan.py', os.path.join(T, 'plan.py')), ('cleanup_stages.py', os.path.join(T, 'cleanup_stages.py')),
         ('measure.sh', os.path.join(T, 'measure.sh')),
         ('reader/consumer-digest.ts', os.path.join(T, 'consumer-digest.ts')),
         ('reader/store.ts', os.path.join(T, 'reader-store-staged-stop.ts'))]
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
files = {rel: sha(src) for rel, src in FILES}
d = hashlib.sha256(''.join(f'{k}\0{v}\n' for k, v in sorted(files.items())).encode()).hexdigest()
target = os.path.join(ST, 'runner', d[:16])
meta = {'digest': d, 'dir': target, 'files': files}
if os.path.exists(target):
    if {k: sha(os.path.join(target, k)) for k in files} != files:
        sys.exit(f'{target} exists and does not verify')
else:
    tmp = target + f'.tmp-{os.getpid()}'
    os.makedirs(os.path.join(tmp, 'reader'))
    for rel, src in FILES:
        shutil.copyfile(src, os.path.join(tmp, rel))
        os.chmod(os.path.join(tmp, rel), 0o444)
    with open(os.path.join(tmp, 'RUNNER.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    os.chmod(os.path.join(tmp, 'RUNNER.json'), 0o444)
    os.chmod(os.path.join(tmp, 'reader'), 0o555)
    os.rename(tmp, target)
    os.chmod(target, 0o555)
print(json.dumps(meta, indent=1))
