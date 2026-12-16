#!/usr/bin/env python3
"""OPS01A F1 reproducer: budget-ledger integrity and hard-cap enforcement.

Runs the same cases against a tool directory given on the command line (the accepted baseline export, or the fixed
tree) in fresh temporary campaign directories. Nothing touches real campaign state. Each case prints whether the
behaviour is DEFECTIVE (the baseline defect is present) or SOUND.

  python3 -I -B f1_budget_repro.py TOOL_DIR OUT_JSON
"""
import json
import math
import os
import shutil
import sys
import tempfile

tool = os.path.abspath(sys.argv[1])
sys.path.insert(0, tool)
from campaignops import budget as B  # noqa: E402
from campaignops import release  # noqa: E402

CAP = {'requestedEvaluations': 100}
results = []


def case(name, expectation):
    def deco(fn):
        d = tempfile.mkdtemp(prefix='ops01a-f1-')
        try:
            observed, defective = fn(d)
        except Exception as e:  # noqa: BLE001 — the observed behaviour IS the result
            observed, defective = f'raised {type(e).__name__}: {e}', None
        finally:
            shutil.rmtree(d, ignore_errors=True)
        results.append({'case': name, 'expectedSound': expectation, 'observed': str(observed)[:400],
                        'defective': defective})
        return fn
    return deco


def refused(fn):
    try:
        fn()
        return False, None
    except (B.BudgetRefused, ValueError, KeyError, TypeError, RuntimeError) as e:
        return True, f'{type(e).__name__}: {e}'
    except Exception as e:  # noqa: BLE001
        return True, f'{type(e).__name__}: {e}'


def lines(d):
    p = os.path.join(d, 'budget.jsonl')
    return open(p).read() if os.path.exists(p) else ''


@case('reserve NaN', 'refused (NaN is not an amount)')
def _(d):
    ok, why = refused(lambda: B.Budget(d, CAP).reserve('j', {'requestedEvaluations': float('nan')}))
    return (why or 'admitted: ' + lines(d)), not ok


@case('reserve boolean', 'refused (a boolean is not a count)')
def _(d):
    ok, why = refused(lambda: B.Budget(d, CAP).reserve('j', {'requestedEvaluations': True}))
    return (why or 'admitted: ' + lines(d)), not ok


@case('reserve fractional evaluation count', 'refused (evaluation counts are integral)')
def _(d):
    ok, why = refused(lambda: B.Budget(d, CAP).reserve('j', {'requestedEvaluations': 0.5}))
    return (why or 'admitted: ' + lines(d)), not ok


@case('reserve unexpected counter', 'refused (counter outside the declared schema)')
def _(d):
    ok, why = refused(lambda: B.Budget(d, CAP).reserve('j', {'requestedEvaluations': 1, 'bogusCounter': 5}))
    return (why or 'admitted: ' + lines(d)), not ok


@case('cap Infinity', 'refused (a cap must be finite)')
def _(d):
    b = B.Budget(d, {'requestedEvaluations': float('inf')})
    ok, why = refused(lambda: b.reserve('j', {'requestedEvaluations': 10 ** 12}))
    return (why or 'admitted 1e12 under an infinite cap'), not ok


@case('settle actual > reservation and > cap', 'recorded truthfully AND a fail-closed incident')
def _(d):
    b = B.Budget(d, CAP)
    rid, _t = b.reserve('j', {'requestedEvaluations': 80})
    e = b.settle(rid, {'requestedEvaluations': 120}, 'success')
    t = b.totals()
    incident = 'incident' in lines(d)
    return (f'settle returned charged={e.get("charged")}; committed {t["committed"]} cap {CAP}; incident recorded: '
            f'{incident}'), not incident


@case('conflicting duplicate settlement', 'refused as a conflict')
def _(d):
    b = B.Budget(d, CAP)
    rid, _t = b.reserve('j', {'requestedEvaluations': 50})
    b.settle(rid, {'requestedEvaluations': 10}, 'success')
    ok, why = refused(lambda: b.settle(rid, {'requestedEvaluations': 40}, 'success'))
    if ok:
        return why, False
    return f'second, conflicting settlement accepted silently: {b.settle(rid, {"requestedEvaluations": 40}, "x")}', True


@case('settle with malformed telemetry vs missing telemetry', 'distinguished (malformed = incident)')
def _(d):
    b = B.Budget(d, CAP)
    r1, _t = b.reserve('a', {'requestedEvaluations': 10})
    r2, _t = b.reserve('b', {'requestedEvaluations': 10})
    e1 = b.settle(r1, {}, 'success')
    e2 = b.settle(r2, {'requestedEvaluations': 'abc'}, 'success')
    same = {k: v for k, v in e1.items() if k not in ('t', 'id', 'job', 'actual')} == \
        {k: v for k, v in e2.items() if k not in ('t', 'id', 'job', 'actual')}
    return f'missing → {e1}; malformed → {e2}', same


@case('negative charge', 'refused (spend can never be reduced)')
def _(d):
    b = B.Budget(d, CAP)
    rid, _t = b.reserve('j', {'requestedEvaluations': 100})
    b.settle(rid, {'requestedEvaluations': 100}, 'success')
    ok, why = refused(lambda: b.charge('x', {'requestedEvaluations': -60}))
    if ok:
        return why, False
    ok2, why2 = refused(lambda: b.reserve('k', {'requestedEvaluations': 50}))
    return f'negative charge accepted; a further reservation of 50 at a spent cap: {"refused" if ok2 else "ADMITTED"}', True


@case('NaN charge creates headroom', 'refused')
def _(d):
    b = B.Budget(d, CAP)
    rid, _t = b.reserve('j', {'requestedEvaluations': 100})
    b.settle(rid, {'requestedEvaluations': 100}, 'success')
    ok, why = refused(lambda: b.charge('x', {'requestedEvaluations': float('nan')}))
    if ok:
        return why, False
    ok2, _w = refused(lambda: b.reserve('k', {'requestedEvaluations': 1000}))
    return f'NaN charge accepted; then a reservation of 1000 at a spent cap of 100: {"refused" if ok2 else "ADMITTED"}', True


@case('malformed line in the middle of the ledger', 'fail closed (ledger corrupt)')
def _(d):
    b = B.Budget(d, CAP)
    rid, _t = b.reserve('j', {'requestedEvaluations': 90})
    with open(b.path, 'a') as f:
        f.write('{"kind": "reserve", "id": "garbled\n')
    ok, why = refused(lambda: b.reserve('k', {'requestedEvaluations': 5}))
    return (why or 'admitted after a malformed line (silently skipped)'), not ok


@case('truncated final record', 'fail closed (ledger corrupt)')
def _(d):
    b = B.Budget(d, CAP)
    with open(b.path, 'a') as f:
        f.write('{"t": "2026-12-16T00:00:00.000Z", "kind": "reserve", "id": "r1", "job": "j", "amounts": {"requestedEv')
    ok, why = refused(lambda: b.reserve('k', {'requestedEvaluations': 100}))
    return (why or 'admitted 100 (the full cap) after a truncated reservation record'), not ok


@case('unknown record kind', 'fail closed')
def _(d):
    b = B.Budget(d, CAP)
    with open(b.path, 'a') as f:
        f.write(json.dumps({'t': 'x', 'kind': 'refund', 'id': 'z', 'amounts': {'requestedEvaluations': 1000}}) + '\n')
    ok, why = refused(lambda: b.reserve('k', {'requestedEvaluations': 10}))
    return (why or 'admitted; the unknown record kind was ignored'), not ok


@case('duplicate reservation id', 'fail closed')
def _(d):
    b = B.Budget(d, CAP)
    for amt in (90, 1):
        with open(b.path, 'a') as f:
            f.write(json.dumps({'t': 'x', 'kind': 'reserve', 'id': 'dup', 'job': 'j',
                                'amounts': {'requestedEvaluations': amt}, 'owner': {}}) + '\n')
    ok, why = refused(lambda: b.reserve('k', {'requestedEvaluations': 50}))
    t = b.totals()
    return (why or f'admitted 50; the duplicate id overwrote the 90 reservation (committed {t["committed"]})'), not ok


@case('settlement of an unknown reservation in the ledger', 'fail closed')
def _(d):
    b = B.Budget(d, CAP)
    with open(b.path, 'a') as f:
        f.write(json.dumps({'t': 'x', 'kind': 'settle', 'id': 'nope', 'charged': {'requestedEvaluations': 5}}) + '\n')
    ok, why = refused(lambda: b.reserve('k', {'requestedEvaluations': 5}))
    return (why or 'admitted; the orphan settlement was ignored'), not ok


@case('absent ledger (control)', 'admitted (absent = empty, not corrupt)')
def _(d):
    ok, why = refused(lambda: B.Budget(d, CAP).reserve('j', {'requestedEvaluations': 100}))
    return (why or 'admitted 100 of 100 on an absent ledger'), ok


out = {'tool': tool, 'toolDigest': release.digest(tool), 'python': sys.version.split()[0],
       'cases': results, 'defective': sum(1 for r in results if r['defective']),
       'sound': sum(1 for r in results if r['defective'] is False),
       'unknown': sum(1 for r in results if r['defective'] is None)}
with open(sys.argv[2], 'w') as f:
    json.dump(out, f, indent=1)
    f.write('\n')
for r in results:
    print(f'{"DEFECTIVE" if r["defective"] else ("SOUND" if r["defective"] is False else "UNKNOWN")}  {r["case"]}: '
          f'{r["observed"][:150]}')
print(f'tool {out["toolDigest"][:16]}: {out["defective"]} defective, {out["sound"]} sound, {out["unknown"]} unknown')
