"""Lab / interior stages in Cycles: avionics + antenna wire, shielded cable cut-away, wing fuel tank with slosh, command/medical/galley room."""
import bpy, math
import numpy as np
from mathutils import Vector

def c(x, y, z): return Vector((x, -z, y))   # three.js (y up) -> Blender (z up)
def lerp(a, b, k): return a + (b - a) * k
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)

def catmull(pts, n=160):
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, max(2, n // (len(pts) - 1)), endpoint=False):
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); return np.array(out)

def sweep(path, r, a0=0.0, a1=2 * math.pi, seg=24, name="tube", cap=False):
    """tube mesh around a polyline (parallel-transport frame); angles a0..a1 around the axis; UV: u along, v around"""
    path = np.asarray(path, float); n = len(path); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    ref = np.array([0.0, 0.0, 1.0]) if abs(T[0][2]) < 0.9 else np.array([0.0, 1.0, 0.0]); N0 = np.cross(T[0], ref); N0 /= np.linalg.norm(N0); frames = []
    for i in range(n):
        if i: 
            b = np.cross(T[i - 1], T[i]); s = np.linalg.norm(b)
            if s > 1e-8:
                b /= s; ang = math.asin(min(1, s)); N0 = N0 * math.cos(ang) + np.cross(b, N0) * math.sin(ang) + b * np.dot(b, N0) * (1 - math.cos(ang))
        B = np.cross(T[i], N0); frames.append((N0.copy(), B))
    angs = np.linspace(a0, a1, seg + 1) if a1 - a0 < 6.28 else np.linspace(a0, a1, seg, endpoint=False)
    full = not (a1 - a0 < 6.28); m = len(angs); verts = []; faces = []; uvs = []
    for i in range(n):
        Nn, B = frames[i]
        for a in angs: verts.append(tuple(path[i] + (Nn * math.cos(a) + B * math.sin(a)) * r))
    for i in range(n - 1):
        for j in range(m):
            j2 = (j + 1) % m if full else j + 1
            if not full and j == m - 1: continue
            faces.append((i * m + j, i * m + j2, (i + 1) * m + j2, (i + 1) * m + j))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name="UV")
    for poly in me.polygons:
        for li, vi in zip(poly.loop_indices, poly.vertices):
            ii, jj = divmod(vi, m); uv.data[li].uv = (ii / (n - 1), jj / max(1, m - 1))
    for p in me.polygons: p.use_smooth = True
    return me

class Lab:
    def __init__(self, sc, mat, prim, hide_tree):
        self.sc = sc; self.mat = mat; self.prim = prim; self.hide_tree = hide_tree
        self.world = bpy.data.worlds.new("lab"); self.world.use_nodes = True; bgn = self.world.node_tree.nodes["Background"]; bgn.inputs["Color"].default_value = (0.012, 0.018, 0.034, 1); bgn.inputs["Strength"].default_value = 1.0
        self.root = {}
        for k in ("floor", "g10", "g12", "tank", "room", "lights_lab", "lights_room", "lights_tank"):
            e = bpy.data.objects.new("lab_" + k, None); sc.collection.objects.link(e); self.root[k] = e
        self._floor(); self._lights(); self._avionics(); self._wire(); self._shield(); self._tank(); self._room()
        self.show(None)

    # ------------------------------------------------------------------ plumbing
    def P(self, kind, name, mt, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), parent=None, **kw):
        return self.prim(kind, name, mt, loc, scale, rot, parent=parent, **kw)
    def box(self, name, w, h, d, mt, x, y, z, parent):
        o = self.prim("cube", name, mt, tuple(c(x, y, z)), (w, d, h), (0, 0, 0), parent=parent); return o
    def emat(self, name, col, st):
        m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); em = n.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*col, 1); em.inputs["Strength"].default_value = st
        o = n.new("ShaderNodeOutputMaterial"); m.node_tree.links.new(em.outputs[0], o.inputs[0]); return m
    def mesh_obj(self, name, me, mt, parent):
        ob = bpy.data.objects.new(name, me); self.sc.collection.objects.link(ob); ob.parent = parent; me.materials.append(mt); return ob
    def show(self, which):
        for k, e in self.root.items(): self.hide_tree(e, True)
        if which:
            for k in which: self.hide_tree(self.root[k], False)
    def light(self, name, kind, loc, energy, col, parent, size=1.0, target=None):
        ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = col
        if kind == "AREA": ld.size = size
        if kind == "SPOT": ld.spot_size = 0.9; ld.spot_blend = 0.5
        ob = bpy.data.objects.new(name, ld); self.sc.collection.objects.link(ob); ob.parent = parent; ob.location = loc
        if target is not None: ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return ob

    # ------------------------------------------------------------------ floor + lights
    def _floor(self):
        m = bpy.data.materials.new("labfloor"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links; pb = n["Principled BSDF"]
        tc = n.new("ShaderNodeTexCoord"); br = n.new("ShaderNodeTexBrick"); br.offset = 0.0; br.squash = 1.0
        br.inputs["Color1"].default_value = (0.0, 0.0, 0.0, 1); br.inputs["Color2"].default_value = (0.0, 0.0, 0.0, 1); br.inputs["Mortar"].default_value = (0.08, 0.42, 1.0, 1)
        br.inputs["Mortar Size"].default_value = 0.005; br.inputs["Mortar Smooth"].default_value = 0.0; br.inputs["Brick Width"].default_value = 2.0; br.inputs["Row Height"].default_value = 2.0; br.inputs["Scale"].default_value = 1.0
        l.new(tc.outputs["Object"], br.inputs["Vector"])
        br2 = n.new("ShaderNodeTexBrick"); br2.offset = 0.0; br2.squash = 1.0; br2.inputs["Color1"].default_value = (0, 0, 0, 1); br2.inputs["Color2"].default_value = (0, 0, 0, 1); br2.inputs["Mortar"].default_value = (0.03, 0.17, 0.4, 1)
        br2.inputs["Mortar Size"].default_value = 0.003; br2.inputs["Mortar Smooth"].default_value = 0.0; br2.inputs["Brick Width"].default_value = 0.5; br2.inputs["Row Height"].default_value = 0.5; l.new(tc.outputs["Object"], br2.inputs["Vector"])
        ad = n.new("ShaderNodeMix"); ad.data_type = "RGBA"; ad.blend_type = "ADD"; ad.inputs["Factor"].default_value = 1.0; l.new(br.outputs["Color"], ad.inputs["A"]); l.new(br2.outputs["Color"], ad.inputs["B"])
        l.new(ad.outputs["Result"], pb.inputs["Emission Color"]); pb.inputs["Emission Strength"].default_value = 1.2
        pb.inputs["Base Color"].default_value = (0.012, 0.017, 0.026, 1); pb.inputs["Roughness"].default_value = 0.22; pb.inputs["Metallic"].default_value = 0.45
        f = self.P("plane", "labfloor", m, (0, 0, 0), (1, 1, 1), parent=self.root["floor"], s=1); f.scale = (80, 80, 1)
        self.floor = f

    def _lights(self):
        r = self.root
        self.light("key", "AREA", c(-6, 9, 7), 2500, (0.75, 0.86, 1.0), r["lights_lab"], size=6, target=(0, 0.5, 0))
        self.light("blue", "POINT", c(4, 3, -5), 900, (0.23, 0.6, 1.0), r["lights_lab"])
        self.light("rim", "AREA", c(7, 4, -6), 1200, (0.5, 0.7, 1.0), r["lights_lab"], size=4, target=(0, 1, 0))
        self.light("tkkey", "POINT", c(3, 4, 4), 1500, (1.0, 0.85, 0.63), r["lights_tank"])
        self.light("tkdir", "AREA", c(-4, 8, 6), 2200, (0.86, 0.91, 1.0), r["lights_tank"], size=5, target=(0, 0.8, 0))
        self.light("tkrim", "AREA", c(2, 3, -6), 900, (1.0, 0.8, 0.5), r["lights_tank"], size=3, target=(0, 0.9, 0))
        for i, (x, y, z) in enumerate(((-6, 1.4, 0), (2, 1.4, 0), (-2.6, 1.6, -1))):
            self.light("warm%d" % i, "POINT", c(x, y, z), 260, (1.0, 0.88, 0.7), r["lights_room"])
        for i, x in enumerate((-9, -2.5, 4, 9)): self.light("ceil%d" % i, "AREA", c(x, 2.4, 0), 220, (1.0, 0.93, 0.82), r["lights_room"], size=2.5, target=(x, -0.9, 0))

    # ------------------------------------------------------------------ avionics box
    def _avionics(self):
        mt = self.mat; g = bpy.data.objects.new("avionics", None); self.sc.collection.objects.link(g); g.parent = self.root["g10"]; g.location = c(3.2, 0, 0); self.av = g
        alu = mt("av_alu", (0.62, 0.64, 0.67), 0.33, 1.0, 0.0)
        self.box("avbody", 1.7, 0.55, 1.1, alu, 0, 0.28, 0, g)
        for i in range(14): self.box("fin", 0.03, 0.3, 1.12, alu, -0.78 + i * 0.12, 0.2, 0, g)
        # PCB image from numpy: green board, gold traces, pads
        S = 512; rng = np.random.default_rng(5); img = np.zeros((S, S, 4), np.float32); img[..., :] = (0.02, 0.2, 0.09, 1)
        for _ in range(70):
            x, y = rng.integers(10, S - 10, 2)
            for j in range(4):
                L = int(rng.integers(30, 120)) * (1 if rng.random() < .5 else -1)
                if j % 2: y2 = int(np.clip(y + L, 0, S - 1)); img[min(y, y2):max(y, y2) + 1, max(0, x - 1):x + 2] = (0.75, 0.55, 0.14, 1); y = y2
                else: x2 = int(np.clip(x + L, 0, S - 1)); img[max(0, y - 1):y + 2, min(x, x2):max(x, x2) + 1] = (0.75, 0.55, 0.14, 1); x = x2
        for _ in range(90):
            x, y = rng.integers(8, S - 8, 2); img[y - 3:y + 4, x - 3:x + 4] = (0.82, 0.68, 0.3, 1)
        im = bpy.data.images.new("pcb", S, S, alpha=True); im.pixels = img.ravel().tolist()
        pm = bpy.data.materials.new("pcb"); pm.use_nodes = True; n = pm.node_tree.nodes; l = pm.node_tree.links; pb = n["Principled BSDF"]; t = n.new("ShaderNodeTexImage"); t.image = im
        l.new(t.outputs["Color"], pb.inputs["Base Color"]); pb.inputs["Roughness"].default_value = 0.4; pb.inputs["Metallic"].default_value = 0.2
        self.box("pcb", 1.5, 0.03, 0.9, pm, 0, 0.58, 0, g)
        chip = self.mat("chip", (0.02, 0.025, 0.03), 0.35, 0.3, 0.0); self.chipM = chip; pbn = chip.node_tree.nodes["Principled BSDF"]; pbn.inputs["Emission Color"].default_value = (1.0, 0.3, 0.05, 1); self.chipN = pbn
        self.chip = self.box("chip", 0.3, 0.05, 0.3, chip, 0.1, 0.63, 0, g)
        capm = mt("cap", (0.78, 0.8, 0.83), 0.35, 1.0)
        for i in range(9): self.P("cyl", "cap", capm, tuple(c(-0.55 + (i % 3) * 0.12, 0.65, -0.28 + (i // 3) * 0.11)), (1, 1, 1), (0, 0, 0), parent=g, r=0.04, d=0.12)
        lid = self.box("lid", 1.7, 0.04, 1.1, alu, -0.4, 1.25, -0.9, g); lid.rotation_euler = (math.radians(-90 + 0) * 0 + 1.25, 0, 0)
        self.P("cyl", "conn", mt("conn", (0.43, 0.48, 0.32), 0.45, 0.8), tuple(c(-1.0, 0.33, 0.3)), (1, 1, 1), (0, math.pi / 2, 0), parent=g, r=0.17, d=0.3)
        self.leds = []
        for i in range(3):
            lm = bpy.data.materials.new("led%d" % i); lm.use_nodes = True; nn = lm.node_tree.nodes; nn.clear(); em = nn.new("ShaderNodeEmission"); o = nn.new("ShaderNodeOutputMaterial"); lm.node_tree.links.new(em.outputs[0], o.inputs[0])
            ob = self.P("sphere", "led", lm, tuple(c(-0.3 + i * 0.12, 0.56, 0.56)), (1, 1, 1), parent=g, r=0.025); self.leds.append(em)
    # ------------------------------------------------------------------ antenna wire + pulse
    def _wire(self):
        mt = self.mat; g = self.root["g10"]
        self.wcur_pts = [(-9, 0.05, 2.6), (-6, 0.05, 1.0), (-3, 0.06, -0.8), (-0.5, 0.2, 0.9), (1.6, 0.33, 0.3), (2.2, 0.33, 0.3)]
        pts = catmull(self.wcur_pts, 200); self.wpath = np.array([tuple(c(*p)) for p in pts])
        cm = mt("copper", (0.72, 0.36, 0.17), 0.26, 1.0); self.copperN = cm.node_tree.nodes["Principled BSDF"]; self.copperN.inputs["Emission Color"].default_value = (1.0, 0.4, 0.0, 1)
        self.mesh_obj("copper", sweep(self.wpath, 0.045, seg=16), cm, g)
        ins = mt("insul", (0.06, 0.2, 0.62), 0.45, 0.0, 0.3); ins.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.78
        self.mesh_obj("insul", sweep(self.wpath, 0.075, seg=20), ins, g)
        self.sparks = [self.P("sphere", "spark", self.emat("spark", (0.62, 0.9, 1.0), 40), (0, 0, 0), (1, 1, 1), parent=g, r=0.09) for _ in range(60)]
        for s in self.sparks: s.hide_render = True
        self.arrowM = self.emat("arrow", (0.5, 0.82, 1.0), 6); self.arrows = []
        for i in range(26):
            a = bpy.data.objects.new("arr", None); self.sc.collection.objects.link(a); a.parent = g
            self.P("cyl", "sh", self.arrowM, (0, 0, 0.0), (1, 1, 1), (0, 0, 0), parent=a, r=0.02, d=1.6); self.P("cone", "hd", self.arrowM, (0, 0, 0.9), (1, 1, 1), (0, 0, 0), parent=a, r=0.07, r2=0.0, d=0.2)
            a.rotation_euler = (0, 0, 0); self.arrows.append((a, (i - 13) * 0.9))
        self.smoke = []
        for i in range(40):
            sm_ = bpy.data.materials.new("smk%d" % i); sm_.use_nodes = True; n = sm_.node_tree.nodes; n.clear(); df = n.new("ShaderNodeBsdfDiffuse"); df.inputs["Color"].default_value = (0.18, 0.19, 0.2, 1); tr = n.new("ShaderNodeBsdfTransparent"); mx = n.new("ShaderNodeMixShader"); o = n.new("ShaderNodeOutputMaterial")
            sm_.node_tree.links.new(tr.outputs[0], mx.inputs[1]); sm_.node_tree.links.new(df.outputs[0], mx.inputs[2]); sm_.node_tree.links.new(mx.outputs[0], o.inputs[0]); mx.inputs["Fac"].default_value = 0.0
            ob = self.P("sphere", "smoke", sm_, (0, 0, 0), (1, 1, 1), parent=g, r=0.1); ob.hide_render = True; self.smoke.append((ob, mx, (np.random.default_rng(i).random() * 2.0)))

    def update_wire(self, t, E_START=35.35, BURN=37.45):
        e = t - E_START; wf = clamp(e / 1.9); front = lerp(-12, 12, wf)
        for i, (a, z) in enumerate(self.arrows):
            vis = (e > -0.2 and e < 3.0); a.hide_render = not vis
            for ch in a.children: ch.hide_render = not vis
            if vis:
                a.location = c(front + math.sin(z * 3 + t * 5) * 0.2, 1.7, z); a.scale = (1, 1, 0.7 + 0.5 * abs(math.sin(z + t * 14)))
        self.arrowM.node_tree.nodes["Emission"].inputs["Strength"].default_value = 7 * clamp(1 - abs(e - 1.0) / 1.7)
        cur = clamp((e - 0.2) / 1.6) if wf > 0 else 0.0; N = len(self.wpath)
        for i, s in enumerate(self.sparks):
            u = clamp((i / 60) + cur * 1.4 - 0.4 + (0 if e > 0 else 99)); on = e > 0.15 and 0 < u < 1 and (i % 2 == 0 or cur > 0.4)
            s.hide_render = not on
            if on: s.location = self.wpath[min(N - 1, int(u * (N - 1)))] + Vector((0, 0, 0.02))
        heat = smooth((t - 36.6) / 0.9); burst = t > BURN
        self.copperN.inputs["Emission Strength"].default_value = clamp(e / 1.6) * 7.0 * (1 if cur > 0 else 0)
        self.chipN.inputs["Emission Strength"].default_value = heat * 30; self.chip.scale = (0.3, 0.3, 0.05 * (0.6 if burst else 1.0))
        for i, em in enumerate(self.leds):
            if burst: em.inputs["Color"].default_value = (0.25, 0, 0, 1); em.inputs["Strength"].default_value = 0.3
            elif t > 36.7 and (int(t * 14 + i) % 2): em.inputs["Color"].default_value = (1, 0.15, 0.1, 1); em.inputs["Strength"].default_value = 12
            else: em.inputs["Color"].default_value = (0.2, 1, 0.5, 1); em.inputs["Strength"].default_value = 8
        for i, (ob, mx, o) in enumerate(self.smoke):
            a2 = clamp((t - BURN - o * 0.2) / 2.2); on = burst and a2 > 0; ob.hide_render = not on
            if on:
                ob.location = c(3.3 + math.sin(i * 1.7 + t) * 0.25 * a2, 0.7 + a2 * 2.6 + (i % 5) * 0.02, math.cos(i * 2.1) * 0.25 * a2); ob.scale = (1 + a2 * 3.5,) * 3
                mx.inputs["Fac"].default_value = 0.5 * (1 - a2)
    # ------------------------------------------------------------------ shielded cable cut-away
    def _shield(self):
        mt = self.mat; g = self.root["g12"]
        def cab(dy=0, dz=0): return [(-8, 0.8 + dy, dz), (-3, 0.85 + dy, 0.3 + dz), (2, 0.8 + dy, -0.2 + dz), (7, 0.8 + dy, dz)]
        self.cab_pts = catmull(cab(), 220); self.cpath = np.array([tuple(c(*p)) for p in self.cab_pts])
        # braid material from UV diagonal weave
        bm = bpy.data.materials.new("braid"); bm.use_nodes = True; nt = bm.node_tree; n = nt.nodes; l = nt.links; pb = n["Principled BSDF"]
        uvn = n.new("ShaderNodeUVMap"); uvn.uv_map = "UV"; sp = n.new("ShaderNodeSeparateXYZ"); l.new(uvn.outputs[0], sp.inputs[0])
        def band(sign, name):
            m1 = n.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; m1.inputs[1].default_value = 220.0; l.new(sp.outputs[0], m1.inputs[0])
            m2 = n.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; m2.inputs[1].default_value = 36.0 * sign; l.new(sp.outputs[1], m2.inputs[0])
            a = n.new("ShaderNodeMath"); a.operation = "ADD"; l.new(m1.outputs[0], a.inputs[0]); l.new(m2.outputs[0], a.inputs[1])
            s_ = n.new("ShaderNodeMath"); s_.operation = "SINE"; l.new(a.outputs[0], s_.inputs[0]); return s_
        b1, b2 = band(1, "a"), band(-1, "b"); w = n.new("ShaderNodeMath"); w.operation = "MULTIPLY"; l.new(b1.outputs[0], w.inputs[0]); l.new(b2.outputs[0], w.inputs[1])
        cr = n.new("ShaderNodeMapRange"); cr.inputs["From Min"].default_value = -1; cr.inputs["From Max"].default_value = 1; cr.inputs["To Min"].default_value = 0.22; cr.inputs["To Max"].default_value = 0.95; l.new(w.outputs[0], cr.inputs["Value"])
        col = n.new("ShaderNodeMix"); col.data_type = "RGBA"; col.inputs["A"].default_value = (0.18, 0.2, 0.22, 1); col.inputs["B"].default_value = (0.78, 0.8, 0.83, 1); l.new(cr.outputs[0], col.inputs["Factor"]); l.new(col.outputs["Result"], pb.inputs["Base Color"])
        bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.8; bp.inputs["Distance"].default_value = 0.02; l.new(w.outputs[0], bp.inputs["Height"]); l.new(bp.outputs[0], pb.inputs["Normal"])
        pb.inputs["Metallic"].default_value = 1.0; pb.inputs["Roughness"].default_value = 0.32
        self.braidN = pb; pb.inputs["Emission Color"].default_value = (0.23, 0.72, 1.0, 1)
        half = (0.0, math.pi) # keep Blender y>=0  == three z<=0
        self.braid = self.mesh_obj("braid", sweep(self.cpath, 0.34, math.pi, 2 * math.pi, seg=48), bm, g)
        jm = mt("jacket", (0.07, 0.08, 0.1), 0.55, 0.0); jm.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.88; self.jacketN = jm.node_tree.nodes["Principled BSDF"]
        self.jacket = self.mesh_obj("jacket", sweep(self.cpath, 0.42, math.pi, 2 * math.pi, seg=48), jm, g)
        for i, colr in enumerate(((0.8, 0.12, 0.12), (0.12, 0.3, 0.8), (0.9, 0.75, 0.1))):
            a2 = i / 3 * 2 * math.pi; pts = catmull(cab(math.cos(a2) * 0.13, math.sin(a2) * 0.13), 200); p = np.array([tuple(c(*q)) for q in pts])
            self.mesh_obj("cw", sweep(p, 0.075, seg=14), mt("cw%d" % i, colr, 0.4), g); self.mesh_obj("cc", sweep(p, 0.04, seg=10), mt("cc%d" % i, (0.72, 0.36, 0.17), 0.3, 1.0), g)
        wall = mt("wallg", (0.55, 0.58, 0.61), 0.42, 0.8); self.box("wallground", 0.5, 4.4, 5, wall, 8.1, 2.2, 0, g)
        bm_ = mt("bolt", (0.79, 0.64, 0.29), 0.3, 1.0); self.boltN = bm_.node_tree.nodes["Principled BSDF"]; self.boltN.inputs["Emission Color"].default_value = (0.4, 0.87, 1.0, 1)
        self.P("cyl", "bolt", bm_, tuple(c(7.4, 0.8, 0)), (1, 1, 1), (0, math.pi / 2, 0), parent=g, r=0.5, d=0.5)
        self.ringM = self.emat("ring", (0.56, 0.88, 1.0), 14); self.rings = []
        for i in range(18):
            self.rings.append(self.P("torus", "pr", self.ringM, (0, 0, 0), (1, 1, 1), (0, 0, 0), parent=g, r=0.36, r2=0.035))
        self.into = [self.P("sphere", "iw", self.emat("iw", (0.56, 0.88, 1.0), 30), (0, 0, 0), (1, 1, 1), parent=g, r=0.07) for _ in range(14)]

    def update_shield(self, t):
        jo = lerp(0.0, 0.9, smooth((t - 43.0) / 0.8)) * (0.35 if t > 44.4 else 1.0)
        self.jacketN.inputs["Alpha"].default_value = max(0.001, jo); self.jacket.hide_render = t <= 43.0; self.braid.hide_render = t <= 43.8
        pe = (t - 45.4) / 3.4; N = len(self.cpath)
        for i, m in enumerate(self.rings):
            u = clamp(pe * 1.3 - i * 0.045); on = pe > 0 and 0 < u < 1; m.hide_render = not on
            if on:
                idx = min(N - 2, int(u * (N - 1))); p = self.cpath[idx]; tg = Vector(self.cpath[idx + 1] - self.cpath[idx]); tg.normalize()
                m.location = p; m.rotation_euler = tg.to_track_quat("Z", "Y").to_euler()
        for i, m in enumerate(self.into):
            u = clamp((pe - 0.62) * 2.2 - i * 0.04); on = pe > 0.62 and 0 < u < 1; m.hide_render = not on
            if on: m.location = c(7.6 + u * 0.4, 0.8 + ((i % 7) - 3) * 0.62 * u + math.sin(i * 3) * 0.2, ((i % 5) - 2) * 0.7 * u)
        self.boltN.inputs["Emission Strength"].default_value = clamp((pe - 0.55) * 2) * 6
        self.braidN.inputs["Emission Strength"].default_value = 2.0 if 0 < pe < 1.4 else 0.0
    # ------------------------------------------------------------------ fuel tank with slosh
    def _tank(self):
        mt = self.mat; g = self.root["tank"]
        gl = bpy.data.materials.new("tkglass"); gl.use_nodes = True; n = gl.node_tree.nodes; n.clear(); gs = n.new("ShaderNodeBsdfGlass"); gs.inputs["IOR"].default_value = 1.08; gs.inputs["Roughness"].default_value = 0.02; gs.inputs["Color"].default_value = (0.8, 0.9, 1.0, 1)
        o = n.new("ShaderNodeOutputMaterial"); gl.node_tree.links.new(gs.outputs[0], o.inputs[0])
        self.box("tkglass", 6, 1.6, 2.4, gl, 0, 0.8, 0, g)
        steel = mt("tkrib", (0.75, 0.77, 0.8), 0.4, 0.9); frame = mt("tkframe", (0.55, 0.78, 1.0), 0.3, 0.9, 0.0, emit=(0.4, 0.7, 1.0, 1.5))
        for x in (-3, 3):
            for z in (-1.2, 1.2): self.P("cyl", "ed", frame, tuple(c(x, 0.8, z)), (1, 1, 1), (0, 0, 0), parent=g, r=0.02, d=1.6)
        for y in (0, 1.6):
            for z in (-1.2, 1.2): self.P("cyl", "ed", frame, tuple(c(0, y, z)), (1, 1, 1), (0, math.pi / 2, 0), parent=g, r=0.02, d=6)
            for x in (-3, 3): self.P("cyl", "ed", frame, tuple(c(x, y, 0)), (1, 1, 1), (math.pi / 2, 0, 0), parent=g, r=0.02, d=2.4)
        for x in (-1.5, 0, 1.5): self.box("rib", 0.05, 1.6, 2.4, steel, x, 0.8, 0, g)
        fm = bpy.data.materials.new("fuel"); fm.use_nodes = True; nt = fm.node_tree; n = nt.nodes; l = nt.links; n.clear(); out = n.new("ShaderNodeOutputMaterial")
        gs = n.new("ShaderNodeBsdfGlass"); gs.inputs["IOR"].default_value = 1.42; gs.inputs["Roughness"].default_value = 0.03; gs.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1); l.new(gs.outputs[0], out.inputs["Surface"])
        va = n.new("ShaderNodeVolumeAbsorption"); va.inputs["Color"].default_value = (0.98, 0.62, 0.12, 1); va.inputs["Density"].default_value = 2.2; l.new(va.outputs[0], out.inputs["Volume"])
        self.fuelM = fm; self.fuel = bpy.data.objects.new("fuel", bpy.data.meshes.new("fuel")); self.sc.collection.objects.link(self.fuel); self.fuel.parent = g; self.fuel.data.materials.append(fm)
        self.tkN = 48; self.tkt0 = 0.0

    def sim_slosh(self, t, t0):
        """damped 1-D wave equation h'' = c^2 h_xx - gamma h' driven by cruise turbulence; integrated from t0 so any frame is reproducible"""
        N = self.tkN; h = np.zeros(N + 1); v = np.zeros(N + 1); dt = 1 / 30
        for s in range(int(max(0, (t - t0)) / dt)):
            tt = t0 + s * dt; lft = np.roll(h, 1); lft[0] = h[0]; rgt = np.roll(h, -1); rgt[-1] = h[-1]
            v += (lft + rgt - 2 * h) * 14 * dt - v * 0.9 * dt; v[N // 2] += 0.55 * (math.sin(tt * 2.3) + 0.6 * math.sin(tt * 5.1 + 1.0)) * dt * 6; h += v * dt; h[0] = h[1]; h[N] = h[N - 1]
        return h
    def update_tank(self, t, level, t0):
        h = self.sim_slosh(t, t0); N = self.tkN; W, D = 5.9, 2.35; M = 8; top = []; verts = []; faces = []; lv = level * 1.5
        for j in range(M + 1):
            for i in range(N + 1): verts.append(tuple(c(-W / 2 + W * i / N, max(0.02, lv + h[i] * 0.12), -D / 2 + D * j / M)))
        nv = len(verts)
        for j in range(M + 1):
            for i in range(N + 1): verts.append(tuple(c(-W / 2 + W * i / N, 0.02, -D / 2 + D * j / M)))
        for j in range(M):
            for i in range(N):
                a = j * (N + 1) + i; faces.append((a, a + 1, a + N + 2, a + N + 1)); faces.append((nv + a, nv + a + N + 1, nv + a + N + 2, nv + a + 1))
        for j in (0, M):
            for i in range(N):
                a = j * (N + 1) + i; faces.append((a, a + 1, nv + a + 1, nv + a))
        for i in (0, N):
            for j in range(M):
                a = j * (N + 1) + i; faces.append((a, a + N + 1, nv + a + N + 1, nv + a))
        me = self.fuel.data; me.clear_geometry(); me.from_pydata(verts, [], faces); me.update(); self.fuel.hide_render = level < 0.01
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = False
    # ------------------------------------------------------------------ interior room
    def human(self, name, parent, suit, shirt, hair, skin, sit=False, h=1.78):
        mt = self.mat; root = bpy.data.objects.new(name, None); self.sc.collection.objects.link(root); root.parent = parent
        su = mt(name + "suit", suit, 0.62, 0.0, 0.0); sh = mt(name + "shirt", shirt, 0.7); sk = mt(name + "skin", skin, 0.5); hr = mt(name + "hair", hair, 0.6); k = h / 1.78
        def smoothed(o, lvl=2):
            md = o.modifiers.new("sub", "SUBSURF"); md.levels = lvl; md.render_levels = lvl; return o
        hipz = 0.95 * k if not sit else 0.52 * k
        tor = self.P("cube", "torso", su, (0, 0, hipz + 0.32 * k), (0.2 * k, 0.4 * k, 0.6 * k), parent=root); bv = tor.modifiers.new("bv", "BEVEL"); bv.width = 0.06; bv.segments = 3; smoothed(tor, 1)
        self.P("cube", "shirt", sh, (0.105 * k, 0, hipz + 0.52 * k), (0.02 * k, 0.12 * k, 0.28 * k), parent=root)
        nk = self.P("cyl", "neck", sk, (0, 0, hipz + 0.66 * k), (1, 1, 1), parent=root, r=0.05 * k, d=0.1 * k)
        hd = self.P("sphere", "head", sk, (0, 0, hipz + 0.8 * k), (0.88, 0.78, 1.05), parent=root, r=0.11 * k)
        self.P("sphere", "hair", hr, (-0.02 * k, 0, hipz + 0.835 * k), (0.9, 0.82, 0.92), parent=root, r=0.113 * k)
        for sgn in (-1, 1):
            if sit:
                self.P("cyl", "thigh", su, (0.22 * k, 0.1 * k * sgn, hipz), (1, 1, 1), (0, math.pi / 2, 0), parent=root, r=0.075 * k, d=0.44 * k)
                self.P("cyl", "shin", su, (0.44 * k, 0.1 * k * sgn, hipz - 0.22 * k), (1, 1, 1), parent=root, r=0.065 * k, d=0.44 * k)
                self.P("cube", "shoe", mt("shoe", (0.02, 0.02, 0.02), 0.5), (0.52 * k, 0.1 * k * sgn, hipz - 0.46 * k), (0.28 * k, 0.1 * k, 0.07 * k), parent=root)
            else:
                self.P("cyl", "leg", su, (0, 0.1 * k * sgn, hipz - 0.45 * k), (1, 1, 1), parent=root, r=0.075 * k, d=0.9 * k)
                self.P("cube", "shoe", mt("shoe", (0.02, 0.02, 0.02), 0.5), (0.07 * k, 0.1 * k * sgn, hipz - 0.92 * k), (0.28 * k, 0.1 * k, 0.07 * k), parent=root)
            ar = self.P("cyl", "arm", su, (0.12 * k if sit else 0, 0.25 * k * sgn, hipz + 0.52 * k - (0.26 if not sit else 0.0) * k), (1, 1, 1), (0, (math.radians(70) if sit else 0), 0), parent=root, r=0.05 * k, d=0.56 * k)
            self.P("sphere", "hand", sk, (0.3 * k if sit else 0, 0.25 * k * sgn, hipz + 0.28 * k if sit else hipz - 0.02 * k), (1, 1, 1), parent=root, r=0.045 * k)
        return root

    def _room(self):
        mt = self.mat; g = self.root["room"]; FL = -0.9
        carpet = mt("carpet", (0.018, 0.04, 0.1), 0.97); wall = mt("wallm", (0.42, 0.37, 0.3), 0.7, 0.0, 0.15); steel = mt("rsteel", (0.62, 0.64, 0.68), 0.32, 1.0); rack = mt("rack", (0.3, 0.32, 0.36), 0.4, 0.85)
        self.box("fl", 24, 0.12, 6.2, carpet, 0, FL, 0, g); self.box("wb", 24, 3.4, 0.12, wall, 0, FL + 1.7, -3.05, g); self.box("wf", 24, 0.6, 0.12, wall, 0, FL + 0.3, 3.05, g); self.box("we", 0.12, 3.4, 6.2, wall, -12, FL + 1.7, 0, g)
        for x in (-5.2, 0.0):
            self.box("pt", 0.14, 2.2, 2.0, wall, x, FL + 1.1, -2.1, g); self.box("pt", 0.14, 2.2, 2.0, wall, x, FL + 1.1, 2.1, g); self.box("pt", 0.14, 0.45, 2.2, wall, x, FL + 1.97, 0, g)
        self.screens = []
        for i in range(4):
            z = -2.3 + i * 1.5; x = -9.3; self.box("desk", 1.1, 0.78, 1.2, mt("desk", (0.16, 0.18, 0.22), 0.5, 0.3), x, FL + 0.45, z, g)
            S = 256; img = np.zeros((S, S, 4), np.float32); img[..., :] = (0.02, 0.06, 0.09, 1)
            for k in range(S):
                y = int(S / 2 + math.sin(k * 0.12 + i) * 70 * math.sin(k * 0.03 + i * 2)); img[max(0, y - 2):y + 3, k] = (0.22, 1.0, 0.53, 1)
            img[8:24, 8:8 + 90 + 20 * i] = (0.5, 0.82, 1.0, 1); im = bpy.data.images.new("scr%d" % i, S, S, alpha=True); im.pixels = img.ravel().tolist()
            sm_ = bpy.data.materials.new("scr%d" % i); sm_.use_nodes = True; n = sm_.node_tree.nodes; l = sm_.node_tree.links; pb = n["Principled BSDF"]; t = n.new("ShaderNodeTexImage"); t.image = im
            l.new(t.outputs["Color"], pb.inputs["Emission Color"]); pb.inputs["Emission Strength"].default_value = 2.5; pb.inputs["Base Color"].default_value = (0, 0, 0, 1); pb.inputs["Roughness"].default_value = 0.1
            sc = self.P("plane", "screen", sm_, tuple(c(x + 0.2, FL + 1.1, z)), (0.9, 0.56, 1), (math.pi / 2, 0, -(math.pi / 2 - 0.12)), parent=g, s=1)
            self.box("chairs", 0.6, 0.08, 0.6, mt("chair", (0.12, 0.13, 0.16), 0.7), x - 0.95, FL + 0.55, z, g); self.box("chairp", 0.1, 0.5, 0.1, steel, x - 0.95, FL + 0.28, z, g)
            hm = self.human("op%d" % i, g, [(0.1, 0.17, 0.29), (0.1, 0.17, 0.29), (0.08, 0.085, 0.1), (0.16, 0.17, 0.2)][i], (0.9, 0.92, 0.95), [(0.16, 0.11, 0.08), (0.03, 0.03, 0.03), (0.48, 0.35, 0.17), (0.13, 0.1, 0.07)][i], [(0.6, 0.38, 0.27), (0.25, 0.14, 0.09), (0.78, 0.55, 0.42), (0.5, 0.3, 0.2)][i], sit=True)
            hm.location = c(x - 0.95, FL + 0.08, z); hm.rotation_euler = (0, 0, math.pi / 2 * 0)
        # medical suite
        self.hinge = bpy.data.objects.new("tbl_hinge", None); self.sc.collection.objects.link(self.hinge); self.hinge.parent = g; self.hinge.location = c(-2.6, FL + 0.55, -2.85)
        self.P("cube", "ttop", steel, tuple(c(0, 0.045, 0.41)), (2.0, 0.82, 0.09), parent=self.hinge); self.P("cube", "tpad", mt("pad", (0.23, 0.64, 0.63), 0.6), tuple(c(0, 0.11, 0.41)), (1.9, 0.72, 0.07), parent=self.hinge)
        self.tlegs = [self.P("cube", "tleg", steel, tuple(c(x, -0.28, 0.75)), (0.06, 0.06, 0.55), parent=self.hinge) for x in (-0.8, 0.8)]
        self.box("lampst", 0.1, 1.6, 0.1, steel, -3.6, FL + 0.9, 0.8, g)
        lamp = self.P("cone", "lamp", mt("lampm", (0.95, 0.96, 0.97), 0.3), tuple(c(-2.6, FL + 2.0, -1.9)), (1, 1, 1), (math.pi, 0, 0), parent=g, r=0.4, r2=0.12, d=0.3)
        self.light("lampspot", "SPOT", c(-2.6, FL + 1.98, -1.9), 900, (1.0, 0.96, 0.88), g, target=tuple(c(-2.6, FL, -2.2)))
        self.doc = self.human("doc", g, (0.96, 0.97, 0.98), (0.96, 0.97, 0.98), (0.12, 0.09, 0.06), (0.75, 0.52, 0.4)); self.doc.location = c(-3.7, FL + 0.08, -1.0); self.doc.rotation_euler = (0, 0, -0.6)
        self.box("cab", 0.9, 0.9, 0.5, steel, -4.7, FL + 0.5, -2.7, g); self.box("cab2", 0.5, 0.35, 0.4, mt("cab2", (0.87, 0.9, 0.92), 0.5), -4.7, FL + 1.1, -2.7, g)
        # galley
        for r in range(4):
            x = 1.8 + r * 1.5
            for z in (-2.6, 2.6): self.box("rack", 1.3, 2.2, 0.5, rack, x, FL + 1.1, z, g)
        self.mealM = mt("meal", (0.96, 0.94, 0.88), 0.55); slots = []
        for r in range(4):
            for z in (-2.62, 2.62):
                for row in range(14):
                    for cx in range(3):
                        for dz in range(6):
                            if len(slots) < 2000: slots.append((1.8 + r * 1.5 - 0.45 + cx * 0.4, FL + 0.18 + row * 0.15, z + (0.16 if z < 0 else -0.16)))
        rng = np.random.default_rng(9)
        while len(slots) < 2000: slots.append((3 + rng.random() * 5, FL + 0.1, (rng.random() - 0.5) * 4))
        self.slots = np.array(slots); self.meals = bpy.data.objects.new("meals", bpy.data.meshes.new("meals")); self.sc.collection.objects.link(self.meals); self.meals.parent = g; self.meals.data.materials.append(self.mealM)
        self.cook = self.human("cook", g, (0.94, 0.94, 0.94), (0.94, 0.94, 0.94), (0.16, 0.11, 0.08), (0.7, 0.5, 0.4)); self.cook.location = c(2.2, FL + 0.08, 0.4); self.cook.rotation_euler = (0, 0, 2.4)
    def place_meals(self, cnt):
        cnt = int(cnt); me = self.meals.data; me.clear_geometry()
        if cnt <= 0: return
        S = self.slots[:cnt]; hx, hy, hz = 0.17, 0.06, 0.13; base = np.array([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], float) * [hx, hz, hy]
        P = (S[:, None, :] * [1, 1, 1])[:, None, :, :] if False else None
        cs = np.array([tuple(c(*s)) for s in S]); V = (cs[:, None, :] + base[None]).reshape(-1, 3)
        f = np.array([(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]); F = (f[None] + (np.arange(cnt) * 8)[:, None, None]).reshape(-1, 4)
        me.from_pydata(V.tolist(), [], F.tolist()); me.update()
    def fold(self, a):
        self.hinge.rotation_euler = (-(1 - a) * 1.55, 0, 0)
        for l in self.tlegs: l.scale = (0.06, 0.06, 0.55 * max(0.001, clamp(a * 3 - 1.2)))
