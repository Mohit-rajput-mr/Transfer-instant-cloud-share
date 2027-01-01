import json,numpy as np,networkx as nx,math,time,sys
t0=time.time(); seg=json.load(open('seg.json')); g=json.load(open('gaz.json')); R=np.load('routes.npz'); km=R['km']; off=np.r_[0,np.cumsum(R['n'])]
T=sorted({x for s in seg for x in s[1:]}); I={t:i for i,t in enumerate(T)}; q=np.radians(np.array([g[t][:2] for t in T])); U=np.stack([np.cos(q[:,0])*np.cos(q[:,1]),np.cos(q[:,0])*np.sin(q[:,1]),np.sin(q[:,0])],1)
D=6371*np.arccos(np.clip(U@U.T,-1,1)); G=nx.Graph(); G.add_nodes_from(range(len(T)))
def add(a,b,w,k):
    if not G.has_edge(a,b) or G[a][b]['w']>w: G.add_edge(a,b,w=w,k=k)
E=[(I[a],I[b],float(km[i]),i) for i,(n,a,b) in enumerate(seg) if a!=b]
for a,b,w,i in E: add(a,b,w,i)
nc=nx.number_connected_components(G)
# short hops over land between neighbouring landing towns, at 1.3 x straight distance
for a in range(len(T)):
    for b in np.argsort(D[a])[1:7]:
        if D[a,b]<150: add(a,int(b),1.3*D[a,b]+1,-1)
for a,b in (('Alexandria EG','Suez'),('Port Said','Ras Gharib'),('Alexandria EG','Zafarana'),('Fort Amador','Colon'),('Balboa','Maria Chiquita'),('Satun','Songkhla')): add(I[a],I[b],1.3*D[I[a],I[b]],-1)
while nx.number_connected_components(G)>1:
    c=list(nx.connected_components(G)); m=max(c,key=len); o=[x for x in range(len(T)) if x not in m]; d=D[np.ix_(o,list(m))]; j=np.unravel_index(d.argmin(),d.shape); a,b=o[j[0]],list(m)[j[1]]; print('join',T[a],T[b],round(D[a,b])); add(a,b,1.3*D[a,b],-1)
# the cable networks that touch no other one are joined by the shortest land hops
Q=nx.Graph(); Q.add_nodes_from(range(len(T))); Q.add_edges_from((a,b) for a,b,_,_ in E); cid={}
for i,c in enumerate(nx.connected_components(Q)):
    for x in c: cid[x]=i
H=nx.Graph()
for a,b,d in G.edges(data=True):
    if cid[a]!=cid[b] and (not H.has_edge(cid[a],cid[b]) or H[cid[a]][cid[b]]['weight']>d['w']): H.add_edge(cid[a],cid[b],weight=d['w'],e=(a,b,d['w'],d['k']))
J=[d['e'] for _,_,d in nx.minimum_spanning_edges(H,data=True)]; nE=len(E)
deg=np.zeros(len(T),int)
for a,b,_,_ in E+J: deg[a]+=1;deg[b]+=1
s0,s1=I['Virginia Beach'],I[sys.argv[1] if len(sys.argv)>1 else 'Sopelana']
odd=set(np.where(deg%2)[0]); odd^={s0}; odd^={s1}; odd=sorted(odd) # open walk from s0 to s1
K=nx.Graph(); SP={a:nx.single_source_dijkstra(G,a,weight='w') for a in odd}
for a in odd:
    for b in sorted(odd,key=lambda b:SP[a][0][b])[1:60]: K.add_edge(a,b,weight=-SP[a][0][b])
M=nx.max_weight_matching(K,maxcardinality=True); assert 2*len(M)==len(odd),(len(M),len(odd))
X=list(J)
for a,b in M:
    p=SP[a][1][b]
    for u,v in zip(p,p[1:]): X.append((u,v,G[u][v]['w'],G[u][v]['k']))
tot=sum(e[2] for e in E); ex=sum(e[2] for e in X); print(len(E),'cables legs',round(tot),'km; repeated or over land',round(ex),round(time.time()-t0),'s',nc,'parts',len(odd),'odd')
# walk every edge once (Fleury), sweeping west round the world
A=E+X; lon=np.degrees(q[:,1]); adj=[dict() for _ in T]
for j,(a,b,w,k) in enumerate(A): adj[a][j]=b; adj[b][j]=a
# the globe turns under the camera: the light takes, of all cables it may take next, the one nearest to the side we look at
import importlib; LT=math.log
sys.path.insert(0,'.')
P_=[(3.3,.045),(9.2,1.3e6),(13.5,3.6e6),(31.5,2.04e8)]; K_=[LT(b[1]/a[1])/(b[0]-a[0]) for a,b in zip(P_,P_[1:])]; S_=[.1485]
for (a,v0),(b,w0),k0 in zip(P_,P_[1:],K_): S_.append(S_[-1]+(w0-v0)/k0)
def film(m):
    for (a,v0),k0,s,s1 in zip(P_,K_,S_,S_[1:]):
        if m<=s1: return a+math.log(1+max(0,m-s)*k0/v0)/k0
    return 31.5+(m-S_[-1])/2.04e8
TE=film(sum(e[2] for e in A)*1000)
from view import target
def reach(v,skip):
    S={v};st=[v]
    while st:
        x=st.pop()
        for j,y in adj[x].items():
            if j!=skip and y not in S: S.add(y);st.append(y)
    return S
first=next(j for j,e in enumerate(E) if seg[e[3]][0]=='MAREA')
adj0=[dict(x) for x in adj]
def walk(c1,c2,seed):
    global adj
    adj=[dict(x) for x in adj0]; rg=np.random.default_rng(seed); v=s0;W=[];n=len(A);L=0.;vis=0.;tt=0.
    while len(W)<n:
        f=film(L*1000); tg=target(f,TE)
        def score(j):
            y=adj[v][j]; far=float(U[y]@tg); return -far*c1-min(far,.25)*c2+A[j][2]/9000*.3+.15*rg.random()
        c=sorted(adj[v],key=score) if W else [first]
        for j in c:
            if len(adj[v])==1: break
            y=adj[v][j]
            if v in reach(y,j): break
        y=adj[v].pop(j); adj[y].pop(j,None); W.append((v,y,j)); w=A[j][2]; f2=film((L+w)*1000); q=min(f2,TE)-f; tg=target((f+f2)/2,TE); m=(U[v]+U[y]); m/=max(np.linalg.norm(m),1e-6); vis+=q*(float(m@tg)>.2); tt+=q; L+=w; v=y
    return vis/tt,W
import view
from scipy.interpolate import PchipInterpolator as PQ
from multiprocessing import Pool
K0=[(0,37,-76),(13.6,42,-20),(16.5,44,-22),(19,44,2),(21.5,24,40),(24,8,100),(26.5,5,160),(29,8,215),(31.5,12,265),(33.5,22,320),(35.25,22,372),(36.2,20,385)]
def trial(sd):
    g_=np.random.default_rng(sd); K=[list(k) for k in K0]
    if sd>3:
        for k in K[3:-1]: k[1]+=g_.normal()*9; k[2]+=g_.normal()*22
        K[-1][2]=K[-2][2]+g_.uniform(8,16)
        for a,b in zip(K[2:],K[3:]): b[2]=min(max(b[2],a[2]+6*(b[0]-a[0])),a[2]+34*(b[0]-a[0]))
    la=PQ([k[0] for k in K],[k[1] for k in K]); lo=PQ([k[0] for k in K],[k[2] for k in K]); gr=np.arange(0,36.3,.02); TB=np.stack([view.ll(float(la(x)),float(lo(x))) for x in gr])
    globals()['target']=lambda t,TE=0: TB[min(int(t*50),len(TB)-1)]
    c=(1.,1.,.5,2.)[sd%4],(0,2.,4.,1.)[sd%4]; sc,W=walk(c[0],c[1],sd); L=0.; F=[];VV=[]
    for a,b,j in W:
        w=A[j][2]; f=film((L+w/2)*1000); m=U[a]+U[b]; m/=max(np.linalg.norm(m),1e-6); d=film((L+w)*1000)-film(L*1000); F.append((f,d,float(m@TB[min(int(f*50),len(TB)-1)])>.22)); L+=w
    F=np.array(F); mn=min((F[q,1]*F[q,2]).sum()/max(F[q,1].sum(),1e-9) for x in np.arange(15,34.5,1.5) for q in [(F[:,0]>=x)&(F[:,0]<x+2)] if q.any()); return sc+.6*mn,sc,mn,sd,K
if len(sys.argv)>2:
    with Pool(4) as p:
        best=None
        for r in p.imap_unordered(trial,range(int(sys.argv[2])*1000 if 0 else 4000)):
            if best is None or r[0]>best[0]: best=r; print(r[:4],flush=True)
            if time.time()-t0>float(sys.argv[2]): break
        p.terminate()
    json.dump(best[4],open('view.json','w')); json.dump(best[3],open('seed.json','w'))
sd=json.load(open('seed.json')); K1=json.load(open('view.json')); _la,_lo=PQ([k[0] for k in K1],[k[1] for k in K1]),PQ([k[0] for k in K1],[k[2] for k in K1]); TB=np.stack([view.ll(float(_la(x)),float(_lo(x))) for x in np.arange(0,36.3,.02)]); target=lambda t,TE=0: TB[min(int(t*50),len(TB)-1)]
best=walk((1.,1.,.5,2.)[sd%4],(0,2.,4.,1.)[sd%4],sd); W=best[1]; v=W[-1][1]; print('best',best[0])
print('ends',T[v],round(time.time()-t0),'s')
def leg(a,b,k):
    if k<0:
        m=max(3,int(D[a,b]/12)+2); u=np.linspace(0,1,m)[:,None]; p=U[a]*(1-u)+U[b]*u; return (p/np.linalg.norm(p,axis=1)[:,None]).astype(np.float32)
    p=R['X'][off[k]:off[k+1]]; return p if I[seg[k][1]]==a else p[::-1]
P=[];C=[];N=[];seen=set();L=0.;S=[]
for a,b,j in W:
    w,k=A[j][2:]; p=leg(a,b,k); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; d=d/max(d[-1],1e-9)*w
    st=2 if k<0 else (1 if k in seen else 0); seen.add(k); P.append(p);C.append(L+d);S.append(np.full(len(p),st,np.uint8)); N.append((L,k,T[a],T[b],st)); L+=w
P=np.concatenate(P); print('max jump km',np.linalg.norm(np.diff(P,axis=0),axis=1).max()*6371,'total',round(L),'km',round(L/204000,3),'s at 204,000 km/s; cable only',round(tot/204000,3))
np.savez('tour.npz',P=P,km=np.concatenate(C),st=np.concatenate(S)); json.dump(dict(N=N,seg=seg,total=L,cable=tot),open('tour.json','w'))
