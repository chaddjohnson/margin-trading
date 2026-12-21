#!/usr/bin/env python3
"""MSD1 A05A offline continuation: the integrity successor v3 (engineering2/integrity/PINS.v3.json) and its recursive
nested-pin report (nested-pins.v3.json). Every file PINS.v2 pinned is pinned again at its current bytes; the records
superseded in this continuation (PINS.v2, PILOT_SPEC.v2, FORECAST.v2, ACCEPTANCE_REQUEST, DECISIONS.v2 and the
preparation records) are pinned as "superseded, preserved" (checked at their bytes, never recursed), and the
continuation's own specification records (decisions v3, EA proposal v2, pilot v3, forecast v3, the prior-fold fixture,
the blank templates) are checked recursively. Every changed file since PINS.v2 is listed with its git history.
Deterministic; reads only repository files.

  python3 -I -B eng2/integrity_v3.py --repo .
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import pins  # noqa: E402

P = 'research/multi-security-d1-pool/assignment05a'
V2_COMMIT = 'b05367f09'  # the preparation delivery head that sealed PINS.v2's predecessor; v2 was written after it
SUPERSEDED = [f'{P}/engineering/integrity/PINS.v2.json', f'{P}/engineering/pilot/PILOT_SPEC.v2.json',
              f'{P}/engineering/pilot/FORECAST.v2.json', f'{P}/engineering/acceptance/ACCEPTANCE_REQUEST.json',
              f'{P}/engineering/DECISIONS.v2.json', f'{P}/preparation/PINS.json',
              f'{P}/preparation/pilot/PILOT_SPEC.json']
SUCCESSORS = [f'{P}/engineering2/DECISIONS.v3.json', f'{P}/engineering2/acceptance/EA_PROPOSAL.v2.json',
              f'{P}/engineering2/acceptance/EA_RESULT_TEMPLATE.v2.json', f'{P}/engineering2/pilot/PILOT_SPEC.v3.json',
              f'{P}/engineering2/pilot/FORECAST.v3.json', f'{P}/engineering2/pilot/P5_PRIOR_FOLD.v3.json',
              f'{P}/engineering2/pilot/PILOT_RESULT_TEMPLATE.v3.json',
              f'{P}/brief/CONTINUATION_2026-12-20_OFFLINE_ENGINEERING_CONTINUATION.md']
SUCCESSOR_OF = {f'{P}/engineering/integrity/PINS.v2.json': f'{P}/engineering2/integrity/PINS.v3.json',
                f'{P}/engineering/pilot/PILOT_SPEC.v2.json': f'{P}/engineering2/pilot/PILOT_SPEC.v3.json',
                f'{P}/engineering/pilot/FORECAST.v2.json': f'{P}/engineering2/pilot/FORECAST.v3.json',
                f'{P}/engineering/acceptance/ACCEPTANCE_REQUEST.json': f'{P}/engineering2/acceptance/EA_PROPOSAL.v2.json',
                f'{P}/engineering/DECISIONS.v2.json': f'{P}/engineering2/DECISIONS.v3.json'}


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def git(R, *a):
    return subprocess.run(['git', '-C', R, *a], capture_output=True, text=True, check=True).stdout


def entry(R, rel, role, recurse):
    e = {'path': rel, 'sha256': sha(os.path.join(R, rel)), 'bytes': os.path.getsize(os.path.join(R, rel)), 'role': role}
    if not recurse:
        e['recurse'] = False
    if rel in SUCCESSOR_OF:
        e['successor'] = SUCCESSOR_OF[rel]
    return e


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    a = ap.parse_args()
    R = os.path.abspath(a.repo)
    v2p = f'{P}/engineering/integrity/PINS.v2.json'
    v2 = json.load(open(os.path.join(R, v2p)))
    entries, changes, seen = [], [], set()
    for e2 in v2['pins']:
        rel = e2['path']
        if rel in SUPERSEDED:
            continue
        got = sha(os.path.join(R, rel))
        role = e2['role'] if not e2['role'].startswith('successor') else 'record (checked recursively)'
        entries.append(entry(R, rel, role, e2.get('recurse') is not False))
        seen.add(rel)
        if got != e2['sha256']:
            st = git(R, 'diff', '--numstat', V2_COMMIT, 'HEAD', '--', rel).split()
            log = git(R, 'log', '--format=%h %s', f'{V2_COMMIT}..HEAD', '--', rel).strip().splitlines()
            data = open(os.path.join(R, rel), 'rb').read()
            prefix = pins.prefix_len(data, e2['sha256']) if hasattr(pins, 'prefix_len') else None
            changes.append({'path': rel, 'from': e2['sha256'], 'to': got,
                            'insertions': int(st[0]) if st else None, 'deletions': int(st[1]) if st else None,
                            'commits': log, 'kind': ('append (the old bytes are a prefix)' if prefix else
                                                     'additive (no line removed or changed)' if st and st[1] == '0'
                                                     else 'modified')})
    for rel in SUPERSEDED:
        entries.append(entry(R, rel, 'superseded, preserved', False))
        seen.add(rel)
    for rel in SUCCESSORS:
        if rel not in seen:
            entries.append(entry(R, rel, 'successor record (checked recursively)' if rel.endswith('.json') else 'file',
                                 rel.endswith('.json')))
    rec = {'schema': 'msd1-a05a-pins/3',
           'supersedes': {'path': v2p, 'sha256': sha(os.path.join(R, v2p)), 'role': 'superseded, preserved',
                          'recurse': False,
                          'why': 'D4 retired PA (pilot v3), D1 superseded the EA request (EA proposal v2); AMENDMENTS.md '
                                 'gained A2/A3/O3/O4 (append) and selection.py the review-2 repairs'},
           'toolDigest': v2['toolDigest'],
           'toolDigestNote': 'the production watchdog snapshot (6726b14b), unchanged and still installed (D5: nothing '
                             'deployed)',
           'pins': entries, 'changesSinceV2': changes,
           'checker': {'path': 'tools/multi-security-d1-pool/a05a/pins.py',
                       'sha256': sha(os.path.join(R, 'tools/multi-security-d1-pool/a05a/pins.py'))}}
    out = os.path.join(R, P, 'engineering2/integrity')
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'PINS.v3.json'), 'w') as f:
        json.dump(rec, f, indent=1, ensure_ascii=False)
        f.write('\n')

    def strip(xs):
        return [{k: x[k] for k in ('chain', 'pin', 'path', 'diagnosis')} for x in xs]
    new = [f'{P}/engineering2/integrity/PINS.v3.json'] + [s for s in SUCCESSORS if s.endswith('.json')]
    checks = {rel: strip(pins.stale_recursive(R, rel)) for rel in new + SUPERSEDED}
    report = {'schema': 'msd1-a05a-nested-pins/3',
              'rule': 'versioned successors; every nested pin of a current record is current (checked recursively); '
                      'superseded records are preserved unchanged and reported with their diagnosis',
              'new': {k: {'stale': len(checks[k]), 'items': checks[k]} for k in new},
              'superseded': {k: {'stale': len(checks[k]), 'items': checks[k]} for k in SUPERSEDED},
              'newAllCurrent': all(not checks[k] for k in new),
              'negativeTests': 'tools/multi-security-d1-pool/a05a/tests/test_pins.py'}
    with open(os.path.join(out, 'nested-pins.v3.json'), 'w') as f:
        json.dump(report, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print(json.dumps({'pins': sha(os.path.join(out, 'PINS.v3.json')), 'newAllCurrent': report['newAllCurrent'],
                      'changes': [(c['path'].split('/')[-1], c['kind']) for c in changes],
                      'superseded': {k.split('/')[-1]: v['stale'] for k, v in report['superseded'].items()},
                      'staleNew': {k.split('/')[-1]: v['stale'] for k, v in report['new'].items() if v['stale']}}))
    return 0 if report['newAllCurrent'] else 1


if __name__ == '__main__':
    sys.exit(main())
