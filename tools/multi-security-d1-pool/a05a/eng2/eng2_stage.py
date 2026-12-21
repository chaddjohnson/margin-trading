#!/usr/bin/env python3
"""MSD1-A05A offline engineering continuation handoff campaign stages (zero-budget manifest `msd1-a05a-eng-ready2-h1`;
terminal Gate A05A-ENG-READY-2; brief 2026-12-20 §6). No market data, no strategy evaluation of real data, no GPU work:
the offline suites run on synthetic fixtures and mocks only; every stage reports usage 0 / 0. Adapted from
../eng_stage.py (the 19 Dec handoff, preserved unchanged).

  verify     re-verify every deliverable: recursive pins (PINS.v3, PILOT_SPEC.v3, EA_PROPOSAL.v2, DECISIONS.v3), byte
             regenerations (plan, pilot v3 + forecast v3, EA proposal v2, the matrix twin), the final-diff parity branch
             against main's merge-base and b05367f0, self-tests, every offline suite (A05A Python and TypeScript, policy,
             tsc, campaign incl. HG-2, storage), the frozen review regressions (review 1 via adapter_v3, review 2), the
             miniature EA, verify-acceptance, the recorded host tests (pass 2 PASS, no unit left), the production
             watchdog identity, the HG-2 candidate NOT installed, no EA authority or usable approval, no market-data
             path, a zero ledger
  checksums  engineering2/CHECKSUMS.sha256 over engineering2, the A05A tools, the A05A TypeScript and the campaign tool
  commit     commit only the task paths on the worktree branch (no duplicate commit on a retry)
  push       fast-forward push of the worktree branch onto origin/research/multi-security-d1-pool (never forced),
             verified by ls-remote; network failures → transient (75)
  package    the uniquely named partial handoff ZIP from the pushed commit, verified on fresh extraction, with an
             offline reproduction (regenerations, pins, the A05A Python and TypeScript suites, storage and campaign
             suites)

  python3 -I -B tools/multi-security-d1-pool/a05a/eng2/eng2_stage.py STAGE --repo REPO
Exit codes: 0 success · 3 protocol stop (push rejected) · 4 integrity · 75 transient (network) · 77 resource.
"""
import argparse
import datetime
import gzip
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import zipfile

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STUDY = 'research/multi-security-d1-pool/assignment05a'
ENG = f'{STUDY}/engineering2'
ENG1 = f'{STUDY}/engineering'
BUNDLE = f'{STUDY}/bundle'
BRANCH = 'work/msd1-a05a-eng2'
REMOTE_BRANCH = 'research/multi-security-d1-pool'
ZIP_NAME = 'multi-security-d1-pool-a05a-engineering-partial-handoff-2.zip'  # policy §16: second partial handoff
ZIP_TOP = 'multi-security-d1-pool-a05a-engineering-partial-handoff-2'
TOOLS = 'tools/multi-security-d1-pool/a05a'
TS = 'src/multi-security-d1-pool-a05a'
COMMIT_PATHS = [STUDY, TOOLS, TS, 'tools/campaign',
                'research/multi-security-d1-pool/RESEARCH_RECOVERY.md', 'research/multi-security-d1-pool/ROADMAP.md',
                'docs/research/ROADMAP.md']
# brief §6: sufficient source and the applicable policy documents for independent offline checks. The review of the
# first partial handoff found docs/research/ROADMAP.md listed as changed but absent, and could not start the TypeScript
# and integration suites without the rest of src/. config/market-events (vendor corporate-action documents) stays out.
PACKAGE_PATHS = [STUDY, TOOLS, 'src', 'tools/campaign', 'tools/storage', 'tools/gpu-backend', 'config', 'package.json',
                 'package-lock.json', 'tsconfig.json', '.node-version', 'CLAUDE.md', 'docs/claude/context-recovery.md',
                 'docs/research/ROADMAP.md', 'docs/research/CAMPAIGN_OPERATIONS.md', 'docs/research/STORAGE_POLICY.md',
                 'docs/research/STUDY_PROTOCOL_TEMPLATE.md', 'docs/gpu', 'tools/campaign/README.md',
                 'research/multi-security-d1-pool/RESEARCH_RECOVERY.md', 'research/multi-security-d1-pool/ROADMAP.md',
                 'research/multi-security-d1-pool/security-discovery05/results/SD05_FREEZE.json',
                 'research/multi-security-d1-pool/security-discovery03/data/DOOR_PINS.json',
                 'config/gpu-backend/acceptance.json',
                 # found by the package dry run (2026-12-21): the A05A TypeScript tests import
                 # apps/strategy-lab/shared and runner/growth-params.ts; test_report needs tools/…/sd04/replay_core.ts;
                 # the seed importer verifies SD03/SD04 selections against their seals; test_ops01a reads the policy
                 # pointers in AGENTS.md and CONTRIBUTING.md (13 MiB of sealed selection records in all)
                 'AGENTS.md', 'CONTRIBUTING.md', 'apps/strategy-lab/shared', 'apps/strategy-lab/runner/growth-params.ts',
                 'tools/multi-security-d1-pool/sd04',
                 'research/multi-security-d1-pool/security-discovery03/results/seals.jsonl',
                 'research/multi-security-d1-pool/security-discovery03/results/selection',
                 'research/multi-security-d1-pool/security-discovery04/results/seals.jsonl',
                 *[f'research/multi-security-d1-pool/security-discovery04/results/{c}/selection.json'
                   for c in ('C19', 'C21', 'C23', 'C24')],
                 # pinned by assignment05a/STANDARD_ADOPTION.json: the extraction's recursive pin check needs them
                 # (campaign msd1-a05a-eng-ready package attempt 1 failed closed without the standard)
                 'docs/research/OPTIMIZATION_STANDARD.md', 'docs/research/optimization-standard.versions.json']
PACKAGE_EXCLUDE = ('config/market-events/',)
FORBIDDEN_SUFFIXES = ('.zst', '.sqlite', '.gb3ds', '.env', '.pyc', '.csv.gz')
FORBIDDEN_NAMES = ('data.csv',)
EXIT = {'protocol': 3, 'integrity': 4, 'transient': 75, 'resource': 77}
COMMIT_MARK = 'msd1 A05A offline continuation handoff (campaign {cid})'
TMP = os.path.expanduser('~/.cache/a05a-eng2-tmp')
WATCHDOG_SNAPSHOT = '6726b14b0120aa4c'


def tmpdir(prefix):
    os.makedirs(TMP, exist_ok=True)
    return tempfile.TemporaryDirectory(prefix=prefix, dir=TMP)


class Stop(Exception):
    def __init__(self, kind, why):
        super().__init__(why)
        self.kind, self.why = kind, why


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def rj(p):
    with open(p) as f:
        return json.load(f)


def wj(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(d, f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write('\n')
    os.replace(tmp, p)


def progress(done, total, stage):
    pf = os.environ.get('MT_PROGRESS_FILE')
    if pf:
        with open(pf, 'a') as f:
            f.write(json.dumps({'kind': 'progress', 'done': done, 'total': total, 'unit': 'steps', 'id': stage}) + '\n')


def usage_zero():
    pf = os.environ.get('MT_PROGRESS_FILE')
    if pf:
        with open(pf, 'a') as f:
            f.write(json.dumps({'kind': 'usage', 'amounts': {'requestedEvaluations': 0, 'gpuJobSeconds': 0}}) + '\n')


def git(repo, *a, check=True):
    r = subprocess.run(['git', '-C', repo, *a], capture_output=True, text=True)
    if check and r.returncode != 0:
        raise Stop('integrity', f'git {" ".join(a)}: {r.stderr.strip()[:300]}')
    return r.stdout.strip()


def clean_env(extra=None):
    e = {k: v for k, v in os.environ.items() if not k.startswith(('MT_', 'MSD1_A05A_', 'A05A_TEST'))}
    os.makedirs(TMP, exist_ok=True)
    e.update({'TMPDIR': TMP, 'A05A_TMP': TMP, 'GPU_POLICY_PURPOSE': 'parity-test'})
    e.update(extra or {})
    return e


def run(repo, argv, timeout=1800, env=None):
    return subprocess.run(argv, cwd=repo, capture_output=True, text=True, env=clean_env(env), timeout=timeout)


def py(repo, *argv, env=None, timeout=1800):
    return run(repo, [sys.executable, '-I', '-B', *argv], timeout=timeout, env=env)


def node():
    for p in (os.environ.get('A05A_NODE'), *[os.path.join(d, 'node') for d in os.environ.get('PATH', '').split(':')]):
        if p and os.path.isfile(p) and os.access(p, os.X_OK):
            return p
    raise Stop('integrity', 'node not found on PATH')


def unittest_counts(text):
    m = re.search(r'Ran (\d+) tests?', text)
    ok = bool(re.search(r'^OK\b', text, re.M))
    sk = re.search(r'skipped=(\d+)', text)
    return (int(m.group(1)) if m else 0), ok, (int(sk.group(1)) if sk else 0)


def node_counts(text):
    g = lambda k: int((re.search(rf'ℹ {k} (\d+)', text) or [0, 0])[1])  # noqa: E731
    return g('tests'), g('pass'), g('fail')


def base_commit(repo):
    # the continuation's start: origin/research/multi-security-d1-pool at the start (brief §2)
    return git(repo, 'rev-parse', 'a6ec9dd6c^{commit}')


def prep_commit(repo):
    return git(repo, 'rev-parse', 'b05367f0^{commit}')


MAIN_BASE = '5e13b61009f627b3417628791ed0ffca544b490e'  # main's merge-base with the study branch (parity, brief §3A)


# ------------------------------------------------------------------------------------------------------- verify

def st_verify(a):
    repo = a.repo
    out = {'schema': 'msd1-a05a-eng2-verify/1', 'checks': [], 'outputs': {}}

    def check(name, ok, detail=''):
        out['checks'].append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:600]})

    def keep(name, cp):
        out['outputs'][name] = {'exit': cp.returncode, 'tail': (cp.stdout + cp.stderr)[-1500:]}
        return cp

    def same(d, names, ref):
        return all(os.path.exists(os.path.join(d, n)) and sha(os.path.join(d, n)) == sha(os.path.join(repo, ref, n))
                   for n in names)

    total = 9
    br = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD')
    check('on the worktree branch', br == BRANCH, br)
    for c in (prep_commit(repo), base_commit(repo)):
        check(f'{c[:9]} is an ancestor of HEAD',
              subprocess.run(['git', '-C', repo, 'merge-base', '--is-ancestor', c, 'HEAD']).returncode == 0, c)
    # 1. recursive pins of every current record
    for f in (f'{ENG}/integrity/PINS.v3.json', f'{ENG}/pilot/PILOT_SPEC.v3.json',
              f'{ENG}/acceptance/EA_PROPOSAL.v2.json', f'{ENG}/DECISIONS.v3.json'):
        r = py(repo, f'{TOOLS}/pins.py', 'check', '--root', '.', f)
        stale = json.loads(r.stdout).get('stale') if r.stdout.strip().startswith('{') else None
        check(f'every nested pin of {os.path.basename(f)} is current (recursive)', stale == [],
              (stale or r.stderr)[:3] if stale else r.stderr[-300:])
    np_ = rj(os.path.join(repo, ENG, 'integrity/nested-pins.v3.json'))
    check('nested-pins.v3: every current record is current', np_.get('newAllCurrent') is True, np_.get('newAllCurrent'))
    progress(1, total, 'verify')
    # 2. regenerations byte for byte
    with tmpdir('a05a-eng2-regen-') as d:
        r = py(repo, f'{TOOLS}/plan.py', '--repo', repo, '--out', d)
        check('the deterministic plan regenerates byte for byte', r.returncode == 0 and
              same(d, ('plan.json', 'job-matrix.json'), f'{STUDY}/preparation/plan'), r.stderr[-300:])
        r = py(repo, f'{TOOLS}/eng2/pilot_spec_v3.py', '--out', os.path.join(d, 'p'))
        check('pilot v3, forecast v3, the prior fold and the templates regenerate byte for byte', r.returncode == 0 and
              same(os.path.join(d, 'p'), ('PILOT_SPEC.v3.json', 'FORECAST.v3.json', 'P5_PRIOR_FOLD.v3.json',
                                          'PILOT_RESULT_TEMPLATE.v3.json', 'PILOT_V3.md'), f'{ENG}/pilot'),
              (r.stdout + r.stderr)[-300:])
        r = py(repo, f'{TOOLS}/eng2/ea_proposal_v2.py', '--out', os.path.join(d, 'e'))
        check('EA proposal v2 and its template regenerate byte for byte', r.returncode == 0 and
              same(os.path.join(d, 'e'), ('EA_PROPOSAL.v2.json', 'EA_PROPOSAL.v2.md', 'EA_RESULT_TEMPLATE.v2.json'),
                   f'{ENG}/acceptance'), (r.stdout + r.stderr)[-300:])
        r = py(repo, f'{TOOLS}/eng2/matrix_json_v2.py', os.path.join(repo, ENG, 'MATRIX.md'), os.path.join(d, 'm.json'))
        check('MATRIX.json regenerates byte for byte from MATRIX.md', r.returncode == 0 and
              sha(os.path.join(d, 'm.json')) == sha(os.path.join(repo, ENG, 'MATRIX.json')), r.stderr[-300:])
        for base, name in ((MAIN_BASE, 'cumulative-main'), (prep_commit(repo), 'since-prep')):
            o = os.path.join(d, f'parity-{name}.json')
            r = py(repo, f'{TOOLS}/parity_v2.py', '--repo', repo, '--base', base, '--out', o)
            p = rj(o) if os.path.exists(o) else {}
            check(f'parity branch from the complete diff against {base[:9]}: neither §2 nor §2a', r.returncode == 0 and
                  p.get('branch') == 'neither §2 nor §2a' and not p.get('evaluationManifestHits') and
                  not p.get('enforcementHits'), {k: p.get(k) for k in ('branch', 'changedFiles')})
            if p:
                wj(os.path.join(repo, ENG, 'parity', f'PARITY_BRANCH.final.{name}.json'), p)
    progress(2, total, 'verify')
    # 3. self-tests
    with tmpdir('a05a-eng2-self-') as d:
        for name, argv in (('runner v2 self-test', [f'{TOOLS}/runner_v2.py', 'self-test']),
                           ('selection self-test', [f'{TOOLS}/selection.py']),
                           ('measure B self-test (3,000 random chains)', [f'{TOOLS}/measure_b.py', 'self-test',
                                                                         '--vectors', os.path.join(d, 'v.json')]),
                           ('risk reconstruction self-test', [f'{TOOLS}/risk_reconstruct.py', '--self-test', '--out',
                                                              os.path.join(d, 'risk')])):
            r = keep(name, py(repo, *argv))
            check(name, r.returncode == 0, (r.stdout + r.stderr)[-300:])
    progress(3, total, 'verify')
    # 4. offline suites
    r = keep('A05A Python suite', py(repo, '-m', 'unittest', 'discover', '-s', f'{TOOLS}/tests',
                                     env={'A05A_NODE': node()}, timeout=3600))
    n, ok, sk = unittest_counts(r.stderr)
    check('A05A Python suite: 112 tests OK', ok and n == 112 and sk == 0, f'ran {n}, skipped {sk}, ok {ok}')
    r = keep('campaign suite', py(repo, '-m', 'unittest', 'discover', '-s', 'tools/campaign/tests', timeout=3600))
    n, ok, sk = unittest_counts(r.stderr)
    check('campaign suite incl. HG-2 and the §3D race regressions: 264 tests OK (2 opt-in real-systemd skips)',
          ok and n == 264 and sk == 2, f'ran {n}, skipped {sk}, ok {ok}')
    r = keep('storage suites', py(repo, '-m', 'unittest', 'discover', '-s', 'tools/storage', '-p', 'test_*.py'))
    n, ok, sk = unittest_counts(r.stderr)
    check('storage helper suites: 40 tests OK', ok and n == 40, f'ran {n}, skipped {sk}, ok {ok}')
    ts_tests = sorted(os.path.join(TS, 'tests', f) for f in os.listdir(os.path.join(repo, TS, 'tests'))
                      if f.endswith('.test.ts'))
    flags = [node(), '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']
    r = keep('A05A TypeScript tests', run(repo, flags + ['--test', *ts_tests]))
    n, pas, fail = node_counts(r.stdout)
    check('A05A TypeScript tests: 50 pass, 0 fail', r.returncode == 0 and n == 50 and pas == 50 and fail == 0,
          f'tests {n} pass {pas} fail {fail}')
    r = keep('policy test', run(repo, flags + ['--test', 'src/gpu-backend/tests/policy.test.ts']))
    n, pas, fail = node_counts(r.stdout)
    check('GPU policy merge gate (policy.test.ts): 11 pass, 0 fail', r.returncode == 0 and pas == 11 and fail == 0,
          f'tests {n} pass {pas} fail {fail}')
    r = keep('tsc', run(repo, [node(), os.path.join(repo, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p',
                               'tsconfig.json'], timeout=1800))
    check('tsc --noEmit: 0 errors', r.returncode == 0, (r.stdout + r.stderr)[-300:])
    progress(5, total, 'verify')
    # 5. frozen regressions, the miniature EA, the acceptance record
    with tmpdir('a05a-eng2-regr-') as d:
        o = os.path.join(d, 'r1.json')
        keep('review 1 regressions (adapter_v3)', py(repo, f'{TOOLS}/regressions/review_regressions.py', '--adapter',
                                                     f'{TOOLS}/regressions/adapter_v3.py', '--root', '.', '--out', o))
        res = (rj(o) if os.path.exists(o) else {}).get('summary') or {}
        check('frozen review-1 regressions (adapter_v3, amendment T2): 39/39 PASS',
              res.get('scenarios') == 39 and res.get('pass') == 39 and res.get('fail') == 0, res)
        out['review1'] = res
        o = os.path.join(d, 'r2.json')
        keep('review 2 regressions', py(repo, f'{TOOLS}/eng2/review2_regressions.py', '--tree', repo, '--label', 'final',
                                        '--out', o, timeout=3600))
        r2 = rj(o) if os.path.exists(o) else {}
        check('frozen review-2 regressions (FREEZE.json, amendment T1): 43/43 PASS',
              r2.get('scenarios') == 43 and r2.get('pass') == 43 and r2.get('fail') == 0,
              {k: r2.get(k) for k in ('scenarios', 'pass', 'fail')})
        out['review2'] = {k: r2.get(k) for k in ('scenarios', 'pass', 'fail')}
        o = os.path.join(d, 'ea.json')
        keep('miniature EA', py(repo, f'{TOOLS}/eng2/ea_mini.py', '--work', os.path.join(d, 'ea'), '--out', o,
                                '--points', '150,250,200', timeout=3600))
        ea = (rj(o) if os.path.exists(o) else {})
        su = ea.get('summary') or {}
        check('miniature EA-0…EA-5 on fixtures: 48/48 PASS, simulated, actual spend 0',
              su.get('checks') == 48 and su.get('pass') == 48 and su.get('fail') == 0 and ea.get('simulated') is True
              and not any((ea.get('actualSpend') or {}).values()), su)
        out['eaMini'] = su
    r = keep('verify-acceptance', run(repo, ['bash', 'tools/gpu-backend/verify-acceptance.sh',
                                             '--expect-record-sha256',
                                             '76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87']))
    check('verify-acceptance.sh: the Phase 14 record VERIFIED against the out-of-band pin (binary check skipped: '
          'data-less worktree)', r.returncode == 0 and 'VERIFIED' in r.stdout, (r.stdout + r.stderr)[-300:])
    progress(6, total, 'verify')
    # 6. recorded host tests (brief §3D; hostguard/HOST_TESTS.md)
    ev = os.path.join(repo, ENG, 'hostguard/evidence')

    def mat(rel):
        f = os.path.join(ev, rel)
        return rj(f) if os.path.exists(f) else {}

    def txt(rel):
        f = os.path.join(ev, rel)
        return open(f).read() if os.path.exists(f) else ''
    cand = py(repo, '-c', 'import sys; sys.path.insert(0, sys.argv[1]); from campaignops import release; '
                          'print(release.digest())', os.path.join(repo, 'tools/campaign')).stdout.strip()
    p2 = mat('pass2-repaired/acceptance-matrix.json')
    sc2 = {x['id']: x for x in p2.get('scenarios') or []}
    bad = sorted(k for k, x in sc2.items() if x.get('result') != 'PASS')
    s08 = [c for c in (sc2.get('s08') or {}).get('checks') or [] if not c.get('ok')]
    check('host tests pass 2 (repaired candidate): 33 acceptance scenarios, only s08 failed, and only on the '
          'notification read race amended as T3', len(sc2) == 33 and bad == ['s08'] and len(s08) == 1 and
          s08[0]['check'].startswith('missing watchdog detected by the supervisor and notified') and
          p2.get('toolDigest') == cand, {'failed': bad, 's08': [c['check'][:60] for c in s08]})
    p2b = mat('pass2b-s08-after-T3/acceptance-matrix.json')
    sc2b = p2b.get('scenarios') or []
    check('host tests: s08 rerun alone after T3 on the same candidate PASS', len(sc2b) == 1 and
          sc2b[0].get('id') == 's08' and sc2b[0].get('result') == 'PASS' and p2b.get('toolDigest') == cand,
          [(x.get('id'), x.get('result')) for x in sc2b])
    rf1, hg = mat('pass2-repaired/rf1-matrix.json'), mat('pass2-repaired/hostguard-matrix.json')
    check('host tests pass 2: RF1 regression PASS and the HG-2 scenario (s32) PASS',
          (rf1.get('summary') or {}).get('result') == 'PASS' and (hg.get('summary') or {}).get('result') == 'PASS'
          and rf1.get('toolDigest') == cand == hg.get('toolDigest') and not rf1.get('unitsLeftAfterRun')
          and not hg.get('unitsLeftAfterRun'), {'rf1': rf1.get('summary'), 'hg2': hg.get('summary')})
    check('host tests pass 2: exits acc 1 (s08, T3), rf1 0, hg2 0; s08 rerun 0; no unit left',
          txt('pass2-repaired/exits.txt').split() == ['acc', '1', 'rf1', '0', 'hg2', '0'] and
          txt('pass2b-s08-after-T3/exits.txt').split() == ['acc', '0'] and
          all("units left []" in txt(f) for f in ('pass2-repaired/acceptance.console.output.txt',
                                                  'pass2-repaired/rf1.console.output.txt',
                                                  'pass2-repaired/hg2.console.output.txt',
                                                  'pass2b-s08-after-T3/acceptance.console.output.txt')),
          txt('pass2-repaired/exits.txt'))
    p1 = mat('pass1-unrepaired/acceptance-matrix.json')
    check('host tests pass 1 (unrepaired candidate) kept: s08 (W1) and s32 (HG-2 teardown) FAIL, the rest PASS',
          sorted(x['id'] for x in p1.get('scenarios') or [] if x.get('result') != 'PASS') == ['s08', 's32'],
          p1.get('toolDigest'))
    progress(7, total, 'verify')
    # 7. production state and authority
    unit = os.path.expanduser('~/.config/systemd/user/mt-campaign-watchdog.service')
    us = open(unit).read() if os.path.exists(unit) else ''
    check(f'the production watchdog still runs snapshot {WATCHDOG_SNAPSHOT}', f'/.tools/{WATCHDOG_SNAPSHOT}/' in us,
          [ln for ln in us.splitlines() if ln.startswith('ExecStart')])
    root = os.environ.get('MT_CAMPAIGN_ROOT') or os.path.expanduser('~/.local/state/margin-trading/campaigns')
    check('the repaired candidate tool snapshot (HG-2, F1, §3D race fixes) is NOT installed in the production root',
          len(cand) == 64 and cand[:16] != WATCHDOG_SNAPSHOT and not os.path.exists(os.path.join(root, '.tools',
                                                                                                cand[:16])), cand[:16])
    out['candidateToolDigest'] = cand
    names = []
    for d0 in (os.path.join(repo, ENG), os.path.join(repo, ENG1)):
        for dp, _dn, fns in os.walk(d0):
            names += [f for f in fns if re.search(r'AUTHORITY|DECISION_RECORD|APPROVAL(?!_TEMPLATE)', f)]
    check('no EA decision record, dispatch authority or usable approval exists; dispatch is not enabled',
          not names and os.environ.get('MSD1_A05A_DISPATCH') != 'enabled', names)
    srcs = ''
    for d0, ext in ((TOOLS, '.py'), (f'{TOOLS}/eng2', '.py'), (TS, '.ts')):
        for fn in sorted(os.listdir(os.path.join(repo, d0))):
            if fn.endswith(ext):
                srcs += open(os.path.join(repo, d0, fn)).read()
    hits = re.findall(r"['\"`](?:\./)?data/[A-Z]", srcs)
    check('no A05A tool or TypeScript file names a market-data path', not hits, hits[:3])
    tool = os.environ.get('MT_TOOL')
    if tool:
        cid = os.environ['MT_CAMPAIGN_ID']
        r = subprocess.run([sys.executable, '-I', '-B', tool, 'budget', 'show', cid], capture_output=True, text=True)
        check('this campaign\'s ledger shows zero spend', r.returncode == 0, r.stdout[-400:])
    progress(8, total, 'verify')
    out['verdict'] = 'PASS' if all(c['ok'] for c in out['checks']) else 'FAIL'
    out['head'] = git(repo, 'rev-parse', 'HEAD')
    out['at'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    out['spend'] = {'requestedEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0, 'marketDataReads': 0}
    wj(os.path.join(repo, ENG, 'verify', 'eng2-verify.json'), out)
    progress(total, total, 'verify')
    if out['verdict'] != 'PASS':
        raise Stop('integrity', 'verification failed: ' + '; '.join(c['check'] for c in out['checks'] if not c['ok']))


# ---------------------------------------------------------------------------------------------------- checksums

def st_checksums(a):
    repo = a.repo
    files = []
    for b in (ENG, TOOLS, TS, 'tools/campaign'):
        for dp, dn, fns in os.walk(os.path.join(repo, b)):
            dn[:] = sorted(x for x in dn if x != '__pycache__')
            for fn in sorted(fns):
                rel = os.path.relpath(os.path.join(dp, fn), repo)
                if rel.endswith('CHECKSUMS.sha256'):
                    continue
                if subprocess.run(['git', '-C', repo, 'check-ignore', '-q', rel]).returncode == 0:
                    continue
                files.append(rel)
    files.sort()
    with open(os.path.join(repo, ENG, 'CHECKSUMS.sha256'), 'w') as f:
        f.writelines(f'{sha(os.path.join(repo, r))}  {r}\n' for r in files)
    progress(1, 1, 'checksums')
    print(json.dumps({'files': len(files)}))


# ------------------------------------------------------------------------------------------------------- commit

def st_commit(a):
    repo = a.repo
    cid = os.environ.get('MT_CAMPAIGN_ID', 'manual')
    mark = COMMIT_MARK.format(cid=cid)
    if git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') != BRANCH:
        raise Stop('integrity', 'not on the worktree branch')
    inside = lambda s: any(s == c or s.startswith(c + '/') for c in COMMIT_PATHS)  # noqa: E731
    staged = git(repo, 'diff', '--cached', '--name-only')
    if staged and not all(inside(s) for s in staged.split('\n')):
        raise Stop('integrity', f'foreign staged changes: {staged[:300]}')
    git(repo, 'add', '--', *[c for c in COMMIT_PATHS if os.path.exists(os.path.join(repo, c))], f':(exclude){BUNDLE}')
    staged = git(repo, 'diff', '--cached', '--name-only')
    if any(s and (not inside(s) or s.startswith(BUNDLE + '/')) for s in staged.split('\n')):
        raise Stop('integrity', 'staged paths outside the task')
    progress(1, 2, 'commit')
    if not staged:
        if git(repo, 'log', '-1', '--format=%s').startswith(mark):
            commit = git(repo, 'rev-parse', 'HEAD')
        else:
            raise Stop('integrity', 'nothing to commit and HEAD is not this campaign\'s commit')
    else:
        v = rj(os.path.join(repo, ENG, 'verify', 'eng2-verify.json'))
        msg = (f'{mark}: verification {v["verdict"]} ({len(v["checks"])} checks), checksums\n\n'
               'Zero-budget handoff campaign of the A05A offline engineering continuation (0 requested evaluations, 0 '
               'GPU jobs, 0 GPU-job seconds; no market data, no real evaluation). Stops at Gate A05A-ENG-READY-2; EA, '
               'G3b, the full campaign, A05B onward and validation are not authorized.\n\n'
               'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n')
        r = subprocess.run(['git', '-C', repo, 'commit', '-q', '-F', '-'], input=msg, capture_output=True, text=True)
        if r.returncode != 0:
            raise Stop('integrity', f'git commit failed: {r.stderr.strip()[:300]}')
        commit = git(repo, 'rev-parse', 'HEAD')
    wj(os.path.join(repo, BUNDLE, 'eng2-source-commit.json'), {'commit': commit, 'branch': BRANCH,
                                                              'remoteBranch': REMOTE_BRANCH, 'campaign': cid})
    progress(2, 2, 'commit')
    print(json.dumps({'commit': commit}))


# --------------------------------------------------------------------------------------------------------- push

def ls_remote(repo):
    r = subprocess.run(['git', '-C', repo, 'ls-remote', 'origin', f'refs/heads/{REMOTE_BRANCH}'], capture_output=True,
                       text=True, timeout=120)
    return r.returncode, (r.stdout.split('\t') or [''])[0].strip()


def st_push(a):
    repo = a.repo
    if not os.environ.get('MT_TOOL'):
        raise Stop('integrity', 'push runs only inside the campaign')
    commit = rj(os.path.join(repo, BUNDLE, 'eng2-source-commit.json'))['commit']
    if git(repo, 'rev-parse', f'refs/heads/{BRANCH}') != commit:
        raise Stop('integrity', 'the branch moved after the commit stage')
    attempts = []
    for i, wait in enumerate((0, 10, 30, 60)):
        time.sleep(wait)
        rc0, remote = ls_remote(repo)
        if rc0 == 0 and remote == commit:
            attempts.append({'try': i + 1, 'result': 'already at the commit'})
            break
        if rc0 == 0 and remote and subprocess.run(['git', '-C', repo, 'merge-base', '--is-ancestor', remote,
                                                   commit]).returncode != 0:
            raise Stop('protocol', f'the remote branch is at {remote}, not an ancestor of {commit}: never forced')
        r = subprocess.run(['git', '-C', repo, 'push', 'origin', f'refs/heads/{BRANCH}:refs/heads/{REMOTE_BRANCH}'],
                           capture_output=True, text=True, timeout=300)
        attempts.append({'try': i + 1, 'exit': r.returncode, 'stderr': r.stderr.strip()[-300:]})
        if r.returncode == 0:
            break
        if re.search(r'rejected|non-fast-forward|protected', r.stderr):
            raise Stop('protocol', f'push rejected (never forced): {r.stderr.strip()[-300:]}')
    rc0, remote = ls_remote(repo)
    ok = rc0 == 0 and remote == commit
    wj(os.path.join(repo, BUNDLE, 'eng2-push-evidence.json'),
       {'schema': 'msd1-a05a-eng-push/1', 'localCommit': commit, 'localBranch': BRANCH,
        'remote': f'origin refs/heads/{REMOTE_BRANCH}', 'lsRemote': remote, 'verified': ok, 'forced': False,
        'attempts': attempts, 'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')})
    progress(1, 1, 'push')
    if not ok:
        raise Stop('transient', f'push not verified (ls-remote {rc0}: {remote}); attempts {attempts}')
    print(json.dumps({'pushed': commit}))


# ------------------------------------------------------------------------------------------------------ package

def extract_with_modes(zpath, d):
    """extractall, then the recorded unix modes (as `unzip` restores them; Python's extractall does not)."""
    with zipfile.ZipFile(zpath) as z:
        z.extractall(d)
        for zi in z.infolist():
            m = (zi.external_attr >> 16) & 0o777
            if m and not zi.is_dir():
                os.chmod(os.path.join(d, zi.filename), m)


def verify_zip_tree(zpath):
    with tmpdir('a05a-eng-zip-') as d:
        with zipfile.ZipFile(zpath) as z:
            if z.testzip():
                return False, 'CRC'
            for n in z.namelist():
                if n.startswith('/') or '..' in n.split('/') or not n.startswith(ZIP_TOP + '/'):
                    return False, f'unsafe member {n}'
            z.extractall(d)
        root = os.path.join(d, ZIP_TOP)
        with open(os.path.join(root, 'MANIFEST.tsv')) as f:
            lines = f.read().splitlines()
        if lines[0] != 'path\tbytes\tsha256':
            return False, 'header'
        rows = {ln.split('\t')[0]: (int(ln.split('\t')[1]), ln.split('\t')[2]) for ln in lines[1:]}
        present = {os.path.relpath(os.path.join(dp, fn), root) for dp, _dn, fns in os.walk(root) for fn in fns}
        present -= {'MANIFEST.tsv', 'SHA256SUMS'}
        if present != set(rows):
            return False, f'listed {len(rows)} vs present {len(present)}'
        for rel, (n, h) in rows.items():
            fp = os.path.join(root, rel)
            if os.path.getsize(fp) != n or sha(fp) != h:
                return False, f'{rel} differs'
        return True, f'{len(rows)} files verified on fresh extraction (safe paths, exact membership, sizes, hashes)'


def offline_reproduction(zpath, node_modules=None):
    """Fresh extraction: regenerations, recursive pins, self-tests and the offline suites, run inside the extracted
    tree only. The TypeScript suites need node_modules (not enclosed: `npm ci` from package-lock.json); the campaign
    reuses this checkout's, read-only, through a symlink in the extraction (never into data/)."""
    with tmpdir('a05a-eng2-repro-') as d:
        extract_with_modes(zpath, d)
        root = os.path.join(d, ZIP_TOP)
        if node_modules:
            os.symlink(node_modules, os.path.join(root, 'node_modules'))
        steps = []

        def step(name, ok, r=None, detail=''):
            steps.append({'step': name, 'exit': None if r is None else r.returncode, 'identical': bool(ok),
                          'detail': str(detail)[:300] or ((r.stdout + r.stderr)[-300:] if r is not None and not ok
                                                          else '')})

        def same(o, names, ref):
            return all(os.path.exists(os.path.join(o, n)) and sha(os.path.join(o, n)) == sha(os.path.join(root, ref, n))
                       for n in names)
        o = os.path.join(d, 'plan-out')
        r = py(root, f'{TOOLS}/plan.py', '--repo', root, '--out', o)
        step('plan.py regenerates plan.json and job-matrix.json', r.returncode == 0 and
             same(o, ('plan.json', 'job-matrix.json'), f'{STUDY}/preparation/plan'), r)
        o = os.path.join(d, 'pilot-out')
        r = py(root, f'{TOOLS}/eng2/pilot_spec_v3.py', '--out', o)
        step('pilot_spec_v3.py regenerates the 5 pilot v3 / forecast v3 files', r.returncode == 0 and
             same(o, ('PILOT_SPEC.v3.json', 'FORECAST.v3.json', 'P5_PRIOR_FOLD.v3.json',
                      'PILOT_RESULT_TEMPLATE.v3.json', 'PILOT_V3.md'), f'{ENG}/pilot'), r)
        o = os.path.join(d, 'ea-out')
        r = py(root, f'{TOOLS}/eng2/ea_proposal_v2.py', '--out', o)
        step('ea_proposal_v2.py regenerates the 3 EA proposal files', r.returncode == 0 and
             same(o, ('EA_PROPOSAL.v2.json', 'EA_PROPOSAL.v2.md', 'EA_RESULT_TEMPLATE.v2.json'), f'{ENG}/acceptance'), r)
        o = os.path.join(d, 'm.json')
        r = py(root, f'{TOOLS}/eng2/matrix_json_v2.py', os.path.join(root, ENG, 'MATRIX.md'), o)
        step('matrix_json_v2.py regenerates MATRIX.json', r.returncode == 0 and os.path.exists(o) and
             sha(o) == sha(os.path.join(root, ENG, 'MATRIX.json')), r)
        for f in (f'{ENG}/integrity/PINS.v3.json', f'{ENG}/pilot/PILOT_SPEC.v3.json',
                  f'{ENG}/acceptance/EA_PROPOSAL.v2.json'):
            r = py(root, f'{TOOLS}/pins.py', 'check', '--root', '.', f)
            stale = json.loads(r.stdout).get('stale') if r.stdout.strip().startswith('{') else None
            step(f'pins.py check {os.path.basename(f)}: no stale nested pin', stale == [], r, stale)
        for prog, argv in (('runner_v2.py', ['self-test']), ('selection.py', []),
                           ('measure_b.py', ['self-test', '--vectors', os.path.join(d, 'v.json')])):
            r = py(root, f'{TOOLS}/{prog}', *argv)
            step(f'{prog} self-test', r.returncode == 0, r)
        for name, argv, want in (
                ('A05A Python suite', ['-m', 'unittest', 'discover', '-s', f'{TOOLS}/tests'], 112),
                ('campaign suite', ['-m', 'unittest', 'discover', '-s', 'tools/campaign/tests'], 264),
                ('storage helper suites', ['-m', 'unittest', 'discover', '-s', 'tools/storage', '-p', 'test_*.py'], 40)):
            r = py(root, *argv, env={'A05A_NODE': node()}, timeout=3600)
            n, ok, sk = unittest_counts(r.stderr)
            fails = sorted(set(re.findall(r'^(?:FAIL|ERROR): (\S+) \(([\w.]+)\)', r.stderr, re.M)))
            if name == 'A05A Python suite' and not ok:
                # environment-only: without git and the GPU acceptance evidence the official job is refused earlier,
                # by the optimization-standard preflight (exit 3, "official GPU optimization is BLOCKED"), instead of
                # by the dispatch-authority check (exit 6) it reaches in the checkout; it is refused either way
                only = fails == [('test_official_backend_refused_without_authority',
                                  'test_ts_integration.TsIntegration.test_official_backend_refused_without_authority')]
                blocked = 'AssertionError: 3 != 6' in r.stderr and 'official GPU optimization is BLOCKED' in r.stderr
                step(f'{name}: {want} tests, the only failure the environment-only official refusal (exit 3 '
                     'preflight instead of exit 6 authority; refused either way)', n == want and only and blocked, r,
                     f'ran {n}, failures {fails}')
                continue
            step(f'{name}: {want} tests OK', ok and n == want, r, f'ran {n}, skipped {sk}, ok {ok}, failures {fails}')
        if node_modules:
            ts = sorted(os.path.join(TS, 'tests', f) for f in os.listdir(os.path.join(root, TS, 'tests'))
                        if f.endswith('.test.ts'))
            flags = [node(), '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']
            r = run(root, flags + ['--test', *ts])
            n, pas, fail = node_counts(r.stdout)
            step('A05A TypeScript tests: 50 pass', r.returncode == 0 and n == 50 and pas == 50 and fail == 0, r,
                 f'tests {n} pass {pas} fail {fail}')
            # policy.test.ts verifies the GPU acceptance record against git and the whole checkout: it cannot hold
            # in an extraction by design and is run at the source commit by the verify stage (11 pass)
        o = os.path.join(d, 'r1.json')
        r = py(root, f'{TOOLS}/regressions/review_regressions.py', '--adapter', f'{TOOLS}/regressions/adapter_v3.py',
               '--root', '.', '--out', o)
        res = (rj(o) if os.path.exists(o) else {}).get('summary') or {}
        step('review-1 regressions (adapter_v3): 39/39', res.get('pass') == 39 and res.get('fail') == 0, r, res)
        return {'identical': all(s['identical'] for s in steps), 'steps': steps,
                'nodeModules': 'symlink to the packaging checkout (read-only use)' if node_modules else 'absent',
                'command': f'inside {ZIP_TOP}/ (after `npm ci` for the TypeScript suites): '
                           f'python3 -I -B {TOOLS}/plan.py --repo . --out OUT; '
                           f'python3 -I -B {TOOLS}/eng2/pilot_spec_v3.py --out OUT2; '
                           f'python3 -I -B {TOOLS}/eng2/ea_proposal_v2.py --out OUT3; '
                           f'python3 -I -B {TOOLS}/eng2/matrix_json_v2.py {ENG}/MATRIX.md OUT4.json; '
                           f'python3 -I -B {TOOLS}/pins.py check --root . {ENG}/integrity/PINS.v3.json; '
                           f'python3 -I -B {TOOLS}/runner_v2.py self-test; python3 -I -B {TOOLS}/selection.py; '
                           f'python3 -I -B {TOOLS}/measure_b.py self-test --vectors V; '
                           f'python3 -I -B -m unittest discover -s {TOOLS}/tests; '
                           'python3 -I -B -m unittest discover -s tools/campaign/tests; '
                           'python3 -I -B -m unittest discover -s tools/storage -p "test_*.py"; '
                           f'node --no-maglev --experimental-transform-types --test {TS}/tests/*.test.ts; '
                           f'python3 -I -B {TOOLS}/regressions/review_regressions.py --adapter '
                           f'{TOOLS}/regressions/adapter_v3.py --root . --out R1.json'}


def st_package(a, dry=None):
    repo = a.repo
    if dry:  # dry run (never in the manifest): a test ZIP of HEAD in a temporary directory; no remote, no record
        commit, remote, src = git(repo, 'rev-parse', 'HEAD'), '(dry run: not pushed)', {'campaign': 'dry-run'}
        zpath = os.path.join(dry, ZIP_NAME)
    else:
        src = rj(os.path.join(repo, BUNDLE, 'eng2-source-commit.json'))
        commit = src['commit']
        ev = rj(os.path.join(repo, BUNDLE, 'eng2-push-evidence.json'))
        rc0, remote = ls_remote(repo)
        if not ev.get('verified') or ev.get('localCommit') != commit or remote != commit:
            raise Stop('integrity', f'the remote branch is at {remote}, not the source commit {commit}')
        zpath = os.path.join(repo, BUNDLE, ZIP_NAME)
    if os.path.exists(zpath):
        ok, why = verify_zip_tree(zpath)
        ident = ''
        if ok:
            with zipfile.ZipFile(zpath) as z:
                ident = z.read(f'{ZIP_TOP}/IDENTITY.txt').decode()
        if not (ok and f'source commit: {commit}\n' in ident):
            aside = f'{zpath}.rejected-{datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")}'
            os.replace(zpath, aside)
    progress(1, 3, 'package')
    if not os.path.exists(zpath):
        base = base_commit(repo)
        listed = git(repo, 'ls-tree', '-r', '--name-only', commit, '--', *PACKAGE_PATHS).split('\n')
        listed = sorted(x for x in listed if x and not x.startswith(BUNDLE + '/')
                        and not x.startswith(PACKAGE_EXCLUDE))
        changed = git(repo, 'diff', '--name-status', base, commit).split('\n')
        t = int(git(repo, 'log', '-1', '--format=%ct', commit))
        dt = datetime.datetime.fromtimestamp(t, datetime.timezone.utc).timetuple()[:6]
        with tmpdir('a05a-eng-pkg-') as d:
            stage = os.path.join(d, ZIP_TOP)
            os.makedirs(stage)
            for rel in listed:
                if rel.endswith(FORBIDDEN_SUFFIXES) or os.path.basename(rel) in FORBIDDEN_NAMES:
                    raise Stop('integrity', f'forbidden file in the package: {rel}')
                r = subprocess.run(['git', '-C', repo, 'cat-file', 'blob', f'{commit}:{rel}'], capture_output=True)
                if r.returncode != 0:
                    raise Stop('integrity', f'git cat-file {commit}:{rel} failed')
                fp = os.path.join(stage, rel)
                os.makedirs(os.path.dirname(fp), exist_ok=True)
                with open(fp, 'wb') as f:
                    f.write(r.stdout)
            with open(os.path.join(stage, 'SOURCE_CHANGES.tsv'), 'w') as f:
                f.write(f'# git diff --name-status {base} {commit} (every changed file inside the packaged paths is '
                        f'enclosed, except {BUNDLE}/)\nstatus\tpath\n')
                f.writelines(ln.replace('\t', '\t', 1) + '\n' for ln in changed if ln)
            ident = (f'MSD1-A05A offline engineering continuation handoff (PARTIAL: Gate A05A-ENG-READY-2; status '
                     f'WAIT FOR PLATFORM EVALUATION; nothing beyond the gate is authorized)\n'
                     f'study: {STUDY}\nlocal branch: {BRANCH}\nremote branch: {REMOTE_BRANCH}\n'
                     f'source commit: {commit}\nremote branch at packaging: {remote} (equal to the source commit; '
                     f'push evidence verified)\nbase (start of the continuation = origin at start): {base}\n'
                     f'campaign: {src["campaign"]}\n'
                     f'files from the commit: {len(listed)} ({", ".join(PACKAGE_PATHS)})\n'
                     f'excluded: {", ".join(PACKAGE_EXCLUDE)} (vendor corporate-action documents)\n'
                     f'start with: {ENG}/SUMMARY.md, then {ENG}/MATRIX.md, {ENG}/NEXT.md and {ENG}/VERIFY.md\n'
                     'scope: offline engineering only; real spend 0 requested evaluations, 0 GPU jobs, 0 GPU-job '
                     'seconds, 0 market-data reads; every fixture count is simulated; stops at Gate A05A-ENG-READY-2; '
                     'EA, G3b, the full campaign, A05B onward and validation are NOT authorized\n'
                     'external dependencies: Node 24.21.0 (.node-version) with `npm ci` from package-lock.json for the '
                     'TypeScript suites; Python 3.12+ (standard library only) for the Python tools; the recorded host '
                     'tests used systemd user units on Apollo and are not re-run from the ZIP\n'
                     'not enclosed: market data, datasets, node_modules, git history, the repository outside the '
                     'listed paths, earlier handoff ZIPs, the delivery record (written after the gate)\n'
                     'needs the full checkout at the source commit (verified there by the verify stage, not in an '
                     'extraction): the GPU policy merge gate src/gpu-backend/tests/policy.test.ts (11 pass) and the '
                     'exit-6 authority refusal of test_ts_integration (an extraction refuses earlier, exit 3); '
                     'tsc --noEmit over the whole tsconfig\n')
            with open(os.path.join(stage, 'IDENTITY.txt'), 'w') as f:
                f.write(ident)
            rows = sorted((os.path.relpath(os.path.join(dp, fn), stage), os.path.getsize(os.path.join(dp, fn)),
                           sha(os.path.join(dp, fn))) for dp, _dn, fns in os.walk(stage) for fn in fns)
            with open(os.path.join(stage, 'SHA256SUMS'), 'w') as f:
                f.writelines(f'{h}  {rel}\n' for rel, _n, h in rows)
            with open(os.path.join(stage, 'MANIFEST.tsv'), 'w') as f:
                f.write('path\tbytes\tsha256\n')
                f.writelines(f'{rel}\t{n}\t{h}\n' for rel, n, h in rows)
            tmp = zpath + '.tmp'
            # sealed files keep their read-only mode (0444) in the ZIP: the seed importer refuses a writable seal.
            # A file is 0444 when its checkout copy is not owner-writable AND holds exactly the committed bytes.
            hashes = {rel: h for rel, _n, h in rows}

            def mode(rel):
                wp = os.path.join(repo, rel)
                return 0o444 if (rel in listed and os.path.isfile(wp) and not os.stat(wp).st_mode & 0o200
                                 and sha(wp) == hashes[rel]) else 0o644
            with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
                for rel in [r[0] for r in rows] + ['MANIFEST.tsv', 'SHA256SUMS']:
                    zi = zipfile.ZipInfo(f'{ZIP_TOP}/{rel}', date_time=dt)
                    zi.compress_type = zipfile.ZIP_DEFLATED
                    zi.external_attr = (0o644 if rel in ('MANIFEST.tsv', 'SHA256SUMS') else mode(rel)) << 16
                    with open(os.path.join(stage, rel), 'rb') as f:
                        z.writestr(zi, f.read())
        ok, why = verify_zip_tree(tmp)
        if not ok:
            raise Stop('integrity', f'the new ZIP does not verify on fresh extraction: {why}')
        os.replace(tmp, zpath)
    ok, why = verify_zip_tree(zpath)
    if not ok:
        raise Stop('integrity', f'the ZIP does not verify: {why}')
    progress(2, 3, 'package')
    repro = offline_reproduction(zpath, os.path.join(repo, 'node_modules'))
    with zipfile.ZipFile(zpath) as z:
        n = len(z.infolist())
    if dry:
        wj(os.path.join(dry, 'dry-package.json'), {'zip': zpath, 'bytes': os.path.getsize(zpath), 'sha256': sha(zpath),
                                                   'entries': n, 'head': commit, 'verification': why,
                                                   'offlineReproduction': repro})
        print(json.dumps({'dry': True, 'entries': n, 'bytes': os.path.getsize(zpath), 'identical': repro['identical'],
                          'failed': [x for x in repro['steps'] if not x['identical']]})[:3000])
        return
    if not repro['identical']:
        raise Stop('integrity', f'offline reproduction failed: {json.dumps(repro)[:600]}')
    wj(os.path.join(repo, BUNDLE, 'eng2-package.json'),
       {'schema': 'msd1-a05a-eng-package/1', 'zip': f'{BUNDLE}/{ZIP_NAME}', 'bytes': os.path.getsize(zpath),
        'sha256': sha(zpath), 'entries': n, 'sourceCommit': commit, 'remoteAtPackaging': remote,
        'verification': why, 'offlineReproduction': repro})
    progress(3, 3, 'package')
    print(json.dumps({'zip': zpath, 'sha256': sha(zpath), 'bytes': os.path.getsize(zpath)}))


def st_dry_package(a):
    with tmpdir('a05a-eng2-dry-') as d:
        st_package(a, dry=d)


STAGES = {'verify': st_verify, 'checksums': st_checksums, 'commit': st_commit, 'push': st_push, 'package': st_package,
          'dry-package': st_dry_package}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('stage', choices=sorted(STAGES))
    ap.add_argument('--repo', required=True)
    a = ap.parse_args()
    a.repo = os.path.abspath(a.repo)
    try:
        STAGES[a.stage](a)
    except Stop as e:
        print(f'{a.stage}: {e.kind.upper()}: {e.why}', file=sys.stderr)
        usage_zero()
        return EXIT[e.kind]
    except (ValueError, OSError, KeyError, subprocess.SubprocessError) as e:
        print(f'{a.stage}: INTEGRITY: {e!r}', file=sys.stderr)
        usage_zero()
        return EXIT['integrity']
    usage_zero()
    return 0


if __name__ == '__main__':
    sys.exit(main())
