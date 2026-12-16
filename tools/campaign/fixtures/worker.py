#!/usr/bin/env python3
"""Deterministic synthetic stage worker for the mt-campaign tests and acceptance runs (no market data, no GPU).

It does `--jobs` units of fake work (a fixed hash chain per job), keeps one verified checkpoint record per completed job
in $MT_CHECKPOINT_DIR, reports progress milestones and timing samples to $MT_PROGRESS_FILE, optionally reserves and
settles hard-cap budget per job, and writes one output (optionally sealed with a .sha256 sidecar).

Checkpoint contract (OPS01A, docs/research/CAMPAIGN_OPERATIONS.md §6): every record job-NNNN.json carries its format,
the campaign, stage and job identity, the configuration hash, the result hash, the job's budget reservation and charge,
and a record check (sha256 of the canonical record). `--verify-checkpoint` is the stage's checkpoint verifier: the
supervisor runs it at attempt boundaries (MT_VERIFY_PHASE=resume before a continuation, final before it accepts the
stage); the worker runs the same check itself before it reuses anything (MT_RESUME=1). A checkpoint is reused only if
it verifies; anything else fails closed (exit 70 in the worker, exit 1 in the verifier).

Failures are injected only when asked, and only into this synthetic process:
  --fail ATTEMPTS:JOB:MODE   on the listed attempts (1 or 1,2 or *), at job JOB, MODE is one of
        exit=<code>          exit with that code              kill       SIGKILL itself (unrequested signal)
        hang                 sleep silently, no CPU (stall)   crash-after-output  write + seal the output, then SIGKILL
        corrupt-identity | corrupt-hash | corrupt-missing | corrupt-duplicate | corrupt-config | corrupt-counters
                             damage job 1's checkpoint in that way, then SIGKILL (the next attempt must not resume)
        corrupt-wipe         remove the whole checkpoint after reporting it, then SIGKILL
        spin                 burn CPU forever, no log, no progress           spam   log lines forever, no progress
        repeat               the same progress value forever                 regress  decreasing progress values forever
  --slow SECONDS             a genuinely slow job: progress lines keep coming every few seconds
  --busy SECONDS             a quiet job that only burns CPU (no log, no progress)
  --quiet-phase JOB:SECONDS  declare a bounded quiet phase (kind "phase", expectSeconds) and stay silent that long
  --disk-admit-peak-gib X    before each job ask `campaign.py helper disk-admit --peak-gib X` (exit 77 → stop)
  --ignore-stop              ignore STOP_REQUESTED and disk refusals (escalation tests)   --ignore-term  ignore SIGTERM
  --usage COUNTER=VALUE      report a usage record at the end (stage-level reservations; VALUE kept raw if not numeric)
Exit codes: 0 done · 3 budget refused · 70 checkpoint/ledger integrity · 76 stopped at a safe point (STOP_REQUESTED) ·
77 disk admission refused at a safe point.
"""
import argparse
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import time

sys.dont_write_bytecode = True
FORMAT = 'mt-fixture-checkpoint/2'
NAME = re.compile(r'^job-(\d{4})\.json$')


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


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(',', ':'))


def atomic(path, data, mode=0o644):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = f'{path}.tmp-{os.getpid()}'
    with open(tmp, 'wb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.chmod(tmp, mode)
    os.replace(tmp, path)


def tool_modules():
    tool = os.environ.get('MT_TOOL')
    if tool and os.path.dirname(tool) not in sys.path:
        sys.path.insert(0, os.path.dirname(tool))


def budget():
    tool_modules()
    from campaignops import budget as B  # the same ledger code the supervisor uses
    cdir = os.environ['MT_CAMPAIGN_DIR']
    if hasattr(B.Budget, 'for_campaign'):
        return B.Budget.for_campaign(cdir)
    with open(os.path.join(cdir, 'manifest.json')) as f:
        m = json.load(f)
    return B.Budget(cdir, m['budget']['caps'], m['budget'].get('warnFraction', 0.9))


def parse_fail(specs, attempt):
    out = {}
    for s in specs or []:
        atts, job, mode = s.split(':', 2)
        if atts == '*' or str(attempt) in atts.split(','):
            out[int(job)] = mode
    return out


def number(v):
    if re.fullmatch(r'-?\d+', v):
        return int(v)
    try:
        return float(v)
    except ValueError:
        return v


def config_hash(a):
    return hashlib.sha256(canonical({'jobs': a.jobs, 'rounds': a.rounds,
                                     'reserve': sorted(a.reserve or [])}).encode()).hexdigest()


def make_record(cid, stage, job, cfg, h, rid, charged):
    rec = {'format': FORMAT, 'campaign': cid, 'stage': stage, 'job': job, 'config': cfg, 'hash': h,
           'reservation': rid, 'charged': charged}
    rec['check'] = hashlib.sha256(canonical(rec).encode()).hexdigest()
    return rec


def record_ok(rec):
    body = {k: v for k, v in rec.items() if k != 'check'}
    return rec.get('check') == hashlib.sha256(canonical(body).encode()).hexdigest()


def verify(ckpt, a, phase):
    """The stage's checkpoint verification contract. Returns (problems, records by job)."""
    cid, stage = os.environ.get('MT_CAMPAIGN_ID'), os.environ.get('MT_STAGE')
    cfg = config_hash(a)
    problems, parsed = [], []
    try:
        names = sorted(os.listdir(ckpt))
    except FileNotFoundError:
        names = []
    for name in names:
        path = os.path.join(ckpt, name)
        if '.tmp-' in name:
            problems.append(f'unexpected file {name} (an interrupted write)')
            continue
        try:
            with open(path) as f:
                rec = json.load(f)
        except (OSError, ValueError) as e:
            problems.append(f'{name}: unreadable ({type(e).__name__})')
            continue
        if not isinstance(rec, dict) or rec.get('format') != FORMAT:
            problems.append(f'{name}: not a {FORMAT} record')
            continue
        if not record_ok(rec):
            problems.append(f'{name}: record check mismatch (result hash or fields altered)')
            continue
        if rec.get('campaign') != cid or rec.get('stage') != stage:
            problems.append(f'{name}: identity {rec.get("campaign")}/{rec.get("stage")} is not {cid}/{stage}')
            continue
        if rec.get('config') != cfg:
            problems.append(f'{name}: configuration hash {str(rec.get("config"))[:12]} ≠ the stage\'s {cfg[:12]} '
                            '(altered configuration)')
            continue
        if not re.fullmatch(r'[0-9a-f]{64}', str(rec.get('hash', ''))):
            problems.append(f'{name}: invalid result hash')
            continue
        parsed.append((name, rec))
    by_job = {}
    for name, rec in parsed:
        by_job.setdefault(rec.get('job'), []).append(name)
    recs = {}
    for name, rec in parsed:
        j = rec.get('job')
        if len(by_job[j]) > 1:
            if name == by_job[j][0]:
                problems.append(f'duplicate records for job {j}: {by_job[j]} (duplicate work)')
            continue
        mt = NAME.match(name)
        if not mt:
            problems.append(f'{name}: unexpected file name for job {j}')
            continue
        if int(mt.group(1)) != j:
            problems.append(f'{name}: wrong job identity (the record says job {j})')
            continue
        recs[j] = rec
    if recs:
        k = max(recs) + 1
        gaps = [j for j in range(k) if j not in recs]
        if gaps:
            problems.append(f'missing work: job(s) {gaps} absent while job {k - 1} is checkpointed')
        if k > a.jobs:
            problems.append(f'{k} jobs checkpointed, the stage has {a.jobs}')
    if a.reserve and recs:
        try:
            ents = budget().entries()
            settled = {e['id']: e for e in ents if e.get('kind') in ('settle', 'reconcile')}
        except Exception as e:  # a corrupt ledger is itself a verification failure
            problems.append(f'budget ledger unreadable: {type(e).__name__}: {e}')
            settled = None
        if settled is not None:
            for j, rec in sorted(recs.items()):
                s = settled.get(rec.get('reservation'))
                if s is None:
                    problems.append(f'job {j}: its reservation {rec.get("reservation")} is not settled in the ledger '
                                    '(inconsistent counters)')
                elif canonical(s.get('charged')) != canonical(rec.get('charged')):
                    problems.append(f'job {j}: checkpoint charge {rec.get("charged")} ≠ ledger charge '
                                    f'{s.get("charged")} (inconsistent counters)')
    if phase == 'final':
        if len(recs) != a.jobs:
            problems.append(f'final: {len(recs)} of {a.jobs} jobs checkpointed')
        try:
            with open(a.output) as f:
                out = json.load(f)
            hashes = [recs[j]['hash'] for j in sorted(recs)]
            want = hashlib.sha256(''.join(hashes).encode()).hexdigest()
            if out.get('digest') != want or out.get('hashes') != hashes:
                problems.append('final: the output does not match the checkpointed results')
        except (OSError, ValueError) as e:
            problems.append(f'final: output unreadable ({type(e).__name__})')
    return problems, recs


def corrupt(ckpt, mode):
    p = os.path.join(ckpt, 'job-0001.json')
    with open(p) as f:
        r = json.load(f)
    if mode == 'corrupt-identity':
        atomic(p, json.dumps(make_record(r['campaign'], r['stage'], 2, r['config'], r['hash'], r['reservation'],
                                         r['charged'])).encode())
    elif mode == 'corrupt-hash':
        r['hash'] = hashlib.sha256(b'not the result').hexdigest()
        atomic(p, json.dumps(r).encode())
    elif mode == 'corrupt-missing':
        os.unlink(p)
    elif mode == 'corrupt-duplicate':
        dup = make_record(r['campaign'], r['stage'], 1, r['config'], r['hash'], f'retry-{r["reservation"]}',
                          r['charged'])
        atomic(os.path.join(ckpt, 'job-0001-retry.json'), json.dumps(dup).encode())
    elif mode == 'corrupt-config':
        for name in sorted(os.listdir(ckpt)):
            q = os.path.join(ckpt, name)
            with open(q) as f:
                x = json.load(f)
            atomic(q, json.dumps(make_record(x['campaign'], x['stage'], x['job'], hashlib.sha256(b'rounds=1').hexdigest(),
                                             x['hash'], x['reservation'], x['charged'])).encode())
    elif mode == 'corrupt-wipe':
        for name in sorted(os.listdir(ckpt)):
            os.unlink(os.path.join(ckpt, name))
    elif mode == 'corrupt-counters':
        ch = {k: (v + 1 if isinstance(v, (int, float)) else v) for k, v in (r.get('charged') or {'none': 0}).items()}
        atomic(p, json.dumps(make_record(r['campaign'], r['stage'], 1, r['config'], r['hash'], r['reservation'],
                                         ch)).encode())
    else:
        raise SystemExit(f'unknown corruption {mode}')
    print(f'injected: {mode} on job 1\'s checkpoint, then SIGKILL', flush=True)
    os.kill(os.getpid(), signal.SIGKILL)


def pathology(mode, j):
    print(f'injected: {mode} at job {j}', flush=True)
    if mode == 'spin':
        x = 0
        while True:
            x = (x * 1103515245 + 12345) & 0x7FFFFFFF
    k = 0
    while True:
        k += 1
        if mode == 'spam':
            print(f'still working on job {j} (line {k})', flush=True)
            time.sleep(0.2)
        elif mode == 'repeat':
            progress({'kind': 'checkpoint', 'done': j, 'unit': 'jobs', 'note': 'repeated value'})
            print(f'progress {j} (again)', flush=True)
            time.sleep(0.5)
        elif mode == 'regress':
            progress({'kind': 'checkpoint', 'done': max(0, j - 1 - (k % max(1, j))), 'unit': 'jobs'})
            time.sleep(0.5)


def disk_admit(peak):
    tool, py = os.environ.get('MT_TOOL'), os.environ.get('MT_PYTHON') or sys.executable
    if not tool:
        return 0, 'no MT_TOOL'
    cp = subprocess.run([py, '-I', '-B', tool, 'helper', 'disk-admit', '--peak-gib', str(peak)], capture_output=True,
                        text=True, timeout=60)
    return cp.returncode, (cp.stdout + cp.stderr).strip()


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
    ap.add_argument('--verify-checkpoint', action='store_true')
    ap.add_argument('--quiet-phase')
    ap.add_argument('--disk-admit-peak-gib', type=float)
    ap.add_argument('--ignore-stop', action='store_true')
    ap.add_argument('--ignore-term', action='store_true')
    ap.add_argument('--usage', action='append')
    a = ap.parse_args()
    attempt = int(os.environ.get('MT_ATTEMPT', '1'))
    ckpt = os.environ.get('MT_CHECKPOINT_DIR') or os.path.dirname(os.path.abspath(a.output))
    if a.verify_checkpoint:
        phase = os.environ.get('MT_VERIFY_PHASE', 'resume')
        problems, recs = verify(ckpt, a, phase)
        print(json.dumps({'ok': not problems, 'phase': phase, 'jobs': len(recs), 'problems': problems}))
        return 1 if problems else 0
    if a.ignore_term:
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
    stop_file = os.environ.get('MT_STOP_FILE')
    fails = parse_fail(a.fail, attempt)
    samples = json.load(open(a.samples)) if a.samples else None
    remaining = json.load(open(a.remaining)) if a.remaining else None
    qp = None
    if a.quiet_phase:
        qj, qs = a.quiet_phase.split(':')
        qp = (int(qj), float(qs))
    reserve = {}
    for r in a.reserve or []:
        k, v = r.split('=', 1)
        reserve[k] = number(v)
    b = budget() if reserve else None
    cfg = config_hash(a)
    cid, stage = os.environ.get('MT_CAMPAIGN_ID'), os.environ.get('MT_STAGE')
    print(f'fixture worker: attempt {attempt}, {a.jobs} jobs, resume={os.environ.get("MT_RESUME")}', flush=True)
    results = []
    done_before = {}
    if os.environ.get('MT_RESUME') == '1':
        problems, done_before = verify(ckpt, a, 'resume')
        if problems:
            print('checkpoint does not verify: refusing to resume: ' + '; '.join(problems), flush=True)
            return 70
        print(f'resuming from a verified checkpoint of {len(done_before)} job(s)', flush=True)
    for j in range(a.jobs):
        if j in done_before:
            results.append(done_before[j]['hash'])
            continue
        if stop_file and os.path.exists(stop_file) and not a.ignore_stop:
            print(f'STOP_REQUESTED seen before job {j}: stopping at a safe point', flush=True)
            sys.exit(76)
        if a.disk_admit_peak_gib is not None:
            rc, out = disk_admit(a.disk_admit_peak_gib)
            if rc == 77 and not a.ignore_stop:
                print(f'disk admission refused before job {j}: {out[-300:]}: stopping at a safe point', flush=True)
                sys.exit(77)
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
        elif mode and mode.startswith('corrupt-'):
            corrupt(ckpt, mode)
        elif mode in ('spin', 'spam', 'repeat', 'regress'):
            pathology(mode, j)
        rid = None
        if b:
            tool_modules()
            from campaignops import budget as B
            try:
                rid, _t = b.reserve(f'{stage}-job-{j}', reserve, owner={'stage': stage, 'attempt': attempt, 'job': j})
            except B.BudgetRefused as e:
                print(f'budget refused before job {j}: {e.reason}', flush=True)
                sys.exit(3)
            except Exception as e:  # a corrupt or conflicting ledger: integrity
                print(f'budget ledger error before job {j}: {type(e).__name__}: {e}', flush=True)
                sys.exit(70)
        t0 = time.time()
        if qp and qp[0] == j:
            # the declaration covers the whole quiet span until the next milestone: the silence, then this job
            progress({'kind': 'phase', 'name': 'quiet merge', 'expectSeconds': qp[1] + a.job_seconds + 1.5})
            time.sleep(qp[1])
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
        charged = None
        if b:
            amt = {k: (v if k != 'gpuJobSeconds' else min(v, round(wall, 3))) for k, v in reserve.items()}
            try:
                e = b.settle(rid, amt, 'complete')
            except Exception as e2:
                print(f'budget settlement error after job {j}: {type(e2).__name__}: {e2}', flush=True)
                sys.exit(70)
            charged = (e.get('charged') if isinstance(e, dict) else None) or amt
        atomic(os.path.join(ckpt, f'job-{j:04d}.json'),
               json.dumps(make_record(cid, stage, j, cfg, h, rid, charged)).encode())
        results.append(h)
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
    if a.usage:
        usage = {}
        for u in a.usage:
            k, v = u.split('=', 1)
            usage[k] = number(v)
        progress({'kind': 'usage', 'amounts': usage})
    print(f'output {a.output} sha256 {hashlib.sha256(out).hexdigest()}', flush=True)
    if any(m == 'crash-after-output' for m in fails.values()):
        print('injected: SIGKILL after the output was written and sealed (before the completion marker)', flush=True)
        os.kill(os.getpid(), signal.SIGKILL)
    return 0


if __name__ == '__main__':
    sys.exit(main())
