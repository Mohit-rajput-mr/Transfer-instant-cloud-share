# The Djedi crawler, rebuilt from the expedition photographs (proportions, colours, parts): two red-covered carriages on
# free-rolling spoked wheels, twin LED lamps, sideways bracing tubes with round soft pads, sliding central rods with a rack,
# an aluminium camera tube and the bending "snake" camera with six LEDs. Metres, true size (fits a 20 x 20 cm shaft).
# Local frame: +Y = up the shaft, z = 0 the shaft floor. Rear carriage at y = 0, front carriage at y = R["L"].
from core import *

def link(nt, a, b): nt.links.new(a, b)
def dusty(name, rgb, rough=0.5, metal=0.0, dust=0.35, bump=0.15, scale=260.0, dust_rgb=(0.58, 0.51, 0.41)):
    """Painted / machined surface with limestone dust lying on the upward faces and in patches, fine scratches in the gloss."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); n1 = N.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = scale * 0.16; n1.inputs["Detail"].default_value = 9; n1.inputs["Roughness"].default_value = 0.68; link(nt, tc.outputs["Object"], n1.inputs["Vector"])
    n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = scale * 4; n2.inputs["Detail"].default_value = 4; link(nt, tc.outputs["Object"], n2.inputs["Vector"])
    g = N.new("ShaderNodeNewGeometry"); sx = N.new("ShaderNodeSeparateXYZ"); link(nt, g.outputs["Normal"], sx.inputs[0])
    up = N.new("ShaderNodeMapRange"); up.inputs["From Min"].default_value = -0.2; up.inputs["From Max"].default_value = 1.0; up.inputs["To Min"].default_value = 0.25; link(nt, sx.outputs["Z"], up.inputs["Value"])
    r = N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = 0.62 - dust * 0.45; r.inputs["From Max"].default_value = 0.78 - dust * 0.25; link(nt, n1.outputs["Fac"], r.inputs["Value"])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; link(nt, r.outputs[0], mu.inputs[0]); link(nt, up.outputs[0], mu.inputs[1])
    ad = N.new("ShaderNodeMath"); ad.operation = "ADD"; ad.use_clamp = True; link(nt, mu.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = dust * 0.12
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (*rgb, 1); mx.inputs["B"].default_value = (*dust_rgb, 1); link(nt, ad.outputs[0], mx.inputs["Factor"]); link(nt, mx.outputs["Result"], b.inputs["Base Color"])
    rr = N.new("ShaderNodeMix"); rr.data_type = "FLOAT"; rr.inputs["A"].default_value = rough; rr.inputs["B"].default_value = 0.95; link(nt, ad.outputs[0], rr.inputs["Factor"]); link(nt, rr.outputs["Result"], b.inputs["Roughness"])
    if metal: me = N.new("ShaderNodeMix"); me.data_type = "FLOAT"; me.inputs["A"].default_value = metal; me.inputs["B"].default_value = 0.0; link(nt, ad.outputs[0], me.inputs["Factor"]); link(nt, me.outputs["Result"], b.inputs["Metallic"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = 0.0004; link(nt, n2.outputs["Fac"], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"])
    return m
def curve2d(name, loops, depth, bev, mat, cl, axis="X", res=24):
    """A flat plate cut from closed outlines (first = outside, the rest = holes), `depth` thick with rounded edges, as a mesh facing `axis`."""
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = max(1e-5, depth / 2 - bev); cu.bevel_depth = bev; cu.bevel_resolution = 2; cu.offset = -bev
    for pts in loops:
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for p, q in zip(sp.points, pts): p.co = (*q, 0, 1)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o, do_unlink=True)
    if axis == "X": me.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))   # plate u,v -> y,z
    elif axis == "Y": me.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    me.materials.clear(); me.materials.append(mat); q = bpy.data.objects.new(name, me); cl.objects.link(q)
    for p in me.polygons: p.use_smooth = p.area < 4e-6 or len(p.vertices) == 4
    return q
circ = lambda r, n=48, c=(0, 0), a0=0.0: [(c[0] + r * math.cos(a0 + 2 * math.pi * k / n), c[1] + r * math.sin(a0 + 2 * math.pi * k / n)) for k in range(n)]
def torus(name, R_, r, mat, cl, n=72, k=14):
    vs, fs = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(k): b = 2 * math.pi * j / k; q = R_ + r * math.cos(b); vs.append((r * 1.25 * math.sin(b), q * math.cos(a), q * math.sin(a)))
    for i in range(n):
        for j in range(k): fs.append((i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j))
    return mesh_obj(name, vs, fs, mat, smooth=True, coll=cl)
def rbox(name, c, s, r, mat, cl, seg=4):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    if r: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(s) * 0.49), segments=seg, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); o.location = c; cl.objects.link(o); me.materials.append(mat); w = o.modifiers.new("wn", "WEIGHTED_NORMAL"); return o
def par(o, p): o.parent = p; return o
def empty(name, cl, loc=(0, 0, 0), p=None):
    e = bpy.data.objects.new(name, None); cl.objects.link(e); e.location = loc
    if p: e.parent = p
    return e
def wire(name, pts, r, mat, cl, p=None):
    o = curve_tube(name, pts, r, mat, cl, res=10)
    if p: o.parent = p
    return o
R = {}
def build_robot(cl):
    rd = random.Random(4); M = {}
    M["red"] = dusty("dj_red", (0.40, 0.022, 0.018), 0.6, dust=0.18); M["wheel"] = dusty("dj_wheel", (0.48, 0.030, 0.022), 0.5, dust=0.20); M["rub"] = dusty("dj_tread", (0.46, 0.045, 0.035), 0.9, dust=0.62, bump=0.7)
    M["alu"] = dusty("dj_alu", (0.60, 0.61, 0.63), 0.30, 1.0, dust=0.14); M["tube"] = dusty("dj_tube", (0.72, 0.73, 0.75), 0.24, 1.0, dust=0.08); M["dark"] = dusty("dj_dark", (0.030, 0.031, 0.034), 0.45, dust=0.26); M["rail"] = dusty("dj_rail", (0.10, 0.10, 0.11), 0.35, 0.8, dust=0.2)
    M["pad"] = dusty("dj_pad", (0.62, 0.61, 0.58), 0.85, dust=0.4, bump=0.8); M["pcb"] = dusty("dj_pcb", (0.012, 0.10, 0.045), 0.35, dust=0.12); M["chip"] = flat("dj_chip", (0.012, 0.012, 0.013), 0.35); M["whitep"] = dusty("dj_white", (0.70, 0.70, 0.68), 0.4, dust=0.2)
    M["brass"] = dusty("dj_brass", (0.62, 0.40, 0.14), 0.3, 1.0, dust=0.12); M["blk"] = flat("dj_blk", (0.010, 0.010, 0.011), 0.4); M["grey"] = dusty("dj_cable", (0.42, 0.42, 0.41), 0.55, dust=0.3)
    W_C = [flat("dj_w%d" % i, c, 0.45) for i, c in enumerate([(0.55, 0.02, 0.02), (0.02, 0.18, 0.05), (0.02, 0.06, 0.40), (0.62, 0.42, 0.02), (0.60, 0.60, 0.58), (0.25, 0.04, 0.30), (0.012, 0.012, 0.012)])]
    M["yel"] = dusty("dj_yel", (0.62, 0.42, 0.015), 0.4, dust=0.15); M["led"] = val_emit("dj_led", (1.0, 0.92, 0.82), 0.0); M["ledm"] = val_emit("dj_redled", (1, 0.05, 0.02), 6.0); M["lens"] = glass("dj_lens", (0.9, 0.93, 1.0), 0.0, 1.5)
    M["refl"] = flat("dj_refl", (0.85, 0.85, 0.83), 0.35); R["M"] = M
    root = empty("djedi", cl); R["root"] = root; R["car"] = []; R["pads"] = []; R["wheels"] = []; R["lamps"] = []
    def screw(p, x, y, z, ax="X", r=0.0016):
        d = {"X": V((0.0012, 0, 0)), "Y": V((0, 0.0012, 0)), "Z": V((0, 0, 0.0012))}[ax]; par(cyl("scr", V((x, y, z)) - d, V((x, y, z)) + d, r, M["alu"], cl, 12), p)
    def wheel(p, x, y, r):
        h = empty("whl", cl, (x, y, r), p); s = 1 if x > 0 else -1; n = 8
        holes = [circ(r * 0.150, 20, (r * 0.60 * math.cos(a), r * 0.60 * math.sin(a))) for a in [2 * math.pi * k / n for k in range(n)]]
        par(curve2d("w_disc", [circ(r * 0.93, 72)] + holes, 0.0062, 0.0010, M["wheel"], cl), h); par(torus("w_rim", r * 0.930, r * 0.070, M["rub"], cl), h)
        par(cyl("w_hub", (-0.0070, 0, 0), (0.0070, 0, 0), r * 0.20, M["wheel"], cl, 32), h); par(cyl("w_brg", (-0.0078, 0, 0), (0.0078, 0, 0), r * 0.115, M["alu"], cl, 28), h); par(cyl("w_ax", (-0.0095, 0, 0), (0.0095, 0, 0), r * 0.055, M["rail"], cl, 6, smooth=False), h)
        for k in range(8): a = 2 * math.pi * (k + 0.5) / 8; par(rbox("w_rib", (0.0036 * s, r * 0.55 * math.cos(a), r * 0.55 * math.sin(a)), (0.0024, 0.0030, 0.0030), 0.0008, M["wheel"], cl, 2), h)
        R["wheels"].append((h, r)); return h
    def lamp(p, x, y, z, d):
        """A white LED lamp: dished reflector, 2 x 3 LEDs, facing d = +1 (up the shaft) or -1."""
        e = empty("lamp", cl, (x, y, z), p); par(cyl("l_body", (0, -0.010 * d, 0), (0, 0, 0), 0.0135, M["whitep"], cl, 32, r1=0.0150), e); par(cyl("l_rim", (0, 0, 0), (0, 0.0016 * d, 0), 0.0155, M["refl"], cl, 40), e)
        for i in range(3):
            for j in range(2): par(cyl("l_led", (0.0060 * (i - 1), 0.0014 * d, 0.0068 * (j - 0.5)), (0.0060 * (i - 1), 0.0026 * d, 0.0068 * (j - 0.5)), 0.0023, M["led"], cl, 14), e)
        for s in (-1, 1): par(cyl("l_scr", (0.0118 * s, 0.001 * d, 0.0), (0.0118 * s, 0.0026 * d, 0.0), 0.0013, M["alu"], cl, 10), e)
        ld = bpy.data.lights.new("dj_spot", "SPOT"); ld.energy = 0; ld.color = (1.0, 0.91, 0.80); ld.spot_size = math.radians(104); ld.spot_blend = 0.75; ld.shadow_soft_size = 0.009
        o = bpy.data.objects.new("dj_spot", ld); cl.objects.link(o); o.parent = e; o.location = (0, 0.006 * d, 0); o.rotation_euler = V((0, d, -0.06)).to_track_quat("-Z", "Y").to_euler(); R["lamps"].append(o); return e
    def brace(p, y, z, front):
        """Bracing actuator: a housing across the carriage, a tube each side and a round soft pad that pushes on the wall."""
        par(rbox("b_house", (0, y, z), (0.070, 0.016, 0.017), 0.0015, M["dark"], cl), p); res = []
        for s in (-1, 1):
            par(rbox("b_block", (0.036 * s, y, z), (0.014, 0.020, 0.021), 0.0014, M["alu"], cl), p); e = empty("pad", cl, (0, y, z), p)
            par(cyl("b_tube", (0.030 * s, 0, 0), (0.0815 * s, 0, 0), 0.0046, M["tube"], cl, 24), e); par(cyl("b_neck", (0.079 * s, 0, 0), (0.0835 * s, 0, 0), 0.0072, M["whitep"], cl, 24), e)
            q = cyl("b_pad", (0.0830 * s, 0, 0), (0.0885 * s, 0, 0), 0.0135, M["pad"], cl, 40, r1=0.0150); par(q, e); par(cyl("b_face", (0.0882 * s, 0, 0), (0.0905 * s, 0, 0), 0.0150, M["pad"], cl, 40, r1=0.0138), e)
            for a in (0.8, 2.9, 5.0): par(cyl("b_dim", (0.0798 * s, 0.0052 * math.cos(a), 0.0052 * math.sin(a)), (0.0842 * s, 0.0052 * math.cos(a), 0.0052 * math.sin(a)), 0.0010, M["alu"], cl, 8), e)
            res.append((e, s))
        R["pads"].append((front, res))
    def bundle(p, a, b, n, sag, seed, r=0.00062):
        q = random.Random(seed); a, b = V(a), V(b)
        for i in range(n):
            j = lambda k: V((q.uniform(-k, k), q.uniform(-k, k), q.uniform(-k, k))); m = (a + b) / 2 + V((0, 0, sag)) + j(0.004); off = V(((i - n / 2) * 0.0015, 0, 0))
            wire("wr", [a + off, a.lerp(m, 0.55) + off + j(0.002), m + j(0.003), b.lerp(m, 0.5) + j(0.002), b + off * 0.6], r, W_C[(i + seed) % 7], cl, p)
    def pcb(p, c, s, seed):
        q = random.Random(seed); par(rbox("pcb", c, (s[0], s[1], 0.0014), 0.0003, M["pcb"], cl, 1), p)
        for i in range(16):
            w, l, h = q.choice([(0.006, 0.006, 0.0012), (0.004, 0.009, 0.0022), (0.0022, 0.0022, 0.0014), (0.003, 0.0016, 0.001), (0.008, 0.004, 0.004)]); x, y = q.uniform(-0.45, 0.45) * (s[0] - w), q.uniform(-0.45, 0.45) * (s[1] - l)
            par(rbox("ic", (c[0] + x, c[1] + y, c[2] + 0.0007 + h / 2), (w, l, h), 0.0002, q.choice([M["chip"], M["chip"], M["whitep"], M["brass"]]), cl, 1), p)
        for i in range(12): par(cyl("pin", (c[0] - s[0] / 2 + 0.004 + i * 0.00254, c[1] + s[1] / 2 - 0.003, c[2]), (c[0] - s[0] / 2 + 0.004 + i * 0.00254, c[1] + s[1] / 2 - 0.003, c[2] + 0.007), 0.0003, M["brass"], cl, 6), p)
    # ---- the two carriages
    for ci in (0, 1):
        fr = ci == 1; c = empty("carriage%d" % ci, cl, (0, 0, 0), root); R["car"].append(c); r = 0.058 if fr else 0.052; zf = r
        for s in (-1, 1): wheel(c, 0.0705 * s, 0.0, r)
        par(cyl("axle", (-0.070, 0, r), (0.070, 0, r), 0.0036, M["alu"], cl, 20), c)
        for s in (-1, 1):   # side plates with lightening holes, bolted
            prof = [(-0.062, 0.030), (0.050, 0.030), (0.062, 0.046), (0.060, 0.078), (0.036, 0.098), (-0.050, 0.098), (-0.066, 0.080)]
            par(curve2d("side", [prof, circ(0.0095, 28, (-0.034, 0.060)), circ(0.0065, 24, (0.036, 0.064))], 0.0032, 0.0005, M["dark"], cl), c).location.x = 0.0500 * s
            for (y, z) in ((-0.055, 0.040), (0.045, 0.038), (-0.046, 0.090), (0.034, 0.090), (0.0, 0.090)): screw(c, 0.0522 * s, y, z)
        par(rbox("deck", (0, -0.004, 0.098), (0.102, 0.112, 0.0030), 0.0006, M["alu"], cl, 2), c); par(rbox("floorp", (0, -0.006, 0.034), (0.100, 0.100, 0.0030), 0.0006, M["dark"], cl, 2), c)
        par(cyl("motor", (-0.018, -0.046, 0.066), (-0.018, 0.006, 0.066), 0.0140, M["alu"], cl, 40), c); par(cyl("motcap", (-0.018, 0.006, 0.066), (-0.018, 0.018, 0.066), 0.0110, M["blk"], cl, 32), c); par(cyl("gear", (-0.018, 0.018, 0.066), (-0.018, 0.026, 0.066), 0.0075, M["brass"], cl, 22, smooth=False), c)
        par(cyl("motor2", (0.026, -0.040, 0.060), (0.026, 0.020, 0.060), 0.0105, M["yel"], cl, 36), c); par(cyl("mc2", (0.026, 0.020, 0.060), (0.026, 0.028, 0.060), 0.0085, M["blk"], cl, 28), c)
        pcb(c, (0.0, 0.046, 0.1005), (0.074, 0.030), 11 + ci); pcb(c, (0.006, -0.010, 0.046), (0.060, 0.056), 21 + ci)
        # the red cover: a rounded shell with a lip, screws and a seam
        cz = 0.128 if not fr else 0.124; par(rbox("cover", (0, -0.018, cz), (0.092, 0.076, 0.052), 0.013, M["red"], cl, 6), c); par(rbox("lip", (0, -0.018, 0.1035), (0.098, 0.083, 0.0050), 0.0022, M["red"], cl, 3), c)
        for sx in (-1, 1):
            for sy in (-1, 1): screw(c, 0.0455 * sx, -0.018 + 0.0375 * sy, 0.1062, "Z", 0.0021)
        if not fr:   # vent holes in rows on top of the rear cover
            for i in range(9):
                for j in range(7): par(cyl("vent", (0.0072 * (i - 4), -0.018 + 0.0076 * (j - 3), cz + 0.0252), (0.0072 * (i - 4), -0.018 + 0.0076 * (j - 3), cz + 0.02615), 0.0017, M["blk"], cl, 12), c)
        yl = 0.052; par(rbox("lampbar", (0, yl - 0.007, 0.128), (0.066, 0.005, 0.040), 0.005, M["red"] if fr else M["dark"], cl, 3), c)
        for s in (-1, 1): lamp(c, 0.0170 * s, yl + 0.005, 0.130, 1)
        par(cyl("eyeb", (0.0, yl - 0.004, 0.108), (0.0, yl + 0.010, 0.108), 0.0062, M["blk"], cl, 28), c); par(cyl("eyeg", (0.0, yl + 0.0100, 0.108), (0.0, yl + 0.0108, 0.108), 0.0044, M["lens"], cl, 24), c)   # the small driving camera
        brace(c, (0.030 if fr else -0.058), 0.146 if fr else 0.112, fr); brace(c, (-0.066 if fr else 0.066), 0.074, fr)
        bundle(c, (0.020, 0.040, 0.108), (0.030, 0.010, 0.140), 6, 0.018, 3 + ci); bundle(c, (-0.028, 0.044, 0.104), (-0.018, 0.012, 0.070), 7, 0.022, 9 + ci); bundle(c, (-0.034, -0.052, 0.098), (0.028, -0.060, 0.080), 6, 0.02, 14 + ci); bundle(c, (0.036, 0.040, 0.103), (0.028, 0.030, 0.060), 5, 0.012, 31 + ci)
        par(cyl("sled", (0.030, 0.0585, 0.1035), (0.030, 0.0600, 0.1035), 0.0014, M["ledm"], cl, 10), c)
    # ---- between the carriages: two sliding rods fixed to the front, sleeves on the rear, a toothed rack, the camera tube
    f, b = R["car"][1], R["car"][0]
    for s in (-1, 1):
        par(cyl("rod", (0.0150 * s, 0.05, 0.050), (0.0150 * s, -0.500, 0.050), 0.0066, M["rail"], cl, 28), f); par(cyl("sleeve", (0.0150 * s, 0.030, 0.050), (0.0150 * s, 0.112, 0.050), 0.0098, M["dark"], cl, 32), b); par(cyl("collar", (0.0150 * s, 0.108, 0.050), (0.0150 * s, 0.116, 0.050), 0.0112, M["alu"], cl, 32), b)
        par(cyl("collar2", (0.0150 * s, -0.066, 0.050), (0.0150 * s, -0.076, 0.050), 0.0108, M["alu"], cl, 32), f)
    par(rbox("rack", (0, -0.225, 0.0575), (0.0085, 0.55, 0.0070), 0.0006, M["rail"], cl, 1), f); vs, fs = [], []
    for i in range(170):   # the teeth of the rack
        y = 0.046 - i * 0.0032; k = len(vs); vs += [(-0.0040, y, 0.0610), (0.0040, y, 0.0610), (0.0040, y - 0.0020, 0.0610), (-0.0040, y - 0.0020, 0.0610), (-0.0040, y - 0.0006, 0.0632), (0.0040, y - 0.0006, 0.0632), (0.0040, y - 0.0014, 0.0632), (-0.0040, y - 0.0014, 0.0632)]
        fs += [(k, k + 1, k + 5, k + 4), (k + 1, k + 2, k + 6, k + 5), (k + 2, k + 3, k + 7, k + 6), (k + 3, k, k + 4, k + 7), (k + 4, k + 5, k + 6, k + 7)]
    par(mesh_obj("teeth", vs, fs, M["rail"], coll=cl), f)
    # ---- the snake camera: aluminium tube, black vertebrae, a head with six LEDs round a lens. Rebuilt every frame by pose_snake
    sn = empty("snake", cl, (0.0, 0.0, 0.0), f); R["snake"] = sn; R["tube"] = par(cyl("s_tube", (0, -0.30, 0), (0, 0, 0), 0.0040, M["tube"], cl, 32), sn); par(cyl("s_guide", (0, 0.020, 0.0800), (0, 0.062, 0.0800), 0.0075, M["dark"], cl, 28), f)
    R["vert"] = []
    for i in range(7):
        e = empty("vt", cl, (0, 0, 0), sn); par(cyl("v_ring", (0, -0.0022, 0), (0, 0.0022, 0), 0.0039, M["blk"], cl, 28), e); par(cyl("v_waist", (0, 0.0022, 0), (0, 0.0052, 0), 0.0027, M["rail"], cl, 20), e)
        for a in (0, math.pi / 2, math.pi, 1.5 * math.pi): par(cyl("v_pin", (0.0033 * math.cos(a), -0.001, 0.0033 * math.sin(a)), (0.0033 * math.cos(a), 0.0055, 0.0033 * math.sin(a)), 0.00035, M["alu"], cl, 6), e)
        R["vert"].append(e)
    h = empty("s_head", cl, (0, 0, 0), sn); R["head"] = h; par(cyl("h_body", (0, -0.002, 0), (0, 0.0100, 0), 0.0040, M["blk"], cl, 40), h); par(cyl("h_ring", (0, 0.0096, 0), (0, 0.0104, 0), 0.0040, M["alu"], cl, 40, r1=0.0037), h)
    M["sled"] = val_emit("dj_sled", (1.0, 0.95, 0.88), 0.0)
    for k in range(6): a = math.pi / 6 + k * math.pi / 3; par(cyl("h_led", (0.0026 * math.cos(a), 0.0103, 0.0026 * math.sin(a)), (0.0026 * math.cos(a), 0.0109, 0.0026 * math.sin(a)), 0.00078, M["sled"], cl, 14), h)
    par(cyl("h_lens", (0, 0.0102, 0), (0, 0.0110, 0), 0.0011, M["blk"], cl, 20), h); par(sphere("h_glass", (0, 0.0108, 0), 0.0009, M["lens"], cl, 16, 8, (1, 0.5, 1)), h)
    ld = bpy.data.lights.new("snake_light", "SPOT"); ld.energy = 0; ld.color = (1.0, 0.95, 0.90); ld.spot_size = math.radians(118); ld.spot_blend = 0.8; ld.shadow_soft_size = 0.0028; o = bpy.data.objects.new("snake_light", ld); cl.objects.link(o); o.parent = h; o.location = (0, 0.0125, 0); o.rotation_euler = V((0, 1, 0)).to_track_quat("-Z", "Y").to_euler(); R["slight"] = o
    # ---- the grey umbilical: leaves the rear carriage and lies on the shaft floor
    R["cable"] = par(wire("umb", [(0.02, -0.050, 0.082), (0.026, -0.090, 0.066), (0.030, -0.140, 0.020), (0.018, -0.21, 0.0040), (-0.012, -0.40, 0.0036), (0.022, -0.8, 0.0036), (-0.016, -1.5, 0.0036), (0.01, -2.6, 0.0036)], 0.0033, M["grey"], cl), b)
    R["cable2"] = par(wire("umb2", [(-0.02, -0.050, 0.086), (-0.030, -0.085, 0.070), (-0.024, -0.150, 0.018), (0.006, -0.24, 0.0026), (0.024, -0.45, 0.0024), (-0.018, -0.9, 0.0024), (0.02, -1.6, 0.0024), (-0.01, -2.6, 0.0024)], 0.0021, M["blk"], cl), b)
    return root
def gait(u):
    """The inchworm for `u` steps: (rear y, front y, rear grip 0..1, front grip 0..1). One step = 9 cm."""
    S = 0.09; n = math.floor(u); f = u - n; L0 = 0.30
    if f < 0.12: ry, fy, rg, fg = 0, 0, sm(f / 0.12), 1.0                       # both hold: the rear pads go out
    elif f < 0.22: ry, fy, rg, fg = 0, 0, 1.0, 1 - sm((f - 0.12) / 0.10)        # the front lets go
    elif f < 0.52: ry, fy, rg, fg = 0, sm((f - 0.22) / 0.30), 1.0, 0.0          # the body stretches
    elif f < 0.62: ry, fy, rg, fg = 0, 1, 1.0, sm((f - 0.52) / 0.10)            # the front grips
    elif f < 0.70: ry, fy, rg, fg = 0, 1, 1 - sm((f - 0.62) / 0.08), 1.0        # the rear lets go
    else: ry, fy, rg, fg = sm((f - 0.70) / 0.30), 1, 0.0, 1.0                   # the rear catches up
    return (n + ry) * S, (n + fy) * S + L0, rg, fg
def pose_robot(y0=0.0, u=0.0, lamps=1.0, grip=None, half=0.100, led=None):
    """The crawler with its rear axle at y0 after u inchworm steps; pads reach the walls at x = +-half when gripping."""
    ry, fy, rg, fg = gait(u)
    if grip: rg, fg = grip
    R["car"][0].location.y = y0 + ry; R["car"][1].location.y = y0 + fy; R["y"] = (y0 + ry, y0 + fy)
    for fr, pr in R["pads"]:
        g = fg if fr else rg
        for e, s in pr: e.location.x = s * (half - 0.0905 - 0.0075 * (1 - g))
    for i, (h, r) in enumerate(R["wheels"]): h.rotation_euler.x = -(R["y"][0 if i < 2 else 1]) / r
    for o in R["lamps"]: o.data.energy = 1.5 * lamps
    mat_val(R["M"]["led"], (38.0 * lamps) if led is None else led)
def pose_snake(out, yaw=0.0, pitch=0.0, z=0.080, x=0.0, light=0.0):
    """The camera tube pushed `out` metres past the front carriage's nose; the neck bends by yaw / pitch (radians) in even steps."""
    sn = R["snake"]; sn.location = (x, 0.060 + out, z); m = Matrix.Identity(4); n = len(R["vert"]); st = Euler((pitch / (n + 1), 0, yaw / (n + 1)), "XYZ").to_matrix().to_4x4()
    for e in R["vert"]: m = m @ st; e.matrix_local = m @ Matrix.Translation((0, 0.0022, 0)); m = m @ Matrix.Translation((0, 0.0058, 0))
    m = m @ st; R["head"].matrix_local = m; R["slight"].data.energy = 0.32 * light; mat_val(R["M"]["sled"], 30.0 * light); bpy.context.view_layer.update()

def tail(lim=None, fall=(0, 0, -1), floor=None, side=(0.35, -0.94, 0)):
    """The cables behind the robot. lim: local distance behind the rear axle where the track ends; from there they hang down and run over the floor."""
    M = R["root"].matrix_world; Mi = M.inverted()
    for k in ("cable", "cable2"):
        if R[k].type == "CURVE":   # once: the drawn curve becomes a fine mesh tube that can hang and bend
            o = R[k]; o.data.resolution_u = 48; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n = bpy.data.objects.new(k, me); o.users_collection[0].objects.link(n); n.parent = o.parent; n.matrix_basis = o.matrix_basis.copy(); n.matrix_parent_inverse = o.matrix_parent_inverse.copy(); bpy.data.objects.remove(o, do_unlink=True); R[k] = n
        me = R[k].data
        if k + "0" not in R: R[k + "0"] = [v.co.copy() for v in me.vertices]; R[k + "m"] = R[k].matrix_basis.copy()
        O = R[k + "0"]; rear = R["car"][0].location.y; out = []
        for p in O:
            if lim is None or p.y > -lim: out.append(p); continue
            s = -p.y - lim; a = V((p.x, -lim + rear, p.z)); w = M @ a; h = max(0.02, w.z - (floor if floor is not None else 0.008)); b = 0.09
            if s < b * 1.5708: th = s / b; bk = (M.to_3x3() @ V((0, -1, 0))); bk.z = 0; bk.normalize(); q = w + bk * b * math.sin(th) + V((0, 0, -b * (1 - math.cos(th))))
            else:
                bk = (M.to_3x3() @ V((0, -1, 0))); bk.z = 0; bk.normalize(); q = w + bk * b + V((0, 0, -b)); r = s - b * 1.5708
                if r < h - b: q.z -= r
                else: q.z = w.z - h; q += V(side).normalized() * (r - h + b) + V((0.03 * math.sin(r * 5), 0.02 * math.sin(r * 7), 0))
            l = Mi @ q; l.y -= rear; out.append(l)
        me.vertices.foreach_set("co", [c for v in out for c in v]); me.update()
