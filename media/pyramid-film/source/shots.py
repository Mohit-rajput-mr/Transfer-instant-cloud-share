# The shots, keyed to the voice lines. Each function gets the film time t and its own start s0 and end s1.
YE = YS - 0.36                                   # rear axle when the nose almost touches the slab
def climb(t, y0, rate=0.62, lamps=1.0): pose_robot(y0, 0.35 + (t - NOW["s0"]) * rate, lamps)
def side_light(k=1.0, y=None): H["fill"].data.energy = 5.0 * k; H["fill"].location.y = (YS - 0.4 if y is None else y + 0.4)
def near_light(p, k=1.0): H["in"].location = p; H["in"].data.energy = 0.05 * k      # a breath of light on the back of the robot
MK = V((0.055, YS + TS + 0.10, 0.0))            # the middle of the red figures on the floor behind the slab
def behind(k=1.0): H["in"].data.energy = 0.20 * k
def front(t, s0, s1):                             # the robot coming up out of the dark, from ahead
    shaft(); climb(t, 1.2, 0.7); y = ROB["y"][1]; lin(t, s0, s1, (0.052, y + 0.62, 0.135), (0.045, y + 0.50, 0.125), (0, y, 0.085), f0=40, up=(0, 0, 1), dof=((0, y + 0.02, 0.09), 9)); EXP(0.1)

@group("h_passage")
def s_hook(t, s0, s1):
    T = [0, 1.35, 2.25, 3.10, 3.95, 4.85]
    if t < T[1]: front(t, 0, T[1])
    elif t < T[2]: shaft(); pose_robot(YE - 0.55, 0.0, 1.0); lin(t, T[1], T[2], (0.02, YS - 0.40, 0.12), (0.01, YS - 0.26, 0.115), (0, YS, 0.105), f0=52); H["rake"].data.energy = 0.05; pov(0.6)
    elif t < T[3]: shaft(); pose_robot(YE - 0.1, 0, 0.0, led=0); u = span(t, T[2], T[3]); pose_snake(0.13 + 0.05 * u, 0, -0.5 * u, z=HO[1], x=HO[0], light=1.0); lin(t, T[2], T[3], (0.052, YS + TS + 0.10, 0.115), (0.045, YS + TS + 0.10, 0.118), (0, YS + TS + 0.02, 0.085), f0=44); H["in"].data.energy = 0.05
    elif t < T[4]: shaft(False); behind(0.42); lin(t, T[3], T[4], (0.02, YS + TS + 0.050, 0.085), (0.03, YS + TS + 0.065, 0.075), MK + V((-0.012, 0.0, 0)), f0=46, up=(0, 1, 0.5)); pov(0.9)
    elif t < T[5]: cut(0.7); void_set(0.9 * ease(t, T[4], T[4] + 0.6)); lin(t, T[4], T[5], (150, 62, 62), (138, 56, 60), (0, 4, 48), f0=38)
    else: shaft(); climb(t, 1.4); y = ROB["y"][1]; lin(t, T[5], s1, (0.0, y + 0.10, 0.125), (0.0, y + 0.12, 0.125), (0, y + 1.6, 0.09), f0=54, shake=0.0015); pov()
@group("h_block")
def s_block(t, s0, s1):
    m = WW("h_block", "And", frac=0.42) - 0.1; shaft()
    if t < m: shaft_open(True); climb(t, 1.6); y = ROB["y"][0] + 0.15; side_light(0.9, y); lin(t, s0, m, (0.80, y + 0.30, 0.20), (0.72, y + 0.26, 0.18), (0, y + 0.10, 0.10), f0=34, up=UP)
    else: y = lerp(YS - 2.4, YS - 1.15, ease(t, m, s1 + 0.6)); pose_robot(y - 0.42, 0, 0.9); lin(t, m, s1, (0.0, y, 0.125), (0.0, y, 0.12), (0, y + 1.5, 0.10), f0=50, shake=0.0012); pov()
@group("h_what")
def s_what(t, s0, s1): shaft(); pose_robot(YE - 0.75, 0, 0.75); u = sm(span(t, s0, s1)); CAM(t, [(s0, (0.01, YS - 0.50, 0.110), (0, YS, 0.100), 42), (s1, (HO[0], YS - 0.055, HO[1] + 0.006), (HO[0], YS + 0.1, HO[1]), 34)]); EXP(0.35 - 0.7 * ease(t, s1 - 0.9, s1)); pov(0.7)

def tag(p, text, t0, t1, dx=90, dy=-90): ov("label", p=list(p), text=text, t0=t0, t1=t1, dx=dx, dy=dy) if t0 <= NOW["t"] < t1 else None      # a name with a thin line, on the cutaway
def names(t0, t1, *w):
    """Labels on the cutaway: Q = Queen's Chamber, G = Grand Gallery, V = the void, S = the shaft."""
    A = dict(Q=((XC, 0, 23.5), "Queen's Chamber", -100, 90), G=((XC, 24, 34), "Grand Gallery", 120, 110), V=((XC, 18, 62), "The Big Void", 110, -120), S=((XC, QS[2][0] * 0.55, (QS[2][1] + 24) * 0.5), "Djedi's shaft", -120, -70), K=((XC, -11, 46), "King's Chamber", -100, -60))
    for x in w: p, n, dx, dy = A[x]; tag(p, n, t0, t1, dx, dy)
@group("p_open")
def p_open(t, s0, s1):
    m = WW("p_open", "a", 0, frac=0.45) - 0.05
    if t < m: gz(); lin(t, s0, m, (300, 212, 20), (286, 202, 23), (-40, -40, 50), f0=38)
    else: queen(False); H["qkey"].data.energy = 85; world(0, 0, 1, 0.0); lin(t, m, s1, (-1.1, 2.0, 1.60), (-0.75, 1.3, 1.58), (0.12, -2.6, 1.62), (0.05, -2.6, 1.58), f0=44, f1=40)
@group("p_paper")
def p_paper(t, s0, s1):
    m = WW("p_paper", "And", frac=0.4) - 0.1
    if t < m: queen(False); STNQ("SEAL"); H["qkey"].data.energy = 85; H["a4"].hide_render = False; lin(t, s0, m, (-0.34, -1.72, 1.56), (-0.28, -1.86, 1.55), (0.0, -2.6, 1.49), f0=40)
    else: cut(); line_set("QS", 5.0, ease(t, m + 0.2, s1 - 0.6)); CAM(t, [(m, (62, -2, 30), (0, -6, 27), 34), (s1, (112, -14, 46), (0, -26, 42), 38)])
@group("p_hidden")
def p_hidden(t, s0, s1):
    h = WW("p_hidden", "eighteen", frac=0.78) if "eighteen" in str(WORDS.get("p_hidden", "")) else WW("p_hidden", "1872", frac=0.78); queen(False); STNQ("SEAL"); EXP(0.35); fl = 1 + 0.10 * noise.noise(V((t * 6, 0, 0))); H["qkey"].data.energy = 75 * fl; H["qkey"].data.color = (1, 0.80, 0.58); seal(max(0.0, t - h))
    CAM(t, [(s0, (-0.95, -1.30, 1.62), (0.0, -2.6, 1.56), 40), (s1, (-0.55, -1.72, 1.60), (0.0, -2.6, 1.55), 38)], shake=0.004)
@group("p_why")
def p_why(t, s0, s1): queen(False); H["qkey"].data.energy = 85; H["qkey"].data.color = (1.0, 0.86, 0.68); CAM(t, [(s0, (-0.28, -1.85, 1.60), (0, -2.6, 1.57), 36), (s1, (0.0, -2.38, 1.575), (0, -3.4, 1.572), 30)])

@group("r_name")
def r_name(t, s0, s1):
    a = WW("r_name", "So", frac=0.33) - 0.1; b = WW("r_name", "this", frac=0.62) - 0.15; lab_(); act(H["a2"], "m_idle_look_around_01", t, loc=(1.45, 0.35, 0), rz=-80); act(H["b2"], "f_idle_breathe_01", t, loc=(-1.0, 1.0, 0), rz=10); turn_head(H["a2"], (0.55, 0.4, 1.3))
    if t < a: queen(False); H["qkey"].data.energy = 85; act(H["a1"], "m_idle_breathe_01", t, loc=(-0.62, -1.9, 0), rz=50); STNQ("T"); H["qkey"].data.energy = 20; H["b1"]["body"].hide_render = True; turn_head(H["a1"], (0, -2.6, 1.55)); lin(t, s0, a, (-1.55, -0.15, 1.66), (-1.40, -0.35, 1.65), (-0.2, -2.4, 1.58), f0=34)
    elif t < b: robot_at(rig_matrix()); pose_robot(0.40, (t - s0) * 0.62, 1.0); robot.tail(0.40 + gait((t - s0) * 0.62)[0], side=(-1, -0.35, 0)); lin(t, a, b, (-1.15, -2.75, 1.60), (-0.85, -2.45, 1.52), (0.30, 0.2, 1.12), f0=40)
    else: robot_at(Matrix.Translation(H["bench"] + V((-0.12, -0.12, H["bz"]))) @ Matrix.Rotation(math.radians(-62), 4, "Z")); pose_robot(0, 0.4, 0.35); robot.tail(0.45, floor=H["bz"] + 0.004, side=(-1, -0.2, 0)); CAM(t, [(b, H["bench"] + V((-0.35, -1.00, 1.22)), H["bench"] + V((0.02, -0.10, 0.955)), 28), (s1, H["bench"] + V((0.32, -0.86, 1.06)), H["bench"] + V((0.04, -0.13, 0.95)), 25)], dof=(H["bench"] + V((0.06, -0.20, 0.95)), 7))
def gaitwords(t):
    """The inchworm step laid under the words: grips, stretches, grips, catches up."""
    k = "r_grip"; K = [(KT(k), 0.0), (WW(k, "grips", 0, 0.12) + 0.25, 0.12), (WW(k, "stretches", frac=0.33) - 0.15, 0.22), (WW(k, "stretches", frac=0.33) + 0.75, 0.52), (WW(k, "grips", 1, 0.5) + 0.25, 0.62), (WW(k, "catches", frac=0.68) - 0.05, 0.70), (WW(k, "up", frac=0.75) + 0.3, 1.0)]
    if t >= K[-1][0]: return 1 + (t - K[-1][0]) * 0.8
    for (a, x), (b, y) in zip(K, K[1:]):
        if a <= t < b: return lerp(x, y, span(t, a, b))
    return 0.0
@group("r_grip")
def r_grip(t, s0, s1):
    lab_(); m = WW("r_grip", "It", frac=0.80) - 0.1; u = gaitwords(t); M = rig_matrix(); robot_at(M); pose_robot(0.64, u, 0.6); robot.tail(0.64 + gait(u)[0], side=(-1, -0.35, 0)); vis(H["b2"], False); vis(H["a2"], False); y = 0.64 + 0.17
    if t < m: g = M @ V((0, y, 0.09)); CAM(t, [(s0, g + V((-0.98, -0.30, 0.16)), g, 32), (m, g + V((-0.88, -0.10, 0.12)), g + V((0, 0.02, 0.01)), 30)])
    else: vis(H["b2"], True); vis(H["a2"], False); act(H["b2"], "f_idle_look_around_01", t, loc=(-0.55, 0.95, 0), rz=60); g = M @ V((0, y + 0.2, 0.10)); lin(t, m, s1, g + V((0.50, -1.38, 0.33)), g + V((0.68, -1.56, 0.36)), g, f0=36)
@group("r_pads")
def r_pads(t, s0, s1):
    m = WW("r_pads", "because", frac=0.45) - 0.1; shaft(); c = 1.75; u = clamp((t - s0 - 0.45) / 1.1) * 0.12 if t < m else (t - m) * 0.55; pose_robot(c, u, 1.0); y = ROB["y"][0]
    if t < m: near_light((0.02, c - 0.16, 0.17), 0.8); g = V((-0.092, c - 0.052, 0.112)); CAM(t, [(s0, (0.040, c - 0.235, 0.150), g, 30), (m, (0.020, c - 0.215, 0.143), g, 27)], dof=(g, 5)); H["rake"].data.energy = 0.10; H["rake"].location = (0.03, c - 0.30, 0.17); aim_l(H["rake"], g)
    else: shaft_open(True); side_light(0.9, c); lin(t, m, s1, (0.62, c - 0.35, 0.17), (0.66, c + 0.35, 0.17), (0, c + 0.05, 0.10), (0, c + 0.35, 0.10), f0=36, up=UP)
def aim_l(o, g): o.rotation_mode = "XYZ"; o.rotation_euler = (V(g) - o.location).to_track_quat("-Z", "Y").to_euler()
@group("r_see")
def r_see(t, s0, s1):
    queen(); y = -1.62 - 0.30 * ease(t, s0, s1); at_tray(y); pose_robot(0, (t - s0) * 0.5, 1.0); H["b1"]["body"].hide_render = True; act(H["a1"], "m_idle_breathe_01", t, loc=(-0.66, -1.62, 0), rz=70); turn_head(H["a1"], (0, -2.3, 1.5)); act(H["c1"], "m_idle_look_around_01", t, loc=(0.78, -1.95, 0), rz=-60); turn_head(H["c1"], (0, -2.3, 1.5)); H["qkey"].data.energy = 10
    lin(t, s0, s1, (0.30, -0.35, 1.78), (0.24, -0.62, 1.72), (0.0, -2.4, 1.52), f0=34)

@group("d_steep")
def d_steep(t, s0, s1):
    b = WW("d_steep", "Thirty", frac=0.14) - 0.08; c = WW("d_steep", "The", frac=0.28) - 0.1; d = WW("d_steep", "And", frac=0.72) - 0.1; shaft()
    if t < b: climb(t, -0.6, 0.8); y = ROB["y"][1]; lin(t, s0, b, (0.0, y + 0.10, 0.125), (0, y + 0.10, 0.125), (0, y + 1.5, 0.09), f0=54, shake=0.0015); pov()
    elif t < c: climb(t, 0.7, 0.8); y = ROB["y"][0]; near_light((0.05, y - 0.6, 0.18)); lin(t, b, c, (-0.03, y - 0.85, 0.150), (-0.03, y - 0.72, 0.150), (0, y + 0.3, 0.09), f0=44)
    elif t < d: shaft_open(True); climb(t, 1.8, 0.8); y = 2.3; side_light(2.2, y); lin(t, c, d, (2.1, y - 0.25, 0.32), (1.75, y + 0.15, 0.28), (0, y, 0.12), (0, y + 0.25, 0.12), f0=40, up=UP)
    else: climb(t, 1.9, 0.7, 1.0); y = ROB["y"][0]; near_light((0.06, y - 0.3, 0.19), 0.7); lin(t, d, s1, (0.045, y - 0.42, 0.165), (0.045, y - 0.36, 0.165), (-0.02, y + 1.0, 0.07), f0=46); EXP(0.05)
@group("d_cable")
def d_cable(t, s0, s1):
    m = WW("d_cable", "If", frac=0.5) - 0.12
    if t < m: queen(); show_only("Q", "T"); H["cable"].hide_render = H["cable_in"].hide_render = False; act(H["b1"], "f_sit_table_idle_neutral_01", t, loc=H["qt"] + V((0.05, 0.60, 0)), rz=0, sit=0.60); turn_head(H["b1"], H["qt"] + V((0.05, -0.02, 0.85))); act(H["a1"], "m_idle_look_around_01", t, loc=(-0.70, -1.75, 0), rz=60); vis(H["c1"], False); g = H["qt"]; lin(t, s0, m, g + V((-0.62, 1.30, 1.22)), g + V((-0.42, 1.12, 1.19)), g + V((0.02, -0.05, 0.86)), f0=40, dof=(g + V((0.05, 0.05, 0.86)), 4))
    else: vis(H["c1"], True); shaft(); climb(t, 3.0, 0.5); y = ROB["y"][0]; near_light((-0.05, y - 0.8, 0.18), 1.3); CAM(t, [(m, (-0.035, y - 0.55, 0.165), (0.0, y, 0.08), 44), (s1, (-0.03, y - 1.75, 0.15), (0.0, y, 0.06), 40)])
@group("d_stop")
def d_stop(t, s0, s1): shaft(); y = lerp(YS - 2.0, YS - 0.62, ease(t, s0, s1 - 0.7)); pose_robot(y - 0.42, 0, 0.95); CAM(t, [(s0, (0.0, y, 0.125), (0, y + 1.4, 0.10), 50)], shake=0.0012); pov()

@group("s_slab")
def s_slab(t, s0, s1):
    m = WW("s_slab", "two", frac=0.72) - 0.35; shaft(); pose_robot(YE - 0.62, 0, 0.8 if t < m else 0.10)
    if t < m: lin(t, s0, m, (0.045, YS - 0.40, 0.140), (0.030, YS - 0.33, 0.130), (0, YS, 0.105), f0=40)
    else: H["rake"].data.energy = 0.16; H["rake"].location = (0.093, YS - 0.085, 0.185); aim_l(H["rake"], (-0.01, YS, 0.145)); lin(t, m, s1, (-0.040, YS - 0.120, 0.120), (-0.020, YS - 0.105, 0.128), (-0.008, YS, 0.150), f0=42, dof=((PINS[1], YS - 0.006, 0.15), 8))
@group("s_before")
def s_before(t, s0, s1):
    a = WW("s_before", "One", frac=0.36) - 0.1; b = WW("s_before", "Another", frac=0.62) - 0.05; shaft(False); H["plug"].hide_render = t > b + 0.9; H["rake"].location = (0.02, YS - 0.42, 0.19); aim_l(H["rake"], (0, YS, 0.10)); H["rake"].data.energy = 0.55; EXP(0.1)
    if t < a: shaft(); shaft_open(True); side_light(0.9, YS - 0.8); climb(t, 4.55, 0.5); H["plug"].hide_render = False; lin(t, s0, a, (0.95, YS - 0.75, 0.24), (0.90, YS - 0.60, 0.22), (0, YS - 0.72, 0.10), (0, YS - 0.55, 0.10), f0=40, up=UP); H["rake"].data.energy = 0
    elif t < b: lin(t, a, b, (0.03, YS - 0.62, 0.13), (0.02, YS - 0.48, 0.125), (0, YS, 0.105), f0=40); pov(1.5)
    else: H["rake"].location = (0.07, YS - 0.15, 0.17); aim_l(H["rake"], (HO[0], YS, HO[1])); H["rake"].data.energy = 0.13; lin(t, b, s1, (0.045, YS - 0.155, 0.112), (0.030, YS - 0.125, 0.102), (HO[0], YS, HO[1] + 0.006), f0=40); drill(t, b, b + 1.9)
def drill_bit(cl):
    """A long masonry drill: two flutes winding round a steel core, a carbide edge at the tip."""
    n, k, L_, R_ = 260, 36, 0.62, 0.0098; vs = []
    for i in range(n + 1):
        y = -L_ * (1 - i / n); tw = y * 62; tip = clamp((y + 0.006) / 0.006); q = R_ * (1 - 0.75 * tip)
        for j in range(k): a = 2 * math.pi * j / k; f = math.cos(2 * a); r = q * (0.56 + 0.44 * sm((f + 0.55) / 0.5)); vs.append((r * math.cos(a + tw), y, r * math.sin(a + tw)))
    fs = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n) for j in range(k)] + [tuple(n * k + j for j in range(k))]; return mesh_obj("bit", vs, fs, steel_mat("bitm", (0.42, 0.42, 0.44), 0.34), smooth=True, coll=cl)
def drill(t, a, b):
    """The 2002 drill: a bit goes in, dust runs down the slab, the bit comes out, the hole stays."""
    if "bit" not in H: c = bpy.data.collections["SH"]; H["bit"] = drill_bit(c); st = sphere("dst", (0, 0, -50), 1, bpy.data.materials["mortar"], c, 8, 6); H["dst"] = Inst("dsti", st, 260, c)
    on = a - 0.1 < t < b + 0.5; H["bit"].hide_render = not on; k = ease(t, a + 0.15, a + 0.9) - ease(t, b - 0.35, b + 0.25); H["bit"].location = (HO[0], YS - 0.028 + 0.055 * k - 0.10 * ease(t, b - 0.1, b + 0.5), HO[1]); H["bit"].rotation_euler.y = t * 40; r = random.Random(3); P, S = [], []
    for i in range(260):
        t0 = a + 0.35 + r.random() * (b - a - 0.4); q = t - t0; an = r.uniform(0, 6.28)
        if q < 0: continue
        z = HO[1] + 0.0105 * math.sin(an) - 1.1 * q * q - 0.02 * q; s = r.uniform(0.00025, 0.0010); P.append((HO[0] + 0.0105 * math.cos(an) + r.uniform(-0.006, 0.006) * min(1, q * 2), YS - 0.002 - r.random() * 0.012 * min(1, q * 3) if z > 0.002 else YS - 0.003 - r.random() * 0.020, max(0.002, z))); S.append((s, s, s))
    H["dst"].set(P, None, S)
@group("s_ahead")
def s_ahead(t, s0, s1):
    m = WW("s_ahead", "All", frac=0.55) - 0.1; shaft(False); behind(0.55)
    if t < m: H["rake"].location = (0.05, YS - 0.2, 0.15); aim_l(H["rake"], (HO[0], YS, HO[1])); H["rake"].data.energy = 0.05; lin(t, s0, m, (HO[0] + 0.004, YS - 0.060, HO[1] + 0.004), (HO[0], YS - 0.012, HO[1]), (HO[0], YS + 0.3, HO[1]), f0=48); pov(1.4)
    else: behind(0.65); lin(t, m, s1, (HO[0], YS + 0.022, HO[1]), (HO[0], YS + 0.040, HO[1] + 0.001), (HO[0], YB, HO[1] + 0.004), f0=58); pov(1.6)
@group("s_corner")
def s_corner(t, s0, s1): shaft(False); shaft_open(True); behind(0.12); H["in"].location = (-0.04, YS + TS + 0.10, 0.12); side_light(0.9, YS + 0.1); lin(t, s0, s1, (0.72, YS + 0.10, 0.27), (0.56, YS + 0.13, 0.23), (0, YS + 0.12, 0.095), f0=36, up=UP); EXP(0.45)

@group("c_snake")
def c_snake(t, s0, s1):
    k = "c_snake"; m = WW(k, "on", frac=0.62) - 0.1; lab_(); vis(H["a2"], False); vis(H["b2"], False); B = H["bench"] + V((-0.35, -0.12, H["bz"])); robot_at(Matrix.Translation(B) @ Matrix.Rotation(math.radians(-90), 4, "Z")); b = ease(t, m, m + 1.2); pose_robot(0, 0, 0.15); pose_snake(0.105, 0.0, 1.15 * b * math.cos((t - m) * 1.1) if t > m else 0.0, z=0.080, light=0.5); robot.tail(0.35, floor=H["bz"] + 0.004); p = H["pencil"]; p.location = B + V((0.555, 0.0, 0.0365)); p.rotation_mode = "XYZ"; p.rotation_euler = (0, 0, math.radians(180 - 72)); p.location = B + V((0.52, -0.065, 0.004)); g = B + V((0.455, 0, 0.078)); EXP(-0.1)
    CAM(t, [(s0, g + V((0.10, -0.33, 0.13)), g + V((0.02, 0, -0.025)), 32), (s1, g + V((0.20, -0.27, 0.07)), g + V((0.03, 0, -0.008)), 30)], dof=(g + V((0.02, -0.004, 0)), 6))
@group("c_through")
def c_through(t, s0, s1):
    k = "c_through"; a = WW(k, "into", frac=0.36) - 0.1; b = WW(k, "And", frac=0.70) - 0.05; e = KE(k); shaft(); pose_robot(YE - 0.095, 0, 0.07, led=9)
    if t < a: u = ease(t, s0, a + 0.3); pose_snake(0.02 + 0.055 * u, 0, 0, z=HO[1], x=HO[0], light=0.7); H["rake"].data.energy = 0.05; H["rake"].location = (0.08, YS - 0.12, 0.17); aim_l(H["rake"], (0, YS, 0.08)); lin(t, s0, a, (0.070, YS - 0.095, 0.112), (0.062, YS - 0.085, 0.106), (HO[0], YS - 0.012, HO[1]), f0=42, dof=((HO[0], YS - 0.02, HO[1]), 7))
    elif t < b: shaft_open(True); side_light(0.8, YS + 0.1); u = ease(t, a, b); pose_snake(0.075 + 0.115 * u, 0, 0, z=HO[1], x=HO[0], light=1.0); lin(t, a, b, (0.50, YS + 0.02, 0.19), (0.45, YS + 0.08, 0.18), (0, YS + 0.05, 0.090), (0, YS + 0.09, 0.088), f0=34, up=UP)
    else:
        f = ease(t, e - 1.1, e + 0.25); pose_snake(0.19, 0, -1.5 * ease(t, b, e - 0.4), z=HO[1], x=HO[0], light=1.0)
        if t < e - 0.45: shaft_open(True); side_light(0.7, YS + 0.1); lin(t, b, e, (0.33, YS + 0.075, 0.150), (0.29, YS + 0.095, 0.140), (0, YS + 0.115, 0.070), f0=34, up=UP)
        else: show_only("SH"); behind(0.16 * (1 - ease(t, e - 0.1, e + 0.7))); CAM(t, [(e - 0.45, (0, YS + TS + 0.05, 0.085), (0.0, YB, 0.075), 56), (e + 0.8, (0, YS + TS + 0.05, 0.085), (0.02, YS + TS + 0.13, 0.0), 56)]); pov(1.5)
@group("m_paint")
def m_paint(t, s0, s1): shaft(False); behind(0.75 * ease(t, s0 - 0.15, s0 + 0.55)); H["in"].location = (-0.03, YS + TS + 0.05, 0.10); CAM(t, [(s0 - 0.6, (0.030, YS + TS + 0.050, 0.110), (0.020, YS + TS + 0.105, 0.0), 58), (s1, (0.030, YS + TS + 0.062, 0.100), (0.036, YS + TS + 0.108, 0.0), 52)], up=(0, 1, 0.2)); pov(1.0); EXP(0.55)
@group("m_red")
def m_red(t, s0, s1):
    m = WW("m_red", "and", frac=0.5) - 0.1; shaft(False); H["in"].location = (-0.030, YS + TS + 0.12, 0.045); behind(0.34); EXP(0.4)
    if t < m: lin(t, s0, m, (0.020, YS + TS + 0.050, 0.052), (0.040, YS + TS + 0.070, 0.048), (0.042, YS + TS + 0.092, 0), (0.062, YS + TS + 0.112, 0), f0=36, dof=(MK, 11), up=(0, 1, 0.4))
    else: lin(t, m, s1, (-0.020, YS + TS + 0.030, 0.050), (-0.005, YS + TS + 0.045, 0.050), (0.040, YS + TS + 0.10, 0), (0.044, YS + TS + 0.115, 0), f0=34, up=(0, 1, 0.5))
@group("m_who")
def m_who(t, s0, s1): shaft(False); H["in"].location = (0.06, YS + TS + 0.09, 0.15); behind(0.7 - 0.35 * ease(t, s1 - 1.2, s1)); lin(t, s0, s1, (0.0, YS + TS + 0.075, 0.125), (0.0, YS + TS + 0.088, 0.165), (0.0, YS + TS + 0.098, 0), f0=60, up=(0, 1, 0.1)); EXP(0.4)

@group("e_line")
def e_line(t, s0, s1):
    m = WW("e_line", "And", frac=0.6) - 0.1; shaft(False); H["in"].location = (-0.045, YS + TS + 0.09, 0.07); behind(0.45); EXP(0.45); x = 0.0205
    if t < m: lin(t, s0, m, (0.050, YS + TS + 0.010, 0.055), (0.045, YS + TS + 0.105, 0.055), (0.012, YS + TS + 0.050, 0), (0.010, YS + TS + 0.140, 0), f0=36, up=(0, 1, 0.3))
    else: lin(t, m, s1, (0.046, YS + TS + 0.066, 0.088), (0.050, YS + TS + 0.076, 0.080), (0.055, YS + TS + 0.100, 0), f0=42, up=(0, 1, 0.2))
@group("e_mason")
def e_mason(t, s0, s1):
    k = "e_mason"; a = WW(k, "Some", frac=0.36) - 0.1; b = WW(k, "If", frac=0.66) - 0.1; shaft(False); EXP(0.45); H["in"].location = (-0.03, YS + TS + 0.13, 0.05); behind(0.36)
    F = [V((0.0495, YS + TS + 0.077, 0)), V((0.0585, YS + TS + 0.099, 0)), V((0.0675, YS + TS + 0.123, 0))]
    if t < a: lin(t, s0, a, (0.060, YS + TS + 0.12, 0.030), (0.045, YS + TS + 0.12, 0.030), (0.012, YS + TS + 0.095, 0), (0.0, YS + TS + 0.095, 0), f0=34, dof=((0.018, YS + TS + 0.095, 0), 10))
    elif t < b: u = span(t, a, b) * 2; i = min(1, int(u)); f = sm(clamp((u - i) * 1.6 - 0.4)); g = F[i].lerp(F[i + 1], f); CAM(t, [(0, g + V((-0.022, -0.030, 0.052)), g, 34)], up=(0, 1, 0.4))
    else: lin(t, b, s1, (0.020, YS + TS + 0.040, 0.075), (0.010, YS + TS + 0.050, 0.092), (0.030, YS + TS + 0.095, 0), f0=44, up=(0, 1, 0.25))
@group("e_proof")
def e_proof(t, s0, s1): shaft(False); H["in"].location = (0.07, YS + TS + 0.09, 0.12); behind(0.55 - 0.45 * ease(t, s0 + 0.6, s1)); lin(t, s0, s1, (0.0, YS + TS + 0.088, 0.120), (0.0, YS + TS + 0.088, 0.145), (0.0, YS + TS + 0.098, 0), f0=58, up=(0, 1, 0.1)); EXP(0.4)
@group("e_back")
def e_back(t, s0, s1):
    k = "e_back"; a = WW(k, "Behind", frac=0.27) - 0.1; b = WW(k, "And", frac=0.62) - 0.1; shaft(); pose_robot(YE - 0.095, 0, 0.0, led=0); yb = YS + TS; EXP(0.4)
    if t < a: shaft_open(True); side_light(0.8, YS + 0.1); pose_snake(0.19, 0, 0, z=HO[1], x=HO[0], light=0.4); q = ease(t, s0, a); pose_snake(0.19, 2.75 * q, 0.25 * q, z=HO[1], x=HO[0], light=1.0); lin(t, s0, a, (0.30, yb + 0.12, 0.165), (0.27, yb + 0.12, 0.155), (0, yb + 0.05, 0.090), f0=34, up=UP)
    elif t < b: show_only("SH"); H["in"].location = (0.06, yb + 0.07, 0.185); behind(0.16); g = V((PINS[1], yb + 0.008, 0.156)); lin(t, a, b, (0.000, yb + 0.080, 0.150), (-0.012, yb + 0.066, 0.153), g.lerp(V((0, yb, 0.156)), 0.45), g.lerp(V((0, yb, 0.156)), 0.25), f0=42, dof=(g, 9))
    else: show_only("SH"); H["in"].location = (0.085, yb + 0.030, 0.10); behind(0.14); lin(t, b, s1, (-0.075, yb + 0.105, 0.115), (-0.045, yb + 0.105, 0.110), (0.02, yb, 0.10), f0=46)
@group("e_never")
def e_never(t, s0, s1): shaft(False); yb = YS + TS; H["in"].location = (lerp(-0.09, 0.09, span(t, s0, s1)), yb + 0.022, 0.12); behind(0.10); lin(t, s0, s1, (-0.070, yb + 0.050, 0.075), (-0.052, yb + 0.050, 0.078), (0.030, yb, 0.115), f0=44); EXP(0.35)
@group("e_second")
def e_second(t, s0, s1): m = WW("e_second", "The", frac=0.28); shaft(False); H["in"].location = (0.03, YS + TS + 0.03, 0.15); behind(0.6 * (1 - 0.93 * ease(t, KE("e_second") - 1.6, s1))); CAM(t, [(s0, (0.0, YS + TS + 0.035, 0.105), (0.0, YB, 0.100), 60), (s1, (0.0, YS + TS + 0.092, 0.100), (0.0, YB, 0.098), 46)]); EXP(0.4)
@group("e_else")
def e_else(t, s0, s1): m = WW("e_else", "what", frac=0.55); cut(lerp(0.35, 1.0, ease(t, m - 0.5, s1))); line_set("QS", 5.0); g0 = V((0, QS[2][0], QS[2][1])); CAM(t, [(s0, g0 + V((26, 4, 3)), g0, 34), (s1, (285, 60, 96), (0, 0, 44), 38)])

@group("v_team")
def v_team(t, s0, s1):
    m = WW("v_team", "They", 0, frac=0.5) - 0.1; gz("dusk", (0.84, -0.17, -0.40))
    if t < m: lin(t, s0, m, (-250, 290, 24), (-262, 272, 27), (20, -30, 48), f0=38)
    else: lin(t, m, s1, (-24, 150, 7), (-20, 143, 9), (0, 60, 62), f0=46)
@group("v_found")
def v_found(t, s0, s1): names(WW("v_found", "they", frac=0.6), s1, "G");  cut(0.8, 1.0); [setattr(l.data, "energy", e * (4.0 if n == "gallery" else 0.5)) for l, e, n in G["cavlights"]]; CAM(t, [(s0, (74, 34, 30), (0, 20, 36), 36), (s1, (96, 30, 48), (0, 16, 48), 38)])
@group("v_void")
def v_void(t, s0, s1): names(s0 - 1, s1, "G"); names(s0 + 1.1, s1 + 1, "V");  cut(0.55, 0.8); void_set(ease(t, s0 - 0.1, s0 + 1.6)); CAM(t, [(s0, (96, 30, 48), (0, 16, 48), 38), (s1, (80, 24, 56), (0, 17, 54), 38)])
@group("v_how")
def v_how(t, s0, s1): m = WW("v_how", "inside", frac=0.45) - 0.1; gz("day", (0.80, -0.34, -0.50)); EXP(-1.0); lin(t, s0, s1, (28, 129, 3.0), (20, 128, 4.4), (2, 88, 38), f0=48)

def earth(): show_only("EARTH"); world(0, 0, 1, 0); EXP(0.0)
def spot(): d = V((0.30, -0.80, 0.52)).normalized(); return d, d * (ER + 1.9)        # where the particle meets the air
@group("u_space")
def u_space(t, s0, s1):
    k = "u_space"; hit = WW(k, "hit", frac=0.32); sh = WW(k, "shatter", frac=0.50) - 0.15; mu = WW(k, "Some", frac=0.80); earth(); d, p = spot(); x = d.cross(V((0, 0, 1))).normalized(); up = d; P, Rr, S = [], [], []
    M = Matrix((x, d.cross(x), d)).transposed(); sc = 1.9; tm = sh + 0.1
    ind = (x * -0.35 + d * -1).normalized(); u = clamp((t - (hit - 0.3)) / max(0.3, tm - hit + 0.3)); hd = p - ind * 34 * (1 - u)
    if t < tm + 0.15: P.append(tuple(hd)); Rr.append(aim_rot(ind)); S.append((0.018, 0.018, 7.0))
    for a, b, t0, t1 in H["shd"]:
        q = (t - tm) / 1.6; e = clamp((q - t0) / (t1 - t0))
        if e <= 0: continue
        A_ = p + (M @ a) * sc; B_ = p + (M @ b) * sc; h_ = A_.lerp(B_, e); fade = clamp(1.5 - max(0, q - t1) * 0.35, 0.35, 1); w = 0.0034 * fade; P.append(tuple(h_)); Rr.append(aim_rot(B_ - A_)); S.append((w, w, max(1e-4, (h_ - A_).length * 1.25)))
    H["shw"].set(P[:420], Rr[:420], S[:420]); H["shl"].location = p + d * 0.05; H["shl"].data.energy = 60 * max(0, 1 - abs(t - tm) / 0.35)
    CAM(t, [(s0, p + d * 9 - x * 16 + V((0, 0, 9)), p + d * 1.5, 36), (hit, p + d * 4.0 - x * 9.5 + V((0, 0, 4.0)), p + d * 1.2, 34), (tm + 0.2, p + d * 1.9 - x * 6.4 + V((0, 0, 1.6)), p - d * 0.5, 34), (s1, p + d * 1.1 - x * 5.2 + V((0, 0, 0.9)), p - d * 0.95, 36)], up=tuple(d))
@group("u_hand")
def u_hand(t, s0, s1):
    gz("dusk"); STNQ("HAND"); P = H["hand"]; O = V((150, 210, 0)); act(P, "m_idle_breathe_01", t, loc=O, rz=150); G_ = O + V((0.30, 0.46, 1.24)); hold(P, "R", G_, (-0.4, -0.2, -0.8)); turn_head(P, G_ + V((0.1, 0.1, 0.02))); twist(P["arm"], "Bip01 R Forearm", "Bip01 R Hand", 1.5); hb = bone_head(P["arm"], "Bip01 R Hand"); H["rainh"].set(t, hb, (0.30, 0.30), hb.z + 1.4, hb.z - 1.2, ln=0.6, w=0.0014, speed=2.6, k=0.35); lin(t, s0, s1, hb + V((1.18, 0.74, 0.26)), hb + V((0.98, 0.66, 0.21)), hb + V((-0.05, -0.02, 0.10)), f0=36, dof=(hb, 3.5)); EXP(-1.1)
def stopper(p0, d, r):
    """How far a muon gets: the more stone on its way, the sooner it may stop; the void costs it nothing."""
    if abs(p0.x) > 60: return 1e9
    y = p0.y; z = p0.z; s = 0.0; L_ = 0.0; lim = -math.log(max(1e-3, r)) * 75
    while z > -6 and s < 260:
        inside = 0 < z < 138 and abs(y) < (138 - z) / SLOPE; vd = abs((y - VOID[0]) / 20.5) < 1 and abs(z - VOID[1]) < 6.0
        if inside and not vd: L_ += 2.0
        if L_ > lim: return s
        s += 2.0; y += d.y * 2.0; z += d.z * 2.0
    return 1e9
@group("u_stone")
def u_stone(t, s0, s1):
    k = "u_stone"; a = WW(k, "So", frac=0.33) - 0.1; b = WW(k, "count", frac=0.60) - 0.1
    if t < a: cut(0.7, 0.8); STNQ("RAINC"); void_set(0.45); H["rainc"].set(t, (XC + 1.6, 6, 0), (0.6, 118), 172, -2, ln=20, w=0.075, speed=62, stop=stopper); lin(t, s0, a, (228, 40, 72), (205, 36, 68), (0, 4, 58), f0=38)
    elif t < b: show_only("Q", "PLT"); EXP(0.45); H["qkey"].data.energy = 80; H["rainq"].set(t, (-0.2, 0.05, 0), (1.3, 1.0), 4.2, -0.05, ln=0.8, w=0.0020, speed=3.6); lin(t, a, b, (-1.9, 1.75, 1.05), (-1.6, 1.45, 0.92), (-0.2, -0.1, 0.35), f0=46)
    else: show_only("HAND"); vis(H["hand"], False); EXP(0.0); world(0, 0, 1, 0); plate_at(span(t, b, s1 - 0.8)); H["film"].location = (0, 0, 0); lin(t, b, s1, (0.10, -1.35, 0.02), (0.02, -1.05, 0.01), (0, 0, 0), f0=40)
@group("u_three")
def u_three(t, s0, s1):
    names(WW("u_three", "pointed", frac=0.6), s1, "V")
    m = WW("u_three", "All", frac=0.5); cut(0.55, 0.7); void_set(0.35 + 0.65 * ease(t, m + 0.6, m + 1.6)); vis(H["hand"], True)
    for i in range(3): a = m - 0.35 + i * 0.45; H["cones"][i * 2][0].hide_render = H["cones"][i * 2 + 1][0].hide_render = t < a; mat_val(H["cones"][i * 2][1], 0.22 * ease(t, a, a + 0.6))
    CAM(t, [(s0, (190, 80, 52), (0, 34, 40), 38), (s1, (128, 58, 56), (0, 24, 48), 38)])
@group("u_trust")
def u_trust(t, s0, s1): show_only("HAND"); vis(H["hand"], False); world(0, 0, 1, 0); plate_at(1.0); H["film"].location = (0, 0, 0); lin(t, s0, s1, (0.06, -0.72, 0.05), (0.03, -0.46, 0.045), (0.02, 0, 0.04), f0=38)
@group("u_nfc")
def u_nfc(t, s0, s1): vis(H["hand"], True); gz("day", (0.80, -0.34, -0.50)); EXP(-1.0); lin(t, s0, s1, (14, 152, 13), (9, 143, 16), (0, 100, 21), f0=40)
@group("u_real")
def u_real(t, s0, s1): gz("day", (0.80, -0.34, -0.50)); EXP(-1.0); lin(t, s0, s1, (9, 143, 16), (6, 138, 17), (0, 100, 21), f0=40)

@group("b_big")
def b_big(t, s0, s1): names(s0 + 0.3, s1, "V"); names(WW("b_big", "above", frac=0.7) - 0.1, s1, "G");  cut(0.75, 1.0); void_set(1.0); CAM(t, [(s0, (150, 70, 40), (0, 14, 48), 38), (s1, (104, 26, 58), (0, 15, 54), 38)])
@group("b_room")
def b_room(t, s0, s1): cut(0.5, 0.6); void_set(1.0); CAM(t, [(s0, (90, 24, 60), (0, 17, 58), 36), (s1, (56, 20, 62), (0, 18, 60), 34)])
@group("k_unknown")
def k_unknown(t, s0, s1):
    k = "k_unknown"; a = WW(k, "several", frac=0.30) - 0.25; b = WW(k, "level", frac=0.43) - 0.25; c = WW(k, "sloping", frac=0.52) - 0.25; d = WW(k, "It", 2, frac=0.62) - 0.1; cut(0.6, 0.8); sp = ease(t, a, a + 0.6) - ease(t, b, b + 0.6); void_set(1.0, math.radians(26) * (ease(t, c, c + 0.8) - ease(t, d + 0.4, d + 1.6)), sp)
    CAM(t, [(s0, (84, 26, 56), (0, 17, 56), 38), (d, (80, 14, 58), (0, 17, 56), 38), (s1, (140, -10, 74), (0, 8, 52), 38)])
@group("k_none")
def k_none(t, s0, s1): cut(0.42, 1.0); void_set(0.7); CAM(t, [(s0, (60, 36, 40), (0, 22, 50), 40), (s1, (74, 6, 46), (0, 12, 52), 40)])
@group("k_sound")
def k_sound(t, s0, s1): gz("dusk", (0.86, -0.34, -0.34)); EXP(-0.75); lin(t, s0, s1, (-13, 124.5, 3.4), (-7, 124.0, 4.0), (0, 108, 9.0), f0=48)
# ---------------------------------------------------------------- the ending: an answer to each mystery, first the marks, then the void
FIG = [V((0.0675, YS + TS + 0.123, 0)), V((0.0585, YS + TS + 0.099, 0)), V((0.0495, YS + TS + 0.077, 0))]      # read from right to left: 100, 20, 1
def marks(k=0.40): shaft(False); EXP(0.45); H["in"].location = (-0.03, YS + TS + 0.13, 0.05); behind(k)
@group("i_open")
def i_open(t, s0, s1): marks(0.42); CAM(t, [(s0, (-0.015, YS + TS + 0.050, 0.105), (0.015, YS + TS + 0.095, 0), 50), (s1, (0.035, YS + TS + 0.060, 0.082), (0.052, YS + TS + 0.100, 0), 46)], up=(0, 1, 0.25))
@group("i_marks")
def i_marks(t, s0, s1):
    k = "i_marks"; a, b, c, d = (WW(k, w, 1 if w == "one" else 0, frac=f) - 0.12 for w, f in (("a", 0.30), ("twenty", 0.42), ("one", 0.50), ("Together", 0.60))); marks(0.38); wide = ((0.030, YS + TS + 0.050, 0.088), (0.052, YS + TS + 0.100, 0), 44)
    q = lambda i: (tuple(FIG[i] + V((-0.020, -0.030, 0.050))), tuple(FIG[i]), 36); CAM(t, [(s0, *wide), (a, *q(0)), (b - 0.35, *q(0)), (b + 0.15, *q(1)), (c - 0.35, *q(1)), (c + 0.15, *q(2)), (d, *q(2)), (d + 1.2, *wide), (s1, (0.026, YS + TS + 0.046, 0.094), (0.052, YS + TS + 0.100, 0), 44)], up=(0, 1, 0.3))
    for i, (x, t0, t1, dx) in enumerate((("100", a + 0.25, b, 120), ("20", b + 0.25, c, 120), ("1", c + 0.25, d, 120), ("100", d + 1.0, s1, 90), ("20", d + 1.15, s1, 0), ("1", d + 1.3, s1, -90))): tag(FIG[i % 3], x, t0, t1, dx or 10, -150 if i < 3 else -170)
@group("i_match")
def i_match(t, s0, s1):
    m = WW("i_match", "And", frac=0.42) - 0.1; cut(0.9, 1.0); g = ease(t, s0 + 0.2, m) if t < m else 1.0; line_set("QS", 5.0, max(0.02, g)); CAM(t, [(s0, (84, 0, 34), (0, -20, 34), 36), (s1, (118, -16, 50), (0, -26, 42), 38)])
@group("i_note")
def i_note(t, s0, s1): marks(0.36); lin(t, s0, s1, (0.055, YS + TS + 0.118, 0.040), (0.045, YS + TS + 0.050, 0.098), (0.056, YS + TS + 0.100, 0), (0.054, YS + TS + 0.100, 0), f0=40, up=(0, 1, 0.3))
@group("i_void")
def i_void(t, s0, s1): cut(0.6, 0.9); void_set(0.55 + 0.45 * ease(t, s0, s0 + 1.2)); lin(t, s0, s1, (120, 40, 62), (52, 24, 60), (0, 14, 56), (0, 18, 60), f0=38)
# ---- one: treasure
def tre(key=130, cam=(0.5, 0.6, 1.9), ce=26, ex=0.30): show_only("TRE"); world(0, 0, 1, 0.0); EXP(ex); H["tkey"].data.energy = key; H["ttop"].data.energy = key * 0.45; H["tcam"].location = cam; H["tcam"].data.energy = ce
@group("i_gold")
def i_gold(t, s0, s1):
    k = "i_gold"; a = WW(k, "Tutankhamun", frac=0.18) - 0.15; b = WW(k, "more", frac=0.52) - 0.15; c = WW(k, "coffin", frac=0.78) - 0.35
    if t < a: tre(130 * ease(t, s0 - 0.2, s0 + 0.9), (-0.6, 5.0, 1.0), 12); lin(t, s0, a, (0.55, 4.55, 1.42), (0.35, 4.75, 1.40), (0.0, 6.5, 1.10), f0=40)
    elif t < b: tre(110, (-0.9, 4.6, 1.7), 10); lin(t, a, b, (-0.62, 4.85, 1.52), (-0.72, 5.05, 1.55), (-1.32, 6.35, 1.42), f0=34, dof=((-1.32, 6.3, 1.5), 5))
    elif t < c: tre(130, (0.2, 1.4, 1.6), 16); lin(t, b, c, (1.05, 1.0, 1.05), (0.15, 1.15, 1.10), (0.9, 4.2, 0.45), (-1.4, 4.2, 0.45), f0=44)
    else: tre(130, (-0.7, 4.3, 1.5), 9); lin(t, c, s1, (-0.95, 3.75, 1.18), (-0.62, 4.55, 1.10), (0.02, 4.75, 0.60), (0.0, 5.12, 0.62), f0=42)
@group("i_more")
def i_more(t, s0, s1):
    k = "i_more"; a = WW(k, "So", frac=0.56) - 0.12
    if t < a: gz("dusk"); lin(t, s0, a, (330, 250, 14), (310, 236, 17), (-40, -30, 62), f0=36)
    else: tre(140, (0.5, 0.6, 1.9), 26); CAM(t, [(a, (0.10, 2.2, 1.40), (0, 6.2, 0.95), 44), (s1, (0.18, 0.05, 1.70), (0, 5.4, 0.72), 50)])
@group("i_throne")
def i_throne(t, s0, s1): tre(95, (0.2, 3.1, 1.7), 16, 0.40); lin(t, s0, s1, (0.35, 3.15, 1.20), (0.78, 2.95, 1.30), (1.72, 4.60, 0.78), f0=46, f1=42)
@group("i_but")
def i_but(t, s0, s1):
    m = WW("i_but", "Khufu", frac=0.32) - 0.12
    if t < m: tre(130 * (1 - ease(t, s0 + 0.3, m)), (0.5, 0.6, 1.9), 22 * (1 - ease(t, s0 + 0.5, m)) + 0.2); lin(t, s0, m, (0.18, 0.05, 1.70), (0.18, -0.2, 1.72), (0, 5.4, 0.72), f0=50)
    else: show_only("COF"); world(0, 0, 1, 0.0); EXP(0.45); H["kkey"].data.energy = 300; CAM(t, [(m, (-1.75, 4.4, 1.55), (0.7, 8.1, 0.60), 46), (s1, (-0.35, 6.55, 2.15), (0.88, 8.15, 0.35), 40)])
# ---- two and three: another gallery, or a gap
@group("i_hall")
def i_hall(t, s0, s1):
    m = WW("i_hall", "Or", frac=0.58) - 0.12
    if t < m: show_only("HALL"); world(0, 0, 1, 0.0); EXP(0.25); y = lerp(1.0, 4.4, span(t, s0, m)); H["hkey"].location = (0.1, y + 5.0, 1.9); H["hkey"].data.energy = 95; H["hk2"].location.y = y + 13; H["hk2"].data.energy = 190; CAM(t, [(0, (0.0, y, 1.62), (0, y + 8.2, 3.3), 56)], up=RUP, shake=0.003)
    else: cut(0.9, 1.0); void_set(0.85); lin(t, m, s1, (66, 34, 46), (74, 22, 50), (0, 20, 48), f0=38); tag((XC, 18, 61), "A gap?", m + 0.3, s1, 110, -110); tag((XC, 20, 36), "Grand Gallery", m + 0.6, s1, 120, 110)
# ---- four, and the best estimate: the ramp
@group("i_best")
def i_best(t, s0, s1):
    k = "i_best"; a = WW(k, "close", frac=0.28) - 0.1; b = WW(k, "giant", frac=0.60) - 0.2; c = WW(k, "Somebody", frac=0.76) - 0.1; cut(1.0, 1.2); void_set(0.9 * (1 - 0.65 * ease(t, c, c + 1.0))); kbeams(t >= b)
    if t >= c: line_set("RP", 3.0, ease(t, c, s1 - 0.2))
    CAM(t, [(s0, (110, 30, 62), (0, 14, 54), 38), (a, (92, 18, 60), (0, 6, 54), 38), (b, (52, -4, 56), (0, -8, 54), 36), (c, (50, -4, 57), (0, -7, 54), 36), (s1, (82, 14, 66), (0, 8, 58), 38)])
    tag((XC + 1, -11, 46), "King's Chamber", a + 0.3, c, -110, 90); tag((XC + 1, -11, 57), "Granite roof beams", b + 0.3, c, -120, -110); tag((XC + 1, 16, 62), "The Big Void", a, b, 110, -110)
@group("i_ramp")
def i_ramp(t, s0, s1):
    k = "i_ramp"; a = WW(k, "Egyptologist", frac=0.28) - 0.12; b = WW(k, "haul", frac=0.66) - 0.5; c = WW(k, "then", frac=0.84) - 0.12; y = 7.2 + (t - s0) * 0.20
    if t < a: cut(0.9, 1.1); void_set(0.5 * (1 - ease(t, s0, s0 + 0.9))); kbeams(); ramp_open(); cbeam_at(0.30 + 0.35 * span(t, s0, a)); lin(t, s0, a, (82, 14, 66), (64, 12, 64), (0, 8, 58), (0, 10, 60), f0=38); return
    show_only("RAMP"); world(0, 0, 1, 0.0); EXP(0.40)
    if t < b: ramp_mode(True); sled_at(y); H["rkey"].location = (0.4, y - 4.6, 2.6); aim_l(H["rkey"], (0, y, 0.8)); H["rkey"].data.energy = 70; lin(t, a, b, (-0.98, y - 5.0, 1.15), (-0.85, y - 4.6, 1.30), (0.12, y, 0.95), f0=48, up=RUP)
    elif t < c: ramp_mode(True); sled_at(y); H["rkey"].location = (0.3, y + 5.6, 2.5); aim_l(H["rkey"], (0, y, 0.8)); H["rkey"].data.energy = 60; lin(t, b, c, (0.98, y + 5.2, 0.72), (0.92, y + 4.9, 0.85), (-0.05, y + 0.4, 0.85), f0=46, up=RUP)
    else: ramp_mode(False); H["rkey"].location = (0.4, 3.0, 2.6); aim_l(H["rkey"], (0, 9, 0.6)); H["rkey"].data.energy = 45 * (1 - 0.55 * ease(t, c + 0.2, s1)); lin(t, c, s1, (0.15, 3.4, 1.35), (0.10, 3.9, 1.20), (0, 9.5, 0.75), f0=52, up=RUP)
@group("i_inside")
def i_inside(t, s0, s1):      # what a robot's camera would find
    show_only("RAMP"); world(0, 0, 1, 0.0); EXP(0.55); ramp_mode(False); u = span(t, s0, s1 + 0.3); y = 3.4 + 7.4 * u; H["rcam"].location = (0.10, y + 0.12, 0.66); H["rcam"].data.energy = 52; sw = 0.5 * math.sin((t - s0) * 0.62); CAM(t, [(0, (0.10 * math.sin(t * 0.5), y, 0.52), (sw, y + 5.2, 0.72 + 0.10 * math.sin(t * 0.8)), 62)], up=RUP, shake=0.006); pov(0.75)
@group("z_end")
def z_end(t, s0, s1):
    k = "z_end"; a = WW(k, "how", frac=0.58) - 0.15
    if t < a: cut(1.0, 1.4); kbeams(); ramp_open(); line_set("QS", 5.0); lin(t, s0, a, (120, 30, 72), (215, 56, 88), (0, 6, 56), (0, 2, 48), f0=38)
    else: gz("dusk"); lin(t, a, s1, (300, 330, 70), (345, 380, 92), (-60, -70, 46), f0=38); EXP(-0.95 - 1.1 * ease(t, s1 - 1.8, s1))
