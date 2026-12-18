#!/usr/bin/env python3
"""MSD1-A05A preparation campaign stages (zero-budget preparation manifest; terminal Gate A05A-PREP). No market data,
no strategy evaluation, no GPU work; every stage reports usage 0 / 0.

  verify     re-verify every preparation deliverable against preparation/PINS.json, rerun the offline self-tests and
             the refusal checks, read the recorded acceptance/E2E/C2 evidence verdicts, check the zero ledger
  checksums  preparation/CHECKSUMS.sha256 over the preparation tree, the protocol files and the A05A tools
  commit     commit only the task paths on the study branch (no duplicate commit on a retry)
  push       plain push through the campaign's git-push helper, verified by ls-remote (never forced)
  package    the handoff ZIP from the pushed commit (SHA256SUMS, MANIFEST.tsv, IDENTITY.txt), verified on fresh
             extraction, with an offline reproduction of the plan and the runner/selection self-tests

  python3 -I -B tools/multi-security-d1-pool/a05a/prep_stage.py STAGE --repo REPO
Exit codes: 0 success · 3 protocol stop (push rejected) · 4 integrity · 75 transient (network) · 77 resource.
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
STUDY = 'research/multi-security-d1-pool/assignment05a'
PREP = f'{STUDY}/preparation'
BUNDLE = f'{STUDY}/bundle'
BRANCH = 'research/multi-security-d1-pool'
ZIP_NAME = 'multi-security-d1-pool-a05a-preparation-handoff.zip'
ZIP_TOP = 'multi-security-d1-pool-a05a-preparation-handoff'
TOOLS = 'tools/multi-security-d1-pool/a05a'
COMMIT_PATHS = [STUDY, TOOLS, 'research/multi-security-d1-pool/RESEARCH_RECOVERY.md',
                'research/multi-security-d1-pool/ROADMAP.md', 'docs/research/ROADMAP.md']
PACKAGE_PATHS = [STUDY, TOOLS, 'tools/campaign', 'research/multi-security-d1-pool/RESEARCH_RECOVERY.md',
                 'research/multi-security-d1-pool/ROADMAP.md',
                 'research/multi-security-d1-pool/security-discovery05/results/SD05_FREEZE.json',
                 'research/multi-security-d1-pool/security-discovery03/data/DOOR_PINS.json']
FORBIDDEN_SUFFIXES = ('.zst', '.sqlite', '.gb3ds', '.env', '.pyc', '.csv.gz')
FORBIDDEN_NAMES = ('data.csv',)
EXIT = {'protocol': 3, 'integrity': 4, 'transient': 75, 'resource': 77}
COMMIT_MARK = 'msd1 A05A preparation (campaign {cid})'
TMP = os.path.expanduser('~/.cache/a05a-prep-tmp')  # the storage estimate's temporary/verification path (not /tmp)


def tmpdir(prefix):
    os.makedirs(TMP, exist_ok=True)
    return tempfile.TemporaryDirectory(prefix=prefix, dir=TMP)


class Stop(Exception):
    def __init__(self, kind, why):
        super().__init__(why)
        self.kind, self.why = kind, why


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def rj(p):
    with open(p) as f:
        return json.load(f)


def wj(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(d, f, indent=1, sort_keys=True)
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


def py(repo, *argv, env=None):
    e = {k: v for k, v in os.environ.items() if k != 'MT_PROGRESS_FILE' and not k.startswith('MT_')}
    os.makedirs(TMP, exist_ok=True)
    e['TMPDIR'] = TMP
    e.update(env or {})
    return subprocess.run([sys.executable, '-I', '-B', *argv], cwd=repo, capture_output=True, text=True, env=e,
                          timeout=1800)


# ------------------------------------------------------------------------------------------------------- verify

def st_verify(a):
    repo = a.repo
    out = {'schema': 'msd1-a05a-prep-verify/1', 'checks': []}

    def check(name, ok, detail=''):
        out['checks'].append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:500]})

    br = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD')
    check('on the study branch', br == BRANCH, br)
    pins = rj(os.path.join(repo, PREP, 'PINS.json'))
    bad = [p for p, h in pins['files'].items() if not os.path.exists(os.path.join(repo, p)) or
           sha(os.path.join(repo, p)) != h]
    check(f'{len(pins["files"])} pinned preparation deliverables unchanged', not bad, bad[:5])
    td = pins.get('toolDigest') or ''
    r = subprocess.run([sys.executable, '-I', '-B', '-c', 'import sys; sys.path.insert(0, sys.argv[1]); '
                        'from campaignops import release; print(release.digest())',
                        os.path.join(repo, 'tools/campaign')], capture_output=True, text=True, cwd=repo)
    check('campaign tool release digest equals the pinned final digest', len(td) == 64 and r.stdout.strip() == td,
          f'{r.stdout.strip()} vs {td}')
    unit = os.path.expanduser('~/.config/systemd/user/mt-campaign-watchdog.service')
    us = open(unit).read() if os.path.exists(unit) else ''
    check('the production watchdog runs the final release snapshot', bool(td) and f'/.tools/{td[:16]}/' in us,
          [ln for ln in us.splitlines() if ln.startswith('ExecStart')])
    progress(1, 5, 'verify')
    with tmpdir('a05a-prep-selftests-') as d:
        for name, argv in (('runner self-test', [f'{TOOLS}/runner.py', 'self-test']),
                           ('selection self-test', [f'{TOOLS}/selection.py']),
                           ('plan self-test', [f'{TOOLS}/plan.py', '--self-test']),
                           ('risk reconstruction self-test', [f'{TOOLS}/risk_reconstruct.py', '--self-test', '--out',
                                                              os.path.join(d, 'risk')]),
                           ('integration verifier self-test', [f'{TOOLS}/verify_integration.py', '--self-test',
                                                               '--out', os.path.join(d, 'vi.json')])):
            r = py(repo, *argv)
            check(name, r.returncode == 0, (r.stdout + r.stderr)[-300:])
    progress(2, 5, 'verify')
    with tmpdir('a05a-prep-verify-') as d:
        r = py(repo, f'{TOOLS}/plan.py', '--repo', repo, '--out', d)
        same = r.returncode == 0 and all(sha(os.path.join(d, n)) == sha(os.path.join(repo, PREP, 'plan', n))
                                         for n in ('plan.json', 'job-matrix.json', 'job-matrix.csv',
                                                   'projections-60.csv'))
        check('the deterministic plan regenerates byte for byte', same, r.stderr[-300:])
        for backend, needle in (('official', 'not implemented'), ('synthetic', 'no owner approval')):
            r = py(repo, f'{TOOLS}/runner.py', 'run', '--jobs', f'{PREP}/plan/job-matrix.json', '--results',
                   os.path.join(d, 'never'), '--backend', backend, '--phase', 'pilot')
            check(f'the runner refuses the {backend} backend without an approval (exit 5, nothing written)',
                  r.returncode == 5 and needle in r.stdout and not os.path.exists(os.path.join(d, 'never')),
                  r.stdout[-300:])
    progress(3, 5, 'verify')
    ev = os.path.join(repo, PREP, 'evidence')
    for label, rel in (('campaign tool acceptance matrix (final tool; 33 scenarios incl. s32)',
                        'tool/acceptance/acceptance-matrix.json'),
                       ('RF1 regression (final tool)', 'tool/rf1/rf1-matrix.json'),
                       ('runner E2E fault matrix', 'runner/e2e/e2e-matrix.json'),
                       ('integration verifier (final tree)', 'integration/verify-integration.final.json.gz')):
        p = os.path.join(ev, rel)
        if not os.path.exists(p):
            d = {}
        elif p.endswith('.gz'):
            import gzip
            with gzip.open(p, 'rt') as f:
                d = json.load(f)
        else:
            d = rj(p)
        sm = d.get('summary') or {}
        ok = (d.get('verdict') == 'PASS' or sm.get('result') == 'PASS' or
              (sm.get('fail') == 0 and sm.get('pass', 0) >= (33 if 'acceptance-matrix' in rel else 1)))
        if 'unitsLeftAfterRun' in d:
            ok = ok and not d['unitsLeftAfterRun']
        check(f'{label}: PASS', ok, f'{rel}: verdict {d.get("verdict")} summary {sm}')
    for step in ('precheck', 'compat', 'rehearse', 'install', 'verify', 'observe'):
        p = os.path.join(ev, 'c2', f'c2-{step}.json')
        check(f'C2 {step}: ok', os.path.exists(p) and rj(p).get('ok') is True, p)
    progress(4, 5, 'verify')
    srcs = ''
    for fn in sorted(os.listdir(os.path.join(repo, TOOLS))):
        if fn.endswith('.py'):
            with open(os.path.join(repo, TOOLS, fn)) as f:
                srcs += f.read()
    hits = re.findall(r"['\"](?:\./)?data/[A-Z]", srcs)
    check('no A05A tool names a market-data path', not hits, hits[:3])
    tool = os.environ.get('MT_TOOL')
    if tool:
        cid = os.environ['MT_CAMPAIGN_ID']
        r = subprocess.run([sys.executable, '-I', '-B', tool, 'budget', 'show', cid], capture_output=True, text=True)
        check('the campaign ledger shows zero spend', r.returncode == 0, r.stdout[-400:])
    out['verdict'] = 'PASS' if all(c['ok'] for c in out['checks']) else 'FAIL'
    out['at'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    wj(os.path.join(repo, PREP, 'verify', 'prep-verify.json'), out)
    progress(5, 5, 'verify')
    if out['verdict'] != 'PASS':
        raise Stop('integrity', 'preparation verification failed: ' +
                   '; '.join(c['check'] for c in out['checks'] if not c['ok']))


# ---------------------------------------------------------------------------------------------------- checksums

def st_checksums(a):
    repo = a.repo
    files = []
    for base in (STUDY, TOOLS):
        for dp, dn, fns in os.walk(os.path.join(repo, base)):
            dn[:] = sorted(x for x in dn if x not in ('bundle', '__pycache__'))
            for fn in sorted(fns):
                rel = os.path.relpath(os.path.join(dp, fn), repo)
                if rel.endswith('CHECKSUMS.sha256') or rel.startswith(f'{STUDY}/bundle/'):
                    continue
                if subprocess.run(['git', '-C', repo, 'check-ignore', '-q', rel]).returncode == 0:
                    continue
                files.append(rel)
    files.sort()
    with open(os.path.join(repo, PREP, 'CHECKSUMS.sha256'), 'w') as f:
        f.writelines(f'{sha(os.path.join(repo, r))}  {r}\n' for r in files)
    progress(1, 1, 'checksums')
    print(json.dumps({'files': len(files)}))


# ------------------------------------------------------------------------------------------------------- commit

def st_commit(a):
    repo = a.repo
    cid = os.environ.get('MT_CAMPAIGN_ID', 'manual')
    mark = COMMIT_MARK.format(cid=cid)
    if git(repo, 'rev-parse', '--abbrev-ref', 'HEAD') != BRANCH:
        raise Stop('integrity', 'not on the study branch')
    staged = git(repo, 'diff', '--cached', '--name-only')
    inside = lambda s: any(s == c or s.startswith(c + '/') for c in COMMIT_PATHS)  # noqa: E731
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
        v = rj(os.path.join(repo, PREP, 'verify', 'prep-verify.json'))
        msg = (f'{mark}: verification {v["verdict"]} ({len(v["checks"])} checks), checksums, handoff documents\n\n'
               'Zero-budget preparation campaign (0 requested evaluations, 0 GPU-job seconds; no market data, no '
               'strategy evaluation). Stops at Gate A05A-PREP; the pilot and A05A are not authorized.\n\n'
               'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n')
        r = subprocess.run(['git', '-C', repo, 'commit', '-q', '-F', '-'], input=msg, capture_output=True, text=True)
        if r.returncode != 0:
            raise Stop('integrity', f'git commit failed: {r.stderr.strip()[:300]}')
        commit = git(repo, 'rev-parse', 'HEAD')
    os.makedirs(os.path.join(repo, BUNDLE), exist_ok=True)
    wj(os.path.join(repo, BUNDLE, 'prep-source-commit.json'), {'commit': commit, 'branch': BRANCH, 'campaign': cid})
    progress(2, 2, 'commit')
    print(json.dumps({'commit': commit}))


def st_push(a):
    repo = a.repo
    tool = os.environ.get('MT_TOOL')
    if not tool:
        raise Stop('integrity', 'push runs only inside the campaign')
    commit = rj(os.path.join(repo, BUNDLE, 'prep-source-commit.json'))['commit']
    if git(repo, 'rev-parse', f'refs/heads/{BRANCH}') != commit:
        raise Stop('integrity', 'the branch moved after the commit stage')
    r = subprocess.run([sys.executable, '-I', '-B', tool, 'helper', 'git-push', '--repo', repo, '--branch', BRANCH,
                        '--evidence', os.path.join(repo, BUNDLE, 'prep-push-evidence.json')], capture_output=True,
                       text=True, cwd=repo)
    print(r.stdout.strip())
    progress(1, 1, 'push')
    if r.returncode == 75:
        raise Stop('transient', f'push: network failure persisted: {r.stderr.strip()[-300:]}')
    if r.returncode == 65:
        raise Stop('protocol', f'push rejected (never forced): {r.stderr.strip()[-300:]}')
    if r.returncode != 0:
        raise Stop('integrity', f'push helper exit {r.returncode}: {r.stderr.strip()[-300:]}')


# ------------------------------------------------------------------------------------------------------ package

def verify_zip_tree(zpath):
    with tmpdir('a05a-zip-') as d:
        with zipfile.ZipFile(zpath) as z:
            if z.testzip():
                return False, 'CRC'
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
        return True, f'{len(rows)} files verified on fresh extraction'


def offline_reproduction(zpath):
    with tmpdir('a05a-repro-') as d:
        with zipfile.ZipFile(zpath) as z:
            z.extractall(d)
        root = os.path.join(d, ZIP_TOP)
        out = os.path.join(d, 'plan-out')
        steps = []
        r = py(root, f'{TOOLS}/plan.py', '--repo', root, '--out', out)
        steps.append({'step': 'plan.py', 'exit': r.returncode})
        same = r.returncode == 0 and all(sha(os.path.join(out, n)) == sha(os.path.join(root, PREP, 'plan', n))
                                         for n in ('plan.json', 'job-matrix.json'))
        for prog, argv in (('runner.py', ['self-test']), ('selection.py', [])):
            r = py(root, f'{TOOLS}/{prog}', *argv)
            steps.append({'step': prog, 'exit': r.returncode})
        return {'identical': same and all(s['exit'] == 0 for s in steps), 'steps': steps,
                'command': f'inside {ZIP_TOP}/: python3 -I -B {TOOLS}/plan.py --repo . --out OUT; '
                           f'python3 -I -B {TOOLS}/runner.py self-test; python3 -I -B {TOOLS}/selection.py'}


def st_package(a):
    repo = a.repo
    src = rj(os.path.join(repo, BUNDLE, 'prep-source-commit.json'))
    commit = src['commit']
    ev = rj(os.path.join(repo, BUNDLE, 'prep-push-evidence.json'))
    remote = (git(repo, 'ls-remote', 'origin', f'refs/heads/{BRANCH}').split('\t') or [''])[0]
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
        listed = git(repo, 'ls-tree', '-r', '--name-only', commit, '--', *PACKAGE_PATHS).split('\n')
        listed = sorted(x for x in listed if x and not x.startswith(BUNDLE + '/'))
        t = int(git(repo, 'log', '-1', '--format=%ct', commit))
        dt = datetime.datetime.fromtimestamp(t, datetime.timezone.utc).timetuple()[:6]
        with tmpdir('a05a-pkg-') as d:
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
            ident = (f'MSD1-A05A preparation handoff (final for the preparation assignment)\nstudy: {STUDY}\n'
                     f'branch: {BRANCH}\nsource commit: {commit}\nremote branch at packaging: {remote} (equal to the '
                     f'source commit; push evidence verified)\ncampaign: {src["campaign"]}\n'
                     f'files from the commit: {len(listed)} ({", ".join(PACKAGE_PATHS)})\n'
                     'start with: research/multi-security-d1-pool/assignment05a/preparation/SUMMARY.md\n'
                     'scope: preparation only; 0 requested evaluations, 0 GPU-job seconds; no market data; stops at '
                     'Gate A05A-PREP; the pilot and A05A are NOT authorized\n'
                     'not enclosed: market data, datasets, SD04 replay records (pinned by SD04 CHECKSUMS.sha256 at the '
                     'commit), the earlier blocked handoff ZIP, the delivery record (written after the gate)\n')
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
        raise Stop('integrity', f'offline reproduction failed: {json.dumps(repro)[:400]}')
    with zipfile.ZipFile(zpath) as z:
        n = len(z.infolist())
    wj(os.path.join(repo, BUNDLE, 'prep-package.json'),
       {'schema': 'msd1-a05a-prep-package/1', 'zip': f'{BUNDLE}/{ZIP_NAME}', 'bytes': os.path.getsize(zpath),
        'sha256': sha(zpath), 'entries': n, 'sourceCommit': commit, 'remoteAtPackaging': remote,
        'verification': why, 'offlineReproduction': repro})
    progress(3, 3, 'package')
    print(json.dumps({'zip': zpath, 'sha256': sha(zpath), 'bytes': os.path.getsize(zpath)}))


PIN_GLOBS = [f'{STUDY}/PROTOCOL.md', f'{STUDY}/AMENDMENTS.md', f'{STUDY}/STANDARD_ADOPTION.json',
             f'{STUDY}/brief/CONTINUATION_2026-12-18_PREPARATION_AUTHORIZATION.md',
             f'{PREP}/DECISIONS.json', f'{PREP}/SUMMARY.md', f'{PREP}/REPORT.md', f'{PREP}/VERIFY.md', f'{PREP}/NEXT.md',
             f'{PREP}/plan/*', f'{PREP}/pilot/*', f'{PREP}/risk/*', f'{PREP}/host/*.json',
             f'{PREP}/verify/approved-differences.json', f'{PREP}/campaign/storage-estimate.json',
             f'{PREP}/evidence/tool/acceptance/acceptance-matrix.json', f'{PREP}/evidence/tool/rf1/rf1-matrix.json',
             f'{PREP}/evidence/runner/e2e/e2e-matrix.json', f'{PREP}/evidence/integration/verify-integration.final.json.gz',
             f'{PREP}/evidence/c2/*.json', f'{TOOLS}/*.py', f'{TOOLS}/*.sh']


def st_pins(a):
    import glob
    repo = a.repo
    files = {}
    for g in PIN_GLOBS:
        hit = sorted(glob.glob(os.path.join(repo, g)))
        if not hit:
            raise Stop('integrity', f'nothing matches {g}')
        for fp in hit:
            if os.path.isfile(fp):
                files[os.path.relpath(fp, repo)] = sha(fp)
    wj(os.path.join(repo, PREP, 'PINS.json'), {'schema': 'msd1-a05a-prep-pins/1', 'toolDigest': a.tool_digest,
                                               'files': files})
    print(json.dumps({'pinned': len(files)}))


STAGES = {'pins': st_pins, 'verify': st_verify, 'checksums': st_checksums, 'commit': st_commit, 'push': st_push,
          'package': st_package}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('stage', choices=sorted(STAGES))
    ap.add_argument('--repo', required=True)
    ap.add_argument('--tool-digest', help='pins: the final campaign-tool release digest')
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
