#!/usr/bin/env python3
"""MSD1-A01 frozen_candidates_reproduce.json: per frozen candidate, the exact inputs and commands that reproduce its
training result with the explicit range (brief §6.3, §8) — a companion of the sealed frozen_candidates.json, which is
read-only and is not edited.  Reads sealed / exported records only.  Run from the repository root:

  python3 -I tools/multi-security-d1-pool/reproduce.py
"""
import hashlib, json

S = 'research/multi-security-d1-pool'


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def j(p):
    dec = {'__Inf': float('inf'), '__-Inf': float('-inf'), '__NaN': float('nan')}
    with open(p) as f:
        return json.load(f, object_hook=lambda d: {k: (dec.get(v, v) if isinstance(v, str) else v) for k, v in d.items()})


fc = j(f'{S}/frozen_candidates.json')
pins = j(f'{S}/data/DOOR_PINS.json')
ex = {(c['symbol'], c['role']): c for c in j(f'{S}/results/diagnostics/exports.json')['candidates']}
rows = []
for s in fc['symbols']:
    sym = s['symbol']
    d24 = pins['symbols'][sym]['doors']['D24']
    for c in s['candidates']:
        stage = 'refine' if '/refine/' in c['label'] else 'broad'
        q = f'{S}/results/qualification/C24/{sym}-{stage}.json'
        x = ex[(sym, c['role'])]
        rows.append({
            'symbol': sym,
            'role': c['role'],
            'status': c['status'],
            'label': c['label'],
            'phenotypeId': c['id'],
            'cfgSha256': c['cfgSha256'],
            'range': '2016-01-04 → 2024-12-31 (America/New_York sessions; 2,264 sessions; door D24)',
            'door': {'name': f'{sym}-D24', 'bytes': d24['bytes'], 'rows': d24['rows'], 'sha256': d24['sha256'], 'lastRowUtc': d24['lastRowUtc'], 'source': f'byte prefix of data/{sym}/data.csv (canonical, git-ignored; data/DOOR_PINS.json)'},
            'officialRecord': {'file': q, 'sha256': sha(q), 'what': 'the official GPU evaluation (centre, eight stresses, selection 2 × 128 and confirmation 3 × 128 neighbourhoods) sealed at C24 qualification'},
            'centre': {'net': x['pnl']['netUsd'], 'markedDd': x['risk']['markedDd']['usd'], 'lots': x['activity']['trades']},
            'cpuReplay': {
                'command': 'GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports',
                'what': 'canonical TypeScript engine replay of the frozen cfg on the D24 door (arm D options: the symbol in the VGT-named slot; the GDX-named slot and Growth disabled), ledger re-marked from the raw minute bars and reconciled with the engine and the sealed record',
                'reconciled': x['reconciliation']['ok'],
                'outputs': x['files'],
            },
        })
out = {
    'kind': 'MSD1-A01 frozen-candidate reproduction (companion of the sealed frozen_candidates.json)',
    'frozenCandidates': {'file': f'{S}/frozen_candidates.json', 'sha256': sha(f'{S}/frozen_candidates.json')},
    'officialCommands': f'{S}/RUN_COMMANDS.md (Phase 3–4: the chain chains/chain.sh C19 C21 C23 C24; each stage refuses to rerun once sealed)',
    'note': 'the frozen cfg JSON is in frozen_candidates.json (candidates[].cfg, cfgSha256 = sha256 of its canonical JSON); validation window 2025-01-01 → 2026-10-23 never opened',
    'candidates': rows,
}
with open(f'{S}/frozen_candidates_reproduce.json', 'w') as f:
    json.dump(out, f, indent=1, ensure_ascii=False)
    f.write('\n')
print(f'frozen_candidates_reproduce.json: {len(rows)} candidates, all reconciled: {all(r["cpuReplay"]["reconciled"] for r in rows)}')
