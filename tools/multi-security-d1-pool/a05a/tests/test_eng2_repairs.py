"""MSD1 A05A offline continuation (review 2, §3A–C): unit tests of the repaired runner_v2 pieces, beside the review-2
regression harness. They cover:
  - the Python schedules mirror the TypeScript ones (context.ts);
  - the cumulative approval caps (limits, byItem, byKind, byBackend, jobs, elapsedSeconds, maxTriesPerJob);
  - the matrix checked against its independent pins (SD05 freeze, door pins, derived line items, duplicates);
  - job subsets, EA namespaces and the CPU-reference variant (no gate, 0 GPU-job seconds, its own backend rules);
  - the usage verdicts for CPU-reference jobs.
No market data, GPU or systemd."""
import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

A05A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import runner_v2 as R  # noqa: E402

NODE = os.environ.get('A05A_NODE') or shutil.which('node')
MSHA = R.sha_file(R.MATRIX_FILE)
SUB = ['a05a-C19-SD05-38-seeded', 'a05a-C19-SD05-38-unseeded', 'a05a-C19-SD05-38-plain', 'a05a-C19-SD05-38-confirm']


def matrix():
    with open(R.MATRIX_FILE) as f:
        return json.load(f)


def ap(**kw):
    d = {'schema': R.APPROVAL_SCHEMA, 'fixture': True, 'schedule': 'mini', 'scope': R.parse_scope('C19:SD05-38'),
         'matrixSha256': MSHA, 'limits': {'requestedEvaluations': 10 ** 6, 'gpuJobSeconds': 10 ** 5},
         'perJobGpuSeconds': {'search': 120, 'confirmation': 120}}
    d.update(kw)
    return d


class ScheduleMirror(unittest.TestCase):
    def test_python_schedules_equal_the_typescript_ones(self):
        js = ("import path from 'node:path'; const C = await import(path.join(process.argv[1], "
              "'src/multi-security-d1-pool-a05a/context.ts')); const o = {}; for (const [k, v] of "
              "Object.entries(C.SCHEDULES)) { const s = v.schedule; o[k] = { version: v.version, core: "
              "C.coreRequested(s), selection: C.selectionRequested(s), perConfirmed: C.perConfirmedOf(s), pooledK: "
              "s.pooledK, nbhd: s.nbhd.families * s.nbhd.n }; } console.log(JSON.stringify(o));")
        cp = subprocess.run([NODE, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                             '--input-type=module', '-e', js, R.REPO], capture_output=True, text=True,
                            env=dict(os.environ, GPU_POLICY_PURPOSE='parity-test'))
        self.assertEqual(cp.returncode, 0, cp.stderr[-800:])
        ts = json.loads(cp.stdout)
        for k, S in R.SCHEDULES.items():
            for f in ('version', 'core', 'selection', 'perConfirmed', 'pooledK', 'nbhd'):
                self.assertEqual(S[f], ts[k][f], f'{k}.{f}')
        self.assertEqual((R.SCHEDULES['mini']['core'], R.SCHEDULES['mini']['selection'], R.SCHEDULES['mini']['pooledK'],
                          R.SCHEDULES['mini']['perConfirmed']), (352, 64, 4, 34))


class Caps(unittest.TestCase):
    def setUp(self):
        self.plan = R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', 'mini', None, None, None,
                              {SUB[0]: 'I1', SUB[1]: 'I1', SUB[2]: 'I2', SUB[3]: 'I3'})
        self.job = self.plan['jobs'][0]

    def refusal(self, a, entries=(), ledger=(), t=1):
        return R.cap_refusal(self.plan, a, list(entries), list(ledger), self.job, t)

    def test_reservations_are_the_mini_bounds(self):
        b = {j['job']: R.reservation_of(j, ap())['requestedEvaluations'] for j in self.plan['jobs']}
        self.assertEqual(b, {SUB[0]: 445, SUB[1]: 445, SUB[2]: 445, SUB[3]: 136 + 6 + 29 + 102})

    def test_limits_hold_for_all_remaining_mandatory_work(self):
        self.assertIsNone(self.refusal(ap(limits={'requestedEvaluations': 3 * 445 + 273, 'gpuJobSeconds': 480})))
        self.assertIn('approval cap requestedEvaluations',
                      self.refusal(ap(limits={'requestedEvaluations': 3 * 445 + 272, 'gpuJobSeconds': 480})))
        self.assertIn('approval cap gpuJobSeconds',
                      self.refusal(ap(limits={'requestedEvaluations': 10 ** 6, 'gpuJobSeconds': 479})))

    def test_by_item_by_kind_by_backend(self):
        self.assertIsNone(self.refusal(ap(caps={'byItem': {'I1': {'requestedEvaluations': 890}}})))
        self.assertIn('byItem cap I1', self.refusal(ap(caps={'byItem': {'I1': {'requestedEvaluations': 889}}})))
        self.assertIn('byKind cap confirmation',
                      self.refusal(ap(caps={'byKind': {'confirmation': {'requestedEvaluations': 272}}})))
        self.assertIn('byBackend cap gpu', self.refusal(ap(caps={'byBackend': {'gpu': {'requestedEvaluations': 1000}}})))
        self.assertIsNone(self.refusal(ap(caps={'byBackend': {'cpu': {'requestedEvaluations': 1}}})))

    def test_job_count_elapsed_and_tries(self):
        self.assertIsNone(self.refusal(ap(caps={'jobs': 4})))
        self.assertIn('job-count cap', self.refusal(ap(caps={'jobs': 3})))
        # 4 remaining deadlines of 120 + 12 s grace
        self.assertIsNone(self.refusal(ap(caps={'elapsedSeconds': 4 * R.deadline_of(120)})))
        self.assertIn('elapsed cap', self.refusal(ap(caps={'elapsedSeconds': 4 * R.deadline_of(120) - 1})))
        self.assertIsNone(self.refusal(ap(caps={'maxTriesPerJob': 2}), t=2))
        self.assertIn('try 3 > 2', self.refusal(ap(caps={'maxTriesPerJob': 2}), t=3))

    def ledger(self, *tries):
        """reserve (+ settle at the full reservation) entries for (job, n) pairs: n tries of the job"""
        out, k = [], 0
        for job, n in tries:
            amt = R.reservation_of(next(j for j in self.plan['jobs'] if j['job'] == job), ap())
            for t in range(1, n + 1):
                k += 1
                out.append({'kind': 'reserve', 'id': f'r{k}', 'job': f'{job}-a{t}-t{t}', 'amounts': amt})
                out.append({'kind': 'settle', 'id': f'r{k}', 'charged': amt})
        return out

    def test_planned_tries_keep_room_for_an_interrupted_control(self):
        # SUB[1] is a control interrupted on purpose: 2 planned tries; all four jobs need 5 reservations of room
        a = ap(plannedTries={SUB[1]: 2}, limits={'requestedEvaluations': 4 * 445 + 273, 'gpuJobSeconds': 600})
        self.assertIsNone(self.refusal(a))
        a['limits']['requestedEvaluations'] -= 1
        self.assertIn('approval cap requestedEvaluations', self.refusal(a))
        self.assertIn('approval cap gpuJobSeconds',
                      self.refusal(ap(plannedTries={SUB[1]: 2}, limits={'requestedEvaluations': 10 ** 6, 'gpuJobSeconds': 599})))
        # without plannedTries the old room (one try per remaining job) is unchanged
        self.assertIsNone(self.refusal(ap(limits={'requestedEvaluations': 3 * 445 + 273, 'gpuJobSeconds': 480})))
        self.assertIn('job-count cap', self.refusal(ap(plannedTries={SUB[1]: 2}, caps={'jobs': 4})))
        self.assertIsNone(self.refusal(ap(plannedTries={SUB[1]: 2}, caps={'jobs': 5})))
        self.assertIn('elapsed cap', self.refusal(ap(plannedTries={SUB[1]: 2},
                                                    caps={'elapsedSeconds': 5 * R.deadline_of(120) - 1})))

    def test_one_neutral_retry_across_the_package(self):
        a = ap(plannedTries={SUB[1]: 2}, caps={'retries': 1})
        # the control's planned second try is not a retry
        self.assertIsNone(R.cap_refusal(self.plan, a, [], self.ledger((SUB[1], 1)), self.plan['jobs'][1], 2))
        # one retry of SUB[0] is allowed, a second (anywhere in the package) is refused
        self.assertIsNone(self.refusal(a, ledger=self.ledger((SUB[0], 1)), t=2))
        self.assertIn('neutral retry 2', self.refusal(a, ledger=self.ledger((SUB[0], 2)), t=3))
        self.assertIn('neutral retry 2', R.cap_refusal(self.plan, a, [], self.ledger((SUB[0], 2), (SUB[1], 2)),
                                                       self.plan['jobs'][1], 3))
        # retryPool: retries of another plan's job (sharing the ledger) count against this one
        other = 'a05a-C19-SD05-38-unseeded-cpuref'
        b = ap(plannedTries={SUB[1]: 2}, caps={'retries': 1}, retryPool=SUB + [other])
        # a planned second try of another plan's job is not a retry once plannedTries names it (pool-wide)
        c = ap(plannedTries={SUB[1]: 2, other: 2}, caps={'retries': 1}, retryPool=SUB + [other])
        led = [{'kind': 'reserve', 'id': 'x1', 'job': f'{other}-a1-t1', 'amounts': {}},
               {'kind': 'reserve', 'id': 'x2', 'job': f'{other}-a2-t2', 'amounts': {}}]
        self.assertIsNone(self.refusal(a, ledger=led + self.ledger((SUB[0], 1)), t=2))
        self.assertIn('neutral retry 2', self.refusal(b, ledger=led + self.ledger((SUB[0], 1)), t=2))
        self.assertIsNone(self.refusal(c, ledger=led + self.ledger((SUB[0], 1)), t=2))
        self.assertIn('0 allowed', self.refusal(ap(caps={'retries': 0}), ledger=self.ledger((SUB[0], 1)), t=2))

    def test_deadline_grace(self):
        self.assertEqual([R.deadline_of(x) for x in (10, 120, 1000)], [15, 132, 1060])

    def test_approval_shape_of_caps(self):
        p = R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', 'mini')
        with tempfile.TemporaryDirectory() as td:
            for bad in ({'byBackend': {'tpu': {'requestedEvaluations': 1}}}, {'jobs': 0}, {'unknown': 1},
                        {'byItem': {'I1': {'requestedEvaluations': -1}}}, {'retries': -1}, {'retries': True}):
                f = os.path.join(td, 'a.json')
                with open(f, 'w') as fh:
                    json.dump(ap(caps=bad), fh)
                with self.assertRaises(R.Refusal, msg=str(bad)):
                    R.check_approval(f, 'synthetic', p, os.path.join(td, 'res'))
            for extra in ({'plannedTries': {SUB[0]: 0}}, {'plannedTries': {'a05a-C21-SD05-01-plain': 2}},
                          {'plannedTries': [2]}, {'retryPool': ['x']}, {'retryPool': [SUB[0]]}):
                f = os.path.join(td, 'b.json')
                with open(f, 'w') as fh:
                    json.dump(ap(**extra), fh)
                with self.assertRaises(R.Refusal, msg=str(extra)):
                    R.check_approval(f, 'synthetic', p, os.path.join(td, 'res'))
            f = os.path.join(td, 'c.json')
            with open(f, 'w') as fh:
                json.dump(ap(plannedTries={SUB[1]: 2}, caps={'retries': 1}, retryPool=SUB), fh)
            R.check_approval(f, 'synthetic', p, os.path.join(td, 'res'))


class Pins(unittest.TestCase):
    def problems(self, mutate):
        m = matrix()
        mutate(m)
        return R.validate_matrix(m)

    def test_the_frozen_matrix_is_clean(self):
        self.assertEqual(R.validate_matrix(matrix()), [])

    def test_door_pin_tamper(self):
        def f(m):
            m['search'][0]['doorPins']['DE']['sha256'] = '0' * 64
        P = self.problems(f)
        self.assertTrue(any('pin' in p.lower() for p in P), P[:3])

    def test_door_pin_session_count_tamper(self):
        def f(m):
            m['search'][0]['doorPins']['DE']['sessions'] += 1
        self.assertTrue(self.problems(f))

    def test_line_item_tamper(self):
        def f(m):
            m['confirmation'][0]['requested']['concentrationReruns'] += 1
        self.assertTrue(self.problems(f))

    def test_duplicate_membership(self):
        def f(m):
            j = next(j for j in m['search'] if len(j['books']) >= 2)
            j['books'] = [j['books'][0]] * len(j['books'])
        self.assertTrue(self.problems(f))


class SubsetsAndCpuReference(unittest.TestCase):
    def test_subset_needs_the_three_arms_of_a_confirmation(self):
        with self.assertRaises(R.Refusal):
            R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', 'mini', 'ea', None, [SUB[0], SUB[3]])
        p = R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', 'mini', 'ea', None, SUB)
        self.assertEqual([j['job'] for j in p['jobs']], [x.replace('a05a-', 'a05a-ea-') for x in SUB])
        self.assertEqual({j['matrixJob'] for j in p['jobs']}, set(SUB))

    def test_ea_namespace_is_mini_only(self):
        with self.assertRaises(R.Refusal):
            R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', 'full', 'ea')

    def test_cpuref_jobs_have_no_gate_and_no_gpu_seconds(self):
        p = R.plan_of(R.MATRIX_FILE, 'C19:SD05-38', 'mini', 'ea', 'cpuref', SUB)
        a = ap(variant='cpuref', namespace='ea', perJobWallSeconds={'search': 300, 'confirmation': 300})
        for j in p['jobs']:
            self.assertTrue(j['job'].endswith('-cpuref'))
            self.assertEqual(j['requested']['gate'], 0)
            self.assertEqual(R.reservation_of(j, a)['gpuJobSeconds'], 0)
            self.assertEqual(R.wall_limit_of(j, a), 300)
        self.assertEqual(R.reservation_of(p['jobs'][0], a)['requestedEvaluations'], 416)
        self.assertEqual(R.reservation_of(p['jobs'][3], a)['requestedEvaluations'], 136 + 6 + 102)

    def test_cpuref_usage_verdicts(self):
        amt = {'requestedEvaluations': 416, 'gpuJobSeconds': 0}
        self.assertIsNone(R.usage_verdict({'requestedEvaluations': 409, 'gpuJobSeconds': 0}, amt, True))
        self.assertEqual(R.usage_verdict({'requestedEvaluations': 409, 'gpuJobSeconds': 3}, amt, True)[0],
                         'failed;usage-implausible;uncertain')
        self.assertEqual(R.usage_verdict({'requestedEvaluations': 0, 'gpuJobSeconds': 0}, amt, True)[0],
                         'failed;usage-implausible;uncertain')
        # a GPU job reporting no gate or no seconds is implausible as before
        self.assertEqual(R.usage_verdict({'requestedEvaluations': 20, 'gpuJobSeconds': 1},
                                         {'requestedEvaluations': 445, 'gpuJobSeconds': 120})[0],
                         'failed;usage-implausible;uncertain')

    def test_backend_and_variant_rules(self):
        with tempfile.TemporaryDirectory() as td:
            def refused(backend, **kw):
                a = ap(**kw)
                f = os.path.join(td, 'a.json')
                with open(f, 'w') as fh:
                    json.dump(a, fh)
                p = R.plan_from_approval(R.MATRIX_FILE, 'C19:SD05-38', a)
                try:
                    R.check_approval(f, backend, p, os.path.join(td, 'res'))
                    return None
                except R.Refusal as x:
                    return str(x)
            cpu = dict(namespace='ea', variant='cpuref', jobs=SUB,
                       perJobWallSeconds={'search': 300, 'confirmation': 300})
            self.assertIsNone(refused('synthetic', **cpu))
            self.assertIn('perJobWallSeconds', refused('synthetic', **{k: v for k, v in cpu.items()
                                                                       if k != 'perJobWallSeconds'}))
            self.assertIn('never runs on the official', refused('official', **dict(cpu, fixture=False)))
            self.assertIn('only a CPU-reference plan', refused('cpu-reference', namespace='ea', fixture=False))
            self.assertIn('decision record', refused('cpu-reference', **dict(cpu, fixture=False)))

    def test_one_plan_for_run_verify_and_analyze(self):
        a = ap(namespace='ea', jobs=SUB, items={SUB[0]: 'EA-1'})
        p1 = R.plan_from_approval(R.MATRIX_FILE, 'C19:SD05-38', a)
        p2 = R.plan_from_approval(R.MATRIX_FILE, 'C19:SD05-38', copy.deepcopy(a))
        self.assertEqual(p1['planSha256'], p2['planSha256'])
        self.assertNotEqual(p1['planSha256'],
                            R.plan_from_approval(R.MATRIX_FILE, 'C19:SD05-38', ap(namespace='ea'))['planSha256'])


if __name__ == '__main__':
    unittest.main()
