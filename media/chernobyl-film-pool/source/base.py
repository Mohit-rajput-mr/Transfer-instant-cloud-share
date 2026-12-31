# Shared pieces of the Chernobyl film: shader helpers, lava, dressed people, sculpted meshes, prop imports.
import numpy as np
from core import *
from core import _img
import people as PP
from people import avatar, act, turn_head, stand, hold, grip, H, tick
def mesh_obj(name, verts, faces, mat, cl, smooth=False):
    import core; return core.mesh_obj(name, verts, faces, mat, smooth, cl)
def nodes(m): return m.node_tree.nodes, m.node_tree.links
def valnode(m, key, v=0.0): N, L = nodes(m); x = N.new("ShaderNodeValue"); x.outputs[0].default_value = v; m[key] = x.name; return x.outputs[0]
def setv(m, key, v): m.node_tree.nodes[m[key]].outputs[0].default_value = v
def mth(N, L, op, a, b=0.0, c=0.0, cl=False):
    q = N.new("ShaderNodeMath"); q.operation = op; q.use_clamp = cl
    for i, z in enumerate((a, b, c)):
        if isinstance(z, (int, float)): q.inputs[i].default_value = z
        else: L.new(z, q.inputs[i])
    return q.outputs[0]
def mixc(N, L, f, a, b, bt="MIX"):
    x = N.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = bt
    for s, z in (("Factor", f), ("A", a), ("B", b)):
        if isinstance(z, (int, float)): x.inputs[s].default_value = z
        elif isinstance(z, tuple): x.inputs[s].default_value = (*z[:3], 1)
        else: L.new(z, x.inputs[s])
    return x.outputs["Result"]
def noise_n(N, L, vec, scale, detail=6, rough=.55): q = N.new("ShaderNodeTexNoise"); q.inputs["Scale"].default_value = scale; q.inputs["Detail"].default_value = detail; q.inputs["Roughness"].default_value = rough; L.new(vec, q.inputs["Vector"]); return q.outputs["Fac"]
def ramp(N, L, f, stops):
    r = N.new("ShaderNodeValToRGB"); L.new(f, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
    return r.outputs[0]
def glow_mat(name, rgb, strength=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); N.remove(N["Principled BSDF"]); em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*rgb, 1); em.inputs[1].default_value = strength; m["em"] = em.name
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); return m, mx.inputs["Fac"]
def npz(name, obj, mat, cl, mw=None):
    z = np.load(os.path.join(ROOT, "sculpt", name + ".npz")); v = z["v"].astype(np.float32) / 1000; f = z["f"]; me = bpy.data.meshes.get("npz_" + name)
    if not me: me = bpy.data.meshes.new("npz_" + name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3)); me.polygons.foreach_set("use_smooth", np.ones(len(f), bool)); me.update(calc_edges=True)
    me = me.copy(); me.materials.append(mat); o = bpy.data.objects.new(obj, me); cl.objects.link(o)
    if mw: o.matrix_world = mw
    return o
def quick(m, rgb):
    """Bounced light sees a plain colour instead of the whole shader (much faster, same look)."""
    N, L = nodes(m); out = N["Material Output"].inputs["Surface"]; full = out.links[0].from_socket; lp = N.new("ShaderNodeLightPath"); d = N.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (*rgb, 1); mx = N.new("ShaderNodeMixShader"); L.new(lp.outputs["Is Camera Ray"], mx.inputs[0]); L.new(d.outputs[0], mx.inputs[1]); L.new(full, mx.inputs[2]); L.new(mx.outputs[0], out); return m
def lava_mat(name="lava", sand=0.0):
    """Cold fuel lava: black-brown glassy crust, dusty on the up-facing sides, tiny glints. 'heat' 0..1 = glowing hot; 'sand' 0..1 = weathered to dust."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; ge = N.new("ShaderNodeNewGeometry"); hot = valnode(m, "heat"); sd = valnode(m, "sand", sand)
    n1 = noise_n(N, L, tc, 3.1); n2 = noise_n(N, L, tc, 19, 9, .62); n3 = noise_n(N, L, tc, 130, 5, .7); pt = ge.outputs["Pointiness"]
    base = ramp(N, L, mth(N, L, "ADD", mth(N, L, "MULTIPLY", n1, .55), mth(N, L, "MULTIPLY", n2, .5)), [(.30, (.004, .0036, .0036)), (.52, (.014, .0115, .010)), (.70, (.042, .030, .022)), (.88, (.10, .078, .058))])
    base = mixc(N, L, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", pt, .50), 9.0, cl=True), base, (.105, .086, .068))                          # worn, lighter edges
    base = mixc(N, L, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", .49, pt), 14.0, cl=True), base, (.004, .0035, .003))                        # black creases
    up = N.new("ShaderNodeSeparateXYZ"); L.new(ge.outputs["Normal"], up.inputs[0]); dust = mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", up.outputs[2], .25), 1.5, cl=True), mth(N, L, "ADD", mth(N, L, "MULTIPLY", n2, .9), .05), cl=True); dust = mth(N, L, "MULTIPLY", dust, mth(N, L, "ADD", .13, mth(N, L, "MULTIPLY", sd, 1.4)), cl=True)
    col = mixc(N, L, dust, base, (.23, .20, .165)); L.new(col, b.inputs["Base Color"])
    rg = mth(N, L, "ADD", mth(N, L, "MULTIPLY", n2, .50), mth(N, L, "ADD", .04, mth(N, L, "MULTIPLY", dust, .6)), cl=True); L.new(mth(N, L, "ADD", rg, mth(N, L, "MULTIPLY", sd, .4), cl=True), b.inputs["Roughness"]); b.inputs["Specular IOR Level"].default_value = .55
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .75; bp.inputs["Distance"].default_value = .008; L.new(mth(N, L, "ADD", n2, mth(N, L, "MULTIPLY", n3, .45)), bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    vo = N.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 5.5; wv = N.new("ShaderNodeVectorMath"); L.new(tc, wv.inputs[0]); nc = N.new("ShaderNodeTexNoise"); nc.inputs["Scale"].default_value = 4; L.new(tc, nc.inputs["Vector"]); sc = N.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; sc.inputs["Scale"].default_value = .35; L.new(nc.outputs["Color"], sc.inputs[0]); L.new(sc.outputs[0], wv.inputs[1]); L.new(wv.outputs[0], vo.inputs["Vector"])
    crack = mth(N, L, "SUBTRACT", 1.0, mth(N, L, "MULTIPLY", vo.outputs["Distance"], 6.5), cl=True); g = mth(N, L, "ADD", mth(N, L, "MULTIPLY", mth(N, L, "POWER", crack, 2.2), hot), mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", mth(N, L, "ADD", hot, mth(N, L, "MULTIPLY", n1, .6)), .85, cl=True), 1.6), cl=True)
    L.new(ramp(N, L, g, [(0, (0, 0, 0)), (.22, (.35, .012, 0)), (.55, (1, .13, .008)), (.85, (1, .42, .06)), (1, (1, .78, .35))]), b.inputs["Emission Color"]); L.new(mth(N, L, "MULTIPLY", g, 9.0), b.inputs["Emission Strength"]); m.cycles.emission_sampling = "NONE"; return quick(m, (.05, .043, .037))
def prop(name, cl, keep=None, src="ph", mw=None):
    p = A("ph", name, name + ".gltf") if src == "ph" else A("glb", name + ".glb"); return glb_mesh(p, name, cl, keep, mw)
def dup(o, name, cl, loc=(0, 0, 0), rot=(0, 0, 0), s=1.0): q = bpy.data.objects.new(name, o.data); cl.objects.link(q); q.location = loc; q.rotation_euler = rot; q.scale = (s, s, s) if isinstance(s, (int, float)) else s; return q
def fit(o, size, axis=2, floor=True):
    """Rescale a mesh so that it measures `size` along `axis`; centred, standing on z = 0 (or centred in z)."""
    n = len(o.data.vertices); c = np.zeros(n * 3, np.float32); o.data.vertices.foreach_get("co", c); c = c.reshape(-1, 3); lo, hi = c.min(0), c.max(0); k = size / (hi[axis] - lo[axis]); m = (lo + hi) / 2; m[2] = lo[2] if floor else m[2]; o.data.vertices.foreach_set("co", ((c - m) * k).ravel()); o.data.update(); return o
# ---------------------------------------------------------------- people in Soviet work clothes
def redress(P, tint, dirt=.25, rough=.85, wet=False):
    """The blue overall becomes cloth of another colour (only the blue parts: skin and boots keep theirs)."""
    for m in P["body"].data.materials:
        if not m or not m.name.split(".")[0].endswith("_body"): continue
        N, L = nodes(m); b = N["Principled BSDF"]; src = b.inputs["Base Color"].links[0].from_socket; s = N.new("ShaderNodeSeparateColor"); L.new(src, s.inputs[0]); lum = mth(N, L, "ADD", mth(N, L, "MULTIPLY", s.outputs[2], .75), mth(N, L, "MULTIPLY", s.outputs[1], .5)); k = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", mth(N, L, "SUBTRACT", s.outputs[2], s.outputs[0]), .03), 14.0, cl=True)
        q = N.new("ShaderNodeCombineColor"); [L.new(mth(N, L, "MULTIPLY", mth(N, L, "MINIMUM", mth(N, L, "MULTIPLY", lum, 1.9), 1.25), t), q.inputs[i]) for i, t in enumerate(tint)]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; n = noise_n(N, L, tc, 5, 8, .65); col = mixc(N, L, k, src, q.outputs[0]); col = mixc(N, L, mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", n, .42), 4.0, cl=True), dirt * 1.6, cl=True), col, (.07, .058, .045)); L.new(col, b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = .28 if wet else rough
        if wet: b.inputs["Coat Weight"].default_value = .5; b.inputs["Coat Roughness"].default_value = .15
def mask_on(P, cl, glow=False):
    """A real GP-5 gas mask over the head; follows the head bone through mask_tick()."""
    o = MASK["src"]; q = bpy.data.objects.new(P["arm"].name + "_gp5", o.data); cl.objects.link(q); P["mask"] = q; a = P["arm"]; tick(); hb = a.pose.bones["Bip01 Head"]; R = Matrix.Rotation(math.radians(P["rz"]), 4, "Z"); top = max((a.matrix_world @ a.pose.bones[n].tail).z for n in ("Bip01 Head",)); c = a.matrix_world @ hb.head
    o_ = P["body"]; o_.data = o_.data.copy(); me = o_.data; me.materials.append(GONE()); gi = len(me.materials) - 1; ab = a.data.bones["Bip01 Head"]; nm = {"Bip01 Head"} | {b.name for b in ab.children_recursive}; gs = {q.index for q in o_.vertex_groups if q.name in nm}; hd = {v.index for v in me.vertices if sum(q.weight for q in v.groups if q.group in gs) > .5}     # rubber covers the whole head: what is under it (and the hat) goes
    lim = c.z - .035; top_ = c.z + .205; mw = o_.evaluated_get(bpy.context.evaluated_depsgraph_get()); W = [(mw.matrix_world @ v.co).z for v in mw.data.vertices]
    for p in me.polygons:
        if all(i in hd for i in p.vertices) and min(W[i] for i in p.vertices) > lim: p.material_index = gi
    P["mk"] = (a.matrix_world @ hb.matrix).inverted() @ Matrix.Translation(c + R @ V((0, -.012, top_ - c.z))) @ R; mask_tick(P); return q
MASK = {}
def GONE():
    m = bpy.data.materials.get('gone')
    if not m: m = bpy.data.materials.new('gone'); m.use_nodes = True; N, L = nodes(m); t = N.new('ShaderNodeBsdfTransparent'); L.new(t.outputs[0], N['Material Output'].inputs['Surface'])
    return m
def mask_tick(P): tick(); P["mask"].matrix_world = P["arm"].matrix_world @ P["arm"].pose.bones["Bip01 Head"].matrix @ P["mk"]
def load_mask(cl):
    """The GP-5, 36 cm from crown to filter, facing -y; its round glasses become dark glass."""
    o = glb_mesh(A("glb", "gp5.glb"), "gp5src", cl, keep=lambda o: True); n = len(o.data.vertices); c = np.zeros(n * 3, np.float32); o.data.vertices.foreach_get("co", c); c = c.reshape(-1, 3); lo, hi = c.min(0), c.max(0); k = .36 / (hi[2] - lo[2]); g = glass("gpg", (.02, .03, .03), .04); b = g.node_tree.nodes["Principled BSDF"]; b.inputs["Transmission Weight"].default_value = 0; b.inputs["Base Color"].default_value = (.006, .008, .008, 1); b.inputs["Specular IOR Level"].default_value = .8
    o.data.materials.append(g); gi = len(o.data.materials) - 1; my = -2348.73; E = [(13.2, my - 4.25, 127.2), (13.2, my + 4.25, 127.2)]
    for p in o.data.polygons:
        q = p.center
        if any(math.hypot((q.y - e[1]) / 2.55, (q.z - e[2]) / 3.35) < 1 and q.x > 9.5 for e in E): p.material_index = gi
    m = np.array([(lo[0] + 15.6) / 2, my, 0]); c = (c - m) * k; c[:, 2] -= 145.821 * k; c = np.stack([c[:, 1], -c[:, 0], c[:, 2]], 1); o.data.vertices.foreach_set("co", c.astype(np.float32).ravel()); o.data.update(); o.hide_render = True; MASK["src"] = o; return o
def in_hand(P, side, o, off=(0, 0, 0), rot=(0, 0, 0)):
    """Keeps object o in the hand (offsets in metres / radians, in the person's own turned frame)."""
    tick(); h = bone_head(P["arm"], f"Bip01 {side} Finger1"); R = Matrix.Rotation(math.radians(P["rz"]), 4, "Z"); o.matrix_world = Matrix.Translation(h + (R @ V(off))) @ R @ Euler(rot).to_matrix().to_4x4()
WD_ = {}
def sst(a, b, x): x = min(1.0, max(0.0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
def sky(name, rot=0.0, s=1.0, tint=(1, 1, 1)):
    """The world of the shot: 'black' or one of the HDRIs."""
    w = WD_.get(name)
    if not w:
        w = bpy.data.worlds.new("wd_" + name); w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; WD_[name] = w; b = N["Background"]
        if name != "black": e = N.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(A("hdri", name + ".exr"), check_existing=True); mp = N.new("ShaderNodeMapping"); mp.name = "rot"; tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["Generated"], mp.inputs[0]); L.new(mp.outputs[0], e.inputs[0]); x = N.new("ShaderNodeMix"); x.name = "tint"; x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs["Factor"].default_value = 1; L.new(e.outputs[0], x.inputs["A"]); L.new(x.outputs["Result"], b.inputs[0])
        else: b.inputs[0].default_value = (0, 0, 0, 1)
    if name != "black": w.node_tree.nodes["rot"].inputs["Rotation"].default_value[2] = math.radians(rot); w.node_tree.nodes["tint"].inputs["B"].default_value = (*tint, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = s; bpy.context.scene.world = w
def start():
    reset_core(); make_camera(); s = bpy.context.scene; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"; c = s.cycles; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 24; sky("black")
