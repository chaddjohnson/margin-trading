#!/usr/bin/env python3
"""Synthetic capped-job adapter (OPS01A F1): how a research stage must spend a hard-capped budget, demonstrated on fake
work through the REAL budget CLI and real child processes (no market data, no strategy code, no GPU).

For every job — the search jobs, a retried job and the final gate job — the adapter, at a safe point:
  1. honours STOP_REQUESTED (exit 76);
  2. reserves the job's maximum through `campaign.py budget reserve` (exit 3 refused → the stage stops, class budget;
     exit 4 ledger/conflict → exit 70, class integrity);
  3. runs the job as a child process, which reports its actual usage in a small JSON file;
  4. settles the reservation through `campaign.py budget settle` with the reported counters — or with none when the job
     reported nothing (missing telemetry: the reservation is charged) — exactly once;
  5. records a progress milestone.
A failed job is settled with what it consumed and retried once: the retry reserves again (retry cost is never free).

Injections (only into this fixture): --fail ATTEMPTS:JOB:MODE with JOB an index or "gate" and MODE one of
  overrun=K        the job reports K evaluations more than it reserved      malformed   the job reports "abc"
  missing          the job writes no usage                                  job-fail    the job exits 1 once (retried)
  crash-before-settle  the adapter SIGKILLs itself after the job ran, before the settlement
Exit codes: 0 done · 3 budget refused · 70 ledger/settlement integrity · 76 stopped at a safe point.
"""
import argparse
import hashlib
import json
import os
import signal
import subprocess
import sys
import time

sys.dont_write_bytecode = True


def progress(rec):
    pf = os.environ.get('MT_PROGRESS_FILE')
    if not pf:
        return
    rec = dict(rec, t=time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + 'Z')
    with open(pf, 'a') as f:
        f.write(json.dumps(rec, sort_keys=True) + '\n')


def cli(*args):
    tool = os.environ['MT_TOOL']
    py = os.environ.get('MT_PYTHON') or sys.executable
    return subprocess.run([py, '-I', '-B', tool, 'budget'] + [str(a) for a in args], capture_output=True, text=True,
                          timeout=120)


def run_job(a):
    """Job mode (a child process): fake work proportional to the evaluations, then the usage report."""
    h = hashlib.sha256(f'job-{a.name}'.encode()).digest()
    for _ in range(a.evals * 50):
        h = hashlib.sha256(h).digest()
    time.sleep(a.job_seconds)
    mode = a.mode or ''
    if mode == 'job-fail':
        print(f'job {a.name}: injected failure after doing the work', flush=True)
        report = {'requestedEvaluations': a.evals}
        with open(a.usage_file, 'w') as f:
            json.dump(report, f)
        return 1
    if mode == 'missing':
        return 0
    if mode == 'malformed':
        report = {'requestedEvaluations': 'abc'}
    elif mode.startswith('overrun='):
        report = {'requestedEvaluations': a.evals + int(mode.split('=', 1)[1])}
    else:
        report = {'requestedEvaluations': a.evals}
    report['resultSha256'] = h.hex()
    with open(a.usage_file, 'w') as f:
        json.dump(report, f)
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--jobs', type=int, default=3)
    ap.add_argument('--evals', type=int, default=90)
    ap.add_argument('--gate-evals', type=int, default=30)
    ap.add_argument('--job-seconds', type=float, default=0.3)
    ap.add_argument('--output')
    ap.add_argument('--fail', action='append')
    ap.add_argument('--run-job', action='store_true')
    ap.add_argument('--name')
    ap.add_argument('--mode')
    ap.add_argument('--usage-file')
    a = ap.parse_args()
    if a.run_job:
        return run_job(a)
    cid, stage = os.environ['MT_CAMPAIGN_ID'], os.environ['MT_STAGE']
    attempt = int(os.environ.get('MT_ATTEMPT', '1'))
    adir = os.environ.get('MT_ATTEMPT_DIR') or '.'
    stop = os.environ.get('MT_STOP_FILE')
    fails = {}
    for s in a.fail or []:
        atts, job, mode = s.split(':', 2)
        if atts == '*' or str(attempt) in atts.split(','):
            fails[job] = mode
    names = [str(j) for j in range(a.jobs)] + ['gate']
    results = []
    print(f'job adapter: attempt {attempt}, {a.jobs} jobs + gate', flush=True)
    for i, name in enumerate(names):
        if stop and os.path.exists(stop):
            print(f'STOP_REQUESTED before job {name}: stopping at a safe point', flush=True)
            return 76
        evals = a.gate_evals if name == 'gate' else a.evals
        mode = fails.get(name)
        tries = 0
        while True:
            tries += 1
            cp = cli('reserve', cid, '--job', f'{stage}-{name}-t{tries}', '--amount', f'requestedEvaluations={evals}',
                     '--stage', stage, '--attempt', attempt)
            if cp.returncode == 3:
                print(f'budget refused before job {name}: {cp.stderr.strip()[-400:]}', flush=True)
                return 3
            if cp.returncode != 0:
                print(f'budget reserve error before job {name} (exit {cp.returncode}): {cp.stderr.strip()[-400:]}',
                      flush=True)
                return 70
            rid = cp.stdout.strip().splitlines()[-1]
            usage_file = os.path.join(adir, f'usage-{name}-t{tries}.json')
            jm = mode if (mode and (mode != 'job-fail' or tries == 1)) else ''
            rc = subprocess.run([sys.executable, '-I', '-B', os.path.abspath(__file__), '--run-job', '--name', name,
                                 '--evals', str(evals), '--job-seconds', str(a.job_seconds), '--usage-file', usage_file,
                                 '--mode', jm or 'normal']).returncode
            report = None
            if os.path.exists(usage_file):
                with open(usage_file) as f:
                    report = json.load(f)
            if mode == 'crash-before-settle':
                print(f'injected: SIGKILL after job {name} ran, before its settlement (reservation {rid})', flush=True)
                os.kill(os.getpid(), signal.SIGKILL)
            amounts = [] if report is None else ['--amount', f'requestedEvaluations={report["requestedEvaluations"]}']
            sp = cli('settle', cid, '--reservation', rid, '--outcome', 'complete' if rc == 0 else 'failed', *amounts)
            if sp.returncode != 0:
                print(f'budget settlement error for job {name} (exit {sp.returncode}): {sp.stderr.strip()[-400:]}',
                      flush=True)
                return 70
            print(f'job {name} try {tries}: exit {rc}, reported {report and report.get("requestedEvaluations")}, '
                  f'settled {sp.stdout.strip()[-300:]}', flush=True)
            if rc == 0:
                break
            if tries >= 2:
                print(f'job {name} failed twice', flush=True)
                return 75
        results.append((report or {}).get('resultSha256', f'missing-{name}'))
        progress({'kind': 'checkpoint', 'done': i + 1, 'total': len(names), 'unit': 'jobs', 'checkpoint': name})
    out = {'jobs': names, 'digest': hashlib.sha256(''.join(results).encode()).hexdigest()}
    if a.output:
        os.makedirs(os.path.dirname(os.path.abspath(a.output)), exist_ok=True)
        with open(a.output, 'w') as f:
            json.dump(out, f)
    print(f'done: {out["digest"]}', flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
