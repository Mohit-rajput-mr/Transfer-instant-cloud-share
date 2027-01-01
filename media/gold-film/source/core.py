# shared helpers: scene, materials, camera path, overlay projection
import bpy,bmesh,math,json,os,sys,random,bisect
import numpy as np
from mathutils import Vector as V,Matrix,Euler,Quaternion,noise
ROOT=os.path.dirname(os.path.abspath(__file__)); A=lambda *p:os.path.join(ROOT,'assets',*p); OUT=os.path.join(ROOT,'build'); os.makedirs(OUT,exist_ok=True)
BW,BH=1080,1920
clamp=lambda x,a=0.,b=1.:min(b,max(a,x)); sm=lambda x:(lambda q:q*q*(3-2*q))(clamp(x)); S=lambda a,b,t:sm((t-a)/(b-a)); lerp=lambda a,b,k:a+(b-a)*k
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; c=sc.cycles; sc.render.engine='CYCLES'; c.device='CPU'
    if os.environ.get('FILM_GPU'):       # OPTIX or CUDA: a rented / free graphics card
        p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type=os.environ['FILM_GPU']; p.get_devices()
        for d in p.devices: d.use=d.type==os.environ['FILM_GPU']
        c.device='GPU'; c.denoising_use_gpu=True; print('GPU',[(d.name,d.type) for d in p.devices if d.use],flush=True)
    if os.environ.get('FILM_THREADS'): sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ['FILM_THREADS'])
    c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='ACCURATE'; c.denoising_quality='HIGH'
    c.max_bounces=7; c.diffuse_bounces=3; c.glossy_bounces=4; c.transmission_bounces=6; c.transparent_max_bounces=8; c.caustics_reflective=False; c.caustics_refractive=False; c.blur_glossy=.6; c.sample_clamp_indirect=6
    sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=BW,BH; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGB'; cd=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',cd); sc.collection.objects.link(o); sc.camera=o; cd.sensor_fit='HORIZONTAL'; cd.clip_start=.01; cd.clip_end=9000; return sc
def coll(n):
    c=bpy.data.collections.get(n)
    if not c: c=bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c)
    return c
def img(p,nc=False):
    i=bpy.data.images.load(p,check_existing=True)
    if nc: i.colorspace_settings.name='Non-Color'
    return i
class NT:       # tiny node-tree writer
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.N=s.t.nodes; s.L=s.t.links; s.b=s.N['Principled BSDF']; s.o=s.N['Material Output']
    def n(s,k,**kw):
        q=s.N.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(q,a,v)
        return q
    def l(s,a,b): s.L.new(a,b)
    def math(s,op,a,b=None,c=None,cl=False):
        q=s.n('Math',operation=op,use_clamp=cl)
        for i,x in enumerate((a,b,c)):
            if x is None: continue
            if isinstance(x,(int,float)): q.inputs[i].default_value=x
            else: s.l(x,q.inputs[i])
        return q.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        q=s.n('Mix',data_type='RGBA',blend_type=mode)
        for k,x in (('Factor',f),('A',a),('B',b)):
            if isinstance(x,(int,float)): q.inputs[k].default_value=x
            elif isinstance(x,tuple): q.inputs[k].default_value=(*x[:3],1)
            else: s.l(x,q.inputs[k])
        return q.outputs['Result']
    def ramp(s,f,pts):
        q=s.n('ValToRGB'); e=q.color_ramp.elements
        while len(e)<len(pts): e.new(.5)
        for i,(p,c) in enumerate(pts): e[i].position=p; e[i].color=(*c,1) if isinstance(c,tuple) else (c,c,c,1)
        s.l(f,q.inputs[0]); return q.outputs[0]
    def noise(s,scale,det=4,rough=.55,vec=None,w=None):
        q=s.n('TexNoise',noise_dimensions='4D' if w is not None else '3D'); q.inputs['Scale'].default_value=scale; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=rough
        if vec is not None: s.l(vec,q.inputs['Vector'])
        if w is not None: s.l(w,q.inputs['W'])
        return q.outputs[0]
    def val(s,name,v=0.):
        q=s.n('Value'); q.name=q.label=name; q.outputs[0].default_value=v; return q.outputs[0]
    def bump(s,h,st,dist,nrm=None):
        q=s.n('Bump'); q.inputs['Strength'].default_value=st; q.inputs['Distance'].default_value=dist; s.l(h,q.inputs['Height'])
        if nrm is not None: s.l(nrm,q.inputs['Normal'])
        return q.outputs[0]
    def set(s,**kw):
        for k,v in kw.items():
            i=s.b.inputs[k.replace('_',' ')]
            if isinstance(v,(int,float)): i.default_value=v
            elif isinstance(v,tuple): i.default_value=(*v[:3],1)
            else: s.l(v,i)
        return s
def setv(m,name,v): m.node_tree.nodes[name].outputs[0].default_value=v
GOLD=(1.,.62,.17)
def pbr(name,tex,scale=1.,uv='Object',tint=None,rough=1.,wet=0.,nst=1.,box=True):
    q=NT(name); tc=q.n('TexCoord'); mp=q.n('Mapping'); mp.inputs['Scale'].default_value=(1/scale,)*3; q.l(tc.outputs[uv],mp.inputs[0])
    def tx(f,nc):
        t=q.n('TexImage',image=img(A('tex',tex,f),nc))
        if box: t.projection='BOX'; t.projection_blend=.3
        q.l(mp.outputs[0],t.inputs[0]); return t.outputs[0]
    c=tx('diff.jpg',False)
    if tint: c=q.mix(1.,c,tint,'MULTIPLY')
    r=q.math('MULTIPLY',tx('rough.jpg',True),rough); nm=q.n('NormalMap'); nm.inputs[0].default_value=nst; q.l(tx('nor.jpg',True),nm.inputs[1]); q.set(Base_Color=c,Roughness=r,Normal=nm.outputs[0]); q.c=c; q.r=r; q.nm=nm.outputs[0]; q.mp=mp.outputs[0]; return q
def mesh(name,vs,fs,mat=None,cl=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if mat: me.materials.append(mat)
    o=bpy.data.objects.new(name,me); cl.objects.link(o); return o
def inst(name,me,cl,loc=(0,0,0),rot=(0,0,0),sc=1.):
    o=bpy.data.objects.new(name,me); cl.objects.link(o); o.location=loc; o.rotation_euler=rot; o.scale=(sc,)*3 if isinstance(sc,(int,float)) else sc; return o
def bbox(name,sx,sy,sz,bev,mat,seg=3,uvm=None):       # bevelled box mesh; UV in metres when uvm
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=V((v.co.x*sx,v.co.y*sy,v.co.z*sz))
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,affect='EDGES',profile=.5)
    ul=bm.loops.layers.uv.new('uv')
    for f in bm.faces:
        n=f.normal; a=max(range(3),key=lambda i:abs(n[i]))
        for lp in f.loops:
            c=lp.vert.co; lp[ul].uv=((c.y if a==0 else c.x),(c.y if a==2 else c.z)) if uvm else ((c.x/sx+.5,c.y/sy+.5) if a==2 and n.z>0 else (.01,.01))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); return me
def beams(name,segs,mat,cl):       # many straight bars as one mesh: (p,q,thickness)
    vs=[];fs=[]
    for p,q,w in segs:
        p,q=V(p),V(q); d=(q-p).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))).normalized()*w/2; v=d.cross(u).normalized()*w/2; i=len(vs)
        for e in (p,q): vs+=[e+u+v,e-u+v,e-u-v,e+u-v]
        fs+=[(i,i+1,i+5,i+4),(i+1,i+2,i+6,i+5),(i+2,i+3,i+7,i+6),(i+3,i,i+4,i+7),(i+3,i+2,i+1,i),(i+4,i+5,i+6,i+7)]
    return mesh(name,vs,fs,mat,cl)
def lib(a,names,lod=True):        # meshes from a Poly Haven .blend
    with bpy.data.libraries.load(A('models',a,a+'.blend')) as (x,y): y.objects=[n for n in x.objects if n in names or any(n==k for k in names)]
    r={o.name.split('.')[0]:o for o in y.objects if o}; return [r[n] for n in names]
def sky(rots):       # every sky used, mixed by state
    w=bpy.data.worlds.new('sky'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear(); L=t.links; tc=t.nodes.new('ShaderNodeTexCoord'); out=t.nodes.new('ShaderNodeOutputWorld'); bg=t.nodes.new('ShaderNodeBackground'); bg.name='bg'; L.new(bg.outputs[0],out.inputs[0]); E={}
    for k,(f,r) in rots.items():
        mp=t.nodes.new('ShaderNodeMapping'); mp.name='map_'+k; mp.inputs['Rotation'].default_value[2]=math.radians(r); L.new(tc.outputs['Generated'],mp.inputs[0]); e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=img(A('hdri',f+'.exr')); L.new(mp.outputs[0],e.inputs[0]); E[k]=e.outputs[0]
    # the globe: black space for the eye, a studio only for reflections in the gold
    lp=t.nodes.new('ShaderNodeLightPath'); b2=t.nodes.new('ShaderNodeBackground'); mx=t.nodes.new('ShaderNodeMixShader'); mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.name='space'; mu.inputs[1].default_value=0; L.new(lp.outputs['Is Glossy Ray'],mu.inputs[0]); L.new(mu.outputs[0],mx.inputs[0]); L.new(bg.outputs[0],mx.inputs[1]); L.new(b2.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0])
    if 'studio' in E: L.new(E['studio'],b2.inputs[0]); b2.inputs[1].default_value=.8
    return dict(t=t,bg=bg,E=E)
def use_sky(W,k,st,rgb=(.002,.003,.006)):
    i=W['bg'].inputs
    for l in list(i[0].links): W['t'].links.remove(l)
    W['t'].nodes['space'].inputs[1].default_value=0 if k else 1
    if k: W['t'].links.new(W['E'][k],i[0])
    else: i[0].default_value=(*rgb,1)
    i[1].default_value=st
def sun(name,az,el,st,rgb,cl,ang=.6):
    d=bpy.data.lights.new(name,'SUN'); d.energy=st; d.color=rgb; d.angle=math.radians(ang); o=bpy.data.objects.new(name,d); cl.objects.link(o); a,e=math.radians(az),math.radians(el); v=V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))); o.rotation_mode='QUATERNION'; o.rotation_quaternion=v.to_track_quat('Z','Y'); return o
def herm(K,t):       # smooth path through (t, tuple) keys
    n=len(K)
    if t<=K[0][0]: return np.array(K[0][1],float)
    if t>=K[-1][0]: return np.array(K[-1][1],float)
    i=bisect.bisect_right([k[0] for k in K],t)-1; P=[np.array(k[1],float) for k in K]; T=[k[0] for k in K]
    def tan(j):
        if j==0 or j==n-1: return np.zeros_like(P[0])
        a=(P[j]-P[j-1])/(T[j]-T[j-1]); b=(P[j+1]-P[j])/(T[j+1]-T[j]); h0,h1=T[j]-T[j-1],T[j+1]-T[j]; m=(a*h1+b*h0)/(h0+h1); m=np.where(a*b<=0,0,np.sign(m)*np.minimum(np.abs(m),3*np.minimum(np.abs(a),np.abs(b)))); return m
    h=T[i+1]-T[i]; u=(t-T[i])/h; return (2*u**3-3*u*u+1)*P[i]+(u**3-2*u*u+u)*h*tan(i)+(-2*u**3+3*u*u)*P[i+1]+(u**3-u*u)*h*tan(i+1)
def camera(pos,tgt,fov,focus=None,fstop=0,roll=0.):
    o=bpy.context.scene.camera; d=o.data; o.location=V(pos); q=(V(tgt)-V(pos)).to_track_quat('-Z','Y'); o.rotation_mode='QUATERNION'; o.rotation_quaternion=q@Quaternion((0,0,1),math.radians(roll)); d.angle=math.radians(fov); d.dof.use_dof=fstop>0
    if fstop>0: d.dof.focus_distance=focus if focus else (V(tgt)-V(pos)).length; d.dof.aperture_fstop=fstop
def project(p):       # → x,y in 0..1 of the picture, distance
    sc=bpy.context.scene; o=sc.camera; M=Matrix.Translation(o.location)@o.rotation_quaternion.to_matrix().to_4x4(); q=M.inverted()@V(p); f=math.tan(o.data.angle/2)
    if q.z>=-1e-6: return None
    return (.5+q.x/-q.z/f/2,.5-q.y/-q.z/f/2*BW/BH,-q.z)
