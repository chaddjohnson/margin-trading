"""MSD1 A05A offline continuation §3D (2026-12-21): regressions for two races found by the campaign acceptance harness on
disposable D1 units (`research/multi-security-d1-pool/assignment05a/engineering2/hostguard/HOST_TESTS.md`).

W1  The watchdog pass that lands between `campaign.py start` marking the campaign running and launching its supervisor
    unit (a ~20 ms window; acceptance s08-crash-loop, 2026-12-21T00:58:01.702Z) counted as a supervisor restart and
    consumed the restart allowance. Pre-existing in the installed snapshot 6726b14b (same start order). Within the
    settle window after a fresh start, while the supervisor unit has never run and no heartbeat exists, the pass now
    waits; after the window, an absent supervisor is restarted exactly as before.

Frozen before the repair: test_pass_during_start_never_counts_a_restart FAILED on the unrepaired tool (output kept in
engineering2/hostguard/evidence/w1-frozen-before-repair.output.txt); the two controls passed.

(The HG-2 teardown race found by acceptance s32-B is regressed in test_hostguard_hg2.py.)

SIMULATED systemd only (FakeSystemd): no unit, no real process.
"""
import os
import sys
import time
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)

from campaignops import watchdog as W  # noqa: E402
from campaignops.util import iso_of  # noqa: E402
from test_ops01b import FakeSystemd, fake, setup_campaign  # noqa: E402


def started(st, at):
    st.update(lambda x: x.update({'state': 'running', 'stateReason': 'started', 'stateAt': iso_of(at),
                                  'startedAt': iso_of(at)}))


def restarts(st):
    return [e for e in st.events() if e.get('kind') == 'watchdog-restart'] if hasattr(st, 'events') else \
        [e for e in __import__('campaignops.util', fromlist=['read_jsonl']).read_jsonl(st.p('events.jsonl'))[0]
         if e.get('kind') == 'watchdog-restart']


class StartRace(unittest.TestCase):
    def test_pass_during_start_never_counts_a_restart(self):
        st, _sup = setup_campaign(self)
        fs = FakeSystemd()
        now = time.time()
        started(st, now - 0.02)  # `start` wrote running 20 ms ago; its launch_supervisor has not run yet
        with fake(fs):
            r = W.check_campaign(st, now, True)
        self.assertEqual(restarts(st), [], r)
        self.assertFalse([c for c in fs.calls if c[0] == 'start'], 'the watchdog launched nothing')
        self.assertFalse((st.status().get('watchdog') or {}).get('restartAttempts'))

    def test_control_absent_supervisor_after_the_window_is_restarted(self):
        st, _sup = setup_campaign(self)
        fs = FakeSystemd()
        m = st.manifest()
        now = time.time()
        started(st, now - m['monitor']['heartbeatStaleSeconds'] - 1)
        with fake(fs):
            W.check_campaign(st, now, True)
        self.assertEqual(len(restarts(st)), 1)

    def test_control_resumed_campaign_without_supervisor_is_restarted(self):
        st, _sup = setup_campaign(self)
        fs = FakeSystemd()
        now = time.time()
        st.update(lambda x: x.update({'state': 'running', 'stateReason': 'resumed: owner note', 'stateAt': iso_of(now)}))
        with patch.object(W, '_notify'), fake(fs):
            W.check_campaign(st, now, True)
        self.assertEqual(len(restarts(st)), 1, 'only a fresh `start` gets the settle window')


if __name__ == '__main__':
    unittest.main()
