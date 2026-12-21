"""MSD1-A05A §5.2/§5.3: the inert pilot v3 and the all-60 forecast v3 reproduce byte for byte. PA is gone from every
active component, charge and template (D4); the templates are refused by the runner; the forecast reconciles with v2
without double counting and flags the modeled infeasibility."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

A05A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import runner_v2 as R  # noqa: E402

OUT = os.path.join(R.REPO, 'research/multi-security-d1-pool/assignment05a/engineering2/pilot')
GEN = os.path.join(A05A, 'eng2', 'pilot_spec_v3.py')
FILES = ('PILOT_SPEC.v3.json', 'FORECAST.v3.json', 'P5_PRIOR_FOLD.v3.json', 'PILOT_RESULT_TEMPLATE.v3.json', 'PILOT_V3.md')
PA = re.compile(r'\bPA\b|paired[- ]window|paired A/B')


class PilotV3(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = tempfile.mkdtemp(prefix='a05a-pv3-', dir=os.environ.get('TMPDIR'))
        cls.cp = subprocess.run([sys.executable, '-I', '-B', GEN, '--out', cls.d], capture_output=True, text=True)
        cls.spec = json.load(open(os.path.join(OUT, 'PILOT_SPEC.v3.json')))
        cls.fc = json.load(open(os.path.join(OUT, 'FORECAST.v3.json')))
        cls.tpl = json.load(open(os.path.join(OUT, 'PILOT_RESULT_TEMPLATE.v3.json')))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.d, ignore_errors=True)

    def test_reproduces_byte_for_byte(self):
        self.assertEqual(self.cp.returncode, 0, self.cp.stderr[-800:])
        for f in FILES:
            self.assertEqual(open(os.path.join(self.d, f), 'rb').read(), open(os.path.join(OUT, f), 'rb').read(), f)

    def test_no_pa_in_active_components_charges_or_templates(self):
        self.assertEqual([c['component'][:3].strip() for c in self.spec['components']],
                         ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P5c', 'P6', 'P7', 'P8'])
        for c in self.spec['components']:
            blob = json.dumps({k: c[k] for k in c if k not in ('eaCredit', 'notes')})
            self.assertIsNone(PA.search(blob), c['component'])
            self.assertTrue(all('-PA' not in j for j in c['jobs']), c['jobs'])
        self.assertIsNone(PA.search(json.dumps(self.spec['approvalTemplate'])))
        self.assertIsNone(PA.search(json.dumps(self.tpl)))
        self.assertIn('PA component', self.spec['paRetired']['removed'])
        self.assertIn('PA charges', self.spec['paRetired']['removed'])

    def test_every_component_names_exact_jobs_and_gates(self):
        for c in self.spec['components']:
            self.assertTrue(c['jobs'] and all(re.match(r'^a05a-pilot-[A-Za-z0-9-]+$', j) for j in c['jobs']),
                            c['component'])
            self.assertIsInstance(c['gates'], list)
        gates = {g for c in self.spec['components'] for g in c['gates']}
        self.assertTrue({'G1', 'G2', 'G4', 'G5', 'G7', 'G8'} <= gates, gates)

    def test_ea_credit_only_at_matching_fidelity(self):
        credited = [c['component'] for c in self.spec['components']
                    if isinstance(c.get('eaCredit'), dict) and c['eaCredit'].get('credited')]
        for c in self.spec['components']:  # every refused credit states why
            if isinstance(c.get('eaCredit'), dict) and not c['eaCredit'].get('credited'):
                self.assertTrue(c['eaCredit'].get('why'), c['component'])
        self.assertEqual(credited, ['P0 smoke and attestation'])
        t = self.spec['totals']
        self.assertEqual(t['all']['normalRequested'] - t['withEaCreditP0D19']['normalRequested'], 29)
        self.assertEqual(t['all']['worstRequested'], t['withEaCreditP0D19']['worstRequested'])

    def test_templates_are_refused_by_the_runner(self):
        ap = dict(self.spec['approvalTemplate'])
        self.assertEqual(ap['schema'], 'msd1-a05a-approval-template/2')
        self.assertIsNone(ap['decision'])
        self.assertTrue(all(v is None for v in ap['limits'].values()))
        self.assertNotEqual(ap['schema'], R.APPROVAL_SCHEMA)
        plan = R.plan_of(R.MATRIX_FILE, 'C19:SD05-01')
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as d:
            p = os.path.join(d, 'approval.json')
            json.dump(ap, open(p, 'w'))
            for backend in ('official', 'cpu-reference', 'ts-fixture'):
                with self.assertRaises(R.Refusal, msg=backend):
                    R.check_approval(p, backend, plan, os.path.join(d, 'res'))
        self.assertIsNone(self.tpl['outcome'] if not isinstance(self.tpl['outcome'], dict)
                          else self.tpl['outcome'].get('verdict'))

    def test_forecast_reconciles_with_v2_without_double_counting(self):
        r = self.fc['reconciliation']
        self.assertEqual(r['v2ModelRecomputed'], r['v2']['gpuS'])
        self.assertTrue(r['requestedUnchanged'])
        c = self.fc['cumulativeRequested']
        # the 1 % contingency is a forecast margin only: never added, never counted twice
        parts = ('campaign', 'supplement', 'retryReserve', 'eaWorst', 'pilotWorst')
        self.assertEqual(sum(c[k] for k in parts), c['total'])
        self.assertLess(c['contingency1pct'], c['marginToCeiling'])
        self.assertEqual(c['campaign'], 38865156)
        self.assertEqual(c['eaWorst'], 7562)
        self.assertEqual(c['total'] + c['marginToCeiling'], 50000000)

    def test_sizing_rule_and_modeled_infeasibility(self):
        sc = self.fc['sizingRule']['scenarios']
        for name, rows in sc.items():
            for k, x in rows.items():
                # (remaining is published rounded to 0.1 s; sized and margin are rounded from the unrounded values)
                self.assertLessEqual(abs(x['sized'] - (x['prior'] + 1.10 * x['remaining'])), 0.15)
                self.assertLessEqual(abs(x['margin'] + x['sized'] - 144000), 0.15)
                self.assertEqual(x['passes'], x['margin'] >= 0, (name, k))
        self.assertTrue(sc['central']['prior0']['passes'])
        self.assertFalse(sc['conservative']['prior0']['passes'])
        self.assertEqual(self.fc['gpuS'], {'central': 57157.8, 'conservative': 151039.0})
        self.assertIn('MODELED INFEASIBILITY', open(os.path.join(OUT, 'PILOT_V3.md')).read())


if __name__ == '__main__':
    unittest.main()
