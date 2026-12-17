"""Policy 2.2.0 (Storage Maintenance 02) tests: the mandatory post-campaign storage lifecycle.

Unit and CLI tests use temporary campaign roots and temporary git work trees only (no unit is started): manifest
validation (the storage block, the generated stage, placement, opt-outs, rule safety), the pre-launch estimate
(categories, capacity, reserve, pins, other campaigns' reservations), init/preflight compatibility with manifests
from before 2.2.0, the admission lock, the maintenance stage itself (refusal before the science is complete,
clean record, idempotent rerun, failure record), the gate (missing, unbound, failed, tampered and clean records),
inventory-only for failed campaigns, partial versus final handoff registration, the deferred pass and the snapshot.

The class RealSupervisedEndToEnd runs real systemd user units on an isolated root with a transient watchdog (like
examples/run_example.py); it runs only with MT_CAMPAIGN_E2E=1:
  MT_CAMPAIGN_E2E=1 python3 -B -m unittest -v test_sm02.RealSupervisedEndToEnd      (from tools/campaign/tests)
Run all: python3 -B -m unittest -v test_sm02
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(TOOL_DIR))
sys.path.insert(0, TOOL_DIR)
from campaignops import SCHEMA  # noqa: E402
from campaignops import manifest as M  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import storage as SG  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import atomic_write_json  # noqa: E402

CAMPAIGN = os.path.join(TOOL_DIR, 'campaign.py')
FIXTURE = os.path.join(TOOL_DIR, 'fixtures', 'storage_fixture.py')
CATS = SG.ESTIMATE_CATEGORIES
RULES = {'owner': 'example', 'roots': ['research/example/cache'], 'rules': [
    {'glob': 'research/example/cache/jobs/*/archive.sqlite', 'class': 'compress', 'reader': 'sqlite',
     'minBytes': 1 << 20, 'why': 'completed job archives: unique evidence, lossless'},
    {'glob': 'research/example/cache/jobs/*/dataset/*.gb2ds', 'class': 'duplicate',
     'retain': 'research/example/cache/datasets/{name}', 'why': 'deterministic per-job dataset copies'},
    {'glob': 'research/example/cache/datasets/*', 'class': 'keep', 'why': 'the retained datasets'}]}


def setUpModule():
    os.environ['MT_CAMPAIGN_NOTIFY_CONFIG'] = os.path.join(tempfile.gettempdir(), 'mt-sm02-no-such-notify-config.json')


def tmpdir(test, onroot=False):
    base = None
    if onroot:  # the 100 GiB reserve is measured where files live (/tmp is a small tmpfs)
        base = os.path.expanduser('~/.cache/mt-campaign-sm02-tests')
        os.makedirs(base, exist_ok=True)
    d = tempfile.TemporaryDirectory(prefix='mt-sm02-', dir=base)
    test.addCleanup(d.cleanup)
    return os.path.realpath(d.name)


def cli(root, *a, timeout=120):
    return subprocess.run([sys.executable, '-I', '-B', CAMPAIGN, '--root', root] + list(a), capture_output=True,
                          text=True, timeout=timeout)


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def git_work(test):
    wd = tmpdir(test, onroot=True)
    for a in (['init', '-q'], ['config', 'user.email', 't@example.invalid'], ['config', 'user.name', 't']):
        subprocess.run(['git', '-C', wd] + a, check=True, capture_output=True)
    with open(os.path.join(wd, '.gitignore'), 'w') as f:
        f.write('research/example/cache/\n')
    return wd


def estimate(wd, items=None, name='storage-estimate.json'):
    items = items if items is not None else [
        {'name': c, 'category': c, 'path': 'research/example', 'bytes': '200MiB', 'basis': 'fixture'} for c in CATS]
    p = os.path.join(wd, name)
    with open(p, 'w') as f:
        json.dump({'campaign': 'test', 'items': items}, f)
    return name, sha(p)


def manifest(wd, cid='sm', storage='rules', est=None, stages=None, extra=None):
    m = {'schema': SCHEMA, 'campaign': cid, 'workdir': wd}
    if storage == 'rules':
        e, h = est or estimate(wd)
        m['storage'] = {'estimate': e, 'estimateSha256': h, **json.loads(json.dumps(RULES))}
    elif storage == 'optout':
        m['storage'] = {'optOut': {'kind': 'test-fixture', 'reason': 'a test fixture without research outputs'}}
    elif isinstance(storage, dict):
        m['storage'] = storage
    m['stages'] = stages if stages is not None else [
        {'id': 'science', 'command': ['/usr/bin/true']},
        {'id': 'storage', 'kind': 'storage-maintenance', 'resources': {'diskPeakGiB': 1}},
        {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]
    m.update(extra or {})
    return m


def write_manifest(wd, m, name='m.json'):
    p = os.path.join(wd, name)
    with open(p, 'w') as f:
        json.dump(m, f)
    return p


class ManifestTests(unittest.TestCase):
    def test_stage_expansion_and_idempotent_renormalization(self):
        wd = git_work(self)
        m = M.normalize(manifest(wd))
        st = m['stages'][1]
        self.assertTrue(st['storageMaintenance'])
        self.assertEqual(st['kind'], 'command')
        self.assertEqual(st['command'], SG.MAINT_ARGV)
        self.assertEqual(st['exitCodes'], SG.MAINT_EXIT)
        self.assertEqual(st['resume'], 'restart')
        again = M.normalize(json.loads(json.dumps(m)))
        self.assertEqual(M.manifest_sha256(again), M.manifest_sha256(m))

    def problems(self, m):
        try:
            M.normalize(m)
        except M.ManifestError as e:
            return e.problems
        return []

    def test_missing_or_misplaced_stage(self):
        wd = git_work(self)
        no = manifest(wd, stages=[{'id': 'science', 'command': ['/usr/bin/true']}, {'id': 'gate', 'kind': 'gate',
                                                                                     'gate': 'G'}])
        self.assertTrue(any('exactly one stage' in p for p in self.problems(no)))
        early = manifest(wd, stages=[{'id': 'storage', 'kind': 'storage-maintenance', 'resources': {'diskPeakGiB': 1}},
                                     {'id': 'science', 'command': ['/usr/bin/true']},
                                     {'id': 'gate', 'kind': 'gate', 'gate': 'G'}])
        self.assertTrue(any('immediately before the gate' in p for p in self.problems(early)))
        two = manifest(wd)
        two['stages'].insert(1, {'id': 'storage2', 'kind': 'storage-maintenance', 'resources': {'diskPeakGiB': 1}})
        self.assertTrue(any('exactly one stage' in p for p in self.problems(two)))
        orphan = manifest(wd, storage='optout')
        self.assertTrue(any('needs a `storage` block' in p for p in self.problems(orphan)))

    def test_generated_command_cannot_be_replaced(self):
        wd = git_work(self)
        m = manifest(wd)
        m['stages'][1]['command'] = ['/usr/bin/true']
        self.assertTrue(any('not allowed in a storage-maintenance stage' in p for p in self.problems(m)))
        m = M.normalize(manifest(wd))
        m['stages'][1]['command'] = ['/usr/bin/true']
        self.assertTrue(any('runs the tool\'s own command only' in p for p in self.problems(m)))
        m = manifest(wd)
        del m['stages'][1]['resources']
        self.assertTrue(any('diskPeakGiB: required' in p for p in self.problems(m)))

    def test_opt_out_and_rule_safety(self):
        wd = git_work(self)
        for bad in ({'optOut': {'kind': 'whatever', 'reason': 'x' * 30}}, {'optOut': {'kind': 'test-fixture',
                                                                                      'reason': 'short'}},
                    {'optOut': {'kind': 'non-research', 'reason': 'a non-research campaign with records'}}):
            self.assertTrue(self.problems(manifest(wd, storage=bad, stages=[
                {'id': 'a', 'command': ['/usr/bin/true']}, {'id': 'g', 'kind': 'gate', 'gate': 'G'}])), bad)
        e, h = estimate(wd)
        for roots, glob in ((['data/VGT'], 'data/VGT/*'), (['src/x'], 'src/x/*'), (['research'], 'research/*'),
                            (['research/example/cache'], 'research/other/*'), (['../x/y'], '../x/y/*')):
            st = {'estimate': e, 'estimateSha256': h, 'roots': roots,
                  'rules': [{'glob': glob, 'class': 'compress', 'why': 'test'}]}
            self.assertTrue(self.problems(manifest(wd, storage=st)), roots)
        st = {'estimate': e, 'estimateSha256': h, **RULES}
        st['rules'] = st['rules'] + [{'glob': 'research/example/cache/*', 'class': 'delete', 'why': 'no'}]
        self.assertTrue(any('compress | duplicate | keep' in p for p in self.problems(manifest(wd, storage=st))))
        st = {'estimate': e, 'estimateSha256': 'f' * 10, **RULES}
        self.assertTrue(any('estimateSha256' in p for p in self.problems(manifest(wd, storage=st))))


class EstimateAndInitTests(unittest.TestCase):
    def test_init_requires_storage_and_records_policy(self):
        root, wd = tmpdir(self), git_work(self)
        legacy = manifest(wd, storage=None, stages=[{'id': 'a', 'command': ['/usr/bin/true']},
                                                    {'id': 'g', 'kind': 'gate', 'gate': 'G'}])
        r = cli(root, 'init', write_manifest(wd, legacy))
        self.assertEqual(r.returncode, 2)
        self.assertIn('policy 2.2.0', r.stderr)
        r = cli(root, 'init', write_manifest(wd, manifest(wd), 'ok.json'))
        self.assertEqual(r.returncode, 0, r.stderr)
        with open(os.path.join(root, 'sm', 'identity.json')) as f:
            self.assertEqual(json.load(f)['storagePolicy'], SG.POLICY)

    def test_invalid_capacity_estimates(self):
        root, wd = tmpdir(self), git_work(self)
        cases = {
            'missing category': [{'name': c, 'category': c, 'path': 'research/example', 'bytes': 0, 'basis': 'f'}
                                 for c in CATS[:-1]],
            'unknown bytes': [{'name': c, 'category': c, 'path': 'research/example', 'bytes': None, 'basis': 'f'}
                              for c in CATS],
            'negative': [{'name': c, 'category': c, 'path': 'research/example', 'bytes': -5, 'basis': 'f'}
                         for c in CATS],
            'over the reserve': [{'name': c, 'category': c, 'path': 'research/example', 'bytes': '100TiB',
                                  'basis': 'f'} for c in CATS],
            'no items': []}
        for i, (why, items) in enumerate(cases.items()):
            e, h = estimate(wd, items, f'e{i}.json')
            r = cli(root, 'init', write_manifest(wd, manifest(wd, cid=f'c{i}', est=(e, h)), f'm{i}.json'))
            self.assertEqual(r.returncode, 2, why)
            self.assertIn('storage estimate refused', r.stderr, why)
        e, h = estimate(wd, None, 'good.json')
        with open(os.path.join(wd, 'good.json'), 'a') as f:
            f.write(' ')
        r = cli(root, 'init', write_manifest(wd, manifest(wd, cid='pin', est=(e, h)), 'pin.json'))
        self.assertIn('differs from storage.estimateSha256', r.stderr)
        e, h = estimate(wd, None, 'small.json')
        m = manifest(wd, cid='cover', est=(e, h))
        m['stages'][0]['resources'] = {'diskPeakGiB': 50}
        r = cli(root, 'init', write_manifest(wd, m, 'cover.json'))
        self.assertIn('above the estimate', r.stderr)

    def test_low_disk_reserve_preflight(self):
        root, wd = tmpdir(self), git_work(self)
        m = manifest(wd, cid='low', extra={'resources': {'diskReserveGiB': 1_000_000, 'diskWarnGiB': 1_000_001}})
        r = cli(root, 'preflight', write_manifest(wd, m))
        self.assertEqual(r.returncode, 1)
        self.assertIn('ERROR  disk', r.stdout)

    def test_other_campaign_reservations(self):
        root, wd = tmpdir(self), git_work(self)
        other = os.path.join(root, 'busy')
        os.makedirs(other)
        free = os.statvfs(wd).f_bavail * os.statvfs(wd).f_frsize / 2 ** 30
        atomic_write_json(os.path.join(other, 'status.json'), {'state': 'running'})
        atomic_write_json(os.path.join(other, 'manifest.json'), {'stages': [
            {'kind': 'command', 'resources': {'diskPeakGiB': int(free)}}]})
        r = cli(root, 'init', write_manifest(wd, manifest(wd)))
        self.assertEqual(r.returncode, 2)
        self.assertIn('reserved by active campaigns', r.stderr)
        atomic_write_json(os.path.join(other, 'status.json'), {'state': 'complete'})
        self.assertEqual(cli(root, 'init', write_manifest(wd, manifest(wd))).returncode, 0)

    def test_legacy_campaign_preflight_warns_not_fails(self):
        root, wd = tmpdir(self), git_work(self)
        st = Store(root, 'old')
        os.makedirs(st.dir)
        m = M.normalize(manifest(wd, cid='old', storage=None, stages=[{'id': 'a', 'command': ['/usr/bin/true']},
                                                                      {'id': 'g', 'kind': 'gate', 'gate': 'G'}]))
        atomic_write_json(st.p('manifest.json'), m)
        digest, tool_dir = release.install(root)
        atomic_write_json(st.p('identity.json'), {'campaign': 'old', 'toolDir': tool_dir, 'toolDigest': digest,
                                                  'python': sys.executable, 'manifestSha256': M.manifest_sha256(m)})
        atomic_write_json(st.p('status.json'), {'state': 'created', 'stages': {}})
        r = cli(root, 'preflight', 'old')
        self.assertIn('WARN   storage policy', r.stdout)
        self.assertIn('legacy manifest', r.stdout)
        r = cli(root, 'preflight', write_manifest(wd, m, 'new.json'))
        self.assertIn('ERROR  storage policy', r.stdout)


class AdmissionAndSnapshotTests(unittest.TestCase):
    def test_start_refused_while_maintenance_holds_lock(self):
        root, wd = tmpdir(self), git_work(self)
        self.assertEqual(cli(root, 'init', write_manifest(wd, manifest(wd))).returncode, 0)
        lock = os.path.join(root, SG.LOCK_NAME)
        h = subprocess.Popen([sys.executable, '-c', 'import fcntl,os,sys,time; fd=os.open(sys.argv[1],os.O_RDWR|'
                              'os.O_CREAT); fcntl.flock(fd,fcntl.LOCK_EX); print(1,flush=True); time.sleep(30)', lock],
                             stdout=subprocess.PIPE)
        try:
            h.stdout.readline()
            self.assertTrue(SG.admission_busy(root))
            r = cli(root, 'start', 'sm', '--without-watchdog')
            self.assertEqual(r.returncode, 5, r.stderr)
            self.assertIn('storage maintenance holds', r.stderr)
        finally:
            h.kill()
            h.wait()
            h.stdout.close()
        self.assertFalse(SG.admission_busy(root))

    def test_snapshot_carries_engine_and_old_snapshots_verify(self):
        root = tmpdir(self)
        d, target = release.install(root)
        self.assertTrue(os.path.exists(os.path.join(target, 'storage_maintenance.py')))
        self.assertEqual(release.verify(target), d)
        old = os.path.join(root, 'old-snap')
        shutil.copytree(target, old)
        os.chmod(os.path.join(old, 'storage_maintenance.py'), 0o644)
        os.unlink(os.path.join(old, 'storage_maintenance.py'))
        self.assertNotEqual(release.verify(old), d)  # a pre-2.2.0 snapshot keeps its own (different) digest


def fake_campaign(test, wd, stages_complete=True, cid='sm', storage='rules'):
    """A stored campaign (manifest, identity, status) without units, for in-process stage and gate tests."""
    root = tmpdir(test, onroot=True)  # the maintenance scratch lives in the campaign directory (same filesystem)
    st = Store(root, cid)
    os.makedirs(st.dir)
    stages = None if storage != 'optout' else [{'id': 'science', 'command': ['/usr/bin/true']},
                                                {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]
    m = M.normalize(manifest(wd, cid=cid, storage=storage, stages=stages))
    atomic_write_json(st.p('manifest.json'), m)
    atomic_write_json(st.p('identity.json'), {'campaign': cid, 'manifestSha256': M.manifest_sha256(m),
                                              'storagePolicy': SG.POLICY, 'toolDir': TOOL_DIR})
    atomic_write_json(st.p('status.json'), {'state': 'running', 'stages': {
        s['id']: {'state': 'complete' if (stages_complete and s['kind'] == 'command' and not s.get('storageMaintenance'))
                  else 'pending', 'attempts': []} for s in m['stages']}})
    return st, m


def gen(wd, *extra):
    subprocess.run([sys.executable, '-I', FIXTURE, 'gen', '--dir', wd] + list(extra), check=True, capture_output=True)


class StageAndGateTests(unittest.TestCase):
    def setUp(self):
        self.out = []

    def test_refused_before_science_complete_then_clean_and_idempotent(self):
        wd = git_work(self)
        gen(wd)
        st, m = fake_campaign(self, wd, stages_complete=False)
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 2)
        self.assertFalse(os.path.exists(SG.record_path(st.dir)))
        st, m = fake_campaign(self, wd)
        before = {p: sha(os.path.join(wd, p)) for p in ('research/example/cache/jobs/j1/archive.sqlite',
                                                         'research/example/cache/rows.jsonl')}
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 0, self.out)
        with open(SG.record_path(st.dir)) as f:
            rec = json.load(f)
        self.assertEqual(rec['verdict'], 'clean')
        self.assertEqual(rec['total']['done'], 4)  # 2 archives compressed, 2 duplicate datasets removed
        self.assertEqual(rec['ledger']['retainedLocations'], ['research/example/cache/datasets/D19.gb2ds'])
        self.assertGreater(rec['ledger']['zstBytesCreated'], 0)
        self.assertIn('beforeBytes', rec['availability'])
        self.assertEqual(rec['inventoryAfter']['unclassified']['files'], 5)
        self.assertFalse(os.path.exists(os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite')))
        self.assertEqual(sha(os.path.join(wd, 'research/example/cache/rows.jsonl')),
                         before['research/example/cache/rows.jsonl'])  # unclassified: untouched
        ok, why, summ = SG.gate_check(m, st.dir, st.identity())
        self.assertTrue(ok, why)
        self.assertEqual(summ['done'], 4)
        # repeat execution: nothing redone, still clean
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 0)
        with open(SG.record_path(st.dir)) as f:
            self.assertEqual(json.load(f)['dryRun2'], {'pending': 0, 'done': 4, 'skip': 0})
        # restore through the CLI path
        to = os.path.join(wd, 'restored.sqlite')
        E = SG.engine()
        self.assertEqual(E.main(['restore', rec['plan']['path'], '--action', 'M00001', '--to', to]), 0)
        self.assertEqual(sha(to), before['research/example/cache/jobs/j1/archive.sqlite'])

    def test_busy_while_another_maintenance_holds_the_root_lock(self):
        wd = git_work(self)
        gen(wd)
        st, m = fake_campaign(self, wd)
        lock = os.path.join(os.path.dirname(st.dir), SG.LOCK_NAME)
        h = subprocess.Popen([sys.executable, '-c', 'import fcntl,os,sys,time; fd=os.open(sys.argv[1],os.O_RDWR|'
                              'os.O_CREAT); fcntl.flock(fd,fcntl.LOCK_EX); print(1,flush=True); time.sleep(30)', lock],
                             stdout=subprocess.PIPE)
        try:
            h.stdout.readline()
            self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 5)
            self.assertEqual(SG.MAINT_EXIT['5'], 'transient')
        finally:
            h.kill()
            h.wait()
            h.stdout.close()
        self.assertTrue(os.path.exists(os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite')))
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 0, self.out)

    def test_gate_refuses_missing_unbound_failed_or_tampered(self):
        wd = git_work(self)
        gen(wd)
        st, m = fake_campaign(self, wd)
        ok, why, _ = SG.gate_check(m, st.dir, st.identity())
        self.assertFalse(ok)
        self.assertIn('missing', why)
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 0)
        ident = dict(st.identity(), manifestSha256='0' * 64)
        self.assertIn('not bound', SG.gate_check(m, st.dir, ident)[1])
        with open(SG.record_path(st.dir)) as f:
            rec = json.load(f)
        os.chmod(rec['log']['path'], 0o644)
        with open(rec['log']['path'], 'a') as f:
            f.write('{"t": "x", "event": "tamper"}\n')
        self.assertIn('changed after its record', SG.gate_check(m, st.dir, st.identity())[1])
        atomic_write_json(SG.record_path(st.dir), {**rec, 'verdict': 'failed'})
        self.assertIn('verdict failed', SG.gate_check(m, st.dir, st.identity())[1])

    def test_failure_record_then_independent_rerun(self):
        wd = git_work(self)
        gen(wd, '--corrupt', 'j1')
        st, m = fake_campaign(self, wd)
        rc = SG.run_maintenance(st.dir, self.out.append)
        self.assertEqual(rc, 3)
        with open(SG.record_path(st.dir)) as f:
            rec = json.load(f)
        self.assertEqual(rec['verdict'], 'failed')
        self.assertEqual(rec['failedStep'], 'apply')
        self.assertTrue(os.path.exists(os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite')))
        self.assertFalse(SG.gate_check(m, st.dir, st.identity())[0])
        # the cause is repaired (a fresh file replaces the corrupted one): the rerun keeps the immutable plan, skips the
        # changed file as a stale entry and completes; nothing else is redone
        p = os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite')
        os.unlink(p)
        gen(wd)
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 0, self.out)
        with open(SG.record_path(st.dir)) as f:
            rec = json.load(f)
        self.assertEqual(rec['verdict'], 'clean')
        self.assertEqual([s['path'] for s in rec['skipped']], ['research/example/cache/jobs/j1/archive.sqlite'])
        self.assertTrue(any('skipped' in n for n in rec['next']))

    def test_opt_out_and_legacy_gate(self):
        wd = git_work(self)
        st, m = fake_campaign(self, wd, storage='optout')
        ok, _, summ = SG.gate_check(m, st.dir, st.identity())
        self.assertTrue(ok)
        self.assertEqual(summ['optOut']['kind'], 'test-fixture')
        m2 = dict(m, storage=None)
        self.assertEqual(SG.gate_check(m2, st.dir, st.identity())[2]['policy'], 'legacy')

    def test_inventory_only_for_failed_campaign_and_zero_eligible(self):
        wd = git_work(self)
        gen(wd)
        st, m = fake_campaign(self, wd, stages_complete=False)
        snap = {r: sha(os.path.join(wd, r)) for r in ('research/example/cache/jobs/j1/archive.sqlite',)}
        path = SG.inventory(st.dir, self.out.append)
        with open(path) as f:
            inv = json.load(f)
        self.assertEqual(inv['mode'], 'inventory-only')
        self.assertEqual(inv['byClass']['compress']['files'], 2)
        self.assertEqual({r: sha(os.path.join(wd, r)) for r in snap}, snap)
        wd2 = git_work(self)
        os.makedirs(os.path.join(wd2, 'research/example/cache'))
        st2, m2 = fake_campaign(self, wd2, cid='empty')
        self.assertEqual(SG.run_maintenance(st2.dir, self.out.append), 0)
        with open(SG.record_path(st2.dir)) as f:
            rec = json.load(f)
        self.assertTrue(rec['zeroEligible'])
        self.assertEqual(rec['verdict'], 'clean')

    def test_deferred_pass_only_after_gate(self):
        wd = git_work(self)
        gen(wd)
        rules = json.loads(json.dumps(RULES))
        rules['rules'][0]['deferred'] = True
        e, h = estimate(wd)
        st, m = fake_campaign(self, wd, storage={'estimate': e, 'estimateSha256': h, **rules})
        self.assertEqual(SG.run_maintenance(st.dir, self.out.append), 0)
        with open(SG.record_path(st.dir)) as f:
            rec = json.load(f)
        self.assertEqual(len(rec['deferred']), 2)
        self.assertTrue(os.path.exists(os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite')))
        self.assertTrue(any('deferred-pass' in n for n in rec['next']))
        self.assertEqual(SG.deferred_pass(st.dir, 'review done', self.out.append), 2)  # not complete yet
        s = st.status()
        s['state'] = 'complete'
        atomic_write_json(st.p('status.json'), s)
        self.assertEqual(SG.deferred_pass(st.dir, '', self.out.append), 2)
        self.assertEqual(SG.deferred_pass(st.dir, 'owner review complete', self.out.append), 0, self.out)
        self.assertFalse(os.path.exists(os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite')))
        with open(os.path.join(SG.sdir(st.dir), 'deferred', 'record.json')) as f:
            self.assertEqual(json.load(f)['ledger']['done'], 2)


def make_zip(path, files):
    """A handoff-shaped ZIP through the suite's own fixture (SHA256SUMS + MANIFEST.tsv, fresh-extraction verifiable)."""
    src = os.path.join(os.path.dirname(path), 'zip-src-' + os.path.basename(path))
    os.makedirs(src)
    for n, b in files.items():
        with open(os.path.join(src, n), 'wb') as f:
            f.write(b)
    subprocess.run([sys.executable, '-I', os.path.join(TOOL_DIR, 'fixtures', 'make_handoff.py'), '--out', path] +
                   [os.path.join(src, n) for n in files], check=True, capture_output=True)


class HandoffTests(unittest.TestCase):
    def test_final_refused_until_complete_partial_records_inventory(self):
        root, wd = tmpdir(self), git_work(self)
        gen(wd)
        self.assertEqual(cli(root, 'init', write_manifest(wd, manifest(wd))).returncode, 0)
        z = os.path.join(wd, 'sm-handoff.zip')
        zp = os.path.join(wd, 'sm-partial-handoff.zip')
        for p in (z, zp):
            make_zip(p, {'a.txt': b'alpha\n'})
        r = cli(root, 'handoff', 'register', 'sm', '--path', z, '--kind', 'final')
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn('needs the campaign COMPLETE', r.stderr)
        r = cli(root, 'handoff', 'register', 'sm', '--path', zp, '--kind', 'partial')
        self.assertEqual(r.returncode, 0, r.stderr)
        with open(os.path.join(root, 'sm', 'handoff-pending.json')) as f:
            pend = json.load(f)
        self.assertTrue(os.path.exists(pend['storageInventory']))


@unittest.skipUnless(os.environ.get('MT_CAMPAIGN_E2E') == '1', 'real systemd units: set MT_CAMPAIGN_E2E=1')
class RealSupervisedEndToEnd(unittest.TestCase):
    """Real supervisor, attempt units and a transient watchdog on an isolated root (units prefix mtcsmt)."""

    def run_campaign(self, wd, root, m, cid, unit, timeout=300, until=('complete', 'failed', 'blocked', 'stopped')):
        mp = write_manifest(wd, m, f'{cid}.json')
        r = cli(root, 'init', mp)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        r = cli(root, 'start', cid)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return self.wait(root, cid, timeout, until)

    def wait(self, root, cid, timeout, until):
        t0 = time.time()
        while time.time() - t0 < timeout:
            s = json.loads(cli(root, 'status', cid, '--json').stdout)
            if s['state'] in until:
                return s
            time.sleep(2)
        self.fail(f'{cid} did not reach {until} in {timeout} s')

    def setUp(self):
        self.root = tmpdir(self, onroot=True)
        self.unit = 'mtcsmt-watchdog'
        r = cli(self.root, 'watchdog-transient', '--unit', self.unit, '--interval', '10', '--slice', 'mtcsmtctl.slice')
        self.assertEqual(r.returncode, 0, r.stderr)
        time.sleep(3)

    def tearDown(self):
        for cid in os.listdir(self.root):
            if os.path.isfile(os.path.join(self.root, cid, 'status.json')):
                cli(self.root, 'stop', cid)
        cli(self.root, 'watchdog-transient', '--unit', self.unit, '--stop')
        for sl in ('mtcsmtwork.slice', 'mtcsmtctl.slice'):
            subprocess.run(['/usr/bin/systemctl', '--user', 'stop', sl], capture_output=True)

    def manifest_e2e(self, wd, cid, science):
        e, h = estimate(wd)
        return {'schema': SCHEMA, 'campaign': cid, 'workdir': wd,
                'units': {'prefix': 'mtcsmt', 'workSlice': 'mtcsmtwork.slice', 'controlSlice': 'mtcsmtctl.slice',
                          'sliceMemoryHigh': '2G', 'sliceMemoryMax': '3G', 'supervisorMemoryMax': '256M',
                          'stopTimeoutSeconds': 15},
                'monitor': {'pollSeconds': 1, 'heartbeatSeconds': 3, 'resourceSampleSeconds': 5,
                            'heartbeatStaleSeconds': 30, 'heartbeatRestartSeconds': 60, 'watchdogIntervalSeconds': 10},
                'retry': {'backoffSeconds': [2, 4, 8]},
                'storage': {'estimate': e, 'estimateSha256': h, **RULES},
                'stages': [{'id': 'science', 'command': [sys.executable, '-I', FIXTURE, 'gen', '--dir', wd] + science,
                            'resources': {'memoryHigh': '512M', 'memoryMax': '1G'},
                            'timeouts': {'stallSeconds': 120, 'maxSeconds': 300}, 'exitCodes': {'3': 'integrity'}},
                           {'id': 'storage', 'kind': 'storage-maintenance',
                            'resources': {'memoryHigh': '512M', 'memoryMax': '1G', 'diskPeakGiB': 1},
                            'timeouts': {'stallSeconds': 120, 'maxSeconds': 300}},
                           {'id': 'gate', 'kind': 'gate', 'gate': 'Gate E2E',
                            'deliverables': [{'path': 'research/example/results/summary.json'}]}]}

    def test_successful_completion_status_restore(self):
        wd = git_work(self)
        s = self.run_campaign(wd, self.root, self.manifest_e2e(wd, 'e2e-ok', []), 'e2e-ok', self.unit)
        self.assertEqual(s['state'], 'complete', json.dumps(s, indent=1)[:3000])
        term = s['terminal']
        self.assertEqual(term['storage']['verdict'], 'clean')
        self.assertEqual(term['storage']['done'], 4)
        st = cli(self.root, 'status', 'e2e-ok').stdout
        self.assertIn('storage     stage storage: clean — 4 action(s) done, 0 skipped', st)
        to = os.path.join(wd, 'r.sqlite')
        r = cli(self.root, 'storage', 'restore', 'e2e-ok', '--action', 'M00001', '--to', to)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(cli(self.root, 'storage', 'verify', 'e2e-ok').returncode, 0)

    def test_science_failure_partial_then_maintenance_failure_and_independent_resume(self):
        wd = git_work(self)
        flag = os.path.join(wd, 'science-ok.flag')
        s = self.run_campaign(wd, self.root, self.manifest_e2e(wd, 'e2e-fix', ['--fail-unless', flag, '--corrupt',
                                                                               'j1']), 'e2e-fix', self.unit)
        self.assertEqual(s['state'], 'failed')
        # failed campaign: inventory only, partial handoff allowed, nothing changed
        r = cli(self.root, 'storage', 'inventory', 'e2e-fix')
        self.assertEqual(r.returncode, 0, r.stderr)
        zp = os.path.join(wd, 'e2e-fix-partial-handoff.zip')
        make_zip(zp, {'README.md': b'partial\n'})
        r = cli(self.root, 'handoff', 'register', 'e2e-fix', '--path', zp, '--kind', 'partial')
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        # the science is repaired; the corrupted archive makes the maintenance fail closed (integrity, no retry)
        open(flag, 'w').close()
        r = cli(self.root, 'resume', 'e2e-fix', '--note', 'science input repaired (test)')
        self.assertEqual(r.returncode, 0, r.stderr)
        s = self.wait(self.root, 'e2e-fix', 300, ('complete', 'failed', 'blocked'))
        self.assertEqual(s['state'], 'failed', json.dumps(s, indent=1)[:2000])
        stages = {x['id']: x for x in s['stages']}
        self.assertEqual(stages['science']['state'], 'complete')
        self.assertEqual(stages['storage']['state'], 'failed')
        self.assertIn('storage maintenance FAILED at apply', cli(self.root, 'status', 'e2e-fix').stdout)
        sci_attempts = stages['science']['attempts']
        # repair the archive; resume reruns ONLY the storage stage (science attempts unchanged)
        os.unlink(os.path.join(wd, 'research/example/cache/jobs/j1/archive.sqlite'))
        gen(wd)
        r = cli(self.root, 'resume', 'e2e-fix', '--note', 'archive repaired (test)')
        self.assertEqual(r.returncode, 0, r.stderr)
        s = self.wait(self.root, 'e2e-fix', 300, ('complete', 'failed', 'blocked'))
        self.assertEqual(s['state'], 'complete', json.dumps(s, indent=1)[:2000])
        stages = {x['id']: x for x in s['stages']}
        self.assertEqual(stages['science']['attempts'], sci_attempts)
        self.assertEqual(s['terminal']['storage']['skipped'], 1)


if __name__ == '__main__':
    unittest.main()
