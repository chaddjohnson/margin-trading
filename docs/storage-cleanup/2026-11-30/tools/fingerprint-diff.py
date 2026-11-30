#!/usr/bin/env python3
# Storage cleanup 2026-11-30: compares the pre and post fingerprints written by tools/checks.sh (every path in the project
# except .git internals: type, size, mtime, inode) and classifies every difference.
#   python3 -I -B docs/storage-cleanup/2026-11-30/tools/fingerprint-diff.py <pre.tsv> <post.tsv> --manifest <A_MANIFEST.json> --out <json>
# Expected: the manifest's entries (removed); the parents of removed targets (directory mtime); this task's own record
# directory; the live Strategy Lab state (state/strategy-lab/, held open by the service). Anything else is "unexpected".
import json, sys

pre_f, post_f = sys.argv[1], sys.argv[2]
man = json.load(open(sys.argv[sys.argv.index('--manifest') + 1]))
out = sys.argv[sys.argv.index('--out') + 1]


def load(f):
    d = {}
    for line in open(f, encoding='utf-8', errors='surrogateescape'):
        y, s, t, i, p = line.rstrip('\n').split('\t', 4)
        d[p[2:] if p.startswith('./') else p] = (y, s, t, i)
    return d


a, b = load(pre_f), load(post_f)
removed_expected = {e['path'] for g in man['groups'] for e in g['entries']} | {g['target'] for g in man['groups']}
parents = {g['target'].rsplit('/', 1)[0] for g in man['groups']}
own = 'docs/storage-cleanup/2026-11-30'
res = {'pre': len(a), 'post': len(b), 'removedExpected': 0, 'removedUnexpected': [], 'added': [], 'changed': [],
       'unexpected': []}
for p in a:
    if p not in b:
        if p in removed_expected:
            res['removedExpected'] += 1
        else:
            res['removedUnexpected'].append(p)
for p in b:
    if p not in a:
        res['added'].append(p)
    elif a[p] != b[p]:
        res['changed'].append(p)


def expected(p):
    return p == own or p.startswith(own + '/') or p.startswith('state/strategy-lab/') or p in parents or p in (
        'docs/storage-cleanup', 'docs', '.', '')


res['unexpected'] = [p for p in res['added'] + res['changed'] if not expected(p)] + res['removedUnexpected']
res['missingExpectedRemovals'] = sorted(p for p in removed_expected if p in b)
res['okStrict'] = not res['unexpected'] and not res['missingExpectedRemovals'] and res['removedExpected'] == len(removed_expected)
# Explained side effects (optional): --explain-window <startEpoch> <endEpoch> <label> classifies an unexpected path as
# explained only if it changed its mtime and nothing else (same type, size, inode) and its new mtime lies in the window;
# --explain-path <path> <label> names one path (mtime-only change). Everything else stays unexplained.
windows, paths = [], {}
for i, x in enumerate(sys.argv):
    if x == '--explain-window':
        windows.append((float(sys.argv[i + 1]), float(sys.argv[i + 2]), sys.argv[i + 3]))
    if x == '--explain-path':
        paths[sys.argv[i + 1]] = sys.argv[i + 2]
explained, unexplained = {}, []
for p in res['unexpected']:
    lab = None
    if p in a and p in b and a[p][0] == b[p][0] and a[p][1] == b[p][1] and a[p][3] == b[p][3]:
        t = float(b[p][2])
        lab = paths.get(p) or next((w[2] for w in windows if w[0] <= t <= w[1]), None)
    if lab:
        explained.setdefault(lab, []).append(p)
    else:
        unexplained.append(p)
res['explainedMtimeOnly'] = explained
res['unexplained'] = unexplained
res['ok'] = res['okStrict'] or (not unexplained and not res['missingExpectedRemovals']
                                and res['removedExpected'] == len(removed_expected))
res['expectedRemovals'] = len(removed_expected)
json.dump(res, open(out, 'w'), indent=1)
print(json.dumps({k: (v if not isinstance(v, list) else (len(v), v[:15])) for k, v in res.items()}, indent=1))
sys.exit(0 if res['ok'] else 1)
