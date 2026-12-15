#!/usr/bin/env python3
"""Deterministic synthetic stage worker for the mt-campaign tests and acceptance runs (no market data, no GPU).

It does `--jobs` units of fake work (a fixed hash chain per job), keeps a checkpoint per completed job in
$MT_CHECKPOINT_DIR (resume skips them), reports progress and timing samples to $MT_PROGRESS_FILE, optionally reserves
and settles hard-cap budget per job, and writes one output (optionally sealed with a .sha256 sidecar). Failures are
injected only when asked, and only into this synthetic process:

  --fail ATTEMPTS:JOB:MODE   on the listed attempts (e.g. 1 or 1,2 or *), at job JOB, MODE is one of
        exit=<code>          exit with that code              kill       SIGKILL itself (unrequested signal)
        hang                 sleep silently, no CPU (stall)   crash-after-output  write + seal the output, then SIGKILL
  --slow SECONDS             a genuinely slow job: progress lines keep coming every few seconds
  --busy SECONDS             a quiet job that only burns CPU (no log, no progress) — alive, not stalled
Exit codes: 0 done · 3 budget refused · 76 stopped at a safe point on the supervisor's STOP_REQUESTED (forecast rule).
"""
import argparse
import hashlib
import json
import os
import signal
import sys
import time

sys.dont_write_bytecode = True


def progress(rec):
    pf = os.environ.get('MT_PROGRESS_FILE')
    if not pf:
        return
    rec = dict(rec)
    rec['t'] = time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + 'Z'
    line = (json.dumps(rec, sort_keys=True) + '\n').encode()
    fd = os.open(pf, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o644)
    try:
        os.write(fd, line)
    finally:
        os.close(fd)


def work(job, rounds):
    h = hashlib.sha256(f'mt-campaign-fixture-job-{job}'.encode()).digest()
    for _ in range(rounds):
        h = hashlib.sha256(h).digest()
    return h.hex()


def atomic(path, data, mode=0o644):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = f'{path}.tmp-{os.getpid()}'
    with open(tmp, 'wb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.chmod(tmp, mode)
    os.replace(tmp, path)


def budget():
    tool = os.environ.get('MT_TOOL')
    sys.path.insert(0, os.path.dirname(tool))
    from campaignops.budget import Budget  # the same ledger code the supervisor uses
    with open(os.path.join(os.environ['MT_CAMPAIGN_DIR'], 'manifest.json')) as f:
        m = json.load(f)
    return Budget(os.environ['MT_CAMPAIGN_DIR'], m['budget']['caps'], m['budget'].get('warnFraction', 0.9))


def parse_fail(specs, attempt):
    out = {}
    for s in specs or []:
        atts, job, mode = s.split(':', 2)
        if atts == '*' or str(attempt) in atts.split(','):
            out[int(job)] = mode
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--jobs', type=int, default=5)
    ap.add_argument('--job-seconds', type=float, default=0.5)
    ap.add_argument('--rounds', type=int, default=20000)
    ap.add_argument('--output', required=True)
    ap.add_argument('--seal', action='store_true')
    ap.add_argument('--fail', action='append')
    ap.add_argument('--slow', type=float, default=0)
    ap.add_argument('--busy', type=float, default=0)
    ap.add_argument('--reserve', action='append', help='per-job reservation counter=value')
    ap.add_argument('--samples', help='JSON file: [{"shape","evaluations","wall","load"?}] one per job (timing only)')
    ap.add_argument('--remaining', help='JSON file: the remaining work by shape (for the forecast)')
    a = ap.parse_args()
    attempt = int(os.environ.get('MT_ATTEMPT', '1'))
    ckpt = os.environ.get('MT_CHECKPOINT_DIR') or os.path.dirname(os.path.abspath(a.output))
    stop_file = os.environ.get('MT_STOP_FILE')
    fails = parse_fail(a.fail, attempt)
    samples = json.load(open(a.samples)) if a.samples else None
    remaining = json.load(open(a.remaining)) if a.remaining else None
    reserve = {}
    for r in a.reserve or []:
        k, v = r.split('=', 1)
        reserve[k] = float(v)
    b = budget() if reserve else None
    print(f'fixture worker: attempt {attempt}, {a.jobs} jobs, resume={os.environ.get("MT_RESUME")}', flush=True)
    results = []
    for j in range(a.jobs):
        cp = os.path.join(ckpt, f'job-{j:04d}.json')
        if os.path.exists(cp):
            with open(cp) as f:
                results.append(json.load(f)['hash'])
            continue
        if stop_file and os.path.exists(stop_file):
            print(f'STOP_REQUESTED seen before job {j}: stopping at a safe point', flush=True)
            sys.exit(76)
        mode = fails.get(j)
        if mode == 'crash-after-output':
            pass
        elif mode and mode.startswith('exit='):
            print(f'injected: exit {mode[5:]} at job {j}', flush=True)
            sys.exit(int(mode[5:]))
        elif mode == 'kill':
            print(f'injected: SIGKILL at job {j}', flush=True)
            os.kill(os.getpid(), signal.SIGKILL)
        elif mode == 'hang':
            print(f'injected: silent hang at job {j}', flush=True)
            while True:
                time.sleep(3600)
        rid = None
        if b:
            from campaignops.budget import BudgetRefused
            try:
                rid, _t = b.reserve(f'job-{j}', reserve, owner={'stage': os.environ.get('MT_STAGE'),
                                                               'attempt': attempt, 'job': j})
            except BudgetRefused as e:
                print(f'budget refused before job {j}: {e.reason}', flush=True)
                sys.exit(3)
        t0 = time.time()
        if a.slow:
            end = time.time() + a.slow
            while time.time() < end:
                time.sleep(min(2.0, max(0, end - time.time())))
                progress({'kind': 'heartbeat', 'job': j, 'note': 'slow job still working'})
        if a.busy:
            end = time.time() + a.busy
            x = 0
            while time.time() < end:
                x = (x * 1103515245 + 12345) & 0x7FFFFFFF
        time.sleep(a.job_seconds)
        h = work(j, a.rounds)
        wall = time.time() - t0
        atomic(cp, json.dumps({'job': j, 'hash': h}).encode())
        results.append(h)
        if b:
            amt = {k: (v if k != 'gpuJobSeconds' else min(v, round(wall, 3))) for k, v in reserve.items()}
            b.settle(rid, amt, 'complete')
        rec = {'kind': 'job', 'job': j}
        if samples:
            rec['sample'] = samples[j % len(samples)]
        progress(rec)
        progress({'kind': 'checkpoint', 'done': j + 1, 'total': a.jobs, 'unit': 'jobs', 'checkpoint': f'job-{j:04d}'})
        if remaining is not None:
            rem = remaining[min(j, len(remaining) - 1)] if isinstance(remaining, list) else remaining
            progress({'kind': 'remaining', 'remaining': rem})
        print(f'job {j} done in {wall:.2f} s: {h[:16]}', flush=True)
    out = json.dumps({'jobs': a.jobs, 'rounds': a.rounds, 'hashes': results,
                      'digest': hashlib.sha256(''.join(results).encode()).hexdigest()}, sort_keys=True).encode()
    atomic(a.output, out)
    if a.seal:
        atomic(a.output + '.sha256', f'{hashlib.sha256(out).hexdigest()}  {os.path.basename(a.output)}\n'.encode(),
               0o444)
    print(f'output {a.output} sha256 {hashlib.sha256(out).hexdigest()}', flush=True)
    if any(m == 'crash-after-output' for m in fails.values()):
        print('injected: SIGKILL after the output was written and sealed (before the completion marker)', flush=True)
        os.kill(os.getpid(), signal.SIGKILL)
    return 0


if __name__ == '__main__':
    sys.exit(main())
