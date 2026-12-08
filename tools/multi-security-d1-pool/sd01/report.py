#!/usr/bin/env python3
"""MSD1 SD01 — presentation tool (written after the freeze; PROTOCOL.md §9): reads the frozen outputs in results/ and
writes RANKINGS.md, results/analysis/tables.md, results/analysis/am1-first-session.json (an EXPLORATORY disclosure
sensitivity, AMENDMENTS.md AM1) and results/pools/pool-counts.json. Never changes a metric, label, rank or rule.

  python3 -I -B tools/multi-security-d1-pool/sd01/report.py <repo>
"""
import csv, gzip, json, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sd01 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery01'
INC = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')
COMP_NAMES = {'C1': 'opportunity frequency', 'C2': 'recovery success (incl. failures)', 'C3': 'net per occupied day',
              'C4': 'downside tail (P10 path MAE)', 'C5': 'cross-fold consistency (worst fold mean net)'}


def f(x, nd=1, pct=False, money=False, dash='–'):
    if x is None or (isinstance(x, float) and math.isnan(x)):
        return dash
    if isinstance(x, str):
        return x
    if pct:
        return f'{x * 100:.{nd}f} %'
    if money:
        return f'−${-x:,.{nd}f}' if x < 0 else f'${x:,.{nd}f}'
    return f'{x:,.{nd}f}'


def millions(x):
    return '–' if x is None else f'${x / 1e6:,.1f}M'


def load(root):
    j = lambda p: json.load(open(os.path.join(root, SD, p)))
    scores = j('results/scores/scores.json')
    cells = {}
    with open(os.path.join(root, SD, 'results/grid/primary-cells.csv')) as fh:
        for r in csv.DictReader(fh):
            cells[(r['symbol'], float(r['theta']), float(r['tau']), int(r['h']))] = r
    inv_rows = j('results/inventory/inventory.json')['symbols']
    inv = {r['symbol']: r for r in inv_rows if r['status'] == 'ANALYZE'}  # canonical rows win over Stooq duplicates
    return {'scores': scores, 'cells': cells, 'inv': inv, 'inv_rows': inv_rows, 'liq': j('results/liquidity/liquidity.json'),
            'qual': j('results/data/quality.json'), 'comp': j('results/complementarity/complementarity.json'),
            'causality': j('results/checks/causality.json'), 'determinism': j('results/checks/determinism.json')}


def num(r, k):
    v = r.get(k, '')
    if v in ('', None):
        return None
    return float(v)


def liq_reason(lq):
    why = []
    cov = [x for x in lq['folds'].values() if x['covered']]
    for name, x in lq['folds'].items():
        if x['covered'] and x['median'] is not None and x['median'] < 30e6:
            why.append(f'{name} median {millions(x["median"])}')
        if x['covered'] and x['p10'] is not None and x['p10'] < 5e6:
            why.append(f'{name} P10 {millions(x["p10"])}')
    if lq['MINFLAG']:
        why.append(f'$100k > 10 % of first-hour turnover in {f(lq["share_ratio60_over_10pct"], 0, pct=True)} of {lq["windows"]} entry windows')
    if lq['MININSUF']:
        why.append(f'only {lq["windows"]} entry windows (< 10)')
    return '; '.join(why) if why else ('all cohort medians ≥ $30M, P10 ≥ $5M, minute check clear' if cov else 'no covered cohort')


def reason(r, lq, median_score):
    strengths, weaknesses = [], []
    vals = {'C1': f"{f(r['C1'], 2)} events/yr", 'C2': f(r['C2'], 0, pct=True), 'C3': f(r['C3'], 0, money=True) + '/day',
            'C4': f(r['C4'], 1, pct=True), 'C5': f(r['C5'], 2, pct=True)}
    for c in A.COMPONENTS:
        p = r[f'pct_{c}']
        if p is None:
            weaknesses.append(f'{COMP_NAMES[c]} unavailable')
        elif p >= 0.75:
            strengths.append(f'{COMP_NAMES[c]} {vals[c]} (pct {p:.2f})')
        elif p <= 0.25:
            weaknesses.append(f'{COMP_NAMES[c]} {vals[c]} (pct {p:.2f})')
    if r['candidate'] == 'proposed':
        status = 'PROPOSED for SD02/SD03 review'
    elif r['candidate'] == 'reserve':
        status = 'RESERVE (qualifies, beyond the first 20)'
    elif r['candidate'] == 'review-liquidity':
        status = f'REVIEW — liquidity borderline ({liq_reason(lq)})'
    elif r['liquidity'] == 'CLEAR FAIL':
        status = f'NOT PROPOSED — liquidity CLEAR FAIL ({liq_reason(lq)})'
    elif r['score'] <= median_score:
        status = 'NOT PROPOSED — score not above the median'
    elif r['confidence'] == 'LOW':
        status = f"NOT PROPOSED — LOW confidence ({r['baseline_episodes']} baseline episodes; unavailable: {r['unavailable'] or 'none'})"
    elif r['liquidity'] == 'REVIEW':
        status = f'NOT PROPOSED — liquidity REVIEW ({liq_reason(lq)})'
    else:
        status = 'NOT PROPOSED'
    flags = []
    if r['conc_flag']:
        flags.append(f"CONC ({r['r1_top_year']} = {f(r['r1_top_year_share'], 0, pct=True)} of R1 net)")
    if r['lowsample']:
        flags.append('LOWSAMPLE')
    if r['quality'] != 'QOK':
        flags.append(r['quality'])
    if lq['MINFLAG']:
        flags.append('MINFLAG')
    if lq['MININSUF']:
        flags.append('MININSUF')
    if r['instability'] >= 30:
        flags.append(f"unstable rank ({r['rank_min']}–{r['rank_max']})")
    return status, strengths, weaknesses, flags


def symbol_metrics(d, sym):
    c = lambda t, u, h: d['cells'][(sym, t, u, h)]
    r1, r2, r3 = c(0.05, 0.05, 30), c(0.10, 0.05, 30), c(0.15, 0.075, 60)
    lq = d['liq'][sym]
    out = {
        'events5': int(r1['events']), 'events10': int(r2['events']), 'events15': int(r3['events']),
        'freq5': num(r1, 'freq_per_year'), 'freq10': num(r2, 'freq_per_year'),
        'first_eligible': None,
        'R1_rate': num(r1, 'hit_rate'), 'R1_n': int(r1['hits']) + int(r1['fails']), 'R1_cens': int(r1['censored']),
        'R2_rate': num(r2, 'hit_rate'), 'R2_n': int(r2['hits']) + int(r2['fails']),
        'R3_rate': num(r3, 'hit_rate'), 'R3_n': int(r3['hits']) + int(r3['fails']),
        'R1_days': num(r1, 'cond_median_hit_days'), 'R1_km_med': num(r1, 'km_median_days'),
        'R1_ev_med': num(r1, 'event_net_median'), 'R1_ev_p10': num(r1, 'event_net_p10'),
        'R1_ev_mean': num(r1, 'event_net_mean'),
        'R1_path_p10': num(r1, 'path_mae_p10'), 'R1_mae_p10': num(r1, 'mae_p10'),
        'R1_npd': num(r1, 'stream_net_per_day'), 'R1_net': num(r1, 'stream_net'), 'R1_trades': int(r1['stream_complete']),
        'R1_days_occ': num(r1, 'stream_days'), 'R1_util': num(r1, 'stream_utilization'),
        'R1_long': num(r1, 'long_hold_share'), 'R1_hold_med': num(r1, 'hold_median'), 'R1_losses': int(r1['stream_losses']),
        'R1_missed': int(r1['stream_missed']), 'R1_cens_trades': int(r1['stream_censored']),
        'R1_open_unreal': num(r1, 'open_unrealized'),
        'folds_pos': sum(1 for F in ('F1', 'F2', 'F3', 'F4') if num(r1, f'{F}_net_mean') is not None and num(r1, f'{F}_net_mean') > 0),
        'folds_with': sum(1 for F in ('F1', 'F2', 'F3', 'F4') if num(r1, f'{F}_net_mean') is not None),
        'fold_rates': [num(r1, f'{F}_hit_rate') for F in ('F1', 'F2', 'F3', 'F4')],
        'fold_n': [int(r1[f'{F}_hits']) + int(r1[f'{F}_fails']) for F in ('F1', 'F2', 'F3', 'F4')],
        'fold_net': [num(r1, f'{F}_net_mean') for F in ('F1', 'F2', 'F3', 'F4')],
        'dv_med': lq['whole_median'], 'dv_p10': lq['whole_p10'], 'dv_minfold': lq['min_fold_median'],
        'p10_minfold': min(x['p10'] for x in lq['folds'].values()),
    }
    return out


def am1_sensitivity(root, d):
    """EXPLORATORY (AM1): events triggered on the first eligible session (detector armed at i = L while already breached)
    excluded; primary configuration otherwise unchanged. Never replaces the frozen ranking."""
    syms = sorted(d['inv'])
    assert len(syms) == 67, len(syms)
    comps, counts, base = {}, {}, {}
    for sym in syms:
        s = A.load_daily(os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv'), sym)
        fe = s.dates[60]
        full = A.analyze_symbol(s, L=60)
        counts[sym] = {A.pct_label(t): sum(1 for e in full['thetas'][t]['events'] if e['i'] == 60) for t in A.THETAS}
        res = A.analyze_symbol(s, L=60, event_filter=lambda dt, fe=fe: dt != fe)
        cells = [A.cell_metrics(s, res, t, u, h) for t in A.CENTRAL_THETAS for u in A.CENTRAL_TAUS for h in A.CENTRAL_HORIZONS]
        comps[sym] = A.components(cells)
        base[sym] = A.cell_metrics(s, res, 0.05, 0.05, 30)['unique_episodes']
    sc, order = A.score_table(comps, base)
    primary = {r['symbol']: r['rank'] for r in d['scores']['table']}
    res = {'label': 'EXPLORATORY disclosure sensitivity (AMENDMENTS.md AM1); not the frozen ranking',
           'first_eligible_session_events': {k: v for k, v in counts.items() if any(v.values())},
           'symbols_affected': sum(1 for v in counts.values() if any(v.values())),
           'ranks': {s: {'primary': primary[s], 'excluding_first_session_events': sc[s]['rank']} for s in syms},
           'max_abs_rank_change': max(abs(primary[s] - sc[s]['rank']) for s in syms),
           'top20_primary': [s for s in sorted(syms, key=lambda s: primary[s])][:20],
           'top20_sensitivity': order[:20]}
    return res


def pool_planning(prop_n, clear_n):
    sizes = sorted({6, 8, 10, 12, 15, 20, prop_n, clear_n})
    rows = []
    for n in sizes:
        c1, c3 = A.pool_counts(n, 1), A.pool_counts(n, 3)
        rows.append({'n': n, 'pools': c1['pools'], 'by_k': c1['by_k'], 'configs_m1': c1['configs'], 'configs_m3': c3['configs']})
    # planning anchors (measured; planning only)
    anchors = {
        'A03': {'official_evaluations': 6012270, 'configurations': 9072, 'evals_per_config': 6012270 / 9072,
                'wall_hours_end_to_end': 4.0 + 1 / 60, 'fresh_per_s': [935, 1243], 'gate_s_per_job': 10, 'jobs': 655},
        'A01': {'requested_search_evaluations': 103891940, 'gpu_job_hours': 12.6, 'symbol_cutoffs': 28,
                'hours_per_symbol_cutoff': 12.6 / 28},
        'A04D': {'official_evaluations': 1543973, 'job_wall_hours': 35050 / 3600, 'jobs': 291,
                 'note': 'fold slices with full detail ran at 16-25 items/s vs 1,038 requested/s for S1: raw throughput is not end-to-end'},
    }
    e2e = anchors['A03']['official_evaluations'] / anchors['A03']['wall_hours_end_to_end']  # evaluations per hour
    scen = []
    for n in sizes:
        c3 = A.pool_counts(n, 3)
        cfg = c3['configs']
        centre = cfg  # one D24 centre per configuration
        full = cfg * anchors['A03']['evals_per_config']
        prog = cfg + 0.05 * cfg * 17 + 0.01 * cfg * 17 + 0.01 * cfg * anchors['A03']['evals_per_config'] * 4
        scen.append({'n': n, 'configs_m3': cfg,
                     'nominal_centre_screen_evals': centre, 'nominal_centre_hours': centre / e2e,
                     'full_A03_instrument_evals': full, 'full_A03_hours': full / e2e,
                     'progressive_evals': prog, 'progressive_hours': prog / e2e,
                     'sd03_standalone_hours': n * 4 * anchors['A01']['hours_per_symbol_cutoff']})
    return {'sizes': rows, 'anchors': anchors, 'end_to_end_evals_per_hour_A03': e2e, 'scenarios': scen,
            'progressive_rule': 'stage 1: every configuration centre on D24; stage 2: top 5 % + a 1 % rescue/control sample '
                                'at a 16-draw rung (17 evaluations); stage 3: top 1 % with the full A03 instrument (≈ 663) on '
                                'D24 and the three fold doors (x4); planning arithmetic only',
            'uncertainty': 'x0.5 to x2 (job overhead, fold detail, compression, gates; A04D fold slices ran ~50x slower '
                           'per item than centres)'}


def main(root):
    d = load(root)
    sc = d['scores']
    table = sc['table']
    med_score = sc['score_median']
    out_dir = os.path.join(root, SD, 'results', 'analysis')
    os.makedirs(out_dir, exist_ok=True)
    M = {r['symbol']: symbol_metrics(d, r['symbol']) for r in table}
    am1 = am1_sensitivity(root, d)
    json.dump(am1, open(os.path.join(out_dir, 'am1-first-session.json'), 'w'), indent=1)
    clear = [r['symbol'] for r in table if r['liquidity'] == 'CLEAR PASS']
    plan = pool_planning(len(sc['candidates']['proposed']), len(clear))
    os.makedirs(os.path.join(root, SD, 'results', 'pools'), exist_ok=True)
    json.dump(plan, open(os.path.join(root, SD, 'results', 'pools', 'pool-counts.json'), 'w'), indent=1)

    L = []
    w = L.append
    w('# MSD1-SD01 — complete numbered ranking of every analyzed security (self-contained)\n')
    w('Development window **2016-01-04 → 2024-12-31 only** (New York regular sessions; the validation window 2025-01-01 → '
      '2026-10-23 stayed sealed). 67 securities analyzed uniformly from audited, physically bounded D24 doors; COPX excluded '
      '(owner decision, metadata only); GDXJ, OIH, XLRE and 11 Stooq-only names blocked (no bounded view). Evidence category: '
      'formal historical research, **exploratory and descriptive** — raw-price recovery proxies, **not D1 backtests, not '
      'optimized results, not a prediction of pooled results and not a deployment recommendation**. Frozen method: '
      '`PROTOCOL.md` (freeze `results/protocol-freeze.json`); amendments `AMENDMENTS.md`.\n')
    w('**How the score works (frozen, PROTOCOL.md §8).** Detector: close ≤ (1 − θ) × the highest of the previous 60 closes; '
      'one event per threshold per drawdown episode (rearm only after a close at or above the event\'s reference high); entry at '
      'the next session\'s open; exit at the next open after the first close ≥ entry × (1 + τ) or after the horizon h (calendar '
      'days); net = $100k × [X(1 − 5 bps)/(E(1 + 5 bps)) − 1] − $100k × 11 % × days/365. For each of 36 central cells (θ 5/7.5/10/15 %, '
      'τ 3/5/7.5 %, h 15/30/60 d) five statistics are computed; each symbol\'s value is the **median over the cells**; the score is '
      'the mean of the five percentile ranks across the 67 symbols (1 = best; an unavailable component counts 0): '
      '**C1** events per year · **C2** hit rate incl. failures · **C3** net $ per occupied day (non-overlapping stream, per $100k) · '
      '**C4** P10 of the adverse path to the exit · **C5** worst development fold\'s mean net per event. Liquidity is a separate '
      'gate, never a score input. Representative cells: **R1** (5 %, 5 %, 30 d), **R2** (10 %, 5 %, 30 d), **R3** (15 %, 7.5 %, 60 d).\n')
    w('All 67 have the full common history (2,264 sessions, first eligible event session 2016-03-31 after the 60-session '
      'warmup): there is no shorter-history table. The six reference securities (DE, DIS, GDX, ITB, IYT, VGT) are marked ★ and '
      'were treated exactly like every other name.\n')

    w('## 1. Complete ranking (all 67, by score)\n')
    w('| # | Ticker | Name | Asset class | Score | C1 ev/yr | C2 hit | C3 $/day | C4 P10 path | C5 worst fold | Baseline episodes | Confidence | Quality | Liquidity | Candidate | Rank range (11 variants) |')
    w('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
    for r in table:
        s = r['symbol']
        inv = d['inv'][s]
        w(f"| {r['rank']} | {'★ ' if s in INC else ''}{s} | {inv.get('name') or ''} | {inv.get('assetClass') or ''} | "
          f"{r['score']:.3f} | {f(r['C1'], 2)} | {f(r['C2'], 0, pct=True)} | {f(r['C3'], 0, money=True)} | "
          f"{f(r['C4'], 1, pct=True)} | {f(r['C5'], 2, pct=True)} | {r['baseline_episodes']} | {r['confidence']} | {r['quality']} | "
          f"{r['liquidity']} | {r['candidate'] or '—'} | {r['rank_min']}–{r['rank_max']} |")
    w('')
    w('## 2. Measured values by rank (representative cells; complete events only; censored events excluded, never failures)\n')
    w('| # | Ticker | Events θ 5/10/15 % | Ev/yr 5 % | R1 hit (n; cens.) | R2 hit (n) | R3 hit (n) | R1 median days to hit | R1 event net median / P10 | R1 P10 path MAE | R1 stream net (trades) | R1 $/occupied day | R1 utilization | R1 long-hold share | R1 hold median d | Folds with R1 net > 0 |')
    w('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
    for r in table:
        s = r['symbol']
        m = M[s]
        w(f"| {r['rank']} | {'★ ' if s in INC else ''}{s} | {m['events5']}/{m['events10']}/{m['events15']} | {f(m['freq5'], 2)} | "
          f"{f(m['R1_rate'], 0, pct=True)} ({m['R1_n']}; {m['R1_cens']}) | {f(m['R2_rate'], 0, pct=True)} ({m['R2_n']}) | "
          f"{f(m['R3_rate'], 0, pct=True)} ({m['R3_n']}) | {f(m['R1_days'], 0)} | {f(m['R1_ev_med'], 1, pct=True)} / {f(m['R1_ev_p10'], 1, pct=True)} | "
          f"{f(m['R1_path_p10'], 1, pct=True)} | {f(m['R1_net'], 0, money=True)} ({m['R1_trades']}) | {f(m['R1_npd'], 0, money=True)} | "
          f"{f(m['R1_util'], 1, pct=True)} | {f(m['R1_long'], 0, pct=True)} | {f(m['R1_hold_med'], 0)} | {m['folds_pos']}/{m['folds_with']} |")
    w('')
    w('## 3. Liquidity by rank (daily regular-session turnover, OHLC4 × volume; cohorts = F1 2016–19, F2 2020–21, F3 2022–23, F4 2024)\n')
    w('| # | Ticker | Median daily $ | P10 daily $ | Lowest cohort median | Lowest cohort P10 | $100k ÷ median day | Entry windows (> 10 % of first hour) | Study 9 D5 | Label | Why |')
    w('|---|---|---|---|---|---|---|---|---|---|---|')
    for r in table:
        s = r['symbol']
        lq = d['liq'][s]
        m = M[s]
        w(f"| {r['rank']} | {'★ ' if s in INC else ''}{s} | {millions(lq['whole_median'])} | {millions(lq['whole_p10'])} | "
          f"{millions(m['dv_minfold'])} | {millions(m['p10_minfold'])} | {f(lq['order_share_of_median'], 2, pct=True)} | "
          f"{lq['windows']} ({lq['windows_ratio60_over_10pct']}) | {'pass' if lq['study9_D5'] else 'fail'} | {lq['label']} | {liq_reason(lq)} |")
    w('')
    w('## 4. The ranking split by the liquidity gate (rank numbers within each table; overall rank in brackets)\n')
    for lab, title in (('CLEAR PASS', 'Liquidity CLEAR PASS (eligible for the primary universe)'),
                       ('REVIEW', 'Liquidity REVIEW (borderline or insufficient minute observations: not approved pending owner review)'),
                       ('CLEAR FAIL', 'Liquidity CLEAR FAIL (excluded from the recommended primary universe; price evidence kept)')):
        rows = [r for r in table if r['liquidity'] == lab]
        w(f'### {title} — {len(rows)} securities\n')
        w('| # | Ticker | Score | Confidence | Status |')
        w('|---|---|---|---|---|')
        for i, r in enumerate(rows, 1):
            st = reason(r, d['liq'][r['symbol']], med_score)[0]
            w(f"| {i} [{r['rank']}] | {'★ ' if r['symbol'] in INC else ''}{r['symbol']} | {r['score']:.3f} | {r['confidence']} | {st} |")
        w('')
    w('## 5. Reasons for every security (rule-based, from measured values)\n')
    w('| # | Ticker | Status | Strengths (percentile ≥ 0.75) | Weaknesses (≤ 0.25 or unavailable) | Flags |')
    w('|---|---|---|---|---|---|')
    for r in table:
        st, sg, wk, fl = reason(r, d['liq'][r['symbol']], med_score)
        w(f"| {r['rank']} | {'★ ' if r['symbol'] in INC else ''}{r['symbol']} | {st} | {'; '.join(sg) or '—'} | {'; '.join(wk) or '—'} | {'; '.join(fl) or '—'} |")
    w('')
    w('## 6. The six reference securities on the same footing\n')
    w('| Ticker | Rank | Score | Liquidity | Confidence | Candidate | Rank range | Note |')
    w('|---|---|---|---|---|---|---|---|')
    for s in INC:
        r = next(x for x in table if x['symbol'] == s)
        st = reason(r, d['liq'][s], med_score)[0]
        w(f"| {s} | {r['rank']} | {r['score']:.3f} | {r['liquidity']} | {r['confidence']} | {r['candidate'] or '—'} | {r['rank_min']}–{r['rank_max']} | {st} |")
    w('')
    w('## 7. Top 20 by score — candidate cards\n')
    for r in table[:20]:
        s = r['symbol']
        m = M[s]
        lq = d['liq'][s]
        st, sg, wk, fl = reason(r, lq, med_score)
        w(f"### {r['rank']}. {'★ ' if s in INC else ''}{s} — {d['inv'][s].get('name') or ''} ({d['inv'][s].get('assetClass') or ''})\n")
        w(f"- **Status:** {st}. Score {r['score']:.3f}; confidence {r['confidence']}; liquidity {r['liquidity']}; profile {r['profile']}; rank range {r['rank_min']}–{r['rank_max']} over the 11 variants.")
        w(f"- **Events:** {m['events5']} at 5 % ({f(m['freq5'], 2)}/yr), {m['events10']} at 10 %, {m['events15']} at 15 %; {r['baseline_episodes']} baseline episodes.")
        w(f"- **Recovery:** R1 {f(m['R1_rate'], 0, pct=True)} of {m['R1_n']} complete events ({m['R1_cens']} censored), median {f(m['R1_days'], 0)} days to the target; R2 {f(m['R2_rate'], 0, pct=True)} (n {m['R2_n']}); R3 {f(m['R3_rate'], 0, pct=True)} (n {m['R3_n']}). By fold (R1 hit rate, n): " +
          ', '.join(f"F{i + 1} {f(x, 0, pct=True)} ({n})" for i, (x, n) in enumerate(zip(m['fold_rates'], m['fold_n']))) + '.')
        w(f"- **Economics (R1 proxy, $100k slot):** {m['R1_trades']} non-overlapping trades, Σ net {f(m['R1_net'], 0, money=True)} over {f(m['R1_days_occ'], 0)} occupied days = {f(m['R1_npd'], 0, money=True)}/day; event net median {f(m['R1_ev_med'], 1, pct=True)}, P10 {f(m['R1_ev_p10'], 1, pct=True)}; P10 adverse path {f(m['R1_path_p10'], 1, pct=True)}; {m['R1_losses']} losing trades; long-hold (> 30 d) share {f(m['R1_long'], 0, pct=True)}.")
        w(f"- **Central-grid medians:** C1 {f(r['C1'], 2)}/yr, C2 {f(r['C2'], 0, pct=True)}, C3 {f(r['C3'], 0, money=True)}/day, C4 {f(r['C4'], 1, pct=True)}, C5 {f(r['C5'], 2, pct=True)}.")
        w(f"- **Strengths:** {'; '.join(sg) or '—'}. **Weaknesses:** {'; '.join(wk) or '—'}. **Flags:** {'; '.join(fl) or '—'}.")
        w(f"- **Liquidity:** median day {millions(lq['whole_median'])}, lowest cohort median {millions(m['dv_minfold'])}; {lq['windows']} entry windows, {lq['windows_ratio60_over_10pct']} with $100k > 10 % of the first hour.\n")
    w('## 8. Alternative rankings (top 15 each; full ranks in `results/scores/rankings.csv`)\n')
    alts = ('frequency', 'recovery_probability', 'recovery_speed', 'productivity', 'downside_temporal_stability')
    w('| Position | ' + ' | '.join(a.replace('_', ' ') for a in alts) + ' |')
    w('|---' * (len(alts) + 1) + '|')
    by_alt = {a: sorted(table, key=lambda r: r['alt'][a]) for a in alts}
    for i in range(15):
        w(f'| {i + 1} | ' + ' | '.join(by_alt[a][i]['symbol'] for a in alts) + ' |')
    w('')
    w('## 9. Rank instability (primary and ten frozen variants; never used to re-rank)\n')
    vnames = list(table[0]['ranks'].keys())
    w('| # | Ticker | ' + ' | '.join(vnames) + ' | Range |')
    w('|---' * (len(vnames) + 3) + '|')
    for r in table:
        w(f"| {r['rank']} | {r['symbol']} | " + ' | '.join(str(r['ranks'][v]) for v in vnames) + f" | {r['instability']} |")
    w('')
    w('Variants: LOO-Cx = leave one component out; L20 / L120 = 20- and 120-session reference highs; HYS = hysteresis rearm '
      '(also rearms when the drawdown from the current trailing high is ≤ θ/2); L2020O = events triggered in 2020 removed; '
      'available-only = unavailable components dropped from the mean instead of counting 0.\n')
    w('## 10. Preliminary candidate list for SD02/SD03 review (not an approved universe)\n')
    w('Rule (frozen): liquidity CLEAR PASS, confidence not LOW, not QBLOCK, score above the median of all 67 '
      f"({med_score:.3f}); ordered by score; the first 20 proposed, the rest reserve; above-median REVIEW-liquidity names listed apart.\n")
    w(f"- **Proposed ({len(sc['candidates']['proposed'])}):** " + ', '.join(f"{s}{' ★' if s in INC else ''}" for s in sc['candidates']['proposed']))
    w(f"- **Reserve ({len(sc['candidates']['reserve'])}):** " + (', '.join(sc['candidates']['reserve']) or '—'))
    w(f"- **Liquidity review ({len(sc['candidates']['review_liquidity'])}):** " + (', '.join(sc['candidates']['review_liquidity']) or '—'))
    w('- Every other analyzed security stays in the discovery record (sections 1–5) with its reason; nothing is deleted.\n')
    w('## 11. Not analyzed (inventory)\n')
    w('| Ticker | Status | Reason |')
    w('|---|---|---|')
    for inv in sorted(d['inv_rows'], key=lambda r: (r['symbol'], r['status'])):
        if inv['status'] != 'ANALYZE':
            w(f"| {inv['symbol']} | {inv['status']} | {inv['reason']} |")
    w('')
    w(f"## 12. Exploratory disclosure (AMENDMENTS.md AM1; not the frozen ranking)\n")
    w(f"{am1['symbols_affected']} securities have at least one event on the first eligible session (2016-03-31: the detector "
      f"is armed after the 60-session warmup while the close is already below the threshold). Excluding those events changes "
      f"ranks by at most {am1['max_abs_rank_change']} places; top 20 without them: {', '.join(am1['top20_sensitivity'])}. "
      f"Details: `results/analysis/am1-first-session.json`.\n")
    open(os.path.join(root, SD, 'RANKINGS.md'), 'w').write('\n'.join(L) + '\n')

    # ---- supporting tables for REPORT.md ----
    T = []
    t = T.append
    t('# MSD1-SD01 — supporting tables (generated by tools/multi-security-d1-pool/sd01/report.py)\n')
    t('## Data quality (per symbol; extraction facts and adjusted-series checks)\n')
    t('| Ticker | Flag | Sessions | Missing | Rows read | Last row (UTC) | Extended-hours bars dropped | Sessions without closing print | Sparse sessions (< 50 % minutes) | Zero-volume bars | Splits applied (dev) | Discontinuity | Overnight moves ≥ 15 % | Unexplained ≥ 30 % gaps |')
    t('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
    for s in sorted(d['qual']):
        q = d['qual'][s]
        t(f"| {s} | {q['flag']} | {q['sessions']} | {len(q['missingSessions'])} | {q['rows']:,} | {q['lastRowUtc']} | {q['extendedHoursBars']:,} | "
          f"{q['sessionsWithoutClosingPrint']} | {q['sparseSessions']} | {q['zeroVolumeBars']} | "
          f"{', '.join(x['effectiveDate'] + ' ×' + str(x['ratio']) for x in q['splitsApplied']) or '—'} | "
          f"{', '.join(x['date'] + ' ×' + format(x['factor'], '.4f') for x in q['discontinuities']) or '—'} | "
          f"{', '.join(x['date'] + ' ' + format(x['move'] * 100, '+.1f') + '%' for x in q['overnightMovesGe15']) or '—'} | "
          f"{len(q['unexplainedSplitGaps'])} |")
    t('')
    t('## Fold-local R1 hit rates and mean event net (F1 2016–19, F2 2020–21, F3 2022–23, F4 2024; outcomes ending inside the fold)\n')
    t('| # | Ticker | F1 hit (n) | F2 hit (n) | F3 hit (n) | F4 hit (n) | F1 net | F2 net | F3 net | F4 net | R1 top exit year (share) | 2020 share | CONC |')
    t('|---|---|---|---|---|---|---|---|---|---|---|---|---|')
    for r in table:
        m = M[r['symbol']]
        t(f"| {r['rank']} | {r['symbol']} | " + ' | '.join(f"{f(x, 0, pct=True)} ({n})" for x, n in zip(m['fold_rates'], m['fold_n'])) + ' | ' +
          ' | '.join(f(x, 1, pct=True) for x in m['fold_net']) +
          f" | {r['r1_top_year'] or '—'} ({f(r['r1_top_year_share'], 0, pct=True)}) | {f(r['r1_2020_share'], 0, pct=True)} | {'yes' if r['conc_flag'] else '—'} |")
    t('')
    # complementarity among proposed + incumbents
    comp = d['comp']
    focus = list(dict.fromkeys(sc['candidates']['proposed'] + list(INC)))
    m1 = comp['thetas']['5']['matrices']['w1']
    t('## Complementarity among the proposed names and the reference six (θ 5 %, ±1 session; fraction of row events with a column event, lift vs independence in brackets)\n')
    t('| A \\ B | ' + ' | '.join(focus) + ' |')
    t('|---' * (len(focus) + 1) + '|')
    for a in focus:
        cells_ = []
        for b in focus:
            if a == b:
                cells_.append('—')
            else:
                fr, li = m1['fraction'][a].get(b), m1['lift'][a].get(b)
                cells_.append(f"{f(fr, 0, pct=True)} ({f(li, 1)})")
        t(f'| {a} | ' + ' | '.join(cells_) + ' |')
    t('')
    br = comp['broad']
    t(f"## Broad-crash clustering (θ 5 %: a trigger is broad when ≥ {br['threshold_symbols']} of 67 symbols trigger within ±5 sessions)\n")
    t('Broad periods: ' + '; '.join(f'{a} → {b}' if a != b else a for a, b in br['periods']) + '\n')
    t('| Ticker | 5 % events | in broad clusters | share |')
    t('|---|---|---|---|')
    for r in table:
        b = br['per_symbol'][r['symbol']]
        t(f"| {r['symbol']} | {b['events']} | {b['broad']} | {f(b['share'], 0, pct=True)} |")
    t('')
    t('## Pool counts (no pool allocated; Σ C(n, k), k = 2…min(5, n); configurations Σ C(n, k) m^k)\n')
    t('| n | Pools | by k (2/3/4/5) | Configurations m = 1 | m = 3 |')
    t('|---|---|---|---|---|')
    for r in plan['sizes']:
        t(f"| {r['n']} | {r['pools']:,} | {'/'.join(str(r['by_k'].get(k, 0)) for k in (2, 3, 4, 5))} | {r['configs_m1']:,} | {r['configs_m3']:,} |")
    t('')
    t(f"## Planning scenarios (estimates from A03's end-to-end rate ≈ {plan['end_to_end_evals_per_hour_A03'] / 1e6:.2f} M evaluations/hour; uncertainty {plan['uncertainty']})\n")
    t('| n | Configurations (m = 3) | Nominal centre screen: evals / h | Full A03 instrument: evals / h | Progressive (3 stages): evals / h | SD03 standalone (4 cutoffs, A01 rate): GPU-job h |')
    t('|---|---|---|---|---|---|')
    for r in plan['scenarios']:
        t(f"| {r['n']} | {r['configs_m3']:,} | {r['nominal_centre_screen_evals'] / 1e6:,.2f} M / {r['nominal_centre_hours']:.1f} | "
          f"{r['full_A03_instrument_evals'] / 1e6:,.0f} M / {r['full_A03_hours']:,.0f} | {r['progressive_evals'] / 1e6:,.1f} M / {r['progressive_hours']:.1f} | "
          f"{r['sd03_standalone_hours']:.1f} |")
    t('')
    t(f"Progressive rule: {plan['progressive_rule']}.\n")
    open(os.path.join(out_dir, 'tables.md'), 'w').write('\n'.join(T) + '\n')
    print('RANKINGS.md, tables.md, am1, pool-counts written;', 'AM1 max rank change', am1['max_abs_rank_change'])


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
