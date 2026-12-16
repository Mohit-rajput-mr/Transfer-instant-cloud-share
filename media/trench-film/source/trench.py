# The trench film, built and rendered in Blender (bpy 5.3, Cycles). Every object is made here in code from CC0 textures,
# CC0 Poly Haven props and MIT Rocketbox soldiers; the picture is a pure function of time t (s), like the three.js films.
#   /tmp/bv/bin/python trench.py still  t1,t2,...  [rs] [samples]   → build/still_<t>.png
#   /tmp/bv/bin/python trench.py frames a b        [rs] [samples]   → build/frames/%05d.png  (35 fps)
#   /tmp/bv/bin/python trench.py blend                              → build/trench.blend (to open in Blender)
# Units: metres. X across the trench (+x = the enemy side), Y along the hero bay, Z up; the field is z = 0.
import bpy, bmesh, math, json, os, sys, random
from mathutils import Vector, Matrix, Euler, noise

ROOT = os.path.dirname(os.path.abspath(__file__))
A = lambda *p: os.path.join(ROOT, "assets", *p)
OUT = os.path.join(ROOT, "build"); os.makedirs(OUT, exist_ok=True)
FPS = 35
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
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    sc.cycles.samples = 32; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 6
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False; sc.cycles.blur_glossy = 1.0
    sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.fps = FPS
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = 0.35
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGB"
    w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value[2] = math.radians(140)
    env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(A("hdri", "overcast_soil_puresky.exr"))
    bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"]); nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    W_["bg"] = bg
    # a soft, low sun through the overcast (gives the walls shape); its strength is animated with the weather
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 1.6; sun.angle = math.radians(12); sun.color = (1.0, 0.95, 0.88)
    so = bpy.data.objects.new("sun", sun); so.rotation_euler = Euler((math.radians(52), 0, math.radians(-128))); sc.collection.objects.link(so); W_["sun"] = sun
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
        dk.inputs["B"].default_value = (0.55, 0.52, 0.5, 1); L.new(c_out, dk.inputs["A"]); L.new(dk.outputs["Result"], bs.inputs["Base Color"])
        if bs.inputs["Roughness"].is_linked:
            rl = bs.inputs["Roughness"].links[0].from_socket; mx2 = N.new("ShaderNodeMix"); mx2.data_type = "FLOAT"
            L.new(val.outputs[0], mx2.inputs["Factor"]); L.new(rl, mx2.inputs["A"]); mx2.inputs["B"].default_value = 0.18; L.new(mx2.outputs["Result"], bs.inputs["Roughness"])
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
def wall(name, p0, p1, z0, z1, mat, step=0.05, amp=0.03, seed=0, normal_sign=1):
    """A vertical earth wall from p0 to p1 (xy), z0..z1, finely divided and pushed in/out by noise (lumps, spade marks)."""
    p0, p1 = V((p0[0], p0[1], 0)), V((p1[0], p1[1], 0)); L = (p1 - p0).length; d = (p1 - p0).normalized(); n = V((-d.y, d.x, 0)) * normal_sign
    nu, nv = max(2, int(L / step)), max(2, int((z1 - z0) / step)); vs = []; fs = []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, z = i / nu * L, z0 + j / nv * (z1 - z0); p = p0 + d * u; p.z = z
            q = V((p.x * 3.1 + seed, p.y * 3.1, z * 3.1)); off = amp * (noise.noise(q) + 0.45 * noise.noise(q * 3.3) + 0.2 * noise.noise(q * 9.0))
            vs.append(p + n * off)
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i; f = (a, a + 1, a + nu + 2, a + nu + 1); fs.append(f if normal_sign > 0 else f[::-1])
    return mesh_obj(name, vs, fs, mat, smooth=True)

# ---------------------------------------------------------------- the layout: fire bays and the jogs round each traverse
FLOOR = -2.05          # dug floor (the sump runs below the duckboards)
DUCK = -1.72           # duckboard top
STEP = -1.0            # fire-step top
XR, XF, XS = -0.55, 0.45, 1.0     # rear wall, front wall below the step, front wall above the step
BAYS = [(-5.0, 5.0)] + [(y0 + s * 13 * k, y1 + s * 13 * k) for k in (1, 2) for s in (1, -1) for (y0, y1) in [(-5.0, 5.0)]]
def corridors(bay):
    """Floor rectangles (x0, x1, y0, y1) of one bay and the jog to the next bay (+y side)."""
    y0, y1 = bay
    return [(XR, XS, y0, y1), (-3.55, XR, y1 - 1.0, y1), (-3.55, -2.55, y1 - 1.0, y1 + 3.0), (-3.55, XR, y1 + 2.0, y1 + 3.0)]
def all_corridors():
    out = []
    for b in sorted(BAYS): out += corridors(b) if b[1] < 40 else [corridors(b)[0]]
    out += [(-3.55, XR, -18.0 - 3.0, -18.0 - 2.0)]   # the jog into the far bay at y −31..−21 is closed by its own +y jog
    return out
CORR = all_corridors()
def in_corr(x, y, pad=0.0):
    return any(x0 - pad <= x <= x1 + pad and y0 - pad <= y <= y1 + pad for (x0, x1, y0, y1) in CORR)
def field_h(x, y):     # the gentle roll of a French field, flat (z = 0) along the trench line so walls meet it cleanly
    k = sm((abs(x + 1.2) - 5.0) / 14.0)
    return k * (0.5 * noise.noise(V((x * 0.02, y * 0.02, 1.7))) + 0.08 * noise.noise(V((x * 0.15, y * 0.15, 3.1))))

NEAR = (-12.0, 12.0, -40.0, 40.0)
def ground_mat():
    """Field: grass, turning to trampled mud near the trench (attribute 'mud') and everywhere as the war goes on (value 'war')."""
    m = bpy.data.materials.new("ground"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N["Principled BSDF"]); out = N["Material Output"]
    tc = N.new("ShaderNodeTexCoord")
    def layer(tex, scale, rough_mul):
        d = A("tex", tex); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / scale,) * 3; L.new(tc.outputs["Object"], mp.inputs["Vector"])
        def tx(f, nc):
            t = N.new("ShaderNodeTexImage"); t.image = _img(os.path.join(d, f), nc); t.projection = "BOX"; t.projection_blend = 0.25; L.new(mp.outputs["Vector"], t.inputs["Vector"]); return t
        b = N.new("ShaderNodeBsdfPrincipled"); L.new(tx("diff.jpg", False).outputs["Color"], b.inputs["Base Color"])
        r = tx("rough.jpg", True); mr = N.new("ShaderNodeMath"); mr.operation = "MULTIPLY"; mr.inputs[1].default_value = rough_mul; L.new(r.outputs["Color"], mr.inputs[0]); L.new(mr.outputs[0], b.inputs["Roughness"])
        n = tx("nor.jpg", True); nm = N.new("ShaderNodeNormalMap"); L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
        return b
    bg_, bd_ = layer("sparse_grass", 2.2, 1.0), layer("farm_soil", 2.4, 0.85)
    attr = N.new("ShaderNodeAttribute"); attr.attribute_name = "mud"
    war = N.new("ShaderNodeValue"); war.outputs[0].default_value = 0.0; m["war"] = war.name
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.35; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    wm = N.new("ShaderNodeMath"); wm.operation = "MULTIPLY"; L.new(war.outputs[0], wm.inputs[0]); L.new(nz.outputs["Fac"], wm.inputs[1])
    w2 = N.new("ShaderNodeMath"); w2.operation = "MULTIPLY_ADD"; L.new(wm.outputs[0], w2.inputs[0]); w2.inputs[1].default_value = 1.6; L.new(war.outputs[0], w2.inputs[2])
    mx = N.new("ShaderNodeMath"); mx.operation = "MAXIMUM"; L.new(attr.outputs["Fac"], mx.inputs[0]); L.new(w2.outputs[0], mx.inputs[1])
    cl = N.new("ShaderNodeMapRange"); cl.inputs["From Min"].default_value = 0.35; cl.inputs["From Max"].default_value = 0.6; L.new(mx.outputs[0], cl.inputs["Value"])
    ms = N.new("ShaderNodeMixShader"); L.new(cl.outputs["Result"], ms.inputs["Fac"]); L.new(bg_.outputs["BSDF"], ms.inputs[1]); L.new(bd_.outputs["BSDF"], ms.inputs[2])
    L.new(ms.outputs["Shader"], out.inputs["Surface"])
    return m
def mud_near(x, y):   # trampled mud within ~3 m of a trench edge
    best = 9.0
    for (x0, x1, y0, y1) in CORR:
        dx = max(x0 - x, 0, x - x1); dy = max(y0 - y, 0, y - y1); best = min(best, math.hypot(dx, dy))
    return clamp(1.1 - best / 2.6 + 0.3 * noise.noise(V((x * 0.7, y * 0.7, 5.0))))
def build_ground():
    M = ground_mat(); W_["groundM"] = M
    x0, x1, y0, y1 = NEAR
    o = grid("near_ground", x0, x1, y0, y1, 0.1, field_h, M, keep=lambda x, y: not in_corr(x, y))
    ca = o.data.color_attributes.new("mud", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(o.data.vertices): m = mud_near(v.co.x, v.co.y); ca.data[i].color = (m, m, m, 1)
    far = grid("far_ground", -250.0, 250.0, -400.0, 400.0, 2.0, field_h, M, keep=lambda x, y: not (x0 + 1 < x < x1 - 1 and y0 + 1 < y < y1 - 1))
    far.data.color_attributes.new("mud", "FLOAT_COLOR", "POINT")
    W_["near"], W_["far"] = o, far
    # grass: a vertex group = how green each point still is (the trampled band round the trench has none)
    gm = grass_mat(); o.data.materials.append(gm)
    vg = o.vertex_groups.new(name="green")
    for i, v in enumerate(o.data.vertices):
        w = clamp(1.0 - mud_near(v.co.x, v.co.y) * 1.4) if (abs(v.co.x) < 11.5 and abs(v.co.y) < 22) else 0.0
        if w > 0: vg.add([i], w, "REPLACE")
    W_["grass"] = add_grass(o, "green", 90000, 0.16, "grass")

def grass_mat():
    m = bpy.data.materials.new("grass"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    hi = N.new("ShaderNodeHairInfo"); ramp = N.new("ShaderNodeValToRGB"); L.new(hi.outputs["Random"], ramp.inputs["Fac"])
    e = ramp.color_ramp.elements; e[0].color = (0.10, 0.16, 0.035, 1); e[1].color = (0.30, 0.29, 0.10, 1)
    e.new(0.55).color = (0.16, 0.22, 0.05, 1)
    tip = N.new("ShaderNodeMix"); tip.data_type = "RGBA"; L.new(hi.outputs["Intercept"], tip.inputs["Factor"]); L.new(ramp.outputs["Color"], tip.inputs["A"])
    tip.inputs["B"].default_value = (0.38, 0.36, 0.17, 1); tip.blend_type = "MIX"
    L.new(tip.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.55
    b.inputs["Subsurface Weight"].default_value = 0.0
    b.inputs["Transmission Weight"].default_value = 0.15
    return m
def add_grass(o, group, count, length, name):
    """Real grass blades (Cycles hair) on `o`, density from vertex group `group`."""
    o.modifiers.new(name, "PARTICLE_SYSTEM"); ps = o.particle_systems[-1]; ps.name = name; st = ps.settings; st.name = name
    st.type = "HAIR"; st.count = count; st.hair_length = length; st.use_advanced_hair = False; st.length_random = 0.5
    st.emit_from = "FACE"; st.use_emit_random = True; st.distribution = "RAND"
    st.child_type = "INTERPOLATED"; st.child_percent = 2; st.rendered_child_count = 7; st.child_length = 0.85; st.child_length_threshold = 0.4
    st.child_radius = 0.07; st.roughness_1 = 0.03; st.roughness_endpoint = 0.04; st.roughness_2 = 0.02; st.kink = "NO"
    st.clump_factor = 0.0; st.display_step = 2; st.render_step = 3
    st.root_radius = 1.0; st.tip_radius = 0.0; st.radius_scale = 0.0025; st.shape = -0.2
    st.material_slot = "grass"
    ps.vertex_group_density = group; ps.vertex_group_length = group
    ps.seed = len(name) * 13
    return ps
def walls_of(rect, z0, z1, mat, tag, is_open=None):
    """Earth walls on every side of a corridor that does not open into another corridor."""
    x0, x1, y0, y1 = rect; sides = [((x0, y1), (x0, y0), (-1, 0)), ((x1, y0), (x1, y1), (1, 0)), ((x0, y0), (x1, y0), (0, -1)), ((x1, y1), (x0, y1), (0, 1))]
    objs = []
    for (a, b, nrm) in sides:
        a, b = V((*a, 0)), V((*b, 0)); L = (b - a).length; d = (b - a).normalized(); runs = []; cur = None; n = max(1, int(L / 0.05))
        for i in range(n + 1):
            p = a + d * (i / n * L); q = p + V((nrm[0], nrm[1], 0)) * 0.06
            open_ = (is_open or in_corr)(q.x, q.y)
            if not open_ and cur is None: cur = p
            if (open_ or i == n) and cur is not None: runs.append((cur, p)); cur = None
        for (p, q) in runs:
            if (q - p).length < 0.05: continue
            objs.append(wall(f"wall_{tag}_{len(objs)}", p.xy, q.xy, z0, z1 + 0.02, mat, seed=len(objs) * 3.7 + len(tag) * 11.0, normal_sign=-1))
    return objs
def floor_of(rect, z, mat, tag):
    x0, x1, y0, y1 = rect
    return grid(f"floor_{tag}", x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 0.05, lambda x, y: z + 0.03 * noise.noise(V((x * 4, y * 4, 9.0))), mat)
def build_trench():
    soil = pbr("soil", "excavated_soil_wall", 1.6, tint=(0.8, 0.72, 0.62), rough_mul=0.9, wet=0.0, disp=0.06); mud = pbr("mud", "muddy_tracks", 1.4, rough_mul=0.7, wet=0.3, disp=0.03)
    W_["soilM"], W_["mudM"] = soil, mud
    for k, r in enumerate(CORR):
        x0, x1, y0, y1 = r; bay = (x0, x1) == (XR, XS)
        floor_of((x0, x1 if not bay else XF, y0, y1), FLOOR, mud, f"c{k}")
        if bay:   # rear wall + step riser below the step, the wall above the step, the step top
            low = lambda x, y, y0=y0, y1=y1: in_corr(x, y) and not (XF < x <= XS and y0 <= y <= y1)   # below the step the bay ends at the riser
            walls_of((XR, XF, y0, y1), FLOOR, STEP, soil, f"b{k}lo", low)
            walls_of((XR, XS, y0, y1), STEP, 0.0, soil, f"b{k}hi")
            grid(f"step_{k}", XF, XS, y0, y1, 0.05, lambda x, y: STEP + 0.02 * noise.noise(V((x * 5, y * 5, 2.0))), mud)
        else:
            walls_of(r, FLOOR, 0.0, soil, f"c{k}")

# ---------------------------------------------------------------- props: sandbags, timber, corrugated iron, duckboards
COLL = {}
def coll(name):
    if name not in COLL:
        c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); COLL[name] = c
    return COLL[name]
def burlap_mat():
    """Hessian sack: woven jute (weave in the bump), faded straw colour, earth-stained, darker when wet."""
    if "burlap" in bpy.data.materials: return bpy.data.materials["burlap"]
    m = bpy.data.materials.new("burlap"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); gen = tc.outputs["Object"]
    w1 = N.new("ShaderNodeTexWave"); w1.wave_type = "BANDS"; w1.bands_direction = "X"; w1.inputs["Scale"].default_value = 420; w1.inputs["Distortion"].default_value = 1.5
    w2 = N.new("ShaderNodeTexWave"); w2.wave_type = "BANDS"; w2.bands_direction = "Y"; w2.inputs["Scale"].default_value = 420; w2.inputs["Distortion"].default_value = 1.5
    for w in (w1, w2): L.new(gen, w.inputs["Vector"])
    wv = N.new("ShaderNodeMath"); wv.operation = "MULTIPLY"; L.new(w1.outputs["Fac"], wv.inputs[0]); L.new(w2.outputs["Fac"], wv.inputs[1])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 6; nz.inputs["Detail"].default_value = 8; L.new(gen, nz.inputs["Vector"])
    rp = N.new("ShaderNodeValToRGB"); L.new(nz.outputs["Fac"], rp.inputs["Fac"]); e = rp.color_ramp.elements
    e[0].position = 0.3; e[0].color = (0.05, 0.036, 0.022, 1); e[1].position = 0.75; e[1].color = (0.19, 0.145, 0.088, 1)
    ow = N.new("ShaderNodeObjectInfo"); hue = N.new("ShaderNodeHueSaturation"); L.new(rp.outputs["Color"], hue.inputs["Color"])
    vm = N.new("ShaderNodeMapRange"); L.new(ow.outputs["Random"], vm.inputs["Value"]); vm.inputs["To Min"].default_value = 0.6; vm.inputs["To Max"].default_value = 1.2
    L.new(vm.outputs["Result"], hue.inputs["Value"])
    wet = N.new("ShaderNodeValue"); wet.outputs[0].default_value = 0.0; m["wet"] = wet.name
    dk = N.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"; L.new(wet.outputs[0], dk.inputs["Factor"]); dk.inputs["B"].default_value = (0.5, 0.45, 0.4, 1)
    L.new(hue.outputs["Color"], dk.inputs["A"]); L.new(dk.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.92
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.6; bp.inputs["Distance"].default_value = 0.002; L.new(wv.outputs[0], bp.inputs["Height"])
    bp2 = N.new("ShaderNodeBump"); bp2.inputs["Strength"].default_value = 0.4; bp2.inputs["Distance"].default_value = 0.01; L.new(nz.outputs["Fac"], bp2.inputs["Height"]); L.new(bp2.outputs["Normal"], bp.inputs["Normal"])
    L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def bag_mesh(k):
    """A filled sandbag as laid: ~50 x 28 x 13 cm, squarish (superquadric) with a sagging top, slack corners and a tied neck."""
    nm = f"bag{k}"
    if nm in bpy.data.meshes: return bpy.data.meshes[nm]
    r = random.Random(k * 31 + 5); a, b_, c = 0.25, 0.145, 0.066; e1, e2 = 0.5, 0.42
    nu, nv = 28, 16; vs = []; fs = []
    sg = lambda x, e: math.copysign(abs(x) ** e, x)
    for j in range(nv + 1):
        ph = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            th = 2 * math.pi * i / nu
            x = a * sg(math.cos(ph), e1) * sg(math.cos(th), e2); y = b_ * sg(math.cos(ph), e1) * sg(math.sin(th), e2); z = c * sg(math.sin(ph), e1)
            if z > 0: z *= 1.0 - 0.25 * (1 - (abs(x) / a) ** 2) * 0 + (-0.18 * (abs(x) / a) ** 4)   # ends slump
            z += 0.014 * noise.noise(V((x * 7 + k * 3.1, y * 7, z * 7))) + 0.005 * noise.noise(V((x * 30 + k, y * 30, z * 30)))
            if z > 0: z -= 0.018 * math.exp(-((x / a) ** 2 + (y / b_) ** 2) * 3) * r.uniform(0.3, 1.0)   # the weight of the course above
            if x > 0.8 * a: x += 0.05 * max(0, (x / a - 0.8) / 0.2) ** 2 * (1 - abs(z) / c) * 0.5   # the tied neck
            vs.append((x, y, z))
    for j in range(nv):
        for i in range(nu): q = j * nu + i; fs.append((q, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i))
    me = bpy.data.meshes.new(nm); me.from_pydata(vs, [], fs); me.update()
    for p_ in me.polygons: p_.use_smooth = True
    me.materials.append(burlap_mat())
    return me
def bag(c, rz, cl, k=None, tilt=0.0):
    o = bpy.data.objects.new("bag", bag_mesh(rnd.randrange(4) if k is None else k)); cl.objects.link(o)
    o.location = V(c) + V((rnd.uniform(-0.02, 0.02), rnd.uniform(-0.02, 0.02), 0)); o.rotation_euler = Euler((rnd.uniform(-0.06, 0.06) + tilt, rnd.uniform(-0.06, 0.06), math.radians(rz) + rnd.uniform(-0.09, 0.09)))
    o.scale = (rnd.uniform(0.94, 1.06), rnd.uniform(0.94, 1.06), rnd.uniform(0.9, 1.08)); return o
def bag_wall(p0, p1, z0, rows, cl, inward=(0, 0), batter=0.05, header_every=3):
    """Sandbags laid in courses along p0->p1 (stretchers, every 3rd course headers), each course stepped back by `batter`."""
    p0, p1 = V((*p0, 0)), V((*p1, 0)); d = (p1 - p0); Lw = d.length; d.normalize(); n = V((inward[0], inward[1], 0)); rz = math.degrees(math.atan2(d.y, d.x))
    out = []
    for r_ in range(rows):
        z = z0 + 0.065 + r_ * 0.118; back = -n * (batter * r_); hdr = (r_ % header_every == header_every - 1)
        step = 0.30 if hdr else 0.52; off = (0.26 if r_ % 2 else 0.0) + (0.0 if not hdr else 0.1); u = -off + step / 2
        while u < Lw + step / 2 - 0.05:
            uu = min(max(u, 0.12), Lw - 0.12)
            out.append(bag(p0 + d * uu + back + n * (0.0 if not hdr else -0.1) + V((0, 0, z)), rz + (90 if hdr else 0), cl)); u += step
    return out
def wood_mat(name="timber", dark=1.0):
    """Rough-sawn, weathered timber: grain runs along each piece's long side (Generated coords stretch with the piece)."""
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); ob = N.new("ShaderNodeObjectInfo")
    ad = N.new("ShaderNodeVectorMath"); ad.operation = "ADD"; L.new(tc.outputs["Generated"], ad.inputs[0]); L.new(ob.outputs["Random"], ad.inputs[1])
    g = N.new("ShaderNodeTexNoise"); g.inputs["Scale"].default_value = 22; g.inputs["Detail"].default_value = 4; g.inputs["Distortion"].default_value = 0.4; L.new(ad.outputs[0], g.inputs["Vector"])
    w = N.new("ShaderNodeTexNoise"); w.inputs["Scale"].default_value = 2.5; w.inputs["Detail"].default_value = 10; L.new(tc.outputs["Object"], w.inputs["Vector"])
    mx = N.new("ShaderNodeMix"); mx.data_type = "FLOAT"; mx.inputs["Factor"].default_value = 0.45; L.new(g.outputs["Fac"], mx.inputs["A"]); L.new(w.outputs["Fac"], mx.inputs["B"])
    rp = N.new("ShaderNodeValToRGB"); L.new(mx.outputs["Result"], rp.inputs["Fac"]); e = rp.color_ramp.elements
    e[0].position = 0.35; e[0].color = (0.045 * dark, 0.03 * dark, 0.018 * dark, 1); e[1].position = 0.68; e[1].color = (0.16 * dark, 0.11 * dark, 0.065 * dark, 1)
    wet = N.new("ShaderNodeValue"); wet.outputs[0].default_value = 0.0; m["wet"] = wet.name
    dk = N.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"; L.new(wet.outputs[0], dk.inputs["Factor"]); dk.inputs["B"].default_value = (0.55, 0.5, 0.45, 1)
    L.new(rp.outputs["Color"], dk.inputs["A"]); L.new(dk.outputs["Result"], b.inputs["Base Color"])
    rr = N.new("ShaderNodeMapRange"); L.new(wet.outputs[0], rr.inputs["Value"]); rr.inputs["To Min"].default_value = 0.85; rr.inputs["To Max"].default_value = 0.35; L.new(rr.outputs["Result"], b.inputs["Roughness"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.35; bp.inputs["Distance"].default_value = 0.003; L.new(g.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def plank(c, s, rot, cl, mat=None):
    o = box("plank", V(c), s, mat or wood_mat(), coll=cl, bevel=0.004); o.rotation_euler = rot; return o
def iron_mat():
    if "iron" in bpy.data.materials: return bpy.data.materials["iron"]
    m = pbr("iron", "worn_corrugated_iron", 0.8, tint=(0.75, 0.68, 0.6), rough_mul=1.1, wet=0.0); return m
def iron_sheet(c, w, h, rz, cl, pitch=0.076, amp=0.012):
    """A sheet of corrugated iron, w x h, corrugations running up the sheet."""
    nx, ny = int(w / pitch * 8), 6; vs = []; fs = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = -w / 2 + w * i / nx; vs.append((x, amp * math.sin(2 * math.pi * x / pitch), -h / 2 + h * j / ny))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    o = mesh_obj("iron", vs, fs, iron_mat(), smooth=True, coll=cl); o.location = V(c); o.rotation_euler = Euler((0, 0, math.radians(rz)))
    sd = o.modifiers.new("t", "SOLIDIFY"); sd.thickness = 0.0015
    return o

# ---------------------------------------------------------------- soldiers: Rocketbox (MIT) in WWI khaki, Brodie helmet, mocap
AV = {"m02": ("Military_Male_02", "body_ww1.jpg", "sm024_body_normal.jpg", "head_ww1.jpg", "sm024_head_normal.jpg")}
def clip_rig(name, act):
    """Import a Rocketbox mocap clip as its own hidden skeleton, playing in a repeating NLA strip. The avatar's bones copy
    its bones' world rotations (the clip's rest pose is not the avatar's T-pose, so local values cannot be shared)."""
    before = set(bpy.data.objects); acts = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=A("anim", act + ".max.fbx"), automatic_bone_orientation=False)
    new = set(bpy.data.objects) - before; rig = [o for o in new if o.type == "ARMATURE"][0]; rig.name = name + "_clip"
    for o in new:
        if o is not rig: bpy.data.objects.remove(o, do_unlink=True)
    newacts = [a for a in bpy.data.actions if a not in acts]; ac = [a for a in newacts if a.name.startswith("Bip01|")][0]; ac.name = name + "_" + act
    for a in newacts:
        if a is not ac: bpy.data.actions.remove(a)
    ad = rig.animation_data   # (its own object keys - hip height, any root motion - stay: the rig is parented to a placed empty); ad.action = None
    st = ad.nla_tracks.new().strips.new(act, 1, ac); st.repeat = 300; st.extrapolation = "HOLD"
    rig.hide_render = True; rig.hide_viewport = False
    return rig, ac.frame_range[1] - ac.frame_range[0]
def tex_mat(name, col, nor, rough=0.8, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage"); t.image = _img(col); L.new(t.outputs["Color"], b.inputs["Base Color"])
    n = N.new("ShaderNodeTexImage"); n.image = _img(nor, True); nm = N.new("ShaderNodeNormalMap"); L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough
    if sss: b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (0.9, 0.4, 0.25)
    return m
def helmet_mesh():
    """Brodie Mk I steel helmet: a shallow bowl on a wide flat brim (real: ~34 cm across, ~11 cm deep)."""
    if "brodie" in bpy.data.meshes: return bpy.data.meshes["brodie"]
    prof = [(0.172, 0.0), (0.168, 0.006), (0.150, 0.010), (0.128, 0.016), (0.124, 0.030), (0.118, 0.055), (0.104, 0.078), (0.080, 0.095), (0.045, 0.104), (0.0, 0.107)]
    n = 48; vs = []; fs = []
    for (r, z) in prof:
        for i in range(n): a = 2 * math.pi * i / n; vs.append((r * math.cos(a) * 1.0, r * math.sin(a) * 0.9, z))
    for j in range(len(prof) - 1):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; fs.append((a, b, b + n, a + n))
    me = bpy.data.meshes.new("brodie"); me.from_pydata(vs, [], fs); me.update()
    for p in me.polygons: p.use_smooth = True
    return me
def helmet_mat():
    """Brodie paint: matt khaki-brown over steel, the paint roughened with sand (as issued), edges worn."""
    if "helmet" in bpy.data.materials: return bpy.data.materials["helmet"]
    m = bpy.data.materials.new("helmet"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Specular IOR Level"].default_value = 0.25
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 40; nz.inputs["Detail"].default_value = 6
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB"); L.new(nz.outputs["Fac"], cr.inputs["Fac"]); e = cr.color_ramp.elements
    e[0].position = 0.35; e[0].color = (0.05, 0.047, 0.03, 1); e[1].position = 0.7; e[1].color = (0.095, 0.085, 0.052, 1)
    L.new(cr.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.72; b.inputs["Metallic"].default_value = 0.0
    gr = N.new("ShaderNodeTexNoise"); gr.inputs["Scale"].default_value = 900; L.new(tc.outputs["Object"], gr.inputs["Vector"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.25; bp.inputs["Distance"].default_value = 0.0004
    L.new(gr.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def puttee_mat():
    if "puttee" in bpy.data.materials: return bpy.data.materials["puttee"]
    m = bpy.data.materials.new("puttee"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.15, 0.115, 0.06, 1); b.inputs["Roughness"].default_value = 0.95
    return m
def puttee(name, body, arm, bone, hi_body):
    """Wool puttee wound spirally round the shin, ankle to just below the knee, sized to this avatar's own calf."""
    dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    pb = arm.pose.bones[bone]; Mb = arm.matrix_world @ pb.matrix
    foot = arm.pose.bones[bone.replace("Calf", "Foot")]   # (imported bone tails are not the joints: knee = calf head, ankle = foot head)
    h = arm.matrix_world @ pb.head; t = arm.matrix_world @ foot.head; ax = (t - h); Lb = ax.length; ax.normalize()
    ref = V((1, 0, 0)) if abs(ax.x) < 0.8 else V((0, 1, 0)); ref = (ref - ax * ref.dot(ax)).normalized(); ref2 = ax.cross(ref)
    pts = [ev.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
    nz_, na = 24, 40; z0, z1 = 0.42, 0.93   # along the calf bone (knee -> ankle)
    rad = []
    for k in range(nz_ + 1):
        u = z0 + (z1 - z0) * k / nz_; c = h + ax * (Lb * u); ring = [0.0] * na
        for q in pts:
            d = q - c; a_ = d.dot(ax)
            if abs(a_) > 0.02: continue
            dr = d - ax * a_; r_ = dr.length
            if r_ > 0.11: continue
            ang = math.atan2(dr.dot(ref2), dr.dot(ref)); i = int((ang + math.pi) / (2 * math.pi) * na) % na; ring[i] = max(ring[i], r_)
        mx = max(ring) or 0.05
        ring = [r_ if r_ > 0.4 * mx else mx for r_ in ring]
        ring = [0.5 * ring[i] + 0.25 * (ring[(i - 1) % na] + ring[(i + 1) % na]) for i in range(na)]
        rad.append(ring)
    vs, fs = [], []
    for k in range(nz_ + 1):
        u = z0 + (z1 - z0) * k / nz_; c = h + ax * (Lb * u)
        for i in range(na):
            ang = -math.pi + 2 * math.pi * (i + 0.5) / na
            wind = ((u - z0) / (z1 - z0) * 9 + ang / (2 * math.pi)) % 1.0   # 9 turns, each overlapping the last
            r_ = 0.93 * rad[k][i] + 0.004 + 0.0022 * wind   # wound tight over the trouser
            vs.append(c + (ref * math.cos(ang) + ref2 * math.sin(ang)) * r_)
    for k in range(nz_):
        for i in range(na): a_, b_ = k * na + i, k * na + (i + 1) % na; fs.append((a_, b_, b_ + na, a_ + na))
    o = mesh_obj(name, vs, fs, puttee_mat(), smooth=True)
    off = Mb.inverted() @ o.matrix_world
    return o, bone, off
SOLD = []
def soldier(name, av, loc, rz, act, phase=0.0, speed=1.0):
    """One soldier: avatar `av` with his feet at loc, facing rz (deg, 0 = +y), playing mocap `act` from `phase` s."""
    fbx, bc, bn, hc, hn = AV[av]; d = A("rb", av)
    rig, ln = clip_rig(name, act)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(d, fbx + ".fbx"), automatic_bone_orientation=False)
    new = set(bpy.data.objects) - before
    arm = [o for o in new if o.type == "ARMATURE"][0]; body = [o for o in new if o.type == "MESH"][0]
    for o in new:
        if o.type == "EMPTY": bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = name, name + "_mesh"
    if arm.animation_data and arm.animation_data.action:
        own = arm.animation_data.action; arm.animation_data.action = None; bpy.data.actions.remove(own)
    mats = {"body": tex_mat(name + "_body", os.path.join(d, bc), os.path.join(d, bn), 0.88), "head": tex_mat(name + "_head", os.path.join(d, hc), os.path.join(d, hn), 0.55, 0.06)}
    for i, ms in enumerate(body.data.materials):
        body.data.materials[i] = mats["head"] if "head" in ms.name else mats["body"]
    root = bpy.data.objects.new(name + "_root", None); bpy.context.scene.collection.objects.link(root)
    root.location = V(loc); root.rotation_euler = Euler((0, 0, math.radians(rz)))
    for o in (arm, rig): o.parent = root
    arm.location = (0, 0, 0.9); arm.rotation_euler = Euler((0, 0, -math.pi / 2))
    for pb in arm.pose.bones:
        if pb.name not in rig.pose.bones: continue
        c = pb.constraints.new("COPY_ROTATION"); c.target = rig; c.subtarget = pb.name
        if pb.name == "Bip01 Pelvis":
            c = pb.constraints.new("COPY_LOCATION"); c.target = rig; c.subtarget = pb.name
    # the avatar's modern patrol cap goes (its faces are the camo part of the head texture); the Brodie helmet covers the scalp
    bm = bmesh.new(); bm.from_mesh(body.data); uv = bm.loops.layers.uv.active
    hi = [i for i, ms in enumerate(body.data.materials) if ms == mats["head"]]
    cap = [f for f in bm.faces if f.material_index in hi and all(l[uv].uv.y < 0.53 for l in f.loops) and not all(l[uv].uv.x < 0.36 and l[uv].uv.y < 0.3 for l in f.loops)]
    bmesh.ops.delete(bm, geom=cap, context="FACES"); bm.to_mesh(body.data); bm.free()
    hm = bpy.data.objects.new(name + "_helmet", helmet_mesh()); bpy.context.scene.collection.objects.link(hm); hm.data.materials.append(helmet_mat())
    sd = hm.modifiers.new("t", "SOLIDIFY"); sd.thickness = 0.003
    S = {"root": root, "arm": arm, "rig": rig, "body": body, "helmet": hm, "phase": phase, "speed": speed, "len": ln}
    # helmet fit, in head-bone space: crown 2 cm above the top of the skull, brim level with the brow, tipped 8 deg back
    bpy.context.scene.frame_set(1); dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    Mh = arm.matrix_world @ arm.pose.bones["Bip01 Head"].matrix
    up = (Mh.to_3x3() @ V((1, 0, 0))).normalized(); fw = (root.matrix_world.to_3x3() @ V((0, -1, 0))).normalized()
    hv = [ev.matrix_world @ v.co for p_ in me.polygons if p_.material_index in hi for v in [me.vertices[i] for i in p_.vertices]]
    top = max(hv, key=lambda q: q.dot(up)); ctr = sum(hv, V()) / len(hv)
    c = ctr + up * ((top - ctr).dot(up) + 0.02 - 0.105) - fw * 0.005
    zx = up; xx = fw.cross(zx).normalized(); yx = zx.cross(xx)
    R = Matrix((xx, yx, zx)).transposed().to_4x4() @ Matrix.Rotation(math.radians(-8), 4, "X")
    S["hoff"] = Mh.inverted() @ (Matrix.Translation(c) @ R); ev.to_mesh_clear()
    S["att"] = [puttee(name + "_putL", body, arm, "Bip01 L Calf", hi), puttee(name + "_putR", body, arm, "Bip01 R Calf", hi)]
    SOLD.append(S); return S
def pose_soldiers(t):
    sc = bpy.context.scene; f = t * 30.0
    for S in SOLD:
        st = S["rig"].animation_data.nla_tracks[0].strips[0]; st.scale = 1.0 / S["speed"]; st.frame_start_ui = 1 - S["phase"] * 30.0
    sc.frame_set(int(f), subframe=f % 1)
    dg = bpy.context.evaluated_depsgraph_get()
    for S in SOLD:   # the helmet sits on the head bone
        arm = S["arm"]; pb = arm.pose.bones["Bip01 Head"]; M = arm.matrix_world @ pb.matrix
        S["helmet"].matrix_world = M @ S["hoff"]
        for (o, bn_, off) in S.get("att", []): o.matrix_world = arm.matrix_world @ arm.pose.bones[bn_].matrix @ off

HELM_OFF = Matrix.Translation((0.105, 0.012, 0.0)) @ Euler((0, math.radians(90), 0)).to_matrix().to_4x4() @ Matrix.Rotation(math.radians(-90), 4, "Z")

# ---------------------------------------------------------------- the works, bay by bay (each in its own collection, shown when its beat comes)
def duckboards(rect, cl, along_y=True):
    """Duckboards on inverted-A frames: the frame's legs stand in the sump, its crossbar carries two stringers and the slats."""
    x0, x1, y0, y1 = rect
    if not along_y: return
    cx = (x0 + x1) / 2 if (x0, x1) != (XR, XS) else (XR + XF) / 2; half = 0.42 if (x0, x1) == (XR, XS) else (x1 - x0) / 2 - 0.08
    yy = y0 + 0.45
    while yy < y1 - 0.3:   # A-frames, ~1 m apart
        for sgn in (-1, 1):
            top = V((cx + sgn * (half - 0.02), yy, DUCK - 0.09)); bot = V((cx + sgn * 0.18, yy, FLOOR - 0.05)); m_ = (top + bot) / 2; L_ = (top - bot).length
            o = plank(m_, (0.07, 0.07, L_), Euler((0, math.atan2(top.x - bot.x, top.z - bot.z), 0)), cl)
        plank((cx, yy, DUCK - 0.12), (2 * half + 0.05, 0.07, 0.07), Euler((0, 0, 0)), cl)
        yy += 1.0
    for sx in (-0.26, 0.26):
        plank((cx + sx * half / 0.42, (y0 + y1) / 2, DUCK - 0.065), (0.06, y1 - y0 - 0.2, 0.06), Euler((0, 0, 0)), cl)
    yy = y0 + 0.12
    while yy < y1 - 0.1:
        plank((cx + rnd.uniform(-0.01, 0.01), yy, DUCK - 0.016), (2 * half * 0.9, 0.095, 0.03), Euler((0, 0, rnd.uniform(-0.02, 0.02))), cl); yy += 0.135
def revet_bay(y0, y1, k):
    cl = coll(f"revet{k}")
    y = y0 + 0.1
    while y < y1:   # rear wall: posts + corrugated iron
        plank((XR + 0.06, y, (FLOOR + 0.1) / 2), (0.1, 0.1, -FLOOR + 0.1), Euler((0, 0, 0)), cl); y += 1.25
    y = y0 + 0.7
    while y < y1 - 0.3:
        iron_sheet((XR + 0.02, y, (FLOOR - 0.02) / 2), min(1.2, y1 - y - 0.05), -FLOOR - 0.04, 90, cl); y += 1.25
    y = y0 + 0.3   # riser: boards behind posts
    while y < y1:
        plank((XF - 0.05, y, (FLOOR + STEP) / 2), (0.08, 0.08, STEP - FLOOR), Euler((0, 0, 0)), cl); y += 1.5
    z = FLOOR + 0.12
    while z < STEP - 0.05:
        plank((XF - 0.012, (y0 + y1) / 2, z), (0.025, y1 - y0, 0.2), Euler((0, 0, 0)), cl); z += 0.21
    plank(((XF + XS) / 2 - 0.08, (y0 + y1) / 2, STEP + 0.015), (0.38, y1 - y0 - 0.05, 0.035), Euler((0, 0, 0)), cl)   # the fire-step tread
    bag_wall((XS - 0.13, y0), (XS - 0.13, y1), STEP, 8, cl, inward=(-1, 0), batter=-0.012)   # front wall above the step: sandbags
def parapet_bay(y0, y1, k):
    cl = coll(f"parapet{k}")
    bag_wall((XS + 0.16, y0 - 0.2), (XS + 0.16, y1 + 0.2), 0.0, 5, cl, inward=(-1, 0), batter=0.06)
    bag_wall((XS + 0.62, y0 - 0.2), (XS + 0.62, y1 + 0.2), 0.0, 4, cl, inward=(-1, 0), batter=0.08)
    cl2 = coll(f"parados{k}")
    bag_wall((XR - 0.16, y1 - 1.2), (XR - 0.16, y0 + 0.1), 0.0, 3, cl2, inward=(1, 0), batter=0.07)
def mound_h(x, y):   # spoil thrown up: parapet in front (to 0.55 m), parados behind (0.4 m), not over any trench
    if in_corr(x, y, 0.05): return 0.0
    f = 0.0
    if x > XS: f = 0.62 * sm((x - XS) / 0.25) * sm((3.6 - x) / 1.6)
    elif x < XR: f = 0.42 * sm((XR - x) / 0.25) * sm((x + 3.0) / 1.4) * (0.0 if -3.7 < x and any(y1 - 1.6 < y < y1 + 3.6 for (_, y1) in BAYS) else 1.0)
    return f + 0.04 * noise.noise(V((x * 2, y * 2, 4.0))) * (f > 0.02)
def build_works():
    sp = pbr("spoil", "farm_soil", 1.4, tint=(0.85, 0.75, 0.62), rough_mul=0.95, wet=0.0, disp=0.04); W_["spoilM"] = sp
    W_["mound"] = grid("mound", -4.2, 4.0, -34.0, 34.0, 0.08, lambda x, y: mound_h(x, y) - 0.01, sp, keep=lambda x, y: mound_h(x, y) > 0.0)
    for k, (y0, y1) in enumerate(sorted(BAYS)):
        duckboards((XR, XS, y0, y1), coll(f"duck{k}"))
        revet_bay(y0, y1, k); parapet_bay(y0, y1, k)

# ---------------------------------------------------------------- camera
def make_camera():
    cd = bpy.data.cameras.new("cam"); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL"; cd.clip_start = 0.05; cd.clip_end = 3000
    co = bpy.data.objects.new("cam", cd); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co; W_["cam"] = co
def look(p, g, fov=50):
    co = W_["cam"]; co.location = V(p); d = (V(g) - V(p)).normalized()
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); co.data.angle = math.radians(fov)

# ---------------------------------------------------------------- build + per-frame state + CLI
def build():
    reset(); build_ground(); build_trench(); build_works(); make_camera()
    soldier("s1", "m02", (0.0, 0.0, FLOOR), 90, "m_idle_breathe_01")
def state(t):
    pose_soldiers(t)
    look((-0.2, -3.6, -0.6), (0.2, 0.0, -1.1), 50)

def render_to(path, rs, samples):
    sc = bpy.context.scene; sc.render.resolution_percentage = int(rs * 100); sc.cycles.samples = samples; sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    build()
    if cmd == "still":
        ts = [float(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
        for t in ts:
            state(t); render_to(os.path.join(OUT, f"still_{t:06.2f}.png"), rs, smp)
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True)
        for f in range(a, b):
            state(f / FPS); render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, smp)
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "trench.blend"))
