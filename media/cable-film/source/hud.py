# the finished picture: sea floor → water → Earth, and everything written on it
import numpy as np,json,os,math,sys,cv2
from PIL import Image,ImageDraw,ImageFont
import seabed,earth
from earth import S,NP,cam,proj,head,PP,PK,PS
from ramp import *
D=os.path.dirname(os.path.abspath(__file__)); J=json.load(open(D+'/tour.json')); LINES=json.load(open(D+'/lines.json'))['lines']; GAZ=json.load(open(D+'/gaz.json'))
DUR=json.load(open(D+'/lines.json'))['duration']
# cable newly covered (each cable counted once) against the way travelled
_n=J['N']; _e=[x[0] for x in _n[1:]]+[J['total']]; CK=NP([0]+[x for x in _e]); CV=np.cumsum([0]+[(b-a[0]) if a[4]==0 else 0 for a,b in zip(_n,_e)])
LAST={}; OWN={}
for a,b in zip(_n,_e):
    if a[4]==0: nm=J['seg'][a[1]][0]; LAST[nm]=b; OWN[nm]=OWN.get(nm,0)+b-a[0]
SYS=sorted((film(b*1000),nm,OWN[nm]) for nm,b in LAST.items()); NS=len(SYS)
TK=[]; 
for f,nm,o in SYS:
    if f>14 and f<TE-.15 and o>600 and (not TK or f-TK[-1][0]>.16): TK.append((f,{'Mic-1/Thai Domestic':'Thai Domestic','OTE Ionian OTEGLOBE Kokkini-Bari':'Kokkini-Bari','TPC Alaska NorthStar':'NorthStar Alaska','Havfrue/AEC-2':'Havfrue','Tata TGN-Gulf':'TGN Gulf','MENA/GBI Sea':'MENA','TDM Penghu':'Penghu','DARE1 Aus/DJSC':'Darwin-Jakarta','Sardinia-Sicily festoon':'Sardinia-Sicily'}.get(nm,nm),o))
_f={}
def font(sz,w=800,wd=100):
    k=(sz,w,wd)
    if k not in _f:
        f=ImageFont.truetype(D+'/archivo.ttf',sz); ax=f.get_variation_axes(); f.set_variation_by_axes([w if b'eight' in bytes(a['name']) else wd for a in ax]); _f[k]=f
    return _f[k]
def text(d,x,y,s,f,fill,al=1.,anchor='la',track=0):
    a=int(255*max(0,min(1,al))); 
    if a<4: return
    if track:
        w=sum(f.getlength(c)+track for c in s)-track; x0=x-(w/2 if anchor[0]=='m' else w if anchor[0]=='r' else 0)
        for c in s: d.text((x0,y),c,font=f,fill=fill+(a,),anchor='l'+anchor[1]); x0+=f.getlength(c)+track
        return
    d.text((x,y),s,font=f,fill=fill+(a,),anchor=anchor)
def digits(d,x,y,s,f,fill,al):
    w0=max(f.getlength(c) for c in '0123456789'); W=[w0 if c.isdigit() else f.getlength(c) for c in s]; x-=sum(W)/2; a=int(255*al)
    for c,w in zip(s,W): d.text((x+w/2,y),c,font=f,fill=fill+(a,),anchor='ms'); x+=w
WH,GO,CO=(255,255,255),(255,205,120),(165,215,255)
def words(l):
    w=l['text'].split(); g=[]; cur=[]
    for q in w:
        cur.append(q)
        if len(cur)==3 or q[-1] in '.,?:': g.append(' '.join(cur)); cur=[]
    if cur: g.append(' '.join(cur))
    n=[len(q)+(5 if q[-1] in '.,?:' else 0) for q in g]; T=sum(n); a=l['at']; o=[]
    for q,m in zip(g,n): o.append((a,a+l['dur']*m/T,q)); a+=l['dur']*m/T
    return o
CAP=[x for l in LINES for x in words(l)]; L4=next(l['at'] for l in LINES if l['key']=='l4')
def fmt(T): return f'{T:.11f}' if T<2e-9 else f'{T:.9f}' if T<1e-6 else f'{T:.7f}' if T<1e-4 else f'{T:.5f}' if T<.01 else f'{T:.3f}' if T<.2 else f'{T:.2f}'
def pin(d,t,x,y,s,sub,al,up=70):
    if up<0 and al>.02: text(d,x,y-up,s,font(36,800,100),WH,al,'ms'); text(d,x,y-up+36,sub,font(27,600,100),GO,al,'ms'); return
    if al<.02 or not(-80<x<1160 and 420<y<1500): return
    w=max(font(36,800,100).getlength(s),font(27,600,100).getlength(sub) if sub else 0)/2; x2=min(max(x,w+50),1030-w); d.line((x,y-14,x2,y-up+6),fill=WH+(int(200*al),),width=3); text(d,x2+2,y-up-(34 if sub else 0)+2,s,font(36,800,100),(0,0,0),al*.6,'ms'); text(d,x2,y-up-(34 if sub else 0),s,font(36,800,100),WH,al,'ms'); 
    if sub: text(d,x2,y-up,sub,font(27,600,100),GO,al,'ms')
def hud(im,t):
    H,W=im.shape[:2]; L=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(L); m=dist(min(t,TE)); T=m/V; a=S(.1,.5,t)
    yy=np.clip(1-np.arange(520)/520,0,1)**.9*.72*a; im=im.astype(np.float32); im[:520]*=(1-yy)[:,None,None]; yb=np.clip((np.arange(H)-1290)/300,0,1)*.45*a*(1-S(0,1,abs(t-8.5)-99)); im*=(1-yb)[:,None,None]
    slow=V/speed(min(t,T2)); live=S(T2-.05,T2+.25,t)
    if t<T2: s=f'SLOWED DOWN {int(float(f"{slow:.2g}")):,}×' if slow>10 else f'SLOWED DOWN {slow:.1f}×'; text(d,540,150,s,font(30,700,112),CO,a*(1-S(T2-.25,T2-.08,t)),'ma',2)
    if live>0: text(d,540,150,'REAL SPEED OF LIGHT IN GLASS' if t<TE else 'EVERY CABLE ON THIS MAP',font(30,800,112),GO,a*live,'ma',2)
    pop=1+.10*math.exp(-max(0,t-T2)*5)*(t>=T2)+.10*math.exp(-max(0,t-TE)*5)*(t>=TE); digits(d,540,312,fmt(T),font(int((128-20*(1-S(3.9,4.3,t)))*pop),800,100),WH if t<TE else GO,a); text(d,540,334,'seconds',font(34,600,105),GO,a,'ma')
    km=m/1000; mi=float(np.interp(km,CK,CV))/1.609344; text(d,540,384,(f'{mi*5280*12:.0f} inches' if mi*5280<3 else f'{mi*5280:,.0f} feet' if mi<1 else f'{mi:,.1f} miles' if mi<10 else f'{mi:,.0f} miles')+' of cable',font(34,600,100),WH,a*.92,'ma')
    b=S(14,14.6,t); n=sum(f<=t for f,_,_ in SYS) if t<TE else NS
    if b>0:
        x0,x1=190,890; d.rounded_rectangle((x0,446,x1,452),3,fill=(255,255,255,int(50*b))); d.rounded_rectangle((x0,446,x0+(x1-x0)*n/NS,452),3,fill=GO+(int(255*b),)); text(d,540,468,f'{n} of {NS} cable systems',font(28,600,105),WH,b*.85,'ma')
    # what is inside
    if t<3.6:
        pos,f,r,u=seabed.cam(t); pa=2*math.tan(seabed.FOV)/H
        for i,(s,x,z) in enumerate((('GLASS FIBERS',11.3,.28),('COPPER',5.9 if 0 else 14.2,.75),('STEEL',17.,1.38))):
            g=np.array([x,seabed.cyz(x)[0],seabed.cyz(x)[1]+z])-pos; k=g@f; px,py=W/2+(g@r)/k/pa,H/2-.02*H-(g@u)/k/pa; pin(d,t,px,py+12,s,'',S(1.35+i*.16,1.6+i*.16,t)*(1-S(3.0,3.3,t)),92+i*58)
    # first crossing
    if 6.6<t<16:
        c=cam(t); 
        for nm,tx,sub,t0,t1 in (('Virginia Beach','Virginia Beach','USA',7.3,11.5),('Sopelana','Bilbao','Spain',12.1,15.2)):
            p=earth.ll(*GAZ[nm][:2]); x,y,mu=proj(p,c)
            if mu>.05: pin(d,t,x,y,tx,sub,S(t0,t0+.4,t)*(1-S(t1-.4,t1,t)),-64 if sub=='USA' else 70)
    # cables just finished
    q=[x for x in TK if x[0]<=t]
    al=S(14.2,14.7,t)*(1-S(TE+.1,TE+.5,t))
    if q and al>0:
        k=S(0,.14,t-q[-1][0])
        for j,(f0,nm,o) in enumerate(q[-4:][::-1]):
            y=1700+(j-1+k)*48; e=al*(k if j==0 else 1)*max(0,1-max(0,(j-1+k))*.28); text(d,130,y,nm,font(34,750,100),WH,e,'ls'); text(d,950,y,(f'{o/204000:.3f} s' if o>204 else f'{o/204000:.4f} s'),font(34,700,100),GO,e,'rs')
    k=S(L4+.3,L4+.8,t)
    if k>0: text(d,540,1790,f'{NS} cable systems from public lists. Sea routes are calculated.',font(25,500,100),WH,k*.7,'ms'); 
    for a0,b0,s in CAP:
        if a0<=t<b0+.02:
            f=font(64,800,102); z=S(a0-.01,a0+.09,t); d.text((540,1503),s,font=f,fill=(0,0,0,int(190*z)),anchor='ms',stroke_width=7,stroke_fill=(0,0,0,int(120*z))); d.text((540,1500),s,font=f,fill=WH+(int(255*z),),anchor='ms'); break
    l=np.asarray(L).astype(np.float32); al=l[...,3:]/255; return np.clip(im*(1-al)+l[...,:3]*al+.5,0,255).astype(np.uint8)
def full(t,ss=1.5):
    W=int(1080*ss)//2*2; H=W*16//9; X0,X1=6.0,6.9; s1=min(ss,1.25); W1=int(1080*s1)//2*2; A=B=None; z=lambda q:cv2.resize(q,(1080,1920),interpolation=cv2.INTER_AREA).astype(np.float32)
    if t<6.45: A=z(seabed.tone(seabed.frame(t,W1,W1*16//9)))
    if t>=6.45: B=z(earth.tone(earth.frame(t,W,H)))
    im=A if B is None else B; w=S(X0,6.43,t)*(1-S(6.47,X1,t))     # through the surface of the water
    if w>0: im=im*(1-w)+NP([34,118,150],float)*w
    fl=.20*math.exp(-max(0,t-TE)*3)*(t>=TE)+.14*math.exp(-max(0,t-T2)*5)*(t>=T2); return hud(im*(1+fl),t)
if __name__=='__main__':
    ts=[float(a) for a in sys.argv[1].split(',')]; c=int(sys.argv[2]); ss=float(sys.argv[3]); w=int(sys.argv[4]); o=[cv2.resize(full(t,ss),(w,w*16//9),interpolation=cv2.INTER_AREA) for t in ts]
    while len(o)%c: o.append(o[0]*0)
    cv2.imwrite(D+'/st.jpg',np.vstack([np.hstack(o[i:i+c]) for i in range(0,len(o),c)])[...,::-1],[1,90]); print('dur',DUR,'TE',TE,NS,round(CV[-1]),'km')
