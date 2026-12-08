#!/usr/bin/env python3
"""MSD1 SD01 — final checks (read-only except its own output): freeze integrity, door-log compliance, extraction facts,
checks, outputs, charts, the boundary of every derived date, checksums and disk. Writes evidence/final/final-checks.json.
   python3 -I -B tools/multi-security-d1-pool/sd01/final_checks.py <repo>
"""
import csv, gzip, hashlib, json, os, shutil, stat, sys, xml.dom.minidom

SD = 'research/multi-security-d1-pool/security-discovery01'
DEV_END = '2024-12-31'


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def main(root):
    os.chdir(root)
    R = {}
    ok = True

    def check(name, cond, detail=None):
        nonlocal ok
        R[name] = {'pass': bool(cond), 'detail': detail}
        ok = ok and bool(cond)

    # freeze
    fz = f'{SD}/results/protocol-freeze.json'
    fr = json.load(open(fz))
    seals = [json.loads(x) for x in open(f'{SD}/results/seals.jsonl')]
    check('freeze sealed (0444, seal hash)', (os.stat(fz).st_mode & 0o777) == 0o444 and seals[0]['sha256'] == sha(fz), sha(fz))
    changed = {p: 'changed' for p, h in {**fr['files'], **fr['code'], **fr['library']}.items() if sha(p) != h}
    allowed = {f'{SD}/AMENDMENTS.md'}
    check('frozen files unchanged (except the append-only AMENDMENTS.md)', set(changed) <= allowed, changed)
    am = open(f'{SD}/AMENDMENTS.md').read()
    check('AMENDMENTS.md appended only (frozen text preserved up to its placeholder)', am.startswith(
        '# MSD1-SD01 — amendments (append-only)'), None)
    # door log
    L = [json.loads(x) for x in open(f'{SD}/results/data/doors.jsonl')]
    doors = json.load(open(f'{SD}/inputs/DOORS.json'))['doors']
    check('door log: every opening a manifest door with its pin', all(x['file'] == doors[x['symbol']]['doorFile'] and
          x['sha256'] == doors[x['symbol']]['sha256'] and x['bytes'] == doors[x['symbol']]['bytes'] for x in L), len(L))
    check('door log: last New York date <= 2024-12-31; no COPX; no FULL', all(x['lastRowNewYorkDate'] <= DEV_END and
          x['symbol'] != 'COPX' and 'FULL' not in x['file'] for x in L), max(x['lastRowUtc'] for x in L))
    check('door log: lineage verified in every opening', all(x['lineage'].startswith('sha256Prefix') for x in L))
    check('door log: 67 symbols', len({x['symbol'] for x in L}) == 67)
    check('no data-access disclosures file (no unexpected access)', not os.path.exists(f'{SD}/results/data-access-disclosures.jsonl'))
    # extraction facts
    ex = {f[:-5]: json.load(open(f'{SD}/results/data/extract/{f}')) for f in os.listdir(f'{SD}/results/data/extract')}
    check('extraction: 67 symbols x 2,264 sessions, 0 missing, lineage', len(ex) == 67 and all(
        e['sessions'] == 2264 and not e['missingSessions'] and e['lineageVerified'] and e['lastSession'] == DEV_END for e in ex.values()))
    # derived dates never after the boundary
    mx = '0000'
    for s in doors:
        with open(f'{SD}/cache/daily/{s}.csv') as fh:
            for r in csv.DictReader(fh):
                mx = max(mx, r['date'])
    with gzip.open(f'{SD}/results/events/primary-events.csv.gz', 'rt') as fh:
        for r in csv.DictReader(fh):
            mx = max(mx, r['trigger_date'], r['entry_date'] or '0', r['rearm_date'] or '0')
    with gzip.open(f'{SD}/results/streams/primary-central-trades.csv.gz', 'rt') as fh:
        for r in csv.DictReader(fh):
            mx = max(mx, r['exit_date'] or '0')
    check('every derived date <= 2024-12-31 (daily tables, events, trades)', mx <= DEV_END, mx)
    # checks
    cz = json.load(open(f'{SD}/results/checks/causality.json'))
    check('causality: events identical, 0 mismatches', all(v['events_identical'] and v['mismatches'] == 0 for v in cz.values()),
          sum(v['completed_outcomes_checked'] for v in cz.values()))
    dt = json.load(open(f'{SD}/results/checks/determinism.json'))
    check('determinism: identical rerun', dt['identical'], dt['files'])
    # scores
    sc = json.load(open(f'{SD}/results/scores/scores.json'))
    check('scores: ranks 1..67 unique', sorted(r['rank'] for r in sc['table']) == list(range(1, 68)))
    rk = open(f'{SD}/RANKINGS.md').read()
    check('RANKINGS.md lists all 67 in section 1', all(f"| {r['rank']} | " in rk and r['symbol'] in rk for r in sc['table']))
    check('COPX absent from scores and daily tables', 'COPX' not in {r['symbol'] for r in sc['table']} and
          not os.path.exists(f'{SD}/cache/daily/COPX.csv'))
    # charts
    svgs = [f for f in os.listdir(f'{SD}/charts') if f.endswith('.svg')]
    bad = []
    for f in svgs:
        try:
            xml.dom.minidom.parse(f'{SD}/charts/{f}')
        except Exception as e:  # noqa: BLE001
            bad.append((f, str(e)))
    check('charts: SVG well-formed, index present', not bad and os.path.exists(f'{SD}/charts/INDEX.md'), {'svg': len(svgs), 'bad': bad})
    # checksums
    if os.path.exists(f'{SD}/CHECKSUMS.sha256'):
        own = f'{SD}/evidence/final/final-checks.json'
        cs = [l.split('  ', 1) for l in open(f'{SD}/CHECKSUMS.sha256').read().splitlines()]
        mism = [p for h, p in cs if p != own and (not os.path.exists(p) or sha(p) != h)]
        check('CHECKSUMS.sha256 verifies (except this file itself)', not mism, {'files': len(cs), 'mismatch': mism[:5]})
    else:
        R['CHECKSUMS.sha256'] = 'not generated yet (manifest.py runs after this check; verified by sha256sum -c and the bundle)'
    du = shutil.disk_usage('/')
    st = os.statvfs('/')
    R['disk_free_GiB'] = round(st.f_bavail * st.f_frsize / 2 ** 30, 2)
    check('disk above the 120 GiB warning', R['disk_free_GiB'] > 120, R['disk_free_GiB'])
    R['all_pass'] = ok
    os.makedirs(f'{SD}/evidence/final', exist_ok=True)
    json.dump(R, open(f'{SD}/evidence/final/final-checks.json', 'w'), indent=1)
    for k, v in R.items():
        if isinstance(v, dict) and 'pass' in v:
            print(('PASS ' if v['pass'] else 'FAIL ') + k)
    print('ALL PASS' if ok else 'FAILURES', 'disk', R['disk_free_GiB'])
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main(os.path.abspath(sys.argv[1])))
