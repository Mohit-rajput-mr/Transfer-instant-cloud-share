# Inside: the cabin (panels, windows you can see the sky through, bins, seats, oxygen masks), a slice of the hull, the door, the elephants.
from core import *
from air import *
from people import *
import numpy as np
CB = {}; PITCH = .80; SEATY = 1.075; WH = .533
def plastic(name, rgb, rough=.42, coat=0.0, bump=.02):
    m = flat(name, rgb, rough); N, L = nodes(m); b = N["Principled BSDF"]; b.inputs["Coat Weight"].default_value = coat; tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 420; nz.inputs["Detail"].default_value = 2; L.new(tc.outputs["Object"], nz.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump * 4; bp.inputs["Distance"].default_value = .001; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"]); return m
def cloth(name, rgb, scale=900, rough=.9):
    m = flat(name, rgb, rough); N, L = nodes(m); b = N["Principled BSDF"]; b.inputs["Sheen Weight"].default_value = .35; tc = N.new("ShaderNodeTexCoord"); w = N.new("ShaderNodeTexNoise"); w.inputs["Scale"].default_value = scale; w.inputs["Detail"].default_value = 3; L.new(tc.outputs["Object"], w.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .5; bp.inputs["Distance"].default_value = .002; L.new(w.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (*[c * .72 for c in rgb], 1); mx.inputs["B"].default_value = (*[min(1, c * 1.25) for c in rgb], 1); L.new(w.outputs["Fac"], mx.inputs["Factor"]); L.new(mx.outputs["Result"], b.inputs["Base Color"]); return m
def wall_y(z): return 1.90 - .10 * max(0, (z - .95)) ** 1.7 * 2.4 - .05 * max(0, .6 - z)
def side_panel(name, mat, cl):
    """One sidewall panel with a real window opening (a deep soft reveal), built as a fine relief."""
    nx, nz_ = 48, 124; vs, fs, z0, z1 = [], [], .10, 1.60; ZC = 1.04; hw, hh_, rr = .118, .178, .105
    def sd(x, z): qx, qz = abs(x) - (hw - rr), abs(z - ZC) - (hh_ - rr); return math.hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - rr
    keep = {}
    for j in range(nz_ + 1):
        for i in range(nx + 1):
            x = -WH / 2 + WH * i / nx; z = z0 + (z1 - z0) * j / nz_; d = sd(x, z); e = .085 * sm(1 - clamp(d / .055)) ; g = .006 * sm(1 - clamp((WH / 2 - abs(x)) / .006)); keep[(i, j)] = d
            if abs(d) < .0095:       # sit exactly on the edge of the opening: a clean oval, no steps
                h_ = 1e-4; gx, gz = (sd(x + h_, z) - d) / h_, (sd(x, z + h_) - d) / h_; x, z = x - gx * d, z - gz * d; keep[(i, j)] = 0.0; d = 0.0
            vs.append((x, wall_y(z) + e + g + (.004 if abs(d - .075) < .004 else 0), z))
    for j in range(nz_):
        for i in range(nx):
            if min(keep[(i, j)], keep[(i + 1, j)], keep[(i, j + 1)], keep[(i + 1, j + 1)]) < -1e-6: continue
            a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    return mesh_obj(name, vs, fs, mat, smooth=True, coll=cl)
def strip(name, prof, x0, x1, mat, cl, sgn=1, cuts=1, smooth=True):
    n = len(prof); vs = [(x0 + (x1 - x0) * k / cuts, sgn * y, z) for k in range(cuts + 1) for y, z in prof]; fs = [(k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i) for k in range(cuts) for i in range(n - 1)]; o = mesh_obj(name, vs, fs, mat, coll=cl)
    if smooth: smooth_by_angle(o, 40)
    return o
def arc(cx, cz, r, a0, a1, n=8): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def build_mask(cl):
    """An oxygen cup: yellow silicone, clear valve, thin tube."""
    y = plastic("mask_y", (.95, .62, .04), .35, .2); b = y.node_tree.nodes["Principled BSDF"]; b.inputs["Subsurface Weight"].default_value = .25; b.inputs["Subsurface Radius"].default_value = (.02, .012, .004); w = plastic("mask_w", (.85, .87, .88), .3); prof = [(.036, 0), (.041, .004), (.042, .012), (.036, .020), (.033, .055), (.030, .062), (.022, .066), (.0005, .067)]; sg = 40; n = len(prof)
    vs = [(r * math.cos(2 * math.pi * k / sg), r * math.sin(2 * math.pi * k / sg), z) for k in range(sg) for r, z in prof]; fs = [(k * n + i, ((k + 1) % sg) * n + i, ((k + 1) % sg) * n + i + 1, k * n + i + 1) for k in range(sg) for i in range(n - 1)]; o = mesh_obj("mask", vs, fs, y, smooth=True, coll=cl); v = [cyl("mv%d" % i, (.014 * math.cos(a), .014 * math.sin(a), .064), (.014 * math.cos(a), .014 * math.sin(a), .072), .008, w, cl, 16) for i, a in enumerate((0, 2.1, 4.2))]
    bag = bpy.data.materials.new("mbag"); bag.use_nodes = True; bb = bag.node_tree.nodes["Principled BSDF"]; bb.inputs["Base Color"].default_value = (.9, .94, .96, 1); bb.inputs["Alpha"].default_value = .32; bb.inputs["Roughness"].default_value = .15; bg = sphere("mbagm", (0, 0, .118), .034, bag, cl, 24, 14, (1.0, .55, 1.55))
    return bake_join([o, *v, bg], "mask", cl)
def bake_join(obs, name, cl):
    bpy.context.view_layer.update()
    for o in obs: q = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(q); o.matrix_world = Matrix()
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); r = bpy.context.view_layer.objects.active; r.name = name; move_to(r, cl); return r
def headcover(m):
    """The orange head cover, as a clean sewn edge across the top of the backrest."""
    N, L = nodes(m); b = N["Principled BSDF"]; src = b.inputs["Base Color"].links[0].from_socket; tc = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0]); f = mth(N, L, "GREATER_THAN", mth(N, L, "SUBTRACT", s.outputs[2], mth(N, L, "MULTIPLY", s.outputs[0], .25)), .93); sm_ = mth(N, L, "LESS_THAN", mth(N, L, "ABSOLUTE", mth(N, L, "SUBTRACT", mth(N, L, "SUBTRACT", s.outputs[2], mth(N, L, "MULTIPLY", s.outputs[0], .25)), .942)), .0022); mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["B"].default_value = (.80, .24, .04, 1); L.new(src, mx.inputs["A"]); L.new(f, mx.inputs["Factor"]); m2 = N.new("ShaderNodeMix"); m2.data_type = "RGBA"; m2.inputs["B"].default_value = (.35, .10, .02, 1); L.new(mx.outputs["Result"], m2.inputs["A"]); L.new(sm_, m2.inputs["Factor"]); L.new(m2.outputs["Result"], b.inputs["Base Color"])
def build_seat(cl):
    o = glb_mesh(A("glb", "seat.glb"), "seat3", cl, mw=Matrix.Scale(.209, 4) @ Matrix.Translation((.9, -5.6, 2.71))); fab = cloth("seat_f", (.028, .050, .115)); headcover(fab); org = cloth("seat_o", (.80, .24, .04)); gr = plastic("seat_g", (.30, .31, .33), .35, .2); mt = flat("seat_m", (.55, .56, .58), .25, 1.0); mp = {"Dark_fabric": fab, "Material.001": gr, "Material.002": org, "Material.003": gr, "Material.004": mt}
    for i, m in enumerate(o.data.materials): o.data.materials[i] = next((v for k, v in mp.items() if m.name.startswith(k)), gr)
    return o
SEATS = lambda r, i, side: V((-3.2 + r * PITCH, side * (SEATY + (i - 1) * .46), 0))      # row 0.. ; i 0 aisle, 1 middle, 2 window; side -1 right wing, +1 left wing
def build_cabin(cl, who):
    pan = plastic("c_pan", (.80, .79, .76)); binm = plastic("c_bin", (.84, .84, .83), .25, .4); dk = plastic("c_dk", (.09, .10, .12), .5); carpet = cloth("c_carpet", (.045, .055, .085), 300); led = val_emit("c_led", (1.0, .80, .58), 3.0); CB["led"] = led; led2 = val_emit("c_led2", (.55, .72, 1.0), 1.0); CB["led2"] = led2; mets = flat("c_met", (.7, .71, .73), .25, 1.0); X0, X1 = -5.0, 5.4; p0 = side_panel("panel", pan, cl); n = int((X1 - X0) / WH)
    for s in (1, -1):
        for i in range(n):
            o = p0 if (i == 0 and s == 1) else bpy.data.objects.new("pan", p0.data)
            if o is not p0: cl.objects.link(o)
            o.location.x = X0 + WH * (i + .5); o.scale.y = s
            if (i * 7 + (3 if s > 0 else 0)) % 9 == 4:   # a few blinds half down
                z = 1.23 - .10; bl = box("blind", (o.location.x, s * (wall_y(1.04) + .07), 1.16), (.25, .006, .15), pan, cl, .002)
        strip("binbox", [(1.80, 1.58), (1.66, 1.545), (1.30, 1.53)] + arc(1.10, 1.61, .08, 270, 180, 6) + [(1.00, 1.80)] + arc(1.10, 1.88, .10, 180, 110, 6) + [(1.10, 2.02)], X0, X1, binm, cl, s); strip("cove", [(1.10, 2.02), (1.02, 2.045), (.95, 2.05)], X0, X1, led, cl, s); strip("ceil", [(.95, 2.05), (.80, 2.12), (.45, 2.17), (0, 2.18)], X0, X1, pan, cl, s); strip("wash", [(1.80, 1.585), (1.795, 1.60)], X0, X1, led2, cl, s); strip("dado", [(1.86, 0), (1.885, .06), (1.87, .115)], X0, X1, dk, cl, s)
        for i in range(12): x = X0 + .4 + i * .92; box("binline", (x, s * 1.0005, 1.80), (.006, .010, .33), dk, cl); box("latch", (x + .46, s * 1.012, 1.655), (.10, .010, .028), mets, cl, .003)
        for r in range(10):
            x = -3.2 + r * PITCH; psu = box("psu", (x + .1, s * 1.42, 1.527), (.50, .24, .014), pan, cl, .004)
            for k in range(3): cyl("air%d" % k, (x - .02, s * (1.34 + k * .08), 1.522), (x - .02, s * (1.34 + k * .08), 1.505), .017, dk, cl, 18); cyl("rl%d" % k, (x + .10, s * (1.34 + k * .08), 1.522), (x + .10, s * (1.34 + k * .08), 1.516), .013, led, cl, 14)
    box("floor", (0, 0, -.02), (X1 - X0, 3.9, .04), carpet, cl); box("endwall", (X1, 0, 1.1), (.05, 3.9, 2.4), pan, cl); box("endwall2", (X0, 0, 1.1), (.05, 3.9, 2.4), pan, cl); box("curt", (X1 - .05, 0, 1.0), (.03, .56, 1.98), cloth("c_cur", (.03, .055, .13), 200), cl); seat = build_seat(cl)
    for r in range(10):
        for s in (1, -1):
            o = seat if r == 0 and s == 1 else bpy.data.objects.new("seat", seat.data)
            if o is not seat: cl.objects.link(o)
            o.location = (-3.2 + r * PITCH, s * SEATY, 0)
    CB["who"] = []
    for key, r, i, s, clip in who: P_ = avatar(key, f"cab_{key}_{r}{i}{s}", cl, SEATS(r, i, s), 90); CB["who"].append((P_, clip, r, i, s))
    mk = build_mask(cl); mk.hide_render = True; CB["masks"] = []; tube = flat("mtube", (.85, .86, .84), .4)
    for r in range(10):
        for s in (1, -1):
            for i in range(3): o = bpy.data.objects.new("mk", mk.data); cl.objects.link(o); c = cyl("mt", (0, 0, 0), (0, 0, 1), .0022, tube, cl, 6); CB["masks"].append((o, c, r, i, s))
    CB["key"] = area_light("cab_key", (0, 0, 2.10), (0, 0, 0), .7, 150, (1, .90, .78), cl, "RECTANGLE", 8.0)
def seat_pose(P_, clip, t, r, i, s, off=0): act(P_, clip, t, off=off, loc=SEATS(r, i, s) + V((.07, s * .02 if i == 2 else 0, 0)), rz=90, sit=.56 if clip[0] == "f" else .52)
def cabin_people(t, only=None):
    for n, (P_, clip, r, i, s) in enumerate(CB["who"]):
        if only is None or n in only: seat_pose(P_, clip, t, r, i, s, off=n * 47)
def masks(t, t0, worn=()):
    """Masks fall at t0 (staggered), swing and settle. worn: people who hold one to the face."""
    for n, (o, c, r, i, s) in enumerate(CB["masks"]):
        u = t - t0 - (n * 37 % 17) * .022; hid = u <= 0; o.hide_render = c.hide_render = hid
        if hid: continue
        top = V((-3.2 + r * PITCH + .16, s * (SEATY + (i - 1) * .30 + .14), 1.52)); L_ = .50 * min(1.0, 4.9 * u * u / .50); L_ += .06 * math.exp(-u * 3) * math.sin(u * 16) if L_ >= .5 else 0; a = .30 * math.exp(-u * .7) * math.sin(u * 5.2 + n); b = .22 * math.exp(-u * .8) * math.sin(u * 4.4 + n * 2.1); d = V((math.sin(a), math.sin(b), -math.cos(a) * math.cos(b))); p = top + d * max(.02, L_); o.location = p; o.rotation_euler = (b + math.pi * 0, -a, n * 1.3); c.location = (top + p) / 2; c.scale = (1, 1, max(.02, (top - p).length)); c.rotation_mode = "QUATERNION"; c.rotation_quaternion = V((0, 0, 1)).rotation_difference((top - p).normalized())
def wear(P_, k=1.0, drop=None):
    """Put a free mask on this person's face."""
    a = P_["arm"]; hb = a.pose.bones["Bip01 Head"]; M = a.matrix_world @ hb.matrix; return M
def build_barrel(cl):
    """Two metres of hull, cut open: skin, frames, stringers, floor, two rows of seats."""
    prim = flat("b_prim", (.42, .50, .20), .5); skin = flat("b_skin", (.86, .87, .88), .22); skin.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .5; alu = steel_mat("b_alu", (.70, .71, .72), .3); ins = cloth("b_ins", (.62, .60, .50), 60); R_ = 2.05; X = 1.3; O = []; sg = 128
    def tube(nm, r0, r1, x0, x1, m, seg=sg): vs = [(x, r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg)) for k in range(seg) for x, r in ((x0, r0), (x1, r0), (x1, r1), (x0, r1))]; fs = [(k * 4 + i, k * 4 + (i + 1) % 4, ((k + 1) % seg) * 4 + (i + 1) % 4, ((k + 1) % seg) * 4 + i) for k in range(seg) for i in range(4)]; o = mesh_obj(nm, vs, fs, m, coll=cl); smooth_by_angle(o, 30); O.append(o); return o
    tube("bs", R_, R_ - .012, -X, X, skin); [tube("bf%d" % i, R_ - .015, R_ - .12, -X + .02 + i * .515, -X + .045 + i * .515, prim) for i in range(6)]; [tube("bfl%d" % i, R_ - .105, R_ - .12, -X - .02 + i * .515, -X + .09 + i * .515, prim) for i in range(6)]
    for k in range(52): a = 2 * math.pi * k / 52; o = box("st%d" % k, (0, (R_ - .03) * math.cos(a), (R_ - .03) * math.sin(a)), (2 * X, .012, .034), prim, cl); o.rotation_euler = (a - math.pi / 2, 0, 0); O.append(o)
    zf = -.42; O += [box("fl", (0, 0, zf - .02), (2 * X, 3.86, .035), cloth("b_carp", (.05, .06, .09), 300), cl), *[box("fb%d" % i, (-X + .03 + i * .515, 0, zf - .12), (.03, 3.80, .16), alu, cl) for i in range(6)]]
    o = bpy.data.objects.get("seat3")
    for r in range(3):
        for s in (1, -1): q = bpy.data.objects.new("bseat", o.data); cl.objects.link(q); q.location = (-.75 + r * PITCH, s * 1.02, zf); O.append(q)
    for k in (-1, 1):
        for i in range(5): O.append(cyl("bw%d%d" % (k, i), (-1.03 + i * .515, k * (R_ - .02), .55), (-1.03 + i * .515, k * (R_ + .004), .55), .13, flat("b_win%d%d" % (k, i), (.03, .05, .07), .05), cl, 32))
    e = bpy.data.objects.new("BARREL", None); cl.objects.link(e); [setattr(x, "parent", e) for x in O]; CB["barrel"] = e; CB["bwin"] = O[-10:]
def build_door(cl):
    """The cabin door on its own, 1.07 x 1.9 m, seen from inside, held in a steel frame."""
    pan = plastic("d_pan", (.80, .80, .78), .4, .2); mt = flat("d_mt", (.72, .73, .75), .22, 1.0); red = flat("d_red", (.75, .05, .03), .4); gl = flat("d_gl", (.02, .03, .045), .03); fr = steel_mat("d_fr", (.45, .46, .48), .35)
    d = rrect_prism("doorp", 1.07, 1.9, .16, .20, pan, cl, 12, .03); d.rotation_euler = (math.pi / 2, 0, math.pi / 2); d.location = (0, 0, 1.05); w = rrect_prism("doorw", .26, .40, .02, .11, gl, cl, 12, .004); w.rotation_euler = d.rotation_euler; w.location = (.085, 0, 1.42); w2 = rrect_prism("doorw2", .33, .47, .03, .14, mt, cl, 12, .008); w2.rotation_euler = d.rotation_euler; w2.location = (.078, 0, 1.42)
    p = rrect_prism("doorb", .86, .46, .16, .10, plastic("d_pan2", (.70, .71, .72), .45), cl, 10, .04); p.rotation_euler = d.rotation_euler; p.location = (.14, 0, .42); h = rrect_prism("doorh", .10, .44, .05, .045, mt, cl, 10, .012); h.rotation_euler = d.rotation_euler; h.location = (.13, .30, .98); hh2 = rrect_prism("doorh2", .06, .20, .03, .028, red, cl, 10, .008); hh2.rotation_euler = d.rotation_euler; hh2.location = (.165, .30, .98)
    for y in (-.72, .72): box("dpost", (-.03, y, 1.15), (.22, .16, 2.3), fr, cl, .015)
    box("dtop", (-.03, 0, 2.22), (.22, 1.6, .18), fr, cl, .015); box("dbase", (-.03, 0, .04), (.6, 1.9, .08), fr, cl, .015); CB["door"] = [d, w, w2, p, h, hh2]
def build_elephants(cl):
    a = glb_mesh(A("glb", "elephant.glb"), "ele", cl); co = np.zeros(len(a.data.vertices) * 3); a.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3); lo, hi = co.min(0), co.max(0); k = 3.05 / (hi - lo)[2]; a.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -lo[1], -lo[2]))); a.data.update()      # tusk tips at y = 0, walking toward -y
    for p in a.data.polygons: p.use_smooth = True
    a.rotation_mode = "XYZ"; b = bpy.data.objects.new("ele2", a.data); cl.objects.link(b); CB["ele"] = (a, b)
