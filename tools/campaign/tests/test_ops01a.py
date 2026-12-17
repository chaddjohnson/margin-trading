"""OPS01A unit tests (frozen before the implementation): budget-ledger integrity (F1), the manifest contracts of policy
2.0.0 (F2/F5), progress milestones (F5), bounded notification delivery (F4), safe-stop ownership (F3), the injected disk
metric (F6) and the handoff-delivery policy. Standard library only; no systemd units, no market data, no GPU.

Run: python3 -I -B -m unittest discover -s tools/campaign/tests -v
"""
import http.server
import json
import multiprocessing
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(TOOL_DIR))
sys.path.insert(0, TOOL_DIR)

from campaignops import SCHEMA  # noqa: E402
from campaignops import budget as B  # noqa: E402
from campaignops import classify as C  # noqa: E402
from campaignops import manifest as M  # noqa: E402
from campaignops import notify as N  # noqa: E402
from campaignops import resources as R  # noqa: E402
from campaignops import util as U  # noqa: E402

E = 'requestedEvaluations'
CAMPAIGN = os.path.join(TOOL_DIR, 'campaign.py')


def tmpdir(test):
    d = tempfile.TemporaryDirectory(prefix='mt-campaign-ops01a-')
    test.addCleanup(d.cleanup)
    return d.name


def lines(d):
    p = os.path.join(d, 'budget.jsonl')
    if not os.path.exists(p):
        return b''
    with open(p, 'rb') as f:
        return f.read()


# ================================================================================================= F1 budget ======
class BudgetSchemaTests(unittest.TestCase):
    def test_counter_kinds(self):
        self.assertEqual(B.counter_kind(E), 'integer')
        self.assertEqual(B.counter_kind('gpuJobSeconds'), 'real')
        self.assertEqual(B.counter_kind('gpuJobHours'), 'real')
        self.assertEqual(B.counter_kind('widgets', {'widgets': 'real'}), 'real')

    def test_invalid_caps_rejected(self):
        d = tmpdir(self)
        for caps in ({E: float('inf')}, {E: float('nan')}, {E: -1}, {E: True}, {E: 10.5}, {E: '100'},
                     {'gpuJobSeconds': float('inf')}):
            with self.assertRaises(B.BudgetConfigError, msg=caps):
                B.Budget(d, caps)
        B.Budget(d, {E: 100, 'gpuJobSeconds': 10.5})  # valid
        with self.assertRaises(B.BudgetConfigError):
            B.Budget(d, {E: 1}, counters={'x': 'fractional'})

    def test_invalid_reservations_refused_and_not_recorded(self):
        d = tmpdir(self)
        b = B.Budget(d, {E: 100, 'gpuJobSeconds': 50})
        bad = [{E: float('nan'), 'gpuJobSeconds': 1}, {E: float('inf'), 'gpuJobSeconds': 1},
               {E: -1, 'gpuJobSeconds': 1}, {E: True, 'gpuJobSeconds': 1}, {E: 0.5, 'gpuJobSeconds': 1},
               {E: '5', 'gpuJobSeconds': 1}, {E: 1, 'gpuJobSeconds': float('nan')},
               {E: 1, 'gpuJobSeconds': 1, 'bogusCounter': 1}, {E: 1}]
        for amounts in bad:
            with self.assertRaises(B.BudgetRefused, msg=amounts):
                b.reserve('j', amounts)
        self.assertEqual(lines(d), b'')
        rid, t = b.reserve('j', {E: 1, 'gpuJobSeconds': 0.25})
        self.assertEqual(t['reserved'], {E: 1, 'gpuJobSeconds': 0.25})

    def test_exact_boundary_integer_and_real(self):
        d = tmpdir(self)
        b = B.Budget(d, {E: 100, 'gpuJobSeconds': 1.0})
        b.reserve('a', {E: 60, 'gpuJobSeconds': 0.5})
        b.reserve('b', {E: 40, 'gpuJobSeconds': 0.5})
        with self.assertRaises(B.BudgetRefused):
            b.reserve('c', {E: 1, 'gpuJobSeconds': 0})
        d2 = tmpdir(self)
        b2 = B.Budget(d2, {'gpuJobSeconds': 1.0})
        for i in range(10):
            b2.reserve(f'j{i}', {'gpuJobSeconds': 0.1})  # 10 × 0.1 = 1.0 exactly (fsum), admitted at the boundary
        with self.assertRaises(B.BudgetRefused):
            b2.reserve('j10', {'gpuJobSeconds': 0.1})

    def test_contention_exactly_floor_cap_over_amount(self):
        d = tmpdir(self)
        with multiprocessing.get_context('fork').Pool(6) as pool:
            res = pool.map(_race30, [(d, f'j{i}') for i in range(9)])
        self.assertEqual(res.count('ok'), 3)
        self.assertEqual(B.Budget(d, {E: 100}).totals()['committed'][E], 90)


def _race30(args):
    cdir, job = args
    try:
        B.Budget(cdir, {E: 100}).reserve(job, {E: 30})
        return 'ok'
    except B.BudgetRefused:
        return 'refused'


class BudgetSettlementTests(unittest.TestCase):
    def setUp(self):
        self.d = tmpdir(self)
        self.b = B.Budget(self.d, {E: 100})

    def test_within_reservation(self):
        rid, _ = self.b.reserve('j', {E: 80})
        e = self.b.settle(rid, {E: 70}, 'complete')
        self.assertEqual((e['charged'], e['telemetry']), ({E: 70}, 'reported'))
        t = self.b.totals()
        self.assertEqual((t['spent'][E], t['open'], t['incidents']), (70, [], []))

    def test_overrun_recorded_truthfully_with_incident(self):
        rid, _ = self.b.reserve('j', {E: 80})
        e = self.b.settle(rid, {E: 120}, 'complete')
        self.assertEqual(e['charged'], {E: 120})
        t = self.b.totals()
        self.assertEqual(t['spent'][E], 120)
        self.assertEqual({i['reason'] for i in t['incidents']}, {'overrun', 'cap-exceeded'})
        with self.assertRaises(B.BudgetRefused) as cm:
            self.b.reserve('k', {E: 0})
        self.assertIn('incident', cm.exception.reason)
        for i in t['incidents']:
            self.b.acknowledge(i['id'], 'owner', 'reviewed')
        self.assertEqual(self.b.totals()['incidents'], [])
        with self.assertRaises(B.BudgetRefused) as cm:  # an acknowledgement never creates headroom
            self.b.reserve('k', {E: 0})
        self.assertIn('cap', cm.exception.reason)
        self.assertEqual(self.b.totals()['spent'][E], 120)

    def test_missing_partial_and_malformed_telemetry(self):
        b = B.Budget(self.d, {E: 1000, 'gpuJobSeconds': 100})
        r1, _ = b.reserve('a', {E: 10, 'gpuJobSeconds': 5})
        r2, _ = b.reserve('b', {E: 10, 'gpuJobSeconds': 5})
        r3, _ = b.reserve('c', {E: 10, 'gpuJobSeconds': 5})
        r4, _ = b.reserve('d', {E: 10, 'gpuJobSeconds': 5})
        e1 = b.settle(r1, None, 'interrupted')
        self.assertEqual((e1['telemetry'], e1['charged']), ('missing', {E: 10, 'gpuJobSeconds': 5}))
        e2 = b.settle(r2, {'gpuJobSeconds': 2.5}, 'complete')
        self.assertEqual((e2['telemetry'], e2['charged'], e2['chargedReservedFor']),
                         ('partial', {E: 10, 'gpuJobSeconds': 2.5}, [E]))
        self.assertEqual(b.totals()['incidents'], [])
        e3 = b.settle(r3, {E: 'abc', 'gpuJobSeconds': float('nan')}, 'complete')
        self.assertEqual((e3['telemetry'], e3['charged']), ('malformed', {E: 10, 'gpuJobSeconds': 5}))
        e4 = b.settle(r4, {E: 3, 'bogus': 1}, 'complete')
        self.assertEqual(e4['telemetry'], 'malformed')
        self.assertNotIn(b'NaN', lines(self.d))
        self.assertEqual({i['reason'] for i in b.totals()['incidents']}, {'malformed-telemetry'})
        self.assertEqual(len(b.totals()['incidents']), 2)

    def test_idempotent_and_conflicting_settlements(self):
        rid, _ = self.b.reserve('j', {E: 50})
        self.b.settle(rid, {E: 10}, 'complete')
        again = self.b.settle(rid, {E: 10}, 'complete')
        self.assertTrue(again.get('already'))
        self.assertEqual(len([x for x in self.b.entries() if x['kind'] == 'settle']), 1)
        with self.assertRaises(B.BudgetConflict):
            self.b.settle(rid, {E: 40}, 'complete')
        t = self.b.totals()
        self.assertEqual(t['spent'][E], 10)  # the first settlement stands; spend is never rewritten
        self.assertEqual([i['reason'] for i in t['incidents']], ['conflicting-settlement'])
        with self.assertRaises(B.BudgetConflict):
            self.b.settle('no-such-reservation', {E: 1}, 'complete')

    def test_charges(self):
        rid, _ = self.b.reserve('j', {E: 100})
        self.b.settle(rid, {E: 100}, 'complete')
        for amounts in ({E: -60}, {E: float('nan')}, {E: True}, {'bogus': 1}, {E: 1.5}):
            with self.assertRaises(B.BudgetInvalid, msg=amounts):
                self.b.charge('x', amounts)
        self.assertEqual(self.b.totals()['spent'][E], 100)
        self.assertTrue(all(i['reason'] == 'invalid-charge' for i in self.b.totals()['incidents']))
        d2 = tmpdir(self)
        b2 = B.Budget(d2, {E: 100})
        b2.charge('gate charge beyond the cap', {E: 130})  # unconditional: recorded even though it breaches the cap
        t = b2.totals()
        self.assertEqual(t['spent'][E], 130)
        self.assertEqual([i['reason'] for i in t['incidents']], ['cap-exceeded'])

    def test_reconcile_never_releases_live_and_charges_once(self):
        r1, _ = self.b.reserve('live', {E: 10}, owner={'stage': 's', 'attempt': 2})
        r2, _ = self.b.reserve('dead', {E: 30}, owner={'stage': 's', 'attempt': 1})
        self.assertEqual(self.b.reconcile(lambda o: True), [])
        self.assertEqual(self.b.reconcile(lambda o: o.get('attempt') == 2), [r2])
        self.assertEqual(self.b.reconcile(lambda o: o.get('attempt') == 2), [])
        t = self.b.totals()
        self.assertEqual((t['spent'][E], t['reserved'][E], t['open']), (30, 10, [r1]))


class LedgerIntegrityTests(unittest.TestCase):
    CASES = {
        'malformed line': '{"kind": "reserve", "id": "garbled\n',
        'truncated final record': '{"t": "x", "kind": "reserve", "id": "r9", "job": "j", "amounts": {"requestedEv',
        'unknown kind': json.dumps({'t': 'x', 'kind': 'refund', 'id': 'z', 'amounts': {E: 5}}) + '\n',
        'NaN amount': '{"t": "x", "kind": "charge", "id": "c1", "reason": "r", "amounts": {"requestedEvaluations": NaN}}\n',
        'boolean amount': json.dumps({'t': 'x', 'kind': 'charge', 'id': 'c2', 'reason': 'r', 'amounts': {E: True}}) + '\n',
        'negative amount': json.dumps({'t': 'x', 'kind': 'charge', 'id': 'c3', 'reason': 'r', 'amounts': {E: -5}}) + '\n',
        'unexpected counter': json.dumps({'t': 'x', 'kind': 'charge', 'id': 'c4', 'reason': 'r', 'amounts': {'zz': 5}})
        + '\n',
        'duplicate reservation id': (json.dumps({'t': 'x', 'kind': 'reserve', 'id': 'dup', 'job': 'j', 'amounts': {E: 5},
                                                 'owner': {}}) + '\n') * 2,
        'settlement of an unknown reservation': json.dumps({'t': 'x', 'kind': 'settle', 'id': 'nope', 'job': 'j',
                                                            'outcome': 'x', 'charged': {E: 5}}) + '\n',
        'double settlement': json.dumps({'t': 'x', 'kind': 'reserve', 'id': 'r1', 'job': 'j', 'amounts': {E: 5},
                                         'owner': {}}) + '\n' +
        (json.dumps({'t': 'x', 'kind': 'settle', 'id': 'r1', 'job': 'j', 'outcome': 'x', 'charged': {E: 5}}) + '\n') * 2,
        'not an object': '[1, 2, 3]\n',
    }

    def test_corruptions_fail_closed_without_repair(self):
        for name, text in self.CASES.items():
            d = tmpdir(self)
            b = B.Budget(d, {E: 100})
            b.reserve('first', {E: 1})
            with open(b.path, 'a') as f:
                f.write(text)
            before = lines(d)
            with self.assertRaises(B.LedgerCorrupt, msg=name):
                b.totals()
            with self.assertRaises(B.LedgerCorrupt, msg=name):
                b.reserve('next', {E: 1})
            with self.assertRaises(B.LedgerCorrupt, msg=name):
                b.charge('c', {E: 1})
            self.assertEqual(lines(d), before, name)  # never repaired, never appended to

    def test_absent_ledger_is_empty(self):
        d = tmpdir(self)
        t = B.Budget(d, {E: 100}).totals()
        self.assertEqual((t['spent'], t['open'], t['incidents']), ({}, [], []))

    def test_policy_1_ledger_format_replays(self):
        d = tmpdir(self)
        with open(os.path.join(d, 'budget.jsonl'), 'w') as f:
            f.write(json.dumps({'t': 'x', 'kind': 'reserve', 'id': 'r1', 'job': 'j', 'amounts': {E: 50},
                                'owner': {'stage': 's', 'attempt': 1}}) + '\n')
            f.write(json.dumps({'t': 'x', 'kind': 'settle', 'id': 'r1', 'job': 'j', 'outcome': 'complete',
                                'actual': {E: 20}, 'charged': {E: 20}, 'chargedReservedFor': []}) + '\n')
            f.write(json.dumps({'t': 'x', 'kind': 'charge', 'id': 'c1', 'reason': 'gate', 'amounts': {E: 5},
                                'owner': {}}) + '\n')
        self.assertEqual(B.Budget(d, {E: 100}).totals()['spent'][E], 25)

    def test_for_campaign_reads_the_manifest(self):
        d = tmpdir(self)
        m = M.normalize({'schema': SCHEMA, 'campaign': 'c1', 'workdir': '/tmp',
                         'budget': {'caps': {E: 7}, 'counters': {'widgets': 'real'}},
                         'stages': [{'id': 'a', 'command': ['/usr/bin/true']}, {'id': 'g', 'kind': 'gate', 'gate': 'G'}]})
        U.atomic_write_json(os.path.join(d, 'manifest.json'), m)
        b = B.Budget.for_campaign(d)
        self.assertEqual(b.caps, {E: 7})
        self.assertEqual(B.counter_kind('widgets', b.counters), 'real')


class BudgetCliTests(unittest.TestCase):
    def run_cli(self, root, *args):
        return subprocess.run([sys.executable, '-I', '-B', CAMPAIGN, '--root', root] + list(args), capture_output=True,
                              text=True, timeout=120)

    def test_strict_amount_parsing_check_and_acknowledge(self):
        root = tmpdir(self)
        wd = tmpdir(self)
        mp = os.path.join(wd, 'm.json')
        with open(mp, 'w') as f:
            json.dump({'schema': SCHEMA, 'campaign': 'cli-budget', 'workdir': wd, 'budget': {'caps': {E: 100}},
                       'storage': {'optOut': {'kind': 'test-fixture', 'reason': 'policy 2.2.0 fixture: no research outputs (SM02)'}},
                       'stages': [{'id': 'a', 'command': ['/usr/bin/true']},
                                  {'id': 'g', 'kind': 'gate', 'gate': 'G'}]}, f)
        self.assertEqual(self.run_cli(root, 'init', mp).returncode, 0)
        for bad in ('nan', 'inf', '-5', 'true', '1.5', 'abc', ''):
            cp = self.run_cli(root, 'budget', 'reserve', 'cli-budget', '--job', 'j', '--amount', f'{E}={bad}')
            self.assertEqual(cp.returncode, 2, (bad, cp.stdout, cp.stderr))
        cp = self.run_cli(root, 'budget', 'reserve', 'cli-budget', '--job', 'j', '--amount', f'{E}=80')
        self.assertEqual(cp.returncode, 0, cp.stderr)
        rid = cp.stdout.strip().splitlines()[-1]
        self.assertEqual(self.run_cli(root, 'budget', 'check', 'cli-budget').returncode, 0)
        cp = self.run_cli(root, 'budget', 'settle', 'cli-budget', '--reservation', rid, '--amount', f'{E}=abc')
        self.assertEqual(cp.returncode, 0, cp.stderr)  # recorded as malformed telemetry, reservation charged
        self.assertEqual(json.loads(cp.stdout)['telemetry'], 'malformed')
        cp = self.run_cli(root, 'budget', 'check', 'cli-budget')
        self.assertEqual(cp.returncode, 3, cp.stdout)  # an open incident
        inc = B.Budget.for_campaign(os.path.join(root, 'cli-budget')).totals()['incidents'][0]['id']
        cp = self.run_cli(root, 'budget', 'acknowledge', 'cli-budget', '--incident', inc, '--note', 'reviewed')
        self.assertEqual(cp.returncode, 0, cp.stderr)
        self.assertEqual(self.run_cli(root, 'budget', 'check', 'cli-budget').returncode, 0)
        cp = self.run_cli(root, 'budget', 'reserve', 'cli-budget', '--job', 'k', '--amount', f'{E}=21')
        self.assertEqual(cp.returncode, 3)  # 80 charged + 21 > 100
        with open(os.path.join(root, 'cli-budget', 'budget.jsonl'), 'a') as f:
            f.write('garbage\n')
        self.assertEqual(self.run_cli(root, 'budget', 'check', 'cli-budget').returncode, 4)
        self.assertEqual(self.run_cli(root, 'budget', 'reserve', 'cli-budget', '--job', 'k', '--amount',
                                      f'{E}=1').returncode, 4)


# ================================================================================================= manifest =======
def base(wd='/tmp', **over):
    m = {'schema': SCHEMA, 'campaign': 'unit-test', 'workdir': wd,
         'stages': [{'id': 'a', 'command': ['/usr/bin/true']}, {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]}
    m.update(over)
    return m


def stage(**kw):
    s = {'id': 'a', 'command': ['/usr/bin/true']}
    s.update(kw)
    return base(stages=[s, {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}])


CONTRACT = {'progress': {'milestoneSeconds': 600}, 'timeouts': {'stallSeconds': 1800, 'maxSeconds': 7200}}


class ManifestContractTests(unittest.TestCase):
    def problem(self, raw, fragment):
        with self.assertRaises(M.ManifestError) as cm:
            M.normalize(raw)
        self.assertTrue(any(fragment in p for p in cm.exception.problems), cm.exception.problems)

    def test_continue_needs_checkpoint_verifier_and_progress_contract(self):
        self.problem(stage(resume='continue', **CONTRACT), 'checkpoint.verify')
        self.problem(stage(resume='continue', checkpoint={'verify': {'command': ['/usr/bin/true']}}),
                     'milestoneSeconds')
        self.problem(stage(resume='continue', checkpoint={'verify': {'command': ['/usr/bin/true']}},
                           progress={'milestoneSeconds': 60}), 'maxSeconds')
        m = M.normalize(stage(resume='continue', checkpoint={'verify': {'command': ['/usr/bin/true']}}, **CONTRACT))
        self.assertEqual(m['stages'][0]['checkpoint']['verify']['command'], ['/usr/bin/true'])

    def test_gpu_and_budget_stages_need_progress_contract(self):
        self.problem(stage(resources={'gpu': {'vramMiB': 256}}), 'milestoneSeconds')
        self.problem(base(budget={'caps': {E: 10}}, stages=[{'id': 'a', 'command': ['/usr/bin/true'],
                                                             'budget': {'reserve': {E: 5}}},
                                                            {'id': 'g', 'kind': 'gate', 'gate': 'G'}]),
                     'milestoneSeconds')
        M.normalize(stage(resources={'gpu': {'vramMiB': 256}}, **CONTRACT))

    def test_caps_and_reservations_validated(self):
        for caps in ({E: float('inf')}, {E: float('nan')}, {E: True}, {E: -1}, {E: 2.5}):
            self.problem(base(budget={'caps': caps}), 'budget.caps')
        self.problem(base(budget={'caps': {E: 10}, 'counters': {E: 'odd'}}), 'budget.counters')
        self.problem(base(budget={'caps': {E: 10}}, stages=[
            {'id': 'a', 'command': ['/usr/bin/true'], 'budget': {'reserve': {E: 5, 'bogus': 1}}, **CONTRACT},
            {'id': 'g', 'kind': 'gate', 'gate': 'G'}]), 'not a declared counter')
        self.problem(base(budget={'caps': {E: 10}}, stages=[
            {'id': 'a', 'command': ['/usr/bin/true'], 'budget': {'reserve': {E: 0.5}}, **CONTRACT},
            {'id': 'g', 'kind': 'gate', 'gate': 'G'}]), 'budget.reserve')

    def test_progress_contract_values(self):
        self.problem(stage(progress={'milestoneSeconds': -1}), 'milestoneSeconds')
        self.problem(stage(progress={'milestoneSeconds': 60, 'maxPhaseSeconds': 0}), 'maxPhaseSeconds')
        m = M.normalize(stage(progress={'milestoneSeconds': 60}))
        p = m['stages'][0]['progress']
        self.assertEqual((p['startupSeconds'], p['maxPhaseSeconds']), (None, None))
        self.assertEqual(m['monitor']['safeStopGraceSeconds'], 300)

    def test_gate_handoff(self):
        m = M.normalize(base(stages=[{'id': 'a', 'command': ['/usr/bin/true']},
                                     {'id': 'g', 'kind': 'gate', 'gate': 'G',
                                      'handoff': {'path': 'bundle/x-handoff.zip', 'kind': 'final'}}]))
        self.assertEqual(m['stages'][-1]['handoff']['kind'], 'final')
        self.problem(base(stages=[{'id': 'a', 'command': ['/usr/bin/true']},
                                  {'id': 'g', 'kind': 'gate', 'gate': 'G', 'handoff': {'path': 'x.zip', 'kind': 'x'}}]),
                     'handoff')


# ================================================================================================= F5 progress ====
class MilestoneTests(unittest.TestCase):
    def setUp(self):
        from campaignops import progress as P
        self.P = P
        self.c = {'milestoneSeconds': 10, 'startupSeconds': 20, 'maxPhaseSeconds': 30}

    def test_monotonic_milestones_only(self):
        m = self.P.Milestones(self.c, 1000.0)
        self.assertEqual(m.deadline(), 1020.0)  # startup allowance
        self.assertEqual(m.observe({'kind': 'checkpoint', 'done': 1}, 1005.0)[0][0], 'milestone')
        self.assertEqual(m.deadline(), 1015.0)
        self.assertEqual(m.observe({'kind': 'checkpoint', 'done': 1}, 1008.0)[0][0], 'nonmonotonic')
        self.assertEqual(m.observe({'kind': 'progress', 'done': 0}, 1009.0)[0][0], 'nonmonotonic')
        self.assertEqual(m.observe({'kind': 'heartbeat', 'note': 'x'}, 1009.0), [])
        self.assertEqual(m.deadline(), 1015.0)
        self.assertFalse(m.overdue(1015.0))
        self.assertTrue(m.overdue(1015.1))
        self.assertEqual(m.observe({'kind': 'milestone', 'done': 2.5}, 1014.0)[0][0], 'milestone')
        self.assertEqual(m.deadline(), 1024.0)
        for bad in ({'kind': 'checkpoint', 'done': float('nan')}, {'kind': 'checkpoint', 'done': 'x'},
                    {'kind': 'checkpoint', 'done': True}):
            self.assertEqual(m.observe(bad, 1015.0)[0][0], 'nonmonotonic')

    def test_bounded_phase_once_per_milestone(self):
        m = self.P.Milestones(self.c, 0.0)
        m.observe({'kind': 'checkpoint', 'done': 1}, 5.0)
        ev = m.observe({'kind': 'phase', 'name': 'merge', 'expectSeconds': 100}, 6.0)
        self.assertEqual(ev[0][0], 'phase')
        self.assertEqual(m.deadline(), 36.0)  # bounded by maxPhaseSeconds 30
        ev = m.observe({'kind': 'phase', 'name': 'again', 'expectSeconds': 25}, 7.0)
        self.assertEqual(ev[0][0], 'phase-refused')
        self.assertEqual(m.deadline(), 36.0)
        m.observe({'kind': 'checkpoint', 'done': 2}, 30.0)
        self.assertEqual(m.deadline(), 40.0)

    def test_state_round_trip(self):
        m = self.P.Milestones(self.c, 0.0)
        m.observe({'kind': 'checkpoint', 'done': 3}, 4.0)
        m2 = self.P.Milestones(self.c, 0.0, m.state())
        self.assertEqual(m2.deadline(), m.deadline())
        self.assertEqual(m2.observe({'kind': 'checkpoint', 'done': 3}, 5.0)[0][0], 'nonmonotonic')

    def test_disabled_contract(self):
        m = self.P.Milestones({'milestoneSeconds': None}, 0.0)
        self.assertIsNone(m.deadline())
        self.assertFalse(m.overdue(10 ** 9))


class ClassifyStopReasonTests(unittest.TestCase):
    STAGE = M.normalize(base())['stages'][0]

    def test_new_stop_reasons(self):
        props = {'LoadState': 'loaded', 'Result': 'success'}
        cls = lambda stop, rec=None: C.classify(self.STAGE, rec or {'signal': 15}, props, stop, '')['class']  # noqa
        self.assertEqual(cls('no-progress'), 'stall')
        self.assertEqual(cls('disk-reserve'), 'resource')
        self.assertEqual(cls('disk-reserve', {'exitCode': 76}), 'resource')
        self.assertEqual(cls('budget-incident'), 'budget')
        self.assertEqual(cls('ledger-integrity'), 'integrity')
        self.assertEqual(cls('safe-stop'), 'safe-stopped')
        self.assertEqual(C.TERMINAL_OF['safe-stopped'], 'failed')


# ================================================================================================= F4 delivery ====
class SlowSink(http.server.BaseHTTPRequestHandler):
    delay = 0
    received = []

    def do_POST(self):  # noqa: N802
        n = int(self.headers.get('Content-Length', 0))
        self.rfile.read(n)
        if SlowSink.delay:
            time.sleep(SlowSink.delay)
        SlowSink.received.append(self.headers.get('X-Event-Id'))
        try:
            self.send_response(200)
            self.end_headers()
        except OSError:
            pass

    def log_message(self, *a):
        pass


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        SlowSink.delay, SlowSink.received = 0, []
        self.srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), SlowSink)
        self.srv.daemon_threads = True
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/t'
        self.root = tmpdir(self)

    def campaign(self, cid, state='complete'):
        d = os.path.join(self.root, cid)
        os.makedirs(d)
        U.atomic_write_json(os.path.join(d, 'identity.json'), {'campaign': cid})
        U.atomic_write_json(os.path.join(d, 'status.json'), {'campaign': cid, 'state': state})
        return d

    def test_root_pass_delivers_terminal_campaigns_once(self):
        d1, d2 = self.campaign('c1', 'complete'), self.campaign('c2', 'failed')
        N.enqueue(d1, self.root, 'c1', 'delivery-complete', '[c1] complete', 'm', key='gate')
        N.enqueue(d2, self.root, 'c2', 'blocker', '[c2] FAILED', 'm', key='fail')
        cfg = {'sinks': [{'name': 's', 'type': 'ntfy', 'url': self.url, 'attempts': 3, 'backoffScale': 0}]}
        r = N.deliver_root(self.root, config=cfg)
        self.assertEqual(r['sent'], 2)
        N.deliver_root(self.root, config=cfg)
        self.assertEqual(len(SlowSink.received), 2)
        self.assertEqual(sorted(os.listdir(os.path.join(d1, 'outbox'))), [])

    def test_pass_is_bounded_by_its_deadline(self):
        SlowSink.delay = 5
        d = self.campaign('c1')
        for i in range(6):
            N.enqueue(d, self.root, 'c1', 'blocker', f'[c1] t{i}', 'm', key=f'k{i}')
        cfg = {'deliveryPassSeconds': 2, 'sinks': [{'name': 's', 'type': 'ntfy', 'url': self.url, 'attempts': 3,
                                                    'backoffScale': 0, 'timeoutSeconds': 1}]}
        t0 = time.monotonic()
        r = N.deliver_root(self.root, config=cfg)
        took = time.monotonic() - t0
        self.assertLess(took, 2 + 1 + 0.8, r)
        self.assertGreaterEqual(r['errors'], 1)
        pend = [U.read_json(os.path.join(d, 'outbox', x)) for x in os.listdir(os.path.join(d, 'outbox'))]
        tried = [p for p in pend if p['attempts'].get('s', {}).get('tries')]
        self.assertTrue(all(p['attempts']['s']['tries'] >= 1 for p in tried))
        self.assertLess(len(tried), 6)  # the deadline stopped the pass before every entry was tried

    def test_tries_persisted_before_send_and_final_failure(self):
        d = self.campaign('c1')
        N.enqueue(d, self.root, 'c1', 'delivery-complete', '[c1] complete', 'm', key='gate')
        cfg = {'sinks': [{'name': 'dead', 'type': 'ntfy', 'url': 'http://127.0.0.1:9/x', 'attempts': 2,
                          'backoffScale': 0, 'timeoutSeconds': 1}]}
        N.deliver_root(self.root, config=cfg)
        N.deliver_root(self.root, config=cfg)
        log = U.read_jsonl(os.path.join(d, 'notifications.jsonl'))[0]
        errs = [x for x in log if x.get('state') == 'delivery-error']
        self.assertEqual([x['final'] for x in errs], [False, True])
        self.assertEqual(os.listdir(os.path.join(d, 'outbox')), [])
        N.deliver_root(self.root, config=cfg)  # nothing more is tried
        self.assertEqual(len([x for x in U.read_jsonl(os.path.join(d, 'notifications.jsonl'))[0]
                              if x.get('state') == 'delivery-error']), 2)

    def test_competing_passes_serialize(self):
        lock = U.FileLock(os.path.join(self.root, 'notify-delivery.lock'), timeout=0).acquire()
        try:
            self.assertEqual(N.deliver_root(self.root, config={'sinks': []}).get('skipped'), 'busy')
        finally:
            lock.release()

    def test_local_only_closes(self):
        d = self.campaign('c1')
        N.enqueue(d, self.root, 'c1', 'delivery-complete', '[c1] complete', 'm', key='gate')
        N.deliver_root(self.root, config={'sinks': []})
        self.assertEqual(os.listdir(os.path.join(d, 'outbox')), [])
        self.assertTrue(any(x.get('state') == 'closed' for x in U.read_jsonl(os.path.join(d, 'notifications.jsonl'))[0]))


# ================================================================================================= F3 ownership ===
class OwnershipTests(unittest.TestCase):
    def test_ownership_rules(self):
        from campaignops import safestop as SS
        att = {'unit': 'mtc-c1-work-a2', 'invocationId': 'abc', 'bootId': 'b1'}
        ok = SS.ownership('mtc-c1-', att, {'LoadState': 'loaded', 'ActiveState': 'active', 'InvocationID': 'abc'},
                          'b1')
        self.assertTrue(ok[0], ok)
        for props, boot, prefix in (({'ActiveState': 'active', 'InvocationID': 'zzz'}, 'b1', 'mtc-c1-'),
                                    ({'ActiveState': 'active', 'InvocationID': 'abc'}, 'b2', 'mtc-c1-'),
                                    ({'ActiveState': 'active', 'InvocationID': 'abc'}, 'b1', 'mtc-c2-'),
                                    ({'ActiveState': 'active', 'InvocationID': ''}, 'b1', 'mtc-c1-')):
            self.assertFalse(SS.ownership(prefix, att, props, boot)[0], (props, boot, prefix))
        self.assertFalse(SS.ownership('mtc-c1-', {**att, 'invocationId': None},
                                      {'ActiveState': 'active', 'InvocationID': 'abc'}, 'b1')[0])


# ================================================================================================= F6 disk ========
class DiskMetricTests(unittest.TestCase):
    def test_injected_metric_only_when_set(self):
        d = tmpdir(self)
        p = os.path.join(d, 'disk.json')
        U.atomic_write_json(p, {'availableBytes': 95 * 2 ** 30})
        old = os.environ.get('MT_CAMPAIGN_TEST_DISK_FILE')
        os.environ['MT_CAMPAIGN_TEST_DISK_FILE'] = p
        try:
            lvl, m = R.disk_level(d, 100, 120)
            self.assertEqual((lvl, m['availableBytes'], m.get('injected')), ('STOP', 95 * 2 ** 30, True))
            U.atomic_write_json(p, {'availableBytes': 110 * 2 ** 30})
            self.assertEqual(R.disk_level(d, 100, 120)[0], 'WARN')
        finally:
            if old is None:
                os.environ.pop('MT_CAMPAIGN_TEST_DISK_FILE', None)
            else:
                os.environ['MT_CAMPAIGN_TEST_DISK_FILE'] = old
        self.assertFalse(R.disk(d).get('injected'))
        self.assertEqual((R.DEFAULT_RESERVE_GIB, R.DEFAULT_WARN_GIB), (100, 120))


# ================================================================================================= handoff policy =
class HandoffPolicyTests(unittest.TestCase):
    def read(self, rel):
        with open(os.path.join(REPO, rel), encoding='utf-8') as f:
            return f.read()

    def test_policy_section_is_authoritative_and_complete(self):
        t = self.read('docs/research/CAMPAIGN_OPERATIONS.md')
        self.assertIn('Version 2.1.1', t)  # SD05 F1–F3 (was 'Version 2.1.0', OPS01B A1: was 'Version 2.0.0'): current
        self.assertIn('## 16. Handoff delivery', t)
        sec = t.split('## 16. Handoff delivery', 1)[1].split('\n## ', 1)[0]
        for phrase in ('every assignment', 'partial', 'blocked', 'SHA-256', 'fresh extraction',
                       'directly downloadable', 'attach', 'not a substitute', 'ready', 'attached in the conversation',
                       'task branch', 'main'):
            self.assertIn(phrase, sec, phrase)

    def test_policy_is_discoverable(self):
        for rel in ('CLAUDE.md', 'AGENTS.md', 'docs/claude/context-recovery.md', 'CONTRIBUTING.md',
                    'docs/research/STUDY_PROTOCOL_TEMPLATE.md', 'tools/campaign/README.md'):
            t = self.read(rel)
            self.assertIn('CAMPAIGN_OPERATIONS.md', t, rel)
            self.assertIn('§16', t, rel)


if __name__ == '__main__':
    unittest.main()
