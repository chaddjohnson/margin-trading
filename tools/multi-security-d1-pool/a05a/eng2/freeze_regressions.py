#!/usr/bin/env python3
"""Freeze record of the review-2 regressions: the harness bytes, every assertion (id, kind, title) and the observed
outcome on the old snapshot and on the unrepaired worktree, written BEFORE any repair (brief 2026-12-20 §2).
  freeze_regressions.py --harness H --old OLD.json --pre PRE.json --out FREEZE.json --at <utc>"""
import argparse, hashlib, json
ap = argparse.ArgumentParser()
for k in ('harness', 'old', 'pre', 'out', 'at'):
    ap.add_argument('--' + k, required=True)
a = ap.parse_args()
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
old, pre = json.load(open(a.old)), json.load(open(a.pre))
assert old['harnessSha256'] == pre['harnessSha256'] == sha(a.harness), 'harness changed between the runs'
po = {r['id']: r for r in old['rows']}
pp = {r['id']: r for r in pre['rows']}
assert set(po) == set(pp)
rows = []
for i in sorted(po):
    o, p = po[i], pp[i]
    rows.append({'id': i, 'kind': o['kind'], 'title': o['title'], 'old': 'PASS' if o['pass'] else 'FAIL',
                 'preRepair': 'PASS' if p['pass'] else 'FAIL',
                 'role': 'positive control' if o['kind'] == 'control' else 'defect assertion'})
bad_controls = [r['id'] for r in rows if r['role'] == 'positive control' and r['old'] != 'PASS']
undemonstrated = [r['id'] for r in rows if r['role'] == 'defect assertion' and r['old'] != 'FAIL']
diff = [r['id'] for r in rows if r['old'] != r['preRepair']]
out = {'schema': 'msd1-a05a-review2-freeze/1', 'frozenAt': a.at,
       'harness': {'path': 'tools/multi-security-d1-pool/a05a/eng2/review2_regressions.py', 'sha256': sha(a.harness)},
       'old': {'file': 'old-a6ec9dd6.json', 'sha256': sha(a.old), 'tree': 'git archive of a6ec9dd6 (= reviewed source 7bb4d6d4 for every code path)'},
       'preRepair': {'file': 'pre-repair-worktree.json', 'sha256': sha(a.pre), 'gitHead': pre.get('gitHead')},
       'counts': {'scenarios': len(rows), 'controls': sum(r['role'] == 'positive control' for r in rows),
                  'defectAssertions': sum(r['role'] == 'defect assertion' for r in rows),
                  'oldPass': sum(r['old'] == 'PASS' for r in rows), 'oldFail': sum(r['old'] == 'FAIL' for r in rows)},
       'controlsFailingOnOld': bad_controls, 'defectAssertionsNotDemonstrated': undemonstrated,
       'oldVersusPreRepairDifferences': diff, 'rows': rows,
       'rule': 'a repair must turn each defect assertion into PASS without editing its assertion; every adapter change is a recorded test amendment; controls must stay PASS'}
json.dump(out, open(a.out, 'w'), indent=1)
print(json.dumps({k: out[k] for k in ('counts', 'controlsFailingOnOld', 'defectAssertionsNotDemonstrated', 'oldVersusPreRepairDifferences')}))
