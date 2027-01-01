# words on the picture: captions (word-timed), labels pinned to the 3-D places.   comp.py <frames dir> <out dir> a b | import draw
import json,os,sys,math
from PIL import Image,ImageDraw,ImageFont,ImageFilter
D=os.path.dirname(os.path.abspath(__file__)); J=json.load(open(D+'/vo/lines.json')); L={l['key']:l for l in J['lines']}; WH=(255,255,255); Y=(255,200,64); DIM=(226,222,212); _F={}
def font(s,w=800):
    k=(int(s),w)
    if k not in _F:
        f=ImageFont.truetype(D+'/archivo.ttf',int(s))
        try: f.set_variation_by_axes([w,100])
        except Exception:
            try: f.set_variation_by_axes([100,w])
            except Exception: pass
        _F[k]=f
    return _F[k]
cl=lambda x:max(0.,min(1.,x)); S=lambda a,b,t:(lambda q:q*q*(3-2*q))(cl((t-a)/(b-a)))
T=json.load(open(D+'/times.json'))
def draw(im,o):
    t,s=o['t'],o['s']; W,H=im.size; k=W/1080; A=Image.new('RGBA',im.size,(0,0,0,0)); d=ImageDraw.Draw(A); P=lambda p:(p[0]*W,p[1]*H)
    def txt(x,y,q,sz,c=WH,a=1.,an='mm',st=5,w=800):
        if a<=.01: return
        d.text((x*k,y*k),q,font=font(sz*k,w),fill=c+(int(255*a),),anchor=an,stroke_width=max(1,int(st*k)),stroke_fill=(0,0,0,int(200*a)))
    def ln(a,b,c=Y,w=5,al=1.): d.line((*a,*b),fill=c+(int(255*al),),width=max(1,int(w*k)))
    def pill(x,y,w,h,f,a=1.,ol=None): d.rounded_rectangle(((x-w/2)*k,(y-h/2)*k,(x+w/2)*k,(y+h/2)*k),h/2*k,fill=f[:3]+(int(f[3]*a),),outline=ol+(int(255*a),) if ol else None,width=max(1,int(4*k)))
    if s=='paris':
        b0,b1=T['build']; a=S(b0,b0+.3,t)*(1-S(T['a3']-.25,T['a3']+.05,t)); n=int(219891*S(b0,T['melt'][1],t)) if t<T['melt'][1] else 219891
        txt(540,235,f'{n:,}',150,Y,a); txt(540,335,'TONNES OF GOLD',54,WH,a)
        a=S(T['a4']+.5,T['a4']+.9,t); c=o.get('cube')
        if a>0 and c and all(c):
            p,q,r,_,u=map(P,c); off=26*k; ln((p[0],p[1]+off),(q[0],q[1]+off),al=a); [ln((z[0],z[1]+off-14*k),(z[0],z[1]+off+14*k),al=a) for z in (p,q)]; ln((p[0]-off,p[1]),(u[0]-off,u[1]),al=a); [ln((z[0]-off-14*k,z[1]),(z[0]-off+14*k,z[1]),al=a) for z in (p,u)]
            txt((p[0]+q[0])/2/k,(p[1]+q[1])/2/k+78,'22.5 m (74 ft)',56,Y,a); d2=(p[0]-off)/k-14; txt(d2,(p[1]+u[1])/2/k,'22.5 m',46,Y,a,'rm')
            txt(540,235,'ALL THE GOLD',100,WH,a); txt(540,335,'EVER MINED',100,Y,a)
    if s=='globe' and t<T['C3']:
        a=S(T['C1']+.3,T['C1']+.7,t)*(1-S(T['sa']-.2,T['sa'],t)); txt(540,225,'GOLD MINED IN ONE YEAR',62,WH,a); txt(540,300,'2025 · source: USGS',36,DIM,a,st=3,w=600)
        act=sum(t>=c for c in T['col'])-1
        for i,(nm,tn,p,u) in enumerate(o['col']):
            if u>0 and p and t<T['sa']-.1:
                x,y=P(p); al=S(0,.25,u)*(1. if i==act else .0 if act==2 else .55); x=max(190*k,min(W-190*k,x)); txt(x/k,y/k-92,nm,58 if i==act else 40,WH,al); txt(x/k,y/k-34,f'{int(round(tn*u/10)*10)} tonnes',50 if i==act else 34,Y,al)
        a=S(T['sa'],T['sa']+.4,t); txt(540,225,'SOUTH AFRICA',104,WH,S(T['sname'],T['sname']+.25,t)); b=S(T['third'],T['third']+.35,t); txt(540,345,'about 1/3 of all gold ever mined',52,Y,b)
    if s=='globe' and t>=T['C3']:
        txt(540,240,'WHICH RIVERS?',112,Y,S(T['C3']+.1,T['C3']+.4,t))
        for i,(p,v) in enumerate(o['q']):
            a=S(T['C3']+.05+i*.06,T['C3']+.3+i*.06,t)
            if p and v and a>0: x,y=P(p); r=(37+4*math.sin(t*6+i))*k*a; d.ellipse((x-r,y-r,x+r,y+r),fill=(20,14,2,215),outline=Y+(255,),width=int(5*k)); txt(x/k,y/k,'?',52*a,Y,a,st=1)
    if s=='river':
        a=S(T['five'],T['five']+.35,t)*(1-S(T['C4']-.01,T['C4'],t)) if t<T['C4'] else 0
        if a>0:
            op=S(T['a9']+.1,T['a9']+.5,t); late=S(T['a10'],T['a10']+.4,t); txt(540,190,'5 SIGNS OF GOLD',76,WH,a)
            for i in range(5):
                x=540+(i-2)*178; g=S(T['five']+i*.13,T['five']+.3+i*.13,t); on=i==0 and op>.5; r=(66+(5*math.sin(t*7+i) if late and i else 0))*k*g
                if g>0: d.ellipse((x*k-r,330*k-r,x*k+r,330*k+r),fill=(Y if on else (18,16,12))+(int(225*a),),outline=Y+(int(255*a),),width=int(5*k)); txt(x,332,'1' if on else '?',84*g,(20,14,0) if on else Y,a,st=0 if on else 2)
            txt(540,455,'1. BEHIND THE BIG ROCKS',60,Y,a*op*(1-late)); txt(540,455,'THE OTHER 4?',84,Y,a*late)
        g=S(T['a9e']-.6,T['a9e'],t)*(1-S(T['a10']+.3,T['a10']+.7,t))
        if o.get('spot') and g>0: x,y=P(o['spot']); ln((x+70*k,y-90*k),(x+190*k,y-230*k),w=5,al=g); txt(x/k+215,y/k-262,'GOLD',76,Y,g)
        if t>=T['C4']:
            a=S(T['full'],T['full']+.3,t); pill(540,300,900,150,(190,18,18,240),a); x,y=185*k,300*k
            if a>0: d.ellipse((x-44*k,y-44*k,x+44*k,y+44*k),fill=(255,255,255,int(255*a))); d.polygon([(x-13*k,y-22*k),(x-13*k,y+22*k),(x+25*k,y)],fill=(190,18,18,int(255*a)))
            txt(585,302,'FULL VIDEO ON YOUTUBE',56,WH,a,st=0); a=S(T['link'],T['link']+.3,t); txt(540,440,'LINK IN BIO',92,Y,a); a=S(T['subs'],T['subs']+.3,t); pu=1+.03*math.sin(t*8); pill(540,1560,620*pu,130*pu,(255,200,64,255),a); txt(540,1562,'SUBSCRIBE',76*pu,(20,14,0),a,st=0)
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
