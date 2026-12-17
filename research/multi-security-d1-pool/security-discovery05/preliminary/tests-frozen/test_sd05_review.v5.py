"""SD05 preliminary correction, second round: regression tests for the independent review of the F1–F3 candidate
(commit 0ab215ad; review probes kept in research/multi-security-d1-pool/security-discovery05/preliminary/review/).
Frozen before the corresponding product change, failing on the candidate.

  R1  a watchdog escalation (another process) could be overwritten by a live supervisor: the gate published success,
      a launch passed the barrier, a stage completion or retry-wait reverted `failed`, and the loop never ended.
  R2  startup reconciliation returned before listing units when the current attempt could not be read.
  R3  usage telemetry: an unterminated final record was dropped and a later usage record without amounts discarded an
      earlier valid report (a possible 120 settled as missing at 80).
  R4  while the startup listing was unknown, the adopted worker was not monitored (no finalization, no owner stop).
  R5  an unknown-listing (or lost-supervision) critical state resolved as soon as the supervisor exited, while the
      listing still failed.
  R6  a failed read of the supervisor's unit inside a relaunch was counted as a relaunch attempt and reset the
      supervision streak.
  R7  an unreadable campaign status left the campaign with only `recordError` (no streak, no bound, no notice).
  M   minor: `refreshing`/`maintenance` units are not gone; disk-admit refuses on an unreadable status like the ledger.

Labels: SIMULATED = systemd answers come from test_ops01b.FakeSystemd in this process. No market data, no GPU, no
production state.

Run: python3 -I -B -m unittest discover -s tools/campaign/tests -p 'test_sd05_review.py' -v
"""
import os
import subprocess
import sys
import time
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import test_ops01b as T  # noqa: E402
import test_sd05_f1f3 as X  # noqa: E402
from test_ops01b import (B, E, S, SS, SUP, W, events, fake, iso_of, live_attempt, notifications,  # noqa: E402
                         read_json, setup_campaign, write)

YIELD = getattr(SUP, 'CriticalPending', ())  # the supervisor's way of yielding to a critical state (absent before)


def setUpModule():
    T.setUpModule()


class Looping(BaseException):
    """Raised by a patched sleep: the supervisor kept looping (not an Exception, so its own handler cannot hide it)."""


def crit(st):
    return (st.status().get('critical') or {})


def attempt(fn, *a, **k):
    """Call a supervisor step; a yield to the critical state (if the implementation raises one) is not an error."""
    try:
        return fn(*a, **k)
    except YIELD:
        return 'yielded'


def assert_failed_critical(tc, st):
    s = st.status()
    tc.assertEqual(s['state'], 'failed', s.get('stateReason'))
    tc.assertEqual((s.get('critical') or {}).get('state'), 'unresolved', s.get('critical'))
    tc.assertTrue((s.get('stateReason') or '').startswith('critical'), s.get('stateReason'))


def no_success(tc, st):
    tc.assertFalse(os.path.exists(st.p('terminal.json')), 'no terminal success marker')
    tc.assertFalse(os.path.exists(st.p('handoff-pending.json')), 'no handoff-ready registration')
    tc.assertFalse([n for n in notifications(st) if n.get('kind') == 'delivery-complete'], 'no success notice')
    tc.assertFalse(events(st, 'gate-reached'))


def escalate(st, sup):
    """What the watchdog does at the bound (another process): the unresolved critical state."""
    SS.critical(st, sup.m, 'supervision lost (simulated watchdog escalation)', st.supervisor_unit(),
                {'InvocationID': 'sup-inv'})


# ============================================================================================ R1 ==================
class R1EscalationIsNeverOverwrittenTests(unittest.TestCase):
    """SIMULATED: the escalation lands between the supervisor's own critical check and its next state write."""

    def test_gate_escalation_after_ledger_close_publishes_nothing(self):
        st, sup = T.B6GateTests.ready(self, budget_stage=False, caps={})
        real = SUP.Budget.gate_close

        def gc(self_, *a, **k):
            r = real(self_, *a, **k)
            escalate(st, sup)  # after the ledger verdict, before the terminal publication
            return r
        with fake(T.FakeSystemd()), patch.object(S, 'list_units', return_value=[]), \
                patch.object(SUP.Budget, 'gate_close', gc):
            attempt(sup.step, st.status())
        assert_failed_critical(self, st)
        no_success(self, st)

    def test_gate_escalation_before_ledger_close_closes_nothing(self):
        st, sup = T.B6GateTests.ready(self)
        rid, _ = sup.budget.reserve('one', {E: 80}, owner={'stage': 'work', 'attempt': 1})
        sup.budget.settle(rid, {E: 10}, 'complete')
        real_check = SUP.Supervisor.verify_marker

        def vm(self_, st_):
            escalate(st, sup)  # while the gate re-verifies the completed stages
            return real_check(self_, st_)
        with fake(T.FakeSystemd()), patch.object(S, 'list_units', return_value=[]), \
                patch.object(SUP.Supervisor, 'verify_marker', vm):
            attempt(sup.step, st.status())
        assert_failed_critical(self, st)
        no_success(self, st)
        self.assertNotEqual(B.Budget.for_campaign(st.dir).entries()[-1].get('kind'), 'close', 'the ledger stays open')

    def test_launch_after_the_check_never_starts(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        fs = T.FakeSystemd()
        real = S.set_slice

        def slice_then_escalate(*a, **k):  # inside launch_attempt, after step's check, before the launch record
            r = real(*a, **k)
            if not crit(st):
                escalate(st, sup)
            return r
        with fake(fs), patch.object(SUP.Supervisor, 'resource_admission', X.admitted), \
                patch.object(S, 'set_slice', slice_then_escalate):
            attempt(sup.step, st.status())
        self.assertEqual([c for c in fs.calls if c[0] == 'start'], [], fs.calls)
        self.assertEqual(st.status()['stages']['work']['attempts'], [])
        assert_failed_critical(self, st)

    def test_stage_completion_and_retry_wait_never_revert_failed(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        escalate(st, sup)
        with patch.object(SUP, 'sha256_file', return_value='0' * 64):
            attempt(sup.complete_stage, sup.stage('work'), 1)
        assert_failed_critical(self, st)
        attempt(sup.set_campaign, 'retry-wait', 'work: next attempt at …')
        assert_failed_critical(self, st)
        attempt(sup.set_campaign, 'running', 'work attempt 2')
        assert_failed_critical(self, st)
        attempt(sup.wait_admission, sup.stage('work'), st.status(), 'simulated resource wait')
        assert_failed_critical(self, st)

    def test_supervisor_yields_instead_of_looping(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        loops = {'n': 0}

        def step(self_, s):  # the escalation lands mid-step, then the step tries to continue
            escalate(st, sup)
            self_.set_campaign('running', 'work complete')

        def sleep(_s):
            loops['n'] += 1
            if loops['n'] > 5:
                raise Looping('the supervisor kept looping over an unresolved critical state')
        with fake(T.FakeSystemd()), patch.object(SUP.Supervisor, 'reconcile', lambda self_: None), \
                patch.object(SUP.Supervisor, 'step', step), patch.object(SUP.time, 'sleep', sleep):
            rc = SUP.Supervisor(st).run()
        self.assertEqual(rc, 0)
        assert_failed_critical(self, st)
        self.assertFalse(events(st, 'supervisor-error'), events(st, 'supervisor-error'))

    def test_escalation_never_overrides_a_published_success(self):
        st, sup = T.B6GateTests.ready(self, budget_stage=False, caps={})
        with fake(T.FakeSystemd()), patch.object(S, 'list_units', return_value=[]):
            sup.step(st.status())
        self.assertEqual(st.status()['state'], 'complete')
        escalate(st, sup)
        s = st.status()
        self.assertEqual(s['state'], 'complete', s.get('stateReason'))
        self.assertNotEqual((s.get('critical') or {}).get('state'), 'unresolved')


# ============================================================================================ R2 ==================
class R2ReconcileAlwaysListsTests(unittest.TestCase):
    def test_unreadable_current_attempt_still_lists_and_finds_the_orphan(self):
        st, sup = setup_campaign(self)
        fs = T.FakeSystemd()
        unit = live_attempt(st, fs, inv='live', invocationId='live', bootId=T.boot_id())
        orphan = st.unit_prefix() + 'work-a9'
        fs.active(orphan, 'orph')
        fs.show_fail = lambda u: u == unit  # the current attempt's properties cannot be read
        calls = []
        with fake(X.manager(fs, 'ok', calls)):
            attempt(sup.reconcile)
        self.assertTrue(calls, 'the units were listed')
        s = st.status()
        self.assertEqual(s['state'], 'failed', s.get('stateReason'))
        self.assertIn('orphan', s.get('stateReason') or '')
        self.assertEqual([c for c in fs.calls if c[0] == 'start'], [])


# ============================================================================================ R3 ==================
class R3UsageRecordsTests(unittest.TestCase):
    """Reservation 80, cap 100: a possible 120 is never settled below 120."""

    def settle(self, content):
        st, sup = setup_campaign(self, witness=True)
        rid, _ = sup.budget.reserve('one', {E: 80}, owner={'stage': 'work', 'attempt': 1})
        fs = T.FakeSystemd()
        live_attempt(st, fs, inv=None, reservation=rid, startedAt=iso_of(time.time()))
        d = st.attempt_dir('work', 1)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'progress.jsonl'), 'w') as f:
            f.write(content)
        write(os.path.join(d, 'exit.json'), {'exitCode': 0, 'signal': None})
        with fake(fs):
            sup.finalize(sup.stage('work'), st.status()['stages']['work']['attempts'][0], {'Result': 'success'})
        settle = [r for r in B.Budget.for_campaign(st.dir).entries() if r.get('kind') == 'settle']
        self.assertTrue(settle, 'settled')
        return st, settle[-1]

    def assertAtLeast120(self, e):
        self.assertGreaterEqual(e['charged'][E], 120, e)
        self.assertNotEqual(e['telemetry'], 'missing', e)

    def test_unterminated_single_record(self):
        st, e = self.settle('{"kind":"usage","amounts":{"%s":120}}' % E)
        self.assertAtLeast120(e)

    def test_unterminated_later_record(self):
        st, e = self.settle('{"kind":"usage","amounts":{"%s":0}}\n{"kind":"usage","amounts":{"%s":120}}' % (E, E))
        self.assertAtLeast120(e)

    def test_truncated_later_record_after_a_valid_one(self):
        st, e = self.settle('{"kind":"usage","amounts":{"%s":120}}\n{"kind":"usage","amounts":{"%s":1' % (E, E))
        self.assertAtLeast120(e)
        self.assertEqual(e['telemetry'], 'malformed', e)

    def test_later_usage_record_without_amounts(self):
        for later in ('{"kind":"usage"}', '{"kind":"usage","amounts":{}}', '{"kind":"usage","amounts":null}'):
            with self.subTest(later=later):
                st, e = self.settle('{"kind":"usage","amounts":{"%s":120}}\n%s\n' % (E, later))
                self.assertAtLeast120(e)
                self.assertEqual(e['telemetry'], 'malformed', e)

    def test_lone_record_without_amounts_stays_missing(self):
        for raw in ('{"kind":"usage"}\n', '{"kind":"usage","amounts":{}}\n', '{"kind":"progress","done":3}'):
            with self.subTest(raw=raw):
                st, e = self.settle(raw)
                self.assertEqual((e['charged'][E], e['telemetry']), (80, 'missing'), e)

    def test_terminated_records_keep_normal_semantics(self):
        st, e = self.settle('{"kind":"usage","amounts":{"%s":50}}\n{"kind":"usage","amounts":{"%s":70}}\n' % (E, E))
        self.assertEqual((e['charged'][E], e['telemetry']), (70, 'reported'), e)


# ============================================================================================ R4 ==================
class R4MonitoringWhileListingUnknownTests(unittest.TestCase):
    def test_adopted_worker_is_finalized_while_the_listing_is_unknown(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        fs = T.FakeSystemd()
        live_attempt(st, fs, inv=None, invocationId='gone', bootId=T.boot_id(),  # its unit is no longer running
                     startedAt=iso_of(time.time()))  # (v5: every real attempt record has it)
        os.makedirs(st.attempt_dir('work', 1), exist_ok=True)
        write(os.path.join(st.attempt_dir('work', 1), 'exit.json'), {'exitCode': 0, 'signal': None})
        sup.reconcile_pending = True
        with fake(X.manager(fs, 'fail-empty', [])), patch.object(SUP, 'sha256_file', return_value='0' * 64):
            attempt(sup.step, st.status())
        a = st.status()['stages']['work']['attempts'][0]
        self.assertEqual(a.get('state'), 'ended', a)

    def test_nothing_is_admitted_while_the_listing_is_unknown(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        fs = T.FakeSystemd()
        sup.reconcile_pending = True
        with fake(X.manager(fs, 'fail-empty', [])), patch.object(SUP.Supervisor, 'resource_admission', X.admitted):
            attempt(sup.step, st.status())
        self.assertEqual([c for c in fs.calls if c[0] == 'start'], [])
        self.assertEqual(st.status()['stages']['work']['attempts'], [])

    def test_owner_stop_is_honoured_while_the_listing_is_unknown(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        st.update(lambda x: x.update({'control': {'stop': {'by': 'owner'}}}))
        sup.reconcile_pending = True
        with fake(X.manager(T.FakeSystemd(), 'fail-empty', [])):
            attempt(sup.step, st.status())
        self.assertEqual(st.status()['state'], 'stopped')


# ============================================================================================ R5 ==================
class R5UnknownVisibilityCriticalTests(unittest.TestCase):
    def escalated(self):
        st, sup = setup_campaign(self, budget_stage=False, caps={})
        t0 = time.time()
        with fake(X.manager(T.FakeSystemd(), 'fail-empty', [])):
            for dt in (0, X.BOUND + 1):
                with patch.object(SUP.time, 'time', return_value=t0 + dt):
                    attempt(sup.list_campaign_units, 'reconcile')
        self.assertEqual(crit(st).get('state'), 'unresolved')
        return st, sup, t0 + X.BOUND + 61

    def test_stays_unresolved_while_the_listing_fails(self):
        st, sup, now = self.escalated()
        with fake(X.manager(T.FakeSystemd(), 'fail-empty', [])):  # the supervisor has exited; the listing still fails
            X.one_pass(st.root, now)
            X.one_pass(st.root, now + 60)
        self.assertEqual(crit(st).get('state'), 'unresolved', crit(st))

    def test_unknown_unit_keeps_it_unresolved(self):
        st, sup, now = self.escalated()
        fs = T.FakeSystemd()
        fs.active(st.unit_prefix() + 'work-a7', 'unknown-inv')
        with fake(fs):
            X.one_pass(st.root, now)
        self.assertEqual(crit(st).get('state'), 'unresolved', crit(st))

    def test_resolves_on_an_authoritative_empty_listing(self):
        st, sup, now = self.escalated()
        with fake(T.FakeSystemd()):
            X.one_pass(st.root, now)
        self.assertEqual(crit(st).get('state'), 'resolved', crit(st))
        self.assertEqual(st.status()['state'], 'failed', 'the campaign stays failed for the owner')


# ============================================================================================ R6 ==================
class R6FailedReadIsNotARelaunchTests(unittest.TestCase):
    def test_read_failure_inside_the_relaunch(self):
        st, sup = setup_campaign(self)
        fs = T.FakeSystemd()
        unit = st.supervisor_unit()
        n = {'show': 0}

        def show_fail(u):  # the pass's own read succeeds (not running); the relaunch's read fails
            if u != unit:
                return False
            n['show'] += 1
            return n['show'] > 1
        fs.show_fail = show_fail
        with fake(fs):
            X.one_pass(st.root, time.time())
        s = st.status()
        self.assertEqual(fs.starts(unit), [])
        self.assertEqual((s.get('watchdog') or {}).get('restartAttempts') or [], [], 'not a relaunch attempt')
        self.assertEqual((s.get('counters') or {}).get('watchdogRestarts', 0), 0)
        self.assertEqual((s.get('supervision') or {}).get('failures'), 1, s.get('supervision'))


# ============================================================================================ R7 ==================
class R7UnreadableStatusTests(unittest.TestCase):
    def test_streak_and_bounded_notice_without_a_readable_status(self):
        st, sup = setup_campaign(self)
        os.chmod(st.p('status.json'), 0o644)
        with open(st.p('status.json'), 'w') as f:
            f.write('{"state": "running", truncated')
        t0 = time.time()
        with fake(T.FakeSystemd()):
            for i in range(12):
                X.one_pass(st.root, t0 + 60 * i)
        rec = (read_json(os.path.join(st.root, 'watchdog.json')) or {}).get('campaigns', {}).get(st.cid) or {}
        self.assertEqual(rec.get('failures'), 12, rec)
        self.assertEqual(rec.get('failingSince'), iso_of(t0), rec)
        self.assertTrue(rec.get('escalated'), rec)
        self.assertTrue(X.blockers(st), 'a local blocker notice at the bound')
        self.assertLessEqual(len(X.blockers(st)), 2, 'rate-limited')


# ============================================================================================ minor ===============
class MinorTests(unittest.TestCase):
    def test_refreshing_and_maintenance_are_not_gone(self):
        for state in ('refreshing', 'maintenance'):
            with self.subTest(state=state):
                self.assertTrue(S.is_running({'ActiveState': state}))

    def test_disk_admit_refuses_on_an_unreadable_status(self):
        st, sup = setup_campaign(self)
        os.chmod(st.p('status.json'), 0o644)
        with open(st.p('status.json'), 'w') as f:
            f.write('{"state": ')
        env = dict(PATH=os.defpath, HOME=st.root, MT_CAMPAIGN_ID=st.cid, MT_CAMPAIGN_DIR=st.dir, MT_STAGE='work',
                   MT_ATTEMPT='1', MT_CAMPAIGN_ROOT=st.root)
        cp = X.cli('helper', 'disk-admit', '--peak-gib', '0', env=env)
        self.assertEqual(cp.returncode, 77, cp.stdout + cp.stderr)
        self.assertIn('REFUSED', cp.stdout)


if __name__ == '__main__':
    unittest.main()
