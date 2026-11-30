# Report tables of stage S2 (reads the sealed records only; writes reports/tables/s2-*.md). python3 -I tools/d1-downside-protection/s2_tables.py
import json, statistics as st, os
R='research/d1-downside-protection'
P=json.load(open(f'{R}/results/diagnostics/paths.json'))
B=json.load(open(f'{R}/results/baseline/baseline.json'))
rows=P['rows']
out=[]
def q(xs,p):
    xs=sorted(xs)
    if not xs: return float('nan')
    h=(len(xs)-1)*p; lo=int(h); hi=min(lo+1,len(xs)-1)
    return xs[lo]+(h-lo)*(xs[hi]-xs[lo])
pct=lambda x: f'{100*x:.2f}%'
for bm in ['N/original','New L0']:
    out.append(f'\n### {bm}: D1 virtual trades on D24 (book level; funded lots are a subset)\n')
    out.append('| Book | Trades | Winners | Losers | Funded | Max entry loss (close) median / p90 / worst | Intraminute (low) worst | Entry-session max loss median / worst | Sessions to max loss median |')
    out.append('|---|---:|---:|---:|---:|---|---|---|---:|')
    for book in ['D1:GDX','D1:VGT']:
        xs=[r for r in rows if r['benchmark']==bm and r['book']==book]
        ml=[r['maxEntryLoss'] for r in xs]
        out.append(f"| {book} | {len(xs)} | {sum(r['winner'] for r in xs)} | {sum(not r['winner'] for r in xs)} | {sum(r['funded'] for r in xs)} | {pct(q(ml,.5))} / {pct(q(ml,.9))} / {pct(max(ml))} | {pct(max(r['maxEntryLossLow'] for r in xs))} | {pct(q([r['entrySessionMaxLoss'] for r in xs],.5))} / {pct(max(r['entrySessionMaxLoss'] for r in xs))} | {q([r['maxEntryLossSession'] for r in xs],.5):.0f} |")
# winners vs losers by adverse-excursion band (both benchmarks pooled by unique trade)
seen={}
for r in rows:
    k=(r['book'],r['entryDate'],r['entryRaw'])
    seen.setdefault(k,r)
U=list(seen.values())
out.append(f'\n### Unique D1 virtual trades of either benchmark ({len(U)}): outcome by the deepest close-based entry loss\n')
out.append('| Deepest entry loss reached | Trades | Winners | Losers | Winners\' net | Losers\' net | Median sessions to first reach |')
out.append('|---|---:|---:|---:|---:|---:|---:|')
for x in P['lossLevels']:
    xs=[r for r in U if r['firstLoss'][str(x)] is not None]
    w=[r for r in xs if r['winner']]; l=[r for r in xs if not r['winner']]
    out.append(f"| ≥ {100*x:.0f}% | {len(xs)} | {len(w)} | {len(l)} | ${sum(r['vNet'] for r in w):,.0f} | ${sum(r['vNet'] for r in l):,.0f} | {q([r['firstLoss'][str(x)] for r in xs],.5):.0f} |")
out.append('\n### Joint severity (max over minutes of min(entry loss, k-session window decline)), unique trades\n')
out.append('| k | Reference | Winners median / max | Losers median / max | Winners with joint ≥ 3% / ≥ 5% / ≥ 8% | Losers with joint ≥ 3% / ≥ 5% / ≥ 8% |')
out.append('|---:|---|---|---|---|---|')
for i,k in enumerate(P['K']):
    for ref in ['jointClamp','jointMarket']:
        w=[r[ref][i] for r in U if r['winner']]; l=[r[ref][i] for r in U if not r['winner']]
        c=lambda xs,t: sum(1 for v in xs if v>=t)
        out.append(f"| {k} | {'clamp to entry' if ref=='jointClamp' else 'market (pre-entry closes)'} | {pct(q(w,.5))} / {pct(max(w))} | {pct(q(l,.5))} / {pct(max(l))} | {c(w,.03)} / {c(w,.05)} / {c(w,.08)} | {c(l,.03)} / {c(l,.05)} / {c(l,.08)} |")
out.append('\n### Market context at the fill: 1 − entry ÷ close k sessions before the entry session (unique trades)\n')
out.append('| k | Median | p10 | p90 | Share ≥ 2% | Share ≥ 5% |')
out.append('|---:|---:|---:|---:|---:|---:|')
for i,k in enumerate(P['K']):
    xs=[r['preEntryDecline'][i] for r in U]
    out.append(f"| {k} | {pct(q(xs,.5))} | {pct(q(xs,.1))} | {pct(q(xs,.9))} | {sum(1 for v in xs if v>=.02)/len(xs):.0%} | {sum(1 for v in xs if v>=.05)/len(xs):.0%} |")
out.append('\n### Recovered winners with deep early adversity (unique trades: winners whose close-based entry loss reached ≥ 5%)\n')
out.append('| Book | Entry | Exit | Reason | Virtual net | Deepest loss | Sessions to it | First ≥ 2% (min after fill) | Entry-session max loss | Joint k=1 clamp / market |')
out.append('|---|---|---|---|---:|---:|---:|---:|---:|---|')
for r in sorted([r for r in U if r['winner'] and r['maxEntryLoss']>=0.05], key=lambda r:r['entryDate']):
    out.append(f"| {r['book']} | {r['entryDate']} | {r['exitDate']} | {r['reason']} | ${r['vNet']:,.0f} | {pct(r['maxEntryLoss'])} | {r['maxEntryLossSession']} | {r['minutesToFirst2pct']} | {pct(r['entrySessionMaxLoss'])} | {pct(r['jointClamp'][0])} / {pct(r['jointMarket'][0])} |")
out.append('\n### Every losing D1 virtual trade (unique)\n')
out.append('| Book | Entry | Exit | Reason | Virtual net | Deepest loss | Sessions to it | Hold sessions | Joint k=1 / k=3 / k=5 (clamp) |')
out.append('|---|---|---|---|---:|---:|---:|---:|---|')
for r in sorted([r for r in U if not r['winner']], key=lambda r:r['entryDate']):
    out.append(f"| {r['book']} | {r['entryDate']} | {r['exitDate']} | {r['reason']} | ${r['vNet']:,.0f} | {pct(r['maxEntryLoss'])} | {r['maxEntryLossSession']} | {r['holdSessions']} | {pct(r['jointClamp'][0])} / {pct(r['jointClamp'][2])} / {pct(r['jointClamp'][4])} |")
# funded-lot MAE tables from S1
for bm in ['N/original','New L0']:
    lots=B['benchmarks'][bm]['lots']
    out.append(f'\n### {bm}: funded lots on D24 — MAE conventions reconciled (D1 lots; dollars on the $100,000 lot)\n')
    out.append('| Lot | Book | Entry | Exit | Reason | Net | Return | Signed worst mark (canonical MAE) | Floored | Price-only MAE close / low | MAE time (sessions, minutes from fill) | Principal loss marked / liq. |')
    out.append('|---:|---|---|---|---|---:|---:|---:|---:|---|---|---|')
    for l in lots:
        if not l['book'].startswith('D1'): continue
        out.append(f"| {l['id']} | {l['book']} | {l['entryDate']} | {l['exitDate']} | {l['reason']} | ${l['net']:,.2f} | {l['returnPct']:.2f}% | ${l['canonicalMae']:,.2f} | ${l['maeFloored']:,.2f} | {pct(l['priceMaeClose'])} / {pct(l['priceMaeLow'])} | {l['maeSessionsFromEntry']}, {l['maeMinutesFromEntry']} | ${l['principalLossMarked']:,.2f} / ${l['principalLossLiq']:,.2f} |")
os.makedirs(f'{R}/reports/tables',exist_ok=True)
open(f'{R}/reports/tables/s2-paths.md','w').write('# S2 tables (generated by tools/d1-downside-protection/s2_tables.py from sealed S1/S2 records)\n'+'\n'.join(out)+'\n')
print('\n'.join(out))
