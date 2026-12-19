"""SD05 preliminary correction: regression tests for the independent OPS01B review findings F1–F3, frozen before the
implementation (research/multi-security-d1-pool/security-discovery05/preliminary/, brief MSD1-SD05 §3).

  F1  loss of per-campaign supervision: a failing read of the supervisor's state escaped the watchdog's relaunch logic;
      the pass was timestamped while the campaign got only `watchdog-error` events (13 failures over 720 simulated
      seconds, no escalation, no critical state, no notice).
  F2  inability to enumerate workers: a non-zero `systemctl list-units` with empty output looked like a verified empty
      list (terminal success with a live worker; reconciliation found "no orphan"), and a `reloading` unit was missed.
  F3  ambiguous usage telemetry: a usage record whose `amounts` object is repeated, or whose `kind` is given twice, was
      read last-key-wins or discarded before selection (charged the reservation 80 against a possible 120 > cap 100;
      silently downgraded to missing telemetry).

Labels: SIMULATED = systemd answers come from test_ops01b.FakeSystemd in this process (no unit is started, stopped or
queried); the CLI tests run the real `campaign.py` in a subprocess against temporary roots (read-only `systemctl show`
of units that do not exist). No market data, no GPU, no production state.

Run: python3 -I -B -m unittest discover -s tools/campaign/tests -p 'test_sd05_f1f3.py' -v
"""
import json
import os
import subprocess
import sys
import time
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import test_ops01b as T  # noqa: E402  (fixtures: FakeSystemd, setup_campaign, live_attempt, fake, events …)
from test_ops01b import (B, E, M, S, SS, SUP, W, Store, atomic_write_json, boot_id, events, fake,  # noqa: E402
                         iso_of, live_attempt, notifications, read_json, setup_campaign, write)

CAMPAIGN = T.CAMPAIGN
REAL_RUN = T.REAL_RUN
MAKE_HANDOFF = os.path.join(T.TOOL_DIR, 'fixtures', 'make_handoff.py')
BOUND = 600  # the default monitor.launchQueryFailSeconds (the existing query-failure bound)


def setUpModule():
    T.setUpModule()


def crit_state(st):
    return ((st.status() or {}).get('critical') or {}).get('state')


def cli(*args, env=None):
    return REAL_RUN([sys.executable, '-I', '-B', CAMPAIGN] + [str(a) for a in args], capture_output=True, text=True,
                    env=env, timeout=120)


def queued(st, kind):
    """Distinct notifications of `kind` (notifications.jsonl logs each one when queued and again when closed)."""
    return sorted({n['id'] for n in notifications(st) if n.get('kind') == kind and n.get('state') == 'queued'})


def blockers(st):
    return queued(st, 'blocker')


def admitted(*_a, **_k):
    """Resource admission granted: temporary campaign roots live on a small tmpfs, below the 100 GiB disk reserve;
    disk admission is not under test where a launch must be observed."""
    return True, False, ''


def one_pass(st_root, now):
    with patch.object(W.time, 'time', return_value=now), patch.object(W, 'utcnow', return_value=iso_of(now)):
        return W.run_pass(st_root)


def verified_worker(st, fs, inv='live-inv'):
    """A running attempt whose ownership is verifiable (unit name, recorded InvocationID, this boot)."""
    return live_attempt(st, fs, inv=inv, invocationId=inv, bootId=boot_id(), launchId='L1')


# ============================================================================================ F1 supervision ======
class F1SupervisionLossTests(unittest.TestCase):
    """SIMULATED systemd: the supervisor's properties cannot be read (systemctl show exits 1)."""

    def failing_campaign(self, bound=None, worker=True):
        st, sup = setup_campaign(self, witness=True)
        if bound is not None:
            m = st.manifest()
            m['monitor']['launchQueryFailSeconds'] = bound
            os.chmod(st.p('manifest.json'), 0o644)
            write(st.p('manifest.json'), m)
            ident = read_json(st.p('identity.json'))
            ident['manifestSha256'] = M.manifest_sha256(m)
            write(st.p('identity.json'), ident)
        fs = T.FakeSystemd()
        unit = st.supervisor_unit()
        w = verified_worker(st, fs) if worker else None
        fs.show_fail = lambda u: u == unit
        return st, sup, fs, unit, w

    def run13(self, st, fs, start, n=13):
        states = []
        with fake(fs):
            for i in range(n):
                one_pass(st.root, start + 60 * i)
                states.append(crit_state(st))
        return states

    def test_persistent_failure_escalates_at_the_first_pass_at_or_after_the_bound(self):
        st, sup, fs, unit, w = self.failing_campaign()
        # an exact-millisecond onset (2026-12-19, MSD1-A05A engineering): with a raw time.time() the stored onset
        # (iso_of: microsecond rounding, millisecond truncation) can round up past the true onset by < 1 µs, and the pass
        # at exactly the bound then escalates one pass late (≈ 5e-4 of runs; failed once in campaign msd1-a05a-eng-ready).
        # That pre-existing defect is reproduced in research/multi-security-d1-pool/assignment05a/engineering/evidence/
        # f1-onset-rounding/ (deterministic); this test checks the intended semantics.
        start = float(int(time.time())) + 0.5
        states = self.run13(st, fs, start)
        # passes at 0, 60, …, 720 s from the onset: escalation exactly at the pass at 600 s (index 10), never before
        self.assertEqual(states[:10], [None] * 10, states)
        self.assertEqual(states[10:], ['unresolved'] * 3, states)
        s = st.status()
        sv = s.get('supervision') or {}
        self.assertEqual(sv.get('failingSince'), iso_of(start), sv)
        self.assertEqual(sv.get('failures'), 13, sv)
        self.assertIn('Failed to get properties', sv.get('lastError') or '', sv)
        self.assertTrue(sv.get('escalatedAt'), sv)
        self.assertEqual(sv.get('boundSeconds'), BOUND, sv)
        self.assertEqual(s['state'], 'failed')
        esc = events(st, 'watchdog-escalation')
        self.assertEqual(len(esc), 1, esc)
        # the alert: a local blocker notification, rate-limited (not one per pass)
        self.assertTrue(blockers(st))
        self.assertLessEqual(len(blockers(st)), 2, blockers(st))
        # never a relaunch on unknown status, never a signal to the (unverified-by-this-pass) worker
        self.assertEqual(fs.starts(unit), [])
        self.assertNotIn(('stop', w), fs.calls)
        self.assertNotIn(('kill', w), fs.calls)
        self.assertFalse(os.path.exists(os.path.join(st.attempt_dir('work', 1), 'STOP_REQUESTED')))

    def test_watchdog_liveness_is_not_a_successful_check(self):
        st, sup, fs, unit, w = self.failing_campaign()
        start = time.time()
        self.run13(st, fs, start, n=3)
        wd = read_json(os.path.join(st.root, 'watchdog.json'))
        self.assertEqual(wd.get('passes'), 3, 'the timer pass itself is recorded')
        sv = st.status().get('supervision') or {}
        self.assertFalse(sv.get('lastSuccessAt'), 'a failed check never counts as a successful one')
        self.assertEqual(sv.get('failures'), 3)
        # the root record separates the two as well
        self.assertEqual(((wd.get('campaigns') or {}).get(st.cid) or {}).get('failures'), 3, wd.get('campaigns'))

    def test_onset_and_count_persist_across_watchdog_restarts(self):
        st, sup, fs, unit, w = self.failing_campaign()
        start = time.time()
        self.run13(st, fs, start, n=6)
        sv = Store(st.root, st.cid).status()['supervision']
        self.assertEqual((sv['failingSince'], sv['failures']), (iso_of(start), 6))
        # a new watchdog process: a fresh Store, the same files
        st2 = Store(st.root, st.cid)
        with fake(fs):
            for i in range(6, 11):
                one_pass(st2.root, start + 60 * i)
        sv = st2.status()['supervision']
        self.assertEqual(sv['failingSince'], iso_of(start))
        self.assertEqual(sv['failures'], 11)
        self.assertEqual(crit_state(st2), 'unresolved')

    def test_configured_bound_is_used(self):
        st, sup, fs, unit, w = self.failing_campaign(bound=300)
        states = self.run13(st, fs, time.time(), n=7)
        self.assertEqual(states, [None] * 5 + ['unresolved'] * 2, states)
        self.assertEqual(st.status()['supervision']['boundSeconds'], 300)

    def test_transient_failure_recovers_without_escalation(self):
        st, sup, fs, unit, w = self.failing_campaign()
        start = time.time()
        with fake(fs):
            for i in range(9):  # 9 failures, 480 s: under the bound
                one_pass(st.root, start + 60 * i)
            fs.show_fail = lambda u: False
            rec = one_pass(st.root, start + 60 * 9)
        self.assertIsNone(crit_state(st))
        self.assertEqual(st.status()['state'], 'running')
        sv = st.status()['supervision']
        self.assertEqual(sv.get('failures'), 0, sv)
        self.assertFalse(sv.get('failingSince'), sv)
        self.assertEqual(sv.get('lastSuccessAt'), iso_of(start + 540), sv)
        self.assertTrue(events(st, 'supervision-check-recovered'))
        # visibility restored: the missing supervisor is now relaunched by the ordinary bounded path
        self.assertEqual(len(fs.starts(unit)), 1, rec)
        self.assertFalse(events(st, 'watchdog-escalation'))

    def test_one_transient_error_then_normal_relaunch(self):
        """The Appendix A 'transient' control: one failed read, then the ordinary relaunch."""
        st, sup, fs, unit, w = self.failing_campaign()
        start = time.time()
        with fake(fs):
            one_pass(st.root, start)
            fs.show_fail = lambda u: False
            one_pass(st.root, start + 60)
        self.assertEqual(len(fs.starts(unit)), 1)
        self.assertIsNone(crit_state(st))
        self.assertEqual(st.status()['supervision']['failures'], 0)

    def test_healthy_simultaneous_campaign_is_untouched(self):
        st, sup, fs, unit, w = self.failing_campaign()
        # a second, healthy campaign under the same root: supervisor running, fresh heartbeat
        os.makedirs(os.path.join(st.root, 'healthy'))
        hs = Store(st.root, 'healthy')
        m = st.manifest()
        m['campaign'] = 'healthy'
        write(hs.p('manifest.json'), m)
        write(hs.p('identity.json'), {**read_json(st.p('identity.json')), 'campaign': 'healthy',
                                      'manifestSha256': M.manifest_sha256(m)})
        hs.update(lambda x: x.update({'state': 'running', 'stateAt': iso_of(time.time()), 'current': None,
                                      'stages': {'work': {'state': 'running', 'attempts': []},
                                                 'gate': {'state': 'pending', 'attempts': []}}}))
        fs.active(hs.supervisor_unit(), 'hinv')
        start = time.time()
        actions = []
        with fake(fs):
            for i in range(13):
                now = start + 60 * i
                atomic_write_json(hs.p('heartbeat.json'), {'t': iso_of(now), 'invocationId': 'hinv'})
                actions.append(one_pass(st.root, now)['actions'].get('healthy'))
        self.assertEqual(actions, ['ok'] * 13, actions)
        hsv = hs.status()
        self.assertEqual(hsv['state'], 'running')
        self.assertIsNone((hsv.get('critical') or {}).get('state'))
        self.assertEqual((hsv.get('supervision') or {}).get('failures'), 0, hsv.get('supervision'))
        self.assertEqual((hsv.get('supervision') or {}).get('lastSuccessAt'), iso_of(start + 720))
        self.assertFalse(events(hs, 'watchdog-escalation'))
        self.assertEqual(fs.starts(hs.supervisor_unit()), [])
        self.assertEqual(crit_state(st), 'unresolved')

    def test_missing_supervisor_live_worker_then_restored_visibility(self):
        """Supervisor gone (not-found), worker live and verifiable, the supervisor's state unreadable for 11 passes;
        then visibility returns: the critical state resolves by the existing rule and the worker gets the existing
        ownership-verified safe stop — never before."""
        st, sup, fs, unit, w = self.failing_campaign()
        rid, _ = sup.budget.reserve('job-1', {E: 10}, owner={'stage': 'work', 'attempt': 1})
        st.update(lambda x: x['stages']['work']['attempts'][-1].update({'reservation': rid}))
        start = time.time()
        with fake(fs):
            for i in range(11):
                one_pass(st.root, start + 60 * i)
        self.assertEqual(crit_state(st), 'unresolved')
        self.assertIn(rid, B.Budget.for_campaign(st.dir).totals()['open'], 'reservations are retained')
        self.assertEqual([c for c in fs.calls if c[0] in ('stop', 'kill')], [])
        self.assertFalse(os.path.exists(os.path.join(st.attempt_dir('work', 1), 'STOP_REQUESTED')))
        # restored visibility
        fs.show_fail = lambda u: False
        acts = []
        with fake(fs):
            for i in range(11, 19):
                acts.append(one_pass(st.root, start + 60 * i)['actions'][st.cid])
        self.assertEqual(crit_state(st), 'resolved', acts)
        self.assertTrue(events(st, 'critical-resolved'))
        self.assertTrue(events(st, 'supervision-check-recovered'))
        self.assertEqual(fs.starts(unit), [], 'nothing is relaunched for a failed campaign')
        self.assertEqual(st.status()['state'], 'failed', 'the campaign stays failed for the owner')
        req = events(st, 'safe-stop-requested')
        self.assertEqual(len(req), 1, acts)
        self.assertTrue(req[0]['ownership']['ok'])
        self.assertTrue(os.path.exists(os.path.join(st.attempt_dir('work', 1), 'STOP_REQUESTED')))

    def test_original_five_attempt_exhaustion_unchanged(self):
        st, sup = setup_campaign(self, witness=True)
        fs = T.FakeSystemd()
        unit = st.supervisor_unit()
        live_attempt(st, fs)
        fs.plan(unit, 'fail')
        start = time.time()
        with fake(fs):
            for i in range(13):
                one_pass(st.root, start + 60 * i)
        s = st.status()
        self.assertEqual(len(fs.starts(unit)), 5)
        self.assertEqual(s['state'], 'failed')
        self.assertEqual(len(events(st, 'watchdog-escalation')), 1)
        self.assertEqual((s.get('critical') or {}).get('state'), 'unresolved')
        self.assertEqual((s.get('supervision') or {}).get('failures'), 0, 'the reads succeeded; the launches failed')

    def test_critical_state_prevents_further_work(self):
        """Admission, duplicate launch, resume, reconcile, job admission and success are refused while unresolved."""
        st, sup, fs, unit, w = self.failing_campaign()
        rid, _ = sup.budget.reserve('job-1', {E: 10}, owner={'stage': 'work', 'attempt': 1})
        stale = st.status()  # what a running supervisor read just before the watchdog escalated
        start = time.time()
        with fake(fs):
            for i in range(11):
                one_pass(st.root, start + 60 * i)
        self.assertEqual(crit_state(st), 'unresolved')
        # the real supervisor: a restarted one refuses to work …
        with fake(T.FakeSystemd()):  # constructed and run where its own unit can be read
            self.assertEqual(SUP.Supervisor(st).run(), 0)
        self.assertTrue(events(st, 'supervisor-refused-critical'))
        # … and one that read its status before the escalation never launches from that stale view
        stale['current'] = None
        stale['stages']['work']['attempts'] = []
        fs2 = T.FakeSystemd()
        with fake(fs2):
            sup.step(stale)
        self.assertEqual([c for c in fs2.calls if c[0] == 'start'], [], fs2.calls)
        # the gate never publishes success
        st.update(lambda x: (x.update({'current': None}), x['stages']['work'].update({'state': 'complete'})))
        with fake(T.FakeSystemd()), patch.object(S, 'list_units', return_value=[]):
            sup.step(st.status())
        self.assertFalse(os.path.exists(st.p('terminal.json')))
        self.assertFalse(events(st, 'gate-reached'))
        # job admission through the real CLI: budget reserve and disk-admit refuse
        env = dict(PATH=os.defpath, HOME=st.root, MT_CAMPAIGN_ID=st.cid, MT_CAMPAIGN_DIR=st.dir, MT_STAGE='work',
                   MT_ATTEMPT='1', MT_CAMPAIGN_ROOT=st.root)
        cp = cli('--root', st.root, 'budget', 'reserve', st.cid, '--job', 'job-2', '--amount', f'{E}=1', env=env)
        self.assertEqual(cp.returncode, 3, cp.stdout + cp.stderr)
        self.assertIn('critical', (cp.stdout + cp.stderr).lower())
        cp = cli('helper', 'disk-admit', '--peak-gib', '0', env=env)
        self.assertNotEqual(cp.returncode, 0, cp.stdout + cp.stderr)
        self.assertIn('critical', (cp.stdout + cp.stderr).lower())
        # owner commands that would start work
        for args in (('resume', st.cid, '--note', 'x'), ('reconcile', st.cid), ('start', st.cid)):
            cp = cli('--root', st.root, *args, env=env)
            self.assertNotEqual(cp.returncode, 0, (args, cp.stdout, cp.stderr))
        # reservations retained, nothing settled by the refusals
        self.assertIn(rid, B.Budget.for_campaign(st.dir).totals()['open'])
        # (added after v3) job admission in-process — a worker using the ledger module directly — refuses too, while
        # the reservation already open can still be settled by its owner
        b = B.Budget.for_campaign(st.dir)
        with self.assertRaises(B.BudgetRefused) as cm:
            b.reserve('job-3', {E: 1}, owner={'stage': 'work', 'attempt': 1})
        self.assertIn('critical', cm.exception.reason)
        b.settle(rid, {E: 10}, 'complete')
        self.assertNotIn(rid, b.totals()['open'])

    def test_status_surfaces_the_degraded_condition(self):
        st, sup, fs, unit, w = self.failing_campaign(worker=False)
        # the synthetic identity of setup_campaign lacks the fields `campaign.py init` always writes (v3 amendment)
        ident = read_json(st.p('identity.json'))
        ident.update({'toolDigest': '0' * 64, 'git': {'head': None, 'branch': None}})
        write(st.p('identity.json'), ident)
        start = time.time()
        with fake(fs):
            for i in range(3):
                one_pass(st.root, start + 60 * i)
        env = dict(PATH=os.defpath, HOME=st.root)
        cp = cli('--root', st.root, 'status', st.cid, '--json', env=env)
        self.assertEqual(cp.returncode, 0, cp.stderr)
        v = json.loads(cp.stdout)
        self.assertEqual((v.get('supervision') or {}).get('failures'), 3, v.get('supervision'))
        cp = cli('--root', st.root, 'status', st.cid, env=env)
        self.assertEqual(cp.returncode, 0, cp.stderr)
        self.assertIn('supervision DEGRADED', cp.stdout)
        cp = cli('--root', st.root, 'status', env=env)
        self.assertEqual(cp.returncode, 0, cp.stderr)
        self.assertIn('DEGRADED', cp.stdout)


# ============================================================================================ F2 enumeration ======
def manager(fs, mode, calls):
    """Wrap FakeSystemd: `list-units` answers according to `mode` (a list consumed per call, last value repeats)."""
    modes = list(mode) if isinstance(mode, (list, tuple)) else [mode]

    def run(argv, *a, **kw):
        if argv[:3] == [T.S.SYSTEMCTL, '--user', 'list-units']:
            m = modes.pop(0) if len(modes) > 1 else modes[0]
            calls.append(m)
            if m == 'fail-empty':
                return subprocess.CompletedProcess(argv, 1, '', 'simulated listing failure')
            if m == 'fail-partial':
                return subprocess.CompletedProcess(argv, 1, 'mtc-review-other.service loaded inactive dead x\n',
                                                   'simulated listing failure after partial output')
            if m == 'garbled':
                return subprocess.CompletedProcess(argv, 0, 'mtc-review-work-a1.service loaded\n', '')
            if m == 'timeout':
                raise subprocess.TimeoutExpired(argv, kw.get('timeout'))
        return fs(argv, *a, **kw)
    return run


FAILED_MODES = ('fail-empty', 'fail-partial', 'garbled', 'timeout')


class F2EnumerationTests(unittest.TestCase):
    """SIMULATED systemd. Both entry points: the terminal gate and startup reconciliation."""

    def ready(self, handoff=False):
        st, sup = T.B6GateTests.ready(self)
        if handoff:
            src = os.path.join(st.dir, 'src.txt')
            with open(src, 'w') as f:
                f.write('synthetic\n')
            zp = os.path.join(st.dir, 'bundle', 'review-handoff.zip')
            REAL_RUN([sys.executable, '-I', '-B', MAKE_HANDOFF, '--out', zp, src], check=True, capture_output=True)
            m = st.manifest()
            m['stages'][-1]['handoff'] = {'path': zp, 'kind': 'final'}
            os.chmod(st.p('manifest.json'), 0o644)
            write(st.p('manifest.json'), m)
            ident = read_json(st.p('identity.json'))
            ident['manifestSha256'] = M.manifest_sha256(m)
            write(st.p('identity.json'), ident)
            with patch.object(S, 'show', return_value={}):
                sup = SUP.Supervisor(st)
        return st, sup

    def gate(self, st, sup, mode, worker=None):
        fs = T.FakeSystemd()
        unit = st.attempt_unit('work', 1)
        if worker:
            fs.active(unit, 'mock-other')
            if worker == 'reloading':
                fs.units[unit].update(ActiveState='reloading', SubState='reload')
        calls = []
        with fake(manager(fs, mode, calls)):
            sup.step(st.status())
        return calls, fs

    def assertNoSuccess(self, st):
        self.assertNotEqual(st.status()['state'], 'complete')
        self.assertFalse(os.path.exists(st.p('terminal.json')), 'no terminal success marker')
        self.assertFalse(os.path.exists(st.p('handoff-pending.json')), 'no handoff-ready registration')
        self.assertFalse([n for n in notifications(st) if n.get('kind') == 'delivery-complete'], 'no success notice')
        self.assertFalse(events(st, 'gate-reached'))
        self.assertNotEqual((B.Budget.for_campaign(st.dir).entries() or [{}])[-1].get('kind'), 'close',
                            'the ledger is not closed')

    def test_gate_genuinely_empty_listing_completes_once(self):
        st, sup = self.ready(handoff=True)
        self.gate(st, sup, 'ok')
        self.assertEqual(st.status()['state'], 'complete', st.status().get('stateReason'))
        self.assertTrue(os.path.exists(st.p('terminal.json')))
        self.assertTrue(os.path.exists(st.p('handoff-pending.json')))
        self.assertEqual(len(events(st, 'gate-reached')), 1)
        self.assertEqual(len(queued(st, 'delivery-complete')), 1)

    def test_gate_active_and_reloading_workers_refuse(self):
        for kind in ('active', 'reloading'):
            with self.subTest(kind=kind):
                st, sup = self.ready(handoff=True)
                self.gate(st, sup, 'ok', worker=kind)
                self.assertNoSuccess(st)
                self.assertEqual(st.status()['state'], 'failed', st.status().get('stateReason'))

    def test_gate_unknown_enumeration_refuses_and_waits(self):
        for mode in FAILED_MODES:
            for worker in (None, 'active'):
                with self.subTest(mode=mode, worker=worker):
                    st, sup = self.ready(handoff=True)
                    calls, fs = self.gate(st, sup, mode, worker=worker)
                    self.assertEqual(calls, [mode])
                    self.assertNoSuccess(st)
                    self.assertIn(st.status()['state'], ('running',), st.status().get('stateReason'))
                    en = st.status().get('enumeration') or {}
                    self.assertEqual(en.get('failures'), 1, en)
                    self.assertTrue(en.get('failingSince'))
                    self.assertTrue(events(st, 'unit-enumeration-failed'))
                    self.assertEqual([c for c in fs.calls if c[0] in ('start', 'stop', 'kill')], [])

    def test_gate_recovered_enumeration_completes_once(self):
        st, sup = self.ready(handoff=True)
        self.gate(st, sup, 'fail-empty')
        self.assertNoSuccess(st)
        self.gate(st, sup, 'ok')
        self.assertEqual(st.status()['state'], 'complete', st.status().get('stateReason'))
        self.assertEqual(len(events(st, 'gate-reached')), 1)
        self.assertTrue(events(st, 'unit-enumeration-recovered'))
        self.assertFalse((st.status().get('enumeration') or {}).get('failingSince'))

    def test_gate_persistent_uncertainty_escalates_to_critical(self):
        st, sup = self.ready(handoff=True)
        t0 = time.time()
        for i in range(12):
            with patch.object(SUP.time, 'time', return_value=t0 + 60 * i):
                self.gate(st, sup, 'fail-empty')
        self.assertNoSuccess(st)
        self.assertEqual(crit_state(st), 'unresolved')
        self.assertTrue(blockers(st))
        self.assertEqual(st.status()['state'], 'failed')

    def test_reconcile_unknown_enumeration_prevents_work(self):
        for mode in FAILED_MODES:
            with self.subTest(mode=mode):
                st, sup = setup_campaign(self, witness=True)
                fs = T.FakeSystemd()
                # an open reservation of an attempt that is not live: reconciliation would charge it in full
                rid, _ = sup.budget.reserve('old', {E: 10}, owner={'stage': 'work', 'attempt': 9})
                orphan = st.attempt_unit('work', 1)
                fs.active(orphan, 'mock-other')
                calls = []
                with fake(manager(fs, mode, calls)):
                    sup.reconcile()
                    sup.step(st.status())  # nothing may start next to an unverified (possibly running) orphan
                self.assertEqual(calls, [mode])
                self.assertEqual([c for c in fs.calls if c[0] == 'start'], [], 'no duplicate work')
                self.assertIn(rid, sup.budget.totals()['open'], 'no premature reservation release')
                self.assertEqual(st.status()['state'], 'running')
                self.assertEqual((st.status().get('enumeration') or {}).get('failures'), 1)
                self.assertTrue(events(st, 'unit-enumeration-failed'))
                self.assertFalse(events(st, 'fail-closed'))

    def test_reconcile_reloading_orphan_fails_closed(self):
        st, sup = setup_campaign(self, witness=True)
        fs = T.FakeSystemd()
        orphan = st.attempt_unit('work', 1)
        fs.active(orphan, 'mock-other')
        fs.units[orphan].update(ActiveState='reloading', SubState='reload')
        with fake(fs):
            sup.reconcile()
        self.assertEqual(st.status()['state'], 'failed')
        self.assertIn('orphan', st.status()['stateReason'])

    def test_reconcile_recovers_then_works(self):
        st, sup = setup_campaign(self, witness=True)
        fs = T.FakeSystemd()
        rid, _ = sup.budget.reserve('old', {E: 10}, owner={'stage': 'work', 'attempt': 9})
        calls = []
        run = manager(fs, ['fail-empty', 'ok'], calls)
        with fake(run), patch.object(SUP.Supervisor, 'resource_admission', admitted):
            sup.reconcile()
            self.assertIn(rid, sup.budget.totals()['open'])
            sup.reconcile()  # the supervisor retries before any step; now authoritative
        self.assertEqual(calls, ['fail-empty', 'ok'])
        self.assertNotIn(rid, sup.budget.totals()['open'], 'reconciled once the listing is authoritative')
        self.assertTrue(events(st, 'unit-enumeration-recovered'))
        with fake(run), patch.object(SUP.Supervisor, 'resource_admission', admitted):
            sup.step(st.status())
        self.assertEqual(len([c for c in fs.calls if c[0] == 'start']), 1, 'the stage is admitted exactly once')

    def test_reconcile_genuinely_empty_listing(self):
        st, sup = setup_campaign(self, witness=True)
        fs = T.FakeSystemd()
        with fake(fs), patch.object(SUP.Supervisor, 'resource_admission', admitted):
            sup.reconcile()
            sup.step(st.status())
        self.assertEqual(len([c for c in fs.calls if c[0] == 'start']), 1)
        self.assertFalse((st.status().get('enumeration') or {}).get('failingSince'))

    def test_list_units_strict(self):
        """The adapter itself: only a successful, fully parsed listing is an answer."""
        fs = T.FakeSystemd()
        for mode in FAILED_MODES:
            with self.subTest(mode=mode), fake(manager(fs, mode, [])):
                with self.assertRaises(S.SystemdError):
                    S.list_units('mtc-review-')
        with fake(manager(fs, 'ok', [])):
            self.assertEqual(S.list_units('mtc-review-'), [])
        fs.active('mtc-review-work-a1', 'x')
        fs.units['mtc-review-work-a1'].update(ActiveState='reloading')
        with fake(manager(fs, 'ok', [])):
            u = S.list_units('mtc-review-')
        self.assertEqual(u, [('mtc-review-work-a1.service', 'reloading', 'running')])
        self.assertTrue(S.is_running({'ActiveState': 'reloading'}))


# ============================================================================================ F3 telemetry ========
class F3UsageTelemetryTests(unittest.TestCase):
    """Through the real finalization, ledger replay and gate: reservation 80, cap 100, reports 120 and 0."""

    def finalize(self, raw_lines, reserve=80, counters=None, caps=None):
        st, sup = setup_campaign(self, witness=True, caps=caps, reserve=reserve if isinstance(reserve, dict) else None)
        amounts = reserve if isinstance(reserve, dict) else {E: reserve}
        rid, _ = sup.budget.reserve('one', amounts, owner={'stage': 'work', 'attempt': 1})
        fs = T.FakeSystemd()
        live_attempt(st, fs, inv=None, reservation=rid, startedAt=iso_of(time.time()))
        d = st.attempt_dir('work', 1)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'progress.jsonl'), 'w') as f:
            f.write(''.join(x + '\n' for x in raw_lines))
        write(os.path.join(d, 'exit.json'), {'exitCode': 0, 'signal': None})
        with fake(fs):
            sup.finalize(sup.stage('work'), st.status()['stages']['work']['attempts'][0], {'Result': 'success'})
        settle = [r for r in B.Budget.for_campaign(st.dir).entries() if r.get('kind') == 'settle']
        return st, sup, rid, settle[-1] if settle else None

    def gate_after_owner_ack(self, st, sup):
        for i in sup.budget.totals()['incidents']:
            sup.budget.acknowledge(i['id'], 'simulated owner', 'test fixture acknowledgement')
        st.update(lambda x: x['stages']['work'].update({'state': 'complete'}))
        os.makedirs(st.stage_dir('work'), exist_ok=True)
        if not os.path.exists(st.p('stages', 'work', 'complete.json')):
            write(st.p('stages', 'work', 'complete.json'), {'stage': 'work', 'campaign': st.cid, 'outputs': []})
        with fake(T.FakeSystemd()):
            sup.step(st.status())
        return st.status()

    def assertProtected(self, st, sup, e, at_least=120):
        self.assertIsNotNone(e, 'a settlement exists')
        self.assertGreaterEqual(e['charged'][E], at_least, e)
        self.assertEqual(e['telemetry'], 'malformed', e)
        self.assertTrue(e.get('invalid'), 'the ambiguous evidence is kept')
        b = B.Budget.for_campaign(st.dir)
        state, detail = b.check()  # a full strict replay with meaning checks
        self.assertEqual(state, 'incident', detail)
        self.assertGreaterEqual(b.totals()['spent'][E], at_least)
        s = self.gate_after_owner_ack(st, sup)
        self.assertNotEqual(s['state'], 'complete', 'a hard breach still blocks after acknowledgement')
        self.assertFalse(os.path.exists(st.p('terminal.json')))

    def test_duplicated_counter(self):
        st, sup, rid, e = self.finalize(['{"kind":"usage","amounts":{"%s":120,"%s":0}}' % (E, E)])
        self.assertProtected(st, sup, e)

    def test_repeated_amounts_object_both_orders(self):
        for raw in ('{"kind":"usage","amounts":{"%s":120},"amounts":{"%s":0}}' % (E, E),
                    '{"kind":"usage","amounts":{"%s":0},"amounts":{"%s":120}}' % (E, E)):
            with self.subTest(raw=raw):
                st, sup, rid, e = self.finalize([raw])
                self.assertProtected(st, sup, e)
                self.assertIn('120', json.dumps(e.get('invalid')), 'every conflicting value is preserved')
                self.assertIn('0', json.dumps(e.get('invalid')))

    def test_conflicting_kind_both_orders(self):
        for raw in ('{"kind":"usage","amounts":{"%s":120},"kind":"progress"}' % E,
                    '{"kind":"progress","amounts":{"%s":120},"kind":"usage"}' % E):
            with self.subTest(raw=raw):
                st, sup, rid, e = self.finalize([raw])
                self.assertNotEqual((e or {}).get('telemetry'), 'missing', 'never a silent downgrade to missing')
                self.assertProtected(st, sup, e)

    def test_malformed_later_record_after_a_valid_one(self):
        valid = '{"kind":"usage","amounts":{"%s":50}}' % E
        for later in ('{"kind":"usage","amounts":{"%s":120},"amounts":{"%s":0}}' % (E, E),
                      '{"kind":"usage","amounts":{"%s":120},"kind":"progress"}' % E,
                      '{"kind":"usage","amounts":{"%s":120,"%s":0}}' % (E, E)):
            with self.subTest(later=later):
                st, sup, rid, e = self.finalize([valid, later])
                self.assertProtected(st, sup, e)

    def test_malformed_earlier_record_is_not_superseded_silently(self):
        st, sup, rid, e = self.finalize(['{"kind":"usage","amounts":{"%s":120},"amounts":{"%s":0}}' % (E, E),
                                         '{"kind":"usage","amounts":{"%s":50}}' % E])
        self.assertProtected(st, sup, e)

    def test_distinct_valid_reports_keep_normal_semantics(self):
        st, sup, rid, e = self.finalize(['{"kind":"usage","amounts":{"%s":50}}' % E,
                                         '{"kind":"progress","done":1}',
                                         '{"kind":"usage","amounts":{"%s":70}}' % E])
        self.assertEqual((e['charged'][E], e['telemetry']), (70, 'reported'), e)
        self.assertFalse(e.get('invalid'))
        self.assertEqual(B.Budget.for_campaign(st.dir).check()[0], 'ok')
        s = self.gate_after_owner_ack(st, sup)
        self.assertEqual(s['state'], 'complete', s.get('stateReason'))

    def test_legitimate_missing_telemetry(self):
        st, sup, rid, e = self.finalize(['{"kind":"progress","done":1}'])
        self.assertEqual((e['charged'][E], e['telemetry']), (80, 'missing'), e)
        self.assertEqual(B.Budget.for_campaign(st.dir).check()[0], 'ok')

    def test_fractional_time_and_integer_counters(self):
        caps = {E: 100, 'gpuJobSeconds': 100.0}
        st, sup, rid, e = self.finalize(['{"kind":"usage","amounts":{"%s":60,"gpuJobSeconds":12.5}}' % E],
                                        reserve={E: 80, 'gpuJobSeconds': 20.0}, caps=caps)
        self.assertEqual((e['charged'][E], e['charged']['gpuJobSeconds'], e['telemetry']), (60, 12.5, 'reported'), e)
        st, sup, rid, e = self.finalize(['{"kind":"usage","amounts":{"%s":60.5,"gpuJobSeconds":12.5}}' % E],
                                        reserve={E: 80, 'gpuJobSeconds': 20.0}, caps=caps)
        self.assertEqual(e['telemetry'], 'malformed', 'an integer counter never takes a fraction')
        self.assertEqual(e['charged'][E], 80)

    def test_idempotent_retry_of_an_ambiguous_settlement(self):
        st, sup, rid, e = self.finalize(['{"kind":"usage","amounts":{"%s":120},"amounts":{"%s":0}}' % (E, E)])
        from campaignops.attempt import read_usage
        usage, conflicts = read_usage(st.attempt_dir('work', 1))
        again = sup.budget.settle(rid, usage, 'complete', conflicts=conflicts or None)
        self.assertTrue(again.get('already'), again)
        self.assertEqual(B.Budget.for_campaign(st.dir).check()[0], 'incident')

    def test_safe_stop_finalization_uses_the_same_rule(self):
        """The watchdog's unsupervised finalization (safestop.finalize) reads usage the same way."""
        st, sup = setup_campaign(self, witness=True)
        rid, _ = sup.budget.reserve('one', {E: 80}, owner={'stage': 'work', 'attempt': 1})
        fs = T.FakeSystemd()
        live_attempt(st, fs, inv=None, reservation=rid, startedAt=iso_of(time.time()))
        d = st.attempt_dir('work', 1)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'progress.jsonl'), 'w') as f:
            f.write('{"kind":"usage","amounts":{"%s":120},"kind":"progress"}\n' % E)
        write(os.path.join(d, 'exit.json'), {'exitCode': 0, 'signal': None})
        st.update(lambda x: x.update({'state': 'failed'}))
        with fake(fs):
            SS.finalize(st, st.manifest(), st.status()['stages']['work']['attempts'][-1], {'Result': 'success'},
                        'ended-unsupervised', 'test')
        settle = [r for r in B.Budget.for_campaign(st.dir).entries() if r.get('kind') in ('settle', 'reconcile')]
        self.assertTrue(settle)
        self.assertGreaterEqual(settle[-1]['charged'][E], 120, settle[-1])


if __name__ == '__main__':
    unittest.main()
