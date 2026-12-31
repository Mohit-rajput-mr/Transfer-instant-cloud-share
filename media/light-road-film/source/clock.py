import numpy as np, json, sys, os, heapq, time
from route import *
def gdup(F):
    # a road on a county line is in both files: it belongs to the county the light reaches first
    H=np.concatenate([np.load(f'{D}/e/{f}.npz')['H'] for f in F]); keep=np.zeros(len(H),bool)
    for b in range(8):
        ix=np.nonzero(H>>np.uint64(61)==b)[0]; h=H[ix]; ok=h!=0; ix=ix[ok]; h=h[ok]; s=np.argsort(h,kind='stable'); hs=h[s]; first=np.r_[True,hs[1:]!=hs[:-1]]; keep[ix[s[first]]]=1
    return keep
def drive(p,n,L,K):
    # San Francisco: one continuous drive from the top of the crooked block, always onto a street not driven yet, staying near the start
    s=np.cumsum(n)-n; node={}; A={}; X=p.astype(float)*1e-6; X=np.c_[X[:,0]*np.cos(np.radians(37.8)),X[:,1]]*111200
    E=[]
    for a,m in zip(s,n):
        for j in range(a+1,a+m):
            if K[j]: u,v=tuple(p[j-1]),tuple(p[j]); E.append((j,u,v)); A.setdefault(u,[]).append((j,v,0)); A.setdefault(v,[]).append((j,u,1))
    S=min(A,key=lambda q:abs(q[0]+122419610)+abs(q[1]-37802000)); xy=lambda q:np.array([q[0]*1e-6*np.cos(np.radians(37.8)),q[1]*1e-6])*111200; x0=xy(S); done=set(); out=[]; cur=S; h=np.array([1.,0.]); jumps=[]; t=0
    while len(done)<len(E):
        best=None
        for j,v,r in A[cur]:
            if j in done: continue
            d=xy(v)-xy(cur); l=np.hypot(*d)+1e-9; c=(1-(d@h)/l)*1.0+np.hypot(*(xy(v)-x0))/900+(3 if t<300 and d[0]<0 else 0)
            if best is None or c<best[0]: best=(c,j,v,r,d/l)
        if best is None:
            Q=[(0,cur)]; seen={cur}; tgt=None
            while Q:
                w,q=heapq.heappop(Q)
                if any(e[0] not in done for e in A[q]): tgt=q; break
                for j,v,r in A[q]:
                    if v not in seen: seen.add(v); heapq.heappush(Q,(w+L0[j],v))
            if tgt is None: tgt=next(e[1] for e in E if e[0] not in done)
            jumps.append(t); cur=tgt; continue
        _,j,v,r,h=best; done.add(j); out.append((j,r)); t+=L[j]; cur=v
    return out,jumps
if __name__=='__main__':
    t0=time.time(); step1('48211'); F=json.load(open(D+'/tour.json'))
    if '48211' not in F:
        info={f:0 for f in F}; F.insert(F.index('48393')+1 if '48393' in F else len(F),'48211'); json.dump(F,open(D+'/tour.json','w'))
    k=np.load(D+'/kk.npy') if os.path.exists(D+'/kk.npy') else gdup(F); np.save(D+'/kk.npy',k); print('dedupe',time.time()-t0,flush=True); os.makedirs(D+'/t',exist_ok=True); pos=0; t=0.; hx=hy=0.; info=[]; cls=np.zeros(9)
    for f in F:
        z=np.load(f'{D}/co/{f}.npz'); e=np.load(f'{D}/e/{f}.npz'); p,n,c=z['p'],z['n'],z['c']; K=(e['K']&k[pos:pos+len(p)]).astype(np.uint8); pos+=len(p); L=e['L'].astype(np.float64); a=float(t)
        if f=='06075':
            L0=L; far=p[:,0]<-122600000; K[far]=0; out,J=drive(p,n,L,K); print('SF edges',len(out),'miles',L[K>0].sum()/1609.344,'jumps',len(J),[round(x) for x in J[:12]]); Ts=np.zeros(len(p)); Te=np.zeros(len(p))
            for j,r in out:
                b=t+L[j]/C
                if r: Ts[j],Te[j]=b,t
                else: Ts[j],Te[j]=t,b
                t=b
            hx,hy=p[out[-1][0]].astype(float); np.save(D+'/sfpath.npy',np.array([(p[j-1+(0 if not r else 1)][0],p[j-1+(0 if not r else 1)][1],p[j-(1 if r else 0)][0],p[j-(1 if r else 0)][1],Ts[j] if not r else Te[j]) for j,r in out]))
        else:
            q=np.cumsum(n)-1; s=q-n+1; mid=(p[s].astype(np.int64)+p[q])//2; lo=p.min(0); sp=max(p.max(0)-lo)+1; g=((mid-lo)*65535//sp).astype(np.int64); o=np.argsort([hil(int(x),int(y)) for x,y in g]); Ts,Te,t,hx,hy=clock(p,n,L,K,o,t,hx,hy)
        cls+=np.bincount(np.repeat(c,n),L*K,9); np.savez(f'{D}/t/{f}.npz',Ts=Ts.astype(np.float32),Te=Te.astype(np.float32),K=K); m=p[K>0].mean(0)*1e-6 if K.any() else p.mean(0)*1e-6; x,y=albers(*m); info.append([f,a,float(t),float(x),float(y),float((L*K).sum()/1609.344)])
    json.dump(info,open(D+'/clock.json','w')); print('TOTAL',sum(i[5] for i in info),'miles',t,'s   counties',len(info),'65mph years',sum(i[5] for i in info)/65/8766,time.time()-t0); print((cls/1609.344).astype(int))
    for s in SEQ: q=[i for i in info if i[0][:2]==s[2:]]; print(s[:2],round(q[-1][2]-q[0][1],3),int(sum(i[5] for i in q)),end=' | ')
