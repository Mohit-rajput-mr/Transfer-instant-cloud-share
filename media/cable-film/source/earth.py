# the Earth with the light on it, from 300 m above the water to the whole globe
import numpy as np,numba as nb,math,os,sys,cv2,time
from ramp import *
D=os.path.dirname(os.path.abspath(__file__)); R=6371e3; NP=np.array
TX=[np.load(f'{D}/tex{i}.npy',mmap_mode='r') for i in range(4)]; PT=np.load(D+'/patch.npy'); _t=np.load(D+'/tour.npz'); PP=_t['P'].astype(np.float64); PK=_t['km']*1000; PS=_t['st']; PF=NP([film(m) for m in PK[:3000]]+[0]*max(0,len(PK)-3000)); 
PF=np.interp(PK,[dist(a) for a in np.linspace(0,TE,40001)],np.linspace(0,TE,40001))
def unit(v): return v/np.linalg.norm(v)
def ll(la,lo): la,lo=math.radians(la),math.radians(lo); return NP([math.cos(la)*math.cos(lo),math.cos(la)*math.sin(lo),math.sin(la)])
PP[0]=ll(36.790,-75.935)     # the opening scene is under water, so the light comes up a little way off the beach (+2 km, nothing on the clock)
def at(m):     # unit vector of the light at m metres
    i=min(max(np.searchsorted(PK,m,'right')-1,0),len(PK)-2); u=min(max((m-PK[i])/max(PK[i+1]-PK[i],1e-6),0),1); return unit(PP[i]*(1-u)+PP[i+1]*u)
S=lambda a,b,t:(lambda q:q*q*(3-2*q))(min(1,max(0,(t-a)/(b-a))))
from view import target,_a as _la,_o as _lo
def follow(t):    # the light's own place, averaged over more and more time: the camera glides past the first landings, it does not turn with them
    w=1.25*S(8.6,12.,t)
    if w<.01: return at(dist(t))
    u=np.linspace(-1,1,61); k=np.cos(u*math.pi/2)**2; return unit(sum(a*at(dist(max(0,t+w*b))) for a,b in zip(k,u)))
def look(t):   # latitude and longitude under the camera; starts on the light itself, then the planned turn, then one slow turn to show every ocean
    u=max(0.,t-36.2); w=float(_lo(36.2))+_w*1.2*(1-math.exp(-u/1.2))+38.*(u-1.2*(1-math.exp(-u/1.2))) if u>0 else float(_lo(t)); la=float(_la(min(t,36.2)))+(14-float(_la(36.2)))*S(0,4,u)
    if t<14.6:
        h=follow(t); a,b=math.degrees(math.asin(h[2])),math.degrees(math.atan2(h[1],h[0])); k=S(12.4,14.6,t); return a+(la-a)*k,b+(w-b)*k
    return la,w
_w=float(_lo(36.2)-_lo(36.1))*10
def alt(t):
    k=[(5.6,2.4),(6.3,3.1),(7.3,4.5),(8.3,5.55),(9.3,6.20),(11.,6.62),(13.5,7.0),(17,7.56),(36,7.56),(40,7.62),(70,7.62)]; x=[a for a,_ in k]; from scipy.interpolate import PchipInterpolator as Q; return 10**float(Q(x,[b for _,b in k])(t))
def cam(t):
    la,lo=look(t); c=ll(la,lo); d=alt(t); e=unit(np.cross([0,0,1.],c)); n=np.cross(c,e); p=.62*(1-S(6.9,9.6,t)); h=math.radians(100)*(1-S(6.7,11.2,t)); u=n*math.cos(h)+e*math.sin(h)   # at first we look along the cable
    pos=c*R+d*(c*math.cos(p)-u*math.sin(p)); f=unit(c*R-pos); r=unit(np.cross(f,u)); return pos,f,r,np.cross(r,f),d,SH(t)
LF=lambda d:min(.0008,d*.01/R)      # the line floats a touch above the water, never above the camera
SH=lambda t:.02-.072*S(12.6,16.5,t)
@nb.njit(cache=True,fastmath=True)
def samp(T,la,lo):
    H,W,_=T.shape; x=(lo/(2*math.pi)+.5)*W-.5; y=(.5-la/math.pi)*H-.5; y=min(max(y,0.),H-1.001); x0=math.floor(x); y0=int(y); fx=x-x0; fy=y-y0; a=int(x0)%W; b=(a+1)%W; y1=min(y0+1,H-1); o=[0.,0.,0.]
    for c in range(3): o[c]=(T[y0,a,c]*(1-fx)+T[y0,b,c]*fx)*(1-fy)+(T[y1,a,c]*(1-fx)+T[y1,b,c]*fx)*fy
    return o[0],o[1],o[2]
@nb.njit(cache=True)
def h2(x,y):
    n=(int(x)*374761393+int(y)*668265263)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffff)/65535.
@nb.njit(cache=True)
def vn(x,y):
    a=math.floor(x);b=math.floor(y);u=x-a;v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v); return (h2(a,b)*(1-u)+h2(a+1,b)*u)*(1-v)+(h2(a,b+1)*(1-u)+h2(a+1,b+1)*u)*v
@nb.njit(parallel=True,cache=True,fastmath=True)
def draw(W,H,pos,f,r,u,T0,T1,T2_,T3,PT,d,t,sun,sh):
    o=np.zeros((H,W,3),np.float32); pa=2*.26/H*1.0; pa=2*math.tan(.26)/H; cc=(pos*pos).sum()-6371e3**2; D0=math.sqrt((pos*pos).sum()); hz=math.sqrt(max(cc,0.))
    for j in nb.prange(H):
        for i in range(W):
            a=(i+.5-W/2)*pa; b=-(j+.5-H/2+sh*H)*pa; vx=f[0]+a*r[0]+b*u[0];vy=f[1]+a*r[1]+b*u[1];vz=f[2]+a*r[2]+b*u[2]; n=1/math.sqrt(vx*vx+vy*vy+vz*vz);vx*=n;vy*=n;vz*=n
            B=pos[0]*vx+pos[1]*vy+pos[2]*vz; q=B*B-cc; near=math.sqrt(max(D0*D0-B*B,0.)) if B<0 else 1e9
            if q>0 and B<0:
                s=-B-math.sqrt(q); x=(pos[0]+s*vx)/6371e3;y=(pos[1]+s*vy)/6371e3;z=(pos[2]+s*vz)/6371e3; la=math.asin(min(1.,max(-1.,z)));lo=math.atan2(y,x); mu=-(x*vx+y*vy+z*vz)
                px=s*pa/max(mu,.25)/2780.   # texture cells under one pixel
                l=max(0.,min(3.,math.log2(max(px,1e-6)))); k=int(l); w=l-k
                T=T0 if k==0 else T1 if k==1 else T2_ if k==2 else T3; c0,c1,c2=samp(T,la,lo)
                if w>.02 and k<3:
                    T=T1 if k==0 else T2_ if k==1 else T3; e0,e1,e2=samp(T,la,lo); c0+=(e0-c0)*w;c1+=(e1-c1)*w;c2+=(e2-c2)*w
                if px<1.2:
                    gx=(math.degrees(lo)+77.8)/.0014; gy=(38.9-math.degrees(la))/.0014; m=min(min(gx,4000-gx),min(gy,2800-gy))/260
                    if m>0:
                        m=min(m,1.)*min(1.,(1.2-px)*3); gx=min(max(gx,0.),3998.);gy=min(max(gy,0.),2798.); xa=int(gx);ya=int(gy);ux=gx-xa;uy=gy-ya
                        e0=(PT[ya,xa,0]*(1-ux)+PT[ya,xa+1,0]*ux)*(1-uy)+(PT[ya+1,xa,0]*(1-ux)+PT[ya+1,xa+1,0]*ux)*uy
                        e1=(PT[ya,xa,1]*(1-ux)+PT[ya,xa+1,1]*ux)*(1-uy)+(PT[ya+1,xa,1]*(1-ux)+PT[ya+1,xa+1,1]*ux)*uy
                        e2=(PT[ya,xa,2]*(1-ux)+PT[ya,xa+1,2]*ux)*(1-uy)+(PT[ya+1,xa,2]*(1-ux)+PT[ya+1,xa+1,2]*ux)*uy
                        c0+=(e0-c0)*m;c1+=(e1-c1)*m;c2+=(e2-c2)*m
                if d<6e4:   # waves, and swell far below
                    gx=lo*6371e3*.8;gy=la*6371e3; lq=math.log2(max(s*pa*3,2.)); k0=math.floor(lq); fq=lq-k0; w=0.;am=.5
                    for e in range(1,7): q0=2.**(k0+e); w+=am*((1-fq) if e==1 else fq if e==6 else 1.)*(vn(gx/q0+t*.6+(k0+e)*17,gy/q0/1.7+(k0+e)*9)-.5); am*=.86
                    w*=min(1.,(6e4-d)/4e4) if c2>c0 else 0.; c0*=1+.35*w;c1*=1+.40*w;c2*=1+.42*w
                if d<6e5 and c2<=c0*1.02:    # woods, fields and streets between the satellite's own pixels
                    gx=lo*6371e3*.8;gy=la*6371e3; lq=math.log2(max(s*pa*2.2,3.)); k0=math.floor(lq); fq=lq-k0; w=0.;am=.5
                    for e in range(1,8): q0=2.**(k0+e); w+=am*((1-fq) if e==1 else fq if e==7 else 1.)*(vn(gx/q0+(k0+e)*31,gy/q0+(k0+e)*13)-.5); am*=.9
                    w*=min(1.,(6e5-d)/3e5)*.85; c0*=1+w;c1*=1+w;c2*=1+w*1.1
                li=x*sun[0]+y*sun[1]+z*sun[2]; li=.62+.50*max(0.,li); rim=(1-mu)**3.2
                hx=sun[0]-vx;hy=sun[1]-vy;hzz=sun[2]-vz; nn=1/math.sqrt(hx*hx+hy*hy+hzz*hzz); sp=max(0.,(x*hx+y*hy+z*hzz)*nn)**60*.10*(1 if c2>c0*1.3 else 0)
                hzf=1-math.exp(-s/2.6e5*max(0.,1-d/1.5e6)) if d<1.5e6 else 0.; hzf*=.55
                c0=c0/255;c1=c1/255;c2=c2/255; c0=c0*li*(1-.25*rim)+.20*rim+sp;c1=c1*li*(1-.1*rim)+.45*rim+sp;c2=c2*li+.95*rim*.9+sp
                c0+=(.30-c0)*hzf;c1+=(.52-c1)*hzf;c2+=(.78-c2)*hzf
            else:
                h=(near-6371e3); g=math.exp(-h/1.05e5) if h>0 else 1.; c0=.16*g;c1=.42*g;c2=.95*g
                if h>2e5 and d>3e6:
                    X=math.atan2(vy,vx)*620;Y=math.asin(vz)*620; xa=math.floor(X);ya=math.floor(Y); hh=h2(xa+9000,ya+5000)
                    if hh>.988:
                        cx=xa+.3+.4*h2(xa+1,ya+77);cy=ya+.3+.4*h2(xa+55,ya+3); q=(X-cx)**2+(Y-cy)**2; w=math.exp(-q*38)*(hh-.988)*55; c0+=w*.9;c1+=w*.95;c2+=w
            o[j,i,0]=c0;o[j,i,1]=c1;o[j,i,2]=c2
    return o
@nb.njit(cache=True,fastmath=True)
def seg(A,x0,y0,x1,y1,w,c0,c1,c2,a):
    H,W,_=A.shape; r=w+1
    i0=max(0,int(min(x0,x1)-r));i1=min(W-1,int(max(x0,x1)+r)+1);j0=max(0,int(min(y0,y1)-r));j1=min(H-1,int(max(y0,y1)+r)+1); dx=x1-x0;dy=y1-y0;q=dx*dx+dy*dy+1e-9
    for j in range(j0,j1+1):
        for i in range(i0,i1+1):
            u=((i+.5-x0)*dx+(j+.5-y0)*dy)/q; u=min(1.,max(0.,u)); e=math.hypot(i+.5-x0-u*dx,j+.5-y0-u*dy); k=min(1.,max(0.,w*.5+.5-e))*a
            if k>A[j,i,3] or (k>0 and k*c2>A[j,i,2]*A[j,i,3]): A[j,i,0]=c0;A[j,i,1]=c1;A[j,i,2]=c2;A[j,i,3]=max(k,A[j,i,3])
@nb.njit(cache=True)
def lines(A,P,PF,PS,n,head,t,pos,f,r,u,W,H,wd,sh,lift):
    pa=2*math.tan(.26)/H; ok=False; X=0.;Y=0.; R2=6371e3*(1+lift); ch=6371e3**2
    for i in range(n+1):
        px=P[i] if i<n else head; gx=px[0]*R2-pos[0];gy=px[1]*R2-pos[1];gz=px[2]*R2-pos[2]; z=gx*f[0]+gy*f[1]+gz*f[2]
        vis=z>0 and -(gx*px[0]+gy*px[1]+gz*px[2])>0
        if vis:
            x=W/2+(gx*r[0]+gy*r[1]+gz*r[2])/z/pa; y=H/2-sh*H-(gx*u[0]+gy*u[1]+gz*u[2])/z/pa; vis=-400<x<W+400 and -400<y<H+400
            if vis and ok:
                st=PS[min(i,n-1)]; g=math.exp(-(t-PF[i])/.16) if i<n else 1.; mu=-(gx*px[0]+gy*px[1]+gz*px[2])/math.sqrt(gx*gx+gy*gy+gz*gz); a=min(1.,mu*5)
                if st==2: a*=max(.28*0,g)
                if st==1: a*=max(.0,g)
                if a>.02: seg(A,X,Y,x,y,wd*(1+.9*g),1.,.74+.26*g,.34+.66*g,a*(.86+.14*g))
            X=x;Y=y
        ok=vis
def proj(p,c,W=1080,H=1920):
    pos,f,r,u,d=c[:5]; sh=c[5]; g=p*R*(1+LF(d))-pos; z=g@f; pa=2*math.tan(.26)/H; return W/2+(g@r)/z/pa,H/2-sh*H-(g@u)/z/pa,-(g@p)/np.linalg.norm(g)
def head(t): return at(dist(min(t,TE)))
def frame(t,W,H):
    c=cam(t); pos,f,r,u,d,sh=c; lc=unit(pos); e=unit(np.cross([0,0,1.],lc)); sun=unit(lc+.55*np.cross(lc,e)-.55*e)
    o=draw(W,H,pos,f,r,u,*TX,PT,d,t,sun,sh); m=dist(min(t,TE)); n=int(np.searchsorted(PK,m,'right')); h=at(m); k=W/1080; A=np.zeros((H,W,4),np.float32)
    lines(A,PP,PF,PS,n,h,t,pos,f,r,u,W,H,(2.1+2.4*(1-S(8,13,t)))*k,sh,LF(d)); a=A[...,3:]; o=o*(1-a)+A[...,:3]*a*1.05
    x,y,mu=proj(h,c,W,H); al=S(0,.15,mu)*(1-S(TE+.1,TE+.7,t))
    if al>0 and -50<x<W+50 and -50<y<H+50:    # the light: one bright point
        rr=int(46*k); x0,x1,y0,y1=max(0,int(x)-rr),min(W,int(x)+rr),max(0,int(y)-rr),min(H,int(y)+rr)
        if x1>x0 and y1>y0:
            q=np.hypot(*np.meshgrid(np.arange(x0,x1)+.5-x,np.arange(y0,y1)+.5-y))/k; g=(np.clip(8.2-q,0,1)+.55*np.exp(-(q/15)**2))*al; o[y0:y1,x0:x1]+=g[...,None]*NP([1.,.93,.78])
    return o
def tone(o): o=np.clip(o,0,None); o=np.where(o<.7,o,.7+.3*(1-np.exp(-(o-.7)/.3))); return (o*255+.5).clip(0,255).astype(np.uint8)
if __name__=='__main__':
    ts=[float(a) for a in sys.argv[1].split(',')]; c=int(sys.argv[2]); w=int(sys.argv[3]); ss=2; I=[]
    for t in ts: q=time.time(); I.append(cv2.resize(tone(frame(t,w*ss,w*ss*16//9)),(w,w*16//9),interpolation=cv2.INTER_AREA)); print(t,round(time.time()-q,2),[round(v,1) for v in (np.degrees(0),alt(t)/1e3)],end='; ')
    while len(I)%c: I.append(I[0]*0)
    cv2.imwrite(D+'/st.jpg',np.vstack([np.hstack(I[i:i+c]) for i in range(0,len(I),c)])[...,::-1],[1,90])
