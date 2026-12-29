# Air made visible: the pieces of air in a glass box, contrails, the red line at 40,000 ft, the two walls (too slow / too fast),
# and the flow round a wing section, computed (Joukowsky potential flow, with separation laid on it when the wing stalls).
from core import *
import numpy as np
AR = {}
def nodes(m): return m.node_tree.nodes, m.node_tree.links
def valnode(m, key, v=0.0):
    N, L = nodes(m); x = N.new("ShaderNodeValue"); x.outputs[0].default_value = v; m[key] = x.name; return x.outputs[0]
def setv(m, key, v): m.node_tree.nodes[m[key]].outputs[0].default_value = v
def mth(N, L, op, a, b=0.0, c=0.0, cl=False):
    q = N.new("ShaderNodeMath"); q.operation = op; q.use_clamp = cl
    for i, z in enumerate((a, b, c)):
        if isinstance(z, (int, float)): q.inputs[i].default_value = z
        else: L.new(z, q.inputs[i])
    return q.outputs[0]
def glow_mat(name, rgb, strength=1.0):
    """See-through light: emission over transparency; 'amt' = how solid (0..1). Returns material and the factor socket to plug."""
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = nodes(m); N.remove(N["Principled BSDF"]); em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*rgb, 1); em.inputs[1].default_value = strength; m["em"] = em.name
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); return m, mx.inputs["Fac"]
# ---------------------------------------------------------------- pieces of air in a box
class Pieces:
    """n little balls that fly straight and bounce off the walls of a box (deterministic in t)."""
    def __init__(self, name, n, cl, r=0.03, rgb=(.015, .20, .95), seed=1, glow=.55):
        g = np.random.RandomState(seed); self.p = g.rand(n, 3); v = g.normal(size=(n, 3)); self.v = v / np.linalg.norm(v, axis=1, keepdims=True) * (0.7 + .6 * g.rand(n, 1)); self.r = r
        m = flat(name + "_m", rgb, .18); b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Emission Color"].default_value = (*rgb, 1); b.inputs["Emission Strength"].default_value = glow; b.inputs["Coat Weight"].default_value = 1; self.m = m
        s = sphere(name + "_s", (0, 0, 0), 1.0, m, cl, 20, 12); self.I = Inst(name, s, n, cl); self.n = n
    def at(self, t, c, size, n=None, speed=.35, r=None, scl=None):
        n = self.n if n is None else n; r = r or self.r; S = np.array(size) - 2 * r; q = self.p[:n] + self.v[:n] * t * speed / np.maximum(S, .01); q = 1 - np.abs((q % 2) - 1); P_ = (q - .5) * S + np.array(c); k = [(r,) * 3] * n if scl is None else [(r * x,) * 3 for x in scl]; self.I.set([tuple(x) for x in P_], scl=k)
    def raw(self, pts, r=None, scl=None): r = r or self.r; self.I.set([tuple(x) for x in pts], scl=[(r,) * 3] * len(pts) if scl is None else [(r * float(x),) * 3 for x in scl])
    def off(self): self.I.set([])
def glass_box(name, size, cl):
    """An acrylic cube with polished edges."""
    m = bpy.data.materials.new(name + "_g"); m.use_nodes = True; N, L = nodes(m); N.remove(N["Principled BSDF"]); tr = N.new("ShaderNodeBsdfTransparent"); tr.inputs[0].default_value = (.93, .97, .99, 1); gl = N.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = .03; fr = N.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.35; mx = N.new("ShaderNodeMixShader")
    L.new(fr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); o = box(name, (0, 0, 0), size, m, cl); o.visible_shadow = False; em = emit(name + "_e", (.80, .93, 1.0), 1.6); X, Y, Z = [s / 2 for s in size]; E = []
    for a, b in [((x, y, -Z), (x, y, Z)) for x in (-X, X) for y in (-Y, Y)] + [((x, -Y, z), (x, Y, z)) for x in (-X, X) for z in (-Z, Z)] + [((-X, y, z), (X, y, z)) for y in (-Y, Y) for z in (-Z, Z)]: e = cyl(name + "_ed", a, b, .008 * max(size) , em, cl, 8); e.parent = o; E.append(e)
    return o
# ---------------------------------------------------------------- contrails
def build_contrail(name, cl, r0=1.0, r1=9.0, L_=1400, x0=-34):
    """A long widening tube behind the airplane; its edge is soft and lumpy, it starts out of nothing a little behind the engine."""
    n, sg = 120, 20; vs, fs = [], []
    for i in range(n + 1):
        u = i / n; x = x0 - L_ * u ** 1.6; r = r0 + (r1 - r0) * u ** .7
        for k in range(sg): a = 2 * math.pi * k / sg; w = 1 + .28 * noise.noise(V((x * .035, math.cos(a), math.sin(a) + 3))); vs.append((x, r * w * math.cos(a), r * w * math.sin(a) * .8))
    for i in range(n):
        for k in range(sg): fs.append((i * sg + k, i * sg + (k + 1) % sg, (i + 1) * sg + (k + 1) % sg, (i + 1) * sg + k))
    m, fac = glow_mat(name + "_m", (1, 1, 1), 1.0); N, L = nodes(m); df = N.new("ShaderNodeBsdfTranslucent"); df.inputs[0].default_value = (.95, .97, 1, 1); d2 = N.new("ShaderNodeBsdfDiffuse"); ad = N.new("ShaderNodeAddShader"); L.new(df.outputs[0], ad.inputs[0]); L.new(d2.outputs[0], ad.inputs[1]); mx = fac.node; L.new(ad.outputs[0], mx.inputs[2])
    tc = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0]); lw = N.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.05, .16, .16); cb = N.new("ShaderNodeCombineXYZ"); L.new(valnode(m, "mv"), cb.inputs[0]); L.new(cb.outputs[0], mp.inputs["Location"]); L.new(tc.outputs["Object"], mp.inputs["Vector"]); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Detail"].default_value = 5; L.new(mp.outputs[0], nz.inputs["Vector"])
    soft = mth(N, L, "POWER", mth(N, L, "SUBTRACT", 1.0, lw.outputs["Facing"]), 1.4); st = mth(N, L, "DIVIDE", mth(N, L, "SUBTRACT", x0 - 2.0, s.outputs[0]), 26.0, cl=True); lp = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nz.outputs["Fac"], .28), 2.6, cl=True)
    L.new(mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", soft, st), lp), valnode(m, "amt", .9), cl=True), fac); o = mesh_obj(name, vs, fs, m, smooth=True, coll=cl); o.visible_shadow = False; return o
# ---------------------------------------------------------------- the line at 40,000 ft, and the two walls
def sheet_mat(name, rgb, cell, wid, fade, strength=3.0, base=.10, uv=("X", "Y")):
    m, fac = glow_mat(name, rgb, strength); N, L = nodes(m); tc = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0]); mv = valnode(m, "mv")
    def ln(o, c, off=0.0): return mth(N, L, "LESS_THAN", mth(N, L, "ABSOLUTE", mth(N, L, "SUBTRACT", mth(N, L, "FRACT", mth(N, L, "DIVIDE", mth(N, L, "ADD", o, off), c)), .5)), wid / c / 2)
    a = ln(mth(N, L, "ADD", s.outputs[uv[0]], mv), cell); b = ln(s.outputs[uv[1]], cell); g = mth(N, L, "MAXIMUM", a, b); r = mth(N, L, "SQRT", mth(N, L, "ADD", mth(N, L, "POWER", s.outputs[0], 2.0), mth(N, L, "POWER", s.outputs[1], 2.0))); fd = mth(N, L, "SUBTRACT", 1.0, mth(N, L, "DIVIDE", r, fade), cl=True)
    L.new(mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "ADD", mth(N, L, "MULTIPLY", g, .75), base), fd), valnode(m, "amt", 1.0), cl=True), fac); return m
def build_line(cl):
    m = sheet_mat("redline", (1.0, .012, .006), 12.0, .30, 900.0, 1.45, .17); o = mesh_obj("line", [(-900, -900, 0), (900, -900, 0), (900, 900, 0), (-900, 900, 0)], [(0, 1, 2, 3)], m, coll=cl); o.visible_shadow = False; o.visible_glossy = False; AR["line"] = (o, m)
WW_, WH_ = 170.0, 260.0           # the walls: half width at the bottom, height of the point where they meet
def gap(z): return WW_ * (1 - z / WH_)
def build_walls(cl):
    for nm, sg, rgb in (("slow", 1, (.012, .20, 1.0)), ("fast", -1, (1.0, .018, .008))):
        m, fac = glow_mat(nm + "_w", rgb, 1.35); N, L = nodes(m); uvn = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(uvn.outputs["UV"], s.inputs[0]); mv = valnode(m, "mv")
        def ln(o, k, w): return mth(N, L, "LESS_THAN", mth(N, L, "ABSOLUTE", mth(N, L, "SUBTRACT", mth(N, L, "FRACT", mth(N, L, "MULTIPLY", o, k)), .5)), w * k / 2)
        a = ln(mth(N, L, "ADD", s.outputs[0], mv), 1 / 26.0, .7); b = ln(s.outputs[1], 1 / 26.0, .7); g = mth(N, L, "MAXIMUM", a, b); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = .02; cb = N.new("ShaderNodeCombineXYZ"); L.new(mth(N, L, "ADD", s.outputs[0], mth(N, L, "MULTIPLY", mv, 1.0)), cb.inputs[0]); L.new(s.outputs[1], cb.inputs[1]); L.new(cb.outputs[0], nz.inputs["Vector"])
        top = mth(N, L, "POWER", mth(N, L, "DIVIDE", s.outputs[1], 311.0, cl=True), 5.0); lo = mth(N, L, "DIVIDE", s.outputs[1], 90.0, cl=True); f = mth(N, L, "ADD", mth(N, L, "ADD", mth(N, L, "MULTIPLY", g, .42), mth(N, L, "MULTIPLY", nz.outputs["Fac"], .34)), mth(N, L, "MULTIPLY", top, .5))
        L.new(mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", f, lo), valnode(m, "amt", 1.0), cl=True), fac); n = 24; vs = []; X = 2200.0
        o = mesh_obj("wall_" + nm, [(-X, sg * WW_, 0), (X, sg * WW_, 0), (X, 0, WH_), (-X, 0, WH_)], [(0, 1, 2, 3)], m, coll=cl); uv = o.data.uv_layers.new().data; H_ = math.hypot(WW_, WH_)
        for li, c in enumerate(((-X, 0), (X, 0), (X, H_), (-X, H_))): uv[li].uv = c
        o.visible_shadow = False; o.visible_glossy = False; AR[nm] = (o, m)
    m, fac = glow_mat("apex_m", (1, .55, .20), 1.6); setf = valnode(m, "amt", 1.0); nodes(m)[1].new(setf, fac); AR["apex"] = (cyl("apex", (-2200, 0, WH_), (2200, 0, WH_), .45, m, cl, 12), m); AR["apex"][0].visible_shadow = False
def walls(t, amt=1.0, z=0.0, apex=0.0, slow=1.0, fast=1.0):
    """z = the airplane's height between them (the walls come down as it climbs)."""
    for k, s in (("slow", slow), ("fast", fast)): o, m = AR[k]; setv(m, "amt", amt * s); setv(m, "mv", t * 60.0); o.location.z = -z; o.hide_render = amt * s <= 0
    o, m = AR["apex"]; o.location.z = WH_ - z; setv(m, "amt", apex); o.hide_render = apex <= 0
# ---------------------------------------------------------------- the wing section and the air round it
CZ = complex(-.075, .115); RJ = abs(1 - CZ); BETA = math.asin(CZ.imag / RJ); SCL = 1.55
def jou(th): z = CZ + RJ * np.exp(1j * th); return z + 1 / z
def inv(z):
    q = np.sqrt(z * z / 4 - 1 + 0j); a, b = z / 2 + q, z / 2 - q; return np.where(np.abs(a - CZ) >= np.abs(b - CZ), a, b)
def vel(z, al):
    ze = inv(z); d = ze - CZ; r = np.abs(d); d = np.where(r < RJ * 1.0005, d / r * RJ * 1.0005, d); G = 4 * math.pi * RJ * math.sin(al + BETA); dw = np.exp(-1j * al) - RJ ** 2 * np.exp(1j * al) / d ** 2 + 1j * G / (2 * math.pi * d); ze = CZ + d; den = 1 - 1 / ze ** 2; den = np.where(np.abs(den) < .05, .05, den); return np.conj(dw / den)
NL, NP = 26, 170
def streams(al, x0=-6.2, x1=7.5, y=(-2.6, 3.4)):
    """NL streamlines past the section at angle al, evenly spaced far upstream: complex array NL x NP in the wind's frame (wind along +x)."""
    n = NL; r = np.exp(1j * al); z = (x0 + 1j * np.linspace(*y, n)) * r; ds = (x1 - x0) / (NP - 1); out = np.zeros((n, NP), complex); out[:, 0] = z
    for i in range(1, NP):
        v = vel(z, al); s = ds / np.maximum(np.abs(v), 1e-3); zm = z + v * s * .5; v2 = vel(zm, al); z = z + v2 * ds / np.maximum(np.abs(v2), 1e-3); ze = inv(z); d = ze - CZ; rr = np.abs(d); bad = rr < RJ * 1.012
        if bad.any(): d = np.where(bad, d / rr * RJ * 1.012, d); ze = CZ + d; z = np.where(bad, ze + 1 / ze, z)
        out[:, i] = z
    return out / r
class Smoke:
    """The lines of smoke that show the air: NL tubes whose points are rewritten every frame."""
    def __init__(self, name, cl, r=.021, seg=6, rgb=(.50, .84, 1.0)):
        self.seg, self.r = seg, r; n = NL * NP * seg; fs = []; idx = lambda l, i, k: (l * NP + i) * seg + k % seg
        for l in range(NL):
            for i in range(NP - 1):
                for k in range(seg): fs.append((idx(l, i, k), idx(l, i, k + 1), idx(l, i + 1, k + 1), idx(l, i + 1, k)))
        m, fac = glow_mat(name + "_m", rgb, 1.7); N, L = nodes(m); uv = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(uv.outputs["UV"], s.inputs[0]); cb = N.new("ShaderNodeCombineXYZ"); L.new(mth(N, L, "SUBTRACT", mth(N, L, "MULTIPLY", s.outputs[0], 14.0), valnode(m, "mv")), cb.inputs[0]); L.new(mth(N, L, "MULTIPLY", s.outputs[1], 57.0), cb.inputs[1]); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.6; nz.inputs["Detail"].default_value = 3; L.new(cb.outputs[0], nz.inputs["Vector"])
        d = mth(N, L, "ADD", .10, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nz.outputs["Fac"], .38), 3.6, cl=True)); e1 = mth(N, L, "MULTIPLY", s.outputs[0], 9.0, cl=True); e2 = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", 1.0, s.outputs[0]), 5.0, cl=True); L.new(mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", d, e1), e2), valnode(m, "amt", 1.0), cl=True), fac)
        self.o = mesh_obj(name, [(0, 0, 0)] * n, fs, m, coll=cl); self.o.data.polygons.foreach_set("use_smooth", [True] * len(self.o.data.polygons)); uvl = self.o.data.uv_layers.new(); vi = np.zeros(len(self.o.data.loops), int); self.o.data.loops.foreach_get("vertex_index", vi); u = ((vi // seg) % NP) / (NP - 1); w = (vi // seg // NP) / NL; uvl.data.foreach_set("uv", np.stack([u, w], 1).ravel()); self.m = m; self.o.visible_shadow = False
    def set(self, Z, t, speed=9.0, amt=1.0, skip=1, yoff=0.0, fat=1.0):
        P_ = np.stack([-Z.real * SCL, np.full(Z.shape, yoff), Z.imag * SCL], -1); T = np.gradient(P_, axis=1); T /= np.linalg.norm(T, axis=-1, keepdims=True) + 1e-9; A_ = np.array([0, 1.0, 0]); B_ = np.cross(T, A_); a = np.arange(self.seg) / self.seg * 2 * math.pi; r = np.full(Z.shape, self.r * fat)
        r[np.arange(NL) % skip != 0] = 0; V_ = P_[:, :, None, :] + r[:, :, None, None] * (np.cos(a)[None, None, :, None] * A_ + np.sin(a)[None, None, :, None] * B_[:, :, None, :]); self.o.data.vertices.foreach_set("co", V_.reshape(-1).astype(np.float32)); self.o.data.update(); setv(self.m, "mv", t * speed); setv(self.m, "amt", amt)
def nz3(x, y, z):
    """Cheap smooth noise for arrays."""
    return np.sin(x * 1.7 + 1.3 * np.sin(y * 1.1 + z)) * .5 + np.sin(x * 3.1 - z * 1.9 + 2.1 * np.sin(y * 2.3 - z * .7)) * .3 + np.sin(x * 5.9 + y * 3.7 + z * 2.8) * .2
def stalled(Z, t, k):
    """Separation: past the crest the air above lifts off the skin and rolls up into eddies. k 0..1."""
    if k <= 0: return Z
    x, y = Z.real, Z.imag; xs = 1.0 - 2.3 * k; j = np.arange(NL)[:, None]; mid = y[:, NP // 2:NP // 2 + 1]; up = (mid > .02).astype(float); rank = np.cumsum(up, 0); w = up * np.exp(-(rank - 1) * .20); g = np.clip((x - xs) / 2.6, 0, None); g = np.minimum(g, 1.6) ** 1.15
    return x + 1j * (y + k * w * g * .55) + k * w * np.minimum(g, 1.2) * .42 * (nz3(x * 1.1 - t * 5.2, j * .9, t * 2.0) * .8 + 1j * nz3(x * 1.2 - t * 5.0 + 9, j * .8 + 4, t * 2.3 + 2))
def build_section(cl):
    """A slice of a real wing: painted skin, polished leading edge, and the cut face with its spars, ribs and fuel space."""
    from PIL import Image, ImageDraw
    th = np.linspace(0, 2 * math.pi, 241)[:-1]; q = jou(th); X, Z = -q.real * SCL, q.imag * SCL; D = 9.0; n = len(X); ny = 40; vs = [(x, D * j / ny, z) for j in range(ny + 1) for x, z in zip(X, Z)]; fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(ny) for i in range(n)]
    skin = bpy.data.materials.new("skin"); skin.use_nodes = True; N, L = nodes(skin); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], s.inputs[0]); cb = N.new("ShaderNodeCombineXYZ"); L.new(s.outputs[0], cb.inputs[0]); L.new(s.outputs[1], cb.inputs[1]); br = N.new("ShaderNodeTexBrick"); L.new(cb.outputs[0], br.inputs["Vector"])
    for k_, v_ in (("Scale", 1.0), ("Mortar Size", .006), ("Mortar Smooth", .2), ("Brick Width", 1.35), ("Row Height", 2.2)): br.inputs[k_].default_value = v_
    br.inputs["Color1"].default_value = (.70, .72, .74, 1); br.inputs["Color2"].default_value = (.66, .68, .70, 1); br.inputs["Mortar"].default_value = (.20, .21, .23, 1); rv = N.new("ShaderNodeTexVoronoi"); rv.inputs["Scale"].default_value = 14; rv.inputs["Randomness"].default_value = 0.0; L.new(cb.outputs[0], rv.inputs["Vector"]); riv = mth(N, L, "LESS_THAN", rv.outputs["Distance"], .09)
    lead = mth(N, L, "GREATER_THAN", s.outputs[0], 2 * SCL * .84); mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; L.new(mth(N, L, "MULTIPLY", riv, .35), mx.inputs["Factor"]); L.new(br.outputs["Color"], mx.inputs["A"]); mx.inputs["B"].default_value = (.35, .36, .38, 1); m2 = N.new("ShaderNodeMix"); m2.data_type = "RGBA"; L.new(lead, m2.inputs["Factor"]); L.new(mx.outputs["Result"], m2.inputs["A"]); m2.inputs["B"].default_value = (.82, .83, .85, 1)
    L.new(m2.outputs["Result"], b.inputs["Base Color"]); L.new(lead, b.inputs["Metallic"]); b.inputs["Roughness"].default_value = .24; b.inputs["Coat Weight"].default_value = .4; o = mesh_obj("section", vs, fs, skin, smooth=True, coll=cl)
    W, H_ = 2400, 620; x0, x1, z0, z1 = -3.4, 3.4, -.75, 1.0; U = lambda x: (x - x0) / (x1 - x0) * W; VV = lambda z: (z1 - z) / (z1 - z0) * H_; im = Image.new("RGB", (W, H_), (44, 46, 50)); d = ImageDraw.Draw(im); prof = list(zip(X, Z)); cx, cz = float(np.mean(X)), float(np.mean(Z))
    d.polygon([(U(x), VV(z)) for x, z in prof], fill=(196, 199, 203)); inn = []
    for i in range(n): t_ = np.array([X[(i + 1) % n] - X[i - 1], Z[(i + 1) % n] - Z[i - 1]]); t_ /= np.linalg.norm(t_) + 1e-9; nn = np.array([-t_[1], t_[0]]); inn.append((X[i] + nn[0] * .045, Z[i] + nn[1] * .045) if nn @ np.array([0 - 0, cz - Z[i]]) > -.6 else (X[i], Z[i]))
    d.polygon([(U(x), VV(z)) for x, z in inn], fill=(58, 74, 52)); up = lambda x: max([z for a, z in prof if abs(a - x) < .05] or [0]); dn = lambda x: min([z for a, z in prof if abs(a - x) < .05] or [0])
    for x in (1.75, .35, -1.15): d.rectangle([U(x) - 11, VV(up(x)), U(x) + 11, VV(dn(x))], fill=(206, 208, 210)); d.rectangle([U(x) - 34, VV(up(x)) + 6, U(x) + 34, VV(up(x)) + 24], fill=(206, 208, 210)); d.rectangle([U(x) - 34, VV(dn(x)) - 24, U(x) + 34, VV(dn(x)) - 6], fill=(206, 208, 210))
    for x in np.arange(-2.2, 2.6, .2): d.line([(U(x), VV(up(x)) + 10), (U(x), VV(up(x)) + 42), (U(x) + 16, VV(up(x)) + 42)], fill=(150, 160, 140), width=6); d.line([(U(x), VV(dn(x)) - 10), (U(x), VV(dn(x)) - 38), (U(x) + 16, VV(dn(x)) - 38)], fill=(150, 160, 140), width=6)
    for x, r in ((1.05, 46), (-.4, 50), (-1.8, 22)): c = (U(x), VV((up(x) + dn(x)) / 2)); d.ellipse([c[0] - r * 1.5, c[1] - r, c[0] + r * 1.5, c[1] + r], fill=(24, 28, 24), outline=(120, 134, 104), width=5)
    d.line([(U(x), VV(z)) for x, z in prof] + [(U(prof[0][0]), VV(prof[0][1]))], fill=(226, 229, 233), width=26, joint="curve")
    cap = img_mat("cutface", im, 0, .5); f = mesh_obj("section_cut", [(x, -.004, z) for x, z in zip(X, Z)], [tuple(range(n))], cap, coll=cl); uv = f.data.uv_layers.new().data
    for li, lp in enumerate(f.data.loops): c = f.data.vertices[lp.vertex_index].co; uv[li].uv = ((c.x - x0) / (x1 - x0), (c.z - z0) / (z1 - z0))
    e = bpy.data.objects.new("SECTION", None); cl.objects.link(e); o.parent = e; f.parent = e; AR["sec"] = e
def section_pose(al, p=(0, 0, 0)):
    e = AR["sec"]; e.location = p; e.rotation_euler = (0, -al, 0)       # nose (+x) up
def shock_mat():
    m, fac = glow_mat("shock", (1.0, .16, .03), 1.6); N, L = nodes(m); uv = N.new("ShaderNodeTexCoord"); s = N.new("ShaderNodeSeparateXYZ"); L.new(uv.outputs["UV"], s.inputs[0]); lo = mth(N, L, "SUBTRACT", 1.0, s.outputs[1], cl=True); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 5; cb = N.new("ShaderNodeCombineXYZ"); L.new(s.outputs[0], cb.inputs[0]); L.new(s.outputs[1], cb.inputs[1]); L.new(valnode(m, "mv"), cb.inputs[2]); L.new(cb.outputs[0], nz.inputs["Vector"])
    L.new(mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "POWER", lo, 1.7), 1.25), mth(N, L, "MULTIPLY", mth(N, L, "ADD", .35, nz.outputs["Fac"]), mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", s.outputs[0], 14.0, cl=True), mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", 1.0, s.outputs[0]), 3.0, cl=True)))), valnode(m, "amt", 0.0), cl=True), fac); return m
def build_shock(cl):
    m = shock_mat(); X = -.55; zt = .62; n = 14; vs, fs = [], []
    for j in range(n + 1): v = j / n; vs += [(X - .42 * v * v, -.12, zt + 2.2 * v), (X - .42 * v * v, 9, zt + 2.2 * v)]
    for j in range(n): fs.append((2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2))
    o = mesh_obj("shock", vs, fs, m, coll=cl); uv = o.data.uv_layers.new().data
    for li, lp in enumerate(o.data.loops): i = lp.vertex_index; uv[li].uv = (i % 2, (i // 2) / n)
    o.visible_shadow = False; o.parent = AR["sec"]; AR["shock"] = (o, m)
