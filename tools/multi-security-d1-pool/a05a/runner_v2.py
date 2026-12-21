#!/usr/bin/env python3
"""MSD1-A05A campaign runner, version 2 (brief 2026-12-19 §3.1 accounting, §3.2 crash safety; PROTOCOL.md 1.0.0 §§4,
7, 8, 10; AMENDMENTS A1). It replaces the reviewed preparation runner (runner.py, kept unchanged as the reviewed
snapshot) for every new run. Nothing here reads market data: the backends are the deterministic synthetic fixture,
the TypeScript core on a fixture evaluator (ts-fixture) and the official TypeScript path (official; refused unless an
owner decision record and the dispatch authority exist — the TypeScript side checks them again).

Accounting model. Every attempt to run a job is one TRY with a unique label `<job>-a<attempt>-t<try>`, one
reservation in the campaign budget ledger (the authority, written by the campaign tool) in BOTH units
(requestedEvaluations, gpuJobSeconds) and one closing entry there. The runner keeps its own hash-chained receipt
journal (journal.jsonl): intent → reserve → result → settle → complete per try, seal per cutoff; the checkpoint records
the journal's length and head, so a lost journal tail is detected. A successful settlement carries the result's and
the inputs' sha256 in its outcome (`complete;result=<64>;inputs=<64>`), so the external ledger binds the scientific
result: a locally rewritten result cannot match it. A reservation closed any other way (failed, reconciled after a
crash) is charged in full and never certifies a result.

Order per try (each step is a crash boundary, tested): intent → ledger reserve → journal reserve → job spec → backend
child (result.json + usage.json in the try directory) → usage check → journal result → ledger settle (complete, with
hashes) → journal settle → final result.json + complete.json → journal complete → (last job of a cutoff: selection
record 0444, seals.jsonl, journal seal) → checkpoint → progress record.

Recovery (before any dispatch): the journal chain and the checkpoint prefix are verified; every unfinished try is
resolved from the journal and the ledger exactly once — an intent without a reservation is void; a reservation without
a journaled result is abandoned (closed as failed, charged in full, unless the ledger already closed it); a journaled
result whose file still matches is settled and completed if its reservation is still open (exactly once), otherwise
it is abandoned and the job reruns (the rerun must reproduce it byte for byte); a settled try is completed; an
unsealed complete cutoff is sealed (a pure function of its completions). Anything else is ambiguous: blocked for
review (exit 5). The full verification then runs before the first dispatch, before each later cutoff, before analysis
and at final success.

Exit codes: 0 complete · 2 usage · 3 safe stop (stop request, budget refusal, scope end) · 4 accounting mismatch ·
5 integrity, authorization or policy refusal, ambiguous state.

  runner_v2.py run     --results DIR --approval APPROVAL.json --backend synthetic|ts-fixture|official
                       [--matrix FILE] [--scope C19:SD05-01,SD05-12;C21:*]   (approval `supplement`: false
                       disables the §5 arm-leader diagnostic; default on)
  runner_v2.py verify  --results DIR --approval APPROVAL.json [--matrix FILE]   (MT_VERIFY_PHASE resume|final)
  runner_v2.py analyze --results DIR --approval APPROVAL.json --out FILE
  runner_v2.py self-test
"""
import argparse
import copy
import hashlib
import json
import math
import os
import re
import signal
import subprocess
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import selection as SEL  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
MATRIX_FILE = os.path.join(REPO, 'research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json')
NS = 'msd1-a05a'
CUTOFFS = ('C19', 'C21', 'C23', 'C24')
DOOR_OF = {'C19': 'D19', 'C21': 'D21', 'C23': 'D23', 'C24': 'D24'}
ARMS = ('seeded', 'unseeded', 'plain')
CANON = ('DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB')
SIZES = {1: 11, 2: 12, 3: 11, 4: 9, 5: 17}
GATE = 29
PER_CONFIRMED = 394
SUPPLEMENT_BOUND = 3 * PER_CONFIRMED  # §5 arm-leader confirmations: at most one per arm, report-only
UNITS = ('requestedEvaluations', 'gpuJobSeconds')
APPROVAL_SCHEMA = 'msd1-a05a-approval/2'
CK_SCHEMA = 'msd1-a05a-runner-checkpoint/2'
COMPLETE_SCHEMA = 'msd1-a05a-complete/2'
JOURNAL_SCHEMA = 'msd1-a05a-journal/1'
SELECTION_SCHEMA = 'msd1-a05a-selection/2'
COMPLETE_KEYS = ('schema', 'job', 'cutoff', 'kind', 'composition', 'stage', 'attempt', 'try', 'label', 'reservation',
                 'reserved', 'usage', 'resultSha256', 'inputsSha256', 'position', 'planSha256')
EXIT = {'ok': 0, 'usage': 2, 'stop': 3, 'accounting': 4, 'integrity': 5, 'safety': 6}
GUARD_EXIT = {75: 'guard-stop', 76: 'guard-hold', 77: 'guard-critical'}  # the TS job's E3 guard (guard.ts)
EVALUATOR_LOST_EXIT = 78  # main.ts: the job's own evaluator server child was lost (a checkpointed stop, no retry)
OFFICIAL_HEAP_MIB = 12288  # package.json msd1-a05a (the same flags)
CRASH_ENV = 'MSD1_A05A_CRASH'  # fixture fault injection: <boundary>:<job>[:<attempt>] (synthetic/ts-fixture only)
# a try label: <job>-a<attempt>-t<try>; a job is a matrix job, or its engineering-acceptance copy (namespace `ea`: the
# a05a-ea- prefix, optionally the -cpuref CPU-reference variant). The label is an ATTEMPT identity, never a scientific one
# (the job's state, results and official job identity are keyed by the job id and its inputs, never by the label).
LABEL_RE = re.compile(r'^(a05a-(?:ea(?:3[rskl])?-)?C(?:19|21|23|24)-SD05-\d\d-(?:seeded|unseeded|plain|confirm)'
                      r'(?:-cpuref)?)-a(\d+)-t(\d+)$')
# the two schedules, mirrored from context.ts (SCHEDULE, MINI; tests/test_schedule_mirror.py compares them with the
# TypeScript constants). A plan is bound to exactly one of them by its approval; the job spec carries it to main.ts.
SCHEDULES = {
    'full': {'version': 'msd1-a05a-full/1', 'core': 50_000, 'selection': 2_560, 'perConfirmed': 394, 'pooledK': 10,
             'shortlist': 10, 'sliceRows': 8, 'nbhd': 256},
    'mini': {'version': 'msd1-a05a-mini/1', 'core': 352, 'selection': 64, 'perConfirmed': 34, 'pooledK': 4,
             'shortlist': 4, 'sliceRows': 8, 'nbhd': 16},
}
# the engineering acceptance (EA, MINI only): `ea` (EA-1/2/4/5 subjects) and one namespace per EA-3 run (repeat, stop,
# kill, lose), so every run has its own job ids, state, labels and official job identity in one shared ledger
NAMESPACES = {None: '', 'ea': 'ea-', 'ea3r': 'ea3r-', 'ea3s': 'ea3s-', 'ea3k': 'ea3k-', 'ea3l': 'ea3l-'}
VARIANTS = {None: '', 'cpuref': '-cpuref'}
# independent pins of the matrix's content (PROTOCOL.md §2, §3; preparation DECISIONS SD05-G1)
SD05_FREEZE_FILE = os.path.join(REPO, 'research/multi-security-d1-pool/security-discovery05/results/SD05_FREEZE.json')
SD05_FREEZE_SHA256 = 'cba0f002f7ce70143bcd30e0d49737eeaea750c73de72eed90cc60992ab3806b'
DOOR_PINS_FILE = os.path.join(REPO, 'research/multi-security-d1-pool/security-discovery03/data/DOOR_PINS.json')
DOOR_PINS_SHA256 = 'b3d62ac496f2f34778609ca11c099cb64bcacee69c77d26f5ae99fcfb6ea7967'
RESULT_SCHEMA = {'search': 'msd1-a05a-search-result/1', 'confirmation': 'msd1-a05a-confirmation-result/1'}
INCIDENT_SCHEMA = 'msd1-a05a-incident/1'


def deadline_of(limit):
    """The live wall-clock deadline of one child: its per-job GPU-second limit plus a bounded grace (10 %, 5–60 s) for
    process start and teardown. A child still running then is killed (its process group) and charged conservatively."""
    return limit + max(5, min(60, limit // 10))


class Refusal(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def now():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def sha(b):
    return hashlib.sha256(b if isinstance(b, bytes) else b.encode()).hexdigest()


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def canon(o):
    return json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False) + '\n'


def write_atomic(path, data, mode=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = f'{path}.tmp-{os.getpid()}'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    if mode is not None:
        os.chmod(tmp, mode)
    os.replace(tmp, path)
    fd = os.open(os.path.dirname(path), os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def log(msg):
    print(f'[{now()}] {msg}', file=sys.stderr, flush=True)


def progress(rec):
    p = os.environ.get('MT_PROGRESS_FILE')
    if p:
        with open(p, 'a') as f:
            f.write(json.dumps(rec) + '\n')


def crash_point(boundary, job, attempt):
    """Fixture fault injection: SIGKILL this process at a named crash boundary (never with the official backend)."""
    spec = os.environ.get(CRASH_ENV)
    if not spec:
        return
    parts = spec.split(':')
    if parts[0] == boundary and parts[1] in (job, '*') and (len(parts) < 3 or parts[2] == str(attempt)):
        log(f'injected crash at {boundary} ({job}, attempt {attempt})')
        sys.stderr.flush()
        os.kill(os.getpid(), signal.SIGKILL)


# --------------------------------------------------------------------------------------------------------- matrix

def seed_hex(*labels):
    d = hashlib.sha256('|'.join([NS] + [str(x) for x in labels]).encode()).digest()
    return '-'.join(f'{int.from_bytes(d[o:o + 4], "little"):08x}' for o in (0, 4, 8, 12))


def validate_matrix(m):
    """The full matrix rules (the TypeScript matrix.ts applies the same rules independently). Returns problems."""
    e = []
    if not isinstance(m, dict) or m.get('schema') != 'msd1-a05a-job-matrix/1':
        return ['not an A05A job matrix (schema msd1-a05a-job-matrix/1)']
    S, C = m.get('search'), m.get('confirmation')
    if not isinstance(S, list) or not isinstance(C, list):
        return ['search/confirmation lists missing']
    if len(S) != 720:
        e.append(f'{len(S)} search jobs, 720 required')
    if len(C) != 240:
        e.append(f'{len(C)} confirmation jobs, 240 required')
    ids, comps = set(), {}
    for j in S + C:
        if not isinstance(j, dict) or not isinstance(j.get('job'), str):
            e.append('a malformed job entry')
            continue
        jid = j['job']
        if jid in ids:
            e.append(f'duplicate job {jid}')
        ids.add(jid)
        c = j.get('cutoff')
        if c not in CUTOFFS:
            e.append(f'{jid}: cutoff {c!r}')
        elif j.get('door') != DOOR_OF[c]:
            e.append(f'{jid}: door {j.get("door")!r} is not {DOOR_OF[c]} (wrong door)')
        b, n = j.get('books'), j.get('size')
        if not isinstance(b, list) or not isinstance(n, int) or len(b) != n or not 1 <= n <= 5:
            e.append(f'{jid}: books/size malformed')
        elif any(x not in CANON for x in b) or b != sorted(b, key=CANON.index):
            e.append(f'{jid}: books not in the canonical order')
        elif j.get('composition') in comps and comps[j['composition']] != b:
            e.append(f'{jid}: composition {j.get("composition")} books differ')
        else:
            comps[j.get('composition')] = b
    for j in S:
        if not isinstance(j, dict):
            continue
        jid = j.get('job')
        if j.get('kind') != 'search' or j.get('arm') not in ARMS:
            e.append(f'{jid}: kind/arm malformed')
            continue
        if jid != f'a05a-{j.get("cutoff")}-{j.get("composition")}-{j["arm"]}':
            e.append(f'{jid}: id is not a05a-<C>-<comp>-<arm>')
        r = j.get('requested')
        if not isinstance(r, dict) or (r.get('search'), r.get('selection'), r.get('gate')) != (50_000, 2_560, GATE) \
                or len(r) != 3:
            e.append(f'{jid}: requested lines differ from the frozen schedule')
        elif j.get('plannedBound') != 50_000 + 2_560 + GATE:
            e.append(f'{jid}: plannedBound {j.get("plannedBound")} ≠ Σ requested')
        sd = j.get('seed')
        want = seed_hex(j.get('cutoff'), j.get('composition'), j['arm'], 'search')
        if not isinstance(sd, dict) or sd.get('hex') != want:
            e.append(f'{jid}: search seed missing or ≠ derived {want}')
        ss = j.get('selectionSeeds')
        if not isinstance(ss, list) or len(ss) != 2:
            e.append(f'{jid}: two selection seeds')
        else:
            for k, h in enumerate(ss):
                if h != seed_hex(j['cutoff'], j['composition'], j['arm'], 'select', k + 1):
                    e.append(f'{jid}: selection seed {k + 1} differs from its derivation')
    for j in C:
        if not isinstance(j, dict):
            continue
        jid = j.get('job')
        if j.get('kind') != 'confirmation' or jid != f'a05a-{j.get("cutoff")}-{j.get("composition")}-confirm':
            e.append(f'{jid}: kind/id malformed')
        deps = [f'a05a-{j.get("cutoff")}-{j.get("composition")}-{a}' for a in ARMS]
        if j.get('dependsOn') != deps:
            e.append(f'{jid}: dependsOn ≠ its three arms')
        for d in j.get('dependsOn') or []:
            if d not in ids:
                e.append(f'{jid}: missing job {d}')
        cs = j.get('confirmationSeeds')
        if not isinstance(cs, list) or len(cs) != 3:
            e.append(f'{jid}: three confirmation seeds')
        else:
            for k, h in enumerate(cs):
                if h != seed_hex(j.get('cutoff'), j.get('composition'), 'confirm', k + 1):
                    e.append(f'{jid}: confirmation seed {k + 1} differs from its derivation')
        r = j.get('requested')
        if not isinstance(r, dict) or any(not isinstance(v, int) or isinstance(v, bool) or v < 0 for v in r.values()):
            e.append(f'{jid}: requested lines malformed')
        elif j.get('plannedBound') != sum(r.values()):
            e.append(f'{jid}: plannedBound {j.get("plannedBound")} ≠ Σ requested {sum(r.values())}')
        elif r.get('gate') != GATE or r.get('confirmation') != 10 * PER_CONFIRMED:
            e.append(f'{jid}: confirmation/gate lines differ from the frozen schedule')
        pc = CUTOFFS[CUTOFFS.index(j['cutoff']) - 1] if j.get('cutoff') in CUTOFFS[1:] else None
        if j.get('carriesForwardSliceOf') != pc and not (pc is None and j.get('carriesForwardSliceOf') is None):
            e.append(f'{jid}: carriesForwardSliceOf {j.get("carriesForwardSliceOf")!r} ≠ {pc!r}')
    by = {}
    for b in comps.values():
        by[len(b)] = by.get(len(b), 0) + 1
    for k, n in SIZES.items():
        if by.get(k, 0) != n:
            e.append(f'size {k}: {by.get(k, 0)} compositions, {n} frozen')
    if len(comps) != 60:
        e.append(f'{len(comps)} compositions, 60 frozen')
    for c in comps:
        for cut in CUTOFFS:
            for a in ARMS + ('confirm',):
                if f'a05a-{cut}-{c}-{a}' not in ids:
                    e.append(f'missing job a05a-{cut}-{c}-{a}')
    return e + pin_problems(S, C, comps)


def _pinned_json(path, want):
    try:
        with open(path, 'rb') as f:
            raw = f.read()
    except OSError as x:
        return None, f'{os.path.relpath(path, REPO)} unreadable ({x})'
    if sha(raw) != want:
        return None, f'{os.path.relpath(path, REPO)} is not the pinned {want[:12]}…'
    return json.loads(raw), None


def pin_problems(S, C, comps):
    """The matrix against INDEPENDENT pins (review 2: structure alone accepted a missing or changed door pin, a zeroed
    forward or causal line and a duplicated membership): the SD05 freeze (membership and book order), SD03's door pins
    (every search job's per-book byte prefix) and the line items derived from the frozen schedule (§7.2: slice rows and
    the next-slice neighbourhood exactly when a previous fold exists; size + 1 concentration reruns)."""
    e = []
    fz, err = _pinned_json(SD05_FREEZE_FILE, SD05_FREEZE_SHA256)
    if err:
        return [err]
    dp, err = _pinned_json(DOOR_PINS_FILE, DOOR_PINS_SHA256)
    if err:
        return [err]
    frozen = {x['id']: list(x['bookOrder']) for x in fz.get('freeze', [])}
    if len(frozen) != 60:
        e.append(f'the SD05 freeze lists {len(frozen)} compositions, 60 pinned')
    for c, b in comps.items():
        if frozen.get(c) != b:
            e.append(f'{c}: books {b} ≠ the SD05 freeze {frozen.get(c)}')
    seen = {}
    for c, b in comps.items():
        k = tuple(sorted(b))
        if k in seen:
            e.append(f'{c}: the same membership as {seen[k]} (duplicate composition)')
        seen[k] = c
    keys = ('bytes', 'sha256', 'lastRowUtc', 'sessions')
    for j in S:
        if not isinstance(j, dict):
            continue
        pins = j.get('doorPins')
        if not isinstance(pins, dict) or sorted(pins) != sorted(j.get('books') or []):
            e.append(f'{j.get("job")}: door pins missing or not one per book')
            continue
        for s, p in pins.items():
            ref = ((dp.get('symbols') or {}).get(s) or {}).get('doors', {}).get(j.get('door'))
            if not isinstance(ref, dict) or not isinstance(p, dict) or {k: p.get(k) for k in keys} != \
                    {k: ref.get(k) for k in keys} or set(p) != set(keys):
                e.append(f'{j.get("job")}: door pin {s}@{j.get("door")} differs from DOOR_PINS.json')
    for j in C:
        if not isinstance(j, dict) or not isinstance(j.get('requested'), dict):
            continue
        r, carry = j['requested'], j.get('carriesForwardSliceOf') is not None
        want = {'confirmation': 10 * PER_CONFIRMED, 'previousFoldSliceRows': 8 if carry else 0,
                'previousFoldNextSliceNbhd': 256 if carry else 0, 'concentrationReruns': (j.get('size') or 0) + 1,
                'gate': GATE}
        if r != want:
            e.append(f'{j.get("job")}: requested lines {r} ≠ the derived {want}')
    return e


def load_matrix(path):
    """The validated matrix in causal order (per cutoff: search jobs, then confirmation jobs). Raises Refusal(5)."""
    try:
        with open(path, 'rb') as f:
            raw = f.read()
        m = json.loads(raw)
    except (OSError, ValueError) as x:
        raise Refusal(EXIT['integrity'], f'job matrix unreadable: {x}')
    probs = validate_matrix(m)
    if probs:
        raise Refusal(EXIT['integrity'], f'job matrix refused ({len(probs)}): ' + '; '.join(probs[:10]))
    order = []
    for c in CUTOFFS:
        order += [j for j in m['search'] if j['cutoff'] == c] + [j for j in m['confirmation'] if j['cutoff'] == c]
    return order, sha(raw)


def parse_scope(s):
    """'C19:SD05-01,SD05-12;C21:*' → {cutoff: [compositions] or '*'}; 'all' = every job."""
    if s in (None, '', 'all'):
        return {c: '*' for c in CUTOFFS}
    out = {}
    for part in s.split(';'):
        c, _, comps = part.partition(':')
        if c not in CUTOFFS or not comps:
            raise Refusal(EXIT['usage'], f'scope part {part!r}: <cutoff>:<comp,…|*>')
        out[c] = '*' if comps == '*' else sorted(comps.split(','))
    return out


def fixture_default_schedule():
    """Fixture tooling only (an approval with `fixture: true` that names no schedule): MSD1_A05A_FIXTURE_SCHEDULE or
    mini. An official approval always names its schedule (check_approval)."""
    s = os.environ.get('MSD1_A05A_FIXTURE_SCHEDULE') or 'mini'
    if s not in SCHEDULES:
        raise Refusal(EXIT['usage'], f'MSD1_A05A_FIXTURE_SCHEDULE must be one of {sorted(SCHEDULES)} (got {s!r})')
    return s


def schedule_of(ap):
    """The schedule an approval binds (explicit `schedule`; a fixture approval may leave it to the fixture default)."""
    s = ap.get('schedule')
    if s is None:
        if ap.get('fixture') is True:
            return fixture_default_schedule()
        raise Refusal(EXIT['integrity'], 'approval refused: a non-fixture approval must name its schedule (full|mini)')
    if s not in SCHEDULES:
        raise Refusal(EXIT['integrity'], f'approval refused: unknown schedule {s!r}')
    return s


def is_cpu(job):
    """A CPU-reference job (variant cpuref): no GPU gate, no GPU-job seconds; its wall time is tracked separately."""
    return job.get('variant') == 'cpuref'


def gate_of(job):
    return 0 if is_cpu(job) else GATE


def scheduled(j, schedule, namespace=None, variant=None):
    """One plan job: the matrix job bound to a schedule (MINI: the same line items at the miniature sizes, so the
    reservation is the MINI bound, never the full one) and, for the engineering acceptance, renamed into its namespace."""
    x = copy.deepcopy(j)
    x['schedule'] = schedule
    if variant:
        x['variant'] = variant
    if schedule != 'full':
        S = SCHEDULES[schedule]
        if x['kind'] == 'search':
            x['requested'] = {'search': S['core'], 'selection': S['selection'], 'gate': GATE}
        else:
            carry = x.get('carriesForwardSliceOf') is not None
            x['requested'] = {'confirmation': S['pooledK'] * S['perConfirmed'],
                              'previousFoldSliceRows': S['sliceRows'] if carry else 0,
                              'previousFoldNextSliceNbhd': S['nbhd'] if carry else 0,
                              'concentrationReruns': x['size'] + 1, 'gate': GATE}
        x['plannedBound'] = sum(x['requested'].values())
    if variant == 'cpuref':
        x['requested'] = dict(x['requested'], gate=0)  # no GPU session, no gate checks
        x['plannedBound'] = sum(x['requested'].values())
    if namespace or variant:
        ren = lambda s: s.replace('a05a-', 'a05a-' + NAMESPACES[namespace], 1) + VARIANTS[variant]  # noqa: E731
        x['job'] = ren(x['job'])
        if 'dependsOn' in x:
            x['dependsOn'] = [ren(d) for d in x['dependsOn']]
        x['matrixJob'] = j['job']
    return x


def plan_of(matrix_path, scope, schedule=None, namespace=None, variant=None, subset=None, items=None):
    """schedule None = the fixture default (fixture tooling and tests only; `run` passes the approval's). subset: an
    explicit subset of matrix job ids (the engineering acceptance's subjects; a confirmation needs its three arms);
    items: {matrix job id: acceptance item} (byItem caps and the accounting report)."""
    schedule = fixture_default_schedule() if schedule is None else schedule
    if schedule not in SCHEDULES or namespace not in NAMESPACES or variant not in VARIANTS:
        raise Refusal(EXIT['usage'], f'plan: schedule {schedule!r} / namespace {namespace!r} / variant {variant!r}')
    if namespace == 'ea' and schedule != 'mini':
        raise Refusal(EXIT['usage'], 'the engineering acceptance namespace runs the MINI schedule only')
    jobs, msha = load_matrix(matrix_path)
    sc = parse_scope(scope) if isinstance(scope, (str, type(None))) else scope
    keep = [j for j in jobs if j['cutoff'] in sc and (sc[j['cutoff']] == '*' or j['composition'] in sc[j['cutoff']])]
    have = {j['composition'] for j in jobs}
    for c, comps in sc.items():
        if comps != '*' and not set(comps) <= have:
            raise Refusal(EXIT['usage'], f'scope names unknown compositions {sorted(set(comps) - have)}')
    # a confirmation's dependencies and the previous fold's cutoff must be inside the plan
    for c in sc:
        i = CUTOFFS.index(c)
        if i and CUTOFFS[i - 1] not in sc:
            raise Refusal(EXIT['usage'], f'scope {c} without {CUTOFFS[i - 1]}: the cutoffs run in causal order')
    if subset is not None:
        want = set(subset)
        if not want <= {j['job'] for j in keep}:
            raise Refusal(EXIT['usage'], f'plan jobs outside the scope: {sorted(want - {j["job"] for j in keep})}')
        keep = [j for j in keep if j['job'] in want]
        for j in keep:
            if j['kind'] == 'confirmation' and not set(j['dependsOn']) <= want:
                raise Refusal(EXIT['usage'], f'{j["job"]} needs its three arms in the plan')
    keep = [scheduled(j, schedule, namespace, variant) for j in keep]
    for j in keep:
        if items and j.get('matrixJob', j['job']) in items:
            j['item'] = items[j.get('matrixJob', j['job'])]
    key = {'matrixSha256': msha, 'scope': sc}
    if schedule != 'full':
        key['schedule'] = schedule
    if namespace or variant:
        key.update(namespace=namespace, variant=variant)
    if subset is not None:
        key['jobs'] = sorted(subset)
    if items:
        key['items'] = dict(sorted(items.items()))
    plan_sha = sha(canon(key))
    return {'jobs': keep, 'matrixSha256': msha, 'scope': sc, 'planSha256': plan_sha, 'schedule': schedule,
            'namespace': namespace, 'variant': variant, 'subset': None if subset is None else sorted(subset),
            'items': items or None, 'matrixPath': os.path.abspath(matrix_path),
            'position': {j['job']: k for k, j in enumerate(keep)}}


def plan_for_approval(plan, ap):
    """The plan an approval binds (verification re-derives it, so a caller's plan of another schedule never passes)."""
    s, ns, v, js, it = schedule_of(ap), ap.get('namespace'), ap.get('variant'), ap.get('jobs'), ap.get('items')
    if (plan.get('schedule'), plan.get('namespace'), plan.get('variant'), plan.get('subset'), plan.get('items')) == \
            (s, ns, v, None if js is None else sorted(js), it or None):
        return plan
    return plan_of(plan.get('matrixPath') or MATRIX_FILE, plan['scope'], s, ns, v, js, it)


def reservation_of(job, approval):
    """Both units of one try's reservation: the job's planned bound under its schedule (+ the §5 arm-leader supplement
    bound, three confirmations at the schedule's per-centre cost, unless disabled) and the approved per-job GPU-second
    maximum."""
    S = SCHEDULES[job.get('schedule', 'full')]
    sup = 3 * S['perConfirmed'] if job['kind'] == 'confirmation' and approval.get('supplement', True) else 0
    return {'requestedEvaluations': job['plannedBound'] + sup,
            'gpuJobSeconds': 0 if is_cpu(job) else int(approval['perJobGpuSeconds'][job['kind']])}


def wall_limit_of(job, approval):
    """The live deadline's base: the per-job wall limit of a CPU job (perJobWallSeconds), else its GPU-second limit."""
    if is_cpu(job):
        return int(approval['perJobWallSeconds'][job['kind']])
    return int(approval['perJobGpuSeconds'][job['kind']])


# ---------------------------------------------------------------------------------------------------- approval

def read_approval(path):
    if not path or not os.path.exists(path):
        raise Refusal(EXIT['integrity'], 'no owner approval: the allowance is 0 requested evaluations / 0 GPU-job '
                                         'seconds; nothing runs')
    try:
        with open(path, 'rb') as f:
            return json.loads(f.read())
    except (OSError, ValueError) as x:
        raise Refusal(EXIT['integrity'], f'approval unreadable: {x}')


def check_approval(path, backend, plan, results):
    if not path or not os.path.exists(path):
        raise Refusal(EXIT['integrity'], 'no owner approval: the allowance is 0 requested evaluations / 0 GPU-job '
                                         'seconds; nothing runs')
    try:
        with open(path, 'rb') as f:
            ap = json.loads(f.read())
    except (OSError, ValueError) as x:
        raise Refusal(EXIT['integrity'], f'approval unreadable: {x}')
    p = []
    if ap.get('schema') != APPROVAL_SCHEMA:
        p.append(f'schema must be {APPROVAL_SCHEMA}')
    lim = ap.get('limits') or {}
    for k in UNITS:
        v = lim.get(k)
        if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
            p.append(f'limits.{k} must be an explicit positive integer (both units are required)')
    pj = ap.get('perJobGpuSeconds') or {}
    for k in ('search', 'confirmation'):
        v = pj.get(k)
        if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
            p.append(f'perJobGpuSeconds.{k} must be a positive integer')
    if backend == 'cpu-reference' and ap.get('variant') != 'cpuref':
        p.append('the cpu-reference backend runs only a CPU-reference plan (variant cpuref)')
    if ap.get('scope') != plan['scope']:
        p.append(f'the plan scope {plan["scope"]} is not the approved scope {ap.get("scope")}')
    try:
        if schedule_of(ap) != plan.get('schedule'):
            p.append(f'the plan schedule {plan.get("schedule")} is not the approved {schedule_of(ap)}')
    except Refusal as x:
        p.append(str(x))
    if (ap.get('namespace'), ap.get('variant')) != (plan.get('namespace'), plan.get('variant')) or \
            (None if ap.get('jobs') is None else sorted(ap['jobs'])) != plan.get('subset') or \
            (ap.get('items') or None) != plan.get('items'):
        p.append('the plan namespace/variant/jobs/items are not the approved ones')
    if ap.get('variant') == 'cpuref':
        pw = ap.get('perJobWallSeconds') or {}
        if any(not isinstance(pw.get(k), int) or isinstance(pw.get(k), bool) or pw.get(k) <= 0
               for k in ('search', 'confirmation')):
            p.append('a CPU-reference plan needs perJobWallSeconds.search/confirmation (positive integers)')
        if backend == 'official':
            p.append('a CPU-reference plan never runs on the official GPU backend')
    if ap.get('schedule') == 'mini' and ap.get('fixture') is not True and ap.get('dispatchScope') != 'acceptance':
        p.append('the MINI schedule runs on a real backend only under the engineering acceptance (dispatchScope)')
    caps = ap.get('caps', {})
    if not isinstance(caps, dict) or set(caps) - {'jobs', 'elapsedSeconds', 'byKind', 'byItem', 'byBackend',
                                                  'maxTriesPerJob', 'retries'}:
        p.append('caps: only jobs, elapsedSeconds, byKind, byItem, byBackend, maxTriesPerJob, retries')
    elif set(caps.get('byBackend') or {}) - {'gpu', 'cpu'}:
        p.append('caps.byBackend: only gpu and cpu')
    else:
        for k in ('jobs', 'elapsedSeconds', 'maxTriesPerJob'):
            if k in caps and (not isinstance(caps[k], int) or isinstance(caps[k], bool) or caps[k] <= 0):
                p.append(f'caps.{k} must be a positive integer')
        if 'retries' in caps and (not isinstance(caps['retries'], int) or isinstance(caps['retries'], bool)
                                  or caps['retries'] < 0):
            p.append('caps.retries must be a non-negative integer')
        for g in ('byKind', 'byItem', 'byBackend'):
            for name, lim_g in (caps.get(g) or {}).items():
                if not isinstance(lim_g, dict) or not lim_g or any(
                        u not in UNITS or not isinstance(v, int) or isinstance(v, bool) or v <= 0
                        for u, v in lim_g.items()):
                    p.append(f'caps.{g}.{name}: positive integer limits per unit')
    pt = ap.get('plannedTries')
    if pt is not None and (not isinstance(pt, dict) or any(
            not isinstance(v, int) or isinstance(v, bool) or v < 1 for v in pt.values())):
        p.append('plannedTries: {job: positive integer} (the planned attempts of an interrupted control)')
    elif pt and set(pt) - {j['job'] for j in plan['jobs']} - set(ap.get('retryPool') or []):
        p.append('plannedTries names a job outside the plan and its retryPool')
    rp = ap.get('retryPool')
    if rp is not None and (not isinstance(rp, list) or not all(isinstance(x, str) and LABEL_RE.match(x + '-a1-t1')
                                                               for x in rp)):
        p.append('retryPool: a list of job ids (the package whose neutral retries caps.retries counts)')
    elif rp is not None and 'retries' not in caps:
        p.append('retryPool needs caps.retries')
    if ap.get('matrixSha256') != plan['matrixSha256']:
        p.append('the approval names another job matrix')
    fixture = ap.get('fixture') is True
    if backend in ('synthetic', 'ts-fixture'):
        if not fixture:
            p.append(f'the {backend} backend accepts only a fixture approval (fixture counters stay separate)')
        res = os.path.realpath(results)
        if backend == 'synthetic' and (res == REPO or res.startswith(REPO + os.sep)):
            p.append('the synthetic backend never writes inside the repository (disposable roots only)')
    elif backend in ('official', 'cpu-reference'):
        if fixture:
            p.append(f'a fixture approval never authorizes the {backend} backend')
        d = ap.get('decision') or {}
        if not d.get('path') or not os.path.exists(d['path']) or sha_file(d['path']) != d.get('sha256'):
            p.append('the official backend needs the owner decision record {path, sha256} (missing or changed)')
        if os.environ.get('MSD1_A05A_DISPATCH') != 'enabled':
            p.append(f'{backend} dispatch is disabled by default (MSD1_A05A_DISPATCH)')
    else:
        p.append(f'unknown backend {backend!r}')
    if not p:
        tot = {u: sum(reservation_of(j, ap)[u] for j in plan['jobs']) for u in UNITS}
        for u in UNITS:
            if tot[u] > lim[u]:
                p.append(f'the planned {u} {tot[u]:,} exceeds the approved {lim[u]:,} (no silent reduction)')
    if p:
        raise Refusal(EXIT['integrity'], 'approval refused: ' + '; '.join(p))
    return ap


# ------------------------------------------------------------------------------------------------------ ledgers

def _budget_mod():
    sys.path.insert(0, os.path.join(REPO, 'tools', 'campaign'))
    from campaignops import budget as B  # noqa: E402
    return B


class CampaignLedger:
    """Production: reservations through the campaign tool's budget CLI (MT_TOOL); entries read from its ledger."""

    def __init__(self):
        self.tool, self.cid, self.stage = os.environ.get('MT_TOOL'), os.environ.get('MT_CAMPAIGN_ID'), \
            os.environ.get('MT_STAGE')
        self.py = os.environ.get('MT_PYTHON') or sys.executable
        self.attempt = int(os.environ.get('MT_ATTEMPT', '1'))
        if not (self.tool and self.cid and self.stage):
            raise Refusal(EXIT['integrity'], 'no campaign context (MT_TOOL, MT_CAMPAIGN_ID, MT_STAGE): the runner '
                                             'only runs as a supervised campaign stage')

    def _cli(self, *args):
        return subprocess.run([self.py, '-I', '-B', self.tool, 'budget'] + [str(x) for x in args],
                              capture_output=True, text=True, timeout=120)

    def reserve(self, label, amounts):
        cp = self._cli('reserve', self.cid, '--job', label, *sum((['--amount', f'{k}={v}'] for k, v in
                                                                 sorted(amounts.items())), []),
                       '--stage', self.stage, '--attempt', self.attempt)
        if cp.returncode == 3:
            raise Refusal(EXIT['stop'], f'budget refused before {label}: {cp.stderr.strip()[-300:]}')
        if cp.returncode != 0:
            raise Refusal(EXIT['accounting'], f'budget reserve error ({cp.returncode}): {cp.stderr.strip()[-300:]}')
        return cp.stdout.strip().splitlines()[-1]

    def settle(self, rid, outcome, usage):
        amt = [] if usage is None else sum((['--amount', f'{k}={v}'] for k, v in sorted(usage.items())), [])
        cp = self._cli('settle', self.cid, '--reservation', rid, '--outcome', outcome, *amt)
        if cp.returncode != 0:
            raise Refusal(EXIT['accounting'], f'settlement of {rid} failed ({cp.returncode}): '
                                              f'{cp.stderr.strip()[-300:]}')

    def entries(self):
        B = _budget_mod()
        root = os.environ.get('MT_CAMPAIGN_ROOT') or os.path.dirname(os.environ['MT_CAMPAIGN_DIR'])
        return B.Budget.for_campaign(os.path.join(root, self.cid)).entries()


class CampaignLedgerView:
    """Read-only view of a campaign's budget ledger for `verify` and `analyze` run OUTSIDE a stage (the supervisor's
    checkpoint verifier, an operator's check): the campaign id is named explicitly (--campaign-id), the root comes
    from MT_CAMPAIGN_ROOT. It never reserves or settles."""

    def __init__(self, cid):
        self.root, self.cid = os.environ.get('MT_CAMPAIGN_ROOT'), cid
        if not self.root:
            raise Refusal(EXIT['integrity'], f'--campaign-id {cid}: MT_CAMPAIGN_ROOT is not set')

    def reserve(self, label, amounts):
        raise Refusal(EXIT['integrity'], 'a read-only ledger view never reserves')

    def settle(self, rid, outcome, usage):
        raise Refusal(EXIT['integrity'], 'a read-only ledger view never settles')

    def entries(self):
        return _budget_mod().Budget.for_campaign(os.path.join(self.root, self.cid)).entries()


class DirectLedger:
    """Fixtures: the campaign tool's own Budget class on a disposable ledger directory (A05A_TEST_LEDGER=<dir>)."""

    def __init__(self, cdir, caps=None):
        B = _budget_mod()
        self.B = B
        self.b = B.Budget(cdir, caps or {'requestedEvaluations': 10 ** 9, 'gpuJobSeconds': 10 ** 7},
                          counters={'requestedEvaluations': 'integer', 'gpuJobSeconds': 'integer'}, witness='legacy')
        self.attempt = int(os.environ.get('MT_ATTEMPT', '1'))

    def reserve(self, label, amounts):
        try:
            rid, _ = self.b.reserve(label, amounts, owner={'stage': 'fixture', 'attempt': self.attempt,
                                                           'pid': os.getpid()})
        except self.B.BudgetRefused as x:
            raise Refusal(EXIT['stop'], f'budget refused before {label}: {x.reason}')
        return rid

    def settle(self, rid, outcome, usage):
        self.b.settle(rid, usage, outcome)

    def entries(self):
        return self.b.entries()


def ledger_view(entries):
    """reservations {rid: entry}, closes {rid: [entries]} — every close kind (settle, reconcile)."""
    res, closes = {}, {}
    for e in entries:
        if e.get('kind') == 'reserve':
            res[e['id']] = e
        elif e.get('kind') in ('settle', 'reconcile'):
            closes.setdefault(e['id'], []).append(e)
    return res, closes


def success_outcome(result_sha, inputs_sha):
    return f'complete;result={result_sha};inputs={inputs_sha}'


def parse_success(outcome):
    m = re.fullmatch(r'complete;result=([0-9a-f]{64});inputs=([0-9a-f]{64})', str(outcome or ''))
    return (m.group(1), m.group(2)) if m else None


def int_amounts(x):
    return isinstance(x, dict) and set(x) == set(UNITS) and all(
        isinstance(v, int) and not isinstance(v, bool) and v >= 0 for v in x.values())


# ------------------------------------------------------------------------------------------------------ journal

class Journal:
    """Hash-chained, append-only receipt journal (one fsynced write per entry)."""

    def __init__(self, path):
        self.path = path

    def read(self):
        if not os.path.exists(self.path):
            return []
        with open(self.path, 'rb') as f:
            raw = f.read()
        if raw and not raw.endswith(b'\n'):
            raise Refusal(EXIT['integrity'], f'{self.path}: a torn final entry (no newline): blocked for review')
        out, prev = [], '0' * 64
        for n, line in enumerate(raw.decode().splitlines()):
            try:
                e = json.loads(line)
            except ValueError:
                raise Refusal(EXIT['integrity'], f'{self.path}: entry {n} unreadable: blocked for review')
            body = {k: v for k, v in e.items() if k != 'sha'}
            if e.get('n') != n or e.get('prev') != prev or sha(canon(body)) != e.get('sha'):
                raise Refusal(EXIT['integrity'], f'{self.path}: the hash chain breaks at entry {n}: blocked for review')
            out.append(e)
            prev = e['sha']
        return out

    def append(self, entries, kind, **body):
        prev = entries[-1]['sha'] if entries else '0' * 64
        if 'try_' in body:  # `try` is a Python keyword
            body['try'] = body.pop('try_')
        e = dict(body, schema=JOURNAL_SCHEMA, n=len(entries), prev=prev, kind=kind, at=now())
        e['sha'] = sha(canon(e))
        fd = os.open(self.path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
        try:
            os.write(fd, (json.dumps(e, sort_keys=True, ensure_ascii=False) + '\n').encode())
            os.fsync(fd)
        finally:
            os.close(fd)
        entries.append(e)
        return e


# ------------------------------------------------------------------------------------------------------ records

class Records:
    def __init__(self, results):
        self.root = os.path.abspath(results)
        self.ck = os.path.join(self.root, 'runner-checkpoint.json')
        self.seals = os.path.join(self.root, 'seals.jsonl')
        self.journal = Journal(os.path.join(self.root, 'journal.jsonl'))

    def pointer(self, plan_sha, write):
        """The campaign-side record of this runner's checkpoint (MT_CHECKPOINT_DIR/runner-checkpoint.ref.json; ported
        from runner v1, found missing by e2e_v2.py t2): it names the results root and the plan, so the campaign tool
        knows a checkpoint exists and runs `verify` before any continuation (an empty checkpoint directory after
        reported progress fails closed). Written once, after the first verified recovery; a pointer naming another
        root or plan is an integrity failure."""
        d = os.environ.get('MT_CHECKPOINT_DIR')
        if not d:
            return
        p = os.path.join(d, 'runner-checkpoint.ref.json')
        want = {'schema': 'msd1-a05a-runner-checkpoint-ref/2', 'results': self.root, 'checkpoint': self.ck,
                'journal': self.journal.path, 'planSha256': plan_sha}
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

    def job_dir(self, job):
        return os.path.join(self.root, job['cutoff'], 'jobs', job['job'])

    def try_dir(self, job, attempt, t):
        return os.path.join(self.job_dir(job), f'try-{t:02d}-a{attempt}')

    def selection_path(self, c):
        return os.path.join(self.root, c, 'selection.json')

    def complete(self, job):
        p = os.path.join(self.job_dir(job), 'complete.json')
        if not os.path.exists(p):
            return None
        try:
            with open(p) as f:
                return json.load(f)
        except ValueError:
            return {'__unreadable__': True}

    def result(self, job):
        with open(os.path.join(self.job_dir(job), 'result.json')) as f:
            return json.load(f)

    def seal_list(self):
        if not os.path.exists(self.seals):
            return []
        with open(self.seals) as f:
            return [json.loads(x) for x in f if x.strip()]

    def load_checkpoint(self, plan_sha):
        if not os.path.exists(self.ck):
            return None
        try:
            with open(self.ck) as f:
                d = json.load(f)
            body = {k: v for k, v in d.items() if k != 'selfSha256'}
            if sha(canon(body)) != d.get('selfSha256') or d.get('schema') != CK_SCHEMA:
                raise ValueError('self hash or schema mismatch')
        except (OSError, ValueError) as x:
            raise Refusal(EXIT['integrity'], f'corrupt runner checkpoint ({x}): never resumed; fail closed')
        if d.get('planSha256') != plan_sha:
            raise Refusal(EXIT['integrity'], 'the checkpoint belongs to another plan: never resumed')
        return d

    def save_checkpoint(self, plan_sha, done, sealed, entries):
        body = {'schema': CK_SCHEMA, 'planSha256': plan_sha, 'done': done, 'sealed': sealed,
                'journal': {'entries': len(entries), 'head': entries[-1]['sha'] if entries else '0' * 64}}
        write_atomic(self.ck, canon(dict(body, selfSha256=sha(canon(body)))))


# ------------------------------------------------------------------------------------------------- the journal

def tries_of(entries):
    """{label: {'job','attempt','try', 'intent', 'reserve', 'result', 'settle', 'complete', 'void'}}"""
    t = {}
    for e in entries:
        lab = e.get('label')
        if not lab:
            continue
        x = t.setdefault(lab, {'job': e.get('job'), 'attempt': e.get('attempt'), 'try': e.get('try')})
        x[e['kind']] = e
    return t


def done_of(entries):
    return [e['job'] for e in entries if e['kind'] == 'complete']


def sealed_of(entries):
    return {e['cutoff']: e['sha256'] for e in entries if e['kind'] == 'seal'}


# ------------------------------------------------------------------------------------------------- verification

def verify_all(rec, plan, entries, ledger_entries, phase, expect_done=None, approval=None):
    """Every accounting and integrity rule of brief §3.1, in both directions. Returns problems (empty = consistent).
    phase: 'pre-recovery' (before recovery: the in-flight states recovery resolves are allowed — after the
    checkpointed journal prefix only: one intent whose ledger reservation was made, a successful settlement of a
    journaled result, a complete cutoff whose seal line was written) | 'resume' (after recovery, before each cutoff,
    before dispatch: none of those) | 'final'."""
    P = []
    pre = phase == 'pre-recovery'
    if approval is not None:
        plan = plan_for_approval(plan, approval)
    jobs, pos = plan['jobs'], plan['position']
    by_id = {j['job']: j for j in jobs}
    ck = rec.load_checkpoint(plan['planSha256'])
    ck_n = ck['journal']['entries'] if ck else 0
    if ck is not None:
        n, head = ck['journal']['entries'], ck['journal']['head']
        if len(entries) < n or (n and entries[n - 1]['sha'] != head) or (not n and head != '0' * 64):
            P.append(f'the journal ({len(entries)} entries) does not contain the checkpointed prefix ({n}, '
                     f'{head[:12]}): lost tail or rewrite')
        elif ck['done'] != done_of(entries[:n]) or ck['sealed'] != sealed_of(entries[:n]):
            P.append('the checkpoint summary differs from its journal prefix')
        if phase == 'final' and len(entries) != n:
            P.append(f'final: {len(entries) - n} journal entries after the last checkpoint')
    elif entries and phase == 'final':
        P.append('final: no checkpoint')
    done = done_of(entries)
    if done != [j['job'] for j in jobs[:len(done)]]:
        P.append('the completed jobs are not a contiguous prefix of the plan order')
    if len(set(done)) != len(done):
        P.append('a job completed twice in the journal')
    # the campaign's recorded high-water mark (MT_CHECKPOINT_EXPECT_DONE): fewer checkpointed jobs is a lost tail; a
    # fresh start (no checkpoint yet) is consistent only with a recorded 0 (e2e_v2 t1 attempt 2 found the off-by-zero)
    if expect_done is not None and (0 if ck is None else len(ck['done'])) < expect_done:
        P.append(f'{0 if ck is None else len(ck["done"])} jobs checkpointed < the campaign\'s recorded {expect_done}: '
                 'a lost checkpoint tail is never resumed')
    T = tries_of(entries)
    res, closes = ledger_view(ledger_entries)
    rid_label = {r: e['job'] for r, e in res.items()}
    j_rids = {}
    for lab, x in T.items():
        m = LABEL_RE.match(lab)
        if not m or m.group(1) != x['job'] or int(m.group(2)) != x['attempt'] or int(m.group(3)) != x['try'] \
                or x['job'] not in by_id:
            P.append(f'journal try {lab}: label, job, attempt or try malformed or outside the plan')
            continue
        r = x.get('reserve')
        if r:
            rid = r['reservation']
            if rid in j_rids:
                P.append(f'reservation {rid} claimed by two tries ({j_rids[rid]}, {lab})')
            j_rids[rid] = lab
            le = res.get(rid)
            if le is None:
                P.append(f'{lab}: reservation {rid} absent from the campaign ledger')
            elif le['job'] != lab or le.get('amounts') != r['reserved']:
                P.append(f'{lab}: the ledger reservation {rid} names {le["job"]} / {le.get("amounts")}, the journal '
                         f'{lab} / {r["reserved"]}')
            cl = closes.get(rid, [])
            if len(cl) > 1:
                P.append(f'{lab}: reservation {rid} closed {len(cl)} times')
            if not cl and (phase == 'final' or 'settle' in x):
                P.append(f'{lab}: reservation {rid} has no closing entry in the campaign ledger')
            if cl and 'settle' not in x and phase == 'final':
                P.append(f'{lab}: the ledger closed {rid} but the journal has no settlement')
            for c in cl:
                ok = parse_success(c.get('outcome'))
                if c.get('kind') != 'settle' and ok:
                    P.append(f'{lab}: a reconcile entry carries a success outcome')
                if not ok and c.get('charged') != r['reserved'] and not _covers(c.get('charged'), r['reserved']):
                    P.append(f'{lab}: the non-successful close of {rid} is not charged in full ({c.get("charged")} < '
                             f'{r["reserved"]}): no free retries')
        elif 'result' in x or 'settle' in x or 'complete' in x:
            P.append(f'{lab}: results or settlements without a journaled reservation')
        elif 'intent' in x and 'void' not in x and phase == 'final':
            P.append(f'{lab}: an unresolved intent')
    # the ledger → journal direction: every reservation of this plan's labels is a journal try
    plan_jobs = set(by_id)
    in_flight = {lab for lab, x in T.items() if 'intent' in x and 'reserve' not in x and 'void' not in x
                 and x['intent']['n'] >= ck_n}
    for rid, le in res.items():
        m = LABEL_RE.match(str(le.get('job')))
        if m and m.group(1) in plan_jobs and rid not in j_rids:
            if pre and le['job'] in in_flight:
                continue  # recovery journals it (reservation made, crash before the journal line)
            P.append(f'orphan ledger reservation {rid} ({le["job"]}): not in the runner journal')
    # successful settlements: exactly one per completed job, bound to its completion
    succ = {}
    for rid, cl in closes.items():
        for c in cl:
            if parse_success(c.get('outcome')):
                m = LABEL_RE.match(str(c.get('job')))
                if not m:
                    continue
                succ.setdefault(m.group(1), []).append((rid, c))
    for jid, lst in succ.items():
        if jid not in plan_jobs:
            continue
        if jid not in done and not (pre and len(lst) == 1 and _in_flight_success(T, lst[0][0], ck_n)):
            P.append(f'{jid}: a successful settlement without a completion (orphan success)')
        if len(lst) > 1:
            P.append(f'{jid}: {len(lst)} successful settlements (orphan success)')
    cks = {}
    for jid in done:
        j = by_id.get(jid)
        if j is None:
            P.append(f'{jid}: completed but not in the plan')
            continue
        c = rec.complete(j)
        q = _check_completion(rec, plan, j, c, T, res, closes, succ.get(jid, []))
        P += q
        if c and not q:
            cks[jid] = c['resultSha256']
    # failed and abandoned tries: each has its own closed charge (checked above); a completed job's other tries are
    # never successful (checked through succ)
    # seals
    seals = {}
    for s in rec.seal_list():
        if s.get('cutoff') in seals:
            P.append(f'{s.get("cutoff")}: sealed twice in seals.jsonl')
        seals[s.get('cutoff')] = s
    jseal = sealed_of(entries)
    for c in CUTOFFS:
        cj = [j for j in jobs if j['cutoff'] == c]
        if not cj:
            continue
        complete_c = all(j['job'] in done for j in cj)
        if c in jseal:
            if not complete_c:
                P.append(f'{c}: sealed before all its jobs completed')
            p = rec.selection_path(c)
            s = seals.get(c)
            if not s or s.get('sha256') != jseal[c] or not os.path.exists(p) or sha_file(p) != jseal[c]:
                P.append(f'{c}: sealed selection record missing or changed (journal {jseal[c][:12]})')
            elif os.stat(p).st_mode & 0o777 != 0o444:
                P.append(f'{c}: sealed selection record is not read-only (0444)')
            elif all(j['job'] in cks for j in cj):
                want = canon(selection_for(rec, plan, c, approval))
                if sha(want) != jseal[c]:
                    P.append(f'{c}: the sealed selection is not the function of its completions (inputs differ)')
        elif seals.get(c):
            p = rec.selection_path(c)
            if not (pre and complete_c and os.path.exists(p) and sha_file(p) == seals[c].get('sha256')):
                P.append(f'{c}: seals.jsonl names a seal the journal does not')
        elif complete_c and phase == 'final':
            P.append(f'{c}: complete but never sealed')
    if phase == 'final':
        if len(done) != len(jobs):
            P.append(f'final: {len(done)} of {len(jobs)} jobs complete')
        for rid in j_rids:
            if not closes.get(rid):
                P.append(f'final: reservation {rid} still open')
    return P


def _covers(charged, reserved):
    return isinstance(charged, dict) and all(isinstance(charged.get(u), (int, float)) and charged[u] >= reserved[u]
                                             for u in UNITS)


def _in_flight_success(T, rid, ck_n):
    for x in T.values():
        if x.get('reserve', {}).get('reservation') == rid and 'complete' not in x and 'result' in x \
                and x['result']['n'] >= ck_n:
            return True
    return False


def _check_completion(rec, plan, j, c, T, res, closes, succ):
    jid = j['job']
    if not isinstance(c, dict) or c.get('__unreadable__'):
        return [f'{jid}: complete.json missing or unreadable']
    P = []
    if set(c) != set(COMPLETE_KEYS) or c.get('schema') != COMPLETE_SCHEMA:
        return [f'{jid}: complete.json schema incomplete or wrong (keys {sorted(c)[:6]}…)']
    for k in ('job', 'cutoff', 'kind', 'composition'):
        if c[k] != j[k]:
            P.append(f'{jid}: complete.json {k} {c[k]!r} ≠ the plan\'s {j[k]!r}')
    if c['planSha256'] != plan['planSha256'] or c['position'] != plan['position'][jid]:
        P.append(f'{jid}: complete.json plan or position differs')
    lab = f'{jid}-a{c["attempt"]}-t{c["try"]}'
    if c['label'] != lab:
        P.append(f'{jid}: label {c["label"]} ≠ {lab}')
    x = T.get(c['label'], {})
    r, s, cm, rs = x.get('reserve'), x.get('settle'), x.get('complete'), x.get('result')
    if not (r and s and cm and rs):
        return P + [f'{jid}: the journal does not hold the full receipt chain of {c["label"]}']
    if r['reservation'] != c['reservation'] or r['reserved'] != c['reserved']:
        P.append(f'{jid}: completion reservation {c["reservation"]} ≠ the journal\'s {r["reservation"]}')
    if not int_amounts(c['usage']) or any(c['usage'][u] > c['reserved'][u] for u in UNITS):
        P.append(f'{jid}: usage {c["usage"]} malformed or above its reservation')
    if rs['usage'] != c['usage'] or rs['resultSha256'] != c['resultSha256'] or rs['inputsSha256'] != c['inputsSha256']:
        P.append(f'{jid}: completion usage/result/inputs differ from the journaled result')
    if cm.get('completeSha256') != sha_file(os.path.join(rec.job_dir(j), 'complete.json')):
        P.append(f'{jid}: complete.json differs from the journaled completion')
    p = os.path.join(rec.job_dir(j), 'result.json')
    if not os.path.exists(p) or sha_file(p) != c['resultSha256']:
        P.append(f'{jid}: result.json does not match its completion')
    tp = os.path.join(rec.try_dir(j, c['attempt'], c['try']), 'job.json')
    if not os.path.exists(tp) or sha_file(tp) != c['inputsSha256']:
        P.append(f'{jid}: the try\'s job spec does not match the completion\'s inputs hash')
    le = res.get(c['reservation'])
    if not le or le['job'] != lab or le.get('amounts') != c['reserved']:
        P.append(f'{jid}: the ledger reservation {c["reservation"]} is not {lab} / {c["reserved"]}')
    cl = closes.get(c['reservation'], [])
    good = [e for e in cl if e.get('kind') == 'settle' and parse_success(e.get('outcome'))
            == (c['resultSha256'], c['inputsSha256']) and e.get('job') == lab]
    if len(good) != 1 or len(cl) != 1:
        P.append(f'{jid}: no single successful settlement of {c["reservation"]} bound to this result and inputs '
                 f'(closes: {[(e.get("kind"), str(e.get("outcome"))[:20]) for e in cl]})')
    elif {u: good[0].get('charged', {}).get(u) for u in UNITS} != c['usage']:
        P.append(f'{jid}: settled charge {good[0].get("charged")} ≠ usage {c["usage"]}')
    if [rid for rid, _ in succ] != [c['reservation']]:
        P.append(f'{jid}: successful settlements {[rid for rid, _ in succ]} ≠ its completion\'s reservation')
    return P


# ---------------------------------------------------------------------------------------- accounting and results

def conservative(reserved, reported):
    """The charge of a try whose usage cannot certify a result: per unit the larger of its reservation and any valid
    reported amount (review 2: never less than the reservation, never less than a valid report above it)."""
    rep = reported if isinstance(reported, dict) else {}
    return {u: max(reserved[u], rep[u]) if isinstance(rep.get(u), int) and not isinstance(rep.get(u), bool)
            and rep[u] >= 0 else reserved[u] for u in UNITS}


def usage_verdict(usage, amounts, cpu=False):
    """None (a usable report) or (outcome, exit, why). Order: missing → malformed → implausible → above the
    reservation (a VALID report above it is charged as reported, an incident, and the run stops). A CPU-reference job
    (cpu) submits ≥ 1 item, runs no gate and reports 0 GPU-job seconds."""
    if usage is None:
        return 'failed;usage-missing;uncertain', EXIT['accounting'], 'no usage report'
    if not int_amounts(usage):
        return 'failed;usage-invalid;uncertain', EXIT['accounting'], f'malformed or one-unit usage {usage!r}'
    if cpu and (usage['requestedEvaluations'] < 1 or usage['gpuJobSeconds'] != 0):
        return 'failed;usage-implausible;uncertain', EXIT['accounting'], \
            f'implausible CPU-reference usage {usage} (≥ 1 item, no gate, 0 GPU-job seconds)'
    if not cpu and (usage['requestedEvaluations'] < GATE + 1 or usage['gpuJobSeconds'] < 1):
        return 'failed;usage-implausible;uncertain', EXIT['accounting'], \
            f'implausible usage {usage} (every job submits ≥ 1 item and the {GATE} gate checks, and takes ≥ 1 s)'
    over = [u for u in UNITS if usage[u] > amounts[u]]
    if over:
        return 'failed;over-limit', EXIT['stop'], f'usage {usage} above the reservation {amounts} in {over}'
    return None


def submitted_of(r, kind):
    rq = r.get('requested') if kind == 'search' else (r.get('confirmation') or {}).get('requested')
    if isinstance(rq, dict) and all(isinstance(v, int) and not isinstance(v, bool) for v in rq.values()):
        return sum(rq.values())
    return None


def result_problems(path, job, usage, backend, detail_path=None, first_try=True):
    """Semantic checks of a child's result BEFORE it is journaled or settled as a success (review 2: a result naming
    another job, a zero usage and a 0-book confirmation were accepted). Returns problems (empty = acceptable)."""
    try:
        with open(path) as f:
            r = json.load(f)
    except (OSError, ValueError) as x:
        return [f'result unreadable ({x})']
    if not isinstance(r, dict):
        return ['the result is not an object']
    P = []
    kind = job['kind']
    if r.get('job') != job['job'] or r.get('kind') != kind:
        P.append(f'the result names job {r.get("job")!r} / kind {r.get("kind")!r}, not {job["job"]} / {kind}')
    if backend != 'synthetic':
        for k, want in (('schema', RESULT_SCHEMA[kind]), ('cutoff', job['cutoff']), ('composition', job['composition']),
                        ('schedule', SCHEDULES[job.get('schedule', 'full')]['version'])):
            if r.get(k) != want:
                P.append(f'result {k} {r.get(k)!r} ≠ {want!r}')
        # usage = THIS try's submitted items + its session's 29 gate checks (usage-detail.json); the result counts every
        # try of the job (exact continuation), so they are equal on a first try and this try's part never exceeds it
        sub = submitted_of(r, kind)
        try:
            with open(detail_path) as f:
                d = json.load(f)
        except (OSError, TypeError, ValueError):
            d = None
        g = gate_of(job)
        if not isinstance(d, dict) or d.get('job') != job['job'] or d.get('gate') != g or \
                not isinstance(d.get('submitted'), int) or d['submitted'] + g != usage['requestedEvaluations']:
            P.append(f'usage-detail.json missing or inconsistent with usage {usage} (submitted + {g} gate checks)')
        elif sub is None or d['submitted'] > sub or (first_try and d['submitted'] != sub):
            P.append(f'this try submitted {d["submitted"]}, the result records {sub} for the job'
                     + (' (a first try: they must be equal)' if first_try else ''))
    if kind == 'search':
        cs = r.get('centres')
        if not isinstance(cs, list) or not cs:
            P.append('a search result without ranked centres')
        elif any(not isinstance(c, dict) or c.get('arm') != job['arm'] or c.get('composition') != job['composition']
                 or not isinstance(c.get('id'), str) for c in cs):
            P.append('a ranked centre of another arm or composition, or without an id')
    else:
        ev = r.get('evidence')
        want = [c['id'] for c in job.get('confirmList', []) + job.get('supplementList', [])]
        if not isinstance(ev, dict) or sorted(ev) != sorted(want):
            P.append(f'evidence for {sorted(ev) if isinstance(ev, dict) else ev!r}, the spec confirms {sorted(want)}')
        else:
            for cid, e in ev.items():
                b, fb = (e or {}).get('books'), (e or {}).get('fundedBooks')
                if not isinstance(b, int) or isinstance(b, bool) or b != job['size']:
                    P.append(f'{cid}: evidence books {b!r} ≠ the planned size {job["size"]}')
                elif not isinstance(fb, int) or isinstance(fb, bool) or not 0 <= fb <= b:
                    P.append(f'{cid}: funded books {fb!r} outside 0…{b}')
                if not isinstance((e or {}).get('detailIdentity'), bool):
                    P.append(f'{cid}: evidence without a detailIdentity verdict')
    return P


def incident(rec, entries, kind, subject, detail, **kw):
    """An accounting or safety incident: results/incidents.jsonl (fsynced) and a journal entry (no try label, so it
    never joins a try's receipt chain)."""
    e = dict(kw, schema=INCIDENT_SCHEMA, kind=kind, subject=subject, detail=detail, at=now())
    with open(os.path.join(rec.root, 'incidents.jsonl'), 'a') as f:
        f.write(json.dumps(e, sort_keys=True) + '\n')
        f.flush()
        os.fsync(f.fileno())
    rec.journal.append(entries, 'incident', subject=subject, incident=kind, detail=detail, **kw)
    log(f'INCIDENT {kind} {subject}: {detail}')


def spent_of(plan, ledger_entries, jobs=None):
    """Cumulative consumption of this plan's labels in the ledger (every invocation): closed tries at their charge,
    open ones at their reservation. jobs: restrict to these job ids."""
    res, closes = ledger_view(ledger_entries)
    ids = set(jobs) if jobs is not None else {j['job'] for j in plan['jobs']}
    used, n = {u: 0 for u in UNITS}, 0
    for rid, le in res.items():
        m = LABEL_RE.match(str(le.get('job')))
        if not m or m.group(1) not in ids:
            continue
        n += 1
        cl = closes.get(rid)
        amt = (cl[0].get('charged') if cl else None) or le.get('amounts') or {}
        for u in UNITS:
            used[u] += int(amt.get(u, 0) or 0)
    return used, n


def planned_tries(ap, job_id):
    """The planned tries of a job (approval plannedTries; default 1): an EA-3 control interrupted on purpose plans 2."""
    return int((ap.get('plannedTries') or {}).get(job_id, 1))


def tries_by_job(ledger_entries):
    """Reservations per job id over the whole ledger (every plan and invocation sharing it)."""
    res, _ = ledger_view(ledger_entries)
    out = {}
    for le in res.values():
        m = LABEL_RE.match(str(le.get('job')))
        if m:
            out[m.group(1)] = out.get(m.group(1), 0) + 1
    return out


def cap_refusal(plan, ap, entries, ledger_entries, job, t):
    """Before each reservation: the approval's caps hold CUMULATIVELY (every earlier invocation's charges and holds),
    with room kept for every remaining mandatory job at its full reservation. Returns a reason or None."""
    done = set(done_of(entries))
    remaining = [j for j in plan['jobs'] if j['job'] not in done]
    lim, caps = ap['limits'], ap.get('caps') or {}
    used, n = spent_of(plan, ledger_entries)
    made = tries_by_job(ledger_entries)
    # every remaining job keeps room for its PLANNED tries (plannedTries: an interrupted control's resume is planned
    # work, never a retry), at least one; the job about to reserve counts its own try (made excludes it)
    left = {j['job']: max(1, planned_tries(ap, j['job']) - made.get(j['job'], 0)) for j in remaining}
    need = {u: sum(reservation_of(j, ap)[u] * left[j['job']] for j in remaining) for u in UNITS}
    for u in UNITS:
        if used[u] + need[u] > lim[u]:
            return f'approval cap {u}: {used[u]:,} used + {need[u]:,} for the {len(remaining)} remaining jobs > ' \
                   f'{lim[u]:,} approved'
    if 'maxTriesPerJob' in caps and t > caps['maxTriesPerJob']:
        return f'{job["job"]}: try {t} > {caps["maxTriesPerJob"]} allowed (one neutral retry at most)'
    if 'retries' in caps:
        # neutral retries = tries beyond a job's planned tries, counted over the whole package (retryPool: every plan
        # of the package shares one ledger), this try included
        pool = set(ap.get('retryPool') or [j['job'] for j in plan['jobs']]) | {job['job']}
        extra = sum(max(0, k - planned_tries(ap, jid)) for jid, k in made.items() if jid in pool and jid != job['job'])
        extra += max(0, t - planned_tries(ap, job['job']))
        if extra > caps['retries']:
            return f'{job["job"]}: try {t} would be neutral retry {extra} of the package; {caps["retries"]} allowed'
    if 'jobs' in caps and n + sum(left.values()) > caps['jobs']:
        return f'job-count cap: {n} reservations made + {sum(left.values())} planned for the {len(remaining)} ' \
               f'remaining jobs > {caps["jobs"]}'
    if 'elapsedSeconds' in caps:
        el = sum(float(e.get('wallSeconds') or 0) for e in entries if e.get('kind') == 'settle')
        nd = sum(deadline_of(wall_limit_of(j, ap)) * left[j['job']] for j in remaining)
        if el + nd > caps['elapsedSeconds']:
            return f'elapsed cap: {el:.0f} s used + {nd} s of remaining deadlines > {caps["elapsedSeconds"]} s'
    for g, key in (('byKind', lambda j: j['kind']), ('byItem', lambda j: j.get('item')),
                   ('byBackend', lambda j: 'cpu' if is_cpu(j) else 'gpu')):
        for name, lim_g in (caps.get(g) or {}).items():
            members = [j['job'] for j in plan['jobs'] if key(j) == name]
            used_g, _ = spent_of(plan, ledger_entries, members)
            rem_g = [j for j in remaining if key(j) == name]
            for u, v in lim_g.items():
                need_g = sum(reservation_of(j, ap)[u] * left[j['job']] for j in rem_g)
                if used_g[u] + need_g > v:
                    return f'{g} cap {name}.{u}: {used_g[u]:,} used + {need_g:,} remaining > {v:,}'
    return None


def run_child(cmd, lf, env, cwd, deadline):
    """The child in its own process group with a LIVE deadline (review 2: subprocess.run waited without one). Returns
    (returncode, killed_at_deadline)."""
    p = subprocess.Popen(cmd, stdout=lf, stderr=subprocess.STDOUT, env=env, cwd=cwd, start_new_session=True)
    try:
        return p.wait(timeout=deadline), False
    except subprocess.TimeoutExpired:
        for sig, grace in ((signal.SIGTERM, 5), (signal.SIGKILL, 30)):
            try:
                os.killpg(p.pid, sig)
            except ProcessLookupError:
                pass
            try:
                p.wait(timeout=grace)
                break
            except subprocess.TimeoutExpired:
                continue
        return p.returncode, True


# ------------------------------------------------------------------------------------------------------ backends

def _u(*tag):
    return int.from_bytes(hashlib.sha256('|'.join(str(t) for t in tag).encode()).digest()[:8], 'big') / 2 ** 64


def synthetic_job(job, prev_selection):
    """Deterministic fixture results from the job's seeds (no market data, no strategy code)."""
    S = SCHEDULES[job.get('schedule', 'full')]
    if job['kind'] == 'search':
        seed = job['seed']['hex']
        cs = []
        for i in range(S['shortlist']):
            r = 30000 * (_u(seed, i, 'R') - 0.25)
            cs.append({'id': f'{job["job"]}#{i}', 'key': f'k{_u(seed, i, "key"):.12f}', 'arm': job['arm'],
                       'composition': job['composition'], 'selR': round(r, 2),
                       'selP10': round(r - 8000 * _u(seed, i, 'p10'), 2),
                       'selP90Dd': round(12000 + 30000 * _u(seed, i, 'dd'), 2),
                       'centreBankedDd': round(8000 + 20000 * _u(seed, i, 'bd'), 2),
                       'centreMarkedDd': round(10000 + 30000 * _u(seed, i, 'md'), 2),
                       'centrePrincipalLoss': round(6000 + 20000 * _u(seed, i, 'pl'), 2),
                       'activeInputs': 3 * job['size'] + int(10 * _u(seed, i, 'ai'))})
        usage = {'requestedEvaluations': job['plannedBound'],
                 'gpuJobSeconds': 0 if is_cpu(job) else 1 + int(20 * _u(seed, 'gpu'))}
        return {'job': job['job'], 'kind': 'search', 'centres': cs}, usage
    seeds = job['confirmationSeeds']
    ev = {}
    for c in job['confirmList'] + job['supplementList']:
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
    rq = job['requested']
    extra = rq.get('concentrationReruns', 0) + rq['gate']
    if prev_selection is not None:
        p = prev_selection['compositions'].get(job['composition']) or {}
        if p.get('primary'):
            pid = p['primary']['id']
            extra += rq.get('previousFoldSliceRows', 0) + rq.get('previousFoldNextSliceNbhd', 0)
            prev = {'fold': job['carriesForwardSliceOf'], 'primary': pid,
                    'legacy': {'net': round(20000 * (_u(seeds[1], pid, 'ln') - 0.3), 2),
                               'markedDd': round(5000 + 40000 * _u(seeds[1], pid, 'ld'), 2)},
                    'flat': {'net': round(20000 * (_u(seeds[2], pid, 'fn') - 0.3), 2),
                             'markedDd': round(5000 + 40000 * _u(seeds[2], pid, 'fd'), 2)}}
    usage = {'requestedEvaluations': S['perConfirmed'] * (len(job['confirmList']) + len(job['supplementList'])) + extra,
             'gpuJobSeconds': 0 if is_cpu(job) else 1 + int(10 * _u(seeds[0], 'gpu'))}
    return {'job': job['job'], 'kind': 'confirmation', 'evidence': ev, 'previousFold': prev,
            'supplementary': [c['id'] for c in job['supplementList']]}, usage


def child_main(a):
    with open(a.job_file) as f:
        spec = json.load(f)
    mode = a.mode or 'normal'
    if mode == 'kill-child':
        os.kill(os.getpid(), signal.SIGKILL)
    res, usage = synthetic_job(spec['job'], spec.get('prevSelection'))
    if mode == 'nondeterministic':
        res['noise'] = time.time()
    write_atomic(a.out, canon(res))
    if mode == 'missing-usage':
        return 0
    if mode == 'malformed-usage':
        usage = {'requestedEvaluations': 'abc', 'gpuJobSeconds': 1}
    elif mode == 'overrun':
        usage = dict(usage, requestedEvaluations=10 ** 9)
    elif mode == 'one-unit':
        usage = {'requestedEvaluations': usage['requestedEvaluations']}
    write_atomic(a.usage, canon(usage))
    return 0


def backend_command(backend, spec, out, usage_f, mode):
    if backend == 'synthetic':
        return [sys.executable, '-I', '-B', os.path.abspath(__file__), 'child', '--job-file', spec, '--out', out,
                '--usage', usage_f, '--mode', mode]
    node = os.environ.get('A05A_NODE') or 'node'
    flags = [node, '--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning']
    args = ['job', '--backend', {'ts-fixture': 'fixture'}.get(backend, backend), '--spec', spec, '--out', out,
            '--usage', usage_f]
    if backend == 'official':
        # exactly `npm run msd1-a05a` (package.json): the official purpose gate, the study's adoption preflight and the
        # gate-import check of src/gpu-backend/officialRunner.ts before main.ts is imported
        return flags[:2] + ['--expose-gc'] + flags[2:] + [
            f'--max-old-space-size={OFFICIAL_HEAP_MIB}', os.path.join(REPO, 'src', 'gpu-backend', 'officialRunner.ts'),
            'research/multi-security-d1-pool/assignment05a', 'src/multi-security-d1-pool-a05a/main.ts'] + args
    return flags + [os.path.join(REPO, 'src', 'multi-security-d1-pool-a05a', 'main.ts')] + args


def backend_env(backend):
    """The child's environment: the official child always declares the official purpose (the wrapper refuses
    anything else); a fixture child keeps the stage's non-official purpose (the fixture evaluator refuses an official
    one)."""
    e = dict(os.environ)
    if backend == 'official':
        e['GPU_POLICY_PURPOSE'] = 'official-optimization'
    elif backend == 'cpu-reference':
        e['GPU_POLICY_PURPOSE'] = 'cpu-reference'
    return e


# ---------------------------------------------------------------------------------------------------- selection

def prev_cutoff(c):
    i = CUTOFFS.index(c)
    return CUTOFFS[i - 1] if i else None


def pool_of(rec, plan, job):
    by_id = {j['job']: j for j in plan['jobs']}
    pool = []
    for dep in job['dependsOn']:
        pool += rec.result(by_id[dep])['centres']
    return pool


def lists_of(rec, plan, job, supplement=True):
    pool = pool_of(rec, plan, job)
    pooled = SEL.confirm_list(pool, SCHEDULES[job.get('schedule', 'full')]['pooledK'])
    sup = SEL.arm_leader_supplement(pool, {x['id'] for x in pooled}) if supplement else []
    return pooled, sup


def selection_for(rec, plan, c, approval=None):
    try:
        return _selection_for(rec, plan, c, approval)
    except SEL.EvidenceError as x:
        raise Refusal(EXIT['integrity'], f'{c}: evidence cannot be qualified ({x}): seal blocked')


def _selection_for(rec, plan, c, approval=None):
    """The cutoff's selection record: the pooled primary exactly as PROTOCOL §8.3 + A1 (selection.py), and the
    segregated, report-only arm-leader diagnostic (§5 of the 2026-12-19 brief) under `supplementary`."""
    supplement = (approval or {}).get('supplement', True)
    comps = {}
    for j in [j for j in plan['jobs'] if j['cutoff'] == c and j['kind'] == 'confirmation']:
        conf = rec.result(j)
        pooled, sup = lists_of(rec, plan, j, supplement)
        verdicts = {x['id']: SEL.qualify(x, conf['evidence'][x['id']]) for x in pooled}
        p, order = SEL.primary(pooled, verdicts)
        if conf.get('engine') == 'ts' and conf.get('primary') != (p['id'] if p else None):
            # the independent recomputation (selection.py) disagrees with the job's select.ts: the seal is blocked
            raise Refusal(EXIT['integrity'], f'{j["job"]}: primary {conf.get("primary")!r} (select.ts) ≠ '
                                             f'{p["id"] if p else None!r} (selection.py): seal blocked')
        arms = {arm: next((x['id'] for x in order if x['arm'] == arm), None) for arm in ARMS}
        entry = {'primary': p, 'abstained': p is None, 'confirmed': [x['id'] for x in pooled],
                 'qualified': [x['id'] for x in order], 'armPrimaries': arms,
                 'failedGates': {k: v['failed'] for k, v in verdicts.items() if v['failed']},
                 'previousFold': conf.get('previousFold')}
        if supplement:
            s = {}
            pool_by_arm = {}
            for dep in j['dependsOn']:
                for x in rec.result({'job': dep, 'cutoff': c}).get('centres', []):
                    pool_by_arm.setdefault(x['arm'], []).append(x)
            for arm in ARMS:
                lead = SEL.robust_order(pool_by_arm.get(arm, []))
                if not lead:
                    s[arm] = {'status': 'abstained', 'why': 'no centre in its own ten'}
                    continue
                lid = lead[0]['id']
                if lid in entry['confirmed']:
                    v = verdicts[lid]
                    s[arm] = {'leader': lid, 'status': 'in-pooled-' + ('qualified' if v['qualified'] else 'failed'),
                              'evidence': 'pooled'}
                elif lid in conf['evidence']:
                    v = SEL.qualify(lead[0], conf['evidence'][lid])
                    s[arm] = {'leader': lid, 'status': 'qualified' if v['qualified'] else 'failed',
                              'failedGates': v['failed'], 'evidence': 'supplementary'}
                else:
                    s[arm] = {'leader': lid, 'status': 'unconfirmed'}
            entry['supplementary'] = {'reportOnly': True, 'arms': s}
        comps[j['composition']] = entry
    inputs = {j['job']: rec.complete(j)['resultSha256'] for j in plan['jobs'] if j['cutoff'] == c}
    return {'schema': SELECTION_SCHEMA, 'cutoff': c, 'compositions': comps, 'inputs': inputs,
            'supplement': bool(supplement),
            'rule': 'PROTOCOL.md §8.3 with AMENDMENTS A1 (selection.py); arm-leader diagnostic report-only'}


def pooled_part(sel):
    return {k: {x: v[x] for x in v if x != 'supplementary'} for k, v in sel['compositions'].items()}


# ------------------------------------------------------------------------------------------------------- recovery

def ledger_for(backend, view=None):
    """view: a campaign id for a read-only view (verify/analyze outside a stage); never used by `run`."""
    d = os.environ.get('A05A_TEST_LEDGER')
    if d:
        if backend in ('official', 'cpu-reference'):
            raise Refusal(EXIT['integrity'], f'a test ledger never serves the {backend} backend')
        caps = os.environ.get('A05A_TEST_LEDGER_CAPS')
        return DirectLedger(d, json.loads(caps) if caps else None)
    if view:
        return CampaignLedgerView(view)
    return CampaignLedger()


def recover(rec, plan, ledger, entries, approval):
    """Resolve every unfinished try exactly once (see the module docstring); returns the actions taken."""
    acts = []
    res, closes = ledger_view(ledger.entries())
    by_id = {j['job']: j for j in plan['jobs']}
    for lab, x in tries_of(entries).items():
        if 'complete' in x or 'void' in x:
            continue
        j = by_id.get(x['job'])
        if j is None:
            raise Refusal(EXIT['integrity'], f'{lab}: a journal try outside the plan: blocked for review')
        if 'reserve' not in x:
            found = [r for r, e in res.items() if e['job'] == lab]
            if not found:
                rec.journal.append(entries, 'void', label=lab, job=x['job'], attempt=x['attempt'], try_=x['try'],
                                   why='intent without a ledger reservation')
                acts.append(f'{lab}: void (no reservation was made)')
                continue
            if len(found) > 1:
                raise Refusal(EXIT['integrity'], f'{lab}: {len(found)} ledger reservations: blocked for review')
            rid = found[0]
            if res[rid].get('amounts') != reservation_of(j, approval):
                raise Refusal(EXIT['integrity'], f'{lab}: the recovered reservation amounts differ: blocked')
            x['reserve'] = rec.journal.append(entries, 'reserve', label=lab, job=x['job'], attempt=x['attempt'],
                                              try_=x['try'], reservation=rid, reserved=res[rid]['amounts'],
                                              recovered=True)
            acts.append(f'{lab}: reservation {rid} recovered from the ledger')
        rid = x['reserve']['reservation']
        cl = closes.get(rid, [])
        if len(cl) > 1:
            raise Refusal(EXIT['integrity'], f'{lab}: reservation {rid} closed {len(cl)} times: blocked for review')
        if 'settle' not in x:
            if cl:  # the ledger closed it (our settle before a crash, or the supervisor's reconcile)
                c = cl[0]
                ok = parse_success(c.get('outcome'))
                if ok:
                    rs = x.get('result')
                    if not rs or ok != (rs['resultSha256'], rs['inputsSha256']):
                        raise Refusal(EXIT['integrity'], f'{lab}: a successful ledger settlement that the journal '
                                                         'cannot bind: blocked for review')
                x['settle'] = rec.journal.append(entries, 'settle', label=lab, job=x['job'], attempt=x['attempt'],
                                                 try_=x['try'], reservation=rid, outcome=c.get('outcome'),
                                                 charged=c.get('charged'), observed=c.get('kind'))
                acts.append(f'{lab}: ledger close observed ({c.get("kind")}, {str(c.get("outcome"))[:20]})')
            elif 'result' in x:
                rs = x['result']
                tp = os.path.join(rec.try_dir(j, x['attempt'], x['try']), 'result.json')
                if not os.path.exists(tp) or sha_file(tp) != rs['resultSha256']:
                    raise Refusal(EXIT['integrity'], f'{lab}: the journaled result file is missing or changed: '
                                                     'blocked for review')
                out = success_outcome(rs['resultSha256'], rs['inputsSha256'])
                ledger.settle(rid, out, rs['usage'])
                x['settle'] = rec.journal.append(entries, 'settle', label=lab, job=x['job'], attempt=x['attempt'],
                                                 try_=x['try'], reservation=rid, outcome=out, charged=rs['usage'],
                                                 observed='recovery')
                acts.append(f'{lab}: provable result settled once on recovery')
            else:
                ledger.settle(rid, 'failed;abandoned', None)
                x['settle'] = rec.journal.append(entries, 'settle', label=lab, job=x['job'], attempt=x['attempt'],
                                                 try_=x['try'], reservation=rid, outcome='failed;abandoned',
                                                 charged=x['reserve']['reserved'], observed='recovery')
                acts.append(f'{lab}: abandoned before its result: charged in full')
        if parse_success(x['settle'].get('outcome')):
            finish(rec, plan, j, x, entries)
            acts.append(f'{lab}: completed from its settled try')
    seal_ready(rec, plan, entries, approval, acts)
    return acts


def finish(rec, plan, j, x, entries):
    """Final result.json + complete.json from a settled try; journal complete (idempotent for the same bytes)."""
    rs, r = x['result'], x['reserve']
    td = rec.try_dir(j, x['attempt'], x['try'])
    final = os.path.join(rec.job_dir(j), 'result.json')
    with open(os.path.join(td, 'result.json')) as f:
        data = f.read()
    if sha(data) != rs['resultSha256']:
        raise Refusal(EXIT['integrity'], f'{x["job"]}: the try result changed after settlement: blocked for review')
    if os.path.exists(final) and sha_file(final) != rs['resultSha256']:
        raise Refusal(EXIT['integrity'], f'{x["job"]}: an earlier final result differs (nondeterminism): blocked')
    write_atomic(final, data)
    crash_point('after-final-result', x['job'], x['attempt'])
    comp = {'schema': COMPLETE_SCHEMA, 'job': j['job'], 'cutoff': j['cutoff'], 'kind': j['kind'],
            'composition': j['composition'], 'stage': os.environ.get('MT_STAGE', 'fixture'),
            'attempt': x['attempt'], 'try': x['try'], 'label': f'{j["job"]}-a{x["attempt"]}-t{x["try"]}',
            'reservation': r['reservation'], 'reserved': r['reserved'], 'usage': rs['usage'],
            'resultSha256': rs['resultSha256'], 'inputsSha256': rs['inputsSha256'],
            'position': plan['position'][j['job']], 'planSha256': plan['planSha256']}
    cp = os.path.join(rec.job_dir(j), 'complete.json')
    write_atomic(cp, canon(comp))
    crash_point('after-complete-write', x['job'], x['attempt'])
    x['complete'] = rec.journal.append(entries, 'complete', label=comp['label'], job=j['job'], attempt=x['attempt'],
                                       try_=x['try'], completeSha256=sha_file(cp))
    crash_point('after-complete-journal', x['job'], x['attempt'])


def seal_ready(rec, plan, entries, approval, acts=None):
    done = set(done_of(entries))
    sealed = sealed_of(entries)
    for c in CUTOFFS:
        cj = [j for j in plan['jobs'] if j['cutoff'] == c]
        if not cj or c in sealed or not all(j['job'] in done for j in cj):
            continue
        sel = selection_for(rec, plan, c, approval)
        data = canon(sel)
        p = rec.selection_path(c)
        if os.path.exists(p):
            if sha_file(p) != sha(data):
                raise Refusal(EXIT['integrity'], f'{c}: an existing selection record differs: blocked for review')
        else:
            write_atomic(p, data, mode=0o444)
        crash_point('after-selection-write', c, '*')
        if c not in {s['cutoff'] for s in rec.seal_list()}:
            with open(rec.seals, 'a') as f:
                f.write(json.dumps({'cutoff': c, 'path': os.path.relpath(p, rec.root), 'sha256': sha(data),
                                    'at': now()}) + '\n')
                f.flush()
                os.fsync(f.fileno())
        crash_point('after-seal-append', c, '*')
        rec.journal.append(entries, 'seal', cutoff=c, sha256=sha(data))
        if acts is not None:
            acts.append(f'{c}: sealed {sha(data)[:12]}')
        log(f'{c}: selection sealed {sha(data)[:12]} ({sum(not v["abstained"] for v in sel["compositions"].values())} '
            f'primaries, {sum(v["abstained"] for v in sel["compositions"].values())} abstentions)')


def verified_prev_selection(rec, plan, c, entries):
    """A previous cutoff's sealed selection, verified at use: journal seal, seals.jsonl, file hash, mode 0444."""
    pc = prev_cutoff(c)
    if not pc or not any(j['cutoff'] == pc for j in plan['jobs']):
        return None
    h = sealed_of(entries).get(pc)
    s = {x['cutoff']: x for x in rec.seal_list()}.get(pc)
    p = rec.selection_path(pc)
    if not h or not s or s['sha256'] != h or not os.path.exists(p) or sha_file(p) != h \
            or os.stat(p).st_mode & 0o777 != 0o444:
        raise Refusal(EXIT['integrity'], f'door guard: {c} needs {pc} sealed and unchanged (verified at use)')
    with open(p) as f:
        return json.load(f)


# ---------------------------------------------------------------------------------------------------------- run

def plan_from_approval(matrix_path, scope, ap):
    """THE plan of an approval, for run, verify and analyze alike (review 2 follow-up: verify built its plan without
    the approval's job subset and items, so a subset plan's checkpoint read as another plan's). Fields an approval
    cannot bind fall back so that check_approval reports every problem it has."""
    s0 = ap.get('schedule') if ap.get('schedule') in SCHEDULES else (
        fixture_default_schedule() if ap.get('fixture') is True else 'full')
    js = ap.get('jobs') if isinstance(ap.get('jobs'), list) and all(isinstance(x, str) for x in ap['jobs']) else None
    it = ap.get('items') if isinstance(ap.get('items'), dict) else None
    return plan_of(matrix_path, scope, s0, ap.get('namespace') if ap.get('namespace') in NAMESPACES else None,
                   ap.get('variant') if ap.get('variant') in VARIANTS else None, js, it)


def run(a):
    ap0 = read_approval(a.approval)
    # the plan under the approval's schedule; an approval that cannot bind one (a non-fixture approval without it) is
    # refused by check_approval with every other problem it has
    plan = plan_from_approval(a.matrix or MATRIX_FILE, a.scope, ap0)
    ap = check_approval(a.approval, a.backend, plan, a.results)
    if a.backend in ('official', 'cpu-reference') and os.environ.get(CRASH_ENV):
        raise Refusal(EXIT['integrity'], f'fault injection is refused with the {a.backend} backend')
    rec = Records(a.results)
    os.makedirs(rec.root, exist_ok=True)
    ledger = ledger_for(a.backend)
    attempt = int(os.environ.get('MT_ATTEMPT', '1'))
    rec.pointer(plan['planSha256'], write=False)
    entries = rec.journal.read()
    rec.load_checkpoint(plan['planSha256'])
    expect = os.environ.get('MT_CHECKPOINT_EXPECT_DONE')
    expect = int(expect) if expect and expect.strip().isdigit() else None
    pre = verify_all(rec, plan, entries, ledger.entries(), 'pre-recovery', expect, ap)
    if pre:
        raise Refusal(EXIT['accounting'], 'verification before resume failed: ' + '; '.join(pre[:6]))
    acts = recover(rec, plan, ledger, entries, ap)
    for x in acts:
        log(f'recovery: {x}')
    rec.save_checkpoint(plan['planSha256'], done_of(entries), sealed_of(entries), entries)
    post = verify_all(rec, plan, entries, ledger.entries(), 'resume', expect, ap)
    if post:
        raise Refusal(EXIT['integrity'], 'verification after recovery failed: ' + '; '.join(post[:6]))
    rec.pointer(plan['planSha256'], write=True)
    inject = {}
    for s in a.inject or []:
        atts, job, mode = s.split(':', 2)
        if atts == '*' or str(attempt) in atts.split(','):
            inject[job] = mode
    stop = os.environ.get('MT_STOP_FILE')
    total = len(plan['jobs'])
    log(f'runner v2: plan {plan["planSha256"][:12]}, {total} jobs, {len(done_of(entries))} done, attempt {attempt}, '
        f'backend {a.backend}')
    last_cut = None
    for job in plan['jobs']:
        if job['job'] in done_of(entries):
            continue
        c = job['cutoff']
        if stop and os.path.exists(stop):
            log(f'stop requested before {job["job"]}: safe point')
            return EXIT['stop']
        if c != last_cut:
            # recheck before the next cutoff: the whole record so far, against the ledger
            q = verify_all(rec, plan, entries, ledger.entries(), 'resume', None, ap)
            if q:
                raise Refusal(EXIT['accounting'], f'verification before {c} failed: ' + '; '.join(q[:6]))
            last_cut = c
        prev_sel = verified_prev_selection(rec, plan, c, entries)
        spec_job = dict(job)
        if job['kind'] == 'confirmation':
            pooled, sup = lists_of(rec, plan, job, ap.get('supplement', True))
            prev_pooled = None
            if prev_cutoff(c):
                pj = next(x for x in plan['jobs'] if x['kind'] == 'confirmation' and x['cutoff'] == prev_cutoff(c)
                          and x['composition'] == job['composition'])
                prev_pooled = lists_of(rec, plan, pj, False)[0]
            spec_job.update(ranked=pool_of(rec, plan, job), supplement=bool(ap.get('supplement', True)),
                            previousPooled=prev_pooled, confirmList=pooled, supplementList=sup,
                            dependsOnSha256={d: rec.complete({'job': d, 'cutoff': c})['resultSha256']
                                             for d in job['dependsOn']})
        latch = os.path.join(rec.job_dir(job), 'state', 'guard-latch.json')
        if os.path.exists(latch):
            # a latched guard hold is cleared only by review (main.ts clear-guard), never by a retry: refused BEFORE
            # any reservation, so a latch never costs a fresh charge
            raise Refusal(EXIT['safety'], f'{job["job"]}: a guard hold is latched ({latch}); clear it after review')
        t = 1 + sum(1 for x in tries_of(entries).values() if x['job'] == job['job'])
        lab = f'{job["job"]}-a{attempt}-t{t}'
        amounts = reservation_of(job, ap)
        why = cap_refusal(plan, ap, entries, ledger.entries(), job, t)
        if why:
            raise Refusal(EXIT['stop'], f'before {lab}: {why}: safe stop, nothing reserved')
        rec.journal.append(entries, 'intent', label=lab, job=job['job'], attempt=attempt, try_=t)
        crash_point('after-intent', job['job'], attempt)
        rid = ledger.reserve(lab, amounts)
        crash_point('after-reserve', job['job'], attempt)
        rec.journal.append(entries, 'reserve', label=lab, job=job['job'], attempt=attempt, try_=t, reservation=rid,
                           reserved=amounts)
        td = rec.try_dir(job, attempt, t)
        os.makedirs(td, exist_ok=False)
        spec = os.path.join(td, 'job.json')
        write_atomic(spec, canon({'job': spec_job, 'prevSelection': prev_sel,
                                  'prevSelectionSha256': sealed_of(entries).get(prev_cutoff(c) or '', None),
                                  'planSha256': plan['planSha256'], 'label': lab}))
        inputs_sha = sha_file(spec)
        out, usage_f = os.path.join(td, 'result.json'), os.path.join(td, 'usage.json')
        deadline = deadline_of(wall_limit_of(job, ap))
        t_child = time.monotonic()
        with open(os.path.join(td, 'child.output.txt'), 'w') as lf:
            rc, killed = run_child(backend_command(a.backend, spec, out, usage_f, inject.get(job['job'], 'normal')),
                                   lf, backend_env(a.backend), None if a.backend == 'synthetic' else REPO, deadline)
        wall = round(time.monotonic() - t_child, 3)
        usage = None
        try:
            with open(usage_f) as f:
                usage = json.load(f)
        except (OSError, ValueError):
            pass

        def close(outcome, charged, **kw):
            # one conservative, non-successful close of this try (ledger first, then the journal and checkpoint)
            ledger.settle(rid, outcome, charged)
            rec.journal.append(entries, 'settle', label=lab, job=job['job'], attempt=attempt, try_=t, reservation=rid,
                               outcome=outcome, charged=charged, observed='runner', wallSeconds=wall, **kw)
            rec.save_checkpoint(plan['planSha256'], done_of(entries), sealed_of(entries), entries)

        if killed:
            charged = conservative(amounts, {'gpuJobSeconds': max(1, math.ceil(wall))})
            close('failed;deadline;uncertain', charged, reported=usage)
            incident(rec, entries, 'deadline', lab, f'the child ran past its live deadline of {deadline} s (per-job '
                     f'limit {amounts["gpuJobSeconds"]} s + grace) and was killed after {wall} s; charged {charged}',
                     charged=charged, reserved=amounts)
            rec.save_checkpoint(plan['planSha256'], done_of(entries), sealed_of(entries), entries)
            raise Refusal(EXIT['stop'], f'{job["job"]}: killed at its live deadline ({wall} s); charged {charged}; '
                                        'incident recorded; stop')
        if rc != 0 or not os.path.exists(out):
            close(f'failed;exit={rc}', conservative(amounts, usage))
            if rc < 0:
                log(f'{job["job"]}: backend worker lost (signal {-rc}); charged in full; ending as '
                    'worker-lost (retried from the checkpoint)')
                sys.stderr.flush()
                os.kill(os.getpid(), signal.SIGKILL)
            if rc in GUARD_EXIT:
                # the job's E3 guard stopped dispatch at a safe point: charged in full, never retried automatically
                # (75: a dispatch stop, resumable by an authorized resume; 76/77: a latched hold / fail-closed critical)
                cause = os.path.join(td, 'guard.json')
                raise Refusal(EXIT['stop'] if rc == 75 else EXIT['safety'],
                              f'{job["job"]}: {GUARD_EXIT[rc]} (see {cause}); charged in full; no automatic '
                              'retry')
            if rc == EVALUATOR_LOST_EXIT:
                # lost device/server: a checkpointed stop with an explicit error, charged in full, never retried or
                # replaced automatically (no CPU fallback); an authorized resume continues from the checkpoint
                raise Refusal(EXIT['stop'], f'{job["job"]}: evaluator server lost (exit 78); charged in full; '
                                            'checkpointed stop, no automatic retry')
            raise Refusal(EXIT['integrity'], f'{job["job"]}: backend failed (exit {rc}); charged in full')
        crash_point('after-result-write', job['job'], attempt)
        uv = usage_verdict(usage, amounts, is_cpu(job))
        if uv:
            outcome, code, why = uv
            charged = conservative(amounts, usage)
            close(outcome, charged, reported=usage)
            if outcome == 'failed;over-limit':
                incident(rec, entries, 'over-limit', lab, f'{why}; charged {charged} (the reported amount, never the '
                         'reservation alone); the result is not accepted', charged=charged, reserved=amounts,
                         reported=usage)
                rec.save_checkpoint(plan['planSha256'], done_of(entries), sealed_of(entries), entries)
            raise Refusal(code, f'{job["job"]}: {why}: charged {charged}; outcome {outcome}; '
                                + ('incident recorded; stop' if code == EXIT['stop'] else 'fail closed'))
        rp = result_problems(out, spec_job, usage, a.backend, os.path.join(td, 'usage-detail.json'),
                             first_try=t == 1)
        if rp:
            charged = conservative(amounts, usage)
            close('failed;result-invalid', charged, reported=usage, problems=rp[:8])
            raise Refusal(EXIT['integrity'], f'{job["job"]}: result refused before any success ({"; ".join(rp[:4])}); '
                                             f'charged {charged}')
        rsha = sha_file(out)
        final = os.path.join(rec.job_dir(job), 'result.json')
        prior = [x for x in tries_of(entries).values() if x['job'] == job['job'] and 'result' in x]
        for x in prior:
            if x['result']['resultSha256'] != rsha:
                ledger.settle(rid, 'failed;nondeterministic', None)
                rec.journal.append(entries, 'settle', label=lab, job=job['job'], attempt=attempt, try_=t,
                                   reservation=rid, outcome='failed;nondeterministic', charged=amounts,
                                   observed='runner', wallSeconds=wall)
                rec.save_checkpoint(plan['planSha256'], done_of(entries), sealed_of(entries), entries)
                raise Refusal(EXIT['integrity'], f'{job["job"]}: the rerun does not reproduce try {x["try"]}\'s result '
                                                 '(nondeterminism): fail closed')
        if os.path.exists(final) and sha_file(final) != rsha:
            raise Refusal(EXIT['integrity'], f'{job["job"]}: an existing final result differs: fail closed')
        rec.journal.append(entries, 'result', label=lab, job=job['job'], attempt=attempt, try_=t, resultSha256=rsha,
                           inputsSha256=inputs_sha, usage=usage)
        crash_point('after-result-journal', job['job'], attempt)
        outcome = success_outcome(rsha, inputs_sha)
        ledger.settle(rid, outcome, usage)
        crash_point('after-settle', job['job'], attempt)
        x = tries_of(entries)[lab]
        x['settle'] = rec.journal.append(entries, 'settle', label=lab, job=job['job'], attempt=attempt, try_=t,
                                         reservation=rid, outcome=outcome, charged=usage, observed='runner',
                                         wallSeconds=wall)
        crash_point('after-settle-journal', job['job'], attempt)
        finish(rec, plan, job, tries_of(entries)[lab], entries)
        seal_ready(rec, plan, entries, ap)
        crash_point('before-checkpoint', job['job'], attempt)
        rec.save_checkpoint(plan['planSha256'], done_of(entries), sealed_of(entries), entries)
        crash_point('after-checkpoint', job['job'], attempt)
        progress({'kind': 'checkpoint', 'done': len(done_of(entries)), 'total': total, 'unit': 'jobs',
                  'checkpoint': job['job'], 'journalHead': entries[-1]['sha']})
        log(f'{job["job"]}: complete ({usage["requestedEvaluations"]:,} requested, {usage["gpuJobSeconds"]} GPU-job s; '
            f'{len(done_of(entries))}/{total})')
    fin = verify_all(rec, plan, entries, ledger.entries(), 'final', None, ap)
    if fin:
        raise Refusal(EXIT['accounting'], 'final verification failed: ' + '; '.join(fin[:6]))
    return EXIT['ok']


def verify(a):
    with open(a.approval, 'rb') as f:
        ap = json.loads(f.read())
    schedule_of(ap)  # an approval without a bindable schedule is refused (exit 5)
    plan = plan_from_approval(a.matrix or MATRIX_FILE, a.scope, ap)
    rec = Records(a.results)
    rec.pointer(plan['planSha256'], write=False)
    entries = rec.journal.read()
    expect = os.environ.get('MT_CHECKPOINT_EXPECT_DONE')
    ledger = ledger_for(a.backend, getattr(a, 'campaign_id', None))
    P = verify_all(rec, plan, entries, ledger.entries(), os.environ.get('MT_VERIFY_PHASE', 'resume'),
                   int(expect) if expect and expect.strip().isdigit() else None, ap)
    ck = rec.load_checkpoint(plan['planSha256'])
    print(json.dumps({'done': len(ck['done']) if ck else 0, 'problems': P}))
    return 0 if not P else 1


def analyze(a):
    """Downstream analysis: refused unless the final verification passes; reads only sealed selections."""
    with open(a.approval, 'rb') as f:
        ap = json.loads(f.read())
    schedule_of(ap)  # an approval without a bindable schedule is refused (exit 5)
    plan = plan_from_approval(a.matrix or MATRIX_FILE, a.scope, ap)
    rec = Records(a.results)
    entries = rec.journal.read()
    P = verify_all(rec, plan, entries, ledger_for(a.backend, getattr(a, 'campaign_id', None)).entries(), 'final', None, ap)
    if P:
        print('analysis refused: ' + '; '.join(P[:6]), file=sys.stderr)
        return EXIT['integrity']
    out = {'schema': 'msd1-a05a-analysis/2', 'cutoffs': {}}
    for c, h in sealed_of(entries).items():
        with open(rec.selection_path(c)) as f:
            sel = json.load(f)
        comps = sel['compositions']
        out['cutoffs'][c] = {
            'selectionSha256': h, 'primaries': sum(not v['abstained'] for v in comps.values()),
            'abstentions': sum(v['abstained'] for v in comps.values()),
            'armPrimaryCounts': {arm: sum(1 for v in comps.values() if v['primary'] and v['primary']['arm'] == arm)
                                 for arm in ARMS},
            'supplementary': {st: sum(1 for v in comps.values() for s in (v.get('supplementary') or {}).get(
                'arms', {}).values() if s['status'] == st) for st in ('qualified', 'failed', 'unconfirmed', 'abstained',
                                                                       'in-pooled-qualified', 'in-pooled-failed')}}
    write_atomic(a.out, canon(out))
    return 0


def self_test():
    jobs, _ = load_matrix(MATRIX_FILE)
    ok = len(jobs) == 960 and seed_hex('C19', 'SD05-01', 'seeded', 'search') == jobs[0]['seed']['hex']
    print(json.dumps({'matrix': len(jobs), 'seedDerivation': ok}))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    for name in ('run', 'verify', 'analyze'):
        x = sp.add_parser(name)
        x.add_argument('--results', required=True)
        x.add_argument('--approval', required=True)
        x.add_argument('--matrix')
        x.add_argument('--scope')
        x.add_argument('--backend', default='synthetic', choices=('synthetic', 'ts-fixture', 'cpu-reference', 'official'))
        if name == 'run':
            x.add_argument('--inject', action='append')
        if name == 'analyze':
            x.add_argument('--out', required=True)
        if name in ('verify', 'analyze'):
            x.add_argument('--campaign-id', help='read-only view of this campaign\'s ledger (MT_CAMPAIGN_ROOT)')
    x = sp.add_parser('child')
    x.add_argument('--job-file', required=True)
    x.add_argument('--out', required=True)
    x.add_argument('--usage', required=True)
    x.add_argument('--mode', default='normal')
    sp.add_parser('self-test')
    a = ap.parse_args()
    try:
        if a.cmd == 'run':
            return run(a)
        if a.cmd == 'verify':
            return verify(a)
        if a.cmd == 'analyze':
            return analyze(a)
        if a.cmd == 'child':
            return child_main(a)
        return self_test()
    except Refusal as x:
        log(f'REFUSED (exit {x.code}): {x}')
        return x.code


if __name__ == '__main__':
    sys.exit(main())
