"""Offline diagnostic for the supplied OPS01B snapshot. Temporary state and simulated systemd only."""
import os, sys, json, time, unittest, subprocess
from pathlib import Path
from unittest.mock import patch
tool = Path(sys.argv[1]).resolve()
sys.path[:0] = [str(tool/'tests'), str(tool)]
from campaignops import release
import test_ops01b as t
expected = 'e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b'
if release.digest() != expected:
    raise SystemExit('Not the archived 2.1.0 tool')
print('tool',expected)
t.setUpModule()
def report(label, **values):
    print(label, json.dumps(values,sort_keys=True))
def gate(test, mode):
    st,sup = test.ready()
    fs=t.FakeSystemd()
    unit=st.attempt_unit('work',1)
    if mode!='clear':
        fs.active(unit,'mock-other')
    if mode=='reloading':
        fs.units[unit].update(ActiveState='reloading',SubState='reload')
    calls=[]
    def manager(argv,*args,**kw):
        if argv[:3]==[t.S.SYSTEMCTL,'--user','list-units']:
            if mode.endswith('unavailable'):
                calls.append(1)
                return subprocess.CompletedProcess(argv,1,'','simulated listing failure')
            calls.append(0)
        return fs(argv,*args,**kw)
    with t.fake(manager):
        if mode.startswith('restart-'):
            sup.reconcile()
        else:
            sup.step(st.status())
    report('gate-'+mode,list_rc=calls,worker=(fs.units.get(unit) or {}).get('ActiveState'),
           state=st.status()['state'],terminal=os.path.exists(st.p('terminal.json')),
           success=any(n.get('kind')=='delivery-complete' for n in t.notifications(st)),
           gate_events=len(t.events(st,'gate-reached')))
def watchdog(test,mode):
    st,sup=t.setup_campaign(test,witness=True)
    fs=t.FakeSystemd()
    unit=st.supervisor_unit()
    worker=t.live_attempt(st,fs)
    if mode=='launch-fails': fs.plan(unit,'fail')
    start=time.time()
    actions=[]
    with t.fake(fs):
        for i in range(13):
            fs.show_fail=lambda u: u==unit and (mode=='query-fails' or (mode=='transient' and i==0))
            now=start+60*i
            with patch.object(t.W.time,'time',return_value=now),patch.object(t.W,'utcnow',return_value=t.iso_of(now)):
                actions.append(t.W.run_pass(st.root)['actions'][st.cid])
            if mode=='transient' and fs.starts(unit): break
    s=st.status()
    report('watchdog-'+mode,passes=len(actions),simulated_seconds=i*60,errors=len(t.events(st,'watchdog-error')),
           attempts=len(fs.starts(unit)),state=s['state'],critical=(s.get('critical') or {}).get('state'),
           worker=fs.units[worker]['ActiveState'],notices=[n['kind'] for n in t.notifications(st)],
           escalations=len(t.events(st,'watchdog-escalation')),last_action=actions[-1].split(':')[0])
def budget(test,mode,raw):
    st,sup=t.setup_campaign(test,witness=True)
    rid,_=sup.budget.reserve('one',{t.E:80},owner={'stage':'work','attempt':1})
    fs=t.FakeSystemd()
    t.live_attempt(st,fs,inv=None,reservation=rid,startedAt=t.iso_of(time.time()))
    d=Path(st.attempt_dir('work',1))
    d.mkdir(exist_ok=True,parents=True)
    (d/'progress.jsonl').write_text(raw+chr(10))
    t.write(d/'exit.json',{'exitCode':0,'signal':None})
    with t.fake(fs):
        sup.finalize(sup.stage('work'),st.status()['stages']['work']['attempts'][0],{'Result':'success'})
    entry=next(r for r in t.read_jsonl(st.p('budget.jsonl'))[0] if r['kind']=='settle')
    incidents=sup.budget.totals()['incidents']
    for incident in incidents:
        sup.budget.acknowledge(incident['id'],'simulated owner','fixture acknowledgement')
    with t.fake(t.FakeSystemd()):
        sup.step(st.status())
    report('usage-'+mode,charged=entry['charged'][t.E],telemetry=entry['telemetry'],incidents=len(incidents),
           gate_after_ack_if_any=st.status()['state'],terminal=os.path.exists(st.p('terminal.json')))
case=t.B6GateTests()
try:
    for mode in ('clear','active','unavailable','reloading','restart-active','restart-unavailable'): gate(case,mode)
    for mode in ('launch-fails','transient','query-fails'): watchdog(case,mode)
    budget(case,'counter','{"kind":"usage","amounts":{"requestedEvaluations":120,"requestedEvaluations":0}}')
    budget(case,'object','{"kind":"usage","amounts":{"requestedEvaluations":120},"amounts":{"requestedEvaluations":0}}')
    budget(case,'object-reversed','{"kind":"usage","amounts":{"requestedEvaluations":0},"amounts":{"requestedEvaluations":120}}')
    budget(case,'kind','{"kind":"usage","amounts":{"requestedEvaluations":120},"kind":"progress"}')
finally:
    case.doCleanups()
