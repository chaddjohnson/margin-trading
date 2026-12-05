#!/usr/bin/env python3
"""MSD1-A02 report tables: Markdown tables generated ONLY from assignment02/results (and A01's sealed exports), so no
figure in the report is transcribed by hand. Fills `<!-- TABLE:name -->` markers of a template.
  python3 -I tools/multi-security-d1-pool/a02/report_tables.py <template> <output>
"""
import csv, json, os, sys, statistics, collections

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
S = os.path.join(ROOT, 'research/multi-security-d1-pool')
R = os.path.join(S, 'assignment02/results')
L = ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']


def rows(p):
    with open(os.path.join(R, p)) as f:
        return list(csv.DictReader(f))


def jl(p):
    with open(os.path.join(R, p)) as f:
        return json.load(f)


def md(head, body):
    out = ['| ' + ' | '.join(head) + ' |', '|' + '|'.join('---' for _ in head) + '|']
    out += ['| ' + ' | '.join(str(c) for c in r) + ' |' for r in body]
    return '\n'.join(out)


def pct(x, d=1):
    return '' if x in ('', None) else f'{100 * float(x):.{d}f} %'


def usd(x):
    if x in ('', None):
        return ''
    v = float(x)
    return f'−${abs(v):,.0f}' if v < 0 else f'${v:,.0f}'


T = {}

# ---- baseline
b = jl('baseline/baseline.json')
by = collections.defaultdict(list)
for r in b['results']:
    by[r['symbol']].append(r)
T['baseline'] = md(['Symbol', 'Candidates', 'Legacy trades CSV = A01', 'Legacy signals CSV = A01', 'Legacy centre = sealed', 'Pool lots = legacy', 'Pool virtual trades = legacy', 'Pool centre = sealed', 'Pool envelope = sealed', 'Deterministic', 'Pool identity (P)'],
                   [[s, len(v), f"{sum(x['legacy']['tradesCsv']['equal'] for x in v)}/{len(v)}", f"{sum(x['legacy']['signalsCsv']['equal'] for x in v)}/{len(v)}",
                     f"{sum(all(list(x['legacy']['sealedCentre'].values())[:3]) for x in v)}/{len(v)}", f"{sum(x['pool']['lotsEqualLegacy'] for x in v)}/{len(v)}",
                     f"{sum(x['pool']['virtualTradesEqualLegacy'] for x in v)}/{len(v)}", f"{sum(all(x['pool']['sealedCentre'].values()) for x in v)}/{len(v)}",
                     f"{sum(all(x['pool']['envelope'].values()) for x in v)}/{len(v)}", f"{sum(x['pool']['deterministic'] for x in v)}/{len(v)}",
                     f"`{next(x['pool']['candidateId'] for x in v if x['role'] == 'P')}`"] for s, v in by.items()])

# ---- per-symbol streams
sy = [r for r in rows('complementarity/symbols.csv') if r['role'] == 'P']
T['symbols'] = md(['Symbol', 'Decisions (deep / continuation)', 'Censored', 'Virtually active sessions (share of 2,264)', 'Idle gap median / max (sessions)', 'Leading idle sessions', 'Decisions 2016 … 2024'],
                  [[r['symbol'], f"{r['decisions']} ({r['deep']} / {r['continuation']})", r['censored'], f"{r['virtual_active_sessions']} ({pct(r['virtual_active_share'])})",
                    f"{r['idle_gap_sessions_median']} / {r['idle_gap_sessions_max']}", r['leading_idle_sessions'], ' · '.join(r[f'decisions_{y}'] for y in range(2016, 2025))] for r in sorted(sy, key=lambda r: L.index(r['symbol']))])

# ---- unordered pairs
up = rows('complementarity/pairs-unordered.csv')
T['pairs'] = md(['Pair', 'Category', 'n A / n B', 'Exact collisions', 'Same session (sym. share)', '±1', '±3', '±5', 'Session Jaccard', 'Both active (sessions)', 'Union active', 'Pair CI', 'A blocked by B', 'B blocked by A', 'Emulated refused A / B (lexical)', 'Refused share', 'Funded / virtual union'],
                [[f"{r['A']}+{r['B']}", r['category'], f"{r['nA']} / {r['nB']}", r['exact_symmetric_share'], pct(r['s0_symmetric_share']), pct(r['w1_symmetric_share']), pct(r['w3_symmetric_share']), pct(r['w5_symmetric_share']),
                  r['s0_session_jaccard'], r['sessions_both_active'], r['union_active_sessions'], r['pair_complementarity_index'], r['A_blocked_by_B'], r['B_blocked_by_A'],
                  f"{r['emulated_lexical_A_refused']} / {r['emulated_lexical_B_refused']}", pct(r['emulated_lexical_refused_share']), pct(r['funded_share_of_virtual_union'])] for r in up])

# ---- blocked matrix
od = rows('complementarity/pairs-ordered.csv')
get = {(r['A_blocker'], r['B_contended']): r for r in od}
T['matrix'] = md(['Blocker ↓ / contended →'] + L + ['Σ (others’ decisions inside)'],
                 [[a] + ['—' if a == c else f"{get[(a, c)]['blocked_lexical']}/{get[(a, c)]['nB']} ({pct(get[(a, c)]['blocked_rate_of_B'], 0)})" for c in L] + [sum(int(get[(a, c)]['blocked_lexical']) for c in L if c != a)] for a in L])

# ---- coincidence vs independence (ordered, same session and ±3)
T['coincidence'] = md(['A → B', 'Same-session rate (matched/n A)', 'Independence benchmark (same session)', '±3 rate', 'Independence (±3)', '±5 rate', 'Independence (±5)'],
                      [[f"{r['A_blocker']} → {r['B_contended']}", f"{pct(r['s0_rate_A_to_B'])} ({r['s0_matched_A_to_B']}/{r['nA']})", pct(r['s0_independence_A_to_B']),
                        f"{pct(r['w3_rate_A_to_B'])} ({r['w3_matched_A_to_B']})", pct(r['w3_independence_A_to_B']), f"{pct(r['w5_rate_A_to_B'])} ({r['w5_matched_A_to_B']})", pct(r['w5_independence_A_to_B'])] for r in od])

# ---- union contention per symbol with outcome attachments
c = rows('complementarity/contended-opportunities.csv')
u = collections.defaultdict(set)
for r in c:
    if r['blocked_lexical_tie'] == '1':
        u[r['contended']].add(r['contended_trade'])
ub = []
for s in L:
    with open(os.path.join(S, 'trades', f'{s}-P.csv')) as f:
        tr = {r['lot']: r for r in csv.DictReader(f)}
    ids = u[s]
    nets = [float(tr[i]['net_pnl_usd']) for i in ids if tr[i]['status'] == 'closed']
    cens = [float(tr[i]['net_pnl_usd']) for i in ids if tr[i]['status'] != 'closed']
    allc = [float(r['net_pnl_usd']) for r in tr.values() if r['status'] == 'closed']
    ub.append([s, len(tr), f"{len(ids)} ({100 * len(ids) / len(tr):.0f} %)", sum(1 for x in nets if x > 0), sum(1 for x in nets if x < 0), usd(sum(x for x in nets if x > 0)), usd(sum(x for x in nets if x < 0)),
               usd(statistics.median(nets)) if nets else '', f"{len(cens)} ({usd(sum(cens))})" if cens else '0', f"{100 * sum(1 for x in nets if x > 0) / max(1, len(nets)):.0f} % vs {100 * sum(1 for x in allc if x > 0) / len(allc):.0f} %"])
T['union'] = md(['Symbol (primary)', 'Decisions', 'Inside ≥ 1 other primary’s virtual interval', 'Contended closed: positive', 'negative', 'Σ positive (proxy)', 'Σ negative (proxy)', 'Median (proxy)', 'Censored (marked)', 'Win rate contended vs all closed'], ub)

# ---- annual blocked totals
yr = collections.Counter(r['contended_year'] for r in c if r['blocked_lexical_tie'] == '1')
cs = rows('complementarity/cross-section.csv')
T['annual'] = md(['Year', 'Blocked pair-opportunities (Σ over 42 ordered pairs)', 'Sessions', 'Sessions with 0 / 1 / 2 / 3 / 4 / 5 / 6 / 7 of the seven standalone primaries virtually active', 'Mean active'],
                 [[r['period'], yr.get(r['period'], sum(yr.values())) if r['period'] != 'all' else sum(yr.values()), r['sessions'], ' / '.join(r[f'active_{k}'] for k in range(8)), r['mean_active']] for r in cs])

# ---- role sensitivity
rs = rows('complementarity/roles-sensitivity.csv')
T['roles'] = md(['Pair', 'B blocked rate min–median–max (9 role combos)', 'A blocked rate min–median–max', 'Pair CI min–max', 'Emulated refused share min–max', 'Direction (A>B / B>A / equal)', 'Consistent'],
                [[f"{r['A']}+{r['B']}", f"{pct(r['B_blocked_rate_min'],0)} – {pct(r['B_blocked_rate_median'],0)} – {pct(r['B_blocked_rate_max'],0)}", f"{pct(r['A_blocked_rate_min'],0)} – {pct(r['A_blocked_rate_median'],0)} – {pct(r['A_blocked_rate_max'],0)}",
                  f"{r['pair_complementarity_index_min']} – {r['pair_complementarity_index_max']}", f"{pct(r['emulated_lexical_refused_share_min'],0)} – {pct(r['emulated_lexical_refused_share_max'],0)}",
                  f"{r['direction_A_blocks_B_more']} / {r['direction_B_blocks_A_more']} / {r['direction_equal']}", 'yes' if r['direction_consistent'] == '1' else 'no'] for r in rs])

# ---- folds
fj = jl('folds/folds.json')
fr = rows('complementarity/folds-pairs.csv')
sm = jl('complementarity/summary.json')
fb = []
for cut in ['C19', 'C21', 'C23']:
    f1 = [r for r in fr if r['cut'] == cut and r['available'] == '1' and r['basis'].startswith('fold')]
    f2 = [r for r in fr if r['cut'] == cut and r['available'] == '1' and r['basis'].startswith('frozen')]
    ag = next(a for a in sm['foldAgreement'] if a['cut'] == cut)
    prims = next(x for x in sm['folds'] if x['cut'] == cut)['primaries']
    fb.append([cut, f1[0]['slice'], ', '.join(f"{p['sym']} {p['cell']} {p['sliceDecisions']}+{p['carriedIn']}c" for p in prims),
               sum(int(r['B_blocked_by_A']) + int(r['A_blocked_by_B']) for r in f1), sum(int(r['sessions_both_active']) for r in f1),
               sum(int(r['B_blocked_by_A']) + int(r['A_blocked_by_B']) for r in f2), sum(int(r['sessions_both_active']) for r in f2),
               ag['spearman_both_active_fold_vs_C24'], ag['spearman_both_active_fold_vs_full_period']])
T['folds'] = md(['Fold', 'Slice', 'Then-selected primary: cell, slice decisions + carried lots', 'Fold basis: blocked (Σ 21 pairs, both directions)', 'Fold basis: both-active pair-sessions', 'Frozen C24 basis (in-sample): blocked', 'C24 basis: both-active pair-sessions', 'Spearman of pair co-activity: fold vs C24 on the slice', 'Fold vs full-period C24'], fb)

# ---- groups
g = rows('complementarity/groups.csv')
gb = []
for k in ['2', '3', '4', '5']:
    for cat in ['neither', 'VGT only', 'GDX only', 'both']:
        rs_ = sorted([r for r in g if r['size'] == k and r['category'] == cat], key=lambda r: int(r['descriptive_order_within_size']))
        if not rs_:
            continue
        top = rs_[0]
        gb.append([k, cat, len(rs_), f"{top['pool']} (#{top['descriptive_order_within_size']})", top['complementarity_index'], pct(top['emulated_refused_share'], 0), pct(top['union_active_share'], 0),
                   f"{rs_[-1]['pool']} ({rs_[-1]['complementarity_index']})", f"{min(float(r['complementarity_index']) for r in rs_):.3f} – {max(float(r['complementarity_index']) for r in rs_):.3f}"])
T['groups'] = md(['Size', 'Category', 'Pools', 'Highest CI (order within size)', 'CI', 'Emulated refused share', 'Union active share', 'Lowest CI', 'CI range'], gb)
T['priority'] = md(['Original priority (A01 brief)', 'Pool', 'Size', 'Category', 'Descriptive order within size', 'CI', 'Union active share', 'Inside-another share', 'Emulated refused share', 'Mean active books'],
                   [[r['original_priority'], r['pool'], r['size'], r['category'], f"{r['descriptive_order_within_size']} of {sum(1 for x in g if x['size'] == r['size'])}", r['complementarity_index'], pct(r['union_active_share'], 0), pct(r['inside_share'], 0), pct(r['emulated_refused_share'], 0), r['mean_active_books']]
                    for r in sorted([r for r in g if r['original_priority']], key=lambda r: int(r['original_priority']))])
size_stats = []
for k in ['2', '3', '4', '5']:
    rs_ = [r for r in g if r['size'] == k]
    f = lambda key: [float(r[key]) for r in rs_]
    size_stats.append([k, len(rs_), f"{statistics.median(f('complementarity_index')):.3f}", f"{statistics.median(f('union_active_share')) * 100:.0f} %", f"{statistics.median(f('emulated_refused_share')) * 100:.0f} %", f"{statistics.median(f('mean_active_books')):.2f}"])
T['groupsizes'] = md(['Size', 'Pools', 'Median CI', 'Median union active share', 'Median emulated refused share', 'Median mean active books'], size_stats)

# ---- holds
pr = rows('hold/profiles.csv')
T['holds'] = md(['Candidate', 'Lots (censored, days)', 'Mean / median / p90 / max days (closed)', '>5', '>10', '>20', '>30', '>60', '>90', '>120', '>180', 'Net share of lots 0–10 / 11–30 / 31–90 / 91–180 / >180 d', 'Median MAE ≤10 d / >90 d'],
                [[r['candidate'], f"{r['lots']} ({r['censored']}{', ' + r['censored_days'] + ' d' if r['censored_days'] else ''})", f"{r['mean_days']} / {r['median_days']} / {float(r['p90_days']):.0f} / {r['max_days']}"] +
                 [pct(r[f'share_gt_{t}d'], 0) for t in [5, 10, 20, 30, 60, 90, 120, 180]] +
                 [' / '.join(pct(r[f'net_share_{b}d'], 0) if not r[f'net_share_{b}d'].startswith('undefined') else 'undef.' for b in ['0-10', '11-30', '31-90', '91-180', '>180']), f"{usd(r['median_mae_0-10d_usd'])} / {usd(r['median_mae_91-180d_usd']) or '—'}"] for r in pr])
cp = rows('hold/caps.csv')
T['caps'] = md(['Primary', 'Cap (days)', 'Lots beyond cap (closed winners / losers / censored)', 'Tail days (Σ)', 'Share of virtually active sessions in tails', 'Original net of those closed lots', 'Path mark at the cap (diagnostic)', 'Path − original', 'Lots better / worse at the cap', 'Other primaries’ decisions inside the tails'],
               [[r['candidate'].replace('-P', ''), r['cap_days'], f"{r['beyond_cap']} ({r['beyond_closed_winners']} / {r['beyond_closed_losers']} / {r['beyond_censored']})", r['remaining_days_sum'], pct(r['share_of_virtual_active_sessions_in_tails'], 0),
                 usd(r['original_net_of_marked_lots_usd']), usd(r['path_mark_at_cap_net_usd']), usd(r['path_minus_original_usd']), f"{r['path_better_lots']} / {r['path_worse_lots']}", r['other_primaries_decisions_in_tails']]
                for r in cp if r['candidate'].endswith('-P') and r['cap_days'] in ('5', '10', '20', '30', '60', '90', '180')])

# ---- execution
ex = rows('execution/liquidity.csv')
T['execution'] = md(['Symbol', 'Median minute coverage', 'Sessions < 50 % minutes', 'Median daily $ volume', 'Primary lots', 'Entry: $100k ÷ session $ vol (median / p90 / max)', 'Entry: $100k ÷ fill-minute $ vol (median / p90 / max)', 'Exit: ÷ fill-minute $ vol (median / p90)', 'Entries / exits with $100k > the fill minute’s $ vol'],
                    [[r['symbol'], pct(r['minute_coverage_median'], 0), r['sessions_below_50pct_minutes'], usd(r['median_daily_dollar_volume_usd']), r['lots'],
                      f"{pct(r['entry_participation_session_median'], 2)} / {pct(r['entry_participation_session_p90'], 2)} / {pct(r['entry_participation_session_max'], 1)}",
                      f"{float(r['entry_minute_participation_median']):.2f}× / {float(r['entry_minute_participation_p90']):.2f}× / {float(r['entry_minute_participation_max']):.1f}×",
                      f"{float(r['exit_minute_participation_median']):.2f}× / {float(r['exit_minute_participation_p90']):.2f}×", f"{r['entries_minute_participation_gt_1']} / {r['exits_minute_participation_gt_1']}"] for r in ex if r['role'] == 'P'])

# ---- chronology
ch = rows('chronology/chronology.csv')
T['chronology'] = md(['Symbol', 'Failure mode', 'Sequential net / DD', 'Slice nets C19 / C21 / C23', 'Slice lots C19 / C21 / C23', 'Next-slice neighbourhood breach share C19 / C21 / C23', 'Cells C19 / C21 / C23 / C24', '2020 share of C24 net', 'Largest lot share', 'D-A verdict'],
                     [[r['symbol'], r['failure_mode'], f"{usd(r['sequential_net_usd'])} / {usd(r['sequential_dd_usd'])}", ' / '.join(usd(r[f'{c}_slice_net']) for c in ['C19', 'C21', 'C23']), ' / '.join(r[f'{c}_slice_lots'] for c in ['C19', 'C21', 'C23']),
                       ' / '.join(pct(r[f'{c}_nb_breach40_next_slice'], 0) for c in ['C19', 'C21', 'C23']), r['fold_and_final_cells'].replace('C19:', '').replace('C21:', '').replace('C23:', '').replace('C24:', '').replace(' | ', ' / '),
                       pct(r['share_of_net_2020'], 0), pct(r['largest_lot_share_of_net'], 0), 'supported' if r['DA_verdict'].startswith('supported') else 'unsupported'] for r in ch])

# ---- manifest
m = json.load(open(os.path.join(S, 'assignment02/amendment/A03-candidate-manifest.json')))
cn = m['counts']
T['manifest'] = md(['Item', 'Count'], [['Pools (2–5 members)', cn['pools']], ['by size 2 / 3 / 4 / 5', ' / '.join(str(cn['bySize'][k]) for k in ['2', '3', '4', '5'])],
                                       ['by category neither / VGT only / GDX only / both', ' / '.join(str(cn['byCategory'][k]) for k in ['neither', 'VGT only', 'GDX only', 'both'])],
                                       ['Excluded (6- and 7-symbol subsets)', len(m['excludedSubsets'])], ['Standalone references (separate)', len(m['standaloneReferences'])],
                                       ['Primary-only candidates', cn['primaryOnlyCandidates']], ['Primary + two alternates per member (Σ C(7,k)·3^k)', cn['allRoleCandidates']],
                                       ['Distinct candidate identities among them', cn['distinctCandidateIdentities']], ['Emergency activation-mask domains (Σ C(7,k)·2^k, fixed policy)', cn['emergencyMaskDomains']]])

ev = jl('complementarity/emulator-verification.json')
fo = jl('folds/folds.json')
T['verification'] = md(['Check', 'Result'], [['Baseline: 21 frozen candidates, legacy path = A01 exports; one-book pool = legacy; centre/envelope = sealed; determinism', f"{sum(1 for r in b['results'] if r['ok'])}/{len(b['results'])}"],
                                             ['Common calendar (dates, open and close instants) of the seven D24 doors', 'identical' if b['calendarIdentical'] else 'DIFFERS'],
                                             ['Fold primaries replayed = sealed slice records', f"{fo['available']}/{fo['of']}"],
                                             ['Allocation emulator = CPU runPoolN funding log (predeclared set)', f"{ev['equal']}/{ev['cases']}"]])

tmpl = open(sys.argv[1]).read()
for k, v in T.items():
    tmpl = tmpl.replace(f'<!-- TABLE:{k} -->', v)
missing = [line for line in tmpl.splitlines() if line.startswith('<!-- TABLE:')]
if missing:
    sys.exit(f'unfilled markers: {missing}')
open(sys.argv[2], 'w').write(tmpl)
print(f'wrote {sys.argv[2]} ({len(T)} tables)')
