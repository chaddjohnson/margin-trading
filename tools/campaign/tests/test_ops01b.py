"""OPS01B regression tests, frozen before the implementation (docs/engineering/campaign-operations-ops01b/PLAN.md).

Assertion-based conversions of the OPS01A independent review probes (F1/F2/F3/F6 and the terminal and time probes) and
the B1–B8 acceptance criteria. Labels: SIMULATED = systemd answers come from FakeSystemd in this process (no unit is
started, stopped or queried); everything else uses real files and real subprocesses (the synthetic fixture worker).
No market data, no GPU, no production state: every campaign lives in a temporary directory.

Run: python3 -B -W error::ResourceWarning -m unittest -v test_ops01b   (from tools/campaign/tests)
"""
import contextlib
import hashlib
import json
import multiprocessing
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
import zipfile
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(TOOL_DIR))
sys.path.insert(0, TOOL_DIR)

from campaignops import SCHEMA  # noqa: E402
from campaignops import budget as B  # noqa: E402
from campaignops import manifest as M  # noqa: E402
from campaignops import notify as N  # noqa: E402
from campaignops import safestop as SS  # noqa: E402
from campaignops import supervisor as SUP  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops import watchdog as W  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import atomic_write_json, boot_id, iso_of, read_json, read_jsonl  # noqa: E402

E = 'requestedEvaluations'
CAMPAIGN = os.path.join(TOOL_DIR, 'campaign.py')
WORKER = os.path.join(TOOL_DIR, 'fixtures', 'worker.py')
GiB = 2 ** 30
REAL_RUN = subprocess.run
WITNESS = 'budget.witness.json'


def setUpModule():
    # local-only notifications, whatever the developer's machine has configured
    os.environ['MT_CAMPAIGN_NOTIFY_CONFIG'] = os.path.join(tempfile.gettempdir(), 'mt-ops01b-no-such-notify-config.json')


def tmpdir(test):
    d = tempfile.TemporaryDirectory(prefix='mt-campaign-ops01b-')
    test.addCleanup(d.cleanup)
    return d.name


def write(p, data):
    with open(p, 'w') as f:
        f.write(json.dumps(data) + '\n')


def setup_campaign(test, caps=None, reserve=None, witness=False, budget_stage=True):
    """The OPS01A probe's scratch campaign (a stored manifest, identity and status; no unit)."""
    root = tmpdir(test)
    st = Store(root, 'review')
    os.makedirs(st.dir)
    work = {'id': 'work', 'command': ['/usr/bin/true'], 'progress': {'milestoneSeconds': 30},
            'timeouts': {'maxSeconds': 180}}
    if budget_stage:
        work['budget'] = {'reserve': reserve or {E: 80}}
        if (reserve or {}).get('gpuJobSeconds'):  # RF1: only a GPU-declaring stage reserves GPU-job time
            work['resources'] = {'gpu': {'vramMiB': 256}}
    m = M.normalize({'schema': SCHEMA, 'campaign': st.cid, 'workdir': st.dir,
                     'budget': {'caps': {E: 100} if caps is None else caps},
                     'stages': [work, {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]})
    write(st.p('manifest.json'), m)
    ident = {'campaign': st.cid, 'toolDir': TOOL_DIR, 'python': sys.executable,
             'manifestSha256': M.manifest_sha256(m), 'env': {'PATH': os.defpath, 'HOME': root}}
    if witness:
        ident['ledgerWitness'] = 1
    write(st.p('identity.json'), ident)
    if witness and hasattr(B, 'init_witness'):  # what `campaign.py init` does for a 2.1.0 campaign
        B.init_witness(st.dir)
    st.update(lambda x: x.update({'state': 'running', 'stateAt': iso_of(time.time()), 'current': None,
                                  'stages': {'work': {'state': 'running', 'attempts': []},
                                             'gate': {'state': 'pending', 'attempts': []}}}))
    with patch.object(S, 'show', return_value={}):
        sup = SUP.Supervisor(st)
    return st, sup


def events(st, kind=None):
    return [e for e in read_jsonl(st.p('events.jsonl'))[0] if kind is None or e.get('kind') == kind]


def sha256_of(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def notifications(st):
    return read_jsonl(st.p('notifications.jsonl'))[0]


class _Interrupted(BaseException):
    """A watchdog process that dies in the middle of its pass (SIGKILL, host stop): not an Exception."""


class FakeSystemd:
    """SIMULATED systemd: replaces subprocess.run for systemd-run / systemctl / loginctl only (everything else runs).
    A plan per unit says how each `systemd-run` of that unit behaves: ok | fail (definite error, exit 1) | timeout (no
    unit) | ok-timeout (the unit starts, the client times out) | interrupt (_Interrupted). `show_fail(unit)` makes
    `systemctl show` of that unit fail."""

    def __init__(self):
        self.units, self.calls, self.plans, self.n = {}, [], {}, 0
        self.show_fail = lambda unit: False

    def plan(self, unit, *behaviours):
        self.plans[unit] = list(behaviours)

    def starts(self, unit):
        return [c for c in self.calls if c == ('start', unit)]

    def active(self, unit, inv):
        self.units[unit] = {'LoadState': 'loaded', 'ActiveState': 'active', 'SubState': 'running', 'InvocationID': inv,
                            'MainPID': '0', 'ControlGroup': f'/fake/{unit}', 'Result': 'success'}

    def __call__(self, argv, *a, **kw):
        cp = lambda rc, out='', err='': subprocess.CompletedProcess(argv, rc, out, err)  # noqa: E731
        if not argv:
            return REAL_RUN(argv, *a, **kw)
        if argv[0] == S.SYSTEMD_RUN:
            unit = next(x.split('=', 1)[1] for x in argv if x.startswith('--unit='))
            self.calls.append(('start', unit))
            plan = self.plans.get(unit) or []
            beh = plan.pop(0) if len(plan) > 1 else (plan[0] if plan else 'ok')
            if beh == 'interrupt':
                raise _Interrupted()
            if beh == 'fail':
                return cp(1, '', 'Failed to start transient service unit: injected (simulated)')
            if beh == 'timeout':
                raise subprocess.TimeoutExpired(argv, kw.get('timeout'))
            self.n += 1
            self.active(unit, f'inv{self.n}')
            if beh == 'ok-timeout':
                raise subprocess.TimeoutExpired(argv, kw.get('timeout'))
            return cp(0)
        if argv[0] == S.SYSTEMCTL:
            sub = argv[2] if len(argv) > 2 else ''
            if sub == 'show':
                unit = argv[3]
                self.calls.append(('show', unit))
                if self.show_fail(unit):
                    return cp(1, '', 'Failed to get properties: injected (simulated)')
                props = self.units.get(unit, {'LoadState': 'not-found', 'ActiveState': 'inactive', 'SubState': 'dead',
                                              'InvocationID': '', 'Result': 'success'})
                want = [x.split('=', 1)[1] for x in argv if x.startswith('--property=')]
                return cp(0, ''.join(f'{k}={props.get(k, "")}\n' for k in want))
            if sub in ('stop', 'kill'):
                unit = argv[-1] if sub == 'kill' else argv[3]
                self.calls.append((sub, unit))
                if unit in self.units:
                    self.units[unit] = {**self.units[unit], 'ActiveState': 'failed', 'SubState': 'failed',
                                        'InvocationID': '', 'Result': 'signal'}
                return cp(0)
            if sub == 'list-units':
                pre = argv[-1].rstrip('*')
                return cp(0, ''.join(f'{u}.service loaded {p["ActiveState"]} {p["SubState"]} x\n'
                                     for u, p in self.units.items() if u.startswith(pre)))
            if sub == 'is-system-running':
                return cp(0, 'running\n')
            return cp(0)
        if argv[0] == '/usr/bin/loginctl':
            return cp(0, 'Linger=yes\n')
        return REAL_RUN(argv, *a, **kw)


@contextlib.contextmanager
def fake(fs):
    with patch.object(subprocess, 'run', fs), patch.object(N, 'deliver_root', return_value={}):
        yield fs


def run_passes(st, fs, n, start=None):
    """n watchdog passes at simulated 60 s intervals (the probe's rhythm); an _Interrupted pass is recorded as such."""
    start = start or time.time()
    out = []
    for i in range(n):
        with patch.object(W.time, 'time', return_value=start + 60 * i):
            try:
                out.append(W.run_pass(st.root))
            except _Interrupted:
                out.append('interrupted')
    return out


def live_attempt(st, fs, inv='live', **extra):
    unit = st.attempt_unit('work', 1)
    att = {'attempt': 1, 'unit': unit, 'state': 'running', **extra}
    st.update(lambda x: (x.update({'current': {'stage': 'work', 'attempt': 1}}),
                         x['stages']['work'].update({'state': 'running', 'attempts': [att]})))
    if inv:
        fs.active(unit, inv)
    return unit


# ============================================================================================ B1 relaunch bound ====
class B1RelaunchBoundTests(unittest.TestCase):
    """SIMULATED systemd. Probe F3 'restart limit': 7 failed relaunches at 60 s with a limit of 5."""

    def test_failed_relaunches_are_persisted_bounded_and_escalated(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        worker = live_attempt(st, fs)
        unit = st.supervisor_unit()
        fs.plan(unit, 'fail')
        with fake(fs):
            run_passes(st, fs, sup.mon['supervisorRestartLimit'] + 2)
        s = st.status()
        tries = (s.get('watchdog') or {}).get('restartAttempts') or []
        self.assertEqual(len(fs.starts(unit)), 5, 'no sixth relaunch within the window')
        self.assertEqual([t.get('state') for t in tries], ['failed'] * 5, tries)
        self.assertTrue(all(t.get('error') for t in tries), tries)
        self.assertEqual(s['state'], 'failed')
        self.assertTrue(events(st, 'watchdog-escalation'))
        self.assertTrue(any(n.get('kind') == 'blocker' for n in notifications(st)))
        # the live worker: never touched blindly — ownership cannot be verified (no InvocationID recorded) → critical
        self.assertEqual((s.get('critical') or {}).get('state'), 'unresolved', s.get('critical'))
        self.assertNotIn(('stop', worker), fs.calls)
        self.assertNotIn(('kill', worker), fs.calls)

    def test_interrupted_pass_counts(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        live_attempt(st, fs)
        unit = st.supervisor_unit()
        fs.plan(unit, 'interrupt', 'fail')
        with fake(fs):
            res = run_passes(st, fs, 8)
        self.assertEqual(res[0], 'interrupted')
        tries = (st.status().get('watchdog') or {}).get('restartAttempts') or []
        self.assertEqual(len(fs.starts(unit)), 5, 'the interrupted launch counts toward the limit')
        self.assertEqual([t.get('state') for t in tries], ['interrupted'] + ['failed'] * 4, tries)
        self.assertEqual(st.status()['state'], 'failed')

    def test_transient_failure_then_recovery(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        live_attempt(st, fs)
        unit = st.supervisor_unit()
        fs.plan(unit, 'fail', 'fail', 'ok')
        with fake(fs):
            run_passes(st, fs, 4)
        s = st.status()
        tries = (s.get('watchdog') or {}).get('restartAttempts') or []
        self.assertEqual(len(fs.starts(unit)), 3)
        self.assertEqual([t.get('state') for t in tries], ['failed', 'failed', 'started'], tries)
        self.assertEqual(s['state'], 'running')
        self.assertFalse(events(st, 'watchdog-escalation'))

    def test_hung_supervisor_relaunch_failures_bounded(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        unit = st.supervisor_unit()
        fs.active(unit, 'sup-hung')
        start = time.time()
        st.update(lambda x: x.update({'supervisorLaunch': {'at': iso_of(start - 1000), 'unit': unit,
                                                           'invocationId': 'sup-hung', 'reason': 'test'}}))
        fs.plan(unit, 'fail')
        with fake(fs):
            run_passes(st, fs, 7, start=start)
        s = st.status()
        tries = (s.get('watchdog') or {}).get('restartAttempts') or []
        self.assertIn(('stop', unit), fs.calls, 'the recognized hung supervisor is stopped')
        self.assertEqual(len(fs.starts(unit)), 5)
        self.assertIn('hung', tries[0].get('why', ''), tries)
        self.assertEqual(s['state'], 'failed')
        self.assertTrue(events(st, 'watchdog-escalation'))


# ============================================================================================ B2 uncertain launch ===
class B2UncertainLaunchTests(unittest.TestCase):
    """SIMULATED systemd (the real-unit cases are acceptance scenario s26)."""

    def launch(self, fs, **kw):
        st, sup = setup_campaign(self, **kw)
        rid, _ = sup.budget.reserve('work-a1', {E: 80}, owner={'stage': 'work', 'attempt': 1})
        stage = sup.m['stages'][0]
        with fake(fs), patch.object(SUP.Supervisor, 'notify'):
            sup.launch_attempt(stage, 1, stage['resources'], rid, 180, 'stage')
        return st, sup, rid, stage

    def att(self, st):
        return st.status()['stages']['work']['attempts'][-1]

    def evidence(self, st, att, inv, kind='started.json', **extra):
        adir = st.attempt_dir('work', att['attempt'])
        os.makedirs(adir, exist_ok=True)
        atomic_write_json(os.path.join(adir, kind), {'t': iso_of(time.time()), 'launchId': att.get('launchId'),
                                                     'invocationId': inv, 'bootId': boot_id(), 'campaign': st.cid,
                                                     'stage': 'work', 'attempt': att['attempt'], **extra})

    def test_post_launch_query_failure_keeps_attempt_reservation_and_adopts_on_evidence(self):
        fs = FakeSystemd()
        unit = None

        def show_fail(u):
            return u == unit and ('start', u) in fs.calls
        fs.show_fail = show_fail
        root_probe = setup_campaign(self)[0]
        unit = root_probe.attempt_unit('work', 1)
        st, sup, rid, stage = self.launch(fs)
        s = st.status()
        att = self.att(st)
        self.assertEqual(s['current'], {'stage': 'work', 'attempt': 1}, 'the attempt is not erased')
        self.assertEqual(att.get('state'), 'uncertain', att)
        self.assertTrue(att.get('launchId'), att)
        t = sup.budget.totals()
        self.assertIn(rid, t['open'], 'an uncertain launch never releases its reservation')
        self.assertEqual(t['spent'], {})
        self.assertNotIn(s['state'], ('failed', 'blocked'))
        with fake(fs):  # the property read still fails: bounded wait, nothing decided
            sup.step(st.status())
        self.assertEqual(self.att(st).get('state'), 'uncertain')
        self.assertIn(rid, sup.budget.totals()['open'])
        fs.show_fail = lambda u: False
        self.evidence(st, att, fs.units[unit]['InvocationID'])
        with fake(fs):
            sup.step(st.status())
        a2 = self.att(st)
        self.assertEqual((a2.get('state'), a2.get('invocationId')), ('running', fs.units[unit]['InvocationID']), a2)
        self.assertTrue(events(st, 'attempt-adopted'))

    def test_definite_non_start_releases_zero(self):
        fs = FakeSystemd()
        st0 = setup_campaign(self)[0]
        fs.plan(st0.attempt_unit('work', 1), 'fail')
        st, sup, rid, stage = self.launch(fs)
        s = st.status()
        settle = [e for e in sup.budget.entries() if e['kind'] == 'settle' and e['id'] == rid]
        self.assertEqual(len(settle), 1)
        self.assertEqual((settle[0]['charged'], settle[0]['outcome']), ({E: 0}, 'not-started'))
        self.assertEqual((s['state'], s['current'], self.att(st)['state']), ('failed', None, 'ended'))

    def test_timeout_is_uncertain_until_proven(self):
        fs = FakeSystemd()
        st0 = setup_campaign(self)[0]
        fs.plan(st0.attempt_unit('work', 1), 'timeout')
        st, sup, rid, stage = self.launch(fs)
        self.assertEqual(self.att(st).get('state'), 'uncertain')
        self.assertIn(rid, sup.budget.totals()['open'])
        with fake(fs):
            sup.step(st.status())  # within the grace: no unit, no evidence — still undecided
        self.assertEqual(self.att(st).get('state'), 'uncertain')
        st.update(lambda x: x['stages']['work']['attempts'][-1].update({'launchAt': iso_of(time.time() - 3600)}))
        with fake(fs):
            sup.step(st.status())  # beyond the grace: no unit and no launch evidence → proven non-execution
        settle = [e for e in sup.budget.entries() if e['kind'] == 'settle' and e['id'] == rid]
        self.assertEqual([x['charged'] for x in settle], [{E: 0}])
        self.assertEqual(st.status()['state'], 'failed')

    def starting(self, st, fs, inv, launch_id='L-test', age=3600):
        unit = st.attempt_unit('work', 1)
        att = {'attempt': 1, 'unit': unit, 'state': 'starting', 'launchId': launch_id, 'bootId': boot_id(),
               'startedAt': iso_of(time.time() - age), 'launchAt': iso_of(time.time() - age), 'reservation': None}
        st.update(lambda x: (x.update({'current': {'stage': 'work', 'attempt': 1}}),
                             x['stages']['work'].update({'state': 'running', 'attempts': [att]})))
        if inv:
            fs.active(unit, inv)
        return unit, att

    def test_reconcile_never_adopts_by_name_alone(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        unit, att = self.starting(st, fs, 'inv-unknown')
        with fake(fs):
            sup.reconcile()
        s = st.status()
        self.assertEqual((s.get('critical') or {}).get('state'), 'unresolved', 'no launch evidence: not adopted')
        self.assertNotEqual(self.att(st).get('state'), 'running')
        self.assertNotIn(('stop', unit), fs.calls)

    def test_reconcile_adopts_with_matching_evidence(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        unit, att = self.starting(st, fs, 'inv-mine')
        self.evidence(st, att, 'inv-mine')
        with fake(fs):
            sup.reconcile()
        a = self.att(st)
        self.assertEqual((a.get('state'), a.get('invocationId')), ('running', 'inv-mine'), a)
        self.assertNotEqual((st.status().get('critical') or {}).get('state'), 'unresolved')

    def test_foreign_replacement_is_critical_and_untouched(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        unit, att = self.starting(st, fs, 'inv-foreign')
        self.evidence(st, att, 'inv-original')
        with fake(fs):
            sup.reconcile()
        self.assertEqual((st.status().get('critical') or {}).get('state'), 'unresolved')
        self.assertFalse([c for c in fs.calls if c[0] in ('stop', 'kill') and c[1] == unit])

    def test_ended_with_evidence_settles_once(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        rid, _ = sup.budget.reserve('work-a1', {E: 80}, owner={'stage': 'work', 'attempt': 1})
        unit, att = self.starting(st, fs, None)
        st.update(lambda x: x['stages']['work']['attempts'][-1].update({'state': 'uncertain', 'reservation': rid}))
        att = self.att(st)
        self.evidence(st, att, 'inv-gone')
        self.evidence(st, att, 'inv-gone', kind='exit.json', exitCode=0, signal=None)
        adir = st.attempt_dir('work', 1)
        with open(os.path.join(adir, 'progress.jsonl'), 'w') as f:
            f.write(json.dumps({'kind': 'usage', 'amounts': {E: 30}}) + '\n')
        with fake(fs), patch.object(SUP.Supervisor, 'notify'):
            sup.step(st.status())
            sup.step(st.status())
        closes = [e for e in sup.budget.entries() if e['kind'] in ('settle', 'reconcile') and e['id'] == rid]
        self.assertEqual([c['charged'] for c in closes], [{E: 30}], 'trustworthy actuals, settled once')

    def test_unsupervised_uncertain_attempt_safe_stopped_by_evidence(self):
        st, sup = setup_campaign(self)
        fs = FakeSystemd()
        unit, att = self.starting(st, fs, 'inv-7')
        st.update(lambda x: (x['stages']['work']['attempts'][-1].update({'state': 'uncertain'}),
                             x.update({'state': 'failed', 'stateAt': iso_of(time.time() - 3600)})))
        self.evidence(st, att, 'inv-7')
        with fake(fs):
            r = W.check_campaign(st, time.time(), True)
        self.assertEqual(r, 'safe-stop-requested', r)
        self.assertEqual((st.status().get('safeStop') or {}).get('phase'), 'grace')
        self.assertTrue(os.path.exists(os.path.join(st.attempt_dir('work', 1), 'STOP_REQUESTED')))


# ============================================================================================ B3 ledger meaning ====
def _settled_ledger(test, caps=None):
    d = tmpdir(test)
    b = B.Budget(d, caps or {E: 100})
    rid, _ = b.reserve('one', {E: 80})
    b.settle(rid, {E: 80}, 'complete')
    return d, b


def _rows(b):
    with open(b.path) as f:
        return [json.loads(x) for x in f]


def _write_rows(b, rows):
    with open(b.path, 'w') as f:
        f.write(''.join(json.dumps(r) + '\n' for r in rows))


class B3LedgerTests(unittest.TestCase):
    def assertBlocks(self, b, msg):
        self.assertEqual(b.check()[0], 'corrupt', msg)
        with self.assertRaises(B.LedgerCorrupt, msg=msg):
            b.reserve('two', {E: 100})

    def test_probe_faults_block_new_work(self):
        """Probe F1 contradiction / empty / missing: a used ledger that lost spend must block new work."""
        for fault in ('contradiction', 'empty', 'missing'):
            d, b = _settled_ledger(self)
            if fault == 'contradiction':
                rows = _rows(b)
                rows[1]['charged'][E] = 0  # actual still says 80
                _write_rows(b, rows)
            elif fault == 'empty':
                with open(b.path, 'wb'):
                    pass
            else:
                os.unlink(b.path)
            self.assertBlocks(B.Budget(d, {E: 100}), fault)

    def test_valid_prefix_truncation_and_rollback(self):
        d, b = _settled_ledger(self)
        r2, _ = b.reserve('two', {E: 10})
        rows = _rows(b)
        _write_rows(b, rows[:1])  # an older valid boundary
        self.assertBlocks(B.Budget(d, {E: 100}), 'rollback to the first record')

    def test_inconsistent_records_rejected(self):
        cases = {
            'charged differs from actual': lambda r: r[1].update({'charged': {E: 70}}),
            'telemetry lies (missing but actual given)': lambda r: r[1].update({'telemetry': 'missing'}),
            'settle names another job': lambda r: r[1].update({'job': 'someone-else'}),
            'partial without reserved-for': lambda r: r[1].update({'actual': {}, 'chargedReservedFor': []}),
            'reservation lacks a capped counter': lambda r: r[0].update({'amounts': {}}),
            'reconcile below the reservation': lambda r: r.__setitem__(1, {
                't': 'x', 'kind': 'reconcile', 'id': r[0]['id'], 'job': 'one', 'outcome': 'interrupted',
                'charged': {E: 5}, 'telemetry': 'missing'}),
        }
        for name, mutate in cases.items():
            d, b = _settled_ledger(self)
            rows = _rows(b)
            mutate(rows)
            _write_rows(b, rows)
            for f in os.listdir(d):  # the semantic check alone (no witness in play)
                if f.startswith('budget.witness'):
                    os.unlink(os.path.join(d, f))
            self.assertBlocks(B.Budget(d, {E: 100}), name)

    def test_duplicate_json_key_in_ledger(self):
        d, b = _settled_ledger(self)
        with open(b.path) as f:
            text = f.read()
        first, rest = text.split('\n', 1)
        first = first[:-1] + ',"job":"other"}'  # a duplicate "job" key
        with open(b.path, 'w') as f:
            f.write(first + '\n' + rest)
        for f in os.listdir(d):
            if f.startswith('budget.witness'):
                os.unlink(os.path.join(d, f))
        self.assertBlocks(B.Budget(d, {E: 100}), 'duplicate key')

    def test_interrupted_write_one_record_caught_up(self):
        d, b = _settled_ledger(self)
        wp = os.path.join(d, WITNESS)
        self.assertTrue(os.path.exists(wp), 'the witness exists from the first mutation on')
        with open(wp, 'rb') as f:
            before = f.read()
        r2, _ = b.reserve('two', {E: 10})
        with open(wp, 'wb') as f:  # crash between the ledger append and the witness write
            f.write(before)
        t = B.Budget(d, {E: 100}).totals()
        self.assertEqual(t['open'], [r2])
        self.assertEqual(read_json(wp)['records'], 3)
        # two records beyond the witness: a rollback of the witness or lost evidence → refused
        with open(wp, 'rb') as f:
            three = f.read()
        b.settle(r2, {E: 10}, 'complete')
        b.reserve('three', {E: 5})
        with open(wp, 'wb') as f:
            f.write(three)
        self.assertBlocks(B.Budget(d, {E: 100}), 'two records beyond the witness')

    def test_first_mutation_interrupted(self):
        d = tmpdir(self)
        b = B.Budget(d, {E: 100})
        b.reserve('one', {E: 10})
        wp = os.path.join(d, WITNESS)
        w = read_json(wp)
        atomic_write_json(wp, {**w, 'records': 0, 'bytes': 0, 'sha256': hashlib.sha256(b'').hexdigest(),
                               'lastId': None})
        self.assertEqual(len(B.Budget(d, {E: 100}).totals()['open']), 1, 'one complete record caught up')

    def test_campaign_witness_required(self):
        root = tmpdir(self)
        wd = tmpdir(self)
        mp = os.path.join(wd, 'm.json')
        write(mp, {'schema': SCHEMA, 'campaign': 'wit', 'workdir': wd, 'budget': {'caps': {E: 100}},
                   'storage': {'optOut': {'kind': 'test-fixture', 'reason': 'policy 2.2.0 fixture: no research outputs (SM02)'}},
                   'stages': [{'id': 'a', 'command': ['/usr/bin/true']}, {'id': 'g', 'kind': 'gate', 'gate': 'G'}]})
        cli = lambda *a: REAL_RUN([sys.executable, '-I', '-B', CAMPAIGN, '--root', root] + list(a),  # noqa: E731
                                  capture_output=True, text=True, timeout=120)
        self.assertEqual(cli('init', mp).returncode, 0)
        cdir = os.path.join(root, 'wit')
        self.assertEqual(read_json(os.path.join(cdir, 'identity.json')).get('ledgerWitness'), 1)
        rid = cli('budget', 'reserve', 'wit', '--job', 'j', '--amount', f'{E}=80').stdout.strip()
        self.assertEqual(cli('budget', 'settle', 'wit', '--reservation', rid, '--amount', f'{E}=80').returncode, 0)
        for f in ('budget.jsonl', WITNESS):
            os.unlink(os.path.join(cdir, f))
        self.assertEqual(cli('budget', 'check', 'wit').returncode, 4, 'both files gone: still detected')
        self.assertEqual(cli('budget', 'reserve', 'wit', '--job', 'k', '--amount', f'{E}=100').returncode, 4)

    def test_first_use_restart_and_idempotent_retry(self):
        d = tmpdir(self)
        b = B.Budget(d, {E: 100})
        self.assertEqual(b.check(), ('ok', ''))
        rid, _ = b.reserve('one', {E: 40})
        b.settle(rid, {E: 30}, 'complete')
        b2 = B.Budget(d, {E: 100})  # a clean restart
        self.assertEqual(b2.totals()['spent'], {E: 30})
        self.assertTrue(b2.settle(rid, {E: 30}, 'complete').get('already'))
        self.assertEqual(b2.check(), ('ok', ''))

    def test_concurrent_reservations(self):
        d = tmpdir(self)
        B.Budget(d, {E: 50}).check()
        ctx = multiprocessing.get_context('fork')
        q = ctx.Queue()
        ps = [ctx.Process(target=_reserve_one, args=(d, i, q)) for i in range(10)]
        for p in ps:
            p.start()
        for p in ps:
            p.join(60)
        res = [q.get(timeout=10) for _ in ps]
        q.close()
        q.join_thread()
        self.assertEqual(sum(1 for r in res if r == 'ok'), 5, res)
        b = B.Budget(d, {E: 50})
        self.assertEqual(b.check(), ('ok', ''))
        self.assertEqual(b.totals()['committed'][E], 50)
        self.assertEqual(read_json(os.path.join(d, WITNESS))['records'], 5)

    def test_legacy_ledger_without_witness_stays_usable(self):
        d = tmpdir(self)
        with open(os.path.join(d, 'budget.jsonl'), 'w') as f:
            f.write(json.dumps({'t': 'x', 'kind': 'reserve', 'id': 'r1', 'job': 'j', 'amounts': {E: 50},
                                'owner': {}}) + '\n')
            f.write(json.dumps({'t': 'x', 'kind': 'settle', 'id': 'r1', 'job': 'j', 'outcome': 'complete',
                                'actual': {E: 20}, 'charged': {E: 20}, 'chargedReservedFor': []}) + '\n')
        b = B.Budget(d, {E: 100})
        self.assertEqual(b.totals()['spent'][E], 20)
        b.reserve('k', {E: 10})
        self.assertFalse(os.path.exists(os.path.join(d, WITNESS)), 'a legacy ledger is never witnessed behind an '
                                                                    'older snapshot')


def _reserve_one(d, i, q):
    try:
        B.Budget(d, {E: 50}).reserve(f'j{i}', {E: 10})
        q.put('ok')
    except B.BudgetRefused:
        q.put('refused')
    except Exception as e:  # pragma: no cover - reported
        q.put(f'{type(e).__name__}: {e}')


# ============================================================================================ B4 checkpoint tails ==
class B4CheckpointTailTests(unittest.TestCase):
    """Real subprocesses (the synthetic fixture worker); the supervisor's checkpoint gate called directly."""

    def prepare(self, jobs=6, reserve=True):
        st, sup = setup_campaign(self)
        ck = st.checkpoint_dir('work')
        os.makedirs(ck)
        env = dict(PATH=os.defpath, HOME=st.root, MT_TOOL=CAMPAIGN, MT_CAMPAIGN_ID=st.cid, MT_CAMPAIGN_DIR=st.dir,
                   MT_STAGE='work', MT_CHECKPOINT_DIR=ck, MT_PROGRESS_FILE=os.path.join(st.dir, 'progress.jsonl'),
                   MT_CAMPAIGN_NOTIFY_CONFIG=os.environ['MT_CAMPAIGN_NOTIFY_CONFIG'])
        cmd = [sys.executable, '-I', '-B', WORKER, '--jobs', str(jobs), '--job-seconds', '0',
               '--output', os.path.join(st.dir, 'out.json')] + (['--reserve', f'{E}=10'] if reserve else [])
        stage = dict(sup.m['stages'][0], resume='continue', budget=None,
                     checkpoint={'verify': {'command': cmd + ['--verify-checkpoint']}})
        return st, sup, ck, env, cmd, stage

    def run_worker(self, cmd, env, *extra, attempt=1, resume=False):
        return REAL_RUN(cmd + list(extra), env=dict(env, MT_ATTEMPT=str(attempt), MT_RESUME='1' if resume else '0'),
                        capture_output=True, text=True, timeout=120)

    def kinds(self, sup):
        out = {}
        for e in sup.budget.entries():
            out.setdefault(e['kind'], []).append(e)
        return out

    def history(self, done):
        return {'attempts': [{'attempt': 1, 'state': 'ended', 'progress': {'done': done,
                                                                         'checkpoint': f'job-{done - 1:04d}'}}]}

    def test_probe_missing_tail_stops_before_duplicate_work(self):
        st, sup, ck, env, cmd, stage = self.prepare()
        cp = self.run_worker(cmd, env, '--fail', '1:3:exit=75')
        self.assertEqual(cp.returncode, 75, cp.stdout + cp.stderr)
        os.unlink(os.path.join(ck, 'job-0002.json'))
        ok, resume = sup.checkpoint_gate(stage, self.history(3), 2)
        self.assertFalse(ok, 'a recorded 3-job high-water mark is never resumed at 2')
        self.assertEqual(len(self.kinds(sup)['reserve']), 3, 'no additional reservation')
        cp = self.run_worker(cmd, env, attempt=2, resume=True)  # the worker's own resume check refuses too
        self.assertEqual(cp.returncode, 70, cp.stdout)
        self.assertEqual(len(self.kinds(sup)['reserve']), 3)

    def test_multiple_trailing_records_lost(self):
        st, sup, ck, env, cmd, stage = self.prepare()
        self.assertEqual(self.run_worker(cmd, env, '--fail', '1:3:exit=75').returncode, 75)
        for j in (1, 2):
            os.unlink(os.path.join(ck, f'job-{j:04d}.json'))
        self.assertFalse(sup.checkpoint_gate(stage, self.history(3), 2)[0])

    def test_lost_tail_without_ledger_caught_by_high_water_mark(self):
        st, sup, ck, env, cmd, stage = self.prepare(reserve=False)
        self.assertEqual(self.run_worker(cmd, env, '--fail', '1:3:exit=75').returncode, 75)
        os.unlink(os.path.join(ck, 'job-0002.json'))
        self.assertFalse(sup.checkpoint_gate(stage, self.history(3), 2)[0])

    def test_inconsistent_final_record(self):
        st, sup, ck, env, cmd, stage = self.prepare(jobs=3)
        self.assertEqual(self.run_worker(cmd, env).returncode, 0)
        p1, p2 = (os.path.join(ck, f'job-{j:04d}.json') for j in (1, 2))
        r1, r2 = read_json(p1), read_json(p2)
        r2 = {k: v for k, v in r2.items() if k != 'check'}
        r2['reservation'] = r1['reservation']  # bound to job 1's reservation
        r2['check'] = hashlib.sha256(json.dumps(r2, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        os.chmod(p2, 0o644)
        write(p2, r2)
        ok, detail = sup.verify_checkpoint(stage, 'final', 1)
        self.assertFalse(ok, detail)

    def test_valid_interrupted_case_six_jobs_sixty_evaluations(self):
        st, sup, ck, env, cmd, stage = self.prepare()
        self.assertEqual(self.run_worker(cmd, env, '--fail', '1:3:exit=75').returncode, 75)
        ok, resume = sup.checkpoint_gate(stage, self.history(3), 2)
        self.assertEqual((ok, resume), (True, True))
        cp = self.run_worker(cmd, env, attempt=2, resume=True)
        self.assertEqual(cp.returncode, 0, cp.stdout + cp.stderr)
        ok, detail = sup.verify_checkpoint(stage, 'final', 2)
        self.assertTrue(ok, detail)
        k = self.kinds(sup)
        done = [e['job'] for e in k['settle'] if e['outcome'] == 'complete']
        self.assertEqual(sorted(done), [f'work-job-{j}' for j in range(6)], 'six distinct jobs, none twice')
        self.assertEqual(sup.budget.totals()['spent'][E], 60)

    def test_kill_between_record_and_settle(self):
        st, sup, ck, env, cmd, stage = self.prepare()
        cp = self.run_worker(cmd, env, '--fail', '1:2:kill-after-record')
        self.assertEqual(cp.returncode, -9, cp.stdout + cp.stderr)
        self.assertEqual(len(sup.budget.reconcile(lambda o: False)), 1)  # the dead attempt's open reservation
        ok, resume = sup.checkpoint_gate(stage, self.history(2), 2)
        self.assertEqual((ok, resume), (True, True))
        self.assertEqual(self.run_worker(cmd, env, attempt=2, resume=True).returncode, 0)
        self.assertTrue(sup.verify_checkpoint(stage, 'final', 2)[0])
        k = self.kinds(sup)
        self.assertEqual(len(k['reserve']), 6, 'the recorded job 2 is not run again')
        self.assertEqual(sup.budget.totals()['spent'][E], 60)

    def test_interrupted_charge_is_not_completion(self):
        st, sup, ck, env, cmd, stage = self.prepare()
        cp = self.run_worker(cmd, env, '--fail', '1:2:kill-after-reserve')
        self.assertEqual(cp.returncode, -9, cp.stdout + cp.stderr)
        sup.budget.reconcile(lambda o: False)
        ok, resume = sup.checkpoint_gate(stage, self.history(2), 2)
        self.assertEqual((ok, resume), (True, True))
        self.assertEqual(self.run_worker(cmd, env, attempt=2, resume=True).returncode, 0)
        self.assertTrue(sup.verify_checkpoint(stage, 'final', 2)[0])
        k = self.kinds(sup)
        self.assertEqual((len(k['reserve']), len(k['reconcile'])), (7, 1))
        self.assertEqual(len([e for e in k['settle'] if e['outcome'] == 'complete']), 6)
        self.assertEqual(sup.budget.totals()['spent'][E], 70, 'the interrupted attempt\'s cost is kept')


# ============================================================================================ B5 inputs ===========
class B5InputTests(unittest.TestCase):
    def cli(self, *args, env=None):
        return REAL_RUN([sys.executable, '-I', '-B', CAMPAIGN] + [str(a) for a in args], capture_output=True,
                        text=True, env=env, timeout=60)

    def test_cli_duplicate_amount_reserve_refused_unrecorded(self):
        st, sup = setup_campaign(self)
        before = sup.budget.entries()
        for pair in ((f'{E}=50', f'{E}=50'), (f'{E}=120', f'{E}=0')):
            cp = self.cli('--root', st.root, 'budget', 'reserve', st.cid, '--job', 'j', '--amount', pair[0],
                          '--amount', pair[1])
            self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        self.assertEqual(sup.budget.entries(), before)

    def test_cli_duplicate_amount_settle_probe(self):
        """Probe F1 'duplicate CLI amount': 120 then 0 must never become a clean zero."""
        st, sup = setup_campaign(self)
        rid, _ = sup.budget.reserve('one', {E: 80})
        cp = self.cli('--root', st.root, 'budget', 'settle', st.cid, '--reservation', rid, '--amount', f'{E}=120',
                      '--amount', f'{E}=0')
        self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        s = [e for e in sup.budget.entries() if e['kind'] == 'settle']
        self.assertEqual(len(s), 1)
        self.assertEqual((s[0]['telemetry'], s[0]['charged']), ('malformed', {E: 120}), s[0])
        self.assertIn(E, s[0].get('invalid') or {})
        self.assertEqual(sup.budget.check()[0], 'incident')
        self.assertEqual(sup.budget.totals()['spent'][E], 120)

    def test_duplicate_json_keys(self):
        root, wd = tmpdir(self), tmpdir(self)
        mp = os.path.join(wd, 'm.json')
        good = json.dumps({'schema': SCHEMA, 'campaign': 'dup', 'workdir': wd, 'budget': {'caps': {E: 100}},
                           'stages': [{'id': 'a', 'command': ['/usr/bin/true']},
                                      {'id': 'g', 'kind': 'gate', 'gate': 'G'}]})
        with open(mp, 'w') as f:
            f.write(good.replace('{"caps": {"requestedEvaluations": 100}}',
                                 '{"caps": {"requestedEvaluations": 100, "requestedEvaluations": 1000000}}'))
        cp = self.cli('--root', root, 'init', mp)
        self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        self.assertIn('duplicate', (cp.stdout + cp.stderr).lower())
        pf = os.path.join(wd, 'p.jsonl')
        cp = self.cli('helper', 'progress', '--file', pf, '--json', '{"kind": "usage", "amounts": {"a": 1, "a": 2}}')
        self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        self.assertFalse(os.path.exists(pf) and os.path.getsize(pf))

    def test_duplicate_usage_keys_charge_the_maximum(self):
        st, sup = setup_campaign(self)
        rid, _ = sup.budget.reserve('one', {E: 80})
        adir = st.attempt_dir('work', 1)
        os.makedirs(adir)
        with open(os.path.join(adir, 'progress.jsonl'), 'w') as f:
            f.write('{"kind": "usage", "amounts": {"requestedEvaluations": 120, "requestedEvaluations": 0}}\n')
        actual, conflicts = SUP.read_usage(adir)
        e = sup.budget.settle(rid, actual, 'complete', conflicts=conflicts)
        self.assertEqual((e['telemetry'], e['charged']), ('malformed', {E: 120}))

    def disk(self, test_free_gib, peak, wd):
        dp = os.path.join(wd, 'disk.json')
        write(dp, {'availableBytes': test_free_gib * GiB})
        return self.cli('helper', 'disk-admit', '--campaign-dir', wd, '--peak-gib', peak,
                        env=dict(PATH=os.defpath, HOME=wd, MT_CAMPAIGN_TEST_DISK_FILE=dp))

    def test_disk_admit_probe_and_controls(self):
        """Probe F6: 95 GiB free; peaks 0, −10 and NaN must all prevent work; bad input ≠ resource refusal."""
        st, sup = setup_campaign(self)
        wd = st.dir
        cp = self.disk(95, '0', wd)
        self.assertEqual(cp.returncode, 77, cp.stdout)
        self.assertIn('REFUSED', cp.stdout)
        for bad in ('-10', 'nan', 'NaN', 'inf', '-inf', 'true', '', 'abc', '1e999'):
            cp = self.disk(95, bad, wd)
            self.assertEqual(cp.returncode, 2, (bad, cp.stdout, cp.stderr))
            self.assertIn('invalid', (cp.stdout + cp.stderr).lower(), bad)
        cp = self.disk(250, '10', wd)
        self.assertEqual(cp.returncode, 0, cp.stdout)
        self.assertIn('OK', cp.stdout)
        cp = self.disk(115, '0', wd)
        self.assertEqual(cp.returncode, 0, cp.stdout)
        self.assertIn('WARN', cp.stdout)
        cp = self.disk(130, '20.5', wd)
        self.assertEqual(cp.returncode, 0, cp.stdout)
        self.assertIn('WARN', cp.stdout)

    def test_manifest_disk_values(self):
        def norm(res=None, stage_res=None):
            s = {'id': 'a', 'command': ['/usr/bin/true']}
            if stage_res is not None:
                s['resources'] = stage_res
            return M.normalize({'schema': SCHEMA, 'campaign': 'disk', 'workdir': '/tmp', 'resources': res or {},
                                'stages': [s, {'id': 'g', 'kind': 'gate', 'gate': 'G'}]})
        for bad in (-10, float('nan'), float('inf'), True, '5', None):
            with self.assertRaises(M.ManifestError, msg=repr(bad)):
                norm(stage_res={'diskPeakGiB': bad})
        for res in ({'diskReserveGiB': 50}, {'diskReserveGiB': float('nan')}, {'diskWarnGiB': 110},
                    {'diskReserveGiB': 150, 'diskWarnGiB': 140}, {'diskReserveGiB': True}):
            with self.assertRaises(M.ManifestError, msg=repr(res)):
                norm(res=res)
        self.assertEqual(norm(stage_res={'diskPeakGiB': 30.5})['stages'][0]['resources']['diskPeakGiB'], 30.5)
        self.assertEqual(norm(res={'diskReserveGiB': 273, 'diskWarnGiB': 293})['resources']['diskReserveGiB'], 273)

    def test_stage_admission_bad_peak_fails_closed_without_launch(self):
        st, sup = setup_campaign(self, budget_stage=False)
        m = sup.m
        m['stages'][0]['resources']['diskPeakGiB'] = -10  # a legacy or hand-edited stored manifest
        dp = os.path.join(st.dir, 'disk.json')
        write(dp, {'availableBytes': 95 * GiB})
        big = {'totalBytes': 512 * GiB, 'availableBytes': 400 * GiB}
        with patch.dict(os.environ, {'MT_CAMPAIGN_TEST_DISK_FILE': dp}), \
                patch.object(SUP.R, 'host_memory', return_value=big), \
                patch.object(SUP.Supervisor, 'launch_attempt') as la, patch.object(SUP.Supervisor, 'notify'):
            sup.admit_and_launch(m['stages'][0], st.status())
        la.assert_not_called()
        s = st.status()
        self.assertEqual(s['state'], 'failed', s.get('stateReason'))
        self.assertIn('invalid', s['stateReason'].lower())

    def test_fixture_stops_on_every_nonzero_helper_result(self):
        st, sup = setup_campaign(self)
        dp = os.path.join(st.dir, 'disk.json')
        write(dp, {'availableBytes': 95 * GiB})
        env = dict(PATH=os.defpath, HOME=st.root, MT_TOOL=CAMPAIGN, MT_PYTHON=sys.executable, MT_CAMPAIGN_ID=st.cid,
                   MT_CAMPAIGN_DIR=st.dir, MT_STAGE='work', MT_CHECKPOINT_DIR=os.path.join(st.dir, 'ck'),
                   MT_CAMPAIGN_TEST_DISK_FILE=dp)
        out = os.path.join(st.dir, 'out.json')
        for peak, extra, want in (('-10', [], 70), ('nan', [], 70), ('-10', ['--ignore-stop'], 70), ('0', [], 77)):
            cp = REAL_RUN([sys.executable, '-I', '-B', WORKER, '--jobs', '2', '--job-seconds', '0', '--output', out,
                           '--disk-admit-peak-gib', peak] + extra, env=env, capture_output=True, text=True, timeout=60)
            self.assertEqual(cp.returncode, want, (peak, extra, cp.stdout))
            self.assertNotIn('job 0 done', cp.stdout)
            self.assertFalse(os.path.exists(out))


# ============================================================================================ B6 terminal gate =====
class B6GateTests(unittest.TestCase):
    def ready(self, caps=None, reserve=None, witness=True, budget_stage=True):
        st, sup = setup_campaign(self, caps=caps, reserve=reserve, witness=witness, budget_stage=budget_stage)
        os.makedirs(st.stage_dir('work'), exist_ok=True)
        write(st.p('stages', 'work', 'complete.json'), {'stage': 'work', 'campaign': st.cid, 'outputs': []})
        st.update(lambda x: x['stages']['work'].update({'state': 'complete'}))
        return st, sup

    def gate(self, st, sup):
        with patch.object(S, 'list_units', return_value=[]):
            sup.step(st.status())
        return st.status()

    def assertRejected(self, st, s, state):
        self.assertEqual(s['state'], state, s.get('stateReason'))
        self.assertFalse(os.path.exists(st.p('terminal.json')), 'no success marker')
        self.assertFalse(os.path.exists(st.p('handoff-pending.json')), 'no handoff-ready state')
        self.assertFalse([n for n in notifications(st) if n.get('kind') == 'delivery-complete'],
                         'no success notification')
        self.assertFalse(events(st, 'gate-reached'))

    def test_probe_open_incident_overrun(self):
        """Probe 'isolated gate': 120 spent against 100 with an open incident must not complete."""
        st, sup = self.ready(witness=False)
        rid, _ = sup.budget.reserve('one', {E: 80})
        sup.budget.settle(rid, {E: 120}, 'complete')
        self.assertRejected(st, self.gate(st, sup), 'blocked')

    def test_acknowledged_cap_breach_still_rejected(self):
        st, sup = self.ready()
        rid, _ = sup.budget.reserve('one', {E: 80})
        sup.budget.settle(rid, {E: 120}, 'complete')
        for i in sup.budget.totals()['incidents']:
            sup.budget.acknowledge(i['id'], 'owner', 'reviewed')
        s = self.gate(st, sup)
        self.assertNotEqual(s['state'], 'complete')
        self.assertRejected(st, s, s['state'])
        self.assertEqual(sup.budget.totals()['spent'][E], 120, 'records stay truthful')

    def test_acknowledged_overrun_within_cap_completes(self):
        st, sup = self.ready(reserve={E: 50})
        rid, _ = sup.budget.reserve('one', {E: 50})
        sup.budget.settle(rid, {E: 60}, 'complete')
        for i in sup.budget.totals()['incidents']:
            sup.budget.acknowledge(i['id'], 'owner', 'reviewed: within the cap')
        s = self.gate(st, sup)
        self.assertEqual(s['state'], 'complete', s.get('stateReason'))
        term = read_json(st.p('terminal.json'))
        self.assertTrue(term['budget']['acknowledgedIncidents'])

    def test_exact_cap_completion_closes_the_ledger(self):
        st, sup = self.ready(reserve={E: 100})
        rid, _ = sup.budget.reserve('one', {E: 100})
        sup.budget.settle(rid, {E: 100}, 'complete')
        s = self.gate(st, sup)
        self.assertEqual(s['state'], 'complete', s.get('stateReason'))
        self.assertTrue(os.path.exists(st.p('terminal.json')))
        self.assertEqual(sup.budget.entries()[-1]['kind'], 'close')
        b = B.Budget.for_campaign(st.dir)
        with self.assertRaises(B.BudgetError):
            b.reserve('late', {E: 0})
        with self.assertRaises(B.BudgetError):
            b.charge('late', {E: 0})
        with self.assertRaises(B.BudgetError):
            b.settle(rid, {E: 90}, 'complete')
        self.assertEqual(b.totals()['spent'][E], 100)

    def test_uncapped_completes(self):
        st, sup = self.ready(caps={}, budget_stage=False)
        s = self.gate(st, sup)
        self.assertEqual(s['state'], 'complete', s.get('stateReason'))

    def test_missing_telemetry_completes_conservatively(self):
        st, sup = self.ready()
        rid, _ = sup.budget.reserve('one', {E: 80})
        sup.budget.settle(rid, None, 'complete')
        s = self.gate(st, sup)
        self.assertEqual(s['state'], 'complete', s.get('stateReason'))
        self.assertEqual(read_json(st.p('terminal.json'))['budget']['spent'][E], 80)

    def test_malformed_telemetry_rejected(self):
        st, sup = self.ready()
        rid, _ = sup.budget.reserve('one', {E: 80})
        sup.budget.settle(rid, {E: 'abc'}, 'complete')
        self.assertRejected(st, self.gate(st, sup), 'blocked')

    def test_open_reservation_rejected(self):
        st, sup = self.ready()
        sup.budget.reserve('outstanding', {E: 10})
        self.assertRejected(st, self.gate(st, sup), 'blocked')

    def test_ledger_deleted_rejected(self):
        st, sup = self.ready()
        rid, _ = sup.budget.reserve('one', {E: 80})
        sup.budget.settle(rid, {E: 80}, 'complete')
        os.unlink(sup.budget.path)
        self.assertRejected(st, self.gate(st, sup), 'failed')

    def test_attempt_reservation_missing_from_ledger_rejected(self):
        st, sup = self.ready(witness=False)
        st.update(lambda x: x['stages']['work'].update({'attempts': [{'attempt': 1, 'state': 'ended',
                                                                      'reservation': 'r-lost'}]}))
        self.assertRejected(st, self.gate(st, sup), 'failed')

    def test_unresolved_launch_rejected(self):
        st, sup = self.ready()
        st.update(lambda x: x['stages']['work'].update({'attempts': [{'attempt': 1, 'state': 'uncertain',
                                                                      'unit': st.attempt_unit('work', 1)}]}))
        s = self.gate(st, sup)
        self.assertNotEqual(s['state'], 'complete')
        self.assertRejected(st, s, s['state'])


# ============================================================================================ B7 elapsed time ======
class B7ElapsedTimeTests(unittest.TestCase):
    def run_fixture(self, job_seconds, reserve, jobs):
        st, sup = setup_campaign(self, caps={'gpuJobSeconds': 100}, budget_stage=False)
        env = dict(PATH=os.defpath, HOME=st.root, MT_TOOL=CAMPAIGN, MT_CAMPAIGN_ID=st.cid, MT_CAMPAIGN_DIR=st.dir,
                   MT_STAGE='work', MT_CHECKPOINT_DIR=os.path.join(st.dir, 'checkpoints'))
        cp = REAL_RUN([sys.executable, '-I', '-B', WORKER, '--jobs', str(jobs), '--job-seconds', str(job_seconds),
                       '--reserve', f'gpuJobSeconds={reserve}', '--output', os.path.join(st.dir, 'out.json')],
                      env=env, capture_output=True, text=True, timeout=60)
        return cp, B.Budget.for_campaign(st.dir)

    def test_probe_overrun_reported_truthfully_and_stops_admission(self):
        cp, b = self.run_fixture(0.20, 0.05, 2)
        settles = [e for e in b.entries() if e['kind'] == 'settle']
        self.assertEqual(len(settles), 1, cp.stdout)
        got = settles[0]['actual']['gpuJobSeconds']
        self.assertGreaterEqual(got, 0.20)
        self.assertLess(got, 5.0)
        self.assertEqual(settles[0]['charged']['gpuJobSeconds'], got)
        self.assertIn('overrun', {i['reason'] for i in b.totals()['incidents']})
        self.assertEqual(cp.returncode, 3, 'job 1 is refused while the incident is open')

    def test_ordinary_under_budget(self):
        cp, b = self.run_fixture(0.05, 2, 2)
        self.assertEqual(cp.returncode, 0, cp.stdout + cp.stderr)
        settles = [e for e in b.entries() if e['kind'] == 'settle']
        self.assertEqual(len(settles), 2)
        for e in settles:
            self.assertGreaterEqual(e['actual']['gpuJobSeconds'], 0.05)
            self.assertLess(e['actual']['gpuJobSeconds'], 2)
        self.assertEqual(b.totals()['incidents'], [])

    def test_source_measures_monotonic_and_never_clips(self):
        with open(WORKER) as f:
            src = f.read()
        self.assertIn('time.monotonic()', src)
        self.assertNotIn('min(v, round(wall', src)


# ============================================================================================ B8 handoff ===========
def _zip(path, files, manifest='sums', top='bundle'):
    """A handoff-shaped ZIP: files under top/, with a SHA256SUMS (or none / a wrong one)."""
    with zipfile.ZipFile(path, 'w') as z:
        sums = []
        for rel, data in files.items():
            z.writestr(f'{top}/{rel}', data)
            sums.append(f'{hashlib.sha256(data).hexdigest()}  {rel}\n')
        if manifest == 'sums':
            z.writestr(f'{top}/SHA256SUMS', ''.join(sums))
        elif manifest == 'wrong':
            z.writestr(f'{top}/SHA256SUMS', ''.join(sums).replace(sums[0][:8], '00000000'))
        elif manifest == 'partial':
            z.writestr(f'{top}/SHA256SUMS', ''.join(sums[1:]))


class B8HandoffTests(unittest.TestCase):
    def test_policy_section(self):
        with open(os.path.join(REPO, 'docs/research/CAMPAIGN_OPERATIONS.md'), encoding='utf-8') as f:
            t = f.read()
        self.assertIn('Version 2.1.1', t)  # SD05 F1–F3: the policy's current version (was 'Version 2.1.0')
        sec = t.split('## 16. Handoff delivery', 1)[1].split('\n## ', 1)[0]
        for phrase in ('-partial-handoff', '-blocked-handoff', 'never overwrit', 'interim', 'limitation',
                       'smaller parts', 'pending', 'Git', 'manifest', 'CRC', 'fresh extraction', 'attached in the '
                       'conversation', 'ready'):
            self.assertIn(phrase, sec, phrase)

    def test_verify_zip_checks_its_manifest_on_extraction(self):
        d = tmpdir(self)
        files = {'a.txt': b'alpha\n', 'sub/b.txt': b'beta\n'}
        good = os.path.join(d, 'x-handoff.zip')
        _zip(good, files)
        self.assertTrue(SUP.verify_zip(good)[0], SUP.verify_zip(good))
        for kind in ('none', 'wrong', 'partial'):
            p = os.path.join(d, f'{kind}-handoff.zip')
            _zip(p, files, manifest=kind)
            ok, why, _n = SUP.verify_zip(p)
            self.assertFalse(ok, kind)

    def test_register_naming_and_no_overwrite(self):
        root, wd = tmpdir(self), tmpdir(self)
        mp = os.path.join(wd, 'm.json')
        write(mp, {'schema': SCHEMA, 'campaign': 'hand', 'workdir': wd,
                   'storage': {'optOut': {'kind': 'test-fixture', 'reason': 'policy 2.2.0 fixture: no research outputs (SM02)'}},
                   'stages': [{'id': 'a', 'command': ['/usr/bin/true']}, {'id': 'g', 'kind': 'gate', 'gate': 'G'}]})
        cli = lambda *a: REAL_RUN([sys.executable, '-I', '-B', CAMPAIGN, '--root', root] + list(a),  # noqa: E731
                                  capture_output=True, text=True, timeout=60)
        self.assertEqual(cli('init', mp).returncode, 0)
        files = {'a.txt': b'alpha\n'}
        wrong = os.path.join(wd, 'task-handoff.zip')
        _zip(wrong, files)
        self.assertEqual(cli('handoff', 'register', 'hand', '--path', wrong, '--kind', 'partial').returncode, 2)
        self.assertEqual(cli('handoff', 'register', 'hand', '--path', wrong, '--kind', 'blocked').returncode, 2)
        p1 = os.path.join(wd, 'task-partial-handoff.zip')
        _zip(p1, files)
        self.assertEqual(cli('handoff', 'register', 'hand', '--path', p1, '--kind', 'partial').returncode, 0)
        h = sha256_of(p1)
        self.assertEqual(cli('handoff', 'mark-delivered', 'hand', '--sha256', h, '--note', 'attached (test)')
                         .returncode, 0)
        _zip(p1, {'a.txt': b'changed\n'})  # rebuilt in place: an overwrite of delivered evidence
        self.assertEqual(cli('handoff', 'register', 'hand', '--path', p1, '--kind', 'partial').returncode, 2)
        p2 = os.path.join(wd, 'task-partial-handoff-2.zip')
        _zip(p2, {'a.txt': b'second interim\n'})
        self.assertEqual(cli('handoff', 'register', 'hand', '--path', p2, '--kind', 'partial').returncode, 0)
        recs = read_jsonl(os.path.join(root, 'hand', 'handoff-deliveries.jsonl'))[0]
        self.assertEqual([r['sha256'] for r in recs], [h], 'the earlier delivery record is kept')


if __name__ == '__main__':
    unittest.main()
