# Room 217/2: the dark corridor where the Elephant's Foot stands.
from base import *
RM = {}
def build_room(c):
    """x along the corridor, the foot against the back wall (y = 0.3), camera side y < 0, floor z = 0, ceiling 3.0."""
    wall = pbr("rw", "worn_plaster_wall", 2.6, (.62, .60, .55)); low = pbr("rwl", "peeling_painted_wall", 2.2, (.42, .50, .44)); flo = pbr("rf", "damaged_concrete_floor_02", 2.4, (.50, .47, .43)); cei = pbr("rc", "concrete_wall_008", 3.0, (.45, .43, .40)); rust = pbr("rr", "rusty_metal_02", .8, (.8, .72, .66)); paint = pbr("rp", "rusty_painted_metal", 1.0, (.7, .74, .68))
    for q, col in ((wall, (.33, .32, .28)), (low, (.20, .24, .20)), (flo, (.16, .15, .13)), (cei, (.2, .19, .17)), (rust, (.16, .10, .07)), (paint, (.2, .19, .17))): quick(q, col)
    X0, X1, Y0, Y1, Z = -9.0, 9.0, -3.3, .30, 3.0
    box("w_back_u", (0, Y1 + .15, 2.25), (18, .3, 1.5), wall, c); box("w_back_l", (0, Y1 + .14, .75), (18, .3, 1.5), low, c, .004); box("w_line", (0, Y1 - .012, 1.5), (18, .006, .03), flat("ln", (.10, .11, .10), .7), c)
    box("w_front", (4.9, Y0 - .15, 1.5), (8.2, .3, 3), wall, c); box("w_front2", (-6.4, Y0 - .15, 1.5), (5.2, .3, 3), wall, c); box("w_dl", (-2.3, Y0 - .15, 2.7), (4, .3, .6), wall, c)        # a doorway
    box("floor", (0, -1.5, -.1), (18, 9.6, .2), flo, c); box("ceil", (0, -1.5, Z + .1), (18, 9.6, .2), cei, c); box("endL", (X0 - .1, -1.5, 1.5), (.2, 6, 3), wall, c); box("endR", (X1 + .1, -1.5, 1.5), (.2, 6, 3), wall, c); box("far", (0, -6.2, 1.5), (18, .2, 3), low, c)
    for x in (-5.4, 4.6): box("beam", (x, -1.5, 2.82), (.42, 3.8, .36), cei, c, .015)
    for i, (y, z, r) in enumerate(((-.02, 2.62, .115), (-.33, 2.72, .075), (-.52, 2.74, .05))):                                                                                                       # pipes under the ceiling
        for a, b in ((-9, -1.4), (-1.4, .9), (.9, 9)): cyl("pipe", (a, y, z), (b, y, z), r, (rust, paint, rust)[i], c, 28)
        for x in np.arange(-8, 9, 1.55): cyl("clamp", (x - .03, y, z), (x + .03, y, z), r * 1.13, rust, c, 28); box("hang", (x, y, (z + 3) / 2), (.02, .02, 3 - z), rust, c)
        for x in (-1.4, .9): cyl("flange", (x - .02, y, z), (x + .02, y, z), r * 1.55, paint, c, 28); [cyl("bolt", (x - .045, y + r * 1.32 * math.cos(q), z + r * 1.32 * math.sin(q)), (x + .045, y + r * 1.32 * math.cos(q), z + r * 1.32 * math.sin(q)), .010, rust, c, 6) for q in np.arange(0, 6.28, .785)]
    cyl("riser", (-2.55, .13, 0), (-2.55, .13, 3), .085, paint, c, 28); cyl("riser2", (-2.83, .16, 0), (-2.83, .16, 3), .05, rust, c, 24); [cyl("rc", (-2.55, .13, z), (-2.55, .13, z + .06), .10, rust, c, 28) for z in (.6, 1.9)]
    hole = flat("hole", (.002, .002, .002), 1.0); cyl("cablehole", (.38, .10, 2.965), (.38, .10, 3.02), .33, hole, c, 40); g = random.Random(5)
    for i in range(9): a = g.random() * 6.28; curve_tube("cab", [(.38 + .2 * math.cos(a), .1 + .13 * math.sin(a), 3.0), (.38 + .3 * math.cos(a), .08 + .14 * math.sin(a), 2.72), (.38 + g.uniform(.3, .75) * math.cos(a), .06 + .16 * math.sin(a), g.uniform(1.9, 2.5))], g.uniform(.012, .022), flat("cb%d" % i, (.012, .012, .013), .55), c)
    m = RM["lava"] = lava_mat("foot"); RM["foot"] = npz("foot", "foot", m, c); RM["sheet"] = []
    for i, (x, y, s, r) in enumerate(((-1.75, -.55, .55, .4), (1.95, -.45, .62, 2.1), (.9, -1.6, .42, 4.0))): f = npz("flow", "pool%d" % i, m, c, Matrix.Translation((x, y, -.035)) @ Matrix.Rotation(r, 4, "Z") @ Matrix.Diagonal((s, s, s * .7, 1))); RM["sheet"].append(f)
    # rubble, crumbs, dust on the floor
    ch = fit(glb_mesh(A("glb", "chunks.glb"), "chunks", c, keep=lambda o: "material0_0" in o.name or "001" in o.name), .5, 0); ch.hide_render = True; cm_ = pbr('chm', 'rough_concrete', .8, (.55, .52, .47)); ch.data.materials.clear(); ch.data.materials.append(cm_); [setattr(p, 'material_index', 0) for p in ch.data.polygons]; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    for v in bm.verts: q = v.co.normalized(); v.co = q * (1 + .42 * noise.noise(q * 1.7 + V((3, 1, 2))) + .16 * noise.noise(q * 4.1)); v.co.z *= .7
    me = bpy.data.meshes.new("crumb"); bm.to_mesh(me); bm.free(); [setattr(p, "use_smooth", False) for p in me.polygons]; me.materials.append(m); cr = bpy.data.objects.new("crumb", me); c.objects.link(cr); mc = pbr("crc", "rough_concrete", .6, (.62, .58, .52)); me2 = me.copy(); me2.materials.clear(); me2.materials.append(mc); cr2 = bpy.data.objects.new("crumb2", me2); c.objects.link(cr2)
    def scatter(nm, src, n, f, s0, s1, sd):
        g = random.Random(sd); I = Inst(nm, src, n, c); P, R, S = [], [], []
        for _ in range(n): p = f(g); s = s0 * (s1 / s0) ** (g.random() ** 2.2); P.append((p[0], p[1], s * .35)); R.append((g.random() * 6.28, g.random() * 6.28, g.random() * 6.28)); S.append((s, s, s))
        I.set(P, R, S); return I
    ring = lambda g: (lambda a, r: (.05 + r * 1.25 * math.cos(a), -.35 + r * math.sin(a)))(g.uniform(math.pi * .96, math.pi * 2.04), 1.0 + abs(g.gauss(0, .42)))
    RM["crumb"] = scatter("crA", cr, 1500, ring, .006, .055, 1); RM["sand"] = scatter("crS", cr, 5000, lambda g: (lambda a, r: (.05 + r * 1.2 * math.cos(a), -.35 + r * math.sin(a)))(g.uniform(math.pi * .96, math.pi * 2.04), .95 + abs(g.gauss(0, .30))), .004, .02, 4); scatter("crB", cr2, 1300, lambda g: (g.uniform(-9, 9), g.choice([g.gauss(-3.1, .25), g.gauss(.1, .2), g.uniform(-3.2, .2)])), .006, .05, 2)
    for i, (x, y, r, s) in enumerate(((-3.6, -.05, .6, .9), (3.1, -.1, 2.2, 1.1), (5.6, -2.7, 4, 1.3), (-5.2, -2.8, 1, 1.2), (6.8, -.2, 3.3, 1.0))): dup(ch, "chk%d" % i, c, (x, y, -.02), (0, 0, r), s)
    cable = flat("cbf", (.014, .013, .013), .5); [curve_tube("cf%d" % i, [(-9 + k * 1.2, -2.6 + .35 * math.sin(k * 1.1 + i * 2) + i * .12, .018 + .01 * i) for k in range(16)], .014, cable, c) for i in range(3)]
    RM["flash"] = spot("flash", (-2.2, -2.6, 1.55), (0, -.3, .7), 0, 34, c); RM["fill"] = area_light("rm_fill", (1.5, -2.9, 2.7), (0, 0, .6), 2.2, 6, (.62, .76, 1), c); RM["rim"] = area_light("rm_rim", (-5.2, -.6, 2.4), (0, -.2, .8), 1.2, 16, (1, .74, .46), c); RM["pop"] = point_light("pop", (.4, -3.0, 1.7), 0, (.92, .96, 1), c, .12)
def spot(name, p, g, e, ang, c, blend=.35, r=.03, rgb=(1, .93, .80)):
    d = bpy.data.lights.new(name, "SPOT"); d.energy = e; d.color = rgb; d.spot_size = math.radians(ang); d.spot_blend = blend; d.shadow_soft_size = r; o = bpy.data.objects.new(name, d); c.objects.link(o); aimlight(o, p, g); return o
def aimlight(o, p, g): o.location = V(p); o.rotation_mode = "XYZ"; o.rotation_euler = (V(g) - V(p)).to_track_quat("-Z", "Y").to_euler()
