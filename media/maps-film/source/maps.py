# How Google Maps predicts traffic and your arrival time (long 16:9 film + portrait short), built in Blender (bpy, Cycles).
# Facts only from Google's own pages: Google blog "Google Maps 101: How AI helps predict traffic and determine routes"
# (2020), DeepMind "Traffic prediction with advanced Graph Neural Networks" (2020), the CIKM 2021 paper "ETA Prediction
# with Graph Neural Networks in Google Maps", Maps Help (traffic colours).
# The city is real downtown San Francisco from OpenStreetMap (© OpenStreetMap contributors, ODbL: footprints, heights,
# roads, ramps); the Transamerica Pyramid is the CC0 LiDAR model from 3dmr.eu (#136); the car is Khronos "CarConcept"
# (CC BY 4.0, Eric Chadwick / DGG). Shared kit (materials, phone, Rocketbox man in his room, camera + overlay helpers)
# from the EUV / YouTube-algorithm films. No Google logo or app UI copied: the phone shows our own map screen.
#   /tmp/bv/bin/python maps.py still  t1,t2,...  [rs] [samples]   -> build/still_<t>.png
#   /tmp/bv/bin/python maps.py frames a b        [rs] [samples]   -> build/frames/%05d.png
import bpy, bmesh, math, json, os, sys, random
from mathutils import Vector, Matrix, Euler, noise

ROOT = os.path.dirname(os.path.abspath(__file__))
A = lambda *p: os.path.join(ROOT, "assets", *p)
OUT = os.path.join(ROOT, "build"); os.makedirs(OUT, exist_ok=True)
FPS = float(os.environ.get("FILM_FPS", 25))   # the render workflow sets it from render.json
_CFG = json.load(open(os.path.join(ROOT, "render.json"))) if os.path.exists(os.path.join(ROOT, "render.json")) else {}
ASPECT = os.environ.get("ASPECT") or _CFG.get("aspect", "land"); LAND = ASPECT == "land"
BW, BH = (1920, 1080) if LAND else (1080, 1920)
V = Vector
rnd = random.Random(7)
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def sm(x): x = clamp(x); return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k
def span(t, a, b): return clamp((t - a) / (b - a)) if b != a else float(t >= a)

# ---------------------------------------------------------------- the timeline (voice lines + word times)
LINES = json.load(open(os.path.join(ROOT, "vo/lines.json")))["lines"] if os.path.exists(os.path.join(ROOT, "vo/lines.json")) else []
WORDS = json.load(open(os.path.join(ROOT, "vo/words.json"))) if os.path.exists(os.path.join(ROOT, "vo/words.json")) else {}
DUR = json.load(open(os.path.join(ROOT, "vo/lines.json")))["duration"] if LINES else 100.0
def at(k): return next((l["at"] for l in LINES if l["key"] == k), 0.0)
def end(k): return next((l["at"] + l["dur"] for l in LINES if l["key"] == k), 0.0)
def W(k, word, n=0):   # time of the n-th word starting with `word` in line k
    hits = [w for w in WORDS.get(k, []) if w[0].lower().strip(",.?!:;").startswith(word.lower())]
    return at(k) + (hits[n][1] if len(hits) > n else 0.0)

# ---------------------------------------------------------------- scene, Cycles, sky
def reset_core():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    sc.cycles.samples = 32; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.denoising_prefilter = "FAST"; sc.cycles.denoising_quality = "BALANCED"   # ~1 s a frame instead of ~4 s, same look at 800p
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 6
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False; sc.cycles.blur_glossy = 1.0
    sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y = BW, BH
    sc.render.fps = int(FPS)
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = 0.35
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGB"
    # the world: two HDRIs (beach daylight, a photo studio) and a dark backdrop, mixed per station by state()
    w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); L = nt.links
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); L.new(tc.outputs["Generated"], mp.inputs["Vector"])
    def env(f):
        e = nt.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(A("hdri", f)); L.new(mp.outputs["Vector"], e.inputs["Vector"]); return e
    eb, es = env("shanghai_bund.exr"), env("photo_studio_01.exr")
    m1 = nt.nodes.new("ShaderNodeMix"); m1.data_type = "RGBA"; L.new(eb.outputs["Color"], m1.inputs["A"]); L.new(es.outputs["Color"], m1.inputs["B"])
    m2 = nt.nodes.new("ShaderNodeMix"); m2.data_type = "RGBA"; L.new(m1.outputs["Result"], m2.inputs["A"]); m2.inputs["B"].default_value = (0.004, 0.005, 0.007, 1)
    bg = nt.nodes.new("ShaderNodeBackground"); L.new(m2.outputs["Result"], bg.inputs["Color"])
    # the camera sees the backdrop colour (or the HDRI) separately from what lights the set
    lp = nt.nodes.new("ShaderNodeLightPath"); bgc = nt.nodes.new("ShaderNodeBackground"); mx = nt.nodes.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mx.inputs["Fac"]); L.new(bg.outputs["Background"], mx.inputs[1]); L.new(bgc.outputs["Background"], mx.inputs[2])
    m3 = nt.nodes.new("ShaderNodeMix"); m3.data_type = "RGBA"; L.new(m2.outputs["Result"], m3.inputs["A"]); L.new(m3.outputs["Result"], bgc.inputs["Color"])
    out = nt.nodes.new("ShaderNodeOutputWorld"); L.new(mx.outputs["Shader"], out.inputs["Surface"])
    W_["world"] = dict(rot=mp, studio=m1, dark=m2, bg=bg, camcol=m3, camstr=bgc)
def world(rotz=0.0, studio=0.0, dark=0.0, light=1.0, cam_rgb=None, cam_mix=0.0, cam_light=None, dark_rgb=(0.004, 0.005, 0.007)):
    """Per station: which HDRI lights it (studio 0..1), how dark (dark 0..1), its strength; what the camera sees behind."""
    w = W_["world"]; w["rot"].inputs["Rotation"].default_value[2] = rotz
    w["dark"].inputs["B"].default_value = (*dark_rgb, 1)
    w["studio"].inputs["Factor"].default_value = studio; w["dark"].inputs["Factor"].default_value = dark; w["bg"].inputs["Strength"].default_value = light
    if cam_rgb: w["camcol"].inputs["B"].default_value = (*cam_rgb, 1)
    w["camcol"].inputs["Factor"].default_value = cam_mix; w["camstr"].inputs["Strength"].default_value = light if cam_light is None else cam_light
W_ = {}   # handles to things the per-frame update needs
# ---------------------------------------------------------------- materials
def _img(path, non_color=False):
    im = bpy.data.images.load(path, check_existing=True)
    if non_color: im.colorspace_settings.name = "Non-Color"
    return im
def pbr(name, tex, scale=1.0, tint=None, rough_mul=1.0, bump=0.0, mapping="BOX", wet=None, disp=0.0):
    """Principled material from a Poly Haven 2k set, box-projected in object space (no UVs needed). `scale` = metres per tile."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    bs = N["Principled BSDF"]; d = A("tex", tex)
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / scale,) * 3
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    def tx(f, nc):
        t = N.new("ShaderNodeTexImage"); t.image = _img(os.path.join(d, f), nc); t.projection = mapping; t.projection_blend = 0.25
        L.new(mp.outputs["Vector"], t.inputs["Vector"]); return t
    col = tx("diff.jpg", False)
    c_out = col.outputs["Color"]
    if tint:
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1.0
        mx.inputs["B"].default_value = (*tint, 1); L.new(c_out, mx.inputs["A"]); c_out = mx.outputs["Result"]
    if os.path.exists(os.path.join(d, "rough.jpg")):
        r = tx("rough.jpg", True); mr = N.new("ShaderNodeMath"); mr.operation = "MULTIPLY"; mr.inputs[1].default_value = rough_mul
        L.new(r.outputs["Color"], mr.inputs[0]); L.new(mr.outputs[0], bs.inputs["Roughness"])
    if os.path.exists(os.path.join(d, "nor.jpg")):
        n = tx("nor.jpg", True); nm = N.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.0
        L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], bs.inputs["Normal"])
    L.new(c_out, bs.inputs["Base Color"])
    if disp > 0 and os.path.exists(os.path.join(d, "disp.jpg")):   # real relief at the mesh's own vertices (5 cm walls)
        dt = tx("disp.jpg", True); dn = N.new("ShaderNodeDisplacement"); dn.inputs["Scale"].default_value = disp; dn.inputs["Midlevel"].default_value = 0.5
        L.new(dt.outputs["Color"], dn.inputs["Height"]); L.new(dn.outputs["Displacement"], N["Material Output"].inputs["Displacement"])
        m.displacement_method = "BOTH"
    if wet is not None:   # a wetness value (0..1, animated per frame): darker albedo, low roughness
        val = N.new("ShaderNodeValue"); val.outputs[0].default_value = wet; m["wet"] = val.name
        dk = N.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"; L.new(val.outputs[0], dk.inputs["Factor"])
        dk.inputs["B"].default_value = (0.74, 0.71, 0.68, 1); L.new(c_out, dk.inputs["A"]); L.new(dk.outputs["Result"], bs.inputs["Base Color"])
        if bs.inputs["Roughness"].is_linked:
            rl = bs.inputs["Roughness"].links[0].from_socket; mx2 = N.new("ShaderNodeMix"); mx2.data_type = "FLOAT"
            L.new(val.outputs[0], mx2.inputs["Factor"]); L.new(rl, mx2.inputs["A"]); mx2.inputs["B"].default_value = 0.34; L.new(mx2.outputs["Result"], bs.inputs["Roughness"])
    return m
def flat(name, rgb, rough=0.6, metal=0.0, emit=None, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = 1.0
    if alpha < 1: b.inputs["Alpha"].default_value = alpha
    return m
def set_wet(m, v):
    if m and "wet" in m: m.node_tree.nodes[m["wet"]].outputs[0].default_value = v

# ---------------------------------------------------------------- mesh helpers
def mesh_obj(name, verts, faces, mat=None, smooth=False, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    return o
def grid(name, x0, x1, y0, y1, dx, hfun, mat, keep=None):
    nx, ny = int(round((x1 - x0) / dx)), int(round((y1 - y0) / dx))
    vs = [V((x0 + i * dx, y0 + j * dx, 0)) for j in range(ny + 1) for i in range(nx + 1)]
    for v in vs: v.z = hfun(v.x, v.y)
    fs = []
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            cx, cy = x0 + (i + 0.5) * dx, y0 + (j + 0.5) * dx
            if keep and not keep(cx, cy): continue
            fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    o = mesh_obj(name, vs, fs, mat, smooth=True)
    return o
def box(name, c, s, mat, coll=None, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.location = c; (coll or bpy.context.scene.collection).objects.link(o); me.materials.append(mat)
    if bevel > 0:
        b = o.modifiers.new("bv", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "NONE"
    return o

# ---------------------------------------------------------------- people (Rocketbox, MIT)
def tex_mat(name, col, nor, rough=0.7, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage"); t.image = _img(col); L.new(t.outputs["Color"], b.inputs["Base Color"])
    n = N.new("ShaderNodeTexImage"); n.image = _img(nor, True); nm = N.new("ShaderNodeNormalMap"); L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough
    if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (0.9, 0.45, 0.3); b.inputs["Subsurface Scale"].default_value = 0.004
    return m
def avatar(key, fbx, prefix, name, loc, rz, mats=None):
    """Import a Rocketbox avatar; its feet at loc, facing rz (deg; 0 = it faces -y). Returns (armature, body)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=A("rb", key, fbx + ".fbx"), automatic_bone_orientation=False)
    new = set(bpy.data.objects) - before
    arm = [o for o in new if o.type == "ARMATURE"][0]; body = [o for o in new if o.type == "MESH"][0]
    for o in new:
        if o.type == "EMPTY": bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = name, name + "_mesh"
    if arm.animation_data and arm.animation_data.action:
        own = arm.animation_data.action; arm.animation_data.action = None; bpy.data.actions.remove(own)
    d = A("rb", key)
    M = mats or {"body": tex_mat(name + "_body", os.path.join(d, prefix + "_body_color.jpg"), os.path.join(d, prefix + "_body_normal.jpg"), 0.75),
                 "head": tex_mat(name + "_head", os.path.join(d, prefix + "_head_color.jpg"), os.path.join(d, prefix + "_head_normal.jpg"), 0.5, 0.08)}
    drop = []
    for i, ms in enumerate(body.data.materials):
        if "opacity" in ms.name: drop.append(i)   # eyelashes/hair cards: not needed at our distances
        body.data.materials[i] = M["head"] if "head" in ms.name else M["body"]
    if drop:
        bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in drop], context="FACES"); bm.to_mesh(body.data); bm.free()
    arm.location = (loc[0], loc[1], loc[2]); arm.rotation_euler = Euler((0, 0, math.radians(rz) - math.pi / 2))
    bpy.context.view_layer.update()
    # the rig's origin is its hips: stand him on loc (lowest toe joint 2.5 cm above it, the sole under it)
    toes = min(bone_head(arm, b).z for b in ("Bip01 L Toe0", "Bip01 R Toe0"))
    arm.location.z += loc[2] + 0.025 - toes; bpy.context.view_layer.update()
    return arm, body
def bone_head(arm, b): return arm.matrix_world @ arm.pose.bones[b].head
def suit_up(arm, body, rz, cl):
    """Dress a Rocketbox avatar for the cleanroom: a white coverall with white gloves (the body texture's normals kept),
    a hood, dark goggles and a mask - a shell over the whole head, so no face shows."""
    d = A("rb", "suit"); fab_m = bpy.data.materials.new("coverall"); fab_m.use_nodes = True; N = fab_m.node_tree.nodes; L = fab_m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.86, 0.87, 0.9, 1); b.inputs["Roughness"].default_value = 0.7; b.inputs["Sheen Weight"].default_value = 0.4
    n = N.new("ShaderNodeTexImage"); n.image = _img(os.path.join(d, "m152_body_normal.jpg"), True); nm = N.new("ShaderNodeNormalMap"); L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
    for i, ms in enumerate(body.data.materials):
        if "body" in ms.name: body.data.materials[i] = fab_m
    hb = bone_head(arm, "Bip01 Head"); up = V((0, 0, 1)); fwd = Matrix.Rotation(math.radians(rz), 3, "Z") @ V((0, -1, 0)); side = fwd.cross(up)
    c = hb + up * 0.085 + fwd * 0.015
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1.0)
    for v in bm.verts:
        q = v.co; v.co = c + side * q.x * 0.112 + fwd * q.y * (0.145 if q.y > 0 else 0.12) + up * q.z * (0.165 if q.z > 0 else 0.15)
    bm.normal_update(); hood_m = fab_m; gog = flat("goggles", (0.02, 0.025, 0.03), rough=0.05, metal=0.3); mask_m = flat("mask", (0.92, 0.93, 0.95), rough=0.85)
    me = bpy.data.meshes.new("hood"); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new("hood", me); cl.objects.link(o)
    for m_ in (hood_m, gog, mask_m): me.materials.append(m_)
    for p in me.polygons:
        p.use_smooth = True; ctr = p.center; f_ = (ctr - c).normalized().dot(fwd); hz = (ctr - c).dot(up)
        if f_ > 0.5 and 0.0 < hz < 0.06: p.material_index = 1      # goggles over the eyes
        elif f_ > 0.35 and -0.15 < hz <= 0.0: p.material_index = 2   # mask over nose and mouth
    return o   # the avatar stands still, so the hood needs no bone parent
def rot_about(arm, b, R, pivot):
    """Rotate pose bone b (and its children) by world rotation R (3x3) about the world point pivot."""
    pb = arm.pose.bones[b]; Ma = arm.matrix_world
    Dw = Matrix.Translation(pivot) @ R.to_4x4() @ Matrix.Translation(-pivot)
    pb.matrix = Ma.inverted() @ Dw @ Ma @ pb.matrix; bpy.context.view_layer.update()
def aim(arm, b, child, d):
    """Turn bone b so the line from its head to `child`'s head points along world direction d."""
    h = bone_head(arm, b); c = bone_head(arm, child)
    rot_about(arm, b, (c - h).normalized().rotation_difference(V(d).normalized()).to_matrix(), h)
def twist(arm, b, child, ang):
    h = bone_head(arm, b); ax = (bone_head(arm, child) - h).normalized()
    rot_about(arm, b, Matrix.Rotation(ang, 3, ax), h)
def curl(arm, b, a):   # Rocketbox fingers flex about local +z (measured on the pipeline film)
    pb = arm.pose.bones[b]; pb.rotation_mode = "XYZ"; pb.rotation_euler.z += a; bpy.context.view_layer.update()
def palm_dir(arm, side="R"):
    """Which way this palm faces (world): the way the index tip moves when the finger flexes."""
    tip0 = bone_head(arm, f"Bip01 {side} Finger12").copy(); curl(arm, f"Bip01 {side} Finger1", 0.8)
    tip1 = bone_head(arm, f"Bip01 {side} Finger12").copy(); curl(arm, f"Bip01 {side} Finger1", -0.8)
    w = bone_head(arm, f"Bip01 {side} Hand"); fwd = (bone_head(arm, f"Bip01 {side} Finger2") - w).normalized()
    d = tip1 - tip0; d -= fwd * d.dot(fwd); return d.normalized()
def coll(name):
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    return c
def move_to(o, c):
    for u in list(o.users_collection): u.objects.unlink(o)
    c.objects.link(o)
def cyl(name, p0, p1, r, mat, cl, verts=24, r1=None, cap=True, smooth=True):
    """A cylinder (or cone when r1 is given) from p0 to p1."""
    p0, p1 = V(p0), V(p1); d = p1 - p0; L = d.length; r1 = r if r1 is None else r1
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, segments=verts, radius1=r, radius2=r1, depth=L)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = len(p.vertices) == 4
    o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat)
    o.location = (p0 + p1) / 2; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = V((0, 0, 1)).rotation_difference(d.normalized())
    return o
def sphere(name, c, r, mat, cl, seg=24, ring=12, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat); o.location = c; o.scale = scale
    return o
def emit(name, rgb, s=5.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; N.remove(N["Principled BSDF"])
    e = N.new("ShaderNodeEmission"); e.inputs["Color"].default_value = (*rgb, 1); e.inputs["Strength"].default_value = s
    m.node_tree.links.new(e.outputs[0], N["Material Output"].inputs["Surface"]); return m
def glass(name, rgb=(1, 1, 1), rough=0.05, ior=1.45):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["Roughness"].default_value = rough; b.inputs["IOR"].default_value = ior; return m
def area_light(name, loc, tgt, size, power, rgb=(1, 1, 1), cl=None, shape="RECTANGLE", sy=None):
    ld = bpy.data.lights.new(name, "AREA"); ld.energy = power; ld.color = rgb; ld.shape = shape; ld.size = size
    if sy: ld.size_y = sy
    o = bpy.data.objects.new(name, ld); (cl or bpy.context.scene.collection).objects.link(o); o.location = loc
    o.rotation_euler = (V(tgt) - V(loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; return o
def sun_light(name, d, strength, rgb=(1, 1, 1), cl=None, angle=5.0):
    ld = bpy.data.lights.new(name, "SUN"); ld.energy = strength; ld.color = rgb; ld.angle = math.radians(angle)
    o = bpy.data.objects.new(name, ld); (cl or bpy.context.scene.collection).objects.link(o)
    o.rotation_euler = V(d).normalized().to_track_quat("-Z", "Y").to_euler(); return o
def point_light(name, loc, power, rgb=(1, 1, 1), cl=None, r=0.05):
    ld = bpy.data.lights.new(name, "POINT"); ld.energy = power; ld.color = rgb; ld.shadow_soft_size = r
    o = bpy.data.objects.new(name, ld); (cl or bpy.context.scene.collection).objects.link(o); o.location = loc; return o
def text3d(txt, loc, rot, size, mat, cl, extrude=0.0, align="CENTER", font=None):
    cu = bpy.data.curves.new("txt", "FONT"); cu.body = txt; cu.size = size; cu.extrude = extrude; cu.align_x = align; cu.align_y = "CENTER"
    if font: cu.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new("txt_" + txt[:8], cu); cl.objects.link(o); o.location = loc; o.rotation_euler = rot; cu.materials.append(mat); return o
FONT = os.path.join(ROOT, "fonts", "archivo_800.ttf")

# ================================================================ STATION A: the beach, a hand of sand (real scale, metres)
BEACH = V((0, 0, 0))
HAND = {}
def sand_mat():
    return pbr("sand", "coast_sand_01", 1.6, tint=(1.05, 1.0, 0.92))
def grain_mesh(name, r, seed, cl, mat, sub=4, fine=0.045):
    """One sand grain: a weathered quartz pebble (squashed, faceted, rounded), radius r metres."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); g = random.Random(seed)
    ax = V((g.uniform(0.95, 1.2), g.uniform(0.8, 1.0), g.uniform(0.62, 0.82))); off = V((g.random() * 9, g.random() * 9, g.random() * 9))
    for v in bm.verts:   # beach sand is worn round by water: an egg/bean shape with soft dents, no sharp corners
        n = v.co.normalized(); f = 1 + 0.15 * noise.noise(n * 1.4 + off) + fine * noise.noise(n * 3.2 + off)
        v.co = V((n.x * ax.x, n.y * ax.y, n.z * ax.z)) * r * f
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat); return o
def quartz_mat(name, tint=(1.0, 0.93, 0.82), frost=0.35):
    """Frosted quartz: clear glass, a little amber, a scuffed surface (rough bump), some milky inside."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*tint, 1); b.inputs["Transmission Weight"].default_value = 0.92; b.inputs["IOR"].default_value = 1.54
    b.inputs["Roughness"].default_value = frost; b.inputs["Subsurface Weight"].default_value = 0.0
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 60; nz.inputs["Detail"].default_value = 8
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.35; bp.inputs["Distance"].default_value = 0.0004
    L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def grain_mat(name, rgb, rough=0.14, sss=0.00004):
    """A sand grain seen in a heap: translucent (light scatters through it) with a frosted gloss - cheap to render in a pile."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Subsurface Weight"].default_value = 1.0; b.inputs["Subsurface Radius"].default_value = (1.0, 0.7, 0.45); b.inputs["Subsurface Scale"].default_value = sss
    b.inputs["Coat Weight"].default_value = 0.6; b.inputs["Coat Roughness"].default_value = 0.08
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 9; nz.inputs["Detail"].default_value = 6
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.3
    L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def sandgrain_mat():
    """Quartz grains as a macro lens sees them: glossy, translucent (light glows through), each its own shade - honey, clear,
    milky, a little rose, a few dark mineral grains. One material; the colour comes from each grain's random number."""
    m = bpy.data.materials.new("sandgrain"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    oi = N.new("ShaderNodeObjectInfo"); cr = N.new("ShaderNodeValToRGB"); el = cr.color_ramp; el.interpolation = "CONSTANT"
    stops = [(0.0, (0.025, 0.022, 0.02)), (0.04, (0.5, 0.29, 0.11)), (0.28, (0.66, 0.46, 0.24)), (0.52, (0.62, 0.53, 0.4)),
             (0.7, (0.58, 0.34, 0.25)), (0.8, (0.8, 0.7, 0.55)), (0.9, (0.42, 0.24, 0.1))]
    el.elements[0].position, el.elements[0].color = stops[0][0], (*stops[0][1], 1); el.elements[1].position, el.elements[1].color = stops[1][0], (*stops[1][1], 1)
    for p_, c_ in stops[2:]: e = el.elements.new(p_); e.color = (*c_, 1)
    L.new(oi.outputs["Random"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"]); L.new(cr.outputs["Color"], b.inputs["Subsurface Radius"])
    b.inputs["Roughness"].default_value = 0.22; b.inputs["Coat Weight"].default_value = 1.0; b.inputs["Coat Roughness"].default_value = 0.03
    b.inputs["Subsurface Weight"].default_value = 0.45; b.inputs["Subsurface Scale"].default_value = 0.0001
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 14; nz.inputs["Detail"].default_value = 6
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.12   # frosted pits
    L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def pack_grains(surf, cl, keep_out=None, rmin=0.00013, rmax=0.00028, tries=420000, seed=5, mat=None, name="grains", sink=0.55, shape=None):
    """Lay separate grains side by side on a surface (dart throwing: no two overlap), each resting on it, its flat side down.
    The grains are instances (geometry nodes) of 12 pebble shapes, so ~10k of them cost little."""
    from mathutils.kdtree import KDTree
    me = surf.data; Mw = surf.matrix_world; g = random.Random(seed)
    tris = []; acc = 0.0
    me.calc_loop_triangles()
    for lt in me.loop_triangles:
        a_, b_, c_ = (Mw @ me.vertices[i].co for i in lt.vertices); ar = ((b_ - a_).cross(c_ - a_)).length / 2
        if ar > 0: acc += ar; tris.append((acc, a_, b_, c_))
    import bisect; keys = [t_[0] for t_ in tris]
    cell = rmax * 2; grid_ = {}; pts = []
    def near(p, r):
        cx, cy, cz = int(p.x // cell), int(p.y // cell), int(p.z // cell)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for k in (-1, 0, 1):
                    for (q, rq) in grid_.get((cx + i, cy + j, cz + k), ()):
                        if (q - p).length < (r + rq) * 0.74: return True
        return False
    for _ in range(tries):
        x = g.random() * acc; t_ = tris[bisect.bisect_left(keys, x)]; _, a_, b_, c_ = t_
        u, v = g.random(), g.random()
        if u + v > 1: u, v = 1 - u, 1 - v
        p = a_ + (b_ - a_) * u + (c_ - a_) * v; nn = (b_ - a_).cross(c_ - a_).normalized()
        r = g.uniform(rmin, rmax)
        if keep_out and any(math.hypot(p.x - k_[0].x, p.y - k_[0].y) < k_[1] + r if len(k_) == 2 and isinstance(keep_out, list) else (p - k_[0]).length < k_[1] + r for k_ in (keep_out if isinstance(keep_out, list) else [keep_out])): continue
        if near(p, r): continue
        key = (int(p.x // cell), int(p.y // cell), int(p.z // cell)); grid_.setdefault(key, []).append((p, r)); pts.append((p, nn, r))
    # the points: position (sunk a little into the heap), rotation (short axis along the surface normal), size, shape
    verts = []; rots = []; scls = []; picks = []
    for (p, nn, r) in pts:
        q = nn.to_track_quat("Z", "X") @ Euler((g.uniform(-0.3, 0.3), g.uniform(-0.3, 0.3), g.uniform(0, 6.28))).to_quaternion()
        verts.append(p + nn * r * sink); rots.append(tuple(q.to_euler())); scls.append((r, r, r)); picks.append(g.randrange(12))
    pm = bpy.data.meshes.new(name + "_pts"); pm.from_pydata(verts, [], []); pm.update()
    for nm, typ, data in (("rot", "FLOAT_VECTOR", rots), ("scl", "FLOAT_VECTOR", scls), ("pick", "INT", picks)):
        at_ = pm.attributes.new(nm, typ, "POINT")
        for i, d in enumerate(data):
            if typ == "INT": at_.data[i].value = d
            else: at_.data[i].vector = d
    po = bpy.data.objects.new(name, pm); cl.objects.link(po)
    gc = bpy.data.collections.new(name + "_shapes"); mat = mat or sandgrain_mat()
    for k in range(12):
        o = (shape or grain_mesh)(f"{name}{k}", 1.0, 100 + k, gc, mat)
    nt = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
    nt.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); nt.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = nt.nodes; L = nt.links; gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
    ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Collection"].default_value = gc; ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    io = N.new("GeometryNodeInstanceOnPoints"); io.inputs["Pick Instance"].default_value = True
    def attr(nm, dt):
        a_ = N.new("GeometryNodeInputNamedAttribute"); a_.data_type = dt; a_.inputs["Name"].default_value = nm; return a_.outputs["Attribute"]
    L.new(gi.outputs[0], io.inputs["Points"]); L.new(ci.outputs[0], io.inputs["Instance"]); L.new(attr("pick", "INT"), io.inputs["Instance Index"])
    L.new(attr("rot", "FLOAT_VECTOR"), io.inputs["Rotation"]); L.new(attr("scl", "FLOAT_VECTOR"), io.inputs["Scale"]); L.new(io.outputs[0], go.inputs[0])
    po.modifiers.new("grains", "NODES").node_group = nt
    print("grains packed:", len(pts)); return po
def build_beach():
    cl = coll("beach")
    # the shore: dry sand with soft ripples rising gently away from the sea (+y = sea, behind the man)
    def h(x, y): return 0.04 * noise.noise(V((x * 0.35, y * 0.35, 0.3))) + 0.012 * math.sin(x * 2.1 + y * 0.7) - 0.045 * max(0, y - 6)
    g = grid("shore", -14, 14, -14, 14, 0.12, h, sand_mat()); move_to(g, cl)
    sea = flat("sea", (0.05, 0.16, 0.2), rough=0.06); bs = sea.node_tree.nodes["Principled BSDF"]
    bs.inputs["Transmission Weight"].default_value = 0.4
    N = sea.node_tree.nodes; Ln = sea.node_tree.links; wv = N.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 0.6; wv.inputs["Distortion"].default_value = 6
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.25; Ln.new(wv.outputs["Fac"], bp.inputs["Height"]); Ln.new(bp.outputs["Normal"], bs.inputs["Normal"])
    s = grid("sea", -400, 400, 9, 900, 20.0, lambda x, y: -0.18, sea); move_to(s, cl)
    foam = flat("foam", (0.9, 0.92, 0.9), rough=0.5); fz = grid("foam", -40, 40, 9.6, 10.4, 0.4, lambda x, y: -0.175 + 0.008 * math.sin(x * 3), foam); move_to(fz, cl)
    # the man: Rocketbox Male_Adult_05 (MIT) on the beach, his right hand held out, palm up
    arm, body = avatar("hand", "Male_Adult_05", "m009", "man", (BEACH.x + 0.0, BEACH.y, 0.0), 0)
    move_to(arm, cl); move_to(body, cl); HAND.update(arm=arm, body=body)
    pose_hand(arm)
def pose_hand(arm):
    R = "Bip01 R "
    Lf = "Bip01 L "   # the left arm hangs at his side
    aim(arm, Lf + "UpperArm", Lf + "Forearm", (0.12, 0.03, -0.99)); aim(arm, Lf + "Forearm", Lf + "Hand", (0.02, -0.18, -0.98))
    aim(arm, Lf + "Hand", Lf + "Finger2", (-0.05, -0.1, -0.99))
    for i in range(1, 5): curl(arm, f"{Lf}Finger{i}", 0.25); curl(arm, f"{Lf}Finger{i}1", 0.3)
    aim(arm, R + "UpperArm", R + "Forearm", (-0.16, -0.5, -0.85))
    aim(arm, R + "Forearm", R + "Hand", (0.1, -0.94, 0.32))
    aim(arm, R + "Hand", R + "Finger2", (0.05, -0.99, 0.05))
    # turn the palm to the sky: twist the forearm about its own axis until the palm normal points up
    best = None
    for k in range(-36, 37):
        a = k * math.radians(5)
        twist(arm, R + "Forearm", R + "Hand", a); n = palm_dir(arm); twist(arm, R + "Forearm", R + "Hand", -a)
        if best is None or n.z > best[0]: best = (n.z, a)
    twist(arm, R + "Forearm", R + "Hand", best[1])
    # a relaxed cup: fingers a little curled, thumb out to the side
    for i, (m, p, d) in zip(range(1, 5), ((0.22, 0.30, 0.2), (0.25, 0.32, 0.22), (0.3, 0.36, 0.24), (0.36, 0.4, 0.26))):
        curl(arm, f"{R}Finger{i}", m); curl(arm, f"{R}Finger{i}1", p); curl(arm, f"{R}Finger{i}2", d)
    HAND["palm_n"] = palm_dir(arm)
def body_bvh(body):
    """The posed skin as a BVH tree in world space (for contact: sand on the palm, a chip held in the fingers)."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); ob = body.evaluated_get(dg); me = ob.to_mesh()
    Mw = body.matrix_world; vs = [Mw @ v.co for v in me.vertices]; fs = [tuple(p.vertices) for p in me.polygons]
    ob.to_mesh_clear(); return BVHTree.FromPolygons(vs, fs)
def palm_frame(arm):
    """Centre of the palm (on the skin) and an orthonormal frame: n out of the palm, f toward the fingers, s across."""
    R = "Bip01 R "; w = bone_head(arm, R + "Hand"); m2 = bone_head(arm, R + "Finger2"); m4 = bone_head(arm, R + "Finger4"); m1 = bone_head(arm, R + "Finger1")
    n = HAND["palm_n"]; f = (m2 - w); f -= n * f.dot(n); f.normalize(); s = f.cross(n).normalized()
    c = w * 0.38 + (m1 + m4) / 2 * 0.62
    return c, n, f, s
def build_sand_heap():
    """A small heap of sand resting on the palm: its underside is the skin (ray cast), its top a cone with a slump."""
    cl = coll("beach"); arm, body = HAND["arm"], HAND["body"]; bvh = body_bvh(body)
    c, n, f, s = palm_frame(arm)
    hit = bvh.ray_cast(c + n * 0.08, -n, 0.2); base = hit[0] if hit[0] else c
    HAND["palm_c"], HAND["frame"] = base, (n, f, s)
    R0, H0 = 0.025, 0.013; N_ = 44; vs = []; idx = {}; fs = []
    for i in range(N_ + 1):
        for j in range(N_ + 1):
            u, v = (i / N_ * 2 - 1) * R0, (j / N_ * 2 - 1) * R0 * 1.15   # a bit longer along the fingers
            r = math.sqrt((u / R0) ** 2 + (v / (R0 * 1.15)) ** 2)
            if r > 1.0: continue
            p0 = base + s * u + f * v
            h = bvh.ray_cast(p0 + n * 0.1, -n, 0.25)
            if not h[0]: continue   # off the hand: no sand there
            skin = (h[0] - base).dot(n)
            top = H0 * (1 - r ** 1.6) * (1 + 0.06 * noise.noise(V((u * 90, v * 90, 1.0))))
            idx[(i, j)] = len(vs); vs.append(p0 + n * max(skin + 0.0005, top))
    for i in range(N_):
        for j in range(N_):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(k in idx for k in q): fs.append(tuple(idx[k] for k in q))
    heap = mesh_obj("heap", vs, fs, pbr("heapsand", "coast_sand_01", 0.03, tint=(0.75, 0.62, 0.45)), smooth=True, coll=cl)
    # the hero grain we fly into: on the heap's top (placed first: the packed grains keep clear of it)
    top = max(vs, key=lambda p: (p - base).dot(n))
    HAND["hero_at"] = top
    pack_grains(heap, cl, keep_out=(top, 0.00055))
    HAND["heap"] = heap
    hg = grain_mesh("hero_grain", 0.00042, 7, cl, sub=6, fine=0.012, mat= grain_mat("q_hero", (0.62, 0.4, 0.18), 0.12, 0.00006)); hg.location = HAND["hero_at"] + n * 0.0003
    hg.rotation_euler = n.to_track_quat("Z", "Y").to_euler(); HAND["hero"] = hg

# ---------------------------------------------------------------- instancing: many copies of one object at points (positions, rotations, sizes set per frame)
class Inst:
    """N copies of object `src` (hidden itself) placed by a point cloud; set(pos, rot=None, scl=None) moves them all at once."""
    def __init__(self, name, src, n, cl):
        self.n = n; me = bpy.data.meshes.new(name + "_pts"); me.from_pydata([(0, 0, 0)] * n, [], []); me.update()
        for nm in ("rot", "scl"): me.attributes.new(nm, "FLOAT_VECTOR", "POINT")
        self.me = me; self.o = bpy.data.objects.new(name, me); cl.objects.link(self.o)
        nt = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
        nt.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); nt.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        N = nt.nodes; L = nt.links; gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
        oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = src; oi.transform_space = "ORIGINAL"
        io = N.new("GeometryNodeInstanceOnPoints")
        def attr(nm):
            a_ = N.new("GeometryNodeInputNamedAttribute"); a_.data_type = "FLOAT_VECTOR"; a_.inputs["Name"].default_value = nm; return a_.outputs["Attribute"]
        L.new(gi.outputs[0], io.inputs["Points"]); L.new(oi.outputs["Geometry"], io.inputs["Instance"])
        L.new(attr("rot"), io.inputs["Rotation"]); L.new(attr("scl"), io.inputs["Scale"]); L.new(io.outputs[0], go.inputs[0])
        self.o.modifiers.new("inst", "NODES").node_group = nt
        src.hide_render = True; src.location = (0, 0, 0)
        if src.name not in cl.objects: cl.objects.link(src) if not src.users_collection else None
    def set(self, pos, rot=None, scl=None):
        n = self.n; flat_ = lambda L_, d: [c for v in L_ for c in v] + [d] * (3 * (n - len(L_)))
        self.me.vertices.foreach_set("co", flat_(pos, 0.0))
        self.me.attributes["rot"].data.foreach_set("vector", flat_(rot or [(0, 0, 0)] * len(pos), 0.0))
        self.me.attributes["scl"].data.foreach_set("vector", flat_(scl or [(1, 1, 1)] * len(pos), 0.0))
        self.me.update()
def bond_xf(a, b, r):
    """Rotation (euler) and scale that stretch a unit cylinder (z from -0.5 to 0.5) from a to b with radius r."""
    d = V(b) - V(a); L_ = d.length
    if L_ < 1e-9: return (0, 0, 0), (0, 0, 0)
    e = V((0, 0, 1)).rotation_difference(d / L_).to_euler(); return (e.x, e.y, e.z), (r, r, L_)
def unit_cyl(name, mat, cl, verts=12):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=verts, radius1=1, radius2=1, depth=1)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat); return o
def atom_mat(name, rgb, rough=0.28, glow=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = 0.6
    b.inputs["Coat Roughness"].default_value = 0.1
    if glow: b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = glow
    return m

# ================================================================ STATION B: atoms (1 m = 1 angstrom = 0.1 nm)
ATOMS = V((0, 0, 0))
AT = {}
def diamond_sites(nc):
    """Sites of a diamond-cubic lattice (silicon's crystal) in units of the cube edge, nc cells a side, centred on 0."""
    basis = [(0, 0, 0), (0, .5, .5), (.5, 0, .5), (.5, .5, 0), (.25, .25, .25), (.25, .75, .75), (.75, .25, .75), (.75, .75, .25)]
    pts = []
    for i in range(nc):
        for j in range(nc):
            for k in range(nc):
                for b_ in basis: pts.append(V((i + b_[0] - nc / 2, j + b_[1] - nc / 2, k + b_[2] - nc / 2)))
    return pts
def build_atoms():
    cl = coll("atoms"); g = random.Random(11)
    si_m, o_m, c_m = atom_mat("Si", (0.42, 0.47, 0.56), 0.25), atom_mat("O", (0.85, 0.12, 0.08), 0.3), atom_mat("C", (0.06, 0.06, 0.065), 0.35)
    imp_m = atom_mat("imp", (1.0, 0.35, 0.02), 0.3, 0.8); bond_m = atom_mat("bond", (0.75, 0.75, 0.78), 0.4)
    src = {k: sphere("src_" + k, (0, 0, 0), 1.0, m, cl, 32, 16) for k, m in (("si", si_m), ("o", o_m), ("c", c_m), ("imp", imp_m))}
    bsrc = unit_cyl("src_bond", bond_m, cl)
    sites = diamond_sites(4); sites = [s_ for s_ in sites if max(abs(s_.x), abs(s_.y), abs(s_.z)) < 1.95]
    # Si-Si neighbour pairs (distance sqrt(3)/4 of the cube edge): in quartz an oxygen sits between each pair
    from mathutils.kdtree import KDTree
    kd = KDTree(len(sites))
    for i, s_ in enumerate(sites): kd.insert(s_, i)
    kd.balance(); pairs = set()
    for i, s_ in enumerate(sites):
        for (_, j, d) in kd.find_range(s_, 0.45):
            if j != i and abs(d - 0.433) < 0.02: pairs.add((min(i, j), max(i, j)))
    pairs = sorted(pairs)
    AT.update(sites=sites, pairs=pairs, src=src)
    AT["si"] = Inst("si", src["si"], len(sites), cl); AT["o"] = Inst("o", src["o"], len(pairs), cl); AT["c"] = Inst("c", src["c"], len(pairs), cl)
    AT["bond"] = Inst("bond", bsrc, 2 * len(pairs) + len(pairs), cl); AT["imp"] = Inst("imp", src["imp"], 40, cl)
    # each oxygen's leaving time is set by how far it is along the sweep; the carbon comes in from outside along a random direction
    AT["o_dir"] = [V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() for _ in pairs]
    AT["o_key"] = [clamp(g.random() * 0.3 + 0.7 * (((sites[i] + sites[j]) / 2).y + 2) / 4) for (i, j) in pairs]   # front (low y) first, 0..1
    AT["jit"] = [V((g.random() * 50, g.random() * 50, g.random() * 50)) for _ in sites]
    imp = g.sample(range(len(sites)), 28); AT["imp_sites"] = imp
    # light: a cool key, a warm rim (the furnace / melt glow is turned up by state)
    AT["key"] = area_light("at_key", ATOMS + V((-30, -40, 35)), ATOMS, 25, 60000, (0.9, 0.95, 1.0), cl)
    AT["rim"] = area_light("at_rim", ATOMS + V((20, 45, -10)), ATOMS, 30, 50000, (1.0, 0.5, 0.15), cl)
    AT["fill"] = area_light("at_fill", ATOMS + V((40, -20, -5)), ATOMS, 30, 15000, (0.6, 0.7, 1.0), cl)
def atoms_state(t, mode):
    """mode: dict(a = cube edge in m, o_out = 0..1 oxygen leaving progress (time in the sweep), imp = 0..1 impurity removal,
    melt = height of the melt/crystal front (m, None = solid), heat = 0..1 shaking)"""
    sites, pairs = AT["sites"], AT["pairs"]; a = mode.get("a", 7.16); heat = mode.get("heat", 0.15); melt = mode.get("melt")
    P = []
    for i, s_ in enumerate(sites):
        p = s_ * a; j = AT["jit"][i]; amp = 0.08 + 0.18 * heat
        if melt is not None and p.z > melt:   # in the melt: atoms wander about their site, far from it
            k = clamp((p.z - melt) / 4.0); amp = 0.25 + 2.2 * k
            p = p + V((noise.noise(j + V((t * 0.9, 0, 0))), noise.noise(j + V((0, t * 0.9, 3))), noise.noise(j + V((5, 0, t * 0.9))))) * amp
        else:
            p = p + V((noise.noise(j + V((t * 6, 0, 0))), noise.noise(j + V((0, t * 6, 0))), noise.noise(j + V((0, 0, t * 6))))) * amp
        P.append(ATOMS + p)
    # impurities: some silicon sites hold another element (orange); they are pulled out one by one as `imp` runs 0 -> 1
    imp_on = mode.get("imp_show", 0.0); impk = mode.get("imp", 0.0); IP, IS = [], []
    hide_si = set()
    if imp_on > 0:
        for n_, i in enumerate(AT["imp_sites"]):
            tt = clamp(impk * len(AT["imp_sites"]) * 1.1 - n_ * 1.0)   # one after another
            if tt >= 1: hide_si.add(i); continue
            hide_si.add(i); off = V((0, -1, 0.6)).normalized() * (tt ** 2 * 40)
            IP.append(P[i] + off); IS.append((0.8 * imp_on,) * 3)
    SP = [p for i, p in enumerate(P)]; SS = [((0.0,) * 3 if i in hide_si else (0.75,) * 3) for i in range(len(P))]
    AT["si"].set(SP, None, SS); AT["imp"].set(IP, None, IS)
    # oxygens (between Si pairs) and the carbons that take them away as CO
    o_out = mode.get("o_out", 0.0); o_vis = mode.get("o", 1.0); OP, OS, CP, CS, BP, BR, BS = [], [], [], [], [], [], []
    for n_, (i, j) in enumerate(pairs):
        mid = (P[i] + P[j]) / 2; key = AT["o_key"][n_]; u = o_out * 2.5 - key - 0.5   # <0: still bonded (carbon flies in over the last 0.5); 0..1: CO leaves
        d = AT["o_dir"][n_]
        if u < 0 or o_vis <= 0:
            if o_vis > 0:
                # quartz: Si-O-Si bridge, bent a little
                op = mid + d.cross(P[j] - P[i]).normalized() * 0.35 * (1 if o_vis > 0 else 0); OP.append(op); OS.append((0.55 * o_vis,) * 3)
                for e in (P[i], P[j]):
                    r_, s_ = bond_xf(e, op, 0.16); BP.append((V(e) + op) / 2); BR.append(r_); BS.append(s_)
            if u > -0.5 and o_vis > 0:   # the carbon on its way in
                k = sm((u + 0.5) / 0.5); cp = op + d * lerp(26, 1.3, k); CP.append(cp); CS.append((0.6,) * 3)
                if k > 0.95:
                    r_, s_ = bond_xf(cp, op, 0.22); BP.append((cp + op) / 2); BR.append(r_); BS.append(s_)
            continue
        if u > 1.0: continue
        # CO leaves: the oxygen and its carbon fly off together, bonded
        k = u ** 2; base_ = mid + d * (0.35 + k * 30); OP.append(base_); OS.append((0.55,) * 3); cp = base_ + d * 1.3; CP.append(cp); CS.append((0.6,) * 3)
        r_, s_ = bond_xf(cp, base_, 0.22); BP.append((cp + base_) / 2); BR.append(r_); BS.append(s_)
    # pure silicon: direct Si-Si bonds where the oxygen has gone (fade in with o_out)
    si_b = mode.get("si_bonds", 0.0)
    if si_b > 0:
        for (i, j) in pairs:
            if i in hide_si or j in hide_si: continue
            if melt is not None and max(P[i].z, P[j].z) - ATOMS.z > melt: continue
            r_, s_ = bond_xf(P[i], P[j], 0.22 * si_b); BP.append((P[i] + P[j]) / 2); BR.append(r_); BS.append(s_)
    AT["o"].set(OP, None, OS); AT["c"].set(CP, None, CS); AT["bond"].set(BP, BR, BS)
    AT["rim"].data.energy = 50000 * (1 + 6 * mode.get("glow", 0.0))
    AT["P"] = P

# ================================================================ STATION C: the arc furnace (real scale): quartz + carbon -> silicon at ~2000 C
FURN = V((0, 0, 0))
FU = {}
def ring(name, c, r0, r1, th, mat, cl, seg=96):
    """A flat annulus (washer) of thickness th centred at c."""
    vs, fs = [], []
    for k in range(seg):
        a = k / seg * 6.283
        for (r_, z) in ((r0, 0), (r1, 0), (r1, th), (r0, th)): vs.append(V((c.x + math.cos(a) * r_, c.y + math.sin(a) * r_, c.z + z)))
    for k in range(seg):
        a0, a1 = 4 * k, 4 * ((k + 1) % seg)
        for e in range(4): fs.append((a0 + e, a0 + (e + 1) % 4, a1 + (e + 1) % 4, a1 + e))
    return mesh_obj(name, vs, fs, mat, coll=cl)
def glow_mat(name, rgb, s, noise_s=0.0, scale=3.0):
    """Hot glowing matter: emission (with flickering noise when noise_s > 0) - its strength is a node value state() can set."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N["Principled BSDF"])
    e = N.new("ShaderNodeEmission"); e.inputs["Color"].default_value = (*rgb, 1); val = N.new("ShaderNodeValue"); val.outputs[0].default_value = s; m["val"] = val.name
    if noise_s:
        tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 6
        L.new(tc.outputs["Object"], nz.inputs["Vector"]); mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 1 - noise_s; mr.inputs["To Max"].default_value = 1 + noise_s
        L.new(nz.outputs["Fac"], mr.inputs["Value"]); mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(mr.outputs[0], mu.inputs[0]); L.new(val.outputs[0], mu.inputs[1])
        L.new(mu.outputs[0], e.inputs["Strength"]); FU.setdefault("noise", []).append(nz)
    else: L.new(val.outputs[0], e.inputs["Strength"])
    L.new(e.outputs[0], N["Material Output"].inputs["Surface"]); return m
def mat_val(m, v):
    if m and "val" in m: m.node_tree.nodes[m["val"]].outputs[0].default_value = v
BLINKS = []
def add_blink(m, key="val", lo=0.1, rmin=0.35, rmax=1.4, duty=0.45, soft=0.05):
    """Every object / instance that uses m switches on and off on its OWN clock (owner 2026-12-18: 'each circuit glowing
    and turning off in random timing, not all at the same'): the strength from the Value node m[key] is multiplied by a
    pulse whose rate and phase come from Object Info Random (per object, and per instance for instanced copies).
    lo = brightness while off; soft = fade in/out as a fraction of the cycle (so a light never pops on in one frame).
    state(t) sets the clock of every such material."""
    nt = m.node_tree; N = nt.nodes; L = nt.links; v = N[m[key]]
    def op(o, a, b=None, c=None):
        n = N.new("ShaderNodeMath"); n.operation = o
        for i, x in enumerate((a, b, c)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    def ramp(x, a, b, inv=False):
        n = N.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"; L.new(x, n.inputs["Value"])
        n.inputs["From Min"].default_value = a; n.inputs["From Max"].default_value = b
        n.inputs["To Min"].default_value = 1.0 if inv else 0.0; n.inputs["To Max"].default_value = 0.0 if inv else 1.0; return n.outputs[0]
    r = N.new("ShaderNodeObjectInfo").outputs["Random"]; ck = N.new("ShaderNodeValue"); ck.outputs[0].default_value = 0.0; m["clock"] = ck.name
    x = op("FRACT", op("MULTIPLY_ADD", ck.outputs[0], op("MULTIPLY_ADD", r, rmax - rmin, rmin), op("MULTIPLY", r, 13.7)))
    fac = op("MULTIPLY_ADD", op("MULTIPLY", ramp(x, 0.0, soft), ramp(x, duty - soft, duty, True)), 1.0 - lo, lo)
    for lk in [lk for lk in nt.links if lk.from_node == v]:
        dst = lk.to_socket; nt.links.remove(lk); L.new(op("MULTIPLY", v.outputs[0], fac), dst)
    BLINKS.append(m); return m
def lump_mesh(name, r, seed, cl, mat):
    """A broken lump (quartz rock or coal): angular, a few flat faces."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r); g = random.Random(seed)
    planes = [(V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(), g.uniform(0.55, 0.85) * r) for _ in range(7)]
    for v in bm.verts:
        p = v.co.copy()
        for (nn, d) in planes:
            e = p.dot(nn) - d
            if e > 0: p -= nn * e
        v.co = V((p.x * 1.1, p.y, p.z * 0.75))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat); return o
def charge_mat():
    """The furnace charge: white quartz rocks and black coal/coke - per-lump colour from its random number."""
    m = bpy.data.materials.new("charge"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    oi = N.new("ShaderNodeObjectInfo"); cr = N.new("ShaderNodeValToRGB"); el = cr.color_ramp; el.interpolation = "CONSTANT"
    el.elements[0].position, el.elements[0].color = 0.0, (0.03, 0.03, 0.03, 1); el.elements[1].position, el.elements[1].color = 0.45, (0.75, 0.72, 0.68, 1)
    e = el.elements.new(0.8); e.color = (0.6, 0.55, 0.5, 1)
    L.new(oi.outputs["Random"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.55
    return m
def build_furnace():
    cl = coll("furnace"); F = FURN; g = random.Random(21)
    floor = grid("f_floor", F.x - 40, F.x + 40, F.y - 40, F.y + 40, 4.0, lambda x, y: 0.0, pbr("f_conc", "concrete_floor_worn_001", 3.0, tint=(0.5, 0.48, 0.46))); move_to(floor, cl)
    steel = pbr("f_steel", "metal_plate_02", 2.0, tint=(0.11, 0.105, 0.1), rough_mul=1.3)
    R, H = 5.5, 3.2
    # the shell: a steel drum with vertical ribs and two hoops; a refractory lining shows at the rim
    shell = cyl("f_shell", F + V((0, 0, 0)), F + V((0, 0, H)), R, steel, cl, 96, cap=False)
    shell.modifiers.new("sol", "SOLIDIFY").thickness = 0.25
    for k in range(16):
        a = k / 16 * 6.283; box("f_rib", F + V((math.cos(a) * (R + 0.1), math.sin(a) * (R + 0.1), H / 2)), (0.2, 0.3, H), steel, cl).rotation_euler.z = a
    # a working platform (steel grating) round the top, on columns, with a railing
    grate = flat("f_grate", (0.09, 0.09, 0.09), rough=0.5, metal=0.8)
    ring("f_plat", F + V((0, 0, H + 0.65)), R + 0.6, R + 3.0, 0.1, grate, cl)
    for k in range(12):
        a = k / 12 * 6.283 + 0.13; p = F + V((math.cos(a) * (R + 2.7), math.sin(a) * (R + 2.7), 0))
        cyl("f_col", p, p + V((0, 0, H + 0.6)), 0.12, steel, cl, 12); cyl("f_post", p + V((0, 0, H + 0.7)), p + V((0, 0, H + 1.8)), 0.03, grate, cl, 8)
    yel = flat("f_yellow", (0.75, 0.5, 0.02), rough=0.5)
    for z in (H + 1.25, H + 1.8):
        r_ = cyl("f_rail", F + V((0, 0, z)), F + V((0, 0, z + 0.05)), R + 2.72, yel, cl, 96, cap=False); r_.modifiers.new("s", "SOLIDIFY").thickness = 0.05
    for k in range(10):   # steel columns of the hall
        a = k / 10 * 6.283; p = F + V((math.cos(a) * 22, math.sin(a) * 22, 0)); box("f_hall_col", p + V((0, 0, 9)), (0.6, 0.6, 18), steel, cl)
    for z in (0.6, 2.4): ring("f_hoop", F + V((0, 0, z)), R, R + 0.22, 0.25, steel, cl)
    brick = flat("f_brick", (0.32, 0.17, 0.1), rough=0.85)
    cyl("f_lining", F + V((0, 0, H - 0.4)), F + V((0, 0, H + 0.05)), R - 0.05, brick, cl, 96, cap=False).modifiers.new("s", "SOLIDIFY").thickness = 0.5
    # the electrodes: three graphite columns, 1.4 m across, dipping into craters that glow white-hot
    EL = []; craters = []
    gra = flat("f_graphite", (0.06, 0.06, 0.065), rough=0.6, metal=0.3)
    for k in range(3):
        a = math.radians(90 + 120 * k); c = F + V((math.cos(a) * 2.3, math.sin(a) * 2.3, 0)); EL.append(c); craters.append(c)
        cyl("f_el", c + V((0, 0, 1.7)), c + V((0, 0, 11.0)), 0.7, gra, cl, 48)
        cyl("f_el_tip", c + V((0, 0, 1.55)), c + V((0, 0, 1.7)), 0.62, gra, cl, 48, r1=0.7)
        copper = flat("f_cu", (0.75, 0.38, 0.2), rough=0.3, metal=1.0)
        cyl("f_clamp", c + V((0, 0, 5.4)), c + V((0, 0, 6.4)), 0.88, copper, cl, 48)
        for j in range(4):   # copper bus tubes that carry the current (tens of thousands of amps)
            b0 = c + V((0, 0, 6.0 + j * 0.2)); out = V((math.cos(a), math.sin(a), 0)) * 6.5
            cyl("f_bus", b0 + V((math.cos(a + 1.57) * (j - 1.5) * 0.25, math.sin(a + 1.57) * (j - 1.5) * 0.25, 0)), b0 + out + V((0, 0, 1.5)), 0.08, copper, cl, 12)
        cyl("f_holder", c + V((0, 0, 9.0)), c + V((0, 0, 9.8)), 1.1, steel, cl, 48)
    # the charge surface, with craters round each electrode; the crater walls glow (a "heat" value per vertex)
    def h(x, y):
        z = H - 0.25 + 0.12 * noise.noise(V((x * 0.6, y * 0.6, 4.0)))
        for c in craters:
            d = math.hypot(x - c.x, y - c.y); z -= 1.1 * math.exp(-(d / 1.25) ** 4)
        return z
    cm = bpy.data.materials.new("f_chg_base"); cm.use_nodes = True; N = cm.node_tree.nodes; Ln = cm.node_tree.links; bs = N["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (0.05, 0.045, 0.04, 1); bs.inputs["Roughness"].default_value = 0.9
    at_ = N.new("ShaderNodeAttribute"); at_.attribute_name = "heat"; cr = N.new("ShaderNodeValToRGB"); el = cr.color_ramp
    el.elements[0].color = (0, 0, 0, 1); el.elements[1].position = 1.0; el.elements[1].color = (1.0, 0.75, 0.45, 1); e_ = el.elements.new(0.45); e_.color = (0.5, 0.06, 0.0, 1)
    Ln.new(at_.outputs["Fac"], cr.inputs["Fac"]); Ln.new(cr.outputs["Color"], bs.inputs["Emission Color"]); bs.inputs["Emission Strength"].default_value = 30.0
    surf = grid("f_charge", F.x - R, F.x + R, F.y - R, F.y + R, 0.1, h, cm, keep=lambda x, y: math.hypot(x - F.x, y - F.y) < R - 0.2)
    move_to(surf, cl); ha = surf.data.attributes.new("heat", "FLOAT", "POINT")
    for i, v in enumerate(surf.data.vertices):
        d = min(math.hypot(v.co.x - c.x, v.co.y - c.y) for c in craters)
        ha.data[i].value = clamp((1.45 - d) / 0.55) * (0.85 + 0.3 * noise.noise(v.co * 3.0))
    # lumps over the cool part only (not in the white-hot craters)
    pk = pack_grains(surf, cl, rmin=0.035, rmax=0.08, tries=60000, seed=9, mat=charge_mat(), name="f_lumps", sink=0.35, shape=lump_mesh,
                     keep_out=[(c + V((0, 0, H)), 1.25) for c in craters])
    # crater glow: a strong light in each crater (the pool itself is the hottest part of the crater surface)
    hot = glow_mat("f_hot", (1.0, 0.55, 0.18), 40.0, 0.5, 2.5); FU["hot"] = hot
    for c in craters:
        FU.setdefault("lights", []).append(point_light("f_glow", c + V((0, 0, H - 0.5)), 40000, (1.0, 0.5, 0.15), cl, 0.8))
    # tapping: molten silicon runs out of a tap hole down a spout into a ladle
    tap = F + V((0, -R - 0.2, 0.9)); melt = glow_mat("f_si_melt", (1.0, 0.62, 0.25), 25.0, 0.35, 6.0); FU["melt"] = melt
    box("f_spout", tap + V((0, -0.8, 0)), (0.5, 1.8, 0.25), brick, cl).rotation_euler.x = -0.25
    st = cyl("f_stream", tap + V((0, -1.6, -0.15)), tap + V((0, -1.75, -0.55)), 0.09, melt, cl, 16)
    ladle = cyl("f_ladle", F + V((0, -R - 2.4, 0.0)), F + V((0, -R - 2.4, 0.4)), 0.9, steel, cl, 48, cap=False); ladle.modifiers.new("s", "SOLIDIFY").thickness = 0.1
    cyl("f_ladle_si", F + V((0, -R - 2.4, 0.30)), F + V((0, -R - 2.4, 0.31)), 0.86, melt, cl, 48)
    point_light("f_tap_glow", F + V((0, -R - 2.2, 0.9)), 2500, (1.0, 0.55, 0.2), cl, 0.5)
    # a fume hood above, dark hall lights
    cyl("f_hood", F + V((0, 0, 12.5)), F + V((0, 0, 14)), 8.0, steel, cl, 64, r1=3.0, cap=False).modifiers.new("s", "SOLIDIFY").thickness = 0.1
    area_light("f_hall", F + V((-20, -25, 20)), F, 20, 20000, (0.7, 0.8, 1.0), cl)
    # sparks: small hot bits thrown up from the craters
    sp_src = sphere("f_spark_src", (0, 0, 0), 1.0, glow_mat("f_spark", (1.0, 0.7, 0.3), 60.0), cl, 8, 4)
    FU["sparks"] = Inst("f_sparks", sp_src, 240, cl); FU["sp_seed"] = [(g.choice(craters), V((g.gauss(0, 1), g.gauss(0, 1), 0)).normalized(), g.uniform(3, 7), g.random()) for _ in range(240)]
    FU["craters"] = craters
def furnace_state(t):
    for nz in FU.get("noise", []): nz.inputs["W"].default_value = t * 1.5
    P, S = [], []
    for (c, d, v, ph) in FU["sp_seed"]:
        u = (t * 0.9 + ph) % 1.0; p = c + V((0, 0, 3.2 - 1.2)) + d * v * 0.35 * u + V((0, 0, v * u - 4.9 * (u * 0.9) ** 2))
        P.append(p); S.append((0.025 * (1 - u),) * 3)
    FU["sparks"].set(P, None, S)

# ================================================================ STATION D: the crystal puller (Czochralski), real scale, cut open
PULL = V((0, 0, 0))
PU = {}
def lathe(name, prof, mat, cl, seg=64, cut=None):
    """A solid of revolution about z from a profile [(r, z), ...] (bottom to top). cut=(a0, a1): only that arc (radians)."""
    a0, a1 = cut if cut else (0.0, 6.283185)
    n = seg if not cut else seg + 1; vs, fs = [], []
    for k in range(n):
        a = a0 + (a1 - a0) * k / seg
        for (r, z) in prof: vs.append(V((math.cos(a) * r, math.sin(a) * r, z)))
    m = len(prof); kk = seg if not cut else seg
    for k in range(kk):
        k1 = (k + 1) % n if not cut else k + 1
        for j in range(m - 1): fs.append((k * m + j, k1 * m + j, k1 * m + j + 1, k * m + j + 1))
    return mesh_obj(name, vs, fs, mat, smooth=True, coll=cl)
def steel_mat(name="ss", rgb=(0.62, 0.62, 0.64), rough=0.28):
    m = flat(name, rgb, rough=rough, metal=1.0); b = m.node_tree.nodes["Principled BSDF"]; N = m.node_tree.nodes; L = m.node_tree.links
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 40; mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1, 1, 30); L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs["Vector"], nz.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = rough * 0.6; mr.inputs["To Max"].default_value = rough * 1.5
    L.new(nz.outputs["Fac"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Roughness"]); return m   # brushed
def si_mat(name="si_crystal"):
    """Single-crystal silicon: a grey metallic mirror with a faint blue cast; glows where it is still hot (lower end, value set per frame)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.42, 0.44, 0.48, 1); b.inputs["Metallic"].default_value = 1.0; b.inputs["Roughness"].default_value = 0.12
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.0; mr.inputs["From Max"].default_value = 0.35; mr.inputs["To Min"].default_value = 1.0; mr.inputs["To Max"].default_value = 0.0
    L.new(sep.outputs["Z"], mr.inputs["Value"]); b.inputs["Emission Color"].default_value = (1.0, 0.42, 0.12, 1)
    val = N.new("ShaderNodeValue"); val.outputs[0].default_value = 0.0; m["val"] = val.name
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(mr.outputs[0], mu.inputs[0]); L.new(val.outputs[0], mu.inputs[1]); L.new(mu.outputs[0], b.inputs["Emission Strength"])
    return m
def melt_mat(name, glow=1.1):
    """Molten silicon: a liquid-metal mirror (it reflects the hot crucible wall and the dark crystal) that glows orange-white
    from its own heat, with slow ripples."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.08, 0.08, 0.09, 1); b.inputs["Metallic"].default_value = 1.0; b.inputs["Roughness"].default_value = 0.08
    b.inputs["Emission Color"].default_value = (1.0, 0.2, 0.01, 1); val = N.new("ShaderNodeValue"); val.outputs[0].default_value = glow; m["val"] = val.name
    L.new(val.outputs[0], b.inputs["Emission Strength"])
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 14; nz.inputs["Detail"].default_value = 3
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.08
    L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"]); FU.setdefault("noise", []).append(nz)
    return m
def ingot_profile(L_, R=0.15):
    """The crystal's outline (r, z up from its foot at the melt) once it is L_ m long: seed 0.4 m above, a thin neck (Dash
    necking), a shoulder widening to R, then the straight body."""
    prof = []; neck, sh = 0.12, 0.18
    for k in range(64):
        z = L_ * k / 63; d = L_ - z   # d = distance from the top (where growth started)
        if d < neck: r = 0.004
        elif d < neck + sh: u = (d - neck) / sh; r = 0.004 + (R - 0.004) * math.sin(u * 1.5708) ** 1.3
        else: r = R
        r *= 1 + 0.012 * (math.cos(z * 0) if False else 1)
        prof.append((r, z))
    prof[0] = (prof[0][0] * 0.97, 0.0)
    return [(0.0, 0.0)] + prof + [(0.0, L_)]
def build_puller():
    cl = coll("puller"); P_ = PULL
    floor = grid("p_floor", P_.x - 15, P_.x + 15, P_.y - 15, P_.y + 15, 3.0, lambda x, y: 0.0, flat("p_floor", (0.55, 0.56, 0.58), rough=0.35)); move_to(floor, cl)
    ss = steel_mat("p_ss"); cut = (math.radians(-10), math.radians(190))   # the half toward the camera (-y) is cut away
    # main chamber: a steel drum 1.6 m across on legs, a dome, and the long pull chamber above (where the crystal rises)
    Z0 = 0.9
    lathe("p_chamber", [(0.8, Z0), (0.8, Z0 + 1.2), (0.62, Z0 + 1.55), (0.3, Z0 + 1.7)], ss, cl, 72, cut).modifiers.new("s", "SOLIDIFY").thickness = 0.03
    lathe("p_pull", [(0.28, Z0 + 1.7), (0.28, Z0 + 4.6)], ss, cl, 48, cut).modifiers.new("s", "SOLIDIFY").thickness = 0.02
    lathe("p_base", [(0.0, Z0), (0.82, Z0), (0.82, Z0 + 0.06), (0.0, Z0 + 0.06)], ss, cl, 72)
    for k in range(4):
        a = k * 1.5708 + 0.785; cyl("p_leg", P_ + V((math.cos(a) * 0.65, math.sin(a) * 0.65, 0)), P_ + V((math.cos(a) * 0.65, math.sin(a) * 0.65, Z0)), 0.05, ss, cl, 12)
    for o in [o for o in cl.objects if o.name.startswith(("p_chamber", "p_pull", "p_base"))]: o.location += P_
    # inside: graphite heater (glowing slots), insulation, susceptor cup, quartz crucible with the melt
    ins = flat("p_insul", (0.08, 0.08, 0.085), rough=0.95); gr = flat("p_graphite", (0.1, 0.1, 0.11), rough=0.55, metal=0.2)
    lathe("p_ins", [(0.72, Z0 + 0.1), (0.72, Z0 + 1.0)], ins, cl, 64, cut).modifiers.new("s", "SOLIDIFY").thickness = 0.08
    heat = glow_mat("p_heat", (1.0, 0.3, 0.06), 1.6, 0.25, 4.0); PU["heat"] = heat
    lathe("p_heater", [(0.56, Z0 + 0.25), (0.56, Z0 + 0.85)], heat, cl, 64, cut).modifiers.new("s", "SOLIDIFY").thickness = 0.02
    lathe("p_susc", [(0.0, Z0 + 0.3), (0.46, Z0 + 0.3), (0.48, Z0 + 0.42), (0.48, Z0 + 0.8)], gr, cl, 64, cut).modifiers.new("s", "SOLIDIFY").thickness = 0.02
    qz = bpy.data.materials.new("p_quartz"); qz.use_nodes = True; b = qz.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.12, 0.11, 0.1, 1); b.inputs["Roughness"].default_value = 0.7
    b.inputs["Emission Color"].default_value = (1.0, 0.22, 0.02, 1); b.inputs["Emission Strength"].default_value = 0.35
    lathe("p_cruc", [(0.0, Z0 + 0.32), (0.4, Z0 + 0.34), (0.44, Z0 + 0.42), (0.45, Z0 + 0.78)], qz, cl, 64, cut).modifiers.new("s", "SOLIDIFY").thickness = 0.012
    for o in [o for o in cl.objects if o.name.startswith(("p_ins", "p_heater", "p_susc", "p_cruc"))]: o.location += P_
    # the melt: a white-orange liquid surface (its level set per frame) and the chunks of pure polysilicon that melt into it
    melt = melt_mat("p_melt"); PU["melt_m"] = melt
    PU["melt"] = cyl("p_melt", P_ + V((0, 0, Z0 + 0.36)), P_ + V((0, 0, Z0 + 0.37)), 0.435, melt, cl, 64)
    PU["Z0"] = Z0
    chunk_m = flat("p_poly", (0.33, 0.34, 0.37), rough=0.18, metal=0.9)
    g = random.Random(4); src = lump_mesh("p_chunk_src", 1.0, 3, cl, chunk_m); PU["chunks"] = Inst("p_chunks", src, 260, cl)
    PU["chunk_pts"] = []
    for k in range(260):
        r = 0.4 * math.sqrt(g.random()); a = g.random() * 6.283; z = Z0 + 0.38 + g.random() * 0.36 * (1 - (r / 0.45) ** 2) + 0.04
        PU["chunk_pts"].append((V((P_.x + math.cos(a) * r, P_.y + math.sin(a) * r, z)), g.uniform(0.03, 0.06), (g.random() * 6, g.random() * 6, g.random() * 6)))
    # the seed holder, cable and the growing crystal (mesh rebuilt each frame)
    cable = flat("p_cable", (0.6, 0.6, 0.62), rough=0.3, metal=1.0); PU["cable"] = cyl("p_cable", (0, 0, 0), (0, 0, 1), 0.003, cable, cl, 8); PU["cable"].data.transform(Matrix.Translation((0, 0, 0.5)))
    PU["chuck"] = cyl("p_chuck", (0, 0, 0), (0, 0, 0.08), 0.02, ss, cl, 16); PU["chuck"].data.transform(Matrix.Translation((0, 0, 0.04)))
    PU["si_m"] = si_mat(); PU["ingot"] = mesh_obj("p_ingot", [], [], PU["si_m"], coll=cl)
    PU["seed"] = box("p_seed", (0, 0, 0), (0.009, 0.009, 0.1), si_mat("si_seed"), cl); PU["seed"].data.transform(Matrix.Translation((0, 0, 0.05)))
    # the meniscus: the bright ring of liquid that climbs the crystal's foot where it leaves the melt
    PU["menis"] = ring("p_menis", V((0, 0, 0)), 0.98, 1.35, 0.02, emit("p_menis", (1.0, 0.55, 0.15), 3.0), cl, 64)
    # lights: soft hall light (the fab is bright), the melt's glow
    PU["key"] = area_light("p_key", P_ + V((-3, -4, 5)), P_ + V((0, 0, 1.5)), 4, 1500, (0.95, 0.97, 1.0), cl)
    area_light("p_back", P_ + V((3, 4, 4)), P_ + V((0, 0, 1.5)), 4, 800, (0.9, 0.95, 1.0), cl)
    PU["glow"] = point_light("p_glow", P_ + V((0, 0, Z0 + 0.6)), 120, (1.0, 0.55, 0.25), cl, 0.3); PU["glow"].visible_glossy = False
    # the man beside it for size: Rocketbox (MIT) in a cleanroom suit
    arm, body = avatar("suit", "Medical_Male_01", "m152", "tech", P_ + V((1.45, -0.6, 0)), -35)
    move_to(arm, cl); move_to(body, cl); PU["tech"] = (arm, body)
    arms_down(arm); suit_up(arm, body, -35, cl)
def arms_down(arm):
    for sd in ("Bip01 L ", "Bip01 R "):
        aim(arm, sd + "UpperArm", sd + "Forearm", ((0.1 if "L" in sd else -0.1), 0.02, -1)); aim(arm, sd + "Forearm", sd + "Hand", (0.0, -0.15, -1))
def puller_state(t, melt_k, seed_z, length, rot, hot):
    """melt_k 0..1 chunks melted; seed_z = height of the crystal's foot above the melt (0 = touching); length = grown length."""
    for nz in FU.get("noise", []): nz.inputs["W"].default_value = t * 0.6
    P_ = PULL; Z0 = PU["Z0"]; lvl = Z0 + 0.36 + 0.22 * melt_k - 0.18 * clamp(length / 1.6) * melt_k
    PU["melt"].location.z = lvl + 0.005
    P, R_, S = [], [], []
    for (p, s_, r_) in PU["chunk_pts"]:
        sink = melt_k * 0.5; z = p.z - sink * (1 + (p.z - Z0 - 0.4) * 3)
        sc_ = s_ * clamp(1 - melt_k * 1.1 + (p.z - Z0 - 0.4) * 0.3 * melt_k)
        if z < lvl - s_ * 0.5 or sc_ <= 0.004: continue
        P.append(V((p.x, p.y, z))); R_.append(r_); S.append((sc_, sc_, sc_))
    PU["chunks"].set(P, R_, S)
    foot = lvl + seed_z
    prof = ingot_profile(max(length, 0.0005)); me = PU["ingot"].data; me.clear_geometry()
    seg = 64; vs, fs = [], []
    for k in range(seg):
        a = k / seg * 6.283 + rot
        for (r, z) in prof:
            rr = r * (1 + 0.018 * max(0.0, math.cos(4 * a)) ** 8)   # the four growth ridges of a <100> crystal
            vs.append((math.cos(a) * rr, math.sin(a) * rr, z))
    m = len(prof)
    for k in range(seg):
        for j in range(m - 1): fs.append((k * m + j, ((k + 1) % seg) * m + j, ((k + 1) % seg) * m + j + 1, k * m + j + 1))
    me.from_pydata(vs, [], fs); me.update()
    for p in me.polygons: p.use_smooth = True
    PU["ingot"].location = (P_.x, P_.y, foot); mat_val(PU["si_m"], hot)
    r0 = max(prof[0][0], 0.0045); PU["menis"].location = (P_.x, P_.y, lvl + 0.006); PU["menis"].scale = (r0, r0, 1.0); PU["menis"].hide_render = seed_z > 0.002 or melt_k < 0.9
    top = foot + length; PU["seed"].location = (P_.x, P_.y, top); PU["seed"].rotation_euler.z = rot; top += 0.1
    PU["chuck"].location = (P_.x, P_.y, top); PU["cable"].location = (P_.x, P_.y, top + 0.08); PU["cable"].scale = (1, 1, max(0.01, Z0 + 4.6 - top - 0.08))
    PU["cable"].rotation_mode = "XYZ"; PU["cable"].rotation_euler = (0, 0, 0)

# ================================================================ STATION E: the diamond wire saw and a polished wafer (real scale)
SAW = V((0, 0, 0))
SA = {}
def wafer_mesh(name, r, th, mat, cl, notch=True, seg=128):
    """A 300 mm wafer: a thin disc with rounded edge and the small orientation notch."""
    vs, fs = [], []
    for k in range(seg):
        a = k / seg * 6.283; rr = r
        if notch:
            d = abs(((a - 4.712 + 3.1416) % 6.283) - 3.1416)
            if d < 0.012: rr = r - 0.0012 * (1 - d / 0.012)
        for z in (-th / 2, th / 2): vs.append(V((math.cos(a) * rr, math.sin(a) * rr, z)))
    vs += [V((0, 0, -th / 2)), V((0, 0, th / 2))]; cb, ct = len(vs) - 2, len(vs) - 1
    for k in range(seg):
        k1 = (k + 1) % seg; fs.append((2 * k, 2 * k1, 2 * k1 + 1, 2 * k + 1)); fs.append((cb, 2 * k1, 2 * k)); fs.append((ct, 2 * k + 1, 2 * k1 + 1))
    o = mesh_obj(name, vs, fs, mat, coll=cl); return o
def mirror_si():
    m = flat("si_mirror", (0.55, 0.57, 0.62), rough=0.02, metal=1.0); return m
def strip_mat(name, n=3.0, hi=4.0, lo=0.4):
    """A softbox seen only in reflections: bright bands on a dim panel, so a mirror reads as a mirror."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"])
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs["Vector"])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = n; L.new(sep.outputs["Y"], mu.inputs[0])
    fr = N.new("ShaderNodeMath"); fr.operation = "FRACT"; L.new(mu.outputs[0], fr.inputs[0])
    lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; lt.inputs[1].default_value = 0.35; L.new(fr.outputs[0], lt.inputs[0])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = lo; mr.inputs["To Max"].default_value = hi; L.new(lt.outputs[0], mr.inputs["Value"])
    em = N.new("ShaderNodeEmission"); L.new(mr.outputs[0], em.inputs["Strength"]); L.new(em.outputs[0], N["Material Output"].inputs["Surface"]); return m
def kerf_mat(pitch):
    """The ingot in the saw: grey crystal; below the wire web (a height set per frame) it is already cut into wafers,
    so thin dark kerfs show every `pitch` metres along x."""
    m = si_mat("si_saw"); N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs["Vector"])
    d = N.new("ShaderNodeMath"); d.operation = "DIVIDE"; d.inputs[1].default_value = pitch; L.new(sep.outputs["X"], d.inputs[0])
    fr = N.new("ShaderNodeMath"); fr.operation = "FRACT"; L.new(d.outputs[0], fr.inputs[0])
    lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; lt.inputs[1].default_value = 0.2; L.new(fr.outputs[0], lt.inputs[0])
    web = N.new("ShaderNodeValue"); web.outputs[0].default_value = -1.0; m["web"] = web.name
    below = N.new("ShaderNodeMath"); below.operation = "LESS_THAN"; L.new(sep.outputs["Z"], below.inputs[0]); L.new(web.outputs[0], below.inputs[1])
    k = N.new("ShaderNodeMath"); k.operation = "MULTIPLY"; L.new(lt.outputs[0], k.inputs[0]); L.new(below.outputs[0], k.inputs[1])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (0.42, 0.44, 0.48, 1); mx.inputs["B"].default_value = (0.01, 0.01, 0.012, 1)
    L.new(k.outputs[0], mx.inputs["Factor"]); L.new(mx.outputs["Result"], b.inputs["Base Color"])
    rr = N.new("ShaderNodeMapRange"); rr.inputs["To Min"].default_value = 0.12; rr.inputs["To Max"].default_value = 0.9; L.new(k.outputs[0], rr.inputs["Value"]); L.new(rr.outputs[0], b.inputs["Roughness"])
    SA["kerf"] = m; return m
def build_saw():
    cl = coll("saw"); S_ = SAW
    floor = grid("s_floor", S_.x - 12, S_.x + 12, S_.y - 12, S_.y + 12, 3.0, lambda x, y: 0.0, flat("s_floor", (0.5, 0.52, 0.55), rough=0.3)); move_to(floor, cl)
    ss = steel_mat("s_ss"); blue = flat("s_paint", (0.82, 0.83, 0.85), rough=0.35)
    # the ingot lies along x on a beam that pushes it down through a web of wires stretched between two grooved rollers
    Lg, R = 0.9, 0.15; SA["L"] = Lg
    SA["ingot"] = cyl("s_ingot", (-Lg / 2, 0, 0), (Lg / 2, 0, 0), R, kerf_mat(Lg / 950), cl, 96)
    SA["beam"] = box("s_beam", (0, 0, 0), (Lg + 0.1, 0.12, 0.08), flat("s_glue", (0.15, 0.15, 0.16), rough=0.6), cl)
    # rollers (polymer coated, grooved), below the ingot; the wire web on top of them
    Zr = 1.18; SA["Zr"] = Zr
    rol = flat("s_roller", (0.62, 0.66, 0.6), rough=0.45); N = rol.node_tree.nodes; Ln = rol.node_tree.links
    wv = N.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "X"; wv.inputs["Scale"].default_value = 1.0
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (100, 1, 1); Ln.new(tc.outputs["Object"], mp.inputs["Vector"]); Ln.new(mp.outputs["Vector"], wv.inputs["Vector"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.6; Ln.new(wv.outputs["Fac"], bp.inputs["Height"]); Ln.new(bp.outputs["Normal"], N["Principled BSDF"].inputs["Normal"])   # the wire grooves
    for y in (-0.32, 0.32):
        cyl("s_roll", S_ + V((-0.6, y, Zr - 0.14)), S_ + V((0.6, y, Zr - 0.14)), 0.14, rol, cl, 64)
        for x in (-0.66, 0.66): cyl("s_axle", S_ + V((x - 0.06, y, Zr - 0.14)), S_ + V((x + 0.06, y, Zr - 0.14)), 0.05, ss, cl, 24)
    wire = flat("s_wire", (0.7, 0.7, 0.72), rough=0.25, metal=1.0); SA["wire_m"] = wire
    n = 950; wsrc = unit_cyl("s_wire_src", wire, cl, 6); SA["wires"] = Inst("s_wires", wsrc, n * 2, cl); SA["n"] = n   # 0.95 mm pitch: a 0.775 mm wafer + the cut
    # the machine around it: frame, doors open, slurry nozzles
    dark = flat("s_dark", (0.12, 0.13, 0.14), rough=0.4)
    for (c, s_, m_) in (((0, 0.8, 1.4), (1.8, 0.1, 2.8), blue), ((0, 0, 0.4), (1.6, 1.3, 0.8), dark), ((0, 0.55, 2.7), (1.6, 0.6, 0.2), blue)):
        box("s_frame", S_ + V(c), s_, m_, cl, 0.01)
    for x in (-0.7, 0.7): box("s_guide", S_ + V((x, 0.55, 1.9)), (0.08, 0.08, 1.6), ss, cl)
    for y in (-0.22, 0.22): cyl("s_nozzle", S_ + V((-0.5, y, Zr + 0.55)), S_ + V((0.5, y, Zr + 0.55)), 0.02, ss, cl, 12)
    area_light("s_key", S_ + V((-1.5, -2.5, 2.8)), S_ + V((0, 0, 1.1)), 2.0, 250, (1, 1, 1), cl)
    area_light("s_top", S_ + V((0.5, -0.6, 2.5)), S_ + V((0, 0, 1.1)), 1.0, 80, (1, 0.98, 0.95), cl)
    # the cut wafers (shown once the cut is through) and one polished wafer held up to the light
    SA["slices"] = Inst("s_slices", wafer_mesh("s_slice_src", R, 0.00078, si_mat("si_cut"), cl, False), n, cl)
    SA["hero"] = wafer_mesh("s_hero", R, 0.000775, mirror_si(), cl); SA["hero"].location = S_ + V((0, -1.0, -5))
    # what the polished wafer reflects: a big soft panel above and behind the camera (never seen directly)
    sb = box("s_softbox", S_ + V((-0.25, -1.35, 2.5)), (3.0, 3.0, 0.01), strip_mat("s_sb", 1.2), cl)
    sb.rotation_euler = (V((0, -0.55, 1.55)) - V((-0.25, -1.35, 2.5))).to_track_quat("Z", "Y").to_euler(); sb.visible_camera = False; sb.visible_diffuse = False; sb.visible_shadow = False
def saw_state(t, cut, spread, hero_k, rot=0.0):
    """cut 0..1: how far the ingot has gone down through the wires; spread 0..1: the wafers fanned out; hero_k: the polished wafer."""
    S_ = SAW; Zr = SA["Zr"]; Lg = SA["L"]; R = 0.15; n = SA["n"]; pitch = Lg / n
    zc = Zr + R + 0.002 - cut * (2 * R + 0.004)   # ingot centre height
    SA["ingot"].location = S_ + V((0, 0, zc)); SA["ingot"].hide_render = spread > 0
    SA["beam"].location = S_ + V((0, 0, zc + R + 0.04 + 0.45 * sm(spread)))
    m = SA["kerf"]; m.node_tree.nodes[m["web"]].outputs[0].default_value = (Zr - zc) if cut > 0 else -1.0
    P, Ro, Sc = [], [], []
    for k in range(n):
        x = -Lg / 2 + (k + 0.5) * pitch
        for y0, y1 in (((-0.32, Zr), (0.32, Zr)),):
            a, b = S_ + V((x, y0[0], Zr)), S_ + V((x, y1[0], Zr))
            # the web bows down where the ingot presses on it
            if cut > 0 and spread == 0:
                mid = S_ + V((x, 0, Zr - 0.006 * min(1.0, cut * 8)))   # the web bows a little under the load
                for (p0, p1) in ((a, mid), (mid, b)):
                    r_, s_ = bond_xf(p0, p1, 0.00009); P.append((p0 + p1) / 2); Ro.append(r_); Sc.append(s_)
            else:
                r_, s_ = bond_xf(a, b, 0.00009); P.append((a + b) / 2); Ro.append(r_); Sc.append(s_)
    SA["wires"].set(P, Ro, Sc)
    if spread > 0:
        WP, WR, WS = [], [], []
        for k in range(n):
            x = -Lg / 2 + (k + 0.5) * pitch; e = max(0, k - (n - 36)); x2 = x + sm(spread) * e * 0.012   # the last wafers fan out like a deck of cards
            WP.append(S_ + V((x2, 0, zc + 0.45 * sm(spread)))); WR.append((0, math.radians(90) - sm(spread) * e * 0.01, 0)); WS.append((1, 1, 1))
        SA["slices"].set(WP, WR, WS)
    else: SA["slices"].set([], None, None)
    if hero_k > 0:
        SA["hero"].location = S_ + V((0, -0.55, 1.55)) + V((0, 0, (1 - sm(hero_k)) * -0.4))
        SA["hero"].rotation_mode = "ZXY"; SA["hero"].rotation_euler = (math.radians(70) - 0.3 * sm(hero_k), 0, rot)   # spin about its own axis, then tilt
    else: SA["hero"].location = S_ + V((0, -1.0, -5))

# ================================================================ STATION F: the fab (cleanroom, yellow light) and the EUV machine, real scale
FAB = V((0, 0, 0))
FA = {}
def panel_mat(name, rgb=(0.86, 0.87, 0.88), rough=0.35, seams=0.0):
    """Machine skin: painted panels (with panel seams every `seams` metres); an alpha value (x-ray) state() can lower so the inside shows."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    if seams:
        tc = N.new("ShaderNodeTexCoord"); br = N.new("ShaderNodeTexBrick"); br.offset = 0.0; br.inputs["Scale"].default_value = 1.0 / seams
        br.inputs["Mortar Size"].default_value = 0.008; br.inputs["Brick Width"].default_value = 1.0; br.inputs["Row Height"].default_value = 1.6
        br.inputs["Color1"].default_value = (*rgb, 1); br.inputs["Color2"].default_value = tuple(c * 0.96 for c in rgb) + (1,); br.inputs["Mortar"].default_value = (0.25, 0.25, 0.26, 1)
        L.new(tc.outputs["Generated"] if False else tc.outputs["Object"], br.inputs["Vector"]); L.new(br.outputs["Color"], b.inputs["Base Color"])
        bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.5; bp.invert = True; L.new(br.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); val = N.new("ShaderNodeValue"); val.outputs[0].default_value = 1.0; m["val"] = val.name
    L.new(val.outputs[0], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    # x-ray edges: a blue rim where the skin is seen edge-on, so the hull's shape stays readable while it is clear
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.15; em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.35, 0.7, 1.0, 1)
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L.new(val.outputs[0], inv.inputs[1])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(lw.outputs["Facing"], mu.inputs[0]); L.new(inv.outputs[0], mu.inputs[1])
    mu2 = N.new("ShaderNodeMath"); mu2.operation = "MULTIPLY"; mu2.inputs[1].default_value = 2.0; L.new(mu.outputs[0], mu2.inputs[0]); L.new(mu2.outputs[0], em.inputs["Strength"])
    ad = N.new("ShaderNodeAddShader"); L.new(mx.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    return m
def beam_mat(name, rgb, s=3.0, alpha=0.3):
    """A light beam drawn as glowing glass-free haze: emission mixed with transparency (strength set per frame)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N["Principled BSDF"])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*rgb, 1); tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
    val = N.new("ShaderNodeValue"); val.outputs[0].default_value = s; m["val"] = val.name; L.new(val.outputs[0], em.inputs["Strength"])
    mx.inputs["Fac"].default_value = alpha; L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    return m
def mirror_mat(name="ml_mirror"):
    """An EUV mirror: a multilayer coating looks like a faintly coloured (bronze-violet) perfect mirror."""
    m = flat(name, (0.75, 0.62, 0.55), rough=0.02, metal=1.0); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Coat Weight"].default_value = 1.0; b.inputs["Coat Tint"].default_value = (0.8, 0.7, 1.0, 1)
    if "Thin Film Thickness" in b.inputs: b.inputs["Thin Film Thickness"].default_value = 450
    return m
def dish(name, c, axis, r, depth, mat, cl, hole=0.0, seg=64):
    """A concave mirror (paraboloid cap), centred at c, opening along `axis`."""
    prof = []
    for k in range(13):
        rr = hole + (r - hole) * k / 12; prof.append((rr, depth * (rr / r) ** 2))
    o = lathe(name, prof, mat, cl, seg); o.modifiers.new("s", "SOLIDIFY").thickness = r * 0.06
    o.location = c; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = V((0, 0, 1)).rotation_difference(V(axis).normalized()); return o
def build_fab():
    cl = coll("fab"); F_ = FAB; g = random.Random(31)
    # the cleanroom: raised perforated floor, white walls, a ceiling of fan-filter units, all under yellow light
    # (lithography bays use yellow light: it has no blue or UV that would expose the resist)
    flo = flat("c_floor", (0.72, 0.73, 0.74), rough=0.3); N = flo.node_tree.nodes; Ln = flo.node_tree.links
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 1.0; br.inputs["Mortar Size"].default_value = 0.01; br.offset = 0.0
    br.inputs["Color1"].default_value = (0.72, 0.73, 0.74, 1); br.inputs["Color2"].default_value = (0.68, 0.69, 0.7, 1); br.inputs["Mortar"].default_value = (0.3, 0.3, 0.32, 1)
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 0.6, 1 / 1.2, 1); Ln.new(tc.outputs["Object"], mp.inputs["Vector"]); Ln.new(mp.outputs["Vector"], br.inputs["Vector"])
    Ln.new(br.outputs["Color"], N["Principled BSDF"].inputs["Base Color"])
    fl = grid("c_floor", F_.x - 30, F_.x + 30, F_.y - 20, F_.y + 20, 4.0, lambda x, y: 0.0, flo); move_to(fl, cl)
    wall = flat("c_wall", (0.85, 0.85, 0.84), rough=0.5)
    for (c, s_) in (((0, 20, 3.5), (60, 0.2, 7)), ((0, -20, 3.5), (60, 0.2, 7)), ((30, 0, 3.5), (0.2, 40, 7)), ((-30, 0, 3.5), (0.2, 40, 7))): box("c_wall", F_ + V(c), s_, wall, cl)
    ffu = glow_mat("c_ffu", (1.0, 0.72, 0.25), 0.45); FA["ffu_m"] = ffu; frame = flat("c_grid", (0.6, 0.6, 0.6), rough=0.4)
    box("c_ceiling", F_ + V((0, 0, 7.05)), (60, 40, 0.1), frame, cl)
    src = box("c_ffu_src", (0, 0, 0), (1.12, 1.12, 0.02), ffu, cl); pts = []
    for i in range(-24, 25):
        for j in range(-16, 17): pts.append(F_ + V((i * 1.2, j * 1.2, 6.99)))
    FA["ffu"] = Inst("c_ffus", src, len(pts), cl); FA["ffu"].set(pts)
    # overhead transport: a rail with FOUP pods (the sealed boxes wafers ride in) gliding along it
    rail = flat("c_rail", (0.55, 0.56, 0.58), rough=0.3, metal=0.8)
    for y in (-3.0, 6.0): box("c_rail", F_ + V((0, y, 5.6)), (58, 0.25, 0.12), rail, cl)
    foup = box("c_foup_src", (0, 0, 0), (0.39, 0.33, 0.34), flat("c_foup", (0.85, 0.86, 0.88), rough=0.25), cl, 0.03)
    FA["foups"] = Inst("c_foups", foup, 14, cl); FA["foup_ph"] = [g.random() for _ in range(14)]
    # rows of other tools (etch, deposition, clean) along the bay
    tool = panel_mat("c_tool", (0.88, 0.88, 0.87), seams=0.9); dark = flat("c_dark", (0.12, 0.12, 0.13), rough=0.4)
    for k in range(-5, 6):
        for y in (-12.0, 12.0):
            if abs(k) < 2 and y < 0: continue
            box("c_tool", F_ + V((k * 5.0, y, 1.3)), (3.6, 3.0, 2.6), tool, cl, 0.04); box("c_tool_win", F_ + V((k * 5.0, y + (1.51 if y < 0 else -1.51), 1.6)), (1.6, 0.02, 0.6), dark, cl)
    # ---- the EUV scanner: about the size of a bus (14 m long with its source); white panels, the skin goes x-ray later
    M = F_ + V((0, 0, 0)); FA["M"] = M
    skin = panel_mat("euv_skin", (0.9, 0.9, 0.89), 0.3, seams=1.1); FA["skin"] = skin; band = panel_mat("euv_band", (0.18, 0.32, 0.55), 0.35); FA["band"] = band
    main = box("euv_main", M + V((0.8, 0, 1.75)), (6.4, 3.4, 3.5), skin, cl, 0.12)
    src_ = box("euv_src", M + V((-4.6, 0, 1.6)), (3.2, 3.0, 3.2), skin, cl, 0.12)
    box("euv_handler", M + V((5.2, -0.4, 1.2)), (2.4, 2.4, 2.4), skin, cl, 0.1)
    box("euv_band", M + V((0.8, -1.72, 2.3)), (6.4, 0.04, 0.25), band, cl); box("euv_band2", M + V((-4.6, -1.52, 2.3)), (3.2, 0.04, 0.25), band, cl)
    for x in (-1.6, 0.8, 3.2): box("euv_cab", M + V((x, 0.0, 3.65)), (1.8, 2.6, 0.3), skin, cl, 0.05)   # cable trays / cabinets on top
    # front details: an operator screen, warning stickers, a signal light tower, the vacuum pumps' vents
    scr_m = panel_mat("euv_scr", (0.02, 0.03, 0.05), 0.15); b_ = scr_m.node_tree.nodes["Principled BSDF"]; b_.inputs["Emission Color"].default_value = (0.2, 0.5, 1.0, 1); b_.inputs["Emission Strength"].default_value = 1.2
    box("euv_screen", M + V((-1.4, -1.73, 1.55)), (0.6, 0.04, 0.42), scr_m, cl, 0.01)
    yel = panel_mat("euv_sticker", (0.95, 0.75, 0.05), 0.4)
    for x in (-2.0, 1.2, 3.4): box("euv_sticker", M + V((x, -1.72, 2.85)), (0.22, 0.02, 0.22), yel, cl)
    vent = panel_mat("euv_vent", (0.3, 0.31, 0.33), 0.5, seams=0.06)
    for x in (2.2, 3.4): box("euv_vent", M + V((x, -1.72, 0.7)), (0.9, 0.02, 0.6), vent, cl)
    for k, rgb in enumerate(((0.1, 1.0, 0.2), (1.0, 0.7, 0.05), (1.0, 0.1, 0.05))):
        lm = panel_mat("euv_lamp%d" % k, rgb, 0.3); bl = lm.node_tree.nodes["Principled BSDF"]; bl.inputs["Emission Color"].default_value = (*rgb, 1); bl.inputs["Emission Strength"].default_value = 3.0 if k == 0 else 0.2
        cyl("euv_lamp", M + V((3.7, -1.4, 3.55 + k * 0.09)), M + V((3.7, -1.4, 3.63 + k * 0.09)), 0.05, lm, cl, 16)
    FA["hull"] = [o for o in cl.objects if o.name.startswith("euv_")]
    # ---- inside (seen when the skin goes clear): source, collector, illuminator, mask, projection mirrors, wafer stage
    mm = mirror_mat(); steel = steel_mat("euv_ss", (0.5, 0.5, 0.52), 0.3)
    PL = M + V((-4.5, 0, 1.4)); FA["plasma_at"] = PL   # primary focus: where the tin is hit
    cutF = (math.radians(0), math.radians(180))   # inner housings are drawn cut open on the camera's side (-y)
    vs_m = steel_mat("euv_vs", (0.45, 0.45, 0.47), 0.35)
    vessel = lathe("euv_vessel", [(0.15, -1.0), (0.75, -0.95), (0.95, 0.0), (0.7, 0.85), (0.2, 1.1)], vs_m, cl, 48, (math.radians(-90), math.radians(90)))
    vessel.modifiers.new("s", "SOLIDIFY").thickness = 0.03; vessel.location = PL; vessel.rotation_euler = (0, math.radians(90), 0); FA["vessel"] = vessel
    for (a_, b_, r_) in ((M + V((-2.6, 0, 1.4)), M + V((-0.6, 0, 1.4)), 0.55), (M + V((1.45, 0, 0.75)), M + V((1.45, 0, 3.05)), 0.75)):
        h_ = lathe("euv_house", [(r_, 0.0), (r_, (b_ - a_).length)], vs_m, cl, 48, cutF); h_.modifiers.new("s", "SOLIDIFY").thickness = 0.02
        h_.location = a_; h_.rotation_mode = "QUATERNION"; h_.rotation_quaternion = V((0, 0, 1)).rotation_difference((b_ - a_).normalized())
    truss = flat("euv_truss", (0.2, 0.21, 0.23), rough=0.4, metal=0.6)
    for x in (-3.2, -1.0, 0.4, 2.6):
        for y in (0.9,):
            cyl("euv_post", M + V((x, y, 0.0)), M + V((x, y, 3.3)), 0.06, truss, cl, 12)
    cyl("euv_beam_rail", M + V((-3.2, 0.9, 3.3)), M + V((2.6, 0.9, 3.3)), 0.06, truss, cl, 12)
    FA["collector"] = dish("euv_coll", PL + V((-0.55, 0, 0)), (1, 0, 0), 0.38, 0.28, mm, cl, hole=0.05)
    FA["nozzle"] = cyl("euv_nozzle", PL + V((0, 0, 0.75)), PL + V((0, 0, 0.35)), 0.03, steel, cl, 16, r1=0.008)
    cyl("euv_catch", PL + V((0, 0, -0.45)), PL + V((0, 0, -0.75)), 0.06, steel, cl, 16)
    drop_src = sphere("euv_drop_src", (0, 0, 0), 1.0, flat("tin", (0.75, 0.76, 0.8), rough=0.1, metal=1.0), cl, 12, 6)
    FA["drops"] = Inst("euv_drops", drop_src, 40, cl)
    # the light path (points): plasma -> collector -> intermediate focus -> 2 illuminator mirrors -> mask (top) -> 6 projection mirrors -> wafer
    IF = M + V((-2.6, 0, 1.4)); I1 = M + V((-1.4, 0, 0.9)); I2 = M + V((-0.9, 0, 2.6)); MK = M + V((0.4, 0, 3.15))
    O = [M + V((0.9, 0, 2.2)), M + V((1.5, 0, 2.95)), M + V((1.0, 0, 1.6)), M + V((1.9, 0, 2.3)), M + V((1.2, 0, 1.1)), M + V((1.9, 0, 1.55))]
    WF = M + V((1.3, 0, 0.55)); FA["path"] = [PL, PL + V((-0.45, 0, 0)), IF, I1, I2, MK] + O + [WF]
    for k, p in enumerate([I1, I2] + O):
        prev = FA["path"][FA["path"].index(p) - 1]; nxt = FA["path"][FA["path"].index(p) + 1]
        nrm = ((prev - p).normalized() + (nxt - p).normalized()).normalized()
        rr = 0.16 if k > 1 else 0.2
        d_ = cyl(f"euv_m{k}", p - nrm * 0.05, p, rr, mm, cl, 48); FA.setdefault("mirrors", []).append(d_)
        cyl(f"euv_mount{k}", p - nrm * 0.09, p - nrm * 0.04, rr + 0.03, steel, cl, 48)
        for j in range(3):   # three-point mount legs
            a_ = j * 2.094; side = nrm.orthogonal().normalized(); side2 = nrm.cross(side)
            q = p - nrm * 0.09 + (side * math.cos(a_) + side2 * math.sin(a_)) * (rr * 0.7)
            cyl(f"euv_leg{k}", q, q - nrm * 0.25, 0.012, steel, cl, 8)
    # the mask: a 15 x 15 cm plate, the pattern four times larger than it will print, upside down on its stage
    mask_m = bpy.data.materials.new("mask"); mask_m.use_nodes = True; nt = mask_m.node_tree; N = nt.nodes; Ln = nt.links; b = N["Principled BSDF"]
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 30; br.inputs["Mortar Size"].default_value = 0.2; br.inputs["Color1"].default_value = (0.03, 0.03, 0.04, 1); br.inputs["Color2"].default_value = (0.04, 0.04, 0.05, 1); br.inputs["Mortar"].default_value = (0.7, 0.66, 0.6, 1)
    Ln.new(br.outputs["Color"], b.inputs["Base Color"]); b.inputs["Metallic"].default_value = 0.8; b.inputs["Roughness"].default_value = 0.1
    FA["mask"] = box("euv_mask", MK + V((0, 0, 0.02)), (0.15, 0.15, 0.0064), mask_m, cl); box("euv_rstage", MK + V((0, 0, 0.12)), (0.9, 0.6, 0.15), steel, cl)
    # the wafer on its stage (which races back and forth, scanning under the light)
    FA["wstage"] = box("euv_wstage", WF + V((0, 0, -0.12)), (0.9, 0.9, 0.2), steel, cl); FA["wafer"] = wafer_mesh("euv_wafer", 0.15, 0.000775, mirror_si(), cl); FA["wafer"].location = WF
    FA["mk"] = MK; build_litho(cl, MK, MK.z + 0.02 - 0.0032)
    # beams: the laser (infrared, drawn red) and the EUV light (invisible: drawn purple)
    FA["beam_m"] = plasma_mat("euv_beam", (0.5, 0.15, 1.0)); FA["laser_m"] = plasma_mat("laser_beam", (1.0, 0.02, 0.01))
    FA["beams"] = []
    rad = [0.0, 0.34, 0.02, 0.12, 0.14, 0.06] + [0.09, 0.11, 0.08, 0.1, 0.07, 0.08] + [0.02]
    for k in range(len(FA["path"]) - 1):
        a_, b_ = FA["path"][k], FA["path"][k + 1]
        if k == 0: continue   # plasma -> collector: light goes everywhere; the collector's cone is drawn instead
        o = cyl(f"euv_beam{k}", a_, b_, max(0.015, rad[k]), FA["beam_m"], cl, 24, r1=max(0.015, rad[k + 1])); FA["beams"].append(o)
    o = cyl("euv_beam_cone", PL + V((-0.42, 0, 0)), IF, 0.36, FA["beam_m"], cl, 32, r1=0.01); FA["beams"].append(o)
    laser = cyl("euv_laser", M + V((-7.5, 0, 1.4)), PL, 0.025, FA["laser_m"], cl, 12); FA["laser"] = laser
    FA["plasma_m"] = glow_mat("plasma", (0.75, 0.55, 1.0), 0.0); FA["plasma"] = sphere("euv_plasma", PL, 0.05, FA["plasma_m"], cl, 24, 12)
    # a technician in a cleanroom suit at the tool (Rocketbox Medical_Male_01, MIT, dressed in coverall, hood, goggles, mask)
    arm, body = avatar("suit", "Medical_Male_01", "m152", "fabtech", F_ + V((-9.4, -9.2, 0)), 0)
    move_to(arm, cl); move_to(body, cl); arms_down(arm); suit_up(arm, body, 0, cl)
    # lights: the yellow ceiling does most of it; a soft fill
    area_light("c_fill", F_ + V((-6, -10, 6)), M + V((0, 0, 1.5)), 8, 800, (1.0, 0.85, 0.5), cl)
    FA["inner"] = area_light("euv_inner", M + V((-1.5, -1.2, 3.0)), M + V((-1.5, 0, 1.5)), 3, 0, (0.85, 0.9, 1.0), cl)
# ---------------------------------------------------------------- the lithography explainer (owner 2026-12-17)
FW, FH = 0.026, 0.033   # one exposure field on the wafer = one big chip, 26 x 33 mm
def chip_pattern(w=520, h=660, seed=11):
    """A made-up chip layout (1 = mirror that reflects, 0 = absorber): blocks of wires, memory arrays, pads, split
    recursively like a real floor plan. Used on the mask, in the light, and printed on the wafer."""
    import numpy as np
    g = random.Random(seed); A = np.zeros((h, w), np.float32)
    def fill(x0, y0, x1, y1, depth):
        if depth < 4 and (x1 - x0) > 40 and (y1 - y0) > 40 and (depth < 2 or g.random() < 0.7):
            if (x1 - x0) > (y1 - y0): c = int(g.uniform(0.3, 0.7) * (x1 - x0)) + x0; fill(x0, y0, c, y1, depth + 1); fill(c, y0, x1, y1, depth + 1)
            else: c = int(g.uniform(0.3, 0.7) * (y1 - y0)) + y0; fill(x0, y0, x1, c, depth + 1); fill(x0, c, x1, y1, depth + 1)
            return
        x0 += 4; y0 += 4; x1 -= 4; y1 -= 4   # the gutter between blocks
        if x1 <= x0 or y1 <= y0: return
        k = g.random(); yy, xx = np.mgrid[0:y1 - y0, 0:x1 - x0]
        if k < 0.35: pt = g.choice((4, 6, 8)); B = (yy % pt) < pt / 2          # wires along x
        elif k < 0.6: pt = g.choice((4, 6, 8)); B = (xx % pt) < pt / 2         # wires along y
        elif k < 0.85: pt = g.choice((6, 8)); B = ((xx % pt) < pt * 0.6) & ((yy % pt) < pt * 0.45)   # a memory array
        else: B = ((xx // 10 + yy // 10) % 2) == 0                                 # big pads
        A[y0:y1, x0:x1] = B
    fill(0, 0, w, h, 0); A[:3, :] = A[-3:, :] = 1; A[:, :3] = A[:, -3:] = 1
    im = bpy.data.images.new("chip_pattern", w, h, float_buffer=True); px = np.repeat(A.ravel(), 4); px[3::4] = 1.0
    im.pixels.foreach_set(px); im.pack(); return im
def pattern_node(N, L, im, vec):
    t = N.new("ShaderNodeTexImage"); t.image = im; t.interpolation = "Closest"; t.extension = "CLIP"; L.new(vec, t.inputs["Vector"])
    s = N.new("ShaderNodeSeparateColor"); L.new(t.outputs["Color"], s.inputs["Color"]); return s.outputs[0]
def node_math(N, L):
    def mth(op, a, b_=None, clamp=False):
        n = N.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
        for k, x in enumerate((a, b_)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[k].default_value = x
            else: L.new(x, n.inputs[k])
        return n.outputs[0]
    return mth
def litho_mats(im):
    # mask face: dark absorber; the mirror parts glow purple where the EUV light hits them ('val')
    m = bpy.data.materials.new("litho_mask"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); pc = pattern_node(N, L, im, tc.outputs["UV"])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (0.02, 0.02, 0.025, 1); mx.inputs["B"].default_value = (0.55, 0.5, 0.7, 1)
    L.new(pc, mx.inputs["Factor"]); L.new(mx.outputs["Result"], b.inputs["Base Color"]); b.inputs["Metallic"].default_value = 0.9; b.inputs["Roughness"].default_value = 0.15
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 0.0; m["val"] = v.name
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(pc, mu.inputs[0]); L.new(v.outputs[0], mu.inputs[1])
    b.inputs["Emission Color"].default_value = (0.55, 0.2, 1.0, 1); L.new(mu.outputs[0], b.inputs["Emission Strength"])
    # a ghost: the pattern carried by the light (glowing where the mask reflected, nearly clear elsewhere)
    gm = bpy.data.materials.new("litho_ghost"); gm.use_nodes = True; N = gm.node_tree.nodes; L = gm.node_tree.links; N.remove(N["Principled BSDF"])
    tc = N.new("ShaderNodeTexCoord"); pc = pattern_node(N, L, im, tc.outputs["UV"]); mth = node_math(N, L)
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 0.0; gm["val"] = v.name
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.75, 0.5, 1.0, 1); L.new(mth("MULTIPLY", pc, v.outputs[0]), em.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(mth("ADD", mth("MULTIPLY", pc, 0.3), 0.65), mx.inputs["Fac"])
    L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    return m, gm
def resist_mat(im, order):
    """The light-sensitive film on the wafer: fields already printed show the chip's pattern (purple = exposed), the
    current field is being swept by the bright slit, the rest are still plain film. 'done' = fields done (float)."""
    import numpy as np
    m = bpy.data.materials.new("litho_resist"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; mth = node_math(N, L)
    oi = bpy.data.images.new("field_order", 12, 10, float_buffer=True); px = np.full(12 * 10 * 4, -1.0, np.float32)
    for (i, j), n in order.items(): q = ((j + 5) * 12 + (i + 6)) * 4; px[q:q + 4] = n
    oi.pixels.foreach_set(px); oi.pack()
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs["Vector"])
    fx = mth("ADD", mth("DIVIDE", sep.outputs["X"], FW), 0.5); fy = mth("ADD", mth("DIVIDE", sep.outputs["Y"], FH), 0.5)
    cxy = N.new("ShaderNodeCombineXYZ"); L.new(mth("DIVIDE", mth("ADD", mth("FLOOR", fx), 6.5), 12.0), cxy.inputs[0]); L.new(mth("DIVIDE", mth("ADD", mth("FLOOR", fy), 5.5), 10.0), cxy.inputs[1])
    idx = pattern_node(N, L, oi, cxy.outputs[0])
    lx = mth("FRACT", fx); ly = mth("FRACT", fy); luv = N.new("ShaderNodeCombineXYZ"); L.new(lx, luv.inputs[0]); L.new(ly, luv.inputs[1])
    pat = pattern_node(N, L, im, luv.outputs[0])
    dn = N.new("ShaderNodeValue"); dn.outputs[0].default_value = 0.0; m["done"] = dn.name
    sl = N.new("ShaderNodeValue"); sl.outputs[0].default_value = -1.0; m["slit"] = sl.name   # slit position 0..1 in the current field (-1 = none)
    used = mth("GREATER_THAN", idx, -0.5); fd = mth("FLOOR", dn.outputs[0])
    full = mth("MULTIPLY", used, mth("LESS_THAN", idx, mth("SUBTRACT", fd, 0.5)))
    cur = mth("MULTIPLY", used, mth("LESS_THAN", mth("ABSOLUTE", mth("SUBTRACT", idx, fd)), 0.5))
    part = mth("MULTIPLY", cur, mth("LESS_THAN", ly, sl.outputs[0]))
    expo = mth("MULTIPLY", mth("MAXIMUM", full, part), pat)
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (0.7, 0.33, 0.05, 1); mx.inputs["B"].default_value = (0.12, 0.03, 0.25, 1)
    L.new(expo, mx.inputs["Factor"]); L.new(mx.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.25
    # the scribe lines between fields, the slit glow, a faint self-glow so the film reads inside the dark tool
    edge = mth("MULTIPLY", used, mth("MAXIMUM", mth("GREATER_THAN", mth("ABSOLUTE", mth("SUBTRACT", lx, 0.5)), 0.485), mth("GREATER_THAN", mth("ABSOLUTE", mth("SUBTRACT", ly, 0.5)), 0.485)))
    slit = mth("MULTIPLY", cur, mth("LESS_THAN", mth("ABSOLUTE", mth("SUBTRACT", ly, sl.outputs[0])), 0.05))
    es = mth("ADD", mth("ADD", mth("MULTIPLY", slit, 9.0), mth("MULTIPLY", edge, 0.4)), mth("MULTIPLY", mth("SUBTRACT", 1.0, expo), 0.08))
    ec = N.new("ShaderNodeMix"); ec.data_type = "RGBA"; ec.inputs["A"].default_value = (0.9, 0.45, 0.08, 1); ec.inputs["B"].default_value = (0.6, 0.3, 1.0, 1)
    L.new(mth("MAXIMUM", slit, expo), ec.inputs["Factor"]); L.new(ec.outputs["Result"], b.inputs["Emission Color"]); L.new(es, b.inputs["Emission Strength"])
    return m
def build_litho(cl, MK, mask_z):
    im = chip_pattern(); FA["pat"] = im; mm_, gm = litho_mats(im); FA["lmask_m"] = mm_; FA["ghost_m"] = gm
    # the patterned area on the mask's underside (104 x 132 mm, facing down at the light)
    hw, hh = 0.052, 0.066
    o = mesh_obj("euv_mask_face", [(-hw, -hh, 0), (-hw, hh, 0), (hw, hh, 0), (hw, -hh, 0)], [(0, 1, 2, 3)], mm_, coll=cl)
    o.data.uv_layers.new(); uv = o.data.uv_layers[0].data
    for k, c in enumerate([(0, 0), (0, 1), (1, 1), (1, 0)]): uv[k].uv = c
    o.location = V((MK.x, MK.y, mask_z - 0.0004)); FA["mask_face"] = o
    # ghosts: the same pattern riding the beam (each a camera-facing card; unit size, scaled per frame)
    FA["ghosts"] = []
    for k in range(5):
        g = mesh_obj("euv_ghost", [(-0.5, -0.5, 0), (0.5, -0.5, 0), (0.5, 0.5, 0), (-0.5, 0.5, 0)], [(0, 1, 2, 3)], gm, coll=cl)
        g.data.uv_layers.new(); uv = g.data.uv_layers[0].data
        for j, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv[j].uv = c
        g.visible_shadow = False; g.rotation_mode = "QUATERNION"; g.hide_render = True; FA["ghosts"].append(g)
    # the fields on the wafer, printed row by row (snake order), only those wholly on the wafer
    order = {}; n = 0
    for j in range(-4, 5):
        row = [i for i in range(-5, 6) if all(math.hypot((i + sx * 0.5) * FW, (j + sy * 0.5) * FH) < 0.146 for sx in (-1, 1) for sy in (-1, 1))]
        for i in (row if (j + 4) % 2 == 0 else row[::-1]): order[(i, j)] = n; n += 1
    FA["order"] = sorted(order, key=order.get); FA["nfields"] = n
    FA["resist_m"] = resist_mat(im, order)
    FA["resist"] = wafer_mesh("euv_resist", 0.1495, 0.00005, FA["resist_m"], cl, notch=False); FA["resist"].hide_render = True
def litho_state(k_mask, ghost_u0, ghost_k, done, cam):
    """k_mask: mask glow; ghosts at u0 + k/5 of the way mask -> wafer, ghost_k brightness; done: fields printed (float;
    its fraction = the slit's sweep of the current field). Returns the wafer offset that puts the slit under the beam."""
    mat_val(FA["lmask_m"], 4.0 * k_mask); mat_val(FA["ghost_m"], 6.0 * ghost_k)
    pth = FA["path"]; P = pth[pth.index(FA["mk"]):]
    seg = [(P[i + 1] - P[i]).length for i in range(len(P) - 1)]; tot = sum(seg)
    for k, g in enumerate(FA["ghosts"]):
        u = (ghost_u0 + k / 5.0) % 1.0; f = clamp(u / 0.06) * clamp((1 - u) / 0.12); g.hide_render = ghost_k <= 0 or f <= 0
        s_ = u * tot; i = 0
        while i < len(seg) - 1 and s_ > seg[i]: s_ -= seg[i]; i += 1
        pos = P[i].lerp(P[i + 1], min(1.0, s_ / seg[i])); g.location = pos
        sc = 2.4 * (1 - 0.75 * u) * f; g.scale = (0.104 * sc, 0.132 * sc, 1)   # 4x smaller by the time it lands
        g.rotation_quaternion = V((0, 0, 1)).rotation_difference((cam - pos).normalized())
    rm = FA["resist_m"]; n = FA["nfields"]; d = min(max(done, 0.0), n - 0.001); i = int(d); fr = d - i
    set_node(rm, "done", d); sl = fr / 0.7 if fr < 0.7 else 1.0; set_node(rm, "slit", sl if done > 0 else -1.0)
    FA["resist"].hide_render = False
    # the stage: scans the current field under the fixed slit, then steps to the next field
    fi, fj = FA["order"][i]; c0 = V((fi * FW, fj * FH, 0)); y_sl = c0.y - FH / 2 + sl * FH
    if fr < 0.7: off = V((c0.x, y_sl, 0))
    else:
        ni, nj = FA["order"][min(i + 1, n - 1)]; c1 = V((ni * FW, nj * FH, 0)); u = sm((fr - 0.7) / 0.3)
        off = V((c0.x, c0.y + FH / 2, 0)).lerp(V((c1.x, c1.y - FH / 2, 0)), u)
    return off
def fab_state(t, xray, beams, laser, plasma, scan, woff=None):
    for o in FA["hull"]:
        for ms in o.data.materials: mat_val(ms, 1 - 0.96 * xray)
    mat_val(FA["ffu_m"], 0.45 * (1 - 0.8 * xray))
    for o in FA["beams"]: o.hide_render = beams <= 0
    FA["inner"].data.energy = 400 * xray
    mat_val(FA["beam_m"], 2.5 * beams); FA["laser"].hide_render = laser <= 0; mat_val(FA["laser_m"], 2.2 * laser)
    FA["plasma"].hide_render = plasma <= 0; mat_val(FA["plasma_m"], 60 * plasma); FA["plasma"].scale = (1 + plasma,) * 3
    P = []
    for k in range(40):
        z = 0.35 - ((t * 3.0 + k / 40) % 1.0) * 0.8
        if -0.45 < z < 0.35: P.append(FA["plasma_at"] + V((0, 0, z)))
    FA["drops"].set(P, None, [(0.004,) * 3] * len(P))
    WF = FA["path"][-1]; FA["wstage"].location = WF + V((0.25 * math.sin(scan * 6.0), 0, -0.12)); FA["wafer"].location = WF + V((0.25 * math.sin(scan * 6.0), 0, 0))
    if woff is not None: FA["wafer"].location = WF - woff; FA["wstage"].location = WF - woff + V((0, 0, -0.12))   # stepping field by field (litho)
    FA["resist"].location = FA["wafer"].location + V((0, 0, 0.000775 / 2 + 0.00003)); FA["resist"].hide_render = True
    for g in FA["ghosts"]: g.hide_render = True
    mat_val(FA["lmask_m"], 0.0)
    P = []
    for k, ph in enumerate(FA["foup_ph"]):
        x = ((t * 1.2 + ph * 58) % 58) - 29; P.append(FAB + V((x, -3.0 if k % 2 else 6.0, 5.3)))
    FA["foups"].set(P)

# ================================================================ STATION G: one tin drop, slow motion (1 m = 0.1 mm)
DROP = V((0, 0, 0))
DR = {}
def build_drop():
    cl = coll("drop"); D = DROP
    tin = flat("d_tin", (0.78, 0.79, 0.82), rough=0.08, metal=1.0)
    DR["drop"] = sphere("d_drop", D, 0.135, tin, cl, 48, 24)
    DR["next"] = [sphere("d_next", D + V((0, 0, 4 + 4 * k)), 0.135, tin, cl, 32, 16) for k in range(2)]
    glass = flat("d_nozzle", (0.7, 0.72, 0.75), rough=0.15, metal=0.9)
    cyl("d_nozzle", D + V((0, 0, 14)), D + V((0, 0, 11)), 0.9, glass, cl, 32, r1=0.12)
    DR["laser_m"] = plasma_mat("d_laser", (1.0, 0.02, 0.01)); DR["laser"] = cyl("d_laser", D + V((-30, 0, 0)), D + V((-0.16, 0, 0)), 0.12, DR["laser_m"], cl, 32)
    DR["plasma_m"] = plasma_mat("d_plasma", (0.75, 0.55, 1.0)); DR["plasma"] = sphere("d_plasma", D, 1.0, DR["plasma_m"], cl, 48, 24)
    DR["pl_light"] = point_light("d_pl", D, 0, (0.8, 0.6, 1.0), cl, 0.3)
    DR["ray_m"] = beam_mat("d_ray", (0.6, 0.3, 1.0), 0.0, 0.25); src = unit_cyl("d_ray_src", DR["ray_m"], cl, 8)
    g = random.Random(5); DR["rays"] = Inst("d_rays", src, 80, cl); DR["ray_dir"] = [V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() for _ in range(80)]
    area_light("d_key", D + V((-6, -8, 6)), D, 6, 300, (0.85, 0.9, 1.0), cl); area_light("d_rim", D + V((6, 6, 3)), D, 6, 200, (0.6, 0.7, 1.0), cl)
def plasma_mat(name, rgb):
    """A ball of glowing gas: bright in the middle, fading to nothing at its edge (no hard rim), flickering."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N["Principled BSDF"])
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L.new(lw.outputs["Facing"], inv.inputs[1])
    pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 2.5; L.new(inv.outputs[0], pw.inputs[0])
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 4.0; nz.inputs["Detail"].default_value = 6
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); FU.setdefault("noise", []).append(nz)
    mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 0.6; mr.inputs["To Max"].default_value = 1.4; L.new(nz.outputs["Fac"], mr.inputs["Value"])
    val = N.new("ShaderNodeValue"); val.outputs[0].default_value = 0.0; m["val"] = val.name
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(pw.outputs[0], m1.inputs[0]); L.new(mr.outputs[0], m1.inputs[1])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; L.new(m1.outputs[0], m2.inputs[0]); L.new(val.outputs[0], m2.inputs[1])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*rgb, 1); L.new(m2.outputs[0], em.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); cl_ = N.new("ShaderNodeMath"); cl_.operation = "MINIMUM"; cl_.inputs[1].default_value = 1.0
    L.new(m1.outputs[0], cl_.inputs[0]); L.new(cl_.outputs[0], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); return m
def drop_state(t, fall, pre, flat_k, main, plasma, rays):
    """fall: drop height above focus; pre/main: laser pulse brightness 0..1; flat_k 0..1 pancake; plasma 0..1 size+glow; rays 0..1."""
    D = DROP; d = DR["drop"]; d.location = D + V((0, 0, fall)); d.hide_render = plasma > 0.5
    k = sm(flat_k); d.scale = (1 - 0.75 * k, 1 + 3.0 * k, 1 + 3.0 * k)   # flattened into a thin disc facing the laser (x)
    for n_, o in enumerate(DR["next"]): o.location = D + V((0, 0, fall + 4 + 4 * n_))
    p = max(pre, main); DR["laser"].hide_render = p <= 0.01; mat_val(DR["laser_m"], 2.2 * p); DR["laser"].scale = (1 + 2.5 * main, 1 + 2.5 * main, 1)
    DR["plasma"].hide_render = plasma <= 0; s_ = 0.15 + 0.32 * sm(plasma); DR["plasma"].scale = (s_, s_, s_); mat_val(DR["plasma_m"], 14 * plasma)
    DR["pl_light"].data.energy = 2500 * plasma
    P, R_, S = [], [], []
    if rays > 0:
        for dd in DR["ray_dir"]:
            a = D + dd * 0.8; b = D + dd * (0.8 + 14 * rays); r_, sc = bond_xf(a, b, 0.05); P.append((a + b) / 2); R_.append(r_); S.append(sc)
    DR["rays"].set(P, R_, S); mat_val(DR["ray_m"], 6 * min(1, rays * 3))

# ================================================================ STATION H: the wafer surface, nanometres (1 m = 1 nm)
# every station sits at the world origin (owner 2026-12-18: 'each frame is shaking'): only one station renders at a time
# (show_only), and far from the origin 32-bit floats step in ~1 mm at 9 km, so mm-scale shots jittered frame to frame
NANO = V((0, 0, 0))
NA = {}
GP, SP_, NG, NS = 50.0, 150.0, 40, 16   # gate pitch (x), sheet-stack pitch (y), gates, stacks
def add_cut(m, mode):
    """Make a material go clear in part of space (values set per frame): mode "z" = above a height (a section plane that
    peels the wiring off above the diving camera); mode "ball" = inside a sphere (an x-ray bubble into the silicon)."""
    N = m.node_tree.nodes; L = m.node_tree.links; out = N["Material Output"]; sh = out.inputs["Surface"].links[0].from_socket
    geo = N.new("ShaderNodeNewGeometry"); tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
    if mode == "z":
        sep = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Position"], sep.inputs["Vector"])
        v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 1e9; m["clip"] = v.name
        mr = N.new("ShaderNodeMapRange"); L.new(sep.outputs["Z"], mr.inputs["Value"]); L.new(v.outputs[0], mr.inputs["From Min"])
        ad = N.new("ShaderNodeMath"); ad.operation = "ADD"; ad.inputs[1].default_value = 30.0; L.new(v.outputs[0], ad.inputs[0]); L.new(ad.outputs[0], mr.inputs["From Max"])
        fac = mr.outputs[0]   # 0 below the plane (solid) -> 1 above (clear)
    else:
        c = N.new("ShaderNodeCombineXYZ"); vs = []
        for i, ax in enumerate("XYZ"):
            v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 0.0; m["c" + ax] = v.name; L.new(v.outputs[0], c.inputs[i])
        r = N.new("ShaderNodeValue"); r.outputs[0].default_value = 0.0; m["rad"] = r.name
        dv = N.new("ShaderNodeVectorMath"); dv.operation = "DISTANCE"; L.new(geo.outputs["Position"], dv.inputs[0]); L.new(c.outputs[0], dv.inputs[1])
        lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; L.new(dv.outputs["Value"], lt.inputs[0]); L.new(r.outputs[0], lt.inputs[1])
        fac = lt.outputs[0]
    L.new(fac, mx.inputs["Fac"]); L.new(sh, mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs["Surface"])
def set_node(m, key, v):
    if key in m: m.node_tree.nodes[m[key]].outputs[0].default_value = v
def die_zoom_mat(hero, dc):
    """The die's top as seen at any distance: 5 nested grids of circuit blocks (2 mm cores down to 0.4 um cell rows),
    each shown only once the camera is close enough to resolve it, plus the thin-film rainbow. Object coords (nm) are
    measured from the die centre; the window ('win', nm) is a round hole around the hero patch; 'alpha' fades it all."""
    m = bpy.data.materials.new("n_diez"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); cam = N.new("ShaderNodeCameraData")
    col = None; g = random.Random(3)
    for k, S in enumerate((2.0e6, 4.0e5, 4.0e4, 4.0e3, 4.0e2)):
        br = N.new("ShaderNodeTexBrick"); br.offset = 0.0 if k % 2 == 0 else 0.5; br.inputs["Scale"].default_value = 1.0 / S
        br.inputs["Mortar Size"].default_value = 0.05 if k < 4 else 0.25; br.inputs["Brick Width"].default_value = 1.0; br.inputs["Row Height"].default_value = 0.8 if k != 4 else 0.25
        c1 = [(0.9, 0.94, 1.0), (1.0, 0.92, 0.75), (0.8, 0.9, 1.0), (0.97, 0.97, 1.0), (1.0, 0.9, 0.75)][k]
        br.inputs["Color1"].default_value = (*c1, 1); br.inputs["Color2"].default_value = (c1[0] * 0.8, c1[1] * 0.85, c1[2] * 0.95, 1)
        br.inputs["Mortar"].default_value = (0.3, 0.29, 0.27, 1); L.new(tc.outputs["Object"], br.inputs["Vector"])
        # visible once a block is > ~1/80 of the view height: w = clamp(S / (dist * 0.0125) - 0.5)
        dv = N.new("ShaderNodeMath"); dv.operation = "DIVIDE"; dv.inputs[0].default_value = S / 0.0125; L.new(cam.outputs["View Distance"], dv.inputs[1])
        w = N.new("ShaderNodeMath"); w.operation = "SUBTRACT"; w.use_clamp = True; w.inputs[1].default_value = 0.5; L.new(dv.outputs[0], w.inputs[0])
        # ... and gone again once a block is > ~15x the view (its mortar would be a black wall across the frame)
        q = N.new("ShaderNodeMath"); q.operation = "DIVIDE"; q.inputs[0].default_value = S / 15.0; L.new(cam.outputs["View Distance"], q.inputs[1])
        w2 = N.new("ShaderNodeMath"); w2.operation = "SUBTRACT"; w2.use_clamp = True; w2.inputs[0].default_value = 2.0; L.new(q.outputs[0], w2.inputs[1])
        w3 = N.new("ShaderNodeMath"); w3.operation = "MULTIPLY"; L.new(w.outputs[0], w3.inputs[0]); L.new(w2.outputs[0], w3.inputs[1]); w = w3
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (1, 1, 1, 1); L.new(w.outputs[0], mx.inputs["Factor"]); L.new(br.outputs["Color"], mx.inputs["B"])
        if col is None: col = mx.outputs["Result"]
        else:
            mu = N.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; mu.inputs["Factor"].default_value = 1.0
            L.new(col, mu.inputs["A"]); L.new(mx.outputs["Result"], mu.inputs["B"]); col = mu.outputs["Result"]
    tint = N.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.blend_type = "MULTIPLY"; tint.inputs["Factor"].default_value = 1.0
    L.new(col, tint.inputs["A"]); tint.inputs["B"].default_value = (0.6, 0.62, 0.68, 1); col = tint.outputs["Result"]
    L.new(col, b.inputs["Base Color"]); b.inputs["Metallic"].default_value = 0.55; b.inputs["Roughness"].default_value = 0.28
    if "Thin Film Thickness" in b.inputs:
        nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.5e-7; L.new(tc.outputs["Object"], nz.inputs["Vector"])
        mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 250; mr.inputs["To Max"].default_value = 650; L.new(nz.outputs["Fac"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Thin Film Thickness"])
    # opacity: alpha x (outside the window)
    hx = N.new("ShaderNodeCombineXYZ"); hx.inputs[0].default_value = hero.x - dc.x; hx.inputs[1].default_value = hero.y - dc.y
    ds = N.new("ShaderNodeVectorMath"); ds.operation = "DISTANCE"; sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs["Vector"])
    cxy = N.new("ShaderNodeCombineXYZ"); L.new(sep.outputs["X"], cxy.inputs[0]); L.new(sep.outputs["Y"], cxy.inputs[1]); L.new(cxy.outputs[0], ds.inputs[0]); L.new(hx.outputs[0], ds.inputs[1])
    win = N.new("ShaderNodeValue"); win.outputs[0].default_value = 0.0; m["win"] = win.name
    gt = N.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; L.new(ds.outputs["Value"], gt.inputs[0]); L.new(win.outputs[0], gt.inputs[1])
    al = N.new("ShaderNodeValue"); al.outputs[0].default_value = 1.0; m["alpha"] = al.name
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(gt.outputs[0], mu.inputs[0]); L.new(al.outputs[0], mu.inputs[1])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(mu.outputs[0], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    # a glowing rim around the window so the cut reads as an x-ray lens
    rim1 = N.new("ShaderNodeMath"); rim1.operation = "SUBTRACT"; L.new(ds.outputs["Value"], rim1.inputs[0]); L.new(win.outputs[0], rim1.inputs[1])
    rim2 = N.new("ShaderNodeMath"); rim2.operation = "ABSOLUTE"; L.new(rim1.outputs[0], rim2.inputs[0])
    rim3 = N.new("ShaderNodeMath"); rim3.operation = "LESS_THAN"; rim3.inputs[1].default_value = 40.0; L.new(rim2.outputs[0], rim3.inputs[0])
    # the rim fades much faster than the die (alpha^6): while the die dissolves it must not linger as a loose glowing ring
    rp = N.new("ShaderNodeMath"); rp.operation = "POWER"; rp.inputs[1].default_value = 6.0; L.new(mu.outputs[0], rp.inputs[0])
    rim4 = N.new("ShaderNodeMath"); rim4.operation = "MULTIPLY"; L.new(rim3.outputs[0], rim4.inputs[0]); L.new(rp.outputs[0], rim4.inputs[1])
    rim5 = N.new("ShaderNodeMath"); rim5.operation = "MULTIPLY"; rim5.inputs[1].default_value = 4.0; L.new(rim4.outputs[0], rim5.inputs[0])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.35, 0.75, 1.0, 1); L.new(rim5.outputs[0], em.inputs["Strength"])
    ad = N.new("ShaderNodeAddShader"); L.new(mx.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    return m
def nano_mats():
    m = {}
    m["si"] = flat("n_si", (0.35, 0.37, 0.42), rough=0.35, metal=0.5)
    m["resist"] = flat("n_resist", (0.95, 0.55, 0.12), rough=0.3); b = m["resist"].node_tree.nodes["Principled BSDF"]; b.inputs["Subsurface Weight"].default_value = 0.6; b.inputs["Subsurface Scale"].default_value = 6.0
    m["exposed"] = flat("n_exposed", (0.45, 0.2, 0.55), rough=0.3)
    m["hard"] = flat("n_hard", (0.1, 0.18, 0.4), rough=0.3)
    m["oxide"] = flat("n_oxide", (0.55, 0.75, 0.95), rough=0.1); b = m["oxide"].node_tree.nodes["Principled BSDF"]; b.inputs["Transmission Weight"].default_value = 0.8
    m["gate"] = panel_mat("n_gate", (0.72, 0.58, 0.36), 0.28); bg = m["gate"].node_tree.nodes["Principled BSDF"]; bg.inputs["Metallic"].default_value = 0.95
    bg.inputs["Emission Color"].default_value = (1.0, 0.7, 0.25, 1)
    gv = m["gate"].node_tree.nodes.new("ShaderNodeValue"); gv.outputs[0].default_value = 0.0; m["gate"]["glow"] = gv.name
    m["gate"].node_tree.links.new(gv.outputs[0], bg.inputs["Emission Strength"]); add_blink(m["gate"], "glow", lo=0.0, rmin=0.15, rmax=0.55, duty=0.5, soft=0.16)   # slow, soft: no strobe at 25 fps
    m["sd"] = flat("n_sd", (0.34, 0.37, 0.43), rough=0.3, metal=0.55)
    m["w"] = flat("n_w", (0.72, 0.73, 0.76), rough=0.25, metal=1.0)   # tungsten contacts
    m["cu"] = flat("n_cu", (0.85, 0.45, 0.25), rough=0.2, metal=1.0)
    m["e"] = emit("n_electron", (0.25, 0.65, 1.0), 12.0)
    add_cut(m["cu"], "z")
    m["sheet"] = flat("n_sheet", (0.35, 0.37, 0.42), rough=0.35, metal=0.5); add_cut(m["sheet"], "ball")   # the nanosheets (x-ray bubble)
    for k in ("gate", "sd"): add_cut(m[k], "ball")
    return m
def device_obj(name, M_, cl):
    """One gate-all-around transistor (at origin): 3 silicon nanosheets (x = current direction) through a gate that wraps
    them (a band along y), source/drain blocks at both ends. Sizes in nm."""
    parts = []
    for k in range(3):   # the sheets: 30 nm wide, 5 nm thick, 10 nm apart
        parts.append(box(name + "_sheet", (0, 0, 8 + k * 13), (GP * 0.98, 30, 5), M_["sheet"], cl))
    g = box(name + "_gate", (0, 0, 22), (15, 50, 44), M_["gate"], cl)
    s_ = box(name + "_src", (-GP / 2 + 6, 0, 20), (12, 36, 40), M_["sd"], cl); parts.append(box(name + "_drn", (GP / 2 - 6, 0, 20), (12, 36, 40), M_["sd"], cl))
    # tungsten contacts up to the first copper level: on the source, the drain and (off to one side) the gate
    for (c, sz) in (((-GP / 2 + 6, 6, 45), (8, 8, 10)), ((GP / 2 - 6, -6, 45), (8, 8, 10)), ((0, 18, 47), (8, 8, 6))): parts.append(box(name + "_ct", c, sz, M_["w"], cl))
    # join into one mesh
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts + [g, s_]: o.select_set(True)
    bpy.context.view_layer.objects.active = g; bpy.ops.object.join(); g.name = name; return g
def bacterium(cl, L=2000.0, R=350.0, seed=5):
    """A realistic rod bacterium (nm units, axis = x, centre at origin): capsule mesh with a gentle bend and lumps, a
    wrinkled membrane shader, ~260 fimbriae and 6 helical flagella (children, so they move with it)."""
    g = random.Random(seed); h = L / 2 - R; cap = math.pi * R / 2; tot = 2 * cap + 2 * h
    M_, n = 96, 140   # segments around, rings along
    def prof(a):   # arc length -> (x, r)
        if a < cap: th = a / R; return -h - R * math.cos(th), R * math.sin(th)
        if a < cap + 2 * h: return -h + (a - cap), R
        th = (tot - a) / R; return h + R * math.cos(th), R * math.sin(th)
    def surf(x, ph, r):
        p = V((x, 0, 0)) + V((0, math.cos(ph), math.sin(ph))) * r
        w = 1 + 0.035 * noise.noise(p / 420.0) + 0.012 * noise.noise(p / 110.0 + V((3, 1, 2)))
        bend = 45.0 * (1 - (x / (L / 2)) ** 2)   # a slight banana bend
        return V((x, p.y * w + bend, p.z * w * 0.97))
    verts = [surf(-L / 2, 0, 0)]
    for i in range(1, n):
        x, r = prof(tot * i / n)
        for j in range(M_): verts.append(surf(x, 2 * math.pi * j / M_, r))
    verts.append(surf(L / 2, 0, 0)); last = len(verts) - 1
    faces = [(0, 1 + (j + 1) % M_, 1 + j) for j in range(M_)]
    for i in range(n - 2):
        o0, o1 = 1 + i * M_, 1 + (i + 1) * M_
        faces += [(o0 + j, o0 + (j + 1) % M_, o1 + (j + 1) % M_, o1 + j) for j in range(M_)]
    o0 = 1 + (n - 2) * M_; faces += [(o0 + j, o0 + (j + 1) % M_, last) for j in range(M_)]
    m = bpy.data.materials.new("n_bac"); m.use_nodes = True; N = m.node_tree.nodes; Lk = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    nz1 = N.new("ShaderNodeTexNoise"); nz1.inputs["Scale"].default_value = 1 / 260.0; nz1.inputs["Detail"].default_value = 4; Lk.new(tc.outputs["Object"], nz1.inputs["Vector"])
    nz2 = N.new("ShaderNodeTexNoise"); nz2.inputs["Scale"].default_value = 1 / 45.0; nz2.inputs["Detail"].default_value = 6; nz2.inputs["Roughness"].default_value = 0.6; Lk.new(tc.outputs["Object"], nz2.inputs["Vector"])
    vo = N.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 1 / 120.0; Lk.new(tc.outputs["Object"], vo.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (0.25, 0.36, 0.12, 1); ramp.color_ramp.elements[1].color = (0.62, 0.74, 0.36, 1)
    Lk.new(nz1.outputs["Fac"], ramp.inputs["Fac"]); Lk.new(ramp.outputs["Color"], b.inputs["Base Color"])
    # wrinkles: fine noise + ridges along a cell-like net
    ad = N.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = 0.6; Lk.new(vo.outputs["Distance"], ad.inputs[0]); Lk.new(nz2.outputs["Fac"], ad.inputs[2])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.55; bp.inputs["Distance"].default_value = 6.0
    Lk.new(ad.outputs[0], bp.inputs["Height"]); Lk.new(bp.outputs["Normal"], b.inputs["Normal"]); Lk.new(bp.outputs["Normal"], b.inputs["Coat Normal"])
    b.inputs["Subsurface Weight"].default_value = 1.0; b.inputs["Subsurface Radius"].default_value = (1.0, 0.75, 0.35); b.inputs["Subsurface Scale"].default_value = 140.0
    b.inputs["Roughness"].default_value = 0.42; b.inputs["Coat Weight"].default_value = 0.45; b.inputs["Coat Roughness"].default_value = 0.12
    b.inputs["Sheen Weight"].default_value = 0.35; b.inputs["Sheen Roughness"].default_value = 0.4; b.inputs["Sheen Tint"].default_value = (0.8, 0.95, 0.7, 1)
    bac = mesh_obj("n_bac", verts, faces, m, smooth=True, coll=cl)
    # fimbriae: short, thin, slightly curly hairs all over (not on the underside, which rests on the chip)
    hm = flat("n_pili", (0.55, 0.68, 0.38), rough=0.5); hb = hm.node_tree.nodes["Principled BSDF"]; hb.inputs["Subsurface Weight"].default_value = 0.6; hb.inputs["Subsurface Scale"].default_value = 20.0
    cu = bpy.data.curves.new("n_pili", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 3.0; cu.bevel_resolution = 1; cu.materials.append(hm)
    k = 0
    while k < 260:
        x, r = prof(g.uniform(0.04, 0.96) * tot); ph = g.uniform(0, 2 * math.pi)
        if math.sin(ph) < -0.45: continue
        p0 = surf(x, ph, r * 0.98); nrm = (surf(x, ph, r * 1.1) - p0).normalized()
        tw = V((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1))) * 0.45; ln = g.uniform(140, 360)
        pts = []; d = (nrm + tw).normalized(); p = p0.copy()
        for i in range(6):
            pts.append(p.copy()); d = (d + V((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1))) * 0.25 + V((0, 0, -0.08))).normalized(); p = p + d * ln / 5
        if min(q.z for q in pts) < -R * 0.9: continue
        sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.order_u = 3; sp.use_endpoint_u = True; sp.resolution_u = 3
        for q, c in zip(sp.points, pts): q.co = (*c, 1)
        k += 1
    pili = bpy.data.objects.new("n_pili", cu); cl.objects.link(pili)
    # flagella: long helical filaments (helix ~0.4 um wide, ~2.3 um pitch, 20 nm thick) from the sides and back, lying loosely behind
    fm = flat("n_flag", (0.5, 0.62, 0.34), rough=0.45); fb = fm.node_tree.nodes["Principled BSDF"]; fb.inputs["Subsurface Weight"].default_value = 0.5; fb.inputs["Subsurface Scale"].default_value = 30.0
    cf = bpy.data.curves.new("n_flag", "CURVE"); cf.dimensions = "3D"; cf.bevel_depth = 10.0; cf.bevel_resolution = 2; cf.materials.append(fm)
    for f in range(6):
        a = g.uniform(0.02, 0.42) * tot; x, r = prof(a); ph = g.uniform(-0.2, math.pi + 0.2)
        p0 = surf(x, ph, r * 0.98); out = (surf(x, ph, r * 1.1) - p0).normalized()
        ax = (V((-1, 0, 0)) + V((0, out.y, 0)) * 0.9 + V((0, g.uniform(-0.4, 0.4), 0))).normalized()   # trails behind, fanning out
        u1 = ax.cross(V((0, 0, 1))).normalized(); u2 = ax.cross(u1).normalized(); Lf = g.uniform(2200, 3200); ph0 = g.uniform(0, 6.3)
        pts = [p0, p0 + out * 90]
        base = p0 + out * 160
        for i in range(1, 160):
            s_ = Lf * i / 159; amp = 200 * min(1, s_ / 500); w = 2 * math.pi * s_ / 2300 + ph0
            q = base + ax * s_ + (u1 * math.cos(w) + u2 * math.sin(w)) * amp
            q.z = max(q.z - s_ * 0.2, -R + 90 + amp)   # sags down onto the chip, never through it
            pts.append(q)
        sp = cf.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.order_u = 3; sp.use_endpoint_u = True; sp.resolution_u = 2
        for q, c in zip(sp.points, pts): q.co = (*c, 1)
    flag = bpy.data.objects.new("n_flag", cf); cl.objects.link(flag)
    for o in (pili, flag): o.parent = bac; o.matrix_parent_inverse = Matrix.Identity(4)
    return bac
def build_nano():
    cl = coll("nano"); N_ = NANO; M_ = nano_mats(); NA["m"] = M_
    W_x, W_y = NG * GP, NS * SP_
    # the wafer's silicon below everything
    NA["base"] = box("n_base", N_ + V((W_x / 2, W_y / 2, -60)), (W_x + 600, W_y + 600, 100), M_["si"], cl)
    # --- the patterning patch (lithography + etch), at the array's corner: 6 lines across x, 300 nm long in y
    NA["lines_x"] = [N_.x + 15 + k * 30.0 for k in range(8)]   # line centres (x), 15 nm lines, 30 nm pitch
    L0, L1 = N_.y + 0, N_.y + 300; NA["patch_y"] = (L0, L1); xs = NA["lines_x"]
    NA["resist_lines"] = [box("n_res_line", (x, (L0 + L1) / 2, 0), (15, L1 - L0, 30), M_["resist"], cl) for x in xs]
    NA["resist_gaps"] = [box("n_res_gap", (x + 15, (L0 + L1) / 2, 0), (15, L1 - L0, 30), M_["resist"], cl) for x in xs]
    NA["fins"] = [box("n_fin", (x, (L0 + L1) / 2, 0), (15, L1 - L0, 40), M_["si"], cl) for x in xs]
    NA["gaps"] = [box("n_gap", (x + 15, (L0 + L1) / 2, 0), (15, L1 - L0, 40), M_["si"], cl) for x in xs]
    NA["light_m"] = beam_mat("n_light", (0.6, 0.25, 1.0), 0.0, 0.75)
    NA["light"] = [box("n_light", (x + 15, (L0 + L1) / 2, 0), (15, L1 - L0, 300), NA["light_m"], cl) for x in xs]
    NA["plasma_m"] = beam_mat("n_plasma", (0.9, 0.35, 1.0), 0.0, 0.85); NA["plasma"] = box("n_plasma", (N_.x + 120, (L0 + L1) / 2, 160), (400, 500, 200), NA["plasma_m"], cl)
    ion = sphere("n_ion_src", (0, 0, 0), 1.0, emit("n_ion", (0.9, 0.5, 1.0), 20.0), cl, 8, 4); NA["ions"] = Inst("n_ions", ion, 300, cl)
    g = random.Random(8); NA["ion_ph"] = [(g.choice(xs) + 15 + g.uniform(-5, 5), g.uniform(L0, L1), g.random()) for _ in range(300)]
    # --- the finished transistors: a field of identical gate-all-around devices (instanced)
    dev = device_obj("n_dev", M_, cl); NA["dev"] = Inst("n_devs", dev, NG * NS, cl)
    NA["dev_pts"] = [N_ + V((i * GP + GP / 2, j * SP_ + SP_ / 2, 0)) for j in range(NS) for i in range(NG)]
    # one hero device (not instanced: its gate glows, a cut shows the sheets) + the electrons that flow through it
    NA["hero_at"] = N_ + V((8 * GP + GP / 2, 4 * SP_ + SP_ / 2, 0))
    e_src = sphere("n_e_src", (0, 0, 0), 1.0, M_["e"], cl, 12, 6); NA["elec"] = Inst("n_elecs", e_src, 60, cl)
    NA["e_ph"] = [(g.random(), g.randrange(3), g.uniform(-11, 11)) for _ in range(60)]
    # bacterium (E. coli: a rod ~2 um x 0.7 um), modelled after electron-microscope photos: a slightly bent, lumpy capsule with a
    # wrinkled wet membrane (translucent: subsurface), hundreds of short fimbriae (hair-like pili) and long helical flagella
    bac = bacterium(cl); NA["bac"] = bac; NA["flag"] = list(bac.children)
    dust_m = flat("n_dust", (0.55, 0.5, 0.45), rough=0.8)
    dust = lump_mesh("n_dust", 1.0, 17, cl, dust_m); dust.scale = (1400, 1100, 700); NA["dust"] = dust
    # --- copper wiring above: layers of lines, alternating direction, getting thicker and wider apart toward the top
    NA["wires"] = []; z = 60.0; pitch = 40.0; th = 20.0
    for lv in range(13):
        along_x = lv % 2 == 0; objs = []
        n = int((W_y if along_x else W_x) / pitch)
        src = box(f"n_w{lv}_src", (0, 0, 0), ((W_x, pitch * 0.5, th) if along_x else (pitch * 0.5, W_y, th)), M_["cu"], cl)
        inst = Inst(f"n_w{lv}", src, n, cl)
        pts = [N_ + (V((W_x / 2, (i + 0.5) * pitch, z)) if along_x else V(((i + 0.5) * pitch, W_y / 2, z))) for i in range(n)]
        NA["wires"].append((inst, pts, z, th)); z += th * 2.2; pitch *= 1.28 if lv % 2 else 1.0; th *= 1.22
    NA["top"] = z
    # the same wiring + transistor field continued 2 tiles each way, shown only in the unbroken zoom, so the dive never
    # looks past the edge of the patch into the void
    R = 2; X0, X1 = N_.x - R * W_x, N_.x + (R + 1) * W_x; Y0, Y1 = N_.y - R * W_y, N_.y + (R + 1) * W_y
    NA["wiresS"] = []; z = 60.0; pitch = 40.0; th = 20.0
    for lv in range(13):
        along_x = lv % 2 == 0
        n = int(((Y1 - Y0) if along_x else (X1 - X0)) / pitch)
        src = box(f"n_wS{lv}_src", (0, 0, 0), (((X1 - X0), pitch * 0.5, th) if along_x else (pitch * 0.5, (Y1 - Y0), th)), M_["cu"], cl)
        pts = [V(((X0 + X1) / 2, Y0 + (i + 0.5) * pitch, z)) if along_x else V((X0 + (i + 0.5) * pitch, (Y0 + Y1) / 2, z)) for i in range(n)]
        NA["wiresS"].append((Inst(f"n_wS{lv}", src, n, cl), pts, z, th)); z += th * 2.2; pitch *= 1.28 if lv % 2 else 1.0; th *= 1.22
    # vias: short copper posts joining each level to the next, at ~7 % of the crossings (as in a real interconnect stack)
    gv = random.Random(17); vsrc = box("n_via_src", (0, 0, 0), (1, 1, 1), M_["cu"], cl)
    def vias(levels, tag):
        out = []
        for k in range(len(levels) - 1):
            (_, pa, za, ta), (_, pb, zb, tb) = levels[k], levels[k + 1]
            ax_ = pa[1].x == pa[0].x   # level k's lines run along x when their centres share x
            P_ = []
            for a_ in pa:
                for b_ in pb:
                    if gv.random() < 0.07: P_.append(V(((b_.x if ax_ else a_.x), (a_.y if ax_ else b_.y), (za + ta / 2 + zb - tb / 2) / 2)))
            w_ = min(abs(pa[1].y - pa[0].y) if ax_ else abs(pa[1].x - pa[0].x), abs(pb[1].x - pb[0].x) if ax_ else abs(pb[1].y - pb[0].y)) * 0.5; h_ = (zb - tb / 2) - (za + ta / 2)
            inst = Inst(f"n_via{tag}{k}", vsrc, len(P_), cl); out.append((inst, P_, [(w_, w_, h_)] * len(P_), zb, tb))
        return out
    NA["vias"] = vias(NA["wires"], "M"); NA["viasS"] = vias(NA["wiresS"], "S")
    # electrons (glowing) gliding along the wires near the hero transistor: (level, line centre, axis, phase, speed)
    em_e = emit("n_ew", (0.45, 0.85, 1.0), 30.0); esrc = sphere("n_ew_src", (0, 0, 0), 1.0, em_e, cl, 10, 5); NA["ew"] = Inst("n_ew", esrc, 900, cl)
    hx = N_ + V((8 * GP + GP / 2, 4 * SP_ + SP_ / 2, 0)); ge = random.Random(23); NA["ew_ph"] = {}
    for tag, levels in (("M", NA["wires"]), ("S", NA["wiresS"])):
        L_ = []
        for k, (_, pts, z, th) in enumerate(levels):
            ax_ = pts[1].x == pts[0].x; near = [q for q in pts if abs((q.y - hx.y) if ax_ else (q.x - hx.x)) < 900 + 120 * k]
            for q in ge.sample(near, min(len(near), 14)):
                for _ in range(4): L_.append((k, q, ax_, ge.random(), ge.uniform(0.15, 0.45) * (1 if ge.random() < 0.5 else -1), th))
        NA["ew_ph"][tag] = L_
    NA["devS_pts"] = [N_ + V((tx * W_x + i * GP + GP / 2, ty * W_y + j * SP_ + SP_ / 2, 0)) for tx in range(-R, R + 1) for ty in range(-R, R + 1)
                      if (tx, ty) != (0, 0) for j in range(NS) for i in range(NG)]
    NA["devS"] = Inst("n_devS", dev, len(NA["devS_pts"]), cl)
    NA["baseS"] = box("n_baseS", V(((X0 + X1) / 2, (Y0 + Y1) / 2, N_.z - 60)), (X1 - X0, Y1 - Y0, 100), M_["si"], cl)
    # ---- the whole die around this patch (26 x 33 mm = 26e6 x 33e6 nm), for the unbroken zoom from the chip down to one
    # transistor: a plane whose texture holds every scale (blocks, sub-blocks, arrays, cell rows) and fades in by distance;
    # an x-ray window around the patch opens as the camera dives. It casts no shadow (the sun still lights the patch).
    hero = NA["hero_at"]; NA["dive_at"] = hero + V((-10.25, 0, 34.0))   # the top nanosheet, between the source and the gate
    dc = hero + V((-0.22 * 26e6, 0.18 * 33e6, 0)); NA["die_c"] = V((dc.x, dc.y, z + 60))
    pl = mesh_obj("n_die", [(-13e6, -16.5e6, 0), (13e6, -16.5e6, 0), (13e6, 16.5e6, 0), (-13e6, 16.5e6, 0)], [(0, 1, 2, 3)], die_zoom_mat(hero, dc), coll=cl)
    pl.location = NA["die_c"]; pl.visible_shadow = False; NA["die"] = pl
    # the one transistor, outlined
    fr = emit("n_frame", (1.0, 0.82, 0.3), 6.0); NA["frame_m"] = fr; NA["frame"] = []
    for (c, s3) in (((0, -27, 47), (56, 2.5, 2.5)), ((0, 27, 47), (56, 2.5, 2.5)), ((-27, 0, 47), (2.5, 56, 2.5)), ((27, 0, 47), (2.5, 56, 2.5))):
        NA["frame"].append(box("n_frame", hero + V(c), s3, fr, cl))
    # silicon atoms of the top sheet near the dive point (diamond lattice, a = 0.543 nm), shown inside the x-ray bubble
    a = 0.543; basis = [(0, 0, 0), (0, .5, .5), (.5, 0, .5), (.5, .5, 0), (.25, .25, .25), (.25, .75, .75), (.75, .25, .75), (.75, .75, .25)]
    da = NA["dive_at"]; P = []; Rb = 6.0
    for i in range(-13, 13):
        for j in range(-13, 13):
            for k in range(-6, 6):
                for b_ in basis:
                    q = V(((i + b_[0]) * a, (j + b_[1]) * a, (k + b_[2]) * a)) + V((0, 0, -0.1))
                    w = da + q
                    if q.length < Rb and 31.5 <= w.z <= 36.5: P.append(w)
    NA["atom_pts"] = P; asrc = sphere("n_atom_src", (0, 0, 0), 1.0, flat("n_atom", (0.55, 0.64, 0.8), rough=0.3), cl, 12, 6)
    NA["atoms"] = Inst("n_atoms", asrc, len(P), cl)
    NA["sun"] = sun_light("n_key", (-0.5, -0.7, -0.9), 2.5, (1.0, 0.97, 0.92), cl, 8); sun_light("n_rim", (0.6, 0.8, -0.4), 1.2, (0.6, 0.75, 1.0), cl, 15)
def nano_state(t, m):
    """m: expose 0..1 (light on the open stripes), dev 0..1 (develop: exposed resist washes away), etch 0..1, strip 0..1,
    devs 0..1 (the transistor field shown), gate 0..1 (hero gate on: current flows), cut (hero gate cut open), bac, dust 0..1,
    wires 0..1 (how many copper levels are built)"""
    N_ = NANO; M_ = NA["m"]; L0, L1 = NA["patch_y"]; Ly = (L0 + L1) / 2
    patch = m.get("devs", 0) < 1
    ex, dv, et, st_ = m.get("expose", 0), m.get("dev", 0), m.get("etch", 0), m.get("strip", 0)
    for o in NA["light"]: o.hide_render = ex <= 0.01 or not patch
    mat_val(NA["light_m"], 2.0 * ex)
    for o in NA["resist_gaps"]:
        o.hide_render = not patch or dv >= 1
        o.data.materials[0] = M_["exposed"] if ex > 0.6 or dv > 0 else M_["resist"]
        h = 30 * (1 - sm(dv)); o.scale.z = max(h, 0.01) / 30; o.location.z = 40 + h / 2
    for o in NA["resist_lines"]:
        h = 30 * (1 - sm(st_)); o.hide_render = not patch or st_ >= 1; o.scale.z = max(h, 0.01) / 30; o.location.z = 40 + h / 2
    for o in NA["fins"]: o.hide_render = not patch; o.location.z = 20
    for o in NA["gaps"]:
        h = 40 * (1 - sm(et)); o.hide_render = not patch or et >= 1; o.scale.z = max(h, 0.01) / 40; o.location.z = h / 2
    NA["plasma"].hide_render = not (0 < et < 1); mat_val(NA["plasma_m"], 0.8 * math.sin(math.pi * clamp(et)))
    P = []
    if 0 < et < 1:
        for (x, y, ph) in NA["ion_ph"]:
            u = (t * 2.5 + ph) % 1.0; P.append(V((x, y, 260 - u * (260 - 40 * (1 - et)))))
    NA["ions"].set(P, None, [(1.6,) * 3] * len(P))
    dvs = m.get("devs", 0)
    if dvs > 0:
        n = int(len(NA["dev_pts"]) * clamp(dvs * 1.0001)); NA["dev"].set(NA["dev_pts"][:n])
    else: NA["dev"].set([])
    gate = m.get("gate", 0)
    mat_val(M_["gate"], 1 - 0.9 * m.get("cut", 0))
    # electrons: through the hero device's sheets (x direction) while the gate is on
    P = []
    if gate > 0:
        h = NA["hero_at"]
        for (ph, sh, yy) in NA["e_ph"]:
            u = (t * 0.8 + ph) % 1.0; P.append(h + V((-GP * 0.6 + u * GP * 1.2, yy, 8 + sh * 13)))
    NA["elec"].set(P, None, [(1.8 * min(1, gate * 2),) * 3] * len(P))
    b = m.get("bac", 0); NA["bac"].hide_render = b <= 0
    for o in NA["flag"]: o.hide_render = b <= 0
    NA["bac"].location = N_ + V((NG * GP * 0.55, NS * SP_ * 0.5, 400 + (1 - sm(b)) * 2500)); NA["bac"].rotation_euler = (0, 0, 0.35)
    d = m.get("dust", 0); NA["dust"].hide_render = d <= 0; NA["dust"].location = N_ + V((NG * GP * 0.45, NS * SP_ * 0.45, 700 + (1 - sm(d)) * 3000))
    w = m.get("wires", 0); nl = len(NA["wires"])
    clip = m.get("clip", 1e9); sur = m.get("surround", 0) > 0
    # a layer wholly above the section plane is removed, not just made clear: Cycles stops after 8 clear surfaces (black)
    for k, (inst, pts, z, th) in enumerate(NA["wires"]): inst.set(pts if (not sur and w * nl > k and z - th / 2 < clip + 30) else [])
    for k, (inst, pts, z, th) in enumerate(NA["wiresS"]): inst.set(pts if (sur and w * nl > k and z - th / 2 < clip + 30) else [])
    for tag, vl in (("M", NA["vias"]), ("S", NA["viasS"])):
        for k, (inst, P_, S_, zb, tb) in enumerate(vl):
            on_ = (sur == (tag == "S")) and w * nl > k + 1 and zb - tb / 2 < clip + 30; inst.set(P_ if on_ else [], None, S_ if on_ else None)
    P, S_ = [], []
    ewk = m.get("ewire", 0.0)
    if ewk > 0 and w > 0:
        hx = NA["hero_at"]; tag = "S" if sur else "M"; lv = NA["wiresS" if sur else "wires"]
        for (k, q, ax_, ph, sp, th) in NA["ew_ph"][tag]:
            z = lv[k][2]
            if not (w * nl > k and z - th / 2 < clip + 30): continue
            u = ((t * sp + ph) % 1.0) - 0.5; span_ = 1800 + 240 * k
            P.append(V(((hx.x + u * span_) if ax_ else q.x, q.y if ax_ else (hx.y + u * span_), z + th * 0.15))); S_.append((th * 0.42 * ewk,) * 3)
    NA["ew"].set(P, None, S_)
    set_node(M_["gate"], "glow", 1.7 * m.get("blink", 1.0) + 1.5 * gate)
    NA["devS"].set(NA["devS_pts"] if sur else []); NA["baseS"].hide_render = not sur; NA["base"].hide_render = sur
    # the unbroken zoom: the die plane (opacity + window), the copper section plane, the hero frame, the x-ray bubble + atoms
    die = m.get("die", 0); NA["die"].hide_render = die <= 0; dm = NA["die"].active_material
    set_node(dm, "alpha", die); set_node(dm, "win", m.get("win", 0.0))
    set_node(M_["cu"], "clip", m.get("clip", 1e9))
    fk = m.get("frame", 0)
    for o in NA["frame"]: o.hide_render = fk <= 0
    mat_val(NA["frame_m"], 6.0 * fk)
    rb = m.get("bubble", 0.0); da = NA["dive_at"]
    for k in ("sheet", "gate", "sd"):
        for ax, v in zip("XYZ", da): set_node(M_[k], "c" + ax, v)
        set_node(M_[k], "rad", rb)
    ak = clamp(rb / 6.0); NA["atoms"].set(NA["atom_pts"] if ak > 0 else [], None, [(0.105 * ak,) * 3] * (len(NA["atom_pts"]) if ak > 0 else 0))

# ================================================================ STATION I: wafer, dies, the package (real scale, studio)
PKG = V((0, 0, 0))
PK = {}
def die_mat(name="die"):
    """A finished die as the eye sees it: a mirror-like silicon with a fine grid of circuit blocks and a rainbow sheen
    (thin films on top split white light into colours)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (900, 900, 900); L.new(tc.outputs["Object"], mp.inputs["Vector"])
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 1.0; br.inputs["Mortar Size"].default_value = 0.04; br.offset = 0.0
    br.inputs["Color1"].default_value = (0.3, 0.32, 0.38, 1); br.inputs["Color2"].default_value = (0.22, 0.25, 0.32, 1); br.inputs["Mortar"].default_value = (0.6, 0.55, 0.45, 1)
    L.new(mp.outputs["Vector"], br.inputs["Vector"]); L.new(br.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.85; b.inputs["Roughness"].default_value = 0.12
    if "Thin Film Thickness" in b.inputs:
        nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 30; L.new(tc.outputs["Object"], nz.inputs["Vector"])
        mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 250; mr.inputs["To Max"].default_value = 700; L.new(nz.outputs["Fac"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Thin Film Thickness"])
        b.inputs["Thin Film IOR"].default_value = 1.6
    return m
def obj_color_glow(name, base=(0.02, 0.02, 0.03)):
    """Emission coloured by each object's own colour (set per frame): one material for many lamps."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*base, 1); b.inputs["Roughness"].default_value = 0.3
    oi = N.new("ShaderNodeObjectInfo"); L.new(oi.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 6.0; return m
def build_package():
    cl = coll("pkg"); P_ = PKG
    sweep = grid("k_sweep", P_.x - 2, P_.x + 2, P_.y - 2, P_.y + 2, 0.1, lambda x, y: P_.z + (0.0 if y < P_.y + 0.4 else (y - P_.y - 0.4) ** 2 * 0.6), flat("k_sweep", (0.035, 0.037, 0.042), rough=0.45)); move_to(sweep, cl)
    # the wafer: ~60 dies (26 x 33 mm) inside the 300 mm disc; the streets between them are where the saw cuts
    PK["wafer"] = wafer_mesh("k_wafer", 0.15, 0.000775, flat("k_wbase", (0.35, 0.36, 0.4), rough=0.08, metal=1.0), cl); PK["wafer"].location = P_ + V((0, 0, 0.0005))
    dm = die_mat(); PK["dies"] = []; dw, dh = 0.026, 0.033
    for i in range(-6, 7):
        for j in range(-5, 6):
            c = V((i * (dw + 0.0008), j * (dh + 0.0008), 0))
            if all((c + V((sx * dw / 2, sy * dh / 2, 0))).length < 0.145 for sx in (-1, 1) for sy in (-1, 1)):
                o = box("k_die", P_ + c + V((0, 0, 0.00093)), (dw, dh, 0.00006), dm, cl); PK["dies"].append(o)
    PK["n_dies"] = len(PK["dies"])
    # the package: substrate (with solder balls below), silicon interposer, the AI die in the middle, 6 stacks of memory
    sub = box("k_sub", (0, 0, 0.001), (0.075, 0.065, 0.002), flat("k_subm", (0.12, 0.2, 0.14), rough=0.5), cl)
    itp = box("k_itp", (0, 0, 0.0024), (0.058, 0.040, 0.0008), flat("k_itpm", (0.3, 0.31, 0.35), rough=0.15, metal=0.9), cl)
    gpu = box("k_gpu", (0, 0, 0.0033), (dw, dh, 0.0008), dm, cl)
    hbm_m = flat("k_hbm", (0.08, 0.08, 0.09), rough=0.2, metal=0.4); stack_line = flat("k_hbm_l", (0.45, 0.45, 0.5), rough=0.3, metal=0.8)
    parts = [sub, itp, gpu]
    for sx in (-1, 1):
        for j in (-1, 0, 1):
            c = V((sx * 0.0215, j * 0.0115, 0.0028))
            for k in range(9):   # 8 memory dies + base die, stacked, each ~0.07 mm
                parts.append(box("k_hbm", c + V((0, 0, k * 0.00009 + 0.00004)), (0.0105, 0.0105, 0.00007), hbm_m if k % 2 else stack_line, cl))
    for o in parts: o.parent = None
    PK["parts"] = parts
    PK["pkg_root"] = bpy.data.objects.new("k_root", None); cl.objects.link(PK["pkg_root"])
    for o in parts: o.parent = PK["pkg_root"]
    # the lid (with the maker's mark) that closes over it
    lid_m = steel_mat("k_lid", (0.62, 0.62, 0.64), 0.32)
    PK["lid"] = box("k_lid", (0, 0, 0.0055), (0.07, 0.06, 0.0012), lid_m, cl, 0.0008); PK["lid"].parent = PK["pkg_root"]
    t = text3d("OrbiTransfer", (0, -0.016, 0.00615), (0, 0, 0), 0.006, flat("k_mark", (0.25, 0.25, 0.27), rough=0.5), cl, 0.00005, font=FONT); t.parent = PK["pkg_root"]
    PK["mark"] = t
    # the dicing saw blade (a thin diamond disc)
    PK["blade"] = cyl("k_blade", (0, -0.00002, 0), (0, 0.00002, 0), 0.028, flat("k_blade", (0.7, 0.7, 0.72), rough=0.45, metal=0.2), cl, 64, smooth=False)
    # what the mirror-flat wafer and dies reflect: a soft ceiling with three bright strip lights (seen only in reflections)
    for (c, sz, st) in (((0, 0, 0.6), (3.0, 3.0, 0.01), 0.5), ((0, 0.05, 0.58), (3.0, 0.08, 0.01), 5.0), ((0, 0.3, 0.58), (3.0, 0.12, 0.01), 5.0), ((0, 0.6, 0.58), (3.0, 0.08, 0.01), 4.0)):
        sb = box("k_softbox", P_ + V(c), sz, emit("k_sb%.1f" % st, (1, 0.99, 0.97), st), cl); sb.visible_camera = False; sb.visible_diffuse = False; sb.visible_shadow = False
    area_light("k_key", P_ + V((-0.4, -0.5, 0.6)), P_, 0.4, 60, (1, 0.98, 0.95), cl); area_light("k_rim", P_ + V((0.5, 0.6, 0.3)), P_, 0.5, 40, (0.8, 0.85, 1.0), cl)
    area_light("k_top", P_ + V((0.0, -0.1, 0.8)), P_, 0.6, 30, (1, 1, 1), cl)
def package_state(t, saw, lift, pkg, lid, pkg_at=None):
    P_ = PKG
    if "soc" in PK:   # only the phone-vs-server shot shows the phone chip
        for o in PK["soc"].children: o.hide_render = True
    if "sand" in PK: PK["sand"].hide_render = False
    for k, o in enumerate(PK["dies"]): o.hide_render = False
    # the saw runs along the streets (x lines first): saw 0..1
    PK["blade"].hide_render = not (0 < saw < 1)
    if 0 < saw < 1:
        n = 13; u = saw * n; i = int(u); f = u - i; x = (i - 6) * 0.0268 + 0.0134
        PK["blade"].location = P_ + V((x, -0.16 + f * 0.32, 0.026)); PK["blade"].rotation_euler = (0, 0, math.radians(90)); PK["blade"].rotation_mode = "XYZ"
    # one die lifts out (lift 0..1) toward the package
    hero = PK["dies"][PK["n_dies"] // 2]; hero.location.z = P_.z + 0.00093 + 0.04 * sm(lift)
    PK["pkg_root"].hide_render = pkg <= 0
    for o in PK["pkg_root"].children: o.hide_render = pkg <= 0
    base = pkg_at if pkg_at is not None else P_ + V((0.0, 0.0, 0.0))
    PK["pkg_root"].location = base + V((0, 0, (1 - sm(pkg)) * 0.05))
    PK["lid"].location.z = 0.0055 + (1 - sm(lid)) * 0.03; PK["lid"].hide_render = lid <= 0 or pkg <= 0; PK["mark"].hide_render = PK["lid"].hide_render
    PK["mark"].location.z = PK["lid"].location.z + 0.00065
    PK["wafer"].hide_render = pkg >= 1
    for o in PK["dies"]: o.hide_render = pkg >= 1

# ================================================================ STATION J: how it "thinks" - switches, adders, a grid of multipliers
MATH = V((0, 0, 0))
MA = {}
def build_math():
    cl = coll("math"); M_ = MATH; glow = obj_color_glow("m_glow"); MA["glow"] = glow
    rim = flat("m_frame", (0.12, 0.13, 0.15), rough=0.3, metal=0.7)
    # three rows of 8 bit-lamps: A, B and the sum (a lamp is lit = 1)
    MA["bits"] = {}
    for r_, z in (("A", 2.4), ("B", 1.2), ("S", -0.6)):
        MA["bits"][r_] = []
        for i in range(8):
            o = box(f"m_bit{r_}{i}", M_ + V(((3.5 - i) * 1.1, 0, z)), (0.8, 0.3, 0.8), glow, cl, 0.06); MA["bits"][r_].append(o)
            box("m_bitf", M_ + V(((3.5 - i) * 1.1, 0.2, z)), (0.95, 0.15, 0.95), rim, cl, 0.04)
    # the multiplier grid: 8 x 8 multiply-and-add cells; numbers enter from the left and the top and meet in each cell
    MA["cells"] = []
    for i in range(8):
        for j in range(8):
            o = box(f"m_cell{i}{j}", M_ + V((20 + (i - 3.5) * 1.3, 0, (3.5 - j) * 1.3)), (1.1, 0.3, 1.1), glow, cl, 0.08); MA["cells"].append((i, j, o))
    pul = sphere("m_pulse_src", (0, 0, 0), 1.0, emit("m_pulse", (0.4, 0.85, 1.0), 10.0), cl, 12, 6); MA["pulses"] = Inst("m_pulses", pul, 200, cl)
    pul2 = sphere("m_pulse2_src", (0, 0, 0), 1.0, emit("m_pulse2", (1.0, 0.6, 0.2), 10.0), cl, 12, 6); MA["pulses2"] = Inst("m_pulses2", pul2, 200, cl)
    MA["sun"] = sun_light("m_key", (-0.3, 1.0, -0.6), 1.0, (0.8, 0.85, 1.0), cl, 10)
def math_state(t, A, B, show_sum, grid_k, flow):
    """A, B: the two 8-bit numbers; show_sum 0..1 (the sum appears bit by bit from the right, carries ripple); grid_k: the grid's
    glow; flow: numbers streaming through the grid."""
    S = A + B; on, off = (0.25, 0.8, 1.0, 1), (0.03, 0.04, 0.06, 1); hot = (1.0, 0.65, 0.2, 1)
    for i in range(8):
        MA["bits"]["A"][i].color = on if (A >> i) & 1 else off; MA["bits"]["B"][i].color = on if (B >> i) & 1 else off
        k = clamp(show_sum * 9 - i); MA["bits"]["S"][i].color = tuple(lerp(off[c], (hot if (S >> i) & 1 else off)[c], k) for c in range(4))
    P, P2 = [], []
    for (i, j, o) in MA["cells"]:
        w = 0.5 + 0.5 * math.sin(t * 7 - i * 0.8 - j * 0.8); a = grid_k * (0.15 + 0.85 * w * flow)
        o.color = (0.25 * a + 0.02, 0.6 * a + 0.02, 1.0 * a + 0.03, 1)
    if flow > 0:
        for j in range(8):
            for k in range(5):
                u = ((t * 0.6 + k / 5 + j * 0.07) % 1.0); P.append(MATH + V((20 + (u * 12 - 6.5) * 1.3, -0.4, (3.5 - j) * 1.3)))
        for i in range(8):
            for k in range(5):
                u = ((t * 0.6 + k / 5 + i * 0.07) % 1.0); P2.append(MATH + V((20 + (i - 3.5) * 1.3, -0.45, (6.5 - u * 12) * 1.3)))
    MA["pulses"].set(P, None, [(0.16,) * 3] * len(P)); MA["pulses2"].set(P2, None, [(0.16,) * 3] * len(P2))

# ================================================================ STATION K: a data centre aisle (real scale)
DC = V((0, 0, 0))
DCH = {}
def build_dc():
    cl = coll("dc"); D = DC; g = random.Random(41)
    floor = flat("dc_floor", (0.42, 0.44, 0.47), rough=0.16); fl = grid("dc_floor", D.x - 20, D.x + 20, D.y - 30, D.y + 30, 4.0, lambda x, y: 0.0, floor); move_to(fl, cl)
    rack = flat("dc_rack", (0.03, 0.03, 0.035), rough=0.35, metal=0.5)
    led = bpy.data.materials.new("dc_led"); led.use_nodes = True; N = led.node_tree.nodes; L = led.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); vor = N.new("ShaderNodeTexVoronoi"); vor.voronoi_dimensions = "4D"; vor.inputs["Scale"].default_value = 22; DCH["vor"] = vor
    L.new(tc.outputs["Object"], vor.inputs["Vector"]); mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.06; mr.inputs["From Max"].default_value = 0.1
    mr.inputs["To Min"].default_value = 1.0; mr.inputs["To Max"].default_value = 0.0; L.new(vor.outputs["Distance"], mr.inputs["Value"])
    inv = mr
    b.inputs["Base Color"].default_value = (0.05, 0.05, 0.055, 1); b.inputs["Metallic"].default_value = 0.7; b.inputs["Roughness"].default_value = 0.3
    # status lights: mostly blue, some green (the Voronoi cell's colour picks which)
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"; cr.color_ramp.elements[0].color = (0.15, 0.55, 1.0, 1); cr.color_ramp.elements[1].position = 0.7; cr.color_ramp.elements[1].color = (0.2, 1.0, 0.35, 1)
    sx = N.new("ShaderNodeSeparateColor"); L.new(vor.outputs["Color"], sx.inputs["Color"]); L.new(sx.outputs[0], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Emission Color"])
    # a perforated door: fine hole grid as a bump
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 160; br.inputs["Mortar Size"].default_value = 0.3; L.new(tc.outputs["Object"], br.inputs["Vector"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.4; L.new(br.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 40; L.new(inv.outputs[0], mu.inputs[0]); L.new(mu.outputs[0], b.inputs["Emission Strength"])
    for side in (-1, 1):
        for k in range(-12, 13):
            c = D + V((side * 1.6, k * 0.62, 1.1)); box("dc_rack", c, (1.2, 0.6, 2.2), rack, cl, 0.01)
            box("dc_door", c + V((-side * 0.605, 0, 0)), (0.01, 0.56, 2.1), led, cl)
    box("dc_screen", D + V((-1.0, -8.0, 1.55)), (0.02, 0.9, 0.5), emit("dc_scr", (0.15, 0.4, 0.8), 1.2), cl).rotation_euler.z = 0.0
    t = text3d("OrbiTransfer", D + V((-0.985, -8.0, 1.6)), (math.radians(90), 0, math.radians(90)), 0.11, emit("dc_scr_t", (1, 1, 1), 4.0), cl, font=FONT); DCH["mark"] = t
    text3d("CLUSTER 07 · 99.8% load", D + V((-0.985, -8.0, 1.45)), (math.radians(90), 0, math.radians(90)), 0.05, emit("dc_scr_t2", (0.7, 0.9, 1.0), 3.0), cl, font=FONT)
    tray = flat("dc_tray", (0.6, 0.6, 0.62), rough=0.4, metal=0.8)
    for side in (-1, 1): box("dc_tray", D + V((side * 1.6, 0, 2.6)), (0.6, 16, 0.08), tray, cl)
    lamp = emit("dc_lamp", (0.85, 0.92, 1.0), 1.6)
    for k in range(-6, 7): box("dc_lamp", D + V((0, k * 2.4, 3.2)), (0.3, 1.6, 0.04), lamp, cl)
    for k in range(-6, 7, 2): area_light("dc_down", D + V((0, k * 2.4, 3.1)), D + V((0, k * 2.4, 0)), 1.2, 220, (0.9, 0.95, 1.0), cl)
    box("dc_ceiling", D + V((0, 0, 3.3)), (8, 40, 0.1), flat("dc_ceil", (0.15, 0.15, 0.16), rough=0.6), cl)
def dc_state(t):
    DCH["vor"].inputs["W"].default_value = t * 2.0


# ================================================================ STATION A: the room at the window, the street, the cell tower (real scale, metres)
CITY = V((0, 0, 0)); CI = {}; HAND = {}; PH = {}
def smooth_by_angle(o, deg=35):
    for p in o.data.polygons: p.use_smooth = True
    try: o.data.set_sharp_from_angle(angle=math.radians(deg))
    except Exception: pass
def ghost_mat(name, rgb, rough=0.4, metal=0.0, coat=0.0):
    """A material that can turn see-through (x-ray): 'val' = opacity 0..1."""
    m = flat(name, rgb, rough, metal); N = m.node_tree.nodes; L = m.node_tree.links; out = N["Material Output"]; b = N["Principled BSDF"]
    if coat: b.inputs["Coat Weight"].default_value = coat
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 1.0; m["val"] = v.name
    L.new(v.outputs[0], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs["Surface"])
    return m
def rrect_pts(w, h, r, seg=8):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts
def rrect_prism(name, w, h, d, r, mat, cl, seg=8, bev=0.0):
    """A rounded-rectangle slab (phones, cards), centred on its origin, thickness d along z."""
    pts = rrect_pts(w, h, r, seg); n = len(pts)
    vs = [(x, y, -d / 2) for x, y in pts] + [(x, y, d / 2) for x, y in pts]
    fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh_obj(name, vs, fs, mat, coll=cl)
    if bev: bv = o.modifiers.new("bv", "BEVEL"); bv.width = bev; bv.segments = 3; bv.limit_method = "ANGLE"
    smooth_by_angle(o); return o
def rrect_plane(name, w, h, r, mat, cl, seg=8):
    """A flat rounded rectangle facing +z with UVs 0..1 across it (screens, labels)."""
    pts = rrect_pts(w, h, r, seg); o = mesh_obj(name, [(x, y, 0) for x, y in pts], [tuple(range(len(pts)))], mat, coll=cl)
    uv = o.data.uv_layers.new().data
    for li, lp in enumerate(o.data.loops):
        x, y, _ = o.data.vertices[lp.vertex_index].co; uv[li].uv = (x / w + 0.5, y / h + 0.5)
    return o
def pil_img(name, im):
    """A PIL image -> a packed Blender image."""
    import numpy as np
    a = np.asarray(im.convert("RGBA").transpose(1), dtype=np.float32) / 255.0   # Blender rows go bottom-up
    bi = bpy.data.images.new(name, im.width, im.height, alpha=True); bi.pixels.foreach_set(a.ravel()); bi.pack(); return bi
def font(px, cond=False):
    from PIL import ImageFont
    return ImageFont.truetype(os.path.join(ROOT, "fonts", "archivo_800_75.ttf" if cond else "archivo_800.ttf"), px)
def screen_images():
    """What the phone shows: a live game, the same game buffering, the OrbiTransfer upload, the home screen with no signal."""
    from PIL import Image, ImageDraw
    W_, H_ = 720, 1480; out = {}
    def game(bar=None):
        im = Image.new("RGB", (W_, H_), (8, 9, 12)); d = ImageDraw.Draw(im)
        # the video area (landscape broadcast frame, top third): a pitch in perspective, lines, goal, players, scorebug
        y0, y1 = 300, 705
        for k in range(10):
            ya = y0 + (y1 - y0) * (k / 10) ** 1.0; yb = y0 + (y1 - y0) * ((k + 1) / 10)
            d.rectangle([0, ya, W_, yb], fill=(46, 120, 52) if k % 2 else (54, 136, 60))
        d.line([(60, y1), (250, y0 + 25)], fill=(235, 235, 235), width=4); d.line([(250, y0 + 25), (W_, y0 + 25)], fill=(235, 235, 235), width=4)
        d.rectangle([40, y0 + 120, 120, y0 + 250], outline=(240, 240, 240), width=4)   # the goal
        g = random.Random(4)
        for k in range(14):
            x, y = g.uniform(150, 700), g.uniform(y0 + 60, y1 - 40); c = (220, 40, 40) if k % 2 else (30, 80, 220)
            d.ellipse([x - 9, y - 22, x + 9, y - 4], fill=c); d.rectangle([x - 6, y - 4, x + 6, y + 14], fill=(20, 20, 20))
        d.ellipse([200, y0 + 175, 214, y0 + 189], fill=(255, 255, 255))
        d.rounded_rectangle([24, y0 + 16, 250, y0 + 64], 10, fill=(10, 12, 20)); d.text((40, y0 + 22), "RED 2 : 1 BLU", font=font(30), fill=(255, 255, 255))
        d.rounded_rectangle([W_ - 150, y0 + 16, W_ - 24, y0 + 64], 10, fill=(225, 30, 40)); d.text((W_ - 136, y0 + 22), "LIVE", font=font(30), fill=(255, 255, 255))
        # the buffer bar under the video: played (red), downloaded ahead (grey)
        d.rectangle([0, y1, W_, y1 + 8], fill=(60, 60, 66))
        if bar: d.rectangle([0, y1, int(W_ * bar[1]), y1 + 8], fill=(150, 150, 160)); d.rectangle([0, y1, int(W_ * bar[0]), y1 + 8], fill=(230, 40, 50))
        d.text((32, 760), "Final · minute 67", font=font(44), fill=(240, 240, 245)); d.text((32, 825), "2.1 M watching now", font=font(32, True), fill=(150, 155, 170))
        for k in range(4):
            d.rounded_rectangle([32, 920 + k * 130, W_ - 32, 1030 + k * 130], 18, fill=(26, 28, 36))
        d.rounded_rectangle([250, 1440, 470, 1450], 5, fill=(200, 200, 205))
        d.text((40, 40), "9:41", font=font(34), fill=(255, 255, 255))
        for k in range(4): d.rectangle([600 + k * 18, 70 - k * 8, 612 + k * 18, 74], fill=(255, 255, 255))
        return im
    out["game"] = game((0.42, 0.55))
    # the OrbiTransfer app sending a photo (one of the brand moments)
    im = Image.new("RGB", (W_, H_), (12, 14, 24)); d = ImageDraw.Draw(im)
    d.text((40, 40), "9:41", font=font(34), fill=(255, 255, 255))
    d.text((48, 150), "OrbiTransfer", font=font(64), fill=(255, 255, 255)); d.text((48, 235), "Sending to Mum", font=font(40, True), fill=(140, 170, 255))
    d.rounded_rectangle([48, 330, W_ - 48, 900], 30, fill=(32, 120, 70))
    for k in range(5): d.ellipse([110 + k * 100, 520 - (k % 2) * 60, 190 + k * 100, 600 - (k % 2) * 60], fill=(250, 220, 120) if k == 2 else (60, 150, 90))
    d.text((80, 930), "beach.jpg · 4 MB", font=font(40), fill=(230, 230, 240))
    d.rounded_rectangle([48, 1010, W_ - 48, 1040], 15, fill=(45, 50, 70))   # the progress track (the bar itself is a separate plane, animated)
    d.text((48, 1080), "uploading...", font=font(36, True), fill=(150, 160, 190))
    out["send"] = im
    return {k: pil_img("scr_" + k, v) for k, v in out.items()}
def screen_mat(imgs):
    m = bpy.data.materials.new("phone_screen"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); tx = N.new("ShaderNodeTexImage"); tx.image = imgs["game"]; L.new(tc.outputs["UV"], tx.inputs["Vector"]); m["tex"] = tx.name
    b.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1); b.inputs["Roughness"].default_value = 0.06; b.inputs["Coat Weight"].default_value = 1.0
    L.new(tx.outputs["Color"], b.inputs["Emission Color"]); v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 1.6; m["glow"] = v.name; L.new(v.outputs[0], b.inputs["Emission Strength"])
    # x-ray: fade the glass
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); va = N.new("ShaderNodeValue"); va.outputs[0].default_value = 1.0; m["val"] = va.name
    L.new(va.outputs[0], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    return m
def build_phone(cl):
    """A 6.1-inch phone, 71.5 x 147 x 7.8 mm, built around its own origin (screen up = +z, top = +y): aluminium frame
    with the antenna breaks, glass back, camera bump, buttons, USB-C; inside (x-ray): board, chips, battery, SIM."""
    Wp, Hp, Dp, r = 0.0715, 0.147, 0.0078, 0.0095
    root = bpy.data.objects.new("phone", None); cl.objects.link(root); PH["root"] = root
    alu = ghost_mat("ph_alu", (0.55, 0.57, 0.6), 0.28, 1.0); back = ghost_mat("ph_back", (0.08, 0.12, 0.2), 0.15, 0.0, coat=1.0)
    PH["ghosts"] = [alu, back]; parts = []
    fr = rrect_prism("ph_frame", Wp, Hp, Dp * 0.86, r, alu, cl, bev=0.0012); parts.append(fr)
    bk = rrect_prism("ph_back", Wp - 0.0012, Hp - 0.0012, 0.0008, r - 0.0006, back, cl); bk.location = (0, 0, -Dp / 2 + 0.0003); parts.append(bk)
    imgs = screen_images(); PH["imgs"] = imgs; sm_ = screen_mat(imgs); PH["screen_m"] = sm_
    sc_ = rrect_plane("ph_screen", Wp - 0.0016, Hp - 0.0016, r - 0.0008, sm_, cl); sc_.location = (0, 0, Dp * 0.43 + 0.00005); parts.append(sc_); PH["screen"] = sc_
    # the upload progress bar on the app screen (scaled along x per frame)
    pb = box("ph_prog", (0, 0, 0), (1, 1, 1), emit("ph_prog_m", (0.25, 0.85, 0.5), 2.2), cl); pb.scale = (0.0001, 0.0019, 0.00005); PH["prog"] = pb; parts.append(pb)
    cam_m = ghost_mat("ph_cam", (0.06, 0.07, 0.08), 0.3, 0.6); PH["ghosts"].append(cam_m)
    bump = rrect_prism("ph_bump", 0.03, 0.03, 0.0016, 0.006, cam_m, cl); bump.location = (-0.0175, 0.0545, -Dp / 2 - 0.0008); parts.append(bump)
    lens = flat("ph_lens", (0.01, 0.01, 0.015), 0.05, 0.2)
    for (x, y) in ((-0.0245, 0.0615), (-0.0105, 0.0475)):
        parts.append(cyl("ph_lens", (x, y, -Dp / 2 - 0.0016), (x, y, -Dp / 2 - 0.0026), 0.0055, cam_m, cl, 32)); parts.append(cyl("ph_glass", (x, y, -Dp / 2 - 0.0026), (x, y, -Dp / 2 - 0.0027), 0.0042, lens, cl, 32))
    for (y, L_) in ((0.035, 0.009), (0.02, 0.009)):   # volume buttons (left), power (right)
        parts.append(box("ph_btn", (-Wp / 2 - 0.0005, y, 0), (0.001, L_, 0.0024), alu, cl, 0.0003))
    parts.append(box("ph_btn", (Wp / 2 + 0.0005, 0.03, 0), (0.001, 0.016, 0.0024), alu, cl, 0.0003))
    # inside (x-ray only)
    inner = []; pcb = flat("ph_pcb", (0.05, 0.12, 0.08), 0.4); chip = flat("ph_chip", (0.04, 0.04, 0.045), 0.3, 0.4)
    inner.append(box("ph_board", (0, 0.047, 0), (0.06, 0.042, 0.0012), pcb, cl))
    inner.append(box("ph_soc", (0.012, 0.045, 0.0012), (0.014, 0.014, 0.0012), chip, cl))
    radio_m = emit("ph_radio", (0.3, 0.75, 1.0), 0.0); PH["radio_m"] = radio_m
    inner.append(box("ph_modem", (-0.012, 0.04, 0.0011), (0.009, 0.009, 0.001), radio_m, cl)); PH["modem"] = inner[-1]
    inner.append(box("ph_batt", (0, -0.025, 0), (0.06, 0.088, 0.0042), flat("ph_bat", (0.28, 0.29, 0.31), 0.5, 0.3), cl, 0.001))
    inner.append(box("ph_sim", (Wp / 2 - 0.009, 0.0, 0.0), (0.015, 0.012, 0.0009), flat("ph_simc", (1.0, 0.78, 0.3), 0.35, 0.6), cl))
    PH["sim"] = inner[-1]
    # the antennas: the frame itself, cut into segments by plastic breaks (glow when the phone talks)
    for y in (Hp / 2 - 0.0025, -Hp / 2 + 0.0025):
        inner.append(box("ph_ant", (0, y, 0), (Wp - 0.014, 0.0012, Dp * 0.6), radio_m, cl))
    for sx in (-1, 1):
        for y in (Hp / 2 - 0.02, -Hp / 2 + 0.02):
            parts.append(box("ph_break", (sx * (Wp / 2 - 0.0002), y, 0), (0.0012, 0.0015, Dp * 0.8), flat("ph_brk", (0.1, 0.1, 0.1), 0.6), cl))
    PH["inner"] = inner
    for o in parts + inner: o.parent = root
    return root
def palm_frame2(arm):
    R = "Bip01 R "; w = bone_head(arm, R + "Hand"); m2 = bone_head(arm, R + "Finger2"); m4 = bone_head(arm, R + "Finger4"); m1 = bone_head(arm, R + "Finger1")
    n = HAND["palm_n"]; f = (m2 - w); f -= n * f.dot(n); f.normalize(); s = f.cross(n).normalized()
    return w * 0.38 + (m1 + m4) / 2 * 0.62, n, f, s
def pose_phone(arm, rz):
    """Right hand out in front at chest height, palm up, the phone lying on it; left arm down; head bowed to the phone."""
    Rm = Matrix.Rotation(math.radians(rz), 3, "Z"); D = lambda *v: Rm @ V(v)
    R = "Bip01 R "; Lf = "Bip01 L "
    aim(arm, Lf + "UpperArm", Lf + "Forearm", D(0.12, 0.03, -0.99)); aim(arm, Lf + "Forearm", Lf + "Hand", D(0.02, -0.18, -0.98)); aim(arm, Lf + "Hand", Lf + "Finger2", D(-0.05, -0.1, -0.99))
    for i in range(1, 5): curl(arm, f"{Lf}Finger{i}", 0.25); curl(arm, f"{Lf}Finger{i}1", 0.3)
    aim(arm, R + "UpperArm", R + "Forearm", D(-0.12, -0.42, -0.9)); aim(arm, R + "Forearm", R + "Hand", D(0.22, -0.92, 0.33)); aim(arm, R + "Hand", R + "Finger2", D(0.12, -0.98, 0.1))
    best = None
    for k in range(-36, 37):
        a = k * math.radians(5); twist(arm, R + "Forearm", R + "Hand", a); n = palm_dir(arm); twist(arm, R + "Forearm", R + "Hand", -a)
        sc_ = n.z + 0.25 * n.dot(D(0, 1, 0))   # palm up, tipped a little toward his face
        if best is None or sc_ > best[0]: best = (sc_, a)
    twist(arm, R + "Forearm", R + "Hand", best[1])
    for i in range(1, 5): curl(arm, f"{R}Finger{i}", 0.08); curl(arm, f"{R}Finger{i}1", 0.1); curl(arm, f"{R}Finger{i}2", 0.08)
    HAND["palm_n"] = palm_dir(arm)
    # head bowed toward the phone (about the neck, around his left-right axis)
    nk = bone_head(arm, "Bip01 Neck"); side = D(1, 0, 0) if False else (Rm @ V((-1, 0, 0)))
    rot_about(arm, "Bip01 Neck", Matrix.Rotation(math.radians(22), 3, side), nk)
def place_phone_on_palm(arm, body, root):
    """Lay the phone on the palm and fingers: screen up along the palm normal, long side along the fingers, its back
    0.5 mm above the highest skin point under its footprint (ray cast on the posed skin)."""
    bvh = body_bvh(body); c, n, f, s = palm_frame2(arm)
    f2 = f; s2 = s; best = -1.0
    for i in range(-6, 7):
        for j in range(-8, 9):
            p = c + s2 * (i / 6 * 0.0357) + f2 * (0.012 + j / 8 * 0.0735)
            h = bvh.ray_cast(p + n * 0.12, -n, 0.3)
            if h[0]: best = max(best, (h[0] - c).dot(n))
    ctr = c + f2 * 0.012 + n * (best + 0.0039 + 0.0005)
    M = Matrix((s2, f2, n)).transposed().to_4x4(); M.translation = ctr; root.matrix_world = M
    HAND["phone_at"] = ctr; HAND["frame"] = (n, f2, s2)
def facade_windows(cl, x0, x1, y, z0, floors, rng, skip=None, face=-1):
    """Lit and dark windows on a street facade (two instanced sets), 1.3 x 1.6 m, every 3 m."""
    wm = bpy.data.materials.get("win_lit_m")
    if not wm:
        wm = emit("win_lit_m", (1.0, 0.78, 0.5), 0.35); N = wm.node_tree.nodes; L = wm.node_tree.links; oi = N.new("ShaderNodeObjectInfo"); cr = N.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].color = (1.0, 0.62, 0.3, 1); cr.color_ramp.elements[1].color = (0.75, 0.85, 1.0, 1); cr.color_ramp.elements.new(0.6).color = (1.0, 0.85, 0.6, 1)
        L.new(oi.outputs["Random"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], N["Emission"].inputs["Color"])
        mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 0.12; mr.inputs["To Max"].default_value = 0.5; L.new(oi.outputs["Random"], mr.inputs["Value"]); L.new(mr.outputs[0], N["Emission"].inputs["Strength"])
    lit_src = box("win_lit", (0, 0, 0), (1.3, 0.06, 1.6), wm, cl)
    dark_src = box("win_dark", (0, 0, 0), (1.3, 0.06, 1.6), flat("win_dark_m", (0.02, 0.025, 0.035), 0.05, 0.0), cl)
    P = {"lit": [], "dark": []}
    for fl in range(floors):
        x = x0 + 1.5
        while x < x1 - 1.0:
            z = z0 + fl * 3.0 + 1.6
            if not (skip and skip(x, z)): P["lit" if rng.random() < 0.38 else "dark"].append(V((x, y + face * 0.02, z)))
            x += 3.0
    for k, src in (("lit", lit_src), ("dark", dark_src)):
        I = Inst("winI_" + k, src, len(P[k]), cl); I.set(P[k])
def build_city():
    cl = coll("city"); C = CITY; g = random.Random(5)
    brick = pbr("brick", "red_brick_03", 1.6, tint=(0.85, 0.8, 0.78)); brick2 = pbr("brick2", "red_brick_03", 1.6, tint=(0.62, 0.66, 0.72))
    asph = pbr("asphalt", "asphalt_02", 3.0, tint=(0.6, 0.6, 0.62)); walk = pbr("walk", "concrete_floor_worn_001", 2.0, tint=(0.85, 0.85, 0.85))
    conc = pbr("conc", "concrete_wall_008", 2.0)
    # the street (along x): our sidewalk y 12..15, road 15..25, far sidewalk 25..28 with the pit at x 4.5..7.5, y 25.4..27.6
    box("road", C + V((0, 20, -0.1)), (300, 10, 0.2), asph, cl)
    box("walk_n", C + V((0, 13.5, 0.05)), (300, 3, 0.3), walk, cl)
    for (x0, x1, y0, y1) in ((-150, 4.5, 25, 28), (7.5, 150, 25, 28), (4.5, 7.5, 25, 25.4), (4.5, 7.5, 27.6, 28)):
        box("walk_s", C + V(((x0 + x1) / 2, (y0 + y1) / 2, 0.05)), (x1 - x0, y1 - y0, 0.3), walk, cl)
    soil = flat("soil", (0.16, 0.11, 0.08), 0.95)
    box("ground_s", C + V((0, 34, -1.3)), (300, 12, 2.2), soil, cl)
    # the pit (a hand-hole in the sidewalk): concrete walls, the orange duct running through it, the fibre cable inside
    for (c, s3) in (((6, 25.45, -0.5), (3.0, 0.1, 1.3)), ((6, 27.55, -0.5), (3.0, 0.1, 1.3)), ((4.55, 26.5, -0.5), (0.1, 2.2, 1.3)), ((7.45, 26.5, -0.5), (0.1, 2.2, 1.3)), ((6, 26.5, -1.12), (3.0, 2.2, 0.08))):
        box("pit", C + V(c), s3, conc, cl)
    duct_m = ghost_mat("duct", (0.95, 0.38, 0.06), 0.45); CI["duct_m"] = duct_m
    CI["duct"] = cyl("duct", C + V((-150, 26.5, -0.75)), C + V((150, 26.5, -0.75)), 0.05, duct_m, cl, 32)
    cab = flat("fibre_cable", (0.02, 0.02, 0.025), 0.4)
    cyl("fcable", C + V((-150, 26.5, -0.76)), C + V((150, 26.5, -0.76)), 0.013, cab, cl, 16)
    # far side: 4 buildings, the middle one carries the cell tower on its roof
    for (x0, x1, h, m_) in ((-60, -20, 15, brick2), (-20, 15, 9, brick), (15, 40, 21, brick2), (40, 80, 12, brick)):
        box("bld_s", C + V(((x0 + x1) / 2, 34, h / 2)), (x1 - x0 - 0.4, 12, h), m_, cl)
        facade_windows(cl, x0, x1, 28, 0.0, int(h // 3), g, skip=lambda x, z: z < 3.0 and abs(x - 6) < 4)
    # our side: buildings left and right of ours, our facade with one open window (3rd floor) into his room
    for (x0, x1, h, m_) in ((-60, -15, 18, brick2), (15, 60, 15, brick2)):
        box("bld_n", C + V(((x0 + x1) / 2, 6, h / 2)), (x1 - x0 - 0.4, 12, h), m_, cl)
        facade_windows(cl, x0, x1, 12, 0.0, int(h // 3), g, face=1)
    wx0, wx1, wz0, wz1 = -1.6, 1.6, 6.9, 9.0
    for (c, s3) in ((((wx0 - 15) / 2, 11.85, 7.5), (wx0 + 15, 0.3, 15)), (((wx1 + 15) / 2, 11.85, 7.5), (15 - wx1, 0.3, 15)), ((0, 11.85, wz0 / 2), (wx1 - wx0, 0.3, wz0)), ((0, 11.85, (wz1 + 15) / 2), (wx1 - wx0, 0.3, 15 - wz1))):
        box("facade", C + V(c), s3, brick, cl)
    facade_windows(cl, -15, 15, 12, 0.0, 5, g, skip=lambda x, z: abs(x) < 3.5 and 5 < z < 10, face=1)
    frame_m = flat("winframe", (0.9, 0.9, 0.88), 0.4)
    for (c, s3) in (((0, 11.72, wz0), (3.3, 0.12, 0.08)), ((0, 11.72, wz1), (3.3, 0.12, 0.08)), ((wx0, 11.72, 7.95), (0.08, 0.12, 2.2)), ((wx1, 11.72, 7.95), (0.08, 0.12, 2.2)), ((0, 11.72, 7.95), (0.06, 0.1, 2.1))):
        box("winframe", C + V(c), s3, frame_m, cl)
    # his room: floor, ceiling, walls, a lamp, a shelf with the Wi-Fi router, a poster
    plaster = pbr("plaster", "plastered_wall_04", 2.0, tint=(0.92, 0.9, 0.86)); lam = pbr("laminate", "laminate_floor_02", 1.5)
    box("r_floor", C + V((0, 9.35, 5.9)), (6.2, 4.9, 0.2), lam, cl); box("r_ceil", C + V((0, 9.35, 9.1)), (6.2, 4.9, 0.2), plaster, cl)
    box("r_back", C + V((0, 6.85, 7.5)), (6.2, 0.2, 3.2), plaster, cl)
    for sx in (-1, 1): box("r_side", C + V((sx * 3.1, 9.35, 7.5)), (0.2, 4.9, 3.2), plaster, cl)
    area_light("r_lamp", C + V((0, 9.0, 8.95)), C + V((0, 9.0, 6)), 1.2, 160, (1.0, 0.8, 0.6), cl)
    wood = flat("shelf", (0.35, 0.22, 0.12), 0.5)
    box("r_shelf", C + V((2.55, 11.0, 6.45)), (0.8, 0.45, 0.9), wood, cl, 0.01)
    rt = flat("router", (0.92, 0.92, 0.93), 0.35); rr = C + V((2.55, 11.0, 6.94))
    box("router", rr, (0.24, 0.15, 0.045), rt, cl, 0.008)
    for sx in (-1, 1): cyl("router_ant", rr + V((sx * 0.1, 0.06, 0.0)), rr + V((sx * 0.11, 0.07, 0.17)), 0.006, rt, cl, 12)
    CI["router_led"] = emit("router_led", (0.2, 0.6, 1.0), 4.0)
    for k in range(4): box("router_led", rr + V((-0.06 + k * 0.04, -0.0755, 0.008)), (0.012, 0.002, 0.003), CI["router_led"], cl)
    CI["router"] = rr
    from PIL import Image, ImageDraw
    pim = Image.new("RGB", (720, 1000), (14, 22, 52)); d = ImageDraw.Draw(pim)
    for k in range(3): d.ellipse([110 - k * 40, 300 - k * 40, 610 + k * 40, 700 + k * 40], outline=(90, 140, 255), width=10 - k * 3)
    d.ellipse([300, 440, 420, 560], fill=(255, 210, 90)); d.ellipse([560, 330, 610, 380], fill=(140, 190, 255))
    d.text((60, 90), "OrbiTransfer", font=font(96), fill=(255, 255, 255)); d.text((60, 820), "send it. it's gone.", font=font(56, True), fill=(160, 190, 255))
    pm_ = bpy.data.materials.new("poster"); pm_.use_nodes = True; N = pm_.node_tree.nodes; L = pm_.node_tree.links; tx = N.new("ShaderNodeTexImage"); tx.image = pil_img("poster", pim)
    tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"]); L.new(tx.outputs["Color"], N["Principled BSDF"].inputs["Base Color"]); N["Principled BSDF"].inputs["Roughness"].default_value = 0.5
    pp_ = rrect_plane("r_poster", 0.9, 1.25, 0.005, pm_, cl); pp_.location = C + V((2.3, 11.67, 7.75)); pp_.rotation_euler = (math.radians(90), 0, 0)
    # street lights (warm), both sides
    pole_m = flat("pole", (0.2, 0.21, 0.22), 0.4, 0.8); lamp_m = emit("streetlamp", (1.0, 0.75, 0.45), 8.0)
    for y, sy in ((14.6, 1), (25.4, -1)):
        for x in range(-90, 91, 25):
            cyl("pole", C + V((x, y, 0)), C + V((x, y, 6.5)), 0.08, pole_m, cl, 12); cyl("arm", C + V((x, y, 6.5)), C + V((x, y + sy * 1.4, 6.7)), 0.05, pole_m, cl, 8)
            box("lamphead", C + V((x, y + sy * 1.5, 6.62)), (0.25, 0.5, 0.08), lamp_m, cl)
            if abs(x) < 60: point_light("streetL", C + V((x, y + sy * 1.5, 6.4)), 450, (1.0, 0.75, 0.48), cl, 0.2)
    # the cell tower on the far roof: a mast, three panel antennas (one facing our window), the radio cabinet, the cable
    T0 = C + V((6, 33, 9)); CI["tower"] = T0
    steel = flat("mast", (0.62, 0.63, 0.65), 0.35, 0.9); panel = flat("panel", (0.9, 0.9, 0.9), 0.5)
    cyl("mast", T0, T0 + V((0, 0, 7)), 0.14, steel, cl, 16)
    for k in range(3):
        a = math.radians(-90 + k * 120); d = V((math.cos(a), math.sin(a), 0))
        p = box("antenna", T0 + V((0, 0, 5.6)) + d * 0.45, (0.32, 0.13, 1.5), panel, cl, 0.02); p.rotation_euler.z = a + math.pi / 2
        cyl("ant_arm", T0 + V((0, 0, 5.6)), T0 + V((0, 0, 5.6)) + d * 0.4, 0.035, steel, cl, 8)
    CI["ant_face"] = T0 + V((0, -0.52, 5.6))
    box("radio_cab", T0 + V((1.2, 0.6, 0.8)), (1.0, 0.7, 1.6), flat("cab", (0.75, 0.77, 0.78), 0.45, 0.3), cl, 0.02)
    # the cable: from the antenna down the mast, over the roof edge, down the facade, into the pit and the duct
    cpts = [T0 + V((0.15, 0, 5.0)), T0 + V((0.15, 0, 0.1)), V((6.15, 28.1, 9.1)), V((6.15, 28.05, 0.0)), V((6.15, 27.3, -0.6)), V((6.15, 26.55, -0.76))]
    CI["cable_pts"] = cpts
    for a_, b_ in zip(cpts, cpts[1:]): cyl("tcable", a_, b_, 0.018, cab, cl, 10)
    # light pulses running down the cable and along the duct (instanced capsules, placed per frame)
    pul = cyl("pulse_src", (0, 0, -0.09), (0, 0, 0.09), 0.03, emit("pulse_m", (0.15, 0.6, 1.0), 14.0), cl, 10); CI["pulses"] = Inst("pulses", pul, 160, cl)
    # radio waves: spherical caps opening from the phone toward the tower (instanced, scaled per frame)
    wv_m = bpy.data.materials.new("wave"); wv_m.use_nodes = True; N = wv_m.node_tree.nodes; L = wv_m.node_tree.links; N.remove(N["Principled BSDF"])
    tcw = N.new("ShaderNodeTexCoord"); sxw = N.new("ShaderNodeSeparateXYZ"); L.new(tcw.outputs["Object"], sxw.inputs[0])
    rg = N.new("ShaderNodeMapRange"); rg.inputs["From Min"].default_value = math.cos(math.radians(24)); rg.inputs["From Max"].default_value = math.cos(math.radians(20)); rg.inputs["To Min"].default_value = 1.0; rg.inputs["To Max"].default_value = 0.0
    L.new(sxw.outputs["Z"], rg.inputs["Value"]); lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    pw = N.new("ShaderNodeMath"); pw.operation = "ADD"; L.new(rg.outputs[0], pw.inputs[0]); pw2 = N.new("ShaderNodeMath"); pw2.operation = "MULTIPLY"; pw2.inputs[1].default_value = 0.12; L.new(lw.outputs["Facing"], pw2.inputs[0]); L.new(pw2.outputs[0], pw.inputs[1])
    att = N.new("ShaderNodeAttribute"); att.attribute_type = "INSTANCER"; att.attribute_name = "scl"
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 0.0; wv_m["val"] = v.name
    sa = N.new("ShaderNodeSeparateXYZ"); L.new(att.outputs["Vector"], sa.inputs[0]); dv = N.new("ShaderNodeMapRange"); dv.inputs["From Min"].default_value = 0.0; dv.inputs["From Max"].default_value = 25.0
    dv.inputs["To Min"].default_value = 1.0; dv.inputs["To Max"].default_value = 0.25; L.new(sa.outputs["X"], dv.inputs["Value"])
    m0 = N.new("ShaderNodeMath"); m0.operation = "MULTIPLY"; L.new(pw.outputs[0], m0.inputs[0]); L.new(dv.outputs[0], m0.inputs[1])
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(m0.outputs[0], m1.inputs[0]); L.new(v.outputs[0], m1.inputs[1])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.3, 0.7, 1.0, 1); L.new(m1.outputs[0], em.inputs["Strength"]); CI["wave_em"] = em
    tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); L.new(tr.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    CI["wave_m"] = wv_m
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1.0)
    bmesh.ops.delete(bm, geom=[v_ for v_ in bm.verts if v_.co.z < math.cos(math.radians(24))], context="VERTS")
    me = bpy.data.meshes.new("wave_src"); bm.to_mesh(me); bm.free(); ws = bpy.data.objects.new("wave_src", me); cl.objects.link(ws); me.materials.append(wv_m)
    for p in me.polygons: p.use_smooth = True
    CI["waves"] = Inst("waves", ws, 16, cl)
    wo = wv_m.copy(); wo.name = "wave_up"; wo.node_tree.nodes[CI["wave_em"].name].inputs["Color"].default_value = (1.0, 0.55, 0.15, 1); CI["wave_mo"] = wo
    ws2 = ws.copy(); ws2.data = me.copy(); ws2.data.materials[0] = wo; ws2.name = "wave_src_up"; cl.objects.link(ws2); CI["waves_o"] = Inst("waves_o", ws2, 16, cl)
    # the man at the window: Rocketbox Male_Adult_05 (MIT), facing the window (+y), the phone on his right palm
    arm, body = avatar("man", "Male_Adult_05", "m009", "man", (C.x + 0.15, C.y + 10.55, 6.0), 180)
    move_to(arm, cl); move_to(body, cl); HAND.update(arm=arm, body=body)
    pose_phone(arm, 180)
    root = build_phone(cl); move_to(root, cl); place_phone_on_palm(arm, body, root)
    sun_light("moon", (0.3, -0.6, -0.5), 0.08, (0.6, 0.7, 1.0), cl, 2)
def polyline_at(P, u):
    """Point and direction at fraction u (0..1) along polyline P."""
    seg = [(P[i + 1] - P[i]).length for i in range(len(P) - 1)]; s_ = clamp(u) * sum(seg); i = 0
    while i < len(seg) - 1 and s_ > seg[i]: s_ -= seg[i]; i += 1
    d = (P[i + 1] - P[i]).normalized(); return P[i] + d * min(s_, seg[i]), d
def city_state(t, up=0.0, down=0.0, up_o=0.0, down_b=None, pulses=0.0, xray=0.0, screen="feed", prog=0.0, radio=0.0):
    """up/down: blue radio waves phone->tower / tower->phone (0..1 strength); up_o: orange (upload) waves phone->tower;
    pulses: light pulses down the tower cable and along the duct; xray: the phone's insides show (0..1)."""
    ph = HAND["phone_at"]; ant = CI["ant_face"]; dist = (ant - ph).length
    def caps(inst, mat, src, dst, k_, speed=0.8):
        P, Rr, Ss = [], [], []
        if k_ > 0:
            d = (dst - src).normalized(); rot = V((0, 0, 1)).rotation_difference(d).to_euler()
            for i in range(8):
                u = (t * speed + i / 8) % 1.0; r = 0.05 + u * dist
                P.append(src); Rr.append(tuple(rot)); Ss.append((r,) * 3)
        inst.set(P, Rr, Ss)
        return P
    nb = caps(CI["waves"], CI["wave_m"], ph, ant, max(up, 0)) ; nd = []
    if down > 0:   # tower -> phone (same instancer, the other half of its points)
        d = (ph - ant).normalized(); rot = V((0, 0, 1)).rotation_difference(d).to_euler(); P, Rr, Ss = [], [], []
        if up > 0:
            for i in range(8): u = (t * 0.8 + i / 8) % 1.0; P.append(ph); Rr.append(tuple(V((0, 0, 1)).rotation_difference((ant - ph).normalized()).to_euler())); Ss.append((0.05 + u * dist,) * 3)
        for i in range(8): u = (t * 0.8 + i / 8 + 0.06) % 1.0; P.append(ant); Rr.append(tuple(rot)); Ss.append((0.05 + u * dist,) * 3)
        CI["waves"].set(P, Rr, Ss)
    mat_val(CI["wave_m"], 3.0 * max(up, down)); caps(CI["waves_o"], CI["wave_mo"], ph, ant, up_o, 1.1); mat_val(CI["wave_mo"], 3.5 * up_o)
    # light pulses: down the tower cable, then along the duct both ways
    P, Rr = [], []
    if pulses > 0:
        cp = CI["cable_pts"]
        for i in range(40):
            u = (t * 0.35 + i / 40) % 1.0; p, d = polyline_at(cp, u); P.append(p); Rr.append(tuple(V((0, 0, 1)).rotation_difference(d).to_euler()))
        for i in range(120):
            x = ((t * 30.0 + i * 2.5) % 300.0) - 150.0; P.append(V((x, 26.5, -0.76))); Rr.append(tuple(V((0, 0, 1)).rotation_difference(V((1, 0, 0))).to_euler()))
    CI["pulses"].set(P, Rr, [(1, 1, 1)] * len(P))
    mat_val(CI["duct_m"], 1.0 - 0.8 * pulses)
    # the phone: screen image, x-ray
    sm_ = PH["screen_m"]; sm_.node_tree.nodes[sm_["tex"]].image = PH["imgs"][screen]
    for m in PH["ghosts"]: mat_val(m, 1 - 0.88 * xray)
    mat_val(sm_, 1 - 0.85 * xray)
    for o in PH["inner"]: o.hide_render = xray <= 0.02
    PH["radio_m"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 6.0 * radio
    pb = PH["prog"]; pb.hide_render = screen != "send"; w = 0.0627 * clamp(prog)
    pb.location = (-0.0627 / 2 + w / 2, 0.147 * (0.5 - 1025 / 1480), 0.0078 * 0.43 + 0.0002); pb.scale = (max(w, 1e-5), 0.0019, 0.00005)

def look_up(p, g, fov, up):
    """Like look(), but with the frame's 'up' along `up` (e.g. the phone's top edge)."""
    look(p, g, fov); co = W_["cam"]; d = (V(g) - V(p)).normalized(); u = V(up) - d * V(up).dot(d); u.normalize(); x = d.cross(u)
    co.rotation_euler = Matrix((x, u, -d)).transposed().to_euler()
def arrow(t, a, b, text, t0, t1, color="#ffd34d"):
    if t0 <= t < t1: ov("arrow", a=list(a), b=list(b), text=text, t0=t0, t1=t1, color=color)
def flow(t, pts, t0, t1):
    if t0 <= t < t1: ov("flow", pts=[list(p) for p in pts], t0=t0, t1=t1)
def head(t, text, t0, t1, y=230, px=64, color="#ffffff"):
    if t0 <= t < t1: ov("headline", text=text, t0=t0, t1=t1, y=y, px=px, color=color)
def PL(x, y, z):
    """A point in the phone's own frame (x across, y along to its top, z out of the screen), metres."""
    n, f, s_ = HAND["frame"]; return HAND["phone_at"] + s_ * x + f * y + n * z
def phone_cam(t, t0, t1, d0=0.30, d1=0.30, fov=34, dy=0.0, dx=0.0):
    """The camera over the phone, looking down at its screen (top of the phone up in the frame)."""
    u = ease(t, t0, t1); d = lerp(d0, d1, u); n, f, s_ = HAND["frame"]
    p = PL(dx, -0.18 * d + dy, d); g = PL(dx, 0.004 + dy, 0); look_up(p, g, fov, f)
def blend_cam(a, b, u):
    u = sm(clamp(u)); return a[0].lerp(b[0], u), a[1].lerp(b[1], u), lerp(a[2], b[2], u)
OVS = (V((0.55, 9.6, 7.85)), V((0.85, 19.6, 8.2)), 52)   # over his right shoulder: phone, window

def hair_mat():
    m = bpy.data.materials.new("hair"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.22, 0.13, 0.07, 1); b.inputs["Roughness"].default_value = 0.35; b.inputs["Coat Weight"].default_value = 0.4
    b.inputs["Subsurface Weight"].default_value = 0.3; b.inputs["Subsurface Radius"].default_value = (0.8, 0.4, 0.2); b.inputs["Subsurface Scale"].default_value = 2.0
    # cuticle: overlapping scales across the hair (it runs along the object's local z), ~7 um apart, with ragged edges
    tc = N.new("ShaderNodeTexCoord"); wv = N.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "Z"; wv.wave_profile = "SAW"
    wv.inputs["Scale"].default_value = 4.5e-5; wv.inputs["Distortion"].default_value = 7.0; wv.inputs["Detail"].default_value = 3; wv.inputs["Detail Scale"].default_value = 1.5
    L.new(tc.outputs["Object"], wv.inputs["Vector"])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1 / 900.0; nz.inputs["Detail"].default_value = 5; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    mx = N.new("ShaderNodeMath"); mx.operation = "MULTIPLY_ADD"; mx.inputs[1].default_value = 0.15; L.new(nz.outputs["Fac"], mx.inputs[0]); L.new(wv.outputs["Fac"], mx.inputs[2])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 1.0; bp.inputs["Distance"].default_value = 2600.0; L.new(mx.outputs[0], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].color = (0.14, 0.08, 0.04, 1); cr.color_ramp.elements[1].color = (0.3, 0.18, 0.09, 1)
    # each scale is lighter at its free edge and darker where the next one covers it, so the cuticle reads in colour too
    cm = N.new("ShaderNodeMath"); cm.operation = "MULTIPLY_ADD"; cm.inputs[1].default_value = 0.45; L.new(wv.outputs["Fac"], cm.inputs[0]); L.new(nz.outputs["Fac"], cm.inputs[2])
    cs = N.new("ShaderNodeMath"); cs.operation = "SUBTRACT"; cs.inputs[1].default_value = 0.2; L.new(cm.outputs[0], cs.inputs[0])
    L.new(cs.outputs[0], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"])
    return m

# ---------------------------------------------------------------- camera + overlay helpers (chip film)
def make_camera():
    cd = bpy.data.cameras.new("cam"); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL" if LAND else "HORIZONTAL"   # fov = across the short side; cd.clip_start = 0.01; cd.clip_end = 60000
    co = bpy.data.objects.new("cam", cd); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co; W_["cam"] = co
def look(p, g, fov=50):
    co = W_["cam"]; co.location = V(p); d = (V(g) - V(p)); dist = d.length; d.normalize()
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); co.data.angle = math.radians(fov)
    co.data.clip_start = max(2e-6, min(0.05, dist * 0.02)) if dist < 50 else dist * 0.002
    co.data.clip_end = max(600000.0, dist * 300.0)
def ease(t, a, b): return sm(span(t, a, b))
def path(t, keys):
    """Camera along keys [(t, pos, target, fov)]: Hermite through the points (no overshoot)."""
    return herm(keys, t, 1), herm(keys, t, 2), herm(keys, t, 3)
def herm(keys, t, idx):
    T = [k[0] for k in keys]
    if t <= T[0]: return V(keys[0][idx]) if idx < 3 else keys[0][idx]
    if t >= T[-1]: return V(keys[-1][idx]) if idx < 3 else keys[-1][idx]
    i = max(j for j in range(len(T) - 1) if T[j] <= t); t0, t1 = T[i], T[i + 1]; h = t1 - t0; u = (t - t0) / h
    P = lambda j: V(keys[max(0, min(len(keys) - 1, j))][idx]) if idx < 3 else V((keys[max(0, min(len(keys) - 1, j))][idx], 0, 0))
    TT = lambda j: T[max(0, min(len(T) - 1, j))]
    def tan(j):
        a_, b_, c_ = P(j - 1), P(j), P(j + 1); m = (c_ - a_) / max(1e-6, TT(j + 1) - TT(j - 1)) * h
        for ax_ in range(3):
            if (b_[ax_] - a_[ax_]) * (c_[ax_] - b_[ax_]) <= 0: m[ax_] = 0.0
        return m
    m0, m1 = tan(i), tan(i + 1)
    if i == 0: m0 = m0 * 0
    if i + 1 == len(T) - 1: m1 = m1 * 0
    h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    r = P(i) * h00 + m0 * h10 + P(i + 1) * h01 + m1 * h11
    return r if idx < 3 else r.x
def logpath(t, t0, t1, p0, p1, g, fov0, fov1=None):
    """A push in (or out) whose distance to the target changes by a constant factor per second: the zoom feels even
    from metres down to micrometres."""
    u = sm(span(t, t0, t1)); d0, d1 = (V(p0) - V(g)), (V(p1) - V(g))
    L = math.exp(lerp(math.log(d0.length), math.log(d1.length), u)); d = d0.normalized().slerp(d1.normalized(), u) if d0.normalized().dot(d1.normalized()) < 0.9999 else d0.normalized()
    return V(g) + d * L, V(g), lerp(fov0, fov1 if fov1 is not None else fov0, u)
OV = []
def ov(kind, **kw): OV.append(dict(k=kind, **kw))
def fill(t, tc, rgb, w=0.35):
    """A flash of colour peaking at tc (the cut between two scales happens under it)."""
    a = clamp(1 - abs(t - tc) / w)
    if a > 0: ov("fill", rgb=list(rgb), alpha=sm(a), t0=tc - 9, t1=tc + 9)
def lab(t, p, text, t0, t1, color="#ffffff"):
    if t0 <= t < t1: ov("label", p=list(p), text=text, t0=t0, t1=t1, color=color)
def big(t, text, t0, t1, y=300, px=92, color="#ffffff", sub=None, x=540):
    if t0 <= t < t1: ov("counter", text=text, t0=t0, t1=t1, y=y, px=px, color=color, sub=sub, x=x)
def mono(xs, ys, x):
    """Monotone cubic through (xs, ys) (Fritsch-Carlson): a smooth curve with no overshoot and no stops at the keys."""
    n = len(xs)
    if x <= xs[0]: return ys[0]
    if x >= xs[-1]: return ys[-1]
    dl = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [dl[0]] + [0.0 if dl[i - 1] * dl[i] <= 0 else 2 / (1 / dl[i - 1] + 1 / dl[i]) for i in range(1, n - 1)] + [dl[-1]]
    m[0] = 0.0; m[-1] = 0.0
    i = max(j for j in range(n - 1) if xs[j] <= x); h = xs[i + 1] - xs[i]; u = (x - xs[i]) / h
    h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
def zoom_cam(t, h15, T, E):
    """The count + wires zoom: distance (log, monotone), target and view direction, all continuous with the germ shot."""
    N_ = NANO; g0 = N_ + V((1100, 1200, 300)); d0v = (N_ + V((900, -2600, 3000))) - g0
    tw = T["wires"]
    xs = [h15, h15 + 1.2, T["count"] + 2.2, tw - 0.6, tw + 1.6, tw + 3.0, tw + 4.0, tw + 5.4, tw + 6.4, tw + 7.0]
    ls = [math.log10(d0v.length), 5.3, 7.75, 7.35, 6.1, 4.6, 3.6, 2.35, 1.55, 1.0]
    ld = mono(xs, ls, t); d = 10 ** ld
    die_c = NA["die_c"]; da = NA["dive_at"]
    out = t < T["count"] + 2.2   # pulling out: from the germ target to the die centre; diving: from the die centre to the atoms
    # the target slides toward the die centre only as far as keeps the patch in frame (a third of the distance)
    a_ = g0 if out else da; off = die_c - a_; g = a_ + off * min(1.0, 0.33 * d * (1.0 if out else sm(clamp((ld - 4.3) / 1.2))) / off.length)
    D0 = V((0.0, -0.3, 1.0)).normalized(); Df = V((-0.15, -0.6, 0.79)).normalized()
    if out: dirv = d0v.normalized().slerp(D0, sm(clamp((ld - math.log10(d0v.length)) / (7.0 - math.log10(d0v.length)))))
    else: dirv = D0.slerp(Df, sm(clamp((5.0 - ld) / (5.0 - 1.0))))
    return d, g, 40.0, dirv
def zoom_scale(t, d, fv):
    """A scale bar that always shows a round real length (1, 2 or 5 x 10^n) for the current zoom."""
    vis = 2 * d * math.tan(math.radians(fv) / 2)   # nm across the frame's short side (1080 base px)
    want = vis * 200 / 1080; e = math.floor(math.log10(want)); nice = min((1, 2, 5, 10), key=lambda k: abs(math.log10(k * 10 ** e / want))) * 10 ** e
    px = nice / vis * 1080
    for unit, f in (("mm", 1e6), ("µm", 1e3), ("nm", 1.0)):
        if nice >= f: txt = f"{nice / f:g} {unit}"; break
    else: txt = f"{nice:g} nm"
    ov("scale", px=px, text=txt, t0=t - 1, t1=t + 1, color="#ffffff", x=120, y=BH - 220)

# ================================================================ AI-CHIP FILM: the new sets (appended to the shared kit above by build_ai.py)
# Units: metres unless a station says otherwise. Each set is a collection far from the others.

def img_mat(name, im, emit_s=0.0, rough=0.5):
    """A material showing a PIL image (UV), optionally glowing (screens, posters, paper)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tx = N.new("ShaderNodeTexImage"); tx.image = pil_img(name, im); tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"])
    L.new(tx.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough
    if emit_s: L.new(tx.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit_s
    m["tex"] = tx.name; return m
def img_plane(name, im, w, h, cl, emit_s=0.0, rough=0.5):
    o = rrect_plane(name, w, h, min(w, h) * 0.02, img_mat(name, im, emit_s, rough), cl); return o
def val_emit(name, rgb, s=0.0, clear=False):
    """Emission whose strength is a Value node ('val'), set per frame with mat_val. clear: see-through (a glow, not a body)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*rgb, 1); v = N.new("ShaderNodeValue"); v.outputs[0].default_value = s; m["val"] = v.name
    L.new(v.outputs[0], em.inputs["Strength"]); m["em"] = em.name
    if clear:
        tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); L.new(tr.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    else: L.new(em.outputs[0], N["Material Output"].inputs["Surface"])
    return m
def set_rgb(m, rgb): m.node_tree.nodes[m["em"]].inputs["Color"].default_value = (*rgb, 1)
def lamp_mat(name, rgb_off=(0.05, 0.05, 0.06), rgb_on=(1.0, 0.75, 0.35)):
    """A lamp lens: dark glassy when off, glowing when on ('val' 0..1 mixes and drives the strength)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb_off, 1); b.inputs["Roughness"].default_value = 0.15; b.inputs["Emission Color"].default_value = (*rgb_on, 1)
    v = N.new("ShaderNodeValue"); m["val"] = v.name; mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 12.0
    L.new(v.outputs[0], mu.inputs[0]); L.new(mu.outputs[0], b.inputs["Emission Strength"]); return m
def curve_tube(name, pts, r, mat, cl, res=12):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = res
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts): bp.co = V(p); bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); cl.objects.link(o); cu.materials.append(mat); return o


# ================================================================================================ EUV FILM: new sets
# Units per station are given in its header. Every station sits at the world origin; show_only() renders one at a time.

def cu_mat(name, rgb=(0.93, 0.52, 0.32), glow_rgb=(0.35, 0.75, 1.0)):
    """Copper (polished metal) that can carry a 'one': a blue glow whose strength is 'val' and which runs along the wire
    only up to 'prog' (0..1 of the wire's length, generated y; from the far end 1 -> 0 when 'rev')."""
    m = flat(name, rgb, rough=0.22, metal=1.0); N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sep.inputs["Vector"])
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 0.0; m["val"] = v.name
    p = N.new("ShaderNodeValue"); p.outputs[0].default_value = 1.0; m["prog"] = p.name
    one = N.new("ShaderNodeMath"); one.operation = "SUBTRACT"; one.inputs[0].default_value = 1.0; L.new(p.outputs[0], one.inputs[1])
    gt = N.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; L.new(sep.outputs["Y"], gt.inputs[0]); L.new(one.outputs[0], gt.inputs[1])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(gt.outputs[0], mu.inputs[0]); L.new(v.outputs[0], mu.inputs[1])
    b.inputs["Emission Color"].default_value = (*glow_rgb, 1); L.new(mu.outputs[0], b.inputs["Emission Strength"])
    return m
def ghost(name, rgb, a=0.5, rough=0.25, sss=0.0):
    """See-through jelly (photoresist): a share `a` of the light stops at the surface (coloured), the rest passes."""
    m = flat(name, rgb, rough=rough); N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    if sss: b.inputs["Subsurface Weight"].default_value = sss
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); v = N.new("ShaderNodeValue"); v.outputs[0].default_value = a; m["val"] = v.name
    L.new(v.outputs[0], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    m["bsdf"] = b.name; return m
def set_col(m, rgb):
    N = m.node_tree.nodes; b = N[m["bsdf"]] if "bsdf" in m else N["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1)
def liquid(name, rgb, ior=1.33, rough=0.03):
    m = glass(name, rgb, rough, ior); return m
def sine_pts(L_, lam, amp, n=None, axis="x"):
    n = n or max(24, int(L_ / lam * 16))
    out = []
    for k in range(n + 1):
        s = L_ * k / n; w = amp * math.sin(2 * math.pi * s / lam)
        out.append((s, 0, w) if axis == "x" else (0, 0, s))
    return out
def tube_mesh(name, pts, r, mat, cl, seg=8):
    """A thin tube along a polyline (no curve object: a plain mesh, so it can be instanced and scaled)."""
    pts = [V(p) for p in pts]; vs, fs = [], []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized(); b_ = d.cross(a)
        for k in range(seg):
            th = 2 * math.pi * k / seg; vs.append(p + (a * math.cos(th) + b_ * math.sin(th)) * r)
    for i in range(len(pts) - 1):
        for k in range(seg): fs.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    fs.append(tuple(range(seg))[::-1]); fs.append(tuple((len(pts) - 1) * seg + k for k in range(seg)))
    return mesh_obj(name, vs, fs, mat, smooth=True, coll=cl)
def wave_obj(name, L_, lam, amp, r, mat, cl):
    return tube_mesh(name, sine_pts(L_, lam, amp), r, mat, cl, 10)
def softbox(name, c, s, st, cl, tgt=None):
    o = box(name, c, s, emit(name + "_m", (1, 0.99, 0.97), st), cl); o.visible_camera = False; o.visible_shadow = False
    return o
def wafer_top_mat(name="wafer_top"):
    """A patterned wafer as the eye sees it: a grid of 26 x 33 mm chips (scribe lines between) with a rainbow sheen."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 0.0268, 1 / 0.0338, 1); L.new(tc.outputs["Object"], mp.inputs["Vector"])
    br = N.new("ShaderNodeTexBrick"); br.offset = 0.0; br.inputs["Scale"].default_value = 1.0; br.inputs["Mortar Size"].default_value = 0.025; br.inputs["Brick Width"].default_value = 1.0; br.inputs["Row Height"].default_value = 1.0
    br.inputs["Color1"].default_value = (0.32, 0.34, 0.42, 1); br.inputs["Color2"].default_value = (0.28, 0.3, 0.4, 1); br.inputs["Mortar"].default_value = (0.6, 0.6, 0.62, 1)
    L.new(mp.outputs["Vector"], br.inputs["Vector"])
    mp2 = N.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (600, 600, 1); L.new(tc.outputs["Object"], mp2.inputs["Vector"])
    br2 = N.new("ShaderNodeTexBrick"); br2.inputs["Scale"].default_value = 1.0; br2.inputs["Mortar Size"].default_value = 0.08
    br2.inputs["Color1"].default_value = (1, 1, 1, 1); br2.inputs["Color2"].default_value = (0.85, 0.88, 0.95, 1); br2.inputs["Mortar"].default_value = (0.7, 0.7, 0.75, 1); L.new(mp2.outputs["Vector"], br2.inputs["Vector"])
    mu = N.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; mu.inputs["Factor"].default_value = 1.0; L.new(br.outputs["Color"], mu.inputs["A"]); L.new(br2.outputs["Color"], mu.inputs["B"])
    L.new(mu.outputs["Result"], b.inputs["Base Color"]); b.inputs["Metallic"].default_value = 0.9; b.inputs["Roughness"].default_value = 0.1
    if "Thin Film Thickness" in b.inputs:
        nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 18; L.new(tc.outputs["Object"], nz.inputs["Vector"])
        mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = 300; mr.inputs["To Max"].default_value = 600; L.new(nz.outputs["Fac"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Thin Film Thickness"])
        b.inputs["Thin Film IOR"].default_value = 1.5
    return m
def resist_film_mat(name="resist_film"):
    """Liquid photoresist on a spinning wafer: amber, glossy, thin-film colours whose thickness ('val', nm) is set per frame."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.95, 0.55, 0.12, 1); b.inputs["Roughness"].default_value = 0.04; b.inputs["Transmission Weight"].default_value = 0.85; b.inputs["IOR"].default_value = 1.5
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 900.0; m["val"] = v.name
    if "Thin Film Thickness" in b.inputs:
        tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs["Vector"])
        ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc.outputs["Object"], ln.inputs[0])
        mr = N.new("ShaderNodeMath"); mr.operation = "MULTIPLY_ADD"; mr.inputs[1].default_value = -900.0; L.new(ln.outputs["Value"], mr.inputs[0]); L.new(v.outputs[0], mr.inputs[2])
        L.new(mr.outputs[0], b.inputs["Thin Film Thickness"]); b.inputs["Thin Film IOR"].default_value = 1.6
    return m

# ================================================================ STATION xs: the cross-section (1 unit = 1 nm)
# A block of chip, cut open on two faces (front y=0 and left x=20): silicon with transistors at the bottom, the first
# copper level (M1, lines along x), then the level being made (A: lines along y, 20 nm wide every 40 nm), then level B
# (lines along x, with vias down to A). Front face shows A's trenches across; left face (through A's first line) shows
# B's trenches and the vias.

class InstX(Inst):
    """Inst + extra per-point vectors (read in shaders with an Attribute node, type Instancer)."""
    def __init__(self, name, src, n, cl, extra=("tile", "fx")):
        super().__init__(name, src, n, cl); self.extra = extra
        for nm in extra: self.me.attributes.new(nm, "FLOAT_VECTOR", "POINT")
        # the Instance-on-Points node passes point attributes on to the instances
    def set(self, pos, rot=None, scl=None, **ex):
        super().set(pos, rot, scl); n = self.n
        for nm in self.extra:
            L_ = ex.get(nm) or [(0, 0, 0)] * len(pos); f = [c for v in L_ for c in v] + [0.0] * (3 * (n - len(L_)))
            self.me.attributes[nm].data.foreach_set("vector", f)
        self.me.update()
def inst_attr(N, nm):
    a = N.new("ShaderNodeAttribute"); a.attribute_type = "INSTANCER"; a.attribute_name = nm; s = N.new("ShaderNodeSeparateXYZ")
    N.id_data.links.new(a.outputs["Vector"], s.inputs[0]); return a, s
def nmath(N, op, a, b=None, v=None):
    m = N.new("ShaderNodeMath"); m.operation = op; L = N.id_data.links
    for k, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): m.inputs[k].default_value = x
        else: L.new(x, m.inputs[k])
    return m.outputs[0]

# ---------------------------------------------------------------- STATION D: the deck (the card wall, the funnel, the ranking, the taste map)

# ================================================================ MAPS FILM: real downtown San Francisco (metres, x east, y north)
from PIL import Image as _PI, ImageDraw as _PD
import gzip as _gz
CJ = json.load(_gz.open(os.path.join(ROOT, "city.json.gz"), "rt"))
DEM = CJ["dem"]
def ELEV(x, y):
    st, n, H = DEM["step"], DEM["n"], DEM["h"]; fx = (x - DEM["x0"]) / st; fy = (y - DEM["x0"]) / st
    i = min(max(int(fx), 0), n - 2); j = min(max(int(fy), 0), n - 2); ax = clamp(fx - i); ay = clamp(fy - j)
    return (H[j][i] * (1 - ax) + H[j][i + 1] * ax) * (1 - ay) + (H[j + 1][i] * (1 - ax) + H[j + 1][i + 1] * ax) * ay
def GZ(x, y): return max(0.0, ELEV(x, y))
if __name__ == "__main__":   # (this film only) no road deck stands more than 13 m above the land: OSM layers gave a few interchanges 60 m arches
    for _r in CJ["r"]:
        if len(_r["zs"]) and max(z - GZ(*q) for z, q in zip(_r["zs"], _r["p"])) > 13 and min(ELEV(*q) for q in _r["p"]) > 1.0: _r["zs"] = [min(z, GZ(*q) + 13) for z, q in zip(_r["zs"], _r["p"])]
SFH = {}   # handles: materials' value nodes, traffic mesh, cars
def sock(N, x):
    return x
def NM(N, op, a, b=None, c=None):
    """Math node: a, b, c are sockets or numbers."""
    m = N.new("ShaderNodeMath"); m.operation = op; L = N.id_data.links
    for k, x in enumerate((a, b, c)):
        if x is None: continue
        if isinstance(x, (int, float)): m.inputs[k].default_value = x
        else: L.new(x, m.inputs[k])
    return m.outputs[0]
def SEP(N, v):
    s = N.new("ShaderNodeSeparateXYZ"); N.id_data.links.new(v, s.inputs[0]); return s.outputs[0], s.outputs[1], s.outputs[2]
def COMB(N, x, y, z):
    c = N.new("ShaderNodeCombineXYZ"); L = N.id_data.links
    for k, v in enumerate((x, y, z)):
        if isinstance(v, (int, float)): c.inputs[k].default_value = v
        else: L.new(v, c.inputs[k])
    return c.outputs[0]
def MIXC(N, f, a, b):
    m = N.new("ShaderNodeMix"); m.data_type = "RGBA"; L = N.id_data.links
    for sk, v in (("Factor", f), ("A", a), ("B", b)):
        if isinstance(v, (int, float)): m.inputs[sk].default_value = v
        elif isinstance(v, tuple): m.inputs[sk].default_value = (*v, 1) if len(v) == 3 else v
        else: L.new(v, m.inputs[sk])
    return m.outputs["Result"]
def ATTR(N, nm, typ="GEOMETRY"):
    a = N.new("ShaderNodeAttribute"); a.attribute_type = typ; a.attribute_name = nm; return a
def VAL(N, m, key, v):
    n = N.new("ShaderNodeValue"); n.outputs[0].default_value = v; m[key] = n.name; return n.outputs[0]
def setv(m, key, v): m.node_tree.nodes[m[key]].outputs[0].default_value = v
def fog_out(m, sh_out, k=1.0):
    """Aerial haze: mix the surface toward the haze colour with camera distance (density set per shot)."""
    N = m.node_tree.nodes; L = m.node_tree.links; cd = N.new("ShaderNodeCameraData")
    den = N.new("ShaderNodeValue"); den.outputs[0].default_value = 1 / 2600.0; m["fogd"] = den.name; SFH.setdefault("fogm", []).append(m)
    e = NM(N, "MULTIPLY", cd.outputs["View Distance"], den.outputs[0]); e = NM(N, "MULTIPLY", e, -1.0 * k); e = NM(N, "EXPONENT", e)
    f = NM(N, "SUBTRACT", 1.0, e)
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.42, 0.5, 0.62, 1); SFH.setdefault("fogc", []).append(em)
    mx = N.new("ShaderNodeMixShader"); L.new(f, mx.inputs[0]); L.new(sh_out, mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
def facade_mat():
    """Real-scale facades from position: floors 3.6 m, window bays 1.8 m (glass towers 1.5 m, nearly all glass), roofs flat
    gravel. Per building (face attributes): bid (random), gl (glass tower), tint. Lit windows at dusk: a share set per shot."""
    m = bpy.data.materials.new("sf_facade"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    geo = N.new("ShaderNodeNewGeometry"); x, y, z = SEP(N, geo.outputs["Position"]); nx, ny, nz = SEP(N, geo.outputs["True Normal"])
    ax, ay, az = NM(N, "ABSOLUTE", nx), NM(N, "ABSOLUTE", ny), NM(N, "ABSOLUTE", nz)
    roof = NM(N, "GREATER_THAN", az, 0.55)
    bid = ATTR(N, "bid").outputs["Fac"]; gl = ATTR(N, "gl").outputs["Fac"]; tint = ATTR(N, "tint").outputs["Color"]
    u = NM(N, "ADD", NM(N, "MULTIPLY", x, ay), NM(N, "MULTIPLY", y, ax))
    cw = NM(N, "MULTIPLY_ADD", gl, -0.3, 1.8)
    fu = NM(N, "DIVIDE", u, cw); fz = NM(N, "DIVIDE", z, 3.6)
    a = NM(N, "FRACT", fu); bz = NM(N, "FRACT", fz)
    th = NM(N, "MULTIPLY_ADD", gl, -0.1, 0.14); tz = NM(N, "MULTIPLY_ADD", gl, -0.2, 0.3)
    wx = NM(N, "MULTIPLY", NM(N, "GREATER_THAN", a, th), NM(N, "LESS_THAN", a, NM(N, "SUBTRACT", 1.0, th)))
    wz = NM(N, "MULTIPLY", NM(N, "GREATER_THAN", bz, tz), NM(N, "LESS_THAN", bz, 0.93))
    win = NM(N, "MULTIPLY", NM(N, "MULTIPLY", wx, wz), NM(N, "SUBTRACT", 1.0, roof))
    win = NM(N, "MULTIPLY", win, NM(N, "GREATER_THAN", z, 3.0))
    cell = COMB(N, NM(N, "FLOOR", fu), NM(N, "FLOOR", fz), NM(N, "MULTIPLY", bid, 977.0))
    wn = N.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "3D"; L.new(cell, wn.inputs["Vector"]); r = wn.outputs["Value"]
    night = VAL(N, m, "night", 0.0)
    share = NM(N, "MULTIPLY", night, NM(N, "MULTIPLY_ADD", NM(N, "FRACT", NM(N, "MULTIPLY", bid, 7.31)), 0.55, 0.3))
    lit = NM(N, "MULTIPLY", NM(N, "LESS_THAN", r, share), win)
    # wall: concrete / stone, tinted per building; glass towers: blue-grey mullions
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 5.0,) * 3; L.new(tc.outputs["Object"], mp.inputs["Vector"])
    tx = N.new("ShaderNodeTexImage"); tx.image = _img(A("tex", "concrete_wall_008", "diff.jpg")); tx.projection = "BOX"; tx.projection_blend = 0.3; L.new(mp.outputs[0], tx.inputs["Vector"])
    wall = N.new("ShaderNodeMix"); wall.data_type = "RGBA"; wall.blend_type = "MULTIPLY"; wall.inputs["Factor"].default_value = 1.0
    L.new(tx.outputs["Color"], wall.inputs["A"]); L.new(tint, wall.inputs["B"])
    wallc = MIXC(N, gl, wall.outputs["Result"], (0.16, 0.19, 0.22))
    glass = MIXC(N, r, (0.018, 0.024, 0.032), (0.05, 0.065, 0.08))
    roofc = MIXC(N, r, (0.19, 0.19, 0.2), (0.26, 0.25, 0.24))
    base = MIXC(N, win, wallc, glass); base = MIXC(N, roof, base, roofc)
    L.new(base, b.inputs["Base Color"])
    rough = NM(N, "MULTIPLY_ADD", win, -0.78, 0.85); L.new(rough, b.inputs["Roughness"])
    L.new(NM(N, "MULTIPLY_ADD", win, 0.4, 0.5), b.inputs["Specular IOR Level"])
    warm = MIXC(N, NM(N, "GREATER_THAN", NM(N, "FRACT", NM(N, "MULTIPLY", r, 13.7)), 0.78), (1.0, 0.7, 0.4), (0.75, 0.86, 1.0))
    L.new(warm, b.inputs["Emission Color"]); est = VAL(N, m, "est", 3.0)
    L.new(NM(N, "MULTIPLY", NM(N, "MULTIPLY", lit, est), NM(N, "MULTIPLY_ADD", r, 0.8, 0.6)), b.inputs["Emission Strength"])
    fog_out(m, b.outputs[0]); return m
DETAIL = __name__ == "__main__"   # the flamingo film imports this city as it was rendered there; this film gets the detailed one
def facade_mat2():
    """Facades from each wall's own frame: metres along the wall and above its street. Masonry (single windows with frames and
    sills, curtains, shopfronts) and glass towers (thin mullions, whole office bays lit). Far away the pattern melts into its average."""
    m = bpy.data.materials.new("sf_facade2"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    geo = N.new("ShaderNodeNewGeometry"); x, y, z0 = SEP(N, geo.outputs["Position"]); nx, ny, nz = SEP(N, geo.outputs["True Normal"])
    roof = NM(N, "GREATER_THAN", NM(N, "ABSOLUTE", nz), 0.55); wallk = NM(N, "SUBTRACT", 1.0, roof)
    bid = ATTR(N, "bid").outputs["Fac"]; gl = ATTR(N, "gl").outputs["Fac"]; tint = ATTR(N, "tint").outputs["Color"]; bz = ATTR(N, "bz").outputs["Fac"]
    rb = lambda k: NM(N, "FRACT", NM(N, "MULTIPLY", bid, k))   # more random numbers per building
    lerpn = lambda f, a, c: NM(N, "ADD", NM(N, "MULTIPLY", NM(N, "SUBTRACT", 1.0, f), a), NM(N, "MULTIPLY", f, c))
    u = NM(N, "SUBTRACT", NM(N, "MULTIPLY", y, nx), NM(N, "MULTIPLY", x, ny)); z = NM(N, "SUBTRACT", z0, bz)
    cw = lerpn(gl, NM(N, "MULTIPLY_ADD", rb(17.3), 1.1, 2.1), 1.55); fh = lerpn(gl, NM(N, "MULTIPLY_ADD", rb(29.1), 0.5, 3.1), 3.9)
    fu = NM(N, "DIVIDE", u, cw); fz = NM(N, "DIVIDE", NM(N, "SUBTRACT", z, 0.6), fh); a = NM(N, "FRACT", fu); c = NM(N, "FRACT", fz)
    inside = lambda v, lo, hi: NM(N, "MULTIPLY", NM(N, "GREATER_THAN", v, lo), NM(N, "LESS_THAN", v, hi))
    mx_ = lerpn(gl, 0.24, 0.035); lo = lerpn(gl, 0.27, 0.05); hi = lerpn(gl, 0.84, 0.965)
    pane = NM(N, "MULTIPLY", inside(a, mx_, NM(N, "SUBTRACT", 1.0, mx_)), inside(c, lo, hi))
    fr = NM(N, "MULTIPLY", inside(a, NM(N, "SUBTRACT", mx_, 0.035), NM(N, "SUBTRACT", 1.035, mx_)), inside(c, NM(N, "SUBTRACT", lo, 0.05), NM(N, "ADD", hi, 0.03)))
    sash = NM(N, "MULTIPLY", NM(N, "LESS_THAN", NM(N, "ABSOLUTE", NM(N, "SUBTRACT", c, 0.56)), 0.012), NM(N, "SUBTRACT", 1.0, gl))
    pane = NM(N, "MULTIPLY", pane, NM(N, "SUBTRACT", 1.0, sash))
    # shopfronts along the street on about half of the buildings
    shop = NM(N, "MULTIPLY", NM(N, "LESS_THAN", z, 3.7), NM(N, "GREATER_THAN", rb(41.7), 0.45)); sa = NM(N, "FRACT", NM(N, "DIVIDE", u, 3.4)); sp = NM(N, "MULTIPLY", inside(sa, 0.05, 0.95), inside(z, 0.5, 3.0))
    pane = lerpn(shop, NM(N, "MULTIPLY", pane, NM(N, "GREATER_THAN", z, 3.3)), sp); fr = lerpn(shop, NM(N, "MULTIPLY", fr, NM(N, "GREATER_THAN", z, 3.3)), 0.0)
    pane = NM(N, "MULTIPLY", pane, wallk); fr = NM(N, "MULTIPLY", fr, wallk)
    # which windows are lit: single rooms in houses, runs of 5 bays on an office floor
    run = lerpn(gl, fu, NM(N, "DIVIDE", fu, 5.0)); cell = COMB(N, NM(N, "FLOOR", run), NM(N, "FLOOR", fz), NM(N, "MULTIPLY", bid, 977.0))
    wn = N.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "3D"; L.new(cell, wn.inputs["Vector"]); r = wn.outputs["Value"]; r2, r3, _ = SEP(N, wn.outputs["Color"])
    night = VAL(N, m, "night", 0.0); share = NM(N, "MULTIPLY", night, NM(N, "MULTIPLY", NM(N, "MULTIPLY_ADD", rb(7.31), 0.5, 0.12), lerpn(gl, 1.0, 0.62))); lit = NM(N, "LESS_THAN", r, share)
    lit = NM(N, "MAXIMUM", lit, NM(N, "MULTIPLY", shop, NM(N, "MULTIPLY", night, 1.3)))
    cur = NM(N, "GREATER_THAN", NM(N, "MULTIPLY_ADD", r2, 1.2, -0.1), a)   # a curtain drawn across part of it
    room = NM(N, "MULTIPLY", NM(N, "MULTIPLY_ADD", c, 0.7, 0.4), lerpn(NM(N, "MULTIPLY", cur, NM(N, "SUBTRACT", 1.0, gl)), 1.0, 0.45)); room = NM(N, "MULTIPLY", room, NM(N, "MULTIPLY_ADD", r3, 1.2, 0.25))
    # distance: from 700 m to 2.2 km the windows melt into their average glow (no sparkle)
    cd = N.new("ShaderNodeCameraData"); far = N.new("ShaderNodeMapRange"); far.interpolation_type = "SMOOTHSTEP"; far.inputs["From Min"].default_value = 700.0; far.inputs["From Max"].default_value = 2200.0; L.new(cd.outputs["View Distance"], far.inputs["Value"]); fk = far.outputs[0]
    glow = lerpn(fk, NM(N, "MULTIPLY", NM(N, "MULTIPLY", lit, pane), room), NM(N, "MULTIPLY", NM(N, "MULTIPLY", share, wallk), lerpn(gl, 0.26, 0.6))); panef = lerpn(fk, pane, NM(N, "MULTIPLY", wallk, lerpn(gl, 0.3, 0.85))); frf = NM(N, "MULTIPLY", fr, NM(N, "SUBTRACT", 1.0, fk))
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 5.0,) * 3; L.new(tc.outputs["Object"], mp.inputs["Vector"])
    def tex(*q): t_ = N.new("ShaderNodeTexImage"); t_.image = _img(A("tex", *q)); t_.projection = "BOX"; t_.projection_blend = 0.3; L.new(mp.outputs[0], t_.inputs["Vector"]); return t_.outputs["Color"]
    def mul(p_, q_):
        w = N.new("ShaderNodeMix"); w.data_type = "RGBA"; w.blend_type = "MULTIPLY"; w.inputs["Factor"].default_value = 1.0
        for k_, v_ in (("A", p_), ("B", q_)):
            if isinstance(v_, tuple): w.inputs[k_].default_value = (*v_, 1)
            else: L.new(v_, w.inputs[k_])
        return w.outputs["Result"]
    con = tex("concrete_wall_008", "diff.jpg"); wall = MIXC(N, NM(N, "GREATER_THAN", rb(53.9), 0.72), mul(con, tint), mul(tex("red_brick_03", "diff.jpg"), (1.0, 0.9, 0.85)))
    band = NM(N, "MULTIPLY", NM(N, "LESS_THAN", c, 0.06), NM(N, "SUBTRACT", 1.0, fk)); wall = MIXC(N, NM(N, "MULTIPLY", band, 0.35), wall, (0.12, 0.11, 0.1))
    wallc = MIXC(N, gl, wall, MIXC(N, rb(3.7), (0.10, 0.12, 0.14), (0.32, 0.33, 0.34)))
    glass = MIXC(N, gl, (0.02, 0.026, 0.034), MIXC(N, rb(11.3), (0.03, 0.06, 0.085), (0.05, 0.075, 0.075)))
    roofc = mul(tex("concrete_floor_worn_001", "diff.jpg"), MIXC(N, rb(5.1), (0.30, 0.30, 0.31), (0.85, 0.83, 0.8)))
    base = MIXC(N, frf, wallc, MIXC(N, rb(23.0), (0.75, 0.74, 0.7), (0.07, 0.07, 0.075))); base = MIXC(N, panef, base, glass); base = MIXC(N, roof, base, roofc); L.new(base, b.inputs["Base Color"])
    L.new(NM(N, "MULTIPLY_ADD", panef, -0.76, 0.84), b.inputs["Roughness"]); L.new(NM(N, "MULTIPLY_ADD", panef, 0.5, 0.45), b.inputs["Specular IOR Level"]); L.new(NM(N, "MULTIPLY", NM(N, "MULTIPLY", panef, gl), 0.35), b.inputs["Metallic"])
    warm = MIXC(N, NM(N, "FRACT", NM(N, "MULTIPLY", r, 13.7)), (1.0, 0.52, 0.2), (1.0, 0.78, 0.5)); cool = MIXC(N, NM(N, "FRACT", NM(N, "MULTIPLY", r, 31.7)), (1.0, 0.74, 0.46), (0.95, 0.93, 0.86))
    L.new(MIXC(N, NM(N, "MULTIPLY", gl, 0.8), warm, cool), b.inputs["Emission Color"]); est = VAL(N, m, "est", 3.0); L.new(NM(N, "MULTIPLY", glow, est), b.inputs["Emission Strength"])
    fog_out(m, b.outputs[0]); return m
def roof_kit(cl, SPOTS):
    """What stands on real flat roofs: air-conditioning units (casing, two fans with guards, feet, a duct) and stair housings."""
    g = random.Random(5); met = flat("ac_m", (0.55, 0.56, 0.57), 0.45, 0.6); dk = flat("ac_d", (0.03, 0.03, 0.035), 0.6); P = [box("ac", V((0, 0, 0.75)), (2.6, 1.5, 1.2), met, cl, 0.04)]
    for sx in (-0.62, 0.62):
        P += [cyl("ac_f", (sx, 0, 1.35), (sx, 0, 1.47), 0.5, met, cl, 24, cap=False), cyl("ac_h", (sx, 0, 1.352), (sx, 0, 1.36), 0.48, dk, cl, 24)]
        for a_ in range(4): q = box("ac_b", V((sx, 0, 1.42)), (0.9, 0.09, 0.015), met, cl); q.rotation_euler.z = a_ * math.pi / 4
        P += [o for o in cl.objects if o.name.startswith("ac_b") and o not in P]
    P += [box("ac_l", V((sx, sy, 0.08)), (0.12, 0.12, 0.16), dk, cl) for sx in (-1.1, 1.1) for sy in (-0.6, 0.6)] + [box("ac_du", V((1.9, 0, 0.55)), (1.3, 0.7, 0.55), met, cl, 0.03)] + [box("ac_v", V((-0.2 + k * 0.0, -0.76, 0.35 + k * 0.13)), (2.2, 0.02, 0.05), dk, cl) for k in range(6)]
    ho = [box("st", V((0, 0, 1.35)), (3.2, 4.4, 2.7), flat("st_m", (0.5, 0.49, 0.47), 0.8), cl, 0.03), box("st_r", V((0, 0, 2.76)), (3.5, 4.7, 0.12), met, cl), box("st_d", V((0, -2.21, 1.05)), (0.95, 0.04, 2.05), dk, cl)]
    def join(Q, nm):
        bpy.context.view_layer.update(); bpy.ops.object.select_all(action="DESELECT")
        for o in Q: o.select_set(True)
        bpy.context.view_layer.objects.active = Q[0]; bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = nm; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
    ac, st = join(P, "ac_src"), join(ho, "st_src")
    for src, nm, sel in ((ac, "acs", 0), (st, "stairs", 1)):
        Q = [q for q in SPOTS if q[4] == sel]; I = Inst(nm, src, len(Q), cl); I.set([q[:3] for q in Q], [(0, 0, q[3]) for q in Q], [(q[5],) * 3 for q in Q])
def lamp_posts(cl):
    """Street lamps, every 40 m on alternate sides of the bigger streets."""
    P, Ro = [], []; ms = flat("lp_m", (0.12, 0.13, 0.14), 0.4, 0.8); hd = emit("lp_h", (1.0, 0.62, 0.28), 9.0)
    pole = [cyl("lp", (0, 0, 0), (0, 0, 8.2), 0.09, ms, cl, 10, r1=0.06), cyl("lp", (0, 0, 8.1), (0, -1.9, 8.6), 0.05, ms, cl, 8), box("lp", V((0, -2.1, 8.58)), (0.28, 0.7, 0.09), ms, cl), box("lpe", V((0, -2.1, 8.525)), (0.22, 0.6, 0.03), hd, cl)]
    bpy.context.view_layer.update(); bpy.ops.object.select_all(action="DESELECT")
    for o in pole: o.select_set(True)
    bpy.context.view_layer.objects.active = pole[0]; bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); src = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for r in CJ["r"]:
        if r["c"] not in ("primary", "secondary", "tertiary", "trunk", "motorway") or math.hypot(r["p"][0][0], r["p"][0][1] + 600) > 3200: continue
        L_ = 0.0; nxt = 10.0; k = 0; w = road_width(r) / 2 + 0.6
        for (a, b, za, zb) in zip(r["p"], r["p"][1:], r["zs"], r["zs"][1:]):
            sg = math.hypot(b[0] - a[0], b[1] - a[1])
            while nxt <= L_ + sg and sg > 0:
                q = (nxt - L_) / sg; dx, dy = (b[0] - a[0]) / sg, (b[1] - a[1]) / sg; sd = 1 if k % 2 else -1; an = math.atan2(dy, dx)
                P.append((lerp(a[0], b[0], q) - dy * w * sd, lerp(a[1], b[1], q) + dx * w * sd, lerp(za, zb, q))); Ro.append((0, 0, an if sd > 0 else an + math.pi)); nxt += 40.0 if r["c"] != "motorway" else 55.0; k += 1
            L_ += sg
    I = Inst("lamps", src, len(P), cl); I.set(P, Ro); print("lamps", len(P))
def in_poly(p, r):
    c = False; j = len(r) - 1
    for i in range(len(r)):
        if (r[i][1] > p[1]) != (r[j][1] > p[1]) and p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]: c = not c
        j = i
    return c
def ground_mat():
    m = pbr("sf_ground", "concrete_floor_worn_001", 3.0, tint=(0.62, 0.62, 0.6)); fog_out(m, m.node_tree.nodes["Principled BSDF"].outputs[0]); return m
def road_mat():
    """Asphalt with painted lines from the ribbon's UV (u = metres along, v = 0..1 across) and its lane count."""
    m = pbr("sf_road", "asphalt_02", 4.0, tint=(0.42, 0.42, 0.44)); N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    uv = N.new("ShaderNodeUVMap"); uu, vv, _ = SEP(N, uv.outputs["UV"]); ln = ATTR(N, "lanes").outputs["Fac"]; ow = ATTR(N, "ow").outputs["Fac"]
    lv = NM(N, "MULTIPLY", vv, ln); fr = NM(N, "FRACT", lv)
    near = NM(N, "LESS_THAN", NM(N, "ABSOLUTE", NM(N, "SUBTRACT", fr, NM(N, "ROUND", fr))), NM(N, "DIVIDE", 0.07, NM(N, "MAXIMUM", ln, 1.0)))
    inner = NM(N, "MULTIPLY", NM(N, "GREATER_THAN", vv, 0.03), NM(N, "LESS_THAN", vv, 0.97))
    dash = NM(N, "LESS_THAN", NM(N, "FRACT", NM(N, "DIVIDE", uu, 9.0)), 0.36)
    centre = NM(N, "MULTIPLY", NM(N, "LESS_THAN", NM(N, "ABSOLUTE", NM(N, "SUBTRACT", vv, 0.5)), NM(N, "DIVIDE", 0.07, NM(N, "MAXIMUM", ln, 1.0))), NM(N, "SUBTRACT", 1.0, ow))
    lane = NM(N, "MULTIPLY", NM(N, "MULTIPLY", near, inner), dash)
    edge = NM(N, "LESS_THAN", NM(N, "ABSOLUTE", NM(N, "SUBTRACT", vv, 0.5)), 0.47); edge = NM(N, "SUBTRACT", 1.0, edge)
    paint = NM(N, "MINIMUM", NM(N, "ADD", NM(N, "ADD", lane, edge), centre), 1.0)
    col_in = b.inputs["Base Color"].links[0].from_socket
    painted = MIXC(N, centre, (0.75, 0.75, 0.72), (0.8, 0.62, 0.15))
    L.new(MIXC(N, NM(N, "MULTIPLY", paint, 0.85), col_in, painted), b.inputs["Base Color"])
    if DETAIL:
        du = NM(N, "MULTIPLY", NM(N, "ABSOLUTE", NM(N, "SUBTRACT", NM(N, "FRACT", NM(N, "DIVIDE", NM(N, "SUBTRACT", uu, 30.0), 40.0)), 0.5)), 40.0); pool = NM(N, "EXPONENT", NM(N, "MULTIPLY", NM(N, "MULTIPLY", du, du), -0.012)); lk = VAL(N, m, "lamp", 0.0)
        em_ = MIXC(N, 0.5, painted, col_in); L.new(MIXC(N, 0.75, em_, (1.0, 0.6, 0.3)), b.inputs["Emission Color"]); L.new(NM(N, "MULTIPLY", pool, lk), b.inputs["Emission Strength"])
    fog_out(m, b.outputs[0]); return m
def traffic_mat():
    """The traffic layer: a glowing strip on each road, coloured by speed (face attribute spd: 1 free .. 0 stopped):
    green, orange, red, dark red; hi > 0 paints a supersegment colour instead; on = shown. k fades the whole layer."""
    m = bpy.data.materials.new("sf_traffic"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"])
    spd = ATTR(N, "spd").outputs["Fac"]; hi = ATTR(N, "hi").outputs["Fac"]; on = ATTR(N, "on").outputs["Fac"]
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"; E = cr.color_ramp.elements
    E[0].position = 0.0; E[0].color = (0.30, 0.0, 0.004, 1); E[1].position = 0.2; E[1].color = (1.0, 0.02, 0.015, 1)
    e = E.new(0.42); e.color = (1.0, 0.30, 0.0, 1); e = E.new(0.66); e.color = (0.0, 0.62, 0.10, 1)
    L.new(spd, cr.inputs["Fac"])
    hc = N.new("ShaderNodeCombineColor"); hc.mode = "HSV"; L.new(hi, hc.inputs[0]); hc.inputs[1].default_value = 0.85; hc.inputs[2].default_value = 1.0
    col = MIXC(N, NM(N, "GREATER_THAN", hi, 0.001), cr.outputs["Color"], hc.outputs[0])
    k = VAL(N, m, "k", 0.0); st = VAL(N, m, "st", 4.0)
    em = N.new("ShaderNodeEmission"); L.new(col, em.inputs["Color"]); L.new(NM(N, "MULTIPLY", NM(N, "MULTIPLY", k, st), on), em.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(NM(N, "MULTIPLY", k, on), mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); return m
def ribbon(pts, zs, w):
    """Left/right edge points of a road of width w along pts (mitred), with z per point."""
    out = []; n = len(pts)
    for i in range(n):
        p = V((*pts[i], 0)); a = V((*pts[max(i - 1, 0)], 0)); c = V((*pts[min(i + 1, n - 1)], 0))
        d1 = (p - a); d2 = (c - p)
        d1 = d1.normalized() if d1.length > 1e-6 else d2.normalized(); d2 = d2.normalized() if d2.length > 1e-6 else d1
        t = (d1 + d2); t = t.normalized() if t.length > 1e-6 else d1
        nrm = V((-t.y, t.x, 0)); k = 1.0 / max(0.35, nrm.dot(V((-d1.y, d1.x, 0))))
        out.append((p + nrm * (w / 2 * k) + V((0, 0, zs[i])), p - nrm * (w / 2 * k) + V((0, 0, zs[i]))))
    return out
def road_width(r): return r["lanes"] * 3.4 + (0.6 if r["ow"] else 1.2)
def build_sf():
    cl = coll("sf"); g = random.Random(11)
    # ---- buildings (OSM footprints, real heights; unknown heights from the block's typical 3-6 storeys)
    V_, F_, bid, gls, tint = [], [], [], [], []; BZ = []; SPOTS = []
    TONES = [(0.9, 0.88, 0.84), (0.82, 0.78, 0.72), (0.7, 0.7, 0.7), (0.92, 0.9, 0.86), (0.78, 0.7, 0.62), (0.62, 0.64, 0.68), (0.86, 0.82, 0.74)]
    g2 = random.Random(21); TA = (-25.0, 1013.0)   # the Transamerica Pyramid's footprint: the real model goes there instead
    BL = CJ["b"]
    if DETAIL:   # OSM relations list some buildings twice: two walls in one place render black, so keep the taller of each pair
        best = {}; g3 = random.Random(8)
        for i, b in enumerate(BL):
            r = b["r"]; k = (round(sum(p[0] for p in r) / len(r)), round(sum(p[1] for p in r) / len(r)), len(r)); o = best.get(k)
            if o is None: best[k] = [i]
            else:
                for q, j in enumerate(o):
                    a = BL[j]
                    if (a["mh"] or 0) < (b["h"] or 12) and (b["mh"] or 0) < (a["h"] or 12):
                        if (b["h"] or 0) > (a["h"] or 0): o[q] = i
                        break
                else: o.append(i)
        BL = [BL[i] for i in sorted(i for o in best.values() for i in o)]; print("buildings", len(CJ["b"]), "->", len(BL))
    for b in BL:
        r = b["r"]; cx = sum(p[0] for p in r) / len(r); cy = sum(p[1] for p in r) / len(r)
        if DETAIL: sh = 1 - g3.uniform(0.0002, 0.0016); r = [(cx + (p[0] - cx) * sh, cy + (p[1] - cy) * sh) for p in r]   # parts of one building share walls: keep them a few cm apart
        if abs(cx - TA[0]) < 40 and abs(cy - TA[1]) < 32 and (b["h"] or 0) > 40: continue
        h = b["h"] if b["h"] else g.choice((8, 10, 12, 14, 16, 20)); mh = b["mh"] or 0.0
        if h - mh < 1.0: continue
        bz = b.get("z", 0.0); h += bz + (g3.uniform(0, 0.09) if DETAIL else 0.0); mh = mh + bz if mh > 0 else bz - 1.5
        # clockwise rings make inward faces: orient counter-clockwise
        s = sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))
        if s > 0: r = r[::-1]
        k0 = len(V_); n = len(r); bv = g.random(); glass = 1.0 if h > 55 and g.random() < 0.8 else 0.0; tn = g.choice(TONES)
        for (x, y) in r: V_.append((x, y, mh))
        for (x, y) in r: V_.append((x, y, h))
        for i in range(n):
            j = (i + 1) % n; F_.append((k0 + i, k0 + j, k0 + n + j, k0 + n + i)); bid.append(bv); gls.append(glass); tint.append(tn)
        if b["roof"] == "pyramidal":
            V_.append((cx, cy, h + min(12.0, 0.3 * (h - bz)))); ap = len(V_) - 1
            for i in range(n): F_.append((k0 + n + i, k0 + n + (i + 1) % n, ap)); bid.append(bv); gls.append(glass); tint.append(tn)
        elif DETAIL and abs(s) > 120 and h - mh > 5:   # a flat roof 0.9 m below the top of the walls (the parapet), with its machines
            for (x, y) in r: V_.append((x, y, h - 0.9))
            F_.append(tuple(k0 + 2 * n + i for i in range(n))); bid.append(bv); gls.append(glass); tint.append(tn)
            if math.hypot(cx, cy + 700) < 3600:
                e0 = max(range(n), key=lambda i: math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); an = math.atan2(r[e0][1] - r[e0 - 1][1], r[e0][0] - r[e0 - 1][0]); bx = [min(p[0] for p in r), max(p[0] for p in r), min(p[1] for p in r), max(p[1] for p in r)]; nk = min(9, 1 + int(abs(s) / 2 / 170)); got = []
                for q in range(nk * 4):
                    x, y = g2.uniform(bx[0], bx[1]), g2.uniform(bx[2], bx[3]); ok = all(in_poly((x + 3.2 * math.cos(f * math.pi / 2 + an), y + 3.2 * math.sin(f * math.pi / 2 + an)), r) for f in range(4)) and all(math.hypot(x - a_, y - b_) > 5.5 for a_, b_ in got)
                    if ok: got.append((x, y)); SPOTS.append((x, y, h - 0.9, an + (math.pi / 2 if g2.random() < 0.5 else 0), 1 if len(got) == 1 else 0, 1.0 if len(got) == 1 else g2.uniform(0.8, 1.5)))
                    if len(got) >= nk: break
        else:
            F_.append(tuple(k0 + n + i for i in range(n))); bid.append(bv); gls.append(glass); tint.append(tn)
        BZ += [bz] * (len(F_) - len(BZ))
    me = bpy.data.meshes.new("sf_bld"); me.from_pydata(V_, [], F_); me.validate(); me.update()
    for nm, vals in (("bid", bid), ("gl", gls), ("bz", BZ)):
        a = me.attributes.new(nm, "FLOAT", "FACE"); a.data.foreach_set("value", vals[:len(me.polygons)])
    a = me.attributes.new("tint", "FLOAT_COLOR", "FACE"); a.data.foreach_set("color", [c for t in tint[:len(me.polygons)] for c in (*t, 1.0)])
    o = bpy.data.objects.new("sf_bld", me); cl.objects.link(o); fm = facade_mat2() if DETAIL else facade_mat(); me.materials.append(fm); SFH["facade"] = fm
    # ---- the Transamerica Pyramid: the CC0 LiDAR model (3dmr #136), on its footprint
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "models", "transamerica.glb"))
    sel = list(bpy.context.selected_objects); meshes = [o for o in sel if o.type == "MESH"]
    for ob in meshes:   # bake the importer's root transform (scale, y-up) into each mesh, then drop the empties
        mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
    bpy.ops.object.select_all(action="DESELECT")
    for ob in meshes: ob.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for ob in sel:
        if ob.type != "MESH": bpy.data.objects.remove(ob)
    for ob in meshes:
        for c_ in list(ob.users_collection): c_.objects.unlink(ob)
        cl.objects.link(ob); ob.location = (TA[0] + 0.5, TA[1], GZ(*TA) - 0.4)
        if ob.type == "MESH":
            for ms in ob.data.materials:
                if ms is None: continue
                bs = ms.node_tree.nodes.get("Principled BSDF")
                if bs and DETAIL: bs.inputs["Emission Color"].default_value = (1.0, 0.86, 0.68, 1); bs.inputs["Emission Strength"].default_value = 0.05
                if bs and "Verre" in ms.name: bs.inputs["Roughness"].default_value = 0.08
    # ---- ground, roads (ribbons with lane lines), elevated decks, pillars, the traffic layer
    from mathutils.geometry import tessellate_polygon
    def flat_polys(name, rings, z, mat):
        vv, ff = [], []
        for rg in rings:
            if len(rg) < 3: continue
            k0 = len(vv); vv += [(x, y, z + GZ(x, y)) for x, y in rg]
            for tri in tessellate_polygon([[V((x, y, z)) for x, y in rg]]): ff.append(tuple(k0 + i for i in tri))
        me_ = bpy.data.meshes.new(name); me_.from_pydata(vv, [], ff); me_.update(); o_ = bpy.data.objects.new(name, me_); cl.objects.link(o_); me_.materials.append(mat); return o_
    # the ground: the DEM grid (land and bay floor; the water plane at sea level covers what is below it)
    n = DEM["n"]; st = DEM["step"]; x0 = DEM["x0"]; H = DEM["h"]
    gv = [(x0 + i * st, x0 + j * st, H[j][i] if H[j][i] > 0.6 else H[j][i] - 3.0) for j in range(n) for i in range(n)]
    gf = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]
    me_ = bpy.data.meshes.new("sf_land"); me_.from_pydata(gv, [], gf); me_.update()
    for p_ in me_.polygons: p_.use_smooth = True
    o_ = bpy.data.objects.new("sf_land", me_); cl.objects.link(o_); me_.materials.append(ground_mat())
    pm = pbr("sf_park", "coast_sand_01", 3.0, tint=(0.22, 0.34, 0.16)); fog_out(pm, pm.node_tree.nodes["Principled BSDF"].outputs[0])
    flat_polys("sf_parks", CJ["parks"], 0.03, pm)
    flat_polys("sf_piers", CJ["piers"], 1.2, ground_mat())
    # the bay: dark water with fine wind ripples (bump), 1.5 m below the land
    wm = bpy.data.materials.new("sf_water"); wm.use_nodes = True; N = wm.node_tree.nodes; L = wm.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.012, 0.03, 0.04, 1); b.inputs["Roughness"].default_value = 0.06; b.inputs["Specular IOR Level"].default_value = 0.6
    nz_ = N.new("ShaderNodeTexNoise"); nz_.inputs["Scale"].default_value = 0.08; nz_.inputs["Detail"].default_value = 8.0; tc_ = N.new("ShaderNodeTexCoord"); L.new(tc_.outputs["Object"], nz_.inputs["Vector"])
    bp_ = N.new("ShaderNodeBump"); bp_.inputs["Strength"].default_value = 0.25; L.new(nz_.outputs["Fac"], bp_.inputs["Height"]); L.new(bp_.outputs["Normal"], b.inputs["Normal"])
    fog_out(wm, b.outputs[0])
    box("sf_water", V((0, 0, -0.1)), (400000, 400000, 1.0), wm, cl)
    rm = road_mat(); SFH["road"] = rm; tm = traffic_mat(); SFH["traffic"] = tm
    RV, RF, RUV, RL, RO = [], [], [], [], []; TV, TF, TID = [], [], []; DV, DF = [], []; pil = []
    for ri, r in enumerate(CJ["r"]):
        pts = r["p"]; zs = r["zs"]; w = road_width(r); E = ribbon(pts, [z + 0.06 for z in zs], w)
        L_ = [0.0]
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]): L_.append(L_[-1] + math.hypot(x2 - x1, y2 - y1))
        k0 = len(RV)
        for (l_, r_) in E: RV += [tuple(l_), tuple(r_)]
        for i in range(len(E) - 1):
            RF.append((k0 + 2 * i, k0 + 2 * i + 1, k0 + 2 * i + 3, k0 + 2 * i + 2)); RUV.append(((L_[i], 0), (L_[i], 1), (L_[i + 1], 1), (L_[i + 1], 0)))
            RL.append(r["lanes"]); RO.append(1.0 if r["ow"] else 0.0)
        # traffic strip: 55 % of the road, 0.35 m above it
        T = ribbon(pts, [z + 0.4 for z in zs], max(2.0, w * 0.5)); t0 = len(TV)
        for (l_, r_) in T: TV += [tuple(l_), tuple(r_)]
        for i in range(len(T) - 1): TF.append((t0 + 2 * i, t0 + 2 * i + 1, t0 + 2 * i + 3, t0 + 2 * i + 2)); TID.append(ri)
        # elevated: a 1.4 m deep deck under the ribbon, pillars every ~32 m
        if max(z - GZ(x, y) for (x, y), z in zip(pts, zs)) > 2.5:
            D = ribbon(pts, [z - 1.3 for z in zs], w + 0.4); Up = ribbon(pts, [z + 0.02 for z in zs], w + 0.4); d0 = len(DV)
            for (a1, b1), (a2, b2) in zip(Up, D): DV += [tuple(a1), tuple(b1), tuple(a2), tuple(b2)]
            for i in range(len(D) - 1):
                q = d0 + 4 * i; DF += [(q, q + 4, q + 6, q + 2), (q + 1, q + 3, q + 7, q + 5), (q + 2, q + 6, q + 7, q + 3)]
            acc = 0.0
            for i in range(len(pts) - 1):
                seg = L_[i + 1] - L_[i]; acc += seg
                while acc > 32.0:
                    acc -= 32.0; u = 1 - acc / seg; x = lerp(pts[i][0], pts[i + 1][0], u); y = lerp(pts[i][1], pts[i + 1][1], u); z = lerp(zs[i], zs[i + 1], u)
                    if z - GZ(x, y) > 3.0: pil.append((x, y, z - 1.3))
    me = bpy.data.meshes.new("sf_roads"); me.from_pydata(RV, [], RF); me.update(); uvl = me.uv_layers.new(name="UVMap")
    for p, uvs in zip(me.polygons, RUV):
        for li, uv in zip(p.loop_indices, uvs): uvl.data[li].uv = uv
    for nm, vals in (("lanes", RL), ("ow", RO)):
        a = me.attributes.new(nm, "FLOAT", "FACE"); a.data.foreach_set("value", vals)
    o = bpy.data.objects.new("sf_roads", me); cl.objects.link(o); me.materials.append(rm)
    conc = pbr("sf_conc", "concrete_wall_008", 3.0, tint=(0.75, 0.74, 0.72)); fog_out(conc, conc.node_tree.nodes["Principled BSDF"].outputs[0])
    me = bpy.data.meshes.new("sf_decks"); me.from_pydata(DV, [], DF); me.update(); o = bpy.data.objects.new("sf_decks", me); cl.objects.link(o); me.materials.append(conc)
    pv, pf = [], []
    for (x, y, z) in pil:
        k = len(pv); s_ = 0.9
        g0 = GZ(x, y) - 1.0
        for (dx, dy) in ((-s_, -s_), (s_, -s_), (s_, s_), (-s_, s_)): pv += [(x + dx, y + dy, g0), (x + dx, y + dy, z)]
        for i in range(4): j = (i + 1) % 4; pf.append((k + 2 * i, k + 2 * j, k + 2 * j + 1, k + 2 * i + 1))
    me = bpy.data.meshes.new("sf_pillars"); me.from_pydata(pv, [], pf); me.update(); o = bpy.data.objects.new("sf_pillars", me); cl.objects.link(o); me.materials.append(conc)
    me = bpy.data.meshes.new("sf_traffic"); me.from_pydata(TV, [], TF); me.update()
    for nm in ("spd", "hi", "on"): me.attributes.new(nm, "FLOAT", "FACE")
    o = bpy.data.objects.new("sf_traffic", me); cl.objects.link(o); me.materials.append(tm); o.visible_shadow = False
    SFH["tmesh"] = me; SFH["tid"] = TID
    # ---- light: the sun (low, warm at dusk) and the sky (set per shot)
    sl = bpy.data.lights.new("sf_sun", "SUN"); sl.angle = math.radians(1.2); so = bpy.data.objects.new("sf_sun", sl); cl.objects.link(so); SFH["sun"] = so
    build_cars(cl); build_sky()
    if DETAIL: roof_kit(cl, SPOTS); lamp_posts(cl); print('roof spots', len(SPOTS))
def VALW(N, v): q = N.new("ShaderNodeValue"); q.outputs[0].default_value = v; SFH["hazek"] = q; return q.outputs[0]
def build_sky():
    """Physical sky for the camera and the light (Nishita), mixed in over the kit's world by sky_k."""
    w = bpy.context.scene.world; nt = w.node_tree; N = nt.nodes; L = nt.links
    sk = N.new("ShaderNodeTexSky")
    for t_ in ("NISHITA", "MULTIPLE_SCATTERING", "SINGLE_SCATTERING", "HOSEK_WILKIE"):
        try: sk.sky_type = t_; break
        except Exception: pass
    bg = N.new("ShaderNodeBackground"); L.new(sk.outputs["Color"], bg.inputs["Color"])
    out = [n for n in N if n.type == "OUTPUT_WORLD"][0]; prev = out.inputs["Surface"].links[0].from_socket
    mx = N.new("ShaderNodeMixShader"); L.new(prev, mx.inputs[1]); L.new(bg.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs["Surface"])
    if DETAIL:   # the haze over the sea carries on into the lowest sky, so the horizon is soft and not a cut edge (camera only: the light stays)
        geo = N.new("ShaderNodeNewGeometry"); _, _, iz = SEP(N, geo.outputs["Incoming"]); hz = N.new("ShaderNodeBackground"); SFH.setdefault("fogc", []).append(hz); lp = N.new("ShaderNodeLightPath")
        gl = NM(N, "EXPONENT", NM(N, "MULTIPLY", NM(N, "ABSOLUTE", iz), -9.0)); hk = NM(N, "MULTIPLY", NM(N, "MULTIPLY", gl, lp.outputs["Is Camera Ray"]), VALW(N, 0.0)); m2 = N.new("ShaderNodeMixShader")
        L.new(hk, m2.inputs[0]); L.new(mx.outputs[0], m2.inputs[1]); L.new(hz.outputs[0], m2.inputs[2]); L.new(m2.outputs[0], out.inputs["Surface"])
    SFH["sky"] = sk; SFH["skybg"] = bg; SFH["skymix"] = mx
def sky(k=1.0, elev=4.0, azim=250.0, strength=0.35, sun=2.0, sun_rgb=(1.0, 0.72, 0.45), night=0.6, fog=2600.0, fog_rgb=(0.42, 0.5, 0.62), win=3.0):
    """Light per shot: elev/azim of the sun (deg), sky strength, sun lamp strength, share of lit windows, haze distance."""
    SFH["skymix"].inputs[0].default_value = k; sk = SFH["sky"]
    if "hazek" in SFH: SFH["hazek"].outputs[0].default_value = 0.92 * k
    for a_, v_ in (("sun_elevation", math.radians(elev)), ("sun_rotation", math.radians(azim)), ("altitude", 30.0)):
        try: setattr(sk, a_, v_)
        except Exception: pass
    try: sk.sun_disc = False
    except Exception: pass
    SFH["skybg"].inputs["Strength"].default_value = strength
    so = SFH["sun"]; so.data.energy = sun; so.data.color = sun_rgb
    so.rotation_euler = Euler((math.radians(90 - elev), 0, math.radians(azim + 90)))
    setv(SFH["facade"], "night", night); setv(SFH["facade"], "est", win)
    if DETAIL: setv(SFH["road"], "lamp", 0.10 * clamp(night * 1.5 - 0.2))
    for m in SFH.get("fogm", []): setv(m, "fogd", 1.0 / fog)
    for e in SFH.get("fogc", []): e.inputs["Color"].default_value = (*fog_rgb, 1)

# ---------------------------------------------------------------- cars: Khronos CarConcept (CC BY 4.0), instanced along road chains
CARS = {}
def build_cars(cl):
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "kit", "models", "car", "carconcept.glb"))
    obs = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    for o in bpy.context.selected_objects:
        for c_ in list(o.users_collection): c_.objects.unlink(o)
        cl.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.join(); car = bpy.context.view_layer.objects.active
    car.name = "car_src"; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(cl.objects):
        if o.type == "EMPTY": bpy.data.objects.remove(o)
    # the model points its nose along -y: turn it to +x, scale to a real 4.7 m car, wheels on z = 0
    me = car.data; bb = [V(c) for c in car.bound_box]; zmin = min(c.z for c in bb)
    M = Matrix.Rotation(math.radians(90), 4, "Z") @ Matrix.Scale(1.07, 4) @ Matrix.Translation(V((0, 0, -zmin)))
    me.transform(M); me.update()
    # paint from the instance (tile = rgb), brake lights from fx.x, headlights from fx.y
    for ms in me.materials:
        if ms is None: continue
        bs = ms.node_tree.nodes.get("Principled BSDF"); N = ms.node_tree.nodes; L = ms.node_tree.links
        if bs is None: continue
        if ms.name.startswith("Paint") or ms.name.startswith("Panel"):
            a = N.new("ShaderNodeAttribute"); a.attribute_type = "INSTANCER"; a.attribute_name = "tile"; L.new(a.outputs["Color"], bs.inputs["Base Color"])
            bs.inputs["Coat Weight"].default_value = 1.0; bs.inputs["Metallic"].default_value = 0.6; bs.inputs["Roughness"].default_value = 0.3
        elif ms.name in ("Brakelight",):
            a = N.new("ShaderNodeAttribute"); a.attribute_type = "INSTANCER"; a.attribute_name = "fx"; s = N.new("ShaderNodeSeparateXYZ"); L.new(a.outputs["Vector"], s.inputs[0])
            bs.inputs["Emission Color"].default_value = (1.0, 0.02, 0.01, 1); L.new(s.outputs[0], bs.inputs["Emission Strength"])
        elif ms.name in ("Headlight",):
            a = N.new("ShaderNodeAttribute"); a.attribute_type = "INSTANCER"; a.attribute_name = "fx"; s = N.new("ShaderNodeSeparateXYZ"); L.new(a.outputs["Vector"], s.inputs[0])
            bs.inputs["Emission Color"].default_value = (1.0, 0.92, 0.8, 1); L.new(s.outputs[1], bs.inputs["Emission Strength"])
    CARS["src"] = car; CARS["inst"] = InstX("cars", car, 14000 if DETAIL else 9000, cl, extra=("tile", "fx"))
    # chains: polylines (with z) of joined road ways, each with its total length and lane offsets
    CH = []
    for ch in CJ["ch"]:
        P = []; R0 = CJ["r"][ch[0]]
        for k in ch:
            r = CJ["r"][k]
            for i, (p, z) in enumerate(zip(r["p"], r["zs"])):
                if P and i == 0: continue
                P.append(V((p[0], p[1], z + 0.06)))
        L_ = [0.0]
        for a_, b_ in zip(P, P[1:]): L_.append(L_[-1] + (b_ - a_).length)
        if L_[-1] < 25: continue
        CH.append(dict(P=P, L=L_, cls=R0["c"], lanes=R0["lanes"], ow=R0["ow"], ri=ch, name=R0["n"], ref=R0["ref"]))
    CARS["ch"] = CH
    PAL = [(0.8, 0.8, 0.82), (0.05, 0.05, 0.06), (0.35, 0.36, 0.38), (0.6, 0.61, 0.63), (0.02, 0.06, 0.2), (0.45, 0.02, 0.02), (0.9, 0.9, 0.88), (0.1, 0.12, 0.14), (0.25, 0.3, 0.38)]
    CARS["pal"] = PAL
def chain_at(c, s):
    """Point and unit direction at distance s along chain c."""
    L_ = c["L"]; P = c["P"]; s = clamp(s, 0, L_[-1]); import bisect
    i = min(max(bisect.bisect_right(L_, s) - 1, 0), len(P) - 2); seg = L_[i + 1] - L_[i]; u = (s - L_[i]) / seg if seg > 1e-6 else 0
    d = (P[i + 1] - P[i]); d = d.normalized() if d.length > 1e-6 else V((1, 0, 0)); return P[i].lerp(P[i + 1], u), d
SPEED = {"motorway": 29.0, "trunk": 20.0, "primary": 13.0, "secondary": 12.0, "tertiary": 11.0, "residential": 9.0, "unclassified": 9.0}
def cars_state(t, spd_fn=None, dens=1.0, near=None, radius=1e9, lights=1.0, hero=None, freeze=False, skip=()):
    """Place every car for time t. spd_fn(chain) -> 0..1 traffic speed (1 free); jams pack cars closer and slow them.
    near/radius: only chains near the camera's area (saves work); hero: (chain index, s0, colour) one car the camera follows."""
    P, Ro, T, F, VS, ID = [], [], [], [], [], []; pal = CARS["pal"]
    for ci, c in enumerate(CARS["ch"]):
        g = random.Random(ci * 7 + 3)   # each road has its own dice, so a car never changes when the area shown changes
        if near is not None and (c["P"][len(c["P"]) // 2].xy - V(near).xy).length > radius + c["L"][-1] / 2: continue
        if ci in skip: continue
        sp = spd_fn(c) if spd_fn else 0.85; vmax = SPEED.get(c["cls"].replace("_link", ""), 10.0) * (0.8 if c["cls"].endswith("_link") else 1.0)
        v = vmax * lerp(0.08, 1.0, sp); gap = lerp(7.5, 38.0, sp) / dens; Lc = c["L"][-1]
        dirs = [1] if c["ow"] else [1, -1]; lanes = max(1, c["lanes"] // len(dirs))
        for dr in dirs:
            for ln in range(lanes):
                n = int(Lc / gap); off = g.random() * gap
                for k in range(n):
                    s = (off + k * gap + g.uniform(-0.25, 0.25) * gap + (0 if freeze else v * t) * dr) % Lc
                    p, d = chain_at(c, s if dr > 0 else Lc - s); d = d * dr
                    if near is not None and DETAIL and (p.xy - V(near).xy).length > radius: g.randrange(len(pal)); continue
                    side = V((d.y, -d.x, 0)) * ((ln + 0.5) * 3.4 + (0.6 if not c["ow"] else -lanes * 1.7 + 0.0))
                    P.append(tuple(p + side)); Ro.append((0, 0, math.atan2(d.y, d.x)))
                    col = pal[g.randrange(len(pal))]; T.append(col); VS.append(v); ID.append((ci, dr, ln, k))
                    F.append((lights * (2.0 + 6.0 * (1 - sp)), lights * 4.0, 0))
                    if len(P) >= CARS["inst"].n: break
    if hero is not None:
        ci, s0, col = hero; c = ci if isinstance(ci, dict) else CARS["ch"][ci]; p, d = chain_at(c, s0); side = V((d.y, -d.x, 0)) * 1.7
        P.append(tuple(p + side)); Ro.append((0, 0, math.atan2(d.y, d.x))); T.append(col); F.append((lights * 3, lights * 6, 0))
    CARS["last"] = (P, VS); CARS["ids"] = ID
    CARS["inst"].set(P[:CARS["inst"].n], Ro[:CARS["inst"].n], [(1, 1, 1)] * min(len(P), CARS["inst"].n), tile=T[:CARS["inst"].n], fx=F[:CARS["inst"].n])
    return len(P)
def traffic_state(k=1.0, spd_fn=None, hi_fn=None, on_fn=None, st=1.6):
    """The coloured traffic layer: per road speed / highlight / shown."""
    tm = SFH["traffic"]; setv(tm, "k", k); setv(tm, "st", st)
    if k <= 0: return
    me = SFH["tmesh"]; R = CJ["r"]; S, H, O = [], [], []
    cache = {}
    for ri in SFH["tid"]:
        if ri not in cache:
            r = R[ri]; cache[ri] = (spd_fn(ri) if spd_fn else 0.9, hi_fn(ri) if hi_fn else 0.0, on_fn(ri) if on_fn else 1.0)
        a, b, c = cache[ri]; S.append(a); H.append(b); O.append(c)
    me.attributes["spd"].data.foreach_set("value", S); me.attributes["hi"].data.foreach_set("value", H); me.attributes["on"].data.foreach_set("value", O); me.update()

# ---------------------------------------------------------------- traffic: a believable rush-hour picture (seeded, per road)
_TR = {}
def road_hash(ri, salt=0): return random.Random(ri * 7919 + salt).random()
HOT = [((-240, 330), 380, 0.25), ((480, -330), 520, 0.15), ((-650, -480), 400, 0.35), ((180, 900), 300, 0.4)]   # downtown jams (x, y, radius, min speed)
def road_mid(ri):
    if ri not in _TR: p = CJ["r"][ri]["p"]; _TR[ri] = p[len(p) // 2]
    return _TR[ri]
def spd_rush(ri, level=1.0, seed=0):
    """Speed 0..1 of road ri: free on small streets, slower near downtown hot spots, the freeways heavy inbound."""
    r = CJ["r"][ri]; x, y = road_mid(ri); s = 0.75 + 0.25 * road_hash(ri, seed)
    for (cx, cy), R, lo in HOT:
        d = math.hypot(x - cx, y - cy)
        if d < R: s = min(s, lerp(lo, 1.0, (d / R) ** 1.5) + 0.25 * road_hash(ri, seed + 1))
    if r["c"] in ("motorway", "trunk", "motorway_link"): s = min(s, 0.18 + 0.35 * road_hash(ri, seed + 2))
    return clamp(lerp(1.0, s, level))
def spd_zone(ri):
    """The colours of one evening rush: darkest in the middle of downtown, then red, orange, and green at the edges; every road its own."""
    x, y = road_mid(ri); d = math.hypot((x + 90) / 620, (y - 190) / 560); s = clamp(0.06 + 0.62 * d ** 1.15 + 0.42 * (road_hash(ri, 3) - 0.5)); return s if CJ["r"][ri]["c"] not in ("motorway", "trunk", "motorway_link") else clamp(s * 0.7)
def spd_chain(c, level=1.0): return spd_rush(c["ri"][0], level)

def build():
    W_.clear(); reset_core(); make_camera()
    sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 16
    build_sf(); build_city()
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type in ("ARMATURE", "PARTICLE_SYSTEM"): m.show_viewport = False
STN = ["sf", "city", "dc", "web", "dots", "layers", "globe", "rep", "route", "cart", "loops", "signals", "lot"]
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names

# ================================================================ the timeline
ORDER = [l["key"] for l in json.load(open(os.path.join(ROOT, "script.json")))]
PRESENT = {l["key"] for l in LINES}
def KT(k):
    if k in PRESENT: return at(k)
    for k2 in ORDER[ORDER.index(k) + 1:]:
        if k2 in PRESENT: return at(k2)
    return DUR
def KE(k): return end(k) if k in PRESENT else KT(k)
DIGITS = {"twenty": ("22", "20"), "ninety": ("97",), "fifty": ("50",), "six": ("6",), "fifteen": ("15",)}   # captions show figures
def WW(k, word, n=0, frac=None):
    if k not in PRESENT: return KT(k)
    hits = [w for w in WORDS.get(k, []) if w[0].lower().strip(",.?!:;").startswith((word.lower().strip(","), *DIGITS.get(word, ())))]
    if len(hits) > n: return at(k) + hits[n][1]
    return at(k) + (frac if frac is not None else 0.0) * (end(k) - at(k))
def FR(k, u): return KT(k) + u * (KE(k) - KT(k))
TOP = 110 if LAND else 300
def BIG(t, text, t0, t1, px=84, color="#ffffff", sub=None, y=None, x=None):
    big(t, text, t0, t1, y=TOP if y is None else y, px=px if LAND else int(px * 0.9), color=color, sub=sub, x=BW / 2 if x is None else x)
def PD(d): return d if LAND else d * 1.25
GROUPS = []
def group(first):
    def deco(fn): GROUPS.append((first, fn)); return fn
    return deco
def cam(t, keys, fov_scale=True):
    p, g, fv = path(t, keys); look(p, g, PD(fv) if fov_scale else fv)
YEL = (255, 214, 90); CYAN = (140, 220, 255); GREEN = (120, 255, 150); RED = (255, 110, 110)
def cut(t, tc, rgb=CYAN): fill(t, tc, rgb, 0.25)

# ==== SHOTS HERE
# ---------------------------------------------------------------- the road graph (real junctions), routes, supersegments, spreading jams
GR = {}
def build_graph():
    import heapq
    nk = lambda p: (round(p[0], 1), round(p[1], 1)); NB = {}; R = CJ["r"]; LEN = []
    for ri, r in enumerate(R):
        L_ = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(r["p"], r["p"][1:])); LEN.append(L_); a, b = nk(r["p"][0]), nk(r["p"][-1])
        NB.setdefault(a, []).append((b, ri, 1)); NB.setdefault(b, [])
        if not r["ow"]: NB[b].append((a, ri, -1))
    GR.update(nb=NB, len=LEN)
    def reach(G, a):
        S_ = {a}; Q = [a]
        while Q:
            for m, *_ in G.get(Q.pop(), []):
                if m not in S_: S_.add(m); Q.append(m)
        return S_
    BK = {}
    for n, l in NB.items():
        for m, ri, dr in l: BK.setdefault(m, []).append((n, ri))
    hub = max(NB, key=lambda n: len(NB[n]) if math.hypot(*n) < 900 else 0); ok = reach(NB, hub) & reach(BK, hub)   # junctions you can both reach and leave (one-way streets)
    def near(x, y): return min(ok, key=lambda n: math.hypot(n[0] - x, n[1] - y))
    def route(a, b, cost):
        D = {a: 0.0}; prev = {}; Q = [(0.0, a)]
        while Q:
            d, n = heapq.heappop(Q)
            if n == b: break
            if d > D[n]: continue
            for m, ri, dr in NB[n]:
                c = d + cost(ri)
                if c < D.get(m, 1e18): D[m] = c; prev[m] = (n, ri, dr); heapq.heappush(Q, (c, m))
        out = []; n = b
        while n != a: p, ri, dr = prev[n]; out.append((ri, dr)); n = p
        return out[::-1]
    def poly(rt):
        P = []
        for ri, dr in rt:
            r = R[ri]; q = [V((p[0], p[1], z + 0.06)) for p, z in zip(r["p"], r["zs"])][::dr]
            P += q if not P else q[1:]
        L_ = [0.0]
        for a_, b_ in zip(P, P[1:]): L_.append(L_[-1] + (b_ - a_).length)
        return dict(P=P, L=L_, ow=True, lanes=1)
    base = lambda ri: LEN[ri] / (SPEED.get(R[ri]["c"].replace("_link", ""), 9.0) * (0.75 if R[ri]["c"] in ("residential", "unclassified") else 1.0)) + 1.5
    A_, B_ = near(-420, 1480), near(640, -2780)
    r1 = route(A_, B_, base); on1 = {ri for ri, _ in r1}
    mid = {ri for ri, _ in r1[len(r1) // 5: -len(r1) // 6]}
    r2 = route(A_, B_, lambda ri: base(ri) * (5.0 if ri in mid else 1.0))
    GR.update(route=route, near=near, poly=poly)
    GR.update(r1=poly(r1), r2=poly(r2), s1=on1, s2={ri for ri, _ in r2}, ids1=[ri for ri, _ in r1], ids2=[ri for ri, _ in r2])
    # supersegments: chains cut into ~450 m pieces, each with its own hue
    SS = {}; k = 0
    for c in CARS["ch"]:
        acc = 0.0; k += 1
        for ri in c["ri"]:
            if acc > 450: acc = 0.0; k += 1
            SS[ri] = k; acc += LEN[ri]
    GR["ss"] = SS; GR["hue"] = {i: 0.02 + 0.96 * ((i * 0.61803) % 1.0) for i in range(k + 2)}
    # the web around downtown: junctions and links, and how many steps each lies from the first jam (a side street)
    C0 = V((-150, 330, 0)); Rw = 760.0; inb = lambda n: math.hypot(n[0] - C0.x, n[1] - C0.y) < Rw
    N_ = [n for n in NB if inb(n)]; ix = {n: i for i, n in enumerate(N_)}; E_ = []
    for n in N_:
        for m, ri, dr in NB[n]:
            if m in ix and (dr == 1): E_.append((ix[n], ix[m], ri))
    adj = {}
    for a_, b_, ri in E_: adj.setdefault(a_, []).append((b_, ri)); adj.setdefault(b_, []).append((a_, ri))
    keep = {n for n in range(len(N_)) if n in adj}
    side = min((e for e in E_ if R[e[2]]["c"] in ("residential", "unclassified", "tertiary") and LEN[e[2]] > 40), key=lambda e: math.hypot(N_[e[0]][0] - C0.x, N_[e[0]][1] - C0.y))
    D = {side[0]: 0.0, side[1]: 0.35}; Q = [(0.0, side[0]), (0.35, side[1])]
    while Q:
        d, n = heapq.heappop(Q)
        if d > D[n]: continue
        for m, ri in adj.get(n, []):
            c = d + LEN[ri] / 170.0 * (0.55 if R[ri]["c"] in ("primary", "secondary", "trunk") else 1.25)
            if c < D.get(m, 1e9): D[m] = c; heapq.heappush(Q, (c, m))
    GR.update(N=N_, E=E_, keep=keep, D=D, side=side, C0=C0)
def road_step(ri):
    """How many 'steps' after the first jam road ri is reached (web area only, else a big number)."""
    if "rs" not in GR:
        GR["rs"] = {}
        for a_, b_, r in GR["E"]: GR["rs"][r] = min(GR["D"].get(a_, 99), GR["D"].get(b_, 99))
        GR["rs"][GR["side"][2]] = 0.0
    return GR["rs"].get(ri, 99.0)

# ---------------------------------------------------------------- extra sets: phone dots, the web, stacked traffic layers, the Earth, the crash
EX = {}; PLACE = {}
def inst_emit(name, base=6.0):
    """Emission whose colour and strength come from the instance (tile = rgb, fx.x = strength)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"])
    a = N.new("ShaderNodeAttribute"); a.attribute_type = "INSTANCER"; a.attribute_name = "tile"; f = N.new("ShaderNodeAttribute"); f.attribute_type = "INSTANCER"; f.attribute_name = "fx"
    s = N.new("ShaderNodeSeparateXYZ"); L.new(f.outputs["Vector"], s.inputs[0]); em = N.new("ShaderNodeEmission"); L.new(a.outputs["Color"], em.inputs["Color"])
    L.new(NM(N, "MULTIPLY", s.outputs[0], base), em.inputs["Strength"]); L.new(em.outputs[0], N["Material Output"].inputs["Surface"]); return m
def fresh(name):
    c = bpy.data.collections.get(name)
    if c:
        for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
        return c
    return coll(name)
def cone_src(cl):
    """A 71 cm road cone to the US standard: rubber base, orange body, two white reflective collars."""
    m = flat("cone_o", (0.95, 0.16, 0.02), 0.45); w = flat("cone_w", (0.9, 0.9, 0.92), 0.25); r = flat("cone_r", (0.03, 0.03, 0.03), 0.8); P = []
    def lat(name, pr, mt):
        n = 32; vs = [(q * math.cos(2 * math.pi * i / n), q * math.sin(2 * math.pi * i / n), z) for q, z in pr for i in range(n)]
        fs = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(pr) - 1) for i in range(n)]
        return mesh_obj(name, vs, fs, mt, smooth=True, coll=cl)
    rz = lambda z: lerp(0.135, 0.028, (z - 0.04) / 0.67)
    P.append(lat("cone_b", [(rz(0.04), 0.03), (rz(0.05), 0.05), (rz(0.33), 0.33), (rz(0.44), 0.44), (rz(0.5), 0.5), (rz(0.6), 0.6), (rz(0.69), 0.69), (0.02, 0.71), (0.0, 0.71)], m))
    for a_, b_ in ((0.34, 0.44), (0.5, 0.6)): P.append(lat("cone_c", [(rz(a_) + 0.002, a_), (rz(b_) + 0.002, b_)], w))
    P.append(box("cone_f", V((0, 0, 0.018)), (0.37, 0.37, 0.036), r, cl, 0.012))
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.update()
    for o in P: o.select_set(True)
    bpy.context.view_layer.objects.active = P[0]; bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = "cone_src"; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def rt_ribbon(key, rgb=(0.02, 0.22, 1.0)):
    """A route drawn over its streets: a slim ribbon for low cameras, a wide one for high ones."""
    cl = bpy.data.collections["route"]
    m = bpy.data.materials.new("rt_" + key); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"]); uv = N.new("ShaderNodeUVMap"); uu, _, _ = SEP(N, uv.outputs["UV"])
    hd, j0, j1, jk, kk = (VAL(N, m, q, v) for q, v in (("head", 1.0), ("j0", 0.4), ("j1", 0.8), ("jam", 0.0), ("k", 1.0))); red = NM(N, "MULTIPLY", NM(N, "MULTIPLY", NM(N, "GREATER_THAN", uu, j0), NM(N, "LESS_THAN", uu, j1)), jk)
    em = N.new("ShaderNodeEmission"); L.new(MIXC(N, red, rgb, (1.0, 0.015, 0.01)), em.inputs["Color"]); em.inputs["Strength"].default_value = 2.2; tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
    L.new(NM(N, "MULTIPLY", NM(N, "LESS_THAN", uu, hd), kk), mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    P = GR[key]; n = int(P["L"][-1] / 12); Q = [sum((chain_at(P, P["L"][-1] * i / n + d_)[0] for d_ in (-9, 0, 9)), V()) / 3 for i in range(n + 1)]; O = []
    for w, up in ((6.0, 0.9), (24.0, 9.0)):
        rb = ribbon([(q.x, q.y) for q in Q], [q.z + up for q in Q], w); o = mesh_obj(f"rt_{key}_{w:.0f}", [tuple(p) for e in rb for p in e], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], m, coll=cl); u_ = o.data.uv_layers.new(name="UVMap").data; o.visible_shadow = False
        for lp in o.data.loops: u_[lp.index].uv = ((lp.vertex_index // 2) / n, 0)
        O.append(o)
    EX["rt"][key] = (m, O)
def build_extra():
    if not GR: build_graph()
    PLACE.update(market=chain_near(240, -170, ("primary",), 900), i280=chain_near(766, -4309), crash=chain_near(420, -520))
    # phones: a glowing dot over every car, and a soft ring that pulses out of it
    cl = fresh("dots"); s_ = sphere("dot_src", V((0, 0, 0)), 1.0, inst_emit("dot_m"), cl, 12, 8); s_.visible_shadow = False; EX["dots"] = InstX("dots_i", s_, 14000, cl); EX["dots"].o.visible_shadow = False
    n = 40; vs = [(r_ * math.cos(2 * math.pi * i / n), r_ * math.sin(2 * math.pi * i / n), 0) for r_ in (0.86, 1.0) for i in range(n)]
    rg = mesh_obj("ring_src", vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], inst_emit("ring_m"), coll=cl); EX["rings"] = InstX("rings_i", rg, 3000, cl); EX["rings"].o.visible_shadow = False
    # the web
    cl = fresh("web"); s_ = sphere("node_src", V((0, 0, 0)), 1.0, inst_emit("node_m"), cl, 20, 12); EX["nodes"] = InstX("nodes_i", s_, len(GR["N"]) + 400, cl)
    c_ = cyl("link_src", (0, 0, 0), (0, 0, 1), 1.0, inst_emit("link_m"), cl, 8, cap=False); EX["links"] = InstX("links_i", c_, len(GR["E"]), cl)
    for k in ("nodes", "links"): EX[k].o.visible_shadow = False
    # two more copies of the traffic layer: the past and the future, floating over the city
    cl = fresh("layers"); EX["lay"] = []
    for k in range(3):
        me = SFH["tmesh"].copy(); mt = SFH["traffic"].copy(); mt.name = f"lay_m{k}"; me.materials.clear(); me.materials.append(mt); o = bpy.data.objects.new(f"lay{k}", me); cl.objects.link(o); o.visible_shadow = False; EX["lay"].append((o, me, mt))
    # the Earth: city lights at night (Solar System Scope, CC BY 4.0, from NASA data), faint land colours, a thin blue air rim
    cl = fresh("globe"); bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96, radius=1.0); g_ = bpy.context.object; g_.name = "earth"
    for c in list(g_.users_collection): c.objects.unlink(g_)
    cl.objects.link(g_)
    for p in g_.data.polygons: p.use_smooth = True
    m = bpy.data.materials.new("earth_m"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    def tex(f): t_ = N.new("ShaderNodeTexImage"); t_.image = _img(os.path.join(ROOT, "models", "earth", f)); return t_
    nt, dy = tex("night8k.jpg"), tex("day4k.jpg"); L.new(dy.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.6
    gm = N.new("ShaderNodeGamma"); gm.inputs["Gamma"].default_value = 1.5; L.new(nt.outputs["Color"], gm.inputs["Color"]); L.new(gm.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 9.0; g_.data.materials.append(m)
    at_ = sphere("air", V((0, 0, 0)), 1.018, None, cl, 128, 64); am = bpy.data.materials.new("air_m"); am.use_nodes = True; N = am.node_tree.nodes; L = am.node_tree.links; N.remove(N["Principled BSDF"])
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5; f_ = NM(N, "POWER", lw.outputs["Facing"], 3.0); e_ = N.new("ShaderNodeEmission"); e_.inputs["Color"].default_value = (0.2, 0.5, 1.0, 1)
    L.new(NM(N, "MULTIPLY", f_, 0.9), e_.inputs["Strength"]); tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); L.new(tr.outputs[0], ad.inputs[0]); L.new(e_.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    at_.data.materials.clear(); at_.data.materials.append(am); sun_light("earth_sun", (0.8, 0.5, -0.25), 1.3, (0.8, 0.88, 1.0), cl, 1); EX["earth"] = g_
    # the trip: two routes as bright ribbons over the streets (a slim one for low cameras, a wide one for high ones)
    cl = fresh("route"); EX["rt"] = {}
    for key in ("r1", "r2"): rt_ribbon(key)
    # the crash: cones (instanced), two cars placed by hand, hazard lights
    cl = fresh("rep"); EX["cones"] = Inst("cones_i", cone_src(cl), 80, cl); EX["rcars"] = InstX("rcars_i", CARS["src"], 120, cl); CARS["src"].hide_render = True
    EX["haz"] = [point_light("haz", (0, 0, -50), 0.0, (1.0, 0.45, 0.05), cl, 0.1) for _ in range(4)]
    # what the phone shows: our own map picture (no words: those are laid on later)
    if "map" not in PH["imgs"]: PH["imgs"]["map"] = pil_img("scr_map", map_image())
    if any(k in PRESENT for k in ("b_sensors", "b_cart", "b_eco", "b_light")): build_more()
# ================================================================ the long cut's extra chapters (owner 2026-12-23: wide films run over 3 minutes)
CLIPS = globals().get("CLIPS", {})
def fcurves_of(act):
    try: return list(act.fcurves)
    except Exception: pass
    return [f for ly in act.layers for st in ly.strips for cb in st.channelbags for f in cb.fcurves]
def load_clip(nm):
    if nm in CLIPS: return
    before = set(bpy.data.objects); acts0 = set(bpy.data.actions); bpy.ops.import_scene.fbx(filepath=A("anim", nm + ".max.fbx"), automatic_bone_orientation=False); new = set(bpy.data.objects) - before
    act = max([a for a in bpy.data.actions if a not in acts0], key=lambda a: sum(1 for fc in fcurves_of(a) if fc.data_path.startswith("pose.bones"))); rig = [o for o in new if o.type == "ARMATURE"][0]
    CLIPS[nm + "_rest"] = {b.name: (b.matrix_local.to_quaternion(), b.parent.name if b.parent else None) for b in rig.data.bones}
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    act.use_fake_user = True; CLIPS[nm] = fcurves_of(act); fr = [k.co.x for fc in CLIPS[nm] for k in fc.keyframe_points]; CLIPS[nm + "_len"] = (min(fr), max(fr))
def eval_action(arm, act, f):
    """Pose an avatar from a clip at frame f: each bone takes the clip's armature-space orientation (same skeleton, another rest pose)."""
    rest = CLIPS[act + "_rest"]; Q = {}
    for fc in CLIPS[act]:
        dp = fc.data_path
        if not dp.startswith('pose.bones["'): continue
        bn = dp.split('"')[1]; prop = dp.rsplit(".", 1)[-1]
        if prop == "rotation_quaternion": Q.setdefault(bn, [1.0, 0.0, 0.0, 0.0])[fc.array_index] = fc.evaluate(f)
        elif prop == "rotation_euler": Q.setdefault(bn + "#e", [0.0, 0.0, 0.0])[fc.array_index] = fc.evaluate(f)
    from mathutils import Quaternion
    bas = lambda bn: Quaternion(Q[bn]).normalized() if bn in Q else Euler(Q[bn + "#e"]).to_quaternion() if bn + "#e" in Q else Quaternion()
    sp = {}
    def src(bn):
        if bn not in sp: rq, par = rest[bn]; sp[bn] = src(par) @ (rest[par][0].inverted() @ rq) @ bas(bn) if par and par in rest else rq @ bas(bn)
        return sp[bn]
    tp = {}
    for pb in arm.pose.bones:
        bn = pb.name; rt = pb.bone.matrix_local.to_quaternion(); par = pb.parent
        q = src(bn) if bn in rest else (tp[par.name] @ par.bone.matrix_local.to_quaternion().inverted() @ rt) if par else rt
        tp[bn] = q; pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = rt.inverted() @ par.bone.matrix_local.to_quaternion() @ tp[par.name].inverted() @ q if par else rt.inverted() @ q
def glb_mesh(path, name, cl, keep=None, mw=None):
    """A model file as one mesh (its own materials), only the objects whose name passes `keep`, moved by mw."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update(); obs = [o for o in new if o.type == "MESH" and len(o.data.polygons) and (keep is None or keep(o))]
    for o in obs: q = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform((mw or Matrix()) @ q); o.matrix_world = Matrix()
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join() if len(obs) > 1 else None; r = bpy.context.view_layer.objects.active
    for o in [o for o in bpy.data.objects if o not in before and o is not r]: bpy.data.objects.remove(o, do_unlink=True)
    r.name = name; move_to(r, cl); return r
def islands(me):
    """The loose parts of a mesh: a list of (vertex index set, low corner, high corner)."""
    n = len(me.vertices); pa = list(range(n)); key = {}
    def fd(i):
        while pa[i] != i: pa[i] = pa[pa[i]]; i = pa[i]
        return i
    for i, v in enumerate(me.vertices):   # corners split by the texture seams count as one point
        k = tuple(round(c, 5) for c in v.co); j = key.setdefault(k, i)
        if j != i: pa[fd(i)] = fd(j)
    for e in me.edges: a, b = fd(e.vertices[0]), fd(e.vertices[1]); pa[a] = b
    G = {}
    for i in range(n): G.setdefault(fd(i), []).append(i)
    return [(set(g), [min(me.vertices[i].co[k] for i in g) for k in range(3)], [max(me.vertices[i].co[k] for i in g) for k in range(3)]) for g in G.values()]
def cut_part(o, idx, name, cl, pivot=V((0, 0, 0)), gone=False):
    """The vertices idx of o as an object of their own (origin at pivot); gone: also taken out of o."""
    def part(keep):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.index in idx) != keep], context="VERTS"); return bm
    bm = part(True); me = bpy.data.meshes.new(name); [me.materials.append(m) for m in o.data.materials]; bm.to_mesh(me); bm.free(); me.transform(Matrix.Translation(-pivot)); q = bpy.data.objects.new(name, me); cl.objects.link(q); q.location = pivot
    if gone: bm = part(False); bm.to_mesh(o.data); bm.free()
    return q

CART = globals().get("CART", {}); CS = 0.0065   # the cart's scale: 1.5 m long, 1.1 m wide
def build_cart():
    """The handcart ("Old wooden cart" by GreenG, CC BY 4.0): wheels that turn, shafts lifted to the hands, 99 lit phones lying as
    they fell (cart_phones.json, rigid-body physics), pulled by a walking man (Microsoft Rocketbox, MIT)."""
    cl = fresh("cart"); o = glb_mesh(A("cart.glb"), "cart_body", cl, mw=Matrix.Scale(CS, 4)); root = bpy.data.objects.new("cart_root", None); cl.objects.link(root); CART["root"] = root
    I = islands(o.data); c = lambda i, a, b: a <= (i[1][0] + i[2][0]) / 2 / CS <= b; W = {}; Sf = []
    for i in I:
        x, y = [(i[1][k] + i[2][k]) / 2 / CS for k in (0, 1)]; ext = (i[2][1] - i[1][1]) / CS
        if y < -150 and ext > 150: Sf.append(i[0])
        elif (x < -52 or x > 84) and i[2][2] / CS < 84 and (abs(y + 61) < 43 or abs(y - 68.6) < 43) and i[1][2] / CS < 84 and i[2][0] - i[1][0] < 0.14: W.setdefault((x > 0, y > 0), set()).update(i[0])
    keep = {}; P0 = [v.co.copy() for v in o.data.vertices]
    for (sx, sy), idx in W.items():
        ys = [P0[i].y for i in idx]; zs = [P0[i].z for i in idx]; xs = [P0[i].x for i in idx]; pv = V(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2)); keep[(sx, sy)] = cut_part(o, idx, f"cart_w{sx:d}{sy:d}", cl, pv); CART["r"] = (max(zs) - min(zs)) / 2
    CART["shafts"] = []
    for idx in Sf:
        xs = [P0[i].x for i in idx]; b = [P0[i] for i in idx if P0[i].y > -80 * CS]; pv = sum(b, V()) / len(b); q = cut_part(o, idx, "cart_shaft", cl, pv); tip = [P0[i] for i in idx if P0[i].y < -262 * CS]; tip = sum(tip, V()) / len(tip); side = 1 if tip.x > 0.017 * 6 else -1; CART["shafts"].append((q, tip - pv, pv, side))
    gone = set().union(*W.values(), *Sf); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index in gone], context="VERTS"); bm.to_mesh(o.data); bm.free(); CART["wheels"] = list(keep.values()); print("cart: wheels", {k: len(v) for k, v in W.items()}, "shafts", len(Sf), "r", round(CART["r"], 3))
    # lift the shafts so their ends sit in his hands, and open them a little around his hips
    HZ = 0.74
    for q, d, pv, side in CART["shafts"]:
        up_ = math.asin((HZ - pv.z) / math.hypot(d.y, d.z)); a0 = math.atan2(d.z, -d.y); R_ = Matrix.Rotation(math.radians(4.5) * side, 4, "Z") @ Matrix.Rotation(-(up_ - a0), 4, "X"); q.matrix_local = Matrix.Translation(pv) @ R_; CART[("tip", side)] = pv + (R_ @ d.normalized().to_4d().to_3d()) * (d.length - 0.12)
    # ninety-nine phones
    ph = json.load(open(os.path.join(ROOT, "cart_phones.json"))); src = [q for q in bpy.data.collections["city"].objects if q.type == "MESH" and q.name.split(".")[0] in ("ph_frame", "ph_back", "ph_screen", "ph_bump")]; from mathutils import Quaternion
    sm_ = PH["screen_m"].copy(); sm_.name = "cart_screen"; CART["scr"] = sm_
    if "map" not in PH["imgs"]: PH["imgs"]["map"] = pil_img("scr_map", map_image())
    sm_.node_tree.nodes[sm_["tex"]].image = PH["imgs"]["map"]; rt = PH["root"].matrix_world.inverted(); bpy.context.view_layer.update(); obs = []
    for q in src:
        me0 = q.data; lm = q.matrix_local.copy(); ms = [sm_ if q.name.startswith("ph_screen") else m for m in me0.materials]; bm = bmesh.new()
        for p in ph: t_ = me0.copy(); t_.transform(Matrix.Translation(V(p[:3])) @ Quaternion(p[3:]).to_matrix().to_4x4() @ lm); bm.from_mesh(t_); bpy.data.meshes.remove(t_)
        me = bpy.data.meshes.new("cart_" + q.name); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in ms]; n = bpy.data.objects.new("cart_" + q.name, me); cl.objects.link(n); obs.append(n)
    for q in [o, *CART["wheels"], *[s[0] for s in CART["shafts"]], *obs]: q.parent = root
    # the man; how fast the clip walks: the backward speed of the foot that stands
    load_clip("m_walk_neutral_01"); arm, body = avatar("walker", "Male_Adult_06", "m011", "walker", (0, 0, 0), 0); move_to(arm, cl); move_to(body, cl); CART.update(arm=arm, body=body)
    for m in body.modifiers: m.show_viewport = False
    f0, f1 = CLIPS["m_walk_neutral_01_len"]; T_ = []; arm.location = (0, 0, 0); Lb, Rb = "Bip01 L Toe0", "Bip01 R Toe0"
    for f in range(int(f0), int(f1) + 1): eval_action(arm, "m_walk_neutral_01", f); bpy.context.view_layer.update(); T_.append((bone_head(arm, Lb).copy(), bone_head(arm, Rb).copy(), (bone_head(arm, "Bip01 Pelvis").copy())))
    v = []; fw = V((0, -1, 0))
    for a, b in zip(T_, T_[1:]):
        k = 0 if a[0].z < a[1].z else 1; v.append(-((b[k] - b[2]) - (a[k] - a[2])).dot(fw))
    CART["vf"] = sorted(v)[len(v) // 2]; CART["len"] = (f0, f1); print("walk clip", f0, f1, "m per frame", round(CART["vf"], 4), "loop gap", round((T_[0][0] - T_[-1][0]).length, 3))
def reach(arm, side, G, pole):
    """Two-bone reach: the wrist to G, the elbow toward `pole`."""
    B = lambda n: f"Bip01 {side} {n}"; S_, E_, H_ = (bone_head(arm, B(n)).copy() for n in ("UpperArm", "Forearm", "Hand")); l1, l2 = (E_ - S_).length, (H_ - E_).length; d = G - S_; D = min(d.length, (l1 + l2) * 0.997); u = d.normalized()
    a = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = math.sqrt(max(0.0, l1 * l1 - a * a)); p = pole - u * pole.dot(u); p.normalize(); E2 = S_ + u * a + p * h; aim(arm, B("UpperArm"), B("Forearm"), E2 - S_); aim(arm, B("Forearm"), B("Hand"), S_ + u * D - bone_head(arm, B("Forearm")))
def cart_state(c, s, side=0.0, t=0.0):
    """The man and his cart at distance s along road c: wheels, steps and hands all follow the metres walked."""
    p, d = along(c, s, side); q0, q1 = along(c, s - 1.6, side)[0], along(c, s + 1.6, side)[0]; f = (q1 - q0).normalized(); r = f.cross(V((0, 0, 1))).normalized(); u = r.cross(f).normalized()
    M = Matrix((-r, -f, u)).transposed().to_4x4()   # the cart's nose is its local -y
    M.translation = p + V((0, 0, 0.004)); CART["root"].matrix_world = M; CART["at"] = p.copy(); CART["f"] = f
    for w in CART["wheels"]: w.rotation_euler = (s / CART["r"], 0, 0)
    arm = CART["arm"]; f0, f1 = CART["len"]; L_ = f1 - f0; fr = f0 + (s / CART["vf"]) % L_; eval_action(arm, "m_walk_neutral_01", fr); G = {k: M @ CART[("tip", k)] for k in (1, -1)}; mid = (G[1] + G[-1]) / 2
    arm.location = mid + f * 0.10 - V((0, 0, 1)); arm.rotation_euler = Euler((0, 0, math.atan2(f.y, f.x) + math.pi / 2 - math.pi / 2)); bpy.context.view_layer.update()
    lo = min((bone_head(arm, f"Bip01 {k} Toe0") for k in "LR"), key=lambda q: q.z); gz = p.z + (lo - p).dot(f) * f.z; arm.location.z += gz + 0.027 - lo.z; bpy.context.view_layer.update()
    for k in (1, -1):   # local +x of the cart (nose at -y) is on his left
        nm = "L" if k > 0 else "R"; out = -r * k; g = G[k]; reach(arm, nm, g + u * 0.072 + out * 0.012, -f * 0.9 + out * 0.45)
        aim(arm, f"Bip01 {nm} Hand", f"Bip01 {nm} Finger2", -u + f * 0.12 - out * 0.10); n = palm_dir(arm, nm); ax = (bone_head(arm, f"Bip01 {nm} Finger2") - bone_head(arm, f"Bip01 {nm} Hand")).normalized(); w = -out; w = (w - ax * w.dot(ax)).normalized()
        twist(arm, f"Bip01 {nm} Hand", f"Bip01 {nm} Finger2", math.atan2(ax.dot(n.cross(w)), n.dot(w)))
        for i in range(1, 5):
            for j, a_ in (("", 0.9), ("1", 1.15), ("2", 0.7)): curl(arm, f"Bip01 {nm} Finger{i}{j}", a_)
def ghost_cars(L, k=1.0):
    """The cars the map believes in: clear blue shells [(x, y, z, heading, size)]."""
    EX["ghosts"].set([q[:3] for q in L], [(0, 0, q[3]) for q in L], [(q[4],) * 3 for q in L], tile=[q[5] for q in L], fx=[(k, 0, 0)] * len(L))

LOOP = globals().get("LOOP", {})
def build_loops():
    """Road sensors: 1.83 m square wire loops sealed into the asphalt (the US standard size), two in every lane, their feed lines cut to the shoulder."""
    cl = fresh("loops"); a = 0.915; w = 0.035; P = []
    vs, fs = [], []
    def strip(x0, y0, x1, y1): k = len(vs); vs.extend([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)]); fs.append((k, k + 1, k + 2, k + 3))
    for (x0, y0, x1, y1) in ((-a, -a, a, -a + 2 * w), (-a, a - 2 * w, a, a), (-a, -a, -a + 2 * w, a), (a - 2 * w, -a, a, a)): strip(x0, y0, x1, y1)
    m = bpy.data.materials.new("loop_m"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.012, 0.012, 0.013, 1); b.inputs["Roughness"].default_value = 0.35
    at_ = N.new("ShaderNodeAttribute"); at_.attribute_type = "INSTANCER"; at_.attribute_name = "tile"; f = N.new("ShaderNodeAttribute"); f.attribute_type = "INSTANCER"; f.attribute_name = "fx"; s = N.new("ShaderNodeSeparateXYZ"); L.new(f.outputs["Vector"], s.inputs[0]); L.new(at_.outputs["Color"], b.inputs["Emission Color"]); L.new(s.outputs[0], b.inputs["Emission Strength"])
    src = mesh_obj("loop_src", vs, fs, m, coll=cl); EX["loops"] = InstX("loops_i", src, 60, cl); ci, s0 = PLACE["loops"]; c = CARS["ch"][ci]; W = c["lanes"]; LOOP["st"] = []
    for q in range(3):
        for ln in range(W):
            for e in (0.0, 4.9): p, d = along(c, s0 + q * 70 + e, (ln + 0.5 - W / 2) * 3.4, 0.012); LOOP["st"].append((p, d))
    vs, fs = [], []   # the feed lines, from each loop to the right shoulder
    for i, (p, d) in enumerate(LOOP["st"]):
        r = V((d.y, -d.x, 0)); e = d * (0.35 + 0.09 * ((i // 2) % W)); A_ = p + r * a + e; B_ = along(c, chain_s(c, p) + e.length, W * 1.7 + 0.2, 0.012)[0]; k = len(vs); h = d * 0.016; vs += [tuple(A_ - h), tuple(B_ - h), tuple(B_ + h), tuple(A_ + h)]; fs.append((k, k + 1, k + 2, k + 3))
    mesh_obj("loop_feed", vs, fs, flat("loop_tar", (0.012, 0.012, 0.013), 0.35), coll=cl)
def chain_s(c, p):
    best = min(range(len(c["P"]) - 1), key=lambda i: (lambda a, b: ((a + (b - a) * clamp((p - a).dot(b - a) / max(1e-6, (b - a).length_squared))) - p).length)(c["P"][i], c["P"][i + 1])); a, b = c["P"][best], c["P"][best + 1]; return c["L"][best] + (b - a).length * clamp((p - a).dot(b - a) / max(1e-6, (b - a).length_squared))
def loops_state(k=1.0):
    """Every loop glows while a car is over it, and fades just after."""
    P, VS = CARS["last"]; Q, F, Ro = [], [], []; near_ = [(V(p), v) for p, v in zip(P, VS) if (V(p) - LOOP["st"][0][0]).length < 260]; EX["hit"] = []
    for p, d in LOOP["st"]:
        g = 0.0
        for q, v in near_:
            e = q - p; x = e.dot(d); y = abs(e.x * d.y - e.y * d.x)
            if y < 1.6 and abs(e.z) < 3: g = max(g, 1.0 if abs(x) < 3.0 else math.exp(-(x - 3.0) / max(4.0, v * 0.35)) if x > 3 else 0.0)
        Q.append(tuple(p)); Ro.append((0, 0, math.atan2(d.y, d.x))); F.append((k * 22.0 * g, 0, 0)); EX["hit"].append((p, g))
    EX["loops"].set(Q, Ro, None, tile=[(0.15, 0.75, 1.0)] * len(Q), fx=F)

def street_ends():
    if "ends" not in SIG:
        SIG["ends"] = {}
        for i, r in enumerate(CJ["r"]):
            for p in (r["p"][0], r["p"][-1]): SIG["ends"].setdefault((round(p[0], 1), round(p[1], 1)), set()).add(i)
    return SIG["ends"]
def junctions(c):
    """Where other streets meet road c: [(metres along, width of the widest)]."""
    E = street_ends(); R = CJ["r"]; mine = set(c["ri"]); out = []
    for p, s in zip(c["P"], c["L"]):
        O = [i for i in E.get((round(p.x, 1), round(p.y, 1)), ()) if i not in mine and R[i]["n"] != c["name"]]
        if O: out.append((s, max(road_width(R[i]) for i in O)))
    return out
def build_street(name, c, s0, s1, cl, w=3.6, marks=False):
    """What a street has at eye level: raised pavements with a granite kerb and joints, open at every corner; marks: zebra crossings and stop lines."""
    W = road_width(CJ["r"][c["ri"][0]]) / 2; J = junctions(c); slab = pbr(name + "_slab", "concrete_floor_worn_001", 2.2, tint=(1.0, 0.98, 0.95)); fog_out(slab, slab.node_tree.nodes["Principled BSDF"].outputs[0]); kerb = flat(name + "_kerb", (0.42, 0.42, 0.42), 0.7); joint = flat(name + "_joint", (0.10, 0.10, 0.10), 0.9); white = flat(name + "_white", (0.78, 0.78, 0.76), 0.6)
    A_, Af, B_, Bf, C_, Cf, D_, Df = [], [], [], [], [], [], [], []; n = int((s1 - s0) / 2.0); inj = lambda s: any(abs(s - a) < b / 2 + 2.2 for a, b in J)
    def quad(vs, fs, *q): k = len(vs); vs.extend(tuple(p) for p in q); fs.append(tuple(range(k, k + len(q))))
    at_ = lambda s, y, z: along(c, s, y, z)[0]
    for i in range(n):
        a, b = s0 + 2.0 * i, s0 + 2.0 * (i + 1)
        if inj(a) or inj(b): continue
        for sd in (-1, 1):
            y0, y1, y2 = sd * W, sd * (W + 0.16), sd * (W + w); quad(B_, Bf, at_(a, y0, -0.06), at_(b, y0, -0.06), at_(b, y0, 0.15), at_(a, y0, 0.15)); quad(B_, Bf, at_(a, y0, 0.15), at_(b, y0, 0.15), at_(b, y1, 0.15), at_(a, y1, 0.15)); quad(A_, Af, at_(a, y1, 0.152), at_(b, y1, 0.152), at_(b, y2, 0.19), at_(a, y2, 0.19)); quad(C_, Cf, at_(a, y1, 0.156), at_(a + 0.02, y1, 0.156), at_(a + 0.02, y2, 0.194), at_(a, y2, 0.194))
            quad(B_, Bf, at_(a, y2, 0.19), at_(b, y2, 0.19), at_(b, y2, -0.5), at_(a, y2, -0.5))
    if marks:
        for s, jw in J:
            if not s0 < s < s1: continue
            for e in (-1, 1):
                m = s + e * (jw / 2 + 2.4); k = int(2 * W / 1.2)
                for i in range(k): y = -W + 0.45 + i * 1.2; quad(D_, Df, at_(m - 1.5, y, 0.016), at_(m + 1.5, y, 0.016), at_(m + 1.5, y + 0.6, 0.016), at_(m - 1.5, y + 0.6, 0.016))
            m = s - jw / 2 - 5.1; quad(D_, Df, at_(m, -W + 0.3, 0.016), at_(m + 0.45, -W + 0.3, 0.016), at_(m + 0.45, W - 0.3, 0.016), at_(m, W - 0.3, 0.016))
    for q, v, f, m in (("_a", A_, Af, slab), ("_b", B_, Bf, kerb), ("_c", C_, Cf, joint), ("_d", D_, Df, white)):
        if v: o = mesh_obj(name + q, v, f, m, coll=cl)
def cut_land(c, s0, s1, w):
    """On a hillside the 25 m ground grid pokes up through a street: refine it along road c and keep it under the road."""
    import numpy as np
    o = bpy.data.objects["sf_land"]; bm = bmesh.new(); bm.from_mesh(o.data); Q = [along(c, s, 0, 0)[0] for s in np.arange(s0, s1, 3.0)]; A = np.array([(q.x, q.y) for q in Q]); lo, hi = A.min(0) - 60, A.max(0) + 60
    near = lambda x, y: (lambda d: (float(d.min()) ** 0.5, int(d.argmin())))((A[:, 0] - x) ** 2 + (A[:, 1] - y) ** 2)
    for lim, cuts in ((34, 3), (16, 2)):
        F = [f for f in bm.faces if (lambda m: lo[0] < m.x < hi[0] and lo[1] < m.y < hi[1] and near(m.x, m.y)[0] < lim)(f.calc_center_median())]; bmesh.ops.subdivide_edges(bm, edges=list({e for f in F for e in f.edges}), cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        if lo[0] < v.co.x < hi[0] and lo[1] < v.co.y < hi[1]:
            d, i = near(v.co.x, v.co.y)
            if d < w + 3.2: v.co.z = min(v.co.z, Q[i].z - 0.12)
    bm.to_mesh(o.data); bm.free(); o.data.update()
SIG = globals().get("SIG", {})
def build_signals():
    """Kearny Street and its traffic lights: the mast ("Glendale AZ Westgate trafficlight" by daffyxxcoolxx) with detailed 12-inch heads
    ("McCain Leotek 12 Inch Signal Set" by Signalrenders), both CC BY 4.0, and cars that brake, queue and pull away (IDM car-following)."""
    cl = fresh("signals"); MS_ = 0.012; o = glb_mesh(A("mast.glb"), "mast_src", cl); box_ = lambda i, x0, x1, y0, y1, z0, z1: i[1][0] > x0 and i[2][0] < x1 and i[1][1] > y0 and i[2][1] < y1 and i[1][2] > z0 and i[2][2] < z1
    gone = set()
    for i in islands(o.data):
        if any(box_(i, a, b, -80, -4, 380, 492) for a, b in ((15, 80), (345, 412), (636, 702))) or box_(i, 880, 1000, -5, 25, 305, 400) or box_(i, 1095, 1130, -80, 6, 100, 262): gone |= i[0]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index in gone], context="VERTS"); bm.to_mesh(o.data); bm.free(); o.data.transform(Matrix.Scale(MS_, 4) @ Matrix.Translation(V((-1121.7, -17.5, 0)))); galv = flat("mast_m", (0.16, 0.17, 0.18), 0.45, 0.7); o.data.materials.clear(); o.data.materials.append(galv)
    for p in o.data.polygons: p.material_index = 0
    HS = 0.72; hm = Matrix.Scale(HS, 4) @ Matrix.Translation(V((-20.145, -2.13, -0.605))); nm = "Leotek amber oFF"; h = glb_mesh(A("signal.glb"), "head_src", cl, keep=lambda q: q.name.startswith(nm) and any(w in q.name for w in ("Aluminum", "visor", "rim", "wingnut")), mw=hm)
    l_ = glb_mesh(A("signal.glb"), "lens_src", cl, keep=lambda q: q.name.startswith(nm) and "red ON" in q.name, mw=Matrix.Translation(V((0, 0, -0.370 * HS))) @ hm); im = next((n.image for n in l_.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE"), None); print("signal lens image", im and (im.name, tuple(im.size)), "head", tuple(round(v, 2) for v in h.dimensions), "mast", tuple(round(v, 2) for v in o.dimensions))
    m = bpy.data.materials.new("lens_m"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; at_ = N.new("ShaderNodeAttribute"); at_.attribute_type = "INSTANCER"; at_.attribute_name = "tile"; f = N.new("ShaderNodeAttribute"); f.attribute_type = "INSTANCER"; f.attribute_name = "fx"; s = N.new("ShaderNodeSeparateXYZ"); L.new(f.outputs["Vector"], s.inputs[0])
    dk = N.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"; dk.inputs["Factor"].default_value = 1.0; L.new(at_.outputs["Color"], dk.inputs["A"]); dk.inputs["B"].default_value = (0.10, 0.10, 0.10, 1); L.new(dk.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.12; b.inputs["Coat Weight"].default_value = 1.0; L.new(at_.outputs["Color"], b.inputs["Emission Color"])
    if im:
        tx = N.new("ShaderNodeTexImage"); tx.image = im; bw = N.new("ShaderNodeRGBToBW"); L.new(tx.outputs["Color"], bw.inputs[0]); L.new(NM(N, "MULTIPLY", s.outputs[0], NM(N, "MULTIPLY_ADD", bw.outputs[0], 1.6, 0.25)), b.inputs["Emission Strength"])
    else: L.new(s.outputs[0], b.inputs["Emission Strength"])
    l_.data.materials.clear(); l_.data.materials.append(m)
    ci = max((i for i, c in enumerate(CARS["ch"]) if c["name"] == "Kearny Street"), key=lambda i: CARS["ch"][i]["L"][-1]); c = CARS["ch"][ci]; R = CJ["r"]; nk = lambda p: (round(p[0], 1), round(p[1], 1)); J = []; acc = 0.0; mine = set(c["ri"])
    street_ends()
    s_ = 0.0
    for ri in c["ri"]:
        r = R[ri]; s_ += sum(math.hypot(b_[0] - a_[0], b_[1] - a_[1]) for a_, b_ in zip(r["p"], r["p"][1:])); e = nk(r["p"][-1]); O = [i for i in SIG["ends"][e] if i not in mine and R[i]["n"] not in ("", c["name"]) and R[i]["lanes"] >= 1]
        if O and s_ < c["L"][-1] - 15 and (not J or s_ - J[-1][0] > 30): J.append((s_, max(road_width(R[i]) for i in O), R[O[0]]["n"], e))
    X = []   # the cross streets: the chain through each junction and where it crosses
    for j, (s0, w, n_, e) in enumerate(J):
        for k, q in enumerate(CARS["ch"]):
            if k == ci: continue
            for i, p in enumerate(q["P"]):
                if abs(p.x - e[0]) < 0.6 and abs(p.y - e[1]) < 0.6: X.append((k, q["L"][i], j)); break
    SIG.update(ci=ci, J=J, X=X); print("signals", [(round(j[0]), j[2]) for j in J], "cross chains", len(X)); n = len(J); W = road_width(R[c["ri"][0]])
    P, Ro, HP, HR = [], [], [], []
    for s0, w, _, _ in J:
        p, d = along(c, s0 + w / 2 + 2.2, W / 2 + 1.3); a = math.atan2(d.y, d.x) - math.pi / 2; P.append(tuple(p)); Ro.append((0, 0, a)); r = V((d.y, -d.x, 0))
        for hx, hy, hz in ((46, -26, 432), (669, -40, 441), (377, -49, 443)): HP.append(p + r * ((hx - 1121.7) * MS_) + d * ((hy + 8 - 17.5) * MS_) + V((0, 0, hz * MS_))); HR.append((0, 0, a))
    EX["mast"] = Inst("mast_i", o, n, cl); EX["mast"].set(P, Ro); EX["heads"] = Inst("heads_i", h, 3 * n, cl); EX["heads"].set([tuple(p) for p in HP], HR); EX["lens"] = InstX("lens_i", l_, 9 * n, cl); SIG["HP"] = HP; SIG["HR"] = HR; EX["wcars"] = InstX("wcars_i", CARS["src"], 4000, cl); CARS["src"].hide_render = True
    EX["siglight"] = [point_light("sigl", (0, 0, -50), 0.0, (1, 0.05, 0.02), cl, 0.15) for _ in range(6)]
SIG_V = 12.0
def sig_col(j, t, T0, TR):
    """The light at junction j: 0 red, 1 amber, 2 green. Before TR each runs on its own clock; from TR they open one after another."""
    if t >= TR: return 2 if t >= TR + 0.32 * j else 0
    if j in SIG.get("red", ()): return 0
    u = (t - T0 + 5.3 * ((j * 0.618) % 1.0) * 3) % 16.0; return 2 if u < 6.4 else 1 if u < 7.6 else 0
def simulate(T0, T1, TR):
    """Cars on Kearny Street and on every street that crosses it, 25 steps a second, from 30 s before the shot (so queues are real)."""
    import numpy as np
    key = (round(T0, 2), round(T1, 2), round(TR, 2))
    if SIG.get("key") == key: return
    g = np.random.default_rng(12); dt = 0.04; t0 = T0 - 30.0; n = int((T1 - t0) / dt) + 2; c = CARS["ch"][SIG["ci"]]; J = SIG["J"]; TR_ = []; pal = CARS["pal"]
    def lane(Lc, stops, green, v0, gap):
        """One lane, IDM: (positions, speeds, accelerations) for every step; stops = [(stop line, id)]."""
        m = int(Lc / gap); x = np.sort(g.uniform(0, 1, m) * 0.5 + np.arange(m))[::-1] * gap; v = np.full(m, v0 * 0.7); X_, V_, A_ = [], [], []; a, bq, T_, s0 = 2.0, 2.6, 1.15, 2.1; vd = v0 * g.uniform(0.9, 1.08, m)
        for i in range(n):
            t = t0 + i * dt; o = np.argsort(-x); x, v, vd = x[o], v[o], vd[o]; idn = o if i == 0 else idn[o]
            hd = np.concatenate([[1e6], x[:-1] - x[1:] - 4.7]); dv = np.concatenate([[0], v[1:] - v[:-1]]); ac = a * (1 - (v / vd) ** 4 - (np.maximum(0, s0 + v * T_ + v * dv / (2 * math.sqrt(a * bq))) / np.maximum(hd, 0.3)) ** 2)
            for sl, j in stops:
                col = green(j, t)
                if col == 2: continue
                e = sl - x - 2.35; w = (e > -0.5) & (e < 90) & ((col == 0) | (e > v * v / 7.0)) & (e > v * v / 13.0 - 0.6); es = np.maximum(e, 0.25); ac2 = a * (1 - (v / vd) ** 4 - (np.maximum(0, 0.8 + v * 1.0 + v * v / (2 * math.sqrt(a * bq))) / es) ** 2); ac = np.where(w, np.minimum(ac, ac2), ac)
            ac = np.clip(ac, -7.0, 2.2); v = np.maximum(0, v + ac * dt); x = x + v * dt; back = x > Lc
            if back.any():   # off the end of the road: it comes back in as a new car once the entrance is clear
                r = np.where(back)[0]
                for k in r: x[k] = min(x.min() - 9.0, 0.0) if x.min() < 9 else 0.0; v[k] = v0 * 0.6
            q = np.empty(m); q[idn] = x; w_ = np.empty(m); w_[idn] = v; z = np.empty(m); z[idn] = ac; X_.append(q); V_.append(w_); A_.append(z)
        return np.array(X_), np.array(V_), np.array(A_)
    st = [(s0 - w / 2 - 3.0, j) for j, (s0, w, _, _) in enumerate(J)]; W = c["lanes"]
    for ln in range(W): X_, V_, A_ = lane(c["L"][-1], st, lambda j, t: sig_col(j, t, T0, TR), SIG_V, 24.0); TR_.append((c, (ln + 0.5 - W / 2) * 3.4, 1, X_, V_, A_, [pal[k] for k in g.integers(0, len(pal), X_.shape[1])], 0.0))
    def other(j, t): return 0 if any(sig_col(j, t + e, T0, TR) != 0 for e in (0.0, 0.8, -0.8)) else 2   # the crossing street: open only while Kearny is red
    for k, sx, j in SIG["X"]:
        q = CARS["ch"][k]; Lq = q["L"][-1]; dirs = [1] if q["ow"] else [1, -1]; ls = max(1, q["lanes"] // len(dirs)); lo, hi = max(0.0, sx - 450), min(Lq, sx + 450); half = road_width(CJ["r"][c["ri"][0]]) / 2 + 3.0
        for dr in dirs:
            for ln in range(ls):
                a0 = (sx - lo) if dr > 0 else (hi - sx); X_, V_, A_ = lane(hi - lo, [(a0 - half, j)], other, 10.5, 34.0); side = (ln + 0.5) * 3.4 + (0.6 if not q["ow"] else -ls * 1.7); TR_.append((q, side, dr, X_, V_, A_, [pal[k_] for k_ in g.integers(0, len(pal), X_.shape[1])], lo if dr > 0 else hi))
    SIG.update(key=key, tr=TR_, t0=t0, dt=dt, n=n, TR=TR, T0=T0); print("traffic light cars", sum(q[3].shape[1] for q in TR_))
def signals_state(t, near, rad=900):
    i = min(SIG["n"] - 1, max(0, (t - SIG["t0"]) / SIG["dt"])); i0 = int(i); fr = i - i0; i1 = min(i0 + 1, SIG["n"] - 1); P, Ro, T_, F = [], [], [], []; stop = 0
    for q, side, dr, X_, V_, A_, col, off in SIG["tr"]:
        for k in range(X_.shape[1]):
            x0, x1 = X_[i0, k], X_[i1, k]; x = x1 if abs(x1 - x0) > 5 else x0 + (x1 - x0) * fr
            if x < 0: continue
            s = x if (off == 0.0 and dr > 0) else off + x * dr; p, d = chain_at(q, s); d = d * dr; p = p + V((d.y, -d.x, 0)) * side
            if (p.xy - V(near).xy).length > rad or len(P) >= EX["wcars"].n: continue
            P.append(tuple(p)); Ro.append((0, 0, math.atan2(d.y, d.x))); T_.append(col[k]); F.append((9.0 if A_[i0, k] < -0.7 or V_[i0, k] < 0.25 else 1.2, 4.0, 0))
    EX["wcars"].set(P, Ro, None, tile=T_, fx=F); Q, R_, C_, F = [], [], [], []; n = len(SIG["J"])
    for h, (p, a) in enumerate(zip(SIG["HP"], SIG["HR"])):
        st = sig_col(h // 3, t, SIG["T0"], SIG["TR"])
        for z, on, rgb in ((0.2664, st == 0, (1.0, 0.025, 0.01)), (0.0, st == 1, (1.0, 0.42, 0.01)), (-0.2664, st == 2, (0.02, 1.0, 0.42))): Q.append((p.x, p.y, p.z + z)); R_.append(a); C_.append(rgb); F.append((14.0 if on else 0.0, 0, 0))
    EX["lens"].set(Q, R_, None, tile=C_, fx=F)

def build_lot():
    """A car park without end: 14,000 of the film's car on marked bays."""
    cl = fresh("lot"); m = pbr("lot_m", "asphalt_02", 4.0, tint=(0.42, 0.42, 0.44)); N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; geo = N.new("ShaderNodeNewGeometry"); x, y, _ = SEP(N, geo.outputs["Position"]); x = NM(N, "SUBTRACT", x, LOT.x); y = NM(N, "SUBTRACT", y, LOT.y)
    ym = NM(N, "MULTIPLY", NM(N, "FRACT", NM(N, "DIVIDE", y, 17.0)), 17.0); xm = NM(N, "MULTIPLY", NM(N, "FRACT", NM(N, "DIVIDE", x, 2.7)), 2.7); bay = NM(N, "LESS_THAN", ym, 10.4); ln = NM(N, "MULTIPLY", NM(N, "LESS_THAN", xm, 0.1), bay); mid = NM(N, "LESS_THAN", NM(N, "ABSOLUTE", NM(N, "SUBTRACT", ym, 5.2)), 0.05)
    src = b.inputs["Base Color"].links[0].from_socket; L.new(MIXC(N, NM(N, "MULTIPLY", NM(N, "MAXIMUM", ln, mid), 0.85), src, (0.75, 0.75, 0.72)), b.inputs["Base Color"]); fog_out(m, b.outputs[0])
    mesh_obj("lot", [(LOT.x + a * 4000, LOT.y + c * 4000, LOT.z) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], m, coll=cl)
    g = random.Random(4); P, Ro, T_ = [], [], []; pal = CARS["pal"]; nx = 190
    for r in range(74):
        y0 = LOT.y + (r // 2) * 17.0 + (2.6 if r % 2 == 0 else 7.8)
        for i in range(nx): P.append((LOT.x + (i - nx // 2) * 2.7 + 1.4 + g.uniform(-0.12, 0.12), y0 + g.uniform(-0.2, 0.2), LOT.z + 0.004)); Ro.append((0, 0, (math.pi / 2 if r % 2 else -math.pi / 2) + (math.pi if g.random() < 0.25 else 0) + g.uniform(-0.02, 0.02))); T_.append(pal[g.randrange(len(pal))])
    P, Ro, T_ = P[:14000], Ro[:14000], T_[:14000]; I = InstX("lot_i", CARS["src"], len(P), cl); I.set(P, Ro, None, tile=T_, fx=[(0, 0, 0)] * len(P)); CARS["src"].hide_render = True
LOT = V((0, -60000, 30))
def build_more():
    PLACE["loops"] = chain_near(*LOOP_AT); PLACE["cart"] = min((i for i, c in enumerate(CARS["ch"]) if c["name"] == CART_ST and c["L"][-1] > 400), key=lambda i: min(math.hypot(p.x - 142, p.y - 128) for p in CARS["ch"][i]["P"]))
    build_loops(); build_cart(); build_signals(); build_lot(); c = CARS["ch"][PLACE["cart"]]; build_street("cs", c, max(4, CART_S0 - 160), min(c["L"][-1] - 4, CART_S0 + 260), bpy.data.collections["cart"]); cut_land(c, max(4, CART_S0 - 190), min(c["L"][-1] - 4, CART_S0 + 260), 7.4); c = CARS["ch"][SIG["ci"]]; cut_land(c, 0, c["L"][-1], 10.8); build_street("ks", c, 6, c["L"][-1] - 6, bpy.data.collections["signals"], marks=True)
    # the cars that are not there: a clear blue shell, brighter at its edges
    m = bpy.data.materials.new("ghost_m"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"]); at_ = N.new("ShaderNodeAttribute"); at_.attribute_type = "INSTANCER"; at_.attribute_name = "tile"; f = N.new("ShaderNodeAttribute"); f.attribute_type = "INSTANCER"; f.attribute_name = "fx"; s = N.new("ShaderNodeSeparateXYZ"); L.new(f.outputs["Vector"], s.inputs[0]); lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.45
    em = N.new("ShaderNodeEmission"); L.new(at_.outputs["Color"], em.inputs["Color"]); L.new(NM(N, "MULTIPLY", s.outputs[0], NM(N, "MULTIPLY_ADD", NM(N, "POWER", lw.outputs["Facing"], 2.0), 1.5, 0.10)), em.inputs["Strength"]); tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); L.new(tr.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    cl = bpy.data.collections["cart"]; g_ = shell_mesh(CARS["src"], cl, m); EX["ghosts"] = InstX("ghosts_i", g_, 99, cl); EX["ghosts"].o.visible_shadow = False
    # two ways over the hills: along Hyde Street (up and over), and along Van Ness Avenue (nearly flat)
    R = CJ["r"]; T_ = lambda ri: GR["len"][ri] / 11.0 + 3.0; A_, B_ = GR["near"](-1300, 2300), GR["near"](-1300, -500)
    for key, st, rgb in (("r3", "Hyde Street", (1.0, 0.16, 0.01)), ("r4", "Van Ness Avenue", (0.02, 0.85, 0.22))): GR[key] = GR["poly"](GR["route"](A_, B_, lambda ri, st=st: T_(ri) * (1.0 if R[ri]["n"] == st else 3.2))); rt_ribbon(key, rgb)
def shell_mesh(src, cl, m):
    """The car's body only, as one clear shell (no cabin inside)."""
    me = src.data.copy(); bm = bmesh.new(); bm.from_mesh(me); ok = {i for i, q in enumerate(me.materials) if q and q.name.startswith(("Paint", "Panel"))} or set(range(len(me.materials))); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ok], context="FACES"); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(m)
    for p in me.polygons: p.material_index = 0
    o = bpy.data.objects.new("ghost_src", me); cl.objects.link(o); return o
def climb(P):
    """Metres climbed along a route, and its height profile (120 points), on the real terrain."""
    L_ = P["L"][-1]; H = [GZ(p.x, p.y) for p in (chain_at(P, L_ * i / 239)[0] for i in range(240))]; H = [sum(H[max(0, i - 3):i + 4]) / len(H[max(0, i - 3):i + 4]) for i in range(240)]; return sum(max(0.0, b - a) for a, b in zip(H, H[1:])), [round(H[i * 2], 1) for i in range(120)]
def map_image():
    """The phone's map (720x1480), drawn from the same real roads: north up, the whole trip in view."""
    im = _PI.new("RGB", (1440, 2960), (236, 238, 240)); d = _PD.Draw(im); X, Y = map_xy()
    for pk in CJ["parks"]:
        if len(pk) > 2: d.polygon([(X(p[0]) * 2, Y(p[1]) * 2) for p in pk], fill=(198, 226, 196))
    for i in range(0, 1440, 12):   # the bay, from the height map
        for j in range(0, 2960, 12):
            if ELEV(*map_inv(i / 2, j / 2)) < 0.4: d.rectangle([i, j, i + 12, j + 12], fill=(160, 205, 236))
    W5 = {"motorway": 15, "trunk": 12, "primary": 9, "secondary": 8, "tertiary": 6}
    for ps in (0, 1):
        for r in sorted(CJ["r"], key=lambda r: W5.get(r["c"], 3)):
            w = W5.get(r["c"].replace("_link", ""), 3); big_ = r["c"].startswith(("motorway", "trunk"))
            d.line([(X(p[0]) * 2, Y(p[1]) * 2) for p in r["p"]], fill=((214, 170, 70) if big_ else (205, 208, 214)) if ps == 0 else ((250, 214, 120) if big_ else (255, 255, 255)), width=w + (4 if ps == 0 else 0), joint="curve")
    return im.resize((720, 1480), _PI.LANCZOS)
MS = 0.178   # phone pixels per metre
def map_xy(): return (lambda x: 360 + (x - 40) * MS), (lambda y: 600 - (y + 560) * MS)
def map_inv(i, j): return (i - 360) / MS + 40, (600 - j) / MS - 560
def route_px(P, n=90):
    X, Y = map_xy(); L_ = P["L"][-1]; return [[round(X(p.x), 1), round(Y(p.y), 1)] for p in (chain_at(P, L_ * k / (n - 1))[0] for k in range(n))]

# ---------------------------------------------------------------- per-frame setters
G_, O_, R_, D_ = (0.08, 0.95, 0.3), (1.0, 0.42, 0.03), (1.0, 0.06, 0.04), (0.45, 0.01, 0.01)
def spd_rgb(s): return G_ if s > 0.66 else O_ if s > 0.42 else R_ if s > 0.2 else D_
def trip(key, k=1.0, head=1.0, jam=0.0, j0=0.45, j1=0.85, wide=False):
    m, O = EX["rt"][key]; O[0].hide_render = wide or k <= 0; O[1].hide_render = not wide or k <= 0
    for q, v in (("k", k), ("head", head), ("jam", jam), ("j0", j0), ("j1", j1)): setv(m, q, v)
def dots(k=1.0, size=1.6, up=4.0, col=None, spd=True):
    """A phone dot over each car placed by the last cars_state."""
    P, VS = CARS["last"]; n = min(len(P), 14000)
    if k <= 0: EX["dots"].set([]); return
    C_ = [col or (0.35, 0.8, 1.0)] * n if not spd else [spd_rgb(clamp((v - 0.8) / 11.0)) for v in VS[:n]]
    EX["dots"].set([(p[0], p[1], p[2] + up) for p in P[:n]], None, [(size * k,) * 3] * n, tile=C_, fx=[(1, 0, 0)] * n)
def rings(t, C_, k=1.0, r=9.0, up=0.5, period=1.4, near=None, rad=300):
    P = CARS["last"][0]; Q, S, F = [], [], []
    for i, p in enumerate(P):
        if near is not None and math.hypot(p[0] - near[0], p[1] - near[1]) > rad: continue
        u = (t / period + (i * 0.618)) % 1.0; Q.append((p[0], p[1], p[2] + up)); S.append((0.5 + r * u,) * 3); F.append((k * (1 - u) ** 1.5, 0, 0))
        if len(Q) >= 2999: break
    EX["rings"].set(Q, None, S, tile=[C_] * len(Q), fx=F)
def layer(i, k, z, spd_fn, hue=None, on_fn=None, st=4.0, key=None):
    """One floating copy of the traffic layer. key: skip the repaint when nothing changed."""
    o, me, mt = EX["lay"][i]; o.location = (0, 0, z); o.hide_render = k <= 0.002; setv(mt, "k", clamp(k)); setv(mt, "st", st)
    if k <= 0.002 or (key is not None and EX.get(("key", i)) == key): return
    EX[("key", i)] = key; c = {}; S, H, O = [], [], []
    for ri in SFH["tid"]:
        if ri not in c: c[ri] = (spd_fn(ri), hue(ri) if hue else 0.0, on_fn(ri) if on_fn else 1.0)
        a_, b_, d_ = c[ri]; S.append(a_); H.append(b_); O.append(d_)
    for nm, v in (("spd", S), ("hi", H), ("on", O)): me.attributes[nm].data.foreach_set("value", v)
    me.update()
def web(k, h, jam_t, t, node=5.0, link=1.1, col=(0.25, 0.65, 1.0)):
    """The road network as a web, lifted h metres; k = drawn from the middle out (0..1); jam_t = steps the jam has reached."""
    N_, E_, D = GR["N"], GR["E"], GR["D"]; C0 = GR["C0"]; far = 760.0; P, S, T_, F = [], [], [], []; Z = {}
    pos = lambda i: V((N_[i][0], N_[i][1], GZ(*N_[i]) + 3 + h))
    def hot(d): return clamp((jam_t - d) / 0.6)
    def mixc(a, b, u): return tuple(lerp(x, y, u) for x, y in zip(a, b))
    for i in GR["keep"]:
        r = math.hypot(N_[i][0] - C0.x, N_[i][1] - C0.y) / far; a_ = clamp((k * 1.25 - r) / 0.12)
        if a_ <= 0: continue
        Z[i] = a_; H = hot(D.get(i, 99)); fl = math.exp(-((jam_t - D.get(i, 99)) / 0.35) ** 2) if jam_t > 0 else 0
        P.append(tuple(pos(i))); S.append((node * a_ * (1 + 0.5 * H + 0.9 * fl),) * 3); T_.append(mixc(col, (1.0, 0.09, 0.03), H)); F.append((1.0 + 1.5 * fl, 0, 0))
    # messages: small lights running along the links
    for j, (a_, b_, ri) in enumerate(E_):
        if j % 3 or a_ not in Z or b_ not in Z or len(P) >= EX["nodes"].n: continue
        u = (t * 0.7 + j * 0.37) % 1.0; q = pos(a_).lerp(pos(b_), u); P.append(tuple(q)); S.append((node * 0.42,) * 3); T_.append((0.9, 0.95, 1.0)); F.append((1.4, 0, 0))
    EX["nodes"].set(P, None, S, tile=T_, fx=F); P, Ro, S, T_, F = [], [], [], [], []
    for a_, b_, ri in E_:
        if a_ not in Z or b_ not in Z: continue
        p, q = pos(a_), pos(b_); d = q - p
        if d.length < 0.5: continue
        H = hot(max(D.get(a_, 99), D.get(b_, 99))); P.append(tuple(p)); Ro.append(tuple(V((0, 0, 1)).rotation_difference(d.normalized()).to_euler())); w = link * min(Z[a_], Z[b_]) * (1 + 0.8 * H)
        S.append((w, w, d.length)); T_.append(mixc(col, (1.0, 0.09, 0.03), H)); F.append((0.5 + 0.4 * H, 0, 0))
    EX["links"].set(P, Ro, S, tile=T_, fx=F)
def rcars(L, t, haz=()):
    """Hand-placed cars [(x, y, z, heading rad, rgb, brake, head)]; haz = indices with blinking hazard lights."""
    EX["rcars"].set([(x, y, z) for x, y, z, *_ in L], [(0, 0, a) for _, _, _, a, *_ in L], None, tile=[c[4] for c in L], fx=[(c[5], c[6], 0) for c in L])
    bl = 1.0 if (t * 1.5) % 1.0 < 0.5 else 0.0
    for i, l in enumerate(EX["haz"]):
        if i < len(haz) * 2:
            c = L[haz[i // 2]]; f = V((math.cos(c[3]), math.sin(c[3]), 0)); s = V((-f.y, f.x, 0)); l.location = V(c[:3]) - f * 2.45 + s * (0.7 if i % 2 else -0.7) + V((0, 0, 0.8)); l.data.energy = 60 * bl
        else: l.data.energy = 0.0
def sun_from(az):
    """The real compass side the sun stands on (deg, 0 = north, 90 = east, 270 = west)."""
    a = math.radians(az); d = V((-math.sin(a), -math.cos(a), -math.tan(math.radians(EX.get("elev", 5))))).normalized(); SFH["sun"].rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); SFH["sky"].sun_rotation = a
def lit(k, az): EX["elev"] = k["elev"]; sky(**k); sun_from(az)
def dusk(az=262.0, **k): lit({**dict(elev=15.0, strength=0.24, sun=11.0, sun_rgb=(1.0, 0.56, 0.27), night=0.45, fog=15000.0, fog_rgb=(0.72, 0.55, 0.45), win=1.2), **k}, az)
def day(az=200.0, **k): lit({**dict(elev=38.0, azim=230.0, strength=0.22, sun=3.4, sun_rgb=(1.0, 0.95, 0.88), night=0.03, fog=7000.0, fog_rgb=(0.62, 0.72, 0.84), win=1.0), **k}, az)
def nite(az=262.0, **k): lit({**dict(elev=-3.0, azim=300.0, strength=0.12, sun=0.0, night=0.7, fog=4200.0, fog_rgb=(0.05, 0.07, 0.13), win=1.6), **k}, az)
def sfset(*more): show_only("sf", *more); world(dark=1.0, light=0.0)
CAPY = 930 if LAND else 1400
def eta(t, t0, t1, text, sub=None, color="#ffffff"): BIG(t, text, t0, t1, px=150, color=color, sub=sub)
# ---------------------------------------------------------------- the shots (one per spoken line)
def chain_near(x, y, cls=("motorway",), minlen=200):
    best = None
    for i, c in enumerate(CARS["ch"]):
        if c["cls"] not in cls or c["L"][-1] < minlen: continue
        for k, p in enumerate(c["P"]):
            d = math.hypot(p.x - x, p.y - y)
            if best is None or d < best[0]: best = (d, i, c["L"][k])
    return best[1], best[2]
def along(c, s, side=0.0, up=0.0):
    p, d = chain_at(c, s); d = V((d.x, d.y, 0)).normalized(); return p + V((d.y, -d.x, 0)) * side + V((0, 0, up)), d
def chase(c, s, back, side, up, ahead, fov, tup=2.0):
    """A camera flying behind a point on the road, its heading smoothed over the bends."""
    def soft(s_, w, sd=0.0):   # the mean of the road around s_ (raised-cosine weights), so the camera swings through a corner instead of snapping
        K = [(k / 10.0, 1 + math.cos(math.pi * k / 10.0)) for k in range(-9, 10)]; W = sum(k[1] for k in K); return sum((along(c, s_ + q * w, sd)[0] * (h / W) for q, h in K), V())
    g = soft(s + ahead, max(70, 0.9 * ahead)); b = soft(s - back, max(90, 0.9 * back), side)
    look(b + V((0, 0, up)), g + V((0, 0, tup)), PD(fov))
def scr(t, **ui):
    w, h, z = 0.0699 / 2, 0.1454 / 2, 0.0078 * 0.43 + 0.0001
    ov("screen", pts=[list(PL(x, y, z)) for x, y in ((-w, h), (w, h), (w, -h), (-w, -h))], ui=ui, t0=-1, t1=9999)
def room(t, **ui):
    show_only("city"); world(dark=0.6, light=0.25, rotz=2.0); SFH["skymix"].inputs[0].default_value = SFH["hazek"].outputs[0].default_value = 0.0; city_state(t, screen="map"); scr(t, **ui); W_["dof"] = HAND["phone_at"]
def phone_view(d, dx=0.0, dy=0.0, fov=34, tilt=0.18):
    n, f, s_ = HAND["frame"]; return PL(dx, -tilt * d + dy, d), PL(dx * 0.4, 0.004 + dy, 0), fov
def look_phone(d, **k): p, g, fv = phone_view(d, **k); look_up(p, g, fv, HAND["frame"][1])
PY = -0.017 if LAND else -0.034   # the phone stands a little high in the frame, clear of the captions
ADDR = "450 Harbor Street"; MIN = "22 min"

TRAIL = [("a_colors", 0.62), ("q_hook", 0.80), ("a_phones", 0.42), ("a_super", 0.72), ("a_gnn", 0.72), ("a_route", 0.45), ("a_reports", 0.45), ("a_scale", 0.35), ("a_colors", 0.9)]
if "b_cart" in PRESENT: TRAIL[3] = ("b_cart", 0.515); TRAIL[8] = ("b_light", 0.80)   # TRAIL2: the long cut shows its own chapters too
TRAIL = [q for q in TRAIL if q[0] in PRESENT]   # (the short has no a_scale)
def shot_at(t2):
    st_ = [KT(k) for k, _ in GROUPS]; i = max(j for j in range(len(st_)) if j == 0 or t2 >= st_[j]); s1 = st_[i + 1] if i + 1 < len(st_) else DUR; GROUPS[i][1](t2, st_[i], s1)
@group("t_intro")
def s_intro(t, s0, s1):
    """The trailer: the best moment of every chapter, cut fast (each is the real shot, at its own film time)."""
    first = 1.25; step = (s1 - first) / (len(TRAIL) - 1); i = 0 if t < first else min(len(TRAIL) - 1, 1 + int((t - first) / step)); a = 0.0 if i == 0 else first + (i - 1) * step
    k, u = TRAIL[i]; shot_at(min(FR(k, u) + (t - a) * 1.3, KE(k) - 0.05)); keep = [o for o in OV if o["k"] == "screen"]; OV.clear(); OV.extend(keep)
    if i: fill(t, a, (255, 255, 255), 0.09)

@group("q_hook")
def s_hook(t, s0, s1):
    k = "q_hook"; a, b = WW(k, "type", frac=0.05), WW(k, "address", frac=0.2) + 0.5; m = WW(k, "map", frac=0.3); e = WW(k, "twenty", frac=0.4)
    n = int(round(clamp((t - a) / (b - a)) * len(ADDR))); room(t, typed=ADDR[:n], caret=t < m, route=ease(t, m, e), eta=MIN if t >= e else "", pop=clamp((t - e) / 0.25), dist=trip_mi())
    f = WW(k, "how", frac=0.75); u = ease(t, s0, a + 0.7); w = ease(t, f - 0.3, s1)
    p0, g0, fv0 = phone_view(0.62 if LAND else 0.52, dx=0.10, dy=PY, fov=38, tilt=0.42); p1, g1, fv1 = phone_view(0.335 if LAND else 0.285, dy=PY)
    q = p0.lerp(p1, u); g = g0.lerp(g1, u); fv = lerp(fv0, fv1, u)
    look_up(q, g, fv - 5 * w, HAND["frame"][1])
def trip_mi(): return f"{GR['r1']['L'][-1] / 1609.34:.1f} mi"

@group("a_phones")
def s_phones(t, s0, s1):
    k = "a_phones"; sfset("dots"); dusk(); ph = WW(k, "phones,", frac=0.4); mil = WW(k, "millions", frac=0.62); ev = WW(k, "every", frac=0.75)
    c = CARS["ch"][PLACE["market"][0]]; s = PLACE["market"][1]; u = ease(t, mil - 0.9, s1 + 0.5)
    p0, d = along(c, s, -2, 15); g0 = along(c, s + 75, 0, 3)[0]; p1 = V((-1150, -950, 950)); g1 = V((-60, 220, 0)); lp = math.exp(lerp(math.log(1), math.log(9), u)) / 9 if u > 0 else 1 / 9
    v = (lp - 1 / 9) / (8 / 9); pp = p0 + d * 7 * (t - s0) * (1 - u); look(pp.lerp(p1, v) + V((0, 0, 120 * math.sin(math.pi * v))), (g0 + d * 7 * (t - s0) * (1 - u)).lerp(g1, sm(min(1, v * 2.2))), PD(lerp(48, 40, u)))
    if "pick" not in EX: EX["pick"] = PICK(ph + 0.6, p0 + d * 7 * (ph + 0.6 - s0), d, p0)   # (before this frame's cars are placed)
    dist = lerp(60, 1500, v); cars_state(t, spd_chain, near=(0, 200) if u > 0 else tuple(p0.xy), radius=2300 if u > 0 else 520)
    on = ease(t, WW(k, "phones", frac=0.1) - 0.1, WW(k, "phones", frac=0.1) + 0.5); dots(on * (1 - 0.6 * ease(t, ev, ev + 1.2)), size=max(0.42, dist * 0.0034), up=2.6, spd=t > ph, col=(0.3, 0.75, 1.0))
    rings(t, (0.3, 0.75, 1.0), k=on * (1 - v), r=6.0, up=0.4, near=tuple(pp.xy), rad=260)
    traffic_state(ease(t, ev - 0.2, ev + 1.2), spd_rush)
    if u < 0.02 and t > ph - 0.1:   # the speeds of the nearest cars, no names
        P, VS = CARS["last"]; ids = CARS["ids"]
        for j, q in enumerate(EX["pick"]):
            if q in ids: i = ids.index(q); lab(t, (P[i][0], P[i][1], P[i][2] + 2.6), f"{VS[i] * 2.237:.0f} mph", ph + 0.25 * j, mil - 0.7, "#6cc8ff")
def PICK(tp, pp, d, p0):
    """Three cars ahead, well apart (so the tags do not crowd each other), chosen at one fixed moment: every render shard tags the same cars."""
    cars_state(tp, spd_chain, near=tuple(p0.xy), radius=520); P = CARS["last"][0]; ids = CARS["ids"]; out = []
    for r, i in sorted(((V(p) - pp).length, i) for i, p in enumerate(P[:len(ids)]) if (V(p) - pp).dot(d) > 14 and abs((V(p) - pp).cross(d).z) < 9):
        if 20 < r < 95 and all((V(P[i]) - V(P[j])).length > 20 for j in out): out.append(i)
        if len(out) == 3: break
    return [ids[i] for i in out]

@group("a_colors")
def s_colors(t, s0, s1):
    k = "a_colors"; sfset(); dusk(); gr, og, rd, dk = WW(k, "green", frac=0.2), WW(k, "orange", frac=0.42), WW(k, "red", frac=0.58), WW(k, "darker", frac=0.75)
    cam(t, [(s0, (-900, -700, 760), (-120, 230, 0), 42), (lerp(s0, s1, 0.5), (-760, -420, 640), (-110, 300, 0), 42), (s1, (-600, -190, 520), (-90, 380, 0), 42)])
    cars_state(t, lambda c_: spd_zone(c_["ri"][0]), near=(-100, 300), radius=1700); v = lambda q: ease(t, q - 0.15, q + 0.35)
    ks = [v(gr), v(og), v(rd), v(dk)]
    if t < gr - 0.15: ks = [1 - v(gr - 0.5)] * 4
    traffic_state(1.0, spd_zone, on_fn=lambda ri: ks[0 if (s := spd_zone(ri)) > 0.66 else 1 if s > 0.42 else 2 if s > 0.2 else 3], st=1.7)
    for q, q2, txt, c in ((gr, og, "NO DELAYS", "#3ef07a"), (og, rd, "SOME TRAFFIC", "#ffa23d"), (rd, dk, "SLOW", "#ff4a3d"), (dk, s1, "EVEN SLOWER", "#c81e1e")): BIG(t, txt, q, q2 - 0.05, color=c, px=96)

@group("b_sensors")
def s_sensors(t, s0, s1):
    k = "b_sensors"; sfset("loops", "dots"); dusk(elev=13.0); y7 = W2(k, ("2007", "seven"), 0.30); th = W2(k, ("30", "thirty"), 0.42); se = W2(k, ("sensors",), 0.52); y9 = W2(k, ("2009", "nine"), 0.70); ph = W2(k, ("phones",), 0.78, 1); li = W2(k, ("lit",), 0.93)
    ci, s = PLACE["loops"]; c = CARS["ch"][ci]; u = ease(t, y9 - 0.7, li + 0.9); w = (t - s0) / max(1e-3, y9 - s0); p0, d = along(c, s - 17 + 5 * w, -1.7, 6.2 - 1.0 * min(1, w)); g0 = along(c, s + 4 + 6 * w, 0.4, 0)[0]; r = V((d.y, -d.x, 0)); V1 = SENS_V
    look(p0.lerp(V1[0], u) + V((0, 0, 90 * math.sin(math.pi * u))), g0.lerp(V1[1], sm(min(1, u * 1.6))), PD(lerp(50, 44, u)))
    cars_state(t, lambda c_: 0.62 if c_["cls"].startswith("motorway") else spd_chain(c_), near=tuple(p0.xy) if u <= 0 else tuple(V1[1].xy), radius=420 if u <= 0 else 1900); loops_state(1 - u)
    on = ease(t, ph - 0.1, ph + 0.8); traffic_state(max(0.9 * ease(t, y9 - 0.6, y9 + 0.2), 0), spd_rush, on_fn=lambda ri: 1.0 if CJ["r"][ri]["c"].startswith("motorway") else ease(t, li - 0.75 + 0.5 * road_hash(ri, 5), li - 0.35 + 0.5 * road_hash(ri, 5)), st=1.6); dots(on * (1 - 0.72 * ease(t, li - 0.5, li + 0.6)), size=3.0, up=4, spd=False)
    BIG(t, "2007", y7 - 0.1, se - 0.25, px=170, sub="about 30 U.S. cities"); lab(t, tuple(LOOP["st"][min(3, len(LOOP["st"]) - 1)][0]), "road sensor", se - 0.15, y9 - 0.7, "#5fd0ff"); BIG(t, "2009", y9 - 0.1, s1, px=170, sub="phones join in", color="#6cc8ff")
def W2(k, words, frac, n=0):
    """The first of several spellings the recogniser may have used for a spoken word."""
    if k in PRESENT:
        for w in words:
            h = [q for q in WORDS.get(k, []) if q[0].lower().strip(",.?!:;").startswith(w)]
            if len(h) > n: return at(k) + h[n][1]
    return FR(k, frac)
LOOP_AT = (-60, -950); CART_ST = "Mission Street"; SENS_V = (V((-700, -1650, 620)), V((-60, 250, 0)))

@group("b_cart")
def s_cart(t, s0, s1):
    """A man, a handcart, ninety-nine phones: an empty street the map paints red."""
    k = "b_cart"; sfset("cart"); f_ = along(CARS["ch"][PLACE["cart"]], CART_S0, 0)[1]; dusk(az=math.degrees(math.atan2(f_.y, f_.x)) + 7, elev=25.0, sun=9.5, strength=0.52, sun_rgb=(1.0, 0.76, 0.50)); nn = W2(k, ("99", "ninety"), 0.36); em = W2(k, ("empty",), 0.6); n2 = W2(k, ("99", "ninety"), 0.72, 1); rd = W2(k, ("turned",), 0.88) + 0.35; wk = W2(k, ("walked",), 0.52)
    c = CARS["ch"][PLACE["cart"]]; s = CART_S0 + 1.32 * (t - s0); cart_state(c, s); p = CART["at"]; f = CART["f"]; r = f.cross(V((0, 0, 1))).normalized(); up = V((0, 0, 1))
    A_ = (p + f * 3.9 + r * 1.9 + up * 1.35, p + f * 0.3 + up * 0.95); B_ = (p + f * 0.95 + r * 1.05 + up * 1.75, p - r * 0.08 + up * 0.55); C_ = (p + f * 10.5 - r * 3.1 + up * 2.6, p - f * 2 + up * 1.1); D_ = (p - f * 62 + r * 5 + up * 58, p + f * 16)
    if t < nn - 0.35: q = ease(t, s0 - 0.5, nn); P_ = [a.lerp(b, q) for a, b in zip((A_[0] + f * 1.6, A_[1]), A_)]; fv = 40; foc = p + up * 1.0
    elif t < wk - 0.1: q = ease(t, nn - 0.4, wk); P_ = [a.lerp(b, q) for a, b in zip((B_[0] + up * 0.25 + r * 0.25, B_[1]), (B_[0] - up * 0.2, B_[1]))]; fv = 44; foc = p + up * 0.5
    else: q = ease(t, n2 - 0.7, rd - 0.1); P_ = [a.lerp(b, q) for a, b in zip((C_[0] + f * 1.2 * (1 - ease(t, wk - 0.1, n2)), C_[1]), D_)]; P_[0] += up * 5 * math.sin(math.pi * q) + r * 9 * math.sin(math.pi * q) * (1 if q > 0 else 0); fv = lerp(38, 48, q); foc = None
    look(P_[0], P_[1], PD(fv)); W_["dof"] = foc
    cars_state(t, spd_chain, near=tuple(p.xy), radius=700, skip={i for i, q_ in enumerate(CARS["ch"]) if q_["name"] == CART_ST}); W = c["lanes"]; L_ = []
    if t > n2 - 0.35:   # what the map believes: ninety-nine cars, creeping at walking pace
        for i in range(99):
            j = i // W; ln = i % W; ds = (j // 2 + 1) * 7.2 * (1 if j % 2 else -1) + (0.8 if j % 2 == 0 else 1.6); a0 = n2 - 0.3 + 0.022 * i; z = sm(clamp((t - a0) / 0.35))
            if z <= 0 or not 3 < s + ds < c["L"][-1] - 3: continue
            q_, d_ = along(c, s + ds, (ln + 0.5 - W / 2) * 3.4); L_.append((q_.x, q_.y, q_.z, math.atan2(d_.y, d_.x), z, tuple(lerp(a, b, ease(t, rd - 0.35, rd)) for a, b in zip((0.12, 0.55, 1.0), (1.0, 0.10, 0.05)))))
    ghost_cars(L_); ids = {ri for q_ in CARS["ch"] if q_["name"] == CART_ST for ri in q_["ri"]}
    traffic_state(ease(t, n2 - 0.5, n2 + 0.2), lambda ri: 0.92 if t < rd - 0.2 else 0.3, on_fn=lambda ri: 1.0 if ri in ids else 0.0, st=1.5)
    BIG(t, "99 PHONES", nn, wk - 0.15, px=150); BIG(t, "99 SLOW DRIVERS?", n2, rd - 0.25, px=130, color="#6cc8ff"); BIG(t, "TRAFFIC JAM", rd - 0.25, s1, px=150, color="#ff5a4a")
CART_S0 = 318.0

@group("q_future")
def s_future(t, s0, s1):
    k = "q_future"; sfset("route"); dusk(); c = GR["r1"]; Lc = c["L"][-1]; tw = WW(k, "twenty", frac=0.35); lo = WW(k, "totally", frac=0.85); go = ease(t, tw - 0.6, s1 + 0.4)
    s = 0.03 * Lc + 11 * (t - s0); q = ease(t, tw - 0.7, s1 + 0.5)   # one smooth rise from behind the car to the whole way ahead
    R_ = [chain_at(c, Lc * f / 20)[0] for f in range(1, 14)]; G1 = sum(R_, V()) / len(R_); ax = (R_[-1] - R_[0]).normalized(); far = 1500 if LAND else 1900
    b0 = along(c, s - 55)[0] + V((0, 0, 26)); g0 = along(c, s + 45)[0] + V((0, 0, 2)); b1 = G1 - ax * far + V((ax.y, -ax.x, 0)) * 260 + V((0, 0, 1050 if LAND else 1250)); qg = sm(min(1, q * 1.25))
    look(b0.lerp(b1, q) + V((0, 0, 190 * math.sin(math.pi * q) ** 2)), g0.lerp(G1, qg), PD(lerp(46, 42, q)))
    cars_state(t, spd_chain, near=tuple(along(c, 0.03 * Lc)[0].xy), radius=1300, hero=(c, s, (1.0, 0.5, 0.02)))
    jam = ease(t, lo - 0.9, lo + 0.1); trip("r1", jam=1.0 if jam > 0 else 0.0, j0=0.5, j1=lerp(0.5, 0.93, jam), wide=q > 0.55); trip("r2", 0.0)
    m = 20 * sm(clamp((go - 0.05) / 0.85)); BIG(t, "RIGHT NOW" if m < 0.5 else f"+{m:.0f} MIN", s0, s1, px=100, color="#ffffff" if jam < 0.5 else "#ff5a4a")

@group("a_history")
def s_history(t, s0, s1):
    k = "a_history"; sfset(); ci, s = PLACE["i280"]; c = CARS["ch"][ci]; six = WW(k, "six", frac=0.72); lt = WW(k, "fifteen", frac=0.82) - 0.45; mor = t < lt
    if mor: lit(dict(elev=7.0, strength=0.24, sun=3.0, sun_rgb=(1.0, 0.72, 0.5), night=0.12, fog=5200.0, fog_rgb=(0.62, 0.62, 0.68), win=1.2), 80)
    else: lit(dict(elev=16.0, strength=0.26, sun=3.2, sun_rgb=(1.0, 0.74, 0.45), night=0.1, fog=4600.0, fog_rgb=(0.66, 0.6, 0.54), win=1.2), 255)
    u = (t - s0) / (s1 - s0); p, d = along(c, s, -16, 15); p += d * 26 * u; look(p, along(c, s + 120 + 26 * u, 4, 0)[0], PD(44))
    cars_state(t, lambda c_: 0.97 if mor else 0.13, dens=0.8 if mor else 1.0, near=tuple(p.xy), radius=1200); traffic_state(0.42, lambda ri: 0.95 if mor else 0.15, on_fn=lambda ri: 1.0 if CJ["r"][ri]["c"].startswith("motorway") else 0.0, st=2.2)
    fill(t, lt, (255, 236, 210), 0.22); h0 = WW(k, "history", frac=0.2)
    ov("chart", t0=h0, t1=s1, prog=ease(t, h0, six + 0.2) * 0.12 + ease(t, lt - 0.3, lt + 0.8) * 0.88, curve=[[5, 66], [6, 65], [7, 61], [8, 44], [9, 40], [11, 52], [13, 50], [15, 34], [16, 21], [17, 16], [18, 18], [19, 36], [21, 58]], marks=[[6, 65, "6 AM", "65 mph"]] + ([[17, 16, "5 PM", "15-20 mph"]] if t > lt + 0.5 else []))

@group("a_mix")
def s_mix(t, s0, s1):
    k = "a_mix"; sfset("layers"); nite(night=0.6, strength=0.2, win=2.2); cars_state(t, spd_chain, near=(-100, 250), radius=900); pa, pr, fu = WW(k, "past", frac=0.1), WW(k, "present", frac=0.2), WW(k, "future", frac=0.4)
    a = 0.13 * (t - s0) / (s1 - s0); g = V((-60, 300, 130)); r = 1350; look(g + V((-r * math.cos(0.72 + a), -r * math.sin(0.72 + a), 780)), g, PD(40))
    mg = ease(t, fu - 0.6, fu + 0.5); H1, H2 = lerp(430, 0, mg), lerp(215, 0, mg); R1 = lambda ri: 1.0 if math.hypot(road_mid(ri)[0] + 60, road_mid(ri)[1] - 300) < 640 else 0.0
    layer(0, ease(t, pa - 0.3, pa + 0.4) * (1 - ease(t, fu, fu + 0.5)), H1, lambda ri: spd_rush(ri, 0.8, 5), hue=lambda ri: 0.74 + 0.1 * (1 - spd_rush(ri, 1, 5)), on_fn=R1, key="past", st=1.4)
    layer(1, ease(t, pr - 0.3, pr + 0.4) * (1 - ease(t, fu, fu + 0.5)), H2, spd_rush, hue=lambda ri: 0.52, on_fn=R1, key="now", st=1.4); layer(2, 0, 0, spd_rush); traffic_state(ease(t, fu, fu + 0.6), spd_zone, on_fn=R1, st=1.7)
    fill(t, fu + 0.15, (170, 220, 255), 0.18)
    q = lambda z: (-60 + 600, 300 - 230, z)
    lab(t, q(H1), "THE PAST", pa, fu - 0.3, "#b48cff"); lab(t, q(H2), "RIGHT NOW", pr, fu - 0.3, "#5fd8ff"); BIG(t, "THE FUTURE", fu + 0.2, s1, px=110)

@group("a_super")
def s_super(t, s0, s1):
    k = "a_super"; sfset(); nite(night=0.5, strength=0.18, win=1.9); sp = WW(k, "supersegments", frac=0.55); a = (t - s0) / (s1 - s0)
    cam(t, [(s0, (-650, -520, 900), (-120, 300, 0), 42), (s1, (-330, -350, 640), (-90, 380, 0), 42)]); cars_state(t, spd_chain, near=(-100, 300), radius=1000)
    C0 = GR["C0"]; ss, hu = GR["ss"], GR["hue"]; w = ease(t, sp - 0.7, sp + 1.0) * 1.3; main = ("primary", "secondary", "tertiary", "trunk", "motorway")
    def hi(ri):
        if CJ["r"][ri]["c"] not in main or ri not in ss: return 0.0
        x, y = road_mid(ri); return hu[ss[ri]] if math.hypot(x - C0.x, y - C0.y) / 1500 < w else 0.0
    traffic_state(1.0, spd_rush, hi_fn=hi, on_fn=lambda ri: 1.0 if CJ["r"][ri]["c"] in main else 0.35, st=1.6); BIG(t, "SUPERSEGMENTS", sp, s1, px=100, color="#9fe3ff")

@group("a_gnn")
def s_gnn(t, s0, s1):
    k = "a_gnn"; sfset("web"); nite(night=0.22, win=0.9); wb = WW(k, "web", frac=0.28); jm = WW(k, "jam", frac=0.33); mn = WW(k, "main", frac=0.5); dl = WW(k, "delays", frac=0.8)
    u = ease(t, s0, wb); a = 0.5 + 0.30 * (t - s0) / (s1 - s0); C0 = GR["C0"]; z = ease(t, jm - 1.0, jm + 1.2) * (1 - ease(t, mn + 1.4, mn + 3.6)); r = lerp(1180, 560, z); h = lerp(6, 110, u)
    g = V((C0.x, C0.y, 60 + h * 0.6)); look(g + V((-r * math.cos(a), -r * math.sin(a), lerp(780, 400, z))), g, PD(42)); cars_state(t, spd_chain, near=tuple(C0.xy), radius=600)
    jt = 0.0 if t < jm else mono([jm, jm + 0.8, mn, mn + 2.5, s1], [0.05, 0.5, 1.7, 5.0, 6.0], t); traffic_state(0.25 * (1 - u), spd_rush); web(ease(t, s0 - 0.6, wb), h, jt, t, node=lerp(6.0, 3.4, z), link=lerp(1.6, 0.9, z))
    q = GR["N"][GR["side"][0]]; lab(t, (q[0], q[1], GZ(*q) + 3 + h), "a jam starts here", jm, mn + 0.8, "#ff5a4a")

def globe(lon, lat, dist, fov=30, dx=0.0):
    """The Earth seen from above (lon, lat), north up (UV sphere: u = 0.5 at lon 0, which is on local -x ... turned by the object)."""
    show_only("globe"); world(dark=1.0, light=1.0, dark_rgb=(0.0012, 0.0016, 0.003)); SFH["skymix"].inputs[0].default_value = SFH["hazek"].outputs[0].default_value = 0.0; EX["earth"].rotation_euler = (0, 0, 0)
    d = GP(lon, lat); look(d * dist, V((0, 0, 0)), PD(fov))
def GP(lon, lat, r=1.0): a, b = math.radians(lon), math.radians(lat); return V((math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b))) * r
@group("a_50")
def s_50(t, s0, s1):
    k = "a_50"; nw = WW(k, "new", frac=0.5); n97 = WW(k, "ninety", frac=0.22) if "a_50" in PRESENT else s0 + 2; ff = WW(k, "fifty", frac=0.68)
    if t < nw - 0.1:
        sfset(); dusk(elev=10.0); cam(t, [(s0, (700, -900, 520), (0, 500, 60), 40), (nw, (350, -620, 420), (0, 560, 60), 40)]); cars_state(t, spd_chain, near=(0, 300), radius=1500); traffic_state(0.8, lambda ri: spd_rush(ri, 0.55), st=1.5)
        ov("trips", t0=n97 - 0.9, t1=nw - 0.1, n=clamp((t - n97 + 0.6) / 1.1)); BIG(t, "97%+", n97 - 0.1, nw - 0.1, px=170, sub="of trips: arrival time already accurate", color="#3ef07a")
    else:
        sy, tk, be = WW(k, "sydney", frac=0.85), WW(k, "tokyo", frac=0.9), WW(k, "berlin", frac=0.96); K = [(nw - 0.1, 118, -8), (sy, 146, -16), (tk, 132, 24), (be + 0.1, 32, 40), (s1 + 0.4, 22, 42)]
        xs = [q[0] for q in K]; globe(mono(xs, [q[1] for q in K], t), mono(xs, [q[2] for q in K], t), 5.2); fill(t, nw - 0.1, (120, 190, 255), 0.2); BIG(t, "UP TO 50%", ff - 0.2, s1, px=130, sub="more accurate")
        for q, lo, la, nm in ((sy, 151.2, -33.9, "Sydney"), (tk, 139.7, 35.7, "Tokyo"), (be, 13.4, 52.5, "Berlin")): (lab(t, tuple(GP(lo, la, 1.004)), nm, q - 0.1, s1 if nm == "Berlin" else q + 1.5, "#ffd34d") if GP(lo, la).dot(W_["cam"].location.normalized()) > 0.3 else None)

@group("a_route")
def s_route(t, s0, s1):
    k = "a_route"; sfset("route"); nite(night=0.6, strength=0.2, win=2.2); cl_ = WW(k, "clog", frac=0.25); qu = WW(k, "quieter", frac=0.42); hw = WW(k, "highway", frac=0.6); sr = WW(k, "small", frac=0.68); gv = WW(k, "gravel", frac=0.9)
    r1, r2 = GR["r1"], GR["r2"]; jam = ease(t, cl_ - 0.6, cl_ + 0.5); sw = ease(t, qu - 0.6, qu + 1.0); g = V((100, -350, 0)); h2 = V((560, -1750, 0))
    cam(t, [(s0, g + V((-1500, -350, 2300)), g + V((40, 60, 0)), 42), (hw - 0.4, g + V((-1150, -650, 1950)), g + V((30, -40, 0)), 42), (s1, h2 + V((-900, -900, 900)), h2 + V((-60, 80, 0)), 42)])
    cars_state(t, spd_chain, near=tuple(g.xy), radius=1300); trip("r1", 1.0 - 0.75 * sw, jam=1.0 if jam > 0 else 0.0, j0=0.18, j1=lerp(0.18, 0.62, jam), wide=True); trip("r2", 1.0 if sw > 0 else 0.0, head=lerp(0.02, 1.0, sw), wide=True)
    lab(t, tuple(chain_at(r1, r1["L"][-1] * 0.36)[0]), "about to clog up", cl_ - 0.2, hw - 0.3, "#ff5a4a"); lab(t, tuple(chain_at(r2, r2["L"][-1] * 0.3)[0]), "quieter way", qu, hw - 0.3, "#5fb8ff")
    ov("signs", t0=hw - 0.2, t1=s1, items=[["highway", True, hw], ["stops", False, sr], ["gravel", False, gv]])

@group("b_eco")
def s_eco(t, s0, s1):
    k = "b_eco"; fu = W2(k, ("fuel",), 0.1); hl = W2(k, ("hills",), 0.36); st_ = W2(k, ("steadier",), 0.47); yr = W2(k, ("two", "2"), 0.56); hf = W2(k, ("half",), 0.80)
    if t < hf - 1.0:
        sfset("route"); dusk(az=246.0, elev=13.0, sun=11.0, night=0.25); r3, r4 = GR["r3"], GR["r4"]; q = (t - s0) / (hf - 1.0 - s0); g = V((-1330, 1010, 60)); a = math.radians(lerp(196, 214, q)); R_ = lerp(1900, 1600, q)
        look(g + V((R_ * math.cos(a), R_ * math.sin(a), lerp(720, 620, q))), g + V((0, 0, 30)), PD(47)); cars_state(t, spd_chain, near=(-1300, 900), radius=1500); go = ease(t, s0, fu + 0.7); g2 = ease(t, hl - 1.1, hl + 0.6)
        trip("r3", 1.0 - 0.6 * ease(t, st_, st_ + 0.6), head=lerp(0.02, 1.0, go), wide=True); trip("r4", 1.0 if g2 > 0 else 0.0, head=lerp(0.02, 1.0, g2), wide=True); trip("r1", 0); trip("r2", 0)
        (c3, h3), (c4, h4) = climb(r3), climb(r4); ov("profile", t0=fu, t1=hf - 1.05, ha=h3, hb=h4, pa=go, pb=g2, ta=f"climbs {c3:.0f} m", tb=f"climbs {c4:.0f} m")
        lab(t, tuple(chain_at(r3, r3["L"][-1] * 0.45)[0]), "more hills", fu + 0.2, yr - 0.1, "#ff9a4a"); lab(t, tuple(chain_at(r4, r4["L"][-1] * 0.55)[0]), "fewer hills", hl, yr - 0.1, "#5ff08a")
        BIG(t, "LESS FUEL", hl - 0.1, yr - 0.1, px=110, color="#5ff08a", x=1380 if LAND else None, y=TOP); return
    show_only("lot"); world(dark=1.0, light=0.0); day(az=232.0, elev=20.0, sun=4.6, sun_rgb=(1.0, 0.86, 0.68), fog=1500.0, fog_rgb=(0.74, 0.78, 0.84)); u = ease(t, hf - 1.3, s1 + 0.3); v = math.exp(lerp(math.log(2.4), math.log(44.0), u)); x = 1.35 + 2.7 * 0
    look(LOT + V((x + 5 * u, -9 + 4 * u, v)), LOT + V((x + 8 * u, 38 + 40 * u, lerp(1.0, -4.0, u))), PD(46)); fill(t, hf - 1.0, (200, 255, 215), 0.18)
    BIG(t, "500,000 CARS", hf - 0.15, s1, px=150, sub="off the road for a year (Google's estimate)", color="#5ff08a")

def queue_cars(t, tc, ahead=2, n=11, v=24.0, seed=4):
    """Cars reaching a blocked road: each lane drives up and stops in line behind the crash (smooth braking)."""
    ci, s = PLACE["crash"]; c = CARS["ch"][ci]; g = random.Random(seed); pal = CARS["pal"]; out = []; W = c["lanes"]
    for ln in range(W):
        side = (ln + 0.5 - W / 2) * 3.4
        for k in range(n):
            stop = s - (13 if ln in EX["blk"] else 15 + 3 * ln) - k * g.uniform(7.0, 8.6) - ln * 1.3; far = stop - v * (tc - t) - k * 17 - g.uniform(0, 9) if t < 1e9 else stop
            T_ = tc + k * 0.62 + g.uniform(0, 0.4); x = T_ - t; q = stop - (v * x + 0 if x > 1.6 else v * 1.6 * (max(0, x) / 1.6) ** 2 if x > 0 else 0) - (0 if x <= 1.6 else 0)
            if q < 5: continue
            p, d = along(c, q, side); out.append((p.x, p.y, p.z, math.atan2(d.y, d.x), pal[g.randrange(len(pal))], 9.0 if x < 1.9 else 1.5, 4.0))
    return out
def crash_cars():
    ci, s = PLACE["crash"]; c = CARS["ch"][ci]; W = c["lanes"]; side = (0.5 - W / 2) * 3.4; p, d = along(c, s, side); a = math.atan2(d.y, d.x); q, _ = along(c, s + 4.3, side + 1.0)
    r_, _ = along(c, s + 12.5, (W / 2 - 1.5) * 3.4); EX["blk"] = {0, 1}; EX["stall"] = (r_.x, r_.y, r_.z, a, (0.02, 0.05, 0.18), 6.0, 2.0); return [(p.x, p.y, p.z, a - 0.16, (0.55, 0.03, 0.03), 0.0, 2.0), (q.x, q.y, q.z, a + 0.62, (0.75, 0.76, 0.78), 6.0, 2.0)]
def cones(k=1.0):
    ci, s = PLACE["crash"]; c = CARS["ch"][ci]; W = c["lanes"]; P = []
    for i in range(12): p, _ = along(c, s - 12 + i * 2.2, (0.5 - W / 2) * 3.4 + 2.1 + 3.2 * sm(clamp(i / 3)) if i < 9 else (0.5 - W / 2) * 3.4 + 5.3); P.append(tuple(p))
    n = int(len(P) * k); EX["cones"].set(P[:n], [(0, 0, i * 1.7) for i in range(n)])
@group("a_reports")
def s_reports(t, s0, s1):
    k = "a_reports"; sfset("rep"); dusk(elev=14.0, night=0.35); cr, cn, st_, cl_ = WW(k, "crash", frac=0.18), WW(k, "construction", frac=0.26), WW(k, "stalled", frac=0.34), WW(k, "closed", frac=0.42); rp, wn, ct = WW(k, "report", frac=0.52), WW(k, "warns", frac=0.6), WW(k, "cities", frac=0.75)
    ci, s = PLACE["crash"]; c = CARS["ch"][ci]; X = crash_cars(); Q = queue_cars(t, s0 - 6); rcars(X + [EX["stall"]] + Q, t, haz=(1, 2)); cones()
    a, b = ease(t, s0, rp), ease(t, rp - 0.3, s1); p0, d = along(c, s + 27, 2.5, 6.5); p1, _ = along(c, s + 33, 4, 10.5); p2, _ = along(c, s + 90, 30, 85); g0 = along(c, s - 8, -2, 1)[0]
    look(p0.lerp(p1, a).lerp(p2, b), g0.lerp(along(c, s - 150, 0, 0)[0], b), PD(lerp(44, 46, b))); cars_state(t, lambda c_: 0.7, near=(g0.x, g0.y), radius=700, skip={ci})
    on = {ri for ri in c["ri"]}; traffic_state(ease(t, wn - 0.2, wn + 0.6), lambda ri: 0.14 if ri in on else 0.9, on_fn=lambda ri: 1.0 if CJ["r"][ri]["c"].startswith("motorway") else 0.0, st=1.4)
    pin = lambda q, ic, t0, t1, up=3.2: ov("pin", p=list(q + V((0, 0, up))), icon=ic, t0=t0, t1=t1, color="#ff4a3d") if t0 <= t < t1 else None
    L_ = c["lanes"]; side = (0.5 - L_ / 2) * 3.4
    pin(along(c, s + 2, side)[0], "crash", cr, rp + 9); pin(along(c, s - 12, side + 2.4)[0], "cone", cn, rp, 1.6); pin(V(EX["stall"][:3]), "stalled", st_, rp, 2.4); pin(along(c, s + 13, side + 5)[0], "closed", cl_, rp, 1.6)
    BIG(t, "CRASH AHEAD", wn, ct - 0.1, px=110, color="#ff5a4a"); ov("signs", t0=ct, t1=s1, items=[["speed", None, WW(k, "speed", frac=0.82)], ["toll", None, WW(k, "tolls", frac=0.9)], ["noentry", None, WW(k, "roads,", frac=0.95) if False else WW(k, "tolls", frac=0.9) + 0.55]])

@group("a_covid")
def s_covid(t, s0, s1):
    k = "a_covid"; sfset(); day(); c = CARS["ch"][PLACE["market"][0]]; s = PLACE["market"][1]; u = (t - s0) / (s1 - s0); p, d = along(c, s + 60 * u, -2, 15 + 9 * u); look(p, along(c, s + 70 + 60 * u, 0, 3)[0], PD(48))
    lk = WW(k, "lockdowns", frac=0.12); hf = WW(k, "half", frac=0.28); em = ease(t, lk - 0.2, hf); cars_state(t, lambda c_: 0.9, dens=0.12, near=tuple(p.xy), radius=700); traffic_state(0.0)
    tr = WW(k, "trusting", frac=0.6); lw = WW(k, "last", frac=0.66); BIG(t, f"-{50 * em:.0f}%", lk, WW(k, "old", frac=0.35) + 0.6, px=170, sub="world traffic, 2020", color="#ff5a4a"); ov("weeks", t0=WW(k, "old", frac=0.35) + 0.7, t1=s1, fade=ease(t, tr - 0.4, tr + 0.5), glow=ease(t, lw, lw + 0.5))

@group("b_light")
def s_light(t, s0, s1):
    """The lights of one real street: cars stop at every corner; retimed, the greens open one after another."""
    k = "b_light"; sfset("signals"); day(az=176.0, elev=33.0, sun=5.6, sun_rgb=(1.0, 0.88, 0.72), strength=0.30, night=0.12, fog=5200.0); gl = W2(k, ("green",), 0.30); stp = W2(k, ("stop",), 0.44); hp = W2(k, ("helps",), 0.52); rt = W2(k, ("retime", "re-time"), 0.58); th = W2(k, ("30", "thirty"), 0.86); TR = rt - 0.1
    SIG["red"] = {LJ, LJ + 2, LJ + 3, LJ + 5}; simulate(s0, s1 + 0.6, TR); c = CARS["ch"][SIG["ci"]]; J = SIG["J"]; sj = J[LJ][0]; p, d = along(c, sj - 31, -1.0, 2.9); r = V((d.y, -d.x, 0)); up = V((0, 0, 1))
    u = ease(t, s0 - 0.3, gl + 0.6); v = ease(t, gl + 0.3, hp + 0.4); w = ease(t, rt, s1 + 0.8); A_ = (p + d * 15 * u + up * 2.0 * u, along(c, sj + 10, 0, 4.2 + 1.0 * u)[0]); B_ = (along(c, sj - 52, -0.5, 40)[0], along(c, sj + 95, 0, 0)[0]); C_ = (along(c, sj + 6, 0, 52)[0], along(c, sj + 190, 0, 0)[0])
    P_ = [a.lerp(b, v).lerp(e, w) for a, b, e in zip(A_, B_, C_)]; look(P_[0], P_[1], PD(lerp(46, 44, v))); nr = tuple(along(c, sj + 120)[0].xy); signals_state(t, nr, 620); cars_state(t, spd_chain, near=nr, radius=620, skip={SIG["ci"], *[q[0] for q in SIG["X"]]})
    ids = {}; acc = 0.0
    for ri in c["ri"]: acc += GR["len"][ri]; ids[ri] = min((j for j, q in enumerate(J) if q[0] >= acc - 1), default=len(J))
    traffic_state(ease(t, gl + 0.9, stp), lambda ri: 0.9 if t >= TR + 0.32 * ids.get(ri, 0) + 0.5 else (0.3, 0.5)[ids.get(ri, 0) % 2], on_fn=lambda ri: 1.0 if ri in ids else 0.0, st=1.1)
    for i, l in enumerate(EX["siglight"]):   # the glow each lamp throws on its street
        j = LJ + i // 3; q = SIG["HP"][min(len(SIG["HP"]) - 1, 3 * j + i % 3)]; co = sig_col(j, t, SIG["T0"], SIG["TR"]); l.location = q - d * 0.7 + up * (0.27, 0, -0.27)[co]; l.data.color = ((1, 0.06, 0.02), (1, 0.5, 0.05), (0.05, 1, 0.45))[co]; l.data.energy = 55.0
    BIG(t, "GREEN LIGHT", gl - 0.05, stp + 0.5, px=120, sub="a Google project", color="#5ff08a"); BIG(t, "UP TO -30%", th - 0.2, s1, px=160, sub="stops, in Google's early numbers", color="#5ff08a")
LJ = 2

@group("a_scale")
def s_scale(t, s0, s1):
    k = "a_scale"; u = ease(t, s0 - 0.8, s1 + 0.5); globe(lerp(-104, -52, u), lerp(34, 26, u), math.exp(lerp(math.log(2.3), math.log(5.0), u)), fov=30); ob = WW(k, "one", frac=0.2); tw = WW(k, "two", frac=0.7)
    n = 10 ** 9 * ease(t, ob - 0.5, ob + 0.9); BIG(t, f"{int(n):,}" if n < 1e9 else "1,000,000,000+", ob - 0.5, tw - 0.15, px=130, sub="kilometers driven every day"); BIG(t, "220+", tw, s1, px=170, sub="countries and territories")

@group("q_wrong")
def s_wrong(t, s0, s1):
    j = WW("q_wrong", "wrong", frac=0.6); room(t, typed=ADDR, route=1.0, jam=ease(t, j - 0.4, j), eta=MIN if t < j else "31 min", pop=clamp((t - j) / 0.25) if t >= j else 1.0, late=t >= j, dist=trip_mi()); look_phone((0.35 if LAND else 0.33) - 0.03 * ease(t, s0, s1), dy=PY)

@group("a_wrong")
def s_crash(t, s0, s1):
    k = "a_wrong"; sfset("rep", "dots"); dusk(elev=12.0, night=0.4); hp = WW(k, "happens", frac=0.3) + 0.15; dr = WW(k, "drivers", frac=0.62); up_ = WW(k, "updates", frac=0.82)
    ci, s = PLACE["crash"]; c = CARS["ch"][ci]; X = crash_cars(); v = 24.0; w = t - hp
    if w < 0:   # still driving: the two cars come in one behind the other
        side = (0.5 - c["lanes"] / 2) * 3.4; A_, da = along(c, s + v * 1.12 * w, side); B_, db = along(c, s + 4.9 + v * 0.62 * w, side); X = [(A_.x, A_.y, A_.z, math.atan2(da.y, da.x), X[0][4], 1.5, 4), (B_.x, B_.y, B_.z, math.atan2(db.y, db.x), X[1][4], 7.0, 4)]
    elif w < 0.5:
        e = 1 - (1 - w / 0.5) ** 2; side = (0.5 - c["lanes"] / 2) * 3.4; B0, db = along(c, s + 4.9, side); a0 = math.atan2(db.y, db.x); b = X[1]; X[1] = (lerp(B0.x, b[0], e), lerp(B0.y, b[1], e), b[2], lerp(a0, b[3], e), *b[4:]); a_ = X[0]; X[0] = (*a_[:3], lerp(a0, a_[3], e), *a_[4:])
    rcars(X + queue_cars(t, hp + 1.6), t, haz=(0, 1) if w > 1.2 else ()); EX["cones"].set([])
    b = ease(t, hp + 1.8, s1); p0, d = along(c, s + 25, 3.0, 6.0); p2, _ = along(c, s + 170, 60, 170); g0 = along(c, s - 6, -1, 1)[0]; sh = 0.22 * math.exp(-w * 5) * math.sin(w * 60) if w > 0 else 0
    look(p0.lerp(p2, b) + V((0, 0, sh)), g0.lerp(along(c, s - 230)[0], b), PD(lerp(42, 44, b))); cars_state(t, lambda c_: 0.75, near=(g0.x, g0.y), radius=800, skip={ci})
    q = EX["last_r"] = [(x[0], x[1], x[2]) for x in queue_cars(t, hp + 1.6)]; on = ease(t, dr - 0.4, dr + 0.3)
    P = [p for p in q]; EX["dots"].set([(p[0], p[1], p[2] + 3) for p in P], None, [(0.7 * on * (1 + 1.6 * b),) * 3] * len(P), tile=[(1.0, 0.1, 0.05)] * len(P), fx=[(1, 0, 0)] * len(P)); EX["rings"].set([(p[0], p[1], p[2] + 3) for p in P], None, [(1 + 9 * ((t * 0.8 + i * 0.618) % 1),) * 3 for i in range(len(P))], tile=[(1.0, 0.2, 0.1)] * len(P), fx=[(on * (1 - (t * 0.8 + i * 0.618) % 1), 0, 0) for i in range(len(P))])
    ids = {ri for ri in c["ri"]}; traffic_state(ease(t, up_ - 0.8, up_), lambda ri: 0.14 if ri in ids else 0.9, on_fn=lambda ri: 1.0 if CJ["r"][ri]["c"].startswith("motorway") else 0.0, st=1.5)
    if w > 0: fill(t, hp, (255, 255, 255), 0.07)
    BIG(t, MIN, up_ - 0.6, up_ + 0.25, px=150); BIG(t, "31 min", up_ + 0.25, s1, px=170, color="#ff5a4a", sub="updated for everyone behind")

@group("a_end")
def s_end(t, s0, s1):
    k = "a_end"; ob = WW(k, "orbi", frac=0.8); m, y, w = WW(k, "millions", frac=0.33), WW(k, "years", frac=0.45), WW(k, "ai", frac=0.55); lg = WW(k, "lucky", frac=0.25)
    if t < lg + 0.5: room(t, typed=ADDR, route=1.0, eta=MIN, pop=1.0, dist=trip_mi()); look_phone((0.40 if LAND else 0.4) - 0.08 * ease(t, s0, lg + 0.5), dy=PY); return
    sfset("web", "dots"); dusk(elev=7.0, sun=4.0, strength=0.22, night=0.8); cam(t, [(lg + 0.5, (-520, -420, 260), (-60, 420, 60), 42), (ob, (-1050, -820, 520), (40, 520, 90), 42), (DUR, (-1300, -1050, 640), (80, 560, 150), 42)])
    cars_state(t, spd_chain, near=(-100, 250), radius=1900); traffic_state(ease(t, y - 0.3, y + 0.5), spd_rush, st=1.6); dots(ease(t, lg + 0.5, m + 0.2) * (1 - 0.75 * ease(t, y, y + 0.6)), size=3.0, up=4, spd=False)
    k_ = ease(t, w - 0.2, w + 1.6); web(k_, 60 * k_, 0, t, node=5, link=1.3); fill(t, lg + 0.5, (170, 220, 255), 0.18)
# ==== MAIN
def state(t):
    OV.clear()
    for m_ in BLINKS: m_.node_tree.nodes[m_["clock"]].outputs[0].default_value = t
    starts = [(0.0 if i == 0 else KT(k), fn) for i, (k, fn) in enumerate(GROUPS)]
    idx = 0
    for i, (s, fn) in enumerate(starts):
        if t >= s: idx = i
    s0 = starts[idx][0]; s1 = starts[idx + 1][0] if idx + 1 < len(starts) else DUR
    W_["dof"] = None
    CARS["inst"].o.hide_render = False; traffic_state(0.0)
    starts[idx][1](t, s0, s1)
    cd = W_["cam"].data; cd.dof.use_dof = W_["dof"] is not None
    if cd.dof.use_dof: cd.dof.focus_distance = (W_["cam"].location - W_["dof"]).length; cd.dof.aperture_fstop = 2.2
def dump_ov(t, path_):
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene; cam_ = W_["cam"]; bpy.context.view_layer.update()
    def pr(q):
        v = world_to_camera_view(sc, cam_, V(q)); return [v.x * BW, (1 - v.y) * BH, v.z]
    out = []
    for it in OV:
        it = dict(it)
        for k in ("p", "a", "b"):
            if k in it: it[k + "2"] = pr(it[k])
        if "pts" in it: it["pts2"] = [pr(q) for q in it["pts"]]
        out.append(it)
    json.dump({"t": t, "ov": out}, open(path_, "w"))
def render_to(path_, rs, samples):
    sc = bpy.context.scene; sc.render.resolution_percentage = int(rs * 100); sc.cycles.samples = samples; sc.render.filepath = path_
    bpy.ops.render.render(write_still=True)
def line_t(spec):
    if "@" in spec: k, u = spec.split("@"); return FR(k, float(u))
    if "+" in spec and not spec[0].isdigit(): k, d = spec.split("+"); return KT(k) + float(d)
    return float(spec)
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    import time as _tm; _t0 = _tm.time(); build(); build_extra(); print("build", round(_tm.time() - _t0, 1), "s")
    if cmd == "still":
        ts = [line_t(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
        tag = os.environ.get("TESTCAM", "")
        for t in ts:
            _t1 = _tm.time(); state(t); dump_ov(t, os.path.join(OUT, f"still_{t:06.2f}{tag}.json")); render_to(os.path.join(OUT, f"still_{t:06.2f}{tag}.png"), rs, smp); print("frame", round(_tm.time() - _t1, 1), "s")
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True); os.makedirs(os.path.join(OUT, "ov"), exist_ok=True)
        for f in range(a, b):
            state(f / FPS); dump_ov(f / FPS, os.path.join(OUT, "ov", f"{f:05d}.json")); render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, smp)
    elif cmd == "serve":   # builds once, then runs every job file dropped in argv[1] (stills while the shots are being tuned)
        import glob as _g, traceback; d = argv[1]; open(os.path.join(d, "ready"), "w").close()
        def _run(p):
            q = p[:-4]; os.rename(p, q + ".run"); log = open(q + ".log", "w"); globals()["log"] = log
            try: exec(compile(open(q + ".run").read(), q, "exec"), globals())
            except Exception: log.write(traceback.format_exc())
            log.close(); os.rename(q + ".run", q + ".done")
        while True:
            for _p in sorted(_g.glob(os.path.join(d, "*.job"))): _run(_p)
            _tm.sleep(0.2)
    elif cmd == "probe":
        exec(open(argv[1]).read())
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "maps.blend"))
