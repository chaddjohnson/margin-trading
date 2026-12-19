#!/usr/bin/env python3
"""MSD1 A05A engineering — explanation of the 37 bound-only boundary gaps of the preparation's continuous-risk
reconstruction (brief 2026-12-19 §5: "Explain uncertainty in rounded historical inversion and the 37 empty C23
paths"). Arithmetic over SEALED SD04 records only (sha256 verified against SD04's CHECKSUMS before use); no replay,
no market data, no reclassification of any sealed figure.

For every complete chain's C23 legacy slice whose path is empty, it reports the sealed fields that bear on the gap
g = R − L at the boundary: figures.lots, newLots, carried, exits.carriedIn, occupancy.held and end {liq, r}. When no
lot was carried in and the slice held nothing, the boundary had no open lot, so R = L there and g = 0 — an algebraic
consequence of sealed fields (labelled as such), not an independent recovery.

  python3 -I -B explain_c23_empty.py --repo . --out FILE
"""
import argparse
import gzip
import json
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import risk_reconstruct as RK  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    sd4, files, checked, bad = RK.verify_inputs(a.repo)
    if bad:
        raise SystemExit(f'input verification failed: {bad[:5]}')
    chains = json.load(gzip.open(os.path.join(sd4, 'results/chronology/chains.json.gz')))['chains']
    comp = RK.complete_chains(chains)
    need = {}
    for i in comp:
        p = chains[i]['legacy']['parts'][2]
        need.setdefault((chains[i]['subset'], p['id']), []).append(i)
    rows, seen = [], set()
    fdir = os.path.join(sd4, 'results/replay/C23')
    for n in sorted(os.listdir(fdir)):
        if not n.endswith('.json.gz'):
            continue
        for s in json.load(gzip.open(os.path.join(fdir, n))).get('subjects') or []:
            key = (s.get('subset'), s.get('id'))
            lg = s.get('legacy') or {}
            if key not in need or key in seen or 'path' not in lg or lg['path']:
                continue
            seen.add(key)
            fg = lg.get('figures') or {}
            ex = fg.get('exits') or {}
            oc = fg.get('occupancy') or {}
            flat = fg.get('lots') == 0 and fg.get('newLots') == 0 and fg.get('carried') == [] \
                and ex.get('carriedIn') == 0 and oc.get('held') == 0 and lg['end'] == {'liq': 0, 'r': 0}
            rows.append({'subset': key[0], 'id': key[1], 'file': n, 'chains': len(need[key]),
                         'lots': fg.get('lots'), 'newLots': fg.get('newLots'), 'carried': fg.get('carried'),
                         'carriedIn': ex.get('carriedIn'), 'heldSessions': oc.get('held'), 'sessions': oc.get('sessions'),
                         'end': lg['end'], 'sealedResetBankedDdLiq': fg.get('bankedDdLiq'),
                         'noOpenLotAtBoundary': flat})
    out = {'schema': 'msd1-a05a-c23-empty-paths/1', 'inputsVerified': checked, 'completeChains': len(comp),
           'emptyC23Slices': len(rows), 'chainSlices': sum(r['chains'] for r in rows),
           'allWithoutAnyLot': all(r['noOpenLotAtBoundary'] for r in rows),
           'conclusion': ('every empty C23 legacy path is a 2024 slice in which the adopted configuration carried no '
                          'lot in, opened none and held nothing (end liq = r = 0): R = L at its boundary, so g = 0; '
                          'the inversion from the sealed reset value 0 can only bound g ≤ 0, the sealed carried list '
                          'settles it (algebraic consistency of sealed fields, not an independent recovery)'),
           'rows': rows}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w') as f:
        json.dump(out, f, indent=1, sort_keys=True)
        f.write('\n')
    print(json.dumps({k: out[k] for k in ('emptyC23Slices', 'chainSlices', 'allWithoutAnyLot', 'inputsVerified')}))
    return 0 if out['allWithoutAnyLot'] else 1


if __name__ == '__main__':
    sys.exit(main())
