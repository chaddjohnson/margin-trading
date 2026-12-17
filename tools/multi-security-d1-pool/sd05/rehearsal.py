"""MSD1-SD05 runner integration rehearsal (brief §4.5): the SAME stage code and manifest builder as the production
campaign, on real systemd user units, against SYNTHETIC fixture repositories (tests/fixture.py; no market data, no
evaluation) with a local bare remote, under a temporary campaign root, a distinct unit prefix (mtcsdr) and a transient
watchdog. Nothing here touches the production root, the study branch or its remote.

Scenarios: R1 ordinary completion and verified downstream delivery · R2 interruption and recovery without duplicate
work (worker killed after its commit, and after its ZIP) · R3 corrupted trailing evidence rejected (a truncated
record read by the next stage) · R4 a completed stage's evidence altered before the gate (re-verification) · R5 storage
refusal (disk admission) · across all: truthful accounting (zero evaluations / GPU) and advancing progress.

usage: python3 -I -B rehearsal.py --evidence DIR [--keep] [--only R1,R2,…]
exit: 0 every check passed · 1 a check failed · 2 harness error
"""
import argparse
import datetime
import json
import os
import shutil
import subprocess
import sys
import time
import traceback
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
CAMPAIGN = os.path.join(REPO, 'tools', 'campaign', 'campaign.py')
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'tests'))
import campaign_stage as CS  # noqa: E402
import fixture as FX  # noqa: E402
import sd05common as C  # noqa: E402

PY = '/usr/bin/python3'
PREFIX = 'mtcsdr'
CODE = ['sd05common.py', 'sd05_select.py', 'risk.py', 'verify_independent.py', 'determinism.py', 'tables.py', 'campaign_stage.py',
        'make_manifest.py', 'rehearsal.py', 'tests/fixture.py', 'tests/test_sd05.py']


def utc():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def sh(cmd, cwd=None, check=True, env=None, inp=None):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, env=env, input=inp, timeout=600)
    if check and r.returncode != 0:
        raise RuntimeError(f'{" ".join(cmd)} → {r.returncode}: {r.stdout[-800:]}{r.stderr[-800:]}')
    return r


class Run:
    def __init__(self, base, evidence):
        self.base, self.evidence = base, evidence
        self.root = os.path.join(base, 'root')
        os.makedirs(self.root, exist_ok=True)
        self.wd_unit = f'{PREFIX}-wd-{os.path.basename(base)}'.replace('T', 't').replace('Z', 'z')
        self.results = []

    def cli(self, *args, check=True):
        return sh([PY, '-I', '-B', CAMPAIGN, '--root', self.root] + [str(x) for x in args], check=check)

    def status(self, cid):
        return json.loads(self.cli('status', cid, '--json').stdout)

    def raw_status(self, cid):
        return C.read_json(os.path.join(self.root, cid, 'status.json'))

    def events(self, cid):
        out = []
        with open(os.path.join(self.root, cid, 'events.jsonl')) as f:
            for ln in f:
                if ln.strip():
                    out.append(json.loads(ln))
        return out

    def wait(self, fn, timeout, what):
        t0 = time.time()
        while time.time() - t0 < timeout:
            v = fn()
            if v:
                return v
            time.sleep(0.5)
        raise RuntimeError(f'timeout after {timeout} s waiting for {what}')

    def until(self, cid, fn, timeout, what):
        """Wait for fn(), but fail at once if the campaign ends first (a harness wait never outlives a dead campaign)."""
        def probe():
            if fn():
                return True
            st = self.state(cid)
            if st in ('failed', 'blocked', 'stopped', 'complete'):
                raise RuntimeError(f'{cid} reached {st} while waiting for {what}: {self.raw_status(cid).get("stateReason")}')
            return False
        return self.wait(probe, timeout, what)

    def state(self, cid):
        try:
            return self.raw_status(cid).get('state')
        except (OSError, ValueError):
            return None

    def units(self, cid):
        r = sh(['systemctl', '--user', 'list-units', f'{PREFIX}-{cid}-*', '--all', '--no-legend', '--plain'], check=False)
        return [ln.split()[0] for ln in r.stdout.splitlines() if ln.strip() and ln.split()[2] in ('active', 'activating', 'deactivating')]

    # ----- fixture repository with a bare remote -----
    def make_repo(self, name):
        d = os.path.join(self.base, name)
        repo, remote = os.path.join(d, 'repo'), os.path.join(d, 'remote.git')
        FX.write_repo(repo)
        tdst = os.path.join(repo, 'tools', 'multi-security-d1-pool', 'sd05')
        os.makedirs(os.path.join(tdst, 'tests'))
        for c in CODE:
            shutil.copyfile(os.path.join(HERE, c), os.path.join(tdst, c))
        for rel, text in (('research/multi-security-d1-pool/RESEARCH_RECOVERY.md', '# synthetic checkpoint (rehearsal fixture)\n'),
                          ('research/multi-security-d1-pool/ROADMAP.md', '# synthetic study roadmap (rehearsal fixture)\n'),
                          ('docs/research/ROADMAP.md', '# synthetic roadmap (rehearsal fixture)\n')):
            os.makedirs(os.path.dirname(os.path.join(repo, rel)), exist_ok=True)
            with open(os.path.join(repo, rel), 'w') as f:
                f.write(text)
        # reports quoting this fixture's results, from a dry run in a scratch copy (what the production prose does)
        scratch = os.path.join(d, 'dryrun')
        shutil.copytree(repo, scratch)
        res = os.path.join(scratch, CS.RESULTS)
        for prog, argv in (('sd05_select.py', ['--repo', scratch, '--out', res]),
                           ('risk.py', ['--repo', scratch, '--freeze', res, '--out', res]),
                           ('verify_independent.py', ['--repo', scratch, '--freeze', res, '--risk', res, '--out',
                                                      os.path.join(res, 'verification.json'), '--expect', 'rules'])):
            sh([PY, '-I', '-B', os.path.join(HERE, prog)] + argv)
        toks = CS.required_tokens(scratch)
        for name, t in toks.items():
            with open(os.path.join(repo, CS.STUDY, name), 'w') as f:
                f.write(f'# {name} (synthetic rehearsal fixture)\n\n' + '\n'.join(f'- {x}' for x in t) + '\n')
        shutil.rmtree(scratch)
        sh(['git', 'init', '-q', '-b', CS.BRANCH, repo])
        sh(['git', '-C', repo, 'config', 'user.name', 'SD05 rehearsal'])
        sh(['git', '-C', repo, 'config', 'user.email', 'rehearsal@invalid.example'])
        # the reports are part of the work the campaign commits; everything else is the fixture's starting state
        sh(['git', '-C', repo, 'add', '-A', '--', '.', f':(exclude){CS.STUDY}/SUMMARY.md', f':(exclude){CS.STUDY}/REPORT.md',
            f':(exclude){CS.STUDY}/VERIFY.md', f':(exclude){CS.STUDY}/NEXT.md'])
        sh(['git', '-C', repo, 'commit', '-q', '-m', 'synthetic fixture'])
        sh(['git', 'init', '-q', '--bare', remote])
        sh(['git', '-C', repo, 'remote', 'add', 'origin', remote])
        sh(['git', '-C', repo, 'push', '-q', '-u', 'origin', CS.BRANCH])
        return repo, remote

    def launch(self, name, env=()):
        cid = f'sd05r-{name.lower()}'
        repo, remote = self.make_repo(name)
        man = os.path.join(self.base, f'{cid}.manifest.json')
        sh([PY, '-I', '-B', os.path.join(repo, 'tools/multi-security-d1-pool/sd05/make_manifest.py'), '--mode', 'rehearsal',
            '--repo', repo, '--out', man, '--campaign', cid, '--fast'] + [x for kv in env for x in ('--env', kv)])
        self.cli('init', man)
        self.cli('start', cid)
        return cid, repo, remote

    # ----- shared checks -----
    def common(self, sc, cid, repo, expect_progress=True):
        st = self.raw_status(cid)
        ev = self.events(cid)
        b = json.loads(self.cli('budget', 'show', cid).stdout)
        spent, caps = b.get('spent') or {}, b.get('caps') or {}
        sc.check('accounting: caps 0/0, zero evaluations and zero GPU time charged, no open reservation, no incident',
                 caps == {'evaluations': 0, 'gpuJobSeconds': 0} and all(float(v) == 0 for v in spent.values())
                 and not b.get('open') and not b.get('incidents'), f'caps {caps} spent {spent} open {b.get("open")}')
        mono, rows = True, 0
        for sid, s in st['stages'].items():
            for at in s.get('attempts', []):
                pf = os.path.join(self.root, cid, 'stages', sid, f'a{at["attempt"]}', 'progress.jsonl')
                if not os.path.exists(pf):
                    continue
                last = None
                with open(pf) as f:
                    for ln in f:
                        r = json.loads(ln)
                        if r.get('kind') == 'progress' and r.get('unit') == 'steps':
                            rows += 1
                            if last is not None and r['done'] <= last:
                                mono = False
                            last = r['done']
        sc.check('progress: milestones strictly increasing within every attempt; no non-monotonic event' +
                 ('' if expect_progress else ' (none expected: refused before any work)'),
                 mono and (rows > 0) == expect_progress and not any(e['kind'] == 'progress-nonmonotonic' for e in ev),
                 f'{rows} milestone lines')
        usage = []
        for sid, s in st['stages'].items():
            for at in s.get('attempts', []):
                pf = os.path.join(self.root, cid, 'stages', sid, f'a{at["attempt"]}', 'progress.jsonl')
                if os.path.exists(pf):
                    with open(pf) as f:
                        usage += [json.loads(ln)['amounts'] for ln in f if '"usage"' in ln]
        sc.check('telemetry: every usage report is zero evaluations / zero GPU seconds',
                 usage and all(u == {'evaluations': 0, 'gpuJobSeconds': 0} for u in usage), f'{len(usage)} usage records')
        self.wait(lambda: not self.units(cid), 60, f'{cid} units gone')
        sc.check('no unit of the campaign left', not self.units(cid), self.units(cid))
        return st, ev

    def collect(self, cid, dest):
        src = os.path.join(self.root, cid)
        out = os.path.join(dest, cid)
        os.makedirs(out, exist_ok=True)
        for f in ('manifest.json', 'identity.json', 'status.json', 'events.jsonl', 'budget.jsonl', 'terminal.json',
                  'handoff-pending.json', 'handoff-deliveries.jsonl', 'supervisor.log.txt'):
            if os.path.exists(os.path.join(src, f)):
                shutil.copyfile(os.path.join(src, f), os.path.join(out, f))
        sd = os.path.join(src, 'stages')
        if os.path.isdir(sd):
            for sid in sorted(os.listdir(sd)):
                for a in sorted(os.listdir(os.path.join(sd, sid))):
                    ad = os.path.join(sd, sid, a)
                    if a.startswith('a') and os.path.isdir(ad):
                        for f in ('output.txt', 'exit.json', 'progress.jsonl', 'attempt.json'):
                            if os.path.exists(os.path.join(ad, f)):
                                os.makedirs(os.path.join(out, 'stages', sid, a), exist_ok=True)
                                shutil.copyfile(os.path.join(ad, f), os.path.join(out, 'stages', sid, a, f))


class Scenario:
    def __init__(self, sid, title):
        self.id, self.title, self.checks, self.campaigns, self.notes = sid, title, [], [], []
        self.t0 = utc()

    def check(self, name, ok, detail=''):
        self.checks.append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:500]})
        return ok

    def row(self):
        return {'id': self.id, 'title': self.title, 'startedAt': self.t0, 'endedAt': utc(), 'campaigns': self.campaigns,
                'checks': self.checks, 'notes': self.notes, 'result': 'PASS' if self.checks and all(c['ok'] for c in self.checks) else 'FAIL'}


def attempts(r, cid, sid):
    return r.raw_status(cid)['stages'].get(sid, {}).get('attempts', [])


def campaign_commits(repo):
    return [ln for ln in sh(['git', '-C', repo, 'log', '--format=%s']).stdout.splitlines() if ln.startswith('msd1 SD05 freeze (campaign')]


def r1(r):
    sc = Scenario('R1', 'ordinary completion and verified downstream delivery')
    cid, repo, remote = r.launch('R1')
    sc.campaigns.append(cid)
    r.wait(lambda: r.state(cid) in ('complete', 'failed', 'blocked'), 600, f'{cid} terminal state')
    st, ev = r.common(sc, cid, repo)
    sc.check('complete at Gate SD05', st['state'] == 'complete', st.get('stateReason'))
    term = C.read_json(os.path.join(r.root, cid, 'terminal.json'))
    zp = os.path.join(repo, CS.BUNDLE, CS.ZIP_NAME)
    ok, why = CS.verify_zip_tree(zp)
    sc.check('handoff ZIP verified by the gate and again on a fresh extraction here', ok and json.dumps(term).count(C.sha256_file(zp)) >= 1, why)
    hp = C.read_json(os.path.join(r.root, cid, 'handoff-pending.json'))
    sc.check('handoff ready, not yet attached', hp.get('state') == 'ready-not-attached', hp.get('state'))
    head = sh(['git', '-C', repo, 'rev-parse', 'HEAD']).stdout.strip()
    rem = sh(['git', '-C', repo, 'ls-remote', 'origin', f'refs/heads/{CS.BRANCH}']).stdout.split()[0]
    src = C.read_json(os.path.join(repo, CS.BUNDLE, 'source-commit.json'))['commit']
    sc.check('one campaign commit, pushed; remote = source commit = HEAD', len(campaign_commits(repo)) == 1 and head == rem == src, f'{head[:12]} {rem[:12]}')
    with zipfile.ZipFile(zp) as z:
        ident = z.read(f'{CS.ZIP_TOP}/IDENTITY.txt').decode()
        names = set(z.namelist())
    sc.check('ZIP identity names the pushed source commit', f'source commit: {src}\n' in ident, ident.splitlines()[3])
    docs = ('research/multi-security-d1-pool/RESEARCH_RECOVERY.md', 'research/multi-security-d1-pool/ROADMAP.md',
            'docs/research/ROADMAP.md', f'{CS.STUDY}/SUMMARY.md', 'tools/multi-security-d1-pool/sd05/campaign_stage.py')
    miss = [x for x in docs if f'{CS.ZIP_TOP}/{x}' not in names]
    sc.check('ZIP encloses the checkpoint, both roadmaps, the reports and the code', not miss, f'missing {miss}')
    sc.check('every stage ran exactly once', all(len(s.get('attempts', [])) == 1 for k, s in st['stages'].items() if k != 'gate'),
             {k: len(s.get('attempts', [])) for k, s in st['stages'].items()})
    md = r.cli('handoff', 'mark-delivered', cid, '--sha256', C.sha256_file(zp), '--note', 'rehearsal: simulated attachment (synthetic)', check=False)
    hs = r.cli('handoff', 'status', cid, '--json', check=False)
    hsj = json.loads(hs.stdout or 'null') or {}
    sc.check('mark-delivered with the registered hash; status attached', md.returncode == 0 and hsj.get('state') == 'attached',
             f'{hsj.get("state")} {hsj.get("sha256")}')
    bad = r.cli('handoff', 'mark-delivered', cid, '--sha256', '0' * 64, '--note', 'negative control', check=False)
    sc.check('mark-delivered refuses a different hash', bad.returncode != 0, bad.returncode)
    r.collect(cid, os.path.join(r.evidence, sc.id))
    return sc


def kill_attempt(r, cid, sid, n):
    unit = f'{PREFIX}-{cid}-{sid}-a{n}.service'
    sh(['systemctl', '--user', 'kill', '--signal=SIGKILL', unit], check=False)
    return unit


def r2(r):
    sc = Scenario('R2', 'interruption and recovery without duplicate work (worker killed after its commit and after its ZIP)')
    cid, repo, remote = r.launch('R2', env=['SD05_REHEARSAL_DELAY=commit-after-commit=40,package-after-zip=40'])
    sc.campaigns.append(cid)
    r.until(cid, lambda: len(campaign_commits(repo)) == 1, 300, 'the commit stage made its commit')
    time.sleep(1)
    sc.notes.append(f'{utc()} SIGKILL {kill_attempt(r, cid, "commit", 1)} after its commit was made')
    zp = os.path.join(repo, CS.BUNDLE, CS.ZIP_NAME)
    r.until(cid, lambda: os.path.exists(zp) and len(attempts(r, cid, 'package')) == 1, 300, 'the package stage built its ZIP')
    time.sleep(1)
    sha_first = C.sha256_file(zp)
    sc.notes.append(f'{utc()} SIGKILL {kill_attempt(r, cid, "package", 1)} after its ZIP was in place')
    r.wait(lambda: r.state(cid) in ('complete', 'failed', 'blocked'), 600, f'{cid} terminal state')
    st, ev = r.common(sc, cid, repo)
    sc.check('recovered and complete at Gate SD05', st['state'] == 'complete', st.get('stateReason'))
    ca, pa = attempts(r, cid, 'commit'), attempts(r, cid, 'package')
    sc.check('commit and package each retried once after the kill', len(ca) == 2 and len(pa) == 2,
             f'commit {[(a.get("outcome") or {}).get("class") for a in ca]}, package {[(a.get("outcome") or {}).get("class") for a in pa]}')
    sc.check('no duplicate commit (the retry found its own commit)', len(campaign_commits(repo)) == 1, campaign_commits(repo))
    pk = C.read_json(os.path.join(repo, CS.BUNDLE, 'package.json'))
    rejected = [f for f in os.listdir(os.path.join(repo, CS.BUNDLE)) if '.rejected-' in f or f.endswith('.tmp')]
    sc.check('no duplicate ZIP (the retry verified and reused it)', pk.get('reused') is True and C.sha256_file(zp) == sha_first and not rejected,
             f'reused {pk.get("reused")}, aside {rejected}')
    sc.check('completed stages before the kill were not rerun',
             all(len(attempts(r, cid, s)) == 1 for s in ('preflight', 'select', 'risk', 'verify', 'report', 'seal', 'storage', 'push')),
             {s: len(attempts(r, cid, s)) for s in ('preflight', 'select', 'risk', 'verify', 'report', 'seal', 'storage', 'push')})
    ok, why = CS.verify_zip_tree(zp)
    sc.check('ZIP verifies on fresh extraction', ok, why)
    r.collect(cid, os.path.join(r.evidence, sc.id))
    return sc


def held(r, cid, sid):
    pf = os.path.join(r.root, cid, 'stages', sid, 'a1', 'progress.jsonl')
    if not os.path.exists(pf):
        return False
    with open(pf) as f:
        return 'rehearsal-hold:' in f.read()


def r3(r):
    sc = Scenario('R3', 'corrupted trailing evidence rejected: a truncated freeze record read by the next stage')
    cid, repo, remote = r.launch('R3', env=['SD05_REHEARSAL_DELAY=risk-start=20'])
    sc.campaigns.append(cid)
    r.until(cid, lambda: held(r, cid, 'risk'), 300, 'risk held at its start')
    fp = os.path.join(repo, CS.RESULTS, 'SD05_FREEZE.json')
    size = os.path.getsize(fp)
    with open(fp, 'r+b') as f:
        f.truncate(size - 300)
    sc.notes.append(f'{utc()} truncated the trailing 300 of {size} bytes of results/SD05_FREEZE.json')
    r.wait(lambda: r.state(cid) in ('complete', 'failed', 'blocked'), 300, f'{cid} terminal state')
    st, ev = r.common(sc, cid, repo)
    ra = attempts(r, cid, 'risk')
    sc.check('failed closed as integrity (not retried)', st['state'] == 'failed' and len(ra) == 1 and (ra[0].get('outcome') or {}).get('class') == 'integrity',
             f'{st["state"]} {[(a.get("outcome") or {}).get("class") for a in ra]}')
    sc.check('no terminal record, no handoff, no commit, remote unchanged',
             not os.path.exists(os.path.join(r.root, cid, 'terminal.json')) and not os.path.exists(os.path.join(r.root, cid, 'handoff-pending.json'))
             and not campaign_commits(repo), '')
    sc.check('no continuous-risk record written', not os.path.exists(os.path.join(repo, CS.RESULTS, 'continuous-risk-exposure.json')), '')
    r.collect(cid, os.path.join(r.evidence, sc.id))
    return sc


def r4(r):
    sc = Scenario('R4', "a completed stage's evidence altered before the gate is rejected by the gate's re-verification")
    cid, repo, remote = r.launch('R4', env=['SD05_REHEARSAL_DELAY=package-start=20'])
    sc.campaigns.append(cid)
    r.until(cid, lambda: held(r, cid, 'package'), 400, 'package held at its start')
    fp = os.path.join(repo, CS.RESULTS, 'unit-tests.output.txt')
    os.chmod(fp, 0o644)
    with open(fp, 'r+b') as f:
        f.truncate(os.path.getsize(fp) - 40)
    sc.notes.append(f'{utc()} truncated the trailing 40 bytes of results/unit-tests.output.txt (a verify-stage output)')
    r.wait(lambda: r.state(cid) in ('complete', 'failed', 'blocked'), 400, f'{cid} terminal state')
    st, ev = r.common(sc, cid, repo)
    sc.check('the gate refused: integrity, no terminal record, no handoff marker', st['state'] in ('failed', 'blocked')
             and not os.path.exists(os.path.join(r.root, cid, 'terminal.json'))
             and not os.path.exists(os.path.join(r.root, cid, 'handoff-pending.json')), f'{st["state"]}: {st.get("stateReason")}')
    sc.check('the reason names the altered output', 'unit-tests.output.txt' in json.dumps(st) + json.dumps(ev[-6:]), st.get('stateReason'))
    r.collect(cid, os.path.join(r.evidence, sc.id))
    return sc


def r5(r):
    sc = Scenario('R5', 'storage refusal: disk admission refuses the batch, nothing is written, the campaign blocks')
    cid, repo, remote = r.launch('R5', env=['SD05_DISK_PEAK_GIB=1000000'])
    sc.campaigns.append(cid)
    r.wait(lambda: r.state(cid) in ('complete', 'failed', 'blocked'), 300, f'{cid} terminal state')
    st, ev = r.common(sc, cid, repo, expect_progress=False)
    pa = attempts(r, cid, 'preflight')
    sc.check('blocked as resource after exit 77 (never retried)', st['state'] == 'blocked' and len(pa) == 1 and (pa[0].get('outcome') or {}).get('class') == 'resource',
             f'{st["state"]} {[(a.get("exit"), (a.get("outcome") or {}).get("class")) for a in pa]}')
    sc.check('nothing written: no results, no commit', not os.path.exists(os.path.join(repo, CS.RESULTS, 'preflight.json'))
             and not campaign_commits(repo), '')
    r.cli('stop', cid, '--note', 'rehearsal R5: storage refusal demonstrated; stopped by the harness', check=False)
    r.collect(cid, os.path.join(r.evidence, sc.id))
    return sc


SCEN = {'R1': r1, 'R2': r2, 'R3': r3, 'R4': r4, 'R5': r5}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--evidence', required=True)
    ap.add_argument('--keep', action='store_true')
    ap.add_argument('--only')
    a = ap.parse_args(argv)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    base = os.path.join(os.path.expanduser('~/.cache/mt-sd05-rehearsal'), stamp)
    os.makedirs(a.evidence, exist_ok=True)
    r = Run(base, a.evidence)
    rows, rc = [], 0
    started = utc()
    try:
        r.cli('watchdog-transient', '--unit', r.wd_unit, '--interval', 5, '--slice', f'{PREFIX}ctl.slice')
        r.wait(lambda: os.path.exists(os.path.join(r.root, 'watchdog.json')), 60, 'the first transient watchdog pass')
        for sid in (a.only.split(',') if a.only else list(SCEN)):
            try:
                sc = SCEN[sid](r)
            except Exception as e:  # a harness failure is a failed scenario, recorded with its traceback
                sc = Scenario(sid, 'harness error')
                sc.check('scenario ran', False, f'{e!r}\n{traceback.format_exc()[-1500:]}')
            rows.append(sc.row())
            print(f'{sid}: {rows[-1]["result"]} ({sum(c["ok"] for c in sc.checks)}/{len(sc.checks)})', flush=True)
    finally:
        r.cli('watchdog-transient', '--unit', r.wd_unit, '--stop', check=False)
        left = sh(['systemctl', '--user', 'list-units', f'{PREFIX}-*', '--all', '--no-legend', '--plain'], check=False).stdout
        live = [ln.split()[0] for ln in left.splitlines() if ln.strip() and ln.split()[2] in ('active', 'activating')]
        code = {c: C.sha256_file(os.path.join(HERE, c)) for c in CODE}
        mx = {'schema': 'msd1-sd05-rehearsal/1', 'startedAt': started, 'endedAt': utc(), 'base': base, 'prefix': PREFIX,
              'tool': CAMPAIGN, 'codeSha256': code, 'scenarios': rows, 'unitsLeftActive': live,
              'result': 'PASS' if rows and all(x['result'] == 'PASS' for x in rows) and not live else 'FAIL',
              'note': 'synthetic fixture repositories only (tests/fixture.py); no market data, no evaluation, no GPU; '
                      'a temporary campaign root, a transient watchdog and the unit prefix mtcsdr'}
        C.write_json(os.path.join(a.evidence, 'rehearsal-matrix.json'), mx)
        if not a.keep:
            for dp, dns, fns in os.walk(base):
                for n in dns + fns:
                    pth = os.path.join(dp, n)
                    if not os.path.islink(pth):
                        os.chmod(pth, os.stat(pth).st_mode | 0o200)
            shutil.rmtree(base, ignore_errors=True)
        rc = 0 if mx['result'] == 'PASS' else 1
        print(json.dumps({'result': mx['result'], 'scenarios': [(x['id'], x['result']) for x in rows], 'unitsLeftActive': live}))
    return rc


if __name__ == '__main__':
    sys.exit(main())
