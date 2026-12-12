#!/usr/bin/env python3
"""MSD1-SD04 dataset close (PROTOCOL.md 1.0.0 §12, PROTOCOL-1.1.0.md §6): after a training door's last GPU use (D19 after
C19 round C, D21 after C21 round C, D23 after C23 round C, D24 after C24 round C) the superset datasets still in
cache/datasets/<door>/ (campaign jobs drop their own with --drop-datasets; leftovers are earlier pilot/timing datasets)
are removed, each file's sha256 and bytes appended first to storage/DATASET_ACTIONS.jsonl (action
remove-after-last-use). Refuses a file an open process holds (lsof). Idempotent: an empty or absent directory is a no-op.
Every dataset is reproducible from SD03's pinned prefix files (PROTOCOL-1.1.0.md §6).

  python3 -I tools/multi-security-d1-pool/sd04/dataset_close.py --repo <repo> --door D19 --cutoff C19
"""
import hashlib, json, os, subprocess, sys, time

argv = sys.argv[1:]
opt = lambda k: argv[argv.index(k) + 1] if k in argv else None
repo, door, cutoff = opt('--repo'), opt('--door'), opt('--cutoff')
if not repo or door not in ('D19', 'D21', 'D23', 'D24') or cutoff not in ('C19', 'C21', 'C23', 'C24'):
    sys.exit('--repo <repo> --door D19|D21|D23|D24 --cutoff C19|C21|C23|C24')
os.chdir(os.path.realpath(repo))
S = 'research/multi-security-d1-pool/security-discovery04'
d = f'{S}/cache/datasets/{door}'
log = f'{S}/storage/DATASET_ACTIONS.jsonl'


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


files = sorted(os.path.join(d, x) for x in os.listdir(d)) if os.path.isdir(d) else []
files = [f for f in files if os.path.isfile(f)]
if not files:
    print(f'dataset close {door}: nothing to remove')
    sys.exit(0)
held = subprocess.run(['lsof', '-t', '--', *files], capture_output=True, text=True).stdout.strip()
if held:
    sys.exit(f'dataset close {door}: files held by pid(s) {held.split()} — refusing')
t = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
rows = [{'t': t, 'action': 'remove-after-last-use', 'cutoff': cutoff, 'door': door, 'file': f, 'bytes': os.path.getsize(f),
         'sha256': sha256(f)} for f in files]
os.makedirs(os.path.dirname(log), exist_ok=True)
with open(log, 'a') as out:
    for r in rows:
        out.write(json.dumps(r) + '\n')
    out.flush()
    os.fsync(out.fileno())
for f in files:
    os.unlink(f)
print(f'dataset close {door}: removed {len(files)} files, {sum(r["bytes"] for r in rows)} bytes (logged in {log})')
