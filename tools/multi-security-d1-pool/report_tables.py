#!/usr/bin/env python3
"""MSD1-A01 REPORT.md tables, generated from the study's machine-readable records only (no evaluation, no price read).

Reads frozen_candidates.json, results/diagnostics/{exports,references,tail-stress}.json, standalone_summary.csv,
annual/ALL_ANNUAL.csv and robustness/{convergence,qualification,folds,sequential,candidates-neighbourhood}.csv and
fills the {{NAME}} placeholders of a Markdown template.  Run from the repository root:

  python3 -I tools/multi-security-d1-pool/report_tables.py <template.md> research/multi-security-d1-pool/REPORT.md
"""
import csv, json, re, sys

S = 'research/multi-security-d1-pool'
SYMS = ['COPX', 'ITB', 'DE', 'DIS', 'IYT', 'VGT', 'GDX']


def j(p):
    dec = {'__Inf': float('inf'), '__-Inf': float('-inf'), '__NaN': float('nan')}
    with open(p) as f:
        return json.load(f, object_hook=lambda d: {k: (dec.get(v, v) if isinstance(v, str) else v) for k, v in d.items()})


def rows(p):
    with open(p, newline='') as f:
        return list(csv.DictReader(f))


def usd(v, sign=False):
    if v is None or v == '':
        return '—'
    v = float(v)
    s = f'{abs(v):,.0f}'
    return ('−' if v < 0 else ('+' if sign and v > 0 else '')) + '$' + s


def pct(v, d=1):
    return '—' if v in (None, '') else f'{100 * float(v):.{d}f} %'


def yn(b):
    return 'pass' if b in (True, 'true') else 'FAIL'


fc = j(f'{S}/frozen_candidates.json')
ex = j(f'{S}/results/diagnostics/exports.json')
refs = j(f'{S}/results/diagnostics/references.json')
tail = j(f'{S}/results/diagnostics/tail-stress.json')
summ = {r['symbol']: r for r in rows(f'{S}/standalone_summary.csv')}
conv = rows(f'{S}/robustness/convergence.csv')
qual = rows(f'{S}/robustness/qualification.csv')
folds = rows(f'{S}/robustness/folds.csv')
seq = {r['symbol']: r for r in rows(f'{S}/robustness/sequential.csv')}
nb = {(r['symbol'], r['role']): r for r in rows(f'{S}/robustness/candidates-neighbourhood.csv')}
annual = rows(f'{S}/annual/ALL_ANNUAL.csv')
X = {(c['symbol'], c['role']): c for c in ex['candidates']}
F = {(c['symbol'], c['role']): c for s in fc['symbols'] for c in s['candidates']}
T = {(r['symbol'], r['role']): r for r in tail['rows']}

out = {}

# --- the seven-symbol comparable table (primaries): performance ---
L = ['| Symbol | Status | Primary (cell) · phenotype | Robust net (selection) | Confirmation P10 | Nominal net | Gross | Costs | Interest | End-of-window open lot | Net on $100k | Lots (closed / open) | Win rate (closed) | Profit factor | Time invested |',
     '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|']
for s in SYMS:
    x, r = X[(s, 'P')], summ[s]
    e = x['endOfWindow']
    eow = f"{usd(e['markedValueUsd'], True)} (lot {e['lot']}, entered {e['entry']})" if e['open'] else 'flat'
    pf = x['activity']['profitFactor']
    pf = f'{pf:.2f}' if isinstance(pf, (int, float)) else 'undefined (no losing lot)'
    L.append(f"| {s} | {r['status']} | {x['cell']} · `{x['id']}` | {usd(r['robustNetSelection'])} | {usd(r['confirmationP10'])} | {usd(x['pnl']['netUsd'])} | {usd(x['pnl']['grossUsd'])} | {usd(x['pnl']['costsUsd'])} | {usd(x['pnl']['interestUsd'])} | {eow} | {pct(x['pnl']['totalReturnPctOf100k'], 0)} | {x['activity']['trades']} ({x['activity']['closed']} / {x['activity']['open']}) | {pct(x['activity']['winRate'], 0)} | {pf} | {pct(x['activity']['timeInvestedShare'], 0)} |")
out['TABLE_PERF'] = '\n'.join(L)

# --- risk (primaries) ---
L = ['| Symbol | Marked DD (peak → trough, UTC) | ≤ $40k | ≤ $35k (secondary) | Banked-capital DD, liquidation (high → trough) | ≤ $25k | Trade principal loss, liquidation (lot, date) | ≤ $25k | Realized-equity DD (peak → trough) | Worst lot (exit reason) | MAE median / P10 / worst |',
     '|---|---|---|---|---|---|---|---|---|---|---|']
for s in SYMS:
    k = X[(s, 'P')]['risk']
    m, b, p, q = k['markedDd'], k['bankedDdLiquidation'], k['principalLossLiquidation'], k['realizedEquityDd']
    w, a = k['worstTrade'], k['maeDistributionUsd']
    L.append(f"| {s} | {usd(m['usd'])} ({m['peakUtc'][:16]} → {m['troughUtc'][:16]}) | {yn(m['pass'])} | {yn(m['pass35k'])} | {usd(b['usd'])} ({b['high']} → {b['trough']}) | {yn(b['pass'])} | {usd(p['usd'])} (lot {p['lot']}, {p['date']}) | {yn(p['pass'])} | {usd(q['usd'])} ({q['peak']} → {q['trough']}) | {usd(w['netUsd'])} lot {w['lot']} {w['entry']} → {w['exit']} ({w['reason']}) | {usd(a['median'])} / {usd(a['p10Worst'])} / {usd(a['worst'])} |")
out['TABLE_RISK'] = '\n'.join(L)

# --- activity (primaries) ---
L = ['| Symbol | Mean / median lot net | Largest win / loss | Hold, calendar days (mean / max) | Hold, sessions (mean / max) | Invested sessions of 2,264 | Years with entries (of 9) | Years without any entry or exit | Longest losing streak (lots, sum) | Hold mode (tail stress) |',
     '|---|---|---|---|---|---:|---:|---|---|---|']
for s in SYMS:
    x = X[(s, 'P')]
    a, ls = x['activity'], x['risk']['losingStreaks']['longest']
    zero = [r['year'] for r in annual if r['symbol'] == s and r['candidate_role'] == 'P' and r['zero_trade_year'] == '1']
    lw = usd(a['largestLossUsd']) if a['largestLossUsd'] is not None else 'none'
    streak = f"{ls['n']} ({usd(ls['sum'])}, {ls['from']} → {ls['to']})" if ls['n'] else 'none'
    t = T[(s, 'P')]
    L.append(f"| {s} | {usd(a['meanTradeUsd'])} / {usd(a['medianTradeUsd'])} | {usd(a['largestWinUsd'])} / {lw} | {a['holdCalendarDays']['mean']} / {a['holdCalendarDays']['max']} | {a['holdSessions']['mean']} / {a['holdSessions']['max']} | {a['investedSessions']} | {a['yearsWithEntries']} | {', '.join(zero) or 'none'} | {streak} | {t.get('holdMode')} (bound {t.get('holdBoundCalendarDays')} d) |")
out['TABLE_ACTIVITY'] = '\n'.join(L)

# --- annual marked net change (primaries) ---
years = [str(y) for y in range(2016, 2025)]
L = ['| Symbol (marked net change, lots entered) | ' + ' | '.join(years) + ' | Losing years |', '|---|' + '---:|' * len(years) + '---:|']
for s in SYMS:
    a = {r['year']: r for r in annual if r['symbol'] == s and r['candidate_role'] == 'P'}
    cells = []
    for y in years:
        r = a[y]
        v = float(r['marked_net_change_usd'])
        cells.append('0 (no lot)' if r['zero_trade_year'] == '1' and v == 0 else f"{usd(v, True)} ({r['trades_entered']})")
    neg = sum(1 for y in years if float(a[y]['marked_net_change_usd']) < 0)
    L.append(f'| {s} | ' + ' | '.join(cells) + f' | {neg} |')
out['TABLE_ANNUAL'] = '\n'.join(L)

# --- alternates ---
L = ['| Symbol | Role | Label | Phenotype | Rank (robust order) | Qualified 40/25/25 | Qualified $35k | Robust net (selection) | Confirmation P10 | Nominal net | Marked DD | BD liq | PL liq | Lots | Win rate |',
     '|---|---|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|']
for s in SYMS:
    for role in ['P', 'A1', 'A2']:
        if (s, role) not in F:
            continue
        f, x, n = F[(s, role)], X[(s, role)], nb[(s, role)]
        k = x['risk']
        L.append(f"| {s} | {role} | `{f['label'].split(':', 1)[1]}` | `{f['id']}` | {f['rankInRobustOrdering']} | {'yes' if f['qualified'] else 'NO'} | {'yes' if f['secondary35']['qualified'] else 'NO'} | {usd(n['selectRobust'])} | {usd(n['confirmP10'])} | {usd(x['pnl']['netUsd'])} | {usd(k['markedDd']['usd'])} | {usd(k['bankedDdLiquidation']['usd'])} | {usd(k['principalLossLiquidation']['usd'])} | {x['activity']['trades']} | {pct(x['activity']['winRate'], 0)} |")
out['TABLE_CANDIDATES'] = '\n'.join(L)

# --- neighbourhood (primaries) ---
L = ['| Symbol | Selection: robust = (median + P10)/2 | median / P10 | P90 marked DD | Neighbours > $40k (share, 95 % interval) | Confirmation: robust | P10 | P90 marked DD | P90 PL liq | P90 BD liq | Robust − nominal |',
     '|---|---:|---|---:|---|---:|---:|---:|---:|---:|---:|']
for s in SYMS:
    f, n = F[(s, 'P')], nb[(s, 'P')]
    t, st = f['training'], f['training']['selectTail']
    L.append(f"| {s} | {usd(t['selection']['robust'])} | {usd(t['selection']['median'])} / {usd(t['selection']['p10'])} | {usd(t['selection']['p90Dd'])} | {st['breaches']}/{st['n']} ({pct(st['breachShare'])}, {pct(st['breachInterval'][0])}–{pct(st['breachInterval'][1])}) | {usd(t['confirmation']['robust'])} | {usd(t['confirmation']['p10'])} | {usd(t['confirmation']['p90Dd'])} | {usd(n['confirmP90PlLiq'])} | {usd(n['confirmP90BdLiq'])} | {usd(n['robustMinusNominal'], True)} |")
out['TABLE_NEIGHBOURHOOD'] = '\n'.join(L)

# --- search budgets and convergence ---
L = ['| Symbol | Requested evaluations C19 / C21 / C23 / C24 | Total requested | Fresh (all cutoffs) | GPU wall (h, sum of jobs) | Extra replicate rounds (cutoffs) | Feasible cells (every cutoff) | Island lanes beyond NL0 cap | Convergence |',
     '|---|---|---:|---:|---:|---|---|---:|---|']
for s in SYMS:
    c = {r['cutoff']: r for r in conv if r['symbol'] == s}
    req = [int(c[k]['requested']) for k in ['C19', 'C21', 'C23', 'C24']]
    fresh = sum(int(c[k]['fresh']) for k in c)
    wall = sum(float(c[k]['gpuWallSeconds']) for k in c) / 3600
    extra = [k for k in ['C19', 'C21', 'C23', 'C24'] if '2' in c[k]['rounds']]
    feas = sorted({c[k]['cellsWithFeasibleFit'] for k in c})
    beyond = sum(int(c[k]['lanesBeyondNl0Cap']) for k in c)
    labels = sorted({c[k]['label'] for k in c})
    L.append(f"| {s} | {' / '.join(f'{v / 1e6:.2f} M' for v in req)} | {sum(req):,} | {fresh:,} | {wall:.2f} | {', '.join(extra) or 'none'} | {', '.join(feas)} | {beyond} | {'; '.join(labels)} |")
tot = sum(int(r['requested']) for r in conv)
out['TABLE_BUDGET'] = '\n'.join(L)
out['TOTAL_REQUESTED'] = f'{tot:,}'
out['TOTAL_FRESH'] = f"{sum(int(r['fresh']) for r in conv):,}"
out['TOTAL_GPU_H'] = f"{sum(float(r['gpuWallSeconds']) for r in conv) / 3600:.1f}"

# --- qualification at C24 ---
L = ['| Symbol | Stage | Members | Qualified 40/25/25 | Qualified $35k (secondary) | Failure reasons (40/25/25) |', '|---|---|---:|---:|---:|---|']
for r in qual:
    if r['cutoff'] == 'C24':
        L.append(f"| {r['symbol']} | {r['stage']} | {r['members']} | {r['qualified']} | {r['qualified35kSecondary']} | {r['failureReasons'] or 'none'} |")
out['TABLE_QUAL'] = '\n'.join(L)

# --- chronology ---
L = ['| Symbol | C19 primary → slice 2020–21: net / DD | C21 primary → slice 2022–23: net / DD | C23 primary → slice 2024: net / DD | Sequential net / DD | Phenotype switch charges | Verdict (arm D) | Arm D-A (A0 only) net / DD, verdict |',
     '|---|---|---|---|---|---:|---|---|']
fd = {}
for r in folds:
    if r['roles'].startswith('primary D') or ' primary D |' in r['roles'] or r['roles'].split(' | ')[0] in ('primary D', 'primary D, D-A'):
        fd.setdefault((r['cutoff'], r['symbol']), r)
for s in SYMS:
    q = seq[s]
    labs = [x.strip() for x in q['foldPrimaries'].split('|')]
    cells = []
    for cut, lab in zip(['C19', 'C21', 'C23'], labs):
        rr = [r for r in folds if r['cutoff'] == cut and r['symbol'] == s and r['label'] == lab]
        if rr:
            r = rr[0]
            cells.append(f"`{lab.split('/', 1)[1].replace('refine/', '').replace('broad/', 'broad ')}` {usd(r['trainingNetAtCutoff'])} in training → {usd(r['sliceNet'], True)} / {usd(r['sliceDd'])} ({r['sliceLots']} lot{'' if r['sliceLots'] == '1' else 's'}){' **>$40k**' if r['sliceDdOver40k'] == 'true' else ''}")
        else:
            cells.append(f'`{lab}` (row missing)')
    dav = 'supported' if q['DA_verdict'].startswith('supported') else 'unsupported'
    L.append(f"| {s} | {cells[0]} | {cells[1]} | {cells[2]} | {usd(q['sequentialNet'], True)} / {usd(q['sequentialDd'])} ({q['drawdownAt']}) | {usd(q['switchCharges'])} | **{'supported' if q['supported'] == 'true' else 'unsupported'}** | {usd(q['DA_net'], True)} / {usd(q['DA_dd'])}, {dav} |")
out['TABLE_CHRONO'] = '\n'.join(L)

# --- the eight cost / interest / stop stresses of the frozen candidates (sealed C24 qualification evidence) ---
SN = ['cost 0 bps', 'cost 2 bps', 'cost 10 bps', 'cost 20 bps', 'interest 14%', 'stop slippage +10 bps', 'stop slippage +25 bps', 'next-open stops']
L = ['| Symbol | Role | Nominal (5 bps) net / DD | ' + ' | '.join(f'{n}: net / DD' for n in SN) + ' |', '|---|---|---|' + '---|' * len(SN)]
qcache = {}
for s in SYMS:
    for role in ['P', 'A1', 'A2']:
        if (s, role) not in F:
            continue
        f = F[(s, role)]
        stage = 'refine' if '/refine/' in f['label'] else 'broad'
        key = (s, stage)
        if key not in qcache:
            qcache[key] = {e['label']: e for e in j(f'{S}/results/qualification/C24/{s}-{stage}.json')['evidence']}
        st = qcache[key][f['label']]['stress']
        x = X[(s, role)]
        L.append(f"| {s} | {role} | {usd(x['pnl']['netUsd'])} / {usd(x['risk']['markedDd']['usd'])} | " + ' | '.join(f"{usd(st[n]['net'])} / {usd(st[n]['dd'])}{' **>$40k**' if st[n]['dd'] > 40000 else ''}" for n in SN) + ' |')
out['TABLE_STRESS'] = '\n'.join(L)

# --- references ---
L = ['| Reference | Selection history | Net | Marked DD | BD liq | PL liq | Lots | 40/25/25 |', '|---|---|---:|---:|---:|---:|---:|---|']
for r in refs['references']:
    k = r['risk']
    ok = all([k['markedDd']['pass'], k['bankedDdLiquidation']['pass'], k['principalLossLiquidation']['pass']])
    L.append(f"| {r['label']} | N/original (`{refs['source']}`) — chosen with 2025–2026 in view at earlier stages | {usd(r['pnl']['netUsd'])} | {usd(k['markedDd']['usd'])} | {usd(k['bankedDdLiquidation']['usd'])} | {usd(k['principalLossLiquidation']['usd'])} | {r['activity']['trades']} | {'within' if ok else 'over'} |")
out['TABLE_REFS'] = '\n'.join(L)
out['REF_VGT_P'] = usd(X[('VGT', 'P')]['pnl']['netUsd'])
out['REF_GDX_P'] = usd(X[('GDX', 'P')]['pnl']['netUsd'])

# --- tail stress ---
L = ['| Symbol | Reference history | Role | Hold mode (bound, calendar days) | Entries | Loss at hold end: P95 / worst (date) | Loss at the worst daily low inside the window (date) |', '|---|---|---|---|---:|---|---|']
for r in tail['rows']:
    if not r.get('available'):
        L.append(f"| {r['symbol']} | not available | {r['role']} | | | | |")
        continue
    L.append(f"| {r['symbol']} | {r['reference'].split(' daily')[0]} | {r['role']} | {r['holdMode']} ({r['holdBoundCalendarDays']}) | {r['entries']:,} | {usd(r['lossAtHoldEnd']['p95'])} / {usd(r['lossAtHoldEnd']['worst'])} ({r['lossAtHoldEnd']['worstDate']}) | {usd(r['lossAtWorstDailyLowInsideWindow']['worst'])} ({r['lossAtWorstDailyLowInsideWindow']['worstDate']}) |")
out['TABLE_TAIL'] = '\n'.join(L)

tpl = open(sys.argv[1]).read()
missing = sorted(set(re.findall(r'\{\{([A-Z_0-9]+)\}\}', tpl)) - set(out))
if missing:
    sys.exit(f'unknown placeholders: {missing}')
res = re.sub(r'\{\{([A-Z_0-9]+)\}\}', lambda m: out[m.group(1)], tpl)
with open(sys.argv[2], 'w') as f:
    f.write(res)
print(f'{sys.argv[2]} written ({len(res):,} bytes; {len(set(re.findall(chr(123) * 2 + "([A-Z_0-9]+)" + chr(125) * 2, tpl)))} tables)')
