#!/usr/bin/env python3
"""Writes the zero-budget handoff campaign manifest of the MSD1-A05A offline engineering continuation (brief 2026-12-20
§6): verify, checksums, commit, push, package, storage maintenance, terminal Gate A05A-ENG-READY-2. It has NO EA, pilot,
campaign, A05B or validation stage: nothing after the gate exists to be dispatched, scheduled or reserved. Run with the
INSTALLED production tool snapshot (6726b14b), never the worktree's candidate tool (not approved for production, D5).
Successor of ../eng_manifest.py (preserved unchanged).

  python3 -I -B tools/multi-security-d1-pool/a05a/eng2/eng2_manifest.py --repo REPO --out MANIFEST.json
"""
import argparse
import hashlib
import json
import os
import re

STUDY = 'research/multi-security-d1-pool/assignment05a'
PREP = f'{STUDY}/preparation'
ENG = f'{STUDY}/engineering2'
BUNDLE = f'{STUDY}/bundle'
TOOLS = 'tools/multi-security-d1-pool/a05a'
CID = 'msd1-a05a-eng-ready2-h1'
ZIP = 'multi-security-d1-pool-a05a-engineering-partial-handoff-2.zip'  # policy §16 partial name, new (never reused)
GATE = 'Gate A05A-ENG-READY-2'
PY = '/usr/bin/python3'
EXITS = {'0': 'success', '3': 'protocol-stop', '4': 'integrity', '75': 'transient', '77': 'resource'}


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--cid', default=CID, help='campaign id (a successor campaign gets a new id; never reuse one)')
    a = ap.parse_args()
    assert re.search(r'-partial-handoff(?:-\d+)?\.zip$', ZIP), f'{ZIP} is not a policy §16 partial handoff name'
    repo = os.path.abspath(a.repo)
    assert os.path.exists(PY)

    def pin(rel):
        return {'path': rel, 'sha256': sha(os.path.join(repo, rel))}

    tool_inputs = [pin(f'{d}/{fn}') for d in (TOOLS, f'{TOOLS}/eng2')
                   for fn in sorted(os.listdir(os.path.join(repo, d))) if fn.endswith(('.py', '.sh'))]

    def stage(sid, desc, outputs, inputs=(), timeout=3600, disk=0.05, mem=('1G', '2G')):
        return {'id': sid, 'description': desc,
                'command': [PY, '-I', '-B', f'{repo}/{TOOLS}/eng2/eng2_stage.py', sid, '--repo', repo],
                'resources': {'memoryHigh': mem[0], 'memoryMax': mem[1], 'diskPeakGiB': disk},
                'timeouts': {'stallSeconds': 900, 'maxSeconds': timeout}, 'progress': {'milestoneSeconds': 1200},
                'exitCodes': dict(EXITS), 'inputs': list(inputs),
                'outputs': [{'path': o, 'seal': 'record'} for o in outputs]}

    est = f'{ENG}/campaign/storage-estimate.json'
    thr = f'{PREP}/host/THRESHOLDS-v2.json'
    m = {
        'schema': 'mt-campaign/1', 'campaign': a.cid,
        'description': 'MSD1-A05A offline engineering continuation (brief 2026-12-20): verification of every '
                       'deliverable (recursive pins, regenerations, final-diff parity, self-tests, offline suites, '
                       'frozen regressions of both reviews, the miniature EA on fixtures, recorded host tests, '
                       'production state and authority), checksums, commit, fast-forward push of the worktree branch '
                       'onto the study branch, the uniquely named partial handoff ZIP verified on fresh extraction, '
                       f'storage maintenance; terminal owner gate {GATE}. Zero real budget: 0 requested evaluations, '
                       '0 GPU jobs, 0 GPU-job seconds, no market-data reads. No EA, G3b, full-campaign, A05B or '
                       'validation stage exists in this manifest.',
        'workdir': repo,
        'units': {'prefix': 'mtca5f', 'workSlice': 'mtca5fwork.slice', 'controlSlice': 'mtca5fctl.slice',
                  'sliceMemoryHigh': '6G', 'sliceMemoryMax': '8G', 'supervisorMemoryMax': '512M',
                  'stopTimeoutSeconds': 30},
        'retry': {'backoffSeconds': [60, 120, 300]},
        'resources': {'diskReserveGiB': 100, 'diskWarnGiB': 120,
                      'hostGuard': {'thresholds': thr, 'sha256': sha(os.path.join(repo, thr))}},
        'budget': {'caps': {'requestedEvaluations': 0, 'gpuJobSeconds': 0}},
        'afterReboot': 'resume',
        'git': {'requireBranch': 'work/msd1-a05a-eng2'},
        'env': {},
        'storage': {
            'estimate': est, 'estimateSha256': sha(os.path.join(repo, est)), 'owner': 'chad',
            'roots': [ENG, BUNDLE],
            'rules': [
                {'glob': f'{ENG}/*', 'class': 'keep',
                 'why': 'continuation deliverables and evidence: small text records committed on the study branch '
                        '(policy: research records are kept)'},
                {'glob': f'{BUNDLE}/*', 'class': 'keep',
                 'why': 'handoff ZIPs and delivery records (earlier blocked, preparation and engineering handoffs '
                        'included) stay on the task branch (CAMPAIGN_OPERATIONS §16); never overwritten, compressed '
                        'or removed'},
            ]},
        'stages': [
            stage('verify', 'recursive pins (PINS.v3, PILOT_SPEC.v3, EA_PROPOSAL.v2, DECISIONS.v3); plan, pilot v3, '
                            'forecast v3, EA proposal v2 and MATRIX.json regenerated byte for byte; parity branch from '
                            'the complete diff against main and the preparation checkpoint (neither); self-tests; '
                            'A05A Python 112, campaign 264, storage 40, A05A TypeScript 50, policy 11, tsc; review-1 '
                            '39/39 and review-2 43/43 regressions; miniature EA 48/48 (simulated); verify-acceptance; '
                            'host-test pass 2; production watchdog 6726b14b; candidate tool not installed; no EA '
                            'authority; no market-data path; zero ledger',
                  [f'{ENG}/verify/eng2-verify.json'], [pin(f'{ENG}/integrity/PINS.v3.json'), *tool_inputs],
                  timeout=10800, disk=0.6, mem=('4G', '5G')),  # tsc --noEmit peaks at 2.0 GB (measured 2026-12-19)
            stage('checksums', 'CHECKSUMS.sha256 over engineering2, the A05A tools, the A05A TypeScript and the '
                               'campaign tool',
                  [f'{ENG}/CHECKSUMS.sha256']),
            stage('commit', 'commit only the task paths on the worktree branch (no duplicate commit on a retry)',
                  [f'{BUNDLE}/eng2-source-commit.json']),
            stage('push', 'fast-forward push of work/msd1-a05a-eng2 onto origin research/multi-security-d1-pool, '
                          'verified by ls-remote (never forced)', [f'{BUNDLE}/eng2-push-evidence.json']),
            stage('package', f'{ZIP} (new name; earlier handoffs untouched) from the pushed commit; verified on '
                             'fresh extraction; offline reproduction (regenerations, pins, the A05A, campaign, storage '
                             'and TypeScript suites, review-1 regressions)',
                  [f'{BUNDLE}/eng2-package.json'], timeout=7200, disk=0.5, mem=('3G', '4G')),
            {'id': 'storage', 'kind': 'storage-maintenance',
             'resources': {'memoryHigh': '1G', 'memoryMax': '2G', 'diskPeakGiB': 0.1},
             'timeouts': {'stallSeconds': 900, 'maxSeconds': 3600}},
            {'id': 'gate', 'kind': 'gate', 'gate': GATE,
             'description': 'owner review after the platform evaluation: A1 approve, amend or decline the inert EA '
                            'proposal v2; R1 the candidate campaign-tool release (HG-2, F1, W1, HG-2 teardown). EA, '
                            'G3b, the full 60-composition campaign, A05B onward and validation are NOT authorized and '
                            'have no stage, schedule or reservation',
             'deliverables': [{'path': p} for p in (
                 f'{ENG}/SUMMARY.md', f'{ENG}/MATRIX.md', f'{ENG}/MATRIX.json', f'{ENG}/NEXT.md', f'{ENG}/VERIFY.md',
                 f'{ENG}/DECISIONS.v3.json', f'{ENG}/ENGINEERING_RESOLUTIONS.md', f'{ENG}/CHECKSUMS.sha256',
                 f'{ENG}/verify/eng2-verify.json', f'{ENG}/integrity/PINS.v3.json',
                 f'{ENG}/parity/PARITY_BRANCH.final.cumulative-main.json',
                 f'{ENG}/parity/PARITY_BRANCH.final.since-prep.json', f'{ENG}/pilot/PILOT_SPEC.v3.json',
                 f'{ENG}/pilot/FORECAST.v3.json', f'{ENG}/acceptance/EA_PROPOSAL.v2.json',
                 f'{ENG}/hostguard/HOST_TESTS.md', f'{BUNDLE}/eng2-source-commit.json',
                 f'{BUNDLE}/eng2-push-evidence.json', f'{BUNDLE}/eng2-package.json')],
             'handoff': {'path': f'{BUNDLE}/{ZIP}', 'kind': 'partial'}},
        ]}
    with open(a.out, 'w') as f:
        json.dump(m, f, indent=1)
        f.write('\n')
    print(json.dumps({'manifest': a.out, 'sha256': sha(a.out)}))


if __name__ == '__main__':
    main()
