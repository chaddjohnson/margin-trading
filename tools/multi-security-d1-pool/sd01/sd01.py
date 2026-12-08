#!/usr/bin/env python3
"""MSD1 SD01 — the analysis library (PROTOCOL.md §3–§8). Pure functions over daily session series; standard library only;
deterministic (no randomness, explicit sort orders). Never reads market data itself: callers pass series built from the
extractor's daily tables (cache/daily/<SYM>.csv), which come only from the audited D24 doors.
"""
import bisect, csv, datetime, math
from statistics import median as _median

EPS = 1e-12
THETAS = (0.03, 0.05, 0.075, 0.10, 0.15, 0.20, 0.25)
TAUS = (0.02, 0.03, 0.05, 0.075, 0.10, 0.15)
HORIZONS = (5, 10, 15, 20, 30, 45, 60, 90)
CENTRAL_THETAS = (0.05, 0.075, 0.10, 0.15)
CENTRAL_TAUS = (0.03, 0.05, 0.075)
CENTRAL_HORIZONS = (15, 30, 60)
REPS = {'R1': (0.05, 0.05, 30), 'R2': (0.10, 0.05, 30), 'R3': (0.15, 0.075, 60)}
PRINCIPAL = 100000.0
COST = 0.0005
RATE = 0.11
LONG_HOLD_DAYS = 30
FOLDS = (('F1', '2016-01-04', '2019-12-31'), ('F2', '2020-01-01', '2021-12-31'),
         ('F3', '2022-01-01', '2023-12-31'), ('F4', '2024-01-01', '2024-12-31'))
DEV_START, DEV_END = '2016-01-04', '2024-12-31'
DISCONTINUITIES = {'XLF': ('2016-09-19',)}  # frozen list (PROTOCOL.md §2)
COMPONENTS = ('C1', 'C2', 'C3', 'C4', 'C5')


def pct_label(x):
    s = f'{x * 100:.1f}'.rstrip('0').rstrip('.')
    return s


def ordinal(date):
    return datetime.date.fromisoformat(date).toordinal()


def quantile(values, p):
    """Linear interpolation between order statistics, q = (n − 1) p (src/vg-d1-growth-joint/fitness.ts)."""
    v = sorted(values)
    n = len(v)
    if n == 0:
        return None
    q = (n - 1) * p
    lo, hi = math.floor(q), math.ceil(q)
    return v[lo] + (v[hi] - v[lo]) * (q - lo)


def med(values):
    return quantile(values, 0.5)


def wilson(k, n, z=1.959963984540054):
    if n == 0:
        return (None, None)
    p = k / n
    den = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / den
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return (max(0.0, centre - half), min(1.0, centre + half))


# ----------------------------------------------------------------------------------------------------------------------
# Series

class Series:
    """Adjusted daily regular-session series of one symbol (first-session share units)."""

    def __init__(self, symbol, rows):
        self.symbol = symbol
        self.dates = [r['date'] for r in rows]
        self.day = [ordinal(d) for d in self.dates]
        self.O = [r['open'] for r in rows]
        self.Hi = [r['high'] for r in rows]
        self.Lo = [r['low'] for r in rows]
        self.C = [r['close'] for r in rows]
        self.dollar = [r.get('dollar_volume', 0.0) for r in rows]
        self.dv30 = [r.get('dv30', 0.0) for r in rows]
        self.dv60 = [r.get('dv60', 0.0) for r in rows]
        self.bars = [r.get('bars', 0) for r in rows]
        self.sched = [r.get('scheduled_minutes', 390) for r in rows]
        self.disc = []  # applied discontinuity normalizations
        self.N = len(self.dates)

    def index_on_or_before(self, day):
        return bisect.bisect_right(self.day, day) - 1


def load_daily(path, symbol, discontinuities=DISCONTINUITIES):
    """Reads an extractor daily table; applies the causal split factor and the frozen discontinuity normalization."""
    rows = []
    with open(path, newline='') as f:
        for r in csv.DictReader(f):
            k = float(r['split_factor'])
            rows.append({
                'date': r['date'], 'open': float(r['open']) * k, 'high': float(r['high']) * k, 'low': float(r['low']) * k,
                'close': float(r['close']) * k, 'dollar_volume': float(r['dollar_volume']), 'dv30': float(r['dv30']),
                'dv60': float(r['dv60']), 'bars': int(r['bars']), 'scheduled_minutes': int(r['scheduled_minutes']),
            })
    return build_series(symbol, rows, discontinuities)


def build_series(symbol, rows, discontinuities=DISCONTINUITIES):
    rows = [dict(r) for r in rows]
    applied = []
    for date in discontinuities.get(symbol, ()):
        idx = next((i for i, r in enumerate(rows) if r['date'] == date), None)
        if idx is None or idx == 0:
            continue
        factor = rows[idx - 1]['close'] / rows[idx]['open']
        for r in rows[idx:]:
            for k in ('open', 'high', 'low', 'close'):
                r[k] *= factor
        applied.append({'date': date, 'factor': factor})
    s = Series(symbol, rows)
    s.disc = applied
    return s


def trailing_high(C, L):
    """H[i] = max(C[i−L .. i−1]) for i ≥ L, None before (warmup). Monotone deque, O(N)."""
    from collections import deque
    N = len(C)
    H = [None] * N
    dq = deque()
    for i in range(N):
        if i >= L:
            while dq and dq[0] < i - L:
                dq.popleft()
            H[i] = C[dq[0]]
        while dq and C[dq[-1]] <= C[i]:
            dq.pop()
        dq.append(i)
    return H


# ----------------------------------------------------------------------------------------------------------------------
# Detector, episodes

def detect(C, H, theta, L, rearm='RH'):
    """Events of one threshold: [{'i', 'H_ev', 'rearm'}]. Primary R-H; HYS adds d_j ≤ θ/2 vs the current trailing high."""
    events = []
    armed = True
    cur = None
    for i in range(L, len(C)):
        if not armed:
            if C[i] >= cur['H_ev'] * (1 - EPS) or (rearm == 'HYS' and 1 - C[i] / H[i] <= theta / 2):
                armed = True
                cur['rearm'] = i
            continue  # a rearming (or disarmed) close never triggers
        if C[i] / H[i] <= (1 - theta) + EPS:
            cur = {'i': i, 'H_ev': H[i], 'rearm': None}
            events.append(cur)
            armed = False
    return events


def episodes_of(C, H, L):
    """Primary 3 % R-H drawdown episodes: [(start, end_exclusive)], end = rearm session (or N when open)."""
    ev = detect(C, H, 0.03, L, 'RH')
    return [(e['i'], e['rearm'] if e['rearm'] is not None else len(C)) for e in ev]


def episode_index(spans, i):
    starts = [a for a, _ in spans]
    k = bisect.bisect_right(starts, i) - 1
    if k < 0 or not (spans[k][0] <= i < spans[k][1]):
        raise ValueError(f'event at {i} outside every 3 % episode')
    return k


# ----------------------------------------------------------------------------------------------------------------------
# Outcomes

def net_dollars(E, X, days):
    return PRINCIPAL * (X * (1 - COST) / (E * (1 + COST)) - 1) - PRINCIPAL * RATE * days / 365


def event_outcomes(s, ev):
    """Per event (with an entry): hit days per τ (close-based and intraday-touch), horizon facts per h."""
    N, C, day = s.N, s.C, s.day
    i = ev['i']
    e = i + 1
    out = {'i': i, 'e': e if e < N else None}
    if e >= N:
        return out
    E = s.O[e]
    out['E'] = E
    out['gap_days'] = day[e] - day[i]
    targets = {tau: E * (1 + tau) * (1 - EPS) for tau in TAUS}
    hit = {tau: None for tau in TAUS}
    touch = {tau: None for tau in TAUS}
    remaining, remaining_t = set(TAUS), set(TAUS)
    j = e
    while j < N and (remaining or remaining_t):
        c, hi = C[j], s.Hi[j]
        for tau in list(remaining):
            if c >= targets[tau]:
                hit[tau] = j
                remaining.discard(tau)
        for tau in list(remaining_t):
            if hi >= targets[tau]:
                touch[tau] = j
                remaining_t.discard(tau)
        j += 1
    out['hit'] = hit
    out['touch'] = touch
    # horizon facts
    last_day = day[N - 1]
    hz = {}
    kmax = s.index_on_or_before(day[e] + max(HORIZONS))
    runmin, runmax, runlo, runhi = [], [], [], []
    mn = mx = C[e] / E - 1
    lo = s.Lo[e] / E - 1
    hh = s.Hi[e] / E - 1
    for j in range(e, kmax + 1):
        r = C[j] / E - 1
        mn, mx = min(mn, r), max(mx, r)
        lo, hh = min(lo, s.Lo[j] / E - 1), max(hh, s.Hi[j] / E - 1)
        runmin.append(mn)
        runmax.append(mx)
        runlo.append(lo)
        runhi.append(hh)
    out['runmin'] = runmin
    for h in HORIZONS:
        Dh = day[e] + h
        k = s.index_on_or_before(Dh)
        hz[h] = {'k': k, 'complete': Dh <= last_day, 'r': C[k] / E - 1, 'mfe': runmax[k - e], 'mae': runmin[k - e],
                 'mfe_i': runhi[k - e], 'mae_i': runlo[k - e]}
    out['hz'] = hz
    return out


def cell_event(s, oc, tau, h):
    """The (τ, h) facts of one event outcome: class, path MAE, the event-level trade."""
    e = oc['e']
    j = oc['hit'][tau]
    E = oc['E']
    hz = oc['hz'][h]
    hit_by = j is not None and s.day[j] - s.day[e] <= h
    if hit_by:
        cls = 'hit'
    elif hz['complete']:
        cls = 'fail'
    else:
        cls = 'censored'
    kstar = j if hit_by else hz['k']
    path_complete = hit_by or hz['complete']
    path_mae = oc['runmin'][kstar - e] if path_complete else None
    x = kstar + 1
    trade = None
    if x <= s.N - 1:
        X = s.O[x]
        days = s.day[x] - s.day[e]
        nd = net_dollars(E, X, days)
        trade = {'x': x, 'X': X, 'days': days, 'net': nd, 'gross': PRINCIPAL * (X / E - 1), 'ret': nd / PRINCIPAL}
    tj = oc['touch'][tau]
    return {'cls': cls, 'hit_days': (s.day[j] - s.day[e]) if hit_by else None,
            'hit_sessions': (j - e) if hit_by else None, 'hit_j': j if hit_by else None,
            'path_mae': path_mae, 'trade': trade, 'kstar': kstar,
            'touch_by': tj is not None and s.day[tj] - s.day[e] <= h}


def stream(s, events_oc, tau, h):
    """The non-overlapping stream of one (θ, τ, h) cell over events in trigger order."""
    taken, missed, prev_exit = [], 0, -1
    for ev, oc in events_oc:
        if oc['e'] is None:
            continue
        if oc['e'] < prev_exit:
            missed += 1
            continue
        ce = cell_event(s, oc, tau, h)
        taken.append((ev, oc, ce))
        prev_exit = ce['trade']['x'] if ce['trade'] else s.N  # a censored trade holds the slot to the boundary
    return taken, missed


def km(events_oc, s, tau):
    """Kaplan–Meier over calendar days to the first close ≥ target; censoring at the window end."""
    obs = []
    last = s.day[s.N - 1]
    for _, oc in events_oc:
        if oc['e'] is None:
            continue
        j = oc['hit'][tau]
        if j is not None:
            obs.append((s.day[j] - s.day[oc['e']], 1))
        else:
            obs.append((last - s.day[oc['e']], 0))
    obs.sort()
    n = len(obs)
    S, curve, idx = 1.0, [], 0
    while idx < len(obs):
        t = obs[idx][0]
        d = c = 0
        while idx < len(obs) and obs[idx][0] == t:
            d += obs[idx][1]
            c += 1
            idx += 1
        if d:
            S *= 1 - d / n
            curve.append((t, S))
        n -= c
    return curve


def km_at(curve, t):
    S = 1.0
    for tt, ss in curve:
        if tt <= t:
            S = ss
        else:
            break
    return 1 - S


def km_median(curve):
    for t, S in curve:
        if S <= 0.5:
            return t
    return None


# ----------------------------------------------------------------------------------------------------------------------
# Per-symbol analysis

def fold_of(date):
    for name, a, b in FOLDS:
        if a <= date <= b:
            return name
    return None


def analyze_symbol(s, L=60, rearm='RH', event_filter=None, thetas=THETAS):
    """All events and per-cell metrics of one symbol for one configuration. event_filter(date) → keep."""
    H = trailing_high(s.C, L)
    spans = episodes_of(s.C, H, L)
    eligible_years = (s.N - L) / 252
    res = {'symbol': s.symbol, 'L': L, 'rearm': rearm, 'N': s.N, 'eligible_years': eligible_years,
           'first_eligible': s.dates[L] if s.N > L else None, 'episodes': len(spans), 'thetas': {}}
    for theta in thetas:
        evs = detect(s.C, H, theta, L, rearm)
        if event_filter is not None:
            evs = [e for e in evs if event_filter(s.dates[e['i']])]
        eo = []
        for n, ev in enumerate(evs):
            k = episode_index(spans, ev['i'])
            ev['episode'] = f'{s.symbol}-L{L}-E{k + 1:03d}'
            ev['id'] = f'{s.symbol}-L{L}-{rearm}-T{pct_label(theta)}-{n + 1:03d}'
            eo.append((ev, event_outcomes(s, ev)))
        res['thetas'][theta] = {'events': evs, 'oc': eo, 'km': {tau: km(eo, s, tau) for tau in TAUS}}
    return res


def cell_metrics(s, res, theta, tau, h):
    T = res['thetas'][theta]
    eo = T['oc']
    n_events = len(eo)
    with_entry = [(ev, oc) for ev, oc in eo if oc['e'] is not None]
    ces = [(ev, oc, cell_event(s, oc, tau, h)) for ev, oc in with_entry]
    hits = [x for x in ces if x[2]['cls'] == 'hit']
    fails = [x for x in ces if x[2]['cls'] == 'fail']
    cens = [x for x in ces if x[2]['cls'] == 'censored']
    nhf = len(hits) + len(fails)
    rate = len(hits) / nhf if nhf else None
    wl = wilson(len(hits), nhf)
    eff = len({ev['episode'] for ev, _, _ in hits + fails})
    wl_eff = wilson(round(rate * eff) if rate is not None else 0, eff) if eff else (None, None)
    hz_complete = [oc['hz'][h] for _, oc, _ in ces if oc['hz'][h]['complete']]
    rh = [z['r'] for z in hz_complete]
    maes = [z['mae'] for z in hz_complete]
    path = [ce['path_mae'] for _, _, ce in ces if ce['path_mae'] is not None]
    trades = [ce['trade'] for _, _, ce in ces if ce['trade'] is not None]
    rets = [t['ret'] for t in trades]
    m = {
        'symbol': s.symbol, 'L': res['L'], 'rearm': res['rearm'], 'theta': theta, 'tau': tau, 'h': h,
        'events': n_events, 'with_entry': len(with_entry), 'boundary_no_entry': n_events - len(with_entry),
        'unique_episodes': len({ev['episode'] for ev, _ in eo}),
        'eligible_years': res['eligible_years'], 'freq_per_year': n_events / res['eligible_years'],
        'hits': len(hits), 'fails': len(fails), 'censored': len(cens), 'hit_rate': rate,
        'hit_rate_lo': wl[0], 'hit_rate_hi': wl[1], 'effective_episodes': eff,
        'hit_rate_eff_lo': wl_eff[0], 'hit_rate_eff_hi': wl_eff[1],
        'km_hit_prob': km_at(T['km'][tau], h) if with_entry else None,
        'km_median_days': km_median(T['km'][tau]) if with_entry else None,
        'cond_median_hit_days': med([ce['hit_days'] for _, _, ce in hits]),
        'cond_median_hit_sessions': med([ce['hit_sessions'] for _, _, ce in hits]),
        'horizon_complete': len(hz_complete), 'r_median': med(rh), 'r_mean': (sum(rh) / len(rh)) if rh else None,
        'r_p10': quantile(rh, 0.1), 'mfe_median': med([z['mfe'] for z in hz_complete]),
        'mae_median': med(maes), 'mae_p10': quantile(maes, 0.1), 'mae_p05': quantile(maes, 0.05),
        'mae_worst': min(maes) if maes else None,
        'touch_rate_intraday': (sum(1 for _, oc, ce in ces if ce['touch_by'] and (ce['cls'] != 'censored')) / nhf) if nhf else None,
        'mae_intraday_p10': quantile([z['mae_i'] for z in hz_complete], 0.1),
        'path_mae_complete': len(path), 'path_mae_p10': quantile(path, 0.1), 'path_mae_median': med(path),
        'event_trades': len(trades), 'event_net_mean': (sum(rets) / len(rets)) if rets else None,
        'event_net_median': med(rets), 'event_net_p10': quantile(rets, 0.1),
    }
    # non-overlapping stream
    taken, missed = stream(s, eo, tau, h)
    comp = [ce['trade'] for _, _, ce in taken if ce['trade'] is not None]
    cens_t = [(ev, oc, ce) for ev, oc, ce in taken if ce['trade'] is None]
    nets = [t['net'] for t in comp]
    days = [t['days'] for t in comp]
    sum_net, sum_days = sum(nets), sum(days)
    window_days = s.day[s.N - 1] - s.day[res['L']] if s.N > res['L'] else 0
    open_days = sum(s.day[s.N - 1] - s.day[oc['e']] for _, oc, _ in cens_t)
    long_net = sum(t['net'] for t in comp if t['days'] > LONG_HOLD_DAYS)
    unreal = [PRINCIPAL * (s.C[s.N - 1] * (1 - COST) / (oc['E'] * (1 + COST)) - 1)
              - PRINCIPAL * RATE * (s.day[s.N - 1] - s.day[oc['e']]) / 365 for _, oc, _ in cens_t]
    m.update({
        'stream_taken': len(taken), 'stream_complete': len(comp), 'stream_censored': len(cens_t), 'stream_missed': missed,
        'stream_net': sum_net, 'stream_gross': sum(t['gross'] for t in comp), 'stream_days': sum_days,
        'stream_net_per_day': (sum_net / sum_days) if sum_days > 0 else None,
        'stream_net_mean': (sum_net / len(comp)) if comp else None,
        'stream_net_sd': (math.sqrt(sum((x - sum_net / len(comp)) ** 2 for x in nets) / (len(comp) - 1)) if len(comp) > 1 else None),
        'stream_net_p10': quantile(nets, 0.1), 'stream_losses': sum(1 for x in nets if x < 0),
        'stream_win_rate': (sum(1 for x in nets if x > 0) / len(comp)) if comp else None,
        'stream_utilization': (sum_days / window_days) if window_days else None,
        'stream_utilization_incl_open': ((sum_days + open_days) / window_days) if window_days else None,
        'hold_median': med(days), 'hold_p90': quantile(days, 0.9), 'hold_max': max(days) if days else None,
        'long_hold_net': long_net, 'long_hold_share': (long_net / sum_net) if sum_net > 0 else None,
        'open_unrealized': sum(unreal) if unreal else 0.0,
    })
    # fold-local
    fold_rets = {}
    for fname, a, b in FOLDS:
        bday = ordinal(b)
        fe = [(ev, oc, ce) for ev, oc, ce in ces if a <= s.dates[ev['i']] <= b]
        fh = sum(1 for _, _, ce in fe if ce['cls'] == 'hit' and s.day[ce['hit_j']] <= bday)
        ff = sum(1 for _, oc, ce in fe if ce['cls'] == 'fail' and s.day[oc['e']] + h <= bday)
        fr = [ce['trade']['ret'] for _, _, ce in fe if ce['trade'] is not None and s.day[ce['trade']['x']] <= bday]
        m[f'{fname}_events'] = len(fe)
        m[f'{fname}_hits'] = fh
        m[f'{fname}_fails'] = ff
        m[f'{fname}_censored'] = len(fe) - fh - ff
        m[f'{fname}_hit_rate'] = fh / (fh + ff) if fh + ff else None
        m[f'{fname}_econ_complete'] = len(fr)
        m[f'{fname}_net_mean'] = (sum(fr) / len(fr)) if fr else None
        if len(fr) >= 3:
            fold_rets[fname] = sum(fr) / len(fr)
    m['folds_qualifying'] = len(fold_rets)
    m['worst_fold_net_mean'] = min(fold_rets.values()) if len(fold_rets) >= 2 else None
    # component cell values (PROTOCOL.md §8)
    m['C1'] = m['freq_per_year']
    m['C2'] = rate if nhf >= 5 else None
    m['C3'] = m['stream_net_per_day'] if (len(comp) >= 3 and sum_days >= 30) else None
    m['C4'] = m['path_mae_p10'] if len(path) >= 5 else None
    m['C5'] = m['worst_fold_net_mean']
    m['_taken'] = taken
    return m


def components(cells):
    """Median over the 36 central cells of each available component; unavailable when < 18 cells are available."""
    out = {}
    for c in COMPONENTS:
        vals = [m[c] for m in cells if m[c] is not None]
        out[c] = med(vals) if len(vals) >= 18 else None
        out[c + '_cells'] = len(vals)
    sp = [m['cond_median_hit_days'] for m in cells if m['cond_median_hit_days'] is not None]
    out['speed'] = med(sp) if len(sp) >= 18 else None
    return out


def percentiles(values, higher_better=True):
    """{key: pct} over available values; average ranks (ascending, worst = 1); (rank − 1)/(n − 1); unavailable → None."""
    avail = [(k, v) for k, v in values.items() if v is not None]
    n = len(avail)
    out = {k: None for k in values}
    if n == 0:
        return out
    sign = 1 if higher_better else -1
    order = sorted(avail, key=lambda kv: sign * kv[1])
    i = 0
    while i < n:
        j = i
        while j + 1 < n and order[j + 1][1] == order[i][1]:
            j += 1
        r = (i + j) / 2 + 1
        for t in range(i, j + 1):
            out[order[t][0]] = (r - 1) / (n - 1) if n > 1 else 1.0
        i = j + 1
    return out


def score_table(comp, baseline_episodes, use=COMPONENTS, available_only=False):
    """comp: {sym: components}. Returns {sym: {'score', 'pct': {...}}} and the ordered ranking."""
    pcts = {c: percentiles({k: v[c] for k, v in comp.items()}) for c in COMPONENTS}
    out = {}
    for sym in comp:
        ps = {c: pcts[c][sym] for c in COMPONENTS}
        if available_only:
            vals = [ps[c] for c in use if ps[c] is not None]
            sc = sum(vals) / len(vals) if vals else 0.0
        else:
            sc = sum((ps[c] if ps[c] is not None else 0.0) for c in use) / len(use)
        out[sym] = {'score': sc, 'pct': ps}
    order = sorted(comp, key=lambda k: (-out[k]['score'],
                                         -(comp[k]['C3'] if comp[k]['C3'] is not None else -math.inf),
                                         -baseline_episodes.get(k, 0), k))
    for r, k in enumerate(order, 1):
        out[k]['rank'] = r
    return out, order


# ----------------------------------------------------------------------------------------------------------------------
# Liquidity (PROTOCOL.md §7)

def liquidity(s, entry_sessions, expected_by_fold):
    folds = {}
    for fname, a, b in FOLDS:
        idx = [i for i, d in enumerate(s.dates) if a <= d <= b]
        dv = [s.dollar[i] for i in idx]
        exp = expected_by_fold[fname]
        folds[fname] = {
            'sessions': len(idx), 'expected': exp, 'covered': len(idx) >= 0.9 * exp,
            'median': med(dv), 'p10': quantile(dv, 0.1),
            'share_below_5M': (sum(1 for x in dv if x < 5e6) / len(dv)) if dv else None,
        }
    cov = [f for f in folds.values() if f['covered']]
    primary = bool(cov) and all(f['median'] >= 20e6 and f['p10'] >= 5e6 for f in cov)
    min_med = min(f['median'] for f in cov) if cov else None
    allv = s.dollar
    coverage = [b / m for b, m in zip(s.bars, s.sched)]
    windows = []
    for i in sorted(set(entry_sessions)):
        windows.append({'date': s.dates[i], 'dv60': s.dv60[i], 'dv30': s.dv30[i],
                        'ratio60': (PRINCIPAL / s.dv60[i]) if s.dv60[i] > 0 else math.inf,
                        'ratio30': (PRINCIPAL / s.dv30[i]) if s.dv30[i] > 0 else math.inf})
    nw = len(windows)
    over60 = sum(1 for w in windows if w['ratio60'] > 0.10)
    over30 = sum(1 for w in windows if w['ratio30'] > 0.10)
    minflag = nw > 0 and over60 / nw > 0.25
    mininsuf = nw < 10
    if min_med is not None and min_med < 10e6:
        label = 'CLEAR FAIL'
    elif primary and min_med >= 30e6 and not minflag and not mininsuf:
        label = 'CLEAR PASS'
    else:
        label = 'REVIEW'
    return {
        'folds': folds, 'primary_rule': primary, 'min_fold_median': min_med,
        'pass_10M': (min_med is not None and min_med >= 10e6), 'pass_30M': (min_med is not None and min_med >= 30e6),
        'whole_median': med(allv), 'whole_p10': quantile(allv, 0.1),
        'share_below_5M': sum(1 for x in allv if x < 5e6) / len(allv),
        'order_share_of_median': PRINCIPAL / med(allv) if med(allv) else None,
        'study9_D5': (med(allv) >= 10e6 and med(coverage) >= 0.25), 'median_minute_coverage': med(coverage),
        'windows': nw, 'windows_ratio60_over_10pct': over60, 'windows_ratio30_over_10pct': over30,
        'share_ratio60_over_10pct': (over60 / nw) if nw else None,
        'median_ratio60': med([w['ratio60'] for w in windows if math.isfinite(w['ratio60'])]),
        'p90_ratio60': quantile([w['ratio60'] for w in windows if math.isfinite(w['ratio60'])], 0.9),
        'zero_turnover_windows': sum(1 for w in windows if not math.isfinite(w['ratio60'])),
        'MINFLAG': minflag, 'MININSUF': mininsuf, 'label': label,
    }


# ----------------------------------------------------------------------------------------------------------------------
# Data quality from adjusted series (PROTOCOL.md §2.1)

def overnight_moves(s, threshold=0.15):
    out = []
    for i in range(1, s.N):
        r = s.O[i] / s.C[i - 1] - 1
        if abs(r) >= threshold:
            out.append({'date': s.dates[i], 'move': r})
    return out


def unexplained_split_gaps(s, threshold=0.3):
    out = []
    for i in range(1, s.N):
        ratio = s.O[i] / s.C[i - 1]
        if ratio < 1 - threshold or ratio > 1 / (1 - threshold):
            out.append({'date': s.dates[i], 'ratio': ratio})
    return out


# ----------------------------------------------------------------------------------------------------------------------
# Pool counts (PROTOCOL.md §10)

def comb(n, k):
    return math.comb(n, k)


def pool_counts(n, m=1, kmax=5):
    by_k = {k: comb(n, k) for k in range(2, min(kmax, n) + 1)}
    return {'pools': sum(by_k.values()), 'by_k': by_k, 'configs': sum(v * m ** k for k, v in by_k.items())}


def enumerate_pools(n, m=1, kmax=5):
    from itertools import combinations, product
    pools = configs = 0
    for k in range(2, min(kmax, n) + 1):
        for _ in combinations(range(n), k):
            pools += 1
            configs += sum(1 for _ in product(range(m), repeat=k))
    return pools, configs
