# Outside sets: the government's photo map, the real Groom Lake terrain (Sentinel-2 colours + public height data), the dry lake at eye level, the high sky.
from base import *
from core import _img
import airsky as AS
X = {}; HZ = []
def vt(name="AgX", look_="AgX - Medium High Contrast"): s = bpy.context.scene.view_settings; s.view_transform = name; s.look = look_ if name == "AgX" else "None"
def EXP(v): bpy.context.scene.view_settings.exposure = v
def tximg(N, L, path, uv, nc=False, ext="EXTEND"): t = N.new("ShaderNodeTexImage"); t.image = _img(path, nc); t.extension = ext; L.new(uv, t.inputs["Vector"]); return t.outputs["Color"]
# ---------------------------------------------------------------- the map, zoom level by zoom level (units: pixels of zoom level 5)
def build_maps(c):
    for i, z in enumerate((5, 7, 9, 11)):
        k = 2.0 ** (5 - z); w, h = 3840 * k, 2160 * k; o = mesh_obj("map%d" % z, [(-w / 2, -h / 2, i * .01), (w / 2, -h / 2, i * .01), (w / 2, h / 2, i * .01), (-w / 2, h / 2, i * .01)], [(0, 1, 2, 3)], None, c); u = o.data.uv_layers.new()
        for li, p in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u.data[li].uv = p
        m = bpy.data.materials.new("mapm%d" % z); m.use_nodes = True; N, L = nodes(m); N.remove(N["Principled BSDF"]); tc = N.new("ShaderNodeTexCoord").outputs["UV"]; col = tximg(N, L, os.path.join(ROOT, "geo", "m%d.jpg" % z), tc)
        e = N.new("ShaderNodeEmission"); L.new(col, e.inputs[0]); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc, s.inputs[0])
        f = lambda a: mth(N, L, "MULTIPLY", mth(N, L, "MINIMUM", a, mth(N, L, "SUBTRACT", 1.0, a)), 9.0, cl=True); al = mth(N, L, "MULTIPLY", mth(N, L, "MINIMUM", f(s.outputs[0]), f(s.outputs[1])), valnode(m, "a", 1.0)) if i else None
        if al: t = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(al, mx.inputs[0]); L.new(t.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
        else: L.new(e.outputs[0], N["Material Output"].inputs["Surface"])
        o.data.materials.append(m)
def mapview(vw, cx=0, cy=0, roll=0.0):
    """Straight down on the map, the picture vw units wide."""
    f = 30; h = vw * 9 / 16 / 2 / math.tan(math.radians(f / 2)); look_up((cx, cy, h), (cx, cy, 0), f, (math.sin(roll), math.cos(roll), 0))
    for i, z in enumerate((7, 9, 11)): setv(bpy.data.materials["mapm%d" % z], "a", sst(1.15, .75, vw / (3840 * 2.0 ** (5 - z))))
# ---------------------------------------------------------------- the real terrain: 54 km, 1 unit = 100 m, the base at the origin
HM = None
def height(x, y):
    """Metres above sea level at x, y metres east / north of the base."""
    n = HM.shape[0]; c = (x + 27000) / 54000 * n - .5; r = (27000 - y) / 54000 * n - .5; i, j = int(clamp(r, 0, n - 2)), int(clamp(c, 0, n - 2)); a, b = clamp(r - i), clamp(c - j); return float((HM[i, j] * (1 - b) + HM[i, j + 1] * b) * (1 - a) + (HM[i + 1, j] * (1 - b) + HM[i + 1, j + 1] * b) * a)
def build_terrain(c, mtn, org):
    global HM
    HM = np.load(os.path.join(ROOT, "geo", "h.npz"))["h"].astype(np.float32) / 4; n = 900; g = np.linspace(-27000, 27000, n); q = (HM.shape[0] - 1) * (g + 27000) / 54000; i0 = np.clip(q.astype(int), 0, HM.shape[0] - 2); f = q - i0; A_ = HM[::-1]
    Z = (A_[i0][:, i0] * (1 - f)[None] + A_[i0][:, i0 + 1] * f[None]) * (1 - f)[:, None] + (A_[i0 + 1][:, i0] * (1 - f)[None] + A_[i0 + 1][:, i0 + 1] * f[None]) * f[:, None]; X["z0"] = z0 = height(0, 0); gx, gy = np.meshgrid(g, g)
    v = np.stack([gx / 100, gy / 100, (Z - z0) / 100], -1).reshape(-1, 3).astype(np.float32); k = np.arange(n * n).reshape(n, n); fc = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("ter"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(fc.size); me.loops.foreach_set("vertex_index", fc.ravel()); me.polygons.add(len(fc)); me.polygons.foreach_set("loop_start", np.arange(0, fc.size, 4)); me.polygons.foreach_set("use_smooth", np.ones(len(fc), bool)); me.update(calc_edges=True)
    o = bpy.data.objects.new("ter", me); c.objects.link(o); m = X["term"] = bpy.data.materials.new("term"); me.materials.append(m); m.use_nodes = True; N, L = nodes(m); b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = .95; b.inputs["Specular IOR Level"].default_value = .1
    tc = N.new("ShaderNodeTexCoord").outputs["Object"]; s = N.new("ShaderNodeSeparateXYZ"); L.new(tc, s.inputs[0]); ux, uy = s.outputs[0], s.outputs[1]
    def uv(R): cb = N.new("ShaderNodeCombineXYZ"); L.new(mth(N, L, "ADD", mth(N, L, "DIVIDE", ux, 2 * R), .5), cb.inputs[0]); L.new(mth(N, L, "ADD", mth(N, L, "DIVIDE", uy, 2 * R), .5), cb.inputs[1]); return cb.outputs[0]
    A1, A2 = tximg(N, L, os.path.join(ROOT, "geo", "sat_big.jpg"), uv(270)), tximg(N, L, os.path.join(ROOT, "geo", "sat_small.jpg"), uv(55)); ab = lambda a: mth(N, L, "ABSOLUTE", a); e = mth(N, L, "MAXIMUM", ab(ux), ab(uy)); near = mth(N, L, "DIVIDE", mth(N, L, "SUBTRACT", 54.0, e), 5.0, cl=True); col = mixc(N, L, near, A1, A2)
    n1 = noise_n(N, L, tc, 9.0, 8, .65); col = mixc(N, L, .30, col, mixc(N, L, n1, (.55, .55, .55, 1), (1.45, 1.45, 1.45, 1)), "MULTIPLY")      # fine grain the satellite cannot see
    d = mth(N, L, "SQRT", mth(N, L, "ADD", mth(N, L, "MULTIPLY", ux, ux), mth(N, L, "MULTIPLY", uy, uy))); wb = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", noise_n(N, L, tc, .06, 5, .6), .5), 90.0); rv = mth(N, L, "DIVIDE", mth(N, L, "SUBTRACT", valnode(m, "R", 1e4), mth(N, L, "ADD", d, wb)), 7.0); al = mth(N, L, "MULTIPLY", rv, 1.0, cl=True)
    col = mixc(N, L, al, (0, 0, 0, 1), col); L.new(col, b.inputs["Base Color"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .35; bp.inputs["Distance"].default_value = .25; L.new(n1, bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    rim = mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", al, mth(N, L, "SUBTRACT", 1.0, al)), valnode(m, "rim", 0.0)); em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (.35, .75, 1, 1); L.new(rim, em.inputs[1]); ad = N.new("ShaderNodeAddShader"); out = N["Material Output"].inputs["Surface"]; L.new(b.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1])
    haze(m, ad.outputs[0], 380.0)
    q = bpy.data.objects.new("mtn", me); mtn.objects.link(q); q.scale = (100,) * 3; q.location = (-org[0], -org[1], -(height(*org) - z0) - 1.2); X["mtn"] = q
def haze(m, sh, D):
    """Air between the camera and the thing: the further, the more it takes the colour of the sky (HZC, HZK)."""
    N, L = nodes(m); lp = N.new("ShaderNodeLightPath"); k = mth(N, L, "SUBTRACT", 1.0, mth(N, L, "EXPONENT", mth(N, L, "MULTIPLY", mth(N, L, "DIVIDE", lp.outputs["Ray Length"], valnode(m, "hd", D)), -1.0))); k = mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", k, lp.outputs["Is Camera Ray"]), valnode(m, "hk", 1.0))
    e = N.new("ShaderNodeEmission"); rgb = N.new("ShaderNodeRGB"); rgb.name = "hzc"; L.new(rgb.outputs[0], e.inputs[0]); mx = N.new("ShaderNodeMixShader"); L.new(k, mx.inputs[0]); L.new(sh, mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); HZ.append(m)
def air_(rgb, d, k=1.0):
    for m in HZ: m.node_tree.nodes["hzc"].outputs[0].default_value = (*rgb, 1); setv(m, "hd", d); setv(m, "hk", k)
# ---------------------------------------------------------------- the dry lake at eye level (1 unit = 1 m)
def ground_mat(name, tex, tile, tex2=None, tile2=None, tint=(1, 1, 1), edge=None):
    """A ground that does not repeat: one scan at two sizes, blended by slow noise; fades out at `edge` metres so the real terrain takes over."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]
    def smp(t, s, f, nc):
        mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / s,) * 3; L.new(tc, mp.inputs[0]); q = N.new("ShaderNodeTexImage"); q.image = _img(A("tex", t, f), nc); L.new(mp.outputs[0], q.inputs[0]); return q.outputs["Color"]
    t2, s2 = tex2 or tex, tile2 or tile * 6.3; w = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", noise_n(N, L, tc, .05, 5, .6), .42), 6.0, cl=True); c = mixc(N, L, w, smp(tex, tile, "diff.jpg", False), smp(t2, s2, "diff.jpg", False)); big = noise_n(N, L, tc, .011, 4, .55); c = mixc(N, L, 1.0, c, mixc(N, L, big, (.70, .68, .66, 1), (1.25, 1.24, 1.22, 1)), "MULTIPLY"); c = mixc(N, L, 1.0, c, (*tint, 1), "MULTIPLY")
    L.new(c, b.inputs["Base Color"]); r = mixc(N, L, w, smp(tex, tile, "rough.jpg", True), smp(t2, s2, "rough.jpg", True)); L.new(r, b.inputs["Roughness"]); nr = N.new("ShaderNodeNormalMap"); L.new(mixc(N, L, w, smp(tex, tile, "nor.jpg", True), smp(t2, s2, "nor.jpg", True)), nr.inputs["Color"]); nr.inputs["Strength"].default_value = 1.2; L.new(nr.outputs[0], b.inputs["Normal"]); b.inputs["Specular IOR Level"].default_value = .25
    sh = b.outputs[0]
    if edge:
        ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc, ln.inputs[0]); a = mth(N, L, "DIVIDE", mth(N, L, "SUBTRACT", edge, mth(N, L, "ADD", ln.outputs["Value"], mth(N, L, "MULTIPLY", big, edge * .35))), edge * .3, cl=True); t = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(a, mx.inputs[0]); L.new(t.outputs[0], mx.inputs[1]); L.new(sh, mx.inputs[2]); sh = mx.outputs[0]
    haze(m, sh, 38000.0); return m
def disc(name, R, mat, c, n=64, z=0.0): return mesh_obj(name, [(R * math.cos(i / n * 2 * math.pi), R * math.sin(i / n * 2 * math.pi), z) for i in range(n)], [tuple(range(n))], mat, c)
def scatter(name, src, n, c, r0, r1, s0, s1, seed=3, keep=lambda x, y: True, z=0.0):
    g = random.Random(seed); I = Inst(name, src, n, c); p, r, s = [], [], []; src.hide_render = True
    while len(p) < n:
        a = g.random() * 6.283; d = r0 + (r1 - r0) * g.random() ** .6; x, y = d * math.cos(a), d * math.sin(a)
        if keep(x, y): p.append((x, y, z)); r.append((0, 0, g.random() * 6.28)); k = g.uniform(s0, s1); s.append((k, k, k))
    I.set(p, r, s); return I
def build_desert(lake, scrub):
    X["lakem"] = ground_mat("lakem", "mud_cracked_dry_03", 2.6, "dry_ground_01", 9.0, (1.10, 1.02, .92), 900); disc("lake", 1000, X["lakem"], lake)
    X["scrm"] = ground_mat("scrm", "sandy_gravel_02", 2.2, "gravelly_sand", 7.0, (1.0, .93, .85), 900); disc("scrub", 1000, X["scrm"], scrub)
    for k, n, a, b, s0, s1, sd in (("shrub_03", 520, 7, 260, .5, 1.3, 1), ("searsia_burchellii", 220, 9, 300, .35, .9, 2), ("sand_rocks_small_01", 160, 4, 120, .5, 1.4, 4), ("namaqualand_boulder_04", 26, 30, 260, .5, 1.5, 5)): o = prop(k, scrub); fit(o, {"shrub_03": .9, "searsia_burchellii": 1.3, "sand_rocks_small_01": .35, "namaqualand_boulder_04": 1.1}[k], 2); scatter("sc_" + k, o, n, scrub, a, b, s0, s1, sd, KEEP)
KEEP = lambda x, y: abs(x) > 7.5 or y < -60
# ---------------------------------------------------------------- airplanes
def setm(m, **k):
    b = m.node_tree.nodes.get("Principled BSDF")
    for a, v in k.items():
        s = b.inputs[a.replace("_", " ")]
        for l in list(s.links): m.node_tree.links.remove(l)
        s.default_value = v
def silver(name="silver", rough=.24, rgb=(.80, .80, .79), pan=1.0):
    """Bare aluminium skin: panels of slightly different shine, thin seams."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); b = N["Principled BSDF"]; b.inputs["Metallic"].default_value = 1; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.9, .55, .9); L.new(tc, mp.inputs[0])
    v = N.new("ShaderNodeTexVoronoi"); v.distance = "CHEBYCHEV"; v.inputs["Randomness"].default_value = .25; L.new(mp.outputs[0], v.inputs["Vector"]); s = N.new("ShaderNodeSeparateXYZ"); L.new(v.outputs["Color"], s.inputs[0]); n = noise_n(N, L, tc, 6, 5, .6)
    L.new(mth(N, L, "ADD", mth(N, L, "MULTIPLY", s.outputs[0], .14 * pan), mth(N, L, "ADD", mth(N, L, "MULTIPLY", n, .12), rough - .12)), b.inputs["Roughness"]); L.new(mixc(N, L, s.outputs[1], (*[c * (1 - .14 * pan) for c in rgb], 1), (*rgb, 1)), b.inputs["Base Color"]); return m
def bake_glb(key, name, cl, size, axis, drop=None, floor=False, rot=None):
    o = glb_mesh(A("glb", key + ".glb"), name, cl, lambda q: "cosphere" not in q.name and not (drop and drop(q)))
    if rot: o.data.transform(Euler(tuple(math.radians(a) for a in rot)).to_matrix().to_4x4())
    bm = bmesh.new(); bm.from_mesh(o.data); seen, dd = set(), []; e = max(o.dimensions) * 2e-5 or 1e-4      # the same face twice in one place: they flicker through each other
    for f in bm.faces:
        k = tuple(round(v / e) for v in f.calc_center_median()) + (round(f.calc_area() / e / e / 50),)
        if k in seen: dd.append(f)
        seen.add(k)
    bmesh.ops.delete(bm, geom=dd, context="FACES"); bm.to_mesh(o.data); bm.free(); dd and print(name, "double faces", len(dd))
    return fit(o, size, axis, floor)
def drop_parts(o, test):
    """Take loose pieces off a model (test gets their low / high corners)."""
    g = set()
    for idx, lo, hi in islands(o.data):
        if test(lo, hi): g |= idx
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in g], context="VERTS"); bm.to_mesh(o.data); bm.free(); return len(g)
def rig(name, cl, *obs):
    e = bpy.data.objects.new(name, None); cl.objects.link(e)
    for o in obs: o.parent = e
    X[name] = e; return e
def place(n, loc, rot=(0, 0, 0), s=1.0): e = X[n]; e.location = loc; e.rotation_euler = tuple(math.radians(a) for a in rot); e.scale = (s,) * 3; return e
