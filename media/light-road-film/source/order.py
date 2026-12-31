# One route over every road: states in a chain of neighbours, counties inside a state as a short tour, roads inside a county along a Hilbert curve.
import numpy as np, os, json, glob, numba as nb
from concurrent.futures import ProcessPoolExecutor
D=os.path.dirname(os.path.abspath(__file__)); C=299792458.0
SEQ='CA06 NV32 OR41 WA53 ID16 MT30 WY56 UT49 AZ04 NM35 CO08 NE31 SD46 ND38 MN27 WI55 MI26 IN18 IL17 IA19 MO29 KS20 OK40 TX48 LA22 AR05 MS28 AL01 FL12 GA13 SC45 NC37 TN47 KY21 OH39 WV54 VA51 DC11 MD24 DE10 PA42 NJ34 NY36 CT09 RI44 MA25 VT50 NH33 ME23 AK02 HI15'.split()
def albers(lon,lat):
    r=np.pi/180; a=6378137.; e2=.00669438; e=e2**.5
    q=lambda p:(1-e2)*(np.sin(p)/(1-e2*np.sin(p)**2)-1/(2*e)*np.log((1-e*np.sin(p))/(1+e*np.sin(p)))); m=lambda p:np.cos(p)/np.sqrt(1-e2*np.sin(p)**2)
    p1,p2,p0=29.5*r,45.5*r,37.5*r; n=(m(p1)**2-m(p2)**2)/(q(p2)-q(p1)); c=m(p1)**2+n*q(p1); rho=lambda p:a*np.sqrt(c-n*q(p))/n
    th=n*(np.asarray(lon)+96)*r; R=rho(np.asarray(lat)*r); return R*np.sin(th),rho(p0)-R*np.cos(th)
@nb.njit(cache=True)
def seglen(p,n):
    # true ground length of every polyline (ellipsoid local scale), metres
    out=np.zeros(len(n)); k=0; r=np.pi/180
    for i in range(len(n)):
        s=0.
        for j in range(k+1,k+n[i]):
            la=(p[j,1]+p[j-1,1])*.5e-6*r; w=1-.00669438*np.sin(la)**2; N=6378137/np.sqrt(w); M=6378137*(1-.00669438)/w**1.5
            s+=np.hypot((p[j,0]-p[j-1,0])*1e-6*r*N*np.cos(la),(p[j,1]-p[j-1,1])*1e-6*r*M)
        out[i]=s; k+=n[i]
    return out
def info(f):
    z=np.load(f'{D}/co/{f}.npz'); p,n,c=z['p'],z['n'],z['c']; L=seglen(p,n); o=np.cumsum(n)-n
    h=np.array([hash(tuple(sorted((tuple(p[a]),tuple(p[a+m-1]))))+(int(m),int(l*10))) for a,m,l in zip(o,n,L)],np.int64) if len(n) else np.zeros(0,np.int64)
    # border roads: only features near the county bbox edge can repeat in a neighbour, but hash all of them (cheap)
    np.savez(f'{D}/inf/{f}.npz',L=L,h=h,c=c); m=p.mean(0)*1e-6 if len(p) else np.zeros(2); x,y=albers(*m); return f,L.sum(),float(x),float(y),np.bincount(c,L,9),len(p)
if __name__=='__main__':
    os.makedirs(D+'/inf',exist_ok=True); st={s[2:]:s[:2] for s in SEQ}
    F=sorted(f[:5] for f in os.listdir(D+'/co') if len(f)==9 and f[:2] in st)
    with ProcessPoolExecutor(4) as ex: I=list(ex.map(info,F,chunksize=16))
    tot=sum(i[1] for i in I); cl=sum(i[4] for i in I)/1609.344; print(len(F),'counties raw miles',tot/1609.344,'sec',tot/C,'verts',sum(i[5] for i in I)); print('by class',cl.astype(int))
    allh=np.concatenate([np.load(f'{D}/inf/{f}.npz')['h'] for f in F]); allL=np.concatenate([np.load(f'{D}/inf/{f}.npz')['L'] for f in F]); u,ix=np.unique(allh,return_index=True); k=np.zeros(len(allh),bool); k[ix]=1; print('cross-county duplicates mi',allL[~k].sum()/1609.344,'unique mi',allL[k].sum()/1609.344,'s',allL[k].sum()/C); np.save(D+'/keep.npy',k)
    json.dump([[i[0],i[1],i[2],i[3]] for i in I],open(D+'/info.json','w'))
