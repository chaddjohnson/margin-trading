import os, sys, time, unittest, json
from unittest.mock import patch
TESTS = '/home/chad/.local/share/margin-trading-worktrees/sd05-f1f3/tools/campaign/tests'
sys.path.insert(0, TESTS)
import test_sd05_f1f3 as X
import test_ops01b as T
from test_ops01b import SS, SUP, S, write, iso_of

def setUpModule():
    X.setUpModule()

class Probe(unittest.TestCase):
    def test_reconcile_query_failed_skips_enumeration(self):
        st, sup = T.setup_campaign(self)
        fs = T.FakeSystemd()
        unit = T.live_attempt(st, fs, inv='live', invocationId='live', bootId=T.boot_id())
        orphan = st.unit_prefix() + 'work-a9'
        fs.active(orphan, 'orph')
        n = {'c': 0}
        def sf(u):
            if u == unit and n['c'] == 0:
                n['c'] += 1
                return True
            return False
        fs.show_fail = sf
        with T.fake(fs):
            sup.reconcile()
            print('\nafter reconcile: pending', sup.reconcile_pending, 'state', st.status()['state'],
                  'list-units calls', [c for c in fs.calls if c[0] not in ('show', 'start')])
            sup.step(st.status())
            print('after step: state', st.status()['state'], st.status().get('stateReason'))

    def test_gate_publishes_success_after_midgate_critical(self):
        st, sup = T.setup_campaign(self, budget_stage=False, caps={})
        st.update(lambda x: x['stages']['work'].update({'state': 'complete', 'attempts': []}))
        os.makedirs(st.stage_dir('work'), exist_ok=True)
        write(st.p('stages', 'work', 'complete.json'), {'stage': 'work', 'campaign': st.cid, 'outputs': []})
        real = SUP.Budget.gate_close
        def gc(self_, *a, **k):
            # the watchdog escalates F1 while the gate is running (another process)
            SS.critical(st, sup.m, 'supervision lost (simulated watchdog escalation)', st.supervisor_unit(),
                        {'InvocationID': 'x'})
            return real(self_, *a, **k)
        with T.fake(T.FakeSystemd()), patch.object(SUP.Budget, 'gate_close', gc):
            sup.step(st.status())
        s = st.status()
        print('\nstate', s['state'], 'critical', (s.get('critical') or {}).get('state'),
              'terminal.json', os.path.exists(st.p('terminal.json')))

    def test_stage_completion_overwrites_failed(self):
        st, sup = T.setup_campaign(self, budget_stage=False, caps={})
        SS.critical(st, sup.m, 'supervision lost (simulated)', st.supervisor_unit(), {'InvocationID': 'x'})
        st.update(lambda x: x.update({'control': {'stop': {'by': 'owner'}}}))
        with patch.object(SUP, 'sha256_file', return_value='0'*64):
            sup.complete_stage(sup.stage('work'), 1)
        s = st.status()
        print('\nafter complete_stage: state', s['state'], 'critical', s['critical']['state'])
        with T.fake(T.FakeSystemd()):
            sup.step(s)
        print('after step with control.stop: state', st.status()['state'])
