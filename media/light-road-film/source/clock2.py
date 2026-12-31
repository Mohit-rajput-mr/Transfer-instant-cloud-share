# The clock of a real drive: the light follows connected roads only. Repeats, U-turns and the way to the next county all cost time.
import numpy as np, json, os, sys, time, math
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial import cKDTree
from route import D,C,albers,SEQ
from driver import *
F=json.load(open(D+'/tour.json')); off=None
SLOW=int(os.environ.get('SLOW','20'))
def graph(i):
    f=F[i]; z=np.load(f'{D}/co/{f}.npz'); p=z['p']; e=np.load(f'{D}/e/{f}.npz'); k=np.load(D+'/kk.npy',mmap_mode='r')[OFF[i]:OFF[i+1]]; K0=e['K']>0; K=K0&k
    if f=='06075': far=p[:,0]<-122600000; K=K&~far; K0=K0&~far
    U=K0 if i<SLOW else K        # slow part: roads already lit from the county next door may be used again to get around
    j=np.nonzero(U)[0]; key=(p[:,0].astype(np.int64)<<32)|(p[:,1].astype(np.int64)&0xffffffff); un,inv=np.unique(np.r_[key[j-1],key[j]],return_inverse=True); m=len(j)
    X=np.c_[(un>>32),((un&0xffffffff).astype(np.uint32).astype(np.int32))]*1e-6; x,y=albers(X[:,0],X[:,1]); return j,inv[:m],inv[m:],e['L'][j].astype(float),np.c_[x,y],K[j],K,len(p),X
def join(eu,ev,X):
    # streets that touch no other road in the data: bridge each group to the rest over its shortest gap, so the light never has to hop
    A=[];B=[]; n=len(X)
    while True:
        u=np.r_[eu,np.array(A,np.int64)]; v=np.r_[ev,np.array(B,np.int64)]; c=comps(u,v,n); used=np.unique(u); used=np.unique(np.r_[used,v]); cu=c[used]; ids,sz=np.unique(cu,return_counts=True)
        if len(ids)<2: break
        big=ids[np.argmax(sz)]; m=cu==big; tb=cKDTree(X[used[m]]); small=[k for k in ids if k!=big]; o=np.argsort(cu,kind='stable'); st=np.searchsorted(cu[o],ids); en=np.r_[st[1:],len(o)]; pos={k:i for i,k in enumerate(ids)}; oth=cKDTree(X[used]); done=set()
        for k in small:
            q=used[o[st[pos[k]]:en[pos[k]]]]; d,j=tb.query(X[q]); a=np.argmin(d); bd,ba,bb=d[a],q[a],used[m][j[a]]
            kk=min(len(q)+8,40,len(used)); d2,j2=oth.query(X[q],k=kk); d2=np.where(cu[j2]==k,1e18,d2); w=np.unravel_index(np.argmin(d2),d2.shape)
            if d2[w]<bd: bd,ba,bb=d2[w],q[w[0]],used[j2[w]]
            A.append(int(ba)); B.append(int(bb))
    return np.array(A,np.int64),np.array(B,np.int64)
def nodes(i):
    j,a,b,l,X,req,*_=graph(i)
    if len(j)==0: return np.zeros((0,2))
    c=comps(a,b,len(X)); w=np.bincount(c[a],l*req,len(X)); return X[c==np.argmax(w)]
def prep(i): np.save(f'{D}/nd/{i}.npy',nodes(i)); return i
from pyproj import Geod,Transformer
GEO=Geod(ellps='WGS84'); INV=Transformer.from_crs('+proj=aea +lat_1=29.5 +lat_2=45.5 +lat_0=37.5 +lon_0=-96 +datum=WGS84','EPSG:4326',always_xy=True)
# the ferry way along the coast of Canada, Bellingham to Haines; and Los Angeles to Hilo. There and back, on the clock.
FERRY=[(-122.51,48.72),(-122.95,48.95),(-123.5,49.25),(-124.5,49.75),(-125.2,50.15),(-126.6,50.55),(-127.7,50.95),(-128.2,51.9),(-128.5,52.4),(-129.3,53.3),(-130.35,54.2),(-130.95,54.8),(-131.65,55.33),(-132.3,56.1),(-132.95,56.81),(-133.9,57.4),(-134.4,58.25),(-135.44,59.23)]
SEA=[(-118.27,33.73),(-155.07,19.73)]; PORT={}
for k,w in (('02',FERRY),('15',SEA)):
    q=[i for i,f in enumerate(F) if f[:2]==k]; PORT[q[0]-1]=(k,w); PORT[q[-1]]=(k,w[::-1])
def leg(i,A,B):
    # length in metres and way (map plane) of a sea crossing
    k,w=PORT[i]; ll=[INV.transform(*A)]+list(w)+[INV.transform(*B)]; d=[0.]+[GEO.inv(*a,*b)[2] for a,b in zip(ll,ll[1:])]; return np.cumsum(d),np.array([albers(*p) for p in ll],float).reshape(-1,2),ll,k
def link(i):
    if i in PORT:
        w=np.array([albers(*PORT[i][1][q]) for q in (0,-1)],float); A,B=np.load(f'{D}/nd/{i}.npy'),np.load(f'{D}/nd/{i+1}.npy'); a=A[cKDTree(A).query(w[0])[1]]; b=B[cKDTree(B).query(w[1])[1]]; return a.tolist(),b.tolist(),float(leg(i,a,b)[0][-1])
    A,B=np.load(f'{D}/nd/{i}.npy'),np.load(f'{D}/nd/{i+1}.npy')
    if len(A)==0 or len(B)==0: return None
    d,q=cKDTree(A).query(B); k=np.argmin(d); return A[q[k]].tolist(),B[k].tolist(),float(d[k])
@nb.njit(cache=True)
def stamp(out,hop,sp,ls,eu,ev,el,X,start,full,path):
    m=len(el); T0=np.full(m,-1.); T1=np.zeros(m); s=0.; h=0; q=0; cur=start
    if full: path[0,0]=0.; path[0,1]=X[start,0]; path[0,2]=X[start,1]; q=1
    for i in range(len(out)):
        e=out[i]
        if e==0:
            a,b=hop[h][1],hop[h][2]; h+=1; s+=math.hypot(X[a,0]-X[b,0],X[a,1]-X[b,1]); cur=b
            if full and q<len(path): path[q,0]=s; path[q,1]=X[b,0]; path[q,2]=X[b,1]; q+=1
            continue
        g=abs(e)-1; lo,hi=sp[g],sp[g+1]; n=hi-lo
        for r in range(n):
            w=ls[lo+r] if e>0 else -ls[hi-1-r]; k=abs(w)-1; a=s; s+=el[k]
            if T0[k]<0 and T1[k]==0:
                if w>0: T0[k]=a; T1[k]=s
                else: T0[k]=s; T1[k]=a
            if full and q<len(path): v=ev[k] if w>0 else eu[k]; path[q,0]=s; path[q,1]=X[v,0]; path[q,2]=X[v,1]; q+=1
        if not full:
            if i%max(1,len(out)//60)==0 and q<len(path): k=abs(ls[lo])-1; path[q,0]=s; path[q,1]=X[eu[k],0]; path[q,2]=X[eu[k],1]; q+=1
    return T0,T1,s,q
def strips(M,su,sv,X,l,x0,x1,w,far=(),B=1e9):
    # like mowing a lawn: strips across the county, side to side, from the way in to the way out. Only the end where the light is moves.
    d=X[sv]-X[su]; h=np.hypot(d[:,0],d[:,1]); a=(np.arctan2(d[:,1],d[:,0])%(math.pi/2)); H=np.bincount((a/(math.pi/2)*90).astype(int)%90,h,90); H=H+np.roll(H,1)+np.roll(H,-1); g=(np.argmax(H)+.5)/90*math.pi/2
    v=x1-x0; best=max((g+k*math.pi/2 for k in range(4)),key=lambda q:v[0]*math.cos(q)+v[1]*math.sin(q)); f=np.array([math.cos(best),math.sin(best)]); s=np.array([-f[1],f[0]])
    p=M@f; q=M@s; ok=np.ones(len(M),bool)
    for m in far: ok&=~m
    p=p-p[ok].min(); q=q-q[ok].min(); L=q[ok].max(); near=x0@s-(M@s)[ok].min()
    if near>L/2: q=L-q                                                        # begin at the nearer side
    if B<1e8: q=np.maximum(q-((L-near if near>L/2 else near)-1900.),0); L=q[ok].max()      # the first district reaches 1.9 km past the start, to the water
    q=np.clip(q,0,L); p=np.maximum(p,0); I=(p/B).astype(int); J=(q/B).astype(int); nJ=J.max()+1; J2=np.where(I%2,nJ-1-J,J)        # districts, side to side
    qq=np.where(I%2,L-q,q)%B if B<1e8 else q; i=((p-I*B)/w).astype(int); j=(np.where(I%2,(J+1)*B-q,q-J*B)/w).astype(int); n=j.max()+1; j=np.where(i%2,n-1-j,j)      # streets inside a district, side to side
    r=((I.astype(np.int64)*nJ+J2)*10000+i)*n+j; r=r*4
    for k,m in enumerate(far):      # a bridge or an island: one trip, when the light passes the way in
        if m.any(): a=M[m]; t=cKDTree(M[ok]); d,o=t.query(a); r[m]=r[ok][o[np.argmin(d)]]+1+k
    return np.unique(r,return_inverse=True)[1]
def one(a):
    i,s0,g0=a; j,eu,ev,el,X,req,K,np_,LL=graph(i); f=F[i]
    if len(j): ja,jb=join(eu,ev,X); eu=np.r_[eu,ja]; ev=np.r_[ev,jb]; el=np.r_[el,np.maximum(np.hypot(*(X[ja]-X[jb]).T),.01)]; req=np.r_[req,np.zeros(len(ja),bool)]; gap=float(el[len(j):].sum())
    Ts=np.zeros(np_,np.float32); Te=np.zeros(np_,np.float32)
    if len(j)==0: np.savez(f'{D}/t/{f}.npz',Ts=Ts,Te=Te,K=K.astype(np.uint8)); return i,0.,0.,0.,0,0,np.zeros((0,3)),0.
    su,sv,sl,sp,ls=contract(eu,ev,el,len(X)); jn=np.unique(np.r_[su,sv]); tr=cKDTree(X[jn])
    if i==0: st=int(jn[np.argmin(abs(LL[jn,0]+122.419610)+abs(LL[jn,1]-37.802000))])
    else: st=int(jn[tr.query(s0)[1]]) if s0 is not None else int(su[0])
    go=int(jn[tr.query(g0)[1]]) if g0 is not None else -1
    if i<SLOW:
        rq=np.array([req[np.abs(ls[a:b])-1].any() for a,b in zip(sp,sp[1:])]); M=(X[su]+X[sv])/2; best=None
        x1=X[go] if go>=0 else M[np.argmax(np.hypot(*(M-X[st]).T))]; lon=(LL[su]+LL[sv])/2; far=((lon[:,0]>-122.3855)&(lon[:,1]>37.800),(lon[:,0]<-122.4725)&(lon[:,1]>37.8085)) if i==0 else (); g=math.sqrt(np.ptp(M[:,0])*np.ptp(M[:,1])/len(M))
        for w in ((210.,) if i==0 else (g*7,g*14,g*28)):
            c=strips(M,su,sv,X,sl,X[st],x1,w,far,2900. if i==0 else 1e9); r=drive(su,sv,sl,X,c,c.max()+1,st,go,600. if i==0 else 0.,1.,0.,0.,0.,rq); L=r[2]+r[3]+r[4]
            if best is None or L<best[0]: best=(L,r)
        out,hop,new,rep,hp=best[1]
    else: out,hop,new,rep,hp=postman(su,sv,sl,X,st,go)
    out=np.array(out); hp_=np.array(hop if len(hop) else [(0,0,0)]); full=i<SLOW; path=np.zeros((int(np.diff(sp)[np.abs(out[out!=0])-1].sum())+len(hop)+2 if full else 200,3)); T0,T1,s,q=stamp(out,hp_,sp,ls,eu,ev,el,X,st,full,path)
    miss=int((req&(T0<0)&(T1==0)).sum()); hp+=gap; bad=check(out,hp_,su,sv,st,len(su))[0]; T0=T0[:len(j)]; T1=T1[:len(j)]; Ts[j]=np.maximum(T0,0)/C; Te[j]=T1/C; np.savez(f'{D}/t/{f}.npz',Ts=Ts,Te=Te,K=K.astype(np.uint8)); m=X.mean(0)
    return i,s,float(el[req].sum()),hp,miss,int(bad)+len(hop),path[:q],(float(m[0]),float(m[1]))
def assemble(R,LK,g):
    from bake import proj
    t=0.; info=[]; H=[]; road=0.; legs=[]
    for r in R:
        i,s,new,hp,miss,bad,path,m=r
        if i in PORT:
            d,xy,ll,k=leg(i,np.array(LK[i][0]),np.array(LK[i][1])); u=t+s/C+d/C
            if k=='15': xy=np.array([proj('15' if q[0]<-150 else '06',*q) for q in ll],float).reshape(-1,2)
            legs.append(dict(to=k,back=F[i][:2]==k,T=u.tolist(),xy=xy.tolist(),km=float(d[-1]/1000)))
        H.append(np.c_[t+path[:,0]/C,path[:,1:]]); info.append([F[i],t,t+s/C,*(m if m else (0,0)),new/1609.344]); road+=new; t+=s/C+(g[i]/C if i<len(g) else 0)
        if i<8: print(F[i],'miles',round(new/1609),'driven',round(s/1609),'gaps km',round(hp/1000,1),'missed',miss,'breaks',bad,'t',round(t,5))
    json.dump(info,open(D+'/clock.json','w')); json.dump(legs,open(D+'/legs.json','w')); H+=[np.c_[np.array(l['T']),np.array(l['xy'])] for l in legs]; print('legs',[(l['to'],round(l['km'])) for l in legs]); H=np.concatenate(H); H=H[np.argsort(H[:,0],kind='stable')]; np.save(D+'/headxy.npy',H)
    print('ROAD miles',road/1609.344,'light s',road/C,'| DRIVEN',t*C/1609.344,'miles',t,'s | car years',t*C/1609.344/65/8766,'| missed',sum(r[4] for r in R),'breaks',sum(r[5] for r in R),'gap share',sum(r[3] for r in R)/road,'link km',g.sum()/1000,'| head',H.shape)
    for s in SEQ:
        q=[i for i in info if i[0][:2]==s[2:]]
        if q: print(s[:2],round(sum(i[2]-i[1] for i in q),3),round(q[-1][2],2),end=' | ')
if __name__=='__main__':
    t0=time.time()
from numpy.lib import format as _fm
def _n(f):
    import zipfile
    with zipfile.ZipFile(f'{D}/co/{f}.npz') as z, z.open('p.npy') as h: _fm.read_magic(h); return _fm.read_array_header_1_0(h)[0][0]
if os.path.exists(D+'/off.npy'): OFF=np.load(D+'/off.npy')
else: OFF=np.r_[0,np.cumsum([_n(f) for f in F])]; np.save(D+'/off.npy',OFF)
if __name__=='__main__':
    if not os.path.exists(D+'/kk.npy'):
        from clock import gdup; np.save(D+'/kk.npy',gdup(F)); print('dedupe',round(time.time()-t0),flush=True)
    n=int(sys.argv[1]) if len(sys.argv)>1 else len(F); os.makedirs(D+'/nd',exist_ok=True); os.makedirs(D+'/t',exist_ok=True); n1=min(n+1,len(F))
    with ProcessPoolExecutor(4) as ex:
        list(ex.map(prep,range(n1),chunksize=4)); print('nodes',round(time.time()-t0),flush=True); LK=list(ex.map(link,range(n1-1),chunksize=8)); g=np.array([l[2] if l else 0 for l in LK]); print('links',round(time.time()-t0),'touching',(g<1).mean().round(3),'over 20 km',(g>2e4).sum(),'first',(g[:SLOW]/1000).round(1).tolist(),flush=True)
        R=list(ex.map(one,[(i,LK[i-1][1] if i and LK[i-1] else None,LK[i][0] if i<len(LK) and LK[i] else None) for i in range(n)],chunksize=2))
    assemble(R,LK,g)
