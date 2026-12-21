#!/usr/bin/env python3
"""Copy the SEALED subset of a fixture campaign (fixture_chain.py work dir) into DEST: seals, selections, every job
result, the confirmation tries' job.json/result.json (the sealed inputs the report recomputes from), every try's usage
records, the journal and the ledger. Caches, points logs and evaluator state are left out: the report, the detail and
the diagnostic regenerate from this subset alone (brief 2026-12-20 §4: "Regenerate from seals alone").

  python3 -I -B fixture_seals.py --work WORK --dest DEST
"""
import argparse
import os
import shutil
import sys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--work', required=True)
    ap.add_argument('--dest', required=True)
    a = ap.parse_args()
    src, dst = os.path.join(a.work, 'res'), os.path.abspath(a.dest)
    if os.path.exists(dst):
        raise SystemExit(f'{dst} exists')
    keep = ['seals.jsonl', 'journal.jsonl'] + (['incidents.jsonl'] if os.path.exists(os.path.join(src, 'incidents.jsonl')) else [])
    for c in sorted(os.listdir(src)):
        if not os.path.isdir(os.path.join(src, c)):
            continue
        keep.append(f'{c}/selection.json')
        for j in sorted(os.listdir(os.path.join(src, c, 'jobs'))):
            jd = f'{c}/jobs/{j}'
            keep.append(f'{jd}/result.json')
            for t in sorted(os.listdir(os.path.join(src, jd))):
                if t.startswith('try-'):
                    for f in ('usage-detail.json', 'usage.json') + (('job.json', 'result.json') if j.endswith('-confirm') else ()):
                        if os.path.exists(os.path.join(src, jd, t, f)):
                            keep.append(f'{jd}/{t}/{f}')
    for rel in keep:
        os.makedirs(os.path.dirname(os.path.join(dst, 'results', rel)), exist_ok=True)
        shutil.copyfile(os.path.join(src, rel), os.path.join(dst, 'results', rel))
    os.makedirs(os.path.join(dst, 'ledger'))
    shutil.copyfile(os.path.join(a.work, 'ledger', 'budget.jsonl'), os.path.join(dst, 'ledger', 'budget.jsonl'))
    print(len(keep) + 1)


if __name__ == '__main__':
    sys.exit(main())
