#!/usr/bin/env python3
"""MSD1 SD02 — report tables (presentation only; PROTOCOL.md §14). Reads frozen outputs; writes RANKINGS.md,
CANDIDATES.md and results/report/*.md fragments (embedded in REPORT.md by `assemble`). Never changes a metric.

  python3 -I -B tools/multi-security-d1-pool/sd02/report.py tables   <repoRoot>
  python3 -I -B tools/multi-security-d1-pool/sd02/report.py assemble <repoRoot>   (REPORT.md from REPORT.src.md + fragments)
"""
import csv, gzip, json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd02 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery02'
REF = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')
WATCH = ('IYT', 'IBB', 'XME', 'IGV', 'DE', 'GDX', 'DIS', 'ITB', 'VGT')


def jload(p):
    with open(p) as f:
        return json.load(f)


def f2(x, n=2):
    return '—' if x is None else f'{x:.{n}f}'


def pct(x, n=1):
    return '—' if x is None else f'{100 * x:.{n}f} %'


def usd(x, n=0):
    if x is None:
        return '—'
    return f'−${abs(x):,.{n}f}' if x < 0 else f'${x:,.{n}f}'


def m_(x):
    return '—' if x is None else f'{x / 1e6:,.1f}'


def table(head, rows):
    out = ['| ' + ' | '.join(head) + ' |', '|' + '|'.join('---' for _ in head) + '|']
    for r in rows:
        out.append('| ' + ' | '.join(str(c) for c in r) + ' |')
    return '\n'.join(out)


def load(root):
    d = {'sc': jload(os.path.join(root, SD, 'results', 'scores', 'scores.json')),
         'liq': jload(os.path.join(root, SD, 'results', 'liquidity', 'liquidity.json')),
         'cand': jload(os.path.join(root, SD, 'results', 'candidates', 'candidates.json')),
         'bridge': jload(os.path.join(root, SD, 'results', 'bridge', 'decomposition.json')),
         'gate': jload(os.path.join(root, SD, 'results', 'bridge', 'gate.json')),
         'det': jload(os.path.join(root, SD, 'results', 'detectors', 'summary.json')),
         'folds': jload(os.path.join(root, SD, 'results', 'regime', 'folds.json')),
         'compl': jload(os.path.join(root, SD, 'results', 'complementarity', 'complementarity.json')),
         'cls': jload(os.path.join(root, SD, 'results', 'data', 'classification.json')),
         'ov': jload(os.path.join(root, SD, 'results', 'data', 'overlap-daily-vs-minute.json')),
         'man': jload(os.path.join(root, SD, 'inputs', 'DATA_MANIFEST.json')),
         'uni': jload(os.path.join(root, SD, 'inputs', 'UNIVERSE.json'))}
    p = os.path.join(root, SD, 'results', 'liquidity', 'minute-check.json')
    d['mc'] = jload(p) if os.path.exists(p) else {'results': {}}
    p = os.path.join(root, SD, 'results', 'exploratory', 'am3-qual-mtum.json')
    d['am3'] = jload(p) if os.path.exists(p) else None
    d['rows'] = {r['symbol']: r for r in d['sc']['table']}
    d['main'] = sorted([r for r in d['sc']['table'] if r['cons_rank']], key=lambda r: r['cons_rank'])
    d['nonmain'] = sorted([r for r in d['sc']['table'] if not r['cons_rank']], key=lambda r: r['would_be_rank'])
    c = d['cand']
    tier = {}
    for k, lab in (('tierA_core', 'A (1–12)'), ('tierA_ext', 'A (13–15)'), ('tierB', 'B (16–20)'), ('reserve', 'reserve')):
        for s in c[k]:
            tier[s] = lab
    for s in c['review_liquidity']:
        tier.setdefault(s, 'review: liquidity')
    for x in c['review_divergent']:
        tier.setdefault(x['symbol'], 'review: divergent')
    for x in c['review_nonmain']:
        tier.setdefault(x['symbol'], 'review: non-MAIN')
    d['tier'] = tier
    d['efflab'] = c['effective_liquidity']
    return d


def short_liq(lab):
    return {'CLEAR PASS': 'PASS', 'CLEAR FAIL': 'FAIL', 'REVIEW': 'REVIEW', 'DAILY-PASS': 'DAILY-PASS',
            'CLEAR PASS (minute-verified)': 'PASS (min-verified)', 'DAILY-PASS (minute check pending)': 'DAILY-PASS (pending)',
            'REVIEW (MINFLAG)': 'REVIEW (MINFLAG)', 'REVIEW (MININSUF)': 'REVIEW (MININSUF)'}.get(lab, lab)


# ----------------------------------------------------------------------------------------------------------------------

def consolidated_table(d):
    rows = []
    for r in d['main']:
        s = r['symbol']
        a = r['APR']
        rows.append([r['cons_rank'], f"**{s}**" if s in REF else s, f2(r['cons_score'], 3), r['RH']['rank'], r['HYS']['rank'],
                     r['APR']['rank'], short_liq(d['efflab'][s]), r['confidence'], r['instability'],
                     f"{r['RH']['local_cycles']}/{r['HYS']['local_cycles']}/{a['local_cycles']} ({a['parent_clusters']})",
                     f2(r['RH']['C']['C3'], 1), f2(a['C']['C3'], 1), pct(a['R1']['hit_rate'], 0),
                     f"{a['R1']['hits']}/{a['R1']['hits'] + a['R1']['fails']}", 'min' if r['source'] == 'MINUTE-LOCAL' else 'day',
                     d['tier'].get(s, '')])
    return table(['#', 'Symbol', 'Cons. score', 'R-H', 'HYS', 'APR', 'Liquidity', 'Conf.', 'Instab.',
                  '5 % cycles R-H/HYS/APR (APR parents)', 'C3 R-H $/d', 'C3 APR $/d', 'APR R1 hit', 'APR R1 h/(h+f)', 'Src', 'Proposal'], rows)


def detector_table(d, m):
    rs = sorted([r for r in d['main']], key=lambda r: r[m]['rank'])
    rows = []
    for r in rs:
        x = r[m]
        c = x['C']
        p = x.get('pct') or {}
        rows.append([x['rank'], f"**{r['symbol']}**" if r['symbol'] in REF else r['symbol'], f2(x['score'], 3),
                     f"{f2(c['C1'], 2)} ({f2(p.get('C1'), 2)})", f"{pct(c['C2'], 0)} ({f2(p.get('C2'), 2)})",
                     f"{f2(c['C3'], 1)} ({f2(p.get('C3'), 2)})", f"{pct(c['C4'], 1)} ({f2(p.get('C4'), 2)})",
                     f"{pct(c['C5'], 2)} ({f2(p.get('C5'), 2)})", f2(x['speed'], 0), x['local_cycles'], x['parent_clusters'],
                     x['confidence'], x['profile'], f"{x['R1']['hits']}/{x['R1']['fails']}/{x['R1']['censored']}",
                     usd(x['R1']['stream_net']), r['cons_rank'], short_liq(d['efflab'][r['symbol']])])
    return table(['#', 'Symbol', 'Score', 'C1 events/yr (pct)', 'C2 success (pct)', 'C3 $/occ. day (pct)', 'C4 P10 path MAE (pct)',
                  'C5 worst-fold mean net (pct)', 'Speed d', '5 % cycles', 'Parents', 'Conf.', 'Profile', 'R1 h/f/c',
                  'R1 stream net', 'Cons. #', 'Liquidity'], rows)


def nonmain_table(d):
    rows = []
    for r in d['nonmain']:
        s = r['symbol']
        reason = '; '.join(r['groupReasons']) or f"short history (first session {r['first']})"
        rows.append([s, r['group'], reason, r['first'], f"{r['years']:.1f}", f2(r['cons_score'], 3), r['would_be_rank'],
                     r['RH'].get('would_be_rank'), r['HYS'].get('would_be_rank'), r['APR'].get('would_be_rank'),
                     r['cp_rank'], short_liq(d['efflab'][s]), r['confidence']])
    return table(['Symbol', 'Group', 'Reason', 'First session', 'Years', 'Cons. score', 'Would-be #', 'R-H', 'HYS', 'APR',
                  'Common-period #', 'Liquidity', 'Conf.'], rows)


def common_period_table(d):
    rs = sorted(d['sc']['table'], key=lambda r: r['cp_rank'])
    rows = [[r['cp_rank'], r['symbol'], f2(r['cp_score'], 3), r['cons_rank'] or f"~{r['would_be_rank']}", r['group']] for r in rs]
    return table(['Common-period #', 'Symbol', 'Score (2019-01-02 → snapshot)', 'Full-history # (~ would-be)', 'Group'], rows)


def variants_table(d, syms):
    vs = d['sc']['variants']
    rows = []
    for s in syms:
        r = d['rows'][s]
        if not r['cons_rank']:
            continue
        vr = r['variant_ranks']
        dr = r.get('descriptive_ranks', {})
        rows.append([s, r['cons_rank']] + [vr.get(v) for v in vs] + [dr.get('recent-2025+'), r['cp_rank'], r['instability']])
    return table(['Symbol', 'Primary'] + list(vs) + ['recent-2025+ (desc.)', 'common-period (desc.)', 'Instability'], rows)


def alt_table(d, m, n=30):
    rs = sorted(d['main'], key=lambda r: r[m]['rank'])[:n]
    rows = []
    for r in rs:
        a = r[m]['alt']
        rows.append([r[m]['rank'], r['symbol'], a['frequency'], a['recovery_probability'], a['recovery_speed'], a['productivity'],
                     a['downside_tail'], a['temporal_consistency'], r['appreciation_rank'], pct(r['appreciation']['cagr'], 1)])
    return table(['Det. #', 'Symbol', 'Frequency', 'Recovery prob.', 'Speed', 'Productivity', 'Downside tail', 'Temporal',
                  'Appreciation # (context)', 'CAGR price-only (context)'], rows)


def liquidity_table(d):
    rows = []
    order = [r['symbol'] for r in d['main']] + [r['symbol'] for r in d['nonmain']]
    for s in order:
        lq = d['liq'][s]
        co = lq['cohorts']
        rows.append([s, short_liq(d['efflab'][s]), lq['sd01_label'], m_(lq['min_cohort_median']), m_(lq['min_cohort_p10'])] +
                    [f"{m_(co[f]['median'])}" + ('' if co[f]['status'] in ('covered',) else f" ({co[f]['status']})") for f in ('F1', 'F2', 'F3', 'F4', 'F5', 'F6')] +
                    [lq['windows'] if lq['minute_available'] else 'n/a', pct(lq['share_ratio60_over_10pct'], 0) if lq['minute_available'] else 'n/a',
                     '; '.join(lq['reasons'])])
    return table(['Symbol', 'SD02 label', 'SD01 rule label', 'Min cohort median $M', 'Min cohort P10 $M', 'F1', 'F2', 'F3', 'F4',
                  'F5', 'F6 (to 12-08)', 'Entry windows', 'Windows > 10 %', 'Reasons'], rows)


def bridge_table(d):
    b = d['bridge']
    st, c, b4 = b['steps'], b['consolidated'], b['B4_expanded']
    rows = []
    for s in sorted(b['sd01_rank'], key=lambda k: b['sd01_rank'][k]):
        rows.append([s, b['sd01_rank'][s], st['B1-RH-cross-D24'][s]['rank'], st['B1-HYS-cross-D24'][s]['rank'],
                     st['B2-APR-cross-D24'][s]['rank'], c['B2-cons-D24'][s], st['B3-RH-full67'][s]['rank'],
                     st['B3-HYS-full67'][s]['rank'], st['B3-APR-full67'][s]['rank'], c['B3-cons-full67'][s],
                     b4[s]['cons_rank'] or f"~{d['rows'][s].get('would_be_rank')}",
                     f"{st['B1-RH-cross-D24'][s]['events5']}→{st['B3-RH-full67'][s]['events5']}",
                     f"{st['B2-APR-cross-D24'][s]['events5']}→{st['B3-APR-full67'][s]['events5']}"])
    return table(['Symbol', 'SD01 # (B0)', 'B1 R-H', 'B1 HYS', 'B2 APR', 'B2 cons.', 'B3 R-H', 'B3 HYS', 'B3 APR', 'B3 cons.',
                  'B4 cons. (expanded)', 'R-H 5 % events D24→full', 'APR 5 % events D24→full'], rows)


def detector_diag_table(d):
    det = d['det']
    main = d['sc']['main']
    rows = []
    for th in ('3', '5', '7.5', '10', '15', '20', '25'):
        g = lambda m, k: sum(det[s][m][th][k] for s in main)
        kinds = lambda m: sum(det[s][m][th]['rearm_kinds'].get('full', 0) for s in main)
        hd = g('HYS', 'rearms') - kinds('HYS')
        reb = [det[s]['APR'][th]['partial_rebound_median'] for s in main if det[s]['APR'][th]['partial_rebound_median'] is not None]
        rows.append([f'{th} %', g('RH', 'events'), g('HYS', 'events'), g('APR', 'events'), g('APR', 'parent_clusters'),
                     f"{g('APR', 'events') / max(1, g('APR', 'parent_clusters')):.1f}", hd, g('HYS', 'hys_decay_dependent'),
                     g('HYS', 'hys_no_apr_rebound'), g('HYS', 'hys_no_rebound'), g('APR', 'rearms') - kinds('APR'),
                     pct(A.med(reb), 1), g('APR', 'events_in_initial_span'), sum(1 for s in main if det[s]['RH'][th]['init_below'])])
    return table(['θ', 'R-H events', 'HYS events', 'APR events', 'Parents', 'APR events / parent', 'HYS partial rearms',
                  'of which decay-dependent', 'below APR rebound', 'no rebound at all', 'APR rebound rearms',
                  'APR median rebound at rearm', 'APR events in E000', 'Names starting below (all detectors)'], rows)


def first_later_table(root, d):
    main = set(d['sc']['main'])
    rows = []
    for m in A.MODES:
        with gzip.open(os.path.join(root, SD, 'results', 'grid', f'{m}-cells.csv.gz'), 'rt') as f:
            agg = {}
            for r in csv.DictReader(f):
                key = (r['theta'], r['tau'], r['h'])
                if r['symbol'] not in main or key not in (('0.05', '0.05', '30'), ('0.1', '0.05', '30'), ('0.15', '0.075', '60')):
                    continue
                a = agg.setdefault(key, {'fh': 0, 'ff': 0, 'lh': 0, 'lf': 0, 'net': 0.0, 'days': 0.0, 'ev': 0, 'h': 0, 'f': 0, 'tr': 0, 'loss': 0})
                for k1, k2 in (('fh', 'first_hits'), ('ff', 'first_fails'), ('lh', 'later_hits'), ('lf', 'later_fails'), ('ev', 'events'),
                               ('h', 'hits'), ('f', 'fails'), ('tr', 'stream_complete'), ('loss', 'stream_losses')):
                    a[k1] += int(r[k2])
                a['net'] += float(r['stream_net'])
                a['days'] += float(r['stream_days'])
        for (t, u, h), a in sorted(agg.items(), key=lambda kv: float(kv[0][0])):
            rows.append([m, f'{A.pct_label(float(t))} % / {A.pct_label(float(u))} % / {h} d', a['ev'], pct(a['h'] / max(1, a['h'] + a['f']), 1),
                         f"{a['fh']}/{a['fh'] + a['ff']} ({pct(a['fh'] / max(1, a['fh'] + a['ff']), 1)})",
                         f"{a['lh']}/{a['lh'] + a['lf']} ({pct(a['lh'] / max(1, a['lh'] + a['lf']), 1)})" if a['lh'] + a['lf'] else '—',
                         a['tr'], a['loss'], usd(a['net']), f"${a['net'] / a['days']:.1f}" if a['days'] else '—'])
    return table(['Detector', 'Cell θ/τ/h', 'Events (MAIN)', 'Hit rate', 'First in parent: hits/(h+f)', 'Later in parent: hits/(h+f)',
                  'Stream trades', 'Losing trades', 'Σ stream net (102 names)', 'Pooled $/occupied day'], rows)


def regime_table(d, syms):
    rows = []
    for s in syms:
        for m in ('RH', 'APR'):
            fb = d['folds'][s][m]['R1']
            rows.append([s, m] + [f"{fb[f]['events']}/{pct(fb[f]['hit_rate'], 0)}/{pct(fb[f]['net_mean'], 1)}" for f in ('F1', 'F2', 'F3', 'F4', 'F5', 'F6')])
    return table(['Symbol', 'Det.', 'F1 2016–19', 'F2 2020–21', 'F3 2022–23', 'F4 2024', 'F5 2025', 'F6 2026 (to 12-08)'], rows)


def regime_aggregate(d):
    main = d['sc']['main']
    rows = []
    for m in A.MODES:
        for cell in ('R1', 'R2', 'R3'):
            cols = []
            for f in ('F1', 'F2', 'F3', 'F4', 'F5', 'F6'):
                ev = sum(d['folds'][s][m][cell][f]['events'] for s in main)
                h = sum(d['folds'][s][m][cell][f]['hits'] for s in main)
                fl = sum(d['folds'][s][m][cell][f]['fails'] for s in main)
                nets = [d['folds'][s][m][cell][f]['net_mean'] for s in main if d['folds'][s][m][cell][f]['net_mean'] is not None]
                ex = sum(d['folds'][s][m][cell][f]['stream_net_exits'] for s in main)
                cols.append(f"{ev} / {pct(h / max(1, h + fl), 0)} / {pct(A.med(nets), 1)} / {usd(ex / len(main))}")
            rows.append([m, cell] + cols)
    return table(['Det.', 'Cell', 'F1 2016–19', 'F2 2020–21', 'F3 2022–23', 'F4 2024', 'F5 2025', 'F6 2026 (to 12-08)'], rows)


def overlap_table(d, syms):
    rows = []
    for s in syms:
        c = d['compl']['modes']
        rows.append([s] + [f2(c[m]['5']['summary']['w1'][s]['mean_lift'], 1) for m in A.MODES] +
                    [pct(c[m]['5']['broad']['per_symbol'][s]['share'], 0) for m in A.MODES] +
                    [pct(c['APR']['occupied_mean'][s], 0)])
    return table(['Symbol', 'Mean lift ±1 R-H', 'HYS', 'APR', 'Broad-crash share R-H', 'HYS', 'APR',
                  'Share of own APR 5 % triggers inside others\' R1 trades'], rows)


def inventory_table(d):
    rows = []
    rows_u = d['uni']['rows']
    for r in rows_u:
        s = r['symbol']
        if r['plannedStatus'] == 'ANALYZE':
            row = d['rows'].get(s)
            st = 'ANALYZED' + ('' if not row else f" ({row['group']})")
            cov = f"{row['first']} → {row['last']}" if row else ''
            rows.append([s, st, r['source'], r['assetType'], r['exposure'] or r['assetClass'], r['overlapGroup'], cov, r['origin']])
        else:
            rows.append([s, r['plannedStatus'], '', '', '', '', '', r['note']])
    return table(['Symbol', 'Status', 'Source', 'Type', 'Exposure', 'Overlap group', 'Coverage', 'Origin / reason'], rows)


def blocked14_table(d):
    rows = []
    for s in ('GDXJ', 'OIH', 'XLRE', 'AAPL', 'AMD', 'AMZN', 'GOOGL', 'META', 'NVDA', 'SCHG', 'SOXX', 'SPY', 'VOO', 'VUG'):
        r = d['rows'][s]
        src = 'local canonical minute file (snapshot pin) + Alpaca SIP minute tail' if r['source'] == 'MINUTE-LOCAL' else 'Alpaca SIP 1Day raw + split-only (vendor split steps)'
        rows.append([s, 'RECOVERED', src, f"{r['first']} → {r['last']}", r['group'], r['cons_rank'] or f"~{r['would_be_rank']}",
                     short_liq(d['efflab'][s]), 'no cost (existing entitlement)'])
    return table(['Symbol', 'Outcome', 'Source', 'Coverage', 'Group', 'Cons. # (~ would-be)', 'Liquidity', 'Cost'], rows)


def minutecheck_table(d):
    mc = d['mc']['results']
    rows = []
    for s in sorted(mc, key=lambda k: d['rows'][k]['cons_rank'] or 999):
        v = mc[s]
        rows.append([s, d['rows'][s]['cons_rank'], v['windows'], v['over10pct'], pct(v['median_ratio60'], 2), pct(v['p90_ratio60'], 2),
                     m_(v['median_dv60']), pct(v['median_ratio30'], 2), v['label']])
    pend = [r['symbol'] for r in d['sc']['table'] if d['efflab'][r['symbol']].startswith('DAILY-PASS (minute check pending)')]
    t = table(['Symbol', 'Cons. #', 'Entry windows', 'Windows > 10 %', 'Median $100k ÷ first-hour turnover', 'P90',
               'Median first-hour turnover $M', 'Median 30-min ratio', 'Result'], rows) if rows else '(no minute check performed)'
    return t + f"\n\nDAILY-PASS names not checked (rank > 30; minute check pending before any SD03 advancement): {', '.join(pend) or 'none'}."


def access_table(root):
    import collections
    acc = [json.loads(x) for x in open(os.path.join(root, SD, 'results', 'data', 'access.jsonl'))]
    req = [json.loads(x) for x in open(os.path.join(root, SD, 'results', 'data', 'requests.jsonl'))]
    acq = [json.loads(x) for x in open(os.path.join(root, SD, 'results', 'data', 'acquisition.jsonl'))]
    ka = collections.Counter(r['kind'] for r in acc)
    kr = collections.Counter((r.get('timeframe'), r.get('adjustment'), r.get('status')) for r in req)
    kq = collections.Counter(r['kind'] for r in acq)
    rows = [['access.jsonl', k, v] for k, v in sorted(ka.items())]
    rows += [['requests.jsonl (Alpaca v2 bars)', f'timeframe {k[0]}, adjustment {k[1]}, HTTP {k[2]}', v] for k, v in sorted(kr.items(), key=str)]
    rows += [['acquisition.jsonl', k, v] for k, v in sorted(kq.items())]
    syms = sorted({r.get('symbol') for r in acc + req if r.get('symbol')})
    return table(['Log', 'Kind', 'Count'], rows) + f"\n\nSymbols in the access and request logs ({len(syms)}): {', '.join(syms)}."


def candidates_md(d):
    c = d['cand']
    out = []
    def row(s, lab):
        r = d['rows'][s]
        a = r['APR']
        fl = r['APR']['R1']
        lq = d['liq'][s]
        mc = d['mc']['results'].get(s)
        mcs = f"minute check: {mc['windows']} windows, median ratio {pct(mc['median_ratio60'], 2)}" if mc else ''
        return [lab, f"**{s}**" if s in REF else s, r['cons_rank'], f2(r['cons_score'], 3),
                f"{r['RH']['rank']}/{r['HYS']['rank']}/{r['APR']['rank']}",
                f"{f2(r['RH']['score'], 2)}/{f2(r['HYS']['score'], 2)}/{f2(a['score'], 2)}",
                short_liq(d['efflab'][s]) + (f' ({mcs})' if mcs else ''), m_(lq['min_cohort_median']), r['confidence'],
                f"{r['instability']} ({r['rank_min']}–{r['rank_max']})", a['profile'],
                f"{'min' if r['source'] == 'MINUTE-LOCAL' else 'day'} {r['first'][:7]}→{r['last']}",
                f"{fl['hits']}/{fl['hits'] + fl['fails']}", f2(a['C']['C3'], 1), pct(a['C']['C4'], 1)]
    head = ['Tier', 'Symbol', 'Cons. #', 'Score', 'Ranks R-H/HYS/APR', 'Scores R-H/HYS/APR', 'Liquidity', 'Min cohort median $M',
            'Conf.', 'Instability (range)', 'APR profile', 'Source / coverage', 'APR R1 hits/(h+f)', 'APR C3 $/d', 'APR C4 P10 MAE']
    rows = [row(s, 'A-core') for s in c['tierA_core']] + [row(s, 'A-ext') for s in c['tierA_ext']] + \
           [row(s, 'B') for s in c['tierB']] + [row(s, 'reserve') for s in c['reserve']]
    out.append(table(head, rows))
    return '\n'.join(out)


def write(root, name, text):
    p = os.path.join(root, SD, 'results', 'report', name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w') as f:
        f.write(text.rstrip() + '\n')


def tables(root):
    d = load(root)
    frag = {
        'consolidated': consolidated_table(d),
        'det-RH': detector_table(d, 'RH'), 'det-HYS': detector_table(d, 'HYS'), 'det-APR': detector_table(d, 'APR'),
        'nonmain': nonmain_table(d), 'common-period': common_period_table(d),
        'variants': variants_table(d, [r['symbol'] for r in d['main'][:40]] + [s for s in WATCH if d['rows'][s]['cons_rank'] and d['rows'][s]['cons_rank'] > 40]),
        'alt-RH': alt_table(d, 'RH'), 'alt-HYS': alt_table(d, 'HYS'), 'alt-APR': alt_table(d, 'APR'),
        'liquidity': liquidity_table(d), 'bridge': bridge_table(d), 'detector-diag': detector_diag_table(d),
        'first-later': first_later_table(root, d), 'regime-agg': regime_aggregate(d),
        'regime-top': regime_table(d, [r['symbol'] for r in d['main'][:12]] + [s for s in REF if s not in [r['symbol'] for r in d['main'][:12]]]),
        'overlap': overlap_table(d, list(dict.fromkeys(d['cand']['tierA_core'] + d['cand']['tierA_ext'] + d['cand']['tierB'] + list(REF)))),
        'inventory': inventory_table(d), 'blocked14': blocked14_table(d), 'candidates': candidates_md(d),
        'minutecheck': minutecheck_table(d), 'access': access_table(root),
    }
    for k, v in frag.items():
        write(root, f'{k}.md', v)
    print(f'{len(frag)} fragments')


def assemble(root):
    """Fills {{frag:name}} placeholders of <SD>/report-src/<DOC>.src.md into <SD>/<DOC>.md."""
    src_dir = os.path.join(root, SD, 'report-src')
    for fn in sorted(os.listdir(src_dir)):
        if not fn.endswith('.src.md'):
            continue
        text = open(os.path.join(src_dir, fn)).read()

        def sub(mo):
            with open(os.path.join(root, SD, 'results', 'report', f'{mo.group(1)}.md')) as f:
                return f.read().rstrip()
        text = re.sub(r'\{\{frag:([\w-]+)\}\}', sub, text)
        with open(os.path.join(root, SD, fn.replace('.src.md', '.md')), 'w') as f:
            f.write(text)
        print('assembled', fn.replace('.src.md', '.md'))


if __name__ == '__main__':
    {'tables': tables, 'assemble': assemble}[sys.argv[1]](os.path.abspath(sys.argv[2]))
