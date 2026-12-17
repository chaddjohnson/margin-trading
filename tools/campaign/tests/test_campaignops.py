"""Unit tests for tools/campaign (stdlib unittest; no systemd units, no market data, no GPU).

Run: python3 -I -B -m unittest discover -s tools/campaign/tests -v
The real-systemd acceptance matrix is tools/campaign/acceptance/run_acceptance.py.
"""
import http.server
import hashlib
import json
import multiprocessing
import os
import signal
import subprocess
import sys
import tempfile
import threading
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
sys.path.insert(0, TOOL_DIR)

from campaignops import budget as B  # noqa: E402
from campaignops import classify as C  # noqa: E402
from campaignops import forecast as F  # noqa: E402
from campaignops import manifest as M  # noqa: E402
from campaignops import notify as N  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import util as U  # noqa: E402

FIXTURES = os.path.join(TOOL_DIR, 'fixtures')


def tmpdir(test):
    d = tempfile.TemporaryDirectory(prefix='mt-campaign-test-')
    test.addCleanup(d.cleanup)
    return d.name


def base_manifest(wd, **over):
    m = {'schema': 'mt-campaign/1', 'campaign': 'unit-test', 'workdir': wd,
         'stages': [{'id': 'a', 'command': ['/usr/bin/true']},
                    {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]}
    m.update(over)
    return m


# ===================================================================================================== util ===
class UtilTests(unittest.TestCase):
    def test_atomic_json_and_partial_jsonl(self):
        d = tmpdir(self)
        p = os.path.join(d, 'x.json')
        U.atomic_write_json(p, {'a': 1}, mode=0o444)
        self.assertEqual(U.read_json(p), {'a': 1})
        self.assertEqual(os.stat(p).st_mode & 0o777, 0o444)
        self.assertEqual([f for f in os.listdir(d) if 'tmp' in f], [])
        j = os.path.join(d, 'e.jsonl')
        U.append_jsonl(j, {'n': 1})
        U.append_jsonl(j, {'n': 2})
        with open(j, 'a') as f:
            f.write('{"n": 3, "trunc')  # a writer died mid-line
        recs, off = U.read_jsonl(j)
        self.assertEqual([r['n'] for r in recs], [1, 2])
        recs2, _ = U.read_jsonl(j, off)
        self.assertEqual(recs2, [])

    def test_lock_busy_and_released_by_sigkill(self):
        d = tmpdir(self)
        lp = os.path.join(d, 'l.lock')
        code = ('import sys,time; sys.path.insert(0, sys.argv[1]); from campaignops.util import FileLock; '
                'l = FileLock(sys.argv[2], timeout=5).acquire(); print("held", flush=True); time.sleep(60)')
        p = subprocess.Popen([sys.executable, '-I', '-B', '-c', code, TOOL_DIR, lp], stdout=subprocess.PIPE, text=True)
        self.addCleanup(lambda: p.poll() is None and p.kill())
        self.assertEqual(p.stdout.readline().strip(), 'held')
        with self.assertRaises(U.LockBusy):
            U.FileLock(lp, timeout=0).acquire()
        p.send_signal(signal.SIGKILL)
        p.wait()
        p.stdout.close()
        lk = U.FileLock(lp, timeout=2).acquire()  # the kernel released it: no stale lock, no PID check
        lk.release()

    def test_sizes_and_ids(self):
        self.assertEqual(U.parse_size('44G'), 44 * 2 ** 30)
        self.assertEqual(U.parse_size('512M'), 512 * 2 ** 20)
        self.assertEqual(U.stable_id('a', 1), U.stable_id('a', 1))
        self.assertNotEqual(U.stable_id('a', 1), U.stable_id('a', 2))
        self.assertEqual(U.ts_of(U.iso_of(1700000000.25)), 1700000000.25)


# ===================================================================================================== manifest =
class ManifestTests(unittest.TestCase):
    def test_valid_defaults(self):
        m = M.normalize(base_manifest('/tmp'))
        self.assertEqual(m['monitor']['heartbeatSeconds'], 15)
        self.assertEqual(m['retry']['max'], 3)
        self.assertEqual(m['retry']['backoffSeconds'], [60, 120, 300])
        self.assertEqual(m['resources']['diskReserveGiB'], 100)
        self.assertEqual(m['resources']['diskWarnGiB'], 120)
        self.assertEqual(m['monitor']['watchdogIntervalSeconds'], 60)
        self.assertEqual(M.manifest_sha256(m), M.manifest_sha256(M.normalize(base_manifest('/tmp'))))

    def assertProblem(self, raw, fragment):
        with self.assertRaises(M.ManifestError) as cm:
            M.normalize(raw)
        self.assertTrue(any(fragment in p for p in cm.exception.problems), cm.exception.problems)

    def test_rejections(self):
        self.assertProblem(base_manifest('/tmp', monitor={'heartbeatSeconds': 90}), 'at most 60')
        self.assertProblem(base_manifest('/tmp', stages=[{'id': 'a', 'command': ['true']},
                                                         {'id': 'g', 'kind': 'gate', 'gate': 'G'}]), 'absolute')
        self.assertProblem(base_manifest('/tmp', stages=[{'id': 'a', 'command': ['/usr/bin/true']}]), 'exactly one gate')
        self.assertProblem(base_manifest('/tmp', stages=[{'id': 'g', 'kind': 'gate', 'gate': 'G'},
                                                         {'id': 'a', 'command': ['/usr/bin/true']}]), 'exactly one gate')
        self.assertProblem(base_manifest('/tmp', retry={'classes': ['integrity']}), 'never be retried')
        self.assertProblem(base_manifest('/tmp', stages=[
            {'id': 'a', 'command': ['/usr/bin/true'], 'memoryRetry': [{'memoryMax': '64G'}]},
            {'id': 'g', 'kind': 'gate', 'gate': 'G'}]), 'above the work slice')
        self.assertProblem(base_manifest('/tmp', stages=[
            {'id': 'a', 'command': ['/usr/bin/true', '${MT_SECRET}']}, {'id': 'g', 'kind': 'gate', 'gate': 'G'}]),
            'unknown placeholder')
        self.assertProblem(base_manifest('/tmp', stages=[
            {'id': 'a', 'command': ['/usr/bin/true'], 'exitCodes': {'0': 'transient'}},
            {'id': 'g', 'kind': 'gate', 'gate': 'G'}]), 'exit 0 always means success')
        self.assertProblem(base_manifest('/tmp', retry={'backoffSeconds': [60, 7200]}), 'bounded')

    def test_example_template_normalizes(self):
        with open(os.path.join(TOOL_DIR, 'examples', 'example-campaign.template.json')) as f:
            text = f.read()
        with open(os.path.join(TOOL_DIR, 'examples', 'example-storage-estimate.json'), 'rb') as f:
            est_sha = hashlib.sha256(f.read()).hexdigest()  # policy 2.2.0: run_example.py pins the copied estimate
        text = text.replace('@REPO@', '/repo').replace('@WORK@', '/work').replace('@NODE@', '/usr/bin/node') \
            .replace('@PYTHON@', '/usr/bin/python3').replace('@ESTIMATE_SHA@', est_sha)
        m = M.normalize(json.loads(text))
        self.assertEqual(m['stages'][-1]['kind'], 'gate')
        self.assertTrue(m['stages'][-2].get('storageMaintenance'))  # 2.2.0: the storage stage precedes the gate


# ===================================================================================================== classify =
STAGE = M.normalize(base_manifest('/tmp', stages=[
    {'id': 'a', 'command': ['/usr/bin/true'], 'exitCodes': {'3': 'budget', '65': 'protocol-stop'},
     'memoryRetry': [{'heapMiB': 512, 'memoryMax': '2G', 'memoryHigh': '1G'}]},
    {'id': 'g', 'kind': 'gate', 'gate': 'G'}]))['stages'][0]
RETRY = {'max': 3, 'backoffSeconds': [60, 120, 300], 'classes': list(M.RETRYABLE), 'escalateIdenticalNoProgress': 2}
HEAP_TAIL = 'FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory\n'


class ClassifyTests(unittest.TestCase):
    def cls(self, exit_rec=None, props=None, stop=None, tail='', oom=0, guard=None):
        return C.classify(STAGE, exit_rec, props or {'LoadState': 'loaded', 'Result': 'success'}, stop, tail, oom,
                          guard)['class']

    def test_classes(self):
        self.assertEqual(self.cls({'exitCode': 0}), 'success')
        self.assertEqual(self.cls({'exitCode': 75}), 'transient')
        self.assertEqual(self.cls({'exitCode': 3}), 'budget')
        self.assertEqual(self.cls({'exitCode': 65}), 'protocol-stop')
        self.assertEqual(self.cls({'exitCode': 1}), 'unknown')
        self.assertEqual(self.cls({'exitCode': 134}, tail=HEAP_TAIL), 'heap-oom')
        self.assertEqual(self.cls({'exitCode': 134}, tail='Aborted\n'), 'unknown')
        self.assertEqual(self.cls({'signal': 6}, tail=HEAP_TAIL), 'heap-oom')
        self.assertEqual(self.cls({'signal': 9}), 'worker-lost')
        self.assertEqual(self.cls({'exitCode': 137}), 'worker-lost')
        self.assertEqual(self.cls({'signal': 15}, stop='stall'), 'stall')
        self.assertEqual(self.cls({'signal': 15}, stop='owner-pause'), 'owner-pause')
        self.assertEqual(self.cls(None, {'LoadState': 'loaded', 'Result': 'timeout'}, guard='budget'), 'budget')
        self.assertEqual(self.cls(None, {'LoadState': 'loaded', 'Result': 'timeout'}, guard='stage'), 'timeout')
        self.assertEqual(self.cls(None, {'LoadState': 'loaded', 'Result': 'oom-kill'}), 'cgroup-oom')
        self.assertEqual(self.cls({'signal': 9, 'oomKill': 1}, oom=1), 'cgroup-oom')
        self.assertEqual(self.cls(None, {'LoadState': 'not-found'}), 'worker-lost')

    def rec(self, cls, sig='s', mark='0/x'):
        return {'class': cls, 'detail': cls, 'signature': sig, 'progressMark': mark}

    def test_decide_bounded_retries_and_backoff(self):
        hist = []
        backoffs = []
        for _ in range(3):
            d = C.decide(STAGE, RETRY, self.rec('transient'), hist, 0, lambda s: (True, ''))
            self.assertEqual(d['action'], 'retry')
            backoffs.append(d['backoffSeconds'])
            hist.append({**self.rec('transient'), 'action': d['action']})
        self.assertEqual(backoffs, [60, 120, 300])
        d = C.decide(STAGE, RETRY, self.rec('transient'), hist, 0, lambda s: (True, ''))
        self.assertEqual(d['action'], 'failed')
        self.assertIn('exhausted', d['why'])

    def test_decide_never_retries_integrity_and_blocks_protocol(self):
        for cls, act in (('integrity', 'failed'), ('data-boundary', 'failed'), ('unknown', 'failed'),
                         ('protocol-stop', 'blocked'), ('budget', 'blocked'), ('resource', 'blocked'),
                         ('owner-pause', 'paused'), ('owner-stop', 'stopped'), ('success', 'complete')):
            self.assertEqual(C.decide(STAGE, RETRY, self.rec(cls), [], 0, lambda s: (True, ''))['action'], act, cls)

    def test_identical_failure_escalates_early(self):
        first = C.decide(STAGE, RETRY, self.rec('stall'), [], 0, lambda s: (True, ''))
        self.assertEqual(first['action'], 'retry')
        hist = [{**self.rec('stall'), 'action': 'retry'}]
        d = C.decide(STAGE, RETRY, self.rec('stall'), hist, 0, lambda s: (True, ''))
        self.assertEqual(d['action'], 'failed')
        self.assertIn('identical', d['why'])
        moved = C.decide(STAGE, RETRY, self.rec('stall', mark='5/y'), hist, 0, lambda s: (True, ''))
        self.assertEqual(moved['action'], 'retry')  # progress between the failures: not identical

    def test_memory_retry_bounded_by_preapproved_steps_and_headroom(self):
        d = C.decide(STAGE, RETRY, self.rec('heap-oom'), [], 0, lambda s: (True, ''))
        self.assertEqual((d['action'], d['memory']['heapMiB']), ('retry-memory', 512))
        d = C.decide(STAGE, RETRY, self.rec('heap-oom'), [{'action': 'retry-memory'}], 1, lambda s: (True, ''))
        self.assertEqual(d['action'], 'failed')
        self.assertIn('no further preapproved memory step', d['why'])
        d = C.decide(STAGE, RETRY, self.rec('heap-oom'), [], 0, lambda s: (False, 'host MemAvailable low'))
        self.assertEqual(d['action'], 'failed')
        self.assertIn('headroom', d['why'])
        plain = M.normalize(base_manifest('/tmp'))['stages'][0]
        d = C.decide(plain, RETRY, self.rec('heap-oom'), [], 0, lambda s: (True, ''))
        self.assertEqual(d['action'], 'failed')


# ===================================================================================================== budget ===
def _race(args):
    cdir, job = args
    b = B.Budget(cdir, {'gpuJobSeconds': 100})
    try:
        b.reserve(job, {'gpuJobSeconds': 60})
        return 'ok'
    except B.BudgetRefused:
        return 'refused'


class BudgetTests(unittest.TestCase):
    def test_caps_unknown_counters_and_settlement(self):
        d = tmpdir(self)
        b = B.Budget(d, {'gpuJobSeconds': 100, 'requestedEvaluations': 1000})
        with self.assertRaises(B.BudgetRefused) as cm:
            b.reserve('j0', {'gpuJobSeconds': 10})
        self.assertIn('unknown counter', cm.exception.reason)
        rid, t = b.reserve('j1', {'gpuJobSeconds': 60, 'requestedEvaluations': 500})
        self.assertEqual(t['reserved']['gpuJobSeconds'], 60)
        with self.assertRaises(B.BudgetRefused):
            b.reserve('j2', {'gpuJobSeconds': 50, 'requestedEvaluations': 10})
        e = b.settle(rid, {'gpuJobSeconds': 20}, 'complete')  # evaluations unknown → charged at the reservation
        self.assertEqual(e['charged'], {'gpuJobSeconds': 20, 'requestedEvaluations': 500})
        self.assertEqual(e['chargedReservedFor'], ['requestedEvaluations'])
        t = b.totals()
        self.assertEqual(t['spent']['gpuJobSeconds'], 20)
        self.assertEqual(t['remaining']['gpuJobSeconds'], 80)

    def test_interrupted_reservations_charged_in_full(self):
        d = tmpdir(self)
        b = B.Budget(d, {'gpuJobSeconds': 100})
        b.reserve('live', {'gpuJobSeconds': 10}, owner={'stage': 's', 'attempt': 2})
        b.reserve('dead', {'gpuJobSeconds': 30}, owner={'stage': 's', 'attempt': 1})
        done = b.reconcile(lambda o: o.get('attempt') == 2)
        self.assertEqual(len(done), 1)
        t = b.totals()
        self.assertEqual((t['spent']['gpuJobSeconds'], t['reserved']['gpuJobSeconds']), (30, 10))
        b.charge('gate charge', {'gpuJobSeconds': 5})
        self.assertEqual(b.totals()['spent']['gpuJobSeconds'], 35)

    def test_atomic_admission_across_processes(self):
        d = tmpdir(self)
        with multiprocessing.get_context('fork').Pool(4) as pool:
            res = pool.map(_race, [(d, f'j{i}') for i in range(8)])
        self.assertEqual(res.count('ok'), 1)  # 60 + 60 > 100: exactly one process can take the headroom


# ===================================================================================================== forecast =
def fixture():
    with open(os.path.join(FIXTURES, 'sd04-forecast-regression.json')) as f:
        return json.load(f)


SIMPLE = {'secondsPerUnit': {'eval A': 0.001, 'eval B': 0.004}, 'jobOverheadSeconds': {'A': 5.0, 'B': 10.0},
          'processLoadSeconds': {'A': 8.0, 'B': 20.0}, 'firstJobSurplusSeconds': {'A': 0.5, 'B': 1.0}}


def sample(key, units, eval_s, wall, load=0.0, first=False, part=None):
    return {'overheadKey': key, 'parts': {part or f'eval {key}': {'units': units, 'seconds': eval_s}},
            'wallSeconds': wall, 'loadSeconds': load, 'firstInProcess': first}


class ForecastTests(unittest.TestCase):
    def test_sd04_double_count_reproduced_and_corrected(self):
        fx = fixture()
        rec = fx['recorded']
        legacy = F.legacy_sd04_overhead_multiplier(fx['model'], fx['samples'], fx['policy']['floor']['overhead'])
        self.assertAlmostEqual(legacy, rec['driftOverhead'], places=9)  # 1.7527: the defect, reproduced
        out = F.estimate(fx['model'], fx['samples'], fx['remaining'], fx['spentSeconds'], fx['policy'],
                         rec['boundGpuJobHours'] * 3600, rec['ceilingGpuJobHours'] * 3600)
        rem = out['remainingModelled']
        self.assertAlmostEqual(rem['evaluation'] / 3600, rec['remainingEvaluationHours'], places=6)
        self.assertAlmostEqual(rem['overhead'] / 3600, rec['remainingOverheadHours'], places=6)
        legacy_h = (fx['spentSeconds'] + (rem['evaluation'] * 1.25 + rem['overhead'] * legacy) * 1.01) / 3600
        self.assertAlmostEqual(legacy_h, rec['projectedGpuJobHours'], places=6)  # 60.17 h as recorded
        self.assertAlmostEqual(out['projectedSeconds'] / 3600, fx['expected']['correctedProjectedGpuJobHours'],
                               places=3)  # 50.49 h
        self.assertIsNone(out['drift']['overhead'])  # one cold job never sets recurring drift
        self.assertEqual(out['drift']['warmSamples'], 0)
        self.assertEqual(out['multipliers'], {'evaluation': 1.25, 'overhead': 1.25})
        self.assertLess(out['projectedSeconds'], rec['boundGpuJobHours'] * 3600)  # fits the 53 h bound
        # like-for-like check of the same cold job: load and first-job surplus removed → ≈ 1 (0.99)
        s = fx['samples'][0]
        evs = sum(p['seconds'] for p in s['parts'].values())
        like = (s['wallSeconds'] - evs - s['loadSeconds'] - fx['model']['firstJobSurplusSeconds']['D19']) / \
            fx['model']['jobOverheadSeconds']['D19']
        self.assertAlmostEqual(like, 0.9896, places=3)

    def test_cold_job_alone_is_not_representative(self):
        out = F.estimate(SIMPLE, [sample('A', 1000, 1.0, 20.0, load=8.0, first=True)], {'jobs': {'A': 10}}, 0)
        self.assertIsNone(out['drift']['overhead'])
        self.assertEqual(out['multipliers']['overhead'], 1.25)
        self.assertGreater(out['drift']['naiveOverhead'], 3)  # the naive rule would have multiplied by 3.8

    def test_warm_jobs_and_mixed_shapes(self):
        samples = [sample('A', 1000, 1.0, 19.5, load=8.0, first=True)]  # cold: ignored for overhead
        samples += [sample('A', 1000, 1.2, 6.2), sample('B', 500, 2.4, 12.4), sample('A', 2000, 2.4, 7.4)]
        out = F.estimate(SIMPLE, samples, {'parts': {'eval A': 10000, 'eval B': 1000}, 'jobs': {'A': 4, 'B': 2},
                                           'processes': {'A': 1}}, 100.0)
        d = out['drift']
        self.assertEqual(d['warmSamples'], 3)
        # evaluation: like-for-like over every job (1+1.2+2.4+2.4) / (1+1+2+2) = 7.0/6.0
        self.assertAlmostEqual(d['evaluation'], 7.0 / 6.0, places=9)
        # overhead (warm only): (5.0 + 10.0 + 5.0) / (5 + 10 + 5) = 1.0
        self.assertAlmostEqual(d['overhead'], 1.0, places=9)
        rem = out['remainingModelled']
        self.assertAlmostEqual(rem['evaluation'], 10000 * 0.001 + 1000 * 0.004)
        self.assertAlmostEqual(rem['overhead'], 4 * 5 + 2 * 10 + 1 * (8.0 + 0.5))  # load + surplus once per process
        self.assertAlmostEqual(out['projectedSeconds'], 100 + (14.0 * 1.25 + 48.5 * 1.25) * 1.01)

    def test_small_samples_stay_at_the_floor(self):
        samples = [sample('A', 1000, 3.0, 13.0), sample('A', 1000, 3.0, 13.0)]  # 2 < minSamples 3
        out = F.estimate(SIMPLE, samples, {'jobs': {'A': 1}}, 0)
        self.assertIsNone(out['drift']['evaluation'])
        self.assertIsNone(out['drift']['overhead'])
        self.assertEqual(out['multipliers'], {'evaluation': 1.25, 'overhead': 1.25})

    def test_zero_remaining(self):
        out = F.estimate(SIMPLE, [], {'parts': {'eval A': 0}, 'jobs': {'A': 0}, 'processes': {}}, 1234.5,
                         hard_cap_seconds=5000)
        self.assertTrue(out['zeroRemaining'])
        self.assertEqual(out['projectedSeconds'], 1234.5)
        self.assertEqual(out['advice'], 'ok')
        out = F.estimate(SIMPLE, [], {}, 0)
        self.assertEqual(out['projectedSeconds'], 0)

    def test_genuinely_slow_campaign_is_forecast_slow(self):
        samples = [sample('A', 1000, 2.0, 12.0) for _ in range(4)]  # eval 2.0× and overhead 2.0×, warm
        out = F.estimate(SIMPLE, samples, {'parts': {'eval A': 100000}, 'jobs': {'A': 100}}, 0,
                         plan_bound_seconds=1000, hard_cap_seconds=1200)
        self.assertAlmostEqual(out['multipliers']['evaluation'], 2.0)
        self.assertAlmostEqual(out['multipliers']['overhead'], 2.0)
        self.assertAlmostEqual(out['projectedSeconds'], (100 * 2 + 500 * 2) * 1.01)
        self.assertAlmostEqual(out['bestProjectedSeconds'], 1200)
        self.assertEqual(out['advice'], 'warn')  # 1212 s with the allowance > cap, best estimate 1200 s = cap
        out = F.estimate(SIMPLE, samples, {'parts': {'eval A': 100000}, 'jobs': {'A': 100}}, 0,
                         plan_bound_seconds=1000, hard_cap_seconds=1100)
        self.assertEqual(out['advice'], 'impossible')  # even the best estimate exceeds the hard cap
        out = F.estimate(SIMPLE, samples, {'parts': {'eval A': 100000}, 'jobs': {'A': 100}}, 0,
                         plan_bound_seconds=1000, hard_cap_seconds=5000)
        self.assertEqual(out['advice'], 'warn')
        out = F.estimate(SIMPLE, samples, {'parts': {'eval A': 100000}, 'jobs': {'A': 100}}, 0,
                         plan_bound_seconds=1000, hard_cap_seconds=5000, binding_rule=True)
        self.assertEqual(out['advice'], 'binding-stop')

    def test_unknown_work_fails_closed(self):
        with self.assertRaises(F.ForecastError):
            F.estimate(SIMPLE, [], {'parts': {'eval Z': 10}}, 0)
        with self.assertRaises(F.ForecastError):
            F.estimate(SIMPLE, [sample('Z', 1, 1, 1)], {}, 0)
        with self.assertRaises(F.ForecastError):
            F.estimate(SIMPLE, [], {'jobs': {'A': -1}}, 0)


# ===================================================================================================== notify ===
class Sink(http.server.BaseHTTPRequestHandler):
    status = 200
    received = []

    def do_POST(self):  # noqa: N802
        n = int(self.headers.get('Content-Length', 0))
        Sink.received.append({'path': self.path, 'title': self.headers.get('Title'),
                              'event': self.headers.get('X-Event-Id'), 'body': self.rfile.read(n).decode()})
        self.send_response(Sink.status)
        self.end_headers()

    def log_message(self, *a):
        pass


class NotifyTests(unittest.TestCase):
    def setUp(self):
        Sink.received = []
        Sink.status = 200
        self.srv = http.server.HTTPServer(('127.0.0.1', 0), Sink)
        self.port = self.srv.server_address[1]
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.d = tmpdir(self)
        self.cfg = {'sinks': [{'name': 'local-ntfy', 'type': 'ntfy', 'url': f'http://127.0.0.1:{self.port}/t',
                               'attempts': 2, 'backoffScale': 0}]}

    def test_delivery_dedupe_and_stable_ids(self):
        nid = N.enqueue(self.d, None, 'c1', 'failure', 'stage x failed', 'detail', key='x-a1')
        self.assertIsNotNone(nid)
        self.assertIsNone(N.enqueue(self.d, None, 'c1', 'failure', 'stage x failed', 'detail', key='x-a1'))
        res = N.deliver(self.d, config=self.cfg)
        self.assertEqual([r['ok'] for r in res], [True])
        self.assertEqual(Sink.received[0]['event'], nid)
        self.assertEqual(N.summary(self.d)['sent'], 1)
        self.assertEqual(N.summary(self.d)['pending'], 0)

    def test_rate_limit_per_key(self):
        a = N.enqueue(self.d, None, 'c1', 'failure', 't', 'm', key='s1-a1', rate_key='s1')
        b = N.enqueue(self.d, None, 'c1', 'failure', 't', 'm', key='s1-a2', rate_key='s1')
        c = N.enqueue(self.d, None, 'c1', 'failure', 't', 'm', key='s2-a1', rate_key='s2')
        self.assertIsNotNone(a)
        self.assertIsNone(b)
        self.assertIsNotNone(c)
        self.assertEqual(N.summary(self.d)['rateLimited'], 1)

    def test_sink_failure_is_logged_never_raised(self):
        Sink.status = 500
        events = []
        N.enqueue(self.d, None, 'c1', 'blocker', 't', 'm', key='k')
        r1 = N.deliver(self.d, config=self.cfg, event=lambda k, **f: events.append((k, f)))
        r2 = N.deliver(self.d, config=self.cfg, event=lambda k, **f: events.append((k, f)))
        self.assertEqual([r['ok'] for r in r1 + r2], [False, False])
        self.assertEqual([e[1]['final'] for e in events], [False, True])
        self.assertEqual(N.summary(self.d)['failedFinal'], 1)
        self.srv.shutdown()
        bad = {'sinks': [{'type': 'ntfy', 'url': 'http://127.0.0.1:9/unreachable', 'attempts': 1}]}
        N.enqueue(self.d, None, 'c1', 'blocker', 't2', 'm', key='k2')
        r = N.deliver(self.d, config=bad)
        self.assertFalse(r[0]['ok'])
        self.assertEqual(N.deliver(self.d, config={'sinks': [{'type': 'nope'}]}), [])

    def test_world_readable_config_refused(self):
        p = os.path.join(self.d, 'cfg.json')
        with open(p, 'w') as f:
            json.dump(self.cfg, f)
        os.chmod(p, 0o644)
        self.assertFalse(N.load_config(p)['configured'])
        os.chmod(p, 0o600)
        self.assertTrue(N.load_config(p)['configured'])


# ===================================================================================================== release ==
class ReleaseTests(unittest.TestCase):
    def test_snapshot_read_only_verified_and_never_overwritten(self):
        root = tmpdir(self)
        d1, t1 = release.install(root)
        d2, t2 = release.install(root)
        self.assertEqual((d1, t1), (d2, t2))
        self.assertEqual(release.verify(t1), d1)
        for rel, _src in release.tool_files():
            self.assertEqual(os.stat(os.path.join(t1, rel)).st_mode & 0o777, 0o444)
        p = os.path.join(t1, 'campaignops', 'util.py')
        os.chmod(p, 0o644)
        with open(p, 'a') as f:
            f.write('# tampered\n')
        with self.assertRaises(RuntimeError):
            release.install(root)


if __name__ == '__main__':
    unittest.main()
