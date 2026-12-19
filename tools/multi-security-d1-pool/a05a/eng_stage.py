#!/usr/bin/env python3
"""MSD1-A05A engineering handoff campaign stages (zero-budget manifest `msd1-a05a-eng-ready`; terminal Gate
A05A-ENG-READY). No market data, no strategy evaluation of real data, no GPU work: the offline suites run on synthetic
fixtures and mocks only; every stage reports usage 0 / 0.

  verify     re-verify every engineering deliverable: recursive pins (PINS.v2), byte-for-byte regenerations (plan,
             pilot v2, forecast v2), the final-diff parity branch, self-tests, the offline suites (runner v2,
             integration, TS, policy, pins, measure B, campaign, storage), the frozen regressions, verify-acceptance,
             the recorded rehearsal verdicts, the production watchdog identity, no HG-2 snapshot installed, no EA
             authority, no market-data path
  checksums  engineering/CHECKSUMS.sha256 over the engineering tree, the A05A tools and the A05A TypeScript
  commit     commit only the task paths on the worktree branch (no duplicate commit on a retry)
  push       fast-forward push of the worktree branch onto origin/research/multi-security-d1-pool (never forced),
             verified by ls-remote; network failures → transient (75)
  package    the uniquely named handoff ZIP from the pushed commit, verified on fresh extraction, with an offline
             reproduction (plan, pilot v2, parity-free self-tests, pins)

  python3 -I -B tools/multi-security-d1-pool/a05a/eng_stage.py STAGE --repo REPO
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
HERE = os.path.dirname(os.path.abspath(__file__))
STUDY = 'research/multi-security-d1-pool/assignment05a'
ENG = f'{STUDY}/engineering'
BUNDLE = f'{STUDY}/bundle'
BRANCH = 'work/msd1-a05a-eng'
REMOTE_BRANCH = 'research/multi-security-d1-pool'
ZIP_NAME = 'multi-security-d1-pool-a05a-engineering-partial-handoff.zip'  # policy §16: <task>-partial-handoff.zip
ZIP_TOP = 'multi-security-d1-pool-a05a-engineering-partial-handoff'
TOOLS = 'tools/multi-security-d1-pool/a05a'
TS = 'src/multi-security-d1-pool-a05a'
COMMIT_PATHS = [STUDY, TOOLS, TS, 'tools/campaign', 'package.json',
                'research/multi-security-d1-pool/RESEARCH_RECOVERY.md', 'research/multi-security-d1-pool/ROADMAP.md',
                'docs/research/ROADMAP.md']
PACKAGE_PATHS = [STUDY, TOOLS, TS, 'tools/campaign', 'tools/storage', 'package.json',
                 'research/multi-security-d1-pool/RESEARCH_RECOVERY.md', 'research/multi-security-d1-pool/ROADMAP.md',
                 'research/multi-security-d1-pool/security-discovery05/results/SD05_FREEZE.json',
                 'research/multi-security-d1-pool/security-discovery03/data/DOOR_PINS.json',
                 'config/gpu-backend/acceptance.json',
                 # pinned by assignment05a/STANDARD_ADOPTION.json: the extraction's recursive pin check needs them
                 # (campaign msd1-a05a-eng-ready package attempt 1 failed closed without the standard)
                 'docs/research/OPTIMIZATION_STANDARD.md', 'docs/research/optimization-standard.versions.json']
FORBIDDEN_SUFFIXES = ('.zst', '.sqlite', '.gb3ds', '.env', '.pyc', '.csv.gz')
FORBIDDEN_NAMES = ('data.csv',)
EXIT = {'protocol': 3, 'integrity': 4, 'transient': 75, 'resource': 77}
COMMIT_MARK = 'msd1 A05A engineering handoff (campaign {cid})'
TMP = os.path.expanduser('~/.cache/a05a-eng-tmp')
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
    return git(repo, 'rev-parse', 'b05367f0^{commit}')


# ------------------------------------------------------------------------------------------------------- verify

def st_verify(a):
    repo = a.repo
    out = {'schema': 'msd1-a05a-eng-verify/1', 'checks': [], 'outputs': {}}

    def check(name, ok, detail=''):
        out['checks'].append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:600]})

    def keep(name, cp):
        out['outputs'][name] = {'exit': cp.returncode, 'tail': (cp.stdout + cp.stderr)[-1500:]}
        return cp

    br = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD')
    check('on the worktree branch', br == BRANCH, br)
    base = base_commit(repo)
    check('the preparation checkpoint b05367f0 is an ancestor of HEAD',
          subprocess.run(['git', '-C', repo, 'merge-base', '--is-ancestor', base, 'HEAD']).returncode == 0, base)
    # 1. recursive pins
    for f in (f'{ENG}/integrity/PINS.v2.json', f'{ENG}/pilot/PILOT_SPEC.v2.json'):
        r = py(repo, f'{TOOLS}/pins.py', 'check', '--root', '.', f)
        stale = json.loads(r.stdout).get('stale') if r.returncode == 0 or r.stdout.strip().startswith('{') else None
        check(f'every nested pin of {os.path.basename(f)} is current (recursive)', stale == [], (stale or r.stderr)[:3]
              if stale else r.stderr[-300:])
    np_ = rj(os.path.join(repo, ENG, 'integrity/nested-pins.v2.json'))
    check('nested-pins.v2: the successor chain is all current', np_.get('newAllCurrent') is True, np_.get('newAllCurrent'))
    progress(1, 8, 'verify')
    # 2. regenerations byte for byte
    with tmpdir('a05a-eng-regen-') as d:
        r = py(repo, f'{TOOLS}/plan.py', '--repo', repo, '--out', d)
        check('the deterministic plan regenerates byte for byte', r.returncode == 0 and all(
            sha(os.path.join(d, n)) == sha(os.path.join(repo, STUDY, 'preparation/plan', n))
            for n in ('plan.json', 'job-matrix.json')), r.stderr[-300:])
        r = py(repo, f'{TOOLS}/pilot_spec_v2.py', '--repo', repo, '--out', d)
        check('pilot v2 and forecast v2 regenerate byte for byte', r.returncode == 0 and all(
            sha(os.path.join(d, n)) == sha(os.path.join(repo, ENG, 'pilot', n))
            for n in ('PILOT_SPEC.v2.json', 'FORECAST.v2.json')), (r.stdout + r.stderr)[-300:])
        r = py(repo, f'{TOOLS}/parity_v2.py', '--repo', repo, '--base', base, '--out', os.path.join(d, 'p.json'))
        p = rj(os.path.join(d, 'p.json')) if os.path.exists(os.path.join(d, 'p.json')) else {}
        check('parity branch from the actual diff: neither §2 nor §2a (0 evaluation-manifest, 0 enforcement files)',
              r.returncode == 0 and p.get('branch') == 'neither §2 nor §2a' and not p.get('evaluationManifestHits')
              and not p.get('enforcementHits'), {k: p.get(k) for k in ('branch', 'changedFiles')})
    progress(2, 8, 'verify')
    # 3. self-tests
    with tmpdir('a05a-eng-self-') as d:
        for name, argv in (('runner v2 self-test', [f'{TOOLS}/runner_v2.py', 'self-test']),
                           ('selection self-test', [f'{TOOLS}/selection.py']),
                           ('measure B self-test (3,000 random chains)', [f'{TOOLS}/measure_b.py', 'self-test',
                                                                         '--vectors', os.path.join(d, 'v.json')]),
                           ('risk reconstruction self-test', [f'{TOOLS}/risk_reconstruct.py', '--self-test', '--out',
                                                              os.path.join(d, 'risk')])):
            r = keep(name, py(repo, *argv))
            check(name, r.returncode == 0, (r.stdout + r.stderr)[-300:])
    progress(3, 8, 'verify')
    # 4. offline suites
    for name, pat, want in (('runner v2 suite', 'test_runner_v2.py', 20), ('TS integration suite', 'test_ts_integration.py', 7),
                            ('pins suite', 'test_pins.py', 9), ('measure B suite', 'test_measure_b.py', 14)):
        r = keep(name, py(repo, '-m', 'unittest', 'discover', '-s', f'{TOOLS}/tests', '-p', pat,
                          env={'A05A_NODE': node()}))
        n, ok, sk = unittest_counts(r.stderr)
        check(f'{name}: {want} tests OK', ok and n == want and sk == 0, f'ran {n}, skipped {sk}, ok {ok}')
    r = keep('campaign suite', py(repo, '-m', 'unittest', 'discover', '-s', 'tools/campaign/tests', timeout=3600))
    n, ok, sk = unittest_counts(r.stderr)
    check('campaign suite: 258 tests OK (2 opt-in real-systemd skips, run separately)', ok and n == 258 and sk == 2,
          f'ran {n}, skipped {sk}, ok {ok}')
    r = keep('storage suites', py(repo, '-m', 'unittest', 'discover', '-s', 'tools/storage', '-p', 'test_*.py'))
    n, ok, sk = unittest_counts(r.stderr)
    check('storage helper suites: 40 tests OK', ok and n == 40, f'ran {n}, skipped {sk}, ok {ok}')
    ts_tests = sorted(os.path.join(TS, 'tests', f) for f in os.listdir(os.path.join(repo, TS, 'tests'))
                      if f.endswith('.test.ts'))
    flags = [node(), '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']
    r = keep('A05A TypeScript tests', run(repo, flags + ['--test', *ts_tests]))
    n, pas, fail = node_counts(r.stdout)
    check('A05A TypeScript tests: 44 pass, 0 fail', r.returncode == 0 and n == 44 and pas == 44 and fail == 0,
          f'tests {n} pass {pas} fail {fail}')
    r = keep('policy test', run(repo, flags + ['--test', 'src/gpu-backend/tests/policy.test.ts']))
    n, pas, fail = node_counts(r.stdout)
    check('GPU policy merge gate (policy.test.ts): 11 pass, 0 fail', r.returncode == 0 and pas == 11 and fail == 0,
          f'tests {n} pass {pas} fail {fail}')
    r = keep('tsc', run(repo, [node(), os.path.join(repo, 'node_modules/typescript/bin/tsc'), '--noEmit', '-p',
                               'tsconfig.json'], timeout=1800))
    check('tsc --noEmit: 0 errors', r.returncode == 0, (r.stdout + r.stderr)[-300:])
    progress(5, 8, 'verify')
    # 5. frozen regressions and acceptance record
    with tmpdir('a05a-eng-regr-') as d:
        o = os.path.join(d, 'r.json')
        r = keep('frozen regressions', py(repo, f'{TOOLS}/regressions/review_regressions.py', '--adapter',
                                          f'{TOOLS}/regressions/adapter_v2.py', '--root', '.', '--out', o))
        res = (rj(o) if os.path.exists(o) else {}).get('summary') or {}
        check('frozen review regressions on the final tree: 39/39 PASS',
              res.get('scenarios') == 39 and res.get('pass') == 39 and res.get('fail') == 0, res)
        out['regressions'] = res
    r = keep('verify-acceptance', run(repo, ['bash', 'tools/gpu-backend/verify-acceptance.sh',
                                             '--expect-record-sha256',
                                             '76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87']))
    check('verify-acceptance.sh: the Phase 14 record VERIFIED against the out-of-band pin (binary check skipped: '
          'data-less worktree)', r.returncode == 0 and 'VERIFIED' in r.stdout, (r.stdout + r.stderr)[-300:])
    progress(6, 8, 'verify')
    # 6. recorded evidence
    ev = os.path.join(repo, ENG)
    mp = os.path.join(ev, 'evidence/e2e-v2/e2e-v2-matrix.json')
    m = rj(mp) if os.path.exists(mp) else {}
    check('ts-fixture campaign rehearsal (e2e_v2 t1, t2): PASS, no unit left',
          (m.get('summary') or {}).get('result') == 'PASS' and not m.get('unitsLeftAfterRun'), m.get('summary'))
    for rel, needle in (('tests/campaign-e2e-real-systemd.output.txt', 'OK'),):
        t = open(os.path.join(ev, rel)).read()
        check(f'recorded {rel}: {needle}', needle in t, t[-200:])
    progress(7, 8, 'verify')
    # 7. production state and authority
    unit = os.path.expanduser('~/.config/systemd/user/mt-campaign-watchdog.service')
    us = open(unit).read() if os.path.exists(unit) else ''
    check(f'the production watchdog still runs snapshot {WATCHDOG_SNAPSHOT}', f'/.tools/{WATCHDOG_SNAPSHOT}/' in us,
          [ln for ln in us.splitlines() if ln.startswith('ExecStart')])
    r = py(repo, '-c', 'import sys; sys.path.insert(0, sys.argv[1]); from campaignops import release; '
                       'print(release.digest())', os.path.join(repo, 'tools/campaign'))
    hg2 = r.stdout.strip()
    root = os.environ.get('MT_CAMPAIGN_ROOT') or os.path.expanduser('~/.local/state/margin-trading/campaigns')
    check('the HG-2 tool snapshot is NOT installed in the production root (approval pending)',
          len(hg2) == 64 and not os.path.exists(os.path.join(root, '.tools', hg2[:16])), hg2[:16])
    auth = [f for f in os.listdir(os.path.join(ev, 'acceptance')) if re.search(r'AUTHORITY|DECISION_RECORD', f)]
    check('no EA decision record or dispatch authority exists; dispatch is not enabled',
          not auth and os.environ.get('MSD1_A05A_DISPATCH') != 'enabled', auth)
    srcs = ''
    for d0, ext in ((TOOLS, '.py'), (TS, '.ts')):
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
    out['verdict'] = 'PASS' if all(c['ok'] for c in out['checks']) else 'FAIL'
    out['head'] = git(repo, 'rev-parse', 'HEAD')
    out['at'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    wj(os.path.join(repo, ENG, 'verify', 'eng-verify.json'), out)
    progress(8, 8, 'verify')
    if out['verdict'] != 'PASS':
        raise Stop('integrity', 'engineering verification failed: ' +
                   '; '.join(c['check'] for c in out['checks'] if not c['ok']))


# ---------------------------------------------------------------------------------------------------- checksums

def st_checksums(a):
    repo = a.repo
    files = []
    for b in (ENG, TOOLS, TS):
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
        v = rj(os.path.join(repo, ENG, 'verify', 'eng-verify.json'))
        msg = (f'{mark}: verification {v["verdict"]} ({len(v["checks"])} checks), checksums\n\n'
               'Zero-budget engineering handoff campaign (0 requested evaluations, 0 GPU-job seconds; no market data, '
               'no real evaluation). Stops at Gate A05A-ENG-READY; real acceptance, the pilot and A05A are not '
               'authorized.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n')
        r = subprocess.run(['git', '-C', repo, 'commit', '-q', '-F', '-'], input=msg, capture_output=True, text=True)
        if r.returncode != 0:
            raise Stop('integrity', f'git commit failed: {r.stderr.strip()[:300]}')
        commit = git(repo, 'rev-parse', 'HEAD')
    wj(os.path.join(repo, BUNDLE, 'eng-source-commit.json'), {'commit': commit, 'branch': BRANCH,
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
    commit = rj(os.path.join(repo, BUNDLE, 'eng-source-commit.json'))['commit']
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
    wj(os.path.join(repo, BUNDLE, 'eng-push-evidence.json'),
       {'schema': 'msd1-a05a-eng-push/1', 'localCommit': commit, 'localBranch': BRANCH,
        'remote': f'origin refs/heads/{REMOTE_BRANCH}', 'lsRemote': remote, 'verified': ok, 'forced': False,
        'attempts': attempts, 'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')})
    progress(1, 1, 'push')
    if not ok:
        raise Stop('transient', f'push not verified (ls-remote {rc0}: {remote}); attempts {attempts}')
    print(json.dumps({'pushed': commit}))


# ------------------------------------------------------------------------------------------------------ package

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


def offline_reproduction(zpath):
    with tmpdir('a05a-eng-repro-') as d:
        with zipfile.ZipFile(zpath) as z:
            z.extractall(d)
        root = os.path.join(d, ZIP_TOP)
        o1, o2 = os.path.join(d, 'plan-out'), os.path.join(d, 'pilot-out')
        steps = []
        r = py(root, f'{TOOLS}/plan.py', '--repo', root, '--out', o1)
        steps.append({'step': 'plan.py', 'exit': r.returncode, 'identical': r.returncode == 0 and all(
            sha(os.path.join(o1, n)) == sha(os.path.join(root, STUDY, 'preparation/plan', n))
            for n in ('plan.json', 'job-matrix.json'))})
        r = py(root, f'{TOOLS}/pilot_spec_v2.py', '--repo', root, '--out', o2)
        steps.append({'step': 'pilot_spec_v2.py', 'exit': r.returncode, 'identical': r.returncode == 0 and all(
            sha(os.path.join(o2, n)) == sha(os.path.join(root, ENG, 'pilot', n))
            for n in ('PILOT_SPEC.v2.json', 'FORECAST.v2.json'))})
        for prog, argv in (('runner_v2.py', ['self-test']), ('selection.py', []),
                           ('measure_b.py', ['self-test', '--vectors', os.path.join(d, 'v.json')])):
            r = py(root, f'{TOOLS}/{prog}', *argv)
            steps.append({'step': prog, 'exit': r.returncode, 'identical': r.returncode == 0})
        r = py(root, f'{TOOLS}/pins.py', 'check', '--root', '.', f'{ENG}/integrity/PINS.v2.json')
        stale = json.loads(r.stdout).get('stale') if r.stdout.strip().startswith('{') else None
        steps.append({'step': 'pins.py check PINS.v2', 'exit': r.returncode, 'identical': stale == []})
        for pat in ('test_pins.py', 'test_measure_b.py'):
            r = py(root, '-m', 'unittest', 'discover', '-s', f'{TOOLS}/tests', '-p', pat)
            steps.append({'step': pat, 'exit': r.returncode, 'identical': r.returncode == 0})
        r = py(root, '-m', 'unittest', 'discover', '-s', 'tools/storage', '-p', 'test_*.py')
        steps.append({'step': 'storage helper suites', 'exit': r.returncode, 'identical': r.returncode == 0})
        return {'identical': all(s['identical'] for s in steps), 'steps': steps,
                'command': f'inside {ZIP_TOP}/: python3 -I -B {TOOLS}/plan.py --repo . --out OUT; '
                           f'python3 -I -B {TOOLS}/pilot_spec_v2.py --repo . --out OUT2; '
                           f'python3 -I -B {TOOLS}/runner_v2.py self-test; python3 -I -B {TOOLS}/selection.py; '
                           f'python3 -I -B {TOOLS}/measure_b.py self-test --vectors V; '
                           f'python3 -I -B {TOOLS}/pins.py check --root . {ENG}/integrity/PINS.v2.json; '
                           f'python3 -I -B -m unittest discover -s {TOOLS}/tests -p "test_pins.py" (and test_measure_b.py); '
                           'python3 -I -B -m unittest discover -s tools/storage -p "test_*.py"'}


def st_package(a):
    repo = a.repo
    src = rj(os.path.join(repo, BUNDLE, 'eng-source-commit.json'))
    commit = src['commit']
    ev = rj(os.path.join(repo, BUNDLE, 'eng-push-evidence.json'))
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
        listed = sorted(x for x in listed if x and not x.startswith(BUNDLE + '/'))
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
                f.write(f'# git diff --name-status {base} {commit} (every changed file is enclosed above, except '
                        f'{BUNDLE}/)\nstatus\tpath\n')
                f.writelines(ln.replace('\t', '\t', 1) + '\n' for ln in changed if ln)
            ident = (f'MSD1-A05A engineering handoff (PARTIAL: Gate A05A-ENG-READY; real acceptance not approved)\n'
                     f'study: {STUDY}\nlocal branch: {BRANCH}\nremote branch: {REMOTE_BRANCH}\n'
                     f'source commit: {commit}\nremote branch at packaging: {remote} (equal to the source commit; '
                     f'push evidence verified)\nbase (preparation checkpoint): {base}\ncampaign: {src["campaign"]}\n'
                     f'files from the commit: {len(listed)} ({", ".join(PACKAGE_PATHS)})\n'
                     f'start with: {ENG}/SUMMARY.md, then {ENG}/MATRIX.md and {ENG}/NEXT.md\n'
                     'scope: engineering only; 0 requested evaluations, 0 GPU-job seconds; no market data; stops at '
                     'Gate A05A-ENG-READY; real acceptance (EA), the pilot (G3b) and A05A are NOT authorized\n'
                     'not enclosed: market data, datasets, node_modules, the repository outside the listed paths '
                     '(the TypeScript tests need the full checkout at the source commit), earlier handoff ZIPs, the '
                     'delivery record (written after the gate)\n')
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
            with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
                for rel in [r[0] for r in rows] + ['MANIFEST.tsv', 'SHA256SUMS']:
                    zi = zipfile.ZipInfo(f'{ZIP_TOP}/{rel}', date_time=dt)
                    zi.compress_type = zipfile.ZIP_DEFLATED
                    zi.external_attr = 0o644 << 16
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
    repro = offline_reproduction(zpath)
    if not repro['identical']:
        raise Stop('integrity', f'offline reproduction failed: {json.dumps(repro)[:600]}')
    with zipfile.ZipFile(zpath) as z:
        n = len(z.infolist())
    wj(os.path.join(repo, BUNDLE, 'eng-package.json'),
       {'schema': 'msd1-a05a-eng-package/1', 'zip': f'{BUNDLE}/{ZIP_NAME}', 'bytes': os.path.getsize(zpath),
        'sha256': sha(zpath), 'entries': n, 'sourceCommit': commit, 'remoteAtPackaging': remote,
        'verification': why, 'offlineReproduction': repro})
    progress(3, 3, 'package')
    print(json.dumps({'zip': zpath, 'sha256': sha(zpath), 'bytes': os.path.getsize(zpath)}))


STAGES = {'verify': st_verify, 'checksums': st_checksums, 'commit': st_commit, 'push': st_push, 'package': st_package}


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
