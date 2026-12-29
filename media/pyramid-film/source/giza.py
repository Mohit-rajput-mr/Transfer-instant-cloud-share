# The Great Pyramid outside (every visible course and block, real size) and the cutaway through its middle with the true layout.
# Metres; x = east, y = north, z = up; the pyramid's centre is the origin. Base 230.33 m, about 138.5 m high today, 201 courses.
from core import *
from robot import link
from stone import limestone, sheet, fbm, nz
G = {}
BASE, SLOPE = 230.33, math.tan(math.radians(51.84)); TOPZ = 138.5; CORE_IN = 2.2   # the casing is gone: the core steps stand back from the old face
def courses():
    """Heights of the 201 courses: thick at the bottom (1.5 m), thinner upwards, with the real jumps (course 35 is 1.27 m again)."""
    r = random.Random(1); hs = []
    for i in range(201):
        h = 1.02 * math.exp(-i / 16.0) + 0.56 + r.uniform(-0.05, 0.05) + (0.50 if i == 34 else 0.32 if i in (35, 44, 67, 90) else 0.18 if i in (36, 74, 98, 118, 144) else 0); hs.append(h)
    k = TOPZ / sum(hs); return [h * k for h in hs]
def block_protos(cl, mat, n=9, sub=5):
    out = []
    for k in range(n):   # weathered limestone blocks: rounded broken edges, spalled corners, bulging faces; unit size
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=sub, use_grid_fill=True)
        for v in bm.verts:
            c = v.co.copy(); e = sorted((0.5 - abs(c[i]) for i in range(3))); near = max(0, 1 - (e[0] + e[1]) / 0.105); s = V((k * 13.1, k * 7.7, 0)); q = noise.noise(c * 2.1 + s); q2 = noise.noise(c * 6.5 + s)
            f = 1 - near * (0.035 + 0.34 * max(0, q) + 0.10 * abs(q2)); v.co = c * f + c.normalized() * (0.060 * q + 0.034 * q2 + 0.016 * noise.noise(c * 15 + s))
        me = bpy.data.meshes.new("blk%d" % k); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        me.materials.append(mat); o = bpy.data.objects.new("blk%d" % k, me); cl.objects.link(o); o.hide_render = True; out.append(o)
    return out
def rock_mat(name, scale=3.4, unit=14.0, tone=(0.55, 0.475, 0.37), tint=(1.05, 1.02, 0.95)):
    m = limestone(name, tex="sandstone_cracks", scale=scale, tint=tint, tone=tone, mixv=0.40, pits=0.9, stain=0.75, bumpd=0.0050, unit=unit, rough=0.95); return haze(m)
HAZE = []
def haze(m, k=1 / 2600.0):
    """Air between the camera and the stone: mixes towards the horizon's colour with distance (set by set_haze)."""
    nt = m.node_tree; N = nt.nodes; o = N["Material Output"]; sh = o.inputs["Surface"].links[0].from_socket; cd = N.new("ShaderNodeCameraData"); a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY"; a.inputs[1].default_value = -k; link(nt, cd.outputs["View Distance"], a.inputs[0]); e = N.new("ShaderNodeMath"); e.operation = "EXPONENT"; link(nt, a.outputs[0], e.inputs[0]); f = N.new("ShaderNodeMath"); f.operation = "SUBTRACT"; f.inputs[0].default_value = 1; link(nt, e.outputs[0], f.inputs[1])
    lp = N.new("ShaderNodeLightPath"); q = N.new("ShaderNodeMath"); q.operation = "MULTIPLY"; link(nt, f.outputs[0], q.inputs[0]); link(nt, lp.outputs["Is Camera Ray"], q.inputs[1]); em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.55, 0.50, 0.44, 1); mx = N.new("ShaderNodeMixShader"); link(nt, q.outputs[0], mx.inputs[0]); link(nt, sh, mx.inputs[1]); link(nt, em.outputs[0], mx.inputs[2]); link(nt, mx.outputs[0], o.inputs["Surface"]); HAZE.append((em, a, k)); return m
def set_haze(rgb=(0.55, 0.50, 0.44), s=1.0, dens=1.0):
    for em, a, k in HAZE: em.inputs["Color"].default_value = (*rgb, 1); em.inputs["Strength"].default_value = s; a.inputs[1].default_value = -k * dens
class Multi:
    """Many copies of several source meshes at once: one point cloud, each point picks its source (attribute 'k')."""
    def __init__(self, name, srcs, pos, rot, scl, kind, cl):
        n = len(pos); me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co", [c for p in pos for c in p])
        for nm, dat in (("rot", rot), ("scl", scl)): a = me.attributes.new(nm, "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", [c for p in dat for c in p])
        a = me.attributes.new("k", "INT", "POINT"); a.data.foreach_set("value", kind); me.update(); self.o = bpy.data.objects.new(name, me); cl.objects.link(self.o)
        sc = bpy.data.collections.new(name + "_src"); bpy.context.scene.collection.children.link(sc)
        for s in srcs: move_to(s, sc)
        sc.hide_render = False; nt = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree"); nt.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); nt.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N = nt.nodes; L = nt.links
        gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); io = N.new("GeometryNodeInstanceOnPoints"); io.inputs["Pick Instance"].default_value = True; ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Collection"].default_value = sc; ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
        def attr(nm, ty): q = N.new("GeometryNodeInputNamedAttribute"); q.data_type = ty; q.inputs["Name"].default_value = nm; return q.outputs["Attribute"]
        L.new(gi.outputs[0], io.inputs["Points"]); L.new(ci.outputs[0], io.inputs["Instance"]); L.new(attr("k", "INT"), io.inputs["Instance Index"]); L.new(attr("rot", "FLOAT_VECTOR"), io.inputs["Rotation"]); L.new(attr("scl", "FLOAT_VECTOR"), io.inputs["Scale"]); L.new(io.outputs[0], go.inputs[0]); self.o.modifiers.new("i", "NODES").node_group = nt
def build_giza(cl, west_only=False, sides="NESW", name="gz"):
    """The core pyramid as loose blocks on all four sides. west_only: only the half x < 0 (the cutaway); its open middle is closed by the section."""
    mat = G.setdefault("rock", rock_mat("gz_rock")); prot = block_protos(cl, mat); r = random.Random(5); P, Q, SC, KD = [], [], [], []; z = 0.0; hs = courses(); G["hs"] = hs
    for i, h in enumerate(hs):
        half = (BASE / 2) - z / SLOPE - CORE_IN * (0.55 + 0.45 * math.sin(i * 0.9) * 0.3); half2 = half
        for sd in sides:
            u = -half
            while u < half:
                w = r.uniform(0.85, 1.75) * (0.75 + 0.45 * h); w = min(w, half - u + 0.3); d = r.uniform(1.5, 2.3); cx = u + w / 2; back = r.gauss(0, 0.17) + (r.uniform(0.3, 1.2) if r.random() < 0.13 * (1 + 0.9 * nz(cx * 0.05, z * 0.05, ord(sd))) else 0); u += w + r.uniform(0.0, 0.035)
                if r.random() < 0.022 * (1 + 1.3 * nz(cx * 0.04, z * 0.06, ord(sd) + 5)): continue
                q = half - d / 2 - back; p = {"N": (cx, q), "S": (-cx, -q), "E": (q, cx), "W": (-q, -cx)}[sd]
                if west_only and p[0] > -0.6: continue
                hh = h * r.uniform(0.80, 1.02); P.append((p[0], p[1], z + hh / 2 - 0.02)); a = {"N": 0, "S": math.pi, "E": -math.pi / 2, "W": math.pi / 2}[sd]; Q.append((r.uniform(-0.014, 0.014), r.uniform(-0.014, 0.014), a + r.uniform(-0.03, 0.03))); SC.append((w * 1.035, d, hh * 1.04)); KD.append(r.randrange(9))
        z += h
    r2 = random.Random(9)   # fallen pieces and rubble on the ledges and at the foot
    for i in range(9000):
        t = r2.random(); sd = r2.choice(sides); half = BASE / 2 + r2.uniform(-1.5, 9) * r2.random(); cx = r2.uniform(-half, half); s = 0.10 + 0.75 * r2.random() ** 4
        if t < 0.45: zz = r2.uniform(0, 70); half = BASE / 2 - zz / SLOPE - 1.7; cx = r2.uniform(-half, half); k = 0; acc = 0
        else: zz = 0
        if t < 0.45:
            for h in hs:
                if acc + h > zz: break
                acc += h
            zz = acc + s * 0.2; half = BASE / 2 - zz / SLOPE - 1.25
        p = {"N": (cx, half), "S": (cx, -half), "E": (half, cx), "W": (-half, cx)}[sd]
        if west_only and p[0] > -1: continue
        P.append((*p, zz + s * 0.22)); Q.append((r2.uniform(0, 6), r2.uniform(0, 6), r2.uniform(0, 6))); SC.append((s, s * r2.uniform(0.6, 1.3), s * r2.uniform(0.5, 0.9))); KD.append(r2.randrange(9))
    print("blocks", len(P)); m = Multi(name, prot, P, Q, SC, KD, cl); vs, fs = [], []; z = 0; inner = rock_mat("gz_in" + name, tone=(0.30, 0.24, 0.17))   # a dark inner body, so no light leaks between the blocks
    for (zz, ha) in ((-2, BASE / 2 - 3.6), (TOPZ - 1.5, BASE / 2 - TOPZ / SLOPE - 3.6 + 1.0)): ha = max(0.4, ha); x1 = -9.0 if west_only else ha; vs += [(-ha, -ha, zz), (x1, -ha, zz), (x1, ha, zz), (-ha, ha, zz)]
    fs = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]; mesh_obj(name + "_core", vs, fs, inner, coll=cl); return m
def neighbours(cl, src):
    """Khafre (behind, to the south-west, with its smooth cap of casing) and Menkaure, copies of the same masonry at their true size and place."""
    for nm, x, y, k in (("khafre", -334, -354, 0.983), ("menkaure", -571, -738, 0.44)):
        for o in (src.o, bpy.data.objects[src.o.name + "_core"]): q = o.copy(); q.name = nm; cl.objects.link(q); q.location = (x, y, 6 if nm == "khafre" else 2); q.scale = (k * 0.935, k * 0.935, k * 0.985 * 1.03) if nm == "khafre" else (k,) * 3; q.rotation_euler.z = math.pi / 2
    h, b = 136.4, 215.3; z0 = 92.0; r = (b / 2) * (1 - z0 / h) + 1.6; vs = [(-r, -r, z0), (r, -r, z0), (r, r, z0), (-r, r, z0), (0, 0, h + 1.5)]; n = 26; P, F = [], []
    for s in range(4):
        a, c = V(vs[s]), V(vs[(s + 1) % 4]); t = V(vs[4]); k0 = len(P)
        for j in range(n + 1):
            for i in range(n + 1): v = j / n; p = (a.lerp(c, i / n)).lerp(t, v); nrm = (c - a).cross(t - a).normalized(); P.append(p + nrm * ((0.35 * fbm(p.x * 0.12, p.y * 0.12 + p.z * 0.2, 4) - (1.1 * max(0, nz(p.x * 0.09, p.z * 0.09, 7)) if v < 0.12 else 0)) * (1 - v)))
        F += [(k0 + j * (n + 1) + i, k0 + j * (n + 1) + i + 1, k0 + (j + 1) * (n + 1) + i + 1, k0 + (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    o = mesh_obj("cap", P, F, rock_mat("gz_cap", scale=9, unit=30, tone=(0.60, 0.53, 0.43)), smooth=True, coll=cl); o.location = (-334, -354, 6)
def build_desert(cl, cut=False):
    """The plateau: wind-worn sand and gravel with real relief, a paved strip at the foot, low ridges on the horizon."""
    g = pbr("desert", "sandy_gravel_02", 2.6, tint=(1.20, 1.23, 1.02)); nt = g.node_tree; N = nt.nodes; b = N["Principled BSDF"]; c = b.inputs["Base Color"].links[0].from_socket; tc = next(n for n in N if n.type == "TEX_COORD")
    for s, a, rgb in ((0.012, 0.75, (0.72, 0.64, 0.54)), (0.09, 0.55, (0.80, 0.74, 0.66)), (0.7, 0.4, (0.74, 0.70, 0.64))):
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = s; n.inputs["Detail"].default_value = 7; link(nt, tc.outputs["Object"], n.inputs["Vector"]); mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.4; mr.inputs["From Max"].default_value = 0.65; mr.inputs["To Max"].default_value = a; link(nt, n.outputs["Fac"], mr.inputs["Value"])
        q = N.new("ShaderNodeMix"); q.data_type = "RGBA"; q.blend_type = "MULTIPLY"; link(nt, mr.outputs[0], q.inputs["Factor"]); link(nt, c, q.inputs["A"]); q.inputs["B"].default_value = (*rgb, 1); c = q.outputs["Result"]
    hs_ = N.new("ShaderNodeHueSaturation"); hs_.inputs["Saturation"].default_value = 0.62; hs_.inputs["Value"].default_value = 1.12; link(nt, c, hs_.inputs["Color"]); link(nt, hs_.outputs[0], b.inputs["Base Color"]); haze(g); vs, fs = [], []; R_ = [0, 60, 110, 122, 130, 140, 152, 166, 182, 200, 222, 248, 280, 320, 370, 440, 530, 650, 820, 1050, 1400, 1900, 2700, 4000, 6500, 11000]; nA = 220
    for r_ in R_:
        for k in range(nA):
            a = 2 * math.pi * k / nA; x, y = r_ * math.cos(a), r_ * math.sin(a); f = sm((r_ - 150) / 500); z = -0.05 + f * (9 * fbm(x * 0.0022, y * 0.0022, 3) + 2.5 * fbm(x * 0.011, y * 0.011, 5)) + 0.35 * sm((r_ - 128) / 30) * fbm(x * 0.05, y * 0.05, 8) - 26 * sm((r_ - 500) / 2500) + (70 * max(0, fbm(x * 0.0004, y * 0.0004, 11)) * sm((r_ - 2500) / 4000)); vs.append((x, y, z))
    for i in range(len(R_) - 1):
        for k in range(nA):
            if cut and max(vs[i * nA + k][0], vs[(i + 1) * nA + (k + 1) % nA][0]) > 1e-3: continue
            fs.append((i * nA + k, (i + 1) * nA + k, (i + 1) * nA + (k + 1) % nA, i * nA + (k + 1) % nA))
    mesh_obj("desert", vs, fs, g, smooth=True, coll=cl)
    r = random.Random(4); sm_ = limestone("pebble", tex="worn_rock_natural_01", scale=0.8, tone=(0.52, 0.43, 0.31), mixv=0.5, unit=6, bumpd=0.004); pr = block_protos(cl, sm_, 4, 3); P, Q, SC, K = [], [], [], []
    for i in range(16000): a = r.uniform(0, 2 * math.pi); d = 128 + 260 * r.random() ** 2; x, y = d * math.cos(a), d * math.sin(a); x = -abs(x) - 1 if cut else x; s = 0.05 + 0.55 * r.random() ** 6; P.append((x, y, 0.05 + s * 0.1)); Q.append((r.uniform(0, 6), r.uniform(0, 6), r.uniform(0, 6))); SC.append((s, s * 0.8, s * 0.6)); K.append(r.randrange(4))
    Multi("stones", pr, P, Q, SC, K, cl)

# ---------------------------------------------------------------- the cutaway: a clean cut through the middle, seen from the east
A26 = math.radians(26.3)
def inclined(p, L_, ang, h, up=1):   # a passage as (y, z) corners: from p southwards for L_, h high (square to its slope)
    c, s = math.cos(ang), math.sin(ang) * up; q = (p[0] - L_ * c, p[1] + L_ * s); return [p, q, (q[0] + (h * s if up > 0 else h * s), q[1] + h * c) if False else (q[0], q[1] + h / c), (p[0], p[1] + h / c)]
YE_, ZE_ = 101.0, 17.0
CAV = {
 "desc": inclined((YE_, ZE_), 105.2, math.radians(26.5), 1.25, -1), "asc": inclined((YE_ - 27.0 * math.cos(A26) - 0.6, ZE_ - 27.0 * math.sin(A26) + 1.55), 39.0, A26, 1.25),
 "gallery": None, "hpass": [(41.0, 21.2), (2.6, 21.2), (2.6, 22.4), (41.0, 22.4)], "queen": [(2.62, 20.9), (-2.62, 20.9), (-2.62, 25.6), (0, 27.15), (2.62, 25.6)],
 "kpass": [(-0.6, 43.0), (-8.3, 43.0), (-8.3, 44.2), (-4.6, 44.2), (-4.6, 46.8), (-1.6, 46.8), (-1.6, 44.2), (-0.6, 44.2)], "king": [(-8.4, 42.9), (-13.65, 42.9), (-13.65, 48.75), (-8.4, 48.75)],
 "sub": [(8.6, -30.6), (-6.5, -30.6), (-6.5, -26.4), (1.5, -26.4), (1.5, -29.4), (8.6, -29.4)], "nfc": [(100.2, 20.1), (91.2, 20.1), (91.2, 22.2), (100.2, 22.2)]}
_c, _s = math.cos(A26), math.sin(A26); _g0 = (41.0, 21.6); CAV["gallery"] = [_g0, (_g0[0] - 46.7 * _c, _g0[1] + 46.7 * _s), (_g0[0] - 46.7 * _c, _g0[1] + 46.7 * _s + 8.6), (_g0[0], _g0[1] + 8.6)]
for i in range(5): z_ = 50.3 + i * 2.35; CAV["rel%d" % i] = [(-8.6, z_), (-13.5, z_), (-13.5, z_ + 1.0)] + ([(-11.05, z_ + 3.4)] if i == 4 else []) + [(-8.6, z_ + 1.0)]
QS = [(-2.6, 22.7), (-4.6, 22.7), (-4.6 - 61.6 * math.cos(math.radians(39.6)), 22.7 + 61.6 * math.sin(math.radians(39.6)))]      # Queen's Chamber south shaft: chamber wall, bend, the slab
QN = [(2.6, 22.7), (4.6, 22.7), (4.6 + 61.0 * math.cos(math.radians(36.7)), 22.7 + 61.0 * math.sin(math.radians(36.7)))]; KS = [(-13.7, 44.0), (-15.4, 44.0), (-15.4 - 49.0 * math.cos(math.radians(45)), 44.0 + 49.0 * math.sin(math.radians(45)))]; KN = [(-8.4, 44.0), (-6.0, 44.0), (-6.0 + 68.0 * math.cos(math.radians(32.6)), 44.0 + 68.0 * math.sin(math.radians(32.6)))]
VOID = (18.0, 60.5); XC = -0.9
def section_maps(W_=6144, y0=-190.0, z0=-46.0, span=380.0, zspan=190.0):
    """Colour and relief of the cut face: every course at its true height, every joint, no two blocks alike; bedrock below."""
    import numpy as np; from PIL import Image; H_ = int(W_ * zspan / span); m = W_ / span; rs = np.random.default_rng(3); C = np.zeros((H_, W_, 3), np.float32); B = np.full((H_, W_), 0.5, np.float32)
    def ns(s, o=4):
        g = np.zeros((H_, W_), np.float32); a = 1.0; t = 0
        for i in range(o): c = max(1, int(s / 2 ** i)); g += a * np.asarray(Image.fromarray((rs.random((H_ // c + 3, W_ // c + 3)) * 255).astype(np.uint8)).resize((W_, H_), Image.BICUBIC), np.float32) / 255; t += a; a *= 0.62
        return g / t
    fine, mid = ns(22, 4), ns(300, 5); z = 0.0; base = np.array([0.30, 0.255, 0.195], np.float32)
    for h in G["hs"]:
        a, b = int((z - z0) * m), int((z + h - z0) * m); half = BASE / 2 - z / SLOPE; y = -half - 2
        while y < half + 2:
            w = rs.uniform(1.0, 2.6); q0, q1 = int((y - y0) * m), int((y + w - y0) * m); C[a:b, q0:q1] = base * rs.uniform(0.70, 1.12) * (1 + rs.uniform(-0.05, 0.05, 3)); B[a:b, q0:q1] = rs.uniform(0.35, 0.75); j = max(1, int(0.045 * m * rs.uniform(0.6, 2.4))); C[a:b, q0:q0 + j] *= 0.30; B[a:b, q0:q0 + j] = 0.05; y += w
        C[a:a + max(1, int(0.045 * m)), :] *= 0.36; B[a:a + max(1, int(0.045 * m)), :] = 0.05; z += h
    g0 = int(-z0 * m); C[:g0] = np.array([0.22, 0.18, 0.135]) ; lay = np.sin((np.arange(g0)[:, None] / m) * 2.3 + 3.0 * mid[:g0]) * 0.10; C[:g0] *= (0.95 + lay)[..., None]; B[:g0] = 0.5 + lay * 1.5
    C *= (0.62 + 0.76 * fine)[..., None] * (0.72 + 0.56 * mid)[..., None]; B = B * 0.75 + fine * 0.35
    to = lambda a: Image.fromarray((np.clip(a, 0, 1)[::-1] * 255).astype(np.uint8)); return to(np.clip(C, 0, 1) ** (1 / 2.2)), to(B), (y0, z0, span, zspan)
def grow_line(nm, pts, r, rgb, cl):
    """A glowing line that can grow along its length: G['grow'][name] = (material, strength node, growth node)."""
    pts = [V(p) for p in pts]; L_ = [0]
    for a, b in zip(pts, pts[1:]): L_.append(L_[-1] + (b - a).length)
    Q = []; n = 60
    for i in range(n + 1):
        s = L_[-1] * i / n; k = max(j for j in range(len(pts) - 1) if L_[j] <= s + 1e-9); Q.append(pts[k].lerp(pts[k + 1], (s - L_[k]) / (L_[k + 1] - L_[k])))
    o = tube_mesh(nm, Q, r, None, cl, 8); o.data.materials.clear(); at_ = o.data.attributes.new("u", "FLOAT", "POINT"); at_.data.foreach_set("value", [(i // 8) / n for i in range(len(o.data.vertices))]); m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; N.remove(N["Principled BSDF"]); a = N.new("ShaderNodeAttribute"); a.attribute_name = "u"; gv = N.new("ShaderNodeValue"); gv.outputs[0].default_value = 1.0; sv = N.new("ShaderNodeValue"); sv.outputs[0].default_value = 1.0; lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; link(nt, a.outputs["Fac"], lt.inputs[0]); link(nt, gv.outputs[0], lt.inputs[1])
    em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*rgb, 1); link(nt, sv.outputs[0], em.inputs[1]); tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); link(nt, lt.outputs[0], mx.inputs[0]); link(nt, tr.outputs[0], mx.inputs[1]); link(nt, em.outputs[0], mx.inputs[2]); link(nt, mx.outputs[0], N["Material Output"].inputs["Surface"]); o.data.materials.append(m); return (o, sv, gv)
def line_set(nm, s=0.0, u=1.0):
    o, sv, gv = G["shafts"][nm]; o.hide_render = s <= 0; sv.outputs[0].default_value = s; gv.outputs[0].default_value = u
def void_set(k=0.0, tilt=0.0, split=0.0, bright=1.0):
    """The Big Void's cloud: k strength; tilt radians (0 level .. 26 deg like the gallery); split 0 = one space, 1 = several."""
    vo = G["voids"]; ys = (0.0, -0.62, 0.62)
    for i, o in enumerate(vo):
        o.hide_render = k * (1 if i == 0 else split) <= 0.002; s = lerp(1.0, 0.36, split); d = ys[i] * 20.5; o.location = (XC + 1.0, VOID[0] + d * math.cos(tilt), VOID[1] - d * math.sin(tilt)); o.scale = (4.5, 20.5 * (s if i == 0 else 0.30), 6.6 * lerp(1, 0.8, split)); o.rotation_euler.x = -tilt
        mat_val(o.data.materials[0], k * 0.12 * bright * (1 if i == 0 else split))
def build_cut(cl):
    from robot import curve2d; G.setdefault("hs", courses()); z = 0.0; L_, R_ = [], []
    for h in G["hs"]: hw = BASE / 2 - z / SLOPE - 2.4; L_ += [(-hw, z), (-hw, z + h)]; R_ += [(hw, z), (hw, z + h)]; z += h
    outer = [(-188, -45), (-188, -0.4)] + L_ + R_[::-1] + [(188, -0.4), (188, -45)]; holes = [c for c in CAV.values()]
    ci, bi, (y0, z0, sp, zs) = section_maps(); m = bpy.data.materials.new("section"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]; uv = N.new("ShaderNodeUVMap")
    t1 = N.new("ShaderNodeTexImage"); t1.image = pil_img("sec_c", ci); t2 = N.new("ShaderNodeTexImage"); t2.image = pil_img("sec_b", bi); t2.image.colorspace_settings.name = "Non-Color"
    for t in (t1, t2): link(nt, uv.outputs[0], t.inputs["Vector"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.55; bp.inputs["Strength"].default_value = 1.0; link(nt, t2.outputs["Color"], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"]); link(nt, t1.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.95; b.inputs["Specular IOR Level"].default_value = 0.2
    def section(extra=(), nm="section"):
        o = curve2d(nm, [outer] + holes + list(extra), 0.04, 0.0, m, cl, axis="X"); o.location.x = XC; me = o.data; [me.uv_layers.remove(q_) for q_ in list(me.uv_layers)]; U = me.uv_layers.new(name="UVMap")
        for lp in me.loops: q = me.vertices[lp.vertex_index].co; U.data[lp.index].uv = ((q.y - y0) / sp, (q.z - z0) / zs)
        return o
    G["section"] = section; G["sec0"] = section()
    inn = limestone("cav", scale=1.4, tone=(0.66, 0.58, 0.46), mixv=0.5, pits=0.3, stain=0.3, unit=8, bumpd=0.004); G["cavlights"] = []
    for nm, P in CAV.items():
        d = {"queen": 2.9, "king": 5.2, "gallery": 1.05, "sub": 6}.get(nm, 0.9 if not nm.startswith("rel") else 5); n = len(P); vs = [(XC + 0.02, *p) for p in P] + [(XC - d, *p) for p in P]; mesh_obj("cv_" + nm, vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], inn, coll=cl)
        k = {"gallery": 7, "desc": 9, "asc": 4, "hpass": 5}.get(nm, 1)
        for i in range(k):
            u = (i + 0.5) / k; a, b_ = V((0, *P[0])), V((0, *P[1])); c = a.lerp(b_, u); hh = P[-1][1] - P[0][1]; q = point_light("cvl", (XC - d * 0.35, c.y, c.z + min(3.0, hh * 0.55)), {"gallery": 90, "queen": 130, "king": 160, "sub": 120}.get(nm, 45 if k == 1 else 22), (1.0, 0.70, 0.40), cl, 0.12 if nm != "gallery" else 0.55); G["cavlights"].append((q, q.data.energy, nm))
    G["shafts"] = {}
    for nm, P in (("QS", QS), ("QN", QN), ("KS", KS), ("KN", KN)): G["shafts"][nm] = grow_line("sl_" + nm, [(XC + 0.10, *p) for p in P], 0.17, (1.0, 0.62, 0.26) if nm[0] == "Q" else (0.75, 0.72, 0.66), cl)
    # the Big Void: no sharp walls, because its true shape is unknown: a soft cool cloud where the three detectors agree
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0); me = bpy.data.meshes.new("void"); bm.to_mesh(me); bm.free(); vo = bpy.data.objects.new("void", me); cl.objects.link(vo); vo.location = (XC + 1.0, *VOID); vo.scale = (4.5, 20.5, 6.6)
    vm = bpy.data.materials.new("voidm"); vm.use_nodes = True; nt = vm.node_tree; N = nt.nodes; N.remove(N["Principled BSDF"]); tc = N.new("ShaderNodeTexCoord"); ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; link(nt, tc.outputs["Object"], ln.inputs[0]); mr = N.new("ShaderNodeMapRange"); mr.interpolation_type = "SMOOTHERSTEP"; mr.inputs["From Min"].default_value = 1.0; mr.inputs["From Max"].default_value = 0.35; link(nt, ln.outputs["Value"], mr.inputs["Value"])
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.6; n.inputs["Detail"].default_value = 3; link(nt, tc.outputs["Object"], n.inputs["Vector"]); r2 = N.new("ShaderNodeMapRange"); r2.inputs["From Min"].default_value = 0.30; r2.inputs["From Max"].default_value = 0.65; r2.inputs["To Min"].default_value = 0.35; link(nt, n.outputs["Fac"], r2.inputs["Value"]); mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; link(nt, mr.outputs[0], mu.inputs[0]); link(nt, r2.outputs[0], mu.inputs[1]); val = N.new("ShaderNodeValue"); val.outputs[0].default_value = 0.0; vm["val"] = val.name; m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; link(nt, mu.outputs[0], m2.inputs[0]); link(nt, val.outputs[0], m2.inputs[1])
    ve = N.new("ShaderNodeEmission"); ve.inputs["Color"].default_value = (0.28, 0.62, 1.0, 1); link(nt, m2.outputs[0], ve.inputs["Strength"]); ab = N.new("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (0.02, 0.04, 0.08, 1); link(nt, m2.outputs[0], ab.inputs["Density"]); ad = N.new("ShaderNodeAddShader"); link(nt, ve.outputs[0], ad.inputs[0]); link(nt, ab.outputs[0], ad.inputs[1]); link(nt, ad.outputs[0], N["Material Output"].inputs["Volume"]); me.materials.append(vm); G["voids"] = [vo]
    for i in (1, 2): o2 = vo.copy(); o2.data = me.copy(); cl.objects.link(o2); m2_ = vm.copy(); o2.data.materials.clear(); o2.data.materials.append(m2_); G["voids"].append(o2)
    void_set(0)
