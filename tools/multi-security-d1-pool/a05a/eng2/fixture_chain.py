#!/usr/bin/env python3
"""MSD1 A05A offline continuation §4: a compact sealed FIXTURE campaign spanning all four cutoffs, every size and all
three arms. It runs runner v2 → main.ts (ts-fixture, MINI) for SD05-01, -12, -23, -24, -32 and -38 at C19, C21, C23 and
C24 (96 jobs). Its sealed records feed the integrated report generator (report.py) and its negative tests. Synthetic
doors only: the counts are simulated, nothing is charged, and no market data is read.

  python3 -I -B fixture_chain.py --work DIR
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
A05A = os.path.dirname(HERE)
sys.path.insert(0, A05A)
sys.dont_write_bytecode = True
import runner_v2 as R  # noqa: E402

COMPS = ['SD05-01', 'SD05-12', 'SD05-23', 'SD05-24', 'SD05-32', 'SD05-38']
SCOPE = ';'.join(f'{c}:{",".join(COMPS)}' for c in R.CUTOFFS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--work', required=True)
    a = ap.parse_args()
    work = os.path.abspath(a.work)
    if os.path.exists(work):
        raise SystemExit(f'{work} exists')
    os.makedirs(work)
    apf = os.path.join(work, 'approval.json')
    with open(apf, 'w') as f:
        json.dump({'schema': R.APPROVAL_SCHEMA, 'fixture': True, 'schedule': 'mini', 'scope': R.parse_scope(SCOPE),
                   'matrixSha256': R.sha_file(R.MATRIX_FILE),
                   'limits': {'requestedEvaluations': 10 ** 6, 'gpuJobSeconds': 10 ** 5},
                   'perJobGpuSeconds': {'search': 120, 'confirmation': 120}}, f, sort_keys=True)
    env = {k: v for k, v in os.environ.items() if not k.startswith(('MSD1_A05A_', 'MT_'))}
    env.update(A05A_TEST_LEDGER=os.path.join(work, 'ledger'), GPU_POLICY_PURPOSE='parity-test',
               A05A_NODE=os.environ.get('A05A_NODE') or shutil.which('node'))
    out = {}
    for cmd in ('run', 'verify', 'analyze'):
        c = [sys.executable, '-I', '-B', os.path.join(A05A, 'runner_v2.py'), cmd, '--results', os.path.join(work, 'res'),
             '--approval', apf, '--scope', SCOPE, '--backend', 'ts-fixture']
        if cmd == 'analyze':
            c += ['--out', os.path.join(work, 'analysis.json')]
        cp = subprocess.run(c, env=env, capture_output=True, text=True, timeout=3600)
        out[cmd] = cp.returncode
        if cp.returncode != 0:
            print(cp.stderr[-2000:], file=sys.stderr)
            break
    print(json.dumps({'scope': SCOPE, 'exits': out}))
    return 0 if all(v == 0 for v in out.values()) else 1


if __name__ == '__main__':
    sys.exit(main())
