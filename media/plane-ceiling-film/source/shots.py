# The shots, keyed to the voice lines. Each function gets the film time t and its own start s0 and end s1.
UNDER = 24.0                                                 # height of the red line above the airplane in the hook
def w(k, word, n=0, frac=.5, d=-.12): return WW(k, word, n, frac) + d
def line_at(z, a=1.0): AR["line"][0].location = (0, 0, z); setv(AR["line"][1], "amt", a); setv(AR["line"][1], "mv", NOW["t"] * 22)
def stage(*n): show_only(*n)
YOU = V(SEATS(5, 2, -1)) + V((.06, 0, 1.12))                  # the head of the passenger we follow
@group("h_line")
def h_line(t, s0, s1):
    def a(x, y): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 7.5); line_at(UNDER); lin(t, x, y, (50, -41, 9.5), (45, -37, 10.5), (1, 0, 8.6), f0=46)
    def b(x, y): stage("B787", "LINE"); sk("dusk", 118, t); u = span(t, x, y); b787(t, 9, p=(0, 0, lerp(-6, 6, u))); line_at(UNDER); lin(t, x, y, (-44, 16, UNDER + 15), (-38, 12, UNDER + 9), (10, 0, 4), f0=50)
    seq(t, s0, s1, (s0, a), (s0 + .58 * (s1 - s0), b))
@group("h_cross")
def h_cross(t, s0, s1):
    e = w("h_cross", "The", 0, .33); c = w("h_cross", "And", 0, .55); f = w("h_cross", "fifteen", 0, .80, -.25)
    def a(x, y): wing(t, 15 + 2 * span(t, x, y), sm(span(t, x + .5, x + 1.7))); lin(t, x, y, (3.6, -8.4, 1.5), (3.0, -7.6, 1.6), (-.6, 0, .55), f0=48, shake=.03, sf=2)
    def b(x, y): u = span(t, x + .5, y - .3); engine(t, lerp(1, .2, sm(u)), lerp(1, .04, sm(u))); lin(t, x, y, (-.5, -4.6, 1.0), (-.9, -4.2, .8), (-1.3, 0, 0), f0=46)
    def d(x, y): inside(t); masks(t, x + .15); lin(t, x, y, (3.1, .10, 1.42), (2.75, .06, 1.40), (.4, -.75, 1.20), f0=60, shake=.03, sf=2)
    def g(x, y): inside(t, s=.85); masks(t, c + .15); face((2.0, -.6, 1.7), YOU, 6); lin(t, x, y, (1.75, -1.02, 1.24), (1.62, -1.08, 1.22), YOU, f0=38, shake=.008); ov("count", n=int(max(0, 15 - (t - f) * 1.6)), t0=f, t1=y)
    seq(t, s0, s1, (s0, a), (e, b), (c, d), (f, g))
@group("h_why")
def h_why(t, s0, s1): stage("B787", "LINE"); sk("dusk", 20, t); b787(t, 8, trail=.8); line_at(UNDER + 6); lin(t, s0, s1, (-66, -21, -10), (-56, -17, -8), (12, 0, 9), f0=52)

def night(t, az=60, **k): sk("night", az, t, **k); EXP(.75)
@group("n_night")
def n_night(t, s0, s1):
    m = w("n_night", "two", 0, .42)
    def a(x, y): stage("RJ"); night(t, 100); jetnight(t); rjet_at(t, 5); lin(t, x, y, (24, -19, 1.5), (18, -20, 2.5), (-1, 0, 0), f0=42)
    def b(x, y): stage("CK"); cockpit(t); night(t, 30); lin(t, x, y, (9.66, .02, .09), (9.74, .03, .07), (10.5, .28, -.16), f0=64, f1=60, shake=.002)
    seq(t, s0, s1, (s0, a), (m, b))
@group("n_top")
def n_top(t, s0, s1):
    m = w("n_top", "So", 0, .30); q = w("n_top", "Forty", 0, .78)
    def a(x, y): inside(t, -60, "night", .7, hide=True); EXP(.35); CB["key"].data.energy = 26; mat_val(CB["led"], .55); mat_val(CB["led2"], 2.0); lin(t, x, y, (-3.4, 0, 1.34), (-2.8, 0, 1.32), (3, 0, 1.12), f0=60)
    def b(x, y): stage("RJ"); night(t, 150); jetnight(t, 1.2); u = span(t, x, y); rjet_at(t, 9, z=lerp(-2.5, 1.5, u)); lin(t, x, y, (-25, -12, -5.5), (-21, -12, -5), (2, 0, 1.2), f0=44); alt(lerp(31000, 40400, u))
    def c(x, y): stage("RJ"); night(t, 60); jetnight(t, 1.1); rjet_at(t, 5 - 2 * span(t, x, y)); lin(t, x, y, (19, -10.5, 5), (17, -10, 4.4), (2, 0, .2), f0=44); alt(lerp(40400, 41000, ease(t, x, x + 1.0)))
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("n_made")
def n_made(t, s0, s1):
    m = w("n_made", "Even", 0, .22)
    def a(x, y): stage("CK"); cockpit(t); night(t, 30); lin(t, x, y, (10.02, .10, .06), (10.05, .16, .05), (10.55, .33, -.10), f0=50, shake=.0015)
    def b(x, y): stage("RAD"); hdri(0, 0, 1, 0.0); setv(Q["sweep"], "mv", t * .28); lin(t, x, y, (-.22, -.62, .14), (-.02, -.40, .08), (.03, 0, .01), (.05, 0, .025), f0=46); EXP(.2)
    seq(t, s0, s1, (s0, a), (m, b))
@group("n_silent")
def n_silent(t, s0, s1):
    b0 = w("n_silent", "both", 0, .45, .0); off = 1 - sm(span(t, b0 + .2, b0 + 1.3)); m = b0 + 1.5; fl = off * (1 if off > .95 else .55 + .45 * abs(math.sin(t * 23)))
    def a(x, y): stage("RJ"); night(t, 100); jetnight(t, 1.6 * fl, 1, .9); rjet_at(t, 6); lin(t, x, y, (-15.5, -8.0, 2.1), (-13.6, -7.0, 1.6), (-6.2, .2, .2), f0=42)
    def b(x, y): stage("RJ"); night(t, 100, s=.75); jetnight(t, 0, .8, .25); rjet_at(t, 3 - 9 * span(t, x, y), -14 * sm(span(t, x, y + .5))); lin(t, x, y, (30, -42, 12), (30, -46, 13), (0, 0, -1), (0, 0, -4), f0=38)
    seq(t, s0, s1, (s0, a), (m, b))
@group("n_how")
def n_how(t, s0, s1):
    m = w("n_how", "The", 0, .32); q = w("n_how", "So", 0, .72)
    def a(x, y): stage("RJ"); night(t, 100); jetnight(t, 0, .8, .2); u = span(t, x, y); rjet_at(t, -22, -24 - 14 * u); lin(t, x, y, (13, -15, 21), (15, -17, 26), (0, 0, 0), f0=44)
    def b(x, y): stage("FLY"); u = sm(span(t, x, y)); sk("day", 40, t, h=lerp(9, 3.0, u), to="d5", mix=u); air_past(t, 240, (10, 12, 8), 5, r=.03); lin(t, x, y, (-7, 0, 1.6), (-6, 0, .2), (4, 0, -1.6), (4, 0, -.2), f0=60)
    def c(x, y): stage("B787"); u = span(t, x, y); sk("day", 150, t, name="d5", h=lerp(1.6, 4.2, sm(u))); b787(t, 15, p=(lerp(-14, 16, u), 0, lerp(-9, 8, u))); lin(t, x, y, (44, -40, -9), (47, -41, -8), (lerp(-14, 16, u) * .8, 0, lerp(-9, 8, u) * .8), f0=46); alt(lerp(600, 4000, u))
    seq(t, s0, s1, (s0, a), (m, b), (q, c))

def box_on(t, n, c=(0, 0, 0), size=2.0): Q["box"].location = c; Q["box"].scale = (1, 1, 1); Q["pc"].at(t, c, (size,) * 3, n)
@group("a_tiny")
def a_tiny(t, s0, s1):
    m = w("a_tiny", "But", 0, .30); q = w("a_tiny", "And", 0, .66)
    def a(x, y): stage("B787"); sk("day", 150, t, name="d5", h=4.0); b787(t, 6); lin(t, x, y, (15, -26, 3.5), (18, -25, 4.5), (4, 0, .5), f0=46); alt(4200)
    def b(x, y): stage("BOX"); sk("dusk", 200, t, name="d5", h=3.5, s=.8); box_on(t, 420); lin(t, x, y, (4.6, -5.2, 1.7), (3.1, -3.9, 1.1), (0, 0, 0), f0=40)
    def c(x, y): stage("BOX"); sk("dusk", 200, t, name="d5", h=3.5, s=.8); box_on(t, 420); lin(t, x, y, (1.55, -1.9, .35), (1.15, -1.45, .25), (0, 0, 0), f0=48, dof=((0, -.2, 0), 2.0))
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("a_climb")
def a_climb(t, s0, s1):
    k = "a_climb"; T = [(s0, 4200), (w(k, "Now", 0, .1, .3), 4200), (w(k, "Ten", 0, .22, .5), 10000), (w(k, "Twenty", 0, .42, .4), 20000), (w(k, "Thirty", 0, .54, .4), 30000), (s1, 38500)]; ft = 4200
    for (a, x), (b, y) in zip(T, T[1:]):
        if a <= t: ft = lerp(x, y, sm(span(t, a, b)))
    u = clamp((ft - 4200) / 34300); stage("BOX"); n = int(lerp(420, 118, u ** .85)); lo, hi = ("d5", "d8") if u < .5 else ("d8", "day"); sk("dusk", 200, t, s=.8, name=lo, to=hi, mix=(u * 2) % 1.0 if u < 1 else 1, h=lerp(3.5, 8.6, u)); box_on(t, n); a = lerp(-52, -118, span(t, s0, s1)); d = lerp(5.4, 4.6, u); alt(ft); lin(t, s0, s1, (d * math.cos(math.radians(a)), d * math.sin(math.radians(a)), 1.0), (d * math.cos(math.radians(a)), d * math.sin(math.radians(a)), 1.0), (-.35 * math.sin(math.radians(a)) * 0, 0, -.05), f0=42)
@group("a_quarter")
def a_quarter(t, s0, s1):
    m = w("a_quarter", "And", 0, .50)
    def a(x, y): stage("BOX", "BOX2"); sk("dusk", 200, t, s=.8); box_on(t, 420, (-1.45, 0, 0)); Q["box2"].location = (1.45, 0, 0); Q["pc2"].at(t, (1.45, 0, 0), (2, 2, 2), 105); lin(t, x, y, (.5, -7.6, 1.6), (.1, -6.7, 1.2), (0, 0, .05), f0=42)
    def b(x, y): stage("CAB", "FROST"); sk("day", 160, t); cabin_people(t); o, mt = Q["frost"]; X = -5 + cabin.WH * 11.5; o.location = (X, cabin.wall_y(1.04) + .0875, 1.04); setv(mt, "amt", lerp(.10, .85, span(t, x, y))); CB["key"].data.energy = 60; lin(t, x, y, (X - .30, 1.18, 1.10), (X - .16, 1.36, 1.07), (X, 1.95, 1.04), f0=44)
    seq(t, s0, s1, (s0, a), (m, b))
@group("a_gift")
def a_gift(t, s0, s1):
    m = w("a_gift", "Because", 0, .30); q = w("a_gift", "The", 0, .56)
    def a(x, y): stage("B787", "TRAIL"); sk("day", 60, t); b787(t, 2.5, trail=.95); lin(t, x, y, (-52, 34, 17), (-44, 34, 14), (-4, 0, -1), f0=46)
    def b(x, y): stage("B787", "FLY"); sk("day", 150, t); b787(t, 2.5); air_past(t, 90, (70, 30, 16), 46, (6, -14, 0), .11); lin(t, x, y, (37, -21, 3), (34, -24, 3.4), (8, 0, -.5), f0=44)
    def c(x, y): stage("B787", "TRAIL"); sk("day", 150, t); b787(t, 2.5, trail=.95); lin(t, x, y, (30, -56, 9), (6, -58, 8), (6, 0, 0), (-10, 0, 0), f0=44)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("a_traps")
def a_traps(t, s0, s1):
    m = w("a_traps", "But", 0, .28); q = w("a_traps", "And", 0, .58); h = (m + q) / 2
    def a(x, y): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 4); line_at(UNDER); lin(t, x, y, (60, 10, 3), (54, 9, 3), (0, 0, 5), f0=44)
    def b(x, y): wing(t, 5); lin(t, x, y, (4.0, -7.6, 2.0), (3.6, -7.0, 1.8), (-.3, .8, .3), f0=44)
    def c(x, y): engine(t); lin(t, x, y, (4.6, -3.6, .9), (4.2, -3.4, .8), (.6, 0, 0), f0=46)
    def d(x, y): inside(t, s=.10); CB["key"].data.energy = 0; mat_val(CB["led"], 0); mat_val(CB["led2"], 0); EXP(.6); face((1.6, -.3, 1.7), YOU, 4.5); lin(t, x, y, (2.1, -.72, 1.26), (1.8, -.86, 1.24), YOU, f0=40)
    seq(t, s0, s1, (s0, a), (m, b), (h, c), (q, d))

@group("w_push")
def w_push(t, s0, s1):
    m = w("w_push", "A", 1, .16) if False else w("w_push", "wing", 0, .22, -.25); q = w("w_push", "With", 0, .62)
    def a(x, y): stage("B787"); sk("day", 150, t); b787(t, 3, roll=8 - 4 * span(t, x, y)); lin(t, x, y, (15, -16, 8), (12, -20, 7), (-2, -13, -.5), (-3, -16, 0), f0=50)
    def b(x, y): wing(t, 5, speed=8); lin(t, x, y, (3.4, -9.4, 1.7), (.6, -9.0, .9), (-.5, 0, .1), f0=46)
    def c(x, y): u = span(t, x, y); wing(t, 5, speed=8 + 16 * sm(u), skip=2); lin(t, x, y, (-4.2, -7.4, 2.1), (-2.2, -7.2, 1.6), (-.6, .8, .1), f0=46, shake=.02)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("w_slow")
def w_slow(t, s0, s1):
    g = w("w_slow", "lets", 0, .30, 0); m = w("w_slow", "The", 0, .46); q = w("w_slow", "Pilots", 0, .78)
    def a(x, y): u = sm(span(t, x, g + .3)); wing(t, lerp(5, 17.5, u), sm(span(t, g - .1, g + 1.1)), speed=lerp(9, 6, u)); lin(t, x, y, (2.6, -9.0, 1.3), (2.0, -8.2, 1.4), (-.7, 0, .35), f0=46)
    def b(x, y): stage("B787"); u = span(t, x, y); sk("day", 150, t); b787(t, lerp(15, -9, sm(u)), roll=lerp(0, 22, sm(u)), p=(0, 0, lerp(3, -15, u * u))); lin(t, x, y, (42, -36, 5), (40, -36, 1), (0, 0, 2), (0, 0, -9), f0=46, shake=.25, sf=2.4)
    def c(x, y): wing(t, 17.5, 1.0, speed=6); lin(t, x, y, (-3.4, -6.4, 2.4), (-2.7, -6.0, 2.2), (-1.0, .6, .7), f0=48, shake=.03, sf=2)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("w_then")
def w_then(t, s0, s1): stage("B787", "FLY"); K.sky("day", az=150, move=((t - s0 - 1.2) * KMS * 5, 0)); b787(t, 1); air_past(t, 160, (90, 40, 20), 170, r=.07); lin(t, s0, s1, (-39, -9, 5.5), (-31, -7, 4.2), (20, 0, 0), f0=58, f1=66, shake=.22, sf=3)
@group("w_fast")
def w_fast(t, s0, s1):
    m = w("w_fast", "It", 0, .52); q = w("w_fast", "And", 0, .72)
    def a(x, y): stage("B787", "FLY"); sk("day", 60, t); b787(t, 1); air_past(t, 260, (60, 26, 14), 90, (24, 0, 0), .10); lin(t, x, y, (50, -17, 4), (45, -15, 3), (16, 0, 0), f0=44)
    def b(x, y): wing(t, 2.5, speed=22, shock=sm(span(t, x + .2, x + 1.0)) * 1.0); lin(t, x, y, (4.4, -6.6, 2.7), (3.5, -6.2, 2.4), (-.7, 1.4, .7), f0=46, shake=.03, sf=3)
    def c(x, y): stage("B787"); sk("day", 150, t); j = sm(span(t, x, x + .4)); b787(t, 1 + .5 * j * math.sin(t * 38), roll=.9 * j * math.sin(t * 31), p=(0, 0, .12 * j * math.sin(t * 44))); lin(t, x, y, (3, -24, 6.5), (0, -25, 6), (-5, -14, 0), f0=48, shake=.35, sf=9)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
def between(t, z, p0, p1, g0, g1, a, b, f0=52, f1=None, mood="dusk", az=60, amt=1.0, apex=0.0, who="B787", **k):
    stage(who, "WALL"); sk(mood, az, t); walls(t, amt, z, apex, k.pop("slow", 1), k.pop("fast", 1)); lin(t, a, b, p0, p1, g0, g1, f0=f0, f1=f1, **k)
def wall_tags(a, z, xs=0, x=30):
    y = gap(z) * .94; ov("wtag", p=[x, y, 2], text="TOO SLOW", color="#4da3ff", t0=a, t1=a + 99); ov("wtag", p=[x, -y, 2], text="TOO FAST", color="#ff5a45", t0=a, t1=a + 99)
@group("w_between")
def w_between(t, s0, s1):
    m = w("w_between", "The", 0, .55); f = w("w_between", "And", 0, .30, 0)
    def a(x, y): b787(t, 3); between(t, 60, (-92, 0, 26), (-80, 0, 22), (20, 0, 4), None, x, y, f0=66, slow=sm(span(t, x + .2, x + .8)), fast=sm(span(t, f, f + .6))); wall_tags(x, 60) if t > f else ov("wtag", p=[30, gap(60) * .94, 2], text="TOO SLOW", color="#4da3ff", t0=x, t1=x + 99)
    def b(x, y): b787(t, 3, roll=3 * math.sin((t - x) * 1.2)); between(t, 60, (74, 22, 9), (62, 20, 8), (0, 0, 2), None, x, y, f0=62)
    seq(t, s0, s1, (s0, a), (m, b))
@group("w_gap")
def w_gap(t, s0, s1):
    m = w("w_gap", "But", 0, .22); k = "w_gap"; c1, c2, c3 = w(k, "Closer", 0, .62, 0), w(k, "Closer", 1, .74, 0), w(k, "Closer", 2, .88, 0)
    def Z(t): return 40 + 90 * sm(span(t, m, c1)) + 30 * sm(span(t, c1, c1 + .6)) + 26 * sm(span(t, c2, c2 + .6)) + 22 * sm(span(t, c3, c3 + .7))
    ft = lerp(20000, 41500, clamp((Z(t) - 40) / 168)); alt(ft)
    def a(x, y): b787(t, 3); between(t, 40, (-104, 10, 40), (-96, 8, 36), (20, 0, 4), None, x, y, f0=70); wall_tags(x, 40)
    def b(x, y): b787(t, 9); between(t, Z(t), (-86, 0, 20), (-62, 0, 11), (24, 0, 6), None, x, y, f0=64, apex=sm(span(t, c1, s1)))
    def c(x, y): b787(t, 6, roll=1.6 * math.sin(t * 3)); between(t, Z(t), (70, -6, 6), (54, -4, 5), (0, 0, 4), None, x, y, f0=52, apex=.8, shake=.10, sf=2)
    seq(t, s0, s1, (s0, a), (m, b), (c2, c))
@group("w_corner")
def w_corner(t, s0, s1):
    m = w("w_corner", "Pilots", 0, .42); q = w("w_corner", "The", 0, .74, -.1)
    def a(x, y): b787(t, 4, roll=2 * math.sin(t * 3.4)); between(t, lerp(212, 234, span(t, x, y)), (-62, 0, 11), (-50, 0, 9), (20, 0, 5), None, x, y, f0=54, apex=1, shake=.12, sf=2.5)
    def b(x, y): b787(t, 3); between(t, 218, (-250, 60, -60), (-205, 40, -40), (0, 0, 10), None, x, y, f0=40, apex=1)
    def c(x, y): b787(t, 3); between(t, 218, (-235, 0, 8), (-150, 0, 14), (20, 0, 22), None, x, y, f0=36, apex=1.0)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("w_stay")
def w_stay(t, s0, s1):
    m = w("w_stay", "So", 0, .55)
    def a(x, y): u = span(t, x, y); r = 26 * sm(u * 1.2); b787(t, 3, roll=r, p=(0, -7 * sm(u), 0)); between(t, 224, (-58, 5, 11), (-50, 6, 10), (12, -3, 3), None, x, y, f0=52, apex=1, shake=.2 * u, sf=4, fast=1 + .8 * u)
    def b(x, y): b787(t, 2.5, trail=.8); z = lerp(150, 70, sm(span(t, x, y))); between(t, z, (62, -44, 12), (58, -46, 12), (0, 0, 5), None, x, y, f0=60)
    seq(t, s0, s1, (s0, a), (m, b))

@group("e_breath")
def e_breath(t, s0, s1):
    k = "e_breath"; m = w(k, "It", 0, .28); q = w(k, "squeezes", 0, .46); f = w(k, "burns", 0, .58); o = w(k, "blows", 0, .72); z = w(k, "That", 0, .88)
    def a(x, y): stage("B787"); sk("day", 150, t); b787(t, 3); e = P["b787"]["eng"][0]; g = V((e.x, -abs(e.y), e.z)); lin(t, x, y, g + V((13, -7, 1.6)), g + V((8.5, -4, .8)), g + V((-1, 0, 0)), f0=40)
    def b(x, y): engine(t); lin(t, x, y, (5.6, -2.6, .7), (4.2, -2.3, .5), (.9, 0, 0), f0=44)
    def c(x, y): engine(t); lin(t, x, y, (1.6, -3.5, .55), (.0, -3.2, .45), (.2, 0, 0), (-.9, 0, 0), f0=42)
    def d(x, y): engine(t, 1, 1.15); lin(t, x, y, (-1.2, -2.7, .4), (-1.8, -2.3, .3), (-1.6, 0, 0), (-1.95, 0, 0), f0=40)
    def h(x, y): engine(t, 1, 1.1); lin(t, x, y, (-6.4, -3.4, .9), (-7.4, -3.2, 1.0), (-3.2, 0, 0), f0=46)
    def i(x, y): engine(t, 1, 1.1); lin(t, x, y, (1.4, -8.6, 1.8), (.8, -8.2, 1.6), (-1.0, 0, 0), f0=44)
    seq(t, s0, s1, (s0, a), (m, b), (q, c), (f, d), (o, h), (z, i))
@group("e_thin")
def e_thin(t, s0, s1):
    m = w("e_thin", "Less", 0, .50); u = sm(span(t, s0, s0 + 1.6)); q = w("e_thin", "Less", 1, .74)
    def a(x, y): engine(t, lerp(1, .22, u), lerp(1, .42, u)); lin(t, x, y, (5.2, -3.6, 1.0), (4.6, -3.4, .9), (.5, 0, 0), f0=46)
    def b(x, y): engine(t, .22, .40); lin(t, x, y, (3.2, -6.2, 1.2), (2.6, -6.0, 1.1), (.8, 0, 0), f0=44)
    def c(x, y): engine(t, .22, .38); lin(t, x, y, (-6.2, -4.0, 1.0), (-6.6, -3.8, .9), (-2.6, 0, 0), f0=46)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("e_top")
def e_top(t, s0, s1):
    m = w("e_top", "There", 0, .64); ft = 38000 + 3000 * (1 - math.exp(-(t - s0) * .9)) + 6 * math.sin(t * 2); alt(ft)
    def a(x, y): stage("B787", "TRAIL"); sk("dusk", 150, t); b787(t, 8, trail=.9, p=(0, 0, 4 * (1 - math.exp(-(t - x) * .9)))); lin(t, x, y, (40, -34, -8), (36, -36, -7), (0, 0, 3), f0=46)
    def b(x, y): stage("B787", "LINE"); sk("dusk", 150, t); b787(t, 6 - 2 * span(t, x, y), p=(0, 0, 3.4 - .8 * span(t, x, y))); line_at(17); lin(t, x, y, (-48, -22, 7), (-42, -20, 8), (6, 0, 7), f0=50, shake=.05)
    seq(t, s0, s1, (s0, a), (m, b))

@group("b_back")
def b_back(t, s0, s1):
    m = w("b_back", "The", 0, .30); q = w("b_back", "But", 0, .48); f = w("b_back", "And", 0, .70)
    def a(x, y): stage("RJ"); night(t, 100); jetnight(t); rjet_at(t, 4); lin(t, x, y, (26, -30, 9), (22, -28, 8), (0, 0, 0), f0=40)
    def b(x, y): stage("RJ"); night(t, 60); jetnight(t, 1.2); rjet_at(t, 7); lin(t, x, y, (-20, -16, -4), (-17, -16, -3.5), (0, 0, .5), f0=42); alt(41000)
    def c(x, y): stage("CK"); cockpit(t); night(t, 30); lin(t, x, y, (10.06, .46, .06), (10.10, .46, .04), (10.55, .46, -.12), f0=48, shake=.0025, sf=1.4)
    def d(x, y): stage("RJ"); night(t, 100); jetnight(t, 1.5); rjet_at(t, 9, .8 * math.sin(t * 2)); lin(t, x, y, (-16, -7.4, 1.8), (-14.6, -7.0, 1.6), (-6.4, 0, .3), f0=42, shake=.03, sf=3)
    seq(t, s0, s1, (s0, a), (m, b), (q, c), (f, d))
@group("b_stall")
def b_stall(t, s0, s1):
    g = w("b_stall", "Until", 0, .55); n = 9 + 8 * sm(span(t, s0, g)); d = sm(span(t, g + .7, s1 + .4)); sh = .04 + .25 * sm(span(t, s0, g)) * (1 - d)
    stage("RJ"); night(t, 120); jetnight(t, 1.3 * (1 - .6 * d)); rjet_at(t, lerp(n, -26, d) + .4 * math.sin(t * 26) * (1 - d), roll=lerp(0, 58, d) + .8 * math.sin(t * 19) * (1 - d), z=-9 * d * d); lin(t, s0, s1, (27, -23, 3), (22, -21, 3.5), (0, 0, 0), (0, 0, -5), f0=40, shake=sh, sf=4)
@group("b_out")
def b_out(t, s0, s1):
    m = w("b_out", "The", 1, .24); q = w("b_out", "And", 0, .66); u = span(t, s0, s1)
    def a(x, y): stage("RJ"); night(t, 100); jetnight(t, .7); v = span(t, x, y); rjet_at(t, -30, 70 + 40 * v, z=4 - 12 * v); lin(t, x, y, (18, -26, 16), (18, -27, 17), (0, 0, 2), (0, 0, -7), f0=42, shake=.3, sf=4)
    def b(x, y):
        stage("RJ", "FLY"); night(t, 100, s=1.2); jetnight(t, .75 + .4 * math.sin(t * 29)); rjet_at(t, 10, 6 * math.sin(t * 2.2)); s = Q["fs"][:420]; X = -1.0 - ((s[:, 0] + t * 1.15) % 1.0) * 7.6; W2 = np.clip((-X - 1.6) / 3.0, 0, 1.4); r = .75 * np.sqrt(s[:, 1]); a_ = s[:, 2] * 2 * math.pi; Y = -1.62 + r * np.cos(a_) + W2 * .55 * nz3(X * 1.7 + t * 9, s[:, 1] * 9, t * 3 + s[:, 2] * 5); Z_ = .02 + r * np.sin(a_) + W2 * .55 * nz3(X * 1.5 + t * 8 + 3, s[:, 2] * 9, t * 2.6 + s[:, 1] * 6); G_ = P["rjet"]["rig"]; q_ = np.array(G_.rotation_quaternion.to_matrix()); Q["fly"].raw(np.stack([X, Y, Z_], 1) @ q_.T + np.array(G_.location), .026); lin(t, x, y, (-1.2, -7.4, 1.6), (-1.8, -6.9, 1.4), (-4.6, -1.6, 0), f0=42, shake=.05, sf=4)
    def c(x, y): stage("RJ"); night(t, 100); k = 1 - sm(span(t, x + .5, x + 1.1)), 1 - sm(span(t, x + 1.0, x + 1.7)); jetnight(t, 1.4, 1, .8 * k[1] + .1); [(setv(mm, "amt", kk * (.6 + .4 * abs(math.sin(t * 27)))), setattr(l.data, "energy", 30 * kk), setattr(dd, "hide_render", kk <= .01)) for (dd, mm, l), kk in zip(Q["burn"], k)]; rjet_at(t, -12, 18); lin(t, x, y, (-19, 1.0, 5.4), (-17.6, .8, 4.6), (-7, 0, .3), f0=40, shake=.05, sf=3)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("b_lost")
def b_lost(t, s0, s1):
    m = w("b_lost", "They", 0, .48); q = w("b_lost", "Both", 0, .70)
    def a(x, y): stage("CK"); f = .5 + .5 * math.sin(t * 9); cockpit(t, .16 + .30 * (noise.noise(V((t * 5, 0, 0))) > .05)); night(t, 30, s=.9); lin(t, x, y, (9.70, -.02, .08), (9.76, -.04, .07), (10.5, -.30, -.14), f0=60, shake=.004, sf=2)
    def b(x, y): stage("RJ"); night(t, 100); jetnight(t, 0, .7, .08); rjet_at(t, -7, -8); lin(t, x, y, (24, -24, 8), (22, -26, 8), (0, 0, 0), f0=40)
    def c(x, y): stage("RJ"); night(t, 170); u = span(t, x, y); jetnight(t, 0, .8, .12); place("rjet", (60 * u, 0, -16 * u), 0, -9, -5, t); lin(t, x, y, (-22, -13, 8), (-20, -14, 8.5), (24, 0, -7), f0=40)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("b_after")
def b_after(t, s0, s1):
    m = w("b_after", "so", 0, .62)
    def a(x, y): stage("CK"); cockpit(t, .8); sk("gold", 10, t); lin(t, x, y, (9.70, .06, .09), (9.82, .04, .07), (10.5, -.24, -.12), f0=62, shake=.0015)
    def b(x, y): stage("B787"); sk("gold", 40, t); b787(t, 2); lin(t, x, y, (-60, -34, 9), (-50, -36, 8), (6, 0, 0), f0=42)
    seq(t, s0, s1, (s0, a), (m, b))

@group("c_perfect")
def c_perfect(t, s0, s1):
    g = w("c_perfect", "Giant", 0, .34, 0); q = w("c_perfect", "Could", 0, .66); k = sm(span(t, g, g + 1.0)); Q["wide"].value = k
    for f, p in zip(P["b787"]["fans"], Q["fan0"]): f.location = (p.x, math.copysign(3.1 + (abs(p.y) - 3.1) * (1 + .75 * k), p.y), p.z)
    def a(x, y): stage("B787"); sk("gold", 60, t); b787(t, 3); lin(t, x, y, (62, -8, 21), (54, -6, 19), (0, 0, 0), f0=56)
    def b(x, y): stage("B787", "LINE"); sk("gold", 60, t); u = span(t, x, y); b787(t, 13, p=(8 * u, 0, lerp(-10, 14, u))); line_at(13); lin(t, x, y, (-52, -30, 4), (-46, -30, 5), (4, 0, 4), f0=54)
    seq(t, s0, s1, (s0, a), (q, b))
@group("c_you")
def c_you(t, s0, s1):
    m = w("c_you", "And", 0, .58)
    def a(x, y): stage("B787"); sk("day", -150, t); b787(t, 2.5); u = span(t, x, y); e = 1 - (1 - u) ** 1.0; lin(t, x, y, (17, -27, 5), (8.6, -6.2, 1.1), (6, 0, 0), (7.6, -2.9, .55), f0=44, f1=34)
    def b(x, y): inside(t); face((1.9, -.6, 1.7), YOU, 7); P_ = CB["who"][0][0]; turn_head(P_, (1.55, -.8, 1.24), sm(span(t, x + .1, x + .9)), 80); lin(t, x, y, (1.80, -.86, 1.23), (1.55, -.98, 1.21), YOU, f0=40)
    seq(t, s0, s1, (s0, a), (m, b))
def barrel(t, k=1.0, swell=0.0, out=True):
    stage("BAR", "FLY"); sk("dusk", 150, t, s=.75, sun=.5); CB["barrel"].scale = (1, 1 + swell, 1 + swell); a = Q["binp"][:int(380 * k)]; f = lambda i, c: .10 * np.sin(t * (.9 + (np.arange(len(a)) * 37 % 11) * .12) + np.arange(len(a)) * c)
    B = np.stack([a[:, 0] * 1.25 + f(0, 1.7), (a[:, 1] * 1.93 + f(1, 2.3)) * (1 + swell), (a[:, 2] * 1.93 + f(2, 3.1)) * (1 + swell)], 1); r = np.hypot(B[:, 1], B[:, 2]); lim = 1.85 * (1 + swell); q = np.where(r > lim, lim / np.maximum(r, .01), 1); B[:, 1] *= q; B[:, 2] *= q; B = B[(np.abs(B[:, 2] + .44) > .07)]; Q["bin"].raw(B, .05); air_past(t, 26, (16, 14, 9), 5.0, (0, 0, 0), .05)
    if out: pass
@group("c_pump")
def c_pump(t, s0, s1):
    m = w("c_pump", "So", 0, .42)
    def a(x, y): stage("B787", "FLY"); sk("dusk", 150, t); b787(t, 2.5); air_past(t, 34, (60, 26, 16), 40, (6, -14, 0), .12); lin(t, x, y, (30, -26, 4), (26, -25, 3.6), (4, 0, 0), f0=46)
    def b(x, y): barrel(t, .15 + .85 * sm(span(t, x, x + 2.2))); lin(t, x, y, (6.6, -4.4, 1.5), (5.4, -4.0, 1.1), (0, 0, 0), f0=46)
    seq(t, s0, s1, (s0, a), (m, b))
def arrows(t, a, k=1.0):
    for i, e in enumerate(Q["darr"]):
        u = clamp((t - a) / .3 - i * .08); e.hide_render = u <= 0; e.scale = (max(.01, u * k),) * 3; e.location.x = -.12 + .05 * math.sin(t * 7 + i)
        for x in e.children: x.hide_render = u <= 0
@group("c_press")
def c_press(t, s0, s1):
    m = w("c_press", "On", 0, .36); q = w("c_press", "two", 0, .80, -.45); A_, B_ = CB["ele"]; stage("DOOR"); sk("dusk", 150, t, s=.55, sun=.35); d = 6.0 * (1 - sm(span(t, q - .5, q + .45)))
    for o, y, i in ((A_, -.62, 0), (B_, .62, 1)): o.location = (-.52 - d - .03 * math.sin(t * 3 + i) - .75 * i, y * 1.75, 0); o.rotation_euler = (0, .012 * math.sin(t * 2.4 + i), math.pi / 2); o.hide_render = t < q - .55
    def a(x, y): stage("CAB"); sk("day", -120, t); cabin_people(t); lin(t, x, y, (-2.4, .05, 1.45), (-1.6, .05, 1.42), (3, 0, 1.12), f0=62)
    def b(x, y): arrows(t, x + .1); lin(t, x, y, (-3.3, -2.9, 1.75), (-2.8, -2.6, 1.6), (0, 0, 1.12), f0=46)
    def c(x, y): lin(t, x, y, (4.2, -7.0, 3.3), (3.6, -6.5, 3.0), (-1.5, .2, 1.2), f0=48)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("c_balloon")
def c_balloon(t, s0, s1):
    m = w("c_balloon", "Fly", 0, .42); q = w("c_balloon", "So", 0, .68); br = .5 - .5 * math.cos((t - s0) * 2.1); sw = lerp(.020, .06, sm(span(t, m, m + 1.4)))
    def a(x, y): barrel(t, 1, sw * br); lin(t, x, y, (5.6, -4.6, .6), (5.0, -4.6, .5), (0, 0, 0), f0=46)
    def b(x, y): barrel(t, 1, .03 + sw * .7 * br); lin(t, x, y, (7.4, -.6, .4), (6.6, -.4, .3), (0, 0, 0), f0=40)
    def c(x, y): barrel(t, 1, .05); lin(t, x, y, (2.6, -2.6, 1.9), (2.3, -2.1, 1.8), (.6, -1.0, 1.3), f0=46)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("c_leak")
def c_leak(t, s0, s1):
    m = w("c_leak", "At", 0, .30); f = w("c_leak", "fifteen", 0, .50, -.1); q = w("c_leak", "Maybe", 0, .86); L_ = sm(span(t, m, m + .5))
    def a(x, y): stage("CAB", "FLY"); sk("day", -120, t); cabin_people(t); s = Q["fs"][:260]; u = (s[:, 0] + t * .9) % 1; tgt = np.array([.6, -1.95, 1.04]); p = np.stack([-1.6 + 4.4 * s[:, 1], -1.0 + 2.0 * s[:, 2], .9 + 1.0 * s[:, 3]], 1); k = (u ** 1.6)[:, None]; Q["fly"].raw(p * (1 - k) + tgt * k, .012); lin(t, x, y, (2.3, .55, 1.5), (2.0, .45, 1.45), (.7, -1.5, 1.1), f0=52, shake=.03, sf=3)
    def b(x, y): inside(t, s=.8); CB["key"].data.energy = 70; face((2.0, -.5, 1.7), YOU, 5); u = span(t, f, s1); lin(t, x, y, (1.85, -.80, 1.25), (1.55, -.95, 1.22), YOU, f0=42, shake=.012 + .02 * u, sf=1.2, dof=(tuple(YOU + V((.9 * u, .3 * u, 0))), lerp(5.6, 1.0, u))); ov("count", n=int(max(0, 15 - (t - f) * 15 / max(.1, s1 - f))), t0=f, t1=s1) if t >= f else None
    seq(t, s0, s1, (s0, a), (m, b))
@group("c_mask")
def c_mask(t, s0, s1):
    m = w("c_mask", "And", 0, .40)
    def a(x, y): inside(t); masks(t, x + .35); lin(t, x, y, (3.3, .25, 1.48), (2.9, .20, 1.42), (.3, -.9, 1.16), f0=58, shake=.02, sf=3)
    def b(x, y): u = span(t, x, y); stage("B787"); K.sky("day", az=150, move=((t - x - 1) * KMS * 3, 0), h=lerp(8, 4.5, u)); b787(t, -14 - 4 * u, roll=12, p=(0, 0, lerp(5, -7, u))); lin(t, x, y, (44, -34, 9), (40, -34, 5), (4, 0, 3), (4, 0, -6), f0=48, shake=.2, sf=3); alt(lerp(40000, 14000, sm(u)))
    seq(t, s0, s1, (s0, a), (m, b))
@group("c_rule")
def c_rule(t, s0, s1):
    m = w("c_rule", "After", 0, .16); q = w("c_rule", "thinner", 0, .58, -.3); e = w("c_rule", "Not", 0, .84)
    def a(x, y): stage("B787"); sk("gold", 60, t); b787(t, 2); lin(t, x, y, (38, 26, 5), (35, 25, 4.6), (4, 0, 0), f0=42)
    def b(x, y): barrel(t, lerp(1, .26, sm(span(t, x + .2, y)))); lin(t, x, y, (6.4, -3.4, 1.2), (5.8, -3.2, 1.0), (0, 0, 0), f0=46)
    def c(x, y): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 3); line_at(15); lin(t, x, y, (-58, -44, 7), (-50, -42, 7), (0, 0, 6), f0=48)
    def d(x, y): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 3); line_at(15); lin(t, x, y, (46, -26, 5), (42, -25, 5), (0, 0, 7), f0=46)
    seq(t, s0, s1, (s0, a), (m, b), (q, c), (e, d))

def hi(t, az=150, sp=1.0, **k): K.sky("day", name="high", az=az, move=((t - NOW["s0"] - 4) * KMS * sp, 0), h=16, alt=19, s=.86, sun=1.05, **k)
@group("x_some")
def x_some(t, s0, s1):
    m = w("x_some", "Concorde", 0, .26); q = w("x_some", "And", 0, .60)
    def a(x, y): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 3); line_at(15); lin(t, x, y, (40, -38, 22), (36, -36, 27), (0, 0, 10), (0, 0, 24), f0=50)
    def b(x, y): stage("CC"); hi(t, -60, sp=2.4); u = span(t, x, y); place("concorde", (lerp(-16, 14, u), 0, 0), 0, 4, 0, t); lin(t, x, y, (56, -46, 11), (52, -48, 10), (0, 0, 0), f0=46); alt(lerp(41000, 60000, sm(u * 1.3)))
    def c(x, y): stage("U2"); hi(t, 60); place("u2", (0, 0, 0), 0, 3, lerp(9, 3, span(t, x, y)), t); lin(t, x, y, (17, -14, 6), (14, -15, 5), (0, 0, 0), f0=48); alt(lerp(60000, 70000, sm(span(t, x, x + 1.8))))
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("x_cost")
def x_cost(t, s0, s1):
    m = w("x_cost", "tiny", 0, .30, -.4); q = w("x_cost", "In", 0, .60)
    def a(x, y): stage("CC", "FLY"); hi(t, sp=3); place("concorde", (0, 0, 0), 0, 3, 0, t); air_past(t, 90, (120, 50, 24), 260, (0, 0, 0), .06); lin(t, x, y, (-52, -22, 12), (-44, -20, 9), (6, 0, 0), f0=48, shake=.15, sf=3)
    def b(x, y): stage("CC"); hi(t, -65, sp=2.4); place("concorde", (0, 0, 0), 0, 3, 0, t); lin(t, x, y, (20, -9, 2.4), (10, -8.4, 2.1), (13, 0, 1.0), (4, 0, .7), f0=40)
    def c(x, y): stage("SUIT"); hi(t, 200); lin(t, x, y, (1.7, -1.5, 1.70), (1.25, -1.05, 1.74), (0, 0, 1.50), (0, 0, 1.66), f0=40)
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("x_five")
def x_five(t, s0, s1):
    m = w("x_five", "That", 0, .64); z = 247
    def a(x, y): place("u2", (0, 0, 0), 0, 3, 1.5 * math.sin(t * 2.4), t); between(t, lerp(222, 244, sm(span(t, x, y))), (-30, 0, 7), (-24, 0, 5.4), (8, 0, 2), None, x, y, f0=58, who="U2", apex=1, shake=.03, sf=2)
    def b(x, y): place("u2", (0, 0, 0), 0, 3, 1.5 * math.sin(t * 2.4), t); between(t, 244, (26, -3, 3), (22, -2, 2.6), (0, 0, 2.2), None, x, y, f0=48, who="U2", apex=1, shake=.03, sf=2)
    seq(t, s0, s1, (s0, a), (m, b))

@group("z_answer")
def z_answer(t, s0, s1): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 3.5); line_at(UNDER); lin(t, s0, s1, (62, -48, -4), (56, -44, -3), (3, 0, 7), f0=46)
@group("z_three")
def z_three(t, s0, s1):
    k = "z_three"; a1 = w(k, "Not", 0, .42); a2 = w(k, "Not", 1, .60); a3 = w(k, "And", 0, .76); hu = w(k, "because", 0, .20)
    def a(x, y): stage("B787", "LINE"); sk("dusk", 118, t); b787(t, 5); line_at(UNDER); lin(t, x, y, (-50, -30, -3), (-46, -28, -3), (6, 0, 8), f0=50)
    def h(x, y): stage("BOX"); sk("dusk", 200, t); box_on(t, 105); lin(t, x, y, (3.6, -4.4, 1.0), (3.2, -4.0, .9), (0, 0, 0), f0=42)
    def b(x, y): u = sm(span(t, x + .2, y)); wing(t, lerp(9, 16.5, u), u, skip=2, speed=6); lin(t, x, y, (3.4, -7.8, 1.7), (2.9, -7.2, 1.6), (-.5, .4, .4), f0=46)
    def c(x, y): engine(t, .22, .30); lin(t, x, y, (4.4, -4.4, 1.0), (3.9, -4.2, .9), (.2, 0, 0), f0=48)
    def d(x, y): inside(t); masks(t, w(k, "if", 0, .88, -.1)); face((2.0, -.55, 1.7), YOU, 7); lin(t, x, y, (2.05, -.62, 1.28), (1.80, -.74, 1.26), YOU + V((-.05, .12, .02)), f0=48)
    seq(t, s0, s1, (s0, a), (hu, h), (a1, b), (a2, c), (a3, d))
@group("z_right")
def z_right(t, s0, s1):
    k = "z_right"; m = w(k, "Too", 1, .30); q = w(k, "Right", 0, .72)
    def a(x, y): stage("B787", "FLY"); sk("day", 150, t, name="d5", h=3.4); b787(t, 3); air_past(t, 500, (70, 30, 18), 34, (6, -14, 0), .11); lin(t, x, y, (34, -28, 4), (31, -28, 4), (4, 0, 0), f0=46); alt(lerp(9000, 14000, span(t, x, y)))
    def b(x, y): b787(t, 4, roll=2 * math.sin(t * 3)); between(t, 226, (-46, 0, 9), (-40, 0, 8), (16, 0, 4), None, x, y, f0=54, apex=1, shake=.08, sf=3); alt(lerp(42500, 44800, span(t, x, y)))
    def c(x, y): stage("B787", "TRAIL"); sk("gold", 60, t); b787(t, 2.5, trail=.95); lin(t, x, y, (52, -30, 7), (47, -34, 7), (-2, 0, 0), f0=44); alt(lerp(36500, 38000, sm(span(t, x, x + 1.2))))
    seq(t, s0, s1, (s0, a), (m, b), (q, c))
@group("z_look")
def z_look(t, s0, s1):
    m = w("z_look", "That", 0, .60); fin = KE("z_look") + .55
    def g(x, y):
        stage("KID"); hdri(math.radians(200), 0, 0, .62, cam_light=.62); EXP(-.55); K.SK["sun"].hide_render = False; K.SK["sun"].data.energy = 3.4; K.SK["sun"].data.color = (1, .93, .82); K.SK["sun"].rotation_euler = V((.35, .75, -.55)).to_track_quat("-Z", "Y").to_euler()
        d = V((-.86, .36, 0)).normalized(); D = V((180, 3000, 2300)); X = D + d * ((t - s0) * 150 - 700); R_ = d.to_track_quat("X", "Z"); q = Q["kp"]; q.location = X; q.rotation_mode = "QUATERNION"; q.rotation_quaternion = R_
        for o, s in ((Q["ktr"], 1), (Q["ktr2"], -1)): o.rotation_mode = "QUATERNION"; o.rotation_quaternion = R_; o.location = X + V((-d.y, d.x, 0)) * 14 * s; o.scale = (1, .6, .6)
        setv(Q["ktr"].data.materials[0], "amt", 1.0); act(H["kid"], "f_idle_breathe_01", t, loc=(0, 0, 0), rz=180); act(H["dad"], "m_idle_breathe_01", t, loc=(.66, .12, 0), rz=182); [turn_head(H[k_], (0, 60, 60), 1.0) for k_ in ("kid", "dad")]
    def a(x, y): g(x, y); lin(t, x, y, (.55, -2.3, .75), (.50, -2.15, .72), (.22, 1.5, 2.05), f0=60)
    def b(x, y): stage("B787", "TRAIL"); sk("gold", 60, t); b787(t, 2.5, trail=.95); lin(t, x, y, (58, 40, 12), (70, 52, 16), (-14, 0, 0), f0=44)
    seq(t, s0, s1, (s0, a), (m, b))
