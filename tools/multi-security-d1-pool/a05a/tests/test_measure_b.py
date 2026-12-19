"""Measure B (brief 2026-12-19 §5) against the independent single-pass event ledger: the named cases — positive and
negative gaps, losing lots, no trade, empty final slices, actual switches and charges, multiple boundaries, flat
starts, rounding and timestamps — and the refusals. Every case is checked three ways: the ledger over raw events, the
composition over the recorder's slice records, and (where it differs) the sealed A04D rule for contrast."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.dont_write_bytecode = True
import measure_b as M  # noqa: E402


def O(t, lot, price, qty=1):
    return {'t': t, 'kind': 'open', 'lot': lot, 'qty': qty, 'price': price}


def K(t, lot, price):
    return {'t': t, 'kind': 'mark', 'lot': lot, 'price': price}


def C(t, lot, price, cost=0):
    return {'t': t, 'kind': 'close', 'lot': lot, 'price': price, 'cost': cost}


def SPLIT(t):
    return {'t': t, 'kind': 'split'}


def ADOPT(t, close, charge):
    return {'t': t, 'kind': 'adopt', 'close': close, 'charge': charge}


class MeasureBCases(unittest.TestCase):
    def same(self, events, want=None):
        led, comp, a04d, d, sl = M.check_chain(events)
        self.assertEqual(led, comp, (led, comp, sl))
        self.assertLess(d, 1e-9)
        if want is not None:
            self.assertEqual(comp, want)
        return comp, a04d, sl

    def test_closing_example_split_and_unsplit_zero(self):
        q = M.regression_q00()
        self.assertEqual((q['split'], q['unsplit']), (0, 0))
        ev = M.example_events()
        self.assertEqual(self.same(ev, 0)[0], 0)
        self.assertEqual(self.same([e for e in ev if e['kind'] != 'split'], 0)[0], 0)

    def test_negative_gap_carried_unrealized_gain(self):
        # boundary with an open gain (L > R: gap < 0); a later loss before the close
        ev = [O(0, 'A', 100), K(1, 'A', 150), SPLIT(1), K(2, 'A', 120), C(3, 'A', 130)]
        comp, a04d, sl = self.same(ev, 0)  # H only from realized: 30 at the close; L never below H before it
        self.assertLess(sl[1]['path'][0]['liq'], 0)
        self.assertGreater(a04d, 0, 'A04D banks the unrealized 50 at the boundary')

    def test_positive_gap_carried_unrealized_loss(self):
        # boundary with an open loss (L < R: gap > 0): the drawdown is the loss from the banked level 0
        ev = [O(0, 'A', 100), K(1, 'A', 70), SPLIT(1), K(2, 'A', 60), C(3, 'A', 90)]
        self.same(ev, 40)

    def test_losing_lots_after_a_banked_gain(self):
        ev = [O(0, 'A', 100), C(1, 'A', 150, 1), O(2, 'B', 100, 2), SPLIT(2), K(3, 'B', 80), C(4, 'B', 85, 1)]
        self.same(ev, 40)  # H = 49 (banked); L at the mark 49 − 40 = 9 → 40; the close banks 18 → 31; max 40

    def test_no_trade_and_empty_final_slice(self):
        self.same([{'t': 0, 'kind': 'sample'}, SPLIT(1), SPLIT(2)], 0)
        ev = [O(0, 'A', 100), C(1, 'A', 90), SPLIT(5)]
        comp, a04d, sl = self.same(ev, 10)
        self.assertEqual(sl[-1]['path'], [])

    def test_actual_switch_close_adopt_charges_once(self):
        # an open gain realized by the close at the switch (a real high-water mark), the charge once; the boundary's
        # economics are atomic (evaluated after both): H = 30 − 5 = 25, then the new lot's mark: L = 15 → 10
        ev = [O(0, 'A', 100), K(1, 'A', 130), ADOPT(1, True, 5), O(2, 'B', 50), K(3, 'B', 40)]
        comp, a04d, sl = self.same(ev, 10)
        self.assertEqual(sl[1]['boundary'], {'kind': 'close-adopt', 't': 1, 'charge': 5})

    def test_adopt_carry_charge_without_realization(self):
        ev = [O(0, 'A', 100), K(1, 'A', 130), ADOPT(1, False, 5), K(2, 'A', 110), C(3, 'A', 120)]
        self.same(ev, 0)  # no realization at the switch: H stays 0 until the close (R = 15)
        ev2 = [O(0, 'A', 100), K(1, 'A', 90), ADOPT(1, False, 5), K(2, 'A', 80)]
        self.same(ev2, 25)  # 20 unrealized loss + the 5 charge

    def test_multiple_boundaries_any_split_is_invariant(self):
        base = [O(0, 'A', 100), K(1, 'A', 120), K(2, 'A', 90), O(3, 'B', 50, 3), K(4, 'A', 140), K(5, 'B', 40),
                C(6, 'A', 135, 2), K(7, 'B', 60), C(8, 'B', 58, 1)]
        want = self.same(base)[0]
        for cut in range(1, 9):
            for cut2 in range(cut, 9):
                ev = [e for e in base if e['t'] < cut] + [SPLIT(cut)] + \
                    [e for e in base if cut <= e['t'] < cut2] + [SPLIT(cut2)] + [e for e in base if e['t'] >= cut2]
                self.assertEqual(self.same(ev)[0], want, (cut, cut2))

    def test_flat_start_and_first_kind(self):
        m = M.MeasureB()
        with self.assertRaises(M.MeasureError):
            m.slice({'boundary': {'kind': 'carry', 't': 0, 'charge': 0}, 'path': [], 'end': {'liq': 0, 'r': 0}})
        with self.assertRaises(M.MeasureError):
            M.compose([{'boundary': {'kind': 'start', 't': 0, 'charge': 0}, 'path': [], 'end': {'liq': 0, 'r': 0}},
                       {'boundary': {'kind': 'start', 't': 1, 'charge': 0}, 'path': [], 'end': {'liq': 0, 'r': 0}}])

    def test_charge_only_at_an_actual_switch(self):
        with self.assertRaises(M.MeasureError):
            M.compose([{'boundary': {'kind': 'start', 't': 0, 'charge': 0}, 'path': [], 'end': {'liq': 0, 'r': 0}},
                       {'boundary': {'kind': 'carry', 't': 1, 'charge': 3}, 'path': [], 'end': {'liq': 0, 'r': 0}}])
        with self.assertRaises(M.MeasureError):
            M.compose([{'boundary': {'kind': 'start', 't': 0, 'charge': 0}, 'path': [], 'end': {'liq': 0, 'r': 0}},
                       {'boundary': {'kind': 'close-adopt', 't': 1, 'charge': -1}, 'path': [],
                        'end': {'liq': 0, 'r': 0}}])

    def test_rounding_half_cent_and_sub_cent(self):
        ev = [O(0, 'A', 100), K(1, 'A', 99.995), ADOPT(2, False, 0.005)]
        self.same(ev, 0.01)  # 0.005 + 0.005 = 0.01 exactly after the nano snap
        ev = [O(0, 'A', 100), ADOPT(1, True, 0.005)]
        self.same(ev, 0.01)  # a half cent rounds up, identically on both paths
        self.assertEqual(M.rd(0.004999999999), 0.01)  # 1e-12 below the tie: noise, snapped to the half cent
        self.assertEqual(M.rd(0.0049999), 0.0)  # 1e-7 below: a real sub-cent value, rounded down
        self.assertEqual(M.rd(180.33499999999998), 180.34)  # float noise below a nano-dollar never flips a cent

    def test_timestamps_equal_and_out_of_order(self):
        ev = [O(0, 'A', 100), K(1, 'A', 110), SPLIT(1), K(1, 'A', 95), C(1, 'A', 96)]
        self.same(ev, 5)  # the mark at the boundary's timestamp counts in the next slice: L = −5
        with self.assertRaises(M.MeasureError):
            M.EventLedger().run([O(2, 'A', 1), K(1, 'A', 2)])
        with self.assertRaises(M.MeasureError):
            M.compose([{'boundary': {'kind': 'start', 't': 5, 'charge': 0},
                        'path': [{'t': 7, 'liq': 1, 'r': 0}, {'t': 6, 'liq': 1, 'r': 0}], 'end': {'liq': 0, 'r': 0}}])

    def test_prefix_retained_per_slice(self):
        ev = [O(0, 'A', 100), K(1, 'A', 80), SPLIT(1), K(2, 'A', 120), ADOPT(3, True, 2), O(4, 'B', 10), K(5, 'B', 5)]
        sl = M.Recorder().slices(ev)
        m = M.compose(sl)
        self.assertEqual([p['ddB'] for p in m.prefix], [20, 20, 20])
        self.assertEqual(m.prefix[2]['before']['H'], 0)  # nothing realized before the close at the switch
        self.assertEqual(m.prefix[2]['boundary']['R'], 18)  # 20 realized by the close, minus the charge once
        self.assertEqual(m.prefix[1]['boundary']['gap'], 20)  # R − L at the carry boundary: an open loss of 20

    def test_random_chains(self):
        for seed in range(10_000, 11_000):
            self.same(M.random_chain(seed, n_events=120, p_boundary=0.12))


if __name__ == '__main__':
    unittest.main()
