"""MSD1-A04C: write assignment04c/STANDARD_ADOPTION.json (standard 5.0.0, scope diagnostic) from the current protocol
hash and A01's D24 door pins of the six ACTIVE symbols (COPX denylisted). Run before the freeze; the freeze seals its sha256.
    python3 -I tools/multi-security-d1-pool/a04c/write_adoption.py <repo root> <readAt UTC> <adoptedAt UTC>
"""
import hashlib, json, os, sys

R, read_at, adopted_at = sys.argv[1], sys.argv[2], sys.argv[3]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04c')
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
reg = json.load(open(os.path.join(R, 'docs/research/optimization-standard.versions.json')))
std = os.path.join(R, 'docs/research/OPTIMIZATION_STANDARD.md')
pins = json.load(open(os.path.join(S, 'data/DOOR_PINS.json')))
data_pins = {}
for sym in ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']:
    d = pins['symbols'][sym]['doors']['D24']
    f = f'research/multi-security-d1-pool/cache/doors/{sym}-D24.csv'
    assert os.path.getsize(os.path.join(R, f)) == d['bytes'] and sha(os.path.join(R, f)) == d['sha256'], f
    data_pins[sym] = {'file': f, 'bytes': d['bytes'], 'sha256': d['sha256'], 'through': '2024-12-31'}
std_sha = sha(std)
assert any(v.get('sha256') == std_sha and v.get('version') == '5.0.0' for v in reg.get('versions', [])), 'standard 5.0.0 not registered'
doc = {
    'kind': 'optimization-standard-adoption',
    'schema': 1,
    'study': 'research/multi-security-d1-pool/assignment04c',
    'scope': 'diagnostic',
    'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': std_sha},
    'readAt': read_at,
    'adoptedAt': adopted_at,
    'protocol': {'path': 'research/multi-security-d1-pool/assignment04c/PROTOCOL.md', 'sha256': sha(os.path.join(A, 'PROTOCOL.md'))},
    'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'}, 'validation': {'from': '2025-01-01', 'to': '2026-10-23'},
                  'commonCompleteEndpoint': '2026-10-23'},
    'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
    'dataPins': data_pins,
    'objective': {
        'prioritizes': 'not-applicable',
        'primaryRule': 'No search and no optimization: retrospective method development on development folds. Fixed, predeclared causal selector arms (PROTOCOL.md section 8: S0 legacy, S0G, S1 pooled role ranking, S2 plain-D1 family, S3 maximin annual net, S4 prior-only common cap, U topology choice) choose among frozen A01 cutoff-specific candidates using only training-door evidence; canonical CPU replays score the next slices after each selection is sealed and committed. Nothing is selected for deployment; the legacy chain label (A01/A03) is reproduced unchanged.',
        'roles': []
    },
    'risk': {
        'maximumMinuteDrawdown': 40000,
        'principalBudget': 100000,
        'denominator': 'one fixed $100,000 principal budget (not peak account equity): marked DD <= 40 % of it; every funded trade principal loss <= $25,000; banked-capital DD <= $25,000 (liquidation basis; re-40-25-25@1.0.0 in dollars). The $35,000 marked-DD rule is a secondary diagnostic only.',
        'policy': 're-40-25-25@1.0.0',
        'principalLossLimit': 25000,
        'bankedDdLimit': 25000,
        'secondaryMarkedDd': 35000
    },
    'budget': {
        'distinctProposals': 0,
        'backendEvaluations': 5000,
        'notes': 'Brief section 6: at most 5,000 new fixed-configuration canonical CPU diagnostic replays and 8 h cumulative replay wall-clock, whichever first (planned <= 3,955: PROTOCOL.md section 11, MANIFEST.json); 0 new official GPU evaluations; 0 proposals (no search).'
    },
    'evaluationBackend': {
        'policy': 'non-official-cpu',
        'purpose': 'diagnostic',
        'justification': 'Brief section 1.1/6: canonical CPU fixed-configuration replays for explicitly labelled diagnostic analysis (the authoritative TypeScript engine, src/d1-pools/evaluate.ts), never official optimization, qualification or new tradeable selections; zero official GPU evaluations; existing official evidence (A01/A03/A04 sealed GPU records) is read and reproduced bit-exactly (B0).'
    },
    'chronologicalConsequence': 'The legacy chain label (supported iff complete, chained net > 0 and chained marked DD <= $40,000) is reproduced unchanged for every arm; it is governance, never a fitness term. No A04C configuration is deployment-qualified, whatever its label; the arms are retrospective method evidence on previously inspected folds (PROTOCOL.md sections 0, 3, 9).',
    'deviations': [
        {'id': 'DP1', 'section': '§2.1', 'kind': 'departure',
         'description': 'The risk caps are A01\'s three caps (re-40-25-25@1.0.0, liquidation basis: marked DD <= $40,000; trade principal loss <= $25,000; banked-capital DD <= $25,000) instead of the single $35,000 marked-DD ceiling, which is reported as a secondary diagnostic only.',
         'justification': 'The A01-A04B research screen; the brief keeps re-40-25-25@1.0.0 unchanged with the $35k secondary diagnostic.',
         'userAgreement': 'assignment04c/brief/BRIEF.md section 1.1 ("Keep re-40-25-25@1.0.0 unchanged ... with $35,000 marked DD as a secondary reported diagnostic")'},
        {'id': 'DP2', 'section': '§1.3 [M][S]', 'kind': 'departure',
         'description': 'dataPins are the six active symbols\' D24 door files (A01 verified physical byte prefixes through 2024-12-31), the furthest data A04C reads (D19/D21/D23 are prefixes pinned in data/DOOR_PINS.json), instead of the canonical files through the validation end: a pinned prefix of a canonical file would make the preflight parse the timestamp of the row after it; a door file ends at its pin.',
         'justification': 'keeps the validation window sealed, including for inventories and tests',
         'userAgreement': 'assignment04c/brief/BRIEF.md section 1.1: "Retrospective validation 2025-01-01-2026-10-23 remains sealed, including data prices and timestamps, inventories, tests ... Use training-only tests/fixtures or explicit boundary-safe input readers"'},
        {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
         'description': 'Validation end 2026-10-23 (A01 AD7) inside R1; sealed, never opened.', 'justification': 'brief section 1.1', 'userAgreement': None},
        {'id': 'AD2', 'section': '§5.1, §6.3', 'kind': 'adaptation',
         'description': 'No search, so no search gates: the gate is B0 (canonical CPU replays bit-identical to the sealed A03/A04 GPU fold records, PROTOCOL.md section 6) and the unit tests (section 10, the future-data mutation test included); no tuning benchmark (a diagnostic reports observed use).',
         'justification': 'brief sections 2.2 and 6', 'userAgreement': None},
        {'id': 'AD3', 'section': '§1.8', 'kind': 'adaptation',
         'description': 'Retrospective method development on previously inspected development folds (not preregistration of an unseen experiment): the arms are frozen before their outer results, which no one had computed, but after the historical chain results were known (PROTOCOL.md section 0).',
         'justification': 'brief section 1 ("explicitly state that A04C is retrospective method development")', 'userAgreement': None},
        {'id': 'AD4', 'section': '§6.2', 'kind': 'adaptation',
         'description': 'One non-official CPU process at a time inside msd1.slice (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0).', 'justification': 'standard 6.2', 'userAgreement': None}
    ]
}
out = os.path.join(A, 'STANDARD_ADOPTION.json')
open(out, 'w').write(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
print(out, sha(out))
