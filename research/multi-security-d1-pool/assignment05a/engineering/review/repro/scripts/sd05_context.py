"""Recompute the SD05 membership and review tables from the extracted SD05 archive. Python 3.10+."""
from pathlib import Path
import collections, csv, gzip, hashlib, itertools, json, sys

if not __debug__:
    raise SystemExit("Use Python without optimization so verification assertions are active.")
root = Path(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
study = root/'research/multi-security-d1-pool'
p = study/'security-discovery04'
d = study/'security-discovery05'

def load(q):
    with (gzip.open(q) if str(q).endswith('.gz') else open(q,'rb')) as f:
        return json.load(f)

def digest(obj):
    return hashlib.sha256(json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode()).hexdigest()

for row in (root/'SHA256SUMS').read_text().splitlines():
    expected, fn = row.split(None,1)
    assert hashlib.sha256((root/fn).read_bytes()).hexdigest() == expected, fn

fr=load(d/'results/SD05_FREEZE.json')
cr=load(d/'results/continuous-risk-exposure.json')
ch=load(p/'results/chronology/chains.json.gz')
ra=load(p/'analysis/rankings.json')
tt=load(p/'analysis/C24-tested.json.gz')
cs=[load(p/f'results/C{n}/selection.json') for n in [19,21,23,24]]
R={t['subset']:t for t in ra['ranking']}
F=[f['set'] for f in fr['freeze']]
C={t['subset']:t for t in ch['chains']}
A=[{s['subset']:s['selected'] for s in c['subsets'] if s['selected']} for c in cs]
L={k:c['legacy'] for k,c in C.items() if not c['legacy']['abstained']}
T={t['key']:t for t in tt['tested']}
M={k:T[v['key']] for k,v in A[3].items()}
sig=lambda x:collections.Counter(x)
N=388031
assert digest({k:v for k,v in fr.items() if k!='contentSha256'}) == fr['contentSha256'] == 'ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7'
assert digest({k:v for k,v in cr.items() if k!='contentSha256'}) == cr['contentSha256']
reg=load(d/'results/registry.json')
assert digest(reg['rows']) == reg['contentSha256'] == fr['registryContentSha256']
# Shortlist B transcribed independently from SD04 NEXT section 2. C24 centre choices
# use the local 2 percent band, followed by global ordering of those selections.
u="DE GDX IBB XME XLB EWA SLV XLV KBE XBI ITB".split()
allsets={'+'.join(s) for i in range(1,6) for s in itertools.combinations(u,i)}
assert allsets==set(C)==set(R) and all(set(x['subset'] for x in c['subsets'])==allsets for c in cs)
B=['DE','GDX','IBB','XME','XLB','EWA','SLV','XLV','KBE','XBI','ITB']+'DE+SLV DE+XLB DE+XBI IBB+KBE EWA+SLV DE+GDX XME+XBI GDX+ITB GDX+XME GDX+KBE IBB+XLV IBB+EWA DE+XLB+SLV GDX+KBE+ITB DE+GDX+KBE DE+GDX+XME DE+GDX+IBB GDX+XME+ITB GDX+XME+SLV GDX+IBB+XME DE+GDX+XME+KBE DE+GDX+IBB+XME DE+GDX+IBB+KBE GDX+XME+KBE+ITB GDX+EWA+SLV+ITB DE+GDX+KBE+ITB DE+GDX+IBB+XME+KBE DE+GDX+IBB+XME+XLV GDX+EWA+SLV+KBE+ITB'.split()
assert F[:40]==B
assert set(L)==set(A[0])&set(A[1])&set(A[2])
for s in C:
 assert C[s]['picks']==[a.get(s,{}).get('key') for a in A[:3]]
def excess(c):
 return [max(0,c['markedDd']-40000)]+[max(0,x[k]-25000) for x in c['parts'] for k in ('slicePrincipalLossLiq','sliceBankedDdLiq')]
def label(c):
 if c['net']<=0 or c['markedDd']>40000:return 'unsupported'
 return 'strict' if max(excess(c))==0 else 'legacy'
for s in L:
 for mode in ['legacy','flat']:
  c=C[s][mode]
  assert label(c)==c['status']
  assert abs(sum(x['sliceNet']-(x['charge'] or 0) for x in c['parts'])-c['net'])<0.011
  assert abs(max(max(x['sliceDd'],x['crossTerm']) for x in c['parts'])-c['markedDd'])<0.011
print('chain types',sig(label(c) for c in L.values()),len(L))
print('marked,principal,banked,all3',sig((c['markedDd']<=40000,max(p['slicePrincipalLossLiq'] for p in c['parts'])<=25000,c['continuousBankedDdLiq']<=25000) for c in L.values()))
q=[x for x in tt['tested'] if x['qualified']]
def bsort(q):
 limit=max(x['robust'] for x in q)*.98
 return sorted(q,key=lambda x:(x['robust']<limit,-(x['p10'] if x['robust']>=limit else x['robust']),x['p90Dd'],x['bdLiq'],x['dd'],x['plLiq'],x['activeInputs'],x['id'],x['key']))
q=bsort(q)
assert [r['key'] for r in cs[3]['ranking']]==[t['key'] for t in q]
groups=collections.defaultdict(list)
for t in q:groups[t['subset']].append(t)
first={s:bsort(g)[0] for s,g in groups.items()}
print("band matches",M==first)
first={t['subset']:t for t in bsort(list(first.values()))}
nom=lambda s:(-(R[s]['bestNominal'] or {'net':-1e20})['net'],-R[s]['bestAny']['net'],s)
nr={s:i for i,s in enumerate(sorted(R,key=nom),1)}
rr={s:i for i,s in enumerate(first,1)}
ov={s:i for i,s in enumerate(list(first)+sorted(allsets-first.keys(),key=nom),1)}
assert all((nr[s],rr.get(s),ov[s])==(v['positions']['nominal'],v['positions']['robust'],v['rank']) for s,v in R.items())
p=allsets-set(B)
pick=B.copy()
def add(group,n):
 rows=[s for s in group if s not in pick][:n]
 print(len(group),rows)
 pick.extend(rows)
pair=lambda s:sorted([rr.get(s,100000),nr[s]])
add(sorted((s for s in p if min(pair(s))<=20),key=lambda s:(pair(s),ov[s],s)),5)
add(sorted((s for s in p if s in L and L[s]['net']>0 and max(excess(L[s]))>0),key=lambda s:(max(excess(L[s])),sum(excess(L[s])),-L[s]['net'],ov[s],s)),5)
add(sorted([s for s in p if (s in L and label(L[s])=='legacy') or (s not in L and s in first)],key=ov.get),3)
for probe in ['S6','S7']:add(list(dict.fromkeys(t['subset'] for t in q if probe in t['strata'] and t['subset'] in p)),2)
for i in [1,2,3]:
 g=[s for s in ov if (1 if s in first else 2 if any(s in a for a in A) else 3)==i]
 pick.append(g[(len(g)-1)//2])
print('all slots',pick==F,[(a,b) for a,b in zip(pick,F) if a!=b])
print('qualified',len(q),len(M),'positive-net',sum(t['net']>0 for t in q))
print('funding errors',sum(set(l['book'][3:] for l in t['lots'])!=set(t['subset'].split('+')) for t in q))
print('envelope issues',sum(t['dd']>40000 or t['bdLiq']>25000 or t['plLiq']>25000 or t['confirmEnvelopeP90']['bankedDdLiq']>25000 or t['confirmEnvelopeP90']['principalLossLiq']>25000 or t['confirmEnvelopeP90']['markedDd']>40000 or t['stress10']<=0 or t['confirm']['p10']<=0 for t in q))
assert pick == F and len(set(F))==60 and len(L)==204 and M=={**first}
assert len(q)==895 and len(M)==606
assert all(abs(sum(l['net'] for l in t['lots'])-t['net'])<0.0051 for t in q)

def write_table(name, rows):
    with (out/name).open('w',newline='',encoding='utf-8') as f:
        writer=csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

def performance(t):
    top=max(t['lots'],key=lambda x:x['net'])
    return dict(key=t['key'], selected=t['key']==M[t['subset']]['key'],
        net=t['net'], marked_dd=t['dd'], banked_dd=round(t['bdLiq'],2),
        principal_loss=round(t['plLiq'],2),R=t['robust'],confirmation_p10=t['confirm']['p10'],
        confirmation_marked_dd_p90=t['confirm']['p90Dd'],stress_10bps=t['stress10'],
        lots=len(t['lots']),held=t['held'],occupancy_pct=round(100*t['held']/t['sessions'],2),
        net_per_held_session=round(t['net']/t['held'],2),largest_gain_book=top['book'],
        entry=top['entry'],exit=top['exit'],largest_gain=round(top['net'],2),
        net_less_largest=round(t['net']-top['net'],2),net_above_N=t['net']>N,
        above_N_with_lower_marked_dd=t['net']>N and t['dd']<19460)

rows=[]
for i,s in enumerate(F):
    c=L.get(s)
    slots=fr['freeze'][i]
    perf=performance(M[s]) if s in M else {}
    row=dict(id=slots['id'],composition=s,group=slots['slotDetail'],**perf)
    row.update(chain_status=C[s]['legacy']['status'], flat_status=C[s]['flat']['status'])
    if c:
        row.update(chain_net=c['net'],chain_marked_dd=c['markedDd'],
                   largest_reset_banked_dd=max(x['sliceBankedDdLiq'] for x in c['parts']),
                   continuous_banked_dd=c['continuousBankedDdLiq'],
                   max_principal_loss=max(x['slicePrincipalLossLiq'] for x in c['parts']))
    rows.append(row)
write_table('frozen_60.csv',rows)
alts=[dict(id=fr['freeze'][F.index(t['subset'])]['id'],**performance(t)) for t in q if t['subset'] in F and t['net']>N and t['dd']<19460]
write_table('six_alternatives.csv',alts)
g=[r for r in rows if r.get('net_above_N')]
print('Higher net than N and chain labels',len(g),sig(r['chain_status'] for r in g))
print('Above fixed N after deducting largest gain',sum(r['net_less_largest']>N for r in g))
print('Largest trades',sig((r['largest_gain_book'],r['entry'],r['exit'],r['largest_gain']) for r in g))
print('Unselected lower marked DD and higher net',len(alts))
print('Continuous three caps', [s for s,c in L.items() if c['markedDd']<=40000 and c['continuousBankedDdLiq']<=25000 and max(x['slicePrincipalLossLiq'] for x in c['parts'])<=25000])
assert len(g)==22 and len(alts)==6
