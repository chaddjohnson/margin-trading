"""HG-2 (MSD1 A05A engineering, brief 2026-12-19 §3.3): the host guard requires readable, valid, fresh memory.current,
memory.peak and memory.events of the expected live D1 slice and the attempt's memory.events while an attempt runs;
absence is legitimate only with explicit lifecycle evidence. Disposable cgroup-like trees and the injected ambient
telemetry only (no unit, no real pressure, no foreign process).

Run: python3 -I -B -m unittest discover -s tools/campaign/tests -p test_hostguard_hg2.py -v
"""
import itertools
import json
import os
import shutil
import sys
import unittest
from unittest.mock import patch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)

from campaignops import hostguard as HG  # noqa: E402
from test_hostguard import NONE, GiB, Clock, Host, T_, campaign, cgroup_tree, events  # noqa: E402

SLICE = '/user.slice/mt-hg.slice'
ESSENTIAL = ('memory.current', 'memory.peak', 'memory.events')


class Omissions(unittest.TestCase):
    def setUp(self):
        Clock().patch(self)
        Host(self)
        self.root, self.cg = cgroup_tree(self)
        self.sd = self.root + SLICE
        self.sm = HG.Sampler(cgroup_root=self.root)

    def sample(self, **kw):
        kw.setdefault('attempt_cgroup', self.cg)
        return self.sm.sample(**kw)

    def verdict(self, x):
        return HG.evaluate([x], T_())

    def test_healthy_running_attempt(self):
        x = self.sample()
        self.assertEqual(x['missing'], [])
        self.assertEqual(x['lifecycle']['state'], 'running')
        self.assertEqual(self.verdict(x)['verdict'], 'ok')

    def test_each_essential_slice_file_alone_and_every_combination(self):
        for r in range(1, 4):
            for combo in itertools.combinations(ESSENTIAL, r):
                root, cg = cgroup_tree(self)
                for k in combo:
                    os.unlink(root + SLICE + '/' + k)
                x = HG.Sampler(cgroup_root=root).sample(attempt_cgroup=cg)
                self.assertEqual(sorted(m for m in x['missing'] if m.startswith('slice-')),
                                 sorted(f'slice-{k}' for k in combo), combo)
                v = self.verdict(x)
                self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'), combo)

    def test_invalid_values(self):
        for name, text, want in (('memory.current', 'not-a-number', 'slice-memory.current'),
                                 ('memory.current', 'max', 'slice-memory.current'),
                                 ('memory.current', '-5', 'slice-memory.current'),
                                 ('memory.current', '', 'slice-memory.current'),
                                 ('memory.peak', '1.5e9', 'slice-memory.peak'),
                                 ('memory.events', 'oom x\noom_kill 0\n', 'slice-memory.events'),
                                 ('memory.events', 'low 0\nhigh 0\n', 'slice-memory.events'),
                                 ('memory.high', 'lots', 'slice-memory.high')):
            root, cg = cgroup_tree(self)
            with open(root + SLICE + '/' + name, 'w') as f:
                f.write(text)
            x = HG.Sampler(cgroup_root=root).sample(attempt_cgroup=cg)
            self.assertIn(want, x['missing'], (name, text))
            self.assertEqual(self.verdict(x)['verdict'], 'critical', (name, text))

    def test_memory_high_max_is_valid(self):
        with open(self.sd + '/memory.high', 'w') as f:
            f.write('max\n')
        self.assertEqual(self.sample()['missing'], [])

    def test_attempt_events_missing_or_invalid(self):
        os.unlink(self.root + self.cg + '/memory.events')
        self.assertIn('attempt-memory.events', self.sample()['missing'])
        with open(self.root + self.cg + '/memory.events', 'w') as f:
            f.write('garbage')
        self.assertIn('attempt-memory.events', self.sample()['missing'])

    def test_slice_or_attempt_absent_while_active(self):
        shutil.rmtree(self.root + self.cg)
        x = self.sample()
        self.assertIn('attempt-cgroup', x['missing'])
        shutil.rmtree(self.sd)
        x = self.sample()
        self.assertIn('slice', x['missing'])
        self.assertEqual(self.verdict(x)['cause'], 'telemetry-lost')

    def test_all_three_together_with_the_attempt(self):
        for k in ESSENTIAL:
            os.unlink(self.sd + '/' + k)
        os.unlink(self.root + self.cg + '/memory.events')
        x = self.sample()
        self.assertEqual(set(x['missing']), {'slice-memory.current', 'slice-memory.peak', 'slice-memory.events',
                                             'attempt-memory.events'})

    def test_stale_reading(self):
        x = self.sample()
        v = HG.evaluate([x], T_(), now_mono=x['mono'] + T_()['maxAgeSeconds'] + 1)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-stale'))


class Lifecycle(unittest.TestCase):
    def setUp(self):
        self.clk = Clock().patch(self)
        Host(self)
        self.sm = HG.Sampler(cgroup_root=cgroup_tree(self)[0])

    def test_no_evidence_is_missing_never_healthy(self):
        x = self.sm.sample()
        self.assertIn('lifecycle', x['missing'])
        self.assertEqual(HG.evaluate([x], T_())['verdict'], 'critical')
        for bad in ({'state': 'idle'}, {}, 'none', {'state': None}):
            self.assertIn('lifecycle', self.sm.sample(lifecycle=bad)['missing'], bad)

    def test_explicit_no_attempt_before_creation(self):
        x = self.sm.sample(lifecycle=NONE)
        self.assertEqual(x['missing'], [])
        self.assertEqual(HG.evaluate([x], T_())['verdict'], 'ok')

    def test_start_grace_is_bounded(self):
        now = HG._wall()
        for st in ('starting', 'uncertain'):
            ok = self.sm.sample(lifecycle={'state': st, 'source': 't', 'launchTs': now - HG.START_GRACE_SECONDS})
            self.assertEqual(ok['missing'], [], st)
            late = self.sm.sample(lifecycle={'state': st, 'source': 't',
                                             'launchTs': now - HG.START_GRACE_SECONDS - 1})
            self.assertIn('attempt-cgroup', late['missing'], st)
            self.assertIn('lifecycle', self.sm.sample(lifecycle={'state': st, 'source': 't'})['missing'], st)

    def test_ended_needs_its_recorded_end(self):
        self.assertEqual(self.sm.sample(lifecycle={'state': 'ended', 'source': 't', 'endedAt': 'x'})['missing'], [])
        self.assertIn('lifecycle', self.sm.sample(lifecycle={'state': 'ended', 'source': 't'})['missing'])

    def test_running_without_a_cgroup_and_contradictions(self):
        self.assertIn('attempt-cgroup', self.sm.sample(lifecycle={'state': 'running', 'source': 't'})['missing'])
        x = self.sm.sample(attempt_cgroup='/user.slice/mt-hg.slice/mtc-hg-w-a1.service',
                           lifecycle={'state': 'ended', 'source': 't', 'endedAt': 'x'})
        self.assertIn('lifecycle', x['missing'])


class SupervisorLifecycle(unittest.TestCase):
    def setUp(self):
        self.clk = Clock().patch(self)
        self.host = Host(self)
        p = patch.object(HG.S if hasattr(HG, 'S') else HG, '_sleep', lambda s: None)
        p.start()
        self.addCleanup(p.stop)

    def test_idle_campaign_samples_with_no_attempt_evidence(self):
        st, sup, _m = campaign(self)
        v = sup.hostguard_tick('startup', force=True)
        self.assertEqual(v['verdict'], 'ok')
        self.assertEqual(v['sample']['lifecycle']['state'], 'none')

    def test_running_attempt_missing_slice_counter_fails_closed_without_retry(self):
        st, sup, _m = campaign(self, current=True)
        cg = st.status()['stages']['w']['attempts'][-1]['controlGroup']
        os.unlink(HG.CGROUP_ROOT + os.path.dirname(cg) + '/memory.peak')
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))
        rec = HG.read_hold(st.dir)
        self.assertEqual((rec['state'], rec['severity']), ('latched', 'critical'))
        self.assertEqual(st.status()['stages']['w']['attempts'][-1]['stopReason'], 'host-critical')
        self.assertEqual(len(events(st, 'host-hold-latched')), 1)

    def test_teardown_race_with_a_recorded_end_is_not_a_loss(self):
        st, sup, _m = campaign(self, current=True)
        cg = st.status()['stages']['w']['attempts'][-1]['controlGroup']
        shutil.rmtree(HG.CGROUP_ROOT + cg)  # the unit is gone …
        real = sup.status
        calls = []

        def status():  # … and its end is recorded between the guard's status read and its re-read
            s = real()
            calls.append(1)
            if len(calls) >= 2:
                st.update(lambda x: x['stages']['w']['attempts'][-1].update({'state': 'ended', 'endedAt': 'now'}))
                s = real()
            return s
        with patch.object(sup, 'status', side_effect=status):
            v = sup.hostguard_tick(force=True)
        self.assertEqual(v['verdict'], 'ok')
        self.assertEqual(v['sample']['lifecycle']['state'], 'ended')
        self.assertIsNone(HG.read_hold(st.dir))

    def test_teardown_without_a_recorded_end_fails_closed(self):
        st, sup, _m = campaign(self, current=True)
        cg = st.status()['stages']['w']['attempts'][-1]['controlGroup']
        shutil.rmtree(HG.CGROUP_ROOT + cg)
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))

    # Frozen 2026-12-21 before the repair (MSD1 A05A offline continuation §3D; acceptance s32-B on disposable units): a
    # normally ending attempt's wrapper writes exit.json, exits, and systemd removes the unit's cgroup BEFORE the
    # supervisor's own loop records the end. The supervisor's status (its own record) cannot change between the guard's
    # two reads, so only the wrapper's exit record, verified against this attempt's launch id, can prove the end.
    def _wrapper_exit(self, st, launch):
        att = st.status()['stages']['w']['attempts'][-1]
        st.update(lambda x: x['stages']['w']['attempts'][-1].update({'launchId': 'L-1'}))
        adir = st.attempt_dir('w', att['attempt'])
        os.makedirs(adir, exist_ok=True)
        with open(os.path.join(adir, 'exit.json'), 'w') as f:
            json.dump({'t': '2026-12-21T00:58:45.900Z', 'exitCode': 0, 'signal': None, 'launchId': launch,
                       'invocationId': 'inv-1'}, f)
        return att['controlGroup']

    def test_teardown_race_before_the_supervisor_records_the_end(self):
        st, sup, _m = campaign(self, current=True)
        cg = self._wrapper_exit(st, 'L-1')
        shutil.rmtree(HG.CGROUP_ROOT + cg)  # the unit is gone; the supervisor has not finalized it yet
        v = sup.hostguard_tick(force=True)
        self.assertEqual(v['verdict'], 'ok', v.get('why'))
        self.assertEqual(v['sample']['lifecycle']['state'], 'ended')
        self.assertIn('exit.json', v['sample']['lifecycle']['source'])
        self.assertIsNone(HG.read_hold(st.dir))
        self.assertEqual(st.status()['stages']['w']['attempts'][-1]['state'], 'running')  # finalize still decides

    def test_teardown_race_with_a_foreign_exit_record_fails_closed(self):
        st, sup, _m = campaign(self, current=True)
        cg = self._wrapper_exit(st, 'L-other')  # not this attempt's launch: never adopted
        shutil.rmtree(HG.CGROUP_ROOT + cg)
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))

    def test_exit_record_never_excuses_a_missing_counter_of_a_live_cgroup(self):
        st, sup, _m = campaign(self, current=True)
        cg = self._wrapper_exit(st, 'L-1')
        os.unlink(HG.CGROUP_ROOT + os.path.dirname(cg) + '/memory.peak')  # cgroup still present: not a teardown
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))

    def test_startup_race_within_grace_then_beyond(self):
        st, sup, _m = campaign(self, current=True)
        st.update(lambda x: x['stages']['w']['attempts'][-1].update(
            {'state': 'starting', 'controlGroup': None, 'launchAt': HG.iso_of(HG._wall()) if hasattr(HG, 'iso_of')
             else __import__('campaignops.util', fromlist=['iso_of']).iso_of(HG._wall())}))
        self.assertEqual(sup.hostguard_tick(force=True)['verdict'], 'ok')
        self.clk.t += HG.START_GRACE_SECONDS + 5
        v = sup.hostguard_tick(force=True)
        self.assertEqual((v['verdict'], v['cause']), ('critical', 'telemetry-lost'))


if __name__ == '__main__':
    unittest.main()
