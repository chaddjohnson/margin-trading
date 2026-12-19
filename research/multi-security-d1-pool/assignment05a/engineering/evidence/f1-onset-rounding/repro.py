#!/usr/bin/env python3
"""Deterministic reproduction of a PRE-EXISTING campaign-tool defect (F1 supervision-loss escalation; watchdog.py
_record_check with util.iso_of, identical in the installed snapshot 6726b14b and in the HG-2 tree). Found when
test_sd05_f1f3 failed once inside campaign msd1-a05a-eng-ready (verify attempt 1, 2026-12-19).

Mechanism: iso_of(ts) formats datetime.fromtimestamp(ts) (microseconds rounded half-even) truncated to milliseconds. An
onset whose sub-microsecond part rounds up into the next millisecond is stored LATER than the true onset by < 1 µs, so at
the pass exactly `bound` seconds later `elapsed >= bound` is false and the escalation comes one watchdog pass (60 s) late.
Rate: ≈ 5e-4 of failure streaks (Monte Carlo below). Production effect: a supervision-loss escalation up to one pass late.
Not fixed here: a tool change needs its own tested, owner-approved release (proposed with the HG-2 snapshot).

  python3 -I -B repro.py --repo REPO
"""
import argparse
import datetime as D
import json
import os
import random
import sys
import unittest

ap = argparse.ArgumentParser()
ap.add_argument('--repo', required=True)
a = ap.parse_args()
tests = os.path.join(os.path.abspath(a.repo), 'tools/campaign/tests')
sys.path.insert(0, tests)
sys.path.insert(0, os.path.join(os.path.abspath(a.repo), 'tools/campaign'))
import test_sd05_f1f3 as M  # noqa: E402
from campaignops.util import iso_of, ts_of  # noqa: E402


class Repro(M.F1SupervisionLossTests):
    def check(self, frac):
        st, sup, fs, unit, w = self.failing_campaign()
        start = float(int(M.time.time())) + frac
        states = self.run13(st, fs, start)
        return {'startFraction': frac, 'storedOnset': iso_of(start),
                'storedMinusTrueSeconds': ts_of(iso_of(start)) - start,
                'firstEscalationPassIndex': next((i for i, x in enumerate(states) if x == 'unresolved'), None),
                'expectedIndex': 10}

    def test(self):
        out['cases'] = [self.check(0.5), self.check(0.1234567), self.check(0.1239996)]


out = {'schema': 'msd1-a05a-f1-onset-rounding/1'}
unittest.TextTestRunner(verbosity=0, stream=open(os.devnull, 'w')).run(unittest.TestSuite([Repro('test')]))
random.seed(20261219)
n, bad = 200000, 0
for _ in range(n):
    s = 1.7e9 + random.random() * 1e8
    bad += (s + 600) - ts_of(iso_of(s)) < 600
out['monteCarlo'] = {'samples': n, 'lateEscalations': bad, 'rate': bad / n, 'seed': 20261219}
out['defectReproduced'] = [c['firstEscalationPassIndex'] for c in out['cases']] == [10, 10, 11]
print(json.dumps(out, indent=1))
sys.exit(0 if out['defectReproduced'] else 1)
