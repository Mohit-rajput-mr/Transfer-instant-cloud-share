# set 5: the secret signs. Real mountains, a quartz vein, four soils, a soil test, a cut through the ground, leaves with gold in them.
from core import *
from PIL import Image
import urllib.request
N_=noise.noise
def dsp(t): a=np.asarray(Image.open(A('tex',t,'disp.jpg')).convert('L'),float)/255; return a-a.mean()
def smp(a,x,y): H,W=a.shape; u=(x%1)*W; v=((1-y)%1)*H; i,j=u.astype(int)%W,v.astype(int)%H; fu,fv=u%1,v%1; i2,j2=(i+1)%W,(j+1)%H; return (a[j,i]*(1-fu)+a[j,i2]*fu)*(1-fv)+(a[j2,i]*(1-fu)+a[j2,i2]*fu)*fv
def grid(name,P,mat,cl,cyc=False):      # P: (rows, columns, 3)
    ny,nx=P.shape[:2]; a=(np.arange(ny-1)[:,None]*nx+np.arange(nx-1)).ravel(); f=np.stack([a,a+1,a+nx+1,a+nx],1); me=bpy.data.meshes.new(name); me.vertices.add(nx*ny); me.vertices.foreach_set('co',P.astype(np.float32).ravel()); me.loops.add(len(f)*4); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(len(f))*4); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',[True]*len(f)); me.materials.append(mat); o=bpy.data.objects.new(name,me); cl.objects.link(o); return o
def nz(x,y,s=0.,k=1.): return np.vectorize(lambda a,b:N_(V((a*k,b*k,s))))(x,y)
def gold_bits(q,mask,scale=60.,thr=.20,vec=None):      # small metal grains inside a mask
    vo=q.n('TexVoronoi'); vo.inputs['Scale'].default_value=scale; 
    if vec is not None: q.l(vec,vo.inputs['Vector'])
    return q.math('MULTIPLY',q.math('LESS_THAN',vo.outputs[0],thr),mask)
# --- mountains: real heights (Monte Rosa, the Alps), 1 unit = 100 m
def heights():
    p=A('dem.npy')
    if os.path.exists(p): return np.load(p)
    import io; n=5; la,lo,z=45.93,7.83,13; k=2**z; X=int((lo+180)/360*k); Y=int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*k); H=np.zeros((256*n,256*n),np.float32)
    for j in range(n):
        for i in range(n): b=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{X+i-2}/{Y+j-2}.png',timeout=60).read(); a=np.asarray(Image.open(io.BytesIO(b)).convert('RGB'),float); H[j*256:j*256+256,i*256:i*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    np.save(p,H); return H
def peaks(D,d,n):      # three high points, far from each other
    Z=D.copy(); P=[]; Z[int(n*.72):]=0
    for _ in range(3): j,i=np.unravel_index(Z.argmax(),Z.shape); P.append(((i-n/2)*d,-(j-n/2)*d,D[j,i]/100+.6)); Z[max(0,j-110):j+110,max(0,i-110):i+110]=0
    return P
def mount(cl):
    from scipy.ndimage import gaussian_filter
    D=heights(); D=gaussian_filter(D,.7); n=len(D); d=.1331; c=(np.arange(n)-n/2)*d; X,Y=np.meshgrid(c,-c); q=NT('alps'); g=q.n('NewGeometry'); s=q.n('SeparateXYZ'); q.l(g.outputs['Position'],s.inputs[0]); z=s.outputs[2]; nn=q.n('SeparateXYZ'); q.l(g.outputs['Normal'],nn.inputs[0]); up=nn.outputs[2]
    def t(tex,sc): i=q.n('TexImage',image=img(A('tex',tex,'diff.jpg'))); i.projection='BOX'; i.projection_blend=.4; m=q.n('Mapping'); m.inputs['Scale'].default_value=(1/sc,)*3; q.l(g.outputs['Position'],m.inputs[0]); q.l(m.outputs[0],i.inputs[0]); return i.outputs[0]
    nA=q.noise(.35,8,.6,g.outputs['Position']); nB=q.noise(3.,8,.65,g.outputs['Position']); at=q.n('Attribute'); at.attribute_name='ridge'; rg=at.outputs['Fac']; wz=q.math('ADD',z,q.math('MULTIPLY',nA,7.)); st=q.math('FRACT',q.math('MULTIPLY',wz,.55)); tone=q.math('ADD',q.math('MULTIPLY',rg,.55),q.math('ADD',q.math('MULTIPLY',nB,.35),q.math('MULTIPLY',st,.14)),cl=True); rock=q.ramp(tone,[(.18,(.030,.024,.020)),(.45,(.115,.090,.072)),(.62,(.21,.165,.13)),(.85,(.36,.30,.25))]); rock=q.mix(.75,rock,q.mix(1.,q.mix(.5,t('rock_face_03',4.),t('rock_face_03',1.2)),(2.6,2.6,2.6),'MULTIPLY'),'MULTIPLY'); green=q.mix(nB,(.035,.055,.016),(.12,.13,.045))
    lo=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('SUBTRACT',q.math('ADD',z,q.math('MULTIPLY',nA,5.)),23.),4.,cl=True),cl=True); c0=q.mix(q.math('MULTIPLY',lo,q.math('MULTIPLY',q.math('SUBTRACT',up,.62),6.,cl=True)),rock,green)
    sn=q.math('MULTIPLY',q.math('DIVIDE',q.math('SUBTRACT',q.math('ADD',z,q.math('MULTIPLY',nB,9.)),39.),2.5,cl=True),q.math('MULTIPLY',q.math('SUBTRACT',q.math('ADD',up,q.math('MULTIPLY',nB,.3)),.84),6.,cl=True),cl=True); ve=q.math('SUBTRACT',1.,q.math('MULTIPLY',q.math('ABSOLUTE',q.math('SUBTRACT',q.noise(.085,7,.60,g.outputs['Position']),.5)),75.),cl=True); ve=q.math('MULTIPLY',ve,q.math('GREATER_THAN',q.noise(.11,2,.5,g.outputs['Position']),.44)); gb=gold_bits(q,q.math('GREATER_THAN',q.noise(.16,2,.5,g.outputs['Position']),.50),3.2,.17,g.outputs['Position']); ve=q.math('MULTIPLY',q.math('MAXIMUM',q.math('GREATER_THAN',ve,.35),gb),q.val('gold',0.)); gv=q.noise(5.,5,.6,g.outputs['Position']); q.set(Base_Color=q.mix(ve,q.mix(sn,c0,(.86,.89,.94)),q.mix(gv,(.55,.24,.03),(1.,.66,.20))),Metallic=ve,Emission_Color=(1.,.40,.03),Emission_Strength=q.math('MULTIPLY',ve,q.math('MULTIPLY',gv,.5)),Roughness=q.mix(ve,(.8,.8,.8),(.3,.3,.3)),Normal=q.bump(q.math('ADD',nB,q.noise(14.,6,.6,g.outputs['Position'])),1.,.22,None))
    cd=q.n('CameraData'); hz=q.math('SUBTRACT',1.,q.math('POWER',2.718,q.math('DIVIDE',cd.outputs['View Distance'],-900.))); em=q.n('Emission'); em.inputs[0].default_value=(.50,.60,.76,1); em.inputs[1].default_value=.5; mx=q.n('MixShader'); lp=q.n('LightPath'); q.l(q.math('MULTIPLY',hz,lp.outputs['Is Camera Ray']),mx.inputs[0]); q.l(q.b.outputs[0],mx.inputs[1]); q.l(em.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.o.inputs[0])
    from scipy.ndimage import zoom
    def part(name,x0,x1,y0,y1,k,hole=None):      # real heights + ridges and gullies that the 13 m map is too coarse for
        i0,i1=[int(np.clip(n/2+v/d,0,n-1)) for v in (x0,x1)]; j0,j1=[int(np.clip(n/2-v/d,0,n-1)) for v in (y1,y0)]; E=D[j0:j1+1,i0:i1+1]/100; E=zoom(E,k,order=1) if k>1 else E; E=gaussian_filter(E,.9*k) if k>1 else E; ny,nx=E.shape; xs=np.linspace(c[i0],c[i1],nx); ys=-np.linspace(c[j0],c[j1],ny); XX,YY=np.meshgrid(xs,ys); gy,gx=np.gradient(E); cell=(c[i1]-c[i0])/nx; sl=np.clip((np.hypot(gx,gy)/cell-.25)/.7,0,1); R_=np.zeros_like(E); amp=1.; tot=0
        for f in ((.22,.5,1.1,2.4,5.) if k>1 else (.22,.5)):
            wx=XX+.9*nz(XX,YY,f*9,.3); R_+=amp*(1-2.2*np.abs(nz(wx,YY+E*.5,f*3+1,f))); tot+=amp; amp*=.52
        R_=R_/tot; E=E+sl*(R_-.5)*3.0
        if hole: E=np.where((XX>hole[0])&(XX<hole[1])&(YY>hole[2])&(YY<hole[3]),E-4.,E)
        o=grid(name,np.stack([XX,YY,E],-1),q.m,cl); a_=o.data.attributes.new('ridge','FLOAT','POINT'); a_.data.foreach_set('value',np.clip(R_,0,1).astype(np.float32).ravel())
    part('alps',-28,64,-42,46,2); part('alpsFar',-85,85,-85,85,1,(-27,63,-41,45)); sun('sunM',-38,30,5.5,(1.,.84,.66),cl,.5); return dict(mat=q.m,peaks=peaks(D,d,n),h=lambda x,y:D[int(n/2-y/d),int(n/2+x/d)]/100)
# --- a cliff with a vein of white quartz and a little gold in it
def vein_mat(name,tex,tile,vein,gold=.17,scale=90.):      # vein(q,position) → 0..1
    q=pbr(name,tex,tile); pos=q.n('TexCoord').outputs['Object']; m=vein(q,pos); edge=q.math('MULTIPLY',q.math('MULTIPLY',m,q.math('SUBTRACT',1.,m)),4.); nq=q.noise(22.,6,.65,pos); crack=q.noise(60.,4,.7,pos)
    qz=q.mix(nq,(.86,.83,.77),(.44,.39,.33)); qz=q.mix(q.math('MULTIPLY',q.math('SUBTRACT',q.noise(9.,5,.6,pos),.50),5.,cl=True),qz,(.55,.27,.09)); c=q.mix(q.math('GREATER_THAN',m,.5),q.mix(q.math('MULTIPLY',edge,.8),q.c,(.42,.17,.05)),qz)
    zone=q.math('GREATER_THAN',q.noise(6.,3,.5,pos),.50); gb=gold_bits(q,q.math('MULTIPLY',q.math('GREATER_THAN',m,.62),zone),scale,gold,q.mix(.06,pos,q.noise(30.,3,.5,pos))); q.set(Base_Color=q.mix(gb,c,GOLD),Metallic=gb,Roughness=q.mix(gb,q.mix(m,q.r,q.math('ADD',.22,q.math('MULTIPLY',crack,.4))),(.22,.22,.22)),Normal=q.bump(q.math('MULTIPLY',crack,m),.5,.004,q.nm)); return q
def rock(cl):
    nx,ny=900,1160; x=np.linspace(-1.1,1.1,nx); z=np.linspace(-.45,2.35,ny); X,Z=np.meshgrid(x,z); D=dsp('rock_face_03'); path=lambda z:.05+.13*np.sin(z*3.1+.4)+.05*np.sin(z*8.3); w=.052+.022*np.sin(Z*6.+1)+.02*nz(X,Z,4.,5.); warp=.022*nz(X,Z,1.,11.)+.01*nz(X,Z,2.,30.); e=np.abs(X-path(Z)+warp); M=np.clip((w-e)/.012+.5,0,1); e2=np.abs(X+.34-.10*np.sin(Z*2.3)+warp*1.4); M=np.maximum(M,np.clip((.013-e2)/.006+.5,0,1)); Yd=.16*smp(D,X/1.5,Z/1.5)+.045*nz(X,Z,7.,2.3)+.02*M+.006*M*nz(X,Z,9.,45.)
    o=grid('cliff',np.stack([X,-Yd,Z],-1)[:,::1],None,cl); at=o.data.attributes.new('vein','FLOAT','POINT'); at.data.foreach_set('value',M.astype(np.float32).ravel())
    def v(q,pos): a=q.n('Attribute'); a.attribute_name='vein'; return a.outputs['Fac']
    o.data.materials.clear(); o.data.materials.append(vein_mat('cliffM','rock_face_03',1.5,v,.20,75.).m); sun('sunC',-118,42,5.5,(1.,.88,.72),cl,.5); return dict(vein=(float(path(np.array(1.0))),-.05,1.0))
# --- four soils on a table, then the same soils in test tubes
SOILS=(('dryS','ground_grey',(1.05,1.05,1.05)),('brnS','brown_mud_dry',(.62,.50,.40)),('ochS','brown_mud_dry',(1.55,1.0,.42)),('redS','red_laterite_soil_stones',(1.35,.72,.52)))
def heap(name,mat,cl,x,y,r,h,seed,D):
    n=230; u=np.linspace(-1,1,n); X,Y=np.meshgrid(u,u); R=np.hypot(X,Y); a=.10*nz(X,Y,seed,2.1); Z=h*np.clip(1-(R/(.80+a))**1.35,0,None)**.95; Z=Z+np.where(Z>0,1,0)*np.clip(Z/h*6,0,1)*(.11*h*nz(X,Y,seed+3,5.)+.05*h*nz(X,Y,seed+5,16.)+.14*h*smp(D,X*.45,Y*.45)); o=grid(name,np.stack([X*r,Y*r,Z-.0006],-1),mat,cl); o.location=(x,y,0); return Z
def soils(cl):
    tb=pbr('tblS','wood_table_001',1.1,box=False,tint=(1.05,1.15,1.2),rough=1.5); mesh('tbl',[(-4.,-2.,0),(4.,-2.,0),(4.,2.2,0),(-4.,2.2,0)],[(0,1,2,3)],tb.m,cl); R=random.Random(4); M=[]
    for i,(nm,tx,ti) in enumerate(SOILS):
        q=pbr(nm,tx,.30,tint=ti); M.append(q.m); x=-.48+.32*i; r,h=.155,.088+.012*(i==3); Z=heap('hp',q.m,cl,x,.02*(i%2),r,h,i*9+2,dsp(tx)); cr=[]
        for s in range(5):
            bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1.)
            for v in bm.verts: v.co*=1+.45*N_(v.co*1.4+V((s*5.,i,0)))
            me=bpy.data.meshes.new('cr'); bm.to_mesh(me); bm.free(); me.materials.append(q.m); cr.append(me)
        for k in range(420):
            a=R.uniform(0,6.28); d=abs(R.gauss(.78,.17)) if k%3 else R.random(); px,py=d*math.cos(a),d*math.sin(a); j,l=int((py+1)/2*229),int((px+1)/2*229); z=Z[j,l] if 0<=j<230 and 0<=l<230 else 0; s=R.choice((.0009,.0013,.0018,.0026,.004)) ; inst('c',R.choice(cr),cl,(x+px*r,.02*(i%2)+py*r,max(0,z)+s*.4),(R.random()*6,R.random()*6,0),s)
    sun('sunS',-62,33,5.,(1.,.86,.68),cl,.7); return M
def clear(q,c):
    lp=q.n('LightPath'); tr=q.n('BsdfTransparent'); tr.inputs[0].default_value=(*c,1); mx=q.n('MixShader'); q.l(q.math('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray']),mx.inputs[0]); q.l(q.b.outputs[0],mx.inputs[1]); q.l(tr.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.o.inputs[0])
def chem(cl,M):
    tb=pbr('tblC','wood_table_001',1.1,box=False,tint=(1.05,1.15,1.2),rough=1.5); mesh('tbl2',[(-4.,-2.,0),(4.,-2.,0),(4.,2.2,0),(-4.,2.2,0)],[(0,1,2,3)],tb.m,cl); gl=NT('tubeG'); gl.set(Base_Color=(.98,1.,1.),Roughness=0.,Transmission_Weight=1.,IOR=1.47); clear(gl,(.95,.97,.97)); wd=pbr('rackW','wood_table_001',.5,tint=(1.25,1.05,.85))
    def lathe(name,pr,mat,x,n=64):      # profile (r,z) turned round
        a=np.linspace(0,2*np.pi,n+1); P=np.array([[(r*math.cos(t),r*math.sin(t),z) for t in a] for r,z in pr]); o=grid(name,P,mat,cl); o.location=(x,0,0); return o
    r=.0125; H=.15; z0=.030; out=[(0.0001,z0)]+[(r*math.sin(t),z0+r-r*math.cos(t)) for t in np.linspace(.15,math.pi/2,14)]+[(r,z0+H),(r+.0014,z0+H+.0012),(r+.0004,z0+H+.0024)]; ri=r-.0011; inn=[(ri-.0004,z0+H+.0022),(ri,z0+H)]+[(ri*math.sin(t),z0+r-ri*math.cos(t)) for t in np.linspace(math.pi/2,.15,14)]+[(0.0001,z0+.0011)]; bub=random.Random(3); liq=[]
    col=((.90,.95,.97),(.86,.90,.80),(.98,.86,.42),(1.,.62,.10),(.93,.95,.93))
    for i in range(5):
        x=(i-2)*.046; lathe('tube',out+inn,gl.m,x); rl=ri-.00015; zs=z0+.020+.004*(i%3); zl=z0+.082+.006*((i*2)%3); so=NT(f'sed{i}'); so=pbr(f'sed{i}',SOILS[min(3,(i+1)%4)][1],.09,tint=SOILS[min(3,(i+1)%4)][2]); n=20; lathe('sed',[(rl*.995*math.sin(t),z0+r-rl*math.cos(t)) for t in np.linspace(.12,math.pi/2,10)]+[(rl*.995,zs),(rl*.6,zs+.0016),(.0001,zs+.0024)],so.m,x)
        L=NT(f'liq{i}'); L.set(Base_Color=col[i],Roughness=0.,Transmission_Weight=1.,IOR=1.33); clear(L,col[i]); lathe('liq',[(.0001,zs+.003),(rl*.55,zs+.0024),(rl*.97,zs+.0008),(rl*.97,zl+.0008),(rl*.9,zl),(.0001,zl-.0002)],L.m,x)
    for z in (.012,.118): 
        bm=bbox('rk',.262,.036,.010,.0015,wd.m,2); o=inst('rk',bm,cl,(0,0,z)) if z<.1 else None
    for sy in (-1,1): inst('bar',bbox('br',.262,.0045,.012,.0012,wd.m,2),cl,(0,sy*.0162,.112))
    for sx in (-1,1): inst('leg',bbox('lg',.010,.036,.118,.0015,wd.m,2),cl,(sx*.126,0,.059))
    for i,m in enumerate(M): heap('hb',m,cl,-.33+.22*i,.30+.04*(i%2),.13,.075,i*9+2,dsp(SOILS[i][1]))
    sun('sunK',152,30,5.,(1.,.88,.72),cl,.7); area=bpy.data.lights.new('kF','AREA'); area.energy=1.6; area.size=.5; o=bpy.data.objects.new('kF',area); cl.objects.link(o); o.location=(-.4,-.6,.5); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(V((0,0,.1))-o.location).to_track_quat('-Z','Y'); o.visible_camera=False
# --- a cut through the ground, 12 m deep: grass, black earth, brown, red, stone, quartz with gold
DEEP=-9.3
def deep(cl):
    D=dsp('excavated_soil_wall'); E=dsp('rock_face_03'); nx,ny=640,1750; x=np.linspace(-3.2,3.2,nx); z=np.linspace(-12.,.0,ny); X,Z=np.meshgrid(x,z); k=np.clip((-Z-6.6+.5*nz(X,Z,3.,.9))/.5,0,1); w=.16+.05*np.sin(X*3.); e=np.abs(Z-DEEP-.35*np.sin(X*1.25+.3)-.06*nz(X,Z,2.,5.)); M=np.clip((w-e)/.03+.5,0,1); Yd=(1-k)*(.26*smp(D,X/2.4,Z/2.4)+.05*nz(X,Z,1.,3.))+k*(.34*smp(E,X/2.2,Z/2.2)+.10*nz(X,Z,5.,1.3))+.04*M
    Yd+=-.25*np.clip(1+Z/.12,0,1)**2; o=grid('cut',np.stack([X,-Yd,Z],-1),None,cl); at=o.data.attributes.new('vein','FLOAT','POINT'); at.data.foreach_set('value',M.astype(np.float32).ravel()); ak=o.data.attributes.new('stone','FLOAT','POINT'); ak.data.foreach_set('value',k.astype(np.float32).ravel())
    def v(q,pos): a=q.n('Attribute'); a.attribute_name='vein'; return a.outputs['Fac']
    q=vein_mat('cutM','rock_face_03',2.2,v,.22,26.); bc=q.b.inputs['Base Color'].links[0].from_socket; ro=q.b.inputs['Roughness'].links[0].from_socket; e1=pbr('tmpE','excavated_soil_wall',2.4); pos=q.n('TexCoord').outputs['Object']; mp=q.n('Mapping'); mp.inputs['Scale'].default_value=(1/2.4,)*3; q.l(pos,mp.inputs[0]); tx=q.n('TexImage',image=img(A('tex','excavated_soil_wall','diff.jpg'))); tx.projection='BOX'; tx.projection_blend=.3; q.l(mp.outputs[0],tx.inputs[0]); s=q.n('SeparateXYZ'); q.l(pos,s.inputs[0]); dd=q.math('ADD',q.math('MULTIPLY',s.outputs[2],-1/12.),q.math('MULTIPLY',q.math('SUBTRACT',q.noise(.9,5,.6,pos),.5),.10))
    tint=q.ramp(dd,[(0.,(.22,.17,.13)),(.05,(.34,.25,.18)),(.10,(1.05,.80,.58)),(.24,(1.35,.98,.55)),(.36,(1.45,.66,.36)),(.52,(1.25,.52,.32)),(.60,(.9,.7,.6))]); so=q.mix(1.,tx.outputs[0],tint,'MULTIPLY'); a=q.n('Attribute'); a.attribute_name='stone'; q.set(Base_Color=q.mix(a.outputs['Fac'],so,bc),Roughness=q.mix(a.outputs['Fac'],(.95,.95,.95),ro)); o.data.materials.clear(); o.data.materials.append(q.m)
    R=random.Random(6); st=[o.data for o in lib('namaqualand_stones_01',['namaqualand_stones_01_c_LOD1','namaqualand_stones_01_d_LOD1','namaqualand_stones_01_e_LOD1'])]
    for i in range(520):
        x0,z0=R.uniform(-3.1,3.1),-R.uniform(.35,6.8); j,l=int((z0+12)/12*(ny-1)),int((x0+3.2)/6.4*(nx-1)); inst('sn',R.choice(st),cl,(x0,-Yd[j,l]+.01,z0),(R.random()*6,R.random()*6,R.random()*6),R.uniform(.35,1.7)*(1 if i%9 else 2.4))
    import paris,river; gm_=paris.gold('goldV',.24,30.,dent=.004); ng=[river.nugget(f'nv{i}',1.,i+3,gm_,.75) for i in range(6)]
    for i in range(150):
        x0=R.gauss(.1,.55) if i%3 else R.uniform(-3,3); z0=DEEP+.35*math.sin(x0*1.25+.3)+R.gauss(0,.07); j,l=int((z0+12)/12*(ny-1)),int((x0+3.2)/6.4*(nx-1))
        if 0<=l<nx and M[j,l]>.5: inst('ng',R.choice(ng),cl,(x0,-Yd[j,l]-.002,z0),(R.random()*6,R.random()*6,R.random()*6),R.choice((.008,.011,.015,.02,.03,.046)))
    top=pbr('topG','forrest_ground_01',1.6); nn=120; u=np.linspace(-3.2,3.2,nn); vv=np.linspace(-.05,9.,nn); XX,YY=np.meshgrid(u,vv); grid('turf',np.stack([XX*(1+YY*.6),YY+.22,.012+.05*nz(XX,YY,1.,1.2)],-1),top.m,cl); gm=lib('grass_medium_01',[f'grass_medium_01_tiny_{c}_LOD0' for c in 'def'])
    for i in range(3800): yy=abs(R.gauss(0,1.))*1.6; xx=R.uniform(-3.2,3.2)*(1+yy*.5); inst('gr',R.choice(gm).data,cl,(xx,yy+.14,.0),(R.uniform(-.25,.1) if yy<.15 else 0,0,R.uniform(0,6.28)),R.uniform(1.2,3.2))
    sun('sunD',-112,38,4.6,(1.,.88,.72),cl,.6); ar=bpy.data.lights.new('dL','AREA'); ar.energy=420; ar.size=2.; ar.color=(1.,.86,.66); lo=bpy.data.objects.new('dL',ar); cl.objects.link(lo); lo.visible_camera=False; lo.visible_glossy=False; return dict(lamp=lo)
# --- leaves with specks of gold
def leaf_mesh(L_,w,mat,seed,nu=90,nv=25):
    u=np.linspace(0,1,nu); v=np.linspace(-1,1,nv); U,Vv=np.meshgrid(u,v,indexing='ij'); W_=w*np.sin(np.pi*np.clip(U,0,1)**.72)**.85*(1-.12*U)+.0006; cu=.16*L_*np.sin(U*1.9+seed)*(U); X=Vv*W_+cu; Z=-U*L_; Y=.10*w*Vv**2*3+.05*L_*np.sin(U*2.6+seed*2)+.0005*np.sin(U*31+Vv*5)*abs(Vv); P=np.stack([X,Y,Z],-1); me_o=grid('lf',P,mat,bpy.context.scene.collection); me=me_o.data; bpy.data.objects.remove(me_o); uv=me.uv_layers.new(name='uv'); vi=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); q=np.stack([Vv,U],-1).reshape(-1,2)[vi]; uv.data.foreach_set('uv',q.astype(np.float32).ravel()); return me
def leafmat(name,gold):
    q=NT(name); uv=q.n('UVMap'); uv.uv_map='uv'; s=q.n('SeparateXYZ'); q.l(uv.outputs[0],s.inputs[0]); v,u=s.outputs[0],s.outputs[1]; av=q.math('ABSOLUTE',v); mid=q.math('SUBTRACT',1.,q.math('DIVIDE',av,.045),cl=True); wv=q.math('ADD',q.math('MULTIPLY',u,34.),q.math('MULTIPLY',av,-7.)); side=q.math('POWER',q.math('ABSOLUTE',q.math('SINE',q.math('MULTIPLY',wv,3.1416))),.5); side=q.math('SUBTRACT',1.,q.math('MULTIPLY',side,2.6),cl=True)
    cm=q.n('CombineXYZ'); q.l(q.math('MULTIPLY',v,1.),cm.inputs[0]); q.l(q.math('MULTIPLY',u,8.),cm.inputs[1]); cell=q.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); cell.inputs['Scale'].default_value=16.; q.l(cm.outputs[0],cell.inputs['Vector']); net=q.math('SUBTRACT',1.,q.math('DIVIDE',cell.outputs[0],.07),cl=True); ve=q.math('MAXIMUM',mid,q.math('MAXIMUM',q.math('MULTIPLY',side,.75),q.math('MULTIPLY',net,.35)))
    c=q.mix(q.noise(3.,4,.5,cm.outputs[0]),(.10,.19,.055),(.20,.27,.09)); c=q.mix(q.math('MULTIPLY',ve,.75),c,(.50,.52,.24)); c=q.mix(q.math('MULTIPLY',q.math('SUBTRACT',av,.93),12.,cl=True),c,(.42,.16,.08)); tl=q.n('BsdfTranslucent'); q.l(q.mix(1.,c,(2.2,2.3,1.1),'MULTIPLY'),tl.inputs[0]); q.set(Roughness=.38,Base_Color=c,Normal=q.bump(ve,.5,.0006)); mx=q.n('MixShader'); mx.inputs[0].default_value=.5; q.l(q.b.outputs[0],mx.inputs[1]); q.l(tl.outputs[0],mx.inputs[2]); out=mx.outputs[0]
    if gold:
        cv=q.n('TexVoronoi'); cv.inputs['Scale'].default_value=8.; q.l(cm.outputs[0],cv.inputs['Vector']); on=q.math('GREATER_THAN',q.noise(5.,2,.5,cm.outputs[0]),.50); gb=q.math('MULTIPLY',q.math('LESS_THAN',cv.outputs[0],.22),on); g=q.n('BsdfPrincipled'); g.inputs['Base Color'].default_value=(*GOLD,1); g.inputs['Metallic'].default_value=1.; g.inputs['Roughness'].default_value=.25; g.inputs['Emission Color'].default_value=(1.,.55,.10,1); q.l(q.math('MULTIPLY',q.val('glow',0.),2.4),g.inputs['Emission Strength']); m2=q.n('MixShader'); q.l(q.math('MULTIPLY',gb,q.val('show',0.)),m2.inputs[0]); q.l(out,m2.inputs[1]); q.l(g.outputs[0],m2.inputs[2]); out=m2.outputs[0]
    q.l(out,q.o.inputs[0]); return q.m
def tree(cl):
    R=random.Random(8); hm=leafmat('leafH',True); lm=leafmat('leafN',False); hero=inst('hero',leaf_mesh(.13,.0125,hm,.4),cl,(0,0,.065),(0.05,.10,.12)); ms=[leaf_mesh(R.uniform(.10,.16),R.uniform(.009,.014),lm,s*.9) for s in range(7)]; bk=pbr('eucB','eucalyptus_bark',.5); tw=NT('twig'); tw.set(Base_Color=(.24,.10,.06),Roughness=.6); segs=[]
    for k in range(46):       # twigs with hanging leaves, in front of and behind the hero
        d=R.choice((R.uniform(.05,.16),R.uniform(.16,.55),R.uniform(.5,1.2))); x=R.uniform(-.10,.10)*(1+d*5); z=R.uniform(-.05,.20)*(1+d*2.5)+.10; 
        if abs(x)<.03 and d<.10: x+=.06*(1 if x>0 else -1)
        p=V((x,d,z)); q=p+V((R.uniform(-.09,.09),R.uniform(-.02,.03),-.10)); segs.append((p,q,.0022))
        for j in range(8): c=p.lerp(q,j/8+.06); inst('lf',R.choice(ms),cl,c,(R.gauss(0,.35),R.gauss(0,.55),R.uniform(0,6.28)),R.uniform(.75,1.15))
    segs.append((V((0,0,.066)),V((.012,.012,.115)),.0016)); segs.append((V((.012,.012,.115)),V((-.10,.05,.20)),.0028)); beams('tw',segs,tw.m,cl)
    for i,(x,z,r) in enumerate(((.045,.085,.9),(-.05,.09,1.),(.07,.03,.95))): inst('lf',ms[i],cl,(x,.035+.02*i,z),(.1,.25*(-1)**i,.6*i),r)
    a=np.linspace(0,2*np.pi,90); zz=np.linspace(-1.2,1.8,160); AA,ZZ=np.meshgrid(a,zz); r=.17+.012*np.sin(ZZ*2)+.008*nz(AA,ZZ,1.,2.); grid('trunk',np.stack([.33+r*np.cos(AA),.95+r*np.sin(AA),ZZ],-1),bk.m,cl); sun('sunT',62,30,6.,(1.,.90,.68),cl,.6); return dict(leaf=hm)
def build(need,C):
    H={}
    if 'mount' in need: H['mount']=mount(C('mount'))
    if 'rock' in need: H['rock']=rock(C('rock'))
    if 'soil' in need or 'chem' in need:
        M=soils(C('soil'))
        if 'chem' in need: chem(C('chem'),M)
    if 'deep' in need: H['deep']=deep(C('deep'))
    if 'tree' in need: H['tree']=tree(C('tree'))
    return H
