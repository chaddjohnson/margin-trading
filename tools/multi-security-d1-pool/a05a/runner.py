#!/usr/bin/env python3
"""MSD1-A05A campaign runner (PROTOCOL.md 1.0.0 §§4, 7, 8, 10; AMENDMENTS A1). Preparation build: the control flow,
accounting, causal sealing, checkpoint/resume and refusals are implemented and tested against a SYNTHETIC backend on
disposable roots; the OFFICIAL backend is not implemented (the TypeScript search core on openOfficialGpuSession →
GpuPool → EvalLab is pending) and refuses. Nothing here reads market data or evaluates a strategy.

Per job, in causal order (C19 → C21 → C23 → C24; a cutoff's search jobs, then its confirmation jobs, then its sealed
selection record):
  1  safe point: a stop request (MT_STOP_FILE) → exit 3 (resumable);
  2  door guard: a later cutoff starts only when every earlier cutoff's selection record is sealed and unchanged;
  3  reserve the job's planned bound through the campaign budget CLI (refused → exit 3, the stage is blocked);
  4  run the job in a child process (the backend); a lost child is settled as failed (charged in full) and the runner
     ends itself with SIGKILL (class worker-lost: retried from the checkpoint);
  5  write the result (atomically; a rerun must reproduce an existing result byte for byte), then complete.json;
  6  settle the reservation exactly once with the reported usage (overrun or malformed/missing telemetry → settled as
     charged, exit 4);
  7  checkpoint (atomic, self-hashed) and a progress record {"kind": "checkpoint", "done": n}.

Exit codes: 0 complete · 2 usage/helper error · 3 safe stop (stop request, budget refusal) · 4 accounting/reconciliation
mismatch · 5 integrity, authorization or policy refusal (approval missing/invalid, official backend pending, corrupt
checkpoint, broken seal, nondeterministic rerun).

  runner.py run    --jobs JOB_MATRIX.json --results DIR --backend synthetic|official --phase pilot|campaign
                   --approval APPROVAL.json [--inject ATTEMPTS:JOB:MODE] [--job-seconds S]
  runner.py verify --jobs … --results DIR          (checkpoint verifier: prints {"done": n}; MT_VERIFY_PHASE)
  runner.py analyze --results DIR --out FILE       (downstream analysis of the sealed selections)
  runner.py fixture-plan --out FILE [--compositions N] [--cutoffs C19,C21]   (a small plan from the real matrix)
  runner.py self-test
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
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import selection as SEL  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
CUTOFFS = ('C19', 'C21', 'C23', 'C24')
APPROVAL_SCHEMA = 'msd1-a05a-approval/1'
EXIT = {'ok': 0, 'usage': 2, 'stop': 3, 'accounting': 4, 'integrity': 5}
PENDING = ('the official A05A backend is not implemented: the TypeScript search core on openOfficialGpuSession -> '
           'GpuPool -> EvalLab, its real-data acceptance (engineering gates G1-G8) and a funded pilot are pending '
           '(PROTOCOL.md §§11-12); the preparation allowance is 0 requested evaluations / 0 GPU-job seconds')


class Refusal(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def now():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def sha(b):
    return hashlib.sha256(b).hexdigest()


def sha_file(p):
    with open(p, 'rb') as f:
        return sha(f.read())


def canon(o):
    return (json.dumps(o, sort_keys=True, separators=(',', ':')) + '\n').encode()


def write_atomic(path, data, mode=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = f'{path}.tmp-{os.getpid()}'
    with open(tmp, 'wb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    if mode is not None:
        os.chmod(tmp, mode)
    os.replace(tmp, path)


def append_line(path, rec):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'a') as f:
        f.write(json.dumps(rec, sort_keys=True) + '\n')
        f.flush()
        os.fsync(f.fileno())


def progress(rec):
    pf = os.environ.get('MT_PROGRESS_FILE')
    if pf:
        append_line(pf, dict(rec, t=now()))


def log(msg):
    print(f'[{now()}] {msg}', flush=True)


# ----------------------------------------------------------------------------------------------------------- plan

def load_jobs(path):
    with open(path, 'rb') as f:
        raw = f.read()
    m = json.loads(raw)
    if m.get('schema') != 'msd1-a05a-job-matrix/1':
        raise Refusal(EXIT['usage'], f'{path}: not an A05A job matrix')
    order = []
    for c in CUTOFFS:
        s = [j for j in m['search'] if j['cutoff'] == c]
        k = [j for j in m['confirmation'] if j['cutoff'] == c]
        order += s + k
    ids = [j['job'] for j in order]
    if len(set(ids)) != len(ids):
        raise Refusal(EXIT['integrity'], 'duplicate job identities in the plan')
    return order, sha(raw), m


def planned_total(jobs):
    return sum(j['plannedBound'] for j in jobs)


# ------------------------------------------------------------------------------------------------------- approval

def check_approval(a, jobs):
    """The approval and backend rules. Returns the approval record. Raises Refusal(5) before anything is reserved."""
    if a.backend == 'official':
        raise Refusal(EXIT['integrity'], PENDING)
    if not a.approval or not os.path.exists(a.approval):
        raise Refusal(EXIT['integrity'], f'no owner approval for phase {a.phase}: the allowance is 0 requested '
                                         'evaluations / 0 GPU-job seconds (owner decision SD05-G3b); nothing runs')
    try:
        with open(a.approval) as f:
            ap = json.load(f)
    except (OSError, ValueError) as e:
        raise Refusal(EXIT['integrity'], f'approval unreadable: {e}')
    probs = []
    if ap.get('schema') != APPROVAL_SCHEMA:
        probs.append(f'schema must be {APPROVAL_SCHEMA}')
    if ap.get('phase') != a.phase:
        probs.append(f'phase {ap.get("phase")!r} does not match {a.phase!r}')
    for k in ('requestedEvaluations', 'gpuJobSeconds'):
        v = ap.get(k)
        if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
            probs.append(f'{k} must be an explicit positive integer (both limits are required)')
    if a.backend == 'synthetic':
        if ap.get('fixture') is not True:
            probs.append('the synthetic backend accepts only a fixture approval (fixture counters stay separate)')
        res = os.path.realpath(a.results)
        if res == REPO or res.startswith(REPO + os.sep):
            probs.append('the synthetic backend never writes inside the repository (disposable roots only)')
    elif ap.get('fixture'):
        probs.append('a fixture approval never authorizes a real backend')
    if a.phase == 'campaign':
        pr = ap.get('pilotReview') or {}
        if not pr.get('path') or not os.path.exists(pr['path']) or sha_file(pr['path']) != pr.get('sha256'):
            probs.append('the campaign needs a separate approval after pilot review: pilotReview {path, sha256} '
                         'missing or not matching')
    if not probs and planned_total(jobs) > ap['requestedEvaluations']:
        probs.append(f'the planned total {planned_total(jobs):,} exceeds the approved {ap["requestedEvaluations"]:,} '
                     'requested evaluations (no silent reduction: owner decision)')
    if probs:
        raise Refusal(EXIT['integrity'], 'approval refused: ' + '; '.join(probs))
    return ap


# ---------------------------------------------------------------------------------------------------- the ledger

class CampaignLedger:
    """Reservations through the campaign tool's budget CLI (MT_TOOL); the campaign's ledger is the authority."""

    def __init__(self):
        self.tool = os.environ.get('MT_TOOL')
        self.py = os.environ.get('MT_PYTHON') or sys.executable
        self.cid = os.environ.get('MT_CAMPAIGN_ID')
        self.stage = os.environ.get('MT_STAGE')
        self.attempt = os.environ.get('MT_ATTEMPT', '1')
        if not (self.tool and self.cid and self.stage):
            raise Refusal(EXIT['integrity'], 'no campaign context (MT_TOOL, MT_CAMPAIGN_ID, MT_STAGE): the runner '
                                             'only runs as a supervised campaign stage')

    def _cli(self, *args):
        return subprocess.run([self.py, '-I', '-B', self.tool, 'budget'] + [str(x) for x in args],
                              capture_output=True, text=True, timeout=120)

    def reserve(self, job, amount):
        cp = self._cli('reserve', self.cid, '--job', job, '--amount', f'requestedEvaluations={amount}',
                       '--stage', self.stage, '--attempt', self.attempt)
        if cp.returncode == 3:
            raise Refusal(EXIT['stop'], f'budget refused before {job}: {cp.stderr.strip()[-300:]}')
        if cp.returncode != 0:
            raise Refusal(EXIT['accounting'], f'budget reserve error before {job} (exit {cp.returncode}): '
                                              f'{cp.stderr.strip()[-300:]}')
        return cp.stdout.strip().splitlines()[-1]

    def settle(self, rid, outcome, usage):
        amounts = [] if usage is None else ['--amount', f'requestedEvaluations={usage}']
        cp = self._cli('settle', self.cid, '--reservation', rid, '--outcome', outcome, *amounts)
        if cp.returncode != 0:
            raise Refusal(EXIT['accounting'], f'settlement of {rid} failed (exit {cp.returncode}): '
                                              f'{cp.stderr.strip()[-300:]}')

    def closed(self):
        sys.path.insert(0, os.path.dirname(self.tool))
        from campaignops import budget as B  # noqa: E402
        from campaignops.store import Store  # noqa: E402
        root = os.environ.get('MT_CAMPAIGN_ROOT') or os.path.dirname(os.environ['MT_CAMPAIGN_DIR'])
        ents = B.Budget.for_campaign(Store(root, self.cid).dir).entries()
        return {e['id']: e for e in ents if e.get('kind') in ('settle', 'reconcile')}


# ------------------------------------------------------------------------------------------- synthetic backend

def _u(*tag):
    return int.from_bytes(hashlib.sha256('|'.join(str(t) for t in tag).encode()).digest()[:8], 'big') / 2 ** 64


def synthetic_job(job, prev_selection):
    """Deterministic fake results from the job's seeds (no market data, no strategy code)."""
    if job['kind'] == 'search':
        seed = job['seed']['hex']
        cs = []
        for i in range(SEL.K_CONFIRM):
            r = 30000 * (_u(seed, i, 'R') - 0.25)
            cs.append({'id': f'{job["job"]}#{i}', 'key': f'k{_u(seed, i, "key"):.12f}', 'arm': job['arm'],
                       'composition': job['composition'], 'selR': round(r, 2),
                       'selP10': round(r - 8000 * _u(seed, i, 'p10'), 2),
                       'selP90Dd': round(12000 + 30000 * _u(seed, i, 'dd'), 2),
                       'centreBankedDd': round(8000 + 20000 * _u(seed, i, 'bd'), 2),
                       'centreMarkedDd': round(10000 + 30000 * _u(seed, i, 'md'), 2),
                       'centrePrincipalLoss': round(6000 + 20000 * _u(seed, i, 'pl'), 2),
                       'activeInputs': 3 * job['size'] + int(10 * _u(seed, i, 'ai'))})
        return {'job': job['job'], 'kind': 'search', 'centres': cs}, job['plannedBound']
    # confirmation: the evidence of every listed centre; the previous fold's slice rows
    seeds = job['confirmationSeeds']
    ev = {}
    for c in job['confirmList']:
        u = lambda t: _u(seeds[0], c['id'], t)  # noqa: E731
        net = c['selR'] + 4000 * (u('net') - 0.5)
        ev[c['id']] = {
            'centre': {'net': round(net, 2), 'markedDd': c['centreMarkedDd'], 'principalLoss': c['centrePrincipalLoss'],
                       'bankedDd': c['centreBankedDd']},
            'confirm': {'p90MarkedDd': round(c['selP90Dd'] * (0.8 + 0.5 * u('cd')), 2),
                        'p90PrincipalLoss': round(c['centrePrincipalLoss'] * (0.9 + 0.3 * u('cp')), 2),
                        'p90BankedDd': round(c['centreBankedDd'] * (0.9 + 0.3 * u('cb')), 2),
                        'p10Net': round(c['selP10'] + 3000 * (u('c10') - 0.5), 2)},
            'stress10': {'net': round(net - 600, 2), 'pass': u('s10') > 0.1},
            'fundedBooks': job['size'] if u('fb') > 0.08 else job['size'] - 1, 'books': job['size'],
            'detailIdentity': True}
    prev = None
    if prev_selection is not None:
        p = prev_selection['compositions'].get(job['composition']) or {}
        if p.get('primary'):
            pid = p['primary']['id']
            prev = {'fold': job['carriesForwardSliceOf'], 'primary': pid,
                    'legacy': {'net': round(20000 * (_u(seeds[1], pid, 'ln') - 0.3), 2),
                               'markedDd': round(5000 + 40000 * _u(seeds[1], pid, 'ld'), 2)},
                    'flat': {'net': round(20000 * (_u(seeds[2], pid, 'fn') - 0.3), 2),
                             'markedDd': round(5000 + 40000 * _u(seeds[2], pid, 'fd'), 2)}}
    return {'job': job['job'], 'kind': 'confirmation', 'evidence': ev, 'previousFold': prev}, job['plannedBound']


def child_main(a):
    """The backend child: one job; writes the result and the usage report (fault injections for fixtures only)."""
    with open(a.job_file) as f:
        spec = json.load(f)
    mode = a.mode or ''
    if mode.startswith('slow='):
        time.sleep(float(mode.split('=', 1)[1]))
    time.sleep(a.job_seconds)
    if mode == 'kill-child':
        os.kill(os.getpid(), signal.SIGKILL)
    res, used = synthetic_job(spec['job'], spec.get('prevSelection'))
    if mode == 'nondeterministic':
        res['noise'] = time.time()
    write_atomic(a.out, canon(res))
    if mode == 'missing':
        return 0
    rep = {'requestedEvaluations': used}
    if mode == 'malformed':
        rep = {'requestedEvaluations': 'abc'}
    elif mode.startswith('overrun='):
        rep = {'requestedEvaluations': used + int(mode.split('=', 1)[1])}
    write_atomic(a.usage, canon(rep))
    return 0


# ----------------------------------------------------------------------------------------------------- records

class Records:
    def __init__(self, results):
        self.root = os.path.abspath(results)
        self.ck = os.path.join(self.root, 'runner-checkpoint.json')
        self.seals = os.path.join(self.root, 'seals.jsonl')
        self.ledger = os.path.join(self.root, 'ledger.jsonl')

    def job_dir(self, job):
        return os.path.join(self.root, job['cutoff'], 'jobs', job['job'])

    def selection_path(self, c):
        return os.path.join(self.root, c, 'selection.json')

    def complete(self, job):
        p = os.path.join(self.job_dir(job), 'complete.json')
        if not os.path.exists(p):
            return None
        with open(p) as f:
            return json.load(f)

    def result(self, job):
        p = os.path.join(self.job_dir(job), 'result.json')
        with open(p) as f:
            return json.load(f)

    def load_checkpoint(self, plan_sha):
        if not os.path.exists(self.ck):
            return {'schema': 'msd1-a05a-runner-checkpoint/1', 'planSha256': plan_sha, 'done': [], 'sealed': {}}
        try:
            with open(self.ck) as f:
                d = json.load(f)
            body = {k: v for k, v in d.items() if k != 'selfSha256'}
            if sha(canon(body)) != d.get('selfSha256'):
                raise ValueError('self hash mismatch')
        except (OSError, ValueError) as e:
            raise Refusal(EXIT['integrity'], f'corrupt runner checkpoint ({e}): never resumed; fail closed')
        if d.get('planSha256') != plan_sha:
            raise Refusal(EXIT['integrity'], 'the checkpoint belongs to another plan: never resumed')
        return d

    def save_checkpoint(self, d):
        body = {k: v for k, v in d.items() if k != 'selfSha256'}
        write_atomic(self.ck, canon(dict(body, selfSha256=sha(canon(body)))))

    def pointer(self, plan_sha, write):
        """The campaign-side record of this runner's checkpoint (MT_CHECKPOINT_DIR/runner-checkpoint.ref.json): it names
        the results root and the plan, so the campaign tool knows a checkpoint exists and runs `verify` before any
        continuation. Written once (not per job: a two-file write could be cut between the files); a pointer naming
        another root or plan is an integrity failure."""
        d = os.environ.get('MT_CHECKPOINT_DIR')
        if not d:
            return
        p = os.path.join(d, 'runner-checkpoint.ref.json')
        want = {'schema': 'msd1-a05a-runner-checkpoint-ref/1', 'results': self.root, 'checkpoint': self.ck,
                'planSha256': plan_sha}
        if os.path.exists(p):
            try:
                with open(p) as f:
                    got = json.load(f)
            except (OSError, ValueError) as e:
                raise Refusal(EXIT['integrity'], f'unreadable checkpoint pointer {p} ({e}): fail closed')
            if got != want:
                raise Refusal(EXIT['integrity'], f'the checkpoint pointer names {got.get("results")} / '
                                                 f'{str(got.get("planSha256"))[:12]}, not this run: fail closed')
        elif write:
            os.makedirs(d, exist_ok=True)
            write_atomic(p, canon(want))

    def seal_list(self):
        if not os.path.exists(self.seals):
            return []
        with open(self.seals) as f:
            return [json.loads(x) for x in f if x.strip()]


def reconcile(rec, jobs, ck):
    """Two-way membership: the checkpoint's done list = the jobs with complete.json, in plan order, contiguous; every
    sealed cutoff's record unchanged. Returns a list of problems (empty = consistent)."""
    probs = []
    have = [j['job'] for j in jobs if rec.complete(j) is not None]
    done = ck['done']
    if done != [j['job'] for j in jobs[:len(done)]]:
        probs.append('the checkpoint is not a contiguous prefix of the plan order')
    if set(have) != set(done):
        probs.append(f'records and checkpoint disagree: complete-not-checkpointed {sorted(set(have) - set(done))[:5]}, '
                     f'checkpointed-without-record {sorted(set(done) - set(have))[:5]}')
    for j in jobs:
        c = rec.complete(j)
        if c and sha_file(os.path.join(rec.job_dir(j), 'result.json')) != c.get('resultSha256'):
            probs.append(f'{j["job"]}: result.json does not match its complete.json')
    seals = {s['cutoff']: s for s in rec.seal_list()}
    for c, h in ck['sealed'].items():
        p = rec.selection_path(c)
        if c not in seals or seals[c]['sha256'] != h or not os.path.exists(p) or sha_file(p) != h:
            probs.append(f'{c}: sealed selection record missing or changed')
    return probs


def prev_cutoff(c):
    i = CUTOFFS.index(c)
    return CUTOFFS[i - 1] if i else None


def confirm_list_of(rec, jobs, job):
    """A confirmation job's confirmed centres: SEL.confirm_list over its three search jobs' sealed results (the plan
    carries only `dependsOn`; the list exists only once those results are sealed)."""
    by_id = {j['job']: j for j in jobs}
    listed = []
    for dep in job['dependsOn']:
        listed += rec.result(by_id[dep])['centres']
    return SEL.confirm_list(listed)


def selection_for(rec, jobs, c):
    """The cutoff's selection record (pure function of its sealed job results)."""
    comps = {}
    for j in [j for j in jobs if j['cutoff'] == c and j['kind'] == 'confirmation']:
        conf = rec.result(j)
        listed = confirm_list_of(rec, jobs, j)
        verdicts = {x['id']: SEL.qualify(x, conf['evidence'][x['id']]) for x in listed}
        p, order = SEL.primary(listed, verdicts)
        arms = {}
        for arm in ('seeded', 'unseeded', 'plain'):
            q = [x for x in order if x['arm'] == arm]
            arms[arm] = q[0]['id'] if q else None
        comps[j['composition']] = {'primary': p, 'abstained': p is None, 'confirmed': [x['id'] for x in listed],
                                   'qualified': [x['id'] for x in order], 'armPrimaries': arms,
                                   'failedGates': {k: v['failed'] for k, v in verdicts.items() if v['failed']},
                                   'previousFold': conf.get('previousFold')}
    inputs = {j['job']: rec.complete(j)['resultSha256'] for j in jobs if j['cutoff'] == c}
    return {'schema': 'msd1-a05a-selection/1', 'cutoff': c, 'compositions': comps, 'inputs': inputs,
            'rule': 'PROTOCOL.md §8.3 with AMENDMENTS A1 (selection.py reference)'}


# --------------------------------------------------------------------------------------------------------- run

def parse_inject(specs, attempt):
    out = {}
    for s in specs or []:
        atts, job, mode = s.split(':', 2)
        if atts == '*' or str(attempt) in atts.split(','):
            out[job] = mode
    return out


def run(a):
    jobs, plan_sha, _ = load_jobs(a.jobs)
    check_approval(a, jobs)
    rec = Records(a.results)
    rec.pointer(plan_sha, write=False)
    ck = rec.load_checkpoint(plan_sha)
    probs = reconcile(rec, jobs, ck)
    if probs:
        raise Refusal(EXIT['accounting'], 'reconciliation before resume failed: ' + '; '.join(probs))
    rec.pointer(plan_sha, write=True)
    expect = os.environ.get('MT_CHECKPOINT_EXPECT_DONE')
    if expect and expect.strip().isdigit() and len(ck['done']) < int(expect):
        raise Refusal(EXIT['integrity'], f'{len(ck["done"])} jobs checkpointed, the campaign recorded {expect}: a lost '
                                         'checkpoint tail is never resumed')
    ledger = CampaignLedger()
    attempt = int(os.environ.get('MT_ATTEMPT', '1'))
    inject = parse_inject(a.inject, attempt)
    stop = os.environ.get('MT_STOP_FILE')
    total = len(jobs)
    log(f'runner: plan {plan_sha[:12]}, {total} jobs, {len(ck["done"])} done, attempt {attempt}, backend {a.backend}')
    for idx, job in enumerate(jobs):
        if job['job'] in ck['done']:
            continue
        c = job['cutoff']
        if stop and os.path.exists(stop):
            log(f'stop requested before {job["job"]}: safe point')
            return EXIT['stop']
        pc = prev_cutoff(c)
        # door guard: every earlier cutoff with jobs in this plan is sealed and unchanged
        for e in CUTOFFS[:CUTOFFS.index(c)]:
            if any(j['cutoff'] == e for j in jobs) and e not in ck['sealed']:
                raise Refusal(EXIT['integrity'], f'door guard: {c} before {e} is sealed')
        prev_sel = None
        if job['kind'] == 'confirmation':
            job = dict(job, confirmList=confirm_list_of(rec, jobs, job))
            if pc and pc in ck['sealed']:
                with open(rec.selection_path(pc)) as f:
                    prev_sel = json.load(f)
        jd = rec.job_dir(job)
        os.makedirs(jd, exist_ok=True)
        tries = sum(1 for _ in os.scandir(jd) if _.name.startswith('try-')) + 1
        tdir = os.path.join(jd, f'try-{tries:02d}-a{attempt}')
        os.makedirs(tdir)
        rid = ledger.reserve(f'{job["job"]}-a{attempt}-t{tries}', job['plannedBound'])
        append_line(rec.ledger, {'kind': 'start', 'job': job['job'], 'attempt': attempt, 'try': tries,
                                 'reservation': rid, 'reserved': job['plannedBound'], 'at': now()})
        spec = os.path.join(tdir, 'job.json')
        write_atomic(spec, canon({'job': job, 'prevSelection': prev_sel}))
        out, usage_f = os.path.join(tdir, 'result.json'), os.path.join(tdir, 'usage.json')
        mode = inject.get(job['job'], '')
        cp = subprocess.run([sys.executable, '-I', '-B', os.path.abspath(__file__), 'child', '--job-file', spec,
                             '--out', out, '--usage', usage_f, '--job-seconds', str(a.job_seconds),
                             '--mode', mode or 'normal'])
        if cp.returncode < 0:  # the backend worker was killed
            ledger.settle(rid, 'failed', None)
            append_line(rec.ledger, {'kind': 'end', 'job': job['job'], 'reservation': rid, 'outcome': 'worker-lost',
                                     'charged': 'in full', 'at': now()})
            log(f'{job["job"]}: backend worker lost (signal {-cp.returncode}); reservation charged; ending as '
                'worker-lost')
            sys.stdout.flush()
            os.kill(os.getpid(), signal.SIGKILL)
        if cp.returncode != 0 or not os.path.exists(out):
            ledger.settle(rid, 'failed', None)
            raise Refusal(EXIT['integrity'], f'{job["job"]}: backend failed (exit {cp.returncode})')
        final = os.path.join(jd, 'result.json')
        if os.path.exists(final) and sha_file(final) != sha_file(out):
            ledger.settle(rid, 'failed', None)
            raise Refusal(EXIT['integrity'], f'{job["job"]}: the rerun does not reproduce the earlier result '
                                             '(nondeterminism): fail closed')
        os.replace(out, final)
        if mode == 'crash-before-settle':
            log(f'injected: SIGKILL after {job["job"]} wrote its result, before its settlement ({rid})')
            os.kill(os.getpid(), signal.SIGKILL)
        rep = None
        if os.path.exists(usage_f):
            with open(usage_f) as f:
                rep = json.load(f)
        used = rep.get('requestedEvaluations') if rep else None
        if not isinstance(used, int) or isinstance(used, bool) or used < 0 or used > job['plannedBound']:
            ledger.settle(rid, 'failed', used if isinstance(used, int) and not isinstance(used, bool) else None)
            append_line(rec.ledger, {'kind': 'end', 'job': job['job'], 'reservation': rid, 'outcome': 'usage-invalid',
                                     'reported': used, 'at': now()})
            raise Refusal(EXIT['accounting'], f'{job["job"]}: reported usage {used!r} is missing, malformed or above '
                                              f'its reservation {job["plannedBound"]}: charged; fail closed')
        write_atomic(os.path.join(jd, 'complete.json'),
                     canon({'job': job['job'], 'resultSha256': sha_file(final), 'reservation': rid, 'used': used,
                            'attempt': attempt, 'try': tries}))
        ledger.settle(rid, 'complete', used)
        append_line(rec.ledger, {'kind': 'end', 'job': job['job'], 'reservation': rid, 'outcome': 'complete',
                                 'used': used, 'at': now()})
        ck['done'].append(job['job'])
        # seal the cutoff when its last job completed
        if not any(j['cutoff'] == c and j['job'] not in ck['done'] for j in jobs):
            sel = selection_for(rec, jobs, c)
            p = rec.selection_path(c)
            data = canon(sel)
            if os.path.exists(p):
                if sha_file(p) != sha(data):
                    raise Refusal(EXIT['integrity'], f'{c}: an existing selection record differs: fail closed')
            else:
                write_atomic(p, data, mode=0o444)
            if c not in {s['cutoff'] for s in rec.seal_list()}:
                append_line(rec.seals, {'cutoff': c, 'path': os.path.relpath(p, rec.root), 'sha256': sha(data),
                                        'at': now()})
            ck['sealed'][c] = sha(data)
            log(f'{c}: selection sealed {sha(data)[:12]} '
                f'({sum(not v["abstained"] for v in sel["compositions"].values())} primaries, '
                f'{sum(v["abstained"] for v in sel["compositions"].values())} abstentions)')
        rec.save_checkpoint(ck)
        progress({'kind': 'checkpoint', 'done': len(ck['done']), 'total': total, 'unit': 'jobs',
                  'checkpoint': job['job']})
        log(f'{job["job"]}: complete ({used:,} requested; {len(ck["done"])}/{total})')
    return EXIT['ok']


def verify(a):
    """Checkpoint verifier (resume | final): consistent records, closed reservations; prints {"done": n}."""
    jobs, plan_sha, _ = load_jobs(a.jobs)
    rec = Records(a.results)
    rec.pointer(plan_sha, write=False)
    ck = rec.load_checkpoint(plan_sha)
    probs = reconcile(rec, jobs, ck)
    phase = os.environ.get('MT_VERIFY_PHASE', 'resume')
    if os.environ.get('MT_TOOL'):
        closed = CampaignLedger().closed()
        for j in jobs:
            c = rec.complete(j)
            if not c:
                continue
            s = closed.get(c['reservation'])
            if s is None and phase == 'final':
                probs.append(f'{j["job"]}: reservation {c["reservation"]} not closed in the campaign ledger')
    if phase == 'final':
        if len(ck['done']) != len(jobs):
            probs.append(f'final: {len(ck["done"])} of {len(jobs)} jobs complete')
        need = sorted({j['cutoff'] for j in jobs})
        if sorted(ck['sealed']) != need:
            probs.append(f'final: sealed {sorted(ck["sealed"])}, expected {need}')
    expect = os.environ.get('MT_CHECKPOINT_EXPECT_DONE')
    if expect and expect.strip().isdigit() and len(ck['done']) < int(expect):
        probs.append(f'{len(ck["done"])} checkpointed < recorded {expect}')
    print(json.dumps({'done': len(ck['done']), 'problems': probs}))
    return 0 if not probs else 1


def analyze(a):
    rec = Records(a.results)
    seals = rec.seal_list()
    out = {'schema': 'msd1-a05a-analysis/1', 'cutoffs': {}}
    for s in seals:
        p = os.path.join(rec.root, s['path'])
        if sha_file(p) != s['sha256']:
            print(f'{s["cutoff"]}: seal mismatch', file=sys.stderr)
            return EXIT['integrity']
        with open(p) as f:
            sel = json.load(f)
        comps = sel['compositions']
        out['cutoffs'][s['cutoff']] = {'primaries': sum(not v['abstained'] for v in comps.values()),
                                       'abstentions': sum(v['abstained'] for v in comps.values()),
                                       'armPrimaryCounts': {arm: sum(1 for v in comps.values()
                                                                     if v['armPrimaries'][arm]) for arm in
                                                            ('seeded', 'unseeded', 'plain')}}
    write_atomic(os.path.abspath(a.out), canon(out))
    print(json.dumps(out))
    return 0


def fixture_plan(a):
    """A small plan cut from the real job matrix (same schema, same seeds): N compositions × the given cutoffs."""
    with open(a.matrix) as f:
        m = json.load(f)
    comps = sorted({j['composition'] for j in m['search']})[:a.compositions]
    cuts = a.cutoffs.split(',')
    keep = lambda j: j['composition'] in comps and j['cutoff'] in cuts  # noqa: E731
    out = {'schema': m['schema'], 'search': [j for j in m['search'] if keep(j)],
           'confirmation': [dict(j, carriesForwardSliceOf=(prev_cutoff(j['cutoff']) if prev_cutoff(j['cutoff']) in cuts
                                                         else None)) for j in m['confirmation'] if keep(j)],
           'fixture': {'from': os.path.relpath(os.path.abspath(a.matrix), REPO), 'sha256': sha_file(a.matrix),
                       'compositions': comps, 'cutoffs': cuts}}
    if a.bound_scale:
        for j in out['search'] + out['confirmation']:
            j['plannedBound'] = max(1, j['plannedBound'] // a.bound_scale)
    write_atomic(os.path.abspath(a.out), canon(out))
    print(json.dumps({'jobs': len(out['search']) + len(out['confirmation']),
                      'plannedTotal': sum(j['plannedBound'] for j in out['search'] + out['confirmation'])}))
    return 0


# ------------------------------------------------------------------------------------------------------ self-test

def self_test():
    import shutil
    import tempfile
    out = []

    def check(name, ok, detail=''):
        out.append({'check': name, 'ok': bool(ok), 'detail': detail})

    for r in SEL.self_test():
        check('selection: ' + r['check'], r['ok'])
    t = tempfile.mkdtemp(prefix='a05a-runner-selftest-', dir=os.path.expanduser('~/.cache'))
    try:
        mat = os.path.join(REPO, 'research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json')
        jobs, _, _ = load_jobs(mat)
        check('the real plan loads in causal order (720 search + 240 confirmation; C19 first, C24 last)',
              len(jobs) == 960 and jobs[0]['cutoff'] == 'C19' and jobs[-1]['cutoff'] == 'C24' and
              all(CUTOFFS.index(x['cutoff']) <= CUTOFFS.index(y['cutoff']) for x, y in zip(jobs, jobs[1:])))
        check('within a cutoff every confirmation job follows its three search jobs',
              all(jobs.index(next(j for j in jobs if j['job'] == d)) < i for i, j in enumerate(jobs)
                  if j['kind'] == 'confirmation' for d in j['dependsOn']))

        class A:
            pass

        def ns(**kw):
            a = A()
            a.backend, a.phase, a.approval, a.results = 'synthetic', 'pilot', None, os.path.join(t, 'res')
            a.__dict__.update(kw)
            return a

        def refused(a, needle):
            try:
                check_approval(a, jobs)
                return False
            except Refusal as e:
                return e.code == 5 and needle in str(e)

        check('no approval → refused (allowance 0 / 0)', refused(ns(), 'allowance is 0'))
        check('official backend → refused as pending, even with an approval', refused(ns(backend='official'),
                                                                                       'not implemented'))
        ap = os.path.join(t, 'ap.json')

        def mk(**kw):
            d = {'schema': APPROVAL_SCHEMA, 'phase': 'pilot', 'requestedEvaluations': 10 ** 9,
                 'gpuJobSeconds': 3240, 'fixture': True}
            d.update(kw)
            d = {k: v for k, v in d.items() if v is not None}
            with open(ap, 'w') as f:
                json.dump(d, f)
            return ap
        check('approval without the GPU-time limit → refused', refused(ns(approval=mk(gpuJobSeconds=None)),
                                                                         'gpuJobSeconds'))
        check('approval for another phase → refused', refused(ns(approval=mk(), phase='campaign'), 'phase'))
        check('campaign approval without a pilot review → refused',
              refused(ns(approval=mk(phase='campaign'), phase='campaign'), 'pilot review'))
        check('a non-fixture approval with the synthetic backend → refused',
              refused(ns(approval=mk(fixture=False)), 'fixture approval'))
        check('the synthetic backend never writes inside the repository',
              refused(ns(approval=mk(), results=os.path.join(REPO, 'research/x')), 'disposable'))
        check('a planned total above the approved limit → refused (no silent reduction)',
              refused(ns(approval=mk(requestedEvaluations=1000)), 'exceeds the approved'))
        try:
            check_approval(ns(approval=mk()), jobs)
            check('a valid fixture approval passes', True)
        except Refusal as e:
            check('a valid fixture approval passes', False, str(e))
        # checkpoint integrity
        rec = Records(os.path.join(t, 'res'))
        ck = rec.load_checkpoint('p')
        ck['done'] = []
        rec.save_checkpoint(ck)
        with open(rec.ck) as f:
            d = json.load(f)
        d['done'] = ['x']
        with open(rec.ck, 'w') as f:
            json.dump(d, f)
        try:
            rec.load_checkpoint('p')
            check('a tampered checkpoint is refused', False)
        except Refusal as e:
            check('a tampered checkpoint is refused', e.code == 5)
        # synthetic determinism
        j = jobs[0]
        check('synthetic search results are deterministic', canon(synthetic_job(j, None)) ==
              canon(synthetic_job(j, None)))
    finally:
        shutil.rmtree(t, ignore_errors=True)
    return out


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    r = sub.add_parser('run')
    r.add_argument('--jobs', required=True)
    r.add_argument('--results', required=True)
    r.add_argument('--backend', choices=('synthetic', 'official'), required=True)
    r.add_argument('--phase', choices=('pilot', 'campaign'), required=True)
    r.add_argument('--approval')
    r.add_argument('--inject', action='append')
    r.add_argument('--job-seconds', type=float, default=0.0)
    v = sub.add_parser('verify')
    v.add_argument('--jobs', required=True)
    v.add_argument('--results', required=True)
    z = sub.add_parser('analyze')
    z.add_argument('--results', required=True)
    z.add_argument('--out', required=True)
    f = sub.add_parser('fixture-plan')
    f.add_argument('--matrix', default=os.path.join(
        REPO, 'research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json'))
    f.add_argument('--out', required=True)
    f.add_argument('--compositions', type=int, default=2)
    f.add_argument('--cutoffs', default='C19,C21')
    f.add_argument('--bound-scale', type=int, default=0)
    c = sub.add_parser('child')
    c.add_argument('--job-file', required=True)
    c.add_argument('--out', required=True)
    c.add_argument('--usage', required=True)
    c.add_argument('--job-seconds', type=float, default=0.0)
    c.add_argument('--mode', default='')
    sub.add_parser('self-test')
    a = ap.parse_args()
    if a.cmd == 'child':
        return child_main(a)
    if a.cmd == 'self-test':
        res = self_test()
        print(json.dumps({'verdict': 'PASS' if all(x['ok'] for x in res) else 'FAIL', 'checks': res}, indent=1))
        return 0 if all(x['ok'] for x in res) else 1
    try:
        if a.cmd == 'run':
            return run(a)
        if a.cmd == 'verify':
            return verify(a)
        if a.cmd == 'analyze':
            return analyze(a)
        return fixture_plan(a)
    except Refusal as e:
        log(f'REFUSED (exit {e.code}): {e}')
        return e.code


if __name__ == '__main__':
    sys.exit(main())
