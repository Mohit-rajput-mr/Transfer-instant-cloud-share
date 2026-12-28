# Cosmic rays: the Earth from orbit with the shower in its air, the muon rain, and the film plate that counts them.
from core import *
from core import _img
from robot import link
from rooms import pic_mat, quad, show
C = {}
ER = 63.71   # the Earth's radius (1 unit = 100 km)
def build_earth(cl):
    e = sphere("earth", (0, 0, 0), ER, None, cl, 256, 128); e.data.materials.clear(); m = bpy.data.materials.new("earthm"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]; g = N.new("ShaderNodeTexCoord")
    # a true equirectangular lookup from the direction, so no seams or stretched UVs
    env = N.new("ShaderNodeTexEnvironment"); env.image = _img(os.path.join(ROOT, "pics", "earth_8k.jpg")); mp = N.new("ShaderNodeMapping"); mp.vector_type = "POINT"; link(nt, g.outputs["Object"], mp.inputs["Vector"]); link(nt, mp.outputs[0], env.inputs["Vector"]); hs = N.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 0.9; link(nt, env.outputs["Color"], hs.inputs["Color"]); link(nt, hs.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.6; C["emap"] = mp; e.data.materials.append(m); C["earth"] = e
    c = sphere("clouds", (0, 0, 0), ER + 0.10, None, cl, 256, 128); c.data.materials.clear(); m = bpy.data.materials.new("cloudm"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; b = N["Principled BSDF"]; g = N.new("ShaderNodeTexCoord"); ev = N.new("ShaderNodeTexEnvironment"); ev.image = _img(os.path.join(ROOT, "pics", "clouds.png")); link(nt, g.outputs["Object"], ev.inputs["Vector"])
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 0.22; n.inputs["Detail"].default_value = 12; n.inputs["Roughness"].default_value = 0.66; link(nt, g.outputs["Object"], n.inputs["Vector"]); a = N.new("ShaderNodeMath"); a.operation = "MULTIPLY_ADD"; link(nt, n.outputs["Fac"], a.inputs[0]); a.inputs[1].default_value = 3.4; a.inputs[2].default_value = -1.72; ad = N.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; bw = N.new("ShaderNodeRGBToBW"); link(nt, ev.outputs["Color"], bw.inputs[0]); link(nt, bw.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 1.3; link(nt, a.outputs[0], ad.inputs[2]); ad.use_clamp = True
    b.inputs["Base Color"].default_value = (0.95, 0.96, 1, 1); b.inputs["Roughness"].default_value = 1; link(nt, ad.outputs[0], b.inputs["Alpha"]); c.data.materials.append(m)
    # the air: a thin shell whose glow follows the path length through it, on the lit side only
    a_ = sphere("air", (0, 0, 0), ER + 1.0, None, cl, 256, 128); a_.data.materials.clear(); m = bpy.data.materials.new("airm"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; N.remove(N["Principled BSDF"]); lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5; ge = N.new("ShaderNodeNewGeometry"); dt = N.new("ShaderNodeVectorMath"); dt.operation = "DOT_PRODUCT"; link(nt, ge.outputs["Normal"], dt.inputs[0]); C["airsun"] = dt; r = N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = -0.15; r.inputs["From Max"].default_value = 0.5; link(nt, dt.outputs["Value"], r.inputs["Value"])
    cr = N.new("ShaderNodeValToRGB"); link(nt, lw.outputs["Facing"], cr.inputs[0]); E = cr.color_ramp.elements; E[0].position = 0.55; E[0].color = (0, 0, 0, 1); E[1].position = 1.0; E[1].color = (0, 0, 0, 1); q = E.new(0.826); q.color = (0.25, 0.55, 1.0, 1); q = E.new(0.90); q.color = (0.05, 0.16, 0.5, 1)
    ml = N.new("ShaderNodeMath"); ml.operation = "MULTIPLY"; link(nt, r.outputs[0], ml.inputs[0]); ml.inputs[1].default_value = 0.9; em = N.new("ShaderNodeEmission"); link(nt, cr.outputs[0], em.inputs["Color"]); link(nt, ml.outputs[0], em.inputs["Strength"]); tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); link(nt, em.outputs[0], ad.inputs[0]); link(nt, tr.outputs[0], ad.inputs[1]); link(nt, ad.outputs[0], N["Material Output"].inputs["Surface"]); a_.data.materials.append(m); a_.visible_shadow = False
    rd = random.Random(2); st = sphere("star", (0, 0, 0), 1.0, emit("starm", (0.9, 0.95, 1), 3.0), cl, 8, 6); I = Inst("stars", st, 1500, cl); P, S = [], []
    for i in range(1500): d = V((rd.gauss(0, 1), rd.gauss(0, 1), rd.gauss(0, 1))).normalized(); P.append(tuple(d * 5000)); s = 0.9 + 3.2 * rd.random() ** 7; S.append((s, s, s))
    I.set(P, None, S); C["sun"] = sun_light("esun", (-0.55, 0.35, -0.55), 3.6, (1, 0.97, 0.92), cl, 0.5); dt.inputs[1].default_value = tuple(-V((-0.55, 0.35, -0.55)).normalized())
def streak_src(name, cl, rgb, s=6.0, soft=True):
    """A unit streak along +z (from 0 back to -1), bright at its head, fading to nothing: one particle's path."""
    vs, fs = [], []; n = 14; k = 6
    for i in range(n + 1):
        z = -i / n
        for j in range(k): a = 2 * math.pi * j / k; vs.append((math.cos(a), math.sin(a), z))
    fs = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n) for j in range(k)]; m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; N.remove(N["Principled BSDF"]); tc = N.new("ShaderNodeTexCoord"); sp = N.new("ShaderNodeSeparateXYZ"); link(nt, tc.outputs["Object"], sp.inputs[0]); mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = -1; mr.inputs["From Max"].default_value = 0; link(nt, sp.outputs["Z"], mr.inputs["Value"]); pw = N.new("ShaderNodeMath"); pw.operation = "POWER"; link(nt, mr.outputs[0], pw.inputs[0]); pw.inputs[1].default_value = 1.8
    v = N.new("ShaderNodeValue"); v.outputs[0].default_value = s; m["val"] = v.name; mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; link(nt, pw.outputs[0], mu.inputs[0]); link(nt, v.outputs[0], mu.inputs[1]); em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (*rgb, 1); link(nt, mu.outputs[0], em.inputs[1]); tr = N.new("ShaderNodeBsdfTransparent"); ad = N.new("ShaderNodeAddShader"); link(nt, em.outputs[0], ad.inputs[0]); link(nt, tr.outputs[0], ad.inputs[1]); link(nt, ad.outputs[0], N["Material Output"].inputs["Surface"])
    o = mesh_obj(name + "_src", vs, fs, m, smooth=True, coll=cl); C[name] = m; return o
def aim_rot(d): return tuple(V(d).to_track_quat("Z", "Y").to_euler())
class Rain:
    """Muons falling through a scene: n streaks over a disc, near vertical, each with its own time; stop(p0, d) -> length it survives (None = all)."""
    def __init__(self, name, n, cl, rgb=(0.10, 0.42, 1.0), s=6.0, seed=1): self.I = Inst(name, streak_src(name + "_m", cl, rgb, s), n, cl); self.n = n; self.rd = random.Random(seed); self.q = [(self.rd.uniform(-1, 1), self.rd.uniform(-1, 1), self.rd.gauss(0, 0.24), self.rd.gauss(0, 0.24), self.rd.random(), self.rd.random()) for _ in range(n)]
    def set(self, t, c, half, top, bottom, ln=9.0, w=0.05, speed=70.0, k=1.0, stop=None):
        P, Rr, S = [], [], []; H_ = top - bottom; T = (H_ + ln) / speed; c = V(c)
        for i, (x, y, dx, dy, ph_, f) in enumerate(self.q):
            if i > self.n * k: break
            cyc = math.floor(t / T + ph_); u = (t / T + ph_) % 1.0; r = random.Random(i * 7919 + cyc); d = V((r.gauss(0, 0.26), r.gauss(0, 0.26), -1)).normalized(); p0 = V((c.x + r.uniform(-half[0], half[0]), c.y + r.uniform(-half[1], half[1]), top)); s = u * (H_ + ln); L_ = H_ if stop is None else min(H_, stop(p0, d, r.random())); hd = min(s, L_); tl = max(0, s - ln)
            if tl >= L_: continue
            P.append(tuple(p0 + d * hd)); Rr.append(aim_rot(d)); S.append((w, w, max(0.001, hd - tl)))
        self.I.set(P, Rr, S)
def shower(seed=3, n=170):
    """One air shower: a tree of branching tracks below the first collision (unit space: down = -z, about 1 deep)."""
    r = random.Random(seed); out = []
    def go(p, d, t0, g):
        ln = r.uniform(0.07, 0.20) * (1.0 if g < 3 else 1.6); q = p + d * ln; out.append((p, q, t0, t0 + ln)); 
        if g > 7 or len(out) > n or q.z < -1.15: return
        for _ in range(r.choice((2, 2, 3) if g < 4 else (1, 1, 2, 0))): e = (d + V((r.gauss(0, 0.13), r.gauss(0, 0.13), 0)) * (1.5 if g < 2 else 1)).normalized(); go(q, e, t0 + ln, g + 1)
    go(V((0, 0, 0)), V((0.10, 0.02, -1)).normalized(), 0, 0); go(V((0, 0, 0)), V((-0.12, 0.05, -1)).normalized(), 0, 0); go(V((0, 0, 0)), V((0.02, -0.12, -1)).normalized(), 0, 0); return out
def plate_img(u, n=26000, W=768):
    """The film plate after the share u of the months: every dot one muon; more of them came through the hidden space."""
    import numpy as np; from PIL import Image, ImageFilter; rs = np.random.default_rng(4); k = int(n * u); x, y = rs.random(n), rs.random(n); b = rs.random(n) < 0.075; ang = rs.normal(0, 0.115, n), rs.normal(0, 0.040, n); x = np.where(b, 0.52 + ang[0] * 0.94 + ang[1] * 0.3, x)[:k]; y = np.where(b, 0.46 - ang[0] * 0.42 + ang[1], y)[:k]; ok = (x > 0.02) & (x < 0.98) & (y > 0.02) & (y < 0.98); a = np.zeros((W, W), np.float32); np.add.at(a, ((y[ok] * W).astype(int), (x[ok] * W).astype(int)), 1.0)
    im = Image.fromarray(np.clip(a * 90, 0, 255).astype(np.uint8)); g1 = np.asarray(im.filter(ImageFilter.GaussianBlur(0.9)), np.float32) / 255 * 3.4; g2 = np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(20)), np.float32) / 255; base = 0.020 + 0.012 * rs.random((W, W)); ex = np.clip((g2 - 0.046 * u) * 13, 0, 1) * u
    c = np.stack([base + g1 * 0.34 + ex * 0.10, base + g1 * 0.70 + ex * 0.36, base * 1.2 + g1 + ex * 0.85], -1); return Image.fromarray((np.clip(c, 0, 1) ** 0.75 * 255).astype(np.uint8))
