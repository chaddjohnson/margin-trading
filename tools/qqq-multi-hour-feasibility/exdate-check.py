#!/usr/bin/env python3
"""Amendment A2 (report-only): ex-dividend exposure of the event panel and of overnight observations.

1. Events whose signal falls on an ex-date session (development distributions, results/data/dividends.json), by type and
   whether the signal is in the first 30 minutes (where an ex-date opening drop could contribute to a cross-session dip).
2. The price-only convention's average shortfall for overnight observations: (sum of distribution fractions) ÷ (nights),
   i.e. the mean dividend a long holder over a random development night would have been owed.
Reads cache/market/event-ledger.csv.gz (hash in results/market/market.stage.json). Writes results/data/exdate-check.json.
"""
import csv, gzip, hashlib, json, os, collections
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
S = os.path.join(ROOT, 'research', 'qqq-multi-hour-feasibility')
led = os.path.join(S, 'cache', 'market', 'event-ledger.csv.gz')
stage = json.load(open(os.path.join(S, 'results', 'market', 'market.stage.json')))
assert hashlib.sha256(open(led, 'rb').read()).hexdigest() == stage['ledger']['sha256'], 'ledger hash mismatch'
div = json.load(open(os.path.join(S, 'results', 'data', 'dividends.json')))
ex = {e['exDate']: e for e in div['events']}
by = collections.defaultdict(lambda: {'events': 0, 'onExDate': 0, 'onExDateFirst30min': 0})
with gzip.open(led, 'rt', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        b = by[r['type']]
        b['events'] += 1
        if r['date'] in ex:
            b['onExDate'] += 1
            if int(r['signalMinute']) < 30:
                b['onExDateFirst30min'] += 1
audit = json.load(open(os.path.join(S, 'results', 'data', 'data-audit.json')))
nights = audit['development']['overnightGaps']['count']
fr = div['fractionOfPriorClose']
out = {'kind': 'ex-dividend exposure check (amendment A2, report-only)', 'ledgerSha256': stage['ledger']['sha256'],
       'exDates': len(ex), 'developmentNights': nights, 'meanDistributionFraction': fr['sum'] / len(ex),
       'averageShortfallPerNight': fr['sum'] / nights,
       'note': 'every cross-session or overnight observation spans one night (or a weekend); about exDates/nights of them span an ex-date, on which the price-only return omits the distribution owed to a holder',
       'eventsByType': by}
json.dump(out, open(os.path.join(S, 'results', 'data', 'exdate-check.json'), 'w'), indent=1)
open(os.path.join(S, 'results', 'data', 'exdate-check.json'), 'a').write('\n')
print(json.dumps({k: v for k, v in out.items() if k != 'eventsByType'}, indent=1))
for t, b in sorted(by.items()):
    if t.startswith('D.X') and t.endswith('entry') or t.startswith('D.S') and t.endswith('entry'):
        print(t, b)
