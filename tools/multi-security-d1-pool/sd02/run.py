#!/usr/bin/env python3
"""MSD1 SD02 — the analysis driver (PROTOCOL.md §5–§11). Reads only the SD02 daily tables (cache/daily/<SYM>.csv, built
from the frozen DATA_MANIFEST.json by extract.ts / daily.py), their extraction facts and the overlap comparison; writes
results/. Deterministic: no randomness except the seeded mutation check; explicit sort orders; floats written with repr.

  python3 -I -B tools/multi-security-d1-pool/sd02/run.py analyze    <repoRoot> [--symbols A,B] [--out <dir>]
  python3 -I -B tools/multi-security-d1-pool/sd02/run.py bridge     <repoRoot>
  python3 -I -B tools/multi-security-d1-pool/sd02/run.py causality  <repoRoot>
  python3 -I -B tools/multi-security-d1-pool/sd02/run.py candidates <repoRoot>
  python3 -I -B tools/multi-security-d1-pool/sd02/run.py minuteplan <repoRoot>
  python3 -I -B tools/multi-security-d1-pool/sd02/run.py minutecheck <repoRoot>
  python3 -I -B tools/multi-security-d1-pool/sd02/run.py determinism <repoRoot> <scratchDir>
"""
import bisect, csv, gzip, hashlib, io, json, math, os, random, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd02 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery02'
SD01 = 'research/multi-security-d1-pool/security-discovery01'
REFERENCE = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')
WATCH = ('IYT', 'IBB', 'XME', 'IGV', 'DE', 'GDX', 'DIS', 'ITB', 'VGT')
SHORT_AFTER = '2016-01-08'      # first session after this date → short history (PROTOCOL.md §4.6)
STALE_MATERIAL = 5              # sessions of lag beyond which a series is materially stale
COMMON_START = '2019-01-02'     # common-period view (PROTOCOL.md §9.3)
RECENT_START = '2025-01-01'
CELL_SKIP = ('_taken',)
W_PRIMARY = {'RH': 1 / 3, 'HYS': 1 / 3, 'APR': 1 / 3}
W_VARIANTS = {'w50-25-25': {'RH': 0.5, 'HYS': 0.25, 'APR': 0.25}, 'APR-only': {'APR': 1.0},
              'RH-only': {'RH': 1.0}, 'HYS-only': {'HYS': 1.0}}


def cfg(name, mode, L=60, init='cross', rho=0.5, filt=None, grid='central', start=None):
    return {'name': name, 'mode': mode, 'L': L, 'init': init, 'rho': rho, 'filt': filt, 'grid': grid, 'start': start}


CONFIGS = [cfg(m, m, grid='full') for m in A.MODES] + \
          [cfg(f'{m}-L{L}', m, L=L, grid='full') for m in A.MODES for L in (20, 120)] + \
          [cfg('APR-r25', 'APR', rho=0.25), cfg('APR-r100', 'APR', rho=1.0)] + \
          [cfg(f'{m}-legacy', m, init='legacy') for m in A.MODES] + \
          [cfg(f'{m}-x2020', m, filt='x2020') for m in A.MODES] + \
          [cfg(f'{m}-x2022', m, filt='x2022') for m in A.MODES] + \
          [cfg(f'{m}-recent', m, filt='recent') for m in A.MODES] + \
          [cfg(f'{m}-cp', m, start=COMMON_START) for m in A.MODES]
FILTERS = {None: None, 'x2020': lambda d: not d.startswith('2020'), 'x2022': lambda d: not d.startswith('2022'),
           'recent': lambda d: d >= RECENT_START}
# consolidated variants: (detector config per mode)
CONS_VARIANTS = {
    'L20': {m: f'{m}-L20' for m in A.MODES}, 'L120': {m: f'{m}-L120' for m in A.MODES},
    'legacy-init': {m: f'{m}-legacy' for m in A.MODES},
    'APR-rho25': {'RH': 'RH', 'HYS': 'HYS', 'APR': 'APR-r25'}, 'APR-rho100': {'RH': 'RH', 'HYS': 'HYS', 'APR': 'APR-r100'},
    'ex-2020': {m: f'{m}-x2020' for m in A.MODES}, 'ex-2022': {m: f'{m}-x2022' for m in A.MODES},
}
DESCRIPTIVE_VARIANTS = {'recent-2025+': {m: f'{m}-recent' for m in A.MODES}}


def jload(path):
    with open(path) as f:
        return json.load(f)


def fmt(v):
    if v is None:
        return ''
    if isinstance(v, bool):
        return '1' if v else '0'
    if isinstance(v, float):
        if math.isnan(v):
            return 'nan'
        if math.isinf(v):
            return 'inf' if v > 0 else '-inf'
        return repr(v)
    if isinstance(v, (list, dict)):
        return json.dumps(v, sort_keys=True)
    return str(v)


class GzCsv:
    def __init__(self, path, header):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.f = open(path, 'wb')
        self.g = gzip.GzipFile(filename='', mode='wb', fileobj=self.f, mtime=0, compresslevel=9)
        self.t = io.TextIOWrapper(self.g, encoding='utf8', newline='')
        self.w = csv.writer(self.t, lineterminator='\n')
        self.header = header
        self.w.writerow(header)

    def row(self, r):
        self.w.writerow([fmt(r.get(h)) for h in self.header])

    def close(self):
        self.t.close()
        self.f.close()


def write_csv(path, header, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(header)
        for r in rows:
            w.writerow([fmt(r.get(h)) for h in header])


def clean(x):
    if isinstance(x, float):
        if math.isnan(x):
            return None
        if math.isinf(x):
            return 'inf' if x > 0 else '-inf'
        return x
    if isinstance(x, dict):
        return {str(k): clean(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [clean(v) for v in x]
    return x


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(clean(obj), f, indent=1, sort_keys=False, ensure_ascii=False)
        f.write('\n')


# ----------------------------------------------------------------------------------------------------------------------
# Inputs and classification

def load_inputs(root):
    man = jload((os.path.join(root, SD, 'inputs', 'DATA_MANIFEST.json')))
    uni = jload((os.path.join(root, SD, 'inputs', 'UNIVERSE.json')))
    cal = [s['date'] for s in jload((os.path.join(root, SD, 'inputs', 'calendar.json')))['sessions']]
    end = man['snapshot']['latestCompletedSession']
    src = {s: 'MINUTE-LOCAL' for s in man['minute']}
    src.update({s: 'DAILY-ALPACA' for s in man['daily']})
    ov = jload((os.path.join(root, SD, 'results', 'data', 'overlap-daily-vs-minute.json')))
    return man, uni, [d for d in cal if d <= end], end, src, ov


def daily_path(root, sym):
    return os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv')


def classify(sym, s, f, source, cal, end, overlap_ok):
    gaps = A.unexplained_split_gaps(s)
    moves = A.overnight_moves(s)
    exp_all = [d for d in cal if f['firstSession'] <= d <= end]
    missing = [d for d in exp_all if d not in set(s.dates)]
    if source == 'MINUTE-LOCAL':
        if gaps or f['nonPositiveBars'] > 0:
            q = 'QBLOCK'
        elif len(missing) > 0.01 * len(exp_all) or f['sparseSessions'] > 0.1 * f['sessions']:
            q = 'QREVIEW'
        else:
            q = 'QOK'
        incons = []
    else:
        incons = A.ohlc_inconsistent(s)
        if gaps or f['nonPositiveBars'] > 0 or incons:
            q = 'QBLOCK'
        elif len(missing) > 0.01 * len(exp_all) or f['zeroVolumeSessions'] > 0.01 * f['sessions']:
            q = 'QREVIEW'
        else:
            q = 'QOK'
    lag = sum(1 for d in cal if s.dates[-1] < d <= end)
    short = s.dates[0] > SHORT_AFTER
    reasons = []
    if q == 'QBLOCK':
        reasons.append('QBLOCK')
    if lag > STALE_MATERIAL:
        reasons.append(f'materially stale (lag {lag} sessions)')
    if source == 'DAILY-ALPACA' and not overlap_ok:
        reasons.append('daily source not comparable (overlap rule failed)')
    group = 'NONCOMPARABLE' if reasons else ('SHORT' if short else 'MAIN')
    return {'quality': q, 'unexplainedSplitGaps': gaps, 'overnightMovesGe15': moves, 'missingSessions': missing,
            'expectedSessions': len(exp_all), 'ohlcInconsistent': incons, 'lag': lag, 'stale': lag > 0,
            'materiallyStale': lag > STALE_MATERIAL, 'short': short, 'group': group, 'groupReasons': reasons,
            'firstSession': s.dates[0], 'lastSession': s.dates[-1], 'sessions': s.N,
            'years': (A.ordinal(s.dates[-1]) - A.ordinal(s.dates[0])) / 365.25, 'discontinuities': s.disc}


def fold_breakdown(s, res, theta, tau, h, folds):
    """Per fold (trigger date) fold-local outcomes of one cell, plus the R-cell stream's occupancy and exits per fold."""
    T = res['thetas'][theta]
    out = {}
    ces = [(ev, oc, A.cell_event(s, oc, tau, h)) for ev, oc in T['oc'] if oc['e'] is not None]
    taken, _ = A.stream(s, T['oc'], tau, h)
    for fname, a, b in folds:
        bday, aday = A.ordinal(b), A.ordinal(a)
        fe = [(ev, oc, ce) for ev, oc, ce in ces if a <= s.dates[ev['i']] <= b]
        hits = [ce for _, _, ce in fe if ce['cls'] == 'hit' and s.day[ce['hit_j']] <= bday]
        fails = [ce for _, oc, ce in fe if ce['cls'] == 'fail' and s.day[oc['e']] + h <= bday]
        rets = [ce['trade']['ret'] for _, _, ce in fe if ce['trade'] is not None and s.day[ce['trade']['x']] <= bday]
        paths = [ce['path_mae'] for _, _, ce in fe if ce['path_mae'] is not None and s.day[ce['kstar']] <= bday]
        occ = 0
        exits_net = 0.0
        exits_n = 0
        for ev, oc, ce in taken:
            e0 = s.day[oc['e']]
            e1 = s.day[ce['trade']['x']] if ce['trade'] else s.day[s.N - 1]
            occ += max(0, min(e1, bday + 1) - max(e0, aday))
            if ce['trade'] and a <= s.dates[ce['trade']['x']] <= b:
                exits_net += ce['trade']['net']
                exits_n += 1
        days_in = [d for d in s.dates if a <= d <= b]
        span = (A.ordinal(days_in[-1]) - A.ordinal(days_in[0]) + 1) if days_in else 0
        out[fname] = {'events': len(fe), 'hits': len(hits), 'fails': len(fails), 'censored': len(fe) - len(hits) - len(fails),
                      'hit_rate': (len(hits) / (len(hits) + len(fails))) if hits or fails else None,
                      'econ_complete': len(rets), 'net_mean': (sum(rets) / len(rets)) if rets else None,
                      'path_mae_median': A.med(paths), 'path_mae_p10': A.quantile(paths, 0.1),
                      'hit_days_median': A.med([ce['hit_days'] for ce in hits]),
                      'stream_exits': exits_n, 'stream_net_exits': exits_net, 'occupied_days': occ,
                      'occupancy': (occ / span) if span else None, 'sessions': len(days_in),
                      'sparse': len(fe) < 3}
    return out


# ----------------------------------------------------------------------------------------------------------------------
# analyze

def event_row(s, ev, oc, res):
    r = {'id': ev['id'], 'parent': ev['parent'], 'seq_in_parent': ev['seq_in_parent'], 'symbol': s.symbol,
         'mode': res['mode'], 'L': res['L'], 'theta': None, 'trigger_date': s.dates[ev['i']], 'trigger_close': s.C[ev['i']],
         'ref': ev['H_ev'], 'ref_kind': ev.get('ref_kind'), 'trailing_high': ev.get('H_trailing'),
         'drawdown_from_ref': 1 - s.C[ev['i']] / ev['H_ev'],
         'rearm_date': s.dates[ev['rearm']] if ev.get('rearm') is not None else '', 'rearm_kind': ev.get('rearm_kind'),
         'rearm_rebound': ev.get('rebound'), 'trough_date': s.dates[ev['trough_i']] if ev.get('trough_i') is not None else '',
         'trough_close': ev.get('trough'), 'hys_decay_dependent': ev.get('decay_dependent'),
         'hys_no_apr_rebound': ev.get('no_apr_rebound'), 'hys_no_rebound': ev.get('no_rebound'),
         'entry_date': s.dates[oc['e']] if oc['e'] is not None else '', 'entry_price': oc.get('E'),
         'entry_gap_days': oc.get('gap_days')}
    for tau in A.TAUS:
        j = oc['hit'][tau] if oc['e'] is not None else None
        r[f'hit_days_{A.pct_label(tau)}'] = (s.day[j] - s.day[oc['e']]) if j is not None else None
    for h in A.HORIZONS:
        z = oc['hz'][h] if oc['e'] is not None else None
        r[f'complete_{h}'] = z['complete'] if z else None
        r[f'r_{h}'] = z['r'] if z and z['complete'] else None
        r[f'mae_{h}'] = z['mae'] if z and z['complete'] else None
    return r


EVENT_COLS = None


def analyze(root, out, only=None):
    t_all = time.time()
    man, uni, cal, end, src, ov = load_inputs(root)
    folds = A.folds_sd02(end)
    overlap_ok = bool(ov['pooled']['comparable'])
    scale_daily = float(ov['pooled']['turnover_scale'])
    symbols = sorted(src) if not only else sorted(only)
    facts = {s: jload((os.path.join(root, SD, 'results', 'data', 'extract', f'{s}.json'))) for s in symbols}
    timings = {}
    comps = {c['name']: {} for c in CONFIGS}
    detsum = {}
    cls = {}
    keep = {}         # per symbol: primary central cells (with _taken) for R-cells and streams
    triggers = {}     # per mode: sym → {θ: [dates]}
    entries = {}      # sym → entry session indexes (primary, central θ, 3 detectors)
    breakdown = {}
    appreciation = {}
    first_cell = None
    writers = {}
    ev_writers = {}
    tr_writer = None
    for sym in symbols:
        t0 = time.time()
        source = src[sym]
        s = A.load_daily(daily_path(root, sym), sym, source=source)
        cls[sym] = classify(sym, s, facts[sym], source, cal, end, overlap_ok)
        s_cp = A.load_daily(daily_path(root, sym), sym, start=COMMON_START, source=source)
        appreciation[sym] = {
            'first_close': s.C[0], 'last_close': s.C[-1], 'total': s.C[-1] / s.C[0] - 1,
            'cagr': (s.C[-1] / s.C[0]) ** (365.25 / max(1, s.day[-1] - s.day[0])) - 1,
            'total_cp': s_cp.C[-1] / s_cp.C[0] - 1 if s_cp.N else None,
            'cagr_cp': ((s_cp.C[-1] / s_cp.C[0]) ** (365.25 / max(1, s_cp.day[-1] - s_cp.day[0])) - 1) if s_cp.N > 1 else None}
        detsum[sym] = {}
        entries[sym] = set()
        breakdown[sym] = {}
        for c in CONFIGS:
            ser = s_cp if c['start'] else s
            res = A.analyze_symbol(ser, L=c['L'], mode=c['mode'], init=c['init'], rho_mult=c['rho'],
                                   event_filter=FILTERS[c['filt']], folds=folds, id_mode=c['mode'])
            if c['filt'] is None and c['start'] is None:
                detsum[sym][c['name']] = A.detector_summary(ser, res)
            if c['grid'] == 'full':
                cells = []
                for t in A.THETAS:
                    for u in A.TAUS:
                        for h in A.HORIZONS:
                            cells.append(A.cell_metrics(ser, res, t, u, h))
                if c['name'] not in writers:
                    first_cell = first_cell or cells[0]
                    header = [k for k in cells[0] if k not in CELL_SKIP]
                    writers[c['name']] = GzCsv(os.path.join(out, 'grid', f'{c["name"]}-cells.csv.gz'), header)
                for m in cells:
                    writers[c['name']].row(m)
                central = [m for m in cells if m['theta'] in A.CENTRAL_THETAS and m['tau'] in A.CENTRAL_TAUS
                           and m['h'] in A.CENTRAL_HORIZONS]
            else:
                central = [A.cell_metrics(ser, res, t, u, h) for t in A.CENTRAL_THETAS for u in A.CENTRAL_TAUS
                           for h in A.CENTRAL_HORIZONS]
            comps[c['name']][sym] = A.components(central)
            if c['name'] in A.MODES:
                mode = c['name']
                keep.setdefault(sym, {})[mode] = {(m['theta'], m['tau'], m['h']): m for m in central}
                triggers.setdefault(mode, {})[sym] = {t: [ser.dates[e['i']] for e in res['thetas'][t]['events']]
                                                      for t in (0.05, 0.10)}
                for t in A.CENTRAL_THETAS:
                    for ev, oc in res['thetas'][t]['oc']:
                        if oc['e'] is not None:
                            entries[sym].add(oc['e'])
                breakdown[sym][mode] = {name: fold_breakdown(ser, res, t, u, h, folds) for name, (t, u, h) in A.REPS.items()}
                for t in A.THETAS:
                    for ev, oc in res['thetas'][t]['oc']:
                        r = event_row(ser, ev, oc, res)
                        r['theta'] = t
                        if mode not in ev_writers:
                            ev_writers[mode] = GzCsv(os.path.join(out, 'events', f'{mode}-events.csv.gz'), list(r.keys()))
                        ev_writers[mode].row(r)
            del res
        timings[sym] = round(time.time() - t0, 3)
    for w in list(writers.values()) + list(ev_writers.values()):
        w.close()
    # ---- streams (central cells of the primary detectors) ----
    tw = None
    for sym in symbols:
        s = A.load_daily(daily_path(root, sym), sym, source=src[sym])
        for mode in A.MODES:
            for (t, u, h), m in sorted(keep[sym][mode].items()):
                for ev, oc, ce in m['_taken']:
                    tr = ce['trade']
                    r = {'symbol': sym, 'mode': mode, 'theta': t, 'tau': u, 'h': h, 'event_id': ev['id'], 'parent': ev['parent'],
                         'trigger_date': s.dates[ev['i']], 'entry_date': s.dates[oc['e']], 'entry_price': oc['E'],
                         'class': ce['cls'], 'exit_date': s.dates[tr['x']] if tr else '', 'exit_price': tr['X'] if tr else None,
                         'days': tr['days'] if tr else None, 'net': tr['net'] if tr else None,
                         'status': 'complete' if tr else 'censored (open at the last session)'}
                    if tw is None:
                        tw = GzCsv(os.path.join(out, 'streams', 'central-trades.csv.gz'), list(r.keys()))
                    tw.row(r)
    if tw:
        tw.close()
    timings['analysis_total'] = round(time.time() - t_all, 3)

    # ---- quality ----
    qrows = []
    for sym in symbols:
        c, f = cls[sym], facts[sym]
        qrows.append({'symbol': sym, 'source': src[sym], 'group': c['group'], 'groupReasons': '; '.join(c['groupReasons']),
                      'quality': c['quality'], 'firstSession': c['firstSession'], 'lastSession': c['lastSession'],
                      'sessions': c['sessions'], 'expectedSessions': c['expectedSessions'], 'missing': len(c['missingSessions']),
                      'lag': c['lag'], 'years': c['years'], 'short': c['short'],
                      'splitsApplied': ';'.join(f"{x['effectiveDate']}x{x.get('ratioText', x['ratio'])}" for x in f['splitsApplied']),
                      'discontinuities': ';'.join(f"{x['date']}x{x['factor']:.6f}" for x in c['discontinuities']),
                      'overnightMovesGe15': ';'.join(f"{x['date']}:{x['move']:+.3f}" for x in c['overnightMovesGe15']),
                      'unexplainedSplitGaps': ';'.join(f"{x['date']}:{x['ratio']:.3f}" for x in c['unexplainedSplitGaps']),
                      'ohlcInconsistent': len(c['ohlcInconsistent']),
                      'sparseSessions': f.get('sparseSessions'), 'staleSessions': f.get('staleSessions'),
                      'zeroVolume': f.get('zeroVolumeBars', f.get('zeroVolumeSessions')),
                      'tailRows': f.get('tailRows'), 'overlapDiffering': (f.get('overlap') or {}).get('differing')})
    write_csv(os.path.join(out, 'data', 'quality.csv'), list(qrows[0].keys()), qrows)
    write_json(os.path.join(out, 'data', 'classification.json'), cls)

    # ---- liquidity ----
    liq = {}
    for sym in symbols:
        s = A.load_daily(daily_path(root, sym), sym, source=src[sym])
        f = facts[sym]
        ce = {}
        for fname, a, b in folds:
            ea = sum(1 for d in cal if a <= d <= b)
            el = sum(1 for d in cal if a <= d <= b and d >= s.dates[0])
            ce[fname] = (ea, el)
        minute = src[sym] == 'MINUTE-LOCAL'
        lq = A.liquidity(s, sorted(entries[sym]), ce, folds, minute, scale=1.0 if minute else scale_daily,
                         quality_ok=cls[sym]['quality'] != 'QBLOCK', stale=cls[sym]['materiallyStale'])
        lq['sd01_label'] = A.sd01_label(lq)
        lq['minute'] = f.get('minute')
        liq[sym] = lq
    write_json(os.path.join(out, 'liquidity', 'liquidity.json'), liq)
    lcols = ['symbol', 'source', 'label', 'reasons', 'sd01_label', 'sd01_primary_rule', 'daily30', 'veryhigh', 'min_cohort_median',
             'min_cohort_p10', 'whole_median', 'whole_p10', 'scale'] + \
            [f'{f}_{k}' for f, _, _ in folds for k in ('status', 'median', 'p10', 'sessions')] + \
            ['windows', 'windows_ratio60_over_10pct', 'share_ratio60_over_10pct', 'median_ratio60', 'p90_ratio60',
             'median_ratio30', 'MINFLAG', 'MININSUF']
    lrows = []
    for sym in symbols:
        lq = liq[sym]
        r = {k: lq.get(k) for k in lcols}
        r['symbol'], r['source'], r['reasons'] = sym, src[sym], '; '.join(lq['reasons'])
        for f, _, _ in folds:
            for k in ('status', 'median', 'p10', 'sessions'):
                r[f'{f}_{k}'] = lq['cohorts'][f][k]
        lrows.append(r)
    write_csv(os.path.join(out, 'liquidity', 'liquidity.csv'), lcols, lrows)

    # ---- scores ----
    main = [s for s in symbols if cls[s]['group'] == 'MAIN']
    others = [s for s in symbols if cls[s]['group'] != 'MAIN']
    r1 = {m: {s: keep[s][m][(0.05, 0.05, 30)] for s in symbols} for m in A.MODES}
    local_cycles = {m: {s: r1[m][s]['events'] for s in symbols} for m in A.MODES}
    parents = {m: {s: r1[m][s]['parent_clusters'] for s in symbols} for m in A.MODES}
    det_scores = {}
    for m in A.MODES:
        det_scores[m] = A.score_table({s: comps[m][s] for s in main}, local_cycles[m])[0]
    apr_tb = lambda s: (-(comps['APR'][s]['C3'] if comps['APR'][s]['C3'] is not None else -math.inf), -local_cycles['APR'][s], s)
    cons, cons_rank, cons_order = A.consolidated(det_scores, W_PRIMARY, apr_tb)
    variants = {}
    for c in ('LOO-C1', 'LOO-C2', 'LOO-C3', 'LOO-C4', 'LOO-C5', 'available-only'):
        sc = {}
        for m in A.MODES:
            if c == 'available-only':
                sc[m] = A.score_table({s: comps[m][s] for s in main}, local_cycles[m], available_only=True)[0]
            else:
                use = tuple(x for x in A.COMPONENTS if x != c[4:])
                sc[m] = A.score_table({s: comps[m][s] for s in main}, local_cycles[m], use=use)[0]
        variants[c] = A.consolidated(sc, W_PRIMARY, apr_tb)[1]
    var_det = {}
    descriptive = {}
    for vname, mp in {**CONS_VARIANTS, **DESCRIPTIVE_VARIANTS}.items():
        sc = {m: A.score_table({s: comps[mp[m]][s] for s in main}, local_cycles[m])[0] for m in A.MODES}
        var_det[vname] = {m: {s: sc[m][s]['rank'] for s in main} for m in A.MODES}
        apr_tb_v = lambda s, mp=mp: (-(comps[mp['APR']][s]['C3'] if comps[mp['APR']][s]['C3'] is not None else -math.inf),
                                     -local_cycles['APR'][s], s)
        r = A.consolidated(sc, W_PRIMARY, apr_tb_v)[1]
        if vname in CONS_VARIANTS:
            variants[vname] = r
        else:
            descriptive[vname] = r
    for wname, w in W_VARIANTS.items():
        variants[wname] = A.consolidated(det_scores, w, apr_tb)[1]
    # common-period view: every analyzed symbol (MAIN + SHORT + NONCOMPARABLE) on 2019-01-02 → end
    cp_scores = {m: A.score_table({s: comps[f'{m}-cp'][s] for s in symbols}, local_cycles[m])[0] for m in A.MODES}
    cp_cons, cp_rank, _ = A.consolidated(cp_scores, W_PRIMARY, apr_tb)
    # placement of non-MAIN names among MAIN
    placed = {}
    for s in others:
        ps = {m: A.placed_score({k: comps[m][k] for k in main}, comps[m][s]) for m in A.MODES}
        sc = sum(W_PRIMARY[m] * ps[m][0] for m in A.MODES)
        placed[s] = {'score': sc, 'would_be_rank': 1 + sum(1 for k in main if cons[k] > sc),
                     'detector_scores': {m: ps[m][0] for m in A.MODES},
                     'detector_would_be': {m: 1 + sum(1 for k in main if det_scores[m][k]['score'] > ps[m][0]) for m in A.MODES}}
    # alternative rankings per detector (MAIN only)
    def rank_by(values, higher=True):
        keys = sorted(values, key=lambda k: ((0, -values[k] if higher else values[k]) if values[k] is not None else (1, 0), k))
        return {k: i + 1 for i, k in enumerate(keys)}
    alt = {}
    for m in A.MODES:
        cp = {s: comps[m][s] for s in main}
        alt[m] = {'frequency': rank_by({s: cp[s]['C1'] for s in main}),
                  'recovery_probability': rank_by({s: cp[s]['C2'] for s in main}),
                  'recovery_speed': rank_by({s: cp[s]['speed'] for s in main}, higher=False),
                  'productivity': rank_by({s: cp[s]['C3'] for s in main}),
                  'downside_tail': rank_by({s: cp[s]['C4'] for s in main}),
                  'temporal_consistency': rank_by({s: cp[s]['C5'] for s in main})}
    appr_rank = rank_by({s: appreciation[s]['cagr'] for s in main})
    # confidence, profile, concentration
    lv = {'LOW': 0, 'MEDIUM': 1, 'HIGH': 2}
    inv = {0: 'LOW', 1: 'MEDIUM', 2: 'HIGH'}

    def confidence(s, m):
        cp = comps[m][s]
        un = [c for c in A.COMPONENTS if cp[c] is None]
        lc = local_cycles[m][s]
        q = cls[s]['quality']
        if lc < 10 or len(un) >= 2 or q == 'QBLOCK':
            return 'LOW'
        if lc < 20 or len(un) == 1 or q == 'QREVIEW':
            return 'MEDIUM'
        return 'HIGH'
    c1_med = {m: A.med([comps[m][s]['C1'] for s in main if comps[m][s]['C1'] is not None]) for m in A.MODES}
    sp_med = {m: A.med([comps[m][s]['speed'] for s in main if comps[m][s]['speed'] is not None]) for m in A.MODES}
    table = []
    for s in symbols:
        row = {'symbol': s, 'source': src[s], 'group': cls[s]['group'], 'groupReasons': cls[s]['groupReasons'],
               'quality': cls[s]['quality'], 'first': cls[s]['firstSession'], 'last': cls[s]['lastSession'],
               'years': cls[s]['years'], 'lag': cls[s]['lag'], 'liquidity': liq[s]['label'], 'liq_reasons': liq[s]['reasons'],
               'sd01_liquidity': liq[s]['sd01_label'], 'min_cohort_median': liq[s]['min_cohort_median'],
               'reference': s in REFERENCE, 'appreciation': appreciation[s]}
        if s in cons:
            row['cons_rank'] = cons_rank[s]
            row['cons_score'] = cons[s]
        else:
            row['cons_rank'] = None
            row['cons_score'] = placed[s]['score']
            row['would_be_rank'] = placed[s]['would_be_rank']
        row['cp_rank'] = cp_rank[s]
        row['cp_score'] = cp_cons[s]
        confs = []
        for m in A.MODES:
            cp = comps[m][s]
            d = {'C': {c: cp[c] for c in A.COMPONENTS}, 'speed': cp['speed'], 'local_cycles': local_cycles[m][s],
                 'parent_clusters': parents[m][s], 'unavailable': [c for c in A.COMPONENTS if cp[c] is None],
                 'confidence': confidence(s, m)}
            if s in det_scores[m]:
                d['score'] = det_scores[m][s]['score']
                d['rank'] = det_scores[m][s]['rank']
                d['pct'] = det_scores[m][s]['pct']
                d['alt'] = {k: alt[m][k][s] for k in alt[m]}
            else:
                d['score'] = placed[s]['detector_scores'][m]
                d['rank'] = None
                d['would_be_rank'] = placed[s]['detector_would_be'][m]
            if cp['C1'] is None or cp['speed'] is None:
                d['profile'] = 'insufficient'
            else:
                d['profile'] = f"{'frequent' if cp['C1'] >= c1_med[m] else 'infrequent'} & {'fast' if cp['speed'] <= sp_med[m] else 'slow'}"
            R1 = r1[m][s]
            d['R1'] = {k: R1[k] for k in ('events', 'parent_clusters', 'hits', 'fails', 'censored', 'hit_rate', 'hit_rate_lo',
                                          'hit_rate_hi', 'hit_rate_eff_lo', 'hit_rate_eff_hi', 'effective_episodes',
                                          'stream_taken', 'stream_complete', 'stream_censored', 'stream_missed',
                                          'stream_net', 'stream_days', 'stream_net_per_day', 'stream_losses',
                                          'stream_win_rate', 'stream_utilization', 'stream_annual_net', 'hold_median',
                                          'long_hold_share', 'path_mae_p10', 'path_mae_median', 'mae_worst',
                                          'cond_median_hit_days', 'km_hit_prob', 'first_in_parent_events', 'first_hit_rate',
                                          'later_in_parent_events', 'later_hit_rate', 'first_net_mean', 'later_net_mean',
                                          'open_unrealized', 'freq_per_year')}
            by_parent = {}
            for ev, oc, ce in R1['_taken']:
                if ce['trade']:
                    by_parent[ev['parent']] = by_parent.get(ev['parent'], 0.0) + ce['trade']['net']
            tot = sum(by_parent.values())
            top_p = max(by_parent, key=lambda k: (by_parent[k], k)) if by_parent else None
            d['top_parent_share'] = (by_parent[top_p] / tot) if (top_p and tot > 0) else None
            confs.append(lv[d['confidence']])
            row[m] = d
        row['confidence'] = inv[sorted(confs)[1]]
        row['instability'] = None
        table.append(row)
    # year concentration (R1 stream by exit year) per detector
    for row in table:
        s = A.load_daily(daily_path(root, row['symbol']), row['symbol'], source=src[row['symbol']])
        for m in A.MODES:
            by_year = {}
            for ev, oc, ce in r1[m][row['symbol']]['_taken']:
                if ce['trade']:
                    y = s.dates[ce['trade']['x']][:4]
                    by_year[y] = by_year.get(y, 0.0) + ce['trade']['net']
            tot = sum(by_year.values())
            ty = max(by_year, key=lambda y: (by_year[y], y)) if by_year else None
            row[m]['r1_net_by_exit_year'] = by_year
            row[m]['r1_top_year'] = ty
            row[m]['r1_top_year_share'] = (by_year[ty] / tot) if (ty and tot > 0) else None
            row[m]['conc_flag'] = bool(row[m]['r1_top_year_share'] is not None and row[m]['r1_top_year_share'] >= 0.5)
    # instability over the consolidated methodological variants (MAIN)
    for row in table:
        s = row['symbol']
        if s not in cons_rank:
            continue
        rk = {'primary': cons_rank[s], **{v: variants[v][s] for v in variants}}
        row['variant_ranks'] = rk
        row['descriptive_ranks'] = {v: descriptive[v][s] for v in descriptive}
        row['rank_min'], row['rank_max'] = min(rk.values()), max(rk.values())
        row['instability'] = row['rank_max'] - row['rank_min']
        row['appreciation_rank'] = appr_rank[s]
        for m in A.MODES:
            row[m]['variant_ranks'] = {v: var_det[v][m][s] for v in var_det}
    score_med = A.med([cons[s] for s in main])
    write_json(os.path.join(out, 'scores', 'scores.json'), {
        'rule': 'PROTOCOL.md §9: per detector, score = mean of five percentiles (C1–C5 medians over the 36 central cells, '
                'MAIN group); consolidated = 1/3 R-H + 1/3 HYS + 1/3 APR; ties: higher APR C3, more APR local cycles, ticker',
        'consolidated_median': score_med, 'main': main, 'others': others, 'c1_median': c1_med, 'speed_median': sp_med,
        'variants': list(variants), 'descriptive_variants': list(descriptive),
        'table': sorted(table, key=lambda r: (r['cons_rank'] is None, r['cons_rank'] or 0, -(r['cons_score'] or 0), r['symbol']))},)
    for c in CONFIGS:
        write_json(os.path.join(out, 'scores', 'components', f'{c["name"]}.json'), comps[c['name']])
    write_json(os.path.join(out, 'detectors', 'summary.json'), detsum)
    write_json(os.path.join(out, 'regime', 'folds.json'), breakdown)
    # flat rankings CSV
    rrows = []
    for row in sorted(table, key=lambda r: (r['cons_rank'] is None, r['cons_rank'] or 0, -(r['cons_score'] or 0), r['symbol'])):
        x = {k: row.get(k) for k in ('cons_rank', 'symbol', 'group', 'cons_score', 'would_be_rank', 'cp_rank', 'source',
                                     'quality', 'liquidity', 'sd01_liquidity', 'confidence', 'instability', 'rank_min',
                                     'rank_max', 'first', 'last', 'years', 'lag', 'min_cohort_median', 'reference')}
        x['appreciation_cagr'] = row['appreciation']['cagr']
        x['appreciation_total'] = row['appreciation']['total']
        for m in A.MODES:
            d = row[m]
            x[f'{m}_rank'] = d.get('rank')
            x[f'{m}_would_be'] = d.get('would_be_rank')
            x[f'{m}_score'] = d['score']
            for c in A.COMPONENTS:
                x[f'{m}_{c}'] = d['C'][c]
                x[f'{m}_pct_{c}'] = (d.get('pct') or {}).get(c)
            x[f'{m}_speed'] = d['speed']
            x[f'{m}_local_cycles'] = d['local_cycles']
            x[f'{m}_parent_clusters'] = d['parent_clusters']
            x[f'{m}_confidence'] = d['confidence']
            x[f'{m}_profile'] = d['profile']
            for k in ('hits', 'fails', 'censored', 'hit_rate', 'stream_net', 'stream_net_per_day', 'stream_utilization',
                      'path_mae_p10', 'cond_median_hit_days', 'stream_complete', 'stream_losses'):
                x[f'{m}_R1_{k}'] = d['R1'][k]
            x[f'{m}_conc_flag'] = d['conc_flag']
            for k, v in (d.get('alt') or {}).items():
                x[f'{m}_alt_{k}'] = v
        for v, rk in (row.get('variant_ranks') or {}).items():
            x[f'var_{v}'] = rk
        for v, rk in (row.get('descriptive_ranks') or {}).items():
            x[f'desc_{v}'] = rk
        rrows.append(x)
    hdr = []
    for r in rrows:
        for k in r:
            if k not in hdr:
                hdr.append(k)
    write_csv(os.path.join(out, 'scores', 'rankings.csv'), hdr, rrows)

    # ---- annual table ----
    arows = []
    for sym in symbols:
        s = A.load_daily(daily_path(root, sym), sym, source=src[sym])
        for y in range(2016, int(end[:4]) + 1):
            ys = str(y)
            r = {'symbol': sym, 'year': y}
            for m in A.MODES:
                r[f'{m}_events_5'] = sum(1 for d in triggers[m][sym][0.05] if d[:4] == ys)
                r[f'{m}_events_10'] = sum(1 for d in triggers[m][sym][0.10] if d[:4] == ys)
                for name, (t, u, h) in A.REPS.items():
                    mm = keep[sym][m][(t, u, h)]
                    nets = [ce['trade']['net'] for ev, oc, ce in mm['_taken'] if ce['trade'] and s.dates[ce['trade']['x']][:4] == ys]
                    r[f'{m}_{name}_net_exit_year'] = sum(nets)
                    r[f'{m}_{name}_trades_exit_year'] = len(nets)
            arows.append(r)
    write_csv(os.path.join(out, 'annual', 'annual.csv'), list(arows[0].keys()), arows)

    # ---- complementarity (θ 5 %, 10 %; primary detectors; every analyzed symbol) ----
    all_dates = sorted(set(cal))
    idx = {d: i for i, d in enumerate(all_dates)}
    compl = {'symbols': symbols, 'modes': {}}
    nsess = {sym: cls[sym]['sessions'] for sym in symbols}
    for m in A.MODES:
        compl['modes'][m] = {}
        for t in (0.05, 0.10):
            trig = {sym: sorted(idx[d] for d in triggers[m][sym][t]) for sym in symbols}
            elig = {sym: max(1, nsess[sym] - 60) for sym in symbols}
            summ = {}
            for w in (0, 1, 5):
                frac, lift = {}, {}
                for a in symbols:
                    frac[a], lift[a] = {}, {}
                    na = len(trig[a])
                    for b in symbols:
                        if a == b:
                            continue
                        tb = trig[b]
                        hit = 0
                        for x in trig[a]:
                            k = bisect.bisect_left(tb, x - w)
                            if k < len(tb) and tb[k] <= x + w:
                                hit += 1
                        f = hit / na if na else None
                        pb = len(tb) / elig[b]
                        ex = 1 - (1 - pb) ** (2 * w + 1)
                        frac[a][b] = f
                        lift[a][b] = (f / ex) if (f is not None and ex > 0) else None
                for kind, mat in (('fraction', frac), ('lift', lift)):
                    g = GzCsv(os.path.join(out, 'complementarity', f'{m}-theta{A.pct_label(t)}-w{w}-{kind}.csv.gz'),
                              ['A\\B'] + symbols)
                    for a in symbols:
                        g.row({'A\\B': a, **{b: mat[a].get(b) for b in symbols}})
                    g.close()
                summ[f'w{w}'] = {a: {'mean_fraction': A.med([v for v in frac[a].values() if v is not None]),
                                     'mean_lift': (sum(v for v in lift[a].values() if v is not None) /
                                                   max(1, sum(1 for v in lift[a].values() if v is not None)))}
                                 for a in symbols}
            # broad clustering at ±5 sessions
            thresh = math.ceil(0.5 * len(symbols))
            broad, broad_dates = {}, set()
            for a in symbols:
                nb = 0
                for x in trig[a]:
                    k = 0
                    for b in symbols:
                        tb = trig[b]
                        j = bisect.bisect_left(tb, x - 5)
                        if j < len(tb) and tb[j] <= x + 5:
                            k += 1
                    if k >= thresh:
                        nb += 1
                        broad_dates.add(all_dates[x])
                broad[a] = {'events': len(trig[a]), 'broad': nb, 'share': nb / len(trig[a]) if trig[a] else None}
            periods = []
            for d in sorted(broad_dates):
                if periods and idx[d] - idx[periods[-1][1]] <= 5:
                    periods[-1][1] = d
                else:
                    periods.append([d, d])
            compl['modes'][m][A.pct_label(t)] = {'counts': {a: len(trig[a]) for a in symbols}, 'summary': summ,
                                                 'broad': {'threshold_symbols': thresh, 'per_symbol': broad, 'periods': periods}}
        # asymmetric blocking: share of A's 5 % triggers inside B's R1 occupied intervals
        occ = {}
        for b in symbols:
            s = A.load_daily(daily_path(root, b), b, source=src[b])
            occ[b] = [(s.dates[oc['e']], s.dates[ce['trade']['x']] if ce['trade'] else '9999-12-31')
                      for ev, oc, ce in r1[m][b]['_taken']]
        g = GzCsv(os.path.join(out, 'complementarity', f'{m}-theta5-in-R1-occupied-fraction.csv.gz'), ['A\\B'] + symbols)
        occ_mean = {}
        for a in symbols:
            ta = triggers[m][a][0.05]
            row = {'A\\B': a}
            vals = []
            for b in symbols:
                if a == b:
                    continue
                v = (sum(1 for d in ta if any(e0 <= d < e1 for e0, e1 in occ[b])) / len(ta)) if ta else None
                row[b] = v
                if v is not None:
                    vals.append(v)
            g.row(row)
            occ_mean[a] = (sum(vals) / len(vals)) if vals else None
        g.close()
        compl['modes'][m]['occupied_mean'] = occ_mean
    write_json(os.path.join(out, 'complementarity', 'complementarity.json'), compl)
    write_json(os.path.join(out, 'context', 'appreciation.json'), appreciation)
    timings['total'] = round(time.time() - t_all, 3)
    return {'symbols': symbols, 'timings': timings}


# ----------------------------------------------------------------------------------------------------------------------
# candidates (PROTOCOL.md §10) — after the optional minute check

def candidates(root):
    sc = jload((os.path.join(root, SD, 'results', 'scores', 'scores.json')))
    mc_path = os.path.join(root, SD, 'results', 'liquidity', 'minute-check.json')
    mc = jload((mc_path)) if os.path.exists(mc_path) else {'results': {}}
    table = sc['table']
    med = sc['consolidated_median']
    rows = {r['symbol']: r for r in table}

    def eff_label(r):
        lab = r['liquidity']
        if lab == 'DAILY-PASS':
            m = mc['results'].get(r['symbol'])
            if m is None:
                return 'DAILY-PASS (minute check pending)'
            return m['label']
        return lab
    main = [r for r in table if r['group'] == 'MAIN']
    main.sort(key=lambda r: r['cons_rank'])
    eligible, review_liq = [], []
    for r in main:
        lab = eff_label(r)
        ok_liq = lab == 'CLEAR PASS' or lab.startswith('DAILY-PASS') or lab == 'CLEAR PASS (minute-verified)'
        if r['cons_score'] > med and r['confidence'] != 'LOW' and r['quality'] != 'QBLOCK':
            if ok_liq:
                eligible.append(r['symbol'])
            elif lab == 'REVIEW' or lab.startswith('REVIEW'):
                review_liq.append(r['symbol'])
    tierA, tierB, reserve = eligible[:15], eligible[15:20], eligible[20:30]
    in_tiers = set(tierA + tierB)
    divergent = []
    for r in main:
        tops = [m for m in A.MODES if r[m].get('rank') is not None and r[m]['rank'] <= 15]
        if tops and r['symbol'] not in in_tiers:
            divergent.append({'symbol': r['symbol'], 'top15_detectors': tops, 'cons_rank': r['cons_rank'],
                              'liquidity': eff_label(r), 'confidence': r['confidence']})
    short = [{'symbol': r['symbol'], 'would_be_rank': r['would_be_rank'], 'group': r['group'],
              'reasons': r['groupReasons'], 'liquidity': eff_label(r), 'years': r['years']}
             for r in table if r['group'] != 'MAIN' and r.get('would_be_rank') is not None and r['would_be_rank'] <= 20]
    out = {'rule': 'PROTOCOL.md §10: MAIN group, consolidated score > median, confidence ≠ LOW, not QBLOCK, liquidity CLEAR '
                   'PASS or DAILY-PASS (minute check not flagged); Tier A = first 15 (A-core 1–12, A-ext 13–15), Tier B = '
                   '16–20, reserve = 21–30; review lists: REVIEW liquidity above median, divergent single-detector top-15 '
                   'names outside the tiers, non-MAIN names with a would-be rank ≤ 20. No forced inclusion; owner decides.',
           'tierA_core': tierA[:12], 'tierA_ext': tierA[12:15], 'tierB': tierB, 'reserve': reserve,
           'review_liquidity': review_liq, 'review_divergent': divergent, 'review_nonmain': short,
           'effective_liquidity': {r['symbol']: eff_label(r) for r in table}, 'eligible_count': len(eligible)}
    write_json(os.path.join(root, SD, 'results', 'candidates', 'candidates.json'), out)
    print(json.dumps({k: v for k, v in out.items() if k not in ('effective_liquidity', 'rule')}, indent=1))


def minuteplan(root):
    """Serious daily-only contenders (frozen rule): DAILY-PASS and consolidated rank ≤ 30 (MAIN) or would-be rank ≤ 30;
    windows = their distinct primary entry sessions (central θ, three detectors)."""
    sc = jload((os.path.join(root, SD, 'results', 'scores', 'scores.json')))
    plan = {}
    for r in sc['table']:
        if r['source'] != 'DAILY-ALPACA' or r['liquidity'] != 'DAILY-PASS':
            continue
        rk = r['cons_rank'] if r['cons_rank'] is not None else r.get('would_be_rank')
        if rk is None or rk > 30:
            continue
        sym = r['symbol']
        s = A.load_daily(daily_path(root, sym), sym, source='DAILY-ALPACA')
        ent = set()
        for m in A.MODES:
            res = A.analyze_symbol(s, L=60, mode=m, init='cross', thetas=A.CENTRAL_THETAS, folds=A.folds_sd02(s.dates[-1]))
            for t in A.CENTRAL_THETAS:
                for ev, oc in res['thetas'][t]['oc']:
                    if oc['e'] is not None:
                        ent.add(s.dates[oc['e']])
        plan[sym] = {'rank': rk, 'windows': sorted(ent)}
    write_json(os.path.join(root, SD, 'results', 'liquidity', 'minute-plan.json'), plan)
    print(json.dumps({k: len(v['windows']) for k, v in plan.items()}))


def minutecheck(root):
    """First-hour turnover from the acquired 1Min windows (DATA_MANIFEST minuteCheck) → label upgrade rule."""
    man = jload((os.path.join(root, SD, 'inputs', 'DATA_MANIFEST_MINUTECHECK.json')))
    plan = jload((os.path.join(root, SD, 'results', 'liquidity', 'minute-plan.json')))
    liq = jload((os.path.join(root, SD, 'results', 'liquidity', 'liquidity.json')))
    from zoneinfo import ZoneInfo
    import datetime as dt
    ny = ZoneInfo('America/New_York')
    out = {}
    for sym, spec in sorted(man['files'].items()):
        p = os.path.join(root, spec['file'])
        if _sha(p) != spec['sha256']:
            raise SystemExit(f'{sym}: minute-check file differs from manifest')
        data = jload((p))
        windows = []
        for d in plan[sym]['windows']:
            bars = data['windows'].get(d) or []
            o = dt.datetime.fromisoformat(f'{d}T09:30:00').replace(tzinfo=ny).timestamp()
            dv60 = dv30 = 0.0
            nb = 0
            for b in bars:
                t = dt.datetime.fromisoformat(b['t'].replace('Z', '+00:00')).timestamp()
                if o <= t < o + 3600:
                    x = (b['o'] + b['h'] + b['l'] + b['c']) / 4 * b['v']
                    dv60 += x
                    nb += 1
                    if t < o + 1800:
                        dv30 += x
            windows.append({'date': d, 'bars': nb, 'dv60': dv60, 'dv30': dv30,
                            'ratio60': (A.PRINCIPAL / dv60) if dv60 > 0 else math.inf,
                            'ratio30': (A.PRINCIPAL / dv30) if dv30 > 0 else math.inf})
        nw = len(windows)
        over = sum(1 for w in windows if w['ratio60'] > 0.10)
        minflag = nw >= 10 and over / nw > 0.25
        mininsuf = nw < 10
        veryhigh = liq[sym]['veryhigh']
        if minflag:
            label = 'REVIEW (MINFLAG)'
        elif mininsuf and not (veryhigh and over == 0):
            label = 'REVIEW (MININSUF)'
        else:
            label = 'CLEAR PASS (minute-verified)'
        fin = [w['ratio60'] for w in windows if math.isfinite(w['ratio60'])]
        out[sym] = {'windows': nw, 'over10pct': over, 'MINFLAG': minflag, 'MININSUF': mininsuf, 'label': label,
                    'median_ratio60': A.med(fin), 'p90_ratio60': A.quantile(fin, 0.9),
                    'median_dv60': A.med([w['dv60'] for w in windows]), 'median_ratio30':
                        A.med([w['ratio30'] for w in windows if math.isfinite(w['ratio30'])]),
                    'windows_detail': windows}
    write_json(os.path.join(root, SD, 'results', 'liquidity', 'minute-check.json'),
               {'rule': 'PROTOCOL.md §8.4: ratio60 = $100k ÷ Σ (O+H+L+C)/4 × volume of the 09:30–10:29 ET 1Min SIP bars of '
                        'each distinct entry session; MINFLAG = ratio > 10 % in > 25 % of ≥ 10 windows → REVIEW; < 10 windows → '
                        'REVIEW unless every covered cohort median ≥ $100M and no window > 10 %; else CLEAR PASS (minute-verified)',
                'results': out})
    print(json.dumps({k: (v['label'], v['windows'], v['median_ratio60']) for k, v in out.items()}, indent=1))


# ----------------------------------------------------------------------------------------------------------------------
# bridge decomposition (PROTOCOL.md §6)

def bridge(root):
    man, uni, cal, end, src, ov = load_inputs(root)
    sd01_tab = {r['symbol']: r for r in jload((os.path.join(root, SD01, 'results', 'scores', 'scores.json')))['table']}
    syms = sorted(sd01_tab)
    out = {'symbols': len(syms)}
    # prefix identity: SD02 full-history daily rows ≤ 2024-12-31 = SD01 D24 daily rows (raw columns)
    cols = ('date', 'open', 'high', 'low', 'close', 'volume', 'dollar_volume', 'bars', 'dv30', 'dv60')
    ident, diffs = 0, {}
    for s in syms:
        a = A.read_daily_rows(os.path.join(root, SD01, 'cache', 'daily', f'{s}.csv'))
        b = A.read_daily_rows(daily_path(root, s), end='2024-12-31')
        da = [tuple(r[c] for c in cols) for r in a]
        db = [tuple(r[c] for c in cols) for r in b]
        fa = [r['split_factor'] for r in a]
        fb = [r['split_factor'] for r in b]
        if da == db and [float(x) for x in fa] == [float(x) for x in fb]:
            ident += 1
        else:
            diffs[s] = {'rows_sd01': len(da), 'rows_sd02': len(db),
                        'first_diff': next((i for i, (x, y) in enumerate(zip(da, db)) if x != y), None)}
    out['prefix_identity'] = {'identical': ident, 'differing': diffs}
    # step scores on D24 (F1–F4) and full history, among the 67
    def scores_for(load, mode, init, folds):
        comps, lc = {}, {}
        for s in syms:
            ser = load(s)
            res = A.analyze_symbol(ser, L=60, mode=mode, init=init, folds=folds)
            cells = [A.cell_metrics(ser, res, t, u, h) for t in A.CENTRAL_THETAS for u in A.CENTRAL_TAUS for h in A.CENTRAL_HORIZONS]
            comps[s] = A.components(cells)
            r1 = A.cell_metrics(ser, res, 0.05, 0.05, 30)
            lc[s] = (r1['events'], r1['unique_episodes'])
        return comps, lc
    d24 = lambda s: A.load_daily(os.path.join(root, SD01, 'cache', 'daily', f'{s}.csv'), s)
    full = lambda s: A.load_daily(daily_path(root, s), s)
    steps = {}
    folds_full = A.folds_sd02(end)
    for name, load, mode, init, folds in (
            ('B0-RH-legacy-D24', d24, 'RH', 'legacy', A.FOLDS_LEGACY), ('B0-HYS-legacy-D24', d24, 'HYS', 'legacy', A.FOLDS_LEGACY),
            ('B1-RH-cross-D24', d24, 'RH', 'cross', A.FOLDS_LEGACY), ('B1-HYS-cross-D24', d24, 'HYS', 'cross', A.FOLDS_LEGACY),
            ('B2-APR-cross-D24', d24, 'APR', 'cross', A.FOLDS_LEGACY),
            ('B3-RH-full67', full, 'RH', 'cross', folds_full), ('B3-HYS-full67', full, 'HYS', 'cross', folds_full),
            ('B3-APR-full67', full, 'APR', 'cross', folds_full)):
        comps, lc = scores_for(load, mode, init, folds)
        base = {s: (sd01_tab[s]['baseline_episodes'] if init == 'legacy' and mode == 'RH' else lc[s][0]) for s in syms}
        sc, order = A.score_table(comps, base)
        steps[name] = {s: {'rank': sc[s]['rank'], 'score': sc[s]['score'], 'events5': lc[s][0],
                           'parents5': lc[s][1], 'C': {c: comps[s][c] for c in A.COMPONENTS}} for s in syms}
    # consolidated on D24 and on full history among the 67
    def cons_of(rh, hys, apr):
        det = {'RH': {s: {'score': steps[rh][s]['score']} for s in syms}, 'HYS': {s: {'score': steps[hys][s]['score']} for s in syms},
               'APR': {s: {'score': steps[apr][s]['score']} for s in syms}}
        tb = lambda s: (-(steps[apr][s]['C']['C3'] if steps[apr][s]['C']['C3'] is not None else -math.inf), -steps[apr][s]['events5'], s)
        return A.consolidated(det, W_PRIMARY, tb)[1]
    out['steps'] = steps
    out['consolidated'] = {'B2-cons-D24': cons_of('B1-RH-cross-D24', 'B1-HYS-cross-D24', 'B2-APR-cross-D24'),
                           'B3-cons-full67': cons_of('B3-RH-full67', 'B3-HYS-full67', 'B3-APR-full67')}
    # B4: ranks of the 67 in the expanded MAIN universe (from scores.json)
    sc = jload((os.path.join(root, SD, 'results', 'scores', 'scores.json')))
    b4 = {r['symbol']: {'cons_rank': r['cons_rank'], 'RH': r['RH'].get('rank'), 'HYS': r['HYS'].get('rank'),
                        'APR': r['APR'].get('rank'), 'group': r['group']} for r in sc['table'] if r['symbol'] in sd01_tab}
    out['B4_expanded'] = b4
    out['sd01_rank'] = {s: sd01_tab[s]['rank'] for s in syms}
    out['sd01_hys_rank'] = {s: sd01_tab[s]['ranks']['HYS'] for s in syms}
    write_json(os.path.join(root, SD, 'results', 'bridge', 'decomposition.json'), out)
    print(json.dumps({'prefix_identity': ident, 'differing': list(diffs)}))


# ----------------------------------------------------------------------------------------------------------------------
# causality (PROTOCOL.md §11): truncated prefixes and future mutation on real data, all three detectors

CAUSAL_SYMBOLS = ('AGG', 'DE', 'GDX', 'IYT', 'TSLA', 'XLF', 'AAPL', 'NVDA', 'USO')
CUTOFFS = ('2019-12-31', '2023-12-29', '2025-12-31')


def causality(root):
    man, uni, cal, end, src, ov = load_inputs(root)
    folds = A.folds_sd02(end)
    rep = {}
    rng = random.Random(20261209)
    for sym in CAUSAL_SYMBOLS:
        if sym not in src:
            continue
        s = A.load_daily(daily_path(root, sym), sym, source=src[sym])
        rep[sym] = {}
        for mode in A.MODES:
            rf = A.analyze_symbol(s, L=60, mode=mode, folds=folds)
            for cut_date in CUTOFFS:
                cut = bisect.bisect_right(s.dates, cut_date)
                rows = [{'date': s.dates[i], 'open': s.O[i], 'high': s.Hi[i], 'low': s.Lo[i], 'close': s.C[i]} for i in range(cut)]
                p = A.build_series(sym, rows, discontinuities={})
                rp = A.analyze_symbol(p, L=60, mode=mode, folds=folds)
                same_ev = all([(e['i'], e['H_ev']) for e in rp['thetas'][t]['events']] ==
                              [(e['i'], e['H_ev']) for e in rf['thetas'][t]['events'] if e['i'] < cut] for t in A.THETAS)
                same_rearm = all([(e['i'], e['rearm']) for e in rp['thetas'][t]['events'] if e['rearm'] is not None] ==
                                 [(e['i'], e['rearm']) for e in rf['thetas'][t]['events'] if e['rearm'] is not None and e['rearm'] < cut]
                                 for t in A.THETAS)
                checked = mism = 0
                for t in A.THETAS:
                    fo = {ev['i']: oc for ev, oc in rf['thetas'][t]['oc']}
                    for ev, oc in rp['thetas'][t]['oc']:
                        if oc['e'] is None:
                            continue
                        for u in A.TAUS:
                            for h in A.HORIZONS:
                                a = A.cell_event(p, oc, u, h)
                                if a['trade'] is None:
                                    continue
                                b = A.cell_event(s, fo[ev['i']], u, h)
                                checked += 1
                                if (a['cls'], a['path_mae'], a['trade']) != (b['cls'], b['path_mae'], b['trade']):
                                    mism += 1
                # future mutation: prices after the cutoff multiplied by random factors
                mut = [dict(r) for r in rows] + [{'date': s.dates[i], 'open': s.O[i] * f, 'high': s.Hi[i] * f, 'low': s.Lo[i] * f,
                                                   'close': s.C[i] * f} for i in range(cut, s.N) for f in (rng.uniform(0.5, 1.5),)]
                q = A.build_series(sym, mut, discontinuities={})
                rq = A.analyze_symbol(q, L=60, mode=mode, folds=folds)
                same_mut = all([(e['i'], e['H_ev']) for e in rq['thetas'][t]['events'] if e['i'] < cut] ==
                               [(e['i'], e['H_ev']) for e in rf['thetas'][t]['events'] if e['i'] < cut] for t in A.THETAS)
                rep[sym][f'{mode}@{cut_date}'] = {'events_identical': same_ev, 'rearms_identical': same_rearm,
                                                  'completed_outcomes_checked': checked, 'mismatches': mism,
                                                  'future_mutation_events_identical': same_mut}
    ok = all(v['events_identical'] and v['rearms_identical'] and v['mismatches'] == 0 and v['future_mutation_events_identical']
             for x in rep.values() for v in x.values())
    write_json(os.path.join(root, SD, 'results', 'checks', 'causality.json'), {'pass': ok, 'symbols': rep})
    print(json.dumps({'pass': ok, 'checks': sum(len(x) for x in rep.values()),
                      'outcomes': sum(v['completed_outcomes_checked'] for x in rep.values() for v in x.values())}))
    return ok


def _sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def tree_hashes(d):
    out = {}
    for base, _, files in os.walk(d):
        for f in files:
            p = os.path.join(base, f)
            out[os.path.relpath(p, d)] = _sha(p)
    return out


def main():
    cmd, root = sys.argv[1], os.path.abspath(sys.argv[2])
    args = sys.argv[3:]
    if cmd == 'analyze':
        only = args[args.index('--symbols') + 1].split(',') if '--symbols' in args else None
        out = os.path.abspath(args[args.index('--out') + 1]) if '--out' in args else os.path.join(root, SD, 'results')
        r = analyze(root, out, only)
        write_json(os.path.join(out, 'runlog', f'analyze-{"all" if only is None else "subset"}.json'),
                   {'symbols': len(r['symbols']), 'timings': r['timings']})
        print(json.dumps({k: v for k, v in r['timings'].items() if k in ('analysis_total', 'total')}))
    elif cmd == 'bridge':
        bridge(root)
    elif cmd == 'causality':
        sys.exit(0 if causality(root) else 1)
    elif cmd == 'candidates':
        candidates(root)
    elif cmd == 'minuteplan':
        minuteplan(root)
    elif cmd == 'minutecheck':
        minutecheck(root)
    elif cmd == 'determinism':
        scratch = os.path.abspath(args[0])
        analyze(root, scratch)
        committed = tree_hashes(os.path.join(root, SD, 'results'))
        fresh = tree_hashes(scratch)
        keys = sorted(k for k in fresh if not k.startswith('runlog'))
        diff = [k for k in keys if committed.get(k) != fresh[k]]
        res = {'files': len(keys), 'differing': diff, 'identical': not diff}
        write_json(os.path.join(root, SD, 'results', 'checks', 'determinism.json'), res)
        print(json.dumps(res))
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
