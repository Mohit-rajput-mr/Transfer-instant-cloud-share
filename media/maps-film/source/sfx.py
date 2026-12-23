# Sound design + music for the Google Maps traffic film, synthesized here (no samples), timed from the voice (vo/lines.json,
# vo/words.json) the same way maps.py times the picture. A line re-voiced later keeps the effects where the picture has them
# (vo/lock_*.json, written by kit/revoice.py). Works for both cuts: a line the short leaves out simply has no sound.
# Writes extra.wav (effects) and music.wav (a driving, curious pulse), 48 kHz stereo, for kit/synth.py.
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
d_ = json.load(open(LK("lines"))); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
WD = json.load(open(LK("words"))) if os.path.exists("vo/words.json") else {}
MISS = []; DIGITS = {"twenty": ("22", "20"), "ninety": ("97",)}
def W(k, word, n=0):
    if k not in T: return None
    hits = [w for w in WD.get(k, []) if w[0].lower().strip(",.?!:;").startswith((word.lower(), *DIGITS.get(word, ())))]
    if len(hits) > n: return T[k] + hits[n][1]
    MISS.append((k, word)); return None
def WS(k, words):
    """Every time one of `words` is said in line k (in order)."""
    if k not in T: return []
    return [T[k] + w[1] for w in WD.get(k, []) if w[0].lower().strip(",.?!:;") in words]
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(47)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
norm = lambda a: a / (np.abs(a).max() + 1e-9)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    if t0 is None: return
    b = out if buf is None else buf
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
def dec(d, k): return np.exp(-np.arange(int(d * SR)) / SR * k)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
tone = lambda f, d: np.sin(2 * np.pi * f * np.arange(int(d * SR)) / SR)
sweep = lambda f0, f1, d: np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, int(d * SR))) / SR)
tt = np.arange(N) / SR
def win(a, b, fade=0.3):
    w = np.zeros(N)
    if a is None or b is None: return w
    w[max(0, int(a * SR)):min(N, int(b * SR))] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)
def bed(lo, hi, g, mask):
    x = norm(bp(rng.standard_normal(N), lo, hi)) * mask * g
    put(x, 0, 1.0, -0.15); put(np.roll(x, 7000), 0, 1.0, 0.15)
def hum(fs, g, mask, pan=0.0):
    s = sum(a * np.sin(2 * np.pi * f * tt) for f, a in fs); put(s * mask * g, 0, 1.0, pan)
def whoosh(t0, d=1.0, g=0.12): put(noise(d, 200, 5000) * np.linspace(0, 1, int(d * SR)) ** 2 * env(int(d * SR), 0.05, 0.2), t0 - d * 0.8, g)
def blip(f, t0, g, pan=0.0, d=0.06): put(tone(f, d) * dec(d, 60), t0, g, pan)
def click(t0, g=0.12, pan=0.0): put(noise(0.025, 1500, 9000) * dec(0.025, 160) + 0.5 * tone(140, 0.025) * dec(0.025, 120), t0, g, pan)
def ding(t0, g=0.05): put(sum(tone(f, 1.4) * dec(1.4, 3 + i) for i, f in enumerate((1046.5, 1568, 2093))), t0, g)
def chord(t0, fs, d, g): put(sum(tone(f, d) for f in fs) * env(int(d * SR), 0.3, 0.5), t0, g)
def ping(f, t0, g, pan=0.0, d=0.5): put((tone(f, d) + 0.3 * tone(f * 2.01, d)) * dec(d, 9), t0, g, pan)
def tap(t0, g=0.05): put(noise(0.012, 2500, 9000) * dec(0.012, 300) + 0.4 * tone(900, 0.012) * dec(0.012, 250), t0, g)


def at(k, word, n=0, off=0.0):
    t = W(k, word, n); return None if t is None else t + off
def sfx(f, t0, *a, **k):
    if t0 is not None: f(t0, *a, **k)
def thud(t0, g=0.3): put(lpf(noise(1.2, 30, 400), 180) * dec(1.2, 3.5) + tone(52, 1.2) * dec(1.2, 3.0), t0, g)
def pop(t0, g=0.05, pan=0.0, f=520): put(sweep(f, f * 1.9, 0.09) * dec(0.09, 22) + 0.5 * noise(0.09, 1500, 7000) * dec(0.09, 90), t0, g, pan)
def horn(t0, g, pan, f=392.0, d=0.45):   # a far car horn: two reeds, softened by distance
    n = int(d * SR); s = sum(np.sign(tone(f * r, d)) * 0.5 for r in (1.0, 1.26)); put(lpf(s, 1100) * env(n, 0.08, 0.25), t0, g, pan)
def passby(t0, d, g, p0=-0.8, p1=0.8):   # a car going past: tyre hiss that swells and crosses the picture
    n = int(d * SR); x = np.linspace(-1, 1, n); s = (lpf(noise(d, 60, 5000), 2200) + 0.6 * lpf(noise(d, 40, 300), 200)) * np.exp(-(x / 0.33) ** 2); p = p0 + (p1 - p0) * (x + 1) / 2; i = int(t0 * SR)
    if i < 0 or i >= N: return
    m = min(n, N - i); out[0, i:i + m] += (s * np.sqrt(0.5 * (1 - p)) * g)[:m]; out[1, i:i + m] += (s * np.sqrt(0.5 * (1 + p)) * g)[:m]
def street(k, g):   # tyres on asphalt, a low engine wash and passing cars for the whole line
    if k not in T: return
    a, b = T[k] - 0.1, E[k] + 0.15; m = win(a, b, 0.35); bed(60, 420, g, m); bed(500, 3200, g * 0.22, m)
    for t0 in np.arange(a + 0.3, b - 1.2, 1.7): passby(t0 + rng.uniform(0, 0.8), rng.uniform(1.1, 1.9), g * 0.9, *((-0.9, 0.9) if rng.random() < 0.5 else (0.9, -0.9)))

# ---- the trailer: a deep hit on the opening frame, a whoosh and a tick on every cut (same steps as maps.py s_intro)
thud(0.0, 0.35); put(sweep(400, 2200, 1.1) * env(int(1.1 * SR), 0.4, 0.4), 0.1, 0.014)
NC = 7 + ("a_scale" in T); step = (T["q_hook"] - 1.25) / NC
for i in range(NC): c = 1.25 + i * step; whoosh(c, 0.42, 0.09); put(lpf(noise(0.25, 40, 600), 300) * dec(0.25, 14), c, 0.12)
# ---- every new chapter: one soft whoosh under the change of picture
for k in T:
    if k not in ("t_intro", "q_wrong"): whoosh(T[k] - 0.04, 0.8, 0.055)
# ---- the room: typing, the answer
a, b = at("q_hook", "type"), at("q_hook", "address", 0, 0.5)
if a:
    m = win(T["q_hook"], E["q_hook"]); bed(80, 500, 0.012, m)
    for t0 in np.linspace(a, b, 18): tap(t0 + rng.uniform(-0.01, 0.01), 0.045)
    sfx(ding, at("q_hook", "twenty"), 0.05); put(sweep(300, 900, 0.7) * env(int(0.7 * SR), 0.3, 0.4), at("q_hook", "map"), 0.012)
    sfx(lambda t0: put(sweep(180, 620, 1.4) * env(int(1.4 * SR), 0.5, 0.3), t0, 0.014), at("q_hook", "how"))
# ---- the streets: phones wake up one after another
street("a_phones", 0.040)
if "a_phones" in T:
    for i, t0 in enumerate(np.linspace(at("a_phones", "phones") or T["a_phones"], at("a_phones", "speed") or E["a_phones"], 14)): ping(880 * 2 ** ((0, 3, 5, 7, 10)[i % 5] / 12), t0, 0.012, rng.uniform(-0.7, 0.7), 0.35)
    t1 = at("a_phones", "millions") or E["a_phones"] - 2
    for t0 in np.sort(rng.uniform(t1, t1 + 1.6, 60)): blip(rng.choice((1318.5, 1568, 1760, 2093)), t0, 0.006, rng.uniform(-0.8, 0.8), 0.05)
# ---- the colours: a bright, a warmer and a heavy note
for k in ("a_colors",):
    if k in T:
        m = win(T[k], E[k]); bed(60, 400, 0.022, m)
        for w, fs in (("green", (659.25, 830.6, 987.8)), ("orange", (523.25, 622.25, 784)), ("red", (220, 233.1, 329.6))): sfx(lambda t0, fs=fs: chord(t0, fs, 1.3, 0.011), at(k, w))
        sfx(lambda t0: put(tone(55, 1.6) * env(int(1.6 * SR), 0.2, 0.5), t0, 0.09), at(k, "darker"))
# ---- twenty minutes later: the clock runs and the road jams
if "q_future" in T:
    a = at("q_future", "twenty") or T["q_future"] + 1.8; m = win(T["q_future"], E["q_future"]); bed(60, 420, 0.03, m)
    for t0 in np.arange(a, E["q_future"] - 0.2, 0.13): click(t0, 0.022, rng.uniform(-0.3, 0.3))
    sfx(lambda t0: put(sweep(420, 150, 0.9) * env(int(0.9 * SR), 0.1, 0.5), t0, 0.04), at("q_future", "totally", 0, -0.2))
# ---- the freeway through the day: free at six, a crawl by the afternoon
street("a_history", 0.045)
if "a_history" in T:
    for t0 in np.arange(T["a_history"] + 0.6, E["a_history"] - 0.6, 0.42): click(t0, 0.014)
    t1 = at("a_history", "late") or E["a_history"] - 1.5
    for i, dt in enumerate((0.05, 0.55, 0.8)): horn(t1 + dt, 0.010, (-0.6, 0.5, 0.1)[i], (370, 440, 349)[i], (0.5, 0.18, 0.4)[i])
# ---- past + present = future: three layers slide in
for w, f in (("past", 392), ("present", 523.25), ("future", 784)): sfx(lambda t0, f=f: (whoosh(t0 + 0.25, 0.5, 0.06), chord(t0 + 0.1, (f, f * 1.5), 1.4, 0.011)), at("a_mix", w))
# ---- the AI at night: chains click together, the web lights up, a jam travels along it
if "a_super" in T:
    m = win(T["a_super"], E["a_gnn"]); hum(((110, 0.4), (165, 0.25), (220, 0.15)), 0.006, m * (0.6 + 0.4 * np.sin(2 * np.pi * tt * 0.3)))
    t1 = at("a_super", "cut") or T["a_super"] + 2.5
    for i in range(16): click(t1 + 0.09 * i, 0.05, rng.uniform(-0.7, 0.7)); blip(587.3 * 2 ** ((0, 2, 4, 7, 9)[i % 5] / 12), t1 + 0.09 * i, 0.012, rng.uniform(-0.7, 0.7), 0.09)
if "a_gnn" in T:
    t1 = at("a_gnn", "web") or T["a_gnn"] + 2
    for i in range(22): ping(1046.5 * 2 ** (rng.choice((0, 3, 5, 7, 10, 12)) / 12), t1 - 0.6 + 0.07 * i, 0.007, rng.uniform(-0.8, 0.8), 0.4)
    t2 = at("a_gnn", "jam") or t1 + 1
    for i in range(12): put(tone(196 * 0.97 ** i, 0.22) * dec(0.22, 12), t2 + 0.3 * i, 0.035 * 0.95 ** i, (-0.4, 0.4)[i % 2])
# ---- ninety-seven of a hundred cars tick in; the globe answers city by city
if "a_50" in T:
    t1 = at("a_50", "ninety") or T["a_50"] + 2.5
    for i in range(50): blip(880 + 9 * i, t1 + 0.026 * i, 0.010, -0.6 + 0.024 * i, 0.04)
    sfx(ding, t1 + 1.35, 0.04); hum(((82.4, 0.5), (123.5, 0.3), (246.9, 0.12)), 0.012, win(at("a_50", "new") or E["a_50"], E["a_50"]))
    for w in ("sydney", "tokyo", "berlin"): sfx(lambda t0: ping(1318.5, t0, 0.028, 0.2, 0.9), at("a_50", w))
# ---- before phones: cars over the road sensors, each a soft electric tick; then the small streets light up one by one
street("b_sensors", 0.034)
if "b_sensors" in T:
    t9 = at("b_sensors", "2009") or T["b_sensors"] + 0.68 * (E["b_sensors"] - T["b_sensors"]); tl = at("b_sensors", "lit") or E["b_sensors"] - 1
    for i, t0 in enumerate(np.arange(T["b_sensors"] + 0.5, t9 - 0.6, 0.62)): ping(587.3 * 2 ** ((0, 7, 3, 10)[i % 4] / 12), t0 + rng.uniform(-0.12, 0.12), 0.016, (-0.4, 0.4, 0.0)[i % 3], 0.3)
    for t0 in np.sort(rng.uniform(tl - 0.8, tl + 0.5, 46)): blip(rng.choice((1046.5, 1318.5, 1568, 1760)), t0, 0.007, rng.uniform(-0.8, 0.8), 0.06)
# ---- the handcart: two steps a metre and a half, wooden wheels on asphalt, then ninety-nine cars that are not there, then red
if "b_cart" in T:
    a, b = T["b_cart"], E["b_cart"]; m = win(a, b, 0.4); bed(80, 420, 0.012, m); n1 = at("b_cart", "99", 1) or a + 0.72 * (b - a); rd = at("b_cart", "red") or b - 0.6; near_ = win(a, n1 + 0.6, 0.5)
    rr = norm(bp(rng.standard_normal(N), 120, 900)) * (0.55 + 0.45 * np.abs(np.sin(2 * np.pi * 0.79 * tt)) ** 3) * near_; put(rr, 0, 0.020, 0.1)
    for i, t0 in enumerate(np.arange(a + 0.25, n1 + 0.6, 0.57)): put(lpf(noise(0.09, 90, 2600), 1500) * dec(0.09, 48), t0, 0.055, (-0.12, 0.12)[i % 2]); put(noise(0.05, 700, 3000) * dec(0.05, 90), t0 + 0.23, 0.012, 0.15)
    for i in range(33): blip(660 + 14 * i, n1 - 0.3 + 0.066 * i, 0.009, -0.7 + 0.042 * i, 0.05)
    put(sweep(420, 120, 1.0) * env(int(1.0 * SR), 0.1, 0.5), rd - 0.25, 0.05); chord(rd - 0.1, (220, 233.1, 329.6), 1.2, 0.012)
# ---- the fuel saver: one way strains uphill, the other hums along; then a field of silent cars
if "b_eco" in T:
    a = T["b_eco"]; bed(60, 420, 0.018, win(a, E["b_eco"])); put(sweep(150, 330, 1.5) * env(int(1.5 * SR), 0.3, 0.3), a + 0.2, 0.020, -0.3); sfx(lambda t0: (put(sweep(300, 520, 1.6) * env(int(1.6 * SR), 0.3, 0.4), t0 - 1.1, 0.020, 0.3), chord(t0, (523.25, 659.25, 784), 1.5, 0.011)), at("b_eco", "hills")); sfx(lambda t0: (whoosh(t0 - 1.0, 0.9, 0.09), ding(t0, 0.035)), at("b_eco", "half"))
# ---- the traffic lights: a waiting street, then relays click green one after another and the engines pull away
street("b_light", 0.026)
if "b_light" in T:
    sfx(lambda t0: chord(t0, (392, 493.9, 587.3), 1.4, 0.010), at("b_light", "green")); tr = at("b_light", "retime") or at("b_light", "re-time") or T["b_light"] + 0.58 * (E["b_light"] - T["b_light"])
    for i in range(10): click(tr - 0.1 + 0.32 * i, 0.06, -0.3 + 0.06 * i); ping(659.25 * 2 ** ((0, 2, 4, 7, 9, 12, 14, 16, 19, 21)[i] / 12), tr - 0.08 + 0.32 * i, 0.020, -0.3 + 0.06 * i, 0.5)
    m = win(tr + 0.2, E["b_light"], 0.8); bed(50, 260, 0.045, m); sfx(ding, at("b_light", "30%") or at("b_light", "30") or at("b_light", "thirty"), 0.045)
# ---- the route: one jams, the other draws itself, three signs
if "a_route" in T:
    sfx(lambda t0: put(sweep(360, 140, 0.9) * env(int(0.9 * SR), 0.1, 0.5), t0, 0.04), at("a_route", "clog", 0, -0.2)); sfx(lambda t0: put(sweep(300, 1100, 1.4) * env(int(1.4 * SR), 0.3, 0.4), t0, 0.022), at("a_route", "quieter", 0, -0.5))
    for w, f in (("highway", 620), ("small", 420), ("gravel", 380)): sfx(lambda t0, f=f: pop(t0, 0.06, 0.0, f), at("a_route", w))
# ---- reports from the road: a pin for each, idling engines behind
street("a_reports", 0.026)
for i, w in enumerate(("crash", "construction", "stalled", "closed")): sfx(lambda t0, i=i: (pop(t0, 0.07, (-0.3, 0.1, 0.3, 0.0)[i], 480 + 60 * i), ping(740, t0 + 0.05, 0.02)), at("a_reports", w))
for i, w in enumerate(("limits", "tolls", "roads")): sfx(lambda t0: pop(t0, 0.055), at("a_reports", w))
# ---- 2020: the city goes quiet
if "a_covid" in T:
    m = win(T["a_covid"], E["a_covid"], 0.5) * np.clip(1.4 - (tt - T["a_covid"]) / 2.2, 0.12, 1); bed(60, 700, 0.05, m); sfx(lambda t0: put(sweep(520, 90, 2.2) * env(int(2.2 * SR), 0.1, 0.5), t0, 0.03), at("a_covid", "lockdowns"))
    t1 = at("a_covid", "last") or E["a_covid"] - 3
    for i in range(4): ping((659.25, 784, 987.8, 1318.5)[i], t1 + 0.16 * i, 0.028, -0.3 + 0.2 * i, 0.6)
# ---- the whole planet
if "a_scale" in T: hum(((65.4, 0.5), (98, 0.35), (196, 0.15), (392, 0.05)), 0.016, win(T["a_scale"], E["a_scale"], 0.8)); sfx(lambda t0: thud(t0, 0.16), at("a_scale", "billion"))
# ---- why it is sometimes wrong: brakes, the hit, silence of a jam, then the warning travels back
if "a_wrong" in T:
    street("a_wrong", 0.03); t1 = at("a_wrong", "happens", 0, 0.15) or T["a_wrong"] + 0.3 * (E["a_wrong"] - T["a_wrong"])   # the frame the cars touch (maps.py s_crash); n = int(0.8 * SR); sq = bp(noise(0.8, 700, 3200), 900, 2600) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 47 * np.arange(n) / SR))) + 0.35 * sweep(1500, 1050, 0.8); put(sq * env(n, 0.15, 0.1), t1 - 0.75, 0.035, 0.1)
    thud(t1 + 0.02, 0.4); put(noise(0.5, 900, 9000) * dec(0.5, 11), t1 + 0.02, 0.12, 0.1)
    for i in range(10): put(noise(0.05, 2500, 9500) * dec(0.05, 90), t1 + 0.2 + rng.uniform(0, 0.7), 0.03, rng.uniform(-0.5, 0.5))
    for i, dt in enumerate((1.6, 2.3, 2.6, 3.4)): horn(t1 + dt, 0.012, (-0.6, 0.5, 0.1, -0.2)[i], (370, 440, 349, 415)[i], (0.6, 0.2, 0.4, 0.7)[i])
    t2 = at("a_wrong", "updates") or E["a_wrong"] - 2
    for i in range(6): ping(784 * 2 ** ((0, 4, 7)[i % 3] / 12), t2 + 0.18 * i, 0.018, -0.7 + 0.28 * i, 0.4)
# ---- the end: everything comes together under the name
if "a_end" in T:
    for w, f in (("millions", 523.25), ("years", 659.25), ("web", 784)): sfx(lambda t0, f=f: chord(t0, (f, f * 1.5), 1.6, 0.011), at("a_end", w))
    to = at("a_end", "orbi") or E["a_end"] - 2.55; thud(to - 0.05, 0.2); chord(to, (196, 293.7, 392, 493.9, 587.3), 4.5, 0.013)

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music: a night-drive pulse, 108 bpm (Em - C - G - D): eighth-note bass, a plucked figure, soft drums; it thins out for
# the questions, turns darker for "why is it wrong" and opens up for the end
M = np.zeros((2, N)); nt = lambda m: 440 * 2 ** ((m - 69) / 12); BT = 60 / 108; BAR = 4 * BT; CH = [(52, 55, 59), (48, 52, 55), (55, 59, 62), (50, 54, 57)]
def pad(f, d, g):
    n = int(d * SR); x = np.arange(n) / SR; s = sum(a * (np.sin(2 * np.pi * f * h * x * 1.0028) + np.sin(2 * np.pi * f * h * x * 0.9972)) for h, a in ((1, 1), (2, 0.35), (3, 0.14), (4, 0.06))); return lpf(s, 1500) * env(n, 0.25, 0.35) * g
def bass(f, d=0.24): x = np.arange(int(d * SR)) / SR; return lpf(sum(np.sin(2 * np.pi * f * h * x) / h for h in (1, 2, 3, 4)), 500) * dec(d, 9)
def pluck(f): return (tone(f, 0.3) + 0.35 * tone(2 * f, 0.3) + 0.12 * tone(3 * f, 0.3)) * dec(0.3, 13)
kick = lpf(sweep(120, 42, 0.28) * dec(0.28, 13), 260); hat = noise(0.05, 6000, 14000) * dec(0.05, 90); clap = noise(0.16, 900, 5000) * dec(0.16, 26)
quiet = [(T[k] - 0.1, E[k]) for k in ("q_wrong", "a_covid") if k in T]; full = T.get("a_end", dur); PL = (0, 2, 1, 2, 0, 1, 2, 1)
i = 0; t0 = 0.0
while t0 < dur - 0.5:
    c = CH[i % 4]; q = any(a <= t0 + BAR / 2 < b for a, b in quiet); lift = t0 >= full - BAR
    for m in c: put(pad(nt(m), BAR + 0.8, 0.026), t0, 1.0, rng.uniform(-0.4, 0.4), M)
    if not q:
        for s in range(8):
            put(bass(nt(c[0] - 12)), t0 + s * BT / 2, 0.05 if s % 2 == 0 else 0.032, 0.0, M); put(pluck(nt(c[PL[s]] + (24 if lift and s % 2 else 12))), t0 + s * BT / 2, 0.017 * (1.25 if s == 0 else 1), (-0.35 if s % 2 else 0.35), M); put(hat, t0 + s * BT / 2 + BT / 4, 0.0055, 0.25, M)
        for s in range(4): put(kick, t0 + s * BT, 0.085, 0.0, M)
        for s in (1, 3): put(clap, t0 + s * BT, 0.012, -0.1, M)
    t0 += BAR; i += 1
wr("extra.wav", out); wr("music.wav", M); print("extra.wav music.wav", round(N / SR, 1), "words not heard:", MISS)
