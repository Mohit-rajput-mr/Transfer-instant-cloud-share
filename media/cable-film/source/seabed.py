# the first seconds: a real-size internet cable on the sea floor, opened so that the light inside can be seen. units: centimetres; the cable runs along +x
import numpy as np,numba as nb,math,cv2,sys,time
from ramp import dist
S=lambda a,b,t:(lambda q:q*q*(3-2*q))(min(1,max(0,(t-a)/(b-a))))
RC=1.9     # outer radius
LAY=[1.9,1.42,1.02,.80,.52,.30]   # jacket, steel wires, white plastic, copper tube, steel strand, gel tube with the fibres
def lx(t): return dist(t)*100
def opened(t): return S(.55,1.45,t)
def cut(t):    # half-lengths of the opened window of each layer
    o=opened(t); return np.array([5.9,4.9,3.9,3.0,2.1])*o
CX=10.   # the window sits here on the cable
@nb.njit(cache=True,inline='always')
def h2(x,y):
    n=(int(x)*374761393+int(y)*668265263)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffff)/65535.
@nb.njit(cache=True)
def vn(x,y):
    a=math.floor(x);b=math.floor(y);u=x-a;v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v); return (h2(a,b)*(1-u)+h2(a+1,b)*u)*(1-v)+(h2(a,b+1)*(1-u)+h2(a+1,b+1)*u)*v
@nb.njit(cache=True)
def cyz(x): # the cable's own gentle bends, and where the sand covers it
    q=x-10.; return 5.5*math.sin(q/95.)*min(1.,abs(q)/70)+1.2*math.sin(q/31.+.6)*min(1.,abs(q)/50), 1.62+.35*math.sin(q/37.)*min(1.,abs(q)/40)
@nb.njit(cache=True)
def sand(x,y,l):
    cy,cz=cyz(x); d=y-cy; w=vn(x*.021,y*.03)*5+vn(x*.05+9,y*.06)*2.2
    r=.55*math.sin((y*.42+x*.17)+w)+.20*math.sin((y*.9-x*.1)+w*1.7); h=r*(.55+.6*vn(x*.01,y*.012))+3.*(vn(x*.011+40,y*.013+7)-.5)*min(1.,abs(d)/22)+14*(vn(x*.0035+3,y*.0035+5)-.5)*min(1.,abs(d)/160)
    h=h*min(1.,.25+abs(d)/7)+1.15*math.exp(-((abs(d)-3.4)/1.8)**2)*(.35+.9*vn(x*.09,y*.2)) # sand drifted against the cable
    h+=1.9*max(0.,min(1.,(abs(x-10.)-26)/40))*(vn(x*.03+70,2.)-.25)*math.exp(-(d/5.)**2)*1.5
    if l>0: h+=.10*(vn(x*2.3,y*2.3)-.5)+.05*(vn(x*6.1,y*6.1)-.5)
    return h
@nb.njit(cache=True)
def cab(x,y,z,C):   # distance, which layer (1..6)
    cy,cz=cyz(x); dy=y-cy; dz=z-cz; r=math.sqrt(dy*dy+dz*dz); a=math.atan2(dz,dy); q=abs(x-10.); d=1e9; m=0
    R=(1.9,1.42,1.02,.80,.52,.30)
    for k in range(6):
        rr=R[k]
        if k==1: n=22; rr=rr-.07+.07*math.sqrt(abs(math.cos((a*n+x*n*.20)*.5)))*1.0
        elif k==4: n=12; rr=rr-.05+.05*math.sqrt(abs(math.cos((a*n-x*n*.55)*.5)))
        elif k==0 and r>1.5: rr+=.022*math.sin(a*26+x*9.)*.6+.03*(vn(x*1.5,a*3)-.5)
        e=r-rr
        if k<5: 
            h=C[k]; e=max(e,h-q) if h>0 else e
        if k==5: e=r-.30
        if e<d: d=e;m=k+1
    return d*.8,m
@nb.njit(cache=True)
def rocks(x,y,z):
    d=1e9
    for i in range(-1,2):
        for j in range(-1,2):
            a=math.floor(x/23.)+i;b=math.floor(y/23.)+j; h=h2(a+500,b+900)
            if h<.45: continue
            cx=(a+.2+.6*h2(a,b+31))*23;cy=(b+.2+.6*h2(a+77,b))*23; w,_=cyz(cx)
            if abs(cy-w)<6.5 or (abs(cx-10.)<46 and abs(cy-w)<26): continue
            r=.5+2.6*(h-.45)**2*6; dx=(x-cx)/(1+.5*h2(a+3,b));dy=(y-cy); dz=(z-sand(cx,cy,0)+r*.25)*1.5; e=(math.sqrt(dx*dx+dy*dy+dz*dz)-r*(.85+.3*vn(x*.9+a,y*.9+z)))*.6
            if e<d: d=e
    return d
@nb.njit(cache=True)
def mp(x,y,z,C,f):
    h=sand(x,y,f); d=(z-h)*.75; m=0
    c,k=cab(x,y,z,C) if z<6 else (z-4.,1)
    if c<d: d=c;m=k
    if z<12 and d<9: 
        r=rocks(x,y,z)
        if r<d: d=r;m=9
    elif z<12: d-=6.
    return d,m
@nb.njit(cache=True)
def caust(x,y,t):
    a=0.
    for k in range(3):
        u=x*.016*(1+.6*k)+t*.35*(1-.5*k)+k*5; v=y*.016*(1+.6*k)-t*.22+k*11; q=vn(u+1.4*vn(v*1.3,u*.7+t*.3),v+1.4*vn(u*1.2+4,v-t*.25)); a+=max(0.,1-abs(q-.5)*6.5)**2*(1 if k==0 else .6)
    return a
@nb.njit(parallel=True,cache=True,fastmath=True)
def draw(W,H,pos,f,r,u,C,L,t,tail,fov):
    o=np.zeros((H,W,3),np.float32); pa=2*math.tan(fov)/H; s0=(-.32,.38,.868); B0,B1,B2=.03,.25,.43
    for j in nb.prange(H):
        for i in range(W):
            a=(i+.5-W/2)*pa; b=-(j+.5-H/2+.02*H)*pa; vx=f[0]+a*r[0]+b*u[0];vy=f[1]+a*r[1]+b*u[1];vz=f[2]+a*r[2]+b*u[2]; n=1/math.sqrt(vx*vx+vy*vy+vz*vz);vx*=n;vy*=n;vz*=n
            s=2.;hit=-1; far=4200.
            if pos[2]>16 and vz<-1e-3: s=max(s,(pos[2]-15.)/-vz)
            if not(pos[2]>16 and vz>=-1e-3):
                for k in range(190):
                    x=pos[0]+s*vx;y=pos[1]+s*vy;z=pos[2]+s*vz; d,m=mp(x,y,z,C,0)
                    if d<.0011*s*1. +.002: hit=m;break
                    s+=d
                    if s>far or (z>16 and vz>0): break
                if hit<0 and vz<0 and s<far: hit=0
            up=max(0.,vz); w0=B0*(1+1.1*up)+.10*up;w1=B1*(1+.5*up)+.10*up;w2=B2*(1+.3*up)+.08*up
            if hit>=0:
                x=pos[0]+s*vx;y=pos[1]+s*vy;z=pos[2]+s*vz; e=.0012*s+.004; fl=1 if s<160 else 0
                d0=mp(x,y,z,C,fl)[0]; nx=mp(x+e,y,z,C,fl)[0]-d0;ny=mp(x,y+e,z,C,fl)[0]-d0;nz=mp(x,y,z+e,C,fl)[0]-d0; n=1/(math.sqrt(nx*nx+ny*ny+nz*nz)+1e-9);nx*=n;ny*=n;nz*=n
                sh=1.;q=.15
                for k in range(26):
                    d=mp(x+nx*.03+s0[0]*q,y+ny*.03+s0[1]*q,z+nz*.03+s0[2]*q,C,0)[0]; sh=min(sh,9*d/q)
                    if sh<.02 or q>22: break
                    q+=max(.06,d)
                sh=max(0.,sh); ao=1.
                for k in range(1,5): q=.28*k*k*.6; ao-=max(0.,q-mp(x+nx*q,y+ny*q,z+nz*q,C,0)[0])*.30/k
                ao=max(.12,ao); df=max(0.,nx*s0[0]+ny*s0[1]+nz*s0[2]); ca=caust(x*3.2,y*3.2,t)*.75*math.exp(-s/260.)+caust(x,y,t)*(1-.7*math.exp(-s/260.)); sp=0.;pw=30.; em=0.
                cy,cz=cyz(x); an=math.atan2(z-cz,y-cy)
                if hit==0:
                    g=vn(x*3.1,y*3.1)*.5+vn(x*9,y*9)*.5; w=vn(x*.05,y*.05); c0,c1,c2=.43+.20*g+.08*w,.37+.18*g+.07*w,.27+.15*g+.05*w
                    if s<90:     # bits of shell and dark grains, each its own size
                        xa=math.floor(x*2.2);ya=math.floor(y*2.2); q=h2(xa+11,ya+5)
                        if q>.90: e=math.hypot(x*2.2-xa-.5-.3*(h2(xa,ya)-.5),y*2.2-ya-.5)/(.05+.10*h2(xa+3,ya)**2); w=max(0.,min(1.,(1-e)*3)); k9=.55 if q<.97 else 1.35; c0*=1+(k9-1)*w;c1*=1+(k9-1)*w;c2*=1+(k9*1.05-1)*w
                elif hit==9: g=.5*vn(x*1.2,y*1.2+z*2)+.3*vn(x*5,y*5+z*4)+.2*vn(x*13,y*13+z*9); c0,c1,c2=.26+.2*g,.27+.19*g,.24+.14*g; w=max(0.,vn(x*.8+9,y*.8)-.55)*2; c0+=.28*w;c1+=.10*w;c2+=.14*w
                elif hit==1:
                    g=vn(x*.7,an*1.3)*.6+vn(x*3.,an*6)*.4; c0,c1,c2=.05+.05*g,.05+.05*g,.055+.05*g; ss=max(0.,nz-.35)*max(0.,vn(x*.5+3,an*2)-.38)*1.9; c0+=.5*ss;c1+=.44*ss;c2+=.33*ss; sp=.35;pw=24.
                    if abs(abs(x-10.)-C[0])<.05: c0=c1=c2=.03
                elif hit==2: c0,c1,c2=.46,.49,.53;sp=1.5;pw=42.
                elif hit==3: c0,c1,c2=.90,.90,.86;sp=.5;pw=50.
                elif hit==4: c0,c1,c2=.86,.42,.20;sp=1.5;pw=36.
                elif hit==5: c0,c1,c2=.58,.60,.64;sp=1.6;pw=46.
                else:  # clear tube: thin coloured glass fibres in gel
                    q=(an*5/math.pi+x*.12)%1.; kf=int(math.floor(an*5/math.pi+x*.12))%5; g=max(0.,1-abs(q-.5)*3.4); g=math.sqrt(g)
                    F=((.25,.55,1.),(1.,.62,.2),(.35,.95,.5),(1.,.95,.9),(.85,.45,.95)); c0=.16+.62*g*F[kf][0];c1=.24+.62*g*F[kf][1];c2=.30+.62*g*F[kf][2]; sp=1.4;pw=90.
                    q=x-L; em=math.exp(-abs(q)/.16)*4. + (math.exp(q/tail)*1.15 if q<0 else 0.); em*=.45+.9*g
                lt=df*sh*(.62+.95*ca); am=(.26+.26*nz)*ao
                hx=s0[0]-vx;hy=s0[1]-vy;hz=s0[2]-vz;n=1/math.sqrt(hx*hx+hy*hy+hz*hz); q=max(0.,(nx*hx+ny*hy+nz*hz)*n)**pw*sp*sh*(.7+.5*ca)
                fr=(1-max(0.,-(nx*vx+ny*vy+nz*vz)))**4*.25*(1 if hit else .3)
                c0=c0*(lt*1.06+am*.50)+q*.95+fr*B0;c1=c1*(lt*1.10+am*.92)+q+fr*B1;c2=c2*(lt*1.04+am*1.22)+q+fr*B2
                # light of the pulse on what is around it
                if abs(x-10.)<12 and hit!=6:
                    op=1. if abs(L-10.)<C[4] else 0.
                    q=(x-L)**2+(y-cy)**2+(z-cz)**2; q=op*.9/(1+q*1.4); c0+=q*.9*(.2+c0);c1+=q*.85*(.2+c1);c2+=q*.7*(.2+c2)
                c0+=em;c1+=em*.90;c2+=em*.70
                k0=math.exp(-s/340.);k1=math.exp(-s/900.);k2=math.exp(-s/1000.); c0=c0*k0+w0*(1-k0);c1=c1*k1+w1*(1-k1);c2=c2*k2+w2*(1-k2)
            else: c0=w0;c1=w1;c2=w2
            o[j,i,0]=c0;o[j,i,1]=c1;o[j,i,2]=c2
    return o
unit=lambda v:v/np.linalg.norm(v)
def cam(t):
    # one move: close to the cable, along with the light, then up and up through the water
    from scipy.interpolate import PchipInterpolator as Q
    L=lx(t); X=11.+(min(L,30.)-10)*.16 if t<3.3 else 10+1.*(1-S(3.3,5.2,t))+(L-10)*.16*(1-S(3.3,5.2,t))+(L-10)*1.0*S(3.3,5.2,t)
    d=10**float(Q([0,1.2,3.1,4.2,5.2,6.2,7.],[1.62,1.32,1.29,1.80,2.55,3.05,3.5])(t)); el=math.radians(float(Q([0,1.5,3.3,4.6,5.6,7],[19,24,26,38,58,72])(t))); az=math.radians(float(Q([0,1.5,3.3,4.6,5.6,7],[-130,-120,-108,-122,-150,-172])(t)))
    cy,cz=cyz(X); T=np.array([X,cy,1.6]); v=np.array([math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el)]); pos=T+d*v; f=-v; r=unit(np.cross(f,[0,0,1.])); u=np.cross(r,f); a=-.30*(1-S(3.2,5.4,t))*(.55+.45*S(0,1.4,t)); return pos,f,r*math.cos(a)+u*math.sin(a),u*math.cos(a)-r*math.sin(a)
FOV=.29
def frame(t,W,H):
    pos,f,r,u=cam(t); L=lx(t); o=draw(W,H,pos,f,r,u,cut(t),L,t,1.3,FOV); k=W/1080; pa=2*math.tan(FOV)/H
    # bits drifting in the water
    rg=np.random.default_rng(5); P=rg.random((240,3)); R_=pos+f*60
    for p,z in zip(P,rg.random(240)):
        q=(p*160+np.array([t*2.2,t*1.1,-t*.8])-pos)%160-80+pos-pos; g=q; zz=g@f
        if zz<8: continue
        x=W/2+(g@r)/zz/pa;y=H/2-.02*H-(g@u)/zz/pa; s=(.05/zz/pa)*(.5+z)+.6*k; bl=max(s,abs(zz-26)*.07*k)
        if not(0<x<W and 0<y<H) or g[2]+pos[2]<1: continue
        a=min(.5,.55*(s/bl)**2)*math.exp(-zz/90); rr=int(bl*2)+1; x0,x1,y0,y1=max(0,int(x)-rr),min(W,int(x)+rr+1),max(0,int(y)-rr),min(H,int(y)+rr+1); e=np.hypot(*np.meshgrid(np.arange(x0,x1)+.5-x,np.arange(y0,y1)+.5-y)); o[y0:y1,x0:x1]+=(np.clip(bl-e+.5,0,1)*a)[...,None]*np.array([.75,.95,1.])
    # the light itself
    if True:
        cy,cz=cyz(L); g=np.array([L,cy,cz+.0])-pos; zz=g@f; x=W/2+(g@r)/zz/pa;y=H/2-.02*H-(g@u)/zz/pa; vis=max(.75,S(3.3,4.1,t))
        if vis>0 and -99<x<W+99 and -99<y<H+99:
            rr=int(90*k); x0,x1,y0,y1=max(0,int(x)-rr),min(W,int(x)+rr),max(0,int(y)-rr),min(H,int(y)+rr)
            if x1>x0 and y1>y0: q=np.hypot(*np.meshgrid(np.arange(x0,x1)+.5-x,np.arange(y0,y1)+.5-y))/k; o[y0:y1,x0:x1]+=((np.clip(8-q,0,1)*1.2+.5*np.exp(-(q/19)**2))*vis)[...,None]*np.array([1.,.94,.80])
    return o
def tone(o): o=np.clip(o*1.16,0,None); o=np.where(o<.7,o,.7+.3*(1-np.exp(-(o-.7)/.3))); return (o*255+.5).clip(0,255).astype(np.uint8)
if __name__=='__main__':
    ts=[float(a) for a in sys.argv[1].split(',')]; c=int(sys.argv[2]); w=int(sys.argv[3]); ss=1.5; I=[]
    for t in ts: q=time.time(); W=int(w*ss)//2*2; I.append(cv2.resize(tone(frame(t,W,W*16//9)),(w,w*16//9),interpolation=cv2.INTER_AREA)); print(t,round(time.time()-q,2),round(lx(t),1),end='; ')
    while len(I)%c: I.append(I[0]*0)
    cv2.imwrite('st3.jpg',np.vstack([np.hstack(I[i:i+c]) for i in range(0,len(I),c)])[...,::-1],[1,90])
