# Sound for the Chernobyl film, synthesized here (no samples), timed from the voice (vo/lines.json, vo/words.json) like shots.py.
# Writes extra.wav (rooms, fire, water, steel, Geiger clicks) and music.wav (a suspense score), 48 kHz stereo, for kit/synth.py.
# Rules: every sound has its thing in the picture; the Geiger clicks tell how close the Foot is; silence before the answers.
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
# ---- the hook: out of the night wind, down through the house, into the silent room
a, b = W("h_room", "there") - .12, W("h_room", "where") - .12
wind(0, a + .2, 1.1, .2); fire(0, a, .35); low(0.02, .20, 2.6); whoosh(a - .1, 1.6, .10); groan(a, 1.3, .03); low(b, .26, 3.4); room(b, T["b_up"] * 0 + E["h_what"] + .2, 1.2); geiger(b, T["h_thing"], 9, 16); geiger(T["h_thing"], T["h_what"], 14, 7, .022); low(W("h_thing", "Just") - .1, .12, 2.2)
steps(T["h_what"] - .2, W("h_what", "And") - .1, .85, .10); breath(T["h_what"], E["h_what"] + .2, .040, 2.7); geiger(T["h_what"], E["h_what"], 5, 14, .020); swell(W("h_what", "And"), 1.0, .05); low(W("h_what", "And") - .05, .20, 3.0)
# ---- the building, whole
wind(T["a_cut"] - .1, W("a_cut", "And"), .8); whoosh(W("a_cut", "And") - .15, 1.2, .08); m = win(W("a_cut", "And"), T["a_night"], .4); hum(((50, .6), (100, .35), (150, .12)), .022, m); bed(60, 240, .020, m, .1); [whoosh(q - .1, 1.2, .045) for q in (T["a_layers"] + .3, W("a_layers", "Below"), W("a_layers", "under"))]; low(W("a_layers", "dark") - .1, .12, 2.4)
x = W("a_night", "exploded") - .05; wind(T["a_night"] - .1, x, .8); tick(W("a_night", "At"), .03, 0, 900); swell(x, 2.2, .08); boom(x, .95, 5.5); fire(x + .3, T["b_up"], .9, .8)
f, d = W("a_lid", "flew") - .12, W("a_lid", "came") - .12; groan(T["a_lid"] + .1, f - T["a_lid"], .07, 60); boom(f - .1, .75, 3.6); whoosh(f, 1.8, .13); thud(d + .55, .62, 2.4); groan(d + .65, 1.6, .06, 120); p = W("a_floor", "punched") - .05; swell(p, .9, .05); thud(p + .42, .70, 2.6); [tick(p + .6 + i * .11, .03 * (.9 ** i), .5 * math.sin(i * 2), 700 + 90 * (i % 5)) for i in range(16)]; low(W("a_name", "305") - .1, .16, 2.8)
# ---- the power station: how it works
wind(T["a_what"] - .1, T["a_cut"], .6); low(T["a_what"], .12, 2.6); [tick(W("a_what", "four") + .22 * i, .035, -.4 + .27 * i, 1500) for i in range(4)]; hum(((50, .6), (100, .35), (150, .12)), .020, win(W("a_what", "Each") - .3, T["a_cut"], .5))
i_, h_, s_, g_ = W("a_how", "Inside") - .12, W("a_how", "The") - .12, W("a_how", "The", 1) - .12, W("a_how", "And") - .12; m = win(T["a_how"], T["a_night"] - .1, .4); hum(((50, .6), (100, .35), (150, .12)), .022, m); whoosh(T["a_how"] + .2, 1.6, .05); hum(((55, .5), (82.5, .3), (110, .15)), .014, win(i_, h_, .3)); q = W("a_how", "split") + .05; whoosh(q - .75, .8, .05); boom(q, .30, 2.2); [spark(q + .05 * j, .024, 900 + 210 * j) for j in range(5)]
lava(h_, s_, .8, .3); water(h_, s_, .8, .3); bed(1800, 6500, .010, win(W("a_how", "steam"), s_ + .3, .5), .3); [spark(h_ + .25 * j, .006, 700 + 90 * (j % 5)) for j in range(9)]
m = win(s_, T["a_rule"], .35); q = cutm(m); x = tt[q]; out[:, q] += lpf(sum(np.sin(2 * np.pi * f * x + f) / (1 + i) for i, f in enumerate((74, 148, 222, 371))), 900) * m[q] * .040; bed(900, 5200, .016, m, .25); bed(60, 260, .040, m, .1); hum(((100, .6), (200, .4), (300, .3)), .020, win(g_, T["a_rule"], .5)); low(g_, .12, 2.2); lava(T["a_rule"], T["a_layers"], .55); low(W("a_rule", "control") - .1, .16, 2.6)
# ---- what a roentgen is
geiger(T["u_ask"], W("u_air", "Take"), 34, 26, .018); low(T["u_ask"], .22, 3.0); k, o = W("u_air", "Take") - .12, W("u_air", "One") - .12; put(noise(.12, 800, 5200) * dec(.12, 40), k + .15, .06, -.3, room=.3); spark(k + .7, .022, 1250); spark(k + .85, .018, 1870); whoosh(o - .9, 1.1, .07); hum(((55, .5), (82.5, .3), (110, .15)), .014, win(o, T["u_hour"], .3)); [(whoosh(o + .15 + i * .42, .35, .030), spark(o + .34 + i * .42, .020, 1100 + 170 * (i % 6)), spark(o + .44 + i * .42, .014, 1500 + 130 * (i % 5))) for i in range(int((T["u_hour"] - o - .3) / .42))]
k = W("u_hour", "It") - .12; m = win(T["u_hour"], k, .25); q = cutm(m); x = tt[q]; f = 48 + 92 * np.clip((x - T["u_hour"] - .3) / max(.1, k - T["u_hour"] - .4), 0, 1); out[:, q] += lpf(sum(np.sin(h * 2 * np.pi * np.cumsum(f) / SR) / h for h in (1, 2, 3, 4)), 620) * m[q] * .045; bed(120, 900, .014, m, .2); geiger(k, k + 1.2, 6, 60, .026); geiger(k + 1.2, T["u_xray"], 62, 66, .022)
b, a, e = W("u_xray", "But") - .12, W("u_xray", "almost") - .1, W("u_xray", "Every"); hum(((60, .5), (120, .4), (240, .15)), .012, win(T["u_xray"], T["u_stack"], .3)); put(noise(.10, 1200, 8000) * dec(.10, 55), T["u_xray"] + .1, .05); tick(T["u_xray"] + .16, .05, 0, 800); whoosh(b, 1.5, .06); [put(noise(.05, 1300, 8500) * dec(.05, 90), a + (e + .1 - a) * (i / 70) ** .8, .020 * (.6 + .4 * math.sin(i * 2.3) ** 2), .8 * math.sin(i * 1.9), room=.3) for i in range(70)]; low(e, .22, 3.0)
k = W("u_stack", "Stack") - .12; [put(noise(.045, 900, 6500) * dec(.045, 90), k + 1.95 * (i / 80) ** .85, .022, .2 * math.sin(i), room=.4) for i in range(80)]; whoosh(k, 2.0, .10); thud(k + 1.95, .34, 2.2)
k = W("u_through", "The") - .12; breath(T["u_through"], k, .05, 3.0); geiger(T["u_through"], T["u_dna"], 22, 34, .018); bed(1400, 6000, .008, win(k, T["u_dna"], .3), .5); [whoosh(k + .1 + .5 * i, .45, .030) for i in range(7)]; low(k, .16, 2.4)
hum(((55, .5), (82.5, .3), (110, .15)), .014, win(T["u_dna"], T["u_marrow"], .3)); c_ = [W("u_dna", "cut") - .07, W("u_dna", "few") - .02] + [W("u_dna", "This") - .02 + .13 * i for i in range(10)]; [(put(tone(1500 + 120 * (i % 5), .16) * dec(.16, 34) + .9 * noise(.16, 900, 7000) * dec(.16, 55), t_, .075, .5 * math.sin(i * 2), room=.6), low(t_, .045, 1.0)) for i, t_ in enumerate(c_)]; [spark(W("u_dna", "repair") + .12 * i, .020, 780 * 2 ** (i / 5)) for i in range(6)]; low(W("u_dna", "This") - .1, .20, 3.0)
k = W("u_marrow", "the") - .12; heart(T["u_marrow"], T["e_half"] - .3, .10, .90, 1.10); whoosh(k - .7, .9, .06); water(k, T["e_half"] - .2, .5); low(W("u_marrow", "die") - .1, .20, 2.8); groan(W("u_marrow", "begin"), 1.6, .035, 78)
k, b = W("u_days", "But") - .12, W("u_days", "And") - .12; heart(T["u_days"], k, .11, .80, .95); heart(k, b, .09, 1.0, 1.25); heart(b, E["u_days"] - .5, .07, 1.35, 1.7); low(T["u_days"], .16, 2.6); water(k, b, .4); low(k, .16, 2.6); groan(k + .4, 2.0, .035, 70); low(b, .20, 3.4)
# ---- up, and down
heli(T["b_up"] - .2, E["b_up"] + .7, 1.2); fire(T["b_up"], E["b_up"], .4); [air(W("b_up", "Helicopters") + .8 + i * 2.6, 1.8, .035, 300, 1900) for i in range(2)]; whoosh(W("b_down", "Down") - .4, 1.6, .10); low(W("b_down", "Down") - .05, .26, 3.2)
lava(T["b_heat"] - .2, T["b_wax"], .9, .6); [low(W("b_melt", k) - .1, .13 + .02 * i, 1.6) for i, k in enumerate(("fuel", "metal", "sand", "concrete"))]; k = W("b_wax", "went") - .1; fire(T["b_wax"], k, .10); lava(k, T["c_valves"] + 1.0, .8); whoosh(k, 1.2, .05)
# ---- water
water(W("c_water", "Right"), T["c_valves"] + .5, .7); swell(W("c_water", "explosion") - .02, 2.0, .06); boom(W("c_water", "explosion") - .02, .55, 2.6); low(W("c_water", "second") - .1, .20, 2.4); v = W("c_valves", "And") + .8; water(v, E["c_myth"] + .3, 1.2); room(v, E["c_myth"] + .3, 1.0); [low(W("c_valves", "In", i) - .1, .11 + .02 * i, 1.6) for i in range(2)]
steps(T["c_three"], W("c_pipe", "It") - .1, .74, .045, True); geiger(T["c_three"], W("c_pipe", "It"), 3, 8, .016); q = W("c_pipe", "It") - .1; groan(q + .3, .9, .06, 210); groan(q + 1.0, .7, .05, 240); d = W("c_pipe", "And"); water(d - .1, E["c_pipe"] + .3, 2.0); bed(120, 700, .045, win(d - .1, E["c_pipe"] + .4, .4), .4); steps(T["c_myth"], E["c_myth"], .74, .035, True)
k = W("c_sea", "Some") - .1; lava(T["c_sea"], W("c_sea", "just"), .8); m = win(k + 1.0, E["c_sea"] + .6, .5); bed(2200, 8500, .020, m, .3); bed(500, 2200, .012, m, .4); [tick(W("c_sea", "hardened") + i * .13 + .05 * (i % 3), .022 * (.93 ** i), .4 * math.sin(i), 1900 + 240 * (i % 4)) for i in range(14)]
# ---- the miners; it stopped
k = W("d_mine", "right") - .1; m = win(T["d_mine"], k, .3); bed(50, 260, .030, m, .1); [(put(tone(1900, .16) * dec(.16, 45) + .8 * noise(.16, 500, 4500) * dec(.16, 50), T["d_mine"] + .4 + i * 1.2566, .055, .1, room=.7)) for i in range(int((k - T["d_mine"] - .4) / 1.2566) + 1)]; steps(T["d_mine"] + .1, k, .66, .05); whoosh(k, 1.2, .05); room(k, T["d_never"], .8); lava(T["d_never"], W("d_never", "stopped"), .5); groan(W("d_never", "stopped") - .2, 1.6, .05, 70); low(W("d_never", "turned") - .1, .14, 3.0); room(W("d_never", "stopped"), T["e_path"], .8)
lava(T["e_path"] - .2, T["e_found"], 1.0); [whoosh(W("e_path", k) - .12, 1.0, .05) for k in ("Out", "Through", "Along", "Down", "And")]; low(W("e_path", "217") - .1, .22, 3.0)
# ---- room 217
room(T["e_found"] - .2, W("u_air", "Take"), 1.2); room(T["e_half"] - .2, T["u_days"], 1.2); room(T["e_name"] - .2, E["f_gun"], 1.2); steps(T["e_found"] - .1, W("e_found", "Their") - .2, .80, .10); breath(T["e_found"] + .5, E["e_dose"], .038, 3.1); breath(T["e_half"] + .2, E["e_feel"], .038, 3.1); k = W("e_found", "Their"); geiger(T["e_found"], k, 5, 16, .024); geiger(k, k + 1.2, 18, 70, .030); geiger(k + 1.2, T["e_dose"], 75, 80, .030); geiger(T["e_dose"], E["e_dose"], 30, 24, .020); geiger(T["e_half"], E["e_half"], 30, 24, .020); heart(W("e_half", "Stay"), E["e_feel"] + .2, .11, .95, .80); low(W("e_half", "Stay") - .1, .16, 2.4); geiger(T["e_feel"], E["e_feel"], 12, 4, .012); low(W("e_name", "The") - .1, .28, 4.0)
k = W("f_drill", "But") + .6; m = win(T["f_drill"], k + 2.0, .3); hum(((86, .5), (172, .3), (258, .15)), .012, m); drill(k + 1.4, E["f_drill"] - .5, .055); groan(E["f_drill"] - .55, .8, .05, 160)
ar = W("f_gun", "armor") - .12; [shot(q) for q in (W("f_gun", "shot") + .02, W("f_gun", "rifle") + .02, ar + .35, ar + 1.05)]; k = W("f_gun", "Then") - .12
for i in range(5): put(tone(2300 + 260 * i, .25) * dec(.25, 22) + noise(.25, 900, 5000) * dec(.25, 60), k + .20 + .12 * i, .035, -.3 + .15 * i, room=.4)
put(tone(980, .4) * dec(.4, 12) + noise(.4, 300, 3000) * dec(.4, 30), k + .86, .09, 0, room=.4); geiger(k, E["f_in"], 10, 14, .016)
# ---- the box, and the missing fuel
wind(T["g_box"] - .1, T["g_rest"], .7); n0, a_, b_ = 27, T["g_box"] + .35, nx("g_box") - 1.4
for i in range(n0): put(tone(310 + 37 * (i % 5), .5) * dec(.5, 9) + .6 * noise(.5, 200, 2200) * dec(.5, 22), a_ + (b_ - a_) * i / n0 + .62, .040, .7 * math.sin(i * 1.7), room=.8)
room(T["g_rest"], T["n_wake"], .8); whoosh(W("g_rest", "Foot") - .4, 1.3, .05); low(W("g_rest", "where") - .4, .20, 3.0); drill(T["g_drill"] + .3, W("g_drill", "They") - .1, .040); whoosh(W("g_drill", "They"), 1.3, .04); tick(W("g_drill", "light") - .2, .06, 0, 700); low(T["g_empty"], .20, 4.0); whoosh(W("g_305", "Into") - .4, 1.6, .08); low(W("g_305", "305") - .1, .20, 3.0); groan(T["g_tons"] + .5, 1.8, .025, 66)
# ---- it wakes up
room(T["n_wake"], T["n_spark"], .8); geiger(T["n_wake"], W("n_wake", "wake"), 1, 3, .024); geiger(W("n_wake", "wake"), T["n_count"], 4, 9, .026); geiger(T["n_count"], T["n_spark"], 9, 24, .028); swell(W("n_wake", "wake"), 1.5, .05); low(W("n_wake", "wake") - .1, .22, 3.2)
hum(((55, .5), (82.5, .3), (110, .15)), .014, win(T["n_spark"], E["n_spark"] + .3, .4)); [spark(T["n_spark"] + .6 + 1.4 * g_ + .06 * j, .016, 900 + 170 * j + 60 * g_) for g_ in range(6) for j in range(min(6, 1 + g_))]
k = W("n_why", "Then") - .1; rain(T["n_why"], E["n_why"] - .8, 1.1); [drop(T["n_why"] + .5 + i * .43, .03, .6 * math.sin(i * 2.2), 1000 + 130 * (i % 5)) for i in range(int((k - T["n_why"]) / .43))]; groan(k + .2, 2.8, .05, 48); bed(30, 110, .060, win(k, W("n_why", "And"), .6), .1); thud(W("n_why", "And") - .25, .40, 2.6)
hum(((55, .5), (82.5, .3), (110, .15)), .014, win(T["n_dry"], E["n_dry"] + .3, .4)); [spark(T["n_dry"] + .3 + i * .19, .015, 900 + 140 * ((i * 5) % 9)) for i in range(int((E["n_dry"] - T["n_dry"]) / .19))]; room(T["n_safe"], T["r_sand"], .8); geiger(T["n_safe"], W("n_safe", "But"), 14, 4, .020); geiger(W("n_safe", "But"), E["n_safe"], 3, 3, .018)
# ---- today
room(T["r_sand"], T["r_drone"], 1.0); k = W("r_sand", "slowly") - .1; m = win(k, E["r_sand"] + .5, .4); bed(2500, 8000, .010, m, .7); [tick(k + i * .09, .010 * rng.uniform(.4, 1), rng.uniform(-.4, .4), 2600 + 500 * (i % 4)) for i in range(26)]; air(T["r_dust"], 3.0, .018, 300, 1800); breath(W("r_dust", "But") - .2, E["r_dust"] + .3, .055, 2.6)
k = W("r_drone", "drone"); wind(T["r_drone"], E["r_fix"] + .4, .8); m = win(k - 1.3, k + .62, .3); q = cutm(m); out[:, q] += lpf(np.sign(np.sin(2 * np.pi * np.cumsum(96 + 5 * np.sin(tt[q] * 3)) / SR)), 900) * m[q] * .030 * np.linspace(.3, 1.4, q.stop - q.start); boom(k + .62, .60, 3.6)
# ---- the answer
room(T["z_ask"] - .1, W("z_end", "But") * 0 + T["z_end"], 1.0); groan(T["z_ask"] - .1, 1.4, .05, 130); steps(T["z_ask"] + .2, E["z_ask"], .85, .08); m0 = [(W("z_clock", "In"), 1.6, 3), (W("z_clock", "By"), 1.8, 12), (W("z_clock", "Today"), 2.0, 9)]; tick_ = np.arange(T["z_clock"], E["z_clock"] + .4, .5); [tick(q, .016, .1, 2600 if i % 2 else 2200) for i, q in enumerate(tick_)]
for a, d, n in m0: low(a - .1, .15, 1.8); [tick(a + d * i / 24, .020, .1, 3000) for i in range(24)]
geiger(T["z_ask"], E["z_ask"], 6, 14, .018); geiger(T["z_slow"], E["z_when"], 9, 5, .018); low(W("z_when", "twenty") - .1, .16, 3.0); breath(T["z_stay"], E["z_stay"], .034, 3.0); geiger(T["z_stay"], W("z_stay", "But"), 6, 9, .016); steps(W("z_stay", "But") + .3, E["z_stay"] + .3, .62, .09); low(W("z_stay", "nobody") - .1, .16, 2.6)
h, q = W("z_sum", "It") - .1, W("z_sum", "And") - .1; geiger(T["z_sum"], h, 8, 8, .016); lava(h, q, .7); whoosh(h - .1, 1.0, .05); geiger(q, E["z_sum"], 8, 11, .018); low(W("z_sum", "hour") - .1, .16, 2.6)
o, y, p, m = W("z_moral", "One") + .42, W("z_moral", "can") - .1, W("z_moral", "And", 1) - .1, W("z_moral", "so") - .1; boom(o, .50, 3.0); fire(o + .3, y, .6, .5); whoosh(y, 1.2, .05); water(p, m, 1.2); steps(p, m, .74, .045, True)
k = W("z_end", "But") - .12; wind(T["z_end"], k + .2, 1.0); room(k, dur - .3, 1.1, .8); geiger(k, E["z_end"], 6, 9, .024); geiger(E["z_end"], dur - .5, 5, 1.0, .024); low(E["z_end"] + .1, .20, 4.0)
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
# hook: a low pulse from the first frame, cut to nothing for the question
part(0.0, T["h_thing"] - .1, ["Em", "C"], 0.030, 0, 0.055, grow=1.4); strings((28, 40, 47), T["h_thing"], T["h_what"] - T["h_thing"] + .3, 0.026, 420); part(T["h_what"], W("h_what", "And") - .2, ["Em", "C"], 0.026, 0, 0.055, grow=1.5, seed=1); strings((28, 40, 47, 54, 64), W("h_what", "And") - .05, 3.6, 0.040, 1000); piano(63, W("h_what", "today"), .055)
part(T["a_what"], T["a_cut"] - .1, ["Em", "G", "C"], 0.021, 0.028, 0.026, grow=1.2, seed=40); part(T["a_how"], T["a_rule"] - .1, ["C", "G", "Am", "Em", "D"], 0.021, 0.030, 0.034, grow=1.4, seed=41); strings((40, 47, 55), T["a_rule"], 3.8, 0.024, 560); piano(59, W("a_rule", "control"), .045); part(T["a_cut"], T["a_how"], ["Em", "C"], 0.021, 0.028, 0.030, grow=1.2, seed=2); part(T["a_layers"], T["a_night"] - .1, ["G", "D", "Em", "Am"], 0.021, 0.028, 0.030, grow=1.3, seed=2); part(T["a_night"], W("a_night", "exploded") - .4, ["Em", "B"], 0.024, 0, 0.060, grow=1.7, seed=3); part(T["a_lid"], E["a_floor"] + .2, ["Em", "C", "Am", "B"], 0.030, 0, 0.066, br=1000, grow=1.4, seed=4); strings((40, 47, 55), T["a_name"], E["a_name"] - T["a_name"] + .6, 0.024, 600); piano(59, W("a_name", "305"), .05); piano(64, E["a_name"], .04)
part(T["b_up"], T["b_down"] - .1, ["Em", "D", "C", "B"], 0.027, 0, 0.052, br=900, grow=1.3, seed=5); strings((28, 40, 47), T["b_down"], 3.6, 0.034, 500); part(T["b_heat"], T["b_wax"] - .1, ["Em", "C", "Am", "B", "Em", "C", "Am", "B"], 0.022, 0.018, 0.044, grow=1.9, seed=6); part(T["b_wax"], T["c_water"], ["Em", "C"], 0.022, 0.030, 0.030, seed=7)
part(T["c_water"], T["c_valves"], ["Am", "Em", "C", "B"], 0.024, 0, 0.050, grow=1.6, seed=8); part(T["c_valves"], T["c_pipe"], ["Em", "Em", "C", "B"], 0.024, 0, 0.056, grow=1.3, seed=9); part(T["c_pipe"], W("c_pipe", "It") - .1, ["Em", "C"], 0.028, 0, 0.062, grow=1.6, seed=10); part(W("c_pipe", "It"), T["c_sea"] - .1, ["G", "D", "Em", "C", "G"], 0.025, 0.034, 0.024, seed=11); part(T["c_sea"], T["d_mine"], ["C", "G", "D"], 0.022, 0.028, 0.026, seed=12)
part(T["d_mine"], T["d_never"], ["Em", "G", "Am", "B"], 0.024, 0.018, 0.050, grow=1.3, seed=13); strings((40, 47, 52), T["d_never"], T["d_where"] - T["d_never"] + .6, 0.026, 560); piano(59, W("d_never", "stopped"), .045); piano(63, T["d_where"], .055); part(T["e_path"], E["e_path"], ["Em", "C", "Am", "B", "Em", "C"], 0.027, 0, 0.064, br=1000, grow=1.9, seed=14)
strings((28, 40, 47), T["e_found"], T["e_dose"] - T["e_found"], 0.026, 400); part(T["e_dose"], T["u_ask"], ["Em"], 0.024, 0, 0.040, seed=15); part(T["e_half"], T["e_feel"], ["C", "B"], 0.028, 0, 0.048, grow=1.3, seed=15); strings((28, 40, 47), T["u_ask"], 3.0, 0.028, 420); piano(63, W("u_ask", "mean"), .055); part(T["u_air"] + .2, T["u_hour"], ["Em", "C", "G", "D"], 0.021, 0.030, 0.026, grow=1.2, seed=42); part(T["u_hour"], T["u_xray"], ["Am", "C", "D"], 0.022, 0.026, 0.040, grow=1.3, seed=43); part(T["u_xray"], T["u_stack"], ["Em", "C", "B"], 0.024, 0.016, 0.050, grow=1.7, seed=44); part(T["u_stack"], T["u_through"] - .1, ["Em", "C", "Am"], 0.027, 0, 0.056, br=1000, grow=1.4, seed=45)
strings((28, 40, 47), T["u_through"], T["u_dna"] - T["u_through"], 0.026, 460); part(T["u_dna"], T["u_marrow"], ["Em", "C", "B"], 0.024, 0.020, 0.044, grow=1.5, seed=46); strings((33, 45, 52, 60), T["u_marrow"], T["e_half"] - T["u_marrow"], 0.027, 560); piano(60, W("u_marrow", "die"), .05); part(T["u_days"], W("u_days", "But") - .1, ["Am", "G"], 0.022, 0.030, seed=47); strings((36, 48, 55, 63), W("u_days", "But"), W("u_days", "And") - W("u_days", "But") + .5, 0.027, 560); strings((28, 40, 47, 54), W("u_days", "And"), 3.4, 0.032, 700); piano(59, E["u_days"] - .2, .05); strings((40, 47, 55), T["e_feel"], 4.4, 0.018, 420); piano(63, W("e_feel", "nothing"), .045); strings((28, 40, 47, 55, 64), W("e_name", "The") - .05, 4.2, 0.042, 1000); piano(64, W("e_name", "The"), .055)
part(T["f_drill"], T["f_gun"], ["Em", "G", "C"], 0.022, 0.024, 0.044, grow=1.2, seed=16); part(W("f_gun", "Then"), T["g_box"], ["C", "D", "Em", "C"], 0.022, 0.030, 0.026, seed=17); part(T["g_box"], T["g_rest"], ["Em", "D", "C"], 0.028, 0, 0.056, br=1000, grow=1.4, seed=18); part(T["g_rest"], W("g_rest", "where") - .4, ["Em", "C", "Am"], 0.023, 0.026, 0.034, seed=19); piano(63, W("g_rest", "where"), .055)
part(T["g_drill"], T["g_empty"] - .1, ["Em", "C", "Am", "B"], 0.025, 0, 0.056, grow=1.7, seed=20); strings((40, 47), T["g_empty"], 4.0, 0.024, 420); piano(59, W("g_empty", "empty"), .05); part(T["g_305"], E["g_tons"] + .1, ["Em", "C", "Am", "Em"], 0.026, 0.024, 0.034, grow=1.3, seed=21)
strings((28, 40, 47), T["n_wake"], T["n_count"] - T["n_wake"], 0.028, 420); piano(63, W("n_wake", "wake"), .055); part(T["n_count"], T["n_spark"], ["Em", "C", "B"], 0.026, 0, 0.058, grow=1.8, seed=22); part(T["n_spark"], T["n_why"], ["Em", "G", "C", "D"], 0.021, 0.032, 0.028, seed=23); part(T["n_why"], T["n_dry"], ["Am", "Em", "C", "G", "D"], 0.024, 0.022, 0.044, grow=1.5, seed=24); part(T["n_dry"], T["r_sand"], ["Em", "C", "G", "D", "Em"], 0.022, 0.028, 0.030, seed=25)
part(T["r_sand"], T["r_drone"], ["Em", "C", "Am", "B"], 0.023, 0.026, 0.032, grow=1.2, seed=26); part(T["r_drone"], W("r_drone", "drone") + .6, ["Em"], 0.026, 0, 0.056, seed=27); part(T["r_fix"], T["z_ask"] - .4, ["C", "D"], 0.022, 0.028, seed=28)
strings((40, 47, 54), T["z_ask"], 3.2, 0.030, 700); piano(63, W("z_ask", "today"), .055); part(T["z_clock"], T["z_slow"], ["Em", "C", "Am", "B", "C"], 0.024, 0, 0.052, grow=1.7, seed=29); strings((36, 48, 55, 64), T["z_slow"], E["z_slow"] - T["z_slow"] + .5, 0.028, 700); part(T["z_when"], T["z_stay"], ["Am", "C"], 0.024, 0.030, seed=30); part(T["z_stay"], W("z_stay", "But") - .1, ["G", "D", "Em"], 0.026, 0.032, 0.036, grow=1.3, seed=31); strings((40, 47, 55), W("z_stay", "But"), 3.4, 0.030, 700)
part(T["z_sum"], T["z_moral"] - .1, ["Em", "C", "G", "D"], 0.026, 0.026, 0.046, grow=1.5, seed=33); part(T["z_moral"], T["z_end"] - .1, ["C", "G", "Am", "Em"], 0.030, 0.034, seed=34)
part(T["z_end"], E["z_end"] - .4, ["C", "Am"], 0.026, 0.034, seed=32); strings((28, 40, 47, 55, 64), E["z_end"] - .1, dur - E["z_end"], 0.034, 900); piano(64, E["z_end"] + .1, .05); piano(59, E["z_end"] + .8, .04); piano(52, E["z_end"] + 1.5, .035)
n = n_(3.2); ir = np.stack([lpf(rng.standard_normal(n), 3000) * np.exp(-np.arange(n) / SR * 2.1) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); M += 0.40 * np.stack([fftconvolve(MW[c_], ir[c_])[:N] for c_ in (0, 1)])
def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1); w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
wr("extra.wav", out); wr("music.wav", M); print("extra", round(db(out), 1), "dB peak", round(np.abs(out).max(), 2), "| music", round(db(M), 1), "dB peak", round(np.abs(M).max(), 2), "|", round(N / SR, 1), "s")
