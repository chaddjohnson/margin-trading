"""Small offline negative tests for the supplied A05A synthetic verifier and host guard.
Use only against the reviewed source snapshot. No systemd, market data, real ledger or device needed.
"""
from pathlib import Path
import tempfile, json, os, sys, contextlib, io, types
from unittest.mock import patch
root=Path(sys.argv[1]).resolve()
d=root/'research/multi-security-d1-pool/assignment05a/preparation'
sys.path[:0]=[str(root/'tools/multi-security-d1-pool/a05a'),str(root/'tools/campaign')]
import runner as r
from campaignops import hostguard as h
def write(p,x):r.write_atomic(str(p),r.canon(x))
def read(p):return json.loads(Path(p).read_bytes())
with tempfile.TemporaryDirectory() as td,patch.dict(os.environ,{},clear=True):
 p=Path(td); path=p/'plan.json'
 obj=read(d/'plan/job-matrix.json')
 for k in ('search','confirmation'):obj[k]=[j for j in obj[k] if j['cutoff']=='C19' and j['composition']=='SD05-01']
 write(path,obj)
 jobs,sha,_=r.load_jobs(path)
 rec=r.Records(td)
 closed={}
 for i,j in enumerate(jobs):
  if j['kind']=='confirmation':j=dict(j,confirmList=r.confirm_list_of(rec,jobs,j))
  y,n=r.synthetic_job(j,None); dest=Path(rec.job_dir(j)); write(dest/'result.json',y)
  rid='id'+str(i)
  closed[rid]={'id':rid,'kind':'settle','job':j['job']+'-a1-t1','outcome':'complete','charged':{'requestedEvaluations':n}}
  write(dest/'complete.json',dict(job=j['job'],resultSha256=r.sha_file(dest/'result.json'),reservation=rid,used=n,attempt=1,try_=1))
  v=read(dest/'complete.json');v['try']=v.pop('try_');write(dest/'complete.json',v)
  r.append_line(rec.ledger,dict(kind='start',job=j['job'],attempt=1,reservation=rid,reserved=n,**{'try':1}))
  r.append_line(rec.ledger,dict(kind='end',job=j['job'],reservation=rid,outcome='complete',used=n))
 sel=r.selection_for(rec,jobs,'C19');q=Path(rec.selection_path('C19'));write(q,sel);H=r.sha_file(q)
 r.append_line(rec.seals,dict(cutoff='C19',path='C19/selection.json',sha256=H))
 rec.save_checkpoint(dict(schema='msd1-a05a-runner-checkpoint/1',planSha256=sha,done=[j['job'] for j in jobs],sealed={'C19':H}))
 def verify(name,phase='final'):
  settings=dict(MT_VERIFY_PHASE=phase,MT_TOOL='mock',MT_CHECKPOINT_EXPECT_DONE='4')
  with patch.dict(os.environ,settings),patch.object(r,'CampaignLedger',lambda:types.SimpleNamespace(closed=lambda:closed)),contextlib.redirect_stdout(io.StringIO()) as out:
   rc=r.verify(types.SimpleNamespace(jobs=path,results=td))
  print(name,phase,rc,out.getvalue().strip())
 verify('Clean control')
 f=Path(rec.job_dir(jobs[0]))/'complete.json';v=read(f)
 for name,change in [('Duplicate reservation',dict(v,reservation='id1')),('Wrong usage and job',dict(v,used=0,job='other')),('Empty completion',{}),('Broken hash control',dict(v,resultSha256='bad'))]:
  write(f,change);verify(name)
 write(f,v)
 item=closed.pop('id0');verify('No settlement','resume');verify('No settlement control'); closed['id0']=item
 closed['id0']=dict(item,kind='reconcile',outcome='unknown');verify('Reconciled, no successful settlement');closed['id0']=item
 j=jobs[0];rr=f.parent/'result.json';a=read(rr);a['centres'][0]['selR']+=1;write(rr,a);write(f,dict(v,resultSha256=r.sha_file(rr)))
 assert r.sha_file(rr)!=sel['inputs'][j['job']]
 verify('Changed output + matching local completion, unchanged sealed input hashes')
 # Only ambient metrics are mocked. Use the real code to read an existing disposable cgroup directory.
 T=h.parse_thresholds(read(d/'host/THRESHOLDS-v2.json'))
 fake='/u/test.slice/attempt.service'; sl=p/'u/test.slice'; (p/fake[1:]).mkdir(parents=True)
 inj=p/'host.json';ambient=dict(memAvailableBytes=30*2**30,majorFaultsPerSecond=0,pagingPerSecond=0,psi={k:0 for k in h.PSI_REQUIRED},diskAvailableBytes=200*2**30,diskAwaitMs=0)
 write(inj,ambient);os.environ[h.TEST_HOST_ENV]=str(inj)
 sampler=h.Sampler(cgroup_root=td)
 for k,n in [('memory.current',10**9),('memory.peak',10**9),('memory.high',44*2**30),('memory.events','oom 0\noom_kill 0')]: (sl/k).write_text(str(n))
 (sl/'attempt.service/memory.events').write_text('oom 0\noom_kill 0')
 for key in ['healthy control','memory.current','memory.peak','memory.events','missing meminfo control']:
  if key.startswith('memory.'):(sl/key).unlink()
  if key.startswith('missing'):write(inj,dict(ambient,memAvailableBytes=None))
  x=sampler.sample(attempt_cgroup=fake,slice_high_bytes=44*2**30)
  print('Cgroup',key,h.evaluate([x],T)['verdict'],'missing',x['missing'])
 # Same-arm comparison after pooling
 def point(i,arm,score,p10):return dict(id=i,key=i,arm=arm,selR=score,selP10=p10,selP90Dd=1,centreBankedDd=1,centreMarkedDd=1,centrePrincipalLoss=1,activeInputs=1)
 pool=[point(str(i),'seeded',1000-i,800-i) for i in range(10)]+[point('u','unseeded',900,850),point('p1','plain',500,400),point('p2','plain',495,490)]
 choices=r.SEL.confirm_list(pool)
 print('Selected by pooled confirmation:',[x['id'] for x in choices],'best within plain:',r.SEL.robust_order(pool[-2:])[0]['id'])
 # One carried trade. Liquidation value is 80 then 60 then 100. Only the last mark is realized.
 # No sale, adoption, change to the strategy or fee at the artificial boundary.
 import risk_reconstruct as risk
 full=risk.GapAware()
 full.slice([dict(liq=80,r=0),dict(liq=60,r=0),dict(liq=100,r=100)],100,100,0,0)
 split=risk.GapAware()
 split.slice([dict(liq=80,r=0)],80,0,0,0)
 split.slice([dict(liq=-20,r=0),dict(liq=20,r=100)],20,100,0,-80)
 print('GapAware with unchanged position, no switch, identical economics: unsplit',full.value(),'split',split.value())
 # Separate upward and downward perturbations at the round-to-cent boundary.
 for g in [-80.004,-79.996]:
  path=[dict(liq=-100,r=0)]
  reset=risk.reset_of(path,g)
  print('input gap',g,'reset',reset,'inferred gap and exact flag',risk.gap_of(reset,risk.path_m(path)))
