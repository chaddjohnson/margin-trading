"""Synthetic SD04/SD05 fixture repository for the SD05 tests and the campaign rehearsal (no market data, no evaluation).

A 5-ticker universe (AA … EE, sets of size ≤ 3: 25 subsets) with deliberately constructed categories so that every
group of the selection rules has candidates, ties can be forced, and the independent verifier can rebuild everything
from the same raw-record layout SD04 uses. All numbers are invented.

`build_files()` returns {relative path: object or text}; `write_repo(root, mutate=None)` writes a complete fixture
repository (SD04 CHECKSUMS, SD05 RULES.json pins and the protocol-freeze record included).
"""
import gzip
import hashlib
import itertools
import json
import os

UNI = ['AA', 'BB', 'CC', 'DD', 'EE']
STUDY = 'research/multi-security-d1-pool/security-discovery05'
SD04 = 'research/multi-security-d1-pool/security-discovery04'
FOLDS = ('C19', 'C21', 'C23', 'C24')
START = '**Recommended: Shortlist B, balanced, 8 compositions**'
END = '**Alternatives:**'

SUBSETS = ['+'.join(c) for k in (1, 2, 3) for c in itertools.combinations(UNI, k)]
B = ['AA', 'BB', 'CC', 'DD', 'EE', 'AA+BB', 'BB+CC', 'AA+BB+DD']
SELECTED_AT = {  # cutoff → subsets with a qualified selection
    'C19': {'AA', 'BB', 'CC', 'AA+BB', 'AA+CC', 'BB+DD', 'CC+DD+EE', 'AA+BB+CC', 'EE', 'AA+EE'},
    'C21': {'AA', 'BB', 'CC', 'AA+BB', 'AA+CC', 'BB+DD', 'CC+DD+EE', 'AA+BB+CC', 'DD+EE', 'AA+DD'},
    'C23': {'AA', 'BB', 'CC', 'AA+BB', 'AA+CC', 'BB+DD', 'CC+DD+EE', 'AA+BB+CC', 'AA+DD+EE'},
    'C24': {'AA', 'BB', 'CC', 'DD', 'AA+BB', 'AA+CC', 'AA+DD', 'BB+CC', 'BB+DD', 'CC+EE', 'AA+BB+CC', 'AA+BB+DD',
            'BB+CC+DD', 'AA+DD+EE', 'BB+CC+EE'},
}
CHAIN_STATUS = {'AA': 'strict', 'BB': 'strict', 'AA+BB': 'strict', 'CC': 'legacy', 'AA+CC': 'unsupported',
                'BB+DD': 'unsupported', 'CC+DD+EE': 'unsupported', 'AA+BB+CC': 'legacy'}
PROBES = {('AA+DD', 'S6'), ('CC+EE', 'S6'), ('BB+CC+EE', 'S6'), ('BB+CC', 'S7'), ('AA+CC', 'S7'), ('BB+CC+DD', 'S7')}
NO_RISK_PASS = {'CC+DD'}  # census rows exist, none risk-passing: best nominal missing


def h(s, mod):
    return int(hashlib.sha256(s.encode()).hexdigest(), 16) % mod


def money(s, lo, hi):
    return round(lo + (hi - lo) * h(s, 10007) / 10006, 2)


def chain_for(s, basis):
    folds = ('C19', 'C21', 'C23')
    complete = all(s in SELECTED_AT[c] for c in folds)
    st = CHAIN_STATUS.get(s, 'incomplete')
    parts, net, md = [], 0.0, 0.0
    for c in folds:
        if s in SELECTED_AT[c]:
            caps_ok = st == 'strict' or (st == 'legacy' and c != 'C19')
            p = {'fold': c, 'id': f'dp1-{c}-{s}', 'sliceNet': money(f'{basis}{c}{s}net', -5000, 60000),
                 'sliceDd': money(f'{c}{s}dd', 8000, 30000), 'charge': 0, 'crossTerm': money(f'{c}{s}x', 1000, 9000),
                 'sliceBankedDdLiq': money(f'{c}{s}b', 5000, 24000) if caps_ok else money(f'{c}{s}b', 26000, 33000),
                 'slicePrincipalLossLiq': money(f'{c}{s}p', 3000, 20000)}
        else:
            p = {'fold': c, 'id': None, 'sliceNet': 0, 'sliceDd': 0, 'charge': 50, 'crossTerm': money(f'{c}{s}x', 500, 3000),
                 'sliceBankedDdLiq': None, 'slicePrincipalLossLiq': None}
        parts.append(p)
        net += p['sliceNet'] - p['charge']
        md = max(md, p['sliceDd'], p['crossTerm'])
    if s == 'CC+DD+EE':  # a complete chain with a negative net
        parts[0]['sliceNet'] = -90000.0
        net = sum(p['sliceNet'] - p['charge'] for p in parts)
    if s == 'BB+DD':  # breach the chained marked DD cap
        parts[1]['sliceDd'] = 41234.56
        md = max(max(p['sliceDd'], p['crossTerm']) for p in parts)
    bd = None
    if complete and basis == 'legacy':
        bd = round(max(p['sliceBankedDdLiq'] for p in parts) + money(f'{s}cont', 0, 6000), 2)
        if s == 'AA':
            bd = 21000.0
    return {'status': st if complete else 'incomplete', 'label': st, 'strict': st == 'strict', 'legacy': st in ('strict', 'legacy'),
            'blocked': [], 'abstained': sum(1 for c in folds if s not in SELECTED_AT[c]), 'net': round(net, 2),
            'markedDd': round(md, 2), 'drawdownAt': 'C19', 'charges': sum(p['charge'] for p in parts),
            'within35': md <= 35000, 'continuousBankedDdLiq': bd, 'parts': parts}


def tested_for(s):
    """P2-tested centres at C24: two per subset with a C24 selection (the first qualified), one unqualified otherwise."""
    out = []
    n = 2 if s in SELECTED_AT['C24'] else 1
    for j in range(n):
        key = f'{s}#{j}.0'
        q = s in SELECTED_AT['C24'] and (j == 0 or h(key, 2) == 0)
        strata = ['S1']
        for (ps, st) in PROBES:
            if ps == s and j == 0:
                strata.append(st)
        net = money(key + 'net', 80000, 400000)
        robust = round(net - money(key + 'gap', 5000, 60000), 2)
        lots = [{'book': f'D1:{t}', 'entry': f'{2016 + k}-03-01', 'exit': f'{2016 + k}-06-01' if k < 3 else None,
                 'net': 0.0, 'mae': -1000.0, 'reason': 'trailing stop' if k < 3 else 'open', 'days': 92}
                for k, t in enumerate(s.split('+') * 2)][:4]
        share = [0.55, 0.25, 0.15, 0.05][:len(lots)]
        for lot, f in zip(lots, share):
            lot['net'] = round(net * f / sum(share), 2)
        lots[-1]['net'] = round(net - sum(x['net'] for x in lots[:-1]), 2)
        out.append({'key': key, 'id': f'dp1-{key}', 'subset': s, 'qualified': q, 'strata': sorted(strata), 'net': net,
                    'dd': money(key + 'dd', 15000, 36000), 'robust': robust, 'p10': round(robust - 9000, 2),
                    'p90Dd': money(key + 'p90', 20000, 38000), 'detailHash': hashlib.sha256(key.encode()).hexdigest()[:24],
                    'lots': lots, 'role': 'band-choice' if j == 0 else 'runner-up', 'censusNet': net, 'failed': [] if q else ['Q3']})
    return out


def build_files():
    tested = [t for s in SUBSETS for t in tested_for(s)]
    by_key = {t['key']: t for t in tested}
    qual = sorted((t for t in tested if t['qualified']), key=lambda t: (-t['robust'], t['key']))
    robust_rank = {t['key']: i + 1 for i, t in enumerate(qual)}
    files = {}
    sel = {}
    for cut in FOLDS:
        subs = []
        ranking = []
        for s in SUBSETS:
            if s in SELECTED_AT[cut]:
                if cut == 'C24':
                    best = min((t for t in tested if t['subset'] == s and t['qualified']), key=lambda t: robust_rank[t['key']])
                    sd = {'key': best['key'], 'id': best['id'], 'members': s.split('+'), 'p10': best['p10'], 'p90Dd': best['p90Dd'],
                          'robust': best['robust'], 'secondary35': True, 'strata': best['strata']}
                else:
                    sd = {'key': f'{s}#{cut}', 'id': f'dp1-{cut}-{s}', 'members': s.split('+'), 'p10': 1.0, 'p90Dd': 1.0,
                          'robust': money(cut + s, 1000, 9000), 'secondary35': True, 'strata': ['S1']}
                    ranking.append({'key': sd['key'], 'subset': s, 'robust': sd['robust'], 'p10': 1.0})
            else:
                sd = None
            subs.append({'subset': s, 'size': s.count('+') + 1, 'selected': sd,
                         'abstention': None if sd else 'no tested centre passed Q1–Q6'})
        if cut == 'C24':
            ranking = [{'rank': robust_rank[t['key']], 'key': t['key'], 'subset': t['subset'], 'robust': t['robust'], 'p10': t['p10']}
                       for t in qual]
        else:
            ranking = [dict(r, rank=i + 1) for i, r in enumerate(sorted(ranking, key=lambda r: (-r['robust'], r['key'])))]
        files[f'{SD04}/results/{cut}/selection.json'] = {'cutoff': cut, 'subsets': subs, 'ranking': ranking}
        sel[cut] = {x['subset']: x['selected'] for x in subs}
    # census (round A), one record per subset
    census = {}
    for s in SUBSETS:
        rows = []
        for i in range(4):
            key = f'{s}#{i}.9'
            net = money(key + 'c', 50000, 420000)
            rp = s not in NO_RISK_PASS and (i != 3)
            rows.append([key, f'dp1-{key}', net, money(key + 'd', 10000, 45000), 1, 1, 1, 1, 10, 6, 4, 1, 1, 100, 200, rp, True, {}, {}])
        census[s] = rows
        files[f'{SD04}/results/C24/A/{s.replace("+", "_")}.json.gz'] = {
            'stage': 'A', 'cutoff': 'C24', 'superset': s, 'subsets': [s],
            'census': {'columns': ['key', 'id', 'net', 'dd', 'plLiq', 'bdLiq', 'plMarked', 'bdMarked', 'lots', 'wins', 'losses',
                                   'interest', 'costs', 'held', 'sessions', 'riskPass', 'allFunded', 'bookLots', 'bookPrincipalDays'],
                       'rows': rows}}
    # P2 records (rounds B and C)
    for s in SUBSETS:
        for rnd in ('B', 'C'):
            p2 = [{'key': t['key'], 'id': t['id'], 'subset': s, 'qualified': t['qualified'], 'strata': t['strata'],
                   'centre': {'net': t['net'], 'dd': t['dd']}, 'detailHash': t['detailHash'], 'detailLots': t['lots'],
                   'role': t['role'], 'failed': t['failed']}
                  for t in tested if t['subset'] == s and (t['role'] == 'band-choice') == (rnd == 'B')]
            files[f'{SD04}/results/C24/{rnd}/{s.replace("+", "_")}.json.gz'] = {'stage': rnd, 'cutoff': 'C24', 'p2': p2}
    files[f'{SD04}/analysis/C24-tested.json.gz'] = {'cutoff': 'C24', 'tested': tested}
    chains = [{'subset': s, 'size': s.count('+') + 1, 'picks': {}, 'legacy': chain_for(s, 'legacy'), 'flat': chain_for(s, 'flat')}
              for s in SUBSETS]
    files[f'{SD04}/results/chronology/chains.json.gz'] = {'chains': chains}
    ch = {c['subset']: c for c in chains}

    # rankings.json (SD04's overall rank rule)
    def best(s, rp):
        rr = [r for r in census[s] if r[15] or not rp]
        if not rr:
            return None
        r = max(rr, key=lambda r: r[2])
        return {'key': r[0], 'net': r[2], 'dd': r[3]}
    bn = {s: best(s, True) for s in SUBSETS}
    ba = {s: best(s, False) for s in SUBSETS}

    def nomkey(s):
        return (-(bn[s]['net']) if bn[s] else float('inf'), -(ba[s]['net']) if ba[s] else float('inf'), s)
    selected = sorted((s for s in SUBSETS if sel['C24'][s]), key=lambda s: robust_rank[sel['C24'][s]['key']])
    order = selected + sorted((s for s in SUBSETS if not sel['C24'][s]), key=nomkey)
    rank = {s: i + 1 for i, s in enumerate(order)}
    nominal = sorted(SUBSETS, key=lambda s: nomkey(s) + (rank[s],))
    rows = []
    for s in SUBSETS:
        sv = sel['C24'][s]
        t = by_key[sv['key']] if sv else None
        selected_at = {c: bool(sel[c][s]) for c in FOLDS}
        lg = ch[s]['legacy']
        if not any(selected_at.values()):
            status = 'nominal-only'
        elif lg['status'] == 'incomplete':
            status = 'incomplete'
        else:
            status = 'qualified' if lg['status'] == 'strict' else 'unsupported'
        books = {}
        if t:
            tot = sum(x['net'] for x in t['lots'])
            for x in t['lots']:
                books.setdefault(x['book'], 0.0)
                books[x['book']] += x['net']
            books = {b: {'netShare': v / tot} for b, v in books.items()}
        pos = {'nominal': nominal.index(s) + 1, 'chronology': None, 'size': None}
        if sv:
            pos['robust'] = selected.index(s) + 1
            pos['risk'] = pos['productivity'] = pos['robust']
        rows.append({
            'subset': s, 'size': s.count('+') + 1, 'rank': rank[s], 'status': status, 'positions': pos,
            'selected': None if not t else {'key': t['key'], 'id': t['id'], 'detailHash': t['detailHash'], 'robust': t['robust'],
                                            'p10': t['p10'], 'p90Dd': t['p90Dd'], 'net': t['net'], 'dd': t['dd'], 'bdLiq': 1.0,
                                            'plLiq': 1.0, 'confirm': {'p10': 1.0}, 'held': 500, 'sessions': 1000, 'occupancy': 0.5,
                                            'netPerHeldSession': 1.0, 'stress10': t['net'], 'strata': t['strata'], 'role': t['role'],
                                            'secondary35': True, 'participation': {}, 'qualified': True, 'failed': []},
            'selectedAt': selected_at, 'abstention': None if sv else 'no tested centre passed Q1–Q6',
            'chain': {b: {'status': ch[s][b]['status'], 'net': ch[s][b]['net'], 'markedDd': ch[s][b]['markedDd'],
                          'within35': ch[s][b]['within35']} for b in ('legacy', 'flat')},
            'bestNominal': bn[s], 'bestAny': ba[s], 'censusRows': 4, 'p1Centres': 3,
            'tested': sum(1 for x in tested if x['subset'] == s), 'qualifiedCentres': sum(1 for x in tested if x['subset'] == s and x['qualified']),
            'failures': {}, 'trades': {'lots': len(t['lots']), 'books': books} if t else None})
    files[f'{SD04}/analysis/rankings.json'] = {'ranking': rows, 'rankings': {}}
    files[f'{SD04}/analysis/exports.json'] = {'subjects': []}
    sizes = {k: [b for b in B if b.count('+') + 1 == k] for k in (1, 2, 3)}
    table = '\n'.join(f'| {k} ({len(v)}) | {", ".join(v)} | synthetic reason {k} |' for k, v in sizes.items())
    files[f'{SD04}/NEXT.md'] = (f'# NEXT (synthetic)\n\n## 2. SD05 candidate selection\n\n{START}\n\n| Size | Compositions | Why |\n'
                                f'|---:|---|---|\n{table}\n\n{END}\n\n- none\n')
    return files, {'rank': rank, 'selected': selected}


def rules_for(files):
    rk = files[f'{SD04}/analysis/rankings.json']['ranking']
    ch = files[f'{SD04}/results/chronology/chains.json.gz']['chains']
    st = {}
    for r in rk:
        st[r['status']] = st.get(r['status'], 0) + 1
    cl = {k: sum(1 for c in ch if c['legacy']['status'] == k) for k in ('strict', 'legacy', 'unsupported', 'incomplete', 'blocked')}
    cl['complete'] = len(ch) - cl['incomplete'] - cl['blocked']
    nsel = sum(1 for r in rk if r['selected'])
    return {
        'schema': 'msd1-sd05-rules/1', 'version': 'fixture', 'protocol': f'{STUDY}/PROTOCOL.md',
        'label': 'synthetic fixture (tests and rehearsal only)', 'universe': UNI, 'forbiddenTickers': ['COPX'],
        'sizes': {'min': 1, 'max': 3, 'subsetCountsBySize': {'1': 5, '2': 10, '3': 10}, 'subsets': 25},
        'sealedChecksums': f'{SD04}/CHECKSUMS.sha256',
        'reconciliation': {'c24': {'selected': nsel, 'abstained': 25 - nsel}, 'chainsLegacy': cl,
                           'rankingStatus': {k: st.get(k, 0) for k in ('qualified', 'unsupported', 'incomplete', 'nominal-only', 'not evaluated')}},
        'shortlistB': {'source': f'{SD04}/NEXT.md', 'section': '## 2.', 'tableStart': START, 'tableEnd': END, 'count': len(B),
                       'bySize': {'1': 5, '2': 2, '3': 1}, 'mustContainStrict': True},
        'limits': {'markedDd': 40000, 'principalLoss': 25000, 'bankedDd': 25000, 'secondaryBankedFlag': 35000, 'policy': 'fixture'},
        'additions': 8, 'precedence': ['G1', 'G2', 'G3', 'G4', 'G5'], 'feasibilityGuard': 'as production',
        'finalTieBreak': ['overallRank ascending', 'canonical name ascending'],
        'groups': [
            {'id': 'G1', 'quota': 1, 'eligible': {'notInB': True, 'anyOf': [{'field': 'positions.robust', 'op': '<=', 'value': 3},
                                                                           {'field': 'positions.nominal', 'op': '<=', 'value': 3}]}},
            {'id': 'G2', 'quota': 1}, {'id': 'G3', 'quota': 1},
            {'id': 'G4', 'quota': 2, 'sources': [{'id': 'rescue', 'stratum': 'S6', 'quota': 1}, {'id': 'control', 'stratum': 'S7', 'quota': 1}]},
            {'id': 'G5', 'quota': 3}],
        'auditExamples': ['AA+CC', 'CC+DD+EE'], 'nearestAlternatives': 5,
        'continuousRisk': {'diagnostic': {'subset': 'AA', 'basis': 'legacy', 'continuousBankedDdLiq': 21000, 'tolerance': 1}},
        'exposure': {'clusterJaccard': 0.6, 'clusterMinSize': 2, 'bookShareFlag': 0.5, 'bestYearShareFlag': 0.5},
        'inputs': [],
    }


INPUT_FILES = ['NEXT.md', 'analysis/rankings.json', 'results/C24/selection.json', 'results/C19/selection.json',
               'results/C21/selection.json', 'results/C23/selection.json', 'results/chronology/chains.json.gz',
               'analysis/C24-tested.json.gz', 'analysis/exports.json']


def _bytes(obj, rel):
    if isinstance(obj, str):
        return obj.encode()
    data = (json.dumps(obj, sort_keys=True, indent=1) + '\n').encode()
    return gzip.compress(data, mtime=0) if rel.endswith('.gz') else data


def write_repo(root, mutate=None):
    """Write the fixture repository. `mutate(files, rules)` may alter the objects before hashing (negative tests)."""
    files, _ = build_files()
    rules = rules_for(files)
    if mutate:
        mutate(files, rules)
    sums = []
    for rel, obj in sorted(files.items()):
        p = os.path.join(root, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        b = _bytes(obj, rel)
        with open(p, 'wb') as f:
            f.write(b)
        sums.append((hashlib.sha256(b).hexdigest(), rel[len(SD04) + 1:]))
    with open(os.path.join(root, SD04, 'CHECKSUMS.sha256'), 'w') as f:
        f.writelines(f'{hh}  {r}\n' for hh, r in sums)
    hs = {r: hh for hh, r in sums}
    rules['inputs'] = [{'file': f'{SD04}/{r}', 'sha256': hs[r], 'role': 'fixture'} for r in INPUT_FILES]
    os.makedirs(os.path.join(root, STUDY, 'freeze'), exist_ok=True)
    proto = b'# synthetic SD05 protocol (fixture)\n'
    with open(os.path.join(root, STUDY, 'PROTOCOL.md'), 'wb') as f:
        f.write(proto)
    rb = (json.dumps(rules, sort_keys=True, indent=1) + '\n').encode()
    with open(os.path.join(root, STUDY, 'RULES.json'), 'wb') as f:
        f.write(rb)
    rec = {'kind': 'msd1-sd05-protocol-freeze', 'schema': 1, 'study': STUDY,
           'protocol': {'path': f'{STUDY}/PROTOCOL.md', 'version': 'fixture', 'sha256': hashlib.sha256(proto).hexdigest()},
           'rules': {'path': f'{STUDY}/RULES.json', 'version': 'fixture', 'sha256': hashlib.sha256(rb).hexdigest()}}
    with open(os.path.join(root, STUDY, 'freeze', 'protocol-freeze.json'), 'w') as f:
        json.dump(rec, f, sort_keys=True, indent=1)
    return rules


if __name__ == '__main__':
    import sys
    write_repo(sys.argv[1])
    print(f'fixture repository written to {sys.argv[1]}')
