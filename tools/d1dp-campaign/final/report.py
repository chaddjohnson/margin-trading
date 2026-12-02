#!/usr/bin/env python3
# Assignment 4 report tables (written analysis + Markdown tables only; no visuals — CLAUDE.md reporting preference).
# Reads the assembled outputs (assemble.ts tables / episode), the sealed validation record and the catalog; writes
# Markdown into <out>. Pure formatting: no evaluation, no ranking (catalog order everywhere; counts are descriptive).
#   python3 -I tools/d1dp-campaign/final/report.py --final <dir> --validation <validation.json> --out <dir> [--label <text>]
import json, os, sys, collections

args = sys.argv[1:]
def opt(k, d=None): return args[args.index('--' + k) + 1] if '--' + k in args else d

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
FINAL = opt('final'); VAL = opt('validation'); OUT = opt('out'); LABEL = opt('label', '')
os.makedirs(OUT, exist_ok=True)
cat = json.load(open(os.path.join(REPO, 'research/d1-downside-protection-campaign/FROZEN_CATALOG.json')))
VONLY = '--validation-only' in args  # the validation-stage handoff: before any post-validation output exists
if VONLY:
    subjects = [{'order': f'M{i:03d}', 'kind': 'candidate', 'id': mm['id'], 'roles': '; '.join(mm['roles']), 'track': mm['origins'][0]['track'] if mm['origins'] else 'control'} for i, mm in enumerate(cat['members'])]
    joins, acc, rec, ep = [], None, None, None
else:
    subjects = json.load(open(os.path.join(FINAL, 'subjects.json')))
    joins = json.load(open(os.path.join(FINAL, 'ablation-joins.json')))
    acc = json.load(open(os.path.join(FINAL, 'accounting.json')))
    rec = json.load(open(os.path.join(FINAL, 'reconciliation.json'))) if os.path.exists(os.path.join(FINAL, 'reconciliation.json')) else None
    ep = json.load(open(os.path.join(FINAL, 'episode-lot45.json'))) if os.path.exists(os.path.join(FINAL, 'episode-lot45.json')) else None
val = json.load(open(VAL)) if VAL else None

def m(x, nd=0):
    if x is None: return '—'
    if isinstance(x, bool): return 'yes' if x else 'no'
    if isinstance(x, (int, float)):
        return f'{x:,.{nd}f}'.replace('-', '−') if nd or abs(x) >= 1 else f'{x:,.2f}'.replace('-', '−')
    return str(x)
def sh(i): return i[:12] + '…' if i and len(i) > 13 else i
def table(head, rows):
    out = ['| ' + ' | '.join(head) + ' |', '|' + '|'.join('---' if i < 2 else '---:' for i in range(len(head))) + '|']
    out += ['| ' + ' | '.join(str(c) for c in r) + ' |' for r in rows]
    return '\n'.join(out)

S = {s['order']: s for s in subjects}
members = [s for s in subjects if s['kind'] != 'ablation']
members.sort(key=lambda s: s['order'])
vrows = {r['id']: r for r in (val['rows'] if val else [])}

def named_roles(roles):
    keep = []
    for r in (roles or '').split('; '):
        if r.startswith('control') or r.startswith('C24 primary') or r.startswith('C24 role') or r.startswith('informed nominee') or r.startswith('fold primary') or r.startswith('fold T0 reference'):
            keep.append(r)
    return keep

named = [s for s in members if named_roles(s['roles'])]

# ---------------- validation (V1–V3) ----------------
if val:
    L = ['# Assignment 4 — the formal validation (once): V1–V3 for every frozen catalog member', '',
         f'{LABEL}', '',
         f"Record: `{os.path.relpath(VAL, REPO)}` (sealed). Door FULL 2016-01-04 → 2026-10-30 (Priority 3's verified byte prefix); "
         f"validation interval {val['slice'][0]} → {val['slice'][1]}, attribution from the {val['boundary']} close; {val.get('sessions', '—')} sessions after the boundary; "
         f"{len(val['rows'])} members in catalog order; requested {val['requested']:,} official GPU evaluations. Label: {val['label']}.", '',
         'V1 = validation P&L > 0; V2 = reset validation DD ≤ $35,000; V3 = whole-run DD (2016-01-04 → 2026-10-30) ≤ $35,000. Descriptive outcomes only: no re-ranking, re-selection, threshold, promotion or search.', '']
    cnt = collections.Counter((r['validation']['V1'], r['validation']['V2'], r['validation']['V3']) for r in val['rows'])
    L += ['## Counts', '', table(['V1', 'V2', 'V3', 'members'], [[m(k[0]), m(k[1]), m(k[2]), v] for k, v in sorted(cnt.items(), reverse=True)]), '']
    bytrack = collections.defaultdict(list)
    for r in val['rows']: bytrack[r['track']].append(r)
    L += ['## By track (descriptive; catalog membership, not a ranking)', '',
          table(['track', 'members', 'V1 pass', 'V2 pass', 'V3 pass', 'all three', 'median validation net', 'min / max validation net'],
                [[t, len(rs), sum(r['validation']['V1'] for r in rs), sum(r['validation']['V2'] for r in rs), sum(r['validation']['V3'] for r in rs),
                  sum(all(r['validation'].values()) for r in rs), m(sorted(r['sliceNet'] for r in rs)[len(rs) // 2]),
                  f"{m(min(r['sliceNet'] for r in rs))} / {m(max(r['sliceNet'] for r in rs))}"] for t, rs in sorted(bytrack.items())]), '']
    L += ['## Named subjects (controls, C24 primaries, role holders, informed nominees, fold primaries and references)', '',
          table(['order', 'identity', 'roles', 'validation net', 'reset val. DD', 'whole net', 'whole DD', 'V1', 'V2', 'V3', 'nbhd median val. net', 'nbhd p90 val. DD', 'D1 lots in val.', 'worst D1 marked loss (val.)', 'worst D1 realized (val.)'],
                [[s['order'], f"`{sh(s['id'])}`", '; '.join(named_roles(s['roles'])), m(v['sliceNet']), m(v['sliceDd']), m(v['wholeNet']), m(v['wholeDd']), m(v['validation']['V1']), m(v['validation']['V2']), m(v['validation']['V3']),
                  m(v['neighbourhood']['medianSliceNet']), m(v['neighbourhood']['p90SliceDd']), v['d1']['d1Lots'], m(v['d1']['worstD1PrincipalLossMarked']), m(v['d1']['worstD1Realized'])]
                 for s in named for v in [vrows.get(s['id'])] if v]), '']
    L += ['## Every member (catalog order)', '',
          table(['order', 'identity', 'track', 'validation net', 'reset val. DD', 'whole net', 'whole DD', 'V1', 'V2', 'V3'],
                [[s['order'], f"`{s['id']}`", s['track'], m(v['sliceNet']), m(v['sliceDd']), m(v['wholeNet']), m(v['wholeDd']), m(v['validation']['V1']), m(v['validation']['V2']), m(v['validation']['V3'])]
                 for s in members for v in [vrows.get(s['id'])] if v]), '']
    open(os.path.join(OUT, 'validation.md'), 'w').write('\n'.join(L) + '\n')

if VONLY:
    print(f'report (validation only): {OUT}')
    sys.exit(0)

# ---------------- final evaluation ----------------
W = [('dev', 'development'), ('val', 'validation'), ('post', 'post-validation'), ('full', 'all history')]
L = ['# Assignment 4 — continuous full-history evaluation of the frozen catalog (report-only)', '', f'{LABEL}', '',
     f"Executions {acc['executions']} ({acc['uniqueIdentities']} identities); declared member rows {acc['memberRows']}, ablation rows {acc['ablationRows']} "
     f"({acc['uniqueAblationIds']} unique ablation identities, {acc['ablationsEqualToMembers']} equal to a member); identity-variant checks "
     f"{sum(c['identical'] for c in acc['variantChecks'])}/{len(acc['variantChecks'])} identical; self-check failures {len(acc['failedSelfChecks'])}; accounting problems {len(acc['problems'])}.", '']
nfull = next(s for s in subjects if s['id'] == 'rc1-f1a8b57cb02455c3' and s['kind'] == 'control')
L += ['## Named subjects', '',
      'Change = marked-equity attribution of the window (period contribution); DD = conventional marked minute DD reset at the window start; '
      'D1 worst = the worst funded D1 lot (liquidation principal loss, lifetime) among D1 lots whose holding intersects the window; '
      'retention = all-history net ÷ N/original\'s on the same vintage. Mechanisms: `GDX:…|VGT:…` (A1 raw rate-of-decline, V = T1V volatility-normalized, A3 early deterioration, B restriction; `-` none).', '',
      table(['order', 'identity', 'roles', 'mechanisms', 'track verdict'] + [f'{n} net' for _, n in W] + [f'{n} DD' for _, n in W] + ['full D1 worst liq.', 'full worst realized D1', 'retention %', 'V1/V2/V3'],
            [[s['order'], f"`{sh(s['id'])}`", '; '.join(named_roles(s['roles'])), s['mechanisms'], (s['sequentialVerdict'] or '—').split(' (')[0].split(':')[0]] +
             [m(s.get(f'{k}Change')) for k, _ in W] + [m(s.get(f'{k}ResetDd')) for k, _ in W] +
             [m(s.get('fullD1WorstLossLiq')), m(s.get('fullD1WorstRealized')), m(s.get('fullRetentionVsNOriginal'), 1), '/'.join(m(s.get(v)) for v in ('V1', 'V2', 'V3'))]
             for s in named]), '']
bytrack = collections.defaultdict(list)
for s in members: bytrack[s['track']].append(s)
def med(xs):
    xs = sorted(x for x in xs if x is not None); return xs[len(xs) // 2] if xs else None
L += ['## Distributions by track (descriptive; no ranking or winner selection)', '',
      table(['track', 'members', 'median dev net', 'median val net', 'median post-val net', 'median full net', 'full net ≥ N/original', 'median full D1 worst liq.', 'full D1 worst < N/original\'s', 'all V1–V3'],
            [[t, len(rs), m(med([r['devChange'] for r in rs])), m(med([r['valChange'] for r in rs])), m(med([r['postChange'] for r in rs])), m(med([r['fullChange'] for r in rs])),
              sum(1 for r in rs if r['fullChange'] >= nfull['fullChange']), m(med([r['fullD1WorstLossLiq'] for r in rs])),
              sum(1 for r in rs if (r['fullD1WorstLossLiq'] or 0) < (nfull['fullD1WorstLossLiq'] or 0)), sum(1 for r in rs if r['V1'] and r['V2'] and r['V3'])] for t, rs in sorted(bytrack.items())]), '']
L += ['## Every member (catalog order; complete machine-readable table: `subjects.csv`)', '',
      table(['order', 'identity', 'track', 'mechanisms'] + [f'{n}' for _, n in W] + ['full DD', 'full D1 worst liq.', 'post-val D1 worst liq.', 'retention %'],
            [[s['order'], f"`{s['id']}`", s['track'], s['mechanisms']] + [m(s.get(f'{k}Change')) for k, _ in W] + [m(s['fullResetDd']), m(s['fullD1WorstLossLiq']), m(s.get('postD1WorstLossLiq')), m(s['fullRetentionVsNOriginal'], 1)] for s in members]), '']
open(os.path.join(OUT, 'final-evaluation.md'), 'w').write('\n'.join(L) + '\n')

# ---------------- ablations ----------------
L = ['# Assignment 4 — report-only ablations (FINAL_EVALUATION_PLAN.md §4): differences from the parent member', '', f'{LABEL}', '',
     'Each row: the parent member with one new mechanism OFF on one book (or all new mechanisms OFF = its T0-equivalent), every other parameter unchanged. Differences are ablation − parent (marked window change; all history worst D1 liquidation loss). Never ranked, selected or promoted.', '']
bywhich = collections.defaultdict(list)
for j in joins: bywhich[j['which']].append(j)
L += ['## Summary by ablation kind', '',
      table(['ablation', 'rows', 'identical to parent (whole run)', 'different entries (median)', 'median Δ full net', 'median Δ post-val net', 'median Δ full D1 worst liq.'],
            [[w, len(js), sum(j['identicalToParent'] for j in js), m(med([j['differentEntries'] for j in js])), m(med([(j['full'] or {}).get('change') for j in js])), m(med([(j['postValidation'] or {}).get('change') for j in js])), m(med([(j['full'] or {}).get('d1WorstLossLiq') for j in js]))] for w, js in sorted(bywhich.items())]), '']
L += ['## Named members: every ablation', '',
      table(['parent', 'ablation', 'identical', 'Δ dev', 'Δ val', 'Δ post-val', 'Δ full', 'Δ full D1 worst liq.', 'Δ episode'],
            [[f"`{sh(j['of'])}`", j['which'], m(j['identicalToParent'])] + [m((j[k] or {}).get('change')) for k in ('development', 'validation', 'postValidation', 'full')] + [m((j['full'] or {}).get('d1WorstLossLiq')), m((j['episode'] or {}).get('change'))]
             for s in named for j in joins if j['of'] == s['id']]), '']
open(os.path.join(OUT, 'ablations.md'), 'w').write('\n'.join(L) + '\n')

# ---------------- episode ----------------
if ep:
    ref = ep['reference']
    L = ['# Assignment 4 — the November 2026 D1·GDX lot-45 episode (report-only forensic comparison)', '', f'{LABEL}', '']
    if not ref:
        L += [f"**The reference lot was not identified:** {ep.get('note')}"]
    else:
        v = ref['verified']
        L += ['## The reference (recomputed from the continuous N/original run on the pinned vintage)', '',
              table(['field', 'committed', 'recomputed', 'equal'], [[k, m(v[k]['committed'], 5 if isinstance(v[k]['committed'], float) else 0) if not isinstance(v[k]['committed'], str) else v[k]['committed'], v[k]['computed'], m(v[k]['equal'])] for k in ('entryRaw', 'exitEt', 'exitRaw', 'reason', 'net', 'maePct')]), '',
              f"MAE ${m(v['mae']['canonical'], 2)} ({m(-v['mae']['pct'], 2)} % of ${m(ref['entry']['price'] and 100000)} principal) at {v['mae']['et']}; principal loss marked ${m(v['principalLossMarked'], 2)}, liquidation ${m(v['principalLossLiquidation'], 2)}, realized ${m(v['realizedLoss'], 2)}; interest ${m(v['interest'], 2)}, costs ${m(v['costs'], 2)}. "
              f"Setup: {v['setup']['kind']} #{v['setup']['setup']}, reference high ${v['setup']['referenceHigh']} (instant {v.get('referenceHighT')}), armed {v['setup']['armedEt']} at ${v['setup']['armedPrice']}; decision {v['virtualTrade']['decisionEt']}.", '']
        rows = ep['rows']
        def row(x):
            mm = x['money']; a = x['attribution']; cx = x.get('context') or {}
            fw = cx.get('fundedGdxLotsInWindow') or {}
            sd = cx.get('sameDeclineFundedBeforeWindow') or {}
            st = x['opportunity']['state'] + (' (ambiguous)' if x['opportunity']['ambiguous'] else '')
            if x['opportunity']['state'] == 'restriction-blocked': st += f" [{'; '.join(cx.get('restrictionKinds') or [])}]"
            return [x['order'], f"`{sh(x['id'])}`", st, (x['entry'] or {}).get('t') or '—', ((x['exit'] or {}).get('fill') or {}).get('t') or '—', (x['exit'] or {}).get('mechanism') or '—', m(mm['net'], 2), m(mm['maePct'], 2), m(mm['principalLossLiquidation'], 2), a['outcome'], a['cause'], (a['mechanism'] or {}).get('label', '—') if a['mechanism'] else '(ablation)',
                    f"{fw.get('n', '—')} / {m(fw.get('lifetimeNet'))}", m(cx.get('episodeGdxContribution')), f"{sd.get('n', '—')} / {m(sd.get('net'))}", m(x['consequences']['episodeNet']), m(x['difference']['vsNOriginal']['postValidation']['difference'] if x['difference']['vsNOriginal']['postValidation'] else None), m(x['difference']['vsNOriginal']['full']['difference'] if x['difference']['vsNOriginal']['full'] else None)]
        head = ['order', 'identity', 'opportunity', 'entry', 'exit', 'exit control', 'matched lot net', 'MAE %', 'liq. principal loss', 'outcome', 'cause', 'mechanism attribution', 'all funded GDX lots in window (n / Σ lifetime net)', 'window D1·GDX marked contribution', 'same-decline funded GDX lots before window (n / Σ net)', 'episode-window portfolio net', 'post-val Δ vs N', 'full Δ vs N']
        ids = {s['id'] for s in named}
        L += ['## Named subjects', '', table(head, [row(x) for x in rows if x['kind'] != 'ablation' and x['id'] in ids]), '']
        for k in ('members', 'ablations'):
            c = ep['counts'][k]
            L += [f'## Counts — {k} ({c["n"]} declared rows)', '', table(['class', 'rows'], [[f'outcome: {a}', b] for a, b in sorted(c['outcome'].items())] + [[f'state: {a}', b] for a, b in sorted(c['state'].items())] + [[f'cause: {a}', b] for a, b in sorted(c['cause'].items())] + [['ambiguous match', c['ambiguous']]] + [[f'mechanism: {a}', b] for a, b in sorted(c['mechanism'].items())]), '']
        mit = [x for x in rows if x['kind'] != 'ablation' and x['attribution']['outcome'] in ('avoided', 'reduced') and x['attribution']['mechanism'] and x['attribution']['mechanism']['necessary']]
        L += ['## Members where a new mechanism demonstrably changed the episode toward a smaller loss (matched ablation evidence)', '',
              'A row appears only if its outcome is avoided or reduced AND its frozen matched ablations show the change is caused by its new mechanism(s) (the named mechanism\'s OFF ablation reproduces the T0-equivalent). Descriptive forensic reporting only — not a selection or recommendation for live use.', '',
              table(head, [row(x) for x in mit]) if mit else '_None._', '']
        L += ['## Every member (catalog order; machine-readable: `episode-lot45.csv` / `.json` with the full decision trace)', '', table(head, [row(x) for x in rows if x['kind'] != 'ablation']), '']
    open(os.path.join(OUT, 'episode-lot45.md'), 'w').write('\n'.join(L) + '\n')

# ---------------- reconciliation ----------------
if rec:
    bad = [r for r in rec['rows'] if r.get('present') and not r.get('equal')]
    L = ['# Assignment 4 — reconciliation: continuous CPU run vs the sealed GPU validation record', '', f'{LABEL}', '',
         f"GPU record `{rec['gpu']}` sha256 `{rec['gpuSha256']}`; {rec['subjects']} rows; equal {rec['equal']}; present-but-different {len(bad)}; absent from the runs {sum(1 for r in rec['rows'] if not r.get('present'))}.", '',
         'Compared per member (tolerance $0.01): boundary equity at the 2024-12-31 close, validation change, validation reset DD, historical (2016-01-04 → 2026-10-30) net and DD, every lot through 2026-10-30 (book, entry and exit dates, net, canonical MAE, reason; a lot open at 2026-10-30 is compared by its mark at that close — the FULL endpoint semantics).', '']
    if bad:
        L += ['## Differences', '', table(['identity', 'figures', 'lots (gpu/cpu)', 'lot differences'], [[r['id'], json.dumps({k: v for k, v in r['figures'].items() if abs(v['cpu'] - v['gpu']) > 0.01}), f"{r['lots']['gpu']}/{r['lots']['cpu']}", json.dumps(r['lots']['differences'][:3])[:400]] for r in bad]), '']
    open(os.path.join(OUT, 'reconciliation.md'), 'w').write('\n'.join(L) + '\n')
print(f'report: {OUT}')
