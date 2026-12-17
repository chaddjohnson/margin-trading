"""MSD1-SD05 campaign manifest (mt-campaign/1): ONE definition of the stages for the production campaign and its
synthetic rehearsal, which differ only in workdir, unit prefix, monitor timings, campaign id and rehearsal flags.

  make_manifest.py --mode production --repo R --out FILE
  make_manifest.py --mode rehearsal --repo FIXTURE_REPO --out FILE --campaign ID [--env K=V ...] [--fast]

Every input that defines the work (protocol, rules, freeze record, the SD05 code and the pre-written reports) is pinned
on every stage, so nothing can change between stages. The ledger caps evaluations and GPU-job seconds at 0, and no
stage holds a reservation: any job that tried to evaluate would have to reserve against a zero cap and be refused
(blocked). A stage-level zero `gpuJobSeconds` reservation is deliberately NOT used: the supervisor turns a stage's
`gpuJobSeconds` reservation into its runtime guard, `RuntimeMaxSec = max(1, reserve)`, so a zero reservation would end
a CPU-only stage after 1 s (rehearsal finding RF1, supervisor.py launch guard). Every stage still reports usage
{evaluations 0, gpuJobSeconds 0} in its progress file as evidence.
"""
import argparse
import hashlib
import json
import os
import sys

STUDY = 'research/multi-security-d1-pool/security-discovery05'
TOOLS = 'tools/multi-security-d1-pool/sd05'
BRANCH = 'research/multi-security-d1-pool'
PY = '/usr/bin/python3'
NODE = '/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node'
CODE = ['sd05common.py', 'sd05_select.py', 'risk.py', 'verify_independent.py', 'determinism.py', 'tables.py',
        'campaign_stage.py', 'make_manifest.py', 'tests/fixture.py', 'tests/test_sd05.py']
PINNED = [f'{STUDY}/PROTOCOL.md', f'{STUDY}/RULES.json', f'{STUDY}/freeze/protocol-freeze.json',
          f'{STUDY}/SUMMARY.md', f'{STUDY}/REPORT.md', f'{STUDY}/VERIFY.md', f'{STUDY}/NEXT.md'] + [f'{TOOLS}/{c}' for c in CODE]
R = f'{STUDY}/results'
B = f'{STUDY}/bundle'
CSVS = ['alternatives.csv', 'continuous-risk-chains.csv', 'evidence-reliance.csv', 'exposure-symbols.csv', 'group-log.csv',
        'registry.csv', 'sixty.csv']
OUTPUTS = {
    'preflight': [f'{R}/preflight.json'],
    'select': [f'{R}/SD05_FREEZE.json', f'{R}/registry.json', f'{R}/SD05_FREEZE.csv'],
    'risk': [f'{R}/continuous-risk-exposure.json'],
    'verify': [f'{R}/verification.json', f'{R}/determinism.json', f'{R}/unit-tests.output.txt'],
    'report': [f'{STUDY}/TABLES.md', f'{R}/report-check.json'] + [f'{R}/tables/{c}' for c in CSVS],
    'seal': [f'{STUDY}/CHECKSUMS.sha256', f'{R}/seals.jsonl'],
    'storage': [f'{R}/storage.json'],
    'commit': [f'{B}/source-commit.json'],
    'push': [f'{B}/push-evidence.json'],
    'package': [f'{B}/package.json'],
}
DESCRIPTIONS = {
    'preflight': 'branch, clean index, frozen protocol/rules, the 9 pinned SD04 inputs, the optimization-standard preflight',
    'select': 'reconciliation R1–R4 and the 60-composition freeze (PROTOCOL.md §4–§5); 5 = a demonstrated shortfall',
    'risk': 'continuous-risk classification and exposure analysis (§7–§8; report-only)',
    'verify': 'independent verifier from raw sealed records, determinism over permuted inputs, unit tests (§9)',
    'report': 'TABLES.md and CSVs; the pinned prose must quote this run\'s hashes and figures',
    'seal': 'CHECKSUMS.sha256 and results/seals.jsonl; sealed records read-only (0444)',
    'storage': 'storage accounting and disk admission (100 GiB reserve, 120 GiB warning)',
    'commit': 'commit only the task paths on the study branch (no duplicate commit on a retry)',
    'push': 'plain push of the study branch, verified by ls-remote (never forced)',
    'package': 'the handoff ZIP from the pushed commit, with SHA256SUMS and MANIFEST.tsv, verified on fresh extraction',
}
ORDER = ['preflight', 'select', 'risk', 'verify', 'report', 'seal', 'storage', 'commit', 'push', 'package']


def sha(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def build(mode, repo, campaign, env, fast):
    extra = ['--expect', 'rules', '--skip-standard-preflight'] if mode == 'rehearsal' else ['--expect', 'production']
    pins = [{'path': p, 'sha256': sha(os.path.join(repo, p))} for p in PINNED]
    if mode == 'production':
        pins.append({'path': f'{STUDY}/STANDARD_ADOPTION.json', 'sha256': sha(os.path.join(repo, STUDY, 'STANDARD_ADOPTION.json'))})
    stage_py = os.path.join(repo, TOOLS, 'campaign_stage.py')
    stages = []
    for sid in ORDER:
        st = {'id': sid, 'description': DESCRIPTIONS[sid],
              'command': [PY, '-I', '-B', stage_py, sid, '--repo', repo, '--node', NODE] + extra,
              'resources': {'memoryHigh': '1G', 'memoryMax': '2G', 'diskPeakGiB': 1},
              'timeouts': {'stallSeconds': 600, 'maxSeconds': 3600},
              'progress': {'milestoneSeconds': 900},
              'exitCodes': {'0': 'success', '3': 'protocol-stop', '4': 'integrity', '6': 'data-boundary', '77': 'resource'},
              'inputs': pins,
              'outputs': [{'path': o, 'seal': 'sidecar' if sid == 'storage' else 'record'} for o in OUTPUTS[sid]]}
        if sid == 'preflight':
            st['preconditions'] = [{'command': [PY, '-I', '-B', stage_py, 'boundary', '--repo', repo] + extra, 'class': 'data-boundary'}]
        if sid == 'push':
            st['exitCodes'] = {'0': 'success', '75': 'transient', '3': 'protocol-stop', '4': 'integrity'}
        stages.append(st)
    stages.append({'id': 'gate', 'kind': 'gate', 'gate': 'Gate SD05',
                   'description': 'owner review of the 60-composition freeze; A05A is NOT begun (a separate authorization)',
                   'deliverables': [{'path': f'{STUDY}/{n}'} for n in ('SUMMARY.md', 'REPORT.md', 'VERIFY.md', 'NEXT.md', 'TABLES.md',
                                                                          'CHECKSUMS.sha256')] +
                   [{'path': o} for o in (f'{R}/SD05_FREEZE.json', f'{R}/registry.json', f'{R}/SD05_FREEZE.csv',
                                          f'{R}/continuous-risk-exposure.json', f'{R}/verification.json', f'{R}/determinism.json',
                                          f'{B}/source-commit.json', f'{B}/push-evidence.json', f'{B}/package.json')],
                   'handoff': {'path': f'{B}/multi-security-d1-pool-sd05-handoff.zip', 'kind': 'final'}})
    prod = mode == 'production'
    m = {
        'schema': 'mt-campaign/1', 'campaign': campaign,
        'description': ('MSD1-SD05: the 60-composition freeze from sealed SD04 records (retrospective, evidence-informed; no '
                        'strategy evaluation, no GPU, no market data), its analysis, verification, reports, commit/push and '
                        'handoff ZIP; terminal owner gate Gate SD05. A05A is not begun.') if prod else
                       'MSD1-SD05 rehearsal on a SYNTHETIC fixture repository (no market data; not research evidence)',
        'workdir': repo,
        'units': {'prefix': 'mtcsd' if prod else 'mtcsdr', 'workSlice': 'mtcsdwork.slice' if prod else 'mtcsdrwork.slice',
                  'controlSlice': 'mtcsdctl.slice' if prod else 'mtcsdrctl.slice', 'sliceMemoryHigh': '6G', 'sliceMemoryMax': '8G',
                  'supervisorMemoryMax': '512M', 'stopTimeoutSeconds': 30 if prod else 10},
        'retry': {'backoffSeconds': [60, 120, 300] if prod else [2, 3, 4]},
        'resources': {'diskReserveGiB': 100, 'diskWarnGiB': 120},
        'budget': {'caps': {'evaluations': 0, 'gpuJobSeconds': 0}},
        'afterReboot': 'resume',
        'git': {'requireBranch': BRANCH},
        'env': dict(env),
        'stages': stages,
    }
    if fast:
        m['monitor'] = {'pollSeconds': 1, 'heartbeatSeconds': 2, 'resourceSampleSeconds': 3, 'heartbeatStaleSeconds': 8,
                        'heartbeatRestartSeconds': 16, 'watchdogIntervalSeconds': 5}
        m['resources'].update(admissionWaitSeconds=30, admissionRecheckSeconds=2)
    return m


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--mode', choices=('production', 'rehearsal'), required=True)
    ap.add_argument('--repo', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--campaign', default='msd1-sd05')
    ap.add_argument('--env', action='append', default=[])
    ap.add_argument('--fast', action='store_true')
    a = ap.parse_args(argv)
    if a.mode == 'production' and (a.env or a.fast or a.campaign != 'msd1-sd05'):
        print('production: no rehearsal environment, timings or other campaign id', file=sys.stderr)
        return 2
    env = dict(kv.split('=', 1) for kv in a.env)
    m = build(a.mode, os.path.abspath(a.repo), a.campaign, env, a.fast)
    with open(a.out, 'w') as f:
        json.dump(m, f, indent=1, sort_keys=False)
        f.write('\n')
    print(json.dumps({'manifest': a.out, 'sha256': sha(a.out), 'stages': len(m['stages'])}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
