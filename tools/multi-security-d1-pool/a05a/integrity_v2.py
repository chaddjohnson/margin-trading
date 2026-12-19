#!/usr/bin/env python3
"""MSD1-A05A §3.4 integrity successor (brief 2026-12-19): regenerates the preparation pin set at current bytes as a
versioned successor (engineering/integrity/PINS.v2.json; preparation/PINS.json and preparation/pilot/PILOT_SPEC.json
are preserved unchanged and pinned as superseded), and records the recursive nested-pin check of old and new records
(engineering/integrity/nested-pins.v2.json). Deterministic; reads only repository files.

Roles: a specification/decision record is checked recursively; a sealed evidence record is pinned at its bytes but not
recursed (its inner hashes are observations made at the time, some of disposable roots outside the repository); a
superseded record is pinned at its bytes and not recursed. The full-recursion view into evidence is still reported.

  python3 -I -B integrity_v2.py --repo .
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pins  # noqa: E402

P = 'research/multi-security-d1-pool/assignment05a'
PREP_COMMIT = 'b05367f09'


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def role_of(rel):
    if rel.endswith(('preparation/PINS.json', 'preparation/pilot/PILOT_SPEC.json')):
        return 'superseded, preserved', False
    if '/preparation/evidence/' in rel:
        return 'sealed evidence (inner hashes are observations, not pins)', False
    if rel.endswith('.json'):
        return 'record (checked recursively)', True
    return 'file', False


def git(R, *a):
    return subprocess.run(['git', '-C', R, *a], capture_output=True, text=True, check=True).stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    a = ap.parse_args()
    R = os.path.abspath(a.repo)
    old_p = f'{P}/preparation/PINS.json'
    with open(os.path.join(R, old_p)) as f:
        old = json.load(f)
    successors = {f'{P}/preparation/pilot/PILOT_SPEC.json': f'{P}/engineering/pilot/PILOT_SPEC.v2.json'}
    entries, changes = [], []
    for rel, want in old['files'].items():
        got = sha(os.path.join(R, rel))
        role, rec = role_of(rel)
        e = {'path': rel, 'sha256': got, 'bytes': os.path.getsize(os.path.join(R, rel)), 'role': role}
        if not rec:
            e['recurse'] = False
        if rel in successors:
            e['successor'] = successors[rel]
        entries.append(e)
        if got != want:
            st = git(R, 'diff', '--numstat', PREP_COMMIT, 'HEAD', '--', rel).split()
            log = git(R, 'log', '--format=%h %s', f'{PREP_COMMIT}..HEAD', '--', rel).strip().splitlines()
            changes.append({'path': rel, 'from': want, 'to': got, 'insertions': int(st[0]), 'deletions': int(st[1]),
                            'commits': log,
                            'kind': 'additive (no line removed or changed)' if st[1] == '0' else 'modified'})
    for rel in sorted(successors.values()) + [f'{P}/engineering/pilot/FORECAST.v2.json',
                                              f'{P}/engineering/acceptance/ACCEPTANCE_REQUEST.json']:
        entries.append({'path': rel, 'sha256': sha(os.path.join(R, rel)), 'bytes': os.path.getsize(os.path.join(R, rel)),
                        'role': 'successor record (checked recursively)'})
    v1_stale = pins.stale_recursive(R, old_p)
    rec = {
        'schema': 'msd1-a05a-pins/2',
        'supersedes': {'path': old_p, 'sha256': sha(os.path.join(R, old_p)), 'role': 'superseded, preserved',
                       'recurse': False,
                       'why': 'its nested PILOT_SPEC.json pins AMENDMENTS.md at the first 2,250 bytes only (before O2); '
                              'selection.py gained the report-only arm-leader supplement'},
        'toolDigest': old['toolDigest'],
        'toolDigestNote': 'the production watchdog snapshot (6726b14b), unchanged and still installed',
        'pins': entries,
        'changesSincePreparation': changes,
        'checker': {'path': 'tools/multi-security-d1-pool/a05a/pins.py',
                    'sha256': sha(os.path.join(R, 'tools/multi-security-d1-pool/a05a/pins.py'))},
    }
    out = os.path.join(R, P, 'engineering/integrity')
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'PINS.v2.json'), 'w') as f:
        json.dump(rec, f, indent=1, ensure_ascii=False)
        f.write('\n')

    def strip(xs):
        return [{k: x[k] for k in ('chain', 'pin', 'path', 'diagnosis')} for x in xs]
    checks = {}
    for rel in (old_p, f'{P}/preparation/pilot/PILOT_SPEC.json', f'{P}/preparation/DECISIONS.json',
                f'{P}/engineering/integrity/PINS.v2.json', f'{P}/engineering/pilot/PILOT_SPEC.v2.json',
                f'{P}/engineering/acceptance/ACCEPTANCE_REQUEST.json'):
        st = pins.stale_recursive(R, rel)
        checks[rel] = {'stale': len(st), 'items': strip(st)}
    # the full-recursion view into the sealed evidence (informational: observations, not pins)
    ev = {}
    for e in entries:
        if '/preparation/evidence/' in e['path'] and e['path'].endswith('.json'):
            st = pins.stale_recursive(R, e['path'])
            if st:
                ev[e['path']] = strip(st)
    report = {
        'schema': 'msd1-a05a-nested-pins/2',
        'rule': 'brief §3.4: versioned successors, every nested pin regenerated and checked recursively; old records '
                'preserved and reported stale with a diagnosis',
        'old': {k: v for k, v in checks.items() if '/preparation/' in k},
        'new': {k: v for k, v in checks.items() if '/engineering/' in k},
        'newAllCurrent': all(v['stale'] == 0 for k, v in checks.items() if '/engineering/' in k),
        'evidenceObservations': ev,
        'evidenceNote': 'paths recorded inside sealed evidence are observations of the run that produced it (e.g. a '
                        'disposable acceptance root under ~/.cache); they are not repository pins and are never '
                        'followed outside the repository',
        'negativeTests': 'tools/multi-security-d1-pool/a05a/tests/test_pins.py',
    }
    with open(os.path.join(out, 'nested-pins.v2.json'), 'w') as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print(json.dumps({'pins': sha(os.path.join(out, 'PINS.v2.json')), 'report': sha(os.path.join(out, 'nested-pins.v2.json')),
                      'newAllCurrent': report['newAllCurrent'], 'old': {k.split('/')[-1]: v['stale'] for k, v in checks.items()
                                                                       if '/preparation/' in k},
                      'changes': [(c['path'].split('/')[-1], c['kind']) for c in changes],
                      'v1PinsStale': len(v1_stale)}))
    return 0 if report['newAllCurrent'] else 1


if __name__ == '__main__':
    sys.exit(main())
