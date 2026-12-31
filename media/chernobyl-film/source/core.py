# Shared Blender kit of our Cycles films (materials, meshes, people, camera, overlays, timeline), taken from the maps-traffic film.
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

STN = []
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names
ORDER = [l["key"] for l in json.load(open(os.path.join(ROOT, "script.json")))]
PRESENT = {l["key"] for l in LINES}
def KT(k):
    if k in PRESENT: return at(k)
    for k2 in ORDER[ORDER.index(k) + 1:]:
        if k2 in PRESENT: return at(k2)
    return DUR
def KE(k): return end(k) if k in PRESENT else KT(k)
def WW(k, word, n=0, frac=None):
    """Time of the n-th `word` of line k: exact ("The" is not "the" or "There"), else any spelling, else starting like it (else the fraction `frac`)."""
    if k not in PRESENT: return KT(k)
    c = lambda x: x[0].strip(",.?!:;'\""); hits = next((q for q in ([x for x in WORDS.get(k, []) if g(x)] for g in (lambda x: c(x) == word, lambda x: c(x).lower() == word.lower(), lambda x: c(x).lower().startswith(word.lower()))) if len(q) > n), [])
    return at(k) + hits[n][1] if len(hits) > n else at(k) + (frac or 0.0) * (end(k) - at(k))
def FR(k, u): return KT(k) + u * (KE(k) - KT(k))
TOP = 110 if LAND else 300
def PD(d): return d if LAND else d * 1.25
GROUPS = []; OV = []; CLIPS = {}
def reset_core():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    if os.environ.get("FILM_GPU"):   # a rented graphics card (kit/modal_render.py); everywhere else the processor
        pf = bpy.context.preferences.addons["cycles"].preferences; pf.compute_device_type = os.environ["FILM_GPU"]; pf.get_devices(); use = [d for d in pf.devices if d.type == os.environ["FILM_GPU"]]
        assert use, "no graphics card found"; [setattr(d, "use", d in use) for d in pf.devices]; sc.cycles.device = "GPU"; sc.cycles.denoising_use_gpu = True; print("GPU", [d.name for d in use], flush=True)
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
    eb, es = env("kloofendal_overcast_puresky.exr"), env("photo_studio_01.exr")
    m1 = nt.nodes.new("ShaderNodeMix"); m1.data_type = "RGBA"; L.new(eb.outputs["Color"], m1.inputs["A"]); L.new(es.outputs["Color"], m1.inputs["B"])
    m2 = nt.nodes.new("ShaderNodeMix"); m2.data_type = "RGBA"; L.new(m1.outputs["Result"], m2.inputs["A"]); m2.inputs["B"].default_value = (0.004, 0.005, 0.007, 1)
    bg = nt.nodes.new("ShaderNodeBackground"); L.new(m2.outputs["Result"], bg.inputs["Color"])
    # the camera sees the backdrop colour (or the HDRI) separately from what lights the set
    lp = nt.nodes.new("ShaderNodeLightPath"); bgc = nt.nodes.new("ShaderNodeBackground"); mx = nt.nodes.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mx.inputs["Fac"]); L.new(bg.outputs["Background"], mx.inputs[1]); L.new(bgc.outputs["Background"], mx.inputs[2])
    m3 = nt.nodes.new("ShaderNodeMix"); m3.data_type = "RGBA"; L.new(m2.outputs["Result"], m3.inputs["A"]); L.new(m3.outputs["Result"], bgc.inputs["Color"])
    out = nt.nodes.new("ShaderNodeOutputWorld"); L.new(mx.outputs["Shader"], out.inputs["Surface"])
    W_["world"] = dict(eb=eb, rot=mp, studio=m1, dark=m2, bg=bg, camcol=m3, camstr=bgc)
def world(rotz=0.0, studio=0.0, dark=0.0, light=1.0, cam_rgb=None, cam_mix=0.0, cam_light=None, dark_rgb=(0.004, 0.005, 0.007)):
    """Per station: which HDRI lights it (studio 0..1), how dark (dark 0..1), its strength; what the camera sees behind."""
    w = W_["world"]; w["rot"].inputs["Rotation"].default_value[2] = rotz
    w["dark"].inputs["B"].default_value = (*dark_rgb, 1)
    w["studio"].inputs["Factor"].default_value = studio; w["dark"].inputs["Factor"].default_value = dark; w["bg"].inputs["Strength"].default_value = light
    if cam_rgb: w["camcol"].inputs["B"].default_value = (*cam_rgb, 1)
    w["camcol"].inputs["Factor"].default_value = cam_mix; w["camstr"].inputs["Strength"].default_value = light if cam_light is None else cam_light
W_ = {}   # handles to things the per-frame update needs
def rrect_pts(w, h, r, seg=8):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts
def world(rotz=0.0, studio=0.0, dark=0.0, light=1.0, cam_rgb=None, cam_mix=0.0, cam_light=None, dark_rgb=(0.004, 0.005, 0.007)):
    """Per station: which HDRI lights it (studio 0..1), how dark (dark 0..1), its strength; what the camera sees behind."""
    w = W_["world"]; w["rot"].inputs["Rotation"].default_value[2] = rotz
    w["dark"].inputs["B"].default_value = (*dark_rgb, 1)
    w["studio"].inputs["Factor"].default_value = studio; w["dark"].inputs["Factor"].default_value = dark; w["bg"].inputs["Strength"].default_value = light
    if cam_rgb: w["camcol"].inputs["B"].default_value = (*cam_rgb, 1)
    w["camcol"].inputs["Factor"].default_value = cam_mix; w["camstr"].inputs["Strength"].default_value = light if cam_light is None else cam_light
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
def mesh_obj(name, verts, faces, mat=None, smooth=False, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    return o
def box(name, c, s, mat, coll=None, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.location = c; (coll or bpy.context.scene.collection).objects.link(o); me.materials.append(mat)
    if bevel > 0:
        b = o.modifiers.new("bv", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "NONE"
    return o
def tex_mat(name, col, nor, rough=0.7, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage"); t.image = _img(col); L.new(t.outputs["Color"], b.inputs["Base Color"])
    n = N.new("ShaderNodeTexImage"); n.image = _img(nor, True); nm = N.new("ShaderNodeNormalMap"); L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough
    if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (0.9, 0.45, 0.3); b.inputs["Subsurface Scale"].default_value = 0.004
    return m
def bone_head(arm, b): return arm.matrix_world @ arm.pose.bones[b].head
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
        self.me.attributes["rot"].data.foreach_set("vector", flat_(rot if rot is not None else [(0, 0, 0)] * len(pos), 0.0))
        self.me.attributes["scl"].data.foreach_set("vector", flat_(scl if scl is not None else [(1, 1, 1)] * len(pos), 0.0))
        self.me.update()
def mat_val(m, v):
    if m and "val" in m: m.node_tree.nodes[m["val"]].outputs[0].default_value = v
def steel_mat(name="ss", rgb=(0.62, 0.62, 0.64), rough=0.28):
    m = flat(name, rgb, rough=rough, metal=1.0); b = m.node_tree.nodes["Principled BSDF"]; N = m.node_tree.nodes; L = m.node_tree.links
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 40; mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1, 1, 30); L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs["Vector"], nz.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = rough * 0.6; mr.inputs["To Max"].default_value = rough * 1.5
    L.new(nz.outputs["Fac"], mr.inputs["Value"]); L.new(mr.outputs[0], b.inputs["Roughness"]); return m   # brushed
def smooth_by_angle(o, deg=35):
    for p in o.data.polygons: p.use_smooth = True
    try: o.data.set_sharp_from_angle(angle=math.radians(deg))
    except Exception: pass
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
def ov(kind, **kw): OV.append(dict(k=kind, **kw))
def fill(t, tc, rgb, w=0.35):
    """A flash of colour peaking at tc (the cut between two scales happens under it)."""
    a = clamp(1 - abs(t - tc) / w)
    if a > 0: ov("fill", rgb=list(rgb), alpha=sm(a), t0=tc - 9, t1=tc + 9)
def lab(t, p, text, t0, t1, color="#ffffff", **kw):   # kw: dx, dy = where the word sits (px from the dot)
    if t0 <= t < t1: ov("label", p=list(p), text=text, t0=t0, t1=t1, color=color, **kw)
def big(t, text, t0, t1, y=300, px=92, color="#ffffff", sub=None, x=540):
    if t0 <= t < t1: ov("counter", text=text, t0=t0, t1=t1, y=y, px=px, color=color, sub=sub, x=x)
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
def curve_tube(name, pts, r, mat, cl, res=12):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = res
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts): bp.co = V(p); bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); cl.objects.link(o); cu.materials.append(mat); return o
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
def softbox(name, c, s, st, cl, tgt=None):
    o = box(name, c, s, emit(name + "_m", (1, 0.99, 0.97), st), cl); o.visible_camera = False; o.visible_shadow = False
    return o
def BIG(t, text, t0, t1, px=84, color="#ffffff", sub=None, y=None, x=None):
    big(t, text, t0, t1, y=TOP if y is None else y, px=px if LAND else int(px * 0.9), color=color, sub=sub, x=BW / 2 if x is None else x)
def group(first):
    def deco(fn): GROUPS.append((first, fn)); return fn
    return deco
def cam(t, keys, fov_scale=True):
    p, g, fv = path(t, keys); look(p, g, PD(fv) if fov_scale else fv)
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
def reach(arm, side, G, pole):
    """Two-bone reach: the wrist to G, the elbow toward `pole`."""
    B = lambda n: f"Bip01 {side} {n}"; S_, E_, H_ = (bone_head(arm, B(n)).copy() for n in ("UpperArm", "Forearm", "Hand")); l1, l2 = (E_ - S_).length, (H_ - E_).length; d = G - S_; D = min(d.length, (l1 + l2) * 0.997); u = d.normalized()
    a = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = math.sqrt(max(0.0, l1 * l1 - a * a)); p = pole - u * pole.dot(u); p.normalize(); E2 = S_ + u * a + p * h; aim(arm, B("UpperArm"), B("Forearm"), E2 - S_); aim(arm, B("Forearm"), B("Hand"), S_ + u * D - bone_head(arm, B("Forearm")))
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
