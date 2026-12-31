# The shots, keyed to the voice lines; the plan with the reason for every cut is ../STORYBOARD.md.  t = film time, s0..s1 = this line.
U4 = V((-285, 8, 42))
def fires(k, day=False): [setattr(l.data, "energy", e * k * (1 + .18 * noise.noise(V((NOW["t"] * 3, i, 0))))) for i, (l, e) in enumerate(zip(ST["fire"], (260000, 90000, 30000)))]; setv(ST["glowm"], "amt", .8 * min(1, k * 2))
def smoke(t, k=1.0, hot=1.0, t0=-1e9, day=False, fast=1.0):
    setv(ST["smk"], "t", t * .12); setv(ST["smh"], "t", t * .32); setv(ST["smh"], "hot", hot * 1.2); setv(ST["smk"], "amt", .7 * k); setv(ST["smh"], "amt", .75 * clamp(hot)); ST["pl"].at(t, (-287, 14, 56), (0, 0, (7.0 if day else 9) * fast), 22 / fast, 8 if day else 9, 40 if day else 46, .13 if day else .16, (-9, -5, 0) if day else (7, 5, 0), t0); ST["ph"].at(t, (-286, 12, 44), (0, 0, 8 * fast), 7 / fast, 7, 17, .15, (2, 1, 0), t0)
def ruin_night(t): stage("SITE", "SITE1"); site_night(); fires(.55); EXP(.7)
def mapsmoke(t, t0, k=1.0, hot=1.0): setv(bpy.data.materials["mplm"], "t", t * .2); setv(bpy.data.materials["mphm"], "t", t * .4); setv(bpy.data.materials["mplm"], "amt", .6 * k); setv(bpy.data.materials["mphm"], "amt", .6 * clamp(hot)); X["mpl"].at(t, (0, 6, 40), (0, 0, 9), 9, 3, 13, .20, (2, 2, 0), t0); X["mph"].at(t, (0, 5, 30), (0, 0, 9), 3.6, 2.5, 7, .22, (0, 0, 0), t0)
# ================= the hook: outside -> down through the MAP -> the room
@group("h_room")
def h_room(t, s0, s1):
    a_, b_ = w("h_room", "there", 0, .33), w("h_room", "where", 0, .62)
    def a(x, y): ruin_night(t); cam(t, x, y, (-352, 168, 92), (-338, 142, 80), U4, f0=46); smoke(t + 60)
    def b(x, y): cutset(t, "CUT1", "CUT2", key=.8); MAP(t, [(x, 0, 30, 84), (x + .25, 0, 30, 82), (y, 26, 8.2, 9)]); CT["glow"][3].data.energy = 260
    def d(x, y): u = span(t, x, y); room(t, torch=((2.5 - .5 * u, -2.9, 1.8), (-.4 + .4 * u, -.2, .7)), e=1000 * sm(u * 6)); cam(t, x, y, (1.15, -3.05, 1.35), (.75, -2.6, 1.15), (.05, 0, .85), f0=46)
    seq(t, s0, s1, (0, a), (a_, b), (b_, d))
@group("h_thing")
def h_thing(t, s0, s1):
    k = w("h_thing", "like", 0, .62)
    def a(x, y): u = span(t, x, y); room(t, "RDUST", torch=((-2.4 + 1.2 * u, -2.9, 1.75), (-.5 + .9 * u, -.2, .85)), e=800, fill=14); dust_at(t); cam(t, x, y, (-1.5, -3.0, 1.45), (-.9, -2.75, 1.25), (.1, 0, .85), f0=44)
    def b(x, y): room(t, "RDUST", torch=((-1.9, -2.6, .9), (.1, -.4, .45)), e=900, fill=26); dust_at(t); cam(t, x, y, (-.75, -2.35, .30), (-.35, -2.2, .28), (.1, -.2, .62), f0=44); dof((0, -1.0, .5), 5.6)
    seq(t, s0, s1, (s0, a), (k, b))
def visitor(t, x, walk=True, frm=(-4.6, -1.9), to=(-2.35, -1.75), rz=80, spd=.62):
    """The masked man walks in along the corridor and stops in front of the Foot, his torch on it."""
    P = Q["a"]; d = math.hypot(to[0] - frm[0], to[1] - frm[1]); q = min(1, (t - x) * spd / d) if walk else 1; p = (lerp(frm[0], to[0], q), lerp(frm[1], to[1], q), 0)
    if q < 1: pose(P, "m_walk_slow_01", t, loc=p, rz=rz)
    else: pose(P, "m_idle_breathe_01", t, loc=p, rz=rz)
    h = V(p) + V((.42, -.10, 1.18)); hold(P, "R", h + V((-.05, -.02, -.02)), None); grip(P, "R", .9); mask_tick(P); Q["torch"].matrix_world = Matrix.Translation(h) @ (FOOT - h).to_track_quat("Y", "Z").to_matrix().to_4x4(); return h + (FOOT - h).normalized() * .14
@group("h_what")
def h_what(t, s0, s1):
    k = w("h_what", "And", 0, .60)
    def a(x, y): h = visitor(t, x - .8); room(t, "RP", "RDUST", torch=(h, FOOT), e=620, ang=40, fill=30, rim=130); dust_at(t); cam(t, x, y, (2.7, -3.05, 1.5), (2.35, -2.95, 1.45), (-.7, -.7, 1.0), f0=46)
    def b(x, y): h = visitor(t, x, False); room(t, "RP", torch=(h, FOOT + V((0, 0, .2 * math.sin(t))),), e=620, ang=40, fill=34, rim=120); q = Q["a"]; cam(t, x, y, (-1.25, -2.65, 1.62), (-1.45, -2.5, 1.62), (-2.33, -1.75, 1.60), f0=26); dof((-2.3, -1.75, 1.6), 3.5); RM["pop"].data.energy = 10
    seq(t, s0, s1, (s0, a), (k, b))
# ================= the building
def crew(t, on=(0, 1, 2)):
    for i, (p, rz, cl) in enumerate((((-30.5, 3.0, 14.0), 20, "m_idle_look_around_01"), ((29.6, 3.0, 14.0), -20, "m_documents_check"), ((-9.9, 1.2, 35.6), 60, "m_idle_neutral_01"))): pose(Q["c"][i], cl, t, loc=p, rz=rz)
@group("a_cut")
def a_cut(t, s0, s1):
    k = w("a_cut", "And", 0, .42)
    def a(x, y): stage("SITE", "SITE0"); site_night(moon=.6); EXP(1.0); cam(t, x, y, (-345, 172, 96), (-326, 128, 78), (-283, 8, 44), f0=44)
    def b(x, y): cutset(t, "CUT0", "CUTP", power=1, key=.7); crew(t); setv(CT["core"], "amt", .22); MAP(t, [(x, 0, 28, 104), (y, 0, 29, 86)])
    seq(t, s0, s1, (s0, a), (k, b))
@group("a_layers")
def a_layers(t, s0, s1):
    r, u, d = w("a_layers", "Below", 0, .22), w("a_layers", "under", 0, .42), w("a_layers", "dark", 0, .62); cutset(t, "CUT0", "CUTP", power=1, key=.55); crew(t); setv(CT["core"], "amt", .22 + .25 * ease(t, r, r + 1)); MAP(t, [(s0, 0, 29, 86), (s0 + .9, 0, 50, 40), (r, 0, 48, 38), (r + 1.0, 0, 22, 27), (u, 0, 21, 26), (u + 1.3, 1, 7.5, 22), (s1, 2, 6.6, 19)]); lab(t, (-3.5, 11, 60), "THE HALL", s0 + .9, r + .1); lab(t, (3.0, 0, 20.5), "THE REACTOR", r + .6, u + .1); lab(t, (-1.5, 1, 7.3), "THE DARK ROOMS", d, s1)
@group("a_night")
def a_night(t, s0, s1):
    b = w("a_night", "exploded", 0, .90, -.05); k = w("a_night", "At", 0, .45)
    if t < b: stage("SITE", "SITE0"); site_night(moon=.6); EXP(.85)
    else: q = t - b; stage("SITE", "SITE1"); site_night(moon=.4); fires(2.6 * math.exp(-q * 1.2) + .7); smoke(t, 1, 2.4 * math.exp(-q * .7) + 1, b - .05, fast=2.0); EXP(.6 + .9 * math.exp(-q * 6)); fill(t, b, (255, 210, 140), .16)
    sh = .9 * math.exp(-max(0, t - b) * 1.5) if t > b else 0; cam(t, s0, s1, (-372, 196, 88), (-348, 168, 76), (-280, 8, 52), f0=46, shake=sh, sf=9)
def unbroken(k=True):
    """Before the plate comes down: the plate is still up, room 305 is still empty."""
    o = bpy.data.objects["OR1"]; o.location = (0, 0, 15.3); o.rotation_euler = (0, 0, 0); [setattr(bpy.data.objects[n], "hide_render", k) for n in ("rb1", "rb2", "h305")]
@group("a_lid")
def a_lid(t, s0, s1):
    f, d = w("a_lid", "flew", 0, .42), w("a_lid", "came", 0, .78); e = CT["E1"]; cutset(t, "CUT1", "CUTF", key=.5); q = span(t, f - .15, d + .55); up = span(t, f - .15, f + .85); z = 28.3 + 17 * (1 - (1 - up) ** 2) if t < d - .1 else lerp(45.3, 30.3, span(t, d - .1, d + .55) ** 1.8); a = lerp(0, 75, sm(span(t, f + .3, d + .55))); set_run(0, 1); unbroken()
    e.location = (1.4 * q, 0, z); hit = max(0, t - d - .55); e.rotation_euler = (0, math.radians(a + (2.5 * math.exp(-hit * 5) * math.sin(hit * 22) if hit else 0)), 0); X["mapsh"].at(t - f); X["maps2"].at(t - f - .1); k = clamp((t - f + .15) * 5); X["mfire"].data.energy = 9000 * k * (.6 + math.exp(-max(0, t - f))); mapsmoke(t, f - .1, 1, 1.5)
    if t < f - .10: stage("CUTB", "CUT0"); setv(CT["core"], "amt", .7); lights_on(.25)
    fill(t, f - .10, (255, 204, 128), .14)
    if t < f - .15: e.location = (0, 0, 28.3 + .10 * noise.noise(V((t * 14, 0, 0)))); X["mfire"].data.energy = 1500
    j = (.5 * math.exp(-max(0, t - f) * 1.6) if t > f - .1 else .10) + (.45 * math.exp(-hit * 4) if hit else 0); x_, z_, h_ = MAP(t, [(s0, 0, 27, 44), (f - .1, 0, 28, 40), (f + 1, 0, 37, 52), (s1, 1, 32, 40)]); o = W_["cam"]; o.location.x += j * noise.noise(V((t * 11, 1, 1))); o.location.z += j * noise.noise(V((t * 11, 2, 1))); lab(t, (e.location.x, 0, e.location.z), "1,000 TONNES", w("a_lid", "thousand", 0, .2), f + .1)
@group("a_floor")
def a_floor(t, s0, s1):
    p = w("a_floor", "punched", 0, .42, -.05); o = bpy.data.objects["OR1"]; cutset(t, "CUT1", "CUTF", key=.5); set_run(0, 1); u = span(t, p, p + .42) ** 2; z = lerp(15.3, 11.35, u); o.location = (-.6 * u, 0, z); o.rotation_euler = (0, math.radians(4 * u), 0); hit = max(0, t - p - .42); X["mfire"].data.energy = 5000; mapsmoke(t, s0 - 20, .45, .8); X["mapsh"].at(-1); X["maps2"].at(-1)
    [setattr(bpy.data.objects[n], "hide_render", t < p + .30) for n in ("rb1", "rb2", "h305")]; setv(bpy.data.materials["mplm"], "amt", .5); X["mpl"].at(t, (0, 2.5, 9.5), (0, 0, 2.2), 3.4, 1.2, 4.4, .9, (0, 0, 0), p + .25, p + .8)
    MAP(t, [(s0, 0, 16.5, 23), (p, 0, 15, 21), (p + .6, 0, 12, 17), (s1, 0, 11.4, 15)]); q = W_["cam"]; q.location.z += .28 * math.exp(-hit * 5) * math.sin(hit * 40) if hit else 0
@group("a_name")
def a_name(t, s0, s1): cutset(t, "CUT1", "CUTF", key=.45); set_run(0, 1); X["mfire"].data.energy = 3500; mapsmoke(t, s0 - 20, .25, .4); X["mapsh"].at(-1); X["maps2"].at(-1); CT["glow"][0].data.energy = 160; MAP(t, [(s0, 0, 11.4, 15), (s1, 2.5, 10.8, 9.5)]); lab(t, (4.5, 1, 10.6), "ROOM 305", w("a_name", "three" if 0 else "305", 0, .5), s1)
# ================= up, and down
@group("b_up")
def b_up(t, s0, s1):
    h = w("b_up", "Helicopters", 0, .42); stage("SITE", "SITE1", "HELI"); site_day(); fires(.12); smoke(t + 60, .55, .12, day=True); EXP(-.1); setv(X["sandm"], "t", t * .3); setv(X["sandm"], "amt", 0)
    def path_(i, q): return V((-285 + (q - (2.2 + i * 2.6)) * 17, 22 + 9 * i, 98 + 8 * i))
    q = t - h + 1.1; [heli(i, path_(i, q), -118, t, 3) for i in range(3)]
    for i, b in enumerate(X["bags"]): k = i // 8; t0 = 1.9 + k * 2.6 + (i % 8) * .13; v = q - t0; p = path_(k, t0); b.hide_render = v < 0 or v > 3.6; b.location = p + V((13 * v * .8, (i % 3 - 1) * .8, -4.9 * v * v - 2)); b.rotation_euler = (v * 3 + i, v * 2, i)
    if q > 1.9: setv(X["sandm"], "amt", .5)
    X["sand"].at(q, (-284, 20, 94), (4, 0, -26), 2.2, 1.4, 7, .06, (0, 0, 0), 1.9)
    def a(x, y): cam(t, x, y, (-228, 118, 70), (-222, 122, 72), (-286, 10, 62), (-286, 10, 78), f0=50)
    def b(x, y): cam(t, x, y, (-226, 132, 92), (-232, 124, 88), (-284, 18, 84), (-285, 14, 70), f0=48, shake=.4)
    seq(t, s0, s1, (s0, a), (h + 1.2, b))
@group("b_down")
def b_down(t, s0, s1): k = w("b_down", "Down", 0, .85, -.3); cutset(t, "CUT1", "CUTF", key=.6); set_run(.03 * ease(t, k, s1), 0); X["mfire"].data.energy = 1200; mapsmoke(t, s0 - 20, .5, .25); X["mapsh"].at(-1); X["maps2"].at(-1); CT["glow"][0].data.energy = 260 * ease(t, k, s1); MAP(t, [(s0, 0, 47, 42), (s0 + .5, 0, 46, 41), (k, 0, 28, 30), (s1, -.5, 11.2, 13)])
def melt(t, p, x, z, h, **k): cutset(t, "CUT1", key=.40); set_run(p, 0); CT["glow"][0].data.energy = 520 * clamp(p * 6)
@group("b_heat")
def b_heat(t, s0, s1): u = span(t, s0, s1); cutset(t, "CUT1", key=.42); set_run(.03 + .05 * u, 0); CT["glow"][0].data.energy = 260 + 240 * u; MAP(t, [(s0, -.5, 11.2, 13), (s1, -3.4, 10.4, 6.8)])
@group("b_melt")
def b_melt(t, s0, s1): u = span(t, s0, s1); cutset(t, "CUT1", key=.36); set_run(.08 + .17 * u, 0); CT["glow"][0].data.energy = 500 + 260 * u; MAP(t, [(s0, -3.4, 10.4, 6.8), (s1, 2.6, 10.3, 5.6)])
@group("b_lava")
def b_lava(t, s0, s1): u = span(t, s0, s1); cutset(t, "CUT1", key=.30); set_run(.25 + .055 * u, 0); CT["glow"][0].data.energy = 760; q = ease(t, s0, s1); look((3.2 + 3.4 * q, -4.4 + .4 * q, 12.4 - .4 * q), (6.0 + 1.6 * q, 2.6, 9.5), 34)
@group("b_wax")
def b_wax(t, s0, s1):
    k = w("b_wax", "went", 0, .55)
    def a(x, y): stage("TAB"); sky("black"); EXP(.1); table_show("candle"); table_candle(t - x + .6); TB["key"].data.energy = 1.3; TB["rim"].data.energy = 3; cam(t, x, y, (.13, -.50, .40), (.09, -.42, .38), (.004, 0, .345), (.002, 0, .355), f0=28); dof((0, -.015, .38), 5.6)
    def b(x, y): u = span(t, x, y); cutset(t, "CUT1", key=.36); set_run(.32 + .20 * u, 0); MAP(t, [(x, 5.3, 8.3, 6.6), (y, 5.3, 7.2, 6.0)])
    seq(t, s0, s1, (s0, a), (k, b))
# ================= water
@group("c_water")
def c_water(t, s0, s1):
    b = w("c_water", "Big", 0, .22); f = w("c_water", "Some", 0, .48); cutset(t, "CUT1", key=.62); set_run(.52 + .06 * span(t, s0, s1), 0); lab(t, (-4.5, 0, 3.9), "WATER", b, f + 1); x_ = w("c_water", "explosion", 0, .92, -.02); q = t - x_
    x0, z0, h0 = MAP(t, [(s0, 5.3, 7.2, 6.0), (b, 3, 4.6, 9), (f, 0, 3.6, 15), (x_ - .9, 0, 5.4, 13), (x_ + .5, 0, 22, 52), (s1 + .5, 0, 25, 58)])
    if q > -.05:      # what they were afraid of: drawn as a thought, it never happened
        stage("CUTB", "CUT1", "CUTF"); X["mapsh"].at(q); X["maps2"].at(q); X["mfire"].data.energy = 16000 * math.exp(-max(0, q) * 1.2); setv(bpy.data.materials["mplm"], "t", t * .3); setv(bpy.data.materials["mphm"], "t", t * .6); setv(bpy.data.materials["mplm"], "amt", .75); setv(bpy.data.materials["mphm"], "amt", .8)
        X["mph"].at(t, (0, -1.5, 6), (0, 0, 34), 1.5, 3, 13, .34, (0, 0, 0), x_ - .05); X["mpl"].at(t, (0, 2, 12), (0, 0, 30), 2.6, 4, 16, .36, (0, 0, 0), x_ + .1); o = W_["cam"]; j = 1.0 * math.exp(-max(0, q) * 2); o.location.x += j * noise.noise(V((t * 12, 1, 1))); o.location.z += j * noise.noise(V((t * 12, 2, 1)))
    fill(t, x_, (255, 214, 150), .12)
def wade(t, y0, v=.42, sp=1.5, look_=(0, 0, 1.3)):
    """Three men in the flooded corridor, coming toward -y; torches in their hands."""
    for i, P in enumerate(Q["f"]):
        y = y0 - v * t + i * sp; x = (-.40, .42, .03)[i]; pose(P, "m_walk_slow_01", t, off=i * 23, speed=.8, loc=(x, y, -.03), rz=0); h = V((x - .24, y - .44, 1.20)); hold(P, "R", h + V((0, .06, 0)), None); grip(P, "R"); mask_tick(P); yield i, P, V((x, y, 0)), h
def flood(t, e=90, back=60, fill=26): FL["fill"].location = (0, 9, 2.45); FL["fill"].rotation_euler = (0, 0, 0); stage("FLOOD", "FP"); sky("black"); EXP(.45); setv(FL["wm"], "t", t); FL["fill"].data.energy = fill; FL["back"].data.energy = back; FL["exit"].data.energy = 0; [setattr(l.data, "energy", e) for l in FL["torch"]]
@group("c_valves")
def c_valves(t, s0, s1):
    k = w("c_valves", "And", 0, .32); j = w("c_valves", "dark", 0, .66, -.35)
    def a(x, y): cutset(t, "CUT1", key=.62); set_run(.58, 0); MAP(t, [(x, 0, 5.4, 13), (y, 4, .9, 5.2)])
    def b(x, y): flood(t, 0, 70, 90); aimlight(FL["fill"], (.5, -3.2, 2.3), (0, 6, 1.0)); stage("FLOOD"); cam(t, x, y, (.35, -3.4, 1.45), (.25, -1.8, 1.25), (0, 8, 1.15), f0=56)
    seq(t, s0, s1, (s0, a), (k + .9, b))
@group("c_three")
def c_three(t, s0, s1):
    q = t - s0; flood(t, 190, 130, 150); aimlight(FL["fill"], (.5, .2, 2.3), (0, 7, 1.2))
    for i, P, p, h in wade(q, 7.2): h.y -= .16; aimlight(FL["torch"][i], h, (p.x * .4 + (.5, -.7, .3)[i] + .25 * math.sin(t * .9 + i), p.y - 5, .75)); k = (w("c_three", "Oleksiy", 0, .28), w("c_three", "Valeri", 0, .52), w("c_three", "And", 0, .76))[i]; e = (w("c_three", "Valeri", 0, .52), w("c_three", "And", 0, .76), s1)[i]; lab(t, p + V((.12, 0, 1.92)), ("OLEKSIY ANANENKO", "VALERI BESPALOV", "BORIS BARANOV")[i], k, e)
    cam(t, s0, s1, (.30, .6, 1.42), (.10, .2, 1.36), (0, 7.4, 1.28), (0, 5.6, 1.3), f0=44)
@group("c_pipe")
def c_pipe(t, s0, s1):
    r, d = w("c_pipe", "It", 0, .55), w("c_pipe", "And", 0, .72)
    def a(x, y): u = span(t, x, y); flood(t, 0, 90, 160); stage("FLOOD"); yy = lerp(1.2, 6.0, u); aimlight(FL["torch"][0], (.35, yy - 1.4, 1.35), (-1.08, yy + 1.0, 1.9)); FL["torch"][0].data.energy = 260; cam(t, x, y, (.45, -.9, 1.35), (.35, 3.4, 1.42), (-1.05, 2.6, 1.80), (-1.0, 7.2, 1.55), f0=48, shake=.03)
    def b(x, y): flood(t, 0, 60, 26); stage("FLOOD"); FL["wheel"].rotation_euler = (0, 0, 0); aimlight(FL["torch"][0], (.7, 4.9, 1.6), (-.8, 6.4, 1.3)); FL["torch"][0].data.energy = 260; cam(t, x, y, (.20, 5.0, 1.48), (.05, 5.2, 1.45), (-.85, 6.4, 1.30), f0=40)
    def c(x, y): u = ease(t, x + .2, y); cutset(t, "CUT1", key=.62); set_run(.58, 0); water(1 - .85 * u); MAP(t, [(x, 0, 3.6, 15), (y, 0, 3.8, 13.5)])
    seq(t, s0, s1, (s0, a), (r, b), (d, c))
@group("c_myth")
def c_myth(t, s0, s1):
    q = t - s0; flood(t, 60, 0, 170); aimlight(FL["fill"], (.5, -2.0, 2.3), (0, 6, 1.1)); FL["exit"].data.energy = 900; aimlight(FL["exit"], (0, 15.5, 1.7), (0, 0, 1.1))
    for i, P in enumerate(Q["f"]): y = 3.0 + .55 * q - i * 1.25; x = (-.1, .42, -.45)[i]; pose(P, "m_walk_slow_01", t, off=i * 23, speed=1.0, loc=(x, y, -.03), rz=180); h = V((x + .22, y + .42, 1.12)); aimlight(FL["torch"][i], h, (x, y + 5, .7))
    cam(t, s0, s1, (.35, -2.7, 1.55), (.2, -1.7, 1.5), (0, 6, 1.2), f0=46)
class _S: st = None
def steam(t, k):
    bpy.context.scene.cycles.transparent_max_bounces = 80   # 34 puffs lie over each other: with fewer the middle turns black
    if not _S.st: _S.st = Plume("stm", 34, smoke_mat("stmm", (.80, .84, .88)), coll("CUT1"), 31)
    setv(bpy.data.materials["stmm"], "t", t * .4); setv(bpy.data.materials["stmm"], "amt", .5 * k); _S.st.at(t, (5.1, 1.1, 4.0), (0, 0, .8), 2.1, .30, .95, .55)
    if k <= 0: [setattr(o, "hide_render", True) for o in _S.st.o]
@group("c_sea")
def c_sea(t, s0, s1): d = w("c_sea", "Some", 0, .28); h = w("c_sea", "hardened", 0, .66); cutset(t, "CUT1", key=.55); set_run(.58 + .24 * span(t, s0, d + 2.4), .92 * ease(t, h - .2, h + 1.6), pile=sst(d + .5, h + .1, t), drip=(span(t, d - .05, d + .5) ** 1.4, 1 - ease(t, h - .5, h + .4), 2.6 * (t - d))); water(.5); steam(t, ease(t, d + .55, d + 1.7) * (1 - .6 * ease(t, h + .5, s1))); MAP(t, [(s0, 0, 4.4, 13), (d, 4.6, 4.7, 6), (s1, 5.1, 4.1, 4.4)])
# ================= the miners, and back up
def miners(t):
    A_, B_ = Q["m"]; pose(A_, "m_work_mid", t, loc=(-.35, 19.9, .05), rz=175); u = t * .55; y = 8.6 - (u % 6.5) * .75; pose(B_, "m_walk_slow_01", t, loc=(0, y + 1.35, .05), rz=0); hold(B_, "L", V((.26, y + .78, .98))); hold(B_, "R", V((-.26, y + .78, .98))); grip(B_, "L"); grip(B_, "R"); TN["cart"].location = (0, y, .09); pk = TN["pick"]; h = A_["arm"].matrix_world @ A_["arm"].pose.bones["Bip01 R Hand"].head; pk.location = h; pk.rotation_euler = (math.radians(60 + 35 * math.sin(t * 5)), 0, 0); [setattr(l.data, "energy", 130 * (1 + .1 * noise.noise(V((t * 6, i, 0))))) for i, l in enumerate(TN["l"])]
@group("d_mine")
def d_mine(t, s0, s1):
    k = w("d_mine", "right", 0, .60)
    def a(x, y): stage("TUN", "TP"); sky("black"); EXP(1.0); miners(t); cam(t, x, y, (.55, 3.0, 1.75), (.50, 3.7, 1.7), (-.02, 9, 1.05), f0=54)
    def b(x, y): cutset(t, "CUT1", "CUT3", key=.6); set_run(.70, .55, pile=1); water(.3); MAP(t, [(x, 6, -8.6, 11), (x + .6, 6, -8.2, 13), (y, 5, -2, 30)]); lab(t, (6, 0, -9.4), "THE TUNNEL", x + .3, y)
    seq(t, s0, s1, (s0, a), (k, b))
@group("d_never")
def d_never(t, s0, s1): h = w("d_never", "stopped", 0, .70); cutset(t, "CUT1", "CUT3", key=.6 - .25 * ease(t, h, s1)); water(.3); set_run(.70 + .06 * span(t, s0, h), .45 + .55 * ease(t, h, s1), pile=1); MAP(t, [(s0, 5, -2, 30), (h - .4, 0, 3.4, 15), (s1, 0, 3.8, 13)])
@group("d_where")
def d_where(t, s0, s1): cutset(t, "CUT1", "CUT3", key=.35 - .15 * ease(t, s0, s1)); water(.3); set_run(.76, 1, pile=1); MAP(t, [(s0, 0, 3.8, 13), (s1, 0, 11, 16)])
@group("e_path")
def e_path(t, s0, s1):
    a, b, c, d, e = (w("e_path", x, n, f) for x, n, f in (("Out", 0, .20), ("Through", 0, .34), ("Along", 0, .52), ("Down", 0, .64), ("And", 0, .84))); K = [(s0, .02), (a, .16), (b, .30), (c, .42), (d, .69), (e, .80), (s1 - .35, 1.0), (s1, 1.0)]; i = max(j for j, q in enumerate(K) if t >= q[0] or j == 0); p = lerp(K[i][1], K[min(i + 1, 7)][1], span(t, K[i][0], K[min(i + 1, 7)][0])) if i < 7 else 1.0
    cutset(t, "CUT1", key=.36); set_run(p, 0); water(.3); MAP(t, [(s0, 0, 11, 16), (a, 1.5, 10.8, 9), (b, 9.6, 10.4, 7), (c, 14, 10.4, 7), (d, 25, 9.2, 7), (e, 26.6, 7.6, 5.6), (s1, 26.4, 7.3, 4.6)])
    lab(t, (3, 0, 10.8), "ROOM 305", a, b); lab(t, (12, 0, 11.2), "2 METERS OF CONCRETE", b + .2, c); lab(t, (19, 0, 10.6), "CORRIDOR", c + .2, d); lab(t, (26.8, 0, 8.9), "CABLE HOLES", d + .1, e); lab(t, (25.0, 0, 7.9), "ROOM 217", e + .2, s1)
# ================= room 217
def team(t, x, y0=0, stop=(-2.2, -1.6), rz=78):
    h = visitor(t, x, True, (-5.2, -1.75), stop, rz); P = Q["b"]; q = min(1, (t - x) * .62 / 3.0); p = (lerp(-6.4, -3.3, q), lerp(-1.1, -1.0, q), 0); pose(P, "m_walk_slow_01" if q < 1 else "m_idle_look_around_02", t, loc=p, rz=rz); return h
@group("e_found")
def e_found(t, s0, s1):
    k = w("e_found", "Their", 0, .58)
    def a(x, y): h = team(t, x - .4); room(t, "RP", "RP2", "RDUST", torch=(h, FOOT), e=560, ang=42, fill=26, rim=150); dust_at(t); cam(t, x, y, (2.6, -2.95, 1.35), (2.2, -2.9, 1.35), (-1.1, -.9, 1.05), f0=48)
    def b(x, y): meter_shot(t, x, y, lerp(.12, 1.02, sm(span(t, x + .15, x + 1.1))))
    seq(t, s0, s1, (s0, a), (k, b))
def meter_shot(t, x, y, v):
    room(t, "RMET", torch=((-1.2, -3.0, 2.0), (.2, -1.6, .9)), e=420, fill=30, rim=20, ang=60); e = X["meter"]; e.location = (-.55, -2.05, 1.05); e.rotation_euler = (math.radians(-16), 0, math.radians(-8 + 1.2 * math.sin(t * 1.7))); e.scale = (1.35,) * 3; needle(v + (.012 * noise.noise(V((t * 30, 0, 0))) if v > .05 else 0)); cam(t, x, y, (-.60, -2.62, 1.20), (-.58, -2.54, 1.18), (-.50, -2.0, 1.04), f0=34, shake=.012, sf=1.4); dof((-.55, -2.06, 1.05), 3.2)
@group("e_dose")
def e_dose(t, s0, s1):
    k, r = w("e_dose", "Stay", 0, .42), w("e_dose", "and", 0, .68)
    def a(x, y): u = span(t, x, y); room(t, "RDUST", torch=((2.4, -2.7, 1.9), (0, -.3, .75)), e=900, fill=18); dust_at(t); cam(t, x, y, (.9, -2.75, 1.05), (.55, -2.2, .98), (.05, -.2, .80), f0=44)
    def b(x, y): h = visitor(t, x, False); room(t, "RP", "RDUST", torch=(h, FOOT), e=560, ang=42, fill=24, rim=150); dust_at(t); cam(t, x, y, (-3.7, -2.75, 1.72), (-3.45, -2.55, 1.70), (-.2, -.5, .95), f0=42)
    seq(t, s0, s1, (s0, a), (k, b))
@group("e_feel")
def e_feel(t, s0, s1): h = visitor(t, s0, False); room(t, "RP", torch=(h, FOOT), e=560, ang=42, fill=44, rim=140); RM["pop"].data.energy = 14; cam(t, s0, s1, (-1.30, -2.45, 1.60), (-1.55, -2.25, 1.61), (-2.18, -1.62, 1.60), f0=24); dof((-2.1, -1.66, 1.6), 3.2)
@group("e_name")
def e_name(t, s0, s1): u = span(t, s0, s1); room(t, "RDUST", torch=((-2.6 + .8 * u, -2.9, 2.0), (0, -.2, .8)), e=1200, fill=34, rim=70, ang=48); dust_at(t); cam(t, s0, s1, (.35, -2.7, .92), (.75, -3.1, 1.05), (.1, 0, .98), f0=52)
def bot(t, x, y):
    e = X["bot"]; u = sm(span(t, x - .6, x + 1.6)); by = lerp(-3.9, -2.95, u); e.location = (1.35, by, 0); e.rotation_euler = (0, 0, math.radians(200)); tip = V((.66, -.98 - .75 * (1 - sm(span(t, x + .8, x + 2.0))), .62)); d = V((-.55, .84, .0)).normalized(); b = X["bit"]; b.rotation_mode = "QUATERNION"; b.location = tip - d * .55; b.rotation_quaternion = d.to_track_quat("Y", "Z") @ Euler((0, t * 38, 0)).to_quaternion(); a0 = V((1.25, by + .5, .85)); a1 = b.location - d * .2; am = X["arm"]; am.rotation_mode = "QUATERNION"; am.location = (a0 + a1) / 2; am.rotation_quaternion = (a1 - a0).to_track_quat("Z", "Y"); am.scale = (1, 1, (a1 - a0).length)
    on = t > x + 2.0; r = X["sr"]; q = (r[:, 0] + t * 2.2) % 1; p = np.array(tip) + np.stack([(r[:, 1] - .3) * q * .8, -r[:, 2] * q * .9, (r[:, 3] - .2) * q * .7 - 1.6 * q * q * .5], 1); X["spk"].set(p, None, (1 - q)[:, None] * np.ones((1, 3)) * (1.0 if on else 0)); return tip
@group("f_drill")
def f_drill(t, s0, s1):
    k = w("f_drill", "But", 0, .34); room(t, "RBOT", "RDUST", torch=((-2.2, -2.9, 2.1), (.6, -1.1, .7)), e=950, fill=46, rim=60, ang=52); dust_at(t)
    def a(x, y): bot(t, k + .5, s1); cam(t, x, y, (-1.9, -3.05, 1.45), (-1.6, -3.0, 1.35), (.75, -1.6, .85), f0=56)
    def b(x, y): tip = bot(t, k + .5, s1); cam(t, x, y, (-.35, -2.35, .95), (-.15, -2.1, .88), tip + V((.1, -.1, 0)), f0=36)
    seq(t, s0, s1, (s0, a), (k + 1.6, b))
@group("f_gun")
def f_gun(t, s0, s1):
    f, p_ = w("f_gun", "shot", 0, .14, .02), w("f_gun", "Then", 0, .68); ri, ar = w("f_gun", "rifle", 0, .32, .02), w("f_gun", "armor", 0, .45); hits = (f, ri, ar + .35, ar + 1.05); room(t, "RGUN", "RDUST", torch=((2.5, -2.8, 2.0), (.1, -.5, .75)), e=950, fill=34, rim=40, ang=46); dust_at(t); h = max([q for q in hits if t >= q] or [-9]); q = t - h; k = math.exp(-q * 14) if q < .5 else 0; o = X["akm"]; d = (V((.15, -.95, .75)) - V((-.95, -2.75, 1.22))).normalized(); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat(GUN, "Z"); o.location = V((-.95, -2.75, 1.22)) - d * .05 * k + V((0, 0, .012 * k)); mz = o.location + d * .43 + V((0, 0, .055)); X["mz"].location = mz + d * .08; X["mz"].data.energy = 90 * k; z = X["mzf"]; z.hide_render = q > .06; z.location = mz + d * .01; z.rotation_mode = "QUATERNION"; z.rotation_quaternion = d.to_track_quat("Z", "Y"); z.scale = (.085, .085, .13); X["chp"].at(q if t > hits[0] else -1); setv(bpy.data.materials["chdm"], "amt", .5 if t > f else 0); setv(bpy.data.materials["chdm"], "t", t * .3); X["chd"].at(q, (.15, -1.0, .75), (-.1, -.35, .12), 1.6, .03, .22, .5, (0, 0, 0), 0, .25)
    def a(x, y): cam(t, x, y, (-1.55, -3.1, 1.40), (-1.5, -3.05, 1.38), (.1, -.9, .85), f0=42, shake=.03 * k, sf=30)
    def b(x, y): cam(t, x, y, (-.35, -2.1, .85), (-.25, -2.0, .80), (.15, -.95, .70), f0=38, shake=.012 * k, sf=30)
    def c(x, y): chip_table(t, x); cam(t, x, y, (.17, -.40, .23), (.13, -.34, .19), (0, 0, .030), f0=30); dof((0, -.03, .035), 6)
    seq(t, s0, s1, (s0, a), (ar, b), (p_, c))
GUN = "Y"
def chip_table(t, x):
    """The chips land on a steel tray, one after another; the big one last."""
    stage("TAB"); sky("black"); EXP(.45); table_show("chips"); TB["key"].data.energy = 6; TB["rim"].data.energy = 10
    for i, o in enumerate(TB["chips"]):
        if o is TB["chip"] or o.name.startswith("chs"): b = Q.setdefault("cz", {}).setdefault(o.name, o.location.z); q = t - x - (.70 if o is TB["chip"] else .05 + .12 * i); o.location.z = b + (.4 if q < 0 else max(0, .12 - 4.9 * q * q))
        if o is TB["chip"]: o.rotation_euler = (0, 0, 0)
@group("f_in")
def f_in(t, s0, s1): chip_table(t, s0 - 9); TB["chip"].rotation_euler = (0, 0, (t - s0) * .22); m, u = w("f_in", "melted", 0, .32), w("f_in", "ten", 0, .72); cam(t, s0, s1, (.13, -.34, .19), (.05, -.235, .115), (0, 0, .030), f0=30); dof((0, -.03, .035), 5); lab(t, (-.017, -.016, .040), "SAND", w("f_in", "sand", 0, .4), s1); lab(t, (.010, -.012, .048), "METAL", w("f_in", "metal", 0, .48), s1); lab(t, (.021, -.022, .024), "CONCRETE", w("f_in", "concrete", 0, .56), s1); lab(t, (-.020, -.027, .016), "10% URANIUM", u, s1, "#ffb24d")
# ================= the box, and the missing fuel
@group("g_box")
def g_box(t, s0, s1):
    cutset(t, "CUT1", "CUT2", night=.32, key=1.25); O = [bpy.data.objects[n] for n in RTN()]; a, b = s0 + .35, s1 - .7
    for i, o in enumerate(O): u = span(t, lerp(a, b - .7, i / len(O)), lerp(a, b - .7, i / len(O)) + .7); o.hide_render = u <= 0; o.delta_location = (0, 0, 26 * (1 - sm(u)) ** 1.5)
    MAP(t, [(s0, 0, 38, 62), (s1, 0, 33, 80)])
def RTN(): return ["props", "props.001", "bm1", "bm2", "bk"] + ["tube%02d" % i for i in range(22)] + ["side", "side.001"]
@group("g_rest")
def g_rest(t, s0, s1): f = w("g_rest", "The", 1, .36); k = w("g_rest", "Foot", 0, .62); q = w("g_rest", "where", 0, .88, -.4); cutset(t, "CUT1", "CUT2", key=.6); water(.1); CT["glow"][3].data.energy = 160; MAPS(t, [(s0, 0, 33, 80), (f, 0, 24, 40), (k - .1, 25, 8.4, 11), (q - .2, 25.4, 8.2, 9), (s1, 4, 20, 26)]); lab(t, (26.6, 0, 8.4), "THE FOOT", k, q)
@group("g_drill")
def g_drill(t, s0, s1):
    p, l = w("g_drill", "They", 0, .62), w("g_drill", "light", 0, .92, -.2); cutset(t, "CUT1", "CUT2", "CUTD", "CUTP", key=.52); water(.1); x = lerp(16.5, 13.2, ease(t, s0 - .5, s0 + .4)) if t < s0 + .4 else lerp(13.2, 8.4, ease(t, s0 + .4, p)) if t < p else lerp(8.4, 6.6, ease(t, p, s1)); X["drill"][0].location = X["drill"][0].location; [setattr(o, "delta_location", (x, 0, 18.2)) for o in X["drill"]]; X["dl"].delta_location = (x - .5, 0, 18.2); X["dl"].data.energy = 9000 * ease(t, l, l + .5)
    pose(Q["c"][0], "m_idle_neutral_01", t, loc=(16.1, 1.5, 14.0), rz=80); pose(Q["c"][1], "m_documents_check", t, loc=(19.6, .8, 14.0), rz=-60); pose(Q["c"][2], "m_idle_look_around_01", t, loc=(-40, 0, -80), rz=0); lab(t, (15.0, 0, 18.5), "DRILL", s0 + .3, p); MAP(t, [(s0, 13.5, 19, 14), (p, 10.5, 19, 14), (s1, 3, 20, 20)])
@group("g_empty")
def g_empty(t, s0, s1): u = span(t, s0, s1); cutset(t, "CUT1", "CUT2", key=0, night=.0); sky("black"); water(.1); bpy.data.objects["r2"].data.energy = 110; bpy.data.objects["r1"].data.energy = 900; aimlight(X["dl"], (6.2, 1.6, 18.2), (-3 + 5 * math.sin(u * 3), 6, 16 + 13 * u)); X["dl"].delta_location = (0, 0, 0); X["dl"].data.energy = 16000; stage("CUTB", "CUT1", "CUT2", "CUTD"); [setattr(o, "delta_location", (6.6, 0, 18.2)) for o in X["drill"]]; EXP(.9); cam(t, s0, s1, (4.6, -5.5, 15.5), (3.2, -4.0, 15.8), (-1.5, 6, 19.5), (.5, 5, 27), f0=62)
@group("g_305")
def g_305(t, s0, s1): d = w("g_305", "Into", 0, .62); cutset(t, "CUT1", "CUT2", key=.5); water(.1); CT["glow"][0].data.energy = 120; MAP(t, [(s0, 0, 23, 24), (d, 0, 12, 14), (s1, 1, 11, 11)]); lab(t, (4.5, 1, 11.2), "ROOM 305", d + .1, s1)
@group("g_tons")
def g_tons(t, s0, s1): cutset(t, "CUT1", "CUT2", key=.62); water(.1); CT["glow"][0].data.energy = 300; q = ease(t, s0, s1); look((2.2 + 4.0 * q, -5.0 + .6 * q, 12.7 - .4 * q), (5.2 + 2.2 * q, 2.6, 9.6), 36)
# ================= the room wakes up
def dim305(t, k=.22, n=0): cutset(t, "CUT1", "CUT2", *(["NEU"] if n else []), key=k); water(.1); neutrons(t, n)
@group("n_wake")
def n_wake(t, s0, s1): k = w("n_wake", "wake", 0, .8, -.1); dim305(t, .26 - .1 * ease(t, s0, s1), 1 + 34 * ease(t, k, s1)); l = CT["glow"][0]; l.data.color = (.25, .55, 1); l.data.energy = 60 + 2600 * ease(t, k, s1) * (.85 + .15 * math.sin(t * 7)); MAP(t, [(s0, 2, 10.9, 10), (s1, 4.0, 10.5, 6.6)])
@group("n_count")
def n_count(t, s0, s1):
    u = span(t, s0, s1); dim305(t, .22, 60 + 160 * u); l = CT["glow"][0]; l.data.color = (.25, .55, 1); l.data.energy = 2200 + 2600 * u; look((4.6, -5.2, 11.4), (4.2 + .4 * u, 2, 10.0), 40 - 3 * u)
@group("n_spark")
def n_spark(t, s0, s1): stage("INS"); sky("black"); EXP(.45); k = w("n_spark", "splits", 0, .4, 0) - s0; inside_at(float(np.interp(t - s0, (0, 1.2, k, k + .15, k + 1.9, k + 3.6, k + 4.6, k + 5.4), (-.3, .1, 1.2, 1.55, 2.0, 2.8, 4.5, 6.0))), "demo"); cam(t, s0, s1, (-.6, -8.6, .5), (.4, -7.4, .3), (0, 2, 0), f0=44)
@group("n_why")
def n_why(t, s0, s1):
    r, a = w("n_why", "For", 0, .12), w("n_why", "Then", 0, .48); d = w("n_why", "And", 0, .86); u = ease(t, a + .1, d - .1); cutset(t, "CUT1", "CUT2", "CUTR", "ARCH", night=.22, key=1.0); water(.1 + .1 * (1 - u)); X["arch"].location = (0, lerp(1500, -4, 1 - (1 - u) ** 1.6), 0); X["archl"].data.energy = 90000 * u; rain_at(t, 1.0, 1 - ease(t, d - .8, d + .4))
    if u > .5: q = X["rr"]; rain_out(t)
    MAP(t, [(s0, 0, 26, 60), (r + .6, 0, 34, 56), (a - .1, 0, 26, 52), (a + 1.6, 0, 46, 138), (d - .2, 0, 48, 142), (s1, 0, 24, 44)]); lab(t, (-40, 0, 92), "THE NEW ARCH", d - 1.9, d)
def rain_out(t):
    r = X["rr"]; z = 150 - ((r[:, 2] + t * 1.15) % 1) * 151; x = r[:, 0] * 340 - 170; sn = np.sqrt(np.clip(1 - (np.abs(x) / 128) ** 2.2, 0, 1)); ok = z > 106 * sn + 1; X["rain"].set(np.stack([x, r[:, 1] * 30 - 2, z], 1), None, np.stack([ok * 2.2, ok * 2.2, ok * 2.4], 1))
@group("n_dry")
def n_dry(t, s0, s1): stage("INS"); sky("black"); EXP(.45); inside_at(t - s0 + 2.2, "dry"); u = ease(t, s0, s0 + 1.6); [setattr(o, "scale", (max(.001, 1 - u),) * 3) for o in SP_["drops"]]; cam(t, s0, s1, (.6, -8.2, .4), (-.4, -7.2, .2), (0, 2, 0), f0=46)
@group("n_safe")
def n_safe(t, s0, s1):
    k = w("n_safe", "But", 0, .72)
    def a(x, y): dim305(t, .26, 200 - 130 * ease(t, x, y)); l = CT["glow"][0]; l.data.color = (.25, .55, 1); l.data.energy = 4200 - 2900 * ease(t, x, y); MAP(t, [(x, 4.0, 10.5, 7.4), (y, 3, 11, 12)])
    def b(x, y): dim305(t, .5); stage("CUTB", "CUT1", "CUT2", "CUTD", "CUTP"); [setattr(o, "delta_location", (6.6, 0, 18.2)) for o in X["drill"]]; pose(Q["c"][0], "m_documents_check", t, loc=(16.1, 1.5, 14.0), rz=60); pose(Q["c"][1], "m_idle_look_around_02", t, loc=(19.6, .8, 14.0), rz=-60); pose(Q["c"][2], "m_idle_neutral_01", t, loc=(-40, 0, -80), rz=0); MAP(t, [(x, 12, 14.5, 14), (y, 16.5, 15.6, 7.5)])
    seq(t, s0, s1, (s0, a), (k, b))
# ================= the Foot today
@group("r_sand")
def r_sand(t, s0, s1):
    k = w("r_sand", "slowly", 0, .66); u = ease(t, s0 + .8, s1); room(t, "RDUST", torch=((2.3, -2.8, 1.7), (.1, -.5, .6)), e=900, fill=26, rim=50, ang=46); setv(RM["lava"], "sand", .15 + .75 * u); dust_at(t, .6 + .6 * u)
    def a(x, y): cam(t, x, y, (.95, -2.85, 1.1), (.6, -2.3, .95), (.05, -.2, .75), f0=44)
    def b(x, y): crumble(t, x); cam(t, x, y, (-.1, -2.15, .52), (.0, -1.95, .42), (.2, -1.0, .30), f0=34)
    seq(t, s0, s1, (s0, a), (k, b))
def crumble(t, x):
    """Grains let go of the Foot and trickle to the floor."""
    stage("ROOM", "RDUST", "RGUN"); X["mzf"].hide_render = True; X["akm"].location = (0, 0, -9); r = X["chp"].r_ if hasattr(X["chp"], "r_") else np.random.RandomState(4).rand(260, 6); X["chp"].r_ = r; n = X["chp"].n; q = np.clip((t - x + .8) - r[:n, 0] * 3.2, 0, 2); z = .60 + .25 * r[:n, 1] - 1.2 * q * q; dn = z < .012; z = np.maximum(z, .012); p = np.stack([.05 + .32 * (r[:n, 2] - .5) * (1 + q), -1.02 - .16 * q * (.4 + r[:n, 3]), z], 1); X["chp"].I.set(p, r[:n, 3:6] * 6, (.003 + .006 * r[:n, 4:5] ** 3) * np.ones((1, 3)) * (q > 0)[:, None]); [setattr(o, "hide_render", True) for o in X["chd"].o]
@group("r_dust")
def r_dust(t, s0, s1): k = w("r_dust", "But", 0, .62); h = visitor(t, s0, False); room(t, "RP", "RDUST", torch=((1.6, -2.9, 1.5), (-1.6, -1.6, 1.4)), e=520, fill=30, rim=170, ang=60); setv(RM["lava"], "sand", .9); dust_at(t * 2, 1.5); cam(t, s0, s1, (-.55, -2.85, 1.45), (-1.0, -2.55, 1.55), (-1.6, -1.5, 1.35), (-2.1, -1.65, 1.58), f0=40, f1=32); dof((-1.7, -2.0, 1.5), 3)
@group("r_drone")
def r_drone(t, s0, s1):
    k = w("r_drone", "drone", 0, .8); u = ease(t, s0 + .2, k - .7); z_ = ease(t, k - 1.5, k - .1); arch_day(t, k + .62); p, g = V((0, -230, 58)).lerp(V((118, -150, 178)), u), V((0, 0, 46)).lerp(V((38, 34, 84)), u); W_["sh"] = 1.6 * math.exp(-(t - k - .62) * 2.2) if t > k + .62 else 0; look(p + V((0, 0, W_["sh"] * noise.noise(V((t * 9, 0, 0))))), g.lerp(X["hit"][0], z_), lerp(lerp(34, 38, u), 17, z_))
def arch_day(t, t0): cutset(t, "CUT1", "CUT2", "ARCH", "ADR", night=.30, key=1.0); X["arch"].location = (0, 0, 0); X["archl"].data.energy = 90000; water(.1); drone_at(t, t0); X["cover"].hide_render = True
@group("r_fix")
def r_fix(t, s0, s1):
    k = w("r_fix", "covered", 0, .55); d0 = w("r_drone", "drone", 0, .8) + .62; arch_day(t, d0); X["hpl"].at(t, X["hit"][0] + V((0, 0, 2)), (3, 0, 9), 6.5, 2.0, 9, .16, (6, 0, 0), d0, s0 - .5); setv(bpy.data.materials["hplm"], "amt", .7 * (1 - ease(t, s0 + .3, k - .6))); q = ease(t, k - .5, k + .5); c = X["cover"]; c.hide_render = t < k - .5; c.location = X["hit"][1] * 34 * (1 - q); X["hfire"].data.energy *= 1 - ease(t, s0, k - .5); drop(X["hph"]) if t > k - .3 else None; H_ = X["hit"][0]; cam(t, s0, s1, (118, -150, 178), (100, -118, 166), tuple(H_), tuple(H_.lerp(V((44, 36, 88)), .5)), f0=17, f1=32)
# ================= the answer
@group("z_ask")
def z_ask(t, s0, s1): room(t, "RDUST", torch=((-3.6, -2.4, 1.5), (-.2, -.3, .8)), e=800, fill=22, rim=20, ang=42); setv(RM["lava"], "sand", .6); dust_at(t); cam(t, s0, s1, (-4.6, -1.9, 1.62), (-3.0, -2.0, 1.6), (-.1, -.3, .9), f0=48, shake=.03)
@group("z_clock")
def z_clock(t, s0, s1):
    a, b, c = w("z_clock", "In", 0, .16), w("z_clock", "By", 0, .44), w("z_clock", "Today", 0, .72); m = 3 * ease(t, a, a + 1.6) + 37 * ease(t, b, b + 1.8) + 22 * ease(t, c, c + 2.0); room(t, "RWAT", "RDUST", torch=((2.0, -3.0, 1.7), (.1, -.5, .6)), e=700, fill=26, rim=40, ang=46); setv(RM["lava"], "sand", .25 * ease(t, b, b + 1) + .35 * ease(t, c, c + 1)); dust_at(t); [setattr(o, "hide_render", False) for o in TB["wparts"]]; e = Q["watch"]; e.location = (-.36, -2.35, .02); e.rotation_euler = (math.radians(-14), 0, math.radians(-10)); e.scale = (2.5,) * 3; watch_at(m); RM["pop"].location = (-1.0, -2.75, .30); RM["pop"].data.energy = 13; cam(t, s0, s1, (-.24, -2.98, .20), (-.20, -2.86, .17), (-.18, -2.0, .165), f0=36); dof((-.36, -2.37, .10), 4)
def watch_at(m):
    for n, a in (("hand_minutes", m * 6), ("hand_hours", m * .5), ("hand_secondes", m * 360 * 1.0)): o = TB["watch"][n]; pv = Q.setdefault("pv", {}).get(n); o.rotation_mode = "XYZ"; hub = V((0, 0, .03)); R_ = Matrix.Rotation(math.radians(a) - hand0(n), 4, "Y"); o.matrix_basis = Matrix.Translation(hub + V(Q.get("hub", (0, 0, 0)))) @ R_ @ Matrix.Translation(-hub - V(Q.get("hub", (0, 0, 0))))
@group("z_slow")
def z_slow(t, s0, s1): u = span(t, s0, s1); room(t, "RDUST", torch=((2.0 - 2.4 * u, -3.0, 1.7), (.1, -.5, .6)), e=620, fill=16, rim=30, ang=44); setv(RM["lava"], "sand", .6); dust_at(t); cam(t, s0, s1, (.35, -2.75, .9), (.25, -2.45, .9), (.08, 0, .82), f0=46)
@group("z_when")
def z_when(t, s0, s1):      # days and nights race over the ruin; the small light under it hardly fades
    u = span(t, s0, s1); d = .5 + .5 * math.sin((t - s0) * 6.8 - 1.2); cutset(t, "CUT1", "CUT2", "ARCH", night=.05 + .30 * d, key=.22 + .85 * d); water(.1); X["arch"].location = (0, -4, 0); X["archl"].data.energy = 9000 + 80000 * d; CT["glow"][3].data.energy = 900 * (1 - .3 * u); MAPS(t, [(s0, 0, 44, 136), (s0 + .7, 0, 42, 130), (s1, 23, 12, 30)])
@group("z_stay")
def z_stay(t, s0, s1):
    k = w("z_stay", "But", 0, .74); P = Q["a"]
    if t < k: h = visitor(t, s0, False); torch = (h, FOOT)
    else: q = t - k; p = (-2.35 - .75 * max(0, q - .3), -1.75, 0); pose(P, "m_walk_neutral", t, loc=p, rz=lerp(80, 270, sm(q / .7))); Q["torch"].location = (0, 0, -9); torch = ((p[0] - .4, -1.8, 1.2), (p[0] - 4, -1.6, .8))
    room(t, "RP", "RDUST", torch=torch, e=600, ang=44, fill=30, rim=150); setv(RM["lava"], "sand", .6); dust_at(t); cam(t, s0, s1, (2.5, -3.0, 1.45), (2.8, -3.0, 1.45), (-.9, -.8, 1.0), f0=48)
@group("z_sum")
def z_sum(t, s0, s1):      # the three questions of the opening, answered with the three pictures that belong to them
    h, n = w("z_sum", "It", 0, .42), w("z_sum", "And", 0, .62)
    def a(x, y): room(t, "RDUST", torch=((-2.0 + .5 * span(t, x, y), -2.9, 1.8), (0, -.2, .8)), e=1000, fill=26, rim=70, ang=46); setv(RM["lava"], "sand", .6); dust_at(t); cam(t, x, y, (.45, -3.0, 1.0), (.35, -2.5, .95), (.08, 0, .88), f0=50)
    def b(x, y): cutset(t, "CUT1", key=.5); set_run(lerp(.05, 1, span(t, x, y - .3)), 0); water(.2); MAPS(t, [(x, 3, 11, 18), (lerp(x, y, .45), 15, 10.2, 12), (y - .1, 25.6, 8.4, 8)])
    def c(x, y): torch = (visitor(t, x, False), FOOT); room(t, "RP", "RDUST", torch=torch, e=600, ang=44, fill=34, rim=150); setv(RM["lava"], "sand", .6); dust_at(t); cam(t, x, y, (1.7, -3.05, 1.35), (.9, -3.0, 1.4), (-1.0, -.9, 1.05), f0=48)
    seq(t, s0, s1, (s0, a), (h, b), (n, c))
@group("z_moral")
def z_moral(t, s0, s1):      # one night -> thousands of years -> the people who went in
    o, y_, p = w("z_moral", "One", 0, .12), w("z_moral", "can", 0, .28), w("z_moral", "And", 1, .52); m = w("z_moral", "so", 0, .80)
    def a(x, y):
        q = t - o - .55
        if q < 0: stage("SITE", "SITE0"); site_night(moon=.6); EXP(.85)
        else: stage("SITE", "SITE1"); site_night(moon=.4); fires(2.6 * math.exp(-q * 1.2) + .7); smoke(t, 1, 2.4 * math.exp(-q * .7) + 1, o + .5, fast=2.0); EXP(.6 + .9 * math.exp(-q * 6))
        fill(t, o + .55, (255, 210, 140), .16); cam(t, x, y, (-366, 190, 86), (-352, 172, 78), (-280, 8, 52), f0=46, shake=.7 * math.exp(-max(0, q) * 1.5) if q > 0 else 0, sf=9)
    def b(x, y): d = .5 + .5 * math.sin((t - x) * 6.8 - 1.2); cutset(t, "CUT1", "CUT2", "ARCH", night=.05 + .30 * d, key=.22 + .85 * d); water(.1); X["arch"].location = (0, -4, 0); X["archl"].data.energy = 9000 + 80000 * d; CT["glow"][3].data.energy = 700; MAP(t, [(x, 0, 42, 118), (y, 0, 44, 134)])
    def c(x, y):
        flood(t, 190, 130, 150); aimlight(FL["fill"], (.5, .2, 2.3), (0, 7, 1.2))
        for i, P, p_, h in wade(t - x, 5.6): h.y -= .16; aimlight(FL["torch"][i], h, (p_.x * .4 + (.5, -.7, .3)[i], p_.y - 5, .75))
        cam(t, x, y, (.20, .3, 1.42), (.10, .1, 1.38), (0, 6.4, 1.3), f0=44)
    def d(x, y): stage("TUN", "TP"); sky("black"); EXP(1.0); miners(t); cam(t, x, y, (.50, 3.9, 1.72), (.46, 4.5, 1.68), (-.02, 9.4, 1.05), f0=50)
    seq(t, s0, s1, (s0, a), (y_, b), (p, c), (m, d))
@group("z_end")
def z_end(t, s0, s1):
    k = w("z_end", "But", 0, .30)
    def a(x, y): ruin_night(t); fires(.0); cam(t, x, y, (-344, 150, 84), (-347, 156, 86), U4, f0=46); [setattr(o, "hide_render", True) for k_ in ("pl", "ph") for o in ST[k_].o]
    def b(x, y): u = span(t, x, x + 3.2); room(t, "RDUST", torch=((1.6, -2.9, 1.7), (.1, -.4, .7)), e=760 * (1 - ease(t, KE("z_end") - .1, KE("z_end") + 1.6)), fill=14 * (1 - .8 * ease(t, KE("z_end"), KE("z_end") + 1.8)), rim=30 * (1 - ease(t, KE("z_end"), KE("z_end") + 1.8)), ang=46); setv(RM["lava"], "sand", .6); dust_at(t); cam(t, x, max(y, x + 5), (.3, -2.2, .95), (.55, -3.1, 1.2), (.08, 0, .85), f0=46)
    seq(t, s0, s1, (s0, a), (k, b))
