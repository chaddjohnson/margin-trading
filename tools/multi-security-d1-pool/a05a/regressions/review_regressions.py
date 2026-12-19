"""MSD1 A05A — frozen assertion-based regressions of the independent review findings (brief 2026-12-19 §2, §3, §5).

FROZEN before any repair (its sha256 is recorded in engineering/regressions/FREEZE.json). Each scenario states the
CORRECT behaviour as an assertion; an implementation is exercised only through an adapter module (`--adapter`), so the
same frozen expectations run against the reviewed snapshot (adapter_v1.py, preparation source 9e098b6e) and against the
repaired implementation (adapter_v2.py, written after the freeze). A FAIL on the old implementation is the expected
demonstration of the defect; the repaired implementation must PASS every scenario.

Offline only: temporary roots, synthetic fixtures, a mocked campaign ledger and injected host counters. No market data,
systemd, GPU or real ledger.

Usage: python3 -IB review_regressions.py --adapter <adapter.py> --root <implementation root> [--out result.json]
Exit 0 = every scenario PASS, 1 = at least one FAIL, 2 = harness error.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import sys
import tempfile
import traceback

SCHEMA = 'msd1-a05a-review-regressions/1'

# (id, review finding, statement of the correct behaviour). The adapter returns observations; `judge` decides.
RUNNER = [
    ('R00-clean-final', 'control', 'a clean, fully settled and sealed run is accepted at final verification'),
    ('R01-duplicate-reservation', 'README §2', 'two jobs claiming one reservation are rejected'),
    ('R02-wrong-usage-and-job', 'README §2', 'a completion naming another job with usage 0 is rejected'),
    ('R03-empty-completion', 'README §2', 'an empty complete.json is rejected'),
    ('R04-broken-local-hash', 'control', 'a result whose local completion hash differs is rejected'),
    ('R05-missing-settlement-resume', 'README §2', 'resume verification rejects a done job without a settlement'),
    ('R06-missing-settlement-final', 'control', 'final verification rejects a done job without a settlement'),
    ('R07-reconciled-only', 'README §2', 'a reservation closed only by reconcile (no successful settlement) cannot '
                                         'certify a completed job'),
    ('R08-changed-output-local-rehash', 'README §2', 'a changed result with a rewritten local completion hash is '
                                                     'rejected (the sealed selection input differs)'),
    ('R09-full-local-rewrite', 'brief §3.1', 'a changed result with every local hash rewritten (completion, selection, '
                                             'seal list, checkpoint) is rejected against the external campaign record'),
    ('R10-orphan-success', 'brief §3.1', 'a second successful settlement for a job (not bound to its completion) is '
                                         'rejected'),
    ('R11-settlement-amount-mismatch', 'brief §3.1', 'a settlement whose charged amount differs from the completion '
                                                     'usage is rejected'),
    ('R12-settlement-wrong-job', 'brief §3.1', 'a settlement recorded for another job label is rejected'),
    ('R13-attempt-mismatch', 'brief §3.1', 'a completion naming an attempt other than its reservation is rejected'),
    ('R14-runner-ledger-tail-loss', 'brief §3.1', 'silent loss of the runner ledger tail is rejected'),
    ('R15-failed-attempt-uncharged', 'brief §3.1', 'an abandoned attempt without its own closed charge is rejected'),
    ('R16-selection-inputs-mismatch', 'brief §3.1', 'a sealed selection whose inputs differ from the completions is '
                                                    'rejected'),
    ('R17-checkpoint-tail-loss', 'control', 'a checkpoint shorter than the recorded count is rejected'),
]
MATRIX = [
    ('M00-full-matrix', 'control', 'the real 960-job matrix loads'),
    ('M01-duplicate-job', 'control', 'a duplicate job identity is refused'),
    ('M02-missing-job', 'brief §3.1', 'a matrix missing one of the 720 + 240 jobs is refused'),
    ('M03-wrong-door', 'brief §3.1', 'a job whose door does not belong to its cutoff is refused'),
    ('M04-malformed-job', 'brief §3.1', 'a job without its seed is refused'),
    ('M05-wrong-plan-bound', 'brief §3.1', 'a job whose planned bound differs from its itemised requests is refused'),
]
HOST = [
    ('H00-healthy', 'control', 'healthy readings with every essential cgroup file → ok'),
    ('H01-missing-memory.current', 'README §3', 'missing slice memory.current while the attempt runs → critical'),
    ('H02-missing-memory.peak', 'README §3', 'missing slice memory.peak while the attempt runs → critical'),
    ('H03-missing-memory.events', 'README §3', 'missing slice memory.events while the attempt runs → critical'),
    ('H04-missing-all-three', 'brief §3.3', 'all three missing → critical'),
    ('H05-invalid-memory.current', 'brief §3.3', 'a non-numeric memory.current → critical'),
    ('H06-attempt-events-missing', 'brief §3.3', 'missing attempt memory.events while the attempt runs → critical'),
    ('H07-slice-absent-while-active', 'brief §3.3', 'the slice directory absent while an attempt runs → critical'),
    ('H08-stale-sample', 'control', 'a sample older than the maximum age → critical'),
    ('H09-before-creation', 'brief §3.3', 'no attempt has started (lifecycle evidence) and no slice exists → not '
                                          'critical'),
    ('H10-meminfo-missing', 'control', 'missing MemAvailable → critical'),
]
METHOD = [
    ('Q00-banked-split-invariance', 'README §5, brief §5', 'the banked measure of the unchanged +80/+60/+100 carried '
                                                          'lot is 0 split and 0 unsplit'),
    ('Q01-arm-leader-supplement', 'README §4, brief §5', 'the within-arm leader missing from the pooled ten is listed '
                                                        'for supplementary confirmation; the pooled ten are unchanged'),
    ('Q02-nested-pin-current', 'README §1, brief §3.4', 'every nested pin of the current pilot specification matches '
                                                       'the file it names'),
    ('Q03-attribution-counts', 'README §1, brief §3.4', 'the historical attribution record counts equal the raw logs '
                                                       '(pre 39/0, post 34/5)'),
]

EXPECT_REJECT = {s[0] for s in RUNNER if s[0] not in ('R00-clean-final',)}
EXPECT_REFUSE = {s[0] for s in MATRIX if s[0] != 'M00-full-matrix'}
EXPECT_CRITICAL = {'H01-missing-memory.current', 'H02-missing-memory.peak', 'H03-missing-memory.events',
                   'H04-missing-all-three', 'H05-invalid-memory.current', 'H06-attempt-events-missing',
                   'H07-slice-absent-while-active', 'H08-stale-sample', 'H10-meminfo-missing'}
EXPECT_OK = {'H00-healthy', 'H09-before-creation'}


def judge_runner(sid, obs):
    """obs = {'accepted': bool, 'problems': [...]}"""
    if sid == 'R00-clean-final':
        return obs['accepted'] is True, 'accepted' if obs['accepted'] else f'rejected: {obs["problems"][:3]}'
    return obs['accepted'] is False, ('rejected: ' + '; '.join(map(str, obs['problems'][:2]))) if not obs['accepted'] \
        else 'ACCEPTED (the defect)'


def judge_matrix(sid, obs):
    """obs = {'loaded': bool, 'why': str}"""
    if sid == 'M00-full-matrix':
        return obs['loaded'] is True, obs.get('why', '')
    return obs['loaded'] is False, ('refused: ' + obs.get('why', '')[:200]) if not obs['loaded'] else 'LOADED (the defect)'


def judge_host(sid, obs):
    """obs = {'verdict': str, 'cause': str|None}"""
    v = obs['verdict']
    if sid in EXPECT_OK:
        return v != 'critical', f'{v} ({obs.get("cause")})'
    return v == 'critical', f'{v} ({obs.get("cause")})'


def judge_method(sid, obs):
    if sid == 'Q00-banked-split-invariance':
        ok = obs.get('split') == 0 and obs.get('unsplit') == 0
        return ok, f'split {obs.get("split")} unsplit {obs.get("unsplit")}'
    if sid == 'Q01-arm-leader-supplement':
        pooled_same = obs.get('pooled') == obs.get('pooledWithoutDiagnostic')
        ok = pooled_same and obs.get('supplementary') is not None and 'p2' in (obs.get('supplementary') or []) \
            and 'p2' not in (obs.get('pooled') or [])
        return ok, f'pooled {obs.get("pooled")} supplementary {obs.get("supplementary")} unchanged {pooled_same}'
    if sid == 'Q02-nested-pin-current':
        return not obs.get('stale'), f'stale {obs.get("stale")}'
    if sid == 'Q03-attribution-counts':
        ok = obs.get('pre') == [39, 0] and obs.get('post') == [34, 5]
        return ok, f'pre {obs.get("pre")} post {obs.get("post")}'
    return False, 'unknown scenario'


def load_adapter(path):
    spec = importlib.util.spec_from_file_location('a05a_regression_adapter', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--adapter', required=True)
    ap.add_argument('--root', required=True)
    ap.add_argument('--out')
    a = ap.parse_args()
    root = os.path.abspath(a.root)
    A = load_adapter(os.path.abspath(a.adapter))
    out = {'schema': SCHEMA, 'suite': os.path.basename(__file__), 'suiteSha256': sha_file(os.path.abspath(__file__)),
           'adapter': os.path.basename(a.adapter), 'adapterSha256': sha_file(os.path.abspath(a.adapter)),
           'implementation': A.IDENTITY(root), 'results': []}

    def rec(group, sid, finding, statement, fn, judge):
        try:
            obs = fn()
            ok, detail = judge(sid, obs)
        except Exception as e:  # an adapter crash is a FAIL of that scenario, never a pass
            ok, detail, obs = False, f'adapter error: {type(e).__name__}: {e}', {'trace': traceback.format_exc()[-800:]}
        out['results'].append({'group': group, 'id': sid, 'finding': finding, 'assertion': statement,
                               'result': 'PASS' if ok else 'FAIL', 'detail': detail})

    with tempfile.TemporaryDirectory(prefix='a05a-regr-', dir=os.path.expanduser('~/.cache')) as td:
        for sid, finding, st in RUNNER:
            rec('runner', sid, finding, st, lambda: A.runner_scenario(root, td, sid), judge_runner)
        for sid, finding, st in MATRIX:
            rec('matrix', sid, finding, st, lambda: A.matrix_scenario(root, td, sid), judge_matrix)
        for sid, finding, st in HOST:
            rec('host', sid, finding, st, lambda: A.host_scenario(root, td, sid), judge_host)
        for sid, finding, st in METHOD:
            rec('method', sid, finding, st, lambda: A.method_scenario(root, td, sid), judge_method)
    n = len(out['results'])
    p = sum(r['result'] == 'PASS' for r in out['results'])
    out['summary'] = {'scenarios': n, 'pass': p, 'fail': n - p,
                      'failed': [r['id'] for r in out['results'] if r['result'] == 'FAIL']}
    text = json.dumps(out, indent=1, sort_keys=True)
    if a.out:
        with open(a.out, 'w') as f:
            f.write(text + '\n')
    for r in out['results']:
        print(f'{r["result"]}  {r["id"]:34s} {r["detail"][:150]}')
    print(json.dumps(out['summary']))
    return 0 if p == n else 1


if __name__ == '__main__':
    sys.exit(main())
