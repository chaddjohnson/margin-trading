#!/usr/bin/env python3
"""Markdown tables for MARKET_BEHAVIOR.md and EXECUTION_FEASIBILITY.md from the sealed clean CSVs (amendment A1).

Writes results/report/market-tables.md and results/report/execution-tables.md. Pure formatting: every number is read from
results/market/clean/*.csv or results/execution/clean/*.csv (and the quote-sample CSVs); nothing is recomputed except
counts of cells. The representative subsets used for the year/regime tables are fixed BY TYPE before reading outcomes
(REP below); the complete matrices are in the CSVs.

    python3 -I tools/qqq-multi-hour-feasibility/tables.py
"""
import csv
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
R = os.path.join(ROOT, 'research', 'qqq-multi-hour-feasibility', 'results')
OUT = os.path.join(R, 'report')

S = list(csv.DictReader(open(os.path.join(R, 'market', 'clean', 'summary.csv'), encoding='utf-8')))
BAR = list(csv.DictReader(open(os.path.join(R, 'market', 'clean', 'barriers.csv'), encoding='utf-8')))
CNT = list(csv.DictReader(open(os.path.join(R, 'market', 'clean', 'event-counts.csv'), encoding='utf-8')))
CEN = list(csv.DictReader(open(os.path.join(R, 'market', 'clean', 'censoring.csv'), encoding='utf-8')))
OVL = list(csv.DictReader(open(os.path.join(R, 'market', 'clean', 'overlaps.csv'), encoding='utf-8')))

IDX = {}
for r in S:
    IDX[(r['type'], r['exit'], r['mode'], r['stratumKind'], r['stratum'])] = r


def get(t, e, mode='same', kind='all', stratum='all'):
    return IDX.get((t, e, mode, kind, stratum))


def bps(x, d=1):
    if x in (None, ''):
        return '–'
    return f'{float(x) * 10000:+.{d}f}'


def bpsu(x, d=1):  # unsigned
    if x in (None, ''):
        return '–'
    return f'{float(x) * 10000:.{d}f}'


def pct(x, d=1):
    if x in (None, ''):
        return '–'
    return f'{float(x) * 100:.{d}f}%'


def ci(r, lo, hi, d=1):
    if r is None or r[lo] == '':
        return 'n/a'
    return f'[{float(r[lo]) * 10000:+.{d}f}, {float(r[hi]) * 10000:+.{d}f}]'


def table(header, rows):
    out = ['| ' + ' | '.join(header) + ' |', '|' + '|'.join(['---' if i == 0 else '---:' for i in range(len(header))]) + '|']
    out += ['| ' + ' | '.join(str(c) for c in row) + ' |' for row in rows]
    return '\n'.join(out) + '\n'


TYPES_M2 = ['M2.BO30', 'M2.BO60', 'M2.BO120', 'M2.ORB']
TYPES_M3 = [f'M3.PB{p}.{k}' for p in (25, 50) for k in ('arm', 'reb25', 'reb50')]
TYPES_DS = [f'D.S.d{d}.{k}' for d in (25, 50, 100, 200) for k in ('entry', 'stab', 'reb25', 'reb50')]
TYPES_DX = [f'D.X.d{d}.{k}' for d in (25, 50, 100, 200) for k in ('entry', 'stab', 'reb25', 'reb50')]
BINS = ['<=-2%', '(-2,-1]%', '(-1,-0.5]%', '(-0.5,-0.25]%', '(-0.25,0)%', '[+0,+0.25)%', '[+0.25,+0.5)%', '[+0.5,+1)%', '[+1,+2)%', '>=+2%']
PRIMARY = ['h60', 'h120', 'h180', 'h240']
# fixed by type (not by outcome) for the year / regime tables
REP = ['B0.clock', 'M2.BO30', 'M2.BO60', 'M2.ORB', 'M3.PB25.reb25', 'M3.PB50.reb25', 'D.S.d50.entry', 'D.S.d50.reb25', 'D.S.d100.entry',
       'D.S.d100.reb25', 'D.S.d200.entry', 'D.X.d50.entry', 'D.X.d100.entry', 'D.X.d200.entry']
YEARS = [str(y) for y in range(2016, 2025)]

md = []
w = md.append

# --- T1 baseline same-session
w('### T1. Unconditional clock baseline B0, same-session (bps; per observation, overlapping)\n\n')
rows = []
for e in ['h15', 'h30', 'h60', 'h120', 'h180', 'h240', 'h360']:
    r = get('B0.clock', e)
    if not r or r['n'] in ('', '0'):
        continue
    rows.append([e, f"{int(r['n']):,}", r['days'], bps(r['meanGross'], 2), bps(r['medianGross'], 1), bps(r['p10Gross'], 1), bps(r['p90Gross'], 1),
                 pct(r['posShareGross']), bps(r['meanNet2']), bps(r['meanNet5']), bps(r['meanNet10']), bps(r['meanNet20']), pct(r['posShareNet5']),
                 bpsu(r['mfeMedian']), bps(r['maeMedian']), pct(r['mfeCovers5']), ci(r, 'ciMeanNet5Lo', 'ciMeanNet5Hi')])
w(table(['exit', 'n', 'sessions', 'mean gross', 'median', 'p10', 'p90', 'gross > 0', 'net 2 bps', 'net 5 bps', 'net 10', 'net 20', 'net5 > 0', 'MFE med', 'MAE med',
         'MFE covers 5 bps RT', 'net 5 bps 95% CI'], rows))

# --- T2 baseline cross-session and overnight
w('\n### T2. Unconditional clock baseline B0, cross-session and overnight (bps; financing 11 %, 14 % sensitivity)\n\n')
rows = []
for e, m in [('h120', 'cross'), ('h180', 'cross'), ('h240', 'cross'), ('h360', 'cross'), ('h480', 'cross'), ('nextOpen', 'overnight'), ('nextClose', 'overnight')]:
    r = get('B0.clock', e, m)
    rows.append([f'{e} ({m})', f"{int(r['n']):,}", bps(r['meanGross'], 2), bps(r['medianGross'], 1), pct(r['posShareGross']), bps(r['meanNet0']), bps(r['meanNet2']),
                 bps(r['meanNet5']), bps(r['meanNet5r14']), pct(r['posShareNet5']), ci(r, 'ciMeanNet5Lo', 'ciMeanNet5Hi'), r['medianElapsedMin']])
w(table(['exit (mode)', 'n', 'mean gross', 'median', 'gross > 0', 'net 0 bps (financing only)', 'net 2', 'net 5', 'net 5 @14 %', 'net5 > 0', 'net 5 CI',
         'median elapsed wall minutes'], rows))


def family_table(types, exits=PRIMARY, mode='same'):
    rows = []
    for t in types:
        for e in exits:
            r = get(t, e, mode)
            if not r:
                continue
            n = int(r['n'])
            rows.append([t, e, f'{n:,}', r['days'], r['weeks'], r['episodes'] or '–', bps(r['meanGross'], 1), bps(r['matchedBaselineMean'], 1), bps(r['upliftMean'], 1),
                         ci(r, 'ciUpliftLo', 'ciUpliftHi'), bps(r['meanNet5'], 1), ci(r, 'ciMeanNet5Lo', 'ciMeanNet5Hi'), pct(r['posShareNet5']),
                         f"{r['nonoverlapN']} / {bps(r['nonoverlapMeanNet5'], 1)}"])
    return table(['type', 'exit', 'n', 'sessions', 'weeks', 'episodes', 'mean gross', 'matched baseline', 'uplift', 'uplift 95% CI', 'net 5 bps', 'net 5 CI', 'net5 > 0',
                  'non-overlap n / net 5'], rows)


w('\n### T3. M1 trailing-return bins at the clock anchors, same-session h120: uplift over the matched baseline, bps [95 % CI] (n)\n\n')
rows = []
for b in BINS:
    row = [b]
    for L in (15, 30, 60, 120):
        r = get(f'M1.L{L}.{b}', 'h120')
        row.append('–' if not r or r['n'] in ('0', '') else f"{bps(r['upliftMean'])} {ci(r, 'ciUpliftLo', 'ciUpliftHi')} ({int(r['n']):,})")
    rows.append(row)
w(table(['trailing return bin', 'L = 15', 'L = 30', 'L = 60', 'L = 120'], rows))
w('\n### T3b. The same at h60 and h240 (uplift bps, n)\n\n')
rows = []
for b in BINS:
    row = [b]
    for e in ('h60', 'h240'):
        for L in (15, 60, 120):
            r = get(f'M1.L{L}.{b}', e)
            row.append('–' if not r or r['n'] in ('0', '') else f"{bps(r['upliftMean'])} ({int(r['n']):,})")
    rows.append(row)
w(table(['bin', 'h60 L15', 'h60 L60', 'h60 L120', 'h240 L15', 'h240 L60', 'h240 L120'], rows))

w('\n### T4. Momentum events, same-session primary panel (bps)\n\n')
w(family_table(TYPES_M2 + TYPES_M3))
w('\n### T5. Dip recovery, same-session running high (D.S, primary reference), same-session primary panel (bps)\n\n')
w(family_table(TYPES_DS))
w('\n### T6. Dip recovery, cross-session 390-minute reference (D.X, labelled comparison), same-session primary panel (bps)\n\n')
w(family_table(TYPES_DX))

w('\n### T7. Extended horizons and overnight exits (cross-session / overnight modes; bps; net 5 bps includes financing at 11 %)\n\n')
rows = []
for t in ['B0.clock'] + TYPES_M2 + [x for x in TYPES_M3 if 'reb25' in x] + [x for x in TYPES_DS + TYPES_DX if x.endswith('entry') or x.endswith('reb25')]:
    row = [t]
    for e, m in [('h360', 'cross'), ('h480', 'cross'), ('nextOpen', 'overnight'), ('nextClose', 'overnight')]:
        r = get(t, e, m)
        row.append('–' if not r or r['n'] in ('0', '') else f"{bps(r['upliftMean'])} / {bps(r['meanNet5'])} ({int(r['n']):,})")
    rows.append(row)
w(table(['type', 'h360 uplift / net5 (n)', 'h480 uplift / net5 (n)', 'next open', 'next close'], rows))

w('\n### T8. By calendar year: mean uplift over the matched baseline, same-session h120 (bps; n in brackets; B0 shows its mean gross)\n\n')
rows = []
for t in REP:
    row = [t]
    for y in YEARS + ['ex2020']:
        kind = 'ex2020' if y == 'ex2020' else 'year'
        r = get(t, 'h120', 'same', kind, y)
        if not r or r['n'] in ('0', ''):
            row.append('–')
        else:
            v = r['meanGross'] if t == 'B0.clock' else r['upliftMean']
            row.append(f"{bps(v)} ({int(r['n']):,})")
    rows.append(row)
w(table(['type'] + YEARS + ['excl. 2020'], rows))

w('\n### T8b. By calendar year: mean net at 5 bps per side, same-session h120 (bps)\n\n')
rows = []
for t in REP:
    row = [t]
    for y in YEARS + ['ex2020']:
        kind = 'ex2020' if y == 'ex2020' else 'year'
        r = get(t, 'h120', 'same', kind, y)
        row.append('–' if not r or r['n'] in ('0', '') else bps(r['meanNet5']))
    rows.append(row)
w(table(['type'] + YEARS + ['excl. 2020'], rows))

w('\n### T9. Regimes (point estimates): uplift, same-session h120 (bps; n)\n\n')
REG = [('vol', ['vol<15%', 'vol15-25%', 'vol25-40%', 'vol>=40%']), ('tod', ['opening', 'midday', 'late']), ('trend20', ['up', 'down']),
       ('intraday', ['at-or-above-open', 'below-open']), ('period', ['q4-2018-selloff', 'covid-crash', 'covid-recovery', 'decline-2022', 'other'])]
hdr = ['type'] + [s for _, ss in REG for s in ss]
rows = []
for t in REP:
    row = [t]
    for k, ss in REG:
        for s in ss:
            r = get(t, 'h120', 'same', k, s)
            if not r or r['n'] in ('0', ''):
                row.append('–')
            else:
                v = r['meanGross'] if t == 'B0.clock' else r['upliftMean']
                row.append(f"{bps(v)} ({int(r['n']):,})")
    rows.append(row)
w(table(hdr, rows))
w('\nB0 cells show the baseline mean gross return instead of an uplift. The period labels are hindsight (noncausal) descriptions.\n')

# --- barriers
w('\n### T10. Barrier first passage, same-session h120 and h240 (shares of observations; stratum all)\n\n')
BIDX = {(b['type'], b['exit'], b['mode'], b['stratum'], b['level']): b for b in BAR}
rows = []
for t in REP:
    for e in ('h120', 'h240'):
        for lv in ('0.0025', '0.005', '0.01'):
            b = BIDX.get((t, e, 'same', 'all', lv))
            if not b or b['n'] == '0':
                continue
            n = int(b['n'])
            rows.append([t, e, f'±{float(lv) * 100:g}%', f'{n:,}', pct(int(b['touchFav']) / n), pct(int(b['touchFavStrict']) / n), pct(int(b['touchAdv']) / n),
                         pct(b['favFirstShareConservative']), pct(b['favFirstShareOptimistic']), pct(int(b['ambiguous']) / n, 2), pct(int(b['neither']) / n),
                         b['firstPassageAtGap'], b['medianMinutesToFavTouch']])
w(table(['type', 'exit', 'barrier', 'n', 'touch +b', 'penetrate +b (+1¢)', 'touch −b', '+b first (conservative)', '+b first (optimistic)', 'ambiguous bar',
         'neither', 'first passage at a gap (count)', 'median min to +b touch'], rows))

# --- evidence counts and multiple comparisons
w('\n### T11. Primary-panel intervals across ALL types (same-session h60–h240, stratum all): how many cells exclude zero\n\n')
fam = {}
for r in S:
    if r['stratumKind'] != 'all' or r['mode'] != 'same' or r['exit'] not in PRIMARY or r['type'] == 'B0.clock':
        continue
    f = 'M1 bins' if r['type'].startswith('M1') else r['type'].split('.')[0] + ('.' + r['type'].split('.')[1] if r['type'].startswith('D.') else '')
    d = fam.setdefault(f, {'cells': 0, 'ci': 0, 'pos': 0, 'neg': 0, 'netpos': 0})
    d['cells'] += 1
    if r['ciUpliftLo'] != '':
        d['ci'] += 1
        if float(r['ciUpliftLo']) > 0:
            d['pos'] += 1
        if float(r['ciUpliftHi']) < 0:
            d['neg'] += 1
        if float(r['ciMeanNet5Lo']) > 0:
            d['netpos'] += 1
rows = [[f, d['cells'], d['ci'], d['pos'], d['neg'], d['netpos']] for f, d in fam.items()]
tot = [sum(x[i] for x in rows) for i in range(1, 6)]
rows.append(['**all**'] + tot)
w(table(['family', 'cells', 'cells with a CI', 'uplift CI > 0', 'uplift CI < 0', 'net 5 bps CI > 0'], rows))

w('\n### T12. Evidence counts per type (raw events, episodes, sessions, weeks)\n\n')
rows = [[c['type'], f"{int(c['events']):,}", c['episodes'] or '–', c['sessionsWithEvent'], c['weeksWithEvent'], c['noEntry'], c['entryDelayed']] for c in CNT
        if not c['type'].startswith('M1')]
w(table(['type', 'events (unique entry times)', 'episodes', 'sessions', 'weeks', 'no entry', 'entry delayed'], rows))

w('\n### T13. Late-session censoring of the same-session panel at h240: events by time of day and how they resolve\n\n')
rows = []
for c in CEN:
    if c['exit'] != 'h240' or not (c['type'] in REP):
        continue
    rows.append([c['type'], c['tod'], c['events'], c['sameSessionObservations'], c['crossSessionObservations'], c['censored']])
w(table(['type', 'time of day', 'events', 'same-session h240', 'cross-session h240', 'censored'], rows))

w('\n### T14. Overlap between momentum and dip types (exact same anchor minute; same session)\n\n')
rows = []
for o in OVL:
    a, b = o['typeA'], o['typeB']
    if (a.startswith('M3') and b.startswith('D.S')) or (a.startswith('M2') and b.startswith('M3')) or (a.startswith('D.S') and b.startswith('D.X') and a.split('.')[2] == b.split('.')[2]
                                                                                                         and a.split('.')[3] == b.split('.')[3]):
        if int(o['sameAnchor']) == 0 and not a.startswith('D.S'):
            continue
        rows.append([a, b, o['eventsA'], o['eventsB'], o['sameAnchor'], o['sameSession']])
w(table(['type A', 'type B', 'events A', 'events B', 'same anchor', 'same session'], rows[:40]))

os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'market-tables.md'), 'w', encoding='utf-8').write(''.join(md))
print(f'market-tables.md: {len("".join(md))} chars')
