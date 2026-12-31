# "The room under Chernobyl nobody can stay in" - 16:9, Blender (bpy, Cycles). Facts: ../FACTS.md · shots: ../STORYBOARD.md
#   /tmp/bv/bin/python chern.py still t1,t2 [rs] [samples] · frames a b [rs] [samples] · serve <jobdir>
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extra import *
from room import build_room
from sets2 import *
from cut import build_cut
from dose import *
from site_ import drop,  build_site, site_night, site_day, fog_col, flush
STN += ["SITE", "SITE0", "SITE1", "HELI", "CUTB", "CUT0", "CUT1", "CUT2", "CUT3", "CUTF", "CUTD", "CUTR", "NEU", "ADR", "CUTP", "ARCH", "ROOM", "RP", "RP2", "RGUN", "RBOT", "RDUST", "RMET", "RWAT", "FLOOD", "FP", "TUN", "TP", "TAB", "INS", "XR", "FILM", "STK", "AIR", "GAS", "SPD", "DNA", "MAR", "NUC", "BOIL", "TRB"]
NOW = {"t": 0.0}; Q = {}
CLOTH = (.86, .84, .76)
def person(key, name, cl, loc, rz, tint=CLOTH, mask=True, wet=False, dirt=.25):
    P = avatar(key, name, cl, loc, rz); redress(P, tint, dirt, wet=wet)
    if mask: mask_on(P, cl)
    return P
def pose(P, clip, t, **k):
    act(P, clip, t, **k)
    if "mask" in P: mask_tick(P)
def build():
    start(); sc = bpy.context.scene; build_site(); build_heli(coll("HELI")); B = build_cut(); build_ruin(B[3]); dress_lights(); build_map_extra(); build_dose(); r = coll("ROOM"); build_room(r); mk = load_mask(r); build_room_extra(); [f(coll(k)) for f, k in ((build_flood, "FLOOD"), (build_tunnel, "TUN"), (build_table, "TAB"), (build_inside, "INS"))]
    c = coll("RP"); Q["a"], Q["b"] = person("m1", "ra", c, (0, 0, 0), 0), person("m2", "rb", coll("RP2"), (0, 0, 0), 0, (.62, .58, .46)); t = Q["torch"] = fit(glb_mesh(A("glb", "torch.glb"), "torchA", c), .16, 1, False); t.hide_render = False
    c = coll("FP"); Q["f"] = [person(k, "f%d" % i, c, (0, 0, 0), 0, (.10, .11, .12), True, True, .1) for i, k in enumerate(("m1", "m2", "m1"))]
    c = coll("TP"); Q["m"] = [person(k, "t" + k, c, (0, 0, 0), 0, (.40, .35, .28), False, False, .6) for k in ("m2", "m1")]
    c = coll("CUTP"); Q["c"] = [person("doc", "cdoc", c, (0, 0, 0), 0, (1, 1, 1), False, False, 0), person("m2", "cm2", c, (0, 0, 0), 0, CLOTH, False), person("m1", "cm3", c, (0, 0, 0), 0, CLOTH, False)]
    [o.__setattr__("hide_render", o.hide_render) for o in ()]; W = TB["watch"]; e = Q["watch"] = bpy.data.objects.new("watchE", None); cw = coll("RWAT"); cw.objects.link(e)
    for o in TB["wparts"]: move_to(o, cw); o.parent = e
    for m in bpy.data.materials: m.use_backface_culling = False
def hand0(n):
    """Where the hand points in the scanned model (so that 0 really is 12 o'clock)."""
    if n not in Q.setdefault("h0", {}): v = max((q.co for q in TB["watch"][n].data.vertices), key=lambda c: math.hypot(c.x, c.z - .03)); Q["h0"][n] = math.atan2(v.x, v.z - .03)
    return Q["h0"][n]
def EXP(v): bpy.context.scene.view_settings.exposure = v
def stage(*n): show_only(*n)
def group(k): return lambda f: (GROUPS.append((k, lambda *a: (f(*a), flush()))), f)[1]
def w(k, word, n=0, frac=.5, d=-.12): return WW(k, word, n, frac) + d
def seq(t, s0, s1, *S):
    """Shots inside one line: (start, function(x0, x1))."""
    i = max([j for j, s in enumerate(S) if t >= s[0]] or [0]); S[i][1](S[i][0], S[i + 1][0] if i + 1 < len(S) else s1)
def cam(t, x, y, p0, p1, g0, g1=None, f0=40, f1=None, shake=0.0, sf=.5, lin_=.6):
    u = span(t, x, y); u = lerp(sm(u), u, lin_); p, g = V(p0).lerp(V(p1), u), V(g0).lerp(V(g1 or g0), u)
    if shake: p = p + shake * V((noise.noise(V((t * sf, 1, 0))), noise.noise(V((t * sf, 2, 0))), noise.noise(V((t * sf, 3, 0))))); g = g + shake * 1.3 * V((noise.noise(V((t * sf, 4, 0))), 0, noise.noise(V((t * sf, 5, 0)))))
    look(p, g, lerp(f0, f1 if f1 is not None else f0, u))
def dof(g, f=2.8): W_["dof"] = (V(g), f)
def MAP(t, keys, fov=34):
    """The cutaway, straight on.  keys = (time, x, z, height of the picture in metres)."""
    x, z, h = (herm([(k[0], (k[1], k[2], 0), 0, math.log(k[3])) for k in keys], t, 1).x, herm([(k[0], (k[1], k[2], 0), 0, 0) for k in keys], t, 1).y, math.exp(herm([(k[0], 0, 0, math.log(k[3])) for k in keys], t, 3)))
    look((x * .965, -h / (2 * math.tan(math.radians(fov / 2))), z + h * .05), (x, 0, z), fov); return x, z, h
def MAPS(t, keys, fov=34):
    """Like MAP, but the camera comes to rest at every key (no swing past it)."""
    i = max([0] + [j for j, k in enumerate(keys[:-1]) if t >= k[0]]); a, b = keys[i], keys[i + 1]; u = ease(t, a[0], b[0]); x, z, h = lerp(a[1], b[1], u), lerp(a[2], b[2], u), math.exp(lerp(math.log(a[3]), math.log(b[3]), u)); look((x * .965, -h / (2 * math.tan(math.radians(fov / 2))), z + h * .05), (x, 0, z), fov); return x, z, h
def cutset(t, *names, night=.05, key=1.0, power=0.0):
    stage("CUTB", *names); sky("kloofendal_overcast_puresky", 0, night, (.55, .72, 1)); lights_on(power); CT["key"].data.energy = 60000 * key; CT["front"].data.energy = 9000 * key; setv(CT["wm"], "t", t * .35); EXP(.25)
FOOT = V((.1, -.35, .75))
def room(t, *names, torch=None, e=900, rim=40, fill=25, ang=34, exp=.15):
    stage("ROOM", *names); sky("black"); EXP(exp); setv(RM["lava"], "sand", 0); RM["fill"].data.energy = fill; RM["rim"].data.energy = rim; RM["pop"].data.energy = 0; RM["flash"].data.energy = e; RM["flash"].data.spot_size = math.radians(ang)
    if torch: aimlight(RM["flash"], *torch)
def reset_state():
    for n in RTN(): o = bpy.data.objects[n]; o.delta_location = (0, 0, 0); o.hide_render = False
    if _S.st: [setattr(o, "hide_render", True) for o in _S.st.o]
    EXP(0.0); CT["E1"].location = (1.4, 0, 30.3); CT["E1"].rotation_euler = (0, math.radians(75), 0); bpy.data.objects["OR1"].location = (-.6, 0, 11.35); bpy.data.objects["OR1"].rotation_euler = (0, math.radians(4), 0); [setattr(bpy.data.objects[n], 'hide_render', False) for n in ('rb1', 'rb2', 'h305')]; CT['glow'][0].data.color = (1, .32, .06); set_run(1, 1); X["mfire"].data.energy = 0; setv(ST["smk"], "amt", .7); setv(ST["smh"], "amt", .7); X["archl"].data.energy = 0; water(1.0); X["dl"].data.energy = 0; setv(CT["core"], "amt", .0); [setattr(q, "hide_render", False) for q in RT]
def water(k):
    for o in CT["water"]: o.scale = (1, 1, max(.02, k))
RT = []
exec(open(os.path.join(ROOT, "shots.py")).read())
exec(open(os.path.join(ROOT, "shots2.py")).read())
exec(open(os.path.join(ROOT, "run.py")).read())
