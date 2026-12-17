"""MSD1-SD05 tests on synthetic fixtures (no market data, no evaluation): selection rules, ties, feasibility guard,
median representatives, shortfall, Shortlist B parsing, reconciliation, pins, determinism, the continuous-risk
derivations, the independent verifier (including negative cases) and the campaign stage driver's guards (ZIP
verification, rehearsal holds refused in production, foreign staged changes, the seal set). The supervised-campaign
behaviour itself is exercised end to end by rehearsal.py on real user units.

run: python3 -I -B tools/multi-security-d1-pool/sd05/tests/test_sd05.py -v
"""
import copy
import gzip
import io
import json
import os
import shutil
import stat
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import fixture as FX  # noqa: E402
import risk as R  # noqa: E402
import sd05_select as S  # noqa: E402
import sd05common as C  # noqa: E402
import verify_independent as V  # noqa: E402
import campaign_stage as CS  # noqa: E402
import subprocess  # noqa: E402
import zipfile  # noqa: E402


def src_of(files):
    f = copy.deepcopy(files)
    return {'nextMd': f[f'{FX.SD04}/NEXT.md'], 'rankings': f[f'{FX.SD04}/analysis/rankings.json'],
            'selections': {c: f[f'{FX.SD04}/results/{c}/selection.json'] for c in FX.FOLDS},
            'chains': f[f'{FX.SD04}/results/chronology/chains.json.gz'], 'tested': f[f'{FX.SD04}/analysis/C24-tested.json.gz'],
            'exports': f[f'{FX.SD04}/analysis/exports.json']}


def quiet(fn, *a, **k):
    out, err = io.StringIO(), io.StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        rc = fn(*a, **k)
    return rc, out.getvalue(), err.getvalue()


class Base(unittest.TestCase):
    def setUp(self):
        self.files, self.meta = FX.build_files()
        self.rules = FX.rules_for(self.files)
        self.tmp = tempfile.mkdtemp(prefix='sd05-test-')

    def tearDown(self):
        for root, dirs, fs in os.walk(self.tmp):
            for n in dirs + fs:
                p = os.path.join(root, n)
                os.chmod(p, os.stat(p).st_mode | stat.S_IWUSR)
        shutil.rmtree(self.tmp)

    def build(self, mutate=None, rules=None):
        files = copy.deepcopy(self.files)
        rules = copy.deepcopy(rules or self.rules)
        if mutate:
            mutate(files, rules)
        return S.build(src_of(files), rules)

    def repo(self, mutate=None, name='repo'):
        root = os.path.join(self.tmp, name)
        FX.write_repo(root, mutate)
        return root


class Selection(Base):
    def test_ordinary_build(self):
        res = self.build()
        fz = res['freeze']
        self.assertEqual(len(fz), 16)
        self.assertEqual([r['set'] for r in fz[:8]], FX.B)
        self.assertEqual([r['id'] for r in fz], [f'SD05-{i:02d}' for i in range(1, 17)])
        counts = {}
        for r in fz[8:]:
            counts[r['slot']] = counts.get(r['slot'], 0) + 1
        self.assertEqual(counts, {'G1': 1, 'G2': 1, 'G3': 1, 'G4': 2, 'G5': 3})
        self.assertEqual(len({r['set'] for r in fz}), 16)
        self.assertEqual(len(res['registry']), 25)
        self.assertTrue(all((x['selectedAs'] is None) == bool(x['exclusionReason']) for x in res['registry']))

    def test_permutation_invariance(self):
        base = C.content_hash(self.build())
        for seed in (1, 2, 3, 4):
            res = S.build(S.permute(src_of(self.files), seed), copy.deepcopy(self.rules))
            self.assertEqual(C.content_hash(res), base, seed)

    def test_g2_tie_goes_to_better_overall_rank(self):
        """Equal worst excess, total excess and chained net: the better (lower) overall rank wins, then the name."""
        def tie(files, rules):
            ch = {c['subset']: c for c in files[f'{FX.SD04}/results/chronology/chains.json.gz']['chains']}
            a, b = ch['AA+CC']['legacy'], ch['AA+BB+CC']['legacy']
            b['parts'] = copy.deepcopy(a['parts'])
            for p, c in zip(b['parts'], ('C19', 'C21', 'C23')):
                p['id'] = f'dp1-{c}-AA+BB+CC'
            b['net'], b['markedDd'] = a['net'], a['markedDd']
            rk = {r['subset']: r for r in files[f'{FX.SD04}/analysis/rankings.json']['ranking']}
            rk['AA+BB+CC']['chain']['legacy'].update(net=a['net'], markedDd=a['markedDd'])
        res = self.build(tie)
        rank = {r['set']: r['overallRank'] for r in res['registry']}
        g2 = [e for e in res['logs']['G2']['events'] if e['set'] in ('AA+CC', 'AA+BB+CC')]
        self.assertEqual(g2[0]['orderKey'][:3], g2[1]['orderKey'][:3] if len(g2) > 1 else g2[0]['orderKey'][:3])
        order = sorted(['AA+CC', 'AA+BB+CC'], key=lambda s: (rank[s], s))
        alt = [x['set'] for x in res['alternatives']['G2']]
        picked = [r['set'] for r in res['freeze'] if r['slot'] == 'G2']
        seq = [s for s in picked + alt if s in order]
        self.assertEqual(seq, order)

    def test_g1_tie_min_then_max_then_rank(self):
        def pos(files, rules):
            rk = {r['subset']: r for r in files[f'{FX.SD04}/analysis/rankings.json']['ranking']}
            rk['CC+EE']['positions'].update(robust=2, nominal=5)
            rk['BB+CC+DD']['positions'].update(robust=5, nominal=2)
            rk['BB+DD']['positions'].update(robust=9, nominal=9)
            rk['AA+CC']['positions'].update(robust=9, nominal=9)
            rk['AA+DD']['positions'].update(robust=9, nominal=9)
            rk['AA+BB+CC']['positions'].update(robust=9, nominal=9)
        res = self.build(pos)
        rank = {r['set']: r['overallRank'] for r in res['registry']}
        winner = min(['CC+EE', 'BB+CC+DD'], key=lambda s: (rank[s], s))
        self.assertEqual([r['set'] for r in res['freeze'] if r['slot'] == 'G1'], [winner])

    def g4_all_rules(self, g3_quota):
        rules = copy.deepcopy(self.rules)
        g4 = [g for g in rules['groups'] if g['id'] == 'G4'][0]
        g4['quota'] = 5
        g4['sources'] = [{'id': 'rescue', 'stratum': 'S6', 'quota': 3}, {'id': 'control', 'stratum': 'S7', 'quota': 2}]
        [g for g in rules['groups'] if g['id'] == 'G3'][0]['quota'] = g3_quota
        rules['additions'] = 1 + 1 + g3_quota + 5 + 3
        return rules

    def test_guard_infeasibility_is_a_demonstrated_shortfall(self):
        """G1–G4 would use every non-B member of stratum W1: the last G4 candidate is deferred to keep G5/W1, and the
        freeze stops with a shortfall instead of padding or changing a quota."""
        with self.assertRaises(S.Shortfall) as cm:
            self.build(rules=self.g4_all_rules(1))
        self.assertIn('G4: 4 of 5', str(cm.exception))

    def test_feasibility_guard_defers_for_scarcer_group(self):
        """G4 needs every eligible probe set: earlier groups must leave them (logged 'deferred for coverage')."""
        rules = self.g4_all_rules(0)

        def near_miss(files, r):
            # AA+CC (control-eligible) becomes the best G2 near-miss: worst excess $0.01
            ch = {c['subset']: c for c in files[f'{FX.SD04}/results/chronology/chains.json.gz']['chains']}['AA+CC']['legacy']
            for p in ch['parts']:
                p['sliceBankedDdLiq'] = 20000.0
                p['sliceNet'] = abs(p['sliceNet'])
            ch['parts'][0]['sliceBankedDdLiq'] = 25000.01
            ch['net'] = round(sum(p['sliceNet'] - p['charge'] for p in ch['parts']), 2)
            rk = {x['subset']: x for x in files[f'{FX.SD04}/analysis/rankings.json']['ranking']}
            rk['AA+CC']['chain']['legacy']['net'] = ch['net']
        res = self.build(near_miss, rules)
        g4sets = {r['set'] for r in res['freeze'] if r['slot'] == 'G4'}
        self.assertEqual(g4sets, {'AA+DD', 'CC+EE', 'BB+CC+EE', 'AA+CC', 'BB+CC+DD'})
        deferred = [e for g in ('G1', 'G2', 'G3') for e in res['logs'][g]['events'] if e['action'] == 'deferred for coverage']
        self.assertTrue(deferred)
        self.assertTrue(all(e['wouldBreak'] == 'G4' for e in deferred))
        # the independent verifier implements the guard separately and must agree
        def mut(files, r):
            near_miss(files, r)
            r.update(groups=rules['groups'], additions=rules['additions'])
        root = self.repo(mut)
        out = os.path.join(self.tmp, 'out')
        quiet(S.main, ['--repo', root, '--out', out])
        quiet(R.main, ['--repo', root, '--freeze', out, '--out', out])
        rc, _, err = quiet(V.main, ['--repo', root, '--freeze', out, '--risk', out, '--out', os.path.join(out, 'v.json'), '--expect', 'rules'])
        self.assertEqual(rc, 0, err)

    def test_g5_median_nearest_ties_to_better_rank(self):
        res = self.build()
        rank = {r['set']: r['overallRank'] for r in res['registry']}
        sel = {r['set']: r['slotDetail'] for r in res['freeze']}
        for w, members in (('W1', [s for s in rank if self.files[f'{FX.SD04}/results/C24/selection.json'] and
                                   s in FX.SELECTED_AT['C24']]),):
            mem = sorted(members, key=lambda s: (rank[s], s))
            t = (len(mem) - 1) // 2
            ev = [e for e in res['logs']['G5']['events'] if e.get('stratum') == w]
            self.assertEqual(ev[0]['index'], t)                       # the target is considered first
            self.assertNotEqual(ev[0]['action'], 'selected')         # here it is already taken or in B
            took = [e for e in ev if e['action'] == 'selected'][0]
            self.assertEqual(took['index'], t - 1)                  # distance 1 on both sides: the better rank
            self.assertEqual(sel[took['set']], 'G5/W1')

    def test_shortfall_is_demonstrated_not_padded(self):
        rules = copy.deepcopy(self.rules)
        [g for g in rules['groups'] if g['id'] == 'G1'][0]['quota'] = 9
        with self.assertRaises(S.Shortfall) as cm:
            self.build(rules=rules)
        self.assertIn('G1', str(cm.exception))

    def test_shortfall_exit_code(self):
        def mut(files, rules):
            [g for g in rules['groups'] if g['id'] == 'G3'][0]['quota'] = 40
        root = self.repo(mut)
        rc, _, err = quiet(S.main, ['--repo', root, '--out', os.path.join(self.tmp, 'o')])
        self.assertEqual(rc, 5)
        self.assertIn('SHORTFALL', err)


class ShortlistB(Base):
    def parse(self, text):
        return S.parse_shortlist_b(text, self.rules)

    def base_text(self):
        return self.files[f'{FX.SD04}/NEXT.md']

    def test_parses(self):
        self.assertEqual([r['set'] for r in self.parse(self.base_text())], FX.B)

    def test_refuses_duplicate(self):
        with self.assertRaises(C.Sd05Error):
            self.parse(self.base_text().replace('AA+BB, BB+CC', 'AA+BB, AA+BB'))

    def test_refuses_non_canonical(self):
        with self.assertRaises(C.Sd05Error):
            self.parse(self.base_text().replace('BB+CC', 'CC+BB'))

    def test_refuses_unknown_ticker(self):
        with self.assertRaises(C.Sd05Error):
            self.parse(self.base_text().replace('BB+CC', 'BB+COPX'))

    def test_refuses_wrong_size_row(self):
        with self.assertRaises(C.Sd05Error):
            self.parse(self.base_text().replace('AA+BB+DD', 'AA+BB'))

    def test_refuses_missing_marker(self):
        with self.assertRaises(C.Sd05Error):
            self.parse(self.base_text().replace(FX.START, 'Recommended'))


class Reconciliation(Base):
    def test_missing_chain_record(self):
        def mut(files, rules):
            files[f'{FX.SD04}/results/chronology/chains.json.gz']['chains'].pop()
        with self.assertRaises(C.Sd05Error):
            self.build(mut)

    def test_selected_key_disagreement(self):
        def mut(files, rules):
            r = [x for x in files[f'{FX.SD04}/analysis/rankings.json']['ranking'] if x['selected']][0]
            r['selected']['key'] = r['selected']['key'] + 'x'
        with self.assertRaises(C.Sd05Error):
            self.build(mut)

    def test_count_mismatch(self):
        rules = copy.deepcopy(self.rules)
        rules['reconciliation']['chainsLegacy']['strict'] += 1
        with self.assertRaises(C.Sd05Error):
            self.build(rules=rules)

    def test_alias_refused(self):
        def mut(files, rules):
            files[f'{FX.SD04}/results/C19/selection.json']['subsets'][5]['subset'] = 'BB+AA'
        with self.assertRaises(C.Sd05Error):
            self.build(mut)


class PinsAndFreeze(Base):
    def test_rules_changed_after_freeze(self):
        root = self.repo()
        p = os.path.join(root, FX.STUDY, 'RULES.json')
        r = C.read_json(p)
        r['additions'] = 9
        C.write_json(p, r)
        with self.assertRaises(C.Sd05Error):
            C.load_rules(root)
        rc, _, err = quiet(S.main, ['--repo', root, '--out', os.path.join(self.tmp, 'o')])
        self.assertEqual(rc, 4)

    def test_input_changed_after_pin(self):
        root = self.repo()
        with open(os.path.join(root, FX.SD04, 'NEXT.md'), 'a') as f:
            f.write('\n')
        rc, _, err = quiet(S.main, ['--repo', root, '--out', os.path.join(self.tmp, 'o')])
        self.assertEqual(rc, 4)
        self.assertIn('NEXT.md', err)

    def test_disk_admission_refused(self):
        tool = os.path.join(self.tmp, 'fake_tool.py')
        with open(tool, 'w') as f:
            f.write('import sys\nsys.exit(77)\n')
        env = dict(os.environ, MT_TOOL=tool, MT_PYTHON=sys.executable)
        old = dict(os.environ)
        os.environ.update(env)
        try:
            ok, why = C.disk_admit(1)
            rc, _, _ = quiet(S.main, ['--repo', self.repo(), '--out', os.path.join(self.tmp, 'o')])
        finally:
            os.environ.clear()
            os.environ.update(old)
        self.assertFalse(ok)
        self.assertIn('77', why)
        self.assertEqual(rc, 77)
        self.assertFalse(os.path.exists(os.path.join(self.tmp, 'o')))

    def test_outputs_are_reproducible_files(self):
        root = self.repo()
        o1, o2 = os.path.join(self.tmp, 'o1'), os.path.join(self.tmp, 'o2')
        quiet(S.main, ['--repo', root, '--out', o1])
        quiet(S.main, ['--repo', root, '--out', o2, '--permute-seed', '7'])
        for n in ('SD05_FREEZE.json', 'registry.json', 'SD05_FREEZE.csv'):
            self.assertEqual(C.sha256_file(os.path.join(o1, n)), C.sha256_file(os.path.join(o2, n)), n)
        with open(os.path.join(o1, 'SD05_FREEZE.json')) as f:
            self.assertNotIn(self.tmp, f.read())


class Risk(Base):
    def test_continuous_marked_dd_is_chained_and_cumulative(self):
        view = S.chain_view(self.files[f'{FX.SD04}/results/chronology/chains.json.gz']['chains'][0]['legacy'], self.rules['limits'])
        c = R.continuous(view, self.rules['limits'])
        md = [x['markedDd'] for x in c['cumulative']]
        self.assertEqual(md, sorted(md))
        self.assertEqual(c['markedDd'], view['markedDd'])
        self.assertIsNone(c['cumulative'][0]['bankedDdLiq'])  # never inferred from per-slice maxima
        self.assertEqual(c['cumulative'][-1]['bankedDdLiq'], view['continuousBankedDdLiq'])

    def test_flat_banked_unavailable(self):
        root = self.repo()
        out = os.path.join(self.tmp, 'o')
        quiet(S.main, ['--repo', root, '--out', out])
        rc, _, err = quiet(R.main, ['--repo', root, '--freeze', out, '--out', out])
        self.assertEqual(rc, 0, err)
        d = C.read_json(os.path.join(out, 'continuous-risk-exposure.json'))
        flats = [r['flat'] for r in d['allCompleteChains']['rows'].values() if 'flat' in r]
        self.assertTrue(flats and all(f['bankedDdLiq'] is None and f['allThreeCaps'] is None for f in flats))
        self.assertEqual(d['allCompleteChains']['diagnostic']['observed'], 21000.0)

    def test_tampered_chain_net_refused(self):
        def mut(files, rules):
            ch = files[f'{FX.SD04}/results/chronology/chains.json.gz']['chains'][0]
            ch['legacy']['net'] += 100
            rk = {r['subset']: r for r in files[f'{FX.SD04}/analysis/rankings.json']['ranking']}
            rk[ch['subset']]['chain']['legacy']['net'] = ch['legacy']['net']
        root = self.repo(mut)
        out = os.path.join(self.tmp, 'o')
        quiet(S.main, ['--repo', root, '--out', out])
        rc, _, err = quiet(R.main, ['--repo', root, '--freeze', out, '--out', out])
        self.assertEqual(rc, 4)
        self.assertIn('recomputed chain', err)

    def test_diagnostic_mismatch_refused(self):
        def mut(files, rules):
            rules['continuousRisk']['diagnostic']['continuousBankedDdLiq'] = 21002
        root = self.repo(mut)
        out = os.path.join(self.tmp, 'o')
        quiet(S.main, ['--repo', root, '--out', out])
        rc, _, err = quiet(R.main, ['--repo', root, '--freeze', out, '--out', out])
        self.assertEqual(rc, 4)

    def test_usd(self):
        self.assertEqual(C.usd(-8107.4, 0), '−$8,107')
        self.assertEqual(C.usd(1234.5), '$1,234.50')
        self.assertEqual(C.usd(-0.001), '$0.00')
        self.assertEqual(C.usd(None), 'unavailable')


class Verifier(Base):
    def pipeline(self, root):
        out = os.path.join(self.tmp, 'out-' + os.path.basename(root))
        self.assertEqual(quiet(S.main, ['--repo', root, '--out', out])[0], 0)
        self.assertEqual(quiet(R.main, ['--repo', root, '--freeze', out, '--out', out])[0], 0)
        return out

    def verify(self, root, out, expect='rules'):
        return quiet(V.main, ['--repo', root, '--freeze', out, '--risk', out, '--out', os.path.join(out, 'v.json'), '--expect', expect])

    def test_passes_on_fixture(self):
        root = self.repo()
        out = self.pipeline(root)
        rc, so, err = self.verify(root, out)
        self.assertEqual(rc, 0, err)
        with open(os.path.join(out, 'v.json')) as f:
            self.assertEqual(json.load(f)['failed'], 0)

    def test_production_constants_refuse_fixture(self):
        root = self.repo()
        out = self.pipeline(root)
        rc, _, err = self.verify(root, out, 'production')
        self.assertEqual(rc, 1)
        self.assertIn('rules-constant-universe', err)

    def test_detects_substituted_set(self):
        root = self.repo()
        out = self.pipeline(root)
        p = os.path.join(out, 'SD05_FREEZE.json')
        d = C.read_json(p)
        d['freeze'][-1]['set'] = 'BB+DD+EE'
        body = {k: v for k, v in d.items() if k != 'contentSha256'}
        d['contentSha256'] = C.content_hash(body)  # a consistent hash: the reconstruction must still catch it
        C.write_json(p, d)
        rc, _, err = self.verify(root, out)
        self.assertEqual(rc, 1)
        self.assertIn('freeze-equals-reconstruction', err)

    def test_detects_hash_tamper(self):
        root = self.repo()
        out = self.pipeline(root)
        p = os.path.join(out, 'registry.json')
        d = C.read_json(p)
        d['rows'][0]['exclusionReason'] = 'edited'
        C.write_json(p, d)
        rc, _, err = self.verify(root, out)
        self.assertEqual(rc, 1)
        self.assertIn('registry-hash', err)

    def test_detects_raw_file_not_matching_sealed_checksum(self):
        root = self.repo()
        out = self.pipeline(root)
        p = os.path.join(root, FX.SD04, 'results', 'C24', 'A', 'AA.json.gz')
        d = C.read_json(p)
        d['census']['rows'][0][2] += 1
        with open(p, 'wb') as f:
            f.write(gzip.compress(json.dumps(d).encode(), mtime=0))
        rc, _, err = self.verify(root, out)
        self.assertEqual(rc, 1)
        self.assertIn('raw-files-match-sealed-checksums', err)

    def test_independent_code(self):
        with open(V.__file__) as f:
            src = f.read()
        self.assertNotIn('sd05common', src)
        self.assertNotIn('sd05_select', src)



class StageDriver(Base):
    def make_zip(self, extra=None, tamper=None):
        top = os.path.join(self.tmp, 'z', CS.ZIP_TOP)
        os.makedirs(os.path.join(top, 'a'))
        files = {'a/x.txt': b'x\n', 'IDENTITY.txt': b'id\n'}
        for rel, b in files.items():
            with open(os.path.join(top, rel), 'wb') as f:
                f.write(b)
        rows = sorted((rel, len(b), C.sha256_bytes(b)) for rel, b in files.items())
        man = 'path\tbytes\tsha256\n' + ''.join(f'{r}\t{n}\t{h}\n' for r, n, h in rows)
        zp = os.path.join(self.tmp, 'h.zip')
        with zipfile.ZipFile(zp, 'w') as z:
            for rel, b in files.items():
                z.writestr(f'{CS.ZIP_TOP}/{rel}', tamper(rel, b) if tamper else b)
            z.writestr(f'{CS.ZIP_TOP}/MANIFEST.tsv', man)
            z.writestr(f'{CS.ZIP_TOP}/SHA256SUMS', ''.join(f'{h}  {r}\n' for r, _n, h in rows))
            for rel, b in (extra or {}).items():
                z.writestr(f'{CS.ZIP_TOP}/{rel}', b)
        return zp

    def test_zip_verifies_and_rejects_unlisted_or_altered_members(self):
        self.assertTrue(CS.verify_zip_tree(self.make_zip())[0])
        shutil.rmtree(os.path.join(self.tmp, 'z'))
        ok, why = CS.verify_zip_tree(self.make_zip(extra={'stray.txt': b's'}))
        self.assertFalse(ok, why)
        shutil.rmtree(os.path.join(self.tmp, 'z'))
        ok, why = CS.verify_zip_tree(self.make_zip(tamper=lambda rel, b: b + b'!' if rel == 'a/x.txt' else b))
        self.assertFalse(ok, why)

    def test_rehearsal_hold_refused_in_production(self):
        class A:
            expect = 'production'
        os.environ['SD05_REHEARSAL_DELAY'] = 'x=0'
        try:
            with self.assertRaises(CS.Stop) as cm:
                CS.pause_point('x', A())
            self.assertEqual(cm.exception.kind, 'integrity')
            A.expect = 'rules'
            CS.pause_point('x', A())  # a rehearsal hold of 0 s passes
        finally:
            del os.environ['SD05_REHEARSAL_DELAY']

    def git_repo(self):
        repo = os.path.join(self.tmp, 'repo')
        FX.write_repo(repo)
        for cmd in (['init', '-q', '-b', CS.BRANCH], ['config', 'user.name', 't'], ['config', 'user.email', 't@invalid.example'],
                    ['add', '-A'], ['commit', '-q', '-m', 'fixture']):
            subprocess.run(['git', '-C', repo, *cmd], check=True, capture_output=True)
        return repo

    def test_commit_refuses_foreign_staged_changes(self):
        repo = self.git_repo()
        with open(os.path.join(repo, 'unrelated.txt'), 'w') as f:
            f.write('owner work\n')
        subprocess.run(['git', '-C', repo, 'add', 'unrelated.txt'], check=True)

        class A:
            pass
        A.repo = repo
        with self.assertRaises(CS.Stop) as cm:
            CS.st_commit(A, CS.Milestones('commit', 2))
        self.assertIn('foreign staged changes', cm.exception.why)
        self.assertEqual(subprocess.run(['git', '-C', repo, 'rev-list', '--count', 'HEAD'], capture_output=True, text=True).stdout.strip(), '1')

    def test_seal_set_excludes_bundle_and_self_records(self):
        repo = self.git_repo()
        for rel in (f'{CS.BUNDLE}/x.zip', f'{CS.RESULTS}/seals.jsonl', f'{CS.RESULTS}/storage.json', f'{CS.RESULTS}/a.json'):
            os.makedirs(os.path.dirname(os.path.join(repo, rel)), exist_ok=True)
            with open(os.path.join(repo, rel), 'w') as f:
                f.write('{}\n')
        got = CS.sealed_set(repo)
        self.assertIn('results/a.json', got)
        self.assertIn('PROTOCOL.md', got)
        self.assertFalse([g for g in got if g.startswith('bundle/') or g in ('results/seals.jsonl', 'results/storage.json')], got)

    def test_boundary_accepts_sd04_inputs_only(self):
        repo = self.git_repo()

        class A:
            pass
        A.repo = repo
        quiet(CS.st_boundary, A, CS.Milestones('boundary', 1))
        rules = C.read_json(os.path.join(repo, CS.STUDY, 'RULES.json'))
        rules['inputs'][0]['file'] = 'data/DE/minute.csv'
        rb = (json.dumps(rules, sort_keys=True, indent=1) + '\n').encode()
        with open(os.path.join(repo, CS.STUDY, 'RULES.json'), 'wb') as f:
            f.write(rb)
        rec = C.read_json(os.path.join(repo, C.FREEZE_RECORD))
        rec['rules']['sha256'] = C.sha256_bytes(rb)
        with open(os.path.join(repo, C.FREEZE_RECORD), 'w') as f:
            json.dump(rec, f)
        with self.assertRaises(CS.Stop) as cm:
            CS.st_boundary(A, CS.Milestones('boundary', 1))
        self.assertEqual(cm.exception.kind, 'boundary')

if __name__ == '__main__':
    unittest.main()
