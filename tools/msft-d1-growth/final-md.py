#!/usr/bin/env python3
# P9-MSFT — FINAL_CANDIDATES.md and OUTCOME_IDENTITY_RECONCILIATION.md: each = its hand-written narrative
# (reports/narrative/FINAL.md, RECON.md) followed by tables generated here from the sealed outcome, the frozen selection, the
# sealed validation, the sealed sequential verdicts and the independent reconciliation outputs
# (reports/tables/outcome-reconciliation*.json). Report-only; it never writes a sealed record.
#   python3 -I tools/msft-d1-growth/final-md.py
import json
import os

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ST = os.path.join(REPO, 'research', 'msft-d1-growth')
J = lambda *p: json.load(open(os.path.join(ST, *p), encoding='utf-8'))
O = J('results', 'outcome.json')
V = J('results', 'validation', 'validation.json')
FZ = J('FROZEN_SELECTION.json')
SEQ = J('results', 'sequential.json')
REC = J('reports', 'tables', 'outcome-reconciliation.json')
MUT = J('reports', 'tables', 'outcome-reconciliation-mutations.json')
ARMS = 'DGCJS'


def m(x):
    if x is None or isinstance(x, str):
        return '—'
    return ('−$' if x < 0 else '$') + f'{abs(x):,.2f}'


def ok(b):
    return '—' if b is None else '✓' if b else '✗'


def pct(x):
    return '—' if x is None or isinstance(x, str) else f'{100 * x:.1f} %'


# the validation join, by (arm, id) and kind 'selected' only (the identity rule of the outcome; a missing or duplicate row is a
# reconciliation failure, shown here as "—")
sel_rows = {}
for r in V['rows']:
    if r.get('kind') == 'selected':
        sel_rows.setdefault((r['arm'], r['id']), []).append(r)
row = lambda f: (sel_rows.get((f['arm'], f['id'])) or [None])[0] if len(sel_rows.get((f['arm'], f['id'])) or []) == 1 else None
fins = sorted(O['finalists'], key=lambda f: (ARMS.index(f['arm']), not f['primary'], f['id']))

fin = ['## A. Every finalist, joined by (arm, id) — the sealed outcome record', '',
       'a = Q1–Q6 at C24 (development 2016–2024); b = the arm primary AND its independent chronological procedure (C19 → C21 → C23, '
       '2020–2024 chained) supported; c = V1 ∧ V2 ∧ V3 on the single 2025-01-02 → 2026-10-30 evaluation on FULL (V1 validation P&L > 0; '
       'V2 validation reset DD ≤ $35,000; V3 whole-run DD ≤ $35,000); d = evidence sufficiency ES1–ES3 at C24 (PROTOCOL.md §12, departure DP1). '
       'Research candidate = a ∧ b ∧ c ∧ d; development-only = a primary with a ∧ ¬b ∧ c; insufficient evidence = a primary with a ∧ b ∧ c ∧ ¬d.', '',
       '| Arm | Identity (id) | Candidate label | Roles | Dev net / marked DD | Val. P&L | Val. reset DD | Whole-run net / DD | a | b | V1 V2 V3 | c | d (failed) | Result |',
       '|---|---|---|---|---:|---:|---:|---:|:---:|:---:|:---:|:---:|:---:|---|']
for f in fins:
    r = row(f)
    v = f.get('validation') or {}
    res = ('RESEARCH CANDIDATE' if f['candidate'] else 'development-only' if f['developmentOnly'] else
           'insufficient evidence' if f['insufficientEvidence'] else '—')
    dtxt = ok(f['d']) + ('' if f['d'] else ' (' + ', '.join(f['sufficiency']['failed']) + ')')
    fin.append(f"| {f['arm']} | `{f['id']}` | `{f['candidateLabel']}` | {'; '.join(f['roles'])} | {m(f['centreNet'])} / {m(f['centreDd'])} | "
               f"{m(r and r['sliceNet'])} | {m(r and r['sliceDd'])} | {m(r and r['wholeNet'])} / {m(r and r['wholeDd'])} | {ok(f['a'])} | {ok(f['b'])} | "
               f"{ok(v.get('V1'))} {ok(v.get('V2'))} {ok(v.get('V3'))} | {ok(f['c'])} | {dtxt} | {res} |")
fin += ['', 'Governance label of each finalist (frozen before the validation door opened; `FROZEN_SELECTION.json`):', '',
        '| Arm | id | Governance label |', '|---|---|---|']
for f in fins:
    fin.append(f"| {f['arm']} | `{f['id']}` | {f['governanceLabel']} |")
fin += ['', f"**Sealed outcome:** {O['outcome']}", '', f"Ceiling: {O['ceiling']}.", '',
        f"Research candidates: {len(O['candidates'])}" + ((' — ' + '; '.join(f"{x['arm']} `{x['id']}` `{x['label']}`" for x in O['candidates'])) if O['candidates'] else '') + '. '
        f"Development-only: " + ('; '.join(f"{x['arm']} `{x['id']}` `{x['label']}`" for x in O['developmentOnly']) or 'none') + '. '
        f"Insufficient evidence: " + ('; '.join(f"{x['arm']} `{x['id']}` `{x['label']}`" for x in O['insufficientEvidence']) or 'none') + '.', '']
fin += ['## B. Evidence sufficiency of every finalist at C24 (ES1–ES3; binding on the determination only)', '',
        'ES1: ≥ 10 funded lots (and ≥ 3 per family for C, J and S); ES2: ≥ 5 episodes and entries in ≥ 4 calendar years; ES3: the top '
        'episode ≤ 50 % of the development net (undefined when the net is ≤ 0: fails).', '',
        '| Arm | id | Lots (D1 / Growth) | Episodes | Entry years | Top-episode share | ES1 | ES2 | ES3 |', '|---|---|---:|---:|---|---:|:---:|:---:|:---:|']
for f in fins:
    s = f['sufficiency']
    fin.append(f"| {f['arm']} | `{f['id']}` | {s['lots']} ({s['familyLots']['D1']} / {s['familyLots']['G']}) | {s['episodes']} | {', '.join(s['entryYears']) or '—'} | "
               f"{pct(s['topEpisodeShare'])} | {ok(s['ES1'])} | {ok(s['ES2'])} | {ok(s['ES3'])} |")
fin += ['', '## C. The chronological procedures (sealed `results/sequential.json`)', '',
        '| Arm | Fold primaries C19 → C21 → C23 | Net 2020–2024 | Strict DD | Supported | Verdict |', '|---|---|---:|---:|:---:|---|']
for p in SEQ['procedures']:
    fin.append(f"| {p['population']} | {' → '.join('`' + (l or 'none') + '`' for l in p['labels'])} | {m(p['net'])} | {m(p['drawdown'])} | {ok(p['supported'])} | {p['verdict']} |")
fin += ['', '## D. External controls on the same validation (descriptive; chosen with 2016–2026 VGT/GDX history in view — never members, finalists or candidates)', '',
        '| Control | Arm | Val. P&L | Val. reset DD | Whole-run net | Whole-run DD |', '|---|---|---:|---:|---:|---:|']
for r in V['rows']:
    if r.get('kind') == 'control':
        fin.append(f"| `{r['label']}` | {r['arm']} | {m(r['sliceNet'])} | {m(r['sliceDd'])} | {m(r['wholeNet'])} | {m(r['wholeDd'])} |")
cp = V.get('compute') or {}
fin += ['', '## E. The validation evaluation', '',
        f"Door {V['door']}, slice {V['slice'][0]} → {V['slice'][1]} (boundary {V['boundary']}), job `{V['job']}`, attestation `{V['attestation']}`, backend `{V['backend']}`, "
        f"head `{V['head']}`, {V['requested']:,} requested ({cp.get('fresh', 0):,} fresh, {cp.get('archiveHits', 0)} archive hits), finished {V['finished']}. "
        f"Label: {V['label']}. Basis: {V['basis']}", '']

rec = ['## A. Independent reconciliation (`tools/msft-d1-growth/reconcile.py`; a separate Python implementation that never imports the study code)', '',
       f"Result: **{'PASS' if REC['ok'] else 'FAIL'}** — {REC['checks']} checks, {len(REC['failed'])} failed. Identity: {REC['identity']}.", '',
       '| Record | sha256 |', '|---|---|'] + [f'| `{k}` | `{v}` |' for k, v in REC['hashes'].items()] + ['']
rec += ['| Arm | id | Label | Primary | a | b | d | Val. P&L | Val. reset DD | Whole-run DD | V1 V2 V3 | c |', '|---|---|---|:---:|:---:|:---:|:---:|---:|---:|---:|:---:|:---:|']
for f in REC['finalists']:
    rec.append(f"| {f['arm']} | `{f['id']}` | `{f['label']}` | {ok(f['primary'])} | {ok(f['qualified'])} | {ok(f['b'])} | {ok(f['d'])} | {m(f.get('validationNet'))} | "
               f"{m(f.get('validationResetDd'))} | {m(f.get('fullDd'))} | {ok(f.get('V1'))} {ok(f.get('V2'))} {ok(f.get('V3'))} | {ok(f.get('c'))} |")
show = lambda xs: ', '.join(x['arm'] + ' `' + x['id'] + '`' for x in xs) or 'none'
rec += ['', f"Recomputed sets — candidates: {show(REC['candidates'])}; development-only: {show(REC['developmentOnly'])}; insufficient evidence: "
        f"{show(REC['insufficientEvidence'])} — each checked equal to the sealed outcome (checks below).", '']
rec += ['Sequential verdicts recomputed (complete fold chain, net > 0, strict DD ≤ $35,000):', '', '| Arm | Net 2020–2024 | DD | Supported (recomputed) |', '|---|---:|---:|:---:|']
for p in REC['sequential']:
    rec.append(f"| {p['population']} | {m(p['net'])} | {m(p['drawdown'])} | {ok(p['supported'])} |")
rec += ['', '## B. Mutation tests (`tools/msft-d1-growth/reconcile-mutations.py`): each forged record must fail on its own semantic check', '',
        f"Result: **{'PASS' if MUT['ok'] else 'FAIL'}** — {MUT['passed']} / {MUT['cases']} cases (the unmodified copy must pass). Every mutated copy also trips the "
        'file-hash checks; a case passes only if the named semantic check fails as well (a crash is a failure).', '',
        '| Case | Mutated file | Exit | Semantic failure(s) observed | Hash failures | Pass |', '|---|---|---:|---|---:|:---:|']
for r in MUT['results']:
    sem = '; '.join(r.get('semanticFailures') or []) or '—'
    rec.append(f"| {r['case']} | {('`' + r['file'] + '`') if r.get('file') else '—'} | {r['exit']} | {sem.replace('|', '/')} | {len(r.get('hashFailures') or [])} | {ok(r['pass'])} |")
rec += ['', '## C. The full check list', '', '| # | Check | OK |', '|---:|---|:---:|'] + [f"| {i + 1} | {c['check'].replace('|', '/')} | {ok(c['ok'])} |" for i, c in enumerate(REC['checkList'])] + ['']

for name, body, narr in (('FINAL_CANDIDATES.md', fin, 'FINAL.md'), ('OUTCOME_IDENTITY_RECONCILIATION.md', rec, 'RECON.md')):
    nf = os.path.join(ST, 'reports', 'narrative', narr)
    n = open(nf, encoding='utf-8').read().rstrip() if os.path.exists(nf) else f'# {name[:-3]}\n\n_(narrative pending)_'
    with open(os.path.join(ST, name), 'w', encoding='utf-8') as f:
        f.write(n + '\n\n---\n\n_Sections below are generated by `tools/msft-d1-growth/final-md.py` from the sealed records (report-only)._\n\n' + '\n'.join(body) + '\n')
    print('wrote', name, len(body), 'generated lines')
