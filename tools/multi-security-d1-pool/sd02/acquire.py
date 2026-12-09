#!/usr/bin/env python3
"""MSD1 SD02 — acquisition orchestration (PROTOCOL.md §4). Writes ONLY into the SD02 discovery vintage
security-discovery02/cache/data/<vintage>/ (git-ignored) and inputs/; canonical data/<SYM>/data.csv are read only
(extract.ts pin) and never written. Alpaca credentials come from the environment (`set -a; . ./.env; set +a` inside the
command); they are never printed or stored.

  python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py session  <repoRoot>          (snapshot session → staging)
  python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py tails    <repoRoot>          (minute tails, scripts/download.sh)
  python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py daily    <repoRoot>          (1Day raw + split, daily & overlap)
  python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py manifest <repoRoot>          (inputs/DATA_MANIFEST.json)
  python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py minute   <repoRoot>          (first-hour windows of the plan)
"""
import datetime, hashlib, json, os, subprocess, sys, time
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
SD = 'research/multi-security-d1-pool/security-discovery02'
VINTAGE = 'v20261209'
NY = ZoneInfo('America/New_York')
EXCLUDED = {'COPX', 'BTCUSDT'}


def jload(p):
    with open(p) as f:
        return json.load(f)


def jdump(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w') as f:
        json.dump(obj, f, indent=1)
        f.write('\n')


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''):
            h.update(c)
    return h.hexdigest()


def vdir(root, *parts):
    return os.path.join(root, SD, 'cache', 'data', VINTAGE, *parts)


def rel(root, p):
    return os.path.relpath(p, root)


def universe(root):
    u = jload(os.path.join(root, SD, 'inputs', 'UNIVERSE.json'))
    rows = [r for r in u['rows'] if r['plannedStatus'] == 'ANALYZE']
    minute = sorted(r['symbol'] for r in rows if r['source'] == 'MINUTE-LOCAL')
    daily = sorted(r['symbol'] for r in rows if r['source'] == 'DAILY-ALPACA')
    for s in minute + daily:
        if s in EXCLUDED:
            raise SystemExit(f'{s} is excluded')
    return minute, daily, list(u['overlapSample'])


def latest_completed_session(root, now=None):
    """The latest NYSE session D whose regular session and after-hours (20:00 ET) have ended at `now`; never today's
    session before 20:15 ET (brief §1: no partial current session)."""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    ny = now.astimezone(NY)
    cal = [s['date'] for s in jload(os.path.join(root, SD, 'inputs', 'calendar.json'))['sessions']]
    today = ny.date().isoformat()
    done_today = ny.hour > 20 or (ny.hour == 20 and ny.minute >= 15)
    return max(d for d in cal if d < today or (d == today and done_today)), now.isoformat(), ny.isoformat()


def session(root):
    d, utc, ny = latest_completed_session(root)
    jdump(os.path.join(root, SD, 'inputs', 'staging', 'snapshot.json'),
          {'vintage': VINTAGE, 'latestCompletedSession': d, 'determinedAtUtc': utc, 'determinedAtNewYork': ny,
           'rule': 'latest NYSE session (src/lib/calendar.ts) whose 20:00 ET extended-hours close has passed by 15 minutes'})
    print(d)


def log(root, rec):
    p = os.path.join(root, SD, 'results', 'data', 'acquisition.jsonl')
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'a') as f:
        f.write(json.dumps({'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), **rec}) + '\n')


def tails(root):
    minute, _, _ = universe(root)
    snap = jload(os.path.join(root, SD, 'inputs', 'staging', 'snapshot.json'))
    pins = jload(os.path.join(root, SD, 'inputs', 'staging', 'canonical-pins.json'))['pins']
    end = snap['latestCompletedSession']
    out = vdir(root, 'minute-tail')
    os.makedirs(out, exist_ok=True)
    for sym in minute:
        start = pins[sym]['lastRowNewYorkDate']
        dst = os.path.join(out, f'{sym}.csv')
        if os.path.exists(dst):
            print(f'{sym}: exists, kept')
            continue
        if start >= end:
            log(root, {'kind': 'tail', 'symbol': sym, 'status': 'not needed', 'canonicalLast': start, 'end': end})
            continue
        t0 = time.time()
        r = subprocess.run(['scripts/download.sh', sym, start, end], cwd=root, env={**os.environ, 'OUTPUT_DIR': out},
                           capture_output=True, text=True)
        ok = r.returncode == 0
        log(root, {'kind': 'tail', 'symbol': sym, 'tool': 'scripts/download.sh (Alpaca v2 bars 1Min, feed=sip, adjustment=raw)',
                   'start': start, 'end': end, 'returncode': r.returncode, 'seconds': round(time.time() - t0, 1),
                   'stdout_tail': r.stdout.strip().splitlines()[-2:], 'stderr_tail': r.stderr.strip().splitlines()[-2:]})
        if not ok and os.path.exists(dst):
            os.rename(dst, dst + '.failed')
        print(f'{sym}: {"ok" if ok else "FAILED"} {start} → {end} ({time.time() - t0:.1f} s)')


def daily(root):
    _, dnames, overlap = universe(root)
    snap = jload(os.path.join(root, SD, 'inputs', 'staging', 'snapshot.json'))
    end = snap['latestCompletedSession']
    logp = os.path.join(root, SD, 'results', 'data', 'requests.jsonl')
    for kind, names in (('daily', dnames), ('overlap', overlap)):
        out = vdir(root, kind)
        os.makedirs(out, exist_ok=True)
        for sym in names:
            for adj in ('raw', 'split'):
                dst = os.path.join(out, f'{sym}-{adj}.json')
                if os.path.exists(dst):
                    continue
                r = subprocess.run([sys.executable, '-I', '-B', os.path.join(HERE, 'alpaca.py'), 'daily', sym, '2016-01-01', end,
                                    adj, dst, logp], capture_output=True, text=True)
                log(root, {'kind': kind, 'symbol': sym, 'adjustment': adj, 'start': '2016-01-01', 'end': end,
                           'returncode': r.returncode, 'stdout': r.stdout.strip()[-300:], 'stderr': r.stderr.strip()[-300:]})
                print(f'{kind} {sym} {adj}: {r.stdout.strip() or r.stderr.strip()[-200:]}')


def manifest(root):
    minute, dnames, overlap = universe(root)
    snap = jload(os.path.join(root, SD, 'inputs', 'staging', 'snapshot.json'))
    pins = jload(os.path.join(root, SD, 'inputs', 'staging', 'canonical-pins.json'))
    end = snap['latestCompletedSession']
    man = {'kind': 'MSD1 SD02 frozen data manifest (discovery vintage)', 'vintage': VINTAGE,
           'snapshot': {**snap, 'canonicalPinsTakenAt': pins['takenAt'], 'timezone': 'America/New_York'},
           'comparabilityRule': 'PROTOCOL.md §4.5', 'minute': {}, 'daily': {}, 'overlap': {}, 'unavailable': {}}
    for sym in minute:
        p = pins['pins'][sym]
        t = vdir(root, 'minute-tail', f'{sym}.csv')
        spec = {**p, 'tailFile': None, 'tailBytes': None, 'tailSha256': None,
                'splitFiles': ['research/tsla-d1-growth/data/TSLA-splits.json'] if sym == 'TSLA' else ['config/market-events/splits.json'],
                'source': 'Alpaca v2 bars 1Min, feed=sip, adjustment=raw (canonical import + SD02 tail)'}
        if os.path.exists(t):
            spec.update({'tailFile': rel(root, t), 'tailBytes': os.path.getsize(t), 'tailSha256': sha(t),
                         'tailRequest': {'start': p['lastRowNewYorkDate'], 'end': end}})
        elif p['lastRowNewYorkDate'] < end:
            man['unavailable'][sym] = 'minute tail not acquired: series ends at the canonical last row (stale)'
        man['minute'][sym] = spec
    for kind, names in (('daily', dnames), ('overlap', overlap)):
        for sym in names:
            files = {}
            for adj in ('raw', 'split'):
                f = vdir(root, kind, f'{sym}-{adj}.json')
                if not os.path.exists(f):
                    break
                d = jload(f)
                if not d['bars']:
                    break
                files[adj] = {'file': rel(root, f), 'bytes': os.path.getsize(f), 'sha256': sha(f), 'start': d['requestStart'],
                              'end': d['requestEnd'], 'bars': len(d['bars']), 'first': d['bars'][0]['t'], 'last': d['bars'][-1]['t'],
                              'retrievedAt': d['retrievedAt'], 'adjustment': adj, 'feed': d['feed'], 'timeframe': d['timeframe']}
            if len(files) == 2:
                man[kind][sym] = files
            else:
                man['unavailable'][f'{kind}:{sym}'] = 'daily bars not obtained (see results/data/acquisition.jsonl)'
    jdump(os.path.join(root, SD, 'inputs', 'DATA_MANIFEST.json'), man)
    print(json.dumps({'minute': len(man['minute']), 'daily': len(man['daily']), 'overlap': len(man['overlap']),
                      'unavailable': man['unavailable']}, indent=1))


def minute(root):
    """1Min SIP bars of 09:30–10:30 ET of every planned window (results/liquidity/minute-plan.json)."""
    plan = jload(os.path.join(root, SD, 'results', 'liquidity', 'minute-plan.json'))
    logp = os.path.join(root, SD, 'results', 'data', 'requests.jsonl')
    sys.path.insert(0, HERE)
    import alpaca  # noqa: E402
    out = vdir(root, 'minute-check')
    os.makedirs(out, exist_ok=True)
    files = {}
    for sym, p in sorted(plan.items()):
        dst = os.path.join(out, f'{sym}.json')
        if not os.path.exists(dst):
            wins = {}
            with open(logp, 'a') as lg:
                for d in p['windows']:
                    a = datetime.datetime.fromisoformat(f'{d}T09:30:00').replace(tzinfo=NY)
                    b = a + datetime.timedelta(minutes=60)
                    bars, _ = alpaca.bars(sym, '1Min', a.isoformat(), (b - datetime.timedelta(seconds=1)).isoformat(), 'raw', lg)
                    wins[d] = bars
            jdump(dst, {'symbol': sym, 'feed': 'sip', 'timeframe': '1Min', 'adjustment': 'raw',
                        'retrievedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'windows': wins})
            log(root, {'kind': 'minute-check', 'symbol': sym, 'windows': len(p['windows'])})
        files[sym] = {'file': rel(root, dst), 'bytes': os.path.getsize(dst), 'sha256': sha(dst)}
        print(f'{sym}: {len(p["windows"])} windows')
    jdump(os.path.join(root, SD, 'inputs', 'DATA_MANIFEST_MINUTECHECK.json'),
          {'kind': 'MSD1 SD02 minute-check data (after the ranking; PROTOCOL.md §8.4)', 'vintage': VINTAGE, 'files': files})


def main():
    cmd, root = sys.argv[1], os.path.abspath(sys.argv[2])
    {'session': session, 'tails': tails, 'daily': daily, 'manifest': manifest, 'minute': minute}[cmd](root)


if __name__ == '__main__':
    main()
