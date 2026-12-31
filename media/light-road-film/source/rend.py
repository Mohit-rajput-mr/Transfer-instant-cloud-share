import numpy as np, numba as nb, cv2, json, math, sys, os, time
D=os.path.dirname(os.path.abspath(__file__)); C=299792458.; R=6371000.
m=lambda q:np.load(f'{D}/pk_{q}.npy',mmap_mode='r'); PM,PH,PT,PZ,PA,PG,PB=[m(q) for q in 'MHTZAGB']; q=np.load(D+'/pk_meta.npz'); LV,OFF,BO=q['lv'],q['off'],q['bo']; HEAD=np.asfortranarray(np.load(D+'/head.npy'))
# ---------------------------------------------------------------- the clock: film seconds → light seconds
from ramp import T1,T2,S2,speed,clk0
TOT=HEAD[-1,0]; TE=T2+TOT-S2/C
def clk(t): return min(TOT+1e-6,clk0(t))
_t=np.linspace(0,TE,40001); _T=np.array([clk(a) for a in _t]); LG0,LG1=-11.,1.9; INV=np.interp(10**np.linspace(LG0,LG1,20001),_T,_t).astype(np.float32)
def film(T): return np.interp(T,_T,_t)
# ---------------------------------------------------------------- shading
@nb.njit(fastmath=True,inline='always')
def hsh(a,b): v=math.sin(a*127.1+b*311.7)*43758.5453; return v-math.floor(v)
@nb.njit(fastmath=True)
def pick(k,x,y,LV):
    k=min(k,len(LV)-1)
    while k<len(LV)-1:
        r,x0,y0,w,h=LV[k,0],LV[k,1],LV[k,2],LV[k,3],LV[k,4]; u=(x-x0)/r; v=(y0-y)/r
        if u>18 and v>18 and u<w-18 and v<h-18: return k
        k+=1
    return k
@nb.njit(fastmath=True)
def height(k,x,y,LV,OFF,PZ):
    r,x0,y0,w,h=LV[k,0],LV[k,1],LV[k,2],int(LV[k,3]),int(LV[k,4]); u=(x-x0)/r-.5; v=(y0-y)/r-.5
    if k<=2:
        a=min(max(int(u+.5),0),w-1); b=min(max(int(v+.5),0),h-1); return PZ[OFF[k]+b*w+a]
    u=min(max(u,0.),w-1.001); v=min(max(v,0.),h-1.001); a=int(u); b=int(v); u-=a; v-=b; o=OFF[k]+b*w+a
    return (PZ[o]*(1-u)+PZ[o+1]*u)*(1-v)+(PZ[o+w]*(1-u)+PZ[o+w+1]*u)*v
@nb.njit(fastmath=True)
def road(k,x,y,tf,LV,OFF,PM,PH,PT,INV,out):
    # bilinear over 4 texels: road amount, highway amount, lit amount, white-hot amount
    r,x0,y0,w,h=LV[k,0],LV[k,1],LV[k,2],int(LV[k,3]),int(LV[k,4]); u=min(max((x-x0)/r-.5,0.),w-1.001); v=min(max((y0-y)/r-.5,0.),h-1.001); a=int(u); b=int(v); u-=a; v-=b; o=OFF[k]+b*w+a
    s0=s1=s2=s3=s4=0.
    for j in range(4):
        i=o+(j&1)+(j>>1)*w; g=(u if j&1 else 1-u)*(v if j>>1 else 1-v); M=PM[i]/255.; 
        if M<=0: continue
        Hh=PH[i]/255.; T=PT[i]; q=(math.log10(max(T,1e-11))+11.)/12.9*20000; f=INV[min(20000,max(0,int(q)))] if T<70 else 1e9; age=tf-f; s0+=g*M; s1+=g*Hh
        if age>=0: s2+=g*M; s3+=g*M*math.exp(-age/.045); s4+=g*Hh
    out[0]=s0; out[1]=s1; out[2]=s2; out[3]=s3; out[4]=s4
@nb.njit(parallel=True,fastmath=True,cache=True,error_model="numpy")
def shade(W,Hh,cx,cy,cz,d,p,ux,uy,tan,ex,tf,Lt,nl,ls,shad,x0s,LV,OFF,BO,PM,PH,PT,PZ,PA,PG,PB,INV):
    img=np.zeros((Hh,W,3),np.float32); sp,cp=math.sin(p),math.cos(p); ox,oy,oz=cx-d*sp*ux,cy-d*sp*uy,cz+d*cp; fx,fy,fz=sp*ux,sp*uy,-cp; rx,ry=uy,-ux; upx,upy,upz=ry*fz,-rx*fz,rx*fy-ry*fx; pa=2*tan/Hh; R=6371000.; zt=(4500. if d>6e4 else 1300. if d>9e3 else 420.)*ex
    for iy in nb.prange(Hh):
        a=np.zeros(5); b=np.zeros(5)
        for ix in range(W):
            sx=(ix+.5-W/2)*pa; sy=(Hh/2+x0s*Hh-iy-.5)*pa; dx,dy,dz=fx+rx*sx+upx*sy,fy+ry*sx+upy*sy,fz+upz*sy; n=1/math.sqrt(dx*dx+dy*dy+dz*dz); dx*=n; dy*=n; dz*=n
            # surface at height h: z = h - ((x-cx)^2+(y-cy)^2)/2R. Enter the slab under zt, leave at 0.
            qx,qy=ox-cx,oy-cy; A=(dx*dx+dy*dy)/(2*R)+1e-15; Bq=dz+(qx*dx+qy*dy)/R; Cq=oz-zt+(qx*qx+qy*qy)/(2*R); hit=False; t=0.
            if Cq>0:
                ds=Bq*Bq-4*A*Cq
                if ds>0 and Bq<0: t=2*Cq/(-Bq+math.sqrt(ds)+1e-12); hit=True
            else: hit=True
            if hit:
                Cg=oz+(qx*qx+qy*qy)/(2*R); ds=Bq*Bq-4*A*Cg; tend=2*Cg/(-Bq+math.sqrt(ds)+1e-12) if (ds>0 and Bq<0) else -1.
                if tend<0: tend=t+ (zt*60+d*.6); miss=True
                else: miss=False
                hz=math.sqrt(dx*dx+dy*dy)+1e-6; hit=False; tp=t; k=0
                for it in range(700):
                    x=ox+dx*t; y=oy+dy*t; X=x-cx; Y=y-cy; z=oz+dz*t+(X*X+Y*Y)/(2*R); k=pick(max(0,int(math.log2(max(t*pa,1.))+.35)),x,y,LV); r=LV[k,0]; w=int(LV[k,3]); u=int((x-LV[k,1])/r)>>4; v=int((LV[k,2]-y)/r)>>4; bw=(w+15)//16; bh=(int(LV[k,4])+15)//16
                    if u<0 or v<0 or u>=bw or v>=bh: hm=0.
                    else: hm=PB[BO[k]+v*bw+u]*ex
                    st=r*14/hz
                    if z+min(0.,dz)*st>hm:
                        tp=t; t+=st
                    else:
                        h=height(k,x,y,LV,OFF,PZ)*ex
                        if z<=h: hit=True; break
                        tp=t; t+=max(r*.7/hz if k<=2 else r*.8/hz,min((z-h)*.35/max(-dz,.15),r*8/hz)) if k>2 else max(r*.55/hz,1e-3)
                    if t>=tend and not miss: t=tend; hit=True; break
                    if t>tend: break
                if hit:
                    lo,hi=tp,t
                    for it in range(6):
                        mi=(lo+hi)*.5; x=ox+dx*mi; y=oy+dy*mi; X=x-cx; Y=y-cy
                        if oz+dz*mi+(X*X+Y*Y)/(2*R)<=height(k,x,y,LV,OFF,PZ)*ex: hi=mi
                        else: lo=mi
                    t=hi
            sky=0.
            if not hit:
                # night sky: thin blue air over the horizon + stars
                g=max(0.,dz+math.sqrt(max(0.,2*max(oz,1.)/R))); e=math.exp(-g*(9. if d>1e5 else 5.)); c0=.010+.05*e; img[iy,ix,0]=c0*.55; img[iy,ix,1]=c0*.95; img[iy,ix,2]=c0*2.1
                s=hsh(math.floor(dx*900),math.floor(dy*900)+math.floor(dz*900)*7)
                if s>.9975: q=(s-.9975)*400*(1-e); img[iy,ix,0]+=.5*q; img[iy,ix,1]+=.55*q; img[iy,ix,2]+=.7*q
                continue
            x=ox+dx*t; y=oy+dy*t; X=x-cx; Y=y-cy; zc=(X*X+Y*Y)/(2*R); z=oz+dz*t+zc; lod=max(0.,math.log2(max(t*pa,.5))+.25); k0=pick(int(lod),x,y,LV); k1=pick(min(k0+1,len(LV)-1),x,y,LV); fr=min(1.,max(0.,lod-k0)); r=LV[k,0]; w=int(LV[k,3]); hh=int(LV[k,4]); i0=min(max(int((x-LV[k,1])/r),1),w-2); j0=min(max(int((LV[k,2]-y)/r),1),hh-2); o=OFF[k]+j0*w+i0; land=PA[o]; g=PG[o]; uu=(x-LV[k,1])/r; vv=(LV[k,2]-y)/r
            if uu<2 or vv<2 or uu>w-3 or vv>hh-3: land=0; g=0.
            bld=PZ[o]-g if k<5 and land else 0.
            top=PZ[o]*ex; wall=False
            e=r*1.0; nx=(height(k,x-e,y,LV,OFF,PG)-height(k,x+e,y,LV,OFF,PG))*ex/(2*e); ny=(height(k,x,y-e,LV,OFF,PG)-height(k,x,y+e,LV,OFF,PG))*ex/(2*e); nz=1.
            if k<=2 and bld>2.:
                nx=ny=0.
                if z<top-.8:
                    wall=True; gx=gy=0.
                    for jj in range(-3,4):
                        for ii in range(-3,4):
                            a1=min(max(i0+ii,0),w-1); b1=min(max(j0+jj,0),hh-1); s=PZ[OFF[k]+b1*w+a1]; s=1. if s>g+2 else 0.; gx-=s*ii; gy+=s*jj
                    nx,ny,nz=gx,gy,0.; 
                    if gx==0 and gy==0: nx,ny=-dx,-dy
            q=1/math.sqrt(nx*nx+ny*ny+nz*nz); nx*=q; ny*=q; nz*=q
            # roads at two neighbouring scales
            if not wall and bld<=2.:
                road(k0,x,y,tf,LV,OFF,PM,PH,PT,INV,a); road(k1,x,y,tf,LV,OFF,PM,PH,PT,INV,b)
                for j in range(5): a[j]=a[j]*(1-fr)+b[j]*fr
            else:
                for j in range(5): a[j]=0.
            # surface colour, moon and sky
            alt=g/3000.
            if land==0: ar,ag,ab=.018,.040,.075
            elif land==1: ar,ag,ab=.050,.055,.062
            else:
                ar,ag,ab=.115+.05*min(alt,1.),.122+.03*min(alt,1.),.128
            if land==2 and k<=2 and bld<=2.: ag*=1.04; ab*=.9
            if bld>2.: s=.75+.5*hsh(math.floor(x/18),math.floor(y/18)); ar,ag,ab=.17*s,.165*s,.16*s
            moon=max(0.,nx*-.45+ny*.55+nz*.70); am=.30+.55*moon*moon if land else .5
            dk=.50 if d>3e4 else .34; cr,cg,cb=ar*am*.55*dk,ag*am*.80*dk,ab*am*1.5*dk; dim=min(1.,.22+.78*max(0.,math.log10(d/300.))/1.7)
            # the light itself: a lamp that runs along the streets (with shadows while we are among the buildings)
            lr=lg=lb=0.
            for i in range(nl):
                vx,vy,vz=Lt[i,0]-x,Lt[i,1]-y,Lt[i,2]-z; dd=vx*vx+vy*vy+vz*vz; q=1/math.sqrt(dd+1e-9); nd=(nx*vx+ny*vy+nz*vz)*q; nd=max(0.,nd*.85+.15) if not wall else max(0.,nd); s=Lt[i,3]*ls*ls/(dd+ls*ls+1e-9)
                if s*nd<.002: continue
                if shad and i<3:
                    L=math.sqrt(dd); ss=2.5; 
                    while ss<min(L-2,260.):
                        px=x+vx*q*ss; py=y+vy*q*ss; kk=pick(0,px,py,LV)
                        if height(kk,px,py,LV,OFF,PZ)*ex>z+vz*q*ss+.6: s*=.06; break
                        ss+=max(1.2,ss*.05)
                s*=nd; lr+=s; lg+=s*.93; lb+=s*.80
            # owner 2026-12-31: no glow, no spreading. Only the road the light has driven is lit, and one bright point where it is now
            cr+=ar*lr*5.; cg+=ag*lg*5.; cb+=ab*lb*5.
            if wall:
                tx,ty=-ny,nx; u=(x*tx+y*ty)/2.6; v=(z-g*ex)/3.3; q1=u-math.floor(u); q2=v-math.floor(v); s=hsh(math.floor(u)+math.floor(x/25)*13,math.floor(v)+math.floor(y/25)*7)
                if .22<q1<.78 and .28<q2<.80 and z<top-1.:
                    aa=min(1.,1.1/(t*pa*1.6+.2))
                    if s<.24: e=(.25+1.1*hsh(s*91,3.))*aa*.55; cr+=e; cg+=e*.70; cb+=e*.36
                    else: cr*=.55; cg*=.6; cb*=.75
            # streets: cold and dim before, white when the light is there, gold after
            un=max(0.,a[0]-a[2]); uh=max(0.,a[1]-a[4]); cr+=(un*.016+uh*.035)*dim; cg+=(un*.036+uh*.080)*dim; cb+=(un*.085+uh*.175)*dim
            li=a[2]*(1.7 if d<9e3 else 1.25 if d<4e4 else 2.4 if (x<-2.05e6 and y>2.05e6) else 1.); lh=a[4]; w0=a[3]; cr+=li*.50+lh*1.05+w0*3.5; cg+=li*.265+lh*.66+w0*3.35; cb+=li*.075+lh*.25+w0*3.1
            if land==0 and nz>.5:
                fz1=(1+dz); fz1=fz1*fz1*fz1*fz1; cr+=.02*fz1; cg+=.035*fz1; cb+=.07*fz1
            # air
            hz1=1-math.exp(-max(0.,t-d*1.05)/(d*2.6)); cr=cr*(1-hz1*.75)+.012*hz1; cg=cg*(1-hz1*.7)+.022*hz1; cb=cb*(1-hz1*.6)+.050*hz1
            if d>4e5: rim=(1-abs((dx*X/R+dy*Y/R+dz)));  rim=max(0.,rim-.45); cr+=rim*rim*.10; cg+=rim*rim*.22; cb+=rim*rim*.55
            img[iy,ix,0]=cr; img[iy,ix,1]=cg; img[iy,ix,2]=cb
    return img
# ---------------------------------------------------------------- camera
E0=np.array([HEAD[0,1],HEAD[0,2]]); th=math.radians((-122.42+96)*.6); EAST=np.array([math.cos(th),-math.sin(th)]); NORTH=np.array([math.sin(th),math.cos(th)])
_ft=np.linspace(0,TE,6001); _tt=np.array([clk(a) for a in _ft]); _hp=np.c_[np.interp(_tt,HEAD[:,0],HEAD[:,1]),np.interp(_tt,HEAD[:,0],HEAD[:,2])]
_ck=json.load(open(D+'/clock.json')); LEGS=json.load(open(D+'/legs.json'))
def _trip(k): a=[l for l in LEGS if l['to']==k]; return min(l['T'][0] for l in a),max(l['T'][-1] for l in a)
AK0,AK1=_trip('02'); HI0,HI1=_trip('15'); FA0,FA1=film(AK0),film(AK1)
_tt2=np.where((_tt>AK0)&(_tt<AK1),AK0,np.where((_tt>HI0)&(_tt<HI1),HI0,_tt)); _hc=np.c_[np.interp(_tt2,HEAD[:,0],HEAD[:,1]),np.interp(_tt2,HEAD[:,0],HEAD[:,2])]   # the camera does not chase Alaska and Hawaii
def headat(T): i=min(np.searchsorted(HEAD[:,0],T),len(HEAD)-1); return np.array([np.interp(T,HEAD[:,0],HEAD[:,1]),np.interp(T,HEAD[:,0],HEAD[:,2])])
def key(t,ks):
    # smooth curve through keys (monotone Hermite)
    x=np.array([k[0] for k in ks],float); y=np.array([k[1] for k in ks],float); from scipy.interpolate import PchipInterpolator as P; return float(P(x,y)(min(max(t,x[0]),x[-1])))
# zoom-out phase: frame the streets lit so far (centre and reach of everything the light has covered, sampled evenly by distance)
_ct=np.arange(1.6,13.01,.1); _cc=[]
for _a in _ct:
    _u=clk(_a)*np.linspace(.0,1,900); _x=np.interp(_u,HEAD[:,0],HEAD[:,1]); _y=np.interp(_u,HEAD[:,0],HEAD[:,2]); _mx,_my=_x.mean(),_y.mean(); _cc.append((_mx,_my,math.log(np.percentile(np.hypot(_x-_mx,_y-_my),92)+40)))
from scipy.ndimage import gaussian_filter1d as _gf
_cc=np.array(_cc); _cc[:,2]=np.maximum.accumulate(_cc[:,2]); _cc=_gf(_cc,4.5,axis=0,mode='nearest')
def cover(t): return np.array([np.interp(t,_ct,_cc[:,0]),np.interp(t,_ct,_cc[:,1])]),math.exp(np.interp(t,_ct,_cc[:,2]))
V=lambda a:12+(a-12)*(TE-12)/36.13      # keys follow the length of the drive
def _cam(t):
    d=math.exp(key(t,[(a,math.log(b)) for a,b in [(0,250),(1.6,300),(3,560),(5,2300),(7,8500),(8.6,2.6e4),(10,1.6e5),(11.3,8e5),(13,1.75e6),(V(22),1.95e6),(V(31),1.8e6),(V(34),2.0e6),(V(43),1.75e6),(TE-.35,1.85e6),(TE+1.7,8.6e6),(TE+4.2,1.48e7),(TE+12,1.52e7)]]))
    p=math.radians(key(t,[(0,33),(1.6,38),(3,42),(5,37),(7,33),(8.6,35),(10,37),(12,36),(V(22),40),(V(34),37),(V(43),40),(TE-.7,36),(TE+1.7,16),(TE+4.2,12),(TE+12,13)])); h=math.radians(key(t,[(0,-24),(3,-14),(5,-26),(8,-50),(11,-80),(14,-96),(V(22),-80),(V(31),-98),(V(40),-78),(TE-.7,-84),(TE+1.7,-90),(TE+12,-90)]))   # 0 = east, -90 = north up
    s=key(t,[(0,.12),(1.5,.2),(3,.5),(6,.9),(12,1.2),(16,1.7),(TE,1.7)]); tt=min(t,TE); w=np.exp(-.5*((_ft-tt)/s)**2); c=(w[:,None]*_hc).sum(0)/w.sum(); cc,rr=cover(t); g=key(t,[(0,0),(2.2,0),(4,1),(11,1),(14,0),(15,0)]); c=c*(1-g)+cc*g; d=math.exp(math.log(d)*(1-g)+math.log(max(330.,rr*4.3))*g); q=key(t,[(TE-.45,0),(TE-.3,0),(TE+1.8,1),(TE+3,1)]); q2=key(t,[(TE+1.2,0),(TE+4.2,1),(TE+5,1)]); c=c*(1-q)+(np.array([-4.5e4,-1.5e5])*(1-q2)+np.array([-1.1e6,1.35e6])*q2)*q; w=key(t,[(FA0-1.3,0),(FA0-.15,1),(FA1+.55,1),(FA1+2.,0),(FA1+3,0)]); d=math.exp(math.log(d)*(1-w)+math.log(7.6e6)*w); c=c*(1-w)+np.array([-2.95e6,3.1e6])*w; w2=key(t,[(film(HI0)-1.0,0),(film(HI0)-.1,1),(film(HI1)+.35,1),(film(HI1)+1.6,0),(film(HI1)+3,0)]); d=math.exp(math.log(d)*(1-w2)+math.log(2.05e6)*w2); c=c*(1-w2)+np.array([-2.15e6,-2.6e5])*w2; p=p*(1-w)+math.radians(20)*w; h=h*(1-w)+math.radians(-90)*w
    E=EAST if t<11 else EAST*max(0,1-(t-11)/4)+np.array([1.,0])*min(1,(t-11)/4); E=E/np.hypot(*E); Nn=np.array([-E[1],E[0]]); u=E*math.cos(h)-Nn*math.sin(h); ex=key(t,[(0,1),(5,1),(8.6,1.5),(11,3.2),(13,5),(TE,5),(TE+2.2,7)]); return c,d,p,u,ex
# the whole camera move as a table, smoothed so that no key shows as a jerk
_kt=np.arange(0,TE+14,1/60); _k=[]
for _a in _kt: _q=_cam(_a); _k.append([_q[0][0],_q[0][1],math.log(_q[1]),_q[2],_q[3][0],_q[3][1],_q[4]])
_k=_gf(np.array(_k),9,axis=0,mode='nearest')
def cam(t): q=[float(np.interp(t,_kt,_k[:,j])) for j in range(7)]; n=math.hypot(q[4],q[5]); return np.array(q[:2]),math.exp(q[2]),q[3],np.array([q[4]/n,q[5]/n]),q[6]
def frame(t,W=1080,H=1920):
    c,d,p,u,ex=cam(t); T=clk(t); L=[]; h0=headat(T)
    for i in range(1):
        a=t-i*(.012 if t<9 else .016)
        if a<0 or a>TE+.2: continue
        x,y=headat(clk(a)); L.append((x,y,0.,1. if i==0 else .55*math.exp(-i*.28-math.hypot(x-h0[0],y-h0[1])/(d*.10))))   # one lamp: its tail stays close to it
    if not L: L=[(0,0,0,0.)]
    L=np.array(L); r=max(1.,d/1000); ls=max(5.,min(d*.012,60.))
    for i in range(len(L)): k=0 if d<3e3 else 9 if d>4e5 else 5; k=pick(k,L[i,0],L[i,1],LV); L[i,2]=height(max(k,3) if k<3 else k,L[i,0],L[i,1],LV,OFF,PG)*ex+max(2.2,d*.006)
    k=pick(3 if d<5e4 else 8,c[0],c[1],LV); cz=float(height(k,c[0],c[1],LV,OFF,PG))*ex*(1. if d<4e5 else .5)
    im=shade(W,H,c[0],c[1],cz,d,p,u[0],u[1],.466,ex,float(t),L,len(L),ls,d<2500,-.02,LV,OFF,BO,PM,PH,PT,PZ,PA,PG,PB,INV)
    return im
def grade(im,t):
    W=im.shape[1]; s=W/1080; im=np.minimum(im,14.); out=im.copy()
    b=im
    for i,(q,g) in enumerate([(2.5,.10),(7,.05)]):
        f=2**min(i+1,5); l=cv2.resize(np.maximum(b-.35,0),None,fx=1/f,fy=1/f,interpolation=cv2.INTER_AREA); l=cv2.GaussianBlur(l,(0,0),max(1.,q*s/f)); out+=cv2.resize(l,(im.shape[1],im.shape[0]),interpolation=cv2.INTER_LINEAR)*g*(1.15 if i<2 else 1.65)
    x=out*1.25; y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); h,w=y.shape[:2]; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); v=1-.30*np.clip(((xx/w-.5)**2*1.1+(yy/h-.5)**2*1.5),0,1)[...,None]*1.6; y=np.clip(y*v,0,1)**(1/2.05)
    n=np.random.default_rng(int(t*1000)).normal(0,.006,(h,w,1)).astype(np.float32); return (np.clip(y+n,0,1)*255+.5).astype(np.uint8)
if __name__=='__main__':
    ts=[float(a) for a in sys.argv[2].split(',')]; W=int(sys.argv[1]); c=int(sys.argv[3]); o=[]
    for t in ts: a=time.time(); im=grade(frame(t,W,W*16//9),t); o.append(im); print(t,f'{clk(t):.3g}',round(time.time()-a,2),flush=True)
    while len(o)%c: o.append(o[0]*0)
    cv2.imwrite(D+'/st.jpg',np.vstack([np.hstack(o[i:i+c]) for i in range(0,len(o),c)])[...,::-1],[1,90])
