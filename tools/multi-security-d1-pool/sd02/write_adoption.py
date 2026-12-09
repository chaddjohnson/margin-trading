#!/usr/bin/env python3
"""MSD1 SD02 — writes security-discovery02/STANDARD_ADOPTION.json (standard 5.0.0, scope diagnostic).
   python3 -I -B tools/multi-security-d1-pool/sd02/write_adoption.py <repo> <readAt> <adoptedAt>
"""
import hashlib, json, os, sys

SD = 'research/multi-security-d1-pool/security-discovery02'
BRIEF = f'{SD}/brief/BRIEF.md'


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def main(root, read_at, adopted_at):
    os.chdir(root)
    with open('docs/research/optimization-standard.versions.json') as f:
        reg = json.load(f)
    cur = next(v for v in reg['versions'] if v['version'] == '5.0.0')
    a = {
        'kind': 'optimization-standard-adoption', 'schema': 1, 'study': SD, 'scope': 'diagnostic',
        'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': cur['sha256']},
        'readAt': read_at, 'adoptedAt': adopted_at,
        'protocol': {'path': f'{SD}/PROTOCOL.md', 'sha256': sha(os.path.join(SD, 'PROTOCOL.md'))},
        'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'},
                      'validation': {'from': '2025-01-01', 'to': '2026-10-23'}, 'commonCompleteEndpoint': '2026-10-23'},
        'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
        'discoveryData': {
            'manifest': f'{SD}/inputs/DATA_MANIFEST.json (frozen at freeze 2; snapshot byte pins of canonical files, '
                        'minute tails and daily vendor files with sha256)',
            'window': '2016-01-04 → the latest completed NYSE session at the snapshot (brief §1)',
            'note': 'Not declared as dataPins: the discovery data reach past the program validation end and are not a '
                    'formal research window; the preflight correctly refuses pins after the validation end, and SD02 does '
                    'not weaken that guard (brief §1). See departure DP2.'},
        'objective': {
            'prioritizes': 'not-applicable',
            'primaryRule': 'No search, no optimization and no strategy evaluation: frozen descriptive raw-price discovery '
                           'scores per detector (R-H, HYS, APR; PROTOCOL.md §9.1: equal-weight mean of five percentiles of '
                           'medians over 36 central cells) and a predeclared consolidated score (1/3 each, §9.2) over the full '
                           'available history, liquidity a separate gate (§8). Nothing is selected for optimization or '
                           'deployment; candidate tiers are proposals for the owner\'s Gate D1.',
            'roles': []},
        'risk': {'maximumMinuteDrawdown': 40000, 'principalBudget': 100000, 'policy': 're-40-25-25@1.0.0',
                 'principalLossLimit': 25000, 'bankedDdLimit': 25000, 'secondaryMarkedDd': 35000,
                 'denominator': 'one fixed $100,000 principal budget (unchanged program policy). SD02 computes no pooled '
                                'replay and no risk-cap metric; its economic proxy uses one hypothetical $100,000 slot, '
                                'non-compounding, 5 bps per side, 11 % simple interest (PROTOCOL.md §7).'},
        'budget': {'distinctProposals': 0, 'backendEvaluations': 0,
                   'notes': 'Brief §6: zero official GPU evaluations; no D1, pool or strategy backtests; CPU numerical '
                            'discovery analysis <= 8 elapsed hours including reruns (pilot first); acquisition bounded by '
                            'provider limits; no paid data.'},
        'evaluationBackend': {
            'policy': 'non-official-cpu', 'purpose': 'diagnostic',
            'justification': 'Brief §0/§6: CPU analysis of historical raw prices only (no strategy engine, lot, D1 or pooled '
                             'evaluation); zero official GPU evaluations; never presented as official optimization evidence.'},
        'chronologicalConsequence': 'not applicable: no selection for optimization is made; fold tables are descriptive; '
                                    'the ranking carries no chronological claim (PROTOCOL.md §7, §9).',
        'deviations': [
            {'id': 'DP1', 'section': '§7.7 [M]', 'kind': 'departure',
             'description': 'SVG charts (normalized price small multiples, overlays, representative episodes with detector '
                            'events and rearms, recovery-probability grids with counts, rank comparison, productivity, overlap) '
                            'with a chart index, beside the Markdown tables (the decision surface).',
             'justification': 'The brief expressly authorizes these charts for SD02, overriding the standing no-visuals preference.',
             'userAgreement': f'{BRIEF} §7 ("Charts expressly authorized for this brief, overriding standing no-visuals preference only for SD02")'},
            {'id': 'DP2', 'section': '§1.1, §1.2, §1.12, §1.13 [M]', 'kind': 'departure',
             'description': 'Security-selection discovery reads raw prices of the full available history 2016-01-04 → the '
                            'snapshot session (past the development end and past R1\'s validation end), from read-only '
                            'snapshot pins and an isolated discovery vintage. No strategy backtest, phenotype fitting, holdout '
                            'run or sealed strategy output is involved. Consequence: 2025-01-01 → 2026-10-23 and later dates '
                            'are discovery-informed at the security-selection level (never again a pristine holdout for '
                            'finalists of this universe).',
             'justification': 'The owner explicitly authorizes full-history raw-price discovery for SD02 only.',
             'userAgreement': f'{BRIEF} §1 ("authorizes SD02 raw-price recovery, discovery and liquidity analysis from 2016 '
                              'through the latest available completed trading session")'},
            {'id': 'DP3', 'section': '§2.1 [M]', 'kind': 'departure',
             'description': 'The program risk policy re-40-25-25@1.0.0 is recorded unchanged instead of the single $35,000 '
                            'ceiling; SD02 computes no pooled replay and applies no risk cap.',
             'justification': 'the MSD1 program policy restated by the brief',
             'userAgreement': f'{BRIEF} §0 ("existing re-40-25-25@1.0.0 risk constraints ($40k marked DD, $25k principal '
                              'loss, $25k banked DD; $35k marked DD secondary)")'},
            {'id': 'DP4', 'section': '§1.3 [M][S]', 'kind': 'departure',
             'description': 'No dataPins: the discovery data are pinned in inputs/DATA_MANIFEST.json (frozen at freeze 2), '
                            'because they extend past the validation end that dataPins may not exceed.',
             'justification': 'do not change global validation guards to make SD02 work',
             'userAgreement': f'{BRIEF} §1 ("Do not change global validation guards or old study protocols to make SD02 '
                              'work. Use an isolated, explicit, read-only discovery data-access policy and data namespace, '
                              'with manifest and logs")'},
            {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
             'description': 'dateSplit records the program windows (development 2016-01-04 → 2024-12-31; strategy validation '
                            '2025-01-01 → 2026-10-23, never used for any strategy evaluation here).',
             'justification': 'program decision (A01 AD7); SD02 does not choose a new validation window (brief §1)',
             'userAgreement': None},
            {'id': 'AD2', 'section': '§2.3-§2.4, §4, §5.1', 'kind': 'adaptation',
             'description': 'No search, roles, Pareto set or search gates: descriptive discovery scores; verification by '
                            'synthetic tests, the SD01 bridge gate, real-data prefix causality and future mutation for all '
                            'three detectors, and a deterministic rerun.',
             'justification': 'brief §2–§6 (exploratory descriptive research)', 'userAgreement': None},
            {'id': 'AD3', 'section': '§3.1', 'kind': 'adaptation',
             'description': 'Incumbent securities (DE, DIS, GDX, ITB, IYT, VGT) are ordinary candidates; no incumbent '
                            'configuration is evaluated (no strategy evaluation at all).',
             'justification': 'brief §0', 'userAgreement': None},
        ],
    }
    path = os.path.join(SD, 'STANDARD_ADOPTION.json')
    with open(path, 'w') as f:
        json.dump(a, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print(path, sha(path))


if __name__ == '__main__':
    main(*sys.argv[1:4])
