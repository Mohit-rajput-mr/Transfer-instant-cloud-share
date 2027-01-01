# words on the picture: captions (word-timed), labels pinned to the 3-D places.   comp.py <frames dir> <out dir> a b | import draw
import json,os,sys,math
from PIL import Image,ImageDraw,ImageFont,ImageFilter
D=os.path.dirname(os.path.abspath(__file__)); J=json.load(open(D+'/vo/lines.json')); L={l['key']:l for l in J['lines']}; WH=(255,255,255); Y=(255,200,64); DIM=(226,222,212); _F={}
def font(s,w=800):
    k=(int(s),w)
    if k not in _F:
        f=ImageFont.truetype(D+'/archivo.ttf',max(1,int(s)))
        try: f.set_variation_by_axes([w,100])
        except Exception:
            try: f.set_variation_by_axes([100,w])
            except Exception: pass
        _F[k]=f
    return _F[k]
cl=lambda x:max(0.,min(1.,x)); S=lambda a,b,t:(lambda q:q*q*(3-2*q))(cl((t-a)/(b-a)))
T=json.load(open(D+'/times.json'))
PG=3577.63/31.1034768      # dollars per gram: spot price, 1 January 2027
TOT=219891; C=T['cuts']; NK=[(.5,0),(C[1],6),(C[2],1400),(C[3],15000),(C[4],165000),(T['melt'][1],TOT)]
def tonnes(t):
    if t<=NK[0][0]: return 0.
    for (a,x),(b,y) in zip(NK,NK[1:]):
        if t<b: u=(t-a)/(b-a); return x+(y-x)*(u*u if x<20000 else u)
    return TOT
def draw(im,o):
    t,s=o['t'],o['s']; W,H=im.size; k=W/1080; A=Image.new('RGBA',im.size,(0,0,0,0)); d=ImageDraw.Draw(A); P=lambda p:(p[0]*W,p[1]*H)
    def txt(x,y,q,sz,c=WH,a=1.,an='mm',st=5,w=800):
        if a<=.01: return
        d.text((x*k,y*k),q,font=font(sz*k,w),fill=c+(int(255*a),),anchor=an,stroke_width=max(1,int(st*k)),stroke_fill=(0,0,0,int(200*a)))
    def ln(a,b,c=Y,w=5,al=1.): d.line((*a,*b),fill=c+(int(255*al),),width=max(1,int(w*k)))
    def pill(x,y,w,h,f,a=1.,ol=None): d.rounded_rectangle(((x-w/2)*k,(y-h/2)*k,(x+w/2)*k,(y+h/2)*k),h/2*k,fill=f[:3]+(int(f[3]*a),),outline=ol+(int(255*a),) if ol else None,width=max(1,int(4*k)))
    sg=max(i for i,z in enumerate(C[:-1]) if t>=z-1e-6)
    if sg<=4:       # the live total: weight and today's value, counting while the gold arrives
        n=tonnes(t); a=S(.25,.6,t)*(1-S(C[5]-.1,C[5],t)); txt(540,190,'ALL THE GOLD IN THE WORLD',56,WH,a); txt(540,295,f'{n:,.3f} tonnes' if n<100 else f'{int(n):,} tonnes',118 if n>=100 else 104,Y,a); txt(540,392,f'${int(n*1e6*PG):,}',70,WH,a)
    tag={0:('GOLD RING','5 grams',5*PG,.5,2.6),1:('GOLD COIN','1 ounce',31.1034768*PG,C[1]+.15,C[2]-.3),2:('GOLD BAR','12.4 kg',400*31.1034768*PG,C[2]+.15,C[3]-.25)}.get(sg)
    if tag and o.get('hero'):
        nm,wt,v,t0,t1=tag; a=S(t0,t0+.25,t)*(1-S(t1-.2,t1,t)); x,y=P(o['hero']); X=max(340,min(740,x/k+(190 if x/k<560 else -190))); Y0=max(560,min(1230,y/k-(210 if sg else 235)))
        if a>0 and -50<y/k<1500: ln((x,y-18*k),(X*k,(Y0+96)*k),al=a,w=4); pill(X,Y0,580,196,(14,11,6,215),a,Y); txt(X,Y0-46,f'{nm} · {wt}',44,WH,a,st=0); txt(X,Y0+30,f'${v:,.0f}',84,Y,a,st=0)
    if sg==5:
        a=S(T['g1'],T['g1']+.25,t)*(1-S(T['g2']-.1,T['g2']+.15,t)); txt(540,210,'GUESS 1',60,WH,a); txt(540,315,'AS BIG AS A COUNTRY?',84,Y,a)
        a=S(T['g2']+.15,T['g2']+.4,t)*(1-S(T['no']-.1,T['no']+.05,t)); txt(540,210,'GUESS 2',60,WH,a); txt(540,315,'10% OF THE EARTH?',98,Y,a)
        a=S(T['no'],T['no']+.12,t)*(1-S(T['no']+1.25,T['no']+1.5,t))
        if a>0:
            x,y=540*k,760*k; r=(270+170*(1-S(T['no'],T['no']+.16,t)))*k
            for w_,c_ in ((92,(0,0,0,int(150*a))),(66,(226,26,26,int(255*a)))): [d.line((x-r,y-r*q_,x+r,y+r*q_),fill=c_,width=int(w_*k)) for q_ in (1,-1)]
            txt(540,270,'NOT EVEN CLOSE',104,WH,a)
        a=S(C[6]-1.0,C[6]-.7,t); p=o.get('paris')
        if p and a>0: x,y=P(p); r=22*k*(1+.25*math.sin(t*9)); d.ellipse((x-r,y-r,x+r,y+r),outline=Y+(int(255*a),),width=int(6*k)); txt(x/k,y/k-70,'PARIS',72,WH,a)
    if sg==6:
        a=S(T['real'],T['real']+.3,t)*(1-S(T['a9']-.1,T['a9']+.15,t)); txt(540,220,'THE REAL SIZE',120,Y,a)
        a=S(T['a9']+2.,T['a9']+2.4,t); c=o.get('cube'); a2=S(T['a9']+.3,T['a9']+.6,t)*(1-S(T['weigh']-.25,T['weigh'],t)); txt(540,200,'ALL THE GOLD',100,WH,a2); txt(540,305,'EVER FOUND',100,Y,a2)
        if a>0 and c and all(c):
            p,q,r,_,u=map(P,c); off=26*k; ln((p[0],p[1]+off),(q[0],q[1]+off),al=a); [ln((z[0],z[1]+off-14*k),(z[0],z[1]+off+14*k),al=a) for z in (p,q)]; txt(max(260,min(820,(p[0]+q[0])/2/k)),(p[1]+q[1])/2/k+84,'22.5 m (74 ft)',60,Y,a)
        a=S(T['weigh'],T['weigh']+.25,t); n=int(TOT*S(T['weigh'],T['weigh']+1.5,t)); txt(540,200,f'{n:,} TONNES',104,WH,a); a=S(T['worth'],T['worth']+.25,t); v=TOT*1e6*PG*S(T['worth'],T['worth']+2.2,t); txt(540,315,f'${int(v):,}',86,Y,a); txt(540,392,'gold price on 1 January 2027: $3,578 per ounce',36,DIM,a,st=3,w=600)
    if sg==7:
        a=S(C[7]+.3,C[7]+.7,t)*(1-S(T['sa']-.2,T['sa'],t)); txt(540,225,'GOLD MINED IN ONE YEAR',62,WH,a); txt(540,300,'2025 · source: USGS',36,DIM,a,st=3,w=600)
        act=sum(t>=c for c in T['col'])-1
        for i,(nm,tn,p,u) in enumerate(o['col']):
            if u>0 and p and t<T['sa']-.1:
                x,y=P(p); al=S(0,.25,u)*(1. if i==act else .0 if act==2 else .55); x=max(190*k,min(W-190*k,x))
                if i!=act and o['col'][act][2]: X2,Y2=P(o['col'][act][2]); X2=max(190*k,min(W-190*k,X2)); al*=1 if abs(Y2-y)>170*k else max(0,min(1,(abs(X2-x)/k-250)/70))      # the old label leaves before the two touch
                txt(x/k,y/k-92,nm,58 if i==act else 40,WH,al); txt(x/k,y/k-34,f'{int(round(tn*u/10)*10)} tonnes',50 if i==act else 34,Y,al)
        a=S(T['sa'],T['sa']+.4,t); txt(540,225,'SOUTH AFRICA',104,WH,S(T['sname'],T['sname']+.25,t)); b=S(T['third'],T['third']+.35,t); txt(540,345,'about 1/3 of all gold ever found',52,Y,b)
    if s in ('core','mount') or (s=='tree' and t>C[15]+.5): txt(540,1500,'gold specks enlarged' if s=='tree' else 'illustration',34,DIM,1.,st=3,w=600)
    R1,R2=C[9],C[-2]      # the gold indicators: seven questions, no answers
    if s=='core':
        a=S(C[8]+.4,C[8]+.7,t)*(1-S(T['land']-.2,T['land'],t)); txt(540,200,'GOLD INSIDE',100,WH,a); txt(540,315,'THE EARTH',112,Y,a); a=S(T['land'],T['land']+.3,t); txt(540,190,'ENOUGH TO COVER',80,WH,a); txt(540,290,'ALL THE LAND',104,Y,a); txt(540,390,'about 50 cm (20 in) deep',56,WH,S(T['knee'],T['knee']+.3,t))
    if R1<=t<R2:
        NAMES=('WHICH MOUNTAINS?','WHICH ROCKS?','WHICH SOIL COLOR?','WHICH CHEMICAL?','WHICH SIDE?','HOW DEEP?','WHICH TREES?'); Z=T['sg']; n=sum(t>=z for z in Z)-1; off=S(R2-.15,R2,t); a=S(R1+.4,R1+.8,t)*(1-S(T['ind']-.15,T['ind']+.05,t)); txt(540,230,'HIDDEN IN THE',84,WH,a); txt(540,340,'MOUNTAINS',120,Y,a)
        a=S(T['ind'],T['ind']+.3,t); txt(540,180,'GOLD INDICATORS',88,Y,a)
        for q in range(7):
            g=S(T['ind']+.15+q*.07,T['ind']+.4+q*.07,t); on=q<=n; r=(46+(7*math.exp(-3*(t-Z[q])) if on else 0))*k*g; x=540+(q-3)*128
            if g>0: d.ellipse((x*k-r,292*k-r,x*k+r,292*k+r),fill=(Y if on else (18,16,12))+(int(225*a),),outline=Y+(int(255*a),),width=int(4*k)); txt(x,294,str(q+1) if on else '?',54*g,(20,14,0) if on else Y,a,st=0 if on else 2)
        m=S(T['meet'],T['meet']+.3,t)
        for q in range(7):
            e=C[10+q]; b=S(Z[q],Z[q]+.2,t)*(1-S(e-.02,e,t)); txt(540,425,NAMES[q],96 if len(NAMES[q])<16 else 88,WH,b)
        txt(540,425,'SEE JUST ONE SIGN?',84,WH,m*(1-S(T['feet']-.2,T['feet'],t))); txt(540,425,'GOLD UNDER YOUR FEET?',72,WH,S(T['feet'],T['feet']+.25,t))
        if o.get('q') and (s!='mount' or n>=0) and m<=0:
            z0=Z[max(0,n)]
            for q,p in enumerate(o['q']):
                b=S(z0+.1+q*.08,z0+.35+q*.08,t)
                if p and b>0 and -.1<p[0]<1.1 and .28<p[1]<.68:
                    x,y=P(p)
                    if s=='chem': txt(x/k,y/k-30,'?',70*b,Y,b)
                    else: r=(44+4*math.sin(t*6+q))*k*b; y-=40*k; d.ellipse((x-r,y-r,x+r,y+r),fill=(20,14,2,215),outline=Y+(255,),width=int(5*k)); txt(x/k,y/k,'?',60*b,Y,b,st=1)
        if o.get('z') is not None and o['i']==14:
            m_=max(0,-o['z']); b=S(.1,.5,m_); txt(820,960,f'{m_:.0f} m' if m_<5.6 else '? m',120,Y,b)
    if s=='river':
        if t>=C[-2]:
            a=S(T['full'],T['full']+.3,t); pill(540,300,900,150,(190,18,18,240),a); x,y=160*k,300*k
            if a>0: d.ellipse((x-44*k,y-44*k,x+44*k,y+44*k),fill=(255,255,255,int(255*a))); d.polygon([(x-13*k,y-22*k),(x-13*k,y+22*k),(x+25*k,y)],fill=(190,18,18,int(255*a)))
            txt(592,302,'FULL VIDEO ON YOUTUBE',52,WH,a,st=0); a=S(T['link'],T['link']+.3,t); txt(540,440,'LINK IN BIO',92,Y,a); a=S(T['subs'],T['subs']+.3,t); pu=1+.03*math.sin(t*8); pill(540,1560,620*pu,130*pu,(255,200,64,255),a); txt(540,1562,'SUBSCRIBE',76*pu,(20,14,0),a,st=0)
    # captions: short groups, the spoken word in gold
    for l in J['lines']:
        u=t-l['at']
        if not -.05<=u<=l['dur']+.25: continue
        G=[];c=[]
        for q in l['show']:
            c.append(q)
            if len(' '.join(z[0] for z in c))>17 or q[0][-1] in '.,?!': G.append(c); c=[]
        if c: G.append(c)
        i=max([j for j,g in enumerate(G) if g[0][1]-.06<=u] or [0]); g=G[i]; f=font(74*k); sp=f.getlength(' '); w=sum(f.getlength(q[0]) for q in g)+sp*(len(g)-1); x=W/2-w/2; y=1385 if s!='paris' else 1420
        for q in g: on=q[1]-.05<=u<q[2]+.05; d.text((x,y*k),q[0],font=f,fill=(Y if on else WH)+(255,),anchor='lm',stroke_width=max(1,int(7*k)),stroke_fill=(0,0,0,225)); x+=f.getlength(q[0])+sp
    sh=A.split()[3].filter(ImageFilter.GaussianBlur(9*k)).point(lambda v:int(v*.55)); im=im.convert('RGBA'); im.paste((0,0,0),(0,0),sh); return Image.alpha_composite(im,A).convert('RGB')
if __name__=='__main__':
    src,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); import glob
    for f in sorted(glob.glob(src+'/*.png')): draw(Image.open(f).convert('RGB'),json.load(open(f[:-4]+'.json'))).save(out+'/'+os.path.basename(f))
