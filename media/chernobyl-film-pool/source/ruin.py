# The same cutaway after the explosion: lid on edge, empty shaft, broken bottom plate, lava path, steel roof of 1986, people, tunnel.
from cut import *
import cut as CU
def rock(name, mat, cl, seed=1, sub=3, flat_=False):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0); o_ = V((seed * 3.1, seed * 1.7, seed))
    for v in bm.verts: q = v.co.normalized(); v.co = q * (1 + .45 * noise.noise(q * 1.5 + o_) + .18 * noise.noise(q * 4 + o_)); v.co.x *= 1.25; v.co.z *= .8
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); [setattr(p, "use_smooth", False) for p in me.polygons]; me.materials.append(mat); o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def strew(nm, src, n, f, s0, s1, sd, cl):
    g = random.Random(sd); I = Inst(nm, src, n, cl); P, R, S = [], [], []
    for _ in range(n): s = s0 * (s1 / s0) ** (g.random() ** 1.7); P.append(f(g, s)); R.append((g.random() * 6.28, g.random() * 6.28, g.random() * 6.28)); S.append((s, s * g.uniform(.7, 1), s * g.uniform(.6, 1)))
    I.rest = (P, R, S); I.set(P, R, S); return I
def broken(name, mat, cl, seed):
    """A lump of broken concrete or stone for close shots: flat broken sides, worn edges, a rough grain."""
    g = random.Random(seed * 77); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0); o_ = V((seed * 3.1, seed * 1.7, seed)); C = []
    for _ in range(17): n = V((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(); C.append((n, g.uniform(.62, 1.02)))
    for v in bm.verts:
        q = v.co.normalized(); a = [d / max(1e-3, q.dot(n)) for n, d in C if q.dot(n) > .15] + [1.28]; r = -math.log(sum(math.exp(-26 * x) for x in a)) / 26
        v.co = q * (r + .10 * noise.noise(q * 2.2 + o_) + .055 * noise.noise(q * 6 + o_) + .030 * noise.noise(q * 14 + o_) + .016 * noise.noise(q * 31 + o_)); v.co.x *= 1.25; v.co.z *= .85
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); [setattr(p, "use_smooth", True) for p in me.polygons]; me.materials.append(mat); o = bpy.data.objects.new(name, me); cl.objects.link(o); return o
def lie(I, *on, down=60.0):
    """Loose stones lie where they would: on the heap or the floor under them, half sunk in, and wholly behind the cut (y = 0), never hanging in front of it."""
    from mathutils.bvhtree import BVHTree
    T = []
    for o in on:
        me = o.data; M_ = o.matrix_basis; T.append(BVHTree.FromPolygons([M_ @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons]))
    P, R, S = I.rest
    for k, (p, s) in enumerate(zip(P, S)):
        p = V(p); p.y = max(p.y, 1.7 * max(s)); h = [q[0].z for q in (t.ray_cast(V((p.x, p.y, p.z + 3)), V((0, 0, -1)), down) for t in T) if q[0]]
        if h: p.z = max(h) + .30 * min(s)
        P[k] = tuple(p)
    I.set(P, R, S)
def run_mat():
    """Lava that comes: 'prog' = how far it has run (0..1 along its road); hot at the front, cooling behind; 'cold' 1 = all of it black."""
    m = lava_mat("runlava"); N, L = nodes(m); out = N["Material Output"].inputs["Surface"]; full = out.links[0].from_socket; at = N.new("ShaderNodeAttribute"); at.attribute_name = "u"; pr = valnode(m, "prog", 1.0); cold = valnode(m, "cold", 1.0); tc = N.new("ShaderNodeTexCoord").outputs["Object"]; n = noise_n(N, L, tc, .9, 5); nf = noise_n(N, L, tc, 3.5, 6, .6); u = mth(N, L, "ADD", at.outputs["Fac"], mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", n, .5), .05)); d = mth(N, L, "SUBTRACT", pr, u)
    hot = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", 1.0, mth(N, L, "MULTIPLY", d, 2.2), cl=True), mth(N, L, "SUBTRACT", 1.0, cold)); g = mth(N, L, "MULTIPLY", hot, mth(N, L, "ADD", .20, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", nf, .40), 4.2), cl=True), cl=True)
    em = N.new("ShaderNodeEmission"); L.new(ramp(N, L, g, [(0, (0, 0, 0)), (.25, (.45, .015, 0)), (.6, (1, .11, .006)), (.9, (1, .32, .03)), (1, (1, .52, .10))]), em.inputs[0]); L.new(mth(N, L, "MULTIPLY", g, 3.0), em.inputs[1]); ad = N.new("ShaderNodeAddShader"); L.new(full, ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1]); tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(mth(N, L, "GREATER_THAN", d, 0.0), mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(ad.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out); m.cycles.emission_sampling = "NONE"; return m
def lava_run(name, pts, u0, u1, mat, cl, seed=0, ns=None):
    """Lava along a road: pts = (x, y, z, half width across the picture's depth, height); u runs u0 -> u1 on the way (for run_mat)."""
    P = np.array(pts, float); L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1))]; ns = ns or max(12, int(L_[-1] / .10)); s = np.linspace(0, L_[-1], ns); Q = np.stack([np.interp(s, L_, P[:, k]) for k in range(5)], 1); seg = 30; vs = []
    for i in range(ns):
        x, y, z, w, h = Q[i]; t = Q[min(i + 1, ns - 1), :3] - Q[max(i - 1, 0), :3]; t /= np.linalg.norm(t) + 1e-9; end = min(1, (min(i, ns - 1 - i) + .6) / 7) ** .5
        for j in range(seg):
            a = 2 * math.pi * j / seg; c, q = math.cos(a), math.sin(a); k = 1 + .30 * noise.noise(V((s[i] * .7, c * 1.4 + seed, q * 1.4))) + .13 * noise.noise(V((s[i] * 2.3, c * 3 + seed, q * 3))) + .05 * noise.noise(V((s[i] * 7, c * 7, q * 7 + seed)))
            if abs(t[2]) < .6: vs.append((x, y + w * c * k * end, z + max(-.05, h * q * k * end * (1.0 if q > 0 else .1))))
            else: vs.append((x + h * c * k, y + w * q * k, z))
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(ns - 1) for j in range(seg)] + [tuple(range(seg))[::-1], tuple((ns - 1) * seg + j for j in range(seg))]
    o = mesh_obj(name, vs, f, mat, cl); me = o.data; [setattr(p, "use_smooth", True) for p in me.polygons]; at = me.attributes.new("u", "FLOAT", "POINT"); at.data.foreach_set("value", np.repeat(u0 + (u1 - u0) * s / L_[-1], seg).astype(np.float32)); return o
def build_ruin(M):
    c = coll("CUT1"); c2, c3 = coll("CUT2"), coll("CUT3"); g = random.Random(8); rl = CT["run"] = run_mat(); con, con2, steel, rust, blk, cut = (M[k] for k in ("con", "con2", "steel", "rust", "blk", "cut"))
    sand = pbr("csand", "gravelly_sand", 2.2, (.72, .62, .50)); quick(sand, (.30, .25, .19)); r1, r2, r3 = broken("rk1", con2, c, 1), broken("rk2", cut, c, 2), broken("rk3", blk, c, 3)
    # the bottom plate, pushed four metres down, one quarter gone; the lid on its edge
    o = half_disc("OR1", 7.3, 2.0, steel, cut, c); o.location = (-.6, 0, 11.35); o.rotation_euler = (0, math.radians(4), 0); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(3.1, 0, 0), plane_no=(1, .25, .12), clear_outer=True); bm.to_mesh(o.data); bm.free()
    e = CT["E1"] = half_disc("E1", 8.5, 3.0, steel, cut, c, 72); e.location = (1.4, 0, 30.3); e.rotation_euler = (0, math.radians(75), 0)
    P = []                                                                                 # broken fuel pipes hang from the lid ("Elena's hair")
    for i in range(330): r, a = 8.1 * math.sqrt(g.random()), g.random() * math.pi; x, y = r * math.cos(a), r * math.sin(a); l = g.uniform(.8, 5.5); dx, dy = g.gauss(0, .6), g.gauss(0, .5); P.append(tube([(x, y, -1.5), (x + dx * .15, y + dy * .1, -1.5 - l * .4), (x + dx * .5 + .35 * l * .4, y + dy * .5, -1.5 - l * .75), (x + dx + .9 * l * .5, y + dy, -1.5 - l)], .06, 7))
    for i in range(300): r, a = 8.1 * math.sqrt(g.random()), g.random() * math.pi; x, y = r * math.cos(a), r * math.sin(a); l = g.uniform(.5, 4.5); P.append(tube([(x, y, 1.5), (x + g.gauss(0, .1), y, 1.5 + l * .5), (x + g.gauss(.5, .5), y + g.gauss(0, .4), 1.5 + l)], .06, 7))
    o = merged("hair", P, M["pip"], c); o.parent = e
    P = []
    for sx in (-1, 1):
        for i in range(60): y = .3 + g.random() * 14; z = 31 + g.random() * 2.6; x1 = sx * g.uniform(3.5, 9.5); P.append(tube([(sx * 14.6, y, z), (x1 + sx, y + .1, z + g.gauss(0, .2)), (x1, y + g.gauss(0, .5), z - g.uniform(.2, 2.2)), (x1 - sx * g.uniform(0, 1), y + g.gauss(0, .5), z - g.uniform(1.5, 4.5))], .06, 8)); P.append(tube(bend([(sx * 14.6, y, z), (sx * (17.4 if i % 2 else 22.6), y, 34.7)]), .06, 8))
    merged("torn", P, M["pip"], c)
    for sx in (-1, 1): S = slab(c, *sorted((sx * 8.8, sx * 10.75)), 14.3, 30.0, steel, cut); box("ledge", (sx * 9.8, D / 2, 14.0), (2.0, D, .5), con, c)
    # heaps: in room 305/2, on the ledge, in the hall, in the side rooms
    def heap(name, x0, x1, z, h, mat, y1=9.0, sd=0, pk=.5):
        nx, ny = 90, 40; vs = [(x0 + (x1 - x0) * i / nx, y1 * j / ny, z + max(-.05, h * (max(0, math.sin(math.pi * (i / nx) ** (math.log(.5) / math.log(pk)))) ** .7) * (.55 + .45 * j / ny) * (1 + .5 * noise.noise(V((i * .11 + sd, j * .13, 0))) + .22 * noise.noise(V((i * .37 + sd, j * .4, 2)))))) for j in range(ny + 1) for i in range(nx + 1)]; f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]; b = len(vs); vs += [(x0 + (x1 - x0) * i / nx, 0, z) for i in range(nx + 1)]; f += [(b + i, b + i + 1, i + 1, i) for i in range(nx)]; return mesh_obj(name, vs, f, mat, c)
    H5 = heap("h305", -10.8, 10.8, 9.0, 1.5, sand, sd=1, pk=.62); HL = heap("hhl", -13, -4.5, 35.5, 3.4, sand, 14, 3, .35); HR = heap("hhr", 6, 13, 35.5, 2.6, sand, 14, 5, .7); HS = heap("hsl", -24, -13.2, 33.2 - 3, 1.8, con2, 9, 7)
    B1 = strew("rb1", r1, 420, lambda g, s: (g.uniform(-10.5, 10.5), g.uniform(.1, 8), 9.2 + g.random() ** 2 * 1.6), .08, .6, 1, c); B2 = strew("rb2", r3, 260, lambda g, s: (g.uniform(-9, 9), g.uniform(.1, 7), 9.8 + g.random() * .9), .08, .32, 2, c); lie(B1, H5); lie(B2, H5)
    B3 = strew("rb3", r2, 420, lambda g, s: ((lambda x: (x, g.uniform(.1, 12), 35.6 + 2.6 * math.exp(-((abs(x) - 9) / 3.0) ** 2) * g.uniform(.6, 1.1)))(g.choice([g.uniform(-13, -4.8), g.uniform(6.5, 13)]))), .15, 1.1, 3, c); B4 = strew("rb4", r1, 160, lambda g, s: (g.choice([g.uniform(-24, -13.5), g.uniform(14, 24)]), g.uniform(.2, 10), 30.5 + g.random()), .12, .7, 4, c); lie(B3, HL, HR); lie(B4, HS, *[o for o in coll("CUTB").objects if o.type == "MESH" and o.parent is None])
    # the hall: broken stumps of wall, the steel roof built in 1986
    for sx, hs in ((-1, (47.0, 44.4)), (1, (45.6, 49.2))):
        x0 = sx * 13.0; vs, f = [], []
        for j in range(22): y = D * j / 21; zt = hs[0] + (hs[1] - hs[0]) * j / 21 + 1.8 * noise.noise(V((j * .6, sx * 3, 1))); vs += [(x0, y, 43.4), (x0, y, zt), (x0 + sx * .8, y, zt - .3 * abs(noise.noise(V((j, 2, sx))))), (x0 + sx * .8, y, 43.4)]
        for j in range(21): a = j * 4; f += [(a + k, a + (k + 1) % 4, a + 4 + (k + 1) % 4, a + 4 + k) for k in range(4)]
        f.append((0, 1, 2, 3)); o = mesh_obj("stump", vs, f, con2, c); o.data.materials.append(cut); o.data.polygons[-1].material_index = 1
    roof = pbr("croof", "rusty_painted_metal", 3.0, (.55, .60, .62)); P = [tube([(x, -.2, 58.4 - abs(x) * .16), (x, D, 58.4 - abs(x) * .16)], .60, 20) for x in np.arange(-14.4, 14.5, 1.32)]; [merged("tube%02d" % i, [p], roof, c2) for i, p in enumerate(P)]; box("bm1", (-14.6, D / 2, 54.6), (1.4, D, 3.0), roof, c2); box("bm2", (14.6, D / 2, 54.6), (1.4, D, 3.0), roof, c2)
    for sx in (-1, 1): merged("props", [tube([(sx * 14.6, y, 43.4), (sx * 14.6, y, 53.2)], .4, 14) for y in (1.5, 8, 15)], roof, c2); o = box("side", (0, 0, 0), (17, D, .35), roof, c2); o.location = (sx * 21.6, D / 2, 49.2); o.rotation_euler = (0, sx * math.radians(38), 0)
    box("bk", (0, D + .3, 47), (28, .4, 24), roof, c2)
    # the lava's road.  u: 0 .. 0.30 in 305/2, .30-.42 wall, .42-.70 corridor, .70-.80 the hole, .80-1 room 217
    R = CT["roads"] = []
    R += [lava_run("l305", [(-7.5, 3.4, 9.0, 1.9, .7), (-2, 3.7, 9.05, 2.4, 1.15), (4, 3.8, 9.05, 2.4, 1.25), (9.6, 4.0, 9.0, 2.1, 1.0), (10.9, 4.2, 9.0, 1.8, 1.3)], 0, .30, rl, c, 1), lava_run("lwall", [(10.6, 4.0, 9.0, 2.0, 1.45), (12, 4.2, 9.0, 1.9, 1.3), (13.5, 4.0, 9.0, 2.2, 1.0)], .29, .42, rl, c, 2), lava_run("lcor", [(13.2, 3.9, 9.0, 2.1, .85), (17, 3.7, 9.0, 2.2, .62), (20, 3.5, 9.0, 1.9, .55), (24, 3.0, 9.0, 1.6, .48), (26.7, 2.8, 9.0, 1.1, .42)], .41, .71, rl, c, 3), lava_run("lfall", [(26.6, 2.6, 9.25, .42, .34), (26.6, 2.6, 8.2, .30, .26), (26.62, 2.6, 7.0, .36, .32)], .70, .80, rl, c, 4)]
    ft = CT["foot"] = npz("foot", "cfoot", rl, c, Matrix.Translation((26.6, 2.9, 5.98)) @ Matrix.Diagonal((1.25, 1.25, 1.05, 1))); zz = np.empty(len(ft.data.vertices) * 3, np.float32); ft.data.vertices.foreach_get("co", zz); zz = zz.reshape(-1, 3); a = ft.data.attributes.new("u", "FLOAT", "POINT"); a.data.foreach_set("value", (.80 + .10 * (1 - np.clip(zz[:, 2] / 2.4, 0, 1)) + .07 * np.clip(np.hypot(zz[:, 0], zz[:, 1]) / 1.6, 0, 1)).astype(np.float32)); R.append(ft); R.append(lava_run("l217", [(26, 2.4, 6.0, 1.6, .22), (24.2, 2.2, 6.0, 1.2, .16), (22.8, 2.0, 6.0, .7, .10)], .92, 1.0, rl, c, 5))
    for i, x in enumerate((-5.7, 5.1)):                                                    # two more ways down, through the steam valves into the pools
        R += [lava_run("lv%d" % i, [(x, 2.2, 9.2, .42, .42), (x, 2.2, 7.2, .34, .34), (x, 2.2, 6.1, .5, .5)], .30, .46, rl, c, 6 + i), lava_run("lp%d" % i, [(x - 2.6, 2.3, 6.0, 1.3, .3), (x, 2.3, 6.0, 1.9, .8), (x + 2.4, 2.4, 6.0, 1.2, .28)], .44, .60, rl, c, 8 + i), lava_run("lq%d" % i, [(x - 1.6, 2.0, 2.9, 1.0, .4), (x, 2.0, 2.9, 1.5, 1.35), (x + 1.7, 2.1, 2.9, .9, .35)], .62, .76, rl, c, 10 + i)]
    # the piles in the pools GROW from their middle (the wipe of run_mat cut them with a straight edge): own copy of the material, never see-through
    CT["runq"] = q_ = rl.copy(); q_.name = "runlavaq"; [q_.node_tree.links.remove(l) for l in list(q_.node_tree.links) if l.to_node.type == "MIX_SHADER" and l.to_socket == l.to_node.inputs[0] and l.to_node.outputs[0].links[0].to_node.type == "OUTPUT_MATERIAL"]
    for n_ in q_.node_tree.nodes:
        if n_.type == "MIX_SHADER" and n_.outputs[0].links and n_.outputs[0].links[0].to_node.type == "OUTPUT_MATERIAL": n_.inputs[0].default_value = 1
    CT["lq"] = [(o, V((x, 2.0, 2.9))) for x, o in zip((-5.7, 5.1), [o for o in R if o.name.startswith("lq")])]; [o.data.materials.__setitem__(0, q_) for o, _ in CT["lq"]]
    # what falls into the pools: a thin stream under each hole, own copy of the material so that it can run on its own clock
    CT["runs"] = z_ = rl.copy(); z_.name = "runlavas"; N_, L_ = z_.node_tree.nodes, z_.node_tree.links; mp = N_.new("ShaderNodeMapping"); mp.name = "flow"; l_ = [l for l in L_ if l.from_node.type == "TEX_COORD" and l.from_socket.name == "Object"]; fs, ts = l_[0].from_socket, [l.to_socket for l in l_]; [L_.new(mp.outputs[0], q) for q in ts]; L_.new(fs, mp.inputs[0]); CT["ls"] = [(lava_run("ls%d" % i, [(x, 2.0, 6.1, .30, .30), (x + .03, 2.0, 5.2, .20, .20), (x - .02, 2.0, 4.2, .16, .16), (x, 2.0, 2.95, .20, .20)], 0, .12, z_, c, 20 + i), V((x, 2.0, 0))) for i, x in enumerate((-5.7, 5.1))]
    CT["glow"] = [point_light("lg%d" % i, p, 0, (1, .32, .06), c, .6) for i, p in enumerate(((0, .8, 11.0), (12, 1.5, 10.6), (19, 1.0, 10.2), (26.4, .8, 7.4), (-5.5, .6, 7.2), (5.2, .6, 7.2)))]
    # the miners' tunnel and its cold room under the foundation
    con3 = pbr("ctun", "rough_concrete", 2.4, (.8, .76, .70)); quick(con3, (.3, .28, .25)); slab(c3, 21.6, 22.0, -11.6, -7.5, con3, cut, 0, 6); box("tfl", (6.5, 5, -11.5), (31, 10, .2), con3, c3); box("tbk", (6.5, 9.4, -9.5), (31, .3, 4.2), con3, c3); [box("tpr", (x, .8, -9.6), (.22, .22, 3.8), pbr("ctw", "worn_plaster_wall", 1, (.5, .36, .22)), c3) for x in np.arange(-8, 21, 2.6)]; [box("tprb", (x, 4.8, -9.6), (.22, .22, 3.8), bpy.data.materials["ctw"], c3) for x in np.arange(-8, 21, 2.6)]
def set_run(p, cold=0.0, k=1.0, pile=None, drip=None):
    """How far the lava has run (0..1) and its light on the rooms; pile = size of the piles in the pools (None: by p); drip = (fallen 0..1, thickness 0..1) of the streams into the pools."""
    for o, c in CT["ls"]: o.hide_render = drip is None or drip[0] <= 0 or drip[1] <= .02; q = 1 if drip is None else max(.02, drip[1]); o.scale = (q, q, 1); o.location = (c.x * (1 - q), c.y * (1 - q), 0)
    if drip: setv(CT["runs"], "prog", drip[0] * .16); setv(CT["runs"], "cold", 0); CT["runs"].node_tree.nodes["flow"].inputs["Location"].default_value = (0, 0, drip[2])
    m = CT["run"]; setv(m, "prog", p); setv(m, "cold", cold)
    setv(CT["runq"], "prog", p if pile is None else max(p, .82)); setv(CT["runq"], "cold", cold); g = sst(.61, .79, p) if pile is None else pile
    for o, c in CT["lq"]: k3 = V((.12 + .88 * g ** .5, .12 + .88 * g ** .5, max(.02, g))); o.hide_render = g <= .001; o.scale = k3; o.location = c - V((c.x * k3.x, c.y * k3.y, c.z * k3.z))
    for l, u in zip(CT["glow"], (.05, .32, .5, .8, .42, .42)): l.data.energy = 420 * k * (1 - cold) * sst(u, u + .08, p) * (1 - .6 * sst(u + .2, u + .7, p))
def dress_lights():
    for x, y, z, w, e in ((0, 9, 63, 6, 5200), (-7, 6, 50.8, 3, 1400), (7, 6, 50.8, 3, 1400), (0, 1, 48, 0, 1800)): lit(coll("CUT0"), x, y, z, w, e, sz=6, strip=w > 0)
    for sx in (-1, 1):
        for x, y, z, e in ((18.5, 4, 29.5, 520), (31, 4, 29.5, 420), (20, 5, 42.5, 460), (32, 5, 40.3, 380), (16, 3.5, 13.3, 110), (24, 3.5, 13.3, 130), (34, 3.5, 13.3, 120), (17, 3, 8.5, 60), (24.2, 3, 8.5, 70), (34.5, 3, 8.5, 60), (30, 3, 5.5, 90), (30, 3, 2.3, 90), (17.5, 2, 5.5, 45), (17.5, 2, 2.3, 45)): lit(coll("CUTB"), sx * x, y, z, 1.8 if z > 9 else 1.0, e)
    for x, z, e in ((-6, 5.5, 60), (6, 5.5, 60), (-4, 2.4, 50), (4, 2.4, 50), (-7, 8.4, 45), (7, 8.4, 45)): lit(coll("CUTB"), x, 2.5, z, 1.0, e)
    for x in (-7.5, 7.5): lit(coll("CUT0"), x, 3, 14.0, 1.6, 130)
    c = coll("CUT1"); area_light("r1", (0, 4, 56), (0, 6, 36), 9, 5200, (.62, .78, 1), coll("CUT2")); area_light("r2", (-5, 2, 27), (0, 3, 14), 4, 900, (.60, .76, 1), c); area_light("r3", (3, 1.5, 13.8), (2, 3, 9), 3, 160, (1, .72, .45), c); [lit(coll("CUT3"), x, 4, -7.7, 1.0, 60) for x in (-3, 6, 15)]
    CT["key"] = area_light("cutkey", (-30, -60, 70), (0, 0, 25), 40, 60000, (.75, .86, 1), coll("CUTB")); sm_ = CT["front"] = area_light("cutfr", (0, -50, 12), (0, 0, 14), 30, 9000, (1, .86, .7), coll("CUTB"))
def lights_on(k):
    """The building's own electric light (0..1)."""
    for l, e in CT["lights"]: l.data.energy = e * k
    N = CT["tube"].node_tree.nodes; [setattr(n.inputs["Strength"], "default_value", 9.0 * k) for n in N if n.type == "EMISSION"]
