"""Integrated: runner v2 → the TypeScript job (src/multi-security-d1-pool-a05a/main.ts, backend `fixture`) → the E3
guard → EvalLab, on disposable roots with the mocked campaign ledger (brief 2026-12-19 §3.2, §3.3, §4). The fixture
evaluator sits behind the production control flow (door, domain, seed manifest, Search/Confirmation state, guard);
no market data, GPU or systemd. Each interruption is compared with an uninterrupted control: identical final results
and selections, the interrupted attempt charged in full and separately, no free retry, latched holds refused before
any reservation and cleared only by review."""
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
import runner_v2_regressions as RR  # noqa: E402

SCOPE = 'C19:SD05-01'
JOBS = ['a05a-C19-SD05-01-seeded', 'a05a-C19-SD05-01-unseeded', 'a05a-C19-SD05-01-plain', 'a05a-C19-SD05-01-confirm']
NODE = os.environ.get('A05A_NODE') or shutil.which('node')
TMP = os.environ.get('A05A_TMP')


def run(td, cmd='run', scope=SCOPE, env_extra=None):
    os.makedirs(td, exist_ok=True)
    ap = os.path.join(td, 'approval.json')
    if not os.path.exists(ap):
        RR.approval(td, R.sha_file(R.MATRIX_FILE), scope)
    env = dict(os.environ, A05A_TEST_LEDGER=os.path.join(td, 'ledger'), GPU_POLICY_PURPOSE='parity-test',
               A05A_NODE=NODE)
    for k in ('MSD1_A05A_TS_FAULT', 'MT_STOP_FILE', 'MSD1_A05A_INTERFERENCE_FILE', 'MSD1_A05A_SLICE_DIR'):
        env.pop(k, None)
    env.update(env_extra or {})
    c = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), cmd, '--results', os.path.join(td, 'res'),
         '--approval', ap, '--scope', scope, '--backend', 'ts-fixture']
    return subprocess.run(c, env=env, capture_output=True, text=True)


def finals(td):
    out = {}
    for j in JOBS:
        p = os.path.join(td, 'res', 'C19', 'jobs', j, 'result.json')
        out[j] = R.sha_file(p) if os.path.exists(p) else None
    sel = os.path.join(td, 'res', 'C19', 'selection.json')
    out['selection'] = R.sha_file(sel) if os.path.exists(sel) else None
    return out


def ledger(td):
    caps = {'requestedEvaluations': 10 ** 9, 'gpuJobSeconds': 10 ** 9}
    return R.DirectLedger(os.path.join(td, 'ledger'), caps).entries()


def closes(td, job):
    """(reservation, outcome, charged requested) for every close of this job's reservations."""
    res = {e['id'] for e in ledger(td) if e.get('kind') == 'reserve' and e.get('job', '').startswith(job + '-a')}
    return [(e['id'], e['outcome'], (e.get('charged') or {}).get('requestedEvaluations'))
            for e in ledger(td) if e.get('kind') in ('settle', 'reconcile') and e.get('id') in res]


def fake_slice(d, peak=True):
    os.makedirs(d, exist_ok=True)
    files = {'memory.current': '104857600\n', 'memory.events': 'low 0\nhigh 0\nmax 0\noom 0\noom_kill 0\n',
             'memory.high': '47244640256\n'}
    if peak:
        files['memory.peak'] = '209715200\n'
    for k, v in files.items():
        with open(os.path.join(d, k), 'w') as f:
            f.write(v)
    if not peak and os.path.exists(os.path.join(d, 'memory.peak')):
        os.remove(os.path.join(d, 'memory.peak'))
    return d


@unittest.skipUnless(NODE, 'node is required')
class TsIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = tempfile.mkdtemp(prefix='a05a-tsint-', dir=TMP)
        cls.ctl = os.path.join(cls.root, 'control')
        cp = run(cls.ctl)
        assert cp.returncode == 0, cp.stderr[-2000:]
        cls.control = finals(cls.ctl)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.root, ignore_errors=True)

    def td(self, name):
        return os.path.join(self.root, name)

    def test_control_complete_and_verified(self):
        self.assertTrue(all(self.control.values()), self.control)
        v = run(self.ctl, 'verify')
        self.assertEqual(v.returncode, 0, v.stdout + v.stderr)
        with open(os.path.join(self.ctl, 'res', 'C19', 'jobs', JOBS[0], 'result.json')) as f:
            r = json.load(f)
        self.assertEqual((r['engine'], r['schema'], r['schedule']), ('ts', 'msd1-a05a-search-result/1',
                                                                      'msd1-a05a-mini/1'))
        self.assertGreater(r['seeds'], 0, 'the seeded arm carries its SD03/SD04 seed manifest')
        with open(os.path.join(self.ctl, 'res', 'C19', 'jobs', JOBS[3], 'result.json')) as f:
            c = json.load(f)
        self.assertTrue(c['confirmation']['supplementary']['reportOnly'])
        self.assertEqual(c['confirmation']['causal'][0]['analytic'][:17], 'empty composition')

    def test_rerun_is_byte_identical(self):
        td = self.td('rerun')
        self.assertEqual(run(td).returncode, 0)
        self.assertEqual(finals(td), self.control)

    def test_worker_kill_mid_search_resumes_identically(self):
        td = self.td('kill')
        cp = run(td, env_extra={'MSD1_A05A_TS_FAULT': f'{JOBS[1]}:kill@150'})
        self.assertNotEqual(cp.returncode, 0)
        self.assertTrue(os.path.exists(os.path.join(td, 'res', 'C19', 'jobs', JOBS[1], 'state', 'fault-fired-kill')))
        cp = run(td, env_extra={'MSD1_A05A_TS_FAULT': f'{JOBS[1]}:kill@150'})  # one-shot: resumes from the state
        self.assertEqual(cp.returncode, 0, cp.stderr[-1500:])
        self.assertEqual(finals(td), self.control, 'exact continuation: identical results and selection')
        cl = closes(td, JOBS[1])
        self.assertEqual(sorted(o.split(';')[0] for _, o, _ in cl), ['complete', 'failed'])
        failed = [c for _, o, c in cl if o.startswith('failed')]
        # amended 2026-12-20 (review 2 §3A): the MINI fixture job reserves its MINI bound (352 + 64 + 29), never the full
        # 52,589 of the matrix line
        self.assertEqual(failed, [445], 'the killed attempt is charged its full reservation, separately')
        self.assertEqual(run(td, 'verify').returncode, 0)

    def test_guard_dispatch_stop_then_authorized_resume(self):
        td = self.td('stop')
        stop = os.path.join(td, 'STOP')
        cp = run(td, env_extra={'MSD1_A05A_TS_FAULT': f'{JOBS[2]}:stop@200', 'MT_STOP_FILE': stop})
        self.assertEqual(cp.returncode, R.EXIT['stop'], cp.stderr[-1500:])
        cause = [os.path.join(dp, 'guard.json') for dp, _, fs in os.walk(os.path.join(td, 'res', 'C19', 'jobs', JOBS[2]))
                 if 'guard.json' in fs]
        self.assertEqual(len(cause), 1)
        with open(cause[0]) as f:
            g = json.load(f)
        self.assertEqual((g['verdict']['action'], g['verdict']['cause']), ('stop', 'dispatch-stop'))
        self.assertFalse(os.path.exists(os.path.join(td, 'res', 'C19', 'jobs', JOBS[2], 'state', 'guard-latch.json')))
        os.remove(stop)
        cp = run(td, env_extra={'MT_STOP_FILE': stop})
        self.assertEqual(cp.returncode, 0, cp.stderr[-1500:])
        self.assertEqual(finals(td), self.control)
        self.assertEqual(sorted(o.split(';')[0] for _, o, _ in closes(td, JOBS[2])), ['complete', 'failed'])

    def test_interference_hold_latched_refused_before_reservation_then_cleared(self):
        td = self.td('hold')
        intf = os.path.join(td, 'INTERFERENCE')
        cp = run(td, env_extra={'MSD1_A05A_TS_FAULT': f'{JOBS[0]}:interfere@100', 'MSD1_A05A_INTERFERENCE_FILE': intf})
        self.assertEqual(cp.returncode, R.EXIT['safety'], cp.stderr[-1500:])
        state = os.path.join(td, 'res', 'C19', 'jobs', JOBS[0], 'state')
        self.assertTrue(os.path.exists(os.path.join(state, 'guard-latch.json')))
        n_res = sum(1 for e in ledger(td) if e.get('kind') == 'reserve')
        os.remove(intf)  # the condition is gone, but the latch holds: no retry by progress or time
        cp = run(td)
        self.assertEqual(cp.returncode, R.EXIT['safety'])
        self.assertIn('latched', cp.stderr)
        self.assertEqual(sum(1 for e in ledger(td) if e.get('kind') == 'reserve'), n_res, 'refused before reserving')
        cl = subprocess.run([NODE, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                             os.path.join(R.REPO, 'src', 'multi-security-d1-pool-a05a', 'main.ts'), 'clear-guard',
                             '--state-dir', state, '--by', 'test', '--note', 'reviewed: synthetic interference'],
                            capture_output=True, text=True)
        self.assertEqual(cl.returncode, 0, cl.stderr)
        self.assertTrue(any(x.startswith('guard-clearance-') for x in os.listdir(state)))
        cp = run(td)
        self.assertEqual(cp.returncode, 0, cp.stderr[-1500:])
        self.assertEqual(finals(td), self.control)

    def test_missing_slice_telemetry_fails_closed(self):
        td = self.td('telemetry')
        sl = fake_slice(os.path.join(td, 'slice'), peak=False)
        cp = run(td, env_extra={'MSD1_A05A_SLICE_DIR': sl})
        self.assertEqual(cp.returncode, R.EXIT['safety'], cp.stderr[-1500:])
        with open(os.path.join(td, 'res', 'C19', 'jobs', JOBS[0], 'state', 'guard-latch.json')) as f:
            g = json.load(f)
        self.assertEqual(g['verdict']['cause'], 'telemetry-lost')
        self.assertIn('memory.peak', g['verdict']['why'])
        self.assertEqual(finals(td)[JOBS[0]], None, 'no result, no completion')
        # healthy telemetry after review: clear, resume, identical
        fake_slice(sl, peak=True)
        subprocess.run([NODE, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                        os.path.join(R.REPO, 'src', 'multi-security-d1-pool-a05a', 'main.ts'), 'clear-guard',
                        '--state-dir', os.path.join(td, 'res', 'C19', 'jobs', JOBS[0], 'state'), '--by', 'test', '--note',
                        'telemetry restored'], check=True, capture_output=True)
        cp = run(td, env_extra={'MSD1_A05A_SLICE_DIR': sl})
        self.assertEqual(cp.returncode, 0, cp.stderr[-1500:])
        self.assertEqual(finals(td), self.control)

    def test_official_backend_refused_without_authority(self):
        td = self.td('official')
        os.makedirs(td, exist_ok=True)
        ap = RR.approval(td, R.sha_file(R.MATRIX_FILE), SCOPE)
        env = dict(os.environ, A05A_TEST_LEDGER=os.path.join(td, 'ledger'), A05A_NODE=NODE)
        env.pop('MSD1_A05A_DISPATCH', None)
        cp = subprocess.run([sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), 'run', '--results',
                             os.path.join(td, 'res'), '--approval', ap, '--scope', SCOPE, '--backend', 'official'],
                            env=env, capture_output=True, text=True)
        self.assertNotEqual(cp.returncode, 0)
        self.assertFalse(os.path.exists(os.path.join(td, 'ledger')) and
                         any(e.get('kind') == 'reserve' for e in ledger(td)), 'nothing reserved')
        # the TS job itself refuses an official dispatch without authority (exit 6) before any door or device
        spec = os.path.join(td, 'x', 'jobs', JOBS[0], 'try-01-a1', 'job.json')
        os.makedirs(os.path.dirname(spec))
        with open(R.MATRIX_FILE) as f:
            m = json.load(f)
        job = next(j for j in m['search'] if j['job'] == JOBS[0])
        with open(spec, 'w') as f:
            json.dump({'job': job, 'prevSelection': None, 'prevSelectionSha256': None, 'planSha256': '0' * 64,
                       'label': JOBS[0] + '-a1-t1'}, f)
        env.pop('MSD1_A05A_AUTHORITY', None)
        cp = subprocess.run([NODE, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                             os.path.join(R.REPO, 'src', 'multi-security-d1-pool-a05a', 'main.ts'), 'job', '--backend',
                             'official', '--spec', spec, '--out', spec + '.out', '--usage', spec + '.usage'],
                            env=env, capture_output=True, text=True)
        self.assertEqual(cp.returncode, 6, cp.stderr)
        self.assertFalse(os.path.exists(spec + '.out'))
        jobdir = os.path.dirname(os.path.dirname(spec))
        self.assertEqual(os.listdir(jobdir), ['try-01-a1'], 'nothing written before the authority check')
        # the same through the official npm entry (officialRunner.ts imports main.ts): never a silent success
        npm = shutil.which('npm')
        if npm:
            env2 = dict(env, GPU_POLICY_PURPOSE='official-optimization')
            cp = subprocess.run([npm, 'run', '-s', 'msd1-a05a', '--', 'job', '--backend', 'official', '--spec', spec,
                                 '--out', spec + '.out', '--usage', spec + '.usage'], cwd=R.REPO, env=env2,
                                capture_output=True, text=True)
            self.assertEqual(cp.returncode, 6, cp.stdout + cp.stderr)
            self.assertIn('AUTHORITY', cp.stderr)
            self.assertEqual(os.listdir(jobdir), ['try-01-a1'])
            env3 = dict(env)
            env3.pop('GPU_POLICY_PURPOSE', None)
            cp = subprocess.run([npm, 'run', '-s', 'msd1-a05a', '--', 'job', '--backend', 'official', '--spec', spec,
                                 '--out', spec + '.out', '--usage', spec + '.usage'], cwd=R.REPO, env=env3,
                                capture_output=True, text=True)
            self.assertEqual(cp.returncode, 3, 'the wrapper refuses without the official purpose')


if __name__ == '__main__':
    unittest.main()
