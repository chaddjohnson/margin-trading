"""MSD1-A04B: write assignment04b/STANDARD_ADOPTION.json (standard 5.0.0, scope diagnostic) from the current protocol
hash and A01's D24 door pins. Run once before the freeze; the freeze seals its sha256.
    python3 -I tools/multi-security-d1-pool/a04b/write_adoption.py <repo root> <readAt UTC> <adoptedAt UTC>
"""
import hashlib, json, os, sys

R, read_at, adopted_at = sys.argv[1], sys.argv[2], sys.argv[3]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04b')
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
reg = json.load(open(os.path.join(R, 'docs/research/optimization-standard.versions.json')))
std = os.path.join(R, 'docs/research/OPTIMIZATION_STANDARD.md')
pins = json.load(open(os.path.join(S, 'data/DOOR_PINS.json')))
data_pins = {}
for sym in ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']:
    d = pins['symbols'][sym]['doors']['D24']
    f = f'research/multi-security-d1-pool/cache/doors/{sym}-D24.csv'
    assert os.path.getsize(os.path.join(R, f)) == d['bytes'] and sha(os.path.join(R, f)) == d['sha256'], f
    data_pins[sym] = {'file': f, 'bytes': d['bytes'], 'sha256': d['sha256'], 'through': '2024-12-31'}
std_sha = sha(std)
assert any(v.get('sha256') == std_sha and v.get('version') == '5.0.0' for v in reg.get('versions', [])), 'standard 5.0.0 not registered'
doc = {
    'kind': 'optimization-standard-adoption',
    'schema': 1,
    'study': 'research/multi-security-d1-pool/assignment04b',
    'scope': 'diagnostic',
    'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': std_sha},
    'readAt': read_at,
    'adoptedAt': adopted_at,
    'protocol': {'path': 'research/multi-security-d1-pool/assignment04b/PROTOCOL.md', 'sha256': sha(os.path.join(A, 'PROTOCOL.md'))},
    'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'}, 'validation': {'from': '2025-01-01', 'to': '2026-10-23'},
                  'commonCompleteEndpoint': '2026-10-23'},
    'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
    'dataPins': data_pins,
    'objective': {
        'prioritizes': 'not-applicable',
        'primaryRule': 'No selection, no search and no optimization: a bounded execution-feasibility diagnostic of FROZEN configuration identities (sealed A03 selection and A04 arms; PROTOCOL.md section 4) under a research-only causal execution model (participation-limited partial fills, latency, entry windows, explicit per-side costs, OHLC4 price proxy; PROTOCOL.md section 5) beside the canonical fills. Report-only feasibility rubric (PROTOCOL.md section 10); the A05 decision is the owner\'s.',
        'roles': []
    },
    'risk': {
        'maximumMinuteDrawdown': 40000,
        'principalBudget': 100000,
        'denominator': 'one fixed $100,000 principal budget (not peak account equity): marked DD <= 40 % of it; every funded trade principal loss <= $25,000; banked-capital DD <= $25,000 (liquidation basis; re-40-25-25@1.0.0 in dollars, also for smaller COPX sizes: never rescaled). The $35,000 marked-DD rule is a secondary diagnostic only.',
        'policy': 're-40-25-25@1.0.0',
        'principalLossLimit': 25000,
        'bankedDdLimit': 25000,
        'secondaryMarkedDd': 35000
    },
    'budget': {
        'distinctProposals': 0,
        'backendEvaluations': 5000,
        'notes': 'Brief section 5: at most 5,000 full NON-OFFICIAL diagnostic replays and 8 h cumulative replay wall-clock, whichever first (planned 2,433: MANIFEST.json counts); 0 new official GPU evaluations; 0 proposals (no search).'
    },
    'evaluationBackend': {
        'policy': 'non-official-cpu',
        'purpose': 'diagnostic',
        'justification': 'Brief section 3.1/5: a research-only diagnostic CPU replay adapter (unaccepted) on the canonical CPU D1 books and runPoolN allocation policy; no official evaluation, no GPU session, no CPU substitute for official scoring; results are never official Phase 13 output, qualification or selection evidence.'
    },
    'chronologicalConsequence': 'Not applicable to selection (nothing is selected). The fold diagnostic replays A03\'s then-selected fold primaries on their pinned slices under execution assumptions; it carries A03\'s governance label (0 of 112 chains supported) and is never a new chronology method (A04C).',
    'deviations': [
        {'id': 'DP1', 'section': '§2.1', 'kind': 'departure',
         'description': 'The risk caps are A01\'s three caps (re-40-25-25@1.0.0, liquidation basis: marked DD <= $40,000; trade principal loss <= $25,000; banked-capital DD <= $25,000) instead of the single $35,000 marked-DD ceiling, which is reported as a secondary diagnostic only.',
         'justification': 'The A01-A04 research screen; the brief retains re-40-25-25@1.0.0 with the $35k secondary diagnostic.',
         'userAgreement': 'assignment04b/brief/BRIEF.md section 1.1 (reference economics)'},
        {'id': 'DP2', 'section': '§1.3 [M][S]', 'kind': 'departure',
         'description': 'dataPins are the seven D24 door files (A01 verified physical byte prefixes through 2024-12-31), the only market data A04B reads besides the D21/D23 door files of the fold slices (pinned in data/DOOR_PINS.json), instead of the canonical files through the validation end. A pinned prefix of a canonical file would make the preflight parse the timestamp of the row after it (A03\'s disclosed held-out timestamp access); a door file ends at its pin.',
         'justification': 'keeps the validation window sealed, including for data inventories and execution models',
         'userAgreement': 'assignment04b/brief/BRIEF.md section 1.1: "Validation 2025-01-01 to 2026-10-23 remains sealed, including for tests, dataset vintage checks, plots, data inventories and execution models ... Use bounded readers and training-only fixtures."'},
        {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
         'description': 'Validation end 2026-10-23 (A01 AD7) inside R1; sealed, never opened, parsed or plotted.', 'justification': 'brief section 1.1', 'userAgreement': None},
        {'id': 'AD2', 'section': '§5.1, §6.3', 'kind': 'adaptation',
         'description': 'No search, so no search gates: the gates are the B0 baseline identity (canonical CPU = A04 sealed detail hashes; adapter legacy fill model = runPoolN and the canonical ledger exactly; fold chains = A03 sealed slices) and the unit tests of the causal model (PROTOCOL.md section 9); no tuning benchmark (a diagnostic reports observed use).',
         'justification': 'brief sections 3.2 and 5', 'userAgreement': None},
        {'id': 'AD3', 'section': '§6.2', 'kind': 'adaptation',
         'description': 'One non-official CPU diagnostic process at a time inside msd1.slice (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0).', 'justification': 'standard 6.2', 'userAgreement': None}
    ]
}
out = os.path.join(A, 'STANDARD_ADOPTION.json')
open(out, 'w').write(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
print(out, sha(out))
