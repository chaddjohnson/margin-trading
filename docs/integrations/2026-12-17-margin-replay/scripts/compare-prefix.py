#!/usr/bin/env python3
"""margin-replay task (2026-12-17): prefix invariance of the replay outputs (stdlib only, read-only).

1. The same replay through 2026-12-01 on the previous canonical vintage and on the new dataset: every deterministic
   output equal except the data facts (summary.json "data", report.txt's DATA block).
2. A run's closed trades are a prefix of every later run's: each trade closed by an earlier end appears byte-identical
   (all columns, cumulative realized net included) in the 2026-12-16 export; the earlier run's open lot is the later run's
   same lot (same entry), closed or still open.
usage: compare-prefix.py <evidence dir>   (prints a report; exit 1 on any difference)
"""
import csv, io, json, os, sys

ev = sys.argv[1]
P = os.path.join(ev, 'regression', 'prefix')
R = os.path.join(ev, 'runs')
bad = []
def read(p): return open(p, 'rb').read()
def rows(p): return list(csv.DictReader(io.StringIO(read(p).decode())))

print('1. previous canonical vintage vs new dataset, both through 2026-12-01')
for v in ('n-emergency', 'n-original'):
    a, b = os.path.join(P, 'previous-vintage', f'{v}-through-2026-12-01'), os.path.join(P, 'new-dataset', f'{v}-through-2026-12-01')
    files = sorted(f for f in os.listdir(b) if f != 'run-info.json')
    assert sorted(f for f in os.listdir(a) if f != 'run-info.json') == files
    for f in files:
        if f == 'summary.json':
            x, y = json.loads(read(os.path.join(a, f))), json.loads(read(os.path.join(b, f)))
            dx, dy = x.pop('data'), y.pop('data')
            ok = x == y
            print(f'   {v} summary.json without "data": {"identical" if ok else "DIFFERENT"}; files read: '
                  f'previous VGT {dx["files"]["VGT"]["sha256"][:16]}… GDX {dx["files"]["GDX"]["sha256"][:16]}… (dataset {dx["dataset"]["id"]}), '
                  f'new VGT {dy["files"]["VGT"]["sha256"][:16]}… GDX {dy["files"]["GDX"]["sha256"][:16]}… (dataset {dy["dataset"]["id"]})')
        elif f == 'report.txt':
            x, y = read(os.path.join(a, f)).decode().split('\n'), read(os.path.join(b, f)).decode().split('\n')
            cut = lambda L: [l for i, l in enumerate(L) if not (L.index('DATA') <= i < L.index('CAPITAL AND COSTS (the sealed configuration, unchanged)'))]
            ok = cut(x) == cut(y)
            print(f'   {v} report.txt outside its DATA block: {"identical" if ok else "DIFFERENT"}')
        else:
            ok = read(os.path.join(a, f)) == read(os.path.join(b, f))
            print(f'   {v} {f}: {"byte-identical" if ok else "DIFFERENT"}')
        if not ok: bad.append(f'{v} {f}')

print('2. closed trades of earlier ends inside the 2026-12-16 export')
for v in ('n-emergency', 'n-original'):
    later = {r['trade']: r for r in rows(os.path.join(R, f'{v}-through-2026-12-16', 'trades.csv'))}
    later_open = {r['trade']: r for r in rows(os.path.join(R, f'{v}-through-2026-12-16', 'open-positions.csv'))}
    for end in ('2026-10-23', '2026-10-30', '2026-12-01'):
        d = os.path.join(P, 'new-dataset', f'{v}-through-{end}')
        early = rows(os.path.join(d, 'trades.csv'))
        same = sum(1 for r in early if later.get(r['trade']) == r)
        diff = [r['trade'] for r in early if later.get(r['trade']) != r]
        print(f'   {v} through {end}: {len(early)} closed trades, {same} byte-identical rows in the 2026-12-16 ledger{(", DIFFERENT: " + ",".join(diff)) if diff else ""}')
        for o in rows(os.path.join(d, 'open-positions.csv')):
            t = later.get(o['trade']) or later_open.get(o['trade'])
            st = 'closed' if o['trade'] in later else 'still open'
            ok = t is not None and t['entryEt'] == o['entryEt'] and t['entryRaw'] == o['entryRaw'] and t['shares'] == o['shares']
            print(f'     open at {end}: trade {o["trade"]} {o["bookKey"]} entered {o["entryEt"]}, net unrealized {float(o["netUnrealized"]):,.2f} → {st} at 2026-12-16 with the same entry and shares: {"yes" if ok else "NO"}')
            if not ok: bad.append(f'{v} {end} open {o["trade"]}')
        if diff: bad.append(f'{v} {end} trades {diff}')
print('RESULT:', 'PASS' if not bad else 'FAIL ' + '; '.join(bad))
sys.exit(1 if bad else 0)
