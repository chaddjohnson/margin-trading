"""The campaign manifest (schema mt-campaign/1): validation, defaults and the immutable identity hash.

A manifest declares the WHOLE authorized assignment as ordered stages (optimization, replay, analysis, exports, reports,
verification, archive/restore, commit/push …) ending in exactly one `gate` stage (the owner-review gate). Reference:
tools/campaign/README.md §Manifest.

Policy 2.0.0 (OPS01A) added, within the same additive object schema:
- `budget.counters` (counter → integer | real) and strict validation of caps and stage reservations (F1);
- `stages[].checkpoint.verify.command`, required for `resume: "continue"` (F2);
- `stages[].progress.milestoneSeconds` / `startupSeconds` / `maxPhaseSeconds` and `timeouts.maxSeconds`, required for
  continue, GPU and budgeted stages (F5);
- `monitor.safeStopGraceSeconds` (F3/F6) and the gate's `handoff` {path, kind} (the handoff-delivery policy, §16).
A manifest valid under 1.0.0 that declares a continue, GPU or budgeted stage without these contracts is refused.

Policy 2.1.0 (OPS01B B5) validates the disk inputs: `resources.diskPeakGiB` must be a finite number ≥ 0 (never a
boolean, null, NaN, Infinity or a negative number), `resources.diskReserveGiB` a finite number ≥ 100 and
`resources.diskWarnGiB` a finite number ≥ max(120, diskReserveGiB). Manifest JSON with a duplicate key is refused by
the loaders (util.loads_strict).

MSD1 A05A preparation adds the optional `resources.hostGuard` {"thresholds", "sha256"} (campaignops/hostguard.py): the
frozen host threshold file must exist, match its pin and parse; a manifest without it normalizes exactly as before.

Policy 2.2.0 (Storage Maintenance 02) adds the `storage` block and the `storage-maintenance` stage kind
(campaignops/storage.py): validated here when present; REQUIRED by `init` for every new manifest; a manifest stored
before 2.2.0 (no block) still normalizes unchanged.
"""
import copy
import math
import os
import re

from . import SCHEMA
from . import budget as B
from . import hostguard as HG
from . import storage as SG
from .util import canonical, parse_size, sha256_bytes

CAMPAIGN_ID = re.compile(r'^[a-z0-9][a-z0-9-]{1,47}$')
STAGE_ID = re.compile(r'^[a-z0-9][a-z0-9-]{0,31}$')
UNIT_WORD = re.compile(r'^[a-zA-Z0-9_]{1,32}$')
SLICE_NAME = re.compile(r'^[a-zA-Z0-9_-]{1,64}\.slice$')
VAR = re.compile(r'\$\{(MT_[A-Z_]+)\}')

# placeholders a stage command may use (substituted by the supervisor; argv is executed directly, never by a shell)
VARIABLES = ('MT_CAMPAIGN_ID', 'MT_CAMPAIGN_DIR', 'MT_STAGE', 'MT_STAGE_DIR', 'MT_ATTEMPT', 'MT_ATTEMPT_DIR',
             'MT_CHECKPOINT_DIR', 'MT_PROGRESS_FILE', 'MT_HEAP_MIB', 'MT_RESUME', 'MT_TOOL', 'MT_PYTHON', 'MT_WORKDIR',
             'MT_STAGE_SHA256', 'MT_MANIFEST_SHA256', 'MT_VERIFY_PHASE')
HANDOFF_KINDS = ('final', 'partial', 'blocked')

# failure classes (classify.py); the first five are the only ones that may ever be retried automatically
RETRYABLE = ('transient', 'worker-lost', 'stall', 'heap-oom', 'cgroup-oom')
EXIT_CLASSES = ('success', 'transient', 'worker-lost', 'protocol-stop', 'integrity', 'data-boundary', 'resource',
                'budget')

DEFAULTS = {
    'units': {'prefix': 'mtc', 'workSlice': 'mtcwork.slice', 'controlSlice': 'mtcctl.slice',
              'sliceMemoryHigh': '44G', 'sliceMemoryMax': '48G', 'supervisorMemoryMax': '1G',
              'stopTimeoutSeconds': 120},
    'monitor': {'pollSeconds': 5, 'heartbeatSeconds': 15, 'resourceSampleSeconds': 30,
                'heartbeatStaleSeconds': 300, 'heartbeatRestartSeconds': 600, 'watchdogIntervalSeconds': 60,
                'supervisorRestartLimit': 5, 'supervisorRestartWindowSeconds': 3600,
                'memoryWarnFraction': 0.9, 'safeStopGraceSeconds': 300,
                'launchGraceSeconds': 60, 'launchQueryFailSeconds': 600},
    'resources': {'hostMemoryReserve': '4G', 'diskReserveGiB': 100, 'diskWarnGiB': 120, 'diskPath': None,
                  'gpuHeadroomMiB': 3072, 'admissionWaitSeconds': 3600, 'admissionRecheckSeconds': 60},
    'retry': {'max': 3, 'backoffSeconds': [60, 120, 300], 'classes': list(RETRYABLE),
              'escalateIdenticalNoProgress': 2},
    'budget': {'caps': {}, 'warnFraction': 0.9, 'counters': {}},
    'forecast': None,
    'afterReboot': 'resume',
    'notifications': {'rateLimitSeconds': 600},
    'env': {},
    'git': None,
    'storage': None,
}
STAGE_DEFAULTS = {
    'resume': 'restart',
    'env': {},
    'resources': {'memoryHigh': '6G', 'memoryMax': '8G', 'heapMiB': None, 'diskPeakGiB': 0, 'gpu': None,
                  'cpuQuota': None},
    'memoryRetry': [],
    'timeouts': {'stallSeconds': 1800, 'maxSeconds': None},
    'progress': {'cpuIsProgress': True, 'logIsProgress': True, 'stallCpuSeconds': 5, 'milestoneSeconds': None,
                 'startupSeconds': None, 'maxPhaseSeconds': None},
    'checkpoint': None,
    'retry': None,  # None → the campaign's retry policy
    'exitCodes': {},
    'inputs': [],
    'preconditions': [],
    'outputs': [],
    'verify': None,
    'budget': None,
    'resumeCommand': None,
}


DISK_RESERVE_MIN_GIB = 100  # the storage policy's hard reserve (docs/research/STORAGE_POLICY.md); never lowered
DISK_WARN_MIN_GIB = 120
_PEAK_TEXT = re.compile(r'^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$')


def _finite_nonneg(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and v >= 0


def disk_peak_problem(v):
    """None, or why `v` is not a valid diskPeakGiB (a finite number ≥ 0)."""
    if not _finite_nonneg(v):
        return f'{v!r} is not a finite number ≥ 0 (GiB; never negative, NaN, Infinity, a boolean or null)'
    return None


def parse_disk_peak(text):
    """(GiB, None) or (None, why) for a command-line peak (`helper disk-admit --peak-gib`): strictly a finite decimal
    number ≥ 0."""
    s = str(text).strip()
    if not s:
        return None, 'empty'
    if not _PEAK_TEXT.match(s):
        return None, 'not a finite decimal number ≥ 0'
    v = float(s)
    if not math.isfinite(v):
        return None, 'not finite'
    return v, None


def disk_limits_problem(res):
    """None, or why the campaign's disk reserve/warning are invalid (reserve ≥ 100 GiB, warning ≥ max(120, reserve))."""
    out = []
    rv, wv = res.get('diskReserveGiB'), res.get('diskWarnGiB')
    if not _finite_nonneg(rv) or rv < DISK_RESERVE_MIN_GIB:
        out.append(f'diskReserveGiB {rv!r}: a finite number ≥ {DISK_RESERVE_MIN_GIB} (the hard reserve is never lowered)')
    if not _finite_nonneg(wv) or wv < DISK_WARN_MIN_GIB or (_finite_nonneg(rv) and wv < rv):
        out.append(f'diskWarnGiB {wv!r}: a finite number ≥ max({DISK_WARN_MIN_GIB}, diskReserveGiB)')
    return '; '.join(out) or None


class ManifestError(ValueError):
    def __init__(self, problems):
        self.problems = list(problems)
        super().__init__('invalid campaign manifest:\n  - ' + '\n  - '.join(self.problems))


def _merge(defaults, given):
    out = copy.deepcopy(defaults)
    for k, v in (given or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _merge(out[k], v)
        else:
            out[k] = copy.deepcopy(v)
    return out


def _argv(x, where, problems):
    if not isinstance(x, list) or not x or not all(isinstance(a, str) and a for a in x):
        problems.append(f'{where}: an argv list of non-empty strings is required')
        return
    if not os.path.isabs(x[0]):
        problems.append(f'{where}: the executable must be an absolute path (systemd units get no shell PATH): {x[0]!r}')
    for a in x:
        for name in VAR.findall(a):
            if name not in VARIABLES:
                problems.append(f'{where}: unknown placeholder ${{{name}}} (allowed: {", ".join(VARIABLES)})')


def _size(v, where, problems, allow_none=False):
    if v is None and allow_none:
        return None
    try:
        b = parse_size(v)
        if b is None or b <= 0:
            raise ValueError
        return b
    except (ValueError, TypeError):
        problems.append(f'{where}: not a size: {v!r}')
        return None


def normalize(raw):
    """Validate a manifest dict and return the normalized manifest (defaults filled). Raises ManifestError."""
    p = []
    if not isinstance(raw, dict):
        raise ManifestError(['the manifest must be a JSON object'])
    if raw.get('schema') != SCHEMA:
        p.append(f'schema must be {SCHEMA!r}')
    m = _merge(DEFAULTS, {k: v for k, v in raw.items() if k != 'stages'})
    cid = m.get('campaign')
    if not isinstance(cid, str) or not CAMPAIGN_ID.match(cid):
        p.append('campaign: a durable id is required, [a-z0-9][a-z0-9-]{1,47}')
    wd = m.get('workdir')
    if not isinstance(wd, str) or not os.path.isabs(wd):
        p.append('workdir: an absolute path is required')
    u = m['units']
    if not UNIT_WORD.match(str(u.get('prefix', ''))):
        p.append('units.prefix: [a-zA-Z0-9_]{1,32} (no hyphen: it separates the unit name parts)')
    for k in ('workSlice', 'controlSlice'):
        if not SLICE_NAME.match(str(u.get(k, ''))):
            p.append(f'units.{k}: a slice name ending in .slice is required')
    slice_max = _size(u.get('sliceMemoryMax'), 'units.sliceMemoryMax', p)
    _size(u.get('sliceMemoryHigh'), 'units.sliceMemoryHigh', p)
    _size(u.get('supervisorMemoryMax'), 'units.supervisorMemoryMax', p)
    mon = m['monitor']
    for k in ('pollSeconds', 'heartbeatSeconds', 'heartbeatStaleSeconds', 'heartbeatRestartSeconds',
              'watchdogIntervalSeconds', 'resourceSampleSeconds', 'safeStopGraceSeconds', 'launchGraceSeconds',
              'launchQueryFailSeconds'):
        if not isinstance(mon.get(k), (int, float)) or isinstance(mon.get(k), bool) or mon[k] <= 0 or \
                not math.isfinite(mon[k]):
            p.append(f'monitor.{k}: a positive number is required')
    if isinstance(mon.get('heartbeatSeconds'), (int, float)) and mon['heartbeatSeconds'] > 60:
        p.append('monitor.heartbeatSeconds: at most 60 (policy)')
    if isinstance(mon.get('heartbeatStaleSeconds'), (int, float)) and isinstance(mon.get('heartbeatSeconds'), (int, float)):
        if mon['heartbeatStaleSeconds'] < 3 * mon['heartbeatSeconds']:
            p.append('monitor.heartbeatStaleSeconds: at least 3 × heartbeatSeconds')
        if mon['heartbeatRestartSeconds'] < mon['heartbeatStaleSeconds']:
            p.append('monitor.heartbeatRestartSeconds: at least heartbeatStaleSeconds')
    bad = disk_limits_problem(m['resources'])
    if bad:
        p.append(f'resources: {bad}')
    if m['resources'].get('hostGuard') is not None:  # MSD1 A05A: opt-in D1 host guard (absent → unchanged manifest)
        p.extend(HG.manifest_problems(m['resources']['hostGuard'], wd))
    r = m['retry']
    _retry(r, 'retry', p)
    if m['afterReboot'] not in ('resume', 'hold'):
        p.append("afterReboot: 'resume' or 'hold'")
    caps = m['budget'].get('caps') or {}
    counters = m['budget'].get('counters') or {}
    if not isinstance(counters, dict) or not all(isinstance(k, str) and v in B.COUNTER_KINDS
                                                 for k, v in counters.items()):
        p.append(f'budget.counters: a map of counter → {" | ".join(B.COUNTER_KINDS)}')
        counters = {}
    if not isinstance(caps, dict):
        p.append('budget.caps: a map of counter → non-negative hard cap')
        caps = {}
    for k, v in caps.items():
        if B.check_value(k, v, counters) is None:
            p.append(f'budget.caps.{k}: {v!r} is not a finite non-negative {B.counter_kind(k, counters)} amount '
                     '(never NaN, Infinity or a boolean; evaluation counts are whole numbers)')
    allowed = set(caps) | set(counters)
    if m.get('git') is not None:
        g = m['git']
        if not isinstance(g, dict) or not isinstance(g.get('requireBranch'), str):
            p.append('git.requireBranch: the branch the campaign must stay on')
    if m.get('forecast') is not None:
        f = m['forecast']
        if not isinstance(f, dict) or not isinstance(f.get('model'), dict):
            p.append('forecast.model: the sealed sizing model (see forecast.py) is required when forecast is set')
    for k, v in (m.get('env') or {}).items():
        if not isinstance(v, str):
            p.append(f'env.{k}: a string is required')
    m['storage'] = SG.normalize_block(raw.get('storage'), p)
    stages_raw = raw.get('stages')
    stages = []
    if not isinstance(stages_raw, list) or not stages_raw:
        p.append('stages: a non-empty list is required')
        stages_raw = []
    seen = set()
    for i, s in enumerate(stages_raw):
        where = f'stages[{i}]'
        if not isinstance(s, dict):
            p.append(f'{where}: an object is required')
            continue
        s = SG.expand_stage(s, where, p)
        sid = s.get('id')
        if not isinstance(sid, str) or not STAGE_ID.match(sid):
            p.append(f'{where}.id: [a-z0-9][a-z0-9-]{{0,31}}')
        elif sid in seen:
            p.append(f'{where}.id: duplicate stage id {sid!r}')
        seen.add(sid)
        kind = s.get('kind', 'command')
        if kind == 'gate':
            if not isinstance(s.get('gate'), str) or not s['gate']:
                p.append(f'{where}.gate: the gate name is required (e.g. "Gate OPS01")')
            h = s.get('handoff')
            if h is not None and not (isinstance(h, dict) and isinstance(h.get('path'), str) and h['path'] and
                                      h.get('kind', 'final') in HANDOFF_KINDS):
                p.append(f'{where}.handoff: {{"path": <the handoff ZIP>, "kind": {" | ".join(HANDOFF_KINDS)}}}')
            elif h is not None:
                h = {'path': h['path'], 'kind': h.get('kind', 'final')}
            stages.append({'id': sid, 'kind': 'gate', 'gate': s.get('gate'), 'description': s.get('description', ''),
                           'deliverables': s.get('deliverables', []), 'handoff': h})
            for j, d in enumerate(s.get('deliverables', []) or []):
                if not isinstance(d, dict) or not isinstance(d.get('path'), str):
                    p.append(f'{where}.deliverables[{j}].path is required')
            continue
        if kind != 'command':
            p.append(f'{where}.kind: "command", "storage-maintenance" or "gate"')
            continue
        st = _merge(STAGE_DEFAULTS, s)
        st['kind'] = 'command'
        st.setdefault('description', '')
        _argv(st.get('command'), f'{where}.command', p)
        if st.get('resumeCommand') is not None:
            _argv(st['resumeCommand'], f'{where}.resumeCommand', p)
        if st['resume'] not in ('restart', 'continue'):
            p.append(f"{where}.resume: 'restart' (idempotent rerun after quarantine) or 'continue' (the stage's own "
                     "checkpoint)")
        res = st['resources']
        hi = _size(res.get('memoryHigh'), f'{where}.resources.memoryHigh', p)
        mx = _size(res.get('memoryMax'), f'{where}.resources.memoryMax', p)
        if hi and mx and hi > mx:
            p.append(f'{where}.resources: memoryHigh above memoryMax')
        if mx and slice_max and mx > slice_max:
            p.append(f'{where}.resources.memoryMax above the work slice MemoryMax')
        heap = res.get('heapMiB')
        if heap is not None:
            if not isinstance(heap, int) or heap <= 0:
                p.append(f'{where}.resources.heapMiB: a positive integer (MiB)')
            elif mx and heap * 2 ** 20 > mx:
                p.append(f'{where}.resources.heapMiB: the heap does not fit in memoryMax')
        bad = disk_peak_problem(res.get('diskPeakGiB'))
        if bad:
            p.append(f'{where}.resources.diskPeakGiB: {bad}')
        if res.get('gpu') is not None and not (isinstance(res['gpu'], dict) and isinstance(res['gpu'].get('vramMiB'), int)):
            p.append(f'{where}.resources.gpu: {{"vramMiB": <int>}} or null')
        for j, step in enumerate(st['memoryRetry'] or []):
            w = f'{where}.memoryRetry[{j}]'
            if not isinstance(step, dict):
                p.append(f'{w}: an object is required')
                continue
            shi = _size(step.get('memoryHigh', res.get('memoryHigh')), f'{w}.memoryHigh', p)
            smx = _size(step.get('memoryMax', res.get('memoryMax')), f'{w}.memoryMax', p)
            if shi and smx and shi > smx:
                p.append(f'{w}: memoryHigh above memoryMax')
            if step.get('heapMiB') is not None and smx and step['heapMiB'] * 2 ** 20 > smx:
                p.append(f'{w}.heapMiB: the heap does not fit in memoryMax')
            if smx and slice_max and smx > slice_max:
                p.append(f'{w}.memoryMax above the work slice MemoryMax (preapproved steps stay inside the ceiling)')
        t = st['timeouts']
        if not isinstance(t.get('stallSeconds'), (int, float)) or t['stallSeconds'] <= 0:
            p.append(f'{where}.timeouts.stallSeconds: a positive number')
        if t.get('maxSeconds') is not None and (not isinstance(t['maxSeconds'], (int, float)) or t['maxSeconds'] <= 0):
            p.append(f'{where}.timeouts.maxSeconds: a positive number or null')
        if st['retry'] is not None:
            st['retry'] = _merge(r, st['retry'])
            _retry(st['retry'], f'{where}.retry', p)
        codes = {}
        for k, v in (st['exitCodes'] or {}).items():
            try:
                code = int(k)
            except ValueError:
                p.append(f'{where}.exitCodes: key {k!r} is not an integer')
                continue
            if code == 0 and v != 'success':
                p.append(f'{where}.exitCodes: exit 0 always means success')
            if v not in EXIT_CLASSES:
                p.append(f'{where}.exitCodes[{k}]: one of {", ".join(EXIT_CLASSES)}')
            codes[str(code)] = v
        st['exitCodes'] = codes
        for j, x in enumerate(st['inputs']):
            if not isinstance(x, dict) or not isinstance(x.get('path'), str) or \
                    not re.fullmatch(r'[0-9a-f]{64}', str(x.get('sha256', ''))):
                p.append(f'{where}.inputs[{j}]: {{"path", "sha256" (64 hex)}} is required')
        for j, x in enumerate(st['preconditions']):
            if not isinstance(x, dict):
                p.append(f'{where}.preconditions[{j}]: an object is required')
                continue
            _argv(x.get('command'), f'{where}.preconditions[{j}].command', p)
            if x.get('class', 'integrity') not in ('integrity', 'data-boundary', 'resource', 'protocol-stop'):
                p.append(f'{where}.preconditions[{j}].class: integrity | data-boundary | resource | protocol-stop')
        for j, x in enumerate(st['outputs']):
            if not isinstance(x, dict) or not isinstance(x.get('path'), str):
                p.append(f'{where}.outputs[{j}].path is required')
            elif x.get('seal', 'record') not in ('sidecar', 'record'):
                p.append(f"{where}.outputs[{j}].seal: 'sidecar' (<path>.sha256 written by the stage) or 'record'")
        if st['verify'] is not None:
            if not isinstance(st['verify'], dict):
                p.append(f'{where}.verify: {{"command": [...]}}')
            else:
                _argv(st['verify'].get('command'), f'{where}.verify.command', p)
        if st['budget'] is not None:
            rv = (st['budget'] or {}).get('reserve')
            if not isinstance(rv, dict):
                p.append(f'{where}.budget.reserve: a map of counter → amount reserved before the attempt')
            else:
                for k, v in rv.items():
                    if k not in allowed:
                        p.append(f'{where}.budget.reserve.{k}: not a declared counter (budget.caps or budget.counters)')
                    elif B.check_value(k, v, counters) is None:
                        p.append(f'{where}.budget.reserve.{k}: {v!r} is not a finite non-negative '
                                 f'{B.counter_kind(k, counters)} amount')
                _gpu_time_reservation(st, rv, where, p)
        _contracts(st, where, p)
        stages.append(st)
    if stages:
        gates = [i for i, s in enumerate(stages) if s.get('kind') == 'gate']
        if gates != [len(stages) - 1]:
            p.append('stages: exactly one gate stage, and it must be the last (the terminal owner-review gate)')
        p.extend(SG.placement_problems(m, stages))
    if p:
        raise ManifestError(p)
    m['stages'] = stages
    m['schema'] = SCHEMA
    if m['resources'].get('diskPath') is None:
        m['resources']['diskPath'] = m['workdir']
    return m


GPU_TIME = 'gpuJobSeconds'  # the counter whose stage reservation is a GPU stage's hard runtime guard (supervisor)


def _gpu_time_reservation(st, rv, where, p):
    """RF1 (MSD1 A05A preparation, owner decision SD05-G2): GPU-job time is reserved only by GPU work.

    A stage without `resources.gpu` may reserve 0 GPU-job seconds (or omit them; a capped counter must still be listed
    at preflight) and then runs under its own wall timeout; a positive reservation there is mislabeling and is refused.
    A stage that declares `resources.gpu` must reserve a valid positive amount of at least 1 s: zero or a sub-second
    amount would otherwise become a 1-second runtime guard (`RuntimeMaxSec` is whole seconds, at least 1).
    Invalid values (negative, non-numeric, boolean, non-finite) are refused by the generic counter check."""
    if GPU_TIME not in rv:
        return
    v = rv[GPU_TIME]
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v < 0:
        return  # already reported as invalid
    if (st['resources'] or {}).get('gpu') is None:
        if v > 0:
            p.append(f'{where}.budget.reserve.{GPU_TIME}: {v!r} reserved by a stage without resources.gpu: GPU-job time '
                     'is reserved only by a stage that declares its GPU (resources.gpu); a CPU-only stage reserves 0 '
                     'and runs under its own timeouts.maxSeconds (RF1)')
    elif v < 1:
        p.append(f'{where}.budget.reserve.{GPU_TIME}: {v!r} for a GPU stage: a GPU stage reserves a positive amount '
                 'of at least 1 GPU-job second (its hard runtime guard; RF1)')


def _positive_or_none(v):
    return v is None or (isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0)


def _contracts(st, where, p):
    """Policy 2.0.0: checkpoint verification (F2) and the meaningful-progress contract (F5)."""
    ck = st.get('checkpoint')
    if ck is not None:
        if not isinstance(ck, dict) or not isinstance(ck.get('verify'), dict):
            p.append(f'{where}.checkpoint: {{"verify": {{"command": [...]}}}}')
        else:
            _argv(ck['verify'].get('command'), f'{where}.checkpoint.verify.command', p)
            t = ck['verify'].get('timeoutSeconds', 300)
            if not _positive_or_none(t) or t is None:
                p.append(f'{where}.checkpoint.verify.timeoutSeconds: a positive number')
            ck['verify']['timeoutSeconds'] = t
    pr = st['progress']
    for k in ('milestoneSeconds', 'startupSeconds', 'maxPhaseSeconds'):
        if not _positive_or_none(pr.get(k)):
            p.append(f'{where}.progress.{k}: a positive number of seconds or null')
    if pr.get('milestoneSeconds') is None and (pr.get('startupSeconds') or pr.get('maxPhaseSeconds')):
        p.append(f'{where}.progress.milestoneSeconds: required when startupSeconds or maxPhaseSeconds is set')
    needs = []
    if st['resume'] == 'continue':
        needs.append('resume "continue"')
        if ck is None:
            p.append(f'{where}.checkpoint.verify: required for resume "continue" (a continuation starts only from a '
                     'checkpoint that its stage verifier accepts; policy §4.2)')
    if (st['resources'] or {}).get('gpu') is not None:
        needs.append('a GPU stage')
    if st.get('budget') is not None:
        needs.append('a budgeted stage')
    if needs:
        why = ', '.join(needs)
        if pr.get('milestoneSeconds') is None:
            p.append(f'{where}.progress.milestoneSeconds: required for {why} (a monotonic milestone deadline; CPU and '
                     'log activity are not progress; policy §4.5)')
        if st['timeouts'].get('maxSeconds') is None:
            p.append(f'{where}.timeouts.maxSeconds: required for {why} (a maximum attempt duration)')

def _retry(r, where, p):
    if not isinstance(r.get('max'), int) or r['max'] < 0 or r['max'] > 10:
        p.append(f'{where}.max: an integer 0–10')
    b = r.get('backoffSeconds')
    if not isinstance(b, list) or not b or not all(isinstance(x, (int, float)) and x >= 0 for x in b):
        p.append(f'{where}.backoffSeconds: a non-empty list of seconds')
    elif max(b) > 3600:
        p.append(f'{where}.backoffSeconds: bounded (≤ 3600 s each)')
    for c in r.get('classes') or []:
        if c not in RETRYABLE and c != 'timeout':
            p.append(f'{where}.classes: {c!r} can never be retried automatically (only {", ".join(RETRYABLE)}, timeout)')


def manifest_sha256(m):
    return sha256_bytes(canonical(m).encode('utf-8'))


def resolve(m, path):
    return path if os.path.isabs(path) else os.path.join(m['workdir'], path)


def stage_by_id(m, sid):
    for s in m['stages']:
        if s['id'] == sid:
            return s
    raise KeyError(sid)
