#!/usr/bin/env python3
"""MSD1 SD02 — daily tables for daily-only names (Alpaca SIP 1Day bars) and the daily-vs-minute overlap comparison
(PROTOCOL.md §4.2–§4.5). Standard library only; reads only files listed in inputs/DATA_MANIFEST.json.

Price basis: RAW daily OHLC (adjustment=raw). Splits: derived from the vendor's own split-only adjustment
(adjustment=split) — the step dates and ratios of raw_close / split_close — then applied as a CAUSAL forward factor
(prices × Π ratios with effective date in (first session, date]); no dividend or total-return adjustment.
Dollar turnover: (O + H + L + C)/4 × daily volume — a labelled PROXY (the daily bar's volume includes extended-hours
trades; it is not exact regular-session traded dollar volume).

  python3 -I -B tools/multi-security-d1-pool/sd02/daily.py build   <repoRoot> [SYM,...]
  python3 -I -B tools/multi-security-d1-pool/sd02/daily.py overlap <repoRoot>
"""
import csv, datetime, hashlib, json, os, sys
from fractions import Fraction

SD = 'research/multi-security-d1-pool/security-discovery02'
COLUMNS = ['date', 'open', 'high', 'low', 'close', 'split_factor', 'volume', 'dollar_volume', 'bars', 'scheduled_minutes',
           'zero_volume_bars', 'flat_bars', 'nonpositive_bars', 'distinct_closes', 'first_bar_offset_min', 'closing_print',
           'dv30', 'dv60', 'early_close']
SPLIT_STEP = 0.02  # a day-over-day change of raw/split above 2 % is a split step


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def log_access(root, rec):
    p = os.path.join(root, SD, 'results', 'data', 'access.jsonl')
    os.makedirs(os.path.dirname(p), exist_ok=True)
    rec = {'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'pid': os.getpid(), **rec}
    with open(p, 'a') as f:
        f.write(json.dumps(rec) + '\n')


def open_json(root, spec, what):
    path = os.path.join(root, spec['file'])
    if os.path.getsize(path) != spec['bytes'] or sha256(path) != spec['sha256']:
        raise SystemExit(f'{what}: {spec["file"]} differs from the manifest')
    log_access(root, {'kind': 'open-daily', 'what': what, 'file': spec['file'], 'bytes': spec['bytes'], 'sha256': spec['sha256'],
                      'classification': 'SD02 discovery (full-history raw-price discovery; read-only)'})
    return json.load(open(path))


def bar_date(t):
    # Alpaca daily bars are stamped at 00:00 New York time (04:00Z in EDT, 05:00Z in EST): the UTC date is the session date.
    if t[10:] not in ('T04:00:00Z', 'T05:00:00Z'):
        raise ValueError(f'unexpected daily bar timestamp {t}')
    return t[:10]


def nice_ratio(q):
    f = Fraction(q).limit_denominator(40)
    if abs(float(f) / q - 1) > 0.01:
        raise ValueError(f'split ratio {q} is not a simple fraction')
    return f


def detect_splits(raw, adj):
    """[(effective_date, ratio as Fraction, observed q)] from raw/split closes of the same sessions."""
    ra = {bar_date(b['t']): b['c'] for b in raw}
    sa = {bar_date(b['t']): b['c'] for b in adj}
    dates = sorted(set(ra) & set(sa))
    out = []
    prev = None
    for d in dates:
        ratio = ra[d] / sa[d]
        if prev is not None:
            q = prev[1] / ratio
            if abs(q - 1) > SPLIT_STEP:
                out.append((d, nice_ratio(q), q))
        prev = (d, ratio)
    return out, sorted(set(ra) ^ set(sa))


def calendar(root):
    c = json.load(open(os.path.join(root, SD, 'inputs', 'calendar.json')))
    return {s['date']: s['early'] for s in c['sessions']}


def build_one(root, sym, spec, end, cal):
    raw = open_json(root, spec['raw'], f'{sym} raw')
    adj = open_json(root, spec['split'], f'{sym} split-adjusted')
    rb = [b for b in raw['bars'] if bar_date(b['t']) <= end]
    ab = [b for b in adj['bars'] if bar_date(b['t']) <= end]
    if len(rb) != len(raw['bars']):
        raise SystemExit(f'{sym}: raw file holds bars after {end}')
    splits, mismatch = detect_splits(rb, ab)
    first = bar_date(rb[0]['t'])
    rows = []
    zero = nonpos = flat = 0
    for b in rb:
        d = bar_date(b['t'])
        k = 1
        for ed, r, _ in splits:
            if first < ed <= d:
                k *= r
        o, h, l, c, v = b['o'], b['h'], b['l'], b['c'], b['v']
        if v == 0:
            zero += 1
        if not (o > 0 and h > 0 and l > 0 and c > 0):
            nonpos += 1
        if o == h == l == c:
            flat += 1
        early = cal.get(d)
        rows.append({'date': d, 'open': o, 'high': h, 'low': l, 'close': c, 'split_factor': float(k), 'volume': v,
                     'dollar_volume': (o + h + l + c) / 4 * v, 'bars': '', 'scheduled_minutes': 210 if early else 390,
                     'zero_volume_bars': '', 'flat_bars': 1 if o == h == l == c else 0,
                     'nonpositive_bars': 0 if (o > 0 and h > 0 and l > 0 and c > 0) else 1, 'distinct_closes': '',
                     'first_bar_offset_min': '', 'closing_print': '', 'dv30': '', 'dv60': '', 'early_close': 1 if early else 0})
    os.makedirs(os.path.join(root, SD, 'cache', 'daily'), exist_ok=True)
    with open(os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, COLUMNS, lineterminator='\n')
        w.writeheader()
        for r in rows:
            w.writerow({k: (repr(v) if isinstance(v, float) else v) for k, v in r.items()})
    present = [r['date'] for r in rows]
    expected = [d for d in sorted(cal) if first <= d <= end]
    pset, eset = set(present), set(expected)
    facts = {
        'symbol': sym, 'source': 'DAILY-ALPACA', 'feed': 'sip', 'request': {k: spec['raw'][k] for k in ('start', 'end')},
        'retrievedAt': raw.get('retrievedAt'), 'sessions': len(rows), 'firstSession': first, 'lastSession': present[-1],
        'expectedSessions': len(expected), 'missingSessions': [d for d in expected if d not in pset],
        'sessionsOnClosedDays': [d for d in present if d not in eset], 'zeroVolumeSessions': zero, 'nonPositiveBars': nonpos,
        'flatSessions': flat,
        'splitsApplied': [{'effectiveDate': d, 'ratio': float(r), 'ratioText': str(r), 'observed': q} for d, r, q in splits],
        'rawVsSplitDateMismatch': mismatch,
        'intraday': 'n/a (daily granularity: no minute coverage, stale-minute, first-bar or closing-print checks)',
    }
    os.makedirs(os.path.join(root, SD, 'results', 'data', 'extract'), exist_ok=True)
    with open(os.path.join(root, SD, 'results', 'data', 'extract', f'{sym}.json'), 'w') as f:
        json.dump(facts, f, indent=1)
        f.write('\n')
    return facts


def build(root, only=None):
    man = json.load(open(os.path.join(root, SD, 'inputs', 'DATA_MANIFEST.json')))
    end = man['snapshot']['latestCompletedSession']
    cal = calendar(root)
    for sym, spec in sorted(man['daily'].items()):
        if only and sym not in only:
            continue
        f = build_one(root, sym, spec, end, cal)
        print(f"{sym}: {f['sessions']} sessions {f['firstSession']} → {f['lastSession']}, splits "
              f"{[(s['effectiveDate'], s['ratioText']) for s in f['splitsApplied']]}")


def quantile(v, p):
    v = sorted(v)
    if not v:
        return None
    q = (len(v) - 1) * p
    lo, hi = int(q), min(int(q) + 1, len(v) - 1)
    return v[lo] + (v[hi] - v[lo]) * (q - lo)


def overlap(root):
    """Alpaca daily (raw) vs the minute-derived daily table of the same local names, all common sessions."""
    man = json.load(open(os.path.join(root, SD, 'inputs', 'DATA_MANIFEST.json')))
    end = man['snapshot']['latestCompletedSession']
    ledger = json.load(open(os.path.join(root, 'config', 'market-events', 'splits.json')))['splits']
    tsla = json.load(open(os.path.join(root, 'research', 'tsla-d1-growth', 'data', 'TSLA-splits.json')))['splits']
    out, all_o, all_c, all_h, all_l, ratios = {}, [], [], [], [], {}
    for sym, spec in sorted(man['overlap'].items()):
        raw = open_json(root, spec['raw'], f'{sym} raw (overlap)')
        adj = open_json(root, spec['split'], f'{sym} split-adjusted (overlap)')
        rb = [b for b in raw['bars'] if bar_date(b['t']) <= end]
        ab = [b for b in adj['bars'] if bar_date(b['t']) <= end]
        splits, _ = detect_splits(rb, ab)
        m = {}
        with open(os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv'), newline='') as f:
            for r in csv.DictReader(f):
                m[r['date']] = r
        do, dc, dh, dl, vr, tr = [], [], [], [], [], []
        only_d = only_m = 0
        dd = {bar_date(b['t']): b for b in rb}
        for d in sorted(set(dd) | set(m)):
            if d not in m:
                only_d += 1
                continue
            if d not in dd:
                only_m += 1
                continue
            b, r = dd[d], m[d]
            mo, mh, ml, mc = float(r['open']), float(r['high']), float(r['low']), float(r['close'])
            do.append(abs(b['o'] / mo - 1))
            dc.append(abs(b['c'] / mc - 1))
            dh.append(abs(b['h'] / mh - 1))
            dl.append(abs(b['l'] / ml - 1))
            if float(r['volume']) > 0:
                vr.append(b['v'] / float(r['volume']))
            if float(r['dollar_volume']) > 0:
                tr.append(((b['o'] + b['h'] + b['l'] + b['c']) / 4 * b['v']) / float(r['dollar_volume']))
        led = [(x['effectiveDate'], x['ratio']) for x in (tsla if sym == 'TSLA' else ledger)
               if x['symbol'] == sym and x['effectiveDate'] <= end]
        det = [(d, float(r)) for d, r, _ in splits]
        out[sym] = {
            'common_sessions': len(do), 'only_daily': only_d, 'only_minute': only_m,
            'open_absrel_median_bps': quantile(do, 0.5) * 1e4, 'open_absrel_p99_bps': quantile(do, 0.99) * 1e4,
            'close_absrel_median_bps': quantile(dc, 0.5) * 1e4, 'close_absrel_p99_bps': quantile(dc, 0.99) * 1e4,
            'high_absrel_median_bps': quantile(dh, 0.5) * 1e4, 'low_absrel_median_bps': quantile(dl, 0.5) * 1e4,
            'close_exact_share': sum(1 for x in dc if x < 1e-9) / len(dc), 'open_exact_share': sum(1 for x in do if x < 1e-9) / len(do),
            'volume_ratio_median': quantile(vr, 0.5), 'turnover_proxy_ratio_median': quantile(tr, 0.5),
            'turnover_proxy_ratio_p10': quantile(tr, 0.1), 'turnover_proxy_ratio_p90': quantile(tr, 0.9),
            'splits_vendor': det, 'splits_ledger': led, 'splits_equal': sorted(det) == sorted(led),
        }
        all_o += do
        all_c += dc
        all_h += dh
        all_l += dl
        ratios[sym] = quantile(tr, 0.5)
    pooled = {
        'open_absrel_median_bps': quantile(all_o, 0.5) * 1e4, 'open_absrel_p99_bps': quantile(all_o, 0.99) * 1e4,
        'close_absrel_median_bps': quantile(all_c, 0.5) * 1e4, 'close_absrel_p99_bps': quantile(all_c, 0.99) * 1e4,
        'high_absrel_median_bps': quantile(all_h, 0.5) * 1e4, 'low_absrel_median_bps': quantile(all_l, 0.5) * 1e4,
        'sessions': len(all_c), 'turnover_proxy_ratio_median_of_symbols': quantile(list(ratios.values()), 0.5),
        'all_splits_equal': all(v['splits_equal'] for v in out.values()),
    }
    rule = man.get('comparabilityRule') or {}
    pooled['comparable'] = (pooled['close_absrel_median_bps'] <= 5 and pooled['close_absrel_p99_bps'] <= 50
                            and pooled['open_absrel_median_bps'] <= 5 and pooled['open_absrel_p99_bps'] <= 50
                            and pooled['all_splits_equal'])
    pooled['turnover_scale'] = max(1.0, pooled['turnover_proxy_ratio_median_of_symbols'])
    res = {'rule': 'PROTOCOL.md §4.5: comparable iff pooled median |Δclose| ≤ 5 bps, p99 ≤ 50 bps, median |Δopen| ≤ 5 bps, '
                   'p99 ≤ 50 bps and vendor-derived splits = ledger for every sample name; turnover scale = max(1, median '
                   'of the per-symbol median proxy/exact ratios)', 'perSymbol': out, 'pooled': pooled, 'manifestRule': rule}
    p = os.path.join(root, SD, 'results', 'data', 'overlap-daily-vs-minute.json')
    with open(p, 'w') as f:
        json.dump(res, f, indent=1)
        f.write('\n')
    print(json.dumps(pooled, indent=1))


def main():
    cmd, root = sys.argv[1], os.path.abspath(sys.argv[2])
    if cmd == 'build':
        build(root, set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None)
    elif cmd == 'overlap':
        overlap(root)
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
