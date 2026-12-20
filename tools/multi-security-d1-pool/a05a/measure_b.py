#!/usr/bin/env python3
"""MSD1 A05A — supplementary risk measure B: banked (realized) drawdown on the liquidation basis with explicit
boundary economics (brief 2026-12-19 §5; ENGINEERING_RESOLUTIONS ER-15). Report-only, beside the sealed A04D measure,
which stays unchanged for historical comparability. No historical reclassification and no market replay: measure B
applies to FUTURE runs, which retain the boundary state, the paths and the prefix results for both bases.

Definitions (dollars; one chain of slices; every value relative to the chain's start):
  R(t)  banked realized equity: closed-lot P&L after costs, interest and authorized switch charges.
  L(t)  liquidation equity: R(t) + the unrealized value of the open lots at their liquidation marks.
  H(t)  the banked high-water mark: the running maximum of R only. An unrealized gain never raises H, at a boundary
        or anywhere else.
  DD_B  max over every evaluated point of H(t) − L(t) (≥ 0 by the flat start), rounded once at the end: first to
        1e-9 dollars (removes floating summation-order noise, so a half-cent tie cannot round differently in two
        correct implementations), then to cents half-up — rd(x) = floor(floor(x·1e9 + ½)/1e7 + ½)/100 in EXACT decimal
        arithmetic on x's shortest round-trip decimal (review 2: the binary formula rounded 1.005 to 1.00; now 1.01,
        2.675 → 2.68; measureB.ts uses the same decimal rule). The sealed A04D comparison keeps its own r2.
  Inputs are validated: every r and liq present and finite, charges finite and ≥ 0, and timestamps (where given)
  non-decreasing within and ACROSS slices (boundary, path, end).

Boundaries (the start of slice k ≥ 1; each slice record carries its kind, explicitly):
  carry        the same configuration continues with its open lots: nothing is realized, nothing is charged (a charge
               here is refused: an authorized switch cost belongs only to an actual switch).
  close-adopt  every open lot is closed at its liquidation mark (R := L, a real realization, which may raise H), then
               the authorized switch charge c ≥ 0 is applied exactly once (R −= c, L −= c); the next configuration
               starts flat.
  adopt-carry  a new configuration adopts the open lots without closing them: nothing is realized; the switch charge
               is applied exactly once (R −= c, L −= c).
  The boundary point itself is evaluated after its economics. The slice's path points are relative to the boundary
  state AFTER those economics: R = R_b + r, L = L_b + liq; its end point likewise.

A slice record: {"boundary": {"kind", "t", "charge"}, "path": [{"t", "liq", "r"}…], "end": {"t", "liq", "r"}}; the
first slice's kind is "start" (flat: R = L = 0, charge 0).

The independent check (EventLedger) never sees slices: it processes the raw chronological events of one account —
lot opens, marks, closes with costs, interest, and the adoption events — in a single pass, computing R and L from the
lots themselves. Recorder turns the same events into slice records with a separate per-slice account (relative to the
boundary, as an engine replaying a slice reports them). Their agreement, over the fixed cases and thousands of random
chains with every boundary kind, is the verification; it is not an independent recovery of any historical figure.

  python3 -I -B measure_b.py self-test [--vectors FILE]     (writes the cross-language vectors for measureB.ts)
"""
import argparse
import decimal
import json
import math
import os
import random
import sys

SCHEMA = 'msd1-a05a-measure-b/1'
KINDS = ('start', 'carry', 'close-adopt', 'adopt-carry')


def r2(x):
    """JavaScript Math.round(x * 100) / 100."""
    return math.floor(x * 100 + 0.5) / 100


class MeasureError(ValueError):
    pass


_CTX = decimal.Context(prec=80, rounding=decimal.ROUND_FLOOR)


def _floor_half(d, places):
    """floor(d · 10^places + ½) / 10^places, exactly (d a Decimal)."""
    q = decimal.Decimal(1).scaleb(-places)
    return (_CTX.divide(d, q) + decimal.Decimal('0.5')).to_integral_value(rounding=decimal.ROUND_FLOOR, context=_CTX) * q


def rd(x):
    """Measure B's rounding: nano-dollar snap, then cents half-up, in exact decimal arithmetic on the shortest
    round-trip decimal of x (measureB.ts implements the same rule with BigInt)."""
    if isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x):
        raise MeasureError(f'rd: not a finite number ({x!r})')
    d = decimal.Decimal(repr(float(x)))
    return float(_floor_half(_floor_half(d, 9), 2))


def _num(x, what):
    if isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x):
        raise MeasureError(f'{what}: missing or not a finite number ({x!r})')
    return x


class MeasureB:
    """Composition over slice records (the rule future runs apply; measureB.ts implements the same arithmetic)."""

    def __init__(self):
        self.R = self.L = self.H = self.DD = 0.0
        self.k = 0
        self.last_t = None  # the last timestamp seen, across slices
        self.prefix = []  # per slice: the boundary state and the running value (retained for future runs)

    def _t(self, t, where):
        if t is None:
            return
        if isinstance(t, bool) or not isinstance(t, (int, float, str)) or (isinstance(t, float) and not math.isfinite(t)):
            raise MeasureError(f'slice {self.k}: {where} timestamp {t!r} invalid')
        if self.last_t is not None:
            if type(t) is not type(self.last_t) and not (isinstance(t, (int, float)) and isinstance(self.last_t, (int, float))):
                raise MeasureError(f'slice {self.k}: {where} timestamp {t!r} of another type than {self.last_t!r}')
            if t < self.last_t:
                raise MeasureError(f'slice {self.k}: {where} timestamp {t!r} before {self.last_t!r} (out of order)')
        self.last_t = t

    def _point(self, R, L):
        if R > self.H:
            self.H = R
        d = self.H - L
        if d > self.DD:
            self.DD = d

    def slice(self, rec):
        b = rec['boundary']
        kind, c = b['kind'], b.get('charge', 0)
        if kind not in KINDS or (self.k == 0) != (kind == 'start'):
            raise MeasureError(f'slice {self.k}: boundary kind {kind!r} (the first slice is "start", later ones carry, '
                               'close-adopt or adopt-carry)')
        if isinstance(c, bool) or not isinstance(c, (int, float)) or not math.isfinite(c) or c < 0 or \
                (kind in ('start', 'carry') and c != 0):
            raise MeasureError(f'slice {self.k}: charge {c!r} at a {kind} boundary (charges only at an actual switch)')
        if not isinstance(rec.get('path'), list) or not isinstance(rec.get('end'), dict):
            raise MeasureError(f'slice {self.k}: path list and end point required')
        self._t(b.get('t'), 'boundary')
        for i, p in enumerate(rec['path']):
            _num(p.get('r'), f'slice {self.k} path {i} r')
            _num(p.get('liq'), f'slice {self.k} path {i} liq')
            self._t(p.get('t'), f'path {i}')
        _num(rec['end'].get('r'), f'slice {self.k} end r')
        _num(rec['end'].get('liq'), f'slice {self.k} end liq')
        self._t(rec['end'].get('t'), 'end')
        before = {'R': self.R, 'L': self.L, 'H': self.H}
        if kind == 'close-adopt':
            self.R = self.L
        self.R -= c
        self.L -= c
        self._point(self.R, self.L)
        Rb, Lb = self.R, self.L
        for p in rec['path']:
            self._point(Rb + p['r'], Lb + p['liq'])
        e = rec['end']
        self.R, self.L = Rb + e['r'], Lb + e['liq']
        self._point(self.R, self.L)
        self.prefix.append({'slice': self.k, 'kind': kind, 'charge': c, 'before': before,
                            'boundary': {'R': Rb, 'L': Lb, 'gap': Rb - Lb}, 'end': {'R': self.R, 'L': self.L},
                            'H': self.H, 'ddB': rd(self.DD)})
        self.k += 1
        return self

    def value(self):
        return rd(self.DD)


def compose(slices):
    m = MeasureB()
    for s in slices:
        m.slice(s)
    return m


def a04d_value(slices):
    """The sealed A04D rule on the same records (report-only comparison): every boundary banks the liquidation level."""
    off = h = dd = 0.0
    for s in slices:
        off -= s['boundary'].get('charge', 0)
        for p in s['path']:
            v = off + p['r']
            h = max(h, v)
            dd = max(dd, h - (off + p['liq']))
        off += s['end']['liq']
        h = max(h, off)
    return r2(dd)


# ------------------------------------------------------------------------------------------- the event ledger

class EventLedger:
    """One account, one pass over chronological events; never sees slices. Events:
      {"t", "kind": "open",   "lot", "qty", "price"}
      {"t", "kind": "mark",   "lot", "price"}                     liquidation mark of an open lot
      {"t", "kind": "close",  "lot", "price", "cost"}            realization at price, minus cost
      {"t", "kind": "cash",   "amount"}                          interest or fee (signed), realized
      {"t", "kind": "adopt",  "close": bool, "charge"}           a switch: close every open lot at its mark (when
                                                                 close), then the charge once
      {"t", "kind": "sample"}                                    an evaluation point without an economic change
    """

    def __init__(self):
        self.lots = {}  # lot -> [qty, entry, mark]
        self.realized = 0.0
        self.H = self.DD = 0.0

    def _L(self):
        return self.realized + sum(q * (m - e) for q, e, m in self.lots.values())

    def _eval(self):
        R, L = self.realized, self._L()
        self.H = max(self.H, R)
        self.DD = max(self.DD, self.H - L)

    def run(self, events):
        last = None
        for ev in events:
            if last is not None and ev['t'] < last:
                raise MeasureError('events out of order')
            last = ev['t']
            k = ev['kind']
            if k == 'open':
                if ev['lot'] in self.lots:
                    raise MeasureError(f'lot {ev["lot"]} opened twice')
                self.lots[ev['lot']] = [ev['qty'], ev['price'], ev['price']]
            elif k == 'mark':
                self.lots[ev['lot']][2] = ev['price']
            elif k == 'close':
                q, e, _ = self.lots.pop(ev['lot'])
                self.realized += q * (ev['price'] - e) - ev['cost']
            elif k == 'cash':
                self.realized += ev['amount']
            elif k == 'adopt':
                if ev['close']:
                    for lot in sorted(self.lots):
                        q, e, m = self.lots.pop(lot)
                        self.realized += q * (m - e)
                # the charge reduces the realized level; open lots (adopt-carry) keep their marks
                self.realized -= ev['charge']
            elif k != 'sample':
                raise MeasureError(f'unknown event {k}')
            self._eval()
        return rd(self.DD)


class Recorder:
    """Events → slice records, through a SEPARATE per-slice account relative to the boundary (as an engine replaying
    one slice reports it): carried lots enter at their boundary mark for the liquidation path and keep their entry
    for the realized path. Boundaries are the adopt events and explicit carry splits (`split` events)."""

    def slices(self, events):
        out, cur = [], None
        lots = {}  # lot -> [qty, entry, mark]

        def open_slice(kind, t, charge):
            base_l = {k: v[2] for k, v in lots.items()}  # the boundary marks
            return {'boundary': {'kind': kind, 't': t, 'charge': charge}, 'path': [], 'end': None,
                    '_base': base_l, '_r': 0.0, '_cl': 0.0}

        def rel(s):
            # liquidation change since the boundary: realized change + Σ open (mark − boundary mark or entry)
            ul = sum(q * (m - s['_base'].get(k, e)) for k, (q, e, m) in lots.items())
            return {'liq': s['_cl'] + ul, 'r': s['_r']}

        cur = open_slice('start', events[0]['t'] if events else 0, 0)
        for ev in events:
            k = ev['kind']
            if k in ('adopt', 'split'):
                cur['end'] = dict(rel(cur), t=ev['t'])
                out.append(cur)
                if k == 'adopt' and ev['close']:
                    lots.clear()  # closed at the boundary mark: the next slice starts flat
                    cur = open_slice('close-adopt', ev['t'], ev['charge'])
                elif k == 'adopt':
                    cur = open_slice('adopt-carry', ev['t'], ev['charge'])
                else:
                    cur = open_slice('carry', ev['t'], 0)
                continue
            if k == 'open':
                lots[ev['lot']] = [ev['qty'], ev['price'], ev['price']]
                cur['_base'][ev['lot']] = ev['price']
            elif k == 'mark':
                lots[ev['lot']][2] = ev['price']
            elif k == 'close':
                q, e, _ = lots.pop(ev['lot'])
                b = cur['_base'].pop(ev['lot'])
                pnl = q * (ev['price'] - e) - ev['cost']  # realized relative to the entry
                cur['_r'] += pnl
                # liquidation: the lot's contribution moves from (mark − base) to realized (price − base) − cost
                cur['_cl'] += q * (ev['price'] - b) - ev['cost']
            elif k == 'cash':
                cur['_r'] += ev['amount']
                cur['_cl'] += ev['amount']
            cur['path'].append(dict(rel(cur), t=ev['t']))
        cur['end'] = dict(rel(cur), t=events[-1]['t'] if events else 0)
        out.append(cur)
        return [{k: v for k, v in s.items() if not k.startswith('_')} for s in out]


def ledger_events(events):
    """The ledger's view: carry splits are not economic events."""
    return [e for e in events if e['kind'] != 'split']


# ------------------------------------------------------------------------------------------------ random chains

def random_chain(seed, n_events=60, p_boundary=0.08):
    rnd = random.Random(seed)
    ev, lots, t, nxt = [], {}, 0, 0
    price = {}
    for _ in range(n_events):
        t += rnd.choice((0, 1, 1, 2))  # equal timestamps occur
        x = rnd.random()
        if x < p_boundary:
            kind = rnd.choice(('split', 'adopt-close', 'adopt-carry'))
            if kind == 'split':
                ev.append({'t': t, 'kind': 'split'})
            else:
                c = round(rnd.choice((0, 0, 5, 12.34, 0.005)), 3)
                ev.append({'t': t, 'kind': 'adopt', 'close': kind == 'adopt-close', 'charge': c})
                if kind == 'adopt-close':
                    lots.clear()
            continue
        if x < 0.25 or not lots:
            lot = f'L{nxt}'
            nxt += 1
            p = round(rnd.uniform(20, 200), 2)
            lots[lot] = p
            price[lot] = p
            ev.append({'t': t, 'kind': 'open', 'lot': lot, 'qty': rnd.choice((1, 2, 5, 10)), 'price': p})
        elif x < 0.75:
            lot = rnd.choice(sorted(lots))
            price[lot] = round(max(0.01, price[lot] * (1 + rnd.gauss(0, 0.04))), 2)
            ev.append({'t': t, 'kind': 'mark', 'lot': lot, 'price': price[lot]})
        elif x < 0.92:
            lot = rnd.choice(sorted(lots))
            p = round(max(0.01, price[lot] * (1 + rnd.gauss(0, 0.01))), 2)
            ev.append({'t': t, 'kind': 'close', 'lot': lot, 'price': p, 'cost': round(rnd.uniform(0, 3), 2)})
            del lots[lot]
        else:
            ev.append({'t': t, 'kind': 'cash', 'amount': round(rnd.uniform(-4, 1), 2)})
    return ev


def check_chain(events):
    """(ledger value, composed value, A04D value, unrounded difference)."""
    led = EventLedger()
    v_led = led.run(ledger_events(events))
    sl = Recorder().slices(events)
    m = compose(sl)
    return v_led, m.value(), a04d_value(sl), abs(led.DD - m.DD), sl


# ---------------------------------------------------------------------------------------- the fixed examples

def example_split():
    """The review's closing example: one carried trade, liquidation +80, +60, +100, only the last mark realized; no
    sale, adoption, change or fee at the artificial boundary."""
    unsplit = [{'boundary': {'kind': 'start', 't': 0, 'charge': 0},
                'path': [{'t': 1, 'liq': 80, 'r': 0}, {'t': 2, 'liq': 60, 'r': 0}, {'t': 3, 'liq': 100, 'r': 100}],
                'end': {'t': 3, 'liq': 100, 'r': 100}}]
    split = [{'boundary': {'kind': 'start', 't': 0, 'charge': 0}, 'path': [{'t': 1, 'liq': 80, 'r': 0}],
              'end': {'t': 1, 'liq': 80, 'r': 0}},
             {'boundary': {'kind': 'carry', 't': 1, 'charge': 0},
              'path': [{'t': 2, 'liq': -20, 'r': 0}, {'t': 3, 'liq': 20, 'r': 100}], 'end': {'t': 3, 'liq': 20, 'r': 100}}]
    return unsplit, split


def regression_q00():
    unsplit, split = example_split()
    return {'split': compose(split).value(), 'unsplit': compose(unsplit).value(),
            'a04dSplit': a04d_value(split), 'a04dUnsplit': a04d_value(unsplit)}


def example_events():
    """The same example as raw events: buy 1 at 100; marks 180, 160; sold at 200 (cost 0)."""
    return [{'t': 0, 'kind': 'open', 'lot': 'A', 'qty': 1, 'price': 100},
            {'t': 1, 'kind': 'mark', 'lot': 'A', 'price': 180},
            {'t': 1, 'kind': 'split'},
            {'t': 2, 'kind': 'mark', 'lot': 'A', 'price': 160},
            {'t': 3, 'kind': 'close', 'lot': 'A', 'price': 200, 'cost': 0}]


def vectors(n=100):
    """Cross-language vectors: slice records and the expected value and prefix (measureB.ts must reproduce them)."""
    out = []
    unsplit, split = example_split()
    for name, sl in (('example-unsplit', unsplit), ('example-split', split)):
        m = compose(sl)
        out.append({'name': name, 'slices': sl, 'value': m.value(), 'prefix': [p['ddB'] for p in m.prefix]})
    for seed in range(n):
        sl = Recorder().slices(random_chain(seed))
        m = compose(sl)
        out.append({'name': f'random-{seed}', 'slices': sl, 'value': m.value(), 'dd': m.DD,
                    'prefix': [p['ddB'] for p in m.prefix]})
    return {'schema': SCHEMA + '-vectors', 'vectors': out}


def self_test(vec_path=None):
    res = []

    def check(name, ok, detail=''):
        res.append({'check': name, 'ok': bool(ok), 'detail': detail})

    q = regression_q00()
    check('closing example: split and unsplit banked drawdown both 0 (A04D on the same records: split > 0, the '
          'artificial boundary high-water mark)', q['split'] == 0 and q['unsplit'] == 0 and q['a04dSplit'] > 0
          and q['a04dUnsplit'] == 0, q)
    v = check_chain(example_events())
    check('closing example as raw events: ledger = composition = 0', v[0] == 0 and v[1] == 0, v[:3])
    worst = 0.0
    kinds = set()
    diff_a04d = 0
    for seed in range(3000):
        led, comp, a04d, d, sl = check_chain(random_chain(seed))
        worst = max(worst, d)
        kinds |= {s['boundary']['kind'] for s in sl}
        diff_a04d += led != a04d
        if led != comp:
            check(f'random chain {seed}', False, (led, comp))
            break
    check('3,000 random chains: composition = single-pass ledger (rounded)', all(r['ok'] for r in res), worst)
    check('unrounded agreement within 1e-9', worst < 1e-9, worst)
    check('every boundary kind exercised', kinds == set(KINDS), sorted(kinds))
    check('A04D differs from the ledger on some random chains (artificial boundary marks)', diff_a04d > 0, diff_a04d)
    if vec_path:
        with open(vec_path, 'w') as f:
            json.dump(vectors(), f, sort_keys=True, separators=(',', ':'))
            f.write('\n')
    print(json.dumps({'schema': SCHEMA, 'checks': res}, indent=1))
    return 0 if all(r['ok'] for r in res) else 1


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    x = sp.add_parser('self-test')
    x.add_argument('--vectors')
    a = ap.parse_args()
    return self_test(a.vectors)


if __name__ == '__main__':
    sys.exit(main())
