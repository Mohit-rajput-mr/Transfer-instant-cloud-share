# all roads + terrain + water + buildings → a stack of map levels (each 2x coarser), same plane (Albers, metres)
import numpy as np, json, os, sys, cv2, zipfile, struct, math, numba as nb, time
from pyproj import Transformer
from route import D
os.makedirs(D+'/lv',exist_ok=True); r_=np.pi/180
CR='+proj=aea +lat_1=29.5 +lat_2=45.5 +lat_0=37.5 +lon_0=-96 +datum=WGS84'; F=Transformer.from_crs('EPSG:4326',CR,always_xy=True); I=Transformer.from_crs(CR,'EPSG:4326',always_xy=True)
AK=Transformer.from_crs('EPSG:4326','+proj=aea +lat_1=55 +lat_2=65 +lat_0=62 +lon_0=-153 +datum=WGS84',always_xy=True); HI=Transformer.from_crs('EPSG:4326','+proj=aea +lat_1=19 +lat_2=22 +lat_0=20.6 +lon_0=-157.5 +datum=WGS84',always_xy=True)
INS={'15':(HI,1.0,-2.46e6,-0.80e6)}      # insets: transformer, scale, centre
CX,CY=F.transform(-122.4125,37.7985); N=4096; NX0,NY0,NW,NH=-3.0e6,2.0e6,11000,8000   # national: 512 m, left/top corner
LV=[(1<<k,CX-N/2*(1<<k),CY+N/2*(1<<k),N,N) for k in range(9)]+[(512<<k,NX0,NY0,NW>>k,NH>>k) for k in range(2)]+[(2048<<k,-5.7e6,5.6e6,4480>>k,3968>>k) for k in range(3)]      # from 2 km up the map reaches Alaska, at its true place and size   # res, x of left edge, y of top edge, w, h
def proj(st,lon,lat):
    if st in INS: t,s,cx,cy=INS[st]; lon=np.where(np.asarray(lon)>0,np.asarray(lon)-360,lon); x,y=t.transform(lon,lat); return np.asarray(x)*s+cx,np.asarray(y)*s+cy
    return F.transform(lon,lat)
@nb.njit(cache=True)
def acc(x,y,off,K,Ts,Te,c,res,x0,y0,w,h,M,Hh,T,S,sc):
    # length splat: value 1 = one road across the texel; T = length-weighted mean time
    for i in range(len(off)-1):
        for j in range(off[i]+1,off[i+1]):
            if not K[j]: continue
            ax=(x[j-1]-x0)/res-.5; ay=(y0-y[j-1])/res-.5; bx=(x[j]-x0)/res-.5; by=(y0-y[j])/res-.5; l=np.hypot(bx-ax,by-ay); n=int(l*2)+1; q=l/n*sc
            for k in range(n):
                f=(k+.5)/n; px=ax+(bx-ax)*f; py=ay+(by-ay)*f; ix=int(np.floor(px)); iy=int(np.floor(py))
                if ix<0 or iy<0 or ix>=w-1 or iy>=h-1: continue
                fx=px-ix; fy=py-iy; t=Ts[j]+(Te[j]-Ts[j])*f
                for dy in (0,1):
                    for dx in (0,1):
                        v=q*(fx if dx else 1-fx)*(fy if dy else 1-fy); M[iy+dy,ix+dx]+=v; S[iy+dy,ix+dx]+=v*t
                        if c[i]<2: Hh[iy+dy,ix+dx]+=v*(2. if c[i]==0 else 1.)
@nb.njit(cache=True)
def crisp(x,y,off,K,Ts,Te,c,res,x0,y0,w,h,M,Hh,T,wd):
    for i in range(len(off)-1):
        W=wd*(1.5 if c[i]<2 else 1.)/2
        for j in range(off[i]+1,off[i+1]):
            if not K[j]: continue
            ax=(x[j-1]-x0)/res-.5; ay=(y0-y[j-1])/res-.5; bx=(x[j]-x0)/res-.5; by=(y0-y[j])/res-.5
            for iy in range(max(0,int(min(ay,by)-W-1)),min(h-1,int(max(ay,by)+W+2))+1):
                for ix in range(max(0,int(min(ax,bx)-W-1)),min(w-1,int(max(ax,bx)+W+2))+1):
                    ux=bx-ax; uy=by-ay; f=((ix-ax)*ux+(iy-ay)*uy)/(ux*ux+uy*uy+1e-12); f=min(1.,max(0.,f)); d=np.hypot(ix-ax-ux*f,iy-ay-uy*f); v=W+.5-d
                    if v<=0: continue
                    v=min(1.,v); t=Ts[j]+(Te[j]-Ts[j])*f
                    if v>M[iy,ix]: M[iy,ix]=v
                    if c[i]<2 and v>Hh[iy,ix]: Hh[iy,ix]=v
                    if t<T[iy,ix]: T[iy,ix]=t
def polys(zf,flt=None):
    z=zipfile.ZipFile(zf); n=[a for a in z.namelist() if a.endswith('.shp')][0][:-4]; shp=z.read(n+'.shp'); dbf=z.read(n+'.dbf'); nr,hl,rl=struct.unpack('<IHH',dbf[4:12]); p=32; o=1; fl={}
    while dbf[p]!=13: fl[dbf[p:p+11].split(b'\0')[0].decode()]=(o,dbf[p+16]); o+=dbf[p+16]; p+=32
    pos=100; i=0
    while pos<len(shp):
        cl=struct.unpack('>I',shp[pos+4:pos+8])[0]*2; c=pos+8; pos=c+cl; rec=dbf[hl+i*rl:hl+(i+1)*rl]; i+=1
        if struct.unpack('<I',shp[c:c+4])[0]==0: continue
        a,b=struct.unpack('<II',shp[c+36:c+44]); pr=list(struct.unpack(f'<{a}I',shp[c+44:c+44+4*a]))+[b]; xy=np.frombuffer(shp,'<f8',b*2,c+44+4*a).reshape(-1,2); yield {k:rec[u:u+l].decode('latin1').strip() for k,(u,l) in fl.items()},[xy[s:e] for s,e in zip(pr,pr[1:])]
def fill(img,rings,st,L,val):
    res,x0,y0,w,h=L; P=[]
    for g in rings:
        x,y=proj(st,g[:,0],g[:,1]); a=np.c_[(np.asarray(x)-x0)/res-.5,(y0-np.asarray(y))/res-.5]; a=a[np.isfinite(a).all(1)]
        if len(a)>2 and a[:,0].max()>0 and a[:,1].max()>0 and a[:,0].min()<w and a[:,1].min()<h: P.append(np.round(np.clip(a,-1e5,1e5)*16).astype(np.int32))
    if P: cv2.fillPoly(img,P,val,cv2.LINE_8,4)
class Dem:
    def __init__(s,z):
        f=[tuple(map(int,q[:-4].split('_'))) for q in os.listdir(D+'/dem') if q.startswith(f'{z}_')]; X=[a[1] for a in f]; Y=[a[2] for a in f]; s.z=z; s.x,s.y=min(X),min(Y); s.a=np.zeros(((max(Y)-s.y+1)*256,(max(X)-s.x+1)*256),np.float32)
        for _,x,y in f: b=cv2.imread(f'{D}/dem/{z}_{x}_{y}.png').astype(np.float32); s.a[(y-s.y)*256:(y-s.y+1)*256,(x-s.x)*256:(x-s.x+1)*256]=b[...,2]*256+b[...,1]+b[...,0]/256-32768
    def at(s,lon,lat):
        n=256*2**s.z; px=(lon+180)/360*n-s.x*256-.5; py=(1-np.arcsinh(np.tan(lat*r_))/np.pi)/2*n-s.y*256-.5; return cv2.remap(s.a,px.astype(np.float32),py.astype(np.float32),cv2.INTER_CUBIC,borderValue=0)
def grid(L,inv=None):
    # lon/lat of every texel, exact on a coarse grid then interpolated
    res,x0,y0,w,h=L; g=16; u=np.arange(0,w+g,g); v=np.arange(0,h+g,g); X,Y=np.meshgrid(x0+(u+.5)*res,y0-(v+.5)*res); lo,la=(inv or I.transform)(X,Y); m=[cv2.resize(np.asarray(q)[:,:].astype(np.float64),None,fx=g,fy=g,interpolation=cv2.INTER_LINEAR) for q in (lo,la)]
    yy,xx=np.meshgrid(np.arange(h,dtype=np.float32),np.arange(w,dtype=np.float32),indexing='ij'); return [cv2.remap(np.asarray(q),xx/g,yy/g,cv2.INTER_LINEAR) for q in (lo,la)]
def dem_for(k): return 15 if k<=2 else 13 if k<=4 else 10 if k<=7 else 7
if __name__=='__main__':
    what=sys.argv[1]; t0=time.time()
    if what=='roads':
        tour=[f for f in json.load(open(D+'/tour.json'))]; A0={i[0]:np.float64(i[1]) for i in json.load(open(D+'/clock.json'))}; ks=[int(a) for a in sys.argv[2:]]
        B={k:[np.zeros((LV[k][4],LV[k][3]),np.float32),np.zeros((LV[k][4],LV[k][3]),np.float32),np.full((LV[k][4],LV[k][3]),1e9 if k<5 else 0,np.float32 if k<5 else np.float32),np.zeros((LV[k][4],LV[k][3]) if k>=5 else (1,1),np.float64)] for k in ks}
        for f in tour:
            z=np.load(f'{D}/co/{f}.npz'); p,n,c=z['p'],z['n'],z['c']; lon=p[:,0]*1e-6; lat=p[:,1]*1e-6
            if ks[-1]<9 and not (f[:2] in ('06','32','41') ): continue
            x,y=proj(f[:2],lon,lat); x=np.asarray(x); y=np.asarray(y); t=dict(np.load(f'{D}/t/{f}.npz')); t['Ts']=t['Ts']+A0[f]; t['Te']=t['Te']+A0[f]; off=np.r_[0,np.cumsum(n)]; sc=1/INS[f[:2]][1] if f[:2] in INS else 1.
            for k in ks:
                res,x0,y0,w,h=LV[k]
                if x.max()<x0 or x.min()>x0+w*res or y.min()>y0 or y.max()<y0-h*res: continue
                a=B[k]
                if k<5: crisp(x,y,off,t['K'],t['Ts'],t['Te'],c,res,x0,y0,w,h,a[0],a[1],a[2],[5.,3.4,2.4,1.8,1.5][k])
                else: acc(x,y,off,t['K'],t['Ts'],t['Te'],c,res,x0,y0,w,h,a[0],a[1],a[2],a[3],1.)
        for k in ks:
            M,H,T,S=B[k]
            if k>=5: T=np.where(M>0,S/np.maximum(M,1e-9),1e9).astype(np.float32)
            np.save(f'{D}/lv/M{k}.npy',M); np.save(f'{D}/lv/H{k}.npy',H); np.save(f'{D}/lv/T{k}.npy',T); print(k,LV[k][0],'m',M.max(),(M>0).mean(),round(time.time()-t0),flush=True)
    if what=='land':
        ks=[int(a) for a in sys.argv[2:]]; co=list(polys(D+'/cb_2023_us_state_500k.zip')); land=list(polys(D+'/ne_10m_land.zip')); lakes=list(polys(D+'/ne_10m_lakes.zip')); aw=list(polys(D+'/tl_2024_06075_areawater.zip'))
        dem={}
        for k in ks:
            L=LV[k]; z=dem_for(k); dem.setdefault(z,Dem(z)); lo,la=grid(L); Z=dem[z].at(lo,la)
            A=np.zeros((L[4],L[3]),np.uint8)       # 0 water, 1 other land, 2 US
            if k>=5:
                for _,g in land: fill(A,[q[(q[:,0]<-40)&(q[:,1]>5)] for q in g if q[:,0].min()<-40],'',L,1)
                for _,g in lakes:
                    if g[0][:,0].min()<-50 and g[0][:,1].max()>14: fill(A,g,'',L,0)
            for a,g in co:
                if a['STATEFP']=='15' or (a['STATEFP']=='02' and k<11) or a['STATEFP']>'56': continue
                fill(A,g,'',L,2)
            if k<5: A[(Z>.8)&(A==0)]=2
            if k<=3:
                for a,g in aw: fill(A,g,'',L,0)
            if k>=9:      # insets
                for st in INS:
                    t,s,cx,cy=INS[st]; m=np.zeros_like(A); [fill(m,g,st,L,2) for a,g in co if a['STATEFP']==st]; l2,b2=grid(L,lambda X,Y:t.transform((X-cx)/s,(Y-cy)/s,direction='INVERSE')); Zi=dem[z].at(np.where(l2>0,l2-360,l2),b2); w=m>0; box=cv2.dilate(m,np.ones((3,3),np.uint8),iterations=max(2,120>>(k-9)))>0; A[box]=0; Z[box]=-50; A[w]=2; Z[w]=Zi[w]
            Z=np.where(A==0,0,np.maximum(Z,.5)); np.save(f'{D}/lv/Z{k}.npy',Z.astype(np.float32)); np.save(f'{D}/lv/A{k}.npy',A); print(k,Z.max(),(A==2).mean(),round(time.time()-t0),flush=True)
    if what=='bld':
        rows=[r for i in range(4) for r in json.load(open(f'{D}/bld{i}.json'))]; print(len(rows)); G=[]
        for r in rows:
            h=float(r.get('hgt_median_m') or 0); h=max(h,float(r.get('hgt_maxcm') or 0)/100*.8)
            if h<2 or 'shape' not in r: continue
            for pg in r['shape']['coordinates']: G.append((h,[np.array(q) for q in pg]))
        G.sort(key=lambda g:g[0]); print(len(G),G[-1][0])
        for k in range(5):
            b=np.zeros((N,N),np.uint16)
            for h,g in G: fill(b,g,'',LV[k],int(h*100))
            np.save(f'{D}/lv/B{k}.npy',(b/100).astype(np.float32)); print(k,(b>0).mean(),round(time.time()-t0),flush=True)
