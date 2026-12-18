# The AI-chip long film (YouTube landscape, ~5.5 min) and its short cut (portrait, ~2.5 min), built and rendered in Blender
# (bpy 5.3, Cycles). Why humans built chips with switches smaller than a germ, and how those switches let an AI answer you:
# 1945 room-sized computer -> bulbs as bits -> 2 + 1 in logic gates -> the 1947 transistor -> the chip -> printing with
# light -> nanometres (hair, germ, transistor) -> tokens, numbers, a neural network, attention, scores -> why small.
# Shared sets come from the chip film (fab, litho, tin drop, nanometre field, package, data centre) and the internet film
# (his room, the phone); everything is made here in code from CC0 Poly Haven textures/HDRIs and MIT Rocketbox people.
# The picture is a pure function of time t (s). render.json "aspect": "land" (1920x1080) or "port" (1080x1920).
#   /tmp/bv/bin/python ai.py still  t1,t2,...  [rs] [samples]   -> build/still_<t>.png
#   /tmp/bv/bin/python ai.py frames a b        [rs] [samples]   -> build/frames/%05d.png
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
    co.data.clip_end = max(60000.0, dist * 30.0)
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
def tile_img(text, w=640, h=240, bg=(18, 26, 48), fg=(255, 255, 255), edge=(90, 160, 255), px=120):
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (w, h), bg); d = ImageDraw.Draw(im); d.rounded_rectangle([4, 4, w - 5, h - 5], 36, outline=edge, width=10)
    f = font(px); bb = d.textbbox((0, 0), text, font=f)
    while bb[2] - bb[0] > w - 60: px -= 8; f = font(px); bb = d.textbbox((0, 0), text, font=f)
    d.text(((w - (bb[2] - bb[0])) / 2 - bb[0], (h - (bb[3] - bb[1])) / 2 - bb[1]), text, font=f, fill=fg); return im
def tile(name, text, w, cl, h=None, **kw):
    """A glowing word tile (rounded slab with the word printed on its face, facing -y)."""
    h = h or w * 0.375; im = tile_img(text, 640, int(640 * h / w), **kw)
    o = img_plane(name, im, w, h, cl, emit_s=1.4, rough=0.3); o.rotation_euler = (math.radians(90), 0, 0); return o

# ---------------------------------------------------------------- the phone screens for this film (an AI chat, no real brand)
def screen_images():
    from PIL import Image, ImageDraw
    W_, H_ = 720, 1480; out = {}
    def chat(q, a=None, dots=False, typing=None):
        im = Image.new("RGB", (W_, H_), (14, 15, 20)); d = ImageDraw.Draw(im)
        d.text((40, 40), "9:41", font=font(34), fill=(255, 255, 255))
        for k in range(4): d.rectangle([600 + k * 18, 70 - k * 8, 612 + k * 18, 74], fill=(255, 255, 255))
        d.ellipse([40, 130, 110, 200], fill=(120, 90, 255)); d.text((130, 140), "AI helper", font=font(46), fill=(255, 255, 255))
        d.line([(0, 230), (W_, 230)], fill=(40, 42, 52), width=3)
        y = 300
        if q:
            f = font(44); lines = []; cur = ""
            for w in q.split():
                if d.textlength(cur + " " + w, font=f) > 470 and cur: lines.append(cur); cur = w
                else: cur = (cur + " " + w).strip()
            lines.append(cur); hh = 70 * len(lines) + 50
            d.rounded_rectangle([W_ - 560, y, W_ - 40, y + hh], 36, fill=(60, 110, 255))
            for i, l in enumerate(lines): d.text((W_ - 530, y + 25 + i * 70), l, font=f, fill=(255, 255, 255))
            y += hh + 40
        if dots:
            d.rounded_rectangle([40, y, 260, y + 100], 36, fill=(38, 40, 50))
            for k in range(3): d.ellipse([85 + k * 50, y + 38, 115 + k * 50, y + 68], fill=(170, 175, 190))
        if a:
            f = font(44); lines = []; cur = ""
            for w in a.split():
                if d.textlength(cur + " " + w, font=f) > 520 and cur: lines.append(cur); cur = w
                else: cur = (cur + " " + w).strip()
            lines.append(cur); hh = 70 * len(lines) + 50
            d.rounded_rectangle([40, y, 620, y + hh], 36, fill=(38, 40, 50))
            for i, l in enumerate(lines): d.text((70, y + 25 + i * 70), l, font=f, fill=(240, 240, 245))
        d.rounded_rectangle([30, H_ - 170, W_ - 30, H_ - 70], 50, fill=(30, 32, 40))
        d.text((70, H_ - 145), typing if typing is not None else "Ask anything...", font=font(40, True), fill=(230, 230, 235) if typing else (120, 124, 140))
        d.rounded_rectangle([250, H_ - 40, 470, H_ - 30], 5, fill=(200, 200, 205))
        return im
    out["game"] = chat(None)
    out["ask"] = chat(None, typing="How can a tiny chip answer anything?")
    out["ask2"] = chat("How can a tiny chip answer anything?", dots=True)
    out["fr0"] = chat(None, typing="What is the capital of France?")
    out["fr1"] = chat("What is the capital of France?", dots=True)
    out["fr2"] = chat("What is the capital of France?", a="The capital of France is Paris.")
    out["send"] = out["game"]
    return {k: pil_img("scr_" + k, v) for k, v in out.items()}

# ================================================================ STATION L: 1945, a room-sized computer of glass tubes (real scale)
ENI = V((0, 0, 0)); EN = {}
def tube_src(cl):
    """One vacuum tube (~7 cm): black base, glass bulb, grey plate inside, an orange glowing heater. One mesh, 4 materials."""
    bm = bmesh.new(); mats = [flat("vt_base", (0.03, 0.025, 0.02), 0.5), thin_glass("vt_glass", (1.0, 0.45, 0.12)), flat("vt_plate", (0.35, 0.35, 0.37), 0.4, 0.8), val_emit("vt_heat", (1.0, 0.42, 0.08), 6.0)]
    def add(fn, mi):
        n0 = len(bm.faces); fn()
        bm.faces.ensure_lookup_table()
        for f in list(bm.faces)[n0:]: f.material_index = mi
    def cylz(r, z0, z1, seg=16):
        m_ = Matrix.Translation((0, 0, (z0 + z1) / 2)); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0, matrix=m_)
    add(lambda: cylz(0.0135, 0.0, 0.016), 0)
    def bulb():
        prof = [(0.0115, 0.016), (0.0118, 0.05), (0.009, 0.062), (0.004, 0.068), (0.0005, 0.069)]
        vs = []
        for k in range(16):
            a = k / 16 * math.tau; vs.append([bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for (r, z) in prof])
        for k in range(16):
            for j in range(len(prof) - 1): bm.faces.new((vs[k][j], vs[(k + 1) % 16][j], vs[(k + 1) % 16][j + 1], vs[k][j + 1]))
    add(bulb, 1)
    add(lambda: bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0, 0, 0.036)) @ Matrix.Diagonal((0.012, 0.004, 0.03, 1))), 2)
    add(lambda: cylz(0.0018, 0.022, 0.05, 8), 3)
    me = bpy.data.meshes.new("vtube"); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new("vtube", me); cl.objects.link(o); EN["heat_m"] = mats[3]; EN["glass_m"] = mats[1]
    for m_ in (mats[3], mats[1]): add_blink(m_, lo=0.12, rmin=0.25, rmax=1.1, duty=0.55)   # same random per tube: heater + glass glow together
    return o
def build_eniac():
    cl = coll("eniac"); E_ = ENI; g = random.Random(45)
    conc = pbr("en_floor", "concrete_floor_worn_001", 3.0, tint=(0.7, 0.68, 0.64)); plaster = pbr("en_wall", "plastered_wall_04", 2.5, tint=(0.78, 0.76, 0.7))
    box("en_floor", E_ + V((0, 0, -0.1)), (20, 14, 0.2), conc, cl); box("en_ceil", E_ + V((0, 0, 3.6)), (20, 14, 0.2), plaster, cl)
    for (c, s3) in (((0, 7.0, 1.8), (20, 0.2, 3.6)), ((0, -7.0, 1.8), (20, 0.2, 3.6)), ((-10, 0, 1.8), (0.2, 14, 3.6)), ((10, 0, 1.8), (0.2, 14, 3.6))):
        box("en_wall", E_ + V(c), s3, plaster, cl)
    for k in range(-3, 4):   # ceiling lights (1940s fluorescent fittings)
        box("en_lamp", E_ + V((k * 2.6, 0, 3.47)), (0.18, 2.4, 0.06), emit("en_lamp_m", (1.0, 0.95, 0.85), 3.0), cl)
        area_light("en_l", E_ + V((k * 2.6, 0, 3.4)), E_ + V((k * 2.6, 0, 0)), 1.6, 260, (1.0, 0.92, 0.82), cl)
    # the U of panels: 16 along the back wall, 12 down each side (ENIAC: 40 panels, 2.4 m tall, ~24 m of them)
    pm = flat("en_panel", (0.1, 0.1, 0.11), 0.45, 0.4); pm2 = flat("en_frame", (0.22, 0.22, 0.23), 0.4, 0.6); knob = flat("en_knob", (0.85, 0.85, 0.8), 0.3, 0.2)
    neon = val_emit("en_neon", (1.0, 0.35, 0.1), 4.0); EN["neon"] = neon; add_blink(neon, lo=0.04, rmin=0.8, rmax=3.0, duty=0.5)
    slots = []
    for i in range(16): slots.append((E_ + V((-9.0 + 0.6 * (i + 0.5) + 0.2, 6.3, 0)), 0.0))
    for i in range(12):
        slots.append((E_ + V((-9.3, 5.6 - 0.6 * (i + 0.5), 0)), math.pi / 2)); slots.append((E_ + V((0.6, 5.6 - 0.6 * (i + 0.5), 0)), -math.pi / 2))
    tube = tube_src(cl); TP = []; TR = []
    for (c, rz) in slots:
        Rz = Matrix.Rotation(rz, 3, "Z"); fwd = Rz @ V((0, -1, 0)); side = Rz @ V((1, 0, 0))
        p = box("en_cab", c + V((0, 0, 1.2)) - fwd * 0.1, (0.58, 0.6, 2.4), pm, cl, 0.01); p.rotation_euler.z = rz
        face = c + fwd * 0.3
        for sx in (-1, 1):   # the open rack's side posts (the tubes stand in front of the back plate)
            q = box("en_post", face + side * (0.28 * sx) + V((0, 0, 1.2)) - fwd * 0.05, (0.025, 0.12, 2.4), pm2, cl); q.rotation_euler.z = rz
        # tube racks: 5 shelves of 9 tubes, standing on a shelf lip, set into the panel
        for r_ in range(5):
            z = 0.55 + r_ * 0.3; sh = box("en_shelf", face + V((0, 0, z - 0.005)) - fwd * 0.04, (0.54, 0.1, 0.01), pm2, cl); sh.rotation_euler.z = rz
            for j in range(9): TP.append(face + side * (-0.24 + j * 0.06) + V((0, 0, z)) - fwd * 0.04); TR.append((0, 0, rz))
        # the top: a row of neon digit lamps and dials
        for j in range(10):
            sphere("en_neonb", face + side * (-0.225 + j * 0.05) + V((0, 0, 2.15)) + fwd * 0.005, 0.009, neon, cl, 8, 6)
        for j in range(4):
            cyl("en_dial", face + side * (-0.18 + j * 0.12) + V((0, 0, 0.32)), face + side * (-0.18 + j * 0.12) + V((0, 0, 0.32)) + fwd * 0.02, 0.022, knob, cl, 16)
    # patch cables hanging between panels (back wall)
    cab = flat("en_cable", (0.02, 0.02, 0.02), 0.5)
    for k in range(14):
        a = E_ + V((-8.4 + k * 0.6, 5.98, 2.0 + g.uniform(-0.2, 0.1))); b = a + V((g.uniform(0.6, 1.5), 0, g.uniform(-0.1, 0.2)))
        curve_tube("en_patch", [a, (a + b) / 2 + V((0, -0.06, -g.uniform(0.25, 0.6))), b], 0.006, cab, cl)
    # one hero tube (not instanced): burns out and gets swapped
    h = box("en_hero_mark", E_ + V((0, 0, -5)), (0.01, 0.01, 0.01), pm2, cl); h.hide_render = True
    EN["hero_i"] = 16 * 45 + 3 * 9 + 4   # panel 16 (first on the left side), 4th shelf, middle
    hp = TP[EN["hero_i"]]; EN["hero_at"] = hp + V((0, 0, 0.04))
    hm = val_emit("vt_heat_hero", (1.0, 0.42, 0.08), 6.0); EN["hero_heat"] = hm
    hg = thin_glass("vt_glass_hero", (1.0, 0.45, 0.12)); EN["hero_glass"] = hg
    ht = tube.copy(); ht.data = tube.data.copy(); ht.data.materials[3] = hm; ht.data.materials[1] = hg; cl.objects.link(ht); ht.hide_render = False; ht.location = hp; ht.rotation_euler = TR[EN["hero_i"]]; EN["hero"] = ht
    EN["hero_rz"] = TR[EN["hero_i"]][2]
    hi = EN["hero_i"]; EN["tubes"] = Inst("en_tubes", tube, len(TP) - 1, cl); EN["tubes"].set(TP[:hi] + TP[hi + 1:], TR[:hi] + TR[hi + 1:]); EN["tube_pts"] = TP
    # a card reader + a function table on wheels (rotary switches)
    box("en_reader", E_ + V((-4.0, 2.0, 0.55)), (1.0, 0.6, 1.1), flat("en_rd", (0.35, 0.37, 0.4), 0.4, 0.3), cl, 0.02)
    ft = E_ + V((-6.2, 2.4, 0)); box("en_table", ft + V((0, 0, 0.95)), (1.5, 0.35, 1.3), pm, cl, 0.01)
    for i in range(10):
        for j in range(6): cyl("en_rot", ft + V((-0.65 + i * 0.145, -0.18, 0.5 + j * 0.16)), ft + V((-0.65 + i * 0.145, -0.2, 0.5 + j * 0.16)), 0.035, knob, cl, 12)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl("en_wheel", ft + V((sx * 0.65, sy * 0.12, 0.08)), ft + V((sx * 0.65, sy * 0.12 + 0.03, 0.08)), 0.08, cab, cl, 16)
    EN["heat_glow"] = point_light("en_heat", E_ + V((-4, 5.2, 1.4)), 0.0, (1.0, 0.45, 0.15), cl, 1.0)
def eniac_state(t, dead=0.0, swap=0.0):
    """dead 0..1: the hero tube's heater fades out (burned out); swap 0..1: it is lifted out and a new one goes in."""
    mat_val(EN["heat_m"], 8.0 + 1.5 * math.sin(t * 2.3)); mat_val(EN["neon"], 2.5 + 2.0 * (0.5 + 0.5 * math.sin(t * 9.0)))
    k = 1 - sm(dead) + sm(clamp(swap * 2 - 1))
    flick = 1.0 if dead <= 0 or dead >= 1 else (0.3 + 0.7 * (math.sin(t * 60) > 0))
    mat_val(EN["hero_heat"], 8.0 * k * flick); mat_val(EN["glass_m"], 0.045); mat_val(EN["hero_glass"], 0.06 * k * flick)
    lift = math.sin(math.pi * clamp(swap)) * 0.09; EN["hero"].location = EN["tube_pts"][EN["hero_i"]] + V((0, 0, lift))

# ================================================================ STATION M: light bulbs that count in binary (a workbench, real scale)
BUL = V((0, 0, 0)); BU = {}
def bulb_obj(name, c, cl):
    """A 40 W style bulb on a porcelain socket: glass, filament (glows), brass screw base. Returns its lamp material."""
    sock = flat("bu_sock", (0.92, 0.9, 0.86), 0.25); brass = flat("bu_brass", (0.85, 0.65, 0.3), 0.3, 1.0)
    cyl(name + "_sock", c, c + V((0, 0, 0.025)), 0.03, sock, cl, 32)
    cyl(name + "_base", c + V((0, 0, 0.025)), c + V((0, 0, 0.05)), 0.0135, brass, cl, 24)
    prof = [(0.0135, 0.05), (0.016, 0.06), (0.026, 0.085), (0.031, 0.11), (0.03, 0.13), (0.022, 0.148), (0.01, 0.156), (0.0005, 0.158)]
    gm = thin_glass(name + "_glass", (1.0, 0.8, 0.5)); o = lathe(name + "_glass", [(r, z) for (r, z) in prof], gm, cl, 48); o.location = c
    lm = val_emit(name + "_fil", (1.0, 0.72, 0.35), 0.0)
    fil = [c + V((-0.008, 0, 0.098)), c + V((-0.004, 0, 0.104)), c + V((0, 0, 0.098)), c + V((0.004, 0, 0.104)), c + V((0.008, 0, 0.098))]
    for a_, b_ in zip(fil, fil[1:]): cyl(name + "_fil", a_, b_, 0.0007, lm, cl, 6)
    for x in (-0.008, 0.008): cyl(name + "_lead", c + V((x * 0.5, 0, 0.055)), c + V((x, 0, 0.098)), 0.0005, flat("bu_lead", (0.6, 0.6, 0.6), 0.3, 1.0), cl, 6)
    glow = val_emit(name + "_halo", (1.0, 0.78, 0.45), 0.0, clear=True); h = sphere(name + "_halo", c + V((0, 0, 0.103)), 0.026, glow, cl, 24, 12); h.visible_shadow = False
    pl = point_light(name + "_L", c + V((0, 0, 0.105)), 0.0, (1.0, 0.75, 0.45), cl, 0.01)
    return dict(fil=lm, halo=glow, light=pl, c=c, glass=gm)
def thin_glass(name, glow_rgb=(1.0, 0.8, 0.5)):
    """A blown-glass shell (thin: no refraction): clear with edge reflections; 'val' adds a warm glow when lit."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"])
    tr = N.new("ShaderNodeBsdfTransparent"); gl = N.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = 0.04
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.25; mx = N.new("ShaderNodeMixShader")
    L.new(lw.outputs["Fresnel"], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*glow_rgb, 1); v = N.new("ShaderNodeValue"); v.outputs[0].default_value = 0.0; m["val"] = v.name
    L.new(v.outputs[0], em.inputs["Strength"]); ad = N.new("ShaderNodeAddShader"); L.new(mx.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1])
    L.new(ad.outputs[0], N["Material Output"].inputs["Surface"]); return m
def set_bulb(b, k):
    mat_val(b["fil"], 60.0 * k); mat_val(b["halo"], 2.0 * k); mat_val(b["glass"], 0.35 * k); b["light"].data.energy = 10.0 * k
def build_bulbs():
    cl = coll("bulbs"); B_ = BUL
    wood = flat("bu_wood", (0.42, 0.27, 0.15), 0.45); top = pbr("bu_bench", "laminate_floor_02", 1.0, tint=(0.8, 0.7, 0.6))
    box("bu_table", B_ + V((0, 0, -0.03)), (3.0, 1.6, 0.06), top, cl)
    box("bu_board", B_ + V((0, 0.05, 0.012)), (0.9, 0.42, 0.024), wood, cl, 0.004)
    plaster = pbr("bu_wall", "plastered_wall_04", 2.0, tint=(0.55, 0.6, 0.68)); box("bu_wall", B_ + V((0, 1.2, 0.8)), (4, 0.1, 2.0), plaster, cl)
    BU["bulbs"] = []; BU["switch"] = []; BU["digit"] = []
    plate = flat("bu_plate", (0.75, 0.6, 0.3), 0.3, 1.0); lever_m = flat("bu_lever", (0.1, 0.1, 0.1), 0.3, 0.5)
    on_m = emit("bu_one", (1.0, 0.82, 0.3), 3.0); off_m = emit("bu_zero", (0.5, 0.55, 0.62), 1.2); BU["on_m"], BU["off_m"] = on_m, off_m
    for i in range(4):
        x = (i - 1.5) * 0.2; c = B_ + V((x, 0.1, 0.024))
        BU["bulbs"].append(bulb_obj(f"bu_b{i}", c, cl))
        # the toggle switch in front of the bulb (lever pivots about x)
        box("bu_swbase", B_ + V((x, -0.08, 0.034)), (0.04, 0.06, 0.02), flat("bu_swb", (0.12, 0.12, 0.13), 0.4), cl, 0.003)
        lv = cyl("bu_lever", (0, 0, 0), (0, 0, 0.035), 0.004, lever_m, cl, 10); lv.location = B_ + V((x, -0.08, 0.044)); BU["switch"].append(lv)
        # the place value on a brass plate behind (8 4 2 1)
        box("bu_plate", B_ + V((x, 0.23, 0.026)), (0.09, 0.05, 0.004), plate, cl, 0.002)
        tv = text3d(str(8 >> i), B_ + V((x, 0.23, 0.0285)), (0, 0, 0), 0.035, flat("bu_eng", (0.15, 0.1, 0.05), 0.5), cl, font=FONT)
        # the bit it shows (a lit 1 or a grey 0) in front of the switch
        d = text3d("0", B_ + V((x, -0.17, 0.026)), (0, 0, 0), 0.06, off_m, cl, font=FONT); BU["digit"].append(d)
    # wires: battery -> each switch -> each bulb (copper), the battery pack at the right
    cu = flat("bu_cu", (0.85, 0.45, 0.25), 0.3, 1.0); BU["wire_m"] = val_emit("bu_wire", (1.0, 0.6, 0.25), 0.0)
    bat = B_ + V((0.38, -0.12, 0.024)); box("bu_bat", bat + V((0, 0, 0.02)), (0.09, 0.06, 0.04), flat("bu_batt", (0.12, 0.3, 0.75), 0.35), cl, 0.004)
    text3d("BATTERY", bat + V((0, 0, 0.0405)), (0, 0, 0), 0.012, flat("bu_bt", (1, 1, 1), 0.4), cl, font=FONT)
    BU["wires"] = []
    for i in range(4):
        x = (i - 1.5) * 0.2
        BU["wires"].append(curve_tube("bu_w", [bat + V((-0.045, 0, 0.01)), B_ + V((x + 0.05, -0.12, 0.026)), B_ + V((x, -0.1, 0.028))], 0.0012, cu, cl))
        curve_tube("bu_w2", [B_ + V((x, -0.05, 0.028)), B_ + V((x + 0.03, 0.03, 0.026)), B_ + V((x + 0.025, 0.1, 0.027))], 0.0012, cu, cl)
    BU["key"] = area_light("bu_key", B_ + V((-0.8, -1.0, 1.2)), B_, 1.2, 60, (1.0, 0.95, 0.9), cl)
    area_light("bu_fill", B_ + V((1.2, -0.6, 0.8)), B_, 1.0, 18, (0.8, 0.88, 1.0), cl)
def bulbs_state(bits, ks=None):
    """bits: 4 ints (left = 8s place); ks: optional per-bulb brightness 0..1 (for fades)."""
    for i in range(4):
        k = ks[i] if ks else float(bits[i])
        set_bulb(BU["bulbs"][i], k); BU["switch"][i].rotation_euler.x = math.radians(-30 + 60 * k)
        d = BU["digit"][i]; d.data.body = "1" if k > 0.5 else "0"; d.data.materials[0] = BU["on_m"] if k > 0.5 else BU["off_m"]

# ================================================================ STATION N: 2 + 1 on a board of logic gates (real scale, 1 m board)
ADD = V((0, 0, 0)); AD = {}
def seg7(name, c, s, cl):
    """A 7-segment digit (segment materials returned a..g), facing -y, height s."""
    w, h, th = s * 0.5, s * 0.5, s * 0.09; segs = {"a": ((0, h), True), "g": ((0, 0), True), "d": ((0, -h), True), "b": ((w / 2, h / 2), False), "c": ((w / 2, -h / 2), False), "f": ((-w / 2, h / 2), False), "e": ((-w / 2, -h / 2), False)}
    out = {}
    for k, ((x, z), hor) in segs.items():
        m = lamp_mat(f"{name}_{k}", (0.06, 0.02, 0.02), (1.0, 0.2, 0.12)); box(f"{name}_{k}", c + V((x, 0, z)), (w * 0.9, th, th) if hor else (th, th, h * 0.9), m, cl, th * 0.3); out[k] = m
    return out
DIG = {0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg"}
def build_adder():
    cl = coll("adder"); D_ = ADD
    top = pbr("ad_bench", "laminate_floor_02", 1.0, tint=(0.8, 0.7, 0.6)); box("ad_table", D_ + V((0, 0.3, -0.03)), (3.0, 2.0, 0.06), top, cl)
    plaster = pbr("ad_wall", "plastered_wall_04", 2.0, tint=(0.5, 0.56, 0.66)); box("ad_wall", D_ + V((0, 1.4, 0.8)), (4, 0.1, 2.0), plaster, cl)
    board = flat("ad_board", (0.05, 0.22, 0.14), 0.45); box("ad_board", D_ + V((0, 0.3, 0.01)), (1.0, 0.8, 0.02), board, cl, 0.004)
    # the board stands up a little (tilted 60 deg back) so the camera sees it face-on: build it flat, then parent to a pivot
    piv = bpy.data.objects.new("ad_piv", None); cl.objects.link(piv); piv.location = D_ + V((0, 0.0, 0.0)); AD["piv"] = piv
    AD["rows"] = {}
    for r_, y in (("A", 0.6), ("B", 0.48), ("S", 0.04)):
        AD["rows"][r_] = []
        for i in range(4):
            x = (i - 1.5) * 0.2; c = D_ + V((x, y, 0.02)); m = lamp_mat(f"ad_l{r_}{i}", (0.05, 0.05, 0.06), (1.0, 0.78, 0.35) if r_ != "S" else (0.4, 1.0, 0.5))
            sphere(f"ad_lamp{r_}{i}", c + V((0, 0, 0.018)), 0.02, m, cl, 24, 12); cyl("ad_bezel", c, c + V((0, 0, 0.01)), 0.026, flat("ad_bz", (0.6, 0.6, 0.62), 0.3, 1.0), cl, 24)
            AD["rows"][r_].append(m)
    # gates: one XOR (the sum) + one AND (the carry) per column, little black boxes with a see-through lid
    lid = ghost_mat("ad_lid", (0.04, 0.04, 0.05), 0.3); AD["lid"] = lid; pin = flat("ad_pin", (0.8, 0.8, 0.82), 0.3, 1.0)
    AD["gates"] = []; AD["sw"] = []
    for i in range(4):
        x = (i - 1.5) * 0.2; gc_ = D_ + V((x, 0.27, 0.035))
        box("ad_gate", gc_, (0.11, 0.08, 0.03), lid, cl, 0.003)
        text3d("XOR", gc_ + V((0, -0.0, 0.0155)), (0, 0, 0), 0.022, flat("ad_gt", (1, 1, 1), 0.4), cl, font=FONT)
        for k in range(7): box("ad_pin", gc_ + V((-0.045 + k * 0.015, -0.045, -0.012)), (0.004, 0.012, 0.004), pin, cl)
        # inside: 4 tiny switches (levers) that the x-ray shows
        sws = []
        for k in range(4):
            lv = box("ad_sw", gc_ + V((-0.03 + k * 0.02, 0.0, -0.004)), (0.004, 0.02, 0.003), emit(f"ad_swm{i}{k}", (0.4, 0.85, 1.0), 2.0), cl); sws.append(lv)
        AD["sw"].append(sws); AD["gates"].append(gc_)
        if i < 3:
            ac = D_ + V((x - 0.1, 0.18, 0.03)); box("ad_and", ac, (0.06, 0.05, 0.02), flat("ad_andm", (0.08, 0.08, 0.09), 0.3), cl, 0.002)
            text3d("carry", ac + V((0, 0, 0.0105)), (0, 0, 0), 0.012, flat("ad_ct", (0.8, 0.8, 0.8), 0.4), cl, font=FONT)
    # copper traces: A and B lamps -> gate -> sum lamp (glow when their signal is 1)
    AD["traces"] = {}
    for i in range(4):
        x = (i - 1.5) * 0.2; gc_ = AD["gates"][i]
        for r_, y, dx in (("A", 0.6, -0.025), ("B", 0.48, 0.025)):
            m = val_emit(f"ad_t{r_}{i}", (1.0, 0.7, 0.3), 0.2)
            curve_tube("ad_tr", [D_ + V((x, y - 0.03, 0.022)), D_ + V((x + dx, (y + 0.31) / 2, 0.022)), gc_ + V((dx, 0.04, -0.013))], 0.002, m, cl); AD["traces"][(r_, i)] = m
        m = val_emit(f"ad_tS{i}", (0.4, 1.0, 0.5), 0.2)
        curve_tube("ad_tr", [gc_ + V((0, -0.04, -0.013)), D_ + V((x, 0.15, 0.022)), D_ + V((x, 0.07, 0.022))], 0.002, m, cl); AD["traces"][("S", i)] = m
    # the screen: a 7-segment digit in a small frame at the bottom right
    sc_c = D_ + V((0.62, 0.1, 0.12)); box("ad_scr", sc_c + V((0, 0.03, 0)), (0.2, 0.04, 0.26), flat("ad_scrf", (0.05, 0.05, 0.06), 0.4), cl, 0.01)
    AD["seg"] = seg7("ad_seg", sc_c + V((0, 0.005, 0)), 0.16, cl)
    for r_, y in (("A", 0.6), ("B", 0.48), ("S", 0.04)):
        text3d({"A": "2", "B": "1", "S": "answer"}[r_] if r_ != "S" else "answer", D_ + V((-0.52, y, 0.021)), (0, 0, 0), 0.04 if r_ != "S" else 0.03, flat("ad_lab", (1, 1, 1), 0.4), cl, align="RIGHT", font=FONT)
    text3d("+", D_ + V((-0.52, 0.54, 0.021)), (0, 0, 0), 0.05, flat("ad_lab2", (1, 0.85, 0.3), 0.4), cl, align="RIGHT", font=FONT)
    pul = sphere("ad_pulse_src", (0, 0, 0), 0.006, emit("ad_pulse", (1.0, 0.85, 0.4), 15.0), cl, 10, 5); AD["pulses"] = Inst("ad_pulses", pul, 60, cl)
    area_light("ad_key", D_ + V((-0.6, -0.9, 1.3)), D_ + V((0, 0.3, 0)), 1.4, 90, (1.0, 0.96, 0.9), cl)
    area_light("ad_fill", D_ + V((1.0, -0.5, 0.9)), D_ + V((0, 0.3, 0)), 1.0, 25, (0.8, 0.88, 1.0), cl)
def adder_state(t, A_=2, B_=1, ins=0.0, flow=0.0, out=0.0, digit=0.0, xray=0.0, rule=None):
    """ins: input lamps on; flow 0..1: signals travel to the gates; out 0..1: the sum lamps; digit: the screen shows A+B."""
    S_ = A_ + B_; bitsA = [(A_ >> (3 - i)) & 1 for i in range(4)]; bitsB = [(B_ >> (3 - i)) & 1 for i in range(4)]; bitsS = [(S_ >> (3 - i)) & 1 for i in range(4)]
    if rule is not None: bitsA, bitsB = [rule[0]] * 4, [rule[1]] * 4; bitsS = [rule[0] ^ rule[1]] * 4
    for i in range(4):
        mat_val(AD["rows"]["A"][i], ins * bitsA[i]); mat_val(AD["rows"]["B"][i], ins * bitsB[i]); mat_val(AD["rows"]["S"][i], out * bitsS[i])
        mat_val(AD["traces"][("A", i)], 0.15 + 3.0 * bitsA[i] * flow); mat_val(AD["traces"][("B", i)], 0.15 + 3.0 * bitsB[i] * flow); mat_val(AD["traces"][("S", i)], 0.15 + 3.0 * bitsS[i] * out)
    mat_val(AD["lid"], 1 - 0.85 * xray)
    for i, sws in enumerate(AD["sw"]):
        on = (bitsA[i] ^ bitsB[i]) if flow > 0.5 else 0
        for k, o in enumerate(sws): o.hide_render = xray <= 0.02; o.rotation_euler.z = math.radians(25 if (k + on) % 2 else -25)
    P = []
    if 0 < flow < 1 or (0 < out < 1):
        for i in range(4):
            x = (i - 1.5) * 0.2
            for r_, y, b_ in (("A", 0.57, bitsA[i]), ("B", 0.45, bitsB[i])):
                if b_ and 0 < flow < 1: P.append(ADD + V((x, lerp(y, 0.31, sm(flow)), 0.03)))
            if bitsS[i] and 0 < out < 1: P.append(ADD + V((x, lerp(0.23, 0.07, sm(out)), 0.03)))
    AD["pulses"].set(P)
    on_seg = DIG.get(S_, "") if digit > 0.5 else ""
    for k, m in AD["seg"].items(): mat_val(m, 0.9 if k in on_seg else 0.0)

# ================================================================ STATION O: Bell Labs, December 1947 - the first transistor (real scale)
BEN = V((0, 0, 0)); BE = {}
def build_bench():
    cl = coll("bench"); B_ = BEN
    wood = pbr("be_top", "laminate_floor_02", 0.8, tint=(0.55, 0.42, 0.3)); box("be_table", B_ + V((0, 0.2, -0.03)), (2.4, 1.2, 0.06), wood, cl)
    plaster = pbr("be_wall", "plastered_wall_04", 2.0, tint=(0.62, 0.6, 0.52)); box("be_wall", B_ + V((0, 1.0, 0.8)), (4, 0.1, 2.0), plaster, cl)
    brass = flat("be_brass", (0.8, 0.6, 0.3), 0.28, 1.0); ge = flat("be_ge", (0.18, 0.19, 0.21), 0.12, 0.9); plastic = glass("be_wedge", (0.92, 0.95, 1.0), 0.06, 1.49)
    gold = flat("be_gold", (1.0, 0.76, 0.33), 0.2, 1.0)
    T_ = B_ + V((0, 0, 0)); BE["tr_at"] = T_ + V((0, 0, 0.018))
    # the base: a brass block on a small stand, a germanium slab on top (~1 cm), the plastic triangle pressing two gold foil contacts on it
    box("be_stand", T_ + V((0, 0, 0.004)), (0.05, 0.05, 0.008), flat("be_bk", (0.06, 0.05, 0.04), 0.5), cl, 0.002)
    box("be_base", T_ + V((0, 0, 0.011)), (0.016, 0.016, 0.006), brass, cl, 0.0008)
    box("be_ge", T_ + V((0, 0, 0.0155)), (0.012, 0.012, 0.003), ge, cl, 0.0004)
    me = bpy.data.meshes.new("be_wedge"); h_ = 0.022; w_ = 0.016; d_ = 0.006
    vs = [(-w_ / 2, -d_ / 2, h_), (w_ / 2, -d_ / 2, h_), (0, -d_ / 2, 0), (-w_ / 2, d_ / 2, h_), (w_ / 2, d_ / 2, h_), (0, d_ / 2, 0)]
    me.from_pydata(vs, [], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]); wd = bpy.data.objects.new("be_wedge", me); cl.objects.link(wd); me.materials.append(plastic)
    wd.location = T_ + V((0, 0, 0.0172))
    for sx in (-1, 1):   # the gold foil down each slanted face, meeting ~50 um apart at the tip
        a = T_ + V((sx * 0.0004, -0.0031, 0.0172)); b = T_ + V((sx * w_ / 2 * 0.95, -0.0031, 0.0172 + h_ * 0.95))
        cyl("be_foil", a, b, 0.0006, gold, cl, 6)
    # the spring (a bent paperclip) pressing the wedge down, held by a post
    post = T_ + V((0.03, 0, 0.0)); cyl("be_post", post, post + V((0, 0, 0.055)), 0.0025, brass, cl, 12)
    sp = [post + V((0, 0, 0.05)), post + V((-0.015, 0, 0.052)), T_ + V((0.002, 0, 0.044)), T_ + V((0, 0, 0.04))]
    curve_tube("be_spring", sp, 0.0008, flat("be_steel", (0.75, 0.75, 0.78), 0.25, 1.0), cl)
    # three wires: emitter, collector (to the foils) and base (to the brass), out to terminals
    cu = flat("be_cu", (0.85, 0.45, 0.25), 0.3, 1.0); BE["wire_m"] = []
    for k, (a, b) in enumerate((((-0.007, -0.003, 0.03), (-0.08, -0.05, 0.003)), ((0.007, -0.003, 0.03), (0.08, -0.05, 0.003)), ((0, 0.008, 0.011), (0, 0.08, 0.003)))):
        curve_tube("be_wire", [T_ + V(a), T_ + (V(a) + V(b)) / 2 + V((0, 0, 0.03)), T_ + V(b)], 0.0007, cu, cl)
        cyl("be_term", T_ + V(b), T_ + V(b) + V((0, 0, 0.012)), 0.004, brass, cl, 12)
    # beside it: a vacuum tube of the time (about 10 cm) for size, a notebook, a desk lamp
    vt = B_ + V((0.14, 0.06, 0)); BE["vt_at"] = vt
    cyl("be_vtb", vt, vt + V((0, 0, 0.025)), 0.019, flat("be_vb", (0.03, 0.025, 0.02), 0.5), cl, 24)
    lathe("be_vtg", [(0.016, 0.025), (0.017, 0.08), (0.013, 0.098), (0.006, 0.106), (0.0006, 0.108)], glass("be_vtgl", (0.95, 0.97, 1), 0.04), cl, 32).location = vt
    box("be_vtp", vt + V((0, 0, 0.06)), (0.018, 0.006, 0.045), flat("be_vtpl", (0.3, 0.3, 0.32), 0.4, 0.8), cl)
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (900, 640), (236, 228, 205)); d = ImageDraw.Draw(im)
    for k in range(14): d.line([(40, 90 + k * 38), (860, 90 + k * 38)], fill=(150, 170, 200), width=2)
    d.text((60, 30), "Dec. 1947", font=font(46), fill=(30, 40, 80))
    for k, l in enumerate(["point contact on germanium", "two gold contacts ~0.05 mm apart", "small signal in -> bigger signal out", "it works!"]): d.text((60, 100 + k * 76), l, font=font(40, True), fill=(40, 50, 90))
    nb = img_plane("be_note", im, 0.21, 0.15, cl, 0.0, 0.7); nb.location = B_ + V((-0.2, 0.05, 0.002)); nb.rotation_euler = (0, 0, 0.12)
    lamp = B_ + V((-0.45, 0.35, 0)); cyl("be_lb", lamp, lamp + V((0, 0, 0.02)), 0.07, flat("be_lbm", (0.15, 0.3, 0.2), 0.35, 0.3), cl, 24)
    cyl("be_la", lamp + V((0, 0, 0.02)), lamp + V((0.15, -0.12, 0.38)), 0.008, flat("be_lam", (0.7, 0.7, 0.7), 0.3, 1), cl, 12)
    area_light("be_lamp", lamp + V((0.25, -0.2, 0.36)), T_, 0.12, 25, (1.0, 0.85, 0.65), cl)
    area_light("be_key", B_ + V((-0.4, -0.8, 0.9)), T_, 1.0, 45, (1.0, 0.95, 0.9), cl); area_light("be_rim", B_ + V((0.6, 0.6, 0.5)), T_, 0.8, 30, (0.7, 0.8, 1.0), cl)
    # the first integrated circuit (1958): a sliver of germanium ~11 x 1.6 mm with blobs and flying gold wires, on glass
    ic = B_ + V((0.0, -0.12, 0)); BE["ic_at"] = ic + V((0, 0, 0.004))
    box("be_icglass", ic + V((0, 0, 0.0015)), (0.03, 0.014, 0.003), glass("be_icg", (0.9, 0.95, 1), 0.08), cl, 0.0005)
    box("be_icbar", ic + V((0, 0, 0.0035)), (0.011, 0.0016, 0.0006), ge, cl)
    g = random.Random(3); BE["ic_parts"] = []
    for k in range(5): sphere("be_icblob", ic + V((-0.004 + k * 0.002, 0, 0.0039)), 0.0003, gold, cl, 8, 6)
    for k in range(6):
        a = ic + V((g.uniform(-0.005, 0.005), 0, 0.004)); b = ic + V((g.uniform(-0.009, 0.009), g.choice((-1, 1)) * 0.005, 0.0031))
        curve_tube("be_icw", [a, (a + b) / 2 + V((0, 0, 0.0025)), b], 0.00008, gold, cl)
    BE["ic"] = [o for o in cl.objects if o.name.startswith("be_ic")]
    pul = sphere("be_e_src", (0, 0, 0), 0.0006, emit("be_e", (0.4, 0.85, 1.0), 15.0), cl, 8, 4); BE["el"] = Inst("be_el", pul, 40, cl)
def bench_state(t, flow=0.0, ic=0.0):
    for o in BE["ic"]: o.hide_render = ic <= 0
    P = []
    if flow > 0:
        T_ = BEN
        for k in range(20):
            u = (t * 0.7 + k / 20) % 1.0; a = V((-0.08, -0.05, 0.004)); b = V((-0.004, -0.003, 0.02)); c = V((0.004, -0.003, 0.02)); d = V((0.08, -0.05, 0.004))
            p = a.lerp(b, u * 2) if u < 0.5 else c.lerp(d, (u - 0.5) * 2); P.append(T_ + p)
    BE["el"].set(P, None, [(flow,) * 3] * len(P))

# ================================================================ STATION P: inside the AI (a dark studio; 1 unit = 1 m, things float)
AIS = V((0, 0, 0)); AI = {}
QTOK = ["What", "is", "the", "capital", "of", "France", "?"]
ATOK = ["The", "capital", "of", "France", "is", "Paris", "."]
CAND = [("Paris", 0.92), ("Lyon", 0.03), ("Marseille", 0.02), ("Nice", 0.01), ("France", 0.01), ("London", 0.005)]
def build_ai():
    cl = coll("ai"); C_ = AIS; g = random.Random(12)
    fl = bpy.data.materials.new("ai_floor"); fl.use_nodes = True; b = fl.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.012, 0.014, 0.02, 1); b.inputs["Roughness"].default_value = 0.18; b.inputs["Metallic"].default_value = 0.3
    box("ai_floor", C_ + V((0, 0, -0.05)), (80, 80, 0.1), fl, cl)
    # the question bar, then its 7 token tiles (each 0.9 wide), and the answer tiles
    AI["qbar"] = tile("ai_qbar", "What is the capital of France?", 6.4, cl, 0.9, bg=(30, 60, 140), edge=(140, 190, 255))
    AI["qtok"] = [tile(f"ai_qt{k}", w, 0.95, cl, 0.42) for k, w in enumerate(QTOK)]
    AI["atok"] = [tile(f"ai_at{k}", w, 0.95, cl, 0.42, bg=(20, 60, 36), edge=(120, 240, 160)) for k, w in enumerate(ATOK)]
    # under each question token: a column of 8 numbers (bars: height = value, blue + / orange -)
    bar_p = val_emit("ai_barp", (0.3, 0.7, 1.0), 2.5); bar_n = val_emit("ai_barn", (1.0, 0.55, 0.2), 2.5); AI["bar_m"] = (bar_p, bar_n)
    AI["bars"] = []
    for k in range(7):
        col = []
        for j in range(8):
            v = g.uniform(-1, 1); o = box(f"ai_bar{k}{j}", (0, 0, 0), (1, 1, 1), bar_p if v > 0 else bar_n, cl); col.append((o, v))
        AI["bars"].append(col)
    AI["nums"] = [text3d(f"{v:+.2f}", (0, 0, 0), (math.radians(90), 0, 0), 0.11, emit("ai_num", (0.85, 0.92, 1.0), 2.0), cl, font=FONT) for (o, v) in AI["bars"][5]]
    # the neural network: 6 layers x 9 nodes, edges between neighbours (instanced thin rods), pulses along them
    node_m = val_emit("ai_node", (0.45, 0.8, 1.0), 2.0); AI["node_m"] = node_m
    LX = [-5 + 2 * i for i in range(6)]; LZ = [0.6 + 0.45 * j for j in range(9)]; AI["LX"], AI["LZ"] = LX, LZ
    AI["nodes"] = [[sphere(f"ai_n{i}{j}", C_ + V((x, 6.0, z)), 0.11, node_m, cl, 16, 8) for j, z in enumerate(LZ)] for i, x in enumerate(LX)]
    rod = cyl("ai_rod_src", (0, 0, 0), (0, 0, 1), 0.012, val_emit("ai_rod", (0.3, 0.55, 1.0), 0.8), cl, 6); AI["rod_m"] = rod.data.materials[0]
    E = []; R = []; S = []; AI["edges"] = []
    for i in range(5):
        for j in range(9):
            for k in range(9):
                a = C_ + V((LX[i], 6.0, LZ[j])); b = C_ + V((LX[i + 1], 6.0, LZ[k])); d = b - a
                E.append(a); R.append(tuple(V((0, 0, 1)).rotation_difference(d.normalized()).to_euler())); S.append((1, 1, d.length)); AI["edges"].append((a, b))
    AI["rods"] = Inst("ai_rods", rod, len(E), cl); AI["rod_data"] = (E, R, S)
    pul = sphere("ai_pul_src", (0, 0, 0), 0.05, emit("ai_pul", (0.6, 0.9, 1.0), 12.0), cl, 10, 5); AI["pul"] = Inst("ai_pul", pul, 400, cl)
    AI["pul_ph"] = [(g.randrange(len(AI["edges"])), g.random()) for _ in range(400)]
    # one weight (parameter) shown as a number on a highlighted edge
    AI["w_txt"] = text3d("0.73", C_ + V(((LX[2] + LX[3]) / 2, 5.95, 2.55)), (math.radians(90), 0, 0), 0.32, emit("ai_wtxt", (1.0, 0.85, 0.3), 4.0), cl, font=FONT)
    # a wall of numbers (all the parameters), behind the network
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (2400, 1200), (4, 6, 12)); d = ImageDraw.Draw(im); f = font(26, True)
    for y in range(0, 1200, 34):
        x = 8
        while x < 2380:
            s_ = f"{g.uniform(-1, 1):+.2f}"; d.text((x, y), s_, font=f, fill=(40 + g.randrange(60), 90 + g.randrange(80), 150 + g.randrange(100))); x += 92
    AI["wall"] = img_plane("ai_wall", im, 24, 12, cl, emit_s=0.8); AI["wall"].rotation_euler = (math.radians(90), 0, 0); AI["wall"].location = C_ + V((0, 12, 6))
    # pages of text that it "reads" while training
    AI["pages"] = []
    for k in range(10):
        im = Image.new("RGB", (600, 800), (232, 230, 222)); d = ImageDraw.Draw(im)
        for j in range(16): d.text((40, 40 + j * 46), " ".join(g.choice(["the", "Paris", "is", "capital", "France", "city", "of", "river", "a", "Europe", "big", "old", "people", "and"]) for _ in range(5)), font=font(30, True), fill=(40, 40, 50))
        o = img_plane(f"ai_page{k}", im, 0.6, 0.8, cl, emit_s=0.5); o.rotation_euler = (math.radians(90), 0, 0); AI["pages"].append(o)
    # word links it learned: France - Paris, capital - city (tiles + glowing curves)
    AI["lw"] = {w: tile(f"ai_lw_{w}", w, 1.3, cl, 0.5, bg=(40, 30, 70), edge=(200, 160, 255)) for w in ("France", "Paris", "capital", "city")}
    AI["link_m"] = val_emit("ai_link", (1.0, 0.8, 0.35), 0.0)
    AI["links"] = []
    for (a, b) in (("France", "Paris"), ("capital", "city")): AI["links"].append((a, b, None))
    # attention arcs from every question token to every other (curves made per frame would be slow: prebuilt, scaled by glow)
    AI["arc_m"] = {}; AI["arcs"] = []
    # multiply-add: 4 inputs x 4 weights -> 4 products -> one sum (tiles with numbers)
    AI["ma"] = {"x": [tile(f"ai_x{k}", s_, 0.8, cl, 0.4, bg=(20, 40, 90)) for k, s_ in enumerate(["0.5", "1.2", "-0.3", "0.8"])],
                "w": [tile(f"ai_w{k}", s_, 0.8, cl, 0.4, bg=(70, 50, 10), edge=(255, 200, 90)) for k, s_ in enumerate(["0.9", "0.1", "0.4", "0.7"])],
                "p": [tile(f"ai_p{k}", s_, 0.8, cl, 0.4, bg=(30, 30, 40), edge=(200, 200, 220)) for k, s_ in enumerate(["0.45", "0.12", "-0.12", "0.56"])],
                "s": tile("ai_sum", "= 1.01", 1.6, cl, 0.5, bg=(20, 70, 40), edge=(120, 255, 160))}
    AI["ops"] = [text3d(c, (0, 0, 0), (math.radians(90), 0, 0), 0.3, emit("ai_op", (1, 1, 1), 3.0), cl, font=FONT) for c in "××××"] + [text3d("+", (0, 0, 0), (math.radians(90), 0, 0), 0.3, emit("ai_op", (1, 1, 1), 3.0), cl, font=FONT) for _ in range(3)]
    # the AI chip from above: a grid of 48 x 30 little calculators (cores) on a dark die
    die = C_ + V((0, -30, 0)); AI["die"] = die
    box("ai_die", die + V((0, 0, 0.05)), (9.8, 6.4, 0.1), die_mat("ai_diem"), cl)
    box("ai_pkg", die + V((0, 0, -0.1)), (13, 9.5, 0.2), flat("ai_pkgm", (0.08, 0.3, 0.16), 0.4), cl)
    core = box("ai_core_src", (0, 0, 0), (0.17, 0.17, 0.03), obj_color_glow("ai_core_m"), cl, 0.01)
    AI["core_pts"] = [die + V((-4.7 + i * 0.2 + 0.1, -3.0 + j * 0.2 + 0.1, 0.12)) for j in range(30) for i in range(48)]
    AI["cores_on"] = Inst("ai_cores_on", box("ai_coreon_src", (0, 0, 0), (0.17, 0.17, 0.03), emit("ai_coreon", (0.35, 0.85, 1.0), 6.0), cl, 0.01), len(AI["core_pts"]), cl)
    AI["cores_off"] = Inst("ai_cores_off", box("ai_coreoff_src", (0, 0, 0), (0.17, 0.17, 0.03), flat("ai_coreoff", (0.12, 0.14, 0.18), 0.3, 0.6), cl, 0.01), len(AI["core_pts"]), cl)
    core.hide_render = True
    # probability bars: 6 candidate words, a bar each
    AI["cand"] = [tile(f"ai_c{k}", w, 1.3, cl, 0.45, bg=(40, 36, 20) if k else (90, 70, 10), edge=(255, 210, 90) if k == 0 else (160, 160, 180)) for k, (w, p) in enumerate(CAND)]
    AI["cbar_m"] = [val_emit(f"ai_cb{k}", (1.0, 0.78, 0.25) if k == 0 else (0.5, 0.6, 0.8), 2.5) for k in range(len(CAND))]
    AI["cbars"] = [box(f"ai_cbar{k}", (0, 0, 0), (1, 1, 1), AI["cbar_m"][k], cl) for k in range(len(CAND))]
    # comparison of sizes: two dies, big switches (4x4) vs small (16x16), same size; pulses travel across each
    AI["cmp"] = C_ + V((0, -60, 0))
    for side, n in ((-1, 4), (1, 16)):
        c0 = AI["cmp"] + V((side * 4.0, 0, 0)); box("ai_cdie", c0 + V((0, 0, 0.05)), (6, 6, 0.1), flat("ai_cd", (0.1, 0.11, 0.14), 0.3, 0.7), cl)
        s_ = 6.0 / n
        for i in range(n):
            for j in range(n): box("ai_csw", c0 + V((-3 + (i + 0.5) * s_, -3 + (j + 0.5) * s_, 0.12)), (s_ * 0.7, s_ * 0.7, 0.05), flat("ai_cswm", (0.3, 0.45, 0.7), 0.35, 0.5), cl)
    AI["heat_m"] = val_emit("ai_heat", (1.0, 0.3, 0.08), 0.0); AI["heat"] = box("ai_heat", AI["cmp"] + V((4.0, 0, 0.16)), (5.9, 5.9, 0.01), AI["heat_m"], cl)
    epul = sphere("ai_ce_src", (0, 0, 0), 0.08, emit("ai_ce", (0.5, 0.9, 1.0), 12.0), cl, 10, 5); AI["cel"] = Inst("ai_cel", epul, 80, cl)
    lk = sphere("ai_leak_src", (0, 0, 0), 0.05, emit("ai_leak", (1.0, 0.6, 0.2), 10.0), cl, 8, 4); AI["leak"] = Inst("ai_leak", lk, 60, cl)
    AI["leak_ph"] = [(g.uniform(-2.8, 2.8), g.uniform(-2.8, 2.8), g.random()) for _ in range(60)]
    area_light("ai_key", C_ + V((-6, -10, 12)), C_ + V((0, 0, 1)), 10, 1500, (0.8, 0.88, 1.0), cl)
    for k_, y_ in (("ai_key2", -30), ("ai_key3", -60)):   # (not seen in the glossy floor: the dies are shot from above)
        area_light(k_, C_ + V((-6, y_ - 10, 12)), C_ + V((0, y_, 0)), 10, 1500, (0.8, 0.88, 1.0), cl).visible_glossy = False
    # everything a beat switches on (hidden by ai_hide at the start of each AI beat)
    dyn = [AI["qbar"], AI["w_txt"], AI["wall"], AI["heat"]] + AI["qtok"] + AI["atok"] + [o for col in AI["bars"] for (o, v) in col] + AI["nums"] + AI["pages"] + list(AI["lw"].values())
    dyn += AI["ma"]["x"] + AI["ma"]["w"] + AI["ma"]["p"] + [AI["ma"]["s"]] + AI["ops"] + AI["cand"] + AI["cbars"] + [n_ for col in AI["nodes"] for n_ in col]
    AI["dyn"] = dyn; ai_hide()
def ai_hide():
    for o in AI["dyn"]: o.hide_render = True
    AI["rods"].set([]); AI["pul"].set([]); AI["cores_on"].set([]); AI["cores_off"].set([]); AI["cel"].set([]); AI["leak"].set([])
def place(o, p, s=1.0, show=True):
    o.location = V(p); o.scale = (s, s, s); o.hide_render = not show or s <= 0.001
def row_pts(n, c, w, gap=0.12, port_rows=False):
    """n tile centres in a row (landscape) or in rows of up to 4 (portrait) around c, facing the camera along +y."""
    if LAND or not port_rows or n <= 4:
        return [c + V(((k - (n - 1) / 2) * (w + gap), 0, 0)) for k in range(n)]
    per = 4 if n > 4 else n; rows = (n + per - 1) // per; out = []
    for k in range(n):
        r_, i = divmod(k, per); m = min(per, n - r_ * per); out.append(c + V(((i - (m - 1) / 2) * (w + gap), 0, ((rows - 1) / 2 - r_) * 0.62)))
    return out
def net_state(t, show=1.0, flow=0.0, hi=None, wall=0.0):
    for i, col in enumerate(AI["nodes"]):
        for n_ in col: n_.hide_render = show <= 0
    mat_val(AI["node_m"], 2.0 * show); mat_val(AI["rod_m"], 0.8 * show)
    E, R, S = AI["rod_data"]; AI["rods"].set(E if show > 0 else [], R, S)
    P = []
    if flow > 0:
        for (ei, ph) in AI["pul_ph"]:
            a, b = AI["edges"][ei]; li = ei // 81; u = ((t * 0.9 - li * 0.2 + ph) % 1.0); P.append(a.lerp(b, u))
    AI["pul"].set(P, None, [(flow,) * 3] * len(P))
    AI["wall"].hide_render = wall <= 0; AI["wall"].scale = (1, 1, 1)
    AI["w_txt"].hide_render = hi is None

def build_all_new():
    build_eniac(); build_bulbs(); build_adder(); build_bench(); build_ai()

# ================================================================ extra props for this film's beats
def build_extra():
    # nano: a human hair lying on the chip (70 um = 70,000 nm), for the size zoom hair -> germ -> transistors
    cl = bpy.data.collections["nano"]; bac_at = NANO + V((NG * GP * 0.55, NS * SP_ * 0.5, 400))
    z0 = NA["die_c"].z; NA["hair_at"] = V((bac_at.x - 52000, bac_at.y, z0 + 35000))
    hm = hair_mat() if "hair_mat" in globals() else flat("n_hair", (0.35, 0.2, 0.1), 0.4)
    NA["hair"] = cyl("n_hair", NA["hair_at"] + V((0, -600000, 0)), NA["hair_at"] + V((0, 600000, 0)), 35000, hm, cl, 64)
    # pkg: a small heap of sand beside the wafer (silicon comes from sand)
    cl = bpy.data.collections["pkg"]; K = PKG
    # a phone's chip (~15 x 15 mm, black, its memory stacked on top) beside the server chip, for the size comparison
    sa = K + V((0.062, -0.004, 0.0)); PK["soc_at"] = sa
    soc = [box("k_soc", sa + V((0, 0, 0.0004)), (0.015, 0.015, 0.0008), flat("k_soc_sub", (0.04, 0.12, 0.06), rough=0.5), cl),
           box("k_soc_top", sa + V((0, 0, 0.0012)), (0.0135, 0.0135, 0.0008), flat("k_soc_m", (0.006, 0.006, 0.008), rough=0.22), cl)]
    PK["soc"] = bpy.data.objects.new("k_soc_root", None); cl.objects.link(PK["soc"])
    for o in soc: o.parent = PK["soc"]
    sand = pbr("k_sand", "coast_sand_01", 0.05, tint=(0.95, 0.88, 0.75))
    c0 = K + V((-0.2, 0.06, 0))
    def hf(x, y): r2 = ((x - c0.x) ** 2 + (y - c0.y) ** 2) / 0.05 ** 2; return c0.z + 0.035 * math.exp(-r2) - 0.0005
    o = grid("k_sandheap", c0.x - 0.14, c0.x + 0.14, c0.y - 0.14, c0.y + 0.14, 0.004, hf, sand); move_to(o, cl); PK["sand"] = o
    # ai: a cartoon "photo" (a smiling face drawn in shapes, not a real person) and its pixel-number version
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (640, 640), (120, 180, 230)); d = ImageDraw.Draw(im)
    d.ellipse([140, 110, 500, 520], fill=(240, 200, 160)); d.ellipse([230, 250, 280, 300], fill=(40, 30, 30)); d.ellipse([360, 250, 410, 300], fill=(40, 30, 30))
    d.arc([240, 320, 400, 440], 20, 160, fill=(150, 40, 40), width=14); d.pieslice([140, 80, 500, 300], 180, 360, fill=(80, 50, 30))
    cl = bpy.data.collections["ai"]
    AI["photo"] = img_plane("ai_photo", im, 3.0, 3.0, cl, emit_s=1.2); AI["photo"].rotation_euler = (math.radians(90), 0, 0)
    px = im.resize((16, 16), Image.NEAREST); big_ = Image.new("RGB", (960, 960), (0, 0, 0)); d2 = ImageDraw.Draw(big_)
    for j in range(16):
        for i in range(16):
            c = px.getpixel((i, j)); d2.rectangle([i * 60, j * 60, i * 60 + 58, j * 60 + 58], fill=c); d2.text((i * 60 + 6, j * 60 + 20), str(sum(c) // 3), font=font(20, True), fill=(0, 0, 0) if sum(c) > 380 else (255, 255, 255))
    AI["photo_px"] = img_plane("ai_photopx", big_, 3.0, 3.0, cl, emit_s=1.2); AI["photo_px"].rotation_euler = (math.radians(90), 0, 0)
    AI["dyn"] += [AI["photo"], AI["photo_px"]]; AI["photo"].hide_render = True; AI["photo_px"].hide_render = True

STN = ["city", "fab", "drop", "nano", "pkg", "math", "dc", "eniac", "bulbs", "adder", "bench", "ai"]
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names
def build():
    W_.clear(); reset_core(); make_camera()
    build_city(); build_fab(); build_drop(); build_nano(); build_package(); build_math(); build_dc(); build_all_new(); build_extra()
    F_ = FAB; text3d("OrbiTransfer", F_ + V((-10.0, -10.48, 1.62)), (math.radians(90), 0, 0), 0.22, emit("c_scr_t", (1.0, 1.0, 1.0), 3.0), coll("fab"), font=FONT)
    box("c_scr", F_ + V((-10.0, -10.47, 1.62)), (1.3, 0.01, 0.42), emit("c_scr", (0.08, 0.25, 0.55), 1.0), coll("fab"))
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type in ("ARMATURE", "PARTICLE_SYSTEM"): m.show_viewport = False

# ================================================================ the timeline (works for the full film and the short cut)
ORDER = [l["key"] for l in json.load(open(os.path.join(ROOT, "script.json")))]
PRESENT = {l["key"] for l in LINES}
def KT(k):
    """Start of line k; a line the cut leaves out starts (and ends) where the next present line starts."""
    if k in PRESENT: return at(k)
    for k2 in ORDER[ORDER.index(k) + 1:]:
        if k2 in PRESENT: return at(k2)
    return DUR
def KE(k): return end(k) if k in PRESENT else KT(k)
def WW(k, word, n=0, frac=None):
    """Time of a word in line k (or a fraction of the line if the word is not found / the line is cut)."""
    if k not in PRESENT: return KT(k)
    hits = [w for w in WORDS.get(k, []) if w[0].lower().strip(",.?!:;").startswith(word.lower())]
    if len(hits) > n: return at(k) + hits[n][1]
    return at(k) + (frac if frac is not None else 0.0) * (end(k) - at(k))
def FR(k, u): return KT(k) + u * (KE(k) - KT(k))
TOP = 110 if LAND else 300
def BIG(t, text, t0, t1, px=84, color="#ffffff", sub=None, y=None, x=None):
    big(t, text, t0, t1, y=TOP if y is None else y, px=px, color=color, sub=sub, x=BW / 2 if x is None else x)
def PD(d): return d if LAND else d * 1.25
def PA(d): return d if LAND else d * 0.9    # portrait, AI word tiles: they stack in rows of 4, so come closer   # portrait: a little further back for subjects that are wider than tall
def phone_pg(d, dx=0.0, dy=0.0):
    n, f, s_ = HAND["frame"]; return PL(dx, -0.18 * d + dy, d), PL(dx, 0.004 + dy, 0)
def phone_look(t, d, dx=0.0, dy=0.0, fov=34):
    p, g = phone_pg(d, dx, dy); look_up(p, g, fov if not LAND else fov * 0.95, HAND["frame"][1])
def city(t, **kw): show_only("city"); world(light=0.35); city_state(t, **kw)

GROUPS = []
def group(first):
    def deco(fn): GROUPS.append((first, fn)); return fn
    return deco

def zoom_x(m):
    """A magnification shown as a round number: x1, x3, x40, x2,500, x110,000 (two significant figures, never 0)."""
    if m < 10: return max(1, int(round(m)))
    k = 10 ** (int(math.log10(m)) - 1); return int(round(m / k) * k)
def open_zoom(t, ts):
    """THE OPENING ZOOM (owner 2026-12-18): one unbroken microscope zoom from the whole chip down through its copper levels
    to one transistor, then back out as a germ lands on the field. Returns distance (log, monotone pieces), target, fov, view dir."""
    hn = NA["hero_at"] + V((0, 0, 20)); g0 = NANO + V((1100, 1200, 300)); d0v = V((-200, -3800, 2700))
    tg, tg2 = KT("a_giant") + 0.2, KT("a_giant") + 2.6
    xs = [ts, KE("a_tiny"), FR("a_dive", 0.3), FR("a_dive", 0.62), KE("a_dive") - 0.15, tg, tg2, max(tg2 + 0.5, KT("a_eniac"))]
    ls = [7.75, 6.75, 4.9, 3.55, 2.5, 2.5, math.log10(d0v.length * 0.98), math.log10(d0v.length * 1.08)]
    ld = mono(xs, ls, t); d = 10 ** ld
    D0 = V((0.0, -0.3, 1.0)).normalized(); Df = V((-0.15, -0.6, 0.79)).normalized()
    if t < tg:
        die_c = NA["die_c"]; off = die_c - hn
        g = hn + off * min(1.0, 0.33 * d * sm(clamp((ld - 4.3) / 1.2)) / off.length)
        dirv = D0.slerp(Df, sm(clamp((5.0 - ld) / 2.6)))
    else:
        u = ease(t, tg, tg2); g = hn.lerp(g0, u); dirv = Df.slerp(d0v.normalized(), u)
    return d, g, 40.0, dirv, ld

@group("q_how")
def g_open(t, s0, s1):
    ph = HAND["phone_at"]; ts = WW("a_tiny", "Let", frac=0.45)
    if t < ts:
        xr = ease(t, KT("a_tiny"), KT("a_tiny") + 0.9)
        city(t, screen="ask" if t < KE("q_how") - 0.4 else "ask2", xray=xr)
        if t < KT("a_tiny"):
            u = ease(t, 0.6, KE("q_how") - 0.4); p1, g1 = phone_pg(0.3)
            if LAND: p0, g0, f0 = CITY + V((-2.4, 7.4, 8.4)), HAND["phone_at"] + V((0.4, 0.4, 0.0)), 58   # the room, wide: him at the window
            else: p0, g0, f0 = OVS
            look_up(p0.lerp(p1, u), g0.lerp(g1, u), lerp(f0, 34, u), V((0, 0, 1)).lerp(HAND["frame"][1], ease(u, 0.55, 1.0)))
            BIG(t, "How can a tiny chip answer ANYTHING?", 1.0, KT("a_tiny"), px=58, color="#ffd34d")
        else:
            soc = PL(0.012, 0.045, 0.002); u = ease(t, KT("a_tiny") + 0.6, ts)
            p1, g1 = phone_pg(0.3); p2 = soc + (p1 - g1).normalized() * 0.07
            look_up(p1.lerp(p2, u), g1.lerp(soc, u), lerp(34, 30, u), HAND["frame"][1])
            lab(t, soc, "the chip", KT("a_tiny") + 0.8, ts, "#ffd34d")
            BIG(t, "billions of switches inside", KT("a_tiny") + 1.0, ts, px=60)
        fill(t, ts, (235, 245, 255), 0.35)
        return
    # under the microscope: the whole chip -> its blocks -> copper levels (peeled away from the top as we go down) ->
    # one transistor; then up again while a germ lands on the field of switches. No cut.
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
    d, g, fv, dirv, ld = open_zoom(t, ts); p = g + dirv * d; look(p, g, fv); cz = p.z
    tg = KT("a_giant") + 0.2
    clip = (15.0 + 0.4 * (cz - 34.0) * clamp((ld - 2.5) / 0.5)) if d < 6000 else 1e9
    if t >= tg: clip = 15.0   # back up: the wiring stays peeled, the germ lies on the switches themselves
    nano_state(t, dict(devs=1, bac=ease(t, tg + 0.3, tg + 1.4), wires=1.0, die=clamp((ld - 3.6) / 0.45) if t < tg else 0.0, surround=1,
                       win=1400.0 * clamp((4.6 - ld) / 0.6), clip=clip, frame=clamp((3.3 - ld) / 0.4) * (1 - ease(t, tg, tg + 0.6)), cut=0, bubble=0,
                       ewire=clamp((4.1 - ld) / 0.4), blink=1.0))
    NA["hair"].hide_render = True
    fill(t, ts, (235, 245, 255), 0.35); zoom_scale(t, d, fv)
    if t < tg: BIG(t, f"zoom  x{zoom_x(10 ** (7.75 - ld)):,}", ts + 0.3, tg, px=60, color="#7ee0ff")
    if d > 2e7: lab(t, NA["die_c"] + V((9e6, -12e6, 0)), "the chip", ts + 0.4, FR("a_dive", 0.2), "#ffd34d")
    if 6e4 < d < 2e6: lab(t, NA["die_c"].lerp(NA["hero_at"], 0.5) + V((0, 0, 3000)), "blocks of circuits", KE("a_tiny") - 0.4, FR("a_dive", 0.45), "#9fb6d6")
    if 600 < d < 6000 and t < tg: lab(t, NA["hero_at"] + V((300, 300, NA["top"] * 0.45)), "copper wires: layer on layer", FR("a_dive", 0.3), tg, "#ffb020")
    nlv = sum(1 for (_, _, z, th) in NA["wires"] if z - th / 2 < clip + 30) if d < 6000 else len(NA["wires"])
    if FR("a_dive", 0.25) < t < KE("a_dive") - 0.3: BIG(t, f"layer {max(1, nlv)}", FR("a_dive", 0.25), KE("a_dive") - 0.3, px=72, color="#ffb020", sub="going down", y=TOP + 110)
    if d < 1200 and t < tg + 0.4: lab(t, NA["hero_at"] + V((0, -27, 50)), "ONE switch (a transistor)", KE("a_dive") - 1.2, tg + 0.4, "#ffd34d")
    if t >= tg:
        lab(t, NANO + V((300, 300, 40)), "billions of tiny switches", tg + 0.3, s1, "#7ee0ff")
        lab(t, NA["bac"].location + V((0, 0, 360)), "a germ", tg + 1.2, s1, "#9be07e")
        BIG(t, "a germ looks like a GIANT!", FR("a_giant", 0.45), KT("a_back") + 1.4, px=64, color="#9be07e")
    BIG(t, "1945", KT("a_back") + 1.6, s1, px=110, color="#ffd34d", sub="back in time")
    fill(t, s1, (255, 214, 150), 0.4)

@group("a_eniac")
def g_eniac(t, s0, s1):
    E_ = ENI; show_only("eniac"); world(studio=1.0, light=0.08); hp = EN["hero_at"]
    dead = ease(t, WW("a_hot", "burned", frac=0.4) - 0.1, WW("a_hot", "burned", frac=0.4) + 0.7)
    sw0 = WW("a_hot", "Someone", frac=0.75); swap = ease(t, sw0, sw0 + 1.6) if "a_hot" in PRESENT else 0.0
    if "a_hot" not in PRESENT: dead = 0.0
    eniac_state(t, dead, swap)
    keys = [(s0, E_ + V((-4.3, -6.2, 1.75)), E_ + V((-4.3, 3.0, 1.25)), 64), (KT("a_tubes") + 0.2, E_ + V((-6.4, 0.5, 1.6)), E_ + V((-9.0, 3.2, 1.35)), 52),
            (KT("a_hot") + 0.6, hp + V((0.55, -0.32, 0.06)), hp, 40), (KE("a_hot"), hp + V((0.36, -0.2, 0.03)), hp, 36), (s1, E_ + V((-6.0, -1.5, 1.75)), E_ + V((-9.0, 3.0, 1.3)), 58)]
    p, g, fv = path(t, keys); look(p, g, PD(fv) if t < KT("a_tubes") else fv)
    fill(t, s0, (255, 214, 150), 0.4)
    BIG(t, "1945: a computer as big as a room", s0 + 0.3, WW("a_eniac", "weighed", frac=0.5), px=60)
    BIG(t, "27 tonnes", WW("a_eniac", "weighed", frac=0.5), KT("a_tubes"), px=96, color="#ffd34d", sub="as heavy as about 20 cars")
    BIG(t, "~18,000 glass tubes", WW("a_tubes", "eighteen", frac=0.3), KT("a_hot"), px=80, color="#ffb070", sub="each one an ON / OFF switch")
    lab(t, hp, "one tube = one switch", WW("a_tubes", "switching", frac=0.6), KT("a_hot") + 0.4, "#ffd34d")
    BIG(t, "150,000 watts", WW("a_hot", "power", frac=0.3), WW("a_hot", "burned", frac=0.4) + 0.2, px=88, color="#ff8a4d", sub="as hot as a room full of heaters")
    lab(t, hp, "burned out!", WW("a_hot", "burned", frac=0.4) + 0.4, sw0, "#ff5a4d")
    lab(t, hp, "swap in a new one", sw0 + 0.2, KE("a_hot"), "#7ee0ff")
    BIG(t, "smaller · faster · cheaper", KT("a_want") + 0.2, WW("a_want", "first", frac=0.55), px=70, color="#7ee0ff")
    BIG(t, "a better switch?", WW("a_want", "first", frac=0.55), s1, px=84, color="#ffd34d")
    fill(t, s1, (255, 240, 210), 0.35)

@group("q_switch")
def g_bulbs(t, s0, s1):
    B_ = BUL; show_only("bulbs"); world(studio=1.0, light=0.25); c3 = BU["bulbs"][3]["c"] + V((0, 0, 0.1))
    wide = (B_ + V((0.0, -0.92, 0.52)), B_ + V((0, 0.06, 0.06)), 38); close = (c3 + V((-0.06, -0.3, 0.1)), c3 + V((0, 0, -0.01)), 34)
    keys = [(s0, wide[0] + V((0.25, -0.2, 0.15)), wide[1], 40), (KT("a_bulb") + 0.3, close[0], close[1], close[2]), (KE("a_bulb") - 0.2, close[0] + V((0, 0.05, 0)), close[1], 32),
            (KT("a_bit") + 1.2, wide[0], wide[1], wide[2]), (s1, wide[0] + V((0, 0.1, -0.03)), wide[1], wide[2])]
    p, g, fv = path(t, keys); look(p, g, fv if not LAND else fv * 0.9)
    fill(t, s0, (255, 240, 210), 0.35)
    bits = [0, 0, 0, 0]
    if KT("a_bulb") <= t < KE("a_bulb") + 0.3:
        on = ease(t, WW("a_bulb", "On", frac=0.55) - 0.1, WW("a_bulb", "On", frac=0.55) + 0.15); bulbs_state(bits, [0, 0, 0, on])
        BIG(t, "OFF = 0", WW("a_bulb", "Off", frac=0.3), WW("a_bulb", "On", frac=0.55), px=96, color="#9fb6d6")
        BIG(t, "ON = 1", WW("a_bulb", "On", frac=0.55), KE("a_bulb") + 0.3, px=96, color="#ffd34d", sub="just two choices")
    elif t < KT("a_count") or "a_count" not in PRESENT:
        n_ = 0
        if "a_count" not in PRESENT and t > FR("a_bit", 0.55):   # the short cut: count 0..3 at the end of this line
            n_ = min(3, int((t - FR("a_bit", 0.55)) / max(0.3, (KE("a_bit") - FR("a_bit", 0.55)) / 4)))
        else: n_ = 1 if t < KE("a_bit") else 1
        bits = [(n_ >> (3 - i)) & 1 for i in range(4)]; bulbs_state(bits)
        lab(t, c3, "1 bulb = 1 bit", KT("a_bit") + 0.2, WW("a_bit", "Put", frac=0.35) + 0.6, "#ffd34d")
        for i in range(4): lab(t, B_ + V(((i - 1.5) * 0.2, 0.23, 0.03)), str(8 >> i), WW("a_bit", "patterns", frac=0.6), s1 if "a_count" not in PRESENT else KT("a_count"), "#c9a2ff")
        if "a_count" not in PRESENT and t > FR("a_bit", 0.55): BIG(t, f"{''.join(map(str, bits))} = {n_}", FR("a_bit", 0.55), s1, px=96, color="#ffd34d")
    else:
        ws = [WW("a_count", w, n, frac=fr) for (w, n, fr) in (("zero", 0, 0.02), ("one", 0, 0.25), ("two", 0, 0.5), ("three", 0, 0.75))]
        if WORDS.get("a_count") and not any(w[0].lower().startswith("zero") for w in WORDS["a_count"]): ws = [FR("a_count", f) for f in (0.02, 0.25, 0.5, 0.75)]
        n_ = max([i for i in range(4) if t >= ws[i] - 0.05] or [0])
        if t >= KT("a_elec"): n_ = 3
        bits = [(n_ >> (3 - i)) & 1 for i in range(4)]; bulbs_state(bits)
        BIG(t, f"{''.join(map(str, bits))}  =  {n_}", KT("a_count"), KT("a_elec") + 0.1, px=100, color="#ffd34d")
        for i in range(4): lab(t, B_ + V(((i - 1.5) * 0.2, 0.23, 0.03)), str(8 >> i), KT("a_count"), KT("a_elec"), "#c9a2ff")
        BIG(t, "numbers, made of electricity!", KT("a_elec") + 0.1, s1, px=64, color="#7ee0ff")
    fill(t, s1, (40, 60, 50), 0.35)

@group("q_add")
def g_adder(t, s0, s1):
    D_ = ADD; show_only("adder"); world(studio=1.0, light=0.25)
    rule_on = "a_rule" in PRESENT and KT("a_rule") <= t < KE("a_rule")
    f0 = KT("a_gates") if "a_gates" in PRESENT else KT("a_three"); flow = ease(t, f0 + 0.3, f0 + 1.6)
    o0 = KT("a_three") if "a_gates" in PRESENT else KT("a_three") + 1.6; out = ease(t, o0 + 0.2, o0 + 1.0)
    ins = ease(t, FR("a_conv", 0.12), FR("a_conv", 0.2)); insB = ease(t, FR("a_conv", 0.55), FR("a_conv", 0.62))
    rule = None
    if rule_on: rule = (0, 1) if t < FR("a_rule", 0.55) else (1, 1)
    A_ = 2 if ins > 0 else 0; B_ = 1 if insB > 0 else 0
    adder_state(t, A_, B_, 1.0 if (ins > 0 or rule) else 0.0, 1.0 if rule else flow, 1.0 if rule else out, ease(t, o0 + 0.9, o0 + 1.1), 1.0 if rule_on else 0.0, rule)
    gc = AD["gates"][3]
    main = (D_ + V((0.06, -0.62, 1.05)), D_ + V((0.04, 0.3, 0.0)), 46)
    keys = [(s0, main[0] + V((0, -0.2, 0.2)), main[1], main[2]), (KT("a_conv") + 0.4, main[0], main[1], main[2])]
    if "a_rule" in PRESENT:
        keys += [(KT("a_rule") + 0.4, gc + V((0.0, -0.2, 0.22)), gc, 34), (KE("a_rule") - 0.3, gc + V((0.0, -0.17, 0.18)), gc, 32)]
    keys += [(KT("a_three") + 0.5, main[0], main[1], main[2]), (s1, main[0] + V((0, -0.15, 0.12)), main[1], main[2])]
    p, g, fv = path(t, keys); look(p, g, PD(fv) if LAND is False and not rule_on else fv)
    fill(t, s0, (40, 60, 50), 0.35)
    BIG(t, "2 + 1 = ?", s0 + 0.3, KT("a_conv") + 0.2, px=110, color="#ffd34d")
    lab(t, D_ + V((0.3, 0.6, 0.04)), "2 = 0010", FR("a_conv", 0.15), KE("a_conv") + 0.6, "#ffd34d")
    lab(t, D_ + V((0.3, 0.48, 0.04)), "1 = 0001", FR("a_conv", 0.6), KE("a_conv") + 0.6, "#ffd34d")
    lab(t, AD["gates"][1], "logic gate: a few switches", KT("a_gates") + 0.6, KE("a_gates"), "#7ee0ff")
    if rule_on:
        BIG(t, "one ON = light", KT("a_rule"), FR("a_rule", 0.55), px=78, color="#7ee0ff", sub="0 + 1 = 1")
        BIG(t, "both ON = dark, carry 1", FR("a_rule", 0.55), KE("a_rule"), px=70, color="#ffb070", sub="1 + 1 = 10")
    BIG(t, "0011 = 3", o0 + 1.0, KE("a_three") + 0.3, px=110, color="#8dff9c")
    BIG(t, "it doesn't know what 3 is", KT("a_noknow") + 0.2, s1, px=60, sub="it just follows the switches")
    fill(t, s1, (255, 230, 190), 0.35)

@group("a_1947")
def g_bench(t, s0, s1):
    B_ = BEN; T_ = BE["tr_at"]; show_only("bench"); world(studio=1.0, light=0.2)
    bench_state(t, flow=ease(t, FR("a_1947", 0.7), FR("a_1947", 0.85)), ic=0.0)
    keys = [(s0, B_ + V((0.05, -0.62, 0.36)), B_ + V((0.04, 0.02, 0.04)), 40), (FR("a_1947", 0.5), T_ + V((-0.04, -0.11, 0.07)), T_ + V((0, 0, 0.006)), 30), (s1, T_ + V((-0.03, -0.085, 0.05)), T_ + V((0, 0, 0.006)), 28)]
    p, g, fv = path(t, keys); look(p, g, fv)
    fill(t, s0, (255, 230, 190), 0.35)
    BIG(t, "December 1947 · Bell Labs", s0 + 0.2, FR("a_1947", 0.45), px=64, color="#ffd34d")
    BIG(t, "Bardeen · Brattain · Shockley", FR("a_1947", 0.42), s1, px=56, sub="the first transistor")
    lab(t, T_ + V((0, -0.003, 0.0172)), "two gold contacts", FR("a_1947", 0.55), s1, "#ffd34d")
    lab(t, T_ + V((0.004, 0, 0.0158)), "germanium crystal", FR("a_1947", 0.65), s1, "#9fb6d6")
    fill(t, s1, (190, 220, 255), 0.35)

@group("a_trans")
def g_switch(t, s0, s1):
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); hn = NA["hero_at"]; N_ = NANO
    ph_ = FR("a_trans", 0.45)
    on = 1.0 if (ph_ < t < ph_ + 1.4) or t > ph_ + 2.2 else 0.0
    nano_state(t, dict(devs=1, gate=on)); NA["hair"].hide_render = True
    p, g, fv = path(t, [(s0, hn + V((-170, -260, 180)), hn + V((0, 0, 20)), 42), (FR("a_trans", 0.4), hn + V((-90, -150, 90)), hn + V((0, 0, 20)), 40), (s1, hn + V((-70, -140, 70)), hn + V((0, 0, 20)), 40)])
    look(p, g, PD(fv)); fill(t, s0, (190, 220, 255), 0.35)
    BIG(t, "a transistor = a switch", s0 + 0.2, ph_, px=70, color="#ffd34d", sub="no moving parts")
    lab(t, hn + V((0, 0, 46)), "the push (gate)", FR("a_trans", 0.2), s1, "#ffd34d"); lab(t, hn + V((-22, 0, 22)), "in", FR("a_trans", 0.25), s1); lab(t, hn + V((22, 0, 22)), "out", FR("a_trans", 0.3), s1)
    if t > ph_: BIG(t, "ON · current flows" if on else "OFF · stopped", ph_, s1, px=80, color="#7ee0ff" if on else "#ff5a4d")
    if "a_better" in PRESENT: fill(t, s1, (255, 230, 190), 0.35)
    else: fill(t, s1, (190, 220, 255), 0.35)

@group("a_better")
def g_better(t, s0, s1):
    B_ = BEN; T_ = BE["tr_at"]; vt = BE["vt_at"]; show_only("bench"); world(studio=1.0, light=0.2); bench_state(t, flow=1.0)
    m = (T_ + vt) / 2 + V((0, 0, 0.04)); look(m + V((-0.03, -0.36, 0.14)), m, 34 if LAND else 40)
    fill(t, s0, (255, 230, 190), 0.35)
    lab(t, vt + V((0, 0, 0.09)), "glass tube · ~10 cm", s0 + 0.2, s1, "#ffb070"); lab(t, T_ + V((0, 0, 0.03)), "transistor", s0 + 0.5, s1, "#7ee0ff")
    BIG(t, "smaller · less power · lasts", s0 + 0.6, s1, px=64, color="#7ee0ff")
    fill(t, s1, (190, 220, 255), 0.35)

@group("q_many")
def g_ic(t, s0, s1):
    B_ = BEN; ic = BE["ic_at"]
    if t < KT("a_sand"):
        show_only("bench"); world(studio=1.0, light=0.2); bench_state(t, flow=0.0, ic=1.0)
        keys = [(s0, B_ + V((0.03, -0.45, 0.3)), B_ + V((0.03, -0.05, 0.02)), 40), (KT("a_ic") + 0.6, ic + V((-0.012, -0.05, 0.04)), ic, 30), (KT("a_sand"), ic + V((-0.008, -0.035, 0.028)), ic, 28)]
        p, g, fv = path(t, keys); look(p, g, fv); fill(t, s0, (190, 220, 255), 0.35)
        BIG(t, "billions?? how?", s0 + 0.2, KT("a_ic"), px=84, color="#ffd34d")
        BIG(t, "1958: many parts on ONE piece", KT("a_ic") + 0.3, KT("a_sand"), px=60, color="#ffd34d", sub="the first integrated circuit")
        lab(t, ic, "transistors + wires together", FR("a_ic", 0.5), KT("a_sand"), "#7ee0ff")
        fill(t, KT("a_sand"), (255, 244, 225), 0.35)
        return
    K = PKG; show_only("pkg"); world(studio=1.0, light=0.5)
    for o in bpy.data.collections["pkg"].objects:
        if o.name.startswith(("k_sweep", "k_key", "k_rim", "k_top", "k_softbox")): o.hide_render = False
    c2 = KT("a_count2")
    saw = ease(t, c2 + 0.4, c2 + 2.0); lift = ease(t, c2 + 2.0, c2 + 2.6); pk = ease(t, c2 + 2.8, c2 + 3.6); lid = ease(t, c2 + 3.8, c2 + 4.6)
    package_state(t, saw, lift, pk, lid)
    if pk <= 0: p, g, fv = path(t, [(KT("a_sand"), K + V((-0.12, -0.36, 0.3)), K + V((-0.08, 0.03, 0)), 40), (c2, K + V((0.06, -0.3, 0.26)), K, 38), (c2 + 2.6, K + V((0.05, -0.26, 0.22)), K, 38)])
    else: p, g, fv = path(t, [(c2 + 2.8, K + V((0.05, -0.26, 0.22)), K, 38), (s1, K + V((0.04, -0.14, 0.11)), K + V((0, 0, 0.004)), 36)])
    look(p, g, PD(fv)); fill(t, KT("a_sand"), (255, 244, 225), 0.35)
    lab(t, PK["sand"].location + V((-0.2, 0.06, 0.03)) if False else PKG + V((-0.2, 0.06, 0.035)), "sand", KT("a_sand") + 0.3, c2, "#ffd34d")
    lab(t, K + V((0.05, -0.05, 0.002)), "silicon wafer (from sand)", KT("a_sand") + 0.8, c2, "#9fb6d6")
    BIG(t, "a chip = an integrated circuit", WW("a_sand", "called", frac=0.5), c2, px=60)
    steps = [("1961", "4 transistors"), ("1971", "2,300"), ("1990s", "millions"), ("today", "100,000,000,000+")]
    for i, (yr, n_) in enumerate(steps):
        a_ = FR("a_count2", 0.1 + 0.22 * i); b_ = FR("a_count2", 0.1 + 0.22 * (i + 1)) if i < 3 else s1
        BIG(t, n_, a_, b_, px=84 if i < 3 else 76, color="#7ee0ff" if i < 3 else "#ffd34d", sub=yr)
    fill(t, s1, (255, 214, 120), 0.35)

@group("q_make")
def g_make(t, s0, s1):
    K = PKG; M = FA["M"]; pth = FA["path"]
    if t < KT("a_print"):
        show_only("pkg"); world(studio=1.0, light=0.5); package_state(t, 1, 1, 1, 1)
        look(K + V((0.03, -0.12, 0.09)), K + V((0, 0, 0.004)), PD(34)); fill(t, s0, (255, 214, 120), 0.35)
        BIG(t, "with really tiny hands??", s0 + 0.2, KT("a_print"), px=72, color="#ffd34d", sub="a fingertip is 10,000,000 nm wide")
        fill(t, KT("a_print"), (255, 214, 120), 0.35)
        return
    if t < KT("a_mask"):
        show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 0, 0, 0, 0, 0)
        p, g, fv = path(t, [(KT("a_print"), FAB + V((-26, -6.0, 2.4)), FAB + V((-8, -5.0, 2.6)), 55), (FR("a_print", 0.5), FAB + V((-17, -6.5, 1.9)), FAB + V((-8, -6.0, 2.4)), 55),
                            (KT("a_mask"), FAB + V((-11.8, -7.2, 1.8)), FAB + V((-9.4, -10.5, 1.6)), 52)])
        look(p, g, fv); fill(t, KT("a_print"), (255, 214, 120), 0.35)
        BIG(t, "printed with LIGHT", KT("a_print") + 0.3, KT("a_mask"), px=84, color="#ffd34d", sub="photo-lithography")
        lab(t, FAB + V((-12, -3.0, 5.3)), "a chip factory (super clean)", FR("a_print", 0.4), KT("a_mask"))
        fill(t, KT("a_mask"), (190, 160, 255), 0.35)
        return
    if t < KT("a_layers"):
        Tm = KT("a_mask"); h13 = KT("a_layers")
        show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 1.0, ease(t, Tm, Tm + 0.6), 1.0, 1.0, t)
        p, g, fv = path(t, [(Tm, pth[5] + V((0.3, -0.7, -0.4)), pth[5] + V((0, 0, -0.01)), 44), (Tm + 1.2, pth[5] + V((0.22, -0.5, -0.3)), pth[5] + V((0, 0, -0.01)), 40),
                            (Tm + 2.9, pth[5] + V((0.1, -0.3, -0.16)), pth[5], 34), (Tm + 4.7, M + V((1.6, -2.6, 2.2)), M + V((1.4, 0, 2.0)), 50), (h13 - 0.2, pth[-1] + V((0.1, -0.32, 0.3)), pth[-1], 36)])
        look(p, g, fv); fill(t, Tm, (190, 160, 255), 0.35)
        T0 = Tm + 1.0; tq = Tm + 4.4; uq = clamp((t - tq) / max(0.1, h13 - tq)); done = (2.5 * uq + 55.0 * uq ** 3) if t > tq else 0.0
        off = litho_state(ease(t, T0 - 0.2, T0 + 0.6), (t - T0) * 0.35, ease(t, T0 + 1.0, T0 + 1.6) * (1 - ease(t, h13 - 1.6, h13 - 0.8)), done, p)
        woff = V((-0.25 * math.sin(t * 6.0), 0, 0)).lerp(off, ease(t, T0 + 2.4, T0 + 3.2)); WF_ = pth[-1]
        FA["wafer"].location = WF_ - woff; FA["wstage"].location = WF_ - woff + V((0, 0, -0.12)); FA["resist"].location = FA["wafer"].location + V((0, 0, 0.000775 / 2 + 0.00003))
        mat_val(FA["beam_m"], 2.5 * (1 - 0.75 * ease(t, T0 - 0.3, T0 + 0.8) + 0.25 * ease(t, T0 + 2.0, T0 + 2.8)))
        lab(t, pth[5] + V((0, 0, -0.005)), "stencil: the circuit's drawing", Tm + 0.4, Tm + 3.2, "#ffd34d")
        lab(t, M + V((1.4, 0, 2.0)), "the drawing rides the light", Tm + 3.0, Tm + 4.9, "#c9a2ff")
        lab(t, pth[-1], "wafer + light-sensitive goo", Tm + 4.6, h13, "#7ee0ff")
        BIG(t, "shrunk 4 times by mirrors", Tm + 3.2, Tm + 4.9, px=64, color="#c9a2ff")
        fill(t, h13, (190, 160, 255), 0.35)
        return
    if t < KT("a_euv"):
        N_ = NANO; hn = NA["hero_at"]; T0 = KT("a_layers"); T1 = KT("a_euv")
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); NA["hair"].hide_render = True
        m = dict(expose=ease(t, FR("a_layers", 0.0), FR("a_layers", 0.08)) * (1 - ease(t, FR("a_layers", 0.22), FR("a_layers", 0.3))), dev=ease(t, FR("a_layers", 0.22), FR("a_layers", 0.36)),
                 etch=ease(t, FR("a_layers", 0.4), FR("a_layers", 0.6)), strip=ease(t, FR("a_layers", 0.6), FR("a_layers", 0.7)), devs=ease(t, FR("a_layers", 0.78), FR("a_layers", 1.0)))
        nano_state(t, m)
        p, g, fv = path(t, [(T0, N_ + V((-160, -260, 260)), N_ + V((120, 150, 20)), 45), (FR("a_layers", 0.6), N_ + V((-120, -200, 190)), N_ + V((120, 160, 20)), 45), (T1, N_ + V((-220, -340, 330)), N_ + V((200, 200, 20)), 48)])
        look(p, g, PD(fv)); fill(t, T0, (190, 160, 255), 0.35)
        lab(t, N_ + V((15, -10, 72)), "light-sensitive goo", FR("a_layers", 0.02), FR("a_layers", 0.3), "#ffb020")
        lab(t, N_ + V((60, 0, 60)), "where light hit: washed away", FR("a_layers", 0.22), FR("a_layers", 0.42), "#c9a2ff")
        lab(t, N_ + V((120, 150, 170)), "etch", FR("a_layers", 0.42), FR("a_layers", 0.62), "#e08cff")
        BIG(t, "wash · etch · fill · repeat", FR("a_layers", 0.55), T1, px=64, color="#7ee0ff")
        ov("scale", px=200, text="30 nm", t0=T0, t1=T1, x=120, y=BH - 220)
        fill(t, T1, (190, 160, 255), 0.35)
        return
    D = DROP; T0 = KT("a_euv"); tp = T0 + 0.6; tm = T0 + 1.6
    show_only("drop"); world(studio=1.0, light=0.5, cam_rgb=(0.006, 0.006, 0.012), cam_mix=1, cam_light=1.0)
    fall = 4 * (1 - clamp((t - T0) / (tp - T0))) if t < tp else 0.0
    drop_state(t, fall, clamp(1 - abs(t - tp) / 0.25), ease(t, tp, tp + 0.6), clamp(1 - abs(t - tm) / 0.25), ease(t, tm, tm + 0.5), ease(t, tm + 0.3, tm + 1.2))
    p, g, fv = path(t, [(T0, D + V((-0.6, -2.8, 0.6)), D + V((0, 0, 0.5)), 34), (tm, D + V((-1.0, -3.2, 0.3)), D, 34), (s1, D + V((-3, -12, 1.5)), D, 45)])
    look(p, g, PD(fv)); fill(t, T0, (190, 160, 255), 0.35)
    BIG(t, "extreme ultraviolet light", tm, s1, px=66, color="#c9a2ff", sub="shown purple: our eyes can't see it")
    fill(t, s1, (240, 245, 255), 0.35)

def size_zoom(t, t0, t1):
    """hair (70 um) -> germ (~1 um) -> transistors (nm): one log zoom; returns d (nm) and fov."""
    hair = NA["hair_at"]; bac = NANO + V((NG * GP * 0.55, NS * SP_ * 0.5, 400)); hn = NA["hero_at"] + V((0, 0, 20))
    xs = [t0, t0 + 0.4 * (t1 - t0), t0 + 0.7 * (t1 - t0), t1]; ls = [5.45, 4.0, 3.55, 2.45]
    ld = mono(xs, ls, t); d = 10 ** ld
    k1 = clamp((5.45 - ld) / 1.45); k2 = clamp((3.55 - ld) / 1.1)
    g = (hair + V((0, 0, -20000))).lerp(bac, sm(k1)).lerp(hn, sm(k2))
    dirv = V((0.15, -0.55, 1.0)).normalized()
    return d, g, dirv

@group("a_nano")
def g_size(t, s0, s1):
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
    d, g, dirv = size_zoom(t, s0 + 0.2, s1 - 1.2); fv = 40
    nano_state(t, dict(devs=1, bac=1, wires=0, die=clamp((math.log10(d) - 3.6) / 0.45), surround=1, win=1400.0 * clamp((4.6 - math.log10(d)) / 0.6), frame=0, cut=0, bubble=0))
    NA["hair"].hide_render = d < 6000
    look(g + dirv * d, g, fv); fill(t, s0, (240, 245, 255), 0.35); zoom_scale(t, d, fv)
    if d > 20000: lab(t, NA["hair_at"] + V((0, -150000, 30000)), "a human hair · 70,000 nm", s0 + 0.4, s1, "#ffb070")
    if 800 < d < 60000: lab(t, NANO + V((NG * GP * 0.55, NS * SP_ * 0.5, 800)), "a germ · ~1,000 nm", WW("a_germ", "germ", frac=0.05), s1, "#9be07e")
    if d < 1500: lab(t, NA["hero_at"] + V((0, 0, 46)), "one transistor", WW("a_germ", "smallest", frac=0.4), s1, "#7ee0ff")
    BIG(t, "1 nanometre = 1 billionth of a metre", s0 + 0.3, FR("a_nano", 0.5), px=54, color="#ffd34d")
    BIG(t, "hundreds of transistors fit on one germ", WW("a_germ", "Hundreds", frac=0.7), s1, px=56, color="#7ee0ff")
    fill(t, s1, (255, 240, 210), 0.35)

@group("q_whymany")
def g_whymany(t, s0, s1):
    if t < KT("a_hard"):
        show_only("adder"); world(studio=1.0, light=0.25); D_ = ADD
        adder_state(t, 2, 2, 1.0, 1.0, 1.0, 1.0, 0.0)
        look(D_ + V((0.1, -0.7, 1.0)), D_ + V((0.06, 0.3, 0.0)), PD(46)); fill(t, s0, (255, 240, 210), 0.35)
        BIG(t, "2 + 2 = 4 · easy!", s0 + 0.2, KT("a_hard"), px=90, color="#8dff9c", sub="a few switches")
        fill(t, KT("a_hard"), (20, 30, 60), 0.35)
        return
    C_ = AIS; show_only("ai"); world(dark=1.0, light=0.25, cam_rgb=(0.006, 0.008, 0.016), cam_mix=1); ai_hide()
    px_ = ease(t, FR("a_hard", 0.45), FR("a_hard", 0.6))
    gone = 1 - ease(t, KT("a_ai") - 0.2, KT("a_ai") + 0.5)
    place(AI["photo"], C_ + V((-1.7 if LAND else 0, 0, 1.8 if LAND else 3.2)), gone, gone > 0.01); place(AI["photo_px"], C_ + V((1.7 if LAND else 0, 0, 1.8 if LAND else 0.1)), px_ * gone, px_ * gone > 0.01)
    net_state(t, show=ease(t, KT("a_ai"), KT("a_ai") + 0.8), flow=ease(t, KT("a_ai"), KT("a_ai") + 1.0))
    if t < KT("a_ai"): look(C_ + V((0, -PD(7.2), 1.8)), C_ + V((0, 0, 1.75)), 40)
    else:
        u = ease(t, KT("a_ai"), s1); look(C_ + V((0, -PD(7.2), 1.8)).lerp(V((0, -PD(5.0), 2.4)), u), C_ + V((0, 0, 1.75)).lerp(V((0, 6, 2.4)), u), 40)
    fill(t, KT("a_hard"), (20, 30, 60), 0.35)
    BIG(t, "find the face?", FR("a_hard", 0.25), FR("a_hard", 0.5), px=72, color="#ffd34d")
    BIG(t, "a photo = millions of numbers", FR("a_hard", 0.5), KT("a_ai"), px=60, color="#7ee0ff", sub="billions and billions of math steps")
    BIG(t, "ARTIFICIAL INTELLIGENCE", KT("a_ai") + 0.3, s1, px=72, color="#c9a2ff")

@group("q_france")
def g_france(t, s0, s1):
    city(t, screen="fr0" if t < KE("q_france") - 0.3 else "fr1")
    u = ease(t, s0, s1); phone_look(t, lerp(0.34, 0.27, u)); fill(t, s0, (20, 30, 60), 0.35)
    BIG(t, "Hey AI...", s0 + 0.1, s0 + 1.0, px=72, color="#ffd34d")
    BIG(t, "What is the capital of France?", s0 + 1.0, s1, px=58 if LAND else 52, color="#ffffff")
    fill(t, s1, (20, 30, 60), 0.35)

def ai_cam(t, keys): p, g, fv = path(t, keys); look(p, g, fv)
@group("a_tokens")
def g_ai(t, s0, s1):
    C_ = AIS; show_only("ai"); world(dark=1.0, light=0.25, cam_rgb=(0.006, 0.008, 0.016), cam_mix=1); ai_hide(); fill(t, s0, (20, 30, 60), 0.35)
    row = row_pts(7, C_ + V((0, 0, 1.7)), 0.95, 0.12, port_rows=True)
    far = (C_ + V((0, -PA(7.6), 1.9)), C_ + V((0, 0, 1.7)), 40)
    if t < KT("a_net"):
        split = ease(t, KT("a_tokens") + 0.3, KT("a_tokens") + 1.3)
        place(AI["qbar"], C_ + V((0, 0, 1.7)), 1.0, split < 0.5)
        x0 = [C_ + V(((k - 3) * 0.78, 0, 1.7)) for k in range(7)]
        up = ease(t, KT("a_numbers") + 0.2, KT("a_numbers") + 1.0) if "a_numbers" in PRESENT else 0.0
        for k, o in enumerate(AI["qtok"]):
            place(o, x0[k].lerp(row[k], split) + V((0, 0, 0.9 * up)), 1.0, split >= 0.5 or split > 0)
            if split < 0.5: o.hide_render = True
        if up > 0:
            for k, col in enumerate(AI["bars"]):
                for j, (o, v) in enumerate(col):
                    if j / 8 < up * 1.2:
                        w_ = max(0.02, abs(v) * 0.4); place(o, row[k] + V((w_ / 2 * (1 if v > 0 else -1), 0, 0.9 * up - 0.42 - j * 0.13)))
                        o.scale = (w_, 0.04, 0.09)
            if LAND:
                for j, o in enumerate(AI["nums"]): place(o, row[5] + V((0.95, -0.05, 0.9 * up - 0.46 - j * 0.13)), 1.0, up > 0.9)
        cam = far if t < KT("a_numbers") else (far[0] + V((0, 1.2 if LAND else -0.6, -0.2)), far[1] + V((0, 0, 0.3)), 40)
        ai_cam(t, [(s0, *far), (KT("a_numbers"), *far), (KT("a_numbers") + 1.2, *cam)])
        BIG(t, "tokens: small pieces", KT("a_tokens") + 1.0, KT("a_numbers"), px=66, color="#7ee0ff")
        BIG(t, "every token = a list of numbers", KT("a_numbers") + 0.8, KT("a_net"), px=60, color="#ffd34d")
        return
    if t < KT("a_mult"):
        # the network: tokens fly in, pulses flow; training pages; learned links; one weight; the wall of numbers
        tl = ease(t, KT("a_net"), KT("a_net") + 1.6)
        for k, o in enumerate(AI["qtok"]):
            tgt = C_ + V((AI["LX"][0] - 1.2, 6.0, AI["LZ"][1 + k])); place(o, row[k].lerp(tgt, tl), lerp(1.0, 0.45, tl), tl < 0.99)
        lr = "a_learn" in PRESENT and KT("a_learn") <= t < KE("a_learn") + 0.3
        net_state(t, show=1.0, flow=1.0, hi=True if KT("a_params") <= t else None, wall=ease(t, FR("a_params", 0.4), FR("a_params", 0.7)) if "a_params" in PRESENT else 0)
        if lr:
            for k, o in enumerate(AI["pages"]):
                u = clamp((t - KT("a_learn") - k * 0.18) / 1.2)
                if 0 < u < 1: place(o, C_ + V((-11 + 6 * u, 4.0 + 2 * u, 2.4 + 0.3 * math.sin(k))), 1.0 - 0.6 * u)
            lk = ease(t, FR("a_learn", 0.45), FR("a_learn", 0.6))
            pos = {"France": C_ + V((-2.4, 2.5, 3.8)), "Paris": C_ + V((0.2, 2.5, 3.8)), "capital": C_ + V((-2.4, 2.5, 1.0)), "city": C_ + V((0.2, 2.5, 1.0))}
            if not LAND: pos = {"France": C_ + V((-1.3, 2.5, 4.4)), "Paris": C_ + V((1.3, 2.5, 4.4)), "capital": C_ + V((-1.3, 2.5, 0.6)), "city": C_ + V((1.3, 2.5, 0.6))}
            for w, o in AI["lw"].items(): place(o, pos[w], lk)
            if lk > 0.5:
                flow(t, [pos["France"] + V((0.65, 0, 0)), pos["Paris"] + V((-0.65, 0, 0))], FR("a_learn", 0.55), KE("a_learn") + 0.3)
                flow(t, [pos["capital"] + V((0.65, 0, 0)), pos["city"] + V((-0.65, 0, 0))], FR("a_learn", 0.62), KE("a_learn") + 0.3)
        wt = C_ + V(((AI["LX"][2] + AI["LX"][3]) / 2, 5.95, 2.55))
        netc = (C_ + V((0, -PD(6.5), 2.4)), C_ + V((0, 6, 2.4)), 44)
        keys = [(KT("a_net"), *far), (KT("a_net") + 1.6, *netc)]
        if "a_params" in PRESENT: keys += [(KT("a_params"), *netc), (FR("a_params", 0.35), wt + V((0, -2.4, 0.2)), wt, 34), (KE("a_params"), C_ + V((0, -PD(9), 4.5)), C_ + V((0, 8, 4.0)), 50)]
        ai_cam(t, keys)
        BIG(t, "a neural network", KT("a_net") + 0.6, KT("a_learn"), px=66, color="#7ee0ff", sub="layers of tiny math steps")
        BIG(t, "training: reading tons of text", KT("a_learn") + 0.2, FR("a_learn", 0.5), px=60, color="#ffd34d")
        BIG(t, "patterns it learned", FR("a_learn", 0.5), KT("a_params"), px=60, color="#ffd34d")
        lab(t, wt, "one parameter", KT("a_params") + 0.3, FR("a_params", 0.6), "#ffd34d")
        BIG(t, "BILLIONS of numbers", FR("a_params", 0.55), KT("a_mult"), px=80, color="#7ee0ff", sub="= what it learned (parameters)")
        fill(t, KT("a_mult"), (20, 30, 60), 0.3)
        return
    if t < KT("a_attn"):
        m = AI["ma"]; k0 = KT("a_mult"); xs = [-2.4, -0.8, 0.8, 2.4] if LAND else [-1.5, -0.5, 0.5, 1.5]
        sc = 1.0 if LAND else 0.62
        for k in range(4):
            place(m["x"][k], C_ + V((xs[k], 0, 3.2)), sc * ease(t, k0 + 0.2 + k * 0.1, k0 + 0.6 + k * 0.1))
            place(m["w"][k], C_ + V((xs[k], 0, 2.3)), sc * ease(t, k0 + 0.8 + k * 0.1, k0 + 1.2 + k * 0.1))
            place(AI["ops"][k], C_ + V((xs[k] - 0.08, -0.05, 2.62)), ease(t, k0 + 0.8, k0 + 1.2))
            place(m["p"][k], C_ + V((xs[k], 0, 1.4)), sc * ease(t, k0 + 1.6 + k * 0.15, k0 + 2.0 + k * 0.15))
            if k < 3: place(AI["ops"][4 + k], C_ + V(((xs[k] + xs[k + 1]) / 2 - 0.08, -0.05, 1.3)), ease(t, k0 + 2.4, k0 + 2.8))
        place(m["s"], C_ + V((0, 0, 0.45)), sc * ease(t, k0 + 2.8, k0 + 3.3))
        ai_cam(t, [(k0, C_ + V((0, -PA(6.6), 1.9)), C_ + V((0, 0, 1.8)), 40), (KT("a_attn"), C_ + V((0, -PA(7.4), 2.0)), C_ + V((0, 0, 1.8)), 40)])
        BIG(t, "multiply · add · repeat", k0 + 3.0, KT("a_attn"), px=64, color="#7ee0ff", sub="billions of times for one answer")
        fill(t, KT("a_attn"), (20, 30, 60), 0.3)
        return
    if t < KT("a_parallel"):
        for k, o in enumerate(AI["qtok"]):
            big_ = k in (3, 5); place(o, row[k] + V((0, -0.15 if big_ else 0, 0)), 1.0 + 0.25 * big_ * ease(t, FR("a_attn", 0.55), FR("a_attn", 0.7)))
        ai_cam(t, [(KT("a_attn"), *far), (KT("a_parallel"), far[0] + V((0, 0.6, 0.1)), far[1], 40)])
        a0 = FR("a_attn", 0.3)
        for k in range(7):
            for tgt in (3, 5):
                if k != tgt:
                    mid = (row[k] + row[tgt]) / 2 + V((0, 0, 0.9 + 0.12 * abs(k - tgt)))
                    flow(t, [row[k] + V((0, 0, 0.25)), mid, row[tgt] + V((0, 0, 0.25))], a0 + 0.05 * k, KT("a_parallel"))
        lab(t, row[3] + V((0, -0.2, -0.25)), "big clue", FR("a_attn", 0.6), KT("a_parallel"), "#ffd34d"); lab(t, row[5] + V((0, -0.2, -0.25)), "big clue", FR("a_attn", 0.66), KT("a_parallel"), "#ffd34d")
        BIG(t, "ATTENTION: which words matter?", KT("a_attn") + 0.3, FR("a_attn", 0.55), px=60, color="#7ee0ff")
        fill(t, KT("a_parallel"), (20, 30, 60), 0.3)
        return
    if t < KT("a_dumb"):
        dz = AI["die"]; P = AI["core_pts"]; one = t < FR("a_parallel", 0.3)
        if one:
            i = int((t - KT("a_parallel")) * 12) % len(P); AI["cores_on"].set([P[i]]); AI["cores_off"].set(P[:i] + P[i + 1:])
        else:
            g = random.Random(int(t * 12)); on = [p for p in P if g.random() < 0.8]; off = [p for p in P if p not in set(map(tuple, on))] if False else []
            AI["cores_on"].set(on); AI["cores_off"].set([p for p in P if p not in on] if len(on) < len(P) else [])
        ai_cam(t, [(KT("a_parallel"), dz + V((0, -2.5 if LAND else -0.5, PD(9.5))), dz, 46), (KT("a_dumb"), dz + V((0, -1.8 if LAND else -0.4, PD(7.5))), dz, 46)])
        lab(t, P[0] if one else P[len(P) // 2], "one little calculator", KT("a_parallel") + 0.4, FR("a_parallel", 0.3), "#ffd34d")
        BIG(t, "thousands of calculators at once", FR("a_parallel", 0.3), KT("a_dumb"), px=60, color="#7ee0ff", sub="like a whole school on one worksheet")
        fill(t, KT("a_dumb"), (20, 30, 60), 0.3)
        return
    if t < KT("a_prob"):
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); hn = NA["hero_at"]; NA["hair"].hide_render = True
        on = 1.0 if int((t - KT("a_dumb")) * 2.5) % 2 else 0.0; nano_state(t, dict(devs=1, gate=on))
        look(hn + V((-90, -150, 90)), hn + V((0, 0, 20)), PD(40)); fill(t, KT("a_dumb"), (20, 30, 60), 0.3)
        BIG(t, "ON" if on else "OFF", KT("a_dumb") + 0.2, FR("a_dumb", 0.55), px=110, color="#7ee0ff" if on else "#ff5a4d", sub="it doesn't understand anything")
        BIG(t, "but together: all that math", FR("a_dumb", 0.55), KT("a_prob"), px=60, color="#ffd34d")
        fill(t, KT("a_prob"), (20, 30, 60), 0.3)
        return
    if t < KT("a_paris"):
        if t < KT("a_next"):
            g0 = ease(t, KT("a_prob") + 0.3, KT("a_prob") + 1.6); x0 = -2.6 if LAND else -1.6
            for k, (w, pr) in enumerate(CAND):
                z = 3.1 - k * 0.55; place(AI["cand"][k], C_ + V((x0, 0, z)), 0.85 if LAND else 0.62)
                L_ = max(0.02, (5.0 if LAND else 2.8) * pr * g0); b_ = AI["cbars"][k]; place(b_, C_ + V((x0 + 0.62 + L_ / 2 if LAND else x0 + 0.46 + L_ / 2, 0, z)))
                b_.scale = (L_, 0.06, 0.32)
            ai_cam(t, [(KT("a_prob"), C_ + V((0, -PA(6.6), 1.8)), C_ + V((0, 0, 1.75)), 40), (KT("a_next"), C_ + V((0, -PA(6.0), 1.8)), C_ + V((0, 0, 1.75)), 40)])
            lab(t, C_ + V((x0 + 0.62 + 4.6 * g0 if LAND else x0 + 0.46 + 2.6 * g0, 0, 3.1)), "92%", KT("a_prob") + 1.4, KT("a_next"), "#ffd34d")
            BIG(t, "every next word gets a score", KT("a_prob") + 0.2, KT("a_next"), px=60, color="#ffd34d")
        else:
            arow = row_pts(7, C_ + V((0, 0, 1.7)), 0.95, 0.12, port_rows=True); n_ = int(clamp((t - KT("a_next")) / max(0.5, (KE("a_next") - KT("a_next")) * 0.9)) * 7.999)
            if "a_next" not in PRESENT: n_ = 7
            for k, o in enumerate(AI["atok"]): place(o, arow[k], ease(t, KT("a_next") + k * (KE("a_next") - KT("a_next")) / 8, KT("a_next") + k * (KE("a_next") - KT("a_next")) / 8 + 0.25), k <= n_)
            ai_cam(t, [(KT("a_next"), *far), (KT("a_paris"), far[0] + V((0, 0.5, 0)), far[1], 40)])
            BIG(t, "one piece at a time", KT("a_next") + 0.2, KT("a_paris"), px=64, color="#8dff9c")
        fill(t, KT("a_paris"), (20, 30, 60), 0.3)
        return
    city(t, screen="fr2"); phone_look(t, 0.28); fill(t, KT("a_paris"), (20, 30, 60), 0.3)
    BIG(t, "less than 1 second", FR("a_paris", 0.55), s1, px=72, color="#8dff9c")
    fill(t, s1, (20, 30, 60), 0.35)

@group("q_where")
def g_where(t, s0, s1):
    """Owner 2026-12-18: big AI apps don't think on the phone's chip: the question goes over the internet to a data centre,
    the servers' AI chips do the thinking, the answer comes back."""
    soc = PL(0.012, 0.045, 0.002); tsv = WW("a_server", "They", frac=0.5)
    if t < tsv:   # his phone with the answer; x-ray: its small chip
        city(t, screen="fr2", xray=ease(t, s0 + 0.6, s0 + 1.4))
        u = ease(t, s0, tsv); p1, g1 = phone_pg(0.3); p2 = soc + (p1 - g1).normalized() * 0.16
        look_up(p1.lerp(p2, u), g1.lerp(soc, u), lerp(34, 32, u), HAND["frame"][1])
        lab(t, soc, "the phone's chip", s0 + 1.0, tsv, "#ffd34d")
        BIG(t, "did THIS do all the thinking?", s0 + 0.2, KT("a_server") + 0.6, px=56, color="#ffd34d")
        BIG(t, "usually NO!", KT("a_server") + 0.6, tsv, px=84, color="#ff8a4d", sub="big AI is far too big for a phone")
        fill(t, s0, (20, 30, 60), 0.35); fill(t, tsv, (20, 30, 60), 0.3)
        return
    t1, t2 = WW("a_trip", "There", frac=0.4), WW("a_trip", "Then", frac=0.75)
    if t < KT("a_trip"):   # the data centre: rows of servers
        show_only("dc"); world(dark=1.0, light=0.2, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); dc_state(t); Dd = DC
        p, g, fv = path(t, [(tsv, Dd + V((0.2, -16, 1.6)), Dd + V((0, 0, 1.4)), 50), (KT("a_trip"), Dd + V((0.1, -6.0, 1.55)), Dd + V((-1.0, -2.0, 1.4)), 48)])
        look(p, g, fv); fill(t, tsv, (20, 30, 60), 0.3)
        lab(t, Dd + V((-1.0, -4.3, 1.9)), "a server", tsv + 1.2, KT("a_trip"), "#7ee0ff")
        BIG(t, "a data centre", tsv + 0.3, KT("a_trip"), px=70, color="#7ee0ff", sub="a building full of servers")
        fill(t, KT("a_trip"), (20, 30, 60), 0.3)
        return
    if t < t1 or t2 <= t < KT("a_vs"):   # over his shoulder: radio waves to the tower and light down its cable (out), or back to the phone
        out = t < t1; C = CITY
        city(t, screen="ask2" if out else "fr2", up=1.0 if out else 0.0, down=0.0 if out else 1.0, pulses=1.0, radio=1.0)
        if out:
            u = ease(t, KT("a_trip"), t1); p = C + V((0.45, 9.45, 7.9)).lerp(V((0.2, 8.9, 8.05)), u); g = HAND["phone_at"].lerp(CI["ant_face"], ease(u, 0.0, 0.6))
            look(p, g, lerp(44, 56, u)); fill(t, KT("a_trip"), (20, 30, 60), 0.3)
            lab(t, CI["ant_face"], "cell tower", KT("a_trip") + 1.0, t1, "#9fb6d6"); lab(t, CI["cable_pts"][2], "light in glass cables", KT("a_trip") + 1.8, t1, "#7ee0ff")
            BIG(t, "your question flies out", KT("a_trip") + 0.2, t1, px=64, color="#7ee0ff", sub="through the internet")
            fill(t, t1, (20, 30, 60), 0.3)
        else:
            u = ease(t, t2, KT("a_vs") - 0.2); p0 = C + V((0.2, 8.9, 8.05)); p1, g1 = phone_pg(0.3)
            look_up(p0.lerp(p1, u), CI["ant_face"].lerp(g1, ease(u, 0.0, 0.8)), lerp(56, 34, u), V((0, 0, 1)).lerp(HAND["frame"][1], ease(u, 0.5, 1.0)))
            fill(t, t2, (20, 30, 60), 0.3)
            BIG(t, "the answer flies back", t2 + 0.2, KT("a_vs"), px=64, color="#8dff9c", sub="Paris!")
            fill(t, KT("a_vs"), (20, 30, 60), 0.3)
        return
    if t < KT("a_vs"):   # in the server: its AI chips do the thinking (the rack lights race)
        show_only("dc"); world(dark=1.0, light=0.2, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); dc_state(t * 4.0); Dd = DC
        u = ease(t, t1, t2); look(Dd + V((0.35, -5.4 + 0.5 * u, 1.45)), Dd + V((-1.05, -3.6 + 0.3 * u, 1.3)), lerp(44, 38, u))
        fill(t, t1, (20, 30, 60), 0.3); fill(t, t2, (20, 30, 60), 0.3)
        BIG(t, "the thinking happens HERE", t1 + 0.2, t2, px=64, color="#ffd34d", sub="in the server's AI chips")
        return
    # phone chip vs a server's AI chip, side by side at real size
    K = PKG; show_only("pkg"); world(studio=1.0, light=0.5); package_state(t, 1, 1, 1, 1)
    for o in PK["soc"].children: o.hide_render = False
    PK["sand"].hide_render = True
    u = ease(t, KT("a_vs"), s1); look(K + V((0.045, -0.13 + 0.02 * u, 0.1)), K + V((0.03, 0.0, 0.003)), PD(40))
    fill(t, KT("a_vs"), (20, 30, 60), 0.3)
    lab(t, PK["soc_at"] + V((0, 0, 0.002)), "phone chip", KT("a_vs") + 0.5, s1, "#ffd34d")
    lab(t, K + V((-0.02, 0.01, 0.007)), "a server's AI chip", WW("a_vs", "server", frac=0.45) - 0.4, s1, "#7ee0ff")
    BIG(t, "small · on a battery", KT("a_vs") + 0.3, WW("a_vs", "server", frac=0.45) - 0.4, px=60, color="#ffd34d")
    BIG(t, "trillions of calculations / second", WW("a_vs", "server", frac=0.45) - 0.4, s1, px=56, color="#7ee0ff", sub="thousands of chips working together")
    fill(t, s1, (20, 30, 60), 0.35)

@group("q_small")
def g_small(t, s0, s1):
    C_ = AI["cmp"]; show_only("ai"); world(dark=1.0, light=0.25, cam_rgb=(0.006, 0.008, 0.016), cam_mix=1); ai_hide()
    if True:
        hot = ease(t, KT("a_hard2") + 0.3, KT("a_hard2") + 1.4) if "a_hard2" in PRESENT else 0.0
        AI["heat"].hide_render = hot <= 0; mat_val(AI["heat_m"], 1.5 * hot)
        P = []
        L0, R0 = C_ + V((-4.0, 0, 0.2)), C_ + V((4.0, 0, 0.2))
        if t > KT("a_small"):
            for k in range(16):   # big switches: long hops of 1.5 m; small switches: short hops of 0.375 m
                u = (t * 0.6 + k / 16) % 1.0; P.append(L0 + V((-3 + 6 * u, -2.25 + (k % 4) * 1.5, 0)))
            for k in range(40):
                u = (t * 2.4 + k / 40) % 1.0; P.append(R0 + V((-3 + 6 * ((u * 16) // 1 + (u * 16) % 1) / 16, -2.8 + (k % 16) * 0.375, 0)))
        AI["cel"].set(P)
        Q = []
        if hot > 0:
            for (x, y, ph) in AI["leak_ph"]:
                u = (t * 0.8 + ph) % 1.0; Q.append(R0 + V((x, y, 0.2 + 1.5 * u)))
        AI["leak"].set(Q, None, [(hot,) * 3] * len(Q))
        look_up(C_ + V((0, -3.0, PD(12.5) if LAND else 21)), C_, 46, V((0, 1, 0)))
        fill(t, s0, (20, 30, 60), 0.35)
        lab(t, L0 + V((0, 3.0, 0.2)), "big switches", s0 + 0.4, s1, "#ffb070"); lab(t, R0 + V((0, 3.0, 0.2)), "small switches", s0 + 0.6, s1, "#7ee0ff")
        BIG(t, "16  vs  256 in the same space", KT("a_small") + 0.3, FR("a_small", 0.55), px=64, color="#7ee0ff")
        BIG(t, "shorter trips: faster, less energy", FR("a_small", 0.55), KT("a_hard2"), px=60, color="#8dff9c")
        BIG(t, "but: hot + leaky!", KT("a_hard2") + 0.6, s1, px=80, color="#ff8a4d", sub="engineers keep solving it")
        fill(t, s1, (20, 30, 60), 0.35)
        return

@group("a_journey")
def g_end(t, s0, s1):
    if t < KT("a_know"):
        u = (t - s0) / max(0.1, KT("a_know") - s0)
        if u < 0.33:
            show_only("eniac"); world(studio=1.0, light=0.08); eniac_state(t); E_ = ENI
            look(E_ + V((-4.3, -6.2 + 2 * u, 1.75)), E_ + V((-4.3, 3.0, 1.25)), PD(64)); BIG(t, "1945: a room of hot glass tubes", s0, s0 + 0.33 * (KT("a_know") - s0), px=58, color="#ffb070")
        elif u < 0.66:
            show_only("bench"); world(studio=1.0, light=0.2); bench_state(t, flow=1.0); T_ = BE["tr_at"]
            look(T_ + V((-0.04, -0.11 + 0.02 * u, 0.07)), T_ + V((0, 0, 0.006)), 30); BIG(t, "1947: one transistor", s0, KT("a_know"), px=64, color="#ffd34d")
        else:
            K = PKG; show_only("pkg"); world(studio=1.0, light=0.5); package_state(t, 1, 1, 1, 1)
            look(K + V((0.04, -0.14 + 0.03 * u, 0.11)), K + V((0, 0, 0.004)), PD(36)); BIG(t, "today: billions on one chip", s0, KT("a_know"), px=60, color="#7ee0ff")
        for f_ in (0.33, 0.66): fill(t, s0 + f_ * (KT("a_know") - s0), (255, 244, 225), 0.25)
        fill(t, s0, (255, 214, 150), 0.35); fill(t, KT("a_know"), (20, 30, 60), 0.3)
        return
    if t < KT("end"):
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); hn = NA["hero_at"]; NA["hair"].hide_render = True
        on = 1.0 if int((t - KT("a_know")) * 2.5) % 2 else 0.0; nano_state(t, dict(devs=1, gate=on))
        look(hn + V((-120, -200, 120)), hn + V((0, 0, 20)), PD(42)); fill(t, KT("a_know"), (20, 30, 60), 0.3)
        BIG(t, "no idea what a word means", KT("a_know") + 0.3, KT("end"), px=60, sub="just ON · OFF")
        fill(t, KT("end"), (20, 30, 60), 0.3)
        return
    city(t, screen="fr2"); u = ease(t, KT("end") + 0.5, DUR)
    p1, g1 = phone_pg(0.3); C = CITY; ph = HAND["phone_at"]
    wide = (C + V((-2.4, 7.4, 8.4)), ph + V((0.4, 0.4, 0.0)), 58)
    look_up(p1.lerp(wide[0], u), g1.lerp(wide[1], u), lerp(34, wide[2], u), HAND["frame"][1].lerp(V((0, 0, 1)), ease(u, 0.0, 0.4)))
    fill(t, KT("end"), (20, 30, 60), 0.3)
    BIG(t, "tiny switches + clever math", FR("end", 0.35), DUR, px=64, color="#ffd34d")
    BIG(t, "= AI", FR("end", 0.7), DUR, px=110, color="#7ee0ff", y=(TOP + 110) if LAND else TOP + 120)

def state(t):
    OV.clear()
    for m_ in BLINKS: m_.node_tree.nodes[m_["clock"]].outputs[0].default_value = t
    PH["sim"].location = (0.0715 / 2 - 0.009, 0.0, 0.0); city_state(t)
    if "hair" in NA: NA["hair"].hide_render = True
    starts = [(0.0 if i == 0 else KT(k), fn) for i, (k, fn) in enumerate(GROUPS)]
    idx = 0
    for i, (s, fn) in enumerate(starts):
        if t >= s: idx = i
    # skip zero-length groups (all lines cut)
    s0 = starts[idx][0]; s1 = starts[idx + 1][0] if idx + 1 < len(starts) else DUR
    starts[idx][1](t, s0, s1)
    # a soft glow around whatever shines (comp.py): the gates and electrons, the tubes, the bulbs, the server lights
    for n_, s_ in (("nano", 0.75), ("eniac", 0.6), ("bulbs", 0.4), ("dc", 0.45), ("city", 0.25)):
        c_ = bpy.data.collections.get(n_)
        if c_ and not c_.hide_render: ov("bloom", s=s_, t0=t - 1, t1=t + 1)

def dump_ov(t, path_):
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene; cam = W_["cam"]; bpy.context.view_layer.update()
    def pr(q):
        v = world_to_camera_view(sc, cam, V(q)); return [v.x * BW, (1 - v.y) * BH, v.z]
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
    elif cmd == "probe":
        exec(open(argv[1]).read())
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "ai.blend"))
