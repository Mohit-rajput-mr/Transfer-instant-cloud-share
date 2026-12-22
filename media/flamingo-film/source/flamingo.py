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

# ================================================================ the flamingo: rig (neck chain), colour controls
FL = {}
NECK_N = 6
def flamingo_mat(src):
    """Feathers: the scan's colour, then 'sat' (1 = pink, 0 = grey chick / pale), 'blue' (imagined blue), 'wave' (pink
    spreading out from the body: 0..1), 'glow' (pigment glow). Same nodes for every flamingo copy."""
    m = src.copy(); m.name = "flamingo_feathers"; N = m.node_tree.nodes; L = m.node_tree.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED"); lk = b.inputs["Base Color"].links
    col = lk[0].from_socket if lk else None
    if col is None:
        rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = (0.9, 0.35, 0.4, 1); col = rgb.outputs[0]
    sat = vnode(m, "sat", 1.0); blue = vnode(m, "blue", 0.0); pale = vnode(m, "pale", 0.0); glow = vnode(m, "glow", 0.0); wave = vnode(m, "wave", 1.0)
    hs = N.new("ShaderNodeHueSaturation"); L.new(col, hs.inputs["Color"])
    # the wave: object-space distance from the body centre vs wave radius (in model units, the body is ~0..1.3 m)
    tc = N.new("ShaderNodeTexCoord"); ln = N.new("ShaderNodeVectorMath"); ln.operation = "DISTANCE"; L.new(tc.outputs["Object"], ln.inputs[0])
    wcx, wcy, wcz = vnode(m, "wcx", 0.0), vnode(m, "wcy", 0.02), vnode(m, "wcz", 0.85)
    cmb = N.new("ShaderNodeCombineXYZ"); L.new(wcx.outputs[0], cmb.inputs[0]); L.new(wcy.outputs[0], cmb.inputs[1]); L.new(wcz.outputs[0], cmb.inputs[2]); L.new(cmb.outputs[0], ln.inputs[1])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 18.0; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    ad = N.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = 0.12; L.new(nz.outputs["Fac"], ad.inputs[0]); L.new(ln.outputs["Value"], ad.inputs[2])
    rad = N.new("ShaderNodeMath"); rad.operation = "MULTIPLY"; rad.inputs[1].default_value = 1.4; L.new(wave.outputs[0], rad.inputs[0])
    lt = N.new("ShaderNodeMath"); lt.operation = "SUBTRACT"; L.new(rad.outputs[0], lt.inputs[0]); L.new(ad.outputs[0], lt.inputs[1])
    msk = N.new("ShaderNodeMapRange"); msk.inputs["From Min"].default_value = 0.0; msk.inputs["From Max"].default_value = 0.08; L.new(lt.outputs[0], msk.inputs["Value"])
    s2 = N.new("ShaderNodeMath"); s2.operation = "MULTIPLY"; L.new(msk.outputs[0], s2.inputs[0]); L.new(sat.outputs[0], s2.inputs[1])
    L.new(s2.outputs[0], hs.inputs["Saturation"])
    # greyed (sat 0): a mid grey, like the real grey juvenile
    vv = N.new("ShaderNodeMapRange"); vv.inputs["From Min"].default_value = 0; vv.inputs["From Max"].default_value = 1; vv.inputs["To Min"].default_value = 0.22; vv.inputs["To Max"].default_value = 1.0; L.new(s2.outputs[0], vv.inputs["Value"]); L.new(vv.outputs[0], hs.inputs["Value"])
    # blue: spreads out from her stomach (bwave 0..1), a deep blueberry blue over the feathers' own shading
    bw_ = vnode(m, "bwave", 1.0); lb = N.new("ShaderNodeVectorMath"); lb.operation = "DISTANCE"; L.new(tc.outputs["Object"], lb.inputs[0]); lb.inputs[1].default_value = (0, 0.05, 0.8)
    ab = N.new("ShaderNodeMath"); ab.operation = "MULTIPLY_ADD"; ab.inputs[1].default_value = 0.1; L.new(nz.outputs["Fac"], ab.inputs[0]); L.new(lb.outputs["Value"], ab.inputs[2])
    rb_ = N.new("ShaderNodeMath"); rb_.operation = "MULTIPLY"; rb_.inputs[1].default_value = 1.5; L.new(bw_.outputs[0], rb_.inputs[0])
    sb = N.new("ShaderNodeMath"); sb.operation = "SUBTRACT"; L.new(rb_.outputs[0], sb.inputs[0]); L.new(ab.outputs[0], sb.inputs[1])
    bmk = N.new("ShaderNodeMapRange"); bmk.inputs["From Min"].default_value = 0.0; bmk.inputs["From Max"].default_value = 0.06; L.new(sb.outputs[0], bmk.inputs["Value"])
    bf = N.new("ShaderNodeMath"); bf.operation = "MULTIPLY"; L.new(bmk.outputs[0], bf.inputs[0]); L.new(blue.outputs[0], bf.inputs[1])
    lum = N.new("ShaderNodeRGBToBW"); L.new(col, lum.inputs[0]); bl = N.new("ShaderNodeMix"); bl.data_type = "RGBA"; bl.blend_type = "MULTIPLY"; bl.inputs["Factor"].default_value = 1.0
    L.new(lum.outputs[0], bl.inputs["A"]); bl.inputs["B"].default_value = (0.09, 0.22, 1.0, 1)
    bl2 = N.new("ShaderNodeMath"); bl2.operation = "MULTIPLY"; bl2.inputs[1].default_value = 1.7
    mb = N.new("ShaderNodeMix"); mb.data_type = "RGBA"; L.new(bf.outputs[0], mb.inputs["Factor"]); L.new(hs.outputs[0], mb.inputs["A"]); L.new(bl.outputs["Result"], mb.inputs["B"])
    mp = N.new("ShaderNodeMix"); mp.data_type = "RGBA"; L.new(pale.outputs[0], mp.inputs["Factor"]); L.new(mb.outputs["Result"], mp.inputs["A"]); mp.inputs["B"].default_value = (0.86, 0.84, 0.82, 1)
    L.new(mp.outputs["Result"], b.inputs["Base Color"])
    # the pigment front glows while it travels
    edge = N.new("ShaderNodeMapRange"); edge.inputs["From Min"].default_value = -0.12; edge.inputs["From Max"].default_value = 0.0; edge.interpolation_type = "SMOOTHSTEP"; L.new(lt.outputs[0], edge.inputs["Value"])
    e2 = N.new("ShaderNodeMath"); e2.operation = "SUBTRACT"; e2.inputs[0].default_value = 1.0; L.new(msk.outputs[0], e2.inputs[1])
    e3 = N.new("ShaderNodeMath"); e3.operation = "MULTIPLY"; L.new(edge.outputs[0], e3.inputs[0]); L.new(glow.outputs[0], e3.inputs[1])
    b.inputs["Emission Color"].default_value = (1.0, 0.25, 0.45, 1); L.new(e3.outputs[0], b.inputs["Emission Strength"])
    if "Sheen Weight" in b.inputs: b.inputs["Sheen Weight"].default_value = 0.6; b.inputs["Sheen Roughness"].default_value = 0.4
    b.inputs["Roughness"].default_value = 0.75
    # x-ray: the feathers fade to glass so what she swallowed shows (xray 0..1)
    xr = vnode(m, "xray", 0.0); out = N["Material Output"]; tr = N.new("ShaderNodeBsdfTransparent"); mxs = N.new("ShaderNodeMixShader")
    xm = N.new("ShaderNodeMath"); xm.operation = "MULTIPLY"; xm.inputs[1].default_value = 0.93; L.new(xr.outputs[0], xm.inputs[0])
    L.new(xm.outputs[0], mxs.inputs[0]); L.new(b.outputs[0], mxs.inputs[1]); L.new(tr.outputs[0], mxs.inputs[2]); L.new(mxs.outputs[0], out.inputs["Surface"])
    return m

def build_flamingo(cl, name="fl", height=1.3):
    """The sculpted flamingo (CC BY, muppe5), 1.3 m tall, feet at the origin, beak toward -y. Rigged here: a root, a
    neck chain (NECK_N bones) and a head; weights computed from each vertex's place along the neck (so the neck bends,
    dips, and bulges when she swallows)."""
    ms, root = imp(A("flamingo.glb"), cl)
    mn, mx = bounds(ms); s = height / (mx.z - mn.z)
    body = ms[0] if len(ms[0].data.vertices) > len(ms[-1].data.vertices) else ms[-1]
    # one mesh, model units -> metres, feet on z=0
    for o in ms:
        o.parent = None; o.data.transform(Matrix.Translation(V((-(mn.x + mx.x) / 2 * s, 0, -mn.z * s))) @ Matrix.Scale(s, 4))
    bpy.ops.object.select_all(action="DESELECT")
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = body; bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = name
    bpy.data.objects.remove(root, do_unlink=True)
    src = ob.data.materials[0]; fm = flamingo_mat(src)
    for i, m_ in enumerate(ob.data.materials):
        if m_ is src: ob.data.materials[i] = fm
    me = ob.data; P = [v.co.copy() for v in me.vertices]
    # neck centreline from slices: neck = vertices in front of the body (y < y_neck) above the body top
    zs = [p.z for p in P]; zb, zt = min(zs), max(zs)
    head_z = zt - 0.2 * (zt - zb) * 0.55   # head + beak: the top ~11 %
    neck_pts = [p for p in P if p.y < -0.05 and p.z > 0.62 * height]
    base_z = 0.68 * height
    # centreline: average x,y of neck vertices per z band
    chain = []
    for i in range(NECK_N + 1):
        z = lerp(base_z, head_z, i / NECK_N); band = [p for p in neck_pts if abs(p.z - z) < 0.03]
        if not band: band = [p for p in P if abs(p.z - z) < 0.03]
        c = sum(band, V((0, 0, 0))) / len(band); chain.append(V((c.x, c.y, z)))
    beak = min(P, key=lambda p: p.y + 0.0 * p.z); headc = sum([p for p in P if p.z > head_z], V((0, 0, 0))) / max(1, len([p for p in P if p.z > head_z]))
    arm = bpy.data.armatures.new(name + "_rig"); ao = bpy.data.objects.new(name + "_rig", arm); cl.objects.link(ao)
    bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.edit_bones; r = eb.new("root"); r.head = V((0, 0.1, 0.0)); r.tail = V((0, 0.1, 0.25))
    bod = eb.new("body"); bod.head = V((0, 0.12, 0.55 * height)); bod.tail = chain[0]; bod.parent = r
    prev = bod
    for i in range(NECK_N):
        b_ = eb.new(f"neck{i}"); b_.head = chain[i]; b_.tail = chain[i + 1]; b_.parent = prev; b_.use_connect = i > 0; prev = b_
    hd = eb.new("head"); hd.head = chain[-1]; hd.tail = V((chain[-1].x, beak.y, beak.z)); hd.parent = prev; hd.use_connect = True
    bpy.ops.object.mode_set(mode="OBJECT")
    # weights: below the neck base -> body (legs -> root); along the neck -> the two nearest neck bones; above -> head
    gs = {n: ob.vertex_groups.new(name=n) for n in ["root", "body", "head"] + [f"neck{i}" for i in range(NECK_N)]}
    for v in me.vertices:
        p = v.co
        if p.z < 0.5 * height and p.y > -0.3 and p.z < 0.45 * height: gs["root"].add([v.index], 1.0, "REPLACE"); continue
        if p.z >= head_z - 0.01 and p.y < 0.05: gs["head"].add([v.index], 1.0, "REPLACE"); continue
        if p.z < base_z or p.y > 0.02: gs["body"].add([v.index], 1.0, "REPLACE"); continue
        u = clamp((p.z - base_z) / (head_z - base_z)) * NECK_N - 0.5; i0 = int(math.floor(u)); f = u - i0
        for i_, w_ in ((i0, 1 - f), (i0 + 1, f)):
            nm = "body" if i_ < 0 else "head" if i_ >= NECK_N else f"neck{i_}"
            if w_ > 0: gs[nm].add([v.index], w_, "ADD")
    ob.parent = ao; mo = ob.modifiers.new("rig", "ARMATURE"); mo.object = ao
    FL[name] = dict(ob=ob, rig=ao, mat=fm, chain=chain, height=height, head_z=head_z, beak=beak)
    return ao, ob
def fl_pose(name, dip=0.0, look=0.0, gulp=-1.0, gulp_r=0.0, gape=0.0, sway_t=0.0, tilt=0.0):
    """dip 0..1: neck bows forward/down to the water (head to the ground at 1); look: head yaw (rad); gulp: 0..1 position
    of a swallowed lump travelling down the neck (−1 = none), gulp_r: its radius scale; tilt: head roll (rad)."""
    R = FL[name]["rig"]; pb = R.pose.bones
    for b in pb: b.rotation_mode = "XYZ"; b.rotation_euler = (0, 0, 0); b.scale = (1, 1, 1)
    br = 0.012 * math.sin(sway_t * 1.7)   # breathing / balance
    # feeding: the body tips forward, the neck unfolds its S (bones lengthen) and bows to the ground, the head hangs
    # upside down with the beak at the grass (fitted so dip = 1 puts the beak tip ~3 cm above the lawn)
    pb["body"].rotation_euler = (dip * 0.5 + br, 0, 0)
    for i in range(NECK_N):
        pb[f"neck{i}"].rotation_euler = ((1.5 if i == 0 else 0.2) * dip + 0.02 * math.sin(sway_t * 1.3 + i), look / NECK_N, 0)
        k = 0.0
        if gulp >= 0:
            d = abs((1 - gulp) * (NECK_N - 1) - i); k = math.exp(-d * d * 1.6) * gulp_r
        pb[f"neck{i}"].scale = (1 + k, 1 + 1.6 * dip, 1 + k)
    pb["head"].rotation_euler = (dip * 0.5 + 0.08 * gape, look * 0.5, tilt)

# ================================================================ sets
FX = {}
CLIPS = {}
PINK = (0.95, 0.22, 0.42)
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

def build_yard():
    """A sunny backyard (the reference's look): lawn, pastel houses, a white picket fence, a pool, palms, shrubs, the
    warning sign, a heap of blueberries at her feet. She stands at the origin facing -x (screen left), the camera south."""
    cl = coll("yard"); g = random.Random(5)
    lawn = M.pbr("yard_lawn", "leafy_grass", scale=0.7, bump=0.35, rough_mul=2.2, tint=(0.75, 1.15, 0.5))
    def hz(x, y): return 0.015 * noise.noise(V((x * 0.4, y * 0.4, 3)))
    M.move_to(M.grid("yard_ground", -40, 40, -30, 45, 0.25, hz, lawn, keep=lambda x, y: not (-4.6 < x < -0.9 and 1.3 < y < 5.1)), cl)
    # grass clumps (Poly Haven, CC0) instanced over the lawn near the camera: real blades, not a flat texture
    gr = ph_model("grass_bermuda_01", cl); gr.hide_render = True; recolor(gr, (1.25, 1.45, 1.0))
    gm = ph_model("grass_medium_02", cl); gm.hide_render = True
    P, R, S = [], [], []
    # a real lawn near the action: tufts of tapered, curved blades (built here), instanced densely, with a colour that
    # runs dark at the root to light at the tip and drifts across the lawn (noise in world space)
    vs, fs = [], []; tg = random.Random(3)
    for k in range(16):
        a0 = tg.uniform(0, 6.283); r0 = tg.uniform(0, 0.018); hgt = tg.uniform(0.045, 0.085); lean = tg.uniform(0.15, 0.55); w0 = tg.uniform(0.0025, 0.0038)
        ca, sa = math.cos(a0), math.sin(a0); bx, by = r0 * ca, r0 * sa; n0 = len(vs)
        for j in range(5):
            u = j / 4; w = w0 * (1 - u) + 0.0002; dx = lean * hgt * u * u
            px, py, pz = bx + ca * dx, by + sa * dx, hgt * u - 0.25 * lean * hgt * u * u
            vs += [V((px - sa * w, py + ca * w, pz)), V((px + sa * w, py - ca * w, pz))]
        for j in range(4): fs.append((n0 + 2 * j, n0 + 2 * j + 1, n0 + 2 * j + 3, n0 + 2 * j + 2))
    gm_ = bpy.data.materials.new("blade_m"); gm_.use_nodes = True; N = gm_.node_tree.nodes; L = gm_.node_tree.links; b = N["Principled BSDF"]
    tc_ = N.new("ShaderNodeTexCoord"); sx_ = N.new("ShaderNodeSeparateXYZ"); L.new(tc_.outputs["Object"], sx_.inputs[0])
    hz_ = N.new("ShaderNodeMapRange"); hz_.inputs["From Min"].default_value = 0.0; hz_.inputs["From Max"].default_value = 0.08; L.new(sx_.outputs[2], hz_.inputs["Value"])
    cr = N.new("ShaderNodeValToRGB"); E_ = cr.color_ramp.elements; E_[0].color = (0.04, 0.12, 0.015, 1); E_[1].color = (0.36, 0.66, 0.12, 1); L.new(hz_.outputs[0], cr.inputs["Fac"])
    nz_ = N.new("ShaderNodeTexNoise"); nz_.inputs["Scale"].default_value = 0.6; L.new(tc_.outputs["Generated"], nz_.inputs["Vector"])
    nzw = N.new("ShaderNodeTexNoise"); nzw.inputs["Scale"].default_value = 0.8
    gp = N.new("ShaderNodeNewGeometry"); L.new(gp.outputs["Position"], nzw.inputs["Vector"])
    vr = N.new("ShaderNodeValToRGB"); vr.color_ramp.elements[0].color = (0.75, 0.8, 0.55, 1); vr.color_ramp.elements[1].color = (1.15, 1.1, 0.9, 1); L.new(nzw.outputs["Fac"], vr.inputs["Fac"])
    mm_ = N.new("ShaderNodeMix"); mm_.data_type = "RGBA"; mm_.blend_type = "MULTIPLY"; mm_.inputs["Factor"].default_value = 1.0
    L.new(cr.outputs["Color"], mm_.inputs["A"]); L.new(vr.outputs["Color"], mm_.inputs["B"]); L.new(mm_.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.5; b.inputs["Subsurface Weight"].default_value = 0.0
    tuft = M.mesh_obj("tuft", vs, fs, gm_, smooth=True, coll=cl)
    P, R, S = [], [], []
    for i in range(110000):
        x = g.uniform(-6, 6); y = g.uniform(-4.5, 6.8)
        if -4.85 < x < -0.65 and 1.05 < y < 5.35: continue   # the pool + its coping
        if 1.0 < x < 1.9 and 1.7 < y < 2.1: continue
        P.append((x, y, hz(x, y) - 0.004)); R.append((g.uniform(-0.08, 0.08), g.uniform(-0.08, 0.08), g.uniform(0, 6.3))); s_ = g.uniform(0.75, 1.15); S.append((s_, s_, s_ * g.uniform(0.5, 0.8)))
    pl = M.Inst("lawn_i", tuft, len(P), cl); pl.set(P, R, S); pl = pl.o
    FX["lawn"] = pl
    P2 = [(g.uniform(-14, 14), g.uniform(7.5, 14), 0) for i in range(2500)]
    gi2 = M.Inst("grass_i2", gm, len(P2), cl); gi2.set(P2, [(0, 0, g.uniform(0, 6.3)) for _ in P2], [(0.6,) * 3] * len(P2))
    # the pool: tiled basin, white stone coping, clear blue water
    tiles = M.pbr("pool_tiles", "blue_floor_tiles_01", scale=0.5, bump=0.2)
    cope = M.pbr("pool_cope", "white_sandstone_blocks_02", scale=0.8, bump=0.3, tint=(1.0, 0.98, 0.95))
    x0, x1, y0, y1, dep = -4.6, -0.9, 1.3, 5.1, 1.2
    M.box("pool_floor", ((x0 + x1) / 2, (y0 + y1) / 2, -dep), (x1 - x0, y1 - y0, 0.1), tiles, cl)
    for (c, s3) in ((((x0 + x1) / 2, y0, -dep / 2), (x1 - x0, 0.08, dep)), (((x0 + x1) / 2, y1, -dep / 2), (x1 - x0, 0.08, dep)), ((x0, (y0 + y1) / 2, -dep / 2), (0.08, y1 - y0, dep)), ((x1, (y0 + y1) / 2, -dep / 2), (0.08, y1 - y0, dep))):
        M.box("pool_wall", c, s3, tiles, cl)
    for (c, s3) in ((((x0 + x1) / 2, y0 - 0.2, 0.03), (x1 - x0 + 0.8, 0.4, 0.08)), (((x0 + x1) / 2, y1 + 0.2, 0.03), (x1 - x0 + 0.8, 0.4, 0.08)), ((x0 - 0.2, (y0 + y1) / 2, 0.03), (0.4, y1 - y0, 0.08)), ((x1 + 0.2, (y0 + y1) / 2, 0.03), (0.4, y1 - y0, 0.08))):
        M.box("pool_cope", c, s3, cope, cl, 0.01)
    wm = bpy.data.materials.new("pool_water"); wm.use_nodes = True; N = wm.node_tree.nodes; L = wm.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.7, 0.93, 1.0, 1); b.inputs["Roughness"].default_value = 0.02; b.inputs["Transmission Weight"].default_value = 1.0; b.inputs["IOR"].default_value = 1.333
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.6; nz.inputs["Detail"].default_value = 4; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    bm_ = N.new("ShaderNodeBump"); bm_.inputs["Strength"].default_value = 0.12; L.new(nz.outputs["Fac"], bm_.inputs["Height"]); L.new(bm_.outputs["Normal"], b.inputs["Normal"])
    vol = N.new("ShaderNodeVolumeAbsorption"); vol.inputs["Color"].default_value = (0.35, 0.85, 1.0, 1); vol.inputs["Density"].default_value = 0.8; L.new(vol.outputs[0], N["Material Output"].inputs["Volume"])
    M.box("pool_water", ((x0 + x1) / 2, (y0 + y1) / 2, -0.55), (x1 - x0 - 0.02, y1 - y0 - 0.02, 0.9), wm, cl)
    # white picket fence (CC BY, repainted white) along y = 7.5
    fe = glb_one(A("fence.glb"), cl, "fence_src", 1.25, "z"); recolor(fe, (6.0, 6.0, 6.0), rough=0.5)
    fmn, fmx = bounds([fe]); fw = fmx.x - fmn.x; fe.hide_render = True
    x = -16.0
    while x < 16:
        inst_copy(fe, cl, (x + fw / 2, 7.5, 0)).hide_render = False; x += fw
    # pastel houses (CC BY suburban house, repainted mint / pink / lavender / sky) behind the fence
    ho = glb_one(A("house.glb"), cl, "house_src", 8.0, "z"); ho.hide_render = True
    for i, (hx, rgb) in enumerate(((-15.5, (0.75, 1.6, 1.25)), (-3.0, (1.75, 1.05, 1.2)), (9.5, (1.35, 1.2, 1.8)), (22.0, (1.0, 1.45, 1.75)))):
        h_ = ho.copy(); h_.data = ho.data.copy(); cl.objects.link(h_); h_.hide_render = False; recolor(h_, rgb)
        h_.location = (hx, 17.5 + (i % 2) * 1.5, 0); h_.rotation_euler = (0, 0, math.pi if i % 2 else 0)
    # palms (CC BY coconut + date palm), shrubs along the fence (CC0)
    pa = glb_one(A("palm.glb"), cl, "palm_src", 9.0, "z"); pa.hide_render = True
    dp = glb_one(A("datepalm.glb"), cl, "dpalm_src", 6.5, "z"); dp.hide_render = True
    for (x, y, src, s_) in ((-6.0, 6.2, pa, 1.0), (4.6, 9.0, pa, 1.15), (-1.8, 11.5, dp, 1.0), (8.5, 6.8, dp, 0.9), (-11, 9.5, pa, 0.95), (13, 11, pa, 1.1), (1.6, 6.6, dp, 0.75)):
        inst_copy(src, cl, (x, y, 0), g.uniform(0, 6.3), s_).hide_render = False
    sh1 = ph_model("shrub_01", cl); sh2 = ph_model("shrub_02", cl); fw_ = ph_model("flower_gazania", cl)
    for o in (sh1, sh2, fw_): o.hide_render = True
    for i in range(16):
        x = -14 + i * 1.9 + g.uniform(-0.3, 0.3); src = (sh1, sh2)[i % 2]
        inst_copy(src, cl, (x, 7.0, 0), g.uniform(0, 6.3), g.uniform(1.1, 1.6)).hide_render = False
    for i in range(60):
        inst_copy(fw_, cl, (g.uniform(-9, 9), g.uniform(6.2, 6.9), 0), g.uniform(0, 6.3), g.uniform(1.0, 1.6)).hide_render = False
    # the warning sign (our own words): a painted board on two posts, behind her to the right
    wood = M.pbr("sign_wood", "laminate_floor_02", scale=1.0, tint=(0.75, 0.55, 0.38))
    for sx in (-0.42, 0.42): M.box("sign_post", (1.45 + sx, 1.9, 0.5), (0.07, 0.07, 1.0), wood, cl, 0.005)
    sm_ = bpy.data.materials.new("sign_face"); sm_.use_nodes = True; N = sm_.node_tree.nodes; L = sm_.node_tree.links
    tx = N.new("ShaderNodeTexImage"); tx.image = sign_image(); tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["UV"], tx.inputs["Vector"])
    L.new(tx.outputs["Color"], N["Principled BSDF"].inputs["Base Color"]); N["Principled BSDF"].inputs["Roughness"].default_value = 0.55
    bd = M.rrect_plane("sign_board", 1.05, 0.62, 0.02, sm_, cl); bd.location = (1.45, 1.86, 0.98); bd.rotation_euler = (math.radians(90), 0, math.radians(-12))
    M.box("sign_back", (1.45, 1.9, 0.98), (1.08, 0.03, 0.65), wood, cl)
    bpy.data.objects["sign_back"].rotation_euler = (0, 0, math.radians(-12))
    # the flamingo (rigged), turned to face screen-left
    bcl = coll("bird"); ao, ob = build_flamingo(bcl, "fl")
    for i in range(NECK_N): ao.data.bones[f"neck{i}"].inherit_scale = "NONE"
    ao.data.bones["head"].inherit_scale = "NONE"
    ao.location = (0, 0, 0.0); ao.rotation_euler = (0, 0, FL_RZ); FX["fl"] = ao
    # her wire-cage x-ray twin (decimated copy, wireframe, deformed by the same rig) and the stomach inside her
    wc = ob.copy(); wc.data = ob.data.copy(); bcl.objects.link(wc); wc.name = "fl_wire"; wc.modifiers.clear()
    d_ = wc.modifiers.new("dec", "DECIMATE"); d_.ratio = 0.035
    a_ = wc.modifiers.new("rig", "ARMATURE"); a_.object = ao
    w_ = wc.modifiers.new("wire", "WIREFRAME"); w_.thickness = 0.0045; w_.use_replace = True
    wm_ = M.flat("wire_m", (0.02, 0.02, 0.025), rough=0.4)
    wc.data.materials.clear(); wc.data.materials.append(wm_); wc.parent = ao; FX["wire"] = wc
    h = FL["fl"]["height"]
    st = bpy.data.objects.new("stomach", None)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.0); me = bpy.data.meshes.new("stomach"); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    st = bpy.data.objects.new("stomach", me); bcl.objects.link(st); st.scale = (0.085, 0.11, 0.075)
    smm = bpy.data.materials.new("stomach_m"); smm.use_nodes = True; N = smm.node_tree.nodes; L = smm.node_tree.links; b = N["Principled BSDF"]
    lvl = vnode(smm, "lvl", 0.0); rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = (0.1, 0.2, 1.0, 1); smm["rgb"] = rgb.name
    tc = N.new("ShaderNodeTexCoord"); sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx.inputs[0])
    lv2 = N.new("ShaderNodeMath"); lv2.operation = "MULTIPLY_ADD"; lv2.inputs[1].default_value = 2.0; lv2.inputs[2].default_value = -1.0; L.new(lvl.outputs[0], lv2.inputs[0])
    lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; L.new(sx.outputs[2], lt.inputs[0]); L.new(lv2.outputs[0], lt.inputs[1])
    L.new(rgb.outputs[0], b.inputs["Base Color"]); L.new(rgb.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.2; b.inputs["Roughness"].default_value = 0.3
    gl = N.new("ShaderNodeBsdfTransparent"); gls = N.new("ShaderNodeMixShader"); L.new(lt.outputs[0], gls.inputs[0])
    gb = N.new("ShaderNodeBsdfGlass"); gb.inputs["Roughness"].default_value = 0.2; gm2 = N.new("ShaderNodeMixShader"); gm2.inputs[0].default_value = 0.25
    L.new(gl.outputs[0], gm2.inputs[1]); L.new(gb.outputs[0], gm2.inputs[2])
    L.new(gm2.outputs[0], gls.inputs[1]); L.new(b.outputs[0], gls.inputs[2]); L.new(gls.outputs[0], N["Material Output"].inputs["Surface"])
    me.materials.append(smm); FX["stomach"] = st; FX["stomach_m"] = smm
    bpy.context.view_layer.update(); pb = ao.pose.bones["body"]; mw = st.matrix_world.copy()
    st.parent = ao; st.parent_type = "BONE"; st.parent_bone = "body"
    st.matrix_world = ao.matrix_world @ Matrix.Translation(V((0, 0.0, 0.7))) @ Matrix.Diagonal((0.085, 0.12, 0.075, 1))
    # the blueberry heap where her beak reaches the lawn (pose her bent down to find it)
    fl_pose("fl", dip=1.0); bpy.context.view_layer.update(); tip = beak_tip(); fl_pose("fl")
    FX["heap"] = V((tip.x - 0.03, tip.y - 0.02, 0.0))
    bmat = blueberry_mat(); berry = blueberry_mesh(cl, bmat, r=0.009); berry.hide_render = True; FX["berry_src"] = berry
    pts = []; c = FX["heap"]
    for i in range(4000):
        a = g.uniform(0, 6.283); d = 0.13 * math.sqrt(g.random()); zmax = 0.085 * (1 - (d / 0.13) ** 2) ** 0.8
        p = V((c.x + d * math.cos(a), c.y + d * math.sin(a), 0.009 + g.random() * zmax))
        if all((p - q).length > 0.0172 for q in pts): pts.append(p)
        if len(pts) >= 220: break
    pts.sort(key=lambda p: -p.z)   # she eats from the top of the heap
    FX["berries"] = []
    for p in pts:
        b_ = berry.copy(); b_.hide_render = False; cl.objects.link(b_); b_.location = p; b_.rotation_euler = (g.uniform(-0.6, 0.6), g.uniform(-0.6, 0.6), g.uniform(0, 6.3))
        s_ = g.uniform(0.85, 1.12); b_.scale = (s_,) * 3; FX["berries"].append(b_)
    # berries in transit (the x-ray: down the neck into the stomach)
    FX["transit"] = []
    for i in range(12):
        b_ = berry.copy(); bcl.objects.link(b_); b_.hide_render = True; FX["transit"].append(b_)
    # the sun matching the sky
    sun = bpy.data.objects.new("yard_sun", bpy.data.lights.new("yard_sun", "SUN")); cl.objects.link(sun); sun.data.energy = 4.2; sun.data.angle = math.radians(1.0)
    sun.data.color = (1.0, 0.96, 0.9); sun.rotation_euler = Euler((math.radians(42), 0, math.radians(-30))); FX["yard_sun"] = sun
FL_RZ = math.radians(-72)

def build_keeper():
    """The keeper: a Rocketbox man (MIT) in a pith helmet (CC BY scan) with a metal bucket (CC BY) in his hand."""
    cl = coll("keeper"); import glob as _g
    nm = "Male_Adult_08"; col = _g.glob(A("rb", nm, "*_body_color.jpg"))
    prefix = os.path.basename(col[0]).split("_body")[0]
    arm, body = M.avatar(nm, nm, prefix, "keeper", (-1.15, 0.45, 0.0), 160)
    M.move_to(arm, cl); M.move_to(body, cl); FX["keeper"] = arm; FX["keeper_p0"] = arm.location.copy(); FX["keeper_rz"] = arm.rotation_euler.z
    for nm_ in ("m_idle_breathe_01", "m_idle_look_around_01"): load_clip(nm_)
    eval_action(arm, "m_idle_breathe_01", 1); bpy.context.view_layer.update()
    hp = arm.matrix_world @ arm.pose.bones["Bip01 Head"].head
    hm = glb_one(A("helmet.glb"), cl, "helmet_full", 1.0, "z")
    mn, mx = bounds([hm]); cut = mn.z + 0.66 * (mx.z - mn.z)
    hat = part_copy(hm, lambda p: p.z > cut, "pith_helmet", cl); bpy.data.objects.remove(hm, do_unlink=True)
    for i, m_ in enumerate(hat.data.materials): pass
    mn, mx = bounds([hat]); s_ = 0.34 / max(mx.x - mn.x, mx.y - mn.y)
    hat.data.transform(Matrix.Scale(s_, 4) @ Matrix.Translation(-V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))))
    hat.location = hp + V((0, 0, 0.075)); bpy.context.view_layer.update(); mw = hat.matrix_world.copy()
    hat.parent = arm; hat.parent_type = "BONE"; hat.parent_bone = "Bip01 Head"; hat.matrix_world = mw; FX["hat"] = hat
    bu = glb_one(A("bucket.glb"), cl, "bucket", 0.3, "z"); bpy.context.view_layer.update()
    hd = arm.matrix_world @ arm.pose.bones["Bip01 R Hand"].tail
    bu.location = hd + V((0, 0, -0.33)); bpy.context.view_layer.update(); mw = bu.matrix_world.copy()
    bu.parent = arm; bu.parent_type = "BONE"; bu.parent_bone = "Bip01 R Hand"; bu.matrix_world = mw; FX["bucket"] = bu
    # the egg-sized Tsar Bombas he brought, in a wooden bowl on the lawn (right of her)
    bo, broot = imp(A("tsar.glb"), cl); FX["bomb_objs"] = bo
    for o in bo: o.hide_render = True
    bowl, br2 = imp(A("bowl.glb"), cl); bowl.sort(key=lambda o: -len(o.data.vertices)); mn, mx = bounds(bowl)
    for o in bowl:
        omn, omx = bounds([o])
        if (omx - omn).length < 0.8 * (mx - mn).length: bpy.data.objects.remove(o, do_unlink=True)
    bowl = list(br2.children); mn, mx = bounds(bowl); s_ = 0.36 / max(mx.x - mn.x, mx.y - mn.y)
    br2.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(bowl)
    BW_ = V((FX["heap"].x, FX["heap"].y, 0.0)); br2.location = BW_ - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); bpy.context.view_layer.update()
    mn, mx = bounds(bowl); top = mx.z
    FX["minis"] = []
    for k, (dx, dy, rz) in enumerate(((-0.06, 0.03, 0.4), (0.07, 0.04, -0.6), (0.0, -0.06, 1.2), (-0.04, -0.02, 2.2))):
        root = bpy.data.objects.new(f"mini{k}", None); cl.objects.link(root)
        for o in bo:
            c = o.copy(); c.data = o.data; cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy(); c.parent = root; c.matrix_parent_inverse = Matrix(); c.hide_render = False
        bpy.context.view_layer.update(); kids = list(root.children); bmn, bmx = bounds(kids); L_ = max(bmx - bmn)
        for c in kids: c.matrix_world = Matrix.Scale(0.15 / L_, 4) @ Matrix.Translation(-(bmn + bmx) / 2) @ c.matrix_world
        p = BW_ + V((dx, dy, top - 0.045 + 0.02 * k)); root.location = p; root.rotation_euler = (0.15 * k, 0.1, rz); FX["minis"].append((root, p.copy()))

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
    mx_ = N.new("ShaderNodeMath"); mx_.operation = "MAXIMUM"; L.new(gridline(sx.outputs[0]), mx_.inputs[0]); L.new(gridline(sx.outputs[1]), mx_.inputs[1])
    mc = N.new("ShaderNodeMix"); mc.data_type = "RGBA"; L.new(mx_.outputs[0], mc.inputs["Factor"]); mc.inputs["A"].default_value = (0.05, 0.55, 0.75, 1); mc.inputs["B"].default_value = (0.85, 0.97, 1.0, 1)
    L.new(mc.outputs["Result"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.25; b.inputs["Coat Weight"].default_value = 0.6
    es = N.new("ShaderNodeMath"); es.operation = "MULTIPLY"; es.inputs[1].default_value = 0.6; L.new(mx_.outputs[0], es.inputs[0]); L.new(mc.outputs["Result"], b.inputs["Emission Color"]); L.new(es.outputs[0], b.inputs["Emission Strength"])
    fl_ = M.box("studio_floor", S + V((0, 0, -0.05)), (200, 200, 0.1), fm, cl)
    # pedestal: white satin drum with a pink band and a pink lip (lathe), radius 1 unit (scaled per shot)
    wh = M.flat("ped_white", (0.92, 0.9, 0.92), rough=0.35); pk = M.flat("ped_pink", (0.95, 0.45, 0.6), rough=0.35)
    ped = bpy.data.objects.new("pedestal", None); cl.objects.link(ped)
    parts = [M.lathe("ped_base", [(0.0, 0.0), (1.08, 0.0), (1.1, 0.04), (1.1, 0.2), (1.08, 0.24), (0.0, 0.24)], wh, cl),
             M.lathe("ped_band", [(0.0, 0.24), (1.02, 0.24), (1.03, 0.27), (1.03, 0.43), (1.02, 0.46), (0.0, 0.46)], pk, cl),
             M.lathe("ped_top", [(0.0, 0.46), (1.0, 0.46), (1.02, 0.5), (1.02, 0.66), (1.0, 0.7), (0.0, 0.7)], wh, cl)]
    for o in parts: o.parent = ped
    ped.location = S; FX["ped"] = ped
    for (loc, tgt, sz, pw) in ((S + V((-3, -4, 5)), S, 4, 1100), (S + V((4, -3, 4)), S, 3, 500), (S + V((0, 4, 5)), S, 4, 450)):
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
    FX["chick_body"] = body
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
STUDIO = V((0, 400, 0))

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
    L.new(cr.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.7; b.inputs["Subsurface Weight"].default_value = 0.15; b.inputs["Subsurface Radius"].default_value = (0.003, 0.003, 0.003)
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

def build_hero():
    """TSAR FLAMBOMBA: the real Tsar Bomba (CC BY) at 1.9 m, pink, on her legs, her neck rising from its nose.
    Lives in the yard where she stood (shown after the puff)."""
    cl = coll("hero"); fl = FL["fl"]; h = fl["height"]; src = fl["ob"]; bo = FX["bomb_objs"]
    hroot = bpy.data.objects.new("flambomba", None); cl.objects.link(hroot)
    for o in bo:
        c = o.copy(); c.data = o.data.copy(); cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy()
        for i, m_ in enumerate(c.data.materials):
            mm = m_.copy(); tint_mul(mm, (1.0, 0.36, 0.55), by_lum=False); c.data.materials[i] = mm
        c.parent = hroot; c.matrix_parent_inverse = Matrix(); c.hide_render = False
    bpy.context.view_layer.update(); kids = list(hroot.children); mn, mx = bounds(kids); L_ = max(mx - mn)
    long_y = (mx.y - mn.y) >= (mx.x - mn.x)
    R_ = Matrix.Identity(4) if long_y else Matrix.Rotation(math.pi / 2, 4, "Z")
    for c in kids: c.matrix_world = Matrix.Translation(V((0, 0, 0.98))) @ R_ @ Matrix.Scale(1.9 / L_, 4) @ Matrix.Translation(-(mn + mx) / 2) @ c.matrix_world
    bpy.context.view_layer.update(); mn, mx = bounds(kids)
    legs = part_copy(src, lambda p: p.z < 0.47 * h, "fb_legs", cl); legs.parent = hroot; legs.location = (0, 0.12, 0.08); legs.scale = (1.0, 1.0, 1.25)
    neck = part_copy(src, lambda p: p.z > 0.6 * h and p.y < 0.05, "fb_neck", cl); neck.parent = hroot
    neck.location = V((0, mn.y + 0.32, 0.98 + 0.12)) - V((0, fl["chain"][0].y, 0.6 * h))
    hroot.rotation_euler = (0, 0, FL_RZ); FX["hero"] = hroot
    # the puff: pink smoke balls + a burst of loose feathers
    dm = bpy.data.materials.new("puff"); dm.use_nodes = True; N = dm.node_tree.nodes; L = dm.node_tree.links; N.remove(N["Principled BSDF"])
    pv = N.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = (1.0, 0.72, 0.82, 1); vv = vnode(dm, "val", 0.0)
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.5; nz.inputs["Detail"].default_value = 6; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc.outputs["Object"], ln.inputs[0])
    fo = N.new("ShaderNodeMapRange"); fo.inputs["From Min"].default_value = 1.0; fo.inputs["From Max"].default_value = 0.45; fo.interpolation_type = "SMOOTHSTEP"; L.new(ln.outputs["Value"], fo.inputs["Value"])
    nn = N.new("ShaderNodeMapRange"); nn.inputs["From Min"].default_value = 0.4; nn.inputs["From Max"].default_value = 0.6; L.new(nz.outputs["Fac"], nn.inputs["Value"])
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(fo.outputs[0], m1.inputs[0]); L.new(nn.outputs[0], m1.inputs[1])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; L.new(m1.outputs[0], m2.inputs[0]); L.new(vv.outputs[0], m2.inputs[1])
    L.new(m2.outputs[0], pv.inputs["Density"]); L.new(pv.outputs[0], N["Material Output"].inputs["Volume"])
    pv.inputs["Emission Color"].default_value = (1.0, 0.45, 0.65, 1); pv.inputs["Emission Strength"].default_value = 0.35; pv.inputs["Anisotropy"].default_value = 0.3
    FX["puff_m"] = dm; FX["puffs"] = []
    g = random.Random(12)
    for i in range(9):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0); me = bpy.data.meshes.new("puff"); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(f"puff{i}", me); cl.objects.link(o); me.materials.append(dm); o.hide_render = True
        a = 2 * math.pi * i / 9; FX["puffs"].append((o, V((0.55 * math.cos(a), 0.4 * math.sin(a), 0.5 + 0.35 * g.random())), g.uniform(0.35, 0.55)))
    # feathers: a curved vane (tapered strip) with a rachis line, pink, instanced
    vs, fs = [], []
    for j in range(9):
        u = j / 8; w = 0.012 * math.sin(math.pi * min(1, u * 1.15)) + 0.001; y = 0.07 * u; z = 0.006 * math.sin(math.pi * u)
        vs += [V((-w, y, z)), V((0, y, z + 0.001)), V((w, y, z))]
    for j in range(8): fs += [(3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4)]
    fm = M.flat("feather_m", (1.0, 0.45, 0.6), rough=0.6); fb = fm.node_tree.nodes["Principled BSDF"]
    if "Sheen Weight" in fb.inputs: fb.inputs["Sheen Weight"].default_value = 0.8
    fe = M.mesh_obj("feather", vs, fs, fm, smooth=True, coll=cl); fe.hide_render = True
    FX["feathers"] = M.Inst("feathers_i", fe, 160, cl); FX["feather_v"] = [(V((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-0.2, 1.4))).normalized() * g.uniform(1.0, 2.6), V((g.uniform(0, 6), g.uniform(0, 6), g.uniform(0, 6))), g.uniform(-6, 6)) for _ in range(160)]
    # rocket smoke under her at lift-off (grey volume balls), reusing the puff material colour per shot
    sm2 = dm.copy(); sm2.node_tree.nodes["Principled Volume"].inputs["Color"].default_value = (0.85, 0.82, 0.8, 1); FX["smoke_m"] = sm2; FX["smokes"] = []
    for i in range(10):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0); me = bpy.data.meshes.new("smoke"); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(f"smoke{i}", me); cl.objects.link(o); me.materials.append(sm2); o.hide_render = True; FX["smokes"].append(o)
    fl_ = bpy.data.lights.new("morph_flash", "POINT"); fl_.color = (1.0, 0.6, 0.75); fl_.shadow_soft_size = 0.5
    flo = bpy.data.objects.new("morph_flash", fl_); cl.objects.link(flo); flo.location = (0, 0, 1.0); FX["morph_flash"] = fl_

def build_world():
    """One world for all sets: the city's physical sky (flight, park), the sunny HDRI (yard), the studio gradient."""
    w = bpy.context.scene.world; nt = w.node_tree; N = nt.nodes; L = nt.links
    out = [n for n in N if n.type == "OUTPUT_WORLD"][0]; city = out.inputs["Surface"].links[0].from_socket
    et = N.new("ShaderNodeTexEnvironment"); et.image = bpy.data.images.load(A("hdri", "sunny.exr")); mp = N.new("ShaderNodeMapping"); tc = N.new("ShaderNodeTexCoord")
    L.new(tc.outputs["Generated"], mp.inputs["Vector"]); L.new(mp.outputs[0], et.inputs["Vector"]); mp.inputs["Rotation"].default_value = (0, 0, math.radians(150))
    by = N.new("ShaderNodeBackground"); L.new(et.outputs["Color"], by.inputs["Color"]); by.inputs["Strength"].default_value = 1.0
    # studio: camera-ray height -> cyan at the horizon to pink above
    sx = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sx.inputs[0])
    cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements; E[0].position = 0.0; E[0].color = (0.25, 0.85, 0.95, 1); E[1].position = 0.45; E[1].color = (1.0, 0.62, 0.8, 1)
    e = E.new(0.12); e.color = (0.45, 0.88, 0.95, 1); L.new(sx.outputs[2], cr.inputs["Fac"])
    bs = N.new("ShaderNodeBackground"); L.new(cr.outputs["Color"], bs.inputs["Color"]); bs.inputs["Strength"].default_value = 1.0
    m1 = N.new("ShaderNodeMixShader"); L.new(city, m1.inputs[1]); L.new(by.outputs[0], m1.inputs[2])
    m2 = N.new("ShaderNodeMixShader"); L.new(m1.outputs[0], m2.inputs[1]); L.new(bs.outputs[0], m2.inputs[2]); L.new(m2.outputs[0], out.inputs["Surface"])
    FX["wmix"] = (m1, m2); FX["w_yard"] = by
def world_mode(mode):
    m1, m2 = FX["wmix"]; m1.inputs[0].default_value = 1.0 if mode == "yard" else 0.0; m2.inputs[0].default_value = 1.0 if mode == "studio" else 0.0

def blueberry_mat():
    """Highbush blueberry: deep blue-black skin under a pale waxy bloom (rough, bluish-white), slight sheen."""
    m = bpy.data.materials.new("blueberry"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 260; nz.inputs["Detail"].default_value = 4; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    cr = N.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = 0.42; cr.color_ramp.elements[0].color = (0.035, 0.05, 0.16, 1); cr.color_ramp.elements[1].position = 0.7; cr.color_ramp.elements[1].color = (0.34, 0.4, 0.62, 1)
    L.new(nz.outputs["Fac"], cr.inputs["Fac"]); L.new(cr.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.55
    if "Sheen Weight" in b.inputs: b.inputs["Sheen Weight"].default_value = 0.8; b.inputs["Sheen Tint"].default_value = (0.7, 0.75, 1.0, 1)
    bm = N.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = 0.15; L.new(nz.outputs["Fac"], bm.inputs["Height"]); L.new(bm.outputs["Normal"], b.inputs["Normal"])
    return m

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

def paint(name, rgb, metal=0.6, rough=0.22, coat=1.0):
    m = M.flat(name, rgb, rough=rough, metal=metal); b = m.node_tree.nodes["Principled BSDF"]
    if "Coat Weight" in b.inputs: b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.03
    return m

def build_flight():
    """The flying flamingo: a rigged stork in flight (CC BY, wing-beat clip) recoloured: pink body, black flight feathers,
    neck forward, legs trailing — the way flamingos really fly."""
    cl = coll("flight"); new, root = imp(A("stork.glb"), cl, keep_anim=True)
    for o in new:
        if o.type == "MESH":
            for m_ in o.data.materials:
                if m_ and not m_.get("pinked"): tint_mul(m_, (1.0, 0.38, 0.52)); m_["pinked"] = 1
    bpy.context.view_layer.update(); ms = [o for o in new if o.type == "MESH"]; mn, mx = bounds(ms)
    root.scale = (1.5 / max(mx.x - mn.x, mx.y - mn.y),) * 3; FX["bird"] = root; FX["bird_objs"] = new
    bpy.context.view_layer.update(); mn, mx = bounds(ms); FX["bird_c"] = (mn + mx) / 2 - root.location
    # the pink Tsar Bomba it drops (a 3 m copy) + its parachute (the real one had a 1,600 m² chute)
    bo = FX["bomb_objs"]; br = bpy.data.objects.new("dropbomb", None); cl.objects.link(br)
    for o in bo:
        c = o.copy(); c.data = o.data.copy(); cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy()
        for i, m_ in enumerate(c.data.materials):
            mm = m_.copy(); tint_mul(mm, (1.0, 0.36, 0.55), by_lum=False); c.data.materials[i] = mm
        c.parent = br; c.matrix_parent_inverse = Matrix(); c.hide_render = False
    bpy.context.view_layer.update(); kids = list(br.children); mn, mx = bounds(kids); L_ = max(mx - mn)
    for c in kids: c.matrix_world = Matrix.Scale(3.0 / L_, 4) @ Matrix.Translation(-(mn + mx) / 2) @ c.matrix_world
    FX["drop"] = br
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=16, radius=1.0)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.25], context="VERTS")
    me = bpy.data.meshes.new("chute"); bm.to_mesh(me); bm.free(); ch = bpy.data.objects.new("chute", me); cl.objects.link(ch)
    cm = M.flat("chute_m", (0.95, 0.5, 0.2), rough=0.7); cb = cm.node_tree.nodes["Principled BSDF"]; cb.inputs["Transmission Weight"].default_value = 0.0
    me.materials.append(cm); ch.modifiers.new("s", "SOLIDIFY").thickness = 0.02
    for p in me.polygons: p.use_smooth = True
    FX["chute"] = ch


def build_crowd():
    """Alamo Square, San Francisco (real place, the city's terrain height): ten Rocketbox people on the lawn."""
    cl = coll("park"); PX, PY = -2824.0, -1061.0; z0 = M.GZ(PX, PY); FX["park"] = V((PX, PY, z0))
    gm = M.pbr("lawn", "leafy_grass", scale=0.6, bump=0.3, rough_mul=2.5, tint=(0.75, 0.95, 0.6))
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


def boom_mat(name, rgb_smoke=(0.82, 0.76, 0.7), noise_s=1.6):
    """Nuclear cloud volume: noisy density inside a unit shape, glowing from 'heat' (orange-white) to dirty grey smoke."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.remove(N["Principled BSDF"])
    pv = N.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = (*rgb_smoke, 1); pv.inputs["Anisotropy"].default_value = 0.3
    den = vnode(m, "den", 1.0); heat = vnode(m, "heat", 0.0)
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = noise_s; nz.inputs["Detail"].default_value = 10; nz.inputs["Roughness"].default_value = 0.7
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc.outputs["Object"], ln.inputs[0])
    fo = N.new("ShaderNodeMapRange"); fo.inputs["From Min"].default_value = 1.0; fo.inputs["From Max"].default_value = 0.55; fo.interpolation_type = "SMOOTHSTEP"; L.new(ln.outputs["Value"], fo.inputs["Value"])
    nn = N.new("ShaderNodeMapRange"); nn.inputs["From Min"].default_value = 0.44; nn.inputs["From Max"].default_value = 0.56; L.new(nz.outputs["Fac"], nn.inputs["Value"])
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(fo.outputs[0], m1.inputs[0]); L.new(nn.outputs[0], m1.inputs[1])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; L.new(m1.outputs[0], m2.inputs[0]); L.new(den.outputs[0], m2.inputs[1])
    L.new(m2.outputs[0], pv.inputs["Density"])
    pv.inputs["Emission Color"].default_value = (1.0, 0.45, 0.12, 1)
    # the glow sits low and inside (lit from the fire under it), the top rolls over as pale lit smoke
    sx_ = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sx_.inputs[0])
    und = N.new("ShaderNodeMapRange"); und.inputs["From Min"].default_value = -0.7; und.inputs["From Max"].default_value = 0.8; und.inputs["To Min"].default_value = 1.0; und.inputs["To Max"].default_value = 0.12; L.new(sx_.outputs[2], und.inputs["Value"])
    core = N.new("ShaderNodeMapRange"); core.inputs["From Min"].default_value = 0.9; core.inputs["From Max"].default_value = 0.2; core.inputs["To Min"].default_value = 0.2; core.inputs["To Max"].default_value = 1.6; L.new(ln.outputs["Value"], core.inputs["Value"])
    uc = N.new("ShaderNodeMath"); uc.operation = "MULTIPLY"; L.new(und.outputs[0], uc.inputs[0]); L.new(core.outputs[0], uc.inputs[1])
    m3a = N.new("ShaderNodeMath"); m3a.operation = "MULTIPLY"; L.new(m1.outputs[0], m3a.inputs[0]); L.new(uc.outputs[0], m3a.inputs[1])
    m3 = N.new("ShaderNodeMath"); m3.operation = "MULTIPLY"; L.new(m3a.outputs[0], m3.inputs[0]); L.new(heat.outputs[0], m3.inputs[1])
    m4 = N.new("ShaderNodeMath"); m4.operation = "MULTIPLY"; m4.inputs[1].default_value = 0.004; L.new(m3.outputs[0], m4.inputs[0]); m3 = m4; L.new(m3.outputs[0], pv.inputs["Emission Strength"])
    L.new(pv.outputs[0], N["Material Output"].inputs["Volume"]); return m

def build_boom():
    cl = coll("boom"); z0 = M.GZ(0, 0); FX["gz0"] = z0
    def vol_obj(name, mesh_fn, mat):
        bm = bmesh.new(); mesh_fn(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat); return o
    FX["ball"] = vol_obj("fireball", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("ball_m", noise_s=4.5))
    FX["stem"] = vol_obj("stem", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("stem_m", noise_s=2.2))
    FX["cap"] = vol_obj("cap", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("cap_m", noise_s=3.0))
    FX["skirt"] = vol_obj("skirt", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("skirt_m", (0.6, 0.55, 0.5), noise_s=6.0))
    fl_ = bpy.data.objects.new("flashlight", bpy.data.lights.new("flashlight", "POINT")); cl.objects.link(fl_); fl_.data.shadow_soft_size = 500; fl_.data.color = (1.0, 0.8, 0.6)
    FX["flash"] = fl_

def boom_state(t, tb):
    """tb = detonation time. Real-scale timing compressed ~40x: fireball, rising stem, cap rolling over, ground skirt."""
    u = t - tb; z0 = FX["gz0"]; k = sm(clamp(u / 6.0))
    for n in ("ball", "stem", "cap", "skirt"): FX[n].hide_render = u < 0
    FX["flash"].data.energy = 0 if u < 0 else 3e11 * math.exp(-u * 4.0)
    if u < 0: return
    R = 250 + 650 * sm(clamp(u / 1.2)); rise = 2600 * k
    b = FX["ball"]; b.location = (0, 0, z0 + R * 0.6 + rise); b.scale = (R, R, R * 0.85)
    setv(b.data.materials[0], "den", 0.04 * (1 - 0.5 * k)); setv(b.data.materials[0], "heat", 14 * math.exp(-u * 1.0) + 2.0)
    cp = FX["cap"]; cr = R * (1 + 1.4 * k); cp.location = (0, 0, z0 + rise + R * 0.9); cp.scale = (cr, cr, cr * 0.55)
    setv(cp.data.materials[0], "den", 0.022 * k); setv(cp.data.materials[0], "heat", 4.0 * math.exp(-u * 0.35) + 1.2)
    st = FX["stem"]; sh = (rise + R) / 2; st.location = (0, 0, z0 + sh * 0.95); st.scale = (R * 0.3 * (0.6 + 0.4 * k), R * 0.3 * (0.6 + 0.4 * k), max(1.0, sh))
    setv(st.data.materials[0], "den", 0.025 * sm(clamp((u - 0.5) / 2))); setv(st.data.materials[0], "heat", 2.5 * math.exp(-u * 0.4) + 0.6)
    sk = FX["skirt"]; sr = 400 + 2200 * sm(clamp(u / 4)); sk.location = (0, 0, z0); sk.scale = (sr, sr, 150 + 150 * k)
    setv(sk.data.materials[0], "den", 0.01 * sm(clamp(u / 1.0))); setv(sk.data.materials[0], "heat", 1.5 * math.exp(-u))


def beak_tip(name="fl"):
    bpy.context.view_layer.update(); R = FL[name]["rig"]; return R.matrix_world @ R.pose.bones["head"].tail

def gulp(t, obj, p0, s0, tg, dur=0.55, fly=0.0):
    """An object hops to her beak (arc) and goes in (shrinking); returns the bulge position 0..1 down the neck (or -1)."""
    u = (t - tg) / dur
    if u < 0: obj.location = p0; obj.scale = (s0,) * 3; obj.hide_render = False; return -1.0
    if u < 1:
        bt = beak_tip(); e = sm(u); p = p0.lerp(bt, e) + V((0, 0, 0.15 * math.sin(math.pi * e) + fly * math.sin(math.pi * e)))
        obj.location = p; obj.scale = (s0 * (1 - 0.65 * sm(clamp((u - 0.6) / 0.4))),) * 3; obj.rotation_euler.z += 0.0; obj.hide_render = False
        return -1.0
    obj.hide_render = True
    g = (t - tg - dur) / 0.7
    return g if g < 1 else -1.0

BIRD_RZ = 0.0
def s_flight(t, s0, s1, tdrop):
    """Over San Francisco at 500 m: she flies east toward downtown and the bomb drops from her rear; the chute opens."""
    show_only("sf", "flight", "hero"); world_mode("city"); M.sky(k=1.0, elev=30, azim=230, strength=0.5, sun=3.0, sun_rgb=(1, 0.9, 0.8), night=0.0, fog=9000)
    try: M.traffic_state(k=0.0)
    except Exception: pass
    sp = 14.0; x = -1800 + sp * (t - s0); P = V((x, -300, M.GZ(-1800, -300) + 170))
    FX["bird"].hide_render = True
    for o in FX["bird_objs"]: o.hide_render = True
    hr = FX["hero"]; hr.location = P + V((0, 0, -0.98)); hr.rotation_euler = (0.05 * math.sin(t * 3), 0, math.pi / 2)
    for o, _, _ in FX["puffs"]: o.hide_render = True
    for i, o in enumerate(FX["smokes"]):   # her rocket trail
        o.hide_render = False; d_ = 1.3 + i * 0.9; o.location = P + V((-d_, 0.1 * math.sin(i * 1.7 + t), -0.05)); r = 0.18 + 0.12 * i; o.scale = (r * 1.6, r, r)
    setv(FX["smoke_m"], "val", 2.5)
    FX["feathers"].set([], [], [])
    bpy.context.scene.frame_set(1 + int((t * 24 * 1.0) % 190))
    dr = FX["drop"]; ch = FX["chute"]; u = t - tdrop
    if u < 0: dr.location = P + V((-0.5, 0, -0.1)); dr.scale = (0.001,) * 3; ch.hide_render = True; dr.hide_render = True
    else:
        dr.hide_render = False; g = 9.81; z = 0.5 * g * u * u if u < 1.2 else 0.5 * g * 1.44 + 11.8 * (u - 1.2)
        dr.location = P + V((-0.6 - sp * 0.0 * u - 2.0 * u, 0, -0.2 - z)); s_ = clamp(u / 0.25); dr.scale = (s_ * 0.33,) * 3
        dr.rotation_euler = (0, math.radians(-90 + 70 * sm(clamp(u / 1.5))), 0)
        ch.hide_render = u < 1.0; cs = 1.2 * sm(clamp((u - 1.0) / 0.4)) + 0.01; ch.location = dr.location + V((0, 0, 2.6)); ch.scale = (cs, cs, cs * 0.8)
    if t < tdrop + 0.8:
        cam(t, [(s0, P + V((-5.5, -3.0, 1.2)), P, 44), (tdrop, P + V((-4.0, -2.0, 0.8)) + V((sp * (tdrop - s0), 0, 0)) - V((sp * (tdrop - s0), 0, 0)), P, 44)])
        M.look(P + V((-4.5, -2.6, 1.0)), P + V((0, 0, -0.3)), 44)
    else:
        M.look(dr.location + V((1.6, -2.6, 1.4)), dr.location + V((0, 0, -0.6)), 50)
    BIG(t, "50 MEGATONS", tdrop - 0.1, s1, px=120, color=RD, sub="OF FLAMINGO")

def s_park(t, s0, s1, trun):
    """Alamo Square: they look up (the chute in the sky), then everyone runs, screaming, toward the camera."""
    show_only("sf", "park"); world_mode("city"); M.sky(k=1.0, elev=30, azim=230, strength=0.5, sun=3.0, sun_rgb=(1, 0.9, 0.8), night=0.0, fog=9000)
    pk_ = FX["park"]; s_park_people(t, trun)
    tgt = pk_ + V((0, 6, 1.6))
    if t < trun: cam(t, [(s0, pk_ + V((0.3, -1.6, 0.9)), pk_ + V((0.0, 8, 4.0)), 50), (trun, pk_ + V((0.0, -2.0, 0.85)), pk_ + V((0.0, 8, 4.4)), 50)])
    else:
        cp_ = pk_ + V((-1.0, -3.0 - 2.5 * (t - trun), 0)); cp_.z = M.GZ(cp_.x, cp_.y) + 1.55
        M.look(cp_ + shake(t, trun, trun + 5, 0.05), pk_ + V((0, 3, 1.2)), 44)
    BIG(t, "EVERYBODY RUN!", trun - 0.2, s1, px=118, color=RD)

def s_park_people(t, trun):
    for c in FX["crowd"]:
        a = c["arm"]; tr = trun + c["react"]
        if t < tr:
            eval_action(a, c["look"], 1 + ((t + c["ph"]) * 30) % 200); a.location = c["p0"]
            a.rotation_euler = (0, 0, math.radians(225) - math.pi / 2)
        else:
            u = t - tr; L0, L1 = CLIPS[c["run"] + "_len"]; f = L0 + ((u * 30 + c["ph"]) % (L1 - L0))
            eval_action(a, c["run"], f); d = V((-math.sin(c["rz"]), -math.cos(c["rz"]), 0))
            dist = c["spd"] * (u - 0.25 * (1 - math.exp(-u * 4)))
            a.location = c["p0"] + d * max(0.0, dist); a.location.z = c["p0"].z + M.GZ(a.location.x, a.location.y) - M.GZ(c["p0"].x, c["p0"].y); a.rotation_euler = (0, 0, math.atan2(-d.x, d.y) + math.pi - math.pi / 2)



def build():
    W_.clear(); M.reset_core(); M.make_camera()
    sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 24
    try: sc.cycles.volume_max_steps = 256; sc.cycles.volume_step_rate = 2.0
    except Exception: pass
    M.build_sf(); build_world()
    build_yard(); build_keeper(); build_studio(); build_hero(); build_flight(); build_crowd(); build_boom()
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == "PARTICLE_SYSTEM": m.show_viewport = False
STN = ["sf", "yard", "bird", "keeper", "studio", "hero", "flight", "park", "boom"]
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names

# ================================================================ helpers for the shots
def neck_path():
    """World points from her beak tip down the (posed) neck to the stomach."""
    bpy.context.view_layer.update(); R = FL["fl"]["rig"]; pb = R.pose.bones; mw = R.matrix_world
    pts = [mw @ pb["head"].tail, mw @ pb["head"].head] + [mw @ pb[f"neck{i}"].head for i in range(NECK_N - 1, -1, -1)]
    pts.append(FX["stomach"].matrix_world.translation.copy()); return pts
def along(pts, u):
    L_ = [0.0]
    for a, b in zip(pts, pts[1:]): L_.append(L_[-1] + (b - a).length)
    s = clamp(u) * L_[-1]
    for i in range(len(pts) - 1):
        if s <= L_[i + 1] or i == len(pts) - 2:
            k = (s - L_[i]) / max(1e-6, L_[i + 1] - L_[i]); return pts[i].lerp(pts[i + 1], clamp(k))
def flamingo_reset(sat=1.0):
    m = FL["fl"]["mat"]
    for k, v in (("sat", sat), ("blue", 0), ("pale", 0), ("glow", 0), ("wave", 1.0), ("bwave", 1.0), ("xray", 0.0), ("wcx", 0.0), ("wcy", 0.02), ("wcz", 0.85)): setv(m, k, v)
    FX["wire"].hide_render = True; FX["stomach"].hide_render = True; setv(FX["stomach_m"], "lvl", 0.0)
    for b in FX["transit"]: b.hide_render = True
    ob = FL["fl"]["ob"]; ob.hide_render = False; ob.scale = (1, 1, 1)
    R = FX["fl"]; R.location = (0, 0, 0); R.rotation_euler = (0, 0, FL_RZ); R.scale = (1, 1, 1)
def xray(k, rgb=None, lvl=None):
    setv(FL["fl"]["mat"], "xray", k); FX["wire"].hide_render = k < 0.05; FX["stomach"].hide_render = k < 0.05
    if rgb: FX["stomach_m"].node_tree.nodes[FX["stomach_m"]["rgb"]].outputs[0].default_value = (*rgb, 1)
    if lvl is not None: setv(FX["stomach_m"], "lvl", lvl)
def yard(berries=1.0, minis=0, keeper=False, hat=True):
    """Yard set state: sky, sun, heap size (share left), the mini bombs left in the bowl, the keeper."""
    world_mode("yard"); M.sky(k=0.0, sun=0.0, night=0.0, fog=1e9)
    n = int(len(FX["berries"]) * berries)
    for i, b in enumerate(FX["berries"]): b.hide_render = i < len(FX["berries"]) - n   # eaten from the top
    for k, (r, p) in enumerate(FX["minis"]):
        r.location = p; r.scale = (1, 1, 1)
        for c in r.children: c.hide_render = k >= minis
    if keeper:
        k_ = FX["keeper"]; k_.location = FX["keeper_p0"]; k_.rotation_euler = (0, 0, FX["keeper_rz"])
    FX["hat"].hide_render = not hat
    FX["hero"].location = (0, 0, -50)
    for o, _, _ in FX["puffs"]: o.hide_render = True
    for o in FX["smokes"]: o.hide_render = True
    FX["feathers"].set([], [], []); FX["morph_flash"].energy = 0
def keeper_anim(t, clip="m_idle_breathe_01", ph=0.0):
    L0, L1 = CLIPS[clip + "_len"]; eval_action(FX["keeper"], clip, L0 + ((t + ph) * 30) % (L1 - L0))
def studio(scale):
    world_mode("studio"); M.sky(k=0.0, sun=0.0, night=0.0, fog=1e9)
    FX["ped"].scale = (scale,) * 3; return STUDIO + V((0, 0, 0.7 * scale))
def cam(t, keys, sh=None):
    p, g, fv = M.path(t, keys)
    if sh is not None: p = p + sh; g = g + sh * 0.6
    M.look(p, g, fv)
PK = "#ff6fa8"; BL = "#6f9bff"; OR = "#ffb347"; RD = "#ff4a3a"
GROUPS = []
def group(first):
    def deco(fn): GROUPS.append((first, fn)); return fn
    return deco
def peck_state(t, t0, n, gap=0.36):
    """Pecks at the heap from t0: returns (dip, gape, berry index being carried or -1, carry u)."""
    if t < t0: return 1.0 * sm(clamp((t - t0 + 0.7) / 0.7)), 0.0, -1, 0.0
    k = int((t - t0) / gap); u = ((t - t0) % gap) / gap
    if k >= n: return 1.0, 0.0, -1, 0.0
    dip = 1.0 - 0.1 * math.sin(math.pi * u); gape = max(0.0, math.sin(math.pi * clamp(u * 1.6)))
    return dip, gape, k, u

# ================================================================ shots
@group("hook")
def g_hook(t, s0, s1):
    """Reference 0-3.4 s: wide, she bends to a heap of blueberries; close on her beak eating; (ours) x-ray: the berries
    slide down her neck into her stomach; on "blue" the blue spreads out from the stomach over her, wide."""
    show_only("yard", "bird"); s1 = KT("grey"); flamingo_reset()
    tp = 0.95; NP = 4; GAP = 0.33; tx = tp + NP * GAP + 0.05; tb = WW("hook", "blue", 1, 0.85) - 0.05
    eaten = clamp((t - tp) / (GAP * NP)) * 0.3; yard(berries=1.0 - eaten)
    if t < tx:
        dip, gape, k, u = peck_state(t, tp, NP, GAP)
        if t < tp: dip = sm(clamp((t - 0.35) / 0.6))
        fl_pose("fl", dip=dip, gape=gape, sway_t=t)
    else:
        up = sm(clamp((t - tx) / 0.3)); tg = [tx + 0.05 + 0.18 * i for i in range(3)]
        bul = -1.0
        for a_ in tg:
            if a_ <= t < a_ + 0.45: bul = (t - a_) / 0.45
        fl_pose("fl", dip=1 - up, gulp=bul, gulp_r=0.9 if bul >= 0 else 0, sway_t=t)
        xk = sm(clamp((t - tx) / 0.15)) * (1 - sm(clamp((t - tb - 0.05) / 0.2)))
        n_in = sum(1 for a_ in tg if t > a_ + 0.45); xray(xk, (0.08, 0.16, 0.9), n_in / 3 + (max(0.0, bul) / 3 if bul >= 0 else 0))
        P = neck_path()
        for j, b in enumerate(FX["transit"]):
            i, kk = divmod(j, 4); b.hide_render = True
            if i < 3 and xk > 0.05:
                u = (t - tg[i]) / 0.5 - kk * 0.07
                if 0 <= u <= 1: b.hide_render = False; b.location = along(P, u) + V((0.006 * kk, 0.004 * kk, 0)); b.scale = (0.9,) * 3
        m = FL["fl"]["mat"]; setv(m, "blue", 1.0 if t > tb else 0.0); setv(m, "bwave", sm(clamp((t - tb) / 0.5)))
    hp = FX["heap"]
    if t < 1.0:
        cam(t, [(0.0, (0.55, -2.25, 0.85), (-0.15, -0.05, 0.68), 40), (1.0, (0.45, -2.0, 0.78), (-0.18, -0.05, 0.6), 40)])
    elif t < tx:
        cam(t, [(1.0, hp + V((0.35, -0.7, 0.3)), hp + V((0.02, 0.0, 0.2)), 36), (tx, hp + V((0.25, -0.5, 0.22)), hp + V((0.0, 0.0, 0.16)), 36)])
        W_["dof"] = hp + V((0, 0, 0.1)); W_["fstop"] = 2.4
    else:
        cam(t, [(tx, (0.5, -2.3, 0.85), (-0.1, 0.0, 0.75), 40), (s1 + 0.3, (0.4, -2.05, 0.8), (-0.1, 0.0, 0.8), 40)])
@group("grey")
def g_grey(t, s0, s1):
    """The stage: an egg on the pedestal cracks along a zig-zag; the top flies off; a grey fluffy chick."""
    show_only("studio"); top = studio(0.2); eg = FX["egg"]; eg.location = top
    tcr0 = s0 + 0.05; tpop = WW("grey", "hatch", 0, 0.6) - 0.1; tcr1 = tpop - 0.1
    setv(FX["crack_m"], "prog", clamp((t - tcr0) / (tcr1 - tcr0)))
    wob = 0.06 * math.sin(t * 30) * clamp((t - tcr0) / 0.3) * (1 - clamp((t - tpop) / 0.1))
    eg.rotation_euler = (wob, 0.5 * wob, 0)
    hi = FX["egg_hi"]; u = t - tpop
    if u < 0: hi.location = (0, 0, 0); hi.rotation_euler = (0, 0, 0)
    else: hi.location = (0.25 * u, 0.1 * u, 0.9 * u - 2.2 * u * u + 0.02); hi.rotation_euler = (0, 2.5 * u, 0.4 * u)
    hi.hide_render = u > 0.6
    FX["crack_m"].node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 1.0
    ck = FX["chick"]; up = sm(clamp((u - 0.05) / 0.45))
    ck.location = top + FX["chick_off"] + V((0, 0, -0.15 * (1 - up) + 0.045))
    for o in ck.children_recursive: o.hide_render = u < 0.02
    ck.rotation_euler = (0, 0, math.radians(-25 + 15 * math.sin(t * 1.5)))
    cam(t, [(s0, top + V((0.0, -0.78, 0.24)), top + V((0, 0, 0.11)), 30), (s1, top + V((0.05, -0.62, 0.2)), top + V((0, 0, 0.1)), 30)])
    W_["dof"] = top + V((0, 0, 0.1)); W_["fstop"] = 3.2
@group("food")
def g_food(t, s0, s1):
    """The stage: a grey adult; shrimp fly into her beak and the pink spreads down from her head; x-ray: the shrimp go
    down to the stomach, which turns pink (carotenoids); a puff of pink feathers and she is fully pink."""
    show_only("studio", "bird"); top = studio(0.42); flamingo_reset(sat=1.0)
    R = FX["fl"]; R.location = top; R.rotation_euler = (0, 0, FL_RZ)
    ta = WW("food", "shrimp", 0, 0.3); tpg = WW("food", "pigments", 0, 0.7); tca = WW("food", "carot", 0, 0.85)
    ts = [s0 + 0.05, s0 + 0.35, s0 + 0.65]
    m = FL["fl"]["mat"]; ch = FL["fl"]["chain"][-1]
    setv(m, "wcx", ch.x); setv(m, "wcy", ch.y); setv(m, "wcz", ch.z + 0.05)
    n_in = sum(1 for a in ts if t > a + 0.45)
    wave = 0.04 + 0.2 * n_in + 0.12 * sm(clamp((t - ts[-1]) / 1.5)) + 1.0 * sm(clamp((t - tca - 0.2) / 0.5))
    setv(m, "wave", wave); setv(m, "glow", 3.0)
    gape = 0.0; P = neck_path() if t > ta - 0.1 else None
    for i, sh in enumerate(FX["shrimp"]):
        sh.hide_render = True
        if i < 3:
            u = (t - ts[i]) / 0.45
            if 0 <= u < 1:
                bt = beak_tip(); p0 = top + V((-0.9 + 0.3 * i, -0.5, 1.6 - 0.2 * i))
                e = sm(u); sh.location = p0.lerp(bt, e) + V((0, 0, 0.25 * math.sin(math.pi * e))); sh.rotation_euler = (0.3, 6 * u, 2 * u); sh.scale = (1 - 0.6 * e,) * 3; sh.hide_render = False
                gape = max(gape, math.sin(math.pi * clamp(u * 1.3)))
        elif i < 6 and P is not None:
            k = i - 3; u = (t - (ta + 0.25 * k)) / 0.9
            if 0 <= u <= 1 and t < tca + 0.3: sh.location = along(P, u); sh.rotation_euler = (0, 1.2, 3 * u); sh.scale = (0.55,) * 3; sh.hide_render = False
    xk = sm(clamp((t - (ta - 0.15)) / 0.25)) * (1 - sm(clamp((t - (tca + 0.2)) / 0.2)))
    lvl = clamp((t - ta - 0.6) / (tca - ta - 0.4))
    xray(xk, (1.0, 0.2, 0.45), lvl); FX["stomach_m"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.2 + 6.0 * math.exp(-((t - tca) / 0.25) ** 2)
    fl_pose("fl", dip=0.0, look=-0.15, gape=gape, sway_t=t)
    # the puff of feathers when the pink fills her
    tf = tca + 0.25; uf = t - tf
    if 0 <= uf < 1.6:
        P_, Rr, Ss = [], [], []
        c = top + V((0, 0, 0.95))
        for (v, r0, spin) in FX["feather_v"][:90]:
            p = c + v * uf * 0.8 + V((0, 0, -0.9 * uf * uf)); P_.append(tuple(p)); Rr.append(tuple(r0 + V((spin * uf, spin * 0.5 * uf, 0)))); Ss.append((2.2,) * 3)
        FX["feathers"].set(P_, Rr, Ss)
    else: FX["feathers"].set([], [], [])
    show_feathers = 0 <= uf < 1.6
    bpy.data.collections["hero"].hide_render = not show_feathers
    if show_feathers:
        FX["hero"].location = (0, 0, -50)
        for o, _, _ in FX["puffs"]: o.hide_render = True
        for o in FX["smokes"]: o.hide_render = True
        FX["morph_flash"].energy = 0
    c = top + V((0, 0, 0.85))
    if t < ta - 0.1: cam(t, [(s0, c + V((0.35, -1.9, 0.6)), c + V((-0.1, 0, 0.3)), 34), (ta, c + V((0.3, -1.75, 0.55)), c + V((-0.1, 0, 0.32)), 34)])
    else: cam(t, [(ta - 0.1, c + V((0.25, -2.5, 0.25)), c + V((0, 0, 0.05)), 40), (s1, c + V((0.3, -2.3, 0.25)), c + V((0, 0, 0.05)), 40)])
    BIG(t, "CAROTENOIDS", tca - 0.15, s1, px=110, color=PK, y=300)
@group("bomb")
def g_bomb(t, s0, s1):
    """Reference 10.6-12.4 s (the tyres): the keeper has served a bowl of egg-sized hydrogen bombs at her feet; she bends
    down, picks one up and swallows it (a lump down her neck)."""
    show_only("yard", "bird", "keeper"); flamingo_reset(); yard(berries=0.0, minis=4, keeper=True)
    keeper_anim(t, "m_idle_breathe_01")
    r0, p0 = FX["minis"][0]; tg = s0 + 1.25
    dip = sm(clamp((t - s0 - 0.2) / 0.6)) * (1 - sm(clamp((t - tg) / 0.5)))
    g = gulp(t, r0, p0, 1.0, tg, dur=0.4)
    for c in r0.children: c.hide_render = t >= tg + 0.4
    fl_pose("fl", dip=dip, gape=0.6 * math.sin(math.pi * clamp((t - tg + 0.35) / 0.45)), gulp=g, gulp_r=1.7 if g >= 0 else 0, sway_t=t)
    c = V((FX["heap"].x, FX["heap"].y, 0.0))
    cam(t, [(s0, c + V((0.55, -1.35, 0.55)), c + V((-0.05, 0.1, 0.3)), 40), (s1, c + V((0.75, -1.9, 0.75)), c + V((-0.1, 0.1, 0.55)), 40)])
    W_["dof"] = c + V((0, 0, 0.1)); W_["fstop"] = 3.0
    M.lab(t, p0 + V((0.0, 0, 0.1)), "hydrogen bomb (egg size)", s0 + 0.2, tg, color=RD)
@group("tsar")
def g_tsar(t, s0, s1):
    """She trembles and glows; POOF (pink smoke + feathers); standing there now: the TSAR FLAMBOMBA."""
    show_only("yard", "bird", "keeper", "hero"); flamingo_reset(); yard(berries=0.0, minis=3, keeper=True)
    keeper_anim(t, "m_idle_look_around_01", 5.0)
    rz = math.radians(50); FX["fl"].rotation_euler = (0, 0, rz)
    tr = WW("tsar", "tsar", 0, 0.45); u = clamp((t - s0) / max(0.3, tr - s0))
    ob = FL["fl"]["ob"]; sw = 1 + 0.18 * sm(u) + 0.04 * math.sin(t * 40) * u; FX["fl"].scale = (sw, sw, 1 + 0.06 * sm(u))
    setv(FL["fl"]["mat"], "glow", 0.0)
    fl_pose("fl", dip=0.0, look=0.1 * math.sin(t * 20) * u, sway_t=t)
    ob.hide_render = t > tr + 0.05
    hr = FX["hero"]; hr.location = (0, 0, 0) if t > tr + 0.05 else (0, 0, -50); hr.rotation_euler = (0, 0, rz)
    up = t - tr
    for o, d, r in FX["puffs"]:
        o.hide_render = not (0 <= up < 1.6)
        if not o.hide_render:
            k = sm(clamp(up / 0.35)); o.location = V((0, 0, 0)) + d * (0.6 + 0.8 * k) + V((0, 0, 0.25 * up)); o.scale = (r * (0.5 + 1.1 * k),) * 3
    setv(FX["puff_m"], "val", 6.0 * (1 - sm(clamp((up - 0.3) / 1.1))))
    if 0 <= up < 1.6:
        P_, Rr, Ss = [], [], []
        for (v, r0, spin) in FX["feather_v"]:
            p = V((0, 0, 0.9)) + v * up * 0.9 + V((0, 0, -0.9 * up * up)); P_.append(tuple(p)); Rr.append(tuple(r0 + V((spin * up, spin * 0.5 * up, 0)))); Ss.append((2.4,) * 3)
        FX["feathers"].set(P_, Rr, Ss)
    FX["morph_flash"].energy = 2500 * math.exp(-((t - tr) / 0.15) ** 2)
    M.fill(t, tr, (255, 235, 245), 0.08)
    sh = shake(t, s0, tr + 0.6, 0.02) + shake(t, tr, tr + 0.5, 0.06)
    cam(t, [(s0, (0.55, -3.6, 1.15), (0.0, 0.0, 0.95), 46), (s1, (0.45, -3.3, 1.0), (0.0, 0.0, 1.05), 46)], sh)
    tf = WW("tsar", "flamb", 0, 0.7)
    BIG(t, "TSAR", tr, s1 + 0.6, px=150, color=RD, y=1560); BIG(t, "FLAMBOMBA", tf, s1 + 0.6, px=124, color=PK, y=1720)
TLIFT = 1.15
@group("run")
def g_run(t, s0, s1):
    tl = s0 + TLIFT; tev = WW("run", "every", 0, 0.55); tdrop = tl + 0.55; tb = KE("run") + 0.6
    if t < tl: s_lift(t, s0, tl)
    elif t < tev: s_flight(t, tl, s1, tdrop)
    elif t < tb: s_park(t, tev, tb, tev + 0.1)
    elif t < tb + 0.5: s_park(t, tev, tb, tev + 0.1); boom_state(t, tb); show_only("sf", "park", "boom"); M.fill(t, tb + 0.1, (255, 255, 255), 0.5)
    else:
        show_only("sf", "boom", "park"); world_mode("city"); M.sky(k=1.0, elev=24, azim=40, strength=0.45, sun=2.5, sun_rgb=(1, 0.8, 0.6), night=0.0, fog=30000)
        boom_state(t, tb); u = t - tb; s_park_people(t, tev + 0.1)
        pk_ = FX["park"]; d_ = V((-0.79, -0.62, 0)); run_d = 5.4 * (t - tev - 0.1) + 7.0
        cp_ = pk_ + d_ * run_d; cp_.z = M.GZ(cp_.x, cp_.y) + 1.5
        aim = (V((0, 0, 500 + 700 * sm(clamp(u / 4)))) - cp_).normalized()
        M.look(cp_ + shake(t, tb, tb + 3, 0.12 * math.exp(-u)), cp_ + aim * 30 + V((0, 0, -2.2)), 50)
        M.fill(t, KT("end") - 0.15, (255, 255, 255), 0.4)
def s_lift(t, s0, s1):
    """Lift-off from the yard: rocket smoke, the keeper's helmet blown off his head."""
    show_only("yard", "keeper", "hero"); yard(berries=0.0, minis=3, keeper=True, hat=True)
    keeper_anim(t, "m_idle_look_around_01", 5.0)
    u = max(0.0, t - s0 - 0.15); hr = FX["hero"]; hr.location = (0, 0, 0.5 * 9.0 * u * u); hr.rotation_euler = (0, 0, math.radians(50))
    for i, o in enumerate(FX["smokes"]):
        age = u - i * 0.07
        o.hide_render = age <= 0
        if age > 0: o.location = V((0.35 * math.cos(i * 2.1), 0.35 * math.sin(i * 2.1), 0.3 + 0.5 * 9.0 * max(0, u - age) ** 2 * 0.2)); r = 0.35 + 1.1 * age; o.scale = (r, r, r * 0.8)
    setv(FX["smoke_m"], "val", 3.0)
    ht = FX["hat"]; ua = t - (s0 + 0.35)
    if ua > 0:
        bpy.context.view_layer.update()
        if "hat_p0" not in FX or FX.get("hat_t0") != s0:
            FX["hat_t0"] = s0; FX["hat_p0"] = ht.matrix_world.translation.copy()
        mw = Matrix.Translation(FX["hat_p0"] + V((-0.8 * ua, 1.2 * ua, 2.6 * ua - 4.9 * ua * ua))) @ Matrix.Rotation(5 * ua, 4, "X")
        ht.matrix_world = mw @ Matrix.Scale(1.0, 4)
    else: FX.pop("hat_p0", None)
    M.look(V((0.5, -4.2, 0.6)) + shake(t, s0, s1, 0.05), V((0.0, 0.0, 1.0 + 0.6 * u * u * 2)), 50)
@group("end")
def g_end(t, s0, s1):
    show_only("yard", "bird", "keeper"); flamingo_reset(); yard(berries=0.0, minis=0, keeper=True, hat=False)
    keeper_anim(t, "m_idle_breathe_01")
    fl_pose("fl", look=-0.3, sway_t=t)
    cam(t, [(s0, (0.6, -2.9, 1.0), (-0.3, 0.0, 0.85), 44), (s1 + 1, (0.9, -3.5, 1.15), (-0.3, 0.0, 0.85), 44)])
    BIG(t, "ORBITRANSFER.COM", s0 + 0.2, s1 + 2, px=92, color="#ffffff", sub="NOW YOU KNOW", y=330)
GROUPS.sort(key=lambda g: ORDER.index(g[0]))

# ================================================================ main
def state(t):
    M.OV.clear()
    for m_ in M.BLINKS: m_.node_tree.nodes[m_["clock"]].outputs[0].default_value = t
    starts = [(0.0 if i == 0 else KT(k), fn) for i, (k, fn) in enumerate(GROUPS)]
    idx = max(i for i, (s, fn) in enumerate(starts) if t >= s or i == 0)
    s0 = starts[idx][0]; s1 = starts[idx + 1][0] if idx + 1 < len(starts) else DUR
    W_["dof"] = None
    starts[idx][1](t, s0, s1)
    cd = W_["cam"].data; cd.dof.use_dof = W_["dof"] is not None
    if cd.dof.use_dof: cd.dof.focus_distance = (W_["cam"].location - W_["dof"]).length; cd.dof.aperture_fstop = W_.get("fstop", 2.8)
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
            _t1 = _tm.time(); state(t); M.dump_ov(t, os.path.join(OUT, f"still_{t:06.2f}{tag}.json")); M.render_to(os.path.join(OUT, f"still_{t:06.2f}{tag}.png"), rs, smp); print("frame", round(_tm.time() - _t1, 1), "s")
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True); os.makedirs(os.path.join(OUT, "ov"), exist_ok=True)
        for f in range(a, b):
            state(f / FPS); M.dump_ov(f / FPS, os.path.join(OUT, "ov", f"{f:05d}.json")); M.render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, smp)
    elif cmd == "probe":
        exec(open(argv[1]).read())
    elif cmd == "blend":
        state(float(argv[1]) if len(argv) > 1 else 0.0); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "flamingo.blend"))
