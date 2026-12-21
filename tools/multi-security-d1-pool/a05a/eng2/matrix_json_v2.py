#!/usr/bin/env python3
"""Writes engineering2/MATRIX.json from the tables of engineering2/MATRIX.md (the Markdown is authoritative). Successor
of ../matrix_json.py (preserved unchanged), with the continuation's four tables. Deterministic.

  python3 -I -B tools/multi-security-d1-pool/a05a/eng2/matrix_json_v2.py MATRIX.md MATRIX.json
"""
import hashlib
import json
import re
import sys

HEADS = ('§', 'Review finding', 'Set')


def rows(md, section):
    if section not in md:
        raise SystemExit(f'missing section {section!r}')
    body = md.split(section, 1)[1].split('\n## ', 1)[0]
    out = []
    for ln in body.splitlines():
        if not ln.startswith('|') or re.match(r'^\|\s*-', ln):
            continue
        cells = [c.strip() for c in ln.strip().strip('|').split(' | ')]
        if cells[0] in HEADS:
            continue
        out.append(cells)
    return out


def bucket(s):
    s = s.lower()
    return sorted(k for k in ('completed', 'partial', 'blocked', 'pending') if k in s)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    md = open(src, encoding='utf-8').read()
    req = lambda r: {'section': r[0], 'requirement': r[1], 'status': r[2].replace('*', ''), 'evidence': r[3],  # noqa: E731
                     'statusClasses': bucket(r[2])}
    brief = [req(r) for r in rows(md, '## The brief')]
    prior = [req(r) for r in rows(md, '## The prior brief')]
    review = [{'finding': r[0], 'reproduced': r[1], 'status': r[2], 'where': r[3]}
              for r in rows(md, '## The independent review')]
    regr = [{'set': r[0], 'scenarios': r[1], 'old': r[2], 'preRepair': r[3], 'final': r[4].replace('*', '')}
            for r in rows(md, '## Frozen regressions')]
    for x in brief + prior:
        if not x['statusClasses']:
            raise SystemExit(f'row without a status word: {x["requirement"][:80]}')
    counts = {k: sum(k in b['statusClasses'] for b in brief) for k in ('completed', 'partial', 'blocked', 'pending')}
    d = {'schema': 'msd1-a05a-engineering-matrix/2', 'source': 'MATRIX.md',
         'sourceSha256': hashlib.sha256(open(src, 'rb').read()).hexdigest(),
         'gate': 'Gate A05A-ENG-READY-2', 'kind': 'partial', 'finalStatus': 'WAIT FOR PLATFORM EVALUATION',
         'spend': {'requestedEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0, 'marketDataReads': 0},
         'allowance': {'requestedEvaluations': 0, 'gpuJobs': 0, 'gpuJobSeconds': 0, 'marketData': 'none'},
         'counts': counts, 'brief': brief, 'priorBrief': prior, 'review': review, 'regressions': regr,
         'nextDecision': 'NEXT.md A1 (after the platform evaluation): approve, amend or decline the inert EA proposal '
                         'v2 (worst 7,562 requested = GPU 5,613 / CPU 2,365 maxima; 13 GPU reservations; 1,170 GPU-job '
                         's aggregate; 90 s per try; one neutral retry; CPU 90 min; total 4 h; 3 GiB; 8 SD03 prefix '
                         'files); R1 the candidate tool release (HG-2, F1, §3D race fixes)'}
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(d, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print(json.dumps({'counts': counts, 'brief': len(brief), 'prior': len(prior), 'review': len(review),
                      'regressions': len(regr)}))


if __name__ == '__main__':
    main()
