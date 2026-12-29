# The ending: what the Big Void could be. Each idea is its own set, built to real proportions and dressed with museum scans
# (models.json: Tutankhamun's canopic shrine, coffins, statues, jars). Theories, not finds: the film says so on screen.
#   TRE the treasure room some people imagine · HALL a second Grand Gallery · RAMP the hauling ramp (Kate Spence) · parts for the cutaway
from core import *
from robot import curve2d, circ, rbox, link
from stone import limestone, sheet, fbm, nz
from rooms import glb, ph, dup, place, ground, TR, SC, H, block_wall
from giza import G, CAV, XC, VOID, A26, grow_line
from PIL import Image, ImageOps
I = {}
RUP = (0, math.sin(A26), math.cos(A26))       # ramp and gallery are modelled level; this camera 'up' gives back their 26 degree climb
def gild(o, k=1.0, rough=0.27, tone=(1.0, 0.64, 0.22), low=0.22, metal=None):
    """Lay gold leaf over a scan: its own colour still darkens the grooves and shows where the leaf has worn."""
    for m in o.data.materials:
        nt = m.node_tree; N = nt.nodes; b = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
        if b is None: continue
        bi = b.inputs["Base Color"]
        if bi.is_linked: src = bi.links[0].from_socket
        else: q = N.new("ShaderNodeRGB"); q.outputs[0].default_value = bi.default_value; src = q.outputs[0]
        bw = N.new("ShaderNodeRGBToBW"); link(nt, src, bw.inputs[0]); r = N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = 0.03; r.inputs["From Max"].default_value = 0.42; r.inputs["To Min"].default_value = low; r.inputs["To Max"].default_value = 1.0; link(nt, bw.outputs[0], r.inputs["Value"])
        g = N.new("ShaderNodeMix"); g.data_type = "RGBA"; g.blend_type = "MULTIPLY"; g.inputs["Factor"].default_value = 1; g.inputs["A"].default_value = (*tone, 1); link(nt, r.outputs[0], g.inputs["B"])
        x = N.new("ShaderNodeMix"); x.data_type = "RGBA"; x.inputs["Factor"].default_value = k; link(nt, src, x.inputs["A"]); link(nt, g.outputs["Result"], x.inputs["B"]); link(nt, x.outputs["Result"], bi)
        for nm, v in (("Metallic", min(1.0, k * 1.05)), ("Roughness", rough)):
            for l in list(b.inputs[nm].links): nt.links.remove(l)
            b.inputs[nm].default_value = v
        bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.35; bp.inputs["Distance"].default_value = 0.004; link(nt, bw.outputs[0], bp.inputs["Height"])
        if b.inputs["Normal"].is_linked: link(nt, b.inputs["Normal"].links[0].from_socket, bp.inputs["Normal"])
        link(nt, bp.outputs[0], b.inputs["Normal"])
    return o
def relic(key, cl, h, rot=None, keep=None):
    """A museum scan standing on the ground, h metres tall."""
    o = glb(key, cl, keep=keep, name=key)
    if rot: o.data.transform(Matrix.Rotation(math.radians(rot), 4, "Z"))
    for m in o.data.materials:   # some museum files glow or tint their highlights: a relic only reflects
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if b:
            if b.inputs["Emission Color"].is_linked and b.inputs["Emission Strength"].default_value > 0: link(m.node_tree, b.inputs["Emission Color"].links[0].from_socket, b.inputs["Base Color"])      # the file kept its photo there
            if not b.inputs["Roughness"].is_linked: b.inputs["Roughness"].default_value = max(0.5, b.inputs["Roughness"].default_value)
            for l in list(b.inputs["Metallic"].links): m.node_tree.links.remove(l)
            b.inputs["Metallic"].default_value = 0
            for nm in ("Emission Color", "Specular Tint"):
                for l in list(b.inputs[nm].links): m.node_tree.links.remove(l)
            b.inputs["Emission Strength"].default_value = 0; b.inputs["Specular Tint"].default_value = (1, 1, 1, 1)
    ground(o); z = max(v.co.z for v in o.data.vertices); o.data.transform(SC(h / z)); return o
def granite(name="granite", s=1.1, a=(1.55, 1.12, 0.98), b_=(1.05, 0.88, 0.80)):
    """Aswan granite: one polished slab of the scanned texture, mirrored so no joint shows, warmed to the pink of the King's Chamber."""
    im = Image.open(A("tex", "granite_tile_03", "diff.jpg")).convert("RGB"); w = im.width // 3; t = im.crop((w + 24, w // 2 + 24 if False else 24, 2 * w - 24, im.height // 2 - 24)); q = Image.new("RGB", (t.width * 2, t.height * 2)); q.paste(t, (0, 0)); q.paste(ImageOps.mirror(t), (t.width, 0)); q.paste(ImageOps.flip(t), (0, t.height)); q.paste(ImageOps.flip(ImageOps.mirror(t)), (t.width, t.height))
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / s,) * 3; link(nt, tc.outputs["Object"], mp.inputs[0]); x = N.new("ShaderNodeTexImage"); x.image = pil_img(name + "_i", q); x.projection = "BOX"; x.projection_blend = 0.25; link(nt, mp.outputs[0], x.inputs[0])
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.3; n.inputs["Detail"].default_value = 6; link(nt, tc.outputs["Object"], n.inputs[0]); r = N.new("ShaderNodeMix"); r.data_type = "RGBA"; r.inputs["A"].default_value = (*a, 1); r.inputs["B"].default_value = (*b_, 1); link(nt, n.outputs[0], r.inputs["Factor"]); mu = N.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; mu.inputs["Factor"].default_value = 1; link(nt, x.outputs[0], mu.inputs["A"]); link(nt, r.outputs["Result"], mu.inputs["B"]); link(nt, mu.outputs["Result"], b.inputs["Base Color"])
    f = N.new("ShaderNodeTexNoise"); f.inputs["Scale"].default_value = 60; f.inputs["Detail"].default_value = 6; link(nt, tc.outputs["Object"], f.inputs[0]); bp = N.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.006; bp.inputs["Strength"].default_value = 0.6; link(nt, f.outputs[0], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"]); b.inputs["Roughness"].default_value = 0.62; return m
def rough_block(name, size, mat, cl, seed=0, amp=0.02, cuts=26):
    """A hand-dressed block: uneven faces, worn edges (not a clean box)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts, use_grid_fill=True); sx, sy, sz = size
    for v in bm.verts:
        p = V((v.co.x * sx, v.co.y * sy, v.co.z * sz)); d = sorted((0.5 - abs(v.co.x)) * sx for _ in (0,)) + [(0.5 - abs(v.co.y)) * sy, (0.5 - abs(v.co.z)) * sz]; d = sorted([d[0], d[1], d[2]]); e = d[1]      # distance to the nearest edge
        w = 0.05 + 0.07 * max(0, nz(p.x * 2.3 + seed, p.y * 2.3, p.z * 2.3)); k = max(0, 1 - e / w); n = p.normalized(); q = p + n * (amp * fbm(p.x * 1.7 + seed, p.y * 1.7, p.z * 1.7) + amp * 0.25 * nz(p.x * 11, p.y * 11, p.z * 11 + seed)) - V((math.copysign(1, p.x) * (0.5 - abs(v.co.x) < 0.02), math.copysign(1, p.y) * (0.5 - abs(v.co.y) < 0.02), math.copysign(1, p.z) * (0.5 - abs(v.co.z) < 0.02))) * 0.035 * k * k; v.co = q
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def iron(o):
    """Sheets of hammered meteoritic iron over the dark parts of a model; its gold stays gold."""
    for m in o.data.materials:
        nt = m.node_tree; N = nt.nodes; b = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
        if b is None or not b.inputs["Base Color"].is_linked: continue
        src = b.inputs["Base Color"].links[0].from_socket; bw = N.new("ShaderNodeRGBToBW"); link(nt, src, bw.inputs[0]); f = N.new("ShaderNodeMapRange"); f.inputs["From Min"].default_value = 0.07; f.inputs["From Max"].default_value = 0.16; link(nt, bw.outputs[0], f.inputs["Value"]); tc = N.new("ShaderNodeTexCoord")
        n = N.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(A("tex", "metal_plate_02", "diff.jpg"), check_existing=True); n.projection = "BOX"; n.projection_blend = 0.2; mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.6,) * 3; link(nt, tc.outputs["Object"], mp.inputs[0]); link(nt, mp.outputs[0], n.inputs[0]); ic = N.new("ShaderNodeMix"); ic.data_type = "RGBA"; ic.blend_type = "MULTIPLY"; ic.inputs["Factor"].default_value = 1; ic.inputs["B"].default_value = (2.4, 2.2, 2.05, 1); link(nt, n.outputs[0], ic.inputs["A"])
        x = N.new("ShaderNodeMix"); x.data_type = "RGBA"; link(nt, f.outputs[0], x.inputs["Factor"]); link(nt, ic.outputs["Result"], x.inputs["A"]); x.inputs["B"].default_value = (1.0, 0.64, 0.22, 1); link(nt, x.outputs["Result"], b.inputs["Base Color"])
        for nm, v in (("Metallic", 0.88), ("Roughness", 0.50)):
            for l in list(b.inputs[nm].links): nt.links.remove(l)
            b.inputs[nm].default_value = v
        vo = N.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 26; link(nt, tc.outputs["Object"], vo.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.0075; bp.inputs["Strength"].default_value = 0.7; link(nt, vo.outputs["Distance"], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"])
    return o
GX = {"x": Matrix.Rotation(math.radians(-90), 4, "Y"), "y": Matrix.Rotation(math.radians(90), 4, "X")}
def timber(name, axis, l, w, h, mat, cl, seed, loc, rot=(0, 0, 0), amp=0.006, cuts=14):
    """A beam along x or y whose grain runs along its length (the mesh stands on end, the object lays it down)."""
    o = rough_block(name, (h, w, l) if axis == "x" else (w, h, l), mat, cl, seed, amp, cuts); o.matrix_basis = Matrix.Translation(V(loc)) @ Euler(rot).to_matrix().to_4x4() @ GX[axis]; return o
def rope(name, pts, r, mat, cl):
    """Three twisted strands along a path."""
    P = [V(p) for p in pts]; L_ = [0]
    for a, b in zip(P, P[1:]): L_.append(L_[-1] + (b - a).length)
    n = max(24, int(L_[-1] / (r * 2.2))); Q = []
    for i in range(n + 1): s = L_[-1] * i / n; k = max(j for j in range(len(P) - 1) if L_[j] <= s + 1e-9); Q.append(P[k].lerp(P[k + 1], (s - L_[k]) / max(1e-9, L_[k + 1] - L_[k])))
    obs = []
    for s_ in range(3):
        W = []
        for i, p in enumerate(Q): d = (Q[min(n, i + 1)] - Q[max(0, i - 1)]).normalized(); a = d.cross(V((0, 0, 1))); a = a.normalized() if a.length > 1e-3 else V((1, 0, 0)); b = d.cross(a); th = i * 0.62 + s_ * 2.094; W.append(p + (a * math.cos(th) + b * math.sin(th)) * r * 0.55)
        obs.append(tube_mesh(name, W, r * 0.58, mat, cl, 6))
    return obs
def lathe(name, prof, mat, cl, n=64, hammer=0.0):
    vs = []; k = len(prof)
    for i in range(n):
        a = 2 * math.pi * i / n
        for j, (r, z) in enumerate(prof): q = r * (1 + hammer * nz(math.cos(a) * 6, math.sin(a) * 6, z * 40)); vs.append((q * math.cos(a), q * math.sin(a), z))
    return mesh_obj(name, vs, [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)], mat, smooth=True, coll=cl)
def lamp(name, loc, cl, e=14.0):
    """A clay saucer lamp with oil and a small flame."""
    clay = bpy.data.materials.get("lclay") or limestone("lclay", tex="worn_rock_natural_01", scale=0.3, tint=(1.1, 0.7, 0.45), tone=(0.36, 0.19, 0.10), mixv=0.7, pits=0.2, stain=0.4)
    o = lathe(name, [(0.0, 0.004), (0.045, 0.0), (0.075, 0.018), (0.090, 0.042), (0.086, 0.046), (0.070, 0.024), (0.0, 0.016)], clay, cl, 40, 0.03); o.location = loc
    fm = bpy.data.materials.get("flame") or emit("flame", (1.0, 0.50, 0.14), 26); f = lathe(name + "f", [(0.0, 0.0), (0.007, 0.008), (0.009, 0.018), (0.006, 0.034), (0.002, 0.050), (0.0, 0.056)], fm, cl, 16); f.location = V(loc) + V((0.062, 0, 0.040)); f.visible_shadow = False
    l = point_light(name + "l", V(loc) + V((0.062, 0, 0.12)), e, (1.0, 0.58, 0.24), cl, 0.03); I.setdefault("lamps", []).append((l, e, f)); return o
def flicker(t):
    for i, (l, e, f) in enumerate(I.get("lamps", [])): k = 1 + 0.16 * noise.noise(V((t * 5.0, i * 7.7, 0))) + 0.07 * noise.noise(V((t * 13.0, i * 3.1, 4))); l.data.energy = e * k; f.scale = (1, 1, 0.85 + 0.35 * (k - 0.8))
def room(cl, nm, x, y0, y1, hs, mats, fine=0.035, ceil=None, seed=30):
    """Four walls of real courses, a worn floor and a roof of beams; x = half width."""
    m, m2, fl = mats; h = sum(hs); L_ = y1 - y0
    block_wall(nm + "l", (-x, y0, 0), (0, 1, 0), L_, hs, m, cl, seed, fine=fine); block_wall(nm + "r", (x, y1, 0), (0, -1, 0), L_, hs, m, cl, seed + 1, fine=fine); block_wall(nm + "b", (-x, y1, 0), (1, 0, 0), 2 * x, hs, m, cl, seed + 2, fine=fine); block_wall(nm + "f", (x, y0, 0), (-1, 0, 0), 2 * x, hs, m, cl, seed + 3, fine=fine)
    y = y0; k = 0; r = random.Random(seed)
    while y < y1:
        w = r.uniform(1.1, 1.5); o = rough_block(nm + "c%d" % k, (2 * x + 1.0, w - 0.012, 1.0), m2, cl, seed + k, 0.010, 30); o.location = (0, y + w / 2, h + 0.485 + r.uniform(-0.01, 0.01)); y += w; k += 1
    sheet(nm + "fl", (-x, y0, 0), (2 * x, 0, 0), (0, L_, 0), int(2 * x / 0.03), int(L_ / 0.03), fl, cl, lambda a, b, p: 0.020 * fbm(p.x * 0.9, p.y * 0.9, 9 + seed) + 0.007 * nz(p.x * 7, p.y * 7, 2) - 0.010)
def build_treasure(cl):
    m = limestone("tr_wall", scale=1.6, tone=(0.56, 0.49, 0.39), mixv=0.45, pits=0.35, stain=0.5, unit=5, bumpd=0.0010); gr = I.setdefault("granite", granite()); fl = limestone("tr_floor", tex="worn_rock_natural_01", scale=1.7, tint=(1.1, 1.0, 0.86), tone=(0.42, 0.35, 0.27), mixv=0.5, pits=0.7, stain=0.6, unit=5, bumpd=0.0016)
    room(cl, "tr", 2.62, -1.0, 7.6, [0.95, 0.98, 0.92, 0.96], (m, gr, fl)); r = random.Random(12)
    put = lambda o, x, y, z=0.0, rz=0.0, s=None: dup(o, cl, (x, y, z), rz, s)
    P = {}      # the prototypes wait far below
    def proto(k, *a, g=None, **kw): o = relic(k, cl, *a, **kw); gild(o, *g) if g else None; o.location = (0, 0, -60); P[k] = o; return o
    proto("eg_shrine", 1.95, g=(0.80, 0.30)); proto("eg_coffin", 1.88, g=(0.86, 0.24)); proto("eg_statue", 1.74, g=(0.90, 0.30)); proto("eg_cat", 0.56, g=(1.0, 0.24)); proto("eg_falcon", 0.62, g=(1.0, 0.26)); proto("eg_jackal", 0.52); proto("eg_sekhmet", 0.60); proto("eg_jar", 0.42); proto("eg_alabaster", 0.36); proto("eg_amphora", 0.92); proto("eg_chest", 0.62, g=(0.35, 0.40)); proto("eg_pot", 0.40); proto("eg_shabti", 0.34); iron(proto("eg_throne", 1.55))
    gm = bpy.data.materials.new("goldv"); gm.use_nodes = True; b = gm.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (1.0, 0.66, 0.25, 1); b.inputs["Metallic"].default_value = 1; b.inputs["Roughness"].default_value = 0.22; nt = gm.node_tree; n = nt.nodes.new("ShaderNodeTexVoronoi"); n.inputs["Scale"].default_value = 60; tc = nt.nodes.new("ShaderNodeTexCoord"); link(nt, tc.outputs["Object"], n.inputs["Vector"]); bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.0025; bp.inputs["Strength"].default_value = 0.5; link(nt, n.outputs["Distance"], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"])
    V1 = lathe("gvase", [(0, 0), (0.045, 0), (0.050, 0.008), (0.040, 0.02), (0.085, 0.07), (0.105, 0.13), (0.092, 0.19), (0.050, 0.235), (0.042, 0.27), (0.060, 0.30), (0.064, 0.305), (0.054, 0.30), (0.036, 0.27), (0.03, 0.2)], gm, cl, hammer=0.02); V2 = lathe("gbowl", [(0, 0), (0.05, 0), (0.12, 0.03), (0.165, 0.085), (0.170, 0.088), (0.160, 0.084), (0.11, 0.035), (0, 0.012)], gm, cl, hammer=0.02); V3 = lathe("gbeaker", [(0, 0), (0.04, 0), (0.045, 0.01), (0.05, 0.09), (0.066, 0.15), (0.070, 0.152), (0.062, 0.148), (0.045, 0.09), (0, 0.012)], gm, cl, hammer=0.02); V4 = lathe("gdish", [(0, 0.0), (0.06, 0), (0.20, 0.022), (0.235, 0.040), (0.238, 0.043), (0.20, 0.028), (0, 0.008)], gm, cl, hammer=0.015)
    for o in (V1, V2, V3, V4): o.location = (0, 0, -60)
    # the back of the room: the shrine between two guards, coffins against the wall
    put(P["eg_shrine"], 0.0, 6.55, 0, 0); put(P["eg_statue"], -1.32, 6.35, 0, 8); put(P["eg_statue"], 1.32, 6.35, 0, -8); put(P["eg_coffin"], -2.10, 6.75, 0, 20); put(P["eg_coffin"], 2.12, 6.72, 0, -22)
    # the coffin of gold, lying on a low bier in the middle
    wd = pbr("trwood", "rough_wood", 0.9, tint=(0.62, 0.42, 0.28)); I["wood"] = wd
    for sx in (-0.30, 0.30): timber("bier", "y", 2.15, 0.09, 0.10, wd, cl, int(sx * 9), (sx, 4.35, 0.22), amp=0.003)
    for y in (3.45, 4.0, 4.6, 5.2): timber("bierc", "x", 0.62, 0.08, 0.06, wd, cl, int(y * 9), (0, y, 0.24), amp=0.002)
    for sx in (-0.30, 0.30):
        for y in (3.42, 5.28): box("bierl", (sx, y, 0.10), (0.085, 0.085, 0.20), wd, cl, 0.012)
    c = relic("eg_coffin", cl, 1.88); gild(c, 0.92, 0.24, low=0.34); c.rotation_mode = "XYZ"; c.rotation_euler = (math.radians(-90), 0, 0); c.location = (0, 3.42, 0.52); I["coffin"] = c
    # left: chests, stacked, with statues on them; amphorae leaning on the wall
    for x, y, z, rz in ((-2.05, 5.35, 0, 90), (-2.08, 4.45, 0, 86), (-2.02, 3.55, 0, 94)): put(P["eg_chest"], x, y, z, rz)
    put(P["eg_cat"], -2.02, 5.35, 0.62, 62); put(P["eg_jackal"], -2.02, 4.45, 0.62, 75); put(P["eg_falcon"], -2.00, 3.55, 0.62, 60); put(P["eg_cat"], -1.25, 5.45, 0, 28); put(P["eg_sekhmet"], -1.30, 4.70, 0, 40)
    for i in range(5): o = put(P["eg_amphora"], -2.28, 2.85 - i * 0.34, 0.04, r.uniform(0, 360)); o.rotation_euler = (r.uniform(-0.05, 0.05), -0.24 + r.uniform(-0.03, 0.03), r.uniform(0, 6))
    # right: the throne, jars, more chests
    I["throne"] = put(P["eg_throne"], 1.72, 4.55, 0, -52)
    for x, y, rz in ((2.05, 5.55, -90), (2.05, 3.30, -88), (2.08, 2.45, -93)): put(P["eg_chest"], x, y, 0, rz)
    put(P["eg_falcon"], 2.00, 5.55, 0.62, -60); put(P["eg_cat"], 2.00, 3.30, 0.62, -58)
    for i in range(4): put(P["eg_jar"], 1.35 + 0.30 * (i % 2), 3.35 - 0.34 * i, 0, r.uniform(-40, -10))
    for i, (x, y, z) in enumerate(((1.95, 2.45, 0.62), (2.15, 2.62, 0.62), (1.05, 5.45, 0), (0.86, 5.70, 0), (-0.95, 5.85, 0))): put(P["eg_alabaster"], x, y, z, r.uniform(0, 360), r.uniform(0.8, 1.05))
    for i in range(9): put(P["eg_shabti"], -1.55 + 0.11 * (i % 3) * 1.4, 3.15 - 0.20 * (i // 3) * 1.3, 0, 20 + r.uniform(-12, 12), r.uniform(0.85, 1.0))
    put(P["eg_pot"], 1.95, 1.75, 0, 30); put(P["eg_pot"], -1.15, 5.95, 0, 80, 0.8)
    for i in range(64):   # gold vessels wherever there is room
        x, y = r.choice([(r.uniform(-1.65, -0.62), r.uniform(1.6, 5.9)), (r.uniform(0.62, 1.30), r.uniform(1.6, 5.9))]); o = put(r.choice((V1, V2, V2, V3, V4)), x, y, 0.004, r.uniform(0, 360), r.uniform(0.75, 1.15))
        if r.random() < 0.2: o.rotation_euler.x = math.radians(84); o.location.z = 0.08
    for x, y, rz in ((-2.05, 1.05, 90), (1.55, 1.15, -80)): put(P["eg_chest"], x, y, 0, rz)
    put(P["eg_falcon"], -2.0, 1.05, 0.62, 50); put(P["eg_cat"], 1.50, 1.15, 0.62, -40); put(P["eg_cat"], 0.95, 5.05, 0, -30, 0.8); put(P["eg_falcon"], -0.85, 5.15, 0, 25, 0.9)
    for q in ((-0.62, 2.55, 0), (0.75, 3.05, 0), (-1.05, 6.25, 0), (0.98, 6.05, 0), (1.95, 5.05, 0.0)): lamp("lp%.0f" % (q[1] * 100), q, cl, 5)
    H["tkey"] = area_light("tkey", (0.3, 1.0, 3.3), (0, 5.0, 0.6), 1.6, 0.0, (1.0, 0.80, 0.56), cl); H["ttop"] = area_light("ttop", (0, 4.4, 3.72), (0, 4.4, 0), 2.6, 0.0, (1.0, 0.82, 0.58), cl); H["tcam"] = point_light("tcam", (0, 0, 1.6), 0.0, (1.0, 0.86, 0.66), cl, 0.12)
def build_coffer(cl):
    """The King's Chamber as it is today: granite walls, bare floor, the lidless granite coffer with its broken corner."""
    gr = granite("granite_kc", 1.3, (1.15, 0.92, 0.84), (0.78, 0.68, 0.64)); room(cl, "kc", 2.62, 0.0, 10.47, [1.17] * 5, (gr, gr, gr), fine=0.05, seed=50)
    o = rough_block("coffer", (0.98, 2.276, 1.05), gr, cl, 5, 0.004, 40); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > 0.50 and abs(f.calc_center_median().x) < 0.345 and abs(f.calc_center_median().y) < 0.995], context="FACES")
    e = [x for x in bm.edges if x.is_boundary]; ex = bmesh.ops.extrude_edge_only(bm, edges=e); nv = [v for v in ex["geom"] if isinstance(v, bmesh.types.BMVert)]
    for v in nv: v.co.z = -0.35
    bmesh.ops.contextual_create(bm, geom=[x for x in bm.edges if x.is_boundary])
    for v in bm.verts:   # the broken corner
        d = (V((v.co.x - 0.50, v.co.y + 1.14, 0))).length; lim = 0.52 - max(0, 0.60 - d) * 0.62 + 0.075 * nz(v.co.x * 9, v.co.y * 9, 3)
        if d < 0.60 and v.co.z > lim: v.co.z = lim
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces)); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons:
        if abs(p.center.x) < 0.36 and abs(p.center.y) < 1.01 and p.center.z > -0.40: p.use_smooth = False
    o.location = (0.9, 8.1, 0.525); H["kkey"] = area_light("kkey", (-1.6, 5.6, 4.6), (0.9, 8.0, 0.4), 1.2, 0.0, (1.0, 0.88, 0.70), cl)
def build_hall(cl):
    """A corbelled gallery with the Grand Gallery's own measurements: 2.06 m wide, 8.6 m high, seven steps of 7.5 cm."""
    m = limestone("ha_wall", scale=1.7, tone=(0.58, 0.51, 0.41), mixv=0.45, pits=0.35, stain=0.55, unit=6, bumpd=0.0011); L_ = 30.0; z = 0.0; x = 1.03 + 0.0; hs = [(1.15, 0), (1.15, 0)] + [(0.9, i + 1) for i in range(7)]
    for i, (h, c) in enumerate(hs):
        xx = x - 0.075 * c
        for s in (-1, 1): block_wall("ha%d%d" % (i, s), (s * xx, 0 if s < 0 else L_, z), (0, 1 if s < 0 else -1, 0), L_, [h], m, cl, 70 + i * 2 + (s > 0), fine=0.055, lens=(1.1, 2.4))
        if c:
            for s in (-1, 1): sheet("hal", (s * (xx + 0.075), 0, z), (-s * 0.08, 0, 0), (0, L_, 0), 3, 500, m, cl, lambda a, b, p: 0.004 * fbm(p.y * 2, p.x * 4, 3), flip=s < 0)
        z += h
    y = 0; k = 0
    while y < L_: o = rough_block("hac%d" % k, (1.6, 1.22, 0.6), m, cl, k, 0.010, 14); o.location = (0, y + 0.6, z + 0.29); y += 1.23; k += 1
    fl = limestone("ha_floor", tex="worn_rock_natural_01", scale=1.4, tint=(1.1, 1.0, 0.86), tone=(0.46, 0.39, 0.30), mixv=0.5, pits=0.6, stain=0.6, unit=5, bumpd=0.0016); sheet("hafl", (-0.54, 0, 0), (1.08, 0, 0), (0, L_, 0), 26, 760, fl, cl, lambda a, b, p: 0.012 * fbm(p.x * 1.6, p.y * 1.6, 3) + 0.004 * nz(p.x * 9, p.y * 9, 1))
    for s in (-1, 1):   # the two benches along the walls
        y = 0; k = 0
        while y < L_: o = rough_block("hab%d%d" % (s, k), (0.52, 1.86, 0.56), m, cl, k + 40 * s, 0.008, 20); o.location = (s * 0.785, y + 0.93, 0.27); y += 1.87; k += 1
    H["hkey"] = point_light("hkey", (0, 3, 1.8), 0.0, (1.0, 0.76, 0.48), cl, 0.10); H["hk2"] = point_light("hk2", (0, 12, 2.2), 0.0, (1.0, 0.70, 0.42), cl, 0.10)
def build_ramp(cl):
    """The hauling ramp: raw blocks nobody ever smoothed, timber sleepers, and the granite beam on its sledge."""
    m = limestone("ra_wall", tex="worn_rock_natural_01", scale=1.3, tint=(1.2, 1.08, 0.92), tone=(0.52, 0.45, 0.35), mixv=0.45, pits=0.8, tool=0.12, stain=0.6, unit=5, bumpd=0.0024); fl = limestone("ra_floor", tex="worn_rock_natural_01", scale=1.2, tint=(1.1, 1.0, 0.86), tone=(0.46, 0.39, 0.30), mixv=0.5, pits=0.9, stain=0.6, unit=5, bumpd=0.0022); gr = I.setdefault("granite", granite()); wd = I.get("wood") or pbr("rawood", "rough_wood", 0.9, tint=(0.62, 0.42, 0.28)); wd2 = pbr("rawood2", "rough_wood", 0.9, tint=(0.95, 0.72, 0.50)); r = random.Random(8); L_ = 34.0; X = 1.45; hh_ = 0
    for s in (-1, 1):   # each block stands a little in or out of the wall
        z = 0; k = 0
        for h in (0.78, 0.72, 0.80, 0.74):
            y = -r.uniform(0, 1)
            while y < L_: w = r.uniform(0.95, 1.9); o = rough_block("rab", (0.9, w - 0.02, h - 0.015), m, cl, k * 3 + (s > 0), 0.030, 18); o.location = (s * (X + 0.45 + r.uniform(-0.05, 0.07)), y + w / 2, z + h / 2); o.rotation_euler.z = r.uniform(-0.02, 0.02); y += w; k += 1
            z += h
    y = 0; k = 0
    while y < L_: w = r.uniform(1.0, 1.6); o = rough_block("rac", (2 * X + 1.4, w - 0.03, 0.9), m, cl, k + 300, 0.035, 20); o.location = (0, y + w / 2, 3.04 + 0.43 + r.uniform(-0.05, 0.05)); y += w; k += 1
    sheet("rafl", (-X - 0.1, 0, 0), (2 * X + 0.2, 0, 0), (0, L_, 0), 90, 900, fl, cl, lambda a, b, p: 0.035 * fbm(p.x * 1.1, p.y * 1.1, 5) + 0.010 * nz(p.x * 7, p.y * 7, 1) - 0.02)
    y = 0.4
    while y < L_: timber("rasl", "x", 2.35, 0.19, 0.15, wd2, cl, int(y * 9), (r.uniform(-0.05, 0.05), y, 0.045), (0, r.uniform(-0.01, 0.01), r.uniform(-0.03, 0.03)), cuts=18); y += r.uniform(0.82, 0.96)
    st = [rough_block("rast%d" % i, (1, 0.8, 0.6), m, cl, i * 13, 0.10, 8) for i in range(5)]
    for o in st: o.location.z = -60
    for i in range(420):   # stone chips and rubble along the walls
        s = r.choice((-1, 1)); q = abs(r.gauss(0, 0.28)); a = 0.02 + 0.10 * r.random() ** 4; o = dup(r.choice(st), cl, (s * (X - 0.06 - q), r.uniform(0, L_), a * 0.22), 0, a); o.rotation_euler = (r.uniform(-0.4, 0.4), r.uniform(-0.4, 0.4), r.uniform(0, 6))
    # the sledge (after the ones found at Dahshur and Lisht: two runners turned up in front, cross beams) and its load
    e = bpy.data.objects.new("sled", None); cl.objects.link(e); I["sled"] = e; par = lambda o: (setattr(o, "parent", e), o)[1]
    for s in (-1, 1):
        pf = [(-2.1, 0.0), (1.75, 0.0), (2.05, 0.06), (2.30, 0.20), (2.42, 0.36), (2.30, 0.42), (2.10, 0.30), (1.80, 0.21), (-2.1, 0.21)]; o = curve2d("runner", [pf], 0.075, 0.012, wd, cl, axis="X"); o.data.transform(GX["y"].inverted()); o.matrix_basis = Matrix.Translation((s * 0.48, 0, 0)) @ GX["y"]; par(o)
    for y in (-1.8, -0.9, 0.0, 0.9, 1.7): par(timber("cross", "x", 1.24, 0.15, 0.13, wd, cl, int(y * 10), (0, y, 0.265), amp=0.004))
    o = rough_block("beam", (1.12, 3.55, 1.25), gr, cl, 77, 0.030, 48); o.location = (0, -0.15, 0.95); par(o)
    hemp = pbr("hemp", "worn_rock_natural_01", 0.12, tint=(1.3, 1.0, 0.62)); nt = hemp.node_tree
    for y in (-1.15, 0.75):   # lashings round the beam
        for d in (-0.035, 0.035): [par(o) for o in rope("lash", [(-0.60, y + d, 0.34), (-0.605, y + d, 1.585), (0.605, y + d, 1.585), (0.60, y + d, 0.34), (-0.60, y + d, 0.34)], 0.020, hemp, cl)]
    I["ropes"] = []
    for s in (-1, 1): I["ropes"] += [par(o) for o in rope("haul", [(s * 0.40, 1.72, 0.30), (s * 0.46, 2.35, 0.40), (s * 0.44, 7.0, 0.72), (s * 0.40, 15.0, 0.88)], 0.024, hemp, cl)]
    # what is left when the work is done
    g = bpy.data.collections.new("RLEFT"); I["left"] = []
    def keep(o): I["left"].append(o); return o
    P_ = [(0.62 + 0.20 * math.cos(a) * (1 + 0.02 * i / 9), 9.0 + 0.20 * math.sin(a) * (1 + 0.02 * i / 9), 0.09 + 0.012 * i / 16) for i, a in enumerate(j * 0.39 for j in range(64))]; [keep(o) for o in rope("coil", P_, 0.020, hemp, cl)]
    o = keep(relic("eg_amphora2", cl, 0.80) if os.path.exists(A("glb", "eg_amphora2.glb")) else dup(bpy.data.objects["eg_amphora"], cl, (0, 0, 0), 0, 0.85)); o.location = (-1.05, 10.6, 0.10); o.rotation_euler = (math.radians(86), 0, math.radians(35))
    for i, (x, y, rz, l) in enumerate(((-0.75, 7.1, 14, 2.2), (0.95, 13.2, -9, 2.6), (-0.98, 15.8, 5, 2.4))): keep(timber("old", "y", l, 0.17, 0.15, wd, cl, 500 + i, (x, y, 0.19), (0.02, 0.1, math.radians(rz)), 0.008, 18))
    for i, (x, y, a) in enumerate(((1.0, 6.4, 0.42), (-1.02, 12.6, 0.60), (0.75, 17.5, 0.8), (-0.6, 19.6, 0.7), (0.3, 20.6, 0.9))): o = keep(dup(st[i], cl, (x, y, a * 0.26), 0, a)); o.rotation_euler = (0.2 * i, 0.3, i * 1.7)
    lamp("rl1", (1.18, 5.3, 0.10), cl, 26); lamp("rl2", (-1.18, 10.2, 0.10), cl, 26); lamp("rl3", (1.18, 15.5, 0.10), cl, 24)
    H["rkey"] = area_light("rkey", (0.4, 2.0, 2.6), (0, 7, 0.8), 0.9, 0.0, (1.0, 0.74, 0.46), cl); H["rcam"] = point_light("rcam", (0, 1, 0.6), 0.0, (1.0, 0.96, 0.90), cl, 0.03)
def sled_at(y): I["sled"].location = (0, y, 0.125); I["sled"].hide_render = y is None
def ramp_mode(work):
    """work = the beam is being hauled; otherwise the passage as it was left."""
    for o in I["sled"].children: o.hide_render = not work
    for o in I["left"]: o.hide_render = work
    for l, e, f in I["lamps"]:
        if l.name.startswith("rl"): l.hide_render = f.hide_render = not work
RP = [(VOID[0] + 18.4, VOID[1] - 9.1), (VOID[0] - 18.4, VOID[1] + 9.1)]      # the ramp inside the cutaway: the void's length at the gallery's slope
def build_cutparts(cl):
    G["shafts"]["RP"] = grow_line("sl_RP", [(XC + 0.25, p[0], p[1] + 1.6) for p in RP], 0.32, (1.0, 0.45, 0.10), cl); I.setdefault("granite", granite()); gb = granite("granite_big", 5.0); I["kb"] = []
    for i in range(5): z0 = 48.75 if i == 0 else 50.3 + (i - 1) * 2.35 + 1.0; z1 = 50.3 + i * 2.35; o = rough_block("kb%d" % i, (0.7, 6.3, z1 - z0 - 0.1), gb, cl, i, 0.05, 20); o.location = (XC + 0.20, -11.05, (z0 + z1) / 2); I["kb"].append(o)
    o = rough_block("cbeam", (1.5, 6.3, 1.4), gb, cl, 9, 0.05, 20); o.rotation_euler.x = -A26; I["cbeam"] = o
    # the same cutaway with the ramp really open in it: a second cut face, and the passage behind it
    P = [RP[0], RP[1], (RP[1][0], RP[1][1] + 3.6), (RP[0][0], RP[0][1] + 3.6)]; I["sec1"] = G["section"]([P], "section_ramp"); d = 2.9; n = 4; I["rc"] = [mesh_obj("cv_ramp", [(XC + 0.02, *p) for p in P] + [(XC - d, *p) for p in P], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(4, 5, 6, 7)], bpy.data.materials["cav"], coll=cl)]
    for i in range(6): u = (i + 0.5) / 6; q = point_light("cvr", (XC - 0.6, lerp(RP[0][0], RP[1][0], u), lerp(RP[0][1], RP[1][1], u) + 2.7), 170, (1.0, 0.70, 0.40), cl, 0.4); I["rc"].append(q)
    cut_reset()
def cut_reset():
    for o in I["kb"] + [I["cbeam"]]: o.hide_render = True
    ramp_open(False)
def ramp_open(on=True):
    I["sec1"].hide_render = not on; G["sec0"].hide_render = on
    for o in I["rc"]: o.hide_render = not on
def cbeam_at(u, out=False):   # the granite beam on its way up the ramp
    o = I["cbeam"]; o.hide_render = False; o.location = (XC + (1.1 if out else -0.9), RP[0][0] + (RP[1][0] - RP[0][0]) * u, RP[0][1] + (RP[1][1] - RP[0][1]) * u + (1.6 if out else 0.95))
def kbeams(on=True):
    for o in I["kb"]: o.hide_render = not on
