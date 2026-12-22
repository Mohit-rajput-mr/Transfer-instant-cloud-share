# Miss Flamingo, the character (sculpt: muppe5, CC BY 4.0) with an animator's rig written for this film:
#   - a spline neck: body and head are placed freely, the neck is a curve of constant length between them (S when she stands,
#     an arch when she eats), swallowed things travel down it as bulges
#   - a beak cut along its real mouth line so it opens, a mouth inside, big glossy eyes with lids, pupils and gaze
#   - feather geometry grown on the sculpt (down on head and neck, contour feathers on the body, black flight feathers)
#   - colour states driven by position on her: grey -> pink or pink -> blue spreading from the head, x-ray cage with a fill
import bpy, bmesh, math, random, heapq
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
V = Vector
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def sm(x): x = clamp(x); return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k
H = 1.3
PIV = V((0.0, 0.12, 0.60))                       # hip: the body pitches about it
B0 = V((0.025, -0.075, 0.715)); BT0 = V((0, -0.78, 0.62)).normalized()   # where the neck leaves the body
H0 = V((0.027, -0.185, 1.222)); HT0 = V((0, -1.0, 0.05)).normalized()    # skull base
JAW = [(-0.255, 1.1745), (-0.284, 1.156), (-0.317, 1.1257), (-0.334, 1.095), (-0.340, 1.065), (-0.334, 1.02)]   # mouth line (y, z)
MOUTH = V((0.027, -0.315, 1.09))                 # inside the beak
TIP = V((0.027, -0.333, 1.036))
EYES = [V((0.0605, -0.2565, 1.2175)), V((-0.0065, -0.2565, 1.2175))]; ER = 0.0165

def jaw_side(y, z):
    """>0: lower beak (behind / below the mouth line), <0: upper. Only for beak points."""
    best = 1e9; sg = 1.0
    for (a, b) in zip(JAW, JAW[1:]):
        dy, dz = b[0] - a[0], b[1] - a[1]; L2 = dy * dy + dz * dz; u = clamp(((y - a[0]) * dy + (z - a[1]) * dz) / L2)
        qy, qz = a[0] + u * dy, a[1] + u * dz; d = math.hypot(y - qy, z - qz)
        if d < best: best = d; cr = dy * (z - a[1]) - dz * (y - a[0]); sg = 1.0 if cr > 0 else -1.0
    return best * sg

class Bird:
    def __init__(self, path, cl, name="fl", feathers=1.0, seed=4):
        self.name = name; self.cl = cl; self.mats = []; self.g = random.Random(seed)
        self._load(path); self._centreline(); self._feathers(feathers); self._bind(); self._materials(); self._eyes(); self._cage(); self._swallow()
        self.root = Matrix(); self.P = {}
        self.look(); self.pose()
    # ------------------------------------------------------------ mesh
    def _load(self, path):
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); bpy.context.view_layer.update()
        new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == "MESH" and not o.name.startswith("Ico")]
        for o in ms: mw = o.matrix_world.copy(); o.parent = None; o.data.transform(mw); o.matrix_world = Matrix()
        body = max(ms, key=lambda o: len(o.data.vertices)); allv = [v.co for o in ms for v in o.data.vertices]
        mn = [min(p[i] for p in allv) for i in range(3)]; mx = [max(p[i] for p in allv) for i in range(3)]; s = H / (mx[2] - mn[2])
        body.data.transform(Matrix.Translation(V((-(mn[0] + mx[0]) / 2 * s, 0, -mn[2] * s))) @ Matrix.Scale(s, 4))
        self.src = body.data.materials[0]
        me = body.data; bm = bmesh.new(); bm.from_mesh(me); jl = bm.verts.layers.float.new("jaw"); ml = bm.faces.layers.int.new("mouth"); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
        # the beak: cut exactly along the mouth line (every edge that crosses it is split there), then part the two jaws
        uvl = bm.loops.layers.uv.active; yc = JAW[0][0]; beak = lambda c: c.y < yc - 0.0005 and c.z < 1.178
        phi = lambda v: jaw_side(v.co.y, v.co.z)
        for it in range(2):   # finer beak faces first
            es = [e for e in bm.edges if all(beak(v.co) for v in e.verts) and e.calc_length() > 0.006]
            bmesh.ops.subdivide_edges(bm, edges=es, cuts=1, use_grid_fill=True)
        cut = []
        for e in [e for e in bm.edges if all(v.co.y < yc + 0.002 and v.co.z < 1.18 for v in e.verts)]:
            p0, p1 = phi(e.verts[0]), phi(e.verts[1])
            if p0 * p1 < 0 and min(abs(p0), abs(p1)) > 2e-5:
                lo, hi = 0.0, 1.0; A, B = e.verts[0].co.copy(), e.verts[1].co.copy()
                for _ in range(18):
                    m = (lo + hi) / 2; q = A.lerp(B, m)
                    if jaw_side(q.y, q.z) * p0 > 0: lo = m
                    else: hi = m
                cut.append((e, e.verts[0], lo))
        on = []
        for (e, v0, u) in cut: ne, nv_ = bmesh.utils.edge_split(e, v0, u); on.append(nv_)
        on += [v for v in bm.verts if v.co.y < yc + 0.002 and v.co.z < 1.18 and abs(phi(v)) <= 2e-5 and v not in on]
        bmesh.ops.connect_verts(bm, verts=on); side = {}
        for f in bm.faces:
            c = f.calc_center_median()
            if beak(c): side[f] = jaw_side(c.y, c.z) > 0
        es = [e for e in bm.edges if len(e.link_faces) == 2 and all(f in side for f in e.link_faces) and side[e.link_faces[0]] != side[e.link_faces[1]]]
        bmesh.ops.split_edges(bm, edges=es); print("beak: cut", len(on), "split", len(es), "lower", sum(side.values()), "of", len(side))
        for f, lo in side.items():
            if f.is_valid and lo:
                for v in f.verts: v[jl] = 1.0
        for v in bm.verts:   # hinge: fades in from the corner of the mouth
            if v[jl] > 0: v[jl] = sm((V((0, v.co.y, v.co.z)) - V((0, *JAW[0]))).length / 0.016)
        # inside of the mouth: each jaw's rim closed by its own dark pink lining, sunk into the jaw like a trough
        for lo in (False, True):
            rim = [e for e in bm.edges if len(e.link_faces) == 1 and e.link_faces[0] in side and side[e.link_faces[0]] == lo]
            vs_ = {v for e in rim for v in e.verts}; L_ = sorted([v for v in vs_ if v.co.x < 0.027], key=lambda v: -v.co.z); R_ = sorted([v for v in vs_ if v.co.x >= 0.027], key=lambda v: -v.co.z)
            n_ = 14; zs = [lerp(max(L_[0].co.z, R_[0].co.z), min(L_[-1].co.z, R_[-1].co.z), i / n_) for i in range(n_ + 1)]
            pick = lambda S_, z: min(S_, key=lambda v: abs(v.co.z - z)).co; grid = []
            for i, z in enumerate(zs):
                a_, b_ = pick(L_, z), pick(R_, z); row = []; dep = 0.011 * math.sin(math.pi * min(1, i / n_ * 1.05)) ** 0.6 * (1 if lo else -0.7)
                for k in range(7):
                    u = k / 6; q = a_.lerp(b_, u); w_ = 1 - (2 * u - 1) ** 2; nv_ = bm.verts.new(q + V((0, dep * w_ * 0.8, dep * w_ * -0.45))); nv_[jl] = sm((V((0, q.y, q.z)) - V((0, *JAW[0]))).length / 0.016) if lo else 0.0; row.append(nv_)
                grid.append(row)
            for i in range(n_):
                for k in range(6): f = bm.faces.new((grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k])); f[ml] = 1
        # the tongue: thick and fleshy, lying in the lower jaw
        tv = []
        for i in range(9):
            u = i / 8; c = V((0.027, *JAW[0])).lerp(V((0.027, -0.318, 1.090)), u) + V((0, 0.006 * math.sin(math.pi * u), -0.003)); w_ = 0.0075 * math.sin(math.pi * (0.12 + 0.80 * u)) ** 0.7; row = []
            for k in range(8): a_ = 2 * math.pi * k / 8; v = bm.verts.new(c + V((w_ * math.cos(a_), 0.0045 * math.sin(a_) * -0.8, 0.0045 * math.sin(a_) * 0.6))); v[jl] = 0.92; row.append(v)
            tv.append(row)
        for i in range(8):
            for k in range(8): f = bm.faces.new((tv[i][k], tv[i][(k + 1) % 8], tv[i + 1][(k + 1) % 8], tv[i + 1][k])); f[ml] = 2
        f = bm.faces.new(tv[-1]); f[ml] = 2
        # soften the scan's creases on the neck
        nv = [v for v in bm.verts if v.co.y < -0.03 and v.co.z > 0.68 and not beak(v.co) and v.co.z < 1.2]
        for _ in range(6): bmesh.ops.smooth_vert(bm, verts=nv, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(me); bm.free()
        for o in new:
            if o is not body: bpy.data.objects.remove(o, do_unlink=True)
        for c in list(body.users_collection): c.objects.unlink(body)
        self.cl.objects.link(body); body.name = self.name; self.ob = body
        for p in me.polygons: p.use_smooth = True
        img = next(n for n in self.src.node_tree.nodes if n.type == "TEX_IMAGE").image; w, h = img.size; px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li)
        c = px[(np.clip(uv[:, 1] % 1, 0, 0.999) * h).astype(int), (np.clip(uv[:, 0] % 1, 0, 0.999) * w).astype(int), :3]; self.vcol = np.ones((len(me.vertices), 3)); self.vcol[li] = c
        mf = np.empty(len(me.polygons), np.int32); me.attributes["mouth"].data.foreach_get("value", mf); self.mface = mf
    def _centreline(self):
        me = self.ob.data; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); self.co_sculpt = co
        adj = [[] for _ in range(n)]
        for e in me.edges:
            a, b = e.vertices; d = float(np.linalg.norm(co[a] - co[b])); adj[a].append((b, d)); adj[b].append((a, d))
        src = int(np.argmin(np.linalg.norm(co - np.array(TIP), axis=1))); D = np.full(n, 1e9); D[src] = 0; pq = [(0.0, src)]
        while pq:
            d, i = heapq.heappop(pq)
            if d > D[i]: continue
            for (j, w) in adj[i]:
                if d + w < D[j]: D[j] = d + w; heapq.heappush(pq, (d + w, j))
        # rings of equal distance from the beak tip -> centre points, from the skull base to the body
        dh = float(np.median(D[np.linalg.norm(co - np.array(H0), axis=1) < 0.04])); pts = [np.array(H0)]
        d = dh + 0.03
        while d < dh + 1.2:
            m = np.abs(D - d) < 0.012
            if m.sum() < 8: break
            c = (co[m].min(0) + co[m].max(0)) / 2
            if c[2] < 0.86 and c[1] > -0.150: break
            pts.append(c); d += 0.02
        pts.append(np.array(B0)); pts = pts[::-1]   # base -> skull
        # the rings skew into the face near the skull: from z = 1.03 up follow the real middle of the nape instead
        k = max(i for i, q in enumerate(pts[:-1]) if q[2] < 1.03 and all(p[2] < 1.04 for p in pts[:i + 1])); pts = np.array(pts[:k + 1] + [np.array(q) for q in ((0.028, -0.141, 1.065), (0.028, -0.137, 1.105), (0.028, -0.139, 1.145), (0.027, -0.150, 1.183), (0.027, -0.167, 1.209), tuple(H0))])
        for _ in range(3): pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); self.NL = float(L[-1]); self.K = 64
        u = np.linspace(0, 1, self.K + 1); self.C0 = np.stack([np.interp(u * L[-1], L, pts[:, i]) for i in range(3)], 1); self.D = D; self.dh = dh
    # ------------------------------------------------------------ regions + binding
    def _region(self, co):
        """0 body, 1 neck, 2 head, 3 leg for rest points."""
        r = np.zeros(len(co), int); y, z = co[:, 1], co[:, 2]
        r[z < 0.575] = 3
        d = np.linalg.norm(co[:, None, :] - self.C0[None, ::2, :], axis=2); near = d.min(1)
        r[(near < 0.085) & (z > 0.60) & (d.argmin(1) > 0) & ((y < -0.075) | (z > 0.98))] = 1
        r[z > 1.0] = 1                       # everything above the back that is not head is neck (no strays at the nape)
        r[((z > 1.0) & (y < -0.205)) | ((z > 1.12) & (y < H0.y))] = 2
        return r
    @staticmethod
    def frames(C, s0, s1):
        """Tangents + side/up vectors along a curve; the side vector turns from s0 to s1 (so a head turn twists the whole neck)."""
        T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.linspace(0, 1, len(C))[:, None]
        k = u * u * (3 - 2 * u); S = np.array(s0)[None] * (1 - k) + np.array(s1)[None] * k; S = S - T * (S * T).sum(1, keepdims=True); S /= np.linalg.norm(S, axis=1, keepdims=True)
        return T, S, np.cross(T, S)
    def bind(self, co, jaw=None, region=None):
        r = self._region(co) if region is None else region; T, S, N = self.frames(self.C0, (1, 0, 0), (1, 0, 0)); K = self.K
        out = dict(co=co, r=r, jaw=np.zeros(len(co)) if jaw is None else jaw)
        i = np.where(r == 1)[0]; P = co[i]; d = np.linalg.norm(P[:, None, :] - self.C0[None], axis=2); j = d.argmin(1); u = j / K
        rel = P - self.C0[j]; u = np.clip(u + (rel * T[j]).sum(1) / self.NL, 0, 1); f = u * K; a = np.minimum(f.astype(int), K - 1); w = (f - a)[:, None]
        Cq = self.C0[a] * (1 - w) + self.C0[a + 1] * w; Tq = T[a] * (1 - w) + T[a + 1] * w; Sq = S[a] * (1 - w) + S[a + 1] * w; Nq = N[a] * (1 - w) + N[a + 1] * w; rel = P - Cq
        out.update(ni=i, na=a, nw=w, nt=(rel * Tq).sum(1), ns=(rel * Sq).sum(1), nn=(rel * Nq).sum(1), nu=u)
        out["blend"] = np.array([sm(x / 0.34) for x in u])[:, None]          # the first part of the neck still belongs to the body
        out["hblend"] = np.array([sm((x - 0.80) / 0.20) for x in u])[:, None]   # the nape hands over to the skull
        z = co[:, 2]; k = np.clip((z - 0.36) / (0.60 - 0.36), 0, 1); out["leg"] = (k * k * (3 - 2 * k))[:, None]   # knees up follow the body
        return out
    def deform(self, B, P):
        """Rest points -> her pose (local space: feet at the origin, facing -y)."""
        co, r = B["co"], B["r"]; A = P["Mb"]; body = co @ A[:3, :3].T + A[:3, 3]; out = body.copy()
        lg = r == 3; k = B["leg"][lg]; Lm = P["Ml"]; foot = co[lg] @ Lm[:3, :3].T + Lm[:3, 3]; out[lg] = foot * (1 - k) + body[lg] * k
        if P["shrink"] != 1.0: b0 = r == 0; c_ = np.array([0.02, 0.10, 0.73]) @ A[:3, :3].T + A[:3, 3]; out[b0] = c_ + (out[b0] - c_) * P["shrink"]
        a, w, i = B["na"], B["nw"], B["ni"]; C, T, S, N = P["C"], P["T"], P["S"], P["N"]; q = lambda X: X[a] * (1 - w) + X[a + 1] * w
        sc = 1 + np.zeros(len(a))
        for (u0, amp, wid) in P["gulps"]: sc += amp * np.exp(-((B["nu"] - u0) / wid) ** 2)
        thin = P["thin"]; nk = q(C) + q(T) * B["nt"][:, None] + q(S) * (B["ns"] * sc * thin)[:, None] + q(N) * (B["nn"] * sc * thin)[:, None]
        bl = B["blend"]; hb = B["hblend"]; nk = nk * (1 - hb) + (co[i] @ P["Mh"][:3, :3].T + P["Mh"][:3, 3]) * hb; out[i] = body[i] * (1 - bl) + nk * bl
        hd = r == 2; ch = co[hd]; jw = B["jaw"][hd][:, None]; up = ch @ P["Mh"][:3, :3].T + P["Mh"][:3, 3]; lo = ch @ P["Mj"][:3, :3].T + P["Mj"][:3, 3]
        out[hd] = up * (1 - jw) + lo * jw; return out
    # ------------------------------------------------------------ feathers
    def _feathers(self, dens):
        me = self.ob.data; g = self.g; co = self.co_sculpt; reg = self._region(co); T, S, N = self.frames(self.C0, (1, 0, 0), (1, 0, 0))
        tri = []; me.calc_loop_triangles()
        for t in me.loop_triangles:
            if not self.mface[t.polygon_index]: tri.append((t.area, tuple(t.vertices)))
        cum = np.cumsum([a for a, _ in tri]); nrm = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("normal", nrm); nrm = nrm.reshape(-1, 3)
        vs, fs, col, regs, uvs = [], [], [], [], []; self.fe_src = []; grid = {}
        def feather(p, n, d, L, W, curl, tint, reg_, lift=0.18, rows=5):
            d = (d - n * d.dot(n)).normalized(); s = d.cross(n).normalized(); k0 = len(vs)
            for j in range(rows + 1):
                u = j / rows; w = W * (math.sin(math.pi * min(1.0, 0.16 + 0.80 * u)) ** 0.75); c = p + d * (L * u) + n * (L * (lift * u - curl * u * u) + 0.0012)
                for sx in (-1, 0, 1): vs.append(c + s * (w * sx) + n * (0.0 if sx else 0.12 * W)); col.append(tint); regs.append(reg_); uvs.append((sx, u))
            for j in range(rows):
                for q in (0, 1): a = k0 + 3 * j + q; fs.append((a, a + 1, a + 4, a + 3))
        def sample(n_, ok, size, rmin):
            made = 0; tries = 0
            while made < n_ and tries < n_ * 14:
                tries += 1; a, (i0, i1, i2) = tri[int(np.searchsorted(cum, g.random() * cum[-1]))]; r1, r2 = math.sqrt(g.random()), g.random()
                p = (1 - r1) * co[i0] + r1 * (1 - r2) * co[i1] + r1 * r2 * co[i2]; rg = reg[i0]
                if not ok(p, rg) or (rg == 2 and not (self.vcol[i0][0] > 0.62 and self.vcol[i0][0] - self.vcol[i0][1] > 0.28 and p[2] > 1.165 and self.vcol[i0][1] < 0.56)): continue
                key = tuple((p / rmin).astype(int))
                if any((key[0] + a_, key[1] + b_, key[2] + c_) in grid and np.linalg.norm(grid[(key[0] + a_, key[1] + b_, key[2] + c_)] - p) < rmin for a_ in (-1, 0, 1) for b_ in (-1, 0, 1) for c_ in (-1, 0, 1)): continue
                grid[key] = p; made += 1; size(V(p), V(nrm[i0] + nrm[i1] + nrm[i2]).normalized(), rg)
        PK, HOT, LT, BK = (0.93, 0.20, 0.33), (0.90, 0.10, 0.24), (0.96, 0.36, 0.45), (0.018, 0.016, 0.02)
        def tone(c, a=0.10): k = 1 + g.uniform(-a, a); return tuple(clamp(x * k) for x in c)
        jit = lambda d, a: (d + V((g.uniform(-a, a), g.uniform(-a, a), g.uniform(-a, a)))).normalized()
        def body(p, n, rg):
            f = clamp((p.y + 0.05) / 0.45); side = abs(n.x); L = lerp(0.032, 0.075, sm(f)); d = jit(V((0, 1, -0.28 - 0.25 * side)), 0.10)
            c = HOT if (p.z > 0.72 and side > 0.25 and g.random() < 0.6) else PK
            if p.z < 0.66: c = LT
            feather(p, n, d, L, L * 0.23, 0.14, tone(c), 0, 0.16)
        def neck(p, n, rg):
            j = int(np.argmin(np.linalg.norm(self.C0 - np.array(p), axis=1))); d = jit(-V(T[j]), 0.12); L = lerp(0.024, 0.013, j / self.K)
            feather(p, n, d, L, L * 0.24, 0.10, tone(PK, 0.07), 1, 0.12, 3)
        def head(p, n, rg):
            L = g.uniform(0.007, 0.011); q = self.vcol; feather(p, n, jit(V((0, 1, 0.12)), 0.22), L, 0.00055, 0.25, tone((0.93, 0.15, 0.26), 0.12), 2, 0.30, 2)
        eye_ok = lambda p: min((V(p) - e).length for e in EYES) > ER * 1.25
        sample(int(1500 * dens), lambda p, r: r == 0 and p[2] > 0.585, body, 0.0125)
        sample(int(2600 * dens), lambda p, r: r == 1 and p[1] < 0.05, neck, 0.0050)
        sample(int(6500 * dens), lambda p, r: r == 2 and eye_ok(p), head, 0.0011)
        # folded wings: two rows of long flight feathers each side, black primaries showing at the back
        bv = BVHTree.FromPolygons([V(c) for c in co], [tuple(p.vertices) for p in me.polygons])
        for sx in (-1, 1):
            for row, (z0, n_, L, blk) in enumerate(((0.70, 11, 0.155, True), (0.735, 12, 0.13, False), (0.775, 12, 0.11, False), (0.815, 11, 0.095, False))):
                for i in range(n_):
                    u = i / (n_ - 1); y = lerp(0.06, 0.335 - 0.028 * row, u); z = z0 + 0.012 * math.sin(3 * u) - 0.045 * u; h = bv.ray_cast(V((sx * 0.5, y, z)), V((-sx, 0, 0)))
                    if not h[0]: continue
                    d = V((-sx * 0.10, 1, -0.42 + 0.12 * u)); c = BK if (blk or (row == 1 and u > 0.55)) else HOT if row % 2 else PK
                    feather(h[0] + h[1] * (0.004 + 0.003 * (3 - row)), h[1], jit(d, 0.05), L * g.uniform(0.92, 1.08), 0.0165, 0.07, tone(c), 0, 0.05, 6)
        for i in range(9):   # tail
            a = (i - 4) / 4; feather(V((0.02 + 0.03 * a, 0.40, 0.635)), V((0.2 * a, 0.25, 1)).normalized(), V((0.35 * a, 1, -0.55)), 0.13 * (1 - 0.15 * abs(a)), 0.016, 0.05, tone(HOT), 0, 0.02, 6)
        for i in range(7):   # the crest: a few unruly plumes (her silhouette)
            a = (i - 3) / 3; feather(V((0.027 + 0.012 * a, -0.225 + 0.004 * abs(a), 1.293)), V((0.1 * a, -0.55, 0.8)).normalized(), V((0.45 * a, 0.75, 0.85 - 0.25 * abs(a))), 0.062 * g.uniform(0.75, 1.1), 0.0042, 0.28, tone(HOT), 2, 0.35, 6)
        fm = bpy.data.meshes.new(self.name + "_fe"); fm.from_pydata(vs, [], fs); fm.update()
        for p in fm.polygons: p.use_smooth = True
        o = bpy.data.objects.new(self.name + "_feathers", fm); self.cl.objects.link(o); self.fe = o; self.fe_co = np.array([tuple(v) for v in vs]); self.fe_reg = np.array(regs)
        at = fm.attributes.new("tint", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.array([(*c, 1.0) for c in col]).ravel())
        au = fm.attributes.new("fuv", "FLOAT_VECTOR", "POINT"); au.data.foreach_set("vector", np.array([(a, b, 0.0) for a, b in uvs]).ravel())
    def _bind(self):
        me = self.ob.data; jaw = np.empty(len(me.vertices)); me.attributes["jaw"].data.foreach_get("value", jaw)
        self.B_ob = self.bind(self.co_sculpt, jaw)
        self.B_fe = self.bind(self.fe_co, None, np.where(self.fe_reg == 0, np.where(self._region(self.fe_co) == 1, 1, 0), self.fe_reg)) if len(self.fe_co) else None
        for o, B in ((self.ob, self.B_ob), (self.fe, self.B_fe)):
            wv, fi = self.fields(B)
            for nm, a in (("wv", wv), ("fill", fi)):
                at = o.data.attributes.new(nm, "FLOAT", "POINT"); at.data.foreach_set("value", a.astype(np.float32))
    def fields(self, B):
        """wv: 0 at the head .. 1 at tail and feet (colour spreading); fill: 0 belly .. 1 beak (x-ray filling)."""
        co, r = B["co"], B["r"]; wv = np.zeros(len(co)); fi = np.zeros(len(co)); y, z = co[:, 1], co[:, 2]
        wv[r == 2] = 0.12 * np.clip((1.30 - z[r == 2]) / 0.25, 0, 1); wv[B["ni"]] = 0.12 + 0.40 * (1 - B["nu"]); b = r == 0; wv[b] = 0.54 + 0.26 * np.clip((y[b] + 0.1) / 0.5, 0, 1)
        l = r == 3; wv[l] = 0.80 + 0.2 * np.clip((0.58 - z[l]) / 0.58, 0, 1)
        fi[b] = 0.02 + 0.53 * np.clip((z[b] - 0.57) / 0.34, 0, 1); fi[B["ni"]] = 0.40 + 0.48 * B["nu"]; fi[r == 2] = 0.90 + 0.1 * np.clip((1.3 - z[r == 2]) / 0.26, 0, 1); fi[l] = 0.44; return wv, fi
    # ------------------------------------------------------------ materials
    def _materials(self):
        def val(N, m, k, v): n = N.new("ShaderNodeValue"); n.outputs[0].default_value = v; m[k] = n.name; return n.outputs[0]
        def dress(m, col, b):
            """Her colour states on top of a material's own colour (see fields())."""
            N, L = m.node_tree.nodes, m.node_tree.links
            def math_(op, a, b_=None, c=None):
                n = N.new("ShaderNodeMath"); n.operation = op
                for i, x in enumerate((a, b_, c)):
                    if x is None: continue
                    if isinstance(x, (int, float)): n.inputs[i].default_value = x
                    else: L.new(x, n.inputs[i])
                return n.outputs[0]
            def mix(f, a, b_, mode="MIX"):
                n = N.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = mode
                for s, x in (("Factor", f), ("A", a), ("B", b_)):
                    if isinstance(x, (int, float)): n.inputs[s].default_value = x
                    elif isinstance(x, tuple): n.inputs[s].default_value = (*x, 1)
                    else: L.new(x, n.inputs[s])
                return n.outputs["Result"]
            wv = N.new("ShaderNodeAttribute"); wv.attribute_name = "wv"; fi = N.new("ShaderNodeAttribute"); fi.attribute_name = "fill"
            nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 22; tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["Object"], nz.inputs["Vector"]); j = math_("MULTIPLY_ADD", nz.outputs["Fac"], 0.10, -0.05)
            lum = N.new("ShaderNodeRGBToBW"); L.new(col, lum.inputs[0]); ln = math_("MULTIPLY", lum.outputs[0], 2.6); ln = math_("MINIMUM", ln, 1.25)
            sh = N.new("ShaderNodeCombineColor"); [L.new(ln, sh.inputs[i]) for i in range(3)]
            grey = mix(1.0, sh.outputs[0], (0.40, 0.415, 0.46), "MULTIPLY"); blue = mix(1.0, sh.outputs[0], (0.022, 0.075, 0.72), "MULTIPLY")
            def front(k, v0):   # 1 where the wave has passed
                a = math_("MULTIPLY_ADD", val(N, m, k, v0), 1.14, -0.05); d = math_("SUBTRACT", a, math_("ADD", wv.outputs["Fac"], j)); return math_("MULTIPLY", math_("MAXIMUM", math_("MINIMUM", math_("DIVIDE", d, 0.05), 1.0), 0.0), 1.0), d
            pk, dp = front("pink", 1.0); bl, db = front("bluew", 0.0)
            c = mix(pk, grey, col); c = mix(bl, c, blue); red = val(N, m, "red", 0.0); hot = mix(1.0, sh.outputs[0], (1.0, 0.05, 0.02), "MULTIPLY"); c = mix(red, c, hot)
            for l_ in list(b.inputs["Base Color"].links): L.remove(l_)
            L.new(c, b.inputs["Base Color"])
            # the travelling colour front glows a little
            gl = val(N, m, "glow", 0.0); e = math_("SUBTRACT", 1.0, math_("MINIMUM", math_("DIVIDE", math_("ABSOLUTE", math_("SUBTRACT", mixv(N, L, bl, dp, db, m, val), 0.02)), 0.045), 1.0))
            L.new(c, b.inputs["Emission Color"]); L.new(math_("ADD", math_("MULTIPLY", e, gl), math_("MULTIPLY", red, val(N, m, "heat", 0.0))), b.inputs["Emission Strength"])
            # x-ray: clear above the fill level, solid pigment below it
            xr = val(N, m, "xray", 0.0); lv = val(N, m, "level", 0.0); out = N["Material Output"]; below = math_("LESS_THAN", math_("ADD", fi.outputs["Fac"], math_("MULTIPLY", j, 0.25)), lv)
            rgb = N.new("ShaderNodeRGB"); rgb.outputs[0].default_value = (0.9, 0.06, 0.22, 1); m["rgb"] = rgb.name
            em = N.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = 0.55; L.new(rgb.outputs[0], em.inputs["Color"]); df = N.new("ShaderNodeBsdfDiffuse"); L.new(rgb.outputs[0], df.inputs["Color"])
            mxl = N.new("ShaderNodeMixShader"); mxl.inputs[0].default_value = 0.5; L.new(em.outputs[0], mxl.inputs[1]); L.new(df.outputs[0], mxl.inputs[2])
            tr = N.new("ShaderNodeBsdfTransparent"); m1 = N.new("ShaderNodeMixShader"); L.new(below, m1.inputs[0]); L.new(tr.outputs[0], m1.inputs[1]); L.new(mxl.outputs[0], m1.inputs[2])
            m2 = N.new("ShaderNodeMixShader"); L.new(xr, m2.inputs[0]); L.new(b.outputs[0], m2.inputs[1]); L.new(m1.outputs[0], m2.inputs[2]); L.new(m2.outputs[0], out.inputs["Surface"])
            self.mats.append(m)
        def mixv(N, L, f, a, b_, m, val):
            n = N.new("ShaderNodeMix"); n.data_type = "FLOAT"; L.new(f, n.inputs[0]); L.new(b_, n.inputs[3]); L.new(a, n.inputs[2])
            return n.outputs[0]
        m = self.src.copy(); m.name = self.name + "_skin"; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED"); col = b.inputs["Base Color"].links[0].from_socket
        # the scan's washed-out body becomes a clear flamingo pink; cream, black and the beak stay
        hs = N.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 1.12; hs.inputs["Hue"].default_value = 0.488; L.new(col, hs.inputs["Color"])
        at = N.new("ShaderNodeAttribute"); at.attribute_name = "wv"; mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.125; mr.inputs["From Max"].default_value = 0.16; L.new(at.outputs["Fac"], mr.inputs["Value"])
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; L.new(mr.outputs[0], mx.inputs["Factor"]); L.new(hs.outputs[0], mx.inputs["A"]); mx.inputs["B"].default_value = (1.0, 0.62, 0.80, 1)
        b.inputs["Roughness"].default_value = 0.55; b.inputs["Subsurface Weight"].default_value = 0.0
        dress(m, mx.outputs["Result"], b); me = self.ob.data; me.materials.clear(); me.materials.append(m)
        mo = bpy.data.materials.new(self.name + "_mouth"); mo.use_nodes = True; mb = mo.node_tree.nodes["Principled BSDF"]; mb.inputs["Base Color"].default_value = (0.35, 0.035, 0.05, 1); mb.inputs["Roughness"].default_value = 0.35; me.materials.append(mo); self.mouth_m = mo
        to = mo.copy(); to.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.80, 0.16, 0.20, 1); me.materials.append(to); me.polygons.foreach_set("material_index", self.mface)
        f = bpy.data.materials.new(self.name + "_feather"); f.use_nodes = True; N, L = f.node_tree.nodes, f.node_tree.links; b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.6; b.inputs["Sheen Weight"].default_value = 0.35
        t = N.new("ShaderNodeAttribute"); t.attribute_name = "tint"; uv = N.new("ShaderNodeAttribute"); uv.attribute_name = "fuv"; sx = N.new("ShaderNodeSeparateXYZ"); L.new(uv.outputs["Vector"], sx.inputs[0])
        # vane: a pale rachis, barbs (fine slanted lines), lighter edge at the tip, darker root under the next feather
        ab = N.new("ShaderNodeMath"); ab.operation = "ABSOLUTE"; L.new(sx.outputs[0], ab.inputs[0]); ra = N.new("ShaderNodeMapRange"); ra.inputs["From Min"].default_value = 0.0; ra.inputs["From Max"].default_value = 0.10; ra.inputs["To Min"].default_value = 1.35; ra.inputs["To Max"].default_value = 1.0; L.new(ab.outputs[0], ra.inputs["Value"])
        tp = N.new("ShaderNodeMapRange"); tp.inputs["From Min"].default_value = 0.25; tp.inputs["From Max"].default_value = 1.0; tp.inputs["To Min"].default_value = 0.72; tp.inputs["To Max"].default_value = 1.22; L.new(sx.outputs[1], tp.inputs["Value"])
        ba = N.new("ShaderNodeMath"); ba.operation = "MULTIPLY_ADD"; L.new(ab.outputs[0], ba.inputs[0]); ba.inputs[1].default_value = -9.0; mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 85.0; L.new(sx.outputs[1], mu.inputs[0]); L.new(mu.outputs[0], ba.inputs[2])
        si = N.new("ShaderNodeMath"); si.operation = "SINE"; L.new(ba.outputs[0], si.inputs[0]); s2 = N.new("ShaderNodeMath"); s2.operation = "MULTIPLY_ADD"; s2.inputs[1].default_value = 0.07; s2.inputs[2].default_value = 1.0; L.new(si.outputs[0], s2.inputs[0])
        k1 = N.new("ShaderNodeMath"); k1.operation = "MULTIPLY"; L.new(ra.outputs[0], k1.inputs[0]); L.new(tp.outputs[0], k1.inputs[1]); k2 = N.new("ShaderNodeMath"); k2.operation = "MULTIPLY"; L.new(k1.outputs[0], k2.inputs[0]); L.new(s2.outputs[0], k2.inputs[1])
        vm = N.new("ShaderNodeVectorMath"); vm.operation = "SCALE"; L.new(t.outputs["Color"], vm.inputs[0]); L.new(k2.outputs[0], vm.inputs["Scale"])
        dress(f, vm.outputs[0], b); self.fe.data.materials.append(f)
    def setv(self, **kw):
        for m in self.mats:
            for k, v in kw.items():
                if k == "rgb": m.node_tree.nodes[m["rgb"]].outputs[0].default_value = (*v, 1)
                else: m.node_tree.nodes[m[k]].outputs[0].default_value = v
    # ------------------------------------------------------------ eyes, lids, cage, swallowed things
    def _eyes(self):
        def sph(nm, r, keep=None, seg=40):
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
            if keep: bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context="VERTS")
            me = bpy.data.meshes.new(nm); bm.to_mesh(me); bm.free(); [setattr(p, "use_smooth", True) for p in me.polygons]
            o = bpy.data.objects.new(self.name + nm, me); self.cl.objects.link(o); return o
        m = bpy.data.materials.new(self.name + "_eye"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
        tc = N.new("ShaderNodeTexCoord"); nn = N.new("ShaderNodeVectorMath"); nn.operation = "NORMALIZE"; L.new(tc.outputs["Object"], nn.inputs[0]); s = N.new("ShaderNodeSeparateXYZ"); L.new(nn.outputs[0], s.inputs[0])
        ac = N.new("ShaderNodeMath"); ac.operation = "ARCCOSINE"; L.new(s.outputs[2], ac.inputs[0]); pu = N.new("ShaderNodeValue"); pu.outputs[0].default_value = 0.42; m["pupil"] = pu.name
        dv = N.new("ShaderNodeMath"); dv.operation = "SUBTRACT"; L.new(ac.outputs[0], dv.inputs[0]); L.new(pu.outputs[0], dv.inputs[1]); cr = N.new("ShaderNodeValToRGB"); E = cr.color_ramp.elements
        E[0].position = 0.0; E[0].color = (0.004, 0.004, 0.005, 1); E[1].position = 0.045; E[1].color = (0.85, 0.36, 0.01, 1); e = E.new(0.22); e.color = (1.0, 0.66, 0.03, 1); e = E.new(0.52); e.color = (0.95, 0.50, 0.02, 1); e = E.new(0.60); e.color = (0.93, 0.86, 0.72, 1); L.new(dv.outputs[0], cr.inputs["Fac"])
        L.new(cr.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.12; b.inputs["Coat Weight"].default_value = 1.0; b.inputs["Coat Roughness"].default_value = 0.01; self.eye_m = m
        self.eyes = []; skin = self.mats[0]
        lid = bpy.data.materials.new(self.name + "_lid"); lid.use_nodes = True; lb = lid.node_tree.nodes["Principled BSDF"]; lb.inputs["Roughness"].default_value = 0.6; self.lid_m = lid
        for i, c in enumerate(EYES):
            e = sph(f"_eye{i}", ER); e.data.materials.append(m); ul = sph(f"_lidu{i}", ER * 1.09, lambda p: p.y > -1e-5); ll = sph(f"_lidl{i}", ER * 1.07, lambda p: p.y < 1e-5)
            for o in (ul, ll): o.data.materials.append(lid); so = o.modifiers.new("s", "SOLIDIFY"); so.thickness = ER * 0.10; so.offset = 1
            for o in (e, ul, ll): o.visible_shadow = False   # the bulging lid's hard shadow on the cream skin read as a hole
            self.eyes.append((e, ul, ll, 1.0 if i == 0 else -1.0))
    def _cage(self):
        """Her x-ray: a drawn cage of rings and long lines that follows the same pose (the reference's wireframe)."""
        co = self.co_sculpt; me = self.ob.data; bv = BVHTree.FromPolygons([V(c) for c in co], [tuple(p.vertices) for p in me.polygons if not self.mface[p.index]])
        vs, fs, rg = [], [], []; T, S, N = self.frames(self.C0, (1, 0, 0), (1, 0, 0))
        def tube(rings, reg_, closed=False):
            k0 = len(vs); n = len(rings[0])
            for r in rings: vs.extend(r); rg.extend([reg_] * n)
            for i in range(len(rings) - 1):
                for j in range(n): fs.append((k0 + i * n + j, k0 + i * n + (j + 1) % n, k0 + (i + 1) * n + (j + 1) % n, k0 + (i + 1) * n + j))
        def ring(c, t, s, n_, k, rmax):
            out = []
            for j in range(k):
                a = 2 * math.pi * j / k; d = (s * math.cos(a) + n_ * math.sin(a)).normalized(); h = bv.ray_cast(c, d, rmax); out.append(c + d * ((h[3] if h[0] else rmax * 0.5) + 0.002))
            return out
        tube([ring(V(self.C0[i]), V(T[i]), V(S[i]), V(N[i]), 6, 0.05) for i in list(range(4, self.K, 6)) + [self.K]], 1)
        X, Z = V((1, 0, 0)), V((0, 0, 1)); rs = []
        for y, z in ((-0.095, 0.735), (-0.05, 0.75), (0.0, 0.76), (0.06, 0.765), (0.12, 0.76), (0.18, 0.745), (0.24, 0.72), (0.30, 0.69), (0.36, 0.66), (0.41, 0.635)): rs.append(ring(V((0.02, y, z)), V((0, 1, 0)), X, Z, 10, 0.2))
        rs = [[(rs[max(0, i - 1)][j] + rs[i][j] * 2 + rs[min(len(rs) - 1, i + 1)][j]) / 4 for j in range(10)] for i in range(len(rs))]; tube(rs, 0)
        a, b = V(H0), V((0.027, -0.268, 1.19)); hr = [ring(a.lerp(b, u), V((0, -1, 0)), X, (Z + V((0, -0.35, 0))).normalized(), 8, 0.075) for u in (0.0, 0.38, 0.7, 1.0)]; tube(hr, 2)
        q = [V((0.027, -0.285, 1.165)), V((0.027, -0.31, 1.125)), V((0.027, -0.325, 1.085)), V((0.027, -0.332, 1.05))]; tube([hr[-1]] + [ring(c, V((0, -0.4, -1)), X, V((0, -1, 0.4)).normalized(), 8, 0.05) for c in q], 2)
        leg = co[co[:, 2] < 0.60]
        ring_ = lambda c: [V(c.tolist()) + V((0.011 * math.cos(k * math.pi / 2), 0.011 * math.sin(k * math.pi / 2), 0)) for k in range(4)]
        z0 = 0.44; P = leg[np.abs(leg[:, 2] - z0) < 0.012]; ax = max((0, 1), key=lambda k: np.diff(np.sort(P[:, k])).max()); q = np.sort(P[:, ax]); g_ = np.diff(q); cut = (q[g_.argmax()] + q[g_.argmax() + 1]) / 2
        for part in (P[P[:, ax] < cut], P[P[:, ax] >= cut]):   # legs: a slim tube followed from mid-thigh up to the belly and down each shin
            if len(part) < 3: continue
            def follow(c, dz, zend):
                out, z = [], z0
                while (z - zend) * dz < 0:
                    b_ = leg[(np.abs(leg[:, 2] - z) < 0.012) & (np.linalg.norm(leg[:, :2] - c[:2], axis=1) < (0.035 if dz > 0 else 0.05))]
                    if len(b_) < 3: break
                    c = np.array([*((b_.min(0) + b_.max(0)) / 2)[:2], z]); out.append(ring_(c)); z += dz
                return out
            c0 = (part.min(0) + part.max(0)) / 2; rr = follow(c0, 0.02, 0.625)[::-1] + follow(c0, -0.02, 0.02)[1:]; print("cage leg", len(rr))
            if len(rr) > 6: tube(rr[::5] + [rr[-1]], 3)
        me = bpy.data.meshes.new(self.name + "_cage"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new(self.name + "_cage", me); self.cl.objects.link(o)
        w = o.modifiers.new("w", "WIREFRAME"); w.thickness = 0.0060; w.use_even_offset = False; w.use_boundary = True; w.use_replace = True; w.offset = 0
        m = bpy.data.materials.new(self.name + "_cage"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.012, 0.012, 0.03, 1); b.inputs["Roughness"].default_value = 0.4; me.materials.append(m)
        self.cage = o; self.B_ca = self.bind(np.array([tuple(v) for v in vs]), None, np.array(rg))
    def _swallow(self): self.things = []
    # ------------------------------------------------------------ pose
    REST = dict(f=0.185, z=1.222, x=0.0, pitch=0.0, yaw=0.0, roll=0.0, bp=0.0, by=0.0, bz=0.0, bx=0.0, broll=0.0, gape=0.0, lid=0.10, lidl=0.0, gx=0.0, gz=0.0, pupil=0.42, stretch=1.0, thin=1.0, t0=1.0, sq=1.0, hs=1.0, legs=None, shrink=1.0)
    def pose(self, gulps=(), **kw):
        """f/z/x: skull base forward / up / side (m, from the feet); pitch (+ = beak up), yaw, roll of the head; bp: body pitch
        (+ = leans forward), bx/by/bz body shift; gape 0..1 beak; lid 0..1 closed; gx/gz gaze; gulps: [(u 1=throat..0, size)];
        stretch: neck length factor; sq: squash/stretch of the body (volume kept)."""
        p = dict(self.REST); p.update(kw); self.P = p; q = 1 / math.sqrt(p["sq"])
        Mb = Matrix.Translation(PIV + V((p["bx"], -p["by"], p["bz"]))) @ Matrix.Rotation(p["broll"], 4, "Y") @ Matrix.Rotation(p["bp"], 4, "X") @ Matrix.Diagonal((q, q, p["sq"], 1)) @ Matrix.Translation(-PIV)
        Rh = Matrix.Rotation(p["yaw"], 4, "Z") @ Matrix.Rotation(-p["pitch"], 4, "X") @ Matrix.Rotation(p["roll"], 4, "Y")
        hp = V((H0.x + p["x"], -p["f"], p["z"])); Mh = Matrix.Translation(hp) @ Rh @ Matrix.Scale(p["hs"], 4) @ Matrix.Translation(-H0)
        hin = V((H0.x, *JAW[0])); Mj = Mh @ Matrix.Translation(hin) @ Matrix.Rotation(0.62 * p["gape"], 4, "X") @ Matrix.Translation(-hin)
        b0 = Mb @ B0; R3 = Mb.to_3x3(); t0 = (R3 @ BT0).normalized(); t1 = (Rh.to_3x3() @ HT0).normalized()
        # the neck: a Hermite curve whose handles are solved so its length stays the neck's length
        L = self.NL * p["stretch"]; u = np.linspace(0, 1, self.K + 1)[:, None]; h00, h10, h01, h11 = 2 * u**3 - 3 * u**2 + 1, u**3 - 2 * u**2 + u, -2 * u**3 + 3 * u**2, u**3 - u**2
        A0, A1, T0, T1 = (np.array(x) for x in (b0, hp, t0, t1)); f = lambda m: A0 * h00 + T0 * h10 * m * p["t0"] + A1 * h01 + T1 * h11 * m; ln = lambda C: float(np.linalg.norm(np.diff(C, axis=0), axis=1).sum()); lo, hi = 0.15, 4.0
        for _ in range(22):
            m = (lo + hi) / 2
            if ln(f(m)) < L: lo = m
            else: hi = m
        C = f(lo); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); uu = np.linspace(0, s[-1], self.K + 1); C = np.stack([np.interp(uu, s, C[:, i]) for i in range(3)], 1)
        T, S, N = self.frames(C, R3 @ V((1, 0, 0)), Rh.to_3x3() @ V((1, 0, 0))); g = [(u_, a_, w_[0] if w_ else 0.075) for (u_, a_, *w_) in gulps]
        ar = lambda M: np.array([list(r) for r in M]); D = dict(Mb=ar(Mb), Mh=ar(Mh), Mj=ar(Mj), Ml=ar(Mb @ Matrix.Translation(V((0.02, 0.12, 0.56))) @ Matrix.Rotation(p["legs"], 4, "X") @ Matrix.Translation(V((-0.02, -0.12, -0.56)))) if p["legs"] is not None else np.eye(4), C=C, T=T, S=S, N=N, gulps=g, thin=p["thin"], shrink=p["shrink"]); self.D_ = D; self.Mh = Mh; self.Mb = Mb; self.Mj = Mj
        for o, B in ((self.ob, self.B_ob), (self.fe, self.B_fe), (self.cage, self.B_ca)):
            if o.hide_render: continue
            o.data.vertices.foreach_set("co", self.deform(B, D).astype(np.float32).ravel()); o.data.update(); o.matrix_world = self.root
        for (e, ul, ll, sx) in self.eyes:
            c = EYES[0 if sx > 0 else 1]; W = self.root @ Mh @ Matrix.Translation(c)
            out = V((sx, -0.42, 0.10)).normalized(); up = V((0, 0.12, 1)); up = (up - out * up.dot(out)).normalized(); rt = up.cross(out); F = Matrix((rt, up, out)).transposed().to_4x4()   # eye frame: z looks out, y up
            e.matrix_world = W @ F @ Matrix.Rotation(-p["gz"], 4, "X") @ Matrix.Rotation(p["gx"] * sx, 4, "Y")
            ul.matrix_world = W @ F @ Matrix.Rotation(lerp(-0.62, 1.05, clamp(p["lid"])) + 0.0, 4, "X") @ Matrix.Rotation(0.10 * sx, 4, "Z") ; ll.matrix_world = W @ F @ Matrix.Rotation(lerp(0.70, -0.35, clamp(max(p["lidl"], (p["lid"] - 0.6) * 2.2))), 4, "X")
        self.eye_m.node_tree.nodes[self.eye_m["pupil"]].outputs[0].default_value = p["pupil"]
    def look(self, pink=1.0, blue=0.0, glow=0.0, xray=0.0, level=0.0, rgb=(0.9, 0.06, 0.22), red=0.0, heat=0.0):
        key = (pink, blue, glow, xray, level, tuple(rgb), red, heat)
        if getattr(self, "look_k", None) == key:
            self.cage.hide_render = xray < 0.02
            for (_, ul, ll, _) in self.eyes: ul.hide_render = ll.hide_render = xray > 0.5
            return
        self.look_k = key
        self.setv(pink=pink, bluew=blue, glow=glow, xray=xray, level=level, rgb=rgb, red=red, heat=heat); self.cage.hide_render = xray < 0.02
        c = (0.86, 0.13, 0.22) if pink > 0.06 else (0.36, 0.375, 0.42)
        if blue > 0.1: c = (0.016, 0.05, 0.55)
        self.lid_m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
        for (_, ul, ll, _) in self.eyes: ul.hide_render = ll.hide_render = xray > 0.5
    def show(self, on=True):
        for o in [self.ob, self.fe] + [x for e in self.eyes for x in e[:3]]: o.hide_render = not on
        if not on: self.cage.hide_render = True
    # world places on her
    def w(self, M, p): return self.root @ M @ V(p)
    def tip(self): return self.w(self.Mh, TIP)
    def mouth(self): return self.w(self.Mh, MOUTH)
    def neck_at(self, u):
        """World point inside the neck: u = 1 throat .. 0 base, below 0 on into the belly."""
        if u > 1: return self.w(self.Mh, H0).lerp(self.mouth(), clamp((u - 1) / 0.35))
        if u >= 0: return self.root @ V(self.D_["C"][int(round(clamp(u) * self.K))].tolist())
        return (self.root @ V(self.D_["C"][0].tolist())).lerp(self.w(self.Mb, (0.02, 0.09, 0.70)), clamp(-u / 0.35))
