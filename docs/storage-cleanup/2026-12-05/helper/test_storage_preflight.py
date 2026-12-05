#!/usr/bin/env python3
"""Focused tests of storage_preflight.py (no real disk use; statvfs/stat are injected).

  python3 -I -m unittest discover -s docs/storage-cleanup/2026-12-05/helper -p 'test_*.py' -v
"""
import os, sys, tempfile, unittest, json, subprocess
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import storage_preflight as sp  # noqa: E402

GiB = 2 ** 30
FR = 4096


class FakeFS:
    """Two filesystems: '/' (dev 1) and '/mnt/archive' (dev 2). Every path exists (ancestor walk ends at once)."""

    def __init__(self, root_avail_gib, other_avail_gib=500.0, root_inodes=10_000_000):
        self.avail = {1: root_avail_gib, 2: other_avail_gib}
        self.inodes = {1: root_inodes, 2: 10_000_000}

    def dev(self, p):
        p = os.path.abspath(p)
        return 2 if p == '/mnt/archive' or p.startswith('/mnt/archive/') else 1

    def stat(self, p):
        return SimpleNamespace(st_dev=self.dev(p))

    def exists(self, p):
        return True

    def statvfs(self, p):
        d = self.dev(p)
        avail = int(self.avail[d] * GiB) // FR
        return SimpleNamespace(f_bavail=avail, f_bfree=avail + int(50 * GiB) // FR, f_frsize=FR, f_blocks=avail * 4,
                               f_favail=self.inodes[d])


def run(est, fs):
    return sp.plan(est, base='/', statvfs=fs.statvfs, stat=fs.stat, exists=fs.exists)


class ParseBytes(unittest.TestCase):
    def test_units_and_unknowns(self):
        self.assertEqual(sp.parse_bytes('12.5GiB'), int(12.5 * GiB))
        self.assertEqual(sp.parse_bytes('800 MiB'), 800 * 2 ** 20)
        self.assertEqual(sp.parse_bytes('1,000,000'), 1_000_000)
        self.assertEqual(sp.parse_bytes('2GB'), 2 * 10 ** 9)
        self.assertEqual(sp.parse_bytes(4096), 4096)
        for u in (None, 'unknown', 'TBD', '?', '', -5, '-1GiB', True):
            self.assertIsNone(sp.parse_bytes(u), u)
        with self.assertRaises(sp.EstimateError):
            sp.parse_bytes('12 parsecs')


class Plan(unittest.TestCase):
    def test_unknown_estimate_is_refused_not_zero(self):
        fs = FakeFS(400)
        rep = run({'items': [{'name': 'archives', 'path': '/r/jobs', 'bytes': '1GiB'},
                             {'name': 'datasets', 'path': '/r/jobs', 'bytes': None, 'basis': 'unknown'},
                             {'name': 'records', 'path': '/r/results'}]}, fs)
        self.assertEqual(rep['verdict'], 'REFUSE')
        self.assertEqual([u['name'] for u in rep['unknownItems']], ['datasets', 'records'])
        self.assertIn('without a usable estimate', rep['reasons'][0])

    def test_reserve_boundary_250_gib_available_allows_exactly_150(self):
        fs = FakeFS(250)
        ok = run({'items': [{'name': 'peak', 'path': '/r', 'bytes': 150 * GiB}]}, fs)
        self.assertEqual(ok['filesystems'][0]['nominalMaxAdditionalGiB'], 150.0)
        self.assertEqual(ok['filesystems'][0]['projectedRemainingGiB'], 100.0)
        self.assertNotEqual(ok['verdict'], 'REFUSE')
        bad = run({'items': [{'name': 'peak', 'path': '/r', 'bytes': 150 * GiB + FR}]}, fs)
        self.assertEqual(bad['verdict'], 'REFUSE')
        self.assertIn('reserve 100.00 GiB', bad['reasons'][0])

    def test_items_on_one_filesystem_are_summed(self):
        fs = FakeFS(250)
        rep = run({'items': [{'name': 'a', 'path': '/r/x', 'bytes': '80GiB'}, {'name': 'b', 'path': '/r/y', 'bytes': '80GiB'}]}, fs)
        self.assertEqual(rep['verdict'], 'REFUSE')
        self.assertEqual(len(rep['filesystems']), 1)
        self.assertEqual(rep['filesystems'][0]['peakGiB'], 160.0)

    def test_different_mounts_have_separate_reserves(self):
        fs = FakeFS(150, other_avail_gib=500)
        est = {'reserveGiB': {'/mnt/archive': 50}, 'items': [
            {'name': 'archive copies', 'path': '/mnt/archive/x', 'bytes': '400GiB'},
            {'name': 'live jobs', 'path': '/r/jobs', 'bytes': '40GiB'}]}
        rep = run(est, fs)
        by = {f['mount']: f for f in rep['filesystems']}
        self.assertEqual(set(by), {'/', '/mnt/archive'})
        self.assertEqual(by['/mnt/archive']['reserveGiB'], 50.0)
        self.assertEqual(by['/']['reserveGiB'], 100.0)
        # '/': 150 - 40 = 110 >= 100 (but < warn 120); /mnt/archive: 500 - 400 = 100 >= 50
        self.assertEqual(rep['verdict'], 'WARN')
        self.assertEqual(rep['reasons'], [])
        # over the other mount's own reserve: refused for that mount only
        rep2 = run({'reserveGiB': {'/mnt/archive': 50}, 'items': [
            {'name': 'archive copies', 'path': '/mnt/archive/x', 'bytes': '451GiB'},
            {'name': 'live jobs', 'path': '/r/jobs', 'bytes': '40GiB'}]}, fs)
        self.assertEqual(rep2['verdict'], 'REFUSE')
        self.assertTrue(any(r.startswith('/mnt/archive:') for r in rep2['reasons']))
        self.assertFalse(any(r.startswith('/:') for r in rep2['reasons']))

    def test_warning_threshold(self):
        fs = FakeFS(230)
        rep = run({'items': [{'name': 'peak', 'path': '/r', 'bytes': '115GiB'}]}, fs)  # remaining 115 < warn 120
        self.assertEqual(rep['verdict'], 'WARN')
        rep = run({'warnGiB': {'/': 110}, 'items': [{'name': 'peak', 'path': '/r', 'bytes': '115GiB'}]}, fs)
        self.assertEqual(rep['verdict'], 'PASS')

    def test_inodes(self):
        fs = FakeFS(400, root_inodes=150_000)
        rep = run({'items': [{'name': 'many files', 'path': '/r', 'bytes': '1GiB', 'files': 60_000}]}, fs)
        self.assertEqual(rep['verdict'], 'REFUSE')
        self.assertIn('inodes', rep['reasons'][0])

    def test_empty_or_pathless_estimate_is_an_input_error(self):
        fs = FakeFS(400)
        with self.assertRaises(sp.EstimateError):
            run({'items': []}, fs)
        with self.assertRaises(sp.EstimateError):
            run({'items': [{'name': 'x', 'bytes': 1}]}, fs)


class Monitor(unittest.TestCase):
    def test_levels(self):
        for avail, code in ((250, 0), (119.9, 1), (100.0, 2), (60, 2)):
            fs = FakeFS(avail)
            c, rows = sp.monitor(['/r/a', '/r/b'], 100, 120, statvfs=fs.statvfs, stat=fs.stat, exists=fs.exists)
            self.assertEqual(c, code, avail)
            self.assertEqual(len(rows), 1)  # the same filesystem is reported once

    def test_two_mounts_worst_wins(self):
        fs = FakeFS(300, other_avail_gib=90)
        c, rows = sp.monitor(['/r', '/mnt/archive'], 100, 120, statvfs=fs.statvfs, stat=fs.stat, exists=fs.exists)
        self.assertEqual(c, 2)
        self.assertEqual(len(rows), 2)


class RealFilesystemCli(unittest.TestCase):
    """The CLI on this machine's real filesystem: read-only, writes only its --out file in a temp dir."""

    def test_cli_plan_and_monitor(self):
        here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'storage_preflight.py')
        with tempfile.TemporaryDirectory() as d:
            e = os.path.join(d, 'e.json')
            with open(e, 'w') as fh:
                json.dump({'campaign': 't', 'items': [{'name': 'tiny', 'path': d, 'bytes': '1KiB'}]}, fh)
            r = subprocess.run([sys.executable, '-I', here, 'plan', e, '--out', os.path.join(d, 'r.json')], capture_output=True, text=True)
            self.assertIn(r.returncode, (0, 2))  # depends on the machine's free space; never an input error
            self.assertTrue(os.path.exists(os.path.join(d, 'r.json')))
            with open(e, 'w') as fh:
                json.dump({'campaign': 't', 'items': [{'name': 'unknown', 'path': d, 'bytes': 'unknown'}]}, fh)
            r = subprocess.run([sys.executable, '-I', here, 'plan', e], capture_output=True, text=True)
            self.assertEqual(r.returncode, 2)
            self.assertIn('UNKNOWN: unknown', r.stdout)
            r = subprocess.run([sys.executable, '-I', here, 'monitor', d, '--reserve-gib', '0', '--warn-gib', '0'], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stdout)


if __name__ == '__main__':
    unittest.main()
