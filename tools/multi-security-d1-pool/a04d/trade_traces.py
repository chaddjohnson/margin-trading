#!/usr/bin/env python3
# MSD1-A04D representative trade traces (brief §7: "representative profitable/unprofitable trade traces"). Reads ONLY
# A04D's analysis tables (analysis/paired-cb.csv, generated from sealed records) and the NON-OFFICIAL CPU diagnostic's
# reconciled exports (diagnostics/exports/trades/*.csv, diagnostics/traces/*.json; every replay reconciled bit-exactly to
# the official detail hash). Evaluates nothing, opens no door, reads no market data.
# Choice rule (fixed here, before reading any trace): among the 56 primary rows' exported pair (B = common:5,
# C = common:5+cd:3), the pool with the largest C − B nominal net (profitable), the smallest (unprofitable) and the
# changed pair nearest the median of the changed pairs (typical). Ties: the lower pool key.
#   python3 -I tools/multi-security-d1-pool/a04d/trade_traces.py <repo>
# Output: research/multi-security-d1-pool/assignment04d/analysis/{trade-traces.json, trade-traces.md}
import csv
import json
import os
import sys

repo = sys.argv[1]
A = os.path.join(repo, 'research/multi-security-d1-pool/assignment04d')
B_ARM, C_ARM = 'common:5', 'common:5+cd:3'

pairs = [r for r in csv.DictReader(open(os.path.join(A, 'analysis/paired-cb.csv'), encoding='utf8'))
         if r['role'] == 'primary' and r['arm'] == C_ARM and r['base'] == B_ARM and not r['error']]
if len(pairs) != 56:
    raise SystemExit(f'expected 56 primary pairs, got {len(pairs)}')
for r in pairs:
    r['_d'] = float(r['deltaNet'])
changed = sorted((r for r in pairs if r['_d'] != 0), key=lambda r: (r['_d'], r['pool']))
best = max(pairs, key=lambda r: (r['_d'], [-ord(c) for c in r['pool']]))
worst = min(pairs, key=lambda r: (r['_d'], r['pool']))
med = changed[(len(changed) - 1) // 2] if changed else None
picks = [('profitable (largest C − B)', best), ('unprofitable (smallest C − B)', worst)]
if med is not None and med['pool'] not in (best['pool'], worst['pool']):
    picks.append(('typical (the changed pair nearest the median)', med))


def fname(pool):
    return pool.replace('+', '_') + '_primary__common_5_vs_common_5_cd_3.csv'


def job(pool):
    return 'a04d-S1-' + pool.replace('+', '.') + '-D24.json'


def lots(path):
    rows = list(csv.DictReader(open(path, encoding='utf8')))
    by = {B_ARM: {}, C_ARM: {}}
    for x in rows:
        k = (x['book'], x['entry'], x['entryRaw'])
        by[x['arm']][k] = x
    return by


def r2(x):
    return round(float(x), 2)


out = []
for label, r in picks:
    by = lots(os.path.join(A, 'diagnostics/exports/trades', fname(r['pool'])))
    b, c = by[B_ARM], by[C_ARM]
    bonly = [b[k] for k in sorted(b) if k not in c]
    conly = [c[k] for k in sorted(c) if k not in b]
    changedLots = [(b[k], c[k]) for k in sorted(b) if k in c and (b[k]['exit'] != c[k]['exit'] or r2(b[k]['net']) != r2(c[k]['net']))]
    t = json.load(open(os.path.join(A, 'diagnostics/traces', job(r['pool'])), encoding='utf8'))
    arm = next(a for row in t['rows'] if row['row'] == r['row'] for a in row['arms'] if a['arm'] == C_ARM)
    if not arm.get('reconciled'):
        raise SystemExit(f"{r['row']} {C_ARM}: not reconciled")
    lot = lambda x: {'book': x['book'], 'entry': x['entry'], 'exit': x['exit'], 'reason': x['reason'], 'days': int(x['days']),
                     'net': r2(x['net']), 'mae': r2(x['mae'])}
    out.append({
        'label': label,
        'row': r['row'],
        'pool': r['pool'],
        'size': int(r['size']),
        'pair': {'B': B_ARM, 'C': C_ARM, 'netB': r2(r['netB']), 'netC': r2(r['netC']), 'deltaNet': r2(r['deltaNet']),
                 'markedDdDelta': r2(r['markedDdDelta']), 'interestDelta': r2(r['interestDelta']), 'costsDelta': r2(r['costsDelta']),
                 'avoidedLosingCooledNet': r2(r['avoidedLosingCooledNet']), 'forgoneWinningCooledNet': r2(r['forgoneWinningCooledNet']),
                 'redeployOtherNet': r2(r['redeployOtherNet']), 'displacedOtherNet': r2(r['displacedOtherNet']),
                 'residual': r2(r['residual']), 'refusals': int(r['refusals']), 'windows': int(r['windows'])},
        'cooldownRefusals': arm['cooldownRefusals'],
        'cooldownRefusalsBinding': arm['cooldownRefusalsBinding'],
        'bOnlyLots': [lot(x) for x in bonly],
        'cOnlyLots': [lot(x) for x in conly],
        'changedLots': [{'B': lot(x), 'C': lot(y)} for x, y in changedLots],
        'sums': {'bOnlyNet': r2(sum(float(x['net']) for x in bonly)), 'cOnlyNet': r2(sum(float(x['net']) for x in conly)),
                 'changedDelta': r2(sum(float(y['net']) - float(x['net']) for x, y in changedLots))},
        'source': {'export': f"diagnostics/exports/trades/{fname(r['pool'])}", 'trace': f"diagnostics/traces/{job(r['pool'])}"}
    })

res = {
    'kind': 'MSD1-A04D representative trade traces (from the reconciled NON-OFFICIAL CPU diagnostic; descriptive)',
    'rule': 'among the 56 primary rows: B = common:5, C = common:5+cd:3; largest C − B, smallest C − B, and the changed pair nearest the median; ties by pool key',
    'changedPairs': len(changed),
    'pairs': len(pairs),
    'traces': out
}
json.dump(res, open(os.path.join(A, 'analysis/trade-traces.json'), 'w', encoding='utf8'), indent=1, ensure_ascii=False)

f = lambda x: f'{x:,.0f}'
md = ['# MSD1-A04D representative trade traces (B = common:5 vs C = common:5+cd:3, primary rows)', '',
      'Generated by `tools/multi-security-d1-pool/a04d/trade_traces.py` from the analysis tables and the reconciled NON-OFFICIAL',
      'CPU diagnostic exports (every replay bit-identical to the official detail hash). Descriptive; a refused trade’s own',
      'virtual outcome is not an opportunity cost (its capital would have displaced other trades).', '',
      f"Pairs: {len(pairs)} primary rows; {len(changed)} changed by the cooldown.", '']
for t in out:
    p = t['pair']
    md += [f"## {t['label']}: {t['pool']} ({t['size']} books)", '',
           f"Net B {f(p['netB'])} → C {f(p['netC'])} (Δ {f(p['deltaNet'])}); Δ marked DD {f(p['markedDdDelta'])}; Δ interest {f(p['interestDelta'])}; "
           f"Δ costs {f(p['costsDelta'])}. Matched-lot attribution: avoided losing cooled-book lots {f(p['avoidedLosingCooledNet'])}, forgone winning "
           f"{f(p['forgoneWinningCooledNet'])}, redeployed to other books {f(p['redeployOtherNet'])}, displaced other-book lots {f(p['displacedOtherNet'])}, "
           f"residual {f(p['residual'])}. Cooldown refusals {p['refusals']} ({t['cooldownRefusalsBinding']} with a free slot: capital idle).", '',
           '| decision | book | slot | refused trade (virtual) entry → exit | reason | virtual net |', '|---|---|---|---|---|---|']
    for x in t['cooldownRefusals']:
        rt = x.get('refusedTrade') or {}
        md.append(f"| {x['decision']} | {x['book']} | {x['slot']} | {rt.get('entry', '—')} → {rt.get('exit', '—')} | {rt.get('reason', '—')} | "
                  f"{f(rt['vNet']) if 'vNet' in rt else '—'} |")
    md += ['', f"Lots only in B (refused or displaced under C): {len(t['bOnlyLots'])}, net {f(t['sums']['bOnlyNet'])}; lots only in C: "
           f"{len(t['cOnlyLots'])}, net {f(t['sums']['cOnlyNet'])}; same entry, different exit or net: {len(t['changedLots'])}, Δ {f(t['sums']['changedDelta'])}.", '',
           '| side | book | entry | exit | reason | days | net | MAE |', '|---|---|---|---|---|---|---|---|']
    for side, xs in (('B only', t['bOnlyLots']), ('C only', t['cOnlyLots'])):
        for x in xs:
            md.append(f"| {side} | {x['book']} | {x['entry']} | {x['exit']} | {x['reason']} | {x['days']} | {f(x['net'])} | {f(x['mae'])} |")
    for x in t['changedLots']:
        md.append(f"| changed B | {x['B']['book']} | {x['B']['entry']} | {x['B']['exit']} | {x['B']['reason']} | {x['B']['days']} | {f(x['B']['net'])} | {f(x['B']['mae'])} |")
        md.append(f"| changed C | {x['C']['book']} | {x['C']['entry']} | {x['C']['exit']} | {x['C']['reason']} | {x['C']['days']} | {f(x['C']['net'])} | {f(x['C']['mae'])} |")
    md += ['', f"Sources: `{t['source']['export']}`, `{t['source']['trace']}`.", '']
open(os.path.join(A, 'analysis/trade-traces.md'), 'w', encoding='utf8').write('\n'.join(md) + '\n')
print(json.dumps({'pairs': len(pairs), 'changed': len(changed), 'picks': [(t['label'], t['pool'], t['pair']['deltaNet']) for t in out]}))
