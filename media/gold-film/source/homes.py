# the opening: gold leaves a home, a treasure chest and a bank vault, and flies away to one place. Metres; camera looks along +y.
from core import *
import paris
AWAY=V((.05,3.4,.80))
def disc(cl,tex,scale,r,z,tint,name):       # floor under the set that melts into the photographed room
    q=pbr(name,tex,scale,tint=tint); g=q.n('NewGeometry').outputs['Position']; l=q.n('VectorMath',operation='LENGTH'); q.l(g,l.inputs[0]); a=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('SUBTRACT',l.outputs['Value'],r*.45),r*.5,cl=True),cl=True); q.set(Alpha=a); mesh(name,[(-r,-r,z),(r,-r,z),(r,r,z),(-r,r,z)],[(0,1,2,3)],q.m,cl)
def area(name,loc,tgt,size,e,rgb,cl):
    d=bpy.data.lights.new(name,'AREA'); d.energy=e; d.size=size; d.color=rgb; o=bpy.data.objects.new(name,d); cl.objects.link(o); o.location=loc; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(V(tgt)-V(loc)).to_track_quat('-Z','Y'); o.visible_camera=False; return o
class Fly:       # one object: rests, trembles, rises, then is pulled away faster and faster
    def __init__(s,o,p,q,t0,R,rise=.18,wait=.9,to=AWAY,acc=5.,spin=5.): s.o=o; s.p=V(p); s.q=Quaternion(q); s.t0=t0; s.rise=rise*R.uniform(.7,1.35); s.w=wait; s.to=V(to)+V((R.gauss(0,.16),R.gauss(0,.1),R.gauss(0,.13))); s.acc=acc; s.ax=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(); s.sp=R.uniform(.5,1)*spin; s.ph=R.uniform(0,6.28); o.rotation_mode='QUATERNION'
    def set(s,t):
        u=t-s.t0
        if getattr(s,'hid',0) and u<=0: s.o.hide_render=True; return
        if u<=0: s.o.location=s.p; s.o.rotation_quaternion=s.q; s.o.hide_render=False; return
        k=sm(u/s.w); p=s.p+V((.012*math.sin(u*3+s.ph)*k,.012*math.cos(u*2.6+s.ph)*k,s.rise*k)); a=max(0,u-s.w*.75); d=s.to-p; L_=d.length; m=.5*s.acc*a*a+.08*a; f=min(1.,m/L_); s.o.hide_render=f>=.995; p=p+d*f+V((0,0,.22*math.sin(math.pi*f))); s.o.location=p; s.o.rotation_quaternion=Quaternion(s.ax,s.sp*(u*u/(u+.5)))@s.q
def gem(cl,c):
    q=NT('diamond'); q.set(Base_Color=(1,1,1),Roughness=0.,Transmission_Weight=1.,IOR=2.2); n=8; vs=[(0,0,-.0032)]
    for r,z,o in ((.0034,0,0),(.0034,.0004,0),(.0019,.0017,.5)): vs+=[(r*math.cos((i+o)*2*math.pi/n),r*math.sin((i+o)*2*math.pi/n),z) for i in range(n)]
    fs=[(0,1+(i+1)%n,1+i) for i in range(n)]
    for k in range(2): a,b=1+k*n,1+(k+1)*n; fs+=[(a+i,a+(i+1)%n,b+(i+1)%n,b+i) for i in range(n)]
    fs.append(tuple(1+2*n+i for i in range(n))); me=bpy.data.meshes.new('gem'); me.from_pydata(vs,[],fs); me.materials.append(q.m); return me
def tube(rmaj,rmin,m,sq=1.,n=96,k=16,wob=0.):
    vs=[];fs=[]
    for i in range(n):
        a=i*2*math.pi/n
        for j in range(k): u=j*2*math.pi/k; r=rmaj+rmin*math.cos(u)*(1+wob*math.sin(a*24+u*2)); vs.append((r*math.cos(a),r*math.sin(a),rmin*sq*math.sin(u)*(1+wob*math.sin(a*24+u*2))))
    for i in range(n):
        for j in range(k): fs.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k))
    me=bpy.data.meshes.new('tube'); me.from_pydata(vs,[],fs); me.materials.append(m); me.polygons.foreach_set('use_smooth',[True]*len(fs)); return me
def home(cl,T):
    R=random.Random(3); H=dict(fl=[]); g=paris.gold('gHome',.10,120,dent=.00008); top=pbr('tabletop','wood_table_001',1.1,tint=(.62,.45,.34),rough=.7).m; inst('table',bbox('table',1.5,.95,.04,.008,top),cl,(0,.16,-.02))
    fr=lib('standing_picture_frame_01',['standing_picture_frame_01'])[0].data; inst('frame',fr,cl,(.24,.42,0),(0,0,-.45)); bw=lib('wooden_bowl_01',['wooden_bowl_01'])[0].data; inst('bowl',bw,cl,(-.15,.27,0)); vz=lib('brass_vase_01',['brass_vase_01'])[0].data
    cloth=pbr('cloth','velour_velvet',.35,tint=(.42,.05,.07)).m; nx,ny=110,80; vs=[]; fs=[]       # a soft velvet cloth: flat under the jewels, folds towards the edge
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx*2-1,j/ny*2-1; e=max(abs(u),abs(v)); f=sm((e-.5)/.5); w=.5+.5*math.sin(9*u+5*v+2*math.sin(4*v)); w2=.5+.5*math.sin(-6*u+11*v+1.5*math.sin(5*u)); vs.append((u*.205*(1+.05*math.sin(5*v+1)),.035+v*.15*(1+.06*math.sin(4*u)),.0028+f*(.016*w**3+.011*w2**4)*(1-.75*sm((e-.93)/.07))))
    for j in range(ny):
        for i in range(nx): q_=j*(nx+1)+i; fs.append((q_,q_+1,q_+nx+2,q_+nx+1))
    co=mesh('cloth',vs,fs,cloth,cl,True); co.modifiers.new('s','SOLIDIFY').thickness=.0016
    band=tube(.0098,.00125,g,1.5); t0=T['lift']; z=.004
    def add(me,p,rot,dt,sc=1.,**k): o=inst('j',me,cl,sc=sc); f=Fly(o,p,Euler(rot).to_quaternion(),t0+dt*2.6,R,**k); H['fl'].append(f); return f
    hero=add(band,(0,-.045,z+.0019),(0,0,.4),0,rise=.085,wait=1.1,acc=6.,spin=2.2); hero.rise=.085; H['hero']=hero; gm=inst('gem',gem(cl,0),cl); gm.parent=hero.o; gm.location=(.0118,0,0); gm.rotation_euler=(0,math.pi/2,0); st=inst('set',tube(.0031,.0005,g,1.5,24,8),cl); st.parent=hero.o; st.location=(.0112,0,0); st.rotation_euler=(0,math.pi/2,0)
    for i,(x,y) in enumerate(((.045,-.02),(.062,.018),(-.052,-.028))): add(tube(.0092+.0004*i,(.0011,.0016,.0008)[i],g,(1.,1.8,1.)[i]),(x,y,z+.002),(0,0,i),.12+.1*i)
    for i,(x,y) in enumerate(((.10,.06),(.108,.066),(-.115,.045))): add(tube(.031,(.0026,.0018,.0032)[i],g,1.,160,16,(.16,0,.1)[i]),(x,y,z+.003+.005*(i==1)),(.04*i,.03,i),.25+.1*i,spin=3.)
    for i in range(2): add(tube(.011,.0009,g),(-.085+.03*i,-.005-.02*i,z+.001),(.1,0,i),.2+.08*i)
    lk=tube(.0021,.00042,g,1.,20,8); N=150; H['chain']=[]      # a necklace: real links, each turned a quarter from the last
    def crv(u): a=u*2*math.pi; return V((.075*math.cos(a)*(1+.12*math.sin(3*a)),.045*math.sin(a)*(1+.1*math.cos(2*a))+.065,z+.0016))
    for i in range(N): o=inst('lk',lk,cl); o.rotation_mode='QUATERNION'; o.scale=(1.5,1,1); H['chain'].append(o)
    H['crv']=crv; H['t0']=t0+.15; pd=NT('ruby'); pd.set(Base_Color=(.55,.005,.02),Roughness=.03,Transmission_Weight=.7,IOR=1.77); H['pend']=inst('pend',bbox('pend',.011,.011,.006,.0026,g),cl); H['pend'].rotation_mode='QUATERNION'; ru=inst('ruby',bbox('ruby',.0076,.0076,.004,.0018,pd.m),cl,(0,0,.003)); ru.parent=H['pend']
    cm=paris.coin_mesh(paris.gold('gHc',.17,90,os.path.join(OUT,'stamp_coin.png')))
    for i in range(9): add(cm,(-.088+.011*(i%3)+.004*i%.01,.075+.012*(i//3),z+.0015+.0029*(i//3)),(R.gauss(0,.05),R.gauss(0,.05),i),.3+.07*(8-i),spin=7.)
    for i in range(46): a=R.uniform(0,6.28); r=R.uniform(0,.07); add(R.choice([band,tube(.03,.002,g)]) if i%4 else tube(.03,.0024,g,1.,120,12,.12),(-.15+r*math.cos(a),.27+r*math.sin(a),.035+.011*(i%6)),(R.uniform(-.5,.5),R.uniform(-.5,.5),0),.1+R.random()*1.45,rise=.15)
    for i in range(150):      # more gold from the other rooms, past the camera and out of the window
        me=R.choice([tube(.0098,.00125,g,1.5,64,10),tube(.030,.0021,g,1.,90,10,.12),tube(.0105,.0016,g,1.8,64,10),cm]) if i>3 else tube(.031,.0026,g,1.,160,16,.16); f=add(me,(R.gauss(0,.10),-.40-R.random()*.1,R.uniform(.03,.24)),(R.uniform(0,3),R.uniform(0,3),0),0,rise=.02,wait=.25,acc=1.,spin=5.); f.t0=T['lift']+.9+R.random()*3.0; f.hid=1
    area('keyH',(-.7,-.5,.9),(0,0,0),.5,9,(1,.86,.68),cl); area('rimH',(.8,.9,.7),(0,0,0),.4,7,(.9,.95,1),cl); return H
def home_state(H,t):
    for f in H['fl']: f.set(t)
    n=len(H['chain']); u=t-H['t0']; P=[]
    for i in range(n+1):
        k=i/n; p=H['crv'](k); v=max(0,u-.5-.9*k); l=.12*sm(v/.9); p=p+V((.006*math.sin(v*5+k*14)*sm(v/.5),.006*math.cos(v*4+k*11)*sm(v/.5),l)); a=max(0,v-.75); d=AWAY-p; f=min(1,(2.6*a*a+.05*a)/d.length); P.append(p+d*f+V((0,0,.2*math.sin(math.pi*f))))
    for i,o in enumerate(H['chain']): d=P[i+1]-P[i]; o.location=(P[i]+P[i+1])/2; o.rotation_quaternion=d.to_track_quat('X','Z')@Quaternion((1,0,0),math.pi/2*(i%2)+.35); o.hide_render=(P[i]-AWAY).length<.1
    i=n//4*3; d=P[i+1]-P[i]; o=H['pend']; o.location=P[i]+V((0,-.009,.0005)); o.rotation_quaternion=Quaternion((1,0,0),.9*sm((u-.5-.9*.75)/.8)); return H['hero'].o.location
def chest(cl,T):
    R=random.Random(6); H=dict(fl=[]); pr=['treasure_chest_'+x for x in ('bottom','lid','lock','handle_left','handle_right')]; O=dict(zip(pr,lib('treasure_chest',pr))); bpy.context.view_layer.update()
    for n,o in O.items():
        o.parent=None; cl.objects.link(o)
    lid=O['treasure_chest_lid']; H['dbg']=[(n,tuple(round(x,3) for x in o.location),[round(x,2) for x in o.dimensions],[tuple(round(c,2) for c in b) for b in (o.bound_box[0],o.bound_box[6])]) for n,o in O.items()]; lid.rotation_mode='XYZ'; lid.rotation_euler=(lid.rotation_euler[0]-math.radians(104),0,0); O['treasure_chest_lock'].hide_render=True
    disc(cl,'gravel_floor_02',1.6,2.6,0,(.55,.48,.46),'dirt'); g=paris.gold('gChest',.17,90,os.path.join(OUT,'stamp_coin.png')); me=paris.coin_mesh(g); K=1000; T0=T['c2']+.05
    for i in range(K):
        x,y=R.uniform(-.40,.40),R.uniform(-.19,.19); lay=i/K; h=.345+.105*(1-(x/.44)**2)*(1-(y/.24)**2)+.05*lay; q=Euler((R.gauss(0,.33),R.gauss(0,.33),R.uniform(0,6.28))).to_quaternion(); o=inst('cn',me,cl,sc=1.45); H['fl'].append(Fly(o,(x,y,h),q,T0+.15+(1-lay)*2.1+R.uniform(-.1,.15),R,rise=.34,wait=.55,to=(.1,4.6,1.7),acc=9.,spin=9.))
    for i in range(70): a=R.uniform(0,6.28); r=R.uniform(.42,.85); x,y=r*math.cos(a)*1.2,-abs(r*math.sin(a))*.7-.27; o=inst('cn',me,cl); H['fl'].append(Fly(o,(x,y,.003),Euler((R.gauss(0,.06),R.gauss(0,.06),R.uniform(0,6.28))).to_quaternion(),T0+R.uniform(0,1.1),R,rise=.4,wait=.55,to=(.1,4.6,1.7),acc=9.,spin=8.))
    h=inst('cn',me,cl); f=Fly(h,(.10,-.30,.02),Euler((1.2,0,.3)).to_quaternion(),T0-.5,R,rise=.50,wait=.75,to=(.1,4.6,1.7),acc=2.2,spin=2.); f.rise=.50; H['fl'].append(f); H['hero']=f; area('keyC',(-1.1,-1.2,1.5),(0,0,.3),.7,75,(1,.84,.62),cl); return H
def vault(cl,T):
    R=random.Random(9); H=dict(fl=[]); g=paris.gold('gVault',.17,22,os.path.join(OUT,'stamp_bar.png'),dent=.0006); me=bbox('big',.25,.078,.036,.0035,g,3)
    for v in me.vertices:
        if v.co.z>0: v.co.x*=.93; v.co.y*=.80
    sh=lib('steel_frame_shelves_01',['steel_frame_shelves_01'])[0]; co=np.array([v.co for v in sh.data.vertices]); zz=np.round(co[:,2],2); H['dbg']=(co.min(0).round(2).tolist(),co.max(0).round(2).tolist(),sorted({float(z) for z in zz}))
    from mathutils.bvhtree import BVHTree
    bv=BVHTree.FromPolygons([v.co for v in sh.data.vertices],[tuple(p.vertices) for p in sh.data.polygons]); lev=[]; z=co[:,2].max()+.1
    for _ in range(30):
        h=bv.ray_cast(V((.03,.03,z)),V((0,0,-1)))
        if not h[0]: break
        if h[1].z>.5 : lev.append(h[0].z)
        z=h[0].z-.004
    lev=[l for i,l in enumerate(lev) if i==0 or lev[i-1]-l>.12]; H['lev']=lev; T0=T['c3']+.02; disc(cl,'concrete_pavers',50.,4.,0,(.62,.62,.6),'vfloor')
    for X,Y,rz in ((-1.02,.55,.0),(.12,.55,.0),(1.26,.55,0.),(-1.5,-.75,math.pi/2),(1.72,-.75,-math.pi/2)):
        inst('shelf',sh.data,cl,(X,Y,0),(0,0,rz)); M=Matrix.Translation((X,Y,0))@Matrix.Rotation(rz,4,'Z')
        for l in lev:
            for k in range(R.choice((3,4,4))):
                for a in range(3):
                    for b in range(4):
                        if k>1 and R.random()<.12: continue
                        p=M@V((-.34+a*.30+(k%2)*.02,-.135+b*.088,l+.019+k*.037)); o=inst('bar',me,cl); d=(3-k)*.0; H['fl'].append(Fly(o,p,Quaternion((0,0,1),rz+R.gauss(0,.02)),T0+.1+(3-k)*.33+R.uniform(0,.5),R,rise=.05,wait=.4,to=(.1,-4.2,2.3) if b<2 else (.1,-4.4,1.9),acc=8.,spin=2.2))
    o=inst('bar',me,cl); f=Fly(o,(.10,-.25,1.02),Euler((.75,.12,.25)).to_quaternion(),T0-.9,R,rise=.14,wait=1.,to=(.1,-4.2,2.2),acc=1.2,spin=.7); f.rise=.14; H['fl'].append(f); H['hero']=f; area('keyV',(-.9,-1.9,2.5),(0,.2,1.),.7,60,(1,.95,.86),cl); return H
def fly_state(H,t):
    for f in H['fl']: f.set(t)
    return H['hero'].o.location
