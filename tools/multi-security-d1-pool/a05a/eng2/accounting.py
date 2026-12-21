#!/usr/bin/env python3
"""MSD1 A05A offline continuation §3B: accounting reconciliation, built as an INDEPENDENT reconstruction.

It imports nothing from runner_v2 or main.ts. From the files a fixture run leaves on disk, it rebuilds what every try
should have been charged, then compares that with the ledger's own settlements:
  journal.jsonl            the per-results hash chain (its chain is recomputed here: sha256 of the canonical entry
                           without its `sha`)
  <job>/try-NN-aK/         usage-detail.json (submitted, gate, fresh, hits, CPU wall) and usage.json
  ledger/budget.jsonl      the DirectLedger's reserve/settle records (A05A_TEST_LEDGER)
Expected charge of a try: a completed try with valid usage → submitted + gate (GPU s as reported; CPU-reference: 0
GPU s); a try without usage (killed, lost) → its full reservation (conservative); a lost evaluator (exit 78) → its full
reservation. Every count is SIMULATED (fixture evaluators, no GPU, no market data); nothing here is real spend.

  python3 -I -B accounting.py --ea EA_WORK --chain CHAIN_WORK [--regressions REVIEW2.json] --matrix MATRIX --out DIR
"""
import argparse
import glob
import hashlib
import json
import os
import re
import sys

GATE = 29  # official.ts: a pool run's parity set poolParitySet(…, 2 × 14) = 28 subjects + 1 smoke kernel


def canon(o):
    return json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False) + '\n'


def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()


def lines(p):
    if not os.path.exists(p):
        return []
    with open(p) as f:
        return [json.loads(x) for x in f if x.strip()]


def rj(p):
    with open(p) as f:
        return json.load(f)


def chain_ok(entries):
    prev = '0' * 64
    for n, e in enumerate(entries):
        body = {k: v for k, v in e.items() if k != 'sha'}
        if e.get('n') != n or e.get('prev') != prev or sha(canon(body)) != e.get('sha'):
            return False, n
        prev = e['sha']
    return True, len(entries)


def tries_of(res):
    """Every try directory of a results root: (job, label, detail or None, usage or None)."""
    out = {}
    for d in sorted(glob.glob(os.path.join(res, 'C*', 'jobs', '*', 'try-*'))):
        job = os.path.basename(os.path.dirname(d))
        m = re.match(r'try-(\d+)-a(\d+)$', os.path.basename(d))
        label = f'{job}-a{int(m.group(2))}-t{int(m.group(1))}'
        det = os.path.join(d, 'usage-detail.json')
        us = os.path.join(d, 'usage.json')
        out[label] = {'job': job, 'detail': rj(det) if os.path.exists(det) else None,
                      'usage': rj(us) if os.path.exists(us) else None}
    return out


def distinct_of(res, job):
    """Distinct phenotype ids in the job's durable evaluation log (state/points.jsonl), across tries."""
    ids = set()
    for p in glob.glob(os.path.join(res, 'C*', 'jobs', job, 'state', 'points.jsonl')):
        for e in lines(p):
            pid = ((e.get('v') or {}).get('p') or {}).get('id')
            if pid:
                ids.add(pid)
    return ids


def reconstruct(name, res, ledger_entries):
    j = lines(os.path.join(res, 'journal.jsonl'))
    ok, n = chain_ok(j)
    tries = tries_of(res)
    reserves = {e['job']: e for e in ledger_entries if e['kind'] == 'reserve'}
    settles = {}
    dup = []
    for e in ledger_entries:
        if e['kind'] == 'settle':
            if e['id'] in settles:
                dup.append(e['id'])
            settles[e['id']] = e
    rows, problems = [], []
    for label, t in tries.items():
        r = reserves.get(label)
        if not r:
            continue  # this ledger holds another results root's tries (shared fixture ledger)
        s = settles.get(r['id'])
        det, us = t['detail'], t['usage']
        cpu = label.endswith(tuple(f'-cpuref-a{a}-t{k}' for a in range(1, 9) for k in range(1, 9))) or \
            '-cpuref-' in label
        jr = [e for e in j if e.get('label') == label]
        completed = any(e['kind'] == 'complete' for e in jr) or any(
            e['kind'] == 'settle' and str(e.get('outcome', '')).startswith('complete') for e in jr)
        if det and us and completed:
            exp_req = det['submitted'] + det['gate']
            exp_gpu = 0 if cpu else us['gpuJobSeconds']
            basis = 'submitted + gate (reported)'
            if det['gate'] != (0 if cpu else GATE):
                problems.append(f'{label}: gate {det["gate"]}')
            if us['requestedEvaluations'] != exp_req:
                problems.append(f'{label}: usage {us["requestedEvaluations"]} ≠ submitted + gate {exp_req}')
        else:
            exp_req, exp_gpu = r['amounts']['requestedEvaluations'], r['amounts']['gpuJobSeconds']
            basis = 'no valid usage: full reservation (conservative)'
        got = (s or {}).get('charged') or None
        row = {'label': label, 'job': t['job'], 'backend': 'cpu' if cpu else 'gpu',
               'reserved': r['amounts'], 'settled': got, 'expected': {'requestedEvaluations': exp_req,
                                                                     'gpuJobSeconds': exp_gpu},
               'basis': basis, 'outcome': (s or {}).get('outcome', 'OUTSTANDING').split(';')[0],
               'submitted': (det or {}).get('submitted'), 'gate': (det or {}).get('gate'),
               'fresh': (det or {}).get('fresh'), 'hits': (det or {}).get('hits'),
               'cpuWallSeconds': (det or {}).get('cpuWallSeconds', 0)}
        if got is None:
            problems.append(f'{label}: reserved, never settled')
        elif got != row['expected']:
            problems.append(f'{label}: settled {got} ≠ reconstructed {row["expected"]}')
        rows.append(row)
    orphan = [e['job'] for e in ledger_entries if e['kind'] == 'settle' and e['id'] not in
              {r['id'] for r in reserves.values()}]
    if dup:
        problems.append(f'duplicate settlements {dup}')
    if not ok:
        problems.append(f'journal hash chain breaks at {n}')

    def tot(backend):
        rs = [r for r in rows if backend in (None, r['backend'])]
        g = lambda f, u: sum(((r[f] or {}).get(u) or 0) for r in rs)  # noqa: E731
        return {'tries': len(rs), 'requested': sum(r['submitted'] or 0 for r in rs),
                'gate': sum(r['gate'] or 0 for r in rs), 'executed': sum(r['fresh'] or 0 for r in rs),
                'hit': sum(r['hits'] or 0 for r in rs),
                'inCallDuplicates': sum((r['submitted'] or 0) - (r['fresh'] or 0) - (r['hits'] or 0) for r in rs),
                'distinctPhenotypes': len(set().union(*[distinct_of(res, j) for j in {r['job'] for r in rs}])),
                'reserved': g('reserved', 'requestedEvaluations'), 'settled': g('settled', 'requestedEvaluations'),
                'outstanding': sum(r['reserved']['requestedEvaluations'] for r in rs if r['settled'] is None),
                'gpuJobSecondsReserved': g('reserved', 'gpuJobSeconds'),
                'gpuJobSecondsSettled': g('settled', 'gpuJobSeconds'),
                'cpuWallSeconds': sum(r['cpuWallSeconds'] or 0 for r in rs)}
    return {'root': name, 'journalEntries': len(j), 'journalChain': ok, 'tries': len(rows),
            'orphanSettlements': orphan, 'duplicateSettlements': dup, 'problems': problems,
            'totals': {'all': tot(None), 'gpu': tot('gpu'), 'cpu': tot('cpu')}, 'rows': rows}


def matrix_gate(matrix):
    m = rj(matrix)
    jobs = m['search'] + m['confirmation']
    gates = [j['requested']['gate'] for j in jobs]
    bound = sum(j['plannedBound'] for j in jobs)
    items = sum(sum(v for k, v in j['requested'].items() if k != 'gate') for j in jobs)
    return {'jobs': len(jobs), 'search': len(m['search']), 'confirmation': len(m['confirmation']),
            'everyJobGate29': all(g == GATE for g in gates), 'gateTotal': sum(gates),
            'gateTotalEquals27840': sum(gates) == 27_840, 'plannedBoundTotal': bound,
            'plannedBoundIsItemsPlusGateOnce': bound == items + sum(gates), 'itemsTotal': items}


def mini_confirmation(chain_rows):
    """The 340 versus 244 question: MINI pooledK 4 × perConfirmed 34 = 136 pooled; ≤ 3 × 34 = 102 supplement; ≤ 6
    concentration; previous-fold rows/nbhd at C21+ (not at C19). The old fixture confirmed 10 × 34 = 340 (the full
    pooledK 10 with the MINI per-centre count), i.e. it never bound the MINI schedule to the confirmation."""
    out = []
    for r in chain_rows:
        if r['job'].endswith('-confirm') and r['submitted'] is not None:
            out.append({'job': r['job'], 'submitted': r['submitted'], 'gate': r['gate']})
    c19 = [o for o in out if '-C19-' in o['job']]
    return {'rule': 'MINI: 4 × 34 pooled + ≤ 3 × 34 arm-leader supplement + ≤ 6 concentration (C19: no previous fold)',
            'boundNonGateC19': 4 * 34 + 3 * 34 + 6, 'oldFixtureNonGate': 10 * 34,
            'maxObservedNonGateC19': max((o['submitted'] for o in c19), default=None),
            'allC19WithinBound': all(o['submitted'] <= 244 for o in c19), 'confirmations': out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ea', required=True)
    ap.add_argument('--chain', required=True)
    ap.add_argument('--regressions')
    ap.add_argument('--matrix', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    ea_ledger = lines(os.path.join(a.ea, 'ledger', 'budget.jsonl'))
    roots = []
    for name in ('ea-gpu', 'ea-cpu', 'ea3r', 'ea3s', 'ea3k', 'ea3l'):
        res = os.path.join(a.ea, name, 'res')
        if os.path.isdir(res):
            roots.append(reconstruct(name, res, ea_ledger))
    chain = reconstruct('fixture-chain', os.path.join(a.chain, 'res'), lines(os.path.join(a.chain, 'ledger',
                                                                                          'budget.jsonl')))
    roots.append(chain)
    led_res = sum((e['amounts']['requestedEvaluations'] for e in ea_ledger if e['kind'] == 'reserve'))
    led_set = sum((e['charged']['requestedEvaluations'] for e in ea_ledger if e['kind'] == 'settle' and
                   e.get('charged')))
    rec_set = sum(r['totals']['all']['settled'] for r in roots if r['root'] != 'fixture-chain')
    reg = {}
    if a.regressions and os.path.exists(a.regressions):
        rr = rj(a.regressions)
        for row in rr.get('rows', rr.get('scenarios', [])):
            if row.get('id') in ('S03', 'S04', 'S05', 'S06', 'S07', 'S09', 'S21', 'S22', 'S23'):
                reg[row['id']] = {'verdict': 'PASS' if row.get('pass') else 'FAIL', 'assert': row.get('title'),
                                  'observed': row.get('observed'), 'kind': row.get('kind')}
    out = {'schema': 'msd1-a05a-accounting-reconciliation/1',
           'simulated': True,
           'note': 'fixture evaluators, DirectLedger: every count is simulated; real spend this assignment is 0 '
                   'requested evaluations, 0 GPU jobs, 0 GPU-job seconds, 0 market-data reads',
           'gateTrace': {
               'checks': GATE,
               'composition': '28 precommitted pool parity subjects (official.ts poolParitySet(poolDomain, 2 × '
                              'parityMiniSet 14)) + 1 smoke kernel',
               'path': ['openJob (src/gpu-jobs/jobs.ts) → openOfficialGpuSession runs smoke + parity on the server '
                        'directly, before any study item (official.ts steps 5 and 8)',
                        'officialEvaluator.ts constructs LabEvaluator AFTER the session opened: requested = 0',
                        'LabEvaluator.eval counts submitted items only (evaluator.ts: requested += items.length)',
                        'main.ts: usage.requestedEvaluations = submitted + gateOf(job) (29 GPU; 0 CPU-reference)',
                        'usage.json → runner_v2 result → ledger settle (charged once per try)'],
               'countedOnce': 'the gate subjects never pass through LabEvaluator.eval, so submitted excludes them; '
                              'main.ts adds them once per try; a retry opens a new session and pays its own 29 '
                              '(actual work, reserved in its own reservation)'},
           'matrix': matrix_gate(a.matrix),
           'miniConfirmation': mini_confirmation(chain['rows']),
           'ledgerCrossCheck': {'eaLedgerReserved': led_res, 'eaLedgerSettled': led_set,
                                'reconstructedSettled': rec_set, 'equal': led_set == rec_set},
           'regressions': reg,
           'roots': [{k: v for k, v in r.items() if k != 'rows'} for r in roots],
           'problems': [p for r in roots for p in r['problems']]}
    out['verdict'] = 'PASS' if (not out['problems'] and out['ledgerCrossCheck']['equal'] and
                                out['matrix']['gateTotalEquals27840'] and out['matrix']['plannedBoundIsItemsPlusGateOnce']
                                and out['miniConfirmation']['allC19WithinBound'] and
                                all(r['journalChain'] for r in roots)) else 'FAIL'
    with open(os.path.join(a.out, 'ACCOUNTING.json'), 'w') as f:
        json.dump(out, f, indent=1, sort_keys=True)
        f.write('\n')
    with open(os.path.join(a.out, 'ACCOUNTING-rows.json'), 'w') as f:
        json.dump({r['root']: r['rows'] for r in roots}, f, indent=1, sort_keys=True)
        f.write('\n')
    print(json.dumps({'verdict': out['verdict'], 'problems': out['problems'][:10], 'matrix': out['matrix'],
                      'cross': out['ledgerCrossCheck'],
                      'totals': {r['root']: r['totals']['all'] for r in roots}}, indent=1))
    return 0 if out['verdict'] == 'PASS' else 1


if __name__ == '__main__':
    sys.exit(main())
