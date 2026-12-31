# The power plant from outside: whole, burning, and in the days after.
from base import *
ST = {}
COL = {"Bitumen": ((.055, .052, .05), .9), "Concrete": ((.46, .44, .40), .85), "Gls": ((.03, .04, .05), .12), "Mtl": ((.38, .39, .40), .45), "Paint-Red": ((.62, .045, .03), .5), "PanelWhite": ((.70, .69, .66), .7), "White": ((.72, .72, .70), .6), "Paint": ((.52, .50, .46), .6)}
def site_mats(names):
    out = []
    for n in names:
        if n == "BrokenConcrete": m = pbr("sbroken", "rough_concrete", 5, (.80, .78, .74)); quick(m, (.33, .31, .28)); out.append(m); continue
        k = next((k for k in COL if n.startswith(k)), "Concrete"); rgb, r = COL[k]; m = bpy.data.materials.get("s_" + n)
        if not m:
            m = flat("s_" + n, rgb, r, .7 if k == "Mtl" else 0); N, L = nodes(m); b = N["Principled BSDF"]; ge = N.new("ShaderNodeNewGeometry").outputs["Position"]; s = N.new("ShaderNodeVectorMath"); s.operation = "MULTIPLY"; s.inputs[1].default_value = (1, 1, .12); L.new(ge, s.inputs[0]); st = noise_n(N, L, s.outputs[0], .55, 8, .7); gr = noise_n(N, L, ge, .08, 6, .6); q = mth(N, L, "ADD", mth(N, L, "MULTIPLY", st, .9), mth(N, L, "MULTIPLY", gr, .6)); v = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", q, .62), 2.6, cl=True)       # rain streaks and soot
            L.new(mixc(N, L, mth(N, L, "MULTIPLY", v, .55), rgb, tuple(c * .38 for c in rgb)), b.inputs["Base Color"])
            if n.startswith("Paint-02") or n == "Gls-Gray": pass
        out.append(m)
    return out
def fog(m, dist=2600, k=.9):
    """Air between us and far things: they fade into the colour of the sky ('fogc')."""
    N, L = nodes(m); out = N["Material Output"].inputs["Surface"]; full = out.links[0].from_socket; cd = N.new("ShaderNodeCameraData"); f = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", 1.0, mth(N, L, "EXPONENT", mth(N, L, "DIVIDE", cd.outputs["View Distance"], -dist))), k); em = N.new("ShaderNodeEmission"); rg = N.new("ShaderNodeRGB"); L.new(rg.outputs[0], em.inputs[0]); mx = N.new("ShaderNodeMixShader"); L.new(f, mx.inputs[0]); L.new(full, mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out); ST.setdefault("fog", []).append(rg); m.cycles.emission_sampling = "NONE"; return m
def fog_col(c): [setattr(r.outputs[0], "default_value", (*c, 1)) for r in ST["fog"]]
def site_mesh(name, cl):
    z = np.load(os.path.join(ROOT, "sculpt", name + ".npz")); v = z["v"].astype(np.float32) / 50; f = z["f"]; me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3)); [me.materials.append(m) for m in site_mats([str(n) for n in z["names"]])]; me.polygons.foreach_set("material_index", z["m"].astype(np.int32)); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def smoke_mat(name, rgb=(.05, .045, .042), hot=0.0):
    """A puff card: soft-edged noise that rolls ('t'), as dense as 'amt'; lit from below when hot."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; oi = N.new("ShaderNodeObjectInfo"); cp = N.new("ShaderNodeAttribute"); cp.attribute_name = "seed"; cp.attribute_type = "INSTANCER"; nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 1.7; nz.inputs["Detail"].default_value = 8; nz.inputs["Roughness"].default_value = .62; nz.inputs["Distortion"].default_value = .5; L.new(tc, nz.inputs["Vector"]); L.new(mth(N, L, "ADD", valnode(m, "t"), mth(N, L, "MULTIPLY", oi.outputs["Random"], 40)), nz.inputs["W"])
    ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc, ln.inputs[0]); r = ln.outputs["Value"]; e = mth(N, L, "SUBTRACT", 1.0, r, cl=True); a = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", mth(N, L, "ADD", mth(N, L, "MULTIPLY", e, 1.35), mth(N, L, "MULTIPLY", nz.outputs["Fac"], 1.3)), .98), 2.0, cl=True); L.new(mth(N, L, "MULTIPLY", a, valnode(m, "amt", .7)), b.inputs["Alpha"]); L.new(mixc(N, L, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nz.outputs["Fac"], .35), 2.6, cl=True), tuple(c * .4 for c in rgb), tuple(min(1, c * 1.9) for c in rgb)), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 1; bp.inputs["Distance"].default_value = .35; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    b.inputs["Emission Color"].default_value = (1, .24, .04, 1); L.new(mth(N, L, "MULTIPLY", mth(N, L, "POWER", nz.outputs["Fac"], 3), valnode(m, "hot", hot)), b.inputs["Emission Strength"]); return m
PEND = {}
def drop(p): PEND.pop(id(p), None); [setattr(o, "hide_render", True) for o in p.o]
def flush(): [s.draw(*a, **k) for s, a, k in PEND.values()]; PEND.clear()
class Plume:
    """Round soft cards that rise, grow and drift; always turned to the camera; a pure function of time."""
    def __init__(s, name, n, mat, cl, seed=1): me = mesh_obj(name + "_c", [(math.cos(a) * 1.0, math.sin(a) * 1.0, 0) for a in np.linspace(0, 6.283, 24, endpoint=False)], [tuple(range(24))], mat, cl).data; s.o = []; s.g = [random.Random(seed * 1000 + i) for i in range(n)]; s.k = [(g.random(), g.random() * 6.28, g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1), g.uniform(.75, 1.3)) for g in s.g]; s.n = n; bpy.data.objects.remove(bpy.data.objects[name + "_c"]); s.o = [bpy.data.objects.new("%s%d" % (name, i), me) for i in range(n)]; [cl.objects.link(o) for o in s.o]
    def at(s, *a, **k): PEND[id(s)] = (s, a, k)          # drawn when the shot has set its camera (flush)
    def draw(s, t, src, vel, life, r0, r1, spread=.18, wind=(0, 0, 0), t0=-1e9, stop=1e9, warm=1.0):
        M = bpy.context.scene.camera.rotation_euler.to_matrix()
        for o, (ph, a, dx, dy, dz, sz) in zip(s.o, s.k):
            q = t / life + ph; bi = math.floor(q); age = q - bi; born = (bi - ph) * life; ok = t0 <= born <= stop; o.hide_render = not ok
            if not ok: continue
            u = age * life; k = age ** .8; H_ = V(vel) * u * (1 - .35 * age) + V(wind) * u * age; w = H_.length * spread; p = V(src) + H_ + V((dx, dy, dz * .5)) * w; f = min(1, age * 10) * min(1, (1 - age) * 3.0); r = (r0 + (r1 - r0) * k) * sz * (.35 + .65 * f ** .5); o.location = p; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (M @ Matrix.Rotation(a + .25 * u / life * 3 * (1 if dx > 0 else -1), 3, "Z")).to_quaternion(); o.scale = (r, r, r)
def build_site():
    b, ok, x = coll("SITE"), coll("SITE0"), coll("SITE1"); ST["base"] = site_mesh("site_base", b); ST["u4"] = site_mesh("site_u4", ok); ST["u4x"] = site_mesh("site_u4x", x); [setattr(m, "s", 0) if 0 else None for m in ()]
    gm = pbr("sground", "gravelly_sand", 26, (.40, .41, .36)); quick(gm, (.12, .115, .10)); N, L = nodes(gm); q = N["Principled BSDF"]; src = q.inputs["Base Color"].links[0].from_socket; ge = N.new("ShaderNodeNewGeometry").outputs["Position"]; gg = noise_n(N, L, ge, .012, 8, .6); L.new(mixc(N, L, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", gg, .44), 7, cl=True), src, (.062, .066, .034)), q.inputs["Base Color"]); q.inputs["Specular IOR Level"].default_value = 0; ST["gr"] = box("ground", (0, 0, -.6), (9000, 9000, 1), gm, b)
    road = pbr("sroad", "asphalt_02", 9, (.5, .5, .5)); quick(road, (.06, .06, .06)); [box("road", p, s, road, b) for p, s in (((0, -118, -.06), (900, 14, .1)), ((0, 122, -.06), (900, 12, .1)), ((-440, 0, -.06), (12, 700, .1)), ((-120, 220, -.06), (10, 200, .1)), ((100, -190, -.06), (12, 150, .1)))]
    yard = pbr("syard", "concrete_floor_worn_001", 14, (.6, .58, .54)); quick(yard, (.22, .21, .19)); [box("yard", p, s, yard, b) for p, s in (((-285, 92, -.07), (150, 50, .1)), ((0, -105, -.075), (820, 14, .08)), ((100, 60, -.07), (420, 90, .1)))]
    trees(b); lamps(b)
    for m in [gm, road, yard, bpy.data.materials["pinem"]] + [q for q in bpy.data.materials if q.name.startswith("s_")]: fog(m)
    g = random.Random(3); con = pbr("srub", "rough_concrete", 3, (.78, .76, .72)); quick(con, (.33, .31, .28)); blk = flat("sblk", (.02, .02, .022), .6)
    from ruin import rock, strew
    r1, r2, r3 = rock("srk1", con, x, 1), rock("srk2", con, x, 5), rock("srk3", blk, x, 9); r2.data.transform(Matrix.Diagonal((1.8, .9, .28, 1)))
    slope = lambda g, s: (lambda a, r: (-291 + a * 17, 58 + r * 30, max(.2, 19 * (1 - r) ** 1.6 + g.random() * 1.2)))(g.gauss(0, .55), g.random() ** 1.2)
    strew("slA", r1, 1800, slope, .25, 2.6, 1, x); strew("slB", r2, 700, slope, .5, 3.4, 2, x); strew("slC", r1, 900, lambda g, s: (g.uniform(-306, -262), g.uniform(-10, 56), 34 + 3 * g.random() + 6 * abs(g.gauss(0, .5))), .3, 2.2, 3, x); strew("slD", r3, 900, lambda g, s: (-285 + g.gauss(0, 42), 80 + abs(g.gauss(0, 26)), .15) if g.random() < .6 else (-285 + g.gauss(0, 40), g.uniform(-92, -56), 33.0), .15, .5, 4, x); strew("slE", r2, 260, lambda g, s: (g.uniform(-304, -262), g.uniform(-46, 56), 35 + g.random() * 14), .4, 2.4, 6, x)
    from cut import merged, tube, half_disc
    st = pbr("ssteel", "rusty_metal_02", 3, (.7, .62, .56)); quick(st, (.12, .08, .06)); P = []
    for i in range(110):
        a = g.random() * 6.28; p = V((-285 + 22 * math.cos(a) * g.uniform(.7, 1.1), 14 + 34 * math.sin(a) * g.uniform(.6, 1), g.uniform(33, 56))); d = V((math.cos(a) * -.6 + g.gauss(0, .5), math.sin(a) * -.6 + g.gauss(0, .5), g.gauss(-.1, .5))); l = g.uniform(3, 11); P.append(tube([p, p + d * l * .5, p + d * l + V((0, 0, -l * g.uniform(0, .35)))], g.uniform(.08, .26), 6))
    merged("bent", P, st, x); cu = flat("scut", (.35, .33, .30), .8); e = half_disc("Elid", 8.5, 3.0, st, cu, x); e2 = half_disc("Elid2", 8.5, 3.0, st, cu, x); e2.rotation_euler = (0, 0, math.pi); Q = Matrix.Translation((-284, 6, 39)) @ Matrix.Rotation(math.radians(72), 4, "Y"); e.matrix_world = Q; e2.matrix_world = Q @ Matrix.Rotation(math.pi, 4, "Z")
    ST["glowm"], fac = glow_mat("sglow", (1, .20, .03), 14); L_ = ST["glowm"].node_tree; fac_v = valnode(ST["glowm"], "amt", .8); n_ = noise_n(L_.nodes, L_.links, L_.nodes.new("ShaderNodeNewGeometry").outputs["Position"], .35, 6); L_.links.new(mth(L_.nodes, L_.links, "MULTIPLY", mth(L_.nodes, L_.links, "MULTIPLY", mth(L_.nodes, L_.links, "SUBTRACT", n_, .38), 5, cl=True), fac_v), fac); cyl("hotcore", (-285, 6, 30), (-285, 6, 33.5), 9.5, ST["glowm"], x, 40)
    ST["fire"] = [point_light("sf%d" % i, p, 0, (1, .30, .07), x, 4) for i, p in enumerate(((-285, 6, 44), (-290, 34, 40), (-282, -60, 37)))]
    ST["smk"], ST["smh"] = smoke_mat("smk"), smoke_mat("smh", (.10, .05, .03), 1.0); ST["pl"] = Plume("pl", 90, ST["smk"], x, 1); ST["ph"] = Plume("ph", 46, ST["smh"], x, 2)
    ST["sun"] = bpy.data.objects.new("ssun", bpy.data.lights.new("ssun", "SUN")); b.objects.link(ST["sun"]); ST["sun"].data.angle = .02
def trees(cl):
    """Distant pine woods: many small rough cones and crowns, only ever seen from far away."""
    from ruin import strew
    bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=6, radius1=.018, radius2=.008, depth=.8, matrix=Matrix.Translation((0, 0, .4))); rn = random.Random(5)
    for k in range(26):                      # a pine: bare trunk below, clumps of needles above
        h = .42 + .56 * (k / 25) ** .9; r = .17 * (1 - ((h - .42) / .6) ** 1.6) * rn.uniform(.6, 1.1); a = k * 2.4; bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.055 + .05 * rn.random() * (1.1 - h), matrix=Matrix.Translation((r * math.cos(a), r * math.sin(a), h)) @ Matrix.Diagonal((1.25, 1.25, .55, 1)))
    for v in bm.verts: q = v.co * 22; v.co.x += .03 * noise.noise(q); v.co.y += .03 * noise.noise(q + V((9, 1, 2))); v.co.z += .03 * noise.noise(q + V((1, 9, 2)))
    me = bpy.data.meshes.new("pine"); bm.to_mesh(me); bm.free(); me.materials.append(flat("pinem", (.020, .034, .016), .9)); o = bpy.data.objects.new("pine", me); cl.objects.link(o); g = random.Random(11); I = Inst("pines", o, 16000, cl); P, R, S = [], [], []
    while len(P) < 16000:
        x, y = g.uniform(-1800, 1800), g.uniform(-1500, 1700); d = max(abs(x) - 520, abs(y) - 230)
        if d < 0 or noise.noise(V((x * .004, y * .004, 0))) < -.05 - min(.3, d * .0006): continue
        P.append((x, y, -.5)); R.append((0, 0, g.random() * 6.28)); s = g.uniform(13, 22); S.append((s, s, s))
    I.set(P, R, S)
def lamps(cl):
    ST["lampm"] = emit("slamp", (1, .72, .38), 0.0); ST["lamps"] = I = Inst("lamps", sphere("lmp", (0, 0, 0), .5, ST["lampm"], cl, 8, 6) if "sphere" in globals() else None, 120, cl); P = [(x, -112, 9.5) for x in np.arange(-420, 421, 30)] + [(x, 116, 9.5) for x in np.arange(-430, 431, 32)] + [(-433, y, 9.5) for y in np.arange(-300, 301, 32)]; P = P[:120]; n = len(P); ST["yl"] = [point_light("yl%d" % i, p, 0, (1, .70, .38), cl, 1) for i, p in enumerate([(x, -114, 15) for x in range(-400, -60, 60)] + [(-345, y, 14) for y in (-60, 0, 60)] + [(-300, 112, 14), (-240, 112, 14)])]; I.set(P + [(0, 0, -50)] * (120 - n), [(0, 0, 0)] * 120, [(1, 1, 1)] * 120)
def site_night(k=1.0, moon=.22):
    sky("kloofendal_overcast_puresky", 200, .030, (.42, .62, 1)); fog_col((.010, .016, .028)); s = ST["sun"]; [setattr(l.data, "energy", 9000 * k) for l in ST["yl"]]; s.data.energy = moon; s.data.color = (.60, .74, 1); s.rotation_euler = (math.radians(52), 0, math.radians(35)); s.data.angle = .01
    for n in ST["lampm"].node_tree.nodes:
        if n.type == "EMISSION": n.inputs["Strength"].default_value = 25 * k
def site_day():
    sky("kloofendal_overcast_puresky", 60, .75, (.92, .96, 1)); fog_col((.36, .39, .42)); s = ST["sun"]; [setattr(l.data, "energy", 0) for l in ST["yl"]]; s.data.energy = 1.6; s.data.color = (1, .93, .84); s.rotation_euler = (math.radians(55), 0, math.radians(-150)); s.data.angle = .08
    for n in ST["lampm"].node_tree.nodes:
        if n.type == "EMISSION": n.inputs["Strength"].default_value = 0
