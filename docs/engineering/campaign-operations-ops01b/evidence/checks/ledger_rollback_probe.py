"""Does a campaign's budget ledger replay under a given snapshot's budget.py? Prints check() and totals() per ledger.
Read-only: the ledger is replayed from a temporary copy (the evidence directory is never written)."""
import importlib
import os
import shutil
import sys
import tempfile

snap = sys.argv[1]
sys.path.insert(0, snap)
B = importlib.import_module('campaignops.budget')
for cdir in sys.argv[2:]:
    with tempfile.TemporaryDirectory() as t:
        for f in ('manifest.json', 'budget.jsonl', 'budget.witness.json', 'identity.json'):
            if os.path.exists(os.path.join(cdir, f)):
                shutil.copyfile(os.path.join(cdir, f), os.path.join(t, f))
        name = os.path.relpath(cdir, os.path.dirname(os.path.dirname(cdir)))
        b = B.Budget.for_campaign(t)
        r = b.check()  # never raises for a corrupt ledger (2.0.0 and 2.1.0)
        closed = '"kind":"close"' in open(os.path.join(t, 'budget.jsonl'), encoding='utf-8').read()
        if r[0] == 'corrupt':
            print(f'{name}: closed={closed} check=corrupt ({r[1].split("budget.jsonl ")[-1]})')
            continue
        tot = b.totals()
        print(f'{name}: closed={closed} check={r[0]} spent={tot.get("spent")} open={len(tot.get("open") or [])} '
              f'incidents={len(tot.get("incidents") or [])}')
