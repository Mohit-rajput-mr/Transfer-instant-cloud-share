# set 1: the heap, the cube that is all the gold ever mined (22.5 m), the Eiffel Tower around it. Metres, origin = centre of the tower.
from core import *
from PIL import Image,ImageDraw,ImageFont
SIDE=22.5; HEAP=V((0,-14.4,0)); NB=12; B=SIDE/NB
def font(sz): return ImageFont.truetype(os.path.join(ROOT,'archivo.ttf'),sz)
def stamps():
    p=os.path.join(OUT,'stamp_bar.png'); q=os.path.join(OUT,'stamp_coin.png')
    im=Image.new('L',(1024,512),128); d=ImageDraw.Draw(im); d.rounded_rectangle((36,36,988,476),40,outline=70,width=10)
    for y,s,z in ((170,'ORBI',150),(290,'FINE GOLD',84),(380,'999.9   1 kg',70)): d.text((512,y),s,font=font(z),fill=50,anchor='mm',stroke_width=2,stroke_fill=50)
    im.save(p); c=Image.new('L',(512,512),110); d=ImageDraw.Draw(c); d.ellipse((6,6,506,506),outline=215,width=20); d.ellipse((120,120,392,392),outline=190,width=6)
    for i in range(72): a=i*math.pi/36; d.ellipse((256+222*math.cos(a)-5,256+222*math.sin(a)-5,256+222*math.cos(a)+5,256+222*math.sin(a)+5),fill=200)
    for i in range(12): a=i*math.pi/6; d.line((256+125*math.cos(a),256+125*math.sin(a),256+175*math.cos(a),256+175*math.sin(a)),fill=190,width=9)
    pts=[(256+(112 if i%2==0 else 46)*math.sin(i*math.pi/5),256-(112 if i%2==0 else 46)*math.cos(i*math.pi/5)) for i in range(10)]; d.polygon(pts,fill=225); c.save(q); return p,q
def gold(name,rough=.2,scratch=60.,stamp=None,tint=GOLD,dent=.0004):
    q=NT(name); tc=q.n('TexCoord').outputs['Object']; f=q.noise(scratch,6,.7,tc); g=q.noise(scratch*.18,3,.5,tc); q.set(Base_Color=q.mix(g,tint,tuple(x*.86 for x in tint)),Metallic=1.,Roughness=q.math('ADD',q.math('MULTIPLY',f,.22),rough-.1)); h=q.bump(f,.25,dent)
    if stamp: t=q.n('TexImage',image=img(stamp,True)); q.l(q.n('UVMap').outputs[0],t.inputs[0]); h=q.bump(t.outputs[0],.9,.0011,h)
    q.set(Normal=h); return q.m
def coin_mesh(mat):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,radius1=.0165,radius2=.0165,depth=.0028,segments=72); bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-6],offset=.0004,segments=2,affect='EDGES'); ul=bm.loops.layers.uv.new('uv')
    for f in bm.faces:
        f.smooth=True
        for lp in f.loops: lp[ul].uv=(lp.vert.co.x/.033+.5,lp.vert.co.y/.033+.5)
    cm=bpy.data.meshes.new('coin'); bm.to_mesh(cm); bm.free(); cm.materials.append(mat); return cm
def profile(z): return float(np.interp(z,[0,57.6,115.7,150,190,240,276,300],[62.5,34.,18.7,13.6,10.,7.,5.2,4.6])),float(np.interp(z,[0,57.6,115.7,190,300],[25,15.5,10.6,9.8,9.2]))
def tower(cl):
    q=NT('iron'); tc=q.n('TexCoord').outputs['Object']; n=q.noise(.6,5,.6,tc); q.set(Base_Color=q.mix(n,(.16,.095,.055),(.235,.15,.09)),Roughness=.55,Metallic=.15); m=q.m; G=[]
    lev=[0,7.5,15,22.5,30,37.5,45,51.5,57.6]+[57.6+x*58.1/9 for x in range(1,10)]
    def leg(sx,sy,z):
        o,w=profile(z); return [(sx*o,sy*o,z),(sx*(o-w),sy*o,z),(sx*(o-w),sy*(o-w),z),(sx*o,sy*(o-w),z)]
    def face(a,b,c,d,w):        # lattice girder panel a-b below, d-c above: X of thin double members
        a,b,c,d=map(V,(a,b,c,d)); G.append((a,c,w)); G.append((b,d,w)); G.append((d,c,w*1.2)); e=(a+d)/2; f=(b+c)/2; G.append((e,f,w*.8)); m_=(a+b+c+d)/4
        for p,r in ((a,e),(b,f),(d,e),(c,f)): G.append(((p+r)/2,(p+m_)/2,w*.5))
        for p,r in ((a,b),(c,d)): h=(p+r)/2; G.append((h,(p+m_)/2,w*.5)); G.append((h,(r+m_)/2,w*.5))
    for sx in (1,-1):
        for sy in (1,-1):
            for a,b in zip(lev,lev[1:]):
                P,Q=leg(sx,sy,a),leg(sx,sy,b)
                for i in range(4): G.append((P[i],Q[i],1.15 if a<57 else .85)); j=(i+1)%4; face(P[i],P[j],Q[j],Q[i],.5 if a<57 else .36)
    up=[115.7+x*(190-115.7)/9 for x in range(10)]
    for a,b in zip(up,up[1:]):      # the four legs grow together
        for sx in (1,-1):
            for sy in (1,-1):
                P,Q=leg(sx,sy,a),leg(sx,sy,b)
                for i in range(4): G.append((P[i],Q[i],.7)); j=(i+1)%4; face(P[i],P[j],Q[j],Q[i],.28)
    up=[190+x*(276-190)/14 for x in range(15)]
    for a,b in zip(up,up[1:]):
        o,_=profile(a); u,_=profile(b); P=[(o,o,a),(-o,o,a),(-o,-o,a),(o,-o,a)]; Q=[(u,u,b),(-u,u,b),(-u,-u,b),(u,-u,b)]
        for i in range(4): G.append((P[i],Q[i],.9)); j=(i+1)%4; face(P[i],P[j],Q[j],Q[i],.3)
    def deck(z,h,hw,th):     # platform: a lattice belt, a slab, a railing
        C=[(hw,hw),(-hw,hw),(-hw,-hw),(hw,-hw)]; n=int(hw*2/3.2)
        for i in range(4):
            a,b=V((*C[i],0)),V((*C[(i+1)%4],0))
            for zz,w in ((z-h,1.),(z,1.3),(z+1.3,.18)): G.append((a+V((0,0,zz)),b+V((0,0,zz)),w))
            for k in range(n):
                p,r=a.lerp(b,k/n),a.lerp(b,(k+1)/n); lo,hi=V((0,0,z-h)),V((0,0,z)); G.append((p+lo,r+hi,.28)); G.append((r+lo,p+hi,.28)); G.append((p+lo,p+hi+V((0,0,1.3)),.3))
        s=bbox('slab',hw*2,hw*2,.8,0,m); o=inst('slab',s,cl,(0,0,z))
        if hw>30:       # the first floor is a ring: open in the middle
            bpy.data.objects.remove(o)
            for sx,sy,lx,ly in ((0,1,hw*2,11),(0,-1,hw*2,11),(1,0,11,hw*2-22),(-1,0,11,hw*2-22)): inst('slab',bbox('slab',lx,ly,.8,0,m),cl,(sx*(hw-5.5),sy*(hw-5.5),z))
    deck(57.6,5.2,35.4,0); deck(115.7,3.6,20.,0); deck(276,3.,8.2,0); inst('cabin',bbox('cabin',11,11,5,.3,m),cl,(0,0,279.5)); inst('dome',bbox('dome',6,6,10,1.5,m),cl,(0,0,287))
    G.append(((0,0,290),(0,0,312),1.8)); G.append(((0,0,312),(0,0,330),.7))
    for k in range(4):       # the big decorative arches under the first floor
        R=Matrix.Rotation(k*math.pi/2,3,'Z'); N=44; r0,r1=37.5,41.5; y=lambda z:profile(z)[0]+.3; z0=11.
        P=[];Q=[]
        for i in range(N+1):
            a=math.pi*i/N; pz=lambda r:z0+(r-r0)+math.sin(a)*(51.-z0-4)/37.5*r0
            for L_,r in ((P,r0),(Q,r1)): zz=z0+math.sin(a)*(r*.93); L_.append(R@V((math.cos(a)*r,-y(zz),zz)))
        for i in range(N): G+= [(P[i],P[i+1],.8),(Q[i],Q[i+1],.8),(P[i],Q[i+1],.3),(Q[i],P[i+1],.3),(P[i],Q[i],.3)]
    beams('tower',G,m,cl)
    st=pbr('pedestal','concrete_pavers',6.,tint=(.9,.82,.7)).m
    for sx in (1,-1):
        for sy in (1,-1):
            for dx in (0,1):
                for dy in (0,1): inst('ped',bbox('ped',6,6,4,.35,st),cl,(sx*(62.5-dx*25),sy*(62.5-dy*25),.9))
def facade():
    p=os.path.join(OUT,'facade.png'); W,H=768,1024; im=Image.new('RGB',(W,H),(203,188,160)); d=ImageDraw.Draw(im); R=random.Random(2)
    d.rectangle((0,0,W,150),fill=(86,92,102))
    for f in range(6):
        y=150+f*140 if f else 30
        for c in range(6):
            x=34+c*124
            if f==0: d.rectangle((x+12,y+20,x+62,y+105),fill=(196,188,170)); d.rectangle((x+20,y+28,x+54,y+100),fill=(44,52,62)); continue
            d.rectangle((x-6,y+12,x+80,y+124),fill=(216,202,176)); k=R.choice([(38,44,54),(52,60,70),(30,34,42),(90,92,92)]); d.rectangle((x+6,y+22,x+68,y+124),fill=k); d.line((x+37,y+22,x+37,y+124),fill=(210,205,195),width=4)
            if f in (1,4): d.rectangle((x-14,y+92,x+88,y+126),outline=(30,30,32),width=3); [d.line((x-14+i*8,y+92,x-14+i*8,y+126),fill=(30,30,32),width=2) for i in range(13)]
        d.rectangle((0,y+128,W,y+138),fill=(176,160,132))
    im.save(p); return p
def build(cl):
    b,c=stamps(); H={}
    # ground
    inst('plaza',bbox('pl',150,900,.1,0,pbr('pave','concrete_pavers',3.2,tint=(1.,.95,.88),rough=.85).m),cl,(0,-200,-.05)); mesh('far',[(-4000,-4000,-.08),(4000,-4000,-.08),(4000,4000,-.08),(-4000,4000,-.08)],[(0,1,2,3)],pbr('street','concrete_pavers',9.,tint=(.42,.41,.40)).m,cl); inst('park',bbox('pk',940,1120,.05,0,pbr('grav','forrest_ground_01',7.,tint=(.50,.66,.30)).m),cl,(0,95,-.0501))
    gr=pbr('lawn','forrest_ground_01',4.,tint=(.45,.72,.25)).m
    for sx in (1,-1): inst('lawn',bbox('lw',70,420,.12,0,gr),cl,(sx*112,300,-.03)); inst('lawn',bbox('lw',60,420,.16,0,gr),cl,(sx*66,-295,-.02)); inst('kerb',bbox('kb',61,421,.1,0,pbr('kerb','concrete_pavers',6.).m),cl,(sx*66,-295,-.01))
    tower(cl)
    # trees: rows that leave the camera's lane free
    T=lib('island_tree_02',['island_tree_02_LOD1'])[0].data; U=lib('tree_small_02',['tree_small_02_LOD1'])[0].data; R=random.Random(5)
    spots=[(sx*(92+R.uniform(0,45)),y+R.uniform(-3,3)) for sx in (1,-1) for y in range(-40,420,11)]+[(x+R.uniform(-4,4),R.uniform(118,150)) for x in range(-88,90,9) if abs(x)>20]+[(sx*(80+R.uniform(0,90)),-R.uniform(40,120)) for sx in (-1,) for _ in range(22)]+[(sx*(104+R.uniform(0,26)),y+R.uniform(-3,3)) for sx in (1,-1) for y in range(-400,-84,10)]
    while len(spots)<1100:
        x,y=R.uniform(-420,420),R.uniform(-420,620)
        if abs(x)>80 and not(abs(x)<98 and y<-80) and not(77<abs(x)<147 and 90<y<510): spots.append((x,y))
    for x,y in spots: me,k=(T,R.uniform(3.6,5.)) if R.random()<.6 else (U,R.uniform(2.6,3.6)); inst('tree',me,cl,(x,y,-.1),(0,0,R.uniform(0,6.28)),k)
    q=NT('facade'); t=q.n('TexImage',image=img(facade())); mp=q.n('Mapping'); mp.inputs['Scale'].default_value=(1/18,1/24,1); q.l(q.n('UVMap').outputs[0],mp.inputs[0]); q.l(mp.outputs[0],t.inputs[0]); rnd=q.n('ObjectInfo').outputs['Random']; wall=q.mix(1.,t.outputs[0],q.mix(rnd,(.62,.56,.47),(.80,.72,.60)),'MULTIPLY'); nz=q.n('SeparateXYZ'); q.l(q.n('NewGeometry').outputs['Normal'],nz.inputs[0]); q.set(Base_Color=q.mix(q.math('GREATER_THAN',nz.outputs[2],.3),wall,q.mix(rnd,(.11,.125,.15),(.19,.20,.225))),Roughness=.75)
    def house(w,l,h):        # a stone block with a mansard roof and a courtyard
        me=bbox('bld',w,l,h,0,q.m,uvm=True); bm=bmesh.new(); bm.from_mesh(me); top=[f for f in bm.faces if f.normal.z>.9]; r=bmesh.ops.inset_region(bm,faces=top,thickness=3.,depth=0); bmesh.ops.translate(bm,verts=list({v for f in top for v in f.verts}),vec=(0,0,4.5)); r=bmesh.ops.inset_region(bm,faces=top,thickness=7.,depth=0); bmesh.ops.translate(bm,verts=list({v for f in top for v in f.verts}),vec=(0,0,-15)); bm.to_mesh(me); bm.free()
        for lp in me.uv_layers[0].data: lp.uv=(lp.uv[0]+9,lp.uv[1]+12)
        return me
    MH=[house(w,l,24) for w in (36,44,50) for l in (40,48,52)]
    for gx in range(-32,33):
        for gy in range(-30,33):
            x,y=gx*62+(10 if gy%5==0 else 0),gy*64
            if abs(x)<500 and -500<y<690 or abs(x)<90: continue
            if R.random()<.05: continue
            inst('bld',R.choice(MH),cl,(x+R.uniform(-3,3),y+R.uniform(-3,3),11.9+R.uniform(-3,1.5)))
    # the falling treasure
    Z=np.load(os.path.join(ROOT,'sim.npz')); H['T'],K=Z['T'],Z['K']; gc,gr_,gb=gold('coin',.2,90,c),gold('ring',.1,40),gold('bar1k',.2,50,b); gw=gold('whitegold',.1,40,tint=(.8,.78,.74)); grs=gold('rosegold',.12,40,tint=(.95,.5,.3))
    cm=coin_mesh(gc)
    def torus(m,flat):
        vs=[];fs=[];n,k=64,14
        for i in range(n):
            a=i*2*math.pi/n
            for j in range(k): u=j*2*math.pi/k; r=.01+.0011*math.cos(u); vs.append((r*math.cos(a),r*math.sin(a),flat*math.sin(u)))
        for i in range(n):
            for j in range(k): fs.append((i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k))
        me=bpy.data.meshes.new('ring'); me.from_pydata(vs,[],fs); me.materials.append(m); me.polygons.foreach_set('use_smooth',[True]*len(fs)); return me
    RG=[torus(gr_,.0022),torus(gr_,.0014),torus(gw,.0016),torus(grs,.0018)]; bar=bbox('kilo',.08,.04,.011,.0018,gb)
    H['it']=[inst('it',cm if k==0 else RG[i%4 if i%8<6 else 0] if k==1 else bar,cl) for i,k in enumerate(K)]
    for o in H['it']: o.rotation_mode='QUATERNION'
    # the cube in pallets of bars, and the melted cube
    q=NT('stack'); uv=q.n('UVMap').outputs[0]; br=q.n('TexBrick'); q.l(uv,br.inputs['Vector']); i=br.inputs; i['Scale'].default_value=1; i['Brick Width'].default_value=.25; i['Row Height'].default_value=.075; i['Mortar Size'].default_value=.006; i['Mortar Smooth'].default_value=.6; i['Color1'].default_value=(.0,)*3+(1,); i['Color2'].default_value=(1,)*3+(1,); i['Mortar'].default_value=(.5,)*3+(1,)
    va=br.outputs['Color']; mo=br.outputs['Fac']; q.set(Base_Color=q.mix(mo,q.mix(va,(1.,.64,.19),(.93,.52,.11)),(.20,.09,.015)),Metallic=1.,Roughness=q.math('ADD',q.math('MULTIPLY',va,.16),.2),Normal=q.bump(mo,-1.,.03))
    z=q.n('SeparateXYZ'); q.l(q.n('NewGeometry').outputs['Position'],z.inputs[0]); mz=q.val('melt',-1.); below=q.math('LESS_THAN',z.outputs[2],mz); hot=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('SUBTRACT',z.outputs[2],mz),2.2,cl=True),cl=True); q.set(Emission_Color=(1.,.33,.05),Emission_Strength=q.math('MULTIPLY',q.math('POWER',hot,2.),q.val('hot',0.)))
    tr=q.n('BsdfTransparent'); mx=q.n('MixShader'); q.l(below,mx.inputs[0]); q.l(q.b.outputs[0],mx.inputs[1]); q.l(tr.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.o.inputs[0]); H['stack']=q.m
    bk=bbox('pallet',B-.03,B-.03,B-.03,.02,q.m,2,uvm=True); H['bl']=[]
    for k in range(NB):
        for x in range(NB):
            for y in range(NB):
                if x in (0,NB-1) or y in (0,NB-1) or k==NB-1: H['bl'].append((inst('pal',bk,cl),(x-NB/2+.5)*B,(y-NB/2+.5)*B,(k+.5)*B,(k+R.uniform(0,.95)+(y*.03))/NB))
    q=NT('cube'); tc=q.n('TexCoord').outputs['Object']; n1=q.noise(.22,3,.5,tc); n2=q.noise(.9,4,.55,tc); n3=q.noise(9.,7,.65,tc); q.set(Base_Color=q.mix(n1,(1.,.62,.17),(.95,.48,.09)),Metallic=1.,Roughness=q.math('ADD',q.math('MULTIPLY',n3,.08),.0,cl=True),Normal=q.bump(n3,.35,.006,q.bump(n2,.22,.02,q.bump(n1,.12,.25))))
    z=q.n('SeparateXYZ'); q.l(q.n('NewGeometry').outputs['Position'],z.inputs[0]); mz=q.val('melt',-1.); ab=q.math('GREATER_THAN',z.outputs[2],mz); hot=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('SUBTRACT',mz,z.outputs[2]),5.,cl=True),cl=True); q.set(Emission_Color=(1.,.30,.04),Emission_Strength=q.math('MULTIPLY',q.math('POWER',hot,2.5),q.val('hot',0.)))
    tr=q.n('BsdfTransparent'); mx=q.n('MixShader'); q.l(ab,mx.inputs[0]); q.l(q.b.outputs[0],mx.inputs[1]); q.l(tr.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.o.inputs[0]); H['cube']=inst('cube',bbox('cube',SIDE,SIDE,SIDE,.28,q.m,5),cl,(0,0,SIDE/2)); H['cm']=q.m
    people(cl); sun('sunP',-118,30,8.5,(1.,.80,.56),cl); return H
H_P=[]
def people(cl):
    import glob
    R=random.Random(8); P=[('man',(-4.2,-15.5),160),('suit',(13.6,-13.2),200),('man',(15.2,-12.6),60),('suit',(-15.,-17.),140)]; D={}
    for k,(x,y),rz in P:
        if k not in D:
            f=glob.glob(A('rb',k,'*.fbx'))[0]; pre=json.load(open(A('rb',k,'pre.json'))); be=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f,automatic_bone_orientation=False); nw=set(bpy.data.objects)-be; arm=[o for o in nw if o.type=='ARMATURE'][0]; body=[o for o in nw if o.type=='MESH'][0]
            if arm.animation_data: arm.animation_data_clear()
            hd=lambda b:arm.matrix_world@arm.pose.bones[b].head
            def aim(b,ch,d):
                h=hd(b); rot=(hd(ch)-h).normalized().rotation_difference(V(d).normalized()).to_matrix().to_4x4(); pb=arm.pose.bones[b]; M=arm.matrix_world; pb.matrix=M.inverted()@Matrix.Translation(h)@rot@Matrix.Translation(-h)@M@pb.matrix; bpy.context.view_layer.update()
            bpy.context.view_layer.update(); side=(hd('Bip01 L UpperArm')-hd('Bip01 R UpperArm')).normalized()
            for s,g in (('L',1),('R',-1)): aim(f'Bip01 {s} UpperArm',f'Bip01 {s} Forearm',side*g*.13+V((0,0,-1))); aim(f'Bip01 {s} Forearm',f'Bip01 {s} Hand',side*g*.03+V((0,0,-1)))
            me=bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(body.matrix_world); co=np.array([v.co for v in me.vertices]); fwd=side.cross(V((0,0,1))); me.transform(Matrix.Rotation(-math.atan2(fwd.y,fwd.x),4,'Z')@Matrix.Translation((-co[:,0].mean(),-co[:,1].mean(),-co[:,2].min())))
            names=[m.name for m in me.materials]; me.materials.clear()
            for nm in names:
                q=NT('p_'+k)
                if 'opacity' in nm: q.set(Alpha=0.)
                else:
                    t=q.n('TexImage',image=img(A('rb',k,f"{pre}_{'head' if 'head' in nm else 'body'}_color.jpg"))); q.set(Base_Color=t.outputs[0],Roughness=.7)
                me.materials.append(q.m)
            for o in nw: bpy.data.objects.remove(o,do_unlink=True)
            D[k]=me; print('person',k,'height',round(co[:,2].max()-co[:,2].min(),2))
        H_P.append(inst('person',D[k],cl,(x,y,0),(0,0,math.radians(rz))))
def state(H,t,T):       # T: dict of moments
    for o in H_P: o.hide_render=t<T['away']
    f=clamp((t-T['heap'])*30,0,len(H['T'])-1.001); i=int(f); u=f-i; a,b=H['T'][i],H['T'][i+1]
    for o,p,q in zip(H['it'],a,b):
        l=(p[:3]*(1-u)+q[:3]*u)*.1; o.location=HEAP+V(l); qq=Quaternion(p[3:]).slerp(Quaternion(q[3:]),u); o.rotation_quaternion=qq; o.hide_render=bool(l[2]>1.2 or t>T['away'])
    t0,t1=T['build']
    for o,x,y,z,k in H['bl']:
        td=t0+k*(t1-t0); h=max(0,td-t)*26.; h=h*(1+max(0,td-t)*.9); o.location=(x,y,z+h); o.hide_render=h>34 or t>T['melt'][1]+.1
    m0,m1=T['melt']; h=lerp(-1,SIDE+3,clamp((t-m0)/(m1-m0))); hot=7*S(m0-.1,m0+.3,t)*(1-S(m1-.5,m1+1.8,t))
    for m in (H['stack'],H['cm']): setv(m,'melt',h)
    setv(H['stack'],'hot',hot*.35 if t>=m0 else 0); setv(H['cm'],'hot',hot); H['cube'].hide_render=t<m0
