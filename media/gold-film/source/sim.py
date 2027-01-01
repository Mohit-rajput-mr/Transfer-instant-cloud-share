# gold raining onto a heap: coins, rings, small bars. Real rigid-body physics, 1 unit = 10 cm, so real gravity looks ~3x slow motion. → sim.npz
import bpy,random,math,numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; R=random.Random(4); FPS=30; PRE=75; N=PRE+30*7
bpy.ops.rigidbody.world_add(); w=sc.rigidbody_world; w.substeps_per_frame=14; w.solver_iterations=25; w.point_cache.frame_end=N+5; sc.render.fps=FPS
bpy.ops.mesh.primitive_plane_add(size=80); g=bpy.context.object; bpy.ops.rigidbody.object_add(type='PASSIVE'); g.rigid_body.friction=.7; g.rigid_body.collision_margin=.004
K=[];O=[]
P=[]
def add(kind,t):
    for _ in range(300):
        a=R.uniform(0,6.283); r=.95*math.sqrt(R.random()); p=(r*math.cos(a),r*math.sin(a),1.+13.*t/FPS+R.uniform(0,1.))
        if all((p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2>(.5*(u+(.95 if kind=='bar' else .4)))**2 for q,u in P[-60:]): break
    P.append((p,.95 if kind=='bar' else .4)); rot=[R.uniform(0,6.28) for _ in range(3)]
    if kind=='coin': bpy.ops.mesh.primitive_cylinder_add(radius=.165,depth=.028,vertices=32,location=p,rotation=rot); sh='CYLINDER'; m=.5
    elif kind=='ring': bpy.ops.mesh.primitive_torus_add(major_radius=.1,minor_radius=.017,major_segments=20,minor_segments=6,location=p,rotation=rot); sh='MESH'; m=.25
    else: bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=bpy.context.object; o.scale=(.8,.4,.11); bpy.ops.object.transform_apply(location=False,rotation=False); sh='BOX'; m=3.
    o=bpy.context.object; bpy.ops.rigidbody.object_add(type='ACTIVE'); b=o.rigid_body; b.collision_shape=sh; b.mass=m; b.friction=.55; b.restitution=.18; b.use_margin=True; b.collision_margin=.002; b.angular_damping=.12; b.linear_damping=.53
    K.append({'coin':0,'ring':1,'bar':2}[kind]); O.append((o,0))
for i in range(460):
    u=i/460; add(R.choices(['coin','ring','bar'],[.70,.20,.10])[0],1+(u/.62*PRE if u<.62 else PRE+(u-.62)/.38*138))
T=np.zeros((N,len(O),7),np.float32); dg=None
for f in range(1,N+1):
    sc.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for j,(o,f0) in enumerate(O):
        m=o.evaluated_get(dg).matrix_world; q=m.to_quaternion(); T[f-1,j]=(*m.translation,*q)
np.savez_compressed('sim.npz',T=T[PRE:],K=np.array(K)); print('heap',T[-1,:,2].max(),abs(T[-1,:,:2]).max(), 'still moving',np.abs(T[-1,:,:3]-T[-5,:,:3]).max())
