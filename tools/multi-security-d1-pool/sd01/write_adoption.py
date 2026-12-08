#!/usr/bin/env python3
"""MSD1 SD01 — writes security-discovery01/STANDARD_ADOPTION.json (standard 5.0.0, scope diagnostic).
   python3 -I tools/multi-security-d1-pool/sd01/write_adoption.py <repo> <readAt> <adoptedAt>
"""
import hashlib, json, os, sys

SD = 'research/multi-security-d1-pool/security-discovery01'


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def main(root, read_at, adopted_at):
    os.chdir(root)
    doors = json.load(open(os.path.join(SD, 'inputs', 'DOORS.json')))['doors']
    reg = json.load(open('docs/research/optimization-standard.versions.json'))
    cur = next(v for v in reg['versions'] if v['version'] == '5.0.0')
    a = {
        'kind': 'optimization-standard-adoption', 'schema': 1, 'study': SD, 'scope': 'diagnostic',
        'standard': {'path': 'docs/research/OPTIMIZATION_STANDARD.md', 'version': '5.0.0', 'sha256': cur['sha256']},
        'readAt': read_at, 'adoptedAt': adopted_at,
        'protocol': {'path': f'{SD}/PROTOCOL.md', 'sha256': sha(os.path.join(SD, 'PROTOCOL.md'))},
        'dateSplit': {'development': {'from': '2016-01-04', 'to': '2024-12-31'},
                      'validation': {'from': '2025-01-01', 'to': '2026-10-23'}, 'commonCompleteEndpoint': '2026-10-23'},
        'dateRanges': {'file': 'config/research/date-ranges.json', 'id': 'R1'},
        'dataPins': {s: {'file': d['doorFile'], 'bytes': d['bytes'], 'sha256': d['sha256'], 'through': '2024-12-31'}
                     for s, d in sorted(doors.items())},
        'objective': {
            'prioritizes': 'not-applicable',
            'primaryRule': 'No search, no optimization and no strategy evaluation: a frozen, descriptive raw-price '
                           'pullback/recovery discovery score over 2016-01-04 -> 2024-12-31 (PROTOCOL.md section 8: equal-weight '
                           'mean of five percentiles of medians over 36 central cells), liquidity as a separate gate. Nothing '
                           'is selected for optimization or deployment; the ranking is exploratory input to the owner\'s Gate D1.',
            'roles': []},
        'risk': {'maximumMinuteDrawdown': 40000, 'principalBudget': 100000, 'policy': 're-40-25-25@1.0.0',
                 'principalLossLimit': 25000, 'bankedDdLimit': 25000, 'secondaryMarkedDd': 35000,
                 'denominator': 'one fixed $100,000 principal budget (unchanged program policy). SD01 computes no pooled '
                                'replay and no risk-cap metric; its economic proxy uses one hypothetical $100,000 slot, '
                                'non-compounding, 5 bps per side, 11 % simple interest (PROTOCOL.md section 4.1).'},
        'budget': {'distinctProposals': 0, 'backendEvaluations': 0,
                   'notes': 'Brief section 7: zero official GPU evaluations; no D1 or pool backtests; CPU numerical discovery '
                            'analysis <= 8 elapsed hours including reruns (pilot first).'},
        'evaluationBackend': {
            'policy': 'non-official-cpu', 'purpose': 'diagnostic',
            'justification': 'Brief section 0/7: CPU numerical analysis of historical raw prices only (no strategy engine, '
                             'no lot, no D1 or pooled evaluation); zero official GPU evaluations; never presented as '
                             'official optimization evidence.'},
        'chronologicalConsequence': 'not applicable: no selection is made; the fold tables are descriptive and the ranking '
                                    'carries no chronological claim (PROTOCOL.md sections 5 and 8).',
        'deviations': [
            {'id': 'DP1', 'section': '§7.7 [M]', 'kind': 'departure',
             'description': 'Static SVG charts with captions (normalized prices, episodes, heatmaps, frequency/productivity, '
                            'overlap matrix) are produced in charts/ beside the written report.',
             'justification': 'The brief explicitly requires static plots (PNG or SVG) and a chart index.',
             'userAgreement': f'{SD}/brief/BRIEF.md section 5 ("static plots as PNG or SVG with captions"; item 4)'},
            {'id': 'DP2', 'section': '§1.3 [M][S]', 'kind': 'departure',
             'description': 'dataPins are the 67 physically bounded D24 door files (byte prefixes through 2024-12-31), not '
                            'the canonical files through the validation end: verifying a canonical prefix would parse the row '
                            'after the pin.',
             'justification': 'keeps the validation window sealed, including timestamps, inventories and tests',
             'userAgreement': f'{SD}/brief/BRIEF.md section 2 ("No post-development price, volume or timestamp parsing, '
                              'including inventory probes ... Do not read the row after a pin to verify the boundary")'},
            {'id': 'DP3', 'section': '§2.1 [M]', 'kind': 'departure',
             'description': 'The program risk policy re-40-25-25@1.0.0 (marked DD <= $40,000; trade principal loss <= '
                            '$25,000; banked DD <= $25,000; $35,000 marked DD a secondary check) is recorded unchanged instead '
                            'of the single $35,000 ceiling. SD01 computes no pooled replay and applies no risk cap.',
             'justification': 'the MSD1 program policy restated by the brief',
             'userAgreement': f'{SD}/brief/BRIEF.md section 0 ("risk policy re-40-25-25@1.0.0 remain unchanged ($40k marked '
                              'DD/$25k principal loss/$25k banked DD; $35k secondary check)")'},
            {'id': 'AD1', 'section': '§0.3, §1.3', 'kind': 'adaptation',
             'description': 'Validation end 2026-10-23 (the program\'s sealed window, A01 AD7) inside R1; never opened.',
             'justification': 'brief section 2', 'userAgreement': None},
            {'id': 'AD2', 'section': '§2.3-§2.4, §4, §5.1', 'kind': 'adaptation',
             'description': 'No search, roles, Pareto set or search gates: a descriptive discovery score (PROTOCOL.md '
                            'section 8); verification by synthetic tests incl. a future-data mutation test and a bounded '
                            'door-reader test, a real-data prefix-causality check and a deterministic rerun.',
             'justification': 'brief sections 3, 5 and 7 (exploratory descriptive research)', 'userAgreement': None},
        ],
    }
    path = os.path.join(SD, 'STANDARD_ADOPTION.json')
    with open(path, 'w') as f:
        json.dump(a, f, indent=1)
        f.write('\n')
    print(path, sha(path))


if __name__ == '__main__':
    main(*sys.argv[1:4])
