# "Why can't planes fly higher than 40,000 feet?" - 16:9, Blender (bpy, Cycles). Facts and sources: ../FACTS.md.
#   /tmp/bv/bin/python fly.py still t1,t2 [rs] [samples] · frames a b [rs] [samples] · serve <jobdir>
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
import sky as K, planes, air, jet, cabin, people
from planes import P, place, build_b787, build_rjet, build_concorde, build_u2, build_cockpit, cockpit
from air import *
from jet import engine_run, build_cutaway, J
from cabin import CB, build_cabin, build_barrel, build_door, build_elephants, cabin_people, masks, SEATS
from people import avatar, act, turn_head, H
STN += ["B787", "RJ", "CC", "U2", "CK", "SEC", "BOX", "BOX2", "WALL", "LINE", "CUTE", "CAB", "BAR", "DOOR", "SUIT", "RAD", "KID", "FLY", "TRAIL", "FROST"]
NOW = {"t": 0.0}; Q = {}
def lamp(name, p, rgb, e, r, cl, par):
    m, fac = glow_mat(name + "_m", rgb, e * 40); nodes(m)[1].new(valnode(m, "amt", 1.0), fac); o = sphere(name, p, r, m, cl, 32, 16); l = point_light(name + "_l", p, e * 14, rgb, cl, r); o.parent = par; l.parent = par; o.visible_shadow = False; return (o, m, l, e * 14)
def lamp_set(L_, k): setv(L_[1], "amt", clamp(k)); L_[2].data.energy = L_[3] * k; L_[0].hide_render = k <= .01
def build():
    reset_core(); c_ = bpy.context.scene.cycles; c_.diffuse_bounces = 2; c_.glossy_bounces = 2; c_.use_light_tree = False; make_camera(); Q["hdri"] = bpy.context.scene.world; K.build_sky(); sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 40; sc.view_settings.look = "AgX - Medium High Contrast"
    b = build_b787(coll("B787")); r = b["rig"]; o = b["body"]; o.shape_key_add(name="Basis"); k = o.shape_key_add(name="wide"); co = np.zeros(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3); y = co[:, 1]; w = np.clip((np.abs(y) - 3.1), 0, None); co[:, 1] = np.where(np.abs(y) > 3.1, np.sign(y) * (3.1 + w * 1.75), y); k.data.foreach_set("co", co.ravel()); Q["wide"] = k; Q["fan0"] = [f.location.copy() for f in b["fans"]]
    c = coll("TRAIL"); Q["trail"] = []
    for s in (1, -1): o = build_contrail("trail%d" % s, c, .5, 6.0, 900, -6); o.parent = r; o.location = (0, s * 9.8, -3.0); Q["trail"].append(o)
    j = build_rjet(coll("RJ")); c = bpy.data.collections["RJ"]; r = j["rig"]; Q["nav"] = [lamp("navr", (-3.0, 9.15, -.1), (1, .03, .02), 1.2, .07, c, r), lamp("navg", (-3.0, -9.15, -.1), (.04, 1, .25), 1.2, .07, c, r)]; Q["strobe"] = [lamp("st1", (-3.2, 9.2, -.05), (.9, .95, 1), 9, .035, c, r), lamp("st2", (-3.2, -9.2, -.05), (.9, .95, 1), 9, .035, c, r)]; Q["beacon"] = lamp("bcn", (-1.0, 0, 1.18), (1, .05, .03), 4, .07, c, r); Q["burn"] = []
    for s in (1, -1):
        m, fac = glow_mat("burn%d" % s, (1, .40, .10), 9.0); nodes(m)[1].new(valnode(m, "amt", 1.0), fac); d = cyl("burnd%d" % s, (-8.55, s * 1.62, .02), (-8.50, s * 1.62, .02), .30, m, c, 32); l = point_light("burnl%d" % s, (-9.0, s * 1.62, .02), 26, (1, .42, .12), c, .22); d.parent = r; l.parent = r; Q["burn"].append((d, m, l))
    build_concorde(coll("CC")); build_u2(coll("U2")); build_cockpit(coll("CK"))
    c = coll("SEC"); build_section(c); build_shock(c); Q["smoke"] = Smoke("smoke", c); area_light("s_key", (3, -9, 7), (0, 2, 0), 5, 900, (1, .96, .9), c); area_light("s_rim", (-7, 3, 3), (0, 3, 0), 3, 500, (.6, .8, 1), c)
    c = coll("BOX"); Q["box"] = glass_box("gb", (2, 2, 2), c); Q["pc"] = Pieces("pc", 420, c, .048, glow=.22); c = coll("BOX2"); Q["box2"] = glass_box("gb2", (2, 2, 2), c); Q["pc2"] = Pieces("pc2", 105, c, .048, seed=3, glow=.22); Q["box"].location = Q["box2"].location = (0, 0, 0)
    build_walls(coll("WALL")); build_line(coll("LINE")); Q["fly"] = Pieces("fp", 500, coll("FLY"), .05, glow=.6, seed=8); Q["fs"] = np.random.RandomState(5).rand(500, 4)
    c = coll("CUTE"); build_cutaway(c); area_light("jk", (4, -7, 6), (0, 0, 0), 4, 900, (1, .97, .92), c); area_light("jr", (-6, -5, -1), (0, 0, 0), 4, 420, (.6, .8, 1), c); area_light("ji", (.5, -4.5, -.8), (0, 0, 0), 2, 160, (1, .95, .9), c)
    c = coll("CAB"); n, m = "f_sit_chair_idle_neutral_01", "m_sit_chair_idle_look_around"; build_cabin(c, [("p4", 5, 2, -1, "m_sit_chair_idle_neutral_01"), ("p2", 5, 0, -1, m), ("p1", 4, 1, 1, n), ("p3", 7, 1, -1, n)]); Q["face"] = area_light("face", (0, 0, 0), (0, 0, 0), .5, 0, (1, .93, .85), c)
    m, fac = glow_mat("frost", (.9, .96, 1), .9); N, L = nodes(m); tc = N.new("ShaderNodeTexCoord"); vo = N.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 26; nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 60; nz.inputs["Detail"].default_value = 8; L.new(tc.outputs["Object"], vo.inputs["Vector"]); L.new(tc.outputs["Object"], nz.inputs["Vector"]); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0])
    rr = mth(N, L, "SQRT", mth(N, L, "ADD", mth(N, L, "POWER", mth(N, L, "DIVIDE", s.outputs[0], .118), 2.0), mth(N, L, "POWER", mth(N, L, "DIVIDE", s.outputs[2], .178), 2.0))); g = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", mth(N, L, "ADD", rr, valnode(m, "amt", 0.0)), 1.0), 3.0, cl=True); fr = mth(N, L, "ADD", mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", .10, vo.outputs["Distance"]), 7.0, cl=True), mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nz.outputs["Fac"], .42), 2.6, cl=True)); L.new(mth(N, L, "MULTIPLY", g, fr, cl=True), fac)
    Q["frost"] = (mesh_obj("frost", [(-.13, 0, -.19), (.13, 0, -.19), (.13, 0, .19), (-.13, 0, .19)], [(0, 1, 2, 3)], m, coll=coll("FROST")), m); Q["frost"][0].visible_shadow = False
    c = coll("BAR"); build_barrel(c); Q["bin"] = Pieces("bin", 380, c, .05, glow=.5, seed=2); g = np.random.RandomState(9); a = g.rand(3000, 3) * 2 - 1; a = a[(a[:, 1] ** 2 + a[:, 2] ** 2 < .82)][:380]; Q["binp"] = a; area_light("bk", (6, -4, 4), (0, 0, 0), 4, 700, (1, .95, .88), c)
    c = coll("DOOR"); build_door(c); build_elephants(c); area_light("dk", (3, -7, 6), (1, 0, 1), 4, 1300, (1, .95, .9), c); area_light("dk2", (5, 5, 3), (1, 0, 1), 3, 500, (.7, .85, 1), c); area_light("dk3", (-5, -3, 3), (0, 0, 1), 3, 380, (1, .97, .92), c); cm = flat("dflm", (.20, .22, .25), .32, .2); cyl("dfl", (1.8, 0, -.35), (1.8, 0, 0), 6.2, cm, c, 160); cyl("dfl2", (1.8, 0, -.30), (1.8, 0, -.10), 6.24, emit("dfle", (.35, .7, 1), 2.5), c, 160)
    am = flat("arr", (.01, .16, .95), .3); am.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (.01, .16, 1, 1); am.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.6; Q["darr"] = []
    for y in (-.32, .0, .32):
        for z in (.45, 1.0, 1.55): e = bpy.data.objects.new("da", None); c.objects.link(e); a = cyl("das", (-.62, 0, 0), (-.20, 0, 0), .05, am, c, 20); h = cyl("dah", (-.20, 0, 0), (0, 0, 0), .12, am, c, 24, r1=.001); a.parent = h.parent = e; e.location = (.95, y, z); Q["darr"].append(e)
    c = coll("SUIT"); o = glb_mesh(A("glb", "suit.glb"), "suit", c, mw=Matrix.Rotation(-math.pi / 2, 4, "Z")); v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); o.data.transform(Matrix.Translation(-V(((v[:, 0].min() + v[:, 0].max()) / 2, (v[:, 1].min() + v[:, 1].max()) / 2, 0)))); Q["suit"] = o; area_light("suk", (2.5, -3, 2.6), (0, 0, 1.4), 1.6, 170, (1, .95, .88), c); area_light("sur", (-2, 2.5, 2.2), (0, 0, 1.4), 1.2, 160, (.55, .75, 1), c)
    build_radar(coll("RAD")); c = coll("KID"); avatar("kid1", "kid", c, (0, 0, 0), 0); avatar("p2", "dad", c, (.62, .1, 0), 0); Q["ktr"] = build_contrail("ktr", c, 2.0, 26, 5200, -10); Q["ktr2"] = bpy.data.objects.new("ktr2", Q["ktr"].data); c.objects.link(Q["ktr2"]); q = bpy.data.objects.new("kplane", P["b787"]["body"].data); c.objects.link(q); Q["kp"] = q
    for m in bpy.data.materials: m.use_backface_culling = False
def build_radar(c):
    """The controller's scope: a dark glass screen, a sweep, and one small target that should not be so high."""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("RGB", (2048, 1280), (2, 7, 9)); d = ImageDraw.Draw(im); cx, cy = 1024, 640
    for r in range(130, 1300, 130): d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(10, 62, 52), width=3)
    for a in range(0, 360, 30): q = math.radians(a); d.line([(cx + 60 * math.cos(q), cy + 60 * math.sin(q)), (cx + 1300 * math.cos(q), cy + 1300 * math.sin(q))], fill=(7, 40, 35), width=2)
    g = random.Random(4); pts = [(200, 300), (520, 240), (900, 420), (1300, 330), (1800, 500)]; d.line(pts, fill=(24, 70, 100), width=3); d.line([(300, 1100), (760, 900), (1260, 980), (1900, 800)], fill=(24, 70, 100), width=3)
    for i in range(14): x, y = g.randrange(150, 1900), g.randrange(120, 1160); d.line([(x - 9, y), (x + 9, y)], fill=(40, 170, 120), width=4); d.line([(x, y - 9), (x, y + 9)], fill=(40, 170, 120), width=4); d.line([(x, y), (x + g.randrange(-50, 50), y + g.randrange(-50, 50))], fill=(24, 100, 80), width=2)
    x, y = 1130, 560; d.rectangle([x - 14, y - 14, x + 14, y + 14], outline=(255, 210, 90), width=5); d.line([(x + 14, y - 14), (x + 70, y - 70)], fill=(255, 210, 90), width=4); d.line([(x, y), (x - 40, y - 120)], fill=(200, 160, 70), width=3); f = ImageFont.truetype(os.path.join(ROOT, "tfonts", "SpaceGrotesk.ttf"), 58); d.text((x + 84, y - 150), "410", font=f, fill=(255, 214, 100))
    m = img_mat("scope", im, 3.2, .12); o = mesh_obj("scope", [(-.32, 0, -.2), (.32, 0, -.2), (.32, 0, .2), (-.32, 0, .2)], [(0, 1, 2, 3)], m, coll=c); u = o.data.uv_layers.new().data
    for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u[i].uv = q
    bz = flat("bezel", (.03, .032, .035), .4); [box("bz", p, s, bz, c, .006) for p, s in (((0, .01, .215), (.70, .05, .03)), ((0, .01, -.215), (.70, .05, .03)), ((-.335, .01, 0), (.03, .05, .46)), ((.335, .01, 0), (.03, .05, .46)))]; desk = flat("desk", (.05, .055, .06), .25); box("dsk", (0, -.35, -.27), (1.6, .8, .03), desk, c, .004)
    keys = flat("keys", (.09, .095, .10), .5); [box("ky", (-.24 + i * .032, -.30 - jn * .032, -.248), (.027, .027, .014), keys, c, .003) for i in range(16) for jn in range(4)]
    m2, fac = glow_mat("sweep", (.1, 1.0, .6), .5); N, L = nodes(m2); tc = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0]); an = mth(N, L, "FRACT", mth(N, L, "ADD", mth(N, L, "DIVIDE", mth(N, L, "ARCTAN2", s.outputs[2], s.outputs[0]), 2 * math.pi), valnode(m2, "mv"))); L.new(mth(N, L, "MULTIPLY", mth(N, L, "POWER", an, 9.0), .35, cl=True), fac); Q["sweep"] = m2; mesh_obj("sweepo", [(-.32, -.002, -.2), (.32, -.002, -.2), (.32, -.002, .2), (-.32, -.002, .2)], [(0, 1, 2, 3)], m2, coll=c); point_light("scl", (0, -.35, .1), .9, (.4, 1, .8), c, .2); area_light("sck", (.8, -.9, .8), (0, 0, 0), .5, 5, (1, .75, .5), c)
def hdri(*a, **k): bpy.context.scene.world = Q["hdri"]; K.SK["sun"].hide_render = True; world(*a, **k)
def EXP(v): bpy.context.scene.view_settings.exposure = v
def reset_state():
    show_only(); EXP(0.0); [t_.__setattr__("hide_render", True) for t_ in Q["trail"]]; Q["wide"].value = 0; [setattr(f, "location", p) for f, p in zip(P["b787"]["fans"], Q["fan0"])]; Q["fly"].off(); walls(0, 0); setv(AR["shock"][1], "amt", 0); Q["face"].data.energy = 0; CB["key"].data.energy = 150; mat_val(CB["led"], 3.0); mat_val(CB["led2"], 1.0); masks(0, 1e9); CB["barrel"].scale = (1, 1, 1); Q["bin"].off(); AR["line"][0].location = (0, 0, 0); setv(AR["line"][1], "amt", 1.0)
    for P_, *_ in CB["who"]: P_["body"].hide_render = False
    for e in Q["darr"]: e.hide_render = True; [setattr(x, "hide_render", True) for x in e.children]
    gl = P["rjet"]["glass"].node_tree.nodes["Principled BSDF"]; gl.inputs["Emission Color"].default_value = (1, .74, .45, 1); gl.inputs["Emission Strength"].default_value = 0
def hh(t, k=.004, f=.7): return V((noise.noise(V((t * f, 1.3, 0))), noise.noise(V((t * f * .9, 5.1, 0))), noise.noise(V((t * f * 1.1, 9.7, 0))))) * k
def lin(t, a, b, p0, p1, g0, g1=None, f0=40, f1=None, shake=0.0, dof=None, up=None, sf=.7):
    """An even move from a to b (keeps moving through the cut, no slow start)."""
    u = span(t, a, b); s = hh(t, shake, sf); p = V(p0).lerp(V(p1), u) + s; g = V(g0).lerp(V(g1 or g0), u) + s * .6; f = lerp(f0, f1 or f0, u); look_up(p, g, f, up) if up else look(p, g, f)
    if dof: W_["dof"] = dof
def seq(t, s0, s1, *shots):
    """shots: (start time, function(a, b)), first start = s0. Runs the one that is on."""
    st = [x[0] for x in shots] + [s1]
    for i, (a, fn) in enumerate(shots):
        if t < st[i + 1] or i == len(shots) - 1: fn(a, st[i + 1]); return
KMS = .22                                       # km flown per second of film (the real speed)
def sk(mood, az, t, h=8.0, **k): return K.sky(mood, az=az, move=((t - NOW["s0"] - 4) * KMS, 0), h=h, **k)
def air_past(t, n=300, span_=(70, 34, 22), v=60.0, c=(0, 0, 0), r=.05):
    """Pieces of air streaming past the airplane (toward -x)."""
    s = Q["fs"][:n]; X = c[0] + (((s[:, 0] - t * v / span_[0]) % 1.0) - .5) * span_[0]; Q["fly"].raw(np.stack([X, c[1] + (s[:, 1] - .5) * span_[1], c[2] + (s[:, 2] - .5) * span_[2]], 1), r)
def jetnight(t, burn=1.0, lights=1.0, cab=1.0):
    [lamp_set(l, lights) for l in Q["nav"]]; f = (t * .9) % 1.0; [lamp_set(l, lights * (1.0 if f < .05 or .13 < f < .18 else 0)) for l in Q["strobe"]]; lamp_set(Q["beacon"], lights * max(0, math.sin(t * 5.2)) ** 6)
    for d, m, l in Q["burn"]: k = burn * (1 + .10 * math.sin(t * 37)); setv(m, "amt", clamp(k)); l.data.energy = 26 * k; d.hide_render = k <= .01
    P["rjet"]["glass"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.7 * cab
def alt(ft, unit="FEET"): ov("alt", ft=round(float(ft)), t0=NOW["s0"], t1=NOW["s0"] + 1e4)
def rjet_at(t, pitch=2.0, roll=0.0, yaw=0.0, z=0.0): place("rjet", (0, 0, z), yaw, pitch, roll, t)
def b787(t, pitch=2.5, roll=0.0, yaw=0.0, p=(0, 0, 0), trail=0.0):
    place("b787", p, yaw, pitch, roll, t)
    for o in Q["trail"]: o.hide_render = trail <= 0; setv(o.data.materials[0], "amt", trail); setv(o.data.materials[0], "mv", t * 9.0)
def wing(t, al, k=0.0, speed=9.0, amt=1.0, skip=1, shock=0.0, mood="dusk", az=150, sun=.35, s=.55, yoff=0.0):
    show_only("SEC"); sk(mood, az, t, s=s, sun=sun); a = math.radians(al); air.section_pose(a); Q["smoke"].set(stalled(streams(a), t, k), t, speed, amt, skip, yoff); setv(AR["shock"][1], "amt", shock); setv(AR["shock"][1], "mv", t * 3)
def engine(t, a=1.0, power=1.0, mood="dusk", az=140): show_only("CUTE"); sk(mood, az, t, s=.50, sun=.35); engine_run(t, a, power)
def inside(t, az=-120, mood="day", s=1.0, hide=False): show_only("CAB"); sk(mood, az, t, s=s); cabin_people(t); [setattr(P_["body"], "hide_render", hide) for P_, *_ in CB["who"]]
def face(p, g, e=9): o = Q["face"]; o.location = p; o.rotation_euler = (V(g) - V(p)).to_track_quat("-Z", "Y").to_euler(); o.data.energy = e
exec(compile(open(os.path.join(ROOT, "shots.py")).read(), "shots.py", "exec"))
GROUPS.sort(key=lambda g: ORDER.index(g[0]))
exec(compile(open(os.path.join(ROOT, "run.py")).read(), "run.py", "exec"))
