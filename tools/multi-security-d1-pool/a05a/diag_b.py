#!/usr/bin/env python3
"""MSD1-A05A option (b): the SEGREGATED supplementary continuous-risk diagnostic (brief 2026-12-20 D3, §4; PROTOCOL
§9.3; AMENDMENTS A3). Report-only, after the seals, never a gate, NO feedback to selection: it reads only the sealed §9.2
CPU detail (detail.ts) and writes only its own directory, which no selection, runner or sealing code reads (the
segregation test greps them).

For every composition chain C19 → C21 → C23 and both bases (legacy, flat), from the composition primaries' slices:
  A04D  the sealed A04D continuous rule, unchanged (measure_b.a04d_value; SD04 replay_core continuousBankedDd): every
        boundary banks the liquidation level; applied to the unadjusted slice paths
  B     economic measure B (measure_b.MeasureB; MEASURE_B.md): H from banked realized equity only, liquidation basis,
        exact decimal half-up rounding once at the end; explicit boundary economics:
          slice 1                start (the chain starts flat; a carried lot is adopted at its boundary mark)
          same configuration     carry (legacy basis: the same continuous account; nothing realized, no charge)
          switch                 close-adopt (every open lot of the chain closed at its liquidation mark, R := L, then
                                 the A03 switch charge once: 5 bps of $100,000 per open lot closed or adopted)
          flat basis, same id    close-adopt with charge 0 (the flat run restarts flat; an open lot at the previous
                                 slice end is closed at its mark): disclosed as a limitation
        The adopted carried lot (one exclusive slot: at most one) enters the chain at its boundary mark: until it
        closes, the chain's realized path is the run's; from its close on, the run's realized change is shifted by the
        boundary gap g = realized − liquidation (the pre-boundary unrealized part was not the chain's).
A chain with an abstained fold is incomplete (no continuous figure); a blocked row blocks it; malformed paths (missing
liquidation values, decreasing timestamps within or across slices) are rejected by the measure (status rejected).
Strict three-cap support, the legacy and flat chains (report.py) and these continuous figures stay distinct.

  python3 -I -B diag_b.py --details DETAILS --out DIAGNOSTICS
"""
import argparse
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import measure_b as MB  # noqa: E402

SCHEMA = 'msd1-a05a-diag-b/1'
FOLDS = ('C19', 'C21', 'C23')
CHARGE = 0.0005 * 100000


def sha_bytes(b):
    return hashlib.sha256(b).hexdigest()


def open_at_boundary(r):
    b = r['boundary']
    return sum(1 for l in r['lots'] if l['entry'] <= b and (l['exit'] is None or l['exit'] > b))


def open_at_end(r):
    return sum(1 for l in r['lots'] if l['exit'] is None)


def adopted_path(p):
    """The chain's view of an adopted slice: realized shifted by the gap from the carried lot's close on."""
    cl, g, closed, out = p.get('carriedLot'), p['gap'], False, []
    for q in p['path']:
        if cl is not None and not closed and q.get('lot') != cl:
            closed = True
        r = q.get('r')
        out.append({'t': q.get('t'), 'liq': q.get('liq'), 'r': r + (g if closed else 0.0) if isinstance(r, (int, float)) else r})
    end = dict(p['end'])
    end['r'] = end['r'] + (g if (cl is not None and closed) else 0.0)
    return out, end, closed


def records(cells, basis):
    """cells: the composition primary's detail row per fold (None = abstained). → (B records, A04D records, notes)."""
    b, a, kinds, notes = [], [], [], []
    prev = None
    for k, c in enumerate(cells):
        p = c['path']
        if k == 0:
            kind, charge = 'start', 0.0
        elif basis == 'legacy' and prev['id'] == c['id']:
            kind, charge = 'carry', 0.0
        else:
            kind = 'close-adopt'
            charge = 0.0 if prev['id'] == c['id'] else CHARGE * (open_at_end(prev['row']) + open_at_boundary(c['row']))
            if prev['id'] == c['id']:
                notes.append(f'{FOLDS[k]}: flat basis, same configuration: restarts flat (open lots closed at the mark, '
                             'no charge)')
        if kind == 'carry':
            path, end = [dict(t=q.get('t'), liq=q.get('liq'), r=q.get('r')) for q in p['path']], dict(p['end'])
        else:
            path, end, closed = adopted_path(p)
            if p.get('carriedLot') is not None:
                notes.append(f'{FOLDS[k]}: adopted carried lot at its boundary mark (gap {p["gap"]:.2f}; '
                             f'{"closed in the slice" if closed else "still open at the slice end"})')
        if not path:  # an empty slice: its end is the boundary state itself (detail.ts gives the boundary point's t)
            end['t'] = p['closeT']
        b.append({'boundary': {'kind': kind, 't': p['closeT'], 'charge': charge}, 'path': path, 'end': end})
        a.append({'boundary': {'kind': kind, 'charge': charge},
                  'path': [{'liq': q.get('liq'), 'r': q.get('r')} for q in p['path']], 'end': {'liq': p['end'].get('liq')}})
        kinds.append(kind)
        prev = c
    return b, a, kinds, notes


def chain_figures(cells, basis):
    if any(c is None for c in cells):
        return {'status': 'incomplete (an abstained fold): no continuous figure'}
    bl = [c['blocked'] for c in cells if c.get('blocked')]
    if bl:
        return {'status': 'blocked', 'why': bl}
    b, a, kinds, notes = records(cells, basis)
    try:
        m = MB.compose(b)
        val = m.value()
    except MB.MeasureError as e:
        return {'status': 'rejected', 'why': str(e)}
    return {'status': 'computed', 'measureB': val, 'a04d': MB.a04d_value(a), 'kinds': kinds, 'limitations': notes,
            'prefix': [{'slice': x['slice'], 'kind': x['kind'], 'charge': x['charge'], 'ddB': x['ddB'],
                        'boundaryGap': x['boundary']['gap']} for x in m.prefix]}


def verified_details(root):
    files = {}
    with open(os.path.join(root, 'seals.jsonl')) as f:
        seals = [json.loads(x) for x in f if x.strip()]
    for e in seals:
        with open(os.path.join(root, e['path']), 'rb') as f:
            data = f.read()
        if sha_bytes(data) != e['sha256']:
            raise SystemExit(f'diag_b: {e["path"]} differs from its seal (refused)')
        files[e['path']] = json.loads(data)
    return files


def run(details, out):
    if os.path.exists(out):
        raise SystemExit(f'diag_b: {out} exists (written once)')
    det = verified_details(details)
    comps = sorted({p.split('/')[1][:-5] for p in det if '/' in p})
    chains = {}
    for comp in comps:
        if any(f'{f}/{comp}.json' not in det for f in FOLDS):
            continue
        for basis in ('legacy', 'flat'):
            cells = [next((r for r in det[f'{f}/{comp}.json']['rows'] if r['role'] == 'composition'
                           and r['basis'] == basis), None) for f in FOLDS]
            chains[f'{comp}/{basis}'] = chain_figures(cells, basis)
    rec = {'schema': SCHEMA, 'reportOnly': True, 'feedsSelection': False,
           'rule': 'A04D (sealed rule, unchanged) and economic measure B (MEASURE_B.md), beside each other',
           'detailSeals': sha_bytes(open(os.path.join(details, 'seals.jsonl'), 'rb').read()), 'chains': chains}
    os.makedirs(out)
    text = json.dumps(rec, indent=1, sort_keys=True, allow_nan=False) + '\n'
    with open(os.path.join(out, 'diag-b.json'), 'w') as f:
        f.write(text)
    with open(os.path.join(out, 'seals.jsonl'), 'w') as f:
        f.write(json.dumps({'path': 'diag-b.json', 'sha256': sha_bytes(text.encode())}) + '\n')
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--details', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    rec = run(os.path.abspath(a.details), os.path.abspath(a.out))
    st = {}
    for v in rec['chains'].values():
        st[v['status']] = st.get(v['status'], 0) + 1
    print(json.dumps({'chains': len(rec['chains']), 'status': st}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
