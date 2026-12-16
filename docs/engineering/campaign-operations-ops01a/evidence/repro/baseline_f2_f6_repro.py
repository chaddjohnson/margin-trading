"""OPS01A baseline reproduction of F2 (unverified checkpoint continuation) and F6 (no runtime disk stop).

Run against the exported baseline tool (digest 2ea226df…) with the harness's own Ctx, real transient systemd user units
(prefix mtcacc) and a temporary root under ~/.cache/mt-campaign-acceptance/. A "check" here records that the DEFECT WAS
OBSERVED (ok = defect reproduced). Never touches real campaign state, market data or the GPU.

    python3 -I -B baseline_f2_f6_repro.py BASELINE_TOOL_DIR EVIDENCE_DIR

F2: the policy-1.0.0 fixture (worker_v1.py, exported from main) trusts any job-NNNN.json; the baseline supervisor resumes
    a continue stage without verifying the checkpoint. The harness alters job 1's recorded hash between attempt 1 (killed)
    and attempt 2; the defect is a completed campaign whose output digest differs from an uninterrupted run.
F6: the reserve is set (on this disposable manifest only) 32 MiB below the free space measured at the start; the harness
    writes 96 MiB into the temporary work directory while the stage runs. The defect is a stage that keeps launching jobs
    after the supervisor has recorded disk-stop. The 96 MiB file is removed by the harness afterwards.
"""
import json
import os
import shutil
import sys
import time

TOOL = os.path.abspath(sys.argv[1])
EVID = os.path.abspath(sys.argv[2])
sys.path.insert(0, TOOL)
sys.path.insert(0, os.path.join(TOOL, 'acceptance'))
import run_acceptance as RA  # noqa: E402
from campaignops import release  # noqa: E402
from campaignops import systemd as S  # noqa: E402
from campaignops.store import Store  # noqa: E402
from campaignops.util import read_json, ts_of  # noqa: E402

OLD = os.path.join(TOOL, 'fixtures', 'worker_v1.py')
MEM = {'memoryHigh': '256M', 'memoryMax': '512M'}
MiB, GiB = 2 ** 20, 2 ** 30


def f2_old_fixture(c):
    c.watchdog()
    cid = 'b-f2-corrupt-hash'
    out = 'out/b-f2.json'
    cmd = [RA.PY, '-I', '-B', OLD, '--jobs', '6', '--job-seconds', '0.5', '--output', out]
    c.init(cid, [{'id': 'work', 'command': cmd + ['--fail', '1:3:kill'], 'resume': 'continue', 'resources': MEM,
                  'timeouts': {'stallSeconds': 60}, 'outputs': [{'path': out}]}, RA.gate()],
           retry={'backoffSeconds': [15, 15, 15]})
    c.cli('start', cid)
    c.wait(lambda: (c.attempts(cid, 'work') or [{}])[0].get('state') == 'ended', 60, 'attempt 1 ended')
    ck = Store(c.root, cid).checkpoint_dir('work')
    p = os.path.join(ck, 'job-0001.json')
    rec = read_json(p)
    os.chmod(p, 0o644)
    with open(p, 'w') as f:
        json.dump({'job': 1, 'hash': 'f' * 64}, f)
    c.note(f'harness altered {p}: hash {rec["hash"][:12]}… → ffff… while attempt 2 was in its 15 s backoff')
    s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 120)
    a = s['stages']['work']['attempts']
    got = (read_json(os.path.join(c.work, out)) or {}).get('digest')
    ref = RA.worker_digest(c.base, 6)
    c.check('DEFECT F2: the continuation was launched without any checkpoint verification',
            len(a) == 2 and a[1]['resume'] is True, [x.get('resume') for x in a])
    c.check('DEFECT F2: the campaign reached its gate with an output built on the corrupted checkpoint',
            s['state'] == 'complete' and got and got != ref, f'state {s["state"]}; digest {got} vs reference {ref}')


def f6_runtime(c):
    c.watchdog()
    cid = 'b-f6-runtime'
    st = os.statvfs(c.work)
    avail = st.f_bavail * st.f_frsize
    reserve = (avail - 32 * MiB) / GiB
    c.metrics['availableAtStartBytes'] = avail
    c.metrics['disposableReserveGiB'] = reserve
    c.init(cid, [{'id': 'long', 'command': RA.Ctx.worker(c, '--jobs', 20, '--job-seconds', 1, '--output',
                                                         'out/long.json'), 'resources': MEM,
                  'timeouts': {'stallSeconds': 60}},
                 {'id': 'post', 'command': RA.Ctx.worker(c, '--jobs', 1, '--output', 'out/p.json'), 'resources': MEM},
                 RA.gate()], resources={'diskReserveGiB': reserve, 'diskWarnGiB': reserve + 0.01})
    c.cli('start', cid)
    c.wait(lambda: ((c.attempts(cid, 'long') or [{}])[-1].get('progress') or {}).get('done', 0) >= 2, 60, '2 jobs')
    fill = os.path.join(c.work, 'fill.bin')
    with open(fill, 'wb') as f:
        for _ in range(96):
            f.write(b'\0' * MiB)
        f.flush()
        os.fsync(f.fileno())
    t_fill = time.time()
    st = os.statvfs(c.work)
    c.metrics['availableAfterFillBytes'] = st.f_bavail * st.f_frsize
    try:
        ev = c.wait_event(cid, 'disk-stop', 30)
        s = c.wait_state(cid, ('complete', 'failed', 'blocked'), 90)
    finally:
        os.unlink(fill)
    a = s['stages']['long']['attempts']
    log = open(Store(c.root, cid).p('stages', 'long', 'a1', 'output.txt')).read()
    done_lines = [ln for ln in log.splitlines() if ln.startswith('job ') and ' done' in ln]
    after = (a[0].get('progress') or {}).get('done', 0)
    c.metrics['secondsFromFillToDiskStop'] = round(ts_of(ev['t']) - t_fill, 1)
    c.check('DEFECT F6: after disk-stop was recorded, the running stage kept launching jobs to its end (no safe stop)',
            a and a[0]['outcome']['class'] == 'success' and after == 20 and len(done_lines) == 20,
            f'outcome {a[0]["outcome"] if a else None}; jobs done {after}; disk-stop at {ev["t"]}')
    c.check('baseline then refused the next stage at its boundary (the existing admission check)',
            s['state'] == 'blocked' and not s['stages']['post']['attempts'], s['stateReason'])


def main():
    run_id = 'baseline-f2f6-' + time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-acceptance'), run_id)
    os.makedirs(base)
    os.makedirs(EVID, exist_ok=True)
    res = [RA.run_one(spec, base, EVID) for spec in (
        ('b-f2', 'baseline F2: continuation from an unverified checkpoint', 'OPS01A §2 baseline reproduction',
         f2_old_fixture),
        ('b-f6', 'baseline F6: no runtime disk stop', 'OPS01A §2 baseline reproduction', f6_runtime))]
    for sl in (RA.WORK_SLICE, RA.CTL_SLICE):
        S._run([S.SYSTEMCTL, '--user', 'stop', sl], check=False)
    summary = {'schema': 'mt-campaign-ops01a-baseline-repro/1', 'runId': run_id, 'toolDigest': release.digest(TOOL),
               'unitsLeft': S.list_units(RA.PREFIX), 'scenarios': res}
    with open(os.path.join(EVID, 'baseline-f2-f6.json'), 'w') as f:
        json.dump(summary, f, indent=1)
        f.write('\n')
    shutil.rmtree(base, ignore_errors=True)
    print(json.dumps({r['id']: r['result'] for r in res}), 'units left', summary['unitsLeft'])


if __name__ == '__main__':
    main()
