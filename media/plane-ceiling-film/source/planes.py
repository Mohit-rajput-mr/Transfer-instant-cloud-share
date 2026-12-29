# The airplanes: real CC BY models (models.json), cleaned (wheels up), scaled to life size, painted in our own colours.
# Every airplane: nose +x, left wing +y, up +z, origin at mid-body; metres.
from core import *
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
P = {}
NAVY, TEAL, ORANGE, WHITE = (10, 26, 58), (12, 92, 122), (240, 112, 34), (238, 240, 242)
F = lambda px: ImageFont.truetype(os.path.join(ROOT, "fonts", "archivo_800.ttf"), px)
def side_paint(name, x0, x1, z0, z1, belly, tailx, finz, doors=(), pxm=140, lines=True, bright=1.0):
    """The paint seen from the side: white body, a dark belly that sweeps up into the tail, an orange edge, panel lines, doors."""
    s = 2; W, H = int((x1 - x0) * pxm / s), int((z1 - z0) * pxm / s); X = lambda x: (x - x0) / (x1 - x0) * W; Z = lambda z: (z1 - z) / (z1 - z0) * H
    im = Image.new("RGB", (W, H), WHITE); d = ImageDraw.Draw(im)
    def sweep(off):
        pts = [];  n = 80
        for i in range(n + 1): x = x1 + (x0 - x1) * i / n; k = clamp((tailx - x) / (tailx - x0 - (x1 - x0) * .10)); pts.append((X(x + off * .4), Z(belly + (finz - belly) * k ** 2.0 - off)))
        return pts + [(X(x0) - 9, H + 9), (X(x1) + 9, H + 9)]
    d.polygon(sweep(-(z1 - z0) * .034), fill=ORANGE); d.polygon(sweep(0), fill=NAVY); im = im.resize((W * s, H * s), Image.LANCZOS); W *= s; H *= s; d = ImageDraw.Draw(im)
    if lines:
        g = (196, 200, 205)
        r = random.Random(3); x = x0 + 1
        while x < x1: d.line([(X(x) , 0), (X(x), H)], fill=None) if False else None; x += 2.4
    return im
def paint_mat(name, im, x0, x1, z0, z1, half, txt=None, tpos=(0, 0), tw=8.0, rough=.22, wing=(.66, .68, .70), wingpat=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    def ma(op, a, c=0.0, e=0.0, cl=False):
        q = N.new("ShaderNodeMath"); q.operation = op; q.use_clamp = cl
        for i, z in enumerate((a, c, e)):
            if isinstance(z, (int, float)): q.inputs[i].default_value = z
            else: L.new(z, q.inputs[i])
        return q.outputs[0]
    tc = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0]); x, y, z = s.outputs
    nn = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Normal"], nn.inputs[0])
    def tex(img, u, v, ext="EXTEND"):
        c = N.new("ShaderNodeCombineXYZ"); L.new(u, c.inputs[0]); L.new(v, c.inputs[1]); t = N.new("ShaderNodeTexImage"); t.image = pil_img(name + img[0], img[1]); t.extension = ext; L.new(c.outputs[0], t.inputs["Vector"]); return t
    def mix(f, a, c, bt="MIX"):
        q = N.new("ShaderNodeMix"); q.data_type = "RGBA"; q.blend_type = bt
        for k_, w_ in (("Factor", f), ("A", a), ("B", c)):
            if isinstance(w_, (int, float)): q.inputs[k_].default_value = w_
            elif isinstance(w_, tuple): q.inputs[k_].default_value = (*w_, 1)
            else: L.new(w_, q.inputs[k_])
        return q.outputs["Result"]
    u = ma("DIVIDE", ma("SUBTRACT", x, x0), x1 - x0); v = ma("DIVIDE", ma("SUBTRACT", z, z0), z1 - z0); col = tex(("side", im), u, v).outputs["Color"]
    ay = ma("ABSOLUTE", y)
    if txt:
        f = F(300); bb = f.getbbox(txt); ti = Image.new("RGBA", (bb[2] - bb[0] + 40, bb[3] - bb[1] + 40), (*NAVY, 0)); ImageDraw.Draw(ti).text((20 - bb[0], 20 - bb[1]), txt, font=f, fill=(*NAVY, 255)); th = tw * ti.height / ti.width
        u1 = ma("DIVIDE", ma("SUBTRACT", x, tpos[0]), tw); left = ma("GREATER_THAN", y, 0.0); u2 = ma("ADD", ma("MULTIPLY", u1, ma("SUBTRACT", 1.0, ma("MULTIPLY", left, 2.0))), left); v1 = ma("DIVIDE", ma("SUBTRACT", z, tpos[1]), th)
        t = tex(("txt", ti), u2, v1, "CLIP"); fac = ma("MULTIPLY", t.outputs["Alpha"], ma("LESS_THAN", ay, half + .3)); col = mix(fac, col, t.outputs["Color"])
    # the wings: pale grey skin with panel joints that follow the sweep, slightly different tone per panel
    iswing = ma("GREATER_THAN", ay, half)
    wc = N.new("ShaderNodeRGB"); wc.outputs[0].default_value = (*wing, 1); w_out = wc.outputs[0]
    if wingpat:
        xs = ma("ADD", x, ma("MULTIPLY", ay, .62)); c = N.new("ShaderNodeCombineXYZ"); L.new(ay, c.inputs[0]); L.new(xs, c.inputs[1]); br = N.new("ShaderNodeTexBrick"); L.new(c.outputs[0], br.inputs["Vector"])
        for k_, w_ in (("Scale", 1.0), ("Mortar Size", .012), ("Mortar Smooth", .3), ("Brick Width", 3.1), ("Row Height", .95), ("Bias", .2)): br.inputs[k_].default_value = w_
        br.inputs["Color1"].default_value = (*[q * 1.0 for q in wing], 1); br.inputs["Color2"].default_value = (*[q * .93 for q in wing], 1); br.inputs["Mortar"].default_value = (*[q * .55 for q in wing], 1); w_out = br.outputs["Color"]
    col = mix(iswing, col, w_out)
    # body panel joints: faint rings every 2.4 m and two long seams; soft dirt streaks
    ring = ma("LESS_THAN", ma("ABSOLUTE", ma("SUBTRACT", ma("FRACT", ma("DIVIDE", x, 2.4)), .5)), .0035); seam = ma("LESS_THAN", ma("ABSOLUTE", ma("SUBTRACT", ma("FRACT", ma("DIVIDE", ma("ADD", z, 50.0), 1.15)), .5)), .006)
    jt = ma("MULTIPLY", ma("MAXIMUM", ring, seam), ma("MULTIPLY", ma("LESS_THAN", ay, half + .4), .30)); col = mix(jt, col, (.16, .18, .21))
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.18, 1.2, 1.2); L.new(tc.outputs["Object"], mp.inputs["Vector"]); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Detail"].default_value = 6; L.new(mp.outputs["Vector"], nz.inputs["Vector"])
    dr = N.new("ShaderNodeMapRange"); L.new(nz.outputs["Fac"], dr.inputs["Value"]); dr.inputs["From Min"].default_value = .45; dr.inputs["From Max"].default_value = .8; dr.inputs["To Min"].default_value = 0; dr.inputs["To Max"].default_value = .16; col = mix(dr.outputs[0], col, (.62, .60, .56), "MULTIPLY")
    L.new(col, b.inputs["Base Color"]); rr = N.new("ShaderNodeMapRange"); L.new(nz.outputs["Fac"], rr.inputs["Value"]); rr.inputs["To Min"].default_value = rough * .8; rr.inputs["To Max"].default_value = rough * 1.6; L.new(rr.outputs[0], b.inputs["Roughness"]); b.inputs["Coat Weight"].default_value = .5; b.inputs["Coat Roughness"].default_value = .06
    return m
def imp(k):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A("glb", k + ".glb")); bpy.context.view_layer.update(); return [o for o in bpy.data.objects if o not in before]
def bbw(o):
    p = [o.matrix_world @ V(c) for c in o.bound_box]; return V([min(q[i] for q in p) for i in range(3)]), V([max(q[i] for q in p) for i in range(3)])
def bake(obs, M, name, cl, tag=None):
    """Join objects into one mesh with the transform applied: M @ world."""
    for o in obs: q = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(M @ q); o.matrix_world = Matrix()
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    r = bpy.context.view_layer.objects.active; r.name = name; move_to(r, cl); return r
def rig(name, cl, parts):
    e = bpy.data.objects.new(name, None); cl.objects.link(e); e.rotation_mode = "QUATERNION"
    for o in parts: o.parent = e
    return e
def sweep_new(names, keep):
    k = {o.name for o in keep}
    for n in names:
        o = bpy.data.objects.get(n)
        if o and n not in k: bpy.data.objects.remove(o, do_unlink=True)
def swap(o, old, new):
    for i, m in enumerate(o.data.materials):
        if m and m.name.split(".0")[0] == old: o.data.materials[i] = new
def std_mats():
    if "std" in P: return P["std"]
    gl = flat("pl_glass", (.012, .018, .028), .04); gl.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = .9; e = gl.node_tree.nodes["Principled BSDF"]; e.inputs["Emission Color"].default_value = (1, .72, .42, 1); e.inputs["Emission Strength"].default_value = 0
    P["std"] = dict(glass=gl, lip=flat("pl_lip", (.80, .81, .83), .25, 1.0), metal=flat("pl_metal", (.42, .41, .40), .32, 1.0), burnt=flat("pl_burnt", (.23, .19, .16), .38, 1.0), dark=flat("pl_dark", (.012, .012, .014), .5), fan=flat("pl_fan", (.20, .205, .22), .30, 1.0),
        red=emit("pl_red", (1, .03, .02), 6), white=emit("pl_wht", (1, 1, 1), 10), grn=emit("pl_grn", (.05, 1, .25), 8)); return P["std"]
def single_skin(o, near=.012):
    """Faces lying twice in the model (exact copies, or a layer hidden a few mm under another) flicker against each other: keep the outer one."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new(); bm.from_mesh(o.data); seen, kill = set(), []
    for f in bm.faces:
        c = f.calc_center_median(); k = (round(c.x, 3), round(c.y, 3), round(c.z, 3))
        if k in seen: kill.append(f)
        else: seen.add(k)
    n0 = len(kill); bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.normal_update(); b = BVHTree.FromBMesh(bm); kill = []
    for f in bm.faces:
        if f.normal.length < .5: kill.append(f); continue
        h = b.ray_cast(f.calc_center_median() + f.normal * .0003, f.normal, near)
        if h[0] is not None and h[1].dot(f.normal) > .7: kill.append(f)
    print("single skin", o.name, "copies", n0, "hidden", len(kill), flush=True); bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(o.data); bm.free()
def build_b787(cl):
    S = std_mats(); new = imp("b787"); names = [o.name for o in new]; M = Matrix.Translation((8.6, 0.05, .45)) @ Matrix.Rotation(math.pi / 2, 4, "Z")
    bad = ("LandingGear", "FrontWheel", "FrontGearHinge", "Circle", "Cylinder", "LandingLight", "TaxiLight", "P40Service", "Plane", "FrontLandingGearDoor"); body, fans = [], []
    for o in new:
        if o.type != "MESH": continue
        pn = o.parent.name if o.parent else o.name; lo, hi = bbw(o); c = (lo + hi) / 2; gear = pn.startswith("Cube") and (hi.z - lo.z) < 9 and ((abs(c.y - 9) < 2.6 and hi.x < 6 and lo.x > -6 and lo.y > 4) or c.y < -12)
        if any(b in pn for b in bad) or gear or o.data.materials[0].name == "Material.002": continue
        (fans if "EngineTurboFan" in pn else body).append(o)
    side = side_paint("b787", -29, 29, -4.2, 12.2, -2.3, -8, 13.5); mat = paint_mat("b787_paint", side, -29, 29, -4.2, 12.2, 3.05, "ORBI", (12.6, .98), 4.1)
    fl = [[o for o in fans if bbw(o)[0].x > 0], [o for o in fans if bbw(o)[0].x < 0]]; parts = []
    for i, g in enumerate(fl):
        f = bake(g, M, "b787_fan%d" % i, cl); lo, hi = bbw(f); c = (lo + hi) / 2; f.data.transform(Matrix.Translation(-c)); f.location = c; parts.append(f); swap(f, "Material", S["fan"]); swap(f, "Silver", S["lip"])
        for j, mm in enumerate(f.data.materials): f.data.materials[j] = S["fan"] if mm and mm.name.startswith("Material") else S["lip"]
    b = bake(body, M, "b787_body", cl); mp = {"Body": mat, "Window": S["glass"], "Glass": S["glass"], "Mirror": S["glass"], "Silver": S["lip"], "RawMetal": S["metal"], "BurnedMetal": S["burnt"], "Material": S["dark"], "BlackParts": S["dark"], "Rubber": S["dark"], "NAV_Light": S["white"], "Red_Beacon": S["red"], "RandomRedGlass": S["red"], "RedParts": S["red"], "material_0": mat}
    for i, m in enumerate(b.data.materials): b.data.materials[i] = mp.get(m.name.split(".")[0], mat)
    sweep_new(names, parts + [b]); [single_skin(q) for q in parts + [b]]
    r = rig("B787", cl, [b] + parts); P["b787"] = dict(rig=r, fans=parts, body=b, eng=[p.location.copy() for p in parts]); return P["b787"]
def build_other(k, cl, length, livery, rot, drop=None, half=1.4, dive=0.0):
    S = std_mats(); new = imp(k); names = [o.name for o in new]; ms = [o for o in new if o.type == "MESH" and not (drop and drop(o))]; lo = V((1e9,) * 3); hi = -lo
    for o in ms:
        a, b = bbw(o); lo = V([min(lo[i], a[i]) for i in range(3)]); hi = V([max(hi[i], b[i]) for i in range(3)])
    c = (lo + hi) / 2; R_ = Matrix.Rotation(math.radians(dive), 4, "Y") @ Matrix.Rotation(rot, 4, "Z"); d = hi - lo; L_ = d.x if abs(math.cos(rot)) > .7 else d.y; M = Matrix.Scale(length / L_, 4) @ R_ @ Matrix.Translation(-c); b = bake(ms, M, k + "_body", cl)
    sweep_new(names, [b])
    if livery: livery(b, S)
    P[k] = dict(rig=rig(k.upper(), cl, [b]), body=b, fans=[]); return P[k]
def islands(o, test):
    """Delete every loose piece of the mesh for which test(lo, hi, material name) is true (wheels, legs, gear doors)."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); seen, kill = set(), []
    for f in bm.faces:
        if f in seen: continue
        st, fs, vs = [f], [], set(); seen.add(f)
        while st:
            g = st.pop(); fs.append(g); vs.update(g.verts)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen: seen.add(h); st.append(h)
        lo = [min(v.co[i] for v in vs) for i in range(3)]; hi = [max(v.co[i] for v in vs) for i in range(3)]; m = o.data.materials[f.material_index]
        if test(lo, hi, m.name if m else ""): kill += fs
    bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(o.data); bm.free()
def clean_img(im, boxes=(), sat=.16):
    """Take an airline's colours and names off a texture: coloured pixels and the given boxes (fractions) become the plain paint."""
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1].copy(); base = np.median(a[:, :, :3].reshape(-1, 3), axis=0); c = a[:, :, :3]; a[:, :, :3][(c.max(2) - c.min(2)) > sat] = base
    for x0, y0, x1, y1 in boxes: a[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w), :3] = base
    im.pixels.foreach_set(a[::-1].ravel()); im.update()
def gloss(o, rough=.25, coat=.5):
    for m in o.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m and m.use_nodes else None
        if b: b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Metallic"].default_value = 0 if not b.inputs["Metallic"].is_linked else b.inputs["Metallic"].default_value
def build_rjet(cl, inside=False):
    """The small jet of the night story, in plain colours of nobody. inside=True keeps the model's own cockpit materials."""
    build_other("rjet", cl, 26.8, None, math.pi); o = P["rjet"]["body"]; S = std_mats(); islands(o, lambda lo, hi, m: hi[2] < -1.0 and lo[2] < -1.5 and (hi[0] - lo[0]) < 3.0 or (lo[2] < -1.55 and hi[2] < -.8 and lo[0] > 11))
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); mi = [i for i, m in enumerate(o.data.materials) if m and m.name == "DefaultWhite"]      # the model's front left door is open: close it with the mirror of the right-hand skin
    F_ = [f for f in bm.faces if f.material_index in mi and 6.0 < f.calc_center_median().x < 10.4 and all(-1.3 < v.co.y < .02 and -1.2 < v.co.z < 1.25 for v in f.verts)]; mp = {}
    for f in F_:
        vs = []
        for v in f.verts:
            if v not in mp: mp[v] = bm.verts.new((v.co.x, -v.co.y * .994, v.co.z * .994))
            vs.append(mp[v])
        try: g = bm.faces.new(vs[::-1]); g.material_index = f.material_index; g.smooth = True
        except ValueError: pass
    bm.to_mesh(o.data); bm.free()
    side = side_paint("rjet", -13.4, 13.4, -2.1, 3.0, -1.35, -6.5, 2.2, pxm=100); mat = paint_mat("rjet_paint", side, -13.4, 13.4, -2.1, 3.0, 1.35, None); gl = S["glass"].copy(); gl.name = "rj_glass"; b = gl.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (.03, .035, .045, 1); P["rjet"]["glass"] = gl
    for i, m in enumerate(o.data.materials):
        if m.name == "DefaultWhite" or m.name == "DefaultWhite_NONE": o.data.materials[i] = mat
        elif m.name == "Transparent": o.data.materials[i] = gl
    return P["rjet"]
def build_cockpit(cl):
    """The flight deck of the small jet, from the model's own detailed interior: screens lit, two pilots."""
    from people import avatar
    keep = P.get("rjet"); build_other("rjet", cl, 26.8, None, math.pi); o = P.pop("rjet")["body"]; o.name = "cockpit"; P.update(rjet=keep) if keep else None
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x < 7.6], context="FACES"); bm.to_mesh(o.data); bm.free(); scr = ("ai", "mfd", "pfd", "rmu", "cdu", "chrono", "compass", "mfd-pfd", "pfd-1", "ai0", "warning")
    lit = ("overhead", "panel", "pedestal", "channel", "ctrl", "disc", "flaps", "gear", "stall", "speedbrake", "parkbrake", "thrust", "throttle", "panel1", "panel2", "panel3", "panel4", "panel5"); P["scr"] = []
    for m in o.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m and m.use_nodes else None
        if not b: continue
        k = m.name.replace("DefaultWhite_", "").split(".png")[0]; src = b.inputs["Base Color"].links[0].from_socket if b.inputs["Base Color"].is_linked else None; b.inputs["Metallic"].default_value = 0; b.inputs["Roughness"].default_value = .55
        if m.name == "Transparent": m.node_tree.nodes.remove(b); t = m.node_tree.nodes.new("ShaderNodeBsdfTransparent"); m.node_tree.links.new(t.outputs[0], m.node_tree.nodes["Material Output"].inputs["Surface"]); continue
        if m.name in ("DefaultWhite", "DefaultWhite_NONE"): b.inputs["Base Color"].default_value = (.12, .13, .15, 1); [m.node_tree.links.remove(l) for l in list(b.inputs["Base Color"].links)]; continue
        if src and (k in scr or k.startswith(lit)): m.node_tree.links.new(src, b.inputs["Emission Color"]); e = 3.2 if k in scr else .10; b.inputs["Emission Strength"].default_value = e; P["scr"].append((b.inputs["Emission Strength"], e))
    e = bpy.data.objects.new("COCKPIT", None); cl.objects.link(e); o.parent = e; P["cock"] = dict(rig=e, body=o); a = avatar("pil1", "ck1", cl, (9.72, .5, -.8), 90); b = avatar("pil2", "ck2", cl, (9.72, -.5, -.8), 90); P["cock"]["crew"] = (a, b)
    point_light("ck_glow", (10.15, 0, .05), 5, (.55, .75, 1.0), cl, .25); point_light("ck_dome", (9.45, 0, .22), 2.2, (1, .62, .35), cl, .2)
def cockpit(t, lit=1.0):
    from people import act
    for s, e in P["scr"]: s.default_value = e * lit
    a, b = P["cock"]["crew"]; act(a, "m_sit_chair_idle_neutral_01", t, loc=(9.72, .5, -.8), rz=90, sit=.17); act(b, "m_sit_chair_idle_look_around", t, off=60, loc=(9.72, -.5, -.8), rz=90, sit=.17)
def build_concorde(cl):
    build_other("concorde", cl, 61.7, None, math.pi, dive=13.3); o = P["concorde"]["body"]
    for i in bpy.data.images:
        n = i.name
        if n.startswith("Image_") and n.endswith(".001") or n in ("Image_1", "Image_4", "Image_8", "Image_3", "Image_2"):
            k = n.split("_")[1].split(".")[0]
            if any(i == q.image for m in o.data.materials if m and m.use_nodes for q in m.node_tree.nodes if q.type == "TEX_IMAGE"): clean_img(i, {"1": [(.20, .012, .33, .05), (.20, .14, .33, .185), (.79, .015, .87, .05), (.79, .14, .87, .18)], "4": [(.80, .37, .87, .51)], "8": [(.80, .10, .87, .23)]}.get(k, []))
    gloss(o, .22); return P["concorde"]
def build_u2(cl):
    build_other("u2", cl, 19.2, None, 0.0)
    for m in P["u2"]["body"].data.materials:
        if m.name.startswith("KIL"): [clean_img(q.image, sat=.10) for q in m.node_tree.nodes if q.type == "TEX_IMAGE"]
    gloss(P["u2"]["body"], .42, .15); return P["u2"]
def spin(k, t, rate=7.3):
    for f in P[k]["fans"]: f.rotation_euler = (math.radians((t * FPS * rate) % 360), 0, 0)
def place(k, p=(0, 0, 0), yaw=0.0, pitch=0.0, roll=0.0, t=0.0):
    """Nose up = positive pitch, right wing down = positive roll (degrees)."""
    r = P[k]["rig"]; r.location = p; r.rotation_quaternion = (Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Rotation(-math.radians(pitch), 4, "Y") @ Matrix.Rotation(math.radians(roll), 4, "X")).to_quaternion(); spin(k, t)
