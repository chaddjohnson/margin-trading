#!/usr/bin/env python3
"""Amendment A1: lossless re-encoding of the sealed market CSVs.

The frozen engine's CSV writer (src/qqq-multi-hour-feasibility/analysis.ts `csv`) does not quote fields, and the M1
trailing-return bin labels contain one comma (e.g. ``M1.L60.[+0.25,+0.5)%``). Rows whose ``type`` holds such a label
therefore have exactly one extra field. This tool reads each sealed CSV, re-joins the first two fields of every row that
has exactly one field more than the header *only when the joined type is a valid M1 label*, refuses anything else, and
writes RFC 4180 quoted copies to results/market/clean/. Every value is copied byte for byte; the sealed originals are
never modified. A verification re-reads each clean file and checks row count, field count and the field-by-field
equality with the original after the documented join.

    python3 tools/qqq-multi-hour-feasibility/repair-csv.py
"""
import csv
import hashlib
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
STUDY = os.path.join(ROOT, 'research', 'qqq-multi-hour-feasibility')
SRC = os.path.join(STUDY, 'results', 'market')
DST = os.path.join(SRC, 'clean')
M1 = re.compile(r'^M1\.L(15|30|60|120)\.(\(-0\.25,0\)%|\(-[0-9.]+,-[0-9.]+\]%|\[\+[0-9.]+,\+[0-9.]+\)%|<=-2%|>=\+2%)$')
FILES = ['summary.csv', 'barriers.csv', 'event-counts.csv', 'censoring.csv', 'overlaps.csv']
# the liquidity stage's two fixed labels that contain a comma (src/qqq-multi-hour-feasibility/liquidity.ts)
EXEC_SRC = os.path.join(STUDY, 'results', 'execution')
EXEC_DST = os.path.join(EXEC_SRC, 'clean')
EXEC_LABELS = {'minute dollar volume ($, close × volume)', 'forward-5-minute total (ex post, descriptive)'}
EXEC_FILES = ['liquidity-dollar-volume.csv', 'liquidity-participation.csv', 'liquidity-implied-notional.csv', 'liquidity-ranges.csv',
              'liquidity-roll.csv', 'liquidity-coverage.csv']


def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def main():
    os.makedirs(DST, exist_ok=True)
    os.makedirs(EXEC_DST, exist_ok=True)
    report = []
    for name, src_dir, dst_dir, ok in [(n, SRC, DST, lambda t: bool(M1.match(t))) for n in FILES] + \
            [(n, EXEC_SRC, EXEC_DST, lambda t: t in EXEC_LABELS) for n in EXEC_FILES]:
        src = os.path.join(src_dir, name)
        lines = open(src, encoding='utf-8').read().split('\n')
        assert lines[-1] == '', f'{name}: no trailing newline'
        header = lines[0].split(',')
        rows, joined = [], 0
        for i, line in enumerate(lines[1:-1], start=2):
            f = line.split(',')
            if len(f) == len(header) + 1:
                t = f[0] + ',' + f[1]
                if not ok(t):
                    sys.exit(f'{name}:{i}: an extra field whose joined label {t!r} is not a known comma label: refused')
                f = [t] + f[2:]
                joined += 1
            elif len(f) != len(header):
                sys.exit(f'{name}:{i}: {len(f)} fields, header {len(header)}: refused')
            rows.append(f)
        dst = os.path.join(dst_dir, name)
        with open(dst + '.tmp', 'w', encoding='utf-8', newline='') as out:
            w = csv.writer(out, lineterminator='\n')
            w.writerow(header)
            w.writerows(rows)
        os.replace(dst + '.tmp', dst)
        # verification
        back = list(csv.reader(open(dst, encoding='utf-8', newline='')))
        assert back[0] == header and back[1:] == rows, f'{name}: clean copy does not read back identically'
        assert all(len(r) == len(header) for r in back), f'{name}: field count'
        report.append({'file': name, 'source': os.path.relpath(src, ROOT), 'sourceSha256': sha(src), 'clean': os.path.relpath(dst, ROOT),
                       'cleanSha256': sha(dst), 'rows': len(rows), 'rowsJoined': joined, 'columns': len(header)})
    out = os.path.join(DST, 'repair-record.json')
    json.dump({'kind': 'qqq-multi-hour-feasibility amendment A1 CSV re-encoding', 'files': report}, open(out, 'w'), indent=1)
    open(out, 'a').write('\n')
    print(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
