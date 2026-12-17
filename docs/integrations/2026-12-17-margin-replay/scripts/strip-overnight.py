#!/usr/bin/env python3
"""margin-replay task (2026-12-17): a copy of a canonical minute file WITHOUT the rows outside 04:00–20:00 New York time
and the rows dated (New York) on a Saturday or Sunday: the overnight-session prints the SIP feed returns since the
2026-12-07 session. The stripped copy is for the invariance replay only (written to a scratch path, never published).
usage: strip-overnight.py <in data.csv> <out data.csv> [<keep prefix bytes>]   (prints the removed rows as JSON)
With <keep prefix bytes> the file's first bytes (a sealed canonical vintage) are copied unchanged and only later rows are
stripped: the research-window door verifies that byte prefix and refuses any other file (fail closed).
"""
import json
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

ny = ZoneInfo('America/New_York')
utc = ZoneInfo('UTC')
src, dst = sys.argv[1], sys.argv[2]
keep = int(sys.argv[3]) if len(sys.argv) > 3 else 0
removed: dict[str, int] = {}
kept = 0
with open(src, 'rb') as f, open(dst, 'xb') as g:
    prefix = f.read(keep)
    if keep and not prefix.endswith(b'\n'):
        sys.exit(f'the first {keep} bytes do not end at a row boundary')
    g.write(prefix)
    kept += prefix.count(b'\n')
    for line in f:
        if not line.strip():
            continue
        t = datetime.strptime(line[1:21].decode(), '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=utc).astimezone(ny)
        m = t.hour * 60 + t.minute
        if m < 240 or m >= 1200 or t.weekday() >= 5:
            d = t.date().isoformat()
            removed[d] = removed.get(d, 0) + 1
            continue
        g.write(line)
        kept += 1
print(json.dumps({'in': src, 'keptPrefixBytes': keep, 'kept': kept, 'removed': sum(removed.values()), 'byNewYorkDate': removed}))
