#!/usr/bin/env python3
"""MSD1 SD01 — the analysis driver (PROTOCOL.md §3–§8, §11). Reads only the extractor's daily tables
(<sd>/cache/daily/<SYM>.csv, built from the audited D24 doors) and its extraction facts; writes results/.

  python3 -I tools/multi-security-d1-pool/sd01/run.py analyze  <repo> [--symbols A,B,C] [--out <dir>]
  python3 -I tools/multi-security-d1-pool/sd01/run.py causality <repo>
  python3 -I tools/multi-security-d1-pool/sd01/run.py determinism <repo> <scratch-dir>

Configurations: primary (L60, R-H), L20, L120 (R-H), HYS (L60), L2020O (L60, R-H, events triggered in 2020 removed;
central cells only). Deterministic: no randomness; explicit sort orders; floats written with repr.
"""
import csv, gzip, hashlib, io, json, math, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sd01 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery01'
CONFIGS = {'primary': (60, 'RH', None), 'L20': (20, 'RH', None), 'L120': (120, 'RH', None), 'HYS': (60, 'HYS', None),
           'L2020O': (60, 'RH', lambda d: not d.startswith('2020'))}
INCUMBENTS = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')
CELL_SKIP = ('_taken',)


def fmt(v):
    if v is None:
        return ''
    if isinstance(v, bool):
        return '1' if v else '0'
    if isinstance(v, float):
        if math.isinf(v):
            return 'inf' if v > 0 else '-inf'
        return repr(v)
    return str(v)


def write_csv(path, header, rows, gz=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\n')
    w.writerow(header)
    for r in rows:
        w.writerow([fmt(r.get(h)) if isinstance(r, dict) else fmt(x) for h, x in zip(header, r if not isinstance(r, dict) else header)])
    data = buf.getvalue().encode()
    if gz:
        with open(path, 'wb') as f:
            with gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9) as g:
                g.write(data)
    else:
        with open(path, 'wb') as f:
            f.write(data)


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)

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
    with open(path, 'w') as f:
        json.dump(clean(obj), f, indent=1, sort_keys=False)
        f.write('\n')


def symbols_of(root):
    doors = json.load(open(os.path.join(root, SD, 'inputs', 'DOORS.json')))['doors']
    return sorted(doors)


def load_series(root, symbols):
    out = {}
    for sym in symbols:
        out[sym] = A.load_daily(os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv'), sym)
    return out


def load_facts(root, symbols):
    return {s: json.load(open(os.path.join(root, SD, 'results', 'data', 'extract', f'{s}.json'))) for s in symbols}


def grid_cells(s, res, central_only=False):
    cells = {}
    thetas = A.CENTRAL_THETAS if central_only else A.THETAS
    taus = A.CENTRAL_TAUS if central_only else A.TAUS
    hs = A.CENTRAL_HORIZONS if central_only else A.HORIZONS
    for t in thetas:
        for u in taus:
            for h in hs:
                cells[(t, u, h)] = A.cell_metrics(s, res, t, u, h)
    return cells


def central(cells):
    return [cells[(t, u, h)] for t in A.CENTRAL_THETAS for u in A.CENTRAL_TAUS for h in A.CENTRAL_HORIZONS]


def event_rows(s, res):
    rows = []
    for theta in A.THETAS:
        for ev, oc in res['thetas'][theta]['oc']:
            r = {'id': ev['id'], 'episode': ev['episode'], 'symbol': s.symbol, 'L': res['L'], 'rearm': res['rearm'],
                 'theta': theta, 'trigger_date': s.dates[ev['i']], 'trigger_close': s.C[ev['i']], 'ref_high': ev['H_ev'],
                 'drawdown': 1 - s.C[ev['i']] / ev['H_ev'],
                 'rearm_date': s.dates[ev['rearm']] if ev['rearm'] is not None else '',
                 'entry_date': s.dates[oc['e']] if oc['e'] is not None else '', 'entry_price': oc.get('E'),
                 'entry_gap_days': oc.get('gap_days')}
            for tau in A.TAUS:
                j = oc['hit'][tau] if oc['e'] is not None else None
                r[f'hit_days_{A.pct_label(tau)}'] = (s.day[j] - s.day[oc['e']]) if j is not None else None
            for h in A.HORIZONS:
                z = oc['hz'][h] if oc['e'] is not None else None
                r[f'complete_{h}'] = z['complete'] if z else None
                r[f'r_{h}'] = z['r'] if z and z['complete'] else None
                r[f'mfe_{h}'] = z['mfe'] if z and z['complete'] else None
                r[f'mae_{h}'] = z['mae'] if z and z['complete'] else None
            rows.append(r)
    return rows


def analyze(root, out, symbols=None, timings=None):
    t_all = time.time()
    symbols = symbols or symbols_of(root)
    series = load_series(root, symbols)
    facts = load_facts(root, symbols)
    timings = timings if timings is not None else {}
    comps, cells_by_cfg, res_by_cfg = {}, {}, {}
    for cfg, (L, rearm, filt) in CONFIGS.items():
        t0 = time.time()
        comps[cfg], cells_by_cfg[cfg], res_by_cfg[cfg] = {}, {}, {}
        for sym in symbols:
            s = series[sym]
            res = A.analyze_symbol(s, L=L, rearm=rearm, event_filter=filt)
            cells = grid_cells(s, res, central_only=(cfg == 'L2020O'))
            comps[cfg][sym] = A.components(central(cells))
            cells_by_cfg[cfg][sym] = cells
            res_by_cfg[cfg][sym] = res
        timings[f'analyze:{cfg}'] = round(time.time() - t0, 3)
    t0 = time.time()
    # ---- full grids ----
    sample = cells_by_cfg['primary'][symbols[0]][(0.05, 0.05, 30)]
    header = [k for k in sample if k not in CELL_SKIP]
    for cfg in CONFIGS:
        rows = [{k: v for k, v in m.items() if k not in CELL_SKIP} for sym in symbols for m in cells_by_cfg[cfg][sym].values()]
        write_csv(os.path.join(out, 'grid', f'{cfg}-cells.csv' + ('' if cfg == 'primary' else '.gz')), header, rows,
                  gz=(cfg != 'primary'))
    # ---- compact event records (primary) and central-grid streams ----
    ev_rows = [r for sym in symbols for r in event_rows(series[sym], res_by_cfg['primary'][sym])]
    write_csv(os.path.join(out, 'events', 'primary-events.csv.gz'), list(ev_rows[0].keys()), ev_rows, gz=True)
    tr_rows = []
    for sym in symbols:
        s = series[sym]
        for (t, u, h), m in cells_by_cfg['primary'][sym].items():
            if not (t in A.CENTRAL_THETAS and u in A.CENTRAL_TAUS and h in A.CENTRAL_HORIZONS):
                continue
            for ev, oc, ce in m['_taken']:
                tr = ce['trade']
                tr_rows.append({'symbol': sym, 'theta': t, 'tau': u, 'h': h, 'event_id': ev['id'], 'episode': ev['episode'],
                                'trigger_date': s.dates[ev['i']], 'entry_date': s.dates[oc['e']], 'entry_price': oc['E'],
                                'class': ce['cls'], 'exit_date': s.dates[tr['x']] if tr else '', 'exit_price': tr['X'] if tr else None,
                                'days': tr['days'] if tr else None, 'net': tr['net'] if tr else None,
                                'gross': tr['gross'] if tr else None, 'status': 'complete' if tr else 'censored (open at boundary)'})
    write_csv(os.path.join(out, 'streams', 'primary-central-trades.csv.gz'), list(tr_rows[0].keys()), tr_rows, gz=True)
    timings['write:grids-events-streams'] = round(time.time() - t0, 3)

    # ---- data quality ----
    t0 = time.time()
    quality = {}
    for sym in symbols:
        s, f = series[sym], facts[sym]
        gaps = A.unexplained_split_gaps(s)
        moves = A.overnight_moves(s)
        flag = 'QOK'
        if gaps or f['nonPositiveBars'] > 0:
            flag = 'QBLOCK'
        elif len(f['missingSessions']) > 0.01 * f['expectedSessions'] or f['sparseSessions'] > 0.1 * f['sessions']:
            flag = 'QREVIEW'
        quality[sym] = {**{k: v for k, v in f.items() if k != 'minute'}, 'minute': f['minute'],
                        'unexplainedSplitGaps': gaps, 'overnightMovesGe15': moves, 'discontinuities': s.disc, 'flag': flag}
    write_json(os.path.join(out, 'data', 'quality.json'), quality)
    qcols = ['symbol', 'flag', 'sessions', 'expectedSessions', 'missing', 'sessionsOnClosedDays', 'firstSession', 'lastSession',
             'lastRowUtc', 'rows', 'regularBars', 'extendedHoursBars', 'sessionsWithoutClosingPrint', 'zeroVolumeBars',
             'nonPositiveBars', 'flatBars', 'staleSessions', 'sparseSessions', 'firstBarAt0930Share', 'splitsApplied',
             'discontinuities', 'overnightMovesGe15', 'unexplainedSplitGaps']
    qrows = []
    for sym in symbols:
        q = quality[sym]
        qrows.append({'symbol': sym, 'flag': q['flag'], 'sessions': q['sessions'], 'expectedSessions': q['expectedSessions'],
                      'missing': len(q['missingSessions']), 'sessionsOnClosedDays': len(q['sessionsOnClosedDays']),
                      'firstSession': q['firstSession'], 'lastSession': q['lastSession'], 'lastRowUtc': q['lastRowUtc'],
                      'rows': q['rows'], 'regularBars': q['regularBars'], 'extendedHoursBars': q['extendedHoursBars'],
                      'sessionsWithoutClosingPrint': q['sessionsWithoutClosingPrint'], 'zeroVolumeBars': q['zeroVolumeBars'],
                      'nonPositiveBars': q['nonPositiveBars'], 'flatBars': q['flatBars'], 'staleSessions': q['staleSessions'],
                      'sparseSessions': q['sparseSessions'], 'firstBarAt0930Share': q['firstBarAt0930Share'],
                      'splitsApplied': ';'.join(f"{x['effectiveDate']}x{x['ratio']}" for x in q['splitsApplied']),
                      'discontinuities': ';'.join(f"{x['date']}x{x['factor']:.6f}" for x in q['discontinuities']),
                      'overnightMovesGe15': ';'.join(f"{x['date']}:{x['move']:+.3f}" for x in q['overnightMovesGe15']),
                      'unexplainedSplitGaps': ';'.join(f"{x['date']}:{x['ratio']:.3f}" for x in q['unexplainedSplitGaps'])})
    write_csv(os.path.join(out, 'data', 'quality.csv'), qcols, qrows)

    # ---- liquidity ----
    liq = {}
    for sym in symbols:
        s, f = series[sym], facts[sym]
        present = set(s.dates)
        exp = {}
        for fname, a, b in A.FOLDS:
            exp[fname] = sum(1 for d in s.dates if a <= d <= b) + sum(1 for d in f['missingSessions'] if a <= d <= b)
        entries = set()
        for t in A.CENTRAL_THETAS:
            for ev, oc in res_by_cfg['primary'][sym]['thetas'][t]['oc']:
                if oc['e'] is not None:
                    entries.add(oc['e'])
        lq = A.liquidity(s, sorted(entries), exp)
        lq['minute'] = f['minute']
        liq[sym] = lq
    write_json(os.path.join(out, 'liquidity', 'liquidity.json'), liq)
    lcols = ['symbol', 'label', 'primary_rule', 'min_fold_median', 'pass_10M', 'pass_30M', 'whole_median', 'whole_p10',
             'share_below_5M', 'order_share_of_median', 'study9_D5', 'median_minute_coverage'] + \
            [f'{f}_{k}' for f, _, _ in A.FOLDS for k in ('median', 'p10', 'share_below_5M', 'covered')] + \
            ['windows', 'windows_ratio60_over_10pct', 'share_ratio60_over_10pct', 'windows_ratio30_over_10pct',
             'median_ratio60', 'p90_ratio60', 'zero_turnover_windows', 'MINFLAG', 'MININSUF',
             'minute_median_traded_bar', 'minute_p10_traded_bar', 'minute_median_scheduled', 'minute_p10_scheduled',
             'missing_scheduled_minutes', 'scheduled_minutes', 'zero_volume_bars']
    lrows = []
    for sym in symbols:
        lq = liq[sym]
        r = {k: lq.get(k) for k in lcols}
        r['symbol'] = sym
        for f, _, _ in A.FOLDS:
            for k in ('median', 'p10', 'share_below_5M', 'covered'):
                r[f'{f}_{k}'] = lq['folds'][f][k]
        mall = lq['minute']['ALL']
        r.update({'minute_median_traded_bar': mall['medianTradedBarDollar'], 'minute_p10_traded_bar': mall['p10TradedBarDollar'],
                  'minute_median_scheduled': mall['medianScheduledMinuteDollar'],
                  'minute_p10_scheduled': mall['p10ScheduledMinuteDollar'],
                  'missing_scheduled_minutes': mall['missingScheduledMinutes'], 'scheduled_minutes': mall['scheduledMinutes'],
                  'zero_volume_bars': facts[sym]['zeroVolumeBars']})
        lrows.append(r)
    write_csv(os.path.join(out, 'liquidity', 'liquidity.csv'), lcols, lrows)
    timings['quality-liquidity'] = round(time.time() - t0, 3)

    # ---- scores, variants, alternatives, labels ----
    t0 = time.time()
    base_eps = {sym: cells_by_cfg['primary'][sym][(0.05, 0.05, 30)]['unique_episodes'] for sym in symbols}
    primary, order = A.score_table(comps['primary'], base_eps)
    variants = {}
    for c in A.COMPONENTS:
        use = tuple(x for x in A.COMPONENTS if x != c)
        variants[f'LOO-{c}'] = A.score_table(comps['primary'], base_eps, use=use)[0]
    for cfg in ('L20', 'L120', 'HYS', 'L2020O'):
        variants[cfg] = A.score_table(comps[cfg], base_eps)[0]
    variants['available-only'] = A.score_table(comps['primary'], base_eps, available_only=True)[0]
    # alternative rankings
    def rank_by(values, higher=True):
        keys = sorted(values, key=lambda k: ((0, -values[k] if higher else values[k]) if values[k] is not None else (1, 0), k))
        return {k: i + 1 for i, k in enumerate(keys)}
    pc = primary
    alt = {
        'frequency': rank_by({k: comps['primary'][k]['C1'] for k in symbols}),
        'recovery_probability': rank_by({k: comps['primary'][k]['C2'] for k in symbols}),
        'recovery_speed': rank_by({k: comps['primary'][k]['speed'] for k in symbols}, higher=False),
        'productivity': rank_by({k: comps['primary'][k]['C3'] for k in symbols}),
        'downside_temporal_stability': rank_by({k: ((pc[k]['pct']['C4'] or 0.0) + (pc[k]['pct']['C5'] or 0.0)) / 2 for k in symbols}),
    }
    c1_med = A.med([comps['primary'][k]['C1'] for k in symbols if comps['primary'][k]['C1'] is not None])
    sp_med = A.med([comps['primary'][k]['speed'] for k in symbols if comps['primary'][k]['speed'] is not None])
    score_med = A.med([primary[k]['score'] for k in symbols])
    table = []
    for sym in symbols:
        cp = comps['primary'][sym]
        unavailable = [c for c in A.COMPONENTS if cp[c] is None]
        be = base_eps[sym]
        qf = quality[sym]['flag']
        if be < 10 or len(unavailable) >= 2 or qf == 'QBLOCK':
            conf = 'LOW'
        elif be < 20 or len(unavailable) == 1 or qf == 'QREVIEW':
            conf = 'MEDIUM'
        else:
            conf = 'HIGH'
        if cp['C1'] is None or cp['speed'] is None:
            profile = 'insufficient'
        else:
            fr = 'frequent' if cp['C1'] >= c1_med else 'infrequent'
            sp = 'fast' if cp['speed'] <= sp_med else 'slow'
            profile = f'{fr} & {sp}'
        ranks = {'primary': primary[sym]['rank'], **{v: variants[v][sym]['rank'] for v in variants}}
        r1 = cells_by_cfg['primary'][sym][(0.05, 0.05, 30)]
        table.append({
            'symbol': sym, 'rank': primary[sym]['rank'], 'score': primary[sym]['score'],
            **{f'pct_{c}': primary[sym]['pct'][c] for c in A.COMPONENTS},
            **{c: cp[c] for c in A.COMPONENTS}, **{f'{c}_cells': cp[c + '_cells'] for c in A.COMPONENTS},
            'speed_days': cp['speed'], 'baseline_episodes': be, 'unavailable': ';'.join(unavailable),
            'quality': qf, 'confidence': conf, 'profile': profile, 'liquidity': liq[sym]['label'],
            'lowsample': be < 20, 'conc_flag': None,
            'ranks': ranks, 'rank_min': min(ranks.values()), 'rank_max': max(ranks.values()),
            'instability': max(ranks.values()) - min(ranks.values()),
            'alt': {k: alt[k][sym] for k in alt},
            'incumbent': sym in INCUMBENTS, 'above_median_score': primary[sym]['score'] > score_med,
        })
    # concentration (R1 stream by exit year)
    for row in table:
        sym = row['symbol']
        s = series[sym]
        m = cells_by_cfg['primary'][sym][(0.05, 0.05, 30)]
        by_year = {}
        for ev, oc, ce in m['_taken']:
            if ce['trade']:
                y = s.dates[ce['trade']['x']][:4]
                by_year[y] = by_year.get(y, 0.0) + ce['trade']['net']
        tot = sum(by_year.values())
        top_year = max(by_year, key=lambda y: (by_year[y], y)) if by_year else None
        row['r1_net_by_exit_year'] = by_year
        row['r1_top_year'] = top_year
        row['r1_top_year_share'] = (by_year[top_year] / tot) if (top_year and tot > 0) else None
        row['r1_2020_share'] = (by_year.get('2020', 0.0) / tot) if tot > 0 else None
        row['conc_flag'] = bool(row['r1_top_year_share'] is not None and row['r1_top_year_share'] >= 0.5)
    # candidate list (PROTOCOL.md §8)
    ordered = sorted(table, key=lambda r: r['rank'])
    proposed, reserve, review = [], [], []
    for r in ordered:
        if r['above_median_score'] and r['confidence'] != 'LOW' and r['quality'] != 'QBLOCK':
            if r['liquidity'] == 'CLEAR PASS':
                (proposed if len(proposed) < 20 else reserve).append(r['symbol'])
            elif r['liquidity'] == 'REVIEW':
                review.append(r['symbol'])
    for r in table:
        r['candidate'] = ('proposed' if r['symbol'] in proposed else 'reserve' if r['symbol'] in reserve
                          else 'review-liquidity' if r['symbol'] in review else '')
    write_json(os.path.join(out, 'scores', 'scores.json'), {
        'rule': 'PROTOCOL.md §8: score = mean of five percentiles (C1–C5 medians over the 36 central cells)',
        'score_median': score_med, 'c1_median': c1_med, 'speed_median': sp_med,
        'candidates': {'proposed': proposed, 'reserve': reserve, 'review_liquidity': review},
        'table': sorted(table, key=lambda r: r['rank'])})
    for cfg in CONFIGS:
        write_json(os.path.join(out, 'scores', f'components-{cfg}.json'), comps[cfg])
    rcols = ['rank', 'symbol', 'score'] + [f'pct_{c}' for c in A.COMPONENTS] + list(A.COMPONENTS) + \
            ['speed_days', 'baseline_episodes', 'unavailable', 'quality', 'confidence', 'profile', 'liquidity', 'candidate',
             'instability', 'rank_min', 'rank_max', 'conc_flag', 'r1_top_year', 'r1_top_year_share', 'r1_2020_share', 'incumbent']
    rrows = []
    for r in sorted(table, key=lambda r: r['rank']):
        x = {k: r.get(k) for k in rcols}
        for v, rk in r['ranks'].items():
            x[f'rank_{v}'] = rk
        for k, rk in r['alt'].items():
            x[f'alt_{k}'] = rk
        rrows.append(x)
    extra = [f'rank_{v}' for v in table[0]['ranks']] + [f'alt_{k}' for k in table[0]['alt']]
    write_csv(os.path.join(out, 'scores', 'rankings.csv'), rcols + extra, rrows)
    timings['scores'] = round(time.time() - t0, 3)

    # ---- annual table ----
    t0 = time.time()
    arows = []
    for sym in symbols:
        s = series[sym]
        res = res_by_cfg['primary'][sym]
        for y in range(2016, 2025):
            ys = str(y)
            r = {'symbol': sym, 'year': y}
            for t in A.THETAS:
                r[f'events_{A.pct_label(t)}'] = sum(1 for ev in res['thetas'][t]['events'] if s.dates[ev['i']][:4] == ys)
            for name, (t, u, h) in A.REPS.items():
                m = cells_by_cfg['primary'][sym][(t, u, h)]
                nets = [ce['trade']['net'] for ev, oc, ce in m['_taken'] if ce['trade'] and s.dates[ce['trade']['x']][:4] == ys]
                r[f'{name}_stream_net_exit_year'] = sum(nets)
                r[f'{name}_trades_exit_year'] = len(nets)
                cl = [A.cell_event(s, oc, u, h)['cls'] for ev, oc in res['thetas'][t]['oc']
                      if oc['e'] is not None and s.dates[ev['i']][:4] == ys]
                hh, ff = cl.count('hit'), cl.count('fail')
                r[f'{name}_hit_rate_trigger_year'] = hh / (hh + ff) if hh + ff else None
                r[f'{name}_hits_fails_censored'] = f'{hh}/{ff}/{cl.count("censored")}'
            arows.append(r)
    write_csv(os.path.join(out, 'annual', 'annual.csv'), list(arows[0].keys()), arows)

    # ---- complementarity (θ = 5 %, 10 %; primary) ----
    all_dates = sorted(set(d for s in series.values() for d in s.dates))
    idx = {d: i for i, d in enumerate(all_dates)}
    comp_out = {'symbols': symbols, 'thetas': {}}
    for t in (0.05, 0.10):
        trig = {sym: sorted(idx[series[sym].dates[ev['i']]] for ev in res_by_cfg['primary'][sym]['thetas'][t]['events'])
                for sym in symbols}
        elig = {sym: series[sym].N - 60 for sym in symbols}
        mats = {}
        for w in (0, 1, 5):
            frac, lift = {}, {}
            for a in symbols:
                frac[a], lift[a] = {}, {}
                for b in symbols:
                    if a == b:
                        continue
                    tb = trig[b]
                    na = len(trig[a])
                    hit = 0
                    for x in trig[a]:
                        k = __import__('bisect').bisect_left(tb, x - w)
                        if k < len(tb) and tb[k] <= x + w:
                            hit += 1
                    f = hit / na if na else None
                    pb = len(tb) / elig[b] if elig[b] else 0
                    expct = 1 - (1 - pb) ** (2 * w + 1)
                    frac[a][b] = f
                    lift[a][b] = (f / expct) if (f is not None and expct > 0) else None
            mats[f'w{w}'] = {'fraction': frac, 'lift': lift}
        counts = {sym: len(trig[sym]) for sym in symbols}
        comp_out['thetas'][A.pct_label(t)] = {'counts': counts, 'matrices': mats}
        for w in (0, 1, 5):
            for kind in ('fraction', 'lift'):
                rows = [[a] + [mats[f'w{w}'][kind][a].get(b) if a != b else None for b in symbols] for a in symbols]
                write_csv(os.path.join(out, 'complementarity', f'theta{A.pct_label(t)}-w{w}-{kind}.csv'), ['A\\B'] + symbols,
                          rows)
    # occupied intervals of the R1 stream
    occ = {}
    for b in symbols:
        s = series[b]
        iv = []
        for ev, oc, ce in cells_by_cfg['primary'][b][(0.05, 0.05, 30)]['_taken']:
            iv.append((s.dates[oc['e']], s.dates[ce['trade']['x']] if ce['trade'] else '9999-12-31'))
        occ[b] = iv
    trig5 = {sym: [series[sym].dates[ev['i']] for ev in res_by_cfg['primary'][sym]['thetas'][0.05]['events']] for sym in symbols}
    occm = {}
    for a in symbols:
        occm[a] = {}
        for b in symbols:
            if a == b:
                continue
            n = len(trig5[a])
            inside = sum(1 for d in trig5[a] if any(e0 <= d < e1 for e0, e1 in occ[b]))
            occm[a][b] = inside / n if n else None
    write_csv(os.path.join(out, 'complementarity', 'theta5-in-R1-occupied-fraction.csv'), ['A\\B'] + symbols,
              [[a] + [occm[a].get(b) for b in symbols] for a in symbols])
    # broad clustering
    trig_idx5 = {sym: sorted(idx[d] for d in trig5[sym]) for sym in symbols}
    thresh = math.ceil(0.5 * len(symbols))
    broad = {}
    broad_dates = set()
    for a in symbols:
        nb = 0
        for x in trig_idx5[a]:
            k = 0
            for b in symbols:
                tb = trig_idx5[b]
                j = __import__('bisect').bisect_left(tb, x - 5)
                if j < len(tb) and tb[j] <= x + 5:
                    k += 1
            if k >= thresh:
                nb += 1
                broad_dates.add(all_dates[x])
        broad[a] = {'events': len(trig_idx5[a]), 'broad': nb, 'share': nb / len(trig_idx5[a]) if trig_idx5[a] else None}
    periods = []
    for d in sorted(broad_dates):
        if periods and idx[d] - idx[periods[-1][1]] <= 5:
            periods[-1][1] = d
        else:
            periods.append([d, d])
    comp_out['occupied_R1'] = occm
    comp_out['broad'] = {'threshold_symbols': thresh, 'per_symbol': broad, 'periods': periods}
    write_json(os.path.join(out, 'complementarity', 'complementarity.json'), comp_out)
    timings['annual-complementarity'] = round(time.time() - t0, 3)
    timings['total'] = round(time.time() - t_all, 3)
    return {'symbols': symbols, 'timings': timings}


def causality(root):
    """Real-data prefix check (PROTOCOL.md §11): five symbols, prefix through 2023-12-29 vs the full window."""
    syms = symbols_of(root)[:5]
    series = load_series(root, syms)
    report = {}
    for sym in syms:
        s = series[sym]
        cut = s.dates.index('2023-12-29') + 1
        rows = [{'date': s.dates[i], 'open': s.O[i], 'high': s.Hi[i], 'low': s.Lo[i], 'close': s.C[i]} for i in range(cut)]
        p = A.build_series(sym, rows, discontinuities={})
        rf, rp = A.analyze_symbol(s, L=60), A.analyze_symbol(p, L=60)
        same_events = all([e['i'] for e in rp['thetas'][t]['events']] == [e['i'] for e in rf['thetas'][t]['events'] if e['i'] < cut]
                          for t in A.THETAS)
        checked = mismatches = 0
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
                            mismatches += 1
        report[sym] = {'cut': '2023-12-29', 'events_identical': same_events, 'completed_outcomes_checked': checked,
                       'mismatches': mismatches}
    write_json(os.path.join(root, SD, 'results', 'checks', 'causality.json'), report)
    return report


def tree_hashes(d):
    out = {}
    for base, _, files in os.walk(d):
        for f in files:
            p = os.path.join(base, f)
            out[os.path.relpath(p, d)] = hashlib.sha256(open(p, 'rb').read()).hexdigest()
    return out


def main():
    cmd, root = sys.argv[1], os.path.abspath(sys.argv[2])
    if cmd == 'analyze':
        syms = None
        out = os.path.join(root, SD, 'results')
        args = sys.argv[3:]
        if '--symbols' in args:
            syms = args[args.index('--symbols') + 1].split(',')
        if '--out' in args:
            out = os.path.abspath(args[args.index('--out') + 1])
        r = analyze(root, out, syms)
        write_json(os.path.join(out, 'runlog', f'analyze-{"all" if syms is None else "subset"}.json'),
                   {'symbols': len(r['symbols']), 'timings': r['timings']})
        print(json.dumps(r['timings']))
    elif cmd == 'causality':
        print(json.dumps(causality(root)))
    elif cmd == 'determinism':
        scratch = os.path.abspath(sys.argv[3])
        r = analyze(root, scratch)
        committed = tree_hashes(os.path.join(root, SD, 'results'))
        fresh = tree_hashes(scratch)
        diff = sorted(k for k in fresh if not k.startswith('runlog') and committed.get(k) != fresh[k])
        res = {'files': len([k for k in fresh if not k.startswith('runlog')]), 'differing': diff, 'identical': not diff}
        write_json(os.path.join(root, SD, 'results', 'checks', 'determinism.json'), res)
        print(json.dumps(res))


if __name__ == '__main__':
    main()
