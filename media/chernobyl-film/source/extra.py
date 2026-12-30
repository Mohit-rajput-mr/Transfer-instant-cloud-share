# Things that come and go: helicopters, steel box parts, drill, rain, arch, dust, meter, rifle, trolley.
from ruin import *
import cut as CU
from cut import merged, tube, bend, CT
from site_ import ST, Plume, smoke_mat, fog
from room import RM, spot, aimlight
X = {}
def G_(k): return os.path.join(ROOT, "sculpt", k + ".glb")
def build_heli(c):
    b = glb_mesh(G_("mi6"), "mi6b", c, keep=lambda o: o.name.startswith("mi6")); r = glb_mesh(G_("mi6"), "mi6r", c, keep=lambda o: o.name.startswith("rotor")); dk = flat("hdk", (.16, .19, .13), .5); quick(dk, (.05, .06, .04)); X["heli"] = []
    for o in (b, r): o.data.materials.clear(); o.data.materials.append(dk); [setattr(p, "material_index", 0) for p in o.data.polygons]
    dm, fac = glow_mat("hdisc", (.05, .055, .06), 1); fac.default_value = .22
    for i in range(3): e = bpy.data.objects.new("helie%d" % i, None); c.objects.link(e); q = dup(b, "hb%d" % i, c); w = dup(r, "hr%d" % i, c); d = cyl("hd%d" % i, (0, 0, 7.2), (0, 0, 7.22), 17.4, dm, c, 64); [setattr(z, "parent", e) for z in (q, w, d)]; X["heli"].append((e, w))
    b.hide_render = r.hide_render = True; X["sand"] = Plume("sandp", 70, smoke_mat("sandm", (.42, .34, .24)), c, 7); X["sandm"] = bpy.data.materials["sandm"]; X["gm"] = rock("sbag", flat("sbg", (.36, .29, .20), .9), c, 4, 2); X["gm"].hide_render = True; X["bags"] = [dup(X["gm"], "bag%d" % i, c, s=.9) for i in range(24)]
def joker(c):
    z = np.load(os.path.join(ROOT, "sculpt", "joker.npz")); v = z["v"].astype(np.float32) / 2000; f = z["f"]; me = bpy.data.meshes.new("joker"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3)); used = sorted(set(z["m"].tolist())); ix = {m: i for i, m in enumerate(used)}
    for m in used: n = str(z["names"][m]); r = [float(q) for q in z["rgb"][m]]; me.materials.append(flat("jk_" + n, tuple(min(.8, q) for q in r), .35 if "Steel" in n or "Bronze" in n else .55, .8 if "Steel" in n or "Bronze" in n else 0))
    me.polygons.foreach_set("material_index", np.array([ix[q] for q in z["m"].tolist()], np.int32)); me.update(calc_edges=True); o = bpy.data.objects.new("joker", me); c.objects.link(o); return o
def heli(i, p, yaw, t, bank=0.0): e, w = X["heli"][i]; e.location = p; e.rotation_euler = (math.radians(bank), math.radians(3), math.radians(yaw)); w.rotation_euler = (0, 0, t * 11 + i)
class Shards:
    """Broken pieces that fly on their true curve and stop on the ground they reach."""
    def __init__(s, name, src, n, cl, seed): s.I = Inst(name, src, n, cl); s.n = n; s.r = np.random.RandomState(seed)
    def aim(s, src, v0, v1, up, s0, s1, floor, spread=1.0): r = s.r; n = s.n; a = r.rand(n) * 6.283; q = r.uniform(v0, v1, n); s.p = np.array(src) + r.normal(0, spread, (n, 3)); s.v = np.stack([np.cos(a) * q * .6, np.sin(a) * q * .6, r.uniform(up * .35, up, n)], 1); s.w = r.normal(0, 5, (n, 3)); s.s = s0 * (s1 / s0) ** (r.rand(n) ** 2); s.f = floor; return s
    def at(s, t):
        t = max(0.0, t); k = 1 - np.exp(-t * .25); p = s.p + s.v * (k / .25) + np.array([0, 0, -4.9]) * t * t; ok = p[:, 2] < s.f; p[ok, 2] = s.f; z = s.s[:, None] * np.ones((1, 3)) * (t > 0); s.I.set(p, s.w * min(t, 6), z)
def build_map_extra():
    c = coll("CUTF"); g = random.Random(2); hot = flat("shot", (.02, .02, .022), .7); con = bpy.data.materials["cc2"]
    X["mapsh"] = Shards("mapsh", rock("mshr", con, c, 21, 2), 700, c, 3).aim((0, 6, 36), 4, 26, 34, .12, .9, -500, 3); X["maps2"] = Shards("maps2", rock("mshr2", hot, c, 22, 2), 500, c, 4).aim((0, 4, 30), 2, 15, 30, .10, .35, -500, 3); X["mpl"] = Plume("mpl", 60, smoke_mat("mplm", (.07, .06, .055)), c, 11); X["mph"] = Plume("mph", 40, smoke_mat("mphm", (.12, .06, .03), 2.2), c, 12); X["mfire"] = point_light("mfire", (0, 2, 34), 0, (1, .36, .10), c, 3)
    # drill and periscope: a steel tube through the shaft wall, with a lamp in its head
    c = coll("CUTD"); st = bpy.data.materials["cst"]; X["drill"] = [cyl("dtube", (0, 1.6, 0), (11, 1.6, 0), .11, st, c, 24), cyl("dhead", (-.35, 1.6, 0), (0, 1.6, 0), .15, flat("dhd", (.55, .35, .05), .4, .3), c, 24)]; [setattr(o, "location", (0, 0, 0)) or None for o in ()]; X["dl"] = spot("dlamp", (0, 1.6, 0), (-5, 3, 2), 0, 62, c, .6, .1); box("rig", (17.6, 1.6, 14.7), (1.6, .8, 1.4), flat("rigm", (.45, .30, .05), .5, .2), c, .05); [cyl("rigl", (17.6, 1.6, 15.2), (17.6 + dx, 1.6, 18.3), .05, st, c, 10) for dx in (-.4, .4)]; box("rigt", (17.6, 1.6, 18.1), (1.3, .5, .5), bpy.data.materials["rigm"], c, .04)
    # rain, and the drops that come through the old roof
    c = coll("CUTR"); wm = emit("rainm", (.55, .72, .95), .9); s = cyl("rdrop", (0, 0, 0), (0, 0, 1), .018, wm, c, 5); X["rain"] = Inst("rain", s, 1500, c); r = np.random.RandomState(6); X["rr"] = r.rand(1500, 4); X["drip"] = Inst("dripi", s, 240, c); X["dr"] = r.rand(240, 4)
    # the arch of 2016, seen in section: two curved skins with a web of tubes between them; it slides in along y
    c = coll("ARCH"); e = X["arch"] = bpy.data.objects.new("archE", None); c.objects.link(e); tm = flat("archt", (.55, .58, .60), .4, .6); sk_ = flat("archs", (.60, .63, .65), .5, .12); quick(tm, (.3, .3, .32)); quick(sk_, (.22, .24, .25)); f = lambda a, k: (128 * k * math.cos(a) * (1 - .10 * math.sin(a) ** 4), 104 * k * math.sin(a) ** .82 if math.sin(a) > 0 else 0); A = np.linspace(0, math.pi, 41); P = []
    for y in (0, 24, 48, 72, 96, 120):
        o_, i_ = [f(a, 1.0) for a in A], [f(a, .90) for a in A]; P += [tube([(x, y, z) for x, z in o_], .55, 8), tube([(x, y, z) for x, z in i_], .55, 8)] + [tube([(*(o_[j] if j % 2 else i_[j])[:1], y, (o_[j] if j % 2 else i_[j])[1]), (*(i_[j + 1] if j % 2 else o_[j + 1])[:1], y, (i_[j + 1] if j % 2 else o_[j + 1])[1])], .26, 6) for j in range(40)]
    o = merged("archf", P, tm, c); o.parent = e
    se = merged("archs_", [tube([(f(q, 1.008)[0], y, f(q, 1.008)[1]) for q in np.linspace(.02, math.pi - .02, 61)], .10, 5) for y in np.arange(2, 120, 3.9)] + [tube([(f(q, 1.008)[0], .3, f(q, 1.008)[1]), (f(q, 1.008)[0], 120, f(q, 1.008)[1])], .07, 5) for q in np.linspace(.06, math.pi - .06, 27)], flat("archsm", (.24, .26, .28), .5, .3), c); se.parent = e
    for k, nm in ((1.006, "ao"), (.894, "ai")): vs = [(f(a, k)[0], y, f(a, k)[1]) for y in (.3, 120) for a in A]; q = mesh_obj(nm, vs, [(j, j + 1, 41 + j + 1, 41 + j) for j in range(40)], sk_, c, True); q.parent = e
    X["archl"] = area_light("archl", (0, 30, 92), (0, 20, 0), 60, 0, (.9, .95, 1), c)
    # February 2025: the drone, the hole it tears, the cover over the hole
    c = coll("ADR"); dk = flat("drb", (.42, .43, .44), .5); q = mesh_obj("drone", [(1.75, 0, 0), (-1.2, 1.25, 0), (-1.2, -1.25, 0), (1.5, 0, .16), (-1.1, .30, .20), (-1.1, -.30, .20), (1.5, 0, -.14), (-1.1, .30, -.18), (-1.1, -.30, -.18), (-1.75, .20, 0), (-1.75, -.20, 0)], [(0, 1, 3), (0, 3, 2), (1, 4, 3), (3, 4, 5), (3, 5, 2), (0, 6, 1), (0, 2, 6), (1, 6, 7), (6, 8, 7), (6, 2, 8), (4, 9, 5), (9, 10, 5), (7, 8, 9), (8, 10, 9), (4, 1, 7), (4, 7, 9), (5, 8, 2), (5, 10, 8)], dk, c); e = X["drn"] = bpy.data.objects.new("drnE", None); e.scale = (1.7,) * 3; c.objects.link(e); q.parent = e; [setattr(box("drf", (-1.15, y, .28), (.5, .03, .62), dk, c, .01), "parent", e) for y in (1.22, -1.22)]; pr = cyl("drp", (-1.80, 0, 0), (-1.83, 0, 0), .55, bpy.data.materials.get("rotorblur") or glass("drpg", (.2, .2, .2), .4), c, 32); pr.parent = e
    a0 = 1.12; g = random.Random(8); P0 = V((f(a0, 1.012)[0], 40, f(a0, 1.012)[1])); T_ = (V((f(a0 + .02, 1.012)[0], 40, f(a0 + .02, 1.012)[1])) - P0).normalized(); N_ = V((-T_.z, 0, T_.x)); N_ = N_ if N_.z > 0 else -N_; Y_ = V((0, 1, 0)); X["hit"] = (P0, N_, T_)
    def blot(nm, r, up, mat, rough): return mesh_obj(nm, [P0 + N_ * up] + [P0 + N_ * (up - .004 * r * r * abs(math.cos(6.2832 * i / 40)) ** 2) + (T_ * math.cos(6.2832 * i / 40) + Y_ * math.sin(6.2832 * i / 40)) * r * (1 + rough * g.uniform(-1, 1)) for i in range(40)], [(0, 1 + i, 1 + (i + 1) % 40) for i in range(40)], mat, c)
    X["hole"] = [blot("hsoot", 6.2, .10, flat("hsm", (.035, .032, .03), .95), .30), blot("hhole", 3.3, .22, flat("hhm", (.002, .002, .002), 1), .24)]; X["cover"] = blot("hcov", 7.4, .55, flat("hcm", (.62, .64, .64), .5, .2), .0); X["hfire"] = point_light("hfire", P0 + N_ * 5, 0, (1, .45, .14), c, 2); X["hpl"] = Plume("hpl", 34, smoke_mat("hplm", (.10, .095, .09)), c, 41); X["hph"] = Plume("hph", 22, smoke_mat("hphm", (.12, .06, .03), 2.4), c, 42)
    # neutrons: short blue streaks that leave the sand of room 305
    c = coll("NEU"); X["neu"] = Inst("neu", cyl("neus", (0, 0, 0), (0, 0, 1), .011, emit("neum", (.10, .38, 1), 3.2), c, 5), 260, c); X["nr"] = np.random.RandomState(12).rand(260, 7)
def neutrons(t, n):
    """n = how many are in the air; each flies straight out of the sand and fades."""
    r = X["nr"]; q = (r[:, 0] + t * (.7 + .5 * r[:, 1])) % 1; k = np.floor(r[:, 0] + t * (.7 + .5 * r[:, 1])); x0 = -5 + 13 * ((r[:, 2] + k * .618) % 1); y0 = 2.0 + 2.2 * ((r[:, 3] + k * .37) % 1); a = 6.2832 * ((r[:, 4] + k * .29) % 1); b = .25 + 1.1 * ((r[:, 5] + k * .71) % 1); d = np.stack([np.cos(a) * np.cos(b), np.sin(a) * np.cos(b) * .5, np.sin(b)], 1); p = np.stack([x0, y0, np.full(len(q), 9.55)], 1) + d * (q * 3.4)[:, None]; l = (.55 * np.sin(np.pi * q)) * (np.arange(len(q)) < n); w = l > 0
    X["neu"].set(p, np.stack([-np.arcsin(np.clip(d[:, 1], -1, 1)), np.arctan2(d[:, 0], d[:, 2]), np.zeros(len(q))], 1), np.stack([w * 1.0, w * 1.0, l], 1))
def drone_at(t, t0):
    """The drone flies in and hits at t0; fire, smoke, a hole that stays."""
    P0, N_, T_ = X["hit"]; d = V((-.80, .42, -.36)).normalized(); e = X["drn"]; q = t - t0; e.location = P0 + d * 34 * min(q, 0); e.rotation_mode = "QUATERNION"; e.rotation_quaternion = d.to_track_quat("X", "Z"); [setattr(o, "hide_render", q >= 0) for o in e.children]; [setattr(o, "hide_render", q < 0) for o in X["hole"]]; X["hfire"].data.energy = 60000 * math.exp(-q * 2.2) + 2500 if q >= 0 else 0
    setv(bpy.data.materials["hplm"], "t", t * .25); setv(bpy.data.materials["hphm"], "t", t * .5); setv(bpy.data.materials["hplm"], "amt", .7); setv(bpy.data.materials["hphm"], "amt", .9 * math.exp(-max(0, q) * .55)); X["hpl"].at(t, P0 + N_ * 2, (3, 0, 9), 6.5, 2.0, 9, .16, (6, 0, 0), t0); X["hph"].at(t, P0 + N_ * 1, N_ * 9, 1.5, 1.6, 6.5, .3, (0, 0, 0), t0)
def rain_at(t, k=1.0, drips=1.0):
    r = X["rr"]; z = 100 - ((r[:, 2] + t * 1.15) % 1) * 101; p = np.stack([r[:, 0] * 150 - 75, r[:, 1] * 40 - 14, z], 1); x = np.abs(p[:, 0]); roof = np.where(x < 14.6, 58.8, np.where(x < 30, 54 - (x - 14.6) * .8, np.where(x < 38, 41.2, 0))); ok = (p[:, 2] > roof) | (p[:, 1] < -.5); X["rain"].set(p, None, np.stack([ok * 1.0, ok * 1.0, ok * 1.5], 1) * k)
    r = X["dr"]; u = (r[:, 2] + t * .55) % 1; x = (r[:, 0] - .5) * 22; fl = np.where(np.abs(x) < 8.5, 10.2, 37.5); z = 57.8 - u * u * 48; ok = z > fl; X["drip"].set(np.stack([x, r[:, 1] * 7 + .2, z], 1), None, np.stack([ok * 1.4, ok * 1.4, ok * (.25 + u * .7)], 1) * drips)
def build_room_extra():
    c = coll("RGUN"); o = fit(glb_mesh(A("glb", "akm.glb"), "akm", c), .88, 1, False); X["akm"] = o; X["mz"] = point_light("mz", (0, 0, 0), 0, (1, .72, .36), c, .03); fm, fac = glow_mat("mzf", (1, .62, .22), 26); N, L = nodes(fm); g = N.new("ShaderNodeLayerWeight"); g.inputs[0].default_value = .3; L.new(mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", 1.0, g.outputs["Facing"], cl=True), .8), fac); g_ = random.Random(5); vs, fs = [], []
    for i in range(11):      # tongues of fire: a few long ones forward, short ones around
        q = 6.2832 * i / 10; fw = i == 10; ax = V((math.cos(q), math.sin(q), .9)).normalized() if not fw else V((0, 0, 1)); L_ = 1.7 if fw else g_.uniform(.35, 1.0); u_ = ax.orthogonal().normalized(); w_ = ax.cross(u_); b0 = len(vs); vs += [V((0, 0, 0))] + [ax * L_ * .38 + (u_ * math.cos(6.2832 * j / 10) + w_ * math.sin(6.2832 * j / 10)) * (.22 if fw else .13) for j in range(10)] + [ax * L_]; fs += [(b0, b0 + 1 + (j + 1) % 10, b0 + 1 + j) for j in range(10)] + [(b0 + 11, b0 + 1 + j, b0 + 1 + (j + 1) % 10) for j in range(10)]
    X["mzf"] = mesh_obj("mzfs", vs, fs, fm, c, True)
    X["chp"] = Shards("chp", bpy.data.objects["crumb"], 260, c, 5).aim((.15, -.95, .75), .5, 3.4, 2.6, .004, .024, .008, .03); X["chd"] = Plume("chd", 14, smoke_mat("chdm", (.20, .18, .15)), c, 8)
    c = coll("RBOT"); r = joker(c); X["bot"] = bpy.data.objects.new("botE", None); c.objects.link(X["bot"]); r.parent = X["bot"]; st = bpy.data.materials["rr"]; X["bit"] = cyl("bit", (0, 0, 0), (0, .55, 0), .022, flat("bitm", (.6, .6, .6), .25, 1), c, 20); hx = [(.030 * math.cos(q), q * .55 / 40, .030 * math.sin(q)) for q in np.arange(0, 40, .25)]; w = curve_tube("hx", hx, .008, bpy.data.materials["bitm"], c); w.parent = X["bit"]; X["mot"] = cyl("motr", (0, -.42, 0), (0, 0, 0), .085, flat("motm", (.45, .30, .04), .45, .2), c, 32); X["arm"] = cyl("arm_", (0, 0, 0), (0, 0, 1), .035, bpy.data.materials["bitm"], c, 20); X["mot"].parent = X["bit"]
    X["spk"] = Inst("spk", sphere("spks", (0, 0, 0), .0022, emit("spkm", (1, .62, .2), 60), c, 6, 4), 90, c); X["sr"] = np.random.RandomState(3).rand(90, 5)
    c = coll("RDUST"); X["dust"] = Inst("dust", sphere("dsts", (0, 0, 0), .0009, flat("dstm", (.42, .38, .32), .9), c, 6, 4), 2600, c); X["dur"] = np.random.RandomState(9).rand(2600, 5)
    c = coll("RMET"); build_meter(c)
def dust_at(t, k=1.0): r = X["dur"]; u = (r[:, 2] + t * .02 * (.4 + r[:, 3])) % 1; p = np.stack([-2.2 + 4.4 * r[:, 0] + .10 * np.sin(t * .5 + r[:, 3] * 40), -3.0 + 2.9 * r[:, 1] + .08 * np.cos(t * .4 + r[:, 4] * 40), .05 + 2.2 * u], 1); X["dust"].set(p, None, (.5 + 1.6 * r[:, 4:5] ** 3) * np.ones((1, 3)) * k)
def build_meter(c):
    """Our own field radiation meter: painted scale, moving needle, glass, steel case."""
    from PIL import Image, ImageDraw, ImageFont
    n = 1400; im = Image.new("RGB", (n, 900), (176, 166, 138)); d = ImageDraw.Draw(im); cx, cy = 700, 830; f = ImageFont.truetype(os.path.join(ROOT, "tfonts", "SpaceGrotesk.ttf"), 96); f.set_variation_by_axes([700]); d.arc([cx - 600, cy - 600, cx + 600, cy + 600], 208, 332, fill=(20, 20, 20), width=13); d.arc([cx - 575, cy - 575, cx + 575, cy + 575], 305, 332, fill=(190, 25, 18), width=26)
    for i in range(51):
        a = math.radians(208 + 124 * i / 50); L_ = 62 if i % 10 == 0 else 40 if i % 5 == 0 else 24; d.line([(cx + 600 * math.cos(a), cy + 600 * math.sin(a)), (cx + (600 - L_) * math.cos(a), cy + (600 - L_) * math.sin(a))], fill=(20, 20, 20), width=15 if i % 10 == 0 else 9)
        if i % 10 == 0: tx = str(i * 10); w = d.textlength(tx, font=f); d.text((cx + 672 * math.cos(a) - w / 2, cy + 672 * math.sin(a) - 40), tx, font=f, fill=(20, 20, 20))
    w = d.textlength("R/h", font=f); d.text((cx - w / 2, 470), "R/h", font=f, fill=(20, 20, 20)); m = img_mat("meterface", im, 0, .6); e = X["meter"] = bpy.data.objects.new("meterE", None); c.objects.link(e); q = mesh_obj("mface", [(-.07, 0, -.045), (.07, 0, -.045), (.07, 0, .045), (-.07, 0, .045)], [(0, 1, 2, 3)], m, c); u = q.data.uv_layers.new().data
    for i, z in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u[i].uv = z
    dr = pbr("mcase", "metal_plate_02", .35, (.20, .27, .19)); O = [q] + [box("mc", p, s, dr, c, .004) for p, s in (((0, .012, .055), (.17, .05, .022)), ((0, .012, -.062), (.17, .05, .036)), ((-.078, .012, 0), (.018, .05, .10)), ((.078, .012, 0), (.018, .05, .10)), ((0, .045, -.004), (.17, .07, .14)))]; kn = flat("mkn", (.015, .015, .016), .35); O += [cyl("kn", (x, -.030, -.062), (x, -.012, -.062), .013, kn, c, 28) for x in (-.05, .0, .05)]
    g = glass("mgl", (1, 1, 1), .02, 1.2); gl = box("mgls", (0, -.009, 0), (.142, .002, .092), g, c); gl.visible_shadow = False; O.append(gl); nd = X["needle"] = box("mnd", (0, 0, .028), (.0018, .0008, .062), flat("ndm", (.03, .01, .01), .4), c); nd.data.transform(Matrix.Translation(nd.location)); nd.location = (0, -.003, -.038); O.append(nd); [setattr(o, "parent", e) for o in O]
def needle(v): X["needle"].rotation_euler = (0, math.radians(-62 + 124 * clamp(v, -.02, 1.03)), 0)
