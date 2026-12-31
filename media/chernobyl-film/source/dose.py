# What the reactor does, and what a roentgen is: turbine, splitting atom, steam in the cutaway, X-ray films, a cube of air, the inside of
# a body (BodyParts3D, CC BY 4.0), real DNA atoms (PDB 1BNA, CC0), bone marrow, a speedometer.  Baked data: bake_body.py, bake_dose.py.
from extra import *
D_ = {}
def raw(name, v, f, mat, cl, smooth=True):
    v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, f.shape[1], dtype=np.int32)); me.polygons.foreach_set("use_smooth", np.full(len(f), smooth)); me.update(calc_edges=True); me.materials.append(mat); o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def load(k, key=None): z = np.load(os.path.join(ROOT, "sculpt", k + ".npz")); return z if key is None else z[key]
def ballmat(name, rgb, rough=.32, em=0.0, coat=.4): m = flat(name, rgb, rough); b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Coat Weight"].default_value = coat; b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = em; return m
def edge_glow(name, rgb, k=1.0, p=2.4, base=.02):
    """A body of light: clear in the middle, bright where the surface turns away (like a glass figure)."""
    m, fac = glow_mat(name, rgb, 1.6 * k); N, L = nodes(m); lw = N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; v = valnode(m, "amt", 1.0); L.new(mth(N, L, "MULTIPLY", mth(N, L, "ADD", mth(N, L, "POWER", lw.outputs["Facing"], p), base), v, cl=True), fac); return m
def soft_glow(name, rgb, k=1.0, p=2.2):
    """A ball of light: bright in the middle, gone at the edge."""
    m, fac = glow_mat(name, rgb, k); N, L = nodes(m); lw = N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; v = valnode(m, "amt", 1.0); L.new(mth(N, L, "MULTIPLY", mth(N, L, "POWER", mth(N, L, "SUBTRACT", 1.0, lw.outputs["Facing"], cl=True), p), v, cl=True), fac); return m
def backdrop(name, cl, y, c0, c1, scale=.10):
    """A soft, uneven, out-of-focus depth behind a microscopic scene."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); N.remove(N["Principled BSDF"]); em = N.new("ShaderNodeEmission"); L.new(ramp(N, L, noise_n(N, L, N.new("ShaderNodeTexCoord").outputs["Object"], scale, 3, .5), [(.32, c0), (.70, c1)]), em.inputs[0]); L.new(em.outputs[0], N["Material Output"].inputs["Surface"]); o = box(name + "p", (0, y, 0), (120, .1, 80), m, cl); o.visible_shadow = False; o.visible_diffuse = False
def streaks(name, n, rgb, st, cl, r=.004): m = emit(name + "m", rgb, st); s = cyl(name + "s", (0, 0, 0), (1, 0, 0), r, m, cl, 6); bpy.context.view_layer.update(); s.data.transform(s.matrix_world); s.matrix_world = Matrix(); s.visible_shadow = False; I = Inst(name, s, n, cl); I.o.visible_shadow = False; return I
def hide_(on, *o): [setattr(q, "hide_render", not on) for q in o]
Z3 = lambda n: np.zeros((n, 3))
# ---------------------------------------------------------------- the body of light
def build_xr(c):
    sk = D_["xskin"] = npz("body_skin", "xskin", edge_glow("xskm", (.30, .62, 1), .9, 2.6, .012), c); sk.visible_shadow = False
    bm = flat("xbone", (.80, .76, .66), .5); mm = flat("xmarrow", (.80, .76, .66), .5); N, L = nodes(mm); b = N["Principled BSDF"]; v = valnode(mm, "amt", 0); b.inputs["Emission Color"].default_value = (1, .035, .02, 1); nz = noise_n(N, L, N.new("ShaderNodeTexCoord").outputs["Object"], 34, 5, .6); L.new(mth(N, L, "MULTIPLY", v, mth(N, L, "ADD", .06, mth(N, L, "MULTIPLY", nz, .42))), b.inputs["Emission Strength"]); L.new(mixc(N, L, mth(N, L, "MULTIPLY", v, .9, cl=True), (.80, .76, .66), (.52, .018, .012)), b.inputs["Base Color"])
    npz("body_bone", "xbones", bm, c); npz("body_marrow", "xmarr", mm, c); npz("body_heart", "xheart", edge_glow("xhm", (1, .16, .12), .8, 1.6, .10), c).visible_shadow = False; npz("body_lung", "xlung", edge_glow("xlm", (.55, .80, 1), .5, 1.6, .05), c).visible_shadow = False
    D_["rays"] = streaks("xrays", 260, (1, .78, .42), 9, c, .0016); D_["hits"] = Inst("xhits", sphere("xhs", (0, 0, 0), .0075, emit("xhm2", (1, .62, .22), 26), c, 12, 8), 150, c); D_["hits"].o.visible_shadow = False
    area_light("xk", (-1.6, -2.4, 2.3), (0, 0, 1.2), 1.2, 60, (1, .90, .78), c); area_light("xr", (1.8, 1.8, 1.9), (0, 0, 1.1), 1.0, 90, (.40, .62, 1), c); D_["foot_l"] = area_light("xf", (-2.4, -.3, .7), (0, 0, 1.1), 1.0, 0, (1, .50, .16), c)
    fl = flat("xfl", (.012, .014, .018), .28); box("xfloor", (0, 0, -.05), (30, 30, .1), fl, c)
    r = np.random.default_rng(12); D_["rr"] = r.random((260, 5)); D_["hr"] = r.random((150, 4)); bones = np.concatenate([load("body_marrow", "v"), load("body_bone", "v")]) / 1000; D_["hp"] = bones[r.integers(0, len(bones), 150)] + r.normal(0, .004, (150, 3))
def rays_at(t, k, sp=2.6, L_=.9):
    """Rays from the Foot's side go straight through; now and then one gives up its energy inside (a spark)."""
    q = D_["rr"]; n = len(q); on = q[:, 4] < k; u = (t * sp * (.8 + .4 * q[:, 1]) / 5 + q[:, 0]) % 1; p = np.stack([-3 + 6 * u, -.42 + .84 * q[:, 2], .05 + 1.85 * q[:, 3]], 1); D_["rays"].set(p, Z3(n), np.stack([L_ * on * (.5 + .7 * q[:, 1])] * 3, 1) * [1, 1.0, 1.0] + 0)
    h = D_["hr"]; a = (t * (.9 + h[:, 1]) + h[:, 0]) % 1; s = np.where(h[:, 2] < k, np.clip(1 - a * 3.2, 0, 1) ** .7, 0) * (.6 + h[:, 3]); D_["hits"].set(D_["hp"], Z3(150), np.stack([s] * 3, 1))
# ---------------------------------------------------------------- X-ray films
def build_film(c):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.open(os.path.join(ROOT, "sculpt", "xray.png")).convert("L"); W, H = im.size; f = Image.new("RGB", (W + 70, H + 70), (5, 8, 12)); f.paste(Image.merge("RGB", [im.point(lambda v, k=k: int(v * k)) for k in (.86, .95, 1.0)]), (35, 35)); d = ImageDraw.Draw(f); ft = ImageFont.truetype(os.path.join(ROOT, "tfonts", "SpaceGrotesk.ttf"), 84); d.text((W - 60, 130), "L", font=ft, fill=(226, 238, 246))
    m = img_mat("xfilm", f, 1.0, .25); D_["film"] = s = mesh_obj("film", [(-.18, 0, -.213), (.18, 0, -.213), (.18, 0, .213), (-.18, 0, .213)], [(0, 1, 2, 3)], m, c); u = s.data.uv_layers.new().data; [setattr(u[i], "uv", z) for i, z in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
    D_["wall"] = Inst("films", s, 278, c); P = [(-4.83 + .42 * (i % 24), 0, 5.75 - .485 * (i // 24)) for i in range(278)]; one = 24 * 7 + 9; D_["one"] = V(P[one]); od = sorted(range(278), key=lambda i: (V(P[i]) - V(P[one])).length + .6 * random.Random(i).random()); rk = np.zeros(278); rk[od] = np.arange(278) / 278; rk[one] = -9; D_["fp"], D_["fk"] = np.array(P), rk
    lb = D_["lbox"] = val_emit("lightbox", (.80, .91, 1), .25); box("lbx", (0, .04, 3.1), (10.5, .03, 6.3), lb, c); fr = flat("lfr", (.10, .11, .12), .4, .6); [box("lf", p, z, fr, c, .01) for p, z in (((0, .02, 6.29), (10.7, .14, .10)), ((0, .02, -.08 + .02), (10.7, .14, .10)), ((-5.30, .02, 3.1), (.10, .14, 6.4)), ((5.30, .02, 3.1), (.10, .14, 6.4)))]
    wl = pbr("fwall", "worn_plaster_wall", 3, (.32, .36, .38)); quick(wl, (.10, .11, .12)); box("fw", (0, .25, 5), (40, .3, 12), wl, c); fl = flat("ffl", (.020, .023, .027), .22); box("ffloor", (0, -10, -.2), (40, 24, .1), fl, c); area_light("fk", (0, -7, 8), (0, 0, 3), 6, 60, (.55, .72, 1), c)
def films_at(q):
    """q = share of the 278 films that hang on the wall (the first one always does)."""
    a = np.clip((q - D_["fk"]) * 14, 0, 1); a[D_["fk"] < 0] = 1; e = 1 - (1 - a) ** 3; p = D_["fp"].copy(); p[:, 1] = -.004 - .9 * (1 - e); D_["wall"].set(p, Z3(278), np.stack([(a > 0) * (.7 + .3 * e)] * 3, 1)); mat_val(D_["lbox"], .22) if 0 else None
def build_stack(c):
    e = flat("sked", (.085, .16, .23), .25); f = flat("skt", (.012, .018, .024), .15); s = box("sheet", (0, 0, 0), (.36, .426, .0125), e, c, .002); D_["stk"] = Inst("stack", s, 740, c); r = np.random.default_rng(8); j = np.cumsum(r.normal(0, .0011, (740, 2)), 0); D_["sj"] = np.concatenate([j * .55 + r.normal(0, .0035, (740, 2)), r.normal(0, .018, (740, 1))], 1)
    t_ = D_["stop"] = dup(D_["film"], "stackfilm", c, (0, 0, 0), (-math.pi / 2, 0, 0)); fl = pbr("skfl", "concrete_floor_worn_001", 3, (.50, .52, .55)); quick(fl, (.10, .10, .11)); box("skfloor", (0, 0, -.05), (60, 60, .1), fl, c); wl = pbr("skwall", "concrete_wall_008", 5, (.26, .30, .34)); quick(wl, (.06, .07, .08)); box("skw", (0, 7, 9), (60, .3, 20), wl, c); area_light("skb", (0, 3.5, 14), (0, 7, 4), 4, 900, (.45, .66, 1), c)
    area_light("sk1", (-4.5, -5, 7), (0, 0, 3.5), 2.5, 2200, (1, .90, .78), c); area_light("sk2", (4.5, 3.0, 6), (0, 0, 4), 2.5, 2200, (.42, .64, 1), c); area_light("sk3", (1.4, -5, 2.2), (.7, 0, 1.1), 1.4, 260, (1, .85, .7), c)
def stack_at(q):
    """q = share of the 50,000 films; the finished pile is 9.25 m (films of about 0.19 mm)."""
    n = 740; h = q * n; i = np.arange(n); k = np.clip(h - i, 0, 1); p = np.stack([D_["sj"][:, 0], D_["sj"][:, 1], .006 + i * .0125 + (1 - k) * .5], 1); D_["stk"].set(p, np.stack([0 * i, 0 * i, D_["sj"][:, 2]], 1), np.stack([(k > 0) * 1.0] * 3, 1)); m = min(n - 1, int(h)); D_["stop"].location = (D_["sj"][m, 0], D_["sj"][m, 1], .016 + m * .0125); return .0125 * h
# ---------------------------------------------------------------- one cube of air
def build_air(c):
    w = flat("atab", (.020, .024, .030), .30); box("atable", (0, 0, -.56), (14, 9, .1), w, c); g = random.Random(4); su = flat("sug", (.94, .94, .93), .30); su.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = .25; quick(su, (.8, .79, .76))
    gr = box("sgrain", (0, 0, 0), (.036, .036, .036), su, c, .005); I = D_["sugar"] = Inst("sugar", gr, 15000, c); P, R, S_ = [], [], []
    for i in range(15000):
        f = i % 6; a, b = g.uniform(-.5, .5), g.uniform(-.5, .5); k = .488 * (1 - .10 * max(0, max(abs(a), abs(b)) - .38) / .12 * g.random()); p = [a, b, k if f % 2 else -k]; p = p[f // 2:] + p[:f // 2]; P.append((p[0] - .95, p[1], p[2])); R.append((g.random() * 6, g.random() * 6, g.random() * 6)); s = g.uniform(.5, 1.05); S_.append((s, s, s))
    I.set(P, R, S_); box("score", (-.95, 0, 0), (.95, .95, .95), su, c, .03); em = val_emit("aedge", (.45, .78, 1), 3.0); D_["aedge"] = em; q = .5; E = [((x, y, -q), (x, y, q)) for x in (-q, q) for y in (-q, q)] + [((x, -q, z), (x, q, z)) for x in (-q, q) for z in (-q, q)] + [((-q, y, z), (q, y, z)) for y in (-q, q) for z in (-q, q)]
    for a, b in E: o = cyl("aedg", V(a) + V((.75, 0, 0)), V(b) + V((.75, 0, 0)), .006, em, c, 8); o.visible_shadow = False
    o = box("aface", (.75, 0, 0), (1, 1, 1), edge_glow("afm", (.35, .65, 1), .35, 1.0, .05), c); o.visible_shadow = False
    area_light("ak", (-3, -3.4, 3.6), (0, 0, 0), 1.6, 150, (1, .90, .76), c); area_light("ar", (3.4, 2.6, 2.4), (0, 0, 0), 1.6, 210, (.45, .66, 1), c); area_light("af", (0, -5, .6), (0, 0, 0), 2.5, 26, (.8, .88, 1), c)
def pair(name, r, d, mat, c):
    a = sphere(name, (-d, 0, 0), r, mat, c, 32, 20); b = sphere(name + "b", (d, 0, 0), r, mat, c, 32, 20); bm = bmesh.new()
    for o in (a, b): bm.from_mesh(o.data)
    a.data = a.data.copy(); bm.to_mesh(a.data); bm.free(); bpy.data.objects.remove(b); a.location = (0, 0, 0); [setattr(p, "use_smooth", True) for p in a.data.polygons]; return a
def build_gas(c):
    """Inside the cube: nitrogen (blue) and oxygen (red) molecules; a ray crosses, and electrons fly off."""
    n2 = pair("n2", .20, .12, ballmat("n2m", (.07, .20, .62), .25), c); o2 = pair("o2", .19, .13, ballmat("o2m", (.62, .06, .05), .25), c); D_["mol"] = [Inst("n2i", n2, 190, c), Inst("o2i", o2, 50, c)]; r = np.random.default_rng(31); P = []
    while len(P) < 240:
        p = np.array([r.uniform(-6.5, 6.5), r.uniform(-1.6, 9), r.uniform(-3.6, 3.6)])
        if all(((p - q) ** 2).sum() > 1.0 for q in P): P.append(p)
    P = np.array(P); D_["mp"] = P; D_["mr"] = r.random((240, 6)); D_["gray"] = streaks("gray", 9, (1, .80, .45), 22, c, .018); D_["el"] = Inst("elec", sphere("els", (0, 0, 0), .055, emit("elm", (1, .86, .25), 30), c, 16, 10), 200, c); D_["ion"] = Inst("ions", sphere("ios", (0, 0, 0), .33, soft_glow("iom", (1, .55, .14), 2.4, 4.5), c, 24, 14), 200, c); D_["el"].o.visible_shadow = D_["ion"].o.visible_shadow = False
    ev = []
    for k in range(15):                          # rays: (start, height, depth, slope); every molecule near the line loses an electron as the ray passes
        t0 = .15 + k * .42; z, y, s = r.uniform(-2.4, 2.4), r.uniform(-.8, 4), r.uniform(-.18, .18)
        for i, p in enumerate(P):
            if abs(p[2] - (z + s * p[0])) < .55 and abs(p[1] - y) < 1.0: ev.append((t0 + (p[0] + 9) / 26, i, *r.normal(0, 1, 3)))
        D_.setdefault("gl", []).append((t0, z, y, s))
    backdrop("gbg", c, 26, (.002, .004, .010), (.012, .030, .065)); D_["gev"] = np.array(sorted(ev)[:200]); area_light("gk", (-5, -6, 7), (0, 2, 0), 5, 620, (1, .92, .82), c); area_light("gr", (7, 6, 4), (0, 2, 0), 4, 700, (.40, .64, 1), c); area_light("gb", (0, -4, -7), (0, 2, 0), 5, 160, (.55, .70, 1), c)
def gas_at(t):
    P, r = D_["mp"], D_["mr"]; w = P + .16 * np.sin(t * (.5 + r[:, 3:6]) + 6.28 * r[:, :3]); R = 6.28 * r[:, :3] + t * (r[:, 3:6] - .5) * 1.6; D_["mol"][0].set(w[:190], R[:190], np.ones((190, 3))); D_["mol"][1].set(w[190:], R[190:], np.ones((50, 3)))
    q, s = Z3(9), Z3(9); rt = Z3(9); k = 0
    for t0, z, y, sl in D_["gl"]:
        if t0 - .15 < t < t0 + 1.0 and k < 9: x = -9 + 26 * (t - t0); q[k] = (x - 3.2, y, z + sl * (x - 3.2)); s[k] = (3.2, 1, 1); rt[k] = (0, -math.atan(sl), 0); k += 1
    D_["gray"].set(q, rt, s); e = D_["gev"]; n = len(e); a = t - e[:, 0]; ok = a > 0; i = e[:, 1].astype(int); d = e[:, 2:5] / np.linalg.norm(e[:, 2:5], axis=1)[:, None]; v = 2.6 * (1 - np.exp(-np.maximum(a, 0) * 1.1)); p, z = Z3(200), Z3(200); p[:n] = w[i] + d * (.25 + v[:, None]); z[:n] = (ok * np.clip(1.25 - a * .10, .5, 1))[:, None]; D_["el"].set(p, Z3(200), z); p[:n] = w[i]; z[:n] = (ok * np.clip(1.5 * np.exp(-np.maximum(a, 0) * 2.4) + .72, 0, 1.35))[:, None]; D_["ion"].set(p, Z3(200), z)
# ---------------------------------------------------------------- the speedometer
def turned(name, r, y, w, m, cl, n=160, k=20):
    """A round rim (radius r, thickness w) turned about the Y axis: no twist, so its reflection runs clean all the way round."""
    A = [2 * math.pi * i / n for i in range(n)]; B = [2 * math.pi * j / k for j in range(k)]; vs = [((r + w * math.cos(b)) * math.cos(a), y + w * math.sin(b), (r + w * math.cos(b)) * math.sin(a)) for a in A for b in B]
    o = mesh_obj(name, vs, [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)], m, cl); [setattr(p, "use_smooth", True) for p in o.data.polygons]; return o
def build_spd(c):
    from PIL import Image, ImageDraw, ImageFont
    n = 2048; im = Image.new("RGB", (n, n), (4, 5, 6)); d = ImageDraw.Draw(im); f = ImageFont.truetype(os.path.join(ROOT, "tfonts", "SpaceGrotesk.ttf"), 150); f.set_variation_by_axes([600]); f2 = ImageFont.truetype(os.path.join(ROOT, "tfonts", "SpaceGrotesk.ttf"), 96); cc = n / 2
    for i in range(81):
        a = math.radians(135 + 270 * i / 80); big_ = i % 10 == 0; L_ = 120 if big_ else 74 if i % 5 == 0 else 42; q = lambda r: (cc + r * math.cos(a), cc + r * math.sin(a)); d.line([q(930), q(930 - L_)], fill=(255, 70, 40) if i > 60 else (240, 244, 248), width=20 if big_ else 9)
        if big_: s = str(i * 2); w = d.textlength(s, font=f); x, y = q(690); d.text((x - w / 2, y - 96), s, font=f, fill=(240, 244, 248))
    w = d.textlength("mph", font=f2); d.text((cc - w / 2, cc + 330), "mph", font=f2, fill=(170, 190, 205)); m = img_mat("spdface", im, 1.4, .5); o = mesh_obj("sface", [(math.cos(a), 0, math.sin(a)) for a in np.linspace(0, 6.28319, 96, endpoint=False)], [tuple(range(96))], m, c); u = o.data.uv_layers.new().data
    for l in o.data.loops: v = o.data.vertices[l.vertex_index].co; u[l.index].uv = (.5 + v.x / 2, .5 + v.z / 2)
    cr = flat("schr", (.55, .56, .58), .14, 1.0); dk = flat("sdash", (.018, .018, .020), .55); ring = lambda nm, r, p0, p1, mt: turned(nm, r, p0, p1, mt, c); ring("sr1", 1.045, -.06, .045, cr); ring("sr2", 1.13, -.02, .07, dk); ring("sr3", 1.01, -.02, .02, dk)
    h = pbr("sleather", "worn_plaster_wall", .6, (.03, .03, .032), 1.1); quick(h, (.02, .02, .02)); box("sd", (0, .30, 0), (12, .3, 8), h, c, .06); nd = D_["snd"] = mesh_obj("sneedle", [(-.030, -.05, .06), (.030, -.05, .06), (.008, -.05, .84), (-.008, -.05, .84), (0, -.075, .06), (0, -.062, .84)], [(0, 4, 5, 3), (4, 1, 2, 5), (0, 3, 2, 1)], emit("sndm", (1, .16, .05), 5), c); cyl("shub", (0, -.10, 0), (0, -.03, 0), .13, flat("shubm", (.03, .03, .033), .3), c, 40)
    g = cyl("sglass", (0, -.13, 0), (0, -.12, 0), 1.03, glass("sgl", (1, 1, 1), .01, 1.15), c, 64); g.visible_shadow = False; area_light("spk", (-2.5, -3, 3), (0, 0, 0), 1.2, 40, (.75, .86, 1), c); area_light("spr", (3, -2, 1), (0, 0, 0), .8, 18, (1, .62, .35), c)
def speed(v): D_["snd"].rotation_euler = (0, math.radians(-135 + 270 * v / 160), 0)
# ---------------------------------------------------------------- DNA
DCOL = ((.95, .42, .06), (.05, .30, .62), (.33, .12, .58), (.70, .62, .46))
def build_dna(c):
    a = load("dna", "a"); D_["dna"] = []; D_["da"] = a
    for k in range(4): q = a[a[:, 4] == k]; D_["dna"].append((Inst("dna%d" % k, sphere("dns%d" % k, (0, 0, 0), .1, ballmat("dnm%d" % k, DCOL[k], .38), c, 20, 12), len(q), c), q))
    D_["dray"] = streaks("dray", 24, (1, .80, .45), 24, c, .022); D_["dfl"] = Inst("dflash", sphere("dfs", (0, 0, 0), .5, soft_glow("dfm", (1, .55, .16), 5, 4.5), c, 24, 14), 24, c); D_["dfl"].o.visible_shadow = False; D_["dl"] = point_light("dfl", (0, -1, 0), 0, (1, .6, .25), c, .3)
    area_light("dk", (-6, -7, 7), (0, 0, 0), 5, 900, (1, .92, .82), c); area_light("dr", (7, 6, 5), (0, 0, 0), 5, 1100, (.38, .62, 1), c); area_light("db", (0, -6, -8), (0, 0, 0), 5, 240, (.6, .5, 1), c); backdrop("dbg", c, 22, (.002, .004, .009), (.014, .024, .055)); r = np.random.default_rng(6); D_["dseg"] = r.normal(0, 1, (40, 6))
def dna_at(t, cuts, spin=.22):
    """cuts = [(time, base-pair number, heal time or None)]: the strand parts there; pieces drift and turn, a healed cut closes again."""
    a0 = t * spin; C = sorted(cuts, key=lambda q: q[1]); B = [q[1] for q in C]; g = D_["dseg"]; seg = np.searchsorted(B, D_["da"][:, 5]); off, ang = Z3(len(B) + 1), Z3(len(B) + 1); cen = np.zeros(len(B) + 1)
    ed = [-60] + B + [60]; mid = np.searchsorted(B, 0)
    for s in range(len(B) + 1): cen[s] = (ed[s] + ed[s + 1]) / 2 * .337
    for j, (tc, b, th) in enumerate(C):
        k = 1 - math.exp(-max(0, t - tc) * .55); k = k * (1 - sm(span(t, th, th + 1.1))) if th else k; k = k if t > tc else 0
        if th: k = min(k, .16)
        for s in range(len(B) + 1): sd = 1 if s > j else -1; off[s] += sd * k * np.array([.46, 0, 0]) * (1.0 if not th else 3.2) + (0 if th else k * g[s][:3] * [.30, .55, .62] * .62); ang[s] += 0 if th else k * g[s][3:] * .42
    for I, q in D_["dna"]:
        sq = np.searchsorted(B, q[:, 5]); p = q[:, :3] * .1; ca, sa = math.cos(a0), math.sin(a0); p = np.stack([p[:, 0], p[:, 1] * ca - p[:, 2] * sa, p[:, 1] * sa + p[:, 2] * ca], 1); out = p.copy()
        for s in range(len(B) + 1):
            m = sq == s
            if m.any(): R = np.array(Euler(ang[s]).to_matrix()); o = np.array([cen[s] , 0, 0]); out[m] = (p[m] - o) @ R.T + o + off[s]
        I.set(out, Z3(len(q)), np.stack([q[:, 3]] * 3, 1) * 1.06)
    P, S_, R_, F, FS = Z3(24), Z3(24), Z3(24), Z3(24), Z3(24); D_["dl"].data.energy = 0
    for j, (tc, b, th) in enumerate(cuts[:24]):
        x = b * .337; u = (t - tc) * 34; sl = .5 * (-1) ** j + .1 * g[j][0]
        if -10 < u < 14: P[j] = (x + (u - 3) * math.sin(sl), 0, -(u - 3) * math.cos(sl)); S_[j] = (3, 1, 1); R_[j] = (0, math.pi / 2 - sl if 0 else math.atan2(math.cos(sl), math.sin(sl)), 0)
        a = t - tc
        if 0 <= a < .9: F[j] = (x, -.2, 0); FS[j] = (1 + 2.4 * a,) * 3 if a < .22 else (max(0, 1.53 * (1 - (a - .22) / .68)),) * 3; D_["dl"].location = (x, -1.6, 0); D_["dl"].data.energy = max(D_["dl"].data.energy, 420 * math.exp(-a * 6))
    D_["dray"].set(P, R_, S_); D_["dfl"].set(F, Z3(24), FS)
# ---------------------------------------------------------------- inside the bone
def build_mar(c):
    bm = bpy.data.materials.new("spong"); bm.use_nodes = True; N, L = nodes(bm); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; n1 = noise_n(N, L, tc, 1.4, 6); n2 = noise_n(N, L, tc, 9, 8, .62); L.new(ramp(N, L, mth(N, L, "ADD", mth(N, L, "MULTIPLY", n1, .6), mth(N, L, "MULTIPLY", n2, .4)), [(.32, (.30, .115, .075)), (.5, (.56, .34, .235)), (.68, (.74, .56, .42))]), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .42; b.inputs["Coat Weight"].default_value = .35; bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .5; bp.inputs["Distance"].default_value = .04; L.new(n2, bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"]); quick(bm, (.40, .20, .13)); npz("spongy", "spongeb", bm, c)
    # red cells: the real dented disc; young blood cells: large, soft, with a dark nucleus
    A = np.linspace(0, 6.28319, 28, endpoint=False); pr = [(0, .035)] + [(r, .5 * math.sqrt(max(0, 1 - r * r)) * (.207 + 2.003 * r * r - 1.123 * r ** 4) * .9) for r in np.linspace(.12, 1, 13)]; v = [(0, 0, .055)]; f = []
    prof = [(r, h) for r, h in pr[1:]] + [(r, -h) for r, h in pr[1:-1][::-1]]
    for r, h in prof: v += [(r * math.cos(a), r * math.sin(a), h) for a in A]
    v.append((0, 0, -.055)); m = len(A); f = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [(1 + k * m + i, 1 + (k + 1) * m + i, 1 + (k + 1) * m + (i + 1) % m, 1 + k * m + (i + 1) % m) for k in range(len(prof) - 1) for i in range(m)] + [(len(v) - 1, 1 + (len(prof) - 1) * m + (i + 1) % m, 1 + (len(prof) - 1) * m + i) for i in range(m)]
    rm = ballmat("rbcm", (.50, .016, .012), .30, 0, .5); s = mesh_obj("rbc", v, f, rm, c, True); s.data.transform(Matrix.Scale(.165, 4)); D_["rbc"] = Inst("rbcs", s, 900, c); D_["rp"] = load("cells", "red"); r = np.random.default_rng(9); D_["rq"] = r.random((900, 6))
    sm_ = bpy.data.materials.new("stemm"); sm_.use_nodes = True; N, L = nodes(sm_); b = N["Principled BSDF"]; at = N.new("ShaderNodeObjectInfo"); b.inputs["Roughness"].default_value = .28; b.inputs["Coat Weight"].default_value = .4; lw = N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .4; D_["stemk"] = v_ = valnode(sm_, "alive", 1.0); tc = N.new("ShaderNodeTexCoord").outputs["Object"]; nn = noise_n(N, L, tc, 7, 7, .6)
    live = mixc(N, L, lw.outputs["Facing"], (.36, .22, .66), (.80, .72, .95)); live = mixc(N, L, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nn, .48), 5, cl=True), live, (.20, .08, .46)); L.new(mixc(N, L, v_, (.050, .042, .040), live), b.inputs["Base Color"]); L.new(mixc(N, L, lw.outputs["Facing"], (.18, .10, .42), (.55, .45, 1)), b.inputs["Emission Color"]); L.new(mth(N, L, "MULTIPLY", v_, .55), b.inputs["Emission Strength"])
    P = load("cells", "big"); D_["stem"] = []; g = random.Random(5)
    for i, p in enumerate(P):
        bm2 = bmesh.new(); bmesh.ops.create_icosphere(bm2, subdivisions=5, radius=.40)
        for w in bm2.verts: q = w.co * 9 + V((i * 7, 0, 0)); d = noise.noise(q * .35) * .030 + noise.noise(q) * .022 + abs(noise.noise(q * 2.3)) * .016; w.co += w.co.normalized() * d
        me = bpy.data.meshes.new("stem%d" % i); bm2.to_mesh(me); bm2.free(); m_ = sm_ if i == 0 else sm_.copy(); m_["alive"] = sm_["alive"]; me.materials.append(m_); [setattr(q, "use_smooth", True) for q in me.polygons]; o = bpy.data.objects.new("stem%d" % i, me); c.objects.link(o); o.location = p; D_["stem"].append((o, m_, V(p)))
    area_light("mk", (-2.6, -6.4, 3.8), (0, 0, 0), 2.2, 260, (1, .86, .72), c); area_light("mr", (3.6, 1.5, 3), (0, 0, 0), 1.6, 220, (1, .42, .34), c); D_["mpl"] = [point_light("mp%d" % i, p, e, q, c, .4) for i, (p, e, q) in enumerate((((0, -3.0, .6), 34, (1, .80, .66)), ((1.6, .4, -1.2), 46, (1, .34, .26)), ((-1.8, 1.4, 1.2), 46, (.75, .52, 1))))]; D_["mray"] = streaks("mray", 14, (1, .80, .45), 16, c, .010)
def marrow_at(t, dead, rays=1.0, seed=0):
    """dead 0..1: how far the young cells have died (each at its own moment), and how many red cells are gone."""
    q = D_["rq"]; P = D_["rp"]; n = len(P); s = np.zeros((900, 3)); p = np.zeros((900, 3)); a = 6.28 * q[:, :3]; p[:n] = P + .05 * np.sin(t * (.6 + q[:n, 3:6]) + a[:n]); gone = np.clip((dead * 1.25 - q[:, 0]) * 5, 0, 1) * .85; s[:n] = (1 - gone[:n])[:, None]; D_["rbc"].set(p, a + t * (q[:, 3:6] - .5) * .5, s)
    for i, (o, m, p0) in enumerate(D_["stem"]):
        k = clamp((dead * 1.5 - .5 * ((i * .618) % 1)) * 1.6); setv(m, "alive", 1 - k); z = 1 - .34 * sm(k); o.scale = (z * (1 + .05 * k), z * (1 - .08 * k), z); o.location = p0 + V((0, 0, .03 * math.sin(t * .9 + i))) + V((0, 0, -.10 * k)); o.rotation_euler = (.2 * math.sin(t * .3 + i), t * .06 + i, .3 * i)
    g = np.random.default_rng(3).random((14, 4)); u = (t * 1.5 * (.7 + .6 * g[:, 0]) + g[:, 1]) % 1; D_["mray"].set(np.stack([-7 + 16 * u, -3.0 + 5 * g[:, 2], -2.2 + 4.4 * g[:, 3]], 1), Z3(14), np.stack([2.2 * rays + 0 * u, rays + 0 * u, rays + 0 * u], 1))
# ---------------------------------------------------------------- the atom that splits
def build_nuc(c):
    r = np.random.default_rng(2); P = []; R_ = 1.0
    G = np.array([(x + (z % 2) * .5 + (y % 2) * .5, y * .866 + (z % 2) * .289, z * .816) for x in range(-6, 7) for y in range(-6, 7) for z in range(-6, 7)]) * .275; G = G - G.mean(0); G = G[np.argsort((G ** 2).sum(1))[:236]]; G += r.normal(0, .016, G.shape); D_["nu"] = G; ty = np.zeros(236, bool); ty[r.permutation(236)[:92]] = True; D_["nty"] = ty
    D_["nI"] = [Inst("prot", sphere("prs", (0, 0, 0), .152, ballmat("prm", (.78, .10, .05), .30), c, 24, 14), 92, c), Inst("neutr", sphere("nes", (0, 0, 0), .152, ballmat("nem", (.42, .47, .55), .30), c, 24, 14), 144, c)]; D_["nr"] = r.normal(0, 1, (236, 3))
    D_["nfree"] = [sphere("nf%d" % i, (0, 0, 0), .152, ballmat("nfm%d" % i, (.45, .80, 1), .3, 3.0), c, 24, 14) for i in range(4)]; D_["nfl"] = sphere("nflash", (0, 0, 0), 1.0, soft_glow("nflm", (1, .46, .12), 4.5, 5), c, 48, 28); D_["nfl"].visible_shadow = False; D_["npl"] = point_light("npl", (0, -.4, 0), 0, (1, .52, .18), c, .5)
    b = pair("nbgs", .9, 0.01, ballmat("nbgm", (.18, .10, .09), .45), c); D_["nbg"] = Inst("nbg", b, 26, c); g = np.random.default_rng(14); q = np.stack([g.uniform(-14, 14, 26), g.uniform(9, 24, 26), g.uniform(-8, 8, 26)], 1); backdrop("nbd", c, 40, (.003, .003, .006), (.030, .016, .014)); D_["nbg"].set(q, Z3(26), np.stack([g.uniform(.8, 1.2, 26)] * 3, 1))
    area_light("nk", (-4, -5, 5), (0, 0, 0), 3, 380, (1, .92, .84), c); area_light("nr", (5, 4, 3), (0, 0, 0), 3, 520, (.38, .60, 1), c); area_light("nb", (0, -4, -5), (0, 0, 0), 3, 90, (.6, .7, 1), c)
def nuc_at(t, hit):
    """A neutron flies in, the nucleus takes it up, stretches, and splits in two; three neutrons fly on."""
    a = t - hit; G = D_["nu"]; st = sm(span(a, 0, .55)); go = max(0, a - .50); sep = 1.25 * st * .55 + 3.1 * (1 - math.exp(-go * 1.3)); sd = np.where(G[:, 0] + .02 * D_["nr"][:, 0] > -.10, 1.0, -1.0); wob = .012 + .030 * math.exp(-abs(a) * 1.5) * (a > 0); p = G + wob * np.sin(t * 17 + D_["nr"] * 9); c0 = np.stack([sd * .46, 0 * sd, 0 * sd], 1); q = p - c0
    k = sm(span(a, .40, .95)); sq = 1 - .16 * k; rr = np.linalg.norm(q, axis=1, keepdims=True); q = q * [1 + .42 * k, 1 - .17 * k, 1 - .17 * k]; el = 1 + .55 * st * (1 - k); p = c0 + q * [el * 1.0, 1 - .16 * st * (1 - k), 1 - .16 * st * (1 - k)]; p[:, 0] += sd * sep * (1 if a > 0 else 0) * .62; p[:, 2] += sd * .10 * go
    ty = D_["nty"]; D_["nI"][0].set(p[ty], Z3(92), np.ones((92, 3))); D_["nI"][1].set(p[~ty], Z3(144), np.ones((144, 3))); f = D_["nfree"]; f[0].location = (-1.05 + 7.5 * min(0, a), -.05, .02); f[0].hide_render = a > .02
    for i, d in enumerate(((.5, -.45, 1.0), (-.25, -.5, -1.0), (.10, -.75, .55))): f[i + 1].hide_render = go <= 0; f[i + 1].location = V(d).normalized() * (4.6 * go)
    e = math.exp(-go * 5) if go > 0 else 0; D_["nfl"].hide_render = go <= 0 or go > .7; D_["nfl"].scale = (.7 + 3.4 * go,) * 3; setv(D_["nfl"].data.materials[0], "amt", e * 1.1); D_["npl"].data.energy = 900 * e
# ---------------------------------------------------------------- steam in the cutaway, and the machine it drives
def build_boil(c):
    s = sphere("bub", (0, 0, 0), .105, emit("bubm", (.50, .80, 1), 2.6), c, 12, 8); s.visible_shadow = False; D_["bub"] = Inst("bubs", s, 1100, c); D_["bub"].o.visible_shadow = False; r = np.random.default_rng(17); D_["br"] = r.random((1100, 6))
def boil_at(t, k):
    """Water rises through the hot core, turns to steam, and runs through the pipes to the drums."""
    q = D_["br"]; n = 1100; u = (t * (.16 + .06 * q[:, 1]) + q[:, 0]) % 1; sd = np.where(q[:, 2] < .5, -1, 1); x0 = sd * (.3 + 5.0 * q[:, 3]); z0 = 16.9 + 6.9 * np.clip(u / .5, 0, 1); a = np.clip((u - .5) / .5, 0, 1); dr = np.where(q[:, 4] < .5, 17.4, 22.6); o = q[:, 5] * 2.2; ks = [(0, x0, 0 * a + 23.8), (.42, x0 * .92, 30.6 + o), (.52, sd * (5.6 + .3 * o), 31.6 + o), (.80, sd * 13.2, 31.4 + o), (1.0, sd * dr, 34.6 + .5 * o)]; x, z = x0.copy(), z0.copy()
    for (a0, x1, z1), (b0, x2, z2) in zip(ks, ks[1:]): m = (a > a0) & (a <= b0); w = (a - a0) / (b0 - a0); x = np.where(m, x1 + (x2 - x1) * w, x); z = np.where(m, z1 + (z2 - z1) * w, z)
    s = (q[:, 5] < k) * (.35 + .75 * np.clip(u * 1.4, 0, 1)) * np.clip((1 - u) * 14, 0, 1) * np.clip(u * 14, 0, 1); D_["bub"].set(np.stack([x + .10 * np.sin(t * 5 + q[:, 1] * 9), -.10 + 0 * x, z], 1), Z3(n), np.stack([s] * 3, 1))
def blades(x, r0, r1, n, ch, lean, tw):
    """One wheel of a steam turbine: n thin curved blades, twisted from root to tip."""
    s = np.linspace(-.5, .5, 9); cam_ = .16 * (1 - (2 * s) ** 2); th = .055 * np.sqrt(np.clip(s + .5, 0, 1)) * (1 - (s + .5)) * 2.6; sec = np.concatenate([np.stack([s, cam_ + th], 1), np.stack([s[::-1][1:-1], (cam_ - th)[::-1][1:-1]], 1)]) * ch; m = len(sec); rs = np.linspace(r0, r1, 6); V_, F = [], []
    for k, r in enumerate(rs): a = lean + tw * k / 5; ca, sa = math.cos(a), math.sin(a); V_.append(np.stack([sec[:, 0] * ca - sec[:, 1] * sa, sec[:, 0] * sa + sec[:, 1] * ca, np.full(m, r)], 1))
    b = np.concatenate(V_); f = [(k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i) for k in range(5) for i in range(m)]; out, fo = [], []
    for j in range(n): q = 6.283185 * j / n; c_, s_ = math.cos(q), math.sin(q); out.append(np.stack([b[:, 0] + x, b[:, 1] * c_ - b[:, 2] * s_, b[:, 1] * s_ + b[:, 2] * c_], 1)); fo += [(i + j * len(b)) if 0 else tuple(z + j * len(b) for z in i) for i in f]
    return np.concatenate(out), np.array(fo)
def lathe(name, prof, mat, cl, n=96, a0=0.0, a1=6.283185, smooth=True):
    """prof = (x, r): turned about the x axis."""
    A = np.linspace(a0, a1, n + 1); v = [(x, r * math.cos(a), r * math.sin(a)) for x, r in prof for a in A]; m = n + 1; o = raw(name, v, [(k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i) for k in range(len(prof) - 1) for i in range(n)], mat, cl, smooth); smooth_by_angle(o, 30); return o
def build_trb(c):
    st = flat("tst", (.74, .75, .77), .36, 1.0); dk = flat("tdk", (.30, .31, .33), .34, 1.0); cs = flat("tcase", (.055, .20, .17), .42, .25); quick(cs, (.03, .09, .08)); R = D_["rot"] = bpy.data.objects.new("rotE", None); c.objects.link(R); par = lambda o: (setattr(o, "parent", R), o)[1]
    V_, F, o_ = [], [], 0
    for side in (-1, 1):
        for i in range(8): L_ = .22 + .105 * i + .012 * i * i; v, f = blades(side * (.42 + .335 * i), .74, .74 + L_, 66 - 2 * i, .20 + .012 * i, side * .62, side * .55); V_.append(v); F.append(f + o_); o_ += len(v)
    par(raw("tblades", np.concatenate(V_), np.concatenate(F), st, c)); pr = [(-6.2, .26), (-3.25, .26), (-3.2, .52), (-3.05, .52)]
    for i in range(-8, 9):
        x = .335 * i + (.085 * np.sign(i) if i else 0); pr += [(x - .115, .60), (x - .10, .735), (x + .10, .735), (x + .115, .60)]
    pr += [(3.05, .52), (3.2, .52), (3.25, .26), (5.0, .26), (5.0, .60), (5.16, .60), (5.16, .60), (5.32, .60), (5.32, .30), (11.5, .30)]; par(lathe("tshaft", pr, dk, c)); [par(cyl("tb", (4.94, .47 * math.cos(a), .47 * math.sin(a)), (5.38, .47 * math.cos(a), .47 * math.sin(a)), .045, st, c, 6)) for a in np.linspace(0, 6.283, 12, endpoint=False)]
    # the lower half of the casing, its flange and bolts, ribs outside
    half = lambda nm, p, m: lathe(nm, p, m, c, 64, math.pi * .5 + math.pi * .5, math.pi * 2.0) ; cone = lambda x: .86 + .22 + .105 * (abs(x) - .42) / .335 + .012 * ((abs(x) - .42) / .335) ** 2 if abs(x) > .42 else 1.08; xs = np.linspace(-3.3, 3.3, 34); half("tc1", [(x, cone(x)) for x in xs] + [(3.42, 2.45), (3.42, 2.62)] + [(x, max(cone(x), 1.6) + .30) for x in xs[::-1]] + [(-3.42, 2.62), (-3.42, cone(-3.3))], cs); [half("trib", [(x - .05, 1.5), (x - .05, 2.78), (x + .05, 2.78), (x + .05, 1.5)], cs) for x in (-2.7, -1.6, -.5, .5, 1.6, 2.7)]
    [box("tfl", (0, y, -.06), (7.0, .55, .16), cs, c, .02) for y in (-2.42, 2.42)]; [cyl("tfb", (x, y, .0), (x, y, .12), .065, st, c, 6) for y in (-2.42, 2.42) for x in np.arange(-3.2, 3.3, .40)]
    [box("tbr", (x, 0, -.95), (.8, 1.5, 1.7), cs, c, .06) for x in (-4.4, 4.2)]; fl = pbr("tfloor", "concrete_floor_worn_001", 3, (.42, .44, .44)); quick(fl, (.12, .125, .125)); box("tfl2", (24, 0, -2.9), (150, 40, .2), fl, c); wl = pbr("twall", "worn_plaster_wall", 5, (.30, .36, .35)); quick(wl, (.09, .11, .105)); box("tw", (24, 16, 6), (150, .4, 20), wl, c); wd = emit("twin", (.62, .80, 1), 1.1); [box("twn", (x, 15.75, 8.5), (3.2, .1, 5.5), wd, c) for x in np.arange(-24, 90, 5.4)]; ir2 = flat("tcol", (.06, .10, .10), .5, .3); [box("tco", (x, 14.6, 5), (.7, .9, 18), ir2, c) for x in np.arange(-26.7, 90, 5.4)]; [box("tgird", (24, 14.4, z), (150, 1.0, .5), ir2, c) for z in (4.6, 12.6)]; [cyl("tpipe", (-30, 13.2, z), (90, 13.2, z), r_, ir2, c, 32) for z, r_ in ((1.2, .55), (2.9, .32))]
    # the generator on the same shaft: a ring of steel plates, cut open, and its copper windings
    ir = flat("tir", (.16, .17, .18), .40, .8); cu = flat("tcu", (.80, .33, .11), .26, 1.0); g0, g1 = 6.6, 10.4; pl = []
    for x in np.arange(g0, g1, .115): pl += [(x, 1.02), (x, 1.95), (x + .085, 1.95), (x + .085, 1.02)]
    lathe("tgen", pl, ir, c, 80, math.radians(205), math.radians(425)); lathe("tgshell", [(g0 - .5, 2.05), (g0 - .5, 2.20), (g1 + .5, 2.20), (g1 + .5, 2.05)], cs, c, 80, math.radians(205), math.radians(425)); P = []
    for k in range(40):
        a = math.radians(205) + math.radians(220) * (k + .5) / 40
        for sx, xe in ((-1, g0), (1, g1)): P.append(tube([(xe + sx * d * .85, (1.18 + .50 * math.sin(d * 3.0)) * math.cos(a + tw_), (1.18 + .50 * math.sin(d * 3.0)) * math.sin(a + tw_)) for d, tw_ in ((-.15, 0), (.10, 0), (.30, .06), (.52, .16), (.72, .26), (.88, .34))], .050, 8))
        P.append(tube([(g0, 1.10 * math.cos(a), 1.10 * math.sin(a)), (g1, 1.10 * math.cos(a), 1.10 * math.sin(a))], .046, 8))
    D_["cu"] = merged("tcoils", P, cu, c); par(lathe("trotor", [(6.3, .30), (6.3, .78), (10.7, .78), (10.7, .30)], dk, c)); [par(box("tslot", (8.5, .79 * math.cos(a), .79 * math.sin(a)), (4.2, .05, .05), cu, c)) for a in np.linspace(0, 6.283, 24, endpoint=False)]
    b = nodes(cu)[0]["Principled BSDF"]; b.inputs["Emission Color"].default_value = (1, .42, .10, 1); D_["cum"] = cu; D_["stm"] = smoke_mat("steamm", (.86, .90, .94)); D_["stp"] = [Plume("stp%d" % i, 34, D_["stm"], c, 40 + i) for i in range(2)]
    area_light("tk", (-5, -7, 7), (1, 0, 0), 3.5, 1700, (1, .92, .80), c); area_light("tr", (7, 6, 6), (2, 0, 0), 4, 1200, (.48, .68, 1), c); area_light("tl", (3, -8, 1.5), (3, 0, 0), 3, 520, (1, .90, .78), c); area_light("tl2", (-7, -6, 1.0), (-1, 0, .3), 3, 520, (.85, .92, 1), c); [area_light("tlamp", (x, 3, 9), (x, 0, 0), 1.2, 300, (1, .82, .56), c) for x in (-8, 0, 8, 16)]
def trb_at(t, steam=1.0, power=0.0):
    D_["rot"].rotation_euler = (t * .95, 0, 0); setv(D_["stm"], "t", t * .5); setv(D_["stm"], "amt", .34 * steam); nodes(D_["cum"])[0]["Principled BSDF"].inputs["Emission Strength"].default_value = power * (.42 + .08 * math.sin(t * 9))
    [p.at(t, (0, -.2, 1.0), (sx * 2.1, 0, .30), 1.9, .20, 1.15, .22, (0, 0, .4)) for sx, p in zip((-1, 1), D_["stp"])]
def build_dose(): [f(coll(k)) for k, f in (("XR", build_xr), ("FILM", build_film), ("STK", build_stack), ("AIR", build_air), ("GAS", build_gas), ("SPD", build_spd), ("DNA", build_dna), ("MAR", build_mar), ("NUC", build_nuc), ("BOIL", build_boil), ("TRB", build_trb))]
