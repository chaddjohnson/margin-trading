#!/usr/bin/env python3
"""MSD1-A05A integrated analysis and report generator (PROTOCOL.md §§8.3–8.5, 9, 12, 13; brief 2026-12-20 §4).

From SEALS ALONE it regenerates the composition report (pooled primaries and chains) and, separately, the arm report
(arm primaries and arm-leader supplements, report-only). Inputs:
  --results   the runner's results root: seals.jsonl, <C>/selection.json, <C>/jobs/*/result.json (+ try-*/job.json),
              journal.jsonl, incidents.jsonl
  --details   optional: detail.ts's sealed §9.2 CPU detail (details/seals.jsonl, <fold>/<comp>.json,
              chains.ts-reference.json)
  --diagnostics optional: diag_b.py's segregated option (b) records (diagnostics/seals.jsonl, diag-b.json)
  --ledger    optional: the ledger's budget.jsonl (the budget section; reconstructed independently, accounting.py)
  --evidence  the evidence category stated on every page: fixture | development (default fixture)

Integrity first (any failure → NO report: only BLOCKED.json, exit 5): every seal equals its file; every input of every
sealed selection equals its job result; the journal's hash chain recomputes; every composition of a sealed cutoff has
its confirmation result; Q1–Q6 recomputed from the sealed evidence (independent code) equal the recorded verdicts and
the selection's qualified set; the primary recomputed (robust order over the qualified, selection.robust_order on the
sealed ranked inputs) equals the sealed primary; the arm-leader supplement left the pooled primary unchanged; detail
and diagnostic files equal their seals; no forward slice of a C24 primary exists; no unresolved integrity block.
A blocked DETAIL row (identity) is not an integrity failure of the report: it is reported, and its chain is
"blocked". Chains are recomputed here (A03 chain semantics, independent Python) and must equal detail.ts's
TypeScript reference (A04C chainOfRows); a disagreement is an integrity failure.

No market data, no evaluation, no feedback to selection: this tool only reads sealed files.

  python3 -I -B report.py --results RES [--details DET] [--diagnostics DIAG] [--ledger L] --evidence fixture --out DIR
Exit: 0 published · 2 usage · 5 integrity (BLOCKED.json only).
"""
import argparse
import hashlib
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'eng2'))
sys.dont_write_bytecode = True
import selection as SEL  # noqa: E402  (robust order only; the Q gates are recomputed below independently)
import accounting as ACC  # noqa: E402

SCHEMA = 'msd1-a05a-report/1'
CUTOFFS = ('C19', 'C21', 'C23', 'C24')
CHAIN_FOLDS = ('C19', 'C21', 'C23')
ARMS = ('seeded', 'unseeded', 'plain')
LIM = {'markedDd': 40000.0, 'principalLoss': 25000.0, 'bankedDd': 25000.0}
FLAG35 = 35000.0
CHARGE = 0.0005 * 100000
TOL = 0.01


class Blocked(Exception):
    pass


def sha_bytes(b):
    return hashlib.sha256(b).hexdigest()


def sha_file(p):
    with open(p, 'rb') as f:
        return sha_bytes(f.read())


def rj(p):
    with open(p) as f:
        return json.load(f)


def lines(p):
    if not os.path.exists(p):
        return []
    with open(p) as f:
        return [json.loads(x) for x in f if x.strip()]


def r2(x):  # JavaScript Math.round(x · 100) / 100 (half toward +∞), as chainOfRows
    return math.floor(x * 100 + 0.5) / 100


def fmt(x, nd=2):
    if x is None:
        return '—'
    if isinstance(x, bool):
        return 'yes' if x else 'no'
    if isinstance(x, (int, float)):
        return f'{x:,.{nd}f}' if isinstance(x, float) else f'{x:,}'
    return str(x)


# ----------------------------------------------------------------------------------------------------- integrity

def load_sealed(res, problems):
    seals = lines(os.path.join(res, 'seals.jsonl'))
    out = {}
    for c in CUTOFFS:
        es = [e for e in seals if e.get('cutoff') == c]
        if not es:
            continue
        e = es[-1]
        f = os.path.join(res, e['path'])
        if not os.path.exists(f) or sha_file(f) != e['sha256']:
            problems.append(f'{e["path"]}: differs from its seal')
            continue
        sel = rj(f)
        jobs = {}
        for job, h in sorted(sel.get('inputs', {}).items()):
            p = os.path.join(res, c, 'jobs', job, 'result.json')
            if not os.path.exists(p):
                problems.append(f'{c}: sealed input {job} missing (incomplete evidence)')
                continue
            if sha_file(p) != h:
                problems.append(f'{c}: {job} result differs from the sealed input hash')
                continue
            jobs[job] = rj(p)
        out[c] = {'selection': sel, 'jobs': jobs, 'seal': e['sha256']}
    # causal order: a sealed cutoff needs every earlier cutoff sealed
    for i, c in enumerate(CUTOFFS):
        if c in out and any(p not in out for p in CUTOFFS[:i]):
            problems.append(f'{c} sealed before an earlier cutoff: causal order broken')
    return out


def journal_ok(res, problems):
    ok, n = ACC.chain_ok(lines(os.path.join(res, 'journal.jsonl')))
    if not ok:
        problems.append(f'journal.jsonl: hash chain breaks at entry {n}')


def ranked_of(res, c, comp, want):
    d = os.path.join(res, c, 'jobs', f'a05a-{c}-{comp}-confirm')
    for t in sorted((x for x in os.listdir(d) if x.startswith('try-')), reverse=True):
        r = os.path.join(d, t, 'result.json')
        if os.path.exists(r) and sha_file(r) == want:
            return rj(os.path.join(d, t, 'job.json'))['job']
    return None


def q_gates(ev):
    """PROTOCOL §8.4, recomputed here (not selection.py): Q1–Q6 and the detail identity."""
    ce, cf = ev['centre'], ev['confirm']
    g = {'Q1': ce['net'] > 0,
         'Q2': ce['markedDd'] <= LIM['markedDd'] and ce['principalLoss'] <= LIM['principalLoss'] and
         ce['bankedDd'] <= LIM['bankedDd'],
         'Q3': cf['p90MarkedDd'] <= LIM['markedDd'] and cf['p90PrincipalLoss'] <= LIM['principalLoss'] and
         cf['p90BankedDd'] <= LIM['bankedDd'],
         'Q4': cf['p10Net'] > 0,
         'Q5': ev['stress10']['net'] > 0 and ev['stress10']['pass'] is True,
         'Q6': isinstance(ev['books'], int) and ev['books'] >= 1 and ev['fundedBooks'] == ev['books']}
    return g, all(g.values()) and ev.get('detailIdentity') is True


def check_selection(res, c, S, problems):
    """Q gates, qualified set, primary and supplement isolation of every composition of one sealed cutoff."""
    sel = S['selection']
    for comp, v in sorted(sel['compositions'].items()):
        job = f'a05a-{c}-{comp}-confirm'
        r = S['jobs'].get(job)
        if r is None:
            problems.append(f'{c} {comp}: no sealed confirmation result')
            continue
        if r.get('job') != job or r.get('cutoff') != c or r.get('composition') != comp:
            problems.append(f'{c} {comp}: the result names another job')
            continue
        pooled = r['confirmation']['pooled']
        if [p['id'] for p in pooled] != v['confirmed']:
            problems.append(f'{c} {comp}: the pooled list differs from the sealed confirmed list')
        qualified = []
        for p in pooled:
            g, ok = q_gates(p['evidence'])
            if g != p['verdict']['gates'] or ok != p['verdict']['qualified']:
                problems.append(f'{c} {comp} {p["id"]}: recorded verdict ≠ recomputed Q1–Q6 (forged or inconsistent)')
            if ok:
                qualified.append(p['id'])
        if sorted(qualified) != sorted(v.get('qualified', [])):
            problems.append(f'{c} {comp}: the qualified set differs from the recomputation')
        spec = ranked_of(res, c, comp, sel['inputs'].get(job))
        if spec is None:
            problems.append(f'{c} {comp}: no job spec for the sealed result')
            continue
        by = {x['id']: x for x in spec['ranked']}
        order = SEL.robust_order([by[i] for i in qualified if i in by])
        want = order[0]['id'] if order else None
        got = (v.get('primary') or {}).get('id')
        if want != got or (got is None) != bool(v.get('abstained')):
            problems.append(f'{c} {comp}: sealed primary {got} ≠ recomputed {want}')
        sup = (r.get('confirmation') or {}).get('supplementary') or {}
        if sup and sup.get('pooledPrimaryRecomputed') != got:
            problems.append(f'{c} {comp}: the arm-leader supplement changed the pooled primary')


def load_side(root, name, problems):
    if not root:
        return None
    seals = lines(os.path.join(root, 'seals.jsonl'))
    if not seals:
        problems.append(f'{name}: no seals.jsonl')
        return None
    files = {}
    for e in seals:
        p = os.path.join(root, e['path'])
        if not os.path.exists(p) or sha_file(p) != e['sha256']:
            problems.append(f'{name}: {e["path"]} differs from its seal')
            continue
        files[e['path']] = rj(p)
    on_disk = {os.path.relpath(os.path.join(dp, f), root) for dp, _d, fs in os.walk(root) for f in fs} - {'seals.jsonl'}
    extra = sorted(on_disk - set(files))
    if extra:
        problems.append(f'{name}: unsealed files {extra[:3]}')
    if any(p.startswith('C24/') for p in files) or any(p.startswith('C24/') for p in extra):
        problems.append(f'{name}: a C24 forward slice exists (no later door: forbidden)')
    return files


# --------------------------------------------------------------------------------------------- chains (A03 rule)

def open_at_boundary(r):
    b = r['boundary']
    return sum(1 for l in r['lots'] if l['entry'] <= b and (l['exit'] is None or l['exit'] > b))


def open_at_end(r):
    return sum(1 for l in r['lots'] if l['exit'] is None)


def slice_marks(r):
    b, be = r['boundary'], r['boundaryEquity']
    closes = [c['equity'] - be for c in r['closes'] if c['date'] > b]
    base, minima = 0.0, []
    for l in r['lots']:
        alive = l['exit'] is None or l['exit'] > b
        inside = l['entry'] > b or (((l.get('maeAt') or '') > b) if alive else False)
        if inside and alive:
            minima.append(base + l['mae'] - be)
        base += l['net']
    allm = closes + minima
    return {'closes': closes, 'min': min(allm) if allm else 0.0}


def chain(rows):
    parts, offset, peak, prev, dd, where = [], 0.0, 0.0, None, 0.0, ''
    for fold, row in zip(CHAIN_FOLDS, rows):
        ch = 0.0
        if row and prev and prev['id'] != row['id']:
            ch = CHARGE * (open_at_end(prev) + open_at_boundary(row))
        if not row and prev:
            ch = CHARGE * open_at_end(prev)
        offset -= ch
        if not row:
            parts.append({'fold': fold, 'id': None, 'sliceNet': 0, 'charge': ch})
            if peak - offset > dd:
                dd, where = peak - offset, f'{fold} (flat; switch charge)'
            prev = None
            continue
        m = slice_marks(row)
        cross = peak - (offset + m['min'])
        if row['sliceDd'] > dd:
            dd, where = row['sliceDd'], f'{fold} (minute reset drawdown inside the slice)'
        if cross > dd:
            dd, where = cross, f'{fold} (from an earlier peak across the boundary)'
        parts.append({'fold': fold, 'id': row['id'], 'sliceNet': row['sliceNet'], 'charge': ch})
        for c in m['closes']:
            peak = max(peak, offset + c)
        offset += row['sliceNet']
        prev = row
    charges = sum(p['charge'] for p in parts)
    return {'net': sum(p['sliceNet'] for p in parts) - charges, 'drawdown': dd, 'charges': charges,
            'drawdownAt': where, 'parts': parts}


def chain_of_cells(cells):
    """cells: per fold the composition-primary detail row (None = abstained). → classification (§9.1)."""
    blocked = [c['blocked'] for c in cells if c and c.get('blocked')]
    if blocked:
        return {'class': 'blocked', 'why': blocked}
    rows = [c['row'] if c else None for c in cells]
    c = chain(rows)
    complete = all(rows)
    legacy = complete and c['net'] > 0 and c['drawdown'] <= LIM['markedDd']
    three = legacy and all(x['figures']['principalLossLiq'] <= LIM['principalLoss'] and
                           x['figures']['bankedDdLiq'] <= LIM['bankedDd'] for x in cells)
    cls = ('incomplete' if not complete else 'strict three-cap support' if three else
           'legacy support only' if legacy else 'unsupported')
    return {'class': cls, 'complete': complete, 'abstained': sum(1 for r in rows if not r), 'net': r2(c['net']),
            'drawdown': r2(c['drawdown']), 'charges': c['charges'], 'drawdownAt': c['drawdownAt'],
            'supported': legacy, 'threeCap': three, 'within35': complete and c['drawdown'] <= FLAG35,
            'parts': c['parts']}


# ------------------------------------------------------------------------------------------------------- report

def build(a):
    problems = []
    S = load_sealed(a.results, problems)
    journal_ok(a.results, problems)
    if not S:
        problems.append('no sealed cutoff')
    for c, s in S.items():
        check_selection(a.results, c, s, problems)
    det = load_side(a.details, 'details', problems)
    diag = load_side(a.diagnostics, 'diagnostics', problems)
    incidents = lines(os.path.join(a.results, 'incidents.jsonl'))
    blocks = [i for i in incidents if 'integrity' in str(i.get('kind', '')) and not i.get('resolved')]
    if blocks:
        problems.append(f'{len(blocks)} unresolved integrity block(s) in incidents.jsonl')
    chains, ts_ref = {}, (det or {}).get('chains.ts-reference.json', {}).get('chains', {})
    if det is not None:
        comps = sorted({p.split('/')[1][:-5] for p in det if '/' in p})
        for comp in comps:
            for basis in ('legacy', 'flat'):
                cells = []
                for fold in CHAIN_FOLDS:
                    f = det.get(f'{fold}/{comp}.json')
                    cells.append(None if f is None else next((r for r in f['rows'] if r['role'] == 'composition'
                                                               and r['basis'] == basis), None))
                if any(det.get(f'{fold}/{comp}.json') is None for fold in CHAIN_FOLDS):
                    continue
                ch = chain_of_cells(cells)
                ref = ts_ref.get(f'{comp}/{basis}')
                if ch['class'] != 'blocked':
                    if ref is None or abs(ref['net'] - ch['net']) > TOL or abs(ref['drawdown'] - ch['drawdown']) > TOL \
                            or abs(ref['charges'] - ch['charges']) > TOL or ref['threeCap'] != ch['threeCap'] \
                            or ref['supported'] != ch['supported'] or ref['complete'] != ch['complete']:
                        problems.append(f'chain {comp}/{basis}: independent recomputation ≠ TypeScript reference')
                elif ref is None or 'blocked' not in ref:
                    problems.append(f'chain {comp}/{basis}: blocked here, not in the TypeScript reference')
                chains[f'{comp}/{basis}'] = ch
    if problems:
        return None, problems
    return assemble(a, S, det, diag, incidents, chains), []


def assemble(a, S, det, diag, incidents, chains):
    rep = {'schema': SCHEMA, 'evidence': a.evidence, 'seals': {c: s['seal'] for c, s in S.items()},
           'cutoffs': {}, 'arms': {}, 'slices': [], 'chains': chains, 'concentration': [], 'exposure59': [],
           'coverage': {}, 'incidents': incidents}
    for c, s in S.items():
        sel, rows, arms = s['selection'], [], []
        for comp, v in sorted(sel['compositions'].items()):
            r = s['jobs'][f'a05a-{c}-{comp}-confirm']
            pooled = r['confirmation']['pooled']
            pr = next((p for p in pooled if p['id'] == (v.get('primary') or {}).get('id')), None)
            fails = {}
            for p in pooled:
                for q in p['verdict']['failed']:
                    fails[q] = fails.get(q, 0) + 1
            rows.append({'composition': comp, 'size': pr['evidence']['books'] if pr else pooled[0]['evidence']['books'],
                         'primary': pr['id'] if pr else None, 'arm': pr['arm'] if pr else None,
                         'abstained': bool(v.get('abstained')), 'confirmed': len(pooled),
                         'plainInPooled': any(p['arm'] == 'plain' for p in pooled), 'qualified': len(v['qualified']),
                         'failedGates': dict(sorted(fails.items())),
                         'centreNet': pr['evidence']['centre']['net'] if pr else None,
                         'confirmP10': pr['confirm']['p10'] if pr else None,
                         'confirmP50': pr['confirm']['p50'] if pr else None,
                         'stressesPassed': sum(x['pass'] for x in pr['stresses']) if pr else None,
                         'stressMinNet': min(x['net'] for x in pr['stresses']) if pr else None})
            sup = v.get('supplementary') or {}
            arms.append({'composition': comp, 'armPrimaries': v.get('armPrimaries'),
                         'leaders': {k: x.get('status') for k, x in sorted((sup.get('arms') or {}).items())},
                         'reportOnly': True})
            # concentration of THIS cutoff's composition primary: the §2.6 causal reruns (report-only)
            if pr:
                cn = pr['evidence']['centre']['net']
                rep['concentration'].append({
                    'cutoff': c, 'composition': comp, 'primary': pr['id'], 'centreNet': cn,
                    'causal': [{'variant': x['variant'], 'net': x['net'], 'lots': x['lots'],
                                'shareOfNet': (r2((cn - x['net']) / cn * 10000) / 10000) if cn else None,
                                'error': x['error']} for x in (r['confirmation'].get('causal') or [])]})
            # §5.9: the next-slice neighbourhood of the PREVIOUS fold primary (this cutoff's job holds its slice)
            pf = r.get('previousFold')
            if pf and pf.get('nbhd'):
                rep['exposure59'].append({'fold': CUTOFFS[CUTOFFS.index(c) - 1], 'sliceDoorCutoff': c,
                                          'composition': comp, **{k: pf['nbhd'][k] for k in
                                                                  ('n', 'failed', 'p10', 'p50', 'robust', 'p90Dd')}})
        rep['cutoffs'][c] = rows
        rep['arms'][c] = arms
        cov = {}
        for job, r in s['jobs'].items():
            if r.get('kind') != 'search':
                continue
            k = f'{r["arm"]}/size{len(r["centres"][0]["cand"]["d1"]) if r.get("centres") else "?"}'
            x = cov.setdefault(k, {'jobs': 0, 'requested': 0, 'distinctIds': 0, 'behaviouralGroups': 0,
                                   'plausible': 0})
            x['jobs'] += 1
            x['requested'] += sum(r['requested'].values())
            for f in ('distinctIds', 'behaviouralGroups', 'plausible'):
                x[f] += r['coverage'][f]
        rep['coverage'][c] = dict(sorted(cov.items()))
    for p, f in sorted((det or {}).items()):
        if p.endswith('.json') and '/' in p:
            for r in f['rows']:
                fg = r.get('figures') or {}
                oc = fg.get('occupancyV1') or {}
                rep['slices'].append({
                    'fold': r['fold'], 'composition': f['composition'], 'role': r['role'], 'basis': r['basis'],
                    'id': r['id'], 'blocked': r['blocked'], 'net': fg.get('net'), 'markedDd': fg.get('markedDd'),
                    'principalLossLiq': fg.get('principalLossLiq'), 'bankedDdLiq': fg.get('bankedDdLiq'),
                    'threeCaps': fg.get('threeCaps'), 'secondary35': fg.get('secondary35'),
                    'gap': (r.get('path') or {}).get('gap'), 'carried': len(fg.get('carried') or []),
                    'lots': fg.get('lots'), 'occupancy': oc.get('pool'),
                    'netPerOccupiedSession': oc.get('netPerOccupiedSession'),
                    'byBook': fg.get('byBook'), 'yearsRealized': fg.get('yearsRealized'),
                    'largestLotShare': fg.get('largestLotShare')})
    if diag:
        rep['continuous'] = diag.get('diag-b.json', {}).get('chains')
    if a.ledger:
        rec = ACC.reconstruct('results', a.results, lines(a.ledger))
        rep['budget'] = {'totals': rec['totals'], 'problems': rec['problems'], 'simulated': a.evidence == 'fixture'}
    return rep


def markdown(rep):
    ev = rep['evidence']
    banner = ('**Evidence category: FIXTURE (synthetic doors, fixture evaluator). Not research evidence: no trading, '
              'performance or benchmark claim follows from any number here.**' if ev == 'fixture' else
              f'**Evidence category: {ev}.** Development data only; no validation, FULL or later data.')
    o = [f'# MSD1-A05A composition report (pooled primaries and chains)\n', banner, '',
         'Generated from seals alone by `tools/multi-security-d1-pool/a05a/report.py`. Seals: ' +
         ', '.join(f'{c} `{h[:12]}…`' for c, h in rep['seals'].items()) + '.', '']
    for c, rows in rep['cutoffs'].items():
        o += [f'## {c}: composition primaries (§8.3; robust order, confirmation qualifies only)', '',
              '| Composition | Size | Primary | Arm | Confirmed | Plain in pooled | Qualified | Failed gates | Centre net '
              '| Confirm P10 | Confirm P50 | Stresses passed | Worst stress net |',
              '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
        for r in rows:
            o.append(f'| {r["composition"]} | {r["size"]} | {r["primary"] or "ABSTAINED"} | {r["arm"] or "—"} | '
                     f'{r["confirmed"]} | {fmt(r["plainInPooled"])} | {r["qualified"]} | '
                     f'{", ".join(f"{k}×{v}" for k, v in r["failedGates"].items()) or "—"} | {fmt(r["centreNet"])} | '
                     f'{fmt(r["confirmP10"])} | {fmt(r["confirmP50"])} | {fmt(r["stressesPassed"])} | '
                     f'{fmt(r["stressMinNet"])} |')
        o.append('')
    o += ['## Chains C19 → C21 → C23 (§9.1; legacy and flat start kept distinct; never requalified)', '']
    if rep['chains']:
        o += ['| Composition | Basis | Class | Chained net | Chained marked DD | Switch charges | Abstained folds | '
              '≤ $35,000 flag (report-only) |', '|---|---|---|---|---|---|---|---|']
        for k, ch in sorted(rep['chains'].items()):
            comp, basis = k.split('/')
            if ch['class'] == 'blocked':
                o.append(f'| {comp} | {basis} | **blocked** ({"; ".join(ch["why"])[:120]}) | — | — | — | — | — |')
            else:
                o.append(f'| {comp} | {basis} | {ch["class"]} | {fmt(ch["net"])} | {fmt(ch["drawdown"])} | '
                         f'{fmt(ch["charges"])} | {ch["abstained"]} | {fmt(ch["within35"])} |')
        o += ['', 'The C24 primary has no forward slice (no later door); none is produced or reported.', '']
    else:
        o += ['Pending: no sealed §9.2 CPU detail supplied (`--details`).', '']
    if rep['slices']:
        o += ['## Slice rows (§9.2; CPU detail identity against the sealed GPU row)', '',
              '| Fold | Composition | Role | Basis | Blocked | Slice net | Marked DD | PL (liq.) | Banked DD (liq.) | '
              'Three caps | Gap | Carried lots | Lots | Occupancy | Net per held session |',
              '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|']
        for s in rep['slices']:
            o.append(f'| {s["fold"]} | {s["composition"]} | {s["role"]} | {s["basis"]} | {s["blocked"] or "—"} | '
                     f'{fmt(s["net"])} | {fmt(s["markedDd"])} | {fmt(s["principalLossLiq"])} | '
                     f'{fmt(s["bankedDdLiq"])} | {fmt(s["threeCaps"])} | {fmt(s["gap"])} | {s["carried"]} | '
                     f'{fmt(s["lots"])} | {fmt(s["occupancy"], 4)} | {fmt(s["netPerOccupiedSession"])} |')
        o.append('')
    o += ['## Continuous risk (§9.3; supplementary, never a gate)', '']
    if rep.get('continuous'):
        o += ['From the segregated option (b) diagnostic (`diagnostics/`; report-only, no feedback to selection).', '',
              '| Composition | Basis | A04D continuous (sealed rule) | Measure B | Boundaries | Limitations |',
              '|---|---|---|---|---|---|']
        for k, v in sorted(rep['continuous'].items()):
            comp, basis = k.split('/')
            note = '; '.join(v.get('limitations') or []) if v.get('status') == 'computed' else \
                f'{v.get("status")}' + (f': {v["why"]}' if v.get('why') else '')
            o.append(f'| {comp} | {basis} | {fmt(v.get("a04d"))} | {fmt(v.get("measureB"))} | '
                     f'{", ".join(v.get("kinds") or []) or "—"} | {note or "—"} |')
        o.append('')
    else:
        o += ['Pending: no segregated diagnostic supplied (`--diagnostics`).', '']
    o += ['## Concentration and causal removals (§9.4; report-only)', '',
          '| Cutoff | Composition | Primary | Centre net | Variant | Variant net | Share of net removed | Lots |',
          '|---|---|---|---|---|---|---|---|']
    for x in rep['concentration']:
        for v in x['causal'] or [{'variant': '—', 'net': None, 'shareOfNet': None, 'lots': None}]:
            o.append(f'| {x["cutoff"]} | {x["composition"]} | {x["primary"]} | {fmt(x["centreNet"])} | {v["variant"]} | '
                     f'{fmt(v["net"])} | {fmt(v["shareOfNet"], 4)} | {fmt(v["lots"])} |')
    o += ['', 'Net and funded lots by book and by calendar year per slice: `REPORT.json` `slices[].byBook`, '
          '`slices[].yearsRealized`.', '', '## §5.9 exposure of every fold primary (next-slice neighbourhood)', '',
          '| Fold | Slice door cutoff | Composition | n | Failed | P10 | P50 | Robust | P90 marked DD |',
          '|---|---|---|---|---|---|---|---|---|']
    for x in rep['exposure59']:
        o.append(f'| {x["fold"]} | {x["sliceDoorCutoff"]} | {x["composition"]} | {x["n"]} | {x["failed"]} | '
                 f'{fmt(x["p10"])} | {fmt(x["p50"])} | {fmt(x["robust"])} | {fmt(x["p90Dd"])} |')
    o += ['', '## Coverage per structural class (§13)', '',
          '| Cutoff | Arm / size | Search jobs | Requested | Distinct ids | Behavioural groups | Plausible |',
          '|---|---|---|---|---|---|---|']
    for c, cov in rep['coverage'].items():
        for k, x in cov.items():
            o.append(f'| {c} | {k} | {x["jobs"]} | {fmt(x["requested"])} | {fmt(x["distinctIds"])} | '
                     f'{fmt(x["behaviouralGroups"])} | {fmt(x["plausible"])} |')
    if rep.get('budget'):
        o += ['', '## Budget (both units; quantities kept separate)' +
              (' — SIMULATED' if rep['budget']['simulated'] else ''), '',
              '| Backend | Tries | Requested | Gate | Executed | Hits | In-call duplicates | Reserved | Settled | '
              'Outstanding | GPU-job s settled | CPU wall s |', '|---|---|---|---|---|---|---|---|---|---|---|---|']
        for b, t in rep['budget']['totals'].items():
            o.append(f'| {b} | {t["tries"]} | {fmt(t["requested"])} | {fmt(t["gate"])} | {fmt(t["executed"])} | '
                     f'{fmt(t["hit"])} | {fmt(t["inCallDuplicates"])} | {fmt(t["reserved"])} | {fmt(t["settled"])} | '
                     f'{fmt(t["outstanding"])} | {fmt(t["gpuJobSecondsSettled"])} | {fmt(t["cpuWallSeconds"])} |')
    o += ['', '## Benchmarks and context', '',
          ('Prior benchmark comparability (N/original, N/emergency, ALT6): **not applicable** to fixture evidence '
           '(synthetic doors). ALT6 and SD05 alternatives are context only, never promoted.' if ev == 'fixture' else
           'N/original and N/emergency from their existing sealed development records only (no new benchmark run); '
           'ALT6 and SD05 alternatives context only.'),
          '', f'Incidents recorded by the runner: {len(rep["incidents"])}.', '']
    return '\n'.join(o) + '\n'


def arms_markdown(rep):
    o = ['# MSD1-A05A arm report (report-only; standard §3.4: no superiority claim from one historical pair)\n',
         f'Evidence category: {rep["evidence"]}. The arm primaries and arm-leader supplements are segregated from the '
         'pooled selection: the generator verified that every supplement left the pooled primary unchanged.', '']
    for c, rows in rep['arms'].items():
        o += [f'## {c}', '', '| Composition | Seeded primary | Unseeded primary | Plain primary | Seeded leader | '
              'Unseeded leader | Plain leader |', '|---|---|---|---|---|---|---|']
        for r in rows:
            ap, ld = r['armPrimaries'] or {}, r['leaders']
            o.append(f'| {r["composition"]} | {ap.get("seeded") or "—"} | {ap.get("unseeded") or "—"} | '
                     f'{ap.get("plain") or "—"} | {ld.get("seeded", "—")} | {ld.get("unseeded", "—")} | '
                     f'{ld.get("plain", "—")} |')
        o.append('')
    return '\n'.join(o) + '\n'


def write(p, text):
    with open(p, 'w') as f:
        f.write(text)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--results', required=True)
    ap.add_argument('--details')
    ap.add_argument('--diagnostics')
    ap.add_argument('--ledger')
    ap.add_argument('--evidence', default='fixture', choices=('fixture', 'development'))
    ap.add_argument('--out', required=True)
    a = ap.parse_args(argv)
    os.makedirs(a.out, exist_ok=True)
    for f in ('REPORT.md', 'ARMS.md', 'REPORT.json', 'BLOCKED.json'):
        if os.path.exists(os.path.join(a.out, f)):
            os.remove(os.path.join(a.out, f))
    rep, problems = build(a)
    if problems:
        write(os.path.join(a.out, 'BLOCKED.json'), json.dumps(
            {'schema': SCHEMA, 'published': False, 'problems': problems}, indent=1, sort_keys=True) + '\n')
        print(f'report: BLOCKED ({len(problems)} integrity problems): {problems[:3]}', file=sys.stderr)
        return 5
    write(os.path.join(a.out, 'REPORT.json'), json.dumps(rep, indent=1, sort_keys=True, ensure_ascii=False,
                                                         allow_nan=False) + '\n')
    write(os.path.join(a.out, 'REPORT.md'), markdown(rep))
    write(os.path.join(a.out, 'ARMS.md'), arms_markdown(rep))
    print(json.dumps({'published': True, 'cutoffs': list(rep['cutoffs']), 'chains': len(rep['chains']),
                      'slices': len(rep['slices'])}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
