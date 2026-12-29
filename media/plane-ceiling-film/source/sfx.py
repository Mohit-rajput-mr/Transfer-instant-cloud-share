# Sound for the plane-ceiling film, synthesized here (no samples), timed from the voice (vo/lines.json, vo/words.json) like shots.py.
# Writes extra.wav (jets, wind, engines, cabin, alarms) and music.wav (a suspense score), 48 kHz stereo, for kit/synth.py.
# Rules: engines are smooth air and a little bass, never rattling metal; when the engines stop, everything stops.
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
d_ = json.load(open(LK("lines"))); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}; T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}; WD = json.load(open(LK("words"))); KEYS = [l["key"] for l in d_["lines"]]
def W(k, w, n=0):   # the exact word first ("The" is not "the" and not "There"), then any spelling, then a word that starts like it
    c = lambda x: x[0].strip(",.?!:;'\""); f = (lambda x: c(x) == w, lambda x: c(x).lower() == w.lower(), lambda x: c(x).lower().startswith(w.lower())); h = next(q for q in ([x for x in WD[k] if g(x)] for g in f) if len(q) > n); return T[k] + h[n][1]
nx = lambda k: T[KEYS[KEYS.index(k) + 1]] if k != KEYS[-1] else E[k]
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR; out = np.zeros((2, N)); wet = np.zeros((2, N)); rng = np.random.default_rng(41); tt = np.arange(N) / SR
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
def fly(a, b, g=1.0, bright=1.0, f=0.3):   # beside an airliner: a deep smooth rush of air, a little bass under it
    m = win(a, b, f); bed(38, 130, 0.050 * g, m, 0.12); bed(150, 900, 0.034 * g, m, 0.2); bed(900, 4200, 0.0075 * g * bright, m, 0.3)
def nightjet(a, b, g=1.0): fly(a, b, 0.7 * g, 0.6)
def wind(a, b, g=1.0, f=0.4): m = win(a, b, f); bed(240, 1300, 0.024 * g, m, 0.6); bed(1300, 4600, 0.006 * g, m, 0.8)
def cabin(a, b, g=1.0, f=0.2): m = win(a, b, f); bed(60, 260, 0.036 * g, m, 0.05); bed(260, 1100, 0.012 * g, m, 0.08); bed(2500, 6500, 0.0022 * g, m)
def tunnel(a, b, g=1.0): m = win(a, b, 0.25); bed(320, 1700, 0.020 * g, m, 0.35); bed(70, 200, 0.018 * g, m, 0.2)      # air over the wing
def space(a, b, g=1.0): m = win(a, b, 0.7); hum(((49, 0.6), (73.4, 0.3), (98, 0.12)), 0.012 * g, m)
def low(t0, g=0.2, d=2.6): put(lpf(0.8 * tone(46, d) * dec(d, 1.7) + 0.5 * tone(92, d) * dec(d, 2.0) + 0.28 * tone(138, d) * dec(d, 2.6) + 0.12 * lpf(noise(d, 30, 400), 240) * dec(d, 3), 420), t0, g * 0.5)
def swell(t1, d=1.6, g=0.05): n = n_(d); put(noise(d, 120, 1400) * np.linspace(0, 1, n) ** 3 * np.minimum(1, (n - np.arange(n)) / (0.04 * SR)), t1 - d, g, room=0.5)
def tick(t0, g=0.02, pan=0.0, f=2100): put(tone(f, 0.05) * dec(0.05, 95) + 0.5 * noise(0.05, 3000, 9000) * dec(0.05, 190), t0, g, pan)
def air(t0, d=0.7, g=0.03, lo=250, hi=2600): n = n_(d); put(noise(d, lo, hi) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, t0, g)
def whoosh(t0, d=1.0, g=0.05): air(t0, d, g, 90, 900); air(t0 + 0.1 * d, 0.8 * d, g * 0.5, 700, 3200)
def buffet(a, b, g=0.06, rate=11):   # the air letting go: soft irregular thumps, no rattle
    t = a
    while t < b: u = (t - a) / (b - a); put(lpf(noise(0.16, 40, 420), 300) * dec(0.16, 20), t, g * (0.35 + 0.65 * u) * rng.uniform(0.6, 1.0), rng.uniform(-0.4, 0.4), room=0.2); t += rng.uniform(0.7, 1.3) / rate
def turbine(a, b, f0=1.0, f1=1.0, g=1.0, die=None):
    """A jet engine opened up: roar, and a very soft spool tone that glides with the speed. die = the moment it goes out."""
    d = b - a; n = n_(d); u = np.linspace(0, 1, n); sp = f0 + (f1 - f0) * u
    if die is not None: sp = np.where(u * d < die - a, f0, f0 * np.exp(-(u * d - (die - a)) * 0.95))
    ph = 2 * np.pi * np.cumsum(196 * sp) / SR; w = (0.10 * np.sin(ph) + 0.05 * np.sin(2.0 * ph + 0.7) + 0.02 * np.sin(5.0 * ph)) * sp; r = bp(rng.standard_normal(n), 60, 260) * 1.5 + bp(rng.standard_normal(n), 260, 1500) * 0.7
    put((w + 0.55 * r * np.clip(sp, 0, 1.2) ** 2) * env(n, min(.3, .15 / d), min(.3, .25 / d)), a, 0.115 * g, room=0.15)
def chime(t0, g=0.03, f=(622, 494)):   # the cabin's two-tone bell
    for i, q in enumerate(f): put(sum(a_ * tone(q * h, 1.3) * dec(1.3, 3.2 + h) for h, a_ in ((1, 1), (2, 0.22), (3, 0.08))), t0 + 0.42 * i, g, room=0.4)
def alarm(a, b, g=0.020):   # a cockpit warning, kept low
    t = a
    while t < b: put((tone(880, 0.11) + 0.4 * tone(1320, 0.11)) * env(n_(0.11), 0.08, 0.2), t, g); put((tone(740, 0.11) + 0.4 * tone(1110, 0.11)) * env(n_(0.11), 0.08, 0.2), t + 0.15, g); t += 0.62
def masksdrop(t0, g=0.05):
    for i in range(12): q = t0 + 0.03 * i + rng.uniform(0, 0.03); put(noise(0.05, 300, 3200) * dec(0.05, 90), q, g * rng.uniform(0.4, 0.9), rng.uniform(-0.7, 0.7), room=0.5)
    air(t0 - 0.05, 1.5, g * 0.8, 1500, 7000)
def heart(a, b, g=0.10, gap=0.92, end=0.60):
    t = a
    while t < b: put(lpf(tone(56, 0.2) * dec(0.2, 20), 180), t, g); put(lpf(tone(50, 0.2) * dec(0.2, 24), 170), t + 0.17, g * 0.7); u = (t - a) / max(.1, b - a); t += gap + (end - gap) * u
def step(t0, g=0.14, pan=0.0): put(lpf(tone(44, 0.5) * dec(0.5, 9) + 0.6 * noise(0.5, 40, 300) * dec(0.5, 14), 260), t0, g, pan, room=0.3)
def creak(t0, d=0.9, g=0.02): n = n_(d); u = np.linspace(0, 1, n); ph = 2 * np.pi * np.cumsum(120 + 50 * u + 18 * np.sin(u * 23)) / SR; put(lpf(np.sign(np.sin(ph)) * 0.4 + 0.6 * np.sin(ph), 700) * np.sin(np.pi * u) ** 1.5, t0, g, room=0.5)      # a hull taking load: low and soft
def balls(a, b, r0, r1, g=0.010):   # pieces of air touching the box: fewer and fewer
    t = a
    while t < b: u = (t - a) / (b - a); tick(t, g * rng.uniform(0.4, 1), rng.uniform(-0.7, 0.7), rng.uniform(1300, 2600)); t += rng.exponential(1 / (r0 + (r1 - r0) * u))
# ================================================================ the film
# ---- hook: the line, the three failures, the question
b = E["h_line"]; fly(0, b, 1.0); low(0.0, 0.16, 2.6); whoosh(T["h_line"] + 0.55 * (b - T["h_line"]), 1.3, 0.05)
e, c, f = W("h_cross", "The") - .12, W("h_cross", "And") - .12, W("h_cross", "fifteen") - .3; x0 = T["h_cross"]
tunnel(x0, e, 1.3); buffet(x0 + .5, e, 0.10); low(e, 0.12, 1.4); turbine(e, c, 1.0, 1.0, 1.2, die=e + 1.1); low(c, 0.13, 1.4); cabin(c, T["h_why"] - .1, 1.0); masksdrop(c + .12); heart(f - .2, T["h_why"] - .2, 0.13, 0.75, 0.55); swell(T["h_why"], 1.2, 0.05); low(T["h_why"], 0.20, 3.0); fly(T["h_why"], nx("h_why") - .2, 0.8)
# ---- the true story
m = W("n_night", "two") - .1; nightjet(T["n_night"] - .2, m); cabin(m, T["n_top"], 0.7); a = W("n_top", "So") - .1; cabin(T["n_top"], a, 0.8); nightjet(a, E["n_top"] + .2, 1.0); chime(W("n_top", "Forty") - .1, 0.022, (784, 988)); m = W("n_made", "Even") - .1; cabin(T["n_made"], m, 0.7); space(m, E["n_made"] + .3, 0.8)
for i in range(3): tick(m + .5 + i * 1.1, 0.020, 0.1, 1250)      # the radar turning
b0 = W("n_silent", "both"); nightjet(T["n_silent"], b0 + .5, 1.2); turbine(T["n_silent"], b0 + 2.6, .9, .9, 0.9, die=b0 + .2); low(b0 + 1.4, 0.20, 3.4); wind(b0 + 1.3, W("n_how", "The") - .1, 0.65, 0.6)      # nothing left but the wind
m, q = W("n_how", "The") - .1, W("n_how", "So") - .1; space(m, q); swell(q, 1.0, 0.03); fly(q, T["a_tiny"], 1.0); whoosh(q, 1.2, 0.05)
# ---- the air
m = W("a_tiny", "But") - .1; fly(T["a_tiny"] - .1, m, 0.6); space(m, E["a_quarter"], 0.6); balls(m, T["a_climb"], 26, 34); balls(T["a_climb"], E["a_climb"] + .3, 34, 9); wind(T["a_climb"], E["a_climb"] + .4, 0.55)
for i, k in enumerate(("Ten", "Twenty", "Thirty")): low(W("a_climb", k) - .05, 0.05 + .015 * i, 0.9)
m = W("a_quarter", "And") - .1; balls(T["a_quarter"], m, 14, 12); cabin(m, T["a_gift"], 0.7); air(W("a_quarter", "colder") - .2, 1.6, 0.030, 1800, 7500)
for i in range(16): tick(m + .5 + rng.random() * 2.4, 0.008, rng.uniform(-.5, .5), rng.uniform(3200, 5200))      # frost
fly(T["a_gift"] - .1, W("a_traps", "But") - .1, 0.8); whoosh(W("a_gift", "Because") - .1, 1.2, 0.04)
m, q = W("a_traps", "But") - .1, W("a_traps", "And") - .1; h = (m + q) / 2; low(m, 0.12, 1.3); tunnel(m, h); low(h, 0.12, 1.3); turbine(h, q, 1, 1, 0.8); low(q, 0.17, 3.0); heart(q + .3, E["a_traps"] + .3, 0.10); swell(T["w_push"], 0.8, 0.04)
# ---- trap one
m = W("w_push", "wing", 0) - .1; low(T["w_push"], 0.14, 2.0); fly(T["w_push"], T["w_push"] + 1.6, 0.9); tunnel(T["w_push"] + 1.5, E["w_push"] + .2, 1.0); air(W("w_push", "With"), 2.6, 0.03, 300, 2600)
g, m, q = W("w_slow", "lets"), W("w_slow", "The", 0) if W("w_slow", "The", 0) > W("w_slow", "lets") else W("w_slow", "The", 1), W("w_slow", "Pilots") - .1; tunnel(T["w_slow"], m, 0.9); buffet(g - .1, m, 0.14); fly(m, q, 0.9); buffet(m, q, 0.10, 7); whoosh(m + .4, 1.9, 0.07); low(m, 0.13, 2.0); tunnel(q, E["w_slow"] + .2, 0.7); buffet(q, E["w_slow"], 0.09)
fly(T["w_then"] - .1, E["w_then"] + .4, 1.3, 1.4); whoosh(T["w_then"] - .1, 1.5, 0.09)
m, q = W("w_fast", "It") - .1, W("w_fast", "And") - .1; fly(T["w_fast"], m, 1.1, 1.5); low(T["w_fast"], 0.15, 1.2); tunnel(m, q, 1.3); s = W("w_fast", "shock") - .05; swell(s, 0.9, 0.05); low(s, 0.24, 2.4); fly(q, E["w_fast"] + .3, 1.0); buffet(q, E["w_fast"] + .3, 0.13, 17)
def wall(a, b, g=1.0, f=1.0): m = win(a, b, 0.3); hum(((65.4 * f, 0.6), (98 * f, 0.28)), 0.010 * g, m); hum(((77.8 * f, 0.4), (116.5 * f, 0.2)), 0.008 * g, m)
fly(T["w_between"], T["w_stay"], 0.7); wall(T["w_between"], T["w_gap"]); low(T["w_between"] + .2, 0.09, 1.2); low(W("w_between", "And"), 0.11, 1.2)
ts = [W("w_gap", "But")] + [W("w_gap", "Closer", i) for i in range(3)] + [T["w_corner"]]
for i, (a, b) in enumerate(zip(ts, ts[1:])): wall(a, b + .1, 1.1 + .35 * i, 1.0 + .06 * i); low(a, 0.10 + .035 * i, 1.4); whoosh(a - .1, .8, 0.03 + .012 * i)
c = W("w_corner", "coffin") - .15; wall(T["w_corner"], c - .25, 1.3, 1.26); buffet(T["w_corner"], W("w_corner", "Pilots"), 0.055, 13); alarm(T["w_corner"] + .2, W("w_corner", "Pilots") - .3, 0.012); swell(c, 1.4, 0.06); low(c, 0.28, 3.6); fly(T["w_stay"] - .1, E["w_stay"] + .3, 0.8); buffet(W("w_stay", "bump") - .05, W("w_stay", "bump") + .6, 0.15, 15)
# ---- trap two
low(T["e_breath"], 0.14, 2.0); turbine(T["e_breath"], E["e_breath"] + .3, 1, 1, 0.65)
for k in ("pulls", "squeezes", "burns", "blows"): whoosh(W("e_breath", k) - .1, 0.8, 0.045)
turbine(T["e_thin"] - .1, E["e_thin"] + .3, 1, .72, 0.8); wind(T["e_thin"], E["e_thin"], 0.5); fly(T["e_top"], E["e_top"] + .5, 0.8); turbine(T["e_top"], E["e_top"] + .3, 1.0, 1.06, 0.5); low(W("e_top", "There") - .1, 0.13, 2.6)
# ---- back to the night
low(T["b_back"], 0.15, 3.0); nightjet(T["b_back"] - .2, T["b_out"], 0.9); turbine(T["b_back"], T["b_out"], .85, .92, 0.5); ts = [T["b_stall"], W("b_stall", "slower", 1) if len([x for x in WD["b_stall"] if x[0].lower().startswith("slower")]) > 1 else T["b_stall"] + 1, W("b_stall", "Until")]
for i, a in enumerate(ts): low(a, 0.08 + .03 * i, 1.2)
alarm(W("b_stall", "Until") - .9, W("b_stall", "Until") + 1.2, 0.020); buffet(W("b_stall", "Until") - .3, T["b_out"], 0.14)
m, q = W("b_out", "The", 1) - .1, W("b_out", "And") - .1; whoosh(T["b_out"], 2.0, 0.10); wind(T["b_out"], m, 1.5); low(T["b_out"], 0.20, 2.4); nightjet(m, q, 0.9); buffet(m, q, 0.16, 9); turbine(m, E["b_out"] + 1.2, .9, .9, 0.9, die=q + .5); wind(q + .8, E["b_lost"] + .7, 0.55, 0.8)
m = W("b_lost", "They"); alarm(T["b_lost"] + .1, m - .3, 0.014)
for i in range(3): turbine(T["b_lost"] + .3 + i * .95, T["b_lost"] + 1.1 + i * .95, .22, .34, 0.45)      # it turns, it does not light
low(W("b_lost", "Both") - .1, 0.15, 4.0); space(T["b_after"] - .3, E["b_after"] + .5, 0.8)
# ---- trap three
fly(T["c_perfect"] - .1, T["c_you"], 1.0); whoosh(W("c_perfect", "Giant") - .1, 1.0, 0.06); whoosh(W("c_perfect", "Endless") - .1, 1.0, 0.07); swell(W("c_you", "And"), 1.4, 0.05); y = W("c_you", "And") - .05; low(y, 0.22, 3.2); cabin(T["c_you"], T["c_press"], 0.8); heart(y + .3, E["c_you"] + .7, 0.10); air(W("c_pump", "pumps") - .1, 1.8, 0.035, 400, 2600); chime(T["c_press"] + .4, 0.012)
m, q = W("c_press", "On") - .1, W("c_press", "two") - .5; cabin(T["c_press"], m, 0.8); space(m, E["c_press"] + .3); creak(m + .5, 1.2, 0.030)
for i in range(6): step(q + .10 + i * .17, 0.09 + .015 * i, -.5 + .1 * i)
step(q + 1.15, 0.24); creak(q + 1.15, 1.0, 0.05)
fly(T["c_balloon"], E["c_balloon"] + .3, 0.45); [creak(T["c_balloon"] + .8 + i * 2.05, 1.3, 0.020 + .008 * i) for i in range(4)]
f = W("c_leak", "At"); cabin(T["c_leak"], f, 0.8); air(W("c_leak", "gets") - .1, 2.0, 0.055, 900, 6500); wind(f - .3, E["c_leak"] + .3, 0.7); heart(f, E["c_leak"] + .2, 0.14, 0.95, 0.55); fz = W("c_leak", "fifteen")
[tick(fz + i * (E["c_leak"] - fz) / 15, 0.020, 0.2, 1700) for i in range(15)]
cabin(T["c_mask"], W("c_mask", "And") - .1, 0.9); masksdrop(W("c_mask", "masks") - .1, 0.06); d = W("c_mask", "And") - .1; fly(d, T["c_rule"], 1.2, 1.4); whoosh(d, 2.4, 0.10); space(T["c_rule"] - .1, E["c_rule"] + .5, 0.9); low(W("c_rule", "Not") - .1, 0.10, 2.0)
# ---- the ones that go higher
low(T["x_some"], 0.10, 1.6); fly(T["x_some"], E["x_five"] + .3, 0.75, 1.2); whoosh(W("x_some", "Concorde") - .1, 1.8, 0.09); whoosh(W("x_some", "And") - .1, 1.6, 0.06); low(W("x_cost", "twice"), 0.13, 1.8); m = W("x_five", "five") - .1; wall(T["x_five"], m, 1.4, 1.2); low(m, 0.14, 1.8)
# ---- the answer
swell(T["z_answer"], 1.3, 0.05); low(T["z_answer"], 0.20, 3.2); fly(T["z_answer"], E["z_right"] + .4, 0.55)
for k in ("wings", "engines", "you"): low(W("z_three", k) - .1, 0.13, 1.6); tick(W("z_three", k) - .06, 0.030, 0, 1500)
h_ = [i for i, x in enumerate(WD["z_right"]) if x[0].lower().startswith("too")]; whoosh(T["z_right"], 0.9, 0.04); whoosh(W("z_right", "Too", 1) - .1, 0.9, 0.05); chime(W("z_right", "Right") - .1, 0.022, (587, 740)); wind(T["z_look"] - .3, dur - 1.6, 0.40, 0.8); air(T["z_look"], 3.5, 0.014, 90, 420)
# ================================================================ end of the effects
n = n_(1.5); ir = np.stack([lpf(rng.standard_normal(n), 3600) * np.exp(-np.arange(n) / SR * 4.2) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
out += 0.45 * np.stack([fftconvolve(wet[c_], ir[c_])[:N] for c_ in (0, 1)])
# ================================================================ the score: E minor, 92 bpm. Low strings, a soft pulse that never lets go, a piano for the thoughts.
M = np.zeros((2, N)); MW = np.zeros((2, N)); nt = lambda m_: 440 * 2 ** ((m_ - 69) / 12); BT = 60 / 92; BAR = 4 * BT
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
# hook: the pulse is there from the first frame; it stops dead for the question
part(0.0, T["h_cross"] - .1, ["Em", "C"], 0.034, 0, 0.055, grow=1.3); part(T["h_cross"] - .1, T["h_why"] - .35, ["Em", "C", "Am", "B"], 0.032, 0, 0.070, br=1000, grow=1.7, seed=1); strings((28, 40, 47, 55, 64), T["h_why"] - .05, 4.6, 0.040, 1000); piano(64, T["h_why"], .055); piano(67, W("h_why", "higher"), .045)
part(T["n_night"] - .2, T["n_silent"] - .1, ["Em", "Em", "C", "Am", "G", "D"], 0.022, 0.028, 0.034, grow=1.4, seed=2); part(T["n_silent"] - .1, W("n_silent", "both"), ["B"], 0.030, 0, 0.055)      # then the music goes out with the engines
strings((40, 47), W("n_silent", "both") + 1.6, 5.0, 0.020, 420); piano(59, T["n_how"], 0.045); piano(64, W("n_how", "up"), 0.045); part(W("n_how", "The") - .1, T["a_tiny"], ["C", "D"], 0.026, 0.030, 0.034, grow=1.4, seed=3)
part(T["a_tiny"], T["a_traps"], ["Em", "G", "C", "D", "Em", "G", "Am", "B"], 0.020, 0.030, 0.028, grow=1.25, seed=4); part(T["a_traps"], W("a_traps", "And") - .2, ["Em", "C"], 0.028, 0, 0.055, grow=1.4); strings((40, 47, 52), W("a_traps", "And") - .1, 4.4, 0.028, 520); piano(63, W("a_traps", "nobody"), 0.045)
part(T["w_push"], T["w_slow"], ["Em", "C", "G", "D"], 0.021, 0.024, 0.036, seed=5); part(T["w_slow"], T["w_then"] - .2, ["Em", "C", "Am", "B"], 0.025, 0, 0.046, grow=1.4, seed=6); piano(64, T["w_then"], 0.045); piano(71, E["w_then"], 0.035); part(T["w_fast"], E["w_fast"] + .3, ["Em", "C", "Am", "B"], 0.027, 0, 0.056, grow=1.5, seed=7)
part(T["w_between"], T["w_gap"], ["Em", "C"], 0.022, 0.024, 0.036, seed=8); part(T["w_gap"], W("w_corner", "coffin") - .5, ["Em", "C", "Am", "B", "Em", "C", "B"], 0.026, 0, 0.056, br=1000, grow=2.0, seed=9); strings((28, 40, 47, 54, 63), W("w_corner", "coffin") - .15, 4.6, 0.044, 900); piano(59, W("w_corner", "coffin"), 0.055); part(T["w_stay"], E["w_stay"] + .2, ["Em", "C"], 0.020, 0.028, seed=10)
part(T["e_breath"], T["e_top"], ["G", "D", "Em", "C", "G", "B"], 0.022, 0.024, 0.040, grow=1.3, seed=11); part(T["e_top"], W("e_top", "There") - .2, ["Em", "Am"], 0.024, 0, 0.046); strings((40, 47, 55), W("e_top", "There") - .1, 4.0, 0.026, 600)
part(T["b_back"], W("b_stall", "Until"), ["Em", "C", "Am", "B"], 0.026, 0, 0.050, grow=1.7, seed=12); part(T["b_out"], W("b_out", "And") + .4, ["Em", "B"], 0.034, 0, 0.066, br=1000, grow=1.3, seed=13); strings((40, 47, 55), T["b_lost"], 4.6, 0.020, 500); piano(59, W("b_lost", "They"), 0.045); strings((36, 48, 55, 64), W("b_lost", "Both") - .2, 5.4, 0.030, 700); piano(64, W("b_lost", "Both"), 0.050); piano(60, E["b_lost"] + .3, 0.040); part(T["b_after"], E["b_after"] + .3, ["C", "G"], 0.020, 0.032, seed=14)
part(T["c_perfect"], T["c_you"], ["G", "D"], 0.028, 0.030, 0.046, grow=1.4, seed=15); strings((28, 40, 47, 54), W("c_you", "And") - .1, 3.6, 0.036, 700); piano(63, W("c_you", "you"), 0.055); part(T["c_pump"], T["c_leak"] - .2, ["Em", "C", "G", "D", "Am", "B"], 0.021, 0.028, 0.034, grow=1.3, seed=16)
part(T["c_leak"], T["c_mask"], ["Em", "C", "Am", "B"], 0.026, 0, 0.056, grow=1.7, seed=17); part(T["c_mask"], E["c_mask"], ["Em", "C"], 0.030, 0, 0.062, br=1000, grow=1.3); part(T["c_rule"], E["c_rule"] + .2, ["Am", "C", "B"], 0.022, 0.028, seed=18)
part(T["x_some"], E["x_five"] + .2, ["G", "D", "Em", "C", "G", "D", "Am", "B"], 0.024, 0.026, 0.042, grow=1.4, seed=19)
strings((28, 40, 47, 56, 64), T["z_answer"] - .05, 3.4, 0.036, 1000); part(T["z_three"] - .1, T["z_right"] - .2, ["Em", "C", "G", "D", "Am", "B"], 0.026, 0.030, 0.050, grow=1.7, seed=20); part(T["z_right"], E["z_right"] + .2, ["C", "D", "G"], 0.028, 0.032, 0.040, grow=1.2, seed=21)
part(T["z_look"], E["z_look"] - .8, ["C", "G", "D"], 0.026, 0.036, seed=22); strings((40, 47, 56, 64, 68), E["z_look"] - .9, dur - E["z_look"] + .7, 0.036, 1100); piano(68, E["z_look"] + .10, 0.050); piano(71, E["z_look"] + .7, 0.042); piano(76, E["z_look"] + 1.3, 0.036)      # home: E major, answered
n = n_(3.2); ir = np.stack([lpf(rng.standard_normal(n), 3000) * np.exp(-np.arange(n) / SR * 2.1) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); M += 0.40 * np.stack([fftconvolve(MW[c_], ir[c_])[:N] for c_ in (0, 1)])
def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1); w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
wr("extra.wav", out); wr("music.wav", M); print("extra", round(db(out), 1), "dB peak", round(np.abs(out).max(), 2), "| music", round(db(M), 1), "dB peak", round(np.abs(M).max(), 2), "|", round(N / SR, 1), "s")
