"""MSD1-SD04: write security-discovery04/STANDARD_ADOPTION.json (standard 5.0.0, scope continuation) from the current
protocol hash, SD03's eleven D24 door pins (security-discovery03/data/DOOR_PINS.json; every file a verified byte prefix
through 2024-12-31, the furthest data SD04 reads) and the acceptance record in force (GPU Phase 14). Run after the
protocol's final edit and before the freeze.
    python3 -I tools/multi-security-d1-pool/sd04/write_adoption.py <repo root> <readAt UTC> <adoptedAt UTC>
"""
import glob, hashlib, json, os, sys

R, read_at, adopted_at = sys.argv[1], sys.argv[2], sys.argv[3]
S3 = os.path.join(R, 'research/multi-security-d1-pool/security-discovery03')
S = os.path.join(R, 'research/multi-security-d1-pool/security-discovery04')
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
SYMS = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB']
reg = json.load(open(os.path.join(R, 'docs/research/optimization-standard.versions.json')))
std_sha = sha(os.path.join(R, 'docs/research/OPTIMIZATION_STANDARD.md'))
assert any(v.get('sha256') == std_sha and v.get('version') == '5.0.0' for v in reg.get('versions', [])), 'standard 5.0.0 not registered'
pins = json.load(open(os.path.join(S3, 'data/DOOR_PINS.json')))
assert pins['allChecksPass']
data_pins = {}
for sym in SYMS:
    d = pins['symbols'][sym]['doors']['D24']
    files = glob.glob(os.path.join(S3, 'cache/doors', f'{sym}-{sym}-D24-{d["sha256"][:16]}.csv'))
    assert len(files) == 1, (sym, files)
    f = os.path.relpath(files[0], R)
    assert os.path.getsize(files[0]) == d['bytes'] and sha(files[0]) == d['sha256'], f
    assert d['lastRowUtc'] < '2025-01-01T05:00:00Z'
    data_pins[sym] = {'file': f, 'bytes': d['bytes'], 'sha256': d['sha256'], 'through': '2024-12-31'}
acc = os.path.join(R, 'config/gpu-backend/acceptance.json')
acc_doc = json.load(open(acc))
assert acc_doc.get('status') == 'ACCEPTED'
pc = acc_doc.get('poolCapability') or {}
assert 'holdCap' in pc and pc.get('maxBooks', 0) >= 1 and 'search' in pc.get('emergency', [])
doc = {
    'kind': 'optimization-standard-adoption',
    'schema': 1,
    'study': 'research/multi-security-d1-pool/security-discovery04',
    'scope': 'continuation',
    'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': std_sha},
    'readAt': read_at,
    'adoptedAt': adopted_at,
    'protocol': {'path': 'research/multi-security-d1-pool/security-discovery04/PROTOCOL.md', 'sha256': sha(os.path.join(S, 'PROTOCOL.md'))},
    'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'}, 'validation': {'from': '2025-01-01', 'to': '2026-10-23'},
                  'commonCompleteEndpoint': '2026-10-23'},
    'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
    'dataPins': data_pins,
    'objective': {
        'prioritizes': 'robust-profit',
        'primaryRule': 'Screening of FIXED qualified standalone phenotypes trading against one shared capital pool (not joint optimization; no phenotype is created). Per cutoff (C19, C21, C23 prior-only folds; C24 final): P0 the full nominal census of every combination of every distinct qualified member of the sealed SD03 banks over all 1,023 subsets of the eleven symbols (pools of 1-5 books; one funded position; cap and emergency as sealed; no cooldown); P1 2 x 128 joint selection draws for the union of the predeclared strata S1-S7 (singles/pairs; top 5,000 nominal per size 3-5; one promising per subset; all-plain; DE/EWA/neither per size; rescue 500 and control 500 per size 3-5); robust R = 1/2 P50 + 1/2 P10. P2 independent qualification with SD03 Q1-Q6 (3 x 128 confirmation; 10 bps stress; funded activity) of every subset band-choice (+ K predeclared runner-ups), the first 600 of the robust order, >= 100 protected and 250 centre-profit centres (the section 2.4 promotion guard). Roles per cutoff over qualified centres (PROTOCOL.md 8.5): robust-profit (primary; the robust order), actual-profit, balanced, lower-drawdown; the Pareto set. Per subset the first QUALIFIED centre of the robust order (2 % band, selection P10, deterministic ties) or an abstention. P3 causal fixed-subset chains (legacy and flat start; strict three-cap support). Nothing is deployment-qualified (Gate D3).',
        'roles': ['robust-profit', 'actual-profit', 'balanced', 'lower-drawdown']
    },
    'risk': {
        'maximumMinuteDrawdown': 40000,
        'principalBudget': 100000,
        'denominator': "one fixed $100,000 principal budget per trade (not peak account equity): marked DD <= 40 % of it; every funded trade's principal loss <= $25,000; banked-capital DD <= $25,000; both new limits on the liquidation basis (src/risk-envelope/policy.ts re-40-25-25@1.0.0). The $35,000 marked-DD rule is reported as a secondary flag only.",
        'policy': 're-40-25-25@1.0.0',
        'principalLossLimit': 25000,
        'bankedDdLimit': 25000,
        'secondaryMarkedDd': 35000
    },
    'budget': {
        'distinctProposals': 4621056,
        'backendEvaluations': 40000000,
        'notes': 'Distinct proposals: the census centres over the four cutoffs (C19 1,388,649; C21 936,209; C23 1,148,099; C24 1,148,099); the P1/P2 neighbourhood draws qualify centres and never become proposals. Backend evaluations: brief G4 hard ceilings 40,000,000 requested official GPU evaluations AND 24 GPU-job hours, pilot, per-job gate/parity charges (29), failed/interrupted jobs, retries, reruns and archive hits included (requested = fresh + hits; an unpaired job at its planned bound; results/ledger.jsonl). Planning bounds of the sizing rule: <= 36,000,000 and <= 21.6 h (10 % reserve); exact worst case 32,475,807 requested at Plan A (PROTOCOL.md section 11). Diagnostic CPU replays (purpose diagnostic) are accounted separately, cap 5,000 replayed subjects.'
    },
    'evaluationBackend': {
        'policy': 'gpu-required',
        'purpose': 'official-optimization',
        'acceptance': 'config/gpu-backend/acceptance.json',
        'notes': f'GPU Phase 14 record (sha256 {sha(acc)}; ACCEPTED {acc_doc.get("acceptedAt")}; binary {acc_doc["binary"]["sha256"][:16]}..., device {acc_doc["device"]["uuid"]}), VERIFIED by tools/gpu-backend/verify-acceptance.sh on this branch; poolCapability maxBooks 5 incl. one-book pools, emergency off/fixed/search, holdCap off/fixed/search; openOfficialGpuSession with d1PoolDomain(pd, {{ risk: true }}) and poolDomain pd; GpuPool; EvalLab; openJob; node --no-maglev; no CPU fallback.'
    },
    'chronologicalConsequence': "Standard 1.8 default per fixed subset: a subset whose C19 -> C21 -> C23 chain of fold selections lacks strict three-cap support (complete chain, chained net > 0, chained marked DD <= $40,000, every slice's principal loss and banked DD <= $25,000; an abstained fold = incomplete) carries 'no chronological support: not deployment-qualified without an explicit user decision'. In SD04 nothing is deployment-qualified regardless (the brief stops at owner review, Gate D3). Governance only: never a fitness term, rank, qualification gate or advancement input.",
    'deviations': [
        {'id': 'DP1', 'section': '§2.1', 'kind': 'departure',
         'description': "The risk budget is policy re-40-25-25@1.0.0 (liquidation basis: marked DD <= $40,000; trade principal loss <= $25,000; banked-capital DD <= $25,000) in qualification (Q2, Q3, Q5) and the strict chronological criteria, instead of the single $35,000 marked-DD ceiling, which is reported as a secondary flag only.",
         'justification': 'The MSD1 research screen; the existing tested policy object implements it exactly.',
         'userAgreement': "security-discovery04/brief/BRIEF.md §2 ('Risk policy re-40-25-25@1.0.0 ...'; G5 'Preserve report-only $35k flag')"},
        {'id': 'DP2', 'section': '§1.3 [M][S]', 'kind': 'departure',
         'description': "dataPins are SD03's eleven D24 door files (verified byte prefixes through 2024-12-31; security-discovery03/data/DOOR_PINS.json), the furthest data SD04 reads, instead of pins through the validation end: SD04 never reads, parses or hashes a row after 2024-12-31.",
         'justification': 'keeps every post-2024 row out of the study, including preflights and tests',
         'userAgreement': "security-discovery04/brief/BRIEF.md §4 ('SD04 strategy evaluation is authorized only on 2016-01-04 through 2024-12-31')"},
        {'id': 'DP3', 'section': '§1.8 [M]', 'kind': 'departure',
         'description': 'No validation stage: SD04 stops at owner review (Gate D3); the validation window stays closed and is never opened.',
         'justification': 'the brief authorizes SD04 only',
         'userAgreement': "security-discovery04/brief/BRIEF.md §0, §8 ('complete SD04 only ... Do not start SD05, A05, A06, validation, deployment')"},
        {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
         'description': 'Research date range R1; validation end 2026-10-23 (A01 AD7) declared, never opened; the universe is discovery-informed (SD02).', 'justification': 'brief §4', 'userAgreement': None},
        {'id': 'AD2', 'section': '§4.1, §4.5', 'kind': 'adaptation',
         'description': "A progressive screen of fixed sealed phenotypes replaces a search: P0 census of every bank combination, P1 predeclared strata S1-S7 with 2 x 128 selection draws, P2 SD03 Q1-Q6, P3 causal chains (PROTOCOL.md sections 4-9). No phenotype is created; the neighbourhood draws qualify centres only.", 'justification': 'brief §5', 'userAgreement': None},
        {'id': 'AD3', 'section': '§2.5', 'kind': 'adaptation',
         'description': 'The robust order: R = 1/2 P50 + 1/2 P10 (selection); within 2 % of the best R the highest selection P10; deterministic ties (SD03).', 'justification': 'brief §5.2-§5.3', 'userAgreement': None},
        {'id': 'AD4', 'section': '§5.3', 'kind': 'adaptation',
         'description': "SD03/A03's instrument applied jointly to every book (154-column Latin hypercube, a fixed 14-column block per symbol: common random numbers); cap and emergency fixed at the centre's.", 'justification': 'brief §5.2', 'userAgreement': None},
        {'id': 'AD5', 'section': '§1.8', 'kind': 'adaptation',
         'description': 'Chronology per fixed subset: chained fold selections (legacy and flat start); strict three-cap support; continuous banked DD, the $35k flag and crash exposure reported; 50 prior-only slice-diagnostic subjects per fold (report-only).', 'justification': 'brief §5.4', 'userAgreement': None},
        {'id': 'AD6', 'section': '§2.5', 'kind': 'adaptation',
         'description': "P2 list: every subset's band-choice (a superset of the brief's per-subset addition for unrepresented subsets) plus K predeclared runner-ups (K = 1 Plan A, 0 Plans B-C), then the first 600 of the global robust order, >= 100 protected centres and the 250-centre centre-profit promotion guard (section 2.4; >= 1/4 of the global list).", 'justification': 'brief §5.3 (predeclared runner-up policy)', 'userAgreement': None},
        {'id': 'AD7', 'section': '§6.2', 'kind': 'adaptation',
         'description': 'One official job at a time inside msd1.slice (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0); a durable fail-fast chain per cutoff.', 'justification': 'one GPU; brief §6', 'userAgreement': None},
        {'id': 'AD8', 'section': '§1.3', 'kind': 'adaptation',
         'description': "Every job runs on a 5-symbol superset door built from SD03's pinned per-symbol prefix files; a pool evaluates only its own books; every 1-book census row must equal SD03's sealed centre (the superset identity gate).", 'justification': 'bounded batches (brief §5.1)', 'userAgreement': None}
    ]
}
out = os.path.join(S, 'STANDARD_ADOPTION.json')
open(out, 'w').write(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
print(out, sha(out))
