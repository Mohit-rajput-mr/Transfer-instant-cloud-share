# The other places: flooded corridor, miners' tunnel, a dark table for close things, the inside of the lava.
from base import *
from cut import merged, tube, bend
from ruin import rock, strew
FL, TN, TB, SP_ = {}, {}, {}, {}
def build_flood(c):
    """Bottom corridor under the reactor, knee-deep water; looking along +y; 2.6 m wide, 2.5 m high."""
    wall = pbr("fw", "worn_plaster_wall", 2.6, (.60, .64, .60)); cei = pbr("fc", "concrete_wall_008", 3, (.42, .43, .40)); rust = pbr("fr", "rusty_metal_02", .8, (.8, .7, .62)); pnt = pbr("fp", "metal_plate_02", .9, (.26, .36, .31)); [quick(m, q) for m, q in ((wall, (.18, .19, .16)), (cei, (.14, .14, .13)), (rust, (.13, .08, .05)), (pnt, (.17, .18, .15)))]
    box("fwl", (-1.45, 14, 1.25), (.3, 44, 2.7), wall, c); box("fwr", (1.45, 14, 1.25), (.3, 44, 2.7), wall, c); box("fce", (0, 14, 2.62), (3.2, 44, .25), cei, c); box("ffl", (0, 14, -.1), (3.2, 44, .2), cei, c); box("fend", (0, 36.1, 1.25), (3.2, .2, 2.7), wall, c); box("fbk", (0, -8.1, 1.25), (3.2, .2, 2.7), wall, c)
    P = [(-1.08, 1.95, .16, pnt), (-1.14, 1.52, .09, rust), (1.12, 2.15, .11, rust), (1.16, 1.86, .06, pnt), (-1.18, 1.28, .045, rust)]; FL["pipe"] = P[0]
    for x, z, r, m in P:
        cyl("fpipe", (x, -8, z), (x, 36, z), r, m, c, 32)
        for y in np.arange(-7, 36, 2.6): cyl("fcl", (x, y - .035, z), (x, y + .035, z), r * 1.12, rust, c, 32); box("fbr", (x * 1.13, y, z - r * .4), (.34, .05, .05), rust, c)
        for y in (3.4, 12.6, 22): [cyl("ffl_", (x, y + d - .02, z), (x, y + d + .02, z), r * 1.5, pnt, c, 32) for d in (-.025, .025)]; [cyl("fbl", (x + r * 1.28 * math.cos(q), y - .08, z + r * 1.28 * math.sin(q)), (x + r * 1.28 * math.cos(q), y + .08, z + r * 1.28 * math.sin(q)), .011, rust, c, 6) for q in np.arange(0, 6.28, .628)]
    for y in np.arange(-5, 36, 4.2): box("frib", (0, y, 2.42), (2.9, .3, .2), cei, c); [box("frib2", (sx * 1.24, y, 1.25), (.14, .3, 2.5), wall, c, .01) for sx in (-1, 1)]
    wm = bpy.data.materials.new("fwater"); wm.use_nodes = True; N, L = nodes(wm); b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (.010, .016, .012, 1); b.inputs["Roughness"].default_value = .035; b.inputs["Specular IOR Level"].default_value = .6; tc = N.new("ShaderNodeNewGeometry").outputs["Position"]; h = 0; t = valnode(wm, "t"); FL["wm"] = wm; hs = []
    for sc, k in ((1.6, 1.0), (5.0, .42), (14, .14)): n = N.new("ShaderNodeTexNoise"); n.noise_dimensions = "4D"; n.inputs["Scale"].default_value = sc; n.inputs["Detail"].default_value = 3; L.new(tc, n.inputs["Vector"]); L.new(mth(N, L, "MULTIPLY", t, .35 + sc * .10), n.inputs["W"]); hs.append(mth(N, L, "MULTIPLY", n.outputs["Fac"], k))
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .55; bp.inputs["Distance"].default_value = .06; L.new(mth(N, L, "ADD", mth(N, L, "ADD", hs[0], hs[1]), hs[2]), bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"]); FL["water"] = box("fwtr", (0, 14, .28), (2.95, 44, .5), wm, c)
    v = fit(glb_mesh(A("glb", "valve.glb"), "fvalve", c), .62, 0, False); FL["wheel"] = v; cyl("fvs", (-1.0, 6.4, 1.30), (-1.0, 6.4, 1.95), .075, rust, c, 32); cyl("fvb", (-1.0, 6.4, 1.28), (-.70, 6.4, 1.28), .075, rust, c, 32); [cyl("fvf", (-1.0, 6.4, z), (-1.0, 6.4, z + .03), .125, rust, c, 32) for z in (1.44, 1.48, 1.74)]; sphere("fve", (-1.0, 6.4, 1.29), .078, rust, c, 24, 16); v.rotation_mode = "XYZ"; v.location = (-.70, 6.4, 1.28)
    FL["exit"] = area_light("fexit", (0, 35.5, 1.5), (0, 0, 1.1), 2.2, 0, (.86, .93, 1), c); FL["fill"] = area_light("ffill", (0, 9, 2.45), (0, 9, 0), 2.4, 5, (.55, .72, 1), c); FL["torch"] = [spot("ftor%d" % i, (0, 8, 1.4), (0, 0, .8), 0, 36, c, .5, .02) for i in range(3)]; FL["back"] = area_light("fback", (.6, 13, 2.2), (0, 6, .8), 1.4, 40, (1, .78, .5), c)
def spot(*a, **k):
    from room import spot as s; return s(*a, **k)
def build_tunnel(c):
    """The miners' tunnel, 1.8 m high and wide, timbered; along +y."""
    ear = pbr("tn_e", "excavated_soil_wall", 2.4, (.80, .70, .58)); mud = pbr("tn_m", "brown_mud_03", 2.0, (.62, .55, .48)); wood = pbr("tn_w", "worn_plaster_wall", .8, (.42, .29, .17)); st = pbr("tn_s", "rusty_metal_02", .6, (.75, .68, .62)); [quick(m, q) for m, q in ((ear, (.22, .17, .12)), (mud, (.14, .11, .08)), (wood, (.20, .13, .08)), (st, (.12, .09, .07)))]
    n, ny = 40, 170; vs, uv = [], []; 
    for j in range(ny + 1):
        y = -4 + 26 * j / ny
        for i in range(n): a = math.pi * 1.0 * i / (n - 1); x, z = -1.12 * math.cos(a) * (1.0 if math.sin(a) < .5 else 1), 2.05 * min(1, math.sin(a) ** .45); k = 1 + .09 * noise.noise(V((x * 2, y * 1.6, z * 2))) + .035 * noise.noise(V((x * 6, y * 5, z * 6))); vs.append((x * k, y, z * k))
    f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(ny) for i in range(n - 1)]; mesh_obj("tshell", vs, f, ear, c); box("tfloor", (0, 9, -.05), (2.6, 26, .1), mud, c); vs = [(x * 1.25, 21.6 + .3 * noise.noise(V((x * 3, z * 3, 5))) + .1 * noise.noise(V((x * 9, z * 9, 5))), z * 2.1) for z in np.linspace(0, 1, 30) for x in np.linspace(-1, 1, 30)]; mesh_obj("tface", vs, [(j * 30 + i, j * 30 + i + 1, j * 30 + 31 + i, j * 30 + 30 + i) for j in range(29) for i in range(29)], ear, c)
    for y in np.arange(-3, 20.5, 1.5): [box("tp", (sx * .98, y, .92), (.17, .17, 1.84), wood, c, .015) for sx in (-1, 1)]; box("tc", (0, y, 1.90), (2.2, .19, .17), wood, c, .015)
    for y in np.arange(-3.6, 21, .5): box("tl", (0, y, 1.99), (2.0, .16, .035), wood, c, .004) if int(y * 2) % 2 else None
    for sx in (-1, 1): box("trail", (sx * .31, 9, .075), (.045, 26, .09), st, c)
    for y in np.arange(-3.7, 21, .62): box("tsl", (0, y, .02), (1.0, .15, .06), wood, c, .01)
    I = strew("tst", rock("trk", ear, c, 7), 900, lambda g, s: (g.choice([-1, 1]) * g.uniform(.6, 1.05), g.uniform(-4, 21.5), .02), .012, .075, 3, c); strew("tst2", rock("trk2", ear, c, 9), 260, lambda g, s: (g.uniform(-1, 1), 21.4 - abs(g.gauss(0, .5)), .05 + .3 * g.random() ** 3), .04, .2, 4, c)
    k = glb_mesh(os.path.join(ROOT, "sculpt", "cart.glb"), "tcart", c); bm = bmesh.new(); bm.from_mesh(k.data); zz = min((k.matrix_world @ v.co).z for v in bm.verts); bmesh.ops.delete(bm, geom=[f for f in bm.faces if (k.matrix_world @ f.calc_center_median()).z < zz + .105], context="FACES")      # without the round show base it was scanned on
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); bm.to_mesh(k.data); bm.free(); fit(k, 1.02, 2); TN["cart"] = k; L_ = prop("caged_hanging_light", c); fit(L_, .30, 2, False); L_.hide_render = True; TN["l"] = []
    for i, y in enumerate((2.0, 6.5, 11, 15.5, 19.6)): dup(L_, "tlamp%d" % i, c, (.35, y, 1.68)); TN["l"].append(point_light("tl%d" % i, (.35, y, 1.60), 130, (1, .74, .42), c, .05))
    curve_tube("tcab", [(.38, -4 + i * 1.3, 1.93 - .03 * (i % 2)) for i in range(20)], .012, flat("tcb", (.01, .01, .01), .5), c); TN["pick"] = prop("picke_dirty_01", c)
def build_table(c):
    """A dark table for close-ups: candle, chip of the Foot on a steel tray, watch."""
    top = pbr("tb_t", "metal_plate_02", 1.0, (.34, .35, .36)); quick(top, (.08, .08, .085)); box("tbtop", (0, 0, -.03), (3, 2, .06), top, c); bk = pbr("tb_b", "concrete_wall_008", 2.5, (.30, .29, .27)); quick(bk, (.07, .07, .065)); box("tbback", (0, 1.4, .7), (5, .1, 2.6), bk, c)
    # candle: the real holder, our wax
    h = TB["holder"] = prop("brass_candleholders", c, keep=lambda o: "02" in o.name); fit(h, .24, 2); wax = bpy.data.materials.new("wax"); wax.use_nodes = True; b = wax.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (.86, .78, .62, 1); b.inputs["Roughness"].default_value = .32; b.inputs["Subsurface Weight"].default_value = .85; b.inputs["Subsurface Radius"].default_value = (.012, .006, .003); b.inputs["Subsurface Scale"].default_value = 1; TB["wax"] = wax; r = .017; n, m = 160, 520; vs = []
    for j in range(m + 1):
        z = .405 * j / m
        for i in range(n): a = 6.2832 * i / n; k = 1 + .05 * noise.noise(V((math.cos(a) * 2, math.sin(a) * 2, z * 20))) + .16 * max(0, noise.noise(V((math.cos(a) * 3, math.sin(a) * 3, z * 4 + 3)))) ** 1.0; dip = .006 * (1 + math.sin(a * 2 + 1)) if j == m else 0; vs.append((r * k * math.cos(a), r * k * math.sin(a), z - dip))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m) for i in range(n)]; vs.append((0, 0, .398)); f += [(m * n + i, m * n + (i + 1) % n, len(vs) - 1) for i in range(n)]; o = mesh_obj("candle", vs, f, wax, c, True); TB["cv"] = (o, np.array(vs, np.float32)); cyl("wick", (0, 0, .398), (.001, 0, .414), .0011, flat("wick", (.01, .008, .006), 1), c, 8)
    fm, fac = glow_mat("flame", (1, .55, .16), 16); N, L = nodes(fm); g = N.new("ShaderNodeLayerWeight"); g.inputs[0].default_value = .35; L.new(mth(N, L, "SUBTRACT", 1.0, g.outputs["Facing"], cl=True), fac); q = sphere("flame", (0, 0, 0), 1, fm, c, 32, 24); q.visible_shadow = False
    for v in q.data.vertices: k = (v.co.z + 1) / 2; w_ = 1.25 * (k ** .55) * (1 - k) ** .8 * 1.6 if 0 < k < 1 else 0; h_ = math.hypot(v.co.x, v.co.y) or 1; v.co.x, v.co.y = v.co.x / h_ * w_, v.co.y / h_ * w_
    TB["flame"] = q; TB["fl"] = point_light("fll", (0, 0, .44), 1.4, (1, .56, .22), c, .008)
    TB["candle"] = [h, o, q, bpy.data.objects["wick"]] 
    # chip
    tr = pbr("tb_tr", "metal_plate_02", .3, (.75, .77, .78)); ch = rock("chip", lava_mat("chipm"), c, 13, 6); me = ch.data; [setattr(p, "use_smooth", True) for p in me.polygons]
    for v in me.vertices: q_ = v.co.copy(); v.co += q_.normalized() * (.10 * noise.noise(q_ * 3 + V((4, 4, 4))) + .05 * noise.noise(q_ * 8) + .025 * noise.noise(q_ * 19))
    fit(ch, .085, 0); TB["chip"] = ch; ty = box("tray", (0, 0, .004), (.26, .19, .004), tr, c, .001); rims = [box("rim", p, s, tr, c, .001) for p, s in (((0, .095, .010), (.26, .003, .016)), ((0, -.095, .010), (.26, .003, .016)), ((.13, 0, .010), (.003, .19, .016)), ((-.13, 0, .010), (.003, .19, .016)))]; TB["chips"] = [ch, ty] + rims + [dup(ch, "chs%d" % i, c, p, (i, i * 2, i * 3), s) for i, (p, s) in enumerate((((.085, .03, .008), .20), ((-.08, -.045, .008), .16), ((.06, -.06, .008), .11), ((-.095, .04, .008), .13)))]
    # watch
    P = {}; W = []
    for n_ in ("frame", "button", "ring", "hand_hours", "hand_minutes", "hand_secondes"): P[n_] = prop("pocket_watch", c, keep=lambda o, n_=n_: o.name.startswith("pocket_watch_" + n_)); P[n_].data.transform(Matrix.Translation((0, 0, .03))); W.append(P[n_])
    TB["watch"], TB["wparts"] = P, W; TB["key"] = area_light("tbk", (-.5, -.4, .8), (0, 0, .1), .35, 9, (1, .90, .78), c); TB["rim"] = area_light("tbr", (.6, .7, .6), (0, 0, .1), .4, 14, (.62, .78, 1), c)
def table_show(what):
    [setattr(o, "hide_render", k != what) for k in ("candle", "chips", "wparts") for o in TB[k]]; TB["holder"].hide_render = True;   # the scanned holder has small burning candles of its own: never in the picture
    TB["fl"].hide_render = what != "candle"; TB["flame"].hide_render = what != "candle"
def table_candle(t):
    """The flame breathes; drops of wax run down the side."""
    fl = TB["flame"]; k = 1 + .06 * math.sin(t * 9) + .04 * math.sin(t * 23); fl.location = (.0015 * math.sin(t * 5), 0, .424); fl.scale = (.0052, .0052, .0165 * k); TB["fl"].data.energy = .15 * k
    o, v = TB["cv"]; v = v.copy(); an = np.arctan2(v[:, 1], v[:, 0]); add = np.zeros(len(v))
    for i, a in enumerate((-2.25, -1.62, -1.2, -.65, .4, 2.6)):
        q = clamp(t * (.105, .15, .085, .12, .09, .1)[i] + (.12, .02, .42, .0, .5, .3)[i]); zf = .398 - .15 * q; da = (an - a + np.pi) % (2 * np.pi) - np.pi + .10 * np.sin(v[:, 2] * 60 + i); tr_ = .0019 * np.exp(-(da / .13) ** 2) * (1 / (1 + np.exp(-(v[:, 2] - zf) / .0012))); bd = .0036 * np.exp(-(da / .17) ** 2 - ((v[:, 2] - zf) / .0052) ** 2); add = np.maximum(add, np.maximum(tr_, bd))
    r_ = np.hypot(v[:, 0], v[:, 1]); k_ = np.where(r_ > .01, 1 + add / np.maximum(r_, .01), 1); v[:, 0] *= k_; v[:, 1] *= k_; o.data.vertices.foreach_set("co", v.ravel()); o.data.update()
def hotgrain(fm):
    """A grain that has just split: the same rock, lit from inside, brighter in its cracks and at its rim."""
    m = fm.copy(); N, L = nodes(m); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; z = noise_n(N, L, tc, 2.6, 6, .6); lw = N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .45; k = mth(N, L, "ADD", mth(N, L, "MULTIPLY", mth(N, L, "POWER", z, 3.2), 9.0), mth(N, L, "MULTIPLY", lw.outputs["Facing"], .55)); L.new(mth(N, L, "MULTIPLY", k, valnode(m, "hot")), b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = (1, .27, .04, 1); return m
def build_inside(c):
    """Inside the lava: grains of fuel in dark glass; a neutron flies out of one, splits another, light runs from grain to grain."""
    g = random.Random(21); gm = lava_mat("inlava"); fm = bpy.data.materials.new("grain"); fm.use_nodes = True; N, L = nodes(fm); b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (.055, .050, .042, 1); b.inputs["Roughness"].default_value = .38; b.inputs["Metallic"].default_value = .35; at = N.new("ShaderNodeAttribute"); at.attribute_name = "scl"; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .6; bp.inputs["Distance"].default_value = .12; L.new(noise_n(N, L, tc, 3.2, 8, .65), bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    SP_["grains"] = []; src = rock("grainsrc", fm, c, 3, 4); src.hide_render = True; [setattr(p, "use_smooth", True) for p in src.data.polygons]
    while len(SP_["grains"]) < 64:
        p = V((g.uniform(-5.2, 5.2), g.uniform(-1.2, 6.5), g.uniform(-2.9, 2.9))); r = g.uniform(.20, .52)
        if all((p - q).length > r + s + .45 for q, s, _ in SP_["grains"]): o = dup(src, "grain%d" % len(SP_["grains"]), c, p, (g.random() * 6, g.random() * 6, g.random() * 6), r); SP_["grains"].append((p, r, o))
    hm, fac = glow_mat("grainhot", (1, .46, .12), 9); fac.default_value = 1; SP_["hot"] = []
    for i in range(10): q_ = bpy.data.objects.new("gh%d" % i, src.data.copy()); q_.data.materials.clear(); q_.data.materials.append(hotgrain(fm)); c.objects.link(q_); q_.visible_shadow = False; SP_["hot"].append(q_)
    nm = emit("neut", (.45, .80, 1), 40); SP_["n"] = [sphere("nt%d" % i, (0, 0, 0), .042, nm, c, 16, 12) for i in range(26)]; tm, tf = glow_mat("ntrail", (.25, .62, 1), 7); tf.default_value = .55; SP_["tr"] = [cyl("ntr%d" % i, (0, 0, 0), (0, 0, 1), 1, tm, c, 10) for i in range(26)]; SP_["pl"] = [point_light("gpl%d" % i, (0, 0, 0), 0, (1, .5, .2), c, .2) for i in range(10)]
    wm = glass("inwater", (.70, .90, 1), .02, 1.33); SP_["drops"] = [sphere("wd%d" % i, (g.uniform(-5, 5), g.uniform(-1.5, 3), g.uniform(-2.8, 2.8)), g.uniform(.10, .30), wm, c, 32, 20) for i in range(34)]
    bg = bpy.data.materials.new("inbg"); bg.use_nodes = True; N, L = nodes(bg); N.remove(N["Principled BSDF"]); em = N.new("ShaderNodeEmission"); tc = N.new("ShaderNodeTexCoord").outputs["Object"]; L.new(ramp(N, L, noise_n(N, L, tc, .28, 7, .62), [(.3, (.003, .003, .004)), (.55, (.020, .012, .009)), (.75, (.085, .040, .020))]), em.inputs[0]); em.inputs[1].default_value = 1; L.new(em.outputs[0], N["Material Output"].inputs["Surface"]); box("inbgp", (0, 13, 0), (60, .1, 34), bg, c)
    area_light("ink", (-5, -5, 6), (0, 2, 0), 5, 260, (1, .74, .52), c); area_light("inr", (6, 5, 4), (0, 2, 0), 4, 420, (.45, .68, 1), c); area_light("inb", (0, -7, -5), (0, 2, 0), 5, 60, (.6, .7, 1), c)
    # events: (time, from grain, to grain or None).  The chain is worked out once; 'dry' lets more neutrons find a grain.
    G = SP_["grains"]
    def chain(seed, hit, n0=2, gen=7):
        g = random.Random(seed); ev = []; q = [(k * 1.1, g.randrange(len(G))) for k in range(n0 * 4)]
        while q:
            t, i = q.pop(0)
            if t > 12 or len(ev) > 150: continue
            for _ in range(2):
                near = sorted(range(len(G)), key=lambda j: (G[j][0] - G[i][0]).length)[1:9]
                if g.random() < hit: j = g.choice(near); d = (G[j][0] - G[i][0]).length; ev.append((t, i, j, G[j][0].copy(), d / 3.2)); q.append((t + d / 3.2 + .1, j))
                else: a = V((g.gauss(0, 1), g.gauss(0, .5), g.gauss(0, 1))).normalized(); ev.append((t, i, None, G[i][0] + a * 3.4, 3.4 / 3.2))
        return sorted(ev, key=lambda e: e[0])
    SP_["wet"], SP_["dry"] = chain(3, .10), chain(5, .50); near = lambda i, k: sorted(range(len(G)), key=lambda j: (G[j][0] - G[i][0]).length)[k]; a0 = min(range(len(G)), key=lambda j: (G[j][0] - V((-2.6, 0, .3))).length); hop = []      # the lesson: one spark, one split, two sparks, and so on
    t0, front, seen = 1.2, [min(range(len(G)), key=lambda j: (G[j][0] - V((-.4, 0, 0))).length)], {a0}; hop.append((.1, a0, front[0], G[front[0]][0].copy(), 1.1)); seen.add(front[0])
    for gen in range(5):
        nx = []
        for i in front:
            for j in [j for j in sorted(range(len(G)), key=lambda j: (G[j][0] - G[i][0]).length) if j not in seen and G[j][0].y < 4][:2]: seen.add(j); nx.append(j); hop.append((t0 + .35, i, j, G[j][0].copy(), 1.0))
        front = nx; t0 += 1.40
    SP_["demo"] = hop
def inside_at(t, mode):
    ev = SP_[mode]; [setattr(o, 'scale', (1, 1, 1)) for o in SP_['drops']]; act_ = [e for e in ev if e[0] <= t < e[0] + e[4]][:26]
    for k, (n, tr) in enumerate(zip(SP_["n"], SP_["tr"])):
        n.hide_render = tr.hide_render = k >= len(act_)
        if k < len(act_): t0, i, j, q, d = act_[k]; p0 = SP_["grains"][i][0]; u = (t - t0) / d; p = p0.lerp(q, u); n.location = p; b = p0.lerp(q, max(0, u - .28)); l = max(.01, (p - b).length); tr.location = b; tr.rotation_mode = "QUATERNION"; tr.rotation_quaternion = (q - p0).to_track_quat("Z", "Y"); tr.scale = (.017, .017, l); n.scale = (1, 1, 1) if j is not None else (1 - .7 * u,) * 3
    hot = [(e[0], e[1]) for e in ev if e[0] <= t < e[0] + .9]; seen = {}; [seen.__setitem__(i, t0) for t0, i in hot]; hot = list(seen.items())[-10:]
    for k, (h, l) in enumerate(zip(SP_["hot"], SP_["pl"])):
        h.hide_render = k >= len(hot); l.data.energy = 0
        if k < len(hot): i, t0 = hot[k]; a = (t - t0) / .9; p, r, go = SP_["grains"][i]; h.rotation_euler = go.rotation_euler; e = math.sin(math.pi * min(1, a * 1.0) ** .4); h.location = p; h.scale = (r * 1.03,) * 3; setv(h.data.materials[0], "hot", e); l.location = p + V((0, -r * 1.6, 0)); l.data.energy = 12 * e
