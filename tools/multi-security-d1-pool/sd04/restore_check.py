#!/usr/bin/env python3
"""MSD1-SD04 independent archive restore check (read-only; no evaluation; brief AM4 §5 "verify ... archive restore").

  python3 -I -B tools/multi-security-d1-pool/sd04/restore_check.py <repo> [--all]

From security-discovery04/storage/JOB_ACTIONS.jsonl (jobzstd_sd04.py's restoration manifest): the zstd actions are grouped by
job prefix (sd04-<cutoff>-<round>- for campaign rounds; one group per other job); per group the FIRST and the LAST archive
(--all: every archive) is checked: the .zst file exists with the recorded zstSha256 and zstBytes, the original archive is
absent (compressed at close), and a STREAMED decompression (zstd -dc, nothing written to disk) hashes to the recorded
original sha256 and byte count. Prints one line per archive and a summary; exit 0 only if every checked archive restores.
"""
import hashlib, json, os, re, subprocess, sys

argv = sys.argv[1:]
if not argv:
    sys.exit(__doc__)
repo = os.path.realpath(argv[0])
check_all = '--all' in argv
log = os.path.join(repo, 'research/multi-security-d1-pool/security-discovery04/storage/JOB_ACTIONS.jsonl')
rows = [json.loads(l) for l in open(log, encoding='utf-8') if l.strip()]
acts = [r for r in rows if r.get('action') == 'zstd']


def group(job):
    m = re.match(r'^(sd04-C\d\d-[ABC]-)', job)
    return m.group(1) if m else job


groups = {}
for r in acts:
    groups.setdefault(group(r['job']), []).append(r)


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


def restore_sha(zst):
    p = subprocess.Popen(['zstd', '-dc', '--', zst], stdout=subprocess.PIPE)
    h, n = hashlib.sha256(), 0
    for b in iter(lambda: p.stdout.read(1 << 22), b''):
        h.update(b)
        n += len(b)
    rc = p.wait()
    return h.hexdigest(), n, rc


checked = failed = 0
for g, rs in sorted(groups.items()):
    pick = rs if check_all else ([rs[0]] if len(rs) == 1 else [rs[0], rs[-1]])
    for r in pick:
        zst = os.path.join(repo, r['zst'])
        orig = os.path.join(repo, r['archive'])
        problems = []
        if not os.path.isfile(zst):
            problems.append('zst missing')
        else:
            if os.path.getsize(zst) != r['zstBytes']:
                problems.append('zst bytes differ')
            if sha_file(zst) != r['zstSha256']:
                problems.append('zst sha256 differs')
            sha, n, rc = restore_sha(zst)
            if rc != 0:
                problems.append(f'zstd exit {rc}')
            if sha != r['sha256'] or n != r['bytes']:
                problems.append(f'restored {sha[:16]}… {n} B vs recorded {r["sha256"][:16]}… {r["bytes"]} B')
        if os.path.exists(orig):
            problems.append('original archive still present')
        checked += 1
        failed += bool(problems)
        print(f'{"OK  " if not problems else "FAIL"} {g:<18} {r["job"]:<44} {r["bytes"]:>12} B → {r["zstBytes"]:>11} B  {r["sha256"][:16]}…  {"; ".join(problems)}')

print(f'restore check: {checked - failed}/{checked} archives restore to their recorded sha256 and size '
      f'({len(groups)} groups, {len(acts)} archives in the manifest; {"all" if check_all else "first and last per group"})')
sys.exit(0 if failed == 0 and checked > 0 else 1)
