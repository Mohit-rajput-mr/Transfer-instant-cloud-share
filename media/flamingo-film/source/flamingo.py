# THE FLAMINGO FILM ("what happens when a flamingo eats the wrong snack?") — portrait, Blender (bpy, Cycles).
# Facts: flamingo chicks hatch grey/white; the pink comes from carotenoids (canthaxanthin, astaxanthin) in algae and brine
# shrimp, processed in the liver and laid into growing feathers; blueberry blue is anthocyanin (a different pigment family);
# Bugatti Chiron 1,500 PS; Tsar Bomba (1961) ~50 megatons, the largest bomb ever detonated, dropped under a parachute.
# Models (Objaverse, CC BY 4.0 — see ../README.md): flamingo (muppe5), stork in flight (recoloured into a flamingo), chick,
# Bugatti Chiron, Tsar Bomba, Alaskan pink shrimp scan, egg, tyres, wooden bowl. People: Microsoft Rocketbox (MIT).
# City: real San Francisco from OpenStreetMap (ODbL), built by the Maps film's builder (imported as a module).
#   /tmp/bv/bin/python flamingo.py still t1,t2,... [rs] [samples]   -> build/still_<t>.png (+ .json overlays)
#   /tmp/bv/bin/python flamingo.py frames a b [rs] [samples]
import os, sys, json, math, random
ROOT = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.normpath(os.path.join(ROOT, "..", "..", "maps-film", "source"))
_CFG = json.load(open(os.path.join(ROOT, "render.json"))) if os.path.exists(os.path.join(ROOT, "render.json")) else {}
os.environ["ASPECT"] = os.environ.get("ASPECT") or _CFG.get("aspect", "port")
sys.path.insert(0, MAPS)
import maps as M
import bpy, bmesh
from mathutils import Vector, Matrix, Euler, Quaternion, noise
V = Vector; clamp, sm, lerp, span, ease = M.clamp, M.sm, M.lerp, M.span, M.ease
A = lambda *p: os.path.join(ROOT, "assets", *p)
OUT = os.path.join(ROOT, "build"); os.makedirs(OUT, exist_ok=True)
FPS = M.FPS; BW, BH = M.BW, M.BH
_MA = M.A
def _A2(*p):   # textures: this film's assets first, then the Maps film's
    f = os.path.join(ROOT, "assets", *p); return f if os.path.exists(f) else _MA(*p)
M.A = _A2

# ---------------------------------------------------------------- our timeline (flamingo voice)
LINES = json.load(open(os.path.join(ROOT, "vo/lines.json")))["lines"] if os.path.exists(os.path.join(ROOT, "vo/lines.json")) else []
WORDS = json.load(open(os.path.join(ROOT, "vo/words.json"))) if os.path.exists(os.path.join(ROOT, "vo/words.json")) else {}
DUR = json.load(open(os.path.join(ROOT, "vo/lines.json")))["duration"] if LINES else 60.0
ORDER = [l["key"] for l in json.load(open(os.path.join(ROOT, "script.json")))]
_EST = {}
def _est():   # before the voice exists: 3 s per line
    t = 5.0
    for k in ORDER: _EST[k] = (t, t + 3.0); t += 3.5
_est()
def KT(k):
    for l in LINES:
        if l["key"] == k: return l["at"]
    return _EST[k][0]
def KE(k):
    for l in LINES:
        if l["key"] == k: return l["at"] + l["dur"]
    return _EST[k][1]
def WW(k, word, n=0, frac=0.5):
    hits = [w for w in WORDS.get(k, []) if w[0].lower().strip(",.?!:;'").startswith(word.lower())]
    return KT(k) + hits[n][1] if len(hits) > n else KT(k) + frac * (KE(k) - KT(k))
def FR(k, u): return KT(k) + u * (KE(k) - KT(k))
TOP = 300
def BIG(t, text, t0, t1, px=96, color="#ffffff", sub=None, y=None):
    M.big(t, text, t0, t1, y=TOP if y is None else y, px=px, color=color, sub=sub, x=BW / 2)
def shake(t, t0, t1, amp):
    if not (t0 <= t < t1): return V((0, 0, 0))
    k = (1 - (t - t0) / (t1 - t0)) * amp
    return V((noise.noise(V((t * 23, 0.3, 0))), noise.noise(V((0.7, t * 23, 0))), noise.noise(V((0, 1.1, t * 23))))) * k

W_ = M.W_
def coll(n): return M.coll(n)
def imp(path, cl, scale=1.0, loc=(0, 0, 0), rz=0.0, keep_anim=False):
    """Import a glb into collection cl; bake its node transforms into the meshes (no empties left); returns (meshes, root)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.type == "MESH" and o.name.startswith("Icosphere")]:
        new.remove(o); bpy.data.objects.remove(o, do_unlink=True)
    for o in new:
        for c_ in list(o.users_collection): c_.objects.unlink(o)
        cl.objects.link(o)
    if keep_anim:
        root = bpy.data.objects.new(os.path.basename(path) + "_root", None); cl.objects.link(root)
        for o in new:
            if o.parent is None: o.parent = root
        root.scale = (scale,) * 3; root.location = loc; root.rotation_euler = (0, 0, rz)
        return new, root
    bpy.context.view_layer.update()
    meshes = [o for o in new if o.type == "MESH"]
    for o in meshes:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for o in new:
        if o.type != "MESH": bpy.data.objects.remove(o, do_unlink=True)
    for o in meshes:
        if o.data.users > 1: o.data = o.data.copy()
        o.data.transform(o.matrix_world); o.matrix_world = Matrix()
    root = bpy.data.objects.new(os.path.basename(path) + "_root", None); cl.objects.link(root)
    for o in meshes: o.parent = root
    root.scale = (scale,) * 3; root.location = loc; root.rotation_euler = (0, 0, rz)
    return meshes, root
def bounds(objs):
    bpy.context.view_layer.update()
    mn = V((1e18,) * 3); mx = V((-1e18,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ V(c); mn = V(map(min, mn, w)); mx = V(map(max, mx, w))
    return mn, mx
def vnode(m, key, v=0.0):
    N = m.node_tree.nodes; n = N.new("ShaderNodeValue"); n.outputs[0].default_value = v; m[key] = n.name; return n
def setv(m, key, v): m.node_tree.nodes[m[key]].outputs[0].default_value = v

# ================================================================ sets
import numpy as np
import bird as BD
FX = {}; CLIPS = {}
PINK = (0.95, 0.22, 0.42)
def pastel(ob, rgb_of, detail=0.55, rough=0.6):
    """Repaint: each material's own light/dark detail kept (its picture, normalised), the colour replaced by rgb_of(name)."""
    for i, m_ in enumerate(ob.data.materials):
        if m_ is None: continue
        rgb = rgb_of(m_.name)
        if rgb is None: continue
        m = m_.copy(); N, L = m.node_tree.nodes, m.node_tree.links; b = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
        if b is None: continue
        lk = b.inputs["Base Color"].links
        for nm in ("Metallic", "Emission Color", "Emission Strength"):
            for l_ in list(b.inputs[nm].links): L.remove(l_)
        b.inputs["Metallic"].default_value = 0.0; b.inputs["Emission Strength"].default_value = 0.0
        if lk:
            src = lk[0].from_socket; im = next((n.image for n in N if n.type == "TEX_IMAGE" and n.image and n.outputs["Color"].links and any(l_.to_node in (b, lk[0].from_node) or l_.from_node is lk[0].from_node for l_ in n.outputs["Color"].links)), None)
            mean = 0.35
            if im:
                px = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(px); c = px.reshape(-1, 4)[::97, :3]; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); mean = max(0.02, float((c @ [0.2126, 0.7152, 0.0722]).mean()))
            bw = N.new("ShaderNodeRGBToBW"); L.new(src, bw.inputs[0]); k = N.new("ShaderNodeMapRange"); k.inputs["From Min"].default_value = 0.0; k.inputs["From Max"].default_value = 2 * mean; k.inputs["To Min"].default_value = 1 - detail; k.inputs["To Max"].default_value = 1 + detail * 0.45; L.new(bw.outputs[0], k.inputs["Value"])
            vm = N.new("ShaderNodeVectorMath"); vm.operation = "SCALE"; vm.inputs[0].default_value = rgb; L.new(k.outputs[0], vm.inputs["Scale"]); L.new(vm.outputs[0], b.inputs["Base Color"])
        else: b.inputs["Base Color"].default_value = (*rgb, 1)
        if not b.inputs["Roughness"].links: b.inputs["Roughness"].default_value = rough
        ob.data.materials[i] = m
def join_mesh(name, vs, fs, mat, cl, smooth=True):
    return M.mesh_obj(name, vs, fs, mat, smooth=smooth, coll=cl)
def billow_mesh(name, mat, cl, seed=1, sub=5):
    """One puff of thick smoke: a ball whose surface is a crowd of smaller balls (two sizes), like a cauliflower head."""
    g = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0); P = np.array([v.co for v in bm.verts]); P /= np.linalg.norm(P, axis=1, keepdims=True); R = np.full(len(P), 0.62)
    for n_, r0, r1, d0 in ((26, 0.34, 0.50, 0.62), (150, 0.12, 0.20, 0.86)):
        for i in range(n_):
            z = 1 - 2 * (i + 0.5) / n_; a = i * 2.39996 + g.uniform(-0.3, 0.3); q = math.sqrt(1 - z * z); c = np.array((q * math.cos(a), q * math.sin(a), z)); r = g.uniform(r0, r1)
            if d0 > 0.8: j = int(np.argmax(P @ c)); c = c * (R0[j] - 0.35 * r)
            else: c = c * d0
            b = P @ c; disc = b * b - (c @ c - r * r); ok = (disc > 0) & (b > 0); h = np.where(ok, b + np.sqrt(np.maximum(disc, 0)), 0); R = np.maximum(R, h)
        R0 = R.copy()
    for v, r in zip(bm.verts, R): v.co = v.co.normalized() * float(r)
    bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); [setattr(p, "use_smooth", True) for p in me.polygons]; me.materials.append(mat); o = bpy.data.objects.new(name, me); cl.objects.link(o); o.hide_render = True; return o
def smoke_mat(name, rgb, sss=0.35, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = 1.0
    b.inputs["Specular IOR Level"].default_value = 0.0; b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = emit
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3.5; nz.inputs["Detail"].default_value = 7; L.new(tc.outputs["Object"], nz.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.55; bp.inputs["Distance"].default_value = 0.10; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"]); b.inputs["Subsurface Weight"].default_value = sss; b.inputs["Subsurface Radius"].default_value = (1, 1, 1); b.inputs["Subsurface Scale"].default_value = 0.04; return m
class Puffs:
    """A cloud made of many billow balls (three shapes), moved every frame."""
    def __init__(self, name, mat, cl, n, sub=4):
        self.I = [M.Inst(f"{name}{k}", billow_mesh(f"{name}_src{k}", mat, cl, seed=11 + k, sub=sub), n // 3 + 1, cl) for k in range(3)]
    def set(self, items):   # items: [(pos, size, (rx, ry, rz))]
        for k, I in enumerate(self.I):
            it = items[k::3][:I.n]; I.set([tuple(a[0]) for a in it], [tuple(a[2]) for a in it], [((a[1],) * 3 if not hasattr(a[1], "__len__") else tuple(a[1])) for a in it])

def glb_one(path, cl, name, size, axis="z", keep=None):
    """Import a glb as ONE mesh object (joined), scaled so its extent along axis = size, centred on x/y, base at z=0."""
    ms, root = imp(path, cl)
    if keep: ms = [o for o in ms if keep(o)] or ms
    for o in list(root.children):
        if o not in ms: bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
    ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix(); bpy.data.objects.remove(root, do_unlink=True)
    mn, mx = bounds([ob]); ext = {"x": mx.x - mn.x, "y": mx.y - mn.y, "z": mx.z - mn.z, "max": max(mx - mn)}[axis]
    s_ = size / ext; ob.data.transform(Matrix.Scale(s_, 4) @ Matrix.Translation(-V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))))
    ob.name = name; return ob
def recolor(ob, rgb, keep_tex=True, rough=None):
    """Multiply every material of ob by rgb (a fresh copy of each material)."""
    for i, m_ in enumerate(ob.data.materials):
        if m_ is None: continue
        mm = m_.copy(); tint_mul(mm, rgb, by_lum=False); ob.data.materials[i] = mm
        if rough is not None:
            b = next((n for n in mm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if b and not b.inputs["Roughness"].links: b.inputs["Roughness"].default_value = rough
def inst_copy(src, cl, loc, rz=0.0, s=1.0, name=None):
    c = src.copy(); cl.objects.link(c); c.location = loc; c.rotation_euler = (0, 0, rz); c.scale = (s,) * 3
    if name: c.name = name
    return c
def ph_model(name, cl):
    """A Poly Haven model (glTF): its meshes joined into one object at the origin."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A("ph", name, name + ".gltf"))
    new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update()
    ms = [o for o in new if o.type == "MESH"]
    for o in ms:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for o in new:
        if o.type != "MESH": bpy.data.objects.remove(o, do_unlink=True)
    for o in ms:
        for c_ in list(o.users_collection): c_.objects.unlink(o)
        cl.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix(); ob.name = name; return ob
def sign_image():
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("RGB", (1200, 700), (246, 244, 236)); d = ImageDraw.Draw(im)
    fp = os.path.join(ROOT, "fonts", "Archivo-ExtraBold.ttf")
    if not os.path.exists(fp): fp = M.font.__globals__.get("F800", fp) if hasattr(M, "font") else fp
    def F(px):
        try: return ImageFont.truetype(fp, px)
        except Exception: return M.font(px)
    d.rectangle([18, 18, 1182, 682], outline=(30, 30, 34), width=10)
    for y, txt, px, col in ((120, "PLEASE DO NOT FEED", 104, (28, 28, 34)), (300, "HYDROGEN BOMBS", 130, (228, 40, 110)), (500, "TO THE FLAMINGOS", 104, (28, 28, 34))):
        f = F(px); bb = d.textbbox((0, 0), txt, font=f); d.text(((1200 - (bb[2] - bb[0])) / 2 - bb[0], y - bb[1]), txt, font=f, fill=col)
    return M.pil_img("sign_img", im)

def build_studio():
    """The explainer stage (the reference's look): pink-to-cyan sky, a cyan floor with a white grid, a white pedestal
    with a pink band. Far from the yard (its own light)."""
    cl = coll("studio"); S = STUDIO
    fm = bpy.data.materials.new("studio_floor"); fm.use_nodes = True; N = fm.node_tree.nodes; L = fm.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx.inputs[0])
    def gridline(sock):
        f = N.new("ShaderNodeMath"); f.operation = "MULTIPLY"; f.inputs[1].default_value = 1 / 0.6; L.new(sock, f.inputs[0])
        fr = N.new("ShaderNodeMath"); fr.operation = "PINGPONG"; fr.inputs[1].default_value = 0.5; L.new(f.outputs[0], fr.inputs[0])
        lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; lt.inputs[1].default_value = 0.012; L.new(fr.outputs[0], lt.inputs[0]); return lt.outputs[0]
    mx_ = N.new("ShaderNodeMath"); mx_.operation = "MAXIMUM"; L.new(gridline(sx.outputs[0]), mx_.inputs[0]); L.new(gridline(sx.outputs[1]), mx_.inputs[1]); cd_ = N.new("ShaderNodeCameraData"); fd = N.new("ShaderNodeMapRange"); fd.interpolation_type = "SMOOTHSTEP"; fd.inputs["From Min"].default_value = 4.0; fd.inputs["From Max"].default_value = 14.0; fd.inputs["To Min"].default_value = 1.0; fd.inputs["To Max"].default_value = 0.0; L.new(cd_.outputs["View Distance"], fd.inputs["Value"]); mf = N.new("ShaderNodeMath"); mf.operation = "MULTIPLY"; L.new(mx_.outputs[0], mf.inputs[0]); L.new(fd.outputs[0], mf.inputs[1]); mx_ = mf
    mc = N.new("ShaderNodeMix"); mc.data_type = "RGBA"; L.new(mx_.outputs[0], mc.inputs["Factor"]); mc.inputs["A"].default_value = (0.012, 0.27, 0.42, 1); mc.inputs["B"].default_value = (0.85, 0.97, 1.0, 1)
    L.new(mc.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.25; b.inputs["Coat Weight"].default_value = 0.6
    es = N.new("ShaderNodeMath"); es.operation = "MULTIPLY"; es.inputs[1].default_value = 0.35; L.new(mx_.outputs[0], es.inputs[0]); L.new(mc.outputs["Result"], b.inputs["Emission Color"]); L.new(es.outputs[0], b.inputs["Emission Strength"])
    fl_ = M.box("studio_floor", S + V((0, 0, -0.05)), (200, 200, 0.1), fm, cl)
    # pedestal: white satin drum with a pink band and a pink lip (lathe), radius 1 unit (scaled per shot)
    wh = M.flat("ped_white", (0.92, 0.9, 0.92), rough=0.35); pk = M.flat("ped_pink", (0.93, 0.22, 0.38), rough=0.35)
    ped = bpy.data.objects.new("pedestal", None); cl.objects.link(ped)
    parts = [M.lathe("ped_base", [(0.0, 0.0), (1.08, 0.0), (1.1, 0.04), (1.1, 0.2), (1.08, 0.24), (0.0, 0.24)], wh, cl),
             M.lathe("ped_band", [(0.0, 0.24), (1.02, 0.24), (1.03, 0.27), (1.03, 0.43), (1.02, 0.46), (0.0, 0.46)], pk, cl),
             M.lathe("ped_top", [(0.0, 0.46), (1.0, 0.46), (1.02, 0.5), (1.02, 0.66), (1.0, 0.7), (0.0, 0.7)], wh, cl)]
    for o in parts: o.parent = ped
    ped.location = S; FX["ped"] = ped
    for (loc, tgt, sz, pw) in ((S + V((-3, -4, 5)), S, 3, 420), (S + V((4, -3, 3)), S, 3, 120), (S + V((1.5, 4, 4)), S, 3, 380)):
        M.area_light("st_light", loc, tgt, sz, pw, (1.0, 0.97, 0.97), cl)
    # the egg: a real egg profile (Hügelschäffer), chalky white with fine pores; split along a zig-zag crack
    FX["egg"] = build_egg(cl)
    # the chick: the chick scan re-coloured to a flamingo chick's grey down, with real fluff (hair curves)
    ck, croot = imp(A("chick.glb"), cl, keep_anim=False); mn, mx = bounds(ck); s_ = 0.17 / (mx.z - mn.z)
    croot.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(ck)
    croot.location = S + V((0, 0, 0)) - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); FX["chick"] = croot; FX["chick_off"] = croot.location - S
    down = M.flat("chick_down", (0.42, 0.42, 0.43), rough=0.9)
    body = max(ck, key=lambda o: len(o.data.vertices))
    for o in ck:
        for i_, m_ in enumerate(o.data.materials):
            if m_ is None: continue
            mm = m_.copy(); bb = next((n for n in mm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bb:
                hs = mm.node_tree.nodes.new("ShaderNodeHueSaturation"); lk = bb.inputs["Base Color"].links
                if lk: mm.node_tree.links.new(lk[0].from_socket, hs.inputs["Color"])
                hs.inputs["Saturation"].default_value = 0.0; hs.inputs["Value"].default_value = 0.55; mm.node_tree.links.new(hs.outputs[0], bb.inputs["Base Color"])
            o.data.materials[i_] = mm
    FX["chick_s"] = s_; FX["chick_rz"] = 0.0
    dn = fluff(body, cl, 16000, 0.013 / s_, 0.00028 / s_, (0.50, 0.50, 0.55), skip=[(V((0.903, -3.317, 7.142)), 0.62), (V((-1.017, -3.416, 7.122)), 0.62), (V((-0.027, -4.25, 6.55)), 0.72), (V((-0.027, -3.75, 6.62)), 0.62)]);
    em_ = M.flat("chick_eye", (0.006, 0.005, 0.006), rough=0.05)
    for (x_, y_, z_) in ((0.86, -3.24, 7.16), (-0.98, -3.33, 7.14)):   # big wet eyes
        bm_ = bmesh.new(); bmesh.ops.create_uvsphere(bm_, u_segments=32, v_segments=20, radius=0.43); me_ = bpy.data.meshes.new("chick_eye"); bm_.to_mesh(me_); bm_.free(); [setattr(p, "use_smooth", True) for p in me_.polygons]; me_.materials.append(em_); eo_ = bpy.data.objects.new("chick_eye", me_); cl.objects.link(eo_); eo_.parent = croot; eo_.matrix_parent_inverse = Matrix(); eo_.location = (x_, y_, z_)
    dn.parent = croot; dn.matrix_parent_inverse = Matrix()
    cv = [V((0, 0, 0)), V((0.012, 0.002, 0.001)), V((0.009, 0.010, 0.002)), V((-0.002, 0.007, 0))]; ch = M.mesh_obj("chip", cv, [(0, 1, 2, 3)], M.flat("chip_m", (0.93, 0.91, 0.88), rough=0.7), coll=cl); ch.modifiers.new("s", "SOLIDIFY").thickness = 0.001; FX["chips"] = M.Inst("chips", ch, 40, cl)
    # the adult on the pedestal is the yard flamingo, moved here per shot; shrimp that fly to her
    sm_, sr = imp(A("shrimp.glb"), cl); sm_ = [o for o in sm_ if len(o.data.vertices) > 100]
    bpy.ops.object.select_all(action="DESELECT")
    for o in sm_: o.select_set(True)
    bpy.context.view_layer.objects.active = sm_[0]; bpy.ops.object.join(); so = bpy.context.view_layer.objects.active
    for o in list(sr.children):
        if o is not so: bpy.data.objects.remove(o, do_unlink=True)
    dm_ = so.modifiers.new("dec", "DECIMATE"); dm_.ratio = 0.08
    bpy.context.view_layer.objects.active = so; bpy.ops.object.modifier_apply(modifier="dec")
    mn, mx = bounds([so]); so.parent = None; so.data.transform(Matrix.Scale(0.06 / max(mx - mn), 4) @ Matrix.Translation(-(mn + mx) / 2)); so.matrix_world = Matrix()
    bpy.data.objects.remove(sr, do_unlink=True); so.hide_render = True; FX["shrimp_src"] = so
    FX["shrimp"] = []
    for i in range(10):
        c = so.copy(); cl.objects.link(c); c.hide_render = True; FX["shrimp"].append(c)

def build_egg(cl):
    """Shell halves of a 9 cm egg (scaled up 2.4x for the stage), split by a zig-zag crack at 62 % height."""
    S_ = 0.09 * 2.4; Bw = 0.72 * S_; w = 0.06 * S_   # length, breadth, egg asymmetry (Hügelschäffer)
    def r_at(z):   # z from 0 (bottom) to S_ (top)
        x = z - S_ / 2; L_ = S_ / 2; v = (L_ * L_ - x * x) / (L_ * L_ + 2 * w * x + w * w)
        return Bw / 2 * math.sqrt(max(0.0, v))
    def zcut(a): return 0.62 * S_ + 0.016 * S_ * (2 * abs(((a * 7 / (2 * math.pi)) % 1.0) - 0.5) * 2 - 1)
    shell = bpy.data.materials.new("eggshell"); shell.use_nodes = True; N = shell.node_tree.nodes; L = shell.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 900; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].color = (0.83, 0.81, 0.78, 1); cr.color_ramp.elements[1].color = (0.97, 0.96, 0.94, 1); L.new(nz.outputs["Fac"], cr.inputs["Fac"])
    sv = N.new("ShaderNodeTexVoronoi"); sv.inputs["Scale"].default_value = 120; sv.inputs["Randomness"].default_value = 1.0; L.new(tc.outputs["Object"], sv.inputs["Vector"]); sn_ = N.new("ShaderNodeTexNoise"); sn_.inputs["Scale"].default_value = 40; L.new(tc.outputs["Object"], sn_.inputs["Vector"])
    sr_ = N.new("ShaderNodeMapRange"); sr_.inputs["From Min"].default_value = 0.36; sr_.inputs["From Max"].default_value = 0.66; sr_.inputs["To Min"].default_value = 0.0; sr_.inputs["To Max"].default_value = 0.38; L.new(sn_.outputs["Fac"], sr_.inputs["Value"]); sl_ = N.new("ShaderNodeMath"); sl_.operation = "LESS_THAN"; L.new(sv.outputs["Distance"], sl_.inputs[0]); L.new(sr_.outputs[0], sl_.inputs[1])
    sm_ = N.new("ShaderNodeMix"); sm_.data_type = "RGBA"; L.new(sl_.outputs[0], sm_.inputs["Factor"]); L.new(cr.outputs["Color"], sm_.inputs["A"]); sm_.inputs["B"].default_value = (0.30, 0.25, 0.23, 1); L.new(sm_.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.7; b.inputs["Subsurface Weight"].default_value = 0.15; b.inputs["Subsurface Radius"].default_value = (0.003, 0.003, 0.003)
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.08; L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    def half(name, lo):
        NA, NZ = 96, 40; vs, fs = [], []
        for i in range(NA):
            a = 2 * math.pi * i / NA; zc = zcut(a)
            for j in range(NZ + 1):
                z = (zc * j / NZ) if lo else (zc + (S_ - zc) * j / NZ)
                r = r_at(z); vs.append(V((r * math.cos(a), r * math.sin(a), z)))
        for i in range(NA):
            i2 = (i + 1) % NA
            for j in range(NZ): fs.append((i * (NZ + 1) + j, i2 * (NZ + 1) + j, i2 * (NZ + 1) + j + 1, i * (NZ + 1) + j + 1))
        o = M.mesh_obj(name, vs, fs, shell, smooth=True, coll=cl); so = o.modifiers.new("th", "SOLIDIFY"); so.thickness = 0.0012; so.offset = -1; return o
    lo = half("egg_lo", True); hi = half("egg_hi", False)
    # the crack line: a thin dark ribbon along the cut, revealed around the egg by 'prog'
    NA = 192; pts = [V((r_at(zcut(2 * math.pi * i / NA)) * 1.004 * math.cos(2 * math.pi * i / NA), r_at(zcut(2 * math.pi * i / NA)) * 1.004 * math.sin(2 * math.pi * i / NA), zcut(2 * math.pi * i / NA))) for i in range(NA + 1)]
    vs, fs = [], []
    for i, p in enumerate(pts): vs += [p + V((0, 0, -0.0011)), p + V((0, 0, 0.0011))]
    for i in range(NA): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    km = bpy.data.materials.new("crack_m"); km.use_nodes = True; N = km.node_tree.nodes; L = km.node_tree.links; b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.05, 0.045, 0.04, 1)
    pr = vnode(km, "prog", 0.0); tc = N.new("ShaderNodeTexCoord"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx.inputs[0])
    at = N.new("ShaderNodeMath"); at.operation = "ARCTAN2"; L.new(sx.outputs[1], at.inputs[0]); L.new(sx.outputs[0], at.inputs[1])
    an = N.new("ShaderNodeMath"); an.operation = "MULTIPLY_ADD"; an.inputs[1].default_value = 1 / (2 * math.pi); an.inputs[2].default_value = 0.5; L.new(at.outputs[0], an.inputs[0])
    lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; L.new(an.outputs[0], lt.inputs[0]); L.new(pr.outputs[0], lt.inputs[1])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(lt.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    ck = M.mesh_obj("egg_crack", vs, fs, km, coll=cl)
    root = bpy.data.objects.new("egg", None); cl.objects.link(root)
    for o in (lo, hi, ck): o.parent = root
    root.location = STUDIO; FX["egg_hi"] = hi; FX["egg_lo"] = lo; FX["crack_m"] = km; FX["egg_h"] = S_
    return root

def build_world():
    """One world for all sets: the city's physical sky (flight, park), the sunny HDRI (yard), the studio gradient."""
    w = bpy.context.scene.world; nt = w.node_tree; N = nt.nodes; L = nt.links
    out = [n for n in N if n.type == "OUTPUT_WORLD"][0]; city = out.inputs["Surface"].links[0].from_socket
    et = N.new("ShaderNodeTexEnvironment"); et.image = bpy.data.images.load(A("hdri", "sunny.exr")); mp = N.new("ShaderNodeMapping"); tc = N.new("ShaderNodeTexCoord")
    L.new(tc.outputs["Generated"], mp.inputs["Vector"]); L.new(mp.outputs[0], et.inputs["Vector"]); mp.inputs["Rotation"].default_value = (0, 0, math.radians(150))
    hs = N.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 1.38; L.new(et.outputs["Color"], hs.inputs["Color"]); by = N.new("ShaderNodeBackground"); L.new(hs.outputs["Color"], by.inputs["Color"]); by.inputs["Strength"].default_value = 1.0
    # studio: camera-ray height -> cyan at the horizon to pink above
    sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sx.inputs[0])
    cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements; E[0].position = 0.0; E[0].color = (0.015, 0.40, 0.55, 1); E[1].position = 0.50; E[1].color = (0.98, 0.46, 0.70, 1)
    e = E.new(0.10); e.color = (0.10, 0.66, 0.80, 1); e = E.new(0.27); e.color = (0.70, 0.60, 0.88, 1); L.new(sx.outputs[2], cr.inputs["Fac"])
    bs = N.new("ShaderNodeBackground"); L.new(cr.outputs["Color"], bs.inputs["Color"]); bs.inputs["Strength"].default_value = 1.0
    m1 = N.new("ShaderNodeMixShader"); L.new(city, m1.inputs[1]); L.new(by.outputs[0], m1.inputs[2])
    m2 = N.new("ShaderNodeMixShader"); L.new(m1.outputs[0], m2.inputs[1]); L.new(bs.outputs[0], m2.inputs[2]); L.new(m2.outputs[0], out.inputs["Surface"])
    FX["wmix"] = (m1, m2); FX["w_yard"] = by

def blueberry_mat():
    """Highbush blueberry: deep blue-black skin under a pale waxy bloom (rough, bluish-white), slight sheen."""
    m = bpy.data.materials.new("blueberry"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 150; nz.inputs["Detail"].default_value = 4; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = 0.35; cr.color_ramp.elements[0].color = (0.022, 0.022, 0.20, 1); cr.color_ramp.elements[1].position = 0.85; cr.color_ramp.elements[1].color = (0.075, 0.095, 0.40, 1)
    L.new(nz.outputs["Fac"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.42
    if "Sheen Weight" in b.inputs: b.inputs["Sheen Weight"].default_value = 0.25; b.inputs["Sheen Tint"].default_value = (0.7, 0.75, 1.0, 1)
    bm = N.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = 0.04; L.new(nz.outputs["Fac"], bm.inputs["Height"]); L.new(bm.outputs["Normal"], b.inputs["Normal"])
    return m

def part_copy(src, keep, name, cl):
    """A static copy of part of a mesh (vertices where keep(co) is true)."""
    me = src.data.copy(); bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context="VERTS"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); cl.objects.link(o); return o

def fcurves_of(act):
    try: return list(act.fcurves)
    except Exception: pass
    out = []
    for ly in act.layers:
        for st in ly.strips:
            for cb in st.channelbags: out += list(cb.fcurves)
    return out

def eval_action(arm, act, f):
    """Pose an armature from a clip at frame f (each character its own clock). Retargeted: the clip's rig has its own
    rest pose (not the avatars' T-pose), so each bone gets the clip's armature-space orientation (same skeleton and bone
    axes), turned back into a local rotation on the avatar's rest (copying the raw local rotations left a T-pose)."""
    rest = CLIPS[act + "_rest"]; Q = {}
    for fc in CLIPS[act]:
        dp = fc.data_path
        if not dp.startswith('pose.bones["'): continue
        bn = dp.split('"')[1]; prop = dp.rsplit(".", 1)[-1]
        if prop == "rotation_quaternion": Q.setdefault(bn, [1.0, 0.0, 0.0, 0.0])[fc.array_index] = fc.evaluate(f)
        elif prop == "rotation_euler": Q.setdefault(bn + "#e", [0.0, 0.0, 0.0])[fc.array_index] = fc.evaluate(f)
    def basis_s(bn):
        if bn in Q: return Quaternion(Q[bn]).normalized()
        if bn + "#e" in Q: return Euler(Q[bn + "#e"]).to_quaternion()
        return Quaternion()
    spose = {}
    def src_pose(bn):   # the clip's armature-space pose rotation of bone bn
        if bn in spose: return spose[bn]
        rq, par = rest[bn]
        if par and par in rest: r = src_pose(par) @ (rest[par][0].inverted() @ rq) @ basis_s(bn)
        else: r = rq @ basis_s(bn)
        spose[bn] = r; return r
    tpose = {}
    for pb in arm.pose.bones:
        bn = pb.name; rt = pb.bone.matrix_local.to_quaternion(); par = pb.parent
        if bn in rest: tp = src_pose(bn)   # same Rocketbox skeleton and bone axes: copy the clip's armature-space orientation
        else: tp = (tpose[par.name] @ par.bone.matrix_local.to_quaternion().inverted() @ rt) if par else rt
        tpose[bn] = tp
        if par: basis = rt.inverted() @ par.bone.matrix_local.to_quaternion() @ tpose[par.name].inverted() @ tp
        else: basis = rt.inverted() @ tp
        pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = basis

def load_clip(nm):
    if nm in CLIPS: return
    before = set(bpy.data.objects); acts0 = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=A("anim", nm + ".max.fbx"), automatic_bone_orientation=False)
    new = set(bpy.data.objects) - before
    act = max([a for a in bpy.data.actions if a not in acts0], key=lambda a: sum(1 for fc in fcurves_of(a) if fc.data_path.startswith("pose.bones")))
    rig = [o for o in new if o.type == "ARMATURE"][0]
    CLIPS[nm + "_rest"] = {b.name: (b.matrix_local.to_quaternion(), b.parent.name if b.parent else None) for b in rig.data.bones}
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    act.use_fake_user = True; CLIPS[nm] = fcurves_of(act)
    fr = [k.co.x for fc in CLIPS[nm] for k in fc.keyframe_points]; CLIPS[nm + "_len"] = (min(fr), max(fr))

def tint_mul(m, rgb, by_lum=True):
    """Multiply a material's base colour by rgb, weighted by brightness (white feathers -> pink, black stays black)."""
    N = m.node_tree.nodes; L = m.node_tree.links; b = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
    if not b: return
    lk = b.inputs["Base Color"].links; src = lk[0].from_socket if lk else None
    if src is None:
        c = N.new("ShaderNodeRGB"); c.outputs[0].default_value = b.inputs["Base Color"].default_value; src = c.outputs[0]
    mu = N.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; L.new(src, mu.inputs["A"]); mu.inputs["B"].default_value = (*rgb, 1)
    if by_lum:
        bw = N.new("ShaderNodeRGBToBW"); L.new(src, bw.inputs[0]); L.new(bw.outputs[0], mu.inputs["Factor"])
    else: mu.inputs["Factor"].default_value = 1.0
    L.new(mu.outputs["Result"], b.inputs["Base Color"])

def build_crowd():
    """Alamo Square, San Francisco (real place, the city's terrain height): ten Rocketbox people on the lawn."""
    cl = coll("park"); PX, PY = -2824.0, -1061.0; z0 = M.GZ(PX, PY); FX["park"] = V((PX, PY, z0))
    gm = M.pbr("lawn", "leafy_grass", scale=0.6, bump=0.3, rough_mul=2.5, tint=(0.42, 0.80, 0.20))
    def hz(x, y): return M.GZ(x, y) + 0.3 + 0.05 * noise.noise(V((x * 0.2, y * 0.2, 7)))   # follows the real hill
    z0 = hz(PX, PY); FX["park"] = V((PX, PY, z0))
    M.move_to(M.grid("lawn", PX - 70, PX + 70, PY - 70, PY + 70, 0.7, hz, gm), cl)
    for nm in ("m_run_fast_01", "m_run_fast_02", "f_run_fast_01", "f_run_extremefemale", "m_idle_look_around_01", "f_idle_look_around_01"): load_clip(nm)
    import glob as _g
    PEOPLE = ["Male_Adult_01", "Female_Adult_02", "Male_Adult_03", "Female_Adult_04", "Male_Adult_08", "Female_Adult_09", "Business_Male_02", "Male_Adult_12", "Female_Adult_12", "Male_Adult_16"]
    g = random.Random(21); FX["crowd"] = []
    # downtown (the blast) is to the north-east of the park: they look that way, then run toward the camera (south-west)
    for i, nm in enumerate(PEOPLE):
        col = _g.glob(A("rb", nm, "*_body_color.jpg"))
        if not col: continue
        prefix = os.path.basename(col[0]).split("_body")[0]
        x = PX + g.uniform(-3.5, 3.5); y = PY + g.uniform(0.5, 5.5)
        arm, body = M.avatar(nm, nm, prefix, f"p{i}", (x, y, hz(x, y)), 225 + g.uniform(-25, 25))
        M.move_to(arm, cl); M.move_to(body, cl)
        fem = nm.startswith("Female")
        FX["crowd"].append(dict(arm=arm, p0=V((x, y, arm.location.z)), look=("f_" if fem else "m_") + "idle_look_around_01",
                                run=("f_run_extremefemale" if i % 3 == 0 else "f_run_fast_01") if fem else ("m_run_fast_01" if i % 2 else "m_run_fast_02"),
                                ph=g.uniform(0, 30), react=g.uniform(0.0, 0.45), spd=g.uniform(4.6, 6.2), rz=math.radians(g.uniform(30, 75))))

def blueberry_mesh(cl, mat, r=0.0065):
    """One berry: a slightly flattened sphere with the five-lobed calyx crown dimpled into its top."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=18, radius=r)
    for v in bm.verts:
        p = v.co; z = p.z / r; ang = math.atan2(p.y, p.x)
        v.co.z *= 0.86
        if z > 0.55:   # the crown: a dimple with five lobes around it
            k = (z - 0.55) / 0.45; lobe = 0.5 + 0.5 * math.cos(5 * ang)
            v.co.z -= r * (0.38 * k * k) - r * 0.1 * k * lobe * (1 - k)
    me = bpy.data.meshes.new("berry"); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new("berry", me); cl.objects.link(o); me.materials.append(mat); return o


STUDIO = V((0, 400, 0))

FL_RZ = math.radians(80)                       # she stands at the origin facing screen right, a touch toward us
HD = 0.60                                      # how far in front of her feet the food lies
def build_bird():
    cl = coll("bird"); B = BD.Bird(A("flamingo.glb"), cl); FX["B"] = B; B.root = Matrix.Rotation(FL_RZ, 4, "Z"); B.pose()
    FX["heap"] = B.root @ V((0.027, -HD, 0.0))
def build_yard():
    """The sunny backyard of the reference: lush lawn, pastel cottages with mint roofs, white picket fence, turquoise pool,
    palms, the warning sign (our words), two flamingo friends, a pile of blueberries. Camera to the south."""
    cl = coll("yard"); g = random.Random(5)
    gm0 = M.pbr("yard_lawn", "leafy_grass", scale=0.7, bump=0.3, rough_mul=2.2, tint=(0.42, 0.80, 0.20))
    px0, px1, py0, py1 = 0.05, 7.5, 2.3, 5.2
    def hz(x, y): return 0.012 * noise.noise(V((x * 0.4, y * 0.4, 3)))
    M.move_to(M.grid("yard_ground", -40, 40, -30, 60, 0.25, hz, gm0, keep=lambda x, y: not (px0 < x < px1 and py0 < y < py1)), cl)
    # the lawn: tufts of curved blades
    vs, fs = [], []; tg = random.Random(3)
    for k in range(22):
        a0 = tg.uniform(0, 6.283); r0 = tg.uniform(0, 0.024); hgt = tg.uniform(0.035, 0.066); lean = tg.uniform(0.25, 0.75); w0 = tg.uniform(0.0022, 0.0036); ca, sa = math.cos(a0), math.sin(a0); n0 = len(vs)
        for j in range(5):
            u = j / 4; w = w0 * (1 - u) + 0.0002; dx = lean * hgt * u * u; px, py, pz = r0 * ca + ca * dx, r0 * sa + sa * dx, hgt * u - 0.25 * lean * hgt * u * u
            vs += [V((px - sa * w, py + ca * w, pz)), V((px + sa * w, py - ca * w, pz))]
        for j in range(4): fs.append((n0 + 2 * j, n0 + 2 * j + 1, n0 + 2 * j + 3, n0 + 2 * j + 2))
    bmx = bpy.data.materials.new("blade_m"); bmx.use_nodes = True; N, L = bmx.node_tree.nodes, bmx.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx.inputs[0]); mr = N.new("ShaderNodeMapRange"); mr.inputs["From Max"].default_value = 0.055; L.new(sx.outputs[2], mr.inputs["Value"])
    cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements; E[0].color = (0.020, 0.095, 0.008, 1); E[1].color = (0.155, 0.37, 0.030, 1); L.new(mr.outputs[0], cr.inputs["Fac"])
    gp = N.new("ShaderNodeNewGeometry"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.9; L.new(gp.outputs["Position"], nz.inputs["Vector"]); vr = N.new("ShaderNodeValToRGB"); vr.color_ramp.elements[0].color = (0.72, 0.86, 0.7, 1); vr.color_ramp.elements[1].color = (1.15, 1.08, 0.9, 1); L.new(nz.outputs["Fac"], vr.inputs["Fac"])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1.0; L.new(cr.outputs["Color"], mx.inputs["A"]); L.new(vr.outputs["Color"], mx.inputs["B"]); L.new(mx.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.55
    tuft = M.mesh_obj("tuft", vs, fs, bmx, smooth=True, coll=cl); P, R, S = [], [], []
    while len(P) < 72000:
        y = -3.0 + 11.0 * g.random() ** 1.5; w = 1.6 + 0.42 * (y + 3.0); x = 0.2 + g.uniform(-w, w)
        if px0 - 0.35 < x < px1 + 0.4 and py0 - 0.42 < y < py1 + 0.42: continue
        far = clamp((y - 1) / 6); s_ = g.uniform(0.8, 1.2) * (1 + 1.1 * far); P.append((x, y, hz(x, y) - 0.004)); R.append((g.uniform(-0.1, 0.1), g.uniform(-0.1, 0.1), g.uniform(0, 6.3))); S.append((s_, s_, s_ * g.uniform(0.7, 1.0) / (1 + 0.5 * far)))
    M.Inst("lawn_i", tuft, len(P), cl).set(P, R, S)
    # pool: bright tiles, pale stone coping, turquoise water with light ripples
    tiles = M.pbr("pool_tiles", "blue_floor_tiles_01", scale=0.5, bump=0.2); cope = M.pbr("pool_cope", "white_sandstone_blocks_02", scale=0.8, bump=0.3, tint=(1.25, 1.22, 1.18)); cx, cy, wx, wy = (px0 + px1) / 2, (py0 + py1) / 2, px1 - px0, py1 - py0
    for (c, s3) in (((cx, py0, -0.4), (wx, 0.08, 0.8)), ((cx, py1, -0.4), (wx, 0.08, 0.8)), ((px0, cy, -0.4), (0.08, wy, 0.8)), ((px1, cy, -0.4), (0.08, wy, 0.8))): M.box("pool_wall", c, s3, tiles, cl)
    for (c, s3) in (((cx, py0 - 0.17, 0.035), (wx + 0.68, 0.34, 0.09)), ((cx, py1 + 0.17, 0.035), (wx + 0.68, 0.34, 0.09)), ((px0 - 0.17, cy, 0.035), (0.34, wy, 0.09)), ((px1 + 0.17, cy, 0.035), (0.34, wy, 0.09))): M.box("pool_cope", c, s3, cope, cl, 0.012)
    wm = bpy.data.materials.new("pool_water"); wm.use_nodes = True; N, L = wm.node_tree.nodes, wm.node_tree.links; b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord"); wn = N.new("ShaderNodeTexNoise"); wn.inputs["Scale"].default_value = 1.3; L.new(tc.outputs["Object"], wn.inputs["Vector"])
    ad = N.new("ShaderNodeVectorMath"); ad.operation = "MULTIPLY_ADD"; L.new(wn.outputs["Color"], ad.inputs[0]); ad.inputs[1].default_value = (0.5, 0.5, 0.5); L.new(tc.outputs["Object"], ad.inputs[2]); vo = N.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 3.2; L.new(ad.outputs[0], vo.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements; E[0].color = (0.62, 0.98, 1.0, 1); E[1].position = 0.14; E[1].color = (0.045, 0.60, 0.78, 1); L.new(vo.outputs["Distance"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"]); L.new(cr.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 0.18
    b.inputs["Roughness"].default_value = 0.06; bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.10; L.new(wn.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"]); FX["water"] = wn
    M.box("pool_water", (cx, cy, -0.06), (wx - 0.02, wy - 0.02, 0.04), wm, cl)
    WHITE = (0.86, 0.86, 0.84)
    fe = glb_one(A("fence.glb"), cl, "fence_src", 1.15, "z"); pastel(fe, lambda n: WHITE, 0.25, 0.5); fmn, fmx = bounds([fe]); fw = fmx.x - fmn.x; fe.hide_render = True; x = -14.0
    while x < 16: inst_copy(fe, cl, (x + fw / 2, 8.0, 0)).hide_render = False; x += fw
    ho = glb_one(A("house.glb"), cl, "house_src", 3.9, "z"); ho.hide_render = True
    MINT, TEAL = (0.22, 0.72, 0.62), (0.16, 0.62, 0.60)
    for i, (hx, wall) in enumerate(((-12.6, (0.62, 0.50, 0.86)), (-7.4, (0.98, 0.74, 0.36)), (-2.3, (0.98, 0.42, 0.42)), (2.9, (0.98, 0.76, 0.38)), (8.0, (0.62, 0.50, 0.88)), (13.2, (0.98, 0.50, 0.50)))):
        h_ = ho.copy(); h_.data = ho.data.copy(); cl.objects.link(h_); h_.hide_render = False
        pastel(h_, lambda n: wall if "Siding" in n else (MINT if i % 2 else TEAL) if "Roof" in n else None if "Glass" in n else WHITE, 0.42); h_.location = (hx, 15.0 + (i % 2) * 0.7, 0)
    pa = glb_one(A("palm.glb"), cl, "palm_src", 6.6, "z"); pastel(pa, lambda n: (0.10, 0.42, 0.045) if "Leaf" in n else (0.42, 0.27, 0.15), 0.6); pa.hide_render = True; FX["pa"] = pa; FX["tuft"] = tuft
    dp = glb_one(A("datepalm.glb"), cl, "dpalm_src", 4.6, "z"); dp.hide_render = True
    for (x, y, src, s_, rz) in ((1.7, 9.2, pa, 0.92, 0.4), (3.6, 10.2, pa, 1.08, 2.2), (-2.6, 9.6, pa, 0.98, 4.0), (-8.0, 10.0, pa, 1.05, 1.0), (9.0, 9.4, pa, 0.9, 5.0), (-1.4, 10.4, dp, 0.85, 1.0), (7.0, 9.2, dp, 0.8, 3.0)): inst_copy(src, cl, (x, y, 0), rz, s_).hide_render = False
    sh1 = ph_model("shrub_01", cl); sh2 = ph_model("shrub_02", cl); fw_ = ph_model("flower_gazania", cl)
    for o in (sh1, sh2, fw_): recolor(o, (1.05, 1.5, 0.75) if o is not fw_ else (1.3, 1.2, 1.2)); o.hide_render = True
    for i in range(22): inst_copy((sh1, sh2)[i % 2], cl, (-12 + i * 1.25 + g.uniform(-0.3, 0.3), 7.45, 0), g.uniform(0, 6.3), g.uniform(0.8, 1.3)).hide_render = False
    for i in range(60): inst_copy(fw_, cl, (g.uniform(-8, 9), g.uniform(6.2, 7.0), 0), g.uniform(0, 6.3), g.uniform(1.0, 1.6)).hide_render = False
    # the warning sign (our own words) behind her
    wood = M.pbr("sign_wood", "laminate_floor_02", scale=1.0, tint=(1.0, 0.72, 0.46)); sp = V((-0.62, 1.75, 0)); rz = math.radians(8)
    for sx_ in (-0.36, 0.36): M.box("sign_post", (sp.x + sx_, sp.y + 0.05, 0.36), (0.06, 0.05, 0.72), wood, cl, 0.005)
    sm_ = bpy.data.materials.new("sign_face"); sm_.use_nodes = True; N, L = sm_.node_tree.nodes, sm_.node_tree.links; tx = N.new("ShaderNodeTexImage"); tx.image = sign_image(); tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"]); L.new(tx.outputs["Color"], N["Principled BSDF"].inputs["Base Color"]); N["Principled BSDF"].inputs["Roughness"].default_value = 0.55
    bd = M.rrect_plane("sign_board", 0.92, 0.54, 0.02, sm_, cl); bd.location = (sp.x, sp.y - 0.02, 0.70); bd.rotation_euler = (math.radians(90), 0, 0); M.box("sign_back", (sp.x, sp.y + 0.005, 0.70), (0.94, 0.03, 0.56), wood, cl)
    # two friends by the pool (the same bird, posed, frozen)
    B = FX["B"]
    for (x, y, rz_, s_, kw) in ((-1.05, 3.6, 1.2, 0.98, dict(yaw=0.5, z=1.24)), (1.75, 6.05, -1.9, 0.95, dict(f=0.42, z=0.62, pitch=-0.3, bp=0.4))):
        B.pose(**kw); root = bpy.data.objects.new("friend", None); cl.objects.link(root); root.location = (x, y, 0); root.rotation_euler = (0, 0, rz_); root.scale = (s_,) * 3; inv = B.root.inverted()
        for o in [B.ob, B.fe] + [e[0] for e in B.eyes]:
            c = o.copy(); c.data = o.data.copy(); cl.objects.link(c); mw = inv @ o.matrix_world; c.parent = root; c.matrix_parent_inverse = Matrix(); c.matrix_basis = mw; c.hide_render = False
            for i, m_ in enumerate(c.data.materials): c.data.materials[i] = m_.copy()
    B.pose()
    # the blueberries: dropped one by one so each rests on the ones below
    r = 0.0195; bmat = blueberry_mat(); berry = blueberry_mesh(cl, bmat, r); berry.hide_render = True; FX["berry_r"] = r; pts = []; c = FX["heap"]
    for i in range(78):
        best = None
        for _ in range(26):
            a = g.uniform(0, 6.283); d = 0.150 * math.sqrt(g.random()); x, y = c.x + d * math.cos(a), c.y + d * math.sin(a); z = r + 0.012
            for q in pts:
                dd = 4 * r * r * 0.94 - (x - q.x) ** 2 - (y - q.y) ** 2
                if dd > 0: z = max(z, q.z + math.sqrt(dd))
            k = z + 0.16 * d
            if best is None or k < best[0]: best = (k, V((x, y, z)))
        pts.append(best[1])
    FX["berries"] = []
    for p in pts:
        b_ = berry.copy(); b_.hide_render = False; cl.objects.link(b_); b_.location = p; b_.rotation_euler = (g.uniform(-0.8, 0.8), g.uniform(-0.8, 0.8), g.uniform(0, 6.3)); b_.scale = (g.uniform(0.92, 1.05),) * 3; FX["berries"].append(b_)
    FX["berry_p"] = pts
    # the ones she eats: the three highest, nearest her
    o_ = sorted(range(len(pts)), key=lambda i: -(pts[i].z - 0.12 * abs(pts[i].x - c.x + 0.02) - 0.25 * max(0, pts[i].y - c.y))); FX["eat"] = o_[:3]
    FX["tberry"] = []
    for i in range(16): b_ = berry.copy(); coll("bird").objects.link(b_); b_.hide_render = True; FX["tberry"].append(b_)
    sun = bpy.data.objects.new("yard_sun", bpy.data.lights.new("yard_sun", "SUN")); cl.objects.link(sun); sun.data.energy = 4.6; sun.data.angle = math.radians(1.2); sun.data.color = (1.0, 0.95, 0.86); sun.rotation_euler = Euler((math.radians(44), 0, math.radians(-38))); FX["yard_sun"] = sun

def build_keeper():
    """The keeper (Rocketbox man, MIT) repainted in khaki, pith helmet and bucket (CC BY); his bowl of egg-sized Tsar Bombas."""
    from PIL import Image
    cl = coll("keeper"); import glob as _g; nm = "Male_Adult_08"; col = _g.glob(A("rb", nm, "*_body_color.jpg")); prefix = os.path.basename(col[0]).split("_body")[0]
    im = np.asarray(Image.open(col[0]).convert("RGB")).astype(np.float32) / 255; mxv, mnv = im.max(2), im.min(2); sat = (mxv - mnv) / np.maximum(mxv, 1e-3); cool = im[..., 2] >= im[..., 0] - 0.02; lum = im @ np.array([0.3, 0.59, 0.11], np.float32)
    shirt = cool & (lum > 0.30); pants = cool & (lum <= 0.30); out = im.copy(); out[shirt] = np.clip(lum[shirt][:, None] / 0.62, 0, 1.25) * np.array([0.80, 0.62, 0.36]); out[pants] = np.clip(0.55 + lum[pants][:, None] * 1.6, 0, 1.2) * np.array([0.26, 0.31, 0.17])
    p_ = os.path.join(OUT, "keeper_body.png"); Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(p_)
    d = A("rb", nm); mats = {"body": M.tex_mat("keeper_body", p_, os.path.join(d, prefix + "_body_normal.jpg"), 0.75), "head": M.tex_mat("keeper_head", os.path.join(d, prefix + "_head_color.jpg"), os.path.join(d, prefix + "_head_normal.jpg"), 0.5, 0.08)}
    arm, body = M.avatar(nm, nm, prefix, "keeper", (-0.72, 0.95, 0.0), 22, mats=mats); M.move_to(arm, cl); M.move_to(body, cl); FX["keeper"] = arm; FX["keeper_m0"] = arm.matrix_world.copy()
    for nm_ in ("m_idle_breathe_01", "m_idle_look_around_01", "m_run_fast_01"): load_clip(nm_)
    eval_action(arm, "m_idle_breathe_01", 1); bpy.context.view_layer.update(); hp = arm.matrix_world @ arm.pose.bones["Bip01 Head"].head
    hm = glb_one(A("helmet.glb"), cl, "helmet_full", 1.0, "z"); mn, mx = bounds([hm]); cut = mn.z + 0.66 * (mx.z - mn.z); hat = part_copy(hm, lambda p: p.z > cut, "pith_helmet", cl); bpy.data.objects.remove(hm, do_unlink=True); pastel(hat, lambda n: (0.80, 0.68, 0.45), 0.5)
    mn, mx = bounds([hat]); s_ = 0.34 / max(mx.x - mn.x, mx.y - mn.y); hat.data.transform(Matrix.Scale(s_, 4) @ Matrix.Translation(-V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)))); FX["hat"] = hat; FX["hat_off"] = (arm.matrix_world @ arm.pose.bones["Bip01 Head"].matrix).inverted() @ Matrix.Translation(hp + V((0, 0, 0.075)))
    bu = glb_one(A("bucket.glb"), cl, "bucket", 0.28, "z"); hd = arm.matrix_world @ arm.pose.bones["Bip01 R Hand"].tail; FX["bucket"] = bu; FX["bucket_off"] = (arm.matrix_world @ arm.pose.bones["Bip01 R Hand"].matrix).inverted() @ Matrix.Translation(hd + V((0, 0, -0.31)))
    # the bowl
    bo, broot = imp(A("tsar.glb"), cl); FX["bomb_objs"] = bo
    for o in bo: o.hide_render = True
    bowl, br2 = imp(A("bowl.glb"), cl); bowl.sort(key=lambda o: -len(o.data.vertices)); mn, mx = bounds(bowl)
    for o in list(bowl):
        omn, omx = bounds([o])
        if (omx - omn).length < 0.8 * (mx - mn).length: bpy.data.objects.remove(o, do_unlink=True)
    bowl = list(br2.children); mn, mx = bounds(bowl); s_ = 0.40 / max(mx.x - mn.x, mx.y - mn.y); br2.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(bowl)
    C = FX["heap"]; br2.location = C - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z - 0.012)); bpy.context.view_layer.update(); mn, mx = bounds(bowl); top = mx.z; FX["bowl"] = br2; FX["minis"] = []; FX["bowl_top"] = top
    for k, (dx, dy, dz, e) in enumerate(((0.005, -0.03, 0.030, (0.10, 0.22, 0.25)), (-0.075, 0.03, -0.004, (0.0, 0.1, 1.2)), (0.07, 0.045, 0.0, (0.1, -0.1, -0.7)), (-0.02, 0.085, 0.004, (-0.1, 0.0, 0.1)), (0.045, -0.095, -0.004, (0.1, 0.05, 0.2)))):
        root = bpy.data.objects.new(f"mini{k}", None); cl.objects.link(root)
        for o in bo:
            c = o.copy(); c.data = o.data; cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy(); c.parent = root; c.matrix_parent_inverse = Matrix(); c.hide_render = False
        bpy.context.view_layer.update(); kids = list(root.children); bmn, bmx = bounds(kids); ext = bmx - bmn; L_ = max(ext); R0 = Matrix.Rotation(-math.pi / 2, 4, "Z") if ext.y >= ext.x else Matrix()   # long axis along x, nose +x
        for c in kids: c.matrix_world = R0 @ Matrix.Scale(0.165 / L_, 4) @ Matrix.Translation(-(bmn + bmx) / 2) @ c.matrix_world
        m0 = Matrix.Translation(C + V((dx, dy, top - 0.035 + dz))) @ Euler(e).to_matrix().to_4x4(); root.matrix_world = m0; FX["minis"].append((root, m0))

def build_hero():
    """TSAR FLAMBOMBA: the real Tsar Bomba (CC BY) grown round her body: her live neck, head and legs stay hers."""
    cl = coll("hero"); hroot = bpy.data.objects.new("hull", None); cl.objects.link(hroot); bo = FX["bomb_objs"]
    for o in bo:
        c = o.copy(); c.data = o.data.copy(); cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy(); c.parent = hroot; c.matrix_parent_inverse = Matrix(); c.hide_render = False
        for i, m_ in enumerate(c.data.materials):
            mm = m_.copy(); tint_mul(mm, (1.6, 0.30, 0.55), by_lum=False); b = next((n for n in mm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None); c.data.materials[i] = mm
            if b: b.inputs["Coat Weight"].default_value = 0.7; b.inputs["Coat Roughness"].default_value = 0.12
    bpy.context.view_layer.update(); kids = list(hroot.children); mn, mx = bounds(kids); L_ = max(mx - mn); R_ = Matrix.Identity(4) if (mx.y - mn.y) >= (mx.x - mn.x) else Matrix.Rotation(math.pi / 2, 4, "Z")
    for c in kids: c.matrix_world = R_ @ Matrix.Scale(1.9 / L_, 4) @ Matrix.Translation(-(mn + mx) / 2) @ c.matrix_world
    FX["hull"] = hroot; bpy.context.view_layer.update(); mn, mx = bounds(kids); print("hull", mn, mx)
    pk = smoke_mat("puff_pink", (0.98, 0.52, 0.66), emit=0.10); wh = smoke_mat("puff_white", (0.90, 0.88, 0.87), emit=0.10)
    FX["pinkp"] = Puffs("pinkp", pk, cl, 110, sub=5); FX["whitep"] = Puffs("whitep", wh, cl, 270, sub=5)
    # feathers that fly off
    vs, fs = [], []
    for j in range(9):
        u = j / 8; w = 0.012 * math.sin(math.pi * min(1, u * 1.15)) + 0.001; y = 0.07 * u; z = 0.010 * math.sin(math.pi * u); vs += [V((-w, y, z)), V((0, y, z + 0.0015)), V((w, y, z))]
    for j in range(8): fs += [(3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4)]
    g = random.Random(12); FX["feathers"] = {}
    for nm, rgb in (("pink", (0.95, 0.26, 0.42)), ("blue", (0.05, 0.14, 0.95))):
        fe = M.mesh_obj("feather_" + nm, vs, fs, M.flat("feather_" + nm, rgb, rough=0.6), smooth=True, coll=cl); FX["feathers"][nm] = M.Inst("feathers_" + nm, fe, 140, cl)
    FX["feather_v"] = [(V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0.3, 0.8))).normalized() * g.uniform(0.8, 2.6), V((g.uniform(0, 6), g.uniform(0, 6), g.uniform(0, 6))), g.uniform(-7, 7), g.uniform(0, 6.3)) for _ in range(140)]
    # the rocket flame: nested cones, white-hot inside, orange, then clear
    fm = bpy.data.materials.new("flame"); fm.use_nodes = True; N, L = fm.node_tree.nodes, fm.node_tree.links; N.remove(N["Principled BSDF"]); tc = N.new("ShaderNodeTexCoord"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx.inputs[0]); lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.35
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3.0; vn = N.new("ShaderNodeMapping"); L.new(tc.outputs["Object"], vn.inputs["Vector"]); vn.inputs["Scale"].default_value = (2.5, 0.7, 2.5); L.new(vn.outputs[0], nz.inputs["Vector"]); FX["flame_map"] = vn
    u = N.new("ShaderNodeMath"); u.operation = "MULTIPLY_ADD"; L.new(nz.outputs["Fac"], u.inputs[0]); u.inputs[1].default_value = 0.55; L.new(sx.outputs[1], u.inputs[2]); cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements; E[0].position = 0.18; E[0].color = (1.0, 0.95, 0.75, 1); E[1].position = 1.0; E[1].color = (0.9, 0.05, 0.01, 1); e = E.new(0.55); e.color = (1.0, 0.40, 0.03, 1); L.new(u.outputs[0], cr.inputs["Fac"])
    em = N.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = 7.0; L.new(cr.outputs["Color"], em.inputs["Color"]); tr = N.new("ShaderNodeBsdfTransparent"); ms = N.new("ShaderNodeMixShader"); al = N.new("ShaderNodeMath"); al.operation = "MULTIPLY_ADD"; L.new(u.outputs[0], al.inputs[0]); al.inputs[1].default_value = 1.1; al.inputs[2].default_value = -0.25; mxx = N.new("ShaderNodeMath"); mxx.operation = "MAXIMUM"; L.new(al.outputs[0], mxx.inputs[0]); L.new(lw.outputs["Facing"], mxx.inputs[1]); L.new(mxx.outputs[0], ms.inputs[0]); L.new(em.outputs[0], ms.inputs[1]); L.new(tr.outputs[0], ms.inputs[2]); L.new(ms.outputs[0], N["Material Output"].inputs["Surface"])
    vs, fs = [], []; nr, ns = 14, 24
    for i in range(nr + 1):
        q = i / nr; r = 0.17 * (0.75 + 0.55 * math.sin(math.pi * min(1, q * 1.3)) ) * (1 - q) ** 0.6 + 0.002
        for k in range(ns): vs.append(V((r * math.cos(2 * math.pi * k / ns), q, r * math.sin(2 * math.pi * k / ns))))
    for i in range(nr):
        for k in range(ns): fs.append((i * ns + k, i * ns + (k + 1) % ns, (i + 1) * ns + (k + 1) % ns, (i + 1) * ns + k))
    fo = M.mesh_obj("flame", vs, fs, fm, smooth=True, coll=cl); fo.parent = hroot; fo.matrix_parent_inverse = Matrix(); fo.location = (0, 0.93, 0); FX["flame"] = fo; fo.visible_shadow = False
    fl_ = bpy.data.lights.new("hero_light", "POINT"); fl_.shadow_soft_size = 0.4; flo = bpy.data.objects.new("hero_light", fl_); cl.objects.link(flo); FX["hero_light"] = flo

def fire_mat():
    """The mushroom cloud's smoke: warm ash lit by the sun, fire glowing out of its folds where the heat still is."""
    m = bpy.data.materials.new("cloud"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = 1.0; b.inputs["Specular IOR Level"].default_value = 0.0
    heat = vnode(m, "heat", 1.0); z0 = vnode(m, "z0", 0.0); z1 = vnode(m, "z1", 1000.0); gp = N.new("ShaderNodeNewGeometry"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(gp.outputs["Position"], sp.inputs[0]); sn = N.new("ShaderNodeSeparateXYZ"); L.new(gp.outputs["Normal"], sn.inputs[0])
    def mt(op, a, b_=None, c=None, cl_=False):
        n = N.new("ShaderNodeMath"); n.operation = op; n.use_clamp = cl_
        for i, x in enumerate((a, b_, c)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.0035; nz.inputs["Detail"].default_value = 6; L.new(gp.outputs["Position"], nz.inputs["Vector"]); n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 0.014; n2.inputs["Detail"].default_value = 5; L.new(gp.outputs["Position"], n2.inputs["Vector"])
    ao = N.new("ShaderNodeObjectInfo"); tc = N.new("ShaderNodeTexCoord"); ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc.outputs["Object"], ln.inputs[0]); fold = mt("SUBTRACT", 1.0, mt("DIVIDE", mt("SUBTRACT", ln.outputs["Value"], 0.86), 0.22, cl_=True), cl_=True)   # 1 in the creases between the billows
    under = mt("MULTIPLY_ADD", sn.outputs[2], -0.5, 0.5); h = mt("DIVIDE", mt("SUBTRACT", sp.outputs[2], z0.outputs[0]), mt("SUBTRACT", z1.outputs[0], z0.outputs[0]), cl_=True); low = mt("SUBTRACT", 1.15, mt("MULTIPLY", h, 0.6))
    k = mt("MULTIPLY", mt("MULTIPLY", mt("ADD", mt("MULTIPLY", fold, 0.8), mt("MULTIPLY", under, 0.55)), low), mt("MULTIPLY_ADD", nz.outputs["Fac"], 1.6, -0.2)); T = mt("MULTIPLY", k, heat.outputs[0])
    cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements; E[0].position = 0.20; E[0].color = (0, 0, 0, 1); E[1].position = 1.0; E[1].color = (1.0, 0.80, 0.42, 1); e = E.new(0.35); e.color = (0.42, 0.035, 0.003, 1); e = E.new(0.62); e.color = (1.0, 0.25, 0.012, 1); L.new(T, cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 2.2
    c2 = N.new("ShaderNodeValToRGB"); c2.color_ramp.elements[0].position = 0.3; c2.color_ramp.elements[0].color = (0.20, 0.13, 0.10, 1); c2.color_ramp.elements[1].position = 0.7; c2.color_ramp.elements[1].color = (0.74, 0.62, 0.53, 1); L.new(mt("SUBTRACT", n2.outputs["Fac"], mt("MULTIPLY", fold, 0.12)), c2.inputs["Fac"]); L.new(c2.outputs["Color"], b.inputs["Base Color"]); return m
def build_boom():
    cl = coll("boom"); FX["gz0"] = M.GZ(0, 0); m = fire_mat(); FX["cloud_m"] = m; FX["cloud"] = Puffs("cloud", m, cl, 660, sub=5)
    g = random.Random(8); FX["cloud_p"] = dict(cap=[(g.uniform(0, 6.283), g.uniform(0, 6.283), g.uniform(0.75, 1.25), g.random(), tuple(g.uniform(0, 6) for _ in range(3))) for _ in range(330)], dome=[(g.uniform(0, 6.283), math.sqrt(g.random()), g.uniform(0.7, 1.2), tuple(g.uniform(0, 6) for _ in range(3))) for _ in range(90)], stem=[(g.uniform(0, 6.283), g.random(), g.uniform(0.75, 1.25), tuple(g.uniform(0, 6) for _ in range(3))) for _ in range(140)], skirt=[(g.uniform(0, 6.283), g.uniform(0.5, 1), g.uniform(0.7, 1.3), tuple(g.uniform(0, 6) for _ in range(3))) for _ in range(100)])
    fl_ = bpy.data.objects.new("flashlight", bpy.data.lights.new("flashlight", "POINT")); cl.objects.link(fl_); fl_.data.shadow_soft_size = 300; fl_.data.color = (1.0, 0.55, 0.25); FX["flash"] = fl_
    # shock ring: a thin white condensation dome edge racing outwards
    sm2 = smoke_mat("shock", (0.36, 0.28, 0.22), emit=0.0); FX["shock"] = Puffs("shock", sm2, cl, 1100, sub=5)
def boom_state(u, front=None, tall=1.0):
    """u s after the flash (time compressed): fireball -> rolling cap on a rising stem, a dust skirt racing out."""
    z0 = FX["gz0"]; P = FX["cloud_p"]; it = []; k = 1 - math.exp(-u / 1.6); h = 260 + 1500 * k; Rm = 190 + 520 * k; rt = 210 + 250 * k; roll = 2.2 * (1 - math.exp(-u / 2.2)) + 0.10 * u; grow = sm(clamp(u / 0.25))
    for (a, b_, s, r1, e) in P["cap"]:
        q = b_ - roll * 1.6; rad = Rm + rt * math.cos(q); z = h + 0.78 * rt * math.sin(q); size = rt * (0.34 + 0.20 * r1) * s; it.append((V((rad * math.cos(a), rad * math.sin(a), z0 + z)), size * grow, (e[0] + 0.3 * u, e[1], e[2])))
    for (a, q, s, e) in P["dome"]: rad = (Rm + 0.1 * rt) * q; it.append((V((rad * math.cos(a), rad * math.sin(a), z0 + h + rt * 0.75 * math.sqrt(max(0, 1 - (0.75 * q) ** 2)))), rt * 0.42 * s * grow, e))
    for (a, q, s, e) in P["stem"]:
        zz = (q + 0.10 * u) % 1.0; w = 95 + 110 * k; rad = w * (0.75 + 1.5 * (1 - zz) ** 5 + 0.7 * zz ** 6); it.append((V((rad * math.cos(a + 0.35 * u), rad * math.sin(a + 0.35 * u), z0 + zz * (h - 0.2 * rt))), rad * 0.62 * s * grow, (e[0], e[1] + 0.4 * u, e[2])))
    sr = 250 + 1300 * (1 - math.exp(-u / 1.8))
    for (a, q, s, e) in P["skirt"]: it.append((V((sr * q * math.cos(a), sr * q * math.sin(a), z0 + 20 + 40 * q)), (90 + 70 * k) * s * grow, e))
    random.Random(3).shuffle(it); FX["cloud"].set(it); m = FX["cloud_m"]; setv(m, "heat", 0.80 * math.exp(-u * 0.55) + 0.50); setv(m, "z0", z0); setv(m, "z1", z0 + h + rt)
    FX["flash"].location = (0, 0, z0 + h * 0.55); FX["flash"].data.energy = 1.6e9 * math.exp(-u * 1.1) + 6e7
    # the dust wall racing out: 460 overlapping billows of uneven size, front and trailing rows, that settle flat (never a string of balls)
    v = 420 + 1450 * u - 130 * u * u; ss = sm(clamp((3.0 - u) / 2.2)) * sm(clamp(u / 0.25)); (v, ss) = (front, tall) if front is not None else (v, ss); g_ = random.Random(11); L_ = []
    if ss > 0.01:
        sp = max(9.0, 2 * math.pi * v / 300)
        for i_ in range(460 if front is None else 1100):
            a_ = g_.uniform(0, 2 * math.pi); row = g_.random() ** 1.6; j_ = 1 + 0.05 * math.sin(5 * a_ + 1) + 0.035 * math.sin(11 * a_); r_ = v * j_ * (1 - 0.17 * row); w_ = sp * g_.uniform(0.9, 2.1) * (1 - 0.3 * row) + 22
            if front is None: L_.append((V((r_ * math.cos(a_), r_ * math.sin(a_), z0 + 8)), (w_, w_, w_ * (1.05 - 0.45 * row) * ss), (0.0, 0.0, g_.uniform(0, 6.28) + 0.4 * u)))
            else:   # seen close: billows piled on billows, tumbling forward
                hi_ = g_.random() ** 1.5; q_ = w_ * (1.25 - 0.55 * hi_); L_.append((V(((r_ - 45 * hi_) * math.cos(a_), (r_ - 45 * hi_) * math.sin(a_), z0 + 0.25 * q_ + 1.5 * sp * ss * hi_)), q_, (g_.uniform(0, 6.28) + 2.2 * u, g_.uniform(0, 6.28) + 1.5 * u, g_.uniform(0, 6.28))))
    FX["shock"].set(L_)

def fluff(ob, cl, n, L, W, rgb, seed=2, rows=3, skip=()):
    """Real fluff on a still object: n thin curved strands along its normals."""
    g = random.Random(seed); me = ob.data; me.calc_loop_triangles(); T = [(t.area, tuple(t.vertices)) for t in me.loop_triangles]; cum = np.cumsum([a for a, _ in T]); vs, fs = [], []
    for _ in range(n):
        a, (i, j, k) = T[int(np.searchsorted(cum, g.random() * cum[-1]))]; r1, r2 = math.sqrt(g.random()), g.random(); p = me.vertices[i].co * (1 - r1) + me.vertices[j].co * (r1 * (1 - r2)) + me.vertices[k].co * (r1 * r2)
        if any((p - q_).length < r_ for q_, r_ in skip): continue
        nn = (me.vertices[i].normal + me.vertices[j].normal + me.vertices[k].normal).normalized(); d = (nn + V((g.gauss(0, 0.45), g.gauss(0, 0.45), g.gauss(-0.15, 0.4)))).normalized(); s = d.orthogonal().normalized(); b_ = V((g.gauss(0, 1), g.gauss(0, 1), -0.8)).normalized(); L_ = L * g.uniform(0.6, 1.3); k0 = len(vs)
        for q in range(rows + 1): u = q / rows; c = p + d * (L_ * u) + b_ * (L_ * 0.35 * u * u); w = W * (1 - 0.85 * u); vs += [c - s * w, c + s * w]
        for q in range(rows): fs.append((k0 + 2 * q, k0 + 2 * q + 1, k0 + 2 * q + 3, k0 + 2 * q + 2))
    o = M.mesh_obj(ob.name + "_down", vs, fs, M.flat("down_m", rgb, rough=0.9), smooth=True, coll=cl); return o

# ================================================================ animation helpers
def KEYS(t, ks):
    """Pose channels from keys [(t, {channel: value})]: every channel its own smooth curve; a channel missing in a key is not keyed there."""
    out = {}
    for c in {c for _, d in ks for c in d}:
        T = [a for a, d in ks if c in d]; Y = [d[c] for _, d in ks if c in d]; bad = [(x, y) for x, y in zip(T, T[1:]) if y <= x]
        if bad: raise ValueError(f"keys of '{c}' out of order at {bad}: a shot was re-timed over them")
        out[c] = M.mono(T, Y, t) if len(T) > 1 else Y[0]
    return out
def tip2skull(p):
    """Keys are written for the beak TIP (tf forward, tz height); the rig wants the skull base."""
    if "tf" in p:
        c, s = math.cos(p.get("pitch", 0.0)), math.sin(p.get("pitch", 0.0)); p["f"] = p.pop("tf") - (0.148 * c + 0.186 * s); p["z"] = p.pop("tz") - (0.148 * s - 0.186 * c)
    return p
def alive(t, p, k=1.0):
    """Breathing, balance and small head drift on top of the acting."""
    p["bz"] = p.get("bz", 0) + 0.004 * k * math.sin(2 * math.pi * 0.45 * t); p["z"] = p.get("z", 1.222) + 0.005 * k * math.sin(2 * math.pi * 0.45 * t - 0.6); p["roll"] = p.get("roll", 0) + 0.02 * k * math.sin(1.7 * t); p["f"] = p.get("f", 0.185) + 0.004 * k * math.sin(1.1 * t + 1); return p
def blink(t, *ts): return max([0.0] + [math.exp(-((t - a) / 0.045) ** 2) for a in ts])
def spring(u, f=3.2, d=5.0): return 1 - math.exp(-d * u) * math.cos(2 * math.pi * f * u) if u > 0 else 0.0
def local(p): q = FX["B"].root.inverted() @ V(p); return -q.y, q.z, q.x - 0.027   # forward, up, side
def jawpoint(q=0.012):
    """Between the two beak tips, a little inside: where she holds a thing."""
    B = FX["B"]; lo = V((0.027, -0.322, 1.040)); a, b = B.w(B.Mh, BD.TIP + V((0, 0.0, 0.010))), B.w(B.Mj, lo + V((0, 0, 0.010))); m = (a + b) / 2; return m + (B.mouth() - m).normalized() * q
STN = ["sf", "yard", "bird", "keeper", "studio", "hero", "flight", "park", "boom"]
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names
def cam(t, keys, sh=None):
    p, g, fv = M.path(t, keys)
    if sh is not None: p = p + sh; g = g + sh * 0.6
    M.look(p, g, fv)
def TITLE(t, text, t0, t1, y, px, grad=("#ffe14d", "#ff2f7d"), tilt=0.0, shake_=0.0, pop=True): M.ov("title", text=text, t0=t0, t1=t1, y=y, px=px, grad=list(grad), tilt=tilt, shake=shake_, pop=pop) if t0 <= t < t1 else None
VIEW = dict(yard=("Khronos PBR Neutral", 0.12, "None"), studio=("Khronos PBR Neutral", -0.22, "None"), city=("Khronos PBR Neutral", 0.0, "None"), boom=("Khronos PBR Neutral", -0.25, "None"))
def sky_(**k):
    """M.sky, but only when something changes (a touched material is re-sent to the renderer every frame)."""
    if FX.get("sky_k") != k: M.sky(**k); FX["sky_k"] = dict(k)
def world_mode(mode):
    if FX.get("world_k") == mode: return
    FX["world_k"] = mode
    m1, m2 = FX["wmix"]; m1.inputs[0].default_value = 0.0 if mode == "studio" else 1.0; m2.inputs[0].default_value = 1.0 if mode == "studio" else 0.0
    vs = bpy.context.scene.view_settings; v, e, lk = VIEW[mode]; vs.view_transform = v; vs.look = lk; vs.exposure = e
def quiet():
    """Everything that is only sometimes on: off."""
    for k in ("pinkp", "whitep"): FX[k].set([])
    ruin(0.0)
    for k in FX["feathers"]: FX["feathers"][k].set([])
    for b in FX["tberry"]: b.hide_render = True
    for s in FX["shrimp"]: s.hide_render = True
    FX["hero_light"].data.energy = 0; show_hull(False)
def show_hull(on):
    for c in FX["hull"].children_recursive: c.hide_render = not on
    if not on: FX["flame"].hide_render = True
def hull(kl=1.0, kr=1.0, flame=0.0, t=0.0):
    B = FX["B"]; show_hull(kr > 0.02); A_ = B.Mb.copy(); FX["hull"].matrix_world = B.root @ A_ @ Matrix.Translation(V((0.022, 0.13, 0.735))) @ Matrix.Diagonal((max(kr, 1e-3), max(kl, 1e-3), max(kr, 1e-3), 1))
    f = FX["flame"]; f.hide_render = flame < 0.03; f.scale = (0.55 + 0.45 * flame, max(0.01, flame) * (1.15 + 0.12 * math.sin(t * 61)), 0.55 + 0.45 * flame); FX["flame_map"].inputs["Location"].default_value = (0, -3.5 * t, t); L_ = FX["hero_light"]; L_.location = FX["hull"].matrix_world @ V((0, 1.5, 0)); L_.data.energy = 120 * flame; L_.data.color = (1, 0.45, 0.12)
def feathers(kind, u, c, n=90, sc=2.2, sp=1.0):
    if not 0 <= u < 2.2: FX["feathers"][kind].set([]); return
    P_, R_, S_ = [], [], []
    for (v, r0, spin, ph) in FX["feather_v"][:n]:   # burst, then air stops them and they rock down
        d = v * sp * (1 - math.exp(-4.5 * u)) / 4.5 * 2.0; p = c + d + V((0.05 * math.sin(4 * u + ph), 0.05 * math.cos(3.3 * u + ph), -0.42 * max(0, u - 0.12) ** 1.35)); P_.append(tuple(p)); R_.append(tuple(r0 + V((spin * 0.5 * u, spin * 0.3 * u, 0)))); s_ = sc * min(1, u / 0.06) * (1 - sm(clamp((u - 1.6) / 0.6))); S_.append((s_,) * 3)
    FX["feathers"][kind].set(P_, R_, S_)
def burst(P, u, c, n, r0, r1, size, life, seed=1, up=0.25):
    """A pop of puffs: they jump out, slow in the air, swell and shrink away."""
    if not 0 <= u < life: return []
    g = random.Random(seed); it = []
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n; a = i * 2.39996; q = math.sqrt(1 - z * z); d = V((q * math.cos(a), q * math.sin(a), 0.75 * z)); k = 1 - math.exp(-7 * u); l_ = life * g.uniform(0.65, 1.0); s = size * g.uniform(0.7, 1.3) * min(1, u / 0.05) * max(0.0, 1 - (u / l_) ** 2.5)
        if s > 0.001: it.append((c + d * lerp(r0, r1 * g.uniform(0.8, 1.15), k) + V((0, 0, up * u)), s, (g.uniform(0, 6), g.uniform(0, 6) + u, g.uniform(0, 6))))
    return it
def yard(minis=0, berries=True, keeper=False):
    world_mode("yard"); sky_(k=0.0, sun=0.0, night=0.0, fog=1e9); quiet(); FX["B"].root = Matrix.Rotation(FL_RZ, 4, "Z")
    for i, b in enumerate(FX["berries"]): b.hide_render = not berries; b.location = FX["berry_p"][i]
    for k, (r, m0) in enumerate(FX["minis"]):
        r.matrix_world = m0
        for c in r.children: c.hide_render = k >= minis
    for c in FX["bowl"].children: c.hide_render = not keeper
def keeper_anim(t, clip="m_idle_breathe_01", ph=0.0, m=None, hat=True, lean=0.0):
    L0, L1 = CLIPS[clip + "_len"]; a = FX["keeper"]; a.matrix_world = FX["keeper_m0"] if m is None else m @ FX["keeper_m0"]; eval_action(a, clip, L0 + ((t + ph) * 30) % (L1 - L0)); bpy.context.view_layer.update()
    if hat: FX["hat"].matrix_world = a.matrix_world @ a.pose.bones["Bip01 Head"].matrix @ FX["hat_off"]
    FX["bucket"].matrix_world = a.matrix_world @ a.pose.bones["Bip01 R Hand"].matrix @ FX["bucket_off"]
def studio(scale):
    world_mode("studio"); sky_(k=0.0, sun=0.0, night=0.0, fog=1e9); quiet(); FX["ped"].scale = (scale,) * 3; return STUDIO + V((0, 0, 0.7 * scale))
RD = "#ff4a3a"; PK = "#ff6fa8"; BL = "#6f9bff"

# ================================================================ eating, the way a bird does it
def eat_keys(t0, d, fwd, z, side, r, nxt):
    """One berry: beak opens on the way down, closes on it, lifts, head flicks back, beak opens, it rolls in, swallow."""
    g = 0.72 * 2 * r / (0.62 * 0.145)              # gape that just holds it
    k = lambda u, **q: (t0 + u * d, q)
    return [k(0.00, tf=fwd - 0.030, tz=z + 0.115, pitch=-0.42, gape=0.0, bp=0.44, x=side * 0.6, lid=0.10),
            k(0.13, tf=fwd - 0.012, tz=z + 0.072, pitch=-0.46, gape=g * 2.3, bp=0.46, x=side),
            k(0.25, tf=fwd, tz=z + 0.004, pitch=-0.48, gape=g * 1.9, bp=0.48, x=side, lid=0.25),
            k(0.34, tf=fwd, tz=z + 0.001, pitch=-0.46, gape=g, bp=0.48, x=side),
            k(0.52, tf=fwd - 0.020, tz=z + 0.170, pitch=-0.10, gape=g, bp=0.42, x=0.0, lid=0.05),
            k(0.61, tf=fwd - 0.015, tz=z + 0.225, pitch=0.42, gape=g * 2.8, bp=0.40),
            k(0.69, tf=fwd - 0.020, tz=z + 0.235, pitch=0.55, gape=g * 2.6, bp=0.40),
            k(0.75, tf=fwd - 0.020, tz=z + 0.225, pitch=0.48, gape=0.0, bp=0.40, lid=0.45),
            k(0.86, tf=fwd - 0.030, tz=z + 0.170, pitch=0.05, gape=0.0, bp=0.42, lid=0.10)] + ([] if nxt else [k(1.0, tf=fwd - 0.04, tz=z + 0.20, pitch=0.0, gape=0.0, bp=0.40)])
T_EAT = [(1.15, 1.08), (2.23, 1.02), (3.25, 1.00)]
def s_hook(t, s0, s1):
    """Ref 0-3.4 s: wide, she looks at the pile and bends; close-up, three berries one by one; x-ray, they drop into her
    stomach and it fills blue; she turns blue and stares at us."""
    show_only("yard", "bird", "hero"); yard(); B = FX["B"]; r = FX["berry_r"]; EP = [FX["berry_p"][i] for i in FX["eat"]]; L_ = [local(p) for p in EP]
    REST = dict(tf=0.333, tz=1.036, pitch=0.0, gape=0.0, bp=0.0, x=0.0, lid=0.10, yaw=0.0)
    ks = [(0.0, REST), (0.18, dict(tf=0.33, tz=1.03, pitch=-0.12, bp=0.0)), (0.42, dict(tf=0.25, tz=1.09, pitch=-0.05, bp=-0.04, lid=0.0)), (0.74, dict(tf=0.62, tz=0.66, pitch=-0.32, bp=0.26)), (0.95, dict(tf=0.64, tz=0.42, pitch=-0.40, bp=0.38))]
    for i, (a, d) in enumerate(T_EAT): ks += eat_keys(a, d, L_[i][0], L_[i][1] + r * 0.5, L_[i][2], r, i < 2)
    TX = 4.25; TB = 5.86; TP = 6.18
    ks += [(TX + 0.28, dict(tf=0.36, tz=0.98, pitch=0.10, bp=0.05, gape=0.0, lid=0.10)), (TX + 0.48, dict(tf=0.32, tz=1.06, pitch=0.03, bp=-0.02)), (TX + 0.70, dict(REST)), (TB, dict(REST, lid=0.05)), (TB + 0.22, dict(tf=0.30, tz=1.10, pitch=0.12, bp=-0.05, lid=0.0, gape=0.0, yaw=0.0)),
           (TP + 0.05, dict(tf=0.32, tz=1.05, pitch=0.0, yaw=-0.35, gape=0.35)), (TP + 0.34, dict(tf=0.30, tz=1.045, pitch=0.02, yaw=-1.28, bp=0.0, gape=0.30, lid=0.0)), (s1, dict(tf=0.30, tz=1.05, pitch=0.04, yaw=-1.25, gape=0.12, lid=0.0))]
    p = tip2skull(KEYS(t, ks)); p["lid"] = max(p["lid"], blink(t, 0.30, TX + 0.62, TP + 0.55, TP + 0.70)); gu = []
    for i, (a, d) in enumerate(T_EAT):   # the swallow seen from outside
        u = (t - (a + 0.76 * d)) / 0.42
        if 0 <= u <= 1.25: gu.append((1 - 0.95 * u, 0.55 * math.sin(math.pi * clamp(0.12 + 0.88 * u / 1.25)), 0.055))
    p["pupil"] = lerp(0.42, 0.20, sm(clamp((t - TB) / 0.2)))
    xk = sm(clamp((t - TX) / 0.14)) * (1 - sm(clamp((t - TP) / 0.10))); lv = 0.0; BLU = (0.02, 0.07, 0.80)
    land = [TX + 0.95 + 0.055 * i for i in range(14)]; n_in = sum(1 for a in land if t > a); lv = 0.55 * n_in / 14 * 0.72; lv = lerp(lv, 1.06, sm(clamp((t - TB) / (TP - TB)))) if t > TB else lv
    B.look(blue=1.0 if t >= TP else 0.0, xray=xk, level=lv, rgb=BLU); B.pose(gulps=gu, **alive(t, p, 0.6))
    for i, ix in enumerate(FX["eat"]):   # each berry: on the pile -> held -> tossed into the throat -> gone
        b = FX["berries"][ix]; a, d = T_EAT[i]; u = (t - a) / d; b.hide_render = False
        if u < 0.31: b.location = EP[i]
        elif u < 0.60: b.location = FX["berry_p"][ix].lerp(jawpoint(), sm(clamp((u - 0.31) / 0.05)))
        elif u < 0.735:
            q = (u - 0.60) / 0.135; b.location = jawpoint().lerp(B.mouth().lerp(B.neck_at(1.0), 0.25), q) + V((0, 0, 0.035 * math.sin(math.pi * q)))
        else: b.hide_render = True
        # her beak nudges the neighbours
        if 0.2 < u < 0.7:
            for j, q in enumerate(FX["berry_p"]):
                dd = (q - EP[i]).length
                if j not in FX["eat"] and dd < 0.055: w = (1 - dd / 0.055) * math.exp(-((u - 0.36) / 0.10) ** 2); FX["berries"][j].location = q + (q - EP[i]).normalized() * 0.008 * w + V((0, 0, 0.007 * w))
    if t >= TX - 0.02:   # the berries inside her: in a line down the neck, then piling in the belly
        for i, b in enumerate(FX["tberry"][:14]):
            u = (t - (land[i] - 0.72)) / 0.72; b.scale = (1.35,) * 3
            if u <= 0 or xk < 0.05 or t > TB + 0.1: b.hide_render = True; continue
            b.hide_render = False
            if u < 1: b.location = B.neck_at(lerp(1.25, -0.35, u ** 1.25))
            else: g = random.Random(i); b.location = B.w(B.Mb, (0.02 + g.uniform(-0.05, 0.05), 0.07 + g.uniform(-0.09, 0.10), 0.625 + 0.005 * i))
    uf = t - TP
    if 0 <= uf < 1.4: feathers("blue", uf, B.w(B.Mb, (0.02, 0.05, 0.78)), 70, 0.62)
    hp = FX["heap"]
    if t < T_EAT[0][0] - 0.02: cam(t, [(0.0, (0.20, -3.05, 0.60), (0.17, 0, 0.70), 27), (0.5, (0.21, -2.95, 0.60), (0.19, 0, 0.68), 27), (1.15, (0.42, -1.95, 0.50), (0.36, 0, 0.42), 28)])
    elif t < TX - 0.04:
        ku = sm(clamp(((t - 1.13) % 1.05 - 0.42) / 0.24)) * (1 - sm(clamp(((t - 1.13) % 1.05 - 0.82) / 0.23))); zc = 0.215 + 0.05 * ku; pan = V((-0.075 * ku, 0, 0))   # follow her head up and back
        cam(t, [(1.13, hp + pan + V((0.10, -0.95, 0.30)), hp + pan + V((-0.03, 0, zc)), 27), (4.2, hp + pan + V((0.02, -0.80, 0.26)), hp + pan + V((-0.035, 0, zc)), 27)]); W_["dof"] = hp + V((-0.02, -0.03, 0.12)); W_["fstop"] = 4.5
    elif t < TP + 0.02: cam(t, [(TX - 0.05, (0.14, -2.75, 0.74), (0.10, 0, 0.72), 28), (TP, (0.13, -2.50, 0.76), (0.09, 0, 0.75), 28)]); W_["dof"] = (0.1, 0, 0.8); W_["fstop"] = 1.6
    else:
        hd = V((0.32, -0.02, 1.16)); cam(t, [(TP + 0.02, (0.13, -2.50, 0.76), (0.09, 0, 0.75), 28), (TP + 0.42, (0.50, -1.30, 1.02), (0.24, 0, 1.00), 31), (s1, (0.52, -1.18, 1.04), (0.25, 0, 1.03), 31)])
    W_["mb"] = 3 if t < 1.15 or TX - 0.05 < t < TX + 0.5 or TP < t < TP + 0.5 else 2 if t < TX else 1

def s_grey(t, s0, s1):
    """Ref 3.4-6.5 s: a speckled egg drops on the pedestal, a zig-zag crack runs round it, the cap flies, a grey fluffy chick."""
    show_only("studio", "hero"); top = studio(0.24); eg = FX["egg"]; tl = s0 + 0.22; tpop = WW("grey", "hatch", 0, 0.6) - 0.02; tc0 = s0 + 0.55; u0 = t - s0
    z = 0.5 * 9.0 * max(0.0, tl - t) ** 2 * 1.0; sq = 1.0
    if t > tl: v = t - tl; sq = 1 - 0.13 * math.exp(-9 * v) * math.cos(2 * math.pi * 5 * v)
    eg.location = top + V((0, 0, z)); taps = [tc0 + 0.02, tc0 + 0.34, tc0 + 0.62, tpop - 0.16]; wob = sum(0.085 * math.exp(-9 * (t - a)) * math.sin(38 * (t - a)) for a in taps if t > a)
    eg.rotation_euler = (0.25 * wob, wob, 0); eg.scale = (1 / math.sqrt(sq), 1 / math.sqrt(sq), sq); prog = 0.0
    for a, q in zip(taps, (0.24, 0.52, 0.80, 1.0)): prog += (q - prog) * sm(clamp((t - a) / 0.09))
    setv(FX["crack_m"], "prog", prog); hi = FX["egg_hi"]; u = t - tpop
    if u < 0: hi.location = (0, 0, 0); hi.rotation_euler = (0, 0, 0)
    else: hi.location = (-0.42 * u, 0.12 * u, 1.55 * u - 2.6 * u * u); hi.rotation_euler = (0.6 * u, -5.2 * u, 0.5 * u)
    hi.hide_render = u > 0.62; ck = FX["chick"]; rise = clamp(u / 0.32); up = spring(u * 1.0, 2.3, 6.5) if u > 0 else 0.0
    s_ = 1 + 0.06 * math.exp(-5 * max(u, 0)) * math.sin(22 * max(u, 0)); ck.scale = (FX["chick_s"] / math.sqrt(s_),) * 2 + (FX["chick_s"] * s_,)
    for o in ck.children_recursive: o.hide_render = u < 0.0
    yaw = KEYS(t, [(tpop, dict(y=-0.45)), (tpop + 0.45, dict(y=-0.45)), (tpop + 0.62, dict(y=0.35)), (tpop + 1.0, dict(y=0.35)), (tpop + 1.15, dict(y=-0.15)), (s1, dict(y=-0.1))])["y"]; ck.rotation_euler = (0, 0.05 * math.sin(2.2 * t), yaw + FX["chick_rz"]); ck.location = top + Matrix.Rotation(yaw + FX["chick_rz"], 3, "Z") @ FX["chick_off"] + V((0, 0, -0.10 * (1 - up) + 0.045)); [setattr(o, "hide_render", False) for o in eg.children_recursive]
    sh = []; g = random.Random(5)   # shell chips
    if 0 <= u < 1.2:
        for i in range(34): a = g.uniform(0, 6.283); v = V((math.cos(a) * g.uniform(0.2, 0.8), math.sin(a) * g.uniform(0.2, 0.8), g.uniform(0.4, 1.5))); q = top + V((0.075 * math.cos(a), 0.075 * math.sin(a), 0.135)) + v * u + V((0, 0, -3.2 * u * u)); sh.append((q, g.uniform(0.5, 1.4), (g.uniform(0, 6) + 9 * u, g.uniform(0, 6) + 7 * u, 0)))
        sh = [a for a in sh if a[0].z > top.z - 0.02 or (a[0] - top).length > 0.25]
    FX["chips"].set([tuple(a[0]) for a in sh], [a[2] for a in sh], [(a[1],) * 3 for a in sh])
    cam(t, [(s0, top + V((0.0, -1.05, 0.22)), top + V((0, 0, 0.115)), 27), (tpop, top + V((0.02, -0.92, 0.20)), top + V((0, 0, 0.12)), 27), (s1, top + V((0.05, -0.72, 0.21)), top + V((0, 0, 0.125)), 27)], shake(t, tpop, tpop + 0.25, 0.012)); W_["dof"] = top + V((0, -0.06, 0.13)); W_["fstop"] = 5.6
    W_["mb"] = 3 if u0 < 0.3 or 0 <= u < 0.7 else 1

def s_food(t, s0, s1):
    """Ref 6.5-10.4 s: the grown grey bird catches shrimp out of the air; each one pushes pink down her neck; x-ray: they
    slide to the stomach; the pigment fills her from the belly up; pop, a pink flamingo in a burst of feathers."""
    show_only("studio", "bird", "hero"); top = studio(0.30); B = FX["B"]; B.root = Matrix.Translation(top) @ Matrix.Rotation(math.radians(74), 4, "Z"); FX["chips"].set([]); [setattr(o, "hide_render", True) for o in list(FX["egg"].children_recursive) + [FX["egg_hi"]] + list(FX["chick"].children_recursive)]
    TC = [s0 + 0.42, s0 + 0.86, s0 + 1.28, s0 + 1.68]; TX = 12.05; TF = WW("food", "called", 0, 0.7) - 0.05; TP = WW("food", "carot", 0, 0.8) + 0.62
    R0 = dict(tf=0.333, tz=1.036, pitch=0.0, gape=0.0, bp=0.0, yaw=0.0, lid=0.08); ks = [(s0 - 0.2, R0), (s0 + 0.12, dict(R0, pitch=0.05))]
    for i, a in enumerate(TC): ks += [(a - 0.20, dict(tf=0.335, tz=1.06, pitch=0.18, gape=0.10, bp=0.0)), (a - 0.05, dict(tf=0.37, tz=1.10, pitch=0.42, gape=0.95, bp=0.03)), (a + 0.03, dict(tf=0.36, tz=1.09, pitch=0.36, gape=0.0, bp=0.03)), (a + 0.13, dict(tf=0.325, tz=1.045, pitch=0.02, gape=0.0, bp=0.0))]
    ks += [(TX, dict(R0)), (TF, dict(R0)), (TP - 0.12, dict(tf=0.31, tz=1.075, pitch=0.06, bp=-0.03, gape=0.0)), (TP + 0.12, dict(tf=0.345, tz=1.075, pitch=0.25, bp=0.04, gape=0.55, lid=0.0)), (TP + 0.40, dict(tf=0.333, tz=1.045, pitch=0.05, bp=0.0, gape=0.15)), (s1, dict(R0, yaw=-0.25))]
    p = tip2skull(KEYS(t, ks)); p["lid"] = max(p.get("lid", 0.08), blink(t, s0 + 0.10, TX + 0.35, TP + 0.5)); front = 0.0; gu = []
    for i, a in enumerate(TC):
        u = (t - a - 0.04) / 0.55
        if u > 0: front = max(front, lerp(0.06 + 0.12 * i, 0.20 + 0.125 * i, sm(clamp(u))))
        if 0 < u < 1.1: gu.append((1 - 0.95 * u, 0.75 * math.sin(math.pi * clamp(0.1 + 0.82 * u)), 0.06))
    if t >= TP: front = 1.0
    xk = sm(clamp((t - TX) / 0.18)) * (1 - sm(clamp((t - TP) / 0.10))); lv = 1.06 * clamp((t - TF) / (TP - TF - 0.06)) ** 0.9 if t > TF else 0.0
    p["sq"] = 1 + 0.05 * math.exp(-6 * max(0, t - TP)) * math.sin(24 * max(0, t - TP)); B.look(pink=front, glow=0.9 if t < TX else 0.0, xray=xk, level=lv, rgb=(0.95, 0.07, 0.25)); B.pose(gulps=gu, **alive(t, p, 0.6))
    for i, sh in enumerate(FX["shrimp"]):
        sh.hide_render = True
        if i < 4:   # thrown in from the right, tumbling, into the open beak
            u = (t - (TC[i] - 0.50)) / 0.50
            if 0 <= u < 1.0: q0 = top + V((1.05, -0.35 + 0.1 * i, 0.95 + 0.1 * i)); m_ = B.mouth(); sh.location = q0.lerp(m_, u) + V((0, 0, 4 * 0.24 * u * (1 - u))); sh.rotation_euler = (1.2 + i, 9 * u + i, 3 * u); sh.scale = (3.6 * (1 - 0.45 * sm(clamp((u - 0.8) / 0.2))),) * 3; sh.hide_render = False
        elif xk > 0.05 and t < TF + 0.35:   # inside: one behind the other down the neck
            k = i - 4; u = (t - (TX - 0.35 + 0.17 * k)) / 1.15
            if 0 <= u <= 1: sh.location = B.neck_at(lerp(1.1, -0.35, u)); sh.rotation_euler = (1.2, 1.2 + k + 1.5 * u, 0.4); sh.scale = (2.6,) * 3; sh.hide_render = False
            elif u > 1: g = random.Random(k); sh.location = B.w(B.Mb, (0.02 + g.uniform(-0.03, 0.03), 0.06 + g.uniform(-0.07, 0.10), 0.65 + g.uniform(0, 0.03))); sh.scale = (2.6,) * 3; sh.rotation_euler = (1.2, k, 0.3); sh.hide_render = False
    if t >= TP: feathers("pink", t - TP, B.w(B.Mb, (0.02, 0.05, 0.78)), 130, 0.75)
    if TF + 0.12 < t < TP + 0.02: M.ov("fillpct", p=list(B.w(B.Mb, (-0.15, 0.10, 0.735))), text=f"{int(round(100 * clamp(lv / 1.0)))}%", sub="carotenoids", t0=0, t1=99)
    c = top + V((0.12, 0, 0.70)); cam(t, [(s0, c + V((0.12, -3.0, 0.10)), c, 26), (TX, c + V((0.12, -2.65, 0.10)), c + V((0, 0, 0.03)), 26), (TP, c + V((0.05, -2.30, 0.05)), c + V((-0.02, 0, 0.03)), 27), (s1, c + V((0.05, -2.45, 0.05)), c + V((0, 0, 0.03)), 27)], shake(t, TP, TP + 0.3, 0.02)); W_["mb"] = 2 if t < TX or t > TP else 1

TG, TT, TK = 17.05, 17.72, 18.36   # grabs the bomb, tosses it, catches it
def s_bomb(t, s0, s1):
    """The keeper's bowl of egg-sized hydrogen bombs. She sizes it up, opens wide, picks one, lifts it, flips it into the
    air, catches it, and it goes down her neck, all of it visible."""
    show_only("yard", "bird", "keeper", "hero"); yard(minis=5, berries=False, keeper=True); keeper_anim(t); B = FX["B"]; root, m0 = FX["minis"][0]; c0 = m0.translation; fw, up, sd = local(c0 + V((0, 0, 0.016)))
    R0 = dict(tf=0.333, tz=1.036, pitch=0.0, gape=0.0, bp=0.0, x=0.0, roll=0.0, lid=0.10, yaw=0.0); G = 0.52; TL = TK + 1.18
    ks = [(s0 - 0.3, R0), (s0 + 0.15, dict(R0)), (s0 + 0.50, dict(tf=0.44, tz=0.86, pitch=-0.30, bp=0.10, roll=0.0, lid=0.0)), (s0 + 0.80, dict(tf=0.45, tz=0.84, pitch=-0.30, bp=0.10, roll=0.38)), (s0 + 1.15, dict(tf=0.45, tz=0.84, pitch=-0.30, bp=0.10, roll=-0.30)), (s0 + 1.42, dict(tf=0.47, tz=0.74, pitch=-0.35, bp=0.18, roll=0.0, gape=0.0)),
          (TG - 0.42, dict(tf=fw - 0.03, tz=up + 0.16, pitch=-0.44, bp=0.42, gape=0.15, x=sd * 0.5)), (TG - 0.18, dict(tf=fw - 0.01, tz=up + 0.085, pitch=-0.48, bp=0.46, gape=0.95, x=sd, lid=0.0)), (TG - 0.03, dict(tf=fw, tz=up - 0.008, pitch=-0.48, bp=0.48, gape=0.85, x=sd, lid=0.3)), (TG + 0.06, dict(tf=fw, tz=up - 0.012, pitch=-0.46, bp=0.48, gape=G, x=sd)),
          (TG + 0.18, dict(tf=fw, tz=up + 0.02, pitch=-0.42, bp=0.47, gape=G, x=sd)), (TT - 0.20, dict(tf=0.46, tz=0.62, pitch=-0.12, bp=0.16, gape=G, x=0, lid=0.05)), (TT - 0.09, dict(tf=0.45, tz=0.60, pitch=-0.22, bp=0.18, gape=G)), (TT, dict(tf=0.42, tz=0.98, pitch=0.55, bp=0.0, gape=G * 1.2)), (TT + 0.10, dict(tf=0.34, tz=1.16, pitch=0.95, bp=-0.05, gape=1.0, lid=0.0)),
          (TK - 0.08, dict(tf=0.27, tz=1.41, pitch=1.32, bp=-0.06, gape=1.18, lid=0.0)), (TK + 0.10, dict(tf=0.27, tz=1.37, pitch=1.30, bp=-0.02, gape=1.12, lid=0.0)), (TK + 0.21, dict(tf=0.28, tz=1.36, pitch=1.20, bp=0.0, gape=0.0, lid=0.75)), (TK + 0.50, dict(tf=0.31, tz=1.31, pitch=0.75, bp=-0.02, gape=0.0, lid=0.55)), (TL - 0.1, dict(tf=0.33, tz=1.08, pitch=0.10, bp=0.0, lid=0.15)),
          (TL + 0.10, dict(tf=0.35, tz=0.97, pitch=-0.10, bp=0.05, lid=0.0, yaw=0.0)), (TL + 0.22, dict(R0, lid=0.0)), (TL + 0.38, dict(R0, yaw=-1.15, lid=0.0)), (s1, dict(R0, yaw=-1.15, lid=0.0))]
    p = tip2skull(KEYS(t, ks)); p["lid"] = max(clamp(p["lid"]), blink(t, s0 + 0.3, s0 + 1.0, TL + 0.60)); gu = []; u = (t - TK - 0.17) / (TL - TK - 0.17); p["pupil"] = lerp(0.42, 0.22, sm(clamp((t - TL) / 0.1)))
    if 0 <= u <= 1.0: q = u ** 0.85; gu.append((1.02 - 1.05 * q, 1.75 * math.sin(math.pi * clamp(0.18 + 0.72 * u)), 0.105))
    v = t - TL
    if v > 0: p["sq"] = 1 - 0.14 * math.exp(-5.5 * v) * math.cos(2 * math.pi * 3.2 * v); p["bz"] = -0.05 * math.exp(-6 * v) * math.cos(2 * math.pi * 3.0 * v)
    B.look(); B.pose(gulps=gu, **alive(t, p, 0.6)); root.rotation_mode = "QUATERNION"; q0 = m0.to_quaternion(); hr = (B.root @ B.Mh).to_quaternion()
    if t < TG + 0.05: pass
    else:
        FXq = FX.setdefault("grab_q", None)
        if FX["grab_q"] is None: FX["grab_q"] = True
        held = lambda: jawpoint(0.004)
        if t < TT: k = sm(clamp((t - TG - 0.05) / 0.10)); root.matrix_world = Matrix.Translation(c0.lerp(held(), k)) @ (Quaternion((0, 1, 0), -0.55 * k + 0.25 * math.sin(9 * (t - TG)) * math.exp(-3 * (t - TG))) @ q0).to_matrix().to_4x4()
        elif t < TK + 0.20:   # end over end through the air, then nose first straight down the open beak into her throat
            u = (t - TT) / (TK - TT); st = B.root @ V((0.027, -0.43, 0.98)); mo = B.mouth(); th = B.neck_at(1.0); ax = (mo - th).normalized(); en = mo + V((0, 0, 0.10)); dn = Quaternion((0, 1, 0), 1.5 * math.pi)
            if u < 1: pos = st.lerp(en, sm(u) * 0.5 + u * 0.5) + V((0, 0, 4 * 0.36 * u * (1 - u))); rot = Quaternion((0, 1, 0), lerp(-0.55, 1.5 * math.pi, u)); sc = 1.0
            else:
                w = clamp((t - TK) / 0.20); pin = mo.lerp(th, 0.45); pos = en.lerp(mo, min(1, w / 0.6)) if w < 0.6 else mo.lerp(pin, (w - 0.6) / 0.4)
                rot = V((0, 0, -1)).rotation_difference((-ax * w + V((0, 0, -1)) * (1 - w)).normalized()) @ dn; sc = lerp(0.95, 0.50, sm(clamp((w - 0.25) / 0.6)))
            root.matrix_world = Matrix.Translation(pos) @ rot.to_matrix().to_4x4() @ Matrix.Scale(sc, 4)
        else: [setattr(c, "hide_render", True) for c in root.children]
    H_ = FX["heap"]
    if t < TG - 0.62: cam(t, [(s0, (0.42, -2.70, 0.70), (0.12, 0.1, 0.80), 30), (TG - 0.6, (0.46, -2.35, 0.62), (0.18, 0.1, 0.72), 30)])
    elif t < TT - 0.30: cam(t, [(TG - 0.62, H_ + V((0.12, -1.05, 0.42)), H_ + V((-0.05, 0, 0.20)), 30), (TG + 0.1, H_ + V((0.08, -0.92, 0.36)), H_ + V((-0.04, 0, 0.17)), 30), (TT - 0.3, H_ + V((0.08, -0.95, 0.40)), H_ + V((-0.06, 0, 0.30)), 30)]); W_["dof"] = H_ + V((0, 0, 0.12)); W_["fstop"] = 4.5
    else: cam(t, [(TT - 0.30, (0.45, -2.55, 0.80), (0.20, 0, 0.92), 30), (TT + 0.25, (0.42, -2.60, 0.85), (0.18, 0, 1.08), 30), (TT + 0.42, (0.36, -1.75, 1.05), (0.17, 0, 1.22), 30), (TK + 0.12, (0.30, -1.22, 1.12), (0.17, 0, 1.13), 30), (TK + 0.55, (0.28, -1.15, 1.04), (0.15, 0, 1.04), 30), (TL - 0.12, (0.30, -1.35, 0.92), (0.12, 0, 0.90), 30), (TL + 0.35, (0.36, -1.95, 0.85), (0.12, 0, 0.88), 31), (s1, (0.36, -2.0, 0.85), (0.12, 0, 0.88), 31)], shake(t, TL, TL + 0.3, 0.02)); W_["dof"] = (0.17, -0.03, 1.0); W_["fstop"] = lerp(9.0, 4.0, sm(clamp((t - TT) / 0.4)) * (1 - sm(clamp((t - TL) / 0.4))))
    W_["mb"] = 3 if TT - 0.15 < t < TK + 0.25 else 2 if TG - 0.4 < t < TT else 1

def s_tsar(t, s0, s1):
    """She rumbles, swells, glows; POP on TSAR: the bomb's hull bursts out round her; on FLAMBOMBA nose and tail shoot out."""
    show_only("yard", "bird", "keeper", "hero"); yard(minis=5, berries=False, keeper=True); [setattr(c, "hide_render", True) for c in FX["minis"][0][0].children]; B = FX["B"]
    TR = WW("tsar", "tsar", 0, 0.4) - 0.03; TB = WW("tsar", "flamb", 0, 0.6); e = clamp((t - s0) / (TR - s0)); a, b = t - TR, t - TB; keeper_anim(t, "m_idle_look_around_01" if a < 0 else "m_idle_breathe_01", 2.0, m=Matrix.Translation(V((-0.16, 0.10, 0)) * sm(clamp(a / 0.25))))
    KQ = (s1 - TB) / 2.23
    R0 = dict(tf=0.333, tz=1.036, pitch=0.0, gape=0.0, bp=0.0, yaw=-1.1, lid=0.0, roll=0.0); ks = [(s0, R0), (s0 + 0.35, dict(R0, yaw=-0.2, pitch=-0.35, tz=0.93, tf=0.36)), (TR - 0.30, dict(R0, yaw=0.0, pitch=-0.2, tz=0.92, tf=0.30, bp=0.05)), (TR - 0.05, dict(R0, yaw=0.0, tz=0.90, tf=0.28, pitch=0.1, gape=0.2)), (TR + 0.10, dict(tf=0.34, tz=1.26, pitch=0.35, gape=0.9, yaw=0.0, bp=-0.10, lid=0.0)), (TR + 0.45, dict(tf=0.36, tz=1.12, pitch=0.02, gape=0.1, bp=-0.04, yaw=-0.3)),
          (TB + 0.12, dict(tf=0.36, tz=1.24, pitch=0.25, gape=0.7, bp=-0.09, yaw=-0.5)), (TB + 0.45 * KQ, dict(tf=0.38, tz=1.18, pitch=0.05, gape=0.0, bp=-0.06, yaw=-0.75, lid=0.42)), (TB + 0.88 * KQ, dict(tf=0.44, tz=1.15, pitch=-0.42, gape=0.0, bp=-0.02, yaw=0.15, lid=0.0)),   # she inspects her new nose...
          (TB + 1.16 * KQ, dict(tf=0.42, tz=1.13, pitch=-0.36, gape=0.30, bp=-0.02, yaw=0.30, lid=0.0)), (TB + 1.42 * KQ, dict(tf=0.36, tz=1.25, pitch=0.22, gape=0.55, bp=-0.09, yaw=-0.75, lid=0.0)), (TB + 1.62 * KQ, dict(tf=0.37, tz=1.19, pitch=0.04, gape=0.05, bp=-0.07, yaw=-0.8, lid=0.35)), (s1 - 0.12, dict(tf=0.38, tz=1.20, pitch=0.06, bp=-0.06, yaw=-0.78, lid=0.42)), (s1, dict(tf=0.38, tz=1.17, pitch=0.0, bp=-0.04, yaw=0.0, lid=0.30))]
    p = tip2skull(KEYS(t, ks)); p["lid"] = max(clamp(p["lid"]), blink(t, TB + 0.9))
    if a < 0:   # rumble: faster and bigger, belly glowing through
        q = e * e; n = lambda s: noise.noise(V((t * 26, s, 0))); p["bx"] = 0.014 * q * n(1); p["by"] = 0.016 * q * n(2); p["roll"] = 0.10 * q * n(3); p["sq"] = 1 + 0.05 * q * math.sin(2 * math.pi * (3 + 5 * e) * (t - s0)); p["shrink"] = 1 + 0.30 * q + 0.05 * q * math.sin(2 * math.pi * 7 * t); p["pupil"] = lerp(0.3, 0.14, e); B.look(red=0.75 * q * (0.65 + 0.35 * math.sin(2 * math.pi * (2 + 5 * e) * (t - s0))), heat=0.8 * q)
    else: p["shrink"] = 0.80; p["hs"] = 1 + 0.28 * spring(a, 2.6, 6.0); p["pupil"] = lerp(0.14, 0.42, clamp(a / 0.5)); B.look(red=0.5 * math.exp(-6 * a), heat=0.6 * math.exp(-6 * a))
    B.pose(**alive(t, p, 0.5)); hc = B.w(B.Mb, (0.022, 0.13, 0.735))
    if a >= 0:
        kr = 1.0 * (0.25 + 0.75 * spring(a, 2.6, 6.0)); kl = 0.52 * (0.4 + 0.6 * spring(a, 2.6, 6.0)) + (0.48 * spring(b, 2.4, 5.0) if b > 0 else 0); ld = clamp((t - (s1 - 0.5)) / 0.5); hull(kl, kr, 0.22 * ld * (0.6 + 0.4 * math.sin(t * 50)), t)
        it = burst(None, a, hc, 100, 0.15, 0.95, 0.155, 0.70, 1); FX["pinkp"].set(it); w = []
        if b > 0: nose, tail = B.root @ B.Mb @ V((0.022, -0.78, 0.735)), B.root @ B.Mb @ V((0.022, 1.02, 0.735)); w = burst(None, b, nose, 16, 0.05, 0.42, 0.11, 0.6, 2) + burst(None, b, tail, 22, 0.05, 0.5, 0.13, 0.7, 3)
        FX["whitep"].set(w); feathers("pink", a, hc, 140, 0.9, 1.5); L_ = FX["hero_light"]
        if a < 0.3: L_.location = hc + V((0, -0.9, 0.3)); L_.data.color = (1.0, 0.65, 0.8); L_.data.energy = 400 * math.exp(-a / 0.07)
    M.fill(t, TR, (255, 225, 240), 0.06); sh = shake(t, s0, TR + 0.1, 0.0) + V((noise.noise(V((t * 21, 5, 0))), 0, noise.noise(V((t * 21, 9, 0))))) * (0.022 * e * e if a < 0 else 0) + shake(t, TR, TR + 0.55, 0.10) + shake(t, TB, TB + 0.5, 0.07)
    if a < 0: cam(t, [(s0, (0.36, -2.0, 0.85), (0.12, 0, 0.88), 31), (TR, (0.30, -1.75, 0.80), (0.08, 0, 0.84), 31)], sh)
    else: cam(t, [(TR, (1.10, -2.45, 0.50), (0.10, 0, 0.84), 36), (TB, (1.35, -2.40, 0.40), (0.12, 0, 0.86), 36), (TB + 0.25, (1.75, -2.35, 0.34), (0.16, 0, 0.88), 38), (TB + 1.1 * KQ, (1.90, -2.05, 0.34), (0.20, 0, 0.90), 38), (s1, (1.72, -1.72, 0.36), (0.20, 0, 0.90), 36)], sh)
    TITLE(t, "TSAR", TR, s1 + 0.4, 1475, 170, ("#ffe14d", "#ff5a1f"), -4); TITLE(t, "FLAMBOMBA!", TB, s1 + 0.4, 1650, 176, ("#ffd34d", "#ff2f7d"), -3, 5.0); W_["mb"] = 2 if a > -0.3 and (a < 0.6 or 0 <= b < 0.6) else 1

def s_lift(t, s0, s1):
    """Crouch, ignition, she is gone: smoke rolls over the lawn, the keeper is blown off his feet, his hat stays in the air."""
    show_only("yard", "bird", "keeper", "hero"); yard(minis=5, berries=False, keeper=True); [setattr(c, "hide_render", True) for c in FX["minis"][0][0].children]; B = FX["B"]; ti = s0 + 0.20; u = t - ti; cr = sm(clamp((t - s0) / 0.17))
    d = 0.0 if u < 0 else 5.2 * u * u + 7.5 * u ** 3; ptch = 0.62 * sm(clamp(u / 0.28)) if u > 0 else -0.05 * cr; path_ = V((0.80 * d, 0.0, 0.78 * d)); B.root = Matrix.Translation(path_ + V((0, 0, 0.0))) @ Matrix.Translation(V((0, 0, 0.7))) @ Matrix.Rotation(-ptch, 4, "Y") @ Matrix.Translation(V((0, 0, -0.7))) @ Matrix.Rotation(FL_RZ, 4, "Z"); fl = sm(clamp(u / 0.22))
    p = dict(f=lerp(0.20, 0.30, cr) - 0.05 * fl, z=lerp(1.20, 1.06, cr) + 0.16 * fl, pitch=lerp(0.05, 0.25, fl), yaw=0.0, bp=0.04 * cr * (1 - fl), bz=-0.09 * cr * (1 - fl), gape=0.75 * fl, lid=0.35 * (1 - fl), shrink=0.80, hs=1.28, legs=1.15 * fl if u > 0 else None, pupil=0.3); B.look(); B.pose(**p); hull(1.0, 1.0, 0.25 * cr if u < 0 else 1.0 + 0.5 * sm(clamp(u / 0.3)), t)
    it = []; g = random.Random(4)   # smoke: rolls out from under the tail along the lawn, and a column behind her
    for i in range(140):
        born = s0 + 0.06 + 0.62 * (i / 140) ** 0.8; age = t - born
        if age <= 0: continue
        if i % 3: a = g.uniform(0, 6.283); r = (0.25 + 1.9 * (1 - math.exp(-1.9 * age))) * g.uniform(0.35, 1.0); q = V((-0.95 + r * math.cos(a), 0.05 + 0.8 * r * math.sin(a), 0.16 + 0.22 * age + 0.10 * g.random()))
        else:
            bu = max(0.0, born - ti); dd = 5.2 * bu * bu + 7.5 * bu ** 3; q = V((0.80 * dd - 1.05 - 0.25 * age, g.uniform(-0.12, 0.12), 0.45 + 0.78 * dd - 0.55 * age + 0.1)); q.z = max(0.15, q.z)
            g.random()
        s_ = (0.13 + 0.40 * (1 - math.exp(-2.4 * age))) * g.uniform(0.7, 1.15) * min(1, age / 0.08); it.append((q, s_, (g.uniform(0, 6) + 0.6 * age, g.uniform(0, 6), g.uniform(0, 6))))
    FX["whitep"].set(it); kb = (t - ti - 0.08) * 1.5
    if kb <= 0: keeper_anim(t, "m_idle_look_around_01", 2.0)
    else:   # he tumbles back in an arc, legs running in the air; the hat hangs where he was, then drops
        K0 = FX["keeper_m0"].translation; mv = Matrix.Translation(V((-2.6 * kb, 0.9 * kb, 3.1 * kb - 4.9 * kb * kb))) @ Matrix.Translation(K0) @ Matrix.Rotation(-5.2 * kb, 4, "Y") @ Matrix.Translation(-K0)
        if "hat_w" not in FX: keeper_anim(ti + 0.079, "m_idle_look_around_01", 2.0); FX["hat_w"] = FX["hat"].matrix_world.copy()
        keeper_anim(t, "m_run_fast_01", 0.0, m=mv, hat=False); FX["hat"].matrix_world = Matrix.Translation(V((-0.25 * kb, 0.1 * kb, 1.9 * kb - 2.3 * kb * kb))) @ FX["hat_w"] @ Matrix.Rotation(7 * kb, 4, "Z") @ Matrix.Rotation(0.5 * math.sin(6 * kb), 4, "X")
    hp = B.w(B.Mb, (0.02, 0.1, 0.8)); follow = sm(clamp((u - 0.06) / 0.35)); g_ = V((0.05, 0, 0.88)).lerp(V((hp.x * 0.72, 0, hp.z * 0.80)), follow); cam(t, [(s0, (1.72, -1.72, 0.36), (0.20, 0, 0.90), 36), (s0 + 0.22, (1.25, -2.85, 0.42), g_, 34), (s1, (0.9, -3.15, 0.50), g_, 31)], shake(t, ti - 0.1, s1 + 0.5, 0.09))
    TITLE(t, "TSAR", 0, s0 + 0.3, 1475, 170, ("#ffe14d", "#ff5a1f"), -4, pop=False); TITLE(t, "FLAMBOMBA!", 0, s0 + 0.3, 1650, 176, ("#ffd34d", "#ff2f7d"), -3, 5.0, pop=False); W_["mb"] = 3

def city_light(azim=230, elev=38, fog=9000, mode="city"): world_mode(mode); sky_(k=1.0, elev=elev, azim=azim, strength=0.42, sun=4.2, sun_rgb=(1, 0.92, 0.80), night=0.0, fog=fog, fog_rgb=(0.30, 0.56, 0.92)); M.traffic_state(k=0.0) if hasattr(M, "traffic_state") else None
def fly(P, t, hdg=0.0, bank=0.0, nose=0.0, **kw):
    """She in flight as the bomb: hull level, neck reaching forward, legs trailing, flame behind."""
    B = FX["B"]; B.root = Matrix.Translation(P) @ Matrix.Rotation(hdg, 4, "Z") @ Matrix.Rotation(-nose, 4, "Y") @ Matrix.Rotation(bank, 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Translation(V((0, -0.1, -0.735))); p = dict(f=0.40, z=1.22, pitch=0.12, shrink=0.80, hs=1.30, legs=1.38 + 0.07 * math.sin(9 * t), pupil=0.36, lid=0.12, bp=0.0); p.update(kw); p["z"] += 0.012 * math.sin(7 * t); B.look(); B.pose(**p); hull(1.0, 1.0, 1.0 + 0.12 * math.sin(37 * t), t); return B
FLY0 = V((-1500.0, -420.0, 0)); FLYV = 70.0
def cloud_bank(seed, cs, n=14):
    """Fair-weather cumulus: each a heap of billows, flat below and piled up in the middle."""
    g = random.Random(seed); it = []
    for (x, y, z, r) in cs:
        for i in range(n): u = g.gauss(0, 0.62); v = g.gauss(0, 0.4); h = max(0, 1 - 0.55 * (u * u + v * v)); it.append((V((x + 2.2 * r * u, y + 1.6 * r * v, z + r * 0.55 * h * g.random())), r * (0.45 + 0.55 * h) * g.uniform(0.7, 1.05), (g.uniform(0, 6), g.uniform(0, 6), g.uniform(0, 6))))
    return it
def s_flight(t, s0, s1):
    """Over the city: she banks past us, looks at the camera, then down; the bay opens and the bomb drops."""
    show_only("sf", "bird", "hero", "flight"); city_light(); quiet(); td = s0 + 0.52; u = t - s0; P = V((-1100 + FLYV * u, -380, 430 + 3 * math.sin(1.3 * t)))
    ks = [(s0, dict(yaw=-0.9, pitch=0.08, gape=0.35, f=0.36, z=1.24, lid=0.25)), (s0 + 0.26, dict(yaw=-1.15, pitch=0.05, gape=0.0, f=0.34, z=1.24, lid=0.35)), (s0 + 0.48, dict(yaw=-0.4, pitch=-0.65, f=0.44, z=1.14, lid=0.05)), (s1, dict(yaw=-0.5, pitch=-0.95, f=0.46, z=1.10, lid=0.0, gape=0.35))]
    B = fly(P, t, bank=0.10 * math.sin(2.1 * u), nose=0.10 - 0.05 * u, **KEYS(t, ks)); it = []; g = random.Random(6)
    for i in range(70): age = (i + (u * 30) % 1) / 30.0; q = P + V((-1.55 - 9.0 * age, 0.05 * math.sin(i), -0.02 + 0.10 * math.sin(i * 1.7) * age)); it.append((q, (0.10 + 0.42 * age) * (0.8 + 0.4 * ((i * 7) % 10) / 10), (i, i * 2.1 + t, 0)))
    it += cloud_bank(5, [(-1420 + 260 * k + g.uniform(-60, 60), 60 + 150 * (k % 3) + g.uniform(-40, 40), g.uniform(395, 500), g.uniform(24, 44)) for k in range(11)])
    FX["whitep"].set(it); drop_state(t, td, P); v = clamp(u / (s1 - s0)); cam(t, [(s0, P + V((2.6, -3.4, 0.8)), P + V((0.3, 0, 0.0)), 40), (s0 + 0.5, P + V((1.6, -3.9, 0.7)), P + V((0.15, 0, 0.0)), 40), (s1, P + V((0.6, -3.7, 1.15)), P + V((0.05, 0, -0.42)), 44)], shake(t, s0, s1 + 3, 0.03)); W_["mb"] = 2
def drop_state(t, td, P, big_=None):
    D = FX["drop"]; u = t - td
    if u < 0: D.scale = (1e-4,) * 3; return
    s_ = 0.40 * sm(clamp(u / 0.15)); D.scale = (s_,) * 3; D.rotation_mode = "QUATERNION"; nose = 1.15 * sm(clamp(u / 0.65)); D.location = P + V((0.0 - 0.7 * u, 0.0, -0.32 - 2.0 * u - 3.4 * u * u)); D.rotation_quaternion = Quaternion((0, 1, 0), nose) @ Quaternion((0, 0, 1), FX["drop_rz"])
def s_fall(t, s0, s1):
    """Riding with the bomb: it spins slowly, whistling, and the city comes up at us."""
    show_only("sf", "flight", "hero"); city_light(); quiet(); u = t - s0; k = u / (s1 - s0); z = lerp(1500, 330, k ** 1.25); P = V((-60 + 40 * k, -60 + 30 * k, z + FX["gz0"])); D = FX["drop"]; D.scale = (1.0,) * 3; D.location = P; D.rotation_mode = "QUATERNION"
    ax = Quaternion((0, 1, 0), math.radians(78) + 0.06 * math.sin(3 * u)); D.rotation_quaternion = ax @ Quaternion((1, 0, 0), 3.0 * u) @ Quaternion((0, 0, 1), FX["drop_rz"]); it = cloud_bank(2, [(P.x + 420 * math.cos(a_), P.y + 420 * math.sin(a_), 520 + 130 * k_, 48) for k_, a_ in enumerate((0.4, 1.7, 2.6, 3.7, 4.9, 5.7, 0.9, 3.1))]); FX["whitep"].set(it)
    M.look(P + V((-3.0 + 0.6 * k, -2.5, 3.1 - 0.3 * k)) + shake(t, s0 - 5, s1 + 1, 0.05) * (0.4 + k), P + V((0.35, 0.25, -1.0)), 50); W_["mb"] = 2
def s_run(t, s0, s1):
    """The park below: everyone, every which way, running at us with the bomb coming down behind them."""
    show_only("sf", "park", "flight"); city_light(azim=215, elev=40); quiet(); pk = FX["park"]; u = t - s0; dirv = V((-0.80, -0.60, 0))
    for i, c in enumerate(FX["crowd"]):
        a = c["arm"]; L0, L1 = CLIPS[c["run"] + "_len"]; f = L0 + (((t + c["ph"]) * 30 * c["spd"] / 5.2) % (L1 - L0)); eval_action(a, c["run"], f); jb = a.pose.bones.get("Bip01 MJaw")
        if jb: c.setdefault("jaw", jb.rotation_quaternion.copy()); jb.rotation_quaternion = c["jaw"] @ Quaternion((0, 0, 1), 0.34 + 0.12 * math.sin(9 * t + 2.1 * i))   # screaming
        lane = c["lane"]; q = pk + dirv * (c["start"] + c["spd"] * u) + V((0.60, -0.80, 0)) * lane; q.z = c["p0"].z + M.GZ(q.x, q.y) - M.GZ(c["p0"].x, c["p0"].y); a.location = q; a.rotation_euler = (0, 0, math.atan2(dirv.y, dirv.x) + math.pi / 2 - math.pi / 2 + 0.10 * math.sin(3 * u + i))
    cp = pk + dirv * (0.9 + 3.7 * u); cp.z = M.GZ(cp.x, cp.y) + 0.85; D = FX["drop"]; D.scale = (9.0,) * 3; D.rotation_mode = "QUATERNION"; D.rotation_quaternion = Quaternion((0, 1, 0), math.radians(100)) @ Quaternion((0, 0, 1), FX["drop_rz"]); D.location = cp - dirv * 230 + V((0.60, -0.80, 0)) * -24 + V((0, 0, 118 - 88 * u)); M.look(cp + shake(t, s0 - 3, s1 + 2, 0.10), pk + dirv * (-5.0 + 3.7 * u) + V((0, 0, 1.95)), 42); W_["mb"] = 2
def ruin_setup():
    """Which vertices belong to which building of the real city mesh (they are contiguous), and how each one will fall."""
    me = bpy.data.objects["sf_bld"].data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); m = len(me.polygons); ls = np.empty(m, np.int32); me.polygons.foreach_get("loop_start", ls); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li)
    lo = np.minimum.reduceat(li, ls); hi = np.maximum.reduceat(li, ls); first = np.concatenate([[True], lo[1:] > np.maximum.accumulate(hi)[:-1]]); vb = np.zeros(n, np.int32); vb[lo[first][1:]] = 1; vb = np.cumsum(vb); nb = int(vb.max()) + 1
    cnt = np.bincount(vb, minlength=nb); cx = np.bincount(vb, co[:, 0], nb) / cnt; cy = np.bincount(vb, co[:, 1], nb) / cnt; z0 = np.full(nb, 1e9); np.minimum.at(z0, vb, co[:, 2]); z1 = np.full(nb, -1e9); np.maximum.at(z1, vb, co[:, 2]); rad = np.sqrt(np.bincount(vb, (co[:, 0] - cx[vb]) ** 2 + (co[:, 1] - cy[vb]) ** 2, nb) / cnt)
    g = np.random.default_rng(5); a = np.arctan2(cy, cx) + 0.5 * np.sin(cx / 95 + 1.3 * np.sin(cy / 120)) * np.cos(cy / 80);   # neighbours (and the stacked parts of one tower) fall together
    FX["ruin"] = dict(co=co.copy(), vb=vb, c=np.stack([cx, cy, z0], 1), h=z1 - z0, rad=rad, d=np.hypot(cx, cy), ax=np.stack([np.cos(a), np.sin(a)], 1), r=0.5 + 0.5 * np.sin(cx / 70 + cy / 55), jit=g.uniform(-1, 1, (n, 3)), now=0.0, pb=vb[lo], tint=None)
    tc_ = np.empty(m * 4, np.float32); me.attributes["tint"].data.foreach_get("color", tc_); FX["ruin"]["tint"] = tc_.reshape(-1, 4)
    # torn concrete: sharp convex lumps in three shapes, flat shaded
    cl = coll("boom"); mt = M.pbr("rubble", "burned_ground_01", scale=0.25, bump=0.6, tint=(1.5, 1.35, 1.2)); FX["chunks"] = []
    for k in range(3):
        rr = random.Random(40 + k); bm = bmesh.new(); [bm.verts.new((rr.uniform(-1, 1), rr.uniform(-0.7, 0.7), rr.uniform(-0.35, 0.35))) for _ in range(22)]; h_ = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); me_ = bpy.data.meshes.new(f"chunk{k}"); bm.to_mesh(me_); bm.free(); me_.materials.append(mt); o_ = bpy.data.objects.new(f"chunk{k}", me_); cl.objects.link(o_); FX["chunks"].append(M.Inst(f"chunks{k}", o_, 500, cl))
    TA = [o for o in bpy.data.collections["sf"].objects if o.type == "MESH" and abs(o.location.x + 24.5) < 1 and abs(o.location.y - 1013) < 1]; FX["pyramid"] = [(o, o.matrix_world.copy()) for o in TA]
def ruin(front, spd=480.0, debris=0, near=None, slow=1.0):
    """The blast front has reached `front` metres: what it has passed leans away, breaks its back and goes down in rubble."""
    D = FX.get("ruin")
    if D is None: return
    if front <= 0 and D["now"] <= 0: return
    D["now"] = front; me = bpy.data.objects["sf_bld"].data
    if front <= 0: me.vertices.foreach_set("co", D["co"].ravel()); me.attributes["tint"].data.foreach_set("color", D["tint"].ravel()); me.update(); [c.set([]) for c in FX["chunks"]]; [setattr(o, "matrix_world", m.copy()) for o, m in FX["pyramid"]]; return
    s_ = np.clip((front - D["d"]) / (slow * (70 + 0.95 * D["h"])), 0, 1); tn = D["tint"].copy(); tn[:, :3] *= (1 - 0.86 * np.clip(3 * s_[D["pb"]], 0, 1))[:, None]; s_ = s_ * s_ * (1.6 - 0.6 * s_); vb = D["vb"]; w = np.nonzero(s_[vb] > 0)[0]; out = D["co"].copy()
    if len(w):
        b = vb[w]; s1 = s_[b]; p = D["co"][w] - D["c"][b]; H = np.maximum(D["h"][b], 3); slim = np.clip(H / (2.4 * D["rad"][b] + 1) - 0.5, 0, 1); hz = p[:, 2] / H; ax = D["ax"][b]
        th = s1 * (0.22 + 1.05 * slim * (0.6 + 0.5 * D["r"][b])) * (0.55 + 0.45 * hz)      # the top goes further than the foot: it bends, then folds
        al = (p[:, :2] * ax).sum(1); pe = p[:, :2] - al[:, None] * ax; z = p[:, 2] * (1 - s1 * (0.80 - 0.55 * slim)); al2 = al * np.cos(th) + z * np.sin(th); z2 = z * np.cos(th) - np.minimum(al, 0) * 0 - 0.25 * al * np.sin(th) - s1 ** 2 * H * 0.18 * slim
        j = D["jit"][w] * (s1 * np.minimum(0.10 * H + 2.0, 11.0))[:, None] * (0.25 + hz)[:, None]; q = np.empty_like(p); q[:, :2] = pe + al2[:, None] * ax + j[:, :2]; q[:, 2] = np.maximum(z2 + 0.6 * j[:, 2], -1.0); out[w] = q + D["c"][b]
    me.vertices.foreach_set("co", out.astype(np.float32).ravel()); me.attributes["tint"].data.foreach_set("color", tn.ravel()); me.update()   # scorched as it goes
    for o, m in FX["pyramid"]: k = clamp((front - 1013) / (260 * slow)); pv = V((-24.5, 1013, m.translation.z)); o.matrix_world = Matrix.Translation(pv) @ Matrix.Rotation(-1.3 * k * k, 4, "X") @ Matrix.Translation(-pv) @ m
    L = [[], [], []]
    if debris:
        if "deb" not in D or D["deb_n"] != near: c = V(near); pick = np.nonzero((np.hypot(D["c"][:, 0] - c.x, D["c"][:, 1] - c.y) < 620) & (D["h"] > 25))[0]; g = np.random.default_rng(9); wt = D["h"][pick]; D["deb"] = g.choice(pick, debris, p=wt / wt.sum()); D["deb_r"] = g.random((debris, 8)); D["deb_n"] = near
        for i, (b, r) in enumerate(zip(D["deb"], D["deb_r"])):
            a_ = (front - D["d"][b] - 40 * r[7]) / spd
            if not 0 < a_ < 1.6: continue
            c = D["c"][b]; ax = D["ax"][b]; sp_ = 90 + 260 * r[0] ** 2; z = c[2] + D["h"][b] * (0.25 + 0.75 * r[1]) + (40 + 130 * r[2]) * a_ - 150 * a_ * a_
            if z < c[2] - 2: continue
            L[i % 3].append(((c[0] + ax[0] * sp_ * a_ + 60 * (r[3] - 0.5) * a_ + D["rad"][b] * (r[5] - 0.5), c[1] + ax[1] * sp_ * a_ + 60 * (r[4] - 0.5) * a_ + D["rad"][b] * (r[6] - 0.5), z), (9 * a_ * (r[3] - 0.5) + 6 * r[4], 11 * a_ * (r[5] - 0.5) + 6 * r[6], 6 * r[0]), (1.0 + 5.0 * r[5] ** 3,) * 3))
    for c, l in zip(FX["chunks"], L): l = l[:c.n]; c.set([x[0] for x in l], [x[1] for x in l], [x[2] for x in l])
RUIN_AZ = 60
def s_ruin(t, s0, s1):
    """Flash. From behind the real downtown towers: the front comes through them at us, they fold, everything goes."""
    show_only("sf", "boom"); u = t - s0; quiet(); FX["B"].show(False); show_hull(False); FX["flame"].hide_render = True; city_light(azim=RUIN_AZ, elev=36, fog=16000, mode="boom"); lead = max(0.0, 130 + 900 * (u - 0.10)); front = max(60.0, lead - 170 - 90 * u); boom_state(0.10 + 0.42 * u, front=front, tall=1.7); ruin(lead, spd=900.0, debris=1300, near=(120.0, 800.0, 0.0), slow=2.3)
    C = V((250, 1900 + 60 * u, 0)); C.z = M.GZ(C.x, C.y) + 330 + 25 * u; aim = V((165, 0, 300 + 60 * sm(clamp(u / 1.6)))); M.look(C + shake(t, s0 + 0.2, s1 + 1.8, 9.0) * clamp((u - 0.2) / 1.0), aim, 35)
    if u < 0.10: M.ov("fill", rgb=[255, 255, 255], alpha=1.0, t0=0, t1=99)
    elif u < 0.55: M.ov("fill", rgb=[255, 240, 215], alpha=(1 - (u - 0.10) / 0.45) ** 1.6, t0=0, t1=99)
    if t > s1 - 0.22: M.ov("fill", rgb=[196, 160, 128], alpha=sm(clamp((t - (s1 - 0.22)) / 0.20)), t0=0, t1=99)   # the dust swallows the lens
def s_boom(t, s0, s1):
    """White, then the cloud climbs over the bay city; she flies out toward us, looks back at it, looks at us, winks."""
    show_only("sf", "boom", "bird", "hero"); u = t - s0; quiet(); ub = 0.95 + u; ruin(420 + 1450 * ub - 130 * ub * ub); city_light(azim=250, elev=34, fog=16000, mode="boom"); boom_state(ub); z0 = FX["gz0"]; C = V((-3300, -2500, 620)); aim = (V((0, 0, z0 + 760 + 240 * sm(clamp(ub / 4)))) - C).normalized(); right = aim.cross(V((0, 0, 1))).normalized(); upv = right.cross(aim)
    ue = clamp((u - 0.05) / 1.35); e_ = 1 - (1 - ue) ** 3; dist = lerp(46, 3.3, e_); P = C + aim * dist + right * lerp(9.0, 0.22, e_) + upv * (lerp(-6.0, -0.98, e_) + 0.05 * math.sin(2.3 * t)); back = math.atan2(-aim.y, -aim.x)
    ks = [(s0, dict(yaw=0.0, pitch=0.1, gape=0.5, lid=0.0, f=0.40, z=1.22)), (s0 + 1.10, dict(yaw=0.0, pitch=0.1, gape=0.4, lid=0.0)), (s0 + 1.42, dict(yaw=2.0, pitch=0.15, gape=0.5, f=0.28, z=1.27)), (s0 + 1.95, dict(yaw=2.0, pitch=0.15, gape=0.5, lid=0.0)), (s0 + 2.28, dict(yaw=0.30, pitch=0.02, gape=0.0, f=0.36, z=1.26, lid=0.30)), (s1, dict(yaw=0.30, pitch=0.02, gape=0.0, lid=0.30))]
    p = KEYS(t, ks); p["lid"] = max(p["lid"], blink(t, s0 + 2.75)); B = fly(P, t, hdg=back + lerp(0.0, -0.95, e_), bank=0.22 * (1 - e_) + 0.05 * math.sin(1.9 * t), nose=0.06, **p); show = u > 0.02
    B.show(show); show_hull(show); FX["flame"].hide_render = not show; it = []
    if show:
        f_ = (FX["hull"].matrix_world.to_3x3() @ V((0, 1, 0))).normalized(); tail = FX["hull"].matrix_world @ V((0, 1.6, 0))
        for i in range(60): age = (i + (u * 30) % 1) / 30.0; it.append((tail + f_ * 7.0 * age, (0.10 + 0.40 * age) * (0.8 + 0.4 * ((i * 7) % 10) / 10), (i, 2 * i + t, 0)))
    FX["whitep"].set(it); M.look(C + shake(t, s0 - 0.5, s0 + 1.8, 0.4), C + aim * 100, 46)
    if u < 0.40: M.ov("fill", rgb=[196, 160, 128], alpha=(1 - u / 0.40) ** 1.5, t0=0, t1=99)   # out of the dust
    TITLE(t, "ORBI.FILMS", s0 + 2.15, s1 + 2, 235, 168, ("#ffffff", "#ffd9e6")); TITLE(t, "orbitransfer.com", s0 + 2.35, s1 + 2, 385, 70, ("#ffffff", "#ffd9e6")); W_["mb"] = 2 if 1.0 < u < 3.6 else 1

SHOTS = [(0.0, s_hook), (7.10, s_grey), (10.10, s_food), (14.85, s_bomb), (20.00, s_tsar), (23.50, s_lift), (24.45, s_flight), (25.75, s_fall), (26.45, s_run), (27.65, s_ruin), (29.75, s_boom)]
def dress_city():
    """The city repainted: San Francisco's pastel houses (one tone per building), warm roofs; Alamo Square gets real grass and palms."""
    o = bpy.data.objects["sf_bld"]; me = o.data; n = len(me.polygons); bid = np.empty(n, np.float32); me.attributes["bid"].data.foreach_get("value", bid)
    T = np.array([(0.95, 0.88, 0.72), (0.96, 0.66, 0.52), (0.62, 0.86, 0.76), (0.60, 0.78, 0.95), (0.95, 0.62, 0.68), (0.98, 0.82, 0.48), (0.95, 0.94, 0.90), (0.86, 0.46, 0.34), (0.78, 0.68, 0.92)]); c = T[(bid * 997).astype(int) % len(T)] * (0.88 + 0.24 * ((bid * 7919) % 1))[:, None]
    me.attributes["tint"].data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((n, 1))], 1).astype(np.float32).ravel()); m = o.data.materials[0]; N, L = m.node_tree.nodes, m.node_tree.links
    for x in list(N):
        if x.type == "MIX" and x.data_type == "RGBA" and abs(x.inputs["A"].default_value[0] - 0.19) < 1e-3:
            x.inputs["A"].default_value = (0.50, 0.44, 0.40, 1); x.inputs["B"].default_value = (0.74, 0.66, 0.58, 1); to = [l.to_socket for l in x.outputs["Result"].links]; mu = N.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; mu.inputs["Factor"].default_value = 0.75; at = N.new("ShaderNodeAttribute"); at.attribute_name = "tint"; L.new(x.outputs["Result"], mu.inputs["A"]); L.new(at.outputs["Color"], mu.inputs["B"]); [L.new(mu.outputs["Result"], q) for q in to]
    cl = coll("park"); pk = FX["park"]; g = random.Random(4); P, R_, S = [], [], []; d, w = V((-0.80, -0.60, 0)), V((0.60, -0.80, 0))
    while len(P) < 60000:
        a = 9.5 - 26 * g.random() ** 1.7; q = pk + d * a + w * g.uniform(-1, 1) * (1.6 + 0.55 * max(0, 9.5 - a)); z = M.GZ(q.x, q.y) + 0.3 + 0.05 * noise.noise(V((q.x * 0.2, q.y * 0.2, 7))); s_ = g.uniform(1.0, 1.7); P.append((q.x, q.y, z)); R_.append((g.uniform(-0.1, 0.1), g.uniform(-0.1, 0.1), g.uniform(0, 6.3))); S.append((s_,) * 3)
    M.Inst("park_tufts", FX["tuft"], len(P), cl).set(P, R_, S)
    for a, b, s_ in ((-22, -7.5, 1.25), (-26, 9, 1.4), (-34, -16, 1.3), (-30, 2.5, 1.2), (-40, 17, 1.5), (-15, 10.5, 1.05), (-13, -10.0, 1.1)): q = pk + d * a + w * b; inst_copy(FX["pa"], cl, (q.x, q.y, M.GZ(q.x, q.y)), a, s_).hide_render = False
def build_drop():
    """The bomb she drops: a pink Tsar Bomba, long axis on x (nose +x), 1 unit = 3 m."""
    cl = coll("flight"); bo = FX["bomb_objs"]; br = bpy.data.objects.new("dropbomb", None); cl.objects.link(br)
    for o in bo:
        c = o.copy(); c.data = o.data.copy(); cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy(); c.parent = br; c.matrix_parent_inverse = Matrix(); c.hide_render = False
        for i, m_ in enumerate(c.data.materials): mm = m_.copy(); tint_mul(mm, (1.6, 0.30, 0.55), by_lum=False); c.data.materials[i] = mm
    bpy.context.view_layer.update(); kids = list(br.children); mn, mx = bounds(kids); L_ = max(mx - mn); R_ = Matrix.Identity(4) if (mx.y - mn.y) >= (mx.x - mn.x) else Matrix.Rotation(math.pi / 2, 4, "Z")
    for c in kids: c.matrix_world = R_ @ Matrix.Scale(3.0 / L_, 4) @ Matrix.Translation(-(mn + mx) / 2) @ c.matrix_world
    # the scan's tail is an open tube: a dark bulkhead with a ring closes it
    bm = bmesh.new(); prof = [(0.0, 1.40), (0.05, 1.41), (0.06, 1.385), (0.15, 1.385), (0.16, 1.41), (0.20, 1.41), (0.236, 1.42)]; rg = [[bm.verts.new((r * math.cos(k * math.pi / 24), y, r * math.sin(k * math.pi / 24))) for k in range(48)] for r, y in prof[1:]]; c0 = bm.verts.new((0, prof[0][1], 0))
    for k in range(48):
        bm.faces.new((c0, rg[0][k], rg[0][(k + 1) % 48])); [bm.faces.new((a[k], b[k], b[(k + 1) % 48], a[(k + 1) % 48])) for a, b in zip(rg, rg[1:])]
    me = bpy.data.meshes.new("tailcap"); bm.to_mesh(me); bm.free(); mt = bpy.data.materials.new("tailcap"); mt.use_nodes = True; b_ = mt.node_tree.nodes["Principled BSDF"]; b_.inputs["Base Color"].default_value = (0.035, 0.03, 0.035, 1); b_.inputs["Metallic"].default_value = 0.8; b_.inputs["Roughness"].default_value = 0.45; me.materials.append(mt); o = bpy.data.objects.new("tailcap", me); cl.objects.link(o); o.parent = br
    FX["drop"] = br; FX["drop_rz"] = math.pi / 2   # its nose is at -y -> +x
def build():
    W_.clear(); M.reset_core(); M.make_camera(); sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 24; sc.cycles.use_auto_tile = False
    LITE = os.environ.get("LITE"); None if LITE else M.build_sf(); build_world(); build_bird(); build_yard(); build_keeper(); build_studio(); build_hero(); build_drop()
    if LITE: FX["crowd"] = []; FX["gz0"] = 0; return
    build_crowd(); build_boom(); dress_city(); ruin_setup()
    g = random.Random(9)
    for i, c in enumerate(FX["crowd"]): c["lane"] = -3.4 + 6.8 * ((i * 7) % 10) / 9 + g.uniform(-0.25, 0.25); c["start"] = g.uniform(-7.0, 3.0); c["spd"] = g.uniform(4.6, 6.4)
def state(t):
    M.OV.clear()
    for m_ in M.BLINKS: m_.node_tree.nodes[m_["clock"]].outputs[0].default_value = t
    i = max(k for k, (a, _) in enumerate(SHOTS) if t >= a - 1e-6); s0 = SHOTS[i][0]; s1 = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else DUR + 0.55
    W_["dof"] = None; W_["fstop"] = 4.0; W_["mb"] = 1; FX["B"].show(True); FX["B"].cage.hide_render = True; SHOTS[i][1](t, s0, s1)
    cd = W_["cam"].data; cd.dof.use_dof = W_["dof"] is not None
    if cd.dof.use_dof: cd.dof.focus_distance = (W_["cam"].location - V(W_["dof"])).length; cd.dof.aperture_fstop = W_["fstop"]
def dump_ov(t, p): M.dump_ov(t, p)
def render_to(path_, rs, samples, t=None):
    """A frame; fast shots are rendered as 2-3 sub-frames across half the frame time and averaged (true motion blur for
    everything that moves: her rig, puffs, camera)."""
    n = W_.get("mb", 1) if os.environ.get("SUBMB") else 1   # off: 2-3 sub-frames ghosted; comp.py blurs along the optical flow instead
    if n <= 1 or t is None or samples <= 5 or os.environ.get("NOMB"): M.render_to(path_, rs, samples); return
    from PIL import Image
    acc = None; SHUT = 0.55 / FPS; lo = max([a for a, _ in SHOTS if a <= t + 1e-6])
    for k in range(n):
        state(max(lo, t + SHUT * ((k + 0.5) / n - 0.5))); tmp = path_ + f".{k}.png"; M.render_to(tmp, rs, max(5, int(samples * (0.62 if n == 2 else 0.5)))); im = (np.asarray(Image.open(tmp).convert("RGB")).astype(np.float32) / 255) ** 2.2; acc = im if acc is None else acc + im; os.remove(tmp)
    Image.fromarray((np.clip((acc / n) ** (1 / 2.2), 0, 1) * 255 + 0.5).astype(np.uint8)).save(path_)

# ================================================================ main
def line_t(spec):
    if "@" in spec: k, u = spec.split("@"); return FR(k, float(u))
    if "+" in spec and not spec[0].isdigit(): k, d = spec.split("+"); return KT(k) + float(d)
    return float(spec)
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    import time as _tm; _t0 = _tm.time(); build(); print("build", round(_tm.time() - _t0, 1), "s")
    if cmd == "still":
        ts = [line_t(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
        tag = os.environ.get("TESTCAM", "")
        for t in ts:
            _t1 = _tm.time(); state(t); M.dump_ov(t, os.path.join(OUT, f"still_{t:06.2f}{tag}.json")); render_to(os.path.join(OUT, f"still_{t:06.2f}{tag}.png"), rs, smp, t); print("frame", round(_tm.time() - _t1, 1), "s")
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True); os.makedirs(os.path.join(OUT, "ov"), exist_ok=True)
        for f in range(a, b):
            state(f / FPS); M.dump_ov(f / FPS, os.path.join(OUT, "ov", f"{f:05d}.json")); render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, smp, f / FPS)
    elif cmd == "serve":   # builds once, then runs every job file dropped in argv[1] (stills while the shots are being tuned)
        import glob as _g, traceback; d = argv[1]; open(os.path.join(d, "ready"), "w").close()
        def _run(p):
            q = p[:-4]; os.rename(p, q + ".run"); log = open(q + ".log", "w"); globals()["log"] = log
            try: exec(compile(open(q + ".run").read(), q, "exec"), globals())
            except Exception: log.write(traceback.format_exc())
            log.close(); os.rename(q + ".run", q + ".done")
        while True:
            for _p in sorted(_g.glob(os.path.join(d, "*.job"))): _run(_p)
            _tm.sleep(0.2); d = argv[1]
    elif cmd == "probe":
        exec(open(argv[1]).read())
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "flamingo.blend"))
