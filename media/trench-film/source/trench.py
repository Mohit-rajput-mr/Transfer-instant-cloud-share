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
def reset():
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
    out += [(-14.0, -3.55, 19.0, 20.0)]            # the communication trench leaving the jog behind the +y traverse
    return out
CORR = all_corridors()
def in_corr(x, y, pad=0.0):
    return any(x0 - pad <= x <= x1 + pad and y0 - pad <= y <= y1 + pad for (x0, x1, y0, y1) in CORR)
def field_h(x, y):     # the gentle roll of a French field, flat (z = 0) along the trench line so walls meet it cleanly
    k = sm((abs(x + 1.2) - 5.0) / 14.0)
    return k * (0.5 * noise.noise(V((x * 0.02, y * 0.02, 1.7))) + 0.08 * noise.noise(V((x * 0.15, y * 0.15, 3.1))))

NEAR = (-14.0, 36.0, -40.0, 40.0)   # real geometry here; beyond it the war is carved into a 1 m terrain
FAR = (-380.0, 260.0, -420.0, 420.0)
ENEMY_X = 185.0
# ---------------------------------------------------------------- the network (seen from the air): lines of crenellated trenches, communication trenches, craters
def crenel(x0, ya, yb, ph=0.0):
    """Centre line of a fire trench: 10 m bays at x0, each 3 m traverse passed by a jog 3 m behind (same as the real bays)."""
    pts = []; y = ya - ((ya - ph) % 13.0)
    while y < yb:
        pts += [(x0, y - 5.0), (x0, y + 4.5), (x0 - 3.25, y + 4.5), (x0 - 3.25, y + 7.5), (x0, y + 7.5)]; y += 13.0
    return pts
def wiggle(p0, p1, amp, wl, seed):
    """A communication trench: winding, with a kink every ~wl metres."""
    p0, p1 = V((*p0, 0)), V((*p1, 0)); d = p1 - p0; L_ = d.length; n = V((-d.y, d.x, 0)).normalized(); k = max(2, int(L_ / wl)); pts = []
    for i in range(k + 1):
        u = i / k; q = p0 + d * u + n * (amp * (1 if i % 2 else -1) * (0 < i < k) * (0.6 + 0.4 * noise.noise(V((i * 0.7, seed, 0)))))
        pts.append((q.x, q.y))
    return pts
def network():
    L_ = []   # (points, width m, depth m)
    L_.append((crenel(0.2, FAR[2], FAR[3]), 1.6, 2.0))                 # our front line (the hero bay is one of its bays)
    L_.append((crenel(-70.0, FAR[2], FAR[3], 4.0), 1.5, 2.0))          # support line
    L_.append((wiggle((-300.0, FAR[2]), (-300.0, FAR[3]), 6.0, 25.0, 3), 1.6, 2.0))   # reserve line
    L_.append(([(ENEMY_X - p[0] + 0.2, p[1]) for p in crenel(0.2, FAR[2], FAR[3], 7.0)][::1], 1.6, 2.0))   # their front line, facing us
    L_.append((crenel(ENEMY_X + 60.0, FAR[2], FAR[3], 2.0), 1.5, 2.0))
    for k in range(-5, 6):   # communication trenches, ~80 m apart; one leaves the jog behind the hero bay's +y traverse
        y = 19.5 + 78.0 * k
        L_.append(([(-3.0, y)] + wiggle((-14.0, y), (-70.0, y + 8.0), 3.0, 9.0, k)[0:], 1.0, 1.9))
        L_.append((wiggle((-70.0, y + 8.0), (-300.0, y - 30.0 + 20 * (k % 2)), 5.0, 12.0, k + 20), 1.0, 1.9))
        yE = y + 30.0
        L_.append((wiggle((ENEMY_X + 3.0, yE), (ENEMY_X + 60.0, yE + 6.0), 3.0, 9.0, k + 40), 1.0, 1.9))
    return L_
NET = network()
def craters():
    r = random.Random(11); out = []
    for i in range(900):
        x = r.uniform(6.0, ENEMY_X - 6.0) if i < 650 else r.uniform(FAR[0], FAR[1]); y = r.uniform(FAR[2], FAR[3])
        if NEAR[0] - 2 < x < NEAR[1] and NEAR[2] - 2 < y < NEAR[3] + 2 and x < 5.0: continue
        out.append((x, y, r.uniform(1.2, 5.5) * (1.0 if i < 650 else 0.8)))
    return out
CRAT = craters()
def war_raster(res=0.5):
    """Trench depth (m) and crater depth over the whole map, drawn as images (PIL), sampled per vertex."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    W, H = int((FAR[1] - FAR[0]) / res), int((FAR[3] - FAR[2]) / res)
    im = Image.new("F", (W, H), 0.0); dr = ImageDraw.Draw(im)
    P = lambda q: ((q[0] - FAR[0]) / res, (q[1] - FAR[2]) / res)
    bk = Image.new("F", (W, H), 0.0); db = ImageDraw.Draw(bk)
    for pts, w, dep in NET:
        db.line([P(q) for q in pts], fill=1.0, width=int(round((w + 5.0) / res)), joint="curve")
        dr.line([P(q) for q in pts], fill=dep, width=max(1, int(round(w / res))), joint="curve")
    tr = np.asarray(im, dtype=np.float32); bank = np.asarray(bk, dtype=np.float32)
    for _ in range(6): bank = 0.5 * bank + 0.25 * (np.roll(bank, 1, 0) + np.roll(bank, -1, 0)); bank = 0.5 * bank + 0.25 * (np.roll(bank, 1, 1) + np.roll(bank, -1, 1))
    W_["bank"] = bank
    for _ in range(2):   # soften the walls a little (1-2-1 blur)
        tr = 0.5 * tr + 0.25 * (np.roll(tr, 1, 0) + np.roll(tr, -1, 0)); tr = 0.5 * tr + 0.25 * (np.roll(tr, 1, 1) + np.roll(tr, -1, 1))
    return tr, res
def sample(img, res, xs, ys):
    import numpy as np
    H, W = img.shape; u = np.clip((xs - FAR[0]) / res, 0, W - 1.001); v = np.clip((ys - FAR[2]) / res, 0, H - 1.001)
    i, j = u.astype(int), v.astype(int); fu, fv = u - i, v - j
    return (img[j, i] * (1 - fu) * (1 - fv) + img[j, i + 1] * fu * (1 - fv) + img[j + 1, i] * (1 - fu) * fv + img[j + 1, i + 1] * fu * fv)
def crater_h(xs, ys):
    """Shell holes: a bowl ~0.45 r deep with a thrown-up rim; returns (dz, churned 0..1)."""
    import numpy as np
    dz = np.zeros_like(xs); ch = np.zeros_like(xs)
    for (cx, cy, r) in CRAT:
        m = (np.abs(xs - cx) < 1.8 * r) & (np.abs(ys - cy) < 1.8 * r)
        if not m.any(): continue
        d = np.hypot(xs[m] - cx, ys[m] - cy) / r
        bowl = -0.45 * r * np.clip(1 - d * d, 0, None) ** 1.2; rim = 0.12 * r * np.exp(-((d - 1.05) / 0.28) ** 2)
        dz[m] = np.minimum(dz[m], bowl) + rim * (d > 0.85); ch[m] = np.maximum(ch[m], np.clip(1.6 - d, 0, 1))
    return dz, ch
def add_war_key(o, carve):
    """Shape key 'war' (trenches carved if `carve`, shell holes, churned ground) + attribute 'warmud'."""
    import numpy as np
    me = o.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    o.shape_key_add(name="basis"); k = o.shape_key_add(name="war")
    dz, ch = crater_h(co[:, 0].astype(np.float64), co[:, 1].astype(np.float64)); wm = ch
    if carve:
        tr, res = W_["warr"]; t = sample(tr, res, co[:, 0], co[:, 1]); b = sample(W_["bank"], res, co[:, 0], co[:, 1])
        dz = np.minimum(dz + 0.5 * b * (t < 0.05), -t); wm = np.maximum(wm, np.clip(t * 2, 0, 1))
        sp = me.attributes.new("spoil", "FLOAT", "POINT"); sp.data.foreach_set("value", np.clip(b * 1.4 - t, 0, 1).astype(np.float32))
    rough = np.array([noise.noise(V((x * 0.35, y * 0.35, 8.0))) for x, y in co[:, :2]], np.float32) * 0.15
    nc = co.copy(); nc[:, 2] += dz + rough; k.data.foreach_set("co", nc.ravel())
    at = me.attributes.new("warmud", "FLOAT", "POINT"); at.data.foreach_set("value", np.clip(wm, 0, 1).astype(np.float32))
    return k
def ground_mat():
    """Field: grass, turning to trampled mud near the trench (attribute 'mud') and everywhere as the war goes on (value 'war')."""
    m = bpy.data.materials.new("ground"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N["Principled BSDF"]); out = N["Material Output"]
    tc = N.new("ShaderNodeTexCoord")
    # macro variation (a field is never one colour from the air): two noise scales, spoil banks lighter, trench floors dark and wet
    n1 = N.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 0.012; n1.inputs["Detail"].default_value = 6; L.new(tc.outputs["Object"], n1.inputs["Vector"])
    n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 0.09; n2.inputs["Detail"].default_value = 4; L.new(tc.outputs["Object"], n2.inputs["Vector"])
    nm_ = N.new("ShaderNodeMix"); nm_.data_type = "FLOAT"; nm_.inputs["Factor"].default_value = 0.4; L.new(n1.outputs["Fac"], nm_.inputs["A"]); L.new(n2.outputs["Fac"], nm_.inputs["B"])
    mr_ = N.new("ShaderNodeValToRGB"); L.new(nm_.outputs["Result"], mr_.inputs["Fac"]); e = mr_.color_ramp.elements
    e[0].position = 0.3; e[0].color = (0.42, 0.42, 0.42, 1); e[1].position = 0.72; e[1].color = (0.95, 0.88, 0.8, 1)
    spa = N.new("ShaderNodeAttribute"); spa.attribute_name = "spoil"; spa.attribute_type = "GEOMETRY"
    spm = N.new("ShaderNodeMix"); spm.data_type = "RGBA"; L.new(spa.outputs["Fac"], spm.inputs["Factor"]); L.new(mr_.outputs["Color"], spm.inputs["A"]); spm.inputs["B"].default_value = (1.35, 1.3, 1.2, 1)
    MACRO = spm.outputs["Result"]
    def layer(tex, scale, rough_mul):
        d = A("tex", tex); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / scale,) * 3; L.new(tc.outputs["Object"], mp.inputs["Vector"])
        def tx(f, nc):
            t = N.new("ShaderNodeTexImage"); t.image = _img(os.path.join(d, f), nc); t.projection = "BOX"; t.projection_blend = 0.25; L.new(mp.outputs["Vector"], t.inputs["Vector"]); return t
        b = N.new("ShaderNodeBsdfPrincipled"); mu = N.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; mu.inputs["Factor"].default_value = 1.0
        L.new(tx("diff.jpg", False).outputs["Color"], mu.inputs["A"]); L.new(MACRO, mu.inputs["B"]); L.new(mu.outputs["Result"], b.inputs["Base Color"])
        r = tx("rough.jpg", True); mr = N.new("ShaderNodeMath"); mr.operation = "MULTIPLY"; mr.inputs[1].default_value = rough_mul; L.new(r.outputs["Color"], mr.inputs[0]); L.new(mr.outputs[0], b.inputs["Roughness"])
        n = tx("nor.jpg", True); nm = N.new("ShaderNodeNormalMap"); L.new(n.outputs["Color"], nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
        return b
    bg_, bd_ = layer("sparse_grass", 2.2, 1.0), layer("farm_soil", 2.4, 0.85)
    attr = N.new("ShaderNodeAttribute"); attr.attribute_name = "mud"
    war = N.new("ShaderNodeValue"); war.outputs[0].default_value = 0.0; m["war"] = war.name
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.35; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    wm = N.new("ShaderNodeMath"); wm.operation = "MULTIPLY"; L.new(war.outputs[0], wm.inputs[0]); L.new(nz.outputs["Fac"], wm.inputs[1])
    w2 = N.new("ShaderNodeMath"); w2.operation = "MULTIPLY_ADD"; L.new(wm.outputs[0], w2.inputs[0]); w2.inputs[1].default_value = 1.6; L.new(war.outputs[0], w2.inputs[2])
    tramp = N.new("ShaderNodeValue"); tramp.outputs[0].default_value = 1.0; m["tramp"] = tramp.name
    t1 = N.new("ShaderNodeMath"); t1.operation = "MULTIPLY"; L.new(attr.outputs["Fac"], t1.inputs[0]); L.new(tramp.outputs[0], t1.inputs[1])
    wa = N.new("ShaderNodeAttribute"); wa.attribute_name = "warmud"; wa.attribute_type = "GEOMETRY"
    t2 = N.new("ShaderNodeMath"); t2.operation = "MULTIPLY"; L.new(wa.outputs["Fac"], t2.inputs[0]); L.new(war.outputs[0], t2.inputs[1])
    m1 = N.new("ShaderNodeMath"); m1.operation = "MAXIMUM"; L.new(t1.outputs[0], m1.inputs[0]); L.new(t2.outputs[0], m1.inputs[1])
    mx = N.new("ShaderNodeMath"); mx.operation = "MAXIMUM"; L.new(m1.outputs[0], mx.inputs[0]); L.new(w2.outputs[0], mx.inputs[1])
    cl = N.new("ShaderNodeMapRange"); cl.inputs["From Min"].default_value = 0.35; cl.inputs["From Max"].default_value = 0.6; L.new(mx.outputs[0], cl.inputs["Value"])
    ms = N.new("ShaderNodeMixShader"); L.new(cl.outputs["Result"], ms.inputs["Fac"]); L.new(bg_.outputs["BSDF"], ms.inputs[1]); L.new(bd_.outputs["BSDF"], ms.inputs[2])
    # haze: distant ground fades toward the overcast sky colour
    lp = N.new("ShaderNodeLightPath"); hz = N.new("ShaderNodeMath"); hz.operation = "MULTIPLY"; hz.inputs[1].default_value = -1 / 5000.0; L.new(lp.outputs["Ray Length"], hz.inputs[0])
    ex = N.new("ShaderNodeMath"); ex.operation = "EXPONENT"; L.new(hz.outputs[0], ex.inputs[0]); inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L.new(ex.outputs[0], inv.inputs[1])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.30, 0.31, 0.33, 1); em.inputs["Strength"].default_value = 1.0
    mh = N.new("ShaderNodeMixShader"); L.new(inv.outputs[0], mh.inputs["Fac"]); L.new(ms.outputs["Shader"], mh.inputs[1]); L.new(em.outputs["Emission"], mh.inputs[2])
    L.new(mh.outputs["Shader"], out.inputs["Surface"])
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
    far = grid("far_ground", FAR[0], FAR[1], FAR[2], FAR[3], 1.0, field_h, M, keep=lambda x, y: not (x0 + 0.5 < x < x1 - 0.5 and y0 + 0.5 < y < y1 - 0.5))
    far.data.color_attributes.new("mud", "FLOAT_COLOR", "POINT")
    W_["warr"] = war_raster(); W_["warK"] = [add_war_key(far, True), add_war_key(o, False)]
    wm_ = bpy.data.materials.new("puddle"); wm_.use_nodes = True; b = wm_.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.035, 0.03, 0.022, 1); b.inputs["Roughness"].default_value = 0.12; b.inputs["Specular IOR Level"].default_value = 0.35
    vs, fs = [], []
    for (cx, cy, r) in CRAT:   # standing water in the deeper shell holes (surface at 55 % of the bowl depth)
        if r < 2.2: continue
        zc = field_h(cx, cy) - 0.45 * r * 0.55; rr = 0.6 * r; i0 = len(vs); vs.append((cx, cy, zc))
        for i in range(16): a_ = 2 * math.pi * i / 16; vs.append((cx + rr * math.cos(a_), cy + rr * math.sin(a_), zc))
        fs += [(i0, i0 + 1 + i, i0 + 1 + (i + 1) % 16) for i in range(16)]
    W_["puddles"] = mesh_obj("puddles", vs, fs, wm_)
    oc = 3000.0
    W_["outer"] = grid("outer", -oc, oc, -oc, oc, 60.0, lambda x, y: field_h(x, y) - 0.3, M, keep=lambda x, y: not (FAR[0] + 30 < x < FAR[1] - 30 and FAR[2] + 30 < y < FAR[3] - 30))
    W_["outer"].data.color_attributes.new("mud", "FLOAT_COLOR", "POINT")
    W_["near"], W_["far"] = o, far
    # grass: a vertex group = how green each point still is (the trampled band round the trench has none)
    gm = grass_mat(); o.data.materials.append(gm); W_["grassM"] = gm
    vg = o.vertex_groups.new(name="green")
    for i, v in enumerate(o.data.vertices):
        w = clamp(1.0 - mud_near(v.co.x, v.co.y) * 1.4) if (abs(v.co.x) < 11.5 and abs(v.co.y) < 22) else 0.0
        if w > 0: vg.add([i], w, "REPLACE")
    W_["grass"] = add_grass(o, "green", 90000, 0.16, "grass")
    va = o.vertex_groups.new(name="field")   # before the war: the whole field is grass, right up to (and over) the trench line
    va.add([i for i, v in enumerate(o.data.vertices) if abs(v.co.x) < 11.5 and abs(v.co.y) < 22], 1.0, "REPLACE")
    add_grass(o, "field", 110000, 0.16, "grass0")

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
    W_["walls"] = {}; W_["dug"] = {}
    for k, r in enumerate(CORR):
        x0, x1, y0, y1 = r; bay = (x0, x1) == (XR, XS); objs = []
        objs.append(floor_of((x0, x1 if not bay else XF, y0, y1), FLOOR, mud, f"c{k}"))
        if bay:   # rear wall + step riser below the step, the wall above the step, the step top
            low = lambda x, y, y0=y0, y1=y1: in_corr(x, y) and not (XF < x <= XS and y0 <= y <= y1)   # below the step the bay ends at the riser
            wl = walls_of((XR, XF, y0, y1), FLOOR, STEP, soil, f"b{k}lo", low); wh = walls_of((XR, XS, y0, y1), STEP, 0.0, soil, f"b{k}hi")
            objs += wl + wh; W_["walls"][k] = wl + wh
            objs.append(grid(f"step_{k}", XF, XS, y0, y1, 0.05, lambda x, y: STEP + 0.02 * noise.noise(V((x * 5, y * 5, 2.0))), mud))
        else:
            objs += walls_of(r, FLOOR, 0.0, soil, f"c{k}")
        W_["dug"][k] = objs
    W_["hero"] = CORR.index((XR, XS, -5.0, 5.0))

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
    if s[1] > 1.3 and tuple(rot) == (0, 0, 0):   # long along y: made of ~1 m lengths (a section cut hides whole pieces)
        n = int(math.ceil(s[1] / 1.0)); L_ = s[1] / n
        return [box("plank", V((c[0], c[1] - s[1] / 2 + L_ * (i + 0.5), c[2])), (s[0], L_ - 0.004, s[2]), mat or wood_mat(), coll=cl, bevel=0.004) for i in range(n)][0]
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
AV = {"m02": ("Military_Male_02", "body_ww1.jpg", "sm024_body_normal.jpg", "head_ww1.jpg", "sm024_head_normal.jpg"),
      "m01": ("Military_Male_01", "body_ww1.jpg", "sm002_body_normal.jpg", "sm002_head_color.jpg", "sm002_head_normal.jpg"),
      "m03": ("Military_Male_03", "body_ww1.jpg", "sm004_body_normal.jpg", "sm004_head_color.jpg", "sm004_head_normal.jpg")}
def clip_rig(name, act, inplace=False):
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
    if inplace:   # a walk: drop the forward travel (x, y of the object keys); the root empty moves along the path instead
        cb = ac.layers[0].strips[0].channelbag(ac.slots[0])
        for fc in [f for f in cb.fcurves if f.data_path == "location" and f.array_index in (0, 1)]: cb.fcurves.remove(fc)
    ad = rig.animation_data   # (its own object keys - hip height - stay: the rig is parented to a placed empty); ad.action = None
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
HPROF = [(0.172, 0.0), (0.168, 0.006), (0.150, 0.010), (0.128, 0.016), (0.124, 0.030), (0.118, 0.055), (0.104, 0.078), (0.080, 0.095), (0.045, 0.104), (0.0, 0.107)]
def helmet_r(z):
    for (r0, z0), (r1, z1) in zip(HPROF, HPROF[1:]):
        if z0 <= z <= z1: return r0 + (r1 - r0) * (z - z0) / max(1e-9, z1 - z0)
    return -1.0
def helmet_fit(c, R, up, hv, margin=0.006):
    """World matrix of the helmet: brim frame R at c, scaled (<= 1.15) then lifted until the head is inside the bowl."""
    for s_ in [1.0 + 0.01 * i for i in range(16)]:
        for dz in [0.0025 * j for j in range(13)]:
            Hw = Matrix.Translation(c + up * dz) @ R @ Matrix.Scale(s_, 4); Hi = Hw.inverted(); ok = True
            for q in hv:
                l = Hi @ q
                if l.z < 0.016: continue
                r_ = helmet_r(l.z)
                if r_ < 0 or math.hypot(l.x, l.y / 0.9) > r_ - margin / s_: ok = False; break
            if ok: return Hw
    return Matrix.Translation(c + up * 0.03) @ R @ Matrix.Scale(1.15, 4)
def neck_build(bm, body, arm, hi, cmat):
    """A whole neck. These avatars' head mesh stops at the jaw in front (their modern kit hid the throat), so the tunic's
    neckline left a hole under the chin. Built in rest pose into the body mesh itself: the under-chin, throat and neck column
    grow from the head's own lower edge (welded to it, its skin UVs carried down so the colour is continuous) into the tunic;
    then a thin 1914 stand collar round the base, its top well below the jaw so the neck shows. Every new vertex is skinned
    from its nearest original vertices, so the neck bends with the head and the shoulders like the rest of the body."""
    from mathutils import kdtree
    bpy.context.view_layer.update()
    Mw = body.matrix_world; Mi = Mw.inverted(); Ma = arm.matrix_world; ab = arm.data.bones
    n0 = Ma @ ab["Bip01 Neck"].head_local; ax = ((Ma @ ab["Bip01 Head"].head_local) - n0).normalized()
    uvl = bm.loops.layers.uv.active; dl = bm.verts.layers.deform.verify()
    def polar(q):
        d = q - n0; h_ = d.dot(ax); dr = d - ax * h_; return h_, dr
    # the head's lower boundary loop (not the eye sockets or the cut crown)
    be = [e for e in bm.edges if sum(1 for f in e.link_faces if f.material_index in hi) == 1]
    def low_v(v):
        h_, dr = polar(Mw @ v.co); return h_ < 0.105 and dr.length < 0.13
    be = [e for e in be if low_v(e.verts[0]) and low_v(e.verts[1])]
    adj = {}
    for e in be:
        for a_, b_ in ((e.verts[0], e.verts[1]), (e.verts[1], e.verts[0])): adj.setdefault(a_, []).append(b_)
    comps, seen = [], set()
    for v in adj:
        if v in seen: continue
        st, cp = [v], []; seen.add(v)
        while st:
            x_ = st.pop(); cp.append(x_)
            for y_ in adj[x_]:
                if y_ not in seen: seen.add(y_); st.append(y_)
        comps.append(cp)
    cp = max(comps, key=len); cps = set(cp)
    loop = [cp[0]]
    if all(len([w for w in adj[v] if w in cps]) == 2 for v in cp):
        prev = None
        while True:
            nx = [w for w in adj[loop[-1]] if w in cps and w is not prev]
            if not nx or nx[0] is loop[0]: break
            prev = loop[-1]; loop.append(nx[0])
    if len(loop) != len(cp): loop = cp   # not a clean cycle: order by angle below
    P = [polar(Mw @ v.co) for v in loop]
    fwd_i = max(range(len(P)), key=lambda i: P[i][1].length); fwd = P[fwd_i][1].normalized()   # the chin
    side = ax.cross(fwd)
    ang = [math.atan2(dr.dot(side), dr.dot(fwd)) for _, dr in P]
    if len(loop) == len(cp) and loop is cp:
        o_ = sorted(range(len(loop)), key=lambda i: ang[i]); loop = [loop[i] for i in o_]; P = [P[i] for i in o_]; ang = [ang[i] for i in o_]
    def uv_of(v):
        for l in v.link_loops:
            if l.face.material_index in hi: return l[uvl].uv.copy()
        return Vector((0, 0))
    UV = [uv_of(v) for v in loop]
    def nr(a):   # neck column radius by direction: a little narrower front-to-back than across
        return math.sqrt((0.057 * math.cos(a)) ** 2 + (0.063 * math.sin(a)) ** 2)
    def dirv(a): return fwd * math.cos(a) + side * math.sin(a)
    # rings below the edge: (fraction of the chin overhang kept, drop, column-height target, base flare)
    rings = []
    for i, (h0, dr) in enumerate(P):
        a = ang[i]; r0 = dr.length; n = min(nr(a), r0); ov = max(0.0, r0 - n); col = []
        hh = h0
        for keep, drop in ((0.5, 0.010 + 0.10 * ov), (0.15, 0.012 + 0.25 * ov), (0.0, 0.016)):
            hh -= drop; col.append((hh, n + keep * ov))
        for tgt, fl in ((0.03, 1.0), (0.0, 1.07), (-0.045, 1.3)):
            hh = min(hh - 0.012, tgt); col.append((hh, nr(a) * fl))
        rings.append(col)
    nring = len(rings[0]); N = len(loop)
    orig = [v for v in bm.verts]
    kd = kdtree.KDTree(len(orig))
    for i, v in enumerate(orig): kd.insert(Mw @ v.co, i)
    kd.balance()
    def skin(v, q):
        acc = {}; tot = 0.0
        for co, idx, dist in kd.find_n(q, 6):
            w = 1.0 / max(dist, 0.004) ** 2; tot += w
            for g, gw in orig[idx][dl].items(): acc[g] = acc.get(g, 0.0) + w * gw
        for g, gw in acc.items(): v[dl][g] = gw / tot
    grid = [loop]
    for k in range(nring):
        row = []
        for i in range(N):
            h_, r_ = rings[i][k]; q = n0 + ax * h_ + dirv(ang[i]) * r_
            v = bm.verts.new(Mi @ q); skin(v, q); row.append(v)
        grid.append(row)
    # skin texture for the new faces: mirror the head's own skin just above the seam (ping-pong over a 2.5 cm band), so the
    # neck carries real pores and stubble, continuous at the edge, instead of one edge texel stretched into streaks
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform
    hf = [f for f in bm.faces if f.material_index in hi]
    tri, tuv = [], []
    for f in hf:
        ls = f.loops
        for t_ in range(1, len(ls) - 1):
            tri.append(tuple(Mw @ ls[m].vert.co for m in (0, t_, t_ + 1))); tuv.append(tuple(ls[m][uvl].uv for m in (0, t_, t_ + 1)))
    bvh = BVHTree.FromPolygons([t_ for tt in tri for t_ in tt], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(tri))])
    def skin_uv(i, depth):
        m = 0.0125 - abs((depth % 0.025) - 0.0125)   # 0 at the seam, up to 1.25 cm, back to 0 ...
        h0, dr = P[i]; q = n0 + ax * (h0 + m + 0.002) + dr
        hit = bvh.find_nearest(q)
        if hit[0] is None: return UV[i]
        a_, b_, c_ = tri[hit[2]]; ua, ub, uc = tuv[hit[2]]
        r_ = barycentric_transform(hit[0], a_, b_, c_, ua.to_3d(), ub.to_3d(), uc.to_3d()); return Vector((r_.x, r_.y))
    RUV = [UV]
    for k in range(nring):
        row = []
        for i in range(N):
            h_, r_ = rings[i][k]; prev = (P[i][0], P[i][1].length) if k == 0 else rings[i][k - 1]
            row.append(None)
        RUV.append(row)
    for i in range(N):   # depth along the surface from the seam, per column
        d_ = 0.0; pv = (P[i][0], P[i][1].length)
        for k in range(nring):
            h_, r_ = rings[i][k]; d_ += math.hypot(h_ - pv[0], r_ - pv[1]); pv = (h_, r_); RUV[k + 1][i] = skin_uv(i, d_)
    nf = []
    for k in range(nring):
        for i in range(N):
            j = (i + 1) % N
            if len(loop) != len(cp) and j == 0: continue
            try: f = bm.faces.new((grid[k][i], grid[k][j], grid[k + 1][j], grid[k + 1][i]))
            except ValueError: continue
            f.material_index = hi[0]; f.smooth = True
            for l in f.loops:
                if l.vert in grid[k]: l[uvl].uv = RUV[k][grid[k].index(l.vert)]
                else: l[uvl].uv = RUV[k + 1][grid[k + 1].index(l.vert)]
            nf.append(f)
    # outward normals: test one face of the column
    bm.normal_update(); f = nf[len(nf) // 2]; c_ = Mw @ f.calc_center_median()
    if (Mw.to_3x3() @ f.normal).dot(polar(c_)[1]) < 0:
        for f in nf: f.normal_flip()
    # the collar: a 4 mm wool band hugging the column, top 3.5 cm above the neck joint in front, 5.5 cm behind
    cm = len(body.data.materials); body.data.materials.append(cmat)
    def col_r(i, h_):   # the neck column's radius at height h_ along direction i
        col = [(P[i][0], P[i][1].length)] + rings[i]
        for (ha, ra), (hb, rb) in zip(col, col[1:]):
            if hb <= h_ <= ha: return ra + (rb - ra) * (ha - h_) / max(1e-6, ha - hb)
        return col[-1][1] if h_ < col[-1][0] else col[0][1]
    NA = 48; cv = []
    for i in range(NA):
        a = -math.pi + 2 * math.pi * i / NA; li = min(range(N), key=lambda j: abs(math.atan2(math.sin(ang[j] - a), math.cos(ang[j] - a))))
        top = 0.035 + 0.02 * (1 - math.cos(a)) / 2
        prof = [(-0.035, col_r(li, -0.035) + 0.01 + 0.02 * (1 + math.cos(a)) / 2), (-0.012, col_r(li, -0.012) + 0.014), (top - 0.022, col_r(li, top - 0.022) + 0.006), (top, col_r(li, top) + 0.005)]
        outer = [(h_, r_) for h_, r_ in prof]; inner = [(top - 0.004, col_r(li, top - 0.004) + 0.0015), (top - 0.03, col_r(li, top - 0.03) + 0.0015)]
        rowv = []
        for h_, r_ in outer + inner:
            q = n0 + ax * h_ + dirv(a) * r_; v = bm.verts.new(Mi @ q); skin(v, q); rowv.append(v)
        cv.append(rowv)
    cf = []
    for i in range(NA):
        j = (i + 1) % NA
        for k in range(len(cv[0]) - 1):
            f = bm.faces.new((cv[i][k], cv[j][k], cv[j][k + 1], cv[i][k + 1])); f.material_index = cm; f.smooth = True; cf.append(f)
    bm.normal_update()
    for f in cf:   # outer rows face out, inner rows face the neck
        k = next(k for k in range(len(cv[0])) if any(cv[i][k] in f.verts for i in range(NA)))
        c_ = Mw @ f.calc_center_median(); out = polar(c_)[1]
        want = 1 if k < 3 else -1
        if (Mw.to_3x3() @ f.normal).dot(out) * want < 0: f.normal_flip()
def collar_mat():
    if "collar" in bpy.data.materials: return bpy.data.materials["collar"]
    m = bpy.data.materials.new("collar"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.14, 0.096, 0.034, 1); b.inputs["Roughness"].default_value = 0.92   # the tunic khaki, linear
    return m
def collar(name, body, arm, hi, up):
    """The 1914 service-dress stand collar, closed at the throat: a wool band from inside the tunic up over the lower edge of
    this avatar's own neck (the head mesh ends there), flared at the bottom to close the open neckline."""
    dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    pb = arm.pose.bones["Bip01 Neck"]; Mb = arm.matrix_world @ pb.matrix; n0 = arm.matrix_world @ pb.head
    ax = up; ref = V((0, 0, 1)) if abs(ax.z) < 0.8 else V((1, 0, 0)); ref = (ref - ax * ref.dot(ax)).normalized(); ref2 = ax.cross(ref)
    pts = [ev.matrix_world @ v.co for p_ in me.polygons if p_.material_index in hi for v in [me.vertices[i] for i in p_.vertices]]
    ev.to_mesh_clear()
    na = 36; low = [1e9] * na; rad = [0.0] * na
    def polar(q):
        d = q - n0; h_ = d.dot(ax); dr = d - ax * h_; return h_, dr.length, math.atan2(dr.dot(ref2), dr.dot(ref))
    P = [polar(q) for q in pts]
    for h_, r_, ang in P:
        if r_ < 0.085 and -0.06 < h_ < 0.06: i = int((ang + math.pi) / (2 * math.pi) * na) % na; low[i] = min(low[i], h_)
    lo_ok = [v for v in low if v < 1e8]; base = sum(lo_ok) / len(lo_ok) if lo_ok else 0.0
    low = [v if v < 1e8 else base for v in low]
    for h_, r_, ang in P:   # neck radius just above its lower edge
        i = int((ang + math.pi) / (2 * math.pi) * na) % na
        if low[i] + 0.004 < h_ < low[i] + 0.03 and r_ < 0.085: rad[i] = max(rad[i], r_)
    mx = max(rad) or 0.06; rad = [r_ if r_ > 0.6 * mx else mx for r_ in rad]
    for _ in range(2):
        low = [0.5 * low[i] + 0.25 * (low[(i - 1) % na] + low[(i + 1) % na]) for i in range(na)]
        rad = [0.5 * rad[i] + 0.25 * (rad[(i - 1) % na] + rad[(i + 1) % na]) for i in range(na)]
    rows = [(-0.045, 0.030), (-0.02, 0.012), (0.0, 0.006), (0.022, 0.005)]   # (height above the neck edge, clearance)
    vs, fs = [], []
    for dh, cl in rows:
        for i in range(na):
            ang = -math.pi + 2 * math.pi * (i + 0.5) / na
            vs.append(n0 + ax * (low[i] + dh) + (ref * math.cos(ang) + ref2 * math.sin(ang)) * (rad[i] + cl))
    for k in range(len(rows) - 1):
        for i in range(na): a_, b_ = k * na + i, k * na + (i + 1) % na; fs.append((a_, b_, b_ + na, a_ + na))
    o = mesh_obj(name, vs, fs, collar_mat(), smooth=True)
    sd = o.modifiers.new("t", "SOLIDIFY"); sd.thickness = 0.004
    return o, "Bip01 Neck", Mb.inverted() @ o.matrix_world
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
def soldier(name, av, loc, rz, act, phase=0.0, speed=1.0, act2=None, inplace=False):
    """One soldier: avatar `av` with his feet at loc, facing rz (deg, 0 = +y), playing mocap `act` from `phase` s."""
    fbx, bc, bn, hc, hn = AV[av]; d = A("rb", av)
    rig, ln = clip_rig(name, act, inplace); rig2 = clip_rig(name + "b", act2)[0] if act2 else None
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(d, fbx + ".fbx"), automatic_bone_orientation=False)
    new = set(bpy.data.objects) - before
    arm = [o for o in new if o.type == "ARMATURE"][0]; body = [o for o in new if o.type == "MESH"][0]
    for o in new:
        if o.type == "EMPTY": bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = name, name + "_mesh"
    if arm.animation_data and arm.animation_data.action:
        own = arm.animation_data.action; arm.animation_data.action = None; bpy.data.actions.remove(own)
    # modern kit (helmet, plate carrier, knife, pistol) is not WWI: those faces go
    drop = [i for i, ms in enumerate(body.data.materials) if any(k in ms.name for k in ("helmet", "equipment", "knife", "pistol"))]
    if drop:
        bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in drop], context="FACES"); bm.to_mesh(body.data); bm.free()
    mats = {"body": tex_mat(name + "_body", os.path.join(d, bc), os.path.join(d, bn), 0.88), "head": tex_mat(name + "_head", os.path.join(d, hc), os.path.join(d, hn), 0.55, 0.06)}
    for i, ms in enumerate(body.data.materials):
        body.data.materials[i] = mats["head"] if "head" in ms.name else mats["body"]
    root = bpy.data.objects.new(name + "_root", None); bpy.context.scene.collection.objects.link(root)
    root.location = V(loc); root.rotation_euler = Euler((0, 0, math.radians(rz)))
    for o in (arm, rig, rig2):
        if o: o.parent = root
    arm.location = (0, 0, 0.9); arm.rotation_euler = Euler((0, 0, -math.pi / 2))
    for pb in arm.pose.bones:
        if pb.name not in rig.pose.bones: continue
        c = pb.constraints.new("COPY_ROTATION"); c.target = rig; c.subtarget = pb.name
        if pb.name == "Bip01 Pelvis":
            c = pb.constraints.new("COPY_LOCATION"); c.target = rig; c.subtarget = pb.name
        if rig2:   # a second clip, blended in by influence (e.g. stand -> crouch)
            c = pb.constraints.new("COPY_ROTATION"); c.target = rig2; c.subtarget = pb.name; c.influence = 0.0; c.name = "B_rot"
            if pb.name == "Bip01 Pelvis":
                c = pb.constraints.new("COPY_LOCATION"); c.target = rig2; c.subtarget = pb.name; c.influence = 0.0; c.name = "B_loc"
    # the avatar's modern patrol cap goes (its faces are the camo part of the head texture); the Brodie helmet covers the scalp
    bm = bmesh.new(); bm.from_mesh(body.data); uv = bm.loops.layers.uv.active
    hi = [i for i, ms in enumerate(body.data.materials) if ms == mats["head"]]
    cap = [f for f in bm.faces if f.material_index in hi and all(l[uv].uv.y < 0.53 for l in f.loops) and not all(l[uv].uv.x < 0.36 and l[uv].uv.y < 0.3 for l in f.loops)]
    bmesh.ops.delete(bm, geom=cap, context="FACES")
    # leftover cap / headset fragments: small loose head islands (the eyes are 126 faces each, the head ~2500)
    bm.faces.ensure_lookup_table(); seen = set(); junk = []
    for f in bm.faces:
        if f.material_index not in hi or f.index in seen: continue
        st, comp = [f], []; seen.add(f.index)
        while st:
            x_ = st.pop(); comp.append(x_)
            for e in x_.edges:
                for y_ in e.link_faces:
                    if y_.material_index in hi and y_.index not in seen: seen.add(y_.index); st.append(y_)
        if len(comp) < 100: junk += comp
    bmesh.ops.delete(bm, geom=junk, context="FACES")
    neck_build(bm, body, arm, hi, collar_mat()); bm.to_mesh(body.data); bm.free()
    hm = bpy.data.objects.new(name + "_helmet", helmet_mesh()); bpy.context.scene.collection.objects.link(hm); hm.data.materials.append(helmet_mat())
    sd = hm.modifiers.new("t", "SOLIDIFY"); sd.thickness = 0.003
    S = {"root": root, "arm": arm, "rig": rig, "rig2": rig2, "body": body, "helmet": hm, "phase": phase, "speed": speed, "len": ln, "blend": 0.0, "name": name}
    # helmet fit, in head-bone space: crown 2 cm above the top of the skull, brim level with the brow, tipped 8 deg back
    bpy.context.scene.frame_set(1); dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    Mh = arm.matrix_world @ arm.pose.bones["Bip01 Head"].matrix
    up = (Mh.to_3x3() @ V((1, 0, 0))).normalized(); fw = (root.matrix_world.to_3x3() @ V((0, -1, 0))).normalized()
    hv = [ev.matrix_world @ v.co for p_ in me.polygons if p_.material_index in hi for v in [me.vertices[i] for i in p_.vertices]]
    top = max(hv, key=lambda q: q.dot(up)); ctr = sum(hv, V()) / len(hv)
    c = ctr + up * ((top - ctr).dot(up) + 0.02 - 0.105) - fw * 0.005
    zx = up; xx = fw.cross(zx).normalized(); yx = zx.cross(xx)
    R = Matrix((xx, yx, zx)).transposed().to_4x4() @ Matrix.Rotation(math.radians(-8), 4, "X")
    # no part of the skull may poke through the shallow bowl: smallest scale (then lift) that holds every head vertex inside
    S["hoff"] = Mh.inverted() @ helmet_fit(c, R, up, hv); ev.to_mesh_clear()
    S["att"] = [puttee(name + "_putL", body, arm, "Bip01 L Calf", hi), puttee(name + "_putR", body, arm, "Bip01 R Calf", hi)]
    SOLD.append(S); return S
def pose_soldiers(t):
    sc = bpy.context.scene; f = t * 30.0
    for S in SOLD:
        for rg in (S["rig"], S["rig2"]):
            if rg: st = rg.animation_data.nla_tracks[0].strips[0]; st.scale = 1.0 / S["speed"]; st.frame_start_ui = 1 - S["phase"] * 30.0
        if S["rig2"]:
            for pb in S["arm"].pose.bones:
                for c in pb.constraints:
                    if c.name.startswith("B_"): c.influence = S["blend"]
        vis = not S.get("hidden", False)
        for o in (S["body"], S["helmet"]) + tuple(a[0] for a in S.get("att", [])): o.hide_render = not vis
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
    bag_wall((XS + 0.02, y0), (XS + 0.02, y1), STEP, 8, cl, inward=(-1, 0), batter=-0.012)   # front wall above the step: sandbags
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
    W_["mound"] = grid("mound_hero", -4.2, 4.0, -6.0, 6.0, 0.08, lambda x, y: mound_h(x, y) - 0.01, sp, keep=lambda x, y: mound_h(x, y) > 0.0)
    W_["mound_rest"] = grid("mound_rest", -4.2, 4.0, -34.0, 34.0, 0.08, lambda x, y: mound_h(x, y) - 0.01, sp, keep=lambda x, y: mound_h(x, y) > 0.0 and not -6.0 < y < 6.0)
    for k, (y0, y1) in enumerate(sorted(BAYS)):
        duckboards((XR, XS, y0, y1), coll(f"duck{k}"))
        revet_bay(y0, y1, k); parapet_bay(y0, y1, k)

# ---------------------------------------------------------------- the build-up: lids over undug ground, the dig, water, rain, slumps, pieces dropping in
STAGE = {}
def stage(name, objs):
    """A group of pieces that drop into place one after another (bags fall a little, posts slide down)."""
    STAGE[name] = [(o, o.location.copy()) for o in objs]
def stage_coll(name, colls):
    stage(name, sorted([o for c in colls for o in c.objects], key=lambda o: (round(o.location.z, 1), o.location.y)))
def appear(name, t, t0, t1, drop=0.5, dur=0.45):
    L_ = STAGE[name]; n = max(1, len(L_))
    for i, (o, base) in enumerate(L_):
        ti = t0 + (t1 - t0) * i / n; k = sm((t - ti) / dur)
        o.hide_render = k <= 0.0
        o.location = base + V((0, 0, drop * (1 - k) ** 2))
def lid_mat():
    return W_["groundM"]
def build_stages():
    hero = W_["hero"]; M = W_["groundM"]
    # lids: unbroken field over every trench not dug yet (with its grass)
    lid_hero = grid("lid_hero", XR - 0.02, XS + 0.02, -5.02, 5.02, 0.1, lambda x, y: 0.025, M); lid_hero.data.color_attributes.new("mud", "FLOAT_COLOR", "POINT")
    vs, fs = [], []
    lids = []
    for k, (x0, x1, y0, y1) in enumerate(CORR):
        if k == hero: continue
        lids.append(grid(f"lid{k}", x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, 0.1, lambda x, y: 0.025, M))
    ks = [k for k in range(len(CORR)) if k != hero]
    for o, k in zip(lids, ks):   # corridor rects overlap at the jog corners: two coplanar lids there render black, so the later one gives way
        o.data.color_attributes.new("mud", "FLOAT_COLOR", "POINT")
        prev = [CORR[j] for j in ks if j < k]
        bm = bmesh.new(); bm.from_mesh(o.data)
        gone = [f for f in bm.faces if any(a0 < f.calc_center_median().x < a1 and b0 < f.calc_center_median().y < b1 for (a0, a1, b0, b1) in prev)]
        bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(o.data); bm.free()
    bpy.ops.object.select_all(action="DESELECT")
    for o in lids: o.select_set(True)
    bpy.context.view_layer.objects.active = lids[0]; bpy.ops.object.join(); lid_rest = bpy.context.view_layer.objects.active; lid_rest.name = "lid_rest"
    for o, n_ in ((lid_hero, 1500), (lid_rest, 9000)):
        o.data.materials.append(W_["grassM"]); vg = o.vertex_groups.new(name="all"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
        add_grass(o, "all", n_, 0.16, "grass")
    W_["lid_hero"], W_["lid_rest"] = lid_hero, lid_rest
    # the dig: the bottom of the hole, rising soil top that sinks as the men dig; the earth where the fire step will be cut
    W_["digtop"] = grid("digtop", XR, XF, -5.0, 5.0, 0.05, lambda x, y: 0.03 * noise.noise(V((x * 3, y * 3, 6.0))), W_["spoilM"])
    sf = box("stepfill", V(((XF + XS) / 2, 0.0, (STEP + 0.0) / 2)), (XS - XF + 0.004, 10.0, -STEP), W_["soilM"]); W_["stepfill"] = sf
    # water: one sheet at the water level of the dug trenches
    wm = bpy.data.materials.new("water"); wm.use_nodes = True; N = wm.node_tree.nodes; L = wm.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.06, 0.045, 0.028, 1); b.inputs["Roughness"].default_value = 0.05; b.inputs["Specular IOR Level"].default_value = 0.5
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 9.0; nz.inputs["Detail"].default_value = 3
    L.new(tc.outputs["Object"], nz.inputs["Vector"]); wv = N.new("ShaderNodeValue"); W_["waterW"] = wv; L.new(wv.outputs[0], nz.inputs["W"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.15; bp.inputs["Distance"].default_value = 0.01; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    ws = W_["water"] = grid("water", -14.0, XS, -32.0, 32.0, 0.25, lambda x, y: 0.0, wm, keep=lambda x, y: in_corr(x, y, 0.3))
    # rain: 5000 streaks in a box that follows the camera
    rm = bpy.data.materials.new("rain"); rm.use_nodes = True; N = rm.node_tree.nodes; L = rm.node_tree.links; N.remove(N["Principled BSDF"])
    tr_ = N.new("ShaderNodeBsdfTransparent"); em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.75, 0.78, 0.82, 1); em.inputs["Strength"].default_value = 0.6
    mx = N.new("ShaderNodeMixShader"); mx.inputs["Fac"].default_value = 0.22; L.new(tr_.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    NR = 5000; r = random.Random(3); W_["rainP"] = [(r.uniform(-6, 6), r.uniform(-6, 6), r.uniform(0, 8), r.uniform(0.8, 1.2)) for _ in range(NR)]
    vs = [(0, 0, 0)] * (NR * 4); fs = [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(NR)]
    W_["rain"] = mesh_obj("rain", vs, fs, rm); W_["rain"].visible_shadow = False
    # slumps: blobs of the hero bay's walls that bulge in and sag (shape key 'slump') + the fallen earth
    import numpy as np
    blobs = [(-0.55, -2.6, -0.5, 1.1), (-0.55, 2.1, -0.7, 0.9), (0.45, -0.8, -0.4, 0.8), (1.0, 3.2, -0.4, 0.7)]
    for o in W_["walls"][hero]:
        me = o.data; o.shape_key_add(name="basis"); k = o.shape_key_add(name="slump"); n = len(me.vertices)
        co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); nc = co.copy()
        for (bx, by, bz, br) in blobs:
            d2 = ((co[:, 0] - bx) / 0.5) ** 2 + ((co[:, 1] - by) / br) ** 2 + ((co[:, 2] - bz) / 0.9) ** 2
            w = np.exp(-d2 * 2.2) * (np.abs(co[:, 0] - bx) < 0.3)
            nc[:, 0] += w * 0.28 * (1 if bx < 0 else -1); nc[:, 2] -= w * 0.12
        k.data.foreach_set("co", nc.ravel())
    W_["slumpK"] = [o.data.shape_keys.key_blocks["slump"] for o in W_["walls"][hero]]
    def fallen(x, y):
        h = 0.0
        for (bx, by, bz, br) in blobs: h = max(h, 0.35 * math.exp(-(((x - bx) / 0.55) ** 2 + ((y - by) / (br * 0.9)) ** 2)))
        return FLOOR + h - 0.02 + 0.02 * noise.noise(V((x * 6, y * 6, 1.0)))
    W_["fallen"] = grid("fallen", XR, XF, -5.0, 5.0, 0.05, fallen, W_["soilM"])
    # earth heaped beside the new ditch (hero bay spoil) vs the rest
    # stages of the works
    hb = sorted(BAYS).index((-5.0, 5.0)); W_["hb"] = hb
    stage_coll("duck", [coll(f"duck{hb}")])
    stage("revet", [o for o in coll(f"revet{hb}").objects if not (o.name.startswith("bag") or o.location.z > STEP - 0.03 and o.location.x > XF)])
    stage("front", [o for o in coll(f"revet{hb}").objects if (o.name.startswith("bag") or o.location.z > STEP - 0.03 and o.location.x > XF)])
    stage_coll("parapet", [coll(f"parapet{hb}")]); stage_coll("parados", [coll(f"parados{hb}")])
    stage_coll("rest", [coll(f"{n_}{k}") for k in range(len(BAYS)) if k != hb for n_ in ("duck", "revet", "parapet", "parados")])
def rain(t, amount, cam):
    """Streaks fall at 7 m/s through a 12 x 12 x 8 m box round the camera; length = motion in 1/60 s."""
    import numpy as np
    P = W_["rainP"]; o = W_["rain"]; o.hide_render = amount <= 0.01
    if o.hide_render: return
    M = cam.matrix_basis   # (this frame's camera: matrix_world is only refreshed at the next depsgraph update)
    c = M.translation; n = int(len(P) * amount); co = np.zeros((len(P) * 4, 3), np.float32)
    right = (M.to_3x3() @ V((1, 0, 0))).normalized() * 0.0016
    for i, (x, y, z, sp) in enumerate(P[:n]):
        zz = (z - t * 7.0 * sp) % 8.0 - 4.0; p = V((c.x + x, c.y + y, c.z + zz)); top = p + V((0.05, 0.02, 0.17 * sp))
        if x * x + y * y + zz * zz < 1.0: co[4 * i:4 * i + 4] = [p, p, p, p]; continue   # a drop at the lens would fill the frame
        co[4 * i:4 * i + 4] = [p - right, p + right, top + right, top - right]
    o.data.vertices.foreach_set("co", co.ravel()); o.data.update()
def wet_all(v):
    for nm in ("soil", "mud", "spoil", "timber", "burlap", "iron"):
        set_wet(bpy.data.materials.get(nm), v)

# ---------------------------------------------------------------- props of the story: pump, periscope, crate, sign, sack, dugout, wire, shell burst
def gltf(path, loc, rz, cl, scale=1.0):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]; root = bpy.data.objects.new(os.path.basename(path), None); cl.objects.link(root)
    for o in new:
        for c in o.users_collection: c.objects.unlink(o)
        cl.objects.link(o)
        if o.parent is None: o.parent = root
    root.location = V(loc); root.rotation_euler = Euler((0, 0, math.radians(rz))); root.scale = (scale,) * 3; return root
def cyl(name, p0, p1, r, mat, cl, verts=16):
    p0, p1 = V(p0), V(p1); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(p0 + p1) / 2)
    o = bpy.context.active_object; o.name = name; o.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); o.data.materials.append(mat)
    for c in o.users_collection: c.objects.unlink(o)
    cl.objects.link(o); return o
def paint_mat(name, rgb, rough=0.6, metal=0.0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    return flat(name, rgb, rough, metal)
def text3d(txt, loc, rot, size, mat, cl, extrude=0.0008, align="CENTER"):
    cu = bpy.data.curves.new("txt", "FONT"); cu.body = txt; cu.size = size; cu.extrude = extrude; cu.align_x = align; cu.align_y = "CENTER"
    cu.font = bpy.data.fonts.load(os.path.join(ROOT, "fonts", "archivo_800_75.ttf"), check_existing=True)
    o = bpy.data.objects.new("txt", cu); cl.objects.link(o); o.location = V(loc); o.rotation_euler = rot; cu.materials.append(mat); return o
def build_props():
    hero_c = coll("props")
    iron_dark = paint_mat("castiron", (0.04, 0.038, 0.035), 0.55, 0.6)
    # the sump pump: a cast-iron barrel pump standing on the boards over the sump pit at the bay's +y end, hose to the parados
    px, py = XR + 0.22, 4.35
    W_["pump"] = [cyl("pump_barrel", (px, py, DUCK - 0.45), (px, py, DUCK + 0.75), 0.06, iron_dark, hero_c),
                  cyl("pump_spout", (px, py, DUCK + 0.62), (px - 0.25, py, DUCK + 0.62), 0.025, iron_dark, hero_c),
                  cyl("pump_handle", (px, py, DUCK + 0.8), (px + 0.38, py - 0.05, DUCK + 1.02), 0.016, wood_mat(), hero_c)]
    hose = cyl("hose", (px - 0.25, py, DUCK + 0.62), (XR - 0.05, py, 0.15), 0.03, paint_mat("rubber", (0.02, 0.02, 0.02), 0.7), hero_c); W_["pump"].append(hose)
    # brand 1: an ammunition crate on the fire step, stencilled
    cr = gltf(A("models", "wooden_military_crate", "wooden_military_crate.gltf"), (0.75, -3.6, STEP + 0.03), 90, hero_c, 0.62); W_["crate"] = cr
    stencil = paint_mat("stencil", (0.015, 0.014, 0.012), 0.8)
    text3d("ORBITRANSFER", (0.75 - 0.165, -3.6, STEP + 0.03 + 0.13), Euler((math.radians(90), 0, math.radians(-90))), 0.07, stencil, hero_c)
    # brand 2: the trench name board where the communication trench meets the line ("OrbiTransfer Alley"; trenches were named like streets)
    sb = coll("sign"); bd = plank((-4.2, 18.94, -0.35), (0.9, 0.025, 0.28), Euler((0, 0, 0)), sb, wood_mat("board", 1.6))
    plank((-4.2, 18.97, -1.0), (0.06, 0.05, 1.5), Euler((0, 0, 0)), sb)
    text3d("ORBITRANSFER ALLEY", (-4.2, 18.925, -0.35), Euler((math.radians(90), 0, 0)), 0.085, paint_mat("whitepaint", (0.7, 0.68, 0.62), 0.8), sb)
    # brand 3: a mail sack, carried by the ration party (stencilled)
    # the dugout: steps down from the rear wall to a timbered room with its roof 7 m under the field
    dg = coll("dugout"); W_["dugout"] = dg
    tim = wood_mat()
    run = 5.0; x0s, x1s = XR, XR - run; z0s, z1s = FLOOR, -9.0; ys0, ys1 = 1.0, 2.0
    nst = 20
    for i in range(nst):   # treads
        u = i / nst; x = lerp(x0s, x1s, u); z = lerp(z0s, z1s, u)
        plank((x - run / nst / 2, (ys0 + ys1) / 2, z - 0.03), (run / nst + 0.02, ys1 - ys0, 0.05), Euler((0, 0, 0)), dg)
    for i in range(0, nst, 2):   # door frames down the shaft
        u = i / nst; x = lerp(x0s, x1s, u); z = lerp(z0s, z1s, u)
        for yy in (ys0 + 0.05, ys1 - 0.05): plank((x, yy, z + 0.95), (0.1, 0.1, 1.9), Euler((0, 0, 0)), dg)
        plank((x, (ys0 + ys1) / 2, z + 1.9), (0.12, ys1 - ys0, 0.12), Euler((0, 0, 0)), dg)
    rx0, rx1, ry0, ry1, rz0, rz1 = -9.8, -5.5, -0.2, 3.4, -9.0, -7.0
    W_["room"] = (rx0, rx1, ry0, ry1, rz0, rz1)
    plank(((rx0 + rx1) / 2, (ry0 + ry1) / 2, rz0 - 0.02), (rx1 - rx0, ry1 - ry0, 0.04), Euler((0, 0, 0)), dg)
    x = rx0 + 0.3
    while x < rx1:   # roof beams and posts
        plank((x, (ry0 + ry1) / 2, rz1 - 0.09), (0.18, ry1 - ry0, 0.18), Euler((0, 0, 0)), dg)
        for yy in (ry0 + 0.09, ry1 - 0.09): plank((x, yy, (rz0 + rz1) / 2), (0.15, 0.15, rz1 - rz0), Euler((0, 0, 0)), dg)
        x += 0.9
    z = rz0 + 0.12   # boarded walls
    while z < rz1:
        plank(((rx0 + rx1) / 2, ry1 - 0.01, z), (rx1 - rx0, 0.025, 0.2), Euler((0, 0, 0)), dg); plank((rx0 + 0.01, (ry0 + ry1) / 2, z), (0.025, ry1 - ry0, 0.2), Euler((0, 0, 0)), dg); z += 0.21
    # closed in: the earth is not modelled behind the timber, so every face the cut can look through must be boarded
    plank(((rx0 + rx1) / 2, (ry0 + ry1) / 2, rz1 + 0.02), (rx1 - rx0, ry1 - ry0, 0.04), Euler((0, 0, 0)), dg)        # ceiling boards
    for (ya, yb) in ((ry0, ys0), (ys1, ry1)):                                                                    # end wall, door left open
        plank((rx1 - 0.01, (ya + yb) / 2, (rz0 + rz1) / 2), (0.025, yb - ya, rz1 - rz0), Euler((0, 0, 0)), dg)
    plank((rx1 - 0.01, (ys0 + ys1) / 2, (rz0 + 2.0 + rz1) / 2), (0.025, ys1 - ys0, rz1 - rz0 - 2.0), Euler((0, 0, 0)), dg)
    sh = coll("shaft"); vs, fs = [], []                                                                          # the stair shaft: two walls + roof
    for yy in (ys0 - 0.02, ys1 + 0.02):
        b = len(vs); vs += [(x0s, yy, z0s - 0.1), (x1s, yy, z1s - 0.1), (x1s, yy, z1s + 2.05), (x0s, yy, z0s + 2.05)]; fs.append((b, b + 1, b + 2, b + 3))
    b = len(vs); vs += [(x0s, ys0 - 0.02, z0s + 2.05), (x1s, ys0 - 0.02, z1s + 2.05), (x1s, ys1 + 0.02, z1s + 2.05), (x0s, ys1 + 0.02, z0s + 2.05)]; fs.append((b, b + 1, b + 2, b + 3))
    b = len(vs); vs += [(x0s, ys0 - 0.02, z0s - 0.1), (x1s, ys0 - 0.02, z1s - 0.1), (x1s, ys1 + 0.02, z1s - 0.1), (x0s, ys1 + 0.02, z0s - 0.1)]; fs.append((b, b + 1, b + 2, b + 3))
    mesh_obj("shaft", vs, fs, tim, coll=sh)
    for zb in (rz0 + 0.35, rz0 + 1.2):   # two-tier bunks of wire netting on timber frames
        plank((rx0 + 0.45, (ry0 + ry1) / 2 + 0.6, zb), (0.75, 2.0, 0.06), Euler((0, 0, 0)), dg, paint_mat("netting", (0.05, 0.045, 0.035), 0.9))
    plank((-7.0, 1.4, rz0 + 0.72), (1.0, 0.6, 0.04), Euler((0, 0, 0)), dg)   # table
    for (xx, yy) in ((-7.45, 1.15), (-6.55, 1.15), (-7.45, 1.65), (-6.55, 1.65)): plank((xx, yy, rz0 + 0.36), (0.05, 0.05, 0.72), Euler((0, 0, 0)), dg)
    cyl("candle", (-7.0, 1.4, rz0 + 0.74), (-7.0, 1.4, rz0 + 0.86), 0.012, paint_mat("wax", (0.8, 0.75, 0.6), 0.5), dg)
    lt = bpy.data.lights.new("candle", "POINT"); lt.energy = 25; lt.color = (1.0, 0.62, 0.3); lt.shadow_soft_size = 0.02
    lo = bpy.data.objects.new("candle_light", lt); lo.location = (-7.0, 1.4, rz0 + 0.9); dg.objects.link(lo)
    lt2 = bpy.data.lights.new("lamp", "POINT"); lt2.energy = 18; lt2.color = (1.0, 0.7, 0.4); lo2 = bpy.data.objects.new("lamp", lt2); lo2.location = (-8.9, 2.6, rz1 - 0.35); dg.objects.link(lo2)
    gltf(A("models", "wooden_lantern_01", "wooden_lantern_01.gltf"), (-8.9, 2.6, rz1 - 0.6), 0, dg, 1.0)
    gltf(A("models", "pot_enamel_01", "pot_enamel_01.gltf"), (-7.2, 1.55, rz0 + 0.74), 0, dg, 1.0)
    # barbed wire: double-apron fences, 3 belts in front of the line
    wc = coll("wire"); W_["wireC"] = wc
    wire_m = paint_mat("wirem", (0.05, 0.035, 0.025), 0.45, 0.8)
    def strand(pts, r=0.0045):
        cu = bpy.data.curves.new("w", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 1
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for i, q in enumerate(pts): sp.points[i].co = (*q, 1)
        o = bpy.data.objects.new("wire", cu); wc.objects.link(o); cu.materials.append(wire_m); return o
    rw = random.Random(5)
    for bx in (18.0, 22.0, 26.0):
        yy = -34.0; prev = None
        while yy < 34.0:
            top = V((bx + rw.uniform(-0.1, 0.1), yy, 0.95 + rw.uniform(-0.05, 0.05))); hz = field_h(top.x, top.y)
            plank((top.x, top.y, hz + 0.45), (0.06, 0.06, 1.05), Euler((rw.uniform(-0.08, 0.08), rw.uniform(-0.08, 0.08), 0)), wc, wood_mat())
            top.z += hz
            for sx in (-1.6, 1.6):   # aprons: wires from the picket top down to pegs either side
                peg = V((bx + sx, yy, field_h(bx + sx, yy) + 0.02)); strand([top, peg])
            if prev:
                for h in (0.3, 0.6, 0.95):   # strands along the line, sagging, with a little twist
                    a_, b_ = prev + V((0, 0, h - 0.95)), top + V((0, 0, h - 0.95))
                    strand([a_.lerp(b_, u) + V((0.01 * math.sin(u * 40), 0, -0.06 * math.sin(math.pi * u))) for u in [i / 12 for i in range(13)]])
                for sx in (-0.8, 0.8):
                    a_ = V((bx + sx, prev.y, 0.0)); b_ = V((bx + sx, top.y, 0.0)); a_.z = field_h(a_.x, a_.y) + 0.5; b_.z = field_h(b_.x, b_.y) + 0.5
                    strand([a_.lerp(b_, u) + V((0, 0, -0.05 * math.sin(math.pi * u))) for u in [i / 10 for i in range(11)]])
            prev = top; yy += 3.0
        # loose coils between the fences
        cx_ = bx + 2.0; yy = -33.0
        while yy < 33.0:
            pts = []
            for i in range(120):
                a_ = i / 120 * 2 * math.pi * 10; pts.append((cx_ + 0.45 * math.cos(a_), yy + i / 120 * 2.6, field_h(cx_, yy) + 0.45 + 0.45 * math.sin(a_)))
            strand(pts, 0.004); yy += 2.9
    # the shell burst: a column of thrown earth and smoke (soft-edged billows from 4D noise, lighter dust at the rim),
    # with a short-lived fire core; the domain is a sphere whose density fades to zero before its surface
    fb = bpy.data.materials.new("fire"); fb.use_nodes = True; N = fb.node_tree.nodes; L = fb.node_tree.links; N.remove(N["Principled BSDF"])
    pv = N.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = (0.13, 0.11, 0.095, 1)
    pv.inputs["Blackbody Intensity"].default_value = 0.0; L.new(pv.outputs[0], N["Material Output"].inputs["Volume"])
    pv.inputs["Emission Color"].default_value = (1.0, 0.42, 0.10, 1); pv.inputs["Anisotropy"].default_value = 0.3
    tc = N.new("ShaderNodeTexCoord"); ln_ = N.new("ShaderNodeVectorMath"); ln_.operation = "LENGTH"; L.new(tc.outputs["Object"], ln_.inputs[0])
    nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 2.2; nz.inputs["Detail"].default_value = 8.0
    nz.inputs["Roughness"].default_value = 0.62; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    def m(op, a_, b_, clamp=False):
        n_ = N.new("ShaderNodeMath"); n_.operation = op; n_.use_clamp = clamp
        for k_, v_ in enumerate((a_, b_)):
            if isinstance(v_, (int, float)): n_.inputs[k_].default_value = v_
            else: L.new(v_, n_.inputs[k_])
        return n_.outputs[0]
    shape = m("SUBTRACT", m("MULTIPLY", nz.outputs["Fac"], 2.2), m("MULTIPLY", ln_.outputs["Value"], 1.55))   # billows, thinning outward
    dens = m("MULTIPLY", m("SUBTRACT", shape, 0.25, clamp=True), 1.0)
    dval = N.new("ShaderNodeValue"); dval.outputs[0].default_value = 0.0
    L.new(m("MULTIPLY", dens, dval.outputs[0]), pv.inputs["Density"])
    core = m("POWER", m("SUBTRACT", 1.0, m("MULTIPLY", ln_.outputs["Value"], 1.8), clamp=True), 2.0)
    eval_ = N.new("ShaderNodeValue"); eval_.outputs[0].default_value = 0.0
    L.new(m("MULTIPLY", m("MULTIPLY", core, nz.outputs["Fac"]), eval_.outputs[0]), pv.inputs["Emission Strength"])
    W_["fireV"] = (dval.outputs[0], eval_.outputs[0], nz.inputs["W"])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0); burst = bpy.context.active_object; burst.name = "burst"; burst.data.materials.append(fb)
    W_["burst"] = burst; burst.hide_render = True
    fl = bpy.data.lights.new("flash", "POINT"); fl.energy = 0.0; fl.color = (1, 0.6, 0.3); flo = bpy.data.objects.new("flash", fl); bpy.context.scene.collection.objects.link(flo); W_["flash"] = (flo, fl)

# ---------------------------------------------------------------- the box periscope (two mirrors at 45 deg) and the hands that hold it
def build_periscope():
    cl = coll("periscope"); pm = wood_mat("pwood", 1.3)
    # x-ray body: a wooden box that can turn see-through (value 'xray') to show the mirrors and the light path
    m = bpy.data.materials.new("pbox"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.11, 0.075, 0.045, 1); b.inputs["Roughness"].default_value = 0.7
    xr = N.new("ShaderNodeValue"); m["xray"] = xr.name; tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader")
    sc = N.new("ShaderNodeMath"); sc.operation = "MULTIPLY"; sc.inputs[1].default_value = 0.82; L.new(xr.outputs[0], sc.inputs[0])
    L.new(sc.outputs[0], mx.inputs["Fac"]); L.new(b.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    H_, w_, d_ = 0.78, 0.07, 0.10   # tall, wide (y), deep (x)
    root = bpy.data.objects.new("periscope", None); cl.objects.link(root)
    parts = []
    for (cx, cz, sx, sz) in ((-d_ / 2, H_ / 2 + 0.06, 0.008, H_ - 0.12), (d_ / 2, H_ / 2 - 0.06, 0.008, H_ - 0.12)):   # front/back boards (windows at the ends)
        parts.append(box("pb", V((cx, 0, cz)), (sx, w_, sz), m, coll=cl))
    for cy in (-w_ / 2, w_ / 2): parts.append(box("ps", V((0, cy, H_ / 2)), (d_, 0.008, H_), m, coll=cl))
    for cz in (0.0, H_): parts.append(box("pc", V((0, 0, cz)), (d_, w_, 0.008), m, coll=cl))
    mir = paint_mat("mirror", (0.9, 0.9, 0.92), 0.02, 1.0)
    for (cz, ang) in ((0.06, -45), (H_ - 0.06, -45)):
        o = box("mirror", V((0, 0, cz)), (d_ * 1.3, w_ * 0.9, 0.004), mir, coll=cl); o.rotation_euler = Euler((0, math.radians(ang), 0)); parts.append(o)
    # the light path: from the field ahead -> top mirror -> down the tube -> bottom mirror -> the eye (glowing, shown in x-ray)
    lm = paint_mat("lightpath", (1.0, 0.8, 0.2), 0.5); lm.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1.0, 0.75, 0.15, 1)
    lm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 6.0
    path = [cyl("ray", (1.2, 0, H_ - 0.06), (0, 0, H_ - 0.06), 0.006, lm, cl), cyl("ray", (0, 0, H_ - 0.06), (0, 0, 0.06), 0.006, lm, cl), cyl("ray", (0, 0, 0.06), (-0.16, 0, 0.06), 0.006, lm, cl)]
    for o in parts + path: o.parent = root
    W_["peri"] = root; W_["periM"] = m; W_["ray"] = path; W_["periC"] = cl
    # IK hands for s1: each hand to a grip on the periscope's side
    S1 = SOLD[0]; arm = S1["arm"]
    for side, dy in (("L", 1), ("R", -1)):
        e = bpy.data.objects.new(f"grip{side}", None); cl.objects.link(e); e.parent = root; e.location = (-0.01, dy * (w_ / 2 + 0.035), 0.22 if side == "L" else 0.36)
        c = arm.pose.bones[f"Bip01 {side} Forearm"].constraints.new("IK"); c.target = e; c.chain_count = 2; c.influence = 0.0; c.name = "grip"
        W_[f"grip{side}"] = (e, c)
def place_periscope(t, on, xray):
    root = W_["peri"]; show(W_["periC"], on > 0.01)
    S1 = SOLD[0]; arm = S1["arm"]
    for side in ("L", "R"): W_[f"grip{side}"][1].influence = on
    if on <= 0.01: return
    # the eyepiece in front of his eyes: bottom window at eye level, 13 cm ahead, the top above the parapet
    hb = arm.matrix_world @ arm.pose.bones["Bip01 Head"].matrix; eye = hb.translation + V((0.06, 0, 0.03))
    root.location = V((eye.x + 0.15, eye.y, eye.z - 0.06 - 0.35 * (1 - on))); root.rotation_euler = (0, 0, 0)
    mat_val("pbox", "xray", xray)
    for o in W_["ray"]: o.hide_render = xray < 0.3

# ---------------------------------------------------------------- section cut: everything with y < ycut inside the cut box goes transparent; a cap closes the earth
def add_clip_all():
    """Every material gets: transparent where world y < ycut (and x, z inside the cut box), so the cut shows the inside."""
    for m in list(bpy.data.materials):
        if not m.use_nodes or m.name in ("rain",): continue
        nt = m.node_tree; N = nt.nodes; L = nt.links; out = next((n for n in N if n.type == "OUTPUT_MATERIAL"), None)
        if out is None or not out.inputs["Surface"].is_linked: continue
        src = out.inputs["Surface"].links[0].from_socket
        geo = N.new("ShaderNodeNewGeometry"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Position"], sep.inputs[0])
        cut = N.new("ShaderNodeValue"); cut.outputs[0].default_value = -1e6; m["ycut"] = cut.name
        lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; L.new(sep.outputs["Y"], lt.inputs[0]); L.new(cut.outputs[0], lt.inputs[1])
        bx = N.new("ShaderNodeMath"); bx.operation = "LESS_THAN"; L.new(sep.outputs["X"], bx.inputs[0]); bx.inputs[1].default_value = 4.5
        bx2 = N.new("ShaderNodeMath"); bx2.operation = "GREATER_THAN"; L.new(sep.outputs["X"], bx2.inputs[0]); bx2.inputs[1].default_value = -13.0
        m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(lt.outputs[0], m1.inputs[0]); L.new(bx.outputs[0], m1.inputs[1])
        m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; L.new(m1.outputs[0], m2.inputs[0]); L.new(bx2.outputs[0], m2.inputs[1])
        tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(m2.outputs[0], mx.inputs["Fac"]); L.new(src, mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2])
        L.new(mx.outputs[0], out.inputs["Surface"])
        if out.inputs["Displacement"].is_linked:   # no displacement across the cut
            pass
def set_cut(y):
    for m in bpy.data.materials:
        if "ycut" in m: m.node_tree.nodes[m["ycut"]].outputs[0].default_value = y
    W_["cap"].hide_render = not (-100 < y <= 0.5); W_["capd"].hide_render = not (y > 0.5); W_["cap"].location.y = W_["capd"].location.y = y
    if y < -100: return
    for o in W_["cutset"]:   # small pieces in front of the cut go whole (no hollow insides)
        if -13.0 < o.matrix_world.translation.x < 4.5 and o.matrix_world.translation.y < y: o.hide_render = True
def build_cap(dug=True):
    """The cut face of the earth at ycut: soil, from 12 m down to the surface, with the trench, the stair shaft and the room open."""
    rx0, rx1, ry0, ry1, rz0, rz1 = W_["room"]
    def solid(x, z):
        if z > mound_h(x, 0.0) + field_h(x, 0.0) - 0.005: return False
        if XR < x < XF and z > FLOOR: return False
        if XF <= x < XS and z > STEP: return False
        if dug and rx0 < x < rx1 and rz0 < z < rz1: return False
        u = (XR - x) / 5.0
        if dug and 0 <= u <= 1 and lerp(FLOOR, -9.0, u) - 0.05 < z < lerp(FLOOR, -9.0, u) + 2.0: return False
        return True
    x0, x1, z0, z1, d = -12.9, 4.4, -16.0, 0.8, 0.05
    nx, nz = int((x1 - x0) / d), int((z1 - z0) / d); vs = []; fs = []
    for j in range(nz + 1):
        for i in range(nx + 1): vs.append((x0 + i * d, 0.0, z0 + j * d))
    for j in range(nz):
        for i in range(nx):
            if solid(x0 + (i + 0.5) * d, z0 + (j + 0.5) * d): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    capm = bpy.data.materials.get("capsoil") or pbr("capsoil", "excavated_soil_wall", 2.5, tint=(0.75, 0.66, 0.55), rough_mul=0.95)
    o = mesh_obj("capd" if dug else "cap", vs, fs, capm); o.hide_render = True; W_["capd" if dug else "cap"] = o

# ---------------------------------------------------------------- camera
def make_camera():
    cd = bpy.data.cameras.new("cam"); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL"; cd.clip_start = 0.05; cd.clip_end = 3000
    co = bpy.data.objects.new("cam", cd); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co; W_["cam"] = co
def look(p, g, fov=50):
    co = W_["cam"]; co.location = V(p); d = (V(g) - V(p)).normalized()
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); co.data.angle = math.radians(fov)

# ---------------------------------------------------------------- build + per-frame state + CLI
def build():
    reset(); build_ground(); build_trench(); build_works(); build_stages(); build_props(); make_camera()
    soldier("s1", "m02", (0.0, 0.0, FLOOR), 90, "m_idle_breathe_01", act2="m_crouch_idle")
    rz0 = W_["room"][4]
    soldier("d1", "m01", (-7.0, 0.8, rz0), 180, "m_sit_table_idle_neutral_01", phase=1.3)
    soldier("d2", "m03", (-7.1, 2.05, rz0), 0, "m_sit_table_breathe_01", phase=0.4)
    for (yy, rz) in ((0.62, 0), (2.25, 0)): gltf(A("models", "folding_wooden_stool", "folding_wooden_stool.gltf"), (-7.05, yy, rz0), rz, coll("dugout"), 1.0)
    for i, (av, ph) in enumerate((("m03", 0.0), ("m01", 0.45), ("m02", 0.8))):
        soldier(f"r{i}", av, (-12.0, 19.5, FLOOR), 90, "m_walk_slow_01", phase=ph, inplace=True)
    # brand 3: the second man of the ration party carries the mail sack, stencilled
    r1 = SOLD[4]; sack = bpy.data.objects.new("mailsack", bag_mesh(1)); coll("props").objects.link(sack)
    bpy.context.scene.frame_set(1); arm = r1["arm"]; Mb = arm.matrix_world @ arm.pose.bones["Bip01 Spine2"].matrix
    fw = (r1["root"].matrix_world.to_3x3() @ V((0, -1, 0))).normalized(); c = Mb.translation - fw * 0.2 + V((0, 0, 0.02))
    sack.matrix_world = Matrix.Translation(c) @ Euler((math.radians(90), 0, math.radians(90 + 90))).to_matrix().to_4x4() @ Matrix.Diagonal((1.1, 1.2, 2.0, 1.0))
    st_ = text3d("ORBITRANSFER", c - fw * 0.135 + V((0, 0, 0.02)), Euler((math.radians(90), 0, math.radians(-90))), 0.06, paint_mat("stencil", (0.015, 0.014, 0.012), 0.8), coll("props"))
    st_.rotation_euler = (fw.to_track_quat("Y", "Z") @ Euler((0, 0, math.pi)).to_quaternion()).to_euler()
    for o in (sack, st_): r1.setdefault("att", []).append((o, "Bip01 Spine2", Mb.inverted() @ o.matrix_world))
    build_periscope(); build_cap(False); build_cap(True); add_clip_all()
    W_["cutset"] = [o for c in bpy.data.collections if c.name.startswith(("duck", "revet", "parapet", "parados", "props", "dugout", "sign")) for o in c.objects if o.type in ("MESH", "FONT")]
    staged = set(o for L_ in STAGE.values() for o, _ in L_); W_["static_cut"] = [o for o in W_["cutset"] if o not in staged]
    # speed: frame_set() re-evaluates the viewport copy of every deformed body and every hair system, which the render never
    # uses (Cycles evaluates its own render copy); the pose bones we read stay evaluated. Saves ~1.9 s a frame.
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type in ("ARMATURE", "PARTICLE_SYSTEM"): m.show_viewport = False
def show(x, on):
    """Visibility of an object, a collection or a modifier (particle systems) in the render."""
    if isinstance(x, bpy.types.Collection): x.hide_render = not on
    elif isinstance(x, bpy.types.Modifier): x.show_render = on
    else: x.hide_render = not on
def set_war(w):
    for k in W_["warK"]: k.value = w
    W_["puddles"].hide_render = w < 0.9
    show(W_["near"].modifiers["grass"], w < 0.5 and W_.get("tramp", 1.0) > 0.5); show(W_["near"].modifiers["grass0"], w < 0.5 and W_.get("tramp", 1.0) <= 0.5)
    gm = W_["groundM"]; gm.node_tree.nodes[gm["war"]].outputs[0].default_value = w
# ---------------------------------------------------------------- the camera: one unbroken path (Hermite through keys, tangents from neighbours)
CAMK = [  # t, position, look-at, fov   (low shots stay inside the dug space: below the step x < 0.35, see cam_check)
    (0.0, (-150, -380, 420), (-40, 40, 0), 50), (5.6, (-70, -150, 170), (-5, 5, 0), 48), (9.6, (-18, -26, 26), (0, 2, -1), 50),
    (11.6, (-6, -14, 9), (0, 0, -0.5), 50), (13.5, (4.2, -7.6, 2.6), (0, 0.5, -0.9), 50), (16.9, (1.2, -7.2, 2.2), (0, 0.3, -1.3), 50),
    (20.5, (0.1, -4.8, 0.6), (0.0, 0.0, -1.7), 52), (23.5, (0.2, -1.9, -1.2), (0.0, 0.0, -1.85), 50), (27.6, (0.25, -1.7, -1.25), (0.0, 0.1, -1.85), 48),
    (30.5, (0.2, -3.6, -0.6), (-0.05, 1.0, -1.75), 55), (34.5, (0.15, -4.6, -0.4), (-0.1, 1.5, -1.5), 58), (37.2, (0.1, -4.8, -0.3), (-0.1, 1.0, -1.1), 60),
    (41.0, (0.15, -4.8, 0.0), (0.0, 0.5, -1.0), 58), (44.2, (0.3, -3.6, 1.6), (0.4, 0.6, -0.9), 52), (46.6, (0.5, -7.0, 0.5), (0.2, -1.0, -0.8), 50),
    (50.0, (0.3, -8.6, -0.2), (0.0, 0.0, -0.8), 50), (54.0, (0.2, -8.2, 0.0), (0.0, 0.0, -0.7), 50), (56.2, (-0.2, -2.6, 0.95), (0.8, 0.2, 0.45), 50),
    (60.6, (-0.4, -2.4, 0.9), (1.0, 0.3, 0.4), 50), (63.2, (-5.0, -7.0, -5.0), (-6.5, 1.5, -7.6), 55), (66.4, (-5.5, -7.4, -6.0), (-6.8, 1.5, -7.9), 55),
    (68.4, (-7.0, -3.0, 1.6), (-5.0, 14.0, -1.0), 55), (70.0, (-3.0, 18.7, 1.3), (-12.0, 19.5, -1.2), 50), (71.2, (-3.05, 19.5, -0.4), (-12.0, 19.5, -1.0), 50), (72.6, (-3.1, 19.5, 2.2), (-12.0, 19.5, -1.6), 50), (72.8, (-3.1, 19.5, 2.2), (-12.0, 19.5, -1.6), 50), (74.4, (-40, -20, 48), (-25, 25, 0), 55), (75.8, (-42, -24, 52), (-25, 25, 0), 55),
    (77.6, (-2, -22, 14), (22, 0, 0), 55), (79.6, (8, -16, 5), (22, -2, 0.4), 55), (82.6, (-25, -30, 34), (0, 5, -1), 50),
    (86.0, (-12, -6, 16), (0, 11, -1), 50), (90.4, (-9, -2, 11), (0, 11, -1), 50), (94.8, (3.0, -6.8, 2.9), (0, 0, -1.0), 50), (98.5, (2.5, -5.6, 2.5), (0, 0, -1.0), 50)]
def herm(keys, t, idx):
    T = [k[0] for k in keys]
    if t <= T[0]: return V(keys[0][idx]) if idx < 3 else keys[0][idx]
    if t >= T[-1]: return V(keys[-1][idx]) if idx < 3 else keys[-1][idx]
    i = max(j for j in range(len(T) - 1) if T[j] <= t); t0, t1 = T[i], T[i + 1]; h = t1 - t0; u = (t - t0) / h
    P = lambda j: V(keys[max(0, min(len(keys) - 1, j))][idx]) if idx < 3 else V((keys[max(0, min(len(keys) - 1, j))][idx], 0, 0))
    TT = lambda j: T[max(0, min(len(T) - 1, j))]
    def tan(j):   # neighbour slope, zeroed per axis where the path turns back (no overshoot)
        a_, b_, c_ = P(j - 1), P(j), P(j + 1); m = (c_ - a_) / max(1e-6, TT(j + 1) - TT(j - 1)) * h
        for ax_ in range(3):
            if (b_[ax_] - a_[ax_]) * (c_[ax_] - b_[ax_]) <= 0: m[ax_] = 0.0
        return m
    m0, m1 = tan(i), tan(i + 1)
    if i == 0: m0 = m0 * 0
    h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    r = P(i) * h00 + m0 * h10 + P(i + 1) * h01 + m1 * h11
    return r if idx < 3 else r.x
def cam_at(t):
    return herm(CAMK, t, 1), herm(CAMK, t, 2), herm(CAMK, t, 3)

# ---------------------------------------------------------------- the state of the world at time t
OV = []   # overlay items for this frame (labels, bars, lines): drawn afterwards over the render
def ov(kind, **kw): OV.append(dict(k=kind, **kw))
def ease(t, a, b): return sm(span(t, a, b))
def mat_val(mname, key, v):
    m = bpy.data.materials.get(mname)
    if m and key in m: m.node_tree.nodes[m[key]].outputs[0].default_value = v
def state(t):
    OV.clear(); S1 = SOLD[0]
    for o in W_["static_cut"]: o.hide_render = False   # (a cut last frame may have hidden them)
    # -- war: the 1916 landscape, rewound to the 1914 field, then back as the network is built
    war = (1 - ease(t, 10.2, 11.6)) if t < 40 else ease(t, 67.6, 71.0)
    W_["tramp"] = ease(t, 12.2, 15.0) if 10.9 <= t < 40 else 1.0; mat_val("ground", "tramp", W_["tramp"])
    set_war(war)
    dugall = t < 10.9 or t >= 67.8
    W_["lid_hero"].hide_render = not (10.9 <= t < 12.1); show(W_["lid_hero"].modifiers["grass"], war < 0.5)
    W_["lid_rest"].hide_render = dugall; show(W_["lid_rest"].modifiers["grass"], war < 0.5)
    show(W_["mound_rest"], dugall)
    for k, objs in W_["dug"].items():
        for o in objs: o.hide_render = False
    dig = ease(t, 12.2, 16.2)
    W_["mound"].scale.z = 1.0 if (t < 10.9 or t > 16.2) else max(0.001, dig); W_["mound"].hide_render = 10.9 <= t < 12.2
    dz = lerp(0.0, FLOOR, dig); W_["digtop"].location.z = dz - 0.0; W_["digtop"].hide_render = not (12.0 <= t < 16.4)
    # -- the step: the earth where the fire step will be is dug away
    stp = 0.0 if t < 10.9 else (1.0 if t >= 67.8 else ease(t, 43.0, 44.4))
    sf = W_["stepfill"]; top = lerp(0.0, STEP, stp); sf.hide_render = stp >= 0.999
    sf.scale.z = max(0.001, (top - STEP) / (-STEP)); sf.location.z = STEP + (top - STEP) / 2
    # -- water and rain
    lev = FLOOR - 0.3
    if 17.5 <= t < 67.8 or t >= 10.0 and False: pass
    if t >= 17.5: lev = lerp(FLOOR - 0.05, FLOOR + 0.4, ease(t, 17.5, 21.5))
    if t >= 30.0: lev = lerp(FLOOR + 0.4, FLOOR + 0.13, ease(t, 30.0, 32.5))
    if t < 10.9: lev = FLOOR + 0.13
    W_["water"].location.z = lev; W_["water"].hide_render = lev < FLOOR - 0.04
    W_["waterW"].outputs[0].default_value = t * 0.35
    rn = ease(t, 16.9, 18.2) * (1 - ease(t, 26.5, 29.0))
    wet = 1.0 if t < 10.9 else ease(t, 17.0, 21.0)
    wet_all(wet); mat_val("mud", "wet", 0.3 + 0.7 * wet)
    # -- the works of the hero bay
    rest = 1.0 if t < 10.9 else (0.0 if t < 67.8 else None)
    for nm, (a_, b_) in (("duck", (30.3, 32.8)), ("revet", (38.0, 40.8)), ("front", (44.3, 45.9)), ("parapet", (47.6, 51.0)), ("parados", (51.0, 53.4))):
        if t < 10.9: appear(nm, 100, -2, -1)
        else: appear(nm, t, a_, b_, drop=0.45 if nm != "revet" else 0.9)
    if t < 10.9 or t >= 67.8: appear("rest", t if t >= 67.8 else 100, 67.8 if t >= 67.8 else -2, 70.6 if t >= 67.8 else -1)
    else:
        for o, base in STAGE["rest"]: o.hide_render = True
    for o in W_["pump"]: o.hide_render = not (t < 10.9 or t >= 32.6)
    # -- slumps
    sl = ease(t, 35.6, 37.4) * (1 - ease(t, 38.0, 38.7)) if 10.9 <= t < 67.8 else 0.0
    for k in W_["slumpK"]: k.value = sl
    W_["fallen"].hide_render = sl < 0.02; W_["fallen"].scale.z = 1.0; W_["fallen"].location.z = -0.35 * (1 - sl)
    # -- the hero soldier
    S1["hidden"] = False
    x, z = 0.0, FLOOR
    if 12.0 <= t < 16.4: z = dz
    if t >= 30.6 or t < 10.9: z = lerp(FLOOR, DUCK, ease(t, 30.6, 31.6)) if t >= 10.9 else STEP + 0.035
    if t >= 45.8 or t < 10.9:
        u = ease(t, 45.8, 46.6) if t >= 10.9 else 1.0; x = lerp(0.0, 0.62, u); z = lerp(DUCK, STEP + 0.035, u) + 0.18 * math.sin(math.pi * u)
    S1["root"].location = V((x, 0.0, z))
    for S in SOLD[1:3]: S["hidden"] = not (61.0 <= t < 68.5)
    for i, S in enumerate(SOLD[3:6]):   # the ration party walks up the communication trench toward the line
        S["hidden"] = not (67.6 <= t < 76.0); S["root"].location = V((-13.6 + 0.85 * max(0.0, t - 67.6) - 1.7 * i, 19.5, FLOOR + 0.02))
    S1["blend"] = ease(t, 57.4, 58.2) if t < 91 else 1.0
    pon = ease(t, 57.9, 58.6) if 10.9 <= t < 67.8 else (1.0 if t >= 91.0 or t < 10.9 else 0.0)
    pose_soldiers(t); place_periscope(t, pon, ease(t, 59.0, 59.5) * (1 - ease(t, 60.8, 61.3)))
    if pon > 0.01: pose_soldiers(t)
    # -- section cut (parapet/parados profile, then the dugout)
    cut = -1e6
    cut = cut_at(t)
    show(W_["dugout"], 61.0 <= t < 68.5); show(bpy.data.collections["shaft"], 61.0 <= t < 68.5)
    set_cut(cut); show(W_["wireC"], t >= 75.0 or t < 10.9)
    # -- shell burst in the bay beyond the +y traverse
    tb = 87.1; b = W_["burst"]; fo, fl = W_["flash"]
    if tb <= t < tb + 4.0:
        u = t - tb; b.hide_render = False; sz = 0.5 + 3.4 * (1 - math.exp(-u * 4))
        b.location = V((0.2, 13.0, FLOOR + 0.4 + sz * 1.1 + 0.5 * u)); b.scale = V((sz, sz, sz * 1.5))   # a column, rising as it spreads
        dv, ev_, wv = W_["fireV"]; dv.default_value = 14.0 * math.exp(-u * 0.3) / max(0.6, sz) ** 0.5
        ev_.default_value = 60.0 * math.exp(-u * 6); wv.default_value = 0.35 * u
        fo.location = V((0.2, 13.0, 0.5)); fl.energy = 4e5 * math.exp(-u * 12)
    else: b.hide_render = True; fl.energy = 0.0
    # -- rain and camera
    p, g, fov = cam_at(t); look(p, g, fov)
    if os.environ.get("CAM"):   # debug camera: x,y,z,gx,gy,gz,fov
        c = [float(v) for v in os.environ["CAM"].split(",")]; look(c[0:3], c[3:6], c[6])
    rain(t, rn, W_["cam"])
    overlays(t)
def cut_at(t):
    if 45.9 <= t < 55.6: return lerp(-5.0, -1.0, ease(t, 45.9, 47.0))
    if 60.6 <= t < 68.0: return lerp(-2.2, 1.5, ease(t, 60.6, 62.6))
    return -1e6
def solid_at(x, y, z, t):
    """Is (x, y, z) inside earth at time t (so a camera there would see nothing)?"""
    if -13.0 < x < 4.5 and y < cut_at(t): return False
    g = field_h(x, y) + (mound_h(x, y) if t >= 12.2 else 0.0)
    if z >= g: return False
    dug_all = t < 10.9 or t >= 67.8
    if in_corr(x, y) and z > FLOOR:
        if XR <= x <= XS and -5 <= y <= 5:
            if t < 12.2: return True
            if x > XF and z < STEP: return True
            if x > XF and z < 0 and t < 44.4 and t >= 10.9: return True
            return False
        return not dug_all
    rx0, rx1, ry0, ry1, rz0, rz1 = W_.get("room", (-9.8, -5.5, -0.2, 3.4, -9.0, -7.0))
    if 61.0 <= t < 68.5 and rx0 < x < rx1 and ry0 < y < ry1 and rz0 < z < rz1: return False
    return True
def cam_check():
    bad = []
    t = 0.0
    while t < DUR + 0.5:
        p, g, f = cam_at(t)
        if solid_at(p.x, p.y, p.z, t): bad.append(round(t, 2))
        t += 0.05
    print("camera inside earth at:", bad if bad else "never")
def overlays(t):
    """What the frame says on top: captions come from the voice; labels sit on 3D points."""
    P = lambda *q: list(q)
    if 13.4 <= t < 16.6: ov("bar", a=P(-0.65, -0.6, 0.0), b=P(-0.65, -0.6, lerp(0.0, FLOOR, ease(t, 12.2, 16.2))), text="%.1f m" % (-lerp(0.0, FLOOR, ease(t, 12.2, 16.2))), t0=13.4, t1=16.6)
    if 13.6 <= t < 16.6: ov("bar", a=P(0.32, -0.25, FLOOR if t > 16.2 else lerp(0.0, FLOOR, ease(t, 12.2, 16.2))), b=P(0.32, -0.25, (FLOOR if t > 16.2 else lerp(0.0, FLOOR, ease(t, 12.2, 16.2))) + 1.8), text="1.8 m man", t0=13.6, t1=16.6, color="#ffd34d")
    if 27.2 <= t < 28.6: ov("label", p=P(0.05, -0.05, FLOOR + 0.2), text="Trench foot", t0=27.2, t1=28.6, color="#ff5a4d")
    if 22.4 <= t < 27.0: ov("label", p=P(0.05, -0.35, FLOOR + 0.35), text="Icy water", t0=22.4, t1=27.0)
    if 30.6 <= t < 35.2: ov("label", p=P(-0.05, 1.6, DUCK), text="Duckboards", t0=30.6, t1=35.2)
    if 32.0 <= t < 35.2: ov("flow", pts=[P(-0.05, y, FLOOR + 0.1) for y in (-3.0, -1.0, 1.0, 3.0, 4.3)], t0=32.0, t1=35.2)
    if 33.3 <= t < 35.2: ov("label", p=P(XR + 0.22, 4.35, DUCK + 0.6), text="Sump + pump", t0=33.3, t1=35.2)
    for (w, p_, t0) in (("Sandbags", (1.0, 1.0, -0.4), 38.6), ("Timber posts", (XR + 0.08, -1.2, -0.7), 39.5), ("Corrugated iron", (XR + 0.05, 0.5, -1.2), 40.2)):
        if t0 <= t < 41.3: ov("label", p=list(p_), text=w, t0=t0, t1=41.3)
    if 42.4 <= t < 43.4: ov("sight", a=P(0.0, 0.0, DUCK + 1.62), b=P(0.95, 0.0, DUCK + 1.75), t0=42.4, t1=43.4, color="#ff5a4d", stop=True)
    if 44.0 <= t < 47.0: ov("label", p=P(0.75, 1.5, STEP + 0.05), text="Fire step", t0=44.0, t1=47.0)
    if 49.3 <= t < 54.6: ov("label", p=P(1.8, -1.0, 0.55), text="Parapet", t0=49.3, t1=54.6)
    if 52.0 <= t < 54.6: ov("label", p=P(-1.5, -1.0, 0.45), text="Parados", t0=52.0, t1=54.6)
    if 50.0 <= t < 51.2: ov("arrow", a=P(2.6, -1.0, 0.3), b=P(1.35, -1.0, 0.3), t0=50.0, t1=51.2, color="#ff5a4d", text="bullets")
    if 52.6 <= t < 53.8: ov("arrow", a=P(-2.6, -1.0, 1.3), b=P(-0.9, -1.0, 0.6), t0=52.6, t1=53.8, color="#ffb020", text="blast")
    if 55.9 <= t < 57.6: ov("sight", a=P(ENEMY_X, 0.3, 0.45), b=P(0.72, 0.0, 0.62), t0=55.9, t1=57.6, color="#ff3b3b")
    if 58.3 <= t < 61.0: ov("label", p=P(0.95, 0.0, 0.75), text="Periscope", t0=58.3, t1=61.0)
    if 64.0 <= t < 67.3: ov("bar", a=P(-7.6, 1.5, 0.0), b=P(-7.6, 1.5, -7.0), text="7 m of earth", t0=64.0, t1=67.3, color="#ffd34d")
    if 63.4 <= t < 67.3: ov("label", p=P(-7.7, 1.5, -8.3), text="Dugout", t0=63.4, t1=67.3)
    for (w, p_, t0) in (("Communication trench", (-40.0, 24.0, 0.0), 73.9), ("Front line", (0.0, 60.0, 0.0), 74.3), ("Support line", (-70.0, 60.0, 0.0), 74.7), ("Reserve line", (-300.0, 60.0, 0.0), 75.1)):
        if t0 <= t < 76.4: ov("label", p=list(p_), text=w, t0=t0, t1=76.4)
    if 70.6 <= t < 72.6: ov("label", p=P(-7.0, 19.5, -0.3), text="Food · water · ammunition", t0=70.6, t1=72.6)
    if 77.5 <= t < 79.7: ov("label", p=P(22.0, -2.0, 1.4), text="Barbed wire belts", t0=77.5, t1=79.7)
    if 81.3 <= t < 85.2: ov("straight", a=P(0.2, -32.0, -1.0), b=P(0.2, 32.0, -1.0), t0=81.3, t1=85.2, sweep=(83.0, 84.8))
    if 88.4 <= t < 91.0: ov("traverse", rects=[[XR, XS, 5.0, 8.0], [XR, XS, 18.0, 21.0]], t0=88.4, t1=91.0)
    if 88.4 <= t < 91.0: ov("label", p=P(0.2, 6.5, 0.4), text="Traverse", t0=88.4, t1=91.0)
def dump_ov(t, path):
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene; cam = W_["cam"]
    bpy.context.view_layer.update()   # the camera was just moved by look(): project with this frame's matrix, not the last one's
    def pr(q):
        v = world_to_camera_view(sc, cam, V(q)); return [v.x * 1080, (1 - v.y) * 1920, v.z]
    out = []
    for it in OV:
        it = dict(it)
        for k in ("p", "a", "b"):
            if k in it: it[k + "2"] = pr(it[k])
        if "pts" in it: it["pts2"] = [pr(q) for q in it["pts"]]
        if "rects" in it: it["rects2"] = [[pr((r[0], r[2], 0)), pr((r[1], r[2], 0)), pr((r[1], r[3], 0)), pr((r[0], r[3], 0))] for r in it["rects"]]
        out.append(it)
    json.dump({"t": t, "ov": out}, open(path, "w"))
def render_to(path, rs, samples):
    sc = bpy.context.scene; sc.render.resolution_percentage = int(rs * 100); sc.cycles.samples = samples; sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    if cmd != "camcheck": build()
    if cmd == "still":
        ts = [float(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
        for t in ts:
            state(t); dump_ov(t, os.path.join(OUT, f"still_{t:06.2f}.json")); render_to(os.path.join(OUT, f"still_{t:06.2f}.png"), rs, smp)
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True)
        os.makedirs(os.path.join(OUT, "ov"), exist_ok=True)
        for f in range(a, b):
            state(f / FPS); dump_ov(f / FPS, os.path.join(OUT, "ov", f"{f:05d}.json")); render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, smp)
    elif cmd == "camcheck":
        cam_check()
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "trench.blend"))
