#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): compare the pre and post file listings of the whole project and explain every change.

  python3 -I fingerprint-diff.py <files-pre.tsv> <files-post.tsv> <ACTIONS.jsonl> <out.json>

Expected changes: originals removed by z-removed / d-removed events, .zst files published by z-verified events (they
must match the recorded bytes), and maintenance-owned paths (docs/storage-cleanup/2026-12-05/,
.cache/storage-cleanup-2026-12-05/). Everything else that appeared, disappeared or changed (size, mtime or inode) is
listed as unexplained, with live-service paths (state/strategy-lab/) reported separately (this task never touches them).
Exit 0 iff nothing is unexplained outside the live service's own state.
"""
import json, sys

PRE, POST, ACT, OUT = sys.argv[1:5]
OWN = ('docs/storage-cleanup/2026-12-05/', '.cache/storage-cleanup-2026-12-05/')
LIVE = ('state/strategy-lab/',)


def load(f):
    d = {}
    for i, l in enumerate(open(f)):
        if i:
            p, c, b, a, m, n, ino, t = l.rstrip('\n').split('\t')
            d[p] = (c, int(b), m, ino)
    return d


pre, post = load(PRE), load(POST)
acts = [json.loads(l) for l in open(ACT)]
removed = {a.get('archive') or a.get('duplicate') for a in acts if a['event'] in ('z-removed', 'd-removed') and a['ok']}
published = {a['zst']: a['zstBytes'] for a in acts if a['event'] == 'z-verified' and a['ok']}
res = {'removedExpected': [], 'publishedExpected': [], 'maintenanceOwned': 0, 'liveService': [], 'unexplained': []}
for p in sorted(set(pre) | set(post)):
    a, b = pre.get(p), post.get(p)
    if a == b:
        continue
    if p.startswith(OWN):
        res['maintenanceOwned'] += 1
        continue
    if a and not b and p in removed:
        res['removedExpected'].append(p)
        continue
    if b and not a and p in published and b[1] == published[p]:
        res['publishedExpected'].append(p)
        continue
    rec = {'path': p, 'pre': a, 'post': b,
           'kind': 'added' if not a else 'removed' if not b else ('mtime-only' if a[1] == b[1] and a[3] == b[3] else 'content/size or inode')}
    (res['liveService'] if p.startswith(LIVE) else res['unexplained']).append(rec)
res['counts'] = {k: (len(v) if isinstance(v, list) else v) for k, v in res.items()}
res['missingExpectedRemovals'] = sorted(p for p in removed if p in post)
res['missingExpectedPublications'] = sorted(p for p in published if p not in post)
res['ok'] = not res['unexplained'] and not res['missingExpectedRemovals'] and not res['missingExpectedPublications']
json.dump(res, open(OUT, 'w'), indent=1)
print(json.dumps({'counts': res['counts'], 'ok': res['ok'], 'missingRemovals': len(res['missingExpectedRemovals']),
                  'missingPublications': len(res['missingExpectedPublications']),
                  'unexplainedSample': res['unexplained'][:10]}, indent=1))
sys.exit(0 if res['ok'] else 1)
