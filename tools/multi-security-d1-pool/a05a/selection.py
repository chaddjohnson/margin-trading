#!/usr/bin/env python3
"""MSD1-A05A selection and qualification REFERENCE (PROTOCOL.md 1.0.0 §8 with AMENDMENTS A1): a Python mirror of the
frozen TypeScript rules, used by the preparation runner's synthetic backend and its tests. The official campaign calls
the TypeScript functions themselves (src/multi-security-d1-pool-sd03/select.ts robustOrder, SD04 strata.ts, the
vg-d1-growth-joint quantile); this file never decides an official selection.

  quantile          linear interpolation on the sorted values (vg-d1-growth-joint/fitness.ts quantile)
  robust_stats      R = 1/2 P50 + 1/2 P10 of the selection draws; a failed draw counts at -C0 (C0 = $100,000)
  robust_order      SD03 robustOrder: band R >= R* - 2 % |R*| first, by selection P10 descending, the rest by R
                    descending; ties: selection p90 marked DD, centre banked DD (liq.), centre marked DD, centre
                    principal loss (liq.), active inputs, id, key (all ascending)
  confirm_list      the first 10 of the robust order over the composition's selection-ranked centres (all arms); the
                    plain arm's first centre is always listed (it replaces the 10th when absent)
  qualify           Q1-Q6 (re-40-25-25@1.0.0; unrounded P90/P10)
  primary           the first of the robust order RECOMPUTED over the QUALIFIED confirmed centres (SD04 strata.ts:
                    "SELECTION of a subset: the first of the robust order of its QUALIFIED P2 centres"); none = abstain
  arm_leader_supplement  (2026-12-19 §5, report-only) each arm's own-band leader absent from the pooled ten

Since the engineering completion (2026-12-19) the official job flow uses the TypeScript port
src/multi-security-d1-pool-a05a/select.ts; this file is the independent reference the sealing step recomputes with
(any disagreement blocks the seal).
"""
import math

C0 = 100000.0
BAND = 0.02
K_CONFIRM = 10
LIMITS = {'markedDd': 40000.0, 'principalLoss': 25000.0, 'bankedDd': 25000.0}


def quantile(sorted_vals, q):
    if not sorted_vals:
        return math.nan
    pos = (len(sorted_vals) - 1) * q
    lo, hi = math.floor(pos), math.ceil(pos)
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (pos - lo)


def robust_stats(draws):
    """draws: list of {'net', 'markedDd'} or None (failed). Failed draws count at -C0 net (and +C0 DD)."""
    nets = sorted(-C0 if d is None else float(d['net']) for d in draws)
    dds = sorted(C0 if d is None else float(d['markedDd']) for d in draws)
    p10, p50 = quantile(nets, 0.1), quantile(nets, 0.5)
    return {'p10': p10, 'p50': p50, 'robust': 0.5 * p50 + 0.5 * p10, 'p90Dd': quantile(dds, 0.9),
            'draws': len(draws), 'failed': sum(d is None for d in draws)}


def _cmp(a, b):
    return (a > b) - (a < b)


def _ties(a, b):
    for k in ('selP90Dd', 'centreBankedDd', 'centreMarkedDd', 'centrePrincipalLoss', 'activeInputs', 'id', 'key'):
        c = _cmp(a[k], b[k])
        if c:
            return c
    return 0


def robust_order(cs):
    if not cs:
        return []
    best = max(c['selR'] for c in cs)
    floor = best - BAND * abs(best)

    def key(a, b):
        ia, ib = a['selR'] >= floor, b['selR'] >= floor
        c = _cmp(0 if ia else 1, 0 if ib else 1)
        if c:
            return c
        c = _cmp(b['selP10'], a['selP10']) if (ia and ib) else _cmp(b['selR'], a['selR'])
        return c or _ties(a, b)

    import functools
    return sorted(cs, key=functools.cmp_to_key(key))


def confirm_list(cs, k=K_CONFIRM):
    order = robust_order(cs)
    out = order[:k]
    plain = [c for c in order if c['arm'] == 'plain']
    if plain and not any(c['arm'] == 'plain' for c in out):
        out = out[:k - 1] + [plain[0]]
    return out


class EvidenceError(ValueError):
    """Evidence that cannot be qualified at all (blocks the seal; review 2: a missing detailIdentity and 0 of 0
    funded books qualified)."""


def _count(x):
    return isinstance(x, int) and not isinstance(x, bool)


def qualify(c, conf):
    """conf: the centre's confirmation evidence: centre {net, markedDd, principalLoss, bankedDd}, detailIdentity,
    confirm {p90MarkedDd, p90PrincipalLoss, p90BankedDd, p10Net}, stress10 {net, pass}, fundedBooks, books.
    detailIdentity must be present (a bool); books ≥ 1 and 0 ≤ fundedBooks ≤ books — otherwise EvidenceError."""
    if not isinstance(conf.get('detailIdentity'), bool):
        raise EvidenceError(f'{c.get("id", "?")}: evidence without a detailIdentity verdict')
    if not _count(conf.get('books')) or conf['books'] < 1 or not _count(conf.get('fundedBooks')) \
            or not 0 <= conf['fundedBooks'] <= conf['books']:
        raise EvidenceError(f'{c.get("id", "?")}: books {conf.get("books")!r} / funded {conf.get("fundedBooks")!r}')
    ce, cf = conf['centre'], conf['confirm']
    q = {
        'Q1': ce['net'] > 0,
        'Q2': ce['markedDd'] <= LIMITS['markedDd'] and ce['principalLoss'] <= LIMITS['principalLoss'] and
        ce['bankedDd'] <= LIMITS['bankedDd'],
        'Q3': cf['p90MarkedDd'] <= LIMITS['markedDd'] and cf['p90PrincipalLoss'] <= LIMITS['principalLoss'] and
        cf['p90BankedDd'] <= LIMITS['bankedDd'],
        'Q4': cf['p10Net'] > 0,
        'Q5': conf['stress10']['net'] > 0 and conf['stress10']['pass'],
        'Q6': conf['fundedBooks'] == conf['books'],
    }
    return {'qualified': all(q.values()) and conf['detailIdentity'] is True, 'gates': q,
            'failed': [k for k, v in q.items() if not v]}


def primary(confirmed, verdicts):
    """confirmed: the confirmed centres; verdicts: id -> qualify() result. Returns (primary or None, qualified order)."""
    q = [c for c in confirmed if verdicts[c['id']]['qualified']]
    order = robust_order(q)
    return (order[0] if order else None), order


ARMS = ('seeded', 'unseeded', 'plain')


def arm_leader_supplement(pool, pooled_ids):
    """Brief 2026-12-19 §5 (report-only, segregated): each arm ranked within its own ten with its own band; its leader
    is listed for supplementary confirmation when absent from the pooled ten. The pooled list is never changed."""
    out = []
    for arm in ARMS:
        order = robust_order([c for c in pool if c['arm'] == arm])
        if order and order[0]['id'] not in pooled_ids:
            out.append(order[0])
    return out


def self_test():
    out = []

    def check(name, ok):
        out.append({'check': name, 'ok': bool(ok)})

    check('quantile linear interpolation', quantile([0, 10, 20, 30, 40], 0.1) == 4.0 and quantile([5], 0.5) == 5)
    st = robust_stats([{'net': 100, 'markedDd': 1}] * 9 + [None])
    check('failed draw counts at -C0', st['failed'] == 1 and st['p10'] == quantile(sorted([-C0] + [100] * 9), 0.1))

    def c(i, r, p10, arm='unseeded', dd=1.0, **kw):
        d = {'id': i, 'key': i, 'arm': arm, 'selR': r, 'selP10': p10, 'selP90Dd': dd, 'centreBankedDd': 0,
             'centreMarkedDd': 0, 'centrePrincipalLoss': 0, 'activeInputs': 5}
        d.update(kw)
        return d
    # band: best R 1000 → floor 980; b (990, P10 500) is in band and beats a (1000, P10 400) by P10
    o = [x['id'] for x in robust_order([c('a', 1000, 400), c('b', 990, 500), c('c', 970, 900)])]
    check('band members first by selection P10; outside by R', o == ['b', 'a', 'c'])
    # negative best R: floor = R* - 2 % |R*| (lower)
    o = [x['id'] for x in robust_order([c('a', -100, 1), c('b', -101.9, 5), c('c', -102.1, 9)])]
    check('negative R* uses |R*|', o == ['b', 'a', 'c'])
    o = [x['id'] for x in robust_order([c('b', 1, 1, dd=2), c('a', 1, 1, dd=2), c('z', 1, 1, dd=1)])]
    check('ties: p90 DD then id', o == ['z', 'a', 'b'])
    cs = [c(f's{i:02d}', 1000 - i, 100) for i in range(12)] + [c('p0', 10, 1, arm='plain')]
    lst = confirm_list(cs)
    check('plain arm protected in the confirmation list', len(lst) == 10 and lst[-1]['id'] == 'p0' and
          [x['id'] for x in lst[:9]] == [f's{i:02d}' for i in range(9)])
    good = {'centre': {'net': 5, 'markedDd': 1, 'principalLoss': 1, 'bankedDd': 1},
            'confirm': {'p90MarkedDd': 40000, 'p90PrincipalLoss': 25000, 'p90BankedDd': 25000, 'p10Net': 1},
            'stress10': {'net': 1, 'pass': True}, 'fundedBooks': 2, 'books': 2, 'detailIdentity': True}
    check('Q limits inclusive', qualify({}, good)['qualified'])

    def refused(conf):
        try:
            qualify({}, conf)
        except EvidenceError:
            return True
        return False
    # review 2 (amendment T4): a missing detailIdentity verdict and 0 of 0 funded books are refused, never qualified
    check('evidence without a detailIdentity verdict is refused',
          refused({k: v for k, v in good.items() if k != 'detailIdentity'}) and refused(dict(good, detailIdentity=None)))
    check('0 of 0 funded books is refused', refused(dict(good, fundedBooks=0, books=0)))
    bad = dict(good, confirm=dict(good['confirm'], p90BankedDd=25000.01))
    check('Q3 unrounded', qualify({}, bad)['failed'] == ['Q3'])
    bad = dict(good, fundedBooks=1)
    check('Q6 every book funded', qualify({}, bad)['failed'] == ['Q6'])
    # primary recomputes the band over the qualified set: x (R 1000, P10 10) fails; among y (985, P10 50) and
    # z (970, P10 900): over all three z is outside the band (floor 980) → y first; over the qualified {y, z} the band
    # floor is 965.3 → z wins on P10. SD04's rule (recompute) picks z.
    cs = [c('x', 1000, 10), c('y', 985, 50), c('z', 970, 900)]
    ver = {'x': {'qualified': False}, 'y': {'qualified': True}, 'z': {'qualified': True}}
    p, _ = primary(cs, ver)
    check('primary = robust order recomputed over the qualified (SD04)', p['id'] == 'z')
    check('abstention when none qualifies', primary(cs, {k: {'qualified': False} for k in ver})[0] is None)
    # arm leaders: the plain arm's own band picks p2 (P10 490) over p1 (R 500); the pooled ten keep p1
    pool = [c(f's{i}', 1000 - i, 800 - i, arm='seeded') for i in range(10)] + \
        [c('u', 900, 850), c('p1', 500, 400, arm='plain'), c('p2', 495, 490, arm='plain')]
    pooled = [x['id'] for x in confirm_list(pool)]
    sup = [x['id'] for x in arm_leader_supplement(pool, pooled)]
    check('arm leaders: within-arm band, supplementary only when absent from the pooled ten',
          sup == ['u', 'p2'] and pooled == [f's{i}' for i in range(9)] + ['p1'] and
          [x['id'] for x in confirm_list(pool)] == pooled)
    return out


if __name__ == '__main__':
    import json
    import sys
    r = self_test()
    print(json.dumps(r, indent=1))
    sys.exit(0 if all(x['ok'] for x in r) else 1)
