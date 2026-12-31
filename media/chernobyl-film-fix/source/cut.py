# The hero picture: reactor building 4 cut open through the middle of the reactor. Metres; x = across, y = into the picture, z = the plant's own
# height marks (hall floor +35.5, room 305/2 +9, room 217/2 +6, pools below). Sizes and marks: ../FACTS.md.
from base import *
CT = {}
D = 21.0                                                    # depth of the slice
def merged(name, parts, mat, cl):
    """Many (verts, faces) pieces as one mesh."""
    v, f, n = [], [], 0
    for a, b in parts: v.append(a); f.append(b + n); n += len(a)
    v = np.concatenate(v); f = np.concatenate(f); me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, f.shape[1])); me.update(calc_edges=True); me.materials.append(mat); o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def bx(x0, x1, y0, y1, z0, z1): return (np.array([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float), np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]))
def tube(pts, r, seg=10):
    """A pipe along points."""
    P = np.array(pts, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; ref = np.array([0, 1, 0.0]) if abs(T[0][1]) < .9 else np.array([1.0, 0, 0]); a = np.linspace(0, 2 * np.pi, seg, endpoint=False); R = []
    for p, t in zip(P, T): u = np.cross(t, ref); u /= np.linalg.norm(u) + 1e-9; w = np.cross(t, u); R.append(p + r * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    n = len(P); i, j = np.meshgrid(np.arange(n - 1), np.arange(seg), indexing="ij"); q = np.stack([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j], -1).reshape(-1, 4); return np.concatenate(R), q
def bend(pts, n=6):
    """Rounds the corners of a polyline."""
    out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        a, b, c = map(np.array, (a, b, c)); r = min(np.linalg.norm(b - a), np.linalg.norm(c - b)) * .45; p, q = b + (a - b) / np.linalg.norm(a - b) * r, b + (c - b) / np.linalg.norm(c - b) * r; out += [tuple((1 - u) ** 2 * p + 2 * u * (1 - u) * b + u * u * q) for u in np.linspace(0, 1, n)]
    return out + [pts[-1]]
def half_disc(name, r, h, mat, cut, cl, seg=48, quad=None):
    """A thick half plate (the front half is cut away), centred, axis z."""
    bm = bmesh.new(); an = np.linspace(0, math.pi, seg + 1); top = [bm.verts.new((r * math.cos(a), r * math.sin(a), h / 2)) for a in an]; bot = [bm.verts.new((r * math.cos(a), r * math.sin(a), -h / 2)) for a in an]; bm.faces.new(top); bm.faces.new(bot[::-1])
    for i in range(seg): bm.faces.new((top[i], bot[i], bot[i + 1], top[i + 1]))
    f = bm.faces.new((top[-1], bot[-1], bot[0], top[0])); f.material_index = 1; bm.normal_update(); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.materials.append(cut); o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def slab(cl, x0, x1, z0, z1, mat, cut, y0=0.0, y1=D):
    if y0 == 0.0 and z1 - z0 > x1 - x0: y0 = -.03
    o = box("slab", ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mat, cl); o.data.materials.append(cut)
    for p in o.data.polygons:
        if p.normal.y < -.9: p.material_index = 1
    return o
def disc_hole(cl): pass
def cut_mat():
    """The cut face: pale fresh concrete with the ends of the steel bars showing."""
    m = pbr("cutc", "gravel_concrete_02", 2.2, (1.0, .93, .82)); N, L = nodes(m); b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord").outputs["Object"]; ge = N.new("ShaderNodeNewGeometry").outputs["Position"]; s = N.new("ShaderNodeSeparateXYZ"); L.new(ge, s.inputs[0]); fx = mth(N, L, "SUBTRACT", mth(N, L, "FRACT", mth(N, L, "MULTIPLY", s.outputs[0], 3.2)), .5); fz = mth(N, L, "SUBTRACT", mth(N, L, "FRACT", mth(N, L, "MULTIPLY", s.outputs[2], 3.2)), .5)
    d = mth(N, L, "SQRT", mth(N, L, "ADD", mth(N, L, "MULTIPLY", fx, fx), mth(N, L, "MULTIPLY", fz, fz))); k = mth(N, L, "MULTIPLY", mth(N, L, "LESS_THAN", d, .055), mth(N, L, "GREATER_THAN", noise_n(N, L, ge, .8, 3), .52)); src = b.inputs["Base Color"].links[0].from_socket; L.new(mixc(N, L, k, src, (.10, .05, .03)), b.inputs["Base Color"]); return m
def lit(cl, x, y, z, w=1.6, e=60, rgb=(1, .80, .52), strip=True, sz=.8):
    """A ceiling light: the visible tube and the light it gives."""
    if strip: o = box("strip", (x, y, z - .06), (w, .14, .06), CT["tube"], cl); o.visible_shadow = False; CT["strips"].append(o)
    l = area_light("rl", (x, y, z - .16), (x, y, z - 3), sz, e, rgb, cl); CT["lights"].append((l, e)); return l
def build_cut():
    b, p0, p1 = coll("CUTB"), coll("CUT0"), coll("CUT1"); CT["strips"], CT["lights"], CT["lava"] = [], [], []; CT["tube"] = emit("tubem", (1, .82, .55), 9.0)
    con = pbr("cc", "concrete_wall_008", 4.0, (.72, .69, .63)); con2 = pbr("cc2", "rough_concrete", 5.0, (.60, .58, .54)); flo = pbr("cf", "concrete_floor_worn_001", 4.0, (.62, .60, .55)); cut = cut_mat(); steel = pbr("cst", "metal_plate_02", 1.6, (.62, .66, .66)); rust = pbr("crs", "rusty_metal_02", 1.6, (.85, .78, .72)); pnt = pbr("cpn", "rusty_painted_metal", 2.4, (.60, .72, .62)); pip = flat("cpipe", (.50, .53, .53), .34, .85); blk = flat("cgr", (.020, .021, .024), .42); earth = pbr("cea", "excavated_soil_wall", 7, (.55, .47, .40)); grn = flat("cgn", (.10, .22, .19), .4, .2); yel = flat("cyl", (.62, .40, .05), .45, .2)
    [quick(m, q) for m, q in ((con, (.36, .34, .30)), (con2, (.28, .27, .25)), (flo, (.28, .27, .24)), (cut, (.40, .36, .30)), (steel, (.3, .3, .3)), (rust, (.18, .11, .07)), (pnt, (.25, .28, .24)), (earth, (.10, .075, .055)))]
    S = lambda *a, cl=b, m=con, **k: slab(cl, *a, m, cut, **k)
    # ---- what stands before and after: foundation, lower floors, shaft walls
    S(-38, 38, -7.5, -5.0, m=con2); S(-38, 38, -.9, -.3, m=flo); S(-38, -13, 2.4, 2.9, m=flo); S(-10.8, 10.8, 2.5, 2.9, m=flo); S(13, 38, 2.4, 2.9, m=flo); S(-38, 38, 5.6, 6.0, m=flo)
    S(-38, -13, 8.6, 9.0, m=flo); S(-10.8, -6.2, 8.5, 9.0, m=flo); S(-5.2, 4.6, 8.5, 9.0, m=flo); S(5.6, 10.8, 8.5, 9.0, m=flo); S(13, 26.2, 8.6, 9.0, m=flo); S(27.0, 38, 8.6, 9.0, m=flo)       # two gaps over the valves, one cable hole
    for sx in (-1, 1):
        a, c_ = sorted((sx * 10.8, sx * 13.0))
        if sx < 0: S(a, c_, -5, 35.5)
        else: S(a, c_, -5, 9.0); S(a, c_, 11.4, 35.5); S(a, c_, 9.0, 11.4, y0=7); S(a, c_, 9.0, 11.4, y0=0, y1=2.2, cl=p0); CT["plug"] = S(a, c_, 9.0, 11.4, y0=2.2, y1=7, cl=p0)     # the 2 m wall the lava went through
        a, c_ = sorted((sx * 36.6, sx * 38.0)); S(a, c_, -5, 41); a, c_ = sorted((sx * 24.6, sx * 25.4)); S(a, c_, 14, 30); S(*sorted((sx * 13, sx * 38)), 13.4, 14.0, m=flo); S(*sorted((sx * 13, sx * 38)), 29.6, 30.2, m=flo); S(*sorted((sx * 27, sx * 38)), 40.4, 41.2, m=con2)
        S(*sorted((sx * 19.4, sx * 20.0)), 9.0, 13.4, y0=(9 if sx > 0 else 0)); S(*sorted((sx * 30.5, sx * 31.1)), 6.0, 13.4, y0=(0 if sx < 0 else 0)); S(*sorted((sx * 22, sx * 22.6)), -.3, 5.6)
    S(-38, 38, -5, 41, y0=D, y1=D + .8); [S(x, x + .7, -.3, 5.6, y0=3 + 5 * i, y1=3.8 + 5 * i) for x in (-6.5, 0, 6) for i in range(4)]
    # earth and the miners' tunnel under the foundation
    o = slab(b, -260, 260, -60, -11.6, earth, earth); S_ = lambda *a: slab(b, *a, earth, earth); S_(-260, -38, -11.6, 0); S_(38, 260, -11.6, 0); S_(-38, -9, -11.6, -7.5); S_(22, 38, -11.6, -7.5); box("gr", (0, 1021, -.05), (2600, 2000, .1), earth, b)
    CT["ground"] = o
    # ---- pools: dark water on two floors, with the steam pipes that end under water
    wm = bpy.data.materials.new("pool"); wm.use_nodes = True; N, L = nodes(wm); q = N["Principled BSDF"]; q.inputs["Base Color"].default_value = (.010, .055, .060, 1); q.inputs["Roughness"].default_value = .28; q.inputs["Specular IOR Level"].default_value = .12; q.inputs["Alpha"].default_value = .86; bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .25; nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 1.4; tc = N.new("ShaderNodeTexCoord"); L.new(tc.outputs["Object"], nz.inputs["Vector"]); L.new(valnode(wm, "t"), nz.inputs["W"]); L.new(nz.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs[0], q.inputs["Normal"]); CT["wm"] = wm
    CT["water"] = []
    for x0, x1, z0, h in ((-10.8, 10.8, 2.9, 1.25), (-21.9, -13, 2.9, 1.25), (13, 21.9, 2.9, 1.25), (-10.8, 10.8, -.3, 1.25), (-21.9, -13, -.3, 1.25), (13, 21.9, -.3, 1.25)): o = box("water", ((x0 + x1) / 2, D / 2 + .02, z0 + h / 2), (x1 - x0 - .02, D - .04, h), wm, b); o.data.transform(Matrix.Translation((0, 0, h / 2))); o.location.z -= h / 2; CT["water"].append(o)
    T = [tube([(x, y, 8.4 if abs(x) < 10 else 7.2), (x, y, .35)], .16, 10) for x in np.arange(-20.5, 21, 1.9) if abs(abs(x) - 11.9) > 1.4 for y in (1.6, 4.6, 7.6, 10.6, 14)]; merged("vent", T, pip, b)
    T = [tube([(-21 + 0 * k, 1.2 + k * 1.4, 7.9), (21, 1.2 + k * 1.4, 7.9)], .34, 16) for k in range(5)]; merged("sdc", T, rust, b)
    for x in (-5.7, 5.1): [cyl("valve", (x, y, 8.0), (x, y, 9.35), .5, pnt, b, 24) for y in (2.0, 5.5, 9)]; [cyl("vfl", (x, y, 9.0), (x, y, 9.12), .72, rust, b, 24) for y in (2.0, 5.5, 9)]
    # ---- side rooms: main pumps, headers, pipes
    for sx in (-1, 1):
        for k, y in enumerate((4.5, 11, 17)):
            x = sx * 18.6; cyl("mcp", (x, y, 14), (x, y, 16.6), 1.55, grn, b, 40); cyl("mcp2", (x, y, 16.6), (x, y, 17.2), 1.9, steel, b, 40); cyl("mcp3", (x, y, 17.2), (x, y, 22.6), 1.05, grn, b, 40); cyl("mcp4", (x, y, 22.6), (x, y, 23.4), 1.25, steel, b, 40); [cyl("rib", (x, y, z), (x, y, z + .08), 1.12, steel, b, 40) for z in np.arange(17.8, 22.4, .5)]; merged("bigp", [tube(bend([(x + sx * 1.4, y, 15.2), (sx * 23.2, y, 15.2), (sx * 23.2, y, 28)]), .42, 20), tube(bend([(x - sx * 1.4, y, 15.6), (sx * 14.6, y, 15.6), (sx * 14.6, y, 27)]), .42, 20)], pip, b)
        merged("hdr", [tube([(sx * 23.2, .6, 27.6), (sx * 23.2, D - .5, 27.6)], .62, 24), tube([(sx * 14.6, .6, 26.8), (sx * 14.6, D - .5, 26.8)], .62, 24)], steel, b)
        merged("runs", [tube([(sx * 13.4, y, z), (sx * 36.4, y, z)], r, 14) for y, z, r in ((D - 1.2, 12.6, .22), (D - 1.9, 12.7, .15), (D - 1.0, 5.0, .2), (D - 1.0, 28.8, .25), (D - 1.8, 28.9, .16))], rust, b)
        [box("cab", (sx * (26.6 + i * 1.15), D - 1.2, 15.1), (1.05, .8, 2.2), pnt, b, .03) for i in range(8)]; [box("cabd", (sx * (26.6 + i * 1.15), D - 1.62, 15.5), (.5, .03, .5), steel, b) for i in range(8)]
        [box("tank", (0, 0, 0), (.01, .01, .01), steel, b) for _ in range(0)]; [cyl("tank", (sx * (28.4 + i * 3.4), 13, 9.0), (sx * (28.4 + i * 3.4), 13, 12.2), 1.2, steel, b, 32) for i in range(2)]
        # stairs in the outer bay
        for f in range(8): z0 = 14 + f * 1.95; [box("st", (sx * (33.0 + (k if f % 2 else 10 - k) * .3), 6.5 + (f % 2) * 1.3, z0 + k * .177), (.3, 1.2, .05), steel, b) for k in range(11)]
        rail(b, sx * 13.2, sx * 24.4, 9.6, 14.0, yel); rail(b, sx * 25.6, sx * 36.4, 1.2, 14.0, yel)
        # drum rooms beside the hall
        S(*sorted((sx * 13, sx * 27)), 42.6, 43.4, m=con2); S(*sorted((sx * 26.2, sx * 27)), 30, 43)
        for y in (0,):
            for x, z in ((17.4, 36), (22.6, 36)): cyl("drum", (sx * x, .25, z), (sx * x, D - .5, z), 1.35, steel, b, 48); [cyl("drb", (sx * x, yy, z), (sx * x, yy + .12, z), 1.42, rust, b, 48) for yy in np.arange(1.5, 20, 3.2)]; cyl("dri", (sx * x, .2, z), (sx * x, .26, z), 1.22, flat("dk", (.02, .03, .035), .2), b, 48); [box("sad", (sx * x, yy, 33.2), (2.6, .5, 3.4), con2, b) for yy in (3, 9, 15)]
    # ---- the hall
    for cl in (p0,):
        S(-13.8, -13, 43.4, 66, cl=cl, m=con2); S(13, 13.8, 43.4, 66, cl=cl, m=con2); S(-14.2, 14.2, 66, 66.9, cl=cl, m=con2); S(-13.8, 13.8, 35.5, 66, cl=cl, y0=D, y1=D + .7, m=pbr("hallw", "concrete_layers_02", 7, (.78, .78, .74)))
        S(-10.8, -9.0, 35.0, 35.6, cl=cl, m=flo); S(9, 10.8, 35.0, 35.6, cl=cl, m=flo); ring = [(-13, 0), (13, 0)]; truss(cl, steel); crane(cl, yel, steel, rust)
    S(-13, -10.8, 35.0, 35.6, m=flo); S(10.8, 13, 35.0, 35.6, m=flo)
    # ---- the reactor (before)
    Xs = np.arange(-6.75, 6.76, .25); col, ch, cap = [], [], []
    for iy in range(28):
        y = .13 + iy * .25
        for x in Xs:
            r = math.hypot(x, y)
            if r < 6.95: col.append(bx(x - .121, x + .121, y - .121, y + .121, 16.4, 24.4)) if (iy < 3 or r > 6.4) else None
            if r < 5.95: ch.append(tube([(x, y, 24.4), (x, y, 26.8)], .057, 8)) if iy < 14 else None; cap.append(bx(x - .115, x + .115, y - .115, y + .115, 35.50, 35.62 + .05 * ((int(x * 4) + iy) % 2)))
            if r < 5.95 and iy == 0: ch.append(tube([(x, .0, 16.6), (x, .0, 24.2)], .050, 8))
    merged("graphite", col, blk, p0); merged("chan", ch, pip, p0)
    cm = flat("capm", (.30, .31, .30), .4, .4); N, L = nodes(cm); g_ = N.new("ShaderNodeNewGeometry"); wn = N.new("ShaderNodeTexWhiteNoise"); L.new(g_.outputs["Random Per Island"], wn.inputs["Vector"]); L.new(ramp(N, L, g_.outputs["Random Per Island"], [(.0, (.32, .33, .32)), (.72, (.40, .40, .38)), (.80, (.55, .13, .08)), (.88, (.10, .30, .24)), (.95, (.62, .50, .12))]), N["Principled BSDF"].inputs["Base Color"]); N["Principled BSDF"].inputs["Metallic"].default_value = .25; merged("caps", cap, cm, p0)
    half = math.pi; CT["core"] = core_glow(p0)
    bp_ = []
    for sx in (-1, 1):
        for i in range(34):
            y = .3 + (i % 17) * .5; x = sx * (.4 + (i // 17) * 2.8 + (i % 3) * .5); zt = 31.0 + (i // 17) * 1.2 + (i % 4) * .28; bp_.append(tube(bend([(x, y, 29.9), (x, y, zt), (sx * 14.6, y + .2, zt), (sx * (17.4 if i % 2 else 22.6), y + .4, 34.7)]), .060, 10))
            zt2 = 12.9 - (i % 5) * .30; bp_.append(tube(bend([(x, y, 14.3), (x, y, zt2), (sx * 10.6, y, zt2)]), .055, 8))
    merged("steamp", bp_, pip, p0); CT["E0"] = half_disc("E0", 8.5, 3.0, steel, cut, p0); CT["E0"].location = (0, 0, 28.3); o = half_disc("OR0", 7.3, 2.0, steel, cut, p0); o.location = (0, 0, 15.3); cross(p0, rust, 9.0, 14.3)
    for sx in (-1, 1): S(*sorted((sx * 8.8, sx * 10.75)), 14.3, 30.0, cl=p0, m=steel); box("ledge", (sx * 9.8, D / 2, 14.0), (2.0, D, .5), con, p0)
    return b, p0, p1, dict(con=con, con2=con2, flo=flo, cut=cut, steel=steel, rust=rust, pnt=pnt, pip=pip, blk=blk, yel=yel, earth=earth)
def rail(cl, x0, x1, y, z, mat):
    x0, x1 = sorted((x0, x1)); merged("rail", [tube([(x0, y, z + h), (x1, y, z + h)], .03, 6) for h in (.55, 1.05)] + [tube([(x, y, z), (x, y, z + 1.05)], .03, 6) for x in np.arange(x0, x1 + .1, 1.4)], mat, cl)
def cross(cl, mat, z0, z1): box("crossa", (0, 4.0, (z0 + z1) / 2), (.10, 8, z1 - z0), mat, cl); box("crossb", (0, 3.0, (z0 + z1) / 2), (13, .10, z1 - z0), mat, cl); [box("crf", (x, 2.9, (z0 + z1) / 2), (.08, .3, z1 - z0), mat, cl) for x in np.arange(-6, 6.1, 1.5)]
def core_glow(cl):
    m, fac = glow_mat("coreg", (1, .30, .05), 5); N, L = nodes(m); v = valnode(m, "amt"); L.new(v, fac); o = box("coreglow", (0, .02, 20.4), (11.6, .01, 7.4), m, cl); o.visible_shadow = False; return m
def truss(cl, mat):
    P = []
    for y in (3, 8, 13, 18):
        P += [tube([(-13, y, 65.6), (13, y, 65.6)], .13, 8), tube([(-13, y, 63.2), (13, y, 63.2)], .13, 8)]; xs = np.linspace(-13, 13, 14); P += [tube([(a, y, 63.2 if i % 2 else 65.6), (b, y, 65.6 if i % 2 else 63.2)], .07, 6) for i, (a, b) in enumerate(zip(xs, xs[1:]))]
    merged("truss", P, mat, cl); merged("cols", [bx(x - .35, x + .35, D - .5, D, 35.6, 66) for x in np.arange(-12, 12.1, 4)], mat, cl)
def crane(cl, yel, steel, rust):
    """The refuelling machine on its bridge over the reactor top."""
    y = 11.0; box("br1", (0, y - 1.6, 52.2), (25.6, .8, 1.5), yel, cl, .04); box("br2", (0, y + 1.6, 52.2), (25.6, .8, 1.5), yel, cl, .04); [box("rl", (sx * 12.5, D / 2, 51.1), (.5, D, .5), steel, cl) for sx in (-1, 1)]; [box("csl", (sx * 12.8, D / 2, 50.4), (.9, D, .9), steel, cl) for sx in (-1, 1)]
    x = -4.2; box("trol", (x, y, 53.4), (5, 4.4, 1.0), rust, cl, .05); cyl("cask", (x, y, 38.2), (x, y, 52.4), 1.25, steel, cl, 48); cyl("cask2", (x, y, 53.9), (x, y, 60.5), .85, steel, cl, 48); cyl("snout", (x, y, 36.1), (x, y, 38.3), .55, rust, cl, 32); [cyl("cr", (x, y, z), (x, y, z + .22), 1.38, yel, cl, 48) for z in (39, 43, 47, 51)]; [cyl("cr2", (x, y, z), (x, y, z + .18), .95, yel, cl, 48) for z in (56, 59)]
    merged("lad", [tube([(x + 1.6, y - .8 + d, 38), (x + 1.6, y - .8 + d, 60)], .035, 6) for d in (0, .5)] + [tube([(x + 1.6, y - .8, z), (x + 1.6, y - .3, z)], .02, 5) for z in np.arange(38, 60, .35)], yel, cl)
