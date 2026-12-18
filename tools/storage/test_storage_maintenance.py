#!/usr/bin/env python3
"""Fixture tests of tools/storage/storage_maintenance.py (isolated temporary git repositories only; never the
project's data). Run: python3 -I -m unittest tools/storage/test_storage_maintenance.py  (from the repository root)
or python3 -I tools/storage/test_storage_maintenance.py."""
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import storage_maintenance as SM  # noqa: E402

TOOL = os.path.join(HERE, 'storage_maintenance.py')
HOLD = '''import sqlite3,sys,time
db=sqlite3.connect(sys.argv[1],isolation_level=None); db.execute('PRAGMA journal_mode=DELETE'); db.execute('BEGIN EXCLUSIVE')
print('held',flush=True); time.sleep(float(sys.argv[2]))'''


def run(*args, ok=True):
    r = subprocess.run([sys.executable, '-I', TOOL] + [str(a) for a in args], capture_output=True, text=True)
    if ok is True and r.returncode != 0:
        raise AssertionError(f'{args}: exit {r.returncode}\n{r.stdout}\n{r.stderr}')
    return r


def git(root, *a):
    subprocess.run(['git', '-C', root] + list(a), check=True, capture_output=True)


class Fixture(unittest.TestCase):
    def setUp(self):
        # on the root filesystem (the 100 GiB reserve is measured where the files are; /tmp is a small tmpfs)
        base = os.environ.get('MT_STORAGE_TEST_DIR') or os.path.expanduser('~/.cache/mt-storage-tests')
        os.makedirs(base, exist_ok=True)
        self.tmp = tempfile.TemporaryDirectory(prefix='mt-sm-test-', dir=base)
        self.root = os.path.realpath(self.tmp.name)
        self.repo = os.path.join(self.root, 'repo')
        os.makedirs(self.repo)
        git(self.repo, 'init', '-q')
        git(self.repo, 'config', 'user.email', 't@example.invalid')
        git(self.repo, 'config', 'user.name', 't')
        with open(os.path.join(self.repo, '.gitignore'), 'w') as f:
            f.write('cache/\n')
        os.makedirs(os.path.join(self.repo, 'research/s/cache/jobs/j1/dataset'))
        os.makedirs(os.path.join(self.repo, 'research/s/cache/jobs/j2/dataset'))
        os.makedirs(os.path.join(self.repo, 'research/s/cache/datasets'))
        self.db = 'research/s/cache/jobs/j1/archive.sqlite'
        c = sqlite3.connect(os.path.join(self.repo, self.db))
        c.execute('PRAGMA journal_mode=DELETE')
        c.execute('CREATE TABLE points (k TEXT PRIMARY KEY, v BLOB)')
        c.executemany('INSERT INTO points VALUES (?, ?)', [(f'k{i}', os.urandom(64) * 4) for i in range(6000)])
        c.commit()
        c.close()
        self.jl = 'research/s/cache/rows.jsonl'
        with open(os.path.join(self.repo, self.jl), 'w') as f:
            for i in range(5000):
                f.write(json.dumps({'i': i, 'v': [i] * 20}) + '\n')
        blob = os.urandom(300_000)
        for rel in ('research/s/cache/jobs/j1/dataset/D19.gb2ds', 'research/s/cache/jobs/j2/dataset/D19.gb2ds',
                    'research/s/cache/datasets/D19.gb2ds'):
            with open(os.path.join(self.repo, rel), 'wb') as f:
                f.write(blob)
            with open(os.path.join(self.repo, rel + '.json'), 'w') as f:
                f.write('{}')
        for j in ('j1', 'j2'):
            open(os.path.join(self.repo, f'research/s/cache/jobs/{j}/job.lock'), 'w').close()
        with open(os.path.join(self.repo, 'research/s/tracked.jsonl'), 'w') as f:
            f.write('{"a": 1}\n' * 1000)
        git(self.repo, 'add', '.gitignore', 'research/s/tracked.jsonl')
        git(self.repo, 'commit', '-q', '-m', 'fixture')
        self.plan_path = os.path.join(self.root, 'plan.json')
        self.log = os.path.join(self.root, 'log', 'tx.jsonl')
        self.scratch = os.path.join(self.root, 'scratch')

    def tearDown(self):
        self.tmp.cleanup()

    def plan(self, actions, **kw):
        p = {'schema': SM.SCHEMA_PLAN, 'id': 'fixture', 'root': self.repo, 'git': True, 'actions': actions,
             'excluded': []}
        p.update(kw)
        with open(self.plan_path, 'w') as f:
            json.dump(p, f)
        return p

    def act(self, rel, op, aid, **kw):
        base = dict(group='G', **{'class': 'test'}, owner='fixture', retention='test', deps='none', restore='test')
        base.update(kw)
        return SM.make_action(self.repo, rel, op, aid, **base)

    def full(self, rel):
        return os.path.join(self.repo, rel)


class TestPlanValidation(Fixture):
    def test_overlap_and_retained_survival(self):
        a = self.act(self.db, 'compress', 'A1', reader='sqlite')
        b = dict(a, id='A2')
        self.assertTrue(any('also action' in x for x in SM.validate_plan(self.plan([a, b]))))
        d1 = self.act('research/s/cache/jobs/j1/dataset/D19.gb2ds', 'remove-duplicate', 'D1')
        d2 = self.act('research/s/cache/jobs/j2/dataset/D19.gb2ds', 'remove-duplicate', 'D2')
        d1['retained'] = {'path': d2['path'], 'sha256': d2['sha256']}
        d2['retained'] = {'path': d1['path'], 'sha256': d1['sha256']}
        bad = SM.validate_plan(self.plan([d1, d2]))
        self.assertTrue(any('would not survive' in x for x in bad), bad)

    def test_paths_outside_root_and_missing_fields(self):
        a = self.act(self.db, 'compress', 'A1')
        for p in ('../x', '/etc/passwd', 'a/../../b', ''):
            bad = SM.validate_plan(self.plan([dict(a, path=p)]))
            self.assertTrue(any('.path' in x for x in bad), (p, bad))
        bad = SM.validate_plan(self.plan([dict(a, sha256='0' * 10, retention='')]))
        self.assertTrue(any('sha256' in x for x in bad) and any('retention' in x for x in bad))
        self.assertTrue(any('recompressed' in x for x in SM.validate_plan(self.plan([dict(a, path='x.zst')]))))

    def test_invalid_plan_refused_by_cli(self):
        with open(self.plan_path, 'w') as f:
            f.write('{"schema": "mt-storage-plan/1", "schema": "x"}')
        r = run('check', self.plan_path, ok=False)
        self.assertEqual(r.returncode, 2, r.stderr)


class TestCompress(Fixture):
    def test_compress_verify_restore_idempotent(self):
        a = self.act(self.db, 'compress', 'A1', reader='sqlite', readerCheck=True, lock='research/s/cache/jobs/j1')
        b = self.act(self.jl, 'compress', 'A2', reader='jsonl', readerCheck=True)
        self.plan([a, b])
        self.assertEqual(json.loads(run('check', self.plan_path).stdout.strip().splitlines()[-1])['pending'], 2)
        run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch, '--limit', '1')
        self.assertFalse(os.path.exists(self.full(self.db)))
        self.assertTrue(os.path.exists(self.full(self.db) + '.zst'))
        self.assertTrue(os.path.exists(self.full(self.jl)))
        run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch)
        self.assertFalse(os.path.exists(self.full(self.jl)))
        self.assertEqual(os.listdir(self.scratch), [])
        recs = [json.loads(x) for x in open(self.log)]
        done = [r for r in recs if r.get('event') == 'done']
        self.assertEqual(len(done), 2)
        self.assertEqual(done[0]['readerCheck']['integrityCheck'], 'ok')
        self.assertEqual(done[0]['readerCheck']['tables']['points'], 6000)
        self.assertEqual(done[1]['readerCheck']['parsedRecords'], 5000)
        self.assertGreater(done[0]['freedAllocBytes'], 0)
        out = os.path.join(self.root, 'verify.json')
        run('verify', self.plan_path, '--log', self.log, '--deep', '--out', out)
        self.assertEqual(json.load(open(out))['verified'], 2)
        # second dry run: idempotent (nothing pending, nothing new)
        c = json.loads(run('check', self.plan_path, '--log', self.log).stdout.strip().splitlines()[-1])
        self.assertEqual(c, {'pending': 0, 'done': 2, 'skip': 0})
        r = run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch)
        self.assertEqual(json.loads(r.stdout.strip().splitlines()[-1])['already'], 2)
        # restore: write-once, exact bytes
        to = os.path.join(self.root, 'restored.sqlite')
        run('restore', self.plan_path, '--action', 'A1', '--to', to)
        self.assertEqual(SM.sha256_file(to)[0], a['sha256'])
        self.assertEqual(run('restore', self.plan_path, '--action', 'A1', '--to', to, ok=False).returncode, 2)
        run('restore', self.plan_path, '--action', 'A1')
        self.assertEqual(SM.sha256_file(self.full(self.db))[0], a['sha256'])
        rep = json.loads(run('report', self.plan_path, '--log', self.log).stdout)
        self.assertEqual(rep['done'], 2)

    CONSUMER = 'import json,sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(json.dumps({"rows": c.execute("select count(*) from points").fetchone()[0] + int(sys.argv[2])}))'

    def test_consumer_mismatch_fails_closed(self):
        a = self.act(self.db, 'compress', 'A1', reader='sqlite', readerCheck=True,
                     consumer={'argv': [sys.executable, '-c', self.CONSUMER, '{file}', '1'],
                               'matchTables': {'rows': 'points'}})
        self.plan([a])
        r = run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch, ok=False)
        self.assertEqual(r.returncode, 3, r.stderr)
        self.assertTrue(os.path.exists(self.full(self.db)) and not os.path.exists(self.full(self.db) + '.zst'))
        self.assertEqual([f for f in os.listdir(os.path.dirname(self.full(self.db))) if 'partial' in f], [])
        self.assertEqual(os.listdir(self.scratch), [])

    def test_consumer_ok(self):
        a = self.act(self.db, 'compress', 'A1', reader='sqlite', readerCheck=True,
                     consumer={'argv': [sys.executable, '-c', self.CONSUMER, '{file}', '0'],
                               'matchTables': {'rows': 'points'}})
        self.plan([a])
        run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch)
        with open(self.log) as f:
            done = [json.loads(x) for x in f if '"done"' in x][0]
        self.assertEqual(done['readerCheck']['consumer']['matched'], {'rows': 'points'})

    def test_stale_plan_skipped(self):
        a = self.act(self.jl, 'compress', 'A1')
        self.plan([a])
        time.sleep(0.01)
        with open(self.full(self.jl), 'a') as f:
            f.write('{"x": 1}\n')
        r = run('apply', self.plan_path, '--log', self.log)
        self.assertIn('stale plan', r.stdout)
        self.assertTrue(os.path.exists(self.full(self.jl)))

    def test_same_size_content_change_fails_closed(self):
        a = self.act(self.jl, 'compress', 'A1')
        st = os.stat(self.full(self.jl))
        with open(self.full(self.jl), 'r+b') as f:
            f.write(b'X')
        os.utime(self.full(self.jl), ns=(st.st_atime_ns, st.st_mtime_ns))
        self.plan([a])
        r = run('apply', self.plan_path, '--log', self.log, ok=False)
        self.assertEqual(r.returncode, 3, r.stderr)
        self.assertTrue(os.path.exists(self.full(self.jl)))
        self.assertFalse(os.path.exists(self.full(self.jl) + '.zst'))

    def test_symlink_hardlink_tracked_open_skipped(self):
        link = 'research/s/cache/link.jsonl'
        os.symlink(self.full(self.jl), self.full(link))
        hard = 'research/s/cache/jobs/j2/hard.bin'
        with open(self.full(hard), 'wb') as f:
            f.write(b'x' * 1000)
        os.link(self.full(hard), self.full(hard) + '.2')
        acts = [self.act(link, 'compress', 'L1', sha='a' * 64), self.act(hard, 'compress', 'H1'),
                self.act('research/s/tracked.jsonl', 'compress', 'T1'), self.act(self.jl, 'compress', 'O1')]
        self.plan(acts)
        holder = subprocess.Popen([sys.executable, '-c', 'import sys,time; f=open(sys.argv[1]); print(1,flush=True);'
                                   ' time.sleep(30)', self.full(self.jl)], stdout=subprocess.PIPE)
        holder.stdout.readline()
        try:
            r = run('apply', self.plan_path, '--log', self.log)
        finally:
            holder.kill()
            holder.wait()
        self.assertIn('symlink', r.stdout)
        self.assertIn('hard links', r.stdout)
        self.assertIn('tracked by git', r.stdout)
        self.assertIn('is open', r.stdout)
        self.assertEqual(json.loads(r.stdout.strip().splitlines()[-1])['skipped'], 4)
        for rel in (self.jl, hard, 'research/s/tracked.jsonl'):
            self.assertTrue(os.path.exists(self.full(rel)))
        self.assertTrue(os.path.islink(self.full(link)))

    def test_live_sqlite_and_job_lock_skipped(self):
        a = self.act(self.db, 'compress', 'A1', reader='sqlite', lock='research/s/cache/jobs/j1')
        self.plan([a])
        holder = subprocess.Popen([sys.executable, '-c', HOLD, self.full('research/s/cache/jobs/j1/job.lock'), '30'],
                                  stdout=subprocess.PIPE)
        holder.stdout.readline()
        try:
            r = run('apply', self.plan_path, '--log', self.log)
        finally:
            holder.kill()
            holder.wait()
        self.assertIn('job lock', r.stdout)
        with open(self.full(self.db) + '-wal', 'wb') as f:
            f.write(b'w' * 100)
        r = run('apply', self.plan_path, '--log', self.log)
        self.assertIn('-wal exists', r.stdout)
        os.unlink(self.full(self.db) + '-wal')
        run('apply', self.plan_path, '--log', self.log)
        self.assertTrue(os.path.exists(self.full(self.db) + '.zst'))

    def test_existing_zst_never_overwritten(self):
        a = self.act(self.jl, 'compress', 'A1')
        self.plan([a])
        with open(self.full(self.jl) + '.zst', 'wb') as f:
            f.write(b'other')
        r = run('apply', self.plan_path, '--log', self.log)
        self.assertIn('never overwritten', r.stdout)
        self.assertEqual(open(self.full(self.jl) + '.zst', 'rb').read(), b'other')

    def test_reserve_refuses(self):
        a = self.act(self.jl, 'compress', 'A1')
        self.plan([a])
        r = run('apply', self.plan_path, '--log', self.log, '--reserve-gib', '1000000', ok=False)
        self.assertEqual(r.returncode, 4, r.stderr)
        self.assertTrue(os.path.exists(self.full(self.jl)))
        self.assertEqual(run('apply', self.plan_path, '--log', self.log, '--reserve-gib', '50', ok=False).returncode, 2)

    def _interrupted(self, published):
        a = self.act(self.jl, 'compress', 'A1')
        p = self.plan([a])
        log = SM.TxLog(self.log, p, self.plan_path)
        part = self.full(self.jl) + '.zst.partial-999999'
        subprocess.run(['zstd', '-q', '-3', self.full(self.jl), '-o', part], check=True)
        log.append({'action': 'A1', 'event': 'intent', 'op': 'compress', 'path': self.jl, 'part': part})
        if published:
            os.link(part, self.full(self.jl) + '.zst')
        return a, part

    def test_recover_unpublished_partial(self):
        a, part = self._interrupted(False)
        run('apply', self.plan_path, '--log', self.log)
        self.assertFalse(os.path.exists(part))
        self.assertFalse(os.path.exists(self.full(self.jl)))
        run('verify', self.plan_path, '--log', self.log, '--deep')

    def test_recover_published_before_retire(self):
        a, part = self._interrupted(True)
        run('apply', self.plan_path, '--log', self.log)
        self.assertFalse(os.path.exists(self.full(self.jl)))
        recs = [json.loads(x) for x in open(self.log)]
        self.assertTrue(any(r.get('event') == 'recover' and 'retiring' in r.get('detail', '') for r in recs))
        run('verify', self.plan_path, '--log', self.log, '--deep')

    def test_recover_bad_published_zst_fails_closed(self):
        a, part = self._interrupted(False)
        os.unlink(part)
        with open(self.full(self.jl) + '.zst', 'wb') as f:
            f.write(b'garbage')
        r = run('apply', self.plan_path, '--log', self.log, ok=False)
        self.assertEqual(r.returncode, 3)
        self.assertTrue(os.path.exists(self.full(self.jl)))

    def test_torn_log_and_changed_plan(self):
        a = self.act(self.jl, 'compress', 'A1')
        self.plan([a])
        run('apply', self.plan_path, '--log', self.log)
        with open(self.log, 'a') as f:
            f.write('{"t": "x", "act')
        self.assertEqual(run('apply', self.plan_path, '--log', self.log, ok=False).returncode, 3)
        os.unlink(self.log)
        run('apply', self.plan_path, '--log', self.log)  # a new log sees the action already done on disk
        self.plan([a], id='fixture', note='changed')
        self.assertEqual(run('apply', self.plan_path, '--log', self.log, ok=False).returncode, 3)

    def test_admission_lock_and_quiet_root(self):
        a = self.act(self.jl, 'compress', 'A1')
        self.plan([a])
        lock = os.path.join(self.root, 'campaigns', 'storage-maintenance.lock')
        os.makedirs(os.path.dirname(lock))
        h = subprocess.Popen([sys.executable, '-c', 'import fcntl,os,sys,time; fd=os.open(sys.argv[1],os.O_RDWR|'
                              'os.O_CREAT); fcntl.flock(fd,fcntl.LOCK_SH); print(1,flush=True); time.sleep(30)', lock],
                             stdout=subprocess.PIPE)
        h.stdout.readline()
        try:
            r = run('apply', self.plan_path, '--log', self.log, '--admission-lock', lock, ok=False)
        finally:
            h.kill()
            h.wait()
        self.assertEqual(r.returncode, 5)
        os.makedirs(os.path.join(self.root, 'campaigns', 'other'))
        with open(os.path.join(self.root, 'campaigns', 'other', 'status.json'), 'w') as f:
            json.dump({'state': 'running'}, f)
        r = run('apply', self.plan_path, '--log', self.log, '--require-quiet-root', os.path.join(self.root, 'campaigns'),
                ok=False)
        self.assertEqual(r.returncode, 5)
        self.assertTrue(os.path.exists(self.full(self.jl)))


class TestDuplicateAndBundle(Fixture):
    def test_remove_duplicate(self):
        keep = 'research/s/cache/datasets/D19.gb2ds'
        k = SM.sha256_file(self.full(keep))[0]
        acts = []
        for i, j in enumerate(('j1', 'j2')):
            rel = f'research/s/cache/jobs/{j}/dataset/D19.gb2ds'
            acts.append(self.act(rel, 'remove-duplicate', f'D{i}', retained={'path': keep, 'sha256': k},
                                 lock=f'research/s/cache/jobs/{j}', sidecars=[rel + '.json']))
        self.plan(acts)
        run('apply', self.plan_path, '--log', self.log)
        for j in ('j1', 'j2'):
            self.assertFalse(os.path.exists(self.full(f'research/s/cache/jobs/{j}/dataset/D19.gb2ds')))
            self.assertTrue(os.path.exists(self.full(f'research/s/cache/jobs/{j}/dataset/D19.gb2ds.json')))
        run('verify', self.plan_path, '--log', self.log)
        run('restore', self.plan_path, '--action', 'D0')
        self.assertEqual(SM.sha256_file(self.full('research/s/cache/jobs/j1/dataset/D19.gb2ds'))[0], k)

    def test_retained_changed_keeps_candidate(self):
        keep = 'research/s/cache/datasets/D19.gb2ds'
        k = SM.sha256_file(self.full(keep))[0]
        rel = 'research/s/cache/jobs/j1/dataset/D19.gb2ds'
        self.plan([self.act(rel, 'remove-duplicate', 'D0', retained={'path': keep, 'sha256': k})])
        with open(self.full(keep), 'r+b') as f:
            f.write(b'Z')
        r = run('apply', self.plan_path, '--log', self.log, ok=False)
        self.assertEqual(r.returncode, 3)
        self.assertTrue(os.path.exists(self.full(rel)))
        os.unlink(self.full(keep))
        r = run('apply', self.plan_path, '--log', self.log, ok=False)
        self.assertTrue(os.path.exists(self.full(rel)))

    def test_bundle_members(self):
        src = os.path.join(self.root, 'b')
        os.makedirs(os.path.join(src, '.cache/x/d'))
        with open(os.path.join(src, '.cache/x/d/f.csv'), 'w') as f:
            f.write('a,b\n')
        q = 'research/s/cache/q'
        os.makedirs(self.full(q))
        subprocess.run(f'tar -C {src} -cf - .cache/x/d .cache/x/d/f.csv | zstd -q -o {self.full(q)}/H1.tar.zst',
                       shell=True, check=True)
        with open(self.full(q + '/H1.members.json'), 'w') as f:
            json.dump({'entries': [{'path': '.cache/x/d'}, {'path': '.cache/x/d/f.csv'}]}, f)
        with open(self.full(q + '/H2.members.json'), 'w') as f:
            json.dump({'entries': [{'path': '.cache/x/d'}]}, f)
        a = self.act(q + '/H1.tar.zst', 'remove-verified', 'B1', members=q + '/H2.members.json')
        self.plan([a])
        self.assertEqual(run('apply', self.plan_path, '--log', self.log, ok=False).returncode, 3)
        self.assertTrue(os.path.exists(self.full(q + '/H1.tar.zst')))
        os.unlink(self.log)
        self.plan([dict(a, members=q + '/H1.members.json')])
        run('apply', self.plan_path, '--log', self.log)
        self.assertFalse(os.path.exists(self.full(q + '/H1.tar.zst')))
        self.assertTrue(os.path.exists(self.full(q + '/H1.members.json')))
        self.assertEqual(run('restore', self.plan_path, '--action', 'B1', ok=False).returncode, 2)


class TestCampaignRules(Fixture):
    RULES = {'roots': ['research/s/cache'], 'owner': 'fixture campaign', 'rules': [
        {'glob': 'research/s/cache/jobs/*/archive.sqlite', 'class': 'compress', 'reader': 'sqlite',
         'minBytes': 1 << 20, 'why': 'completed job archives (unique evidence, lossless)'},
        {'glob': 'research/s/cache/jobs/*/dataset/*.gb2ds', 'class': 'duplicate',
         'retain': 'research/s/cache/datasets/{name}', 'why': 'deterministic per-job dataset copies'},
        {'glob': 'research/s/cache/datasets/*', 'class': 'keep', 'why': 'the retained datasets'}]}

    def test_rules_validation(self):
        self.assertEqual(SM.validate_rules(self.RULES, self.repo), [])
        for bad in ({'roots': ['data/X']}, {'roots': ['research']}, {'roots': ['../x']},
                    {'roots': ['research/s/cache'], 'rules': [{'glob': 'research/t/*', 'class': 'compress', 'why': 'x'}]},
                    {'roots': ['research/s/cache'], 'rules': [{'glob': 'research/s/cache/**', 'class': 'keep',
                                                                'why': 'x'}]},
                    {'roots': ['research/s/cache'], 'rules': [{'glob': 'research/s/cache/*', 'class': 'delete',
                                                                'why': 'x'}]},
                    {'roots': ['research/s/cache'], 'rules': [{'glob': 'research/s/cache/*', 'class': 'keep'}]}):
            self.assertTrue(SM.validate_rules({'rules': [], **bad}, self.repo), bad)

    def test_campaign_plan_apply(self):
        rules = os.path.join(self.root, 'rules.json')
        with open(rules, 'w') as f:
            json.dump({'storage': self.RULES}, f)
        inv = json.loads(run('inventory', '--root', self.repo, '--rules', rules).stdout)
        self.assertEqual(inv['unclassified']['files'], 5)  # 2 job.lock, 2 dataset sidecars, rows.jsonl
        run('campaign-plan', '--root', self.repo, '--rules', rules, '--out', self.plan_path, '--id', 'c1')
        p = json.load(open(self.plan_path))
        ops = sorted(a['op'] for a in p['actions'])
        self.assertEqual(ops, ['compress', 'remove-duplicate', 'remove-duplicate'])
        self.assertTrue(all(a['path'] != 'research/s/cache/datasets/D19.gb2ds' for a in p['actions']))
        self.assertTrue([a for a in p['actions'] if a['op'] == 'compress'][0]['readerCheck'])  # default "first"
        run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch)
        run('verify', self.plan_path, '--log', self.log, '--deep')
        self.assertTrue(os.path.exists(self.full('research/s/cache/datasets/D19.gb2ds')))
        self.assertTrue(os.path.exists(self.full('research/s/cache/rows.jsonl')))  # unclassified: kept


class TestPolicy22Scenarios(Fixture):
    def rules(self, **extra):
        r = json.loads(json.dumps(TestCampaignRules.RULES))
        r['rules'][0].update(extra)
        path = os.path.join(self.root, 'rules.json')
        with open(path, 'w') as f:
            json.dump(r, f)
        return path, r

    def test_retain_outside_roots_refused(self):
        r = json.loads(json.dumps(TestCampaignRules.RULES))
        r['rules'][1]['retain'] = 'research/other-study/cache/datasets/{name}'
        self.assertTrue(any('outside the declared roots' in x for x in SM.validate_rules(r, self.repo)))
        r['rules'][1]['retain'] = '{dir}/../../../datasets/{name}'
        self.assertTrue(SM.validate_rules(r, self.repo))

    def test_deferred_rule_and_explicit_pass(self):
        path, _ = self.rules(deferred=True)
        run('campaign-plan', '--root', self.repo, '--rules', path, '--out', self.plan_path, '--id', 'c1')
        with open(self.plan_path) as f:
            p = json.load(f)
        self.assertEqual([a['op'] for a in p['actions']], ['remove-duplicate', 'remove-duplicate'])
        self.assertEqual([d['path'] for d in p['deferred']], [self.db])
        dp = os.path.join(self.root, 'deferred.json')
        run('campaign-plan', '--root', self.repo, '--rules', path, '--out', dp, '--id', 'c1-d', '--deferred-pass')
        with open(dp) as f:
            q = json.load(f)
        self.assertEqual([a['path'] for a in q['actions']], [self.db])
        self.assertTrue(q['deferredPass'])

    def test_retention_date_with_simulated_clock(self):
        path, _ = self.rules(notBefore='2026-12-21')
        for now, n in (('2026-12-20', 0), ('2026-12-21', 1), ('2027-01-05', 1)):
            out = os.path.join(self.root, f'plan-{now}.json')
            run('campaign-plan', '--root', self.repo, '--rules', path, '--out', out, '--id', now, '--now', now)
            with open(out) as f:
                p = json.load(f)
            self.assertEqual(len([a for a in p['actions'] if a['op'] == 'compress']), n, now)
            self.assertEqual(p['clock'], now)
            if not n:
                self.assertIn('not before 2026-12-21', p['deferred'][0]['reason'])

    def test_corrupted_archive_fails_closed(self):
        with open(self.full(self.db), 'r+b') as f:
            f.seek(4096)
            f.write(b'\xff' * 8192)
        a = self.act(self.db, 'compress', 'A1', reader='sqlite', readerCheck=True)
        self.plan([a])
        r = run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch, ok=False)
        self.assertEqual(r.returncode, 3, r.stderr)
        self.assertTrue(os.path.exists(self.full(self.db)))
        self.assertFalse(os.path.exists(self.full(self.db) + '.zst'))
        self.assertEqual(os.listdir(self.scratch), [])

    def test_mismatched_hash_despite_matching_sidecar(self):
        keep = 'research/s/cache/datasets/D19.gb2ds'
        rel = 'research/s/cache/jobs/j1/dataset/D19.gb2ds'
        k = SM.sha256_file(self.full(keep))[0]
        with open(self.full(rel + '.json'), 'w') as f:
            json.dump({'fileSha256': k, 'bytes': os.path.getsize(self.full(rel))}, f)
        st = os.stat(self.full(rel))
        with open(self.full(rel), 'r+b') as f:
            f.write(b'Q')
        os.utime(self.full(rel), ns=(st.st_atime_ns, st.st_mtime_ns))
        self.plan([self.act(rel, 'remove-duplicate', 'D0', sha=k, retained={'path': keep, 'sha256': k},
                            sidecars=[rel + '.json'])])
        r = run('apply', self.plan_path, '--log', self.log, ok=False)
        self.assertEqual(r.returncode, 3)
        self.assertTrue(os.path.exists(self.full(rel)))
        # and a rules-derived plan never pairs them: the sidecar is not trusted, the bytes are
        rp = os.path.join(self.root, 'r.json')
        with open(rp, 'w') as f:
            json.dump(TestCampaignRules.RULES, f)
        out = os.path.join(self.root, 'p2.json')
        run('campaign-plan', '--root', self.repo, '--rules', rp, '--out', out)
        with open(out) as f:
            p = json.load(f)
        self.assertNotIn(rel, [a['path'] for a in p['actions']])
        self.assertTrue(any(x['path'] == rel and 'differs' in x['reason'] for x in p['excluded']))

    def test_interrupted_after_removal(self):
        a = self.act(self.jl, 'compress', 'A1')
        p = self.plan([a])
        log = SM.TxLog(self.log, p, self.plan_path)
        subprocess.run(['zstd', '-q', '-3', self.full(self.jl), '-o', self.full(self.jl) + '.zst'], check=True)
        log.append({'action': 'A1', 'event': 'intent', 'op': 'compress', 'path': self.jl,
                    'part': self.full(self.jl) + '.zst.partial-999999'})
        os.unlink(self.full(self.jl))
        run('apply', self.plan_path, '--log', self.log)
        with open(self.log) as f:
            done = [json.loads(x) for x in f if '"done"' in x]
        self.assertTrue(done[0]['recovered'])
        run('verify', self.plan_path, '--log', self.log, '--deep')
        d = os.path.join(self.root, 'dup')
        self.assertEqual(json.loads(run('check', self.plan_path, '--log', self.log).stdout.strip().splitlines()[-1]),
                         {'pending': 0, 'done': 1, 'skip': 0})

    def test_ledger_summary_and_zero_eligible(self):
        path, _ = self.rules(minBytes=1 << 30)
        run('campaign-plan', '--root', self.repo, '--rules', path, '--out', self.plan_path)
        run('apply', self.plan_path, '--log', self.log, '--scratch', self.scratch)
        p = SM.load_plan(self.plan_path)
        s = SM.ledger_summary(p, SM.TxLog(self.log, p, self.plan_path))
        self.assertEqual(s['done'], 2)
        self.assertEqual(s['retainedLocations'], ['research/s/cache/datasets/D19.gb2ds'])
        self.assertEqual(s['removedDuplicateBytes'], 2 * 300_000)
        empty = {'roots': ['research/s/cache'], 'rules': [{'glob': 'research/s/cache/none/*', 'class': 'compress',
                                                            'why': 'nothing matches'}]}
        with open(path, 'w') as f:
            json.dump(empty, f)
        out = os.path.join(self.root, 'empty.json')
        run('campaign-plan', '--root', self.repo, '--rules', path, '--out', out)
        log2 = os.path.join(self.root, 'log2.jsonl')
        run('apply', out, '--log', log2)
        run('verify', out, '--log', log2, '--deep')


if __name__ == '__main__':
    unittest.main()
