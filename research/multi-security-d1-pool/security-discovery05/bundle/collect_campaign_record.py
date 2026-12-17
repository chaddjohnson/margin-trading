"""Copy the campaign msd1-sd05 records (state outside Git) into the study's detached delivery evidence.

Read-only on the campaign root; writes only under <out>. Every copied file is listed with bytes and sha256.
"""
import hashlib, json, os, shutil, sys

root, out = sys.argv[1], sys.argv[2]
TOP = ('status.json', 'events.jsonl', 'identity.json', 'manifest.json', 'budget.witness.json', 'notifications.jsonl',
       'supervisor.log.txt', 'heartbeat.json', 'terminal.json', 'handoff-pending.json', 'handoff.json',
       'budget.jsonl', 'handoff-deliveries.jsonl')
os.makedirs(out, exist_ok=False)
rows = []


def take(src, rel):
    dst = os.path.join(out, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)
    os.chmod(dst, 0o644)
    with open(dst, 'rb') as f:
        b = f.read()
    rows.append((rel, len(b), hashlib.sha256(b).hexdigest()))


for n in TOP:
    if os.path.isfile(os.path.join(root, n)):
        take(os.path.join(root, n), n)
for dp, dns, fns in os.walk(os.path.join(root, 'stages')):
    dns.sort()
    for n in sorted(fns):
        src = os.path.join(dp, n)
        take(src, os.path.relpath(src, root))
ob = os.path.join(root, 'outbox')
if os.path.isdir(ob):
    for dp, dns, fns in os.walk(ob):
        dns.sort()
        for n in sorted(fns):
            src = os.path.join(dp, n)
            take(src, os.path.relpath(src, root))
rows.sort()
with open(os.path.join(out, 'INDEX.tsv'), 'w') as f:
    f.write('path\tbytes\tsha256\n')
    for r in rows:
        f.write(f'{r[0]}\t{r[1]}\t{r[2]}\n')
print(json.dumps({'files': len(rows), 'bytes': sum(r[1] for r in rows)}))
