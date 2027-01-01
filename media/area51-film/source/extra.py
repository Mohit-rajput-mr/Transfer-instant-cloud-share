# The last pieces: the hangars of the base as buildings on the satellite picture, the covered airplane of our guess, the atom of element 115.
from sets2 import *
from core import _img
def build_base(c):
    """Every bright roof the satellite sees becomes a low building of that size (1 unit = 100 m)."""
    im = np.asarray(Image.open(os.path.join(ROOT, "geo", "sat_small.jpg")).convert("L"), np.float32); lit = im > 190; lit[:470] = False; seen = np.zeros(lit.shape, bool); rf = flat("roof", (.62, .63, .63), .5); wl = flat("wallb", (.42, .41, .38), .8); n = 0; X["bld"] = []
    for i, j in zip(*np.nonzero(lit)):
        if seen[i, j] or not (400 < j < 500 and 485 < i < 705 or 570 < j < 600 and 780 < i < 815): continue
        st, px = [(i, j)], []; seen[i, j] = True
        while st:
            a, b = st.pop(); px.append((a, b))
            for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                p = (a + da, b + db)
                if lit[p] and not seen[p]: seen[p] = True; st.append(p)
        if len(px) < 5: continue
        p = np.array(px, float); ctr = p.mean(0); q = p - ctr; ev, R_ = np.linalg.eigh(np.cov(q.T) + np.eye(2) * .05); e = q @ R_; L_ = np.ptp(e, axis=0) + 1; x, y = (ctr[1] + .5 - 550) / 10, (550 - ctr[0] - .5) / 10; ax = math.atan2(-R_[0, 1], R_[1, 1]); l, w_ = L_[1] / 10, L_[0] / 10; h = .13 + .05 * min(w_, 1.2); z = (height(x * 100, y * 100) - X["z0"]) / 100
        V_ = [(sx * l / 2, sy * w_ / 2, zz) for zz in (-.05, h) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(-l / 2, 0, h + w_ * .13), (l / 2, 0, h + w_ * .13)]; o = mesh_obj("bd%d" % n, V_, [(0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 9, 5), (3, 0, 4, 8, 7), (4, 5, 9, 8), (6, 7, 8, 9)], wl, c); o.data.materials.append(rf); o.data.polygons[4].material_index = o.data.polygons[5].material_index = 1; o.location = (x, y, z); o.rotation_euler = (0, 0, ax); X["bld"].append(o); n += 1
    print("buildings", n)
def build_covered(c):
    """A big dust sheet over something with wings and no cockpit: the shape is our guess, so it stays covered."""
    n = 360; g = np.linspace(-13, 13, n); gx, gy = np.meshgrid(g, g); ax = np.abs(gx); le, te = -7.6 + ax * .78, 3.4 + ax * .30 - 2.3 * np.clip(1 - ax / 3.4, 0, 1); ins = np.minimum(gy - le, te - gy); ins = np.minimum(ins, 11.2 - ax); wing = np.where(ins > 0, 2.35 + .30 * np.clip(ins / 1.2, 0, 1) ** .6 - .012 * ax, -9); hump = 2.5 + 1.5 * np.sqrt(np.clip(1 - (gx / 2.5) ** 2 - ((gy + 1.6) / 5.0) ** 2, 0, 1)); z = np.maximum(wing, np.where(hump > 2.5, hump, -9)); wf = z.copy()
    for k in range(70):      # the cloth hangs off the edges, steep but not straight down
        for a, b in ((0, 1), (0, -1), (1, 1), (1, -1)): z = np.maximum(z, np.roll(z, b, a) - .0724 * 4.2)
    z = np.maximum(z, .012); drop = np.clip((2.3 - z) / 2.3, 0, 1) * (z > .02)
    for k in range(5): z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
    th = np.arctan2(gy + 1, gx); rr = np.hypot(gx, gy); f = np.array([[noise.noise(V((a * 1.1, b * 1.1, 2))) for a, b in zip(p, q)] for p, q in zip(gx[::3, ::3], gy[::3, ::3])]); f = np.repeat(np.repeat(f, 3, 0), 3, 1)[:n, :n]
    for k in range(3): f = (f + np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 5
    fold = np.sin(th * 58 + f * 5) * .5 + np.sin(th * 23 + f * 3) * .5; z = z + drop * .16 * fold + .030 * f * (z > .5) + .02 * np.abs(np.sin(gx * 1.3 + gy * .6 + f * 4)) ** 6; R = 1 + drop * .012 * fold; k = np.arange(n * n).reshape(n, n); fc = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4); ct = 1.05 + .07 * np.sin(th * 9); keep = (z > ct).reshape(-1)[fc].any(1); z = np.maximum(z, ct); m = flat("sheet", (.20, .215, .215), .82); N, L = nodes(m); tc = N.new("ShaderNodeTexCoord").outputs["Object"]; b = N["Principled BSDF"]; b.inputs["Sheen Weight"].default_value = .25; n2 = noise_n(N, L, tc, 2.0, 8, .65); L.new(mixc(N, L, n2, (.060, .066, .064, 1), (.13, .138, .132, 1)), b.inputs["Base Color"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .35; bp.inputs["Distance"].default_value = .04; L.new(n2, bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    o = mesh_obj("sheet", np.stack([gx * R, gy * R, z], -1).reshape(-1, 3), fc[keep].tolist(), m, c, True)
    for x, y in ((0, -5.5), (-2.6, 2.0), (2.6, 2.0)): cyl("sw%d" % int(x * 10 + 99), (x - .14, y, .34), (x + .14, y, .34), .34, X["blk"], c, 24); cyl("st%d" % int(x * 10 + 99), (x, y, .34), (x, y, 2.3), .075, X["steel"], c, 14); box("sd%d" % int(x * 10 + 99), (x + .30, y, 1.35), (.03, .9, 1.1), X["steel"], c)
    rig("cov", c, o)
def build_atom(c):
    g = random.Random(115); n = 288; P = []; 
    while len(P) < n:
        p = V((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1)))
        if p.length < 1: P.append(p)
    P = [p * 1.0 for p in P]; A_ = np.array([tuple(p) for p in P]); r0 = .155
    for it in range(160):      # push the balls apart until they touch like a real cluster
        d = A_[:, None] - A_[None]; q = np.linalg.norm(d, axis=-1) + np.eye(n) * 9; f = np.clip(2 * r0 * .93 - q, 0, None); A_ += (d / q[..., None] * f[..., None]).sum(1) * .25; A_ *= .9985
    red, blu = flat("prot", (.62, .07, .045), .28), flat("neut", (.24, .28, .34), .30); X["at"] = []
    for nm, m, ix in (("prot", red, list(range(115))), ("neut", blu, list(range(115, n)))): s = sphere(nm, (0, 0, -50), r0, m, c, 32, 16); I = Inst("I" + nm, s, len(ix), c); X["at"].append((I, A_[ix]))
    area_light("at_k", (-3, -4, 4), (0, 0, 0), 2, 300, (1, .93, .85), c); area_light("at_r", (4, 3, 1), (0, 0, 0), 2, 320, (.35, .65, 1), c); X["atl"] = point_light("at_f", (0, 0, 0), 0, (.5, .8, 1), c, .5)
def atom(t, tb):
    """Shaking cluster; at tb it flies apart."""
    q = max(0, t - tb); R = Matrix.Rotation(t * .5, 3, "Z")
    for I, A_ in X["at"]:
        p = []
        for i, a in enumerate(A_): v = V(a); u = v.normalized() + .5 * V((noise.noise(v * 3), noise.noise(v * 3 + V((9, 0, 0))), noise.noise(v * 3 + V((0, 9, 0))))); j = .02 * (1 + 2.5 * sst(tb - 1.2, tb, t)) * (q == 0); p.append(tuple(R @ (v + u * (7.5 * (1 - math.exp(-q * 1.1))) * (.5 + .9 * abs(noise.noise(v * 5))) + j * V((math.sin(t * 61 + i), math.sin(t * 53 + 2 * i), math.sin(t * 47 + 3 * i))))))
        I.set(p)
    X["atl"].data.energy = 2500 * math.exp(-q * 5) * (q > 0)
def dull(o, k=.35, rough=.55, metal=0.0):
    """Flat radar paint: darker, no mirror shine."""
    for m in o.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m and m.use_nodes else None
        if not b: continue
        N, L = m.node_tree.nodes, m.node_tree.links; i = b.inputs["Base Color"]; [L.remove(l) for s in ("Roughness", "Metallic") for l in list(b.inputs[s].links)]; b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .14; b.inputs["Metallic"].default_value = metal
        if i.links: h = N.new("ShaderNodeHueSaturation"); h.inputs["Value"].default_value = k; L.new(i.links[0].from_socket, h.inputs["Color"]); L.new(h.outputs[0], i)
        else: i.default_value = (.020, .021, .024, 1)
def uniform(obs, rgb=(.020, .030, .062)):
    """The modern camouflage becomes the plain blue cloth of the 1980s (skin keeps its colour)."""
    for o in obs:
        for m in o.data.materials:
            b = m.node_tree.nodes.get("Principled BSDF") if m and m.use_nodes else None
            if not b or "body" not in m.name.lower(): continue
            N, L = m.node_tree.nodes, m.node_tree.links; i = b.inputs["Base Color"]; s = i.links[0].from_socket; h = N.new("ShaderNodeSeparateColor"); h.mode = "HSV"; L.new(s, h.inputs[0]); bw = N.new("ShaderNodeHueSaturation"); bw.inputs["Saturation"].default_value = 0; L.new(s, bw.inputs["Color"]); g = mixc(N, L, .12, (*rgb, 1), bw.outputs[0]); L.new(g, i)
def cap(o):
    """The cap's patches (greenish cloth on the head's texture) get the same plain blue."""
    me = o.data; hi = [i for i, m in enumerate(me.materials) if "head" in m.name]; m = me.materials[hi[0]]; im = next(n.image for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image and n.outputs["Color"].links); w_, h_ = im.size; px = np.empty(w_ * h_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h_, w_, 4); uv = me.uv_layers.active.data; top = max(v.co.z for v in me.vertices); me.materials.append(flat("capcloth", (.022, .030, .058), .85)); k = len(me.materials) - 1; n = 0; cz = {}
    for p in me.polygons:
        if p.material_index != hi[0]: continue
        q = np.mean([px[int(uv[l].uv[1] % 1 * (h_ - 1)), int(uv[l].uv[0] % 1 * (w_ - 1)), :3] for l in p.loop_indices], 0); r, g, b = q; cz[p.index] = (r - g) < .16 * max(r, 1e-3)
    nb = {}
    for p in me.polygons:
        if p.index in cz: [nb.setdefault(v, []).append(p.index) for v in p.vertices]
    for it in range(3):
        cz = {i: np.mean([cz[j] for v in me.polygons[i].vertices for j in nb[v]]) > .5 for i in cz}
    zs = [me.polygons[i].center.z for i in cz if cz[i]]
    for i, c in cz.items():
        if c and me.polygons[i].center.z > top * .90: me.polygons[i].material_index = k; n += 1
    print("cap faces", n, len(cz), round(top, 2))
