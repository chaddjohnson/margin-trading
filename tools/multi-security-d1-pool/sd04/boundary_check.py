#!/usr/bin/env python3
"""MSD1-SD04 data-boundary check of the door log (read-only; brief AM4 §4: no market data after 2024-12-31).

  python3 -I -B tools/multi-security-d1-pool/sd04/boundary_check.py <repo>

Every row of security-discovery04/results/doors.jsonl (each SD04 door opening: official jobs, reconciliation, replays,
pilots, timing) must name one of the development doors D19, D21, D23, D24 with exactly that door's last session
(2019-12-31, 2021-12-31, 2023-12-29, 2024-12-31), never a date after 2024-12-31, a non-empty pin and 1–5 symbols of the
SD04 universe. Prints the openings by door and purpose class; exit 0 only if every row passes.
"""
import collections, json, os, re, sys

if len(sys.argv) < 2:
    sys.exit(__doc__)
repo = os.path.realpath(sys.argv[1])
log = os.path.join(repo, 'research/multi-security-d1-pool/security-discovery04/results/doors.jsonl')
END = {'D19': '2019-12-31', 'D21': '2021-12-31', 'D23': '2023-12-29', 'D24': '2024-12-31'}
UNIVERSE = {'DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB'}
rows = [json.loads(l) for l in open(log, encoding='utf-8') if l.strip()]
bad = []
for i, r in enumerate(rows, 1):
    why = []
    if r.get('door') not in END:
        why.append(f'door {r.get("door")}')
    elif r.get('to') != END[r['door']]:
        why.append(f'to {r.get("to")} ≠ {END[r["door"]]}')
    if not isinstance(r.get('to'), str) or r['to'] > '2024-12-31':
        why.append('after 2024-12-31')
    if not r.get('pin'):
        why.append('no pin')
    syms = r.get('symbols') or []
    if not 1 <= len(syms) <= 5 or not set(syms) <= UNIVERSE:
        why.append(f'symbols {syms}')
    if why:
        bad.append((i, r.get('purpose'), why))


def klass(p):
    p = p or ''
    m = re.match(r'^(A|B|C) job sd04-(C\d\d)-', p)
    if m:
        return f'official round {m.group(1)} {m.group(2)}'
    return re.sub(r'\s*sd04-\S+', '', p).split(' (')[0].split(':')[0].strip() or '?'


by = collections.Counter((r.get('door'), klass(r.get('purpose'))) for r in rows)
for (d, k), n in sorted(by.items(), key=lambda x: (str(x[0][0]), x[0][1])):
    print(f'{d}  {n:>6}  {k}')
for i, p, why in bad:
    print(f'FAIL row {i}: {p}: {"; ".join(why)}')
latest = max((r.get('to') or '') for r in rows) if rows else None
print(f'boundary check: {len(rows) - len(bad)}/{len(rows)} door openings pass; latest last session {latest}')
sys.exit(0 if rows and not bad else 1)
