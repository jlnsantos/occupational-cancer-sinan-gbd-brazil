"""Input: local folder containing original A1 and B archives. No network access."""
import csv,sys,hashlib,zipfile,io
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent
def estimate(inc,paf,sdi,sdp,group,n):
 rng=np.random.default_rng(20261217)
 for structure in ['shared','by_site']:
  for rho in [-0.5,0,0.5]:
   # Standard normal input shocks with within-stratum correlation rho.
   idx=np.zeros_like(group) if structure=='shared' else group
   results=[]
   for start in range(0,n,500):
    x,y=rng.normal(size=(2,min(500,n-start),int(idx.max())+1))
    z=rho*x+(1-rho*rho)**.5*y
    e=(inc*np.exp(x[:,idx]*sdi)*np.minimum(1,paf*np.exp(z[:,idx]*sdp))).sum(axis=1)
    results.extend(e.tolist())
   for size in sorted({min(2000,n),min(20000,n),n}):
    v=np.asarray(results[:size])
    yield [structure,rho,size,*np.quantile(v,[.025,.5,.975]),*np.quantile(71800/v,[.025,.5,.975])]
def load(folder):
 data={'inc':{},'paf':{}}
 for ln in (here/'SHA256SUMS.txt').read_text(encoding='utf-8-sig').splitlines():
  sha,f=ln.split(' *')
  if not f.startswith(('A1_','B_')):continue
  source=folder/f
  if hashlib.sha256(source.read_bytes()).hexdigest()!=sha:raise ValueError('Hash inconsistente: '+f)
  kind='inc' if f.startswith('B_') else 'paf'
  with zipfile.ZipFile(source) as z:
   filename,=[x for x in z.namelist() if x.endswith('.csv')]
   with z.open(filename) as raw:
    for r in csv.DictReader(io.TextIOWrapper(raw,encoding='utf-8-sig')):
     if r['location_id']!='135' or r['sex_id'] not in ('1','2') or r['age_id']!='22':continue
     k=(int(r['cause_id']),int(r['sex_id']),int(r['year']))
     if k[0] not in (426,483,423,465,487,471,447) or not 2007<=k[2]<=2023:continue
     if kind=='paf' and (r['measure_id']!='3' or r['metric_id']!='2' or r['rei_id']!='127'):continue
     if kind=='inc' and (r['measure_id']!='6' or r['metric_id']!='1'):continue
     if k in data[kind]:raise ValueError(('Duplicate cell',k))
     x,l,h=[float(r[col]) for col in ('val','lower','upper')]
     data[kind][k]=(x,np.log(h/l)/3.92 if h>l>0 else 0.)
 keys=sorted(data['inc'])
 if len(keys)!=221 or not all(k in data['paf'] for k in keys):raise ValueError('Conferir chaves, sexo, causa e ano no arquivo nacional')
 inc,si=np.array([data['inc'][k] for k in keys]).T
 paf,sp=np.array([data['paf'][k] for k in keys]).T
 if not np.isfinite(inc@paf) or abs(inc@paf-98130.636)>.01:raise ValueError('Referência nacional não reproduzida')
 return inc,paf,si,sp,np.unique([k[0] for k in keys],return_inverse=True)[1]
if __name__=='__main__':
 if len(sys.argv)>1 and sys.argv[1]=='--test':
  test=list(estimate(np.array([1.,2.]),np.array([.1,.2]),np.zeros(2),np.zeros(2),np.arange(2),501))
  assert len(test)==6 and all(row[3:6]==[.5,.5,.5] for row in test)
  print('Synthetic test only. No GBD data used.');sys.exit()
 inputs=load(Path(sys.argv[1]) if len(sys.argv)>1 else here/'gbd')
 with (here/'monte_carlo_local.csv').open('w',newline='',encoding='utf8') as f:
  w=csv.writer(f);w.writerow('structure rho n E025 E50 E975 R025 R50 R975'.split());w.writerows(estimate(*inputs,100000))
