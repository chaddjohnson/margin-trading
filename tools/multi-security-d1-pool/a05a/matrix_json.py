#!/usr/bin/env python3
"""Writes engineering/MATRIX.json from the tables of engineering/MATRIX.md (the Markdown is authoritative).

  python3 -I -B tools/multi-security-d1-pool/a05a/matrix_json.py MATRIX.md MATRIX.json
"""
import json, re, sys, hashlib
md = open(sys.argv[1]).read()
def rows(section):
    body = md.split(section, 1)[1].split('\n## ', 1)[0]
    out = []
    for ln in body.splitlines():
        if ln.startswith('|') and not re.match(r'^\|\s*-', ln) and not ln.startswith('| § | Requirement') and not ln.startswith('| Review finding'):
            out.append([c.strip() for c in ln.strip('|').split(' | ')])
    return out
brief = [{'section': r[0], 'requirement': r[1], 'status': r[2].replace('*', ''), 'evidence': r[3]} for r in rows('## The brief')]
review = [{'finding': r[0], 'reproduced': r[1], 'status': r[2], 'where': r[3]} for r in rows('## The independent review')]
def bucket(s):
    s = s.lower()
    return sorted({k for k in ('completed', 'partial', 'blocked', 'pending') if k in s})
for b in brief:
    b['statusClasses'] = bucket(b['status'])
counts = {k: sum(k in b['statusClasses'] for b in brief) for k in ('completed', 'partial', 'blocked', 'pending')}
d = {'schema': 'msd1-a05a-engineering-matrix/1', 'source': 'MATRIX.md',
     'sourceSha256': hashlib.sha256(open(sys.argv[1], 'rb').read()).hexdigest(),
     'gate': 'Gate A05A-ENG-READY', 'kind': 'partial',
     'spend': {'requestedEvaluations': 0, 'gpuJobSeconds': 0, 'marketDataReads': 0},
     'allowance': {'requestedEvaluations': 0, 'gpuJobSeconds': 0, 'marketData': 'none'},
     'counts': counts, 'brief': brief, 'review': review,
     'nextDecision': 'NEXT.md D1: approve, amend or decline EA as itemized (7,968 requested; 13 GPU jobs; 1,170 GPU-job s; 120 s per job; CPU 90 min; total 4 h; 3 GiB; 8 SD03 prefix files)'}
json.dump(d, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False); open(sys.argv[2], 'a').write('\n')
print(counts, len(brief), len(review))
