#!/usr/bin/env python3
"""MSD1 SD02 — charts (presentation only; PROTOCOL.md §14; departure DP1 authorized by brief §7). Reads the SD02 daily
tables and frozen outputs; writes SVG files and charts/INDEX.md. Never changes a metric, label, rank or rule.

  python3 -I -B tools/multi-security-d1-pool/sd02/charts.py <repoRoot>

Palette (dataviz reference instance): categorical slots 1–3 (validated all-pairs in both modes) = R-H blue, HYS orange,
APR aqua; sequential blue ramp for grids; text in ink tokens; light and dark surfaces via prefers-color-scheme.
Identity is never colour alone: legends, direct labels and marker shapes (R-H ▲, HYS ■, APR ●); <title> hover text on marks.
"""
import bisect, csv, gzip, io, json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd02 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery02'
REF = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')
STYLE = """<style>
.s{--surface:#fcfcfb;--ink:#0b0b0b;--ink2:#52514e;--muted:#8a8984;--grid:#e6e5e1;--rh:#2a78d6;--hys:#eb6834;--apr:#1baf7a;--ref:#6250d6}
@media (prefers-color-scheme: dark){.s{--surface:#1a1a19;--ink:#f0efec;--ink2:#c3c2b7;--muted:#8f8e86;--grid:#33322f;--rh:#3987e5;--hys:#d95926;--apr:#199e70;--ref:#9085e9}}
.s text{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;fill:var(--ink)}
.t{font-size:15px;font-weight:600}.st{font-size:11px;fill:var(--ink2)}.ax{font-size:10px;fill:var(--ink2)}.lb{font-size:10.5px}
.g{stroke:var(--grid);stroke-width:1}.bg{fill:var(--surface)}
.l-rh{stroke:var(--rh)}.l-hys{stroke:var(--hys)}.l-apr{stroke:var(--apr)}.l-px{stroke:var(--ink2)}
.f-rh{fill:var(--rh)}.f-hys{fill:var(--hys)}.f-apr{fill:var(--apr)}.f-ink{fill:var(--ink)}
.ring{stroke:var(--surface);stroke-width:2}
</style>"""
SEQ = ['#cde2fb', '#b7d3f6', '#9ec5f4', '#86b6ef', '#6da7ec', '#5598e7', '#3987e5', '#2a78d6', '#256abf', '#1c5cab',
       '#184f95', '#104281', '#0d366b']
MODE_CLS = {'RH': 'rh', 'HYS': 'hys', 'APR': 'apr'}
MODE_NAME = {'RH': 'R-H (full recovery)', 'HYS': 'HYS (hysteresis)', 'APR': 'APR (actual partial recovery)'}


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" class="s" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
            f'role="img" aria-label="{esc(title)}">{STYLE}<rect class="bg" width="{w}" height="{h}"/>{body}</svg>\n')


def jload(p):
    with open(p) as f:
        return json.load(f)


def marker(kind, x, y, cls, hollow=False, tip=''):
    t = f'<title>{esc(tip)}</title>' if tip else ''
    fill = f'fill="none" stroke-width="2" class="l-{cls}"' if hollow else f'class="f-{cls} ring"'
    if kind == 'RH':
        p = f'{x:.1f},{y - 6:.1f} {x - 5.5:.1f},{y + 4:.1f} {x + 5.5:.1f},{y + 4:.1f}'
        return f'<polygon points="{p}" {fill}>{t}</polygon>'
    if kind == 'HYS':
        return f'<rect x="{x - 4.5:.1f}" y="{y - 4.5:.1f}" width="9" height="9" rx="1.5" {fill}>{t}</rect>'
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4.8" {fill}>{t}</circle>'


def legend_modes(x, y, suffix='trigger', rearm=True):
    out = []
    for k, m in enumerate(A.MODES):
        xx = x + k * 210
        out.append(marker(m, xx, y, MODE_CLS[m]) + f'<text class="lb" x="{xx + 10}" y="{y + 4}">{MODE_NAME[m]} {suffix}</text>')
    if not rearm:
        return ''.join(out)
    out.append(marker('APR', x + 630, y, 'apr', hollow=True) + f'<text class="lb" x="{x + 640}" y="{y + 4}">observed rearm (hollow)</text>')
    return ''.join(out)


def years_axis(x0, x1, y0, y1, d0, d1, step=1):
    out = []
    for yr in range(int(d0[:4]), int(d1[:4]) + 1, step):
        o = A.ordinal(f'{yr}-01-01')
        if o < A.ordinal(d0) or o > A.ordinal(d1):
            continue
        x = x0 + (o - A.ordinal(d0)) / (A.ordinal(d1) - A.ordinal(d0)) * (x1 - x0)
        out.append(f'<line class="g" x1="{x:.1f}" x2="{x:.1f}" y1="{y0}" y2="{y1}"/>'
                   f'<text class="ax" x="{x + 2:.1f}" y="{y1 + 11}">{"" if step > 1 and yr % 2 else str(yr)[2:] if step == 1 and x1 - x0 < 300 else yr}</text>')
    return ''.join(out)


def series(root, sym, src):
    return A.load_daily(os.path.join(root, SD, 'cache', 'daily', f'{sym}.csv'), sym, source=src)


# ----------------------------------------------------------------------------------------------------------------------

def price_multiples(root, syms, src, name, title, cols=6):
    rows = math.ceil(len(syms) / cols)
    pw, ph, mx, my = 190, 118, 46, 34
    W, H = cols * pw + 40, rows * (ph + my) + 92
    ser = {s: series(root, s, src[s]) for s in syms}
    lo = min(min(c / ser[s].C[0] for c in ser[s].C) for s in syms)
    hi = max(max(c / ser[s].C[0] for c in ser[s].C) for s in syms)
    llo, lhi = math.log(lo * 100), math.log(hi * 100)
    d0, d1 = '2016-01-04', max(ser[s].dates[-1] for s in syms)
    body = [f'<text class="t" x="20" y="26">{esc(title)}</text>',
            f'<text class="st" x="20" y="44">Split-adjusted price-only closes, each rebased to 100 at its own first session; one '
                f'shared log scale ({100 * lo:.0f}–{100 * hi:.0f}); x = 2016 → {d1}. Dashed = 100.</text>']
    ticks = [v for v in (10, 25, 50, 100, 400, 1600, 6400, 25600) if llo <= math.log(v) <= lhi]
    for k, s in enumerate(syms):
        r, c = divmod(k, cols)
        x0, y0 = 20 + c * pw + mx - 20, 64 + r * (ph + my)
        x1, y1 = x0 + pw - mx, y0 + ph - 14
        X = lambda o: x0 + (o - A.ordinal(d0)) / (A.ordinal(d1) - A.ordinal(d0)) * (x1 - x0)
        Y = lambda v: y1 - (math.log(v) - llo) / (lhi - llo) * (y1 - y0)
        body.append(years_axis(x0, x1, y0, y1, d0, d1, step=2))
        for v in ticks:
            body.append(f'<line class="g" x1="{x0}" x2="{x1}" y1="{Y(v):.1f}" y2="{Y(v):.1f}"'
                        f'{" stroke-dasharray=\"3 3\"" if v == 100 else ""}/>')
            if c == 0:
                body.append(f'<text class="ax" x="{x0 - 4}" y="{Y(v) + 3:.1f}" text-anchor="end">{v}</text>')
        sr = ser[s]
        step = max(1, sr.N // 400)
        pts = ' '.join(f'{X(sr.day[i]):.1f},{Y(100 * sr.C[i] / sr.C[0]):.1f}' for i in range(0, sr.N, step))
        cls = 'l-apr' if s in REF else 'l-rh'
        body.append(f'<polyline fill="none" class="{cls}" stroke-width="1.4" points="{pts}"><title>{esc(s)}: {sr.dates[0]} → '
                    f'{sr.dates[-1]}, last {100 * sr.C[-1] / sr.C[0]:.0f}</title></polyline>')
        body.append(f'<text class="lb" x="{x0}" y="{y0 - 4}" font-weight="600">{esc(s)}</text>'
                    f'<text class="ax" x="{x1}" y="{y0 - 4}" text-anchor="end">{sr.dates[0][:7]} → {100 * sr.C[-1] / sr.C[0]:.0f}</text>')
    body.append(f'<text class="st" x="20" y="{H - 12}">Aqua = one of the six reference names (DE, DIS, GDX, ITB, IYT, VGT); '
                f'blue = other names. Each label gives the first month and the last rebased value. Context only: appreciation is not a ranking component.</text>')
    return name, svg(W, H, ''.join(body), title)


def overlay(root, syms, src, name, title):
    W, H = 900, 420
    x0, x1, y0, y1 = 64, 860, 70, 370
    ser = {s: series(root, s, src[s]) for s in syms}
    d0 = max(ser[s].dates[0] for s in syms)
    d1 = max(ser[s].dates[-1] for s in syms)
    norm = {}
    for s in syms:
        i0 = bisect.bisect_left(ser[s].dates, d0)
        norm[s] = [(ser[s].day[i], 100 * ser[s].C[i] / ser[s].C[i0]) for i in range(i0, ser[s].N)]
    lo = min(v for s in syms for _, v in norm[s])
    hi = max(v for s in syms for _, v in norm[s])
    X = lambda o: x0 + (o - A.ordinal(d0)) / (A.ordinal(d1) - A.ordinal(d0)) * (x1 - x0)
    Y = lambda v: y1 - (math.log(v) - math.log(lo)) / (math.log(hi) - math.log(lo)) * (y1 - y0)
    body = [f'<text class="t" x="20" y="26">{esc(title)}</text>',
            f'<text class="st" x="20" y="44">Log scale; each rebased to 100 at {d0}; split-adjusted, price-only (no dividends). '
            f'Context only: appreciation is not a ranking component.</text>', years_axis(x0, x1, y0, y1, d0, d1)]
    for v in (25, 50, 100, 200, 400, 800, 1600, 3200):
        if lo <= v <= hi:
            body.append(f'<line class="g" x1="{x0}" x2="{x1}" y1="{Y(v):.1f}" y2="{Y(v):.1f}"/>'
                        f'<text class="ax" x="{x0 - 6}" y="{Y(v) + 3:.1f}" text-anchor="end">{v}</text>')
    for k, s in enumerate(syms):
        cls = ('rh', 'hys', 'apr')[k]
        pts = ' '.join(f'{X(o):.1f},{Y(v):.1f}' for o, v in norm[s][::2])
        body.append(f'<polyline fill="none" class="l-{cls}" stroke-width="2" points="{pts}"><title>{esc(s)}</title></polyline>')
        o, v = norm[s][-1]
        body.append(f'<text class="lb" x="{x1 + 4}" y="{Y(v) + 4:.1f}">{esc(s)} {v:.0f}</text>')
        body.append(f'<rect x="{x0 + k * 110}" y="{y1 + 26}" width="14" height="3" rx="1" class="f-{cls}"/>'
                    f'<text class="lb" x="{x0 + k * 110 + 18}" y="{y1 + 31}">{esc(s)}</text>')
    return name, svg(W + 40, H, ''.join(body), title)


def episodes_for(s):
    """Deterministic episode rule (PROTOCOL.md §14) on the APR detector, L = 60, R1 cell (5 % / 5 % / 30 d)."""
    folds = A.folds_sd02(s.dates[-1])
    res = A.analyze_symbol(s, L=60, mode='APR', folds=folds, thetas=(0.05, 0.10))
    oc5 = [(ev, oc, A.cell_event(s, oc, 0.05, 30)) for ev, oc in res['thetas'][0.05]['oc'] if oc['e'] is not None]
    picks = []
    hits = sorted([x for x in oc5 if x[2]['cls'] == 'hit'], key=lambda x: (x[2]['hit_days'], x[0]['i']))
    if hits:
        picks.append(('a', 'median-speed success (R1 hit with the median hit days)', hits[(len(hits) - 1) // 2]))
    comp = [x for x in oc5 if x[2]['path_mae'] is not None and x[2]['cls'] in ('hit', 'fail')]
    if comp:
        picks.append(('b', 'worst path MAE (R1 complete event)', min(comp, key=lambda x: (x[2]['path_mae'], x[0]['i']))))
    for tag, yr in (('c', '2020'), ('d', '2022')):
        e10 = [(ev, oc) for ev, oc in res['thetas'][0.10]['oc'] if s.dates[ev['i']][:4] == yr and oc['e'] is not None]
        if e10:
            ev, oc = e10[0]
            picks.append((tag, f'first 10 % APR event of {yr}', (ev, oc, A.cell_event(s, oc, 0.05, 30))))
    rec = [x for x in oc5 if s.dates[x[0]['i']] >= '2025-01-01']
    if rec:
        picks.append(('e', 'first R1 APR event from 2025-01-01', rec[0]))
    return picks


def episode_chart(root, sym, src):
    s = series(root, sym, src)
    folds = A.folds_sd02(s.dates[-1])
    picks = episodes_for(s)
    allev = {}
    for m in A.MODES:
        r = A.analyze_symbol(s, L=60, mode=m, folds=folds, thetas=(0.05,))
        allev[m] = r['thetas'][0.05]['events']
    H_tr = A.trailing_high(s.C, 60)
    pw, ph = 880, 150
    W, H = pw + 60, 102 + len(picks) * (ph + 58) + 10
    body = [f'<text class="t" x="20" y="26">{esc(sym)} — representative recovery episodes (deterministic rule; no hindsight bottoms)</text>',
            '<text class="st" x="20" y="42">Daily closes; dashed = trailing 60-close high (previous closes only); markers = 5 % triggers of the three '
            'detectors and their observed rearms.</text>',
            '<text class="st" x="20" y="56">Dotted aqua line = entry (next open); solid aqua line = exit (the open after the APR R1 exit '
            'signal). Proxy net on a $100k slot, 5 bps/side, 11 % interest — not a D1 result.</text>',
            legend_modes(28, 76)]
    for k, (tag, label, (ev, oc, ce)) in enumerate(picks):
        i = ev['i']
        x_end = ce['trade']['x'] if ce['trade'] else s.N - 1
        a = max(0, i - 40)
        b = min(s.N - 1, max(x_end, ev.get('rearm') or 0) + 15)
        y0 = 102 + k * (ph + 58) + 22
        y1 = y0 + ph
        x0, x1 = 60, pw
        vals = [s.C[j] for j in range(a, b + 1)] + [H_tr[j] for j in range(a, b + 1) if H_tr[j] is not None]
        lo, hi = min(vals) * 0.99, max(vals) * 1.01
        X = lambda j: x0 + (j - a) / max(1, b - a) * (x1 - x0)
        Y = lambda v: y1 - (v - lo) / (hi - lo) * (y1 - y0)
        out = ''
        if ce['trade']:
            nt = ce['trade']['net']
            outcome = f"exit {s.dates[ce['trade']['x']]}, {ce['trade']['days']} d, proxy net {'−' if nt < 0 else ''}${abs(nt):,.0f}"
        else:
            outcome = 'open at the last session (censored)'
        body.append(f'<text class="lb" x="{x0}" y="{y0 - 8}" font-weight="600">({tag}) {esc(label)}: trigger {s.dates[i]} '
                    f'({ev["ref_kind"]} ref {ev["H_ev"]:.2f}), class {ce["cls"]}, {esc(outcome)}</text>')
        for v in (lo + (hi - lo) * q for q in (0.0, 0.5, 1.0)):
            body.append(f'<line class="g" x1="{x0}" x2="{x1}" y1="{Y(v):.1f}" y2="{Y(v):.1f}"/>'
                        f'<text class="ax" x="{x0 - 4}" y="{Y(v) + 3:.1f}" text-anchor="end">{v:.2f}</text>')
        stp = max(1, (b - a) // 6)
        for j in range(a + stp // 2, b + 1, stp):
            body.append(f'<text class="ax" x="{X(j):.1f}" y="{y1 + 12}" text-anchor="middle">{s.dates[j]}</text>')
        ht = ' '.join(f'{X(j):.1f},{Y(H_tr[j]):.1f}' for j in range(a, b + 1) if H_tr[j] is not None)
        body.append(f'<polyline fill="none" class="l-px" stroke-width="1" stroke-dasharray="4 3" points="{ht}"/>')
        px = ' '.join(f'{X(j):.1f},{Y(s.C[j]):.1f}' for j in range(a, b + 1))
        body.append(f'<polyline fill="none" class="l-px" stroke-width="1.6" points="{px}"><title>{esc(sym)} closes</title></polyline>')
        for m in A.MODES:
            for e in allev[m]:
                if a <= e['i'] <= b:
                    body.append(marker(m, X(e['i']), Y(s.C[e['i']]) + (8 if m == 'HYS' else -8 if m == 'RH' else 0), MODE_CLS[m],
                                       tip=f"{m} trigger {s.dates[e['i']]} close {s.C[e['i']]:.2f} ref {e['H_ev']:.2f}"))
                r = e.get('rearm')
                if r is not None and a <= r <= b:
                    body.append(marker(m, X(r), Y(s.C[r]), MODE_CLS[m], hollow=True,
                                       tip=f"{m} rearm {s.dates[r]} ({e['rearm_kind']}, rebound {100 * e['rebound']:.1f} %)"))
        e = oc['e']
        body.append(f'<line class="l-apr" stroke-width="2" x1="{X(e):.1f}" x2="{X(e):.1f}" y1="{y1}" y2="{y0}" stroke-dasharray="2 2">'
                    f'<title>entry {s.dates[e]} at open {s.O[e]:.2f}</title></line>')
        if ce['trade']:
            xx = ce['trade']['x']
            body.append(f'<line class="l-apr" stroke-width="2" x1="{X(xx):.1f}" x2="{X(xx):.1f}" y1="{y1}" y2="{y0}">'
                        f'<title>exit {s.dates[xx]} at open {s.O[xx]:.2f}</title></line>')
    return f'episodes-{sym}.svg', svg(W, H, ''.join(body), f'{sym} representative episodes')


def heatmap_chart(root, sym, grid_rows):
    """Recovery probability (hits ÷ (hits + fails)) over θ × τ at h = 30 d, per detector, with counts."""
    W, H = 1010, 330
    cw, chh = 42, 30
    body = [f'<text class="t" x="20" y="26">{esc(sym)} — recovery probability by trigger θ and target τ (h = 30 calendar days, L = 60)</text>',
            '<text class="st" x="20" y="44">Cell = hits ÷ (hits + fails) with hits/(hits+fails) below; censored events excluded; '
            'blank = no complete event. Darker = higher probability (one blue ramp, 0 → 1).</text>']
    for k, m in enumerate(A.MODES):
        ox, oy = 70 + k * 320, 84
        body.append(f'<text class="lb" x="{ox}" y="{oy - 12}" font-weight="600">{MODE_NAME[m]}</text>')
        for a_, u in enumerate(A.TAUS):
            body.append(f'<text class="ax" x="{ox + a_ * cw + cw / 2:.0f}" y="{oy + len(A.THETAS) * chh + 14}" '
                        f'text-anchor="middle">{A.pct_label(u)}%</text>')
        for b_, t in enumerate(A.THETAS):
            body.append(f'<text class="ax" x="{ox - 6}" y="{oy + b_ * chh + chh / 2 + 3:.0f}" text-anchor="end">θ {A.pct_label(t)}%</text>')
            for a_, u in enumerate(A.TAUS):
                r = grid_rows.get((m, t, u))
                x, y = ox + a_ * cw, oy + b_ * chh
                if not r or (r['hits'] + r['fails']) == 0:
                    body.append(f'<rect x="{x + 1}" y="{y + 1}" width="{cw - 2}" height="{chh - 2}" rx="3" class="bg" stroke="var(--grid)"/>')
                    continue
                p = r['hits'] / (r['hits'] + r['fails'])
                col = SEQ[min(len(SEQ) - 1, int(p * (len(SEQ) - 1) + 0.5))]
                ink = '#ffffff' if p > 0.55 else '#0b0b0b'
                body.append(f'<rect x="{x + 1}" y="{y + 1}" width="{cw - 2}" height="{chh - 2}" rx="3" fill="{col}">'
                            f'<title>{m} θ {A.pct_label(t)} % τ {A.pct_label(u)} %: {r["hits"]}/{r["hits"] + r["fails"]} '
                            f'({r["censored"]} censored)</title></rect>'
                            f'<text x="{x + cw / 2:.0f}" y="{y + 13}" font-size="9.5" text-anchor="middle" style="fill:{ink}">{p:.2f}</text>'
                            f'<text x="{x + cw / 2:.0f}" y="{y + 24}" font-size="8" text-anchor="middle" style="fill:{ink}">{r["hits"]}/{r["hits"] + r["fails"]}</text>')
    body.append(f'<text class="st" x="20" y="{H - 14}">Columns: target τ from the next-open entry (2–15 %); rows: trigger θ. Counts are events, not '
                f'independent observations (nested thresholds and recurring local cycles share parent episodes).</text>')
    return f'grid-{sym}.svg', svg(W, H, ''.join(body), f'{sym} recovery probability grids')


def rank_dots(table, name, title, syms):
    rows = [r for r in table if r['symbol'] in syms]
    rows.sort(key=lambda r: (r['cons_rank'] is None, r['cons_rank'] or r.get('would_be_rank') or 999))
    n_main = max(r['cons_rank'] or 0 for r in table)
    W, H = 900, 80 + 20 * len(rows) + 40
    x0, x1 = 120, 860
    X = lambda k: x0 + (k - 1) / (n_main - 1) * (x1 - x0)
    body = [f'<text class="t" x="20" y="26">{esc(title)}</text>',
            '<text class="st" x="20" y="44">Rank among the MAIN group (1 = best). Coloured markers = each detector\'s own rank; '
            'black bar = consolidated rank (1/3 each). Spread = detector disagreement.</text>', legend_modes(130, 62, 'rank', rearm=False)]
    for v in (1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100):
        if v <= n_main:
            body.append(f'<line class="g" x1="{X(v):.1f}" x2="{X(v):.1f}" y1="76" y2="{H - 34}"/>'
                        f'<text class="ax" x="{X(v):.1f}" y="{H - 22}" text-anchor="middle">{v}</text>')
    for k, r in enumerate(rows):
        y = 86 + 20 * k
        lab = f"{r['symbol']}" + ('' if r['cons_rank'] else ' (non-MAIN)')
        body.append(f'<text class="lb" x="{x0 - 8}" y="{y + 4}" text-anchor="end"{" font-weight=\"600\"" if r["symbol"] in REF else ""}>{esc(lab)}</text>')
        rk = [r[m].get('rank') or r[m].get('would_be_rank') for m in A.MODES]
        body.append(f'<line class="g" x1="{X(min(rk)):.1f}" x2="{X(max(rk)):.1f}" y1="{y}" y2="{y}" stroke-width="2"/>')
        for m, v in zip(A.MODES, rk):
            body.append(marker(m, X(v), y, MODE_CLS[m], tip=f"{r['symbol']} {m} rank {v}"))
        c = r['cons_rank'] or r.get('would_be_rank')
        body.append(f'<rect x="{X(c) - 1.5:.1f}" y="{y - 7}" width="3" height="14" class="f-ink"><title>{esc(r["symbol"])} consolidated '
                    f'{"rank" if r["cons_rank"] else "would-be rank"} {c}</title></rect>')
    return name, svg(W, H, ''.join(body), title)


def sd01_vs_sd02(table, bridge, name):
    sd01 = bridge['sd01_rank']
    b3 = bridge['consolidated']['B3-cons-full67']
    syms = sorted(sd01, key=lambda k: b3[k])
    W, H = 900, 96 + 14 * len(syms) + 40
    n = 67
    x0, x1 = 90, 860
    X = lambda k: x0 + (k - 1) / (n - 1) * (x1 - x0)
    body = ['<text class="t" x="20" y="26">SD01 rank → SD02 consolidated rank, the same 67 names (B0 → B3)</text>',
            '<text class="st" x="20" y="44">Hollow blue = SD01 (R-H, D24 2016–2024); aqua = SD02 consolidated (1/3 R-H, HYS, APR; '
            'initial-crossing rule; full history to 2026-12-08), percentiles among the same 67.</text>',
            '<text class="st" x="20" y="58">Ranks in the expanded 102-name universe (step B4) are in the REPORT.md bridge table.</text>']
    for v in (1, 10, 20, 30, 40, 50, 60, 67):
        body.append(f'<line class="g" x1="{X(v):.1f}" x2="{X(v):.1f}" y1="72" y2="{H - 34}"/>'
                    f'<text class="ax" x="{X(v):.1f}" y="{H - 22}" text-anchor="middle">{v}</text>')
    for k, s in enumerate(syms):
        y = 82 + 14 * k
        a, b = sd01[s], b3[s]
        body.append(f'<text class="ax" x="{x0 - 6}" y="{y + 3}" text-anchor="end"{" font-weight=\"700\"" if s in REF else ""}>{esc(s)}</text>'
                    f'<line class="l-px" x1="{X(a):.1f}" x2="{X(b):.1f}" y1="{y}" y2="{y}" stroke-width="1"/>'
                    f'<circle cx="{X(a):.1f}" cy="{y}" r="3.5" fill="none" class="l-rh" stroke-width="1.6"><title>{s} SD01 #{a}</title></circle>'
                    f'<circle cx="{X(b):.1f}" cy="{y}" r="3.5" class="f-apr ring"><title>{s} SD02 (among 67) #{b}</title></circle>')
    return name, svg(W, H, ''.join(body), 'SD01 vs SD02 ranks')


def productivity(table, name, syms):
    rows = [r for r in table if r['symbol'] in syms]
    rows.sort(key=lambda r: (r['cons_rank'] is None, r['cons_rank'] or 999))
    vals = [r[m]['C'].get('C3') for r in rows for m in A.MODES if r[m]['C'].get('C3') is not None]
    lo, hi = min(0.0, min(vals)), max(vals)
    W, H = 900, 80 + 30 * len(rows) + 50
    x0, x1 = 110, 860
    X = lambda v: x0 + (v - lo) / (hi - lo) * (x1 - x0)
    body = ['<text class="t" x="20" y="26">Economic productivity C3 — proxy net $ per occupied day (median of the 36 central cells)</text>',
            '<text class="st" x="20" y="44">Per $100,000 non-compounding slot, 5 bps per side, 11 % simple interest; a raw-price proxy, '
            'not a D1 profit. Blank = component unavailable (too few complete trades).</text>']
    for k, m in enumerate(A.MODES):
        body.append(f'<rect x="{x0 + k * 200}" y="58" width="12" height="8" rx="2" class="f-{MODE_CLS[m]}"/>'
                    f'<text class="lb" x="{x0 + k * 200 + 16}" y="66">{MODE_NAME[m]}</text>')
    step = 10 if hi - lo < 120 else 25
    v = math.ceil(lo / step) * step
    while v <= hi:
        body.append(f'<line class="g" x1="{X(v):.1f}" x2="{X(v):.1f}" y1="76" y2="{H - 40}"/>'
                    f'<text class="ax" x="{X(v):.1f}" y="{H - 28}" text-anchor="middle">{'−' if v < 0 else ''}${abs(v):.0f}</text>')
        v += step
    for k, r in enumerate(rows):
        y = 82 + 30 * k
        body.append(f'<text class="lb" x="{x0 - 8}" y="{y + 13}" text-anchor="end"{" font-weight=\"600\"" if r["symbol"] in REF else ""}>{esc(r["symbol"])}</text>')
        for j, m in enumerate(A.MODES):
            c3 = r[m]['C'].get('C3')
            if c3 is None:
                continue
            a, b = sorted((X(0), X(c3)))
            body.append(f'<rect x="{a:.1f}" y="{y + j * 8}" width="{max(1, b - a):.1f}" height="6" rx="2" class="f-{MODE_CLS[m]}">'
                        f'<title>{r["symbol"]} {m}: ${c3:.1f}/day</title></rect>')
    return name, svg(W, H, ''.join(body), 'productivity')


def overlap_matrix(root, syms, name):
    p = os.path.join(root, SD, 'results', 'complementarity', 'APR-theta5-w1-lift.csv.gz')
    with gzip.open(p, 'rt') as f:
        rows = list(csv.DictReader(f))
    m = {r['A\\B']: r for r in rows}
    n = len(syms)
    cs = 26
    W, H = max(900, 140 + n * cs + 40), 150 + n * cs + 60
    body = ['<text class="t" x="20" y="26">Pairwise co-trigger lift (APR, θ = 5 %, ±1 session) — proposed tiers</text>',
            '<text class="st" x="20" y="44">Lift = observed share of the row name\'s triggers with a column-name trigger within ±1 '
            'session ÷ the share expected under independence.</text>',
            '<text class="st" x="20" y="58">1 = independent; darker = more synchronized. Descriptive only: low overlap is not '
            'evidence of pooled profitability.</text>']
    vals = [float(m[a][b]) for a in syms for b in syms if a != b and m[a].get(b)]
    hi = max(vals) if vals else 1
    for i, a in enumerate(syms):
        body.append(f'<text class="ax" x="132" y="{140 + i * cs + cs / 2 + 3:.0f}" text-anchor="end">{esc(a)}</text>')
        body.append(f'<text class="ax" x="{140 + i * cs + cs / 2:.0f}" y="132" text-anchor="start" '
                    f'transform="rotate(-60 {140 + i * cs + cs / 2:.0f} 132)">{esc(a)}</text>')
        for j, b in enumerate(syms):
            x, y = 140 + j * cs, 140 + i * cs
            if a == b or not m[a].get(b):
                continue
            v = float(m[a][b])
            col = SEQ[min(len(SEQ) - 1, int(v / hi * (len(SEQ) - 1) + 0.5))]
            body.append(f'<rect x="{x + 1}" y="{y + 1}" width="{cs - 2}" height="{cs - 2}" rx="3" fill="{col}">'
                        f'<title>{a} → {b}: lift {v:.1f}</title></rect>'
                        f'<text x="{x + cs / 2:.0f}" y="{y + cs / 2 + 3:.0f}" font-size="8" text-anchor="middle" '
                        f'style="fill:{"#ffffff" if v / hi > 0.5 else "#0b0b0b"}">{v:.0f}</text>')
    return name, svg(W, H, ''.join(body), 'overlap matrix')


def main(root):
    sc = jload(os.path.join(root, SD, 'results', 'scores', 'scores.json'))
    cand = jload(os.path.join(root, SD, 'results', 'candidates', 'candidates.json'))
    bridge = jload(os.path.join(root, SD, 'results', 'bridge', 'decomposition.json'))
    table = sc['table']
    src = {r['symbol']: r['source'] for r in table}
    main_rows = sorted([r for r in table if r['cons_rank']], key=lambda r: r['cons_rank'])
    top10 = [r['symbol'] for r in main_rows[:10]]
    charted = list(dict.fromkeys(top10 + [s for s in REF if s in src]))
    out = os.path.join(root, SD, 'charts')
    os.makedirs(out, exist_ok=True)
    made = []

    def put(nm, text, caption):
        with open(os.path.join(out, nm), 'w') as f:
            f.write(text)
        made.append((nm, caption))
    # 1. small multiples of every analyzed name (pages of 24, consolidated order then non-MAIN)
    order = [r['symbol'] for r in main_rows] + sorted(r['symbol'] for r in table if not r['cons_rank'])
    for p in range(0, len(order), 24):
        nm, t = price_multiples(root, order[p:p + 24], src, f'prices-{p // 24 + 1}.svg',
                                f'Normalized prices — names {p + 1}–{min(len(order), p + 24)} of {len(order)} (consolidated order; non-MAIN last)')
        put(nm, t, f'Normalized price small multiples, names {p + 1}–{min(len(order), p + 24)} (log scale shared within the page)')
    nm, t = price_multiples(root, charted, src, 'prices-charted.svg', 'Normalized prices — consolidated top 10 and the six reference names')
    put(nm, t, 'Normalized prices of the charted names (top 10 + references)')
    # 2. overlays (≤ 3 series each: validated all-pairs slots)
    for k, grp in enumerate((top10[:3], ['DE', 'GDX', 'VGT'], ['DIS', 'ITB', 'IYT'])):
        grp = [g for g in grp if g in src]
        nm, t = overlay(root, grp, src, f'overlay-{k + 1}.svg', 'Overlay: ' + ', '.join(grp))
        put(nm, t, 'Overlay of ' + ', '.join(grp) + ' (log, rebased at the common first session)')
    # 3. episodes and 4. grids
    gridrows = {}
    for m in A.MODES:
        with gzip.open(os.path.join(root, SD, 'results', 'grid', f'{m}-cells.csv.gz'), 'rt') as f:
            for r in csv.DictReader(f):
                if r['symbol'] in charted and r['h'] == '30':
                    gridrows.setdefault(r['symbol'], {})[(m, float(r['theta']), float(r['tau']))] = {
                        'hits': int(r['hits']), 'fails': int(r['fails']), 'censored': int(r['censored'])}
    for s in charted:
        nm, t = episode_chart(root, s, src[s])
        put(nm, t, f'{s}: deterministic representative episodes (a)–(e) with all detectors\' triggers and rearms')
        nm, t = heatmap_chart(root, s, gridrows.get(s, {}))
        put(nm, t, f'{s}: recovery-probability grids θ × τ at h = 30 d with counts, per detector')
    # 5. ranks
    tiers = cand['tierA_core'] + cand['tierA_ext'] + cand['tierB']
    focus = list(dict.fromkeys([r['symbol'] for r in main_rows[:30]] + [s for s in REF if s in src] + tiers))
    nm, t = rank_dots(table, 'ranks-detectors.svg', 'Detector ranks vs consolidated rank — consolidated top 30 and references', focus)
    put(nm, t, 'Per-detector and consolidated ranks (disagreement)')
    nm, t = sd01_vs_sd02(table, bridge, 'ranks-sd01-sd02.svg')
    put(nm, t, 'SD01 rank vs SD02 consolidated rank among the same 67 names (bridge B0 → B3)')
    nm, t = productivity(table, 'productivity.svg', focus)
    put(nm, t, 'Productivity C3 per detector (proxy net $ per occupied day)')
    nm, t = overlap_matrix(root, tiers or top10, 'overlap-tiers.svg')
    put(nm, t, 'Pairwise co-trigger lift (APR 5 %, ±1 session) among the proposed tiers')
    idx = ['# MSD1-SD02 — chart index (supplementary; Markdown tables are the decision surface)', '',
           'Charts authorized by the SD02 brief §7 (departure DP1). SVG; light/dark via prefers-color-scheme; hover titles on marks. '
           'Detectors: R-H blue ▲, HYS orange ■, APR aqua ●; hollow = observed rearm. Episode rule: PROTOCOL.md §14.', '',
           '| # | File | Content |', '|---|---|---|']
    for k, (nm, cap) in enumerate(made, 1):
        idx.append(f'| {k} | [{nm}]({nm}) | {cap} |')
    with open(os.path.join(out, 'INDEX.md'), 'w') as f:
        f.write('\n'.join(idx) + '\n')
    print(f'{len(made)} charts')


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
