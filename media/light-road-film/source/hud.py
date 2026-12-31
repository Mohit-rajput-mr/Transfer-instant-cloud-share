# everything written on the picture: clock, slow-down factor, miles, state names, captions, end card
import numpy as np, json, os, math
from PIL import Image,ImageDraw,ImageFont
from rend import *
from order import SEQ
NM=dict(CA='CALIFORNIA',NV='NEVADA',OR='OREGON',WA='WASHINGTON',ID='IDAHO',MT='MONTANA',WY='WYOMING',UT='UTAH',AZ='ARIZONA',NM='NEW MEXICO',CO='COLORADO',NE='NEBRASKA',SD='SOUTH DAKOTA',ND='NORTH DAKOTA',MN='MINNESOTA',WI='WISCONSIN',MI='MICHIGAN',IN='INDIANA',IL='ILLINOIS',IA='IOWA',MO='MISSOURI',KS='KANSAS',OK='OKLAHOMA',TX='TEXAS',LA='LOUISIANA',AR='ARKANSAS',MS='MISSISSIPPI',AL='ALABAMA',FL='FLORIDA',GA='GEORGIA',SC='SOUTH CAROLINA',NC='NORTH CAROLINA',TN='TENNESSEE',KY='KENTUCKY',OH='OHIO',WV='WEST VIRGINIA',VA='VIRGINIA',DC='WASHINGTON DC',MD='MARYLAND',DE='DELAWARE',PA='PENNSYLVANIA',NJ='NEW JERSEY',NY='NEW YORK',CT='CONNECTICUT',RI='RHODE ISLAND',MA='MASSACHUSETTS',VT='VERMONT',NH='NEW HAMPSHIRE',ME='MAINE',AK='ALASKA',HI='HAWAII')
_c=json.load(open(D+'/clock.json')); ST=[]
for s in SEQ:
    q=[i for i in _c if i[0][:2]==s[2:]]; a,b=q[0][1],q[-1][2]; h=HEAD[(HEAD[:,0]>=a)&(HEAD[:,0]<=b)]; h=h if s[:2] in('AK','HI') else h[~(((h[:,0]>=AK0)&(h[:,0]<=AK1))|((h[:,0]>=HI0)&(h[:,0]<=HI1)))]; h=h[-6000:] if s[:2]!='CA' else h[h[:,0]>.1]; own=sum(i[2]-i[1] for i in q)+sum(max(0,v[1]-u[2]) for u,v in zip(q,q[1:]) if v[1]-u[2]<.012); ST.append(dict(own=own,c=s[:2],a=a,b=b,fa=film(a),fb=film(b),x=(h[:,1].min()+h[:,1].max())/2,y=(h[:,2].min()+h[:,2].max())/2))
ST.sort(key=lambda s:s['b']); MILES=sum(i[5] for i in _c); [l.update(X=[p[0] for p in l['xy']],Y=[p[1] for p in l['xy']]) for l in LEGS]; LINES=json.load(open(D+'/lines.json'))['lines']; _f={}
def font(sz,w=800,wd=100,n='archivo'):
    k=(sz,w,wd,n)
    if k not in _f:
        f=ImageFont.truetype(f'{D}/{n}.ttf',sz); ax=f.get_variation_axes(); v=[w if b'eight' in a['name'] or b'eight' in bytes(a['name']) else wd for a in ax]; f.set_variation_by_axes(v); _f[k]=f
    return _f[k]
def text(d,x,y,s,f,fill,al=1.,anchor='la',track=0,sh=True):
    a=int(255*max(0,min(1,al))); 
    if a<4: return
    if track:
        w=sum(f.getlength(c)+track for c in s)-track; x0=x-(w/2 if anchor[0]=='m' else w if anchor[0]=='r' else 0)
        for c in s: d.text((x0,y),c,font=f,fill=fill+(a,),anchor='l'+anchor[1]); x0+=f.getlength(c)+track
        return
    d.text((x,y),s,font=f,fill=fill+(a,),anchor=anchor)
def digits(d,x,y,s,f,fill,al):
    # fixed-width digits so that the running clock does not shake; centred on x
    w0=max(f.getlength(c) for c in '0123456789'); W=[w0 if c.isdigit() else f.getlength(c)*1.0 for c in s]; x-=sum(W)/2; a=int(255*al)
    for c,w in zip(s,W): d.text((x+w/2,y),c,font=f,fill=fill+(a,),anchor='ms'); x+=w
def project(t,x,y,zz=0.,W=1080,H=1920):
    c,d,p,u,ex=cam(t); k=pick(3 if d<5e4 else 8,c[0],c[1],LV); cz=float(height(k,c[0],c[1],LV,OFF,PG))*ex*(1. if d<4e5 else .5); sp,cp=math.sin(p),math.cos(p); X,Y=x-c[0],y-c[1]; z=zz*ex-(X*X+Y*Y)/(2*R)
    v=np.array([X+d*sp*u[0],Y+d*sp*u[1],z-cz-d*cp]); f=np.array([sp*u[0],sp*u[1],-cp]); r=np.array([u[1],-u[0],0]); up=np.cross(r,f); w=v@f; pa=2*.466/H; return W/2+(v@r)/w/pa, H/2-.02*H-(v@up)/w/pa
S=lambda a,b,t:(lambda q:q*q*(3-2*q))(min(1,max(0,(t-a)/(b-a))))
WH,GO,CO=(255,255,255),(255,205,120),(160,200,255)
def words(l):
    # caption groups: up to 3 words, timed by letters
    w=l['text'].split(); g=[]; cur=[]
    for q in w:
        cur.append(q)
        if len(cur)==3 or q[-1] in '.,:' : g.append(' '.join(cur)); cur=[]
    if cur: g.append(' '.join(cur))
    i=1
    while i<len(g):
        if ' ' not in g[i] and g[i-1][-1] not in '.,:' and len(g[i-1]+g[i])<21: g[i-1]+=' '+g.pop(i)
        else: i+=1
    n=[len(q)+(5 if q[-1] in '.,:' else 0) for q in g]; T=sum(n); a=l['at']; o=[]
    for q,m in zip(g,n): o.append((a,a+l['dur']*m/T,q)); a+=l['dur']*m/T
    return o
CAP=[x for l in LINES for x in words(l)]; EC=next(l['at'] for l in LINES if l['key']=='end')-.35; L9=next(l['at'] for l in LINES if l['key']=='l9')
LOGO=Image.open(D+'/logo.png'); EMB=Image.open(D+'/emblem.png')
def fmt(T): return f'{T:.7f}' if T<1e-5 else f'{T:.6f}' if T<1e-3 else f'{T:.4f}' if T<.1 else f'{T:.2f}'
def hud(im,t):
    ec=S(EC,EC+.6,t); 
    if ec>0: im=(im*(1-.80*ec)).astype(np.uint8)
    H,W=im.shape[:2]; L=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(L); T=min(clk(t),TOT); a=S(.1,.5,t)*(1-ec); live=S(T2-.05,T2+.25,t)
    # the way to Alaska and Hawaii: one line over the sea, there and back
    if t>T2:
        for l in LEGS:
            if l['back'] or T<l['T'][0]: continue
            q=np.linspace(l['T'][0],min(T,l['T'][-1]),60); P=[project(t,np.interp(u,l['T'],l['X']),np.interp(u,l['T'],l['Y'])) for u in q]; w=math.exp(-max(0,t-film(l['T'][-1]))/.12); c1=tuple(int(GO[i]*(1-w)+255*w) for i in range(3)); al=(1-ec)*(1-.35*S(TE+1,TE+2,t))
            if all(abs(x)<6000 and abs(y)<6000 for x,y in P): d.line(P,fill=c1+(int(235*al),),width=4,joint='curve')
    # clock block
    yy=np.clip(1-np.arange(520)/520,0,1)**.8*.80*a; im=im.astype(np.float32); im[:520]*=(1-yy)[:,None,None]; 
    v=speed(min(t,T2)); slow=C/v
    if t<T2-.08: s=f'SLOWED DOWN {int(float(f"{slow:.2g}")):,}×' if slow>10 else f'SLOWED DOWN {slow:.1f}×'; text(d,540,150,s,font(30,700,112),CO,a*(1-S(T2-.25,T2-.08,t)),'ma',2)
    if live>0: text(d,540,150,'REAL SPEED OF LIGHT' if t<TE else 'EVERY ROAD IN AMERICA',font(30,800,112),GO,a*live,'ma',2)
    pop=1+.10*math.exp(-max(0,t-T2)*5)*(t>=T2)+.06*math.exp(-max(0,t-TE)*5)*(t>=TE); digits(d,540,312,fmt(T),font(int(132*pop),800,100),WH if t<TE else GO,a); text(d,540,334,'seconds',font(34,600,105),GO,a,'ma')
    mi=T*C/1609.344; text(d,540,384,(f'{mi:.2f}' if mi<10 else f'{mi:,.0f}')+' miles driven',font(34,600,100),WH,a*.92,'ma')
    n=sum(s['b']<=T+2e-4 and s['c']!='DC' for s in ST); b=S(T2,T2+.5,t)*a
    if b>0:
        x0,x1=190,890; d.rounded_rectangle((x0,446,x1,452),3,fill=(255,255,255,int(50*b))); d.rounded_rectangle((x0,446,x0+(x1-x0)*T/TOT,452),3,fill=GO+(int(255*b),)); 
        for s in ST: x=x0+(x1-x0)*s['b']/TOT; d.line((x,442,x,456),fill=(255,255,255,int((190 if s['b']<=T else 70)*b)),width=1)
        text(d,540,468,f'{n} of 50 states',font(28,600,105),WH,b*.85,'ma')
    # state names over the map
    used=[]
    for i,s in enumerate(ST):
        e=t-s['fb']; big=s['own']>.33 and s['c']!='AK'
        if not -.05<e<1.25 or t>TE+.6: continue
        if not big: continue
        if i+1<len(ST) and any(q['own']>.33 and q['fb']<=t for q in ST[i+1:]) and e>.35: continue      # never two names on top of each other
        x,y=project(t,s['x'],s['y'],600.); al=S(-.05,.12,e)*(1-S(.95,1.25,e))*(1-ec)
        if not(90<x<990 and 540<y<1290): continue
        wd=max(font(38,800,108).getlength(NM[s['c']])+len(NM[s['c']]),120)/2+22; x=min(max(x,wd+30),1050-wd); d.rounded_rectangle((x-wd,y-44,x+wd,y+50),14,fill=(6,12,28,int(165*al))); text(d,x,y,NM[s['c']],font(38,800,108),WH,al,'ms',1); text(d,x,y+36,f"{s['own']:.2f} s",font(32,700,100),GO,al,'ms')
    # Alaska again in the last picture, Hawaii beside California
    own={q['c']:q['own'] for q in ST}
    for c1,k1,x1,y1,al in (('ALASKA','AK',-4.0e6,2.65e6,S(FA0+.1,FA0+.4,t)*(1-S(FA1+.9,FA1+1.3,t))+S(TE+2.6,TE+3.2,t)),('HAWAII','HI',-2.55e6 if t<TE else -2.95e6,-5.0e5 if t<TE else -5.2e5,S(film(HI0),film(HI0)+.2,t)*(1-S(film(HI1)+.8,film(HI1)+1.1,t))+S(TE+2.6,TE+3.2,t))):
        if al>.01:
            x,y=project(t,x1,y1); x=min(max(x,120),985); text(d,x,y,c1,font(34 if t<TE else 28,800,106),WH,al*(1-ec),'ms')
            if t<TE: text(d,x,y+34,f"{own[k1]:.2f} s",font(30,700,100),GO,al,'ms')
    # states too quick for a label of their own: a ticker at the left
    q=[s for s in ST if s['own']<=.33 and s['c'] not in('AK','HI') and s['fb']<=t<s['fb']+7]
    if q:
        al=S(q[0]['fb'],q[0]['fb']+.2,t)*(1-S(TE+.25,TE+.6,t))*(1-ec)*(1-S(1.4,1.8,t-q[-1]['fb']) if len(q)==1 else 1-S(6.,6.9,t-q[-1]['fb']))
        n7=min(len(q),7) if al>.01 else 0
        if n7: d.rounded_rectangle((48,1250-n7*42-4,512,1268),16,fill=(6,12,28,int(175*al)))
        for j,s in enumerate(q[-7:][::-1] if n7 else []): y=1250-j*42; k=al*S(s['fb'],s['fb']+.1,t); text(d,72,y,NM[s['c']],font(29,800,100),WH,k,'ls',1); text(d,490,y,f"{s['own']:.2f} s" if s['own']>=.01 else f"{s['own']:.3f} s",font(30,700,100),GO,k,'rs')
    # places on the first streets
    if t<3: 
        x,y=project(t,E0[0]+60*EAST[0],E0[1]+60*EAST[1],75.); al=S(.3,.6,t)*(1-S(2.0,2.4,t)); x=min(max(x,230),850); text(d,x,y-120,'Lombard Street',font(38,700,100),WH,al,'ms'); d.line((x,y-106,x,y-20),fill=(255,255,255,int(170*al)),width=2)
    # car against light
    k=S(L9+1.0,L9+1.4,t)*(1-ec)
    if k>0:
        for j,(n1,n2,w,c1) in enumerate([('A car at 65 mph, nonstop','17 years',1.,WH),('Light','53 seconds',.006,GO)]):
            y=1335+j*112; text(d,120,y,n1,font(34,600,100),WH,k*.9,'ls'); text(d,960,y,n2,font(46,800,104),c1,k,'rs'); g=S(L9+1.1,L9+2.4,t); d.rounded_rectangle((120,y+18,960,y+28),5,fill=(255,255,255,int(36*k))); d.rounded_rectangle((120,y+18,120+max(10,840*w*g),y+28),5,fill=c1+(int(230*k),))
    # captions
    for a0,b0,s in CAP:
        if a0<=t<b0+.02 and t<EC+.1:
            y=1420 if k==0 else 1610; f=font(62,800,104); z=S(a0-.01,a0+.09,t); o=ImageDraw.Draw(L); o.text((540,y+3),s,font=f,fill=(0,0,0,int(190*z)),anchor='ms',stroke_width=7,stroke_fill=(0,0,0,int(120*z))); o.text((540,y),s,font=f,fill=WH+(int(255*z),),anchor='ms'); break
    if ec>0:
        e=EMB.copy(); e.putalpha(e.getchannel('A').point(lambda v:int(v*ec))); L.alpha_composite(e,(540-e.width//2,700)); g=LOGO.copy(); g.putalpha(g.getchannel('A').point(lambda v:int(v*ec))); L.alpha_composite(g,(540-g.width//2,960)); q2=S(EC+.5,EC+.9,t); d.rounded_rectangle((330,1130,750,1206),38,outline=(255,255,255,int(150*q2)),width=2); text(d,540,1168,'orbitransfer.com',font(38,600,100),WH,q2,'mm'); text(d,540,1250,'NOW YOU KNOW',font(34,800,112),(94,240,150),S(EC+1.6,EC+2.,t),'ma',3)
    l=np.asarray(L).astype(np.float32); al=l[...,3:]/255; return np.clip(im*(1-al)+l[...,:3]*al+.5,0,255).astype(np.uint8)
DUR=round(max(l['at']+l['dur'] for l in LINES)+1.0,2)
def full(t,ss=1.5):
    W=int(1080*ss)//2*2; f=frame(t,W,W*16//9); f=np.minimum(f,14.)
    if ss!=1: f=cv2.resize(f/(1+f.max(2,keepdims=True)*.35),(1080,1920),interpolation=cv2.INTER_AREA); f=f/np.maximum(1-f.max(2,keepdims=True)*.35,.02)
    fl=.36*math.exp(-max(0,t-TE)*3)*(t>=TE)+.22*math.exp(-max(0,t-T2)*5)*(t>=T2); return hud(grade(f*(1+fl),t),t)
if __name__=='__main__':
    ts=[float(a) for a in sys.argv[1].split(',')]; c=int(sys.argv[2]); ss=float(sys.argv[3]); o=[cv2.resize(full(t,ss),(int(sys.argv[4]),int(sys.argv[4])*16//9),interpolation=cv2.INTER_AREA) for t in ts]
    while len(o)%c: o.append(o[0]*0)
    cv2.imwrite(D+'/st.jpg',np.vstack([np.hstack(o[i:i+c]) for i in range(0,len(o),c)])[...,::-1],[1,90]); print('dur',DUR,'TE',TE)
