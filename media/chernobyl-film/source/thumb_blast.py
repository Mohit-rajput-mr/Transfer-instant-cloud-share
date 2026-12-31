# The blast for the disaster thumbnails. Job for `chern.py serve <dir>`: a job file sets VDB, WANT, RS, SMP and runs this file -> build/tm_*.png
from ruin import rock, strew
BL = globals().get("BLAST") or {}
def blast_build(vdb, wide):
    for o in [o for o in bpy.data.objects if o.name.startswith("bl_")]: bpy.data.objects.remove(o)
    c = bpy.data.collections.get("BOOM") or coll("BOOM"); vol = bpy.data.volumes.new("bl_v"); vol.filepath = vdb; o = bpy.data.objects.new("bl_vol", vol); c.objects.link(o); vol.grids.load(); n = VN; k = wide / n; o.scale = (k, k, k); o.location = (-285 - wide / 2, 10 - wide / 2, 37 - 2 * k); vol.display.density = .1
    m = bpy.data.materials.new("bl_m"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); out = N.new("ShaderNodeOutputMaterial"); p = N.new("ShaderNodeVolumePrincipled"); L.new(p.outputs[0], out.inputs["Volume"]); at = lambda a: (lambda q: (setattr(q, "attribute_name", a), q.outputs["Fac"])[1])(N.new("ShaderNodeAttribute"))
    d, h = at("density"), at("heat"); tc = N.new("ShaderNodeNewGeometry").outputs["Position"]; f1 = noise_n(N, L, tc, .16, 6, .65); ed = mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", f1, .5), .55)      # finer curls than the grid holds
    d2 = mth(N, L, "SUBTRACT", mth(N, L, "ADD", d, ed), .10, cl=True); d3 = mth(N, L, "MULTIPLY", mth(N, L, "MULTIPLY", d2, mth(N, L, "GREATER_THAN", d, .02)), DENS); L.new(d3, p.inputs["Density"]); p.inputs["Density Attribute"].default_value = ""; p.inputs["Color"].default_value = (.20, .17, .15, 1); p.inputs["Anisotropy"].default_value = .2
    h2 = mth(N, L, "ADD", h, mth(N, L, "MULTIPLY", mth(N, L, "SUBTRACT", f1, .5), 1.1)); r = N.new("ShaderNodeValToRGB"); L.new(mth(N, L, "DIVIDE", mth(N, L, "SUBTRACT", h2, H0), HW), r.inputs[0]); e = r.color_ramp.elements; e[0].position, e[0].color = 0, (0, 0, 0, 1); e[1].position, e[1].color = 1, (1, .68, .26, 1)
    for x, q in ((.16, (.10, .012, .0, 1)), (.38, (.62, .11, .006, 1)), (.68, (1, .36, .05, 1))): e.new(x).color = q
    L.new(r.outputs[0], p.inputs["Emission Color"]); L.new(mth(N, L, "MULTIPLY", d3, EMI), p.inputs["Emission Strength"]); m.cycles.volume_sampling = "MULTIPLE_IMPORTANCE"; vol.materials.append(m); LK = bpy.data.collections.new("bl_link"); LK.objects.link(o); LK.collection_objects[0].light_linking.link_state = "EXCLUDE"
    for i, (x, y, z, w_) in enumerate(((-285, 40, 95, 1.0), (-330, 60, 70, .5), (-240, 60, 70, .4))): l = point_light("bl_l%d" % i, (x, y, z), w_ * LIT, (1, .42, .13), c, 14); l.visible_camera = False; l.light_linking.receiver_collection = LK
    g = random.Random(8); con = bpy.data.materials["srub"]; hot = bpy.data.materials.get("bl_hot") or emit("bl_hot", (1, .34, .06), 16)
    def fly(g, s):
        a, e_ = g.random() * 6.28, g.uniform(.05, 1.45); d_ = 34 + 75 * g.random() ** .8; return (-285 + d_ * math.cos(a) * math.cos(e_), 10 + d_ * math.sin(a) * math.cos(e_), 48 + d_ * 1.15 * math.sin(e_))
    strew("bl_a", rock("bl_r1", con, c, 21), 420, fly, .3, 1.5, 7, c); strew("bl_b", rock("bl_r2", con, c, 22), 70, fly, 1.4, 3.4, 8, c)
    V_, F_ = [], []       # sparks: thin streaks along their flight
    for i in range(420):
        p_ = V(fly(g, 1)); q = (p_ - V((-285, 10, 40))).normalized() + V((g.gauss(0, .12), g.gauss(0, .12), -.12)); l, r_ = g.uniform(.8, 4.5), g.uniform(.04, .11); s_ = q.cross(V((0, 0, 1))).normalized() * r_; t_ = q.cross(s_).normalized() * r_; b = len(V_); V_ += [p_ - q * l, p_ + s_, p_ + t_, p_ - s_, p_ - t_, p_ + q * l * .15]; F_ += [(b, b + 1 + j, b + 1 + (j + 1) % 4) for j in range(4)] + [(b + 5, b + 1 + (j + 1) % 4, b + 1 + j) for j in range(4)]
    mesh_obj("bl_sp", V_, F_, hot, c)
def site_boom(t, ex, moon=.22, fire=1.0): stage("SITE", "SITE1", "BOOM"); site_night(moon=moon); fires(fire); drop(ST["pl"]); drop(ST["ph"]); EXP(ex); ST["lamps"].o.hide_render = True
def boom(t): site_boom(t, EXB); look((-396, 176, 12), (-240, 0, 80), 56)          # from the ground, the sky on the left free for the words
def boomair(t): site_boom(t, EXB); look((-420, 212, 112), (-262, 0, 78), 50)      # from the air, straight at it
def man(t):      # one worker seen from behind, in front of it
    site_boom(t, EXB); show_only("SITE", "SITE1", "BOOM", "RP"); p, g = V((-398, 178, 1.5)), V((-248, 10, 74)); f = (g - p); f.z = 0; f.normalize(); r = V((f.y, -f.x, 0)); a = p + f * 2.3 + r * -.75; pose(Q["a"], "m_idle_neutral_01", t, loc=(a.x, a.y, 0), rz=MRZ); look(p, g, 58)
def shot(n):
    t = KT("e_name") + 1.5; reset_state(); OV.clear(); W_["dof"] = None; W_["cam"].data.dof.use_dof = False; NOW["t"], NOW["s0"] = t, KT("e_name"); globals()[n](t); flush(); render_to(f"{OUT}/tm_{n}.png", RS, SMP); log.write(n + "\n"); log.flush()
import time as _t; q0 = _t.time(); blast_build(VDB, WIDE); [(shot(n), log.write("%.0f s\n" % (_t.time() - q0))) for n in WANT]
