#!/usr/bin/env python3
"""Acceptance s32 (MSD1 A05A preparation §4/§5): the D1 host-resource guard on real disposable systemd user units.

Mocked pressure only: the host telemetry comes from MT_CAMPAIGN_TEST_HOST_FILE (a JSON file on the scenario's own
temporary root, replaced atomically); no memory is consumed, no paging is induced, no foreign process is touched. The
thresholds are the frozen file research/multi-security-d1-pool/assignment05a/preparation/host/THRESHOLDS-v2.json
(sha256 bd04a374…), unchanged. Workers are the synthetic fixtures (no market data, no strategy code, no GPU).

  A  before detachment: `start` refuses while the host is below the memory floor (preflight; nothing launched);
  B  dispatch stop without a hold: a dip below the floor shorter than 15 s makes the next admission wait, the running
     attempt continues, and the next stage starts once the host recovers; nothing is latched;
  C  a hold: below the floor for ≥ 15 s during a stage latches hold.json, the attempt stops at its safe point (never
     killed first), the campaign is blocked (`resource-hold`, never retried); a simulated host restart (new boot id,
     watchdog restarted, reconcile) leaves it blocked and latched; `resume --note` is refused while MemAvailable is
     below 12 GiB + MemoryHigh, refused again when paging with degradation breaks the 120 s window, and accepted after
     120 s of stable samples (the clearing is recorded); the stage then continues from its verified checkpoint;
  D  lost essential telemetry is critical: latched as critical, the attempt stops, the campaign fails closed
     (`resource-critical`, never retried);
  E  a hold latched by `campaign.py hold` while the supervisor is dead is acted on by the next supervisor instance at
     its start (adopted attempt stopped at a safe point, campaign blocked).

Run: python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR --only s32
 or: python3 -I -B tools/campaign/acceptance/hostguard_scenario.py --evidence DIR   (standalone, like rf1_regression.py)
"""
import argparse
import concurrent.futures
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import run_acceptance as RA  # noqa: E402  (the harness of the tool copy under test)
from campaignops import hostguard as HG  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import read_json, read_jsonl, sha256_file, ts_of, utcnow  # noqa: E402

GiB = 2 ** 30
MEM = {'memoryHigh': '256M', 'memoryMax': '512M'}
FROZEN = os.path.join(RA.REPO, 'research', 'multi-security-d1-pool', 'assignment05a', 'preparation', 'host',
                      'THRESHOLDS-v2.json')
FROZEN_SHA = 'bd04a3743969d1078fd719a9dfa44201dd4fb8c4f38aee98c1b47fd6516808bf'
HEALTHY = {'memAvailableBytes': 40 * GiB, 'pagingPerSecond': 0, 'majorFaultsPerSecond': 0, 'diskAwaitMs': 1.0,
           'psi': {'cpuSomeAvg10': 0.0, 'memorySomeAvg10': 0.0, 'memoryFullAvg10': 0.0, 'ioFullAvg10': 0.0},
           'note': 'acceptance s32 test telemetry (MT_CAMPAIGN_TEST_HOST_FILE): no real host change'}


def seq_before(evs, first, then):
    """`first` was the verdict immediately before the first `then`."""
    v = [e['verdict'] for e in evs]
    return then in v and v.index(then) > 0 and v[v.index(then) - 1] == first


def scenario(c):
    host = os.path.join(c.base, 'host.json')

    def sethost(drop=(), **over):
        d = json.loads(json.dumps(HEALTHY))
        for k, v in over.items():
            if k == 'psi':
                d['psi'].update(v)
            else:
                d[k] = v
        for k in drop:
            d.pop(k, None)
        tmp = host + '.tmp'
        with open(tmp, 'w') as f:
            json.dump(d, f)
        os.replace(tmp, host)

    def hold(cid):
        return HG.read_hold(Store(c.root, cid).dir)

    def samples(cid):
        return read_jsonl(HG.samples_path(Store(c.root, cid).dir))[0]

    sethost()
    c.env[HG.TEST_HOST_ENV] = host
    ok = os.path.exists(FROZEN) and sha256_file(FROZEN) == FROZEN_SHA
    c.check('the frozen thresholds file THRESHOLDS-v2.json is present and matches its pin bd04a374…', ok, FROZEN)
    if not ok:
        return
    guard = {'hostGuard': {'thresholds': FROZEN, 'sha256': FROZEN_SHA}}
    c.watchdog()

    # ---- A: before detachment, `start` refuses a host below the floor
    cid = 's32-a-start'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 1, '--output', 'out/a.json'), 'resources': MEM},
                 RA.gate()], resources=guard)
    snap = HG.snapshot_path(Store(c.root, cid).dir)
    c.check('A: init keeps a read-only snapshot of the pinned thresholds',
            os.path.exists(snap) and sha256_file(snap) == FROZEN_SHA and os.stat(snap).st_mode & 0o777 == 0o444, snap)
    sethost(memAvailableBytes=6 * GiB)
    cp = c.cli('start', cid, check=False)
    line = next((ln for ln in cp.stdout.splitlines() if 'host guard now' in ln), '')
    c.check('A: start refused before detachment while MemAvailable (6 GiB) is below the 8 GiB floor; nothing launched',
            cp.returncode == 2 and 'ERROR' in line and 'memory-below-floor' in line and not c.units(cid) and
            c.status(cid)['state'] == 'created', f'exit {cp.returncode}: {line}')

    # ---- B: a short dip makes admission wait (dispatch stop); no hold
    sethost()
    cid = 's32-b-dispatch'
    c.init(cid, [{'id': 'a', 'command': c.worker('--jobs', 2, '--job-seconds', 1, '--output', 'out/b1.json'),
                  'resources': MEM},
                 {'id': 'b', 'command': c.worker('--jobs', 1, '--output', 'out/b2.json'), 'resources': MEM},
                 RA.gate()], resources=guard)
    c.cli('start', cid)
    c.wait_event(cid, 'attempt-start')
    sethost(memAvailableBytes=6 * GiB)
    t_low = time.time()
    while time.time() - t_low < 10 and not [e for e in c.events(cid, 'admission-waiting')
                                             if 'host guard' in e.get('why', '')]:
        time.sleep(0.5)
    sethost()
    t_high = time.time()
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 90)
    verdicts = [e['verdict'] for e in c.events(cid, 'host-guard-verdict')]
    waits = [e for e in c.events(cid, 'admission-waiting') if 'host guard' in e.get('why', '')]
    c.check('B: a dip below the floor stops dispatch: stage b waits at admission (host guard), stage a continues',
            bool(waits) and waits[0]['stage'] == 'b' and 'dispatch-stop' in verdicts and
            len(s['stages']['a']['attempts']) == 1 and s['stages']['a']['attempts'][0]['outcome']['class'] == 'success',
            f'waits {waits[:1]}; verdicts {verdicts}')
    c.check('B: the dip (< 15 s) latches nothing and the campaign completes once the host recovers',
            s['state'] == 'complete' and hold(cid) is None and not c.events(cid, 'host-hold-latched') and
            t_high - t_low < 15, f'{s["state"]} ({s.get("stateReason")}); dip {t_high - t_low:.1f} s')
    c.metrics['B'] = {'dipSeconds': round(t_high - t_low, 1), 'verdicts': verdicts}

    # ---- C: a hold during a stage; simulated host restart; resume refused, refused, accepted
    sethost()
    cid = 's32-c-hold'
    wa = ['--jobs', 40, '--job-seconds', 1, '--output', 'out/c.json']
    c.init(cid, [{'id': 'long', 'command': c.worker(*wa), **RA.cont(c, wa), 'resources': MEM}, RA.gate()],
           resources=guard)
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'long') or [{}])[-1].get('progress') or {}).get('done', 0) >= 3, 60, '3 jobs')
    sethost(memAvailableBytes=6 * GiB)
    ev = c.wait_event(cid, 'host-hold-latched', 60)
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    rec = hold(cid)
    a = s['stages']['long']['attempts']
    low = [x for x in samples(cid) if x.get('memAvailableBytes') == 6 * GiB]
    span = ts_of(rec['latchedAt']) - ts_of(low[0]['t']) if low else None
    c.check('C: below the floor for >= 15 s latches the hold (memory-below-floor; first trigger = first low sample; '
            'latched 15-25 s after it; a dispatch stop came first)',
            rec and rec['state'] == 'latched' and rec['cause'] == 'memory-below-floor' and rec['severity'] == 'hold'
            and rec['firstTriggerAt'] == low[0]['t'] and 15 <= span <= 25 and
            seq_before(c.events(cid, 'host-guard-verdict'), 'dispatch-stop', 'hold'),
            f'{ {k: (rec or {}).get(k) for k in ("state", "cause", "firstTriggerAt", "latchedAt")} } span {span}')
    stop = read_json(os.path.join(Store(c.root, cid).attempt_dir('long', 1), 'STOP_REQUESTED')) or {}
    c.check('C: the attempt stopped at its safe point (STOP_REQUESTED host-hold, exit 76, never escalated or killed); '
            'campaign blocked resource-hold; no retry',
            s['state'] == 'blocked' and 'resource-hold' in s['stateReason'] and len(a) == 1 and
            a[0]['outcome']['class'] == 'resource-hold' and a[0]['outcome'].get('code') == 76 and
            stop.get('reason') == 'host-hold' and not c.events(cid, 'safe-stop-escalated'),
            f'{s["state"]} {s.get("stateReason")}; {a[0].get("outcome")}; stop {stop.get("reason")}')
    c.check('C: the raw series and the hold record carry the triggering (injected) samples',
            len(rec.get('samples') or []) >= 5 and all(x.get('source') == 'injected' for x in rec['samples']) and
            all('mono' in x and 't' in x for x in rec['samples']), len(rec.get('samples') or []))
    c.metrics['C-latch'] = {'secondsFromFirstLowSample': round(span, 2) if span is not None else None,
                            'samplesInRecord': len(rec.get('samples') or []), 'event': ev}
    done_at_hold = (a[0].get('progress') or {}).get('done')
    latched_at = rec['latchedAt']
    # simulated host restart: every unit of the campaign gone, a new boot id, the watchdog restarted, reconcile
    c.stop_watchdog()
    for name, _a, _s in S.list_units(f'{RA.PREFIX}-{cid}-'):
        S.kill(name, 'SIGKILL', 'all')
    time.sleep(1)
    c.env['MT_CAMPAIGN_TEST_BOOT_ID'] = f'simulated-boot-{cid}'
    sethost()  # the host is healthy after the restart: the latch must still hold
    c.watchdog()
    time.sleep(3 * RA.WD_INTERVAL)
    cp = c.cli('reconcile', cid)
    s = c.status(cid)
    rec = hold(cid)
    c.check('C: after a simulated host restart (new boot id, watchdog restarted, reconcile) the hold stays latched and '
            'the campaign blocked; nothing was started',
            s['state'] == 'blocked' and rec['state'] == 'latched' and rec['latchedAt'] == latched_at and
            len(s['stages']['long']['attempts']) == 1 and not c.units(cid) and 'not-needed' in cp.stdout and
            len(c.events(cid, 'host-hold-latched')) == 1, f'{s["state"]}; {cp.stdout.strip()}; {rec["state"]}')
    # resume refused: above the floor but below 12 GiB + MemoryHigh
    sethost(memAvailableBytes=11 * GiB)
    cp = c.cli('resume', cid, '--note', 'acceptance: host at 11 GiB', check=False)
    rec = hold(cid)
    c.check('C: resume refused while MemAvailable 11 GiB < 12 GiB + MemoryHigh (the hold stays latched; refusal '
            'recorded)', cp.returncode == 2 and 'recovery criteria not met' in cp.stderr and 'MemAvailable' in
            cp.stderr and rec['state'] == 'latched' and len(rec['refusals']) == 1 and
            c.status(cid)['state'] == 'blocked' and not c.units(cid), cp.stderr[-300:])
    # resume refused: paging with degradation before the 120 s window completes
    sethost()
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
        t0 = time.time()
        fut = ex.submit(c.cli, 'resume', cid, '--note', 'acceptance: stability broken mid-window', check=False)
        time.sleep(20)
        sethost(pagingPerSecond=900, psi={'memorySomeAvg10': 12.0})
        cp = fut.result(timeout=200)
        took = time.time() - t0
    rec = hold(cid)
    c.check('C: resume refused when paging with degradation appears before 120 s of stable samples (hold latched)',
            cp.returncode == 2 and 'paging/degradation trigger' in cp.stderr and took < 120 and
            rec['state'] == 'latched' and len(rec['refusals']) == 2 and c.status(cid)['state'] == 'blocked',
            f'exit {cp.returncode} after {took:.0f} s: {cp.stderr[-300:]}')
    # resume accepted after 120 s of stable samples
    sethost()
    t0 = time.time()
    cp = c.cli('resume', cid, '--note', 'acceptance: the host recovered (mocked telemetry)', check=False)
    took = time.time() - t0
    rec = hold(cid)
    clr = (rec.get('history') or [{}])[-1]
    evd = clr.get('evidence') or {}
    c.check('C: resume accepted after >= 120 s of stable samples; the clearing is recorded (by, note, evidence)',
            cp.returncode == 0 and took >= 120 and rec['state'] == 'cleared' and clr.get('event') == 'cleared' and
            clr.get('note') == 'acceptance: the host recovered (mocked telemetry)' and evd.get('spanSeconds', 0) >= 120
            and evd.get('samples', 0) >= 25 and evd.get('requiredAvailableBytes') == 12 * GiB + 256 * 2 ** 20 and
            c.events(cid, 'host-hold-cleared'), f'exit {cp.returncode} after {took:.0f} s; {clr}')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 150)
    a = s['stages']['long']['attempts']
    log2 = open(Store(c.root, cid).p('stages', 'long', f'a{len(a)}', 'output.txt')).read()
    c.check('C: after the resume the stage continues from its verified checkpoint and the campaign completes',
            s['state'] == 'complete' and len(a) == 2 and a[1]['resume'] is True and 'job 0 done' not in log2 and
            done_at_hold and done_at_hold >= 3, f'{s["state"]} ({s.get("stateReason")}); done at hold {done_at_hold}')
    c.metrics['C-resume'] = {'acceptedAfterSeconds': round(took, 1), 'evidence': evd}
    c.env.pop('MT_CAMPAIGN_TEST_BOOT_ID', None)
    c.stop_watchdog()
    c.watchdog()

    # ---- D: lost essential telemetry is critical: fail closed, no retry
    sethost()
    cid = 's32-d-critical'
    c.init(cid, [{'id': 'w', 'command': c.worker('--jobs', 30, '--job-seconds', 1, '--output', 'out/d.json'),
                  'resources': MEM}, RA.gate()], resources=guard)
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'w') or [{}])[-1].get('progress') or {}).get('done', 0) >= 2, 60, '2 jobs')
    sethost(drop=('memAvailableBytes', 'psi'))
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 60)
    rec = hold(cid)
    a = s['stages']['w']['attempts']
    c.check('D: lost essential telemetry latches a critical hold; the attempt stops at its safe point; the campaign '
            'fails closed (resource-critical), never retried',
            s['state'] == 'failed' and 'resource-critical' in s['stateReason'] and rec['severity'] ==
            'critical' and rec['cause'] == 'telemetry-lost' and len(a) == 1 and
            a[0]['outcome']['class'] == 'resource-critical', f'{s["state"]} {s.get("stateReason")}; {rec["cause"]}')
    sethost()

    # ---- E: a hold latched while the supervisor is dead is acted on by the next supervisor at its start
    cid = 's32-e-restart'
    wa = ['--jobs', 40, '--job-seconds', 1, '--output', 'out/e.json']
    c.init(cid, [{'id': 'long', 'command': c.worker(*wa), **RA.cont(c, wa), 'resources': MEM}, RA.gate()],
           resources=guard)
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'long') or [{}])[-1].get('progress') or {}).get('done', 0) >= 2, 60, '2 jobs')
    S.kill(Store(c.root, cid).supervisor_unit(), 'SIGKILL', 'all')
    time.sleep(1)
    cp = c.cli('hold', cid, '--note', 'acceptance: simulated material platform interference')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 90)
    rec = hold(cid)
    a = s['stages']['long']['attempts']
    starts = c.events(cid, 'supervisor-start')
    c.check('E: `hold` latches at once (interference); the next supervisor adopts the running attempt, stops it at a '
            'safe point and blocks the campaign',
            rec['state'] == 'latched' and rec['cause'] == 'interference' and len(starts) >= 2 and
            c.events(cid, 'attempt-adopted') and s['state'] == 'blocked' and len(a) == 1 and
            a[0]['outcome']['class'] == 'resource-hold' and
            any(e.get('reason') == 'host-hold' for e in c.events(cid, 'stop-requested')),
            f'{s["state"]} {s.get("stateReason")}; starts {len(starts)}; {a[0].get("outcome")}')
    names = ('s32-a-start', 's32-b-dispatch', 's32-c-hold', 's32-d-critical', cid)
    t0 = time.time()  # a terminal campaign's supervisor exits on its own a moment after writing the state
    while time.time() - t0 < 30 and any(c.units(x) for x in names):
        time.sleep(1)
    left = [u for x in names for u in c.units(x)]
    c.check('s32: no unit of any s32 campaign left running (supervisors exit on their own after the terminal state)',
            not left, f'{left}; waited {time.time() - t0:.0f} s')
    c.note('Host pressure was injected through MT_CAMPAIGN_TEST_HOST_FILE (test-only; samples marked injected): no '
           'memory was consumed and no paging induced. The frozen THRESHOLDS-v2.json (sha256 bd04a374…) was used '
           'unchanged. The host restart was simulated (units SIGKILLed, boot id overridden for the restarted '
           'watchdog and supervisors); Apollo was not rebooted.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--evidence', required=True)
    ap.add_argument('--keep', action='store_true')
    a = ap.parse_args()
    run_id = time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-acceptance'), f'hostguard-{run_id}')
    os.makedirs(base)
    evidence = os.path.abspath(a.evidence)
    os.makedirs(evidence, exist_ok=True)
    t0 = utcnow()
    print(f'[{t0}] host guard scenario {run_id}: tool {RA.TOOL_DIR}, base {base}', flush=True)
    spec = next(x for x in RA.SCENARIOS if x[0] == 's32')
    r = RA.run_one((spec[0], spec[1], spec[2], scenario), base, evidence)
    for sl in (RA.WORK_SLICE, RA.CTL_SLICE):
        S._run([S.SYSTEMCTL, '--user', 'stop', sl], check=False)
    left = S.list_units(RA.PREFIX)
    head = subprocess.run(['/usr/bin/git', '-C', RA.REPO, 'rev-parse', 'HEAD'], capture_output=True,
                          text=True).stdout.strip()
    matrix = {'schema': 'mt-campaign-hostguard-scenario/1', 'runId': run_id, 'startedAt': t0, 'endedAt': utcnow(),
              'host': os.uname().nodename, 'bootId': open('/proc/sys/kernel/random/boot_id').read().strip(),
              'toolDir': RA.TOOL_DIR, 'repoHead': head or None, 'toolDigest': release.digest(RA.TOOL_DIR),
              'scriptSha256': sha256_file(os.path.abspath(__file__)),
              'harnessSha256': sha256_file(os.path.join(HERE, 'run_acceptance.py')),
              'thresholds': {'path': FROZEN, 'sha256': FROZEN_SHA},
              'summary': {'result': r['result'], 'checks': len(r['checks']),
                          'checksFailed': sum(not x['ok'] for x in r['checks'])},
              'unitsLeftAfterRun': left, 'scenario': r,
              'exclusions': ['Mocked host telemetry only (MT_CAMPAIGN_TEST_HOST_FILE); synthetic fixtures on a '
                             'temporary root; no market data, no strategy code, no GPU work; the host restart is '
                             'simulated (Apollo is not rebooted).']}
    with open(os.path.join(evidence, 'hostguard-matrix.json'), 'w') as f:
        json.dump(matrix, f, indent=1)
        f.write('\n')
    if not a.keep:
        shutil.rmtree(base, ignore_errors=True)
    print(f'[{utcnow()}] done: {matrix["summary"]}; units left {left}', flush=True)
    return 0 if r['result'] == 'PASS' and not left else 1


if __name__ == '__main__':
    sys.exit(main())
