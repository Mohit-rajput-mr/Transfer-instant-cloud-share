# "Who lost the order?" - the Telebuck film (long 16:9 + portrait short), built in Blender (bpy, Cycles).
# A made-up steel factory, one order, five suspects. Real things in it: the ForgeOS screens are captures of Telebuck's live
# demo with this very order typed in (caps/), the Covid numbers are Public Health England's (FACTS.md), 24 t = 180 six-metre
# IPE 200 beams at 22.4 kg/m. Models: models.json (CC BY), Poly Haven (CC0), Microsoft Rocketbox (MIT).
#   /tmp/bv/bin/python tb.py still t1,t2 [rs] [samples] · frames a b [rs] [samples] · serve <jobdir>
import os, sys
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "core.py")).read())
sys.path.insert(0, ROOT)
import art
from PIL import Image
FONT = os.path.join(ROOT, "fonts", "archivo_800.ttf")
H = {}   # everything the shots touch
STN += ["hall", "office", "board", "void", "sheet", "home", "site"]
PX = V((400, 0, 0))
OX, BX, VX, SX, HX = V((60, 0, 0)), V((120, 0, 0)), V((180, 0, 0)), V((300, 0, 0)), V((240, 0, 0))   # where each set stands
def orange(): return (1.0, 0.16, 0.005)
def tick(n=0): return bpy.context.view_layer.update()

# ---------------------------------------------------------------- drawn surfaces
IMGS = {}
def pim(key, fn):
    """A drawn picture, made once per state and kept as a Blender image."""
    if key not in IMGS: IMGS[key] = pil_img("i_" + str(key), fn())
    return IMGS[key]
def pic_mat(name, img, glow=0.0, rough=0.5, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tx = N.new("ShaderNodeTexImage"); tx.image = img; tx.extension = "EXTEND"; uv = N.new("ShaderNodeTexCoord"); L.new(uv.outputs["UV"], tx.inputs["Vector"]); m["tex"] = tx.name
    b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.04
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = glow; m["val"] = v.name
    if glow > 0:   # a screen: black glass that shines the picture
        b.inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1); L.new(tx.outputs["Color"], b.inputs["Emission Color"]); L.new(v.outputs[0], b.inputs["Emission Strength"])
    else: L.new(tx.outputs["Color"], b.inputs["Base Color"])
    return m
def show(m, img): m.node_tree.nodes[m["tex"]].image = img
def quad(name, w, h, mat, cl, seg=1):
    """An upright picture: width along x, height along z, facing -y; UVs 0..1."""
    vs = [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)]; o = mesh_obj(name, vs, [(0, 1, 2, 3)], mat, coll=cl); uv = o.data.uv_layers.new().data
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[i].uv = c
    return o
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
def SC(s): return Matrix.Scale(s, 4)
def TR(*v): return Matrix.Translation(V(v))
def RZ(d): return Matrix.Rotation(math.radians(d), 4, "Z")

# ---------------------------------------------------------------- people
def avatar(key, name, cl, loc, rz):
    """A Rocketbox person standing at loc, facing rz (0 = -y). Hair, glasses and helmet keep their own textures."""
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
            m = bpy.data.materials.new(name + "_op"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; t = N.new("ShaderNodeTexImage"); t.image = _img(c); L.new(t.outputs["Color"], b.inputs["Base Color"]); L.new(t.outputs["Alpha"], b.inputs["Alpha"]); b.inputs["Roughness"].default_value = 0.5
        elif "helmet" in n: m = tex_mat(name + "_helm", f("helmet_color"), f("helmet_normal"), 0.32)
        elif "head" in n: m = tex_mat(name + "_head", f("head_color"), f("head_normal"), 0.5, 0.08)
        else: m = tex_mat(name + "_body", f("body_color"), f("body_normal"), 0.75)
        body.data.materials[i] = m
    move_to(arm, cl); move_to(body, cl); arm.hide_render = True
    P = dict(arm=arm, body=body, loc=V(loc), rz=rz); H[name] = P; arm.rotation_euler = Euler((0, 0, math.radians(rz) - math.pi / 2)); arm.location = P["loc"]; tick(); stand(P); return P
def stand(P, loc=None, rz=None, sit=None):
    """Put the person's hips over loc, the lowest foot on the floor (or the hips at height `sit`)."""
    a = P["arm"]
    if loc is not None: P["loc"] = V(loc)
    if rz is not None: P["rz"] = rz
    a.rotation_mode = "XYZ"; a.rotation_euler = Euler((0, 0, math.radians(P["rz"]) - math.pi / 2)); a.location = P["loc"]; tick()
    hip = bone_head(a, "Bip01 Pelvis"); a.location.x += P["loc"].x - hip.x; a.location.y += P["loc"].y - hip.y
    if sit is None: a.location.z += P["loc"].z + 0.02 - min(bone_head(a, b).z for b in ("Bip01 L Toe0", "Bip01 R Toe0"))
    else: a.location.z += P["loc"].z + sit - hip.z
    tick()
def act(P, clip, t, speed=1.0, off=0.0, loop=True, loc=None, rz=None, sit=None):
    """Pose from a motion clip at film time t (30 fps clips)."""
    load_clip(clip); a, b = CLIPS[clip + "_len"]; n = max(1.0, b - a); f = (t * 30 * speed + off) % (2 * n) if loop else clamp(t * 30 * speed + off, 0, n)
    if loop and f > n: f = 2 * n - f   # there and back, no jump
    eval_action(P["arm"], clip, a + f); stand(P, loc, rz, sit)
def turn_head(P, g, k=1.0, lim=65):
    """Turn the head toward the world point g by the share k."""
    a = P["arm"]; hb = bone_head(a, "Bip01 Head"); d = (V(g) - hb); yaw = math.degrees(math.atan2(d.x, -d.y)) - P["rz"]; yaw = (yaw + 180) % 360 - 180; yaw = clamp(yaw, -lim, lim) * k; pit = clamp(math.degrees(math.atan2(d.z, math.hypot(d.x, d.y))), -30, 25) * k
    fw = Matrix.Rotation(math.radians(P["rz"] + yaw), 3, "Z") @ V((0, -1, 0)); side = fw.cross(V((0, 0, 1)))
    rot_about(a, "Bip01 Neck", Matrix.Rotation(math.radians(yaw) * 0.45, 3, "Z"), bone_head(a, "Bip01 Neck")); rot_about(a, "Bip01 Head", Matrix.Rotation(math.radians(pit), 3, side) @ Matrix.Rotation(math.radians(yaw) * 0.55, 3, "Z"), bone_head(a, "Bip01 Head"))
def hold(P, side, G, pole=None): reach(P["arm"], side, V(G), V(pole or ((0.5 if side == "L" else -0.5), 0.2, -0.8)))
def grip(P, side, a=0.9):
    for i in (1, 2, 3, 4):
        for j in ("", "1", "2"): curl(P["arm"], f"Bip01 {side} Finger{i}{j}", a * (0.7 if j == "" else 1.0))
def vis(P, on):
    P["body"].hide_render = not on

# ---------------------------------------------------------------- things
def phone(name, cl, img, glow=1.7):
    """A 6.1-inch phone lying face up around its own origin (screen up = +z, top = +y)."""
    root = bpy.data.objects.new(name, None); cl.objects.link(root); m = pic_mat(name + "_scr", img, glow, 0.3, 0.15)
    fr = rrect_prism(name + "_fr", 0.0715, 0.147, 0.0068, 0.0095, flat(name + "_alu", (0.45, 0.46, 0.49), 0.3, 1.0), cl, bev=0.0012); bk = rrect_prism(name + "_bk", 0.0703, 0.1458, 0.0008, 0.0089, flat(name + "_glass", (0.015, 0.018, 0.026), 0.12), cl); bk.location.z = -0.0036
    sc = rrect_plane(name + "_sc", 0.0699, 0.1454, 0.0087, m, cl); sc.location.z = 0.00345; bump = rrect_prism(name + "_cb", 0.03, 0.03, 0.0018, 0.006, flat(name + "_cbm", (0.05, 0.05, 0.06), 0.3, 0.5), cl); bump.location = (-0.0175, 0.0545, -0.0048)
    for o in (fr, bk, sc, bump): o.parent = root
    return dict(root=root, scr=m, parts=[fr, bk, sc, bump])
def ticket_obj(name, cl, w=0.32, glow=1.5):
    """The glowing order card (upright, facing -y) with a warm light of its own."""
    root = bpy.data.objects.new(name, None); cl.objects.link(root); h = w * 0.625
    b = rrect_prism(name + "_b", w, h, w * 0.02, w * 0.05, flat(name + "_edge", (1.0, 0.22, 0.02), 0.4, emit=(1.0, 0.16, 0.005)), cl); b.rotation_euler = (math.pi / 2, 0, 0); m = pic_mat(name + "_m", pim("ticket", art.ticket), glow, 0.3, 0.6)
    fs = []
    for s in (-1, 1):
        f = rrect_plane(name + "_f", w * 0.985, h * 0.985, w * 0.045, m, cl); f.rotation_euler = (math.pi / 2, 0, 0 if s < 0 else math.pi); f.location.y = s * w * 0.0108; f.parent = root; fs.append(f)
    b.parent = root; l = point_light(name + "_l", (0, -w * 0.4, 0), 6 * w * w / 0.1, (1.0, 0.42, 0.12), cl, r=w * 0.3); l.parent = root
    return dict(root=root, m=m, light=l, parts=[b, *fs, l], w=w)
def put(T, loc, rot=(0, 0, 0), s=1.0, on=True):
    r = T["root"]; r.location = loc; r.rotation_euler = rot; r.scale = (max(1e-4, s),) * 3
    for o in T["parts"]: o.hide_render = not on or s < 0.01
def ibeam_mesh(name, L, h=0.2, b=0.1, tw=0.0056, tf=0.0085, r=0.012):
    """IPE 200 profile with its root fillets, length L along y."""
    P = []; half = [(b / 2, h / 2), (b / 2, h / 2 - tf)] + [(tw / 2 + r - r * math.sin(a * math.pi / 8), h / 2 - tf - r + r * math.cos(a * math.pi / 8)) for a in range(0, 5)]
    up = half; dn = [(x, -z) for x, z in half[::-1]]; right = up + dn; left = [(-x, z) for x, z in right[::-1]]; P = right + left; n = len(P)
    vs = [(x, -L / 2, z) for x, z in P] + [(x, L / 2, z) for x, z in P]; fs = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    return vs, fs
def bundle(name, cl, mat, band, nx=9, nz=5, L=6.0):
    """nx x nz beams strapped together on timbers (45 beams of 6 m = 6.05 t); origin at the bottom middle."""
    v0, f0 = ibeam_mesh("b", L); vs, fs = [], []; rn = random.Random(11)
    for i in range(nx):
        for k in range(nz):
            o = len(vs); dx, dy, dz = (i - (nx - 1) / 2) * 0.103, rn.uniform(-0.03, 0.03), 0.1 + k * 0.201; vs += [(x + dx, y + dy, z + dz) for x, y, z in v0]; fs += [tuple(o + q for q in f) for f in f0]
    ob = mesh_obj(name, vs, fs, mat, coll=cl); w, h = nx * 0.103 + 0.008, nz * 0.201 + 0.008; me = ob.data; me.materials.append(band); bm = bmesh.new(); bm.from_mesh(me)
    for y in (-L * 0.33, 0, L * 0.33):   # steel straps
        for c, s in (((0, y, h), (w, 0.032, 0.002)), ((w / 2, y, h / 2), (0.002, 0.032, h)), ((-w / 2, y, h / 2), (0.002, 0.032, h))):
            g = bmesh.ops.create_cube(bm, size=1.0); vv = g["verts"]
            for v in vv: v.co = V((v.co.x * s[0] + c[0], v.co.y * s[1] + c[1], v.co.z * s[2] + c[2]))
            for f in {f for v in vv for f in v.link_faces}: f.material_index = 1
    bm.to_mesh(me); bm.free(); return ob
def paint_mat(name, rgb, wear=0.45):
    """Floor paint worn by wheels: the colour breaks up into the floor."""
    m = flat(name, rgb, 0.55); N = m.node_tree.nodes; L = m.node_tree.links; tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 7; nz.inputs["Detail"].default_value = 9
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = wear - 0.06; cr.color_ramp.elements[1].position = wear + 0.05; L.new(tc.outputs["Object"], nz.inputs["Vector"]); L.new(nz.outputs["Fac"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], N["Principled BSDF"].inputs["Alpha"]); return m
def paint_rect(name, x0, y0, x1, y1, w, mat, cl, z=0.004):
    for i, (a, b, c, d) in enumerate(((x0, y0, x1, y0 + w), (x0, y1 - w, x1, y1), (x0, y0, x0 + w, y1), (x1 - w, y0, x1, y1))): mesh_obj(f"{name}{i}", [(a, b, z), (c, b, z), (c, d, z), (a, d, z)], [(0, 1, 2, 3)], mat, coll=cl)

# ================================================================ SET: the factory hall and the loading bay
def build_hall():
    cl = coll("hall"); steel = pbr("beam", "metal_plate_02", 1.1, tint=(1.25, 1.36, 1.55), rough_mul=0.9); band = flat("band", (0.05, 0.05, 0.055), 0.35, 0.9); H["steel"] = steel
    hall = glb("factory", cl, mw=TR(0, 0, -0.22)); H["hallm"] = hall
    floor = pbr("hfloor", "concrete_floor_worn_001", 3.2, tint=(0.8, 0.8, 0.82), rough_mul=0.75)
    mesh_obj("hallfloor", [(0, 0, 0.002), (17.5, 0, 0.002), (17.5, 18.6, 0.002), (0, 18.6, 0.002)], [(0, 1, 2, 3)], floor, coll=cl)
    asp = pbr("asphalt", "asphalt_02", 4.0, tint=(0.75, 0.75, 0.78)); mesh_obj("yard", [(-900, -900, -0.004), (900, -900, -0.004), (900, 0, -0.004), (-900, 0, -0.004)], [(0, 1, 2, 3)], asp, coll=cl)
    mesh_obj("yard2", [(-900, 0, -0.03), (900, 0, -0.03), (900, 900, -0.03), (-900, 900, -0.03)], [(0, 1, 2, 3)], asp, coll=cl)
    dup(hall, cl, (17.5 + 8, -62, 0), 180); dup(hall, cl, (-8, -70, 0), 180)   # the neighbours across the yard
    yel = paint_mat("yel", (0.9, 0.55, 0.02), 0.42); white = paint_mat("whitep", (0.8, 0.8, 0.8), 0.42)
    paint_rect("bay", 5.05, 0.7, 7.75, 7.7, 0.09, yel, cl)
    b2 = text3d("BAY 2", (6.4, 1.35, 0.006), (0, 0, 0), 0.55, yel, cl, font=FONT); H["bay2"] = b2
    for x in (0.55, 4.55): mesh_obj("lane", [(x, -14, 0.005), (x + 0.09, -14, 0.005), (x + 0.09, 8.2, 0.005), (x, 8.2, 0.005)], [(0, 1, 2, 3)], white, coll=cl)
    # the lorry: DAF tractor + the semi trailer's running gear with a timber flat deck
    s = 0.72; cab = glb("truck_daf", cl, mw=TR(0, 0, 0) @ SC(s) @ TR(0, 0, 2.42)); H["cab"] = cab
    k = 4.68; tr = glb("trailer_semi", cl, keep=lambda o: not any(q in m.name for m in o.data.materials for q in ("Thermo", "grill_trailer", "YellowRefl", "RedRefl", "paint_trailer.001")), mw=RZ(180) @ SC(k))
    bm = bmesh.new(); bm.from_mesh(tr.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > 1.16 or max(v.co.z for v in f.verts) > 1.24], context="FACES"); bm.to_mesh(tr.data); bm.free(); H["trailer"] = tr
    wood = pbr("deck", "wood_table_001", 1.4, tint=(0.62, 0.5, 0.4)); fr = flat("trailer_frame", (0.03, 0.035, 0.05), 0.4, 0.2); dk = []
    dk.append(box("deck", (0, 1.95, 1.2), (2.44, 13.5, 0.06), wood, cl))   # y: -4.8 .. 8.7 in trailer space
    for sx in (-1, 1): dk.append(box("deckr", (sx * 1.24, 1.95, 1.17), (0.05, 13.56, 0.15), fr, cl, 0.006))
    dk.append(box("headb", (0, -4.78, 1.95), (2.48, 0.07, 1.5), fr, cl, 0.01))
    for y in (-3.4, -1.0, 1.4, 3.8, 6.2, 8.4):
        for sx in (-1, 1): dk.append(box("stake", (sx * 1.24, y, 1.32), (0.06, 0.08, 0.16), fr, cl, 0.004))
    H["truck"] = bpy.data.objects.new("truck", None); cl.objects.link(H["truck"])
    cab.location = (0, -6.0, 0)
    for o in (tr, cab, *dk): o.parent = H["truck"]
    # steel in stock: beam bundles, coils on saddles, pallets
    b = bundle("bundle", cl, steel, band); H["bundle"] = b; b.location = (0, 0, -50)
    blk = pbr("dunnage", "wood_table_001", 0.9, tint=(0.7, 0.55, 0.42)); H["ord"] = []
    dn = mesh_obj("dun", *[[(x * 0.55, y0 + y * 0.05, z * 0.05 + 0.05) for y0 in (-1.9, 1.9) for z in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [tuple(q + o_ for q in f) for o_ in (0, 8) for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]], blk, coll=cl); dn.location.z = -50
    H["dun"] = dn
    for i, (x, y, z) in enumerate(((11.0, 11.6, 0.1), (12.4, 11.6, 0.1), (13.8, 11.6, 0.1), (11.7, 11.6, 1.21), (13.1, 11.6, 1.21))): dup(b, cl, (x, y, z)); dup(dn, cl, (x, y, z - 0.1))
    for i in range(4): o = dup(b, cl, (0, 0, -50)); d2 = dup(dn, cl, (0, 0, -50)); H["ord"].append((o, d2))   # our 24 tons
    coil_m = pbr("coil", "metal_plate_02", 0.8, tint=(1.5, 1.7, 2.0), rough_mul=0.45); prof = [(0.28, -0.6), (0.62, -0.6), (0.62, 0.6), (0.28, 0.6)]; vs, fs = [], []; n = 72
    for a in range(n):
        th = 2 * math.pi * a / n; vs += [(r * math.cos(th), y, r * math.sin(th)) for r, y in prof]
    for a in range(n):
        for q in range(4): fs.append((a * 4 + q, a * 4 + (q + 1) % 4, ((a + 1) % n) * 4 + (q + 1) % 4, ((a + 1) % n) * 4 + q))
    co = mesh_obj("coil", vs, fs, coil_m, coll=cl); smooth_by_angle(co, 40); co.location.z = -50
    for (x, y, z) in ((1.6, 12.2, 0.7), (2.95, 12.2, 0.7), (4.3, 12.2, 0.7), (2.27, 12.2, 1.75), (3.62, 12.2, 1.75), (1.6, 14.2, 0.7), (2.95, 14.2, 0.7), (4.3, 14.2, 0.7)): dup(co, cl, (x, y, z), rz=0)
    for x in (0.95, 2.27, 3.62, 4.95):
        box("saddle", (x, 13.2, 0.06), (0.16, 3.6, 0.12), blk, cl, 0.01)
    fk = glb("forklift", cl, mw=SC(0.0103) @ TR(0, 0, 1.0)); H["fork"] = fk; place(fk, (8.0, 13.8, 0), (0, 0, math.radians(-25)))
    rob = glb("weldrobot", cl, keep=lambda o: "33SG" not in o.data.materials[0].name, mw=SC(0.0072)); H["robot"] = rob; place(rob, (14.6, 7.2, 0), (0, 0, math.radians(200)))
    paint_rect("cell", 12.2, 5.0, 16.9, 9.2, 0.08, yel, cl); b3 = dup(b, cl, (0, 0, -50)); H["cutbeam"] = mesh_obj("cutbeam", *ibeam_mesh("c", 4.2), steel, coll=cl); H["cutbeam"].location = (13.1, 7.0, 0.95)
    for y in (5.6, 8.4): box("trestle", (13.1, y, 0.42), (0.5, 0.1, 0.82), fr, cl, 0.008)
    place(ph("tool_cart", cl), (15.4, 1.6, 0), (0, 0, 1.2)); place(ph("portable_welding_cart", cl), (16.2, 9.9, 0), (0, 0, 2.4)); place(ph("drill_press_01", cl), (16.6, 4.2, 0.62), (0, 0, -1.4)); place(ph("metal_tool_chest", cl), (16.6, 4.25, 0), (0, 0, -1.57), 0.95)
    place(ph("industrial_storage_cart", cl), (9.6, 16.6, 0), (0, 0, 0.1)); place(ph("steel_frame_shelves_03", cl), (15.0, 17.9, 0)); bar = ph("Barrel_01", cl); place(bar, (8.75, 10.3, 0)); dup(bar, cl, (9.35, 10.1, 0), 70); place(ph("korean_fire_extinguisher_01", cl), (8.7, 0.62, 0.25))
    place(ground(glb("pallet", cl, mw=SC(0.0033))), (9.9, 2.2, 0), (0, 0, 2.2))
    # whiteboard by the yard, its face drawn per frame
    wb = glb("whiteboard", cl, keep=lambda o: "whiteboard" not in [m.name for m in o.data.materials], mw=SC(0.245)); H["wbo"] = wb; bm_ = pic_mat("wb_m", pim("board0", art.board), 0.0, 0.22, 0.5); H["board_m"] = bm_
    face = quad("wb_face", 1.73, 1.136, bm_, cl); face.location = (-0.03, 0.735, 1.37); face.rotation_euler = (math.radians(-6), 0, 0); r = bpy.data.objects.new("wbroot", None); cl.objects.link(r); wb.parent = r; face.parent = r; H["wb"] = r; place(r, (8.9, 8.9, 0), (0, 0, math.radians(0)))
    mk = glb("marker", cl, mw=SC(0.0029)); H["marker"] = mk; mk.hide_render = True
    # shop-floor screen on a column arm, big enough to read
    scr = pic_mat("shop_scr", pim("cap_c03", lambda: art.cap("c03")), 1.3, 0.08, 1.0); H["shop_scr"] = scr; sr = bpy.data.objects.new("shopscreen", None); cl.objects.link(sr); q = quad("shop_q", 1.28, 0.72, scr, cl); q.location.y = -0.032; bz = box("shop_bz", (0, 0, 0), (1.34, 0.055, 0.78), flat("bez", (0.012, 0.012, 0.014), 0.35), cl, 0.008); pole = box("shop_pole", (0, 0.05, -0.95), (0.09, 0.06, 1.2), fr, cl, 0.006); base = box("shop_base", (0, 0.05, -1.53), (0.6, 0.5, 0.03), fr, cl, 0.006); H["shopscreen"] = [q, bz, pole, base]
    for o in (q, bz, pole, base): o.parent = sr
    H["shop"] = sr; place(sr, (11.3, 8.3, 1.55), (0, 0, math.radians(35)))
    # crane hook with slings (moves with the load)
    hk = flat("hook", (0.9, 0.5, 0.02), 0.4, 0.2); wire = flat("wire", (0.05, 0.05, 0.05), 0.4, 0.8); hr = bpy.data.objects.new("hook", None); cl.objects.link(hr); pts = [(0.0, 0, 0.35), (0, 0, 0.12), (0.075, 0, 0.03), (0.055, 0, -0.07), (-0.03, 0, -0.095), (-0.085, 0, -0.03)]
    L = [curve_tube("hook_c", pts, 0.022, hk, cl), box("hook_b", (0, 0, 0.5), (0.2, 0.28, 0.34), hk, cl, 0.03), cyl("wire1", (0.05, 0, 0.66), (0.05, 0, 7), 0.007, wire, cl, 8), cyl("wire2", (-0.05, 0, 0.66), (-0.05, 0, 7), 0.007, wire, cl, 8)] + [cyl("sling", (0, 0, -0.08), (0, sy * 1.7, -1.0), 0.012, wire, cl, 8) for sy in (-1, 1)]
    for o in L: o.parent = hr
    H["hook"] = hr; H["sling"] = L[-2:]; place(hr, (12.4, 9.5, 4.2))
    # light: daylight falls in through the open trusses (a glass roof); lamps warm the back, sparks at the robot
    H["sun"] = sun_light("sun", (0.35, 0.55, -0.75), 3.0, (1.0, 0.93, 0.84), cl, 2.0)
    lamp = ph("hanging_industrial_lamp", cl, mw=SC(1.0)); H["lamps"] = []
    for i, (x, y) in enumerate(((4.4, 4.5), (4.4, 10.5), (13, 4.5), (13, 10.5), (4.4, 16), (13, 16))):
        o = lamp if i == 0 else dup(lamp, cl, (0, 0, 0)); o.location = (x, y, 6.9); l = area_light("hl", (x, y, 5.45), (x, y, 0), 0.8, 90, (1.0, 0.82, 0.6), cl); H["lamps"].append(l)
    H["arc"] = point_light("arc", (13.1, 6.4, 1.18), 0.0, (0.75, 0.86, 1.0), cl, 0.03)
    sp = sphere("spark_src", (0, 0, 0), 1.0, emit("spark", (1.0, 0.5, 0.12), 40.0), cl, 8, 6); H["sparks"] = Inst("sparks", sp, 160, cl)
    H["tk_hall"] = ticket_obj("tk_hall", cl, 0.62); H["trail"] = {}
    H["snd"] = Inst("waves", sphere("wave_src", (0, 0, 0), 1.0, val_emit("wave_m", (1.0, 0.35, 0.05), 5.0), cl, 8, 6), 200, cl)
    ph_b = phone("yphone", cl, pim("dark", lambda: Image.new("RGB", (72, 148), (20, 60, 40)))); H["yphone"] = ph_b
    y_ = avatar("yard", "yard", cl, (8.3, 7.4, 0), 0); avatar("driver", "driver", cl, (4.95, -1.0, 0), 150); avatar("shop", "shop", cl, (12.0, 7.2, 0), 60); avatar("stock", "stock", cl, (9.6, 12.0, 0), 200)

# ================================================================ SET: the office
def build_office():
    cl = coll("office"); O = OX; fl = pbr("ofloor", "laminate_floor_02", 2.4, tint=(0.9, 0.86, 0.8)); wl = pbr("owall", "plastered_wall_04", 2.2, tint=(0.95, 0.95, 0.93)); fr = flat("ofr", (0.04, 0.045, 0.05), 0.45, 0.3)
    def q(n, P, m): return mesh_obj(n, [V(p) + O for p in P], [(0, 1, 2, 3)], m, coll=cl)
    q("of", ((-5, -4.5, 0), (5, -4.5, 0), (5, 3, 0), (-5, 3, 0)), fl); q("oc", ((-5, -4.5, 3.0), (-5, 3, 3.0), (5, 3, 3.0), (5, -4.5, 3.0)), flat("oceil", (0.85, 0.85, 0.84), 0.9))
    q("ow1", ((-5, 3, 0), (5, 3, 0), (5, 3, 0.95), (-5, 3, 0.95)), wl); q("ow2", ((-5, 3, 2.55), (5, 3, 2.55), (5, 3, 3), (-5, 3, 3)), wl); q("owl", ((-5, -4.5, 0), (-5, 3, 0), (-5, 3, 3), (-5, -4.5, 3)), wl); q("owr", ((5, 3, 0), (5, -4.5, 0), (5, -4.5, 3), (5, 3, 3)), wl)
    q("owb", ((5, -4.5, 0), (-5, -4.5, 0), (-5, -4.5, 3), (5, -4.5, 3)), pbr("owallb", "plastered_wall_04", 2.2, tint=(0.62, 0.66, 0.68)))
    for i, (x, w, h) in enumerate(((-3.4, 0.7, 0.9), (-2.5, 0.7, 0.9), (1.2, 1.3, 0.85), (3.2, 0.7, 0.9))): box("bfr", O + V((x, -4.47, 1.65)), (w, 0.04, h), fr, cl, 0.004); box("bpic", O + V((x, -4.445, 1.65)), (w - 0.08, 0.02, h - 0.08), flat(f"bpic{i}", ((0.75, 0.3, 0.08), (0.75, 0.74, 0.7), (0.2, 0.3, 0.36), (0.7, 0.62, 0.5))[i], 0.7), cl, 0.002)
    for x in (-5, -3, -1, 1, 3, 5): box("mull", O + V((x, 3.0, 1.75)), (0.07, 0.09, 1.62), fr, cl, 0.004)
    for z in (0.95, 2.55): box("sill", O + V((0, 2.97, z)), (10, 0.16, 0.05), fr, cl, 0.004)
    H["ohall"] = q("oview", ((-11, 9, -1.4), (11, 9, -1.4), (11, 9, 5.2), (-11, 9, 5.2)), None or flat("oview_m", (0.4, 0.4, 0.4)))   # the factory seen through the glass (our own render)
    uv = H["ohall"].data.uv_layers.new().data
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[i].uv = c
    vp = os.path.join(ROOT, "photos", "view.jpg")
    if os.path.exists(vp): H["ohall"].data.materials[0] = pic_mat("oview_p", _img(vp), 1.5, 0.9)
    dk = ph("metal_office_desk", cl); ds = V((-1.9, 0.6, 0)) + O; dp = V((2.0, 0.6, 0)) + O; place(dk, ds, (0, 0, math.pi)); dup(dk, cl, dp, 180); H["ds"], H["dp"] = ds, dp; T = 0.79
    mon = glb("monitor_lcd", cl, keep=lambda o: "screen" not in o.data.materials[0].name, mw=SC(0.0212)); mm = flat("mon_b", (0.015, 0.015, 0.018), 0.35); mon.data.materials.clear(); mon.data.materials.append(mm)
    H["mon"] = []
    for i, (d, dx) in enumerate(((ds, 0.62), (dp, 0.6))):
        r = bpy.data.objects.new(f"monr{i}", None); cl.objects.link(r); o = mon if i == 0 else dup(mon, cl, (0, 0, 0)); o.location = (0, 0, 0); o.parent = r; m = pic_mat(f"mon{i}", pim("desk_scr", lambda: art.sheet(0.0, title="stock_new_v3")), 1.0, 0.1, 0.8); q2 = quad(f"mons{i}", 0.545, 0.347, m, cl); q2.location = (0, -0.0078, 0.323); q2.parent = r; place(r, d + V((dx, 0.12, T)), (0, 0, math.radians(180 + (12 if i == 0 else -14)))); H["mon"].append(dict(root=r, scr=m))
    lap = glb("laptop", cl, mw=SC(0.0106)); H["lap"] = lap; H["lap_scr"] = pic_mat("lap_scr", pim("sheet_0", lambda: art.sheet(0.0)), 1.0, 0.12, 0.7); lq = quad("lap_q", 0.305, 0.1905, H["lap_scr"], cl); lq.location = (0, 0.1032, 0.1125); lq.parent = lap; H["lap_q"] = lq; place(lap, dp + V((-0.12, 0.28, T)), (0, 0, math.pi)); H["lap0"] = lap.location.copy()
    H["phone_o"] = phone("ophone", cl, pim("dark", lambda: Image.new("RGB", (72, 148), (20, 60, 40))))
    ch = ground(glb("chair", cl)); H["ch"] = [place(ch, ds + V((-0.1, 0.85, 0)), (0, 0, 0.1)), dup(ch, cl, dp + V((-0.1, 0.85, 0)), -6)]
    kb = glb("kbmouse", cl, mw=SC(0.0415)); place(kb, ds + V((0.56, 0.36, T)), (0, 0, math.pi)); lampd = ph("desk_lamp_arm_01", cl); place(lampd, ds + V((-0.82, -0.12, T + 0.09)), (0, 0, 2.6)); mg = glb("mug", cl); H["mug"] = mg; place(mg, ds + V((-0.62, 0.1, T)), (0, 0, 1.0))
    dph = glb("deskphone2", cl, mw=SC(0.8) @ TR(0, 0, 0)); H["dph"] = dph; tick(); lo = min(v.co.z for v in dph.data.vertices); dph.data.transform(TR(0, 0, -lo)); place(dph, dp + V((-0.72, 0.12, -60)), (0, 0, math.pi + 0.3))
    sup = ph("stationery_supplies", cl, keep=lambda o: "pencil" in o.name or "eraser" in o.name); ground(sup, False); place(sup, ds + V((-0.36, -0.14, T)), (0, 0, 0.6)); pen = ph("stationery_supplies", cl, keep=lambda o: "pen_blue" in o.name, name="pen"); H["pen"] = pen
    c = sum((v.co for v in pen.data.vertices), V((0, 0, 0))) / len(pen.data.vertices); pen.data.transform(Matrix.Translation(-c)); H["pen_axis"] = max(range(3), key=lambda i: pen.dimensions[i])
    H["pad_m"] = pic_mat("pad", pim("pad1", lambda: art.paper(1.0)), 0.0, 0.85); pad = rrect_plane("padtop", 0.21, 0.297, 0.004, H["pad_m"], cl); H["pad"] = pad; place(pad, ds + V((-0.12, 0.26, T + 0.0135)), (0, 0, math.pi + 0.08)); pb = box("padb", (0, 0, -0.0068), (0.21, 0.297, 0.0128), flat("padedge", (0.9, 0.89, 0.85), 0.9), cl, 0.001); pb.parent = pad
    H["phone"] = phone("dphone", cl, pim("chat0", lambda: art.chat())); place(H["phone"]["root"], ds + V((-0.42, 0.3, T + 0.0045)), (0, 0, math.pi - 0.22))
    nb = ph("binder_notebook", cl); place(nb, dp + V((0.7, 0.05, T))); place(ph("cardboard_box_01", cl), (O.x - 4.4, O.y + 2.3, 0), (0, 0, 0.3)); cab = ph("drawer_cabinet", cl); place(cab, (O.x - 4.4, O.y - 0.5, 0), (0, 0, math.pi / 2)); cp = glb("copier", cl, mw=SC(0.0085)); place(cp, (O.x + 4.3, O.y + 0.2, 0), (0, 0, -math.pi / 2)); pl = ph("potted_plant_02", cl); place(pl, (O.x + 0.05, O.y + 2.4, 0), s=1.25); clk = ph("wall_clock", cl); place(clk, (O.x - 4.95, O.y + 1.4, 2.1), (0, 0, math.pi / 2))
    H["sticky"] = []
    for i, (s, col) in enumerate((("don't trust the spreadsheet", (255, 226, 92)), ("call Ana re: beams", (255, 170, 190)), ("ask Raj!!", (150, 226, 255)), ("which file??", (255, 226, 92)), ("NEW list ->", (180, 240, 150)), ("v3 is OLD", (255, 170, 190)))):
        o = quad(f"sticky{i}", 0.076, 0.076, pic_mat(f"stk{i}", pim(f"stk{i}", lambda s=s, col=col: art.sticky(s, col)), 0.0, 0.8), cl); H["sticky"].append(o); o.hide_render = True
    pm = flat("sheetp", (0.93, 0.93, 0.9), 0.85); b = pm.node_tree.nodes["Principled BSDF"]; ps = mesh_obj("paper_src", *[[(-0.105 + 0.07 * i, -0.1485 + 0.099 * j, 0.012 * math.sin(i * 1.3 + j * 0.9)) for j in range(4) for i in range(4)], [(j * 4 + i, j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4) for j in range(3) for i in range(3)]], pic_mat("papers", pim("minipaper", lambda: art.minisheet(0)), 0.0, 0.85), smooth=True, coll=cl); uv = ps.data.uv_layers.new().data
    for li, lp in enumerate(ps.data.loops): co = ps.data.vertices[lp.vertex_index].co; uv[li].uv = (co.x / 0.21 + 0.5, co.y / 0.297 + 0.5)
    H["papers"] = Inst("papers", ps, 260, cl); H["tk_off"] = ticket_obj("tk_off", cl, 0.2); H["core"] = sphere("core", (0, 0, -50), 1.0, val_emit("core_m", (1.0, 0.42, 0.1), 9.0), cl, 32, 16); H["core_l"] = point_light("core_l", (0, 0, -50), 0.0, (1.0, 0.5, 0.2), cl, 0.15)
    H["olight"] = [area_light("ol", O + V((x, -0.6, 2.95)), O + V((x, -0.6, 0)), 1.6, 110, (1.0, 0.95, 0.88), cl, sy=0.5) for x in (-2, 2)]; H["owin"] = area_light("owin", O + V((0, 3.6, 2.3)), O + V((0, -1, 0.6)), 9.5, 330, (0.9, 0.95, 1.0), cl, sy=2.2)
    for l in H["olight"] + [H["owin"]]: l.visible_glossy = False   # no lamp mirrored in the desks and screens
    avatar("sales", "sales", cl, ds + V((-0.1, 0.72, 0)), 0); avatar("plan", "plan", cl, dp + V((-0.1, 0.72, 0)), 0); H["T"] = T

# ================================================================ SET: the case board
def build_board():
    cl = coll("board"); O = BX; cork = flat("cork", (0.36, 0.2, 0.09), 0.95); N = cork.node_tree.nodes; L = cork.node_tree.links; b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord"); v = N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 95; nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 40; nz.inputs["Detail"].default_value = 8
    L.new(tc.outputs["Object"], v.inputs["Vector"]); L.new(tc.outputs["Object"], nz.inputs["Vector"]); mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (0.2, 0.095, 0.035, 1); mx.inputs["B"].default_value = (0.56, 0.35, 0.17, 1); ad = N.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; L.new(v.outputs["Color"], ad.inputs[0]); ad.inputs[1].default_value = 0.5; ml = N.new("ShaderNodeMath"); ml.operation = "MULTIPLY"; ml.inputs[1].default_value = 0.6; L.new(nz.outputs["Fac"], ml.inputs[0]); L.new(ml.outputs[0], ad.inputs[2]); L.new(ad.outputs[0], mx.inputs["Factor"]); L.new(mx.outputs["Result"], b.inputs["Base Color"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.6; bp.inputs["Distance"].default_value = 0.002; L.new(ad.outputs[0], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    w, h = (3.3, 1.75) if LAND else (1.75, 2.9); box("cork", O + V((0, 0.02, 0)), (w, 0.03, h), cork, cl); wd = pbr("cbf", "wood_table_001", 0.8, tint=(0.6, 0.45, 0.36))
    for c, s in (((0, 0, h / 2 + 0.03), (w + 0.14, 0.07, 0.07)), ((0, 0, -h / 2 - 0.03), (w + 0.14, 0.07, 0.07)), ((w / 2 + 0.03, 0, 0), (0.07, 0.07, h)), ((-w / 2 - 0.03, 0, 0), (0.07, 0.07, h))): box("cbf", O + V(c), s, wd, cl, 0.008)
    wall = pbr("cbwall", "plastered_wall_04", 2.0, tint=(0.2, 0.22, 0.27)); mesh_obj("cbw", [O + V(p) for p in ((-6, 0.08, -4), (6, 0.08, -4), (6, 0.08, 4), (-6, 0.08, 4))], [(0, 1, 2, 3)], wall, coll=cl)
    H["cards"] = []; pos = [(-1.18, 0.36, -3), (-0.42, -0.36, 2), (0.42, 0.38, -2), (1.18, -0.3, 3), (0.0, 0, 0)] if LAND else [(-0.42, 0.95, -3), (0.42, 0.55, 3), (-0.42, -0.05, 2), (0.42, -0.5, -3), (-0.4, -1.0, 2)]
    if LAND: pos = [(-1.22, 0.3, -3), (-0.62, -0.42, 2.5), (0.0, 0.36, -1.5), (0.62, -0.42, 3), (1.22, 0.3, -2)]
    ed = flat("photo_edge", (0.93, 0.92, 0.88), 0.6); red = flat("string", (0.75, 0.02, 0.02), 0.75); pinm = flat("pinm", (0.8, 0.03, 0.03), 0.25, coat=1.0) if False else flat("pinm", (0.8, 0.03, 0.03), 0.22)
    for i, n in enumerate(("chat", "paper", "sheet", "call", "board")):
        r = bpy.data.objects.new(f"card{i}", None); cl.objects.link(r); x, z, a = pos[i]; place(r, O + V((x, -0.012, z)), (0, math.radians(a), 0)); p = os.path.join(ROOT, "photos", n + ".jpg"); e = box("ph_e", (0, 0, 0), (0.56, 0.004, 0.52), ed, cl); m = pic_mat("ph_" + n, _img(p) if os.path.exists(p) else pim("grey", lambda: Image.new("RGB", (64, 48), (90, 90, 96))), 0.0, 0.35, 0.4)
        ph_ = quad("ph_q", 0.52, 0.39, m, cl); ph_.location = (0, -0.0025, 0.045); hl = val_emit("hl%d" % i, (1.0, 0.25, 0.02), 0.0, clear=True); g = rrect_ring("ring%d" % i, 0.6, 0.56, 0.018, hl, cl); g.location.y = -0.004; pin = sphere("pin", (0, -0.03, 0.225), 0.014, pinm, cl, 20, 12); ps = cyl("pins", (0, 0.0, 0.225), (0, -0.03, 0.225), 0.005, pinm, cl, 12)
        for o in (e, ph_, g, pin, ps): o.parent = r
        H["cards"].append(dict(root=r, hl=hl, pin=O + V((x, -0.032, z)) + Matrix.Rotation(math.radians(a), 3, "Y") @ V((0, 0, 0.225))))
    H["strings"] = []
    for a, b_ in zip(H["cards"], H["cards"][1:]):
        p, q = a["pin"], b_["pin"]; mid = (p + q) / 2 - V((0, 0, 0.035)); H["strings"].append(tube_mesh("string", [p, p.lerp(mid, 0.5) - V((0, 0, 0.012)), mid, mid.lerp(q, 0.5) - V((0, 0, 0.012)), q], 0.0028, red, cl))
    H["blight"] = area_light("cbl", O + V((-0.7, -2.6, 2.2)), O, 0.9, 130, (1.0, 0.86, 0.68), cl); H["bfill"] = area_light("cbf_l", O + V((2.6, -2.2, -0.4)), O, 1.4, 26, (0.5, 0.65, 1.0), cl)
    H["tk_cb"] = ticket_obj("tk_cb", cl, 0.46)
def rrect_ring(name, w, h, t, mat, cl):
    return mesh_obj(name, [(sx * (w / 2 + o), 0, sz * (h / 2 + o)) for o in (0, t) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], mat, coll=cl)

# ================================================================ SET: the giant spreadsheet
RW, RH = 26.0, 1.22   # one row: 26 m wide, 1.22 m deep
def build_sheet():
    cl = coll("sheet"); H["rows"] = []; src = []
    for i in range(16):
        m = pic_mat(f"row{i}", pim(f"row{i}", lambda i=i: art.rowstrip(i)), 0.0, 0.45); side = flat("rowside", (0.1, 0.42, 0.26), 0.5); vs = [(sx * RW / 2, sy * RH / 2 * 0.985, z) for z in (0, -0.09) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        o = mesh_obj(f"row{i}", vs, [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], m, coll=cl); o.data.materials.append(side); uv = o.data.uv_layers.new().data
        for p in o.data.polygons:
            p.material_index = 0 if p.index == 0 else 1
            for li in p.loop_indices: c = o.data.vertices[o.data.loops[li].vertex_index].co; uv[li].uv = (c.x / RW + 0.5, c.y / RH + 0.5)
        src.append(o)
    for i in range(96): o = src[i] if i < 16 else src[i % 16].copy(); (cl.objects.link(o) if i >= 16 else None); H["rows"].append(o)
    H["sh_key"] = area_light("shk", SX + V((-14, 6, 16)), SX + V((0, 8, 0)), 12, 5200, (1.0, 0.93, 0.85), cl); H["sh_rim"] = area_light("shr", SX + V((12, -16, 3)), SX + V((0, 0, -2)), 8, 3600, (1.0, 0.25, 0.08), cl); H["sh_fill"] = area_light("shf", SX + V((10, 40, 18)), SX + V((0, 10, 0)), 14, 3200, (0.45, 0.62, 1.0), cl)
    H["minis"] = []; mg, mb = pic_mat("mini_g", pim("mini_g", lambda: art.minisheet(0)), 0.55, 0.5), pic_mat("mini_b", pim("mini_b", lambda: art.minisheet(1)), 0.55, 0.5)
    a = quad("mini_a", 0.86, 1.1, mg, cl); c = quad("mini_c", 0.86, 1.1, mb, cl)
    for i in range(100):
        r = bpy.data.objects.new(f"mini{i}", None); cl.objects.link(r); f = a if i == 0 else a.copy(); k = c if i == 0 else c.copy()
        if i: cl.objects.link(f); cl.objects.link(k)
        f.parent = r; k.parent = r; f.location.y = -0.012; k.location.y = 0.012; k.rotation_euler.z = math.pi; e = None; H["minis"].append((r, f, k))
def rows_state(t, v=6.0, s0=0.0, fall_from=0.0, edge=0.0):
    """Rows slide toward the edge at y = edge and tip over it into the dark; v rows a second."""
    n = len(H["rows"]); u = s0 + t * v; NF = 34   # NF rows are in the air
    for i, o in enumerate(H["rows"]):
        q = (i - u) % n - NF; y = edge + (q + 0.5) * RH   # q < 0: past the edge
        rn = random.Random(i * 77)
        if q >= 0: o.location = SX + V((0, y, 0)); o.rotation_euler = (0, 0, 0)
        else:
            w = -q / v; g = 9.8 * 0.55; ty = edge - RH * 0.5 * min(1, w * 3) - w * 1.5 * RH; o.location = SX + V((rn.uniform(-1, 1) * w * 0.7, ty, -0.5 * g * w * w)); o.rotation_euler = (min(2.6, w * 2.4) + w * rn.uniform(-0.3, 0.6), w * rn.uniform(-0.35, 0.35), w * rn.uniform(-0.2, 0.2))

# ================================================================ SET: the dark studio for the real screens and the logo
def backdrop_img():
    """The studio wall: Telebuck's violet and orange as two soft pools of light behind a faint dot grid."""
    import numpy as np
    w, h = 2400, 900; y, x = np.mgrid[0:h, 0:w].astype(np.float32); im = np.zeros((h, w, 3), np.float32) + np.array([9, 8, 14], np.float32)
    for cx, cy, sx, sy, c in ((820, 640, 420, 260, (92, 50, 214)), (1560, 700, 400, 220, (228, 92, 22)), (1200, 560, 900, 420, (26, 20, 48))): im += np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)[..., None] * np.array(c, np.float32) * 0.42
    g = ((x % 24 - 12) ** 2 + (y % 24 - 12) ** 2 < 5)[..., None]; im = im * np.where(g, 1.55, 1.0); im += np.random.default_rng(1).normal(0, 1.2, im.shape); return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
def build_void():
    cl = coll("void"); O = VX; fl = flat("vfloor", (0.012, 0.012, 0.014), 0.16, 0.0); mesh_obj("vfloor", [O + V(p) for p in ((-40, -30, 0), (40, -30, 0), (40, 60, 0), (-40, 60, 0))], [(0, 1, 2, 3)], fl, coll=cl)
    bz = flat("vbez", (0.01, 0.01, 0.012), 0.25, 0.3); alu = flat("valu", (0.35, 0.36, 0.38), 0.28, 1.0); r = bpy.data.objects.new("bigmon", None); cl.objects.link(r); m = pic_mat("bigscr", pim("cap_a00", lambda: art.cap("a00")), 1.15, 0.12, 0.6); H["big"] = dict(root=r, scr=m)
    P = [quad("bigq", 3.2, 1.8, m, cl), box("bigb", (0, 0.035, 0), (3.28, 0.05, 1.88), bz, cl, 0.012), box("bign", (0, 0.12, -1.1), (0.34, 0.06, 0.9), alu, cl, 0.01), box("bigf", (0, 0.1, -1.53), (1.2, 0.7, 0.03), alu, cl, 0.01)]
    for o in P: o.parent = r
    place(r, O + V((0, 0, 1.56)))
    bd = quad("backdrop", 40.0, 15.0, pic_mat("backdrop_m", pim("backdrop", backdrop_img), 1.0, 0.9), cl); bd.location = O + V((0, 8.5, 7.4))
    H["bigparts"] = P; H["wall"] = []; th = sorted(f for f in os.listdir(os.path.join(ROOT, "thumbs")) if f.endswith(".jpg")) if os.path.isdir(os.path.join(ROOT, "thumbs")) else []
    H["thumbs"] = {}
    for f in th:
        im = _img(os.path.join(ROOT, "thumbs", f)); w_, h_ = im.size; W1 = 1.6 if w_ > h_ else 0.72; q = quad("th_" + f[:-4], W1, W1 * h_ / w_, pic_mat("thm_" + f[:-4], im, 1.0, 0.25, 0.5), cl); b = box("thb", (0, 0.022, 0), (W1 + 0.04, 0.03, W1 * h_ / w_ + 0.04), bz, cl, 0.006); b.parent = q; q["h"] = W1 * h_ / w_; H["thumbs"][f[:-4]] = q
    H["phone_v"] = phone("vphone", cl, pim("m01", lambda: art.cap("m01"))); H["vkey"] = area_light("vk", O + V((-4, -5, 5)), O + V((0, 0, 1)), 3, 260, (1.0, 0.95, 0.9), cl); H["vrim"] = area_light("vr", O + V((5, 4, 4)), O + V((0, 0, 1)), 3, 420, (1.0, 0.45, 0.12), cl); H["vrim2"] = area_light("vr2", O + V((-6, 4, 3)), O + V((0, 0, 1)), 3, 320, (0.4, 0.2, 1.0), cl)
    H["tk_v"] = ticket_obj("tk_v", cl, 0.62); logo = _img(os.path.join(ROOT, "logo.png")); lm = pic_mat("logo_m", logo, 1.6, 0.3); N = lm.node_tree.nodes; lm.node_tree.links.new(N[lm["tex"]].outputs["Alpha"], N["Principled BSDF"].inputs["Alpha"]); w_, h_ = logo.size; H["logo"] = quad("logo", 3.4, 3.4 * h_ / w_, lm, cl); H["logo_h"] = 3.4 * h_ / w_

# ================================================================ SET: the boss's living room, evening
def build_home():
    cl = coll("home"); O = HX; q = lambda n, P, m: mesh_obj(n, [V(p) + O for p in P], [(0, 1, 2, 3)], m, coll=cl)
    q("hf", ((-5, -5, 0), (5, -5, 0), (5, 2.2, 0), (-5, 2.2, 0)), pbr("hfl", "laminate_floor_02", 2.4, tint=(0.75, 0.6, 0.48))); q("hw", ((-5, 1.1, 0), (5, 1.1, 0), (5, 1.1, 3), (-5, 1.1, 3)), pbr("hwl", "plastered_wall_04", 2.4, tint=(0.36, 0.44, 0.5)))
    place(ph("sofa_03", cl), O + V((0, 0.4, 0))); place(ph("modern_coffee_table_01", cl), O + V((0.2, -1.15, 0)), (0, 0, math.pi / 2)); place(ph("potted_plant_04", cl), O + V((0.55, -1.15, 0.39)), s=1.2); lp = ph("modern_ceiling_lamp_01", cl); place(lp, O + V((1.9, 0.2, 1.75))); pf = ph("standing_picture_frame_01", cl); place(pf, O + V((-0.2, -1.1, 0.39)), (0, 0, 2.0)); mg = dup(H["mug"], cl, O + V((0.1, -1.2, 0.39)), 40)
    H["hphone"] = phone("hphone", cl, pim("m01", lambda: art.cap("m01")), 1.5); point_light("hlamp", O + V((1.9, 0.2, 2.1)), 170, (1.0, 0.62, 0.3), cl, 0.12); area_light("hkey", O + V((-3, -3, 2.6)), O + V((0, 0, 0.8)), 1.8, 170, (0.6, 0.72, 1.0), cl); H["hglow"] = point_light("hglow", O, 1.2, (0.9, 0.95, 1.0), cl, 0.05)
    avatar("boss", "boss", cl, O + V((0.05, 0.12, 0)), 0)
# ================================================================ SET: the building site that waits for our beams
def build_site():
    cl = coll("site"); O = PX; st = H["steel"]; g = pbr("dirt", "concrete_floor_worn_001", 5.0, tint=(0.62, 0.47, 0.34)); mesh_obj("sg", [O + V(p) for p in ((-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0))], [(0, 1, 2, 3)], g, coll=cl)
    dup(H["hallm"], cl, O + V((34, 62, 0)), 0); dup(H["hallm"], cl, O + V((-22, 70, 0)), 0)
    con = pbr("sconc", "concrete_floor_worn_001", 1.4, tint=(0.9, 0.9, 0.9)); V0, F0 = ibeam_mesh("s", 1.0, 0.3, 0.3, 0.012, 0.02, 0.02); src = mesh_obj("sbeam", V0, F0, st, coll=cl); src.location.z = -50
    def beam(a, b, s=1.0):
        a, b = V(a), V(b); o = src.copy(); cl.objects.link(o); o.location = O + (a + b) / 2; o.scale = (s, (b - a).length, s); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (b - a).to_track_quat("Y", "Z")
    for i in range(4):
        for j in range(3):
            top = 10.8 if (i + j) % 4 else 7.4; beam((i * 6, j * 6, 0), (i * 6, j * 6, top)); box("pad", O + V((i * 6, j * 6, 0.12)), (0.9, 0.9, 0.28), con, cl, 0.03)
            for k in (3.6, 7.2):
                if i < 3 and not (k > 4 and i >= 1): beam((i * 6 + 0.15, j * 6, k), (i * 6 + 5.85, j * 6, k), 0.85)
                if j < 2 and not (k > 4 and i >= 2): beam((i * 6, j * 6 + 0.15, k), (i * 6, j * 6 + 5.85, k), 0.85)
    for i, j, k in ((0, 0, 3.6), (1, 0, 3.6), (0, 1, 3.6), (1, 1, 3.6), (0, 0, 7.2), (0, 1, 7.2)): box("slab", O + V((i * 6 + 3, j * 6 + 3, k + 0.24)), (5.9, 5.9, 0.16), con, cl, 0.01)
    sun_light("ssun", (0.75, 0.55, -0.32), 4.2, (1.0, 0.74, 0.5), cl, 1.5)
def build():
    W_.clear(); reset_core(); make_camera(); sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 16
    build_hall(); build_office(); build_board(); build_sheet(); build_void(); build_home(); build_site(); build_shards(); build_vprops()
    for m in bpy.data.materials:   # office glass etc. from the models stays; every image keeps its own colour space
        m.use_backface_culling = False
exec(open(os.path.join(ROOT, "shots.py")).read())
