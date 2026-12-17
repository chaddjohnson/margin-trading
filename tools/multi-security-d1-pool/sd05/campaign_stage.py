"""MSD1-SD05 campaign stages (PROTOCOL.md §10; CAMPAIGN_OPERATIONS.md 2.1.1). One entry point per stage; no stage
authorizes itself, changes the protocol or evaluates anything.

  campaign_stage.py STAGE --repo R [--node N] [--expect production|rules] [--skip-standard-preflight]

stages: boundary · preflight · select · risk · verify · report · seal · storage · commit · push · package
exit codes (manifest `exitCodes`): 0 ok · 3 protocol stop (preflight or an owner decision such as a shortfall or a
rejected push) · 4 integrity · 6 data boundary · 75 transient (push network failure) · 77 disk admission refused

Every stage writes one usage record with zero strategy evaluations and zero GPU time (file processing is never
counted as evaluation) and strictly increasing progress milestones.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd05common as C  # noqa: E402

STUDY = C.STUDY
RESULTS = f'{STUDY}/results'
BUNDLE = f'{STUDY}/bundle'
ZIP_NAME = 'multi-security-d1-pool-sd05-handoff.zip'
ZIP_TOP = 'multi-security-d1-pool-sd05-handoff'
BRANCH = 'research/multi-security-d1-pool'
REPORTS = ('SUMMARY.md', 'REPORT.md', 'VERIFY.md', 'NEXT.md')
COMMIT_PATHS = [STUDY, 'tools/multi-security-d1-pool/sd05', 'research/multi-security-d1-pool/RESEARCH_RECOVERY.md',
                'research/multi-security-d1-pool/ROADMAP.md', 'docs/research/ROADMAP.md']
PACKAGE_PATHS = COMMIT_PATHS + ['docs/engineering/campaign-operations-sd05-f1f3']
FORBIDDEN_SUFFIXES = ('.zst', '.sqlite', '.gb3ds', '.env', '.pyc')
FORBIDDEN_NAMES = ('data.csv',)
COMMIT_MARK = 'msd1 SD05 freeze (campaign {cid})'
EXIT = {'protocol': 3, 'integrity': 4, 'boundary': 6, 'transient': 75, 'resource': 77}


class Stop(Exception):
    def __init__(self, kind, why):
        super().__init__(why)
        self.kind, self.why = kind, why


def usage_zero():
    pf = os.environ.get('MT_PROGRESS_FILE')
    if pf:
        with open(pf, 'a') as f:
            f.write(json.dumps({'kind': 'usage', 'amounts': {'evaluations': 0, 'gpuJobSeconds': 0}}) + '\n')


class Milestones:
    def __init__(self, stage, total):
        self.stage, self.total, self.done = stage, total, 0

    def step(self):
        self.done += 1
        C.progress(self.done, self.total, 'steps', self.stage)


def pause_point(name, a):
    """Rehearsal only: SD05_REHEARSAL_DELAY='point=seconds,…' holds the stage at a named point so a synthetic rehearsal
    can interrupt or tamper there. Inert without the variable; refused in a production run."""
    spec = os.environ.get('SD05_REHEARSAL_DELAY')
    if not spec:
        return
    if a.expect == 'production':
        raise Stop('integrity', 'SD05_REHEARSAL_DELAY is set in a production run')
    for item in spec.split(','):
        k, _, v = item.partition('=')
        if k == name:
            pf = os.environ.get('MT_PROGRESS_FILE')
            if pf:  # a declared quiet phase (never a progress value: milestones stay strictly increasing)
                with open(pf, 'a') as f:
                    f.write(json.dumps({'kind': 'phase', 'name': f'rehearsal-hold:{name}', 'expectSeconds': float(v) + 30}) + '\n')
            time.sleep(float(v))


def run(cmd, cwd, out=None, env=None):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, env=env)
    if out:
        with open(out, 'w') as f:
            f.write(f'$ {" ".join(cmd)}\n{r.stdout}{r.stderr}exit={r.returncode}\n')
    return r


def git(repo, *a, check=True):
    r = subprocess.run(['git', '-C', repo, *a], capture_output=True, text=True)
    if check and r.returncode != 0:
        raise Stop('integrity', f'git {" ".join(a)}: {r.stderr.strip()[:300]}')
    return r.stdout.strip()


def admit():
    try:
        ok, why = C.disk_admit(C.disk_peak_gib())
    except C.Sd05Error as e:
        raise Stop('integrity', str(e))
    if not ok:
        raise Stop('resource', f'disk admission refused: {why}')


def p(repo, rel):
    return os.path.join(repo, rel)


def py_stage(module, argv, out):
    """Run one of the SD05 programs as its own process (the verifier above all stays a separate process). The stage
    driver owns the attempt's progress counter, so a sub-program never writes to the progress file."""
    env = {k: v for k, v in os.environ.items() if k != 'MT_PROGRESS_FILE'}
    r = run([sys.executable, '-I', '-B', os.path.join(HERE, module), *argv], cwd=os.getcwd(), out=out, env=env)
    return r.returncode


# -------------------------------------------------------------------------------------------------------- stages --

def st_boundary(a, ms):
    """Data boundary (precondition): SD05 reads only sealed SD04 research records, never market data."""
    rules = C.load_rules(a.repo)
    bad = [i['file'] for i in rules['inputs'] if not i['file'].startswith(C.SD04 + '/') or '/data/' in f'/{i["file"]}']
    for fn in sorted(os.listdir(HERE)):
        if fn.endswith('.py'):
            with open(os.path.join(HERE, fn)) as f:
                src = f.read()
            if re.search(r"['\"](?:\./)?data/", src) or any(t in src for t in ('market' + '-data', 'manual' + '-eval')):
                bad.append(f'tools/multi-security-d1-pool/sd05/{fn} references market data')
    if bad:
        raise Stop('boundary', '; '.join(bad))
    ms.step()
    print(json.dumps({'boundary': 'sealed SD04 research records only', 'inputs': len(rules['inputs'])}))


def st_preflight(a, ms):
    os.makedirs(p(a.repo, RESULTS), exist_ok=True)
    head = git(a.repo, 'rev-parse', 'HEAD')
    branch = git(a.repo, 'rev-parse', '--abbrev-ref', 'HEAD')
    if branch != BRANCH:
        raise Stop('integrity', f'on branch {branch}, not {BRANCH}')
    if git(a.repo, 'diff', '--cached', '--name-only'):
        raise Stop('integrity', 'the index holds staged changes: the commit stage could include foreign work')
    try:
        rules = C.load_rules(a.repo)
        pins = C.verify_inputs(a.repo, rules)
    except C.Sd05Error as e:
        raise Stop('integrity', str(e))
    ms.step()
    std = None
    if a.skip_standard_preflight:
        std = 'skipped (synthetic rehearsal: no optimization standard in the fixture repository)'
    else:
        r = run([a.node, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning',
                 'src/research-standard/main.ts', '--study', STUDY], cwd=a.repo, out=p(a.repo, f'{RESULTS}/preflight.output.txt'))
        if r.returncode != 0 or 'PASS' not in r.stdout:
            raise Stop('protocol', f'research preflight did not pass (exit {r.returncode})')
        std = r.stdout.strip().splitlines()[-1]
    for rep in REPORTS:
        if not os.path.isfile(p(a.repo, f'{STUDY}/{rep}')):
            raise Stop('integrity', f'{rep} is missing (the reports are written and pinned before launch)')
    ms.step()
    C.write_json(p(a.repo, f'{RESULTS}/preflight.json'), {
        'schema': 'msd1-sd05-preflight/1', 'branch': branch, 'headAtPreflight': head, 'inputs': pins,
        'protocol': C.read_json(p(a.repo, C.FREEZE_RECORD))['protocol'], 'rules': C.read_json(p(a.repo, C.FREEZE_RECORD))['rules'],
        'standardPreflight': std, 'expect': a.expect})
    ms.step()


def st_select(a, ms):
    rc = py_stage('sd05_select.py', ['--repo', a.repo, '--out', p(a.repo, RESULTS)], p(a.repo, f'{RESULTS}/select.output.txt'))
    ms.step()
    if rc != 0:
        raise Stop({4: 'integrity', 5: 'protocol', 77: 'resource'}.get(rc, 'integrity'), f'selection exit {rc} (see select.output.txt)')


def st_risk(a, ms):
    rc = py_stage('risk.py', ['--repo', a.repo, '--freeze', p(a.repo, RESULTS), '--out', p(a.repo, RESULTS)],
                  p(a.repo, f'{RESULTS}/risk.output.txt'))
    ms.step()
    if rc != 0:
        raise Stop({4: 'integrity', 77: 'resource'}.get(rc, 'integrity'), f'risk exit {rc}')


def st_verify(a, ms):
    admit()
    R = p(a.repo, RESULTS)
    rc = py_stage('verify_independent.py', ['--repo', a.repo, '--freeze', R, '--risk', R, '--out', f'{R}/verification.json',
                                            '--expect', a.expect], f'{R}/verification.output.txt')
    ms.step()
    if rc != 0:
        raise Stop('integrity', f'independent verifier exit {rc} (see verification.output.txt)')
    rc = py_stage('determinism.py', ['--repo', a.repo, '--freeze', R, '--risk', R, '--out', f'{R}/determinism.json'],
                  f'{R}/determinism.output.txt')
    ms.step()
    if rc != 0:
        raise Stop('integrity', f'determinism exit {rc}')
    rc = py_stage('tests/test_sd05.py', ['-v'], f'{R}/unit-tests.output.txt')
    ms.step()
    if rc != 0:
        raise Stop('integrity', f'unit tests exit {rc}')


def required_tokens(repo):
    """What the pre-written prose must quote, derived from this run's canonical results (the prose-hash check)."""
    R = p(repo, RESULTS)
    fz = C.read_json(f'{R}/SD05_FREEZE.json')
    rk = C.read_json(f'{R}/continuous-risk-exposure.json')
    ver = C.read_json(f'{R}/verification.json')
    lg = rk['allCompleteChains']['counts']['legacy']
    adds = [r['set'] for r in fz['freeze'] if r['slot'] != 'B']
    common = [fz['contentSha256'], fz['registryContentSha256'], rk['contentSha256']]
    return {
        'SUMMARY.md': common + adds,
        'REPORT.md': common + adds + [f'{ver["passed"]} of {ver["passed"] + ver["failed"]}',
                                      f'{lg["allThreeCaps"]} of {rk["allCompleteChains"]["counts"]["completeChains"]}'],
        'VERIFY.md': common + [ver['reconstruction']['contentSha256'], f'{ver["passed"]} of {ver["passed"] + ver["failed"]}'],
        'NEXT.md': [fz['contentSha256'], '36,000,000', '945,600', '20,880', '37,336,145', '50,000,000', '40 GPU-job hours'],
    }


def st_report(a, ms):
    R = p(a.repo, RESULTS)
    rc = py_stage('tables.py', ['--results', R, '--tables-md', p(a.repo, f'{STUDY}/TABLES.md')], f'{R}/tables.output.txt')
    ms.step()
    if rc != 0:
        raise Stop({4: 'integrity', 77: 'resource'}.get(rc, 'integrity'), f'tables exit {rc}')
    missing = {}
    for name, toks in required_tokens(a.repo).items():
        with open(p(a.repo, f'{STUDY}/{name}')) as f:
            text = f.read()
        miss = [t for t in toks if t not in text]
        if miss:
            missing[name] = miss
    C.write_json(f'{R}/report-check.json', {'schema': 'msd1-sd05-report-check/1', 'ok': not missing, 'missing': missing,
                                            'reports': {n: C.sha256_file(p(a.repo, f'{STUDY}/{n}')) for n in REPORTS + ('TABLES.md',)}})
    ms.step()
    if missing:
        raise Stop('integrity', f'the reports do not quote this run\'s results: {json.dumps(missing)[:400]}')


def sealed_set(repo):
    out = []
    base = p(repo, STUDY)
    for dp, dns, fns in os.walk(base):
        dns[:] = sorted(d for d in dns if os.path.relpath(os.path.join(dp, d), base) not in ('bundle',))
        for fn in sorted(fns):
            rel = os.path.relpath(os.path.join(dp, fn), base)
            if rel in ('CHECKSUMS.sha256', 'results/seals.jsonl', 'results/storage.json', 'results/storage.json.sha256'):
                continue
            out.append(rel)
    return sorted(out)


CANONICAL = ('SD05_FREEZE.json', 'registry.json', 'SD05_FREEZE.csv', 'continuous-risk-exposure.json')


def write_sidecar(fp):
    """A sha256 sidecar in the campaign helper's format (`<sha256>  <basename>`), read-only; idempotent."""
    h = C.sha256_file(fp)
    line = f'{h}  {os.path.basename(fp)}\n'
    side = fp + '.sha256'
    if os.path.exists(side):
        with open(side) as f:
            if f.read() == line:
                return h
        raise Stop('integrity', f'{side} exists and does not match {os.path.basename(fp)} (a sealed record changed)')
    tmp = side + '.tmp'
    with open(tmp, 'w') as f:
        f.write(line)
    os.chmod(tmp, 0o444)
    os.replace(tmp, side)
    return h


def st_seal(a, ms):
    base = p(a.repo, STUDY)
    for name in CANONICAL:  # the canonical freeze: sha256 sidecars (PROTOCOL.md §9)
        write_sidecar(os.path.join(base, 'results', name))
    files = sealed_set(a.repo)
    lines = [f'{C.sha256_file(os.path.join(base, rel))}  {rel}\n' for rel in files]
    with open(os.path.join(base, 'CHECKSUMS.sha256'), 'w') as f:
        f.writelines(lines)
    ms.step()
    seals = []
    for rel in files:
        if rel.startswith('results/') or rel.startswith('freeze/') or rel in ('PROTOCOL.md', 'RULES.json'):
            fp = os.path.join(base, rel)
            os.chmod(fp, stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH)
            seals.append({'file': f'{STUDY}/{rel}', 'sha256': C.sha256_file(fp)})
    with open(os.path.join(base, 'results/seals.jsonl'), 'w') as f:
        f.writelines(json.dumps(s, sort_keys=True) + '\n' for s in seals)
    ms.step()
    print(json.dumps({'checksums': len(files), 'readOnly': len(seals)}))


def st_storage(a, ms):
    admit()
    base = p(a.repo, STUDY)
    total, count, big, forbidden = 0, 0, [], []
    by_dir = {}
    for dp, dns, fns in os.walk(base):
        for fn in fns:
            fp = os.path.join(dp, fn)
            rel = os.path.relpath(fp, base)
            n = os.path.getsize(fp)
            total += n
            count += 1
            top = rel.split('/')[0] if '/' in rel else '.'
            by_dir[top] = by_dir.get(top, 0) + n
            if n > 50 * 1024 * 1024:
                big.append(rel)
            if fn.endswith(FORBIDDEN_SUFFIXES) or fn in FORBIDDEN_NAMES:
                forbidden.append(rel)
    du = shutil.disk_usage(a.repo)
    rec = {'schema': 'msd1-sd05-storage/1', 'studyBytes': total, 'studyFiles': count, 'byTopDirectory': dict(sorted(by_dir.items())),
           'filesOver50MiB': big, 'forbiddenFiles': forbidden, 'diskFreeGiB': round(du.free / 2 ** 30, 1),
           'diskReserveGiB': 100, 'diskWarnGiB': 120, 'diskAdmission': 'admitted (helper disk-admit)',
           'note': 'SD05 writes only small JSON/CSV/Markdown records; no archive, dataset, market data or job state'}
    if big or forbidden:
        C.write_json(os.path.join(base, 'results/storage.json'), rec)
        raise Stop('integrity', f'unexpected bulk or forbidden files: {big + forbidden}')
    rec['warn'] = rec['diskFreeGiB'] < 120
    C.write_json(os.path.join(base, 'results/storage.json'), rec)
    ms.step()
    r = run([sys.executable, '-I', '-B', os.environ['MT_TOOL'], 'helper', 'seal', os.path.join(base, 'results/storage.json')], cwd=a.repo) \
        if os.environ.get('MT_TOOL') else None
    if r is not None and r.returncode != 0:
        raise Stop('integrity', f'helper seal failed: {r.stdout}{r.stderr}')
    ms.step()


def st_commit(a, ms):
    cid = os.environ.get('MT_CAMPAIGN_ID', 'manual')
    mark = COMMIT_MARK.format(cid=cid)
    branch = git(a.repo, 'rev-parse', '--abbrev-ref', 'HEAD')
    if branch != BRANCH:
        raise Stop('integrity', f'on branch {branch}, not {BRANCH}')
    head_msg = git(a.repo, 'log', '-1', '--format=%s')
    staged = git(a.repo, 'diff', '--cached', '--name-only')
    if staged and not all(any(s == c or s.startswith(c + '/') for c in COMMIT_PATHS) for s in staged.split('\n')):
        raise Stop('integrity', f'foreign staged changes: {staged[:300]}')
    git(a.repo, 'add', '--', *[c for c in COMMIT_PATHS if os.path.exists(p(a.repo, c))], f':(exclude){BUNDLE}')
    staged = git(a.repo, 'diff', '--cached', '--name-only')
    outside = [s for s in staged.split('\n') if s and not any(s == c or s.startswith(c + '/') for c in COMMIT_PATHS)]
    if outside or any(s.startswith(BUNDLE + '/') for s in staged.split('\n')):
        raise Stop('integrity', f'staged paths outside the task: {outside[:5]}')
    ms.step()
    if not staged:
        if head_msg.startswith(mark):  # a retry after the commit was made: no duplicate commit
            commit = git(a.repo, 'rev-parse', 'HEAD')
        else:
            raise Stop('integrity', 'nothing to commit and HEAD is not this campaign\'s commit')
    else:
        fz = C.read_json(p(a.repo, f'{RESULTS}/SD05_FREEZE.json'))
        nb = sum(1 for r in fz['freeze'] if r['slot'] == 'B')
        quotas = '/'.join(str(sum(1 for r in fz['freeze'] if r['slot'] == g)) for g in ('G1', 'G2', 'G3', 'G4', 'G5'))
        msg = (f'{mark}: {len(fz["freeze"])} compositions frozen ({nb} Shortlist B + {len(fz["freeze"]) - nb} additions '
               f'{quotas}), registry, continuous-risk '
               'and exposure analysis, independent verification, reports\n\nRetrospective, evidence-informed membership freeze '
               'from sealed SD04 records (PROTOCOL.md 1.0.0, RULES.json 1.0.0). No strategy evaluation, no GPU, no market '
               'data. Stops at Gate SD05; A05A is not begun.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n')
        r = subprocess.run(['git', '-C', a.repo, 'commit', '-q', '-F', '-'], input=msg, capture_output=True, text=True)
        if r.returncode != 0:
            raise Stop('integrity', f'git commit failed: {r.stderr.strip()[:300]}')
        commit = git(a.repo, 'rev-parse', 'HEAD')
        pause_point('commit-after-commit', a)
    os.makedirs(p(a.repo, BUNDLE), exist_ok=True)
    C.write_json(p(a.repo, f'{BUNDLE}/source-commit.json'), {'commit': commit, 'branch': BRANCH, 'campaign': cid,
                                                             'files': len(git(a.repo, 'show', '--name-only', '--format=', commit).split('\n'))})
    ms.step()
    print(json.dumps({'commit': commit}))


def _zip_dt(repo, commit):
    t = int(git(repo, 'log', '-1', '--format=%ct', commit))
    d = datetime.datetime.fromtimestamp(t, datetime.timezone.utc)
    return (d.year, d.month, d.day, d.hour, d.minute, d.second)


def verify_zip_tree(zpath):
    with tempfile.TemporaryDirectory(prefix='sd05-zip-') as d:
        with zipfile.ZipFile(zpath) as z:
            if z.testzip():
                return False, 'CRC'
            z.extractall(d)
        root = os.path.join(d, ZIP_TOP)
        rows = {}
        with open(os.path.join(root, 'MANIFEST.tsv')) as f:
            lines = f.read().splitlines()
        if lines[0] != 'path\tbytes\tsha256':
            return False, 'header'
        for ln in lines[1:]:
            rel, n, h = ln.split('\t')
            rows[rel] = (int(n), h)
        present = set()
        for dp, _dn, fns in os.walk(root):
            for fn in fns:
                present.add(os.path.relpath(os.path.join(dp, fn), root))
        present -= {'MANIFEST.tsv', 'SHA256SUMS'}
        if present != set(rows):
            return False, f'listed {len(rows)} vs present {len(present)}'
        for rel, (n, h) in rows.items():
            fp = os.path.join(root, rel)
            if os.path.getsize(fp) != n or C.sha256_file(fp) != h:
                return False, f'{rel} differs'
        return True, f'{len(rows)} files verified on fresh extraction'


def sd04_paths(repo):
    """The SD04 evidence the freeze is computed from: the pinned inputs and SD04's sealed checksum list."""
    rules = C.load_rules(repo)
    return [i['file'] for i in rules['inputs']] + [rules['sealedChecksums']]


def offline_reproduction(zpath):
    """Extract the ZIP afresh and rerun the selection and the continuous-risk analysis from the enclosed code and SD04
    evidence alone (no repository, no network); compare their content hashes with the enclosed results."""
    with tempfile.TemporaryDirectory(prefix='sd05-repro-') as d:
        with zipfile.ZipFile(zpath) as z:
            z.extractall(d)
        root = os.path.join(d, ZIP_TOP)
        tools = os.path.join(root, 'tools', 'multi-security-d1-pool', 'sd05')
        out = os.path.join(d, 'out')
        os.makedirs(out)
        env = {k: v for k, v in os.environ.items() if k != 'MT_PROGRESS_FILE'}
        steps = []
        for prog, argv in (('sd05_select.py', ['--repo', root, '--out', out]),
                           ('risk.py', ['--repo', root, '--freeze', out, '--out', out])):
            r = subprocess.run([sys.executable, '-I', '-B', os.path.join(tools, prog), *argv], capture_output=True, text=True,
                               env=env, cwd=d)
            steps.append({'program': prog, 'exit': r.returncode})
            if r.returncode != 0:
                return {'identical': False, 'steps': steps, 'why': (r.stdout + r.stderr)[-400:]}
        res = {}
        for name, keys in (('SD05_FREEZE.json', ('contentSha256', 'registryContentSha256')),
                           ('continuous-risk-exposure.json', ('contentSha256',))):
            enc = C.read_json(os.path.join(root, RESULTS, name))
            got = C.read_json(os.path.join(out, name))
            for k in keys:
                res[f'{name}:{k}'] = {'enclosed': enc[k], 'reproduced': got[k], 'equal': enc[k] == got[k]}
        files = {n: C.sha256_file(os.path.join(out, n)) == C.sha256_file(os.path.join(root, RESULTS, n))
                 for n in ('SD05_FREEZE.json', 'registry.json', 'SD05_FREEZE.csv', 'continuous-risk-exposure.json')}
        return {'identical': all(v['equal'] for v in res.values()) and all(files.values()), 'steps': steps, 'hashes': res,
                'byteIdenticalFiles': files,
                'command': f'python3 -I -B tools/multi-security-d1-pool/sd05/sd05_select.py --repo . --out OUT; '
                           f'python3 -I -B tools/multi-security-d1-pool/sd05/risk.py --repo . --freeze OUT --out OUT '
                           f'(run inside {ZIP_TOP}/)'}


def build_zip(a, commit, remote, src, zpath):
    listed = git(a.repo, 'ls-tree', '-r', '--name-only', commit, '--', *PACKAGE_PATHS, *sd04_paths(a.repo)).split('\n')
    listed = sorted(x for x in listed if x and not x.startswith(BUNDLE + '/'))
    with tempfile.TemporaryDirectory(prefix='sd05-pkg-', dir=os.environ.get('MT_STAGE_DIR')) as d:
        stage = os.path.join(d, ZIP_TOP)
        os.makedirs(stage)
        for rel in listed:
            if os.path.basename(rel).endswith(FORBIDDEN_SUFFIXES) or os.path.basename(rel) in FORBIDDEN_NAMES:
                raise Stop('integrity', f'forbidden file in the package: {rel}')
            r = subprocess.run(['git', '-C', a.repo, 'cat-file', 'blob', f'{commit}:{rel}'], capture_output=True)
            if r.returncode != 0:
                raise Stop('integrity', f'git cat-file {commit}:{rel} failed')
            fp = os.path.join(stage, rel)
            os.makedirs(os.path.dirname(fp), exist_ok=True)
            with open(fp, 'wb') as f:
                f.write(r.stdout)
        fz = C.read_json(os.path.join(stage, RESULTS, 'SD05_FREEZE.json'))
        rk = C.read_json(os.path.join(stage, RESULTS, 'continuous-risk-exposure.json'))
        n_sd04 = len(sd04_paths(a.repo))
        ident = (f'MSD1-SD05 handoff (final)\nstudy: {STUDY}\nbranch: {BRANCH}\nsource commit: {commit}\n'
                 f'remote branch at packaging: {remote} (equal to the source commit; push evidence verified)\n'
                 f'campaign: {src["campaign"]}\nfreeze content sha256: {fz["contentSha256"]}\n'
                 f'registry content sha256: {fz["registryContentSha256"]}\ncontinuous-risk content sha256: {rk["contentSha256"]}\n'
                 f'files from the commit: {len(listed)} ({", ".join(PACKAGE_PATHS)}; and the {n_sd04 - 1} pinned SD04 inputs with '
                 'SD04 CHECKSUMS.sha256)\n'
                 'offline reproduction: inside this directory run\n'
                 '  python3 -I -B tools/multi-security-d1-pool/sd05/sd05_select.py --repo . --out OUT\n'
                 '  python3 -I -B tools/multi-security-d1-pool/sd05/risk.py --repo . --freeze OUT --out OUT\n'
                 '  (the packaging stage ran exactly this on a fresh extraction; bundle/package.json records the result)\n'
                 'not enclosed: SD04\'s C24 round records results/C24/{A,B,C} (988 files, about 73 MB, already compressed) that the '
                 'independent verifier cross-checks raw; they are at the source commit, each pinned by the enclosed SD04 '
                 'CHECKSUMS.sha256; market data, datasets, job state, credentials; earlier handoffs; the delivery record (written '
                 'after the gate, kept beside this ZIP)\nscope: retrospective composition freeze; no strategy evaluation; stops at '
                 'Gate SD05\n')
        with open(os.path.join(stage, 'IDENTITY.txt'), 'w') as f:
            f.write(ident)
        rows = []
        for dp, _dn, fns in os.walk(stage):
            for fn in fns:
                fp = os.path.join(dp, fn)
                rows.append((os.path.relpath(fp, stage), os.path.getsize(fp), C.sha256_file(fp)))
        rows.sort()
        with open(os.path.join(stage, 'SHA256SUMS'), 'w') as f:
            f.writelines(f'{h}  {rel}\n' for rel, _n, h in rows)
        with open(os.path.join(stage, 'MANIFEST.tsv'), 'w') as f:
            f.write('path\tbytes\tsha256\n')
            f.writelines(f'{rel}\t{n}\t{h}\n' for rel, n, h in rows)
        dt = _zip_dt(a.repo, commit)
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


def st_package(a, ms):
    admit()
    src = C.read_json(p(a.repo, f'{BUNDLE}/source-commit.json'))
    commit = src['commit']
    ev = C.read_json(p(a.repo, f'{BUNDLE}/push-evidence.json'))
    remote = (git(a.repo, 'ls-remote', 'origin', f'refs/heads/{BRANCH}').split('\t') or [''])[0]
    if not ev.get('verified') or ev.get('localCommit') != commit or ev.get('remoteCommit') != commit or remote != commit:
        raise Stop('integrity', f'the remote branch is at {remote}, not the source commit {commit}')
    zpath = p(a.repo, f'{BUNDLE}/{ZIP_NAME}')
    reused = False
    if os.path.exists(zpath):
        ok, why = verify_zip_tree(zpath)
        ident = ''
        if ok:
            with zipfile.ZipFile(zpath) as z:
                ident = z.read(f'{ZIP_TOP}/IDENTITY.txt').decode()
        if ok and f'source commit: {commit}\n' in ident:  # a retry after the ZIP was built: verified and reused, never rebuilt
            reused = True
        else:
            aside = f'{zpath}.rejected-{datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")}'
            os.replace(zpath, aside)  # never overwritten, never deleted: kept aside for review
    ms.step()
    if not reused:
        build_zip(a, commit, remote, src, zpath)
    pause_point('package-after-zip', a)
    ok, why = verify_zip_tree(zpath)
    if not ok:
        raise Stop('integrity', f'the ZIP does not verify on fresh extraction: {why}')
    ms.step()
    repro = offline_reproduction(zpath)
    if not repro['identical']:
        raise Stop('integrity', f'the enclosed evidence does not reproduce the freeze offline: {json.dumps(repro)[:400]}')
    with zipfile.ZipFile(zpath) as z:
        n = len(z.infolist())
    C.write_json(p(a.repo, f'{BUNDLE}/package.json'), {
        'schema': 'msd1-sd05-package/1', 'zip': f'{BUNDLE}/{ZIP_NAME}', 'bytes': os.path.getsize(zpath), 'sha256': C.sha256_file(zpath),
        'entries': n, 'files': n - 2, 'sourceCommit': commit, 'remoteAtPackaging': remote, 'verification': why,
        'offlineReproduction': repro, 'reused': reused})
    ms.step()
    print(json.dumps({'zip': zpath, 'sha256': C.sha256_file(zpath), 'entries': n, 'reused': reused}))


def st_push(a, ms):
    tool = os.environ.get('MT_TOOL')
    if not tool:
        raise Stop('integrity', 'push runs only inside the campaign (MT_TOOL: the campaign\'s own tool snapshot)')
    commit = C.read_json(p(a.repo, f'{BUNDLE}/source-commit.json'))['commit']
    if git(a.repo, 'rev-parse', f'refs/heads/{BRANCH}') != commit:
        raise Stop('integrity', 'the branch moved after the commit stage')
    r = run([sys.executable, '-I', '-B', tool, 'helper', 'git-push', '--repo', a.repo, '--branch', BRANCH,
             '--evidence', p(a.repo, f'{BUNDLE}/push-evidence.json')], cwd=a.repo)
    print(r.stdout.strip())
    ms.step()
    if r.returncode == 75:
        raise Stop('transient', f'push: network failure persisted: {r.stderr.strip()[-300:]}')
    if r.returncode == 65:
        raise Stop('protocol', f'push rejected (an owner decision; never forced): {r.stderr.strip()[-300:]}')
    if r.returncode != 0:
        raise Stop('integrity', f'push helper exit {r.returncode}')


STAGES = {'boundary': (st_boundary, 1), 'preflight': (st_preflight, 3), 'select': (st_select, 1), 'risk': (st_risk, 1),
          'verify': (st_verify, 3), 'report': (st_report, 2), 'seal': (st_seal, 2), 'storage': (st_storage, 2),
          'commit': (st_commit, 2), 'push': (st_push, 1), 'package': (st_package, 3)}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('stage', choices=sorted(STAGES))
    ap.add_argument('--repo', required=True)
    ap.add_argument('--node', default='/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node')
    ap.add_argument('--expect', choices=('production', 'rules'), default='production')
    ap.add_argument('--skip-standard-preflight', action='store_true', help='synthetic rehearsal only')
    a = ap.parse_args(argv)
    a.repo = os.path.abspath(a.repo)
    fn, total = STAGES[a.stage]
    ms = Milestones(a.stage, total)
    try:
        pause_point(f'{a.stage}-start', a)
        if a.stage not in ('boundary', 'commit', 'push', 'package'):
            admit()
        fn(a, ms)
    except Stop as e:
        print(f'{a.stage}: {e.kind.upper()}: {e.why}', file=sys.stderr)
        usage_zero()
        return EXIT[e.kind]
    except (C.Sd05Error, ValueError, OSError, KeyError) as e:
        print(f'{a.stage}: INTEGRITY: {e!r}', file=sys.stderr)
        usage_zero()
        return EXIT['integrity']
    usage_zero()
    return 0


if __name__ == '__main__':
    sys.exit(main())
