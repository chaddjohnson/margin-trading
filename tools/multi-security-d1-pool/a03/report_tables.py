#!/usr/bin/env python3
"""MSD1-A03 report tables (report-only; no evaluation): fills REPORT.template.md's <!-- TABLE:name --> markers with Markdown
tables rendered from assignment03/results/analysis/*.csv / *.json, and writes REPORT.md.
  python3 -I tools/multi-security-d1-pool/a03/report_tables.py <template> <out>
"""
import csv, json, os, re, sys

A = 'research/multi-security-d1-pool/assignment03/results/analysis'
tpl, out = sys.argv[1], sys.argv[2]


def rows(name):
    with open(os.path.join(A, name)) as f:
        return list(csv.DictReader(f))


def money(v):
    if v in ('', None):
        return ''
    try:
        x = float(v)
    except ValueError:
        return v
    return f'{x:,.0f}'


def pct(v):
    if v in ('', None):
        return ''
    return f'{float(v) * 100:.1f} %'


def md(header, data):
    s = '| ' + ' | '.join(header) + ' |\n|' + '|'.join('---' if i == 0 else '---:' for i in range(len(header))) + '|\n'
    for r in data:
        s += '| ' + ' | '.join(str(x) for x in r) + ' |\n'
    return s


def short(key):
    return key.replace(':P', '·P').replace(':A1', '·A1').replace(':A2', '·A2')


T = {}
pools = rows('pools.csv')
cats = json.load(open(os.path.join(A, 'categories.json')))
gates = rows('gates.csv')
prim = rows('primary-leaderboard.csv')
acc = json.load(open(os.path.join(A, 'accounting.json')))
summ = json.load(open(os.path.join(A, 'summary.json')))

# shortlist
sl = []
for c in cats['categories']:
    for p in c['advanced']:
        r = next(x for x in pools if x['pool'] == p)
        sl.append([c['category'], r['category_rank'], p, short(r['selected']), money(r['selected_select_robust']), money(r['selected_confirm_robust']), money(r['selected_centre_net']),
                   money(r['selected_marked_dd']), money(r['selected_select_p90_dd']), money(r['selected_pl_liq']), money(r['selected_bd_liq']), money(r['selected_net_10bps']), r['selected_lots'], pct(r['selected_time_in_market']),
                   r['selected_token_members'] or '—', r['chronology'] or '', money(r['chain_net']), money(r['chain_marked_dd'])])
T['shortlist'] = md(['Category', 'Rank', 'Pool', 'Selected configuration', 'Sel. robust', 'Conf. robust', 'Centre net', 'Marked DD', 'Sel. p90 DD', 'PL (liq.)', 'BD (liq.)', 'Net @10 bps', 'Lots', 'Time in market', 'Token members', 'Chronology', 'Chain net', 'Chain DD'], sl)
T['shortfall'] = md(['Category', 'Pools', 'Pools with a qualified configuration', 'Advanced', 'Shortfall', 'Research-only references'],
                    [[c['category'], c['pools'], c['qualifiedPools'], len(c['advanced']), c['shortfall'], '; '.join(f"{x['pool']} ({short(x['configuration'])}; fails {'/'.join(x['failed'])})" for x in c['researchOnlyReferences']) or '—'] for c in cats['categories']])

# category rankings (top 6 each)
cr = []
for c in cats['categories']:
    for x in c['ranking'][:6]:
        r = next(y for y in pools if y['pool'] == x['pool'])
        cr.append([c['category'], x['rank'], x['pool'], short(r['selected']), money(r['selected_select_robust']), money(r['selected_confirm_robust']), money(r['selected_centre_net']), money(r['selected_marked_dd']), r['qualified_configurations'] + '/' + r['configurations'], 'yes' if r['alternate_wins'] == '1' else 'no', r['chronology']])
T['category_rankings'] = md(['Category', 'Rank', 'Pool', 'Selected', 'Sel. robust', 'Conf. robust', 'Centre net', 'Marked DD', 'Qualified configs', 'Alternate wins', 'Chronology'], cr)

# primary leaderboard top 15 and per category best
pl = [[r['rank'], r['rank_in_category'], r['pool'], r['category'], money(r['select_robust']), money(r['confirm_robust']), money(r['centre_net']), money(r['centre_marked_dd']), money(r['centre_pl_liq']), money(r['centre_bd_liq']), 'yes' if r['qualified'] == '1' else 'no', r['failed'] or '—'] for r in prim[:15]]
T['primary_top'] = md(['Rank', 'In category', 'Pool (primaries)', 'Category', 'Sel. robust', 'Conf. robust', 'Centre net', 'Marked DD', 'PL (liq.)', 'BD (liq.)', 'Qualified', 'Failed gates'], pl)

# gates
g = [r for r in gates if r['category'] == 'all']
T['gates'] = md(['Size', 'Set', 'Configurations', 'Qualified', 'Fail Q1', 'Fail Q2', 'Fail Q3', 'Fail Q4', 'Fail Q5', 'Fail Q6', 'Qualified at $35k (secondary)'],
                [[r['size'], r['set'], r['configurations'], r['qualified'], r['fail_Q1'], r['fail_Q2'], r['fail_Q3'], r['fail_Q4'], r['fail_Q5'], r['fail_Q6'], r['qualified_35k_secondary']] for r in g])
gc = [r for r in gates if r['size'] == 'all' and r['set'] == 'all' and r['category'] != 'all']
T['gates_category'] = md(['Category', 'Configurations', 'Qualified', 'Fail Q1', 'Fail Q2', 'Fail Q3', 'Fail Q4', 'Fail Q5', 'Fail Q6'], [[r['category'], r['configurations'], r['qualified'], r['fail_Q1'], r['fail_Q2'], r['fail_Q3'], r['fail_Q4'], r['fail_Q5'], r['fail_Q6']] for r in gc])

# role sensitivity
rs = rows('role-sensitivity.csv')
T['roles'] = md(['Symbol', 'Role vs P', 'Paired configs', 'Median Δ sel. robust', 'p10 Δ', 'p90 Δ', 'Share better', 'Median Δ centre net', 'Qualification gained', 'lost'],
                [[r['symbol'], r['role'], r['pairs'], money(r['median_delta_select_robust']), money(r['p10_delta']), money(r['p90_delta']), pct(r['share_better_robust']), money(r['median_delta_centre_net']), r['qualification_gained'], r['qualification_lost']] for r in rs])

# multiplicity summary
mu = rows('multiplicity.csv')
if mu:
    d = sorted(float(r['select_minus_confirm']) for r in mu)
    dp = sorted(float(r['primary_select_minus_confirm']) for r in mu)
    q = lambda xs, p: xs[min(len(xs) - 1, int(round(p * (len(xs) - 1))))]
    T['multiplicity'] = md(['Set', 'Pools', 'Median (selection − confirmation) robust', 'p10', 'p90', 'Share selection > confirmation'],
                           [['selected configurations', len(d), money(q(d, .5)), money(q(d, .1)), money(q(d, .9)), pct(sum(1 for x in d if x > 0) / len(d))],
                            ['primary-only of the same pools', len(dp), money(q(dp, .5)), money(q(dp, .1)), money(q(dp, .9)), pct(sum(1 for x in dp if x > 0) / len(dp))]])
else:
    T['multiplicity'] = '(no pool has a qualified configuration)\n'

# complementarity
cp = rows('complementarity.csv')
T['complementarity'] = md(['Pools', 'A02 metric', 'A03 outcome (primary-only)', 'n', 'Spearman ρ'], [[r['size'], r['a02_metric'], r['a03_outcome'], r['pools'], r['spearman']] for r in cp if r['a03_outcome'] == 'primary_select_robust'])

# priority pools
pp = rows('priority-pools.csv')
T['priority'] = md(['A01 priority', 'Pool', 'Category', 'Category rank', 'Selected', 'Sel. robust', 'Primary qualified', 'Primary sel. robust', 'Chronology'],
                   [[r['priority'], r['pool'], r['category'], r['category_rank'] or 'no qualified config', short(r['selected']) or '—', money(r['selected_select_robust']), 'yes' if r['primary_qualified'] == '1' else 'no', money(r['primary_select_robust']), r['chronology']] for r in pp])

# by size
bs = rows('by-size.csv')
T['by_size'] = md(['Size', 'Category', 'Qualified pools', 'Best pool', 'Best configuration', 'Sel. robust'], [[r['size'], r['category'], r['qualified_pools'], r['best_pool'] or '—', short(r['best_configuration']) or '—', money(r['best_select_robust'])] for r in bs])

# references
rf = rows('references.csv')
T['references'] = md(['One-book reference', 'Sel. robust', 'Conf. robust', 'Centre net', 'Marked DD', 'PL (liq.)', 'BD (liq.)', 'Lots', 'Qualified', 'Failed'],
                     [[short(r['configuration']), money(r['select_robust']), money(r['confirm_robust']), money(r['centre_net']), money(r['centre_marked_dd']), money(r['centre_pl_liq']), money(r['centre_bd_liq']), r['lots'], 'yes' if r['qualified'] == '1' else 'no', r['failed'] or '—'] for r in rf])

# chronology summary
if os.path.exists(os.path.join(A, 'chronology.csv')):
    ch = rows('chronology.csv')
    byc = {}
    for r in ch:
        p = next(x for x in pools if x['pool'] == r['pool'])
        k = (p['category'], p['size'])
        byc.setdefault(k, [0, 0])
        byc[k][0] += 1
        byc[k][1] += int(r['supported'])
    T['chronology'] = md(['Category', 'Size', 'Pools', 'Supported'], [[k[0], k[1], v[0], v[1]] for k, v in sorted(byc.items())])
    rm = rows('chronology-role-matched.csv')
    T['chronology_rm'] = md(['Pool', 'Verdict', 'Chain net', 'Chain DD', 'Unavailable roles'], [[r['pool'], r['verdict'], money(r['chain_net']), money(r['chain_marked_dd']), r['unavailable'] or '—'] for r in rm]) if rm else '(no shortlisted selection holds an alternate)\n'

# tie order and sensitivity
if os.path.exists(os.path.join(A, 'tie-order.csv')):
    to = rows('tie-order.csv')
    T['tie'] = md(['Pool', 'Tie order', 'Configuration', 'Δ centre net', 'Marked DD (base)', 'Sel. robust (base)', 'Qualified (base)', 'Same funded ledger'],
                  [[r['pool'], r['tie'], short(r['configuration']), money(r['delta_net']), f"{money(r['marked_dd'])} ({money(r['base_marked_dd'])})", f"{money(r['select_robust'])} ({money(r['base_select_robust'])})", f"{r['qualified']} ({r['base_qualified']})", 'yes' if r['same_funded_ledger'] == '1' else 'NO'] for r in to])
if os.path.exists(os.path.join(A, 'sensitivity.csv')):
    se = rows('sensitivity.csv')
    T['removal'] = md(['Configuration', 'Removed', 'Net', 'Δ vs centre', 'Marked DD', 'PL (liq.)', 'BD (liq.)', 'Time in market', 'Within caps'],
                      [[short(r['configuration']), r['item'].replace('removal:', ''), money(r['net']), money(r['delta_net_vs_centre']), money(r['marked_dd']), money(r['pl_liq']), money(r['bd_liq']), pct(r['time_in_market']) if r['time_in_market'] else '', r['within_caps']] for r in se if r['item'].startswith('removal:') and '|' not in r['item']])
    T['stresses'] = md(['Configuration', 'Stress', 'Net', 'Δ vs centre', 'Marked DD', 'PL (liq.)', 'BD (liq.)', 'Within caps'],
                       [[short(r['configuration']), r['item'].replace('stress:', '').replace('copx:', 'COPX arm: '), money(r['net']), money(r['delta_net_vs_centre']), money(r['marked_dd']), money(r['pl_liq']), money(r['bd_liq']), r['within_caps']] for r in se if r['item'].startswith('stress:') or r['item'].startswith('copx:')])

# accounting
st = acc['byStage']
T['accounting'] = md(['Stage', 'Jobs', 'Requested', 'Fresh', 'Archive hits', 'Parity subjects', 'Smoke', 'Job body seconds'],
                     [[k, v['jobs'], f"{v['requested']:,}", f"{v['fresh']:,}", f"{v['archiveHits']:,}", f"{v['paritySubjects']:,}", v['smoke'], f"{v['wallSeconds']:,.0f}"] for k, v in st.items()] +
                     [['**total**', sum(v['jobs'] for v in st.values()), f"{acc['total']['requested']:,}", f"{acc['total']['fresh']:,}", f"{acc['total']['archiveHits']:,}", f"{acc['total']['paritySubjects']:,}", acc['total']['smoke'], f"{sum(v['wallSeconds'] for v in st.values()):,.0f}"]])
T['throughput'] = md(['Books', 'Jobs (> 1,000 fresh)', 'Fresh', 'Job body seconds', 'Fresh per second'], [[r['books'], r['jobs'], f"{r['fresh']:,}", f"{r['wallSeconds']:,.0f}", r['freshPerSecond']] for r in acc['throughputByBooks']])

text = open(tpl).read()


def sub(m):
    name = m.group(1)
    if name not in T:
        raise SystemExit(f'no table {name}')
    return T[name].rstrip('\n')


text = re.sub(r'<!-- TABLE:([a-z_]+) -->', sub, text)
open(out, 'w').write(text)
print(f'wrote {out}: {len(re.findall("<!-- TABLE", open(tpl).read()))} tables')
