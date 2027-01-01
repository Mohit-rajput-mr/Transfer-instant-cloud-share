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
    if sg==9:
        txt(540,240,'WHICH RIVERS?',112,Y,S(C[9]+.1,C[9]+.4,t))
        for i,(p,v) in enumerate(o['q']):
            a=S(C[9]+.05+i*.06,C[9]+.3+i*.06,t)
            if p and v and a>0: x,y=P(p); r=(37+4*math.sin(t*6+i))*k*a; d.ellipse((x-r,y-r,x+r,y+r),fill=(20,14,2,215),outline=Y+(255,),width=int(5*k)); txt(x/k,y/k,'?',52*a,Y,a,st=1)
    if s=='river':
        a=S(T['five'],T['five']+.35,t)*(1-S(C[10]-.01,C[10],t)) if t<C[10] else 0
        if a>0:
            op=S(T['a15']+.1,T['a15']+.5,t); late=S(T['a16'],T['a16']+.4,t); txt(540,190,'5 SIGNS OF GOLD',76,WH,a)
            for i in range(5):
                x=540+(i-2)*178; g=S(T['five']+i*.13,T['five']+.3+i*.13,t); on=i==0 and op>.5; r=(66+(5*math.sin(t*7+i) if late and i else 0))*k*g
                if g>0: d.ellipse((x*k-r,330*k-r,x*k+r,330*k+r),fill=(Y if on else (18,16,12))+(int(225*a),),outline=Y+(int(255*a),),width=int(5*k)); txt(x,332,'1' if on else '?',84*g,(20,14,0) if on else Y,a,st=0 if on else 2)
            txt(540,455,'1. BEHIND THE BIG ROCKS',60,Y,a*op*(1-late)); txt(540,455,'THE OTHER 4?',84,Y,a*late)
        g=S(T['a15e']-.6,T['a15e'],t)*(1-S(T['a16']+.3,T['a16']+.7,t))
        if o.get('spot') and g>0: x,y=P(o['spot']); ln((x+70*k,y-90*k),(x+190*k,y-230*k),w=5,al=g); txt(x/k+215,y/k-262,'GOLD',76,Y,g)
        if t>=C[10]:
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
