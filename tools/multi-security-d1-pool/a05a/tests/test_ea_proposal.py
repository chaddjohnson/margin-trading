"""MSD1-A05A §5.1: the inert EA proposal v2 reproduces byte for byte, keeps its maxima and refusals, and its approval
templates are refused by the runner (no usable approval exists)."""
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

OUT = os.path.join(R.REPO, 'research/multi-security-d1-pool/assignment05a/engineering2/acceptance')
GEN = os.path.join(A05A, 'eng2', 'ea_proposal_v2.py')


class Proposal(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = tempfile.mkdtemp(prefix='a05a-eap-', dir=os.environ.get('TMPDIR'))
        cls.cp = subprocess.run([sys.executable, '-I', '-B', GEN, '--out', cls.d], capture_output=True, text=True)
        cls.rec = json.load(open(os.path.join(OUT, 'EA_PROPOSAL.v2.json')))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.d, ignore_errors=True)

    def test_reproduces_byte_for_byte(self):
        self.assertEqual(self.cp.returncode, 0, self.cp.stderr[-800:])
        for f in ('EA_PROPOSAL.v2.json', 'EA_PROPOSAL.v2.md', 'EA_RESULT_TEMPLATE.v2.json'):
            self.assertEqual(open(os.path.join(self.d, f), 'rb').read(), open(os.path.join(OUT, f), 'rb').read(), f)

    def test_maxima_and_sequences(self):
        m = self.rec['maxima']
        self.assertEqual((m['gpuRequestedEvaluations'], m['cpuReferenceEvaluations'], m['gpuJobs'], m['gpuJobSeconds'],
                          m['perJobHardStopSeconds'], m['marketDataFiles']), (5613, 2365, 13, 1170, 90, 8))
        s = self.rec['sequences']
        self.assertTrue(s['allComplete'])
        self.assertTrue(s['secondRetry']['allRefusedBeforeReserving'])
        self.assertLessEqual(s['worstSpent']['gpuJobSeconds'], 1170)
        self.assertEqual(s['v1Shape120s']['packageRoom']['refusedAt'], 1)
        self.assertFalse(s['aggregateBindsOnItsOwn']['ok'])
        self.assertTrue(self.rec['traceAgreement']['pass'])
        self.assertEqual(self.rec['actualSpend'], {'requestedEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0,
                                                   'marketDataReads': 0})

    def test_no_usable_approval(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as td:
            for k, t in self.rec['approvalTemplates'].items():
                self.assertNotEqual(t['schema'], R.APPROVAL_SCHEMA)
                self.assertNotIn('decision', t)
                self.assertNotIn('dispatchScope', t)
                p = R.plan_of(R.MATRIX_FILE, 'C19:SD05-01,SD05-38', 'mini', t['namespace'], t['variant'], t['jobs'],
                              t['items'])
                f = os.path.join(td, f'{k}.json')
                json.dump(t, open(f, 'w'))
                for backend in ('official', 'cpu-reference', 'ts-fixture'):
                    with self.assertRaises(R.Refusal, msg=f'{k} {backend}'):
                        R.check_approval(f, backend, p, os.path.join(td, 'res'))
        blank = json.load(open(os.path.join(OUT, 'EA_RESULT_TEMPLATE.v2.json')))
        self.assertIsNone(blank['verdict'])
        self.assertTrue(all(v['status'] is None for v in blank['items'].values()))


if __name__ == '__main__':
    unittest.main()
