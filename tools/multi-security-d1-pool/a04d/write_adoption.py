"""MSD1-A04D: write assignment04d/STANDARD_ADOPTION.json (standard 5.0.0, scope continuation) from the current protocol hash,
A01's D24 door pins of the six ACTIVE symbols (COPX denylisted) and the acceptance record in force (GPU Phase 14). Run
after the protocol's final edit and before the freeze; the freeze seals its sha256.
    python3 -I tools/multi-security-d1-pool/a04d/write_adoption.py <repo root> <readAt UTC> <adoptedAt UTC> <record note>
"""
import hashlib, json, os, sys

R, read_at, adopted_at, record_note = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
S = os.path.join(R, 'research/multi-security-d1-pool')
A = os.path.join(S, 'assignment04d')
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
acc = os.path.join(R, 'config/gpu-backend/acceptance.json')
acc_doc = json.load(open(acc))
assert acc_doc.get('status') == 'ACCEPTED', 'the acceptance record in force is not ACCEPTED'
assert 'capCooldown' in (acc_doc.get('poolCapability') or {}), 'the record in force does not declare capCooldown'
doc = {
    'kind': 'optimization-standard-adoption',
    'schema': 1,
    'study': 'research/multi-security-d1-pool/assignment04d',
    'scope': 'continuation',
    'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': std_sha},
    'readAt': read_at,
    'adoptedAt': adopted_at,
    'protocol': {'path': 'research/multi-security-d1-pool/assignment04d/PROTOCOL.md', 'sha256': sha(os.path.join(A, 'PROTOCOL.md'))},
    'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'}, 'validation': {'from': '2025-01-01', 'to': '2026-10-23'},
                  'commonCompleteEndpoint': '2026-10-23'},
    'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
    'dataPins': data_pins,
    'objective': {
        'prioritizes': 'robust-profit',
        'primaryRule': 'No selection and no search: a matched fixed-phenotype comparison of the optional per-book post-cap reentry cooldown on the 112 provenance-labelled starting rows of the 56 COPX-free pools (56 primary-only, 56 A03-selected; COPX excluded by the owner): arms A (no cap, no cooldown), B (common:N on every book and single:<book>:N, N in {5, 15, 30, 60} calendar days) and C (each B with the cooldown M in {1, 2, 3, 5, 10} exchange sessions on its capped book(s)); every C compared with its exact B; 11,440 arms. The A03 instrument (2 x 128 selection rows ranking-only, 3 x 128 confirmation rows qualification-only, the same rows as A03/A04, the policy fixed within an arm; Q1-Q6; robust = 1/2 P50 + 1/2 P10 of the selection draws) on a predeclared deterministic stratified subset of 1,120 arms and a labelled selection-only extension of <= 16 arms. Chronology is a governance label (PROTOCOL.md section 9). Nothing is selected for deployment.',
        'roles': ['actual-profit', 'robust-profit', 'balanced', 'lower-drawdown']
    },
    'risk': {
        'maximumMinuteDrawdown': 40000,
        'principalBudget': 100000,
        'denominator': "one fixed $100,000 principal budget per trade (not peak account equity): marked DD <= 40 % of it; every funded trade's principal loss <= $25,000; banked-capital DD <= $25,000; both new limits on the liquidation basis (src/risk-envelope/policy.ts re-40-25-25@1.0.0). The $35,000 marked-DD rule is reported as a secondary diagnostic only.",
        'policy': 're-40-25-25@1.0.0',
        'principalLossLimit': 25000,
        'bankedDdLimit': 25000,
        'secondaryMarkedDd': 35000
    },
    'budget': {
        'distinctProposals': 11440,
        'backendEvaluations': 2000000,
        'notes': 'Brief 4.3: hard ceiling 2,000,000 requested official GPU evaluations including retries, robustness, chronology, the pilot (its jobs are official stage records), determinism reruns, resumed attempts and the gates\' parity subjects and smoke kernels; no reset. Planned conservative upper bound 1,543,940 (results/protocol-freeze.json; results/job-map.json): S1 730,480; P0-DET 38,958; F19 7,120; F21 296,800; F23 296,800; F24 153,360; S1-SEL reserve 11,664; gate 8,207; resume reserve 551. Separately: <= 5,000 non-official CPU diagnostic replays (PROTOCOL.md section 7). The engineering acceptance campaign (research/gpu-phase14) is metered separately.'
    },
    'evaluationBackend': {
        'policy': 'gpu-required',
        'purpose': 'official-optimization',
        'acceptance': 'config/gpu-backend/acceptance.json',
        'notes': record_note + f' (record sha256 {sha(acc)}).'
    },
    'chronologicalConsequence': "Standard 1.8 default: a pool whose fixed-policy chain is unsupported or incomplete carries 'no chronological support: not deployment-qualified without an explicit user decision'. In A04D no configuration is authorized for deployment regardless of the label (brief 0, 5). Governance only: never a fitness term, rank, qualification gate or advancement input; no policy is chosen on a slice; the fixed policies x 56 pools x 2 banks are reported with their multiplicity; the stronger A04C criterion is reported beside the legacy label ('not established' when a component is missing).",
    'deviations': [
        {'id': 'DP1', 'section': '§2.1', 'kind': 'departure',
         'description': "The risk budget is A01's three caps (policy re-40-25-25@1.0.0, liquidation basis: marked DD <= $40,000; trade principal loss <= $25,000; banked-capital DD <= $25,000) in qualification (Q2, Q3, Q5), the training gate and the chronological criteria, instead of the single $35,000 marked-DD ceiling, which is reported as a secondary diagnostic only.",
         'justification': 'The A01-A04C research screen; the existing tested policy object implements it exactly.',
         'userAgreement': "assignment04d/brief/BRIEF.md §2 ('Preserve risk policy re-40-25-25@1.0.0 ... $35,000 marked DD is a secondary diagnostic. Do not relax any threshold.')"},
        {'id': 'DP2', 'section': '§1.3 [M][S]', 'kind': 'departure',
         'description': "dataPins are the six active symbols' D24 door files (A01's verified physical byte prefixes through 2024-12-31; DOOR_PINS.json), the furthest data A04D reads (D19/D21/D23 are prefixes pinned in data/DOOR_PINS.json and verified before any parse), instead of the canonical files through the validation end 2026-10-23: the preflight's byte-pin check parses the timestamp of the row AFTER a pinned prefix; a door file ends at its pin. The all-studies preflight is not run in A04D.",
         'justification': 'keeps the validation window sealed, including for preflights, tests and vintage checks',
         'userAgreement': "assignment04d/brief/BRIEF.md §2 ('avoid known tests/preflights that parse the row after a canonical pin. Distinguish permissible integrity hashing of known byte prefixes from parsing.')"},
        {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
         'description': 'Validation end 2026-10-23 (A01 AD7) inside R1; sealed until A10, never opened, parsed or plotted in A04D.', 'justification': 'brief §2', 'userAgreement': None},
        {'id': 'AD3', 'section': '§4.1', 'kind': 'adaptation',
         'description': 'No search: a fixed-grid matched experiment; only the per-book cap (OFF, 5, 15, 30, 60 days) and the per-book post-cap cooldown (OFF, 1, 2, 3, 5, 10 sessions on the capped books) vary; 11,440 arms.', 'justification': 'brief §4.1', 'userAgreement': None},
        {'id': 'AD4', 'section': '§5.3', 'kind': 'adaptation',
         'description': "A03's instrument unchanged with the arm's cap and cooldown fixed on every draw (robustness conditional on the policy), on a predeclared deterministic stratified subset (1,120 arms: every size, category, row type, common and single caps, every cooldown, each C with its exact B) and a predeclared, labelled selection-only extension (<= 16 arms).", 'justification': 'brief §4.3', 'userAgreement': None},
        {'id': 'AD5', 'section': '§1.8', 'kind': 'adaptation',
         'description': "Chronology = fixed-policy chains of every pool (A01's fold primaries and A04C's plain-D1 bank) under the S1 policy matrix (legacy convention for every arm; flat start for the A and common arms of the fold primaries), with the pooled training gates on each cutoff's own training door; diagnostic comparison of fixed policies only; never validation or selection.", 'justification': 'brief §4.2', 'userAgreement': None},
        {'id': 'AD6', 'section': '§5.1, §6.3', 'kind': 'adaptation',
         'description': "Engineering gates = the GPU Phase 14 acceptance (full checklist §2 cycle on development doors, training-only sandbox), the per-job official gate and A04D's pilot (A = A03 sealed evidence, B = A04 sealed records, fold anchors, cooldown detail and rule, determinism, graceful/unit-kill/server-kill resume); no tuning benchmark (accepted host path: batch 8,192, 8 workers, linger 30 ms).", 'justification': 'brief §3.3, §4.1', 'userAgreement': None},
        {'id': 'AD7', 'section': '§6.2', 'kind': 'adaptation',
         'description': 'One official job at a time inside msd1.slice (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0).', 'justification': 'one GPU; brief §2 (one job at a time)', 'userAgreement': None}
    ]
}
out = os.path.join(A, 'STANDARD_ADOPTION.json')
open(out, 'w').write(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
print(out, sha(out))
