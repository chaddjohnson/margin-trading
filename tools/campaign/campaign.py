#!/usr/bin/env python3
"""mt-campaign — persistent supervision of long-running, multi-stage work on Apollo (OPS01).

Policy: docs/research/CAMPAIGN_OPERATIONS.md. Reference: tools/campaign/README.md. Python 3 standard library only;
run it with any python3 from any shell (`python3 tools/campaign/campaign.py …`). Every command works from a fresh shell:
all state is on disk under the campaign root (default ~/.local/state/margin-trading/campaigns, MT_CAMPAIGN_ROOT or
--root overrides).

Operator commands
  init MANIFEST                 validate the manifest, pin it and a read-only tool snapshot, create the campaign
  preflight CAMPAIGN|MANIFEST   check every stage's executables, pins, memory, disk, GPU, budget, Git, the watchdog
  start CAMPAIGN                preflight, then start the supervisor unit (refused without a live watchdog)
  status [CAMPAIGN] [--json]    one campaign in detail, or every campaign under the root
  logs CAMPAIGN [--stage S] [--attempt N] [--supervisor | --watchdog] [-n LINES]
  events CAMPAIGN [-n N] [--kind K] [--json]
  pause CAMPAIGN [--now]        hold at the next stage boundary (--now: interrupt the running attempt; it is charged)
  stop CAMPAIGN                 interrupt the running attempt and stop the campaign (resumable only by `resume`)
  resume CAMPAIGN --note TEXT [--reset-retries]   continue after a pause, stop, blocker or failure (owner decision)
  reconcile CAMPAIGN            make sure an active campaign has its supervisor (after a host restart, for example)
  budget show|check|reserve|settle|acknowledge CAMPAIGN   the hard-cap ledger (2.0.0: strict values, incidents;
                                check exits 0 ok, 3 open incident, 4 corrupt ledger)
  handoff status|register|mark-delivered CAMPAIGN   the handoff ZIP: ready ≠ attached in the conversation (policy §16)
  notify-test [CAMPAIGN]        queue and deliver a test notification (local log; configured sinks if any)
  notify-deliver                one bounded delivery pass over every campaign's outbox (the watchdog runs it each pass)
  install-watchdog | uninstall-watchdog | watchdog-status
Internal (units call these)
  supervise CAMPAIGN · run-attempt --attempt-dir D -- ARGV · watchdog [--root R] · watchdog-transient …
Stage helpers
  helper progress … · helper seal FILE · helper git-push --repo R --branch B [--remote origin] [--evidence OUT]
  helper disk-admit --peak-gib X   inside a stage: may the next job/batch start? (0 yes, 77 no: stop at a safe point;
                                   2 invalid input — a negative, non-finite or non-numeric peak: stop as an integrity error)

Exit codes: 0 ok · 2 refused or invalid input · 3 budget refused / open incident / closed ledger · 4 ledger integrity ·
5 budget conflict · 77 disk admission refused. JSON input (manifests, ledgers, usage, progress) with a duplicate key is
invalid (policy 2.1.0).
"""
import argparse
import json
import os
import signal
import subprocess
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:  # `python3 -I` leaves the script's own directory out of sys.path
    sys.path.insert(0, HERE)

from campaignops import STATUS_SCHEMA, TOOL  # noqa: E402
from campaignops import budget as B  # noqa: E402
from campaignops import manifest as M  # noqa: E402
from campaignops import notify as N  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import supervisor as SUP  # noqa: E402
from campaignops import resources as R  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops import watchdog as W  # noqa: E402
from campaignops.store import ACTIVE, Store, campaigns, default_root  # noqa: E402
from campaignops.util import (GiB, age, append_jsonl, atomic_write_bytes, atomic_write_json, boot_id,  # noqa: E402
                              fmt_bytes, human_age, loads_strict, parse_size, read_json, read_jsonl, sha256_file,
                              ts_of, utcnow)

EXIT_REFUSED = 2
EXIT_BUDGET_REFUSED, EXIT_LEDGER, EXIT_CONFLICT, EXIT_DISK = 3, 4, 5, 77


def die(msg, code=EXIT_REFUSED):
    print(f'{TOOL}: {msg}', file=sys.stderr)
    sys.exit(code)


def store_of(args):
    root = os.path.abspath(args.root or default_root())
    st = Store(root, args.campaign)
    if not st.exists():
        die(f'no campaign {args.campaign!r} under {root}')
    return st


def refuse_if_critical(st, what):
    crit = (st.status() or {}).get('critical') or {}
    if crit.get('state') == 'unresolved':
        die(f'{st.cid}: {what} refused: unresolved critical state since {crit.get("since")} — {crit.get("why")} '
            f'(unit {crit.get("unit")}). Investigate that process; the watchdog records the resolution once it is '
            'gone. Nothing starts while it is critical.')


# =========================================================================================== init / preflight ======
def load_manifest_file(path):
    """A manifest file, strictly: duplicate keys and NaN/Infinity are invalid input (exit 2), then normalized."""
    try:
        with open(path, 'rb') as f:
            raw = loads_strict(f.read())
    except OSError as e:
        die(f'{path}: {e}')
    except ValueError as e:
        die(f'{path}: invalid JSON: {e}')
    try:
        return M.normalize(raw)
    except M.ManifestError as e:
        die(str(e))


def cmd_init(args):
    root = os.path.abspath(args.root or default_root())
    m = load_manifest_file(args.manifest)
    st = Store(root, m['campaign'])
    if st.exists():
        if M.manifest_sha256(st.manifest()) == M.manifest_sha256(m):
            print(f'campaign {m["campaign"]} already initialized with this manifest under {root}')
            return 0
        die(f'campaign {m["campaign"]} already exists under {root} with a different manifest: a changed assignment '
            'is a new campaign id (manifests are immutable)')
    os.makedirs(st.dir, exist_ok=True)
    digest, tool_dir = release.install(root)
    git = None
    try:
        head = subprocess.run(['/usr/bin/git', '-C', m['workdir'], 'rev-parse', 'HEAD'], capture_output=True,
                              text=True, timeout=30)
        if head.returncode == 0:
            br = subprocess.run(['/usr/bin/git', '-C', m['workdir'], 'symbolic-ref', '--short', '-q', 'HEAD'],
                                capture_output=True, text=True, timeout=30).stdout.strip()
            dirty = subprocess.run(['/usr/bin/git', '-C', m['workdir'], 'status', '--porcelain', '--untracked-files=no'],
                                   capture_output=True, text=True, timeout=60).stdout.strip()
            git = {'head': head.stdout.strip(), 'branch': br or None, 'trackedChanges': bool(dirty)}
    except (OSError, subprocess.TimeoutExpired):
        pass
    atomic_write_json(st.p('manifest.json'), m, mode=0o444)
    B.init_witness(st.dir)  # policy 2.1.0: the ledger is witnessed from birth (before the identity names it)
    ident = {'campaign': m['campaign'], 'manifestSha256': M.manifest_sha256(m), 'ledgerWitness': 1,
             'manifestSource': os.path.abspath(args.manifest), 'manifestSourceSha256': sha256_file(args.manifest),
             'toolDigest': digest, 'toolDir': tool_dir, 'python': os.path.realpath(sys.executable),
             'pythonVersion': sys.version.split()[0], 'env': {'PATH': os.environ.get('PATH', '/usr/bin:/bin'),
                                                               'HOME': os.path.expanduser('~')},
             'git': git, 'host': os.uname().nodename, 'bootId': boot_id(), 'created': utcnow(), 'root': root}
    atomic_write_json(st.p('identity.json'), ident, mode=0o444)
    status = {'schema': STATUS_SCHEMA, 'campaign': m['campaign'], 'state': 'created', 'stateReason': 'initialized',
              'stateAt': utcnow(), 'current': None, 'control': {}, 'counters': {}, 'bootId': boot_id(),
              'stages': {s['id']: {'state': 'pending', 'attempts': [], 'retriesUsed': 0} for s in m['stages']}}
    atomic_write_json(st.p('status.json'), status)
    st.event('campaign-init', manifestSha256=ident['manifestSha256'], toolDigest=digest, git=git,
             stages=[s['id'] for s in m['stages']])
    print(f'initialized {m["campaign"]} under {root}\n  manifest sha256 {ident["manifestSha256"]}\n'
          f'  tool snapshot {tool_dir} ({digest[:16]})\n  stages: {", ".join(s["id"] for s in m["stages"])}\n'
          f'next: {TOOL} preflight {m["campaign"]}  then  {TOOL} start {m["campaign"]}')
    return 0


def preflight(m, root, ident=None):
    """[(level, check, detail)] with level OK | WARN | ERROR."""
    out = []

    def add(level, check, detail=''):
        out.append((level, check, detail))
    um = S.user_manager_state()
    add('OK' if um in ('running', 'degraded') else 'ERROR', 'systemd user manager', um)
    lg = S.linger()
    add('OK' if lg == 'yes' else 'WARN', 'linger', f'Linger={lg}' + ('' if lg == 'yes' else
                                                                       ': units stop at logout — enable it'))
    if ident:
        ok = os.path.exists(os.path.join(ident['toolDir'], 'campaign.py'))
        if ok:
            ok = release.verify(ident['toolDir']) == ident['toolDigest']
        add('OK' if ok else 'ERROR', 'tool snapshot', f'{ident["toolDir"]}')
        add('OK' if os.access(ident['python'], os.X_OK) else 'ERROR', 'python', ident['python'])
    host = R.host_memory()
    reserve = parse_size(m['resources']['hostMemoryReserve'])
    slice_max = parse_size(m['units']['sliceMemoryMax'])
    add('OK' if slice_max <= host['totalBytes'] - reserve else 'ERROR', 'work slice MemoryMax',
        f'{m["units"]["sliceMemoryMax"]} vs host {fmt_bytes(host["totalBytes"])} − reserve {fmt_bytes(reserve)}')
    bad = M.disk_limits_problem(m['resources'])
    if bad:
        add('ERROR', 'disk limits', f'invalid input: {bad}')
        return out
    lvl, d = R.disk_level(m['resources']['diskPath'], m['resources']['diskReserveGiB'], m['resources']['diskWarnGiB'])
    add({'OK': 'OK', 'WARN': 'WARN', 'STOP': 'ERROR'}[lvl], 'disk',
        f'{fmt_bytes(d["availableBytes"])} available on {d["mount"]} (reserve {m["resources"]["diskReserveGiB"]} GiB, '
        f'warning {m["resources"]["diskWarnGiB"]} GiB)')
    gpu_needed = any(s.get('resources', {}).get('gpu') for s in m['stages'] if s['kind'] == 'command')
    gs = R.gpu_state() if gpu_needed else None
    caps = m['budget']['caps']
    for s in m['stages']:
        sid = s['id']
        if s['kind'] == 'gate':
            add('OK', f'{sid}: gate', f'{s["gate"]}; {len(s.get("deliverables") or [])} deliverable(s)')
            continue
        for what, argv in [('command', s['command']), ('resumeCommand', s.get('resumeCommand'))] + \
                [(f'precondition {p.get("name", i)}', p['command']) for i, p in enumerate(s['preconditions'])] + \
                [('verify', (s.get('verify') or {}).get('command'))]:
            if not argv:
                continue
            exe = argv[0]
            ok = os.path.isfile(exe) and os.access(exe, os.X_OK)
            add('OK' if ok else 'ERROR', f'{sid}: {what} executable', exe)
        for x in s['inputs']:
            pth = M.resolve(m, x['path'])
            if not os.path.exists(pth):
                add('ERROR', f'{sid}: pinned input', f'{pth} missing')
            elif sha256_file(pth) != x['sha256']:
                add('ERROR', f'{sid}: pinned input', f'{pth} sha256 differs from the pin')
            else:
                add('OK', f'{sid}: pinned input', pth)
        res = s['resources']
        steps = [res] + [{**res, **st_} for st_ in s['memoryRetry']]
        for i, r in enumerate(steps):
            mx = parse_size(r['memoryMax'])
            ok = mx <= slice_max and mx <= host['totalBytes'] - reserve
            add('OK' if ok else 'ERROR', f'{sid}: memory' + (f' step {i}' if i else ''),
                f'MemoryHigh {r["memoryHigh"]} / MemoryMax {r["memoryMax"]} / heap {r.get("heapMiB")} MiB')
        bad = M.disk_peak_problem(res.get('diskPeakGiB', 0))
        if bad:
            add('ERROR', f'{sid}: disk peak', f'invalid input: {bad}')
            continue
        peak = res['diskPeakGiB'] * GiB if res.get('diskPeakGiB') else 0
        if peak:
            ok = d['availableBytes'] - peak >= m['resources']['diskReserveGiB'] * GiB
            add('OK' if ok else 'ERROR', f'{sid}: disk peak', f'{res["diskPeakGiB"]} GiB declared')
        if res.get('gpu'):
            if gs is None:
                add('ERROR', f'{sid}: GPU', 'no GPU answers (nvidia-smi): GPU stages never fall back to the CPU')
            else:
                need = res['gpu']['vramMiB'] + m['resources']['gpuHeadroomMiB']
                add('OK' if need <= gs['totalMiB'] else 'ERROR', f'{sid}: GPU',
                    f'{res["gpu"]["vramMiB"]} MiB + headroom {m["resources"]["gpuHeadroomMiB"]} MiB of '
                    f'{gs["totalMiB"]} MiB ({gs.get("name") or gs.get("uuid")})')
        if s.get('budget'):
            rv = s['budget']['reserve']
            missing = [k for k in caps if k not in rv]
            over = [k for k, v in rv.items() if k in caps and v > caps[k]]
            add('ERROR' if missing or over else 'OK', f'{sid}: budget reservation',
                (f'missing capped counters {missing} (would fail closed) ' if missing else '') +
                (f'reservation above the cap: {over}' if over else str(rv)))
        if s['timeouts'].get('maxSeconds') is None and not s.get('budget'):
            add('WARN', f'{sid}: hard duration', 'no maxSeconds and no budget reservation: only the stall '
                                                  'detector bounds it')
    if m.get('git'):
        g = m['git']
        repo = g.get('repo') or m['workdir']
        br = subprocess.run(['/usr/bin/git', '-C', repo, 'symbolic-ref', '--short', '-q', 'HEAD'], capture_output=True,
                            text=True, timeout=30).stdout.strip()
        add('OK' if br == g['requireBranch'] else 'ERROR', 'git branch', f'{repo} on {br!r}, required '
                                                                          f'{g["requireBranch"]!r}')
    if m.get('forecast'):
        add('OK', 'forecast', 'binding rule declared' if m['forecast'].get('binding') else 'advisory')
    wd_age, w = W.watchdog_age(root)
    interval = m['monitor']['watchdogIntervalSeconds']
    ok = wd_age is not None and wd_age <= 3 * interval + 30
    add('OK' if ok else 'ERROR', 'watchdog', f'last pass {human_age(wd_age)} ago under {root}' if w else
        f'no watchdog pass under {root}: {TOOL} install-watchdog')
    return out


def print_preflight(rows):
    for level, check, detail in rows:
        print(f'  {level:5}  {check:38} {detail}')
    errors = [r for r in rows if r[0] == 'ERROR']
    print(f'preflight: {len(errors)} error(s), {len([r for r in rows if r[0] == "WARN"])} warning(s)')
    return errors


def cmd_preflight(args):
    root = os.path.abspath(args.root or default_root())
    if os.path.isfile(args.target):
        m = load_manifest_file(args.target)
        ident = None
    else:
        st = Store(root, args.target)
        if not st.exists():
            die(f'{args.target} is neither a manifest file nor a campaign under {root}')
        m, ident = st.manifest(), st.identity()
    errors = print_preflight(preflight(m, root, ident))
    return 1 if errors else 0


# =========================================================================================== start / control ======
def wait_heartbeat(st, timeout=20):
    t0 = time.time()
    while time.time() - t0 < timeout:
        hb = st.read_heartbeat()
        s = st.status()
        if hb and (ts_of(hb['t']) or 0) >= t0 - 1:
            return hb
        if s and s.get('state') not in ACTIVE:
            return None
        time.sleep(0.5)
    return None


def cmd_start(args):
    from campaignops.supervisor import launch_supervisor
    st = store_of(args)
    s = st.status()
    refuse_if_critical(st, 'start')
    if s['state'] != 'created':
        die(f'{st.cid} is {s["state"]}: `start` is only for a new campaign (use `resume` or `status`)')
    rows = preflight(st.manifest(), st.root, st.identity())
    if args.without_watchdog:
        rows = [r if r[1] != 'watchdog' else ('WARN', 'watchdog', r[2] + ' — waived by --without-watchdog (test '
                                              'fixtures only)') for r in rows]
    errors = print_preflight(rows)
    if errors:
        die('preflight failed: not started (fix the errors above; nothing was launched)')

    def fn(x):
        x['state'] = 'running'
        x['stateReason'] = 'started'
        x['stateAt'] = utcnow()
        x['startedAt'] = utcnow()
        x['control'] = {}
        x['withoutWatchdog'] = bool(args.without_watchdog)
    st.update(fn)
    st.event('campaign-started', by=os.environ.get('USER', 'owner'), withoutWatchdog=bool(args.without_watchdog),
             preflight=[list(r) for r in rows])
    r = launch_supervisor(st, 'start')
    hb = wait_heartbeat(st)
    print(f'{st.cid}: supervisor {r}; heartbeat {"seen" if hb else "not yet seen"}')
    print(f'watch: {TOOL} status {st.cid}')
    return 0


def ensure_supervisor(st, reason):
    from campaignops.supervisor import launch_supervisor
    s = st.status()
    if s['state'] in ACTIVE:
        return launch_supervisor(st, reason)
    return 'not-needed'


def cmd_pause(args):
    st = store_of(args)
    s = st.status()
    if s['state'] not in ACTIVE:
        print(f'{st.cid} is {s["state"]}: nothing to pause')
        return 0
    st.update(lambda x: x.setdefault('control', {}).update(
        {'pause': {'by': os.environ.get('USER', 'owner'), 'at': utcnow(), 'now': bool(args.now), 'note': args.note}}))
    st.event('owner-pause', now=bool(args.now), note=args.note)
    r = ensure_supervisor(st, 'owner pause')
    when = 'now: the running attempt is interrupted' if args.now else 'at the next stage boundary'
    print(f'{st.cid}: pause requested ({when}); supervisor {r}')
    return 0


def cmd_stop(args):
    st = store_of(args)
    s = st.status()
    if s['state'] == 'complete':
        die(f'{st.cid} is complete at its gate: nothing to stop')
    if s['state'] not in ACTIVE:
        cur = s.get('current')
        refuse_if_critical(st, 'stop of an unverified unit')
        if cur:  # an attempt left running while no supervisor drives the campaign (e.g. after a fail-closed stop)
            att = s['stages'][cur['stage']]['attempts'][-1]
            p = S.show(att['unit'])
            if S.is_running(p) and p.get('InvocationID') == att.get('invocationId'):
                st.update(lambda x: x['stages'][cur['stage']]['attempts'][-1].update(
                    {'stopReason': 'owner-stop', 'stopRequestedAt': utcnow()}))
                S.stop(att['unit'], timeout=300)
                st.event('stop-requested', stage=cur['stage'], attempt=att['attempt'], unit=att['unit'],
                         reason='owner-stop', note='no supervisor was running: stopped by the stop command')

        def fn(x):
            x['state'] = 'stopped'
            x['stateReason'] = f'owner stop while {s["state"]}' + (f': {args.note}' if args.note else '')
            x['stateAt'] = utcnow()
        st.update(fn)
        st.event('owner-stop', note=args.note, previous=s['state'])
        print(f'{st.cid}: stopped (it was {s["state"]}; nothing was running)')
        return 0
    st.update(lambda x: x.setdefault('control', {}).update(
        {'stop': {'by': os.environ.get('USER', 'owner'), 'at': utcnow(), 'note': args.note}}))
    st.event('owner-stop', note=args.note, previous=s['state'])
    r = ensure_supervisor(st, 'owner stop')
    print(f'{st.cid}: stop requested (the running attempt, if any, is interrupted and charged); supervisor {r}')
    return 0


def cmd_resume(args):
    from campaignops.supervisor import launch_supervisor
    st = store_of(args)
    s = st.status()
    if s['state'] == 'complete':
        die(f'{st.cid} is complete at its gate: a later assignment is a new campaign, never a resume')
    if s['state'] == 'created':
        die(f'{st.cid} was never started: use `start`')
    refuse_if_critical(st, 'resume')
    if (s.get('safeStop') or {}).get('phase') in ('grace', 'terminating', 'killing'):
        die(f'{st.cid}: resume refused while the watchdog brings an unsupervised attempt to a safe stop '
            f'({s["safeStop"]["phase"]}); wait for safe-stop-complete')
    if s['state'] in ACTIVE:
        r = launch_supervisor(st, 'resume of an active campaign')
        print(f'{st.cid} is already {s["state"]}; supervisor {r}')
        return 0
    if s['state'] in ('failed', 'blocked') and not args.note:
        die(f'{st.cid} is {s["state"]} ({s.get("stateReason")}): resuming is an owner decision — give --note with '
            'the reason (what was checked or fixed)')
    prev = s['state']

    def fn(x):
        x['control'] = {}
        for sid, ss in x['stages'].items():
            if ss['state'] in ('failed', 'blocked', 'stopped', 'paused', 'waiting', 'retry-wait'):
                ss['state'] = 'pending'
                ss.pop('nextAttemptAt', None)
                ss.pop('waitingSince', None)
                ss.pop('nextAdmissionAt', None)
                if ss.get('reason'):
                    ss.setdefault('previousReasons', []).append(ss.pop('reason'))
            if args.reset_retries and ss['state'] != 'complete':
                ss['retryEpoch'] = len(ss['attempts'])
        cleared = {k: x.pop(k) for k in ('diskStop', 'forecastStop', 'safeStop') if x.get(k)}
        x['state'] = 'running'
        x['stateReason'] = f'owner resume from {prev}' + (f': {args.note}' if args.note else '')
        x['stateAt'] = utcnow()
        x.setdefault('counters', {})['ownerResumes'] = x.get('counters', {}).get('ownerResumes', 0) + 1
        if cleared:
            x.setdefault('clearedOnResume', []).append({'at': utcnow(), **cleared})
    st.update(fn)
    st.event('owner-resume', previous=prev, note=args.note, resetRetries=bool(args.reset_retries))
    r = launch_supervisor(st, f'owner resume from {prev}')
    hb = wait_heartbeat(st)
    print(f'{st.cid}: resumed from {prev}; supervisor {r}; heartbeat {"seen" if hb else "not yet seen"}')
    return 0


def cmd_reconcile(args):
    st = store_of(args)
    refuse_if_critical(st, 'reconcile')
    s = st.status()
    r = ensure_supervisor(st, 'reconcile command')
    print(f'{st.cid} is {s["state"]}: supervisor {r}')
    return 0


# =========================================================================================== status / logs =========
def show_or_unknown(unit):
    """Unit properties for display; a failed read is shown as unknown, never as a stopped unit (SD05 F1)."""
    try:
        return S.show(unit)
    except S.SystemdError as e:
        return {'ActiveState': f'unknown (properties could not be read: {str(e)[:120]})'}


def campaign_view(st):
    m, ident, s = st.manifest(), st.identity(), st.status()
    sup = show_or_unknown(st.supervisor_unit())
    hb = st.read_heartbeat()
    wd_age, w = W.watchdog_age(st.root)
    view = {'campaign': st.cid, 'root': st.root, 'state': s['state'], 'stateReason': s.get('stateReason'),
            'stateAt': s.get('stateAt'), 'manifestSha256': ident['manifestSha256'], 'toolDigest': ident['toolDigest'],
            'git': ident.get('git'),
            'supervisor': {'unit': st.supervisor_unit(), 'activeState': sup.get('ActiveState'),
                           'result': sup.get('Result'), 'mainPid': sup.get('MainPID'),
                           'heartbeatAt': (hb or {}).get('t'), 'heartbeatAgeSeconds': age((hb or {}).get('t'))},
            'watchdog': {'lastPassAt': (w or {}).get('t'), 'ageSeconds': wd_age, 'linger': (w or {}).get('linger')},
            'counters': s.get('counters', {}), 'lastFailure': s.get('lastFailure'), 'control': s.get('control'),
            'stages': [], 'current': None, 'budget': None, 'forecast': s.get('forecast'),
            'notifications': N.summary(st.dir), 'terminal': s.get('terminal'),
            'diskStop': s.get('diskStop'), 'forecastStop': s.get('forecastStop'), 'critical': s.get('critical'),
            'safeStop': s.get('safeStop'), 'supervisorLaunch': s.get('supervisorLaunch'),
            'supervision': s.get('supervision'), 'enumeration': s.get('enumeration'),
            'handoff': handoff_state(st), 'budgetState': None}
    for x in m['stages']:
        ss = s['stages'][x['id']]
        view['stages'].append({'id': x['id'], 'kind': x['kind'], 'state': ss['state'], 'attempts': len(ss['attempts']),
                               'retriesUsed': ss.get('retriesUsed', 0), 'memoryStep': ss.get('memoryStep', 0),
                               'completedAt': ss.get('completedAt'), 'nextAttemptAt': ss.get('nextAttemptAt'),
                               'reason': ss.get('reason'),
                               'lastOutcome': (ss['attempts'][-1].get('outcome') or {}).get('class')
                               if ss['attempts'] else None})
    cur = s.get('current')
    if cur:
        att = s['stages'][cur['stage']]['attempts'][-1]
        p = show_or_unknown(att['unit'])
        cg = R.cgroup_sample(att.get('controlGroup') or p.get('ControlGroup')) or {}
        view['current'] = {'stage': cur['stage'], 'attempt': cur['attempt'], 'unit': att['unit'],
                           'activeState': p.get('ActiveState'), 'mainPid': p.get('MainPID'),
                           'invocationId': att.get('invocationId'), 'startedAt': att.get('startedAt'),
                           'progress': att.get('progress'), 'lastProgressAt': att.get('lastProgressAt'),
                           'memoryCurrent': cg.get('memoryCurrent'), 'memoryPeak': cg.get('memoryPeak'),
                           'memoryMax': cg.get('memoryMax'), 'cpuUsageUsec': cg.get('cpuUsageUsec'),
                           'heapMiB': att.get('heapMiB'), 'runtimeMaxSec': att.get('runtimeMaxSec'),
                           'stopReason': att.get('stopReason')}
    b = B.Budget.for_campaign(st.dir)
    if b.caps or os.path.exists(b.path):
        state, detail = b.check()
        view['budgetState'] = {'state': state, 'detail': detail}
        if state != 'corrupt':
            view['budget'] = b.totals()
    return view


def print_view(v):
    print(f'campaign {v["campaign"]}  —  {v["state"].upper()}  ({v["stateReason"]})  since {v["stateAt"]}')
    sp = v['supervisor']
    print(f'  supervisor  {sp["unit"]}: {sp["activeState"]} (pid {sp["mainPid"]}), heartbeat '
          f'{human_age(sp["heartbeatAgeSeconds"])} ago')
    wd = v['watchdog']
    print(f'  watchdog    last pass {human_age(wd["ageSeconds"])} ago; linger {wd["linger"]}')
    sv = v.get('supervision') or {}
    if sv.get('failingSince'):
        print(f'  supervision DEGRADED: {sv.get("failures")} consecutive failed watchdog check(s) of this campaign since '
              f'{sv["failingSince"]} (last {sv.get("lastFailureAt")}: {sv.get("lastError")}); escalation to the '
              f'critical state at {sv.get("boundSeconds")} s' + (f' — escalated {sv["escalatedAt"]}'
                                                                 if sv.get('escalatedAt') else '')
              + f'; last successful check {sv.get("lastSuccessAt") or "never"}')
    elif sv.get('lastSuccessAt'):
        print(f'  supervision last successful watchdog check {human_age(age(sv["lastSuccessAt"]))} ago')
    en = v.get('enumeration') or {}
    if en.get('failingSince'):
        print(f'  units       UNKNOWN: {en.get("failures")} failed listing(s) of this campaign\'s units since '
              f'{en["failingSince"]} ({en.get("where")}; last: {en.get("lastError")}); nothing is admitted or '
              f'published until one succeeds; critical at {en.get("boundSeconds")} s')
    g = v.get('git') or {}
    print(f'  identity    manifest {v["manifestSha256"][:16]}…  tool {v["toolDigest"][:16]}…  git '
          f'{(g.get("head") or "—")[:12]} {g.get("branch") or ""}')
    c = v['current']
    if c:
        pr = c.get('progress') or {}
        print(f'  current     {c["stage"]} attempt {c["attempt"]}  unit {c["unit"]} {c["activeState"]} '
              f'(pid {c["mainPid"]})  started {c["startedAt"]}')
        print(f'              progress {pr.get("done", "—")}/{pr.get("total", "—")} {pr.get("unit") or ""}  last progress '
              f'{human_age(age(c.get("lastProgressAt")))} ago  memory {fmt_bytes(c.get("memoryCurrent"))} (peak '
              f'{fmt_bytes(c.get("memoryPeak"))}, max {fmt_bytes(c.get("memoryMax"))})  heap {c.get("heapMiB")} MiB'
              + (f'  stopping: {c["stopReason"]}' if c.get('stopReason') else ''))
    print('  stages')
    for x in v['stages']:
        extra = x['completedAt'] or x['nextAttemptAt'] or ''
        print(f'    {x["id"]:20} {x["state"]:11} attempts {x["attempts"]}  retries {x["retriesUsed"]}  '
              f'mem-step {x["memoryStep"]}  last {x["lastOutcome"] or "—":12} {extra}'
              + (f'\n{"":36}{x["reason"]}' if x.get('reason') else ''))
    if v.get('critical'):
        cr = v['critical']
        print(f'  CRITICAL    {cr.get("state")}: {cr.get("why")} (unit {cr.get("unit")}, since {cr.get("since")}'
              + (f', resolved {cr.get("resolvedAt")}' if cr.get('resolvedAt') else '') + ')')
    if v.get('safeStop'):
        ss = v['safeStop']
        print(f'  safe stop   {ss.get("phase")}: {ss.get("stage")} attempt {ss.get("attempt")} ({ss.get("why")})'
              + (f' — {ss.get("method")}' if ss.get('method') else ''))
    if v['budget']:
        b = v['budget']
        for k, cap in b['caps'].items():
            print(f'  budget      {k}: spent {b["spent"].get(k, 0):g} + reserved {b["reserved"].get(k, 0):g} of cap '
                  f'{cap:g} (remaining {b["remaining"][k]:g})')
        for i in b.get('incidents') or []:
            print(f'  budget      OPEN INCIDENT {i["id"]}: {i["reason"]} — {i.get("detail", "")} (acknowledge after '
                  'review: budget acknowledge)')
    if (v.get('budgetState') or {}).get('state') == 'corrupt':
        print(f'  budget      LEDGER CORRUPT: {v["budgetState"]["detail"]} (fail closed; never repaired automatically)')
    if v['forecast']:
        f = v['forecast']
        print(f'  forecast    projected {f["projectedSeconds"] / 3600:.3f} h (best {f["bestProjectedSeconds"] / 3600:.3f} '
              f'h) advice {f["advice"]}; drift eval {f["drift"]["evaluation"]:.3f} overhead '
              f'{f["drift"]["overhead"]:.3f}')
    if v['lastFailure']:
        lf = v['lastFailure']
        print(f'  last failure {lf.get("at")} {lf.get("stage")} {lf.get("class")}: {lf.get("detail")}')
    n = v['notifications']
    print(f'  notifications queued {n["queued"]} sent {n["sent"]} delivery-errors {n["deliveryErrors"]} '
          f'rate-limited {n["rateLimited"]} pending {n["pending"]}')
    if v['terminal']:
        print(f'  terminal    {v["terminal"]["gate"]} at {v["terminal"]["at"]}: '
              f'{len(v["terminal"]["deliverables"])} deliverable(s) verified')
    if v.get('handoff'):
        print(f'  handoff     {handoff_line(v["handoff"])}')
    hint = {'running': 'nothing to do', 'retry-wait': 'automatic recovery scheduled', 'waiting': 'waiting for a resource',
            'paused': 'resume when ready', 'stopped': 'resume or leave', 'blocked': 'owner decision needed, then '
            'resume --note', 'failed': 'diagnose (logs, events), then resume --note', 'complete': 'owner review at the '
            'gate; start nothing automatically', 'created': 'preflight, then start'}.get(v['state'], '')
    if (v.get('critical') or {}).get('state') == 'unresolved':
        hint = 'CRITICAL: a human must investigate the unverified unit; nothing starts until it is gone'
    elif (v.get('supervision') or {}).get('failingSince') or (v.get('enumeration') or {}).get('failingSince'):
        hint = ('DEGRADED: the campaign\'s units cannot be checked (systemctl --user: is the user manager answering?);'
                ' nothing new starts while it is unknown, and it escalates to the critical state at its bound')
    elif (v.get('handoff') or {}).get('state') == 'ready-not-attached':
        hint += '; attach the handoff ZIP in the conversation, then handoff mark-delivered'

    print(f'  next        {hint}')


def cmd_status(args):
    root = os.path.abspath(args.root or default_root())
    if not args.campaign:
        rows = []
        for cid in campaigns(root):
            st = Store(root, cid)
            s = st.status() or {}
            hb = st.read_heartbeat()
            rows.append({'campaign': cid, 'state': s.get('state'), 'reason': s.get('stateReason'),
                         'current': s.get('current'), 'heartbeatAgeSeconds': age((hb or {}).get('t')),
                         'degraded': [k for k in ('supervision', 'enumeration')
                                      if (s.get(k) or {}).get('failingSince')]})
        wd_age, w = W.watchdog_age(root)
        if args.json:
            print(json.dumps({'root': root, 'watchdogAgeSeconds': wd_age, 'campaigns': rows}, indent=1))
            return 0
        print(f'root {root}; watchdog last pass {human_age(wd_age)} ago')
        for r in rows:
            cur = r['current'] or {}
            print(f'  {r["campaign"]:32} {r["state"] or "?":10} {cur.get("stage", ""):14} heartbeat '
                  f'{human_age(r["heartbeatAgeSeconds"])}  '
                  + (f'DEGRADED ({", ".join(r["degraded"])}) ' if r['degraded'] else '') + f'{r["reason"] or ""}')
        if not rows:
            print('  (no campaigns)')
        return 0
    st = store_of(args)
    v = campaign_view(st)
    if args.json:
        print(json.dumps(v, indent=1, default=str))
    else:
        print_view(v)
    return 0


def tail(path, n):
    try:
        with open(path, 'rb') as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - 256 * 1024))
            lines = f.read().decode('utf-8', 'replace').splitlines()
        return lines[-n:]
    except OSError as e:
        return [f'({e})']


def cmd_logs(args):
    st = store_of(args)
    s = st.status()
    if args.watchdog:
        path = os.path.join(st.root, 'watchdog.log.txt')
    elif args.supervisor:
        path = st.p('supervisor.log.txt')
    else:
        sid = args.stage or (s.get('current') or {}).get('stage')
        if not sid:
            sid = next((x for x in reversed(list(s['stages'])) if s['stages'][x]['attempts']), None)
        if not sid:
            die('no attempt has run yet')
        n = args.attempt or len(s['stages'][sid]['attempts'])
        path = os.path.join(st.attempt_dir(sid, n), 'output.txt')
    print(f'==> {path} <==')
    for ln in tail(path, args.lines):
        print(ln)
    return 0


def cmd_events(args):
    st = store_of(args)
    recs = read_jsonl(st.p('events.jsonl'))[0]
    if args.kind:
        recs = [r for r in recs if r.get('kind') == args.kind]
    recs = recs[-args.n:]
    for r in recs:
        if args.json:
            print(json.dumps(r))
        else:
            rest = {k: v for k, v in r.items() if k not in ('t', 'campaign', 'kind', 'traceback', 'preflight')}
            print(f'{r["t"]}  {r["kind"]:28} {json.dumps(rest, default=str)[:300]}')
    return 0


# =========================================================================================== internal ==============
def cmd_supervise(args):
    from campaignops.supervisor import Supervisor
    st = store_of(args)

    def on_term(signum, _frame):
        raise SystemExit(128 + signum)
    signal.signal(signal.SIGTERM, on_term)
    signal.signal(signal.SIGHUP, on_term)
    try:
        return Supervisor(st).run()
    except SystemExit as e:
        try:
            st.event('supervisor-terminated', code=e.code, pid=os.getpid())
        except Exception:
            pass
        raise


def cmd_run_attempt(args):
    from campaignops.attempt import run_attempt
    argv = args.argv[1:] if args.argv and args.argv[0] == '--' else args.argv
    if not argv:
        die('run-attempt: no command')
    run_attempt(args.attempt_dir, argv)


def cmd_watchdog(args):
    root = os.path.abspath(args.root or default_root())
    rec = W.run_pass(root, launch=not args.dry_run)
    print(json.dumps({'t': rec.get('t'), 'actions': rec.get('actions'), 'skipped': rec.get('skipped')}), flush=True)
    return 0


def cmd_watchdog_transient(args):
    """A transient watchdog timer on a (test) root: acceptance fixtures only. Production uses install-watchdog."""
    root = os.path.abspath(args.root)
    os.makedirs(root, exist_ok=True)
    digest, tool_dir = release.install(root)
    unit = args.unit
    if not M.UNIT_WORD.match(unit.replace('-', '_')):
        die('bad unit name')
    if args.stop:
        S._run([S.SYSTEMCTL, '--user', 'stop', f'{unit}.timer', f'{unit}.service'], check=False)
        S.reset_failed(f'{unit}.service')
        S.reset_failed(f'{unit}.timer')
        print(f'stopped {unit}.timer')
        return 0
    S.launch_timer(unit, [os.path.realpath(sys.executable), '-I', '-B', os.path.join(tool_dir, 'campaign.py'),
                          'watchdog', '--root', root], interval_s=args.interval, first_s=1,
                   env={'MT_CAMPAIGN_ROOT': root, 'PATH': os.environ.get('PATH', '/usr/bin:/bin'),
                        'HOME': os.path.expanduser('~'), 'MT_WATCHDOG_UNIT': f'{unit}.service',
                        **({'MT_CAMPAIGN_TEST_BOOT_ID': os.environ['MT_CAMPAIGN_TEST_BOOT_ID']}
                           if os.environ.get('MT_CAMPAIGN_TEST_BOOT_ID') else {}),
                        **({'MT_CAMPAIGN_NOTIFY_CONFIG': os.environ['MT_CAMPAIGN_NOTIFY_CONFIG']}
                           if os.environ.get('MT_CAMPAIGN_NOTIFY_CONFIG') else {}),
                        **({'MT_CAMPAIGN_TEST_DISK_FILE': os.environ['MT_CAMPAIGN_TEST_DISK_FILE']}
                           if os.environ.get('MT_CAMPAIGN_TEST_DISK_FILE') else {}),
                        **({'MT_CAMPAIGN_TEST_FAULTS': os.environ['MT_CAMPAIGN_TEST_FAULTS']}
                           if os.environ.get('MT_CAMPAIGN_TEST_FAULTS') else {})},
                   log=os.path.join(root, 'watchdog.log.txt'), description=f'mt-campaign transient watchdog {root}',
                   slice_name=args.slice)
    print(f'started {unit}.timer every {args.interval} s on {root} (snapshot {digest[:16]})')
    return 0


def cmd_install_watchdog(args):
    root = os.path.abspath(args.root or default_root())
    digest, tool_dir = release.install(root)
    paths = W.install(os.path.realpath(sys.executable), os.path.join(tool_dir, 'campaign.py'), root,
                      os.environ.get('PATH', '/usr/bin:/bin'), args.interval)
    print(f'installed and enabled {W.UNIT}.timer (every {args.interval} s, OnBootSec=60s) running snapshot '
          f'{digest[:16]} on {root}')
    for p in paths.values():
        print(f'  {p}')
    lg = S.linger()
    if lg != 'yes':
        print(f'WARNING: Linger={lg}: the watchdog stops at logout and does not start at boot until '
              '`loginctl enable-linger` is set (an owner decision)')
    return 0


def cmd_uninstall_watchdog(args):
    removed = W.uninstall()
    print('removed: ' + (', '.join(removed) or 'nothing'))
    return 0


def cmd_watchdog_status(args):
    root = os.path.abspath(args.root or default_root())
    st = W.installed_state()
    wd_age, w = W.watchdog_age(root)
    print(json.dumps({'installed': st, 'root': root, 'lastPassAgeSeconds': wd_age, 'lastPass': w,
                      'linger': S.linger()}, indent=1, default=str))
    return 0


# =========================================================================================== budget / notify ======
def _parse_number(raw):
    try:
        return int(raw)
    except ValueError:
        pass
    try:
        return float(raw)
    except ValueError:
        return None


def _amounts(pairs, counters, strict):
    """--amount counter=value pairs → (amounts, conflicts). strict (reserve): any invalid value or a counter given twice
    refuses the request (exit 2, nothing recorded). Not strict (settle): an unparsable value is passed through as text,
    which the ledger records as malformed telemetry; a counter given more than once is a conflict (all its values are
    kept: the ledger records malformed telemetry charged at least the largest valid one, and the CLI exits 2)."""
    out, seen = {}, {}
    for p in pairs or []:
        if '=' in p:
            seen.setdefault(p.split('=', 1)[0], []).append(p.split('=', 1)[1])
    dups = {k: v for k, v in seen.items() if len(v) > 1}
    if strict and dups:
        die('--amount: ' + '; '.join(f'{k} given {len(v)} times ({", ".join(map(repr, v))})' for k, v in dups.items())
            + ': a counter is stated once (nothing was recorded)')
    conflicts = {}
    for p in pairs or []:
        if '=' not in p:
            die(f'--amount {p!r}: expected counter=value')
        k, raw = p.split('=', 1)
        if not k.isidentifier():
            die(f'--amount {p!r}: bad counter name')
        v = _parse_number(raw.strip())
        if strict:
            nv = B.check_value(k, v, counters) if v is not None else None
            if nv is None:
                die(f'--amount {k}={raw!r}: not a valid amount (a finite, non-negative number; an integer for an '
                    'integer counter; never a boolean, NaN or infinity)')
            out[k] = nv
        else:
            out[k] = raw if v is None else v
            if k in dups:
                conflicts.setdefault(k, []).append(raw if v is None else v)
    return out, conflicts


def cmd_budget(args):
    st = store_of(args)
    try:
        b = B.Budget.for_campaign(st.dir)
    except (B.BudgetConfigError, ValueError) as e:
        die(f'budget configuration: {e}')
    stage = args.stage or os.environ.get('MT_STAGE')
    attempt = args.attempt if args.attempt is not None else (int(os.environ['MT_ATTEMPT'])
                                                             if os.environ.get('MT_ATTEMPT', '').isdigit() else None)
    try:
        if args.action == 'show':
            print(json.dumps(b.totals(), indent=1))
            return 0
        if args.action == 'check':
            state, detail = b.check()
            print(json.dumps({'state': state, 'detail': detail}))
            return {'ok': 0, 'incident': EXIT_BUDGET_REFUSED, 'corrupt': EXIT_LEDGER}[state]
        if args.action == 'reserve':
            if not args.job:
                die('budget reserve: --job is required')
            amounts, _c = _amounts(args.amount, b.counters, strict=True)
            if not amounts:
                die('budget reserve: at least one --amount counter=value')
            rid, _t = b.reserve(args.job, amounts, owner={'stage': stage, 'attempt': attempt})
            print(rid)
            return 0
        if args.action == 'settle':
            if not args.reservation:
                die('budget settle: --reservation is required')
            actual, conflicts = _amounts(args.amount, b.counters, strict=False) if args.amount else (None, {})
            e = b.settle(args.reservation, actual, args.outcome, conflicts=conflicts or None)
            print(json.dumps(e))
            if conflicts:
                print(f'{TOOL}: budget settle: conflicting --amount values ' + '; '.join(
                    f'{k}: {", ".join(map(str, v))}' for k, v in conflicts.items()) + ' — recorded as malformed '
                    'telemetry, charged at least the reservation and the largest valid value; an incident is open',
                    file=sys.stderr)
                return EXIT_REFUSED
            return 0
        if args.action == 'acknowledge':
            if not args.incident or not args.note:
                die('budget acknowledge: --incident and --note are required (an owner decision after review)')
            e = b.acknowledge(args.incident, os.environ.get('USER', 'owner'), args.note)
            print(json.dumps(e))
            return 0
    except B.BudgetRefused as e:
        print(f'{TOOL}: budget refused: {e.reason}', file=sys.stderr)
        return EXIT_BUDGET_REFUSED
    except B.LedgerCorrupt as e:
        print(f'{TOOL}: budget ledger integrity: {e.reason} (fail closed; never repaired automatically)',
              file=sys.stderr)
        return EXIT_LEDGER
    except B.BudgetConflict as e:
        print(f'{TOOL}: budget conflict (incident recorded): {e.reason}', file=sys.stderr)
        return EXIT_CONFLICT
    except B.BudgetInvalid as e:
        print(f'{TOOL}: budget: invalid request: {e.reason}', file=sys.stderr)
        return EXIT_REFUSED
    die(f'unknown budget action {args.action}')


# =========================================================================================== handoff (§16) =========
def handoff_state(st):
    """The handoff's delivery state: None (no handoff), ready-not-attached, or attached (in the conversation)."""
    from campaignops.util import read_json
    pend = read_json(st.p('handoff-pending.json'))
    done = read_jsonl(st.p('handoff-deliveries.jsonl'))[0] if os.path.exists(st.p('handoff-deliveries.jsonl')) else []
    if not pend and not done:
        return None
    last = done[-1] if done else None
    h = dict(pend or {})
    if last and (not pend or last.get('sha256') == pend.get('sha256')):
        h.update({'state': 'attached', 'attachedAt': last.get('t'), 'note': last.get('note'),
                  'path': h.get('path') or last.get('path'), 'sha256': last.get('sha256'),
                  'bytes': h.get('bytes') or last.get('bytes')})
    return h


def handoff_line(h):
    if h.get('state') == 'attached':
        return (f'attached in the conversation at {h.get("attachedAt")}: {h.get("path")} ({h.get("bytes")} B, sha256 '
                f'{h.get("sha256")})')
    return (f'ready, not yet attached in the conversation: {h.get("path")} ({h.get("bytes")} B, {h.get("kind")}, '
            f'sha256 {h.get("sha256")})')


def cmd_handoff(args):
    st = store_of(args)
    if args.action == 'status':
        h = handoff_state(st)
        if args.json:
            print(json.dumps(h, indent=1))
        elif not h:
            print(f'{st.cid}: no handoff ZIP is registered (a gate with `handoff`, or handoff register)')
        else:
            print(f'{st.cid}: handoff {handoff_line(h)}')
        return 0
    if args.action == 'register':  # a partial or blocked handoff built outside the gate (policy §16)
        if not args.path or args.kind not in M.HANDOFF_KINDS:
            die(f'handoff register: --path and --kind {"|".join(M.HANDOFF_KINDS)} are required')
        path = os.path.abspath(args.path)
        bad = SUP.handoff_name_problem(path, args.kind)
        if bad:
            die(f'handoff register: {bad}')
        ok, why, n = SUP.verify_zip(path)
        if not ok:
            die(f'handoff register: {path}: {why}')
        cur = sha256_file(path)
        for d in read_jsonl(st.p('handoff-deliveries.jsonl'))[0]:
            if d.get('path') == path and d.get('sha256') != cur:
                die(f'handoff register refused: {path} was delivered at {d.get("t")} with sha256 {d.get("sha256")}; '
                    f'it now has {cur}. A delivered handoff is never overwritten: build the next one under a new name '
                    '(…-partial-handoff-2.zip) and keep the delivered file')
        h = {'path': path, 'sha256': cur, 'bytes': os.path.getsize(path), 'kind': args.kind,
             'entries': n, 'readyAt': utcnow()}
        SUP.write_handoff_pending(st, h, 'register')
        st.event('handoff-ready', path=h['path'], sha256=h['sha256'], bytes=h['bytes'], handoffKind=h['kind'],
                 source='register')
        print(f'{st.cid}: handoff {handoff_line({**h, "state": "ready-not-attached"})}')
        return 0
    if args.action == 'mark-delivered':
        from campaignops.util import read_json
        pend = read_json(st.p('handoff-pending.json'))
        if not pend:
            die(f'{st.cid}: no pending handoff to mark')
        if not args.sha256 or not args.note:
            die('handoff mark-delivered: --sha256 (of the attached file) and --note are required')
        if not os.path.exists(pend['path']):
            die(f'handoff mark-delivered: {pend["path"]} no longer exists')
        cur = sha256_file(pend['path'])
        if args.sha256 != pend['sha256'] or cur != pend['sha256']:
            die(f'handoff mark-delivered refused: the attached file\'s sha256 {args.sha256} must equal the registered '
                f'{pend["sha256"]} and the file on disk ({cur}): record only the verified bytes')
        rec = {'t': utcnow(), 'path': pend['path'], 'sha256': cur, 'bytes': os.path.getsize(pend['path']),
               'kind': pend.get('kind'), 'by': os.environ.get('USER', 'agent'), 'note': args.note}
        append_jsonl(st.p('handoff-deliveries.jsonl'), rec)
        st.event('handoff-attached', **{k: rec[k] for k in ('path', 'sha256', 'bytes', 'note')})
        print(f'{st.cid}: handoff {handoff_line({**rec, "state": "attached", "attachedAt": rec["t"]})}')
        return 0
    die(f'unknown handoff action {args.action}')


def cmd_notify_deliver(args):
    root = os.path.abspath(args.root or default_root())
    print(json.dumps(N.deliver_root(root), indent=1, default=str))
    return 0


def cmd_notify_test(args):
    root = os.path.abspath(args.root or default_root())
    if args.campaign:
        st = store_of(args)
        cdir, cid = st.dir, st.cid
    else:
        cdir, cid = os.path.join(root, '.notify-test'), 'notify-test'
        os.makedirs(cdir, exist_ok=True)
    cfg = N.load_config()
    nid = N.enqueue(cdir, root, cid, 'test', f'[{cid}] test notification', args.message or
                    f'mt-campaign test from {os.uname().nodename} at {utcnow()}', key=f'test-{time.time()}')
    res = N.deliver(cdir, config=cfg)
    print(json.dumps({'id': nid, 'config': {k: v for k, v in cfg.items() if k not in ('sinks',)},
                      'sinks': [s.get('name') or s.get('type') for s in cfg.get('sinks', [])], 'results': res},
                     indent=1))
    print('local log: ' + os.path.join(cdir, 'notifications.jsonl'))
    if not cfg.get('sinks'):
        print('no external sink is configured: delivery is local only (phone delivery NOT tested)')
    return 0


# =========================================================================================== stage helpers =========
def cmd_helper(args):
    if args.helper == 'progress':
        pf = args.file or os.environ.get('MT_PROGRESS_FILE')
        if not pf:
            die('helper progress: MT_PROGRESS_FILE is not set (run inside a stage) and no --file')
        try:
            rec = loads_strict(args.json) if args.json else {}
        except ValueError as e:
            die(f'helper progress --json: invalid JSON ({e}): nothing recorded')
        if not isinstance(rec, dict):
            die('helper progress --json: not a JSON object: nothing recorded')
        rec.setdefault('kind', args.kind)
        for k in ('done', 'total', 'unit', 'checkpoint', 'id'):
            v = getattr(args, k)
            if v is not None:
                rec[k] = v
        rec['t'] = utcnow()
        append_jsonl(pf, rec)
        return 0
    if args.helper == 'seal':
        for f in args.files:
            h = sha256_file(f)
            atomic_write_bytes(f + '.sha256', f'{h}  {os.path.basename(f)}\n'.encode(), mode=0o444)
            os.chmod(f, 0o444)
            print(f'{h}  {f}')
        return 0
    if args.helper == 'git-push':
        return git_push(args)
    if args.helper == 'disk-admit':
        return disk_admit(args)
    die(f'unknown helper {args.helper}')


def disk_admit(args):
    """Inside a stage, before a job or batch: does free disk minus the batch's peak stay above the campaign's hard
    reserve? 0 yes (a WARN is reported), 77 no — the stage stops at this safe point (nothing is ever deleted)."""
    from campaignops.util import read_json_strict

    def invalid(why):  # bad input is not a resource refusal: exit 2, the stage stops as an integrity error
        print(f'disk-admit: INVALID INPUT: {why} (nothing admitted; a negative, non-finite or non-numeric peak is never '
              'read as zero)', flush=True)
        return EXIT_REFUSED
    peak_gib, why = M.parse_disk_peak(args.peak_gib)
    if why:
        return invalid(f'--peak-gib {args.peak_gib!r}: {why}')
    cdir = args.campaign_dir or os.environ.get('MT_CAMPAIGN_DIR')
    try:
        m = read_json_strict(os.path.join(cdir, 'manifest.json')) if cdir else None
    except ValueError as e:
        return invalid(f'manifest: {e}')
    if not m:
        die('helper disk-admit: run inside a stage (MT_CAMPAIGN_DIR) or give --campaign-dir')
    crit = B._critical(cdir)  # the ledger's rule: an unreadable status counts as critical (SD05 F1 and its review)
    if crit:  # no further job while the campaign is critical: stop at this safe point
        print(f'disk-admit: REFUSED: unresolved critical state since {crit.get("since")} — {crit.get("why")} '
              '(nothing admitted until the owner has investigated)', flush=True)
        return EXIT_DISK
    r = m['resources']
    bad = M.disk_limits_problem(r)
    if bad:
        return invalid(f'manifest disk limits: {bad}')
    try:
        lvl, d = R.disk_level(r['diskPath'], r['diskReserveGiB'], r['diskWarnGiB'])
    except OSError as e:
        print(f'disk-admit: REFUSED: free space cannot be measured ({e})', flush=True)
        return EXIT_DISK
    peak = peak_gib * GiB
    left = d['availableBytes'] - peak
    tag = ' (injected test metric)' if d.get('injected') else ''
    if left < r['diskReserveGiB'] * GiB:
        print(f'disk-admit: REFUSED: {fmt_bytes(d["availableBytes"])} available{tag} − batch peak {fmt_bytes(peak)} '
              f'would leave less than the {r["diskReserveGiB"]} GiB hard reserve on {d.get("mount")}', flush=True)
        if os.environ.get('MT_STAGE') and os.environ.get('MT_CAMPAIGN_DIR'):
            try:
                st = Store(os.path.dirname(cdir), os.path.basename(cdir))
                st.event('disk-admit-refused', stage=os.environ.get('MT_STAGE'), attempt=os.environ.get('MT_ATTEMPT'),
                         available=d['availableBytes'], peakBytes=peak, injected=bool(d.get('injected')))
            except Exception:
                pass
        return EXIT_DISK
    state = 'WARN' if left < r['diskWarnGiB'] * GiB else 'OK'
    print(f'disk-admit: {state}: {fmt_bytes(d["availableBytes"])} available{tag}; {fmt_bytes(left)} after the batch '
          f'peak (reserve {r["diskReserveGiB"]} GiB, warning {r["diskWarnGiB"]} GiB)', flush=True)
    return 0


def git_push(args):
    """Push one branch without force; retry only network failures (exit 75 if they persist); verify the remote ref
    equals the local commit with ls-remote and write evidence. A rejected push (non-fast-forward, protection) exits 65:
    an owner decision, never retried and never forced."""
    git = '/usr/bin/git'
    repo, br, remote = args.repo, args.branch, args.remote
    local = subprocess.run([git, '-C', repo, 'rev-parse', f'refs/heads/{br}'], capture_output=True, text=True)
    if local.returncode != 0:
        print(f'git-push: no local branch {br}', file=sys.stderr)
        return 65
    sha = local.stdout.strip()
    tries = []
    delays = [0, 15, 45, 120]
    ok = False
    for i, d in enumerate(delays[:args.attempts]):
        if d:
            time.sleep(d)
        cp = subprocess.run([git, '-C', repo, 'push', '-u', remote, f'refs/heads/{br}:refs/heads/{br}'],
                            capture_output=True, text=True, timeout=600)
        err = (cp.stderr or '')[-1500:]
        tries.append({'t': utcnow(), 'exit': cp.returncode, 'stderr': err})
        if cp.returncode == 0:
            ok = True
            break
        if any(w in err for w in ('rejected', 'non-fast-forward', 'protected branch', 'denied', 'hook declined')):
            break
    ls = subprocess.run([git, '-C', repo, 'ls-remote', remote, f'refs/heads/{br}'], capture_output=True, text=True,
                        timeout=120)
    remote_sha = ls.stdout.split()[0] if ls.returncode == 0 and ls.stdout.strip() else None
    ev = {'t': utcnow(), 'repo': os.path.abspath(repo), 'remote': remote, 'branch': br, 'localCommit': sha,
          'remoteCommit': remote_sha, 'verified': ok and remote_sha == sha, 'tries': tries}
    if args.evidence:
        atomic_write_json(args.evidence, ev)
    print(json.dumps({k: ev[k] for k in ('branch', 'localCommit', 'remoteCommit', 'verified')}))
    if ev['verified']:
        return 0
    if not ok and tries and not any(w in tries[-1]['stderr'] for w in ('rejected', 'non-fast-forward', 'protected',
                                                                       'denied', 'hook declined')):
        return 75
    return 65


# =========================================================================================== argument parsing ======
def main(argv=None):
    ap = argparse.ArgumentParser(prog=TOOL, description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--root', help='campaign root (default: $MT_CAMPAIGN_ROOT or ~/.local/state/margin-trading/campaigns)')
    sp = ap.add_subparsers(dest='cmd', required=True)

    def p(name, fn, campaign=True, opt_campaign=False, **kw):
        x = sp.add_parser(name, **kw)
        x.set_defaults(fn=fn)
        x.add_argument('--root', default=argparse.SUPPRESS)
        if campaign:
            x.add_argument('campaign', nargs='?' if opt_campaign else None)
        return x

    x = p('init', cmd_init, campaign=False)
    x.add_argument('manifest')
    x = p('preflight', cmd_preflight, campaign=False)
    x.add_argument('target', help='a campaign id or a manifest file')
    x = p('start', cmd_start)
    x.add_argument('--without-watchdog', action='store_true', help='test fixtures only: start without a live watchdog')
    x = p('status', cmd_status, opt_campaign=True)
    x.add_argument('--json', action='store_true')
    x = p('logs', cmd_logs)
    x.add_argument('--stage')
    x.add_argument('--attempt', type=int)
    x.add_argument('--supervisor', action='store_true')
    x.add_argument('--watchdog', action='store_true')
    x.add_argument('-n', '--lines', type=int, default=60)
    x = p('events', cmd_events)
    x.add_argument('-n', type=int, default=40)
    x.add_argument('--kind')
    x.add_argument('--json', action='store_true')
    x = p('pause', cmd_pause)
    x.add_argument('--now', action='store_true')
    x.add_argument('--note')
    x = p('stop', cmd_stop)
    x.add_argument('--note')
    x = p('resume', cmd_resume)
    x.add_argument('--note')
    x.add_argument('--reset-retries', action='store_true', help='start a new automatic-retry budget for the stage')
    p('reconcile', cmd_reconcile)
    p('supervise', cmd_supervise)
    x = p('run-attempt', cmd_run_attempt, campaign=False)
    x.add_argument('--attempt-dir', required=True)
    x.add_argument('argv', nargs=argparse.REMAINDER)
    x = p('watchdog', cmd_watchdog, campaign=False)
    x.add_argument('--dry-run', action='store_true')
    x = p('watchdog-transient', cmd_watchdog_transient, campaign=False)
    x.add_argument('--unit', required=True)
    x.add_argument('--interval', type=int, default=60)
    x.add_argument('--slice', default='mtcctl.slice')
    x.add_argument('--stop', action='store_true')
    x = p('install-watchdog', cmd_install_watchdog, campaign=False)
    x.add_argument('--interval', type=int, default=60)
    p('uninstall-watchdog', cmd_uninstall_watchdog, campaign=False)
    p('watchdog-status', cmd_watchdog_status, campaign=False)
    x = p('budget', cmd_budget, campaign=False)
    x.add_argument('action', choices=('show', 'check', 'reserve', 'settle', 'acknowledge'))
    x.add_argument('campaign')
    x.add_argument('--job')
    x.add_argument('--amount', action='append', help='counter=value (repeat)')
    x.add_argument('--stage', help='default: $MT_STAGE')
    x.add_argument('--attempt', type=int, help='default: $MT_ATTEMPT')
    x.add_argument('--reservation')
    x.add_argument('--outcome', default='complete')
    x.add_argument('--incident')
    x.add_argument('--note')
    x = p('handoff', cmd_handoff, campaign=False)
    x.add_argument('action', choices=('status', 'register', 'mark-delivered'))
    x.add_argument('campaign')
    x.add_argument('--path')
    x.add_argument('--kind', default='final')
    x.add_argument('--sha256')
    x.add_argument('--note')
    x.add_argument('--json', action='store_true')
    x = p('notify-test', cmd_notify_test, opt_campaign=True)
    x.add_argument('--message')
    p('notify-deliver', cmd_notify_deliver, campaign=False)
    x = p('helper', cmd_helper, campaign=False)
    hs = x.add_subparsers(dest='helper', required=True)
    h = hs.add_parser('progress')
    h.add_argument('--file')
    h.add_argument('--kind', default='progress')
    h.add_argument('--done', type=float)
    h.add_argument('--total', type=float)
    h.add_argument('--unit')
    h.add_argument('--checkpoint')
    h.add_argument('--id')
    h.add_argument('--json')
    h = hs.add_parser('seal')
    h.add_argument('files', nargs='+')
    h = hs.add_parser('git-push')
    h.add_argument('--repo', required=True)
    h.add_argument('--branch', required=True)
    h.add_argument('--remote', default='origin')
    h.add_argument('--attempts', type=int, default=4)
    h.add_argument('--evidence')
    h = hs.add_parser('disk-admit')
    h.add_argument('--peak-gib', default='0', help='the batch\'s peak in GiB: a finite number ≥ 0 (strictly parsed)')
    h.add_argument('--campaign-dir')

    def disk_admit_usage_error(message):  # argparse errors here are invalid input too (exit 2, never a refusal)
        print(f'disk-admit: INVALID INPUT: {message}', flush=True)
        sys.exit(EXIT_REFUSED)
    h.error = disk_admit_usage_error
    args = ap.parse_args(argv)
    if not hasattr(args, 'root'):
        args.root = None
    rc = args.fn(args)
    return rc or 0


if __name__ == '__main__':
    sys.exit(main())
