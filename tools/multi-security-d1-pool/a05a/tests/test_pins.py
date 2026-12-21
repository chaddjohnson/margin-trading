"""The recursive pin checker (brief §3.4) with negative tests: nested change, prefix pin, missing target, cycle,
placeholder, path escape, superseded snapshot, the files-map format, and the real records (v2 clean; the preserved
v1 pilot spec and the preparation PINS.json stale through the 2,250-byte amendments prefix)."""
import hashlib
import json
import os
import shutil
import sys
import tempfile
import unittest

A05A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import pins  # noqa: E402

REPO = os.path.abspath(os.path.join(A05A, '..', '..', '..'))
P = 'research/multi-security-d1-pool/assignment05a'


def h(b):
    return hashlib.sha256(b).hexdigest()


class Pins(unittest.TestCase):
    def setUp(self):
        self.r = tempfile.mkdtemp(prefix='a05a-pins-', dir=os.environ.get('A05A_TMP'))

    def tearDown(self):
        shutil.rmtree(self.r, ignore_errors=True)

    def w(self, rel, data):
        p = os.path.join(self.r, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        b = data if isinstance(data, bytes) else (json.dumps(data, indent=1) + '\n').encode()
        with open(p, 'wb') as f:
            f.write(b)
        return h(b)

    def tree(self):
        c = self.w('d/C.md', b'line one\nline two\n')
        b = self.w('d/B.json', {'pins': {'c': {'path': 'd/C.md', 'sha256': c}}})
        self.w('A.json', {'x': [{'path': 'd/B.json', 'sha256': b}], 'template': {'path': '<p>', 'sha256': '<sha256>'}})

    def test_clean_tree(self):
        self.tree()
        self.assertEqual(pins.stale_recursive(self.r, 'A.json'), [])

    def test_nested_change_found_with_its_chain(self):
        self.tree()
        with open(os.path.join(self.r, 'd/C.md'), 'wb') as f:
            f.write(b'line one\nline 2\n')
        P_ = pins.stale_recursive(self.r, 'A.json')
        self.assertEqual(len(P_), 1)
        self.assertEqual(P_[0]['chain'], ['A.json', 'd/B.json'])
        self.assertEqual(P_[0]['diagnosis'], 'changed')

    def test_prefix_pin_diagnosed(self):
        self.tree()
        with open(os.path.join(self.r, 'd/C.md'), 'ab') as f:
            f.write(b'appended amendment\n')
        P_ = pins.stale_recursive(self.r, 'A.json')
        self.assertIn('prefix pin: matches only the first 18 of 37 bytes', P_[0]['diagnosis'])

    def test_missing_and_escape(self):
        self.tree()
        os.remove(os.path.join(self.r, 'd/C.md'))
        self.assertEqual(pins.stale_recursive(self.r, 'A.json')[0]['diagnosis'], 'missing')
        self.w('E.json', {'p': {'path': '../outside.txt', 'sha256': '0' * 64},
                          'q': {'path': '/etc/hostname', 'sha256': '1' * 64}})
        d = [x['diagnosis'] for x in pins.stale_recursive(self.r, 'E.json')]
        self.assertEqual(d, ['outside the repository (refused)'] * 2)

    def test_cycle_terminates(self):
        a = {'p': {'path': 'Y.json', 'sha256': '0' * 64}}
        self.w('X.json', a)
        y = self.w('Y.json', {'p': {'path': 'X.json', 'sha256': h(open(os.path.join(self.r, 'X.json'), 'rb').read())}})
        self.w('X.json', {'p': {'path': 'Y.json', 'sha256': y}})
        P_ = pins.stale_recursive(self.r, 'X.json')
        self.assertTrue(all(x['path'] == 'X.json' for x in P_))  # Y's pin of the old X is stale; no infinite loop

    def test_superseded_not_recursed_but_checked(self):
        self.tree()
        b = h(open(os.path.join(self.r, 'd/B.json'), 'rb').read())
        self.w('S.json', {'old': {'path': 'd/B.json', 'sha256': b, 'role': 'superseded, preserved'}})
        with open(os.path.join(self.r, 'd/C.md'), 'ab') as f:
            f.write(b'x\n')
        self.assertEqual(pins.stale_recursive(self.r, 'S.json'), [])
        with open(os.path.join(self.r, 'd/B.json'), 'ab') as f:
            f.write(b' ')
        self.assertEqual(len(pins.stale_recursive(self.r, 'S.json')), 1)

    def test_files_map(self):
        self.tree()
        c = h(open(os.path.join(self.r, 'd/C.md'), 'rb').read())
        self.w('M.json', {'schema': 'x', 'files': {'d/C.md': c, 'A.json': '0' * 64}})
        P_ = pins.stale_recursive(self.r, 'M.json')
        self.assertEqual([x['path'] for x in P_], ['A.json'])

    def test_real_records(self):
        # amended 2026-12-21 (engineering2/regressions/AMENDMENTS.md T2): the current records are the v3 successors;
        # the v2 records are stale exactly through the AMENDMENTS.md append (a byte-prefix pin) and, for PINS.v2, the
        # repaired selection.py (both recorded in PINS.v3 changesSinceV2)
        for cur in (f'{P}/engineering2/pilot/PILOT_SPEC.v3.json', f'{P}/engineering2/integrity/PINS.v3.json',
                    f'{P}/engineering2/acceptance/EA_PROPOSAL.v2.json'):
            self.assertEqual(pins.stale_recursive(REPO, cur), [], cur)
        v2 = f'{P}/engineering/pilot/PILOT_SPEC.v2.json'
        st = pins.stale_recursive(REPO, v2)
        self.assertEqual([x['path'] for x in st], [f'{P}/AMENDMENTS.md'])
        self.assertIn('prefix pin: matches only the first 3,166 of', st[0]['diagnosis'])
        st = pins.stale_recursive(REPO, f'{P}/engineering/integrity/PINS.v2.json')
        self.assertEqual(sorted({x['path'] for x in st}), [f'{P}/AMENDMENTS.md', 'tools/multi-security-d1-pool/a05a/selection.py'])
        ch = json.load(open(os.path.join(REPO, P, 'engineering2/integrity/PINS.v3.json')))['changesSinceV2']
        self.assertEqual(sorted(c['path'] for c in ch), sorted({x['path'] for x in st}))
        for old in (f'{P}/preparation/pilot/PILOT_SPEC.json', f'{P}/preparation/PINS.json'):
            P_ = pins.stale_recursive(REPO, old)
            # amended 2026-12-21 (T2): AMENDMENTS.md grew past 3,166 bytes (A2/A3/O3/O4); the v1 prefix is still exactly
            # the first 2,250 bytes, now of the current size
            size = os.path.getsize(os.path.join(REPO, P, 'AMENDMENTS.md'))
            self.assertTrue(any(x['path'].endswith('AMENDMENTS.md') and f'first 2,250 of {size:,} bytes' in x['diagnosis']
                                for x in P_), (old, P_))


    def test_real_successor_chain_negative(self):
        """Copy the pinned closure of PINS.v3 into a disposable root; a one-byte change two levels down (plan.json,
        pinned by PILOT_SPEC.v3, pinned by PINS.v3) is found with its chain; a changed evidence file is found at its
        own pin; the successor never reaches through a superseded record. (Amended 2026-12-21, T2: v2 → v3.)"""
        top = f'{P}/engineering2/integrity/PINS.v3.json'
        # (amended 2026-12-21, T2) a file reached first through a non-recursing pin is still recursed when another pin
        # recurses into it: copying (need) and recursion (done) are tracked separately
        need, done, todo = set(), set(), [top]
        while todo:
            rel = todo.pop()
            if rel in done:
                continue
            done.add(rel)
            need.add(rel)
            if rel.endswith('.json'):
                with open(os.path.join(REPO, rel)) as f:
                    doc = json.load(f)
                for _, p, _, meta in pins.iter_pins(doc):
                    if not os.path.isabs(p) and os.path.exists(os.path.join(REPO, p)) and meta.get('recurse') is not False \
                            and not str(meta.get('role', '')).startswith('superseded'):
                        todo.append(p)
                    elif not os.path.isabs(p) and os.path.exists(os.path.join(REPO, p)):
                        need.add(p)
        for rel in need:
            d = os.path.join(self.r, os.path.dirname(rel))
            os.makedirs(d, exist_ok=True)
            shutil.copyfile(os.path.join(REPO, rel), os.path.join(self.r, rel))
        self.assertEqual(pins.stale_recursive(self.r, top), [])
        plan = os.path.join(self.r, P, 'preparation/plan/plan.json')
        b = bytearray(open(plan, 'rb').read())
        b[-2] ^= 1
        open(plan, 'wb').write(bytes(b))
        P_ = pins.stale_recursive(self.r, top)
        self.assertIn([top, f'{P}/engineering2/pilot/PILOT_SPEC.v3.json'],
                      [x['chain'] for x in P_ if x['path'].endswith('plan/plan.json')])
        ev = os.path.join(self.r, P, 'preparation/evidence/c2/c2-compat.json')
        with open(ev, 'ab') as f:
            f.write(b' ')
        self.assertTrue(any(x['path'].endswith('c2/c2-compat.json') and x['chain'] == [top] for x in
                            pins.stale_recursive(self.r, top)))


if __name__ == '__main__':
    unittest.main()
