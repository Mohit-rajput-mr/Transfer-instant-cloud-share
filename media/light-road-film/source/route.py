# keep flags per edge (no piece of road twice), county tour, then the clock time at which light enters every edge
import numpy as np, os, json, sys, numba as nb, time
from concurrent.futures import ProcessPoolExecutor
from order import SEQ,albers,D,C
os.makedirs(D+'/e',exist_ok=True)
@nb.njit(cache=True)
def edges(p,n,c,order):
    m=len(p); H=np.zeros(m,np.uint64); L=np.zeros(m,np.float32); K=np.zeros(m,nb.uint8); r=np.pi/180; o=np.zeros(len(n)+1,np.int64)
    for i in range(len(n)): o[i+1]=o[i]+n[i]
    cap=1
    while cap<2*m+2: cap*=2
    T=np.zeros(cap,np.uint64); mask=np.uint64(cap-1)
    for i in order:
        if c[i]==8: continue
        for j in range(o[i]+1,o[i+1]):
            ax,ay,bx,by=p[j-1,0],p[j-1,1],p[j,0],p[j,1]
            if ax==bx and ay==by: continue
            if ax>bx or (ax==bx and ay>by): ax,ay,bx,by=bx,by,ax,ay
            h=np.uint64(1469598103934665603)
            for v in (ax,ay,bx,by): h=(h^np.uint64(v&0xffffffff))*np.uint64(0x9E3779B97F4A7C15); h^=h>>np.uint64(29)
            if h==0: h=np.uint64(1)
            q=h&mask; dup=False
            while T[q]!=0:
                if T[q]==h: dup=True; break
                q=(q+np.uint64(1))&mask
            if dup: continue
            T[q]=h; H[j]=h; K[j]=1
            la=(ay+by)*.5e-6*r; w=1-.00669438*np.sin(la)**2; N=6378137/np.sqrt(w); M=6378137*(1-.00669438)/w**1.5
            L[j]=np.hypot((bx-ax)*1e-6*r*N*np.cos(la),(by-ay)*1e-6*r*M)
    return H,L,K
def step1(f):
    z=np.load(f'{D}/co/{f}.npz'); p,n,c=z['p'],z['n'],z['c']; H,L,K=edges(p,n,c,np.argsort(c,kind='stable')); np.savez(f'{D}/e/{f}.npz',H=H,L=L,K=K); m=p.mean(0)*1e-6; x,y=albers(*m); return f,float(x),float(y)
@nb.njit(cache=True)
def hil(x,y):
    d=0; s=32768
    while s>0:
        rx=1 if x&s else 0; ry=1 if y&s else 0; d+=s*s*((3*rx)^ry)
        if ry==0:
            if rx==1: x=65535-x; y=65535-y
            x,y=y,x
        s//=2
    return d
@nb.njit(cache=True)
def clock(p,n,L,K,o,t0,rev0x,rev0y):
    # light runs through the features in order o; every feature is entered at its nearer end. returns T at each vertex's edge start/end
    Ts=np.zeros(len(p)); Te=np.zeros(len(p)); s=np.zeros(len(n)+1,np.int64)
    for i in range(len(n)): s[i+1]=s[i]+n[i]
    t=t0; hx=rev0x; hy=rev0y
    for i in o:
        a,b=s[i],s[i+1]-1; da=(p[a,0]-hx)**2.+(p[a,1]-hy)**2.; db=(p[b,0]-hx)**2.+(p[b,1]-hy)**2.
        if da<=db:
            for j in range(a+1,b+1): Ts[j]=t; t+=L[j]*K[j]/299792458.; Te[j]=t
            hx,hy=p[b,0],p[b,1]
        else:
            for j in range(b,a,-1): Te[j]=t; t+=L[j]*K[j]/299792458.; Ts[j]=t
            hx,hy=p[a,0],p[a,1]
    return Ts,Te,t,hx,hy
def tour(P,s,e):
    # shortest-ish path through points P from s to near e
    n=len(P)
    if n==1: return [0]
    left=set(range(n))-{s}; o=[s]
    while left: k=min(left,key=lambda q:np.hypot(*(P[q]-P[o[-1]]))); o.append(k); left.remove(k)
    d=np.hypot(P[:,None,0]-P[None,:,0],P[:,None,1]-P[None,:,1]); de=np.hypot(*(P-e).T); o=np.array(o)
    return list(opt(o,d,de))
@nb.njit(cache=True)
def opt(o,d,de):
    n=len(o); imp=True; it=0
    while imp and it<60:
        imp=False; it+=1
        for i in range(1,n-1):
            for j in range(i+1,n):
                a,b,c=o[i-1],o[i],o[j]; old=d[a,b]+(d[c,o[j+1]] if j+1<n else de[c]); new=d[a,c]+(d[b,o[j+1]] if j+1<n else de[b])
                if new<old-1: o[i:j+1]=o[i:j+1][::-1].copy(); imp=True
        for i in range(1,n):          # move one county
            for j in range(0,n):
                if j==i or j==i-1: continue
                x=o[i]; pv=o[i-1]; nx=o[i+1] if i+1<n else -1
                g=d[pv,x]+(d[x,nx]-d[pv,nx] if nx>=0 else de[x]-de[pv]); a=o[j]; b=o[j+1] if j+1<n else -1
                ad=d[a,x]+(d[x,b]-d[a,b] if b>=0 else de[x]-de[a])
                if ad<g-1:
                    y=[o[k] for k in range(n) if k!=i]; jj=y.index(a); y.insert(jj+1,x)
                    for k in range(n): o[k]=y[k]
                    imp=True; break
    return o
if __name__=='__main__':
    t00=time.time(); st={s[2:]:k for k,s in enumerate(SEQ)}; F=sorted(f[:5] for f in os.listdir(D+'/co') if len(f)==9 and f[:2] in st); step1('06075')
    with ProcessPoolExecutor(4) as ex: I=list(ex.map(step1,F,chunksize=8))
    print('step1',time.time()-t00,flush=True)
    if os.path.exists(D+'/tour.json'): sys.exit()      # the county order is kept in the repo, so every build gives the same film
    P={i[0]:np.array(i[1:]) for i in I}; cen=[np.mean([P[f] for f in F if f[:2]==s[2:]],0) for s in SEQ]; o=[]; last=P['06075']
    for k,s in enumerate(SEQ):
        fs=[f for f in F if f[:2]==s[2:]]; Q=np.array([P[f] for f in fs]); st0=fs.index('06075') if k==0 else int(np.argmin(np.hypot(*(Q-last).T)))
        nx=cen[k+1] if k+1<len(SEQ) else Q[-1]; q=tour(Q,st0,nx); o+=[fs[i] for i in q]; last=Q[q[-1]]
    json.dump(o,open(D+'/tour.json','w')); print('tour',time.time()-t00,o[:8],flush=True)
