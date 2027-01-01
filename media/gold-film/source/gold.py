# The gold film. state(t) sets everything from t alone.   gold.py still t1,t2,.. rs samples out.jpg cols | frames a b rs samples
from core import *
import paris,globe,river
ST=json.load(open('script.json')); J=json.load(open('vo/lines.json')) if os.path.exists('vo/lines.json') else None; FPS=float(os.environ.get('FILM_FPS',30))
L={l['key']:l for l in J['lines']}; at=lambda k:L[k]['at']; end=lambda k:at(k)+L[k]['dur']; DUR=J['duration']
def W(k,w,n=0): return at(k)+[q[1] for q in L[k]['show'] if q[0].lower().strip('.,?!-').startswith(w)][n]
a2,e2,a3,a4,e4,a5,a6,a7,a8,a9,a10,a11=at('g2'),end('g2'),at('g3'),at('g4'),end('g4'),at('g5'),at('g6'),at('g7'),at('g8'),at('g9'),at('g10'),at('g11')
CUT=[('paris',0),('globe',a5-.45),('river',a7-.35),('globe',W('g10','which')-.25),('river',a11-.25)]; C1,C2,C3,C4=[c[1] for c in CUT[1:]]
TM=dict(build=(4.6,W('g2','melt')+.25),away=a3+2,melt=(W('g2','melt')+.35,e2+.1),col=(W('g5','china')-.1,W('g5','russia')-.1,W('g5','australia')-.1),sa=W('g6','south')-.9,third=W('g6','third')-.1,q=(C3+a9)/2); TM['sa']=min(TM['sa'],W('g6','third')-.75)
where=lambda t:[s for s,c in CUT if t>=c-1e-6][-1]
HP=paris.HEAP
PC=[(0,(.24,-14.80,.20,0,-14.39,.055,46)),(2.6,(.06,-14.90,.22,0,-14.39,.075,46)),(4.5,(-.35,-15.35,.50,0,-14.2,.14,50)),(6.4,(-1.6,-18.6,1.3,0,-12.,2.6,60)),(a2+1.,(-4.5,-26.,2.6,0,-11.,7.5,66)),(e2,(-7.,-31.,3.2,0,-11.,10.5,68)),(a3+.55,(-7.5,-35.,3.6,0,-8.,12.,68)),(a3+2.9,(6.,-178.,7.,0,0,106.,64)),(a4+.3,(26.,-172.,10.,0,0,98.,62)),(e4-.2,(52.,-92.,13.,1.,0,20.,58)),(C1+.3,(56.,-84.,14.,1.,0,18.,56))]
gk=lambda la,lo,cl,co,d,f:(la,lo,cl,co,d,f)
GC=[(C1,gk(18,85,2,70,4.4,34)),(TM['col'][0]+.3,gk(36,102,-10,88,3.5,30)),(TM['col'][1]+.5,gk(57,99,4,84,3.5,31)),(TM['col'][2]+.6,gk(-22,133,-52,104,3.5,31)),(a6+.2,gk(-23,126,-54,98,3.6,31)),(TM['sa']+.45,gk(-22,27,-46,8,3.4,29)),(C2+.3,gk(-21,27,-41,3,3.0,29))]
GQ=[(C3,gk(10,-150,12,-150,4.1,34)),(C4+.3,gk(4,-50,10,-40,4.1,34))]
e9=end('g9')
def rc(x):
    X,Y,Z=x[0],x[1],x[2]+.042      # water lifts what lies under it: aim a little above the gold
    return [(C2,(-.9,-9.5,1.25,-.1,0,.25,64)),(a8+.2,(-.2,-6.6,1.05,0,0,.3,62)),(a9-.3,(1.9,-3.4,1.15,.1,0,.25,60)),(W('g9','behind')+.1,(2.9,.3,1.25,.25,1.1,0.,58)),(W('g9','water'),(1.55,3.1,.95,X,Y,Z,42)),(e9+.1,(X+.15,Y+.37,.20,X,Y,Z,31)),(a10+1.2,(X+.12,Y+.33,.17,X,Y,Z,30)),(C3+.3,(X+.11,Y+.32,.16,X,Y,Z,30)),(C4,(X-.16,Y+.33,.17,X,Y,Z,31)),(DUR,(X-.03,Y+.27,.115,X,Y,Z,27))]
H={}
def build(only=None):
    sc=reset(); H['sky']=sky({'paris':('evening_road_01_puresky',0),'river':('river_rocks',0),'studio':('photo_studio_01',0)}); g=paris.gold('goldG',.16,900,dent=.00004)
    need=only or ('paris','globe','river')
    if 'paris' in need: H['paris']=paris.build(coll('paris'))
    if 'globe' in need: H['globe']=globe.build(coll('globe'),paris.gold('goldE',.18,140,dent=.0003))
    if 'river' in need: H['river']=river.build(coll('river'),paris.gold('goldN',.20,9.,dent=.02)); H['rc']=rc(H['river']['spot'])
def state(t):
    s=where(t); sc=bpy.context.scene
    for c in ('paris','globe','river'):
        if c in bpy.data.collections: bpy.data.collections[c].hide_render=c!=s
    if s=='paris':
        k=herm(PC,t); use_sky(H['sky'],'paris',1.0); sc.view_settings.exposure=.45; paris.state(H['paris'],t,TM); d=(V(k[:3])-V(k[3:6])).length; camera(k[:3],k[3:6],k[6],fstop=5.6 if t<5 else 0)
    elif s=='globe':
        la,lo,cl,co,d,f=herm(GC if t<C2 else GQ,t); use_sky(H['sky'],None,.25); sc.view_settings.exposure=.25; globe.state(H['globe'],t,TM); p=globe.ll(cl,co,d); camera(p,globe.ll(la,lo,1.06 if t<C2 else .1),f); globe.aim_lights(H['globe'],p)
    else:
        k=herm(H['rc'],t); use_sky(H['sky'],'river',1.15); sc.view_settings.exposure=.95; river.state(H['river'],t); d=(V(k[:3])-V(k[3:6])).length; camera(k[:3],k[3:6],k[6],fstop=7. if d<1.2 else 0)
    return s
def overlay(t,s):       # what comp.py needs: places on the picture
    o=dict(t=t,s=s); h=paris.SIDE/2
    if s=='paris': o['cube']=[project(p) for p in ((-h,-h,0),(h,-h,0),(h,-h,2*h),(h,h,0),(-h,-h,2*h))]
    if s=='globe':
        cam=bpy.context.scene.camera.location; vis=lambda n,r:n.dot((cam-n*r).normalized())>.08
        o['col']=[(nm,tn,project(globe.ll(la,lo,1+tn*globe.HT+.05)),max(0,min(1,(t-t0)/1.15))) for (nm,la,lo,tn,_),t0 in zip(globe.COL,TM['col'])]; o['sa']=project(globe.ll(*globe.SA,1.38)); o['q']=[(project(globe.ll(la,lo,1.01)),vis(globe.ll(la,lo),1.)) for la,lo in globe.Q]
    if s=='river': p=H['river']['spot']; o['spot']=project(p)
    return o
def render(t,path,rs,spp):
    sc=bpy.context.scene; s=state(t); sc.render.resolution_percentage=int(rs*100); sc.cycles.samples=spp; sc.cycles.seed=int(t*FPS)%1000; sc.render.filepath=path; json.dump(overlay(t,s),open(path[:-4]+'.json','w')); bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    import time; m=sys.argv[1]
    if m=='still':
        T=[float(x) for x in sys.argv[2].split(',')]; rs,spp=float(sys.argv[3]),int(sys.argv[4]); t0=time.time(); build(sorted({where(t) for t in T})); print('BUILD',round(time.time()-t0,1)); d=os.path.join(OUT,sys.argv[5]); os.makedirs(d,exist_ok=True)
        for t in T: t0=time.time(); render(t,f'{d}/{t:07.3f}.png',rs,spp); print('STILL',t,where(t),round(time.time()-t0,1),'s',flush=True)
    if m=='frames':
        a,b=int(sys.argv[2]),int(sys.argv[3]); build(sorted({where(f/FPS) for f in range(a,b)})); d=os.path.join(OUT,'frames'); os.makedirs(d,exist_ok=True)
        for f in range(a,b): t0=time.time(); render(f/FPS,f'{d}/{f:05d}.png',float(sys.argv[4]),int(sys.argv[5])); print('FRAME',f,round(time.time()-t0,1),flush=True)
    if m=='times': print(CUT,TM,DUR)
