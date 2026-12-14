#!/usr/bin/env python3
# MSD1-SD04 slice report (NON-OFFICIAL, report-only; PROTOCOL.md 1.0.0 §9.1/§9.3/§14). Reads the sealed round-A records
# of C21, C23 and C24 (each holds the previous fold's slice rows and slice diagnostics), verifies every file's sha256
# against results/seals.jsonl, and writes analysis/slices.json plus a Markdown table to stdout. No evaluation, no market
# data, never an input of any official stage.
#
#   python3 -I tools/multi-security-d1-pool/sd04/slice_report.py <repo root> > <out.md>
import gzip
import hashlib
import json
import math
import os
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
SD04 = 'research/multi-security-d1-pool/security-discovery04'
RES = os.path.join(ROOT, SD04, 'results')
NEXT = {'C19': 'C21', 'C21': 'C23', 'C23': 'C24'}

seals = {}
with open(os.path.join(RES, 'seals.jsonl')) as fh:
    for line in fh:
        if line.strip():
            r = json.loads(line)
            seals[r['file']] = r['sha256']


def q(xs, p):
    xs = sorted(xs)
    if not xs:
        return None
    k = (len(xs) - 1) * p
    f = math.floor(k)
    c = min(f + 1, len(xs) - 1)
    return xs[f] + (xs[c] - xs[f]) * (k - f)


def usd(x):
    if x is None:
        return '—'
    return ('−' if x < 0 else '') + '${:,.0f}'.format(abs(x))


def wilson(k, n, z=1.959963984540054):
    if n == 0:
        return (None, None)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


out = {'label': 'report-only (sealed round-A records; never selection evidence); slices are discovery-informed, in-sample development history, not validation', 'folds': {}}
for fold, nxt in NEXT.items():
    d = os.path.join(RES, nxt, 'A')
    files = sorted(f for f in os.listdir(d) if f.endswith('.json.gz'))
    rows, diags = [], []
    for f in files:
        p = os.path.join(d, f)
        relp = os.path.join(SD04, 'results', nxt, 'A', f)
        h = hashlib.sha256(open(p, 'rb').read()).hexdigest()
        if seals.get(relp) != h:
            sys.exit(f'slice_report: {relp} sha256 {h} does not match results/seals.jsonl')
        rec = json.loads(gzip.open(p).read())
        rows += [s for s in rec.get('slices', []) if s['fold'] == fold]
        diags += [s for s in rec.get('sliceDiagnostics', []) if s['fold'] == fold]
    if len({r['key'] for r in rows}) != len(rows):
        sys.exit(f'slice_report: duplicate slice rows at {fold}')
    spans = {tuple(r['slice']) for r in rows}
    if len(spans) != 1:
        sys.exit(f'slice_report: {fold} slice rows disagree on the slice span {spans}')
    span = ' → '.join(spans.pop())
    leg = [r['legacy'] for r in rows]
    flat = [r['flat'] for r in rows]
    zero_flat = sum(1 for x in flat if x['lots'] == 0)
    dn = len(diags)
    breach_all = sum(1 for x in diags if x['breachShare'] == 1)
    breach_none = sum(1 for x in diags if x['breaches'] == 0)
    tot_draws = sum(x['draws'] for x in diags)
    tot_breach = sum(x['breaches'] for x in diags)
    out['folds'][fold] = {
        'slice': span,
        'records': len(files),
        'sliceRows': len(rows),
        'legacy': {
            'negativeSliceNet': sum(1 for x in leg if x['sliceNet'] < 0),
            'sliceNet': [q([x['sliceNet'] for x in leg], p) for p in (0.1, 0.5, 0.9)],
            'sliceDd': [q([x['sliceDd'] for x in leg], p) for p in (0.1, 0.5, 0.9)],
            'wholeRunLots': [q([x['lots'] for x in leg], p) for p in (0.1, 0.5, 0.9)],  # legacy rows count every lot since 2016-01-04
        },
        'flat': {
            'zeroLotSlices': zero_flat,  # the flat start opens at the slice's first session: its lots are the slice's
            'lots': [q([x['lots'] for x in flat], p) for p in (0.1, 0.5, 0.9)],
            'negativeSliceNet': sum(1 for x in flat if x['sliceNet'] < 0),
            'sliceNet': [q([x['sliceNet'] for x in flat], p) for p in (0.1, 0.5, 0.9)],
        },
        'diagnostics': {
            'subjects': dn,
            'draws': tot_draws,
            'failedDraws': sum(x['failed'] for x in diags),
            'medianSliceNet': [q([x['medianSliceNet'] for x in diags], p) for p in (0.1, 0.5, 0.9)],
            'p10SliceNet': [q([x['p10SliceNet'] for x in diags], p) for p in (0.1, 0.5, 0.9)],
            'p90SliceDd': [q([x['p90SliceDd'] for x in diags], p) for p in (0.1, 0.5, 0.9)],
            'pooledBreaches40': tot_breach,
            'pooledBreachShare40': tot_breach / tot_draws if tot_draws else None,
            'pooledWilson95': wilson(tot_breach, tot_draws),
            'pooledBreaches35': sum(x['breaches35'] for x in diags),
            'subjectsAllDrawsBreach40': breach_all,
            'subjectsNoBreach40': breach_none,
            'subjectsNegativeMedian': sum(1 for x in diags if x['medianSliceNet'] < 0),
        },
        'subjects': sorted(diags, key=lambda x: x['key']),
    }

json.dump(out, open(os.path.join(ROOT, SD04, 'analysis', 'slices.json'), 'w'), indent=1, sort_keys=True)

L = ['| Fold → slice | Slice rows | Legacy: negative slice | Legacy slice net P10 / P50 / P90 | Legacy slice marked DD P10 / P50 / P90 | Flat start: no lot in the slice | Flat start: negative slice | Flat-start slice lots P10 / P50 / P90 |',
     '|---|---:|---:|---:|---:|---:|---:|---:|']
for fold, f in out['folds'].items():
    lg = f['legacy']
    fl = f['flat']
    L.append(f"| {fold} → {f['slice']} | {f['sliceRows']:,} | {lg['negativeSliceNet']:,} | {' / '.join(usd(x) for x in lg['sliceNet'])} | {' / '.join(usd(x) for x in lg['sliceDd'])} | {fl['zeroLotSlices']:,} | {fl['negativeSliceNet']:,} | {' / '.join('{:.0f}'.format(x) for x in fl['lots'])} |")
L += ['', '| Fold → slice | Diagnostic subjects | Draws (failed) | Subject median slice net P10 / P50 / P90 | Subject P10 slice net P10 / P50 / P90 | Subject P90 slice DD P10 / P50 / P90 | Pooled breach > $40k (Wilson 95 %) | Draws > $35k | Subjects: every draw > $40k / none / negative median |',
      '|---|---:|---:|---:|---:|---:|---:|---:|---:|']
for fold, f in out['folds'].items():
    g = f['diagnostics']
    w = g['pooledWilson95']
    L.append(f"| {fold} → {f['slice']} | {g['subjects']} | {g['draws']:,} ({g['failedDraws']}) | {' / '.join(usd(x) for x in g['medianSliceNet'])} | {' / '.join(usd(x) for x in g['p10SliceNet'])} | {' / '.join(usd(x) for x in g['p90SliceDd'])} | {100 * g['pooledBreachShare40']:.2f} % [{100 * w[0]:.2f} %, {100 * w[1]:.2f} %] | {g['pooledBreaches35']:,} | {g['subjectsAllDrawsBreach40']} / {g['subjectsNoBreach40']} / {g['subjectsNegativeMedian']} |")
print('\n'.join(L))
