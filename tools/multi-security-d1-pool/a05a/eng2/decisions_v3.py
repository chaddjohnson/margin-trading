import json, hashlib, sys, os
root = sys.argv[1]; now = sys.argv[2]
A = os.path.join(root, 'research/multi-security-d1-pool/assignment05a')
def sha(p):
    return hashlib.sha256(open(os.path.join(A, p), 'rb').read()).hexdigest()
brief = 'brief/CONTINUATION_2026-12-20_OFFLINE_ENGINEERING_CONTINUATION.md'
q = open(os.path.join(A, brief), encoding='utf-8').read()
def quote(start, end=None):
    i = q.index(start)
    j = q.index(end, i) if end else q.index('\n', i)
    return q[i:j].strip()
d = {
 'schema': 'msd1-a05a-engineering-decisions/2',
 'recordedAt': now,
 'authority': {'path': 'research/multi-security-d1-pool/assignment05a/' + brief, 'sha256': sha(brief),
               'bytes': os.path.getsize(os.path.join(A, brief)), 'title': q.splitlines()[0].lstrip('# ').strip(),
               'date': '2026-12-20', 'readInFull': True, 'endMarker': 'END OF ASSIGNMENT',
               'evidenceWithoutAuthority': {'path': 'research/multi-security-d1-pool/assignment05a/engineering2/review/A05A_ENG_independent_review.zip',
                                            'sha256': sha('engineering2/review/A05A_ENG_independent_review.zip'),
                                            'note': 'diagnostic evidence; the review states it contains no authorization'}},
 'predecessor': {'path': 'research/multi-security-d1-pool/assignment05a/engineering/DECISIONS.v2.json',
                 'sha256': sha('engineering/DECISIONS.v2.json'), 'role': 'preserved unchanged; this record supersedes only the items it names', 'recurse': False},
 'decisions': [
  {'id': 'RESUME', 'decision': 'resume from Gate A05A-ENG-READY; partial handoff accepted as progress; review recommendations accepted',
   'quote': quote('Resume from Gate A05A-ENG-READY.', 'Do not pause')},
  {'id': 'D1', 'decision': 'real engineering acceptance (EA) DEFERRED; the 2026-12-19 request is superseded; allowance 0 / 0 / 0 / no market data',
   'quote': quote('- **D1 — defer real engineering acceptance (EA).**'),
   'supersedes': ['engineering/acceptance/DECISION_REQUEST.md (8be50af2…) as a pending request', 'engineering/NEXT.md D1 (approve/amend/decline EA)', 'DECISIONS.v2.json EA-ALLOWANCE status "decision request sent … awaiting"'],
   'allowance': {'realRequestedStrategyEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0, 'marketDataReads': 0}},
  {'id': 'D2', 'decision': 'ER-4, ER-5, ER-6, ER-9 and ER-16 CONFIRMED as specified; 4 × 980 refinement moves and 50,000 core requests per search are matched CEILINGS (prospective clarification, AMENDMENTS A2); coverage reported by arm, size and cutoff; no reallocations',
   'quote': quote('- **D2 — confirm ER-4, ER-5, ER-6, ER-9 and ER-16**', '- **D3')},
  {'id': 'D3', 'decision': 'option (b): supplementary, report-only CPU diagnostic path after the relevant seals, both bases, every applicable §9.2 row (AMENDMENTS A3); real work priced separately for a later approval; A04D and economic measure B both preserved',
   'quote': quote('- **D3 — choose option (b).**')},
  {'id': 'D4', 'decision': 'paired Multica PA comparison RETIRED from the active plan, timing requirements and budget (AMENDMENTS O3); old specs kept as history; no concurrent clearance sought; ordinary D1 pilot requirements preserved; pilot planned for after the platform evaluation and a successful EA',
   'quote': quote('- **D4 — separate the workloads.**')},
  {'id': 'D5', 'decision': 'watchdog onset-timing correction implemented and tested OFFLINE only; no installation, no production use of HG-2, no watchdog replacement; release decisions separate from EA',
   'quote': quote('- **D5 — implement and test the narrow watchdog onset-timing correction offline.**')},
  {'id': 'GATE', 'decision': 'hard stop at Gate A05A-ENG-READY-2: EA, G3b, the 60-composition campaign, A05B onward and validation are neither run, queued, reserved, scheduled nor reachable by automatic recovery',
   'quote': quote('- **Hard stop at Gate A05A-ENG-READY-2.**')},
 ],
 'reconciled': [
  {'older': 'engineering/NEXT.md D1 "Reply with one of: Approve EA as itemized …"', 'status': 'superseded by D1 (deferred); no reply is pending'},
  {'older': 'engineering/NEXT.md D4 and pilot/PILOT_SPEC.v2.json "timing-only (P0, P1, P2, P5, PA)"', 'status': 'PA retired by D4; PILOT_SPEC.v2.json kept unchanged as history; successor engineering2/pilot/PILOT_SPEC.v3.json'},
  {'older': 'engineering/hostguard/HG2_UPGRADE.md "Approving EA also approves the first production use of HG-2"', 'status': 'decoupled by D5: HG-2 production use and any watchdog release are separate future decisions, not part of EA'},
  {'older': 'preparation/DECISIONS.json G3b deferred; PROTOCOL.md §11 PA component', 'status': 'G3b still deferred; §11 PA removed from the active plan by AMENDMENTS O3 (the frozen text is preserved; the amendment governs)'},
  {'older': 'engineering/NEXT.md D3 "(b) — recommended"', 'status': 'decided: (b), D3'},
  {'older': 'engineering/NEXT.md D5 "optional, with the HG-2 release or later"', 'status': 'D5: implement and test offline now; install never in this assignment'},
 ],
 'notAuthorized': ['EA (any real evaluation, GPU job, CPU reference on real data, market-data read or hash, price-cache read, warm-up, device computation, benchmark)',
                   'G3b pilot', 'the 60-composition campaign', 'A05B onward', 'validation, FULL or post-2024 data', 'installation of HG-2 or of the watchdog correction', 'real dispatch credentials or a usable approval'],
 'cumulativeLimits': {'requestedEvaluations': 50000000, 'gpuJobSeconds': 144000},
 'spendAtRecording': {'requestedEvaluations': 0, 'gpuJobSeconds': 0, 'gpuJobs': 0, 'marketDataReads': 0},
}
out = os.path.join(A, 'engineering2/DECISIONS.v3.json')
open(out, 'w').write(json.dumps(d, indent=1, ensure_ascii=False) + '\n')
print(out, hashlib.sha256(open(out,'rb').read()).hexdigest())
