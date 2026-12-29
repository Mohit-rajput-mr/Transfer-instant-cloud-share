# "What did a robot discover inside the Great Pyramid?" - 16:9, Blender (bpy, Cycles). Facts and sources: ../FACTS.md.
#   /tmp/bv/bin/python pyr.py still t1,t2 [rs] [samples] · frames a b [rs] [samples] · serve <jobdir>
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
import robot, stone, giza, rooms, cosmos
from robot import build_robot, pose_robot, pose_snake, gait, R as ROB
from stone import build_shaft, build_door, shaft_open, S as SH, YS, TS, YB, PINS, HOLE as HO, HW, HT
from giza import build_giza, build_desert, neighbours, build_cut, line_set, void_set, set_haze, G, XC, VOID, CAV, QS, SLOPE
from rooms import *
import ideas
from ideas import I, RUP, build_treasure, build_coffer, build_hall, build_ramp, build_cutparts, cut_reset, ramp_open, cbeam_at, kbeams, sled_at, ramp_mode, flicker
from cosmos import C, build_earth, Rain, shower, streak_src, aim_rot, plate_img, ER
STN += ["SH", "ROB", "Q", "T", "SEAL", "PLT", "L", "GZ", "CUT", "EARTH", "HAND", "RAINC", "RAING", "TRE", "COF", "HALL", "RAMP"]
NOW = {"t": 0.0}
UP = (0, 0.637, 0.771)                      # the shaft is modelled level; this camera 'up' gives back its true 39.6 degree climb
def build():
    reset_core(); make_camera(); sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 24; sc.view_settings.look = "AgX - Medium High Contrast"
    for f in ("qwantani_dusk_2_puresky.exr", "industrial_sunset_puresky.exr", "kloofendal_48d_partly_cloudy_puresky.exr"): bpy.data.images.load(A("hdri", f), check_existing=True)
    c = coll("ROB"); build_robot(c); pencil(coll("L"))
    c = coll("SH"); build_shaft(c); build_door(c); H["plug"] = cyl("plug", (HO[0], YS + 0.0002, HO[1]), (HO[0], YS + 0.05, HO[1]), 0.0103, bpy.data.materials["slab"], c, 48)
    H["fill"] = area_light("sh_fill", (1.1, YS - 1.2, 0.9), (0, YS - 1.6, 0.1), 0.7, 0.0, (0.80, 0.88, 1.0), c); H["in"] = point_light("sh_in", (-0.03, YS + TS + 0.03, 0.15), 0.0, (1, 0.95, 0.88), c, 0.004); H["rake"] = area_light("sh_rake", (0.09, YS - 0.10, 0.19), (0, YS, 0.12), 0.03, 0.0, (1, 0.93, 0.82), c)
    c = coll("Q"); build_queen(c); build_team(coll("T")); build_seal(coll("SEAL")); build_plates(coll("PLT")); H["qkey"] = area_light("qkey", (-1.5, 1.2, 2.6), (0, -2.6, 1.5), 0.6, 0.0, (1.0, 0.86, 0.68), c); H["a4"] = box("a4", (HOLE.x, -2.602, HOLE.z - 0.17), (0.21, 0.001, 0.297), flat("paper", (0.88, 0.88, 0.86), 0.85), coll("SEAL"))
    avatar("eng1", "a1", bpy.data.collections["T"], (-0.62, -1.75, 0), -60); avatar("eng2", "b1", bpy.data.collections["T"], (1.6, 0, 0), 0); avatar("eng3", "c1", bpy.data.collections["T"], (0.75, -1.9, 0), -60)
    c = coll("L"); build_lab(c); avatar("eng1", "a2", c, (1.45, 0.35, 0), -80); avatar("eng2", "b2", c, (-1.0, 1.0, 0), 10)
    c = coll("GZ"); m = build_giza(c); neighbours(c, m); build_desert(c); H["gsun"] = sun_light("gsun", (-0.62, 0.50, -0.42), 3.6, (1, 0.90, 0.76), c, 0.6)
    c = coll("CUT"); build_giza(c, west_only=True, name="cz"); build_desert(c, cut=True); build_cut(c); H["csun"] = sun_light("csun", (-0.70, 0.30, -0.55), 2.2, (1, 0.92, 0.82), c, 1.0)
    H["cones"] = []; im = lambda n, rgb: val_emit(n, rgb, 0.0, clear=True)
    for i, (p, w) in enumerate((((0, 1.5, 21.6), 5), ((0, -1.6, 21.6), 5), ((0, 128, 3), 7))):   # the lines of sight of the three detectors
        a = V((XC + 1.2, p[1], p[2])); b_ = V((XC + 1.2, *VOID)); d = (b_ - a); n = V((0, -d.z, d.y)).normalized(); e = b_ + d.normalized() * 4; mt = im("cone%d" % i, ((1.0, 0.55, 0.18), (0.35, 1.0, 0.55), (0.75, 0.55, 1.0))[i]); H["cones"].append((mesh_obj("cone%d" % i, [a, e + n * w * 1.6, e - n * w * 1.6], [(0, 1, 2)], mt, coll=c), mt)); H["cones"].append((sphere("det%d" % i, a, 0.55, emit("detm%d" % i, ((1.0, 0.55, 0.18), (0.35, 1.0, 0.55), (0.75, 0.55, 1.0))[i], 5), c), None))
    build_cutparts(c); build_treasure(coll("TRE")); build_ramp(coll("RAMP")); build_coffer(coll("COF")); build_hall(coll("HALL"))      # what the void could be
    build_earth(coll("EARTH")); st = streak_src("shw", bpy.data.collections["EARTH"], (0.16, 0.48, 1.0), 5.0); H["shw"] = Inst("shw_i", st, 420, bpy.data.collections["EARTH"]); H["shd"] = shower(3, 380); H["shl"] = point_light("shl", (0, 0, 0), 0, (0.6, 0.8, 1), bpy.data.collections["EARTH"], 0.1)
    H["rainc"] = Rain("rainc", 520, coll("RAINC"), s=3.0, seed=4); H["rainq"] = Rain("rainq", 60, coll("PLT"), s=2.6, seed=8); H["rainh"] = Rain("rainh", 40, coll("HAND"), s=4.5, seed=9)
    avatar("eng3", "hand", bpy.data.collections["HAND"], (150, 40, 0), 0); H["plm"] = pic_mat("plm", pil_img("pl0", plate_img(0.02)), 1.0, 0.4, 0.3); H["film"] = quad("film", 1.0, 1.0, H["plm"], bpy.data.collections["HAND"]); H["film"].location = (0, 0, -900); H["film_b"] = None
    for m in bpy.data.materials: m.use_backface_culling = False
def STNQ(n): bpy.data.collections[n].hide_render = False      # one more set on top of the ones shown
PIMG = {}
def plate_at(u):
    k = int(round(clamp(u) * 24)); PIMG.setdefault(k, None) or PIMG.__setitem__(k, pil_img("pl%d" % k, plate_img(max(0.004, (k / 24) ** 1.5)))); show(H["plm"], PIMG[k])
def EXP(v): bpy.context.scene.view_settings.exposure = v
def reset_state():
    show_only(); EXP(0.0); set_haze(s=0, dens=0); world(0, 0, 1, 0.0, cam_mix=0.0); H["fill"].data.energy = 0; H["in"].data.energy = 0; H["rake"].data.energy = 0; H["qkey"].data.energy = 0; H["plug"].hide_render = True; H["a4"].hide_render = True; shaft_open(False); robot_at(Matrix()); seal(None); void_set(0)
    cut_reset(); [setattr(H[k].data, "energy", 0.0) for k in ("tkey", "ttop", "tcam", "kkey", "hkey", "hk2", "rkey", "rcam")]; flicker(NOW["t"])
    for k in ("QS", "QN", "KS", "KN", "RP"): line_set(k, 0)
    for o, m in H["cones"]: o.hide_render = True
    for l, e, n in G["cavlights"]: l.data.energy = e
    H["in"].location = (-0.03, YS + TS + 0.03, 0.15); H["rake"].location = (0.09, YS - 0.10, 0.19); H["fill"].location.y = YS - 1.2
    if "bit" in H: H["bit"].hide_render = True; H["dst"].set([])
    H["pencil"].location = (0, 0, -40); H["film"].location = (0, 0, -900); H["cable_in"].hide_render = True; H["cable"].hide_render = True; pose_snake(-0.03, light=0); robot.tail(None); H["shw"].set([])
def hh(t, k=0.004, f=0.7): return V((noise.noise(V((t * f, 1.3, 0))), noise.noise(V((t * f * 0.9, 5.1, 0))), noise.noise(V((t * f * 1.1, 9.7, 0))))) * k
def CAM(t, keys, shake=0.0, up=None, dof=None):
    p, g, f = path(t, keys); s = hh(t, shake) if shake else V((0, 0, 0)); (look_up(p + s, g + s * 0.6, f, up) if up else look(p + s, g + s * 0.6, f))
    if dof: W_["dof"] = dof
def slide(t, a, b, p0, p1, g0, g1=None, f0=40, f1=None): return [(a, p0, g0, f0), (b, p1, g1 or g0, f1 or f0)]
def lin(t, a, b, p0, p1, g0, g1=None, f0=40, f1=None, **k):
    """An even move from a to b (keeps moving through the cut, no slow start)."""
    u = span(t, a, b); CAM(t, [(0, V(p0).lerp(V(p1), u), V(g0).lerp(V(g1 or g0), u), lerp(f0, f1 or f0, u))], **k)
def pov(a=1.0): ov("pov", amt=a)
def shaft(robot=True): show_only(*(["SH", "ROB"] if robot else ["SH"])); EXP(0.35)
def gz(mood="day", sun=(-0.62, 0.50, -0.42)):
    H["gsun"].rotation_euler = V(sun).normalized().to_track_quat("-Z", "Y").to_euler()
    R_ = 0.4 + (math.pi if sun[1] < 0 else 0); show_only("GZ"); w = W_["world"]["eb"]
    if mood == "day": w.image = bpy.data.images["kloofendal_48d_partly_cloudy_puresky.exr"]; world(R_, 0, 0, 1.0); set_haze((0.50, 0.52, 0.55), 0.7, 0.4); H["gsun"].data.energy = 3.6; H["gsun"].data.color = (1, 0.90, 0.76); EXP(-0.75)
    else: w.image = bpy.data.images["kloofendal_48d_partly_cloudy_puresky.exr"]; world(R_, 0, 0, 0.42, cam_light=0.62); set_haze((0.52, 0.47, 0.38), 0.65, 0.5); H["gsun"].data.energy = 5.2; H["gsun"].data.color = (1, 0.78, 0.50); EXP(-0.95)      # late afternoon: low gold sun, clean sky
def cut(light=1.0, cav=1.0):
    show_only("CUT"); W_["world"]["eb"].image = bpy.data.images["kloofendal_48d_partly_cloudy_puresky.exr"]; world(0.4, 0, 0.55, 0.16 * light, cam_rgb=(0.006, 0.008, 0.011), cam_mix=1.0, cam_light=1); H["csun"].data.energy = 4.6 * light; H["csun"].rotation_euler = V((-0.34, 0.52, -0.62)).to_track_quat("-Z", "Y").to_euler(); EXP(0.1)
    for l, e, n in G["cavlights"]: l.data.energy = e * cav
def queen(team=True): show_only(*(["Q", "T", "ROB"] if team else ["Q"])); EXP(0.45)
def lab_(): show_only("L", "ROB"); world(0, 1, 0, 0.30); EXP(-0.30)
def at_tray(y=-1.55): robot_at(Matrix.Translation((0, y, HOLE.z)) @ Matrix.Rotation(math.pi, 4, "Z")); robot.tail(max(0.06, -1.345 - y), floor=0.012)
exec(open(os.path.join(ROOT, "shots.py")).read())
exec(open(os.path.join(ROOT, "run.py")).read())
