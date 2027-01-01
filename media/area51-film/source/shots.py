# The shots, keyed to the voice lines; the plan with the reason for every cut is ../STORYBOARD.md.  t = film time, s0..s1 = this line.
# (real photographs and films lie over some of these from edit.json; what is under them is rendered with one sample)
def day(t=0, d=(.6, .35, -.42), k=4.0, rot=0, hz=(.72, .70, .68), ex=0.0): sky("syferfontein_1d_clear_puresky", rot, .9); moonlight(k, d, (1, .86, .66)); air_(hz, 38000, 1); EXP(ex)
def dusk(rot=0, s=.5, k=.5, hz=(.16, .17, .24), ex=.3, d=(.6, .3, -.25)): sky("qwantani_dusk_2_puresky", rot, s); moonlight(k, d, (1, .62, .40)); air_(hz, 30000, 1); EXP(ex)
def night(rot=0, s=.17, k=.22, ex=1.15, d=(.5, .6, -.62)): sky("rogland_clear_night", rot, s, (.62, .78, 1.15)); moonlight(k, d); air_((.010, .014, .024), 26000, 1); EXP(ex)
def black(ex=.2): sky("black"); EXP(ex)
def orb(p, r=1.0, k=40, c=(1, .85, .62), e=0): o = X["orb"]; o.location = p; o.scale = (r,) * 3; mat_val(o.data.materials[0], k); h = X["halo"]; h.location = p; h.scale = (r * 11,) * 3; X["orbl"].location = p; X["orbl"].data.energy = e; X["orbl"].data.color = c
def ter(ex=-.25, hz=(.55, .62, .72), d=5000, k=5.0, R=1e4): vt("AgX", "AgX - Very High Contrast"); sky("kloofendal_43d_clear_puresky", 0, .35); moonlight(k, (.80, .30, -.30), (1, .88, .72)); air_(hz, d, .7); setv(X["term"], "R", R); EXP(ex)
def high(t, mood="high", az=200, h=14, v=.012, s=1.0): h = min(h, 11); AS.air("gold" if mood == "gold" else "day", "gold" if mood == "gold" else "day", az=az, h=h, move=(0, -t * v * 10), s=s)
def prop_spin(t): pass
# ================= the hook: the map -> the black hole -> the trailer
def trailer(t, n):   # the first 3 seconds, before the voice: one look at each answer the film will give
    c = n / 5; i = min(4, int(t / c)); x, y = i * c, (i + 1) * c
    if i == 0: ufohangar(t, x, y, (-6, -25, 3.4), (-4.4, -22.6, 3.0), (0, 2, 1.6), f0=50)
    elif i == 1: lab(t, x, y, (-.95, .1, 1.95), (-1.15, .50, 2.05), (-2.35, 1.2, 2.10), f0=34)
    elif i == 2: pit(t, x, y, (7.3, -10.1, 1.72), (6.9, -9.6, 1.70), (4.0, -5.5, 1.62), f0=42, who=(W1, W2), ex=.5)
    elif i == 3: covered(t, x, y, (1.5, -14.6, 1.5), (.4, -13.2, 1.7), (0, -2, 2.9), f0=40, k=.6, n=6)
    else: stage("F117N", "MTN", "SCRUB"); night(20, .14, .22, 1.2, (.3, .5, .55)); f117n(t, x + .75, 24, 0, 13); e = X["f117n"].location; look((1.5, -30, 1.2), V((0, e.y * .8 - 2, e.z * .84)), 50)
@group("h_map")
def h_map(t, s0, s1):
    s0 = KT("h_map") - .2
    if t < s0: return trailer(t, s0)
    b = w("h_map", "black", 0, .6); u = sm(span(t, s0, b + .5)) * .55 + span(t, s0, b + .5) * .45; stage("MAPS"); vt("Standard"); k = math.exp(lerp(math.log(2300), math.log(74), u)) if t < b + .5 else lerp(74, 66, span(t, b + .5, s1)); c = sst(.0, .5, u); mapview(k, lerp(260, 0, c), lerp(70, 0, c))
@group("h_name")
def h_name(t, s0, s1):
    i, k = w("h_name", "Area", 0, .45, -.5), w("h_name", "For", 0, .45); c = (s1 - .15 - k) / 5
    def a(x, y): stage("MAPS"); vt("Standard"); mapview(lerp(66, 40, sm(span(t, x - .3, y + .6))))
    def b(x, y): stage("FEN", "SCRUB", "MTN", "ROAD", "SUV"); night(20); place("suv", (1.7, lerp(-34, -14, span(t, x, y + .6)), 0), (0, 0, 180)); X["scam"].rotation_euler = (math.radians(-12), 0, math.radians(-30 + 24 * math.sin((t - x) * .9))); cam(t, x, y, (-3.1, -3.9, 1.35), (-2.5, -3.2, 1.40), (-1.0, .2, 1.75), (-.9, .2, 1.85), f0=48)
    def t1(x, y): stage("U2"); high(t, "gold", 150, 9); u2(t, b=8); cam(t, x, y, (-13, -16, 4.5), (-9, -17, 4.0), (1, 0, 0), f0=42)
    def t2(x, y): stage("F117N", "MTN", "SCRUB"); night(20, .14, .22, 1.2, (.3, .5, .55)); f117n(t, x + .9, 24, 0, 11); e = X["f117n"].location; look((1.5, -30, 1.2), V((0, e.y * .8 - 2, e.z * .84)), 54)
    def t3(x, y): sil(t); cam(t, x, y, (.34, -2.25, 1.22), (.26, -2.05, 1.24), (.02, 0, 1.12), f0=34)
    def t4(x, y): stage("A12F"); high(t, "day", 20, 11, .05); place("a12f", (0, 0, 0), (4, 0, 90)); cam(t, x, y, (-16, -20, 4), (-12, -21, 4.6), (0, 0, 0), f0=46)
    def t5(x, y): stage("BAR"); black(.75); cam(t, x, y, (.65, 2.3, 1.98), (.9, 2.1, 1.95), (.75, 3.9, 1.95), f0=40)
    seq(t, s0, s1, (0, a), (i, b), (k, t1), (k + c, t2), (k + 2 * c, t3), (k + 3 * c, t4), (k + 4 * c, t5))
def ufohangar(t, x, y, p0, p1, g0, g1=None, f0=50, n=16, k=1.0, ex=.25): stage("HNG", "DOORS", "UFOS"); black(ex); hlight(k, n); cam(t, x, y, p0, p1, g0, g1, f0=f0)
def lab(t, x, y, p0, p1, g0, g1=None, f0=50, k=1.0, ex=.25, sh=0): stage("LAB"); black(ex); lab_at(t, k); cam(t, x, y, p0, p1, g0, g1, f0=f0, shake=sh)
def pit(t, x, y, p0, p1, g0, g1=None, f0=46, ex=.35, who=(), far=True): stage(*(["PIT", "MTN"] + [q for q, *_ in who])); night(0, .05, .05, ex); pit_at(t); [pose(Q[{"PM1": "m1", "PM2": "m2"}[q]], cl, t, loc=p, rz=rz) for q, cl, p, rz in who]; cam(t, x, y, p0, p1, g0, g1, f0=f0, shake=.03)
@group("h_ask")
def h_ask(t, s0, s1):
    a_, b_ = w("h_ask", "Aliens", 0, .42), w("h_ask", "Or", 0, .6)
    seq(t, s0, s1, (s0, lambda x, y: ufohangar(t, x, y, (4, -25, 3.0), (2.2, -21, 2.6), (0, 6, 2.2), f0=54)), (a_, lambda x, y: lab(t, x, y, (-.75, -.35, 1.72), (-1.05, .05, 1.78), (-2.35, 1.2, 1.95), f0=46)), (b_, lambda x, y: pit(t, x, y, (3.4, -13, 1.5), (2.6, -11.4, 1.5), (0, 0, 2.3), f0=50, who=(("PM1", "m_idle_neutral_01", (4.0, -7.4, 0), 175),))))
# ================= the base and why it is there
@group("a_space")
def a_space(t, s0, s1):
    r, l, n, h = w("a_space", "But", 0, .2), w("a_space", "dry", 0, .5), w("a_space", "Long", 0, .68), w("a_space", "Rows", 0, .84); stage("TER", *(("BASE",) if t > r - .05 else ())); ter(R=-60 + 480 * sst(0, 1, span(t, r - .2, r + 2.3)) ** 1.3); setv(X["term"], "rim", 6 * (1 - span(t, r + 1.5, r + 2.4)))
    p, g, f = path(t, [(s0, (0, -120, 330), (0, 6, 0), 46), (r + .6, (0, -128, 290), (0, 8, 0), 46), (l + .2, (-34, -38, 62), (6, 32, 0), 40), (n + .25, (30, -66, 27), (11, -8, 0), 38), (h + .15, (14, -44, 17), (-8, 1, 0), 30), (s1, (9, -38, 14), (-9, 2, 0), 27)]); look(p, g, f)
@group("a_how")
def a_how(t, s0, s1): stage("LAKE", "MTN"); day(d=(.75, .25, -.20), k=3.2, hz=(.80, .68, .58)); cam(t, s0, s1, (0, -30, 1.1), (0, -18, 1.7), (-60, 300, 14), (-40, 300, 20), f0=44)
def beech(t, x, loc=(0, 0, 700), rz=0, bank=0): place("beech", loc, (2, bank + 1.5 * math.sin(t * 1.3), rz))
@group("a_1955")
def a_1955(t, s0, s1):
    f, n = w("a_1955", "flat", 0, .42, -.5), w("a_1955", "next", 0, .62, -.45)
    def a(x, y): q = (t - x) * 52; stage("BEECH", "MTN", "LAKE"); day(hz=(.66, .70, .78), ex=-.15); e = (-2600 + .2 * q, 2100 - q, 620); place("beech", e, (3, 6 + 2 * math.sin(t * .9), 0)); u = span(t, x, y); look(V(e) + V((lerp(-13, -9, u), lerp(-9, 7, u), lerp(4.5, 3.4, u))), V(e) + V((1.0, -1.5, -.5)), 44)
    def b(x, y): stage("LAKE", "MTN"); day(d=(.75, .25, -.28), k=3.6); cam(t, x, y, (0, -40, .55), (0, -32, .55), (30, 200, 6), (20, 200, 8), f0=42)
    seq(t, s0, s1, (s0, a), (f, b))
@group("a_nobody")
def a_nobody(t, s0, s1): stage("LAKE", "MTN"); dusk(40, .6, .8); cam(t, s0, s1, (0, -40, 1.6), (2, -40, 1.7), (30, 200, 16), (34, 200, 17), f0=40)
def u2(t, loc=(0, 0, 0), rz=0, p=-3, b=0): place("u2", loc, (p + .5 * math.sin(t * .8), b + 2 * math.sin(t * .6), rz))
@group("a_u2")
def a_u2(t, s0, s1):
    k, h = w("a_u2", "A", 0, .32), w("a_u2", "higher", 0, .72)
    def a(x, y): stage("U2"); high(t, "gold", 150, 9); u2(t, b=8); cam(t, x, y, (-15, -20, 5.5), (-9, -21, 4.6), (1, 0, 0), f0=40)
    def b(x, y): stage("U2"); high(t, "high", 60, 15); u2(t, b=-10); cam(t, x, y, (13, -13, -3.6), (17, -7, -2.0), (0, .5, .4), f0=40)
    def c(x, y): stage("U2"); high(t, "high", 60, 19); u2(t); cam(t, x, y, (9, 17, 4.0), (5, 25, 7.5), (0, 0, .2), f0=44)
    seq(t, s0, s1, (s0, a), (k, b), (h, c))
@group("a_film")
def a_film(t, s0, s1): stage("U2"); high(t); u2(t); look((13, -13, 3), (0, 0, 0), 44)
# ================= why people saw UFOs
def watcher(t, x, y, p0, p1, g, lp, r=1.0, k=60, f0=44, dark=False):
    stage("SCRUB", "MTN", "POWN", "GLOW"); night(120, .30, .35, 1.0) if dark else dusk(200, .22, .12, (.05, .06, .11), .55); pose(Q["own"], "m_idle_neutral_01", t, loc=(0, 0, 0), rz=180); turn_head(Q["own"], lp, .9); orb(lp, r, k); cam(t, x, y, p0, p1, g, f0=f0)
@group("b_seen")
def b_seen(t, s0, s1):
    q = span(t, s0, s1); watcher(t, s0, s1, (.9, -3.6, 1.35), (.7, -3.1, 1.30), (.05, 1.5, 2.15), (lerp(-320, 260, q), 900, 420), 2.6, 90, 50)
@group("b_high")
def b_high(t, s0, s1):
    k = w("b_high", "The", 0, .55)
    def a(x, y): stage("CONNY"); high(t, "day", 200, 4); place("conny", (0, 0, 0), (-1, 1.5 * math.sin(t * .7), 0)); cam(t, x, y, (-27, -27, 6), (-22, -31, 5), (2, 0, 0), f0=38)
    def b(x, y): stage("U2"); high(t, "high", 60, 19); u2(t, b=5); cam(t, x, y, (-15, -17, 2), (-10, -20, 3.4), (1.5, 0, .2), f0=40)
    seq(t, s0, s1, (s0, a), (k, b))
def darksky(t, s=.30): AS.air("night", "night", az=250, h=8, move=(0, -t * .1), s=s * 3.0)
def warm_on(name, e=6, c=(1, .62, .28), d=(.85, .2, .10)):
    """The sun that is already below the horizon for everyone lower down: it only reaches this airplane."""
    l = X.get("sunhi")
    if not l: l = X["sunhi"] = sun_light("sunhi", d, e, c, None, .6); lk = bpy.data.collections.new("sunhi_l"); [lk.objects.link(o) for o in bpy.data.objects if o.parent in (X["u2"],)]; l.light_linking.receiver_collection = lk
    l.hide_render = False; l.data.energy = e; l.data.color = c; l.rotation_euler = V(d).normalized().to_track_quat("-Z", "Y").to_euler()
@group("b_sun")
def b_sun(t, s0, s1):
    k = w("b_sun", "But", 0, .48)
    def a(x, y): stage("CONNY"); darksky(t); EXP(.9); place("conny", (0, 0, 0), (-1, 1.2 * math.sin(t * .7), 0)); cam(t, x, y, (-23, -30, 7), (-26, -24, 9), (2, 0, 0), f0=40)
    def b(x, y): stage("U2"); darksky(t, .22); EXP(.55); u2(t, b=14); warm_on("u2", 9 * sst(x, x + .9, t)); cam(t, x, y, (-12, -18, -4.5), (-16, -13, -3.5), (1, 0, .3), f0=42)
    seq(t, s0, s1, (s0, a), (k, b))
@group("b_light")
def b_light(t, s0, s1):
    k = w("b_light", "where", 0, .55); stage("CONNY", "GLOW"); darksky(t); EXP(.9); place("conny", (0, 0, 0), (-1, 1.2 * math.sin(t * .7), 0)); q = 1 + .35 * noise.noise(V((t * 6, 0, 0))); orb((70, -520, 190), 2.6 * q, 260, e=0); cam(t, s0, s1, (-4, 27, 2.6), (-3, 24, 1.4), (6, -40, 12), f0=46)
@group("b_half")
def b_half(t, s0, s1): stage("U2"); high(t, "gold", 150, 9); u2(t); cam(t, s0, s1, (-15, -20, 5.5), (-9, -21, 4.6), (1, 0, 0), f0=40)
@group("r_how")
def r_how(t, s0, s1): stage("TER", "BASE"); ter(); cam(t, s0, s1, (9, -58, 30), (-6, -52, 26), (0, 4, 0), f0=38)
# ================= the A-12 and its hide-and-seek
def a12(t, loc=(0, 0, 0), rz=0, p=0, b=0): place("a12", loc, (b, p, rz))
@group("c_a12")
def c_a12(t, s0, s1):
    m, r = w("c_a12", "Made", 0, .5), w("c_a12", "As", 0, .7)
    def a(x, y): stage("HNG", "DOORS", "A12"); black(.1); q = sst(x + .1, x + 2.6, t); hlight(.9, int(2 + 14 * q)); a12(t, (2, 2, 0), 62); cam(t, x, y, (-13, -19, 2.0), (-7, -21, 2.3), (1, 0, 2.3), f0=46)
    def b(x, y): stage("HNG", "DOORS", "A12"); black(.1); hlight(.8); a12(t, (2, 2, 0), 62); cam(t, x, y, (-5.5, -18.5, 1.5), (-1.5, -11.5, 2.3), (-4.6, -9, 2.6), (2, 0, 2.5), f0=36)
    def c(x, y):
        stage("A12F", "BUL"); high(t, "high", 20, 24, .05); place("a12f", (0, 0, 0), (1.5 * math.sin(t * .8), 0, 90)); q = span(t, x, y); e = V((-3.6, lerp(16, -13.0, sst(0, .55, q)), 1.1)); place("bullet", e, ((t * 900) % 360, 0, 90), .55); look((-8.2, -17, 2.2), (-.5, -2, .4), 46)
    seq(t, s0, s1, (s0, a), (m, b), (r, c))
@group("c_pole")
def c_pole(t, s0, s1): stage("A12", "LAKE", "MTN"); day(); a12(t, (0, 0, 0), 30); look((-22, -20, 2.2), (0, 0, 2.2), 40)
@group("c_sat")
def c_sat(t, s0, s1):
    k = w("c_sat", "So", 0, .62)
    def a(x, y): stage("SAT", "TER"); ter(-.1, (.42, .58, .85), 2600); q = span(t, x, y); place("sat", (lerp(-4.2, 3.2, q), lerp(-140.5, -139.5, q), 147.6), (-38, 12, 20 + 14 * q), .62); look((0, -150, 158), (0, -27, 0), 46)
    def b(x, y): stage("HNG", "DOORS", "A12"); black(.1); sky("syferfontein_1d_clear_puresky", 90, .5); X["hday"].data.energy = 9000 * (1 - .96 * sst(x + 1.4, y + .2, t)); doors(1 - sst(x + 1.3, y + .1, t)); hlight(.35); a12(t, (0, lerp(-9, 3, sst(0, 1, span(t, x - .6, x + 2.2))), 0), 90); cam(t, x, y, (9.5, 19, 3.2), (8.0, 18, 2.6), (0, -12, 3.4), f0=54)
    seq(t, s0, s1, (s0, a), (k, b))
def heat(t, a, b=0):
    for i, o, q in X["cool"]: k = a if i == 0 else b; setv(q, "a", .92 * k); o.hide_render = k < .002
@group("c_shadow")
def c_shadow(t, s0, s1):
    p, h = w("c_shadow", "A", 0, .22), w("c_shadow", "even", 0, .72); q = sst(h - .5, h + 1.9, t)
    def a(x, y): stage("A12", "LAKE", "MTN"); day(d=(.35, .5, -.75), k=4.5); a12(t, (-4, 3, 0), 204); cam(t, x, y, (-30, -26, 30), (-24, -22, 34), (-2, 2, 0), f0=42)
    def b(x, y): stage("HEAT"); black(-.25); heat(t, 1, 0); r = math.radians(24); d = 62 * q ** 1.6; place("hotp", (-4 - d * math.cos(r), 3 - d * math.sin(r), .2), (0, 0, 24)); look_up((-2, 1, lerp(66, 58, span(t, x, y))), (-2, 1.2, 0), 44, (0, 1, 0))
    seq(t, s0, s1, (s0, a), (p, b))
@group("c_fake")
def c_fake(t, s0, s1):
    k = w("c_fake", "To", 0, .68)
    def a(x, y): stage("DEC", "LAKE", "MTN", "PM1", "PM2"); day(d=(.5, .45, -.5), k=4.2); place("decoy", (0, 0, 1), (0, 0, 24)); pose(Q["m1"], "m_work_mid", t, loc=(-9.2, -6.6, 0), rz=150); pose(Q["m2"], "m_walk_slow_01", t, loc=(6.5, lerp(-10.5, -8.2, span(t, x, y)), 0), rz=180); cam(t, x, y, (-19, -21, 8.6), (-11, -23, 10.5), (0, 0, .4), f0=42)
    def b(x, y): stage("HEAT"); black(-.25); heat(t, 1, sst(x, x + .5, t)); place("hotp", (500, 0, 0)); look_up((11, 9, lerp(74, 80, span(t, x, y))), (11, 9.2, 0), 46, (0, 1, 0))
    seq(t, s0, s1, (s0, a), (k, b))
# ================= what people say is in there
@group("d_ask")
def d_ask(t, s0, s1): lab(t, s0, s1, (.25, -2.6, 1.55), (.1, -1.1, 1.6), (0, 9, 1.6), f0=56, k=sst(s0 + .1, s0 + 1.0, t) * (.6 + .4 * (noise.noise(V((t * 9, 0, 0))) > -.1)))
def sil(t, clip="m_sit_chair_idle_neutral_01", sp=1.0): stage("SIL", "PLAZ"); black(.15); pose(Q["laz"], clip, t, speed=sp, loc=(0, .05, 0), rz=0, sit=.50)
@group("d_lazar")
def d_lazar(t, s0, s1):
    k = w("d_lazar", "with", 0, .5)
    def a(x, y): stage("TV"); black(.55); tv_at(t); cam(t, x, y, (.42, -1.75, 1.40), (.10, -.72, 1.42), (-.02, .7, 1.34), (-.08, .6, 1.40), f0=38)
    def b(x, y): sil(t, "m_gestic_talk_nervous_01" if False else "m_sit_chair_idle_nervous_01"); cam(t, x, y, (.34, -2.25, 1.22), (.26, -1.95, 1.24), (.02, 0, 1.12), f0=34)
    seq(t, s0, s1, (s0, a), (k, b))
@group("d_s4")
def d_s4(t, s0, s1):
    k, n = w("d_s4", "On", 0, .58), w("d_s4", "Not", 0, .8)
    def a(x, y): q = span(t, x, y); stage("HNG", "DOORS", "UFOS"); black(.15); hlight(.15 + .9 * sst(.35, .8, q), int(3 + 13 * sst(.3, .9, q))); cam(t, x, y, (.6, -27, 2.2), (.3, -23.5, 2.4), (0, 4, 2.4), f0=56)
    def b(x, y): ufohangar(t, x, y, (-17, -22, 7.6), (-8, -24, 8.4), (0, 2, 1.0), f0=52)
    def c(x, y): ufohangar(t, x, y, (-8.2, -20.5, .75), (-6.4, -20.8, 1.1), (0, -11, 2.2), f0=46, n=8, k=.8)
    seq(t, s0, s1, (s0, a), (k, b), (n, c))
@group("d_proof")
def d_proof(t, s0, s1):
    a_, b_ = w("d_proof", "He", 0, .2), w("d_proof", "He", 1, .74)
    def a(x, y): stage("TV"); black(.55); tv_at(t); cam(t, x, y, (-.60, -1.15, 1.45), (-.45, -.95, 1.45), (-.05, .6, 1.38), f0=36)
    def b(x, y): sil(t); cam(t, x, y, (-.95, -2.2, 1.30), (-.70, -2.3, 1.28), (.42, 0, 1.18), f0=32)
    def c(x, y): sil(t, "m_sit_chair_gestic_shrug_01"); cam(t, x, y, (.5, -2.7, 1.05), (.45, -2.5, 1.05), (.0, 0, 1.02), f0=34)
    seq(t, s0, s1, (s0, a), (a_, b), (b_, c))
@group("d_115")
def d_115(t, s0, s1):
    l, g = w("d_115", "Later", 0, .48), w("d_115", "gone", 0, .8, -.15)
    def a(x, y): ufohangar(t, x, y, (-7.4, -23.5, 1.5), (-5.0, -22.0, 1.7), (0, -11, 2.2), f0=42, n=12, k=.9)
    def b(x, y): stage("ATOM"); black(.1); atom(t, g); cam(t, x, y, (.5, -5.0, .8), (-.4, -4.4, .5), (0, 0, 0), f0=40)
    seq(t, s0, s1, (s0, a), (l, b))
@group("d_grey")
def d_grey(t, s0, s1):
    g, c_ = w("d_grey", "Grey", 0, .38), w("d_grey", "Creatures", 0, .68)
    seq(t, s0, s1, (s0, lambda x, y: lab(t, x, y, (.2, -2.2, 1.5), (.1, .6, 1.55), (0, 9, 1.6), f0=54)), (g, lambda x, y: lab(t, x, y, (-.95, .1, 1.95), (-1.15, .55, 2.05), (-2.35, 1.2, 2.10), f0=34)), (c_, lambda x, y: lab(t, x, y, (.75, .3, 1.35), (.95, 1.0, 1.55), (2.35, 2.4, 1.72), f0=44)))
@group("d_toy")
def d_toy(t, s0, s1):
    k, h = w("d_toy", "Then", 0, .62), w("d_toy", "toy", 0, .9, -.4)
    def a(x, y): stage("TOYP"); sky("photo_studio_01", 0, .35); EXP(.1); X["ph"].location = (0, 0, 0); X["ph"].rotation_euler = (0, 0, math.radians(-4)); cam(t, x, y, (.03, -.12, .46), (0, -.05, .36), (0, 0, 0), f0=40)
    def b(x, y): stage("TOY"); black(.3); q = sst(x + .1, h + .5, t); look(V((.02, -.42, .70)).lerp(V((.18, -1.75, .98)), q), V((0, .17, .705)).lerp(V((.02, .2, .76)), q), lerp(34, 50, q))
    seq(t, s0, s1, (s0, a), (k, b))
# ================= who started the story
def bar(t): stage("BAR", "PMIL", "POWN"); black(.75); pose(Q["own"], "m_gestic_talk_neutral_01" if False else "m_idle_neutral_01", t, loc=(.15, 2.72, 0), rz=-8); pose(Q["mil"], "m_gestic_talk_neutral_01", t, speed=.7, loc=(-.10, .98, 0), rz=176)
@group("e_who")
def e_who(t, s0, s1):
    k = w("e_who", "Some", 0, .66)
    def a(x, y): stage("BAR"); black(.75); cam(t, x, y, (.65, 2.75, 1.98), (1.1, 1.0, 1.85), (.55, 3.9, 1.95), (1.7, 3.9, 1.95), f0=36)
    def b(x, y): bar(t); cam(t, x, y, (-1.25, -.9, 1.60), (-1.0, -.75, 1.62), (-.06, 1.1, 1.50), f0=34); dof((-.1, 1, 1.5), 4)
    seq(t, s0, s1, (s0, a), (k, b))
@group("e_bar")
def e_bar(t, s0, s1):
    g, n = w("e_bar", "He", 0, .45), w("e_bar", "And", 0, .74)
    def a(x, y): bar(t); cam(t, x, y, (-3.0, -2.5, 1.65), (-2.2, -2.3, 1.62), (.2, 2.2, 1.35), f0=48)
    def b(x, y): bar(t); cam(t, x, y, (.55, 1.15, 1.66), (.36, 1.30, 1.58), (-.08, 1.78, 1.10), f0=36)
    def c(x, y): stage("BAR"); black(.75); cam(t, x, y, (1.1, 1.3, 1.85), (1.75, .9, 1.9), (1.0, 3.9, 1.95), (1.9, 3.9, 1.97), f0=40)
    seq(t, s0, s1, (s0, a), (g, b), (n, c))
@group("e_fake")
def e_fake(t, s0, s1):
    k, n = w("e_fake", "In", 0, .25), w("e_fake", "But", 0, .7)
    def a(x, y): stage("BAR"); black(.75); cam(t, x, y, (1.45, 2.7, 1.66), (1.45, 2.95, 1.64), (1.45, 3.92, 1.62), f0=34)
    def b(x, y): bar(t); cam(t, x, y, (-1.05, 2.05, 1.60), (-.95, 1.95, 1.62), (-.10, 1.0, 1.62), f0=30); dof((-.1, 1, 1.6), 3.5)
    def c(x, y): stage("HNG", "DOORS", "F117"); black(.1); hlight(.4, 5); place("f117", (0, 2, 0), (0, 0, 20)); cam(t, x, y, (-7, -20, 1.6), (-5, -19, 1.6), (0, -2, 2), f0=42)
    seq(t, s0, s1, (s0, a), (k, b), (n, c))
@group("e_f117")
def e_f117(t, s0, s1):
    k = w("e_f117", "A", 0, .5)
    def a(x, y): q = sst(x - .05, x + 1.1, t); stage("HNG", "DOORS", "F117"); black(.1); hlight(.05 + .36 * q, int(2 + 14 * q)); place("f117", (0, 2, 0), (0, 0, 20)); cam(t, x, y, (-5, -19, 1.6), (-1, -18.4, 2.1), (0, -2, 2), f0=44)
    def b(x, y): stage("HNG", "DOORS", "F117"); black(.1); hlight(.42); place("f117", (0, 2, 0), (0, 0, 20)); cam(t, x, y, (15, -14, 8.5), (10, -18, 7.0), (0, 2, 1.2), f0=44)
    seq(t, s0, s1, (s0, a), (k, b))
def f117n(t, tc, h=46, x=-4, v=34, blink=True):
    y = (t - tc) * v; place("f117n", (x, -y, h), (-3, 0, 0)); [setattr(bpy.data.objects["f_" + n], "hide_render", n == "nt" and math.sin(t * 9) < .3) for n in ("nl", "nr", "nt")]
@group("e_night")
def e_night(t, s0, s1):
    k = w("e_night", "And", 0, .74)
    def a(x, y): stage("F117N", "MTN", "SCRUB"); night(20, .14, .22, 1.2, (.3, .5, .55)); f117n(t, x + 2.9, 30, -2, 20); e = X["f117n"].location; look((3, -16, 1.5), V((0, -6, 22)).lerp(e, .55), 58)
    def b(x, y): watcher(t, x, y, (.55, -2.5, 1.75), (.42, -2.1, 1.72), (.0, 2.5, 2.35), (lerp(60, 190, span(t, x, y)), 900, 330), 2.2, 110, 46, True)
    seq(t, s0, s1, (s0, a), (k, b))
@group("e_mig")
def e_mig(t, s0, s1):
    k = w("e_mig", "America", 0, .28); stage("HNG", "DOORS", "MIG"); black(.1); hlight(.9); place("mig", (0, 0, 0), (1.5, 0, 24)); cam(t, s0, s1, (-9.5, -15.5, 2.2), (-3.2, -17.2, 2.4), (0, -.5, 1.9), f0=42)
# ================= the part that hurt people
W1 = ("PM1", "m_idle_look_around_01", (4.2, -7.6, 0), 190); W2 = ("PM2", "m_idle_neutral_01", (5.6, -7.0, 0), 200)
@group("f_worse")
def f_worse(t, s0, s1):
    k = w("f_worse", "Yes", 0, .42)
    def a(x, y): stage("FEN", "SCRUB", "MTN"); night(20, .2, .3, 1.3); cam(t, x, y, (-6, -4.5, 1.5), (-4.5, -4.5, 1.5), (-2, 1, 1.6), f0=46)
    seq(t, s0, s1, (s0, a), (k, lambda x, y: pit(t, x, y, (-4, -19, 1.9), (-2.4, -16, 1.7), (0, 0, 2.6), f0=48)))
@group("f_burn")
def f_burn(t, s0, s1):
    k = w("f_burn", "And", 0, .6)
    def b(x, y): pit(t, x, y, (7.3, -10.1, 1.72), (6.8, -9.7, 1.70), (4.0, -5.5, 1.62), (3.4, -4.5, 1.7), f0=42, who=(W1, W2), ex=.5)
    seq(t, s0, s1, (s0, lambda x, y: pit(t, x, y, (-8.5, -9.5, 2.1), (-6.4, -10.3, 1.9), (0, 0, 1.9), f0=50, who=(W1, W2))), (k, b))
@group("f_died")
def f_died(t, s0, s1):
    k = w("f_died", "Their", 0, .42)
    def a(x, y): pit(t, x, y, (4.9, -12.6, 1.55), (4.9, -11.6, 1.55), (4.9, -6, 1.45), f0=36, who=(W1, W2), ex=.15)
    def b(x, y): stage("COURT"); black(.95); cam(t, x, y, (.92, -.62, .34), (.72, -.60, .30), (.36, .12, .06), f0=34); dof((.4, .14, .08), 5.6)
    seq(t, s0, s1, (s0, a), (k, b))
@group("f_secret")
def f_secret(t, s0, s1):
    k = w("f_secret", "In", 0, .45); stage("COURT"); black(.95)
    def a(x, y): cam(t, x, y, (-.02, -.42, .44), (-.06, -.28, .36), (-.09, .07, 0), (-.09, .12, 0), f0=36)
    def b(x, y): cam(t, x, y, (.42, -.72, .24), (.34, -.70, .22), (.08, -.16, .0), f0=36); dof((.16, -.28, .01), 5.6)
    seq(t, s0, s1, (s0, a), (k, b))
# ================= today
@group("g_now")
def g_now(t, s0, s1):
    k = w("g_now", "But", 0, .58)
    def a(x, y): stage("FEN", "SCRUB", "MTN", "ROAD"); dusk(20, .35, .3, (.10, .11, .17), .5); X["scam"].rotation_euler = (math.radians(-12), 0, math.radians(-10 - 34 * sst(0, 1, span(t, x, y)))); cam(t, x, y, (.2, -3.4, 2.6), (.5, -2.9, 2.9), (1.35, .2, 3.6), f0=44)
    def b(x, y): stage("TER", "BASE"); ter(); cam(t, x, y, (16, -62, 34), (4, -46, 20), (-4, -4, 0), (-8.4, -7, 0), f0=34, f1=26)
    seq(t, s0, s1, (s0, a), (k, b))
def covered(t, x, y, p0, p1, g0, g1=None, f0=46, k=.5, n=6, ex=.15, rz=0): stage("HNG", "DOORS", "COV"); black(ex); hlight(k, n); place("cov", (0, 2, 0), (0, 0, rz)); cam(t, x, y, p0, p1, g0, g1, f0=f0)
@group("g_guess")
def g_guess(t, s0, s1):
    k, m = w("g_guess", "The", 1, .46), w("g_guess", "And", 0, .7)
    seq(t, s0, s1, (s0, lambda x, y: covered(t, x, y, (0, -25.5, 4.6), (0, -22, 4.0), (0, 0, 2.0), f0=50)), (k, lambda x, y: covered(t, x, y, (-12, -20, 8.4), (-5, -22.5, 8.8), (0, 1, 1.0), f0=50, k=.5, n=12)), (m, lambda x, y: covered(t, x, y, (1.5, -14, 1.5), (-.6, -13.4, 1.7), (0, -2, 2.9), f0=40, k=.5, n=5)))
@group("g_alien")
def g_alien(t, s0, s1):
    a_, b_, c_, d_ = w("g_alien", "In", 0, .17), w("g_alien", "You", 0, .44), w("g_alien", "But", 0, .6), w("g_alien", "What", 0, .8)
    def a(x, y): lab(t, x, y, (.2, 2.2, 1.5), (.1, .2, 1.5), (0, 12, 1.6), f0=52, k=1 - .55 * sst(x + .8, y, t))
    def b(x, y): stage("LAB"); black(.35); lab_at(t, .42); [setattr(o, "hide_render", True) for o in X["aliens"]]; cam(t, x, y, (-.5, -1.2, 1.7), (-.2, .6, 1.7), (-1.6, 3.6, 1.7), (-.9, 6, 1.7), f0=50)
    def c(x, y): stage("FEN", "SCRUB", "MTN", "POWN"); dusk(20, .30, .2, (.08, .09, .15), .5); pose(Q["own"], "m_idle_look_around_02", t, loc=(-.3, -1.3, 0), rz=180); cam(t, x, y, (1.0, -4.6, 1.6), (.7, -4.0, 1.6), (-.2, 0, 1.55), f0=44)
    def d(x, y): stage("LAKE", "MTN"); day(d=(.75, .25, -.20), k=3.2, hz=(.80, .68, .58)); cam(t, x, y, (0, -18, 1.4), (0, -10, 1.6), (-40, 300, 20), f0=44)
    def e(x, y):
        q = (t - x) / max(.1, y - x); e_ = ("u2", "a12", "f117")[min(2, int(q * 3.0))]
        if e_ == "u2": stage("U2"); high(t, "gold", 150, 9); u2(t, b=8); cam(t, x, y, (-15, -20, 5.5), (-3, -21, 4.0), (1, 0, 0), f0=40)
        elif e_ == "a12": stage("A12F"); high(t, "high", 20, 24, .05); place("a12f", (0, 0, 0), (4, 0, 90)); cam(t, x, y, (-16, -20, 4), (-10, -23, 5), (0, 0, 0), f0=46)
        else: stage("HNG", "DOORS", "F117"); black(.1); hlight(.95); place("f117", (0, 2, 0), (0, 0, 20)); cam(t, x, y, (-9, -19, 2.0), (2, -18.4, 2.3), (0, -1, 1.8), f0=42)
    seq(t, s0, s1, (s0, a), (a_, b), (b_, c), (c_, d), (d_, e))
# ================= the answer
@group("z_sum")
def z_sum(t, s0, s1):
    a_, b_, c_, d_, e_ = w("z_sum", "Area", 0, .2), w("z_sum", "stealth", 0, .46), w("z_sum", "enemy", 0, .55), w("z_sum", "poisonous", 0, .64, -.35), w("z_sum", "Not", 0, .74)
    def o(x, y): stage("TER", "BASE"); ter(); cam(t, x, y, (24, -70, 38), (18, -62, 32), (-2, 2, 0), f0=36)
    def a(x, y): stage("U2"); high(t, "high", 60, 15); u2(t, b=-10); cam(t, x, y, (13, -13, -3.6), (17, -7, -2.0), (0, .5, .4), f0=40)
    def b(x, y): stage("HNG", "DOORS", "F117"); black(.1); hlight(.95); place("f117", (0, 2, 0), (0, 0, 20)); cam(t, x, y, (-4, -18.4, 1.9), (-1, -18.2, 2.0), (0, -1, 1.8), f0=42)
    def c(x, y): stage("HNG", "DOORS", "MIG"); black(.1); hlight(.9); place("mig", (0, 0, 0), (1.5, 0, 24)); cam(t, x, y, (-5, -16, 2.2), (-3, -16.4, 2.3), (0, -.5, 1.9), f0=40)
    def d(x, y): pit(t, x, y, (-4, -14, 1.9), (-3, -13, 1.8), (0, 0, 2.3), f0=50)
    def e(x, y): lab(t, x, y, (.2, -1.6, 1.5), (.1, -2.4, 1.5), (0, 9, 1.6), f0=54, k=.02 + .98 * (1 - sst(x + .6, x + 1.9, t)))
    seq(t, s0, s1, (s0, o), (a_, a), (b_, b), (c_, c), (d_, d), (e_, e))
@group("z_moral")
def z_moral(t, s0, s1):
    k = w("z_moral", "And", 1, .58) if False else w("z_moral", "sometimes", 0, .56, -.4)
    def a(x, y): q = span(t, x, y); watcher(t, x, y, (-1.0, -3.0, 1.5), (-.7, -2.6, 1.5), (.05, 1.5, 2.1), (lerp(200, -120, q), 900, 400), 2.4, 90, 48)
    def b(x, y): stage("FEN", "SCRUB", "MTN", "ROAD"); night(20); X["scam"].rotation_euler = (math.radians(-12), 0, math.radians(-24)); cam(t, x, y, (-3.4, -5.2, 1.5), (-.6, -5.6, 1.7), (-1.2, .5, 1.7), (0, .5, 1.9), f0=46)
    seq(t, s0, s1, (s0, a), (k, b))
@group("z_end")
def z_end(t, s0, s1):
    k = w("z_end", "It", 0, .68, -.25) if False else E_("z_end") - 1.9; n = s1
    def a(x, y): stage("ROAD", "SCRUB", "MTN", "SUV", "GLOW"); night(20, .16, .16); place("suv", (1.7, -58 - (t - x) * 3, 0), (0, 0, 180)); q = span(t, x, y); orb((lerp(-160, 20, q), lerp(1100, 420, q), lerp(150, 120, q)), lerp(2.0, 2.4, q), 120, e=0); cam(t, x, y, (-1.9, -71, 1.7), (-1.5, -69, 1.8), (1.2, 0, 7.5), f0=46)
    def b(x, y): stage("F117N", "MTN", "SCRUB", "ROAD"); night(20, .14, .22, 1.2, (.3, .5, .55)); f117n(t, x + 2.2, 24, 0, 11); e = X["f117n"].location; look((1.5, -34, 1.2), V((0, e.y * .8 - 2, e.z * .84)), 60)
    seq(t, s0, s1, (s0, a), (k, b))
def E_(k): return KE(k)
