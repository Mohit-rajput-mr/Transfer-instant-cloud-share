# Inside sets and props: the hangar, the lab people imagine, the TV, the bar, the toy shelf, the burn pit, the night fence, the heat picture, the court.
from world import *
from core import _img
def lampshade(name, cl, loc, w, l, power, rgb=(1, .96, .88)):
    """A fluorescent strip: a real glowing tube housing, and a soft light under it."""
    box(name + "_h", (loc[0], loc[1], loc[2] + .06), (w + .12, l + .1, .10), X["dark"], cl); o = box(name + "_t", loc, (w, l, .03), X["tube"], cl); a = area_light(name + "_a", (loc[0], loc[1], loc[2] - .05), (loc[0], loc[1], 0), w, power, rgb, cl, sy=l); return o, a
def beam(name, a, b, h, w, mat, cl):
    """A steel I-beam from a to b (h tall, w wide)."""
    a, b = V(a), V(b); d = (b - a); L = d.length; d.normalize(); up = V((0, 0, 1)) if abs(d.z) < .9 else V((0, 1, 0)); s = d.cross(up).normalized(); u = s.cross(d); t = h * .07; P, F = [], []
    for cx, cz, sx, sz in ((0, h / 2, w, t), (0, -h / 2, w, t), (0, 0, t, h)):
        k = len(P)
        for q in (a, b):
            for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1)): P.append(q + s * (cx + x * sx / 2) + u * (cz + z * sz / 2))
        F += [(k + 3, k + 2, k + 1, k), (k + 4, k + 5, k + 6, k + 7)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]
    return mesh_obj(name, P, F, mat, cl)
def mats():
    X["dark"] = flat("dark", (.03, .032, .035), .5, .6); X["tube"] = emit("tube", (1, .97, .90), 14); X["steel"] = flat("steel", (.16, .17, .17), .5, .7); X["paint"] = flat("paintw", (.55, .56, .53), .55); X["blk"] = flat("blk", (.012, .012, .014), .6)
# ---------------------------------------------------------------- the hangar: 46 m wide, 56 m deep, 15 m high; the doors at y = -28
def grey_(m, sat, val=1.0):
    """Take the paint colour out of a texture."""
    N, L = nodes(m); i = N["Principled BSDF"].inputs["Base Color"]; l = i.links[0]; h = N.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = sat; h.inputs["Value"].default_value = val; L.new(l.from_socket, h.inputs["Color"]); L.new(h.outputs[0], i)
def build_hangar(c, doors):
    W2, D2, H_ = 23, 28, 12.0; fl = pbr("hfloor", "hangar_concrete_floor", 5.0, (.62, .62, .62), .55); wl = pbr("hwall", "box_profile_metal_sheet", 3.0, (.34, .36, .37)); gy = pbr("hroof", "corrugated_iron_02", 3.0, (.20, .21, .22)); st = X["steel"]; grey_(wl, .06, 1.25); grey_(gy, .1, 1.2)
    box("h_fl", (0, 0, -.1), (2 * W2, 2 * D2, .2), fl, c); [box("h_w%d" % s, (s * W2, 0, H_ / 2), (.2, 2 * D2, H_), wl, c) for s in (-1, 1)]; box("h_bk", (0, D2, 9), (2 * W2, .2, 18), wl, c); box("h_ft", (0, -D2, 14.5), (2 * W2, .2, 7), wl, c)
    for s in (-1, 1): mesh_obj("h_r%d" % s, [(s * (W2 + .3), -D2, H_), (0, -D2, H_ + 4), (0, D2, H_ + 4), (s * (W2 + .3), D2, H_)], [(0, 1, 2, 3)], gy, c)
    for i, y in enumerate(np.linspace(-D2 + .5, D2 - .5, 9)):
        y = float(y)
        for s in (-1, 1):
            beam(f"h_c{i}{s}", (s * (W2 - .35), y, 0), (s * (W2 - .35), y, H_), .5, .3, st, c); beam(f"h_t{i}{s}", (s * (W2 - .3), y, H_ - .5), (0, y, H_ + 3.5), .45, .25, st, c); beam(f"h_b{i}{s}", (s * (W2 - .3), y, H_ - 1.6), (0, y, H_ - 1.6), .3, .2, st, c)
            for k in range(1, 6): x0, x1 = s * (W2 - .3) * k / 6, s * (W2 - .3) * (k - 1 if k % 2 else k + 1) / 6; cyl(f"h_d{i}{s}{k}", (x0, y, H_ - 1.5), (x1, y, H_ + 3.5 - 4 * abs(x1) / W2), .05, st, c, 6)
    for k in range(1, 6):
        for s in (-1, 1): beam(f"h_p{k}{s}", (s * W2 * k / 6, -D2, H_ + 3.75 - 4 * k / 6), (s * W2 * k / 6, D2, H_ + 3.75 - 4 * k / 6), .2, .12, st, c)
    X["hl"] = []
    for i, x in enumerate((-15, -5, 5, 15)):
        for j, y in enumerate((-20, -7, 7, 20)): X["hl"].append(lampshade(f"hl{i}{j}", c, (x, y, H_ - 2.0), .5, 3.2, 900))
    dm = pbr("hdoor", "box_profile_metal_sheet", 2.4, (.30, .32, .34)); grey_(dm, .06, 1.25); X["doors"] = []
    for i in range(6): o = box("h_door%d" % i, (-W2 + 3.83 + i * 7.67, -D2 - .15 - .22 * (i % 2), 5.5), (7.7, .16, 11.2), dm, doors); X["doors"].append(o)
    for n, x, y, r, z in (("metal_tool_chest", -20.5, 12, 90, 1.5), ("portable_generator", 20, 16, -80, 1.1), ("tool_cart", -20.2, 4, 80, 1.0), ("wooden_crate_01", 20.5, 6, 12, 1.0), ("flood_lights", -19, -14, 50, 2.3)):
        try: o = prop(n, c); fit(o, z, 2); o.location = (x, y, 0); o.rotation_euler = (0, 0, math.radians(r))
        except Exception as e: print("no", n, e)
    X["hday"] = area_light("hday", (0, -33, 9), (0, 0, 2), 44, 0, (.75, .87, 1), c, sy=14)
def doors(k):
    """k = 0 shut .. 1 open."""
    for i, o in enumerate(X["doors"]): s = -1 if i < 3 else 1; j = (i if i < 3 else 5 - i); o.location.x = -23 + 3.83 + i * 7.67 + s * k * (j * 7.67 * 1.0 + (2.2 - j * .2) * 0)
def hlight(k, n=16):
    """The ceiling lamps: n of 16 on, strength k."""
    for i, (t, a) in enumerate(X["hl"]): on = (i * 7) % 16 < n; t.hide_render = not on; a.data.energy = 1500 * k * on
    X["tube"].node_tree.nodes["Emission"].inputs[1].default_value = 14 * min(1, k * 1.2) + .02
def build_jets():
    c = coll("F117"); o = bake_glb("f117b", "f117m", c, 20.1, 1, floor=True); rig("f117", c, o); o = bpy.data.objects.new("f117n", o.data); coll("F117N").objects.link(o); rig("f117n", coll("F117N"), o)
    for n, p, r in (("nl", (6.3, 3.2, .1), (1, .05, .03)), ("nr", (-6.3, 3.2, .1), (.05, 1, .15)), ("nt", (0, 8.5, .5), (1, .95, .8))): q = sphere("f_" + n, p, .11, emit("fm_" + n, r, 60), coll("F117N"), 10, 6); q.parent = X["f117n"]
    c = coll("A12"); o = bake_glb("sr71", "a12m", c, 32.7, 0, lambda q: q.name.startswith("Object_34"), True); X["a12o"] = o; rig("a12", c, o); q = bpy.data.objects.new("a12fm", o.data.copy()); coll("A12F").objects.link(q); print("gear", drop_parts(q, lambda lo, hi: hi[2] < 2.35 and lo[2] < 1.9 and hi[0] - lo[0] < 4.5)); rig("a12f", coll("A12F"), q); q.location = (0, 0, -3.2)
    c = coll("MIG"); rig("mig", c, bake_glb("mig21", "migm", c, 15.1, 1, floor=True))
    c = coll("U2"); o = bake_glb("u2", "u2m", c, 24.4, 0, lambda q: q.name.startswith(("kabina01", "KABINA01", "cmj", "KRESLO", "PRIBOR"))); n = drop_parts(o, lambda lo, hi: 2.0 < abs((lo[0] + hi[0]) / 2) < 6.2 and hi[0] - lo[0] < 1.6 and hi[1] - lo[1] > 3.0); print("u2 pods", n); X["silver"] = silver(); X["silver"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = .72; gl = ("KABINA", "cmj", "KRESLO", "PRIBOR"); u2 = o
    for i, m in enumerate(o.data.materials):
        if m and not any(m.name.startswith(g) or m.name.startswith(g.lower()) for g in gl): o.data.materials[i] = X["silver"]
        elif m: o.data.materials[i] = flat("canopy", (.012, .016, .022), .06)
    rig("u2", c, o); c = coll("CONNY"); rig("conny", c, bake_glb("conny", "connym", c, 37.5, 0, lambda q: q.name.startswith("kabina"))); c = coll("BEECH"); rig("beech", c, bake_glb("beech", "beechm", c, 7.7, 1)); c = coll("SAT"); rig("sat", c, bake_glb("sat", "satm", c, 9, 0))
    c = coll("BUL"); o = bake_glb("bullet", "bulm", c, 1, 2); rig("bullet", c, o)
# ---------------------------------------------------------------- saucers
def saucer(key, name, cl, dia, mat=None, sub=0, cut=None):
    o = bake_glb(key, name, cl, dia, 0, floor=True)
    if cut: drop_parts(o, cut)
    if mat: o.data.materials.clear(); o.data.materials.append(mat); [setattr(p, "material_index", 0) for p in o.data.polygons]
    if sub: md = o.modifiers.new("s", "SUBSURF"); md.levels = md.render_levels = sub; [setattr(p, "use_smooth", True) for p in o.data.polygons]
    return o
def build_ufos():
    br = X["ufom"] = silver("ufom", .27, (.62, .63, .65), .2); dk = silver("ufod", .32, (.30, .32, .35), .2); c = coll("UFOS"); src = [saucer("ufo1", "sa", c, 10.5, br), saucer("ufo2", "sb", c, 9.5), saucer("ufo3", "sc", c, 10.8, dk)]; X["saucers"] = []
    for i in range(9): s = src[(0, 2, 1, 1, 0, 2, 2, 1, 0)[i]]; o = dup(s, "suf%d" % i, c, ((i % 3 - 1) * 13.5, (i // 3 - 1) * 15 + 3, 1.3), (0, 0, i * .7)); X["saucers"].append(o); [cyl(f"su_l{i}{k}", ((i % 3 - 1) * 13.5 + 1.9 * math.cos(k * 2.094), (i // 3 - 1) * 15 + 3 + 1.9 * math.sin(k * 2.094), 0), ((i % 3 - 1) * 13.5 + 1.5 * math.cos(k * 2.094), (i // 3 - 1) * 15 + 3 + 1.5 * math.sin(k * 2.094), 1.9), .07, X["steel"], c, 10) for k in range(3)]
    for s in src: s.hide_render = True; s.location = (0, 0, -500)
    c = coll("UFO1"); o = saucer("ufo1", "sky_ufo", c, 11, br); rig("ufo", c, o)
# ---------------------------------------------------------------- the lab people imagine
def build_lab(c):
    fl = pbr("lfl", "concrete_floor_worn_001", 3.0, (.34, .38, .38), .28); wl = pbr("lwl", "concrete_wall_008", 3.0, (.34, .40, .40)); mt = pbr("lmt", "metal_plate_02", 1.2, (.42, .44, .46), .8); st = X["steel"]
    box("l_f", (0, 9, -.05), (7.4, 24, .1), fl, c); box("l_c", (0, 9, 3.9), (7.4, 24, .1), wl, c); [box("l_w%d" % s, (s * 3.7, 9, 1.95), (.1, 24, 3.9), wl, c) for s in (-1, 1)]; box("l_b", (0, 21, 1.95), (7.4, .1, 3.9), mt, c)
    for s in (-1, 1): [cyl(f"l_p{s}{i}", (s * (3.3 - .3 * i), -3, 3.55 + .05 * i), (s * (3.3 - .3 * i), 21, 3.55 + .05 * i), .07 + .03 * (i % 2), mt, c, 14) for i in range(4)]
    for y in range(-2, 21, 3): beam(f"l_r{y}", (-3.65, y, 3.7), (3.65, y, 3.7), .25, .15, st, c)
    g = glass("tankg", (.93, 1, .97), .0, 1.06); X["tl"] = []; liq = bpy.data.materials.new("liq"); liq.use_nodes = True; N, L = nodes(liq); N.remove(N["Principled BSDF"]); t, e = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeEmission"); t.inputs[0].default_value = (.86, .96, .93, 1); e.inputs[0].default_value = (.10, .48, .42, 1); e.inputs[1].default_value = .035; a = N.new("ShaderNodeAddShader"); L.new(t.outputs[0], a.inputs[0]); L.new(e.outputs[0], a.inputs[1]); L.new(a.outputs[0], N["Material Output"].inputs["Surface"])
    who = [("grey1", 1.75, 2), ("crawl", 1.15, 2), ("grey3", 1.65, 2), ("worm", 1.3, 2), ("void", 1.5, 2), ("grey1", 1.55, 2), ("insect", 0, 0), ("grey3", 1.7, 2)]; src = {}; pal = emit("lampg", (.74, 1, .93), 9); bub = glass("bub", (1, 1, 1), 0, 1.2)
    for i in range(8):
        s, y = (-1 if i % 2 == 0 else 1), 1.2 + (i // 2) * 4.4 + (1.2 if i % 2 else 0); x = s * 2.35; r = .78; zb, zt = .55, 3.0
        for z0, z1, rr in ((0, .38, 1.02), (.38, .55, .90), (zt, zt + .16, .90), (zt + .16, 3.45, 1.0)): o = cyl(f"t{i}_{z0}", (x, y, z0), (x, y, z1), rr, mt, c, 48); b = o.modifiers.new("b", "BEVEL"); b.width = .025; b.segments = 2; b.limit_method = "ANGLE"
        for k in range(10): a_ = k * .628; cyl(f"t{i}b{k}", (x + .96 * math.cos(a_), y + .96 * math.sin(a_), .36), (x + .96 * math.cos(a_), y + .96 * math.sin(a_), .43), .035, st, c, 8)
        cyl(f"t{i}g", (x, y, zb), (x, y, zt), r, liq, c, 64, cap=False); cyl(f"t{i}r", (x, y, zt - .02), (x, y, zt), r * .8, pal, c, 32); cyl(f"t{i}r2", (x, y, zb), (x, y, zb + .02), r * .8, pal, c, 32)
        gls = cyl(f"t{i}o", (x, y, zb), (x, y, zt), r + .02, X.setdefault("shell", shell()), c, 64, cap=False); X["tl"].append(point_light(f"t{i}l", (x - s * .3, y, 2.75), 34, (.74, 1, .94), c, .25)); X["tl"].append(point_light(f"t{i}m", (x - s * .2, y - .2, .8), 14, (.68, 1, .92), c, .2))
        kx, h, ax = who[i]
        if h:
            if kx not in src: q = src[kx] = bake_glb(kx, "al_" + kx, c, h, 2); q.hide_render = True; q.location = (0, 0, -60); skin(q, kx)
            o = dup(src[kx], f"alien{i}", c, (x, y, 1.72)); d = max(o.dimensions.x, o.dimensions.y); k = min(1, 1.36 / max(d, .01)); o.scale = (k,) * 3; o["z"] = 1.72; o["a"] = {"grey1": 180, "grey3": 0}.get(kx, 25 * i) + (90 if s < 0 else -90) * (0 if kx in ("grey1", "grey3") else 1); X.setdefault("aliens", []).append(o)
    g_ = random.Random(4); bb = sphere("bubs", (0, 0, -50), .016, bub, c, 10, 6); X["bubI"] = Inst("bubI", bb, 240, c); X["bubP"] = [(i % 8, g_.uniform(0, 6.28), g_.uniform(.1, .7), g_.random(), g_.uniform(.18, .4), g_.uniform(.4, 1.4)) for i in range(240)]; X["tpos"] = [((-1 if i % 2 == 0 else 1) * 2.35, 1.2 + (i // 2) * 4.4 + (1.2 if i % 2 else 0)) for i in range(8)]
    for y in (0, 7, 14): area_light(f"l_a{y}", (0, y, 3.75), (0, y, 0), 1.2, 22, (.75, .9, 1), c, sy=.3); box(f"l_ab{y}", (0, y, 3.8), (1.2, .3, .05), emit("lab_strip", (.75, .92, 1), 3) if y == 0 else bpy.data.materials["lab_strip"], c)
def shell():
    m = bpy.data.materials.new("shell"); m.use_nodes = True; N, L = nodes(m); N.remove(N["Principled BSDF"]); t, g, f, x = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeBsdfGlossy"), N.new("ShaderNodeFresnel"), N.new("ShaderNodeMixShader"); g.inputs["Roughness"].default_value = .03; f.inputs[0].default_value = 1.35; L.new(mth(N, L, "MULTIPLY", f.outputs[0], .8), x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2]); L.new(x.outputs[0], N["Material Output"].inputs["Surface"]); return m
def skin(o, k):
    """Wet skin under the same pale light, whatever colour the model came in."""
    for m in o.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m and m.use_nodes else None
        if not b: continue
        N, L = nodes(m); b.inputs["Metallic"].default_value = 0; [L.remove(l) for l in list(b.inputs["Metallic"].links)]; [L.remove(l) for l in list(b.inputs["Roughness"].links)]; b.inputs["Roughness"].default_value = .32
        if b.inputs["Base Color"].links and k in ("grey3", "crawl", "grey1"): s = b.inputs["Base Color"].links[0].from_socket; h = N.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = {"grey3": .12, "crawl": .35, "grey1": .45}[k]; h.inputs["Value"].default_value = {"grey3": .85, "crawl": .85, "grey1": 1.5}[k]; L.new(s, h.inputs["Color"]); L.new(h.outputs[0], b.inputs["Base Color"])
def lab_at(t, k=1.0):
    for i, o in enumerate(X["aliens"]): o.location.z = o["z"] + .035 * math.sin(t * .7 + i * 1.7); o.rotation_euler = (math.radians(1.5 * math.sin(t * .5 + i)), 0, math.radians(o["a"] + 7 * math.sin(t * .33 + i * 2.1)))
    for i, l in enumerate(X["tl"]): l.data.energy = (34 if i % 2 == 0 else 14) * k * (1 if i // 2 != 3 else .35 + .65 * (noise.noise(V((t * 7, 3, 0))) > -.15))
    p, s = [], []
    for j, a, r, u, v, z in X["bubP"]: q = (u + t * v / 2.45) % 1; x, y = X["tpos"][j]; p.append((x + r * math.cos(a) * .9 + .02 * math.sin(t * 5 + a * 9), y + r * math.sin(a) * .9, .56 + 2.43 * q)); s.append((z,) * 3)
    X["bubI"].set(p, None, s)
