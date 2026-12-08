#!/usr/bin/env python3
"""MSD1 SD01 — synthetic tests of the analysis library (no market data).
   python3 -I -m unittest discover -s tools/multi-security-d1-pool/sd01 -p 'test_*.py' -v
"""
import csv, datetime, math, os, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sd01  # noqa: E402


def business_days(start, n, holidays=()):
    d = datetime.date.fromisoformat(start)
    out = []
    while len(out) < n:
        if d.weekday() < 5 and d.isoformat() not in holidays:
            out.append(d.isoformat())
        d += datetime.timedelta(days=1)
    return out


def mk(closes, opens=None, start='2016-01-04', holidays=(), symbol='SYN', dates=None, dollars=None, dv60=None):
    dates = dates or business_days(start, len(closes), holidays)
    rows = []
    for i, c in enumerate(closes):
        o = opens[i] if opens else (closes[i - 1] if i else c)
        rows.append({'date': dates[i], 'open': o, 'high': max(o, c), 'low': min(o, c), 'close': c,
                     'dollar_volume': dollars[i] if dollars else 1e8, 'dv30': 1e7, 'dv60': dv60[i] if dv60 else 2e7,
                     'bars': 390, 'scheduled_minutes': 390})
    return sd01.build_series(symbol, rows, discontinuities={})


class Detector(unittest.TestCase):
    def test_threshold_equality_is_inclusive(self):
        s = mk([100, 100, 100, 95, 95])
        H = sd01.trailing_high(s.C, 3)
        self.assertEqual([e['i'] for e in sd01.detect(s.C, H, 0.05, 3)], [3])
        s2 = mk([100, 100, 100, 95.01, 95.01])
        self.assertEqual(sd01.detect(s2.C, sd01.trailing_high(s2.C, 3), 0.05, 3), [])

    def test_warmup_counts_no_event(self):
        s = mk([100, 90, 80, 80, 80])
        H = sd01.trailing_high(s.C, 3)
        self.assertIsNone(H[2])
        ev = sd01.detect(s.C, H, 0.10, 3)
        self.assertTrue(all(e['i'] >= 3 for e in ev))

    def test_trailing_high_uses_previous_closes_only(self):
        C = [1, 5, 3, 2, 4, 1, 1, 1]
        H = sd01.trailing_high(C, 3)
        for i in range(3, len(C)):
            self.assertEqual(H[i], max(C[i - 3:i]))

    def test_nested_triggers_share_one_episode(self):
        s = mk([100, 100, 100, 96, 94, 89, 101, 100, 100, 97, 97])
        res = sd01.analyze_symbol(s, L=3, thetas=(0.03, 0.05, 0.075, 0.10))
        ep = {t: [(e['i'], e['episode']) for e in res['thetas'][t]['events']] for t in res['thetas']}
        self.assertEqual(ep[0.03], [(3, 'SYN-L3-E001'), (9, 'SYN-L3-E002')])
        self.assertEqual(ep[0.05], [(4, 'SYN-L3-E001')])
        self.assertEqual(ep[0.075], [(5, 'SYN-L3-E001')])
        self.assertEqual(ep[0.10], [(5, 'SYN-L3-E001')])
        m = sd01.cell_metrics(s, res, 0.03, 0.05, 30)
        self.assertEqual(m['unique_episodes'], 2)

    def test_rearm_primary_vs_hysteresis(self):
        C = [100, 100, 100, 90, 92, 93, 94, 83, 83, 83]
        s = mk(C)
        H = sd01.trailing_high(s.C, 3)
        self.assertEqual([e['i'] for e in sd01.detect(s.C, H, 0.10, 3, 'RH')], [3])
        self.assertEqual([e['i'] for e in sd01.detect(s.C, H, 0.10, 3, 'HYS')], [3, 7])

    def test_no_repeated_entries_while_breached(self):
        s = mk([100, 100, 100] + [80] * 30)
        self.assertEqual(len(sd01.detect(s.C, sd01.trailing_high(s.C, 3), 0.10, 3)), 1)

    def test_every_event_has_an_episode_on_a_rough_path(self):
        C = [100 * (1 + 0.08 * math.sin(i / 3.7) + 0.05 * math.sin(i / 1.3) + 0.001 * i) for i in range(600)]
        s = mk(C)
        for rearm in ('RH', 'HYS'):
            res = sd01.analyze_symbol(s, L=20, rearm=rearm)
            for t in res['thetas'].values():
                for e in t['events']:
                    self.assertTrue(e['episode'].startswith('SYN-L20-E'))


def stream_series():
    C = [100, 100, 100, 96, 97, 100, 100, 96] + [98] * 12 + [100, 100, 100, 100, 96] + [98] * 6
    return mk(C)


class Outcomes(unittest.TestCase):
    def test_stream_nonoverlap_fail_censor_and_arithmetic(self):
        s = stream_series()
        self.assertEqual(s.dates[25], '2016-02-08')
        res = sd01.analyze_symbol(s, L=3, thetas=(0.03,))
        self.assertEqual([e['i'] for e in res['thetas'][0.03]['events']], [3, 7, 24])
        m = sd01.cell_metrics(s, res, 0.03, 0.15, 30)
        self.assertEqual((m['hits'], m['fails'], m['censored']), (0, 2, 1))
        self.assertEqual(m['hit_rate'], 0.0)
        self.assertEqual((m['stream_taken'], m['stream_complete'], m['stream_censored'], m['stream_missed']), (2, 1, 1, 1))
        shares = 100000 / (96 * 1.0005)
        expected = shares * 96 * 0.9995 - 100000 - 100000 * 0.11 * 31 / 365
        self.assertAlmostEqual(m['stream_net'], expected, places=8)
        self.assertEqual(m['stream_days'], 31)
        self.assertAlmostEqual(m['stream_net_per_day'], expected / 31, places=10)

    def test_target_hit_on_close_and_next_open_exit(self):
        # entry at 96 (open of i=4), target 5 % = 100.8; the close of i=5 reaches 101 → exit at the open of i=6
        C = [100, 100, 100, 96, 97, 101, 99, 99, 99]
        O = [100, 100, 100, 99, 96, 97, 100.5, 99, 99]
        s = mk(C, opens=O)
        res = sd01.analyze_symbol(s, L=3, thetas=(0.03,))
        oc = res['thetas'][0.03]['oc'][0][1]
        self.assertEqual((oc['e'], oc['E']), (4, 96))
        ce = sd01.cell_event(s, oc, 0.05, 5)
        self.assertEqual((ce['cls'], ce['hit_sessions'], ce['trade']['x'], ce['trade']['X']), ('hit', 1, 6, 100.5))
        self.assertEqual(ce['hit_days'], 3)  # Fri 2016-01-08 → Mon 2016-01-11
        self.assertAlmostEqual(ce['trade']['net'], sd01.net_dollars(96, 100.5, 4), places=10)
        # a target touched only intraday is a diagnostic, never a hit
        s2 = mk([100, 100, 100, 96, 97, 99, 99, 99, 99], opens=[100, 100, 100, 99, 96, 97, 99, 99, 99])
        s2.Hi[5] = 102.0
        oc2 = sd01.analyze_symbol(s2, L=3, thetas=(0.03,))['thetas'][0.03]['oc'][0][1]
        ce2 = sd01.cell_event(s2, oc2, 0.05, 5)
        self.assertEqual(ce2['cls'], 'fail')
        self.assertTrue(ce2['touch_by'])

    def test_horizon_across_holiday_and_next_available_open(self):
        hol = ('2016-01-18',)  # Martin Luther King Jr. Day
        C = [100, 100, 100, 96, 97, 97, 97, 97, 97, 97, 97]
        s = mk(C, holidays=hol)
        self.assertEqual(s.dates[3:8], ['2016-01-07', '2016-01-08', '2016-01-11', '2016-01-12', '2016-01-13'])
        res = sd01.analyze_symbol(s, L=3, thetas=(0.03,))
        oc = res['thetas'][0.03]['oc'][0][1]
        # entry 2016-01-08; h = 10 → D_h = 2016-01-18 (holiday): last session ≤ D_h is 2016-01-15; exit open 2016-01-19
        ce = sd01.cell_event(s, oc, 0.15, 10)
        self.assertEqual(s.dates[ce['kstar']], '2016-01-15')
        self.assertEqual(s.dates[ce['trade']['x']], '2016-01-19')
        self.assertEqual(ce['trade']['days'], 11)

    def test_right_censoring_and_hit_on_last_session(self):
        C = [100, 100, 100, 96, 97, 102]
        s = mk(C, opens=[100, 100, 100, 99, 96, 97])
        oc = sd01.analyze_symbol(s, L=3, thetas=(0.03,))['thetas'][0.03]['oc'][0][1]
        ce = sd01.cell_event(s, oc, 0.05, 30)
        self.assertEqual(ce['cls'], 'hit')           # the hit is observed inside the window
        self.assertIsNone(ce['trade'])               # but its exit open would be after the window: censored
        ce2 = sd01.cell_event(s, oc, 0.10, 30)
        self.assertEqual(ce2['cls'], 'censored')     # not hit and D_h after the window end: never a failure
        s3 = mk([100, 100, 100, 96])
        oc3 = sd01.analyze_symbol(s3, L=3, thetas=(0.03,))['thetas'][0.03]['oc'][0][1]
        self.assertIsNone(oc3['e'])                  # a trigger on the last session has no entry

    def test_missing_session_is_not_interpolated(self):
        dates = business_days('2016-01-04', 12)
        del dates[5]  # 2016-01-11 missing for this symbol
        C = [100, 100, 100, 100, 96, 97, 97, 97, 97, 97, 97]
        s = mk(C, dates=dates)
        self.assertNotIn('2016-01-11', s.dates)
        oc = sd01.analyze_symbol(s, L=3, thetas=(0.03,))['thetas'][0.03]['oc'][0][1]
        self.assertEqual((s.dates[oc['i']], s.dates[oc['e']], oc['gap_days']), ('2016-01-08', '2016-01-12', 4))

    def test_interest_and_cost_arithmetic(self):
        shares = 100000 / (100 * 1.0005)
        self.assertAlmostEqual(sd01.net_dollars(100, 110, 73), shares * 110 * 0.9995 - 100000 - 2200, places=8)
        self.assertAlmostEqual(sd01.net_dollars(50, 50, 0), shares * 100 * 0.9995 - 100000, places=8)
        self.assertLess(sd01.net_dollars(50, 50, 365), -11000)

    def test_kaplan_meier_with_censoring(self):
        # three events: hit at 2 days, censored at 3 days, hit at 5 days → S(2)=2/3, S(5)=0
        s = mk([1] * 10)
        fake = []
        for e, j in ((0, 2), (1, None), (2, 7)):
            fake.append(({}, {'e': e, 'hit': {0.05: j}}))
        s.day = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        s.day[-1] = 4  # window end: censoring time of the second event = 4 − 1 = 3
        s.day = [0, 1, 2, 3, 4, 5, 6, 7, 8, 4]
        curve = sd01.km([(a, b) for a, b in fake], s, 0.05)
        self.assertAlmostEqual(sd01.km_at(curve, 2), 1 / 3)
        self.assertAlmostEqual(sd01.km_at(curve, 5), 1.0)
        self.assertEqual(sd01.km_median(curve), 5)


class Adjustment(unittest.TestCase):
    def test_split_factor_applied_causally_and_no_false_pullback(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, 'X.csv')
            dates = business_days('2016-01-04', 10)
            with open(p, 'w', newline='') as f:
                w = csv.writer(f)
                w.writerow(['date', 'open', 'high', 'low', 'close', 'split_factor', 'dollar_volume', 'dv30', 'dv60', 'bars',
                            'scheduled_minutes'])
                for i, dt in enumerate(dates):
                    raw, k = (100, 1) if i < 5 else (50, 2)  # a 2-for-1 split effective on session 5
                    w.writerow([dt, raw, raw, raw, raw, k, 1e8, 1e7, 2e7, 390, 390])
            s = sd01.load_daily(p, 'X', discontinuities={})
            self.assertEqual(s.C, [100.0] * 10)
            self.assertEqual(sd01.detect(s.C, sd01.trailing_high(s.C, 3), 0.03, 3), [])

    def test_frozen_discontinuity_normalization(self):
        dates = business_days('2016-09-12', 8)
        self.assertEqual(dates[5], '2016-09-19')
        rows = []
        for i, dt in enumerate(dates):
            px = 24.0 if i < 5 else 19.7
            rows.append({'date': dt, 'open': px, 'high': px, 'low': px, 'close': px})
        s = sd01.build_series('XLF', rows)
        self.assertAlmostEqual(s.C[5], 24.0)
        self.assertEqual(s.disc[0]['date'], '2016-09-19')
        self.assertEqual(sd01.detect(s.C, sd01.trailing_high(s.C, 3), 0.03, 3), [])
        self.assertEqual(sd01.build_series('XLK', rows).C[5], 19.7)  # only the frozen list is normalized

    def test_quality_checks(self):
        s = mk([100, 100, 40, 40], opens=[100, 100, 40, 40])
        self.assertEqual([g['date'] for g in sd01.unexplained_split_gaps(s)], [s.dates[2]])
        self.assertEqual(len(sd01.overnight_moves(s)), 1)


class Liquidity(unittest.TestCase):
    def _series(self, med_by_fold, p10_low=False, dv60=2e7):
        dates = business_days('2016-01-04', 2350)
        dates = [d for d in dates if d <= '2024-12-31']
        dollars = []
        for i, d in enumerate(dates):
            f = sd01.fold_of(d)
            base = med_by_fold[f]
            dollars.append(base if (i % 5 if p10_low else i % 10) else (base * 0.1 if p10_low else base * 0.5))
        s = mk([100.0] * len(dates), dates=dates, dollars=dollars, dv60=[dv60] * len(dates))
        exp = {f: sum(1 for d in dates if sd01.fold_of(d) == f) for f, _, _ in sd01.FOLDS}
        return s, exp

    def test_labels(self):
        s, exp = self._series({'F1': 40e6, 'F2': 40e6, 'F3': 40e6, 'F4': 40e6})
        entries = list(range(100, 2000, 50))
        self.assertEqual(sd01.liquidity(s, entries, exp)['label'], 'CLEAR PASS')
        s, exp = self._series({'F1': 25e6, 'F2': 40e6, 'F3': 40e6, 'F4': 40e6})
        self.assertEqual(sd01.liquidity(s, entries, exp)['label'], 'REVIEW')
        s, exp = self._series({'F1': 8e6, 'F2': 40e6, 'F3': 40e6, 'F4': 40e6})
        self.assertEqual(sd01.liquidity(s, entries, exp)['label'], 'CLEAR FAIL')
        s, exp = self._series({'F1': 40e6, 'F2': 40e6, 'F3': 40e6, 'F4': 40e6}, p10_low=True)
        lq = sd01.liquidity(s, entries, exp)
        self.assertFalse(lq['primary_rule'])
        self.assertEqual(lq['label'], 'REVIEW')
        s, exp = self._series({'F1': 40e6, 'F2': 40e6, 'F3': 40e6, 'F4': 40e6}, dv60=5e5)  # $100k = 20 % of the window
        lq = sd01.liquidity(s, entries, exp)
        self.assertTrue(lq['MINFLAG'])
        self.assertEqual(lq['label'], 'REVIEW')
        lq = sd01.liquidity(s, entries[:5], exp)
        self.assertTrue(lq['MININSUF'])


class Ranking(unittest.TestCase):
    def test_percentile_ties_and_unavailable(self):
        p = sd01.percentiles({'A': 1.0, 'B': 2.0, 'C': 2.0, 'D': 3.0, 'E': None})
        self.assertEqual(p['A'], 0.0)
        self.assertEqual(p['B'], p['C'])
        self.assertAlmostEqual(p['B'], 0.5)
        self.assertEqual(p['D'], 1.0)
        self.assertIsNone(p['E'])
        self.assertEqual(sd01.percentiles({'A': 3.0, 'B': 1.0}, higher_better=False)['B'], 1.0)

    def test_score_ties_broken_by_c3_then_episodes_then_ticker(self):
        comp = {k: {c: 1.0 for c in sd01.COMPONENTS} for k in ('B', 'A', 'C', 'D')}
        comp['C']['C3'] = 1.0
        out, order = sd01.score_table(comp, {'A': 5, 'B': 9, 'C': 5, 'D': 5})
        self.assertEqual(order, ['B', 'A', 'C', 'D'])
        comp['D']['C1'] = None  # unavailable → percentile 0 (pessimistic)
        out, order = sd01.score_table(comp, {'A': 5, 'B': 9, 'C': 5, 'D': 5})
        self.assertEqual(order[-1], 'D')
        self.assertLess(out['D']['score'], out['A']['score'])
        out2, _ = sd01.score_table(comp, {}, available_only=True)
        self.assertEqual(out2['D']['score'], out2['A']['score'])

    def test_components_need_half_the_cells(self):
        cells = [{c: (1.0 if i < 18 else None) for c in sd01.COMPONENTS} | {'cond_median_hit_days': 3} for i in range(36)]
        self.assertEqual(sd01.components(cells)['C2'], 1.0)
        cells[0]['C2'] = None
        self.assertIsNone(sd01.components(cells)['C2'])


class Causality(unittest.TestCase):
    def test_future_mutation_leaves_earlier_decisions_and_completed_outcomes_unchanged(self):
        base = [100 * (1 + 0.1 * math.sin(i / 5.0) + 0.04 * math.sin(i / 1.7)) for i in range(800)]
        cut = 500
        mutated = base[:cut] + [x * (0.5 + 0.9 * abs(math.sin(i))) for i, x in enumerate(base[cut:])]
        a, b = mk(base), mk(mutated)
        ra, rb = sd01.analyze_symbol(a, L=60), sd01.analyze_symbol(b, L=60)
        checked = 0
        for theta in sd01.THETAS:
            ea = [e for e in ra['thetas'][theta]['oc'] if e[0]['i'] < cut]
            eb = [e for e in rb['thetas'][theta]['oc'] if e[0]['i'] < cut]
            self.assertEqual([e[0]['i'] for e in ea], [e[0]['i'] for e in eb])
            for (ev, oa), (_, ob) in zip(ea, eb):
                if oa['e'] is None or oa['e'] >= cut:
                    continue
                for tau in sd01.TAUS:
                    for h in sd01.HORIZONS:
                        ca, cb = sd01.cell_event(a, oa, tau, h), sd01.cell_event(b, ob, tau, h)
                        done = ca['trade'] is not None and ca['trade']['x'] < cut
                        if done:
                            self.assertEqual(ca['cls'], cb['cls'])
                            self.assertEqual(ca['path_mae'], cb['path_mae'])
                            self.assertEqual(ca['trade'], cb['trade'])
                            checked += 1
        self.assertGreater(checked, 100)

    def test_prefix_analysis_equals_full_for_completed_events_and_ranking_is_prefix_only(self):
        base = [100 * (1 + 0.12 * math.sin(i / 6.0) + 0.03 * math.sin(i / 1.9)) for i in range(700)]
        full, pre = mk(base), mk(base[:450])
        rf, rp = sd01.analyze_symbol(full, L=20), sd01.analyze_symbol(pre, L=20)
        for theta in sd01.THETAS:
            self.assertEqual([e['i'] for e in rp['thetas'][theta]['events']],
                             [e['i'] for e in rf['thetas'][theta]['events'] if e['i'] < 450])
        # two different futures after the prefix give identical prefix-only scores
        syms = {}
        for k, mult in (('P', 1.0), ('Q', 1.3), ('R', 0.8)):
            series = [x * (mult if i % 2 else 1) for i, x in enumerate(base)]
            syms[k] = series
        def comp_for(cut, future_scale):
            comp = {}
            for k, series in syms.items():
                path = series[:cut] + [x * future_scale for x in series[cut:]]
                s = mk(path[:cut], symbol=k)
                r = sd01.analyze_symbol(s, L=20)
                cells = [sd01.cell_metrics(s, r, t, u, h) for t in sd01.CENTRAL_THETAS for u in sd01.CENTRAL_TAUS
                         for h in sd01.CENTRAL_HORIZONS]
                comp[k] = sd01.components(cells)
            return sd01.score_table(comp, {})[1]
        self.assertEqual(comp_for(450, 1.0), comp_for(450, 0.3))


class Pools(unittest.TestCase):
    def test_counts_against_enumeration(self):
        for n in range(1, 11):
            for m in (1, 2, 3):
                c = sd01.pool_counts(n, m)
                self.assertEqual((c['pools'], c['configs']), sd01.enumerate_pools(n, m))
        six = sd01.pool_counts(6)
        self.assertEqual((six['pools'], six['by_k']), (56, {2: 15, 3: 20, 4: 15, 5: 6}))
        twelve = sd01.pool_counts(12, 3)
        self.assertEqual((twelve['pools'], twelve['configs']), (1573, 239085))
        self.assertEqual(sd01.pool_counts(20, 3)['pools'], 21679)


class PipelineSmoke(unittest.TestCase):
    """run.py end to end on synthetic daily tables (no market data): every output is written; deterministic rerun."""

    def _root(self, d):
        import json
        sd = os.path.join(d, 'research/multi-security-d1-pool/security-discovery01')
        os.makedirs(os.path.join(sd, 'inputs'))
        os.makedirs(os.path.join(sd, 'cache', 'daily'))
        os.makedirs(os.path.join(sd, 'results', 'data', 'extract'))
        dates = [x for x in business_days('2016-01-04', 2400) if x <= '2024-12-31']
        syms = ['AAA', 'BBB', 'CCC', 'DDD']
        json.dump({'doors': {k: {} for k in syms}}, open(os.path.join(sd, 'inputs', 'DOORS.json'), 'w'))
        for n, sym in enumerate(syms):
            with open(os.path.join(sd, 'cache', 'daily', f'{sym}.csv'), 'w', newline='') as f:
                w = csv.writer(f)
                w.writerow(['date', 'open', 'high', 'low', 'close', 'split_factor', 'volume', 'dollar_volume', 'bars',
                            'scheduled_minutes', 'zero_volume_bars', 'flat_bars', 'nonpositive_bars', 'distinct_closes',
                            'first_bar_offset_min', 'closing_print', 'dv30', 'dv60', 'early_close'])
                prev = None
                for i, dt in enumerate(dates):
                    c = 100 * (1 + 0.15 * math.sin(i / (9.0 + 3 * n)) + 0.05 * math.sin(i / (2.1 + n)) + 0.0004 * i)
                    o = prev if prev else c
                    w.writerow([dt, o, max(o, c) * 1.002, min(o, c) * 0.998, c, 1, 1e6, (10 + 20 * n) * 1e6, 390, 390,
                                0, 0, 0, 300, 0, 1, 1e6 * (n + 1), 2e6 * (n + 1), 0])
                    prev = c
            minute = {k: {'tradedBars': 1, 'scheduledMinutes': 1, 'missingScheduledMinutes': 0, 'medianTradedBarDollar': 1.0,
                          'p10TradedBarDollar': 1.0, 'medianScheduledMinuteDollar': 1.0, 'p10ScheduledMinuteDollar': 1.0}
                      for k in ('ALL', 'F1', 'F2', 'F3', 'F4')}
            json.dump({'symbol': sym, 'rows': 1, 'firstRowUtc': '', 'lastRowUtc': '', 'lastRowNewYorkDate': dates[-1],
                       'lineageVerified': True, 'sessions': len(dates), 'firstSession': dates[0], 'lastSession': dates[-1],
                       'expectedSessions': len(dates), 'missingSessions': [], 'sessionsOnClosedDays': [], 'regularBars': 1,
                       'scheduledMinutes': 1, 'extendedHoursBars': 0, 'closingPrints': 1, 'sessionsWithoutClosingPrint': 0,
                       'zeroVolumeBars': 0, 'nonPositiveBars': 0, 'flatBars': 0, 'staleSessions': 0, 'sparseSessions': 0,
                       'firstBarAt0930Share': 1.0, 'splitsApplied': [], 'minute': minute},
                      open(os.path.join(sd, 'results', 'data', 'extract', f'{sym}.json'), 'w'))
        return sd

    def test_end_to_end_and_deterministic(self):
        import run
        with tempfile.TemporaryDirectory() as d:
            sd = self._root(d)
            out1, out2 = os.path.join(d, 'o1'), os.path.join(d, 'o2')
            run.analyze(d, out1)
            run.analyze(d, out2)
            h1, h2 = run.tree_hashes(out1), run.tree_hashes(out2)
            self.assertEqual(h1, h2)
            for f in ('grid/primary-cells.csv', 'grid/HYS-cells.csv.gz', 'events/primary-events.csv.gz',
                      'streams/primary-central-trades.csv.gz', 'data/quality.json', 'liquidity/liquidity.json',
                      'scores/scores.json', 'scores/rankings.csv', 'annual/annual.csv',
                      'complementarity/complementarity.json', 'complementarity/theta5-w1-lift.csv'):
                self.assertIn(f, h1)
            import json
            sc = json.load(open(os.path.join(out1, 'scores', 'scores.json')))
            self.assertEqual(sorted(r['rank'] for r in sc['table']), [1, 2, 3, 4])
            liq = json.load(open(os.path.join(out1, 'liquidity', 'liquidity.json')))
            self.assertEqual(liq['AAA']['label'], 'REVIEW')      # $10M median per cohort: in [$10M, $20M)
            self.assertEqual(liq['DDD']['label'], 'CLEAR PASS')  # $70M


if __name__ == '__main__':
    unittest.main()
