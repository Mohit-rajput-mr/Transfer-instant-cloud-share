# The rooms with people: the Queen's Chamber (true size: 5.75 x 5.23 m, ridge at 6.26 m, niche in the east wall, shaft in the south
# wall) with the team at the shaft, and the workshop with the clear test shaft. x = east, y = north, z = up; floor centre = origin.
from core import *
from core import _img
from robot import link, curve2d, R as ROB, rbox, torus
from stone import limestone, sheet, fbm, nz, chip
import robot
H = {}
def TR(*v): return Matrix.Translation(V(v))
def SC(s): return Matrix.Scale(s, 4)
def tick(): bpy.context.view_layer.update()
def place(o, loc, rot=(0, 0, 0), s=None):
    o.location = loc; o.rotation_mode = "XYZ"; o.rotation_euler = rot
    if s is not None: o.scale = (s, s, s) if isinstance(s, (int, float)) else s
    return o
def dup(o, cl, loc, rz=0.0, s=None):
    n = o.copy(); cl.objects.link(n); n.location = loc; n.rotation_euler = (0, 0, math.radians(rz)); n.hide_render = False
    if s: n.scale = (s, s, s)
    return n
def ph(a, cl, keep=None, mw=None, name=None): return glb_mesh(A("ph", a, a + ".gltf"), name or a, cl, keep=keep, mw=mw)
def glb(a, cl, keep=None, mw=None, name=None): return glb_mesh(A("glb", a + ".glb"), name or a, cl, keep=keep, mw=mw)
def ground(o, cx=True):
    vs = [v.co for v in o.data.vertices]; lo = [min(v[i] for v in vs) for i in range(3)]; hi = [max(v[i] for v in vs) for i in range(3)]
    o.data.transform(TR(-(lo[0] + hi[0]) / 2 if cx else 0, -(lo[1] + hi[1]) / 2 if cx else 0, -lo[2])); return o
def pic_mat(name, img, glow=0.0, rough=0.5, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tx = N.new("ShaderNodeTexImage"); tx.image = img; tx.extension = "EXTEND"; uv = N.new("ShaderNodeTexCoord"); L.new(uv.outputs["UV"], tx.inputs["Vector"]); m["tex"] = tx.name; b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.04
    if glow > 0: b.inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1); L.new(tx.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = glow
    else: L.new(tx.outputs["Color"], b.inputs["Base Color"])
    return m
def show(m, img): m.node_tree.nodes[m["tex"]].image = img
def quad(name, w, h, mat, cl):
    vs = [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)]; o = mesh_obj(name, vs, [(0, 1, 2, 3)], mat, coll=cl); uv = o.data.uv_layers.new().data
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[i].uv = c
    return o
def clear_mat(name="acrylic", tint=(0.93, 0.98, 0.97)):   # acrylic sheet: see-through, with real reflections and a tinted edge
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; N.remove(N["Principled BSDF"]); t = N.new("ShaderNodeBsdfTransparent"); t.inputs[0].default_value = (*tint, 1); g = N.new("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = 0.03; f = N.new("ShaderNodeFresnel"); f.inputs[0].default_value = 1.38; mx = N.new("ShaderNodeMixShader"); ge = N.new("ShaderNodeNewGeometry"); k = N.new("ShaderNodeMath"); k.operation = "SUBTRACT"; k.inputs[0].default_value = 1; link(nt, ge.outputs["Backfacing"], k.inputs[1]); k2 = N.new("ShaderNodeMath"); k2.operation = "MULTIPLY"; link(nt, f.outputs[0], k2.inputs[0]); link(nt, k.outputs[0], k2.inputs[1])
    link(nt, k2.outputs[0], mx.inputs[0]); link(nt, t.outputs[0], mx.inputs[1]); link(nt, g.outputs[0], mx.inputs[2]); link(nt, mx.outputs[0], N["Material Output"].inputs["Surface"]); return m
# ---------------------------------------------------------------- people
def avatar(key, name, cl, loc, rz, tint=None):
    d = A("rb", key); fbx = [f for f in os.listdir(d) if f.endswith(".fbx")][0]; before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(d, fbx), automatic_bone_orientation=False); new = set(bpy.data.objects) - before
    arm = [o for o in new if o.type == "ARMATURE"][0]; body = max([o for o in new if o.type == "MESH"], key=lambda o: len(o.data.polygons))
    for o in list(new):
        if o is not arm and o is not body: bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = name, name + "_mesh"
    if arm.animation_data and arm.animation_data.action: own = arm.animation_data.action; arm.animation_data.action = None; bpy.data.actions.remove(own)
    fs = os.listdir(d); f = lambda *k: next((os.path.join(d, x) for x in fs if all(q in x for q in k)), None)
    for i, ms in enumerate(body.data.materials):
        n = ms.name.lower()
        if "opacity" in n or "hair" in n:
            c = f("glasses_opacity") if "glass" in n else f("_opacity_color") if not f("glasses_opacity") else next(os.path.join(d, x) for x in fs if "opacity_color" in x and "glasses" not in x)
            if "glass" in n: m = bpy.data.materials.new(name + "_nogl"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.0; body.data.materials[i] = m; continue
            m = bpy.data.materials.new(name + "_op"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; t = N.new("ShaderNodeTexImage"); t.image = _img(c); L.new(t.outputs["Color"], b.inputs["Base Color"]); L.new(t.outputs["Alpha"], b.inputs["Alpha"]); b.inputs["Roughness"].default_value = 0.5
        elif "head" in n: m = tex_mat(name + "_head", f("head_color"), f("head_normal"), 0.5, 0.08)
        else: m = tex_mat(name + "_body", f("body_color"), f("body_normal"), 0.75)
        body.data.materials[i] = m
    move_to(arm, cl); move_to(body, cl); arm.hide_render = True
    P = dict(arm=arm, body=body, loc=V(loc), rz=rz); H[name] = P; arm.rotation_euler = Euler((0, 0, math.radians(rz) - math.pi / 2)); arm.location = P["loc"]; tick(); stand(P); return P
def stand(P, loc=None, rz=None, sit=None):
    a = P["arm"]
    if loc is not None: P["loc"] = V(loc)
    if rz is not None: P["rz"] = rz
    a.rotation_mode = "XYZ"; a.rotation_euler = Euler((0, 0, math.radians(P["rz"]) - math.pi / 2)); a.location = P["loc"]; tick()
    hip = bone_head(a, "Bip01 Pelvis"); a.location.x += P["loc"].x - hip.x; a.location.y += P["loc"].y - hip.y
    if sit is None: a.location.z += P["loc"].z + 0.02 - min(bone_head(a, b).z for b in ("Bip01 L Toe0", "Bip01 R Toe0"))
    else: a.location.z += P["loc"].z + sit - hip.z
    tick()
def act(P, clip, t, speed=1.0, off=0.0, loc=None, rz=None, sit=None):
    load_clip(clip); a, b = CLIPS[clip + "_len"]; n = max(1.0, b - a); f = (t * 30 * speed + off) % (2 * n)
    if f > n: f = 2 * n - f
    eval_action(P["arm"], clip, a + f); stand(P, loc, rz, sit)
def turn_head(P, g, k=1.0, lim=65):
    a = P["arm"]; hb = bone_head(a, "Bip01 Head"); d = (V(g) - hb); yaw = math.degrees(math.atan2(d.x, -d.y)) - P["rz"]; yaw = (yaw + 180) % 360 - 180; yaw = clamp(yaw, -lim, lim) * k; pit = clamp(math.degrees(math.atan2(d.z, math.hypot(d.x, d.y))), -30, 25) * k
    fw = Matrix.Rotation(math.radians(P["rz"] + yaw), 3, "Z") @ V((0, -1, 0)); side = fw.cross(V((0, 0, 1)))
    rot_about(a, "Bip01 Neck", Matrix.Rotation(math.radians(yaw) * 0.45, 3, "Z"), bone_head(a, "Bip01 Neck")); rot_about(a, "Bip01 Head", Matrix.Rotation(math.radians(pit), 3, side) @ Matrix.Rotation(math.radians(yaw) * 0.55, 3, "Z"), bone_head(a, "Bip01 Head"))
def hold(P, side, G, pole=None): reach(P["arm"], side, V(G), V(pole or ((0.5 if side == "L" else -0.5), 0.2, -0.8)))
def grip(P, side, a=0.9):
    for i in (1, 2, 3, 4):
        for j in ("", "1", "2"): curl(P["arm"], f"Bip01 {side} Finger{i}{j}", a * (0.7 if j == "" else 1.0))
def vis(P, on): P["body"].hide_render = not on
# ---------------------------------------------------------------- the Queen's Chamber
QX, QY, QE, QR = 2.875, 2.615, 4.69, 6.26; HOLE = V((0.0, -QY, 1.47)); S_ = 0.205
def ragged(x, z, w, h, seed, amp=0.012):   # inside a hand-broken opening w x h with its corner at 0,0
    q = -0.003 - amp * max(0, nz(x * 14 + seed, z * 14) + 0.6 * nz(x * 40, z * 40 + seed)); return -q < x < w + q and -q < z < h + q
def block_wall(name, o, u, L_, hs, mat, cl, seed, cut=None, fine=0.03, lens=(0.9, 2.1), gap=0.004):
    """A wall of courses hs along direction u from o; every block its own slightly uneven sheet. cut(a, z) True = opening."""
    r = random.Random(seed); z = 0; u = V(u); k = 0
    for h in hs:
        a = -r.uniform(0, 0.9)
        while a < L_ - 0.02:
            w = r.uniform(*lens)
            if name == "qs" and z < HOLE.z < z + h and a < QX + 0.3 < a + w + 0.6: w = QX + 0.92 - a if a < QX - 0.4 else w   # one big block carries the shaft
            w = L_ - a if L_ - a - w < 0.45 else w; a0, a1 = max(a, 0), min(a + w, L_); a += w; w = a1 - a0
            if w < 0.02: continue
            hit = cut and any(cut(a0 + w * i / 24, z + h * j / 24) for i in range(25) for j in range(25)); f = 0.006 if hit and w < 9 and h < 0.9 and "qs" == name else 0.014 if hit else fine; nu, nv = max(4, int(w / f)), max(4, int(h / f)); off = r.uniform(-0.005, 0.005); sd = seed * 10 + k; k += 1
            def hh(p, q, P, w=w, h=h, off=off, sd=sd): e = min(p * w, (1 - p) * w, q * h, (1 - q) * h); return off + 0.0085 * fbm(P.x * 1.6 + P.y * 1.6, P.z * 1.6, sd) + 0.0026 * nz((P.x + P.y) * 17, P.z * 17, sd) - 0.016 * max(0, 1 - e / (0.014 + 0.030 * max(0, nz((P.x + P.y) * 5, P.z * 5, sd)))) ** 2 - 0.02 * max(0, nz((P.x + P.y) * 1.1, P.z * 1.1, sd + 3) - 0.42)
            ob = sheet(f"{name}{k}", V(o) + u * a0 + V((0, 0, z)), u * w, (0, 0, h), nu, nv, mat, cl, hh)
            if hit:
                bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[fc for fc in bm.faces if cut((fc.calc_center_median() - V(o)).dot(u), fc.calc_center_median().z - V(o).z)], context="FACES"); bm.to_mesh(ob.data); bm.free()
        z += h
def build_queen(cl):
    m = limestone("qc_wall", scale=1.6, tone=(0.60, 0.545, 0.455), mixv=0.45, pits=0.30, tool=0.0, stain=0.55, unit=5, bumpd=0.0009); m2 = limestone("qc_ceil", scale=1.8, tone=(0.56, 0.50, 0.41), mixv=0.45, pits=0.3, stain=0.6, unit=5, bumpd=0.0010); fl = limestone("qc_floor", tex="worn_rock_natural_01", scale=1.7, tint=(1.1, 1.0, 0.86), tone=(0.44, 0.38, 0.30), mixv=0.45, pits=0.7, stain=0.6, unit=5, bumpd=0.0016)
    fillers(cl, m); mouth(cl, m); dk = flat("qc_dark", (0.004, 0.004, 0.004), 1); hs = [0.62, 0.74, 0.86, 0.80, 0.83, 0.84, 0.85, 0.80]
    hx = lambda a, z: max(abs((QX - a) - HOLE.x), abs(z - HOLE.z - S_ / 2)) < S_ / 2 + 0.008                      # the shaft's mouth, broken open in 1872
    nW = [(0, 1.70, 1.57), (1.70, 2.45, 1.35), (2.45, 3.15, 1.07), (3.15, 3.90, 0.80), (3.90, 4.69, 0.52)]; NC = 0.64    # the niche: corbelled, a little south of the middle
    def nich(a, z): y = QY - a; w = next((w for z0, z1, w in nW if z0 <= z < z1), 0); return abs(y + NC) < w / 2
    block_wall("qs", (QX, -QY, 0), (-1, 0, 0), 2 * QX, hs, m, cl, 1, hx); block_wall("qe", (QX, QY, 0), (0, -1, 0), 2 * QY, hs, m, cl, 2, nich); block_wall("qw", (-QX, -QY, 0), (0, 1, 0), 2 * QY, hs, m, cl, 3); block_wall("qn", (-QX, QY, 0), (1, 0, 0), 2 * QX, hs, m, cl, 4, lambda a, z: 4.55 < a < 5.60 and z < 1.72)
    for sd, y0, y1, fp in ((5, -QY - 0.05, 0.0, True), (6, 0.0, QY + 0.05, False)):   # the sloping roof beams
        x = -QX - 0.1
        while x < QX + 0.1:
            w = 1.0; zz = (QE - 0.03, QR); ob = sheet("qr%d%.0f" % (sd, x * 10), (x + 0.002, y0, zz[0] if fp else zz[1]), (w - 0.004, 0, 0), (0, y1 - y0, (zz[1] - zz[0]) * (1 if fp else -1)), 34, 90, m2, cl, lambda a, b, p, sd=sd: 0.007 * fbm(p.x * 1.4, p.y * 1.4, sd) + 0.0015 * nz(p.x * 15, p.y * 15, sd) - 0.010 * max(0, 1 - min(a, 1 - a) / 0.02), flip=True); x += w
    sheet("qf", (-QX, -QY, 0), (2 * QX, 0, 0), (0, 2 * QY, 0), 230, 210, fl, cl, lambda a, b, p: 0.018 * fbm(p.x * 0.9, p.y * 0.9, 9) + 0.006 * nz(p.x * 7, p.y * 7, 2) - 0.02 * max(0, 1 - abs(((p.x * 0.9 + 0.3 * math.floor(p.y / 0.9)) % 1) - 0.5) * 0 - abs((p.y / 0.9) % 1 - 0.5) / 0.012) * 0.6 - 0.012)
    for z0, z1, w in nW:   # inside the niche
        for s in (-1, 1): sheet("ni", (QX - 0.01 if s > 0 else QX + 1.04, -NC + s * w / 2, z0), (1.05 * s, 0, 0), (0, 0, z1 - z0), 40, 30, m, cl, lambda a, b, p: 0.004 * fbm(p.x * 3, p.z * 3, 4), flip=False)
        box("nis", (QX + 0.53, -NC, z1 + 0.10), (1.02, w + 0.4, 0.2), m2, cl) if z1 > 4.6 else None
        nx = next((ww for a, b, ww in nW if a == z1), 0)
        for s in (-1, 1):
            if nx: box("nio", (QX + 0.52, -NC + s * (w + nx) / 4, z1 + 0.03), (1.0, (w - nx) / 2 + 0.001, 0.06), m, cl)
    sheet("nib", (QX + 1.04, 0.3, 0), (0, -1.9, 0), (0, 0, 4.7), 60, 150, m, cl, lambda a, b, p: 0.012 * fbm(p.y * 2, p.z * 2, 14)); box("dkn", (2.2, QY + 1.2, 0.9), (1.4, 0.05, 2.2), dk, cl)
    for s in (-1, 1): sheet("dr", (-QX + (4.55 if s < 0 else 5.60), QY - 0.005 if s < 0 else QY + 1.2, -0.02), (0, 1.2 * -s, 0), (0, 0, 1.8), 40, 50, m, cl, lambda a, b, p: 0.004 * fbm(p.y * 3, p.z * 3, 5))
    x0, x1, z0, z1, y0 = -S_ / 2, S_ / 2, HOLE.z, HOLE.z + S_, -QY + 0.004   # the first two metres of the shaft run level
    for nm, o, u, v, fp in (("L", (x0, y0, z0 - 0.02), (0, -2.0, 0), (0, 0, S_ + 0.04), True), ("R", (x1, y0, z0 - 0.02), (0, -2.0, 0), (0, 0, S_ + 0.04), False), ("B", (x0 - 0.02, y0, z0), (S_ + 0.04, 0, 0), (0, -2.0, 0), True), ("T", (x0 - 0.02, y0, z1), (S_ + 0.04, 0, 0), (0, -2.0, 0), False)): sheet("qh" + nm, o, u, v, 60 if nm in "LR" else 14, 14 if nm in "LR" else 60, m, cl, lambda a, b, p: 0.0025 * fbm(p.y * 6, (p.x + p.z) * 6, 5) + 0.0008 * nz(p.y * 50, (p.x + p.z) * 50, 3), flip=fp)
    box("qhd", (0, y0 - 2.02, z0 + 0.1), (0.5, 0.02, 0.5), dk, cl)
def alu(): return H.setdefault("alu", steel_mat("alu", (0.70, 0.71, 0.72), 0.36))
def profile(cl, a, b, s=0.04):
    """A slotted aluminium building-kit bar from a to b."""
    a, b = V(a), V(b); L_ = (b - a).length; h, n, d = s / 2, 0.004, 0.0085; P = [(-h, -h), (-n, -h), (-n, -h + d), (n, -h + d), (n, -h), (h, -h), (h, -n), (h - d, -n), (h - d, n), (h, n), (h, h), (n, h), (n, h - d), (-n, h - d), (-n, h), (-h, h), (-h, n), (-h + d, n), (-h + d, -n), (-h, -n)]
    o = curve2d("prof", [P], L_, 0.0006, alu(), cl, axis="Z"); smooth_by_angle(o, 25); o.location = (a + b) / 2; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = V((0, 0, 1)).rotation_difference((b - a).normalized()); return o
def mouth(cl, m):
    """The broken-open rim of the shaft: from the wall's face, over chipped edges, into the square passage."""
    n, k = 288, 9; vs, fs = [], []; c = HOLE + V((0, 0, S_ / 2)); hf = S_ / 2
    for i in range(n):
        a = 2 * math.pi * i / n; dx, dz = math.cos(a), math.sin(a); q = 1 / max(abs(dx), abs(dz)); ex, ez = dx * q, dz * q; w = 0.006 + 0.020 * max(0, nz(ex * 2.2, ez * 2.2, 3)) + 0.009 * max(0, nz(ex * 7, ez * 7, 5))
        for j in range(k + 1):
            f = j / k; r = hf - 0.004 + (w + 0.012) * f; d = -0.055 * (1 - f) ** 2.2 * (w / 0.02) ** 0.7 - 0.035 * (1 if j == 0 else 0) + 0.0035 * min(1, (1 - f) * 6 + 0.3) + 0.0022 * nz(ex * 11 + f, ez * 11, j * 0.4); vs.append((c.x + ex * r, c.y + d + 0.002, c.z + ez * r))
    fs = [(i * (k + 1) + j, i * (k + 1) + j + 1, ((i + 1) % n) * (k + 1) + j + 1, ((i + 1) % n) * (k + 1) + j) for i in range(n) for j in range(k)]; mesh_obj("mouth", vs, fs, m, smooth=True, coll=cl)
def fillers(cl, m):   # behind the corners and joints: stone, not empty space
    for c, sz in (((0, -QY - 0.045, 0.72), (2 * QX + 0.4, 0.05, 1.46)), ((0, -QY - 0.045, 4.2), (2 * QX + 0.4, 0.05, 5.0)), ((-1.6, -QY - 0.045, 1.57), (2.95, 0.05, 0.3)), ((1.6, -QY - 0.045, 1.57), (2.95, 0.05, 0.3)), ((-QX - 0.045, 0, 3.2), (0.05, 2 * QY + 0.3, 6.6)), ((QX + 0.045, 1.38, 3.2), (0.05, 2.46, 6.6)), ((QX + 0.045, -2.05, 3.2), (0.05, 1.2, 6.6)), ((-0.68, QY + 0.045, 3.2), (4.65, 0.05, 6.6)), ((2.8, QY + 0.045, 3.2), (0.12, 0.05, 6.6))): box("fil", c, sz, m, cl)
def build_team(cl):
    """What the team brought: the tray in front of the shaft, a table with the laptop, the cable drum, work lights."""
    z = HOLE.z - 0.004; tray = box("tray", (0, -QY + 0.66, z - 0.006), (0.23, 1.25, 0.004), alu(), cl, 0.0008)
    for s in (-1, 1): profile(cl, (s * 0.135, -QY + 0.05, z - 0.026), (s * 0.135, -QY + 1.28, z - 0.026)); profile(cl, (s * 0.135, -QY + 1.24, 0), (s * 0.135, -QY + 1.24, z - 0.05)); profile(cl, (s * 0.135, -QY + 0.12, 0), (s * 0.135, -QY + 0.12, z - 0.05)); profile(cl, (s * 0.135, -QY + 0.14, 0.45), (s * 0.135, -QY + 1.22, 0.45))
    for y in (0.12, 1.24): profile(cl, (-0.115, -QY + y, 0.30), (0.115, -QY + y, 0.30)); profile(cl, (-0.115, -QY + y, z - 0.07), (0.115, -QY + y, z - 0.07))
    tb = V((1.55, -0.75, 0)); H["qt"] = tb; w = pbr("qtab", "wood_table_001", 1.2, tint=(0.36, 0.60, 0.9)); box("qtop", tb + V((0, 0, 0.735)), (1.30, 0.62, 0.028), w, cl, 0.003)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl("qleg", tb + V((sx * 0.60, sy * 0.26, 0)), tb + V((sx * 0.58, sy * 0.25, 0.722)), 0.013, flat("legm", (0.05, 0.05, 0.055), 0.4, 0.6), cl)
    im = lambda n: _img(os.path.join(ROOT, "pics", n)) if os.path.exists(os.path.join(ROOT, "pics", n)) else pil_img("blk", __import__("PIL.Image").Image.new("RGB", (64, 40), (24, 22, 20)))
    H["scr"] = pic_mat("lapscr", im("scr_slab.jpg"), 1.1, 0.15, 0.6); lap = glb("laptop", cl, mw=SC(0.0112)); lq = quad("lap_q", 0.322, 0.2013, H["scr"], cl); lq.location = (0, 0.1090, 0.1189); lq.parent = lap; H["lap"] = lap; place(lap, tb + V((0.05, -0.02, 0.749)), (0, 0, math.radians(180)))
    ch = glb("chair_mesh", cl); H["chair"] = ch; ground(ch); place(ch, tb + V((0.05, 0.66, 0)), (0, 0, math.radians(-90)))
    cb = flat("greycable", (0.33, 0.33, 0.34), 0.55); H["cable_m"] = cb; H["cable_in"] = curve_tube("qcable2", [(0.0, -QY - 1.9, z + 0.012), (0.0, -QY + 0.35, z + 0.012), (0.01, -QY + 1.16, z + 0.012)], 0.0042, cb, cl); H["cable"] = curve_tube("qcable", [(0.01, -QY + 1.16, z + 0.012), (0.03, -QY + 1.24, z + 0.012), (0.10, -QY + 1.42, z - 0.10), (0.34, -0.95, 0.75), (0.42, -0.80, 0.30), (0.60, -0.62, 0.05)], 0.0042, cb, cl)
    dr = V((0.72, -0.55, 0.20)); st = flat("drum", (0.05, 0.05, 0.055), 0.45)
    for s in (-1, 1): cyl("drf", dr + V((s * 0.115, 0, 0)), dr + V((s * 0.125, 0, 0)), 0.17, flat("drumr", (0.42, 0.10, 0.03), 0.5), cl, 64); cyl("drl", dr + V((s * 0.14, -0.15, -0.2)), dr + V((s * 0.14, 0, 0)), 0.009, st, cl); cyl("drl", dr + V((s * 0.14, 0.15, -0.2)), dr + V((s * 0.14, 0, 0)), 0.009, st, cl)
    pts = [(dr.x - 0.105 + 0.21 * (abs(((i / 720) * 1.0) % 1.0)), dr.y + (0.125 + 0.003 * math.sin(i * 0.7)) * math.cos(i * 2 * math.pi / 30), dr.z + 0.125 * math.sin(i * 2 * math.pi / 30)) for i in range(720)]; tube_mesh("drcab", pts, 0.0044, cb, cl, 7); cyl("drc", dr - V((0.11, 0, 0)), dr + V((0.11, 0, 0)), 0.119, cb, cl)
    cr = ph("metal_toolbox", cl); place(cr, (-1.25, -1.9, 0), (0, 0, 0.5)); bx = ph("old_military_crate", cl); place(bx, (-1.9, 0.6, 0), (0, 0, 1.45), 0.72); H["crate"] = bx
    for i, (p, q, e) in enumerate((((-1.9, -1.5, 1.75), (-0.2, -QY, 1.9), 40), ((2.3, 1.5, 1.9), (1.2, -1.2, 1.0), 34))):   # two warm work lights on stands
        p, q = V(p), V(q); d = (q - p).normalized(); area_light("work%d" % i, p + d * 0.05, q, 0.20, e, (1.0, 0.88, 0.72), cl); o = rbox("wl%d" % i, (0, 0, 0), (0.26, 0.05, 0.20), 0.02, st, cl); o.location = p; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = V((0, 1, 0)).rotation_difference(d); g = box("wlg%d" % i, p + d * 0.027, (0.21, 0.004, 0.15), emit("wlm%d" % i, (1.0, 0.88, 0.72), 14), cl); g.rotation_mode = "QUATERNION"; g.rotation_quaternion = o.rotation_quaternion; g.visible_diffuse = False
        cyl("wst", (p.x, p.y, 0.5), (p.x, p.y, p.z - 0.1), 0.012, st, cl)
        for k in range(3): a = k * 2.094 + i; cyl("wsl", (p.x, p.y, 0.55), (p.x + 0.42 * math.cos(a), p.y + 0.42 * math.sin(a), 0.01), 0.009, st, cl)
def build_seal(cl):
    """The entrance as the builders left it (closed) and the pieces it breaks into."""
    m = bpy.data.materials["qc_wall"]; r = random.Random(21); n = 5; S = 0.27; H["seal"] = []; gx = [[(i / n - 0.5) * S + (r.uniform(-0.016, 0.016) if 0 < i < n else 0) for j in range(n + 1)] for i in range(n + 1)]; gz = [[(j / n - 0.5) * S + (r.uniform(-0.016, 0.016) if 0 < j < n else 0) for j in range(n + 1)] for i in range(n + 1)]
    c = HOLE + V((0, 0.006, S_ / 2))
    for i in range(n):
        for j in range(n):
            P = [(gx[i][j], gz[i][j]), (gx[i + 1][j], gz[i + 1][j]), (gx[i + 1][j + 1], gz[i + 1][j + 1]), (gx[i][j + 1], gz[i][j + 1])]; q = V((sum(p[0] for p in P) / 4, sum(p[1] for p in P) / 4)); bm = bmesh.new(); vs = [bm.verts.new((p[0] - q.x, y, p[1] - q.y)) for y in (-0.045, 0.0) for p in P]
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([vs[k] for k in f])
            bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=5, use_grid_fill=True); bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            for v in bm.verts: w = v.co + V((q.x, 0, q.y)); v.co.y += 0.0035 * fbm(w.x * 9, w.z * 9, 3) + 0.0012 * nz(w.x * 40, w.z * 40, 3) + (0.010 * nz(w.x * 30, w.z * 30, i + j) if v.co.y < -0.01 else 0)
            me = bpy.data.meshes.new("seal"); bm.to_mesh(me); bm.free(); me.materials.append(m); o = bpy.data.objects.new("seal", me); cl.objects.link(o); o.location = c + V((q.x, 0, q.y)); H["seal"].append((o, o.location.copy(), V((r.uniform(-0.25, 0.25), r.uniform(0.25, 0.9), r.uniform(-0.1, 0.5))), V((r.uniform(-7, 7), r.uniform(-7, 7), r.uniform(-7, 7))), r.uniform(0, 0.30)))
def seal(k):   # k None = open hole, 0 = closed, > 0 = seconds since the first blow
    for o, p, v, w, d in H["seal"]:
        o.hide_render = k is None
        if k is None: continue
        q = max(0.0, k - d); z = p.z + v.z * q - 4.9 * q * q; g = 0.03; tl = q
        if z < g: tl = (v.z + math.sqrt(v.z ** 2 + 19.6 * (p.z - g))) / 9.8; z = g
        o.location = (p.x + v.x * tl, p.y + v.y * tl, z); o.rotation_euler = tuple(w * tl)
def build_plates(cl):
    """Nuclear emulsion films: flat packs in aluminium foil lying on the chamber floor, one of them seen as the developed film."""
    foil = steel_mat("foil", (0.80, 0.80, 0.80), 0.32); nt = foil.node_tree; b = nt.nodes["Principled BSDF"]; n = nt.nodes.new("ShaderNodeTexVoronoi"); n.inputs["Scale"].default_value = 26; tc = nt.nodes.new("ShaderNodeTexCoord"); link(nt, tc.outputs["Object"], n.inputs["Vector"]); bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.004; bp.inputs["Strength"].default_value = 0.5; link(nt, n.outputs["Distance"], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"]); H["plates"] = []
    for i in range(4):
        for j in range(2): o = rbox("plate", (0, 0, 0), (0.29, 0.36, 0.022), 0.004, foil, cl); o.location = (-0.75 + i * 0.34, -0.15 + j * 0.41, 0.075); H["plates"].append(o)
    box("plboard", (-0.24, 0.055, 0.045), (1.45, 0.86, 0.03), pbr("plbm", "wood_table_001", 1.0, tint=(0.75, 1.55, 2.6)), cl, 0.002)
    for x in (-0.85, 0.35): box("plb", (x, 0.055, 0.018), (0.06, 0.8, 0.036), alu(), cl, 0.002)
# ---------------------------------------------------------------- the workshop
RIG = dict(loc=V((0.55, -0.35, 0.62)), tilt=math.radians(39.6), L=1.75)
def rig_matrix(): return Matrix.Translation(RIG["loc"]) @ Matrix.Rotation(RIG["tilt"], 4, "X")
def dress(cl):   # the shelves carry real things
    r = random.Random(6); bx = [ph("cardboard_box_01", cl, name="sb"), ph("metal_toolbox", cl, name="st"), ph("utility_box_01", cl, name="su", mw=SC(0.36)), ph("old_military_crate", cl, name="sc", mw=SC(0.42)), ph("metal_tool_chest", cl, name="sh", mw=SC(0.62))]
    for o in bx: ground(o)
    for x0 in (-2.77, -0.22):
        for z in (0.33, 0.70, 1.115, 1.51, 1.90):
            x = x0 - 0.98
            while x < x0 + 0.95:
                o = r.choice(bx); w = o.dimensions.x
                if x + w > x0 + 1.05: break
                if r.random() < 0.72: dup(o, cl, (x + w / 2 + 0.03, 2.82 + r.uniform(-0.05, 0.03), z), r.uniform(-9, 9) + (180 if r.random() < 0.3 else 0))
                x += w + r.uniform(0.03, 0.22)
    for o in bx: o.location = (0, 0, -50)
def build_lab(cl):
    wl = pbr("lwall", "plastered_wall_04", 2.4, tint=(0.86, 0.90, 0.92)); fl = pbr("lfloor", "concrete_floor_worn_001", 2.6, tint=(0.8, 0.8, 0.8)); q = lambda n, P, m: mesh_obj(n, [V(p) for p in P], [(0, 1, 2, 3)], m, coll=cl)
    q("lf", ((-4.5, -4, 0), (4.5, -4, 0), (4.5, 3.2, 0), (-4.5, 3.2, 0)), fl); q("lb", ((-4.5, 3.2, 0), (4.5, 3.2, 0), (4.5, 3.2, 3.2), (-4.5, 3.2, 3.2)), wl); q("ll", ((-4.5, -4, 0), (-4.5, 3.2, 0), (-4.5, 3.2, 3.2), (-4.5, -4, 3.2)), wl); q("lr", ((4.5, 3.2, 0), (4.5, -4, 0), (4.5, -4, 3.2), (4.5, 3.2, 3.2)), wl); q("lc", ((-4.5, -4, 3.2), (-4.5, 3.2, 3.2), (4.5, 3.2, 3.2), (4.5, -4, 3.2)), flat("lceil", (0.75, 0.75, 0.74), 0.9))
    sh = ph("steel_frame_shelves_03", cl); place(sh, (-2.9, 2.82, 0)); dup(sh, cl, (-0.35, 2.82, 0)); cb = ph("cardboard_box_01", cl); place(cb, (-3.3, 2.8, 1.02)); tb = ph("metal_toolbox", cl); place(tb, (-2.4, 2.75, 1.02), (0, 0, 0.2)); dp = ph("drill_press_01", cl); place(dp, (2.6, 2.55, 0.79), (0, 0, 0.1)); dk = ph("metal_office_desk", cl); place(dk, (2.6, 2.6, 0)); tc = ph("tool_cart", cl); place(tc, (3.4, 0.6, 0), (0, 0, 1.4)); chs = ph("metal_tool_chest", cl); place(chs, (-3.9, 0.9, 0), (0, 0, 1.57))
    b = V((-1.45, 0.25, 0)); H["bench"] = b; w = pbr("ltab", "wood_table_001", 1.5, tint=(0.75, 1.55, 2.6), rough_mul=1.6); box("ltop", b + V((0, 0, 0.86)), (1.7, 0.80, 0.045), w, cl, 0.004); H["bz"] = 0.8825
    for sx in (-1, 1):
        for sy in (-1, 1): profile(cl, b + V((sx * 0.80, sy * 0.36, 0)), b + V((sx * 0.80, sy * 0.36, 0.837)))
        profile(cl, b + V((sx * 0.80, -0.34, 0.25)), b + V((sx * 0.80, 0.34, 0.25)))
    la = ph("desk_lamp_arm_01", cl); place(la, b + V((-0.70, 0.22, 0.9725)), (0, 0, 2.4)); wr = ph("adjustable_wrench", cl); place(wr, b + V((0.62, -0.20, 0.895)), (math.pi / 2, 0, 0.5)); mg = glb("mug", cl); place(mg, b + V((-0.66, -0.16, 0.912)), (0, 0, 1.0)); lp = glb("laptop", cl, mw=SC(0.0112), name="lap2"); place(lp, b + V((0.55, 0.20, 0.8825)), (0, 0, math.radians(20)))
    H["lap2s"] = quad("lap2q", 0.322, 0.2013, pic_mat("lap2m", _img(os.path.join(ROOT, "pics", "scr_slab.jpg")), 0.9, 0.15, 0.6), cl); H["lap2s"].location = (0, 0.1090, 0.1189); H["lap2s"].parent = lp; dress(cl)
    ac = clear_mat(); M = empty_m("rig", cl); M.matrix_world = rig_matrix(); H["rig"] = M; L_ = RIG["L"]; T = 0.006
    for nm, c, s in (("b", (0, L_ / 2, -T / 2), (0.224, L_, T)), ("t", (0, L_ / 2, 0.206 + T / 2), (0.224, L_, T)), ("l", (-0.1025 - T / 2, L_ / 2, 0.103), (T, L_, 0.206)), ("r", (0.1025 + T / 2, L_ / 2, 0.103), (T, L_, 0.206))): o = box("ac_" + nm, c, s, ac, cl, 0.0006); o.parent = M
    al = alu(); sc_ = steel_mat("scr", (0.5, 0.5, 0.5), 0.3)
    for y in (0.04, 0.62, 1.18, L_ - 0.04):   # clamps round the clear tube
        for z in (-0.028, 0.234): o = profile(cl, (-0.15, y, z), (0.15, y, z)); o.parent = M
        for s in (-1, 1): o = profile(cl, (s * 0.135, y, -0.01), (s * 0.135, y, 0.216)); o.parent = M
        for s in (-1, 1):
            for z in (-0.028, 0.234): o = cyl("bolt", (s * 0.135, y - 0.023, z), (s * 0.135, y - 0.020, z), 0.006, sc_, cl, 6); o.parent = M
    mw = rig_matrix()
    for y in (0.62, L_ - 0.04):
        for s in (-1, 1): p = mw @ V((s * 0.135, y, -0.05)); profile(cl, (p.x, p.y, 0), p); profile(cl, (p.x, p.y - 0.3 if y < 1 else p.y - 0.5, 0.03), (p.x, p.y + 0.35, 0.03))
    p0, p1 = mw @ V((0, 0.62, -0.05)), mw @ V((0, L_ - 0.04, -0.05))
    for s in (-1, 1): profile(cl, (p0.x + s * 0.135, p0.y, 0.16), (p1.x + s * 0.135, p1.y, 0.16))
    profile(cl, (p1.x - 0.115, p1.y, 0.6), (p1.x + 0.115, p1.y, 0.6)); profile(cl, (p0.x - 0.115, p0.y, 0.2), (p0.x + 0.115, p0.y, 0.2))
    H["labl"] = [area_light("lab1", (-1.6, -1.2, 3.0), (-1.2, 0.2, 0.8), 1.5, 150, (1.0, 0.96, 0.90), cl, sy=0.5), area_light("lab2", (1.4, -1.6, 3.0), (0.6, 0.4, 1.0), 1.5, 150, (1.0, 0.96, 0.90), cl, sy=0.5), area_light("lab3", (-4.2, -2.6, 1.9), (0, 0.3, 1.0), 2.2, 210, (0.82, 0.90, 1.0), cl, sy=1.6)]
def pencil(cl):
    """An ordinary pencil (7 mm, sharpened), lying along +y with its tip at the origin."""
    p = [(0.0, 0.0004), (0.004, 0.0011), (0.020, 0.0036), (0.022, 0.0037), (0.165, 0.0037)]; vs, fs, mi = [], [], []; k = 6
    for y, r in p:
        for j in range(k): a = j * math.pi / 3; vs.append((r * math.cos(a), y, r * math.sin(a)))
    for i in range(len(p) - 1):
        for j in range(k): fs.append((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j)); mi.append(0 if i == 0 else 1 if i < 3 else 2)
    fs.append(tuple((len(p) - 1) * k + j for j in range(k))); mi.append(1); o = mesh_obj("pencil", vs, fs, flat("lead", (0.03, 0.03, 0.035), 0.4), coll=cl); o.data.materials.append(flat("pwood", (0.55, 0.33, 0.16), 0.8)); o.data.materials.append(flat("ppaint", (0.72, 0.38, 0.02), 0.32))
    for f, m in zip(o.data.polygons, mi): f.material_index = m
    H["pencil"] = o; return o
def empty_m(n, cl): o = bpy.data.objects.new(n, None); cl.objects.link(o); return o
def robot_at(M): ROB["root"].matrix_world = M; tick()
def seat_robot_flat(z): robot_at(Matrix.Translation((0, 0, z)))
