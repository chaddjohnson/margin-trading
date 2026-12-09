#!/usr/bin/env python3
"""MSD1 SD02 — Alpaca Market Data v2 bars client (the repository's existing, authorized provider; SIP feed).

Credentials are read only from the environment (ALPACA_API_KEY, ALPACA_SECRET_KEY; the established workflow sources the
git-ignored .env inside the command: `set -a; . ./.env; set +a`). They are never printed, logged or written. Every request
is logged (endpoint, symbol, parameters, HTTP status, bars, page) to a JSONL request log WITHOUT headers.

Bounded: at most MAX_RETRIES retries per request with exponential backoff; a pacing interval between requests; HTTP 401
(missing credentials), 403 (recent SIP data / entitlement) and 422 (bad request) are never retried.

  python3 -I -B tools/multi-security-d1-pool/sd02/alpaca.py daily <SYM> <start> <end> <adjustment> <out.json> <log.jsonl>
  python3 -I -B tools/multi-security-d1-pool/sd02/alpaca.py minute <SYM> <startISO> <endISO> <out.json> <log.jsonl>
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

BASE = 'https://data.alpaca.markets/v2/stocks/{sym}/bars'
MAX_RETRIES = 4
PACE_S = 0.35  # ≤ ~170 requests per minute (the free data plan allows 200)
_last = [0.0]


def _headers():
    key, sec = os.environ.get('ALPACA_API_KEY'), os.environ.get('ALPACA_SECRET_KEY')
    if not key or not sec:
        raise SystemExit('ALPACA_API_KEY / ALPACA_SECRET_KEY are not set (source the .env inside the command)')
    return {'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': sec, 'Accept': 'application/json',
            'User-Agent': 'research-data-client/1.0'}


def _get(url, log, meta):
    hdr = _headers()
    for attempt in range(MAX_RETRIES + 1):
        wait = PACE_S - (time.time() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.time()
        status, body, err = None, None, None
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=60) as r:
                status = r.status
                body = r.read()
        except urllib.error.HTTPError as e:
            status, err = e.code, e.read()[:300].decode('utf8', 'replace')
        except Exception as e:  # network error
            err = f'{type(e).__name__}: {e}'
        rec = {'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), **meta, 'attempt': attempt, 'status': status}
        if body is not None and status == 200:
            data = json.loads(body)
            rec['bars'] = len(data.get('bars') or [])
            rec['next'] = bool(data.get('next_page_token'))
            log.write(json.dumps(rec) + '\n')
            log.flush()
            return data
        rec['error'] = err
        log.write(json.dumps(rec) + '\n')
        log.flush()
        if status in (400, 401, 403, 404, 422):
            raise RuntimeError(f'HTTP {status} for {meta}: {err}')
        time.sleep(min(30, 2 ** attempt))
    raise RuntimeError(f'gave up after {MAX_RETRIES} retries: {meta}')


def bars(sym, timeframe, start, end, adjustment, log, feed='sip'):
    """All bars of [start, end] (Alpaca semantics) with pagination; returns (bars, pages)."""
    out, token, page = [], None, 0
    while True:
        params = {'timeframe': timeframe, 'start': start, 'end': end, 'feed': feed, 'adjustment': adjustment,
                  'limit': 10000, 'sort': 'asc'}
        if token:
            params['page_token'] = token
        url = BASE.format(sym=urllib.parse.quote(sym)) + '?' + urllib.parse.urlencode(params)
        meta = {'endpoint': 'v2/stocks/bars', 'symbol': sym, 'timeframe': timeframe, 'start': start, 'end': end,
                'feed': feed, 'adjustment': adjustment, 'page': page}
        data = _get(url, log, meta)
        out.extend(data.get('bars') or [])
        token = data.get('next_page_token')
        page += 1
        if not token:
            return out, page


def main():
    kind = sys.argv[1]
    if kind == 'daily':
        sym, start, end, adj, outp, logp = sys.argv[2:8]
        tf = '1Day'
    elif kind == 'minute':
        sym, start, end, outp, logp = sys.argv[2:7]
        adj, tf = 'raw', '1Min'
    else:
        raise SystemExit(__doc__)
    os.makedirs(os.path.dirname(os.path.abspath(outp)), exist_ok=True)
    with open(logp, 'a') as log:
        b, pages = bars(sym, tf, start, end, adj, log)
    rec = {'symbol': sym, 'timeframe': tf, 'feed': 'sip', 'adjustment': adj, 'requestStart': start, 'requestEnd': end,
           'retrievedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'pages': pages, 'bars': b}
    with open(outp, 'w') as f:
        json.dump(rec, f, separators=(',', ':'))
        f.write('\n')
    print(json.dumps({'symbol': sym, 'bars': len(b), 'pages': pages, 'first': b[0]['t'] if b else None,
                      'last': b[-1]['t'] if b else None}))


if __name__ == '__main__':
    main()
