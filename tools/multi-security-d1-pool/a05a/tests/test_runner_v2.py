"""Runner v2 crash safety and accounting (brief 2026-12-19 §3.1, §3.2) on disposable roots: the real runner as a child
process, the synthetic backend, the campaign tool's own Budget ledger in a temporary directory, SIGKILL at every
named crash boundary. Each interrupted run is resumed and compared with an uninterrupted control: identical results
and sealed selections, every try closed exactly once, abandoned tries charged in full (no free retries), no
fabricated success, no double billing.

  python3 -I -B -m unittest discover -s tools/multi-security-d1-pool/a05a/tests -p 'test_runner_v2.py'
"""
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
A05A = os.path.dirname(HERE)
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import runner_v2 as R  # noqa: E402
import runner_v2_regressions as RR  # noqa: E402

SCOPE = 'C19:SD05-01;C21:SD05-01'
JOBS = ['a05a-C19-SD05-01-seeded', 'a05a-C19-SD05-01-unseeded', 'a05a-C19-SD05-01-plain', 'a05a-C19-SD05-01-confirm',
        'a05a-C21-SD05-01-seeded', 'a05a-C21-SD05-01-unseeded', 'a05a-C21-SD05-01-plain', 'a05a-C21-SD05-01-confirm']
BOUNDARIES = ['after-intent', 'after-reserve', 'after-result-write', 'after-result-journal', 'after-settle',
              'after-settle-journal', 'after-final-result', 'after-complete-write', 'after-complete-journal',
              'before-checkpoint', 'after-checkpoint']
SEAL_BOUNDARIES = ['after-selection-write', 'after-seal-append']
TMP = os.environ.get('A05A_TMP')


def run(td, attempt=1, crash=None, inject=(), caps=None, ap=None, scope=SCOPE, expect=None, env_extra=None):
    env = dict(os.environ, A05A_TEST_LEDGER=os.path.join(td, 'ledger'), MT_ATTEMPT=str(attempt), **(env_extra or {}))
    env.pop(R.CRASH_ENV, None)
    if crash:
        env[R.CRASH_ENV] = crash
    if caps:
        env['A05A_TEST_LEDGER_CAPS'] = json.dumps(caps)
    if expect is not None:
        env['MT_CHECKPOINT_EXPECT_DONE'] = str(expect)
    if ap is None:
        ap = RR.approval(td, R.sha_file(R.MATRIX_FILE), scope)
    cmd = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), 'run', '--results', os.path.join(td, 'res'),
           '--approval', ap, '--scope', scope]
    for x in inject:
        cmd += ['--inject', x]
    return subprocess.run(cmd, env=env, capture_output=True, text=True)


def state(td, scope=SCOPE):
    plan = R.plan_of(R.MATRIX_FILE, scope)
    rec = R.Records(os.path.join(td, 'res'))
    led = R.DirectLedger(os.path.join(td, 'ledger'))
    ents = rec.journal.read()
    view = led.entries()
    with open(os.path.join(td, 'approval.json')) as f:
        ap = json.load(f)
    return plan, rec, led, ents, view, ap


def charged(view):
    tot = {u: 0 for u in R.UNITS}
    for e in view:
        if e['kind'] in ('settle', 'reconcile'):
            for u in R.UNITS:
                tot[u] += e['charged'][u]
    return tot


def results_of(td, scope=SCOPE):
    plan, rec, *_ = state(td, scope)
    out = {}
    for j in plan['jobs']:
        p = os.path.join(rec.job_dir(j), 'result.json')
        out[j['job']] = R.sha_file(p) if os.path.exists(p) else None
    for c in ('C19', 'C21'):
        p = rec.selection_path(c)
        out[c] = R.sha_file(p) if os.path.exists(p) else None
    return out


class V2(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = tempfile.mkdtemp(prefix='a05a-rv2-', dir=TMP)
        cls.control = os.path.join(cls.base, 'control')
        cp = run(cls.control)
        assert cp.returncode == 0, cp.stderr[-2000:]
        cls.ref = results_of(cls.control)
        cls.ref_charge = charged(state(cls.control)[4])

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.base, ignore_errors=True)

    def td(self, name):
        d = os.path.join(self.base, name)
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
        return d

    def final_ok(self, td):
        plan, rec, led, ents, view, ap = state(td)
        P = R.verify_all(rec, plan, ents, view, 'final', None, ap)
        self.assertEqual(P, [], P[:4])
        # every try closed exactly once; at most one success per job; no success without its completion
        res, closes = R.ledger_view(view)
        for rid in res:
            self.assertEqual(len(closes.get(rid, [])), 1, rid)
        succ = [c for cl in closes.values() for c in cl if R.parse_success(c.get('outcome'))]
        self.assertEqual(sorted(R.LABEL_RE.match(c['job']).group(1) for c in succ), sorted(JOBS))
        return view

    # ------------------------------------------------------------------------------------------- determinism
    def test_control_is_deterministic(self):
        td = self.td('control2')
        self.assertEqual(run(td).returncode, 0)
        self.assertEqual(results_of(td), self.ref)
        self.assertEqual(charged(state(td)[4]), self.ref_charge)
        self.final_ok(td)

    # ------------------------------------------------------------------------------------- every crash point
    def crash_and_resume(self, name, crash, reconcile_first=False):
        td = self.td(name)
        cp = run(td, 1, crash)
        self.assertEqual(cp.returncode, -signal.SIGKILL, cp.stderr[-800:])
        if reconcile_first:  # the supervisor charges every open reservation of a dead owner before the restart
            R.DirectLedger(os.path.join(td, 'ledger')).b.reconcile(lambda owner: False)
        cp = run(td, 2)
        self.assertEqual(cp.returncode, 0, cp.stderr[-1500:])
        self.assertEqual(results_of(td), self.ref, 'the resumed run differs from the uninterrupted control')
        return td, self.final_ok(td)

    def extra_full(self, view):
        """Charges beyond the control: abandoned tries, each its full reservation."""
        res, closes = R.ledger_view(view)
        extra = {u: 0 for u in R.UNITS}
        for rid, cl in closes.items():
            if not R.parse_success(cl[0].get('outcome')):
                self.assertEqual(cl[0]['charged'], res[rid]['amounts'], 'an abandoned try is charged in full')
                for u in R.UNITS:
                    extra[u] += cl[0]['charged'][u]
        return extra

    def test_crash_boundaries_search_and_confirmation(self):
        # expected abandoned (charged-in-full) tries per boundary when the runner recovers by itself
        abandoned = {'after-intent': 0, 'after-reserve': 1, 'after-result-write': 1, 'after-result-journal': 0,
                     'after-settle': 0, 'after-settle-journal': 0, 'after-final-result': 0, 'after-complete-write': 0,
                     'after-complete-journal': 0, 'before-checkpoint': 0, 'after-checkpoint': 0}
        for job in ('a05a-C19-SD05-01-unseeded', 'a05a-C21-SD05-01-confirm'):
            for b in BOUNDARIES:
                with self.subTest(job=job, boundary=b):
                    td, view = self.crash_and_resume(f'{b}-{job[-12:]}', f'{b}:{job}:1')
                    extra = self.extra_full(view)
                    n = sum(1 for cl in R.ledger_view(view)[1].values() if not R.parse_success(cl[0].get('outcome')))
                    self.assertEqual(n, abandoned[b], f'{b}: abandoned tries')
                    self.assertEqual({u: charged(view)[u] - extra[u] for u in R.UNITS}, self.ref_charge,
                                     f'{b}: the successful charges must equal the control exactly (no double billing)')

    def test_crash_with_supervisor_reconcile_first(self):
        # the reservation of the crashed try is reconciled (charged in full, outcome interrupted) before the restart:
        # a reconciled charge never certifies the journaled result: the job reruns and must reproduce it
        for b, n in (('after-reserve', 1), ('after-result-journal', 1), ('after-settle', 0)):
            with self.subTest(boundary=b):
                td, view = self.crash_and_resume(f'rec-{b}', f'{b}:a05a-C19-SD05-01-plain:1', reconcile_first=True)
                kinds = [cl[0]['kind'] for cl in R.ledger_view(view)[1].values()
                         if not R.parse_success(cl[0].get('outcome'))]
                self.assertEqual(len(kinds), n)
                if n:
                    self.assertEqual(kinds, ['reconcile'])

    def test_seal_boundaries(self):
        for b in SEAL_BOUNDARIES:
            with self.subTest(boundary=b):
                td, view = self.crash_and_resume(f'seal-{b}', f'{b}:C19')
                self.assertEqual(self.extra_full(view), {u: 0 for u in R.UNITS})

    def test_double_crash_and_expected_count(self):
        td = self.td('double')
        self.assertEqual(run(td, 1, 'after-result-journal:a05a-C19-SD05-01-confirm:1').returncode, -9)
        self.assertEqual(run(td, 2, 'after-reserve:a05a-C21-SD05-01-seeded:2').returncode, -9)
        done = len(state(td)[1].load_checkpoint(state(td)[0]['planSha256'])['done'])
        cp = run(td, 3, expect=done)
        self.assertEqual(cp.returncode, 0, cp.stderr[-800:])
        self.assertEqual(results_of(td), self.ref)
        self.final_ok(td)

    # --------------------------------------------------------------------------------- worker and usage faults
    def test_backend_worker_lost(self):
        td = self.td('worker-lost')
        cp = run(td, 1, inject=['1:a05a-C19-SD05-01-plain:kill-child'])
        self.assertEqual(cp.returncode, -signal.SIGKILL)
        self.assertEqual(run(td, 2).returncode, 0)
        view = self.final_ok(td)
        self.assertEqual(results_of(td), self.ref)
        res, closes = R.ledger_view(view)
        failed = [cl[0] for cl in closes.values() if not R.parse_success(cl[0]['outcome'])]
        self.assertEqual([f['outcome'] for f in failed], ['failed;exit=-9'])

    def test_usage_faults_fail_closed_and_charge(self):
        # amended 2026-12-20 (review 2 §3B): the outcome names the fault and keeps the uncertainty visible; a VALID report
        # above the reservation (overrun) is charged as reported, recorded as an incident and stops the run (exit 3)
        want = {'missing-usage': ('failed;usage-missing;uncertain', R.EXIT['accounting']),
                'malformed-usage': ('failed;usage-invalid;uncertain', R.EXIT['accounting']),
                'overrun': ('failed;over-limit', R.EXIT['stop']),
                'one-unit': ('failed;usage-invalid;uncertain', R.EXIT['accounting'])}
        for mode in ('missing-usage', 'malformed-usage', 'overrun', 'one-unit'):
            with self.subTest(mode=mode):
                td = self.td('usage-' + mode)
                cp = run(td, 1, inject=[f'1:a05a-C19-SD05-01-seeded:{mode}'])
                self.assertEqual(cp.returncode, want[mode][1], cp.stderr[-500:])
                plan, rec, led, ents, view, ap = state(td)
                cl = R.ledger_view(view)[1]
                self.assertEqual(len(cl), 1)
                c = list(cl.values())[0][0]
                self.assertEqual(c['outcome'], want[mode][0])
                res = R.ledger_view(view)[0][c['id']]
                self.assertTrue(all(c['charged'][u] >= res['amounts'][u] for u in R.UNITS), 'never below the reservation')
                if mode == 'overrun':
                    self.assertEqual(c['charged']['requestedEvaluations'], 10 ** 9, 'charged as reported')
                    with open(os.path.join(td, 'res', 'incidents.jsonl')) as f:
                        self.assertIn('over-limit', f.read())
                self.assertEqual(R.verify_all(rec, plan, ents, view, 'resume', None, ap), [])
                if mode == 'overrun':
                    # the charge exhausted the approval: a second invocation is refused before any reservation
                    n = len(R.DirectLedger(os.path.join(td, 'ledger')).entries())
                    cp2 = run(td, 2)
                    self.assertEqual(cp2.returncode, R.EXIT['stop'], cp2.stderr[-500:])
                    self.assertIn('approval cap', cp2.stderr)
                    self.assertEqual(len(R.DirectLedger(os.path.join(td, 'ledger')).entries()), n)
                    continue
                self.assertEqual(run(td, 2).returncode, 0)
                self.final_ok(td)

    def test_nondeterministic_rerun_refused(self):
        td = self.td('nondet')
        self.assertEqual(run(td, 1, 'after-result-journal:a05a-C19-SD05-01-seeded:1').returncode, -9)
        R.DirectLedger(os.path.join(td, 'ledger')).b.reconcile(lambda o: False)
        cp = run(td, 2, inject=['2:a05a-C19-SD05-01-seeded:nondeterministic'])
        self.assertEqual(cp.returncode, R.EXIT['integrity'], cp.stderr[-500:])
        self.assertIn('nondeterminism', cp.stderr)
        view = state(td)[4]
        outs = sorted(cl[0]['outcome'] for cl in R.ledger_view(view)[1].values())
        self.assertEqual(outs, ['failed;nondeterministic', 'interrupted'])

    # ---------------------------------------------------------------------------- holds, caps and owner gates
    def test_holds_survive_restart_and_bind_the_cap(self):
        # caps = exactly the control's reservations: a crashed try's reservation stays held across the restart and is
        # charged in full, so the rerun no longer fits: refused (exit 3), never a free retry
        ap = RR.approval(self.td('caps'), R.sha_file(R.MATRIX_FILE), SCOPE)
        plan = R.plan_of(R.MATRIX_FILE, SCOPE)
        with open(ap) as f:
            apd = json.load(f)
        caps = {u: sum(R.reservation_of(j, apd)[u] for j in plan['jobs']) for u in R.UNITS}
        td = os.path.dirname(ap)
        self.assertEqual(run(td, 1, 'after-reserve:a05a-C19-SD05-01-plain:1', caps=caps, ap=ap).returncode, -9)
        led = R.DirectLedger(os.path.join(td, 'ledger'), caps)
        self.assertEqual(len(R.ledger_view(led.entries())[0]) - len(R.ledger_view(led.entries())[1]), 1,
                         'the crashed try\'s hold survives the restart')
        cp = run(td, 2, caps=caps, ap=ap)
        self.assertEqual(cp.returncode, R.EXIT['stop'], cp.stderr[-600:])
        self.assertIn('budget refused', cp.stderr)
        plan, rec, led, ents, view, apd = state(td)
        self.assertEqual(R.verify_all(rec, plan, ents, view, 'resume', None, apd), [])

    def test_owner_gate_closes_the_ledger(self):
        td = self.td('gate')
        self.assertEqual(run(td, 1, 'after-checkpoint:a05a-C19-SD05-01-confirm:1').returncode, -9)
        led = R.DirectLedger(os.path.join(td, 'ledger'))
        v = led.b.gate_close()
        self.assertIn(v['verdict'], ('ok', 'blocked'))
        n = len(led.entries())
        cp = run(td, 2)
        self.assertEqual(cp.returncode, R.EXIT['stop'], cp.stderr[-600:])
        self.assertEqual(len(R.ledger_view(led.entries())[0]), len(R.ledger_view(state(td)[4])[0]))
        self.assertEqual(sum(1 for e in led.entries() if e['kind'] == 'reserve'),
                         sum(1 for e in led.entries()[:n] if e['kind'] == 'reserve'), 'no reservation after the gate')

    def test_scope_change_refused(self):
        td = self.td('scope')
        self.assertEqual(run(td, 1, 'after-checkpoint:a05a-C19-SD05-01-confirm:1').returncode, -9)
        ap = os.path.join(td, 'approval.json')
        cp = run(td, 2, ap=ap, scope='C19:SD05-01;C21:SD05-01,SD05-12')
        self.assertEqual(cp.returncode, R.EXIT['integrity'])
        self.assertIn('approved scope', cp.stderr)

    # ------------------------------------------------------------------------------------- integrity refusals
    def test_torn_journal_and_broken_chain_block(self):
        td = self.td('torn')
        self.assertEqual(run(td, 1, 'after-checkpoint:a05a-C19-SD05-01-seeded:1').returncode, -9)
        j = os.path.join(td, 'res', 'journal.jsonl')
        with open(j, 'a') as f:
            f.write('{"n": 99, "kind": "intent"')
        cp = run(td, 2)
        self.assertEqual(cp.returncode, R.EXIT['integrity'])
        self.assertIn('torn', cp.stderr)
        lines = open(j).read().splitlines(True)[:-1]
        e = json.loads(lines[1])
        e['reserved'] = {'requestedEvaluations': 1, 'gpuJobSeconds': 1}
        lines[1] = json.dumps(e) + '\n'
        with open(j, 'w') as f:
            f.writelines(lines)
        cp = run(td, 2)
        self.assertEqual(cp.returncode, R.EXIT['integrity'])
        self.assertIn('hash chain', cp.stderr)

    def test_prior_seal_verified_at_use(self):
        for how in ('mode', 'bytes'):
            with self.subTest(how=how):
                td = self.td('seal-use-' + how)
                self.assertEqual(run(td, 1, 'after-checkpoint:a05a-C19-SD05-01-confirm:1').returncode, -9)
                p = os.path.join(td, 'res', 'C19', 'selection.json')
                os.chmod(p, 0o644)
                if how == 'bytes':
                    with open(p, 'a') as f:
                        f.write(' ')
                cp = run(td, 2)
                self.assertIn(cp.returncode, (R.EXIT['accounting'], R.EXIT['integrity']))
                self.assertEqual(sum(1 for e in state(td)[3] if e['kind'] == 'intent' and 'C21' in e['job']), 0,
                                 'no C21 job may start on an unverified C19 seal')

    def test_official_backend_and_fault_injection_refused(self):
        td = self.td('official')
        ap = RR.approval(td, R.sha_file(R.MATRIX_FILE), SCOPE, fixture=False)
        env = dict(os.environ, A05A_TEST_LEDGER=os.path.join(td, 'ledger'))
        cmd = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), 'run', '--results',
               os.path.join(td, 'res'), '--approval', ap, '--scope', SCOPE, '--backend', 'official']
        cp = subprocess.run(cmd, env=env, capture_output=True, text=True)
        self.assertEqual(cp.returncode, R.EXIT['integrity'])
        self.assertIn('decision record', cp.stderr)
        self.assertIn('disabled by default', cp.stderr)
        self.assertFalse(os.path.exists(os.path.join(td, 'ledger', 'budget.jsonl')))

    def test_no_approval_and_fixture_rules(self):
        td = self.td('noapproval')
        cmd = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), 'run', '--results',
               os.path.join(td, 'res'), '--approval', os.path.join(td, 'none.json'), '--scope', SCOPE]
        cp = subprocess.run(cmd, env=dict(os.environ, A05A_TEST_LEDGER=os.path.join(td, 'ledger')),
                            capture_output=True, text=True)
        self.assertEqual(cp.returncode, R.EXIT['integrity'])
        self.assertIn('0 requested evaluations', cp.stderr)
        ap = RR.approval(td, R.sha_file(R.MATRIX_FILE), SCOPE,
                         limits={'requestedEvaluations': 1000, 'gpuJobSeconds': 10})
        cp = run(td, ap=ap)
        self.assertEqual(cp.returncode, R.EXIT['integrity'])
        self.assertIn('no silent reduction', cp.stderr)

    # ---------------------------------------------------------------------------------- the §5 diagnostic
    def test_supplement_leaves_the_pooled_result_unchanged(self):
        td = self.td('nosup')
        ap = RR.approval(td, R.sha_file(R.MATRIX_FILE), SCOPE, supplement=False)
        self.assertEqual(run(td, ap=ap).returncode, 0)
        plan, rec, *_ = state(td)
        prec = state(self.control)[1]
        for c in ('C19', 'C21'):
            with open(rec.selection_path(c)) as f:
                a = json.load(f)
            with open(prec.selection_path(c)) as f:
                b = json.load(f)
            self.assertEqual(R.pooled_part(a), R.pooled_part(b), f'{c}: the diagnostic changed the pooled result')
            self.assertFalse(a['supplement'])
            self.assertTrue(all('supplementary' in v for v in b['compositions'].values()))
        # the search results and seeds are identical with and without the diagnostic
        for j in plan['jobs']:
            if j['kind'] == 'search':
                self.assertEqual(results_of(td)[j['job']], self.ref[j['job']])



class ExpectedCountFreshStart(unittest.TestCase):
    """The supervisor passes MT_CHECKPOINT_EXPECT_DONE on every launch, including the first (0): a fresh start with no
    checkpoint must run; a recorded count above the checkpoint must refuse (lost tail). Found by e2e_v2.py t1."""

    def test_fresh_start_with_expected_zero_runs_and_lost_tail_refused(self):
        td = tempfile.mkdtemp(prefix='a05a-expect-', dir=TMP)
        try:
            cp = run(td, expect=0)
            self.assertEqual(cp.returncode, 0, cp.stdout[-600:] + cp.stderr[-600:])
            cp = run(td, 2, expect=10 ** 6)
            self.assertEqual(cp.returncode, R.EXIT['accounting'], cp.stdout[-600:] + cp.stderr[-600:])
            self.assertIn('a lost checkpoint tail is never resumed', cp.stdout + cp.stderr)
        finally:
            shutil.rmtree(td, ignore_errors=True)


class CampaignCheckpointPointer(unittest.TestCase):
    """The supervisor resumes a continue-stage only if MT_CHECKPOINT_DIR holds something after reported progress: the
    runner writes runner-checkpoint.ref.json there (ported from runner v1; found missing by e2e_v2.py t2), the verifier
    and the next run check it, and a pointer naming another root or plan fails closed."""

    def test_pointer_written_checked_and_tamper_refused(self):
        td = tempfile.mkdtemp(prefix='a05a-ptr-', dir=TMP)
        try:
            ck = os.path.join(td, 'campaign-ckpt')
            cp = run(td, crash='after-complete-journal:a05a-C19-SD05-01-unseeded:1', env_extra={'MT_CHECKPOINT_DIR': ck})
            self.assertNotEqual(cp.returncode, 0)
            p = os.path.join(ck, 'runner-checkpoint.ref.json')
            self.assertTrue(os.path.exists(p), 'the pointer exists after the first verified recovery')
            with open(p) as f:
                ref = json.load(f)
            self.assertEqual(ref['results'], os.path.abspath(os.path.join(td, 'res')))
            cp = run(td, 2, env_extra={'MT_CHECKPOINT_DIR': ck})
            self.assertEqual(cp.returncode, 0, cp.stdout[-600:] + cp.stderr[-600:])
            ref['planSha256'] = '0' * 64
            with open(p, 'w') as f:
                json.dump(ref, f)
            cp = run(td, 3, env_extra={'MT_CHECKPOINT_DIR': ck})
            self.assertEqual(cp.returncode, R.EXIT['integrity'], cp.stdout[-600:] + cp.stderr[-600:])
            self.assertIn('checkpoint pointer', cp.stdout + cp.stderr)
        finally:
            shutil.rmtree(td, ignore_errors=True)


class OfficialChildCommand(unittest.TestCase):
    """The official child is exactly `npm run msd1-a05a -- job …` (officialRunner.ts first, official purpose, repo cwd);
    a fixture child never runs through the official wrapper."""

    def test_official_child_equals_the_npm_script(self):
        with open(os.path.join(R.REPO, 'package.json')) as f:
            script = json.load(f)['scripts']['msd1-a05a'].split()
        argv = R.backend_command('official', 'S', 'O', 'U', 'normal')
        rel = [os.path.relpath(x, R.REPO) if os.path.isabs(x) and x.startswith(R.REPO) else x for x in argv[1:]]
        self.assertEqual(rel[:len(script) - 1], script[1:])
        self.assertEqual(rel[len(script) - 1:], ['job', '--backend', 'official', '--spec', 'S', '--out', 'O',
                                                 '--usage', 'U'])
        self.assertEqual(R.backend_env('official')['GPU_POLICY_PURPOSE'], 'official-optimization')

    def test_fixture_child_is_not_wrapped(self):
        argv = R.backend_command('ts-fixture', 'S', 'O', 'U', 'normal')
        self.assertFalse(any('officialRunner' in x for x in argv))
        self.assertIn('--no-maglev', argv)
        self.assertEqual(argv[-8:-6], ['--backend', 'fixture'])


if __name__ == '__main__':
    unittest.main()
