"""MSD1-A04C analysis (no evaluation; reads only sealed records): writes assignment04c/analysis/*.csv|json and tables.md.
    python3 -I tools/multi-security-d1-pool/a04c/analyze.py <repo root>
Deterministic: stable orderings; medians by the linear-interpolation quantile; dollars rounded to cents.
"""
import csv, hashlib, io, json, os, statistics, sys
from collections import Counter, defaultdict

R = sys.argv[1]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04c')
RES = os.path.join(A, 'results')
OUT = os.path.join(A, 'analysis')
os.makedirs(OUT, exist_ok=True)
CUTS = ['C19', 'C21', 'C23']
SYMS = ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']
CATS = ['neither', 'VGT only', 'GDX only', 'both']
ARMS = ['S0', 'S0G', 'S1', 'S2', 'S2u', 'S3', 'S3u', 'S4', 'F']
LIM40, LIM25, LIM35 = 40000, 25000, 35000


def num(x):
    if isinstance(x, str):
        return {'__Inf': float('inf'), '__-Inf': float('-inf'), '__NaN': float('nan')}[x]
    return x


def load(p):
    return json.load(open(p))


def q(xs, f):
    s = sorted(xs)
    if not s:
        return None
    k = (len(s) - 1) * f
    lo = int(k)
    hi = min(lo + 1, len(s) - 1)
    return s[lo] + (s[hi] - s[lo]) * (k - lo)


def med(xs):
    v = q(xs, 0.5)
    return None if v is None else round(v, 2)


def r2(x):
    return None if x is None else round(x, 2)


def wcsv(name, rows, cols):
    with open(os.path.join(OUT, name), 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(cols)
        for r in rows:
            w.writerow([('' if r.get(c) is None else r.get(c)) for c in cols])


def wjson(name, obj):
    open(os.path.join(OUT, name), 'w').write(json.dumps(obj, indent=1, ensure_ascii=False, sort_keys=False) + '\n')


md = []


def table(title, cols, rows):
    md.append(f'\n### {title}\n')
    md.append('| ' + ' | '.join(cols) + ' |')
    md.append('|' + '|'.join(['---'] * len(cols)) + '|')
    for r in rows:
        md.append('| ' + ' | '.join('' if v is None else (f'{v:,.0f}' if isinstance(v, float) and abs(v) >= 100 else str(v)) for v in r) + ' |')


def k(x):
    return None if x is None else round(x / 1000, 1)


pools = load(os.path.join(A, 'MANIFEST.json'))['pools']
PK = {p['key']: p for p in pools}

# ---------------- 1. historical baselines (sealed audit) ----------------
aud = load(os.path.join(RES, 'audit', 'baselines.json'))
base_rows = []
for arm, v in aud['copxFree56']['arms'].items():
    base_rows.append({'arm': arm, **{kk: v[kk] for kk in ['n', 'supported', 'profitable', 'ddWithin40', 'within35', 'medianNet', 'medianDd', 'c19SliceAbove40', 'c21SliceAbove40', 'c23SliceAbove40', 'missing']},
                      'bestNet': f"{v['bestNet']['pool']} {v['bestNet']['net']}", 'worstNet': f"{v['worstNet']['pool']} {v['worstNet']['net']}", 'lowestDd': f"{v['lowestDd']['pool']} {v['lowestDd']['dd']}",
                      'supportedPools': ' '.join(v['supportedPools'])})
wcsv('baselines-copxfree56.csv', base_rows, list(base_rows[0].keys()))
table('Historical 56 COPX-free chains (A03 OFF = A04 OFF; A04 fixed common caps; sealed A04 chronology)',
      ['policy', 'supported', 'chain net > 0', 'chained DD ≤ $40k', '≤ $35k', 'median chain net ($k)', 'median chained DD ($k)', '2020–21 slice > $40k', '2022–23 > $40k', '2024 > $40k', 'supported pools'],
      [[r['arm'], r['supported'], r['profitable'], r['ddWithin40'], r['within35'], k(r['medianNet']), k(r['medianDd']), r['c19SliceAbove40'], r['c21SliceAbove40'], r['c23SliceAbove40'], r['supportedPools'] or '—'] for r in base_rows])

# sealed-field risk diagnostics of the historical chains (A04 S2-CH): slice lots' worst marked principal loss, fold-run
# whole-run (2016 → slice end) banked DD (liq.) — labelled, never the slice-reset figure
hist = []
for p in pools:
    for cut in CUTS:
        outer = {'C19': 'D21', 'C21': 'D23', 'C23': 'D24'}[cut]
        rec = load(os.path.join(S, 'assignment04/results/S2-CH', f"a04-S2CH-{p['key'].replace('+', '.')}-{outer}-{cut}.json"))
        for a in rec['arms']:
            f = a['figures']
            hist.append({'pool': p['key'], 'cut': cut, 'arm': a['arm'], 'sliceNet': a['row']['sliceNet'], 'sliceDd': a['row']['sliceDd'],
                         'sliceLotsWorstPrincipalLossMarked': r2(num(a['sliceLots']['worstPrincipalLossMarked'])),
                         'wholeRunBankedDdLiq': r2(num(a['wholeRun']['envelope']['bankedDdLiquidation'])),
                         'wholeRunPrincipalLossLiq': r2(num(a['wholeRun']['envelope']['principalLossLiquidation'])),
                         'sliceCapExits': a['sliceCapExits']['n'], 'occupancyWholeRun': f['centre']['occupancy'],
                         'holdMax': f['hold']['closed']['max'] if f['hold'].get('closed') else None})
wcsv('historical-fold-runs-copxfree.csv', hist, list(hist[0].keys()))
hrisk = []
for arm in ['OFF'] + [f'common:{n}' for n in [5, 10, 15, 20, 30, 45, 60, 90, 120, 180]]:
    xs = [h for h in hist if h['arm'] == arm]
    hrisk.append([arm, sum(h['sliceLotsWorstPrincipalLossMarked'] > LIM25 for h in xs), sum(h['wholeRunBankedDdLiq'] > LIM25 for h in xs), len(xs),
                  k(med([h['sliceLotsWorstPrincipalLossMarked'] for h in xs])), k(med([h['wholeRunBankedDdLiq'] for h in xs]))])
table('Historical fold runs: the other two caps from sealed fields (168 fold runs per policy; labelled proxies)',
      ['policy', 'slice-lot worst marked principal loss > $25k', 'whole-run (2016 → slice end) banked DD (liq.) > $25k', 'fold runs', 'median slice-lot PL ($k)', 'median whole-run BD ($k)'], hrisk)

# ---------------- 2. S0 failure episodes (B0 + exact attribution) ----------------
B0 = {c: load(os.path.join(RES, 'B0', f'{c}.json')) for c in CUTS}
ATT = {c: load(os.path.join(RES, 'attribution', f'{c}.json')) for c in CUTS}
TR = {c: load(os.path.join(RES, 'T', f'{c}.json')) for c in CUTS}
ep_rows = []
for c in CUTS:
    att = {r['pool']: r for r in ATT[c]['rows']}
    for r in B0[c]['rows']:
        s = r['outer']['slice']
        a = att[r['pool']]
        top = sorted(a['attribution']['lots'], key=lambda x: -x['contribution'])
        t0 = [e for e in TR[c]['entries'] if e['pool'] == r['pool'] and e['bank'] == 'cap:OFF'][0]['metrics']
        fb = a['firstBreach40']
        ep_rows.append({'cut': c, 'pool': r['pool'], 'size': PK[r['pool']]['size'], 'category': PK[r['pool']]['category'],
                        'trainNet': t0['net'], 'trainDd': t0['markedDd'], 'trainGate': t0['gate']['pass'], 'trainGateReasons': '; '.join(t0['gate']['reasons']),
                        'trainOpenLot': (t0['openLot']['book'] + ' ' + t0['openLot']['entry'] + f" ×{t0['openLot']['multiple']}") if t0['openLot'] else '',
                        'sliceNet': s['net'], 'sliceDd': s['markedDd'], 'sliceBdLiq': s['bankedDdLiq'], 'slicePlLiq': s['principalLossLiq'],
                        'peak': a['peak'], 'trough': a['trough'], 'recovery': a['recovery'],
                        'firstBreach': fb['t'] if fb else None, 'firstBreachLot': (fb['lot']['book'] + ' ' + fb['lot']['entry']) if fb and fb['lot'] else None,
                        'top1': f"{top[0]['book']} {top[0]['entry']} {top[0]['role']} {top[0]['contribution']}" if top else None,
                        'top2': f"{top[1]['book']} {top[1]['entry']} {top[1]['role']} {top[1]['contribution']}" if len(top) > 1 else None,
                        'top3': f"{top[2]['book']} {top[2]['entry']} {top[2]['role']} {top[2]['contribution']}" if len(top) > 2 else None,
                        'refusedInDdWindow': len(a['refusedInWindow']), 'carriedAtBoundary': len(s['carried']), 'lots': s['lots']})
wcsv('s0-slices.csv', ep_rows, list(ep_rows[0].keys()))

fold_tab = []
for c in CUTS:
    xs = [e for e in ep_rows if e['cut'] == c]
    fold_tab.append([c, len(xs), sum(e['sliceDd'] > LIM40 for e in xs), sum(e['sliceBdLiq'] > LIM25 for e in xs), sum(e['slicePlLiq'] > LIM25 for e in xs), sum(e['sliceNet'] > 0 for e in xs),
                     k(med([e['sliceNet'] for e in xs])), k(med([e['sliceDd'] for e in xs])), k(max(e['sliceDd'] for e in xs)), sum(e['trainGate'] for e in xs)])
table('S0 (legacy fold primaries) slice by slice, 56 COPX-free pools (B0 replays = the sealed A03 records)',
      ['fold', 'pools', 'slice reset DD > $40k', 'slice banked DD (liq.) > $25k', 'slice principal loss (liq.) > $25k', 'slice net > 0', 'median slice net ($k)', 'median slice DD ($k)', 'worst slice DD ($k)', 'passes G_T on training'], fold_tab)

# grouped episodes: the same funded lot across pools (book, entry) among the three largest contributors of each breach
groups = []
for c in ['C19', 'C21']:
    g = defaultdict(list)
    for r in ATT[c]['rows']:
        if r['sliceDd'] <= LIM40:
            continue
        for l in sorted(r['attribution']['lots'], key=lambda x: -x['contribution'])[:3]:
            g[(l['book'], l['entry'], l['exit'])].append((r['pool'], l))
    for (book, entry, exit_), v in sorted(g.items(), key=lambda kv: (-len(kv[1]), kv[0])):
        l0 = v[0][1]
        roles = Counter(x[1]['role'] for x in v)
        groups.append({'cut': c, 'book': book, 'entry': entry, 'exit': exit_, 'pools': len(v), 'medianContribution': med([x[1]['contribution'] for x in v]),
                       'medianGiveback': med([x[1]['profitGiveback'] for x in v]), 'medianPrincipalLoss': med([x[1]['principalLoss'] for x in v]),
                       'roles': '; '.join(f'{a} {b}' for a, b in sorted(roles.items()))})
wcsv('episodes-grouped.csv', groups, list(groups[0].keys()))
for c in ['C19', 'C21']:
    xs = [gg for gg in groups if gg['cut'] == c][:12]
    table(f'{c} slice: the funded lots behind the breaches, grouped across pools (each lot counted once per pool among its 3 largest contributors)',
          ['book', 'entry', 'exit', 'pools', 'median contribution ($)', 'median profit given back ($)', 'median loss below principal ($)', 'role in the window'],
          [[x['book'], x['entry'], x['exit'] or 'open', x['pools'], x['medianContribution'], x['medianGiveback'], x['medianPrincipalLoss'], x['roles']] for x in xs])

# mechanisms over the distinct slice lots (book, entry) of the 56 S0 runs (deduplicated across pools)
mech = {}
for c in CUTS:
    seen = {}
    for r in ATT[c]['rows']:
        for l in r['sliceLots']:
            seen[(l['book'], l['entry'])] = l
    ls = list(seen.values())
    closed = [l for l in ls if l['exit']]
    mech[c] = {'distinctLots': len(ls), 'losers': sum(l['net'] < 0 for l in closed),
               'winnerTurnedLoser(best≥$5k,net<0)': sum(l['best'] >= 5000 and l['net'] < 0 for l in ls),
               'longHeld(>60d)': sum(l['days'] > 60 for l in ls), 'longHeldLosers(>60d,net<0)': sum(l['days'] > 60 and l['net'] < 0 for l in ls),
               'gapExits': sum('gap' in l['reason'] for l in closed), 'carried': sum(l['carried'] for l in ls),
               'reasons': dict(sorted(Counter(l['reason'] for l in ls).items())),
               'worstLot': min(ls, key=lambda l: l['net']) if ls else None}
wjson('mechanisms.json', mech)
table('Slice lots of the S0 runs (distinct book + entry across the 56 pools)',
      ['fold', 'distinct lots', 'losers', 'winner (best ≥ $5k) turned loser', 'held > 60 days', 'held > 60 d and lost', 'gap exits', 'carried over the boundary', 'worst lot'],
      [[c, m['distinctLots'], m['losers'], m['winnerTurnedLoser(best≥$5k,net<0)'], m['longHeld(>60d)'], m['longHeldLosers(>60d,net<0)'], m['gapExits'], m['carried'],
        f"{m['worstLot']['book']} {m['worstLot']['entry']}→{m['worstLot']['exit']} {m['worstLot']['net']:,.0f} ({m['worstLot']['days']:.0f} d)" if m['worstLot'] else ''] for c, m in mech.items()])

# blocked opportunities (proxy): refusals inside the drawdown windows
blk = []
for c in CUTS:
    for r in ATT[c]['rows']:
        for f in r['refusedInWindow']:
            blk.append({'cut': c, 'pool': r['pool'], **f})
wcsv('refusals-in-dd-windows.csv', blk, ['cut', 'pool', 'book', 'decision', 'occupant', 'virtualNetProxy'])
bt = []
for c in CUTS:
    xs = [b for b in blk if b['cut'] == c]
    bt.append([c, len(xs), len({(b['book'], b['decision']) for b in xs}), r2(sum(b['virtualNetProxy'] for b in {(b['book'], b['decision']): b for b in xs}.values())), sum(b['virtualNetProxy'] > 0 for b in xs)])
table('Decisions refused inside the S0 drawdown windows (peak → trough); the refused virtual trade\'s standalone net is a PROXY, never pool P&L',
      ['fold', 'refusals (pool-level)', 'distinct refused decisions', 'Σ proxy net of the distinct ones ($)', 'pool-level refusals whose proxy was a winner'], bt)

# ---------------- 3. standalone (virtual book) slice outcomes from A01 (the books never see funding) ----------------
a01 = []
for c in CUTS:
    for s in SYMS:
        sl = load(os.path.join(S, 'results/slices', c, f'{s}.json'))
        for row in sl['rows']:
            nb = row.get('neighbourhood') or {}
            a01.append({'cut': c, 'symbol': s, 'roles': ' '.join(row['roles']), 'cell': row['cell'], 'sliceNet': row['sliceNet'], 'sliceDd': row['sliceDd'],
                        'boundaryEquity': row['boundaryEquity'], 'openAtBoundary': len(row.get('openAtBoundary') or []),
                        'nbShare40': nb.get('breachShare'), 'nbTrainingShare40': nb.get('trainingBreachShare'), 'nbMedianSliceDd': nb.get('medianSliceDd')})
wcsv('a01-standalone-slices.csv', a01, list(a01[0].keys()))
prim = [x for x in a01 if 'primary D' in x['roles'].split(' role')[0] or x['roles'].startswith('primary D ') or x['roles'] == 'primary D']
st_rows = []
for c in CUTS:
    for s in SYMS:
        p = [x for x in a01 if x['cut'] == c and x['symbol'] == s and 'role D/robust-profit' in x['roles']][0]
        da = [x for x in a01 if x['cut'] == c and x['symbol'] == s and 'role D-A/robust-profit' in x['roles']][0]
        st_rows.append([c, s, p['cell'], k(p['sliceNet']), k(p['sliceDd']), f"{p['nbTrainingShare40']} → {round(p['nbShare40'], 3)}", da['cell'], k(da['sliceNet']), k(da['sliceDd'])])
table('Standalone (one-book) next-slice results of the fold primaries and the plain-D1 (D-A) primaries (A01 sealed slices; the virtual books of every pool)',
      ['fold', 'symbol', 'primary cell', 'primary slice net ($k)', 'primary slice DD ($k)', 'primary neighbourhood share > $40k: training → next slice', 'D-A cell', 'D-A slice net ($k)', 'D-A slice DD ($k)'], st_rows)

# ---------------- 4. parameter / selection instability ----------------
par = load(os.path.join(OUT, 'params.json'))
inst = []
for r in par['rows']:
    cells = [c['cell'] + (f"/{c['activation']}" if c['activation'] else '') for c in r['cuts']]
    inst.append({'symbol': r['symbol'], 'role': r['role'], 'C19': cells[0], 'C21': cells[1], 'C23': cells[2], 'C24': cells[3],
                 'distinctCells': len(set(c['cell'] for c in r['cuts'])), 'cfgDistance': ' / '.join(str(d['cfgDistance']) for d in r['distance']),
                 'd1MaxNormChange': ' / '.join(str(x) for x in r['d1MaxNormChange'])})
wcsv('instability.csv', inst, list(inst[0].keys()))
table('Cutoff-specific phenotypes of the fold primary (robust-profit) and the plain-D1 primary (A01 sealed; distance = A01 cfgDistance, 1 across cells)',
      ['symbol', 'role', 'C19', 'C21', 'C23', 'C24', 'distinct cells', 'distance C19→C21 / C21→C23 / C23→C24', 'max normalized D1 gene change'],
      [[x['symbol'], x['role'], x['C19'], x['C21'], x['C23'], x['C24'], x['distinctCells'], x['cfgDistance'], x['d1MaxNormChange']] for x in inst if x['role'] in ('robust-profit', 'DA-robust-profit')])

# training sample sizes and concentration of the fold primaries (A01 qualification evidence via the bank manifest + T)
man = load(os.path.join(A, 'MANIFEST.json'))
# ---------------- 5. near-equivalents (N10) ----------------
n10 = []
n10s = []
for c in CUTS:
    rows = load(os.path.join(RES, 'N10', f'{c}.json'))['rows']
    for r in rows:
        n10.append({'cut': c, 'symbol': r['symbol'], 'rank': r['rank'], 'label': r['label'], 'cell': r['cell'], 'trainSelectRobust': r['training']['selectRobust'],
                    'trainCentreNet': r['training']['centreNet'], 'trainLots': r['training']['lots'], 'trainWorstYear': num(r['training']['worstYear']),
                    'sliceNet': r['slice']['net'], 'sliceDd': r['slice']['markedDd'], 'sliceBdLiq': r['slice']['bankedDdLiq'], 'slicePlLiq': r['slice']['principalLossLiq'],
                    'a01Identical': (r['a01Slice'] or {}).get('identical')})
    for s in SYMS:
        xs = [x for x in n10 if x['cut'] == c and x['symbol'] == s]
        rob = [x['trainSelectRobust'] for x in xs]
        sn = [x['sliceNet'] for x in xs]
        sd = [x['sliceDd'] for x in xs]
        # Spearman rank correlation of training robust rank vs slice net
        def ranks(v):
            o = sorted(range(len(v)), key=lambda i: v[i])
            rk = [0] * len(v)
            for j, i in enumerate(o):
                rk[i] = j + 1
            return rk
        ra, rb = ranks(rob), ranks(sn)
        n = len(xs)
        rho = 1 - 6 * sum((a - b) ** 2 for a, b in zip(ra, rb)) / (n * (n * n - 1)) if n > 2 and len(set(sn)) > 1 and len(set(rob)) > 1 else None
        n10s.append({'cut': c, 'symbol': s, 'n': n, 'cells': len({x['cell'] for x in xs}), 'trainRobustMin': min(rob), 'trainRobustMax': max(rob),
                     'trainRobustSpreadPct': round(100 * (max(rob) - min(rob)) / max(rob), 1), 'sliceNetMin': min(sn), 'sliceNetMedian': med(sn), 'sliceNetMax': max(sn),
                     'sliceDdMin': min(sd), 'sliceDdMax': max(sd), 'sliceDdAbove40': sum(d > LIM40 for d in sd), 'spearmanTrainRankVsSliceNet': None if rho is None else round(rho, 2),
                     'primarySliceNet': xs[0]['sliceNet'], 'primaryRankBySliceNet': sorted(sn, reverse=True).index(xs[0]['sliceNet']) + 1})
wcsv('n10.csv', n10, list(n10[0].keys()))
wcsv('n10-summary.csv', n10s, list(n10s[0].keys()))
table('Ten training-near-equivalent members per symbol and cutoff (A01\'s own robust ordering, distinct ledgers), replayed one-book on the next slice',
      ['fold', 'symbol', 'cells', 'training robust net range ($k)', 'spread %', 'slice net min / median / max ($k)', 'slice DD min–max ($k)', '> $40k', 'Spearman (training rank, slice net)', 'primary\'s rank by slice net'],
      [[x['cut'], x['symbol'], x['cells'], f"{k(x['trainRobustMin'])}–{k(x['trainRobustMax'])}", x['trainRobustSpreadPct'], f"{k(x['sliceNetMin'])} / {k(x['sliceNetMedian'])} / {k(x['sliceNetMax'])}",
        f"{k(x['sliceDdMin'])}–{k(x['sliceDdMax'])}", x['sliceDdAbove40'], x['spearmanTrainRankVsSliceNet'], x['primaryRankBySliceNet']] for x in n10s])

# ---------------- 6. caps versus OFF (A04 sealed lot rows, the 56 COPX-free pools) ----------------
cvo = []
for p in pools:
    for cut in CUTS:
        outer = {'C19': 'D21', 'C21': 'D23', 'C23': 'D24'}[cut]
        boundary = {'C19': '2019-12-31', 'C21': '2021-12-31', 'C23': '2023-12-29'}[cut]
        rec = load(os.path.join(S, 'assignment04/results/S2-CH', f"a04-S2CH-{p['key'].replace('+', '.')}-{outer}-{cut}.json"))
        off = rec['arms'][0]

        def alive(lots):
            return {(l['book'], l['entry']): l for l in lots if l['entry'] > boundary or l['exit'] is None or l['exit'] > boundary}
        lo = alive(off['row']['lots'])
        for a in rec['arms'][1:]:
            la = alive(a['row']['lots'])
            same = [x for x in la if x in lo and la[x]['exit'] == lo[x]['exit'] and abs(la[x]['net'] - lo[x]['net']) < 1e-6]
            changed = [x for x in la if x in lo and x not in same]
            new = [x for x in la if x not in lo]
            gone = [x for x in lo if x not in la]
            vgt_delta = sum(l['net'] for kk, l in la.items() if l['book'] == 'D1:VGT') - sum(l['net'] for kk, l in lo.items() if l['book'] == 'D1:VGT')
            all_delta = sum(l['net'] for l in la.values()) - sum(l['net'] for l in lo.values())
            cvo.append({'pool': p['key'], 'category': p['category'], 'size': p['size'], 'cut': cut, 'arm': a['arm'], 'dSliceNet': r2(a['row']['sliceNet'] - off['row']['sliceNet']),
                        'dSliceDd': r2(a['row']['sliceDd'] - off['row']['sliceDd']), 'dWholeRunBdLiq': r2(num(a['wholeRun']['envelope']['bankedDdLiquidation']) - num(off['wholeRun']['envelope']['bankedDdLiquidation'])),
                        'lotsSame': len(same), 'lotsChanged': len(changed), 'lotsNew': len(new), 'lotsGone': len(gone), 'sliceCapExits': a['sliceCapExits']['n'],
                        'capExitNet': r2(a['sliceCapExits']['net']), 'dVgtBooked': r2(vgt_delta), 'dAllBooked': r2(all_delta),
                        'occupancyOff': off['figures']['centre']['occupancy'], 'occupancyArm': a['figures']['centre']['occupancy'],
                        'holdMaxOff': off['figures']['hold']['closed']['max'], 'holdMaxArm': a['figures']['hold']['closed']['max'],
                        'reentriesAfterCapNext': json.dumps(a['figures']['capExits'].get('next'))[:200]})
wcsv('caps-vs-off.csv', cvo, list(cvo[0].keys()))
ct = []
for arm in [f'common:{n}' for n in [5, 10, 15, 20, 30, 45, 60, 90, 120, 180]]:
    for cut in CUTS:
        xs = [x for x in cvo if x['arm'] == arm and x['cut'] == cut]
        vg = [x for x in xs if 'VGT' in x['pool']]
        ct.append([arm, cut, sum(x['dSliceDd'] < 0 for x in xs), sum(x['dSliceNet'] > 0 for x in xs), k(med([x['dSliceNet'] for x in xs])), k(med([x['dSliceDd'] for x in xs])),
                   k(med([x['dWholeRunBdLiq'] for x in xs])), sum(x['lotsChanged'] + x['lotsNew'] + x['lotsGone'] for x in xs), sum(x['sliceCapExits'] for x in xs),
                   k(med([x['dSliceNet'] for x in vg])), k(med([x['dSliceNet'] for x in xs if 'VGT' not in x['pool']]))])
wjson('caps-vs-off-summary.json', ct)
table('Fixed common caps versus OFF on the same fold configurations (56 COPX-free pools per fold; A04 sealed S2-CH)',
      ['cap', 'fold', 'slice DD lower', 'slice net higher', 'median Δ slice net ($k)', 'median Δ slice DD ($k)', 'median Δ whole-run banked DD ($k)', 'Σ slice lots changed + new + gone', 'cap exits in slice', 'median Δ net, VGT pools ($k)', 'median Δ net, non-VGT ($k)'], ct)

# ---------------- 7. chain accounting: adopted lots, flat boundary ----------------
CH = load(os.path.join(RES, 'chains', 'chains.json'))
F = {c: {r['pool']: r['outer'] for r in load(os.path.join(RES, 'F', f'{c}.json'))['rows']} for c in CUTS}
acc = []
for c in CUTS:
    for r in B0[c]['rows']:
        o = r['outer']
        rowlots = o['row']['lots']
        bnd = o['row']['boundary']
        realized_before = sum(l['net'] for l in rowlots if l['exit'] is not None and l['exit'] <= bnd)
        mark_b = o['row']['boundaryEquity'] - realized_before
        carried = o['slice']['carried']
        carried_net = sum(l['net'] for l in carried)
        f = F[c][r['pool']]
        acc.append({'cut': c, 'pool': r['pool'], 'carried': len(carried), 'carriedBook': ' '.join(l['book'] + ' ' + l['entry'] for l in carried), 'carriedMarkAtBoundary': r2(mark_b if carried else 0),
                    'carriedSlicePnl': r2(carried_net - mark_b if carried else 0), 'sliceNetLegacy': o['slice']['net'], 'sliceNetFlat': f['slice']['net'], 'dNet': r2(f['slice']['net'] - o['slice']['net']),
                    'sliceDdLegacy': o['slice']['markedDd'], 'sliceDdFlat': f['slice']['markedDd'], 'dDd': r2(f['slice']['markedDd'] - o['slice']['markedDd'])})
wcsv('chain-accounting.csv', acc, list(acc[0].keys()))
at = []
for c in CUTS:
    xs = [a for a in acc if a['cut'] == c]
    cx = [a for a in xs if a['carried']]
    at.append([c, len(cx), k(med([a['carriedMarkAtBoundary'] for a in cx])) if cx else None, k(med([a['carriedSlicePnl'] for a in cx])) if cx else None,
               sum(a['dNet'] > 0 for a in xs), k(med([a['dNet'] for a in xs])), sum(a['dDd'] < 0 for a in xs), k(med([a['dDd'] for a in xs])), sum(a['sliceDdFlat'] > LIM40 for a in xs)])
table('Lots adopted at the boundary (open in the new fold configuration\'s own run at the cutoff close) and the flat-boundary diagnostic F',
      ['fold', 'pools with an adopted lot', 'median adopted lot mark at the boundary ($k)', 'median adopted lot P&L in the slice ($k)', 'F slice net higher', 'median Δ slice net F − legacy ($k)', 'F slice DD lower', 'median Δ slice DD ($k)', 'F slice DD > $40k'], at)
cross = Counter()
for p in CH['perPool']:
    cross[p['arms']['S0']['drawdownAt'].split(' (')[1] if ' (' in p['arms']['S0']['drawdownAt'] else p['arms']['S0']['drawdownAt']] += 1
wjson('chain-accounting-summary.json', {'s0DrawdownAt': dict(cross), 'table': at})

# ---------------- 8. selectors ----------------
SEL = {c: load(os.path.join(RES, 'selection', f'{c}.json'))['rows'] for c in CUTS}
O = {c: {r['id']: r['outer'] for r in load(os.path.join(RES, 'O', f'{c}.json'))['rows']} for c in CUTS}
B0o = {c: {r['outer']['id']: r['outer'] for r in B0[c]['rows']} for c in CUTS}


def outer_of(c, i):
    return B0o[c].get(i) or O[c].get(i)


Tm = {c: {e['key']: e['metrics'] for e in TR[c]['entries']} for c in CUTS}
srows = []
for p in CH['perPool']:
    for arm in ARMS:
        ch = p['arms'][arm]
        row = {'pool': p['pool'], 'size': p['size'], 'category': p['category'], 'arm': arm, 'complete': ch['complete'], 'abstained': ch['abstained'], 'supported': ch['supported'],
               'threeCap': ch['threeCap'], 'within35': ch['within35'], 'net': ch['net'], 'drawdown': ch['drawdown'], 'drawdownAt': ch['drawdownAt'], 'cashWithin': ch['cashInclusive']['withinCeiling'],
               'charges': ch['charges']}
        for i, part in enumerate(ch['parts']):
            c = CUTS[i]
            row[f'{c}_choice'] = (ch['choices'][i]['key'] or '').split('|')[-1] if arm != 'F' else 'flat-boundary'
            row[f'{c}_sliceNet'] = part['sliceNet'] if part['id'] else None
            row[f'{c}_sliceDd'] = part['sliceDd'] if part['id'] else None
            row[f'{c}_bdLiq'] = part['sliceBankedDdLiq']
            row[f'{c}_plLiq'] = part['slicePrincipalLossLiq']
        # proposed A05 criterion: complete, every fold passed G_T, supported, three caps
        gates = []
        if arm not in ('F',):
            for i, c in enumerate(CUTS):
                kk = ch['choices'][i]['key']
                gates.append(bool(kk) and Tm[c][kk]['gate']['pass'])
        row['allFoldsPassedGT'] = all(gates) if gates else None
        row['proposedA05'] = bool(row['allFoldsPassedGT']) and ch['threeCap']
        srows.append(row)
wcsv('selectors.csv', srows, list(srows[0].keys()))
U = CH['U']


def summ(xs):
    return {'n': len(xs), 'complete': sum(x['complete'] for x in xs), 'abstainedFolds': sum(x['abstained'] for x in xs), 'supported': sum(x['supported'] for x in xs),
            'threeCap': sum(x['threeCap'] for x in xs), 'within35': sum(x['within35'] for x in xs), 'cashWithin': sum(x['cashWithin'] for x in xs),
            'proposedA05': sum(bool(x['proposedA05']) for x in xs), 'netPositive': sum(x['net'] > 0 for x in xs),
            'medianNet': med([x['net'] for x in xs]), 'medianDd': med([x['drawdown'] for x in xs]), 'bestNet': max(x['net'] for x in xs), 'worstNet': min(x['net'] for x in xs),
            'lowestDd': min(x['drawdown'] for x in xs)}


selsum = {arm: summ([x for x in srows if x['arm'] == arm]) for arm in ARMS}
s0 = {x['pool']: x for x in srows if x['arm'] == 'S0'}
for arm in ARMS:
    xs = [x for x in srows if x['arm'] == arm]
    selsum[arm]['vsS0'] = {'netHigher': sum(x['net'] > s0[x['pool']]['net'] for x in xs), 'netLower': sum(x['net'] < s0[x['pool']]['net'] for x in xs),
                           'ddLower': sum(x['drawdown'] < s0[x['pool']]['drawdown'] for x in xs), 'ddHigher': sum(x['drawdown'] > s0[x['pool']]['drawdown'] for x in xs),
                           'medianDeltaNet': med([x['net'] - s0[x['pool']]['net'] for x in xs]), 'medianDeltaDd': med([x['drawdown'] - s0[x['pool']]['drawdown'] for x in xs])}
    selsum[arm]['byCategory'] = {cat: summ([x for x in xs if x['category'] == cat]) for cat in CATS}
    selsum[arm]['bySize'] = {str(sz): summ([x for x in xs if x['size'] == sz]) for sz in [2, 3, 4, 5]}
    selsum[arm]['bySymbol'] = {s: summ([x for x in xs if s in x['pool'].split('+')]) for s in SYMS}
    selsum[arm]['supportedPools'] = [x['pool'] for x in xs if x['supported']]
    selsum[arm]['perFold'] = {c: {'abstained': sum(x[f'{c}_sliceNet'] is None for x in xs), 'sliceDdAbove40': sum((x[f'{c}_sliceDd'] or 0) > LIM40 for x in xs),
                                  'medianSliceNet': med([x[f'{c}_sliceNet'] for x in xs if x[f'{c}_sliceNet'] is not None]),
                                  'medianSliceDd': med([x[f'{c}_sliceDd'] for x in xs if x[f'{c}_sliceDd'] is not None])} for c in CUTS}
selsum['U'] = {'choices': [{'cut': c['cut'], 'pool': c['pool'], 'key': c['key'], 'score': c['score'], 'eligible': c['eligible'], 'candidates': c['candidates']} for c in U['choices']],
               'supported': U['supported'], 'threeCap': U['threeCap'], 'net': U['net'], 'drawdown': U['drawdown'], 'drawdownAt': U['drawdownAt'],
               'parts': U['parts']}
# choice distributions and gate pass rates
dist = {}
for c in CUTS:
    rows = SEL[c]
    dist[c] = {'S1': dict(Counter(r['bank'] for r in rows if r['arm'] == 'S1' and not r['abstain'])), 'S1abstain': sum(r['abstain'] for r in rows if r['arm'] == 'S1'),
               'S4': dict(Counter(r['bank'] for r in rows if r['arm'] == 'S4' and not r['abstain'])), 'S4abstain': sum(r['abstain'] for r in rows if r['arm'] == 'S4'),
               'gatePass': {b: f"{sum(e['metrics']['gate']['pass'] for e in TR[c]['entries'] if e['bank'] == b)}/{sum(1 for e in TR[c]['entries'] if e['bank'] == b)}"
                            for b in sorted({e['bank'] for e in TR[c]['entries']})},
               'gateReasonsS0': dict(Counter(rr for e in TR[c]['entries'] if e['bank'] == 'cap:OFF' for rr in e['metrics']['gate']['reasons']))}
selsum['choices'] = dist
wjson('selectors-summary.json', selsum)

table('Causal selectors on the 56 COPX-free pools (legacy label; the three-cap diagnostic and cash-inclusive figures beside it)',
      ['arm', 'complete chains', 'abstained folds', 'supported (legacy)', 'three-cap', '≤ $35k', 'cash-inclusive within $40k', 'proposed A05 criterion', 'chain net > 0', 'median chain net ($k)', 'median chained DD ($k)', 'net higher / lower than S0', 'DD lower / higher than S0'],
      [[a, selsum[a]['complete'], selsum[a]['abstainedFolds'], selsum[a]['supported'], selsum[a]['threeCap'], selsum[a]['within35'], selsum[a]['cashWithin'], selsum[a]['proposedA05'], selsum[a]['netPositive'],
        k(selsum[a]['medianNet']), k(selsum[a]['medianDd']), f"{selsum[a]['vsS0']['netHigher']} / {selsum[a]['vsS0']['netLower']}", f"{selsum[a]['vsS0']['ddLower']} / {selsum[a]['vsS0']['ddHigher']}"] for a in ARMS])
table('Per fold: abstentions, slice breaches and medians of each arm (56 pools)',
      ['arm'] + [f'{c} {h}' for c in CUTS for h in ['abstained', '> $40k', 'med net ($k)', 'med DD ($k)']],
      [[a] + [v for c in CUTS for v in [selsum[a]['perFold'][c]['abstained'], selsum[a]['perFold'][c]['sliceDdAbove40'], k(selsum[a]['perFold'][c]['medianSliceNet']), k(selsum[a]['perFold'][c]['medianSliceDd'])]] for a in ARMS])
table('Supported chains by category and size (legacy label; abstention = incomplete)',
      ['arm'] + CATS + ['2 books', '3', '4', '5'],
      [[a] + [selsum[a]['byCategory'][c]['supported'] for c in CATS] + [selsum[a]['bySize'][str(s)]['supported'] for s in [2, 3, 4, 5]] for a in ARMS])
table('Median chain net ($k) by category', ['arm'] + CATS, [[a] + [k(selsum[a]['byCategory'][c]['medianNet']) for c in CATS] for a in ARMS])
table('Chains containing each security: supported / median chain net ($k)', ['arm'] + SYMS,
      [[a] + [f"{selsum[a]['bySymbol'][s]['supported']} / {k(selsum[a]['bySymbol'][s]['medianNet'])}" for s in SYMS] for a in ARMS])
table('The gate G_T on the training doors: share of bank configurations passing, per cutoff',
      ['cutoff'] + sorted({e['bank'] for e in TR['C19']['entries']}),
      [[c] + [dist[c]['gatePass'][b] for b in sorted({e['bank'] for e in TR['C19']['entries']})] for c in CUTS])
table('Why S0\'s own configuration fails G_T (count of pools per reason)', ['cutoff', 'reasons'], [[c, '; '.join(f'{a}: {b}' for a, b in sorted(dist[c]['gateReasonsS0'].items()))] for c in CUTS])
table('What S1 and S4 chose (counts of pools) and their abstentions', ['cutoff', 'S1 choices', 'S1 abstained', 'S4 choices', 'S4 abstained'],
      [[c, '; '.join(f'{a.split(":", 1)[1]}: {b}' for a, b in sorted(dist[c]['S1'].items())), dist[c]['S1abstain'], '; '.join(f'{a.split(":", 1)[1]}: {b}' for a, b in sorted(dist[c]['S4'].items())), dist[c]['S4abstain']] for c in CUTS])
table('U: one configuration per cutoff chosen across all 56 pools by training net (G_T-eligible)', ['cutoff', 'pool', 'configuration', 'training net ($k)', 'eligible / candidates', 'slice net ($k)', 'slice DD ($k)'],
      [[ch['cut'], ch['pool'], ch['key'].split('|')[-1] if ch['key'] else 'abstain', k(ch['score']), f"{ch['eligible']} / {ch['candidates']}", k(U['parts'][i]['sliceNet']), k(U['parts'][i]['sliceDd'])] for i, ch in enumerate(U['choices'])])
supp = [[x['arm'], x['pool'], x['category'], x['net'], x['drawdown'], x['threeCap'], x['within35'], ' / '.join(str(x[f'{c}_choice']) for c in CUTS),
         ' / '.join(f"{k(x[f'{c}_bdLiq'])}" for c in CUTS), ' / '.join(f"{k(x[f'{c}_plLiq'])}" for c in CUTS)] for x in srows if x['supported']]
table('Every legacy-supported chain of the selector arms', ['arm', 'pool', 'category', 'chain net ($)', 'chained DD ($)', 'three-cap', '≤ $35k', 'choices C19 / C21 / C23', 'slice banked DD liq. ($k)', 'slice principal loss liq. ($k)'], supp)

# slice metrics per arm (occupancy, holds, costs, concentration) — medians over pools and folds
sm = []
for arm in ['S0', 'S1', 'S2u', 'S3u', 'S4', 'F']:
    for c in CUTS:
        vals = []
        for p in pools:
            if arm == 'F':
                o = F[c][p['key']]
            else:
                ch = [r for r in SEL[c] if r['arm'] == arm and r['pool'] == p['key']][0]
                if ch['abstain']:
                    continue
                o = outer_of(c, ch['id'])
            vals.append(o['slice'])
        sm.append({'arm': arm, 'cut': c, 'n': len(vals), 'medianOccupancy': med([v['occupancy'] for v in vals]), 'medianMeanHold': med([v['holds']['mean'] for v in vals if v['holds']['mean'] is not None]),
                   'maxHold': max((v['holds']['max'] or 0) for v in vals), 'medianNetPerOccupiedSession': med([v['netPerOccupiedSession'] for v in vals if v['netPerOccupiedSession'] is not None]),
                   'medianLots': med([v['lots'] for v in vals]), 'medianCosts': med([v['costs'] for v in vals]), 'medianInterest': med([v['interest'] for v in vals]),
                   'medianWorstMae': med([v['mae']['worst'] for v in vals if v['mae']['worst'] is not None]), 'capExits': sum(v['capExits'] for v in vals)})
wcsv('slice-metrics.csv', sm, list(sm[0].keys()))
table('Slice operating figures (medians over the pools an arm traded)', ['arm', 'fold', 'pools', 'occupancy', 'mean hold (d)', 'max hold (d)', 'net per occupied session ($)', 'lots', 'costs ($)', 'interest ($)', 'worst lot MAE ($)', 'cap exits'],
      [[x['arm'], x['cut'], x['n'], x['medianOccupancy'], x['medianMeanHold'], x['maxHold'], x['medianNetPerOccupiedSession'], x['medianLots'], x['medianCosts'], x['medianInterest'], x['medianWorstMae'], x['capExits']] for x in sm])

# per-book booked P&L in the slices (S0) and concentration in VGT
pb = defaultdict(lambda: defaultdict(list))
pbrows = []
for c in CUTS:
    for r in B0[c]['rows']:
        o = r['outer']
        bnd = o['row']['boundary']
        mark_b = o['row']['boundaryEquity'] - sum(l['net'] for l in o['row']['lots'] if l['exit'] is not None and l['exit'] <= bnd)
        books = defaultdict(float)
        for b in r['pool'].split('+'):
            books[f'D1:{b}'] = 0.0
        for l in o['sliceLots']:
            books[l['book']] += l['net'] - (mark_b if l['carried'] else 0.0)
        for b, v in books.items():
            pb[c][b].append(v)
            pbrows.append({'cut': c, 'pool': r['pool'], 'book': b, 'slicePnl': r2(v)})
wcsv('s0-slice-pnl-by-book.csv', pbrows, ['cut', 'pool', 'book', 'slicePnl'])
table('S0 slice P&L by book from the cutoff close (a carried lot counts only its change after the boundary; median over the pools containing the book; $k)', ['fold'] + [f'D1:{s}' for s in SYMS],
      [[c] + [k(med(pb[c][f'D1:{s}'])) if pb[c][f'D1:{s}'] else None for s in SYMS] for c in CUTS])

# ---------------- 9. accounting ----------------
led = [json.loads(l) for l in open(os.path.join(RES, 'ledger.jsonl'))]
byst = defaultdict(lambda: [0, 0.0, 0])
for l in led:
    byst[l['stage']][0] += l['replays']
    byst[l['stage']][1] += l['seconds']
    byst[l['stage']][2] += l.get('failed', 0)
acct = {'byStage': {s: {'replays': v[0], 'seconds': round(v[1], 2), 'failedBatches': v[2]} for s, v in byst.items()}, 'total': {'replays': sum(v[0] for v in byst.values()), 'seconds': round(sum(v[1] for v in byst.values()), 2)},
        'doorOpenings': sum(1 for _ in open(os.path.join(RES, 'doors.jsonl')))}
wjson('accounting.json', acct)
table('Replay accounting (results/ledger.jsonl; bounds 5,000 replays / 28,800 s)', ['stage', 'replays', 'seconds', 'failed batches'],
      [[s, v['replays'], v['seconds'], v['failedBatches']] for s, v in acct['byStage'].items()] + [['total', acct['total']['replays'], acct['total']['seconds'], '']])

open(os.path.join(OUT, 'tables.md'), 'w').write('# MSD1-A04C analysis tables (generated by tools/multi-security-d1-pool/a04c/analyze.py; no evaluation)\n' + '\n'.join(md) + '\n')
print('analysis written:', sorted(os.listdir(OUT)))
