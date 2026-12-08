#!/usr/bin/env python3
"""MSD1 SD01 — static SVG charts (presentation tool written after the freeze; PROTOCOL.md §9; brief §5 item 4,
departure DP1 from standard §7.7). Reads the extractor's daily tables and the frozen results; never changes a metric.
Every mark carries a native <title> tooltip; every chart has a caption; the RANKINGS.md / CSV tables are the table view.

  python3 -I -B tools/multi-security-d1-pool/sd01/charts.py <repo>
"""
import csv, json, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sd01 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery01'
INC = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')
SURF, INK, INK2, MUTED, GRID = '#fcfcfb', '#0b0b0b', '#52514e', '#8a8984', '#e4e3df'
CAT = ('#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948')
SEQ = ('#cde2fb', '#b7d3f6', '#9ec5f4', '#86b6ef', '#6da7ec', '#5598e7', '#3987e5', '#2a78d6', '#256abf', '#1c5cab',
       '#184f95', '#104281', '#0d366b')
DIV_NEG, DIV_POS, DIV_MID = ('#2a78d6', '#e34948', '#f0efec')
GOOD, CRIT = '#0ca30c', '#d03b3b'
FONT = 'font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"'
SOURCE = ('Source: Alpaca SIP 1-minute bars through audited D24 doors (development 2016-01-04 → 2024-12-31 only); '
          'regular-session daily OHLC, forward split-adjusted (first-session units), price-only (no dividends).')


def esc(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


class Svg:
    def __init__(self, w, h, title, desc):
        self.w, self.h = w, h
        self.parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" {FONT} '
                      f'role="img" aria-labelledby="t d">', f'<title id="t">{esc(title)}</title>', f'<desc id="d">{esc(desc)}</desc>',
                      f'<rect x="0" y="0" width="{w}" height="{h}" fill="{SURF}"/>']

    def add(self, s):
        self.parts.append(s)

    def text(self, x, y, s, size=11, color=INK, anchor='start', weight='normal', tip=None):
        t = f'<title>{esc(tip)}</title>' if tip else ''
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{color}" text-anchor="{anchor}" font-weight="{weight}">{t}{esc(s)}</text>')

    def line(self, x1, y1, x2, y2, color=GRID, width=1, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{width}"{d}/>')

    def path(self, pts, color, width=1.5, tip=None, dash=None):
        if not pts:
            return
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        t = f'<title>{esc(tip)}</title>' if tip else ''
        da = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"{da}>{t}</path>')

    def rect(self, x, y, w, h, fill, tip=None, stroke=None, rx=0):
        t = f'<title>{esc(tip)}</title>' if tip else ''
        st = f' stroke="{stroke}" stroke-width="1"' if stroke else ''
        self.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{max(w, 0):.1f}" height="{max(h, 0):.1f}" fill="{fill}" rx="{rx}"{st}>{t}</rect>')

    def circle(self, x, y, r, fill, stroke=SURF, tip=None, sw=2):
        t = f'<title>{esc(tip)}</title>' if tip else ''
        self.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}">{t}</circle>')

    def save(self, path):
        self.parts.append('</svg>')
        with open(path, 'w') as f:
            f.write('\n'.join(self.parts) + '\n')


def header(svg, title, subtitle, caption_lines=()):
    svg.text(16, 24, title, size=15, weight='600')
    svg.text(16, 42, subtitle, size=11, color=INK2)
    y = 56
    for c in caption_lines:
        svg.text(16, y, c, size=10, color=MUTED)
        y += 13
    return y


def footer(svg, text=SOURCE):
    svg.text(16, svg.h - 10, text, size=9, color=MUTED)


def money(v):
    return f'−${-v:,.0f}' if v < 0 else f'${v:,.0f}'


def year_frac(date):
    y, m, d = (int(x) for x in date.split('-'))
    return y + (m - 1) / 12 + (d - 1) / 365


def seq_color(v):
    if v is None:
        return '#efeeea'
    i = min(len(SEQ) - 1, max(0, int(round(v * (len(SEQ) - 1)))))
    return SEQ[i]


def load_all(root):
    scores = json.load(open(os.path.join(root, SD, 'results/scores/scores.json')))
    table = scores['table']
    series = {r['symbol']: A.load_daily(os.path.join(root, SD, 'cache', 'daily', f"{r['symbol']}.csv"), r['symbol']) for r in table}
    cells = {}
    with open(os.path.join(root, SD, 'results/grid/primary-cells.csv')) as fh:
        for r in csv.DictReader(fh):
            cells[(r['symbol'], float(r['theta']), float(r['tau']), int(r['h']))] = r
    comp = json.load(open(os.path.join(root, SD, 'results/complementarity/complementarity.json')))
    return table, scores, series, cells, comp


def prices_pages(root, out, table, series):
    norm = {s: [c / series[s].C[0] * 100 for c in series[s].C] for s in series}
    lo = min(min(v) for v in norm.values())
    hi = max(max(v) for v in norm.values())
    ylo, yhi = math.log10(lo * 0.9), math.log10(hi * 1.1)
    per, cols, pw, ph = 16, 4, 300, 170
    pages = [table[i:i + per] for i in range(0, len(table), per)]
    files = []
    for pi, page in enumerate(pages, 1):
        rows = math.ceil(len(page) / cols)
        top = 92
        svg = Svg(cols * pw + 32, top + rows * ph + 40, f'Normalized prices, ranks {page[0]["rank"]}–{page[-1]["rank"]}',
                  'Small multiples of normalized regular-session closes on one common log scale.')
        header(svg, f'Normalized closes (100 = 2016-01-04), ranks {page[0]["rank"]}–{page[-1]["rank"]} of 67',
               'Common log scale for every panel (feasible across all 67: ' + f'{lo:.0f}–{hi:.0f}); ordered by the frozen SD01 score.',
               ['Development window only; forward split-adjusted; price-only (ex-dividend drops remain); XLF 2016-09-19 distribution normalized.'])
        for k, r in enumerate(page):
            s = r['symbol']
            ox, oy = 16 + (k % cols) * pw, top + (k // cols) * ph
            x0, x1, y0, y1 = ox + 34, ox + pw - 12, oy + 22, oy + ph - 22
            svg.text(ox + 34, oy + 14, f"#{r['rank']} {s}{' ★' if s in INC else ''}", size=11, weight='600')
            svg.text(x1, oy + 14, f"{r['liquidity']}", size=9, color=MUTED, anchor='end')
            Y = lambda v: y1 - (math.log10(v) - ylo) / (yhi - ylo) * (y1 - y0)
            X = lambda t: x0 + (t - 2016.0) / 9.0 * (x1 - x0)
            for g in (25, 50, 100, 200, 400, 800, 1600, 3200):
                if lo * 0.9 <= g <= hi * 1.1:
                    svg.line(x0, Y(g), x1, Y(g), GRID, 1)
                    svg.text(x0 - 4, Y(g) + 3, str(g), size=8, color=MUTED, anchor='end')
            for yr in (2016, 2018, 2020, 2022, 2024):
                svg.text(X(yr), y1 + 12, str(yr), size=8, color=MUTED, anchor='middle')
            ser = series[s]
            pts = [(X(year_frac(d)), Y(v)) for d, v in zip(ser.dates[::2], norm[s][::2])]
            pts.append((X(year_frac(ser.dates[-1])), Y(norm[s][-1])))
            svg.path(pts, CAT[0], 1.25, tip=f"{s}: 100 → {norm[s][-1]:.0f} (2016-01-04 → 2024-12-31)")
        footer(svg)
        fn = f'prices-p{pi}.svg'
        svg.save(os.path.join(out, fn))
        files.append((fn, f'Normalized closes, ranks {page[0]["rank"]}–{page[-1]["rank"]}, common log scale (small multiples).'))
    return files


def overlay(root, out, fn, syms, title, subtitle, series):
    W, H = 1100, 560
    svg = Svg(W, H, title, subtitle)
    top = header(svg, title, subtitle, ['Common log scale; each line is one security (fixed categorical order); legend and end labels.'])
    x0, x1, y0, y1 = 60, W - 120, top + 30, H - 60
    norm = {s: [c / series[s].C[0] * 100 for c in series[s].C] for s in syms}
    lo = min(min(v) for v in norm.values()) * 0.9
    hi = max(max(v) for v in norm.values()) * 1.1
    Y = lambda v: y1 - (math.log10(v) - math.log10(lo)) / (math.log10(hi) - math.log10(lo)) * (y1 - y0)
    X = lambda t: x0 + (t - 2016.0) / 9.0 * (x1 - x0)
    for g in (25, 50, 75, 100, 150, 200, 300, 400, 600, 800, 1200, 1600, 3200):
        if lo <= g <= hi:
            svg.line(x0, Y(g), x1, Y(g), GRID)
            svg.text(x0 - 6, Y(g) + 3, str(g), size=9, color=MUTED, anchor='end')
    for yr in range(2016, 2026):
        svg.line(X(yr), y1, X(yr), y1 + 4, MUTED)
        svg.text(X(yr), y1 + 16, str(yr), size=9, color=MUTED, anchor='middle')
    ends = []
    for k, s in enumerate(syms):
        ser = series[s]
        pts = [(X(year_frac(d)), Y(v)) for d, v in zip(ser.dates, norm[s])]
        svg.path(pts, CAT[k], 2, tip=f'{s}: 100 → {norm[s][-1]:.0f}')
        ends.append([pts[-1][1], s, k, norm[s][-1]])
    ends.sort()
    for i in range(1, len(ends)):  # de-collide end labels
        if ends[i][0] - ends[i - 1][0] < 12:
            ends[i][0] = ends[i - 1][0] + 12
    for yv, s, k, v in ends:
        svg.add(f'<rect x="{x1 + 6}" y="{yv - 4:.1f}" width="10" height="3" fill="{CAT[k]}" rx="1"/>')
        svg.text(x1 + 20, yv + 3, f'{s} {v:.0f}', size=10, color=INK)
    # legend row
    lx = x0
    for k, s in enumerate(syms):
        svg.add(f'<rect x="{lx}" y="{top + 6}" width="14" height="4" fill="{CAT[k]}" rx="2"/>')
        svg.text(lx + 18, top + 11, s, size=10)
        lx += 70
    footer(svg)
    svg.save(os.path.join(out, fn))


def pick_examples(s, res):
    """Deterministic episode examples (PROTOCOL.md §9)."""
    eo5 = res['thetas'][0.05]['oc']
    ces = [(ev, oc, A.cell_event(s, oc, 0.05, 30)) for ev, oc in eo5 if oc['e'] is not None]
    hits = sorted([x for x in ces if x[2]['cls'] == 'hit'], key=lambda x: (x[2]['hit_days'], x[0]['i']))
    ex = []
    if hits:
        ex.append(('R1 hit with the median time to target', 0.05, 0.05, 30, hits[(len(hits) - 1) // 2]))
    comp = [x for x in ces if x[2]['path_mae'] is not None]
    if comp:
        worst = min(comp, key=lambda x: (x[2]['path_mae'], x[0]['i']))
        ex.append(('R1 complete event with the worst adverse path', 0.05, 0.05, 30, worst))
    for year in ('2020', '2022'):
        for ev, oc in res['thetas'][0.10]['oc']:
            if s.dates[ev['i']].startswith(year) and oc['e'] is not None:
                ex.append((f'first 10 % event triggered in {year} (τ 5 %, h 30 d)', 0.10, 0.05, 30, (ev, oc, A.cell_event(s, oc, 0.05, 30))))
                break
    return ex


def episodes(root, out, sym, s):
    res = A.analyze_symbol(s, L=60)
    ex = pick_examples(s, res)
    W, PW, PH = 1100, 540, 250
    rows = max(1, math.ceil(len(ex) / 2))
    top = 92
    svg = Svg(W, top + rows * PH + 34, f'{sym}: representative pullback/recovery episodes',
              'Deterministically selected events with the 60-session reference high, threshold, entry, target, horizon and exit.')
    header(svg, f'{sym}: representative episodes (deterministic selection, not hand-picked bottoms)',
           'Close (line); dashed gray = 60-session reference high; dotted = trigger level; orange = trigger close; blue ring = entry at the next open;',
           ['aqua dashed = target (entry × (1 + τ)) until the horizon; vertical = horizon end; green = exit after a target close, red = time exit or loss. '
            'Entries are at the next open, never at the retrospective trough.'])
    for k, (label, theta, tau, h, (ev, oc, ce)) in enumerate(ex):
        ox, oy = 16 + (k % 2) * PW, top + (k // 2) * PH
        i, e = ev['i'], oc['e']
        Dh = s.day[e] + h
        kend = min(s.N - 1, max(s.index_on_or_before(Dh), (ce['trade']['x'] if ce['trade'] else s.N - 1)) + 8)
        a = max(0, i - 60)
        idx = list(range(a, kend + 1))
        E = oc['E']
        T = E * (1 + tau)
        vals = [s.C[j] for j in idx] + [ev['H_ev'], T, ev['H_ev'] * (1 - theta)]
        lo, hi = min(vals) * 0.98, max(vals) * 1.02
        x0, x1, y0, y1 = ox + 44, ox + PW - 16, oy + 40, oy + PH - 28
        X = lambda j: x0 + (j - a) / max(1, kend - a) * (x1 - x0)
        Y = lambda v: y1 - (v - lo) / (hi - lo) * (y1 - y0)
        svg.text(ox + 44, oy + 14, label, size=11, weight='600')
        outcome = (f"{ce['cls']}" + (f" in {ce['hit_days']} d" if ce['hit_days'] is not None else '') +
                   (f"; exit {s.dates[ce['trade']['x']]}, net {money(ce['trade']['net'])}" if ce['trade'] else '; exit after the window (censored)'))
        svg.text(ox + 44, oy + 28, f"trigger {s.dates[i]} (−{(1 - s.C[i] / ev['H_ev']) * 100:.1f} %), entry {s.dates[e]} at {E:.2f}; {outcome}",
                 size=9.5, color=INK2)
        for frac in (0, 0.25, 0.5, 0.75, 1):
            v = lo + frac * (hi - lo)
            svg.line(x0, Y(v), x1, Y(v), GRID)
            svg.text(x0 - 4, Y(v) + 3, f'{v:.1f}', size=8, color=MUTED, anchor='end')
        svg.text(x0, y1 + 14, s.dates[a], size=8, color=MUTED)
        svg.text(x1, y1 + 14, s.dates[kend], size=8, color=MUTED, anchor='end')
        svg.line(X(max(a, i - 60)), Y(ev['H_ev']), X(i), Y(ev['H_ev']), MUTED, 1.2, '5,3')
        svg.line(X(max(a, i - 60)), Y(ev['H_ev'] * (1 - theta)), X(i), Y(ev['H_ev'] * (1 - theta)), MUTED, 1, '1,3')
        kh = s.index_on_or_before(Dh)
        svg.line(X(e), Y(T), X(kh), Y(T), '#1baf7a', 1.5, '6,3')
        svg.line(X(kh), y0, X(kh), y1, MUTED, 1, '2,2')
        svg.path([(X(j), Y(s.C[j])) for j in idx], CAT[0], 1.6, tip=f'{sym} close')
        svg.circle(X(i), Y(s.C[i]), 4.5, '#eb6834', tip=f"trigger {s.dates[i]} close {s.C[i]:.2f}; reference high {ev['H_ev']:.2f}")
        svg.circle(X(e), Y(E), 5, SURF, stroke=CAT[0], sw=2, tip=f'entry {s.dates[e]} open {E:.2f}')
        if ce['trade']:
            x = ce['trade']['x']
            col = GOOD if (ce['cls'] == 'hit' and ce['trade']['net'] > 0) else CRIT
            svg.circle(X(x), Y(ce['trade']['X']), 5, col, tip=f"exit {s.dates[x]} open {ce['trade']['X']:.2f}; net {money(ce['trade']['net'])} ({ce['trade']['days']} d)")
            svg.text(X(x) + 7, Y(ce['trade']['X']) - 6, 'target exit' if ce['cls'] == 'hit' else 'time exit', size=9, color=INK2)
    footer(svg)
    svg.save(os.path.join(out, f'episodes-{sym}.svg'))
    return [(lab, s.dates[x[0]['i']]) for lab, _, _, _, x in ex]


def heatmaps(root, out, table, cells, tau=0.05):
    focus = [r['symbol'] for r in table[:20]] + [s for s in INC if s not in [r['symbol'] for r in table[:20]]]
    cols, PW, PH = 4, 268, 214
    rows = math.ceil(len(focus) / cols)
    top = 110
    W = cols * PW + 32
    svg = Svg(W, top + rows * PH + 40, f'Recovery probability by threshold and horizon (target {tau * 100:.0f} %)',
              'Hit rate including failures per (threshold, horizon) cell; censored events excluded and counted.')
    header(svg, f'Recovery probability: first close ≥ entry × {1 + tau:.2f} within h calendar days (top 20 and the reference six)',
           'Rows: pullback threshold θ from the 60-session high; columns: horizon h (days). Colour = hits ÷ (hits + fails); '
           'number = complete events n; "c" = censored at 2024-12-31 (excluded).',
           ['Sequential one-hue scale (light = 0 %, dark = 100 %); grey = no complete event. Primary rule: one event per threshold per drawdown episode.'])
    # legend
    lx = W - 260
    for k2 in range(11):
        svg.rect(lx + k2 * 20, 66, 20, 10, seq_color(k2 / 10))
    svg.text(lx, 90, '0 %', size=9, color=MUTED)
    svg.text(lx + 220, 90, '100 %', size=9, color=MUTED, anchor='end')
    for k, sym in enumerate(focus):
        ox, oy = 16 + (k % cols) * PW, top + (k // cols) * PH
        r = next(x for x in table if x['symbol'] == sym)
        svg.text(ox + 40, oy + 12, f"#{r['rank']} {sym}{' ★' if sym in INC else ''}", size=11, weight='600')
        cw, ch = 26, 22
        for a_, h in enumerate(A.HORIZONS):
            svg.text(ox + 40 + a_ * cw + cw / 2, oy + 26, str(h), size=8, color=MUTED, anchor='middle')
        for b_, th in enumerate(A.THETAS):
            svg.text(ox + 36, oy + 30 + b_ * ch + ch / 2 + 3, f'{th * 100:g}%', size=8, color=MUTED, anchor='end')
            for a_, h in enumerate(A.HORIZONS):
                c = cells[(sym, th, tau, h)]
                n = int(c['hits']) + int(c['fails'])
                cen = int(c['censored'])
                rate = (int(c['hits']) / n) if n else None
                x, y = ox + 40 + a_ * cw, oy + 30 + b_ * ch
                svg.rect(x + 1, y + 1, cw - 2, ch - 2, seq_color(rate),
                         tip=f"{sym} θ {th * 100:g} %, τ {tau * 100:g} %, h {h} d: {('%.0f %%' % (rate * 100)) if rate is not None else 'n/a'} of {n} complete; {cen} censored")
                lab = f'{n}' + (f'c{cen}' if cen else '')
                svg.text(x + cw / 2, y + ch / 2 + 3, lab if n or cen else '–', size=7.5,
                         color=('#ffffff' if (rate is not None and rate >= 0.55) else INK2), anchor='middle')
    footer(svg)
    fn = f'heatmaps-tau{int(tau * 100)}.svg'
    svg.save(os.path.join(out, fn))
    return fn


def bars(root, out, table, key, fn, title, subtitle, fmt, diverging=False):
    W, rowh = 980, 15
    top = 96
    svg = Svg(W, top + len(table) * rowh + 40, title, subtitle)
    header(svg, title, subtitle, ['Ordered by the frozen SD01 score (rank in brackets); "n/a" = unavailable (fewer than 18 of 36 central cells).'])
    vals = [r[key] for r in table if r[key] is not None]
    vmax = max(abs(v) for v in vals)
    x0 = 150
    zero = x0 + (300 if diverging else 0)
    span = (W - zero - 90) if not diverging else 360
    svg.line(zero, top - 6, zero, top + len(table) * rowh, MUTED)
    for k, r in enumerate(table):
        y = top + k * rowh
        svg.text(x0 - 8, y + 11, f"{r['symbol']} [{r['rank']}]{' ★' if r['symbol'] in INC else ''}", size=9.5, anchor='end')
        v = r[key]
        if v is None:
            svg.text(zero + 6, y + 11, 'n/a', size=9, color=MUTED)
            continue
        wbar = abs(v) / vmax * span
        col = (DIV_POS if v < 0 else DIV_NEG) if diverging else CAT[0]
        xb = zero if v >= 0 else zero - wbar
        svg.rect(xb, y + 2, wbar, rowh - 4, col, tip=f"{r['symbol']}: {fmt(v)}", rx=2)
        svg.text((zero + wbar + 5) if v >= 0 else (zero - wbar - 5), y + 11, fmt(v), size=9, color=INK2,
                 anchor='start' if v >= 0 else 'end')
    footer(svg)
    svg.save(os.path.join(out, fn))


def overlap_matrix(root, out, table, comp, theta='5', w='w1'):
    syms = [r['symbol'] for r in table]
    lift = comp['thetas'][theta]['matrices'][w]['lift']
    frac = comp['thetas'][theta]['matrices'][w]['fraction']
    counts = comp['thetas'][theta]['counts']
    n = len(syms)
    cs = 12
    left, top = 70, 150
    W = left + n * cs + 40
    svg = Svg(W, top + n * cs + 50, f'Pairwise event overlap (θ {theta} %, ±1 session), lift versus independence',
              'Row A, column B: fraction of A\'s trigger sessions with a B trigger within ±1 session, divided by the base-rate expectation.')
    header(svg, f'Pairwise event overlap, θ {theta} % triggers within ±1 session: lift vs independence (rows A, columns B; rank order)',
           'Diverging scale on log2(lift): blue = less overlap than independent base rates, grey ≈ independent, red = more; white = no events.',
           ['Descriptive only: low overlap is not profitability (A03 proxy vs pooled results ρ ≈ −0.08). Counts per symbol in the tooltips; '
            'matrices for ±0/±5 sessions and θ 10 % in results/complementarity/.'])
    # legend
    lx = W - 330
    for k2, v in enumerate((-3, -2, -1, 0, 1, 2, 3)):
        svg.rect(lx + k2 * 36, 100, 36, 10, div_color(v))
        svg.text(lx + k2 * 36 + 18, 124, f'{2 ** v:g}', size=9, color=MUTED, anchor='middle')
    svg.text(lx, 136, 'lift (log2 scale, clipped at 1/8 and 8)', size=9, color=MUTED)
    for i, a in enumerate(syms):
        svg.text(left - 4, top + i * cs + 9, a, size=7.5, anchor='end')
        svg.add(f'<text x="{left + i * cs + 8:.1f}" y="{top - 4}" font-size="7.5" fill="{INK}" transform="rotate(-90 {left + i * cs + 8:.1f} {top - 4})">{esc(a)}</text>')
        for j, b in enumerate(syms):
            if a == b:
                svg.rect(left + j * cs, top + i * cs, cs - 1, cs - 1, '#d6d5d0')
                continue
            li = lift[a].get(b)
            if li is None or li <= 0:
                col = '#ffffff' if li is None else div_color(-3)
            else:
                col = div_color(max(-3, min(3, math.log2(li))))
            fr = frac[a].get(b)
            svg.rect(left + j * cs, top + i * cs, cs - 1, cs - 1, col,
                     tip=f"{a}→{b}: {('%.0f %%' % (fr * 100)) if fr is not None else 'n/a'} of {counts[a]} {a} events; lift {li if li is None else round(li, 2)}; {counts[b]} {b} events")
    footer(svg)
    fn = f'overlap-theta{theta}-{w}.svg'
    svg.save(os.path.join(out, fn))
    return fn


def div_color(v):
    """Diverging blue ↔ grey ↔ red on v ∈ [−3, 3]."""
    def mix(c1, c2, t):
        a = [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
        b = [int(c2[i:i + 2], 16) for i in (1, 3, 5)]
        return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(a, b))
    if v < 0:
        return mix(DIV_MID, DIV_NEG, min(1, -v / 3))
    return mix(DIV_MID, DIV_POS, min(1, v / 3))


def main(root):
    out = os.path.join(root, SD, 'charts')
    os.makedirs(out, exist_ok=True)
    table, scores, series, cells, comp = load_all(root)
    index = []
    index += prices_pages(root, out, table, series)
    top8 = [r['symbol'] for r in table[:8]]
    overlay(root, out, 'overlay-top8.svg', top8, 'Leading candidates: the top 8 by the frozen score, normalized (100 = 2016-01-04)',
            'Price paths of the eight highest-ranked securities on one log scale (rank order = legend order).', series)
    index.append(('overlay-top8.svg', 'Top 8 by score, normalized closes on one log scale.'))
    overlay(root, out, 'overlay-reference6.svg', list(INC), 'The six reference securities, normalized (100 = 2016-01-04)',
            'DE, DIS, GDX, ITB, IYT, VGT on one log scale (analysed exactly like every other name).', series)
    index.append(('overlay-reference6.svg', 'The six reference securities, normalized closes on one log scale.'))
    ep_syms = list(dict.fromkeys([r['symbol'] for r in table[:10]] + list(INC)))
    ep_sel = {}
    for sym in ep_syms:
        ep_sel[sym] = episodes(root, out, sym, series[sym])
        index.append((f'episodes-{sym}.svg', f'{sym}: deterministic representative episodes ({len(ep_sel[sym])} panels).'))
    for tau in (0.03, 0.05):
        fn = heatmaps(root, out, table, cells, tau)
        index.append((fn, f'Recovery-probability heatmaps (θ × h) at target {tau * 100:g} % for the top 20 and the reference six, with counts and censoring.'))
    bars(root, out, table, 'C1', 'frequency.svg', 'Opportunity frequency: events per eligible year (median over the 36 central cells)',
         'One event per threshold per drawdown episode (primary rule); higher = more frequent pullbacks.', lambda v: f'{v:.2f}/yr')
    index.append(('frequency.svg', 'C1 opportunity frequency for all 67 in rank order.'))
    bars(root, out, table, 'C3', 'productivity.svg', 'Productivity: net $ per occupied day of the non-overlapping proxy stream (per $100k; median over central cells)',
         'Raw-price proxy after 5 bps per side and 11 % simple interest; not a D1 backtest. Red = negative.', money, diverging=True)
    index.append(('productivity.svg', 'C3 net per occupied day for all 67 in rank order (diverging around zero).'))
    for th in ('5', '10'):
        fn = overlap_matrix(root, out, table, comp, th, 'w1')
        index.append((fn, f'67 × 67 pairwise overlap of θ {th} % triggers (±1 session), lift vs independence.'))
    with open(os.path.join(out, 'INDEX.md'), 'w') as f:
        f.write('# MSD1-SD01 — chart index (static SVG; captions inside each file; tables in RANKINGS.md and results/)\n\n')
        f.write('| File | Caption |\n|---|---|\n')
        for fn, cap in index:
            f.write(f'| `{fn}` | {cap} |\n')
        f.write('\nEpisode selections (deterministic rules, PROTOCOL.md §9):\n\n')
        for sym, ex in ep_sel.items():
            f.write(f'- {sym}: ' + '; '.join(f'{lab} → trigger {d}' for lab, d in ex) + '\n')
    print(len(index), 'charts')


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
