# Sound design + music for the flamingo film, synthesized here (no samples) except the crowd voices (vo/crowd, our own
# Chatterbox takes). Timed from vo/lines.json + vo/words.json, the same way flamingo.py times the picture.
# Act 1 (lagoon facts): a light plucked tune, water, distant flock. The gulp, then the transformation (swell + pop).
# Act 3 (bomb): the tune stops, low drone, wind over SF, a falling whistle, then the park: every person screaming,
# feet, then a white flash, 0.25 s of nothing, the blast, a ringing ear, then calm at the end card.
import json, os, wave, glob
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
d_ = json.load(open("vo/lines.json")); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
WD = json.load(open("vo/words.json")) if os.path.exists("vo/words.json") else {}
def W(k, word, n=0, frac=0.5):
    hits = [w for w in WD.get(k, []) if w[0].lower().strip(",.?!:;'").startswith(word.lower())]
    return T[k] + hits[n][1] if len(hits) > n else T[k] + frac * (E[k] - T[k])
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); mus = np.zeros((2, N)); rng = np.random.default_rng(7)
def sos(kind, f): return butter(2, f, kind, fs=SR, output="sos")
bp = lambda x, lo, hi: sosfilt(sos("bandpass", [lo, hi]), x)
lpf = lambda x, fc: sosfilt(sos("lowpass", fc), x)
hpf = lambda x, fc: sosfilt(sos("highpass", fc), x)
norm = lambda a: a / (np.abs(a).max() + 1e-9)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    b = out if buf is None else buf; i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def ar(n, a, r):
    e = np.ones(n); ka = max(1, int(a * SR)); kr = max(1, int(r * SR)); ka = min(ka, n); kr = min(kr, n)
    e[:ka] = np.linspace(0, 1, ka); e[-kr:] *= np.linspace(1, 0, kr); return e
def dec(d, k): return np.exp(-np.arange(int(d * SR)) / SR * k)
def noise(d): return rng.standard_normal(int(d * SR))
tt = lambda d: np.arange(int(d * SR)) / SR
def span_env(t0, t1, fi, fo):
    e = np.zeros(N); a = int(t0 * SR); b = min(N, int(t1 * SR)); n = b - a
    if n > 0: e[a:b] = ar(n, fi, fo)
    return e

# ---------------- timing (mirrors flamingo.py) ----------------
t_tr = W("tsar", "tsar", 0, 0.45); t_lift = T["run"] + 1.15; t_flight = t_lift; t_ev = W("run", "every", 0, 0.55); t_drop = t_lift + 0.55
t_boom = E["run"] + 0.6; t_end = T["end"]; t_mini = T["bomb"] + 1.25

# ---------------- building blocks ----------------
def whoosh(d=0.35, up=True):
    x = noise(d); f = np.linspace(400, 3500, len(x)) if up else np.linspace(3500, 400, len(x))
    y = np.zeros_like(x); seg = 2400
    for i in range(0, len(x), seg): y[i:i + seg] = bp(x[i:i + seg + 0], max(100, f[i] * 0.6), f[i] * 1.4)[: len(x[i:i + seg])]
    return y * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2
def hit(g=1.0):
    x = lpf(noise(1.2), 180) * dec(1.2, 5) * 4 + np.sin(2 * np.pi * 52 * tt(1.2)) * dec(1.2, 4)
    return norm(x) * g
def gulp():
    d = 0.5; t = tt(d); f = 180 * np.exp(-t * 3)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * dec(d, 7) + 0.4 * lpf(noise(d), 300) * dec(d, 12)
    b = np.sin(2 * np.pi * np.cumsum(420 + 600 * t) / SR) * np.exp(-((t - 0.28) / 0.03) ** 2) * 0.5   # the bubble pop
    return norm(x + b)
def pluck(f, d=1.6):
    n = int(d * SR); p = int(SR / f); buf = rng.uniform(-1, 1, p); y = np.zeros(n)
    for i in range(n): y[i] = buf[i % p]; buf[i % p] = 0.996 * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return lpf(y, 4000)
def honk(f0=520, d=0.35):
    t = tt(d); ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.08 * np.sin(2 * np.pi * 6 * t))) / SR
    s = sum(np.sin(k * ph) / k for k in range(1, 12))
    return bp(s, 500, 2600) * ar(len(t), 0.02, 0.12)
def scream(d, f0):
    t = tt(d); ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.05 * np.sin(2 * np.pi * rng.uniform(5, 8) * t) + 0.3 * t / d * rng.uniform(-1, 1))) / SR
    s = sum(np.sin(k * ph) * np.exp(-k * 0.25) for k in range(1, 18)) + 0.4 * noise(d)
    s = bp(s, 700, 1300) * 1.0 + bp(s, 2300, 3300) * 0.6
    return norm(s) * ar(len(t), 0.05, 0.3)

# ---------------- the yard: breeze, songbirds, a far lawn sprinkler (hook, q, bomb, tsar, end) ----------------
yd = np.zeros(N); w = lpf(noise(dur + 1), 700)[:N]; w *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.17 * np.arange(N) / SR) ** 2
for a_, b_ in [(0.0, T["grey"]), (T["bomb"], t_lift + 0.3), (t_end, dur)]: yd += w * span_env(a_, b_, 0.3, 0.3)
out[0] += yd * 0.04; out[1] += np.roll(yd, 700) * 0.04
def chirp(f0):
    d = rng.uniform(0.06, 0.12); t = tt(d); f = f0 * (1 + 0.35 * np.sin(np.pi * t / d)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * ar(len(t), 0.01, 0.04)
for a_, b_ in [(0.0, T["grey"] - 0.3), (T["bomb"], T["run"]), (t_end, dur - 0.5)]:
    for k in range(int((b_ - a_) * 2.2)):
        t0 = rng.uniform(a_, b_); f0 = rng.uniform(2600, 4800)
        for j in range(rng.integers(2, 5)): put(chirp(f0), t0 + j * 0.13, 0.025, rng.uniform(-0.8, 0.8))
# hook: she pecks the heap: a soft crunch + a juicy pop per beakful
for k in range(4):
    tk = 0.95 + k * 0.33 + 0.16
    put(bp(noise(0.07), 900, 5000) * dec(0.07, 60), tk, 0.22, -0.1)
    put(np.sin(2 * np.pi * np.cumsum(np.linspace(900, 300, int(0.05 * SR))) / SR) * dec(0.05, 70), tk + 0.03, 0.18, -0.1)
# q: three gulps on "gulp, gulp, gulp", then a rising blue shimmer from her stomach out
tx = 0.95 + 4 * 0.33 + 0.05
for i in range(3): put(gulp(), tx + 0.05 + 0.18 * i + 0.1, 0.3)
tb = W("hook", "blue", 1, 0.85) - 0.05; d = 1.3
put(sum(np.sin(2 * np.pi * f * tt(d)) for f in (660, 990, 1320, 1980)) * ar(int(d * SR), 0.5, 0.6) + 0.2 * bp(noise(d), 3000, 9000) * ar(int(d * SR), 0.6, 0.5), tb - 0.2, 0.05)
put(whoosh(0.5), tb - 0.35, 0.12)
# the stage (grey, food): a soft airy pad instead of the yard; whoosh into it
d = T["bomb"] - T["grey"]; pad = sum(np.sin(2 * np.pi * f * tt(d) + p) for f, p in ((220, 0), (277.2, 1), (329.6, 2))) * ar(int(d * SR), 0.5, 0.4)
put(lpf(pad, 1200), T["grey"], 0.03); put(whoosh(0.4), T["grey"] - 0.25, 0.2)
# egg: it rocks (taps), the crack runs round it, the cap pops off, a peep
t_c0 = T["grey"] + 0.05; t_pop = W("grey", "hatch", 0, 0.6) - 0.1
for k in np.arange(t_c0, t_pop - 0.1, 0.11): put(bp(noise(0.03), 2000, 8000) * dec(0.03, 120), k + rng.uniform(0, 0.03), 0.12, 0.2)
put(bp(noise(0.2), 1500, 7000) * dec(0.2, 30), t_pop, 0.35); put(lpf(noise(0.15), 1200) * dec(0.15, 30), t_pop + 0.5, 0.12)
for i in range(3): put(np.sin(2 * np.pi * np.cumsum(np.linspace(3400, 4300, int(0.09 * SR))) / SR) * ar(int(0.09 * SR), 0.01, 0.04), t_pop + 0.45 + i * 0.22, 0.09, 0.2)
# food: three shrimp zip into her beak (snap each), shrimp sliding down, the stomach glows (sparkle), the feather POOF
for k in range(3):
    tk = T["food"] + 0.05 + 0.3 * k; put(whoosh(0.35), tk, 0.1, -0.5 + 0.5 * k); put(bp(noise(0.04), 1200, 6000) * dec(0.04, 90), tk + 0.42, 0.3)
t_ca = W("food", "carot", 0, 0.85)
put(sum(np.sin(2 * np.pi * f * tt(1.0)) for f in (1047, 1319, 1568, 2093)) * ar(int(SR), 0.02, 0.9) * dec(1.0, 2.5), t_ca - 0.1, 0.05)
put(bp(noise(0.5), 400, 5000) * dec(0.5, 9), t_ca + 0.25, 0.3); put(hit(0.5), t_ca + 0.25, 0.25)
# bomb: a heavy metal clunk as she picks it up, then the gulp (low and slow)
put(bp(noise(0.08), 300, 3000) * dec(0.08, 50) + 0.5 * np.sin(2 * np.pi * 180 * tt(0.08)) * dec(0.08, 40), t_mini - 0.1, 0.25)
g_ = gulp(); put(resample_poly(g_, 4, 3), t_mini + 0.05, 0.45)
# ---------------- bomb / Tsar: the tune is gone, a sub drone, a rumble with the shake ----------------
d = t_flight - T["bomb"] + 0.5; dr = (np.sin(2 * np.pi * 41 * tt(d)) + 0.5 * np.sin(2 * np.pi * 61.5 * tt(d))) * ar(int(d * SR), 1.2, 0.4)
put(dr, T["bomb"], 0.12)
d = t_flight - T["tsar"]; put(lpf(noise(d), 120) * ar(int(d * SR), 0.05, 0.3), T["tsar"], 0.5)
# the transformation: a rising swell with a trembling buzz, then a pop + hit as the bomb bursts out on "TSAR"
d = t_tr - T["tsar"] + 0.1; tm_ = tt(d); sw_ = np.sin(2 * np.pi * np.cumsum(120 + 900 * (tm_ / d) ** 2) / SR) * (1 + 0.5 * np.sin(2 * np.pi * 38 * tm_))
put(sw_ * ar(len(tm_), 0.6 * d, 0.02) + 0.3 * bp(noise(d), 1500, 7000) * (tm_ / d) ** 2, T["tsar"], 0.12)
put(hit(1.0), t_tr, 0.7); put(bp(noise(0.3), 300, 3000) * dec(0.3, 14), t_tr, 0.3)
# lift-off: a rocket roar under her, the helmet whooshes away
d = t_ev - t_lift + 0.4; put(lpf(noise(d), 400) * ar(int(d * SR), 0.05, 0.5) * 2 + bp(noise(d), 600, 3000) * ar(int(d * SR), 0.05, 0.5) * 0.4, t_lift + 0.1, 0.35); put(whoosh(0.45, False), t_lift + 0.35, 0.15)
# flight: wind + wing beats
d = t_ev - t_flight; ww = bp(noise(d), 200, 1800) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * tt(d))) * ar(int(d * SR), 0.2, 0.2); put(ww, t_flight, 0.12)
for k in np.arange(t_flight, t_ev, 0.42): put(lpf(noise(0.12), 500) * dec(0.12, 30), k, 0.15)
# the drop: plop, then a falling whistle into the park scene
put(lpf(noise(0.15), 400) * dec(0.15, 25), t_drop, 0.4)
d = t_boom - t_drop; wh = np.sin(2 * np.pi * np.cumsum(np.linspace(2200, 500, int(d * SR))) / SR) * ar(int(d * SR), 0.5, 0.02)
put(wh, t_drop + 0.2, 0.05)

# ---------------- park: every person, their own voice, running ----------------
crowd = json.load(open("vo/crowd/crowd.json")) if os.path.exists("vo/crowd/crowd.json") else []
start = t_ev - 0.6; cb = np.zeros((2, N))
for i, c in enumerate(crowd):
    y, sr = sf.read(c["f"]); y = resample_poly(y, SR, sr)
    t0 = start + (i * 0.27) % 3.2 + rng.uniform(0, 0.15)
    if t0 > t_boom - 0.2: continue
    y = y[: int((t_boom - t0) * SR)]
    put(y, t0, rng.uniform(0.18, 0.32), rng.uniform(-0.8, 0.8), cb)
for k in range(40):   # the far crowd: many more screams
    t0 = rng.uniform(start, t_boom - 0.3); d = min(rng.uniform(0.5, 1.6), t_boom - t0)
    put(scream(d, rng.uniform(330, 1000)), t0, rng.uniform(0.02, 0.06), rng.uniform(-1, 1), cb)
for k in np.arange(t_ev, t_boom, 0.09):   # running feet on grass
    put(lpf(noise(0.06), 700) * dec(0.06, 60), k + rng.uniform(0, 0.05), 0.08, rng.uniform(-0.6, 0.6))

# the narrator rides on top: crowd ducked while he shouts, then it swells for the last half second before the flash
dk = np.ones(N); a_, b_ = int(T["run"] * SR), int(E["run"] * SR); dk[a_:b_] = 0.35; dk = np.convolve(dk, np.ones(4800) / 4800, "same")
out += cb * dk
# hard cut to silence at the flash, then the blast
cut = int((t_boom + 0.08) * SR); out[:, cut:] = 0
t_bl = t_boom + 0.35
d = 7.0; bl = lpf(noise(d), 90) * 3 * dec(d, 0.6) + np.sin(2 * np.pi * np.cumsum(38 * np.exp(-tt(d) * 0.4)) / SR) * dec(d, 0.8) * 2
bl += bp(noise(d), 200, 2500) * dec(d, 3)   # the crackle
put(norm(bl) * ar(len(bl), 0.01, 2.5), t_bl, 0.9)
d = t_end - t_bl; put(np.sin(2 * np.pi * 3800 * tt(d)) * ar(int(d * SR), 0.4, 1.5) * dec(d, 0.5), t_bl, 0.015)   # ringing ears
for k in range(6):   # a few people still screaming after the blast, far
    if crowd:
        c = crowd[rng.integers(len(crowd))]; y, sr = sf.read(c["f"]); y = lpf(resample_poly(y, SR, sr), 2500)
        put(y, t_bl + 1.0 + k * 0.55, 0.06, rng.uniform(-1, 1))

# ---------------- music: a light plucked tune (D major) for acts 1-2 and the end; gone at the bomb ----------------
notes = [62, 66, 69, 74, 69, 66, 64, 67, 71, 74, 71, 67, 62, 66, 69, 73]
bpm = 112; step = 60 / bpm / 2; cache = {}
def mfreq(m): return 440 * 2 ** ((m - 69) / 12)
for a, b in [(0.0, T["bomb"]), (t_end - 0.2, dur)]:
    i = 0; tk = a
    while tk < b - 0.2:
        m = notes[i % len(notes)]
        if m not in cache: cache[m] = pluck(mfreq(m))
        put(cache[m], tk, 0.06, -0.3 + 0.6 * ((i % 4) / 3), mus)
        if i % 4 == 0:
            r = notes[(i // 8 * 4) % len(notes)] - 24
            if r not in cache: cache[r] = pluck(mfreq(r), 2.5)
            put(cache[r], tk, 0.08, 0, mus)
        i += 1; tk += step
mus[:, int(T["bomb"] * SR):int((t_end - 0.2) * SR)] *= 0
def wr(fn, x):
    x = np.clip(x, -1, 1); sf.write(fn, x.T.astype(np.float32), SR, subtype="PCM_16")
pk = max(np.abs(out).max(), 1e-9); wr("extra.wav", out / pk * 0.95); wr("music.wav", mus / (np.abs(mus).max() + 1e-9) * 0.9)
print("extra.wav music.wav", round(dur, 2), "boom", round(t_boom, 2), "crowd", len(crowd))
