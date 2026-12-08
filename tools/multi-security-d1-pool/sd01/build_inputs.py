#!/usr/bin/env python3
"""MSD1 SD01 — metadata-only inputs: the door manifest (inputs/DOORS.json) and the local inventory
(results/inventory/inventory.{json,csv}).

METADATA ONLY. This script never opens a price/volume row of any market-data file. It reads:
  - directory listings and file sizes under data/ (os.listdir / os.stat);
  - existing, audited door-pin registries (JSON metadata written by earlier studies):
      research/growth-etf-screening/results/doors/DOORS.json            (61 ETFs, D24 pins)
      data/vintages/study9-train-2024/projection.json                    (the same 61, physical projection files)
      research/multi-security-d1-pool/data/DOOR_PINS.json                (A01: DE, DIS, ITB, GDX, IYT, VGT; COPX ignored)
      research/tsla-d1-growth/data/DOOR_PINS.json                        (TSLA)
      git show <branch>:research/msft-d1-growth/data/DOOR_PINS.json      (MSFT)
      git show <branch>:research/qqq-multi-hour-feasibility/data/DOOR_PINS.json (QQQ)
  - descriptive classification metadata (name / structure / asset class):
      research/growth-etf-screening/UNIVERSE_MANIFEST.json (descriptive fields only), research/multi-security-d1-pool/DATA_AUDIT.json
      (exposure field only), data/stooq/manifest.json (symbol, adjustment note, source only);
  - the split ledgers config/market-events/splits.json and research/tsla-d1-growth/data/TSLA-splits.json, FILTERED to
    effective dates <= 2024-12-31 before anything is stored or printed.
COPX: its existence is recorded from the directory listing alone; no COPX file or COPX pin is opened or copied.

Usage: python3 -I tools/multi-security-d1-pool/sd01/build_inputs.py <repo-root>
"""
import hashlib, json, os, subprocess, sys

DEV_END = '2024-12-31'
SD = 'research/multi-security-d1-pool/security-discovery01'
COPX = 'COPX'


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def git(root, *args):
    return subprocess.run(['git', '-C', root, *args], check=True, capture_output=True, text=True).stdout


def main(root):
    os.chdir(root)
    out_inputs = os.path.join(SD, 'inputs')
    out_inv = os.path.join(SD, 'results', 'inventory')
    os.makedirs(out_inputs, exist_ok=True)
    os.makedirs(out_inv, exist_ok=True)

    # ---- the split ledgers, filtered to the development window before use ----
    splits_cfg = json.load(open('config/market-events/splits.json'))
    tsla_splits = json.load(open('research/tsla-d1-growth/data/TSLA-splits.json'))
    dev_splits = {}
    for s in splits_cfg['splits'] + tsla_splits['splits']:
        if s['effectiveDate'] <= DEV_END:
            dev_splits.setdefault(s['symbol'], []).append({'effectiveDate': s['effectiveDate'], 'ratio': s['ratio']})
    for v in dev_splits.values():
        v.sort(key=lambda x: x['effectiveDate'])

    # ---- door pins ----
    doors = {}
    src_etf = 'research/growth-etf-screening/results/doors/DOORS.json'
    src_proj = 'data/vintages/study9-train-2024/projection.json'
    etf = json.load(open(src_etf))
    proj = json.load(open(src_proj))['files']
    for sym, v in sorted(etf['symbols'].items()):
        d24 = v['doors']['D24']
        p = proj[sym]
        if (p['bytes'], p['sha256']) != (d24['bytes'], d24['sha256']):
            raise SystemExit(f'{sym}: projection and DOORS.json D24 pins differ')
        doors[sym] = {
            'symbol': sym,
            'doorFile': f'data/vintages/study9-train-2024/{sym}/data.csv',
            'bytes': d24['bytes'], 'sha256': d24['sha256'], 'lastRowUtc': d24['lastRowUtc'],
            'canonicalFile': f'data/{sym}/data.csv',
            'pinSources': [
                {'file': src_etf, 'sha256': sha256_file(src_etf), 'door': 'D24'},
                {'file': src_proj, 'sha256': sha256_file(src_proj), 'note': 'physical training projection (Study 9 S0, 2026-11-02)'},
            ],
        }
    src_a01 = 'research/multi-security-d1-pool/data/DOOR_PINS.json'
    a01 = json.load(open(src_a01))['symbols']
    for sym, v in sorted(a01.items()):
        if sym == COPX:
            continue  # COPX: metadata-only exclusion, its pin is not used
        d24 = v['doors']['D24']
        src = {'file': src_a01, 'sha256': sha256_file(src_a01), 'door': 'D24'}
        if sym in doors:
            if (doors[sym]['bytes'], doors[sym]['sha256']) != (d24['bytes'], d24['sha256']):
                raise SystemExit(f'{sym}: A01 D24 pin differs from DOORS.json')
            doors[sym]['pinSources'].append(src)
            continue
        doors[sym] = {
            'symbol': sym, 'doorFile': f'research/multi-security-d1-pool/cache/doors/{sym}-D24.csv',
            'bytes': d24['bytes'], 'sha256': d24['sha256'], 'lastRowUtc': d24['lastRowUtc'],
            'canonicalFile': f'data/{sym}/data.csv', 'pinSources': [src],
        }
    src_tsla = 'research/tsla-d1-growth/data/DOOR_PINS.json'
    t = json.load(open(src_tsla))['doors']['D24']
    doors['TSLA'] = {
        'symbol': 'TSLA', 'doorFile': 'research/tsla-d1-growth/cache/doors/TSLA-D24.csv',
        'bytes': t['bytes'], 'sha256': t['sha256'], 'lastRowUtc': t['lastRowUtc'], 'canonicalFile': 'data/TSLA/data.csv',
        'pinSources': [{'file': src_tsla, 'sha256': sha256_file(src_tsla), 'door': 'D24'}],
    }
    for sym, study in (('MSFT', 'msft-d1-growth'), ('QQQ', 'qqq-multi-hour-feasibility')):
        ref = f'research/{study}'
        commit = git(root, 'rev-parse', ref).strip()
        text = git(root, 'show', f'{commit}:research/{study}/data/DOOR_PINS.json')
        d24 = json.loads(text)['doors']['D24']
        doors[sym] = {
            'symbol': sym, 'doorFile': f'research/{study}/cache/doors/{sym}-D24.csv',
            'bytes': d24['bytes'], 'sha256': d24['sha256'], 'lastRowUtc': d24['lastRowUtc'],
            'canonicalFile': f'data/{sym}/data.csv',
            'pinSources': [{'file': f'research/{study}/data/DOOR_PINS.json', 'gitCommit': commit,
                            'sha256': hashlib.sha256(text.encode()).hexdigest(), 'door': 'D24'}],
        }
    for sym, d in doors.items():
        d['devSplits'] = dev_splits.get(sym, [])
        d['splitLedger'] = 'research/tsla-d1-growth/data/TSLA-splits.json' if sym == 'TSLA' else 'config/market-events/splits.json'
    door_manifest = {
        'kind': 'MSD1 SD01 door manifest (physically bounded D24 files; development 2016-01-04 -> 2024-12-31)',
        'devEnd': DEV_END,
        'rule': 'every door file is read whole and only after its size equals `bytes` and its sha256 equals `sha256`; '
                'its lineage is the first `bytes` bytes of `canonicalFile` (sha256Prefix, nothing after them is read); '
                'loaded with loadCsvMinuteBacktestData(maxBytes = bytes)',
        'splitLedgers': {
            'config/market-events/splits.json': sha256_file('config/market-events/splits.json'),
            'research/tsla-d1-growth/data/TSLA-splits.json': sha256_file('research/tsla-d1-growth/data/TSLA-splits.json'),
            'filter': f'effectiveDate <= {DEV_END} (later entries are never stored, printed or applied)',
        },
        'doors': dict(sorted(doors.items())),
    }
    json.dump(door_manifest, open(os.path.join(out_inputs, 'DOORS.json'), 'w'), indent=1)

    # ---- the inventory (every local symbol; metadata only) ----
    um = json.load(open('research/growth-etf-screening/UNIVERSE_MANIFEST.json'))
    desc = {r['symbol']: {k: r.get(k) for k in ('name', 'structure', 'structureNote', 'assetClass', 'cluster')} for r in um['rows']}
    a01audit = {r['symbol']: r.get('exposure') for r in json.load(open('research/multi-security-d1-pool/DATA_AUDIT.json'))['symbols']}
    stooq = json.load(open('data/stooq/manifest.json'))['entries']
    alpaca_src = 'Alpaca Markets Data API v2 bars, 1-minute, SIP (consolidated US tape), adjustment=raw, extended hours in file'
    manual = {
        'DE': ('Deere & Company', 'single stock (common)', 'equity'),
        'DIS': ('The Walt Disney Company', 'single stock (common)', 'equity'),
        'MSFT': ('Microsoft Corporation', 'single stock (common)', 'equity'),
        'TSLA': ('Tesla, Inc.', 'single stock (common)', 'equity'),
        'QQQ': ('Invesco QQQ Trust, Series 1 (Nasdaq-100)', 'index equity ETF (unit investment trust)', 'equity'),
        'ITB': ('iShares U.S. Home Construction ETF', 'index equity ETF', 'equity'),
    }
    rows = []
    canon_dirs = sorted(d for d in os.listdir('data') if os.path.isdir(os.path.join('data', d))
                        and d not in ('archive', 'stooq', 'trailing-buy-entry', 'vintages'))
    for sym in canon_dirs:
        files = sorted(os.listdir(os.path.join('data', sym)))
        r = {'symbol': sym, 'location': f'data/{sym}/', 'files': files,
             'bytes': sum(os.path.getsize(os.path.join('data', sym, f)) for f in files),
             'source': alpaca_src, 'frequency': '1-minute', 'currency': 'USD',
             'venue': 'US-listed (consolidated SIP tape; primary listing venue not recorded locally)',
             'adjustmentBasis': 'raw prices; forward split adjustment from the split ledger (first-session share units); '
                                'price-only (cash dividends/distributions not credited)'}
        if sym == COPX:
            r.update({'assetType': 'equity ETF (copper miners; per earlier study metadata)', 'status': 'EXCLUDED',
                      'reason': 'owner decision (A04C brief §0; SD01 brief §0): COPX excluded from all candidate analysis; '
                                'metadata only, no file opened', 'door': None})
        elif sym == 'BTCUSDT':
            r.update({'assetType': 'crypto (spot pair BTC/USDT)', 'source': 'local crypto export (not Alpaca SIP)',
                      'currency': 'USDT', 'status': 'EXCLUDED',
                      'reason': 'non-equity / non-ETF instrument and incompatible currency/venue (brief §2); not opened',
                      'door': None, 'adjustmentBasis': 'n/a'})
        elif sym in doors:
            d = desc.get(sym, {})
            name, structure, ac = manual.get(sym, (d.get('name'), d.get('structure'), d.get('assetClass')))
            r.update({'name': name, 'assetType': structure, 'assetClass': ac, 'structureNote': d.get('structureNote'),
                      'cluster': d.get('cluster'), 'exposureA01': a01audit.get(sym),
                      'status': 'ANALYZE', 'reason': 'audited physically bounded D24 door available',
                      'door': doors[sym]['doorFile'], 'devSplits': dev_splits.get(sym, [])})
        elif sym in ('GDXJ', 'OIH', 'XLRE'):
            d = desc.get(sym, {})
            r.update({'name': d.get('name'), 'assetType': d.get('structure'), 'assetClass': d.get('assetClass'),
                      'structureNote': d.get('structureNote'), 'status': 'BLOCKED',
                      'reason': 'no audited byte-prefix pin / bounded view through 2024-12-31 exists; establishing one would '
                                'require reading the rows after the boundary (forbidden, brief §2); not opened. Earlier '
                                'metadata: ' + ('late start 2016-05-02' if sym != 'XLRE' else 'two 2016 sessions missing'),
                      'door': None})
        else:
            r.update({'status': 'PENDING', 'reason': 'unclassified', 'door': None})
        rows.append(r)
    # Stooq daily cache: symbols not otherwise available, and duplicates
    for sym, e in sorted(stooq.items()):
        rows.append({'symbol': sym, 'location': f'data/stooq/{{raw,processed}}/{sym}/', 'source': e.get('sourceDescription'),
                     'frequency': 'daily', 'currency': 'USD',
                     'adjustmentBasis': (e.get('adjustment') or '')[:300],
                     'status': 'DUPLICATE (alias of an analyzed canonical minute file)' if sym in doors else 'BLOCKED',
                     'reason': ('the canonical minute file is the primary source; the Stooq daily copy is an overlapping '
                                'vintage, not opened') if sym in doors else
                               ('daily Stooq bulk file extending past 2024-12-31 with no audited byte-prefix pin (a bounded '
                                'view would require reading later rows) and back-adjusted for splits and distributions with '
                                'future-known factors (incompatible with the causal comparable basis); not opened; SD02 '
                                'candidate for a bounded re-acquisition'),
                     'door': None})
    # other project-owned historical locations (aliases / older vintages / derived copies; not opened)
    others = [
        ('data/vintages/pre-study9-2026-11-02/', 'whole-file copies of 64 canonical files as of 2026-11-02 (pre-refresh vintage)'),
        ('data/vintages/study9-train-2024/', 'physical training projections (USED as the 61 ETF doors)'),
        ('data/vintages/study9-refresh-2026-11-02/, data-update-2026-11-27/, study9b-leakage-test/', 'append logs / quarantine / empty'),
        ('data/archive/legacy-research-inputs/', 'older minute exports of IWM, IWN, KRE, VGT, VOOG, XBI, XLE (2016-2025 files; overlapping vintages of canonical files)'),
        ('data/trailing-buy-entry/', 'VGT daily 2005-2026 and test fixtures (alias of VGT; extends past 2024)'),
        ('research/*/cache/independent/yahoo-*', 'independent Yahoo daily checks (pre-2016 and/or through 2024) of DE, DIS, GDX, IYT, ITB, COPX, MSFT, TSLA: cross-check copies, not primary'),
        ('research/multi-security-d1-pool/cache/doors/', 'A01 D19-D24 door files (DE, DIS, ITB D24 USED; COPX door files never opened)'),
        ('research/msft-d1-growth/cache/doors/, research/tsla-d1-growth/cache/doors/, research/qqq-multi-hour-feasibility/cache/doors/',
         'study doors (D24 USED; FULL files never opened)'),
    ]
    inv = {
        'kind': 'MSD1 SD01 local security inventory (metadata only)',
        'scope': 'repository data/ (canonical, vintages, archive, stooq, trailing-buy-entry) and documented study door caches; '
                 'no recursive scan of unrelated home directories',
        'counts': {},
        'symbols': rows,
        'otherLocations': [{'path': p, 'content': c} for p, c in others],
    }
    from collections import Counter
    inv['counts'] = dict(Counter(r['status'] for r in rows))
    json.dump(inv, open(os.path.join(out_inv, 'inventory.json'), 'w'), indent=1)
    cols = ['symbol', 'status', 'assetType', 'assetClass', 'name', 'frequency', 'currency', 'source', 'location', 'door', 'reason']
    with open(os.path.join(out_inv, 'inventory.csv'), 'w') as f:
        import csv
        w = csv.writer(f)
        w.writerow(cols)
        for r in rows:
            w.writerow([r.get(c) if not isinstance(r.get(c), list) else ';'.join(map(str, r.get(c))) for c in cols])
    print(json.dumps(inv['counts']), len(doors), 'doors')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
