"""MSD1-SD05 selection (PROTOCOL.md 1.0.0 §4–§5, RULES.json 1.0.0): the 60-composition freeze from sealed SD04 records.

Deterministic transformation only: no evaluation, no market data, no replay. `build(src, rules)` is pure (tested on
synthetic fixtures); `main` loads the pinned inputs, refuses a protocol or rules file other than the frozen one, and
writes the canonical outputs.

usage: python3 -I -B sd05_select.py --repo <repo> --out <dir> [--permute-seed N] [--no-write]
exit: 0 ok · 4 reconciliation/pin/rule failure (integrity) · 5 shortfall (an owner decision) · 77 disk admission refused
"""
import argparse
import csv
import io
import os
import random
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sd05common as C  # noqa: E402

INF = float('inf')
FOLDS = ('C19', 'C21', 'C23', 'C24')
CHAIN_FOLDS = ('C19', 'C21', 'C23')


class Shortfall(Exception):
    pass


# ----------------------------------------------------------------------------------------------------------------
# loading (raw objects → a source dict of plain records)
# ----------------------------------------------------------------------------------------------------------------

def load_sources(repo, rules):
    by_role = {}
    for inp in rules['inputs']:
        by_role[inp['file'].split('security-discovery04/')[1]] = os.path.join(repo, inp['file'])
    with open(by_role['NEXT.md']) as f:
        next_md = f.read()
    return {
        'nextMd': next_md,
        'rankings': C.read_json(by_role['analysis/rankings.json']),
        'selections': {cut: C.read_json(by_role[f'results/{cut}/selection.json']) for cut in FOLDS},
        'chains': C.read_json(by_role['results/chronology/chains.json.gz']),
        'tested': C.read_json(by_role['analysis/C24-tested.json.gz']),
        'exports': C.read_json(by_role['analysis/exports.json']),
    }


def permute(src, seed):
    """Shuffle every record list (determinism check): the result must not depend on input order."""
    rng = random.Random(seed)
    src['rankings']['ranking'] = rng.sample(src['rankings']['ranking'], len(src['rankings']['ranking']))
    for cut in FOLDS:
        sel = src['selections'][cut]
        sel['subsets'] = rng.sample(sel['subsets'], len(sel['subsets']))
        sel['ranking'] = rng.sample(sel['ranking'], len(sel['ranking']))
    src['chains']['chains'] = rng.sample(src['chains']['chains'], len(src['chains']['chains']))
    src['tested']['tested'] = rng.sample(src['tested']['tested'], len(src['tested']['tested']))
    src['exports']['subjects'] = rng.sample(src['exports']['subjects'], len(src['exports']['subjects']))
    return src


# ----------------------------------------------------------------------------------------------------------------
# Shortlist B (SD04 NEXT.md §2)
# ----------------------------------------------------------------------------------------------------------------

def parse_shortlist_b(next_md, rules):
    cfg, uni = rules['shortlistB'], rules['universe']
    try:
        start = next_md.index(cfg['tableStart'])
        end = next_md.index(cfg['tableEnd'], start)
    except ValueError:
        raise C.Sd05Error('Shortlist B table markers not found in NEXT.md')
    rows, size_label, order = [], None, 0
    for line in next_md[start:end].splitlines():
        if not line.startswith('|') or re.match(r'^\|\s*-', line) or 'Compositions' in line:
            continue
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if len(cells) != 3:
            raise C.Sd05Error(f'unexpected Shortlist B row {line!r}')
        if cells[0]:
            m = re.match(r'^(\d) \((\d+)\)$', cells[0])
            if not m:
                raise C.Sd05Error(f'unexpected size cell {cells[0]!r}')
            size_label = int(m.group(1))
        for tok in [t.strip() for t in cells[1].split(',')]:
            name = C.parse_name(tok, uni)
            if name != tok:
                raise C.Sd05Error(f'Shortlist B name {tok!r} is not canonical ({name})')
            if len(name.split('+')) != size_label:
                raise C.Sd05Error(f'{name} listed under size {size_label}')
            order += 1
            rows.append({'set': name, 'tableOrder': order, 'why': cells[2]})
    names = [r['set'] for r in rows]
    if len(set(names)) != len(names):
        raise C.Sd05Error('Shortlist B lists a set twice')
    if len(names) != cfg['count']:
        raise C.Sd05Error(f'Shortlist B has {len(names)} sets, expected {cfg["count"]}')
    by = {}
    for n in names:
        by[str(len(n.split('+')))] = by.get(str(len(n.split('+'))), 0) + 1
    if by != cfg['bySize']:
        raise C.Sd05Error(f'Shortlist B sizes {by} ≠ {cfg["bySize"]}')
    return rows


# ----------------------------------------------------------------------------------------------------------------
# reconciliation (§4)
# ----------------------------------------------------------------------------------------------------------------

def all_subsets(universe, max_size):
    out = []
    n = len(universe)
    for mask in range(1, 1 << n):
        syms = [universe[i] for i in range(n) if mask >> i & 1]
        if len(syms) <= max_size:
            out.append('+'.join(syms))
    return sorted(out)


def unique_map(records, key, label):
    out = {}
    for r in records:
        k = r[key]
        if k in out:
            raise C.Sd05Error(f'{label}: duplicate record for {k}')
        out[k] = r
    return out


def reconcile(src, rules):
    uni = rules['universe']
    expected = set(all_subsets(uni, rules['sizes']['max']))
    if len(expected) != rules['sizes']['subsets']:
        raise C.Sd05Error('the universe does not give the declared number of subsets')
    rows = unique_map(src['rankings']['ranking'], 'subset', 'rankings.json')
    sels = {cut: unique_map(src['selections'][cut]['subsets'], 'subset', f'{cut} selection.json') for cut in FOLDS}
    chains = unique_map(src['chains']['chains'], 'subset', 'chains.json.gz')
    problems = []
    for label, keys in [('rankings.json', set(rows))] + [(f'{c} selection.json', set(sels[c])) for c in FOLDS] + \
            [('chains.json.gz', set(chains))]:
        for k in keys:
            if C.parse_name(k, uni) != k:
                problems.append(f'{label}: {k} is not canonical')
        if keys != expected:
            problems.append(f'{label}: {len(keys - expected)} unknown, {len(expected - keys)} missing subsets')
    if problems:
        raise C.Sd05Error('R1 identity: ' + '; '.join(problems[:5]))
    by_size = {}
    for s in expected:
        by_size[str(len(s.split('+')))] = by_size.get(str(len(s.split('+'))), 0) + 1
    if by_size != rules['sizes']['subsetCountsBySize']:
        raise C.Sd05Error(f'R1 sizes {by_size}')
    ranks = sorted(r['rank'] for r in rows.values())
    if ranks != list(range(1, len(expected) + 1)):
        raise C.Sd05Error('R1 overall ranks are not 1…n exactly once')
    # R2: C24
    sel24 = sum(1 for s in sels['C24'].values() if s['selected'])
    rsel = sum(1 for r in rows.values() if r['selected'])
    exp = rules['reconciliation']['c24']
    if (sel24, len(expected) - sel24) != (exp['selected'], exp['abstained']) or rsel != sel24:
        raise C.Sd05Error(f'R2 C24 selected {sel24}/{rsel}, expected {exp}')
    for s in expected:
        a, b = rows[s]['selected'], sels['C24'][s]['selected']
        if (a is None) != (b is None) or (a and a['key'] != b['key']):
            raise C.Sd05Error(f'R2 {s}: rankings.json and C24 selection.json disagree')
        for cut in FOLDS:
            if bool(rows[s]['selectedAt'][cut]) != bool(sels[cut][s]['selected']):
                raise C.Sd05Error(f'R2 {s}: selectedAt {cut} disagrees with {cut} selection.json')
    # R3: chains (legacy basis), raw vs rankings.json
    counts = {k: 0 for k in ('strict', 'legacy', 'unsupported', 'incomplete', 'blocked')}
    complete = 0
    for s in expected:
        raw, rk = chains[s], rows[s]['chain']
        for basis in ('legacy', 'flat'):
            if raw[basis]['status'] != rk[basis]['status'] or raw[basis]['net'] != rk[basis]['net'] or \
                    raw[basis]['markedDd'] != rk[basis]['markedDd']:
                raise C.Sd05Error(f'R3 {s} {basis}: chains.json.gz and rankings.json disagree')
        counts[raw['legacy']['status']] += 1
        is_complete = all(sels[c][s]['selected'] for c in CHAIN_FOLDS)
        if is_complete != (raw['legacy']['status'] not in ('incomplete',)) and raw['legacy']['status'] != 'blocked':
            raise C.Sd05Error(f'R3 {s}: chain completeness disagrees with the fold selections')
        complete += is_complete
    exp = rules['reconciliation']['chainsLegacy']
    got = dict(counts, complete=complete)
    if got != exp:
        raise C.Sd05Error(f'R3 chain classes {got} ≠ {exp}')
    st = {}
    for r in rows.values():
        st[r['status']] = st.get(r['status'], 0) + 1
    st_exp = {k: v for k, v in rules['reconciliation']['rankingStatus'].items() if v}
    if st != st_exp:
        raise C.Sd05Error(f'R3 ranking statuses {st} ≠ {st_exp}')
    if st.get('incomplete', 0) + st.get('nominal-only', 0) != exp['incomplete']:
        raise C.Sd05Error('R3 incomplete + nominal-only ≠ incomplete chains')
    return rows, sels, chains, {
        'subsets': len(expected), 'bySize': by_size, 'c24': {'selected': sel24, 'abstained': len(expected) - sel24},
        'chainsLegacy': got, 'rankingStatus': st,
        'note': 'incomplete chains 819 = RANKINGS status incomplete 775 + nominal-only 44; unsupported 196 in RANKINGS = '
                'legacy-only 12 + unsupported 184 (RANKINGS labels a complete non-strict chain "unsupported")'}


# ----------------------------------------------------------------------------------------------------------------
# evidence per subset
# ----------------------------------------------------------------------------------------------------------------

def chain_view(raw, lim):
    """A chain basis (legacy or flat) as recorded, plus SD04's strict excesses (G2)."""
    parts = raw['parts']
    complete = raw['status'] not in ('incomplete', 'blocked')
    out = {'status': raw['status'], 'net': raw['net'], 'markedDd': raw['markedDd'], 'within35': raw['within35'],
           'continuousBankedDdLiq': raw.get('continuousBankedDdLiq'), 'drawdownAt': raw.get('drawdownAt'),
           'charges': raw.get('charges'), 'blocked': raw['blocked'],
           'parts': [{k: p.get(k) for k in ('fold', 'id', 'sliceNet', 'sliceDd', 'charge', 'crossTerm',
                                             'sliceBankedDdLiq', 'slicePrincipalLossLiq')} for p in parts]}
    if complete:
        out['complete'] = True
        exc = []
        md = raw['markedDd'] - lim['markedDd']
        exc.append({'cap': f'chained marked DD ≤ ${lim["markedDd"]:,}', 'slice': None, 'value': raw['markedDd'],
                    'excess': round(max(0.0, md), 2)})
        for p in parts:
            for field, cap, lk in (('slicePrincipalLossLiq', 'slice principal loss (liq.)', 'principalLoss'),
                                   ('sliceBankedDdLiq', 'slice banked DD (liq., reset)', 'bankedDd')):
                v = p[field]
                exc.append({'cap': f'{cap} ≤ ${lim[lk]:,}', 'slice': p['fold'], 'value': v,
                            'excess': round(max(0.0, v - lim[lk]), 2)})
        failed = [e for e in exc if e['excess'] > 0]
        out['excess'] = {'worst': max(e['excess'] for e in exc), 'total': round(sum(e['excess'] for e in exc), 2),
                         'failed': failed, 'affectedSlices': sorted({e['slice'] for e in failed if e['slice']}),
                         'failedCaps': sorted({e['cap'] for e in failed})}
    else:
        out['complete'] = False
    return out


def probe_index(tested, c24_order, universe):
    """Subset → {rescue: best probe, control: best probe} from P2-qualified C24 centres in S6/S7."""
    out = {}
    for t in tested:
        if not t.get('qualified'):
            continue
        strata = t.get('strata') or []
        for source, stratum in (('rescue', 'S6'), ('control', 'S7')):
            if stratum not in strata:
                continue
            if t['key'] not in c24_order:
                raise C.Sd05Error(f'probe {t["key"]} is qualified but absent from the C24 robust order')
            s = C.parse_name(t['subset'], universe)
            cur = out.setdefault(s, {}).get(source)
            cand = {'key': t['key'], 'id': t['id'], 'detailHash': t['detailHash'], 'orderRank': c24_order[t['key']],
                    'robust': t['robust'], 'p10': t['p10'], 'centreNet': t['net'], 'centreMarkedDd': t['dd'],
                    'censusNet': t.get('censusNet'), 'strata': strata}
            if cur is None or cand['orderRank'] < cur['orderRank']:
                out[s][source] = cand
    return out


# ----------------------------------------------------------------------------------------------------------------
# selection (§5)
# ----------------------------------------------------------------------------------------------------------------

def build(src, rules):
    uni = rules['universe']
    b_rows = parse_shortlist_b(src['nextMd'], rules)
    rows, sels, chains, recon = reconcile(src, rules)
    B = {r['set']: r for r in b_rows}
    for s in B:
        if s not in rows:
            raise C.Sd05Error(f'R4 Shortlist B set {s} is not an SD04 subset')
    strict = sorted(s for s in rows if chains[s]['legacy']['status'] == 'strict')
    if rules['shortlistB']['mustContainStrict'] and not set(strict) <= set(B):
        raise C.Sd05Error(f'R4 Shortlist B misses strict chains {sorted(set(strict) - set(B))}')
    forbidden = [t for t in rules['forbiddenTickers'] if t in uni]
    if forbidden:
        raise C.Sd05Error(f'forbidden ticker(s) in the universe: {forbidden}')
    recon['shortlistB'] = {'count': len(B), 'bySize': rules['shortlistB']['bySize'], 'strictIncluded': strict}

    c24_order = unique_map(src['selections']['C24']['ranking'], 'key', 'C24 ranking')
    c24_order = {k: v['rank'] for k, v in c24_order.items()}
    probes = probe_index(src['tested']['tested'], c24_order, uni)
    legacy = {s: chain_view(chains[s]['legacy'], rules['limits']) for s in rows}
    flat = {s: chain_view(chains[s]['flat'], rules['limits']) for s in rows}
    rank = {s: rows[s]['rank'] for s in rows}
    pos = {s: rows[s]['positions'] for s in rows}
    c24sel = {s: rows[s]['selected'] is not None for s in rows}
    ever = {s: any(sels[c][s]['selected'] for c in FOLDS) for s in rows}
    pool = sorted((s for s in rows if s not in B), key=lambda s: (rank[s], s))

    def n(x):
        return INF if x is None else x

    groups = {g['id']: g for g in rules['groups']}
    # eligibility and order keys per group
    elig, key = {}, {}
    g1 = groups['G1']
    lim_r = [c['value'] for c in g1['eligible']['anyOf'] if c['field'] == 'positions.robust'][0]
    lim_n = [c['value'] for c in g1['eligible']['anyOf'] if c['field'] == 'positions.nominal'][0]
    elig['G1'] = [s for s in pool if n(pos[s].get('robust')) <= lim_r or n(pos[s].get('nominal')) <= lim_n]
    key['G1'] = lambda s: (min(n(pos[s].get('robust')), n(pos[s].get('nominal'))),
                           max(n(pos[s].get('robust')), n(pos[s].get('nominal'))), rank[s], s)
    elig['G2'] = [s for s in pool if legacy[s]['complete'] and not legacy[s]['blocked'] and legacy[s]['net'] > 0
                  and legacy[s]['status'] in ('legacy', 'unsupported')]
    key['G2'] = lambda s: (legacy[s]['excess']['worst'], legacy[s]['excess']['total'], -legacy[s]['net'], rank[s], s)
    elig['G3'] = [s for s in pool if legacy[s]['status'] == 'legacy' or (legacy[s]['status'] == 'incomplete' and c24sel[s])]
    key['G3'] = lambda s: (rank[s], s)
    src_ids = [x['id'] for x in groups['G4']['sources']]
    elig['G4'] = [s for s in pool if s in probes]
    elig_src = {x['id']: [s for s in pool if x['id'] in probes.get(s, {})] for x in groups['G4']['sources']}
    key_src = {x: (lambda s, x=x: (probes[s][x]['orderRank'], rank[s], s)) for x in src_ids}
    strata = {
        'W1': [s for s in sorted(rows, key=lambda s: (rank[s], s)) if c24sel[s]],
        'W2': [s for s in sorted(rows, key=lambda s: (rank[s], s)) if not c24sel[s] and ever[s]],
        'W3': [s for s in sorted(rows, key=lambda s: (rank[s], s)) if not ever[s]],
    }
    elig['G5'] = list(pool)
    for g in ('G1', 'G2', 'G3', 'G4'):
        elig[g] = sorted(elig[g], key=key[g]) if g != 'G4' else elig[g]
    for x in src_ids:
        elig_src[x] = sorted(elig_src[x], key=key_src[x])

    selected = {}   # set → group
    order_sel = []  # selection order
    logs = {}

    def requirements_after(gid):
        """(label, eligible list, quota) of every later group (G5 per stratum)."""
        out = []
        later = rules['precedence'][rules['precedence'].index(gid) + 1:] if gid in rules['precedence'] else []
        for h in later:
            if h == 'G5':
                for w, mem in strata.items():
                    out.append((f'G5/{w}', [s for s in mem if s not in B], 1))
            else:
                out.append((h, elig[h], groups[h]['quota']))
        return out

    def feasible(gid, cand, extra_reqs=()):
        for label, el, q in list(requirements_after(gid)) + list(extra_reqs):
            left = sum(1 for s in el if s not in selected and s != cand)
            if left < q:
                return False, label
        return True, None

    def take(gid, cand, label, log, why, extra=None):
        selected[cand] = label
        order_sel.append((label, cand))
        log.append({'set': cand, 'action': 'selected', 'as': label, 'why': why, **(extra or {})})

    def scan(gid, label, ordered, quota, log, keyf, extra_reqs=()):
        got = 0
        for s in ordered:
            if got >= quota:
                break
            if s in selected:
                log.append({'set': s, 'action': 'overlap', 'takenBy': selected[s], 'orderKey': fmt_key(keyf(s))})
                continue
            ok, blocker = feasible(gid, s, extra_reqs)
            if not ok:
                log.append({'set': s, 'action': 'deferred for coverage', 'wouldBreak': blocker, 'orderKey': fmt_key(keyf(s))})
                continue
            take(gid, s, label, log, f'position {ordered.index(s) + 1} in the {label} order', {'orderKey': fmt_key(keyf(s))})
            got += 1
        return got

    for gid in ('G1', 'G2', 'G3'):
        log = []
        got = scan(gid, gid, elig[gid], groups[gid]['quota'], log, key[gid])
        logs[gid] = {'eligible': len(elig[gid]), 'quota': groups[gid]['quota'], 'filled': got, 'events': log}
        if got < groups[gid]['quota']:
            raise Shortfall(f'{gid}: {got} of {groups[gid]["quota"]} (eligible {len(elig[gid])}); see the log')
    # G4: 2 rescue + 2 control, rescue first, the other source fills
    log, got = [], {x: 0 for x in src_ids}
    quotas = {x['id']: x['quota'] for x in groups['G4']['sources']}
    for x in src_ids:
        got[x] = scan('G4', f'G4/{x}', elig_src[x], quotas[x], log, key_src[x])
    total = groups['G4']['quota']
    for x in src_ids:
        missing = total - sum(got.values())
        if missing <= 0:
            break
        log.append({'action': 'fill', 'from': x, 'missing': missing})
        got[x] += scan('G4', f'G4/{x}', elig_src[x], missing, log, key_src[x])
    logs['G4'] = {'eligible': len(elig['G4']), 'eligibleBySource': {x: len(elig_src[x]) for x in src_ids},
                  'quota': total, 'quotaBySource': quotas, 'filled': sum(got.values()), 'filledBySource': got, 'events': log}
    if sum(got.values()) < total:
        raise Shortfall(f'G4: {sum(got.values())} of {total}')
    # G5: median per stratum
    log = []
    for w in ('W1', 'W2', 'W3'):
        mem = strata[w]
        if not mem:
            raise Shortfall(f'G5/{w}: empty stratum')
        target = (len(mem) - 1) // 2
        cand = sorted(range(len(mem)), key=lambda i: (abs(i - target), i))
        took = None
        for i in cand:
            s = mem[i]
            if s in B:
                log.append({'set': s, 'action': 'in B', 'stratum': w, 'index': i})
                continue
            if s in selected:
                log.append({'set': s, 'action': 'overlap', 'takenBy': selected[s], 'stratum': w, 'index': i})
                continue
            take('G5', s, f'G5/{w}', log, f'stratum {w} (n = {len(mem)}): target index {target} (lower median), '
                 f'taken index {i} (distance {abs(i - target)})', {'stratum': w, 'index': i, 'target': target, 'members': len(mem)})
            took = s
            break
        if took is None:
            raise Shortfall(f'G5/{w}: no eligible member')
    logs['G5'] = {'strata': {w: len(m) for w, m in strata.items()}, 'quota': 3, 'filled': 3, 'events': log}

    additions = [s for _l, s in order_sel]
    if len(additions) != rules['additions'] or len(set(additions)) != len(additions):
        raise C.Sd05Error(f'{len(additions)} additions, expected {rules["additions"]}')

    # nearest excluded alternatives (after all groups)
    alt = {}
    chosen = set(B) | set(additions)
    for gid in ('G1', 'G2', 'G3'):
        alt[gid] = [{'set': s, 'orderKey': fmt_key(key[gid](s)), 'position': elig[gid].index(s) + 1}
                    for s in elig[gid] if s not in chosen][:rules['nearestAlternatives']]
    for x in src_ids:
        alt[f'G4/{x}'] = [{'set': s, 'orderKey': fmt_key(key_src[x](s)), 'position': elig_src[x].index(s) + 1}
                          for s in elig_src[x] if s not in chosen][:rules['nearestAlternatives']]
    for w, mem in strata.items():
        target = (len(mem) - 1) // 2
        near = sorted(range(len(mem)), key=lambda i: (abs(i - target), i))
        alt[f'G5/{w}'] = [{'set': mem[i], 'index': i, 'distance': abs(i - target)} for i in near
                          if mem[i] not in chosen][:rules['nearestAlternatives']]

    # group positions of every subset (secondary labels)
    position = {s: {} for s in rows}
    for gid in ('G1', 'G2', 'G3'):
        for i, s in enumerate(elig[gid]):
            position[s][gid] = i + 1
    for x in src_ids:
        for i, s in enumerate(elig_src[x]):
            position[s][f'G4/{x}'] = i + 1
    for w, mem in strata.items():
        for i, s in enumerate(mem):
            position[s][f'G5/{w}'] = i + 1

    def stratum_of(s):
        return 'W1' if c24sel[s] else ('W2' if ever[s] else 'W3')

    def metrics(s):
        r = rows[s]
        sel = r['selected']
        m = {'overallRank': rank[s], 'sd04Status': r['status'], 'positions': r['positions'], 'size': r['size'],
             'censusRows': r['censusRows'], 'p1Centres': r['p1Centres'], 'tested': r['tested'],
             'qualifiedCentres': r['qualifiedCentres'], 'selectedAt': r['selectedAt'],
             'bestNominal': r['bestNominal'], 'bestAny': r['bestAny'], 'c24Abstention': r['abstention'],
             'c24Failures': r['failures']}
        if sel:
            m['c24'] = {k: sel.get(k) for k in ('key', 'id', 'detailHash', 'robust', 'p10', 'p90Dd', 'net', 'dd', 'bdLiq',
                                                 'plLiq', 'confirm', 'held', 'sessions', 'occupancy', 'netPerHeldSession',
                                                 'stress10', 'strata', 'role', 'secondary35', 'participation',
                                                 'confirmEnvelopeP90', 'qualified', 'failed')}
            m['c24']['lots'] = (r['trades'] or {}).get('lots')
            books = (r['trades'] or {}).get('books') or {}
            m['c24']['bookNetShare'] = {b: round(v['netShare'], 6) for b, v in sorted(books.items())}
        else:
            m['c24'] = None
        m['chainLegacy'] = {k: v for k, v in legacy[s].items() if k != 'parts'}
        m['chainLegacy']['parts'] = legacy[s]['parts']
        m['chainFlat'] = {k: flat[s][k] for k in ('status', 'net', 'markedDd', 'within35', 'complete')}
        m['chainFlat']['parts'] = flat[s]['parts']
        m['probes'] = probes.get(s)
        return m

    def missing_flags(s):
        f = []
        if not c24sel[s]:
            f.append(f'no C24 selection (SD04 abstention: {rows[s]["abstention"]}; not a proven failure of joint optimization)')
        if not legacy[s]['complete']:
            ab = [c for c in CHAIN_FOLDS if not sels[c][s]['selected']]
            f.append(f'chain incomplete (abstained at {", ".join(ab)})')
        else:
            f.append('flat-start continuous banked DD unavailable (not computed by SD04)')
        if not ever[s]:
            f.append('never selected at any cutoff')
        return f

    eligible_groups = {s: [g for g in ('G1', 'G2', 'G3') if s in set(elig[g])] +
                       [f'G4/{x}' for x in src_ids if s in set(elig_src[x])] + [f'G5/{stratum_of(s)}']
                       for s in pool}

    def rationale(s, label):
        if label == 'B':
            return f'Shortlist B (SD04 NEXT §2): {B[s]["why"]}'
        r = rows[s]
        if label == 'G1':
            lab = []
            if n(pos[s].get('robust')) <= lim_r:
                lab.append('neighbourhood-supported')
            if n(pos[s].get('nominal')) <= lim_n and n(pos[s].get('robust')) > lim_r:
                lab.append('exceptional centre')
            c24 = r['selected']
            q = (f'C24 qualified (R {C.usd(c24["robust"])}, centre net {C.usd(c24["net"])}, centre − R {C.usd(c24["net"] - c24["robust"])}, '
                 f'P90 marked DD {C.usd(c24["p90Dd"])})' if c24 else f'C24 abstention ({r["abstention"]})')
            return (f'omitted leader: robust position {pos[s].get("robust")}, nominal position {pos[s].get("nominal")} '
                    f'({", ".join(lab)}); {q}; {r["qualifiedCentres"]} of {r["tested"]} tested centres qualified; '
                    f'chain {legacy[s]["status"]}; SD04 status {r["status"]}')
        if label == 'G2':
            e = legacy[s]['excess']
            return (f'profitable chain (legacy net {C.usd(legacy[s]["net"])}) failing {", ".join(e["failedCaps"])}; worst excess '
                    f'{C.usd(e["worst"])}, total {C.usd(e["total"])}, slices {", ".join(e["affectedSlices"]) or "—"}')
        if label == 'G3':
            c24 = r['selected']
            fit = (f'joint fit: C24 qualified selection, R {C.usd(c24["robust"])} (robust position {pos[s].get("robust")}), '
                   f'{r["qualifiedCentres"]} of {r["tested"]} tested centres qualified' if c24 else 'joint fit: no C24 selection')
            parts = []
            for p in legacy[s]['parts']:
                if p['id'] is None:
                    parts.append(f'{p["fold"]} abstained (no part; never read as zero return)')
                else:
                    caps = [f'principal loss {C.usd(p["slicePrincipalLossLiq"], 0)}', f'banked DD {C.usd(p["sliceBankedDdLiq"], 0)}',
                            f'slice marked DD {C.usd(p["sliceDd"], 0)}']
                    over = (p['slicePrincipalLossLiq'] > rules['limits']['principalLoss'] or
                            p['sliceBankedDdLiq'] > rules['limits']['bankedDd'])
                    parts.append(f'{p["fold"]} net {C.usd(p["sliceNet"], 0)} ({", ".join(caps)}: {"a slice cap failed" if over else "slice caps pass"})')
            if legacy[s]['status'] == 'legacy':
                head = (f'legacy-only chain (net {C.usd(legacy[s]["net"])}, chained marked DD {C.usd(legacy[s]["markedDd"])}; '
                        f'strict caps not all met)')
            else:
                ab = [c for c in CHAIN_FOLDS if not sels[c][s]['selected']]
                head = f'incomplete chain (abstained at {", ".join(ab)}; chronology unavailable for those slices)'
            return f'{head}; parts: {"; ".join(parts)}; {fit}; overall #{rank[s]}'
        if label.startswith('G4/'):
            x = label.split('/')[1]
            p = probes[s][x]
            return (f'{x} probe ({"S6" if x == "rescue" else "S7"}) qualified at C24: {p["key"]}, C24 robust order #{p["orderRank"]}, '
                    f'R {C.usd(p["robust"])}')
        if label.startswith('G5/'):
            return f'median representative of stratum {label.split("/")[1]} (overall #{rank[s]})'
        raise C.Sd05Error(label)

    freeze = []
    for i, b in enumerate(b_rows):
        freeze.append({'slot': 'B', 'set': b['set']})
    for label, s in order_sel:
        freeze.append({'slot': label, 'set': s})
    out60 = []
    for i, f in enumerate(freeze):
        s = f['set']
        group = f['slot'].split('/')[0]
        out60.append({
            'id': f'SD05-{i + 1:02d}', 'set': s, 'symbols': s.split('+'), 'size': len(s.split('+')), 'bookOrder': s.split('+'),
            'slot': group, 'slotDetail': f['slot'], 'source': {'rankingsRow': rank[s], 'subset': s,
                                                                'files': ['analysis/rankings.json', 'results/chronology/chains.json.gz',
                                                                          'results/C24/selection.json']},
            'rationale': rationale(s, f['slot']),
            'secondaryLabels': ([] if s in B else [g for g in eligible_groups[s] if g != f['slot'] and g != group]),
            'eligibleGroups': ([] if s in B else eligible_groups[s]),
            'groupPositions': position[s],
            'chronology': {'legacy': legacy[s]['status'], 'flat': flat[s]['status'], 'sd04Status': rows[s]['status']},
            'missingEvidence': missing_flags(s),
            'metrics': metrics(s),
        })

    # audit examples
    audit = []
    for ex in rules['auditExamples']:
        s = C.parse_name(ex, uni)
        where = [r for r in out60 if r['set'] == s]
        disp = where[0]['slotDetail'] if where else None
        reasons = []
        if s in B:
            reasons.append('in Shortlist B')
        else:
            for g in eligible_groups[s]:
                p = position[s].get(g if not g.startswith('G5') else g)
                reasons.append(f'eligible {g} (position {p})')
            if not disp:
                reasons.append('not selected: every eligible group filled its quota with better-ordered candidates')
        audit.append({'set': s, 'disposition': disp or 'not selected', 'reasons': reasons, 'metrics': metrics(s),
                      'missingEvidence': missing_flags(s), 'groupPositions': position[s]})

    # registry of all 1,023
    registry = []
    for s in sorted(rows, key=lambda s: (rank[s], s)):
        sel_as = 'B' if s in B else selected.get(s)
        reason = None
        if sel_as is None:
            eg = eligible_groups[s]
            reason = ('eligible ' + ', '.join(f'{g} (position {position[s].get(g)})' for g in eg) +
                      '; outside every quota') if eg else 'not eligible for any group'
        r = rows[s]
        registry.append({
            'set': s, 'size': r['size'], 'overallRank': rank[s], 'sd04Status': r['status'], 'inB': s in B,
            'selectedAs': sel_as, 'exclusionReason': reason,
            'eligibleGroups': [] if s in B else eligible_groups[s], 'groupPositions': position[s],
            'positions': r['positions'], 'chainLegacy': legacy[s]['status'], 'chainFlat': flat[s]['status'],
            'legacyNet': legacy[s]['net'], 'legacyMarkedDd': legacy[s]['markedDd'],
            'g2WorstExcess': legacy[s]['excess']['worst'] if legacy[s]['complete'] else None,
            'c24Key': r['selected']['key'] if r['selected'] else None,
            'c24Id': r['selected']['id'] if r['selected'] else None,
            'c24DetailHash': r['selected']['detailHash'] if r['selected'] else None,
            'c24Robust': r['selected']['robust'] if r['selected'] else None,
            'c24CentreNet': r['selected']['net'] if r['selected'] else None,
            'c24CentreMarkedDd': r['selected']['dd'] if r['selected'] else None,
            'bestNominalNet': (r['bestNominal'] or {}).get('net'),
            'probes': sorted(probes.get(s, {})), 'stratum': stratum_of(s),
            'chainPartIds': [p['id'] for p in legacy[s]['parts']],
        })

    return {
        'reconciliation': recon,
        'freeze': out60,
        'logs': logs,
        'alternatives': alt,
        'audit': audit,
        'registry': registry,
        'eligibleCounts': {**{g: len(elig[g]) for g in ('G1', 'G2', 'G3', 'G4')},
                           **{f'G4/{x}': len(elig_src[x]) for x in src_ids}, **{f'G5/{w}': len(m) for w, m in strata.items()}},
    }


def fmt_key(k):
    return [None if (isinstance(v, float) and v == INF) else v for v in k]


# ----------------------------------------------------------------------------------------------------------------
# outputs
# ----------------------------------------------------------------------------------------------------------------

CSV_FIELDS = ['id', 'set', 'size', 'slot', 'slotDetail', 'overallRank', 'sd04Status', 'chainLegacy', 'chainFlat',
              'c24Key', 'c24Robust', 'c24CentreNet', 'c24CentreMarkedDd', 'legacyChainNet', 'legacyChainMarkedDd',
              'missingEvidence', 'rationale']


def csv_text(freeze):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\n')
    w.writerow(CSV_FIELDS)
    for r in freeze:
        m = r['metrics']
        c24 = m['c24'] or {}
        w.writerow([r['id'], r['set'], r['size'], r['slot'], r['slotDetail'], m['overallRank'], m['sd04Status'],
                    r['chronology']['legacy'], r['chronology']['flat'], c24.get('key', ''), c24.get('robust', ''),
                    c24.get('net', ''), c24.get('dd', ''), m['chainLegacy']['net'], m['chainLegacy']['markedDd'],
                    '; '.join(r['missingEvidence']), r['rationale']])
    return buf.getvalue()


def run(repo, out, seed=None, write=True):
    rules = C.load_rules(repo)
    pins = C.verify_inputs(repo, rules)
    src = load_sources(repo, rules)
    if seed is not None:
        src = permute(src, seed)
    res = build(src, rules)
    freeze_rec = C.read_json(os.path.join(repo, C.FREEZE_RECORD))
    registry = res.pop('registry')
    registry_hash = C.content_hash(registry)
    content = {'schema': 'msd1-sd05-freeze/1', 'study': 'MSD1-SD05',
               'protocol': freeze_rec['protocol'], 'rules': freeze_rec['rules'], 'inputs': pins,
               'label': rules['label'], 'registryContentSha256': registry_hash, **res}
    h = C.content_hash(content)
    if write:
        os.makedirs(out, exist_ok=True)
        C.write_json(os.path.join(out, 'SD05_FREEZE.json'), {'contentSha256': h, **content})
        C.write_json(os.path.join(out, 'registry.json'), {'contentSha256': registry_hash, 'rows': registry})
        with open(os.path.join(out, 'SD05_FREEZE.csv'), 'w') as f:
            f.write(csv_text(content['freeze']))
    return h, content, registry


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--permute-seed', type=int)
    ap.add_argument('--no-write', action='store_true')
    a = ap.parse_args(argv)
    ok, why = C.disk_admit(C.disk_peak_gib())
    if not ok:
        print(f'disk admission refused: {why}', file=sys.stderr)
        return 77
    C.progress(0, 3, 'steps', 'select')
    try:
        h, content, _reg = run(a.repo, a.out, a.permute_seed, write=not a.no_write)
    except Shortfall as e:
        print(f'SHORTFALL (owner decision): {e}', file=sys.stderr)
        return 5
    except (C.Sd05Error, ValueError, OSError, KeyError) as e:
        print(f'INTEGRITY: {e!r}', file=sys.stderr)
        return 4
    C.progress(3, 3, 'steps', 'select')
    print(f'{{"contentSha256": "{h}", "sets": {len(content["freeze"])}}}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
