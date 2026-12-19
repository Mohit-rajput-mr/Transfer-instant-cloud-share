# The ASML / EUV long film (YouTube landscape, ~8 min) and its short cut (portrait, ~3 min), built and rendered in Blender
# (bpy 5.3, Cycles). How one machine prints a chip with light, explained so a child can follow every step:
# light and wavelength -> extreme ultraviolet -> tin (what it is, why it glows at 13.5 nm) -> the CO2 laser (why it) ->
# droplet, pancake, plasma -> collector -> multilayer mirrors (why layers, where the lost light goes) -> the mask ->
# the wafer, photoresist spin coat, bake -> expose, bake, develop -> etch -> barrier, copper plating, polishing ->
# the second layer with vias -> floors of wires -> how copper wires carry 0 and 1 between transistors.
# Shared helpers and the fab / tin drop / nanometre / package sets come from the AI-chip film; every new set is made
# here in code (CC0 Poly Haven textures/HDRIs, MIT Rocketbox technician). The picture is a pure function of time t (s).
#   /tmp/bv/bin/python euv.py still  t1,t2,...  [rs] [samples]   -> build/still_<t>.png
#   /tmp/bv/bin/python euv.py frames a b        [rs] [samples]   -> build/frames/%05d.png
import bpy, bmesh, math, json, os, sys, random
from mathutils import Vector, Matrix, Euler, noise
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
XS = V((0, 0, 0)); XA = {}
X0, X1, Y0, Y1 = 20.0, 400.0, 0.0, 240.0
ZA0, ZA1, ZR = 95.0, 145.0, 40.0          # level A insulator bottom/top, resist thickness
ZB0, ZBT, ZB1 = 150.0, 170.0, 200.0        # level B insulator bottom, trench floor, top
TA = [20.0 + 40.0 * k for k in range(10)]; WA = 20.0
YB = [30.0, 90.0, 150.0, 210.0]; WB = 30.0
VIAS = [30.0, 150.0]                          # B lines that drop a via onto A line 0 (cut on the left face)
def _iv(lo, hi, cs, w):
    """Trench and wall intervals across [lo, hi] for trenches centred at cs, width w."""
    tr = [(max(lo, c - w / 2), min(hi, c + w / 2)) for c in cs if c + w / 2 > lo and c - w / 2 < hi]
    wl = []; x = lo
    for a, b_ in tr:
        if a > x + 1e-6: wl.append((x, a))
        x = b_
    if x < hi - 1e-6: wl.append((x, hi))
    return tr, wl
def bx(name, x0, x1, y0, y1, z0, z1, mat, cl):
    return box(name, V(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)), (x1 - x0, y1 - y0, max(1e-3, z1 - z0)), mat, cl)
def setz(o, z0, z1):
    """Re-span a box (built by bx) between heights z0..z1 (hidden when empty)."""
    h0 = o.get("h0") or o.dimensions.z; o["h0"] = h0
    h = z1 - z0; o.hide_render = h <= 0.05; o.scale.z = max(h, 0.01) / h0; o.location.z = (z0 + z1) / 2
def xs_mats():
    m = {}
    m["si"] = flat("x_si", (0.3, 0.32, 0.37), rough=0.35, metal=0.4)
    m["ins"] = flat("x_ins", (0.62, 0.78, 0.92), rough=0.18); b = m["ins"].node_tree.nodes["Principled BSDF"]; b.inputs["Coat Weight"].default_value = 0.5; b.inputs["Subsurface Weight"].default_value = 0.25; b.inputs["Subsurface Radius"].default_value = (0.5, 0.7, 1.0)
    m["ins2"] = flat("x_ins2", (0.7, 0.84, 0.95), rough=0.18); b = m["ins2"].node_tree.nodes["Principled BSDF"]; b.inputs["Coat Weight"].default_value = 0.5
    m["cap"] = flat("x_cap", (0.18, 0.19, 0.22), rough=0.3)
    m["res"] = ghost("x_res", (0.98, 0.58, 0.12), 0.55, 0.2)
    m["res_x"] = ghost("x_resx", (0.98, 0.58, 0.12), 0.55, 0.2)   # the exposed part: turns purple when baked (set_col)
    m["chain"] = flat("x_chain", (1.0, 0.72, 0.3), rough=0.35); m["chain_x"] = flat("x_chainx", (1.0, 0.72, 0.3), rough=0.35)
    m["acid"] = emit("x_acid", (0.55, 1.0, 0.35), 6.0)
    m["photon"] = emit("x_photon", (0.7, 0.35, 1.0), 14.0)
    m["bar"] = flat("x_bar", (0.25, 0.3, 0.42), rough=0.25, metal=1.0)
    m["cu"] = cu_mat("x_cu"); m["cuB"] = cu_mat("x_cuB"); m["cuM1"] = cu_mat("x_cuM1")
    m["w"] = flat("x_w", (0.72, 0.73, 0.76), rough=0.25, metal=1.0)
    m["dev"] = flat("x_devl", (0.95, 0.95, 1.0), rough=0.6)
    m["ion"] = emit("x_ion", (1.0, 0.45, 0.95), 18.0); m["cuion"] = emit("x_cuion", (0.35, 0.7, 1.0), 10.0)
    m["plasma"] = beam_mat("x_plasma", (0.9, 0.35, 1.0), 0.0, 0.85)
    m["dev_liq"] = liquid("x_devliq", (0.8, 0.92, 1.0)); m["bath"] = liquid("x_bath", (0.25, 0.55, 1.0))
    m["pad"] = flat("x_pad", (0.2, 0.2, 0.22), rough=0.85)
    m["slurry"] = flat("x_slurry", (0.92, 0.92, 0.9), rough=0.5)
    m["heat"] = beam_mat("x_heat", (1.0, 0.45, 0.1), 0.0, 0.8)
    return m
def build_layer(tag, axis, cs, w, z0, zt, zr, M_, cl, vias=None, zv=None):
    """One damascene level: insulator walls + trench fills (z0..zt), resist over walls and over trenches (zt..zt+zr),
    barrier liners, copper fills, the copper overburden. axis = direction the lines run ('y': trenches split x)."""
    L = {}; cr = (X0, X1) if axis == "y" else (Y0, Y1); al = (Y0, Y1) if axis == "y" else (X0, X1)
    def B(name, c0, c1, a0, a1, za, zb, mat, cl_=None):
        return bx(name, c0, c1, a0, a1, za, zb, mat, cl) if axis == "y" else bx(name, a0, a1, c0, c1, za, zb, mat, cl)
    tr, wl = _iv(cr[0], cr[1], cs, w); L["tr"] = tr; L["wl"] = wl; L["axis"] = axis; L["z"] = (z0, zt, zr)
    zf = z0 if not vias else zv   # trench floor (with vias the trench is shallower; vias go on down to z0)
    if vias:
        # lower slab z0..zf: solid except the via holes, which sit at the start of the 'along' range (a cut face)
        L["low"] = [B(tag + "_low", cr[0], cr[1], al[0] + 10, al[1], z0, zf, M_["ins2"], cl)]
        vt = [(c - 10, c + 10) for c in vias]; _, vw = _iv(cr[0], cr[1], vias, 20)
        for a, b_ in vw: L["low"].append(B(tag + "_lowv", a, b_, al[0], al[0] + 10, z0, zf, M_["ins2"], cl))
        L["vfill"] = [B(tag + "_vfill", a, b_, al[0], al[0] + 10, z0, zf, M_["ins2"], cl) for a, b_ in vt]; L["vt"] = vt
        L["cap"] = [B(tag + "_cap", cr[0], cr[1], al[0] + 10, al[1], z0 - 5, z0, M_["cap"], cl)] + [B(tag + "_capv", a, b_, al[0], al[0] + 10, z0 - 5, z0, M_["cap"], cl) for a, b_ in vw]
        L["vcap"] = [B(tag + "_vcap", a, b_, al[0], al[0] + 10, z0 - 5, z0, M_["cap"], cl) for a, b_ in vt]
    L["walls"] = [B(tag + "_wall", a, b_, al[0], al[1], zf, zt, M_["ins" if axis == "y" else "ins2"], cl) for a, b_ in wl]
    L["fill"] = [B(tag + "_fill", a, b_, al[0], al[1], zf, zt, M_["ins" if axis == "y" else "ins2"], cl) for a, b_ in tr]
    rx = M_["res_x"] if axis == "y" else M_["res_x"]
    L["rw"] = [B(tag + "_rw", a + 0.15, b_ - 0.15, al[0], al[1], zt, zt + zr, M_["res"], cl) for a, b_ in wl]
    L["rt"] = [B(tag + "_rt", a + 0.15, b_ - 0.15, al[0], al[1], zt, zt + zr, rx, cl) for a, b_ in tr]
    # barrier (2 nm) + copper; liners on both trench walls (none on the cut face) and the floor
    bt = 2.0; L["bar"] = []; L["cu"] = []
    cm = M_["cu"] if axis == "y" else M_["cuB"]
    for a, b_ in tr:
        if a > cr[0] + 1e-6: L["bar"].append(B(tag + "_barL", a, a + bt, al[0], al[1], zf, zt, M_["bar"], cl))
        L["bar"].append(B(tag + "_barR", b_ - bt, b_, al[0], al[1], zf, zt, M_["bar"], cl))
        L["bar"].append(B(tag + "_barF", a + (bt if a > cr[0] + 1e-6 else 0), b_ - bt, al[0], al[1], zf, zf + bt, M_["bar"], cl))
        L["cu"].append(B(tag + "_cu", a + (bt if a > cr[0] + 1e-6 else 0), b_ - bt, al[0], al[1], zf + bt, zt, cm, cl))
    L["vbar"] = []; L["vcu"] = []
    if vias:
        for a, b_ in L["vt"]:
            L["vbar"] += [B(tag + "_vbarL", a, a + bt, al[0], al[0] + 10, z0 - 5, zf, M_["bar"], cl), B(tag + "_vbarR", b_ - bt, b_, al[0], al[0] + 10, z0 - 5, zf, M_["bar"], cl)]
            L["vcu"].append(B(tag + "_vcu", a + bt, b_ - bt, al[0], al[0] + 10, z0 - 5, zf + bt, cm, cl))
    L["topbar"] = [B(tag + "_tbar", a, b_, al[0], al[1], zt, zt + bt, M_["bar"], cl) for a, b_ in wl]
    L["over"] = B(tag + "_over", cr[0], cr[1], al[0], al[1], zt + bt, zt + bt + 20, cm, cl)
    # polymer chains in the resist (short wiggly tubes), split into exposed (over trenches) and kept (over walls)
    g = random.Random(len(tag) * 7 + int(z0))
    src = tube_mesh(tag + "_chain_src", [(math.sin(k * 0.9) * 1.6, k * 1.4, math.cos(k * 1.3) * 1.4) for k in range(10)], 0.55, M_["chain"], cl, 6)
    srx = tube_mesh(tag + "_chainx_src", [(math.sin(k * 0.9) * 1.6, k * 1.4, math.cos(k * 1.3) * 1.4) for k in range(10)], 0.55, M_["chain_x"], cl, 6)
    def pts_in(ivs, n):
        P, R = [], []
        tot = sum(b_ - a for a, b_ in ivs)
        for _ in range(n):
            u = g.uniform(0, tot)
            for a, b_ in ivs:
                if u <= b_ - a: c = a + u; break
                u -= b_ - a
            c = min(max(c, a + 2.5), b_ - 2.5); al_ = g.uniform(al[0] + 1, al[0] + 60) if g.random() < 0.8 else g.uniform(al[0] + 60, al[1] - 8)
            z = g.uniform(zt + 3, zt + zr - 3)
            P.append(V((c, al_, z)) if axis == "y" else V((al_, c, z))); R.append((g.uniform(0, 6.28), g.uniform(0, 6.28), g.uniform(0, 6.28)))
        return P, R
    L["ch_w"] = pts_in(wl, 260); L["ch_t"] = pts_in(tr, 200)
    L["chw"] = Inst(tag + "_chw", src, len(L["ch_w"][0]), cl); L["cht"] = Inst(tag + "_cht", srx, len(L["ch_t"][0]), cl)
    # acid made by light: spots inside the exposed resist
    asrc = sphere(tag + "_acid_src", (0, 0, 0), 1.0, M_["acid"], cl, 10, 5)
    L["acid_pts"] = [p + V((g.uniform(-2, 2), g.uniform(-2, 2), g.uniform(-2, 2))) for p in L["ch_t"][0]]
    L["acid"] = Inst(tag + "_acid", asrc, len(L["acid_pts"]), cl)
    return L
def build_xs():
    cl = coll("xs"); M_ = xs_mats(); XA["m"] = M_
    # silicon with a row of transistors (gate-all-around, the nanometre set's model), tungsten contacts, then M1
    NM = nano_mats(); XA["nm"] = NM
    XA["si"] = bx("x_si", X0, X1, Y0, Y1, -90, 0, M_["si"], cl)
    dev = device_obj("x_dev", NM, cl); XA["dev"] = Inst("x_devs", dev, 16, cl)
    XA["dev_pts"] = [V((X0 + 25 + 50 * i, y, 0)) for i in range(8) for y in (60.0, 180.0)]
    bx("x_ild0", X0, X1, Y0, Y1, 0, 50, M_["ins2"], cl).hide_render = True   # (kept hidden: the devices show)
    XA["ild0"] = [bx("x_ild0v", X0, X1, Y0 + 100, Y0 + 140, 0, 50, M_["ins2"], cl)]
    # M1: lines along x, 30 nm wide, in insulator 50..90, cap 90..95
    tr, wl = _iv(Y0, Y1, YB, 30); XA["m1"] = []
    for a, b_ in wl: bx("x_m1i", X0, X1, a, b_, 55, 90, M_["ins2"], cl)
    for a, b_ in tr: XA["m1"].append(bx("x_m1", X0, X1, a, b_, 58, 90, M_["cuM1"], cl)); bx("x_m1b", X0, X1, a, b_, 55, 58, M_["bar"], cl)
    bx("x_cap1", X0, X1, Y0, Y1, 90, ZA0, M_["cap"], cl)
    XA["A"] = build_layer("xA", "y", TA, WA, ZA0, ZA1, ZR, M_, cl)
    XA["B"] = build_layer("xB", "x", YB, WB, ZB0, ZB1, ZR, M_, cl, vias=VIAS, zv=ZBT)
    # light (photons: short purple wave packets), the etch plasma + its ions, heat, developer, the copper bath + ions, the pad
    ph = tube_mesh("x_ph_src", [(1.2 * math.sin(k * 0.8), 0, -k * 0.9) for k in range(18)], 0.45, M_["photon"], cl, 6)
    XA["ph"] = Inst("x_ph", ph, 160, cl); g = random.Random(4); XA["ph_ph"] = [(g.random(), g.random(), g.random()) for _ in range(160)]
    XA["plasma"] = bx("x_plasma", X0 - 40, X1 + 40, Y0 - 40, Y1 + 40, 250, 420, M_["plasma"], cl)
    io = sphere("x_ion_src", (0, 0, 0), 1.0, M_["ion"], cl, 8, 4); XA["ions"] = Inst("x_ions", io, 400, cl); XA["ion_ph"] = [(g.random(), g.random(), g.random()) for _ in range(400)]
    XA["heat"] = bx("x_heat", X0, X1, Y0, Y1, -2, 260, M_["heat"], cl)
    XA["devliq"] = bx("x_devliq", X0, X1, Y0, Y1, 0, 1, M_["dev_liq"], cl)
    XA["bath"] = bx("x_bathl", X0, X1, Y0, Y1, 0, 1, M_["bath"], cl)
    ci = sphere("x_cuion_src", (0, 0, 0), 1.0, M_["cuion"], cl, 8, 4); XA["cuions"] = Inst("x_cuions", ci, 300, cl); XA["cu_ph"] = [(g.random(), g.random(), g.random()) for _ in range(300)]
    XA["pad"] = bx("x_pad", -400, 0, Y0 - 60, Y1 + 60, 0, 30, M_["pad"], cl)
    sl = sphere("x_sl_src", (0, 0, 0), 1.0, M_["slurry"], cl, 8, 4); XA["slurry"] = Inst("x_slurry", sl, 200, cl); XA["sl_ph"] = [(g.random(), g.random(), g.random()) for _ in range(200)]
    # what the copper reflects (softboxes off camera), key light, rim
    softbox("x_sb1", V((200, -500, 600)), (900, 10, 300), 3.0, cl); softbox("x_sb2", V((-400, 120, 500)), (10, 600, 300), 2.0, cl)
    sun_light("x_key", (0.45, 0.8, -0.6), 3.0, (1.0, 0.97, 0.92), cl, 10); sun_light("x_rim", (-0.6, -0.3, -0.5), 1.2, (0.6, 0.75, 1.0), cl, 20)
    area_light("x_fill", V((-200, -600, 400)), V((200, 100, 100)), 400, 4e5, (0.9, 0.95, 1.0), cl)
def xs_layer_state(t, L, M_, k):
    """k: dict of 0..1 stages: res, expose, acid, peb, dev, etch, strip, bar, plate, cmp (and 'show' for the whole level)."""
    z0, zt, zr = L["z"]; zf = zt - (zt - (ZBT if "vt" in L else z0))   # trench floor
    show = k.get("show", 1.0) > 0; dep = sm(k.get("dep", 1.0))
    ztop = z0 + (zt - z0) * dep   # deposition: the insulator grows up from the bottom
    for o in L.get("low", []): setz(o, z0, min(zf, ztop)) if show else setz(o, 0, 0)
    for o in L.get("cap", []): o.hide_render = not show
    et = sm(k.get("etch", 0)); vet = sm(clamp(k.get("etch", 0) * 1.6 - 0.6)) if "vt" in L else 0
    for o in L.get("vfill", []): setz(o, z0, min(zf, ztop) - (zf - z0) * vet) if show else setz(o, 0, 0)
    for o in L.get("vcap", []): o.hide_render = not show or vet > 0.95
    for o in L["walls"]: setz(o, zf, ztop) if show and ztop > zf else setz(o, 0, 0)
    for o in L["fill"]: setz(o, zf, ztop - (zt - zf) * et) if show and ztop > zf else setz(o, 0, 0)
    r = sm(k.get("res", 0)) if show else 0; dv = sm(k.get("dev", 0)); st = sm(k.get("strip", 0))
    for o in L["rw"]: setz(o, zt, zt + zr * r * (1 - st) * (1 - 0.15 * et))
    for o in L["rt"]: setz(o, zt, zt + zr * r * (1 - dv))
    # chains: kept ones stay (until strip), exposed ones drift up and vanish as they wash away
    Pw, Rw = L["ch_w"]; Pt, Rt = L["ch_t"]; vis = r > 0.98
    L["chw"].set(Pw if vis and st < 0.5 else [], Rw, [(1 - st * 2,) * 3] * len(Pw))
    pp = sm(k.get("peb", 0)); jig = lambda p, i: p + V((math.sin(t * 9 + i) * 0.6 * pp, math.cos(t * 7 + i * 1.3) * 0.6 * pp, 0))
    L["cht"].set([jig(p, i) + V((0, 0, 30 * dv + 4 * dv * math.sin(i))) for i, p in enumerate(Pt)] if vis and dv < 0.9 else [], [(a + 2 * dv, b_, c) for a, b_, c in Rt], [(1 - dv,) * 3] * len(Pt))
    ac = k.get("acid", 0); n = int(len(L["acid_pts"]) * clamp(ac)); s_ = 0.9 + 0.5 * pp
    L["acid"].set([jig(p, i * 3) + V((0, 0, 30 * dv)) for i, p in enumerate(L["acid_pts"][:n])] if vis and dv < 0.9 else [], None, [(s_ * (1 - dv),) * 3] * n)
    # resist colour: amber; the exposed part turns purple as the bake changes it
    set_col(M_["res_x"], tuple(lerp(a, b_, pp) for a, b_ in zip((0.98, 0.58, 0.12), (0.62, 0.25, 0.95))))
    M_["chain_x"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*[lerp(a, b_, pp) for a, b_ in zip((1.0, 0.72, 0.3), (0.75, 0.4, 1.0))], 1)
    # barrier + copper
    bk = k.get("bar", 0) > 0 and show; pl = k.get("plate", 0); cm = sm(k.get("cmp", 0))
    for o in L["bar"] + L["vbar"]: o.hide_render = not bk
    for o in L["topbar"]: o.hide_render = not bk or cm > 0.6
    fz = zf + 2 + (zt - zf - 2) * sm(clamp(pl / 0.7))
    for o in L["cu"]: setz(o, zf + 2, fz) if pl > 0 and show else setz(o, 0, 0)
    vz = (z0 - 5) + (zf + 2 - (z0 - 5)) * sm(clamp(pl / 0.35))
    for o in L["vcu"]: setz(o, z0 - 5, vz) if pl > 0 and show else setz(o, 0, 0)
    ov_h = 20 * sm(clamp((pl - 0.7) / 0.3)) * (1 - cm)
    setz(L["over"], zt + 2, zt + 2 + ov_h) if show and ov_h > 0.05 else setz(L["over"], 0, 0)
def build_layer_state_all(t, kA, kB):
    M_ = XA["m"]; xs_layer_state(t, XA["A"], M_, kA); xs_layer_state(t, XA["B"], M_, kB)
def xs_state(t, kA, kB, fx):
    """fx: photons 0..1 (+ 'phB' for level B), plasma 0..1, heat 0..1, devliq 0..1, bath 0..1, pad 0..1, devs (show transistors)."""
    M_ = XA["m"]; build_layer_state_all(t, kA, kB)
    XA["dev"].set(XA["dev_pts"] if fx.get("devs", 1) else [])
    # photons fall in the open columns (A: over A's trenches; B: over B's trenches + vias)
    P = []; pk = fx.get("photons", 0); lay = XA["B"] if fx.get("phB") else XA["A"]; z0, zt, zr = lay["z"]
    if pk > 0:
        n = int(160 * min(1, pk * 3))
        for i, (a, b_, c) in enumerate(XA["ph_ph"][:n]):
            iv = lay["tr"][int(a * len(lay["tr"])) % len(lay["tr"])]; cc = lerp(iv[0] + 3, iv[1] - 3, b_)
            u = (t * 1.4 + c) % 1.0; z = zt + zr + 160 - u * 175
            if z < zt + 4: continue
            al_ = Y0 + 2 + c * 70
            P.append(V((cc, al_, z)) if lay["axis"] == "y" else V((al_, cc, z)))
    XA["ph"].set(P)
    pls = fx.get("plasma", 0); XA["plasma"].hide_render = pls <= 0; mat_val(M_["plasma"], 0.9 * pls)
    P = []
    if pls > 0:
        lay = XA["B"] if fx.get("phB") else XA["A"]; z0, zt, zr = lay["z"]; zf_ = fx.get("floor", zt)
        for i, (a, b_, c) in enumerate(XA["ion_ph"]):
            iv = lay["tr"][int(a * len(lay["tr"])) % len(lay["tr"])]; cc = lerp(iv[0] + 2, iv[1] - 2, b_)
            u = (t * 2.2 + c) % 1.0; z = 250 - u * (250 - zf_)
            al_ = Y0 + 1 + (c * 997 % 1.0) * 120
            P.append(V((cc, al_, z)) if lay["axis"] == "y" else V((al_, cc, z)))
    XA["ions"].set(P, None, [(1.3,) * 3] * len(P))
    ht = fx.get("heat", 0); XA["heat"].hide_render = ht <= 0; mat_val(M_["heat"], 0.05 * ht)
    dl = fx.get("devliq", 0); top = fx.get("liq_z", ZA1 + ZR)
    if dl > 0: o = XA["devliq"]; xr = X0 + (X1 - X0) * sm(clamp(dl * 2)); w_ = xr - X0; o.hide_render = False; o.scale = (w_ / o.dimensions.x * o.scale.x if False else w_ / 380.0, 1, 1); o.location = V(((X0 + xr) / 2, (Y0 + Y1) / 2, top + 18)); o.scale.z = 36.0
    XA["devliq"].hide_render = not (0 < dl < 1)
    ba = fx.get("bath", 0); o = XA["bath"]; o.hide_render = ba <= 0; o.location = V(((X0 + X1) / 2, (Y0 + Y1) / 2, fx.get("bath_z", ZA1) + 60 * sm(ba))); o.scale = (1, 1, 120 * sm(ba) + 0.01)
    P = []
    if ba > 0:
        lay = XA["B"] if fx.get("phB") else XA["A"]; z0, zt, zr = lay["z"]
        for i, (a, b_, c) in enumerate(XA["cu_ph"]):
            iv = lay["tr"][int(a * len(lay["tr"])) % len(lay["tr"])]; cc = lerp(iv[0] + 3, iv[1] - 3, b_)
            u = (t * 0.6 + c) % 1.0; z = zt + 115 - u * 110
            al_ = Y0 + 2 + (c * 613 % 1.0) * 200
            P.append(V((cc, al_, z)) if lay["axis"] == "y" else V((al_, cc, z)))
    XA["cuions"].set(P, None, [(1.6 * sm(ba),) * 3] * len(P))
    pd = fx.get("pad", 0); o = XA["pad"]; o.hide_render = pd <= 0 or pd >= 1
    if 0 < pd < 1: x = lerp(X0 - 450, X1 + 60, pd); o.location = V((x - 200 + 200, (Y0 + Y1) / 2, fx.get("pad_z", ZA1) + 17))
    P = []
    if 0 < pd < 1:
        for (a, b_, c) in XA["sl_ph"]: P.append(V((o.location.x + 205 + a * 40, Y0 + b_ * 240, fx.get("pad_z", ZA1) + 2 + c * 3)))
    XA["slurry"].set(P, None, [(1.2,) * 3] * len(P))
    for key, mm in (("glowA", M_["cu"]), ("glowB", M_["cuB"]), ("glowM1", M_["cuM1"])): mat_val(mm, fx.get(key, 0.0))

# ================================================================ STATION bit: one transistor + three copper wires (1 unit = 1 nm)
BIT = V((0, 0, 0)); BI = {}
def build_bit():
    cl = coll("bit"); NM = nano_mats(); BI["nm"] = NM
    bx("b_si", -200, 200, -340, 340, -80, 0, flat("b_si", (0.3, 0.32, 0.37), rough=0.35, metal=0.4), cl)
    sti = flat("b_sti", (0.6, 0.76, 0.9), rough=0.2)
    for (a, b_) in ((-200, -45), (45, 200)): bx("b_sti", a, b_, -340, 340, -1, 1, sti, cl)
    BI["dev"] = device_obj("b_dev", NM, cl); BI["dev"].location = (0, 0, 0)
    w = flat("b_w", (0.72, 0.73, 0.76), rough=0.25, metal=1.0); bar = flat("b_bar", (0.25, 0.3, 0.42), rough=0.25, metal=1.0)
    # tungsten posts from the contacts up to the wires (z 50 -> 70), wires z 70 -> 90 (10 nm wide here so they read)
    BI["in"] = cu_mat("b_in"); BI["vdd"] = cu_mat("b_vdd"); BI["out"] = cu_mat("b_out")
    for (x, y) in ((0, 18), (-19, 6), (19, -6)): bx("b_post", x - 4, x + 4, y - 4, y + 4, 50, 70, w, cl)
    BI["w_in"] = bx("b_win", -5, 5, 12, 340, 70, 90, BI["in"], cl)
    BI["w_vdd"] = bx("b_wvdd", -24, -14, -340, 11, 70, 90, BI["vdd"], cl)
    BI["w_out"] = bx("b_wout", 14, 24, -340, -1, 70, 90, BI["out"], cl)
    e = sphere("b_e_src", (0, 0, 0), 1.0, emit("b_e", (0.45, 0.85, 1.0), 25.0), cl, 10, 5); BI["e"] = Inst("b_e", e, 120, cl)
    g = random.Random(9); BI["e_ph"] = [(g.random(), g.randrange(3), g.uniform(-11, 11)) for _ in range(120)]
    softbox("b_sb", V((0, -500, 400)), (600, 10, 200), 1.4, cl)
    sun_light("b_key", (0.4, 0.7, -0.6), 1.8, (1.0, 0.97, 0.92), cl, 10); sun_light("b_rim", (-0.6, -0.3, -0.5), 1.2, (0.6, 0.75, 1.0), cl, 20)
    area_light("b_fill", V((-200, -500, 300)), V((0, 0, 40)), 300, 3e5, (0.9, 0.95, 1.0), cl)
def bit_state(t, vdd=1.0, inp=0.0, gate=0.0, out=0.0, flow=0.0):
    for m_, v in ((BI["vdd"], vdd), (BI["in"], inp), (BI["out"], out)): mat_val(m_, 3.0 * sm(clamp(v * 3)))
    set_node(BI["in"], "prog", sm(clamp(inp))); set_node(BI["out"], "prog", sm(clamp(out))); set_node(BI["vdd"], "prog", 1.0)
    NM = BI["nm"]; set_node(NM["gate"], "glow", 0.3 + 4.0 * gate)
    P = []
    if flow > 0:
        for (ph, sh, yy) in BI["e_ph"][:int(120 * clamp(flow))]:
            u = (t * 0.9 + ph) % 1.0; P.append(V((-30 + u * 60, yy, 8 + sh * 13)))
    BI["e"].set(P, None, [(1.6,) * 3] * len(P))

# ================================================================ STATION wave: light as waves (studio, metres)
WAVE = V((0, 0, 0)); WV = {}
def build_wave():
    cl = coll("wave"); g = random.Random(2)
    # a pond: water surface (rippled per frame) over dark mud, a few stones and a leaf at the edge
    nx = 160; s = 0.025
    vs = [V((-2 + i * s, -2 + j * s, 0)) for j in range(nx + 1) for i in range(nx + 1)]
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nx) for i in range(nx)]
    wat = glass("w_water", (0.75, 0.88, 0.9), 0.02, 1.33); WV["pond"] = mesh_obj("w_pond", vs, fs, wat, smooth=True, coll=cl); WV["pond_v0"] = [v.copy() for v in vs]
    mud = pbr("w_mud", "coast_sand_01", 0.6, tint=(0.25, 0.22, 0.18)); o = grid("w_mud", -2.2, 2.2, -2.2, 2.2, 0.1, lambda x, y: -0.35 + 0.05 * math.sin(x * 2) * math.cos(y * 3), mud); move_to(o, cl)
    stone = flat("w_stone", (0.4, 0.38, 0.35), rough=0.7)
    for k in range(9):
        o = lump_mesh("w_stone", g.uniform(0.06, 0.16), 40 + k, cl, stone); a = g.uniform(0, 6.28); o.location = (1.7 * math.cos(a), 1.7 * math.sin(a), -0.03)
    WV["drop"] = sphere("w_drop", (0, 0, 0.5), 0.02, glass("w_dropm", (1, 1, 1), 0.0, 1.33), cl, 24, 12)
    # glowing light waves (1 unit = 100 nm of wavelength): red 700, green 530, blue 450, violet 400, UV 300, EUV 13.5
    WV["rays"] = {}; y = 0.0
    for key, lam, rgb in (("red", 7.0, (1.0, 0.08, 0.04)), ("green", 5.3, (0.15, 1.0, 0.2)), ("blue", 4.5, (0.1, 0.35, 1.0)), ("violet", 4.0, (0.55, 0.15, 1.0)), ("uv", 3.0, (0.75, 0.55, 1.0)), ("euv", 0.135, (0.85, 0.65, 1.0))):
        m = val_emit("w_" + key, rgb, 0.0, clear=False)
        o = wave_obj("w_" + key, 28.0, lam, 1.0 if key != "euv" else 0.035, 0.14 if key != "euv" else 0.007, m, cl); o.location = (-14, 100, 0); WV["rays"][key] = (o, m)
    WV["hair_m"] = hair_mat()
    WV["hair"] = cyl("w_hair", (-50, 300, 0), (50, 300, 0), 1.0, WV["hair_m"], cl, 64)   # scaled per shot
    area_light("w_hairkey", V((-600, -2500, 1500)), V((0, 100, -400)), 2000, 6e8, (1, 0.96, 0.9), cl); area_light("w_hairrim", V((800, 1500, 300)), V((0, 100, -400)), 2000, 3e8, (0.7, 0.8, 1.0), cl)
    # paper, a wax crayon and a fine pen: drawing the same little circuit
    paper = bpy.data.materials.new("w_paper"); paper.use_nodes = True; N = paper.node_tree.nodes; Lk = paper.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.92, 0.91, 0.87, 1); b.inputs["Roughness"].default_value = 0.8
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 900; nz.inputs["Detail"].default_value = 8; bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.15
    Lk.new(nz.outputs["Fac"], bp.inputs["Height"]); Lk.new(bp.outputs["Normal"], b.inputs["Normal"])
    P0 = V((0, -200, 0)); WV["P0"] = P0
    box("w_paper", P0 + V((0, 0, 0.0002)), (0.297, 0.21, 0.0004), paper, cl)
    desk = pbr("w_desk", "laminate_floor_02", 0.8); o = grid("w_desk", P0.x - 0.8, P0.x + 0.8, P0.y - 0.6, P0.y + 0.6, 0.1, lambda x, y: 0.0, desk); move_to(o, cl)
    # the crayon: red wax, cone tip worn flat, paper wrapper
    wax = flat("w_wax", (0.42, 0.015, 0.012), rough=0.55); wax.node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.3
    wrap = flat("w_wrap", (0.45, 0.03, 0.02), rough=0.85)
    cr = lathe("w_crayon", [(0.0, 0.0), (0.0018, 0.0003), (0.0042, 0.012), (0.0045, 0.016), (0.0045, 0.095), (0.0, 0.0955)], wax, cl, 32)
    wr = lathe("w_wrapper", [(0.0047, 0.02), (0.0047, 0.088)], wrap, cl, 32); wr.parent = cr; WV["crayon"] = cr
    # the pen: black barrel, steel tip
    blk = flat("w_pen", (0.03, 0.03, 0.035), rough=0.35); tip = flat("w_tip", (0.7, 0.7, 0.72), rough=0.2, metal=1.0)
    pn = lathe("w_pen", [(0.0, 0.0), (0.0003, 0.0002), (0.0004, 0.004), (0.0015, 0.006), (0.0042, 0.02), (0.0045, 0.14), (0.0, 0.142)], blk, cl, 32)
    tp = lathe("w_pentip", [(0.0, 0.0), (0.0003, 0.0002), (0.0006, 0.0045), (0.0012, 0.0065)], tip, cl, 24); tp.parent = pn; WV["pen"] = pn
    # strokes (bevel curves revealed by bevel_factor_end): the crayon's fat blobs, the pen's fine circuit
    inkm = flat("w_ink", (0.02, 0.02, 0.03), rough=0.4); waxm = flat("w_waxline", (0.4, 0.015, 0.012), rough=0.7)
    def stroke(name, pts, r, mat):
        cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 2
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for p_, q in zip(sp.points, pts): p_.co = (*(P0 + V(q)), 1)
        o = bpy.data.objects.new(name, cu); cl.objects.link(o); cu.materials.append(mat); o.scale = (1, 1, 0.25); o.location = (0, 0, P0.z * 0.75 + 0.0006); return o
    c_pts = []
    for k in range(6):
        x = -0.11 + k * 0.03; c_pts += [(x, -0.06, 0), (x, 0.05, 0), (x + 0.015, 0.05, 0), (x + 0.015, -0.06, 0)]
    WV["s_crayon"] = stroke("w_scrayon", c_pts, 0.0045, waxm)
    p_pts = []
    for k in range(26):
        x = 0.01 + k * 0.004; p_pts += [(x, -0.06, 0), (x, 0.05, 0), (x + 0.002, 0.05, 0), (x + 0.002, -0.06, 0)]
    WV["s_pen"] = stroke("w_spen", p_pts, 0.0004, inkm)
    for o in (WV["s_crayon"], WV["s_pen"]): o.data.bevel_factor_mapping_end = "SPLINE"; o.data.bevel_factor_end = 0.0
    area_light("w_key", P0 + V((-0.4, -0.5, 0.7)), P0, 0.6, 60, (1, 0.97, 0.92), cl); area_light("w_fill", P0 + V((0.5, 0.3, 0.5)), P0, 0.8, 25, (0.85, 0.9, 1.0), cl)
    area_light("w_pkey", V((-2, -3, 3)), V((0, 0, 0)), 3, 900, (1, 0.97, 0.92), cl)
    softbox("w_psb", V((0, 2.5, 2.0)), (6, 0.1, 2.0), 1.5, cl)
def wave_state(t, ripple=0.0, t0=0.0, rays=None, crayon=0.0, pen=0.0):
    WV["hair"].hide_render = True   # only the nanometre shot shows it (it un-hides it after this call)
    me = WV["pond"].data; v0 = WV["pond_v0"]
    if ripple > 0:
        import numpy as np
        co = np.array([(v.x, v.y) for v in v0]); r = np.hypot(co[:, 0], co[:, 1]); tt = max(0.0, t - t0)
        front = 0.5 * tt; lam = 0.32
        z = 0.012 * np.sin(2 * np.pi * (r - 0.5 * tt) / lam) * np.exp(-np.maximum(0, r - front) * 30) * np.exp(-r * 0.6) * (r < front + 0.05) * ripple
        flat_ = np.c_[co, z].ravel(); me.vertices.foreach_set("co", flat_); me.update()
    WV["drop"].location = (0, 0, max(0.0, 0.5 - 2.5 * max(0.0, t - t0 + 0.3)) if t < t0 else -1)
    rays = rays or {}
    for k_, (o, m) in WV["rays"].items():
        v = rays.get(k_, 0.0); o.hide_render = v <= 0; mat_val(m, (1.4 if k_ in ('uv', 'euv', 'violet') else 2.2) * v)
    WV["s_crayon"].data.bevel_factor_end = clamp(crayon); WV["s_pen"].data.bevel_factor_end = clamp(pen)
    P0 = WV["P0"]
    def at_stroke(o, u):
        sp = o.data.splines[0]; n = len(sp.points) - 1; f = clamp(u) * n; i = min(int(f), n - 1); a = V(sp.points[i].co[:3]); b_ = V(sp.points[i + 1].co[:3]); return a.lerp(b_, f - i)
    WV["crayon"].location = at_stroke(WV["s_crayon"], crayon) + V((0, 0, 0.0005)); WV["crayon"].rotation_euler = (math.radians(-25), math.radians(18), 0)
    WV["pen"].location = at_stroke(WV["s_pen"], pen) + V((0, 0, 0.0004)); WV["pen"].rotation_euler = (math.radians(-28), math.radians(15), 0)
    WV["crayon"].hide_render = pen > 0; WV["pen"].hide_render = pen <= 0
    for c in WV["crayon"].children: c.hide_render = WV["crayon"].hide_render
    for c in WV["pen"].children: c.hide_render = WV["pen"].hide_render

# ================================================================ STATION air: EUV light and matter (metres, dark lab)
AIR = V((0, 0, 0)); AI_ = {}
def build_air():
    cl = coll("air"); g = random.Random(12)
    AI_["beam_m"] = [beam_mat(f"a_beam{k}", (0.6, 0.3, 1.0), 0.0, 0.55) for k in range(3)]
    # three lanes: through air (it dies within a few millimetres: drawn as a quick fade), into glass, through vacuum to a mirror
    for k, y in enumerate((0.6, 0.0, -0.6)):
        cyl("a_src", V((-1.9, y, 0)), V((-1.6, y, 0)), 0.08, steel_mat("a_src"), cl, 24)
    AI_["beams"] = []
    AI_["beams"].append(cyl("a_b_air", V((-1.6, 0.6, 0)), V((-1.15, 0.6, 0)), 0.03, AI_["beam_m"][0], cl, 16, r1=0.005))
    AI_["beams"].append(cyl("a_b_gl", V((-1.6, 0.0, 0)), V((-0.2, 0.0, 0)), 0.03, AI_["beam_m"][1], cl, 16))
    AI_["beams"].append(cyl("a_b_vac", V((-1.6, -0.6, 0)), V((1.2, -0.6, 0)), 0.03, AI_["beam_m"][2], cl, 16))
    AI_["bounce"] = cyl("a_b_vac2", V((1.2, -0.6, 0)), V((0.4, -1.4, 0.15)), 0.03, AI_["beam_m"][2], cl, 16)
    gl = glass("a_glass", (0.85, 0.95, 1.0), 0.02, 1.5); box("a_glass", V((0.05, 0.0, 0)), (0.5, 0.35, 0.35), gl, cl, 0.01)
    AI_["hot"] = glow_mat("a_hot", (0.8, 0.4, 1.0), 0.0); AI_["spot"] = sphere("a_spot", V((-0.2, 0.0, 0)), 0.04, AI_["hot"], cl, 16, 8)
    # air molecules (N2 and O2 pairs) along lane 1 that swallow it
    n2 = flat("a_n2", (0.3, 0.55, 1.0), rough=0.3); o2 = flat("a_o2", (1.0, 0.3, 0.25), rough=0.3)
    AI_["mol"] = []
    for k in range(60):
        c = V((g.uniform(-1.5, 0.6), 0.6 + g.uniform(-0.18, 0.18), g.uniform(-0.18, 0.18))); d = V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() * 0.022
        m = n2 if k % 5 else o2
        AI_["mol"].append((sphere("a_m", c + d, 0.022, m, cl, 12, 6), sphere("a_m", c - d, 0.022, m, cl, 12, 6)))
    # vacuum lane: a steel chamber cut open, a multilayer mirror at the end
    vs = steel_mat("a_vac", (0.5, 0.5, 0.52), 0.3)
    h = lathe("a_chamber", [(0.22, 0.0), (0.22, 3.1)], vs, cl, 48, (math.radians(0), math.radians(180))); h.modifiers.new("s", "SOLIDIFY").thickness = 0.01
    h.location = V((-1.65, -0.6, 0)); h.rotation_euler = (0, math.radians(90), 0); h.rotation_mode = "XYZ"
    mm = mirror_mat("a_mirror"); o = cyl("a_mirror", V((1.25, -0.6, 0)), V((1.2, -0.6, 0)), 0.16, mm, cl, 48); o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = V((0, 0, 1)).rotation_difference(V((-1, -0.75, 0.1)).normalized())
    AI_["mirror"] = o
    floor = flat("a_floor", (0.05, 0.05, 0.06), rough=0.5); bx("a_floor", -3, 3, -2.5, 2, -0.42, -0.4, floor, cl)
    area_light("a_key", V((-1, -2.5, 2)), V((0, 0, 0)), 2, 250, (0.9, 0.95, 1.0), cl); softbox("a_sb", V((2.5, -2.0, 1.0)), (0.1, 3, 1.5), 2.0, cl)
def air_state(t, k_air=0.0, k_glass=0.0, k_vac=0.0, bounce=0.0):
    for m_, v in zip(AI_["beam_m"], (k_air, k_glass, k_vac)): mat_val(m_, 3.0 * v)
    for o, v in zip(AI_["beams"], (k_air, k_glass, k_vac)): o.hide_render = v <= 0
    AI_["bounce"].hide_render = bounce <= 0; AI_["spot"].hide_render = k_glass <= 0; mat_val(AI_["hot"], 6 * k_glass)
    for i, (a, b_) in enumerate(AI_["mol"]):
        f = 0.5 + 0.5 * math.sin(t * 3 + i)
        for o in (a, b_): o.location += V((0, 0, 0))

# ================================================================ STATION tin: tin on a table (metres)
TIN = V((0, 0, 0)); TI = {}
def tin_mat(name="t_tin", rough=0.32):
    """Tin: a soft silvery-white metal; cast bars show a faint crystal spangle (Voronoi cells with their own roughness)."""
    m = flat(name, (0.82, 0.83, 0.85), rough=rough, metal=1.0); N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); vo = N.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 120; L.new(tc.outputs["Object"], vo.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = rough * 0.5; mr.inputs["To Max"].default_value = rough * 1.4; L.new(vo.outputs["Distance"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Roughness"])
    return m
def build_tin():
    cl = coll("tin"); g = random.Random(21); T_ = TIN
    desk = pbr("t_desk", "concrete_floor_worn_001", 0.6, tint=(0.35, 0.36, 0.38)); o = grid("t_desk", -0.8, 0.8, -0.6, 0.6, 0.05, lambda x, y: 0.0, desk); move_to(o, cl)
    tm = tin_mat()
    # a cast ingot: tapered bar with rounded edges and a raised mark
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        sx = 0.11 if v.co.z < 0 else 0.095; sy = 0.032 if v.co.z < 0 else 0.026
        v.co = V((v.co.x * 2 * sx, v.co.y * 2 * sy, (v.co.z + 0.5) * 0.028))
    me = bpy.data.meshes.new("t_ingot"); bm.to_mesh(me); bm.free(); ing = bpy.data.objects.new("t_ingot", me); cl.objects.link(ing); me.materials.append(tm)
    bv = ing.modifiers.new("bv", "BEVEL"); bv.width = 0.004; bv.segments = 4; ing.location = T_ + V((-0.18, 0.04, 0)); ing.rotation_euler = (0, 0, 0.25); TI["ingot"] = ing
    tx = text3d("Sn 99.9", ing.location + V((0, 0, 0.0285)), (0, 0, 0.25), 0.018, tm, cl, 0.0006, font=FONT); TI["mark"] = tx
    # an opened food can (steel, tin-coated inside: shiny), rolled rim, side ribs; plain paper label
    prof = [(0.0, 0.0), (0.036, 0.0), (0.0375, 0.003)]
    for k in range(24):
        z = 0.008 + k * 0.004; prof += [(0.0375, z), (0.0368, z + 0.002)]
    prof += [(0.0375, 0.104), (0.0385, 0.107), (0.0372, 0.109)]
    can = lathe("t_can", prof, tin_mat("t_canm", 0.12), cl, 64); can.modifiers.new("s", "SOLIDIFY").thickness = -0.0005
    can.location = T_ + V((0.12, 0.1, 0)); TI["can"] = can
    lab = flat("t_label", (0.75, 0.2, 0.12), rough=0.6)
    l_ = lathe("t_label", [(0.0379, 0.02), (0.0379, 0.09)], lab, cl, 64); l_.location = can.location
    lid = cyl("t_lid", V((0, 0, 0)), V((0, 0, 0.0006)), 0.036, tin_mat("t_lidm", 0.15), cl, 48); lid.location = can.location + V((0.03, -0.035, 0.112)); lid.rotation_euler = (math.radians(70), 0, math.radians(-30))
    # a solder spool and a small board with shiny solder joints
    spool = flat("t_spool", (0.1, 0.1, 0.12), rough=0.4)
    sp = lathe("t_spool", [(0.006, 0.0), (0.03, 0.0), (0.03, 0.003), (0.012, 0.003), (0.012, 0.037), (0.03, 0.037), (0.03, 0.04), (0.006, 0.04)], spool, cl, 48); sp.location = T_ + V((0.05, -0.13, 0))
    wire = tin_mat("t_wire", 0.25)
    for k in range(8): ring("t_coil", sp.location + V((0, 0, 0.0035 + k * 0.0042)), 0.012, 0.0245, 0.004, wire, cl, 64)
    curve_tube("t_wire", [sp.location + V((0.024, 0, 0.02)), sp.location + V((0.06, -0.02, 0.006)), sp.location + V((0.1, -0.03, 0.001))], 0.0006, wire, cl)
    pcb = flat("t_pcb", (0.05, 0.25, 0.12), rough=0.45); pb = box("t_pcb", T_ + V((-0.1, -0.15, 0.0008)), (0.1, 0.07, 0.0016), pcb, cl)
    blk = flat("t_chip", (0.03, 0.03, 0.035), rough=0.4)
    box("t_ic", pb.location + V((0, 0.005, 0.0025)), (0.03, 0.03, 0.003), blk, cl)
    sold = tin_mat("t_solder", 0.08)
    for k in range(10):
        for sgn in (-1, 1):
            x = -0.0135 + k * 0.003; c = pb.location + V((x, 0.005 + sgn * 0.0175, 0.0009))
            sphere("t_joint", c, 0.0011, sold, cl, 12, 6, scale=(0.9, 1.4, 0.55))
            box("t_leg", c + V((0, -sgn * 0.0015, 0.0012)), (0.0005, 0.003, 0.0006), steel_mat("t_leg"), cl)
    # the crucible on a hot plate: tin pellets melt into a liquid mirror
    por = flat("t_cruc", (0.88, 0.85, 0.78), rough=0.45)
    cr = lathe("t_cruc", [(0.0, 0.0), (0.028, 0.0), (0.034, 0.006), (0.04, 0.05), (0.042, 0.052)], por, cl, 48); cr.modifiers.new("s", "SOLIDIFY").thickness = 0.003
    CR = T_ + V((0.5, 0.3, 0.012)); cr.location = CR; TI["CR"] = CR
    hp = steel_mat("t_hp", (0.3, 0.3, 0.32), 0.35); box("t_hotplate", CR + V((0, 0, -0.008)), (0.16, 0.16, 0.012), hp, cl, 0.002)
    TI["coil_m"] = glow_mat("t_coil", (1.0, 0.25, 0.04), 0.0, 0.2)
    for k in range(4): ring("t_heat", CR + V((0, 0, -0.0015)), 0.018 + k * 0.012, 0.022 + k * 0.012, 0.0005, TI["coil_m"], cl, 64)
    TI["melt_m"] = melt_mat("t_meltm", 0.0); b = TI["melt_m"].node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.8, 0.81, 0.84, 1); b.inputs["Roughness"].default_value = 0.03
    TI["pool"] = cyl("t_pool", CR + V((0, 0, 0.001)), CR + V((0, 0, 0.0012)), 0.03, TI["melt_m"], cl, 64)
    TI["pellets"] = []
    for k in range(26):
        o = lump_mesh("t_pellet", 0.006, 70 + k, cl, tm); a = g.uniform(0, 6.28); r_ = g.uniform(0, 0.024)
        o.location = CR + V((r_ * math.cos(a), r_ * math.sin(a), 0.006 + g.uniform(0, 0.012))); o.rotation_euler = (g.uniform(0, 3), g.uniform(0, 3), g.uniform(0, 3)); TI["pellets"].append(o)
    softbox("t_sb", T_ + V((0, 0.6, 0.6)), (1.5, 0.05, 0.4), 4.0, cl); softbox("t_sb2", T_ + V((-0.6, -0.2, 0.5)), (0.05, 1.0, 0.4), 2.5, cl)
    area_light("t_key", T_ + V((-0.4, -0.5, 0.6)), T_, 0.5, 45, (1, 0.97, 0.92), cl); area_light("t_rim", T_ + V((0.5, 0.6, 0.35)), T_, 0.5, 30, (0.8, 0.88, 1.0), cl)
def tin_state(t, melt=0.0, heat=0.0):
    mat_val(TI["coil_m"], 4.0 * heat); mk = sm(melt)
    for i, o in enumerate(TI["pellets"]):
        f = clamp(mk * 1.4 - (i % 7) * 0.05); s_ = 1 - f; o.scale = (s_, s_, max(0.05, s_ * (1 - 0.5 * f))); o.hide_render = s_ < 0.05
        o.location.z = TI["CR"].z + 0.006 * s_ + 0.001
    TI["pool"].scale = (0.2 + 0.8 * mk, 0.2 + 0.8 * mk, 1 + 30 * mk); TI["pool"].hide_render = mk <= 0.01
    TI["pool"].location.z = TI["CR"].z + 0.001 + 0.003 * mk

# ================================================================ STATION atom: a tin atom (1 unit = 1 pm, drawn, not to scale)
ATM = V((0, 0, 0)); AT2 = {}
SHELLS = [2, 8, 18, 18, 4]
def build_atom():
    cl = coll("atom"); g = random.Random(50)
    pm = atom_mat("at_p", (0.95, 0.25, 0.2), 0.25); nm_ = atom_mat("at_n", (0.62, 0.64, 0.7), 0.25)
    pts = []
    while len(pts) < 119:
        p = V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))) * 3.0
        if p.length < 5.4 and all((p - q).length > 1.3 for q in pts): pts.append(p)
    for k, p in enumerate(pts): sphere("at_nuc", p, 0.82, pm if k < 50 else nm_, cl, 16, 8)
    AT2["e_m"] = emit("at_e", (0.35, 0.75, 1.0), 8.0); AT2["ring_m"] = val_emit("at_ring", (0.3, 0.6, 1.0), 0.25, clear=True)
    AT2["rings"] = []; AT2["e"] = []; AT2["tilt"] = []
    for s, n in enumerate(SHELLS):
        R = 9 + s * 6.5; tilt = Euler((g.uniform(-0.5, 0.5), g.uniform(-0.5, 0.5), g.uniform(0, 3)))
        rg = ring("at_ring", V((0, 0, 0)), R - 0.08, R + 0.08, 0.16, AT2["ring_m"], cl, 128); rg.rotation_euler = tilt; AT2["rings"].append(rg); AT2["tilt"].append((R, tilt.to_matrix()))
        for k in range(n): AT2["e"].append([s, k, n, sphere("at_e", V((0, 0, 0)), 0.75, AT2["e_m"], cl, 12, 6)])
    AT2["heat_m"] = glow_mat("at_heat", (1.0, 0.45, 0.1), 0.0); AT2["heat"] = sphere("at_heatball", V((0, 0, 0)), 60, beam_mat("at_heatm", (1.0, 0.4, 0.08), 0.0, 0.15), cl, 32, 16)
    AT2["flash_m"] = val_emit("at_flash", (0.75, 0.45, 1.0), 0.0, clear=True)
    AT2["flash"] = [wave_obj("at_fl", 40, 3.2, 1.2, 0.25, AT2["flash_m"], cl) for _ in range(6)]
    area_light("at_key", V((-30, -60, 50)), V((0, 0, 0)), 30, 4e4, (1, 0.97, 0.94), cl); area_light("at_rim", V((40, 50, 20)), V((0, 0, 0)), 30, 2e4, (0.7, 0.8, 1.0), cl)
def atom_state(t, heat=0.0, ion=0.0, flash=0.0):
    """ion: 0..1 the ~10 outer electrons fly away (the 4 of shell 5 and 6 of shell 4); flash: electrons jump up and back, each
    return sends out a purple wave packet."""
    AT2["heat"].hide_render = True
    out = 0
    for i, (s, k, n, o) in enumerate(AT2["e"]):
        R, M = AT2["tilt"][s]; a = 2 * math.pi * k / n + t * (1.6 - 0.22 * s) * (1 + 2 * heat)
        gone = (s == 4) or (s == 3 and k < 6)
        jump = 0.0
        if flash > 0 and s == 3 and k >= 6 and (k % 3 == 0):
            ph = (t * 1.3 + k * 0.37) % 1.0; jump = 5.0 * math.sin(math.pi * clamp(ph / 0.5)) if ph < 0.5 else 0.0
        p = M @ V((math.cos(a) * (R + jump), math.sin(a) * (R + jump), 0))
        if gone and ion > 0:
            u = sm(clamp(ion * 1.6 - (i % 10) * 0.06)); p = p * (1 + 6 * u)
        o.location = p; o.hide_render = gone and ion >= 1
    for s, rg in enumerate(AT2["rings"]): rg.hide_render = (s == 4 and ion > 0.6)
    mat_val(AT2["flash_m"], 0.0)
    for j, w in enumerate(AT2["flash"]):
        ph = (t * 1.3 + j * 0.53) % 1.0; on = flash > 0 and ph > 0.5
        w.hide_render = not on
        if on:
            ang = j * 1.047 + 0.3; d = V((math.cos(ang), math.sin(ang), 0.2 * math.sin(j))).normalized(); w.location = d * (24 + 120 * (ph - 0.5))
            w.rotation_mode = "QUATERNION"; w.rotation_quaternion = V((1, 0, 0)).rotation_difference(d)
    mat_val(AT2["flash_m"], 6.0 * flash)

# ================================================================ STATION laser: the CO2 drive laser (metres, sub-fab)
LAS = V((0, 0, 0)); LA = {}
def build_laser():
    cl = coll("laser"); g = random.Random(33)
    fl = flat("l_floor", (0.55, 0.56, 0.58), rough=0.35); N = fl.node_tree.nodes; Ln = fl.node_tree.links
    br = N.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 1 / 0.6; br.inputs["Mortar Size"].default_value = 0.01; br.offset = 0.0
    br.inputs["Color1"].default_value = (0.55, 0.56, 0.58, 1); br.inputs["Color2"].default_value = (0.52, 0.53, 0.55, 1); br.inputs["Mortar"].default_value = (0.25, 0.25, 0.27, 1)
    tc = N.new("ShaderNodeTexCoord"); Ln.new(tc.outputs["Object"], br.inputs["Vector"]); Ln.new(br.outputs["Color"], N["Principled BSDF"].inputs["Base Color"])
    o = grid("l_floor", -14, 14, -8, 8, 2.0, lambda x, y: 0.0, fl); move_to(o, cl)
    wall = flat("l_wall", (0.8, 0.8, 0.79), rough=0.5); bx("l_wall", -14, 14, 7.9, 8.1, 0, 5, wall, cl)
    skin = panel_mat("l_skin", (0.86, 0.87, 0.88), 0.32, seams=0.8); LA["skin"] = skin
    LA["beam_m"] = plasma_mat("l_beam", (1.0, 0.04, 0.02)); LA["glow_m"] = glow_mat("l_glow", (0.85, 0.35, 1.0), 0.0, 0.25, 6.0)
    glass_m = glass("l_tube", (0.95, 0.97, 1.0), 0.05, 1.47)
    LA["units"] = []
    xs_ = [-8.5, -4.5, -0.5, 3.5, 7.5]
    box("l_seed", V((-11.5, 0, 0.9)), (1.4, 1.0, 0.9), skin, cl, 0.05)
    for k, x in enumerate(xs_):
        c = V((x, 0, 1.05)); L_ = 3.4
        # cabinet cut open on the camera's side (-y): back, top, bottom and ends; the gas tubes show inside
        for (cc, ss) in ((c + V((0, 0.55, 0)), (L_, 0.06, 1.5)), (c + V((0, 0, 0.75)), (L_, 1.16, 0.06)), (c + V((0, 0, -0.75)), (L_, 1.16, 0.06)),
                         (c + V((-L_ / 2, 0, 0)), (0.06, 1.16, 1.5)), (c + V((L_ / 2, 0, 0)), (0.06, 1.16, 1.5))):
            box("l_cab", cc, ss, skin, cl, 0.02)
        box("l_frame", c + V((0, -0.58, 0.72)), (L_, 0.04, 0.08), skin, cl); box("l_frame", c + V((0, -0.58, -0.72)), (L_, 0.04, 0.08), skin, cl)
        for j, (dy, dz) in enumerate(((-0.18, 0.25), (0.18, 0.25), (-0.18, -0.25), (0.18, -0.25))):
            a_ = c + V((-L_ / 2 + 0.25, dy, dz)); b_ = c + V((L_ / 2 - 0.25, dy, dz))
            cyl("l_tube", a_, b_, 0.11, glass_m, cl, 32); cyl("l_disch", a_, b_, 0.075, LA["glow_m"], cl, 24)
            for e in (a_, b_): cyl("l_flange", e - V((0.04, 0, 0)), e + V((0.04, 0, 0)), 0.14, steel_mat("l_fl"), cl, 32)
        # fans/heat exchanger grille on the back, a status screen
        box("l_vent", c + V((0, 0.5, -0.45)), (L_ * 0.7, 0.04, 0.4), panel_mat("l_vent", (0.3, 0.31, 0.33), 0.5, seams=0.05), cl)
        LA["units"].append(c)
    # the beam path through the units (a folded path drawn straight here), growing thicker each stage
    LA["beam"] = []
    pts = [V((-10.8, 0, 1.05))] + [c + V((d, 0, 0)) for c in LA["units"] for d in (-1.7, 1.7)] + [V((11, 0, 1.05))]
    for k in range(len(pts) - 1):
        stage = max(0, (k + 1) // 2); r = 0.008 * (1.6 ** stage)
        LA["beam"].append((cyl("l_beam", pts[k], pts[k + 1], r, LA["beam_m"], cl, 16), stage))
    pipe = steel_mat("l_pipe", (0.6, 0.6, 0.62), 0.25)
    for k in range(len(LA["units"]) - 1):
        a_ = LA["units"][k] + V((1.72, 0, 0)); b_ = LA["units"][k + 1] + V((-1.72, 0, 0)); h = lathe("l_pipe", [(0.07, 0), (0.07, (b_ - a_).length)], pipe, cl, 24, (math.radians(0), math.radians(180)))
        h.location = a_; h.rotation_mode = "QUATERNION"; h.rotation_quaternion = V((0, 0, 1)).rotation_difference(b_ - a_)
    # CO2 molecules (close-up, 1 unit here = 1 m but drawn tiny far off to the side: a separate corner at x = 40)
    C = V((40, 0, 1)); LA["C"] = C; cm = atom_mat("l_c", (0.08, 0.08, 0.09), 0.2); om = atom_mat("l_o", (0.9, 0.12, 0.1), 0.2); nn = atom_mat("l_n", (0.25, 0.45, 1.0), 0.2)
    bond = flat("l_bond", (0.8, 0.8, 0.82), rough=0.3)
    LA["mols"] = []
    for k in range(36):
        p = C + V((g.uniform(-1.2, 1.2), g.uniform(-0.6, 0.9), g.uniform(-0.7, 0.7))); d = V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        if k % 3:
            parts = [sphere("l_C", p, 0.06, cm, cl, 16, 8), sphere("l_O", p + d * 0.12, 0.055, om, cl, 16, 8), sphere("l_O", p - d * 0.12, 0.055, om, cl, 16, 8)]
            LA["mols"].append(("co2", p, d, parts, g.random()))
        else:
            parts = [sphere("l_N", p + d * 0.05, 0.05, nn, cl, 16, 8), sphere("l_N", p - d * 0.05, 0.05, nn, cl, 16, 8)]; LA["mols"].append(("n2", p, d, parts, g.random()))
    LA["glow2"] = sphere("l_glow2", C, 2.5, beam_mat("l_glow2m", (0.85, 0.35, 1.0), 0.0, 0.1), cl, 32, 16)
    for x in (-9, -3, 3, 9): area_light("l_ceil", V((x, -1, 4.8)), V((x, 0, 0)), 3, 500, (1, 0.97, 0.92), cl)
    area_light("l_mkey", C + V((-2, -3, 2)), C, 2, 200, (1, 0.97, 0.94), cl); softbox("l_sb", V((0, -7, 3)), (20, 0.1, 2), 1.0, cl)
def laser_state(t, stage=0.0, glow=0.0, mol=0.0):
    mat_val(LA["glow_m"], 3.0 * glow); mat_val(LA["beam_m"], 0.0)
    for o, s_ in LA["beam"]:
        on = stage > s_ - 0.001 and stage > 0; o.hide_render = not on
    mat_val(LA["beam_m"], 3.0 if stage > 0 else 0.0)
    for kind, p, d, parts, ph in LA["mols"]:
        drift = V((math.sin(t * 0.7 + ph * 9) * 0.05, math.cos(t * 0.5 + ph * 7) * 0.05, math.sin(t * 0.6 + ph * 5) * 0.05))
        if kind == "co2":
            st = 0.12 + 0.025 * math.sin(t * 14 + ph * 20) * mol
            parts[0].location = p + drift; parts[1].location = p + drift + d * st; parts[2].location = p + drift - d * st
        else:
            parts[0].location = p + drift + d * 0.05; parts[1].location = p + drift - d * 0.05
    LA["glow2"].hide_render = mol <= 0; mat_val(LA["glow2"].active_material, 0.15 * mol)

# ================================================================ STATION vessel: inside the EUV light source (metres, cut open)
VES = V((0, 0, 0)); VE = {}
def build_vessel():
    cl = coll("vessel"); g = random.Random(44)
    vs_m = steel_mat("v_vs", (0.5, 0.5, 0.53), 0.3)
    PF = V((0, 0, 0)); IFp = V((1.9, 0, 0)); VE["PF"] = PF; VE["IF"] = IFp
    # the vessel: a cone from behind the collector to the intermediate focus, cut open on -y
    v = lathe("v_cone", [(0.55, -0.55), (0.62, -0.25), (0.5, 0.6), (0.18, 1.6), (0.07, 1.9)], vs_m, cl, 64, (math.radians(-90), math.radians(90)))
    v.modifiers.new("s", "SOLIDIFY").thickness = 0.015; v.rotation_euler = (0, math.radians(90), 0); v.location = V((0, 0, 0)); v.rotation_mode = "XYZ"
    # rotate so the cut faces -y: lathe cut is around z; after rotating about y the cut half faces +x/-x; spin it about x
    v.rotation_euler = (math.radians(90), math.radians(90), 0)
    # the collector: an ellipsoidal multilayer mirror ~65 cm wide with a hole (the laser comes in through it); cooling pipes behind
    mm = mirror_mat("v_coll"); b = mm.node_tree.nodes["Principled BSDF"]
    if "Thin Film Thickness" in b.inputs: b.inputs["Thin Film Thickness"].default_value = 520; b.inputs["Thin Film IOR"].default_value = 1.8
    VE["coll"] = dish("v_coll", PF + V((-0.42, 0, 0)), (1, 0, 0), 0.325, 0.2, mm, cl, hole=0.04, seg=96)
    cu = flat("v_cu", (0.85, 0.45, 0.25), rough=0.3, metal=1.0)
    for k in range(5):
        r_ = 0.08 + k * 0.055; tor = ring("v_cool", V((0, 0, 0)), r_, r_ + 0.012, 0.012, cu, cl, 64); tor.location = PF + V((-0.46 - (r_ / 0.325) ** 2 * 0.2 - 0.02, 0, 0)); tor.rotation_euler = (0, math.radians(90), 0)
    # droplet generator (top), catcher (bottom), the drops between
    VE["gen"] = cyl("v_gen", PF + V((0, 0, 0.62)), PF + V((0, 0, 0.36)), 0.05, steel_mat("v_gen", (0.62, 0.62, 0.65), 0.25), cl, 24, r1=0.012)
    cyl("v_catch", PF + V((0, 0, -0.42)), PF + V((0, 0, -0.7)), 0.07, vs_m, cl, 24)
    tin = flat("v_tin", (0.8, 0.81, 0.84), rough=0.08, metal=1.0); dsrc = sphere("v_drop_src", (0, 0, 0), 1.0, tin, cl, 12, 6); VE["drops"] = Inst("v_drops", dsrc, 60, cl)
    VE["laser_m"] = plasma_mat("v_laser", (1.0, 0.04, 0.02)); VE["laser"] = cyl("v_laser", PF + V((-1.4, 0, 0)), PF, 0.012, VE["laser_m"], cl, 16, r1=0.004)
    VE["plasma_m"] = glow_mat("v_plasma", (0.8, 0.6, 1.0), 0.0); VE["plasma"] = sphere("v_plasma", PF, 0.012, VE["plasma_m"], cl, 24, 12)
    VE["pl_light"] = point_light("v_pl", PF, 0, (0.8, 0.6, 1.0), cl, 0.01)
    VE["cone_m"] = beam_mat("v_cone", (0.6, 0.3, 1.0), 0.0, 0.35)
    VE["cone1"] = cyl("v_cone1", PF + V((-0.36, 0, 0)), PF, 0.3, VE["cone_m"], cl, 48, r1=0.02)
    VE["cone2"] = cyl("v_cone2", PF + V((-0.36, 0, 0)), IFp, 0.3, VE["cone_m"], cl, 48, r1=0.008)
    # hydrogen flow (faint streaks) and tin debris specks carried to the exhaust
    VE["h2_m"] = beam_mat("v_h2", (0.5, 0.85, 1.0), 0.0, 0.5); hs = unit_cyl("v_h2_src", VE["h2_m"], cl, 6); VE["h2"] = Inst("v_h2", hs, 140, cl)
    VE["h2_ph"] = [(g.uniform(0.05, 0.45), g.uniform(0, 6.28), g.random()) for _ in range(140)]
    dbr = sphere("v_dbr_src", (0, 0, 0), 1.0, tin, cl, 8, 4); VE["dbr"] = Inst("v_dbr", dbr, 120, cl); VE["dbr_ph"] = [(V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(), g.random()) for _ in range(120)]
    # dark room behind; softboxes for the mirror to reflect
    softbox("v_sb", V((0.5, -2.0, 1.0)), (3, 0.05, 1.2), 3.0, cl); softbox("v_sb2", V((-1.5, 0.5, 1.6)), (0.05, 2, 0.8), 2.0, cl)
    area_light("v_key", V((0.5, -2.5, 1.5)), V((0.3, 0, 0)), 2, 160, (0.9, 0.95, 1.0), cl); area_light("v_rim", V((-1, 2, 1)), V((0, 0, 0)), 2, 80, (0.7, 0.8, 1.0), cl)
def vessel_state(t, drops=1.0, laser=0.0, plasma=0.0, cone=0.0, h2=0.0, dbr=0.0, rate=1.0):
    PF = VE["PF"]; P = []
    if drops > 0:
        for k in range(60):
            z = 0.36 - ((t * 2.2 * rate + k / 60) % 1.0) * 0.78
            if -0.42 < z < 0.36 and not (plasma > 0 and abs(z) < 0.012): P.append(PF + V((0, 0, z)))
    VE["drops"].set(P, None, [(0.0035,) * 3] * len(P))
    VE["laser"].hide_render = laser <= 0; mat_val(VE["laser_m"], 3.0 * laser)
    VE["plasma"].hide_render = plasma <= 0; f = 0.6 + 0.4 * abs(math.sin(t * 47)); mat_val(VE["plasma_m"], 80 * plasma * f); VE["plasma"].scale = (1 + plasma,) * 3
    VE["pl_light"].data.energy = 60 * plasma * f
    for o in (VE["cone1"], VE["cone2"]): o.hide_render = cone <= 0
    mat_val(VE["cone_m"], 0.6 * cone)
    P, R_, S = [], [], []
    if h2 > 0:
        for (r_, a, ph) in VE["h2_ph"]:
            u = (t * 0.35 + ph) % 1.0; x = -0.35 + u * 2.1; rr = r_ * (1 - 0.6 * clamp((x - 0.3) / 1.6)); y = rr * math.cos(a); z = rr * math.sin(a)
            a_ = V((x, y, z)); b_ = a_ + V((0.12, 0, 0)); r, sc = bond_xf(a_, b_, 0.003); P.append((a_ + b_) / 2); R_.append(r); S.append(sc)
    VE["h2"].set(P, R_, S); mat_val(VE["h2_m"], 1.2 * h2)
    P = []
    if dbr > 0:
        for (d, ph) in VE["dbr_ph"]:
            u = (t * 0.5 + ph) % 1.0; p = PF + d * (0.02 + 0.25 * u) + V((u * u * 0.9, 0, 0)); P.append(p)
    VE["dbr"].set(P, None, [(0.0025,) * 3] * len(P))

# ================================================================ STATION hit: one tin droplet hit by the laser, real-looking (1 unit = 1 micrometre)
HT = {}
def vol_glow(name, rgb, power=3.0):
    """A soft glowing cloud: volume emission strongest at the centre, fading to nothing at the sphere's edge."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N["Principled BSDF"])
    tc = N.new("ShaderNodeTexCoord"); gr = N.new("ShaderNodeTexGradient"); gr.gradient_type = "SPHERICAL"; L.new(tc.outputs["Object"], gr.inputs["Vector"])
    pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = power; L.new(gr.outputs["Fac"], pw.inputs[0])
    val = N.new("ShaderNodeValue"); val.outputs[0].default_value = 0.0; m["val"] = val.name
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(pw.outputs[0], mu.inputs[0]); L.new(val.outputs[0], mu.inputs[1])
    ve = N.new("ShaderNodeEmission"); ve.inputs["Color"].default_value = (*rgb, 1); L.new(mu.outputs[0], ve.inputs["Strength"])
    L.new(ve.outputs[0], N["Material Output"].inputs["Volume"]); return m
def rim_glow(name, rgb):
    """A thin expanding shell: glows only at its edge (where we look along its surface), clear in the middle."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N["Principled BSDF"])
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.15
    pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 3.0; L.new(lw.outputs["Facing"], pw.inputs[0])
    val = N.new("ShaderNodeValue"); val.outputs[0].default_value = 0.0; m["val"] = val.name
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(pw.outputs[0], mu.inputs[0]); L.new(val.outputs[0], mu.inputs[1])
    e = N.new("ShaderNodeEmission"); e.inputs["Color"].default_value = (*rgb, 1); L.new(mu.outputs[0], e.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); L.new(e.outputs[0], ad.inputs[0]); L.new(tr.outputs[0], ad.inputs[1])
    L.new(ad.outputs[0], N["Material Output"].inputs["Surface"]); return m
def build_hit():
    cl = coll("hit"); g = random.Random(71)
    tin = flat("h_tin", (0.86, 0.87, 0.9), rough=0.04, metal=1.0)
    HT["drop"] = sphere("h_drop", V((0, 0, 0)), 15.0, tin, cl, 64, 32)
    # the droplet generator's nozzle far above (only its tip shows at the top of wide frames), and the next drop on its way
    st = steel_mat("h_noz", (0.55, 0.55, 0.58), 0.22)
    cyl("h_noz", V((0, 0, 900)), V((0, 0, 620)), 60.0, st, cl, 48, r1=8.0)
    HT["next"] = sphere("h_next", V((0, 0, 560)), 15.0, tin, cl, 48, 24)
    # laser pulses come in from -x (infrared: really invisible, drawn faint red)
    HT["pre_m"] = beam_mat("h_pre", (1.0, 0.12, 0.05), 0.0, 0.12); HT["pre"] = cyl("h_pre", V((-3000, 0, 0)), V((-14, 0, 0)), 9.0, HT["pre_m"], cl, 32)
    HT["main_m"] = beam_mat("h_main", (1.0, 0.1, 0.04), 0.0, 0.12); HT["main"] = cyl("h_main", V((-3000, 0, 0)), V((-10, 0, 0)), 16.0, HT["main_m"], cl, 32, r1=9.0)
    # the plasma: a tiny white-hot core inside a soft lilac glow, an expanding shell, and hot tin specks thrown off
    HT["core_m"] = glow_mat("h_core", (0.92, 0.88, 1.0), 0.0); HT["core"] = sphere("h_core", V((0, 0, 0)), 1.0, HT["core_m"], cl, 32, 16)
    HT["halo_m"] = vol_glow("h_halo", (0.62, 0.45, 1.0), 4.0); HT["halo"] = sphere("h_halo", V((0, 0, 0)), 1.0, HT["halo_m"], cl, 48, 24)
    HT["shell_m"] = rim_glow("h_shell", (0.75, 0.62, 1.0)); HT["shell"] = sphere("h_shell", V((0, 0, 0)), 1.0, HT["shell_m"], cl, 64, 32)
    HT["sp_m"] = glow_mat("h_spk", (1.0, 0.55, 0.22), 0.0); sp = sphere("h_spk_src", (0, 0, 0), 1.0, HT["sp_m"], cl, 8, 4); HT["spk"] = Inst("h_spk", sp, 360, cl)
    ph = []
    for _ in range(360):
        d = V((g.gauss(0.6, 0.6), g.gauss(0, 1), g.gauss(0, 1))).normalized()   # thrown mostly away from the laser (+x)
        ph.append((d, g.uniform(150, 650), g.uniform(0.6, 2.4)))
    HT["spk_ph"] = ph
    HT["light"] = point_light("h_light", V((0, 0, 0)), 0, (0.85, 0.8, 1.0), cl, 2.0)
    # dim surroundings: a far chamber wall picks up the flash
    sun_light("h_key", (0.3, 0.8, -0.5), 2.5, (0.9, 0.94, 1.0), cl, 8); sun_light("h_rim", (-0.7, -0.5, -0.3), 4.0, (0.6, 0.72, 1.0), cl, 6)
    hm = flat("h_hair", (0.32, 0.2, 0.12), rough=0.45); HT["hair"] = cyl("h_hair", V((170, 60, -1500)), V((150, 60, 1500)), 35.0, hm, cl, 48); HT["hair"].hide_render = True
    wall = flat("h_wall", (0.012, 0.013, 0.016), rough=0.6, metal=0.0); bx("h_wall", -30000, 30000, 2500, 2550, -30000, 30000, wall, cl)
def hit_state(t, dz=0.0, pre=0.0, flatk=0.0, main=0.0, plasma=0.0, age=-1.0, nxt=0.0):
    d = HT["drop"]; d.hide_render = plasma > 0.6 and age > 0.05
    w = 1 + 2.2 * flatk; th = 1 - 0.75 * flatk; d.scale = (th, w, w); d.location = V((5 * flatk, 0, dz))
    HT["next"].location = V((0, 0, 560 - 520 * nxt)); HT["next"].hide_render = nxt <= 0
    HT["pre"].hide_render = pre <= 0; mat_val(HT["pre_m"], 1.0 * pre)
    HT["main"].hide_render = main <= 0; mat_val(HT["main_m"], 1.1 * main)
    on = plasma > 0
    for k in ("core", "halo", "shell"): HT[k].hide_render = not on
    fl = 0.85 + 0.15 * abs(math.sin(t * 53))
    if on:
        HT["core"].scale = (5 + 9 * plasma,) * 3; mat_val(HT["core_m"], 60 * plasma * fl)
        HT["halo"].scale = (70 + 130 * plasma,) * 3; mat_val(HT["halo_m"], 0.022 * plasma * fl)
        r = 40 + 700 * clamp(age / 1.2) if age >= 0 else 40; HT["shell"].scale = (r,) * 3; mat_val(HT["shell_m"], 1.6 * plasma * (1 - clamp(age / 1.2)))
    HT["light"].data.energy = 2e6 * plasma * fl
    P, S = [], []
    if age >= 0:
        for (dv, sp, life) in HT["spk_ph"]:
            if age > life: continue
            u = age / life; P.append(dv * sp * (1 - math.exp(-3 * age)) + V((0, 0, -40 * age * age))); S.append((1.5 * (1 - u) + 0.3,) * 3)
    HT["spk"].set(P, None, S); mat_val(HT["sp_m"], 30 * clamp(1.4 - age) if age >= 0 else 0)

# ================================================================ STATION ml: a multilayer mirror, cut (1 unit = 1 nm)
MLS = V((0, 0, 0)); ML = {}
def build_ml():
    cl = coll("ml"); W = 160.0; D = 60.0
    mo = flat("ml_mo", (0.42, 0.44, 0.5), rough=0.25, metal=0.9); si = flat("ml_si", (0.62, 0.6, 0.55), rough=0.3, metal=0.3)
    ru = flat("ml_ru", (0.75, 0.75, 0.78), rough=0.2, metal=1.0); sub = glass("ml_sub", (0.85, 0.9, 0.95), 0.15, 1.46)
    z = 0.0; ML["layers"] = []
    bx("ml_sub", -W / 2, W / 2, 0, D, -40, 0, sub, cl)
    for k in range(40):
        ML["layers"].append(bx("ml_mo", -W / 2, W / 2, 0, D, z, z + 2.8, mo, cl)); z += 2.8
        ML["layers"].append(bx("ml_si", -W / 2, W / 2, 0, D, z, z + 4.1, si, cl)); z += 4.1
    bx("ml_ru", -W / 2, W / 2, 0, D, z, z + 2.5, ru, cl); z += 2.5; ML["top"] = z
    ML["heat_m"] = glow_mat("ml_heat", (1.0, 0.35, 0.05), 0.0)
    ML["heat"] = bx("ml_heatv", -W / 2, W / 2, -0.4, 0.0, ML["top"] - 90, ML["top"], ML["heat_m"], cl)
    # the waves: incoming (purple), the small reflections from each layer, the strong reflected beam; drawn on the cut face
    ML["in_m"] = val_emit("ml_in", (0.7, 0.35, 1.0), 0.0); ML["out_m"] = val_emit("ml_out", (0.8, 0.5, 1.0), 0.0); ML["r_m"] = val_emit("ml_r", (0.75, 0.45, 1.0), 0.0)
    ang = math.radians(20); ML["ang"] = ang; lam = 13.5
    o = wave_obj("ml_in", 260, lam, 3.0, 0.5, ML["in_m"], cl); ML["in"] = o
    o2 = wave_obj("ml_out", 260, lam, 3.0, 0.9, ML["out_m"], cl); ML["out"] = o2
    ML["r"] = [wave_obj("ml_r", 160, lam, 1.2, 0.22, ML["r_m"], cl) for _ in range(12)]
    ML["ir_m"] = val_emit("ml_ir", (1.0, 0.06, 0.03), 0.0); ML["ir"] = wave_obj("ml_irw", 260, 60.0, 6.0, 0.6, ML["ir_m"], cl)
    softbox("ml_sb", V((0, -300, 400)), (600, 10, 200), 3.0, cl)
    sun_light("ml_key", (0.4, 0.8, -0.6), 3.0, (1.0, 0.97, 0.92), cl, 10); area_light("ml_fill", V((-150, -400, 250)), V((0, 0, 200)), 300, 2e5, (0.9, 0.95, 1.0), cl)
def place_wave(o, start, d, phase=0.0):
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = V((1, 0, 0)).rotation_difference(d) @ Euler((math.radians(90), 0, 0)).to_quaternion()
    o.location = start
def ml_state(t, inc=0.0, refl=0.0, depth=0.0, heat=0.0, ir=0.0):
    """inc: incoming wave shown; refl 0..1: how many layer reflections (top first) are drawn and how strong the outgoing beam is."""
    top = ML["top"]; ang = ML["ang"]; din = V((math.sin(ang), 0, -math.cos(ang))); dout = V((math.sin(ang), 0, math.cos(ang)))
    hit = V((0, -0.6, top)); shift = ((t * 9.0) % 13.5)
    place_wave(ML["in"], hit - din * (260 - shift * 0), din); ML["in"].location = hit - din * 260 + din * (shift - 13.5); ML["in"].hide_render = inc <= 0
    mat_val(ML["in_m"], 4.0 * inc)
    nshow = int(12 * clamp(refl))
    for k, w in enumerate(ML["r"]):
        zk = top - 2.5 - k * 6.9 * 3.3; p = V((math.tan(ang) * (top - zk), -0.6, zk))
        place_wave(w, p + V((0, -0.3 * k, 0)), dout); w.hide_render = k >= nshow
    mat_val(ML["r_m"], 2.5 * (1 if refl > 0 else 0))
    place_wave(ML["out"], hit + dout * (shift - 13.5), dout); ML["out"].hide_render = refl <= 0.05
    s_ = 0.3 + 0.9 * sm(refl); ML["out"].scale = (1, s_, s_); mat_val(ML["out_m"], 5.0 * sm(refl))
    mat_val(ML["heat_m"], 1.2 * heat); ML["heat"].hide_render = heat <= 0
    place_wave(ML["ir"], hit - din * 200, din); ML["ir"].hide_render = ir <= 0; mat_val(ML["ir_m"], 3.0 * ir)

# ================================================================ STATION zm: one big EUV mirror on its mount (metres)
ZMS = V((0, 0, 0)); ZM = {}
def build_zm():
    cl = coll("zm")
    mm = mirror_mat("z_mir"); b = mm.node_tree.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.0
    if "Thin Film Thickness" in b.inputs: b.inputs["Thin Film Thickness"].default_value = 480; b.inputs["Thin Film IOR"].default_value = 1.7
    prof = [(0.0, 0.0)] + [(r, 0.08 * (r / 0.3) ** 2) for r in [0.03 * k for k in range(1, 11)]] + [(0.3, -0.06), (0.0, -0.06)]
    body = lathe("z_body", [(0.0, -0.065), (0.305, -0.065), (0.305, 0.075), (0.3, 0.08)], flat("z_ule", (0.65, 0.66, 0.68), rough=0.35), cl, 128)
    face = lathe("z_face", [(r, 0.08 * (r / 0.3) ** 2 + 0.001) for r in [0.0] + [0.03 * k for k in range(1, 11)]], mm, cl, 128)
    ZM["root"] = bpy.data.objects.new("z_root", None); cl.objects.link(ZM["root"])
    for o in (body, face): o.parent = ZM["root"]
    steel = steel_mat("z_steel", (0.55, 0.55, 0.57), 0.3); dark = flat("z_dark", (0.08, 0.08, 0.09), rough=0.4)
    ring("z_ring", V((0, 0, -0.1)), 0.31, 0.37, 0.12, steel, cl, 128).parent = ZM["root"]
    for k in range(3):
        a = k * 2.094; c = V((math.cos(a) * 0.34, math.sin(a) * 0.34, -0.18))
        cyl("z_leg", c, c + V((0, 0, -0.35)), 0.025, steel, cl, 16).parent = ZM["root"]
        box("z_act", c + V((0, 0, -0.22)), (0.07, 0.07, 0.1), dark, cl, 0.005).parent = ZM["root"]
    bx("z_floor", -3, 3, -3, 3, -0.6, -0.58, flat("z_floor", (0.04, 0.04, 0.05), rough=0.5), cl)
    for k, (c, s_, st) in enumerate(((V((0, 0, 2.0)), (3, 3, 0.02), 0.6), (V((0, 0.4, 1.95)), (3, 0.15, 0.02), 6.0), (V((0, -0.5, 1.95)), (3, 0.1, 0.02), 6.0), (V((-1.2, 0, 1.4)), (0.1, 3, 0.8), 3.0))):
        softbox(f"z_sb{k}", c, s_, st, cl)
    area_light("z_key", V((-1, -1.5, 1.5)), V((0, 0, 0)), 1.5, 120, (1, 0.97, 0.94), cl); area_light("z_rim", V((1.5, 1.5, 0.6)), V((0, 0, 0)), 1.5, 80, (0.75, 0.85, 1.0), cl)
def zm_state(t): ZM["root"].rotation_euler = (math.radians(-12), 0, t * 0.15)

# ================================================================ STATION mask: the mask surface, cut (1 unit = 1 nm)
MSK = V((0, 0, 0)); MK_ = {}
def build_mask():
    cl = coll("mask"); W = 640.0; D = 200.0
    mo = flat("mk_mo", (0.42, 0.44, 0.5), rough=0.25, metal=0.9); si = flat("mk_si", (0.62, 0.6, 0.55), rough=0.3, metal=0.3)
    z = 0.0; bx("mk_sub", -W / 2, W / 2, 0, D, -80, 0, glass("mk_sub", (0.85, 0.9, 0.95), 0.15, 1.46), cl)
    for k in range(40):
        bx("mk_mo", -W / 2, W / 2, 0, D, z, z + 2.8, mo, cl); z += 2.8; bx("mk_si", -W / 2, W / 2, 0, D, z, z + 4.1, si, cl); z += 4.1
    bx("mk_ru", -W / 2, W / 2, 0, D, z, z + 2.5, flat("mk_ru", (0.75, 0.75, 0.78), rough=0.2, metal=1.0), cl); z += 2.5; MK_["top"] = z
    ab = flat("mk_abs", (0.05, 0.05, 0.06), rough=0.45, metal=0.3); MK_["abs"] = []
    MK_["lines"] = [-240.0, -80.0, 80.0, 240.0]   # absorber lines: 80 nm wide (4 x 20 nm), 60 nm tall
    for x in MK_["lines"]: MK_["abs"].append(bx("mk_abs", x - 40, x + 40, 0, D, z, z + 60, ab, cl))
    MK_["beam_m"] = beam_mat("mk_beam", (0.65, 0.35, 1.0), 0.0, 0.5); MK_["dark_m"] = beam_mat("mk_dark", (0.65, 0.35, 1.0), 0.0, 0.5)
    MK_["in"] = []; MK_["out"] = []
    ang = math.radians(6)
    for k, x in enumerate([-320 + 40 * j for j in range(17)]):
        top = z; a_ = V((x - 600 * math.tan(ang), 6 + k * 0.01, top + 600)); b_ = V((x, 6, top))
        MK_["in"].append(cyl("mk_in", a_, b_, 7, MK_["beam_m"], cl, 12))
        blocked = any(abs(x - c) < 40 for c in MK_["lines"])
        o = cyl("mk_out", b_, b_ + V((600 * math.tan(ang), 0, 600)), 7, MK_["beam_m"], cl, 12); o["blocked"] = blocked; MK_["out"].append(o)
    softbox("mk_sb", V((0, -800, 600)), (1600, 10, 400), 3.0, cl)
    sun_light("mk_key", (0.4, 0.8, -0.6), 3.0, (1.0, 0.97, 0.92), cl, 10); area_light("mk_fill", V((-300, -800, 500)), V((0, 0, 200)), 600, 6e5, (0.9, 0.95, 1.0), cl)
def mask_state(t, inc=0.0, out=0.0):
    for o in MK_["in"]: o.hide_render = inc <= 0
    for o in MK_["out"]: o.hide_render = out <= 0 or o["blocked"]
    mat_val(MK_["beam_m"], 2.5 * max(inc, out))

# ================================================================ STATION coat: the spin coater and the hot plate (metres)
COAT = V((0, 0, 0)); CO = {}
def build_coat():
    cl = coll("coat"); g = random.Random(61)
    pp = flat("c_pp", (0.9, 0.9, 0.88), rough=0.35)
    bowl = lathe("c_bowl", [(0.0, -0.02), (0.24, -0.02), (0.245, 0.0), (0.24, 0.08), (0.205, 0.1), (0.19, 0.098)], pp, cl, 96); bowl.modifiers.new("s", "SOLIDIFY").thickness = 0.006
    deck = panel_mat("c_deck", (0.82, 0.83, 0.84), 0.3, seams=0.5); bx("c_deck", -0.9, 0.9, -0.6, 0.6, -0.06, -0.02, deck, cl)
    CO["chuck"] = cyl("c_chuck", V((0, 0, 0.0)), V((0, 0, 0.045)), 0.05, flat("c_chuckm", (0.1, 0.1, 0.11), rough=0.3), cl, 48)
    CO["wafer"] = wafer_mesh("c_wafer", 0.15, 0.000775, wafer_top_mat("c_wtop"), cl); CO["wafer"].location = V((0, 0, 0.0455))
    CO["film_m"] = resist_film_mat(); CO["film"] = cyl("c_film", V((0, 0, 0)), V((0, 0, 1.0)), 1.0, CO["film_m"], cl, 96)
    arm = steel_mat("c_arm", (0.7, 0.7, 0.72), 0.25)
    CO["arm_root"] = bpy.data.objects.new("c_arm_root", None); cl.objects.link(CO["arm_root"]); CO["arm_root"].location = V((0.42, 0.1, 0))
    for o in (cyl("c_post", V((0, 0, -0.02)), V((0, 0, 0.2)), 0.02, arm, cl, 24), cyl("c_boom", V((0, 0, 0.2)), V((-0.42, -0.1, 0.2)), 0.012, arm, cl, 16),
              cyl("c_noz", V((-0.42, -0.1, 0.2)), V((-0.42, -0.1, 0.12)), 0.006, arm, cl, 16, r1=0.002)):
        o.parent = CO["arm_root"]
    rd = sphere("c_drip_src", (0, 0, 0), 1.0, CO["film_m"], cl, 16, 8); CO["drip"] = Inst("c_drip", rd, 8, cl)
    fl = sphere("c_fling_src", (0, 0, 0), 1.0, CO["film_m"], cl, 8, 4); CO["fling"] = Inst("c_fling", fl, 120, cl); CO["fl_ph"] = [(g.uniform(0, 6.28), g.random()) for _ in range(120)]
    # the hot plate (beside): a thick aluminium plate with three pins, a lid lifted, the heater glowing beneath
    HP = V((0.0, 0.75, 0.0)); CO["HP"] = HP
    al = steel_mat("c_al", (0.75, 0.76, 0.78), 0.3); cyl("c_plate", HP + V((0, 0, -0.02)), HP + V((0, 0, 0.0)), 0.17, al, cl, 96)
    CO["heat_m"] = glow_mat("c_heat", (1.0, 0.3, 0.05), 0.0, 0.15)
    for k in range(5): ring("c_coil", HP + V((0, 0, -0.024)), 0.02 + k * 0.03, 0.028 + k * 0.03, 0.003, CO["heat_m"], cl, 96)
    CO["lid"] = cyl("c_lid", HP + V((0, 0, 0.12)), HP + V((0, 0, 0.14)), 0.18, al, cl, 96)
    CO["hp_wafer"] = wafer_mesh("c_hpw", 0.15, 0.000775, wafer_top_mat("c_hpwm"), cl); CO["hp_wafer"].location = HP + V((0, 0, 0.0005))
    CO["haze_m"] = beam_mat("c_haze", (1.0, 0.5, 0.15), 0.0, 0.12); CO["haze"] = cyl("c_hazev", HP + V((0, 0, 0.0)), HP + V((0, 0, 0.11)), 0.16, CO["haze_m"], cl, 64)
    # yellow cleanroom light (no blue: it would expose the resist) + softboxes for the mirror-wafer
    area_light("c_key", V((-0.5, -0.8, 1.0)), V((0, 0.2, 0)), 1.0, 90, (1.0, 0.82, 0.45), cl); area_light("c_fill", V((0.8, 0.4, 0.8)), V((0, 0.2, 0)), 1.0, 40, (1.0, 0.85, 0.5), cl)
    for k, (c, s_, st) in enumerate(((V((0, 0.2, 1.4)), (2, 2, 0.02), 0.6), (V((0, 0.5, 1.35)), (2, 0.12, 0.02), 5.0), (V((0, -0.2, 1.35)), (2, 0.1, 0.02), 5.0))):
        o = box(f"c_sb{k}", c, s_, emit(f"c_sb{k}m", (1.0, 0.85, 0.5), st), cl); o.visible_camera = False; o.visible_shadow = False
def coat_state(t, drip=0.0, puddle=0.0, spin=0.0, spread=0.0, ang=0.0, bake=0.0, arm=0.0):
    CO["arm_root"].rotation_euler = (0, 0, -0.9 * (1 - arm))
    W_ = [CO["chuck"], CO["wafer"], CO["film"]]
    for o in W_: o.rotation_euler = (0, 0, ang)
    P = []
    if drip > 0:
        for k in range(8):
            z = 0.12 - ((t * 1.5 + k / 8) % 1.0) * 0.074
            P.append(V((0, 0, z)))
    CO["drip"].set(P, None, [(0.003,) * 3] * len(P))
    r = 0.004 + 0.035 * sm(puddle) + (0.15 - 0.039) * sm(spread); h = 0.0025 * sm(puddle) * (1 - 0.95 * sm(spread)) + 0.00005
    CO["film"].hide_render = puddle <= 0; CO["film"].scale = (r, r, h); CO["film"].location = V((0, 0, 0.0459))
    mat_val(CO["film_m"], 1800 - 1300 * sm(spread))
    P = []
    if 0.05 < spread < 0.95:
        for (a, ph) in CO["fl_ph"]:
            u = (t * 2.0 + ph) % 1.0; aa = a + ang; d = 0.15 + u * 0.08
            P.append(V((math.cos(aa) * d - math.sin(aa) * u * 0.03, math.sin(aa) * d + math.cos(aa) * u * 0.03, 0.046 + 0.01 * u - 0.03 * u * u)))
    CO["fling"].set(P, None, [(0.0012,) * 3] * len(P))
    mat_val(CO["heat_m"], 4.0 * bake); mat_val(CO["haze_m"], 0.12 * bake); CO["haze"].hide_render = bake <= 0
    CO["lid"].location.z = CO["HP"].z + 0.13 - 0.1 * sm(bake)

# ================================================================ STATION bath: copper plating cell (metres)
BATH = V((0, 0, 0)); BA = {}
def build_bath():
    cl = coll("bath"); g = random.Random(71)
    gl = glass("ba_glass", (0.95, 0.98, 1.0), 0.02, 1.5)
    cell = lathe("ba_cell", [(0.2, 0.0), (0.2, 0.3)], gl, cl, 96); cell.modifiers.new("s", "SOLIDIFY").thickness = 0.008
    cyl("ba_base", V((0, 0, -0.02)), V((0, 0, 0.0)), 0.21, flat("ba_basem", (0.15, 0.15, 0.17), rough=0.4), cl, 96)
    BA["liq"] = cyl("ba_liq", V((0, 0, 0.002)), V((0, 0, 0.26)), 0.192, glass("ba_cuso4", (0.2, 0.55, 1.0), 0.02, 1.34), cl, 96)
    cyl("ba_anode", V((0, 0, 0.01)), V((0, 0, 0.035)), 0.15, pbr("ba_anodem", "rusty_metal_02", 0.2, tint=(1.0, 0.55, 0.35)) if os.path.exists(A("tex", "rusty_metal_02", "diff.jpg")) else flat("ba_anodem", (0.85, 0.45, 0.28), rough=0.45, metal=1.0), cl, 96)
    BA["head"] = bpy.data.objects.new("ba_head", None); cl.objects.link(BA["head"])
    hm = flat("ba_headm", (0.12, 0.12, 0.14), rough=0.35)
    for o in (cyl("ba_cup", V((0, 0, 0.0)), V((0, 0, 0.04)), 0.165, hm, cl, 96), cyl("ba_shaft", V((0, 0, 0.04)), V((0, 0, 0.4)), 0.025, steel_mat("ba_shaft"), cl, 32)):
        o.parent = BA["head"]
    w = wafer_mesh("ba_wafer", 0.15, 0.000775, wafer_top_mat("ba_wm"), cl); w.parent = BA["head"]; w.location = (0, 0, -0.0005); BA["wafer"] = w
    BA["cu_m"] = flat("ba_cuface", (0.9, 0.5, 0.3), rough=0.25, metal=1.0); BA["cuface"] = cyl("ba_cuf", V((0, 0, -0.0012)), V((0, 0, -0.0009)), 0.149, BA["cu_m"], cl, 96); BA["cuface"].parent = BA["head"]
    ion = sphere("ba_ion_src", (0, 0, 0), 1.0, emit("ba_ion", (0.4, 0.8, 1.0), 6.0), cl, 8, 4); BA["ions"] = Inst("ba_ions", ion, 160, cl)
    BA["ion_ph"] = [(g.uniform(0, 0.14), g.uniform(0, 6.28), g.random()) for _ in range(160)]
    # the power supply: + to the copper, - to the wafer
    box("ba_psu", V((0.45, 0.0, 0.08)), (0.22, 0.16, 0.16), panel_mat("ba_psum", (0.25, 0.26, 0.28), 0.4), cl, 0.01)
    curve_tube("ba_red", [V((0.36, -0.03, 0.1)), V((0.3, -0.1, 0.05)), V((0.21, -0.05, 0.02))], 0.004, flat("ba_r", (0.8, 0.05, 0.04), rough=0.4), cl)
    curve_tube("ba_blk", [V((0.36, 0.03, 0.12)), V((0.3, 0.1, 0.45)), V((0.03, 0.0, 0.42))], 0.004, flat("ba_k", (0.03, 0.03, 0.03), rough=0.4), cl)
    bx("ba_floor", -1.5, 1.5, -1.5, 1.5, -0.04, -0.02, flat("ba_floorm", (0.5, 0.52, 0.55), rough=0.35), cl)
    softbox("ba_sb", V((0, -1.2, 0.8)), (2, 0.05, 1.0), 3.0, cl)
    area_light("ba_key", V((-0.6, -0.9, 0.9)), V((0, 0, 0.15)), 1, 70, (1, 0.97, 0.94), cl); area_light("ba_back", V((0.3, 0.9, 0.5)), V((0, 0, 0.15)), 1, 50, (0.8, 0.9, 1.0), cl)
def bath_state(t, lower=1.0, ions=0.0, cu=0.0, spin=0.0):
    BA["head"].location = V((0, 0, 0.262 + 0.25 * (1 - sm(lower)))); BA["head"].rotation_euler = (0, 0, t * 1.2 * spin)
    BA["head"].scale = (1, 1, -1)   # face down: wafer on the underside
    BA["cuface"].hide_render = cu <= 0; BA["cuface"].scale = (1, 1, 1)
    P = []
    if ions > 0:
        for (r_, a, ph) in BA["ion_ph"]:
            u = (t * 0.25 + ph) % 1.0; P.append(V((r_ * math.cos(a + u), r_ * math.sin(a + u), 0.04 + u * 0.21)))
    BA["ions"].set(P, None, [(0.0035,) * 3] * len(P))

# ================================================================ STATION cmp: the polisher (metres)
CMPS = V((0, 0, 0)); CM = {}
def build_cmp():
    cl = coll("cmp"); g = random.Random(81)
    pad = bpy.data.materials.new("cm_pad"); pad.use_nodes = True; N = pad.node_tree.nodes; L = pad.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.78, 0.7, 0.52, 1); b.inputs["Roughness"].default_value = 0.6
    tc = N.new("ShaderNodeTexCoord"); wv = N.new("ShaderNodeTexWave"); wv.wave_type = "RINGS"; wv.inputs["Scale"].default_value = 60; wv.inputs["Distortion"].default_value = 0.0
    L.new(tc.outputs["Object"], wv.inputs["Vector"]); cr = N.new("ShaderNodeMath"); cr.operation = "GREATER_THAN"; cr.inputs[1].default_value = 0.92; L.new(wv.outputs["Fac"], cr.inputs[0])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (0.78, 0.7, 0.52, 1); mx.inputs["B"].default_value = (0.35, 0.3, 0.22, 1); L.new(cr.outputs[0], mx.inputs["Factor"]); L.new(mx.outputs["Result"], b.inputs["Base Color"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.4; bp.invert = True; L.new(cr.outputs[0], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    # the white slurry film: a milky streak spread over the pad
    CM["platen"] = bpy.data.objects.new("cm_platen", None); cl.objects.link(CM["platen"])
    for o in (cyl("cm_tab", V((0, 0, -0.06)), V((0, 0, -0.003)), 0.4, steel_mat("cm_tab", (0.55, 0.56, 0.58), 0.3), cl, 128), cyl("cm_pad", V((0, 0, -0.003)), V((0, 0, 0.0)), 0.39, pad, cl, 128)):
        o.parent = CM["platen"]
    sl = flat("cm_slurry", (0.95, 0.95, 0.93), rough=0.15, alpha=1.0); b2 = sl.node_tree.nodes["Principled BSDF"]; b2.inputs["Transmission Weight"].default_value = 0.4
    for k in range(3):
        r0 = 0.12 + k * 0.08; o = ring("cm_sl", V((0, 0, 0.0)), r0, r0 + 0.025, 0.0004, sl, cl, 128); o.parent = CM["platen"]
    deck = panel_mat("cm_deck", (0.82, 0.83, 0.84), 0.3, seams=0.6); bx("cm_deck", -1.0, 1.0, -0.8, 0.8, -0.1, -0.06, deck, cl)
    head = flat("cm_head", (0.55, 0.56, 0.6), rough=0.3, metal=0.7)
    CM["head"] = bpy.data.objects.new("cm_headr", None); cl.objects.link(CM["head"])
    for o in (cyl("cm_carrier", V((0, 0, 0.002)), V((0, 0, 0.06)), 0.17, head, cl, 96), cyl("cm_rr", V((0, 0, 0.0)), V((0, 0, 0.012)), 0.175, flat("cm_ring", (0.12, 0.12, 0.13), rough=0.4), cl, 96),
              cyl("cm_spindle", V((0, 0, 0.06)), V((0, 0, 0.35)), 0.03, steel_mat("cm_sp"), cl, 32)):
        o.parent = CM["head"]
    arm = steel_mat("cm_arm", (0.7, 0.7, 0.72), 0.25)
    cyl("cm_slarm", V((0.45, -0.35, 0.15)), V((0.0, -0.1, 0.15)), 0.01, arm, cl, 16); cyl("cm_post", V((0.45, -0.35, -0.06)), V((0.45, -0.35, 0.15)), 0.02, arm, cl, 16)
    dr = sphere("cm_drop_src", (0, 0, 0), 1.0, sl, cl, 12, 6); CM["drops"] = Inst("cm_drops", dr, 6, cl)
    CM["cond"] = bpy.data.objects.new("cm_cond", None); cl.objects.link(CM["cond"])
    for o in (cyl("cm_cdisk", V((0, 0, 0.0)), V((0, 0, 0.02)), 0.05, flat("cm_dia", (0.3, 0.3, 0.32), rough=0.6, metal=0.5), cl, 48), cyl("cm_carm", V((0, 0, 0.03)), V((0.5, 0.2, 0.03)), 0.012, arm, cl, 16)):
        o.parent = CM["cond"]
    softbox("cm_sb", V((0, -1.4, 1.0)), (2.4, 0.05, 1.0), 3.0, cl)
    area_light("cm_key", V((-0.6, -1.0, 1.1)), V((0, 0, 0)), 1.2, 110, (1, 0.97, 0.94), cl); area_light("cm_rim", V((0.8, 0.9, 0.6)), V((0, 0, 0)), 1, 60, (0.8, 0.9, 1.0), cl)
def cmp_state(t, run=1.0):
    CM["platen"].rotation_euler = (0, 0, t * 1.4 * run)
    CM["head"].location = V((0.18 + 0.04 * math.sin(t * 0.8), 0.04, 0.0)); CM["head"].rotation_euler = (0, 0, -t * 1.1 * run)
    CM["cond"].location = V((-0.2 + 0.08 * math.sin(t * 0.6), -0.18, 0.0)); CM["cond"].rotation_euler = (0, 0, 0.2 * math.sin(t * 0.6))
    P = [V((0.0, -0.1, 0.14 - ((t * 1.2 + k / 6) % 1.0) * 0.14)) for k in range(6)]; CM["drops"].set(P, None, [(0.004,) * 3] * 6)

# ================================================================ STATION cont: shipping containers (metres, apron)
CNT = V((0, 0, 0)); CT = {}
def container_mesh(name, mat, cl):
    """A 20 ft container (6.06 x 2.44 x 2.59 m): corrugated side walls (trapezoid profile), frame rails, corner castings,
    door end with four locking bars."""
    L_, W_, H_ = 6.06, 2.44, 2.59; vs, fs = [], []
    def quad(a, b_, c, d): n = len(vs); vs.extend([a, b_, c, d]); fs.append((n, n + 1, n + 2, n + 3))
    # corrugated long sides: profile along x, period 0.278 m, depth 0.036 m
    for sgn in (-1, 1):
        y0 = sgn * W_ / 2; xs_ = []
        x = -L_ / 2 + 0.12
        while x < L_ / 2 - 0.12: xs_ += [x, x + 0.07, x + 0.139, x + 0.209]; x += 0.278
        prof = [(x_, (0.0 if i % 4 in (0, 3) else 0.036)) for i, x_ in enumerate(xs_)]
        for i in range(len(prof) - 1):
            (xa, da), (xb, db) = prof[i], prof[i + 1]
            ya, yb = y0 - sgn * da, y0 - sgn * db
            if sgn > 0: quad(V((xa, ya, 0.12)), V((xb, yb, 0.12)), V((xb, yb, H_ - 0.12)), V((xa, ya, H_ - 0.12)))
            else: quad(V((xb, yb, 0.12)), V((xa, ya, 0.12)), V((xa, ya, H_ - 0.12)), V((xb, yb, H_ - 0.12)))
    o = mesh_obj(name, vs, fs, mat, coll=cl); o.data.polygons.foreach_set("use_smooth", [False] * len(fs))
    parts = [o]
    rail = mat
    for z in (0.06, H_ - 0.06):
        for sgn in (-1, 1): parts.append(box(name + "_rail", V((0, sgn * (W_ / 2 - 0.05), z)), (L_, 0.12, 0.12), rail, cl))
    parts.append(box(name + "_roof", V((0, 0, H_ - 0.02)), (L_ - 0.1, W_ - 0.1, 0.04), mat, cl))
    for sx in (-1, 1):
        parts.append(box(name + "_end", V((sx * (L_ / 2 - 0.02), 0, H_ / 2)), (0.04, W_ - 0.1, H_ - 0.1), mat, cl))
        for sy in (-1, 1):
            parts.append(box(name + "_post", V((sx * (L_ / 2 - 0.08), sy * (W_ / 2 - 0.08), H_ / 2)), (0.16, 0.16, H_), mat, cl))
            for z in (0.09, H_ - 0.09): parts.append(box(name + "_cc", V((sx * (L_ / 2 - 0.09), sy * (W_ / 2 - 0.09), z)), (0.18, 0.18, 0.18), CT["cc"], cl))
    for k in range(4):
        y = -0.85 + k * 0.567; parts.append(cyl(name + "_bar", V((L_ / 2 + 0.03, y, 0.1)), V((L_ / 2 + 0.03, y, H_ - 0.1)), 0.018, CT["bar"], cl, 12))
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); return o
def build_cont():
    cl = coll("cont"); g = random.Random(91)
    CT["cc"] = flat("ct_cc", (0.08, 0.08, 0.09), rough=0.6, metal=0.5); CT["bar"] = steel_mat("ct_bar", (0.6, 0.6, 0.6), 0.4)
    asph = pbr("ct_asph", "asphalt_02", 4.0); o = grid("ct_ground", -60, 60, -60, 60, 6.0, lambda x, y: 0.0, asph); move_to(o, cl)
    cols = [(0.55, 0.12, 0.08), (0.12, 0.28, 0.5), (0.2, 0.4, 0.25), (0.75, 0.55, 0.15), (0.5, 0.5, 0.52), (0.85, 0.85, 0.83)]
    srcs = [container_mesh(f"ct_src{k}", pbr(f"ct_paint{k}", "metal_plate_02", 1.0, tint=c) if os.path.exists(A("tex", "metal_plate_02", "diff.jpg")) else flat(f"ct_paint{k}", c, rough=0.5, metal=0.4), cl) for k, c in enumerate(cols)]
    CT["all"] = []
    for k in range(40):
        row, col, lev = k // 10, k % 10, 0
        c = V((-30 + col * 6.6, -12 + row * 3.2, 0)); s = srcs[g.randrange(len(srcs))]
        o = bpy.data.objects.new("ct_box", s.data); cl.objects.link(o); o.location = c + V((g.uniform(-0.05, 0.05), 0, 0)); CT["all"].append(o)
    for s in srcs: s.hide_render = True
    sun_light("ct_sun", (0.4, 0.6, -0.55), 3.5, (1.0, 0.95, 0.88), cl, 2)
def cont_state(t, n=40):
    for k, o in enumerate(CT["all"]): o.hide_render = k >= n


def build_drop_extra():
    """A human hair (70 um wide) standing beside the tin-drop stream, for size (drop station: 1 unit = 0.1 mm)."""
    cl = coll("drop"); DR["hair"] = cyl("d_hair", DROP + V((1.1, 0.4, -6)), DROP + V((1.1, 0.4, 14)), 0.35, hair_mat(), cl, 64)
    DR["sun_m"] = plasma_mat("d_sun", (1.0, 0.6, 0.2))

STN = ["fab", "drop", "nano", "pkg", "xs", "bit", "wave", "air", "tin", "atom", "laser", "vessel", "ml", "zm", "mask", "coat", "bath", "cmp", "cont", "hit"]
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names
def build():
    W_.clear(); reset_core(); make_camera()
    sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 32
    build_fab(); build_drop(); build_drop_extra(); build_nano(); build_package()
    build_xs(); build_bit(); build_wave(); build_air(); build_tin(); build_atom(); build_laser(); build_vessel(); build_ml(); build_zm(); build_mask()
    build_coat(); build_bath(); build_cmp(); build_cont(); build_hit()
    F_ = FAB; text3d("OrbiTransfer", F_ + V((-10.0, -10.48, 1.62)), (math.radians(90), 0, 0), 0.22, emit("c_scr_t", (1.0, 1.0, 1.0), 3.0), coll("fab"), font=FONT)
    box("c_scr", F_ + V((-10.0, -10.47, 1.62)), (1.3, 0.01, 0.42), emit("c_scr", (0.08, 0.25, 0.55), 1.0), coll("fab"))
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type in ("ARMATURE", "PARTICLE_SYSTEM"): m.show_viewport = False

# ================================================================ the timeline (the long film and the short cut)
ORDER = [l["key"] for l in json.load(open(os.path.join(ROOT, "script.json")))]
PRESENT = {l["key"] for l in LINES}
def KT(k):
    if k in PRESENT: return at(k)
    for k2 in ORDER[ORDER.index(k) + 1:]:
        if k2 in PRESENT: return at(k2)
    return DUR
def KE(k): return end(k) if k in PRESENT else KT(k)
def WW(k, word, n=0, frac=None):
    if k not in PRESENT: return KT(k)
    hits = [w for w in WORDS.get(k, []) if w[0].lower().strip(",.?!:;").startswith(word.lower())]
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
PURPLE = (190, 160, 255); GOLD = (255, 214, 120); CYAN = (140, 220, 255); ORANGE = (255, 170, 90)
def cut(t, tc, rgb=PURPLE): fill(t, tc, rgb, 0.3)

# ---------------------------------------------------------------- 1. the question, the machine, its size
@group("q_hook")
def g_hook(t, s0, s1):
    show_only("pkg"); world(studio=1.0, light=0.5); package_state(t, 0, 0, 0, 0)
    P_ = PKG; cam(t, [(s0, P_ + V((0.3, -0.24, 0.11)), P_ + V((-0.02, 0.02, 0.0)), 28), (s1, P_ + V((0.12, -0.1, 0.025)), P_ + V((-0.01, 0.01, 0.0)), 24)])
    BIG(t, "billions of switches + wires", FR("q_hook", 0.25), s1, px=70, color="#ffd34d", sub="on every chip of this wafer")
    cut(t, s1, GOLD)
@group("a_machine")
def g_machine(t, s0, s1):
    show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 0, 0, 0, 0, 0)
    M = FA["M"]; cam(t, [(s0, M + V((6.5, -7.5, 0.6)), M + V((0.5, 0, 2.0)), 58), (FR("a_machine", 0.55), M + V((3.5, -8.6, 1.2)), M + V((-0.5, 0, 2.0)), 56), (s1, M + V((-1.5, -9.2, 4.2)), M + V((-0.5, 0, 1.4)), 54)])
    cut(t, s0, GOLD)
    BIG(t, "one machine", s0 + 0.2, WW("a_machine", "only", frac=0.25) - 0.05, px=84, color="#ffd34d", sub="an EUV lithography scanner")
    BIG(t, "only one maker: ASML", WW("a_machine", "only", frac=0.25), WW("a_machine", "big", frac=0.62), px=74, color="#ffffff", sub="the Netherlands")
    BIG(t, "as big as a bus", WW("a_machine", "big", frac=0.62), WW("a_machine", "costs", frac=0.8), px=74, color="#7ee0ff", sub="and it weighs about 180 tonnes")
    BIG(t, "about $200,000,000", WW("a_machine", "costs", frac=0.8), s1, px=78, color="#ffd34d")
    cut(t, s1, GOLD)
@group("a_ship")
def g_ship(t, s0, s1):
    show_only("cont"); world(light=0.9, rotz=1.2); n = int(clamp((t - s0) / max(0.1, FR("a_ship", 0.75) - s0)) * 40)
    cont_state(t, max(1, n))
    cam(t, [(s0, V((-40, -24, 2.2)), V((-8, -6, 2.0)), 44), (s1, V((-38, -18, 3.2)), V((-2, -6, 1.6)), 46)])
    BIG(t, f"{max(1, n)} containers", s0 + 0.2, s1, px=84, color="#ffd34d", sub="+ 3 cargo planes, for one machine")
    cut(t, s1, GOLD)

# ---------------------------------------------------------------- 2. drawing with light: waves, colours, EUV
@group("a_pen")
def g_pen(t, s0, s1):
    show_only("wave"); world(studio=1.0, light=0.22)
    tc0, tc1 = FR("a_pen", 0.25), FR("a_pen", 0.62); tp0 = FR("a_pen", 0.66)
    wave_state(t, crayon=clamp((t - tc0) / (tc1 - tc0)), pen=clamp((t - tp0) / max(0.1, s1 - tp0 + 1.2)))
    P0 = WV["P0"]; cam(t, [(s0, P0 + V((-0.05, -0.27, 0.26)), P0 + V((-0.02, 0, 0)), 34), (tc1, P0 + V((-0.08, -0.22, 0.2)), P0 + V((-0.05, 0, 0)), 30), (s1, P0 + V((0.04, -0.2, 0.18)), P0 + V((0.05, 0, 0)), 28)])
    cut(t, s0, GOLD)
    BIG(t, "drawing with light", s0 + 0.2, tc0, px=80, color="#ffd34d")
    lab(t, P0 + V((-0.04, -0.07, 0.01)), "fat crayon: no tiny details", tc0 + 0.3, tc1 + 0.6, "#ff8a7a")
    lab(t, P0 + V((0.06, -0.07, 0.01)), "thinnest pen: tiny details", tp0 + 0.3, s1 + 3, "#7ee0ff")
@group("q_light")
def g_qlight(t, s0, s1):
    show_only("wave"); world(studio=1.0, light=0.22); tp0 = FR("a_pen", 0.66)
    wave_state(t, crayon=1.0, pen=clamp((t - tp0) / max(0.1, s0 - tp0 + 1.2)))
    P0 = WV["P0"]; cam(t, [(s0, P0 + V((0.04, -0.2, 0.18)), P0 + V((0.05, 0, 0)), 28), (s1, P0 + V((0.06, -0.16, 0.14)), P0 + V((0.06, 0, 0)), 25)])
    lab(t, P0 + V((0.06, -0.07, 0.01)), "thinnest pen: tiny details", s0, s1, "#7ee0ff")
    cut(t, s1, CYAN)
RAYZ = {"red": 9.0, "green": 6.0, "blue": 3.0, "violet": 0.0, "uv": -3.0, "euv": -5.5}
def rays_place():
    for k_, (o, m) in WV["rays"].items(): o.location = (-14, 100, RAYZ[k_])
@group("a_waves")
def g_waves(t, s0, s1):
    show_only("wave"); world(studio=0.3, light=0.6); t0 = s0 + 0.6
    wave_state(t, ripple=1.0, t0=t0)
    cam(t, [(s0, V((0.0, -2.0, 1.25)), V((0, 0.1, 0)), 46), (s1, V((0.4, -1.5, 0.75)), V((0.2, 0.2, 0)), 42)])
    cut(t, s0, CYAN)
    tt = max(0.0, t - t0); r0 = max(0.3, 0.5 * tt - 0.4)
    # two crests, one wavelength (0.32 m) apart: an arrow across them
    if t > WW("a_waves", "distance", frac=0.5): arrow(t, (r0 * 0.7, -r0 * 0.7, 0.03), ((r0 + 0.32) * 0.7, -(r0 + 0.32) * 0.7, 0.03), "wavelength", WW("a_waves", "distance", frac=0.5), s1 + 0.5, "#ffd34d")
    BIG(t, "light moves in waves", s0 + 0.3, WW("a_waves", "distance", frac=0.5), px=76, color="#7ee0ff", sub="like ripples on a pond")
    cut(t, s1, PURPLE)
@group("a_colors")
def g_colors(t, s0, s1):
    show_only("wave"); world(dark=1.0, light=0.0); rays_place()
    on = lambda w, f: clamp((t - WW("a_colors", w, frac=f)) / 0.5)
    rays = {"red": on("Red", 0.0), "green": on("Blue", 0.2) * 0.9, "blue": on("Blue", 0.2), "violet": on("violet", 0.45), "uv": on("ultraviolet", 0.6) * 0.6}
    wave_state(t, rays=rays)
    cam(t, [(s0, V((-4, 72, 4)), V((-2, 100, 3)), 40), (s1, V((-6, 68, 1)), V((-3, 100, 1.5)), 42)])
    cut(t, s0, PURPLE)
    for k_, txt, w, f, col in (("red", "red: 700 nm", "Red", 0.0, "#ff6a5a"), ("blue", "blue: 450 nm", "Blue", 0.2, "#6aa0ff"), ("violet", "violet: 400 nm", "violet", 0.45, "#c08aff"), ("uv", "ultraviolet: 300 nm (sunburn)", "ultraviolet", 0.6, "#d8c0ff")):
        lab(t, (-15, 100, RAYZ[k_] + 1.2), txt, WW("a_colors", w, frac=f) + 0.2, s1 + 0.6, col)
    BIG(t, "our eyes stop at violet", WW("a_colors", "Past", frac=0.4), WW("a_colors", "ultraviolet", frac=0.6), px=64, color="#c9a2ff")
@group("a_euv")
def g_euv(t, s0, s1):
    show_only("wave"); world(dark=1.0, light=0.0); rays_place()
    wave_state(t, rays={"violet": 1.0, "uv": 0.5, "euv": clamp((t - WW("a_euv", "extreme", frac=0.35)) / 0.5), "red": 0.5, "blue": 0.6, "green": 0.4})
    te = WW("a_euv", "thirteen", frac=0.55)
    cam(t, [(s0, V((-6, 68, 1)), V((-3, 100, 1.5)), 42), (te, V((-11.5, 96.0, -3.3)), V((-11.6, 100, -4.6)), 40), (s1, V((-12.6, 99.2, -5.2)), V((-12.6, 100, -5.5)), 40)])
    lab(t, (-12.0, 100, -5.2), "extreme ultraviolet: 13.5 nm", te, s1 + 0.6, "#e6d0ff")
    lab(t, (-12.0, 100, 1.1), "violet: 400 nm", te - 0.5, s1, "#c08aff")
    BIG(t, "about 30 x shorter", WW("a_euv", "thirty", frac=0.8), s1 + 0.2, px=72, color="#c9a2ff", sub="than violet light")
@group("a_nm")
def g_nm(t, s0, s1):
    show_only("wave"); world(dark=1.0, light=0.0); rays_place()
    hair = WV["hair"]; hair.location = V((0, 100 + 380, -5.5 - 352)); hair.scale = (350, 350, 40); hair.rotation_mode = "QUATERNION"; hair.rotation_quaternion = V((0, 0, 1)).rotation_difference(V((1, 0, 0)))
    wave_state(t, rays={"euv": 1.0}); hair.hide_render = False
    th = WW("a_nm", "human", frac=0.5)
    d = 10 ** mono([s0, th, s1], [math.log10(1.2), math.log10(30), math.log10(2600)], t)
    g = V((-12.6, 100, -5.5)).lerp(V((-12.6, 100, -300)), clamp((math.log10(d) - 1.5) / 1.9))
    look(g + V((0, -d, d * 0.15)), g, PD(40))
    BIG(t, "1 nanometre", s0 + 0.2, th, px=80, color="#ffffff", sub="a billionth of a metre")
    BIG(t, "a hair: 70,000 nm wide", th + 0.4, s1, px=72, color="#ffd34d")
    zoom_scale(t, d, PD(40) if False else 40) if False else None
    cut(t, s1, PURPLE)
@group("a_air")
def g_air(t, s0, s1):
    show_only("air"); world(dark=1.0, light=0.0)
    ka = clamp((t - WW("a_air", "Air", frac=0.25)) / 0.5); kg = clamp((t - WW("a_air", "Glass", frac=0.35)) / 0.5); kv = clamp((t - WW("a_air", "vacuum", frac=0.55)) / 0.6)
    air_state(t, ka, kg, kv, clamp((t - WW("a_air", "mirrors", frac=0.85)) / 0.5))
    cam(t, [(s0, V((-1.6, -3.2, 1.6)), V((-0.6, 0.1, 0)), 40), (FR("a_air", 0.5), V((-0.6, -3.4, 1.8)), V((-0.3, 0.0, 0)), 40), (s1, V((0.4, -3.2, 1.2)), V((0.2, -0.5, 0)), 40)])
    cut(t, s0, PURPLE)
    BIG(t, "almost everything swallows it", s0 + 0.2, WW("a_air", "Air", frac=0.25), px=66, color="#c9a2ff")
    lab(t, (-1.1, 0.6, 0.25), "air: gone in a moment", WW("a_air", "Air", frac=0.25) + 0.3, s1, "#ff8a7a")
    lab(t, (0.05, 0.0, 0.3), "glass: swallowed", WW("a_air", "Glass", frac=0.35) + 0.3, s1, "#ff8a7a")
    lab(t, (0.2, -0.6, 0.3), "vacuum + mirror: it works", WW("a_air", "vacuum", frac=0.55) + 0.4, s1, "#7ee0ff")
    cut(t, s1, GOLD)

# ---------------------------------------------------------------- 3. tin, the drops, why tin
@group("q_make")
def g_qmake(t, s0, s1):
    show_only("fab"); world(studio=1.0, light=0.12); xr = ease(t, s0, s0 + 1.0)
    fab_state(t, xr, 0, 0, 1.0 if (t * 3) % 1 < 0.5 else 0.6, 0)
    M = FA["M"]; PLp = FA["plasma_at"]; cam(t, [(s0, M + V((-8.5, -7.5, 2.4)), PLp, 44), (s1, PLp + V((-1.5, -2.6, 0.8)), PLp, 40)])
    lab(t, PLp + V((0, 0, 0.45)), "the light source", s0 + 0.6, s1, "#c9a2ff")
    cut(t, s1, GOLD)
@group("a_tin")
def g_tin(t, s0, s1):
    show_only("tin"); world(studio=1.0, light=0.3); tin_state(t)
    T_ = TIN; cam(t, [(s0, T_ + V((-0.25, -0.42, 0.25)), T_ + V((-0.1, 0.0, 0.01)), 34), (WW("a_tin", "food", frac=0.5), T_ + V((-0.05, -0.38, 0.24)), T_ + V((0.03, 0.04, 0.02)), 34),
                      (s1, T_ + V((0.08, -0.4, 0.22)), T_ + V((-0.02, -0.08, 0.0)), 32)])
    cut(t, s0, GOLD)
    BIG(t, "TIN", s0 + 0.2, WW("a_tin", "soft", frac=0.35), px=110, color="#e8e8f0", sub="chemical symbol: Sn, element number 50")
    lab(t, TI["ingot"].location + V((0, 0, 0.035)), "a bar of tin: soft, silvery", WW("a_tin", "soft", frac=0.35), s1, "#ffffff")
    lab(t, TI["can"].location + V((0, 0, 0.12)), "the shiny coat inside a can", WW("a_tin", "food", frac=0.5) - 0.3, s1, "#ffd34d")
    lab(t, TIN + V((-0.1, -0.15, 0.01)), "solder: holds a phone's parts", WW("a_tin", "solder", frac=0.75), s1, "#7ee0ff")
    cut(t, s1, ORANGE)
@group("a_melt")
def g_melt(t, s0, s1):
    show_only("tin"); world(studio=1.0, light=0.3); u = clamp((t - s0) / max(0.1, s1 - s0))
    tin_state(t, melt=clamp(u * 1.4 - 0.25), heat=clamp(u * 3))
    CR = TI["CR"]; cam(t, [(s0, CR + V((-0.08, -0.16, 0.24)), CR + V((0, 0, 0.01)), 30), (s1, CR + V((-0.03, -0.09, 0.17)), CR + V((0, 0, 0.004)), 28)])
    cut(t, s0, ORANGE); deg = int(20 + 212 * sm(clamp(u * 1.3)))
    BIG(t, f"{deg} °C", s0 + 0.1, s1, px=96, color="#ffb070", sub="tin melts at 232 °C" if deg >= 232 else "heating")
    cut(t, s1, PURPLE)
@group("a_drops")
def g_drops(t, s0, s1):
    show_only("hit"); world(studio=1.0, light=0.35, cam_rgb=(0.004, 0.004, 0.008), cam_mix=1, cam_light=1.0); HT["hair"].hide_render = False
    u = (t * 1.6) % 1.0; hit_state(t, 700 - u * 1400, nxt=0.0)
    HT["next"].hide_render = False; HT["next"].location = V((0, 0, 700 - ((u + 0.5) % 1.0) * 1400))
    cam(t, [(s0, V((-250, -1300, 250)), V((60, 0, 200)), 40), (s1, V((-150, -800, 60)), V((60, 0, 0)), 36)])
    cut(t, s0, PURPLE)
    lab(t, V((0, 0, 120)), "tin drops: 30 micrometres", FR("a_drops", 0.25), s1, "#e8e8f0")
    lab(t, V((160, 60, 300)), "a human hair: 70 micrometres", FR("a_drops", 0.45), s1, "#ffd34d")
    BIG(t, "50,000 drops a second", WW("a_drops", "Fifty", frac=0.75), s1, px=76, color="#ffffff")
    cut(t, s1, PURPLE)
@group("q_whytin")
def g_qwhytin(t, s0, s1):
    show_only("atom"); world(dark=1.0, light=0.0); atom_state(t)
    cam(t, [(s0, V((15, -85, 35)), V((0, 0, 0)), 40), (s1, V((8, -72, 28)), V((0, 0, 0)), 40)])
    cut(t, s0, PURPLE)
@group("a_whytin")
def g_whytin(t, s0, s1):
    show_only("atom"); world(dark=1.0, light=0.0)
    th = WW("a_whytin", "Heat", frac=0.35); tf = WW("a_whytin", "every", frac=0.62)
    atom_state(t, heat=ease(t, th - 0.4, th + 0.6), ion=ease(t, th, th + 1.6), flash=ease(t, tf, tf + 0.6))
    cam(t, [(s0, V((8, -72, 28)), V((0, 0, 0)), 40), (th, V((0, -100, 40)), V((0, 0, 0)), 42), (s1, V((-20, -130, 45)), V((0, 0, 0)), 44)])
    BIG(t, "hot tin glows the right colour", s0 + 0.2, WW("a_whytin", "Each", frac=0.2), px=64, color="#c9a2ff")
    BIG(t, "a tin atom: 50 electrons", WW("a_whytin", "Each", frac=0.2), th, px=66, color="#7ee0ff")
    BIG(t, "heat rips about 10 away", th, tf, px=66, color="#ffb070")
    BIG(t, "each flash: 13.5 nm light", tf, s1, px=66, color="#e6d0ff", sub="drawn purple: our eyes can't see it")
    cut(t, s1, (255, 120, 100))

# ---------------------------------------------------------------- 4. the laser
@group("q_laser")
def g_qlaser(t, s0, s1):
    show_only("laser"); world(dark=1.0, light=0.0); laser_state(t, 0, 0.6)
    cam(t, [(s0, V((-13, -8, 3.0)), V((-2, 0, 1.0)), 48), (s1, V((-11, -7, 2.6)), V((-1, 0, 1.0)), 48)])
    cut(t, s0, (255, 120, 100))
@group("a_laser")
def g_laser(t, s0, s1):
    show_only("laser"); world(dark=1.0, light=0.0); tm = WW("a_laser", "carbon", frac=0.25)
    laser_state(t, 1.0 if t > tm else 0.0, 0.8, mol=1.0)
    C = LA["C"]
    if t < tm: cam(t, [(s0, V((-11, -7, 2.6)), V((-1, 0, 1.0)), 48), (tm, V((-6, -4.5, 1.8)), V((-4.5, 0, 1.05)), 40)])
    else: cam(t, [(tm, C + V((-0.5, -3.2, 0.6)), C, 40), (s1, C + V((0.3, -2.4, 0.4)), C, 38)])
    cut(t, tm, (255, 120, 100))
    BIG(t, "a carbon dioxide laser", tm + 0.1, WW("a_laser", "shines", frac=0.7), px=70, color="#ff8a7a", sub="CO2: the gas you breathe out")
    BIG(t, "invisible infrared light", WW("a_laser", "shines", frac=0.7), s1, px=70, color="#ff6a5a", sub="10.6 micrometres long: drawn red")
    cut(t, s1, (255, 120, 100))
@group("a_amp")
def g_amp(t, s0, s1):
    show_only("laser"); world(dark=1.0, light=0.0); u = clamp((t - s0) / max(0.1, FR("a_amp", 0.8) - s0)); stage = 5.5 * u
    laser_state(t, stage, 1.0)
    x = lerp(-11, 9, u); cam(t, [(s0, V((-14, -6, 2.4)), V((-9, 0, 1.0)), 46), (FR("a_amp", 0.8), V((5, -6.5, 2.6)), V((8, 0, 1.0)), 46), (s1, V((0, -13, 4.0)), V((0, 0, 1.0)), 50)])
    cut(t, s0, (255, 120, 100))
    gains = ["x 1", "x 6", "x 40", "x 250", "x 1,600", "x 10,000+"]
    BIG(t, gains[min(5, int(stage))], s0 + 0.2, FR("a_amp", 0.82), px=96, color="#ff8a7a", sub="5 amplifiers")
    BIG(t, "more than 20,000 watts", FR("a_amp", 0.82), s1, px=76, color="#ffffff")
    for k, c in enumerate(LA["units"]): lab(t, c + V((0, 0, 0.95)), f"amplifier {k + 1}", s0 + 0.6 * k, FR("a_amp", 0.82), "#ffffff")
@group("a_whyco2")
def g_whyco2(t, s0, s1):
    show_only("laser"); world(dark=1.0, light=0.0); laser_state(t, 6, 1.0)
    cam(t, [(s0, V((0, -13, 4.0)), V((0, 0, 1.0)), 50), (s1, V((6, -9, 2.2)), V((9, 0, 1.0)), 46)])
    BIG(t, "why this laser?", s0 + 0.1, WW("a_whyco2", "Because", frac=0.2), px=76, color="#ffffff")
    BIG(t, "50,000 shots a second", WW("a_whyco2", "Because", frac=0.2), WW("a_whyco2", "tin", frac=0.6), px=72, color="#ff8a7a", sub="and powerful enough for every one")
    BIG(t, "tin turns its light into EUV well", WW("a_whyco2", "tin", frac=0.6), s1, px=62, color="#c9a2ff")
    cut(t, s1, PURPLE)

# ---------------------------------------------------------------- 5. the hit, the source, the collector
@group("a_hit")
def g_hit(t, s0, s1):
    show_only("hit"); world(studio=1.0, light=0.35, cam_rgb=(0.004, 0.004, 0.008), cam_mix=1, cam_light=1.0); HT["hair"].hide_render = True
    tp = WW("a_hit", "first", frac=0.3); tm = WW("a_hit", "main", frac=0.55)
    dz = 110 * (1 - ease(t, s0, tp - 0.1))
    pl = ease(t, tm, tm + 0.15) * (1 - 0.45 * clamp((t - tm - 0.6) / 3.0))
    hit_state(t, dz, clamp(1 - abs(t - tp) / 0.18), ease(t, tp, tp + 0.9), clamp(1 - abs(t - tm) / 0.18), pl, t - tm if t >= tm else -1.0)
    cam(t, [(s0, V((-160, -460, 90)), V((0, 0, 40)), 30), (tp, V((-120, -380, 50)), V((0, 0, 0)), 28), (tm - 0.05, V((-60, -330, 40)), V((0, 0, 0)), 30),
            (tm + 1.2, V((-260, -1100, 220)), V((40, 0, 0)), 36), (s1, V((-420, -1700, 300)), V((80, 0, 0)), 38)])
    cut(t, s0, PURPLE)
    lab(t, V((0, 0, 60)), "a tin droplet, 30 micrometres", s0 + 0.4, tp - 0.1, "#e8e8f0")
    lab(t, V((-200, 0, 30)), "1st pulse (infrared, invisible)", tp - 0.1, tp + 0.9, "#ff8a7a")
    lab(t, V((0, 0, 70)), "squashed flat: a pancake", tp + 0.5, tm - 0.1, "#ffffff")
    lab(t, V((-260, 0, 90)), "main pulse", tm - 0.1, tm + 0.6, "#ff8a7a")
    BIG(t, "about 220,000 °C", tm + 0.4, s1, px=88, color="#e6d0ff", sub="about 40 x hotter than the Sun's surface")
@group("a_waste")
def g_waste(t, s0, s1):
    show_only("vessel"); world(dark=1.0, light=0.0)
    vessel_state(t, 1.0, 1.0, 1.0, 0.5, h2=ease(t, WW("a_waste", "hydrogen", frac=0.65), WW("a_waste", "hydrogen", frac=0.65) + 0.8), dbr=1.0)
    cam(t, [(s0, V((0.3, -2.0, 0.9)), V((0.2, 0, 0)), 44), (s1, V((1.0, -2.3, 0.6)), V((0.6, 0, 0)), 46)])
    cut(t, s0, PURPLE)
    BIG(t, "5% light · 95% heat", s0 + 0.3, WW("a_waste", "water", frac=0.5), px=78, color="#ffb070")
    lab(t, VE["PF"] + V((-0.52, 0, 0.3)), "water cooling", WW("a_waste", "water", frac=0.5), s1, "#7ee0ff")
    lab(t, VE["PF"] + V((0.9, 0, 0.25)), "hydrogen sweeps tin away", WW("a_waste", "hydrogen", frac=0.65), s1, "#a8f0ff")
@group("q_catch")
def g_qcatch(t, s0, s1):
    show_only("hit"); world(studio=1.0, light=0.35, cam_rgb=(0.004, 0.004, 0.008), cam_mix=1, cam_light=1.0); HT["hair"].hide_render = True
    hit_state(t, 0, 0, 1, 0, 0.8, (t - s0) % 0.9)
    cam(t, [(s0, V((-300, -1400, 200)), V((60, 0, 0)), 38), (s1, V((-500, -2200, 320)), V((60, 0, 0)), 42)])
    cut(t, s0, PURPLE)
    BIG(t, "light flies everywhere", s0 + 0.2, s1, px=70, color="#c9a2ff")
    cut(t, s1, PURPLE)
@group("a_coll")
def g_coll(t, s0, s1):
    show_only("vessel"); world(dark=1.0, light=0.0)
    vessel_state(t, 1.0, 1.0, 1.0, ease(t, WW("a_coll", "catches", frac=0.6), WW("a_coll", "catches", frac=0.6) + 0.8), h2=0.4)
    cam(t, [(s0, V((-0.2, -1.6, 0.6)), V((-0.3, 0, 0)), 46), (WW("a_coll", "catches", frac=0.6), V((0.3, -2.4, 0.9)), V((0.4, 0, 0)), 46), (s1, V((1.2, -2.6, 0.7)), V((0.9, 0, 0)), 46)])
    lab(t, VE["PF"] + V((-0.45, 0, 0.36)), "the collector: 65 cm wide", s0 + 0.4, s1, "#ffd34d")
    lab(t, VE["IF"] + V((0, 0, 0.15)), "all to one point", WW("a_coll", "one", frac=0.85), s1 + 0.5, "#c9a2ff")
    lab(t, VE["PF"] + V((-1.0, 0, 0.08)), "laser in through the hole", s0 + 1.0, WW("a_coll", "catches", frac=0.6), "#ff8a7a")
    cut(t, s1, GOLD)

# ---------------------------------------------------------------- 6. mirrors made of layers
@group("q_mirror")
def g_qmirror(t, s0, s1):
    show_only("zm"); world(studio=1.0, light=0.35); zm_state(t)
    cam(t, [(s0, V((0.9, -1.1, 0.55)), V((0, 0, 0)), 34), (s1, V((0.6, -0.9, 0.45)), V((0, 0, 0.02)), 32)])
    cut(t, s0, GOLD)
    cut(t, s1, PURPLE)
@group("a_layers")
def g_layers(t, s0, s1):
    show_only("ml"); world(dark=1.0, light=0.0); ml_state(t)
    top = ML["top"]; tz = WW("a_layers", "forty", frac=0.35)
    cam(t, [(s0, V((-150, -900, 700)), V((0, 0, 150)), 40), (tz, V((-60, -420, 300)), V((0, 0, 200)), 40), (s1, V((-20, -140, top - 10)), V((0, 0, top - 25)), 40)])
    BIG(t, "a normal mirror can't", s0 + 0.2, tz, px=70, color="#ffffff")
    lab(t, V((70, 0, top - 2.5 - 1.4 - 6.9 * 3)), "molybdenum", tz + 0.3, s1, "#a8b8ff")
    lab(t, V((70, 0, top - 2.5 - 4.85 - 6.9 * 5)), "silicon", tz + 0.6, s1, "#e8dcc0")
    BIG(t, "40 pairs of layers", tz + 0.2, WW("a_layers", "Each", frac=0.75), px=72, color="#ffd34d")
    BIG(t, "each pair: 6.9 nm", WW("a_layers", "Each", frac=0.75), s1, px=72, color="#c9a2ff", sub="half the wavelength")
@group("a_choir")
def g_choir(t, s0, s1):
    show_only("ml"); world(dark=1.0, light=0.0); top = ML["top"]
    ml_state(t, inc=1.0, refl=clamp((t - FR("a_choir", 0.2)) / max(0.1, FR("a_choir", 0.75) - FR("a_choir", 0.2))))
    cam(t, [(s0, V((-20, -260, top + 20)), V((10, 0, top - 30)), 44), (s1, V((40, -360, top + 80)), V((40, 0, top - 10)), 44)])
    lab(t, V((-40, 0, top + 40)), "light in", s0 + 0.3, s1, "#c9a2ff")
    lab(t, V((50, 0, top + 40)), "tiny bounces add up", FR("a_choir", 0.4), s1, "#e6d0ff")
@group("a_lost")
def g_lost(t, s0, s1):
    show_only("ml"); world(dark=1.0, light=0.0); top = ML["top"]
    ml_state(t, inc=1.0, refl=1.0, heat=ease(t, WW("a_lost", "other", frac=0.3), WW("a_lost", "other", frac=0.3) + 0.8), ir=ease(t, WW("a_lost", "colours", frac=0.75), WW("a_lost", "colours", frac=0.75) + 0.5))
    cam(t, [(s0, V((40, -360, top + 80)), V((40, 0, top - 10)), 44), (s1, V((0, -460, top + 60)), V((0, 0, top - 40)), 46)])
    BIG(t, "70% bounces · 30% heat", s0 + 0.3, WW("a_lost", "colours", frac=0.75), px=76, color="#ffb070")
    BIG(t, "leftover laser light: filtered out", WW("a_lost", "colours", frac=0.75), s1, px=60, color="#ff8a7a")
    cut(t, s1, GOLD)
@group("a_smooth")
def g_smooth(t, s0, s1):
    show_only("zm"); world(studio=1.0, light=0.35); zm_state(t)
    cam(t, [(s0, V((0.6, -0.9, 0.45)), V((0, 0, 0.02)), 32), (s1, V((-0.4, -0.75, 0.3)), V((0, 0, 0.03)), 30)])
    cut(t, s0, GOLD)
    BIG(t, "the most precise mirrors in the world", s0 + 0.2, WW("a_smooth", "If", frac=0.45), px=58, color="#ffffff", sub="made by ZEISS, Germany")
    BIG(t, "as big as Germany?", WW("a_smooth", "If", frac=0.45), WW("a_smooth", "tallest", frac=0.7), px=72, color="#ffd34d")
    BIG(t, "tallest bump: 0.1 mm", WW("a_smooth", "tallest", frac=0.7), s1, px=80, color="#7ee0ff")
    cut(t, s1, PURPLE)
@group("a_count")
def g_count(t, s0, s1):
    show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 1.0, 1.0, 1.0, 1.0, t)
    M = FA["M"]; pth = FA["path"]
    cam(t, [(s0, M + V((-3.5, -6.5, 2.8)), M + V((-1.0, 0, 1.6)), 48), (s1, M + V((1.5, -5.0, 2.4)), M + V((1.0, 0, 1.9)), 44)])
    cut(t, s0, PURPLE)
    n = int(clamp((t - FR("a_count", 0.2)) / max(0.1, FR("a_count", 0.85) - FR("a_count", 0.2))) * 10); pct = 100 * 0.7 ** n
    BIG(t, f"{pct:.0f}% left" if pct >= 10 else f"{pct:.1f}% left", s0 + 0.2, s1, px=92, color="#c9a2ff", sub=f"after {n} mirror{'s' if n != 1 else ''}")
    cut(t, s1, GOLD)

# ---------------------------------------------------------------- 7. the mask, shrink, scan
@group("q_draw")
def g_qdraw(t, s0, s1):
    show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 1.0, 1.0, 0, 0, 0)
    pth = FA["path"]; cam(t, [(s0, pth[5] + V((0.6, -1.6, 0.2)), pth[5], 44), (s1, pth[5] + V((0.3, -0.8, -0.3)), pth[5], 40)])
    lab(t, pth[5] + V((0, 0, 0.1)), "the mask", s0 + 0.4, s1, "#ffd34d")
    cut(t, s1, GOLD)
@group("a_mask")
def g_mask(t, s0, s1):
    show_only("mask"); world(dark=1.0, light=0.0); top = MK_["top"]
    mask_state(t, inc=ease(t, s0 + 0.5, s0 + 1.2), out=ease(t, WW("a_mask", "bare", frac=0.55), WW("a_mask", "bare", frac=0.55) + 0.6))
    cam(t, [(s0, V((-300, -1100, 700)), V((0, 0, 260)), 40), (s1, V((-120, -800, 420)), V((0, 0, 300)), 40)])
    cut(t, s0, GOLD)
    BIG(t, "the mask is a mirror too", s0 + 0.2, WW("a_mask", "dark", frac=0.4), px=66, color="#ffffff")
    lab(t, V((-240, 0, top + 70)), "dark metal: swallows light", WW("a_mask", "dark", frac=0.4), s1, "#ff8a7a")
    lab(t, V((0, 0, top + 30)), "bare mirror: light bounces", WW("a_mask", "bare", frac=0.55), s1, "#c9a2ff")
    lab(t, V((-160, 0, top + 250)), "shadow", WW("a_mask", "shadow", frac=0.9), s1 + 0.3, "#9aa0b0")
    cut(t, s1, PURPLE)
@group("a_shrink")
def g_shrink(t, s0, s1):
    show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 1.0, 1.0, 1.0, 1.0, t)
    pth = FA["path"]; M = FA["M"]; T0 = s0 + 0.3
    off = litho_state(1.0, (t - T0) * 0.35, ease(t, T0, T0 + 0.6), 0.0, W_["cam"].location)
    cam(t, [(s0, M + V((1.6, -2.6, 2.2)), M + V((1.2, 0, 2.0)), 50), (s1, M + V((1.9, -2.2, 1.5)), M + V((1.3, 0, 1.4)), 46)])
    off = litho_state(1.0, (t - T0) * 0.35, ease(t, T0, T0 + 0.6), 0.0, W_["cam"].location)
    cut(t, s0, PURPLE)
    BIG(t, "4 x smaller", WW("a_shrink", "shrink", frac=0.55), s1, px=88, color="#c9a2ff", sub="the mirrors shrink the drawing")
    lab(t, pth[5] + V((0, 0, -0.01)), "drawing: 4 x bigger here", s0 + 0.3, WW("a_shrink", "shrink", frac=0.55), "#ffd34d")
    cut(t, s1, PURPLE)
@group("a_scan")
def g_scan(t, s0, s1):
    show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 1.0, 1.0, 1.0, 1.0, t)
    pth = FA["path"]; T0 = s0; uq = clamp((t - T0) / max(0.1, s1 - T0)); done = 0.9 * uq * 6 + 40 * uq ** 3
    cam(t, [(s0, pth[-1] + V((0.25, -0.55, 0.32)), pth[-1], 40), (s1, pth[-1] + V((0.1, -0.35, 0.28)), pth[-1], 36)])
    off = litho_state(0.6, (t - T0) * 0.35, 0.6, done, W_["cam"].location)
    WF_ = pth[-1]; FA["wafer"].location = WF_ - off; FA["wstage"].location = WF_ - off + V((0, 0, -0.12)); FA["resist"].location = FA["wafer"].location + V((0, 0, 0.000775 / 2 + 0.00003))
    FA["mask"].location = FA["mk"] + V((0, 0, 0.02)) + V((off.x * 4, -off.y * 4, 0)) * 0.25   # the mask races the other way
    cut(t, s0, PURPLE)
    lab(t, pth[-1] + V((0, 0, 0.01)), "the slit of light", s0 + 0.4, FR("a_scan", 0.5), "#e6d0ff")
    BIG(t, "220 wafers every hour", FR("a_scan", 0.55), s1, px=76, color="#ffffff")
    cut(t, s1, GOLD)

# ---------------------------------------------------------------- 8. the wafer and its coat
@group("q_wafer")
def g_qwafer(t, s0, s1):
    show_only("pkg"); world(studio=1.0, light=0.5); package_state(t, 0, 0, 0, 0)
    P_ = PKG; cam(t, [(s0, P_ + V((0.0, -0.42, 0.3)), P_, 34), (s1, P_ + V((0.05, -0.38, 0.26)), P_, 34)])
    cut(t, s0, GOLD)
@group("a_wafer")
def g_wafer(t, s0, s1):
    show_only("pkg"); world(studio=1.0, light=0.5); package_state(t, 0, 0, 0, 0)
    P_ = PKG; cam(t, [(s0, P_ + V((0.05, -0.38, 0.26)), P_, 34), (s1, P_ + V((-0.12, -0.32, 0.2)), P_, 34)])
    BIG(t, "a wafer: 30 cm across", s0 + 0.2, WW("a_wafer", "Silicon", frac=0.55), px=72, color="#ffffff", sub="pure silicon, thinner than a coin")
    BIG(t, "silicon: made from sand", WW("a_wafer", "Silicon", frac=0.55), WW("a_wafer", "Hundreds", frac=0.75), px=70, color="#ffd34d")
    BIG(t, "hundreds of chips on one", WW("a_wafer", "Hundreds", frac=0.75), s1, px=70, color="#7ee0ff")
    cut(t, s1, (255, 200, 90))
def coat_times():
    td = WW("a_coat", "few", frac=0.55); ts = WW("a_coat", "spins", frac=0.85); te = FR("a_spread", 0.45); tb = WW("a_spread", "baked", frac=0.72)
    return td, ts, te, tb
@group("q_burn")
def g_qburn(t, s0, s1):
    show_only("coat"); world(dark=1.0, light=0.0); coat_state(t)
    cam(t, [(s0, V((0.45, -0.7, 0.5)), V((0, 0.05, 0.03)), 34), (s1, V((0.35, -0.6, 0.42)), V((0, 0.0, 0.03)), 34)])
    cut(t, s0, (255, 200, 90))
@group("a_coat")
def g_coat(t, s0, s1):
    show_only("coat"); world(dark=1.0, light=0.0); td, ts, te, tb = coat_times()
    spin_k = ease(t, ts, ts + 1.0); ang = 0.0 if t < ts else (t - ts) * 2.4 * spin_k
    coat_state(t, drip=float(td - 0.3 < t < ts - 0.2), puddle=ease(t, td, ts - 0.1), spin=spin_k, spread=ease(t, ts + 0.3, te), ang=ang, arm=1 - ease(t, ts - 0.4, ts + 0.4))
    cam(t, [(s0, V((0.35, -0.6, 0.42)), V((0, 0.0, 0.03)), 34), (td, V((0.12, -0.3, 0.22)), V((0, 0, 0.05)), 32), (s1, V((0.2, -0.42, 0.3)), V((0, 0, 0.04)), 34)])
    BIG(t, "not quite!", s0 + 0.1, WW("a_coat", "First", frac=0.12), px=84, color="#ffd34d")
    lab(t, V((0, 0, 0.06)), "photoresist: a light-sensitive liquid", WW("a_coat", "photoresist", frac=0.45), s1, "#ffb020")
    BIG(t, "3,000 turns a minute", ts + 0.3, s1 + 2, px=72, color="#ffffff", sub="(shown slowed down)")
@group("a_spread")
def g_spread(t, s0, s1):
    show_only("coat"); world(dark=1.0, light=0.0); td, ts, te, tb = coat_times()
    ang = (t - ts) * 2.4; coat_state(t, spin=1.0, puddle=1.0, spread=ease(t, ts + 0.3, te), ang=ang, arm=0.0, bake=ease(t, tb, tb + 0.8))
    HP = CO["HP"]
    if t < tb - 0.2: cam(t, [(s0, V((0.2, -0.42, 0.3)), V((0, 0, 0.04)), 34), (tb - 0.2, V((0.1, -0.3, 0.16)), V((0, 0.02, 0.045)), 30)])
    else: cam(t, [(tb - 0.2, HP + V((0.35, -0.45, 0.35)), HP + V((0, 0, 0.03)), 36), (s1, HP + V((0.25, -0.4, 0.28)), HP + V((0, 0, 0.03)), 34)])
    cut(t, tb - 0.2, ORANGE)
    BIG(t, "50 nm thin", WW("a_spread", "fifty", frac=0.35), tb - 0.2, px=84, color="#ffb020", sub="more than 1,000 x thinner than a hair")
    lab(t, HP + V((0, 0, 0.16)), "baked on a hot plate (about 100 °C)", tb + 0.2, s1, "#ffb070")
    cut(t, s1, PURPLE)

# ---------------------------------------------------------------- 9. expose, bake, develop (nanometres)
XC0 = (V((-230, -520, 430)), V((210, 120, 120)), 40)
def xs_look(t, keys): cam(t, keys)
A_DONE = dict(res=1, expose=1, acid=1, peb=1, dev=1, etch=1, strip=1, bar=1, plate=1, cmp=1)
B_OFF = dict(show=0.0, dep=0.0)
@group("a_expose")
def g_expose(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0)
    ta = WW("a_expose", "frees", frac=0.7)
    kA = dict(res=1, acid=clamp((t - ta + 0.6) / 1.4))
    xs_state(t, kA, B_OFF, dict(photons=ease(t, s0 + 0.3, s0 + 1.0)))
    xs_look(t, [(s0, V((-260, -620, 470)), V((210, 100, 140)), 40), (s1, V((-60, -360, 300)), V((160, 40, 160)), 40)])
    cut(t, s0, PURPLE)
    lab(t, V((60, 0, 260)), "EUV light (from the mask's bright parts)", s0 + 0.4, WW("a_expose", "doesn't", frac=0.35), "#e6d0ff")
    BIG(t, "it doesn't burn: it changes", WW("a_expose", "doesn't", frac=0.35), ta, px=64, color="#ffffff")
    lab(t, V((60, 0, 165)), "tiny bits of acid", ta, s1, "#a0ff7a")
    lab(t, V((130, 0, 180)), "photoresist (50 nm)", s0 + 0.8, s1, "#ffb020")
@group("a_peb")
def g_peb(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0); pk = ease(t, s0 + 0.4, FR("a_peb", 0.85))
    xs_state(t, dict(res=1, acid=1, peb=pk), B_OFF, dict(heat=math.sin(math.pi * clamp((t - s0) / max(0.1, s1 - s0)))))
    xs_look(t, [(s0, V((-60, -360, 300)), V((160, 40, 160)), 40), (s1, V((-120, -430, 330)), V((170, 60, 150)), 40)])
    BIG(t, "baked again", s0 + 0.2, FR("a_peb", 0.45), px=72, color="#ffb070")
    lab(t, V((60, 0, 175)), "the acid changes it: now it can dissolve", FR("a_peb", 0.45), s1, "#c9a2ff")
@group("a_develop")
def g_develop(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0); tw = WW("a_develop", "wash", frac=0.4)
    dv = ease(t, tw - 0.2, tw + 1.6); dl = clamp((t - (s0 + 0.5)) / max(0.5, (tw + 2.2) - (s0 + 0.5)))
    xs_state(t, dict(res=1, acid=1, peb=1, dev=dv), B_OFF, dict(devliq=dl * (1 if dl < 0.98 else 0)))
    xs_look(t, [(s0, V((-120, -430, 330)), V((170, 60, 150)), 40), (FR("a_develop", 0.6), V((-80, -400, 280)), V((170, 60, 150)), 40), (s1, V((-200, -520, 420)), V((200, 100, 130)), 40)])
    lab(t, V((40, 0, 205)), "developer", s0 + 0.6, tw, "#bfe6ff")
    lab(t, V((60, 0, 190)), "where light hit: washed away", tw + 0.3, WW("a_develop", "stencil", frac=0.8), "#c9a2ff")
    lab(t, V((140, 0, 192)), "in shadow: stays", WW("a_develop", "shadow", frac=0.6), WW("a_develop", "stencil", frac=0.8), "#ffb020")
    BIG(t, "a stencil", WW("a_develop", "stencil", frac=0.8), s1, px=84, color="#ffb020", sub="with the chip's lines cut into it")
@group("q_lines")
def g_qlines(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0)
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1), B_OFF, {})
    xs_look(t, [(s0, V((-200, -520, 420)), V((200, 100, 130)), 40), (s1, V((-150, -470, 380)), V((200, 100, 130)), 40)])

# ---------------------------------------------------------------- 10. etch, strip
@group("a_etch")
def g_etch(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0); tp = WW("a_etch", "plasma", frac=0.55)
    et = ease(t, tp + 0.3, s1 - 0.3); zt = ZA1 - (ZA1 - ZA0) * et
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1, etch=et), B_OFF, dict(plasma=ease(t, tp - 0.3, tp + 0.3) * (1 - ease(t, s1 - 0.4, s1)), floor=zt))
    xs_look(t, [(s0, V((-150, -470, 380)), V((200, 100, 130)), 40), (tp, V((-120, -440, 330)), V((190, 80, 120)), 40), (s1, V((-80, -380, 260)), V((170, 60, 110)), 40)])
    BIG(t, "only a stencil", s0 + 0.1, WW("a_etch", "Under", frac=0.25), px=72, color="#ffb020")
    lab(t, V((40, 0, 120)), "insulator (glass-like)", WW("a_etch", "Under", frac=0.25), tp, "#bfe6ff")
    lab(t, V((200, 0, 300)), "plasma: a hot glowing gas", tp, s1, "#f0a0ff")
    lab(t, V((60, 0, 100)), "trenches dug", FR("a_etch", 0.8), s1 + 0.4, "#ffffff")
@group("a_strip")
def g_strip(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0)
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1, etch=1, strip=ease(t, s0 + 0.2, FR("a_strip", 0.5))), B_OFF, {})
    xs_look(t, [(s0, V((-80, -380, 260)), V((170, 60, 110)), 40), (s1, V((-100, -360, 240)), V((160, 50, 105)), 38)])
    lab(t, V((60, 0, 125)), "empty trenches: where the wires go", FR("a_strip", 0.55), s1, "#ffffff")

# ---------------------------------------------------------------- 11. copper
@group("q_fill")
def g_qfill(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0)
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1, etch=1, strip=1), B_OFF, {})
    xs_look(t, [(s0, V((-100, -360, 240)), V((160, 50, 105)), 38), (s1, V((-40, -240, 190)), V((110, 30, 110)), 36)])
@group("a_barrier")
def g_barrier(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0); tb = WW("a_barrier", "first", frac=0.5)
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1, etch=1, strip=1, bar=float(t > tb)), B_OFF, {})
    xs_look(t, [(s0, V((-140, -380, 280)), V((140, 60, 120)), 38), (tb, V((-40, -230, 190)), V((90, 20, 115)), 34), (s1, V((10, -140, 150)), V((80, 20, 118)), 32)])
    BIG(t, "copper!", s0 + 0.1, WW("a_barrier", "would", frac=0.3), px=96, color="#ff9a5a")
    lab(t, V((50, 0, 120)), "tantalum wall: 2 nm thin", tb + 0.3, s1, "#a8b8ff")
@group("a_plate")
def g_plate(t, s0, s1):
    tm = FR("a_plate", 0.42)
    if t < tm:
        show_only("bath"); world(dark=1.0, light=0.0); bath_state(t, lower=ease(t, s0, s0 + 1.4), ions=ease(t, s0 + 1.0, s0 + 1.6), spin=1.0)
        cam(t, [(s0, V((0.45, -0.85, 0.55)), V((0, 0, 0.18)), 36), (tm, V((0.3, -0.62, 0.36)), V((0, 0, 0.2)), 34)])
        cut(t, s0, (255, 170, 90))
        lab(t, V((0, 0, 0.12)), "copper dissolved in liquid (blue)", s0 + 0.6, tm, "#7ab8ff")
        lab(t, V((0, 0, 0.04)), "copper (+)", s0 + 1.0, tm, "#ff9a5a"); lab(t, V((0, 0, 0.3)), "wafer, face down (-)", s0 + 1.4, tm, "#ffffff")
        cut(t, tm, (140, 200, 255))
        return
    show_only("xs"); world(dark=1.0, light=0.0); pl = ease(t, tm + 0.3, s1 - 0.2)
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1, etch=1, strip=1, bar=1, plate=pl), B_OFF, dict(bath=1.0 - ease(t, s1 - 0.6, s1), bath_z=ZA1 + 2))
    xs_look(t, [(tm, V((-60, -300, 230)), V((120, 40, 120)), 38), (s1, V((-120, -400, 300)), V((170, 60, 130)), 40)])
    lab(t, V((60, 0, 230)), "copper atoms (from the bath)", tm + 0.3, s1, "#7ab8ff")
    lab(t, V((60, 0, 120)), "grows from the bottom up", FR("a_plate", 0.7), s1, "#ff9a5a")
@group("a_cmp")
def g_cmp(t, s0, s1):
    tm = FR("a_cmp", 0.35)
    if t < tm:
        show_only("cmp"); world(dark=1.0, light=0.0); cmp_state(t)
        cam(t, [(s0, V((0.55, -1.0, 0.7)), V((0.05, 0, 0)), 38), (tm, V((0.35, -0.75, 0.42)), V((0.1, 0, 0.02)), 36)])
        cut(t, s0, (140, 200, 255))
        lab(t, V((0.18, 0.04, 0.1)), "wafer, face down", s0 + 0.5, tm, "#ffffff"); lab(t, V((-0.25, 0.2, 0.0)), "polishing pad + slurry", s0 + 0.8, tm, "#ffd34d")
        cut(t, tm, (255, 170, 90))
        return
    show_only("xs"); world(dark=1.0, light=0.0); cm = ease(t, tm + 0.3, FR("a_cmp", 0.8))
    xs_state(t, dict(res=1, acid=1, peb=1, dev=1, etch=1, strip=1, bar=1, plate=1, cmp=cm), B_OFF, dict(pad=clamp((t - tm - 0.1) / max(0.1, FR("a_cmp", 0.82) - tm)), pad_z=ZA1 + 2 + 20 * (1 - cm)))
    xs_look(t, [(tm, V((-120, -400, 300)), V((170, 60, 130)), 40), (s1, V((-90, -360, 240)), V((170, 60, 110)), 38)])
    BIG(t, "these are the wires", WW("a_cmp", "Those", frac=0.85), s1 + 0.3, px=80, color="#ff9a5a")

# ---------------------------------------------------------------- 12. the second level, floors
@group("q_two")
def g_qtwo(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0)
    xs_state(t, A_DONE, B_OFF, {})
    xs_look(t, [(s0, V((-90, -360, 240)), V((170, 60, 110)), 38), (s1, V((-420, -480, 480)), V((200, 120, 140)), 40)])
@group("a_two")
def g_two(t, s0, s1):
    show_only("xs"); world(dark=1.0, light=0.0)
    # coat, print, wash, dig, fill, polish: each on its word
    w = lambda word, f: WW("a_two", word, frac=f)
    tdep = w("new", 0.12); tco = w("coat", 0.45); tpr = w("print", 0.5); twa = w("wash", 0.55); tdi = w("dig", 0.6); tfi = w("fill", 0.65); tpo = w("polish", 0.7)
    kB = dict(show=1.0, dep=ease(t, tdep, tdep + 1.0), res=ease(t, tco, tco + 0.4), acid=ease(t, tpr, tpr + 0.4), peb=ease(t, tpr + 0.3, tpr + 0.6), dev=ease(t, twa, twa + 0.4),
              etch=ease(t, tdi, tdi + 0.6), strip=ease(t, tdi + 0.6, tdi + 0.9), bar=float(t > tfi), plate=ease(t, tfi, tfi + 0.7), cmp=ease(t, tpo, tpo + 0.6))
    xs_state(t, A_DONE, kB, dict(photons=float(tpr - 0.2 < t < tpr + 0.5), phB=1, plasma=float(tdi < t < tdi + 0.6), floor=ZBT, bath=float(tfi < t < tfi + 0.7), bath_z=ZB1 + 2, pad=clamp((t - tpo) / 0.7), pad_z=ZB1 + 2))
    xs_look(t, [(s0, V((-420, -480, 480)), V((200, 120, 140)), 40), (tdi, V((-460, -240, 420)), V((120, 120, 160)), 40), (s1, V((-330, -90, 300)), V((110, 120, 150)), 40)])
    BIG(t, "coat · print · wash · dig · fill · polish", tco, w("holes", 0.75), px=54, color="#ffffff")
    lab(t, V((25, 30, 160)), "a hole down: a via", w("holes", 0.75), s1 + 0.4, "#ff9a5a")
    lab(t, V((25, 120, 185)), "floor 2", w("holes", 0.75), s1 + 0.4, "#ffd34d"); lab(t, V((25, 120, 125)), "floor 1", w("holes", 0.75), s1 + 0.4, "#ffd34d")
@group("a_floors")
def g_floors(t, s0, s1):
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
    nano_state(t, dict(devs=1.0, wires=1.0, surround=1.0, ewire=0.6))
    N_ = NANO; c = N_ + V((NG * GP * 0.5, NS * SP_ * 0.5, 300))
    cam(t, [(s0, c + V((-3400, -4600, 4200)), c + V((0, 0, 500)), 40), (s1, c + V((-1900, -3100, 2400)), c + V((0, 0, 400)), 38)])
    cut(t, s0, PURPLE)
    BIG(t, "more than a dozen floors", s0 + 0.2, WW("a_floors", "Only", frac=0.6), px=72, color="#ff9a5a", sub="like highways stacked up")
    BIG(t, "EUV: only the tiniest floors", WW("a_floors", "Only", frac=0.6), s1, px=66, color="#c9a2ff")

# ---------------------------------------------------------------- 13. zeros and ones
@group("q_bits")
def g_qbits(t, s0, s1):
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
    nano_state(t, dict(devs=1.0, wires=1.0, surround=1.0, ewire=0.6))
    N_ = NANO; c = N_ + V((NG * GP * 0.5, NS * SP_ * 0.5, 300))
    cam(t, [(s0, c + V((-2600, -5200, 3400)), c + V((0, 0, 500)), 42), (s1, c + V((-2000, -4200, 2700)), c + V((0, 0, 400)), 42)])
    BIG(t, "0 and 1?", s0 + 0.3, s1, px=110, color="#7ee0ff")
    cut(t, s1, CYAN)
@group("a_carry")
def g_carry(t, s0, s1):
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
    clipz = lerp(2000, 40, ease(t, s0, FR("a_carry", 0.6)))
    nano_state(t, dict(devs=1.0, wires=1.0, clip=clipz, ewire=0.8))
    h = NA["hero_at"]; cam(t, [(s0, h + V((700, -700, 900)), h + V((100, 100, 60)), 42), (s1, h + V((320, -260, 200)), h + V((40, 40, 20)), 42)])
    cut(t, s0, CYAN)
    BIG(t, "copper carries them", s0 + 0.2, WW("a_carry", "At", frac=0.5), px=72, color="#ff9a5a")
    BIG(t, "transistors: billions of switches", WW("a_carry", "At", frac=0.5), s1, px=64, color="#ffd34d")
    cut(t, s1, CYAN)
@group("a_volt")
def g_volt(t, s0, s1):
    show_only("bit"); world(dark=1.0, light=0.0); t1 = WW("a_volt", "one", frac=0.5)
    bit_state(t, vdd=1.0, inp=ease(t, t1 - 1.2, t1), gate=0.0)
    cam(t, [(s0, V((-180, -300, 230)), V((0, 40, 50)), 42), (s1, V((-120, -230, 170)), V((0, 60, 50)), 40)])
    cut(t, s0, CYAN)
    lab(t, V((0, 260, 95)), "less than 1 volt = 1", t1, s1 + 4, "#7ee0ff")
    lab(t, V((19, -260, 95)), "no push = 0", WW("a_volt", "zero", frac=0.9), s1 + 4, "#9aa0b0")
    lab(t, V((0, 0, 60)), "a transistor (a switch)", s0 + 0.4, t1, "#ffd34d")
@group("a_switch")
def g_switch(t, s0, s1):
    tb = WW("a_switch", "Billions", frac=0.6)
    if t < tb:
        show_only("bit"); world(dark=1.0, light=0.0); tg = s0 + 0.6
        bit_state(t, vdd=1.0, inp=1.0, gate=ease(t, tg, tg + 0.4), flow=ease(t, tg + 0.3, tg + 0.8), out=ease(t, tg + 0.8, tb - 0.6))
        cam(t, [(s0, V((-120, -230, 170)), V((0, 60, 50)), 40), (tg + 1.0, V((-60, -150, 110)), V((0, 0, 30)), 38), (tb, V((120, -340, 220)), V((10, -120, 60)), 40)])
        lab(t, V((0, 0, 55)), "gate gets a 1: switch ON", tg, tb, "#ffd34d")
        lab(t, V((19, -200, 95)), "next wire: now a 1", tg + 1.2, tb, "#7ee0ff")
        cut(t, tb, CYAN)
        return
    show_only("nano"); world(dark=1.0, light=0.4, cam_rgb=(0.01, 0.012, 0.02), cam_mix=1)
    nano_state(t, dict(devs=1.0, wires=1.0, clip=60, ewire=1.0, gate=1.0))
    h = NA["hero_at"]; cam(t, [(tb, h + V((-300, -500, 360)), h + V((100, 100, 30)), 44), (s1, h + V((-700, -1100, 800)), h + V((300, 300, 30)), 46)])
    BIG(t, "billions of times a second", tb + 0.2, s1, px=70, color="#7ee0ff")
    cut(t, s1, PURPLE)
@group("a_end")
def g_end(t, s0, s1):
    te = FR("a_end", 0.55)
    if t < te:
        show_only("hit"); world(studio=1.0, light=0.35, cam_rgb=(0.004, 0.004, 0.008), cam_mix=1, cam_light=1.0); HT["hair"].hide_render = True
        tp = s0 + 0.5; tm = s0 + 1.3
        hit_state(t, 200 * (1 - ease(t, s0, tp - 0.05)), clamp(1 - abs(t - tp) / 0.15), ease(t, tp, tp + 0.6), clamp(1 - abs(t - tm) / 0.15), ease(t, tm, tm + 0.12), t - tm if t >= tm else -1.0)
        cam(t, [(s0, V((-100, -360, 50)), V((0, 0, 0)), 30), (te, V((-350, -1500, 250)), V((60, 0, 0)), 38)])
        cut(t, s0, PURPLE); cut(t, te, GOLD)
        return
    show_only("fab"); world(studio=1.0, light=0.12); fab_state(t, 0, 0, 0, 0, 0)
    M = FA["M"]; cam(t, [(te, M + V((-6, -9, 2.4)), M + V((0, 0, 1.7)), 50), (s1, M + V((-16, -17, 5.0)), M + V((0, 0, 1.6)), 54)])
    BIG(t, "a drop of tin, a laser, perfect mirrors", te + 0.2, s1, px=56, color="#ffffff")

def state(t):
    OV.clear()
    for m_ in BLINKS: m_.node_tree.nodes[m_["clock"]].outputs[0].default_value = t
    starts = [(0.0 if i == 0 else KT(k), fn) for i, (k, fn) in enumerate(GROUPS)]
    idx = 0
    for i, (s, fn) in enumerate(starts):
        if t >= s: idx = i
    s0 = starts[idx][0]; s1 = starts[idx + 1][0] if idx + 1 < len(starts) else DUR
    starts[idx][1](t, s0, s1)
    for n_, s_ in (("nano", 0.7), ("xs", 0.45), ("bit", 0.6), ("drop", 0.5), ("vessel", 0.6), ("atom", 0.6), ("laser", 0.5), ("wave", 0.5), ("ml", 0.4), ("mask", 0.4), ("air", 0.5), ("hit", 0.6)):
        c_ = bpy.data.collections.get(n_)
        lit = W_["world"]["dark"].inputs["Factor"].default_value < 0.5 and n_ == "wave"   # bright paper / pond: no bloom (it washes out)
        if c_ and not c_.hide_render and not lit: ov("bloom", s=s_, t0=t - 1, t1=t + 1)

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
    """'a_hit+0.5' or 'a_hit@0.3' (fraction of the line) or a plain number."""
    if "@" in spec: k, u = spec.split("@"); return FR(k, float(u))
    if "+" in spec and not spec[0].isdigit(): k, d = spec.split("+"); return KT(k) + float(d)
    return float(spec)
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    build()
    if cmd == "still":
        ts = [line_t(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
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
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "euv.blend"))
