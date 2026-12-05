#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): INVENTORY.md from the measured inventories (pre/post), the ledger and the outside-project
listing. Pure formatting of measured files; it measures nothing itself.

  python3 -I inventory-report.py <maintenance dir>
"""
import csv, json, os, sys

D = sys.argv[1]
G = 2 ** 30
pre = json.load(open(os.path.join(D, 'inventory/inventory-pre.json')))
post = json.load(open(os.path.join(D, 'verify/post/inventory.json')))
led = list(csv.DictReader(open(os.path.join(D, 'LEDGER.csv'))))
out = []
w = out.append
gib = lambda b: f'{b / G:,.2f}'


def df(phase):
    t = open(os.path.join(D, f'verify/{phase}/df-B1.txt')).read().splitlines()
    for l in t:
        if l.rstrip().endswith(' /'):
            f = l.split()
            return int(f[1]), int(f[2]), int(f[3])


s0, u0, a0 = df('pre')
s1, u1, a1 = df('post')
w('# Maintenance 01 — storage inventory (before / after), 2026-12-05\n')
w('Measured, not estimated: allocated bytes (`st_blocks × 512`, the space removal returns) from a full walk of the project')
w('(one device, symlinks never followed; 0 hard links, 0 sparse files), plus `df -B1 /` for the filesystem. GiB = 2^30 B.')
w('Classes: **tracked** = in Git on the checked-out branch; **untracked** = neither tracked nor ignored here (the other')
w('branches\' study folders); **ignored** = Git-ignored caches, archives, data and state.\n')
w('## 1. Filesystem `/` (ext4, /dev/nvme0n1p5)\n')
t0 = [l.split(': ', 1)[1] for l in open(os.path.join(D, 'verify/pre/identity.txt')) if l.startswith('utc:')][0]
t1 = [l.split(': ', 1)[1] for l in open(os.path.join(D, 'verify/post/identity.txt')) if l.startswith('utc:')][0]
w(f'| | Before ({t0.strip()}, pre-checks) | After ({t1.strip()}, post-checks) | Change |')
w('|---|---:|---:|---:|')
w(f'| Used | {u0:,} B = {gib(u0)} GiB | {u1:,} B = {gib(u1)} GiB | {u1 - u0:+,} B |')
w(f'| Available | {a0:,} B = {gib(a0)} GiB | {a1:,} B = {gib(a1)} GiB | {a1 - a0:+,} B = {(a1 - a0) / G:+.2f} GiB |')
w(f'| Project (allocated, all files) | {pre["allocated"]:,} B = {gib(pre["allocated"])} GiB ({pre["files"]:,} files) | '
  f'{post["allocated"]:,} B = {gib(post["allocated"])} GiB ({post["files"]:,} files) | {(post["allocated"] - pre["allocated"]) / G:+.2f} GiB |\n')
w('## 2. Project by Git class\n')
w('| Class | Files before | GiB before | Files after | GiB after |')
w('|---|---:|---:|---:|---:|')
for k in ('ignored', 'untracked', 'tracked'):
    b, a = pre['byClass'].get(k, {}), post['byClass'].get(k, {})
    w(f"| {k} | {b.get('files', 0):,} | {b.get('GiB', 0):,.2f} | {a.get('files', 0):,} | {a.get('GiB', 0):,.2f} |")
w('\n`.git` (history, packs and loose objects) is counted inside "ignored" above: 1.50 GiB, untouched.\n')
w('## 3. Project by artifact type (ignored files)\n')
w('| Type | Files before | GiB before | Files after | GiB after |')
w('|---|---:|---:|---:|---:|')
keys = list(pre['byTypeIgnored'])[:14]
for k in keys:
    b, a = pre['byTypeIgnored'][k], post['byTypeIgnored'].get(k, {'files': 0, 'GiB': 0})
    w(f"| `{k}` | {b['files']:,} | {b['GiB']:,.2f} | {a['files']:,} | {a['GiB']:,.2f} |")
w('\n## 4. Ranked areas (depth 3; before → after)\n')
w('| # | Area | GiB before | GiB after |')
w('|---:|---|---:|---:|')
for i, (k, v) in enumerate(list(pre['byArea3'].items())[:40], 1):
    w(f"| {i} | `{k}` | {v['GiB']:,.2f} | {post['byArea3'].get(k, {'GiB': 0})['GiB']:,.2f} |")
w('\n## 5. Classification and action of every candidate group (the action ledger, `LEDGER.csv`)\n')
w('| ID | Paths | Owner | GiB | Files | Classification | Action | Result | Freed (statvfs) | Net of the kept .zst |')
w('|---|---|---|---:|---:|---|---|---|---:|---:|')
for r in led:
    rec = r.get('actual_reclaimed_bytes_statvfs') or ''
    net = r.get('net_reclaimed_bytes') or ''
    w(f"| {r['id']} | `{r['paths'][:90]}` | {r['owner'][:60]} | {float(r['allocated_GiB']):,.2f} | {r['files']} | {r['classification']} | "
      f"{r['action'][:80]} | {r.get('result') or '—'} | {gib(int(rec)) + ' GiB' if rec else '—'} | {gib(int(net)) + ' GiB' if net else '—'} |")
w('\nThe planning version of this ledger, written before any action, is `LEDGER.plan.csv`; rows are measured from the')
w('pre-action listing. X01 is cross-cutting (its bytes are already inside other rows).\n')
w('## 6. Outside the project on `/` (inventoried read-only; nothing touched)\n')
w('| GiB | Path | Relation | Treatment |')
w('|---:|---|---|---|')
rel = {
    '/srv/ai-trading': ('a separate project (not margin-trading)', 'external/unrelated: not modified'),
    '/home/chad/.local/share/strategy-lab/releases/08b86ccac4d0': ('the live Strategy Lab service release (locked worktree)', 'protected'),
    '/home/chad/.local/share/strategy-lab/releases/15a7b64638df': ('previous Strategy Lab release (locked: "do not prune")', 'owner review only'),
    '/home/chad/.local/share/margin-trading-gpu': ('CUDA toolkit (verifier --rebuild), acceptance pins, Phase 12 evidence, handoffs', 'protected'),
    '/home/chad/.local/share/Trash': ('desktop trash (user files)', 'external: not modified'),
    '/home/chad/.local/share/claude': ('Claude Code versions', 'external'),
    '/home/chad/.cache': ('user caches (browsers, tools)', 'external'),
    '/home/chad/.config': ('user configuration', 'external'),
    '/home/chad/.vscode': ('editor extensions', 'external'),
    '/home/chad/backups': ('backups (incl. Strategy Lab)', 'protected'),
    '/home/chad/.npm': ('npm cache', 'external (no broad package-cache purge)'),
    '/home/chad/.codex': ('another tool\'s data', 'external'),
    '/home/chad/.claude': ('Claude Code data', 'external'),
    '/home/chad/snap': ('snap user data', 'external'),
    '/usr': ('operating system', 'external'), '/var': ('operating system (partial without root; Docker data inside)', 'external'),
    '/opt': ('operating system', 'external'), '/boot': ('operating system', 'external'), '/swap.img': ('swap file', 'external'),
}
for l in open(os.path.join(D, 'inventory/outside-project-pre.txt')):
    p = l.rstrip('\n').split('\t')
    if len(p) == 2 and p[0].isdigit():
        r = rel.get(p[1], ('', ''))
        w(f'| {int(p[0]) / G:,.2f} | `{p[1]}` | {r[0]} | {r[1]} |')
w('| 3.29 GB | Docker: 2 unused images, 25 empty volumes, 0 containers | no project relation | external: no prune |')
w('| — | `/tmp` (tmpfs: RAM, not on `/`) | test leftovers `/tmp/preview-repo-*` (30) and session scratch | not a `/` consumer |\n')
w('No deleted-but-open file holds space on `/` (`lsof +L1`: only memfd objects).')
open(os.path.join(D, 'INVENTORY.md'), 'w').write('\n'.join(out) + '\n')
print('INVENTORY.md written')
