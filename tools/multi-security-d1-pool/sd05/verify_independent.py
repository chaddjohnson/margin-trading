"""MSD1-SD05 independent verifier (PROTOCOL.md §9). Separate code: it imports nothing from the selector or its helpers.

It reads SD04's raw sealed records (each verified against SD04's CHECKSUMS.sha256), not the selector's outputs or
`rankings.json` where a raw record exists:
  - B from NEXT.md §2 (its own parser);
  - every cutoff's selection from results/C{19,21,23,24}/selection.json;
  - best nominal / best census rows from the C24 round-A census records (results/C24/A/*.json.gz);
  - the P2-tested centres (qualification, strata, centre net/DD, lots) from the round-B and round-C records;
  - chains from results/chronology/chains.json.gz.
It recomputes SD04's overall rank and the robust/nominal positions, rebuilds the 20 additions from the protocol text,
and then compares the selector's SD05_FREEZE.json, registry.json and the continuous-risk file with that reconstruction.
`rankings.json` is read only for a consistency cross-check of the recomputed ranks.

usage: python3 -I -B verify_independent.py --repo R --freeze DIR [--risk DIR] --out FILE [--expect production|rules]
exit: 0 all checks pass · 1 a check failed · 2 usage/unreadable input
"""
import argparse
import gzip
import hashlib
import itertools
import json
import os
import re
import sys

STUDY = 'research/multi-security-d1-pool/security-discovery05'
SD04 = 'research/multi-security-d1-pool/security-discovery04'
FOLDS = ('C19', 'C21', 'C23', 'C24')
CHAIN_FOLDS = ('C19', 'C21', 'C23')

# the protocol's literal production constants (PROTOCOL.md 1.0.0 §2–§5, brief §4); --expect production checks RULES.json
PRODUCTION = {
    'universe': ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB'],
    'maxSize': 5, 'subsets': 1023, 'bySize': {'1': 11, '2': 55, '3': 165, '4': 330, '5': 462},
    'bCount': 40, 'bBySize': {'1': 11, '2': 12, '3': 8, '4': 6, '5': 3},
    'quotas': {'G1': 5, 'G2': 5, 'G3': 3, 'G4': 4, 'G5': 3}, 'g4Split': {'rescue': 2, 'control': 2},
    'strict': 8, 'c24Selected': 606, 'forbidden': ['COPX'],
    'limits': {'markedDd': 40000, 'principalLoss': 25000, 'bankedDd': 25000, 'secondaryBankedFlag': 35000},
    'top': 20, 'diagnostic': ('DE+XBI', 54511, 1),
}


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def chash(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(',', ':'), ensure_ascii=True,
                                     allow_nan=False).encode()).hexdigest()


def load(path):
    if path.endswith('.gz'):
        with gzip.open(path, 'rt') as f:
            return json.load(f)
    with open(path) as f:
        return json.load(f)


class Checks:
    def __init__(self):
        self.rows = []

    def add(self, cid, ok, detail):
        self.rows.append({'id': cid, 'ok': bool(ok), 'detail': detail})
        return bool(ok)

    @property
    def failed(self):
        return [r for r in self.rows if not r['ok']]


class Raw:
    """SD04 raw files, each verified against SD04's sealed CHECKSUMS.sha256 before it is read."""

    def __init__(self, repo):
        self.repo = repo
        self.sums = {}
        with open(os.path.join(repo, SD04, 'CHECKSUMS.sha256')) as f:
            for line in f:
                line = line.rstrip('\n')
                if line:
                    h, rel = line.split('  ', 1)
                    self.sums[rel] = h
        self.used = {}
        self.bad = []

    def path(self, rel):
        p = os.path.join(self.repo, SD04, rel)
        got = sha(p)
        if self.sums.get(rel) != got:
            self.bad.append(rel)
        self.used[rel] = got
        return p

    def get(self, rel):
        return load(self.path(rel))

    def listed(self, prefix):
        return sorted(r for r in self.sums if r.startswith(prefix) and r.endswith('.json.gz') and '/' not in r[len(prefix):])


def canon(name, uni):
    parts = name.split('+')
    if len(set(parts)) != len(parts) or any(p not in uni for p in parts):
        return None
    return '+'.join(sorted(parts, key=uni.index))


def parse_b(text, start, end, uni):
    i = text.find(start)
    j = text.find(end, i + 1) if i >= 0 else -1
    if i < 0 or j < 0:
        raise ValueError('Shortlist B markers not found')
    out, size = [], None
    for line in text[i:j].split('\n'):
        m = re.match(r'^\|\s*(?:(\d)\s*\((\d+)\))?\s*\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$', line)
        if not m:
            continue
        if m.group(1):
            size = int(m.group(1))
        names = [t.strip() for t in m.group(3).split(',')]
        if not all(re.match(r'^[A-Z]+(\+[A-Z]+)*$', t) for t in names):
            continue  # the header row
        for t in names:
            out.append((t, size))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--freeze', required=True)
    ap.add_argument('--risk')
    ap.add_argument('--out', required=True)
    ap.add_argument('--expect', choices=('production', 'rules'), default='production')
    a = ap.parse_args(argv)
    ck = Checks()
    repo = a.repo
    raw = Raw(repo)

    # ---- frozen protocol and rules
    rules = load(os.path.join(repo, STUDY, 'RULES.json'))
    frec = load(os.path.join(repo, STUDY, 'freeze', 'protocol-freeze.json'))
    for key, rel in (('protocol', 'PROTOCOL.md'), ('rules', 'RULES.json')):
        got = sha(os.path.join(repo, STUDY, rel))
        ck.add(f'frozen-{key}', got == frec[key]['sha256'], f'{rel} {got[:16]}… vs freeze record {frec[key]["sha256"][:16]}…')
    uni = rules['universe']
    groups = {g['id']: g for g in rules['groups']}
    exp = {
        'universe': uni, 'maxSize': rules['sizes']['max'], 'subsets': rules['sizes']['subsets'],
        'bySize': rules['sizes']['subsetCountsBySize'], 'bCount': rules['shortlistB']['count'],
        'bBySize': rules['shortlistB']['bySize'], 'quotas': {g: groups[g]['quota'] for g in groups},
        'g4Split': {s['id']: s['quota'] for s in groups['G4']['sources']}, 'strict': rules['reconciliation']['chainsLegacy']['strict'],
        'c24Selected': rules['reconciliation']['c24']['selected'], 'forbidden': rules['forbiddenTickers'],
        'limits': {k: rules['limits'][k] for k in ('markedDd', 'principalLoss', 'bankedDd', 'secondaryBankedFlag')},
        'top': [c['value'] for c in groups['G1']['eligible']['anyOf']][0],
        'diagnostic': (rules['continuousRisk']['diagnostic']['subset'], rules['continuousRisk']['diagnostic']['continuousBankedDdLiq'],
                       rules['continuousRisk']['diagnostic']['tolerance'])}
    if a.expect == 'production':
        for k, v in PRODUCTION.items():
            ck.add(f'rules-constant-{k}', exp[k] == v, f'RULES.json {exp[k]} vs protocol {v}')
        exp = dict(PRODUCTION)
        if ck.failed:
            return finish(a, ck, {'stoppedAt': 'RULES.json differs from the protocol constants; nothing else verified'})
    lim = exp['limits']

    # ---- raw inputs
    subsets = ['+'.join(c) for k in range(1, exp['maxSize'] + 1) for c in itertools.combinations(uni, k)]
    allset = set(subsets)
    ck.add('subsets-enumerated', len(subsets) == exp['subsets'] and
           {str(k): sum(1 for s in subsets if s.count('+') + 1 == k) for k in range(1, exp['maxSize'] + 1)} == exp['bySize'],
           f'{len(subsets)} subsets')
    sel = {}
    for cut in FOLDS:
        d = raw.get(f'results/{cut}/selection.json')
        m = {}
        for r in d['subsets']:
            if canon(r['subset'], uni) != r['subset'] or r['subset'] in m:
                ck.add(f'{cut}-selection-identity', False, f'{r["subset"]} not canonical or repeated')
            m[r['subset']] = r['selected']
        ck.add(f'{cut}-selection-subsets', set(m) == allset, f'{len(m)} records')
        sel[cut] = m
        if cut == 'C24':
            robust_order = {}
            for r in d['ranking']:
                if r['key'] in robust_order:
                    ck.add('c24-ranking-unique', False, r['key'])
                robust_order[r['key']] = r['rank']
    ck.add('c24-selected-count', sum(1 for v in sel['C24'].values() if v) == exp['c24Selected'],
           f'{sum(1 for v in sel["C24"].values() if v)} selected')
    ck.add('c24-selected-in-robust-order', all(v['key'] in robust_order for v in sel['C24'].values() if v), 'every selected key ranked')

    census, owners = {}, {}
    for rel in raw.listed('results/C24/A/'):
        d = raw.get(rel)
        cols = d['census']['columns']
        ix = {c: i for i, c in enumerate(cols)}
        for s in d['subsets']:
            if s in owners:
                ck.add('census-owner-unique', False, f'{s} in {owners[s]} and {rel}')
            owners[s] = rel
        for row in d['census']['rows']:
            key = row[ix['key']]
            s = key.split('#')[0]
            if s not in d['subsets']:
                ck.add('census-row-owner', False, f'{key} in {rel}')
            net, risk_pass = row[ix['net']], bool(row[ix['riskPass']])
            c = census.setdefault(s, {'rows': 0, 'bestNominal': None, 'bestAny': None})
            c['rows'] += 1
            if risk_pass and (c['bestNominal'] is None or net > c['bestNominal'][1]):
                c['bestNominal'] = (key, net)
            if c['bestAny'] is None or net > c['bestAny'][1]:
                c['bestAny'] = (key, net)
    ck.add('census-owners', set(owners) == allset, f'{len(owners)} subsets owned by {len(raw.listed("results/C24/A/"))} round-A records')

    p2 = {}
    for rnd in ('B', 'C'):
        for rel in raw.listed(f'results/C24/{rnd}/'):
            for e in raw.get(rel)['p2']:
                if e['key'] in p2:
                    ck.add('p2-unique', False, e['key'])
                p2[e['key']] = {'qualified': bool(e['qualified']), 'strata': list(e.get('strata') or []), 'subset': e['subset'],
                                'id': e['id'], 'detailHash': e.get('detailHash'), 'net': e['centre']['net'],
                                'dd': e['centre']['dd'], 'lots': e.get('detailLots')}
    ck.add('p2-qualified-equals-ranking', sum(1 for v in p2.values() if v['qualified']) == len(robust_order) and
           all(p2.get(k, {}).get('qualified') for k in robust_order), f'{len(p2)} tested, {len(robust_order)} ranked')
    chains = {}
    for c in raw.get('results/chronology/chains.json.gz')['chains']:
        if c['subset'] in chains:
            ck.add('chains-unique', False, c['subset'])
        chains[c['subset']] = c
    ck.add('chains-subsets', set(chains) == allset, f'{len(chains)} chains')
    ck.add('raw-files-match-sealed-checksums', not raw.bad, f'{len(raw.used)} raw files verified; mismatches {raw.bad[:3]}')

    # ---- SD04 overall rank and positions, recomputed
    def nom(s):
        c = census.get(s) or {}
        bn = c.get('bestNominal')
        ba = c.get('bestAny')
        return (-(bn[1]) if bn else float('inf'), -(ba[1]) if ba else float('inf'), s)
    selected24 = sorted((s for s in subsets if sel['C24'][s]), key=lambda s: robust_order[sel['C24'][s]['key']])
    rest = sorted((s for s in subsets if not sel['C24'][s]), key=nom)
    order = selected24 + rest
    rank = {s: i + 1 for i, s in enumerate(order)}
    pos_robust = {s: i + 1 for i, s in enumerate(selected24)}
    pos_nominal = {s: i + 1 for i, s in enumerate(sorted(subsets, key=lambda s: nom(s)[:2] + (s, rank[s])))}
    # (JS byNominal ties end on the name before the overall rank: names are unique, so the rank never decides)
    rk = load(os.path.join(repo, SD04, 'analysis/rankings.json'))['ranking']
    rkm = {r['subset']: r for r in rk}
    ck.add('crosscheck-overall-rank', all(rkm[s]['rank'] == rank[s] for s in subsets), 'recomputed = rankings.json for every subset')
    ck.add('crosscheck-positions', all(rkm[s]['positions'].get('robust') == pos_robust.get(s) and
                                       rkm[s]['positions'].get('nominal') == pos_nominal[s] for s in subsets),
           'robust and nominal positions recomputed = rankings.json')

    # ---- B
    with open(raw.path('NEXT.md')) as f:
        nxt = f.read()
    braw = parse_b(nxt, rules['shortlistB']['tableStart'], rules['shortlistB']['tableEnd'], uni)
    B = [t for t, _ in braw]
    ck.add('B-count-distinct', len(B) == exp['bCount'] and len(set(B)) == len(B), f'{len(B)} names, {len(set(B))} distinct')
    ck.add('B-canonical', all(canon(t, uni) == t for t in B), 'every name canonical')
    ck.add('B-size-labels', all(t.count('+') + 1 == k for t, k in braw), 'each name under its size')
    ck.add('B-by-size', {str(k): sum(1 for t in B if t.count('+') + 1 == k) for k in range(1, 6) if any(t.count('+') + 1 == k for t in B)} ==
           exp['bBySize'], 'sizes')
    strict = sorted(s for s in subsets if chains[s]['legacy']['status'] == 'strict')
    ck.add('strict-count', len(strict) == exp['strict'], f'{strict}')
    Bs = set(B)
    singles = [s for s in subsets if '+' not in s]

    # ---- the additions, rebuilt from the protocol text
    P = [s for s in order if s not in Bs]
    complete = {s: all(sel[c][s] for c in CHAIN_FOLDS) for s in subsets}
    ck.add('chain-complete-iff-not-incomplete', all(complete[s] == (chains[s]['legacy']['status'] != 'incomplete') for s in subsets),
           'complete = selected at C19, C21, C23')

    def excess(s):
        lg = chains[s]['legacy']
        e = [max(0.0, lg['markedDd'] - lim['markedDd'])]
        for p in lg['parts']:
            e.append(max(0.0, p['slicePrincipalLossLiq'] - lim['principalLoss']))
            e.append(max(0.0, p['sliceBankedDdLiq'] - lim['bankedDd']))
        e = [round(x, 2) for x in e]
        return max(e), round(sum(e), 2)
    INF = float('inf')
    pr = lambda s: pos_robust.get(s, INF)  # noqa: E731
    pn = lambda s: pos_nominal.get(s, INF)  # noqa: E731
    elig = {
        'G1': sorted([s for s in P if pr(s) <= exp['top'] or pn(s) <= exp['top']],
                     key=lambda s: (min(pr(s), pn(s)), max(pr(s), pn(s)), rank[s], s)),
        'G2': sorted([s for s in P if complete[s] and not chains[s]['legacy']['blocked'] and chains[s]['legacy']['net'] > 0
                      and chains[s]['legacy']['status'] != 'strict'],
                     key=lambda s: (*excess(s), -chains[s]['legacy']['net'], rank[s], s)),
        'G3': [s for s in P if chains[s]['legacy']['status'] == 'legacy' or (not complete[s] and sel['C24'][s])],
    }
    probe = {}
    for k, v in p2.items():
        if not v['qualified']:
            continue
        for src, st in (('rescue', 'S6'), ('control', 'S7')):
            if st in v['strata']:
                cur = probe.setdefault(v['subset'], {}).get(src)
                if cur is None or robust_order[k] < robust_order[cur]:
                    probe[v['subset']][src] = k
    src_el = {x: sorted([s for s in P if x in probe.get(s, {})], key=lambda s, x=x: (robust_order[probe[s][x]], rank[s], s))
              for x in ('rescue', 'control')}
    elig['G4'] = [s for s in P if s in probe]
    strata = {'W1': [s for s in order if sel['C24'][s]],
              'W2': [s for s in order if not sel['C24'][s] and any(sel[c][s] for c in FOLDS)],
              'W3': [s for s in order if not any(sel[c][s] for c in FOLDS)]}
    taken, seq = {}, []

    def ok_later(gid, cand):
        later = ['G1', 'G2', 'G3', 'G4', 'G5']
        later = later[later.index(gid) + 1:]
        for h in later:
            if h == 'G5':
                for w in strata.values():
                    if sum(1 for s in w if s not in Bs and s not in taken and s != cand) < 1:
                        return False
            elif sum(1 for s in elig[h] if s not in taken and s != cand) < exp['quotas'][h]:
                return False
        return True

    def fill(gid, label, cands, quota):
        n = 0
        for s in cands:
            if n == quota:
                break
            if s in taken or not ok_later(gid, s):
                continue
            taken[s] = label
            seq.append((label, s))
            n += 1
        return n
    short = []
    for g in ('G1', 'G2', 'G3'):
        if fill(g, g, elig[g], exp['quotas'][g]) < exp['quotas'][g]:
            short.append(g)
    got = {x: fill('G4', f'G4/{x}', src_el[x], exp['g4Split'][x]) for x in ('rescue', 'control')}
    for x in ('rescue', 'control'):
        need = exp['quotas']['G4'] - sum(got.values())
        if need > 0:
            got[x] += fill('G4', f'G4/{x}', src_el[x], need)
    if sum(got.values()) < exp['quotas']['G4']:
        short.append('G4')
    for w in ('W1', 'W2', 'W3'):
        mem = strata[w]
        t = (len(mem) - 1) // 2
        for i in sorted(range(len(mem)), key=lambda i: (abs(i - t), i)):
            if mem[i] not in Bs and mem[i] not in taken:
                taken[mem[i]] = f'G5/{w}'
                seq.append((f'G5/{w}', mem[i]))
                break
        else:
            short.append(f'G5/{w}')
    ck.add('no-shortfall', not short, f'shortfalls {short}')
    recon = [(None, s) for s in B] + seq
    recon_ids = [{'id': f'SD05-{i + 1:02d}', 'set': s, 'slot': lab or 'B'} for i, (lab, s) in enumerate(recon)]

    # ---- compare with the selector's freeze
    fz = load(os.path.join(a.freeze, 'SD05_FREEZE.json'))
    body = {k: v for k, v in fz.items() if k != 'contentSha256'}
    ck.add('freeze-content-hash', chash(body) == fz['contentSha256'], f'recomputed {chash(body)[:16]}…')
    rows = fz['freeze']
    ck.add('freeze-equals-reconstruction', [(r['id'], r['set'], r['slotDetail']) for r in rows] ==
           [(r['id'], r['set'], r['slot']) for r in recon_ids], 'ids, sets, slots and order')
    sets = [r['set'] for r in rows]
    total = exp['bCount'] + sum(exp['quotas'].values())
    if a.expect == 'production':
        ck.add('total-is-sixty', total == 60 and sum(exp['quotas'].values()) == 20, f'{exp["bCount"]} + {sum(exp["quotas"].values())}')
    ck.add('sixty-unique', len(sets) == total and len(set(sets)) == total and len(set(frozenset(s.split('+')) for s in sets)) == total,
           f'{len(sets)} rows, {len(set(sets))} distinct (expected {total})')
    ck.add('B-exact', [r['set'] for r in rows if r['slot'] == 'B'] == B, 'B membership and order = NEXT.md')
    add_counts = {}
    for r in rows:
        if r['slot'] != 'B':
            add_counts[r['slot']] = add_counts.get(r['slot'], 0) + 1
    ck.add('additions-quotas', add_counts == {g: q for g, q in exp['quotas'].items() if q}, f'{add_counts}')
    ck.add('G4-split', {x: sum(1 for r in rows if r['slotDetail'] == f'G4/{x}') for x in ('rescue', 'control')} == exp['g4Split'],
           'rescue/control')
    ck.add('additions-outside-B', all(r['set'] not in Bs for r in rows if r['slot'] != 'B'), 'no addition repeats B')
    ck.add('all-singles', set(singles) <= set(sets), f'{len(singles)} singles')
    ck.add('all-strict', set(strict) <= set(sets), f'{len(strict)} strict chains')
    ck.add('sizes-1-5', all(1 <= len(s.split('+')) <= 5 and r['size'] == len(s.split('+')) for s, r in zip(sets, rows)), 'sizes')
    ck.add('canonical-names', all(canon(s, uni) == s for s in sets), 'canonical')
    ck.add('no-forbidden-ticker', not any(t in s.split('+') for s in sets for t in exp['forbidden']) and
           not any(t in uni for t in exp['forbidden']), f'forbidden {exp["forbidden"]}')
    ok_el = True
    for r in rows:
        s, sl = r['set'], r['slotDetail']
        g = sl.split('/')[0]
        if g in ('G1', 'G2', 'G3'):
            ok_el &= s in elig[g]
        elif g == 'G4':
            ok_el &= s in src_el[sl.split('/')[1]]
        elif g == 'G5':
            ok_el &= s in strata[sl.split('/')[1]] and s not in Bs
    ck.add('additions-eligible', ok_el, 'every addition eligible for its group')

    # source links and metrics
    bad = []
    for r in rows:
        s, m = r['set'], r['metrics']
        if m['overallRank'] != rank[s] or m['positions'].get('robust') != pos_robust.get(s) or m['positions'].get('nominal') != pos_nominal[s]:
            bad.append(f'{s}: rank/positions')
        sv = sel['C24'][s]
        if (m['c24'] is None) != (sv is None):
            bad.append(f'{s}: C24 selection presence')
        elif sv:
            pv = p2[sv['key']]
            if m['c24']['key'] != sv['key'] or m['c24']['id'] != sv['id'] or m['c24']['robust'] != sv['robust'] or \
                    m['c24']['p10'] != sv['p10'] or m['c24']['detailHash'] != pv['detailHash'] or \
                    abs(m['c24']['net'] - pv['net']) > 0.011 or abs(m['c24']['dd'] - pv['dd']) > 0.011:
                bad.append(f'{s}: C24 centre link')
        lg = chains[s]['legacy']
        if m['chainLegacy']['status'] != lg['status'] or m['chainLegacy']['net'] != lg['net'] or \
                m['chainLegacy']['markedDd'] != lg['markedDd'] or [p['id'] for p in m['chainLegacy']['parts']] != [p['id'] for p in lg['parts']]:
            bad.append(f'{s}: chain link')
        for cut in FOLDS:
            if bool(m['selectedAt'][cut]) != bool(sel[cut][s]):
                bad.append(f'{s}: selectedAt {cut}')
        if r['slot'] == 'G4':
            x = r['slotDetail'].split('/')[1]
            if m['probes'][x]['key'] != probe[s][x] or m['probes'][x]['orderRank'] != robust_order[probe[s][x]]:
                bad.append(f'{s}: probe link')
    ck.add('source-links-and-metrics', not bad, f'{len(bad)} mismatches {bad[:5]}')

    # registry
    reg = load(os.path.join(a.freeze, 'registry.json'))
    regrows = reg['rows']
    ck.add('registry-hash', chash(regrows) == reg['contentSha256'] == fz['registryContentSha256'], 'registry content hash')
    slot_of = {r['set']: r['slotDetail'] for r in rows}
    ck.add('registry-complete', sorted(x['set'] for x in regrows) == sorted(subsets) and
           all(x['overallRank'] == rank[x['set']] for x in regrows) and
           all(x['selectedAs'] == slot_of.get(x['set']) for x in regrows), f'{len(regrows)} rows, ranks and dispositions')
    ck.add('registry-exclusion-reasons', all((x['selectedAs'] is None) == bool(x['exclusionReason']) for x in regrows),
           'every excluded subset has a reason')

    # audit examples
    aud = {x['set']: x for x in fz['audit']}
    ex = [canon(x, uni) for x in rules['auditExamples']]
    ck.add('audit-examples', sorted(aud) == sorted(ex) and all(
        aud[s]['disposition'] == (slot_of.get(s) or 'not selected') for s in ex), f'{len(ex)} examples')

    # continuous risk (if given)
    if a.risk:
        rk_ = load(os.path.join(a.risk, 'continuous-risk-exposure.json'))
        body = {k: v for k, v in rk_.items() if k != 'contentSha256'}
        ck.add('risk-content-hash', chash(body) == rk_['contentSha256'] and rk_['freezeContentSha256'] == fz['contentSha256'],
               'risk file hash and freeze link')
        comp = [s for s in subsets if complete[s]]
        cnt = {'all': 0, 'md': 0, 'pl': 0, 'bd': 0, 'b35': 0}
        badr = []
        for s in comp:
            lg = chains[s]['legacy']
            md = max(max(p['sliceDd'], p['crossTerm']) for p in lg['parts'])
            pl = max(p['slicePrincipalLossLiq'] for p in lg['parts'])
            bd = lg['continuousBankedDdLiq']
            if abs(md - lg['markedDd']) > 0.011:
                badr.append(f'{s}: chained marked DD {md} vs {lg["markedDd"]}')
            r = rk_['allCompleteChains']['rows'][s]['legacy']
            if abs(r['markedDd'] - md) > 0.011 or abs(r['principalLossLiq'] - pl) > 0.011 or r['bankedDdLiq'] != bd:
                badr.append(f'{s}: risk row')
            cnt['md'] += md <= lim['markedDd']
            cnt['pl'] += pl <= lim['principalLoss']
            cnt['bd'] += bd <= lim['bankedDd']
            cnt['b35'] += bd > lim['secondaryBankedFlag']
            cnt['all'] += md <= lim['markedDd'] and pl <= lim['principalLoss'] and bd <= lim['bankedDd']
        c = rk_['allCompleteChains']['counts']['legacy']
        ck.add('risk-recomputed', not badr and (c['markedDdPass'], c['principalLossPass'], c['bankedDdPass'], c['bankedOver35'],
                                                 c['allThreeCaps']) == (cnt['md'], cnt['pl'], cnt['bd'], cnt['b35'], cnt['all']),
               f'{len(comp)} chains; pass marked {cnt["md"]}, principal {cnt["pl"]}, banked {cnt["bd"]}, all three {cnt["all"]}; '
               f'>$35k banked {cnt["b35"]}; {badr[:3]}')
        ds, dv, dt = exp['diagnostic']
        got = chains[ds]['legacy']['continuousBankedDdLiq']
        ck.add('risk-diagnostic', abs(got - dv) <= dt, f'{ds} continuous banked DD {got} vs {dv} ± {dt}')
        ck.add('risk-flat-banked-unavailable', all(rk_['allCompleteChains']['rows'][s]['flat']['bankedDdLiq'] is None for s in comp
                                                   if 'flat' in rk_['allCompleteChains']['rows'][s]), 'never inferred')

    return finish(a, ck, {'rawFiles': len(raw.used), 'rawFilesSha256': chash(raw.used),
                          'reconstruction': {'sets': [(r['id'], r['set'], r['slot']) for r in recon_ids], 'contentSha256': chash(recon_ids)},
                          'freezeContentSha256': fz['contentSha256']})


def finish(a, ck, extra):
    res = {'schema': 'msd1-sd05-verify/1', 'expect': a.expect, 'checks': ck.rows, 'passed': len(ck.rows) - len(ck.failed),
           'failed': len(ck.failed), **extra}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w') as f:
        json.dump(res, f, sort_keys=True, indent=1)
        f.write('\n')
    for r in ck.failed:
        print(f'FAIL {r["id"]}: {r["detail"]}', file=sys.stderr)
    print(json.dumps({'passed': res['passed'], 'failed': res['failed'], 'rawFiles': res.get('rawFiles')}))
    return 0 if not ck.failed else 1


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError) as e:
        print(f'verify: unreadable or malformed input: {e!r}', file=sys.stderr)
        sys.exit(2)
