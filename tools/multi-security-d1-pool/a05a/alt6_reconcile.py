#!/usr/bin/env python3
"""MSD1 A05A engineering — ALT6 reconciliation (brief 2026-12-19 §5; CONTEXT ONLY: no promotion, new membership,
seeding privilege or superiority claim). Reconciles the review's six_alternatives.csv (six non-selected C24
configurations of SD05-38, -39 and -42) against SD04's sealed `analysis/C24-tested.json.gz`, and the 22 nominal
exceedances against SD05's sealed `results/tables/sixty.csv`. Both inputs are verified against their study's
CHECKSUMS.sha256 before use; the CSV is read from the review ZIP (sha256 recorded). No market data, no replay.

  python3 -I -B alt6_reconcile.py --repo . --zip REVIEW.zip --out-dir DIR
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
import os
import sys
import zipfile

STUDY = 'research/multi-security-d1-pool'
N = {'net': 388031, 'markedDd': 19460, 'bankedDd': 10336, 'principalLoss': 8093, 'lots': 32}  # SD05 REPORT §9


def sha(b):
    return hashlib.sha256(b).hexdigest()


def sealed(repo, study, rel):
    want = None
    for line in open(os.path.join(repo, STUDY, study, 'CHECKSUMS.sha256')):
        h, _, p = line.strip().partition('  ')
        if p == rel:
            want = h
    b = open(os.path.join(repo, STUDY, study, rel), 'rb').read()
    if not want or sha(b) != want:
        raise SystemExit(f'{study}/{rel}: not equal to its sealed checksum')
    return b, want


def r2(x):
    import math
    return math.floor(x * 100 + 0.5) / 100


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--zip', required=True)
    ap.add_argument('--out-dir', required=True)
    a = ap.parse_args()
    zb = open(a.zip, 'rb').read()
    csvb = zipfile.ZipFile(io.BytesIO(zb)).read('six_alternatives.csv')
    alt = list(csv.DictReader(io.StringIO(csvb.decode())))
    tb, tsha = sealed(a.repo, 'security-discovery04', 'analysis/C24-tested.json.gz')
    tested = {r['key']: r for r in json.loads(gzip.decompress(tb))['tested']}
    sb, ssha = sealed(a.repo, 'security-discovery05', 'results/tables/sixty.csv')
    sixty = {r['id']: r for r in csv.DictReader(io.StringIO(sb.decode()))}
    rows, diffs = [], []
    for x in alt:
        t = tested.get(x['key'])
        if t is None:
            diffs.append({'key': x['key'], 'field': 'key', 'csv': x['key'], 'sealed': None})
            continue
        lots = t['lots']
        big = max(lots, key=lambda l: l['net'])
        derived = {
            'net': r2(t['net']), 'marked_dd': r2(t['dd']), 'banked_dd': r2(t['bdLiq']), 'principal_loss': r2(t['plLiq']),
            'R': r2(t['robust']), 'confirmation_p10': r2(t['confirm']['p10']),
            'confirmation_marked_dd_p90': r2(t['confirm']['p90Dd']), 'stress_10bps': r2(t['stress10']['net'])
            if isinstance(t.get('stress10'), dict) else r2(t['stress10']),
            'lots': len(lots), 'held': t['held'], 'occupancy_pct': r2(100 * t['held'] / t['sessions']),
            'net_per_held_session': r2(t['net'] / t['held']), 'largest_gain_book': big['book'],
            'entry': big['entry'], 'exit': big['exit'], 'largest_gain': r2(big['net']),
            'net_less_largest': r2(t['net'] - big['net']), 'net_above_N': t['net'] > N['net'],
            'above_N_with_lower_marked_dd': t['net'] > N['net'] and t['dd'] < N['markedDd'],
            'selected': sixty[x['id']]['c24Key'] == x['key']}
        row = {'id': x['id'], 'key': x['key'], 'sealedId': t['id'], 'qualified': t.get('qualified'),
               'failed': t.get('failed'), 'role': t.get('role'), 'sd05SelectedKey': sixty[x['id']]['c24Key'],
               'fields': {}}
        for k, v in derived.items():
            c = x.get(k)
            if isinstance(v, bool):
                ok = c == str(v)
            elif isinstance(v, (int, float)):
                ok = c is not None and abs(float(c) - v) <= 0.011
            else:
                ok = c == v
            row['fields'][k] = {'csv': c, 'sealed': v, 'agree': ok}
            if not ok:
                diffs.append({'key': x['key'], 'field': k, 'csv': c, 'sealed': v})
        rows.append(row)
    exceed = sorted(i for i, r in sixty.items() if r['c24CentreNet'] and float(r['c24CentreNet']) > N['net'])
    prep = json.load(open(os.path.join(a.repo, STUDY, 'assignment05a/preparation/evidence/risk/c24-nominal-exceedances.json')))
    prep_ids = sorted(r['id'] for r in prep['rows'])
    out = {'schema': 'msd1-a05a-alt6-reconciliation/1', 'contextOnly': True,
           'inputs': {'six_alternatives.csv': sha(csvb), 'reviewZip': sha(zb), 'sd04 C24-tested': tsha,
                      'sd05 sixty.csv': ssha},
           'comparatorN': N, 'alternatives': len(alt), 'reconciled': len(rows),
           'fieldDisagreements': diffs, 'rows': rows,
           'nominalExceedances': {'fromSealedSixty': len(exceed), 'preparationRecord': len(prep_ids),
                                  'sameIds': exceed == prep_ids, 'ids': exceed},
           'statement': 'context only: the six are non-selected configurations of three frozen compositions; none is '
                        'promoted, added, seeded or claimed superior; the 22 exceedances are in-sample nominal figures '
                        '(SD05 §9: no claim that any pool beats N)'}
    os.makedirs(a.out_dir, exist_ok=True)
    with open(os.path.join(a.out_dir, 'alt6-reconciliation.json'), 'w') as f:
        json.dump(out, f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write('\n')
    print(json.dumps({'alternatives': len(alt), 'reconciled': len(rows), 'disagreements': len(diffs),
                      'exceedances': out['nominalExceedances']['fromSealedSixty'],
                      'sameAsPrep': out['nominalExceedances']['sameIds']}))
    for d in diffs[:20]:
        print(json.dumps(d))
    return 0


if __name__ == '__main__':
    sys.exit(main())
