"""Offline checks. Run with Python 3.10+ and the two extracted handoff roots as positional arguments."""
import csv, gzip, hashlib, json, math, sys, collections, struct, itertools
from pathlib import Path
assert __debug__
root=Path(sys.argv[1])
study=Path('research/multi-security-d1-pool')
d=root/study/'assignment05a/preparation'
a=Path(sys.argv[2])/study
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def get(p):return json.load(gzip.open(p) if p.suffix=='.gz' else p.open())
def rows(p):return list(csv.DictReader(p.open()))
def seed(*s):return '-'.join('%08x'%x for x in struct.unpack('<4I',hashlib.sha256('|'.join(map(str,('msd1-a05a',)+s)).encode()).digest()[:16]))
mf=list(csv.DictReader((root/'MANIFEST.tsv').open(),delimiter='\t'))
files={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
assert files=={e['path'] for e in mf}|{'MANIFEST.tsv','SHA256SUMS'}
assert all((root/e['path']).stat().st_size==int(e['bytes']) and digest(root/e['path'])==e['sha256'] for e in mf)
pins=get(d/'PINS.json')['files']
assert all(digest(root/q)==h for q,h in pins.items())
print('Verified manifest',len(mf),'pins',len(pins))
for k,v in get(d/'pilot/PILOT_SPEC.json')['pins'].items():
 z=(root/v['path']).read_bytes()
 if hashlib.sha256(z).hexdigest()!=v['sha256']:
  print('STALE',k,v['sha256'],'current',hashlib.sha256(z).hexdigest(),'prefix matches at length',[i for i in range(len(z)) if hashlib.sha256(z[:i]).hexdigest()==v['sha256']])
for p in ['security-discovery05/results/SD05_FREEZE.json','security-discovery03/data/DOOR_PINS.json']:
 if (a/p).exists():assert digest(root/study/p)==digest(a/p);print('SD05 exact',p)
f=get(root/study/'security-discovery05/results/SD05_FREEZE.json')['freeze']
books={c['id']:c['bookOrder'] for c in f}
assert len(books)==len(set(tuple(b) for b in books.values()))==60
order='DE GDX IBB XME XLB EWA SLV XLV KBE XBI ITB'.split()
assert all(x==sorted(set(x),key=order.index) for x in books.values())
print('Sizes',collections.Counter(map(len,books.values())))
doors=get(root/study/'security-discovery03/data/DOOR_PINS.json')['symbols']
mat=get(d/'plan/job-matrix.json')
jobs=mat['search']+mat['confirmation']
streams=[]; counts=collections.Counter(); budget=collections.Counter()
for j in jobs:
 c,b,k=j['cutoff'],j['composition'],j.get('arm','confirm')
 counts[c,b,k]+=1
 assert j['books']==books[b] and j['door']=='D'+c[1:]
 n=len(books[b])
 if k!='confirm':
  assert j['plannedBound']==52589 and j['seed']['hex']==seed(c,b,k,'search')
  assert j['selectionSeeds']==[seed(c,b,k,'select',i) for i in [1,2]]
  streams.extend([j['seed']['hex'],*j['selectionSeeds']])
  for sym in books[b]:
   assert all(doors[sym]['doors'][j['door']][x]==v for x,v in j['doorPins'][sym].items())
 else:
  assert j['plannedBound']==3940+29+n+1+264*(c!='C19')
  assert j['confirmationSeeds']==[seed(c,b,'confirm',i) for i in [1,2,3]]
  streams.extend(j['confirmationSeeds'])
 assert sum(j['requested'].values())==j['plannedBound']
 budget.update(j['requested'])
assert counts==collections.Counter(itertools.product(['C19','C21','C23','C24'],books,['seeded','unseeded','plain','confirm']))
assert len(streams)==len(set(streams))==2880
print('jobs',len(jobs),'RNG labels',len(streams),'counts',budget)
total=math.ceil(sum(budget.values())*101/100)
plan=get(d/'plan/plan.json')
cs=plan['pilot']['components']
cost=[sum(x[k] for x in cs) for k in ['normalRequested','worstRequested','normalGpuS','worstGpuS']]
print('normal/max requests, normal/max seconds',cost,'subtotal',sum(budget.values()),'plan',total,'incl maximum pilot',total+cost[1])
for k in ['central','conservative']:
 s=plan['gpuModel']['totalS'][k]
 print(k,'matrix rounded seconds',round(sum(float(j['gpuS_'+k]) for j in rows(d/'plan/job-matrix.csv')),2),'model',s)
 for spent in [0,*cost[2:]]:
  print('prior',spent,'allowed modeled hours',(144000-spent)/3960,'sizing hours',(1.1*s+spent)/3600,'margin s',144000-(1.1*s+spent))
for n in [19,24]:
 rate,floor,over=(.00177,.884,11.5) if n==19 else (.00255,1.209,25)
 print('D',n,'short',over+7*floor+16384*rate,'full',over+45*floor+52560*rate)
print('P5 omitted call floor+6*r',1.209+.00397*6)
for i in [1,2]:
 data=[json.loads(line) for line in (d/f'evidence/host/baseline-{i}.raw.jsonl').read_text().splitlines()]
 print('Baseline',i,len(data),'duration s',round(data[-1]['mono']-data[0]['mono'],2))
 for k,fun in [('available',lambda x:x['mem']['MemAvailable']/2**30),('disk',lambda x:x['space'][0]['availBytes']/2**30),('VRAM MiB',lambda x:x['gpu']['freeMiB']),('util',lambda x:x['gpu']['util']),('swap used',lambda x:(x['mem']['SwapTotal']-x['mem']['SwapFree'])/2**30),('QEMU RSS',lambda x:x['qemu'][0]['rssBytes']/2**30)]:
  seq=list(map(fun,data)); print(k,'min/max',round(min(seq),4),round(max(seq),4))
 for k in ['pswpin','pswpout','oom_kill']:
  print(k,'counter change',data[-1]['vm'][k]-data[0]['vm'][k])
for file,key in [('tool/acceptance/acceptance-matrix.json','scenarios'),('runner/e2e/e2e-matrix.json','groups'),('rf1/affected/rf1-matrix.json','scenario'),('rf1/fixed/rf1-matrix.json','scenario')]:
 obj=get(d/'evidence'/file)[key]; obj=obj if type(obj)==list else [obj]
 print(file,len(obj),collections.Counter(cc['ok'] for x in obj for cc in x['checks']))
for p in [d/'evidence/integration/verify-integration.final.json.gz',d/'verify/prep-verify.json']:
 print(p.name,collections.Counter(x.get('ok',x.get('result')) for x in get(p)['checks']))
print('Watchdog',get(d/'evidence/c2/c2-observe.json')['passes'])
chainfile=a/'security-discovery04/results/chronology/chains.json.gz'
rec=get(d/'evidence/risk/continuous-risk-reconstruction.json')
assert digest(chainfile)==rec['summary']['inputs']['chainsSha256']
src={x['subset']:x['legacy'] for x in get(chainfile)['chains'] if x['legacy']['status'] in ['strict','legacy','unsupported']}
assert len(src)==len(rec['chains'])==204
print('chain status',collections.Counter(l['status'] for l in src.values()))
for x in rec['chains']:
 l=src[x['subset']]
 assert all(l[k]==x[k] for k in ['status','net','markedDd','charges'])
 assert l['continuousBankedDdLiq']==x['a04dFull']
 assert [z['sliceBankedDdLiq'] for z in l['parts']]==[z['sealed'] for z in x['resetChecks']]
 strict=l['net']>0 and l['markedDd']<=40000 and max(max(p['sliceBankedDdLiq'],p['slicePrincipalLossLiq']) for p in l['parts'])<=25000
 assert strict==l['strict']
 if strict:print('strict',x['subset'],l['net'],l['markedDd'],x['a04dFull'],x['gapAwareFull'],x['gapsExact'])
print('Gap sensitivity',sum(x['gapAwareFull']!=x['a04dFull'] for x in rec['chains']),'bound only incl empty',collections.Counter(g['pathPoints']==0 for x in rec['chains'] for g in x['gaps'] if not g['exact']))
print('Positive gaps',sum(g['gap']>0 for x in rec['chains'] for g in x['gaps']))
s=rows(a/'security-discovery05/results/tables/sixty.csv')
w=[x for x in s if float(x['c24CentreNet'] or 0)>388031]
assert {x['id'] for x in w}=={x['id'] for x in get(d/'evidence/risk/c24-nominal-exceedances.json')['rows']}
print('C24',len(w),collections.Counter(x['chainLegacy'] for x in w))
# Recompute the job model with the protocol call counts; no dependency on plan.py.
pl=plan['gpuModel']['planning']
def model(key,door):
 rates=pl[key]
 if door in rates:return rates[door]
 return rates['D19']+(rates['D24']-rates['D19'])*(pl['sessions'][door]-1006)/(2264-1006)
def bill(door,conservative,steps):
 s=model('freshProcessOverheadS' if conservative else 'jobOverheadS',door)
 floor=model('callFloorS',door)
 for stage,units in steps:
  cost=units*model(stage+('SmallCall5BookMs' if conservative else 'BatchedMs'),door)/1000
  s+=floor+cost if conservative else max(floor,cost)
 return s
def calls(p1=(),p2=()):return [('p1',n) for n in p1]+[('p2',n) for n in p2]
for con in [False,True]:
 S=0
 for job in jobs:
  if job['kind']=='search':
   steps=calls([4096]*3+[1024]*33+[490]*8+[2560])
  else:
   steps=calls([], [20,80,3840,job['size']+1])
   if job['cutoff']!='C19':steps+=calls([256],[8])
  S+=bill(job['door'],con,steps)
 print('independently summed',round(S,1))
 assert round(S,1)==plan['gpuModel']['totalS']['conservative' if con else 'central']
short=calls([4096]*3+[1024]*4)
print('P1 worst if both extra attempts are D24',math.ceil(bill('D19',True,short)*5+bill('D24',True,short)*7))
print('P5 worst if concentration reruns separate as in job_gpu_s',math.ceil(2*bill('D24',True,calls([256],[20,80,3840,8,6]))))
print('combined worst with only these two changes',cost[3]-732-95+math.ceil(bill('D19',True,short)*5+bill('D24',True,short)*7)+math.ceil(2*bill('D24',True,calls([256],[20,80,3840,8,6]))))
print('P0 worst equal repeats',sum(2*model('freshProcessOverheadS',v) for v in ['D19','D21','D23','D24']),'if 4 extras all D24',sum(model('freshProcessOverheadS',v) for v in ['D19','D21','D23','D24'])+100)
for base,sums in [(root,root/'SHA256SUMS'),(root,d/'CHECKSUMS.sha256'),(d.parent,d.parent/'CHECKSUMS.sha256')]:
 lines=sums.read_text().splitlines()
 for line in lines:
  h,q=line.split(None,1)
  assert digest(base/q)==h
 print('checksums',sums.relative_to(root),len(lines))
tool=root/'tools/multi-security-d1-pool/a05a'
test=get(d/'evidence/runner/e2e/e2e-matrix.json')
for k,file in [('runnerSha256','runner.py'),('selectionSha256','selection.py'),('scriptSha256','e2e_runner.py')]:
 print(file,'matches test record',digest(tool/file)==test[k])
print('risk script matches',digest(tool/'risk_reconstruct.py')==rec['summary']['scriptSha256'])
for p in (d/'evidence/historical').glob('*.output.txt'):
 print(p.name,collections.Counter(s.split()[0] for s in p.read_text().splitlines() if s.startswith(('PASS ','FAIL '))))
print('historical attribution JSON', {k:v for k,v in get(d/'evidence/historical/verify_gate_sd05.post-integration.attribution.json').items() if k in ['preIntegration','postIntegration']})
print('Risk output cents only',all(round(g['sealed'],2)==g['sealed'] for r in rec['chains'] for g in r['resetChecks']))
print('Bound-only fold and stored points',collections.Counter((g['fold'],g['pathPoints']) for x in rec['chains'] for g in x['gaps'] if not g['exact']))
