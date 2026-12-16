"""Final state of every fixture campaign of the recorded acceptance run, read from the collected evidence (the run's
temporary roots were removed afterwards). Open reservations and incidents come from the candidate's own Budget.totals()
on a temporary copy of each ledger (read-only for the evidence)."""
import collections
import glob
import json
import os
import shutil
import sys
import tempfile

sys.path.insert(0, sys.argv[1])
from campaignops import budget as B  # noqa: E402

rows = []
for st in sorted(glob.glob(os.path.join(sys.argv[2], '*', '*', 'status.json'))):
    d = os.path.dirname(st)
    s = json.load(open(st))
    crit = s.get('critical') if isinstance(s.get('critical'), dict) else {}
    led = '-'
    if os.path.exists(os.path.join(d, 'budget.jsonl')):
        with tempfile.TemporaryDirectory() as t:
            for f in ('manifest.json', 'budget.jsonl', 'budget.witness.json', 'identity.json'):
                if os.path.exists(os.path.join(d, f)):
                    shutil.copyfile(os.path.join(d, f), os.path.join(t, f))
            b = B.Budget.for_campaign(t)
            state, _ = b.check()
            if state == 'corrupt':
                led = 'corrupt (damaged on purpose by the scenario)'
            else:
                tot = b.totals()
                led = f'{state}; open {len(tot["open"])}; incidents {len(tot["incidents"])}'
    rows.append((os.path.relpath(d, sys.argv[2]), s.get('state'), crit.get('state', '-') or '-',
                 (s.get('safeStop') or {}).get('phase') or '-', led))
print('campaign\tfinal state\tcritical\tsafe stop\tledger (2.1.0 check; open reservations; incidents)')
for r in rows:
    print('\t'.join(str(x) for x in r))
c = collections.Counter(r[1] for r in rows)
op = [r[0] for r in rows if 'open ' in r[4] and not r[4].split('open ')[1].startswith('0')]
print(f'# {len(rows)} campaigns: {dict(c)}; critical unresolved: {sum(1 for r in rows if r[2] == "unresolved")}; '
      f'ledgers with open reservations: {op}')
