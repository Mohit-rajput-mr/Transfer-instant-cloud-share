import bpy, time, math
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=48; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'
sc.render.resolution_x=720; sc.render.resolution_y=1280; sc.render.resolution_percentage=100
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; n.clear(); sk=n.new('ShaderNodeTexSky'); sk.sky_type='MULTIPLE_SCATTERING'; sk.sun_elevation=math.radians(35); bg=n.new('ShaderNodeBackground'); o=n.new('ShaderNodeOutputWorld'); w.node_tree.links.new(sk.outputs[0],bg.inputs[0]); w.node_tree.links.new(bg.outputs[0],o.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=2000); g=bpy.context.object; m=bpy.data.materials.new('g'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.1,0.25,0.08,1); g.data.materials.append(m)
bpy.ops.mesh.primitive_uv_sphere_add(radius=3,location=(0,0,3),segments=128,ring_count=64); s=bpy.context.object; bpy.ops.object.shade_smooth()
m2=bpy.data.materials.new('s'); m2.use_nodes=True; b=m2.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0.9,0.9,0.95,1); b.inputs['Roughness'].default_value=0.2; b.inputs['Coat Weight'].default_value=1; s.data.materials.append(m2)
bpy.ops.object.camera_add(location=(12,-14,5)); c=bpy.context.object; sc.camera=c; d=c.constraints.new('TRACK_TO'); d.target=s; d.track_axis='TRACK_NEGATIVE_Z'; d.up_axis='UP_Y'
sc.render.filepath='/tmp/claude-0/s/606568581550/scratchpad/bench.png'
t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER SECONDS', time.time()-t)
