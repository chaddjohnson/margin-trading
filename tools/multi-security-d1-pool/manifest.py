#!/usr/bin/env python3
"""MSD1-A01 manifest.json (brief §8): research/run identity, Git base and head, commands, dataset hashes and coverage,
engine / optimizer fingerprints, cost and risk definitions, date boundaries, the seed and budget plan with the executed
status, and the reproducibility / checkpoint locations — assembled from the study's own records (no evaluation, no
secret). Run from the repository root:  python3 -I tools/multi-security-d1-pool/manifest.py
"""
import glob, hashlib, json, os, subprocess, time

S = 'research/multi-security-d1-pool'
R = os.getcwd()


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


def j(p):
    def dec(v):
        return {'__Inf': float('inf'), '__-Inf': float('-inf'), '__NaN': float('nan')}.get(v, v) if isinstance(v, str) else v
    with open(p) as f:
        return json.load(f, object_hook=lambda d: {k: dec(v) for k, v in d.items()})


def git(*a):
    return subprocess.run(['git', *a], capture_output=True, text=True).stdout.strip()


def maybe(p):
    return j(p) if os.path.exists(p) else None


adoption = j(f'{S}/STANDARD_ADOPTION.json')
pins = j(f'{S}/data/DOOR_PINS.json')
audit = j(f'{S}/DATA_AUDIT.json')
freeze = maybe(f'{S}/results/protocol-freeze.json')
gates = maybe(f'{S}/results/engineering/gates.json')
acc = j('config/gpu-backend/acceptance.json')
fc = maybe(f'{S}/frozen_candidates.json')
seals = [json.loads(l) for l in open(f'{S}/results/seals.jsonl')] if os.path.exists(f'{S}/results/seals.jsonl') else []
ledger_rows = []
for f in sorted(glob.glob(f'{S}/results/**/*.json', recursive=True)):
    if os.access(f, os.W_OK):
        continue
    try:
        d = j(f)
    except Exception:
        continue
    if isinstance(d, dict) and 'requested' in d and d.get('stage') in ('search', 'qualification', 'slice'):
        ledger_rows.append({'file': f, 'stage': d['stage'], 'cutoff': d.get('cutoff'), 'symbol': d.get('symbol'), 'requested': d['requested'], 'fresh': (d.get('compute') or {}).get('fresh'), 'job': d.get('job')})

stages = {}
for cut in ['C19', 'C21', 'C23', 'C24']:
    for sym in ['COPX', 'ITB', 'DE', 'DIS', 'IYT', 'VGT', 'GDX']:
        sel = f'{S}/results/selection/{cut}/{sym}.json'
        stages[f'{cut}/{sym}'] = 'selection sealed' if os.path.exists(sel) else ('search started' if os.path.exists(f'{S}/results/search/{cut}/{sym}-broad.json') else 'not started')
    stages[f'{cut}/selection'] = os.path.exists(f'{S}/results/selection/{cut}.json')
    if cut != 'C24':
        stages[f'{cut}/slices'] = os.path.exists(f'{S}/results/slices/{cut}.json')
stages['sequential'] = os.path.exists(f'{S}/results/sequential.json')
stages['frozen_candidates'] = os.path.exists(f'{S}/frozen_candidates.json')

manifest = {
    'kind': 'MSD1-A01 manifest',
    'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
    'research': {'study': S, 'protocol': 'MSD1-A01 1.0.0', 'assignment': '01 — comparable standalone D1 optimization and frozen training baseline', 'brief': {'file': f'{S}/brief/BRIEF.md', 'sha256': sha(f'{S}/brief/BRIEF.md')}},
    'git': {'branch': git('rev-parse', '--abbrev-ref', 'HEAD'), 'base': 'ef0014bcb7308435e6e3a730dff18c290e193def (main)', 'head': git('rev-parse', 'HEAD'), 'workingTreeStudyClean': git('status', '--porcelain', '--', S, 'src/multi-security-d1-pool', 'tools/multi-security-d1-pool') == ''},
    'standard': adoption['standard'],
    'protocol': {'file': f'{S}/PROTOCOL.md', 'sha256': sha(f'{S}/PROTOCOL.md'), 'frozenSha256': (freeze or {}).get('protocol', {}).get('sha256'), 'frozenAt': (freeze or {}).get('frozenAt'), 'amendments': f'{S}/AMENDMENTS.md'},
    'dates': {'development': adoption['dateSplit']['development'], 'validation': adoption['dateSplit']['validation'], 'validationOpened': False, 'researchRange': adoption['dateRanges'], 'doors': {k: v for k, v in [('D19', '2016-01-04 → 2019-12-31'), ('D21', '→ 2021-12-31'), ('D23', '→ 2023-12-29'), ('D24', '→ 2024-12-31')]}, 'folds': {'C19': '2020-01-02 → 2021-12-31', 'C21': '2022-01-03 → 2023-12-29', 'C23': '2024-01-02 → 2024-12-31', 'C24': 'final selection on D24; no slice'}},
    'data': {
        'source': 'Alpaca Markets Data API v2, SIP, 1Min, adjustment raw (scripts/download.sh)',
        'canonical': {s: pins['symbols'][s]['canonical'] for s in pins['symbols']},
        'doors': {s: pins['symbols'][s]['doors'] for s in pins['symbols']},
        'validationEndPins': adoption['dataPins'],
        'splitsLedger': pins['splitsLedger'],
        'splitsInDevelopment': {s: pins['symbols'][s]['splits'] for s in pins['symbols']},
        'doorPinsFile': {'file': f'{S}/data/DOOR_PINS.json', 'sha256': sha(f'{S}/data/DOOR_PINS.json')},
        'audit': {'file': f'{S}/DATA_AUDIT.json', 'sha256': sha(f'{S}/DATA_AUDIT.json'), 'commonEffectiveInterval': audit['commonEffectiveInterval']},
    },
    'engine': {
        'gpuAcceptance': {'file': 'config/gpu-backend/acceptance.json', 'sha256': sha('config/gpu-backend/acceptance.json'), 'study': acc['study'], 'status': acc['status'], 'binary': acc['binary'], 'device': acc['device']['uuid'], 'compatDigest': acc['compat']['digest']},
        'studyCodeDigest': (freeze or {}).get('codeDigest'),
        'codeFiles': (freeze or {}).get('codeFiles'),
        'canonicalVariant': 'Priority 3 pooled engine through RC 2 (src/vg-l0-risk-families/evaluate.ts → src/d1-risk-controls-rc2/ → src/vg-d1-growth-joint/), one D1 book (VGT-named slot) per symbol; GPU evaluator = its CUDA port (Phase 9)',
        'phenotypeIdentity': 'riskId2 of the canonical engine quad and controls (symbol-independent; a phenotype is (symbol, id))',
    },
    'economics': {'notionalPerTrade': 100000, 'costBpsPerSide': 5, 'commission': 0, 'interest': '11 % simple annual on the outstanding principal, by calendar day ÷ 365', 'compounding': False, 'shares': 'fractional', 'dividends': 'price-only'},
    'risk': {'policy': adoption['risk']['policy'], 'markedDd': 40000, 'principalLossLiquidation': 25000, 'bankedDdLiquidation': 25000, 'secondaryMarkedDd': 35000, 'definitions': 'research/vg-l0-risk-metrics/METRIC_SPECIFICATION.md §3–§5; src/risk-envelope/policy.ts'},
    'search': {'method': 'NL0 1.0.0 (P9-MSFT arm D schedule) per symbol and cutoff', 'seedNamespace': 'deriveSeed("multi-security-d1-pool", …); the symbol never enters a seed', 'budget': adoption['budget'], 'bound': (freeze or {}).get('budgets'), 'expected': (freeze or {}).get('expected')},
    'execution': {'stages': stages, 'seals': len(seals), 'requestedLedger': sum(r['requested'] for r in ledger_rows), 'freshLedger': sum((r['fresh'] or 0) for r in ledger_rows), 'records': len(ledger_rows), 'engineeringGates': (gates or {}).get('pass')},
    'candidates': None if not fc else {s['symbol']: {'status': s['status'], 'candidates': [{'role': c['role'], 'id': c['id'], 'label': c['label']} for c in s['candidates']]} for s in fc['symbols']},
    'commands': f'{S}/RUN_COMMANDS.md',
    'checkpoint': f'{S}/RESEARCH_RECOVERY.md',
    'localArtifacts': {'jobArchives': f'{S}/cache/jobs/<job>/archive.sqlite.zst (restoration manifest {S}/storage/JOB_ACTIONS.jsonl)', 'doors': f'{S}/cache/doors/', 'logs': f'{S}/cache/logs/'},
    'secrets': 'none (Alpaca credentials are read from the git-ignored .env and never recorded)',
}
with open(f'{S}/manifest.json', 'w') as f:
    json.dump(manifest, f, indent=1, ensure_ascii=False, default=str)
    f.write('\n')
print(f'manifest.json written: {len(seals)} seals, {len(ledger_rows)} ledger records, requested {manifest["execution"]["requestedLedger"]}')
