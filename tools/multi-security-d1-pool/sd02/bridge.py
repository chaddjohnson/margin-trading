#!/usr/bin/env python3
"""MSD1 SD02 — the SD01 bridge gate (PROTOCOL.md §6.1). Reads SD01's pinned derived daily tables (D24, 67 names;
security-discovery01/cache/daily, hashes in SD01 MANIFEST.json) and SD01's recorded results. Never writes into SD01.

  python3 -I -B tools/multi-security-d1-pool/sd02/bridge.py gate <repoRoot> <scratchDir>

1. every SD01 daily table matches the sha256 recorded in SD01's MANIFEST.json;
2. SD01's own frozen code (tools/multi-security-d1-pool/sd01/run.py analyze) rerun into <scratchDir> reproduces every
   recorded SD01 result file byte for byte (runlog excluded);
3. the SD02 library in legacy mode (init='legacy', SD01 folds) reproduces SD01's primary (R-H, L60) and HYS (L60) cell
   records field by field (repr strings) for all 67 symbols and the full grid, and SD01's primary ranks.
Writes <SD02>/results/bridge/gate.json.
"""
import csv, gzip, hashlib, io, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd02 as A  # noqa: E402

SD01 = 'research/multi-security-d1-pool/security-discovery01'
SD = 'research/multi-security-d1-pool/security-discovery02'


def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def fmt(v):
    if v is None:
        return ''
    if isinstance(v, bool):
        return '1' if v else '0'
    if isinstance(v, float):
        if v != v:
            return 'nan'
        if v in (float('inf'), float('-inf')):
            return 'inf' if v > 0 else '-inf'
        return repr(v)
    return str(v)


def read_cells(path):
    data = gzip.open(path, 'rt').read() if path.endswith('.gz') else open(path).read()
    return list(csv.DictReader(io.StringIO(data)))


def gate(root, scratch):
    t0 = time.time()
    man = json.load(open(os.path.join(root, SD01, 'MANIFEST.json')))
    tables = man['derivedDailyTables (git-ignored, regenerable by extract.ts)']
    syms = sorted(tables)
    bad = []
    for s in syms:
        rec = tables[s]
        p = os.path.join(root, rec['path'])
        want = rec['sha256'] if isinstance(rec, dict) else rec
        if sha(p) != want:
            bad.append(s)
    out = {'tables': len(syms), 'tables_matching_manifest': len(syms) - len(bad), 'table_mismatches': bad}
    # 2. SD01's own code into scratch
    sys.path.insert(0, os.path.join(root, 'tools', 'multi-security-d1-pool', 'sd01'))
    import run as R  # noqa: E402  (SD01's frozen driver; reads SD01 inputs, writes only into `scratch`)
    os.makedirs(scratch, exist_ok=True)
    R.analyze(root, scratch)
    rec_dir = os.path.join(root, SD01, 'results')
    compared, differing = 0, []
    for base, _, files in os.walk(scratch):
        for f in files:
            rel = os.path.relpath(os.path.join(base, f), scratch)
            if rel.startswith('runlog'):
                continue
            compared += 1
            if not os.path.exists(os.path.join(rec_dir, rel)) or sha(os.path.join(base, f)) != sha(os.path.join(rec_dir, rel)):
                differing.append(rel)
    out['sd01_rerun'] = {'files_compared': compared, 'differing': differing, 'identical': not differing}
    # 3. SD02 legacy mode vs SD01 recorded cells
    cell_cmp = {}
    for cfg, fname, mode in (('primary', 'primary-cells.csv', 'RH'), ('HYS', 'HYS-cells.csv.gz', 'HYS')):
        recs = read_cells(os.path.join(rec_dir, 'grid', fname))
        index = {(r['symbol'], r['theta'], r['tau'], r['h']): r for r in recs}
        fields = [k for k in recs[0] if k not in ('rearm',)]
        n = mism = 0
        examples = []
        comps = {}
        for s in syms:
            ser = A.load_daily(os.path.join(root, SD01, 'cache', 'daily', f'{s}.csv'), s)
            res = A.analyze_symbol(ser, L=60, mode=mode, init='legacy', folds=A.FOLDS_LEGACY)
            cells = []
            for t in A.THETAS:
                for u in A.TAUS:
                    for h in A.HORIZONS:
                        m = A.cell_metrics(ser, res, t, u, h)
                        cells.append(m)
                        r = index[(s, fmt(t), fmt(u), fmt(h))]
                        for k in fields:
                            n += 1
                            if fmt(m.get(k)) != r[k]:
                                mism += 1
                                if len(examples) < 10:
                                    examples.append({'symbol': s, 'cell': [t, u, h], 'field': k, 'sd01': r[k], 'sd02': fmt(m.get(k))})
            comps[s] = A.components([c for c in cells if c['theta'] in A.CENTRAL_THETAS and c['tau'] in A.CENTRAL_TAUS
                                     and c['h'] in A.CENTRAL_HORIZONS])
        cell_cmp[cfg] = {'cells': len(recs), 'fields_compared': n, 'mismatches': mism, 'examples': examples}
        if cfg == 'primary':
            recorded = json.load(open(os.path.join(rec_dir, 'scores', 'scores.json')))['table']
            base_eps = {r['symbol']: r['baseline_episodes'] for r in recorded}
            sc, order = A.score_table(comps, base_eps)
            out['primary_ranks_equal'] = all(sc[r['symbol']]['rank'] == r['rank'] and fmt(sc[r['symbol']]['score']) == fmt(r['score'])
                                             for r in recorded)
    out['sd02_legacy_vs_sd01_cells'] = cell_cmp
    out['seconds'] = round(time.time() - t0, 1)
    out['pass'] = (not bad and not differing and all(v['mismatches'] == 0 for v in cell_cmp.values()) and out['primary_ranks_equal'])
    dst = os.path.join(root, SD, 'results', 'bridge', 'gate.json')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, 'w') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    print(json.dumps({k: v for k, v in out.items() if k != 'sd02_legacy_vs_sd01_cells'}, indent=1))
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != 'examples'} for k, v in cell_cmp.items()}))
    return out


if __name__ == '__main__':
    if sys.argv[1] == 'gate':
        r = gate(os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3]))
        sys.exit(0 if r['pass'] else 1)
