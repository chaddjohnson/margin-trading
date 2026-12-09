#!/usr/bin/env python3
"""MSD1 SD02 — planning for SD03/SD04 (PROTOCOL.md §12; no execution, no GPU work). Writes results/pools/planning.json.

Counts: 1–5 distinct securities (never more than five), m frozen phenotypes per security; verified by enumeration for
small n. Estimates use measured campaign anchors with explicit ranges (kernel-only speeds are never guarantees).
  python3 -I -B tools/multi-security-d1-pool/sd02/planning.py <repoRoot>
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sd02 as A  # noqa: E402

SD = 'research/multi-security-d1-pool/security-discovery02'
ANCHORS = {
    'A03_end_to_end_evals_per_hour': 6012270 / (4 + 1 / 60),     # 6,012,270 official evaluations in ≈ 4 h 01 min (A03 REPORT)
    'A03_evals_per_config': 6012270 / 9072,                       # ≈ 663: centre + selection/confirmation neighbourhoods
    'A04D_centre_stage_requested_per_s': 1038,                    # A04D S1 (Phase 14 binary), REPORT §10
    'A04D_full_detail_slice_items_per_s': (16, 25),               # fold slices with full detail
    'A04D_total': {'evaluations': 1543973, 'job_wall_h': 35050 / 3600},
    'A01_search_evals': 103.9e6, 'A01_gpu_job_h': 12.6, 'A01_symbol_cutoffs': 28,
}


def plan():
    a = ANCHORS
    rate = a['A03_end_to_end_evals_per_hour']
    per_sc = a['A01_gpu_job_h'] / a['A01_symbol_cutoffs']  # ≈ 0.45 GPU-job hours per symbol-cutoff
    out = {'anchors': a, 'sizes': {}, 'enumeration_check': {}}
    for n in (1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30):
        for m in (1, 3):
            e = A.enumerate_configs(n, m) if n <= 12 else None
            c = A.config_counts(n, m)
            if e is not None:
                out['enumeration_check'][f'n{n}m{m}'] = {'enumerated': e, 'formula': [c['sets'], c['configs']], 'equal': e == (c['sets'], c['configs'])}
    for n in (6, 12, 15, 20, 25, 30):
        c1, c3 = A.config_counts(n, 1), A.config_counts(n, 3)
        centres = c3['configs']
        rung_n = min(22000, centres)
        full_n = min(1200, centres)
        prog = centres + rung_n * 17 + full_n * 4 * a['A03_evals_per_config']
        a03 = centres * a['A03_evals_per_config']
        sd03 = n * 4 * per_sc
        out['sizes'][n] = {
            'securities_sets': c1['sets'], 'by_k': c1['by_k'], 'one_book': c1['standalone'], 'multi_book': c1['multi'],
            'configs_m3': centres, 'configs_m3_by_k': c3['configs_by_k'], 'configs_m3_one_book': c3['configs_by_k'][1],
            'configs_m3_multi_book': c3['configs_multi'],
            'nominal_centres_evals': centres, 'nominal_centres_h': (centres / rate, centres / (a['A04D_centre_stage_requested_per_s'] * 3600)),
            'progressive_evals': prog, 'progressive_h_mid': prog / rate, 'progressive_h_range': (0.5 * prog / rate, 2 * prog / rate),
            'a03_density_evals': a03, 'a03_density_h': a03 / rate,
            'sd03_standalone_h_mid': sd03, 'sd03_standalone_h_range': (0.75 * sd03, 2 * sd03),
        }
    return out


def main(root):
    out = plan()
    p = os.path.join(root, SD, 'results', 'pools', 'planning.json')
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    for n, v in out['sizes'].items():
        print(n, v['securities_sets'], v['by_k'], v['configs_m3'], round(v['progressive_evals'] / 1e6, 2), round(v['progressive_h_mid'], 1),
              round(v['a03_density_h']), round(v['sd03_standalone_h_mid'], 1))
    print(all(x['equal'] for x in out['enumeration_check'].values()), len(out['enumeration_check']))


if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1]))
