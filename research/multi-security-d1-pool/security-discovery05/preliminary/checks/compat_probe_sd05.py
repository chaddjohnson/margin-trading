"""SD05 compatibility probe (read-only): manifests and budget ledgers of earlier acceptance evidence under the 2.1.0
snapshot and the 2.1.1 candidate. Full sets, not samples: every raw `*.manifest.json` and every campaign directory with
a `budget.jsonl` under each given evidence root. Ledgers are replayed from temporary copies (evidence never written).

usage: compat_probe_sd05.py <snapshot-2.1.0> <candidate-tools-campaign> <label>=<evidence-root> ...
"""
import glob
import importlib.util
import json
import os
import shutil
import sys
import tempfile


def load(tool, name):
    """campaignops.<name> of one tool directory, as an isolated package (two versions side by side)."""
    pkg = f'cops_{abs(hash(tool))}'
    if pkg not in sys.modules:
        spec = importlib.util.spec_from_file_location(pkg, os.path.join(tool, 'campaignops', '__init__.py'),
                                                      submodule_search_locations=[os.path.join(tool, 'campaignops')])
        mod = importlib.util.module_from_spec(spec)
        sys.modules[pkg] = mod
        spec.loader.exec_module(mod)
    return importlib.import_module(f'{pkg}.{name}')


def manifest_verdict(M, path):
    raw = json.load(open(path))
    try:
        r = M.normalize(raw)
        probs = r[1] if isinstance(r, tuple) else []
    except Exception as e:  # noqa: BLE001
        probs = [f'{type(e).__name__}: {str(e).splitlines()[-1] if str(e) else e}']
    return 'accepted' if not probs else 'refused: ' + '; '.join(str(p) for p in probs)[:200]


def ledger_verdict(B, cdir):
    with tempfile.TemporaryDirectory() as t:
        for f in ('manifest.json', 'budget.jsonl', 'budget.witness.json', 'identity.json'):
            if os.path.exists(os.path.join(cdir, f)):
                shutil.copyfile(os.path.join(cdir, f), os.path.join(t, f))
        b = B.Budget.for_campaign(t)
        r = b.check()
        closed = '"kind":"close"' in open(os.path.join(t, 'budget.jsonl'), encoding='utf-8').read()
        if r[0] == 'corrupt':
            return closed, f'corrupt ({r[1].split("budget.jsonl ")[-1][:120]})'
        tot = b.totals()
        return closed, (f'{r[0]} spent={json.dumps(tot.get("spent"), sort_keys=True)} open={len(tot.get("open") or [])} '
                        f'incidents={len(tot.get("incidents") or [])}')


def main():
    old, new = sys.argv[1], sys.argv[2]
    tools = {'2.1.0': old, '2.1.1': new}
    M = {k: load(v, 'manifest') for k, v in tools.items()}
    B = {k: load(v, 'budget') for k, v in tools.items()}
    bad = 0
    for arg in sys.argv[3:]:
        label, root = arg.split('=', 1)
        mans = sorted(glob.glob(os.path.join(root, '**', '*.manifest.json'), recursive=True))
        cnt = {k: {'accepted': 0, 'refused': 0} for k in tools}
        print(f'# {label}: {len(mans)} raw manifests (full set under {os.path.basename(root.rstrip("/"))})')
        for p in mans:
            v = {k: manifest_verdict(M[k], p) for k in tools}
            for k in tools:
                cnt[k]['accepted' if v[k] == 'accepted' else 'refused'] += 1
            same = v['2.1.0'] == v['2.1.1']
            bad += not same
            if v['2.1.1'] != 'accepted' or not same:
                print(f'  {"SAME" if same else "DIFFERS"} {os.path.relpath(p, root)}: 2.1.0 {v["2.1.0"]} | 2.1.1 {v["2.1.1"]}')
        print(f'  manifests: ' + '; '.join(f'{k} {c["accepted"]} accepted, {c["refused"]} refused' for k, c in cnt.items()))
        ledgers = sorted(os.path.dirname(p) for p in glob.glob(os.path.join(root, '**', 'budget.jsonl'), recursive=True))
        closed_n, diff = 0, 0
        verdicts = {}
        for d in ledgers:
            (c1, v1), (c2, v2) = ledger_verdict(B['2.1.0'], d), ledger_verdict(B['2.1.1'], d)
            closed_n += c2
            kind = v2.split(' ')[0]
            verdicts[kind] = verdicts.get(kind, 0) + 1
            if v1 != v2:
                diff += 1
                print(f'  LEDGER DIFFERS {os.path.relpath(d, root)}: 2.1.0 {v1} | 2.1.1 {v2}')
        bad += diff
        print(f'  ledgers: {len(ledgers)} (with p1: {sum("/p1/" in d + "/" for d in ledgers)}), closed {closed_n}, '
              f'verdicts under 2.1.1 {json.dumps(verdicts, sort_keys=True)}, differing between versions {diff}')
    print(f'differences: {bad}')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
