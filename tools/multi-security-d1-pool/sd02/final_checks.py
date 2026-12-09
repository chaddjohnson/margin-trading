#!/usr/bin/env python3
"""MSD1 SD02 — final verification (post-freeze, AM2). Writes ONLY security-discovery02/evidence/final/final-checks.json.
   python3 -I -B tools/multi-security-d1-pool/sd02/final_checks.py <repo>
"""
import csv, datetime, gzip, hashlib, json, math, os, shutil, stat, subprocess, sys

SD = 'research/multi-security-d1-pool/security-discovery02'
SD01 = 'research/multi-security-d1-pool/security-discovery01'


def sha(p, n=None):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        if n is None:
            for c in iter(lambda: f.read(1 << 20), b''):
                h.update(c)
        else:
            left = n
            while left:
                c = f.read(min(1 << 20, left))
                if not c:
                    raise ValueError('short file')
                h.update(c)
                left -= len(c)
    return h.hexdigest()


def jload(p):
    with open(p) as f:
        return json.load(f)


def main(root):
    os.chdir(root)
    res = {}

    def check(name, ok, detail=None):
        res[name] = {'pass': bool(ok), 'detail': detail}
        print(('PASS ' if ok else 'FAIL ') + name)
    # 1. seals
    seals = [json.loads(x) for x in open(f'{SD}/results/seals.jsonl')]
    ok = all(sha(s['file']) == s['sha256'] and not (os.stat(s['file']).st_mode & (stat.S_IWUSR | stat.S_IWGRP | stat.S_IWOTH))
             for s in seals)
    check('freeze records sealed (sha256 = seals.jsonl, mode 0444)', ok and len(seals) == 2, [s['sha256'] for s in seals])
    pf = jload(f'{SD}/results/protocol-freeze.json')
    changed = [p for p, h in {**pf['files'], **pf['code'], **pf['library']}.items()
               if p != f'{SD}/AMENDMENTS.md' and sha(p) != h]
    check('freeze-1 files, code and library unchanged (AMENDMENTS append-only checked separately)', not changed, changed)
    frozen_am = subprocess.run(['git', 'show', '1dd13b15:' + f'{SD}/AMENDMENTS.md'], capture_output=True, text=True).stdout
    cur_am = open(f'{SD}/AMENDMENTS.md').read()
    base = frozen_am[:-len('(none yet)\n')] if frozen_am.endswith('(none yet)\n') else frozen_am
    check('AMENDMENTS.md append-only (frozen text minus its placeholder is a prefix)', cur_am.startswith(base) and
          sha(f'{SD}/AMENDMENTS.md') != pf['files'][f'{SD}/AMENDMENTS.md'], None)
    df = jload(f'{SD}/results/data-freeze.json')
    check('freeze-2 data manifest unchanged', all(sha(p) == h for p, h in df['files'].items()), None)
    # 2. data
    dm = jload(f'{SD}/inputs/DATA_MANIFEST.json')
    end = dm['snapshot']['latestCompletedSession']
    bad = []
    for s, v in dm['minute'].items():
        size = os.path.getsize(v['canonicalFile'])
        if size != v['bytes'] or sha(v['canonicalFile'], v['bytes']) != v['sha256']:
            bad.append(s)
    check('canonical files unchanged since the snapshot (size = pin, sha256 = pin): SD02 never wrote them', not bad, bad)
    bad = []
    for s, v in dm['minute'].items():
        if v['tailFile'] and (os.path.getsize(v['tailFile']) != v['tailBytes'] or sha(v['tailFile']) != v['tailSha256']):
            bad.append(s)
    for kind in ('daily', 'overlap'):
        for s, v in dm[kind].items():
            for adj in ('raw', 'split'):
                if sha(v[adj]['file']) != v[adj]['sha256']:
                    bad.append(f'{kind}:{s}:{adj}')
    mc = jload(f'{SD}/inputs/DATA_MANIFEST_MINUTECHECK.json')
    bad += [s for s, v in mc['files'].items() if sha(v['file']) != v['sha256']]
    check('discovery-vintage files = manifests (tails, daily, overlap, minute check)', not bad, bad)
    acc = [json.loads(x) for x in open(f'{SD}/results/data/access.jsonl')]
    req = [json.loads(x) for x in open(f'{SD}/results/data/requests.jsonl')]
    forbidden = [r for r in acc + req if r.get('symbol') in ('COPX', 'BTCUSDT')]
    check('COPX and BTCUSDT never opened or requested', not forbidden, len(forbidden))
    late = []
    for s in sorted(list(dm['minute']) + list(dm['daily'])):
        with open(f'{SD}/cache/daily/{s}.csv') as f:
            last = list(csv.DictReader(f))[-1]['date']
        if last > end:
            late.append(s)
    for m in ('RH', 'HYS', 'APR'):
        with gzip.open(f'{SD}/results/events/{m}-events.csv.gz', 'rt') as f:
            late += [r['id'] for r in csv.DictReader(f) if r['trigger_date'] > end or (r['entry_date'] and r['entry_date'] > end)]
    check(f'no derived date after the snapshot session {end}', not late, late[:5])
    st = [r.get('status') for r in req]
    check('acquisition requests: every final status 200 (retries counted)', all(r.get('status') == 200 for r in req if 'bars' in r),
          {'requests': len(req), 'non200': sum(1 for x in st if x != 200)})
    # 3. results
    gate = jload(f'{SD}/results/bridge/gate.json')
    check('bridge gate PASS (SD01 rerun identical; legacy cells 0 mismatches; ranks equal)', gate['pass'], None)
    br = jload(f'{SD}/results/bridge/decomposition.json')
    check('prefix identity 67/67 (SD02 rows ≤ 2024-12-31 = SD01 D24 rows)', br['prefix_identity']['identical'] == 67, None)
    check('causality PASS (prefixes and future mutation, three detectors)', jload(f'{SD}/results/checks/causality.json')['pass'], None)
    det = jload(f'{SD}/results/checks/determinism.json')
    check('deterministic full rerun byte-identical', det['identical'], det['files'])
    sc = jload(f'{SD}/results/scores/scores.json')
    ranks = sorted(r['cons_rank'] for r in sc['table'] if r['cons_rank'])
    check('consolidated ranks 1..N contiguous over MAIN; every analyzed name in rankings', ranks == list(range(1, len(sc['main']) + 1))
          and len(sc['table']) == len(dm['minute']) + len(dm['daily']), {'main': len(ranks), 'all': len(sc['table'])})
    for m in ('RH', 'HYS', 'APR'):
        rk = sorted(r[m]['rank'] for r in sc['table'] if r[m].get('rank'))
        check(f'{m} ranks 1..N contiguous', rk == list(range(1, len(sc['main']) + 1)), None)
    # independent recomputation of consolidated scores
    errs = [r['symbol'] for r in sc['table'] if r['cons_rank'] and
            abs(r['cons_score'] - (r['RH']['score'] + r['HYS']['score'] + r['APR']['score']) / 3) > 1e-12]
    check('consolidated score = mean of the three detector scores (independent recomputation)', not errs, errs)
    rk_md = open(f'{SD}/RANKINGS.md').read()
    miss = [r['symbol'] for r in sc['table'] if f"| {r['symbol']} |" not in rk_md and f"| **{r['symbol']}** |" not in rk_md]
    check('RANKINGS.md lists every analyzed name', not miss, miss)
    cand = jload(f'{SD}/results/candidates/candidates.json')
    cmd = open(f'{SD}/CANDIDATES.md').read()
    miss = [s for s in cand['tierA_core'] + cand['tierA_ext'] + cand['tierB'] + cand['reserve'] if s not in cmd]
    check('CANDIDATES.md shows every tier and reserve name', not miss, miss)
    pl = jload(f'{SD}/results/pools/planning.json')
    ok = all(v['securities_sets'] == sum(math.comb(int(n), k) for k in range(1, min(5, int(n)) + 1)) and
             v['configs_m3'] == sum(math.comb(int(n), k) * 3 ** k for k in range(1, min(5, int(n)) + 1)) for n, v in pl['sizes'].items())
    check('combination counts = independent math.comb sums; n = 20 → 21,699 sets', ok and pl['sizes']['20']['securities_sets'] == 21699
          and all(x['equal'] for x in pl['enumeration_check'].values()), None)
    # 4. guards and other studies
    diff = subprocess.run(['git', 'diff', '--stat', 'origin/main', 'HEAD', '--', 'src/lib/evaluation.ts', 'config/research/date-ranges.json',
                           'src/research-standard', 'config/market-events/splits.json', 'config/gpu-backend/acceptance.json',
                           'docs/research/OPTIMIZATION_STANDARD.md'], capture_output=True, text=True).stdout.strip()
    check('global guards, ledger, acceptance record and standard unchanged vs origin/main', diff == '', diff)
    d1 = subprocess.run(['git', 'status', '--porcelain', '--', SD01], capture_output=True, text=True).stdout.strip()
    v1 = subprocess.run(['sha256sum', '-c', '--quiet', f'{SD01}/CHECKSUMS.sha256'], capture_output=True, text=True).returncode
    check('SD01 files unmodified (git clean; CHECKSUMS verify)', d1 == '' and v1 == 0, d1)
    free = shutil.disk_usage('/').free / 2 ** 30
    res['disk_free_GiB'] = round(free, 2)
    check('disk above the 120 GiB warning', free > 120, round(free, 2))
    res['at'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    os.makedirs(f'{SD}/evidence/final', exist_ok=True)
    with open(f'{SD}/evidence/final/final-checks.json', 'w') as f:
        json.dump(res, f, indent=1)
        f.write('\n')
    n_ok = sum(1 for v in res.values() if isinstance(v, dict) and v['pass'])
    n = sum(1 for v in res.values() if isinstance(v, dict))
    print(f'{"ALL PASS" if n_ok == n else "FAILURES"} {n_ok}/{n} disk {free:.2f}')
    return n_ok == n


if __name__ == '__main__':
    sys.exit(0 if main(os.path.abspath(sys.argv[1])) else 1)
