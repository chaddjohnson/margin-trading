"""MSD1-SD05 determinism check (PROTOCOL.md §9): the freeze, the registry and the continuous-risk file are rebuilt from
permuted input orders and must reproduce the canonical content hashes exactly.

usage: python3 -I -B determinism.py --repo R --freeze DIR --risk DIR --out FILE [--seeds 11,23,37,41,53]
exit: 0 identical · 1 a hash differs · 4 integrity (input pins)
"""
import argparse
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import risk as R  # noqa: E402
import sd05_select as S  # noqa: E402
import sd05common as C  # noqa: E402


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--freeze', required=True)
    ap.add_argument('--risk', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--seeds', default='11,23,37,41,53')
    a = ap.parse_args(argv)
    seeds = [int(x) for x in a.seeds.split(',')]
    runs = []
    try:
        canon_f = C.read_json(os.path.join(a.freeze, 'SD05_FREEZE.json'))
        canon_r = C.read_json(os.path.join(a.freeze, 'registry.json'))
        canon_k = C.read_json(os.path.join(a.risk, 'continuous-risk-exposure.json'))
        rules = C.load_rules(a.repo)
        files = {i['file'].split('security-discovery04/')[1]: os.path.join(a.repo, i['file']) for i in rules['inputs']}
        for k, seed in enumerate(seeds):
            h, content, registry = S.run(a.repo, None, seed, write=False)
            chains = C.read_json(files['results/chronology/chains.json.gz'])
            tested = C.read_json(files['analysis/C24-tested.json.gz'])
            rng = random.Random(seed)
            chains['chains'] = rng.sample(chains['chains'], len(chains['chains']))
            tested['tested'] = rng.sample(tested['tested'], len(tested['tested']))
            rk = R.build({'contentSha256': h, **content}, chains, tested, rules)
            runs.append({'seed': seed, 'freeze': h, 'registry': C.content_hash(registry), 'risk': C.content_hash(rk),
                         'freezeEqual': h == canon_f['contentSha256'], 'registryEqual': C.content_hash(registry) == canon_r['contentSha256'],
                         'riskEqual': C.content_hash(rk) == canon_k['contentSha256']})
            C.progress(k + 1, len(seeds), 'permutations', 'determinism')
    except (C.Sd05Error, ValueError, OSError, KeyError) as e:
        print(f'INTEGRITY: {e!r}', file=sys.stderr)
        return 4
    ok = all(r['freezeEqual'] and r['registryEqual'] and r['riskEqual'] for r in runs)
    res = {'schema': 'msd1-sd05-determinism/1', 'canonical': {'freeze': canon_f['contentSha256'], 'registry': canon_r['contentSha256'],
                                                               'risk': canon_k['contentSha256']}, 'runs': runs, 'identical': ok}
    C.write_json(a.out, res)
    print(json.dumps({'identical': ok, 'runs': len(runs)}))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
