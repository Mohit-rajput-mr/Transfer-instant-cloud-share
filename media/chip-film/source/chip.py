# The AI-chip film, built and rendered in Blender (bpy 5.3, Cycles): sand -> silicon -> crystal -> wafer -> EUV light ->
# transistors -> wiring -> chip -> maths. Every object is made here in code from CC0 Poly Haven textures/HDRIs and MIT
# Rocketbox people; the picture is a pure function of time t (s).
#   /tmp/bv/bin/python chip.py still  t1,t2,...  [rs] [samples]   -> build/still_<t>.png
#   /tmp/bv/bin/python chip.py frames a b        [rs] [samples]   -> build/frames/%05d.png
# Each chapter is its own set ("station") far from the others, built in metres at a scale that keeps float precision
# (micro sets are built enlarged; their true size is in UNIT[station], used by the scale bars).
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
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.fps = int(FPS)
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = 0.35
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGB"
    # the world: two HDRIs (beach daylight, a photo studio) and a dark backdrop, mixed per station by state()
    w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); L = nt.links
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); L.new(tc.outputs["Generated"], mp.inputs["Vector"])
    def env(f):
        e = nt.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(A("hdri", f)); L.new(mp.outputs["Vector"], e.inputs["Vector"]); return e
    eb, es = env("fish_hoek_beach.exr"), env("photo_studio_01.exr")
    m1 = nt.nodes.new("ShaderNodeMix"); m1.data_type = "RGBA"; L.new(eb.outputs["Color"], m1.inputs["A"]); L.new(es.outputs["Color"], m1.inputs["B"])
    m2 = nt.nodes.new("ShaderNodeMix"); m2.data_type = "RGBA"; L.new(m1.outputs["Result"], m2.inputs["A"]); m2.inputs["B"].default_value = (0.004, 0.005, 0.007, 1)
    bg = nt.nodes.new("ShaderNodeBackground"); L.new(m2.outputs["Result"], bg.inputs["Color"])
    # the camera sees the backdrop colour (or the HDRI) separately from what lights the set
    lp = nt.nodes.new("ShaderNodeLightPath"); bgc = nt.nodes.new("ShaderNodeBackground"); mx = nt.nodes.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mx.inputs["Fac"]); L.new(bg.outputs["Background"], mx.inputs[1]); L.new(bgc.outputs["Background"], mx.inputs[2])
    m3 = nt.nodes.new("ShaderNodeMix"); m3.data_type = "RGBA"; L.new(m2.outputs["Result"], m3.inputs["A"]); L.new(m3.outputs["Result"], bgc.inputs["Color"])
    out = nt.nodes.new("ShaderNodeOutputWorld"); L.new(mx.outputs["Shader"], out.inputs["Surface"])
    W_["world"] = dict(rot=mp, studio=m1, dark=m2, bg=bg, camcol=m3, camstr=bgc)
def world(rotz=0.0, studio=0.0, dark=0.0, light=1.0, cam_rgb=None, cam_mix=0.0, cam_light=None):
    """Per station: which HDRI lights it (studio 0..1), how dark (dark 0..1), its strength; what the camera sees behind."""
    w = W_["world"]; w["rot"].inputs["Rotation"].default_value[2] = rotz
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
ATOMS = V((0, 3000, 0))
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
FURN = V((3000, 0, 0))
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
PULL = V((3000, 3000, 0))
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
SAW = V((-3000, 0, 0))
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
FAB = V((-3000, 3000, 0))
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
DROP = V((0, -3000, 0))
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
NANO = V((6000, -3000, 0))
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
    rim4 = N.new("ShaderNodeMath"); rim4.operation = "MULTIPLY"; L.new(rim3.outputs[0], rim4.inputs[0]); L.new(mu.outputs[0], rim4.inputs[1])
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
    m["gate"] = panel_mat("n_gate", (0.62, 0.58, 0.5), 0.25); bg = m["gate"].node_tree.nodes["Principled BSDF"]; bg.inputs["Metallic"].default_value = 0.9
    bg.inputs["Emission Color"].default_value = (1.0, 0.7, 0.2, 1)
    m["sd"] = flat("n_sd", (0.25, 0.45, 0.32), rough=0.35, metal=0.3)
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
    # join into one mesh
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts + [g, s_]: o.select_set(True)
    bpy.context.view_layer.objects.active = g; bpy.ops.object.join(); g.name = name; return g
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
    # bacterium (E. coli: ~2 um x 0.7 um) and a dust speck, both drop onto the field at their moments
    bac_m = bpy.data.materials.new("n_bac"); bac_m.use_nodes = True; b = bac_m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.45, 0.75, 0.35, 1); b.inputs["Subsurface Weight"].default_value = 1.0; b.inputs["Subsurface Scale"].default_value = 150.0; b.inputs["Roughness"].default_value = 0.45
    bac = sphere("n_bac", (0, 0, 0), 1.0, bac_m, cl, 48, 24, (1000, 350, 350))
    bm_ = bac.data
    for v in bm_.vertices:   # a capsule: stretch the middle
        if abs(v.co.x) < 0.98: pass
    NA["bac"] = bac
    fl_m = flat("n_flag", (0.35, 0.6, 0.3), rough=0.5); NA["flag"] = []
    for k in range(6):
        pts = [V((-900 - i * 140, (k - 2.5) * 90 + 60 * math.sin(i * 0.9 + k), 80 * math.sin(i * 0.7 + k * 1.3))) for i in range(14)]
        for i in range(13): NA["flag"].append(cyl("n_flag", pts[i], pts[i + 1], 9, fl_m, cl, 6))
    for o in NA["flag"]: o.parent = bac; o.matrix_parent_inverse = Matrix.Identity(4)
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
    gate = m.get("gate", 0); bg = M_["gate"].node_tree.nodes["Principled BSDF"]; bg.inputs["Emission Strength"].default_value = 1.5 * gate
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
PKG = V((0, -600, -400))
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
MATH = V((-6000, 0, 0))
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
DC = V((-6000, 3000, 0))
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

# ================================================================ build, the timeline, the camera
STN = {"beach": "beach", "atoms": "atoms", "furnace": "furnace", "puller": "puller", "saw": "saw", "fab": "fab", "drop": "drop", "nano": "nano", "pkg": "pkg", "math": "math", "dc": "dc"}
def make_camera():
    cd = bpy.data.cameras.new("cam"); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL"; cd.clip_start = 0.01; cd.clip_end = 60000
    co = bpy.data.objects.new("cam", cd); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co; W_["cam"] = co
def look(p, g, fov=50):
    co = W_["cam"]; co.location = V(p); d = (V(g) - V(p)); dist = d.length; d.normalize()
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); co.data.angle = math.radians(fov)
    co.data.clip_start = max(2e-6, min(0.05, dist * 0.02)) if dist < 50 else dist * 0.002
    co.data.clip_end = max(60000.0, dist * 30.0)
def build():
    W_.clear(); reset_core(); make_camera()
    build_beach(); build_sand_heap(); build_atoms(); build_furnace(); build_puller(); build_saw(); build_fab(); build_drop(); build_nano(); build_package(); build_math(); build_dc()
    # brand on a tool screen in the fab (one of the three in-scene marks: tool screen, chip lid, data-centre screen)
    F_ = FAB; text3d("OrbiTransfer", F_ + V((-10.0, -10.48, 1.62)), (math.radians(90), 0, 0), 0.22, emit("c_scr_t", (1.0, 1.0, 1.0), 3.0), coll("fab"), font=FONT)
    box("c_scr", F_ + V((-10.0, -10.47, 1.62)), (1.3, 0.01, 0.42), emit("c_scr", (0.08, 0.25, 0.55), 1.0), coll("fab"))
    for o in bpy.data.objects:   # viewport evaluation of armatures/particles costs time each frame and the render does not need it
        for m in o.modifiers:
            if m.type in ("ARMATURE", "PARTICLE_SYSTEM"): m.show_viewport = False
    HAND["keys"] = hand_keys()
def show_only(*names):
    for n in STN.values():
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names
def hand_keys():
    c = HAND["palm_c"]; n, f, s_ = HAND["frame"]; hg = HAND["hero"].location.copy()
    return dict(c=c, n=n, f=f, s=s_, hg=hg)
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
    vis = 2 * d * math.tan(math.radians(fv) / 2)   # nm across the frame height (1920 px)
    want = vis * 200 / 1920; e = math.floor(math.log10(want)); nice = min((1, 2, 5, 10), key=lambda k: abs(math.log10(k * 10 ** e / want))) * 10 ** e
    px = nice / vis * 1920
    for unit, f in (("mm", 1e6), ("µm", 1e3), ("nm", 1.0)):
        if nice >= f: txt = f"{nice / f:g} {unit}"; break
    else: txt = f"{nice:g} nm"
    ov("scale", px=px, text=txt, t0=t - 1, t1=t + 1, color="#ffffff")
def state(t):
    OV.clear()
    T = {k: at(k) for k in [l["key"] for l in LINES]}; E = {k: end(k) for k in T}
    hk = HAND["keys"]; c, n, f, s_, hg = hk["c"], hk["n"], hk["f"], hk["s"], hk["hg"]
    A = ATOMS
    # ---------------- 1. beach: the man, the sand in his hand, one grain, into it
    h1 = T["quartz"] + 2.4   # into the grain
    if t < h1:
        show_only("beach"); world(rotz=-2.2, light=1.0)
        man = V((0.0, 0.0, 1.25))
        keys = [(0.0, man + V((0.35, -2.7, 0.25)), man + V((-0.1, 0, -0.05)), 48), (T["open"] + 2.6, c - f * 0.16 + n * 0.16 - s_ * 0.06, c, 40),
                (E["open"] + 0.2, hg + n * 0.035 - f * 0.025, hg, 36)]
        if t < E["open"] + 0.2: p, g, fv = path(t, keys)
        else: p, g, fv = logpath(t, E["open"] + 0.2, h1, hg + n * 0.035 - f * 0.025, hg + n * 0.0003 - f * 0.0002, hg, 36, 30)
        look(p, g, fv)
        lab(t, c + n * 0.02, "Sand", T["open"] + 1.0, E["open"])
        lab(t, hg + n * 0.0004, "one grain: 0.5 mm", T["quartz"] - 0.2, h1 - 0.3, "#ffd34d")
        fill(t, h1, (255, 244, 225), 0.45)
        return
    # ---------------- 2. inside the grain: quartz = silicon + oxygen
    h2 = T["furnace"] + 0.05
    if t < h2:
        show_only("atoms"); world(dark=1.0, light=1.0, cam_rgb=(0.012, 0.012, 0.02), cam_mix=1)
        atoms_state(t, dict(a=7.16, heat=0.15)); p, g, fv = logpath(t, h1, h2 + 0.6, A + V((10, -34, 14)), A + V((6, -22, 8)), A + V((0, 0, -1)), 42)
        look(p, g, fv); fill(t, h1, (255, 244, 225), 0.45)
        P = AT["P"]; lab(t, P[5], "Silicon", T["quartz"] + 1.0, h2 - 0.1, "#9fb6d6"); lab(t, AT["o"].me.vertices[3].co.copy() if False else (P[AT["pairs"][7][0]] + P[AT["pairs"][7][1]]) / 2, "Oxygen", T["quartz"] + 1.8, h2 - 0.1, "#ff5a4d")
        ov("scale", px=180, text="0.5 nm", t0=h1, t1=h2, color="#ffffff")
        fill(t, h2, (255, 150, 60), 0.3)
        return
    # ---------------- 3. the furnace (real), then back to atoms: carbon takes the oxygen
    h3 = T["furnace"] + 2.7
    if t < h3:
        show_only("furnace"); world(dark=0.9, light=0.3, cam_rgb=(0.01, 0.01, 0.012), cam_mix=1); furnace_state(t)
        cr = FU["craters"][0]
        p, g, fv = path(t, [(h2, FURN + V((2.0, -16, 11)), FURN + V((0, 0, 3)), 50), (h3 - 0.6, FURN + V((1.2, -9.5, 7.0)), cr + V((0, 0, 2.0)), 46), (h3, cr + V((0.6, -2.2, 4.4)), cr + V((0, 0, 1.9)), 44)])
        look(p, g, fv); fill(t, h2, (255, 150, 60), 0.3)
        big(t, "~2000 °C", h2 + 0.4, h3 - 0.1, y=330, color="#ffb020")
        lab(t, cr + V((0, 0, 9)), "Carbon electrodes", h2 + 0.6, h3 - 0.2); lab(t, FURN + V((2.6, -2.6, 3.0)), "Quartz + carbon", h2 + 1.0, h3 - 0.2)
        fill(t, h3, (255, 170, 80), 0.3)
        return
    h4 = T["pure"] + 3.0
    if t < h4:
        show_only("atoms"); world(dark=1.0, light=1.0, cam_rgb=(0.03, 0.012, 0.005), cam_mix=1)
        o_out = ease(t, h3, E["furnace"] + 0.2); a = lerp(7.16, 5.43, ease(t, E["furnace"] - 0.4, T["pure"] + 0.6))
        imp = ease(t, T["pure"] + 0.9, h4 - 0.2)
        atoms_state(t, dict(a=a, o_out=o_out, o=1.0 if o_out < 1 else 0.0, glow=1 - ease(t, E["furnace"], T["pure"] + 0.5), heat=0.5 - 0.35 * ease(t, E["furnace"], T["pure"]),
                            si_bonds=ease(t, E["furnace"] - 0.6, T["pure"] + 0.3), imp_show=ease(t, T["pure"] + 0.3, T["pure"] + 0.8), imp=imp))
        p, g, fv = path(t, [(h3, A + V((8, -30, 10)), A + V((0, 0, -1)), 44), (E["furnace"], A + V((12, -26, 9)), A, 44), (h4, A + V((5, -24, 6)), A, 42)])
        look(p, g, fv); fill(t, h3, (255, 170, 80), 0.3)
        lab(t, A + V((-4, -20, 6)), "Carbon", h3 + 0.3, E["furnace"] - 0.3, "#c8c8c8"); big(t, "carbon + oxygen = CO gas", h3 + 0.6, E["furnace"] + 0.2, y=280, px=70)
        nines = int(clamp((t - T["pure"] - 0.8) / (h4 - T["pure"] - 1.0)) * 9)
        if t > T["pure"] + 0.6: big(t, "99." + "9" * max(1, nines) + " %", T["pure"] + 0.6, h4 + 0.2, y=300, px=88, color="#7ee0ff", sub="pure silicon")
        lab(t, AT["P"][AT["imp_sites"][-1]] if AT["imp_sites"] else A, "Impurity", T["pure"] + 0.8, T["pure"] + 2.2, "#ff8a3d")
        fill(t, h4, (210, 214, 222), 0.3)
        return
    # ---------------- 4. the puller: chunks melt, the seed touches, the crystal grows
    P_ = PULL; Z0 = PU["Z0"]
    h5 = E["pull"] - 2.3   # into the growth front
    if t < h5:
        show_only("puller"); world(studio=1.0, dark=0.85, light=0.12); PU["key"].data.energy = 450   # a dark hall: the melt's own glow reads orange, not peach
        mk = ease(t, T["melt"] - 0.2, T["melt"] + 2.2); seed_z = lerp(0.6, 0.0, ease(t, T["melt"] + 1.4, E["melt"] - 0.2))
        L_ = max(0.0, (t - E["melt"]) / (h5 - E["melt"])) ** 1.6 * 0.55 if t > E["melt"] else 0.0
        if t > E["melt"] and seed_z <= 0: seed_z = 0.0
        puller_state(t, mk, seed_z, L_, t * 0.8, 0.45)
        p, g, fv = path(t, [(h4, P_ + V((0.3, -1.6, Z0 + 1.5)), P_ + V((0, 0, Z0 + 0.5)), 40), (T["melt"] + 2.0, P_ + V((0.6, -2.1, Z0 + 1.45)), P_ + V((0, 0, Z0 + 0.55)), 40),
                            (E["melt"], P_ + V((0.2, -1.25, Z0 + 0.95)), P_ + V((0, 0, Z0 + 0.62)), 34), (h5, P_ + V((0.15, -0.95, Z0 + 0.85)), P_ + V((0, 0, Z0 + 0.66)), 32)])
        look(p, g, fv); fill(t, h4, (210, 214, 222), 0.3)
        big(t, "1414 °C", T["melt"] + 0.6, E["melt"] + 0.3, y=300, color="#ffb020", sub="silicon melts")
        lab(t, P_ + V((0, 0, Z0 + 0.55)), "Pure silicon", h4 + 0.1, T["melt"] + 0.8, "#9fb6d6")
        lab(t, P_ + V((0, 0, Z0 + 0.65 + seed_z)), "Seed crystal", T["melt"] + 1.6, E["melt"] + 0.6, "#7ee0ff")
        lab(t, P_ + V((0.3, -0.2, Z0 + 0.4)), "Quartz crucible", T["melt"] + 0.3, T["melt"] + 2.0)
        if t > T["pull"] + 0.3: ov("arrow", a=list(P_ + V((0.25, 0, Z0 + 0.75))), b=list(P_ + V((0.25, 0, Z0 + 1.05))), t0=T["pull"] + 0.3, t1=h5, color="#7ee0ff", text="pulled up · turning")
        fill(t, h5, (255, 150, 70), 0.3)
        return
    h6 = E["pull"] + 0.6
    if t < h6:
        show_only("atoms"); world(dark=1.0, light=1.0, cam_rgb=(0.04, 0.015, 0.005), cam_mix=1)
        front = lerp(-14, 14, ease(t, h5, h6 + 0.3))
        atoms_state(t, dict(a=5.43, o=0.0, si_bonds=1.0, melt=front, glow=1.0, heat=0.3))
        p, g, fv = path(t, [(h5, A + V((6, -30, 4)), A + V((0, 0, 0)), 44), (h6, A + V((9, -27, 2)), A + V((0, 0, 1)), 44)])
        look(p, g, fv); fill(t, h5, (255, 150, 70), 0.3)
        lab(t, A + V((-8, -12, front - 2)), "Crystal", h5 + 0.3, h6 - 0.1, "#7ee0ff"); lab(t, A + V((-6, -12, front + 6)), "Melt", h5 + 0.3, h6 - 0.1, "#ffb020")
        fill(t, h6, (230, 232, 236), 0.3)
        return
    # ---------------- 5. the ingot beside a man, then the saw and the mirror wafer
    h7 = E["ingot"] + 0.5
    if t < h7:
        show_only("puller"); world(studio=1.0, light=0.55); PU["key"].data.energy = 1500
        puller_state(t, 1.0, 0.0, 1.9, t * 0.2, 0.0)
        PU["ingot"].location = P_ + V((0.95, -1.0, 0.02)); PU["seed"].location = P_ + V((0.95, -1.0, 1.92)); PU["chuck"].location = P_ + V((0.95, -1.0, 2.02))
        PU["cable"].location = P_ + V((0.95, -1.0, 2.1)); PU["cable"].scale.z = 2.0
        p, g, fv = path(t, [(h6, P_ + V((0.9, -4.2, 1.2)), P_ + V((1.1, -0.9, 1.0)), 40), (h7, P_ + V((1.5, -5.0, 1.15)), P_ + V((1.15, -0.8, 1.0)), 42)])
        look(p, g, fv); fill(t, h6, (230, 232, 236), 0.3)
        ov("bar", a=list(P_ + V((0.7, -1.05, 0.02))), b=list(P_ + V((0.7, -1.05, 1.92))), text="~2 m", t0=T["ingot"] + 0.3, t1=h7, color="#ffd34d")
        lab(t, P_ + V((0.95, -1.15, 1.2)), "One single crystal", T["ingot"], h7)
        fill(t, h7, (240, 240, 244), 0.3)
        return
    h8 = E["slice"] + 0.6
    if t < h8:
        show_only("saw"); world(studio=1.0, light=0.35); S_ = SAW; Zr = SA["Zr"]
        cut = ease(t, h7, T["slice"] + 2.6); spread = ease(t, T["slice"] + 2.7, T["slice"] + 3.6); hero = ease(t, T["slice"] + 3.4, h8 - 0.3)
        saw_state(t, cut, spread, hero, t * 0.15)
        if hero <= 0: p, g, fv = path(t, [(h7, S_ + V((1.0, -1.1, 1.85)), S_ + V((0, 0, 1.25)), 38), (T["slice"] + 1.1, S_ + V((0.45, -0.7, 1.5)), S_ + V((0.1, -0.05, 1.2)), 34),
                                       (T["slice"] + 1.9, S_ + V((0.22, -0.30, Zr + 0.04)), S_ + V((0.17, -0.12, Zr - 0.005)), 28), (T["slice"] + 2.7, S_ + V((0.21, -0.27, Zr + 0.03)), S_ + V((0.17, -0.12, Zr - 0.008)), 26),
                                       (T["slice"] + 3.4, S_ + V((1.25, -0.75, 1.72)), S_ + V((0.68, 0, 1.46)), 36)])
        else: p, g, fv = path(t, [(T["slice"] + 3.4, S_ + V((1.25, -0.75, 1.72)), S_ + V((0.68, 0, 1.46)), 36), (h8, S_ + V((0.15, -1.25, 1.85)), S_ + V((0, -0.55, 1.55)), 36)])
        look(p, g, fv); fill(t, h7, (240, 240, 244), 0.3)
        lab(t, S_ + V((0.3, -0.25, SA["Zr"])), "Diamond-coated wire", h7 + 0.3, T["slice"] + 1.5, "#7ee0ff")
        lab(t, S_ + V((0.175, -0.2, Zr)), "~1,000 wires, 1 mm apart", T["slice"] + 1.9, T["slice"] + 2.8, "#7ee0ff")
        if hero > 0.5: lab(t, SA["hero"].location + V((0.1, 0, 0.05)), "Wafer: 0.775 mm thick", T["slice"] + 3.8, h8, "#ffd34d")
        fill(t, h8, (255, 214, 120), 0.3)
        return
    # ---------------- 6. the fab, dust, the EUV machine
    M = FA["M"]
    h9 = T["dust"] + 0.1
    if t < h9:
        show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 0, 0, 0, 0, 0)
        p, g, fv = path(t, [(h8, FAB + V((-26, -6.0, 2.4)), FAB + V((-8, -5.0, 2.6)), 55), (T["fab"] + 2.4, FAB + V((-17, -6.5, 1.9)), FAB + V((-8, -6.0, 2.4)), 55), (h9, FAB + V((-10.6, -7.6, 1.7)), FAB + V((-10.0, -10.5, 1.6)), 50)])
        look(p, g, fv); fill(t, h8, (255, 214, 120), 0.3)
        lab(t, FAB + V((-12, -3.0, 5.3)), "Wafer pods on rails", T["fab"] + 0.6, T["fab"] + 3.0); lab(t, FAB + V((-14, -6, 6.95)), "Air filters: the whole ceiling", T["fab"] + 1.4, T["fab"] + 3.2)
        fill(t, h9, (255, 214, 120), 0.3)
        return
    N_ = NANO
    h10 = E["dust"] + 0.4
    if t < h10:
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
        nano_state(t, dict(devs=1, dust=ease(t, h9 + 0.2, T["dust"] + 1.8)))
        p, g, fv = path(t, [(h9, N_ + V((900, -2600, 3200)), N_ + V((900, 1100, 200)), 45), (h10, N_ + V((700, -2400, 2600)), N_ + V((900, 1100, 200)), 45)])
        look(p, g, fv); fill(t, h9, (255, 214, 120), 0.3)
        lab(t, NA["dust"].location + V((0, 0, 700)), "Dust speck", T["dust"] + 1.6, h10, "#ffd34d"); lab(t, N_ + V((300, 300, 40)), "Transistors", T["dust"] + 0.4, h10, "#7ee0ff")
        fill(t, h10, (255, 214, 120), 0.3)
        return
    h11 = T["tin"] + 1.6
    if t < h11:
        show_only("fab"); world(studio=1.0, light=0.12)
        xr = ease(t, T["tin"] - 0.6, T["tin"] + 0.8); fab_state(t, xr, 0, 0, 0, 0)
        p, g, fv = path(t, [(h10, M + V((9, -12, 4.0)), M + V((0, 0, 1.8)), 55), (T["bus"], M + V((5, -13, 2.6)), M + V((0, 0, 1.6)), 58), (E["bus"], M + V((-3, -12, 2.6)), M + V((-1, 0, 1.6)), 58),
                            (h11, FA["plasma_at"] + V((0.8, -2.6, 0.6)), FA["plasma_at"], 45)])
        look(p, g, fv); fill(t, h10, (255, 214, 120), 0.3)
        lab(t, M + V((0.8, -1.7, 3.6)), "EUV lithography machine", T["asml"] + 1.5, E["asml"] + 0.3, "#ffd34d")
        big(t, "ASML", T["asml"] + 3.4, E["asml"] + 0.4, y=300, px=96, sub="the only maker")
        if T["bus"] <= t < E["bus"] + 0.4: ov("bar", a=list(M + V((-6.2, -2.0, 0.05))), b=list(M + V((6.4, -2.0, 0.05))), text="~13 m: a bus", t0=T["bus"], t1=E["bus"] + 0.4, color="#ffd34d")
        big(t, "$200,000,000+", T["bus"] + 1.6, E["bus"] + 0.4, y=300, px=86, color="#7ee0ff", sub="each machine")
        lab(t, FA["plasma_at"] + V((0, 0, 0.55)), "Tin drop generator", T["tin"] + 0.5, h11)
        fill(t, h11, (190, 160, 255), 0.3)
        return
    D = DROP
    h12 = T["euv"] + 1.6
    if t < h12:
        show_only("drop"); world(studio=1.0, light=0.5, cam_rgb=(0.006, 0.006, 0.012), cam_mix=1, cam_light=1.0)   # the tin mirror needs something to reflect
        tp = T["laser"] + 1.0; tm = T["laser"] + 3.0
        fall = 4 * (1 - clamp((t - h11) / (tp - h11))) if t < tp else 0.0
        drop_state(t, fall, clamp(1 - abs(t - tp) / 0.25), ease(t, tp, tp + 0.9), clamp(1 - abs(t - tm) / 0.25), ease(t, tm, tm + 0.6), ease(t, T["euv"], T["euv"] + 1.0))
        p, g, fv = path(t, [(h11, D + V((-0.5, -3.4, 1.6)), D + V((0, 0, 1.2)), 36), (tp, D + V((-0.7, -2.6, 0.3)), D, 32), (tm, D + V((-1.0, -3.2, 0.3)), D, 34), (h12, D + V((-3, -12, 1.5)), D, 45)])
        if t < tp: g = D + V((0, 0, fall * 0.85)); p = p + V((0, 0, fall * 0.6))   # follow the drop down
        look(p, g, fv); fill(t, h11, (190, 160, 255), 0.3)
        big(t, "50,000 drops / s", h11 + 0.2, T["laser"], y=300, px=80)
        lab(t, D + V((0, 0, fall + 0.2)), "Tin drop · 0.03 mm", h11 + 0.6, tp - 0.1, "#c8c8c8")
        lab(t, D + V((-3, 0, 0)), "Laser pulse 1: flatten", tp - 0.2, tm - 0.5, "#ff5a4d"); lab(t, D + V((-3, 0, 0.2)), "Pulse 2: plasma", tm - 0.2, E["laser"], "#ff5a4d")
        big(t, "~220,000 °C", tm + 0.3, E["laser"] + 0.5, y=280, px=90, color="#c9a2ff", sub="Sun's surface: 5,500 °C")
        big(t, "13.5 nm light", T["euv"] + 0.5, h12, y=300, px=86, color="#c9a2ff", sub="shown purple: it is invisible")
        fill(t, h12, (190, 160, 255), 0.3)
        return
    h13 = E["mask"] + 0.3
    if t < h13:
        show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 1.0, ease(t, h12, h12 + 0.6), 1.0, 1.0, t)
        pth = FA["path"]
        p, g, fv = path(t, [(h12, FA["plasma_at"] + V((0.6, -2.0, 0.4)), FA["plasma_at"] + V((-0.2, 0, 0)), 45), (T["vacuum"] + 0.4, M + V((-2.6, -3.6, 1.9)), M + V((-1.8, 0, 1.6)), 55),
                            (T["mirror"], pth[4] + V((0.25, -1.1, 0.2)), pth[4], 40), (E["mirror"], pth[4] + V((0.15, -0.7, 0.1)), pth[4], 36),
                            (T["mask"] + 0.2, pth[5] + V((0.22, -0.5, -0.3)), pth[5] + V((0, 0, -0.01)), 40), (T["mask"] + 1.9, pth[5] + V((0.1, -0.3, -0.16)), pth[5], 34),
                            (T["mask"] + 3.7, M + V((1.6, -2.6, 2.2)), M + V((1.4, 0, 2.0)), 50), (h13 - 0.2, pth[-1] + V((0.1, -0.32, 0.3)), pth[-1], 36)])
        look(p, g, fv); fill(t, h12, (190, 160, 255), 0.3)
        # HOW THE LIGHT DRAWS THE CHIP (owner 2026-12-17): the mask's pattern lights up, rides the light through the mirrors
        # shrinking 4x, and is printed on the wafer's film one chip-sized field at a time, a slit sweeping each field
        if t > T["mask"] - 0.3:
            tq = T["mask"] + 3.4; uq = clamp((t - tq) / (h13 - tq)); done = (2.5 * uq + 55.0 * uq ** 3) if t > tq else 0.0
            off = litho_state(ease(t, T["mask"] - 0.2, T["mask"] + 0.6), (t - T["mask"]) * 0.35,
                              ease(t, T["mask"] + 1.0, T["mask"] + 1.6) * (1 - ease(t, h13 - 1.6, h13 - 0.8)), done, p)
            woff = V((-0.25 * math.sin(t * 6.0), 0, 0)).lerp(off, ease(t, T["mask"] + 2.4, T["mask"] + 3.2)); WF_ = pth[-1]
            FA["wafer"].location = WF_ - woff; FA["wstage"].location = WF_ - woff + V((0, 0, -0.12)); FA["resist"].location = FA["wafer"].location + V((0, 0, 0.000775 / 2 + 0.00003))
            mat_val(FA["beam_m"], 2.5 * (1 - 0.75 * ease(t, T["mask"] - 0.3, T["mask"] + 0.8) + 0.25 * ease(t, T["mask"] + 2.0, T["mask"] + 2.8)))
            if t > T["mask"] + 4.5: big(t, f"chip {min(FA['nfields'], int(done) + 1)} of {FA['nfields']}", T["mask"] + 4.5, h13, y=300, px=70, color="#c9a2ff", sub="printed one at a time")
        lab(t, FA["path"][1], "Collector mirror", h12 + 0.2, T["vacuum"] - 0.1)
        big(t, "VACUUM", T["vacuum"] + 0.8, E["vacuum"] + 0.2, y=300, px=86, sub="air would absorb it")
        lab(t, pth[4], "Mirror", T["vacuum"] + 1.4, E["mirror"] + 0.2, "#c9a2ff")
        if T["mirror"] + 0.8 <= t < E["mirror"] + 0.3: ov("germany", t0=T["mirror"] + 0.8, t1=E["mirror"] + 0.3, text="biggest bump: 0.1 mm")
        lab(t, pth[5] + V((0, 0, -0.005)), "Mask: the chip's pattern, 4× bigger", T["mask"] + 0.4, T["mask"] + 3.0, "#ffd34d")
        lab(t, M + V((1.4, 0, 2.0)), "The pattern rides the light", T["mask"] + 2.4, T["mask"] + 4.3, "#c9a2ff")
        lab(t, pth[-1], "Wafer: printed 4× smaller", T["mask"] + 3.8, h13, "#7ee0ff")
        fill(t, h13, (190, 160, 255), 0.3)
        return
    # ---------------- 7. nanometres: resist, etch, repeat, the transistor, the bacterium, the count, the wires
    hn = NA["hero_at"]
    h14 = T["switch"]
    if t < h14:
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
        m = dict(expose=ease(t, T["resist"] + 1.2, T["resist"] + 1.7) * (1 - ease(t, E["resist"] - 1.6, E["resist"] - 1.2)), dev=ease(t, E["resist"] - 1.4, E["resist"] - 0.2),
                 etch=ease(t, T["etch"] + 0.5, E["etch"] - 0.4), strip=ease(t, E["etch"] - 0.4, E["etch"] + 0.3), devs=ease(t, T["repeat"] + 1.0, E["repeat"]))
        nano_state(t, m)
        p, g, fv = path(t, [(h13, N_ + V((-160, -260, 260)), N_ + V((120, 150, 20)), 45), (E["etch"], N_ + V((-120, -200, 190)), N_ + V((120, 160, 20)), 45),
                            (T["repeat"] + 1.0, N_ + V((-200, -320, 320)), N_ + V((200, 200, 20)), 48), (h14, hn + V((-170, -260, 180)), hn + V((0, 0, 20)), 42)])
        look(p, g, fv); fill(t, h13, (190, 160, 255), 0.3)
        lab(t, N_ + V((15, -10, 72)), "Light-sensitive film", T["resist"] + 0.2, T["resist"] + 2.4, "#ffb020"); lab(t, N_ + V((45, 0, 0)), "Silicon", T["resist"] + 0.6, T["resist"] + 2.4, "#9fb6d6")
        lab(t, N_ + V((60, 0, 60)), "Exposed: washed away", E["resist"] - 1.4, E["resist"] + 0.3, "#c9a2ff")
        lab(t, N_ + V((120, 150, 170)), "Plasma", T["etch"] + 0.6, E["etch"] - 0.3, "#e08cff")
        ov("scale", px=200, text="30 nm", t0=h13, t1=T["repeat"] + 1.0)
        if T["repeat"] <= t < h14:
            steps = int(1 + 999 * ease(t, T["repeat"], E["repeat"])); big(t, f"step {steps}", T["repeat"], h14, y=300, px=86, sub="~3 months")
        return
    h15 = E["germ"] + 0.2
    if t < h15:
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
        on = 1.0 if (T["switch"] + 2.2 < t < T["switch"] + 3.6) or t > T["switch"] + 4.4 else 0.0
        nano_state(t, dict(devs=1, gate=on, cut=ease(t, T["gaa"] - 0.2, T["gaa"] + 0.8), bac=ease(t, T["germ"] + 1.2, E["germ"] - 0.4)))
        if t < T["germ"]:
            p, g, fv = path(t, [(h14, hn + V((-170, -260, 180)), hn + V((0, 0, 20)), 42), (T["switch"] + 2.0, hn + V((-90, -150, 90)), hn + V((0, 0, 20)), 40), (T["gaa"] + 0.5, hn + V((-40, -110, 40)), hn + V((0, 0, 20)), 40), (T["germ"], hn + V((-60, -130, 60)), hn + V((0, 0, 20)), 40)])
        else:
            u = ease(t, T["germ"], h15); g = (hn + V((0, 0, 20))).lerp(N_ + V((1100, 1200, 300)), u)
            d0 = V((-60, -130, 40)); d1 = (N_ + V((900, -2600, 3000))) - (N_ + V((1100, 1200, 300)))
            L = math.exp(lerp(math.log(d0.length), math.log(d1.length), u)); p = g + d0.normalized().slerp(d1.normalized(), u) * L; fv = lerp(40, 45, u)
        look(p, g, fv)
        lab(t, hn + V((0, 0, 46)), "Gate", T["switch"] + 1.0, T["gaa"], "#ffd34d"); lab(t, hn + V((-22, 0, 22)), "Source", T["switch"] + 1.4, T["gaa"]); lab(t, hn + V((22, 0, 22)), "Drain", T["switch"] + 1.7, T["gaa"])
        if T["switch"] + 2.2 < t < T["gaa"]: big(t, "ON · current flows" if on else "OFF", T["switch"] + 2.2, T["gaa"], y=300, px=80, color="#7ee0ff" if on else "#ff5a4d")
        lab(t, hn + V((0, 0, 21)), "Silicon sheets · 5 nm", T["gaa"] + 1.0, T["germ"], "#7ee0ff")
        lab(t, NA["bac"].location + V((0, 0, 360)), "Bacterium · 2 µm", T["germ"] + 2.0, h15 + 0.3, "#9be07e")
        return
    h16 = E["wires"] + 0.3
    if t < h16:
        # ONE UNBROKEN ZOOM (owner 2026-12-17): out from the transistors to the whole chip (the count), then straight down
        # through the die, its copper layers, to one transistor at the bottom and into its silicon atoms. No cut, no flash.
        show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
        d, g, fv, dirv = zoom_cam(t, h15, T, E)
        p = g + dirv * d; look(p, g, fv)
        cz = p.z; wire_k = 1.0 if t > h15 + 0.8 else 0.0
        nano_state(t, dict(devs=1, bac=1 - ease(t, h15, h15 + 0.6), wires=wire_k, die=clamp((math.log10(d) - 3.6) / 0.45), surround=1,
                           win=1400.0 * clamp((4.6 - math.log10(d)) / 0.6), clip=(15.0 + 0.4 * (cz - 34.0) * clamp((math.log10(d) - 2.5) / 0.5)) if d < 6000 else 1e9,
                           frame=clamp((3.3 - math.log10(d)) / 0.4) * clamp((math.log10(d) - 1.45) / 0.3), cut=clamp((2.2 - math.log10(d)) / 0.5),
                           bubble=6.0 * clamp((1.75 - math.log10(d)) / 0.5)))
        cnt = int(80e9 * ease(t, T["count"], E["count"] - 0.3)); big(t, f"{cnt:,}", T["count"], E["count"] + 0.3, y=300, px=84, color="#7ee0ff", sub="transistors on one AI chip")
        zoom_scale(t, d, fv)
        if 3e7 < d: lab(t, NA["die_c"] + V((9e6, -12e6, 0)), "One AI chip · 26 × 33 mm", h15, h16, "#ffd34d")
        if 600 < d < 4000: lab(t, NA["hero_at"] + V((300, 300, NA["top"] * 0.55)), "Copper wiring · 15+ layers", T["wires"], h16, "#ffb020")
        if 45 < d < 900: lab(t, NA["hero_at"] + V((0, -27, 50)), "ONE transistor", T["wires"], h16, "#ffd34d")
        if d < 30: lab(t, NA["dive_at"] + V((0, 0, 2.2)), "Silicon atoms · 0.24 nm apart", T["wires"], h16 + 0.3, "#9fb6d6")
        fill(t, h16, (255, 190, 140), 0.3)
        return
    # ---------------- 8. wafer, dies, package; the maths; the data centre; back to the beach
    K = PKG
    h17 = E["dies"] + 0.6
    if t < h17:
        show_only("pkg"); world(studio=1.0, light=0.5)
        for o in bpy.data.collections["pkg"].objects:
            if o.name.startswith(("k_sweep", "k_key", "k_rim", "k_top", "k_softbox")): o.hide_render = False   # the end hides them; state(t) stays pure
        saw = ease(t, T["dies"] + 1.6, T["dies"] + 3.4); lift = ease(t, T["dies"] + 3.4, T["dies"] + 4.0); pk = ease(t, T["dies"] + 4.2, T["dies"] + 5.0); lid = ease(t, E["dies"] - 0.6, h17 - 0.1)
        package_state(t, saw, lift, pk, lid)
        if pk <= 0: p, g, fv = path(t, [(h16, K + V((0.02, -0.06, 0.05)), K + V((0, 0, 0)), 30), (T["dies"] + 1.4, K + V((0.08, -0.32, 0.3)), K, 40), (T["dies"] + 4.0, K + V((0.05, -0.26, 0.22)), K, 38)])
        else: p, g, fv = path(t, [(T["dies"] + 4.2, K + V((0.05, -0.26, 0.22)), K, 38), (h17, K + V((0.04, -0.14, 0.11)), K + V((0, 0, 0.004)), 36)])
        look(p, g, fv); fill(t, h16, (255, 190, 140), 0.3)
        big(t, f"{PK['n_dies']} chips", T["dies"] + 0.3, T["dies"] + 1.6, y=300, px=86)
        lab(t, K + V((0, 0, 0.004)), "AI chip", T["dies"] + 4.8, E["dies"], "#7ee0ff"); lab(t, K + V((0.0215, 0.0115, 0.0035)), "Stacked memory", T["dies"] + 5.2, E["dies"], "#ffd34d")
        fill(t, h17, (20, 30, 60), 0.3)
        return
    h18 = E["matrix"] + 0.4
    if t < h18:
        show_only("math"); world(dark=1.0, light=0.2, cam_rgb=(0.006, 0.008, 0.016), cam_mix=1); Mm = MATH
        math_state(t, 0b00110101, 0b00011110, ease(t, T["adds"] + 1.6, T["adds"] + 3.0), ease(t, E["adds"] - 1.4, E["adds"] - 0.3), ease(t, T["matrix"], T["matrix"] + 1.0))
        p, g, fv = path(t, [(h17, Mm + V((0, -24, 1.0)), Mm + V((0, 0, 1.0)), 40), (E["think"], Mm + V((0, -18, 1.0)), Mm + V((0, 0, 1.0)), 40), (E["adds"] - 1.6, Mm + V((1, -16, 1.0)), Mm + V((0, 0, 1.0)), 42),
                            (E["adds"] - 0.5, Mm + V((19, -24, 2)), Mm + V((20, 0, 0)), 44), (T["matrix"] + 0.4, Mm + V((14, -22, 4)), Mm + V((20, 0, 0)), 42), (h18, Mm + V((24, -15, -2)), Mm + V((20, 0, 0)), 44)])
        look(p, g, fv); fill(t, h17, (20, 30, 60), 0.3)
        if T["adds"] <= t < E["adds"] - 1.4:
            ov("counter", text="  53", t0=T["adds"], t1=E["adds"] - 1.4, y=760, px=70, x=920); ov("counter", text="+ 30", t0=T["adds"] + 0.3, t1=E["adds"] - 1.4, y=880, px=70, x=920)
            if t > T["adds"] + 2.4: ov("counter", text="= 83", t0=T["adds"] + 2.4, t1=E["adds"] - 1.4, y=1030, px=70, x=920, color="#ffb020")
        big(t, "multiply · add · repeat", T["matrix"] + 0.6, h18, y=300, px=70, color="#7ee0ff")
        fill(t, h18, (20, 30, 60), 0.3)
        return
    h19 = T["end"] + 2.6
    if t < h19:
        show_only("dc"); world(dark=1.0, light=0.2, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1); dc_state(t); Dd = DC
        p, g, fv = path(t, [(h18, Dd + V((0.2, -16, 1.6)), Dd + V((0, 0, 1.4)), 50), (h19, Dd + V((0.0, 2, 1.5)), Dd + V((0, 14, 1.3)), 50)])
        look(p, g, fv); fill(t, h18, (20, 30, 60), 0.3)
        big(t, "1,000,000,000,000,000", T["speed"] + 0.8, E["speed"] + 0.4, y=300, px=64, color="#7ee0ff", sub="operations every second")
        fill(t, h19, (255, 244, 225), 0.4)
        return
    # the end: the chip resting on the sand in his hand
    show_only("beach", "pkg"); world(rotz=-2.2, light=1.0)
    from mathutils import Quaternion
    rot = Quaternion(n, math.pi) @ V((0, 0, 1)).rotation_difference(n)
    top = HAND["hero"].location + n * 0.0003
    package_state(t, 0, 0, 1, 1, pkg_at=top); PK["pkg_root"].rotation_mode = "QUATERNION"; PK["pkg_root"].rotation_quaternion = rot
    PK["wafer"].hide_render = True
    for o in PK["dies"]: o.hide_render = True
    PK["blade"].hide_render = True
    bpy.data.collections["pkg"].hide_render = False
    for o in bpy.data.collections["pkg"].objects:
        if o.name.startswith(("k_sweep", "k_key", "k_rim", "k_top", "k_softbox")): o.hide_render = True
    man = V((0.0, 0.0, 1.25))
    p, g, fv = path(t, [(h19, c - f * 0.2 + n * 0.22 - s_ * 0.08, c, 40), (DUR, man + V((0.5, -3.0, 0.3)), man + V((-0.1, 0, -0.05)), 48)])
    look(p, g, fv); fill(t, h19, (255, 244, 225), 0.4)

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
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "chip.blend"))
