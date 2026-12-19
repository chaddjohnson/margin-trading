"""Adapter of the FROZEN review regressions (review_regressions.py, unchanged) for the REPAIRED implementation
(MSD1 A05A engineering, branch work/msd1-a05a-eng): the HG-2 host guard, runner v2 (receipt journal, both budget
units, bijective binding), the Python selection reference with the arm-leader supplement, measure B (banked realized
equity) and the versioned successor records (PILOT_SPEC v2, attribution v2). Written AFTER the freeze; the scenario
set-ups mirror adapter_v1.py, expressed in the repaired implementation's own formats. A component that is not built
yet raises NotImplementedError, which the suite records as a FAIL (never a pass)."""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from unittest.mock import patch

PREP = 'research/multi-security-d1-pool/assignment05a/preparation'
ENG = 'research/multi-security-d1-pool/assignment05a/engineering'


def _paths(root):
    for p in (os.path.join(root, 'tools/multi-security-d1-pool/a05a'), os.path.join(root, 'tools/campaign')):
        if p not in sys.path:
            sys.path.insert(0, p)


def IDENTITY(root):
    head = subprocess.run(['git', '-C', root, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    dirty = subprocess.run(['git', '-C', root, 'status', '--porcelain', '--', 'tools', 'src'], capture_output=True,
                           text=True).stdout.strip()
    return {'root': root, 'gitHead': head or None, 'dirtyToolsOrSrc': bool(dirty)}


def _read(p):
    return json.loads(Path(p).read_bytes())


# ------------------------------------------------------------------------------------------------------- runner
def runner_scenario(root, td, sid):
    _paths(root)
    try:
        import runner_v2_regressions as rv  # noqa: E402  (runner v2's scenario builder, written with runner v2)
    except ImportError as e:
        raise NotImplementedError(f'runner v2 is not built yet ({e})')
    return rv.scenario(root, td, sid)


def matrix_scenario(root, td, sid):
    _paths(root)
    try:
        import runner_v2 as r  # noqa: E402
    except ImportError as e:
        raise NotImplementedError(f'runner v2 is not built yet ({e})')
    m = _read(os.path.join(root, PREP, 'plan/job-matrix.json'))
    if sid == 'M00-full-matrix':
        pass
    elif sid == 'M01-duplicate-job':
        m['search'].append(dict(m['search'][0]))
    elif sid == 'M02-missing-job':
        m['search'] = [j for j in m['search'] if j['job'] != 'a05a-C19-SD05-01-plain']
    elif sid == 'M03-wrong-door':
        m['search'][0] = dict(m['search'][0], door='D24')
    elif sid == 'M04-malformed-job':
        m['search'][0] = {k: v for k, v in m['search'][0].items() if k != 'seed'}
    elif sid == 'M05-wrong-plan-bound':
        m['search'][0] = dict(m['search'][0], plannedBound=m['search'][0]['plannedBound'] - 1)
    p = os.path.join(td, f'matrix-v2-{sid}.json')
    with open(p, 'w') as f:
        json.dump(m, f)
    try:
        jobs, _sha = r.load_matrix(p)
        return {'loaded': True, 'why': f'{len(jobs)} jobs'}
    except Exception as e:  # noqa: BLE001 — any refusal counts
        return {'loaded': False, 'why': f'{type(e).__name__}: {e}'}


# --------------------------------------------------------------------------------------------------------- host
def host_scenario(root, td, sid):
    _paths(root)
    from campaignops import hostguard as h  # noqa: E402
    T = h.parse_thresholds(_read(os.path.join(root, PREP, 'host/THRESHOLDS-v2.json')))
    base = Path(td) / ('cg2-' + sid)
    if base.exists():
        shutil.rmtree(base)
    attempt = '/u/test.slice/attempt.service'
    sl = base / 'u/test.slice'
    if sid not in ('H07-slice-absent-while-active', 'H09-before-creation'):
        (base / attempt[1:]).mkdir(parents=True)
        for k, n in (('memory.current', str(10 ** 9)), ('memory.peak', str(10 ** 9)), ('memory.high', str(44 * 2 ** 30)),
                     ('memory.events', 'oom 0\noom_kill 0')):
            (sl / k).write_text(n)
        (sl / 'attempt.service/memory.events').write_text('oom 0\noom_kill 0')
    ambient = {'memAvailableBytes': 30 * 2 ** 30, 'majorFaultsPerSecond': 0, 'pagingPerSecond': 0,
               'psi': {k: 0 for k in h.PSI_REQUIRED}, 'diskAvailableBytes': 200 * 2 ** 30, 'diskAwaitMs': 0}
    if sid == 'H01-missing-memory.current':
        (sl / 'memory.current').unlink()
    elif sid == 'H02-missing-memory.peak':
        (sl / 'memory.peak').unlink()
    elif sid == 'H03-missing-memory.events':
        (sl / 'memory.events').unlink()
    elif sid == 'H04-missing-all-three':
        for k in ('memory.current', 'memory.peak', 'memory.events'):
            (sl / k).unlink()
    elif sid == 'H05-invalid-memory.current':
        (sl / 'memory.current').write_text('not-a-number')
    elif sid == 'H06-attempt-events-missing':
        (sl / 'attempt.service/memory.events').unlink()
    elif sid == 'H10-meminfo-missing':
        ambient['memAvailableBytes'] = None
    inj = base / 'host.json'
    base.mkdir(parents=True, exist_ok=True)
    inj.write_text(json.dumps(ambient))
    with patch.dict(os.environ, {h.TEST_HOST_ENV: str(inj)}):
        s = h.Sampler(cgroup_root=str(base))
        if sid == 'H09-before-creation':  # the lifecycle evidence the scenario names: no attempt has started
            x = s.sample(attempt_cgroup=None, slice_high_bytes=44 * 2 ** 30,
                         lifecycle={'state': 'none', 'source': 'regression H09: supervisor status, no current attempt'})
        else:
            x = s.sample(attempt_cgroup=attempt, slice_high_bytes=44 * 2 ** 30)
    now = x['mono'] + (T['maxAgeSeconds'] + 30 if sid == 'H08-stale-sample' else 0)
    v = h.evaluate([x], T, now_mono=now)
    return {'verdict': v['verdict'], 'cause': v.get('cause'), 'missing': x.get('missing')}


# ------------------------------------------------------------------------------------------------------- method
def method_scenario(root, td, sid):
    _paths(root)
    if sid == 'Q00-banked-split-invariance':
        try:
            import measure_b as mb  # noqa: E402
        except ImportError as e:
            raise NotImplementedError(f'measure B is not built yet ({e})')
        return mb.regression_q00()
    if sid == 'Q01-arm-leader-supplement':
        import selection as SEL  # noqa: E402

        def point(i, arm, score, p10):
            return {'id': i, 'key': i, 'arm': arm, 'selR': score, 'selP10': p10, 'selP90Dd': 1, 'centreBankedDd': 1,
                    'centreMarkedDd': 1, 'centrePrincipalLoss': 1, 'activeInputs': 1}
        pool = [point(str(i), 'seeded', 1000 - i, 800 - i) for i in range(10)] + \
            [point('u', 'unseeded', 900, 850), point('p1', 'plain', 500, 400), point('p2', 'plain', 495, 490)]
        pooled = [x['id'] for x in SEL.confirm_list(pool)]
        sup = [x['id'] for x in SEL.arm_leader_supplement(pool, pooled)]
        again = [x['id'] for x in SEL.confirm_list(pool)]  # the diagnostic never changes the pooled ten
        return {'pooled': again, 'pooledWithoutDiagnostic': pooled, 'supplementary': sup}
    if sid == 'Q02-nested-pin-current':
        p = os.path.join(root, ENG, 'pilot/PILOT_SPEC.v2.json')
        if not os.path.exists(p):
            raise NotImplementedError('PILOT_SPEC v2 is not written yet')
        import pins  # noqa: E402
        return {'stale': pins.stale_recursive(root, p)}
    if sid == 'Q03-attribution-counts':
        # the versioned successor record (v2): counts taken from the raw status lines of both runs; INFO lines are
        # observations, not checks (its `skipped` block: the historical verifier has no SKIP status)
        d = _read(os.path.join(root, ENG, 'integrity/verify_gate_sd05.attribution.v2.json'))
        s = d['statusLines']
        return {'pre': [s['pre'].get('PASS', 0), s['pre'].get('FAIL', 0)],
                'post': [s['post'].get('PASS', 0), s['post'].get('FAIL', 0)]}
    raise ValueError(sid)
