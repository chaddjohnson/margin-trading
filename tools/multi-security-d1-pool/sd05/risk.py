"""MSD1-SD05 continuous-risk classification and exposure analysis (PROTOCOL.md §7–§8; report-only, never a gate).

Exact derivations from sealed SD04 chain records and the C24-tested lots; nothing is replayed or inferred from per-slice
maxima where SD04 did not record the quantity (those values are "unavailable", with the reason).

usage: python3 -I -B risk.py --repo <repo> --freeze <dir with SD05_FREEZE.json> --out <dir>
exit: 0 ok · 4 integrity (a recomputed chain figure disagrees with its sealed value, or a pin fails) · 77 disk refused
"""
import argparse
import os
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sd05common as C  # noqa: E402

CENT = 0.011  # the sealed chain figures are rounded to cents; the recomputation must agree within a cent
N_REFERENCE = {
    'label': 'N/original = N/emergency (nominal, one continuous development run 2016-01-04 → 2024-12-31, same economics)',
    'source': 'SD04 REPORT.md §8; docs/integrations/2026-12-03-n-emergency/VERIFICATION.md',
    'net': 388031.0, 'markedDd': 19460.0, 'bankedDd': 10336.0, 'principalLoss': 8093.0, 'lots': 32,
}


def continuous(view, limits):
    """Continuous classification of one complete chain basis (legacy or flat)."""
    parts = view['parts']
    cum, net, md, pl = [], 0.0, 0.0, 0.0
    for p in parts:
        net += p['sliceNet'] - (p['charge'] or 0)
        md = max(md, p['sliceDd'], p['crossTerm'])
        pl = max(pl, p['slicePrincipalLossLiq'])
        cum.append({'through': p['fold'], 'net': round(net, 2), 'markedDd': round(md, 2), 'principalLossLiq': round(pl, 2),
                    'bankedDdLiq': None})
    if abs(round(net, 2) - view['net']) > CENT or abs(round(md, 2) - view['markedDd']) > CENT:
        raise C.Sd05Error(f'recomputed chain net/marked DD {net:.2f}/{md:.2f} ≠ sealed {view["net"]}/{view["markedDd"]}')
    bd = view.get('continuousBankedDdLiq')
    if bd is not None:
        cum[-1]['bankedDdLiq'] = bd
    caps = {'markedDd': md <= limits['markedDd'], 'principalLoss': pl <= limits['principalLoss'],
            'bankedDd': None if bd is None else bd <= limits['bankedDd']}
    allpass = None if bd is None else (caps['markedDd'] and caps['principalLoss'] and caps['bankedDd'])
    return {'net': view['net'], 'positiveNet': view['net'] > 0, 'markedDd': round(md, 2), 'principalLossLiq': round(pl, 2),
            'bankedDdLiq': bd, 'bankedDdAvailable': bd is not None, 'caps': caps, 'allThreeCaps': allpass,
            'flag35Banked': None if bd is None else bd > limits['secondaryBankedFlag'],
            'within35Marked': md <= limits['secondaryBankedFlag'], 'cumulative': cum,
            'unavailable': ([] if bd is not None else ['continuous banked DD: not computed by SD04 for this basis']) +
            ['cumulative banked DD through C19 and C21: the slice paths were not retained (only the three-slice value is sealed)']}


def jaccard(a, b):
    a, b = set(a), set(b)
    return len(a & b) / len(a | b)


def clusters(sets, thr, min_size):
    """Single-linkage components (Jaccard ≥ thr) among sets of size ≥ min_size; only components of ≥ 2 members."""
    big = sorted(s for s in sets if len(s.split('+')) >= min_size)
    parent = {s: s for s in big}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for i, a in enumerate(big):
        for b in big[i + 1:]:
            if jaccard(a.split('+'), b.split('+')) >= thr:
                ra, rb = find(a), find(b)
                if ra != rb:
                    parent[max(ra, rb)] = min(ra, rb)
    comp = {}
    for s in big:
        comp.setdefault(find(s), []).append(s)
    out = [sorted(v) for v in comp.values() if len(v) >= 2]
    return sorted(out, key=lambda v: (-len(v), v))


def year_shares(lots):
    by = {}
    for l in lots:
        y = l['exit'][:4] if l.get('exit') else 'open at the end'
        by[y] = by.get(y, 0.0) + l['net']
    total = sum(by.values())
    best = max(by.items(), key=lambda kv: (kv[1], kv[0])) if by else (None, 0)
    return {'byExitYear': {k: round(v, 2) for k, v in sorted(by.items())}, 'lotNetSum': round(total, 2),
            'bestYear': best[0], 'bestYearShare': round(best[1] / total, 6) if total > 0 else None}


def summary(vals):
    v = [x for x in vals if x is not None]
    if not v:
        return None
    v = sorted(v)
    return {'n': len(v), 'min': round(v[0], 2), 'median': round(statistics.median(v), 2), 'max': round(v[-1], 2)}


def build(freeze, chains, tested, rules):
    lim = rules['limits']
    raw = {c['subset']: c for c in chains['chains']}
    # 1. every complete chain (legacy and flat, separately)
    allc = {}
    for s, c in sorted(raw.items()):
        row = {}
        for basis in ('legacy', 'flat'):
            v = c[basis]
            if v['status'] in ('incomplete', 'blocked'):
                continue
            row[basis] = {'status': v['status'], **continuous(v, lim)}
        if row:
            allc[s] = row
    leg = {s: r['legacy'] for s, r in allc.items() if 'legacy' in r}
    diag = rules['continuousRisk']['diagnostic']
    dx = leg[diag['subset']]['bankedDdLiq']
    if dx is None or abs(dx - diag['continuousBankedDdLiq']) > diag['tolerance']:
        raise C.Sd05Error(f'{diag["subset"]} continuous banked DD {dx} ≠ published {diag["continuousBankedDdLiq"]} ± {diag["tolerance"]}')
    counts = {
        'completeChains': len(leg),
        'legacy': {
            'allThreeCaps': sum(1 for r in leg.values() if r['allThreeCaps']),
            'allThreeCapsAndPositiveNet': sum(1 for r in leg.values() if r['allThreeCaps'] and r['positiveNet']),
            'markedDdPass': sum(1 for r in leg.values() if r['caps']['markedDd']),
            'principalLossPass': sum(1 for r in leg.values() if r['caps']['principalLoss']),
            'bankedDdPass': sum(1 for r in leg.values() if r['caps']['bankedDd']),
            'bankedOver35': sum(1 for r in leg.values() if r['flag35Banked']),
            'positiveNet': sum(1 for r in leg.values() if r['positiveNet']),
            'bankedAvailable': sum(1 for r in leg.values() if r['bankedDdAvailable'])},
        'flat': {
            'chains': sum(1 for r in allc.values() if 'flat' in r),
            'markedAndPrincipalPass': sum(1 for r in allc.values() if 'flat' in r and r['flat']['caps']['markedDd']
                                          and r['flat']['caps']['principalLoss']),
            'bankedAvailable': sum(1 for r in allc.values() if 'flat' in r and r['flat']['bankedDdAvailable'])}}
    strict_fail = [{'set': s, 'bankedDdLiq': r['bankedDdLiq'], 'markedDd': r['markedDd'], 'principalLossLiq': r['principalLossLiq'],
                    'failed': [k for k, ok in r['caps'].items() if ok is False]}
                   for s, r in sorted(leg.items()) if r['status'] == 'strict' and r['allThreeCaps'] is not True]
    passing = [{'set': s, 'status': r['status'], 'net': r['net'], 'markedDd': r['markedDd'], 'principalLossLiq': r['principalLossLiq'],
                'bankedDdLiq': r['bankedDdLiq'], 'positiveNet': r['positiveNet']}
               for s, r in sorted(leg.items(), key=lambda kv: (-kv[1]['net'], kv[0])) if r['allThreeCaps']]

    # 2. the 60
    f60 = freeze['freeze']
    tested_by_key = {}
    for t in tested['tested']:
        if t['key'] in tested_by_key:
            raise C.Sd05Error(f'duplicate tested key {t["key"]}')
        tested_by_key[t['key']] = t
    rows = []
    for r in f60:
        m = r['metrics']
        c24 = m['c24']
        rel = {}
        if c24:
            t = tested_by_key.get(c24['key'])
            if t is None:
                raise C.Sd05Error(f'selected centre {c24["key"]} not among the C24-tested rows')
            if abs(t['net'] - c24['net']) > CENT or abs(t['dd'] - c24['dd']) > CENT:
                raise C.Sd05Error(f'{c24["key"]}: tested row and selection summary disagree')
            ys = year_shares(t['lots'])
            share = c24['bookNetShare']
            top = max(share.items(), key=lambda kv: (kv[1], kv[0])) if share else (None, None)
            rel = {'largestBook': top[0], 'largestBookShare': top[1],
                   'bookFlag': top[1] is not None and top[1] >= rules['exposure']['bookShareFlag'],
                   'negativeBooks': sorted(b for b, v in share.items() if v < 0),
                   **ys, 'yearFlag': ys['bestYearShare'] is not None and ys['bestYearShare'] >= rules['exposure']['bestYearShareFlag'],
                   'lotNetSumMinusCentreNet': round(ys['lotNetSum'] - c24['net'], 2)}
        rows.append({'id': r['id'], 'set': r['set'], 'slot': r['slot'], 'size': r['size'],
                     'legacy': allc.get(r['set'], {}).get('legacy'), 'flat': allc.get(r['set'], {}).get('flat'),
                     'chainStatus': r['chronology'], 'reliance': rel or None})

    # 3. exposure
    groups = ['B', 'G1', 'G2', 'G3', 'G4', 'G5']
    by_group = {}
    for g in groups + ['additions', 'all']:
        sel = [r for r in f60 if (r['slot'] == g) or (g == 'additions' and r['slot'] != 'B') or g == 'all']
        ids = {r['id'] for r in sel}
        rr = [x for x in rows if x['id'] in ids]
        n = len(sel)
        strict = sum(1 for r in sel if r['chronology']['legacy'] == 'strict')
        legacy_ok = sum(1 for r in sel if r['chronology']['legacy'] in ('strict', 'legacy'))
        complete = sum(1 for r in sel if r['chronology']['legacy'] not in ('incomplete', 'blocked'))
        cont = sum(1 for x in rr if x['legacy'] and x['legacy']['allThreeCaps'])
        c24n = sum(1 for r in sel if r['metrics']['c24'])
        by_group[g] = {
            'n': n, 'bySize': {str(k): sum(1 for r in sel if r['size'] == k) for k in range(1, 6)},
            'c24Selected': c24n, 'strict': strict, 'strictWilson': C.wilson(strict, n),
            'legacySupported': legacy_ok, 'legacyWilson': C.wilson(legacy_ok, n), 'completeChains': complete,
            'incomplete': n - complete, 'continuousAllThreeCaps': cont, 'continuousWilson': C.wilson(cont, n),
            'c24Robust': summary([r['metrics']['c24']['robust'] for r in sel if r['metrics']['c24']]),
            'c24CentreNet': summary([r['metrics']['c24']['net'] for r in sel if r['metrics']['c24']]),
            'c24CentreMarkedDd': summary([r['metrics']['c24']['dd'] for r in sel if r['metrics']['c24']]),
            'legacyChainNet': summary([r['metrics']['chainLegacy']['net'] for r in sel if r['metrics']['chainLegacy']['complete']]),
            'legacyChainMarkedDd': summary([r['metrics']['chainLegacy']['markedDd'] for r in sel if r['metrics']['chainLegacy']['complete']]),
            'bookFlags': sum(1 for x in rr if x['reliance'] and x['reliance']['bookFlag']),
            'yearFlags': sum(1 for x in rr if x['reliance'] and x['reliance']['yearFlag']),
            'centreNetAboveN': sum(1 for r in sel if r['metrics']['c24'] and r['metrics']['c24']['net'] > N_REFERENCE['net']),
        }
    sym = {}
    for t in rules['universe']:
        sym[t] = {'B': sum(1 for r in f60 if r['slot'] == 'B' and t in r['symbols']),
                  'additions': sum(1 for r in f60 if r['slot'] != 'B' and t in r['symbols']),
                  'all': sum(1 for r in f60 if t in r['symbols'])}
        sym[t]['shareOfAll'] = round(sym[t]['all'] / len(f60), 6)
    pairs = {}
    for r in f60:
        ss = r['symbols']
        for i in range(len(ss)):
            for j in range(i + 1, len(ss)):
                k = f'{ss[i]}+{ss[j]}'
                pairs[k] = pairs.get(k, 0) + 1
    top_pairs = sorted(pairs.items(), key=lambda kv: (-kv[1], kv[0]))[:10]
    cl = clusters([r['set'] for r in f60], rules['exposure']['clusterJaccard'], rules['exposure']['clusterMinSize'])
    slot_of = {r['set']: r['slotDetail'] for r in f60}
    return {
        'schema': 'msd1-sd05-risk/1', 'label': 'report-only supplementary classification; never a qualification or selection input',
        'freezeContentSha256': freeze['contentSha256'],
        'definitions': rules['continuousRisk'], 'limits': lim,
        'allCompleteChains': {'counts': counts, 'strictFailingContinuous': strict_fail, 'passingAllThree': passing,
                              'diagnostic': {**diag, 'observed': dx}, 'rows': allc},
        'sixty': rows,
        'exposure': {'byGroup': by_group, 'bySymbol': sym, 'topPairs': [{'pair': k, 'sets': v} for k, v in top_pairs],
                     'clusters': [{'members': c, 'slots': [slot_of[s] for s in c]} for c in cl],
                     'clusterRule': f'single linkage, Jaccard ≥ {rules["exposure"]["clusterJaccard"]}, sets of size ≥ {rules["exposure"]["clusterMinSize"]}'},
        'comparator': N_REFERENCE,
    }


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--freeze', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args(argv)
    ok, why = C.disk_admit(C.disk_peak_gib())
    if not ok:
        print(f'disk admission refused: {why}', file=sys.stderr)
        return 77
    try:
        rules = C.load_rules(a.repo)
        C.verify_inputs(a.repo, rules)
        freeze = C.read_json(os.path.join(a.freeze, 'SD05_FREEZE.json'))
        body = {k: v for k, v in freeze.items() if k != 'contentSha256'}
        if C.content_hash(body) != freeze['contentSha256']:
            raise C.Sd05Error('SD05_FREEZE.json content hash mismatch')
        C.progress(1, 3, 'steps', 'risk')
        files = {i['file'].split('security-discovery04/')[1]: os.path.join(a.repo, i['file']) for i in rules['inputs']}
        res = build(freeze, C.read_json(files['results/chronology/chains.json.gz']),
                    C.read_json(files['analysis/C24-tested.json.gz']), rules)
    except (C.Sd05Error, ValueError, OSError, KeyError) as e:
        print(f'INTEGRITY: {e!r}', file=sys.stderr)
        return 4
    h = C.content_hash(res)
    C.write_json(os.path.join(a.out, 'continuous-risk-exposure.json'), {'contentSha256': h, **res})
    C.progress(3, 3, 'steps', 'risk')
    print(f'{{"contentSha256": "{h}"}}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
