"""MSD1-A05A downstream code (brief 2026-12-20 §4): the integrated report generator (report.py), the §9.2 CPU detail
(detail.ts, through its sealed output) and the segregated option (b) diagnostic (diag_b.py), on the compact sealed
fixture campaign `engineering2/report/fixture-campaign` (4 cutoffs, sizes 1–5, three arms; abstentions, incomplete,
unsupported and strictly supported chains). Negative tests forge or remove evidence and expect NO publication.
The diagnostic is verified against measure_b.EventLedger (one account, raw chronological events) on random chains
that exercise carried lots (signed gaps), carry versus switch, one-time charges and costs, both bases."""
import copy
import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
A05A = os.path.dirname(HERE)
REPO = os.path.abspath(os.path.join(A05A, '..', '..', '..'))
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import diag_b as DB  # noqa: E402
import measure_b as MB  # noqa: E402
import report as RP  # noqa: E402

FIX = os.path.join(REPO, 'research/multi-security-d1-pool/assignment05a/engineering2/report/fixture-campaign')
EXAMPLE = os.path.join(REPO, 'research/multi-security-d1-pool/assignment05a/engineering2/report/example')


def sha(b):
    return hashlib.sha256(b).hexdigest()


def tmp():
    base = os.environ.get('A05A_TMP') or os.environ.get('TMPDIR') or None
    return tempfile.mkdtemp(prefix='a05a-report-', dir=base)


def reseal(root, rel, seals='seals.jsonl', key='path'):
    """Rewrite the seal entry of `rel` after a deliberate change (a consistent forgery)."""
    p = os.path.join(root, seals)
    out = []
    with open(p) as f:
        for line in f:
            if line.strip():
                e = json.loads(line)
                if e[key] == rel:
                    with open(os.path.join(root, rel), 'rb') as g:
                        e['sha256'] = sha(g.read())
                out.append(json.dumps(e))
    with open(p, 'w') as f:
        f.write('\n'.join(out) + '\n')


def rewrite(p, fn):
    with open(p) as f:
        d = json.load(f)
    fn(d)
    with open(p, 'w') as f:
        json.dump(d, f, sort_keys=True)


def run_report(fc, out, **kw):
    argv = ['--results', os.path.join(fc, 'results'), '--evidence', 'fixture', '--out', out]
    if kw.get('details', True):
        argv += ['--details', os.path.join(fc, 'details')]
    if kw.get('diagnostics', True):
        argv += ['--diagnostics', os.path.join(fc, 'diagnostics')]
    if kw.get('ledger', True):
        argv += ['--ledger', os.path.join(fc, 'ledger', 'budget.jsonl')]
    import contextlib
    import io
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        rc = RP.main(argv)
    blocked = os.path.join(out, 'BLOCKED.json')
    return rc, (json.load(open(blocked))['problems'] if os.path.exists(blocked) else [])


class Report(unittest.TestCase):
    def setUp(self):
        self.d = tmp()
        self.fc = os.path.join(self.d, 'fc')
        shutil.copytree(FIX, self.fc)

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def out(self, n='out'):
        return os.path.join(self.d, n)

    def assertBlocked(self, needle, **kw):
        rc, probs = run_report(self.fc, self.out(), **kw)
        self.assertEqual(rc, 5, probs)
        self.assertFalse(os.path.exists(os.path.join(self.out(), 'REPORT.md')), 'a report was published')
        self.assertTrue(any(re.search(needle, p) for p in probs), probs)

    # positive controls ------------------------------------------------------------------------------------------

    def test_publishes_from_seals_alone_and_matches_the_committed_example(self):
        rc, probs = run_report(self.fc, self.out())
        self.assertEqual((rc, probs), (0, []))
        for f in ('REPORT.md', 'ARMS.md', 'REPORT.json'):
            with open(os.path.join(self.out(), f), 'rb') as a, open(os.path.join(EXAMPLE, f), 'rb') as b:
                self.assertEqual(a.read(), b.read(), f'{f} differs from the committed example')

    def test_regeneration_is_deterministic(self):
        run_report(self.fc, self.out('a'))
        run_report(self.fc, self.out('b'))
        for f in ('REPORT.md', 'ARMS.md', 'REPORT.json'):
            self.assertEqual(open(os.path.join(self.out('a'), f), 'rb').read(), open(os.path.join(self.out('b'), f), 'rb').read())

    def test_covers_cutoffs_sizes_arms_and_every_chain_class(self):
        run_report(self.fc, self.out())
        rep = json.load(open(os.path.join(self.out(), 'REPORT.json')))
        self.assertEqual(list(rep['cutoffs']), ['C19', 'C21', 'C23', 'C24'])
        self.assertEqual(sorted({r['size'] for r in rep['cutoffs']['C19']}), [1, 2, 3, 4, 5])
        arms = {r['arm'] for rows in rep['cutoffs'].values() for r in rows if r['arm']}
        self.assertEqual(arms, {'seeded', 'unseeded', 'plain'})
        self.assertTrue(any(r['abstained'] for rows in rep['cutoffs'].values() for r in rows), 'no abstention')
        classes = {c['class'] for c in rep['chains'].values()}
        for want in ('incomplete', 'unsupported', 'strict three-cap support'):
            self.assertIn(want, classes)
        self.assertFalse(any(s['fold'] == 'C24' for s in rep['slices']), 'a C24 forward slice was reported')
        self.assertTrue(rep['exposure59'] and rep['concentration'] and rep['coverage'] and rep['continuous'])
        self.assertTrue(all(c['causal'] for c in rep['concentration']), 'a primary without causal removals')

    def test_pooled_and_arm_reports_are_distinct(self):
        run_report(self.fc, self.out())
        md = open(os.path.join(self.out(), 'REPORT.md')).read()
        arms = open(os.path.join(self.out(), 'ARMS.md')).read()
        self.assertIn('report-only', arms)
        self.assertNotIn('Seeded leader', md)

    def test_a_blocked_detail_row_is_reported_and_blocks_only_its_chain(self):
        det = os.path.join(self.fc, 'details')

        def block(d):
            for r in d['rows']:
                if r['role'] == 'composition' and r['basis'] == 'legacy':
                    r['blocked'] = 'identity: forged mismatch (test)'
        rewrite(os.path.join(det, 'C21/SD05-23.json'), block)
        reseal(det, 'C21/SD05-23.json')
        rewrite(os.path.join(det, 'chains.ts-reference.json'),
                lambda d: d['chains'].__setitem__('SD05-23/legacy', {'blocked': ['identity: forged mismatch (test)']}))
        reseal(det, 'chains.ts-reference.json')
        rc, probs = run_report(self.fc, self.out(), diagnostics=False)
        self.assertEqual((rc, probs), (0, []))
        rep = json.load(open(os.path.join(self.out(), 'REPORT.json')))
        self.assertEqual(rep['chains']['SD05-23/legacy']['class'], 'blocked')
        self.assertNotEqual(rep['chains']['SD05-23/flat']['class'], 'blocked')

    def test_a_resolved_incident_does_not_block(self):
        with open(os.path.join(self.fc, 'results', 'incidents.jsonl'), 'w') as f:
            f.write(json.dumps({'kind': 'integrity-hold', 'subject': 'x', 'resolved': True}) + '\n')
        self.assertEqual(run_report(self.fc, self.out())[0], 0)

    # negative tests: forged or incomplete evidence → no publication ---------------------------------------------

    def test_forged_selection_byte(self):
        p = os.path.join(self.fc, 'results', 'C21', 'selection.json')
        b = open(p, 'rb').read()
        self.assertIn(b'"abstained":false', b)
        open(p, 'wb').write(b.replace(b'"abstained":false', b'"abstained":true ', 1))
        self.assertBlocked(r'C21/selection.json: differs from its seal')

    def test_forged_result_without_reseal(self):
        p = os.path.join(self.fc, 'results', 'C19', 'jobs', 'a05a-C19-SD05-01-confirm', 'result.json')
        rewrite(p, lambda d: d['confirmation']['pooled'][0]['evidence']['centre'].__setitem__('net', 1e6))
        self.assertBlocked(r'differs from the sealed input hash')

    def test_consistently_resealed_forgery_of_the_evidence_is_caught_by_recomputation(self):
        res = os.path.join(self.fc, 'results')
        # the evidence now fails Q1 but the recorded verdict still says qualified; every hash made consistent
        forge_result(res, 'C19', 'a05a-C19-SD05-01-confirm',
                     lambda d: d['confirmation']['pooled'][0]['evidence']['centre'].__setitem__('net', -5.0))
        self.assertBlocked(r'recorded verdict ≠ recomputed Q1–Q6')

    def test_forged_primary(self):
        res = os.path.join(self.fc, 'results')

        def swap(d):
            v = d['compositions']['SD05-01']
            other = [i for i in v['qualified'] if i != v['primary']['id']][0]
            v['primary']['id'] = other
        rewrite(os.path.join(res, 'C23/selection.json'), swap)
        reseal_cutoff(res, 'C23')
        self.assertBlocked(r'C23 SD05-01: sealed primary .* ≠ recomputed')

    def test_a_supplement_that_changed_the_pooled_primary(self):
        res = os.path.join(self.fc, 'results')
        forge_result(res, 'C21', 'a05a-C21-SD05-23-confirm',
                     lambda d: d['confirmation']['supplementary'].__setitem__('pooledPrimaryRecomputed', 'dp1-x'))
        rc, probs = run_report(self.fc, self.out())
        self.assertEqual(rc, 5)
        self.assertEqual(probs, ['C21 SD05-23: the arm-leader supplement changed the pooled primary'])

    def test_missing_job_result_is_incomplete_evidence(self):
        os.remove(os.path.join(self.fc, 'results', 'C23', 'jobs', 'a05a-C23-SD05-38-plain', 'result.json'))
        self.assertBlocked(r'sealed input a05a-C23-SD05-38-plain missing')

    def test_causal_order(self):
        res = os.path.join(self.fc, 'results')
        lines = [l for l in open(os.path.join(res, 'seals.jsonl')) if '"C19"' not in l]
        open(os.path.join(res, 'seals.jsonl'), 'w').writelines(lines)
        self.assertBlocked(r'sealed before an earlier cutoff')

    def test_broken_journal(self):
        p = os.path.join(self.fc, 'results', 'journal.jsonl')
        ls = open(p).read().splitlines()
        e = json.loads(ls[3])
        e['usage'] = {'requestedEvaluations': 1, 'gpuJobSeconds': 1}
        ls[3] = json.dumps(e, sort_keys=True)
        open(p, 'w').write('\n'.join(ls) + '\n')
        self.assertBlocked(r'journal.jsonl: hash chain breaks')

    def test_unresolved_integrity_block(self):
        with open(os.path.join(self.fc, 'results', 'incidents.jsonl'), 'w') as f:
            f.write(json.dumps({'kind': 'integrity-hold', 'subject': 'a05a-C21-SD05-01-confirm'}) + '\n')
        self.assertBlocked(r'unresolved integrity block')

    def test_forged_detail(self):
        p = os.path.join(self.fc, 'details', 'C21', 'SD05-01.json')
        rewrite(p, lambda d: d['rows'][0]['figures'].__setitem__('net', 1.0))
        self.assertBlocked(r'details: C21/SD05-01.json differs from its seal')

    def test_unsealed_detail_file(self):
        shutil.copyfile(os.path.join(self.fc, 'details', 'C21', 'SD05-01.json'), os.path.join(self.fc, 'details', 'C21', 'X.json'))
        self.assertBlocked(r'details: unsealed files')

    def test_a_c24_forward_slice_is_forbidden(self):
        det = os.path.join(self.fc, 'details')
        os.makedirs(os.path.join(det, 'C24'))
        shutil.copyfile(os.path.join(det, 'C23', 'SD05-01.json'), os.path.join(det, 'C24', 'SD05-01.json'))
        with open(os.path.join(det, 'seals.jsonl'), 'a') as f:
            f.write(json.dumps({'path': 'C24/SD05-01.json', 'sha256': sha(open(os.path.join(det, 'C24', 'SD05-01.json'), 'rb').read())}) + '\n')
        self.assertBlocked(r'C24 forward slice')

    def test_chain_reference_disagreement(self):
        det = os.path.join(self.fc, 'details')
        rewrite(os.path.join(det, 'chains.ts-reference.json'), lambda d: d['chains']['SD05-01/legacy'].__setitem__('net', 99999.0))
        reseal(det, 'chains.ts-reference.json')
        self.assertBlocked(r'chain SD05-01/legacy: independent recomputation ≠ TypeScript reference')

    def test_forged_diagnostic(self):
        rewrite(os.path.join(self.fc, 'diagnostics', 'diag-b.json'), lambda d: d['chains']['SD05-01/legacy'].__setitem__('measureB', 0.0))
        self.assertBlocked(r'diagnostics: diag-b.json differs from its seal')


def forge_result(res, c, job, fn):
    """A consistent forgery: the job result and its try's copy rewritten, the selection's input hash and the cutoff
    seal updated (only the recomputation can catch it)."""
    d = os.path.join(res, c, 'jobs', job)
    old = sha(open(os.path.join(d, 'result.json'), 'rb').read())
    for t in sorted(os.listdir(d)):
        p = os.path.join(d, t, 'result.json')
        if t.startswith('try-') and os.path.exists(p) and sha(open(p, 'rb').read()) == old:
            rewrite(p, fn)
            shutil.copyfile(p, os.path.join(d, 'result.json'))
    h = sha(open(os.path.join(d, 'result.json'), 'rb').read())
    assert h != old
    rewrite(os.path.join(res, c, 'selection.json'), lambda s: s['inputs'].__setitem__(job, h))
    reseal_cutoff(res, c)


def reseal_cutoff(res, c):
    p = os.path.join(res, 'seals.jsonl')
    out = []
    for line in open(p):
        if line.strip():
            e = json.loads(line)
            if e['cutoff'] == c:
                e['sha256'] = sha(open(os.path.join(res, e['path']), 'rb').read())
            out.append(json.dumps(e))
    open(p, 'w').write('\n'.join(out) + '\n')


# ------------------------------------------------------------------------------------------- the diagnostic (b)

def account_points(lots):
    """portfolioPath of one configuration's account (one exclusive slot): marks and closes."""
    pts, before = [{'t': 0, 'liq': 0.0, 'r': 0.0, 'lot': None}], 0.0
    for i, l in enumerate(lots):
        for t, p in l['marks']:
            pts.append({'t': t, 'liq': before + l['qty'] * (p - l['entry']), 'r': before, 'lot': i})
        if l.get('exitT') is not None:
            before += l['qty'] * (l['exit'] - l['entry']) - l['cost']
            pts.append({'t': l['exitT'], 'liq': before, 'r': before, 'lot': None})
    return pts


def slice_detail(lots, b0, b1, cid):
    """detail.ts's view of one slice (b0, b1] of one configuration's run."""
    pts = account_points(lots)
    start = pts[0]
    for q in pts:
        if q['t'] <= b0:
            start = q
    tail = [q for q in pts if b0 < q['t'] <= b1]
    rel = [{'t': q['t'], 'liq': q['liq'] - start['liq'], 'r': q['r'] - start['r'], 'lot': q['lot']} for q in tail]
    end = rel[-1] if rel else {'t': start['t'], 'liq': 0.0, 'r': 0.0}
    rlots = [{'entry': f'{l["entryT"]:06d}', 'exit': None if (l.get('exitT') is None or l['exitT'] > b1) else
              f'{l["exitT"]:06d}'} for l in lots if l['entryT'] <= b1]
    return {'id': cid, 'blocked': None, 'row': {'boundary': f'{b0:06d}', 'lots': rlots},
            'path': {'closeT': b0, 'gap': start['r'] - start['liq'], 'carriedLot': start['lot'],
                     'path': rel, 'end': {'t': end['t'], 'liq': end['liq'], 'r': end['r']}}}


def random_config(rnd, T, flat_from=None):
    lots, t = [], (flat_from + 1) if flat_from is not None else 1
    while t < T - 2:
        if rnd.random() < 0.5:
            t += rnd.randint(1, 4)
            continue
        q, e = rnd.choice((1, 2, 5)), round(rnd.uniform(50, 150), 2)
        n = rnd.randint(1, 9)
        marks, p = [], e
        for k in range(n):
            if t + k > T:
                break
            marks.append((t + k, p))
            p = round(max(1.0, p + rnd.uniform(-12, 12)), 2)
        exit_t = marks[-1][0] + rnd.choice((0, 1))
        closed = exit_t <= T and rnd.random() < 0.9
        lots.append({'entryT': t, 'entry': e, 'qty': q, 'marks': marks, 'exitT': exit_t if closed else None,
                     'exit': p, 'cost': rnd.choice((0, 0.5, 1.25))})
        if not closed:
            break
        t = exit_t + rnd.randint(0, 3)
    return lots


def ledger_value(cfgs, bounds, basis, cells):
    """measure_b.EventLedger over the chain's raw events: adopt (close every lot at its mark, the charge once) and the
    carried lot re-opened at its boundary mark; within a slice the configuration's own opens, marks and closes."""
    ev = []
    lot_id = 0
    add = lambda e, k: ev.append(dict(e, _k=k))  # noqa: E731
    for k, lots in enumerate(cfgs):
        b0, b1 = bounds[k], bounds[k + 1]
        same = k > 0 and cells[k]['id'] == cells[k - 1]['id']
        if k > 0 and not (same and basis == 'legacy'):
            ch = 0.0 if same else DB.CHARGE * (DB.open_at_end(cells[k - 1]['row']) + DB.open_at_boundary(cells[k]['row']))
            add({'t': b0, 'kind': 'adopt', 'close': True, 'charge': ch}, k)
        names = {}
        for i, l in enumerate(lots):
            marks_before = [(t, p) for t, p in l['marks'] if t <= b0]
            alive = l['entryT'] <= b0 and (l.get('exitT') is None or l['exitT'] > b0) and marks_before
            if alive and not (same and basis == 'legacy'):
                lot_id += 1
                names[i] = f'L{lot_id}'
                add({'t': b0, 'kind': 'open', 'lot': names[i], 'qty': l['qty'], 'price': marks_before[-1][1]}, k)
            elif alive:
                names[i] = carry_names[i]
        for i, l in enumerate(lots):
            for t, p in l['marks']:
                if b0 < t <= b1:
                    if i not in names:
                        lot_id += 1
                        names[i] = f'L{lot_id}'
                        add({'t': t, 'kind': 'open', 'lot': names[i], 'qty': l['qty'], 'price': l['entry']}, k)
                    add({'t': t, 'kind': 'mark', 'lot': names[i], 'price': p}, k)
            if l.get('exitT') is not None and b0 < l['exitT'] <= b1 and i in names:
                add({'t': l['exitT'], 'kind': 'close', 'lot': names[i], 'price': l['exit'], 'cost': l['cost']}, k)
        carry_names.clear()
        carry_names.update(names)
    # a slice's own events at the boundary time come before the next slice's adopt (stable within a slice)
    ev.sort(key=lambda e: (e['t'], e['_k'], {'adopt': 0, 'open': 1, 'mark': 2, 'close': 3}[e['kind']]))
    return MB.EventLedger().run([{k: v for k, v in e.items() if k != '_k'} for e in ev])


carry_names = {}


class Diagnostic(unittest.TestCase):
    def test_random_chains_equal_the_independent_event_ledger(self):
        rnd = random.Random(20261221)
        n = mism = nonzero = gaps = 0
        kinds = set()
        for case in range(400):
            T = 60
            bounds = [0, 20, 40, T]
            basis = rnd.choice(('legacy', 'flat'))
            ids = [rnd.choice('AB') for _ in range(3)]
            base = {i: random_config(rnd, T) for i in set(ids)}
            cfgs, cells = [], []
            for k, cid in enumerate(ids):
                lots = base[cid] if basis == 'legacy' else random_config(rnd, T, flat_from=bounds[k])
                if basis == 'flat':
                    lots = [l for l in lots if l['entryT'] > bounds[k]]
                cfgs.append(lots)
                cells.append(slice_detail(lots, bounds[k], bounds[k + 1], cid))
            # a configuration open past the end of its door: the engine's lots alive at its own slice end only
            carry_names.clear()
            got = DB.chain_figures(cells, basis)
            self.assertEqual(got['status'], 'computed', got)
            kinds.update(got['kinds'])
            want = ledger_value(cfgs, bounds, basis, cells)
            n += 1
            nonzero += want > 0
            gaps += any(c['path']['carriedLot'] is not None and abs(c['path']['gap']) > 1e-9 for c in cells[1:]
                        if not (basis == 'legacy' and c['id'] == cells[cells.index(c) - 1]['id']))
            if got['measureB'] != want:
                mism += 1
                self.fail(f'case {case} ({basis}, {ids}): diagnostic {got["measureB"]} ≠ event ledger {want}')
        self.assertEqual(kinds, {'start', 'carry', 'close-adopt'})
        self.assertEqual((n, mism), (400, 0))
        self.assertGreaterEqual(nonzero, 100, 'too few chains with a drawdown: the check would be vacuous')
        self.assertGreaterEqual(gaps, 50, 'too few adopted carried lots with a signed gap')

    def _carry_cells(self):
        # the review's closing example: one lot bought at 100, marked 180, 160, sold at 200; artificial boundary t = 1
        lots = [{'entryT': 0, 'entry': 100.0, 'qty': 1, 'marks': [(0, 100.0), (1, 180.0), (2, 160.0)], 'exitT': 3,
                 'exit': 200.0, 'cost': 0}]
        return [slice_detail(lots, -1, 1, 'A'), slice_detail(lots, 1, 3, 'A')]

    def test_the_plus80_plus60_plus100_split(self):
        cells = self._carry_cells()
        b, a, kinds, _n = DB.records(cells, 'legacy')
        self.assertEqual(kinds, ['start', 'carry'])
        self.assertEqual(MB.compose(b).value(), 0.0)  # measure B: H from realized only, 0 split and unsplit
        _u, split = MB.example_split()
        self.assertEqual([[(p['liq'], p['r']) for p in s['path'][-1:]] for s in b],
                         [[(p['liq'], p['r']) for p in s['path'][-1:]] for s in split])
        # the sealed A04D rule banks the +80 at the boundary, then adds the run-relative +100: 80 (report-only contrast)
        self.assertEqual(MB.a04d_value(a), MB.a04d_value(split))
        self.assertEqual(MB.a04d_value(a), 80.0)

    def test_signed_gap_of_an_adopted_lot(self):
        # adopted under water (gap > 0): the chain buys the lot at its mark; its close at the mark is no drawdown
        lots = [{'entryT': 0, 'entry': 100.0, 'qty': 1, 'marks': [(0, 100.0), (5, 70.0), (7, 70.0)], 'exitT': 8,
                 'exit': 70.0, 'cost': 0}]
        c = slice_detail(lots, 6, 10, 'A')
        self.assertAlmostEqual(c['path']['gap'], 30.0)
        g = DB.chain_figures([c, slice_detail([], 10, 12, 'B'), slice_detail([], 12, 14, 'B')], 'legacy')
        self.assertEqual(g['measureB'], 0.0)

    def test_switch_charges_once_and_carry_is_free(self):
        lots = [{'entryT': 1, 'entry': 100.0, 'qty': 1, 'marks': [(1, 100.0), (15, 100.0)], 'exitT': None, 'exit': 100.0, 'cost': 0}]
        other = [{'entryT': 25, 'entry': 50.0, 'qty': 1, 'marks': [(25, 50.0)], 'exitT': 26, 'exit': 50.0, 'cost': 0}]
        cells = [slice_detail(lots, 0, 20, 'A'), slice_detail(lots, 20, 22, 'A'), slice_detail(other, 22, 30, 'B')]
        b, _a, kinds, _n = DB.records(cells, 'legacy')
        self.assertEqual(kinds, ['start', 'carry', 'close-adopt'])
        self.assertEqual([x['boundary']['charge'] for x in b], [0.0, 0.0, DB.CHARGE * 1])

    def test_exact_half_up_tie_1_005(self):
        lots = [{'entryT': 1, 'entry': 10.0, 'qty': 1, 'marks': [(1, 10.0)], 'exitT': 2, 'exit': 11.005, 'cost': 0},
                {'entryT': 3, 'entry': 10.0, 'qty': 1, 'marks': [(3, 10.0), (4, 8.995)], 'exitT': 5, 'exit': 10.0, 'cost': 0}]
        cells = [slice_detail(lots, 0, 10, 'A'), slice_detail(lots, 10, 11, 'A'), slice_detail(lots, 11, 12, 'A')]
        self.assertEqual(MB.rd(1.005), 1.01)
        self.assertEqual(DB.chain_figures(cells, 'legacy')['measureB'], 1.01)

    def test_out_of_order_cross_slice_times_are_rejected(self):
        cells = self._carry_cells()
        cells[1]['path']['closeT'] = -5  # the second slice's boundary before the first slice's points
        self.assertEqual(DB.chain_figures(cells + [copy.deepcopy(cells[1])], 'legacy')['status'], 'rejected')

    def test_a_missing_liquidation_value_is_rejected(self):
        cells = self._carry_cells()
        del cells[1]['path']['path'][0]['liq']
        cells.append(slice_detail([], 3, 4, 'A'))
        self.assertEqual(DB.chain_figures(cells, 'legacy')['status'], 'rejected')

    def test_incomplete_and_blocked_chains_have_no_figure(self):
        c = self._carry_cells()
        self.assertTrue(DB.chain_figures([c[0], None, c[1]], 'legacy')['status'].startswith('incomplete'))
        c[1]['blocked'] = 'identity'
        self.assertEqual(DB.chain_figures([c[0], c[1], c[1]], 'legacy')['status'], 'blocked')

    def test_segregation_no_selection_code_reads_the_diagnostic(self):
        files = ['runner_v2.py', 'selection.py'] + [os.path.join('..', '..', '..', 'src', 'multi-security-d1-pool-a05a', f)
                                                    for f in ('main.ts', 'select.ts', 'confirm.ts', 'flow.ts', 'search.ts')]
        for f in files:
            text = open(os.path.join(A05A, f)).read()
            for needle in ('diag_b', 'diag-b', 'diagnostics/', 'detail.ts', 'slice-detail'):
                self.assertNotIn(needle, text, f'{f} references {needle}')

    def test_the_diagnostic_is_written_once(self):
        d = tmp()
        try:
            out = os.path.join(d, 'diag')
            DB.run(os.path.join(FIX, 'details'), out)
            with self.assertRaises(SystemExit):
                DB.run(os.path.join(FIX, 'details'), out)
        finally:
            shutil.rmtree(d, ignore_errors=True)


class DetailTool(unittest.TestCase):
    def test_real_backend_refused_before_any_output(self):
        node = os.environ.get('A05A_NODE') or shutil.which('node')
        d = tmp()
        try:
            out = os.path.join(d, 'det')
            r = subprocess.run([node, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                                os.path.join(A05A, 'detail.ts'), '--results', os.path.join(FIX, 'results'), '--out', out,
                                '--backend', 'real'], capture_output=True, text=True, cwd=REPO,
                               env=dict(os.environ, GPU_POLICY_PURPOSE='diagnostic'))
            self.assertEqual(r.returncode, 6, r.stderr)
            self.assertIn('refused', r.stderr)
            self.assertFalse(os.path.exists(out))
        finally:
            shutil.rmtree(d, ignore_errors=True)

    def test_detail_regenerates_byte_for_byte_from_the_sealed_copy(self):
        node = os.environ.get('A05A_NODE') or shutil.which('node')
        d = tmp()
        try:
            out = os.path.join(d, 'det')
            r = subprocess.run([node, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                                os.path.join(A05A, 'detail.ts'), '--results', os.path.join(FIX, 'results'), '--out', out,
                                '--backend', 'fixture'], capture_output=True, text=True, cwd=REPO,
                               env=dict(os.environ, GPU_POLICY_PURPOSE='parity-test'))
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(open(os.path.join(out, 'seals.jsonl')).read(),
                             open(os.path.join(FIX, 'details', 'seals.jsonl')).read())
            self.assertFalse(os.path.exists(os.path.join(out, 'C24')))
        finally:
            shutil.rmtree(d, ignore_errors=True)


if __name__ == '__main__':
    unittest.main()
