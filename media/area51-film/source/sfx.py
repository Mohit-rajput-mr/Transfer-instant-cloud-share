# Sound for the Area 51 film, synthesized here (no samples), timed from the voice (vo/lines.json, vo/words.json) like shots.py.
# Writes extra.wav (desert wind, jets, hangars, fire, old film projector) and music.wav (a suspense score), 48 kHz stereo, for kit/synth.py.
# Rules: every sound has its thing in the picture; the projector rattle means: this is real film; silence before the answers.
import json, math, os, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
d_ = json.load(open(LK("lines"))); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}; T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}; WD = json.load(open(LK("words"))); KEYS = [l["key"] for l in d_["lines"]]
def W(k, w, n=0):   # the exact word first ("The" is not "the" and not "There"), then any spelling, then a word that starts like it
    c = lambda x: x[0].strip(",.?!:;'\""); f = (lambda x: c(x) == w, lambda x: c(x).lower() == w.lower(), lambda x: c(x).lower().startswith(w.lower())); h = next(q for q in ([x for x in WD[k] if g(x)] for g in f) if len(q) > n); return T[k] + h[n][1]
nx = lambda k: T[KEYS[KEYS.index(k) + 1]] if k != KEYS[-1] else E[k]
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR; out = np.zeros((2, N)); wet = np.zeros((2, N)); rng = np.random.default_rng(86); tt = np.arange(N) / SR
bp = lambda x, lo, hi, o=2: sosfilt(butter(o, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x); norm = lambda a: a / (np.abs(a).max() + 1e-9); n_ = lambda d: int(d * SR)
def dec(d, k): return np.exp(-np.arange(n_(d)) / SR * k)
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(n_(d) + 64), lo, hi)[:n_(d)]); tone = lambda f, d: np.sin(2 * np.pi * f * np.arange(n_(d)) / SR)
def put(sig, t0, g=1.0, pan=0.0, buf=None, room=0.0):
    """room = how much of it goes through the stone passage's echo."""
    i = int(round(t0 * SR)); sig = sig[-i:] if i < 0 else sig; i = max(0, i)
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    for b, k in ((out if buf is None else buf, 1.0), (wet, room)):
        if k: b[0, i:i + len(s)] += k * s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += k * s * np.sqrt(0.5 * (1 + pan)) * 1.41
def win(a, b, fade=0.35): w = np.clip(np.minimum((tt - a) / fade, (b - tt) / fade) + 0.5, 0, 1); return w * w * (3 - 2 * w)
def cutm(m): i = np.flatnonzero(m > 0); return slice(i[0], i[-1] + 1) if len(i) else slice(0, 1)      # only the stretch that sounds is computed
def bed(lo, hi, g, m, wob=0.0):
    q = cutm(m); x = bp(rng.standard_normal(q.stop - q.start), lo, hi); x *= m[q] * g / (3.9 * x.std() + 1e-9)
    if wob: x *= 1 + wob * np.interp(tt[q], np.arange(0, dur + 3, 0.9), rng.uniform(-1, 1, len(np.arange(0, dur + 3, 0.9))))
def hum(fs, g, m): q = cutm(m); out[:, q] += sum(a * np.sin(2 * np.pi * f * tt[q] + p) for p, (f, a) in enumerate(fs)) * m[q] * g
# ---------------------------------------------------------------- the places
def low(t0, g=0.2, d=2.6): put(lpf(0.8 * tone(46, d) * dec(d, 1.7) + 0.5 * tone(92, d) * dec(d, 2.0) + 0.28 * tone(138, d) * dec(d, 2.6) + 0.12 * lpf(noise(d, 30, 400), 240) * dec(d, 3), 420), t0, g * 0.5)
def swell(t1, d=1.6, g=0.05): n = n_(d); put(noise(d, 120, 1400) * np.linspace(0, 1, n) ** 3 * np.minimum(1, (n - np.arange(n)) / (0.04 * SR)), t1 - d, g, room=0.5)
def tick(t0, g=0.02, pan=0.0, f=2100): put(tone(f, 0.05) * dec(0.05, 95) + 0.5 * noise(0.05, 3000, 9000) * dec(0.05, 190), t0, g, pan)
def air(t0, d=0.7, g=0.03, lo=250, hi=2600): n = n_(d); put(noise(d, lo, hi) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, t0, g)
def whoosh(t0, d=1.0, g=0.05): air(t0, d, g, 90, 900); air(t0 + 0.1 * d, 0.8 * d, g * 0.5, 700, 3200)
def step(t0, g=0.14, pan=0.0): put(lpf(tone(44, 0.5) * dec(0.5, 9) + 0.6 * noise(0.5, 40, 300) * dec(0.5, 14), 260), t0, g, pan, room=0.3)
def creak(t0, d=0.9, g=0.02): n = n_(d); u = np.linspace(0, 1, n); ph = 2 * np.pi * np.cumsum(120 + 50 * u + 18 * np.sin(u * 23)) / SR; put(lpf(np.sign(np.sin(ph)) * 0.4 + 0.6 * np.sin(ph), 700) * np.sin(np.pi * u) ** 1.5, t0, g, room=0.5)      # a hull taking load: low and soft
def heart(a, b, g=0.10, gap=0.92, end=0.60):
    t = a
    while t < b: put(lpf(tone(56, 0.2) * dec(0.2, 20), 180), t, g); put(lpf(tone(50, 0.2) * dec(0.2, 24), 170), t + 0.17, g * 0.7); u = (t - a) / max(.1, b - a); t += gap + (end - gap) * u
def wind(a, b, g=1.0, f=0.5): m = win(a, b, f); bed(90, 420, 0.030 * g, m, 0.5); bed(420, 1900, 0.008 * g, m, 0.7)
def room(a, b, g=1.0, f=0.35):   # a dead concrete room: a low breath, and a drop now and then
    m = win(a, b, f); bed(38, 120, 0.040 * g, m, 0.15); bed(120, 480, 0.010 * g, m, 0.3); hum(((49, .5), (61.7, .25)), 0.010 * g, m); r = np.random.default_rng(int(a * 10)); t = a + r.uniform(.4, 1.6)
    while t < b - .4: drop(t, 0.018 * g * r.uniform(.5, 1), r.uniform(-.7, .7), r.uniform(900, 1700)); t += r.uniform(1.6, 3.6)
def drop(t0, g=0.02, pan=0.0, f=1300): n = n_(.09); x = np.arange(n) / SR; put(np.sin(2 * np.pi * (f * x + f * 3.2 * x * x)) * np.exp(-x * 60), t0, g, pan, room=1.2)
def geiger(a, b, r0, r1, g=0.030):   # clicks per second from r0 to r1; chance decides when, as in real life
    t = a; r = np.random.default_rng(int(a * 100))
    while t < b:
        t += r.exponential(1 / max(.2, r0 + (r1 - r0) * min(1, (t - a) / max(.1, b - a))))
        if t < b: put(noise(.006, 1500, 9000) * dec(.006, 500) + .6 * tone(3100, .006) * dec(.006, 600), t, g * r.uniform(.5, 1), r.uniform(-.15, .15), room=.12)
def fire(a, b, g=1.0, f=0.4):
    m = win(a, b, f); bed(45, 200, 0.060 * g, m, 0.3); bed(200, 1100, 0.020 * g, m, 0.5); r = np.random.default_rng(int(a * 7)); t = a
    while t < b: put(noise(.012, 900, 6000) * dec(.012, 300), t, 0.018 * g * r.uniform(.2, 1), r.uniform(-.6, .6)); t += r.exponential(.11)
def lava(a, b, g=1.0, f=0.4):   # thick and slow: deep bubbles under a hiss
    m = win(a, b, f); bed(35, 130, 0.075 * g, m, 0.4); bed(1800, 5200, 0.0028 * g, m, 0.5); r = np.random.default_rng(int(a * 9)); t = a + .1
    while t < b - .2: d = r.uniform(.10, .22); n = n_(d); x = np.linspace(0, 1, n); q = r.uniform(70, 130); put(np.sin(2 * np.pi * np.cumsum(q * (1 + 1.1 * x)) / SR) * np.sin(np.pi * x) ** 1.5, t, 0.055 * g * r.uniform(.4, 1), r.uniform(-.5, .5), room=.3); t += r.exponential(.28)
def water(a, b, g=1.0, f=0.4): m = win(a, b, f); bed(200, 900, 0.016 * g, m, 0.6); bed(900, 3200, 0.007 * g, m, 0.8); bed(40, 110, 0.030 * g, m, 0.1)
def splash(t0, g=0.05, pan=0.0): d = .55; n = n_(d); x = np.linspace(0, 1, n); put(noise(d, 260, 2600) * np.sin(np.pi * x ** .5) ** 2, t0, g, pan, room=.8)
def boom(t0, g=0.8, d=4.5):
    put(noise(.05, 300, 6000) * dec(.05, 60), t0, g * .5); n = n_(d); x = np.arange(n) / SR; put(lpf(np.sin(2 * np.pi * (34 * x + 26 * (1 - np.exp(-x * 6)) / 6)) * np.exp(-x * 1.5) + .9 * noise(d, 25, 500) * np.exp(-x * 1.9), 900), t0, g, 0, room=.5); put(noise(d, 300, 2400) * np.exp(-x * 2.6), t0 + .02, g * .16, 0, room=.6)
def thud(t0, g=0.4, d=1.8): put(lpf(tone(41, d) * dec(d, 3.2) + .7 * noise(d, 30, 420) * dec(d, 5.5), 600), t0, g, 0, room=.5); put(noise(.7, 300, 1700) * dec(.7, 7), t0 + .03, g * .20, .1, room=.6)
def groan(t0, d=1.6, g=0.05, f=92): n = n_(d); u = np.linspace(0, 1, n); s = sum(np.sin(2 * np.pi * np.cumsum(f * h * (1 + .16 * np.sin(u * 7 + h) * u)) / SR) / h ** .7 for h in (1, 2.76, 5.4)); put(lpf(s, 900) * np.sin(np.pi * u) ** .8, t0, g, 0, room=.7)
def heli(a, b, g=1.0, f=0.9):   # blades, slightly apart; the sound goes through the chest
    m = win(a, b, f); q = cutm(m); x = tt[q]; k = sum(np.maximum(0, np.sin(2 * np.pi * r * x + p)) ** 9 for r, p in ((8.0, 0), (8.35, 1.3), (7.7, 2.6))); v = lpf(rng.standard_normal(len(x)), 260); v /= v.std() * 3; out[:, q] += v * k * m[q] * 0.075 * g; bed(700, 2600, 0.007 * g, m, .1)
def breath(a, b, g=0.05, gap=3.0):   # through the filter of a gas mask: in, a click of the valve, out
    t = a
    while t < b - .8:
        for dt, d, lo, hi, k in ((0, 1.0, 500, 2600, .8), (1.25, 1.2, 220, 1300, 1.0)): n = n_(d); put(noise(d, lo, hi) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.6, t + dt, g * k)
        tick(t + 1.12, g * .25, 0, 900); t += gap
def shot(t0, g=0.55): put(noise(.02, 500, 12000) * dec(.02, 160), t0, g); put(lpf(noise(1.4, 60, 2600) * dec(1.4, 6), 2200), t0, g * .8, 0, room=1.4); put(tone(62, .4) * dec(.4, 12), t0, g * .7); put(tone(2700, .3) * dec(.3, 18) + .5 * tone(4100, .3) * dec(.3, 25), t0 + .03, g * .06, .3, room=1); [tick(t0 + .25 + i * .07 + .02 * (i % 3), .02, .2, 1500 + 300 * (i % 4)) for i in range(6)]
def drill(a, b, g=0.05): m = win(a, b, .15); q = cutm(m); x = tt[q]; ph = 2 * np.pi * np.cumsum(118 + 9 * np.sin(x * 5) + 14 * np.sin(x * 1.7)) / SR; s = lpf(np.sign(np.sin(ph)) * .5 + .4 * np.sin(2.01 * ph) + .3 * np.sin(7.1 * ph), 2100); out[:, q] += s * m[q] * g * .45; bed(1400, 5000, g * .35, m, .5)
def rain(a, b, g=1.0, f=0.5): m = win(a, b, f); bed(900, 7000, 0.016 * g, m, .15); bed(200, 900, 0.010 * g, m, .2)
def steps(a, b, gap=.62, g=0.05, wet_=False):
    i = 0; t = a
    while t < b: (splash(t, g, .2 * (-1) ** i) if wet_ else step(t, g, .15 * (-1) ** i)); t += gap * (1 + .06 * math.sin(i * 2)); i += 1
def spark(t0, g=0.02, f=1500): put(tone(f, .12) * dec(.12, 40) + .4 * tone(f * 2.01, .12) * dec(.12, 60), t0, g, math.sin(f), room=.7)
# ---- this film's own sounds
def jet(a, b, g=1.0, f=.6, hi=1.0, pk=None):   # a far jet: a wide low roar with a thin whine; pk = the moment it passes
    m = win(a, b, f); q = cutm(m); x = tt[q]; k = np.ones(len(x)) if pk is None else .25 + 1.1 * np.exp(-((x - pk) / .9) ** 2); v = bp(rng.standard_normal(len(x)), 70, 900); v /= 3.9 * v.std(); w_ = bp(rng.standard_normal(len(x)), 1500, 4200); w_ /= 3.9 * w_.std(); dp = 1 if pk is None else 1 - .10 * np.tanh((x - pk) / .7)
    out[:, q] += (v * .10 + w_ * .018 * hi + .006 * hi * np.sin(2 * np.pi * np.cumsum(2350 * dp) / SR)) * k * m[q] * g
def prop(a, b, g=1.0, f=.5, hz=62): m = win(a, b, f); q = cutm(m); x = tt[q]; out[:, q] += lpf(sum(np.sin(2 * np.pi * hz * h * x * (1 + .0006 * p) + p) / h for h in (1, 2, 3, 4, 5) for p in (0, 5)), 700) * m[q] * .010 * g; bed(120, 900, .012 * g, m, .2)
def projector(a, b, g=1.0):   # real film: the soft rattle of a projector and the crackle of an old print
    m = win(a, b, .12); q = cutm(m); x = tt[q]; out[:, q] += bp(rng.standard_normal(len(x)), 900, 5200) * np.maximum(0, np.sin(2 * np.pi * 24 * x)) ** 8 * m[q] * .016 * g; hum(((120, .5), (240, .2)), .006 * g, m); r = np.random.default_rng(int(a * 13)); t = a
    while t < b: put(noise(.004, 1500, 9000) * dec(.004, 700), t, .014 * g * r.uniform(.2, 1), r.uniform(-.4, .4)); t += r.exponential(.14)
    tick(a + .02, .05 * g, 0, 700)
def crickets(a, b, g=1.0, f=.6):
    m = win(a, b, f); q = cutm(m); x = tt[q]
    for fr, rt, p, pn in ((4150, 2.1, 0, -.5), (4420, 1.7, 1.1, .5)): s = np.sin(2 * np.pi * fr * x) * np.maximum(0, np.sin(2 * np.pi * 27 * x)) * np.clip(np.sin(2 * np.pi * rt * x + p) * 3, 0, 1) * m[q] * .0042 * g; out[0, q] += s * (1 - pn); out[1, q] += s * (1 + pn)
def hangar(a, b, g=1.0, f=.35): m = win(a, b, f); hum(((60, .6), (120, .4), (180, .12)), .013 * g, m); bed(45, 190, .030 * g, m, .1); bed(190, 800, .006 * g, m, .2)
def eerie(a, b, g=1.0, f=.6): m = win(a, b, f); q = cutm(m); x = tt[q]; out[:, q] += lpf(sum(np.sin(2 * np.pi * np.cumsum(h * (1 + .006 * np.sin(2 * np.pi * .23 * x + i))) / SR + i) * (.6 + .4 * np.sin(2 * np.pi * (.31 + .07 * i) * x + i)) for i, h in enumerate((220, 311.1, 466.2, 622))), 1500) * m[q] * .0075 * g
def shutter(t0, g=.05, pan=0.0): tick(t0, g, pan, 1300); tick(t0 + .06, g * .7, pan, 900); put(noise(.05, 1500, 7000) * dec(.05, 90), t0, g * .5, pan)
def paper(t0, g=.05): put(noise(.28, 1100, 6500) * np.sin(np.pi * np.linspace(0, 1, n_(.28))) ** 1.4, t0, g, -.1, room=.2)
def radio(a, b, g=1.0): m = win(a, b, .15); bed(700, 2600, .006 * g, m, .6); hum(((15734 / 4, .05), (120, .5)), .005 * g, m)
def glass(t0, g=.03, pan=0.0): put(tone(2640, .5) * dec(.5, 14) + .6 * tone(4170, .5) * dec(.5, 18), t0, g, pan, room=.6)
def gavel(t0, g=.35): put(lpf(noise(.12, 150, 2600) * dec(.12, 45) + tone(210, .12) * dec(.12, 40), 2400), t0, g, 0, room=1.2)
def blip(t0, g=.03, f=1180): put(tone(f, .32) * dec(.32, 11), t0, g, 0, room=.7)
def beds(ks, fn, g=1.0): fn(T[ks[0]] - .1, nx(ks[-1]) + .05, g)
# ---- the hook
bl, i_, k_ = W("h_map", "black") - .1, W("h_name", "Area") - .45, W("h_name", "For") - .1
v0 = T["h_map"] - .2; c = v0 / 5; [(boom(j * c, .28, 1.3), whoosh(j * c - .1, .5, .08)) for j in range(5)]; hangar(0, c, 1, .05); eerie(0, 2 * c, 2.2, .05); water(c, 2 * c, .6, .05); fire(2 * c, 3 * c, 1.6, .05); hangar(3 * c, 4 * c, 1.2, .05); jet(4 * c, v0, 1.8, .06, 1.2, 4.6 * c); paper(v0, .07); hum(((55, .5), (82.5, .3)), .016, win(v0, bl, .2)); whoosh(W("h_map", "And") - .1, 1.6, .09); low(bl, .34, 3.6); eerie(bl, T["h_name"], 1.2); paper(T["h_name"], .04); wind(i_, k_, 1.1, .2); low(i_ + .1, .24, 2.6); gavel(i_ + .2, .10)
c = (nx("h_name") - .15 - k_) / 5; [(whoosh(k_ + j * c - .12, .55, .07), low(k_ + j * c, .16, 1.4)) for j in range(5)]; jet(k_, k_ + c, .8, .1); jet(k_ + c, k_ + 2 * c, 1.3, .1, 1, k_ + 1.5 * c); radio(k_ + 2 * c, k_ + 3 * c, 1.2); jet(k_ + 3 * c, k_ + 4 * c, 1.5, .1, 1.4); glass(k_ + 4 * c + .2)
swell(W("h_ask", "Aliens"), 1.0, .05); eerie(W("h_ask", "Aliens") - .1, W("h_ask", "Or"), 2.2, .15); low(W("h_ask", "Or") - .1, .30, 3.2); fire(W("h_ask", "Or") - .1, E["h_ask"] + .3, .7, .2)
# ---- the base
wind(T["a_space"], E["a_space"], .8); [whoosh(W("a_space", q) - .12, 1.1, .05) for q in ("Long", "Rows")]; whoosh(T["a_space"] - .2, 1.8, .08); low(T["a_how"], .16, 2.6); wind(T["a_how"] - .1, T["a_nobody"], .7); wind(T["a_nobody"], T["a_u2"], 1.3)
p0 = W("a_1955", "next") - .1; prop(T["a_1955"] - .2, p0, 1.0); projector(p0, E["a_1955"] + .35); swell(p0 + .1, .6, .05); boom(p0 + .1, .5, 2.0); boom(p0 + 2.0, .85, 4.0)
jet(T["a_u2"], nx("a_u2"), 1.0, .5, .8); hangar(T["a_u2"], W("a_u2", "A"), .6); low(W("a_u2", "The") - .05, .22, 2.6)
t_, p_, q_ = T["a_tail"] - .15, W("a_tail", "And") - .1, W("a_tail", "Paradise") - .35; projector(T["a_film"] - .1, E["a_tail"] + .35, 1.1); jet(T["a_film"] - .1, t_, .7, .2, .5); wind(t_, p_, .6); prop(p_, q_, .7, .2, 48); wind(q_, E["a_tail"] + .3, .7); tick(W("a_tail", "NACA") - .05, .05, 0, 900)
# ---- the reports
crickets(T["b_seen"], nx("b_seen"), 1.2); eerie(T["b_seen"] + 1.2, nx("b_seen"), 1.2); prop(T["b_high"], nx("b_high"), .9); jet(W("b_high", "above") - .3, nx("b_high"), .5); prop(T["b_sun"], nx("b_sun"), .8); low(W("b_sun", "sun") - .1, .14, 2.4); prop(T["b_light"], nx("b_light"), .7); eerie(T["b_light"] + .4, nx("b_light"), 1.6)
paper(T["b_half"] - .1, .06); paper(T["b_half"] + 1.9, .06); hum(((55, .5), (110, .2)), .010, win(T["b_half"], W("b_half", "But"), .3)); low(W("b_half", "more") - .1, .18, 2.6); projector(W("b_half", "But") - .1, nx("b_half") - .1, 1.2)
# ---- how we know
hangar(T["r_how"], nx("r_how"), .5); [paper(q, .07) for q in (T["r_how"] + .3, W("r_how", "In") - .1, W("r_how", "With") - .15, W("r_how", "And") - .15)]; low(W("r_how", "name") - .1, .2, 3.0)
# ---- the A-12
hangar(T["c_a12"], W("c_a12", "As"), 1.0); whoosh(W("c_a12", "As") - .2, .9, .12); jet(W("c_a12", "As") - .1, nx("c_a12"), 1.9, .2, 1.3); g_ = (nx("c_pole") - T["c_pole"]) / 3; [shutter(T["c_pole"] - .1 + g_ * j, .06, -.1) for j in range(3)]; wind(T["c_pole"] - .1, nx("c_pole"), .7); [blip(T["c_pole"] + .5 + 1.25 * j, .022) for j in range(4)]
m = win(T["c_sat"], W("c_sat", "so") if any(x[0].lower().startswith("so") for x in WD["c_sat"]) else nx("c_sat"), .4); hum(((70, .4), (105, .3)), .012, m); [blip(T["c_sat"] + .3 + 1.1 * j, .020, 1560) for j in range(4)]; wind(T["c_sat"] + 3.5, nx("c_sat"), .7); hangar(T["c_shadow"], nx("c_shadow"), .5); [blip(T["c_shadow"] + .6 + 1.6 * j, .018, 940) for j in range(5)]; wind(T["c_fake"], nx("c_fake"), .8); [put(noise(.14, 300, 2200) * dec(.14, 30), W("c_fake", "fake") + .25 * j, .03, .3, room=.2) for j in range(4)]
# ---- what people say
eerie(T["d_ask"], nx("d_ask"), 2.0, .2); low(T["d_ask"], .24, 3.0); radio(T["d_lazar"], nx("d_lazar"), 1.4); tick(T["d_lazar"], .08, 0, 600); hangar(T["d_s4"], nx("d_s4"), 1.0); eerie(T["d_s4"], nx("d_s4"), 1.7); low(W("d_s4", "nine") - .1, .24, 3.0); radio(T["d_proof"], nx("d_proof"), 1.2); low(W("d_proof", "Nobody") - .1, .14, 2.2)
hangar(T["d_115"], nx("d_115"), .7); [spark(T["d_115"] + .8 + .5 * j, .010, 700 + 120 * (j % 4)) for j in range(6)]; q = W("d_115", "gone") - .05; put(noise(.5, 900, 7000) * dec(.5, 9), q, .06, 0, room=.9); spark(q, .05, 2100); water(T["d_grey"], nx("d_grey"), .5); eerie(T["d_grey"], nx("d_grey"), 2.0); hangar(T["d_grey"], nx("d_grey"), .8)
k = W("d_toy", "Then") - .1; paper(T["d_toy"] + .2, .06); eerie(T["d_toy"], k, 1.5); hangar(k, nx("d_toy"), .4); tick(k, .06, 0, 800); put(tone(880, .5) * dec(.5, 9) + .5 * tone(1320, .5) * dec(.5, 9), W("d_toy", "toy"), .035, 0, room=.4)
# ---- who started it
wind(T["e_who"], nx("e_who"), .7); low(W("e_who", "Air") - .1, .28, 3.2); hangar(T["e_bar"], nx("e_bar"), .5); [glass(T["e_bar"] + .6 + 2.3 * j, .022, .5 * (-1) ** j) for j in range(4)]; [put(noise(.16, 700, 4000) * dec(.16, 30), W("e_bar", q) - .05, .05, .1, room=.3) for q in ("fake", "photo") if any(x[0].lower().startswith(q) for x in WD["e_bar"])]; paper(T["e_fake"] + .1, .06); paper(W("e_fake", "In") - .1, .05); low(W("e_fake", "But") - .1, .20, 2.6)
jet(T["e_f117"], W("e_f117", "A") + .7, 1.0, .3); shutter(W("e_f117", "A") + .8, .07); wind(W("e_f117", "A") + .8, nx("e_f117"), .6); crickets(T["e_night"], nx("e_night"), 1.2); jet(T["e_night"] + .6, nx("e_night"), 1.1, .6, .6, W("e_night", "UFO") - .6); eerie(W("e_night", "UFO") - .5, nx("e_night"), 1.4); jet(T["e_mig"], W("e_mig", "here"), 1.3, .3, 1.2); shutter(W("e_mig", "here") + .1, .07); wind(W("e_mig", "here"), nx("e_mig"), .6)
# ---- something worse
k = W("f_worse", "Yes") - .1; fire(T["f_worse"], nx("f_worse"), .7); low(k, .36, 3.6); fire(T["f_burn"], nx("f_burn"), 1.5); thud(T["f_burn"] + 1.2, .14); wind(T["f_died"], nx("f_died"), .6); fire(T["f_died"], W("f_died", "Their"), .5); piano_at = T["f_died"]; paper(W("f_died", "court") - .1, .06); gavel(W("f_secret", "state") + .05); gavel(W("f_secret", "state") + .50, .25); low(W("f_secret", "secret") - .1, .22, 3.0); hangar(T["f_secret"], nx("f_secret"), .5); paper(W("f_secret", "1995"), .05)
# ---- today
wind(T["g_now"], nx("g_now"), .8); whoosh(W("g_now", "But") - .3, 1.8, .07); hangar(T["g_guess"], nx("g_guess"), 1.3); low(W("g_guess", "next") - .1, .22, 3.0); groan(W("g_guess", "And") - .1, 1.5, .03, 74); eerie(T["g_alien"], W("g_alien", "In"), 2.0); paper(W("g_alien", "In"), .05); wind(W("g_alien", "You"), nx("g_alien"), .7); jet(W("g_alien", "What"), nx("g_alien"), 1.0, .4)
# ---- the answer
X_ = ["spy", "stealth", "enemy", "poisonous", "Not"]; X_ = [W("z_sum", q) - .1 for q in X_] + [nx("z_sum")]; wind(T["z_sum"], X_[0], .7); [(whoosh(q - .15, .7, .07), low(q, .18, 2.0)) for q in X_[:5]]; jet(X_[0], X_[1], .9, .1); jet(X_[1], X_[2], .9, .1, .6); jet(X_[2], X_[3], 1.2, .1, 1.3); fire(X_[3], X_[4], 1.3, .1); eerie(X_[4], X_[5], 1.6, .2)
wind(T["z_moral"], nx("z_moral"), .8); crickets(T["z_moral"], dur - .4, .9, 1.2); wind(T["z_end"], dur - .3, .8, .8); eerie(W("z_end", "light") - .2, W("z_end", "It"), 1.3); jet(W("z_end", "It") - .2, dur - .8, .9, .9, .6, W("z_end", "future")); low(E["z_end"] + .2, .26, 4.0)
# ================================================================ end of the effects
n = n_(1.5); ir = np.stack([lpf(rng.standard_normal(n), 3600) * np.exp(-np.arange(n) / SR * 4.2) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
out += 0.45 * np.stack([fftconvolve(wet[c_], ir[c_])[:N] for c_ in (0, 1)])
# ================================================================ the score: E minor, 80 bpm. Low strings, a soft pulse that never lets go, a piano for the thoughts.
M = np.zeros((2, N)); MW = np.zeros((2, N)); nt = lambda m_: 440 * 2 ** ((m_ - 69) / 12); BT = 60 / 80; BAR = 4 * BT
def strings(ms, t0, d, g, br=900):
    n = n_(d); x = np.arange(n) / SR
    for i, m_ in enumerate(ms):
        f = nt(m_); s = np.zeros(n)
        for v in range(4): vib = 1 + 0.0022 * np.sin(2 * np.pi * (4.6 + 0.35 * v) * x + v) * np.minimum(1, x / 1.5); ph = 2 * np.pi * np.cumsum(f * (1 + 0.0016 * (v - 1.5)) * vib) / SR; s += sum(np.sin(h * ph + v * h) / h ** 1.25 for h in range(1, 8))
        s = lpf(s, br) * env(n, 0.32, 0.36) / 4; put(s, t0, g, (-0.45, 0.35, -0.1, 0.5)[i % 4], M); put(s, t0, g * 0.5, (0.45, -0.35, 0.1, -0.5)[i % 4], MW)
def piano(m_, t0, g=0.05, pan=0.0, d=3.6):
    f = nt(m_); s = sum(a_ * tone(f * h * (1 + 0.00035 * h * h), d) * dec(d, 0.9 + 0.75 * h) for h, a_ in ((1, 1), (2, 0.42), (3, 0.16), (4, 0.07), (5, 0.03))); s[: n_(0.006)] *= np.linspace(0, 1, n_(0.006)); s = s + 0.035 * np.pad(noise(0.05, 200, 1800) * dec(0.05, 70), (0, len(s) - n_(0.05))); put(s, t0, g, pan, M); put(s, t0, g * 0.8, -pan, MW)
def pulse(m_, t0, g=0.04): f = nt(m_); put(lpf(sum(tone(f * h, 0.42) / h for h in (1, 2, 3)), 340) * dec(0.42, 9), t0, g, 0, M)
CH = {"Em": (40, 47, 55, 64), "C": (36, 48, 55, 64), "G": (43, 50, 59, 62), "D": (38, 50, 57, 66), "Am": (33, 45, 60, 64), "B": (35, 47, 54, 63), "Esus": (40, 47, 57, 64), "E": (40, 47, 56, 64)}
def part(a, b, prog, g=0.030, pn=0.0, pl=0.0, br=800, grow=1.0, seed=0):
    """One stretch of score from a to b: its chords in bars, how much piano, how much pulse, how it grows."""
    nb = max(1, int(round((b - a) / BAR))); bar = (b - a) / nb; r = np.random.default_rng(seed)
    for i in range(nb):
        t0 = a + i * bar; c = CH[prog[i % len(prog)]]; k = 1 + (grow - 1) * (i / max(1, nb - 1)); strings(c, t0 - 0.35, bar + 1.5, g * k, br * (0.8 + 0.2 * k))
        if pn:
            for s_, q in (((0, 3), (3, 2), (5, 1)) if i % 2 == 0 else ((0, 2), (4, 3))): piano(c[q] + 12, t0 + s_ * bar / 8 + r.uniform(-0.01, 0.01), pn * k * r.uniform(0.8, 1), (-0.2, 0.2)[s_ % 2])
        if pl:
            for s_ in range(8): pulse(c[0] + (12 if s_ in (3, 6) else 0), t0 + s_ * bar / 8, pl * k * (1.0 if s_ % 4 == 0 else 0.55))
# the hook: a low pulse, cut to nothing for the question
part(0.0, v0 - .15, ["Em"], 0.040, 0, 0.075, br=1100); part(v0, T["h_ask"] - .1, ["Em", "C", "Am", "B"], 0.030, 0, 0.056, grow=1.5); strings((28, 40, 47), T["h_ask"], T["a_space"] - T["h_ask"], 0.030, 460); piano(63, W("h_ask", "Or"), .05)
part(T["a_space"], T["a_how"] - .1, ["Em", "G", "D"], 0.026, 0.026, 0.040, grow=1.3, seed=1); strings((40, 47, 54), T["a_how"], 3.4, 0.028, 640); part(T["a_1955"], W("a_1955", "next") - .1, ["Em", "C", "G"], 0.022, 0.030, 0.036, seed=2); strings((28, 40, 47), W("a_1955", "next"), T["a_u2"] - W("a_1955", "next"), 0.028, 420)
part(T["a_u2"], T["a_film"] - .1, ["C", "G", "D"], 0.030, 0.026, 0.050, br=1000, grow=1.3, seed=3); part(T["a_film"], T["b_seen"] - .1, ["Em", "C", "G", "D", "Am", "B"], 0.020, 0.030, 0.034, grow=1.2, seed=4)
part(T["b_seen"], T["b_half"] - .1, ["Em", "C", "Am", "B", "Em", "C"], 0.024, 0.022, 0.050, grow=1.6, seed=5); part(T["b_half"], W("b_half", "Some") - .1, ["C", "G"], 0.024, 0.030, 0.030, seed=6); strings((28, 40, 47), W("b_half", "Some"), T["r_how"] - W("b_half", "Some"), 0.026, 480)
part(T["r_how"], T["c_a12"] - .1, ["Em", "G", "Am", "D"], 0.022, 0.030, 0.034, grow=1.4, seed=7); part(T["c_a12"], T["c_pole"] - .1, ["Em", "D", "C"], 0.030, 0, 0.062, br=1100, grow=1.5, seed=8); part(T["c_pole"], T["c_shadow"] - .1, ["Em", "C", "Am", "B"], 0.022, 0.022, 0.046, seed=9); part(T["c_shadow"], T["d_ask"] - .1, ["Em", "C", "G", "B"], 0.023, 0.022, 0.048, grow=1.4, seed=10)
strings((28, 40, 46), T["d_ask"], T["d_lazar"] - T["d_ask"] + .5, 0.030, 520); part(T["d_lazar"], T["d_proof"] - .1, ["Em", "C", "Am", "B"], 0.025, 0, 0.054, grow=1.6, seed=11); part(T["d_proof"], T["d_115"] - .1, ["Am", "Em", "B"], 0.022, 0.026, 0.030, seed=12); part(T["d_115"], T["d_grey"] - .1, ["Em", "C", "B"], 0.024, 0, 0.050, grow=1.4, seed=13); strings((28, 40, 46, 52), T["d_grey"], T["d_toy"] - T["d_grey"], 0.030, 600)
part(T["d_toy"], W("d_toy", "toy") - .1, ["Em", "B"], 0.024, 0, 0.050, grow=1.4, seed=14); strings((36, 48, 55, 64), W("d_toy", "toy"), T["e_who"] - W("d_toy", "toy"), 0.024, 800); part(T["e_who"], W("e_who", "Air") - .2, ["Em", "B"], 0.026, 0, 0.052, grow=1.5, seed=15); strings((28, 40, 47), W("e_who", "Air"), T["e_bar"] - W("e_who", "Air") + .4, 0.032, 520)
part(T["e_bar"], W("e_fake", "But") - .1, ["Em", "C", "Am", "B", "Em"], 0.023, 0.026, 0.040, grow=1.2, seed=16); part(T["e_f117"], T["f_worse"] - .1, ["Em", "C", "G", "D", "Am"], 0.028, 0.020, 0.054, br=1000, grow=1.3, seed=17)
strings((28, 40, 47), T["f_worse"], T["f_burn"] - T["f_worse"] + .4, 0.032, 480); part(T["f_burn"], T["f_died"] - .1, ["Em", "C"], 0.026, 0, 0.050, seed=18); part(T["f_died"], T["f_secret"] - .1, ["Am", "Em"], 0.030, 0.042, seed=19); part(T["f_secret"], T["g_now"] - .1, ["C", "B"], 0.027, 0.018, 0.048, grow=1.4, seed=20)
part(T["g_now"], T["g_alien"] - .1, ["Em", "G", "C", "Am", "B"], 0.025, 0.022, 0.050, grow=1.7, seed=21); strings((28, 40, 46), T["g_alien"], W("g_alien", "In") - T["g_alien"], 0.030, 560); part(W("g_alien", "In"), T["z_sum"] - .2, ["Em", "C", "G", "D"], 0.024, 0.028, 0.036, grow=1.3, seed=22)
part(T["z_sum"], T["z_moral"] - .1, ["Em", "C", "G", "D", "Em"], 0.028, 0.024, 0.060, br=1000, grow=1.6, seed=33); part(T["z_moral"], T["z_end"] - .1, ["C", "G", "Am"], 0.030, 0.036, seed=34)
part(T["z_end"], E["z_end"] - .4, ["C", "Am"], 0.026, 0.034, seed=32); strings((28, 40, 47, 55, 64), E["z_end"] - .1, dur - E["z_end"], 0.034, 900); piano(64, E["z_end"] + .1, .05); piano(59, E["z_end"] + .8, .04); piano(52, E["z_end"] + 1.5, .035)
n = n_(3.2); ir = np.stack([lpf(rng.standard_normal(n), 3000) * np.exp(-np.arange(n) / SR * 2.1) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); M += 0.40 * np.stack([fftconvolve(MW[c_], ir[c_])[:N] for c_ in (0, 1)])
def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1); w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
wr("extra.wav", out); wr("music.wav", M); print("extra", round(db(out), 1), "dB peak", round(np.abs(out).max(), 2), "| music", round(db(M), 1), "dB peak", round(np.abs(M).max(), 2), "|", round(N / SR, 1), "s")
