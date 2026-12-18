"""RF1 (MSD1 A05A preparation, owner decision SD05-G2): GPU-job-time reservations and runtime guards.

Fast unit tests without systemd units. The supervised end-to-end reproducer is acceptance/rf1_regression.py (frozen;
FAIL on the affected tool, PASS on the fixed one) and the acceptance matrix scenario s31.
"""
import os
import sys
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import test_ops01b as T  # noqa: E402
from test_ops01b import M, SCHEMA, SUP, S, Store, write, iso_of, tmpdir  # noqa: E402

CAPS = {'gpuJobSeconds': 60, 'requestedEvaluations': 1000}


def manifest(reserve, gpu, caps=CAPS, max_s=60):
    st = {'id': 'w', 'command': ['/usr/bin/true'], 'budget': {'reserve': reserve},
          'progress': {'milestoneSeconds': 30}, 'timeouts': {'maxSeconds': max_s}}
    if gpu:
        st['resources'] = {'gpu': {'vramMiB': 256}}
    return {'schema': SCHEMA, 'campaign': 'rf1', 'workdir': '/tmp/rf1-work',
            'budget': {'caps': caps}, 'storage': {'optOut': {'kind': 'test-fixture', 'reason': 'RF1 unit test manifest'}},
            'stages': [st, {'id': 'gate', 'kind': 'gate', 'gate': 'Gate T'}]}


class ManifestRf1(unittest.TestCase):
    def ok(self, reserve, gpu):
        return M.normalize(manifest(reserve, gpu))

    def refused(self, reserve, gpu, needle='gpuJobSeconds'):
        with self.assertRaises(M.ManifestError) as cm:
            M.normalize(manifest(reserve, gpu))
        self.assertIn(needle, str(cm.exception))
        return str(cm.exception)

    def test_cpu_stage_zero_is_valid(self):
        self.ok({'gpuJobSeconds': 0, 'requestedEvaluations': 0}, gpu=False)
        self.ok({'gpuJobSeconds': 0.0, 'requestedEvaluations': 0}, gpu=False)

    def test_cpu_stage_positive_is_mislabeling(self):
        msg = self.refused({'gpuJobSeconds': 6, 'requestedEvaluations': 0}, gpu=False)
        self.assertIn('resources.gpu', msg)
        self.refused({'gpuJobSeconds': 0.25, 'requestedEvaluations': 0}, gpu=False)

    def test_cpu_stage_omitted_is_valid_at_init(self):  # a capped counter is still required at preflight
        self.ok({'requestedEvaluations': 0}, gpu=False)

    def test_gpu_stage_positive(self):
        self.ok({'gpuJobSeconds': 1, 'requestedEvaluations': 10}, gpu=True)
        self.ok({'gpuJobSeconds': 6.5, 'requestedEvaluations': 10}, gpu=True)

    def test_gpu_stage_zero_and_subsecond_refused(self):
        self.refused({'gpuJobSeconds': 0, 'requestedEvaluations': 10}, gpu=True)
        self.refused({'gpuJobSeconds': 0.999, 'requestedEvaluations': 10}, gpu=True)

    def test_invalid_values_refused(self):
        for v in (-1, 'six', True, False, float('nan'), float('inf'), None, [1]):
            for gpu in (False, True):
                with self.subTest(v=v, gpu=gpu):
                    self.refused({'gpuJobSeconds': v, 'requestedEvaluations': 10}, gpu=gpu)


class GuardRf1(unittest.TestCase):
    """The supervisor's admission path (admit_and_launch): which runtime guard a launch receives, and the fail-closed
    re-check of a stored manifest that bypassed validation."""

    def sup_for(self, m):
        root = tmpdir(self)
        st = Store(root, 'rf1')
        os.makedirs(st.dir)
        m = dict(m, workdir=st.dir)
        write(st.p('manifest.json'), m)
        write(st.p('identity.json'), {'campaign': st.cid, 'toolDir': T.TOOL_DIR, 'python': sys.executable,
                                      'manifestSha256': M.manifest_sha256(m), 'env': {'PATH': os.defpath, 'HOME': root}})
        st.update(lambda x: x.update({'state': 'running', 'stateAt': iso_of(0), 'current': None,
                                      'stages': {'w': {'state': 'pending', 'attempts': []},
                                                 'gate': {'state': 'pending', 'attempts': []}}}))
        with patch.object(S, 'show', return_value={}):
            return SUP.Supervisor(st), m

    def admit(self, m):
        sup, m = self.sup_for(m)
        seen, closed = {}, []
        with patch.object(sup, 'launch_attempt', side_effect=lambda st_, n, mem, rid, guard, kind, resume=False:
                          seen.update({'guard': guard, 'kind': kind, 'rid': rid})), \
                patch.object(sup, 'reconcile_outputs', return_value='pending'), \
                patch.object(sup, 'resource_admission', return_value=(True, False, '')), \
                patch.object(sup, 'memory_of', return_value={'memoryHigh': '1G', 'memoryMax': '2G'}), \
                patch.object(sup, 'checkpoint_gate', return_value=(True, False)), \
                patch.object(sup, 'critical_unresolved', return_value=False), \
                patch.object(sup, 'fail_closed', side_effect=lambda sid, cls, why: closed.append((cls, why))):
            sup.admit_and_launch(m['stages'][0], sup.status())
        return seen, closed, sup

    def test_cpu_zero_gets_the_wall_guard(self):
        seen, closed, sup = self.admit(M.normalize(manifest({'gpuJobSeconds': 0, 'requestedEvaluations': 0}, False)))
        self.assertEqual((seen.get('guard'), seen.get('kind'), closed), (60, 'stage', []))
        self.assertIsNotNone(seen.get('rid'))  # the zero reservation is still recorded in the ledger

    def test_gpu_reservation_is_the_guard(self):
        seen, closed, _ = self.admit(M.normalize(manifest({'gpuJobSeconds': 6, 'requestedEvaluations': 0}, True)))
        self.assertEqual((seen.get('guard'), seen.get('kind'), closed), (6, 'budget', []))

    def test_tighter_wall_guard_binds_a_gpu_stage(self):
        seen, closed, _ = self.admit(M.normalize(manifest({'gpuJobSeconds': 30, 'requestedEvaluations': 0}, True,
                                                          max_s=4)))
        self.assertEqual((seen.get('guard'), seen.get('kind'), closed), (4, 'stage', []))

    def test_stored_mislabeling_fails_closed_before_reserving(self):
        for reserve, gpu in (({'gpuJobSeconds': 6, 'requestedEvaluations': 0}, False),
                             ({'gpuJobSeconds': 0, 'requestedEvaluations': 0}, True),
                             ({'gpuJobSeconds': 0.5, 'requestedEvaluations': 0}, True)):
            with self.subTest(reserve=reserve, gpu=gpu):
                ok = M.normalize(manifest({'gpuJobSeconds': 1 if gpu else 0, 'requestedEvaluations': 0}, gpu))
                ok['stages'][0]['budget']['reserve'] = reserve  # a stored manifest that bypassed validation
                seen, closed, sup = self.admit(ok)
                self.assertEqual(seen, {})
                self.assertEqual(len(closed), 1)
                self.assertEqual(closed[0][0], 'integrity')
                self.assertIn('RF1', closed[0][1])
                self.assertFalse(any(sup.budget.totals()['reserved'].values()))


if __name__ == '__main__':
    unittest.main()
