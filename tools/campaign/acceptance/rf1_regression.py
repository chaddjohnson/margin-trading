#!/usr/bin/env python3
"""RF1 regression (MSD1 A05A preparation, owner decision SD05-G2): the frozen reproducer of the zero-GPU CPU-stage
one-second timeout, run with the real supervisor, a transient watchdog and disposable systemd user units on a temporary
campaign root (the acceptance harness of run_acceptance.py; synthetic fixtures only, no market data, no strategy code,
no GPU work; the GPU-declaring stages only pass the read-only nvidia-smi VRAM admission check).

RF1 (SD05 rehearsal finding, research/multi-security-d1-pool/security-discovery05/rehearsal/HISTORY.md run 1): the
supervisor turned a stage's `budget.reserve.gpuJobSeconds` into its unit's runtime guard whether or not the stage
declared a GPU, `RuntimeMaxSec = max(1, int(reserve))`, so a CPU-only stage that explicitly reserved 0 GPU seconds was
killed after 1 s and classified `budget`.

The required behaviour (the checks below; FAIL on the affected tool, PASS on the fixed one):
  A  a CPU-only stage that explicitly reserves 0 GPU-job seconds runs longer than 1 s under its own finite wall timeout
     (RuntimeMaxSec = timeouts.maxSeconds, guard "stage") and completes, charging 0 / 0;
  B  the same stage over-running its wall timeout is ended by the wall guard (class "timeout", not "budget");
  C  a failure of that stage (worker lost) is retried and recovers; the ledger closes with nothing open;
  D  validation: a positive GPU-time reservation on a stage without resources.gpu is refused (mislabeling); a GPU stage
     must reserve a valid positive amount (>= 1 s: zero, sub-second, negative, non-numeric and boolean are refused); an
     omitted capped counter still fails closed at preflight;
  E  a GPU stage keeps its hard time cap from the reservation (RuntimeMaxSec 6, class budget, charged in full);
  F  the wall guard still binds a GPU stage when it is tighter than the reservation (guard "stage", class timeout);
  G  a CPU stage without any reservation under zero caps (the SD05 workaround) still completes unchanged.

  python3 -I -B tools/campaign/acceptance/rf1_regression.py --evidence DIR [--keep]

Writes DIR/rf1-matrix.json and the scenario evidence. Exit 0 only if every check passed and no unit is left.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import run_acceptance as RA  # noqa: E402  (the harness of the tool copy under test)
from campaignops import budget as B  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import sha256_file, ts_of, utcnow  # noqa: E402

MEM = {'memoryHigh': '256M', 'memoryMax': '512M'}
GPU = {**MEM, 'gpu': {'vramMiB': 256}}
CAPS0 = {'gpuJobSeconds': 0, 'requestedEvaluations': 0}


def _att(c, cid, sid):
    return (c.status(cid) or {}).get('stages', {}).get(sid, {}).get('attempts') or []


def _dur(a):
    try:
        return round(ts_of(a['endedAt']) - ts_of(a['startedAt']), 2)
    except (KeyError, TypeError, ValueError):
        return None


def _totals(c, cid, caps):
    return B.Budget(Store(c.root, cid).dir, caps).totals()


def _refused(c, cid, stages, needle, **over):
    """init must refuse the manifest (nothing initialized, nothing launched); returns (ok, detail)."""
    p = c.manifest(cid, stages, **over)
    cp = c.cli('init', p, check=False)
    out = cp.stdout + cp.stderr
    ok = cp.returncode != 0 and all(n in out for n in needle) and not os.path.exists(Store(c.root, cid).p('status.json'))
    return ok, f'exit {cp.returncode}: {out[-400:]}'


def scenario(c):
    c.watchdog()
    # ---- A: CPU-only stage explicitly reserving zero GPU seconds, finite wall timeout, runs > 1 s, completes
    cid = 'rf1-a-cpu-zero'
    c.init(cid, [{'id': 'cpu', 'command': c.worker('--jobs', 4, '--job-seconds', 1, '--output', 'out/a.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 0, 'requestedEvaluations': 0}}, 'resources': MEM,
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}},
                 RA.gate()], budget={'caps': CAPS0})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 120)
    a = s['stages']['cpu']['attempts'][0]
    t = _totals(c, cid, CAPS0)
    c.check('A: a CPU-only stage reserving 0 GPU-job seconds completes under its own wall timeout '
            '(RuntimeMaxSec = maxSeconds 60, guard "stage", ran > 1.5 s, class success)',
            s['state'] == 'complete' and a.get('runtimeMaxSec') == '60' and a.get('runtimeGuard') == 'stage' and
            (a.get('outcome') or {}).get('class') == 'success' and (_dur(a) or 0) > 1.5,
            f'state {s["state"]} ({s.get("stateReason")}); runtimeMaxSec {a.get("runtimeMaxSec")} guard '
            f'{a.get("runtimeGuard")} outcome {a.get("outcome")} duration {_dur(a)}')
    c.check('A: the zero reservation is settled at zero and nothing stays reserved',
            t['spent'].get('gpuJobSeconds', 0) == 0 and t['spent'].get('requestedEvaluations', 0) == 0 and
            not any(t['reserved'].values()), f'spent {t["spent"]} reserved {t["reserved"]}')
    c.metrics['A'] = {'durationSeconds': _dur(a), 'runtimeMaxSec': a.get('runtimeMaxSec'),
                      'runtimeGuard': a.get('runtimeGuard'), 'class': (a.get('outcome') or {}).get('class')}

    # ---- B: the same stage over-running its wall timeout is ended by the wall guard, not as budget
    cid = 'rf1-b-cpu-zero-timeout'
    c.init(cid, [{'id': 'cpu', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/b.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 0, 'requestedEvaluations': 0}}, 'resources': MEM,
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 5}},
                 RA.gate()], budget={'caps': CAPS0})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 120)
    a = s['stages']['cpu']['attempts'][0]
    c.check('B: the wall guard ends an over-running zero-GPU CPU stage (RuntimeMaxSec 5, guard "stage", class timeout '
            'after >= 4 s; never classified budget)',
            a.get('runtimeMaxSec') == '5' and a.get('runtimeGuard') == 'stage' and
            (a.get('outcome') or {}).get('class') == 'timeout' and (_dur(a) or 0) >= 4 and s['state'] != 'complete',
            f'state {s["state"]}; runtimeMaxSec {a.get("runtimeMaxSec")} guard {a.get("runtimeGuard")} outcome '
            f'{a.get("outcome")} duration {_dur(a)}')
    c.metrics['B'] = {'durationSeconds': _dur(a), 'class': (a.get('outcome') or {}).get('class')}

    # ---- C: failure and recovery of a zero-GPU CPU stage; the ledger closes
    cid = 'rf1-c-cpu-zero-recovery'
    c.init(cid, [{'id': 'cpu', 'command': c.worker('--jobs', 4, '--job-seconds', 1, '--output', 'out/c.json',
                                                   '--fail', '1:2:kill'),
                  'budget': {'reserve': {'gpuJobSeconds': 0, 'requestedEvaluations': 0}}, 'resources': MEM,
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}},
                 RA.gate()], budget={'caps': CAPS0})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 150)
    atts = s['stages']['cpu']['attempts']
    t = _totals(c, cid, CAPS0)
    st, _ = B.Budget(Store(c.root, cid).dir, CAPS0).check() if hasattr(B.Budget, 'check') else ('ok', '')
    c.check('C: a lost worker of a zero-GPU CPU stage is retried and completes (attempt 1 worker-lost, last success, '
            'each under the 60 s wall guard)',
            s['state'] == 'complete' and len(atts) >= 2 and (atts[0].get('outcome') or {}).get('class') == 'worker-lost'
            and (atts[-1].get('outcome') or {}).get('class') == 'success' and
            all(x.get('runtimeMaxSec') == '60' and x.get('runtimeGuard') == 'stage' for x in atts),
            f'state {s["state"]} ({s.get("stateReason")}); attempts '
            f'{[((x.get("outcome") or {}).get("class"), x.get("runtimeMaxSec"), x.get("runtimeGuard")) for x in atts]}')
    c.check('C: the ledger is consistent after recovery: spent 0 / 0, nothing reserved, check ok',
            st == 'ok' and not any(t['reserved'].values()) and t['spent'].get('gpuJobSeconds', 0) == 0,
            f'check {st}; spent {t["spent"]} reserved {t["reserved"]}')

    # ---- D: validation (nothing initialized, nothing launched)
    cpu = lambda rv: [{'id': 'cpu', 'command': c.worker('--jobs', 1, '--output', 'out/d.json'),  # noqa: E731
                       'budget': {'reserve': rv}, 'resources': MEM, 'progress': {'milestoneSeconds': 30},
                       'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}}, RA.gate()]
    gpu = lambda rv: [{'id': 'gpu', 'command': c.worker('--jobs', 1, '--output', 'out/d.json'),  # noqa: E731
                       'budget': {'reserve': rv}, 'resources': GPU, 'progress': {'milestoneSeconds': 30},
                       'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}}, RA.gate()]
    caps = {'budget': {'caps': {'gpuJobSeconds': 60, 'requestedEvaluations': 1000}}}
    cases = [
        ('D: a positive GPU-time reservation on a stage without resources.gpu is refused (mislabeling)',
         'rf1-d-cpu-positive', cpu({'gpuJobSeconds': 6, 'requestedEvaluations': 0}), ['gpuJobSeconds', 'resources.gpu']),
        ('D: a GPU stage reserving 0 GPU-job seconds is refused', 'rf1-d-gpu-zero',
         gpu({'gpuJobSeconds': 0, 'requestedEvaluations': 10}), ['gpuJobSeconds']),
        ('D: a GPU stage reserving a sub-second amount (0.5) is refused', 'rf1-d-gpu-subsecond',
         gpu({'gpuJobSeconds': 0.5, 'requestedEvaluations': 10}), ['gpuJobSeconds']),
        ('D: a negative reservation is refused', 'rf1-d-gpu-negative',
         gpu({'gpuJobSeconds': -1, 'requestedEvaluations': 10}), ['gpuJobSeconds']),
        ('D: a non-numeric reservation is refused', 'rf1-d-gpu-text',
         gpu({'gpuJobSeconds': 'six', 'requestedEvaluations': 10}), ['gpuJobSeconds']),
        ('D: a boolean reservation is refused', 'rf1-d-gpu-bool',
         gpu({'gpuJobSeconds': True, 'requestedEvaluations': 10}), ['gpuJobSeconds']),
    ]
    for name, cid, stages, needle in cases:
        ok, detail = _refused(c, cid, stages, needle, **caps)
        c.check(name, ok, detail)
    cid = 'rf1-d-omitted'
    c.init(cid, gpu({'requestedEvaluations': 10}), **caps)
    cp = c.cli('start', cid, check=False)
    c.check('D: a reservation that omits a capped counter still fails closed at preflight (nothing launched)',
            cp.returncode == 2 and 'missing capped counters' in cp.stdout and not c.units(cid), cp.stdout[-300:])

    # ---- E: a GPU stage keeps the hard time cap from its reservation
    cid = 'rf1-e-gpu-cap'
    c.init(cid, [{'id': 'gpu', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/e.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 6}}, 'resources': GPU,
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 60}},
                 RA.gate()], budget={'caps': {'gpuJobSeconds': 6}})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 120)
    a = s['stages']['gpu']['attempts'][0]
    t = _totals(c, cid, {'gpuJobSeconds': 6})
    c.check('E: a GPU stage is ended by the hard time cap from its reservation (RuntimeMaxSec 6, guard budget, class '
            'budget, charged 6, blocked)',
            s['state'] == 'blocked' and a.get('runtimeMaxSec') == '6' and a.get('runtimeGuard') == 'budget' and
            (a.get('outcome') or {}).get('class') == 'budget' and t['spent'].get('gpuJobSeconds') == 6,
            f'{a.get("outcome")}; runtimeMaxSec {a.get("runtimeMaxSec")}; spent {t["spent"]}')

    # ---- F: the wall guard still binds a GPU stage when tighter than the reservation
    cid = 'rf1-f-gpu-wall'
    c.init(cid, [{'id': 'gpu', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/f.json'),
                  'budget': {'reserve': {'gpuJobSeconds': 30}}, 'resources': GPU,
                  'progress': {'milestoneSeconds': 30}, 'timeouts': {'stallSeconds': 30, 'maxSeconds': 4}},
                 RA.gate()], budget={'caps': {'gpuJobSeconds': 60}})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 120)
    a = s['stages']['gpu']['attempts'][0]
    c.check('F: a tighter wall timeout still binds a GPU stage (RuntimeMaxSec 4, guard "stage", class timeout)',
            a.get('runtimeMaxSec') == '4' and a.get('runtimeGuard') == 'stage' and
            (a.get('outcome') or {}).get('class') == 'timeout', f'{a.get("outcome")}; {a.get("runtimeMaxSec")}')

    # ---- G: the SD05 workaround (no stage reservation under zero caps) is unchanged
    cid = 'rf1-g-no-reservation'
    c.init(cid, [{'id': 'cpu', 'command': c.worker('--jobs', 3, '--job-seconds', 1, '--output', 'out/g.json'),
                  'resources': MEM}, RA.gate()], budget={'caps': CAPS0})
    c.cli('start', cid)
    s = c.wait_state(cid, ('blocked', 'failed', 'complete'), 120)
    a = s['stages']['cpu']['attempts'][0]
    c.check('G: a CPU stage without a reservation under zero caps completes unchanged (no runtime guard)',
            s['state'] == 'complete' and a.get('runtimeMaxSec') is None and
            (a.get('outcome') or {}).get('class') == 'success', f'{s["state"]}; {a.get("outcome")}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--evidence', required=True)
    ap.add_argument('--keep', action='store_true')
    a = ap.parse_args()
    run_id = time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-acceptance'), f'rf1-{run_id}')
    os.makedirs(base)
    evidence = os.path.abspath(a.evidence)
    os.makedirs(evidence, exist_ok=True)
    t0 = utcnow()
    print(f'[{t0}] RF1 regression {run_id}: tool {RA.TOOL_DIR}, base {base}', flush=True)
    r = RA.run_one(('rf1', 'RF1: zero-GPU CPU-stage runtime guard', 'SD05-G2 RF1 regression', scenario), base,
                   evidence)
    for sl in (RA.WORK_SLICE, RA.CTL_SLICE):
        S._run([S.SYSTEMCTL, '--user', 'stop', sl], check=False)
    left = S.list_units(RA.PREFIX)
    head = subprocess.run(['/usr/bin/git', '-C', RA.REPO, 'rev-parse', 'HEAD'], capture_output=True,
                          text=True).stdout.strip()
    matrix = {'schema': 'mt-campaign-rf1-regression/1', 'runId': run_id, 'startedAt': t0, 'endedAt': utcnow(),
              'host': os.uname().nodename, 'bootId': open('/proc/sys/kernel/random/boot_id').read().strip(),
              'toolDir': RA.TOOL_DIR, 'repoHead': head or None, 'toolDigest': release.digest(RA.TOOL_DIR),
              'scriptSha256': sha256_file(os.path.abspath(__file__)),
              'harnessSha256': sha256_file(os.path.join(HERE, 'run_acceptance.py')),
              'summary': {'result': r['result'], 'checks': len(r['checks']),
                          'checksFailed': sum(not x['ok'] for x in r['checks'])},
              'unitsLeftAfterRun': left, 'scenario': r,
              'exclusions': ['Synthetic fixtures only on a temporary root; no market data, no strategy code, no GPU '
                             'work (the GPU-declaring stages only pass the read-only nvidia-smi VRAM admission check).']}
    with open(os.path.join(evidence, 'rf1-matrix.json'), 'w') as f:
        json.dump(matrix, f, indent=1)
        f.write('\n')
    if not a.keep:
        shutil.rmtree(base, ignore_errors=True)
    print(f'[{utcnow()}] done: {matrix["summary"]}; units left {left}', flush=True)
    return 0 if r['result'] == 'PASS' and not left else 1


if __name__ == '__main__':
    sys.exit(main())
