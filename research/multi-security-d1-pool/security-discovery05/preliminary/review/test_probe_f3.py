import os, sys, unittest, json
TESTS = '/home/chad/.local/share/margin-trading-worktrees/sd05-f1f3/tools/campaign/tests'
sys.path.insert(0, TESTS)
import test_sd05_f1f3 as X
from test_sd05_f1f3 import E, B
import campaignops.attempt as A

def setUpModule():
    X.setUpModule()

class Probe(X.F3UsageTelemetryTests):
    def run_raw(self, content):
        orig = open
        # finalize writes lines with '\n'; we overwrite progress.jsonl afterwards via a patched helper
        st, sup = X.setup_campaign(self, witness=True)
        rid, _ = sup.budget.reserve('one', {E: 80}, owner={'stage': 'work', 'attempt': 1})
        fs = X.T.FakeSystemd()
        X.live_attempt(st, fs, inv=None, reservation=rid, startedAt=X.iso_of(__import__('time').time()))
        d = st.attempt_dir('work', 1)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'progress.jsonl'), 'w') as f:
            f.write(content)
        print('\nread_usage ->', A.read_usage(d))
        X.write(os.path.join(d, 'exit.json'), {'exitCode': 0, 'signal': None})
        with X.fake(fs):
            sup.finalize(sup.stage('work'), st.status()['stages']['work']['attempts'][0], {'Result': 'success'})
        settle = [r for r in B.Budget.for_campaign(st.dir).entries() if r.get('kind') == 'settle']
        e = settle[-1] if settle else None
        print('settle ->', e and (e['charged'], e['telemetry'], e.get('invalid')))
        return e

    def test_a_single_no_newline(self):
        self.run_raw('{"kind":"usage","amounts":{"%s":120}}' % E)
    def test_b_valid0_then_truncated120(self):
        self.run_raw('{"kind":"usage","amounts":{"%s":0}}\n{"kind":"usage","amounts":{"%s":120}}' % (E, E))
    def test_c_valid120_then_usage_without_amounts(self):
        self.run_raw('{"kind":"usage","amounts":{"%s":120}}\n{"kind":"usage"}\n' % E)
    def test_d_valid120_then_empty_amounts(self):
        self.run_raw('{"kind":"usage","amounts":{"%s":120}}\n{"kind":"usage","amounts":{}}\n' % E)
    def test_e_kind_list(self):
        self.run_raw('{"kind":["usage"],"amounts":{"%s":120}}\n' % E)
    def test_f_crlf(self):
        self.run_raw('{"kind":"usage","amounts":{"%s":120}}\r\n' % E)
    def test_g_kind_dup_same_value(self):
        self.run_raw('{"kind":"usage","kind":"usage","amounts":{"%s":10}}\n' % E)
    def test_h_nested_dup_inside_counter(self):
        self.run_raw('{"kind":"usage","amounts":{"%s":{"a":1,"a":2}}}\n' % E)
