#!/usr/bin/env python3
"""MSD1 SD02 — EXPLORATORY amendment AM3 (post-result; never changes the frozen ranking, labels or candidates).

QUAL and MTUM are QBLOCK in the frozen run: a −75 % overnight gap on 2026-11-05, a 4-for-1 split absent from
config/market-events/splits.json (compiled 2026-10-24/25; SD02 must not edit it). This tool (1) records the vendor's
split-only adjustment of both names (Alpaca 1Day adjustment=split vs raw, the §4.3 method) as independent evidence, and
(2) re-analyzes both with that split applied causally, placing them among the frozen MAIN components (would-be ranks).

  python3 -I -B tools/multi-security-d1-pool/sd02/exploratory.py <repoRoot>
"""
import csv, json, os, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd02 as A  # noqa: E402
import daily as D  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery02'
SYMS = ('QUAL', 'MTUM')


def jload(p):
    with open(p) as f:
        return json.load(f)


def main(root):
    out = {'kind': 'EXPLORATORY (AM3): QUAL and MTUM with the vendor-evidenced 2026-11-05 split applied; frozen results unchanged',
           'symbols': {}}
    sc = jload(os.path.join(root, SD, 'results', 'scores', 'scores.json'))
    main_syms = sc['main']
    comps = {m: jload(os.path.join(root, SD, 'results', 'scores', 'components', f'{m}.json')) for m in A.MODES}
    cons = {r['symbol']: r['cons_score'] for r in sc['table'] if r['cons_rank']}
    end = jload(os.path.join(root, SD, 'inputs', 'DATA_MANIFEST.json'))['snapshot']['latestCompletedSession']
    for sym in SYMS:
        ev = os.path.join(root, SD, 'cache', 'data', 'v20261209', 'exploratory')
        raw = jload(os.path.join(ev, f'{sym}-raw.json'))['bars']
        adj = jload(os.path.join(ev, f'{sym}-split.json'))['bars']
        splits, _ = D.detect_splits(raw, adj)
        vendor = [(d, str(r)) for d, r, _ in splits]
        src = os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv')
        dst_dir = os.path.join(root, SD, 'cache', 'scratch', 'am3')
        os.makedirs(dst_dir, exist_ok=True)
        dst = os.path.join(dst_dir, f'{sym}.csv')
        with open(src, newline='') as f:
            rows = list(csv.DictReader(f))
        for r in rows:
            k = float(r['split_factor'])
            for d, rr, _ in splits:
                if rows[0]['date'] < d <= r['date']:
                    k *= float(rr)
            r['split_factor'] = repr(k)
        with open(dst, 'w', newline='') as f:
            w = csv.DictWriter(f, list(rows[0].keys()), lineterminator='\n')
            w.writeheader()
            w.writerows(rows)
        s = A.load_daily(dst, sym)
        gaps = A.unexplained_split_gaps(s)
        res = {}
        placed = {}
        for m in A.MODES:
            r = A.analyze_symbol(s, L=60, mode=m, folds=A.folds_sd02(end))
            cells = [A.cell_metrics(s, r, t, u, h) for t in A.CENTRAL_THETAS for u in A.CENTRAL_TAUS for h in A.CENTRAL_HORIZONS]
            c = A.components(cells)
            res[m] = {k: c[k] for k in A.COMPONENTS}
            sc_m, _ = A.placed_score({k: comps[m][k] for k in main_syms}, c)
            placed[m] = sc_m
        score = sum(placed[m] / 3 for m in A.MODES)
        out['symbols'][sym] = {'vendorSplits': vendor, 'unexplainedGapsAfter': gaps, 'components': res,
                               'detectorScores': placed, 'consolidatedScore': score,
                               'wouldBeRank': 1 + sum(1 for k in cons if cons[k] > score)}
    p = os.path.join(root, SD, 'results', 'exploratory', 'am3-qual-mtum.json')
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    print(json.dumps({k: (v['vendorSplits'], len(v['unexplainedGapsAfter']), round(v['consolidatedScore'], 3), v['wouldBeRank'])
                      for k, v in out['symbols'].items()}))


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
