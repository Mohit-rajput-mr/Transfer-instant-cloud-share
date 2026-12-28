# Limestone: the material, uneven hand-cut surfaces, the 20 x 20 cm shaft (block by block), the slab with its copper pins,
# the hidden space with the red marks, all from the published measurements (FACTS.md). Our own reconstruction of the marks.
from core import *
from robot import curve2d, circ, rbox, link
S = {}
nz = lambda x, y, z=0.0: noise.noise(V((x, y, z)))
def fbm(x, y, z=0.0, o=4): return noise.fractal(V((x, y, z)), 0.9, 2.1, o)
def limestone(name, tex="white_plaster_rough_01", scale=0.6, tint=(1.25, 1.18, 1.05), tone=(0.55, 0.49, 0.40), mixv=0.5, pits=0.5, tool=0.0, tool_ang=0.6, grain=1.0, stain=0.35, bumpd=0.0012, rough=0.92, paint=None, sat=1.0, unit=1.0):
    """Scanned stone (box-projected) blended with worked limestone: grain, pits, chisel lines, stains. unit = metres per scene unit of detail."""
    m = pbr(name, tex, scale); nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]
    tc = next(n for n in N if n.type == "TEX_COORD"); ob = tc.outputs["Object"]; col = b.inputs["Base Color"].links[0].from_socket
    bw = N.new("ShaderNodeRGBToBW"); link(nt, col, bw.inputs[0]); gr = N.new("ShaderNodeMix"); gr.data_type = "RGBA"; gr.inputs["Factor"].default_value = 0.65; link(nt, col, gr.inputs["A"]); link(nt, bw.outputs[0], gr.inputs["B"])
    tn = N.new("ShaderNodeMix"); tn.data_type = "RGBA"; tn.blend_type = "MULTIPLY"; tn.inputs["Factor"].default_value = 1; link(nt, gr.outputs["Result"], tn.inputs["A"]); tn.inputs["B"].default_value = (*[t * 2.0 for t in tint], 1)
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["Factor"].default_value = mixv; link(nt, tn.outputs["Result"], mx.inputs["A"]); mx.inputs["B"].default_value = (*tone, 1); c = c_plain = mx.outputs["Result"]
    def nse(s, det=6, rg=0.6):
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = s / unit; n.inputs["Detail"].default_value = det; n.inputs["Roughness"].default_value = rg; link(nt, ob, n.inputs["Vector"]); return n.outputs["Fac"]
    def rng(v, a, b_, c_=0.0, d=1.0):
        r = N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = a; r.inputs["From Max"].default_value = b_; r.inputs["To Min"].default_value = c_; r.inputs["To Max"].default_value = d; link(nt, v, r.inputs["Value"]); return r.outputs[0]
    def mul(ca, fac, rgb):
        q = N.new("ShaderNodeMix"); q.data_type = "RGBA"; q.blend_type = "MULTIPLY"; link(nt, fac, q.inputs["Factor"]); link(nt, ca, q.inputs["A"]); q.inputs["B"].default_value = (*rgb, 1); return q.outputs["Result"]
    c = mul(c, rng(nse(5, 7), 0.42, 0.72, 0, stain * 1.6), (0.62, 0.52, 0.40)); c = mul(c, rng(nse(38, 8, 0.7), 0.50, 0.74, 0, stain), (0.66, 0.60, 0.52)); c = mul(c, rng(nse(420, 3, 0.7), 0.35, 0.7, 0, 0.35 * grain), (0.62, 0.58, 0.52))
    oi = N.new("ShaderNodeObjectInfo"); c = mul(c, rng(oi.outputs["Random"], 0, 1, 0, 0.5), (0.80, 0.75, 0.68))   # no two blocks the same shade
    # relief: grain + pits + chisel lines, on top of the scan's own normal map
    vo = N.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 95 / unit; vo.inputs["Randomness"].default_value = 1; link(nt, ob, vo.inputs["Vector"]); pm = rng(nse(26, 3), 0.50, 0.62)
    pt = rng(vo.outputs["Distance"], 0.10, 0.26, -1.0, 0.0); p2 = N.new("ShaderNodeMath"); p2.operation = "MULTIPLY"; link(nt, pt, p2.inputs[0]); link(nt, pm, p2.inputs[1]); h = N.new("ShaderNodeMath"); h.operation = "MULTIPLY_ADD"; link(nt, p2.outputs[0], h.inputs[0]); h.inputs[1].default_value = pits; link(nt, rng(nse(210, 8, 0.72), 0, 1, 0, 0.9 * grain), h.inputs[2]); hh = h.outputs[0]
    dk = N.new("ShaderNodeMath"); dk.operation = "MULTIPLY"; link(nt, p2.outputs[0], dk.inputs[0]); dk.inputs[1].default_value = -0.75 * min(1, pits); c = mul(c, dk.outputs[0], (0.38, 0.32, 0.25))
    if tool:
        mp = N.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (tool_ang, 0.3, tool_ang); link(nt, ob, mp.inputs["Vector"]); w = N.new("ShaderNodeTexWave"); w.inputs["Scale"].default_value = 190 / unit; w.inputs["Distortion"].default_value = 5.0; w.inputs["Detail"].default_value = 4; w.inputs["Detail Scale"].default_value = 0.6; link(nt, mp.outputs[0], w.inputs["Vector"])
        a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY_ADD"; link(nt, w.outputs["Fac"], a.inputs[0]); a.inputs[1].default_value = tool; link(nt, hh, a.inputs[2]); hh = a.outputs[0]
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.85; bp.inputs["Distance"].default_value = bumpd * unit; link(nt, hh, bp.inputs["Height"])
    if b.inputs["Normal"].is_linked: link(nt, b.inputs["Normal"].links[0].from_socket, bp.inputs["Normal"])
    link(nt, bp.outputs[0], b.inputs["Normal"]); b.inputs["Specular IOR Level"].default_value = 0.25
    for l in list(b.inputs["Roughness"].links): nt.links.remove(l)
    b.inputs["Roughness"].default_value = rough
    if paint:   # a painted layer: an image (red ochre, alpha) laid by the object's UVs, eaten away by the grain
        tx = N.new("ShaderNodeTexImage"); tx.image = paint; tx.extension = "CLIP"; uv = N.new("ShaderNodeUVMap"); link(nt, uv.outputs[0], tx.inputs["Vector"]); g2 = rng(nse(330, 6, 0.75), 0.36, 0.56, 0.25, 1.0)
        a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY"; link(nt, tx.outputs["Alpha"], a.inputs[0]); link(nt, g2, a.inputs[1]); q = N.new("ShaderNodeMix"); q.data_type = "RGBA"; link(nt, a.outputs[0], q.inputs["Factor"]); link(nt, c, q.inputs["A"]); link(nt, tx.outputs["Color"], q.inputs["B"]); c = q.outputs["Result"]
    link(nt, c, b.inputs["Base Color"]); return quick(m, c_plain, 0.80, rough)
def quick(m, c_plain, k, rough):
    """Only what the camera sees gets the full stone; light that bounces off it needs just its colour (a third of the render time)."""
    nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]; o = N["Material Output"]; d = N.new("ShaderNodeBsdfDiffuse"); d.inputs["Roughness"].default_value = 0.6; g = N.new("ShaderNodeMix"); g.data_type = "RGBA"; g.blend_type = "MULTIPLY"; g.inputs["Factor"].default_value = 1; link(nt, c_plain, g.inputs["A"]); g.inputs["B"].default_value = (k, k * 0.97, k * 0.93, 1); link(nt, g.outputs["Result"], d.inputs["Color"])
    lp = N.new("ShaderNodeLightPath"); x = N.new("ShaderNodeMixShader"); link(nt, lp.outputs["Is Camera Ray"], x.inputs[0]); link(nt, d.outputs[0], x.inputs[1]); link(nt, b.outputs[0], x.inputs[2]); link(nt, x.outputs[0], o.inputs["Surface"]); return m
def sheet(name, o, u, v, nu, nv, mat, cl, h=None, uv=False, flip=False):
    """A grid o + a*u + b*v (a, b in 0..1) raised along its normal by h(a, b, point): an uneven, hand-cut face."""
    o, u, v = V(o), V(u), V(v); n = u.cross(v).normalized() * (-1 if flip else 1); vs = []
    for j in range(nv + 1):
        for i in range(nu + 1): a, b = i / nu, j / nv; p = o + u * a + v * b; vs.append(p + n * h(a, b, p) if h else p)
    fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    if flip: fs = [f[::-1] for f in fs]
    ob = mesh_obj(name, vs, fs, mat, smooth=True, coll=cl)
    if uv:
        L = ob.data.uv_layers.new(name="UVMap")
        for lp in ob.data.loops: k = lp.vertex_index; L.data[lp.index].uv = ((k % (nu + 1)) / nu, 1 - (k // (nu + 1)) / nv)
    return ob
HW, HT = 0.1025, 0.206        # half width and height of the shaft
YS, TS, YB = 6.00, 0.060, 6.25   # the slab's front, its thickness, the face of the second stone
def marks_image():
    """The red marks on the floor behind the slab, drawn by hand from the published descriptions (FACTS.md [3]): our reconstruction.
    1900 px = the space's depth (left to right = away from the slab), 2050 px = its width (bottom = right wall)."""
    from PIL import Image, ImageDraw, ImageFilter; import numpy as np
    W_, H_ = 1900, 2050; A_ = Image.new("L", (W_, H_), 0); d = ImageDraw.Draw(A_); r = random.Random(12)
    def stroke(pts, w, w1=None, q=60):   # a loaded brush: width breathes, edges ragged
        w1 = w if w1 is None else w1; n = len(pts) - 1
        for i in range(q * n + 1):
            s = i / q; k = min(n - 1, int(s)); f = s - k; p0, p1, p2, p3 = pts[max(0, k - 1)], pts[k], pts[k + 1], pts[min(n, k + 2)]
            c = [0.5 * (2 * p1[j] + (p2[j] - p0[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * f ** 3) for j in (0, 1)]
            ww = lerp(w, w1, i / (q * n)) * (0.86 + 0.22 * nz(s * 3.1, w * 0.01, 2)) / 2; x, y = c[0] + r.uniform(-2, 2), c[1] + r.uniform(-2, 2); d.ellipse([x - ww, y - ww, x + ww, y + ww], fill=int(225 + 25 * nz(s * 2, 5)))
    stroke([(-30, 1262), (420, 1250), (980, 1240), (1500, 1226), (1930, 1214)], 58, 50, 200)     # the long mason's line, parallel to the wall
    def rot(P, c, a, s=1.0): return [(c[0] + s * (x * math.cos(a) - y * math.sin(a)), c[1] + s * (x * math.sin(a) + y * math.cos(a))) for x, y in P]
    a = math.radians(-45 + 90)   # the figures stand at about 45 degrees to the line
    stroke(rot([(0, -120), (10, -40), (4, 40), (-14, 130)], (760, 1520), a), 46, 30)                                # one stroke
    c2 = (985, 1610); stroke(rot([(-18, -118), (18, -122)], c2, a), 104, 92); stroke(rot([(10, -96), (-6, -30), (-52, 60), (-86, 132)], c2, a), 44, 26); stroke(rot([(-4, -36), (34, 30), (84, 118)], c2, a), 40, 24)   # a dotted, two-legged figure
    c3 = (1235, 1700); stroke(rot([(-150, 70), (-60, 10), (50, -46), (150, -80)], c3, a), 34, 48); stroke(rot([(60, -110), (96, -84)], c3, a), 44, 30)   # a long slanting stroke
    stroke([(1560, 1830), (1640, 1846)], 42, 26); stroke([(1700, 1742), (1752, 1790)], 36, 22); stroke([(210, 1400), (300, 1540), (330, 1650)], 70, 34)
    n = np.asarray(A_.filter(ImageFilter.GaussianBlur(3)), dtype=np.float32) / 255; rs = np.random.default_rng(5)
    g = np.zeros((H_, W_), np.float32)
    for s, w in ((9, 0.35), (26, 0.35), (90, 0.3)): g += w * np.asarray(Image.fromarray((rs.random((H_ // s + 2, W_ // s + 2)) * 255).astype(np.uint8)).resize((W_, H_), Image.BICUBIC), dtype=np.float32) / 255
    al = np.clip((n * 1.35 - g * 1.12) * 2.2, 0, 1) * (0.62 + 0.38 * g); c = np.zeros((H_, W_, 4), np.uint8); c[..., 0] = 128 + 34 * g; c[..., 1] = 38 + 26 * g; c[..., 2] = 22 + 20 * g; c[..., 3] = (al * 235).astype(np.uint8); return Image.fromarray(c, "RGBA")
def chip(d, k, seed, q, amp):   # how much stone has broken off near an edge (d = distance to the edge)
    w = 0.004 + 0.010 * max(0, nz(q * 23, seed)) + 0.012 * max(0, nz(q * 7, seed + 9)) ** 2; return -amp * (1 - d / w) ** 2 if d < w else 0.0
def build_shaft(cl, y0=-2.0):
    M = S["mat"] = {}; rd = random.Random(3)
    M["wall"] = limestone("sh_wall", scale=0.42, tone=(0.60, 0.545, 0.455), mixv=0.45, pits=0.55, tool=0.16, stain=0.30); M["ceil"] = limestone("sh_ceil", scale=0.5, tone=(0.57, 0.51, 0.42), mixv=0.45, pits=0.6, tool=0.22, tool_ang=1.1, stain=0.34)
    M["floor"] = limestone("sh_floor", tex="worn_rock_natural_01", scale=0.55, tint=(1.15, 1.05, 0.92), tone=(0.46, 0.39, 0.30), mixv=0.45, pits=1.1, stain=0.62, bumpd=0.0020); M["cut"] = limestone("sh_cut", tex="worn_rock_natural_01", scale=0.8, tint=(1.05, 0.95, 0.80), tone=(0.44, 0.37, 0.28), mixv=0.45, pits=0.9, stain=0.5, bumpd=0.003)
    S["near"], S["cutf"] = [], []; y = y0; k = 0; walls = []
    YE = YS + TS + 0.001
    while y < YE - 1e-6:   # the inverted-U blocks (walls + ceiling in one) and the floor slabs, each with its own joints
        ln = min(rd.uniform(1.05, 1.65), YE - y) if YE - y > 2.2 else YE - y; y1 = y + ln; fine = 0.0045 if y1 > 3.4 else 0.008; nu = max(8, int(ln / fine)); nv = int(0.206 / fine); ox, oz = rd.uniform(-0.0012, 0.0012), rd.uniform(-0.0010, 0.0010)
        def h(sd, yy0=y, yy1=y1): return lambda a, b, p: 0.0016 * fbm(p.y * 5, p.x * 9 + p.z * 9, sd) + 0.0005 * nz(p.y * 60, (p.x + p.z) * 60, sd) + chip(p.y - yy0, 0, sd, p.x + p.z, 0.0065) + (chip(yy1 - p.y, 0, sd + 3, p.x + p.z, 0.0060) if yy1 < YS else 0)
        w0 = sheet("w_L%d" % k, (-HW + ox, y, -0.005), (0, ln, 0), (0, 0, HT + 0.010), nu, nv, M["wall"], cl, h(k * 7.1)); w1 = sheet("w_R%d" % k, (HW + ox, y, -0.005), (0, ln, 0), (0, 0, HT + 0.010), nu, nv, M["wall"], cl, h(k * 7.1 + 2), flip=True); c = sheet("w_C%d" % k, (-HW - 0.005, y, HT + oz), (0, ln, 0), (2 * HW + 0.010, 0, 0), nu, nv, M["ceil"], cl, h(k * 7.1 + 4)); S["near"].append(w1)
        f0 = y - 0.35; S.setdefault("f", []); y = y1; k += 1
    y = y0; k = 0
    while y < YS + 0.24:
        ln = rd.uniform(1.3, 2.0); ln = ln if y + ln < YS - 0.7 else YB + 0.02 - y; y1 = y + ln; fine = 0.005 if y1 > 3.4 else 0.009; nu = int(min(ln, 8) / fine)
        if y1 > YS: ln = YE - y; y1 = YE; nu = int(ln / fine)
        sheet("fl%d" % k, (-HW - 0.005, y, 0), (2 * HW + 0.010, 0, 0), (0, ln, 0), int(2 * HW / fine), nu, M["floor"], cl, lambda a, b, p, k=k, q0=y, q1=y1: 0.0030 * fbm(p.y * 7, p.x * 9, k) + 0.0012 * nz(p.y * 70, p.x * 70, k) + chip(p.y - q0, 0, k, p.x, 0.006) - 0.0012); y = y1; k += 1
        if y >= YS - 1e-6: break
    # the cut faces of the blocks round the shaft, for the shots that look in from the side (the near wall is then hidden)
    y = y0 - 0.4; k = 0
    for (z0, z1, sd) in ((-0.62, -0.002, 1), (HT + 0.002, HT + 0.66, 2)):
        y = y0 - 0.3 * sd
        while y < YB + 0.8:
            ln = rd.uniform(1.0, 1.7); q = sheet("cut%d" % k, (HW + rd.uniform(-0.002, 0.004), y + 0.0015, z0), (0, ln - 0.003, 0), (0, 0, z1 - z0), int(ln / 0.02), 32, M["cut"], cl, lambda a, b, p, k=k: 0.010 * fbm(p.y * 3, p.z * 3, k) + 0.003 * nz(p.y * 24, p.z * 24, k) - 0.012 * max(0, 1 - min(a, 1 - a) * ln / 0.02) - 0.008 * max(0, 1 - min(b, 1 - b) * 0.62 / 0.015)); S["cutf"].append(q); y += ln; k += 1
    box("dark_end", (0, y0 - 0.02, 0.1), (0.4, 0.02, 0.4), flat("blackstone", (0.004, 0.004, 0.004), 1), cl)
PINS = (-0.043, 0.036); HOLE = (-0.004, 0.080)
def build_door(cl):
    M = S["mat"]; pol = limestone("slab", scale=0.35, tint=(1.32, 1.26, 1.13), tone=(0.66, 0.605, 0.51), mixv=0.55, pits=0.18, grain=0.5, stain=0.26, bumpd=0.0005, rough=0.62)
    e = [(-HW + 0.002, 0.0035), (-HW + 0.010, 0.0012), (HW - 0.013, 0.0020), (HW - 0.007, 0.008), (HW - 0.002, 0.013), (HW - 0.0015, HT - 0.004), (HW - 0.010, HT - 0.0015), (-HW + 0.004, HT - 0.001), (-HW + 0.0015, HT - 0.010)]
    sl = curve2d("slab", [e, circ(0.0102, 56, HOLE)], TS, 0.0011, pol, cl, axis="Y"); sl.location.y = YS + TS / 2; S["slab"] = sl
    cop = bpy.data.materials.new("copper"); cop.use_nodes = True; nt = cop.node_tree; N = nt.nodes; b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord")   # old copper: near black, with green and a little bare metal
    n1 = N.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 260; n1.inputs["Detail"].default_value = 8; link(nt, tc.outputs["Object"], n1.inputs["Vector"]); cr = N.new("ShaderNodeValToRGB"); link(nt, n1.outputs["Fac"], cr.inputs[0]); el = cr.color_ramp.elements; el[0].position = 0.36; el[0].color = (0.012, 0.014, 0.012, 1); el[1].position = 0.74; el[1].color = (0.085, 0.20, 0.155, 1); x = el.new(0.52); x.color = (0.030, 0.042, 0.034, 1); x = el.new(0.60); x.color = (0.09, 0.055, 0.030, 1)
    link(nt, cr.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.72; b.inputs["Metallic"].default_value = 0.35; bp = N.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.0011; link(nt, n1.outputs["Fac"], bp.inputs["Height"]); link(nt, bp.outputs[0], b.inputs["Normal"])
    mor = limestone("mortar", tex="white_rough_plaster", scale=0.12, tint=(1.0, 0.98, 0.92), tone=(0.74, 0.71, 0.64), mixv=0.5, pits=0.9, stain=0.1, bumpd=0.0010)
    def lump(name, pts, rad, mat, sq=1.0, sd=0, seg=14, sub=10, amp=0.18):   # an uneven bar along a smooth path
        q = [];
        for i in range(len(pts) - 1):
            for j in range(sub): q.append((V(pts[i]).lerp(V(pts[i + 1]), j / sub), lerp(rad[i], rad[i + 1], j / sub)))
        q.append((V(pts[-1]), rad[-1])); P = [p for p, _ in q]
        for _ in range(4): P = [P[0]] + [(P[i - 1] + P[i] * 2 + P[i + 1]) / 4 for i in range(1, len(P) - 1)] + [P[-1]]
        vs, fs = [], []; pa = None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized(); a = (V((1, 0, 0)) - d * d.x).normalized(); c = d.cross(a)
            for k in range(seg): th = 2 * math.pi * k / seg; r = q[i][1] * (1 + amp * noise.noise(V((i * 0.35, k * 0.6, sd))) + amp * 0.6 * noise.noise(V((i * 0.9, k * 1.7, sd + 4)))); vs.append(p + a * math.cos(th) * r + c * math.sin(th) * r * sq)
        for i in range(len(P) - 1):
            for k in range(seg): fs.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
        fs += [tuple(range(seg))[::-1], tuple((len(P) - 1) * seg + k for k in range(seg))]; return mesh_obj(name, vs, fs, mat, smooth=True, coll=cl)
    for i, x in enumerate(PINS):
        L_ = 0.030 if i == 0 else 0.041
        lump("pin%d" % i, [(x, YS + 0.004, 0.166), (x, YS - 0.004, 0.1665), (x, YS - 0.0078, 0.160), (x + 0.001, YS - 0.0062, 0.166 - L_ * 0.6), (x + (0.002 if i else -0.001), YS - 0.0046, 0.166 - L_)], [0.0046, 0.0048, 0.0046, 0.0036, 0.0026 if i else 0.0034], cop, 0.8, 3 + i)
        lump("mor%d" % i, [(x - 0.001, YS - 0.0002, 0.166 - L_ - 0.009), (x + 0.001, YS - 0.0012, 0.166 - L_ + 0.001), (x, YS + 0.001, 0.172 - L_ * 0.55)], [0.0040, 0.0072, 0.0030], mor, 0.22, 20 + i, amp=0.5)
        yb = YS + TS; rl = 0.0058 if i == 0 else 0.0064; ring = [(x + 0.0010 * math.sin(a * 1.7), yb + 0.0035 + rl * (1 - math.cos(a)) * 0.95, 0.158 + rl * math.sin(a) * 1.15) for a in [k * 2 * math.pi / 10 for k in range(10 if i == 0 else 9)]]
        lump("loop%d" % i, [(x, yb - 0.003, 0.158)] + ring[1:] + ([(x, yb - 0.002, 0.1565)] if i == 0 else []), [0.0021 + 0.0005 * (i == 1) * (k % 3) for k in range(len(ring) + (1 if i == 0 else 0))], cop, 1.0, 30 + i, sub=6, amp=0.25 + 0.2 * i)
        lump("morb%d" % i, [(x - 0.004, yb + 0.0002, 0.150), (x, yb + 0.0016, 0.157), (x + 0.003, yb + 0.0002, 0.165)], [0.003, 0.0062 if i else 0.0040, 0.003], mor, 0.25, 40 + i, amp=0.5)
    # ---- the hidden space
    fine = 0.0018; D = YB - YS - TS; y0 = YS + TS; wl = limestone("ch_wall", scale=0.30, tone=(0.62, 0.565, 0.47), mixv=0.5, pits=0.35, tool=0.03, tool_ang=0.9, stain=0.25, bumpd=0.0011)
    hh = lambda sd: lambda a, b, p: 0.0011 * fbm(p.y * 12, (p.x + p.z) * 12, sd) + 0.0003 * nz(p.y * 110, (p.x + p.z) * 110, sd)
    n = int(D / fine); w = int(HT / fine); sheet("ch_L", (-HW, y0, -0.004), (0, D, 0), (0, 0, HT + 0.008), n, w, wl, cl, hh(51)); S["near"].append(sheet("ch_R", (HW, y0, -0.004), (0, D, 0), (0, 0, HT + 0.008), n, w, wl, cl, hh(52), flip=True)); sheet("ch_C", (-HW - 0.004, y0, HT), (0, D, 0), (2 * HW + 0.008, 0, 0), n, w, wl, cl, hh(53))
    pim = pil_img("marks", marks_image()); fm = limestone("ch_floor", tex="worn_rock_natural_01", scale=0.34, tint=(1.18, 1.10, 1.0), tone=(0.55, 0.48, 0.39), mixv=0.55, pits=0.7, stain=0.35, bumpd=0.0011, paint=pim)
    S["marks"] = sheet("ch_floor", (-HW, y0 - 0.0005, 0), (0, D + 0.004, 0), (2 * HW, 0, 0), n, w, fm, cl, lambda a, b, p: 0.0016 * fbm(p.y * 16, p.x * 16, 61) + 0.0006 * nz(p.y * 90, p.x * 90, 8), uv=True, flip=True)
    rg = limestone("second", tex="worn_rock_natural_01", scale=0.42, tint=(1.22, 1.06, 0.80), tone=(0.52, 0.42, 0.28), mixv=0.4, pits=0.9, stain=0.5, bumpd=0.0022)
    S["second"] = sheet("second", (-HW - 0.012, YB, -0.004), (2 * HW + 0.024, 0, 0), (0, 0, HT + 0.012), 150, 140, rg, cl, lambda a, b, p: 0.0085 * fbm(p.x * 13, p.z * 13, 71, 5) + 0.0022 * nz(p.x * 55, p.z * 55, 5) + 0.004 * abs(nz(p.x * 22, p.z * 9, 3)), flip=False)
    bk = sheet("cutb", (HW + 0.001, YB + 0.002, -0.004), (0, 0.8, 0), (0, 0, HT + 0.008), 40, 20, S["mat"]["cut"], cl, lambda a, b, p: 0.008 * fbm(p.y * 4, p.z * 4, 77) - 0.01 * max(0, 1 - a / 0.03)); S["cutf"].append(bk)
    # crumbs and dust lying behind the slab, mostly on the right
    rd = random.Random(8); cm = limestone("crumb", tex="worn_rock_natural_01", scale=0.05, tone=(0.60, 0.53, 0.43), mixv=0.5, pits=0.4, stain=0.3, bumpd=0.0004); proto = []
    for k in range(5):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        for v in bm.verts: v.co *= 1 + 0.55 * noise.noise(v.co * 1.4 + V((k * 5, 0, 0))); v.co.z *= 0.6
        me = bpy.data.meshes.new("crumb"); bm.to_mesh(me); bm.free(); me.materials.append(cm); proto.append(me)
    for i in range(330):
        ins = i < 120; y = rd.uniform(y0 + 0.003, YB - 0.004) if ins else rd.uniform(3.2, YS - 0.004); x = min(HW - 0.004, abs(rd.gauss(0.075, 0.03))) * (1 if rd.random() < (0.85 if ins else 0.5) else -1); r = 0.0006 + 0.0022 * rd.random() ** 3; o = bpy.data.objects.new("cr", rd.choice(proto)); cl.objects.link(o); o.location = (x, y, r * 0.4); o.scale = (r, r * rd.uniform(0.7, 1.4), r); o.rotation_euler.z = rd.uniform(0, 6)
def shaft_open(op):
    """op: the near wall is taken away and the cut blocks are shown (side view); else the closed shaft."""
    for o in S["near"]: o.hide_render = op
    for o in S["cutf"]: o.hide_render = not op
