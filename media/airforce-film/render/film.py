# Lane A: every shot with an aircraft, path-traced with Cycles. Usage: blender-python film.py <fromFrame> <toFrame> <outDir> [spp] [scale]
import sys, os, math, json, time
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
import bpy
from mathutils import Vector, Matrix, Euler
FPS = 30; V0 = 230.0  # cruise ground speed, m/s (about Mach 0.8 at altitude)
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(min(1, max(0, x)))
lerp = lambda a, b, k: a + (b - a) * k
clamp = lambda x, a=0, b=1: min(b, max(a, x))

def hide_tree(root, h):
    root.hide_render = h
    for o in root.children_recursive: o.hide_render = h

def mat(name, color, rough=0.5, metal=0.0, coat=0.0, emit=None, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    if emit: p.inputs["Emission Color"].default_value = (*emit[:3], 1); p.inputs["Emission Strength"].default_value = emit[3]
    return m

def prim(kind, name, mt, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), parent=None, **kw):
    if kind == "cyl": bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=kw.get("r", 1), depth=kw.get("d", 1))
    elif kind == "cube": bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == "sphere": bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=kw.get("r", 1))
    elif kind == "cone": bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=kw.get("r", 1), radius2=kw.get("r2", 0), depth=kw.get("d", 1))
    elif kind == "plane": bpy.ops.mesh.primitive_plane_add(size=kw.get("s", 1))
    elif kind == "torus": bpy.ops.mesh.primitive_torus_add(major_radius=kw.get("r", 1), minor_radius=kw.get("r2", 0.1), major_segments=64, minor_segments=16)
    o = bpy.context.object; o.name = name; o.location = loc; o.scale = scale; o.rotation_euler = rot
    if kind in ("cyl", "sphere", "torus"): bpy.ops.object.shade_smooth()
    o.data.materials.append(mt)
    if parent: o.parent = parent
    return o

def surface(root_objs, origin, direction):
    """first hit of a ray on ONLY the given mesh objects (a scene-wide cast also hits the other models that stand at the origin: it put the boom hinge on the 747's belly)."""
    bpy.context.view_layer.update(); o3 = Vector(origin); d3 = Vector(direction).normalized(); best = None
    for o in root_objs:
        inv = o.matrix_world.inverted(); ok, loc, nrm, idx = o.ray_cast(inv @ o3, (inv.to_3x3() @ d3).normalized())
        if ok:
            w = o.matrix_world @ loc; dist = (w - o3).dot(d3)
            if dist > 0 and (best is None or dist < best[0]): best = (dist, w, (o.matrix_world.to_3x3() @ nrm).normalized())
    return (True, best[1], best[2]) if best else (False, None, None)  # (hit, location, normal)

# ---------------------------------------------------------------- build
sc = reset(); W_, H_ = 720, 1280
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 32; SCALE = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
setup_render(sc, int(W_ * SCALE), int(H_ * SCALE), SPP); sc.view_settings.exposure = -1.5
sc.cycles.transparent_max_bounces = 40
sky, bg = make_sky(sc, 32, 215)
ter = terrain(size=80000, n=420, base=-150, peak=(16000, 14000))
af, af_m = load_glb("af1.glb", M["af1_len"]); kc, kc_m = load_glb("kc135.glb", M["kc135_len"], fwd_axis="+y"); kc2, kc2_m = load_glb("kc135.glb", M["kc135_len"], fwd_axis="+y")  # measured: this glb has its fin at -y, nose at +y
def node(n, root):
    e = bpy.data.objects.new(n, None); sc.collection.objects.link(e); root.parent = e; return e
afn = node("afn", af); kcn = node("kcn", kc); kc2n = node("kc2n", kc2)
# real livery stays; add a subtle clearcoat to the paint and a glass look to the windows
for o in af_m + kc_m + kc2_m:
    for sl in o.material_slots:
        p = sl.material.node_tree.nodes.get("Principled BSDF") if sl.material and sl.material.use_nodes else None
        if p: p.inputs["Coat Weight"].default_value = 0.5; p.inputs["Coat Roughness"].default_value = 0.08

# ---- measure the real model on its skin (ray casts): nose-top height for the receptacle, fuselage underside, etc.
bpy.context.view_layer.update()
RX = 24.5
hit = surface(af_m, (RX, 0, 40), (0, 0, -1)); NOSE_TOP = hit[1] if hit[0] else Vector((RX, 0, 4)); NOSE_N = hit[2] if hit[0] else Vector((0, 0, 1))
print("receptacle surface point", NOSE_TOP, "normal", NOSE_N)
BELLY = surface(af_m, (-8, 0, -40), (0, 0, 1)); BELLY_Z = BELLY[1].z if BELLY[0] else -5.0
print("belly z at x=-8:", BELLY_Z)
# ---- receptacle (hinged door over a funnel + latches) ----
white = mat("door_white", (0.86, 0.87, 0.9), 0.35, 0, 0.4); dark = mat("recess", (0.02, 0.02, 0.025), 0.8); alu = mat("alu", (0.75, 0.77, 0.8), 0.25, 1.0); gold = mat("gold", (0.8, 0.6, 0.1), 0.3, 1.0)
rec = bpy.data.objects.new("receptacle", None); sc.collection.objects.link(rec); rec.parent = afn; rec.location = NOSE_TOP + Vector((0, 0, 0.02))
rec.rotation_euler = (0, math.atan2(NOSE_N.x, NOSE_N.z), 0)
axis = bpy.data.objects.new("axis", None); sc.collection.objects.link(axis); axis.parent = rec; axis.rotation_euler = (0, math.radians(0), 0)
prim("cyl", "recess", dark, (0, 0, -0.18), (1, 1, 1), parent=axis, r=0.42, d=0.36)
prim("cone", "funnel", alu, (0, 0, -0.18), (1, 1, 1), (math.pi, 0, 0), parent=axis, r=0.4, r2=0.14, d=0.34)
prim("torus", "ring", alu, (0, 0, 0.0), (1, 1, 1), parent=rec, r=0.42, r2=0.03)
hinge = bpy.data.objects.new("hinge", None); sc.collection.objects.link(hinge); hinge.parent = rec; hinge.location = (0.62, 0, 0.01)
door = prim("cube", "door", white, (-0.62, 0, 0.012), (1.24, 0.95, 0.03), parent=hinge)
gap = prim("cube", "gap", dark, (0, 0, -0.005), (1.3, 1.01, 0.01), parent=rec)
dogs = []
for i in range(3):
    a = i * 2.094 + 0.5; d = prim("cube", f"dog{i}", gold, (math.cos(a) * 0.42, math.sin(a) * 0.42, -0.12), (0.16, 0.1, 0.07), (0, 0, a), parent=axis); dogs.append((d, a))
def set_door(a): hinge.rotation_euler = (0, -a * 1.3, 0)
def set_latch(k):
    for d, a in dogs:
        rr = lerp(0.46, 0.22, k); d.location = (math.cos(a) * rr, math.sin(a) * rr, -0.12); d.hide_render = k < 0.01
set_latch(0)
# ---- technical callout: translucent cyan plate + bright outline over the real door footprint (1.24 x 0.95 m)
hl_m = bpy.data.materials.new("hl"); hl_m.use_nodes = True; _n = hl_m.node_tree.nodes; _l = hl_m.node_tree.links; _n.clear()
_em = _n.new("ShaderNodeEmission"); _em.inputs["Color"].default_value = (0.0, 0.55, 1.0, 1); _tr = _n.new("ShaderNodeBsdfTransparent"); _mx = _n.new("ShaderNodeMixShader"); _o = _n.new("ShaderNodeOutputMaterial")
_l.new(_tr.outputs[0], _mx.inputs[1]); _l.new(_em.outputs[0], _mx.inputs[2]); _l.new(_mx.outputs[0], _o.inputs["Surface"])
HLP = prim("cube", "hlplate", hl_m, (0, 0, 0.045), (1.4, 1.1, 0.002), parent=rec)
hl2 = bpy.data.materials.new("hl2"); hl2.use_nodes = True; _n2 = hl2.node_tree.nodes; _n2.clear(); _e2 = _n2.new("ShaderNodeEmission"); _e2.inputs["Color"].default_value = (0.0, 0.8, 1.0, 1); _o2 = _n2.new("ShaderNodeOutputMaterial"); hl2.node_tree.links.new(_e2.outputs[0], _o2.inputs[0])
HLO = [prim("cube", "hlo", hl2, (0, 0.55 * s_, 0.047), (1.46, 0.045, 0.004), parent=rec) for s_ in (1, -1)] + [prim("cube", "hlo", hl2, (0.72 * s_, 0, 0.047), (0.045, 1.14, 0.004), parent=rec) for s_ in (1, -1)]
def set_hl(a):
    on = a > 0.01
    for o in [HLP] + HLO: o.hide_render = not on
    _em.inputs["Strength"].default_value = 14.0 * a; _mx.inputs["Fac"].default_value = 0.6 * a; _e2.inputs["Strength"].default_value = 60.0 * a
set_hl(0)
# ---- boom on tanker 1 / 2: pivot under the tail, telescoping tube, ruddevators (V-tail) ----
def make_boom(tank, tag):
    # tail underside position by ray cast from below
    tx = -0.5 * M["kc135_len"] + 5.5
    hit = surface(kc_m, (tx + 0, 0, 0 - 40), (0, 0, 1)); zb = (hit[1].z - 0) if hit[0] else -1.8
    pv = bpy.data.objects.new("boompiv" + tag, None); sc.collection.objects.link(pv); pv.parent = tank; pv.location = (tx, 0, zb + 0.15)
    arm = bpy.data.objects.new("boomarm" + tag, None); sc.collection.objects.link(arm); arm.parent = pv
    paintw = mat("boompaint" + tag, (0.82, 0.84, 0.87), 0.38, 0, 0.5)
    prim("cyl", "outer" + tag, paintw, (-4.5, 0, 0), (1, 1, 1), (0, math.pi / 2, 0), parent=arm, r=0.24, d=9)
    for x in (-1.6, -6.8): prim("cyl", "band", mat("band", (0.78, 0.55, 0.08), 0.5), (x, 0, 0), (1, 1, 1), (0, math.pi / 2, 0), parent=arm, r=0.25, d=0.16)
    inner = bpy.data.objects.new("inner" + tag, None); sc.collection.objects.link(inner); inner.parent = arm; inner.location = (-6, 0, 0)
    prim("cyl", "innertube", alu, (-3.2, 0, 0), (1, 1, 1), (0, math.pi / 2, 0), parent=inner, r=0.125, d=6.4)
    prim("cone", "nozzle", alu, (-6.5, 0, 0), (1, 1, 1), (0, -math.pi / 2, 0), parent=inner, r=0.13, r2=0.07, d=0.45)
    rud = []
    for s in (1, -1):
        p = bpy.data.objects.new("rud", None); sc.collection.objects.link(p); p.parent = arm; p.location = (-8.3, 0, 0)
        prim("cube", "ruddev", paintw, (0, 0, 0), (1.05, 0.04, 1.8), (0, 0, 0), parent=p).location = (0, 0.9 * s, 0)
        p.rotation_euler = (s * 0.72, 0, 0); rud.append(p)
    return {"pv": pv, "arm": arm, "inner": inner, "rud": rud}
def boom_pose(b, down, ext, rud=0.0):  # arm points backward (-x) and down by `down` rad; ext 0..1 telescopes
    b["arm"].rotation_euler = (0, math.pi - down if False else -down, 0); b["inner"].location = (-6 - ext * 4.2, 0, 0)
    for i, p in enumerate(b["rud"]): p.rotation_euler = ((1 if i == 0 else -1) * (0.72 + rud), 0, 0)
bm1 = make_boom(kcn, "1"); bm2 = make_boom(kc2n, "2")
tip1 = bpy.data.objects.new("tip1", None); sc.collection.objects.link(tip1); tip1.parent = bm1["inner"]; tip1.location = (-6.9, 0, 0)
tip2 = bpy.data.objects.new("tip2", None); sc.collection.objects.link(tip2); tip2.parent = bm2["inner"]; tip2.location = (-6.9, 0, 0)
print("boom built")
# ---- fuel flow: amber bands travelling down the boom (real line speed 900 gal/min through a 6 in line = 3.1 m/s, shown 3x so it crosses the 15 m boom in ~1.6 s) + a glowing receptacle ring
fl = bpy.data.materials.new("flow"); fl.use_nodes = True; _fn = fl.node_tree.nodes; _fn.clear(); FLE = _fn.new("ShaderNodeEmission"); FLE.inputs["Color"].default_value = (1.0, 0.55, 0.08, 1); FLE.inputs["Strength"].default_value = 8.0; _fo = _fn.new("ShaderNodeOutputMaterial"); fl.node_tree.links.new(FLE.outputs[0], _fo.inputs[0])
FLOW_N, FLOW_SP, FLOW_V, FLOW_T0, FLOW_T1 = 22, 0.8, 9.5, 72.65, 80.6
FLOW = [prim("cyl", "flowband", fl, (0, 0, 0), (1, 1, 1), (0, math.pi / 2, 0), parent=bm1["arm"], r=0.27, d=0.4) for _ in range(FLOW_N)]
RGLOW = prim("torus", "rglow", fl, (0, 0, 0.03), (1, 1, 1), parent=rec, r=0.44, r2=0.03)
def set_flow(t, ext=0.6):
    on = FLOW_T0 <= t < FLOW_T1; L = 6 + ext * 4.2 + 6.4 + 0.5
    for i, o in enumerate(FLOW):
        d = FLOW_V * (t - FLOW_T0) - i * FLOW_SP
        if on and d >= 0: d = d % (FLOW_N * FLOW_SP)
        show = on and d >= 0 and d <= L
        o.hide_render = not show
        if show:
            x = -0.5 - d; k = 1.0 if x > -9.0 else 0.6; o.location = (x, 0, 0); o.scale = (k, k, 1)
    RGLOW.hide_render = not (on and t > FLOW_T0 + 0.3)
    FLE.inputs["Strength"].default_value = 8.0 * (0.8 + 0.2 * math.sin(t * 18))

# ---- x-ray look for the 238-miles shot: swap the livery for a glowing fresnel material, add glowing wire runs
BG_STR = bg.inputs["Strength"].default_value
def xray_mat():
    m = bpy.data.materials.new("xray"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links
    for x in list(n): n.remove(x)
    lw = n.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.25
    em = n.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.1, 0.5, 1.0, 1); l.new(lw.outputs["Facing"], em.inputs["Strength"])
    mp = n.new("ShaderNodeMath"); mp.operation = "POWER"; l.new(lw.outputs["Fresnel"], mp.inputs[0]); mp.inputs[1].default_value = 1.6
    tr = n.new("ShaderNodeBsdfTransparent"); mx = n.new("ShaderNodeMixShader"); l.new(mp.outputs[0], mx.inputs["Fac"]); l.new(tr.outputs[0], mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2])
    em.inputs["Strength"].default_value = 3.0
    o = n.new("ShaderNodeOutputMaterial"); l.new(mx.outputs[0], o.inputs["Surface"]); return m
XM = xray_mat(); ORIG = {}
def set_xray(on):
    for o in af_m:
        for i, sl in enumerate(o.material_slots):
            key = (o.name, i)
            if on:
                ORIG.setdefault(key, sl.material); sl.material = XM
            elif key in ORIG: sl.material = ORIG[key]
WIRE = []
def build_wires():
    emi = mat("wireglow", (0.0, 0.0, 0.0), 0.5, 0, 0, emit=(0.1, 1.0, 0.8, 2.2))
    rng = np.random.default_rng(7)
    for i in range(46):
        a = i / 46 * 2 * math.pi; yy, zz = math.cos(a) * 2.5, math.sin(a) * 2.2 + 0.2
        pts = [(-33, yy * .5, zz * .5), (-12, yy, zz), (8 + rng.uniform(0, 8), yy * .9, zz * .9), (31, yy * .4, zz * .4)]
        if i % 3 == 0:
            sy = 1 if yy > 0 else -1; pts[2:2] = [(5, sy * 4, -1.6), (-2, sy * 12 + sy * rng.uniform(0, 12), -1.8)]
        cu = bpy.data.curves.new("w", "CURVE"); cu.dimensions = "3D"; sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1)
        for p, c in zip(sp.points, pts): p.co = (*c, 1)
        sp.order_u = 3; sp.use_endpoint_u = True; cu.bevel_depth = 0.09; cu.bevel_resolution = 1
        ob = bpy.data.objects.new("w", cu); sc.collection.objects.link(ob); ob.parent = afn; ob.data.materials.append(emi); WIRE.append(ob)
build_wires()
def wires_on(k):
    for i, ob in enumerate(WIRE):
        g = clamp(k * 1.6 - (i % 11) * 0.03); ob.hide_render = g <= 0.001; ob.data.bevel_factor_end = g
def wires_off():
    for ob in WIRE: ob.hide_render = True
wires_off()
# ---------------------------------------------------------------- ground set: gear, belly airstair, apron, people
import numpy as np
GZ = BELLY_Z - 3.4                       # apron level (747 belly clearance ~3.4 m over the main gear)
rubber = mat("rubber", (0.015, 0.015, 0.017), 0.85); steel = mat("gearsteel", (0.55, 0.56, 0.6), 0.35, 1.0); rim = mat("rim", (0.7, 0.72, 0.75), 0.3, 1.0)
gear = bpy.data.objects.new("gear", None); sc.collection.objects.link(gear); gear.parent = afn
def wheel(x, y, tag):
    w = prim("cyl", "tire" + tag, rubber, (x, y, GZ + 0.56), (1, 1, 1), (math.pi / 2, 0, 0), parent=gear, r=0.56, d=0.42)
    prim("cyl", "hub" + tag, rim, (x, y + (0.215 if y > 0 else -0.215), GZ + 0.56), (1, 1, 1), (math.pi / 2, 0, 0), parent=gear, r=0.3, d=0.04)
def strut(x, y, top_z, r=0.17):
    prim("cyl", "strut", steel, (x, y, (top_z + GZ + 1.1) / 2), (1, 1, 1), parent=gear, r=r, d=top_z - (GZ + 1.1))
def skin_z(x, y):
    h = surface(af_m, (x, y, GZ + 1.0), (0, 0, 1)); return h[1].z if h[0] else BELLY_Z + 0.5
for i, (x, y) in enumerate([(23.0, -0.55), (23.0, 0.55)]): wheel(x, y, f"n{i}")
strut(23.0, 0.0, skin_z(23.0, 0.0), 0.15)
def bogie(x, y, tag):
    for a, dx in enumerate((-0.8, 0.8)):
        for b, dy in enumerate((-0.58, 0.58)): wheel(x + dx, y + dy, f"{tag}{a}{b}")
    prim("cube", "bogiebeam", steel, (x, y, GZ + 0.56 + 0.55), (2.1, 0.3, 0.22), parent=gear)
    strut(x, y, skin_z(x, y) + 0.3, 0.22)
for sy in (-1, 1): bogie(-2.0, 5.6 * sy, f"w{sy}"); bogie(-5.6, 2.2 * sy, f"b{sy}")
# ---- belly airstair: a leaf hinged at the belly, treads kept level by a parallelogram link
STX = -14.0; STH = GZ + 4.0; ST_A = math.radians(35); ST_L = 4.0 / math.sin(ST_A)
stairhinge = bpy.data.objects.new("stairhinge", None); sc.collection.objects.link(stairhinge); stairhinge.parent = afn; stairhinge.location = (STX, -1.0, STH)
grey = mat("stairgrey", (0.62, 0.66, 0.72), 0.35, 0.3, 0.3); tread = mat("tread", (0.06, 0.06, 0.07), 0.9); chrome = mat("chrome", (0.8, 0.82, 0.85), 0.15, 1.0)
for sx in (-0.78, 0.78): prim("cube", "stringer", grey, (sx, -ST_L / 2, -0.06), (0.07, ST_L, 0.2), parent=stairhinge)
for sx in (-0.78, 0.78): prim("cyl", "rail", chrome, (sx, -ST_L / 2, 0.92), (1, 1, 1), (math.pi / 2, 0, 0), parent=stairhinge, r=0.025, d=ST_L)
steps = []
NSTEP = 13
for i in range(NSTEP):
    s_ = 0.35 + i * (ST_L - 0.5) / (NSTEP - 1)
    pv = bpy.data.objects.new("stp", None); sc.collection.objects.link(pv); pv.parent = stairhinge; pv.location = (0, -s_, 0)
    prim("cube", "tread", tread, (0, 0, 0), (1.5, 0.3, 0.05), parent=pv); steps.append(pv)
    for sx in (-0.78, 0.78): prim("cyl", "post", chrome, (sx, 0, 0.45), (1, 1, 1), parent=pv, r=0.02, d=0.9) if i % 3 == 0 else None
doorhole = prim("cube", "belly_door", mat("hole", (0.01, 0.01, 0.012), 0.9), (STX, -0.9, STH + 0.05), (1.7, 1.5, 0.06), parent=afn)
def set_stair(o, e):
    """o: door opens (0..1), e: leaf unfolds (0..1)"""
    a = lerp(-math.pi / 2, ST_A, e); stairhinge.rotation_euler = (a, 0, 0)
    for pv in steps: pv.rotation_euler = (-a, 0, 0)
    doorhole.hide_render = o < 0.02; hide_tree(stairhinge, e < 0.03)
    if e >= 0.03: doorhole.hide_render = False
set_stair(0, 0)
# ---- apron, horizon, people
HAZEC = (0.62, 0.72, 0.86, 1)
def conc_mat():
    m = bpy.data.materials.new("concrete"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links
    p = n["Principled BSDF"]; tc = n.new("ShaderNodeTexCoord"); br = n.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 1.0
    br.inputs["Color1"].default_value = (0.27, 0.27, 0.265, 1); br.inputs["Color2"].default_value = (0.235, 0.235, 0.23, 1); br.inputs["Mortar"].default_value = (0.16, 0.16, 0.16, 1)
    br.inputs["Mortar Size"].default_value = 0.012; br.inputs["Brick Width"].default_value = 7.5; br.inputs["Row Height"].default_value = 7.5; br.offset = 0.0; br.squash = 1.0
    mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.1, 0.1, 0.1); l.new(tc.outputs["Object"], mp.inputs["Vector"]); l.new(mp.outputs["Vector"], br.inputs["Vector"])
    ns = n.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 0.8; ns.inputs["Detail"].default_value = 8; l.new(tc.outputs["Object"], ns.inputs["Vector"])
    mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["Factor"].default_value = 0.35; l.new(br.outputs["Color"], mx.inputs["A"]); l.new(ns.outputs["Color"], mx.inputs["B"])
    l.new(mx.outputs["Result"], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.88
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.15; l.new(ns.outputs["Fac"], bump.inputs["Height"]); l.new(bump.outputs["Normal"], p.inputs["Normal"])
    return m
ground_set = bpy.data.objects.new("ground_set", None); sc.collection.objects.link(ground_set)
ap = prim("plane", "apron", conc_mat(), (0, 0, GZ), (1, 1, 1), parent=ground_set, s=1); ap.scale = (900, 700, 1)
grass = prim("plane", "grass", mat("grass", (0.20, 0.27, 0.12), 0.95), (0, 0, GZ - 0.05), (1, 1, 1), parent=ground_set, s=1); grass.scale = (60000, 60000, 1)
yl = mat("yellow", (0.8, 0.62, 0.05), 0.7); prim("cube", "leadin", yl, (0, 0, GZ + 0.01), (1, 1, 1), parent=ground_set).scale = (260, 0.25, 0.01)
prim("cube", "leadin2", yl, (0, 0, GZ + 0.01), (1, 1, 1), parent=ground_set).scale = (0.25, 260, 0.01)
# tree line: a ring of ragged hedgerow silhouettes at ~1.4 km
def treeline():
    rng = np.random.default_rng(4); N = 720; R = 1500.0; vs = []; fs = []
    h = np.zeros(N)
    for o, a in ((1, 14), (2, 7), (4, 4), (8, 2.5), (16, 1.5)): h += a * np.sin(np.arange(N) * 2 * np.pi * o / N + rng.uniform(0, 6.28))
    h = 22 + h + rng.normal(0, 1.4, N)
    for i in range(N):
        a = 2 * np.pi * i / N; c, s_ = np.cos(a), np.sin(a); vs += [(R * c, R * s_, GZ), (R * c, R * s_, GZ + max(h[i], 6))]
    for i in range(N): j = (i + 1) % N; fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    me = bpy.data.meshes.new("trees"); me.from_pydata(vs, [], fs); me.update(); ob = bpy.data.objects.new("treeline", me); sc.collection.objects.link(ob); ob.parent = ground_set
    ob.data.materials.append(mat("treemat", (0.16, 0.24, 0.17), 0.95)); return ob
treeline()
hangar = prim("cube", "hangar", mat("hangarmat", (0.55, 0.57, 0.6), 0.6), (260, -330, GZ + 14), (1, 1, 1), parent=ground_set); hangar.scale = (120, 55, 28)
prim("cube", "hangardoor", mat("hdoor", (0.1, 0.11, 0.13), 0.7), (260, -302.6, GZ + 10), (1, 1, 1), parent=ground_set).scale = (96, 0.4, 20)
import human as HM
CREW = []
_SU = [(0.02, 0.02, 0.025), (0.05, 0.06, 0.09), (0.11, 0.12, 0.13)]; _SK = [(0.58, 0.4, 0.3), (0.76, 0.58, 0.47), (0.3, 0.19, 0.14), (0.66, 0.48, 0.38)]; _HR = [(0.05, 0.035, 0.03), (0.02, 0.02, 0.02), (0.3, 0.2, 0.1), (0.12, 0.08, 0.05)]
for i in range(9):
    H = HM.build(prim, mat, sc, ground_set, "crew%d" % i, suit=_SU[i % 3], shirt=(0.88, 0.89, 0.92), hair=_HR[i % 4], skin=_SK[i % 4], h=[1.75, 1.82, 1.7, 1.78][i % 4], tie=[(0.5, 0.05, 0.05), (0.05, 0.1, 0.3), None][i % 3]); CREW.append(H)
def place_crew(t, t0, t1):
    """people run from the gate side to the foot of the stairs, queue, then climb the leaf one by one"""
    base = Vector((STX - 0.1, -1.0 - ST_L * math.cos(ST_A) - 0.3, GZ)); top = Vector((STX - 0.1, -1.0 - 0.2, STH + 0.9))
    for i, H in enumerate(CREW):
        st = Vector((-58 - 7 * (i % 3), -78 - 5 * (i // 3) + 3 * (i % 2), GZ)); d0 = t0 + 0.18 * i
        qs = base + Vector((-1.1 * (i // 3) - 0.9, -0.55 * (i % 3) + 0.4, 0))
        u = clamp((t - d0) / (t1 - 2.2 - d0)); tc = 20.5 + 0.55 * i; c = clamp((t - tc) / 2.6)
        run = st.lerp(qs, u)
        if c > 0:
            if c < 0.33: pos = qs.lerp(base + Vector((0.3, 0, 0)), clamp(c * 3)); kind = "run"; tgt = base - qs
            else: pos = base.lerp(top, (c - 0.33) / 0.67) + Vector((0.3, 0, 0)); kind = "climb"; tgt = Vector((0, 1, 0))
        else:
            pos = run; kind = "run" if 0 < u < 1 else "stand"; tgt = qs - st if u < 1 else Vector((0.3, 0.6, 0))
        ph = (t - d0) * (8.2 if kind == "run" else 5.5) + i * 1.3
        HM.pose(H, kind, ph); H["root"].location = pos; H["root"].rotation_euler = (0, 0, math.atan2(tgt.y, tgt.x) if kind != "climb" else math.pi / 2)
        hide_tree(H["root"], (t < d0) or c >= 1.0)
def hide_ground(h):
    hide_tree(ground_set, h); hide_tree(gear, h); hide_tree(stairhinge, h or stairhinge.hide_render); doorhole.hide_render = True if h else doorhole.hide_render
hide_ground(True)
print("ground set built; GZ=", GZ)

# ---------------------------------------------------------------- space (Earth, missiles, EMP) — km units
from space import Space, ll as sll, unit as sunit, R as ER
sky_world = sc.world
TEX = os.environ.get("AF_TEX", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "source", "tex"))
SPC = Space(sc, TEX); SPC.show(False)
MISS = [SPC.arc(a, b, ap) for a, b, ap in (((62, 70), (39, -100), 1200), ((58, 100), (35, -118), 1200), ((55, 45), (41, -76), 1100), ((68, 130), (30, -95), 1300), ((60, 20), (38, -84), 1000))]
MEND = [(39, -100), (35, -118), (41, -76), (30, -95), (38, -84)]
_la2 = None
def route_end():
    th = math.radians(75); d = 12550.0 / ER; la = math.radians(38.9); lo = math.radians(-77.0)
    la2 = math.asin(math.sin(la) * math.cos(d) + math.cos(la) * math.sin(d) * math.cos(th)); lo2 = lo + math.atan2(math.sin(th) * math.sin(d) * math.cos(la), math.cos(d) - math.sin(la) * math.sin(la2))
    return (math.degrees(la2), math.degrees(lo2))
ROUTE = SPC.arc((38.9, -77.0), route_end(), 0.0, N=240, width=22.0, mat=SPC._emit("route", (0.24, 1.0, 0.55), 9), lift=120.0)
JOH, HON = (16.7, -169.5), (21.3, -157.9)
DOT_J = SPC.dot(*JOH, r=18, col=(1, 0.9, 0.6), st=25); DOT_H = SPC.dot(*HON, r=18, col=(0.6, 0.9, 1.0), st=25)
def east_north(lat, lon):
    a, o = math.radians(lat), math.radians(lon)
    return Vector((-math.sin(o), -math.cos(o), 0)).normalized(), Vector((-math.sin(a) * math.cos(o), math.sin(a) * math.sin(o), math.cos(a))).normalized()
def set_flash_obj(ob, pos, rad, st):
    ob.hide_render = st <= 0.001 or rad <= 0; ob.location = pos; ob.scale = (rad, rad, rad)
    em = ob.data.materials[0].node_tree.nodes["Emission"]; em.inputs["Strength"].default_value = max(0.0, st)
def space_clear():
    for m in MISS: SPC.arc_set(m, 0)
    SPC.arc_set(ROUTE, 0)
    for f in SPC.flashes + [SPC.flash, SPC.shell, DOT_J, DOT_H]: f.hide_render = True
    SPC.ring.hide_render = True; SPC.set_dark(0, 0, 0); SPC.set_lights(1.0); SPC.set_moon(0, 0, 0.0)

# ---- cloud deck: 12 stacked alpha slices of one 3-D noise field (cheap pseudo-volume cumulus), sunlit tops, darker bases
CLOUD_PARTS = []
def make_clouds():
    m = bpy.data.materials.new("cloudslice"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links; n.clear(); out = n.new("ShaderNodeOutputMaterial")
    geo = n.new("ShaderNodeNewGeometry"); mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 3200.0, 1 / 3200.0, 1 / 700.0); l.new(geo.outputs["Position"], mp.inputs["Vector"])
    nz = n.new("ShaderNodeTexNoise"); nz.noise_dimensions = "3D"; nz.inputs["Scale"].default_value = 1.0; nz.inputs["Detail"].default_value = 9; nz.inputs["Roughness"].default_value = 0.66; l.new(mp.outputs[0], nz.inputs["Vector"])
    sep = n.new("ShaderNodeSeparateXYZ"); l.new(geo.outputs["Position"], sep.inputs[0])
    hz = n.new("ShaderNodeMapRange"); hz.inputs["From Min"].default_value = 2000; hz.inputs["From Max"].default_value = 2700; hz.inputs["To Min"].default_value = 0.0; hz.inputs["To Max"].default_value = 1.0; hz.clamp = True; l.new(sep.outputs[2], hz.inputs["Value"])
    pr = n.new("ShaderNodeMath"); pr.operation = "SINE"; pm = n.new("ShaderNodeMath"); pm.operation = "MULTIPLY"; pm.inputs[1].default_value = 3.14159; l.new(hz.outputs[0], pm.inputs[0]); l.new(pm.outputs[0], pr.inputs[0])
    prp = n.new("ShaderNodeMath"); prp.operation = "POWER"; prp.inputs[1].default_value = 0.7; l.new(pr.outputs[0], prp.inputs[0])
    dn = n.new("ShaderNodeMath"); dn.operation = "MULTIPLY"; l.new(nz.outputs["Fac"], dn.inputs[0]); l.new(prp.outputs[0], dn.inputs[1])
    al = n.new("ShaderNodeMapRange"); al.inputs["From Min"].default_value = 0.36; al.inputs["From Max"].default_value = 0.5; al.clamp = True; l.new(dn.outputs[0], al.inputs["Value"])
    sc2 = n.new("ShaderNodeMath"); sc2.operation = "MULTIPLY"; sc2.inputs[1].default_value = 0.34; l.new(al.outputs[0], sc2.inputs[0])
    df = n.new("ShaderNodeBsdfDiffuse"); l.new(hz.outputs[0], n.new("ShaderNodeMapRange").inputs[0]) if False else None
    col = n.new("ShaderNodeMapRange"); col.data_type = "FLOAT"; col.inputs["To Min"].default_value = 0.62; col.inputs["To Max"].default_value = 1.0; l.new(hz.outputs[0], col.inputs["Value"])
    mixc = n.new("ShaderNodeCombineColor"); l.new(col.outputs[0], mixc.inputs[0]); l.new(col.outputs[0], mixc.inputs[1]); l.new(col.outputs[0], mixc.inputs[2]); l.new(mixc.outputs[0], df.inputs["Color"])
    tr = n.new("ShaderNodeBsdfTransparent"); mx = n.new("ShaderNodeMixShader"); l.new(sc2.outputs[0], mx.inputs["Fac"]); l.new(tr.outputs[0], mx.inputs[1]); l.new(df.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs["Surface"])
    for i in range(12):
        bpy.ops.mesh.primitive_plane_add(size=1); ob = bpy.context.object; ob.name = "cloudslice%d" % i; ob.location = (0, 0, 2000 + i * 60); ob.scale = (60000, 60000, 1); ob.data.materials.append(m); ob.visible_shadow = False
        CLOUD_PARTS.append(ob)
class _CL:
    def __init__(self): self._h = True
    @property
    def hide_render(self): return self._h
    @hide_render.setter
    def hide_render(self, v):
        self._h = v
        for o in CLOUD_PARTS: o.hide_render = v
make_clouds(); CLOUDS = _CL(); CLOUDS.hide_render = True
IN_SPACE = [False]; IN_LAB = [False]; CLOUDS_ON = os.environ.get('CLOUDS', '1') == '1'
from lab import Lab, c as cl
LAB = Lab(sc, mat, prim, hide_tree)
_lab_state = [None]
def lab_set(which):
    key = tuple(which) if which else None
    if _lab_state[0] != key: LAB.show(which); _lab_state[0] = key

# ---------------------------------------------------------------- shots
def cam_look(loc, tgt, fov_v=40, roll=0.0):
    cam = camera(sc, loc, tgt, 18 / math.tan(math.radians(fov_v) / 2), roll)
    cam.data.clip_start, cam.data.clip_end = ((20.0, 200000.0) if IN_SPACE[0] else (0.1, 200000.0)); return cam
def fly_pos(t, y=1800.0, z=4750.0): return Vector((-9500.0 + V0 * t, y, z))
def wob(t, a, f, ph=0.0): return a * math.sin(t * f + ph)
def af_attitude(t, amp=1.0):
    afn.rotation_euler = (math.radians(wob(t, 0.5, 0.7) * amp), math.radians(1.2 + wob(t, 0.25, 0.9)), math.radians(wob(t, 0.3, 0.45) * amp))
def show(af_=True, k1=False, k2=False, terr=True):
    af.hide_render = not af_
    for o in [kc, kc2]: pass
    kc.hide_render = not k1; kc2.hide_render = not k2
    for b, on in ((bm1, k1), (bm2, k2)):
        for o in b["pv"].children_recursive: o.hide_render = not on
    ter.hide_render = not terr
    for o in af.children_recursive: o.hide_render = not af_ or (o.name.startswith("recess") and False)
def vis(af_=True, k1=False, k2=False, terr=True):
    hide_tree(afn, not af_); hide_tree(kcn, not k1); hide_tree(kc2n, not k2); hide_tree(bm1["pv"], not k1); hide_tree(bm2["pv"], not k2); ter.hide_render = not terr
    for o in [rec] + rec.children_recursive: o.hide_render = not af_
    hide_ground(True); hide_tree(gear, True); hide_tree(stairhinge, True); doorhole.hide_render = True
def rpos():
    bpy.context.view_layer.update(); return rec.matrix_world.translation.copy().copy()
def tpos_(o):
    bpy.context.view_layer.update(); return o.matrix_world.translation.copy()
LABELS = {}
def emit(id, point): LABELS[id] = point

BOOM_DOWN = math.radians(40); DOCK_TIP = [Vector((0, 0, 0))]
def dock_af(tanker, bm, tip, ext, tpos):
    tanker.location = tpos; tanker.rotation_euler = (0, math.radians(1.0), 0)
    boom_pose(bm, BOOM_DOWN, ext, 0.0); bpy.context.view_layer.update()
    return None
def formation(t, rel_free=Vector((0, 0, 0)), ext=0.6, two=False, down=None, rud=0.0):
    tpos = fly_pos(t, 1800.0, 4300.0)
    kcn.rotation_euler = (0, math.radians(1.0), 0); kcn.location = tpos
    boom_pose(bm1, BOOM_DOWN, 0.6, 0.0); bpy.context.view_layer.update()   # dock point = tip of the fully lowered, extended boom
    dock = tip1.matrix_world.translation.copy() - NOSE_TOP; DOCK_TIP[0] = dock + NOSE_TOP
    boom_pose(bm1, BOOM_DOWN if down is None else down, ext, rud)
    afn.location = dock + rel_free + Vector((wob(t, 0.12, 0.9), wob(t, 0.1, 0.7), wob(t, 0.07, 1.3)))
    afn.rotation_euler = (math.radians(wob(t, 0.12, 0.8)), math.radians(0.8), math.radians(wob(t, 0.08, 0.5)))
    return tpos
def fuel_level(t):  # tank drains while "a war can outlast a tank of fuel"; the 7,800 mi globe is a cut-away; empty on "these tanks run dry"
    if t < 56.05: return 1 - 0.55 * smooth((t - 54.0) / 2.0)
    if t < 58.35: return 0.45
    return 0.45 * (1 - smooth((t - 58.35) / 0.9))
def hl_amount(t):  # callout on the real door: "door on the nose" and "that is what the small door is for"
    def w(a, b, f=0.3): return clamp((t - a) / f) * clamp((b - t) / f)
    return max(w(0.8, 4.8), w(60.3, 61.9))
def _shot_pose(t):
    """returns True when frame belongs to lane A."""
    global LABELS; LABELS = {}
    set_xray(False); wires_off()
    ph = fly_pos(t)
    IN_SPACE[0] = False; IN_LAB[0] = False
    if t < 4.85:  # S1 the small door on the nose
        k = clamp(t / 1.6); vis(True, False, False, True); afn.location = ph; af_attitude(t); set_door(0); set_latch(0)
        cam_look(ph + Vector((lerp(62, 33, smooth(k)), lerp(-56, -15, smooth(k)), lerp(16, 7, smooth(k)))), ph + Vector((lerp(14, 24.5, smooth(k)), 0, lerp(1.4, 0.4, smooth(k)))), lerp(30, 24, smooth(k)))
        emit("door", rpos())
    elif t < 8.7:  # S2 wide, the day that never came
        k = (t - 4.85) / 3.85; vis(True, False, False, True); afn.location = ph; af_attitude(t); set_door(0); set_latch(0)
        cam_look(ph + Vector((lerp(-10, -150, smooth(k)), lerp(-120, -190, smooth(k)), lerp(18, 60, smooth(k)))), ph + Vector((0, 0, 2)), 32)
    elif 8.7 <= t < 11.8:  # S3 missiles rise (America under attack)
        k = (t - 8.7) / 3.1; IN_SPACE[0] = True; vis(False, False, False, False); SPC.show(True); space_clear(); SPC.set_sun(25, -50); SPC.set_lights(1.0)
        for i, m in enumerate(MISS):
            sm_ = clamp((t - 8.9 - i * 0.15) / 2.0); SPC.arc_set(m, sm_)
            if sm_ >= 1: set_flash_obj(SPC.flashes[i], sll(*MEND[i], 5), 55, 40 * clamp(1 - (t - 8.9 - i * 0.15 - 2.0) * 1.2))
        cam_look(sunit(sll(28, -62 - 14 * k)) * (ER + 15000 - 3000 * k), sunit(sll(42, -96)) * ER * 0.97, 40)
    elif 24.9 <= t < 28.9:  # S8 a blast high above the Earth: the pulse leaves it
        k = (t - 24.9) / 4.0; IN_SPACE[0] = True; vis(False, False, False, False); SPC.show(True); space_clear(); SPC.set_sun(22, -60); SPC.set_lights(0.6)
        BURST = sll(38, -98, 400); east, north = east_north(38, -98); lc = sunit(sll(38, -98))
        cam_look(lc * (ER + 400) - east * (2600 - 500 * k) + north * 350, BURST - north * 100, 48)
        e = t - 25.55
        set_flash_obj(SPC.flash, BURST, 160 + 520 * math.exp(-e * 2.5), 60 * math.exp(-e * 1.6) if e > 0 else 0)
        rad = max(0.0, e) * 1400.0; SPC.shell.hide_render = not (e > 0.35); SPC.shell.location = BURST; SPC.shell.scale = (max(1, rad),) * 3
        SPC.shell_amt.outputs[0].default_value = clamp(1 - rad / 4000.0) * clamp(e - 0.35) * 1.5
        ringa = clamp((e - 0.8) * 2) * clamp(1 - max(0, e - 3) * 0.6); gk = max(0.0, e - 0.8) * 750.0
        SPC.ring_mat.node_tree.nodes["Emission"].inputs["Strength"].default_value = 5 * ringa; SPC.set_ring(38, -98, gk / 111.19, 1.0, ringa > 0.01 and gk > 1)
        emit("burst", BURST)
    elif 28.9 <= t < 34.65:  # S9 1962: Honolulu 1,445 km from the burst
        k = (t - 28.9) / 5.75; IN_SPACE[0] = True; vis(False, False, False, False); SPC.show(True); space_clear(); SPC.set_sun(10, 20); SPC.set_lights(1.0); SPC.set_moon(30, -150, 0.7)
        mid = sunit(sll(*JOH) + sll(*HON)); cam_look(mid * (ER + 3400 - 800 * k), mid * ER, 44)
        e = t - 30.0; km = max(0.0, e) * 700.0; ringa = clamp(e * 3) * clamp(1 - max(0, e - 3.2) * 0.8)
        SPC.ring_mat.node_tree.nodes["Emission"].inputs["Strength"].default_value = 5 * ringa; SPC.set_ring(*JOH, km / 111.19, 0.7, ringa > 0.01 and km > 1)
        SPC.set_dark(*JOH, km / 111.19 if e > 0 else 0)
        ee = max(0.0, e); set_flash_obj(SPC.flash, sll(*JOH, 400), 120 + 380 * math.exp(-ee * 3), 60 * math.exp(-ee * 1.5) if e > -0.1 and e < 1.2 else 0)
        DOT_J.hide_render = False; DOT_H.hide_render = False; DOT_H.data.materials[0].node_tree.nodes['Emission'].inputs['Strength'].default_value = 30.0 * (1.0 - smooth((km - 1380.0) / 120.0)); DOT_H.data.materials[0].node_tree.nodes['Emission'].inputs['Color'].default_value = (1.0, 0.75, 0.4, 1)
        emit("j", sll(*JOH)); emit("h", sll(*HON))
    elif 56.05 <= t < 58.35:  # S14b range: 7,800 mi on the globe
        k = (t - 56.05) / 2.3; IN_SPACE[0] = True; vis(False, False, False, False); SPC.show(True); space_clear(); SPC.set_sun(25, -30); SPC.set_lights(1.0)
        SPC.arc_set(ROUTE, smooth(clamp((t - 56.2) / 1.9)))
        cam_look(sunit(sll(52, -8)) * (ER + 21500 - 2000 * k), sunit(sll(40, -8)) * ER * 0.8, 38)
    elif 34.65 <= t < 39.1:  # S10 wire = antenna; the pulse arrives at the avionics box
        k = (t - 34.65) / 4.45; IN_LAB[0] = True; vis(False, False, False, False); lab_set(["floor", "g10", "lights_lab"]); LAB.update_wire(t)
        cam_look(cl(lerp(-3.5, 0.8, smooth(k)), lerp(3.2, 1.9, smooth(k)), lerp(7, 4.4, smooth(k))), cl(lerp(-1.5, 3.1, smooth(k)), 0.3, 0), 40)
        emit("w", cl(-5.5, 0.4, 1.7)); emit("c", cl(3.2, 1.0, 0))
    elif 42.9 <= t < 49.5:  # S12 metal jacket: the pulse runs on the braid into the airframe
        k = (t - 42.9) / 6.6; IN_LAB[0] = True; vis(False, False, False, False); lab_set(["floor", "g12", "lights_lab"]); LAB.update_shield(t)
        cam_look(cl(lerp(-5.5, 3.5, smooth(k)), lerp(2.6, 2.0, smooth(k)), lerp(4.8, 4.6, smooth(k))), cl(lerp(-2, 5.8, smooth(k)), 0.8, 0), 40)
        emit("j", cl(-3, 1.45, 0.4)); emit("cu", cl(3.0, 0.8, 0)); emit("af", cl(8.1, 3.5, 0))
    elif 49.5 <= t < 53.15:  # S13 radios alive
        k = (t - 49.5) / 3.65; IN_LAB[0] = True; vis(False, False, False, False); lab_set(["room", "lights_room"]); LAB.fold(0); LAB.place_meals(0)
        cam_look(cl(lerp(-3.5, -7.5, smooth(k)), lerp(3.4, 2.6, smooth(k)), lerp(1.2, 3.0, smooth(k))), cl(-9.4, 0.2, -0.3), 44)
        emit("rd", cl(-9, 1.0, -0.8))
    elif 53.15 <= t < 56.05 or 58.35 <= t < 59.75:  # S14 fuel tank draining with real slosh / empty
        dry = t >= 58.35; k = ((t - 58.35) / 1.4) if dry else ((t - 53.15) / 2.9); IN_LAB[0] = True; vis(False, False, False, False); lab_set(["floor", "tank", "lights_tank"])
        level = max(0.02, fuel_level(t)); LAB.update_tank(t, level, 58.35 if dry else 53.15 - 1.0)
        if dry: cam_look(cl(-5.0, 3.0, 8.4), cl(0, 0.6, 0), 40); emit("dry", cl(0, 1.3, 0))
        else: cam_look(cl(lerp(-9.5, -6.5, smooth(k)), lerp(3.6, 3.0, smooth(k)), lerp(9.8, 8.6, smooth(k))), cl(0, 0.8, 0), 40); emit("g", cl(0, 2.1, 0))
    elif 82.05 <= t < 89.85:  # S21 meals, doctor, operating table
        IN_LAB[0] = True; vis(False, False, False, False); lab_set(["room", "lights_room"])
        LAB.place_meals(round(2000 * smooth((t - 82.3) / 3.3))); LAB.fold(smooth((t - 88.2) / 1.1))
        seg = 0 if t < 85.2 else (1 if t < 87.2 else 2)
        if seg == 0:
            u = smooth((t - 82.05) / 3.2); cam_look(cl(lerp(1.0, 5.5, u), 2.4, 4.6), cl(lerp(3, 5.5, u), -0.2, -0.8), 44)
        elif seg == 1:
            u = smooth((t - 85.2) / 2.0); cam_look(cl(lerp(1.0, -2.6, u), 3.6, 4.2), cl(lerp(3.5, -3, u), 0, -1.2), 44)
        else:
            u = smooth((t - 87.2) / 2.6); cam_look(cl(lerp(-5.5, -1.2, u), lerp(2.4, 3.0, u), lerp(3.2, 2.4, u)), cl(-2.6, -0.3, -2.1), 44)
        emit("dr", LAB.doc.matrix_world.translation + Vector((0, 0, 1.9))); emit("ot", cl(-2.6, 0.6, -1.9))
    elif 11.7 <= t < 22.8:  # ground: the president has minutes; own stairs unfold; nothing borrowed
        vis(True, False, False, False); hide_tree(ground_set, False); hide_tree(gear, False); afn.location = (0, 0, 0); afn.rotation_euler = (0, 0, 0); set_door(0); set_latch(0)
        o = smooth((t - 17.6) / 0.9); e = smooth((t - 18.4) / 1.6) if t < 20.25 else 1.0
        set_stair(o, e); place_crew(t, 12.0, 20.4); stairs_up = e
        if t < 15.15:
            k = (t - 11.7) / 3.45
            cam_look(Vector((lerp(-92, -66, smooth(k)), lerp(-58, -42, smooth(k)), GZ + 1.7)), Vector((lerp(-14, -16, k), lerp(-8, -6, k), GZ + 4.5)), 38)
        elif t < 20.25:
            k = (t - 15.15) / 5.1
            cam_look(Vector((lerp(-40, -31, smooth(k)), lerp(-26, -19, smooth(k)), lerp(GZ + 1.4, GZ + 2.2, smooth(k)))), Vector((-13.5, lerp(-4, -3, k), lerp(GZ + 3.6, GZ + 3.9, k))), lerp(40, 36, smooth(k)))
            emit("stair", Vector((STX, -1.0 - 3 * math.cos(ST_A), STH - 3 * math.sin(ST_A))))
        else:
            k = (t - 20.25) / 2.55
            cam_look(Vector((lerp(-30, -75, smooth(k)), lerp(-16, -48, smooth(k)), lerp(GZ + 1.6, GZ + 4.0, smooth(k)))), Vector((lerp(-12, -4, k), -2, lerp(GZ + 4.5, GZ + 6.0, k))), 38)
    elif 39.1 <= t < 42.9:  # S11 238 miles of wire: x-ray of the real airframe
        k = (t - 39.1) / 3.8; vis(True, False, False, False); afn.location = (0, 0, 0); afn.rotation_euler = (0, 0, 0); set_door(0); set_latch(0)
        set_xray(True); wires_on(clamp((t - 39.3) / 1.8)); an = lerp(-0.85, -0.25, smooth(k))
        cam_look(Vector((math.cos(an) * 215 - 40, math.sin(an) * 215, lerp(52, 30, smooth(k)))), Vector((0, 0, 0)), 34)
    elif 22.8 <= t < 24.9:  # S7 in the air a bigger problem
        k = (t - 22.8) / 2.1; vis(True, False, False, True); afn.location = ph; af_attitude(t); set_door(0); set_latch(0)
        cam_look(ph + Vector((lerp(-70, -40, smooth(k)), lerp(-85, -55, smooth(k)), lerp(2, 6, smooth(k)))), ph + Vector((8, 0, 2)), 38)
    elif 59.75 <= t < 62.05:  # S15 the small door is for
        k = (t - 59.75) / 2.3; vis(True, False, False, True); afn.location = ph; af_attitude(t, 0.5); set_door(smooth((t - 61.2) / 0.8) * 0.2); set_latch(0)
        rp = rpos()
        cam_look(ph + NOSE_TOP + Vector((lerp(10, 5, smooth(k)), lerp(-9, -3.5, smooth(k)), lerp(6, 2.4, smooth(k)))), ph + NOSE_TOP, 34)
        emit("door2", rp)
    elif 62.05 <= t < 65.15:  # S16 plane closes in behind a tanker
        k = (t - 62.05) / 3.1; e = smooth(k); vis(True, True, False, True); set_door(smooth((t - 62.3) / 0.9)); set_latch(0)
        tp = formation(t, Vector((lerp(-34, -6, e), lerp(-5, 0, e), lerp(-3, 0, e))), 0.0, down=0.12)
        cam_look(tp + Vector((lerp(-10, -50, smooth(k)), lerp(-95, -70, smooth(k)), lerp(30, 14, smooth(k)))), tp + Vector((lerp(-30, -42, smooth(k)), 0, -8)), 40)
        emit("tn", tp + Vector((5, 0, 5)))
    elif 65.15 <= t < 68.05:  # S17 pipe with two small wings
        k = (t - 65.15) / 2.9; vis(True, True, False, True); set_door(1.0); set_latch(0)
        tp = formation(t, Vector((-6, 0, 0)), lerp(0.0, 0.6, smooth((t - 66.0) / 1.5)), down=lerp(0.12, BOOM_DOWN, smooth((t - 65.25) / 1.1)))
        pvw = tpos_(bm1["pv"]); mid = (pvw + DOCK_TIP[0]) * 0.5
        cam_look(mid + Vector((lerp(6, 0, smooth(k)), lerp(-52, -40, smooth(k)), lerp(8, 3, smooth(k)))), mid + Vector((lerp(-1, -3, smooth(k)), 0, -1.5)), 36)
        emit("rv", tpos_(bm1["rud"][0]))
    elif 68.05 <= t < 71.6:  # S18 operator flies the pipe into the socket
        k = (t - 68.05) / 3.55; e = smooth((t - 68.9) / 2.3); vis(True, True, False, True); set_door(1.0); set_latch(0)
        tp = formation(t, Vector((lerp(-4.5, 0, e), lerp(0.3, 0, e), lerp(0.3, 0, e))), 0.6, rud=0.1 * math.sin(t * 3.1))
        tipw = tpos_(tip1); pvw = tpos_(bm1["pv"]); mid = (pvw + DOCK_TIP[0]) * 0.5; u = smooth((t - 69.8) / 1.4)
        # wide side view first (tanker tail, operator station, whole boom), then in on the nozzle as it seats
        cw = mid + Vector((0, -46, 2)); tw = mid + Vector((1.5, 0, 1.5)); cc = tipw + Vector((lerp(-9, -8, k), lerp(-8, -7, k), lerp(3.5, 2.5, k))); tc = tipw + Vector((2, 0, 1))
        cam_look(cw.lerp(cc, u), tw.lerp(tc, u), lerp(36, 34, u))
        emit("op", pvw + Vector((4.5, 0, -0.4)))  # boom operator's station: underside of the aft fuselage, just forward of the boom hinge
    elif 71.6 <= t < 75.75:  # S19 latches grab, fuel pours in
        k = (t - 71.6) / 4.15; vis(True, True, False, True); set_door(1.0); set_latch(smooth((t - 71.7) / 0.5))
        tp = formation(t, Vector((0, 0, 0)), 0.6, rud=0.05 * math.sin(t * 2.3)); rp = rpos()
        cam_look(rp + Vector((lerp(-11, -7, smooth(k)), lerp(-13, -9, smooth(k)), lerp(3.0, 2.0, smooth(k)))), rp + Vector((lerp(3.5, 2.0, smooth(k)), 0, lerp(3.2, 1.6, smooth(k)))), 38)
        emit("lt", rp)
    elif 75.75 <= t < 82.05:  # S20 second tanker takes its place
        k = (t - 75.75) / 6.3; sw = smooth((t - 80.5) / 1.5); vis(True, True, sw > 0.02, True); set_door(1.0); set_latch(1.0)
        tp = formation(t, Vector((0, 0, 0)), 0.6)
        kcn.location = tp + Vector((lerp(0, 80, sw), lerp(0, -45, sw), lerp(0, 25, sw))); boom_pose(bm1, lerp(BOOM_DOWN, 0.15, sw), lerp(0.6, 0, sw))
        kc2n.location = tp + Vector((lerp(-150, 0, sw), lerp(70, 0, sw), lerp(-10, 0, sw))); kc2n.rotation_euler = (0, math.radians(1.0), 0); boom_pose(bm2, BOOM_DOWN, 0.6)
        cam_look(tp + Vector((lerp(-70, -20, smooth(k)), lerp(-125, -105, smooth(k)), lerp(28, 22, smooth(k)))), tp + Vector((-32, 0, 10)), 44)
    elif 89.85 <= t < 97.25:  # S22 it never has to land (golden hour)
        k = (t - 89.85) / 7.4; vis(True, True, False, True); set_door(1.0); set_latch(1.0)
        tp = formation(t, Vector((0, 0, 0)), 0.6); an = lerp(-0.6, 0.9, smooth(k)); c = tp + Vector((-25, 0, 0))
        cam_look(c + Vector((math.cos(an) * 120, -math.sin(an) * 130, lerp(6, 36, smooth(k)))), c, 32)
        emit("yr", c + Vector((0, 0, 8)))
    elif 97.25 <= t < 99.3:  # S23 but just in case...
        k = (t - 97.25) / 2.05; vis(True, False, False, True); afn.location = ph; af_attitude(t, 0.4); set_door(smooth((t - 97.9) / 1.0) * 0.8); set_latch(0)
        rp = rpos()
        cam_look(ph + NOSE_TOP + Vector((lerp(8, 4.5, smooth(k)), lerp(-6, -2.5, smooth(k)), lerp(3.6, 1.8, smooth(k)))), ph + NOSE_TOP, 30)
    else: return False
    return True

def env_for(t):
    if IN_SPACE[0]: return 32.0, 215.0, -0.6
    if IN_LAB[0]: return 32.0, 215.0, (-1.1 if _lab_state[0] and 'room' in _lab_state[0] else -0.9)
    if 39.1 <= t < 42.9: return 32.0, 215.0, 0.0
    if 11.7 <= t < 22.8: return 9.0, 205.0, -1.7        # dawn on the apron
    if 89.85 <= t < 97.25: return 5.5, 250.0, -1.0      # golden hour
    return 32.0, 215.0, -2.35
def apply_env(t):
    bg.inputs["Strength"].default_value = 0.0 if 39.1 <= t < 42.9 else BG_STR
    e, r, x = env_for(t); sky.sun_elevation = math.radians(e); sky.sun_rotation = math.radians(r); sc.view_settings.exposure = x

def shot_pose(t):
    SPC.show(False); space_clear()
    r = _shot_pose(t)
    set_hl(hl_amount(t) if r else 0.0); set_flow(t)
    CLOUDS.hide_render = IN_SPACE[0] or IN_LAB[0] or (11.7 <= t < 22.8) or (39.1 <= t < 42.9) or not CLOUDS_ON
    if not IN_LAB[0]: lab_set(None)
    sc.world = SPC.world if IN_SPACE[0] else (LAB.world if IN_LAB[0] else sky_world)
    if not (39.1 <= t < 42.9): wires_off()
    return r

def render_range(a, b, outdir):
    os.makedirs(outdir, exist_ok=True); os.makedirs(outdir + "_meta", exist_ok=True)
    ci, cn = [int(x) for x in os.environ.get("CHUNK", "0/1").split("/")]; n_done = 0; t_start = time.time()
    A_RANGES = [(0, 99.3)]
    frames = [f for f in range(a, b) if any(x * FPS <= f < y * FPS for x, y in A_RANGES)]
    frames = frames[ci::cn]
    print("FRAMES", len(frames), flush=True)
    for f in frames:
        p = os.path.join(outdir, "%05d.png" % f)
        if os.path.exists(p): continue
        t = f / FPS
        if not shot_pose(t): continue
        apply_env(t)
        sc.cycles.seed = f; bpy.context.view_layer.update()
        cam = sc.camera; meta = {}
        from bpy_extras.object_utils import world_to_camera_view
        for k_, pt in LABELS.items():
            v = world_to_camera_view(sc, cam, Vector(pt)); meta[k_] = [v.x, 1 - v.y, v.z]
        json.dump(meta, open(os.path.join(outdir + "_meta", "%05d.json" % f), "w"))
        sc.render.filepath = p; bpy.ops.render.render(write_still=True)
        n_done += 1; print("FRAME", f, "done", n_done, "of", len(frames), "avg s/frame", round((time.time() - t_start) / n_done, 1), flush=True)

if __name__ == "__main__":
    a, b, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    ft = [float(x) for x in os.environ.get("STILLS", "").split(",") if x]
    if ft:
        os.makedirs(out, exist_ok=True)
        for t in ft:
            f = round(t * FPS); p = os.path.join(out, "%05d.png" % f)
            if shot_pose(t):
                if os.environ.get('DBG'):
                    c = kcn.location + Vector((-40, -150, 25)); cam_look(c, kcn.location + Vector((-40, 0, -5)), 40)
                if os.environ.get('DBGTAIL'):
                    ox, oy, oz, fv = [float(x) for x in os.environ['DBGTAIL'].split(',')]; tp_ = tpos_(bm1["pv"]); cam_look(tp_ + Vector((ox, oy, oz)), tp_, fv)
                if os.environ.get('DBGREC'):
                    ox, oy, oz, fv = [float(x) for x in os.environ['DBGREC'].split(',')]; rp_ = rpos(); cam_look(rp_ + Vector((ox, oy, oz)), rp_, fv)
                apply_env(t)
                sc.cycles.seed = f; bpy.context.view_layer.update(); sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    else: render_range(a, b, out)
