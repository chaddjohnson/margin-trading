#!/usr/bin/env python3
"""MSD1 A05A engineering — the parity-checklist branch from the ACTUAL final diff (brief 2026-12-19 §7: "a parity branch
from the actual diff"). Successor of the `parity` section of engineering/acceptance/ACCEPTANCE_REQUEST.json (computed
earlier in the work, preserved unchanged as sent): the same rule (acceptance_package.parity_branch), with the
enforcement extras cross-checked against src/gpu-backend/acceptance.ts ENFORCEMENT_EXTRAS (a drift fails closed), every
changed path classified, and the tree's state named.

  python3 -I -B tools/multi-security-d1-pool/a05a/parity_v2.py --repo . --base b05367f0 --out FILE
"""
import argparse
import json
import os
import re
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import acceptance_package as AP  # noqa: E402

EXTRAS = {'src/gpu-jobs/jobs.ts', 'src/gpu-jobs/lock.ts', 'src/gpu-jobs/cli.ts', 'src/gpu-jobs/tests/jobs.test.ts',
          'src/gpu-jobs/tests/jobChild.ts'}


def extras_in_source(root):
    t = open(os.path.join(root, 'src/gpu-backend/acceptance.ts')).read()
    m = re.search(r'export const ENFORCEMENT_EXTRAS = \[(.*?)\];', t, re.S)
    return set(re.findall(r"'([^']+)'", m.group(1))) if m else None


def git(root, *a):
    return subprocess.run(['git', '-C', root, *a], capture_output=True, text=True, check=True).stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    root = os.path.abspath(a.repo)
    src_extras = extras_in_source(root)
    if src_extras != EXTRAS:
        raise SystemExit(f'ENFORCEMENT_EXTRAS drift: source {sorted(src_extras or [])} vs checked {sorted(EXTRAS)}')
    p = AP.parity_branch(root, a.base)
    changed = sorted(set(git(root, 'diff', '--name-only', a.base, '--').split())
                     | set(git(root, 'ls-files', '--others', '--exclude-standard').split()))
    rec = json.load(open(os.path.join(root, 'config/gpu-backend/acceptance.json')))
    pinned = {f['path'] for g in ('cpu', 'cuda', 'host') for f in rec['compat'][g]['files']}
    policy = {f['path'] for f in rec['policy']['files']} | EXTRAS

    def cls(f):
        if f in pinned:
            return 'evaluation manifest (§2)'
        if f in policy:
            return 'enforcement (§2a)'
        if f.startswith('research/'):
            return 'research records'
        if f.startswith('src/multi-security-d1-pool-a05a/'):
            return 'A05A study code (consumes accepted capabilities; not in the manifest)'
        if f.startswith('tools/campaign/'):
            return 'campaign tool (HG-2; not installed; not in the manifest)'
        if f.startswith('tools/'):
            return 'study tools'
        if f == 'package.json':
            return 'npm script entry (msd1-a05a via officialRunner; policy-test classified)'
        return 'other'
    by = {}
    for f in changed:
        by.setdefault(cls(f), []).append(f)
    out = {'schema': 'msd1-a05a-parity-branch/2', 'base': a.base, 'head': git(root, 'rev-parse', 'HEAD').strip(),
           'treeClean': git(root, 'status', '--porcelain', '--untracked-files=no').strip() == '',
           'rule': 'any changed file of the acceptance record evaluation manifest (cpu, cuda, host) → §2 full cycle; '
                   'else any changed policy/enforcement file (record policy files + ENFORCEMENT_EXTRAS) → §2a; else '
                   'neither (docs/gpu/PARITY_CHECKLIST.md)',
           'enforcementExtrasCheckedAgainstSource': True, **p,
           'classified': {k: {'count': len(v), 'files': v} for k, v in sorted(by.items())},
           'supersedes': {'path': 'research/multi-security-d1-pool/assignment05a/engineering/acceptance/'
                                  'ACCEPTANCE_REQUEST.json#parity', 'role': 'superseded section, preserved as sent',
                          'recurse': False}}
    with open(a.out, 'w') as f:
        json.dump(out, f, indent=1, sort_keys=True)
        f.write('\n')
    print(json.dumps({k: out[k] for k in ('branch', 'changedFiles', 'evaluationManifestHits', 'enforcementHits',
                                          'head', 'treeClean')}))
    return 0 if out['branch'] == 'neither §2 nor §2a' else 3


if __name__ == '__main__':
    sys.exit(main())
