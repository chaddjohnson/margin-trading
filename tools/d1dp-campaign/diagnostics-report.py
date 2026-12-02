#!/usr/bin/env python3
# Writes reports/A3/diagnostics.md from the REPORT-ONLY diagnostics of the frozen catalog
# (results/diagnostics/catalog-d24.json, tail-stress.json; tools/d1dp-campaign/diagnostics.ts). Descriptive tables only:
# no threshold, gate, ranking or selection is applied (PROTOCOL_R2.md §9.4; the Assignment 3 brief adds no numerical D1
# participation gate). Reads sealed / written records only; never market data.
#   python3 -I tools/d1dp-campaign/diagnostics-report.py
import collections
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
C = os.path.join(ROOT, 'research', 'd1-downside-protection-campaign')
D1 = ('D1:GDX', 'D1:VGT')


def load(p):
    with open(os.path.join(C, p)) as f:
        return json.load(f)


def n0(x):
    return '—' if x is None else f'{x:,.0f}'


def pct(x):
    return '—' if x is None else f'{100 * x:.1f} %'


cat = load('FROZEN_CATALOG.json')
diag = load('results/diagnostics/catalog-d24.json')
tail = load('results/diagnostics/tail-stress.json')
byId = {m['id']: m for m in diag['members']}
tailById = {r['id']: r for r in tail['rows']}
nOrig = diag['controls']['N/original']


def subjects():
    # the catalog's named subjects: C24 primaries and T0 reference, informed primaries, fold primaries, controls
    keep = []
    for m in cat['members']:
        rs = [r for r in m['roles'] if 'Pareto' not in r and not r.startswith('C24 role') and not (r.startswith('informed nominee') and not r.endswith('/primary'))]
        if rs:
            keep.append((m, rs))
    order = lambda r: (0 if r.startswith('C24 primary') else 1 if r.startswith('control') else 2 if r.startswith('informed') else 3, r)
    keep.sort(key=lambda x: order(sorted(x[1], key=order)[0]))
    return keep


def d1stats(x):
    b = x['books']
    lots = sum(b[k]['lots'] for k in D1)
    pdays = sum(b[k]['principalDays'] for k in D1)
    gr = sum(b[k]['decisions']['granted'] for k in D1)
    tot = sum(b[k]['decisions']['total'] for k in D1)
    worst = lambda key: max([b[k][key]['worst'] for k in D1 if b[k][key]['worst'] is not None] or [None]) if any(b[k][key]['worst'] is not None for k in D1) else None
    real = min([b[k]['worstRealized'] for k in D1 if b[k]['worstRealized'] is not None] or [0])
    y24 = sum(1 for l in x.get('lots', []) if l['book'] in D1 and l['entryDate'].startswith('2024'))
    return dict(lots=lots, gdx=b['D1:GDX']['lots'], vgt=b['D1:VGT']['lots'], pdays=pdays, granted=gr, total=tot,
                mae=worst('maeFloored'), marked=worst('principalLossMarked'), liq=worst('principalLossLiq'), realized=real, y24=y24,
                growth=b['G:VGT']['lots'])


base = d1stats(nOrig)
out = []
w = out.append
w('# Assignment 3 — report-only diagnostics of the frozen catalog (D24, development; NON-OFFICIAL CPU, purpose `diagnostic`)')
w('')
w(f"Source: `results/diagnostics/catalog-d24.json` ({diag['catalog']['file'].split('/')[-1]} sha256 `{diag['catalog']['sha256'][:16]}…`; "
  f"{len(diag['members'])} members + their ablations + N/original, {diag['seconds']:.0f} s) and `results/diagnostics/tail-stress.json`. "
  'These figures never enter a selection, ranking, gate or the catalog (sealed before they were computed). No participation '
  'threshold is applied: the tables describe participation, they do not grade it. Whole-period replays 2016-01-04 → 2024-12-31 '
  '(all of it examined development history; at C24 it is also the training window).')
w('')
w('## 1. Per-book participation and the three D1 loss notions — named subjects')
w('')
w('D1 lots / principal-days / grants are summed over D1·GDX and D1·VGT; "vs N/o" = the ratio to N/original (fixed Growth·VGT in both). '
  'Loss notions (per lot of $100,000 funded principal, worst over the D1 lots): MAE = canonical adverse excursion floored at 0; '
  'marked / liquidation = principal loss marked / after the exit cost of the open shares; realized = the worst closed-lot P&L.')
w('')
w('| Subject (roles) | Net | DD | D1 lots (GDX / VGT) | D1 lots vs N/o | D1 principal-days vs N/o | Grants / decisions | D1 lots entered 2024 | Growth lots | Worst MAE | Worst marked | Worst liquidation | Worst realized |')
w('|---|---:|---:|---|---:|---:|---|---:|---:|---:|---:|---:|---:|')
rowsOut = [(f"`{m['id']}` {m['label']} ({'; '.join(rs)})", byId.get(m['id']) or (nOrig if 'control: N/original' in rs else None)) for m, rs in subjects()]
for name, x in rowsOut:
    if x is None:
        w(f'| {name} | (not replayed) |')
        continue
    s = d1stats(x)
    w(f"| {name} | {n0(x['summary']['net'])} | {n0(x['summary']['dd'])} | {s['lots']} ({s['gdx']} / {s['vgt']}) | "
      f"{pct(s['lots'] / base['lots']) if base['lots'] else '—'} | {pct(s['pdays'] / base['pdays']) if base['pdays'] else '—'} | "
      f"{s['granted']} / {s['total']} | {s['y24']} | {s['growth']} | {n0(s['mae'])} | {n0(s['marked'])} | {n0(s['liq'])} | {n0(s['realized'])} |")
w('')

w('### 1b. Per-book contribution, exposure and refused signals (pooled run; standalone per-book runs are Assignment 4 report-only work)')
w('')
w('| Subject | Exposure | D1·GDX booked | D1·VGT booked | Growth·VGT booked | Interest | Costs | Refused / decisions GDX | Refused / decisions VGT | Refused / decisions Growth |')
w('|---|---:|---:|---:|---:|---:|---:|---|---|---|')
for name, x in rowsOut:
    if x is None:
        continue
    b = x['books']
    dec = lambda k: f"{b[k]['decisions']['refused']} / {b[k]['decisions']['total']}"
    w(f"| {name.split(' (')[0]} | {pct(x['summary'].get('exposure'))} | {n0(b['D1:GDX']['booked'])} | {n0(b['D1:VGT']['booked'])} | {n0(b['G:VGT']['booked'])} | "
      f"{n0(x['summary'].get('interest'))} | {n0(x['summary'].get('costs'))} | {dec('D1:GDX')} | {dec('D1:VGT')} | {dec('G:VGT')} |")
w('')
w('### 1c. Risk-control activity per D1 book (existing stop / hold / gate controls and the new mechanisms): exits, restrictions, releases and the (virtual) trades that armed them')
w('')
w('Arming trades are the closed trades of the book\'s signal stream that armed a post-loss restriction; "unfunded" ones are virtual '
  '(the setup fired while the book held no funded lot). Refusals = entry decisions blocked by a post-loss restriction; blocked sessions include the existing decline-gate episodes (e.g. N/original\'s GDX gate).')
w('')
w('| Subject | Book | Protective / gap exits | Decline / early exits | Max-hold exits | Adaptive extensions | Armings (unfunded) | Refusals | Blocked sessions | Releases | Arming-trade net sum / worst |')
w('|---|---|---:|---:|---:|---:|---|---:|---:|---|---|')
for name, x in rowsOut:
    if x is None:
        continue
    for k in D1:
        r = x['books'][k].get('rc3') or {}
        s = r.get('summary') or {}
        at = r.get('armingTrades') or []
        uf = sum(1 for t in at if not t.get('funded'))
        rel = ', '.join(f'{a} {n}' for a, n in (r.get('releases') or {}).items()) or '—'
        nets = [t['tradeNet'] for t in at]
        w(f"| {name.split(' (')[0]} | {k} | {s.get('protectiveExits', 0)} / {s.get('protectiveGapExits', 0)} | {s.get('declineExits', 0)} / {s.get('earlyExits', 0) + s.get('earlyGapExits', 0)} | "
          f"{s.get('maximumHoldExits', 0)} | {s.get('adaptiveExtensions', 0)} | {r.get('armings', 0)} ({uf}) | {r.get('refusals', 0)} | "
          f"{s.get('blockedSessions', 0) + s.get('reentryBlockedSessions', 0)} | {rel} | {n0(sum(nets)) if nets else '—'} / {n0(min(nets)) if nets else '—'} |")
w('')

# catalog-wide distribution
w('## 2. Catalog-wide participation distribution (all members, descriptive)')
w('')
ratios = []
zeroBook = collections.Counter()
zero24 = 0
for m in diag['members']:
    s = d1stats(m)
    ratios.append(s['lots'] / base['lots'] if base['lots'] else 0)
    for k in D1:
        if m['books'][k]['lots'] == 0:
            zeroBook[k] += 1
    if s['y24'] == 0:
        zero24 += 1
ratios.sort()
q = lambda p: ratios[min(len(ratios) - 1, int(p * (len(ratios) - 1)))]
w(f"N/original: {base['lots']} D1 lots ({base['gdx']} GDX / {base['vgt']} VGT), {base['y24']} entered in 2024. Members: {len(ratios)}.")
w('')
w('| Statistic | Value |')
w('|---|---:|')
w(f'| D1 lots vs N/original — minimum / 10th pct / median / 90th pct / maximum | {pct(ratios[0])} / {pct(q(0.1))} / {pct(q(0.5))} / {pct(q(0.9))} / {pct(ratios[-1])} |')
for k in D1:
    w(f'| members with no {k} lot | {zeroBook[k]} |')
w(f'| members with no D1 lot entered in 2024 | {zero24} |')
w('')
roleOf = {m['id']: '; '.join(m['roles']) for m in cat['members']}
labelOf = {m['id']: m['label'] for m in cat['members']}
low = sorted(diag['members'], key=lambda m: (d1stats(m)['lots'], m['id']))
w('**Lowest D1 participation (the 12 members with the fewest funded D1 lots) and every member with a D1 book that never funds a lot** — '
  'reported explicitly; any lower D1 loss of these members is at least partly avoidance:')
w('')
w('| Id | Label | Roles | D1 lots (GDX / VGT) | Net | Worst liquidation D1 loss |')
w('|---|---|---|---|---:|---:|')
shown = set()
for m in low[:12] + [m for m in diag['members'] if any(m['books'][k]['lots'] == 0 for k in D1)]:
    if m['id'] in shown:
        continue
    shown.add(m['id'])
    s = d1stats(m)
    w(f"| `{m['id']}` | {labelOf.get(m['id'], '')} | {roleOf.get(m['id'], '')} | {s['lots']} ({s['gdx']} / {s['vgt']}) | {n0(m['summary']['net'])} | {n0(s['liq'])} |")
w('')

# matched comparisons
w('## 3. Matched comparison by (book, entry instant) — attribution of the worst D1 loss change (descriptive)')
w('')
for title, key in (('vs N/original', 'vsNOriginal'), ('vs the member\'s T0-equivalent (every new mechanism OFF)', 'vsT0Equivalent')):
    att = collections.Counter()
    smaller = larger = matched = missed = added = 0
    for m in diag['members']:
        v = m[key]
        if not isinstance(v, dict):
            att['(no new mechanism: own T0-equivalent)'] += 1
            continue
        att[v['attribution']] += 1
        matched += v['matchedD1']['n']; smaller += v['matchedD1']['smaller']; larger += v['matchedD1']['larger']
        missed += v['missed']['d1']; added += v['added']['d1']
    w(f'**{title}** — matched D1 entries {matched:,} (smaller loss {smaller:,}, larger {larger:,}); skipped entries {missed:,}; added entries {added:,}.')
    w('')
    w('| Attribution | Members |')
    w('|---|---:|')
    for a, n in att.most_common():
        w(f'| {a} | {n} |')
    w('')

w('### 3b. Named subjects — matched comparison detail')
w('')
w('| Subject | Comparison | Net change | Worst D1 liquidation loss change | Matched D1 (smaller / larger) | Skipped D1 (their worst loss) | Added D1 (net) | Growth lots added / lost | Attribution |')
w('|---|---|---:|---:|---|---|---|---|---|')
for name, x in rowsOut:
    if x is None:
        continue
    for title, key in (('vs N/original', 'vsNOriginal'), ('vs T0-equivalent', 'vsT0Equivalent')):
        v = x.get(key)
        if not isinstance(v, dict):
            continue
        w(f"| {name.split(' (')[0]} | {title} | {n0(v['netChange'])} | {n0(v['worstD1LiqChange'])} | {v['matchedD1']['n']} ({v['matchedD1']['smaller']} / {v['matchedD1']['larger']}) | "
          f"{v['missed']['d1']} ({n0(v['missed']['d1WorstLoss'])}) | {v['added']['d1']} ({n0(v['added']['d1Net'])}) | {v['added']['growth']} / {v['missed']['growth']} | {v['attribution']} |")
w('')

# tail stress
w('## 4. §5.9 tail stress (daily-bar approximation; in-sample 2016–2024 and proxies XLK / GDXJ read only through 2024-12-31)')
w('')
w(f"Labels: {tail['labels']['inSample']}; {tail['labels']['proxy']}; {tail['labels']['precision']}. "
  f"Proxy pins: XLK `{tail['proxies']['XLK']['pin']['sha256'][:12]}…` through {tail['proxies']['XLK']['pin']['lastDate']}, "
  f"GDXJ `{tail['proxies']['GDXJ']['pin']['sha256'][:12]}…` through {tail['proxies']['GDXJ']['pin']['lastDate']}.")
w('')
w('| Subject | Book | Hold (basis) | Stop % | In-sample worst unprotected / protected | Proxy worst unprotected / protected | Worst gap through stop |')
w('|---|---|---|---:|---|---|---|')


def tl(b, side):
    x = b.get(side) or {}
    u = (x.get('unprotected') or {}).get('worstLoss')
    p = (x.get('protected') or {}).get('worstLoss')
    return f"{n0(u)} / {n0(p)}"


for m, rs in subjects():
    r = tailById.get(m['id'])
    if not r:
        continue
    if not any(x.startswith('C24 primary') or x.startswith('control') for x in rs):
        continue
    for k in D1:
        b = r['books'].get(k)
        if not b:
            continue
        g = ((b.get('inSample') or {}).get('protected') or {}).get('worstGapThroughStopPct')
        w(f"| `{m['id']}` ({'; '.join(x for x in rs if x.startswith('C24 primary') or x.startswith('control'))}) | {k} | {b['holdDays']} ({b['holdBasis']}) | "
          f"{'—' if b['stopDistancePct'] is None else b['stopDistancePct']} | {tl(b, 'inSample')} | {tl(b, 'proxy')} | "
          f"{'—' if not g else str(g['beyondStopPct']) + ' % (' + g['date'] + ')'} |")
w('')
allIn = [(r['books'][k]['inSample']['unprotected']['worstLoss'], r['books'][k]['inSample']['unprotected']['worstEntry'], k) for r in tail['rows'] for k in D1 if r['books'].get(k)]
worstEntries = collections.Counter(e[:7] for _, e, _ in allIn)
lo = min(allIn)
w(f'Across all {len(tail["rows"])} members and both D1 books: worst in-sample unprotected hold-window loss {n0(lo[0])} ({lo[2]}, entry {lo[1]}); '
  f'the month of each (member, book) worst window: ' + ', '.join(f'{m} {n}' for m, n in worstEntries.most_common(4)) + '.')
w('')

p = os.path.join(C, 'reports', 'A3', 'diagnostics.md')
with open(p, 'w') as f:
    f.write('\n'.join(out) + '\n')
print(json.dumps({'written': os.path.relpath(p, ROOT), 'subjects': len(rowsOut), 'members': len(diag['members'])}))
sys.exit(0)
