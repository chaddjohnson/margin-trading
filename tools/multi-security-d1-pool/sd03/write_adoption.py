"""MSD1-SD03: write security-discovery03/STANDARD_ADOPTION.json (standard 5.0.0, scope continuation) from the current
protocol hash, the eleven D24 door pins (data/DOOR_PINS.json; every file a verified byte prefix through 2024-12-31) and the
acceptance record in force (GPU Phase 14). Run after the protocol's final edit and before the freeze.
    python3 -I tools/multi-security-d1-pool/sd03/write_adoption.py <repo root> <readAt UTC> <adoptedAt UTC>
"""
import glob, hashlib, json, os, sys

R, read_at, adopted_at = sys.argv[1], sys.argv[2], sys.argv[3]
S = os.path.join(R, 'research/multi-security-d1-pool/security-discovery03')
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
SYMS = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB']
reg = json.load(open(os.path.join(R, 'docs/research/optimization-standard.versions.json')))
std_sha = sha(os.path.join(R, 'docs/research/OPTIMIZATION_STANDARD.md'))
assert any(v.get('sha256') == std_sha and v.get('version') == '5.0.0' for v in reg.get('versions', [])), 'standard 5.0.0 not registered'
pins = json.load(open(os.path.join(S, 'data/DOOR_PINS.json')))
assert pins['allChecksPass']
data_pins = {}
for sym in SYMS:
    d = pins['symbols'][sym]['doors']['D24']
    files = glob.glob(os.path.join(S, 'cache/doors', f'{sym}-{sym}-D24-{d["sha256"][:16]}.csv'))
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
    'study': 'research/multi-security-d1-pool/security-discovery03',
    'scope': 'continuation',
    'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': std_sha},
    'readAt': read_at,
    'adoptedAt': adopted_at,
    'protocol': {'path': 'research/multi-security-d1-pool/security-discovery03/PROTOCOL.md', 'sha256': sha(os.path.join(S, 'PROTOCOL.md'))},
    'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'}, 'validation': {'from': '2025-01-01', 'to': '2026-10-23'},
                  'commonCompleteEndpoint': '2026-10-23'},
    'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
    'dataPins': data_pins,
    'objective': {
        'prioritizes': 'robust-profit',
        'primaryRule': 'Per symbol and cutoff (C19, C21, C23 prior-only folds; C24 final), an equal-effort GPU search of the complete one-book D1 space (every canonical D1 parameter and control family; the optional unconditional maximum hold OFF or 5-180 calendar days; the optional emergency OFF or AND 975/1/100; no cooldown) with a protected plain-D1 lane. Among the Q1-Q6 qualified members, the robust leader: robust net R = 1/2 P50 + 1/2 P10 of the selection draws (2 x 128); within 2 % of the best R the highest selection P10; deterministic ties. Confirmation (3 x 128) decides qualification only. A bank of 3-5 roles (robust-leader, frequent-recovery, extended-recovery, lower-risk, plain-d1) and a diagnostic non-qualified seed bank; no qualified member = abstention. Nothing is deployment-qualified (Gate D2).',
        'roles': ['robust-leader', 'frequent-recovery', 'extended-recovery', 'lower-risk', 'plain-d1']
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
        'distinctProposals': 11 * 72 * 1024 * 4,
        'backendEvaluations': 220000000,
        'notes': 'Distinct candidate proposals: the configured base broad lanes x (512 screen + 2 x 256 island) = 11 symbols x 72 lanes x 1,024 per cutoff over 4 cutoffs, before refinement designs, extension islands and replicate rounds (PROTOCOL.md section 7; reported per stage). Backend evaluations: brief 4 hard ceilings 220,000,000 requested official GPU evaluations AND 40 cumulative GPU-job hours, pilot included (requested = fresh + archive hits; per-job bounds and the ledger results/ledger.jsonl; PROTOCOL.md section 7). Planning bound of the sizing rule: <= 165,000,000 and <= 30 h (75 %). Non-official CPU replays of the slice rows (diagnostic purpose) are counted separately.'
    },
    'evaluationBackend': {
        'policy': 'gpu-required',
        'purpose': 'official-optimization',
        'acceptance': 'config/gpu-backend/acceptance.json',
        'notes': f'GPU Phase 14 record (sha256 {sha(acc)}; ACCEPTED {acc_doc.get("acceptedAt")}; binary {acc_doc["binary"]["sha256"][:16]}..., device {acc_doc["device"]["uuid"]}), VERIFIED by tools/gpu-backend/verify-acceptance.sh on this branch; poolCapability maxBooks 5 incl. one-book pools, emergency off/fixed/search, holdCap off/fixed/search; openOfficialGpuSession with d1PoolDomain(pd, {{ risk: true }}) and poolDomain pd; GpuPool; EvalLab; openJob; node --no-maglev; no CPU fallback.'
    },
    'chronologicalConsequence': "Standard 1.8 default: a symbol whose fold-leader chain lacks strict three-cap support (chained net > 0, chained marked DD <= $40,000, every slice's principal loss and banked DD <= $25,000; an abstained fold = incomplete) carries 'no chronological support: not deployment-qualified without an explicit user decision'. In SD03 nothing is deployment-qualified regardless (the brief stops at Gate D2). Governance only: never a fitness term, rank, qualification gate or advancement input.",
    'deviations': [
        {'id': 'DP1', 'section': '§2.1', 'kind': 'departure',
         'description': "The risk budget is policy re-40-25-25@1.0.0 (liquidation basis: marked DD <= $40,000; trade principal loss <= $25,000; banked-capital DD <= $25,000) in qualification (Q2, Q3, Q5) and the strict chronological criteria, instead of the single $35,000 marked-DD ceiling, which is reported as a secondary flag only.",
         'justification': 'The MSD1 research screen; the existing tested policy object implements it exactly.',
         'userAgreement': "security-discovery03/brief/BRIEF.md §2 ('Retain re-40-25-25@1.0.0 ... Report $35k marked-DD secondary flag.')"},
        {'id': 'DP2', 'section': '§1.3 [M][S]', 'kind': 'departure',
         'description': "dataPins are the eleven D24 door files (verified byte prefixes through 2024-12-31; data/DOOR_PINS.json), the furthest data SD03 reads, instead of pins through the validation end: SD03 never reads, parses or hashes a row after 2024-12-31.",
         'justification': 'keeps every post-2024 row out of the study, including preflights and tests',
         'userAgreement': "security-discovery03/brief/BRIEF.md §2 ('Use only 2016-01-04 through 2024-12-31 for strategy evaluations.')"},
        {'id': 'DP3', 'section': '§1.8 [M]', 'kind': 'departure',
         'description': 'No validation stage: SD03 stops at Gate D2; the validation window stays sealed and is never opened.',
         'justification': 'the brief authorizes SD03 only',
         'userAgreement': "security-discovery03/brief/BRIEF.md §1, §5 ('Stop at Gate D2'; 'do not start SD04 or A05')"},
        {'id': 'DP4', 'section': '§2.3 [M]', 'kind': 'departure',
         'description': "The brief's 3-5 bank roles replace the four default roles; the actual-profit, balanced and lower-drawdown holders and the Pareto set are still reported.",
         'justification': 'the brief defines the bank',
         'userAgreement': "security-discovery03/brief/BRIEF.md §3 ('Bank 3–5 roles per symbol/cutoff')"},
        {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
         'description': 'Research date range R1; validation end 2026-10-23 (A01 AD7) declared, never opened; 2025-2026 discovery-informed (SD02).', 'justification': 'brief §2', 'userAgreement': None},
        {'id': 'AD2', 'section': '§4.1, §4.5', 'kind': 'adaptation',
         'description': "A01's NL0 adaptation per symbol and cutoff with 9 lane cells (8 full + the protected plain lane P.A0), cap and emergency genes, <= 2 replicate rounds and a refinement of the plain cell + <= 5 full cells x L lanes (L from the sealed pilot sizing rule).", 'justification': 'brief §3-§4', 'userAgreement': None},
        {'id': 'AD3', 'section': '§2.5', 'kind': 'adaptation',
         'description': 'The robust leader: R = 1/2 P50 + 1/2 P10 (selection); within 2 % of the best R the highest selection P10; deterministic ties.', 'justification': 'brief §3', 'userAgreement': None},
        {'id': 'AD4', 'section': '§5.3', 'kind': 'adaptation',
         'description': "A01's instrument unchanged; the cap and emergency fixed within every neighbourhood (categorical inputs).", 'justification': 'standard default', 'userAgreement': None},
        {'id': 'AD5', 'section': '§1.8', 'kind': 'adaptation',
         'description': 'Chronology per symbol: chained fold leaders (legacy and flat start) and plain-D1 members; strict three-cap support; continuous banked DD and the $35k flag reported.', 'justification': 'brief §3', 'userAgreement': None},
        {'id': 'AD6', 'section': '§5.1, §6.3', 'kind': 'adaptation',
         'description': 'Engineering gates = the Phase 14 acceptance (VERIFIED), the per-job official gate, the targeted tests and the timing-only pilot; no tuning benchmark (accepted host path).', 'justification': 'brief §2 (no engine changes)', 'userAgreement': None},
        {'id': 'AD7', 'section': '§6.2', 'kind': 'adaptation',
         'description': 'One official job at a time inside msd1.slice (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0).', 'justification': 'one GPU', 'userAgreement': None}
    ]
}
out = os.path.join(S, 'STANDARD_ADOPTION.json')
open(out, 'w').write(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
print(out, sha(out))
