# Drives every road like a mapping car: only along connected roads, neighbourhood by neighbourhood, U-turns and repeats cost time.
import numpy as np, numba as nb, math
@nb.njit(cache=True)
def contract(eu,ev,el,n):
    # raw edges → junction-to-junction streets. returns street arrays and, per street, its ordered raw edges (sign = direction)
    m=len(eu); deg=np.zeros(n+1,np.int64)
    for i in range(m): deg[eu[i]+1]+=1; deg[ev[i]+1]+=1
    ptr=np.cumsum(deg); adj=np.zeros(2*m,np.int64); fil=ptr.copy()
    for i in range(m): adj[fil[eu[i]]]=i; fil[eu[i]]+=1; adj[fil[ev[i]]]=i; fil[ev[i]]+=1
    used=np.zeros(m,nb.boolean); su=[];sv=[];sl=[];sp=[0]; lst=np.zeros(m,np.int64); q=0
    for ph in (0,1):
        for a in range(n):
            d=ptr[a+1]-ptr[a]
            if ph==0 and d==2: continue
            for k in range(ptr[a],ptr[a+1]):
                e=adj[k]
                if used[e]: continue
                c=a; L=0.
                while True:
                    used[e]=True; f=eu[e]==c; lst[q]=(e+1) if f else -(e+1); q+=1; L+=el[e]; c=ev[e] if f else eu[e]
                    if ptr[c+1]-ptr[c]!=2 or c==a: break
                    e2=adj[ptr[c]] if adj[ptr[c]]!=e else adj[ptr[c]+1]
                    if used[e2]: break
                    e=e2
                su.append(a); sv.append(c); sl.append(L); sp.append(q)
    return np.array(su),np.array(sv),np.array(sl),np.array(sp),lst[:q]
@nb.njit(cache=True)
def comps(u,v,n):
    p=np.arange(n)
    for a,b in zip(u,v):
        while p[a]!=a: p[a]=p[p[a]]; a=p[a]
        while p[b]!=b: p[b]=p[p[b]]; b=p[b]
        if a!=b: p[a]=b
    for i in range(n):
        a=i
        while p[a]!=a: a=p[a]
        p[i]=a
    return p
@nb.njit(cache=True)
def push(hk,hv,n,k,v):
    i=n
    while i>0:
        q=(i-1)>>1
        if hk[q]<=k: break
        hk[i]=hk[q]; hv[i]=hv[q]; i=q
    hk[i]=k; hv[i]=v; return n+1
@nb.njit(cache=True)
def pop(hk,hv,n):
    k,v=hk[0],hv[0]; n-=1; a,b=hk[n],hv[n]; i=0
    while True:
        c=2*i+1
        if c>=n: break
        if c+1<n and hk[c+1]<hk[c]: c+=1
        if hk[c]>=a: break
        hk[i]=hk[c]; hv[i]=hv[c]; i=c
    hk[i]=a; hv[i]=b; return k,v,n
@nb.njit(cache=True)
def drive(u,v,l,X,cell,ncell,start,goal,free,hx,hy,ox,oy,req):
    # u,v: street ends; X: node position (m); cell: visiting rank of each street. returns moves: street index+1 signed (new or repeat), 0 = hop with target node
    m=len(u); n=len(X); deg=np.zeros(n+1,np.int64)
    for i in range(m): deg[u[i]+1]+=1; deg[v[i]+1]+=1
    ptr=np.cumsum(deg); adj=np.zeros(2*m,np.int64); fil=ptr.copy()
    for i in range(m): adj[fil[u[i]]]=i; fil[u[i]]+=1; adj[fil[v[i]]]=i; fil[v[i]]+=1
    comp=comps(u,v,n); done=~req; co=np.argsort(cell,kind='mergesort'); cp=np.zeros(ncell+1,np.int64)
    for i in range(m): cp[cell[i]+1]+=1
    cp=np.cumsum(cp); dist=np.zeros(n); seen=np.zeros(n,np.int64); fin=np.zeros(n,np.int64); par=np.zeros(n,np.int64); hk=np.zeros(4*m+16); hv=np.zeros(4*m+16,np.int64); st=0; left=np.zeros(n,np.int64)
    for i in range(m):
        if req[i]: left[u[i]]+=1; left[v[i]]+=1
    out=[]; hop=[]; cur=start; cc=0; run=0.; new=0.; rep=0.; hp=0.; path=np.zeros(n,np.int64)
    while True:
        best=-1; bc=1e18
        for k in range(ptr[cur],ptr[cur+1]):
            e=adj[k]
            if done[e]: continue
            w=v[e] if u[e]==cur else u[e]; dx=X[w,0]-X[cur,0]; dy=X[w,1]-X[cur,1]; L=math.hypot(dx,dy)+1e-6; turn=1-(dx*hx+dy*hy)/L
            if run<free: c=turn
            else:
                if cell[e]>cc: continue
                c=turn*.3+(0 if left[w]==1 else 1.)+l[e]/5000.+(cell[e]-cc)*.0     # dead ends first: no need to come back for them
            if c<bc: bc=c; best=e
        if best>=0:
            e=best; f=u[e]==cur; w=v[e] if f else u[e]; done[e]=True; left[cur]-=1; left[w]-=1; out.append((e+1) if f else -(e+1)); L=math.hypot(X[w,0]-X[cur,0],X[w,1]-X[cur,1])+1e-6; hx=(X[w,0]-X[cur,0])/L; hy=(X[w,1]-X[cur,1])/L; cur=w; run+=l[e]; new+=l[e]; continue
        if run<free: free=0.
        same=False; bd=1e30; be=-1
        while cc<ncell:
            for i in range(cp[cc],cp[cc+1]):
                e=co[i]
                if done[e]: continue
                if comp[u[e]]==comp[cur]: same=True; break
                for w in (u[e],v[e]):
                    d=math.hypot(X[w,0]-X[cur,0],X[w,1]-X[cur,1])
                    if d<bd: bd=d; be=w
            if same or be>=0: break
            cc+=1
        fin_all=cc>=ncell
        if fin_all and (goal<0 or cur==goal): break
        if not fin_all and not same: hop.append((len(out),cur,be)); out.append(0); hp+=bd; cur=be; continue
        if fin_all and comp[goal]!=comp[cur]: hop.append((len(out),cur,goal)); out.append(0); hp+=math.hypot(X[goal,0]-X[cur,0],X[goal,1]-X[cur,1]); break
        # shortest way over the roads to the nearest junction with work left (or to the exit)
        st+=1; h=push(hk,hv,0,0.,cur); dist[cur]=0; seen[cur]=st; par[cur]=-1; tgt=-1
        while h>0:
            d,a,h=pop(hk,hv,h)
            if fin[a]==st: continue
            fin[a]=st
            if fin_all:
                if a==goal: tgt=a; break
            elif left[a]>0:
                for k in range(ptr[a],ptr[a+1]):
                    if not done[adj[k]] and cell[adj[k]]<=cc: tgt=a; break
                if tgt>=0: break
            for k in range(ptr[a],ptr[a+1]):
                e=adj[k]; w=v[e] if u[e]==a else u[e]; q=d+l[e]
                if fin[w]!=st and (seen[w]!=st or q<dist[w]): dist[w]=q; seen[w]=st; par[w]=k; h=push(hk,hv,h,q,w)
        a=tgt; c=0
        while par[a]>=0: k=par[a]; path[c]=k; c+=1; e=adj[k]; a=(u[e] if v[e]==a else v[e])
        for i in range(c-1,-1,-1): e=adj[path[i]]; f=u[e]==a; out.append(((e+1) if f else -(e+1))); a=v[e] if f else u[e]
        rep+=dist[tgt]; cur=tgt
        if c>0: k=path[0]; e=adj[k]; w=v[e] if u[e]==cur else u[e]; L=math.hypot(X[cur,0]-X[w,0],X[cur,1]-X[w,1])+1e-6; hx=(X[cur,0]-X[w,0])/L; hy=(X[cur,1]-X[w,1])/L
    return out,hop,new,rep,hp
@nb.njit(cache=True)
def postman(u,v,l,X,start,goal):
    # one closed-up tour per connected part: streets that must be repeated are chosen by pairing odd junctions, then an Euler walk. ends at goal
    m=len(u); n=len(X); comp=comps(u,v,n); deg=np.zeros(n+1,np.int64); par2=np.zeros(n,np.int64)
    for i in range(m): deg[u[i]+1]+=1; deg[v[i]+1]+=1; par2[u[i]]^=1; par2[v[i]]^=1
    main=comp[start]; end=goal if goal>=0 and comp[goal]==main else start
    if end!=start: par2[start]^=1; par2[end]^=1
    ptr=np.cumsum(deg); adj=np.zeros(2*m,np.int64); fil=ptr.copy()
    for i in range(m): adj[fil[u[i]]]=i; fil[u[i]]+=1; adj[fil[v[i]]]=i; fil[v[i]]+=1
    mult=np.ones(m,np.int64)
    # dead-end trees: exact (peel leaves inwards)
    dl=np.zeros(n,np.int64); gone=np.zeros(m,nb.boolean); stk=np.zeros(2*n+4,np.int64); s=0
    for i in range(n):
        dl[i]=ptr[i+1]-ptr[i]
        if dl[i]==1: stk[s]=i; s+=1
    while s>0:
        s-=1; a=stk[s]
        if dl[a]!=1: continue
        for k in range(ptr[a],ptr[a+1]):
            e=adj[k]
            if gone[e]: continue
            w=v[e] if u[e]==a else u[e]; gone[e]=True; dl[a]-=1; dl[w]-=1
            if par2[a]: mult[e]+=1; par2[a]=0; par2[w]^=1
            if dl[w]==1: stk[s]=w; s+=1
            break
    dist=np.zeros(n); seen=np.zeros(n,np.int64); fin=np.zeros(n,np.int64); par=np.zeros(n,np.int64); hk=np.zeros(4*m+16); hv=np.zeros(4*m+16,np.int64); st=0
    # shortest pairings first: rounds with a growing reach
    odd=np.nonzero(par2)[0]; reach=60.
    while len(odd)>0 and reach<1e8:
        for a0 in odd:
            if not par2[a0]: continue
            st+=1; h=push(hk,hv,0,0.,a0); dist[a0]=0; seen[a0]=st; par[a0]=-1; t=-1
            while h>0:
                d,a,h=pop(hk,hv,h)
                if d>reach: break
                if fin[a]==st: continue
                fin[a]=st
                if a!=a0 and par2[a]: t=a; break
                for k in range(ptr[a],ptr[a+1]):
                    e=adj[k]; w=v[e] if u[e]==a else u[e]; q=d+(l[e] if mult[e]==1 else -l[e]*0+l[e]*.02)
                    if fin[w]!=st and (seen[w]!=st or q<dist[w]): dist[w]=q; seen[w]=st; par[w]=k; h=push(hk,hv,h,q,w)
            if t>=0:
                par2[a0]=0; par2[t]=0; a=t
                while par[a]>=0: e=adj[par[a]]; mult[e]=2 if mult[e]==1 else 1; a=u[e] if v[e]==a else v[e]
        odd=odd[par2[odd]>0]; reach*=1.8
    # Hierholzer
    out=[0]; out.clear(); hop=[(0,0,0)]; hop.clear(); rep=0.; new=0.; hp=0.
    for i in range(m): new+=l[i]; rep+=l[i]*(mult[i]-1)
    it=ptr[:-1].copy(); parts=np.unique(comp[u]); left=np.ones(len(parts),nb.boolean); vis=np.zeros(n,nb.boolean); cur=start; todo=len(parts); order=[main]; 
    rem=mult.copy(); ns=np.zeros(2*m+4,np.int64); es=np.zeros(2*m+4,np.int64); seq=np.zeros(2*m+4,np.int64)
    pc=np.zeros((n,2)); pn=np.zeros(n)
    for i in range(m): c=comp[u[i]]; pc[c,0]+=X[u[i],0]; pc[c,1]+=X[u[i],1]; pn[c]+=1
    near=np.full(n,-1); 
    # small separate parts first (nearest first), the big connected one last because it ends at the exit
    while todo>0:
        b=-1; bd=1e30
        for j in range(len(parts)):
            c=parts[j]
            if not left[j] or (c==main and todo>1): continue
            d=(pc[c,0]/pn[c]-X[cur,0])**2+(pc[c,1]/pn[c]-X[cur,1])**2
            if d<bd: bd=d; b=j
        c=parts[b]; left[b]=False; todo-=1; r=start
        if c!=main:
            bd=1e30
            for i in range(n):
                if comp[i]==c:
                    d=(X[i,0]-X[cur,0])**2+(X[i,1]-X[cur,1])**2
                    if d<bd: bd=d; r=i
        if r!=cur: hop.append((len(out),cur,r)); out.append(0); hp+=math.hypot(X[r,0]-X[cur,0],X[r,1]-X[cur,1])
        s=1; ns[0]=r if c!=main else end; es[0]=0; q=0     # walked backwards from the end, so it reads start → end
        while s>0:
            a=ns[s-1]; e=-1
            while it[a]<ptr[a+1]:
                if rem[adj[it[a]]]>0: e=adj[it[a]]; break
                it[a]+=1
            if e<0:
                s-=1
                if es[s]!=0: seq[q]=es[s]; q+=1
            else:
                rem[e]-=1; f=u[e]==a; ns[s]=v[e] if f else u[e]; es[s]=-(e+1) if f else (e+1); s+=1      # stored reversed
        for i in range(q): out.append(seq[i])
        cur=end if c==main else r
    if goal>=0 and cur!=goal: hop.append((len(out),cur,goal)); out.append(0); hp+=math.hypot(X[goal,0]-X[cur,0],X[goal,1]-X[cur,1])
    return out,hop,new,rep,hp
@nb.njit(cache=True)
def check(out,hop,u,v,start,m):
    # the walk really is one connected line: every move starts where the last one ended; every street is driven
    cur=start; h=0; got=np.zeros(m,nb.boolean); bad=0
    for i in range(len(out)):
        e=out[i]
        if e==0:
            if hop[h][1]!=cur: bad+=1
            cur=hop[h][2]; h+=1; continue
        a,b=(u[e-1],v[e-1]) if e>0 else (v[-e-1],u[-e-1])
        if a!=cur: bad+=1
        cur=b; got[abs(e)-1]=True
    return bad,m-got.sum(),cur
