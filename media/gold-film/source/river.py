# set 3: a mountain stream. Water flows to +y; behind the big boulder it is calm, and that is where the gold lies.
from core import *
from PIL import Image
from mathutils.bvhtree import BVHTree
EDDY=(.28,1.92); P_=noise.noise
def hbase(x,y):
    c=.7*math.sin(y*.16)+.3*math.sin(y*.37+1); a=abs(x-c); b=-.34+.10*P_(V((x*.5,y*.35,3.)))
    bank=clamp((a-2.9)/2.6); h=b+(1.05+.5*P_(V((x*.3,y*.2,9.))))*sm(bank)+max(0,a-5.2)*.16
    e=math.hypot((x-EDDY[0])/1.1,(y-EDDY[1])/1.0); h+=.13*math.exp(-e*e*1.3); return h+.05*P_(V((x*1.7,y*1.7,1.)))
def dispmap(t,k=1): a=np.asarray(Image.open(A('tex',t,'disp.jpg')).convert('L'),float)/255; return a-a.mean()
def smp(a,x,y): H,W=a.shape; u=(x%1)*W; v=((1-y)%1)*H; i,j=u.astype(int)%W,v.astype(int)%H; fu,fv=u%1,v%1; i2,j2=(i+1)%W,(j+1)%H; return (a[j,i]*(1-fu)+a[j,i2]*fu)*(1-fv)+(a[j2,i]*(1-fu)+a[j2,i2]*fu)*fv
def terrain(name,x0,x1,y0,y1,d,mat,cl,D,tile,amp,hole=None,base=None):
    nx,ny=int((x1-x0)/d),int((y1-y0)/d); X,Y=np.meshgrid(np.linspace(x0,x1,nx+1),np.linspace(y0,y1,ny+1)); gx,gy=np.meshgrid(np.linspace(x0,x1,max(8,int((x1-x0)/.15))+1),np.linspace(y0,y1,max(8,int((y1-y0)/.15))+1)); gh=np.vectorize(hbase)(gx,gy)
    from scipy.ndimage import map_coordinates
    Z=map_coordinates(gh,[(Y-y0)/(y1-y0)*(gh.shape[0]-1),(X-x0)/(x1-x0)*(gh.shape[1]-1)],order=1)+smp(D,X/tile,Y/tile)*amp
    if hole: Z=np.where((X>hole[0]+.08)&(X<hole[1]-.08)&(Y>hole[2]+.08)&(Y<hole[3]-.08),Z-.5,Z)
    vs=np.stack([X,Y,Z],-1).reshape(-1,3); a=(np.arange(ny)[:,None]*(nx+1)+np.arange(nx)).ravel(); fs=np.stack([a,a+1,a+nx+2,a+nx+1],1); me=bpy.data.meshes.new(name); me.from_pydata(vs.tolist(),[],fs.tolist()); me.materials.append(mat); me.polygons.foreach_set('use_smooth',[True]*len(fs)); o=bpy.data.objects.new(name,me); cl.objects.link(o); return o,BVHTree.FromPolygons(vs.tolist(),fs.tolist())
def bedmat(name,tex,tile,bank):
    q=pbr(name,tex,tile,box=False); c=q.c; z=q.n('SeparateXYZ'); q.l(q.n('NewGeometry').outputs['Position'],z.inputs[0]); h=z.outputs[2]
    w=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('SUBTRACT',h,.03),.09,cl=True),cl=True); c=q.mix(w,c,q.mix(1.,c,(.50,.46,.40),'MULTIPLY'))
    # sunlight focused by the ripples: moving bright net on the bed, under water only
    tc=q.n('TexCoord').outputs['Object']; W=q.val('time'); mp=q.n('Mapping'); mp.inputs['Scale'].default_value=(1,.8,1); q.l(tc,mp.inputs[0]); nz=q.n('TexNoise',noise_dimensions='4D'); nz.inputs['Scale'].default_value=2.2; q.l(mp.outputs[0],nz.inputs['Vector']); q.l(q.math('MULTIPLY',W,.55),nz.inputs['W']); ad=q.n('MixRGB'); ad.blend_type='ADD'; ad.inputs[0].default_value=.35; q.l(mp.outputs[0],ad.inputs[1]); q.l(nz.outputs[1],ad.inputs[2])
    vo=q.n('TexVoronoi',voronoi_dimensions='4D',feature='SMOOTH_F1'); vo.inputs['Scale'].default_value=6.5; vo.inputs['Smoothness'].default_value=.35; q.l(ad.outputs[0],vo.inputs['Vector']); q.l(q.math('MULTIPLY',W,.5),vo.inputs['W']); ca=q.math('POWER',q.math('MULTIPLY',vo.outputs[0],1.35),3.2); uw=q.math('LESS_THAN',h,-.01)
    if bank:
        f=q.n('TexImage',image=img(A('tex','forrest_ground_01','diff.jpg'))); m2=q.n('Mapping'); m2.inputs['Scale'].default_value=(.5,.5,.5); q.l(tc,m2.inputs[0]); q.l(m2.outputs[0],f.inputs[0]); g=q.math('MULTIPLY',q.math('SUBTRACT',q.math('ADD',h,q.math('MULTIPLY',q.noise(1.3,5,.6,tc),.5)),.50),5.,cl=True); c=q.mix(g,c,q.mix(1.,f.outputs[0],(.75,.95,.50),'MULTIPLY'))
    k=q.math('ADD',1.,q.math('MULTIPLY',q.math('MULTIPLY',ca,uw),1.1)); cm=q.n('VectorMath',operation='SCALE'); q.l(c,cm.inputs[0]); q.l(k,cm.inputs['Scale']); q.set(Base_Color=cm.outputs[0],Roughness=q.math('SUBTRACT',q.r,q.math('MULTIPLY',w,.45),cl=True)); return q
def water(cl):
    q=NT('water'); geo=q.n('NewGeometry').outputs['Position']; W=q.val('time'); sp=q.n('SeparateXYZ'); q.l(geo,sp.inputs[0]); x,y=sp.outputs[0],sp.outputs[1]
    ex=q.math('DIVIDE',q.math('SUBTRACT',x,EDDY[0]),1.25); ey=q.math('DIVIDE',q.math('SUBTRACT',y,EDDY[1]+.15),1.5); calm=q.math('SUBTRACT',1.,q.math('ADD',q.math('MULTIPLY',ex,ex),q.math('MULTIPLY',ey,ey)),cl=True); calm=q.math('POWER',calm,.5); amp=q.math('SUBTRACT',1.,q.math('MULTIPLY',calm,.86))
    def flow(sp_,sx,sy,sc,det):
        cb=q.n('CombineXYZ'); q.l(q.math('MULTIPLY',x,sx),cb.inputs[0]); q.l(q.math('MULTIPLY',q.math('SUBTRACT',y,q.math('MULTIPLY',W,sp_)),sy),cb.inputs[1]); q.l(q.math('MULTIPLY',W,.35),cb.inputs[2]); return q.noise(sc,det,.55,cb.outputs[0])
    a=flow(.9,1.,.34,1.5,2); b=flow(1.25,1.3,.5,4.2,2); c=flow(.5,1.,.9,9.,1); h=q.math('ADD',q.math('ADD',a,q.math('MULTIPLY',b,.26)),q.math('MULTIPLY',c,.05)); h=q.math('MULTIPLY',h,amp)
    nr=q.bump(h,1.,.075); g=q.n('BsdfGlass'); g.inputs['Color'].default_value=(.90,.97,.95,1); g.inputs['Roughness'].default_value=0.; g.inputs['IOR'].default_value=1.333; q.l(nr,g.inputs['Normal'])
    # foam where fast water breaks on the boulder, and thin streaks
    dx=q.math('DIVIDE',x,1.45); dy=q.math('DIVIDE',q.math('ADD',y,.35),1.5); r=q.math('SQRT',q.math('ADD',q.math('MULTIPLY',dx,dx),q.math('MULTIPLY',dy,dy))); ring=q.math('SUBTRACT',1.,q.math('MULTIPLY',q.math('ABSOLUTE',q.math('SUBTRACT',r,.94)),5.),cl=True); up=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('ADD',y,.4),1.1,cl=True),cl=True); fn=flow(1.1,1.,.6,5.,8); fo=q.math('MULTIPLY',q.math('MULTIPLY',ring,up),q.math('MULTIPLY',q.math('SUBTRACT',fn,.53,cl=True),5.,cl=True))
    fb=q.n('BsdfDiffuse'); fb.inputs[0].default_value=(.9,.94,.95,1); mf=q.n('MixShader'); q.l(q.math('MULTIPLY',fo,.8),mf.inputs[0]); q.l(g.outputs[0],mf.inputs[1]); q.l(fb.outputs[0],mf.inputs[2])
    lp=q.n('LightPath'); tr=q.n('BsdfTransparent'); tr.inputs[0].default_value=(.93,.97,.96,1); mx=q.n('MixShader'); q.l(q.math('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray']),mx.inputs[0]); q.l(mf.outputs[0],mx.inputs[1]); q.l(tr.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.o.inputs[0])
    o=mesh('water',[(-9,-26,0),(9,-26,0),(9,60,0),(-9,60,0)],[(0,1,2,3)],q.m,cl); return q.m
def nugget(name,r,seed,mat,flatk=.6):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=1.); o=V((seed*7.3,seed*3.1,seed))
    for v in bm.verts:
        d=v.co.normalized(); h=1+.42*noise.noise(d*1.3+o)+.26*noise.noise(d*3.1+o)+.13*abs(noise.noise(d*7.+o))+.05*noise.noise(d*17.+o); v.co=V((d.x*h,d.y*h*.8,d.z*h*flatk))*r
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); return me
def build(cl,gold):
    H={}; R=random.Random(12); D=dispmap('ganges_river_pebbles'); m1=bedmat('bedN','ganges_river_pebbles',1.1,0); m2=bedmat('bedF','ganges_river_pebbles',2.6,1); H['mats']=[m1.m,m2.m]
    near,bv=terrain('near',-1.6,2.6,-.4,4.4,.0085,m1.m,cl,D,1.1,.055); far,bf=terrain('farbed',-15,15,-16,44,.07,m2.m,cl,D,2.6,.11,hole=(-1.6,2.6,-.4,4.4)); W=water(cl); H['mats'].append(W)
    def drop(x,y):
        for b in (bv,bf):
            h=b.ray_cast(V((x,y,20)),V((0,0,-1)))
            if h[0] and not (b is bf and -1.6<x<2.6 and -.4<y<4.4): return h[0],h[1]
        return V((x,y,0)),V((0,0,1))
    hero=lib('namaqualand_boulder_04',['namaqualand_boulder_04_LOD0'])[0].data; inst('hero',hero,cl,(0,-.1,-.62),(0,0,2.1),1.04)
    def wetline(me):       # rocks are dark and shiny up to just above the water
        for mt in me.materials:
            t=mt.node_tree; b=next((n for n in t.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if not b or not b.inputs['Base Color'].links: continue
            s=b.inputs['Base Color'].links[0].from_socket; g=t.nodes.new('ShaderNodeNewGeometry'); z=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'],z.inputs[0]); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.05; mr.inputs[2].default_value=.17; mr.inputs[3].default_value=1; mr.inputs[4].default_value=0; t.links.new(z.outputs[2],mr.inputs[0]); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; t.links.new(mr.outputs[0],mx.inputs['Factor']); t.links.new(s,mx.inputs['A']); mx.inputs['B'].default_value=(.42,.38,.34,1); t.links.new(mx.outputs['Result'],b.inputs['Base Color'])
    for mt in hero.materials:      # a quieter stone: less orange lichen
        t=mt.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); s=b.inputs['Base Color'].links[0].from_socket; hs=t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=.38; hs.inputs['Value'].default_value=.8; t.links.new(s,hs.inputs['Color']); t.links.new(hs.outputs[0],b.inputs['Base Color'])
    wetline(hero); rocks=[o.data for o in lib('rock_moss_set_01',[f'rock_moss_set_01_rock0{i}' for i in range(1,7)])+lib('rock_moss_set_02',['rock_moss_set_02_rock07','rock_moss_set_02_rock10','rock_moss_set_02_rock11','rock_moss_set_02_rock13'])]; done=set()
    for me in rocks:
        for mt in list(me.materials):
            if mt.name in done: me.materials.clear; continue
            done.add(mt.name)
    wetline(rocks[0]); wetline(rocks[-1]); b2=lib('namaqualand_boulder_02',['namaqualand_boulder_02_LOD1'])[0].data; b5=lib('namaqualand_boulder_05',['namaqualand_boulder_05_LOD1'])[0].data; wetline(b2); wetline(b5)
    for i in range(95):
        y=R.uniform(-14,40); sd=R.choice((-1,1)); c=.7*math.sin(y*.16)+.3*math.sin(y*.37+1); x=c+sd*(3.1+abs(R.gauss(0,1.5))); k=R.uniform(.25,.75) if y<8 else R.uniform(.4,1.2); p,_=drop(x,y); inst('rk',R.choice(rocks+[b2,b5]),cl,(x,y,p.z-.16*k),(R.uniform(-.2,.2),R.uniform(-.2,.2),R.uniform(0,6.28)),k)
    for x,y,k,me in ((-2.2,1.6,.5,b2),(2.5,-2.6,.55,b5),(-1.9,-3.4,.42,rocks[2]),(1.9,6.2,.8,b2),(-1.6,8.,.7,hero),(2.6,11,.7,hero),(-.6,13.5,.5,b5),(-2.7,-1.2,.45,b5)): p,_=drop(x,y); inst('rk',me,cl,(x,y,p.z-.05),(0,0,R.uniform(0,6.28)),k)
    st=[o.data for o in lib('namaqualand_stones_01',['namaqualand_stones_01_c_LOD1','namaqualand_stones_01_d_LOD1','namaqualand_stones_01_e_LOD1'])]
    for me in st[:1]: wetline(me)
    for i in range(1100):
        if i<420: x,y=R.uniform(-1.3,2.3),R.uniform(.9,4.1); k=R.uniform(.25,.95)
        else: x,y=R.uniform(-5,5),R.uniform(-11,12); k=R.uniform(.5,2.2)
        if math.hypot(x-EDDY[0],y-EDDY[1])<.17 and i<420: k*=.35
        if math.hypot(x-EDDY[0],y-EDDY[1])<.07: continue
        p,n=drop(x,y); inst('st',R.choice(st),cl,p+V((0,0,-.012*k)),(R.uniform(-.5,.5),R.uniform(-.5,.5),R.uniform(0,6.28)),k)
    # banks: trees, ferns, grass
    fir=lib('fir_tree_01',['fir_tree_01_LOD1']) if 0 else None; T=lib('island_tree_02',['island_tree_02_LOD1'])[0].data; U=lib('tree_small_02',['tree_small_02_LOD1'])[0].data; F=[o.data for o in lib('fern_02',['fern_02_a','fern_02_b','fern_02_c','fern_02_d'])]
    for i in range(70):
        y=R.uniform(-8,44); sd=R.choice((-1,1)); x=sd*(7.5+abs(R.gauss(0,3.5))); x=max(-14.5,min(14.5,x)); p,_=drop(x,y); me,k=(T,R.uniform(1.2,2.2)) if R.random()<.45 else (U,R.uniform(.9,1.8)); inst('tr',me,cl,p-V((0,0,.1)),(0,0,R.uniform(0,6.28)),k)
    for i in range(900):
        y=R.uniform(-10,26); sd=R.choice((-1,1)); x=sd*(4.6+abs(R.gauss(0,2.2))); p,_=drop(x,y)
        if p.z<.22 or abs(x)>14: continue
        inst('fe',R.choice(F),cl,p-V((0,0,.02)),(0,0,R.uniform(0,6.28)),R.uniform(.5,1.25))
    gm=[x for x in bpy.data.libraries] and lib('grass_medium_01',[f'grass_medium_01_tiny_{c}_LOD0' for c in 'def'])
    for i in range(4200):
        y=R.uniform(-9,14); sd=R.choice((-1,1)); x=sd*(3.9+abs(R.gauss(0,2.4))); p,_=drop(x,y)
        if p.z<.16 or abs(x)>14: continue
        inst('gr',R.choice(gm).data,cl,p,(0,0,R.uniform(0,6.28)),R.uniform(1.6,4.))
    # the gold: nuggets and flakes settled between the stones, flat side down
    N=[nugget('ng',1.,s,gold,.55+.1*(s%3)) for s in range(1,7)]; H['gold']=[]
    for dx,dy,r,i in ((0,0,.0165,0),(.036,.012,.0098,1),(-.031,.018,.0085,2),(.010,-.034,.0076,3),(-.048,-.018,.0058,4),(.058,-.026,.0060,5),(.016,.040,.0056,1),(-.018,.046,.0044,4),(.072,.030,.0042,3),(-.066,.022,.0040,0)): p,n=drop(EDDY[0]+dx,EDDY[1]+dy); q=inst('ng',N[i],cl,p+V((0,0,r*.38)),(R.uniform(-.3,.3),R.uniform(-.3,.3),R.uniform(0,6.28)),r); H['gold'].append(q)
    for i in range(950):
        a=R.uniform(0,6.28); d=abs(R.gauss(0,.065))+(.18*R.random() if i%4==0 else 0); x,y=EDDY[0]+d*math.cos(a),EDDY[1]+d*math.sin(a)*1.3; p,n=drop(x,y); r=R.choice([.0009,.0013,.0018,.0024,.0032]); o=inst('fl',N[i%6],cl,p+n*r*.15,(0,0,0),(r,r*R.uniform(.6,1),r*.28)); o.rotation_mode='QUATERNION'; o.rotation_quaternion=n.to_track_quat('Z','Y')@Quaternion((0,0,1),R.uniform(0,6.28))
    sun('sunR',118,58,7.5,(1.,.90,.74),cl,.5); H['spot']=drop(*EDDY)[0]; return H
def state(H,t):
    for m in H['mats']: setv(m,'time',t)
