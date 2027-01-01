# The gold film. state(t) sets everything from t alone.   gold.py still t1,t2,.. rs samples out.jpg cols | frames a b rs samples
from core import *
import paris,globe,river,homes,land,planet
ST=json.load(open('script.json')); J=json.load(open('vo/lines.json')) if os.path.exists('vo/lines.json') else None; FPS=float(os.environ.get('FILM_FPS',30))
L={l['key']:l for l in J['lines']}; at=lambda k:L[k]['at']; end=lambda k:at(k)+L[k]['dur']; DUR=J['duration']
def W(k,w,n=0): return at(k)+[q[1] for q in L[k]['show'] if q[0].lower().strip('.,?!-').startswith(w)][n]
a=at
H2,H3,G1,P1,G2,P2,G3,R1=a('n2b')-.5,a('n2c')-.45,a('n3')-.4,a('n4')-1.8,a('n5')-.4,a('n8')-.6,a('n11')-.5,a('n13')-.4; M1=W('e2','but')-.15; K1,S1,Q1,V1,D1,T1,D2,R2=[a(f'n{i}')-.4 for i in range(16,24)]; D2=103.44999999999999      # the dive underground keeps its own clock, whatever the narrator says over it
CUT=[('home',0),('chest',H2),('vault',H3),('globe',G1),('paris',P1),('globe',G2),('paris',P2),('globe',G3),('core',R1),('mount',M1),('rock',K1),('soil',S1),('chem',Q1),('river',V1),('deep',D1),('tree',T1),('deep',D2),('river',R2)]
TM=dict(lift=1.15,c2=H2,c3=H3,C3h=G1-1.5,C4p=P1,C5=P2,g1=a('n5')+.7,g2=W('n6','covers')-.5,no=a('n7'),heap=P1-1.1,build=(a('n4')-.1,W('n4','cube')+.15),away=P2,melt=(W('n4','cube')+.2,end('n4')+.55),col=(W('n11','china')-.1,W('n11','russia')-.1,W('n11','australia')-.1),sa=W('n12','south')-.55,third=W('n12','third')-.1,q=DUR,cut=a('n13')+.75)
CUTS=[c for _,c in CUT]+[DUR]; seg=lambda t:max(i for i,(s,c) in enumerate(CUT) if t>=c-1e-6)
where=lambda t:[s for s,c in CUT if t>=c-1e-6][-1]
# camera keys: position, look-at, angle of view
HC=[(0,(.13,-.20,.215,.0,.035,.0,46)),(1.7,(.07,-.25,.165,.0,.025,.018,45)),(3.4,(.02,-.27,.135,-.02,.06,.085,44)),(H2+.2,(-.04,-.27,.135,-.03,.14,.145,46))]
CC=[(H2-.1,(.42,-1.02,1.02,.0,.0,.36,50)),(H3+.2,(.20,-.98,.84,.02,.02,.46,50))]
VC=[(H3-.1,(.34,-1.72,1.12,.05,0,1.04,60)),(G1+.2,(.16,-1.30,1.16,.06,0,1.12,62))]
PC1=[(P1-.05,(.25,-14.84,.24,0,-14.39,.06,48)),(a('n4')+.1,(-.12,-15.0,.34,0,-14.3,.12,50)),(TM['build'][1]-.25,(-1.5,-19.4,1.5,0,-11.5,3.6,64)),(TM['melt'][1],(-2.6,-20.6,2.,0,-11.2,6.2,66)),(G2+.2,(-2.9,-20.9,2.1,0,-11.2,6.6,66))]
PC2=[(P2-.05,(-16.,-150.,235.,0,-2.,20.,56)),(P2+.9,(-9.,-188.,92.,0,-1.,58.,62)),(P2+1.7,(-1.,-190.,16.,0,0,98.,64)),(end('n8')+.5,(8.,-176.,7.,0,0,104.,64)),(a('n9')+.9,(14.,-96.,7.,0,0,32.,62)),(a('n9')+2.6,(13.,-52.,4.2,0,0,12.,62)),(a('n10')+2.2,(2.,-43.,3.,0,-4.,11.,62)),(G3+.2,(-13.,-41.,2.6,0,-4.,11.,62))]
gk=lambda la,lo,cl,co,d,f:(la,lo,cl,co,d,f)
GC1=[(G1-.05,gk(10,55,14,62,4.9,36)),(P1+.2,gk(44,8,30,6,3.3,34))]
GC2=[(G2-.05,gk(46,2,26,-10,2.75,34)),(a('n5')+2.2,gk(46,2,22,-12,2.95,34)),(TM['g2']+1.5,gk(36,2,8,-38,5.5,38)),(TM['no']+.75,gk(36,2,10,-34,5.4,38)),(P2+.05,gk(48.86,2.3,40,-2,1.75,26))]
GC3=[(G3,gk(18,85,2,70,4.4,34)),(TM['col'][0]+.3,gk(36,102,-10,88,3.5,30)),(TM['col'][1]+.5,gk(57,99,4,84,3.5,31)),(TM['col'][2]+.6,gk(-22,133,-52,104,3.5,31)),(a('n12')+.2,gk(-23,126,-54,98,3.6,31)),(TM['sa']+.5,gk(-22,27,-46,8,3.4,29)),(R1+.3,gk(-21,27,-41,3,3.0,29))]
EC=[(R1-.05,(.0,-4.9,.9,0,0,-.10,36)),(a('n13')+1.1,(.0,-4.5,.35,0,0,-.08,36)),(a('n13')+2.9,(.0,-4.7,.10,0,.2,-.10,40)),(W('e1','land'),(.0,-4.15,.12,0,.3,-.12,40)),(M1+.1,(.05,-1.75,.25,.02,.5,-.55,42))]
MC=[(M1-.05,(74.,30.,37.,14.,-2.,35.,50)),(a('n14'),(60.,22.,35.,15.,-2.,37.,50)),(K1+.1,(53.,18.,35.5,16.,-2.,38.,50))]
KC=[(K1-.05,(.55,-1.75,1.25,.0,0,1.0,42)),(S1+.1,(.16,-.62,1.06,.09,0,1.0,38))]
SC=[(S1-.05,(-.62,-.62,.40,-.34,.02,.05,46)),(Q1+.1,(.46,-.62,.36,.26,.02,.05,46))]
QC=[(Q1-.05,(-.13,-.50,.21,-.01,0,.095,38)),(V1+.1,(.08,-.31,.155,.01,0,.092,38))]
DC=[(D1-.05,(.3,-3.1,1.0,0,0,-.35,54)),(D1+.55,(.25,-3.0,.3,0,0,-.9,54)),(T1+.15,(.1,-2.8,-6.3,0,0,-6.9,54))]
TC=[(T1-.05,(-.03,-.40,.05,0,0,.02,40)),(D2+.1,(.012,-.105,.005,.004,0,-.004,34))]
DD=[(D2-.05,(.2,-3.1,.95,0,0,-.5,54)),(D2+.9,(.2,-3.0,-.6,0,0,-1.6,54)),(107.30999999999999-.2,(.15,-2.6,-8.6,.1,0,-9.2,52)),(R2+.1,(.12,-1.15,-9.12,.1,0,-9.2,44))]
SHOTS=dict(mount=MC,rock=KC,soil=SC,chem=QC,tree=TC)
CAM={0:HC,1:CC,2:VC,3:GC1,4:PC1,5:GC2,6:PC2,7:GC3,8:EC,9:MC,10:KC,11:SC,12:QC,14:DC,15:TC,16:DD}
def rc(x):
    X,Y,Z=x[0],x[1],x[2]+.042      # water lifts what lies under it: aim a little above the gold
    return [(V1-.05,(-1.3,-6.4,1.5,.05,0,.15,62)),(D1+.1,(1.5,-4.1,1.15,.15,.4,.1,60)),(D1+.2,(1.5,-4.1,1.15,.15,.4,.1,60)),(R2-.1,(X+.16,Y+.42,.24,X,Y,Z,32)),(DUR,(X-.03,Y+.27,.115,X,Y,Z,27))]
if __name__=='__main__' and sys.argv[1]=='times': json.dump(dict(TM,cuts=CUTS,names=[s for s,_ in CUT],a8=a('n8'),a9=a('n9'),a10=a('n10'),a10e=end('n10'),land=W('e1','cover')-.1,knee=W('e1','knees')-.35,e1=a('e1'),ind=W('n14','experts')-.1,sg=[a(f'n{i}')-.1 for i in range(15,22)],meet=a('n22')+.05,feet=W('n22','gold')-.1,sname=W('n12','south')-.1,full=W('n23','full')-.2,link=W('n23','link')-.1,subs=W('n24','subscribe')-.1,worth=W('n10','worth')-.1,weigh=W('n10','weighs')-.1,real=W('n8','real')-.3),open('times.json','w'))
H={}
SKY={'home':('lythwood_room',-129),'chest':('drachenfels_cellar',-133),'vault':('bank_vault',-155),'paris':('evening_road_01_puresky',0),'river':('river_rocks',0),'studio':('photo_studio_01',0),**{k:('kloofendal_48d_partly_cloudy_puresky',r) for k,r in (('mount',0),('rock',0),('deep',0),('tree',0))}}
EXP=dict(home=.55,chest=.75,vault=.7,paris=.45,globe=.25,core=.2,river=.95,mount=.4,rock=.2,soil=.25,chem=.3,deep=.25,tree=.4); STR=dict(mount=.9,rock=.8,deep=.9,tree=.9,home=1.,chest=1.1,vault=1.2,paris=1.,river=1.15)
def build(only=None):
    sc=reset(); H['sky']=sky(SKY); need=only or [s for s,_ in CUT]
    if 'home' in need: paris.stamps(); H['home']=homes.home(coll('home'),TM)
    if 'chest' in need: paris.stamps(); H['chest']=homes.chest(coll('chest'),TM)
    if 'vault' in need: paris.stamps(); H['vault']=homes.vault(coll('vault'),TM)
    if 'paris' in need: H['paris']=paris.build(coll('paris'))
    if 'globe' in need: H['globe']=globe.build(coll('globe'),paris.gold('goldE',.18,140,dent=.0003))
    if 'river' in need: H['river']=river.build(coll('river'),paris.gold('goldN',.20,9.,dent=.02)); H['rc']=rc(H['river']['spot'])
    H.update(land.build(need,coll))
    if 'core' in need: H['core']=planet.build(coll('core'),paris.gold('goldP',.20,40.,dent=.004))
def clear_lens(h,s):
    # flying gold goes round the camera, never through the lens (one frame full of gold looks like a flash)
    o=bpy.context.scene.camera; bpy.context.view_layer.update(); c=o.matrix_world.translation.copy(); M=o.matrix_world.to_3x3(); q=-(M@V((0,0,1))).normalized(); tn=math.tan(o.data.angle/2)*1.05; N={'home':.21,'vault':1.25}[s]
    L=[(f.o,f is h['hero']) for f in h['fl']]+[(x,False) for x in h.get('chain',[])]+([(h['pend'],False)] if 'pend' in h else [])
    for x,hero in L:
        if hero or x.hide_render: continue
        r=x.location-c; z=r.dot(q)
        if z>N or z<-N: continue
        e=r-q*z; l=e.length; d=max(x.dimensions)/2; w=1-sm((z-N*.45)/(N*.55)); want=max(z,0)*tn+d*1.25
        if l<want: n=e/l if l>1e-5 else (M@V((1,0,0))); x.location=c+q*z+n*lerp(l,want,w)
def state(t):
    i=seg(t); s=CUT[i][0]; sc=bpy.context.scene
    for c in ('home','chest','vault','paris','globe','river','core','mount','rock','soil','chem','deep','tree'):
        if c in bpy.data.collections: bpy.data.collections[c].hide_render=c!=s
    sc.view_settings.exposure=EXP[s]
    if s=='globe':
        la,lo,cl,co,d,f=herm(CAM[i],t); use_sky(H['sky'],None,.25); globe.state(H['globe'],t,TM); p=globe.ll(cl,co,d); camera(p,globe.ll(la,lo,{3:.35,5:.55+.45*S(TM['no']+.75,P2,t),7:1.06,9:.1}[i]),f); globe.aim_lights(H['globe'],p); return s
    if s=='core': k=herm(CAM[i],t); use_sky(H['sky'],None,.25); planet.state(H['core'],t,TM); camera(k[:3],k[3:6],k[6]); return s
    k=herm(H['rc'] if s=='river' else CAM[i],t); use_sky(H['sky'],'paris' if s in('soil','chem') else s,STR.get(s,.9)); d=(V(k[:3])-V(k[3:6])).length; foc=None; fs=0
    if s=='paris':
        paris.state(H['paris'],t,TM)
        if i==4: sc.view_settings.exposure=.45-.55*S(TM['build'][0],TM['build'][1],t)
        fs=5.6 if d<1.2 else 0
    elif s in ('mount','rock','soil','chem','deep','tree'):
        fs=dict(soil=5.6,chem=6.3,tree=7.).get(s,0)
        if s=='mount': setv(H['mount']['mat'],'gold',S(M1+.35,M1+1.1,t))
        if s=='deep': u=S(-.5,-3.5,k[2]); l=H['deep']['lamp']; l.location=(k[0]+1.3,k[1]-.3,k[2]+.9); l.rotation_mode='QUATERNION'; l.rotation_quaternion=(V((k[3],0,k[5]))-l.location).to_track_quat('-Z','Y'); l.data.energy=300*u*min(1,(d/3)**1.6)
        if s=='tree': m=H['tree']['leaf']; g=S(T1+.5,T1+1.1,t); setv(m,'show',g); setv(m,'glow',.15+.5*g*(1-S(T1+1.1,T1+1.9,t)))
    elif s=='river': river.state(H['river'],t); fs=7. if d<1.2 else 0
    else:
        h=homes.home_state(H[s],t) if s=='home' else homes.fly_state(H[s],t); H['hero']=V(h); fs={'home':5.6,'chest':5.,'vault':6.}[s]; q=(V(h)-V(k[:3])).dot((V(k[3:6])-V(k[:3])).normalized()); foc=min(max(q,{'home':.15,'chest':.6,'vault':1.}[s]),d*1.25)
    camera(k[:3],k[3:6],k[6],foc,fs)
    if s in ('home','vault'): clear_lens(H[s],s)
    return s
def overlay(t,s):       # what comp.py needs: places on the picture
    o=dict(t=t,s=s); h=paris.SIDE/2
    if s=='paris': o['cube']=[project(p) for p in ((-h,-h,0),(h,-h,0),(h,-h,2*h),(h,h,0),(-h,-h,2*h))]
    if s=='globe':
        cam=bpy.context.scene.camera.location; vis=lambda n,r:n.dot((cam-n*r).normalized())>.08
        o['col']=[(nm,tn,project(globe.ll(la,lo,1+tn*globe.HT+.05)),max(0,min(1,(t-t0)/1.15))) for (nm,la,lo,tn,_),t0 in zip(globe.COL,TM['col'])]; o['sa']=project(globe.ll(*globe.SA,1.38)); o['q']=[(project(globe.ll(la,lo,1.01)),vis(globe.ll(la,lo),1.)) for la,lo in globe.Q]
    if s=='river': p=H['river']['spot']; o['spot']=project(p)
    P={'mount':[(0,0,0)]*0,'rock':[(.05,-.12,1.02)],'soil':[(-.48+.32*i,.02*(i%2),.155) for i in range(4)],'chem':[((i-2)*.046,0,.207) for i in range(5)],'river':[(-2.3,.6,.35),(2.9,.6,.35)]}.get(s)
    if P: o['q']=[project(p) for p in P]
    if s=='mount': o['q']=[project(p) for p in H['mount']['peaks']]
    if s=='deep': o['z']=bpy.context.scene.camera.location.z
    o['i']=seg(t)
    if s in ('home','chest','vault'): o['hero']=project(H['hero']); o['fl']=H[s]['hero'].o.hide_render if s!='home' else False
    if s=='globe': o['paris']=project(globe.ll(*globe.PARIS,1.)); o['seg']=seg(t); o['gc']=project(H['globe']['guess'].location)
    return o
def render(t,path,rs,spp):
    sc=bpy.context.scene; s=state(t); sc.render.resolution_percentage=int(rs*100); sc.cycles.samples=max(1,round(spp*(.67 if s=='river' else 1))); sc.cycles.adaptive_threshold=.05; sc.cycles.seed=int(t*FPS)%1000; sc.render.filepath=path; json.dump(overlay(t,s),open(path[:-4]+'.json','w')); bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    import time; m=sys.argv[1]
    if m=='still':
        T=[float(x) for x in sys.argv[2].split(',')]; rs,spp=float(sys.argv[3]),int(sys.argv[4]); t0=time.time(); build(sorted({where(t) for t in T})); print('BUILD',round(time.time()-t0,1)); d=os.path.join(OUT,sys.argv[5]); os.makedirs(d,exist_ok=True)
        for t in T: t0=time.time(); render(t,f'{d}/{t:07.3f}.png',rs,spp); print('STILL',t,where(t),round(time.time()-t0,1),'s',flush=True)
    if m=='frames':
        a,b=int(sys.argv[2]),int(sys.argv[3]); build(sorted({where(f/FPS) for f in range(a,b)})); d=os.path.join(OUT,'frames'); os.makedirs(d,exist_ok=True)
        for f in range(a,b): t0=time.time(); render(f/FPS,f'{d}/{f:05d}.png',float(sys.argv[4]),int(sys.argv[5])); print('FRAME',f,round(time.time()-t0,1),flush=True)
    if m=='times': print(CUT,TM,DUR)
