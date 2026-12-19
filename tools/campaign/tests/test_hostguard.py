"""The D1 host-resource guard (MSD1 A05A preparation §4/§5): campaignops/hostguard.py and its supervisor/CLI integration.

Mocked telemetry only: MT_CAMPAIGN_TEST_HOST_FILE (the acceptance override) or a fake /proc tree, and a fake clock (the
module's _mono/_wall/_sleep). No real pressure is induced, no unit is started, no foreign process is signalled; systemd
answers are patched where the supervisor would ask. The supervised end-to-end scenario is acceptance s32
(acceptance/hostguard_scenario.py).

Run: python3 -I -B -m unittest discover -s tools/campaign/tests -p test_hostguard.py -v
"""
import contextlib
import copy
import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(TOOL_DIR))
sys.path.insert(0, TOOL_DIR)

from campaignops import SCHEMA  # noqa: E402
from campaignops import classify as C  # noqa: E402
from campaignops import hostguard as HG  # noqa: E402
from campaignops import manifest as M  # noqa: E402
from campaignops import supervisor as SUP  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import iso_of, read_json, read_jsonl, sha256_file  # noqa: E402

GiB = 2 ** 30
CAMPAIGN = os.path.join(TOOL_DIR, 'campaign.py')
FROZEN = os.path.join(REPO, 'research', 'multi-security-d1-pool', 'assignment05a', 'preparation', 'host',
                      'THRESHOLDS-v2.json')
FROZEN_SHA = 'bd04a3743969d1078fd719a9dfa44201dd4fb8c4f38aee98c1b47fd6516808bf'
HEALTHY = {'memAvailableBytes': 40 * GiB, 'pagingPerSecond': 0, 'majorFaultsPerSecond': 0, 'diskAwaitMs': 1.0,
           'psi': {'cpuSomeAvg10': 0.0, 'memorySomeAvg10': 0.0, 'memoryFullAvg10': 0.0, 'ioFullAvg10': 0.0}}


def setUpModule():
    os.environ['MT_CAMPAIGN_NOTIFY_CONFIG'] = os.path.join(tempfile.gettempdir(), 'mt-hostguard-no-notify-config.json')


def thresholds_doc():
    """The fields of THRESHOLDS-v2.json the guard reads, with the same values (hermetic: no repository file needed)."""
    trig = {'pagingPagesPerSecond': 256, 'majorFaultsPerSecond': 200, 'memoryPsiSomeAvg10': 5.0,
            'memoryPsiFullAvg10': 2.0, 'ioPsiFullAvg10': 10.0, 'cpuPsiSomeAvg10': 25.0, 'diskAwaitMs': 40.16}
    return {'schema': HG.SCHEMA, 'version': 2,
            'sampling': {'intervalSeconds': 5, 'telemetryMaxAgeSeconds': 15},
            'memory': {'admissionFloorGiB': 8, 'runtimeFloorGiB': 8, 'holdBelowFloorSeconds': 15,
                       'slice': {'MemoryHigh': '44G', 'MemoryMax': '48G'}, 'nearLimitFraction': 0.85},
            'hold': {'persisted': [{'trigger': 'memory below runtime floor', 'forSeconds': 15},
                                   {'trigger': 'sustained paging AND degradation', 'forSeconds': 30}],
                     'baselineRelativeTriggers': {k: {'absoluteFloor': v} for k, v in trig.items()},
                     'frozenTriggerValues': {k: {'value': v} for k, v in trig.items()}},
            'recovery': {'requireAvailableGiB': 12, 'plusStageHeadroom': True, 'stableSeconds': 120}}


def tmpdir(test):
    d = tempfile.TemporaryDirectory(prefix='mt-hostguard-test-')
    test.addCleanup(d.cleanup)
    return d.name


def write(p, data):
    tmp = p + '.tmp'
    with open(tmp, 'w') as f:
        f.write(json.dumps(data) + '\n')
    os.replace(tmp, p)


def thresholds_file(test, doc=None):
    p = os.path.join(tmpdir(test), 'THRESHOLDS.json')
    write(p, doc or thresholds_doc())
    return p, sha256_file(p)


def T_():
    return HG.parse_thresholds(thresholds_doc())


class Clock:
    """A fake monotonic/wall clock; sleep advances it (and runs an optional hook: a host that changes over time)."""

    def __init__(self, t=1000.0):
        self.t, self.hook = t, None

    def mono(self):
        return self.t

    def wall(self):
        return 1.8e9 + self.t

    def sleep(self, s):
        self.t += s
        if self.hook:
            self.hook(self.t)

    def patch(self, test):
        for name, fn in (('_mono', self.mono), ('_wall', self.wall), ('_sleep', self.sleep)):
            p = patch.object(HG, name, fn)
            p.start()
            test.addCleanup(p.stop)
        return self


class Host:
    """The injected telemetry file (MT_CAMPAIGN_TEST_HOST_FILE)."""

    def __init__(self, test):
        self.path = os.path.join(tmpdir(test), 'host.json')
        self.set()
        p = patch.dict(os.environ, {HG.TEST_HOST_ENV: self.path})
        p.start()
        test.addCleanup(p.stop)

    def set(self, drop=(), **over):
        d = copy.deepcopy(HEALTHY)
        for k, v in over.items():
            if k == 'psi':
                d['psi'].update(v)
            else:
                d[k] = v
        for k in drop:
            d.pop(k, None)
        write(self.path, d)


NONE = {'state': 'none', 'source': 'test: no attempt'}  # HG-2 lifecycle evidence (MSD1 A05A engineering)


def cgroup_tree(test, slice_path='/user.slice/mt-hg.slice', unit='mtc-hg-w-a1.service'):
    """A disposable cgroup-like tree (HG-2): the work slice with memory.current/peak/high/events and the attempt's
    memory.events. Returns (root, attempt cgroup path)."""
    root = tmpdir(test)
    sd = root + slice_path
    os.makedirs(os.path.join(sd, unit))
    for k, v in (('memory.current', str(GiB)), ('memory.peak', str(GiB)), ('memory.high', str(44 * GiB)),
                 ('memory.events', 'low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\n')):
        with open(os.path.join(sd, k), 'w') as f:
            f.write(v)
    with open(os.path.join(sd, unit, 'memory.events'), 'w') as f:
        f.write('low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\n')
    return root, f'{slice_path}/{unit}'


def smp(mono, mem=40 * GiB, paging=0.0, faults=0.0, psi=None, await_ms=1.0, **extra):
    x = {'t': iso_of(1.8e9 + mono), 'mono': mono, 'bootId': 'b', 'where': 'test', 'source': 'test', 'missing': [],
         'errors': [], 'memAvailableBytes': mem, 'pagingPerSecond': paging, 'majorFaultsPerSecond': faults,
         'psi': {'cpuSomeAvg10': 0.0, 'memorySomeAvg10': 0.0, 'memoryFullAvg10': 0.0, 'ioFullAvg10': 0.0,
                 **(psi or {})}, 'disk': {'awaitMs': await_ms, 'status': 'ok'}, 'attemptOom': None, 'slice': None,
         'sliceOomDelta': None}
    x.update(extra)
    return x


def series(start, end, step=5, **kw):
    out, t = [], start
    while t <= end + 1e-9:
        out.append(smp(t, **kw))
        t += step
    return out


def manifest_doc(work, thr, sha, stages=None, **res):
    return {'schema': SCHEMA, 'campaign': 'hg', 'workdir': work,
            'resources': {'hostGuard': {'thresholds': thr, 'sha256': sha}, **res},
            'storage': {'optOut': {'kind': 'test-fixture', 'reason': 'host guard unit test manifest'}},
            'stages': stages or [{'id': 'w', 'command': ['/usr/bin/true'],
                                  'resources': {'memoryHigh': '1G', 'memoryMax': '2G'}},
                                 {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]}


def campaign(test, state='running', current=False, guard=True):
    """A stored campaign (manifest, identity, thresholds snapshot, status; no unit) and its Supervisor."""
    root = tmpdir(test)
    st = Store(root, 'hg')
    os.makedirs(st.dir)
    thr, sha = thresholds_file(test)
    doc = manifest_doc(st.dir, thr, sha)
    if not guard:
        doc['resources'].pop('hostGuard')
    m = M.normalize(doc)
    write(st.p('manifest.json'), m)
    if guard:
        HG.install_snapshot(st.dir, m)
    write(st.p('identity.json'), {'campaign': st.cid, 'toolDir': TOOL_DIR, 'python': sys.executable,
                                  'toolDigest': 'test-fixture', 'manifestSha256': M.manifest_sha256(m),
                                  'env': {'PATH': os.defpath, 'HOME': root}})
    w = {'state': 'running' if current else 'pending', 'attempts': []}
    cg = None
    if current:
        # HG-2: a running attempt has a recorded cgroup whose essential counters exist (a disposable tree); the
        # pre-HG-2 fixture recorded controlGroup None, which the guard now refuses as missing telemetry
        cgroot, cg = cgroup_tree(test)
        p = patch.object(HG, 'CGROUP_ROOT', cgroot)
        p.start()
        test.addCleanup(p.stop)
        w['attempts'] = [{'attempt': 1, 'unit': 'mtc-hg-w-a1', 'state': 'running', 'invocationId': 'inv-1',
                          'startedAt': iso_of(1.8e9), 'bootId': 'b', 'controlGroup': cg}]
    st.update(lambda x: x.update({'state': state, 'stateAt': iso_of(0), 'stages': {'w': w, 'gate': {
        'state': 'pending', 'attempts': []}}, 'current': {'stage': 'w', 'attempt': 1} if current else None}))
    with patch.object(S, 'show', return_value={}):
        sup = SUP.Supervisor(st)
    return st, sup, m


def events(st, kind=None):
    return [e for e in read_jsonl(st.p('events.jsonl'))[0] if kind is None or e.get('kind') == kind]


def load_cli():
    spec = importlib.util.spec_from_file_location('mt_campaign_cli_under_test', CAMPAIGN)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# ================================================================================================ thresholds =======
class Thresholds(unittest.TestCase):
    def test_parse_frozen_values(self):
        t = T_()
        self.assertEqual((t['floorBytes'], t['admissionFloorBytes']), (8 * GiB, 8 * GiB))
        self.assertEqual((t['holdBelowFloorSeconds'], t['pagingHoldSeconds'], t['maxAgeSeconds']), (15, 30, 15))
        self.assertEqual((t['recoveryAvailableBytes'], t['recoveryStableSeconds']), (12 * GiB, 120))
        self.assertTrue(t['recoveryPlusStageHeadroom'])
        self.assertEqual(t['triggers']['pagingPagesPerSecond'], 256)
        self.assertEqual(t['triggers']['diskAwaitMs'], 40.16)
        self.assertEqual(t['nearLimitFraction'], 0.85)

    @unittest.skipUnless(os.path.exists(FROZEN), 'the frozen MSD1 A05A threshold file is not in this checkout')
    def test_the_frozen_v2_file(self):
        t, h = HG.load_thresholds(FROZEN, FROZEN_SHA)
        self.assertEqual(h, FROZEN_SHA)
        ref = T_()
        for k in ('floorBytes', 'admissionFloorBytes', 'holdBelowFloorSeconds', 'pagingHoldSeconds', 'maxAgeSeconds',
                  'intervalSeconds', 'triggers', 'recoveryAvailableBytes', 'recoveryStableSeconds',
                  'nearLimitFraction', 'sliceMemoryHighBytes'):
            self.assertEqual(t[k], ref[k], k)

    def test_sha256_mismatch_refused(self):
        p, sha = thresholds_file(self)
        with self.assertRaises(HG.HostGuardError) as cm:
            HG.load_thresholds(p, '0' * 64)
        self.assertIn('sha256', str(cm.exception))
        with self.assertRaises(M.ManifestError) as cm:
            M.normalize(manifest_doc(tmpdir(self), p, '0' * 64))
        self.assertIn('hostGuard', str(cm.exception))
        self.assertIn('sha256', str(cm.exception))

    def test_manifest_refusals(self):
        work = tmpdir(self)
        p, sha = thresholds_file(self)
        bad = dict(thresholds_doc(), schema='something-else/1')
        pb, shab = thresholds_file(self, bad)
        loose = thresholds_doc()
        del loose['memory']['runtimeFloorGiB']
        pl, shal = thresholds_file(self, loose)
        for name, hg in (('missing file', {'thresholds': os.path.join(work, 'nope.json'), 'sha256': sha}),
                         ('wrong schema', {'thresholds': pb, 'sha256': shab}),
                         ('missing value', {'thresholds': pl, 'sha256': shal}),
                         ('extra key', {'thresholds': p, 'sha256': sha, 'loosen': True}),
                         ('short sha', {'thresholds': p, 'sha256': 'abc'}),
                         ('not an object', 'THRESHOLDS.json')):
            with self.subTest(name):
                doc = manifest_doc(work, p, sha)
                doc['resources']['hostGuard'] = hg
                with self.assertRaises(M.ManifestError) as cm:
                    M.normalize(doc)
                self.assertIn('hostGuard', str(cm.exception))

    def test_relative_path_resolves_in_workdir(self):
        work = tmpdir(self)
        write(os.path.join(work, 'thr.json'), thresholds_doc())
        m = M.normalize(manifest_doc(work, 'thr.json', sha256_file(os.path.join(work, 'thr.json'))))
        self.assertEqual(m['resources']['hostGuard']['thresholds'], 'thr.json')

    def test_without_hostguard_the_manifest_is_unchanged(self):
        doc = manifest_doc(tmpdir(self), 'x', '0' * 64)
        doc['resources'] = {}
        m = M.normalize(doc)
        self.assertNotIn('hostGuard', m['resources'])
        self.assertEqual(set(m['resources']), set(M.DEFAULTS['resources']))
        self.assertIsNone(HG.declared(m))


# ================================================================================================ evaluation =======
class Evaluate(unittest.TestCase):
    def test_first_reading_below_floor_stops_dispatch(self):
        v = HG.evaluate(series(0, 20) + [smp(25, mem=6 * GiB)], T_())
        self.assertEqual((v['verdict'], v['cause']), ('dispatch-stop', 'memory-below-floor'))

    def test_floor_sustained_15_s_is_a_hold(self):
        t = T_()
        s = series(0, 20) + series(25, 35, mem=6 * GiB)
        self.assertEqual(HG.evaluate(s, t)['verdict'], 'dispatch-stop')  # 10 s below the floor
        s.append(smp(40, mem=7 * GiB))
        v = HG.evaluate(s, t)
        self.assertEqual((v['verdict'], v['cause']), ('hold', 'memory-below-floor'))
        self.assertEqual((v['spanSeconds'], v['since'], len(v['samples'])), (15, s[5]['t'], 4))

    def test_a_gap_breaks_the_window(self):
        s = [smp(0, mem=6 * GiB), smp(5, mem=6 * GiB), smp(25, mem=6 * GiB)]  # 20 s gap > 15 s max age
        self.assertEqual(HG.evaluate(s, T_())['verdict'], 'dispatch-stop')

    def test_paging_with_degradation_30_s_is_a_hold(self):
        t = T_()
        s = series(0, 25, paging=900, psi={'memorySomeAvg10': 12.0})
        v = HG.evaluate(s, t)
        self.assertEqual((v['verdict'], v['cause']), ('dispatch-stop', 'paging-degradation'))
        s.append(smp(30, paging=900, psi={'memorySomeAvg10': 12.0}))
        v = HG.evaluate(s, t)
        self.assertEqual((v['verdict'], v['cause'], v['spanSeconds']), ('hold', 'paging-degradation', 30))
        # major faults instead of swap, disk await as the degradation
        s = series(0, 30, faults=500, await_ms=80.0)
        self.assertEqual(HG.evaluate(s, t)['verdict'], 'hold')

    def test_paging_alone_or_degradation_alone_is_no_hold(self):
        t = T_()
        v = HG.evaluate(series(0, 60, paging=5000), t)
        self.assertEqual(v['verdict'], 'ok')
        self.assertTrue(v['watch'])
        self.assertEqual(HG.evaluate(series(0, 60, psi={'memorySomeAvg10': 50.0, 'ioFullAvg10': 50.0}), t)['verdict'],
                         'ok')
        # paging with degradation that comes and goes never sustains 30 s
        s = []
        for i, tt in enumerate(range(0, 65, 5)):
            s.append(smp(tt, paging=900, psi={'memorySomeAvg10': 12.0 if i % 4 else 0.0}))
        self.assertNotEqual(HG.evaluate(s, t)['verdict'], 'hold')

    def test_stale_missing_and_oom_are_critical(self):
        t = T_()
        s = series(0, 20)
        v = HG.evaluate(s, t, now_mono=20 + 16)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-stale'))
        v = HG.evaluate(s + [smp(25, missing=['pressure'])], t)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))
        v = HG.evaluate(s + [smp(25, attemptOom=1)], t)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'oom-event'))
        v = HG.evaluate([], t)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))

    def test_slice_near_its_memory_high_is_a_hold(self):
        t = T_()
        x = smp(0, slice={'path': '/x.slice', 'memoryCurrentBytes': int(0.9 * 6 * GiB), 'memoryHighBytes': 6 * GiB,
                          'effectiveHighBytes': 6 * GiB})
        v = HG.evaluate([x], t)
        self.assertEqual((v['verdict'], v['cause']), ('hold', 'slice-near-limit'))
        x['slice']['memoryCurrentBytes'] = int(0.5 * 6 * GiB)
        self.assertEqual(HG.evaluate([x], t)['verdict'], 'ok')


# ================================================================================================ telemetry ========
class Telemetry(unittest.TestCase):
    def fake_proc(self, swap=(100, 200), fault=1000, psi=True, mem_kb=20 * 2 ** 20):
        d = tmpdir(self)
        with open(os.path.join(d, 'meminfo'), 'w') as f:
            f.write(f'MemTotal: {64 * 2 ** 20} kB\nMemAvailable: {mem_kb} kB\nSwapFree: 0 kB\n')
        with open(os.path.join(d, 'vmstat'), 'w') as f:
            f.write(f'pswpin {swap[0]}\npswpout {swap[1]}\npgmajfault {fault}\n')
        if psi:
            os.makedirs(os.path.join(d, 'pressure'))
            for r in ('cpu', 'memory', 'io'):
                with open(os.path.join(d, 'pressure', r), 'w') as f:
                    f.write('some avg10=1.50 avg60=0.00 avg300=0.00 total=1\n'
                            'full avg10=0.25 avg60=0.00 avg300=0.00 total=1\n')
        with open(os.path.join(d, 'diskstats'), 'w') as f:
            f.write('259 0 fakedisk 100 0 0 400 50 0 0 100 0 0 0\n')
        return d

    def test_rates_from_counter_deltas(self):
        clk = Clock().patch(self)
        proc = self.fake_proc()
        sm = HG.Sampler(proc=proc)
        a = sm.sample(lifecycle=NONE)
        self.assertEqual((a['missing'], a['pagingPerSecond']), ([], None))  # warming: no interval yet, not missing
        self.assertEqual(a['memAvailableBytes'], 20 * GiB)
        self.assertEqual(a['psi']['memoryFullAvg10'], 0.25)
        with open(os.path.join(proc, 'vmstat'), 'w') as f:
            f.write('pswpin 600\npswpout 1700\npgmajfault 2000\n')
        clk.t += 5
        b = sm.sample(lifecycle=NONE)
        self.assertEqual((b['pagingPerSecond'], b['majorFaultsPerSecond'], b['rateSeconds']), (400.0, 200.0, 5.0))
        self.assertEqual(b['source'], 'proc')

    def test_disk_await_from_diskstats(self):
        clk = Clock().patch(self)
        proc = self.fake_proc()
        sm = HG.Sampler(proc=proc)
        sm.dev, sm.dev_why = 'fakedisk', None
        a = sm.sample()
        self.assertEqual((a['disk']['status'], a['disk']['awaitMs']), ('unavailable', None))
        with open(os.path.join(proc, 'diskstats'), 'w') as f:
            f.write('259 0 fakedisk 110 0 0 800 60 0 0 300 0 0 0\n')  # +20 ios, +600 ms
        clk.t += 5
        b = sm.sample()
        self.assertEqual((b['disk']['status'], b['disk']['awaitMs']), ('ok', 30.0))

    def test_no_block_device_is_unavailable_not_invented(self):
        sm = HG.Sampler(disk_path='/proc', proc=self.fake_proc())
        x = sm.sample()
        self.assertEqual(x['disk']['status'], 'unavailable')
        self.assertTrue(x['disk'].get('why'))
        self.assertIsNone(x['disk']['awaitMs'])
        self.assertNotIn('statvfs', x['missing'])

    def test_missing_proc_files_are_missing_telemetry(self):
        proc = self.fake_proc(psi=False)
        x = HG.Sampler(proc=proc).sample()
        self.assertIn('pressure', x['missing'])
        self.assertEqual(HG.evaluate([x], T_())['verdict'], 'critical')
        os.unlink(os.path.join(proc, 'meminfo'))
        self.assertIn('meminfo', HG.Sampler(proc=proc).sample()['missing'])

    def test_injected_values_and_unreadable_file(self):
        h = Host(self)
        h.set(memAvailableBytes=6 * GiB)
        x = HG.Sampler().sample(lifecycle=NONE)
        self.assertEqual((x['source'], x['memAvailableBytes'], x['missing']), ('injected', 6 * GiB, []))
        h.set(drop=('memAvailableBytes',))
        self.assertIn('meminfo', HG.Sampler().sample()['missing'])
        with open(h.path, 'w') as f:
            f.write('{not json')
        x = HG.Sampler().sample()
        self.assertEqual(HG.evaluate([x], T_())['cause'], 'telemetry-lost')
        self.assertTrue(x['errors'])

    def test_raw_series_is_bounded(self):
        d = tmpdir(self)
        with patch.object(HG, 'SAMPLES_MAX_BYTES', 2048), patch.object(HG, 'SAMPLES_KEEP', 3):
            for i in range(400):
                HG.append_sample(d, smp(i))
        files = sorted(os.listdir(os.path.join(d, HG.DIR)))
        self.assertEqual([f for f in files if f.endswith('.jsonl')],
                         ['samples.1.jsonl', 'samples.2.jsonl', 'samples.3.jsonl', 'samples.jsonl'])
        self.assertEqual(HG.recent_samples(d, 1)[0]['mono'], 399)


# ================================================================================================ supervisor =======
class SupervisorGuard(unittest.TestCase):
    def setUp(self):
        self.clk = Clock().patch(self)
        self.host = Host(self)
        self.stops = []
        p = patch.object(S, 'stop', side_effect=lambda *a, **k: self.stops.append(a))
        p.start()
        self.addCleanup(p.stop)

    def tick_for(self, sup, seconds, step=5):
        out = []
        for _ in range(int(seconds // step) + 1):
            out.append(sup.hostguard_tick(force=True))
            self.clk.t += step
        self.clk.t -= step
        return out

    def test_floor_dispatch_stop_then_hold_without_attempt(self):
        st, sup, _m = campaign(self)
        self.host.set(memAvailableBytes=6 * GiB)
        v = sup.hostguard_tick('startup', force=True)
        self.assertEqual(v['verdict'], 'dispatch-stop')
        self.assertEqual(st.status()['state'], 'running')
        self.assertEqual(st.status()['hostGuard']['verdict'], 'dispatch-stop')
        self.assertIsNone(HG.read_hold(st.dir))
        for _ in range(2):
            self.clk.t += 5
            self.assertEqual(sup.hostguard_tick(force=True)['verdict'], 'dispatch-stop')
        self.clk.t += 5
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('hold', 'memory-below-floor'))
        rec = HG.read_hold(st.dir)
        self.assertEqual((rec['state'], rec['severity'], rec['cause']), ('latched', 'hold', 'memory-below-floor'))
        self.assertEqual(len(rec['samples']), 4)
        self.assertEqual(rec['firstTriggerAt'], rec['samples'][0]['t'])
        self.assertEqual(rec['thresholds']['sha256'], sup.m['resources']['hostGuard']['sha256'])
        s = st.status()
        self.assertEqual(s['state'], 'blocked')
        self.assertTrue(s['stateReason'].startswith('resource-hold:'))
        self.assertTrue(s['stages']['w']['reason'].startswith('resource-hold:'))
        self.assertEqual(len(events(st, 'host-hold-latched')), 1)
        self.assertTrue(any(n.get('kind') == 'blocker' for n in read_jsonl(st.p('notifications.jsonl'))[0]))
        raw = read_jsonl(HG.samples_path(st.dir))[0]
        self.assertEqual([x['where'] for x in raw][:2], ['startup', 'periodic'])
        self.assertTrue(all(x['source'] == 'injected' for x in raw))

    def test_recovering_before_15_s_is_no_hold(self):
        st, sup, _m = campaign(self)
        self.host.set(memAvailableBytes=6 * GiB)
        self.tick_for(sup, 10)
        self.host.set()
        self.clk.t += 5
        self.assertEqual(sup.hostguard_tick(force=True)['verdict'], 'ok')
        self.assertIsNone(HG.read_hold(st.dir))
        self.assertEqual(st.status()['state'], 'running')
        self.assertEqual([e['verdict'] for e in events(st, 'host-guard-verdict')], ['dispatch-stop', 'ok'])

    def test_hold_with_a_running_attempt_requests_a_safe_stop(self):
        st, sup, _m = campaign(self, current=True)
        self.host.set(pagingPerSecond=900, psi={'memorySomeAvg10': 12.0})
        vs = self.tick_for(sup, 30)
        self.assertEqual([v['verdict'] for v in vs], ['dispatch-stop'] * 6 + ['hold'])
        att = st.status()['stages']['w']['attempts'][-1]
        self.assertEqual(att['stopReason'], 'host-hold')
        self.assertTrue(att.get('safeStopUntil'))
        stop = read_json(os.path.join(st.attempt_dir('w', 1), 'STOP_REQUESTED'))
        self.assertEqual(stop['reason'], 'host-hold')
        self.assertEqual(st.status()['state'], 'running')  # until the attempt ends at its safe point
        self.assertEqual(self.stops, [])  # never stopped or killed first
        # the attempt's end at its safe point: blocked, never retried
        stage = sup.stage('w')
        cls = C.classify(stage, {'exitCode': 76}, {}, 'host-hold', '')
        self.assertEqual(cls['class'], 'resource-hold')
        self.assertEqual(C.decide(stage, sup.m['retry'], cls, [], 0, lambda s: (True, ''))['action'], 'blocked')
        self.assertEqual(C.classify(stage, {'exitCode': 0}, {}, 'host-hold', '')['class'], 'success')

    def test_lost_telemetry_is_critical_and_fails_closed(self):
        st, sup, _m = campaign(self)
        self.host.set(drop=('psi',))
        v = sup.hostguard_tick('startup', force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))
        rec = HG.read_hold(st.dir)
        self.assertEqual((rec['state'], rec['severity']), ('latched', 'critical'))
        s = st.status()
        self.assertEqual(s['state'], 'failed')
        self.assertTrue(s['stateReason'].startswith('resource-critical:'))

    def test_critical_with_an_attempt_and_escalation(self):
        st, sup, _m = campaign(self, current=True)
        self.host.set(memAvailableBytes=6 * GiB)
        self.tick_for(sup, 15)
        self.assertEqual(st.status()['stages']['w']['attempts'][-1]['stopReason'], 'host-hold')
        self.host.set(drop=('memAvailableBytes',))
        self.clk.t += 5
        sup.hostguard_tick(force=True)
        rec = HG.read_hold(st.dir)
        self.assertEqual((rec['severity'], rec['cause']), ('critical', 'telemetry-lost'))
        self.assertEqual(rec['history'][-1]['event'], 'escalated')
        self.assertEqual(st.status()['stages']['w']['attempts'][-1]['stopReason'], 'host-critical')
        cls = C.classify(sup.stage('w'), {'exitCode': 76}, {}, 'host-critical', '')
        self.assertEqual(cls['class'], 'resource-critical')
        self.assertEqual(C.decide(sup.stage('w'), sup.m['retry'], cls, [], 0, lambda s: (True, ''))['action'],
                         'failed')

    def test_an_oom_event_is_critical_never_retried(self):
        st, sup, _m = campaign(self, current=True)
        cls = C.classify(sup.stage('w'), None, {'LoadState': 'loaded', 'Result': 'oom-kill'}, None, '')
        self.assertEqual(cls['class'], 'cgroup-oom')
        out = sup.hostguard_classify('w', 1, cls, None)
        self.assertEqual(out['class'], 'resource-critical')
        rec = HG.read_hold(st.dir)
        self.assertEqual((rec['severity'], rec['cause']), ('critical', 'oom-event'))
        dec = C.decide(sup.stage('w'), sup.m['retry'], out, [], 0, lambda s: (True, ''))
        self.assertEqual(dec['action'], 'failed')
        self.assertEqual(sup.hostguard_classify('w', 1, {'class': 'success', 'detail': ''}, {'oomKill': 0})['class'],
                         'success')
        # an OOM event read from the attempt's cgroup during the stage
        self.host.set(oomEvents=1)
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'oom-event'))

    def test_hold_persists_across_a_new_supervisor_and_a_host_restart(self):
        st, sup, _m = campaign(self)
        self.host.set(memAvailableBytes=6 * GiB)
        self.tick_for(sup, 15)
        rec1 = HG.read_hold(st.dir)
        self.assertEqual(st.status()['state'], 'blocked')
        # the host recovers, the host restarts (new boot id), the campaign is somehow active again: a new supervisor
        self.host.set()
        st.update(lambda x: x.update({'state': 'running'}))
        with patch.dict(os.environ, {'MT_CAMPAIGN_TEST_BOOT_ID': 'simulated-next-boot'}), \
                patch.object(S, 'show', return_value={}):
            sup2 = SUP.Supervisor(st)
            self.clk.t += 600
            v = sup2.hostguard_tick('startup', force=True)
        self.assertEqual(v['verdict'], 'ok')  # the host is fine now ...
        rec2 = HG.read_hold(st.dir)
        self.assertEqual(rec2['state'], 'latched')  # ... but the latch holds: never cleared by time, reboot, progress
        self.assertEqual((rec2['latchedAt'], rec2['triggerCount']), (rec1['latchedAt'], rec1['triggerCount']))
        self.assertEqual(st.status()['state'], 'blocked')
        self.assertEqual(len(events(st, 'host-hold-latched')), 1)

    def test_admission_waits_under_dispatch_stop_and_the_admission_floor(self):
        st, sup, m = campaign(self)
        seen = []
        with patch.object(sup, 'launch_attempt', side_effect=lambda *a, **k: seen.append(a)), \
                patch.object(sup, 'reconcile_outputs', return_value='launch'), \
                patch.object(sup, 'resource_admission', return_value=(True, False, '')), \
                patch.object(sup, 'checkpoint_gate', return_value=(True, False)):
            self.host.set(memAvailableBytes=6 * GiB)
            sup.admit_and_launch(m['stages'][0], st.status())
            s = st.status()
            self.assertEqual((seen, s['state']), ([], 'waiting'))
            self.assertIn('host guard: dispatch stopped', s['stateReason'])
            # above the floor, below MemoryHigh 1G + max(hostMemoryReserve 4G, admission floor 8 GiB)
            self.host.set(memAvailableBytes=int(8.5 * GiB))
            self.clk.t += 5
            sup.admit_and_launch(m['stages'][0], st.status())
            self.assertEqual(seen, [])
            self.assertIn('host guard admission', st.status()['stateReason'])
            self.host.set()
            self.clk.t += 5
            sup.admit_and_launch(m['stages'][0], st.status())
            self.assertEqual(len(seen), 1)
        self.assertIsNone(HG.read_hold(st.dir))

    def test_admission_refused_when_latched(self):
        st, sup, m = campaign(self)
        HG.latch(st.dir, st.cid, {'verdict': 'hold', 'cause': 'interference', 'why': 'test', 'samples': []})
        seen = []
        with patch.object(sup, 'launch_attempt', side_effect=lambda *a, **k: seen.append(a)), \
                patch.object(sup, 'reconcile_outputs', return_value='launch'):
            sup.admit_and_launch(m['stages'][0], st.status())
        self.assertEqual(seen, [])
        self.assertEqual(st.status()['state'], 'blocked')

    def test_untrusted_thresholds_and_hold_record(self):
        st, sup, _m = campaign(self)
        snap = HG.snapshot_path(st.dir)
        os.chmod(snap, 0o644)
        with open(snap, 'a') as f:
            f.write(' ')
        v = sup.hostguard_tick('startup', force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'untrusted-state'))
        self.assertEqual(st.status()['state'], 'failed')
        st2, sup2, _ = campaign(self)
        with open(HG.hold_path(st2.dir), 'w') as f:
            f.write('{"half": ')
        sup2.hostguard_tick('startup', force=True)
        s = st2.status()
        self.assertEqual(s['state'], 'failed')
        self.assertIn('untrusted-state', s['stateReason'])

    def test_periodic_cadence(self):
        st, sup, _m = campaign(self)
        self.assertEqual(sup.hg.cadence, 5)  # min(resourceSampleSeconds 30, sampling.intervalSeconds 5)
        self.assertIsNotNone(sup.hostguard_tick())
        self.assertIsNone(sup.hostguard_tick())  # not due
        self.clk.t += 5
        self.assertIsNotNone(sup.hostguard_tick())
        sup.hg.force('stage-transition')
        v = sup.hostguard_tick()
        self.assertEqual(v['sample']['where'], 'stage-transition')

    def test_campaigns_without_hostguard_are_unchanged(self):
        st, sup, m = campaign(self, guard=False)
        self.assertIsNone(sup.hg)
        self.host.set(memAvailableBytes=1 * GiB)
        self.assertIsNone(sup.hostguard_tick('startup', force=True))
        self.assertFalse(os.path.exists(os.path.join(st.dir, HG.DIR)))
        self.assertFalse(os.path.exists(HG.hold_path(st.dir)))
        self.assertNotIn('hostGuard', st.status())
        self.assertIsNone(HG.view(st.dir, m, st.status()))
        seen = []
        with patch.object(sup, 'launch_attempt', side_effect=lambda *a, **k: seen.append(a)), \
                patch.object(sup, 'reconcile_outputs', return_value='launch'), \
                patch.object(sup, 'resource_admission', return_value=(True, False, '')), \
                patch.object(sup, 'checkpoint_gate', return_value=(True, False)):
            sup.admit_and_launch(m['stages'][0], st.status())
        self.assertEqual(len(seen), 1)
        stage = sup.stage('w')
        cls = C.classify(stage, None, {'LoadState': 'loaded', 'Result': 'oom-kill'}, None, '')
        self.assertEqual(cls['class'], 'cgroup-oom')  # unchanged: still the bounded memory-retry class


# ================================================================================================ recovery =========
class Recovery(unittest.TestCase):
    def test_evaluate_recovery(self):
        t, need = T_(), 13 * GiB
        ok, why, ev = HG.evaluate_recovery(series(0, 100), t, need)
        self.assertFalse(ok)
        self.assertTrue(ev.get('pending'))
        self.assertIn('120', why)
        ok, why, ev = HG.evaluate_recovery(series(0, 120), t, need)
        self.assertTrue(ok, why)
        self.assertEqual((ev['samples'], ev['spanSeconds']), (25, 120))
        for name, s in (('memory', series(0, 120, mem=12.5 * GiB)),
                        ('paging', series(0, 60) + series(65, 125, paging=300)),
                        ('degradation', series(0, 120, psi={'ioFullAvg10': 11.0})),
                        ('missing', series(0, 115) + [smp(120, missing=['pressure'])]),
                        ('gap', series(0, 50) + series(70, 140))):
            with self.subTest(name):
                ok, why, ev = HG.evaluate_recovery(s, t, need)
                self.assertFalse(ok)
                self.assertFalse(ev.get('pending'))

    def test_collect_recovery_refuses_at_once_and_accepts_after_120_s(self):
        clk = Clock().patch(self)
        host = Host(self)
        st, _sup, m = campaign(self, state='blocked')
        host.set(memAvailableBytes=11 * GiB)
        t0 = clk.t
        ok, why, ev = HG.collect_recovery(st.dir, m, 13 * GiB)
        self.assertFalse(ok)
        self.assertIn('MemAvailable', why)
        self.assertEqual(clk.t, t0)  # refused at the first sample, no waiting
        host.set()
        ok, why, ev = HG.collect_recovery(st.dir, m, 13 * GiB)
        self.assertTrue(ok, why)
        self.assertGreaterEqual(ev['spanSeconds'], 120)
        self.assertEqual(ev['samples'], 25)

    def test_collect_recovery_refused_when_stability_breaks_before_120_s(self):
        clk = Clock().patch(self)
        host = Host(self)
        st, _sup, m = campaign(self, state='blocked')
        start = clk.t
        clk.hook = lambda t: host.set(pagingPerSecond=500, majorFaultsPerSecond=300) if t - start >= 60 else None
        ok, why, ev = HG.collect_recovery(st.dir, m, 13 * GiB)
        self.assertFalse(ok)
        self.assertIn('paging/degradation trigger', why)
        self.assertLess(ev['spanSeconds'], 120)

    def test_next_stage_headroom(self):
        st, _sup, m = campaign(self, state='blocked')
        self.assertEqual(HG.next_stage_memory_high(m, st.status()), ('w', GiB))
        st.update(lambda x: x['stages']['w'].update({'state': 'complete'}))
        self.assertEqual(HG.next_stage_memory_high(m, st.status()), ('gate', 0))


class ResumeCli(unittest.TestCase):
    """`campaign.py resume` with a latched hold: refused (subprocess, mocked telemetry) and accepted (in process, the
    fake clock instead of 120 real seconds; the supervisor launch is patched)."""

    def blocked_campaign(self):
        st, _sup, m = campaign(self, state='blocked')
        HG.latch(st.dir, st.cid, {'verdict': 'hold', 'cause': 'memory-below-floor', 'why': 'test hold',
                                  'samples': [], 'since': None})
        st.update(lambda x: x['stages']['w'].update({'state': 'blocked', 'reason': 'resource-hold: test hold'}))
        return st, m

    def cli(self, st, host, *args):
        env = dict(os.environ, **{HG.TEST_HOST_ENV: host})
        return subprocess.run([sys.executable, '-I', '-B', CAMPAIGN, '--root', st.root] + list(args),
                              capture_output=True, text=True, env=env, timeout=120)

    def test_resume_refused_while_the_criteria_fail(self):
        st, _m = self.blocked_campaign()
        hp = os.path.join(tmpdir(self), 'host.json')
        write(hp, dict(HEALTHY, memAvailableBytes=6 * GiB))
        cp = self.cli(st, hp, 'resume', st.cid)
        self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        self.assertIn('owner decision', cp.stderr)
        cp = self.cli(st, hp, 'resume', st.cid, '--note', 'checked the VM')
        self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        self.assertIn('recovery criteria not met', cp.stderr)
        self.assertIn('MemAvailable', cp.stderr)
        rec = HG.read_hold(st.dir)
        self.assertEqual(rec['state'], 'latched')
        self.assertEqual(len(rec['refusals']), 1)
        self.assertEqual(st.status()['state'], 'blocked')
        self.assertTrue(events(st, 'host-hold-resume-refused'))
        cp = self.cli(st, hp, 'status', st.cid)
        self.assertIn('HOST HOLD latched', cp.stdout)
        self.assertIn('hold latched', cp.stdout)

    def test_resume_accepted_after_the_recovery_window(self):
        clk = Clock().patch(self)
        Host(self)
        st, _m = self.blocked_campaign()
        cli = load_cli()
        launched = []
        with patch.object(SUP, 'launch_supervisor', side_effect=lambda s, why, **k: launched.append(why) or 'started'), \
                patch.object(cli, 'wait_heartbeat', return_value=None), \
                patch.object(cli.SG, 'admission_busy', return_value=False):
            t0 = clk.t
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = cli.main(['--root', st.root, 'resume', st.cid, '--note', 'the VM finished its burst'])
        self.assertIn('the hold is cleared', out.getvalue())
        self.assertEqual(rc, 0)
        self.assertGreaterEqual(clk.t - t0, 120)
        rec = HG.read_hold(st.dir)
        self.assertEqual(rec['state'], 'cleared')
        last = rec['history'][-1]
        self.assertEqual((last['event'], last['note']), ('cleared', 'the VM finished its burst'))
        self.assertGreaterEqual(last['evidence']['spanSeconds'], 120)
        self.assertEqual(last['evidence']['requiredAvailableBytes'], 12 * GiB + GiB)  # + stage w's MemoryHigh 1G
        self.assertTrue(last['evidence']['injected'])
        self.assertEqual(len(events(st, 'host-hold-cleared')), 1)
        s = st.status()
        self.assertEqual((s['state'], s['stages']['w']['state']), ('running', 'pending'))
        self.assertEqual(launched, ['owner resume from blocked'])

    def test_hold_command(self):
        st, _sup, _m = campaign(self, state='paused')
        hp = os.path.join(tmpdir(self), 'host.json')
        write(hp, HEALTHY)
        cp = self.cli(st, hp, 'hold', st.cid, '--note', 'the platform VM is benchmarking')
        self.assertEqual(cp.returncode, 0, cp.stdout + cp.stderr)
        rec = HG.read_hold(st.dir)
        self.assertEqual((rec['state'], rec['cause'], rec['severity']), ('latched', 'interference', 'hold'))
        st2, _s, _m2 = campaign(self, state='paused', guard=False)
        cp = self.cli(st2, hp, 'hold', st2.cid, '--note', 'x')
        self.assertEqual(cp.returncode, 2)
        self.assertIn('no resources.hostGuard', cp.stderr)

    def test_resume_without_a_hold_checks_the_host_before_detaching(self):
        st, _sup, _m = campaign(self, state='paused')
        hp = os.path.join(tmpdir(self), 'host.json')
        write(hp, dict(HEALTHY, memAvailableBytes=6 * GiB))
        cp = self.cli(st, hp, 'resume', st.cid)
        self.assertEqual(cp.returncode, 2, cp.stdout + cp.stderr)
        self.assertIn('before detachment', cp.stderr)
        self.assertEqual(st.status()['state'], 'paused')


class ClassifyAdditive(unittest.TestCase):
    def test_existing_reasons_unchanged(self):
        st = {'exitCodes': {}}
        for reason, cls in (('disk-reserve', 'resource'), ('budget-incident', 'budget'),
                            ('ledger-integrity', 'integrity'), ('no-progress', 'stall')):
            self.assertEqual(C.classify(st, {'exitCode': 76}, {}, reason, '')['class'], cls)
        self.assertNotIn('resource-hold', M.RETRYABLE)
        self.assertNotIn('resource-critical', M.RETRYABLE)


if __name__ == '__main__':
    unittest.main()
