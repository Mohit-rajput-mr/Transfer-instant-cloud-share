import json,re,numpy as np,numba as nb,math,sys,cv2,time
from multiprocessing import Pool
Z=np.load('dem/world.npy'); D=4 # 1/10 degree cells
H,W=1800,3600; B=Z.reshape(H,D,W,D).astype(np.float32); mn=B.min((1,3)); wat=(B<-2).mean((1,3)); med=B.mean((1,3))
water=wat>.18
g=json.load(open('gaz.json')); seg=[]
for l in open('cables.txt'):
    if l[0]=='#' or '|' not in l: continue
    nm,r=[x.strip() for x in l.split('|')]
    for b in r.split(';'):
        t=[re.sub(r'\.[A-Z]{2}$','',x.strip()) for x in b.split('>')]
        for a,c in zip(t,t[1:]): seg.append((nm,a,c))
mv=np.array([(dy,dx) for dy in range(-3,4) for dx in range(-3,4) if math.gcd(dy,dx)==1],np.int64)
import heapq
@nb.njit(cache=True)
def astar(cost,sy,sx,ty,tx,mv):
    H,W=cost.shape; R=11.12
    G=np.full(H*W,np.float32(1e18)); P=np.full(H*W,-1,np.int32); done=np.zeros(H*W,np.uint8)
    cl=np.cos(np.radians(89.95-np.arange(H)*.1)); tl=math.radians(89.95-ty*.1); ct=math.cos(tl)
    q=[(0.,np.int64(sy*W+sx))]; G[sy*W+sx]=0; t=ty*W+tx
    while len(q):
        f,u=heapq.heappop(q)
        if done[u]: continue
        done[u]=1
        if u==t: break
        y=u//W;x=u%W
        for k in range(len(mv)):
            dy,dx=mv[k]; ny=y+dy
            if ny<0 or ny>=H: continue
            nx=(x+dx)%W; v=ny*W+nx
            if done[v]: continue
            d=R*math.sqrt(dy*dy+(dx*(cl[y]+cl[ny])*.5)**2)
            n=max(abs(dy),abs(dx)); c=0.
            for j in range(1,n+1): c+=cost[y+int(round(dy*j/n)),(x+int(round(dx*j/n)))%W]
            g=G[u]+d*c/n
            if g<G[v]:
                G[v]=g; P[v]=u
                la=math.radians(89.95-ny*.1); dl=math.radians((nx-tx)*.1)
                h=math.sin((la-tl)/2)**2+math.cos(la)*ct*math.sin(dl/2)**2
                heapq.heappush(q,(g+6371*2*math.asin(min(1.,math.sqrt(h))),np.int64(v)))
    out=[t]
    while P[out[-1]]>=0: out.append(int(P[out[-1]]))
    return np.array(out[::-1]),G[t]
def noise(seed):
    r=np.random.default_rng(seed); o=np.zeros((H,W),np.float32)
    for n,a in((12,.55),(40,.3),(110,.15)):
        z=r.random((n//2+2,n)).astype(np.float32); z=np.concatenate([z,z[:,:1]],1); o+=a*cv2.resize(z,(W,H),interpolation=cv2.INTER_CUBIC)
    return np.clip((o-.25)*2,0,1)
def base():
    c=np.ones((H,W),np.float32); sh=np.clip((med+1500)/1500,0,1); c+=.25*sh*water        # cables like deep, quiet water
    c+=.5*np.clip((-med-6200)/2000,0,1)                                                    # go round the trenches
    gy,gx=np.gradient(med); c+=.25*np.clip(np.hypot(gx,gy)/900,0,1)
    return np.where(water,c,40)
def cell(t): a,b,_=g[t]; return min(H-1,int((90-a)*10)),int((b+180)*10)%W
C=None
def job(i):
    global C
    if C is None: C=base()
    nm,a,b=seg[i]; k=abs(hash(nm))%10**6 if 0 else sum(ord(ch)*(j*131+7) for j,ch in enumerate(nm))
    p,_=astar((C*(1+.45*noise(k+i*0))).astype(np.float32),*cell(a),*cell(b),mv)
    la=89.95-(p//W)*.1; lo=-179.95+(p%W)*.1; la=la.astype(float);lo=np.unwrap(lo,period=360)
    la[0],la[-1]=g[a][0],g[b][0]; lo[0]=lo[0]+((g[a][1]-lo[0]+180)%360-180); lo[-1]=lo[-1]+((g[b][1]-lo[-1]+180)%360-180)
    land=float((~water[(p//W),(p%W)]).sum()); P=np.stack([la,lo],1)
    # even spacing, then smooth away the grid steps
    q=np.radians(P); xyz=np.stack([np.cos(q[:,0])*np.cos(q[:,1]),np.cos(q[:,0])*np.sin(q[:,1]),np.sin(q[:,0])],1)
    def rs(X,st):
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]; n=max(3,int(d[-1]/st)+2); u=np.linspace(0,d[-1],n); return np.stack([np.interp(u,d,X[:,j]) for j in range(3)],1)
    X=rs(xyz,12/6371); e=X[[0,-1]].copy()
    from scipy.ndimage import gaussian_filter1d as gf
    for s in (3.0,2.0):
        if len(X)>6: w=np.minimum(np.arange(len(X)),np.arange(len(X))[::-1])[:,None]; Y=gf(X,min(s,len(X)/8),axis=0,mode='nearest'); m=np.clip(w/4,0,1); X=X*(1-m)+Y*m
    X/=np.linalg.norm(X,axis=1)[:,None]; km=float(np.linalg.norm(np.diff(X,axis=0),axis=1).sum()*6371)
    return X.astype(np.float32),km,land
if __name__=='__main__':
    t=time.time(); job(0)
    with Pool(4) as p: R=p.map(job,range(len(seg)),chunksize=4)
    np.savez('routes.npz',X=np.concatenate([r[0] for r in R]),n=np.array([len(r[0]) for r in R]),km=np.array([r[1] for r in R]),land=np.array([r[2] for r in R])); json.dump(seg,open('seg.json','w'))
    print(len(seg),'segments',len({s[0] for s in seg}),'systems',round(sum(r[1] for r in R)),'km',round(time.time()-t),'s'); print('most land',sorted([(r[2],s) for r,s in zip(R,seg)],reverse=True)[:40])
