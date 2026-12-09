#!/usr/bin/env python3
"""MSD1 SD02 — the analysis library (PROTOCOL.md §5–§10). Pure functions over daily session series; standard library
only; deterministic (no randomness, explicit sort orders). Never reads market data itself.

Derived from SD01's frozen library (tools/multi-security-d1-pool/sd01/sd01.py, unchanged and still used for the bridge).
Differences from SD01 (PROTOCOL.md §5.6): (1) three detectors R-H, HYS, APR in one state machine; (2) the initial-crossing
rule (init='cross'; init='legacy' reproduces SD01 exactly); (3) parent full-cycle IDs with an E000 initial span;
(4) folds are a parameter (SD01 F1–F4 for the bridge; F1–F6 for SD02); (5) cluster-aware counts; (6) the SD02 liquidity
rule (CLEAR FAIL / CLEAR PASS / DAILY-PASS / REVIEW) and daily-granularity quality rules.
"""
import bisect, csv, datetime, math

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
FOLDS_LEGACY = (('F1', '2016-01-04', '2019-12-31'), ('F2', '2020-01-01', '2021-12-31'),
                ('F3', '2022-01-01', '2023-12-31'), ('F4', '2024-01-01', '2024-12-31'))
DISCONTINUITIES = {'XLF': ('2016-09-19',)}  # frozen list (SD01 PROTOCOL.md §2; SD02 PROTOCOL.md §4.4)
COMPONENTS = ('C1', 'C2', 'C3', 'C4', 'C5')
MODES = ('RH', 'HYS', 'APR')


def folds_sd02(last_date):
    """F1–F4 as SD01, F5 = 2025, F6 = 2026 through the last available session (partial year)."""
    return FOLDS_LEGACY + (('F5', '2025-01-01', '2025-12-31'), ('F6', '2026-01-01', min('2026-12-31', last_date)))


def pct_label(x):
    return f'{x * 100:.1f}'.rstrip('0').rstrip('.')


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

    def __init__(self, symbol, rows, source='MINUTE-LOCAL'):
        self.symbol = symbol
        self.source = source
        self.dates = [r['date'] for r in rows]
        self.day = [ordinal(d) for d in self.dates]
        self.O = [r['open'] for r in rows]
        self.Hi = [r['high'] for r in rows]
        self.Lo = [r['low'] for r in rows]
        self.C = [r['close'] for r in rows]
        self.dollar = [r.get('dollar_volume', 0.0) for r in rows]
        self.dv30 = [r.get('dv30') for r in rows]
        self.dv60 = [r.get('dv60') for r in rows]
        self.bars = [r.get('bars') for r in rows]
        self.sched = [r.get('scheduled_minutes', 390) for r in rows]
        self.disc = []
        self.N = len(self.dates)

    def index_on_or_before(self, day):
        return bisect.bisect_right(self.day, day) - 1


def _f(x):
    return float(x) if x not in ('', None) else None


def read_daily_rows(path, start=None, end=None):
    """Raw rows of a daily table (either source), optionally restricted to [start, end] (New York dates)."""
    rows = []
    with open(path, newline='') as f:
        for r in csv.DictReader(f):
            if (start and r['date'] < start) or (end and r['date'] > end):
                continue
            rows.append(r)
    return rows


def load_daily(path, symbol, discontinuities=DISCONTINUITIES, start=None, end=None, source='MINUTE-LOCAL'):
    """A daily table → Series: the causal split factor and the frozen discontinuity normalization applied. With `start`,
    the split factor is renormalized to the first kept session (share units of that session; ratios are invariant)."""
    raw = read_daily_rows(path, start, end)
    rows = []
    base = float(raw[0]['split_factor']) if raw else 1.0
    for r in raw:
        k = float(r['split_factor']) / base
        rows.append({
            'date': r['date'], 'open': float(r['open']) * k, 'high': float(r['high']) * k, 'low': float(r['low']) * k,
            'close': float(r['close']) * k, 'dollar_volume': float(r['dollar_volume']), 'dv30': _f(r.get('dv30')),
            'dv60': _f(r.get('dv60')), 'bars': int(r['bars']) if r.get('bars') not in ('', None) else None,
            'scheduled_minutes': int(r['scheduled_minutes']),
        })
    return build_series(symbol, rows, discontinuities, source)


def build_series(symbol, rows, discontinuities=DISCONTINUITIES, source='MINUTE-LOCAL'):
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
    s = Series(symbol, rows, source)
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
# The detector state machine (PROTOCOL.md §5)

def detect(C, H, theta, L, mode='RH', init='cross', rho=None):
    """Events of one threshold. Returns (events, init_info).

    mode 'RH'  : rearm when a later close ≥ the event's reference H_ev (1 − EPS).
    mode 'HYS' : rearm when close ≥ H_ev (1 − EPS) or 1 − C_j/H_j ≤ θ/2 (current trailing high; SD01's exact test).
    mode 'APR' : rearm when close ≥ H_ev (1 − EPS) or C_j / T − 1 ≥ ρ − EPS, T = the minimum close from the trigger
                 session through j − 1 (default ρ = θ/2). At rearm the reference becomes LOCAL: for k > r (rearm session)
                 Ref_k = max(C[max(r, k − L) .. k − 1]). Before the first rearm the reference is the trailing high H.
    Trigger (armed only): C_i / Ref_i ≤ 1 − θ + EPS. A rearm is tested before the trigger; a rearming close never triggers.
    init 'legacy' (SD01): armed at i = L; an event may be counted at L.
    init 'cross'  (SD02): the state is initialized at i = L from C_L/H_L: armed if above the threshold, otherwise an
                 uncounted initial decline (a phantom disarmed state with H_ev = H_L, T = C_L) that must reset under the
                 detector's own rearm rule; events are counted from i = L + 1 only, so every counted event is a crossing.
    """
    N = len(C)
    if rho is None:
        rho = theta / 2
    thr = 1 - theta + EPS
    events = []
    info = {'init': init, 'init_below': False, 'init_reset': None, 'init_reset_kind': None}
    state_armed = True
    local_start = None  # APR: the rearming session r (local reference mode)
    cur = None
    start = L
    if N <= L:
        return events, info
    if init == 'cross':
        if C[L] / H[L] <= thr:
            state_armed = False
            cur = {'phantom': True, 'i': L, 'H_ev': H[L], 'T': C[L], 'T_i': L, 'C_ev': C[L]}
            info['init_below'] = True
        start = L + 1
    for i in range(start, N):
        if not state_armed:
            full = C[i] >= cur['H_ev'] * (1 - EPS)
            if mode == 'RH':
                ok, kind = full, 'full'
            elif mode == 'HYS':
                dd_ok = 1 - C[i] / H[i] <= theta / 2
                ok = full or dd_ok
                kind = 'full' if full else 'hys-dd'
            elif mode == 'APR':
                reb_ok = C[i] / cur['T'] - 1 >= rho - EPS
                ok = full or reb_ok
                kind = 'full' if full else 'apr-rebound'
            else:
                raise ValueError(mode)
            if ok:
                rebound = C[i] / cur['T'] - 1
                rec = {'rearm': i, 'rearm_kind': kind, 'rebound': rebound, 'trough': cur['T'], 'trough_i': cur['T_i']}
                if mode == 'HYS' and kind == 'hys-dd':
                    rec['decay_dependent'] = (1 - C[i] / cur['H_ev']) > theta / 2  # no rearm with a frozen reference
                    rec['no_apr_rebound'] = rebound < theta / 2 - EPS                 # rebound below APR's baseline
                    rec['no_rebound'] = C[i] <= cur['C_ev']                           # close not above the trigger close
                if cur.get('phantom'):
                    info['init_reset'] = i
                    info['init_reset_kind'] = kind
                    info['init_reset_rebound'] = rebound
                else:
                    cur.update(rec)
                state_armed = True
                if mode == 'APR':
                    local_start = i
                continue
            if C[i] < cur['T']:
                cur['T'], cur['T_i'] = C[i], i
            continue
        if mode == 'APR' and local_start is not None:
            ref = max(C[max(local_start, i - L):i])
            ref_kind = 'local'
        else:
            ref = H[i]
            ref_kind = 'trailing'
        if C[i] / ref <= thr:
            cur = {'i': i, 'H_ev': ref, 'ref_kind': ref_kind, 'H_trailing': H[i], 'T': C[i], 'T_i': i, 'C_ev': C[i],
                   'rearm': None, 'rearm_kind': None}
            events.append(cur)
            state_armed = False
    return events, info


def parent_spans(C, H, L, init='cross'):
    """Parent full-cycle spans from the 3 % R-H detector: [(start, end_exclusive, k)], k = 1, 2, … for counted episodes;
    with init 'cross' an uncounted initial decline is span k = 0 (E000) from L to its reset."""
    ev, info = detect(C, H, 0.03, L, 'RH', init)
    spans = []
    if info['init_below']:
        spans.append((L, info['init_reset'] if info['init_reset'] is not None else len(C), 0))
    for k, e in enumerate(ev, 1):
        spans.append((e['i'], e['rearm'] if e['rearm'] is not None else len(C), k))
    return spans


def parent_of(spans, i):
    starts = [a for a, _, _ in spans]
    k = bisect.bisect_right(starts, i) - 1
    if k < 0 or not (spans[k][0] <= i < spans[k][1]):
        raise ValueError(f'event at {i} outside every parent span')
    return spans[k][2]


# ----------------------------------------------------------------------------------------------------------------------
# Outcomes (SD01 PROTOCOL.md §4, unchanged)

def net_dollars(E, X, days):
    return PRINCIPAL * (X * (1 - COST) / (E * (1 + COST)) - 1) - PRINCIPAL * RATE * days / 365


def event_outcomes(s, ev):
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
    taken, missed, prev_exit = [], 0, -1
    for ev, oc in events_oc:
        if oc['e'] is None:
            continue
        if oc['e'] < prev_exit:
            missed += 1
            continue
        ce = cell_event(s, oc, tau, h)
        taken.append((ev, oc, ce))
        prev_exit = ce['trade']['x'] if ce['trade'] else s.N
    return taken, missed


def km(events_oc, s, tau):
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

def analyze_symbol(s, L=60, mode='RH', init='cross', rho_mult=0.5, event_filter=None, thetas=THETAS, folds=FOLDS_LEGACY,
                   id_mode=None):
    """All events and per-cell inputs of one symbol for one configuration. event_filter(date) → keep."""
    H = trailing_high(s.C, L)
    spans = parent_spans(s.C, H, L, init)
    eligible_years = (s.N - L) / 252
    label = id_mode or mode
    res = {'symbol': s.symbol, 'L': L, 'mode': mode, 'init': init, 'rho_mult': rho_mult, 'N': s.N, 'folds': folds,
           'eligible_years': eligible_years, 'first_eligible': s.dates[L] if s.N > L else None,
           'episodes': sum(1 for sp in spans if sp[2] > 0), 'initial_span': any(sp[2] == 0 for sp in spans), 'thetas': {}}
    for theta in thetas:
        evs, info = detect(s.C, H, theta, L, mode, init, rho=theta * rho_mult if mode == 'APR' else None)
        if event_filter is not None:
            evs = [e for e in evs if event_filter(s.dates[e['i']])]
        eo = []
        seq = {}
        for n, ev in enumerate(evs):
            k = parent_of(spans, ev['i'])
            ev['parent'] = f'{s.symbol}-L{L}-E{k:03d}' if init == 'cross' else f'{s.symbol}-L{L}-E{k:03d}'
            ev['episode'] = ev['parent']
            seq[k] = seq.get(k, 0) + 1
            ev['seq_in_parent'] = seq[k]
            ev['id'] = f'{s.symbol}-L{L}-{label}-T{pct_label(theta)}-{n + 1:03d}'
            eo.append((ev, event_outcomes(s, ev)))
        res['thetas'][theta] = {'events': evs, 'oc': eo, 'info': info, 'km': {tau: km(eo, s, tau) for tau in TAUS}}
    return res


def cell_metrics(s, res, theta, tau, h):
    folds = res['folds']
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
    first = [(ev, oc, ce) for ev, oc, ce in ces if ev['seq_in_parent'] == 1]
    later = [(ev, oc, ce) for ev, oc, ce in ces if ev['seq_in_parent'] > 1]

    def _rate(xs):
        hh = sum(1 for _, _, ce in xs if ce['cls'] == 'hit')
        ff = sum(1 for _, _, ce in xs if ce['cls'] == 'fail')
        return (hh / (hh + ff) if hh + ff else None), hh, ff

    def _mean_ret(xs):
        r = [ce['trade']['ret'] for _, _, ce in xs if ce['trade'] is not None]
        return (sum(r) / len(r)) if r else None
    fr, fh, ff_ = _rate(first)
    lr, lh, lf = _rate(later)
    m = {
        'symbol': s.symbol, 'L': res['L'], 'mode': res['mode'], 'init': res['init'], 'rho_mult': res['rho_mult'],
        'theta': theta, 'tau': tau, 'h': h,
        'events': n_events, 'with_entry': len(with_entry), 'boundary_no_entry': n_events - len(with_entry),
        'unique_episodes': len({ev['episode'] for ev, _ in eo}), 'parent_clusters': len({ev['parent'] for ev, _ in eo}),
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
        'first_in_parent_events': len(first), 'first_hit_rate': fr, 'first_hits': fh, 'first_fails': ff_,
        'first_net_mean': _mean_ret(first),
        'later_in_parent_events': len(later), 'later_hit_rate': lr, 'later_hits': lh, 'later_fails': lf,
        'later_net_mean': _mean_ret(later),
    }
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
        'stream_annual_net': (sum_net / (window_days / 365.0)) if window_days else None,
        'hold_median': med(days), 'hold_p90': quantile(days, 0.9), 'hold_max': max(days) if days else None,
        'long_hold_net': long_net, 'long_hold_share': (long_net / sum_net) if sum_net > 0 else None,
        'open_unrealized': sum(unreal) if unreal else 0.0,
    })
    fold_rets = {}
    for fname, a, b in folds:
        bday = ordinal(b)
        fe = [(ev, oc, ce) for ev, oc, ce in ces if a <= s.dates[ev['i']] <= b]
        fh = sum(1 for _, _, ce in fe if ce['cls'] == 'hit' and s.day[ce['hit_j']] <= bday)
        ff = sum(1 for _, oc, ce in fe if ce['cls'] == 'fail' and s.day[oc['e']] + h <= bday)
        frs = [ce['trade']['ret'] for _, _, ce in fe if ce['trade'] is not None and s.day[ce['trade']['x']] <= bday]
        m[f'{fname}_events'] = len(fe)
        m[f'{fname}_hits'] = fh
        m[f'{fname}_fails'] = ff
        m[f'{fname}_censored'] = len(fe) - fh - ff
        m[f'{fname}_hit_rate'] = fh / (fh + ff) if fh + ff else None
        m[f'{fname}_econ_complete'] = len(frs)
        m[f'{fname}_net_mean'] = (sum(frs) / len(frs)) if frs else None
        if len(frs) >= 3:
            fold_rets[fname] = sum(frs) / len(frs)
    m['folds_qualifying'] = len(fold_rets)
    m['worst_fold_net_mean'] = min(fold_rets.values()) if len(fold_rets) >= 2 else None
    m['C1'] = m['freq_per_year']
    m['C2'] = rate if nhf >= 5 else None
    m['C3'] = m['stream_net_per_day'] if (len(comp) >= 3 and sum_days >= 30) else None
    m['C4'] = m['path_mae_p10'] if len(path) >= 5 else None
    m['C5'] = m['worst_fold_net_mean']
    m['_taken'] = taken
    return m


def detector_summary(s, res):
    """Rearm and reference diagnostics of one configuration, per θ (PROTOCOL.md §5.4)."""
    out = {}
    for theta, T in res['thetas'].items():
        evs = T['events']
        rearms = [e for e in evs if e.get('rearm') is not None]
        kinds = {}
        for e in rearms:
            kinds[e['rearm_kind']] = kinds.get(e['rearm_kind'], 0) + 1
        hysdd = [e for e in rearms if e['rearm_kind'] == 'hys-dd']
        reb = [e['rebound'] for e in rearms if e['rearm_kind'] != 'full']
        loc = [e for e in evs if e.get('ref_kind') == 'local']
        parents = {}
        for e in evs:
            parents[e['parent']] = parents.get(e['parent'], 0) + 1
        out[pct_label(theta)] = {
            'events': len(evs), 'parent_clusters': len(parents), 'max_events_per_parent': max(parents.values()) if parents else 0,
            'events_in_initial_span': sum(1 for e in evs if e['parent'].endswith('E000')),
            'rearms': len(rearms), 'open_at_end': len(evs) - len(rearms), 'rearm_kinds': kinds,
            'hys_decay_dependent': sum(1 for e in hysdd if e.get('decay_dependent')),
            'hys_no_apr_rebound': sum(1 for e in hysdd if e.get('no_apr_rebound')),
            'hys_no_rebound': sum(1 for e in hysdd if e.get('no_rebound')),
            'partial_rebound_median': med(reb), 'partial_rebound_p10': quantile(reb, 0.1),
            'partial_rebound_p90': quantile(reb, 0.9),
            'local_ref_events': len(loc),
            'local_ref_below_trailing_share': (sum(1 for e in loc if e['H_ev'] < e['H_trailing'] * (1 - EPS)) / len(loc)) if loc else None,
            'local_ref_to_trailing_median': med([e['H_ev'] / e['H_trailing'] for e in loc]),
            'init_below': T['info']['init_below'], 'init_reset_kind': T['info']['init_reset_kind'],
        }
    return out


def components(cells):
    out = {}
    for c in COMPONENTS:
        vals = [m[c] for m in cells if m[c] is not None]
        out[c] = med(vals) if len(vals) >= 18 else None
        out[c + '_cells'] = len(vals)
    sp = [m['cond_median_hit_days'] for m in cells if m['cond_median_hit_days'] is not None]
    out['speed'] = med(sp) if len(sp) >= 18 else None
    return out


def percentiles(values, higher_better=True):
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
    """SD01's score: mean of five percentiles; pessimistic 0 for an unavailable component; ties by higher C3, more baseline
    episodes, ticker."""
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


def placed_score(comp_ref, sym_comp):
    """The score a non-comparable symbol would have among a reference set (its percentiles computed with it inserted;
    the reference set's own ranks are untouched)."""
    ps = {}
    for c in COMPONENTS:
        vals = {k: v[c] for k, v in comp_ref.items()}
        vals['__X__'] = sym_comp[c]
        ps[c] = percentiles(vals)['__X__']
    return sum((p if p is not None else 0.0) for p in ps.values()) / len(COMPONENTS), ps


def consolidated(scores_by_det, weights, tiebreak):
    """Weighted mean of the detector scores; ties by `tiebreak(sym)` (a sortable key, smaller first)."""
    syms = sorted(next(iter(scores_by_det.values())))
    out = {s: sum(w * scores_by_det[d][s]['score'] for d, w in weights.items()) for s in syms}
    order = sorted(syms, key=lambda s: (-out[s], tiebreak(s)))
    return out, {s: i + 1 for i, s in enumerate(order)}, order


# ----------------------------------------------------------------------------------------------------------------------
# Liquidity (PROTOCOL.md §8)

def cohort_status(present, expected_all, expected_live):
    if expected_live == 0:
        return 'pre-inception'
    if present >= 0.9 * expected_all:
        return 'covered'
    if expected_live < expected_all:
        if present < 60:
            return 'inception-stub'
        if present >= 0.9 * expected_live:
            return 'covered-live'
    return 'insufficient'


def liquidity(s, entry_sessions, cohort_expected, folds, minute_available, scale=1.0, quality_ok=True, stale=False):
    """cohort_expected: {fold: (expected_all, expected_live)}. scale divides daily dollar turnover before thresholds
    (the frozen daily-proxy calibration; 1.0 for minute-derived turnover)."""
    cohorts = {}
    for fname, a, b in folds:
        idx = [i for i, d in enumerate(s.dates) if a <= d <= b]
        dv = [s.dollar[i] / scale for i in idx]
        ea, el = cohort_expected[fname]
        st = cohort_status(len(idx), ea, el)
        cohorts[fname] = {'sessions': len(idx), 'expected': ea, 'expected_live': el, 'status': st,
                          'median': med(dv), 'p10': quantile(dv, 0.1),
                          'share_below_5M': (sum(1 for x in dv if x < 5e6) / len(dv)) if dv else None}
    ev = [c for c in cohorts.values() if c['status'] in ('covered', 'covered-live')]
    insufficient = [f for f, c in cohorts.items() if c['status'] == 'insufficient']
    min_med = min(c['median'] for c in ev) if ev else None
    min_p10 = min(c['p10'] for c in ev) if ev else None
    daily30 = bool(ev) and all(c['median'] >= 30e6 and c['p10'] >= 5e6 for c in ev)
    sd01_primary = bool(ev) and all(c['median'] >= 20e6 and c['p10'] >= 5e6 for c in ev)
    veryhigh = bool(ev) and all(c['median'] >= 100e6 and c['p10'] >= 5e6 for c in ev)
    windows = []
    if minute_available:
        for i in sorted(set(entry_sessions)):
            d60, d30 = s.dv60[i], s.dv30[i]
            windows.append({'date': s.dates[i], 'dv60': d60, 'dv30': d30,
                            'ratio60': (PRINCIPAL / d60) if d60 else math.inf,
                            'ratio30': (PRINCIPAL / d30) if d30 else math.inf})
    nw = len(windows)
    over60 = sum(1 for w in windows if w['ratio60'] > 0.10)
    over30 = sum(1 for w in windows if w['ratio30'] > 0.10)
    minflag = nw >= 10 and over60 / nw > 0.25
    mininsuf = minute_available and nw < 10
    adverse_small = mininsuf and over60 > 0
    reasons = []
    if min_med is not None and min_med < 10e6:
        label = 'CLEAR FAIL'
        reasons.append('a covered cohort median < $10M')
    else:
        if insufficient:
            reasons.append('insufficient cohort coverage: ' + ','.join(insufficient))
        if not ev:
            reasons.append('no evaluable cohort')
        if not quality_ok:
            reasons.append('daily data confidence (QBLOCK)')
        if stale:
            reasons.append('materially stale data')
        if not daily30:
            reasons.append('a covered cohort median < $30M or P10 < $5M')
        base_ok = not insufficient and bool(ev) and quality_ok and not stale and daily30
        if not minute_available:
            label = 'DAILY-PASS' if base_ok else 'REVIEW'
            if base_ok:
                reasons.append('minute-unverified (daily-only source)')
        else:
            if minflag:
                reasons.append('MINFLAG (first-hour ratio > 10 % in > 25 % of ≥ 10 windows)')
            if mininsuf and not (veryhigh and not adverse_small):
                reasons.append('MININSUF (< 10 entry windows) without the very-high-turnover exception')
            if mininsuf and adverse_small:
                reasons.append('adverse first-hour evidence among < 10 windows')
            minute_ok = (not minflag) and (not mininsuf or (veryhigh and not adverse_small))
            label = 'CLEAR PASS' if (base_ok and minute_ok) else 'REVIEW'
            if label == 'CLEAR PASS' and mininsuf:
                reasons.append('MININSUF exception: every covered cohort median ≥ $100M, P10 ≥ $5M, no adverse evidence')
    return {
        'cohorts': cohorts, 'evaluated_cohorts': len(ev), 'insufficient_cohorts': insufficient, 'min_cohort_median': min_med,
        'min_cohort_p10': min_p10, 'daily30': daily30, 'sd01_primary_rule': sd01_primary, 'veryhigh': veryhigh,
        'pass_10M': (min_med is not None and min_med >= 10e6), 'pass_30M': (min_med is not None and min_med >= 30e6),
        'whole_median': med([x / scale for x in s.dollar]), 'whole_p10': quantile([x / scale for x in s.dollar], 0.1),
        'scale': scale, 'minute_available': minute_available,
        'windows': nw, 'windows_ratio60_over_10pct': over60, 'windows_ratio30_over_10pct': over30,
        'share_ratio60_over_10pct': (over60 / nw) if nw else None,
        'median_ratio60': med([w['ratio60'] for w in windows if math.isfinite(w['ratio60'])]),
        'p90_ratio60': quantile([w['ratio60'] for w in windows if math.isfinite(w['ratio60'])], 0.9),
        'median_ratio30': med([w['ratio30'] for w in windows if math.isfinite(w['ratio30'])]),
        'zero_turnover_windows': sum(1 for w in windows if not math.isfinite(w['ratio60'])),
        'MINFLAG': minflag, 'MININSUF': mininsuf, 'label': label, 'reasons': reasons,
    }


def sd01_label(lq):
    """SD01's label rule recomputed on SD02 cohorts (continuity column): CLEAR FAIL < $10M; CLEAR PASS = primary rule
    ($20M/$5M) + every cohort ≥ $30M + no MINFLAG/MININSUF (minute data); else REVIEW."""
    if lq['min_cohort_median'] is not None and lq['min_cohort_median'] < 10e6:
        return 'CLEAR FAIL'
    if not lq['minute_available']:
        return 'n/a (daily-only)'
    if lq['sd01_primary_rule'] and lq['pass_30M'] and not lq['MINFLAG'] and not lq['MININSUF']:
        return 'CLEAR PASS'
    return 'REVIEW'


# ----------------------------------------------------------------------------------------------------------------------
# Data quality from adjusted series

def overnight_moves(s, threshold=0.15):
    return [{'date': s.dates[i], 'move': s.O[i] / s.C[i - 1] - 1} for i in range(1, s.N)
            if abs(s.O[i] / s.C[i - 1] - 1) >= threshold]


def unexplained_split_gaps(s, threshold=0.3):
    out = []
    for i in range(1, s.N):
        ratio = s.O[i] / s.C[i - 1]
        if ratio < 1 - threshold or ratio > 1 / (1 - threshold):
            out.append({'date': s.dates[i], 'ratio': ratio})
    return out


def ohlc_inconsistent(s):
    return [s.dates[i] for i in range(s.N)
            if s.Hi[i] < max(s.O[i], s.C[i]) * (1 - 1e-9) or s.Lo[i] > min(s.O[i], s.C[i]) * (1 + 1e-9)]


# ----------------------------------------------------------------------------------------------------------------------
# Combination counts (PROTOCOL.md §12): 1–5 securities

def comb(n, k):
    return math.comb(n, k)


def config_counts(n, m=1, kmax=5):
    by_k = {k: comb(n, k) for k in range(1, min(kmax, n) + 1)}
    return {'sets': sum(by_k.values()), 'by_k': by_k, 'standalone': by_k.get(1, 0),
            'multi': sum(v for k, v in by_k.items() if k >= 2),
            'configs': sum(v * m ** k for k, v in by_k.items()),
            'configs_by_k': {k: v * m ** k for k, v in by_k.items()},
            'configs_multi': sum(v * m ** k for k, v in by_k.items() if k >= 2)}


def enumerate_configs(n, m=1, kmax=5):
    from itertools import combinations, product
    sets = configs = 0
    for k in range(1, min(kmax, n) + 1):
        for _ in combinations(range(n), k):
            sets += 1
            configs += sum(1 for _ in product(range(m), repeat=k))
    return sets, configs
