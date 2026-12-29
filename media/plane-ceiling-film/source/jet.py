# The jet engine: the real CC BY model for the outside, and a museum-style cutaway built stage by stage for the inside
# (fan, compressor, burner, turbine) with the air drawn through it. Engine axis = x, the air goes toward -x; metres.
from core import *
from air import *
J = {}
def blade_row(name, x, r0, r1, n, chord, twist, mat, cl, thick=.10, a0=0.0, camber=.12, sweep=0.0):
    """A ring of n real aerofoil blades from radius r0 to r1 (twisted hub to tip)."""
    prof = [(-.5, 0), (-.35, .055), (-.1, .085), (.2, .06), (.5, 0), (.2, -.02), (-.1, -.03), (-.35, -.03)]; m = len(prof); K = 5; vs, fs = [], []
    for b in range(n):
        ph = 2 * math.pi * b / n + a0; o = len(vs)
        for k in range(K):
            u = k / (K - 1); r = lerp(r0, r1, u); tw = math.radians(lerp(twist[0], twist[1], u)); ch = chord * (1 + .15 * u)
            for px, pz in prof:
                c = px * ch; h = (pz * (thick / .1) * (1 - .45 * u) + camber * (.25 - px * px)) * ch; ax = c * math.cos(tw) - h * math.sin(tw) + sweep * math.sin(u * math.pi) * chord; tn = c * math.sin(tw) + h * math.cos(tw); a = ph + tn / r; vs.append((x - ax, r * math.cos(a), r * math.sin(a)))
        for k in range(K - 1):
            for i in range(m): fs.append((o + k * m + i, o + k * m + (i + 1) % m, o + (k + 1) * m + (i + 1) % m, o + (k + 1) * m + i))
        fs.append(tuple(o + (K - 1) * m + i for i in range(m)))
    ob = mesh_obj(name, [(0, 0, 0)], [], mat, coll=cl); me = bpy.data.meshes.new(name); me.from_pydata([(a - x, b_, c) for a, b_, c in vs], [], fs); me.update(); me.materials.append(mat); ob.data = me; ob.location.x = x; smooth_by_angle(ob, 40); return ob
def lathe(name, pts, mat, cl, a0=0.0, a1=360.0, seg=96, closed=False):
    """Revolve a profile [(x, r)] round the x axis from angle a0 to a1 (degrees; 0 = +y, 90 = up)."""
    full = abs(a1 - a0) >= 360; n = seg if full else seg + 1; vs = [(x, r * math.cos(math.radians(a0 + (a1 - a0) * k / seg)), r * math.sin(math.radians(a0 + (a1 - a0) * k / seg))) for k in range(n) for x, r in pts]; m = len(pts); fs = []; e = m if closed else m - 1
    for k in range(seg):
        for i in range(e): a, b = k * m + i, k * m + (i + 1) % m; c, d = ((k + 1) % n) * m + (i + 1) % m, ((k + 1) % n) * m + i; fs.append((a, b, c, d))
    if closed and not full: fs += [tuple(range(m)), tuple((n - 1) * m + i for i in range(m))[::-1]]
    o = mesh_obj(name, vs, fs, mat, coll=cl); smooth_by_angle(o, 38); return o
def shell(name, prof, th, mat, cl, a0, a1, edge=None, seg=96):
    """A thick skin (outer profile, thickness inward) cut open between a1 and a0."""
    p = prof + [(x, r - th) for x, r in reversed(prof)]; o = lathe(name, p, mat, cl, a0, a1, seg, True)
    if edge: o.data.materials.append(edge); [setattr(f, "material_index", 1) for f in list(o.data.polygons)[-2:]]
    return o
def build_cutaway(cl):
    ti = steel_mat("e_ti", (.56, .57, .60), .26); st = steel_mat("e_st", (.62, .60, .56), .22); hot = steel_mat("e_hot", (.52, .40, .28), .30); fan = flat("e_fan", (.055, .06, .068), .22, .85); fan.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .8; white = flat("e_white", (.80, .82, .84), .25); white.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .6; liner = flat("e_liner", (.30, .33, .36), .55, .3); cut_ = flat("e_cut", (.95, .30, .04), .4); lip = flat("e_lip", (.85, .86, .88), .12, 1.0); cop = flat("e_cop", (.60, .30, .14), .3, 1.0); dark = flat("e_dark", (.05, .055, .06), .5, .4)
    A0, A1 = 62, 298 + 62 - 62 + 0          # the open quarter faces the camera (-y) and up
    a0, a1 = -72, 122          # the skins are cut open toward the camera (-y = 180 degrees) and a little of the top
    S = lambda n, p, th, m, e=cut_: shell(n, p, th, m, cl, a0, a1, e)
    S("nac", [(2.35, 1.70), (2.05, 1.83), (1.4, 1.92), (.4, 1.94), (-.8, 1.86), (-1.8, 1.70), (-2.5, 1.52)], .07, white); lathe("lipring", [(2.36, 1.66), (2.46, 1.60), (2.42, 1.52), (2.25, 1.47), (2.10, 1.475)], lip, cl, a0, a1); lathe("lipback", [(2.36, 1.66), (2.46, 1.60), (2.42, 1.52), (2.25, 1.47)], lip, cl, a1, 360 + a0, 40)
    S("duct", [(2.12, 1.475), (1.5, 1.44), (.4, 1.42), (-1.2, 1.40), (-2.5, 1.47)], .035, liner)
    S("core", [(.55, .86), (.0, .84), (-.6, .72), (-1.4, .60), (-2.0, .66), (-2.7, .70), (-3.3, .72), (-3.9, .58)], .035, ti)
    lathe("spinner", [(2.02, .001), (1.95, .10), (1.78, .22), (1.5, .345), (1.2, .43), (.95, .46)], white, cl); lathe("spin2", [(1.86, .165), (1.80, .205), (1.72, .25)], cop, cl)
    lathe("shaft", [(.95, .30), (.5, .30), (-1.0, .16), (-3.4, .16), (-3.5, .001)], st, cl); lathe("drum", [(.40, .50), (-.2, .50), (-.7, .47), (-1.42, .47), (-1.42, .20)], ti, cl); lathe("tdrum", [(-2.25, .18), (-2.25, .44), (-3.3, .38), (-3.3, .18)], hot, cl); lathe("tail", [(-3.35, .40), (-3.8, .30), (-4.4, .10), (-4.6, .001)], hot, cl)
    R = []; R.append((blade_row("fan", 1.18, .44, 1.40, 20, .42, (38, 64), fan, cl, .09, 0, .16, .18), 1.0))
    R += [(blade_row("lp%d" % i, .30 - i * .20, .50, .80 - i * .035, 46, .095, (35, 52), ti, cl, .1, i * .05), 1.0) for i in range(3)]
    R += [(blade_row("hp%d" % i, -.42 - i * .125, .47, .695 - i * .017, 56 + i * 4, .062, (35, 50), st, cl, .1, i * .04), 2.6) for i in range(8)]
    for i in range(8): blade_row("sv%d" % i, -.48 - i * .125, .475, .69 - i * .017, 60, .045, (-30, -30), ti, cl, .1, .02)
    blade_row("ogv", .30, .87, 1.41, 34, .22, (-12, -12), ti, cl, .09)
    R += [(blade_row("t%d" % i, -2.35 - i * .22, .44 - i * .012, .655 + i * .010, 64, .11, (-42, -58), hot, cl, .16, i * .03, .22), 2.6 if i < 2 else 1.0) for i in range(5)]
    for i in range(5): blade_row("tv%d" % i, -2.46 - i * .22, .43 - i * .012, .655 + i * .010, 44, .09, (40, 40), hot, cl, .16, .03, .2)
    S("comb_o", [(-1.50, .54), (-1.58, .60), (-2.0, .615), (-2.20, .56)], .012, hot); lathe("comb_i", [(-1.50, .40), (-1.60, .33), (-2.0, .33), (-2.20, .41)], hot, cl)
    for i in range(18):
        a = math.radians(i * 20 + 10)
        cyl("noz%d" % i, (-1.44, .47 * math.cos(a), .47 * math.sin(a)), (-1.56, .47 * math.cos(a), .47 * math.sin(a)), .028, cop, cl, 14)
    for i in range(24):                      # pipes and boxes on the core, as on the real thing
        r_ = random.Random(i); a = math.radians(r_.uniform(a0 + 12, a1 - 12)); x = r_.uniform(-1.3, .3); rr = .87 - .19 * clamp((-.0 - x) / 1.4); q = [(x, (rr + .03) * math.cos(a), (rr + .03) * math.sin(a)), (x - .3, (rr - .01) * math.cos(a + .05), (rr - .01) * math.sin(a + .05)), (x - .6, (rr - .06) * math.cos(a + .2), (rr - .06) * math.sin(a + .2))]; curve_tube("pipe%d" % i, q, .012 + .01 * r_.random(), (st, cop, dark)[i % 3], cl)
    J["rot"] = R; fm, fac = glow_mat("flame", (1.0, .25, .004), 2.3); N, L = nodes(fm); tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.9, 1.5, 1.5); cb = N.new("ShaderNodeCombineXYZ"); L.new(valnode(fm, "mv"), cb.inputs[0]); L.new(cb.outputs[0], mp.inputs["Location"]); L.new(tc.outputs["Object"], mp.inputs["Vector"]); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Detail"].default_value = 5; nz.inputs["Distortion"].default_value = 1.2; L.new(mp.outputs[0], nz.inputs["Vector"]); rmp = N.new("ShaderNodeValToRGB"); el = rmp.color_ramp.elements; el[0].position = .36; el[0].color = (.55, .035, .001, 1); el[1].position = .74; el[1].color = (3.2, 1.7, .55, 1); e2 = el.new(.55); e2.color = (1.5, .30, .008, 1); L.new(nz.outputs["Fac"], rmp.inputs["Fac"]); L.new(rmp.outputs["Color"], N[fm["em"]].inputs[0]); L.new(mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nz.outputs["Fac"], .30), 4.0, cl=True), valnode(fm, "amt", 1.0), cl=True), fac); J["flame"] = fm
    for k, r in enumerate((.39, .46, .53)): lathe("fl%d" % k, [(-1.56, r), (-1.75, r + .02 * (k - 1) * 2), (-2.05, r + .015 * (k - 1)), (-2.24, .47 + .03 * (k - 1))], fm, cl).visible_shadow = False
    J["glow"] = point_light("jglow", (-1.85, -.3, .15), 60, (1, .45, .15), cl, .12)
    J["cold"] = Pieces("jair", 900, cl, .021, (.03, .30, 1.0), 5, 1.1); J["hot"] = Pieces("jhot", 420, cl, .024, (1.0, .20, .004), 6, 1.9); g = np.random.RandomState(11); J["seed"] = g.rand(900, 4); J["seedh"] = g.rand(420, 4)
def engine_run(t, air=1.0, power=1.0, core_only=False):
    """air = how much air there is (1 = sea level, .25 = up high); power = how strongly it burns."""
    for o, k in J["rot"]: o.rotation_euler.x = t * (3.1 * k) * (.35 + .65 * power)
    setv(J["flame"], "amt", power); setv(J["flame"], "mv", t * 5.0); J["glow"].data.energy = 75 * power * (1 + .12 * math.sin(t * 41) + .08 * math.sin(t * 67))
    def band(x, by):      # inner and outer radius of the path at x
        if by: return (np.interp(x, [-2.6, -1.2, .3, 1.0, 2.0, 3.4], [1.05, .95, .90, .62, .40, .15]), np.interp(x, [-2.6, -1.2, .3, 1.3, 2.1, 2.5, 3.4], [1.40, 1.37, 1.38, 1.38, 1.44, 1.55, 1.95]))
        return (np.interp(x, [-2.2, -1.5, -.4, .3, .95, 2.0, 3.4], [.40, .48, .51, .52, .48, .20, .05]), np.interp(x, [-2.2, -1.5, -.4, .3, .95, 2.0, 3.4], [.56, .52, .68, .78, .84, .92, 1.1]))
    s = J["seed"]; n = int(900 * air); s = s[:n]; X = 3.4 - ((s[:, 0] + t * .42 * (.8 + .4 * s[:, 3])) % 1.0) * 5.9; by = s[:, 1] < .60; a = s[:, 2] * 2 * math.pi + np.where(X < 1.15, (1.15 - X) * .5, 0); P_ = []; scl = []
    r0, r1 = band(X, True); q0, q1 = band(X, False); u = (s[:, 3] * 7.13) % 1; r = np.where(by, r0 + (r1 - r0) * u, q0 + (q1 - q0) * u); vis = np.where(by, X > -2.5, X > -1.55); Y, Z = r * np.cos(a), r * np.sin(a); J["cold"].raw(np.stack([X, Y, Z], 1)[vis], scl=np.ones(int(vis.sum())))
    s = J["seedh"][:int(420 * air * min(1, power * 1.2))]; X = -1.55 - ((s[:, 0] + t * .62) % 1.0) * 5.2; r0 = np.interp(X, [-6.7, -4.4, -3.3, -2.25, -1.55], [.02, .12, .42, .44, .42]); r1 = np.interp(X, [-6.7, -3.9, -3.3, -2.3, -1.55], [.75, .56, .62, .63, .53]); r = r0 + (r1 - r0) * s[:, 3]; a = s[:, 2] * 2 * math.pi + X * .5; J["hot"].raw(np.stack([X, r * np.cos(a), r * np.sin(a)], 1), scl=np.clip(1.3 - (X + 1.55) / -9, .5, 1.3))
def build_real(cl):
    """The outside: the CC BY engine model, 3.6 m long, intake toward +x."""
    import planes; o = glb_mesh(A("glb", "engine.glb"), "engreal", cl); co = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3); lo, hi = co.min(0), co.max(0); ax = int(np.argmax(hi - lo)); M = Matrix.Translation(-V((lo + hi) / 2)); o.data.transform(M); k = 4.6 / (hi - lo)[ax]
    big = lambda s: np.ptp(np.delete(co[(s * (co[:, ax] - (lo + hi)[ax] / 2)) > (hi - lo)[ax] * .42], ax, 1), axis=0).max(); front = 1 if big(1) > big(-1) else -1
    R_ = {0: Matrix.Rotation(0 if front > 0 else math.pi, 4, "Z"), 1: Matrix.Rotation(-math.pi / 2 * front, 4, "Z"), 2: Matrix.Rotation(math.pi / 2 * front, 4, "Y")}[ax]; o.data.transform(Matrix.Scale(k, 4) @ R_); o.data.update(); J["real"] = o; return o
