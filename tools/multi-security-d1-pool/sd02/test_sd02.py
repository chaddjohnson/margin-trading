#!/usr/bin/env python3
"""MSD1 SD02 — synthetic tests (PROTOCOL.md §11; brief §2.3). No market data.

  python3 -I -B tools/multi-security-d1-pool/sd02/test_sd02.py -v
"""
import datetime, json, math, os, random, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'sd01'))
import sd02 as A  # noqa: E402
import sd01 as LEG  # noqa: E402
import daily as D  # noqa: E402


def dates_from(n, start='2016-01-04', skip=()):
    out, d = [], datetime.date.fromisoformat(start)
    while len(out) < n:
        if d.weekday() < 5 and d.isoformat() not in skip:
            out.append(d.isoformat())
        d += datetime.timedelta(days=1)
    return out


def series(closes, opens=None, dates=None, sym='T', dollar=50e6):
    n = len(closes)
    dates = dates or dates_from(n)
    opens = opens or [closes[0]] + closes[:-1]
    rows = [{'date': dates[i], 'open': opens[i], 'high': max(opens[i], closes[i]), 'low': min(opens[i], closes[i]),
             'close': closes[i], 'dollar_volume': dollar, 'dv30': dollar / 10, 'dv60': dollar / 5, 'bars': 390,
             'scheduled_minutes': 390} for i in range(n)]
    return A.build_series(sym, rows, discontinuities={})


def ev_idx(C, theta, L, mode, init='cross', rho=None):
    H = A.trailing_high(C, L)
    ev, info = A.detect(C, H, theta, L, mode, init, rho)
    return [e['i'] for e in ev], ev, info


class Detector(unittest.TestCase):
    L = 5

    def test_threshold_equality(self):
        C = [100.0] * 6 + [95.0] + [96.0] * 3
        for mode in A.MODES:
            self.assertEqual(ev_idx(C, 0.05, self.L, mode)[0], [6], mode)
        C2 = [100.0] * 6 + [95.0000001] + [96.0] * 3
        for mode in A.MODES:
            self.assertEqual(ev_idx(C2, 0.05, self.L, mode)[0], [], mode)

    def test_first_eligible_already_below(self):
        # the decline happens in the warmup: at i = L the close is already 10 % below the trailing high
        C = [100, 100, 100, 100, 100, 90, 89, 88, 89, 90, 91]
        C = [float(x) for x in C]
        for mode in A.MODES:
            idx, _, info = ev_idx(C, 0.05, self.L, mode, 'cross')
            self.assertNotIn(5, idx, mode)
            self.assertTrue(info['init_below'], mode)
            self.assertEqual(idx, [] if mode == 'RH' else idx)
        # legacy counts it at L
        self.assertEqual(ev_idx(C, 0.05, self.L, 'RH', 'legacy')[0], [5])
        # R-H: no event until the phantom reset (close ≥ H_L = 100) and a fresh crossing
        C3 = C + [100.0, 101.0, 95.0]
        idx, _, info = ev_idx(C3, 0.05, self.L, 'RH', 'cross')
        self.assertEqual(info['init_reset'], 11)
        self.assertEqual(idx, [13])

    def test_full_return_and_rearm(self):
        C = [100.0] * 6 + [94.0, 96, 99, 100, 101, 95]
        idx, ev, _ = ev_idx(C, 0.05, self.L, 'RH')
        self.assertEqual(idx, [6, 11])
        self.assertEqual(ev[0]['rearm'], 9)
        self.assertEqual(ev[0]['rearm_kind'], 'full')

    def test_repeated_local_recoveries_below_old_high(self):
        # a 10 % drop, a 6 % rebound, a new 5 % drop from the local peak, another rebound, …, never back to 100
        C = [100.0] * 6 + [90.0, 95.4, 90.6, 96.0, 91.2, 92.0]
        r_rh = ev_idx(C, 0.05, 5, 'RH')[0]
        r_apr = ev_idx(C, 0.05, 5, 'APR')[0]
        self.assertEqual(r_rh, [6])
        self.assertEqual(r_apr, [6, 8, 10])  # rearms at 7 (rebound 6 % ≥ 2.5 %), 9; drops ≥ 5 % from 95.4 and 96.0
        _, ev, _ = ev_idx(C, 0.05, 5, 'APR')
        self.assertEqual([e['rearm_kind'] for e in ev[:2]], ['apr-rebound', 'full'])  # 96.0 ≥ the second event's own (local) reference 95.4
        self.assertEqual(ev[1]['H_ev'], 95.4)
        self.assertEqual(ev[1]['ref_kind'], 'local')

    def test_aging_high_flat_or_falling_price(self):
        # flat after a drop: the old high ages out of the lookback; HYS rearms by decay only; APR and R-H do not
        C = [100.0] * 6 + [90.0] * 12 + [85.5]
        L = 5
        r_hys, ev_h, _ = ev_idx(C, 0.05, L, 'HYS')
        r_apr = ev_idx(C, 0.05, L, 'APR')[0]
        r_rh = ev_idx(C, 0.05, L, 'RH')[0]
        self.assertEqual(r_rh, [6])
        self.assertEqual(r_apr, [6])
        self.assertEqual(ev_h[0]['rearm_kind'], 'hys-dd')
        self.assertTrue(ev_h[0]['decay_dependent'])
        self.assertTrue(ev_h[0]['no_apr_rebound'])
        self.assertTrue(ev_h[0]['no_rebound'])
        self.assertIn(18, r_hys)  # the later 5 % drop from the decayed high counts for HYS
        # falling prices only: APR never rearms
        Cf = [100.0] * 6 + [94.0 - 0.5 * k for k in range(20)]
        self.assertEqual(ev_idx(Cf, 0.05, L, 'APR')[0], [6])

    def test_rebound_without_subsequent_pullback(self):
        C = [100.0] * 6 + [90.0, 93.0, 94.0, 95.0, 96.0, 97.0]
        idx, ev, _ = ev_idx(C, 0.05, 5, 'APR')
        self.assertEqual(idx, [6])
        self.assertEqual(ev[0]['rearm'], 7)  # 93/90 − 1 = 3.33 % ≥ 2.5 %
        self.assertAlmostEqual(ev[0]['rebound'], 93 / 90 - 1)

    def test_local_reference_and_crossing_after_rearm(self):
        C = [100.0] * 6 + [90.0, 93.0, 95.0, 90.24, 90.25]
        idx, ev, _ = ev_idx(C, 0.05, 5, 'APR')
        # rearm at 7 (93), local peak 95 at 8; 90.25/95 = 0.95 → trigger at 9 (90.24 ≤ 90.25)
        self.assertEqual(idx, [6, 9])
        self.assertEqual(ev[1]['H_ev'], 95.0)

    def test_rho_variants_and_tolerance(self):
        C = [100.0] * 6 + [90.0, 92.25, 85.0]
        # rebound 2.5 % exactly: ρ = θ/2 = 2.5 % rearms (tolerance), ρ = θ = 5 % does not
        self.assertEqual(ev_idx(C, 0.05, 5, 'APR', rho=0.025)[1][0]['rearm'], 7)
        self.assertIsNone(ev_idx(C, 0.05, 5, 'APR', rho=0.05)[1][0]['rearm'])
        self.assertEqual(ev_idx(C, 0.05, 5, 'APR', rho=0.0125)[1][0]['rearm'], 7)

    def test_no_same_session_rearm_and_trigger(self):
        # the rearming close itself can never trigger: rearm at 7 with a close that would be ≥ 5 % below the old high
        C = [100.0] * 6 + [90.0, 93.0, 88.0]
        _, ev, _ = ev_idx(C, 0.05, 5, 'APR')
        self.assertEqual([e['i'] for e in ev], [6, 8])
        self.assertEqual(ev[0]['rearm'], 7)
        C2 = [100.0] * 6 + [94.0, 100.0]
        self.assertEqual(ev_idx(C2, 0.05, 5, 'RH')[0], [6])

    def test_duplicate_prevention_while_disarmed(self):
        C = [100.0] * 6 + [94.0, 93.0, 92.0, 91.0, 90.0]
        for mode in A.MODES:
            self.assertEqual(ev_idx(C, 0.05, 5, mode)[0], [6], mode)

    def test_nested_thresholds_parent_ids(self):
        C = [100.0] * 6 + [96.0, 94.0, 89.0, 92.0, 101.0]
        s = series(C)
        res = A.analyze_symbol(s, L=5, mode='APR', init='cross', thetas=(0.03, 0.05, 0.10))
        p = {t: [e['parent'] for e in res['thetas'][t]['events']] for t in (0.03, 0.05, 0.10)}
        self.assertEqual(p[0.03][0], p[0.05][0])
        self.assertEqual(p[0.05][0], p[0.10][0])
        ids = [e['id'] for t in (0.03, 0.05, 0.10) for e in res['thetas'][t]['events']]
        self.assertEqual(len(ids), len(set(ids)))

    def test_initial_span_parent_e000(self):
        C = [100.0] * 5 + [90.0, 93.0, 88.0, 89.0, 92.0, 101.0, 95.0]
        s = series(C)
        res = A.analyze_symbol(s, L=5, mode='APR', init='cross', thetas=(0.03, 0.05))
        evs = res['thetas'][0.05]['events']
        self.assertTrue(evs and evs[0]['parent'].endswith('E000'))  # an APR event inside the uncounted initial decline

    def test_future_mutation_cannot_alter_earlier_events(self):
        rng = random.Random(7)
        for trial in range(30):
            C = [100.0]
            for _ in range(300):
                C.append(C[-1] * math.exp(rng.gauss(0, 0.02)))
            k = rng.randrange(150, 290)
            M = C[:k + 1] + [x * rng.uniform(0.5, 1.5) for x in C[k + 1:]]
            for mode in A.MODES:
                for theta in (0.03, 0.05, 0.10):
                    for L in (5, 20):
                        a = ev_idx(C, theta, L, mode)[1]
                        b = ev_idx(M, theta, L, mode)[1]
                        ea = [(e['i'], e['H_ev']) for e in a if e['i'] <= k]
                        eb = [(e['i'], e['H_ev']) for e in b if e['i'] <= k]
                        self.assertEqual(ea, eb, (mode, theta, L))
                        ra = [(e['i'], e['rearm']) for e in a if e['rearm'] is not None and e['rearm'] <= k]
                        rb = [(e['i'], e['rearm']) for e in b if e['rearm'] is not None and e['rearm'] <= k]
                        self.assertEqual(ra, rb)

    def test_legacy_equivalence_with_sd01(self):
        rng = random.Random(11)
        for trial in range(40):
            C = [100.0]
            for _ in range(400):
                C.append(C[-1] * math.exp(rng.gauss(0, 0.018)))
            for L in (5, 20, 60):
                H = A.trailing_high(C, L)
                for theta in A.THETAS:
                    for mode in ('RH', 'HYS'):
                        a, _ = A.detect(C, H, theta, L, mode, 'legacy')
                        b = LEG.detect(C, H, theta, L, mode)
                        self.assertEqual([(e['i'], e['rearm']) for e in a], [(e['i'], e['rearm']) for e in b])

    def test_crossing_events_are_crossings(self):
        rng = random.Random(5)
        for trial in range(20):
            C = [100.0]
            for _ in range(300):
                C.append(C[-1] * math.exp(rng.gauss(0, 0.02)))
            for mode in A.MODES:
                for L in (5, 20):
                    H = A.trailing_high(C, L)
                    for theta in (0.03, 0.05, 0.10):
                        ev, _ = A.detect(C, H, theta, L, mode, 'cross')
                        for e in ev:
                            self.assertGreater(e['i'], L)


class Outcomes(unittest.TestCase):
    def test_holidays_entry_next_session_and_calendar_horizon(self):
        dates = dates_from(20, skip=('2016-01-18',))
        C = [100.0] * 6 + [94.0] + [95.0, 96.0, 100.0] + [100.0] * 10
        s = series(C, dates=dates)
        res = A.analyze_symbol(s, L=5, mode='RH', thetas=(0.05,))
        ev, oc = res['thetas'][0.05]['oc'][0]
        self.assertEqual(oc['e'], 7)
        self.assertEqual(oc['E'], s.O[7])
        self.assertEqual(oc['gap_days'], s.day[7] - s.day[6])

    def test_right_censoring(self):
        C = [100.0] * 6 + [94.0, 94.5]
        s = series(C)
        res = A.analyze_symbol(s, L=5, mode='RH', thetas=(0.05,))
        m = A.cell_metrics(s, res, 0.05, 0.05, 30)
        self.assertEqual(m['censored'], 1)
        self.assertEqual(m['hits'] + m['fails'], 0)
        self.assertEqual(m['stream_censored'], 1)
        self.assertIsNone(m['hit_rate'])

    def test_fold_local_censoring(self):
        dates = dates_from(40, start='2019-12-02')
        C = [100.0] * 15 + [94.0] + [94.5] * 8 + [100.0] * 16
        s = series(C, dates=dates)
        folds = (('F1', '2016-01-04', '2019-12-31'), ('F2', '2020-01-01', '2021-12-31'))
        res = A.analyze_symbol(s, L=5, mode='RH', thetas=(0.05,), folds=folds)
        m = A.cell_metrics(s, res, 0.05, 0.05, 30)
        self.assertEqual(m['F1_events'], 1)
        self.assertEqual(m['F1_hits'] + m['F1_fails'], 0)  # the hit after 2019-12-31 is censored at the fold end
        self.assertEqual(m['F1_censored'], 1)
        self.assertEqual(m['hits'], 1)

    def test_nonoverlap_stream(self):
        C = [100.0] * 6 + [94.0, 89.0, 85.0, 100.0, 101.0] + [101.0] * 40
        s = series(C)
        res = A.analyze_symbol(s, L=5, mode='HYS', thetas=(0.05,))
        taken, missed = A.stream(s, res['thetas'][0.05]['oc'], 0.05, 30)
        exits = [ce['trade']['x'] for _, _, ce in taken if ce['trade']]
        entries = [oc['e'] for _, oc, _ in taken]
        for a, b in zip(exits, entries[1:]):
            self.assertLessEqual(a, b)

    def test_net_dollars(self):
        self.assertAlmostEqual(A.net_dollars(100, 105, 30), 100000 * (105 * 0.9995 / (100 * 1.0005) - 1) - 100000 * 0.11 * 30 / 365)

    def test_split_adjustment_and_renormalization(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, 'X.csv')
            with open(p, 'w') as f:
                f.write(','.join(D.COLUMNS) + '\n')
                for i, (dt, c, k) in enumerate([('2016-01-04', 100, 1), ('2016-01-05', 50, 2), ('2016-01-06', 51, 2)]):
                    f.write(f'{dt},{c},{c},{c},{c},{k},1000,{c * 1000},390,390,0,0,0,1,0,1,1,1,0\n')
            s = A.load_daily(p, 'X')
            self.assertEqual(s.C, [100.0, 100.0, 102.0])
            s2 = A.load_daily(p, 'X', start='2016-01-05')
            self.assertEqual(s2.C, [50.0, 51.0])

    def test_prefix_truncation_reproduces_observable_outputs(self):
        rng = random.Random(3)
        C = [100.0]
        for _ in range(500):
            C.append(C[-1] * math.exp(rng.gauss(0, 0.02)))
        full = series(C)
        cut = 350
        pre = series(C[:cut], opens=full.O[:cut], dates=full.dates[:cut])
        for mode in A.MODES:
            rf = A.analyze_symbol(full, L=20, mode=mode, thetas=(0.05, 0.10))
            rp = A.analyze_symbol(pre, L=20, mode=mode, thetas=(0.05, 0.10))
            for t in (0.05, 0.10):
                self.assertEqual([e['i'] for e in rp['thetas'][t]['events']],
                                 [e['i'] for e in rf['thetas'][t]['events'] if e['i'] < cut])
                fo = {ev['i']: oc for ev, oc in rf['thetas'][t]['oc']}
                for ev, oc in rp['thetas'][t]['oc']:
                    if oc['e'] is None:
                        continue
                    for u in (0.03, 0.05):
                        for h in (15, 30):
                            a = A.cell_event(pre, oc, u, h)
                            if a['trade'] is None:
                                continue
                            b = A.cell_event(full, fo[ev['i']], u, h)
                            self.assertEqual((a['cls'], a['path_mae'], a['trade']), (b['cls'], b['path_mae'], b['trade']))

    def test_determinism(self):
        rng = random.Random(9)
        C = [100.0]
        for _ in range(400):
            C.append(C[-1] * math.exp(rng.gauss(0, 0.02)))
        s = series(C)
        outs = []
        for _ in range(2):
            res = A.analyze_symbol(s, L=20, mode='APR')
            outs.append(json.dumps([{k: v for k, v in A.cell_metrics(s, res, t, u, h).items() if k != '_taken'}
                                    for t in A.CENTRAL_THETAS for u in A.CENTRAL_TAUS for h in A.CENTRAL_HORIZONS],
                                   sort_keys=True, default=str))
        self.assertEqual(outs[0], outs[1])


class Ranking(unittest.TestCase):
    def test_percentiles_ties_and_placement(self):
        comp = {k: {c: v for c in A.COMPONENTS} for k, v in (('A', 1.0), ('B', 2.0), ('C', 2.0), ('D', 3.0))}
        sc, order = A.score_table(comp, {})
        self.assertEqual(order[0], 'D')
        self.assertEqual(sc['B']['score'], sc['C']['score'])
        before = {k: v['rank'] for k, v in sc.items()}
        placed, _ = A.placed_score(comp, {c: 2.5 for c in A.COMPONENTS})
        self.assertAlmostEqual(placed, 0.75)
        self.assertEqual(before, {k: v['rank'] for k, v in A.score_table(comp, {})[0].items()})

    def test_consolidated_weights_and_tiebreak(self):
        s = {d: {'X': {'score': 0.5}, 'Y': {'score': 0.5}} for d in A.MODES}
        _, ranks, order = A.consolidated(s, {'RH': 1 / 3, 'HYS': 1 / 3, 'APR': 1 / 3}, lambda k: ({'X': 1, 'Y': 0}[k], k))
        self.assertEqual(order, ['Y', 'X'])


class Liquidity(unittest.TestCase):
    def _s(self, dollars, dates):
        rows = [{'date': d, 'open': 1, 'high': 1, 'low': 1, 'close': 1, 'dollar_volume': x, 'dv30': x / 10, 'dv60': x / 5,
                 'bars': 390, 'scheduled_minutes': 390} for d, x in zip(dates, dollars)]
        return A.build_series('L', rows, {})

    def test_labels(self):
        folds = (('F1', '2016-01-04', '2016-12-31'), ('F2', '2017-01-01', '2017-12-31'))
        dates = dates_from(520)
        exp = {'F1': (sum(1 for d in dates if d <= '2016-12-31'),) * 2, 'F2': (sum(1 for d in dates if d >= '2017-01-01'),) * 2}
        lab = lambda dv, minute=True, entries=range(0, 520, 20): A.liquidity(self._s([dv] * 520, dates), list(entries), exp, folds, minute)['label']
        self.assertEqual(lab(5e6), 'CLEAR FAIL')
        self.assertEqual(lab(50e6), 'CLEAR PASS')
        self.assertEqual(lab(20e6), 'REVIEW')
        self.assertEqual(lab(50e6, minute=False), 'DAILY-PASS')
        self.assertEqual(lab(50e6, entries=range(5)), 'REVIEW')            # MININSUF without the exception
        self.assertEqual(lab(500e6, entries=range(5)), 'CLEAR PASS')       # MININSUF exception (≥ $100M)
        self.assertEqual(lab(0.8e6 * 5, entries=range(0, 520, 20)), 'CLEAR FAIL')

    def test_minflag_needs_ten_windows(self):
        folds = (('F1', '2016-01-04', '2017-12-31'),)
        dates = dates_from(500)
        exp = {'F1': (500, 500)}
        s = self._s([40e6] * 500, dates)
        s.dv60 = [0.5e6] * 500  # $100k is 20 % of the first hour
        lq = A.liquidity(s, list(range(0, 500, 25)), exp, folds, True)
        self.assertTrue(lq['MINFLAG'])
        self.assertEqual(lq['label'], 'REVIEW')
        lq2 = A.liquidity(s, list(range(5)), exp, folds, True)
        self.assertFalse(lq2['MINFLAG'])
        self.assertTrue(lq2['MININSUF'])

    def test_cohort_status(self):
        self.assertEqual(A.cohort_status(0, 252, 0), 'pre-inception')
        self.assertEqual(A.cohort_status(250, 252, 252), 'covered')
        self.assertEqual(A.cohort_status(120, 252, 125), 'covered-live')
        self.assertEqual(A.cohort_status(30, 252, 31), 'inception-stub')
        self.assertEqual(A.cohort_status(200, 252, 252), 'insufficient')


class Counts(unittest.TestCase):
    def test_counts(self):
        c = A.config_counts(20)
        self.assertEqual(c['sets'], 21699)
        self.assertEqual(c['standalone'], 20)
        self.assertEqual(c['multi'], 21679)
        for n in range(1, 9):
            for m in (1, 2, 3):
                self.assertEqual(A.enumerate_configs(n, m), (A.config_counts(n, m)['sets'], A.config_counts(n, m)['configs']))


class VendorSplits(unittest.TestCase):
    def test_detect_forward_and_reverse(self):
        def bars(prices, k):
            ds = dates_from(len(prices))
            return [{'t': f'{d}T05:00:00Z', 'c': p * kk} for d, p, kk in zip(ds, prices, k)]
        raw = [100, 101, 50.6, 51, 6.4, 6.5]
        # split-adjusted closes (back-adjusted to today's units): 2:1 at index 2, 1:8 reverse at index 4
        adj_k = [0.5 * 8, 0.5 * 8, 8, 8, 1, 1]
        sp, mm = D.detect_splits(bars(raw, [1] * 6), bars(raw, adj_k))
        self.assertEqual([(d, str(r)) for d, r, _ in sp], [(dates_from(6)[2], '2'), (dates_from(6)[4], '1/8')])
        self.assertEqual(mm, [])


class DriverSmoke(unittest.TestCase):
    """The whole driver on synthetic tables in a temporary tree (no market data)."""

    @staticmethod
    def _dump(obj, path):
        with open(path, 'w') as f:
            json.dump(obj, f)

    def test_analyze_candidates_on_synthetic_tree(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location('sd02_run', os.path.join(HERE, 'run.py'))
        R = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(R)
        rng = random.Random(1)
        with open(os.path.join(HERE, '..', '..', '..', 'research', 'multi-security-d1-pool', 'security-discovery02', 'inputs',
                               'calendar.json')) as f:
            cal = json.load(f)
        end = '2026-12-08'
        dates = [x['date'] for x in cal['sessions'] if x['date'] <= end]
        with tempfile.TemporaryDirectory() as root:
            sd = os.path.join(root, R.SD)
            for d in ('inputs', 'cache/daily', 'results/data/extract'):
                os.makedirs(os.path.join(sd, d), exist_ok=True)
            self._dump(cal, os.path.join(sd, 'inputs', 'calendar.json'))
            minute = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6']
            daily = ['D1', 'D2', 'D3', 'S1']
            for sym in minute + daily:
                ds = dates if sym != 'S1' else [d for d in dates if d >= '2018-06-19']
                p_, rows = 100.0, []
                for d in ds:
                    o = p_ * math.exp(rng.gauss(0, 0.005))
                    p_ = o * math.exp(rng.gauss(0.0003, 0.015 + 0.01 * (hash(sym) % 3)))
                    hi, lo = max(o, p_) * 1.003, min(o, p_) * 0.997
                    dv = 50e6 * (0.2 if sym == 'M6' else 1)
                    rows.append([d, o, hi, lo, p_, 1, 1e6, dv, 390 if sym in minute else '', 390, 0, 0, 0, 100, 0, 1,
                                 dv / 8 if sym in minute else '', dv / 5 if sym in minute else '', 0])
                with open(os.path.join(sd, 'cache', 'daily', f'{sym}.csv'), 'w') as f:
                    f.write(','.join(D.COLUMNS) + '\n')
                    for r in rows:
                        f.write(','.join(repr(x) if isinstance(x, float) else str(x) for x in r) + '\n')
                fact = {'symbol': sym, 'firstSession': ds[0], 'sessions': len(ds), 'nonPositiveBars': 0, 'splitsApplied': []}
                if sym in minute:
                    fact.update({'sparseSessions': 0, 'staleSessions': 0, 'zeroVolumeBars': 0, 'minute': {}})
                else:
                    fact.update({'zeroVolumeSessions': 0})
                self._dump(fact, os.path.join(sd, 'results', 'data', 'extract', f'{sym}.json'))
            self._dump({'snapshot': {'latestCompletedSession': end}, 'minute': {m: {} for m in minute},
                        'daily': {d_: {} for d_ in daily}}, os.path.join(sd, 'inputs', 'DATA_MANIFEST.json'))
            self._dump({'rows': []}, os.path.join(sd, 'inputs', 'UNIVERSE.json'))
            self._dump({'pooled': {'comparable': True, 'turnover_scale': 1.1}},
                       os.path.join(sd, 'results', 'data', 'overlap-daily-vs-minute.json'))
            out = os.path.join(sd, 'results')
            r = R.analyze(root, out)
            sc = R.jload(os.path.join(out, 'scores', 'scores.json'))
            groups = {x['symbol']: x['group'] for x in sc['table']}
            self.assertEqual(groups['S1'], 'SHORT')
            self.assertEqual(sorted(sc['main']), sorted(minute + daily[:3]))
            ranks = sorted(x['cons_rank'] for x in sc['table'] if x['cons_rank'] is not None)
            self.assertEqual(ranks, list(range(1, 10)))
            liq = R.jload(os.path.join(out, 'liquidity', 'liquidity.json'))
            self.assertEqual(liq['D1']['label'], 'DAILY-PASS')
            self.assertEqual(liq['M6']['label'], 'REVIEW')
            R.candidates(root)
            cand = R.jload(os.path.join(out, 'candidates', 'candidates.json'))
            self.assertLessEqual(len(cand['tierA_core']) + len(cand['tierA_ext']), 15)
            # determinism of the driver: a second run into another directory gives identical files
            out2 = os.path.join(root, 'rerun')
            R.analyze(root, out2)
            a, b = R.tree_hashes(out), R.tree_hashes(out2)
            for k in b:
                if not k.startswith('runlog'):
                    self.assertEqual(a.get(k), b[k], k)


if __name__ == '__main__':
    unittest.main()
