# "How does the internet work?" - built and rendered in Blender (bpy 5.3, Cycles). A man at his window watches a live game
# on his phone and asks silly questions; each answer is shown with the real thing: radio waves to a tower, glass threads
# under the street and the ocean, light pulses = ones and zeros, packets and routers, the stadium, 1969, the globe.
# Everything is made here in code from CC0 Poly Haven textures/HDRIs, Natural Earth (public domain) and MIT Rocketbox.
#   /tmp/bv/bin/python net.py still  t1,t2,...  [rs] [samples]   -> build/still_<t>.png
#   /tmp/bv/bin/python net.py frames a b        [rs] [samples]   -> build/frames/%05d.png
import bpy, bmesh, math, json, os, sys, random
from mathutils import Vector, Matrix, Euler, noise

ROOT = os.path.dirname(os.path.abspath(__file__))
A = lambda *p: os.path.join(ROOT, "assets", *p)
OUT = os.path.join(ROOT, "build"); os.makedirs(OUT, exist_ok=True)
FPS = float(os.environ.get("FILM_FPS", 35))   # the render workflow sets it from render.json
V = Vector
rnd = random.Random(7)
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def sm(x): x = clamp(x); return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k
def span(t, a, b): return clamp((t - a) / (b - a)) if b != a else float(t >= a)

# ---------------------------------------------------------------- the timeline (voice lines + word times)
LINES = json.load(open(os.path.join(ROOT, "vo/lines.json")))["lines"] if os.path.exists(os.path.join(ROOT, "vo/lines.json")) else []
WORDS = json.load(open(os.path.join(ROOT, "vo/words.json"))) if os.path.exists(os.path.join(ROOT, "vo/words.json")) else {}
if not LINES:   # before the voice exists: estimate each line from its words (2.6 words/s), so scenes can be built
    _at = 0.3
    for _l in json.load(open(os.path.join(ROOT, "script.json"))):
        _d = len(_l["text"].split()) / 2.6; LINES.append({"key": _l["key"], "text": _l["text"], "at": _at, "dur": _d}); _at += _d + 0.12 + _l.get("hold", 0)
    DUR = _at + 1.8
else: DUR = json.load(open(os.path.join(ROOT, "vo/lines.json")))["duration"]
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
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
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
    o.rotation_euler = (V(tgt) - V(loc)).to_track_quat("-Z", "Y").to_euler(); return o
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
def mat_val(m, v):
    if m and "val" in m: m.node_tree.nodes[m["val"]].outputs[0].default_value = v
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
def arms_down(arm):
    for sd in ("Bip01 L ", "Bip01 R "):
        aim(arm, sd + "UpperArm", sd + "Forearm", ((0.1 if "L" in sd else -0.1), 0.02, -1)); aim(arm, sd + "Forearm", sd + "Hand", (0.0, -0.15, -1))
def make_camera():
    cd = bpy.data.cameras.new("cam"); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL"; cd.clip_start = 0.01; cd.clip_end = 60000
    co = bpy.data.objects.new("cam", cd); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co; W_["cam"] = co
def look(p, g, fov=50):
    co = W_["cam"]; co.location = V(p); d = (V(g) - V(p)); dist = d.length; d.normalize()
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); co.data.angle = math.radians(fov)
    co.data.clip_start = max(2e-6, min(0.05, dist * 0.02)) if dist < 50 else dist * 0.002
    co.data.clip_end = max(60000.0, dist * 30.0)
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names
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

FU = {}

# ================================================================ STATION A: the room at the window, the street, the cell tower (real scale, metres)
STN = ["city", "fibre", "pack", "exch", "ocean", "globe", "stadium", "hist", "dc"]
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
def city_state(t, up=0.0, down=0.0, up_o=0.0, down_b=None, pulses=0.0, xray=0.0, screen="game", prog=0.0, radio=0.0):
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
def build():
    W_.clear(); reset_core(); make_camera()
    build_city(); build_fibre(); build_pack(); build_exch(); build_ocean(); build_globe(); build_stadium(); build_hist(); build_dc()
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type in ("ARMATURE", "PARTICLE_SYSTEM"): m.show_viewport = False
# ================================================================ the timeline: one function of t, beat by beat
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
def gcam(lat, lon, dist, fov, aim=(None, None), r_aim=1.0):
    p = ll(lat, lon, dist); g = ll(aim[0] if aim[0] is not None else lat, aim[1] if aim[1] is not None else lon, r_aim) if aim[0] is not None else GLB
    return p, g, fov
def blend_cam(a, b, u):
    u = sm(clamp(u)); return a[0].lerp(b[0], u), a[1].lerp(b[1], u), lerp(a[2], b[2], u)
OVS = (V((0.55, 9.6, 7.85)), V((0.85, 19.6, 8.2)), 52)   # over his right shoulder: phone, window, tower
def state(t):
    OV.clear()
    T = {l["key"]: l["at"] for l in LINES}; E = {l["key"]: l["at"] + l["dur"] for l in LINES}
    ph = HAND["phone_at"]; n, f, s_ = HAND["frame"]; C = CITY; ant = CI["ant_face"]
    tend = E["end"] + 1.5
    # reset per-frame bits
    PH["sim"].location = (0.0715 / 2 - 0.009, 0.0, 0.0); city_state(t)
    def city(**kw): show_only("city"); world(light=0.35); city_state(t, **kw)
    # ------------------------------------------------ q_why: his phone playing the live game
    if t < T["a_not"]:
        city(screen="game")
        phone_cam(t, 0, T["a_not"], 0.42, 0.26, 36)
        lab(t, PL(0.0, 0.03, 0.002), "a live game", 0.8, T["a_not"])
        lab(t, PL(-0.03, -0.06, 0.0), "your phone", 1.6, T["a_not"])
    # ------------------------------------------------ a_not: x-ray, no video inside; the video lives far away
    elif t < T["q_where"]:
        tm = W(("a_not"), "The") if True else T["a_not"] + 2.5
        if t < tm:
            xr = ease(t, T["a_not"] + 0.2, T["a_not"] + 1.0)
            city(screen="game", xray=xr); phone_cam(t, T["a_not"], tm, 0.26, 0.24, 36)
            lab(t, PL(0.012, 0.045, 0.001), "chips, battery... no video!", T["a_not"] + 0.9, tm, "#ff5a4d")
            fill(t, tm, (235, 245, 255), 0.3)
        else:
            show_only("dc"); world(light=0.12); dc_state(t, flow=1.0)
            D = DC; u = ease(t, tm, T["q_where"])
            look(V((0.2, -12.6 + 2.5 * u, 1.65)) + D, D + V((-0.2, 0, 1.3)), 62)
            lab(t, D + V((-1.0, -3.0, 1.4)), "the video lives here", tm + 0.3, T["q_where"])
            big(t, "a big computer, far away", tm + 0.2, T["q_where"], y=200, px=60)
            fill(t, T["q_where"], (235, 245, 255), 0.3)
    # ------------------------------------------------ q_where: up from the phone to over his shoulder: the window, the street, the tower
    elif t < T["a_radio"]:
        city(screen="game")
        u = ease(t, T["q_where"] + 0.2, T["a_radio"] + 0.3)
        pp = PL(0.0, -0.054, 0.30); pg = PL(0, 0.004, 0)
        p = pp.lerp(OVS[0], u); g = pg.lerp(OVS[1], u); look_up(p, g, lerp(34, OVS[2], u), f.lerp(V((0, 0, 1)), ease(u, 0.0, 0.35)))
        fill(t, T["q_where"], (235, 245, 255), 0.3)
        big(t, "where is it??", T["q_where"] + 0.5, T["a_radio"], y=240, px=84, color="#ffd34d")
        lab(t, CI["tower"] + V((0, 0, 3)), "?", T["q_where"] + 1.2, T["a_radio"], "#ffd34d")
    # ------------------------------------------------ a_radio: radio waves phone <-> tower
    elif t < T["a_street"]:
        city(screen="game", up=ease(t, T["a_radio"], T["a_radio"] + 0.8), radio=1.0); look(*OVS)
        lab(t, ph, "phone", T["a_radio"] + 0.3, T["a_street"]); lab(t, ant, "tower", T["a_radio"] + 0.6, T["a_street"])
        lab(t, ph.lerp(ant, 0.45), "radio waves: light we can't see", W("a_radio", "radio"), T["a_street"], "#5ec8ff")
    # ------------------------------------------------ a_street: out of the window, down the tower, under the street as light in glass
    elif t < T["a_ocean"]:
        city(screen="game", up=1.0, pulses=1.0)
        t0 = T["a_street"]; t1 = T["a_ocean"]
        p, g, fv = path(t, [(t0, OVS[0], OVS[1], OVS[2]), (t0 + 1.2, V((0.85, 11.4, 8.15)), V((3.0, 24.0, 7.0)), 52), (t0 + 2.6, V((2.2, 16.5, 6.2)), V((5.5, 27.0, 1.0)), 50), (t0 + 4.0, V((3.4, 23.2, 2.3)), V((6.0, 26.6, -0.45)), 50), (t1, V((3.7, 23.6, 1.7)), V((6.0, 26.6, -0.5)), 48)])
        look(p, g, fv)
        flow(t, CI["cable_pts"], T["a_street"] + 0.3, T["a_ocean"])
        flow(t, [V((-12, 26.5, -0.76)), V((20, 26.5, -0.76))], W("a_street", "under"), T["a_ocean"])
        lab(t, V((6.0, 26.5, -0.76)), "flashes of light in glass threads", W("a_street", "flashes"), T["a_ocean"], "#5ec8ff")
        lab(t, V((4.7, 25.5, 0.15)), "under the street", W("a_street", "under"), T["a_ocean"])
        fill(t, T["a_ocean"], (30, 120, 170), 0.35)
    # ------------------------------------------------ a_ocean: the cable on the sea floor
    elif t < T["a_fibre"]:
        show_only("ocean"); world(dark=1.0, light=1.0, dark_rgb=(0.2, 0.42, 0.62)); ocean_state(t, xray=0.0)
        O = OCN; u = span(t, T["a_ocean"], T["a_fibre"])
        k0 = (O + V((-2.2, -1.4, 0.9)), O + V((-0.6, 0, 0.05)), 50); k1 = (O + V((0.02, -0.16, 0.08)), O + V((0.08, 0, 0.012)), 40)
        look(*blend_cam(k0, k1, mono([0, 0.5, 1], [0, 0.25, 1], u)))
        lab(t, O + V((-1.2, 0, 0.02)), "a cable on the sea floor", T["a_ocean"] + 0.4, T["a_ocean"] + 3.5)
        lab(t, O + V((0.03, 0, 0.02)), "as thick as a garden hose", W("a_ocean", "garden"), T["a_fibre"])
        lab(t, OC["tips"][2], "glass threads", W("a_ocean", "garden") + 0.6, T["a_fibre"], "#5ec8ff")
        fill(t, T["a_fibre"], (225, 240, 255), 0.35)
    # ------------------------------------------------ a_fibre, q_fit, a_bits: one thread next to a hair, light on/off
    elif t < T["a_pack"]:
        show_only("fibre"); world(light=0.15)
        bits = ease(t, T["a_bits"], T["a_bits"] + 0.8); glow = ease(t, T["q_fit"], T["q_fit"] + 1.0)
        fibre_state(t, speed=lerp(40.0, 8.0, ease(t, T["q_fit"], T["a_bits"])), bits=bits, glow=1.0)
        F = FIB
        k0 = (F + V((-60, -120, 150)), F + V((-20, 16, -4)), 44); k1 = (F + V((-30, -70, 85)), F + V((10, 12, -2)), 44); k2 = (F + V((-10, -26, 30)), F + V((10, 5, 8)), 50)
        if t < T["q_fit"]: look_up(*blend_cam(k0, k1, span(t, T["a_fibre"], T["q_fit"])), V((1, 0, 0)))
        else: look_up(*blend_cam(k1, k2, span(t, T["q_fit"], T["a_bits"] + 0.5)), V((1, 0, 0)))
        lab(t, F + V((-150, -12.5, 0)), "one glass thread", T["a_fibre"] + 0.3, T["q_fit"])
        lab(t, F + V((-150, 30, -7.5)), "a human hair", W("a_fibre", "hair"), T["q_fit"], "#ffb070")
        lab(t, F + V((40, 0, 0)), "light", W("a_fibre", "Light"), T["q_fit"], "#5ec8ff")
        big(t, "around the Earth in 1/5 s", W("a_fibre", "circle"), T["q_fit"], y=210, px=62)
        big(t, "a whole video??", T["q_fit"] + 0.2, T["a_bits"], y=230, px=84, color="#ffd34d")
        big(t, "light ON = 1    light OFF = 0", W("a_bits", "Light"), T["a_pack"], y=210, px=58)
        fill(t, T["a_pack"], (240, 236, 225), 0.3)
    # ------------------------------------------------ a_pack: the video cut into packets, each with an address
    elif t < T["a_route"]:
        show_only("pack"); world(light=0.0, studio=1.0)
        cut = ease(t, T["a_pack"] + 0.3, T["a_pack"] + 1.4); wrap = span(t, W("a_pack", "packets"), W("a_pack", "address") + 0.6)
        fly = span(t, T["a_route"] - 1.2, T["a_route"] + 0.2)
        pack_state(t, cut, wrap, fly); P = PACK
        look(P + V((0.05 + 0.5 * sm(fly), -0.62, 0.95)), P + V((0.05 + 0.5 * sm(fly), 0.0, 0.06)), 50)
        lab(t, P + V((-0.24, 0.22, 0.12)), "one picture of the video", T["a_pack"] + 0.2, W("a_pack", "packets"))
        lab(t, P + V((0.12, -0.2, 0.02)), "packet = piece + address", W("a_pack", "address"), T["a_route"], "#ff5a4d")
        fill(t, T["a_route"], (230, 240, 255), 0.3)
    # ------------------------------------------------ a_route: a router reads the address and sends it on
    elif t < T["a_glue"]:
        show_only("exch"); world(light=0.1); exch_state(t, 1.0); X = EXC; R0 = EX["router"]
        u = span(t, T["a_route"], T["a_glue"])
        look(X + V((-1.4 + 0.8 * u, -2.4, 1.6)), R0 + V((0, -0.7, 1.15)), 58)
        lab(t, R0 + V((0, -0.52, 1.5)), "router", T["a_route"] + 0.3, T["a_glue"])
        lab(t, EX["in"][-1], "reads the address", W("a_route", "read"), T["a_glue"], "#ff5a4d")
        lab(t, EX["outs"][0][-1], "to your phone", W("a_route", "send"), T["a_glue"], "#5ec8ff")
        big(t, "like a post office", W("a_route", "like"), T["a_glue"], y=210, px=64)
        fill(t, T["a_glue"], (240, 236, 225), 0.3)
    # ------------------------------------------------ a_glue: the pieces come back together, in order -> plays
    elif t < T["q_updown"]:
        tm = W("a_glue", "And")
        if t < tm:
            show_only("pack"); world(light=0.0, studio=1.0); u = span(t, T["a_glue"], tm)
            pack_state(t, 1 - ease(u, 0.55, 1.0), 1 - span(u, 0.15, 0.6), 1 - ease(u, 0.0, 0.25)); P = PACK
            look(P + V((0.05, -0.62, 0.95)), P + V((0.05, 0.0, 0.06)), 50)
            lab(t, P + V((0.0, 0.0, 0.12)), "back together, in order", T["a_glue"] + 0.8, tm, "#5ec8ff")
            fill(t, tm, (235, 245, 255), 0.3)
        else:
            city(screen="game", down=1.0); phone_cam(t, tm, T["q_updown"], 0.3, 0.28, 36)
            big(t, "it plays!", tm + 0.1, T["q_updown"], y=200, px=80, color="#7dffa0")
    # ------------------------------------------------ q_updown, a_down: down = to you, up = from you
    elif t < T["a_stream"]:
        tm = W("a_down", "Upload")
        if t < T["a_down"]:
            city(screen="game"); phone_cam(t, T["q_updown"], T["a_down"], 0.28, 0.32, 36)
            big(t, "download?  upload?", T["q_updown"] + 0.2, T["a_down"], y=230, px=74, color="#ffd34d")
        elif t < tm:
            city(screen="game", down=1.0); look(*OVS)
            arrow(t, ant + V((0, -3, -2)), ph + V((0, 3, 2)), "DOWNLOAD: coming to you", T["a_down"] + 0.2, tm, "#5ec8ff")
        else:
            prog = span(t, tm, T["a_stream"])
            city(screen="send", up_o=1.0, prog=prog); phone_cam(t, tm, T["a_stream"], 0.34, 0.30, 38)
            arrow(t, PL(0, 0.0, 0.01), PL(0.0, 0.16, 0.12), "UPLOAD: going out", tm + 0.1, T["a_stream"], "#ffa040")
    # ------------------------------------------------ a_stream: watching = downloading just ahead
    elif t < T["q_live"]:
        city(screen="game", down=1.0); phone_cam(t, T["a_stream"], T["q_live"], 0.22, 0.17, 34, dy=0.02)
        yb = 0.147 * (0.5 - 705 / 1480)
        lab(t, PL(-0.0715 / 2 + 0.0715 * 0.48, yb, 0.0), "already downloaded", T["a_stream"] + 0.8, T["q_live"], "#c8c8d0")
        lab(t, PL(-0.0715 / 2 + 0.0715 * 0.4, yb, 0.0), "playing now", T["a_stream"] + 1.4, T["q_live"], "#ff5a4d")
        fill(t, T["q_live"], (20, 30, 60), 0.35)
    # ------------------------------------------------ q_live, a_live, a_push: the goal, live
    elif t < W("a_push", "millions"):
        show_only("stadium"); world(light=0.0, dark=1.0); S = STD
        shot = None if t < W("a_push", "goal") - 0.4 else span(t, W("a_push", "goal") - 0.4, W("a_push", "goal") + 1.4)
        cheer = ease(t, W("a_push", "goal") + 0.4, W("a_push", "goal") + 1.0)
        stadium_state(t, shot=shot, up=1.0 if t >= T["a_live"] else 0.0, cheer=cheer)
        C0 = SD["tvcam"]
        if t < T["a_live"]:
            look(*blend_cam((S + V((40, -75, 38)), S + V((-12, 0, 0)), 58), (S + V((20, -62, 26)), S + V((-25, -5, 0)), 56), span(t, T["q_live"], T["a_live"])))
            big(t, "the second it happens?", T["q_live"] + 0.2, T["a_live"], y=230, px=70, color="#ffd34d")
        elif t < T["a_push"]:
            look(*blend_cam((S + V((-44.6, -40.4, 2.4)), C0 + V((0.2, 0, 0)), 50), (S + V((-45.6, -40.6, 2.2)), C0 + V((-0.6, -0.6, -0.5)), 58), ease(t, T["a_live"] + 1.6, T["a_push"])))
            lab(t, C0, "the camera", T["a_live"] + 0.3, T["a_push"]); lab(t, polyline_at(SD["up_path"], 0.55)[0], "uploads it, piece by piece", W("a_live", "piece"), T["a_push"], "#ffa040")
        else:
            look(S + V((-58.5, -4.5, 1.9)), S + V((-46, 3.0, 0.9)), 50)
            lab(t, SD["ball"].location, "GOAL!", W("a_push", "goal") + 0.4, W("a_push", "millions"), "#7dffa0")
            fill(t, W("a_push", "millions"), (235, 245, 255), 0.3)
    # ------------------------------------------------ a_push (rest): millions of phones light up at once
    elif t < T["q_who"]:
        show_only("globe"); world(light=0.0, dark=1.0)
        u = span(t, W("a_push", "millions"), T["q_who"])
        globe_state(t, cables=1.0, flow=1.0, cities=0.5, phones=ease(t, W("a_push", "millions"), W("a_push", "millions") + 1.6), src=(51.5, -0.1))
        look(*blend_cam(gcam(45, 5, 3.2, 40, (45, 5)), gcam(35, 5, 3.6, 46, (35, 5)), u))
        big(t, "millions of phones, at the same time", W("a_push", "millions"), T["q_who"], y=200, px=54)
        fill(t, T["q_who"], (240, 232, 210), 0.3)
    # ------------------------------------------------ q_who, a_1969: four computers in America
    elif t < T["a_lo"]:
        if t < T["a_1969"]:
            show_only("hist"); world(light=0.02, dark=1.0); hist_state(t); H = HIS
            look(H + V((0.8, -2.8, 1.75)), H + V((-1.6, 2.3, 1.0)), 56)
            big(t, "who made it?? why??", T["q_who"] + 0.2, T["a_1969"], y=230, px=74, color="#ffd34d")
        else:
            show_only("globe"); world(light=0.0, dark=1.0); u = span(t, T["a_1969"], T["a_lo"])
            globe_state(t, cables=0.0, arpa=ease(t, T["a_1969"] + 0.8, T["a_1969"] + 1.8))
            look(*blend_cam(gcam(36, -112, 2.6, 42, (36, -112)), gcam(37, -118, 1.32, 40, (36.4, -118.5)), mono([0, 0.6, 1], [0, 0.85, 1], u)))
            for k, nm in (("UCLA", "UCLA"), ("SRI", "SRI"), ("UCSB", "UCSB"), ("UTAH", "Utah")): lab(t, GL["arpa"][k], nm, W("a_1969", "four"), T["a_lo"], "#ff5a4d")
            big(t, "1969", T["a_1969"] + 0.2, T["a_lo"], y=180, px=120)
            fill(t, T["a_lo"], (240, 232, 210), 0.3)
    # ------------------------------------------------ a_lo: "LO" then crash
    elif t < T["a_rules"]:
        show_only("hist"); world(light=0.02, dark=1.0); H = HIS; T0 = HS["tty"]
        tl, to = W("a_lo", "login") + 0.9, W("a_lo", "computer")
        printed = "" if t < tl else "L" if t < tl + 0.7 else "LO"; alarm = (0.5 + 0.5 * math.sin(t * 14)) * ease(t, to, to + 0.2)
        hist_state(t, printed, alarm)
        u = span(t, T["a_lo"], T["a_rules"])
        look(*blend_cam((T0 + V((0.1, -0.75, 1.6)), T0 + V((0, 0.12, 1.08)), 36), (H + V((-1.2, -0.6, 1.65)), H + V((-2.0, 2.3, 1.35)), 46), ease(t, to - 0.3, to + 0.8)))
        lab(t, T0 + V((0.06, 0.14, 1.16)), "L ... O ...", tl, to, "#ffd34d")
        lab(t, HS["imp"] + V((0.22, -0.37, 1.7)), "CRASH!", to + 0.2, T["a_rules"], "#ff5a4d")
        fill(t, T["a_rules"], (240, 232, 210), 0.3)
    # ------------------------------------------------ a_rules: 1974, the shared rules
    elif t < T["a_web"]:
        show_only("hist"); world(light=0.02, dark=1.0); hist_state(t); D0 = HS["desk"]; dp = HS["doc"]
        u = span(t, T["a_rules"], T["a_web"])
        look(*blend_cam((dp + V((0.1, -0.6, 0.5)), dp + V((0, 0.02, 0)), 40), (dp + V((0.02, -0.18, 0.3)), dp + V((0, 0.04, 0)), 40), u))
        big(t, "1974", T["a_rules"] + 0.2, T["a_web"], y=180, px=120)
        lab(t, dp + V((0, 0.1, 0)), "the rules (TCP/IP)", W("a_rules", "rules"), T["a_web"], "#5ec8ff")
    # ------------------------------------------------ a_web: 1989, websites, free for everyone
    elif t < T["a_nobody"]:
        show_only("hist"); world(light=0.02, dark=1.0); hist_state(t); W0 = HS["pc"]
        u = span(t, T["a_web"], T["a_nobody"])
        look(*blend_cam((W0 + V((-0.4, -1.1, 0.6)), W0 + V((0, 0, 0.3)), 40), (W0 + V((0, -0.55, 0.38)), W0 + V((0, 0, 0.33)), 40), u))
        big(t, "1989", T["a_web"] + 0.2, T["a_nobody"], y=180, px=120)
        lab(t, W0 + V((0, -0.08, 0.33)), "the first websites", W("a_web", "websites"), T["a_nobody"], "#5ec8ff")
        big(t, "free for everyone", W("a_web", "free"), T["a_nobody"], y=1480, px=64, color="#7dffa0")
        fill(t, T["a_nobody"], (20, 30, 60), 0.3)
    # ------------------------------------------------ a_nobody: thousands of networks, nobody owns it
    elif t < T["q_built"]:
        show_only("globe"); world(light=0.0, dark=1.0); u = span(t, T["a_nobody"], T["q_built"])
        globe_state(t, cables=1.0, flow=1.0, net=ease(t, T["a_nobody"] + 0.3, T["a_nobody"] + 1.5), cities=1.0)
        look(*blend_cam(gcam(30, -20, 3.4, 44, (30, -20)), gcam(25, 10, 3.6, 44, (25, 10)), u))
        big(t, "nobody owns it", T["a_nobody"] + 0.2, W("a_nobody", "thousands"), y=200, px=74)
        big(t, "thousands of networks, helping each other", W("a_nobody", "thousands"), T["q_built"], y=200, px=50)
        fill(t, T["q_built"], (235, 245, 255), 0.3)
    # ------------------------------------------------ q_built, a_radio2: a radio inside; but cables and ships cost a lot
    elif t < T["a_ticket"]:
        tm = W("a_radio2", "But")
        if t < tm:
            xr = ease(t, T["a_radio2"], T["a_radio2"] + 0.8)
            city(screen="game", xray=xr, radio=xr); phone_cam(t, T["q_built"], tm, 0.3, 0.2, 36, dy=0.02)
            big(t, "internet already inside?", T["q_built"] + 0.2, T["a_radio2"], y=230, px=70, color="#ffd34d")
            lab(t, PL(-0.012, 0.04, 0.001), "a radio inside", T["a_radio2"] + 0.6, tm, "#5ec8ff")
            fill(t, tm, (30, 120, 170), 0.3)
        else:
            show_only("ocean"); world(dark=1.0, light=1.0, dark_rgb=(0.2, 0.42, 0.62)); ocean_state(t); O = OCN; u = span(t, tm, T["a_ticket"])
            look(*blend_cam((O + V((-49, 3, 4.0)), O + V((-46, 26, 12.5)), 68), (O + V((-48, 5, 5.0)), O + V((-45, 26, 14)), 68), u))
            lab(t, OC["ship"] + V((-52, 0, -3)), "a cable ship", tm + 0.3, T["a_ticket"])
            lab(t, OC["lay"][6], "laying the cable", tm + 0.9, T["a_ticket"], "#5ec8ff")
            big(t, "costs lots of money", W("a_radio2", "cost"), T["a_ticket"], y=200, px=66, color="#ffd34d")
            fill(t, T["a_ticket"], (235, 245, 255), 0.3)
    # ------------------------------------------------ a_ticket: the SIM card and Wi-Fi are your ticket
    elif t < T["q_need"]:
        tw = W("a_ticket", "ticket")
        PH["sim"].location = (0.0715 / 2 - 0.009 + 0.03 * ease(t, T["a_ticket"] - 0.2, T["a_ticket"] + 0.6), 0.0, 0.0)
        city(screen="game", xray=0.6 * (1 - ease(t, tw, tw + 0.6)))
        for o in PH["inner"]: o.hide_render = o is not PH["sim"] and True
        PH["sim"].hide_render = False
        rr = CI["router"]
        if t < tw: phone_cam(t, T["a_ticket"], tw, 0.3, 0.28, 36, dx=0.022)
        else:
            u = span(t, tw, T["q_need"]); look(*blend_cam((PL(0.0, -0.04, 0.24), ph, 36), (rr + V((-0.55, -0.6, 0.35)), rr, 40), ease(u, 0, 0.45)))
        lab(t, PL(0.0715 / 2 - 0.006 + 0.03 * ease(t, T["a_ticket"] - 0.2, T["a_ticket"] + 0.6), 0.0, 0.0), "SIM card = your ticket", T["a_ticket"] + 0.3, tw + 0.3, "#ffd34d")
        lab(t, rr + V((0, 0, 0.03)), "Wi-Fi = a ticket too", tw + 0.5, T["q_need"], "#5ec8ff")
        big(t, "you pay the companies that built them", W("a_ticket", "You"), T["q_need"], y=1500, px=46)
    # ------------------------------------------------ q_need: why do we need it at all? (the room, wide)
    elif t < T["a_need"]:
        city(screen="game")
        look(*blend_cam((C + V((-2.4, 7.4, 8.4)), ph + V((0, 0.2, 0)), 58), (C + V((-2.5, 7.3, 8.5)), ph + V((-0.5, 0.0, 0.1)), 62), span(t, T["q_need"], T["a_need"])))
        big(t, "why do we need it AT ALL?", T["q_need"] + 0.2, T["a_need"], y=230, px=66, color="#ffd34d")
        fill(t, T["a_need"], (235, 245, 255), 0.3)
    # ------------------------------------------------ a_need: what you want lives on other computers
    elif t < T["end"]:
        show_only("dc"); world(light=0.12); dc_state(t, flow=1.0); D = DC; u = span(t, T["a_need"], T["end"])
        look(*blend_cam((D + V((0.2, -12.6, 1.65)), D + V((-0.2, 0, 1.3)), 62), (D + V((0.55, -9.6, 1.6)), D + V((-1.0, -8.0, 1.55)), 48), ease(u, 0.3, 1.0)))
        lab(t, D + V((1.0, -4.0, 1.4)), "videos, games, messages", T["a_need"] + 0.4, T["end"])
        fill(t, T["end"], (235, 245, 255), 0.3)
    # ------------------------------------------------ end: light under the ocean, around the world, in under a second
    else:
        show_only("globe"); world(light=0.0, dark=1.0); u = span(t, T["end"], tend)
        R = GL["routes"][1]; race = (R, span(t, T["end"] + 0.4, E["end"] - 0.2))
        globe_state(t, cables=1.0, flow=1.0, net=0.4, cities=1.0, race=race)
        look(*blend_cam(gcam(48, -40, 2.4, 44, (42, -38)), gcam(40, -40, 3.8, 44, (40, -40)), u))
        big(t, "less than 1 second", W("end", "less"), tend, y=200, px=76, color="#7dffa0")
# ================================================================ STATION B: one glass fibre next to a hair (1 unit = 10 micrometres)
FIB = V((0, 6000, 0)); FB = {}
BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0]
SLOT = 6.0   # one bit = 6 units along the core (shown; real bits at 100 Gbit/s are ~2 mm long)
def hair_mat():
    m = bpy.data.materials.new("hair"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.22, 0.13, 0.07, 1); b.inputs["Roughness"].default_value = 0.35; b.inputs["Coat Weight"].default_value = 0.4
    b.inputs["Subsurface Weight"].default_value = 0.3; b.inputs["Subsurface Radius"].default_value = (0.8, 0.4, 0.2); b.inputs["Subsurface Scale"].default_value = 2.0
    tc = N.new("ShaderNodeTexCoord"); wv = N.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "X"; wv.inputs["Scale"].default_value = 0.012
    wv.inputs["Distortion"].default_value = 3.0; wv.inputs["Detail"].default_value = 4; L.new(tc.outputs["Object"], wv.inputs["Vector"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.5; L.new(wv.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def build_fibre():
    cl = coll("fibre"); F = FIB
    coat = flat("f_coat", (0.05, 0.25, 0.85), 0.3); coat.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.6
    glass_m = glass("f_glass", (0.95, 0.98, 1.0), 0.02, 1.46)
    core_m = emit("f_core", (0.25, 0.55, 1.0), 0.6); FB["core_m"] = core_m
    # the fibre along x: coloured coating (250 um), stripped in the middle to show the bare glass (125 um) and its core (9 um)
    cyl("f_coat", F + V((-600, 0, 0)), F + V((-40, 0, 0)), 12.5, coat, cl, 64); cyl("f_coat", F + V((70, 0, 0)), F + V((600, 0, 0)), 12.5, coat, cl, 64)
    cyl("f_clad", F + V((-60, 0, 0)), F + V((90, 0, 0)), 6.25, glass_m, cl, 64)
    cyl("f_core", F + V((-600, 0, 0)), F + V((600, 0, 0)), 0.45, core_m, cl, 16)
    # a human hair beside it (~100 um), for size
    FB["hair"] = cyl("f_hair", F + V((-600, 26, -7.5)), F + V((600, 34, -7.5)), 5.0, hair_mat(), cl, 48)
    # the desk under them (a slightly rough dark board), soft light
    box("f_desk", F + V((0, 0, -13.5)), (3000, 3000, 2), flat("f_desk_m", (0.06, 0.065, 0.075), 0.55), cl)
    area_light("f_key", F + V((-60, -120, 160)), F, 120, 9.0e5, (1.0, 0.97, 0.92), cl); area_light("f_rim", F + V((80, 140, 60)), F, 80, 3.0e5, (0.6, 0.75, 1.0), cl)
    # light pulses in the core (bit = 1) and the ones and zeros floating above
    pul = cyl("f_pulse_src", (0, 0, -SLOT * 0.36), (0, 0, SLOT * 0.36), 0.5, emit("f_pulse", (0.2, 0.6, 1.0), 14.0), cl, 16)
    FB["pulses"] = Inst("f_pulses", pul, 120, cl)
    glow = sphere("f_glow_src", (0, 0, 0), 1.0, plasma_mat("f_glow", (0.3, 0.6, 1.0)), cl, 24, 12); glow.data.transform(Matrix.Diagonal((1.6, 1.6, SLOT * 0.45, 1.0))); FB["glow"] = Inst("f_glows", glow, 120, cl)
    mat_val(bpy.data.materials["f_glow"], 0.0)
    one_m = emit("f_one", (1.0, 0.85, 0.3), 3.0); zero_m = emit("f_zero", (0.55, 0.6, 0.7), 1.6); FB["d1"], FB["d0"] = [], []
    for k in range(24):
        rt = V((0, -0.707, -0.707)); upv = V((1, 0, 0)); nv = V((0, -0.707, 0.707)); eu = Matrix((rt, upv, nv)).transposed().to_euler()
        FB["d1"].append(text3d("1", F, eu, 5.0, one_m, cl, font=FONT)); FB["d0"].append(text3d("0", F, eu, 5.0, zero_m, cl, font=FONT))
def fibre_state(t, speed=10.0, bits=0.0, glow=0.0):
    """Pulses run along +x; bits 0..1 shows the digits above each slot."""
    F = FIB; off = (t * speed) % (SLOT * len(BITS)); P, G, R = [], [], []; FB["hair"].hide_render = bits > 0
    rot = tuple(V((0, 0, 1)).rotation_difference(V((1, 0, 0))).to_euler())
    for k in range(-60, 60):
        idx = k % len(BITS); x = k * SLOT + off
        if BITS[idx]: P.append(F + V((x, 0, 0))); R.append(rot)
    FB["pulses"].set(P, R, [(1, 1, 1)] * len(P)); FB["glow"].set(P if glow > 0 else [], R if glow > 0 else None, [(1, 1, 1)] * (len(P) if glow > 0 else 0))
    mat_val(bpy.data.materials["f_glow"], 1.4 * glow)
    used = {0: 0, 1: 0}
    for o in FB["d1"] + FB["d0"]: o.hide_render = True
    if bits > 0:
        for k in range(-24, 24):
            x = k * SLOT + off; idx = k % len(BITS); b_ = BITS[idx]
            if abs(x) > 120 or used[b_] >= 24: continue
            o = FB["d%d" % b_][used[b_]]; used[b_] += 1; o.hide_render = False; s_ = sm(bits)
            o.location = F + V((x, 8.0, 9.0 + 3.0 * (1 - s_))); o.scale = (s_, s_, s_)

# ================================================================ STATION C: the video cut into packets (a studio table, real scale)
PACK = V((0, 9000, 0)); PA = {}
NTX, NTY = 4, 3
def envelope(name, k, cl):
    """A paper envelope 20 x 12 cm with its flap, a red 'To:' label and its number."""
    root = bpy.data.objects.new(name, None); cl.objects.link(root)
    paper = PA.setdefault("paper", flat("paper", (0.93, 0.92, 0.88), 0.7)); ink = PA.setdefault("ink", flat("ink", (0.75, 0.08, 0.06), 0.5))
    ink2 = PA.setdefault("ink2", flat("ink2", (0.08, 0.09, 0.12), 0.5))
    b = box(name + "_b", (0, 0, 0), (0.2, 0.12, 0.004), paper, cl, 0.001); b.parent = root
    fl = mesh_obj(name + "_flap", [(-0.1, 0.06, 0.0021), (0.1, 0.06, 0.0021), (0, 0.005, 0.0021)], [(0, 2, 1)], flat("flap", (0.86, 0.85, 0.8), 0.7), coll=cl); fl.parent = root
    t1 = text3d("To: your phone", (0.035, -0.03, 0.0025), (0, 0, 0), 0.016, ink, cl, font=FONT); t1.parent = root
    t2 = text3d(f"#{k + 1}", (-0.07, -0.032, 0.0025), (0, 0, 0), 0.026, ink2, cl, font=FONT); t2.parent = root
    return root
def build_pack():
    cl = coll("pack"); P = PACK
    box("pk_table", P + V((0, 0, -0.03)), (4, 3, 0.06), pbr("pk_wood", "laminate_floor_02", 1.0, tint=(0.35, 0.25, 0.18)), cl)
    # the video frame (the same game the phone plays) as a card cut into 4 x 3 tiles
    img = PH["imgs"]["game"]; PA["tiles"] = []
    W, H = 0.64, 0.36
    for j in range(NTY):
        for i in range(NTX):
            m = bpy.data.materials.new(f"tile{i}{j}"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
            tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); L.new(tc.outputs["UV"], mp.inputs["Vector"])
            # map this tile to its part of the broadcast picture (the video area of the screen image: v 0.52..0.80)
            mp.inputs["Scale"].default_value = (1 / NTX, 0.275 / NTY, 1); mp.inputs["Location"].default_value = (i / NTX, 0.524 + 0.275 * j / NTY, 0)
            tx = N.new("ShaderNodeTexImage"); tx.image = img; L.new(mp.outputs["Vector"], tx.inputs["Vector"]); L.new(tx.outputs["Color"], b.inputs["Base Color"])
            L.new(tx.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 0.5; b.inputs["Roughness"].default_value = 0.3
            o = rrect_plane(f"tile{i}{j}", W / NTX * 0.98, H / NTY * 0.98, 0.003, m, cl); o.rotation_mode = "XYZ"
            box(f"tile_back{i}{j}", (0, 0, -0.002), (W / NTX * 0.98, H / NTY * 0.98, 0.004), flat("tile_card", (0.9, 0.9, 0.9), 0.6), cl).parent = o
            PA["tiles"].append((o, i, j))
    PA["env"] = [envelope(f"env{k}", k, cl) for k in range(NTX * NTY)]
    area_light("pk_key", P + V((-1.2, -1.5, 2.2)), P, 2.5, 900, (1.0, 0.96, 0.9), cl); area_light("pk_fill", P + V((1.5, -0.5, 1.2)), P, 2.0, 300, (0.8, 0.88, 1.0), cl)
def pack_state(t, cut, wrap, fly):
    """cut 0..1: the frame splits into tiles; wrap 0..1: each tile drops into its envelope, which closes and gets its
    label; fly 0..1: the envelopes leave to the right, in a line."""
    P = PACK; W, H = 0.64, 0.36
    for k, (o, i, j) in enumerate(PA["tiles"]):
        home = P + V(((i + 0.5) / NTX * W - W / 2, (j + 0.5) / NTY * H - H / 2 + 0.05, 0.12))
        spread = P + V(((i - 1.5) * 0.24, (j - 1) * 0.17 + 0.05, 0.12 + 0.02 * k / 12))
        q = home.lerp(spread, sm(cut)); e_at = P + V(((i - 1.5) * 0.24, (j - 1) * 0.17 - 0.02, 0.01))
        u = clamp(wrap * 1.6 - k * 0.05)
        o.location = q.lerp(e_at + V((0, 0, 0.012)), sm(u)); s_ = 1 - 0.35 * sm(u); o.scale = (s_, s_, 1); o.hide_render = u >= 0.98
        o.rotation_euler = (math.radians(-8) * sm(cut) * (1 - sm(u)), 0, 0)
        env = PA["env"][k]; ev = clamp(wrap * 3 - 0.2)
        line = P + V((0.9 + (fly * 3.0) - k * 0.24, -0.45, 0.1)) if fly > 0 else None
        pe = e_at if not line else e_at.lerp(line, sm(clamp(fly * 2.5 - k * 0.08)))
        env.location = pe; env.hide_render = ev <= 0; sc_ = sm(ev); env.scale = (sc_, sc_, sc_)

# ================================================================ STATION D: the exchange - a router passing packets on (real scale)
EXC = V((6000, 0, 0)); EX = {}
def build_exch():
    cl = coll("exch"); X = EXC; g = random.Random(12)
    box("ex_floor", X + V((0, 0, -0.05)), (14, 12, 0.1), flat("ex_floor_m", (0.2, 0.21, 0.23), 0.25), cl); box("ex_ceil", X + V((0, 0, 3.3)), (14, 12, 0.1), flat("ex_ceil_m", (0.1, 0.1, 0.11), 0.6), cl)
    box("ex_back", X + V((0, 3.2, 1.6)), (14, 0.1, 3.2), flat("ex_wall", (0.35, 0.37, 0.4), 0.8), cl)
    rack_m = flat("ex_rack", (0.05, 0.05, 0.06), 0.35, 0.6); card = flat("ex_card", (0.18, 0.19, 0.21), 0.4, 0.7)
    led = emit("ex_led", (0.2, 1.0, 0.4), 6.0); led2 = emit("ex_led2", (1.0, 0.7, 0.15), 6.0); yel = flat("ex_patch", (0.95, 0.8, 0.05), 0.45)
    for x in (-4.2, -3.6, -3.0, -2.4, -1.2, 1.2, 2.4, 3.0, 3.6, 4.2):
        box("ex_rk", X + V((x, 2.6, 1.0)), (0.6, 1.0, 2.0), rack_m, cl, 0.01)
        for k in range(14): box("ex_led", X + V((x + g.uniform(-0.25, 0.25), 2.09, 0.2 + k * 0.13)), (0.008, 0.004, 0.006), led if g.random() < 0.7 else led2, cl)
    # the router: a 1.0 m chassis of line cards, each with rows of ports and blinking lights, yellow fibre patch cords
    R0 = X + V((0, 2.6, 0)); EX["router"] = R0
    box("ex_chassis", R0 + V((0, 0, 0.9)), (0.6, 1.0, 1.8), rack_m, cl, 0.01)
    for k in range(8):
        z = 0.35 + k * 0.16; box("ex_card", R0 + V((0, -0.51, z)), (0.56, 0.02, 0.13), card, cl, 0.003)
        for p in range(10):
            x = -0.24 + p * 0.053; box("ex_port", R0 + V((x, -0.522, z + 0.02)), (0.03, 0.006, 0.02), flat("ex_port_m", (0.02, 0.02, 0.02), 0.5), cl)
            box("ex_pled", R0 + V((x + 0.012, -0.523, z - 0.035)), (0.006, 0.004, 0.004), led if g.random() < 0.8 else led2, cl)
            if g.random() < 0.55:
                a_ = R0 + V((x, -0.53, z + 0.02)); b_ = R0 + V((x * 1.4 + g.uniform(-0.1, 0.1), -0.75, z - 0.2 - g.uniform(0.1, 0.3)))
                cyl("ex_cord", a_, b_, 0.0025, yel, cl, 6)
    box("ex_label", R0 + V((0, -0.522, 1.72)), (0.3, 0.004, 0.05), emit("ex_lab", (0.8, 0.9, 1.0), 1.0), cl)
    # the paths packets take: one in from the left, three out (to other routers), drawn as glowing tracks
    EX["in"] = [X + V((-4.0, 0.0, 1.2)), R0 + V((-0.25, -0.9, 1.2)), R0 + V((0, -0.62, 1.2))]
    EX["outs"] = [[R0 + V((0, -0.62, 1.2)), R0 + V((0.3, -0.9, 1.6)), X + V((4.0, -0.2, 2.2))],
                  [R0 + V((0, -0.62, 1.2)), R0 + V((0.35, -0.9, 1.2)), X + V((4.0, -0.6, 1.2))],
                  [R0 + V((0, -0.62, 1.2)), R0 + V((0.3, -0.9, 0.8)), X + V((4.0, -0.2, 0.25))]]
    trk = emit("ex_track", (0.3, 0.65, 1.0), 0.0); EX["trk"] = trk
    for P_ in [EX["in"]] + EX["outs"]:
        for a_, b_ in zip(P_, P_[1:]): cyl("ex_trk", a_, b_, 0.008, trk, cl, 8)
    EX["env"] = []
    for k in range(9):
        e = envelope(f"ex_env{k}", k, cl); e.scale = (0.8, 0.8, 0.8); EX["env"].append(e)
    area_light("ex_key", X + V((-1.5, -1.5, 3.1)), X + V((0, 2, 1)), 1.5, 260, (0.9, 0.95, 1.0), cl); area_light("ex_fill", X + V((2, -1.0, 3.1)), X + V((0, 2, 1)), 1.0, 90, (0.7, 0.8, 1.0), cl)
def exch_state(t, flow):
    """Envelopes come in, stop at the router (its address read), leave by the track their address picks."""
    EX["trk"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 2.5 * flow
    for k, e in enumerate(EX["env"]):
        u = (t * 0.32 + k / 9) % 1.0; e.hide_render = flow <= 0
        dest = k % 3
        if u < 0.45: p, d = polyline_at(EX["in"], u / 0.45)
        elif u < 0.55: p, d = EX["in"][-1], V((1, 0, 0))
        else: p, d = polyline_at(EX["outs"][dest], (u - 0.55) / 0.45)
        e.location = p + V((0, -0.05, 0.08)); e.rotation_euler = (math.radians(70), 0, 0)
        f_ = clamp(u / 0.06) * clamp((1 - u) / 0.06); e.scale = (0.8 * f_,) * 3

# ================================================================ STATION E: the sea floor and the cable (1 unit = 1 m)
OCN = V((0, -6000, 0)); OC = {}
def sand_mat():
    m = bpy.data.materials.new("o_sand"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3.0; nz.inputs["Detail"].default_value = 8
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].color = (0.3, 0.24, 0.14, 1); cr.color_ramp.elements[1].color = (0.55, 0.46, 0.3, 1)
    L.new(nz.outputs["Fac"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.95
    wv = N.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 1.6; wv.inputs["Distortion"].default_value = 6; wv.inputs["Detail"].default_value = 3; L.new(tc.outputs["Object"], wv.inputs["Vector"])
    nz2 = N.new("ShaderNodeTexNoise"); nz2.inputs["Scale"].default_value = 90; L.new(tc.outputs["Object"], nz2.inputs["Vector"])
    ad = N.new("ShaderNodeMath"); ad.operation = "ADD"; L.new(wv.outputs["Fac"], ad.inputs[0]); L.new(nz2.outputs["Fac"], ad.inputs[1])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.35; bp.inputs["Distance"].default_value = 0.02; L.new(ad.outputs[0], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    # caustics: bright moving net of light on the sand from the waves above (Voronoi edge, animated by W)
    # (the cell net is bent by noise and broken up, so it reads as rippling light, not cracked mud)
    wn = N.new("ShaderNodeTexNoise"); wn.inputs["Scale"].default_value = 0.6; wn.inputs["Detail"].default_value = 2; L.new(tc.outputs["Object"], wn.inputs["Vector"])
    wm_ = N.new("ShaderNodeVectorMath"); wm_.operation = "MULTIPLY_ADD"; wm_.inputs[1].default_value = (0.9, 0.9, 0.9); L.new(wn.outputs["Color"], wm_.inputs[0]); L.new(tc.outputs["Object"], wm_.inputs[2])
    vo = N.new("ShaderNodeTexVoronoi"); vo.voronoi_dimensions = "4D"; vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 2.2; L.new(wm_.outputs[0], vo.inputs["Vector"]); OC["caus"] = vo
    mr0 = N.new("ShaderNodeMapRange"); mr0.inputs["From Min"].default_value = 0.0; mr0.inputs["From Max"].default_value = 0.05; mr0.inputs["To Min"].default_value = 0.22; mr0.inputs["To Max"].default_value = 0.0
    L.new(vo.outputs["Distance"], mr0.inputs["Value"])
    bn = N.new("ShaderNodeTexNoise"); bn.inputs["Scale"].default_value = 0.35; L.new(tc.outputs["Object"], bn.inputs["Vector"])
    mr = N.new("ShaderNodeMath"); mr.operation = "MULTIPLY"; L.new(mr0.outputs[0], mr.inputs[0]); L.new(bn.outputs["Fac"], mr.inputs[1])
    L.new(cr.outputs["Color"], b.inputs["Emission Color"]); L.new(mr.outputs[0], b.inputs["Emission Strength"])
    return m
def build_ocean():
    cl = coll("ocean"); O = OCN; g = random.Random(21)
    def h(x, y): return 0.15 * math.sin(x * 0.21 + 1.3) * math.cos(y * 0.17) + 0.06 * math.sin(x * 0.9 + y * 0.6) - 0.35 * math.exp(-((y - O.y) ** 2) / 0.5) * 0
    fl = grid("o_floor", O.x - 40, O.x + 40, O.y - 30, O.y + 60, 0.5, lambda x, y: O.z + h(x, y), sand_mat()); move_to(fl, cl)
    rock = flat("o_rock", (0.25, 0.24, 0.22), 0.85); weed = flat("o_weed", (0.12, 0.3, 0.1), 0.6)
    for k in range(18):
        p = O + V((g.uniform(-25, 25), g.uniform(-4, 40), 0)); p.z = O.z + h(p.x, p.y)
        if abs(p.y - O.y) < 1.2: continue
        r = sphere("o_rock", p, g.uniform(0.15, 0.6), rock, cl, 10, 6, (1, g.uniform(0.6, 1.2), g.uniform(0.4, 0.7)))
        dsp = r.modifiers.new("d", "DISPLACE"); tx = bpy.data.textures.new("rk", "CLOUDS"); tx.noise_scale = 0.25; dsp.texture = tx; dsp.strength = 0.15
        for j in range(g.randint(0, 4)):
            q = p + V((g.uniform(-0.6, 0.6), g.uniform(-0.6, 0.6), 0)); cyl("o_weed", q, q + V((g.uniform(-0.2, 0.2), g.uniform(-0.2, 0.2), g.uniform(0.4, 1.3))), 0.015, weed, cl, 6, r1=0.004)
    # the cable along x on the sand (21 mm thick, black polyethylene), its cut end opened like a telescope to show the layers
    pe = ghost_mat("o_pe", (0.03, 0.03, 0.035), 0.35); OC["pe"] = pe
    zc = O.z + 0.0105; end_x = O.x + 0.0
    cyl("o_cable", (O.x - 60, O.y, zc), (end_x, O.y, zc), 0.0105, pe, cl, 48)
    cu = flat("o_cu", (0.85, 0.45, 0.25), 0.3, 1.0); st = steel_mat("o_steel", (0.7, 0.7, 0.72), 0.25); gel = glass("o_gel", (1.0, 0.95, 0.7), 0.1, 1.4)
    cyl("o_cu", (end_x, O.y, zc), (end_x + 0.035, O.y, zc), 0.0075, cu, cl, 48)
    for k in range(16):   # the steel strength wires (twisted a little)
        a = k / 16 * math.tau; a2 = a + 0.25
        cyl("o_wire", (end_x + 0.035, O.y + 0.0058 * math.cos(a), zc + 0.0058 * math.sin(a)), (end_x + 0.07, O.y + 0.0058 * math.cos(a2), zc + 0.0058 * math.sin(a2)), 0.0012, st, cl, 10)
    cyl("o_tube", (end_x + 0.035, O.y, zc), (end_x + 0.095, O.y, zc), 0.0045, flat("o_tube_m", (0.75, 0.76, 0.78), 0.3, 1.0), cl, 32)
    cyl("o_gel", (end_x + 0.095, O.y, zc), (end_x + 0.11, O.y, zc), 0.0034, gel, cl, 32)
    cols = [(0.1, 0.3, 1), (1, 0.5, 0.05), (0.1, 0.8, 0.2), (0.6, 0.3, 0.1), (0.6, 0.6, 0.6), (1, 1, 1), (1, 0.1, 0.1), (0.05, 0.05, 0.05)]
    OC["tips"] = []
    for k, c in enumerate(cols):   # the 8 glass fibres, each in its colour coat, fanned out past the tube
        a = k / 8 * math.tau; p0 = V((end_x + 0.095, O.y + 0.0022 * math.cos(a), zc + 0.0022 * math.sin(a)))
        p1 = V((end_x + 0.16, O.y + 0.012 * math.cos(a), zc + 0.008 * math.sin(a) + 0.004))
        cyl("o_fib", p0, p1, 0.00045, flat(f"o_fib{k}", c, 0.3), cl, 8); OC["tips"].append(p1)
    tipm = emit("o_tip", (0.4, 0.8, 1.0), 0.0); OC["tip_m"] = tipm
    for p in OC["tips"]: sphere("o_tip", p, 0.0008, tipm, cl, 8, 4)
    OC["end"] = V((end_x + 0.07, O.y, zc))
    # pulses travelling inside the cable (seen in x-ray)
    pul = cyl("o_pulse_src", (0, 0, -0.05), (0, 0, 0.05), 0.0025, emit("o_pulse", (0.45, 0.85, 1.0), 20.0), cl, 8); OC["pulses"] = Inst("o_pulses", pul, 80, cl)
    # marine snow
    sn = sphere("o_snow_src", (0, 0, 0), 0.004, emit("o_snow", (0.8, 0.9, 1.0), 0.6), cl, 6, 3); OC["snow"] = Inst("o_snow", sn, 500, cl)
    OC["snow0"] = [O + V((g.uniform(-6, 6), g.uniform(-6, 10), g.uniform(0, 6))) for _ in range(500)]
    # water: a blue volume (light fades with distance), the bright wavy surface 22 m up
    vm = bpy.data.materials.new("o_water"); vm.use_nodes = True; N = vm.node_tree.nodes; N.remove(N["Principled BSDF"]); pv = N.new("ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (0.25, 0.65, 0.8, 1); pv.inputs["Density"].default_value = 0.03; pv.inputs["Absorption Color"].default_value = (0.05, 0.35, 0.45, 1)
    vm.node_tree.links.new(pv.outputs[0], N["Material Output"].inputs["Volume"])
    wv = box("o_water", O + V((0, 10, 11)), (80, 90, 22.2), vm, cl); OC["water"] = wv
    surf = grid("o_surf", O.x - 40, O.x + 40, O.y - 35, O.y + 55, 1.0, lambda x, y: O.z + 22 + 0.25 * math.sin(x * 0.7) * math.sin(y * 0.5), glass("o_surf_m", (0.8, 0.95, 1.0), 0.15, 1.33)); move_to(surf, cl); surf.visible_shadow = False
    sun_light("o_sun", (0.2, 0.3, -1), 4.0, (0.85, 0.95, 1.0), cl, 3)
    # the cable ship above (for "ships cost lots of money"): hull at the surface, cable paying out of its stern down to the sand
    hull_m = flat("o_hull", (0.08, 0.09, 0.1), 0.5)
    S0 = O + V((14, 26, 22)); OC["ship"] = S0
    bm = bmesh.new()
    prof = [(-45, 0), (-40, 7), (30, 7.5), (60, 0)]
    for (x, w_) in prof: pass
    # a ship's hull lofted from U-shaped sections: full amidships, a sharp bow at +x, a flat transom at the stern
    secs = []; NX, NA = 40, 16
    for i in range(NX + 1):
        x = -55 + 115 * i / NX; u = (x + 55) / 115
        bw = 8.0 * (1 - max(0, (u - 0.7) / 0.3) ** 1.6) + 0.15; dep = 6.0 * (1 - 0.35 * max(0, (u - 0.75) / 0.25))
        ring = []
        for j in range(NA + 1):
            a = math.pi * j / NA; y = -bw * math.cos(a); z = -dep * math.sin(a) ** 0.6
            ring.append(S0 + V((x, y, z + 0.8)))
        secs.append(ring)
    vs = [p for r in secs for p in r]; fs = []
    for i in range(NX):
        for j in range(NA): a_ = i * (NA + 1) + j; fs.append((a_, a_ + 1, a_ + NA + 2, a_ + NA + 1))
    fs.append(tuple(range(NA + 1))[::-1])
    hull = mesh_obj("o_hull", vs, fs, hull_m, smooth=True, coll=cl)
    box("o_deck", S0 + V((-10, 0, 3.5)), (40, 12, 5), flat("o_super", (0.85, 0.85, 0.82), 0.5), cl, 0.3)
    for k in range(4): cyl("o_prop", S0 + V((-55, -3 + k * 2, -4.5)), S0 + V((-55.3, -3 + k * 2, -4.5)), 1.2, flat("o_bronze", (0.6, 0.45, 0.25), 0.3, 1.0), cl, 24)
    cab = flat("o_cab", (0.02, 0.02, 0.022), 0.4)
    pts = [S0 + V((-56, 0, -1.5)) + V((-k * 3.2, 0, -(k * 3.2) ** 1.6 * 0.09)) for k in range(14)]
    OC["lay"] = [p for p in pts if p.z > O.z + 0.02] + [V((pts[-1].x - 6, S0.y, O.z + 0.02))]
    for a_, b_ in zip(OC["lay"], OC["lay"][1:]): cyl("o_lay", a_, b_, 0.03, cab, cl, 12)
def ocean_state(t, xray=0.0, pulses=0.0, tips=0.0):
    OC["caus"].inputs["W"].default_value = t * 0.35
    mat_val(OC["pe"], 1 - 0.85 * xray); mat_val(OC["tip_m"], 0); OC["tip_m"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 30.0 * tips
    P, R = [], []
    if pulses > 0:
        rot = tuple(V((0, 0, 1)).rotation_difference(V((1, 0, 0))).to_euler())
        for i in range(80):
            x = OCN.x - 60 + ((t * 6.0 + i * 0.75) % 60.0); P.append(V((x, OCN.y, OCN.z + 0.0105))); R.append(rot)
    OC["pulses"].set(P, R, [(1, 1, 1)] * len(P))
    S = []
    for i, p in enumerate(OC["snow0"]):
        z = ((p.z - OCN.z - t * 0.08 + i * 0.013) % 6.0) + OCN.z
        S.append(V((p.x + 0.2 * math.sin(t * 0.3 + i), p.y, z)))
    OC["snow"].set(S)

# ================================================================ STATION F: the Earth (1 unit = 1000 km)
GLB = V((-6000, 0, 0)); GL = {}; RE = 6.371
def ll(lat, lon, r=1.0):
    la, lo = math.radians(lat), math.radians(lon)
    return GLB + V((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))) * RE * r
def gc(a, b, r=1.004, n=48, lift=0.0):
    """Points along the great circle from (lat,lon) a to b, lifted by `lift` (fraction of R) in the middle."""
    pa = (ll(*a) - GLB).normalized(); pb = (ll(*b) - GLB).normalized(); out = []
    for i in range(n + 1):
        u = i / n; d = pa.slerp(pb, u) if pa.dot(pb) < 0.9999 else pa
        out.append(GLB + d.normalized() * RE * (r + lift * math.sin(math.pi * u)))
    return out
def route(wps, r=1.004):
    out = []
    for a, b in zip(wps, wps[1:]): out += gc(a, b, r, 16)[(1 if out else 0):]
    return out
def curve_obj(name, pts, bevel, mat, cl):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = bevel; cu.bevel_resolution = 2
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts): sp.points[i].co = (*p, 1)
    o = bpy.data.objects.new(name, cu); cl.objects.link(o); cu.materials.append(mat); return o
CABLES = [   # real routes, simplified (landing areas)
    [(40.6, -73.9), (45, -40), (50.1, -5.6)], [(36.8, -76.0), (42, -30), (43.4, -2.9)], [(33.9, -118.4), (30, -160), (35.0, 139.9)],
    [(45.5, -123.9), (48, -170), (34.8, 139.8)], [(43.3, 5.4), (37.5, 15), (31.3, 32.3), (27.5, 34.0), (13.0, 43.2), (12.0, 52), (19.0, 72.8)],
    [(1.3, 103.8), (-6, 106), (-10, 120), (-14, 129), (-33.9, 151.2)], [(-3.7, -38.5), (10, -30), (32.8, -17), (37.9, -8.9)],
    [(-33.9, 18.4), (-20, 8), (0, -3), (5, -5), (15, -20), (37.9, -8.9)], [(26.7, -80.0), (10, -55), (-3.7, -38.5)],
    [(21.3, -157.9), (33.9, -118.4)], [(19.0, 72.8), (5, 80), (1.3, 103.8)], [(1.3, 103.8), (10, 112), (22.3, 114.2), (35.0, 139.9)],
    [(-33.9, 151.2), (-36.8, 174.8)], [(-33.4, -71.6), (-12, -77.1), (8.9, -79.5), (26.7, -80.0)], [(51.5, 1.4), (52.0, 4.3)], [(31.2, 29.9), (40.9, 29.0)],
    [(13.0, 43.2), (-4.0, 39.7), (-26, 33), (-33.9, 18.4)], [(35.0, 139.9), (24, 122), (14.6, 121.0)], [(64.1, -21.9), (58, -7)], [(49, -125), (21.3, -157.9)]]
CITIES = [(40.7, -74.0), (51.5, -0.1), (48.9, 2.4), (35.7, 139.7), (19.1, 72.9), (28.6, 77.2), (1.3, 103.8), (-33.9, 151.2), (-23.5, -46.6), (34.1, -118.2),
          (41.9, -87.6), (55.8, 37.6), (39.9, 116.4), (31.2, 121.5), (22.3, 114.2), (37.6, 127.0), (30.0, 31.2), (6.5, 3.4), (-1.3, 36.8), (-26.2, 28.0),
          (25.2, 55.3), (41.0, 29.0), (52.5, 13.4), (59.3, 18.1), (40.4, -3.7), (45.5, 9.2), (19.4, -99.1), (4.7, -74.1), (-12.0, -77.0), (-34.6, -58.4),
          (43.7, -79.4), (49.3, -123.1), (47.6, -122.3), (37.8, -122.4), (29.8, -95.4), (25.8, -80.2), (33.7, -84.4), (13.8, 100.5), (14.6, 121.0), (-6.2, 106.8),
          (3.1, 101.7), (24.9, 67.0), (35.7, 51.4), (33.9, 35.5), (-37.8, 145.0), (-36.8, 174.8), (64.1, -21.9), (60.2, 24.9), (50.1, 14.4), (38.7, -9.1)]
ARPA = {"UCLA": (34.07, -118.44), "SRI": (37.45, -122.17), "UCSB": (34.41, -119.85), "UTAH": (40.76, -111.84)}
def earth_tex():
    from PIL import Image, ImageDraw, ImageFilter
    Wt, Ht = 4096, 2048; land = Image.new("L", (Wt, Ht), 0); d = ImageDraw.Draw(land)
    gj = json.load(open(A("geo", "land.geojson")))
    for f in gj["features"]:
        g_ = f["geometry"]; polys = g_["coordinates"] if g_["type"] == "MultiPolygon" else [g_["coordinates"]]
        for poly in polys:
            for k, ring in enumerate(poly):
                pts = [((lo + 180) / 360 * Wt, (90 - la) / 180 * Ht) for lo, la in ring]
                if len(pts) > 2: d.polygon(pts, fill=0 if k else 255)
    GL["land_img"] = land
    import numpy as np
    L_ = np.asarray(land.filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
    lat = np.linspace(90, -90, Ht)[:, None] * np.ones((1, Wt))
    rng = np.random.default_rng(3); nz = np.asarray(Image.fromarray((rng.random((Ht // 16, Wt // 16)) * 255).astype(np.uint8)).resize((Wt, Ht), Image.BICUBIC), dtype=np.float32) / 255.0
    green = np.stack([0.20 + 0.10 * nz, 0.33 + 0.08 * nz, 0.16 + 0.04 * nz], -1); desert = np.array([0.62, 0.52, 0.36])
    dry = np.clip(1 - np.abs(np.abs(lat) - 24) / 12, 0, 1)[..., None] * (0.6 + 0.4 * nz[..., None])
    ice = np.clip((np.abs(lat) - 62) / 8, 0, 1)[..., None]
    landc = green * (1 - dry) + desert * dry; landc = landc * (1 - ice) + np.array([0.9, 0.92, 0.95]) * ice
    sea = np.stack([0.02 + 0.0 * nz, 0.07 + 0.02 * nz, 0.18 + 0.04 * nz], -1); sea = sea * (1 - ice * 0.0)
    col = sea * (1 - L_[..., None]) + landc * L_[..., None]
    im = Image.fromarray((np.clip(col, 0, 1) ** (1 / 1.6) * 255).astype(np.uint8)); return pil_img("earth", im)
def build_globe():
    cl = coll("globe"); G = GLB; g = random.Random(8)
    m = bpy.data.materials.new("earth"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tx = N.new("ShaderNodeTexImage"); tx.image = earth_tex(); tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"])
    L.new(tx.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.6; b.inputs["Specular IOR Level"].default_value = 0.3
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=256, v_segments=128, radius=RE); me = bpy.data.meshes.new("earth"); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    uv = me.uv_layers.new().data
    for li, lp in enumerate(me.loops):
        v = me.vertices[lp.vertex_index].co; lo = math.atan2(v.y, v.x); la = math.asin(max(-1, min(1, v.z / RE)))
        uv[li].uv = (lo / math.tau + 0.5, la / math.pi + 0.5)
    for poly in me.polygons:   # the seam: keep each face on one side
        us = [uv[li].uv[0] for li in poly.loop_indices]
        if max(us) - min(us) > 0.5:
            for li in poly.loop_indices:
                if uv[li].uv[0] < 0.5: uv[li].uv[0] += 1.0
    e = bpy.data.objects.new("earth", me); cl.objects.link(e); me.materials.append(m); e.location = G; GL["earth"] = e
    # the air: a thin glowing rim
    at = bpy.data.materials.new("atmo"); at.use_nodes = True; N = at.node_tree.nodes; L = at.node_tree.links; N.remove(N["Principled BSDF"])
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 5.0; L.new(lw.outputs["Facing"], pw.inputs[0])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.35, 0.6, 1.0, 1); mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 3.0
    L.new(pw.outputs[0], mu.inputs[0]); L.new(mu.outputs[0], em.inputs["Strength"]); tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader")
    L.new(tr.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    sphere("atmo", G, RE * 1.025, at, cl, 128, 64)
    sun_light("g_sun", (-0.6, 0.5, -0.35), 1.3, (1.0, 0.97, 0.92), cl, 1)
    # the sea cables (glowing lines on the ocean), pulses along them
    GL["cab_m"] = plasma_mat("g_cable", (0.3, 0.8, 1.0)); cm = emit("g_cable_core", (0.35, 0.85, 1.0), 2.0); GL["cab_core"] = cm
    GL["routes"] = [route(c) for c in CABLES]
    for k, P in enumerate(GL["routes"]): curve_obj(f"g_cab{k}", P, 0.006, cm, cl)
    pul = sphere("g_pulse_src", (0, 0, 0), 0.025, emit("g_pulse", (0.7, 0.95, 1.0), 25.0), cl, 8, 4); GL["pulses"] = Inst("g_pulses", pul, 400, cl)
    # the network of networks: arcs between big cities (over land and sea), drawn in as one
    nm = emit("g_net", (1.0, 0.75, 0.3), 0.0); GL["net_m"] = nm; GL["net"] = []
    pairs = set()
    for i, a in enumerate(CITIES):
        ds = sorted(range(len(CITIES)), key=lambda j: (ll(*CITIES[j]) - ll(*a)).length)[1:4]
        for j in ds: pairs.add(tuple(sorted((i, j))))
    for i, j in sorted(pairs):
        P = gc(CITIES[i], CITIES[j], 1.003, 24, lift=0.012 + 0.04 * (ll(*CITIES[i]) - ll(*CITIES[j])).length / RE); GL["net"].append(curve_obj("g_net", P, 0.004, nm, cl))
    cm2 = emit("g_city", (1.0, 0.85, 0.5), 0.0); GL["city_m"] = cm2
    for c in CITIES: sphere("g_city", ll(*c, 1.002), 0.025, cm2, cl, 10, 5)
    # ARPANET, 1969: four computers in the American West and the lines between them
    am = emit("g_arpa", (1.0, 0.35, 0.25), 0.0); GL["arpa_m"] = am; GL["arpa"] = {}
    for k, c in ARPA.items():
        p = ll(*c, 1.0); n_ = (p - GLB).normalized(); GL["arpa"][k] = p + n_ * 0.02
        cyl("g_pin", p, p + n_ * 0.06, 0.008, am, cl, 10); sphere("g_pinh", p + n_ * 0.065, 0.016, am, cl, 12, 6)
    for a, b in (("UCLA", "SRI"), ("UCLA", "UCSB"), ("SRI", "UCSB"), ("SRI", "UTAH")):
        curve_obj("g_arpa_l", gc(ARPA[a], ARPA[b], 1.002, 20, lift=0.006), 0.0025, am, cl)
    # phones lighting up (a_push): dots on land, many
    land = GL["land_img"]; Wt, Ht = land.size; pts = []
    while len(pts) < 1500:
        la = math.degrees(math.asin(g.uniform(-0.75, 0.95))); lo = g.uniform(-180, 180)
        if land.getpixel((int((lo + 180) / 360 * (Wt - 1)), int((90 - la) / 180 * (Ht - 1)))) > 128: pts.append((la, lo))
    GL["phones"] = pts
    ph_src = sphere("g_phone_src", (0, 0, 0), 0.018, emit("g_phone", (1.0, 1.0, 0.85), 18.0), cl, 6, 3); GL["ph_inst"] = Inst("g_phones", ph_src, 1500, cl)
    # stars far behind
    st = sphere("g_star_src", (0, 0, 0), 0.6, emit("g_star", (1, 1, 1), 6.0), cl, 6, 3); SI = Inst("g_stars", st, 900, cl)
    SP = []
    for _ in range(900):
        d = V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(); SP.append(GLB + d * 900)
    SI.set(SP, None, [(g.uniform(0.4, 1.2),) * 3 for _ in SP])
def globe_state(t, cables=0.0, flow=0.0, net=0.0, cities=0.0, arpa=0.0, phones=0.0, src=(53.5, -2.3), race=None, rot=0.0):
    GL["earth"].rotation_euler = (0, 0, 0)
    GL["cab_core"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 2.5 * cables
    for o in bpy.data.collections["globe"].objects:
        if o.name.startswith("g_cab"): o.hide_render = cables <= 0.01
    GL["net_m"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 2.2 * net
    for o in GL["net"]: o.hide_render = net <= 0.01
    GL["city_m"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 6.0 * cities
    GL["arpa_m"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 8.0 * arpa
    P = []
    if flow > 0:
        for k, R in enumerate(GL["routes"]):
            n = len(R)
            for i in range(6):
                u = (t * 0.25 + i / 6 + k * 0.13) % 1.0; f_ = u * (n - 1); j = int(f_); P.append(R[j].lerp(R[min(j + 1, n - 1)], f_ - j))
    if race:   # one bright packet racing along a route there and back (u 0..1)
        R, u = race; n = len(R); u = 1 - abs(1 - 2 * u); f_ = u * (n - 1); j = int(f_)
        for k in range(8): P.append(R[j].lerp(R[min(j + 1, n - 1)], f_ - j) + (R[min(j + 1, n - 1)] - R[j]) * (-0.1 * k))
    GL["pulses"].set(P, None, [(1, 1, 1)] * len(P))
    Q, S = [], []
    if phones > 0:
        sp = (ll(*src) - GLB).normalized()
        for la, lo in GL["phones"]:
            q = ll(la, lo, 1.003); a_ = math.acos(max(-1, min(1, (q - GLB).normalized().dot(sp))))
            k = clamp((phones * 3.4 - a_) / 0.15)
            if k > 0: Q.append(q); S.append((k,) * 3)
    GL["ph_inst"].set(Q, None, S)

# ================================================================ STATION G: the stadium at night (1 unit = 1 m)
STD = V((6000, 6000, 0)); SD = {}
def build_stadium():
    cl = coll("stadium"); S = STD; g = random.Random(17)
    gm = bpy.data.materials.new("s_grass"); gm.use_nodes = True; N = gm.node_tree.nodes; L = gm.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); wv = N.new("ShaderNodeTexWave"); wv.wave_profile = "SAW"; wv.inputs["Scale"].default_value = 0.0; L.new(tc.outputs["Object"], wv.inputs["Vector"])
    sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx.inputs[0]); mo = N.new("ShaderNodeMath"); mo.operation = "PINGPONG"; mo.inputs[1].default_value = 5.25; L.new(sx.outputs[0], mo.inputs[0])
    gt = N.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = 2.625; L.new(mo.outputs[0], gt.inputs[0])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 80; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (0.07, 0.24, 0.06, 1); mx.inputs["B"].default_value = (0.1, 0.32, 0.08, 1); L.new(gt.outputs[0], mx.inputs["Factor"])
    L.new(mx.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.8; bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.3; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    pitch = box("s_pitch", S + V((0, 0, -0.05)), (125, 85, 0.1), gm, cl)
    wl = flat("s_line", (0.92, 0.92, 0.9), 0.6)
    for (c, s3) in (((0, 34, 0.003), (105, 0.12, 0.006)), ((0, -34, 0.003), (105, 0.12, 0.006)), ((52.5, 0, 0.003), (0.12, 68, 0.006)), ((-52.5, 0, 0.003), (0.12, 68, 0.006)), ((0, 0, 0.003), (0.12, 68, 0.006)),
                    ((-36, 0, 0.003), (0.12, 40.3, 0.006)), ((-44.25, 20.15, 0.003), (16.5, 0.12, 0.006)), ((-44.25, -20.15, 0.003), (16.5, 0.12, 0.006)),
                    ((-47, 0, 0.003), (0.12, 18.3, 0.006)), ((-49.75, 9.15, 0.003), (5.5, 0.12, 0.006)), ((-49.75, -9.15, 0.003), (5.5, 0.12, 0.006))):
        box("s_line", S + V(c), s3, wl, cl)
    # the goal at x = -52.5: posts 7.32 m apart, bar 2.44 m, and the net (a fine mesh that bulges when the ball hits it)
    post = flat("s_post", (0.95, 0.95, 0.95), 0.3)
    for y in (-3.66, 3.66): cyl("s_post", S + V((-52.5, y, 0)), S + V((-52.5, y, 2.44)), 0.06, post, cl, 16)
    cyl("s_bar", S + V((-52.5, -3.72, 2.44)), S + V((-52.5, 3.72, 2.44)), 0.06, post, cl, 16)
    nx, ny = 24, 60; vs = []; fs = []
    for j in range(nx + 1):
        for i in range(ny + 1):
            u, v = j / nx, i / ny   # u along the net depth+height (back panel from top bar to the ground at 2 m deep), v across
            y = -3.66 + 7.32 * v; x = -52.5 - 2.0 * min(1, u * 1.6); z = 2.44 - 2.44 * max(0, (u * 1.6 - 1) / 0.6) if u * 1.6 > 1 else 2.44 - 0.2 * u * 1.6
            vs.append((x, y, max(0.0, z)))
    for j in range(nx):
        for i in range(ny): a_ = j * (ny + 1) + i; fs.append((a_, a_ + 1, a_ + ny + 2, a_ + ny + 1))
    net = mesh_obj("s_net", [S + V(v) for v in vs], fs, flat("s_net_m", (0.95, 0.95, 0.95), 0.6), coll=cl); w_ = net.modifiers.new("w", "WIREFRAME"); w_.thickness = 0.012
    SD["net"] = net; SD["net0"] = [S + V(v) for v in vs]
    bm_ = flat("s_ball", (0.95, 0.95, 0.95), 0.35); SD["ball"] = sphere("s_ball", S, 0.11, bm_, cl, 24, 12)
    bd = bm_.node_tree.nodes; vo = bd.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 18; cr = bd.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"
    cr.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1); cr.color_ramp.elements[1].position = 0.22; cr.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1)
    tc2 = bd.new("ShaderNodeTexCoord"); bm_.node_tree.links.new(tc2.outputs["Object"], vo.inputs["Vector"]); bm_.node_tree.links.new(vo.outputs["Distance"], cr.inputs["Fac"]); bm_.node_tree.links.new(cr.outputs["Color"], bd["Principled BSDF"].inputs["Base Color"])
    # players: simple figures in team colours (no faces at this distance), the keeper diving
    red = flat("s_red", (0.75, 0.06, 0.06), 0.6); blu = flat("s_blu", (0.06, 0.15, 0.7), 0.6); skin = flat("s_skin", (0.55, 0.38, 0.28), 0.6); shorts = flat("s_shorts", (0.95, 0.95, 0.95), 0.6)
    def player(p, team, rz=0.0, lean=0.0):
        root = bpy.data.objects.new("s_pl", None); cl.objects.link(root); root.location = p; root.rotation_euler = (lean, 0, rz)
        for (a_, b_, r_, m_) in (((0, -0.11, 0), (0, -0.11, 0.85), 0.07, skin), ((0, 0.11, 0), (0.05, 0.11, 0.85), 0.07, skin), ((0, 0, 0.8), (0, 0, 1.0), 0.17, shorts), ((0, 0, 1.0), (0, 0, 1.45), 0.19, team),
                                 ((0, -0.24, 1.42), (0.08, -0.3, 1.0), 0.05, skin), ((0, 0.24, 1.42), (-0.08, 0.3, 1.0), 0.05, skin)):
            cyl("s_pl", a_, b_, r_, m_, cl, 10).parent = root
        sphere("s_head", (0, 0, 1.6), 0.11, skin, cl, 12, 8).parent = root
        return root
    SD["players"] = [player(S + V((-40 + g.uniform(-6, 8), g.uniform(-15, 15), 0)), red if k % 2 else blu, g.uniform(0, 6.28)) for k in range(10)]
    SD["striker"] = player(S + V((-38.5, 6.0, 0)), red, math.radians(200)); SD["keeper"] = player(S + V((-51.8, 0, 0)), flat("s_gk", (0.9, 0.8, 0.1), 0.6), 0)
    # the stands all round with the crowd (instanced, random shirt colours), the roof edge
    conc = pbr("s_conc", "concrete_wall_008", 2.0, tint=(0.6, 0.6, 0.62))
    crowd_m = bpy.data.materials.new("s_crowd"); crowd_m.use_nodes = True; N = crowd_m.node_tree.nodes; L = crowd_m.node_tree.links; oi = N.new("ShaderNodeObjectInfo")
    cr = N.new("ShaderNodeValToRGB"); E_ = cr.color_ramp.elements; E_[0].color = (0.7, 0.05, 0.05, 1); E_[1].color = (0.9, 0.9, 0.9, 1); E_.new(0.35).color = (0.05, 0.1, 0.6, 1); E_.new(0.6).color = (0.1, 0.1, 0.12, 1); E_.new(0.8).color = (0.8, 0.6, 0.1, 1)
    cr.color_ramp.interpolation = "CONSTANT"; L.new(oi.outputs["Random"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], N["Principled BSDF"].inputs["Base Color"])
    fan = cyl("s_fan_src", (0, 0, 0), (0, 0, 0.75), 0.2, crowd_m, cl, 8); sphere("s_fanh", (0, 0, 0.88), 0.11, skin, cl, 8, 4).parent = fan
    P = []
    for side, (cx, cy, nx_, ny_, L_) in enumerate(((0, 1, 0, 1, 112), (0, -1, 0, -1, 112), (1, 0, 1, 0, 76), (-1, 0, -1, 0, 76))):
        base = V((cx * 60, cy * 41, 0)); out_ = V((nx_, ny_, 0)); along = V((ny_, -nx_, 0))
        for r in range(18):
            c = S + base + out_ * (r * 0.85 + 0.6) + V((0, 0, 1.0 + r * 0.45))
            box("s_step", c + V((0, 0, -0.5)), (abs(along.x) * L_ + abs(out_.x) * 0.85 + 0.01, abs(along.y) * L_ + abs(out_.y) * 0.85 + 0.01, 1.0), conc, cl)
            for k in range(int(L_ / 0.6)):
                if g.random() < 0.85: P.append(c + along * (-L_ / 2 + k * 0.6 + g.uniform(-0.1, 0.1)))
    SD["crowd"] = Inst("s_crowd", fan, len(P), cl); SD["crowd"].set(P); SD["crowd0"] = P
    # floodlights: four masts with lamp banks
    lamp = emit("s_flood", (1.0, 0.97, 0.9), 30.0); mast = flat("s_mast", (0.5, 0.52, 0.55), 0.4, 0.8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b_ = S + V((sx * 66, sy * 48, 0)); cyl("s_mast", b_, b_ + V((0, 0, 40)), 0.6, mast, cl, 12)
            box("s_bank", b_ + V((0, 0, 41)), (6, 1, 3), lamp, cl).rotation_euler.z = math.atan2(-sy * 48, -sx * 66) + math.pi / 2
            ld = bpy.data.lights.new("s_spot", "SPOT"); ld.energy = 4.0e5; ld.spot_size = math.radians(70); ld.color = (1.0, 0.97, 0.9); ld.shadow_soft_size = 2.0
            o = bpy.data.objects.new("s_spot", ld); cl.objects.link(o); o.location = b_ + V((0, 0, 40)); o.rotation_euler = (S - o.location).to_track_quat("-Z", "Y").to_euler()
    # the TV camera behind the goal line (on its tripod), and the cable from it to the broadcast truck outside
    cam_m = flat("s_tvcam", (0.12, 0.12, 0.13), 0.4, 0.3); C0 = S + V((-47, -37.5, 1.6)); SD["tvcam"] = C0
    box("s_tv_body", C0, (0.55, 0.25, 0.3), cam_m, cl, 0.02); cyl("s_tv_lens", C0 + V((0.25, 0, 0)), C0 + V((0.75, 0, 0)), 0.09, flat("s_lens_m", (0.05, 0.05, 0.05), 0.3), cl, 24)
    for k in range(3):
        a = k / 3 * math.tau; cyl("s_tri", C0 + V((0, 0, -0.2)), C0 + V((0.6 * math.cos(a), 0.6 * math.sin(a), -1.6)), 0.02, mast, cl, 8)
    box("s_tv_tally", C0 + V((0.1, 0, 0.17)), (0.05, 0.05, 0.03), emit("s_tally", (1, 0.05, 0.05), 20), cl)
    SD["tvcam_obj"] = C0
    SD["up_path"] = [C0 + V((-0.3, 0, -0.1)), C0 + V((-1, -1.5, -1.55)), S + V((-60, -40, 0.05)), S + V((-75, -40, 0.05)), S + V((-90, -55, 0.05))]
    cab = flat("s_cab", (0.05, 0.05, 0.05), 0.5)
    for a_, b_ in zip(SD["up_path"], SD["up_path"][1:]): cyl("s_cab", a_, b_, 0.015, cab, cl, 8)
    pk = box("s_pk_src", (0, 0, 0), (0.14, 0.09, 0.03), emit("s_pk", (1.0, 0.45, 0.08), 3.0), cl); SD["pk"] = Inst("s_pk", pk, 40, cl)
    # night sky
    sky = sphere("s_sky", S, 900, emit("s_sky_m", (0.01, 0.015, 0.03), 1.0), cl, 24, 12)
    for p in sky.data.polygons: p.flip()
def stadium_state(t, shot=None, up=0.0, cheer=0.0):
    """shot: 0..1 (strike at 0, net at 0.55, ball drops after)."""
    S = STD; b = SD["ball"]
    a_ = S + V((-38.0, 5.6, 0.11)); n_ = S + V((-53.6, -1.8, 1.7))
    if shot is None: b.location = a_; u = 0
    else:
        u = clamp(shot / 0.55)
        if shot < 0.55: b.location = a_.lerp(n_, u) + V((0, 0, 1.3 * math.sin(math.pi * u) * 0.6))
        else: v = clamp((shot - 0.55) / 0.45); b.location = n_.lerp(S + V((-53.3, -1.6, 0.11)), sm(v)) + V((0, 0, 0.3 * math.sin(math.pi * v)))
    # the net: bulges outward around where the ball hits (and springs back)
    hit = clamp((shot or 0) / 0.55); amp = 0.0 if (shot or 0) < 0.5 else 0.75 * math.exp(-max(0, (shot - 0.55)) * 6) * math.cos(max(0, shot - 0.55) * 18)
    me = SD["net"].data; co = []
    for v0 in SD["net0"]:
        d2 = (v0 - n_).length ** 2; push = amp * math.exp(-d2 / 0.8)
        co += [v0.x - push, v0.y, v0.z]
    me.vertices.foreach_set("co", co); me.update()
    kp = SD["keeper"]; kd = sm(clamp(((shot or 0) - 0.15) / 0.35)); kp.location = S + V((-51.8, -1.4 * kd, 0.4 * math.sin(math.pi * kd) * 0.5)); kp.rotation_euler = (math.radians(-70) * kd, 0, 0)
    # the crowd jumps when the goal goes in
    if cheer > 0:
        P = [p + V((0, 0, 0.25 * cheer * max(0, math.sin(t * 9 + i * 1.7)))) for i, p in enumerate(SD["crowd0"])]; SD["crowd"].set(P)
    else: SD["crowd"].set(SD["crowd0"])
    P = []; R = []
    if up > 0:
        for i in range(40):
            u = (t * 0.22 + i / 40) % 1.0; p, d = polyline_at(SD["up_path"], u); P.append(p + V((0, 0, 0.08))); R.append(tuple(V((1, 0, 0)).rotation_difference(d).to_euler()))
    SD["pk"].set(P, R, [(1, 1, 1)] * len(P))

# ================================================================ STATION H: 1969, 1974, 1989 (1 unit = 1 m)
HIS = V((6000, -6000, 0)); HS = {}
def paper_img(lines, w=900, h=1100, mono=True, size=54):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("RGB", (w, h), (238, 232, 212)); d = ImageDraw.Draw(im)
    f = font(size, mono)
    y = 60
    for ln in lines:
        d.text((70, y), ln, font=f, fill=(30, 30, 40)); y += int(size * 1.35)
    return im
def build_hist():
    cl = coll("hist"); H = HIS; g = random.Random(69)
    tile = bpy.data.materials.new("h_tile"); tile.use_nodes = True; N = tile.node_tree.nodes; L = tile.node_tree.links
    ck = N.new("ShaderNodeTexChecker"); ck.inputs["Scale"].default_value = 1.0; ck.inputs["Color1"].default_value = (0.38, 0.35, 0.3, 1); ck.inputs["Color2"].default_value = (0.16, 0.15, 0.14, 1)
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.65, 1.65, 1.65); L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs[0], ck.inputs["Vector"])
    L.new(ck.outputs["Color"], N["Principled BSDF"].inputs["Base Color"]); N["Principled BSDF"].inputs["Roughness"].default_value = 0.35
    box("h_floor", H + V((0, 0, -0.05)), (14, 10, 0.1), tile, cl)
    wall = flat("h_wall", (0.45, 0.43, 0.36), 0.8); box("h_wall", H + V((0, 3.0, 1.6)), (14, 0.1, 3.2), wall, cl); box("h_wall2", H + V((-4.5, 0, 1.6)), (0.1, 10, 3.2), wall, cl)
    for k in range(3): area_light("h_tube", H + V((-2 + k * 3, 0.5, 3.1)), H + V((-2 + k * 3, 0.5, 0)), 0.3, 110, (1.0, 0.9, 0.75), cl, sy=1.4)
    box("h_ceil", H + V((0, 0, 3.25)), (14, 10, 0.1), flat("h_ceil_m", (0.6, 0.58, 0.52), 0.8), cl)
    for k in range(3): box("h_tube_m", H + V((-2 + k * 3, 0.5, 3.18)), (0.25, 1.3, 0.04), emit("h_tube_e", (1.0, 0.95, 0.85), 3.0), cl)
    # a wall calendar (the date), a clock, a filing cabinet, a chair, a blackboard sketch of the four computers
    cal = paper_img(["OCTOBER", "1969", "", "29"], 600, 760, False, 88)
    cm = bpy.data.materials.new("h_cal"); cm.use_nodes = True; N = cm.node_tree.nodes; L = cm.node_tree.links; tx = N.new("ShaderNodeTexImage"); tx.image = pil_img("cal1969", cal)
    tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"]); L.new(tx.outputs["Color"], N["Principled BSDF"].inputs["Base Color"])
    c_ = rrect_plane("h_cal", 0.36, 0.46, 0.004, cm, cl); c_.location = H + V((-1.6, 2.94, 1.75)); c_.rotation_euler = (math.radians(90), 0, 0); HS["cal"] = c_.location.copy()
    cyl("h_clock", H + V((0.4, 2.95, 2.4)), H + V((0.4, 2.9, 2.4)), 0.17, flat("h_clock_m", (0.95, 0.95, 0.9), 0.5), cl, 32)
    for a_ in (math.radians(60), math.radians(200)): cyl("h_hand", H + V((0.4, 2.895, 2.4)), H + V((0.4 + 0.12 * math.cos(a_), 2.895, 2.4 + 0.12 * math.sin(a_))), 0.006, flat("h_hand_m", (0.05, 0.05, 0.05), 0.5), cl, 6)
    box("h_filing", H + V((3.6, 2.6, 0.66)), (0.5, 0.6, 1.32), flat("h_filing_m", (0.36, 0.4, 0.36), 0.45, 0.3), cl, 0.01)
    for k in range(4): box("h_drawer", H + V((3.6, 2.295, 0.2 + k * 0.31)), (0.44, 0.01, 0.26), flat("h_drawer_m", (0.32, 0.36, 0.32), 0.45, 0.3), cl, 0.004)
    bb = flat("h_board", (0.08, 0.16, 0.12), 0.85); box("h_board", H + V((-4.43, 0.0, 1.6)), (0.04, 2.4, 1.2), bb, cl)
    chalk = flat("h_chalk", (0.9, 0.9, 0.85), 0.8); nodes_ = {"UCLA": (-0.6, 1.2), "SRI": (0.5, 1.9), "UCSB": (-0.9, 1.75), "UTAH": (0.9, 1.45)}
    for k_, (y_, z_) in nodes_.items():
        cyl("h_chalk_n", H + V((-4.4, y_, z_)), H + V((-4.39, y_, z_)), 0.08, chalk, cl, 20)
        text3d(k_, H + V((-4.385, y_, z_ - 0.16)), (math.radians(90), 0, math.radians(-90)), 0.08, chalk, cl, font=FONT)
    for a_, b_ in (("UCLA", "SRI"), ("UCLA", "UCSB"), ("SRI", "UCSB"), ("SRI", "UTAH")):
        p0 = H + V((-4.395, *nodes_[a_])); p1 = H + V((-4.395, *nodes_[b_])); cyl("h_chalk_l", p0, p1, 0.008, chalk, cl, 6)
    chair = flat("h_chair", (0.2, 0.25, 0.32), 0.5); C0 = H + V((-0.9, 1.4, 0))
    box("h_seat", C0 + V((0, 0, 0.46)), (0.45, 0.42, 0.06), chair, cl, 0.01); box("h_back", C0 + V((0, -0.2, 0.75)), (0.42, 0.04, 0.5), chair, cl, 0.01)
    cyl("h_cpost", C0 + V((0, 0, 0.05)), C0 + V((0, 0, 0.44)), 0.025, steel_mat("h_cp"), cl, 12)
    # the 1969 machine: a tall grey cabinet (the packet switch), lights and switches on its front panel
    gry = flat("h_grey", (0.42, 0.45, 0.47), 0.45, 0.2); I0 = H + V((-2.6, 2.4, 0)); HS["imp"] = I0
    box("h_imp", I0 + V((0, 0, 0.92)), (0.75, 0.7, 1.84), gry, cl, 0.01)
    box("h_panel", I0 + V((0, -0.355, 1.35)), (0.6, 0.01, 0.4), flat("h_panel_m", (0.12, 0.14, 0.2), 0.4), cl)
    HS["lamps"] = emit("h_lamp", (1.0, 0.85, 0.5), 4.0); HS["alarm"] = emit("h_alarm", (1.0, 0.08, 0.05), 0.0)
    for r in range(3):
        for c in range(16):
            sphere("h_bulb", I0 + V((-0.27 + c * 0.036, -0.362, 1.48 - r * 0.07)), 0.008, HS["lamps"] if g.random() < 0.5 else flat("h_off", (0.3, 0.25, 0.15), 0.4), cl, 8, 4)
    for c in range(16): box("h_sw", I0 + V((-0.27 + c * 0.036, -0.37, 1.24)), (0.01, 0.03, 0.006), steel_mat("h_sw_m"), cl)
    sphere("h_alarm", I0 + V((0.22, -0.37, 1.7)), 0.035, HS["alarm"], cl, 16, 8)
    text3d("IMP 1", I0 + V((0, -0.362, 1.62)), (math.radians(90), 0, 0), 0.06, flat("h_lbl", (0.9, 0.9, 0.85), 0.5), cl, font=FONT)
    # the teletype on its stand (keyboard, paper roll, the paper coming out with what it printed)
    tt = flat("h_tty", (0.78, 0.74, 0.62), 0.5); T0 = H + V((-0.9, 2.2, 0)); HS["tty"] = T0
    box("h_stand", T0 + V((0, 0, 0.35)), (0.6, 0.5, 0.7), tt, cl, 0.01); box("h_tty_b", T0 + V((0, 0, 0.83)), (0.62, 0.55, 0.26), tt, cl, 0.03)
    for r in range(4):
        for c in range(11): box("h_key", T0 + V((-0.22 + c * 0.04 + r * 0.01, -0.22 + r * 0.04, 0.97 + r * 0.01)), (0.028, 0.028, 0.02), flat("h_key_m", (0.12, 0.12, 0.12), 0.4), cl, 0.003)
    cyl("h_roll", T0 + V((-0.25, 0.12, 1.02)), T0 + V((0.25, 0.12, 1.02)), 0.05, flat("h_roll_m", (0.15, 0.15, 0.15), 0.5), cl, 24)
    HS["paper_imgs"] = {k: pil_img("pp_" + k, paper_img(["LOGIN?  > " + k] if k else ["LOGIN?  > "], 900, 300, size=64)) for k in ("", "L", "LO")}
    pm = bpy.data.materials.new("h_paper"); pm.use_nodes = True; N = pm.node_tree.nodes; L = pm.node_tree.links; tx = N.new("ShaderNodeTexImage"); tx.image = HS["paper_imgs"][""]
    tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"]); L.new(tx.outputs["Color"], N["Principled BSDF"].inputs["Base Color"]); HS["paper_tex"] = tx
    p = rrect_plane("h_paper", 0.42, 0.14, 0.002, pm, cl); p.location = T0 + V((0, 0.14, 1.15)); p.rotation_euler = (math.radians(80), 0, 0)
    # a phone line from the machine to the wall socket (the line to the next computer, far away)
    lm = flat("h_line", (0.1, 0.1, 0.1), 0.5); cyl("h_line", I0 + V((0.38, 0, 1.6)), I0 + V((1.0, 0.55, 2.3)), 0.01, lm, cl, 6); cyl("h_line2", I0 + V((1.0, 0.55, 2.3)), H + V((6.5, 2.94, 2.3)), 0.01, lm, cl, 6)
    # 1974: a desk with the paper that set the rules
    desk = flat("h_desk", (0.4, 0.27, 0.15), 0.45); D0 = H + V((1.8, 1.5, 0)); HS["desk"] = D0
    box("h_desk", D0 + V((0, 0, 0.74)), (1.5, 0.8, 0.04), desk, cl); [box("h_leg", D0 + V((sx * 0.7, sy * 0.35, 0.37)), (0.05, 0.05, 0.74), desk, cl) for sx in (-1, 1) for sy in (-1, 1)]
    doc = paper_img(["A Protocol for Packet", "Network Intercommunication", "", "May 1974", "", "...a gateway between", "networks reads the address", "of each packet and passes it", "on..."], 900, 1160, False, 52)
    dm = bpy.data.materials.new("h_doc"); dm.use_nodes = True; N = dm.node_tree.nodes; L = dm.node_tree.links; tx = N.new("ShaderNodeTexImage"); tx.image = pil_img("doc1974", doc)
    tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"]); L.new(tx.outputs["Color"], N["Principled BSDF"].inputs["Base Color"])
    d_ = rrect_plane("h_doc", 0.21, 0.27, 0.001, dm, cl); d_.location = D0 + V((-0.35, 0.0, 0.762)); d_.rotation_euler.z = math.radians(8); HS["doc"] = d_.location.copy()
    cyl("h_pencil", D0 + V((-0.1, -0.15, 0.765)), D0 + V((0.06, -0.05, 0.765)), 0.004, flat("h_pen", (0.9, 0.7, 0.1), 0.5), cl, 6)
    # 1989: a beige computer and its screen showing the first kind of web page
    beige = flat("h_beige", (0.78, 0.74, 0.64), 0.45); W0 = D0 + V((0.35, 0.05, 0.76)); HS["pc"] = W0
    box("h_case", W0 + V((0, 0.05, 0.06)), (0.45, 0.4, 0.12), beige, cl, 0.01); box("h_crt", W0 + V((0, 0.1, 0.32)), (0.38, 0.36, 0.34), beige, cl, 0.03)
    web = Image_web()
    sm2 = bpy.data.materials.new("h_web"); sm2.use_nodes = True; N = sm2.node_tree.nodes; L = sm2.node_tree.links; tx = N.new("ShaderNodeTexImage"); tx.image = pil_img("web1989", web)
    tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"]); b = N["Principled BSDF"]; L.new(tx.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.4; b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    sc_ = rrect_plane("h_scr", 0.3, 0.23, 0.02, sm2, cl); sc_.location = W0 + V((0, -0.081, 0.33)); sc_.rotation_euler = (math.radians(90), 0, 0)
    box("h_kb", W0 + V((0, -0.32, 0.015)), (0.44, 0.15, 0.025), beige, cl, 0.005)
def Image_web():
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (960, 736), (250, 250, 248)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 960, 44], fill=(190, 190, 190)); d.text((14, 8), "World Wide Web", font=font(26), fill=(20, 20, 20))
    d.text((40, 80), "World Wide Web", font=font(56), fill=(10, 10, 10))
    y = 180
    for ln in ("The WorldWideWeb (W3) is a way to share", "documents with anyone, anywhere.", "", "What's out there?", "How to put your page on the web", "Everything is free to use"):
        link = ln.startswith(("What", "How", "Every")); d.text((40, y), ln, font=font(30, True), fill=(20, 40, 200) if link else (30, 30, 30))
        if link: d.line([(40, y + 38), (40 + d.textlength(ln, font=font(30, True)), y + 38)], fill=(20, 40, 200), width=2)
        y += 56
    return im
def hist_state(t, printed="", alarm=0.0):
    HS["paper_tex"].image = HS["paper_imgs"][printed]
    HS["alarm"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 30.0 * alarm
    HS["lamps"].node_tree.nodes["Emission"].inputs["Strength"].default_value = 4.0 * (1 - 0.9 * alarm)

# ================================================================ STATION I: a data centre (where the videos live), from the chip film
DC = V((-6000, 3000, 0)); DCH = {}
def build_dc():
    cl = coll("dc"); D = DC
    floor = flat("dc_floor", (0.22, 0.23, 0.25), rough=0.2); fl = grid("dc_floor", D.x - 20, D.x + 20, D.y - 30, D.y + 30, 4.0, lambda x, y: 0.0, floor); move_to(fl, cl)
    rack = flat("dc_rack", (0.03, 0.03, 0.035), rough=0.35, metal=0.5)
    led = bpy.data.materials.new("dc_led"); led.use_nodes = True; N = led.node_tree.nodes; L = led.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); vor = N.new("ShaderNodeTexVoronoi"); vor.voronoi_dimensions = "4D"; vor.inputs["Scale"].default_value = 22; DCH["vor"] = vor
    L.new(tc.outputs["Object"], vor.inputs["Vector"]); mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.06; mr.inputs["From Max"].default_value = 0.1
    mr.inputs["To Min"].default_value = 1.0; mr.inputs["To Max"].default_value = 0.0; L.new(vor.outputs["Distance"], mr.inputs["Value"])
    b.inputs["Base Color"].default_value = (0.05, 0.05, 0.055, 1); b.inputs["Metallic"].default_value = 0.7; b.inputs["Roughness"].default_value = 0.3
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = "CONSTANT"; cr.color_ramp.elements[0].color = (0.15, 0.55, 1.0, 1); cr.color_ramp.elements[1].position = 0.7; cr.color_ramp.elements[1].color = (0.2, 1.0, 0.35, 1)
    sx = N.new("ShaderNodeSeparateColor"); L.new(vor.outputs["Color"], sx.inputs["Color"]); L.new(sx.outputs[0], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Emission Color"])
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 160; br.inputs["Mortar Size"].default_value = 0.3; L.new(tc.outputs["Object"], br.inputs["Vector"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.4; L.new(br.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 40; L.new(mr.outputs[0], mu.inputs[0]); L.new(mu.outputs[0], b.inputs["Emission Strength"])
    for side in (-1, 1):
        for k in range(-20, 21):
            c = D + V((side * 1.6, k * 0.62, 1.1)); box("dc_rack", c, (1.2, 0.6, 2.2), rack, cl, 0.01)
            box("dc_door", c + V((-side * 0.605, 0, 0)), (0.01, 0.56, 2.1), led, cl)
    box("dc_screen", D + V((-1.0, -8.0, 1.55)), (0.02, 0.9, 0.5), emit("dc_scr", (0.15, 0.4, 0.8), 1.2), cl)
    text3d("OrbiTransfer", D + V((-0.985, -8.0, 1.6)), (math.radians(90), 0, math.radians(90)), 0.11, emit("dc_scr_t", (1, 1, 1), 4.0), cl, font=FONT)
    text3d("your files · videos · games", D + V((-0.985, -8.0, 1.45)), (math.radians(90), 0, math.radians(90)), 0.045, emit("dc_scr_t2", (0.7, 0.9, 1.0), 3.0), cl, font=FONT)
    tray = flat("dc_tray", (0.6, 0.6, 0.62), rough=0.4, metal=0.8)
    for side in (-1, 1): box("dc_tray", D + V((side * 1.6, 0, 2.6)), (0.6, 26, 0.08), tray, cl)
    lamp = emit("dc_lamp", (0.85, 0.92, 1.0), 1.6)
    for k in range(-6, 7): box("dc_lamp", D + V((0, k * 2.4, 3.2)), (0.3, 1.6, 0.04), lamp, cl)
    for k in range(-6, 7, 2): area_light("dc_down", D + V((0, k * 2.4, 3.1)), D + V((0, k * 2.4, 0)), 1.2, 220, (0.9, 0.95, 1.0), cl)
    box("dc_ceiling", D + V((0, 0, 3.3)), (8, 40, 0.1), flat("dc_ceil", (0.15, 0.15, 0.16), rough=0.6), cl)
    for sy in (-1, 1): box("dc_end", D + V((0, sy * 13.6, 1.65)), (8, 0.1, 3.3), flat("dc_end_m", (0.2, 0.21, 0.23), 0.6), cl)
    # the yellow fibre tray carrying everything out: pulses leaving along it
    pk = box("dc_pk_src", (0, 0, 0), (0.06, 0.2, 0.03), emit("dc_pk", (0.45, 0.85, 1.0), 10.0), cl); DCH["pk"] = Inst("dc_pk", pk, 60, cl)
def dc_state(t, flow=0.0):
    DCH["vor"].inputs["W"].default_value = t * 2.0
    P = []
    if flow > 0:
        for side in (-1, 1):
            for i in range(30): P.append(DC + V((side * 1.6, -8 + ((t * 4 + i * 0.55) % 16.0), 2.68)))
    DCH["pk"].set(P)

# ---------------------------------------------------------------- overlays out, render, CLI
def dump_ov(t, path_):
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene; cam = W_["cam"]; bpy.context.view_layer.update()
    def pr(q):
        v = world_to_camera_view(sc, cam, V(q)); return [v.x * 1080, (1 - v.y) * 1920, v.z]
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
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    build()
    if cmd == "still":
        ts = [float(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
        for t in ts:
            state(t); dump_ov(t, os.path.join(OUT, f"still_{t:06.2f}.json")); render_to(os.path.join(OUT, f"still_{t:06.2f}.png"), rs, smp)
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True); os.makedirs(os.path.join(OUT, "ov"), exist_ok=True)
        for f in range(a, b):
            state(f / FPS); dump_ov(f / FPS, os.path.join(OUT, "ov", f"{f:05d}.json")); render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, smp)
    elif cmd == "probe":   # run a small script against the built scene (debug)
        exec(open(argv[1]).read())
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "net.blend"))
