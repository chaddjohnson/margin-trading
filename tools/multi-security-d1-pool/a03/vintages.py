#!/usr/bin/env python3
"""MSD1-A03 §0.4: build the vintage-registry entries of COPX, DE, DIS, ITB and IYT from ALREADY RECORDED metadata.

No price row is parsed, exported or inspected and nothing is downloaded or rewritten. Sources (both written when the files
were imported on 2026-12-02, before any validation-window access existed):
  - research/multi-security-d1-pool/DATA_AUDIT.json `canonical` (bytes, rows, sha256, lastRowUtc) and
    `validationReadiness` (timestamps only);
  - data/<SYM>/dataset-report.json (`npm run datasets -- verify`): `after` (bytes, rows, sha256, lastTimestamp) and
    `scan.audit` (first/last date, expected sessions, sessions with regular bars, missing sessions).
The two records must agree. The current canonical file must equal them (size, and the sha256 of its bytes: hash only).
latestCompleteSession is DERIVED from the recorded facts with the definition of src/lib/canonicalPrefix.ts tailStatus:
the last recorded date has regular-session bars (the audit lists no missing session through it) and the recorded last
row is at or after that date's 16:00 New York close (the date is not an early-close day).
  python3 -I tools/multi-security-d1-pool/a03/vintages.py <repo root> <registry in> <registry out> <evidence json>
"""
import hashlib, json, os, sys
from datetime import datetime
from zoneinfo import ZoneInfo

root, reg_in, reg_out, evidence = sys.argv[1:5]
SYMS = ['COPX', 'DE', 'DIS', 'ITB', 'IYT']
audit = json.load(open(os.path.join(root, 'research/multi-security-d1-pool/DATA_AUDIT.json')))
bysym = {s['symbol']: s for s in audit['symbols']}
# the project's NYSE early-close dates (src/lib/calendar.ts nyseEarlyCloses; read as text, a 16:00 close otherwise)
cal_src = open(os.path.join(root, 'src/lib/calendar.ts')).read()
early_block = cal_src[cal_src.index('nyseEarlyCloses'):cal_src.index(']', cal_src.index('nyseEarlyCloses'))]
EARLY = set(x.strip().strip("',") for x in early_block.split('\n') if x.strip().startswith("'"))
reg = json.load(open(reg_in))
out = {'kind': 'MSD1-A03 vintage registration from recorded metadata (hash-only verification)', 'symbols': {}}
ny = ZoneInfo('America/New_York')


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 22), b''):
            h.update(b)
    return h.hexdigest()


for s in SYMS:
    if s in reg['symbols']:
        raise SystemExit(f'{s} is already registered: refusing to add another vintage')
    a = bysym[s]['canonical']
    rep = json.load(open(os.path.join(root, f'data/{s}/dataset-report.json')))
    after, au = rep['after'], rep['scan']['audit']
    agree = (a['bytes'] == after['bytes'] and a['rows'] == after['rows'] and a['sha256'] == after['sha256']
             and a['lastRowUtc'] == after['lastTimestamp'] and rep['status'] == 'verified')
    f = os.path.join(root, f'data/{s}/data.csv')
    size, sha = os.path.getsize(f), sha_file(f)
    current = size == a['bytes'] and sha == a['sha256']
    last = datetime.fromisoformat(a['lastRowUtc'].replace('Z', '+00:00'))
    last_date = au['lastDate']
    sessions_ok = au['missingSessions'] == [] and au['sessionsWithRegularBars'] == au['expectedSessions']
    close = datetime.fromisoformat(f'{last_date}T16:00:00').replace(tzinfo=ny)
    early = last_date in EARLY
    complete = sessions_ok and last >= close and last.astimezone(ny).date().isoformat() == last_date and not early
    ok = agree and current and complete
    out['symbols'][s] = {'recorded': {'bytes': a['bytes'], 'rows': a['rows'], 'sha256': a['sha256'], 'lastRowUtc': a['lastRowUtc'],
                                      'auditLastDate': last_date, 'expectedSessions': au['expectedSessions'],
                                      'sessionsWithRegularBars': au['sessionsWithRegularBars'], 'missingSessions': au['missingSessions']},
                         'recordsAgree': agree, 'currentFile': {'bytes': size, 'sha256': sha, 'equal': current},
                         'closeUtc': close.astimezone(ZoneInfo('UTC')).isoformat().replace('+00:00', 'Z'),
                         'latestCompleteSession': last_date if complete else None, 'ok': ok}
    if not ok:
        raise SystemExit(f'{s}: cannot register from recorded metadata: {json.dumps(out["symbols"][s])}')
    reg['symbols'][s] = [{
        'bytes': a['bytes'], 'rows': a['rows'], 'sha256': a['sha256'], 'lastRowUtc': a['lastRowUtc'].replace('.000Z', 'Z'),
        'latestCompleteSession': last_date,
        'recorded': (f'the 2026-12-02 import for research/multi-security-d1-pool (scripts/download.sh, npm run datasets -- '
                     f'import / verify: data/{s}/dataset-report.json; DATA_AUDIT.json canonical record); registered '
                     f'2026-12-05 from those recorded facts (MSD1 assignment 03 §0.4: latestCompleteSession derived from the '
                     f'recorded last row ≥ the {last_date} close and no missing session; no row parsed), verified as the '
                     f'whole current file by size and sha256')
    }]

with open(reg_out, 'w') as fh:
    fh.write(json.dumps(reg, indent=1, ensure_ascii=False) + '\n')
out['ok'] = all(v['ok'] for v in out['symbols'].values())
os.makedirs(os.path.dirname(evidence), exist_ok=True)
with open(evidence, 'w') as fh:
    fh.write(json.dumps(out, indent=1) + '\n')
print(json.dumps({k: v['latestCompleteSession'] for k, v in out['symbols'].items()}), 'ok' if out['ok'] else 'FAIL')
