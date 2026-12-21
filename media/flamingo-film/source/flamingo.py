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
    tc = N.new("ShaderNodeTexCoord"); ln = N.new("ShaderNodeVectorMath"); ln.operation = "DISTANCE"; L.new(tc.outputs["Object"], ln.inputs[0]); ln.inputs[1].default_value = (0, 0.02, 0.85)
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 18.0; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    ad = N.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = 0.12; L.new(nz.outputs["Fac"], ad.inputs[0]); L.new(ln.outputs["Value"], ad.inputs[2])
    rad = N.new("ShaderNodeMath"); rad.operation = "MULTIPLY"; rad.inputs[1].default_value = 1.4; L.new(wave.outputs[0], rad.inputs[0])
    lt = N.new("ShaderNodeMath"); lt.operation = "SUBTRACT"; L.new(rad.outputs[0], lt.inputs[0]); L.new(ad.outputs[0], lt.inputs[1])
    msk = N.new("ShaderNodeMapRange"); msk.inputs["From Min"].default_value = 0.0; msk.inputs["From Max"].default_value = 0.08; L.new(lt.outputs[0], msk.inputs["Value"])
    s2 = N.new("ShaderNodeMath"); s2.operation = "MULTIPLY"; L.new(msk.outputs[0], s2.inputs[0]); L.new(sat.outputs[0], s2.inputs[1])
    L.new(s2.outputs[0], hs.inputs["Saturation"])
    # greyed (sat 0) chick/pale: lighter value
    vv = N.new("ShaderNodeMapRange"); vv.inputs["From Min"].default_value = 0; vv.inputs["From Max"].default_value = 1; vv.inputs["To Min"].default_value = 1.35; vv.inputs["To Max"].default_value = 1.0; L.new(s2.outputs[0], vv.inputs["Value"]); L.new(vv.outputs[0], hs.inputs["Value"])
    mb = N.new("ShaderNodeMix"); mb.data_type = "RGBA"; mb.blend_type = "HUE"; L.new(blue.outputs[0], mb.inputs["Factor"]); L.new(hs.outputs[0], mb.inputs["A"]); mb.inputs["B"].default_value = (0.1, 0.25, 1.0, 1)
    mp = N.new("ShaderNodeMix"); mp.data_type = "RGBA"; L.new(pale.outputs[0], mp.inputs["Factor"]); L.new(mb.outputs["Result"], mp.inputs["A"]); mp.inputs["B"].default_value = (0.86, 0.84, 0.82, 1)
    L.new(mp.outputs["Result"], b.inputs["Base Color"])
    # the pigment front glows while it travels
    edge = N.new("ShaderNodeMapRange"); edge.inputs["From Min"].default_value = -0.12; edge.inputs["From Max"].default_value = 0.0; edge.interpolation_type = "SMOOTHSTEP"; L.new(lt.outputs[0], edge.inputs["Value"])
    e2 = N.new("ShaderNodeMath"); e2.operation = "SUBTRACT"; e2.inputs[0].default_value = 1.0; L.new(msk.outputs[0], e2.inputs[1])
    e3 = N.new("ShaderNodeMath"); e3.operation = "MULTIPLY"; L.new(edge.outputs[0], e3.inputs[0]); L.new(glow.outputs[0], e3.inputs[1])
    b.inputs["Emission Color"].default_value = (1.0, 0.25, 0.45, 1); L.new(e3.outputs[0], b.inputs["Emission Strength"])
    if "Sheen Weight" in b.inputs: b.inputs["Sheen Weight"].default_value = 0.6; b.inputs["Sheen Roughness"].default_value = 0.4
    b.inputs["Roughness"].default_value = 0.75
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
    pb["body"].rotation_euler = (dip * 0.35 + br, 0, 0)
    for i in range(NECK_N):
        w = (i + 1) / NECK_N
        pb[f"neck{i}"].rotation_euler = (dip * (0.62 - 0.25 * w) + 0.02 * math.sin(sway_t * 1.3 + i), look / NECK_N, 0)
        if gulp >= 0:
            d = abs((1 - gulp) * (NECK_N - 1) - i); k = math.exp(-d * d * 1.6) * gulp_r
            pb[f"neck{i}"].scale = (1 + k, 1, 1 + k)
    pb["head"].rotation_euler = (-dip * 0.9 + 0.08 * gape, look * 0.5, tilt)

# ================================================================ sets
def ground_pbr(name, tex, scale, tint=None, rough=1.0, bump=0.4):
    return M.pbr(name, tex, scale=scale, tint=tint, rough_mul=rough, bump=bump, mapping="FLAT" if False else "BOX")
def water_mat():
    m = bpy.data.materials.new("lagoon_water"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.45, 0.55, 0.5, 1); b.inputs["Roughness"].default_value = 0.03; b.inputs["Transmission Weight"].default_value = 1.0; b.inputs["IOR"].default_value = 1.333
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.2; nz.inputs["Detail"].default_value = 6; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    w = N.new("ShaderNodeTexWave"); w.inputs["Scale"].default_value = 1.2; w.inputs["Distortion"].default_value = 6; L.new(tc.outputs["Object"], w.inputs["Vector"])
    ad = N.new("ShaderNodeMath"); ad.operation = "ADD"; L.new(nz.outputs["Fac"], ad.inputs[0]); L.new(w.outputs["Fac"], ad.inputs[1])
    bm = N.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = 0.08; L.new(ad.outputs[0], bm.inputs["Height"]); L.new(bm.outputs["Normal"], b.inputs["Normal"])
    vol = N.new("ShaderNodeVolumeAbsorption"); vol.inputs["Color"].default_value = (0.55, 0.72, 0.62, 1); vol.inputs["Density"].default_value = 2.5
    L.new(vol.outputs[0], N["Material Output"].inputs["Volume"])
    return m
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
FX = {}
def build_lagoon():
    cl = coll("lagoon")
    # salt-lagoon floor (mud) and the shallow water over it; the shore rises to a dry mud flat at +y
    mud = M.pbr("mud", "brown_mud_02", scale=0.6, rough_mul=1.0, bump=0.5)
    def hz(x, y):
        return -0.12 + 0.16 * sm((y - 6.0) / 14.0) + 0.03 * noise.noise(V((x * 0.15, y * 0.15, 0))) + 0.008 * noise.noise(V((x * 1.3, y * 1.3, 2)))
    M.move_to(M.grid("lagoon_floor", -60, 60, -80, 60, 0.4, hz, mud), cl)
    wt = M.box("water", (0, -20, -0.025), (400, 400, 0.05), water_mat(), cl)
    FX["water"] = wt
    # the flamingo, a flock far behind
    ao, ob = build_flamingo(cl, "fl"); ao.location = (0, 0, -0.1)
    FX["fl"] = ao
    g = random.Random(4)
    for i in range(14):
        c = ob.copy(); c.data = ob.data; cl.objects.link(c); c.parent = None; c.modifiers.clear()
        c.location = (g.uniform(-30, 30), g.uniform(-60, -25), -0.1); c.rotation_euler = (0, 0, g.uniform(0, 6.3)); s_ = g.uniform(0.9, 1.05); c.scale = (s_,) * 3
    # a flat rock with a wooden bowl of blueberries, at the water's edge in front of her
    rock = M.pbr("rockm", "brown_mud_rocks_01", scale=1.5, bump=0.6)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=0.32)
    for v in bm.verts:
        v.co.z *= 0.42; v.co += v.co.normalized() * 0.05 * noise.noise(v.co * 5)
        if v.co.z < 0: v.co.z *= 0.35; v.co.x *= 1.12; v.co.y *= 1.12   # a flat base bedded in the mud
    me = bpy.data.meshes.new("rock"); bm.to_mesh(me); bm.free(); rk = bpy.data.objects.new("rock", me); cl.objects.link(rk); me.materials.append(rock)
    for p in me.polygons: p.use_smooth = True
    rk.location = (0.0, -0.62, -0.06)
    bowl, broot = imp(A("bowl.glb"), cl)
    # keep the bowl (the largest-radius mesh), drop the walnuts
    bowl.sort(key=lambda o: -len(o.data.vertices))
    mn, mx = bounds(bowl)
    for o in bowl:
        omn, omx = bounds([o])
        if (omx - omn).length < 0.8 * (mx - mn).length: bpy.data.objects.remove(o, do_unlink=True)
    bowl = [o for o in broot.children]
    mn, mx = bounds(bowl); s_ = 0.24 / max(mx.x - mn.x, mx.y - mn.y)
    broot.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(bowl)
    broot.location = V((0.0, -0.62, 0.115)) - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    bpy.context.view_layer.update(); mn, mx = bounds(bowl); FX["bowl_top"] = V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mx.z))
    # ~120 berries heaped in the bowl (packed from the bottom up)
    bmat = blueberry_mat(); berry = blueberry_mesh(cl, bmat); berry.hide_render = True
    cen = FX["bowl_top"]; rr = (mx.x - mn.x) * 0.42; pts = []
    for i in range(500):
        a_ = g.uniform(0, 6.283); d_ = rr * math.sqrt(g.random()); z_ = cen.z - 0.035 + g.random() * 0.055 * (1 - d_ / rr * 0.7)
        p = V((cen.x + d_ * math.cos(a_), cen.y + d_ * math.sin(a_), z_))
        if all((p - q).length > 0.0118 for q in pts): pts.append(p)
        if len(pts) >= 140: break
    FX["berries"] = []
    for p in pts:
        c = berry.copy(); c.hide_render = False; cl.objects.link(c); c.location = p; c.rotation_euler = (g.uniform(-0.5, 0.5), g.uniform(-0.5, 0.5), g.uniform(0, 6.3)); s_ = g.uniform(0.85, 1.15); c.scale = (s_,) * 3
        FX["berries"].append(c)
    # four racing tyres (stacked) beside her, the Tsar Bomba lying on the mud flat behind
    ty, troot = imp(A("tyres.glb"), cl); mn, mx = bounds(ty); s_ = 0.62 * 2.4 / (mx.z - mn.z) * 0.3
    troot.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(ty)
    troot.location = V((0.95, -0.35, -0.08)) - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); FX["tyres"] = troot
    bo, broot2 = imp(A("tsar.glb"), cl); mn, mx = bounds(bo); s_ = 8.0 / max(mx - mn)
    broot2.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(bo)
    broot2.location = V((-3.2, 4.5, 0.06)) - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); FX["bomb"] = broot2; FX["bomb_objs"] = bo
    # the nest: a mud mound (flamingos build them) with one chalk-white egg; the grey chick inside it
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.24, radius2=0.15, depth=0.2)
    for v in bm.verts:
        v.co.z += 0.1; v.co += V((v.co.x, v.co.y, 0)).normalized() * 0.012 * noise.noise(v.co * 14) if V((v.co.x, v.co.y, 0)).length > 1e-6 else V()
        if v.co.z > 0.19: v.co.z -= 0.05 * (1 - (V((v.co.x, v.co.y, 0)).length / 0.15) ** 2)
    me = bpy.data.meshes.new("nest"); bm.to_mesh(me); bm.free(); ne = bpy.data.objects.new("nest", me); cl.objects.link(ne); me.materials.append(M.pbr("nestmud", "brown_mud_02", scale=0.3, bump=0.6))
    for p in me.polygons: p.use_smooth = True
    ne.location = (2.6, 1.8, 0.0); FX["nest"] = ne
    eg, eroot = imp(A("egg.glb"), cl); mn, mx = bounds(eg); s_ = 0.09 / (mx.z - mn.z)   # a flamingo egg is ~9 cm
    eroot.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(eg)
    eroot.location = V((2.6, 1.8, 0.165)) - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); FX["egg"] = eroot; FX["egg_objs"] = eg
    for o in eg:
        for m_ in o.data.materials:
            b = next((n for n in m_.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if b:
                hs = m_.node_tree.nodes.new("ShaderNodeHueSaturation"); lk = b.inputs["Base Color"].links
                if lk: m_.node_tree.links.new(lk[0].from_socket, hs.inputs["Color"])
                hs.inputs["Saturation"].default_value = 0.08; hs.inputs["Value"].default_value = 2.1; m_.node_tree.links.new(hs.outputs[0], b.inputs["Base Color"])
    ck, croot = imp(A("chick.glb"), cl, keep_anim=False); mn, mx = bounds(ck); s_ = 0.11 / (mx.z - mn.z)
    croot.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(ck)
    croot.location = V((2.6, 1.8, 0.16)) - V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); FX["chick"] = croot; FX["chick_z"] = croot.location.z
    down = M.flat("chick_down", (0.085, 0.082, 0.08), rough=0.95)
    db = down.node_tree.nodes["Principled BSDF"]
    if "Sheen Weight" in db.inputs: db.inputs["Sheen Weight"].default_value = 0.0; db.inputs["Sheen Roughness"].default_value = 0.6; db.inputs["Sheen Tint"].default_value = (0.6, 0.6, 0.6, 1)
    for o in ck:
        for i_, m_ in enumerate(o.data.materials): o.data.materials[i_] = down
    # sun for the lagoon set (the city has its own)
    sun = bpy.data.objects.new("lg_sun", bpy.data.lights.new("lg_sun", "SUN")); cl.objects.link(sun); sun.data.energy = 4.0; sun.data.angle = math.radians(1.5)
    sun.rotation_euler = Euler((math.radians(48), 0, math.radians(-35))); FX["sun"] = sun


# ================================================================ more sets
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
    """Pose an armature from an action at frame f (each character its own clock, no global frame)."""
    pb = arm.pose.bones
    for fc in CLIPS[act]:
        dp = fc.data_path
        if not dp.startswith('pose.bones["'): continue
        bn = dp.split('"')[1]; prop = dp.rsplit(".", 1)[-1]
        if bn not in pb: continue
        b = pb[bn]; v = fc.evaluate(f)
        if prop == "rotation_quaternion": b.rotation_mode = "QUATERNION"; b.rotation_quaternion[fc.array_index] = v
        elif prop == "location": pass   # root motion stays ours (clip units differ)
        elif prop == "rotation_euler": b.rotation_euler[fc.array_index] = v
CLIPS = {}
def load_clip(nm):
    before = set(bpy.data.objects); acts0 = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=A("anim", nm + ".max.fbx"), automatic_bone_orientation=False)
    new = set(bpy.data.objects) - before
    act = max([a for a in bpy.data.actions if a not in acts0], key=lambda a: sum(1 for fc in fcurves_of(a) if fc.data_path.startswith("pose.bones")))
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
PINK = (0.95, 0.22, 0.42)

def build_props():
    cl = bpy.data.collections["lagoon"]; fl = FL["fl"]; h = fl["height"]
    # tyres: the scan is one mesh of 5 tyres -> split into loose tyres, the 4 biggest are hers
    tr = FX["tyres"]; ob = [o for o in tr.children][0]
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="LOOSE"); bpy.ops.object.mode_set(mode="OBJECT")
    parts = [o for o in tr.children if o.type == "MESH"]
    def vol(o): mn, mx = bounds([o]); d = mx - mn; return d.x * d.y * d.z
    parts.sort(key=lambda o: -vol(o)); big = [o for o in parts if vol(o) > 0.25 * vol(parts[0])]
    for o in parts:
        if o not in big: bpy.data.objects.remove(o, do_unlink=True)
    big.sort(key=lambda o: -bounds([o])[1].z)   # top of the stack first
    FX["tyre_list"] = []
    for o in big[:4]:
        mn, mx = bounds([o]); c = (mn + mx) / 2; mw = o.matrix_world.copy()
        o.parent = None; o.matrix_world = mw; o.data.transform(o.matrix_world); o.matrix_world = Matrix()
        o.data.transform(Matrix.Translation(-c)); o.location = c; FX["tyre_list"].append((o, c.copy()))
    for o in big[4:]: o.hide_render = True
    # the egg-sized Tsar Bomba (owner: "egg size hydrogen bomb"): the real bomb's model at 15 cm, lying in the bowl's place
    bo = FX["bomb_objs"]; root = bpy.data.objects.new("minibomb", None); cl.objects.link(root)
    for o in bo:
        c = o.copy(); c.data = o.data; cl.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy(); c.parent = root; c.matrix_parent_inverse = Matrix()
    bpy.context.view_layer.update(); kids = list(root.children); mn, mx = bounds(kids); L_ = max(mx - mn)
    for c in kids: c.matrix_world = Matrix.Scale(0.15 / L_, 4) @ Matrix.Translation(-(mn + mx) / 2) @ c.matrix_world
    root.location = (0.0, -0.62, 0.17); root.rotation_euler = (0, 0, 0.5); FX["mini"] = root
    FX["bomb"].hide_render = True
    # brine shrimp (the Alaskan pink shrimp scan, reduced to brine-shrimp size, 1.2 cm) swimming in the shallow water
    sm_, sr = imp(A("shrimp.glb"), cl); sm_ = [o for o in sm_ if len(o.data.vertices) > 100]
    bpy.ops.object.select_all(action="DESELECT")
    for o in sm_: o.select_set(True)
    bpy.context.view_layer.objects.active = sm_[0]; bpy.ops.object.join(); so = bpy.context.view_layer.objects.active
    for o in list(sr.children):
        if o is not so: bpy.data.objects.remove(o, do_unlink=True)
    dm_ = so.modifiers.new("dec", "DECIMATE"); dm_.ratio = 0.06
    bpy.context.view_layer.objects.active = so; bpy.ops.object.modifier_apply(modifier="dec")
    mn, mx = bounds([so]); so.parent = None; so.data.transform(Matrix.Scale(0.022 / max(mx - mn), 4) @ Matrix.Translation(-(mn + mx) / 2)); so.matrix_world = Matrix()
    bpy.data.objects.remove(sr, do_unlink=True)
    g = random.Random(9); FX["shrimp"] = []
    for i in range(90):
        c = so.copy(); cl.objects.link(c); FX["shrimp"].append((c, V((g.uniform(-0.14, 0.14), g.uniform(-0.14, 0.14), g.uniform(-0.09, -0.015))), g.uniform(0, 6.3), g.uniform(0.6, 1.4)))
    so.hide_render = True
    hs_ = so.copy(); cl.objects.link(hs_); hs_.scale = (6.0,) * 3; hs_.location = (0.55, -2.2, 0.55); FX["hero_shrimp"] = hs_
    for o in bo: o.hide_render = True
    # the bomb's own material, repainted pink for the Flambomba (kept separate)
    # ---- TSAR FLAMBOMBA: the bomb's body (3.2 m, pink) carried on her legs, her neck and head on its nose
    hc = coll("hero"); hroot = bpy.data.objects.new("flambomba", None); hc.objects.link(hroot)
    pm = paint("flambomba_pink", (0.95, 0.3, 0.5), metal=0.55, rough=0.3)
    for o in bo:
        c = o.copy(); c.data = o.data.copy(); hc.objects.link(c); c.parent = None; c.matrix_world = o.matrix_world.copy()
        for i, m_ in enumerate(c.data.materials):
            mm = m_.copy(); tint_mul(mm, (1.0, 0.36, 0.55), by_lum=False); c.data.materials[i] = mm
        c.parent = hroot; c.matrix_parent_inverse = Matrix(); c.hide_render = False
    bpy.context.view_layer.update(); kids = [o for o in hroot.children]; mn, mx = bounds(kids); L_ = max(mx - mn)
    for c in kids: c.matrix_world = Matrix.Rotation(0, 4, "Z") @ Matrix.Scale(3.2 / L_, 4) @ Matrix.Translation(-(mn + mx) / 2) @ c.matrix_world
    BZ = 1.86   # bomb axis height: on her legs (2.2x scale: 1.34 m)
    for c in kids: c.matrix_world = Matrix.Translation(V((0, 0, BZ))) @ c.matrix_world
    bpy.context.view_layer.update(); mn, mx = bounds(kids)
    sc_ = 2.2; src = fl["ob"]; ch0 = fl["chain"][0]
    legs = part_copy(src, lambda p: p.z < 0.47 * h, "fb_legs", hc); legs.parent = hroot; legs.scale = (sc_,) * 3; legs.location = (0, 0.25, 0)
    neck = part_copy(src, lambda p: p.z > 0.6 * h and p.y < 0.05, "fb_neck", hc); neck.parent = hroot; neck.scale = (sc_,) * 3
    neck.location = V((0, mn.y + 0.55, BZ + 0.3)) - V((0, ch0.y * sc_, 0.6 * h * sc_))   # her neck grows out of the bomb's nose (the nose points -y, like her beak)
    FX["hero"] = hroot; FX["hero_box"] = (mn, mx); FX["hero_neck"] = neck; FX["hero_legs"] = legs
    # ---- the transformation: the whole bird at the same scale (body + neck, legs shared), swells, glows, and the bomb
    # grows out of her body. Pivots: the bird's body centre and the bomb's centre (scaled per frame in s_tsar).
    full = part_copy(src, lambda p: p.z >= 0.47 * h - 0.01, "fb_full", hc)
    bc = V((0, 0, 0.72 * h))   # her body centre (feet at 0)
    for v in full.data.vertices: v.co -= bc
    full.parent = hroot; full.scale = (sc_,) * 3; full.location = V((0, 0.25, 0)) + bc * sc_; FX["fb_full"] = full
    piv = bpy.data.objects.new("bomb_pivot", None); hc.objects.link(piv); piv.parent = hroot; piv.location = (mn + mx) / 2
    bpy.context.view_layer.update()
    for c in kids: mw = c.matrix_world.copy(); c.parent = piv; c.matrix_parent_inverse = piv.matrix_world.inverted(); c.matrix_world = mw
    FX["bomb_piv"] = piv
    fl_ = bpy.data.lights.new("morph_flash", "POINT"); fl_.color = (1.0, 0.55, 0.7); fl_.shadow_soft_size = 1.0
    flo = bpy.data.objects.new("morph_flash", fl_); hc.objects.link(flo); flo.parent = hroot; flo.location = (mn + mx) / 2 + V((0, 0, 0.2)); FX["morph_flash"] = fl_
    hroot.location = (0, 40, 0)
    # ---- FLAMINGUGATTI CHIRON: the Chiron (CC BY), flamingo-pink two-tone, her neck and head rising from the roof
    cc = coll("car"); ms, croot = imp(A("chiron.glb"), cc); mn, mx = bounds(ms); s_ = 4.544 / max(mx.x - mn.x, mx.y - mn.y)   # real length 4.544 m
    croot.scale = (s_,) * 3; bpy.context.view_layer.update(); mn, mx = bounds(ms)
    long_x = (mx.x - mn.x) > (mx.y - mn.y)
    p1 = paint("chiron_pink", (0.98, 0.32, 0.52), metal=0.7, rough=0.18); p2 = paint("chiron_rasp", (0.3, 0.02, 0.1), metal=0.8, rough=0.2)
    for o in ms:
        for i, m_ in enumerate(o.data.materials):
            if m_ and m_.name.startswith("2017BugattiChiron3Mtl"): o.data.materials[i] = p1
            elif m_ and m_.name.startswith("2017BugattiChiron8Mtl"): o.data.materials[i] = p2
    car = bpy.data.objects.new("car", None); cc.objects.link(car); croot.parent = car
    croot.location = -V(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)); croot.rotation_euler = (0, 0, 0)
    if not long_x: car["fix"] = 1
    roof = mx.z - mn.z
    nk = part_copy(src, lambda p: p.z > 0.6 * h and p.y < 0.05, "car_neck", cc); nk.parent = car; nk.scale = (1.8,) * 3
    nk.location = (0, 0.25, roof - 1.8 * 0.6 * h - 0.05)
    FX["car"] = car; FX["car_neck"] = nk; FX["car_long_x"] = long_x; FX["car_wheels"] = [o for o in ms if o.data.materials and any(m_ and m_.name.startswith("2017BugattiChiron16Mtl") for m_ in o.data.materials)]
    car.location = (25, 40, 0.05)
    # dust behind the car (a soft volume puff train)
    dm = bpy.data.materials.new("dust"); dm.use_nodes = True; N = dm.node_tree.nodes; L = dm.node_tree.links; N.remove(N["Principled BSDF"])
    pv = N.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = (0.55, 0.45, 0.35, 1); vv = vnode(dm, "val", 0.0)
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.0; L.new(tc.outputs["Object"], nz.inputs["Vector"])
    ln = N.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; L.new(tc.outputs["Object"], ln.inputs[0])
    fo = N.new("ShaderNodeMapRange"); fo.inputs["From Min"].default_value = 1.0; fo.inputs["From Max"].default_value = 0.3; L.new(ln.outputs["Value"], fo.inputs["Value"])
    m1 = N.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; L.new(fo.outputs[0], m1.inputs[0]); L.new(nz.outputs["Fac"], m1.inputs[1])
    m2 = N.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; L.new(m1.outputs[0], m2.inputs[0]); L.new(vv.outputs[0], m2.inputs[1])
    L.new(m2.outputs[0], pv.inputs["Density"]); L.new(pv.outputs[0], N["Material Output"].inputs["Volume"])
    FX["dust"] = []
    for i in range(10):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0); me = bpy.data.meshes.new("dust"); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(f"dust{i}", me); cc.objects.link(o); me.materials.append(dm); FX["dust"].append(o)
    FX["dust_m"] = dm
    # the car set's ground: the dry mud flat, a gravel road along x
    def hz(x, y): return 0.0 + 0.02 * noise.noise(V((x * 0.3, y * 0.3, 5)))
    rd = M.pbr("road", "brown_mud_02", scale=0.5, bump=0.4); g_ = M.grid("car_ground", -60, 400, 10, 70, 0.6, hz, rd); M.move_to(g_, cc)
    FX["cg"] = g_; FX["cg_road"] = rd; FX["cg_burnt"] = M.pbr("burnt", "burned_ground_01", scale=1.2, bump=0.5)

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

def boom_mat(name, rgb_smoke=(0.55, 0.5, 0.48), noise_s=1.6):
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
    m3 = N.new("ShaderNodeMath"); m3.operation = "MULTIPLY"; L.new(m1.outputs[0], m3.inputs[0]); L.new(heat.outputs[0], m3.inputs[1]); m3.inputs[2].default_value = 0.0
    m4 = N.new("ShaderNodeMath"); m4.operation = "MULTIPLY"; m4.inputs[1].default_value = 0.0015; L.new(m3.outputs[0], m4.inputs[0]); m3 = m4; L.new(m3.outputs[0], pv.inputs["Emission Strength"])
    L.new(pv.outputs[0], N["Material Output"].inputs["Volume"]); return m
def build_boom():
    cl = coll("boom"); z0 = M.GZ(0, 0); FX["gz0"] = z0
    def vol_obj(name, mesh_fn, mat):
        bm = bmesh.new(); mesh_fn(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); cl.objects.link(o); me.materials.append(mat); return o
    FX["ball"] = vol_obj("fireball", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("ball_m", noise_s=4.5))
    FX["stem"] = vol_obj("stem", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("stem_m", noise_s=3.5))
    FX["cap"] = vol_obj("cap", lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0), boom_mat("cap_m", noise_s=4.0))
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
    setv(b.data.materials[0], "den", 0.04 * (1 - 0.5 * k)); setv(b.data.materials[0], "heat", 14 * math.exp(-u * 1.2) + 0.4)
    cp = FX["cap"]; cr = R * (1 + 1.4 * k); cp.location = (0, 0, z0 + rise + R * 0.9); cp.scale = (cr, cr, cr * 0.55)
    setv(cp.data.materials[0], "den", 0.03 * k); setv(cp.data.materials[0], "heat", 2.5 * math.exp(-u * 0.6))
    st = FX["stem"]; sh = (rise + R) / 2; st.location = (0, 0, z0 + sh * 0.95); st.scale = (R * 0.3 * (0.6 + 0.4 * k), R * 0.3 * (0.6 + 0.4 * k), max(1.0, sh))
    setv(st.data.materials[0], "den", 0.04 * sm(clamp((u - 0.5) / 2))); setv(st.data.materials[0], "heat", 1.2 * math.exp(-u * 0.6))
    sk = FX["skirt"]; sr = 400 + 2200 * sm(clamp(u / 4)); sk.location = (0, 0, z0); sk.scale = (sr, sr, 150 + 150 * k)
    setv(sk.data.materials[0], "den", 0.01 * sm(clamp(u / 1.0))); setv(sk.data.materials[0], "heat", 1.5 * math.exp(-u))

def build():
    W_.clear(); M.reset_core(); M.make_camera()
    sc = bpy.context.scene; sc.cycles.transparent_max_bounces = 16
    try: sc.cycles.volume_max_steps = 256; sc.cycles.volume_step_rate = 2.0
    except Exception: pass
    M.build_sf()
    build_lagoon(); build_props(); build_flight(); build_crowd(); build_boom()
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == "PARTICLE_SYSTEM": m.show_viewport = False
STN = ["sf", "lagoon", "hero", "car", "flight", "park", "boom"]
def show_only(*names):
    for n in STN:
        c = bpy.data.collections.get(n)
        if c: c.hide_render = n not in names

# ================================================================ helpers for the shots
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
def flamingo_reset(sat=1.0):
    m = FL["fl"]["mat"]; setv(m, "sat", sat); setv(m, "blue", 0); setv(m, "pale", 0); setv(m, "glow", 0); setv(m, "wave", 1.0)
def lagoon_light(warm=0.0):
    M.sky(k=1.0, elev=lerp(38, 8, warm), azim=200, strength=lerp(0.55, 0.35, warm), sun=0.0, sun_rgb=(1, 0.8, 0.6), night=0.0, fog=6000)
    s = FX["sun"]; s.data.energy = lerp(4.0, 3.0, warm); s.data.color = (1.0, lerp(0.95, 0.62, warm), lerp(0.9, 0.4, warm))
    s.rotation_euler = Euler((math.radians(lerp(48, 80, warm)), 0, math.radians(-35)))
def shrimp_on(on, c=None, t=0.0):
    for o, p, ph, sp in FX["shrimp"]:
        o.hide_render = not on
        if on:
            w = p + V((0.04 * math.sin(t * sp + ph), 0.04 * math.cos(t * sp * 0.8 + ph), 0.006 * math.sin(t * 3 * sp + ph)))
            o.location = V((c.x, c.y, 0)) + V((w.x * 0.7, w.y * 0.7, w.z)); o.rotation_euler = (0, 0, ph + t * 0.5 * sp)
def lagoon_props(berries=1.0, tyres=True, mini=False, nest=False):
    if "shrimp" in FX: shrimp_on(False)
    if "hero_shrimp" in FX: FX["hero_shrimp"].hide_render = True
    FX["mini"].hide_render = not mini
    for o, c in FX["tyre_list"]: o.hide_render = not tyres
    n = int(len(FX["berries"]) * berries)
    for i, b in enumerate(FX["berries"]): b.hide_render = i >= n
    for o in (FX["nest"],): o.hide_render = not nest
    for o in FX["egg"].children: o.hide_render = not nest
    for o in FX["chick"].children: o.hide_render = not nest

# ================================================================ shots
GROUPS = []
def group(first):
    def deco(fn): GROUPS.append((first, fn)); return fn
    return deco
def cam(t, keys, sh=None):
    p, g, fv = M.path(t, keys)
    if sh is not None: p = p + sh; g = g + sh * 0.6
    M.look(p, g, fv)
PK = "#ff6fa8"; BL = "#7fa8ff"; OR = "#ffb347"; RD = "#ff4a3a"

def s_q(t, s0, s1):
    show_only("lagoon"); lagoon_light(); flamingo_reset(); lagoon_props(berries=1.0, tyres=False)
    tb = WW("q", "blue", 1, 0.85); m = FL["fl"]["mat"]; setv(m, "blue", sm(clamp((t - tb) / 0.35)) * (1 - sm(clamp((t - KT("grey")) / 0.2))))
    fl_pose("fl", dip=0.12 * sm(span(t, s0, s0 + 1.5)), look=-0.15, sway_t=t)
    cam(t, [(s0, (1.5, -2.5, 0.75), (0.0, -0.35, 0.62), 38), (s1, (1.05, -1.9, 0.62), (0.0, -0.35, 0.7), 38)])
    W_["dof"] = V((0, -0.3, 0.7)); W_["fstop"] = 2.0
    BIG(t, "BLUE?", tb, s1, px=150, color=BL)
@group("q")
def g_q(t, s0, s1): s_q(t, s0, s1)

def s_grey(t, s0, s1):
    show_only("lagoon"); lagoon_light(); flamingo_reset(); lagoon_props(berries=1.0, tyres=False, nest=True)
    fl_pose("fl", sway_t=t)
    tc = s0 + 0.9; u = t - tc; eg = FX["egg"]; ck = FX["chick"]
    # the egg rocks, then the chick pushes the shell off and stands up in the nest
    eg.rotation_euler = (0.12 * math.sin(t * 25) * clamp(1 - abs(u) / 0.6), 0, 0)
    eg.hide_render = False
    for o in eg.children: o.hide_render = u > 0.15
    up = sm(clamp((u - 0.1) / 0.6)); ck.location.z = FX["chick_z"] - 0.07 * (1 - up); ck.scale = (ck.scale.x,) * 3
    for o in ck.children: o.hide_render = u < 0.1
    nc = V((2.6, 1.8, 0.16))
    cam(t, [(s0, nc + V((0.0, -0.46, 0.27)), nc + V((0, 0, 0.17)), 28), (s1, nc + V((0.06, -0.36, 0.25)), nc + V((0, 0, 0.18)), 28)])
    W_["dof"] = nc; W_["fstop"] = 2.8
    BIG(t, "BORN GREY", WW("grey", "grey", 0, 0.8), s1 + 0.3, px=120, color="#d8d8d8")
@group("grey")
def g_grey(t, s0, s1): s_grey(t, s0, s1)

def s_food(t, s0, s1):
    show_only("lagoon"); lagoon_light(); flamingo_reset(); lagoon_props(berries=0, tyres=False)
    fl_pose("fl", dip=0.9, look=0.25 * math.sin(t * 1.8), sway_t=t)
    hs_ = FX["hero_shrimp"]; hs_.hide_render = False; hs_.rotation_euler = (0.25, 0.1, 0.6 * (t - s0)); hs_.location.z = 0.55 + 0.01 * math.sin(t * 2)
    bt = hs_.location.copy(); W_["dof"] = bt; W_["fstop"] = 2.0
    cam(t, [(s0, bt + V((0.05, -0.36, 0.06)), bt, 34), (s1, bt + V((0.12, -0.27, 0.05)), bt, 34)])
    M.lab(t, bt + V((0.1, -0.1, -0.05)), "brine shrimp + algae", WW("food", "algae", 0, 0.3), s1, color=OR)
    BIG(t, "CAROTENOIDS", WW("food", "carot", 0, 0.8), s1 + 0.2, px=110, color=OR)
@group("food")
def g_food(t, s0, s1): s_food(t, s0, s1)

def s_liver(t, s0, s1):
    show_only("lagoon"); lagoon_light(); lagoon_props(berries=0, tyres=False)
    m = FL["fl"]["mat"]; setv(m, "sat", 1.0); setv(m, "pale", 0); setv(m, "blue", 0)
    w = sm(span(t, s0 + 0.2, s1 - 0.2)); setv(m, "wave", w); setv(m, "glow", 6.0 * (1 - sm(span(t, s1 - 0.6, s1))))
    fl_pose("fl", sway_t=t)
    cam(t, [(s0, (1.9, -2.4, 1.0), (0, 0, 0.72), 40), (s1, (2.2, -1.6, 0.95), (0, 0, 0.72), 40)])
    BIG(t, "LIVER → FEATHERS", s0 + 0.3, s1, px=96, color=PK)
@group("liver")
def g_liver(t, s0, s1): s_liver(t, s0, s1)

def s_pale(t, s0, s1):
    show_only("lagoon"); lagoon_light(); flamingo_reset(); lagoon_props(berries=1 - sm(span(t, s0, s0 + 2.4)), tyres=False)
    pk = [s0 + 0.3, s0 + 1.1, s0 + 1.9]; dip = max([math.sin(math.pi * clamp((t - a) / 0.75)) for a in pk] + [0]) * 0.55
    fp = sm(span(t, WW("pale", "fade", 0, 0.6) - 0.2, WW("pale", "fade", 0, 0.6) + 1.4)); setv(FL["fl"]["mat"], "pale", 0.85 * fp)
    fl_pose("fl", dip=dip + 0.25 * fp, look=-0.1, tilt=0.25 * fp, sway_t=t)
    cam(t, [(s0, (1.3, -2.1, 0.8), (0, -0.4, 0.62), 40), (s1, (1.6, -2.6, 0.9), (0, -0.3, 0.7), 40)])
    BIG(t, "DIFFERENT PIGMENT", WW("pale", "different", 0, 0.3), WW("pale", "fade", 0, 0.6), px=92, color=BL)
    BIG(t, "😢" if False else "SAD & PALE", WW("pale", "fade", 0, 0.6) + 0.4, s1 + 0.2, px=100, color="#ffffff")
@group("pale")
def g_pale(t, s0, s1): s_pale(t, s0, s1)

def s_tyres(t, s0, s1):
    show_only("lagoon"); lagoon_light(); flamingo_reset(); lagoon_props(berries=0, tyres=True)
    bul = -1.0; tg0 = WW("tyres", "four", 0, 0.55) - 0.2
    for i, (o, c) in enumerate(FX["tyre_list"]):
        g = gulp(t, o, c, 1.0, tg0 + i * 0.55, dur=0.4)
        if g >= 0: bul = g
    fl_pose("fl", dip=0.25, look=0.35, gulp=bul, gulp_r=1.6 if bul >= 0 else 0, sway_t=t)
    cam(t, [(s0, (2.4, -2.4, 0.9), (0.4, -0.3, 0.6), 42), (s1, (2.0, -2.0, 1.0), (0.2, -0.2, 0.8), 42)])
    n = sum(1 for i in range(4) if t > tg0 + i * 0.55 + 0.4); BIG(t, f"TYRES: {n}/4", tg0, s1, px=90, color="#ffffff") if n else None
# (cut by the owner) @group("tyres")
def g_tyres(t, s0, s1): s_tyres(t, s0, s1)

def car_place(x):
    c = FX["car"]; c.location = (x, 40, 0.05); c.rotation_euler = (0, 0, 0 if FX["car_long_x"] else math.pi / 2)
def s_chiron(t, s0, s1, drive=False):
    show_only("car"); lagoon_light(0.15); car_place(25); FX["cg"].data.materials[0] = FX["cg_road"]
    for d in FX["dust"]: d.hide_render = True
    c = V((25, 40, 0.6)); a = lerp(-0.9, 0.5, sm(span(t, s0, s1 + 1.5)))
    p = c + V((math.cos(a) * 6.2, math.sin(a) * 6.2 - 0.0, 0.5 - 0.3 * math.sin(a)))
    p = V((c.x + 6.0 * math.sin(a), c.y - 6.0 * math.cos(a), 0.55))
    M.look(p, c + V((0, 0, 0.35)), 40)
    BIG(t, "FLAMINGUGATTI", s0 + 0.2, s1 + 4, px=104, color=PK, sub="CHIRON")
# (cut by the owner) @group("chiron")
def g_chiron(t, s0, s1): s_chiron(t, s0, s1)
def s_hp(t, s0, s1):
    show_only("car"); lagoon_light(0.15); FX["cg"].data.materials[0] = FX["cg_road"]
    u = max(0.0, t - (s0 + 0.3)); x = 25 + 0.5 * 9.0 * u * u   # ~0-100 km/h in 2.4 s (the real Chiron's figure)
    car_place(x)
    for i, d in enumerate(FX["dust"]):
        age = (i + 1) * 0.12; xd = 25 + 0.5 * 9.0 * max(0, u - age) ** 2
        d.location = (xd - 2.4, 40 + 0.0, 0.6 + 0.6 * age); r = 0.6 + 2.0 * age; d.scale = (r * 1.4, r, r * 0.8); d.hide_render = u < age
    setv(FX["dust_m"], "val", 0.8)
    xc = FX["car"].location.x; M.look(V((xc - 3.0 - 1.5 * min(u, 2), 33.8, 0.55)), V((xc + 0.5, 40, 0.55)), 40)
    BIG(t, "1,500 PS", s0 + 0.2, s1, px=130, color="#ffffff", sub="of pure pink")
# (cut by the owner) @group("hp")
def g_hp(t, s0, s1): s_hp(t, s0, s1)

def s_bomb(t, s0, s1):
    """The egg-sized Tsar Bomba sits where the berries were; she looks, pecks it up, gulps. Ominous light."""
    show_only("lagoon"); lagoon_light(0.5); flamingo_reset(); lagoon_props(berries=0, tyres=False, mini=True)
    mb = FX["mini"]; p0 = V((0.0, -0.62, 0.17)); tg = s1 - 0.75
    g = gulp(t, mb, p0, 1.0, tg, dur=0.45)
    fl_pose("fl", dip=0.35 * sm(span(t, s0, s0 + 1.0)), look=0.0, gulp=g, gulp_r=1.2 if g >= 0 else 0, sway_t=t)
    cam(t, [(s0, (0.55, -1.45, 0.35), (0.0, -0.62, 0.2), 34), (s1, (0.35, -1.1, 0.3), (0.0, -0.5, 0.35), 34)])
    W_["dof"] = p0; W_["fstop"] = 2.2
    M.lab(t, p0 + V((0.0, 0, 0.06)), "hydrogen bomb (egg size)", s0 + 0.3, tg, color=RD)
@group("bomb")
def g_bomb(t, s0, s1): s_bomb(t, s0, s1)

def s_tsar(t, s0, s1):
    """TSAR FLAMBOMBA: the hero shot (also the thumbnail frame). Red dusk, camera shake on the shout."""
    show_only("hero", "car"); lagoon_light(0.9)
    M.sky(k=1.0, elev=1.2, azim=290, strength=0.6, sun=0.0, sun_rgb=(1, 0.35, 0.15), night=0.0, fog=420, fog_rgb=(0.55, 0.2, 0.12))
    sn = FX["sun"]; sn.data.energy = 3.2; sn.data.color = (1.0, 0.38, 0.2); sn.rotation_euler = Euler((math.radians(84), 0, math.radians(110)))
    FX["cg"].data.materials[0] = FX["cg_burnt"]
    for d in FX["dust"]: d.hide_render = True
    FX["car"].location = (500, 500, -50)
    # the transformation: she swells and glows on "She'd become the...", the pink bomb bursts out of her on "TSAR"
    tr = WW("tsar", "tsar", 0, 0.45); ta = s0 - 0.05; u = clamp((t - ta) / max(0.3, tr - ta))
    full = FX["fb_full"]; piv = FX["bomb_piv"]; neck = FX["hero_neck"]
    sw = 1 + 0.55 * sm(u) + 0.06 * math.sin(t * 38) * u          # swelling, trembling
    full.scale = (2.2 * sw, 2.2 * sw * 1.15, 2.2 * (1 + 0.25 * sm(u)))
    full.hide_render = t > tr + 0.04
    m_ = FL["fl"]["mat"]; setv(m_, "glow", 6.0 * sm(u) ** 2 if t <= tr + 0.04 else 0.0)
    b = clamp((t - (tr - 0.12)) / 0.35); bs = 0.05 + 0.95 * b + 0.12 * math.sin(b * math.pi) if b > 0 else 0.001
    piv.scale = (bs,) * 3; neck.hide_render = b <= 0
    for o in piv.children: o.hide_render = b <= 0
    FX["morph_flash"].energy = 4e4 * math.exp(-((t - tr) / 0.12) ** 2) + 3e3 * sm(u) * (t < tr)
    M.fill(t, tr, (255, 230, 240), 0.08)
    c = V((0, 40, 2.2)); sh = shake(t, s0, s1 + 0.5, 0.06) + shake(t, tr, tr + 0.6, 0.12)
    cam(t, [(s0, (4.5, 34.5, 0.6), c, 46), (s1, (3.6, 35.6, 0.7), c + V((0, 0, 0.4)), 46)], sh)
    BIG(t, "TSAR", tr, s1 + 0.3, px=170, color=RD, y=230); BIG(t, "FLAMBOMBA", WW("tsar", "flamb", 0, 0.7), s1 + 0.3, px=118, color=PK, y=420)
@group("tsar")
def g_tsar(t, s0, s1):
    tf = KE("tsar") - 0.55
    if t < tf: s_tsar(t, s0, s1)
    else: s_flight(t, tf, KT("run"), WW("run", "megat", 0, 0.25) - 0.05)

def s_flight(t, s0, s1, tdrop):
    """Over San Francisco at 500 m: she flies east toward downtown and the bomb drops from her rear; the chute opens."""
    show_only("sf", "flight"); M.sky(k=1.0, elev=30, azim=230, strength=0.5, sun=3.0, sun_rgb=(1, 0.9, 0.8), night=0.0, fog=9000)
    try: M.traffic_state(k=0.0)
    except Exception: pass
    sp = 14.0; x = -1800 + sp * (t - s0); P = V((x, -300, 520))
    b = FX["bird"]; b.location = P - FX["bird_c"] * 0; b.rotation_euler = (0, 0, BIRD_RZ)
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
BIRD_RZ = 0.0
def s_park(t, s0, s1, trun):
    """Alamo Square: they look up (the chute in the sky), then everyone runs, screaming, toward the camera."""
    show_only("sf", "park"); M.sky(k=1.0, elev=30, azim=230, strength=0.5, sun=3.0, sun_rgb=(1, 0.9, 0.8), night=0.0, fog=9000)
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

@group("run")
def g_run(t, s0, s1):
    tev = WW("run", "every", 0, 0.55); tdrop = WW("run", "megat", 0, 0.25) - 0.1; tb = KE("run") + 0.6
    if t < tev: s_flight(t, KE("tsar") - 0.55, s1, tdrop)
    elif t < tb: s_park(t, tev, tb, tev + 0.1)
    elif t < tb + 0.5: s_park(t, tev, tb, tev + 0.1); boom_state(t, tb); show_only("sf", "park", "boom"); M.fill(t, tb + 0.1, (255, 255, 255), 0.5)
    else:
        show_only("sf", "boom", "park"); M.sky(k=1.0, elev=24, azim=40, strength=0.45, sun=2.5, sun_rgb=(1, 0.8, 0.6), night=0.0, fog=30000)
        boom_state(t, tb); u = t - tb; s_park_people(t, tev + 0.1)
        pk_ = FX["park"]; d_ = V((-0.79, -0.62, 0)); run_d = 5.4 * (t - tev - 0.1) + 7.0
        cp_ = pk_ + d_ * run_d; cp_.z = M.GZ(cp_.x, cp_.y) + 1.5
        tg_ = pk_.lerp(V((0, 0, 700 + 900 * sm(clamp(u / 4)))), 0.0) + V((0, 0, 0)); aim = (V((0, 0, 500 + 700 * sm(clamp(u / 4)))) - cp_).normalized()
        M.look(cp_ + shake(t, tb, tb + 3, 0.12 * math.exp(-u)), cp_ + aim * 30 + V((0, 0, -2.2)), 50)
        M.fill(t, KT("end") - 0.15, (255, 255, 255), 0.4)

@group("end")
def g_end(t, s0, s1):
    show_only("lagoon"); lagoon_light(1.0); flamingo_reset(); lagoon_props(berries=0, tyres=False)
    fl_pose("fl", look=-0.35, sway_t=t)
    cam(t, [(s0, (1.4, -2.2, 0.75), (0, -0.2, 0.78), 40), (s1 + 1, (2.6, -3.8, 1.0), (0, -0.2, 0.8), 40)])
    BIG(t, "ORBITRANSFER.COM", s0 + 0.2, s1 + 2, px=92, color="#ffffff", sub="NOW YOU KNOW", y=420)

# ---- the first 5 s: thumbnail frame + a fast trailer of the whole film (owner rule 2026-12-20)
TRAILER = [(1.3, "tsar", 0.6), (0.5, "q", 0.95), (0.45, "grey", 0.75), (0.45, "food", 0.6), (0.5, "pale", 0.8),
           (0.45, "bomb", 0.85), (0.55, "tsar", 0.3), (0.5, "run", 0.25), (0.6, "run", 0.95)]
@group("hook")
def g_hook(t, s0, s1):
    s1 = KT("q"); T_ = 0.0; tot = sum(d for d, _, _ in TRAILER); sc_ = (s1 - 0.05) / tot
    for d, k, u in TRAILER:
        d *= sc_
        if t < T_ + d or (d, k, u) == TRAILER[-1]:
            src = FR(k, u) + (t - T_) * 0.6
            if k == "run" and u > 0.9: src = KE("run") + 2.2 + (t - T_)
            idx = [kk for kk, _ in GROUPS].index(k); GROUPS[idx][1](src, KT(k), KT(ORDER[ORDER.index(k) + 1]) if ORDER.index(k) + 1 < len(ORDER) else DUR)
            M.OV.clear()
            if k == "tsar" and T_ == 0: BIG(t, "TSAR", 0, 99, px=170, color=RD, y=230); BIG(t, "FLAMBOMBA", 0, 99, px=118, color=PK, y=420); BIG(t, "?", 0, 99, px=140, y=1500)
            M.fill(t, T_ + d, (255, 255, 255), 0.06)
            return
        T_ += d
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
