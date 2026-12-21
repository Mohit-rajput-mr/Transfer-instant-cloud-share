# Sound design + music for the flamingo film, synthesized here (no samples) except the crowd voices (vo/crowd, our own
# Chatterbox takes). Timed from vo/lines.json + vo/words.json, the same way flamingo.py times the picture.
# Act 1 (lagoon facts): a light plucked tune, water, distant flock. Act 2 (tyres/Chiron): gulps, a W16 rev.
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
KTq = T["q"]; TR = [(1.3, "tsar"), (0.45, "q"), (0.4, "grey"), (0.4, "food"), (0.45, "tyres"), (0.5, "chiron"), (0.4, "bomb"), (0.5, "run"), (0.6, "run")]
sc = (KTq - 0.05) / sum(d for d, _ in TR); cuts = np.cumsum([0] + [d * sc for d, _ in TR])[:-1]
t_egg = T["grey"] + 0.9; t_g4 = [W("tyres", "four", 0, 0.55) - 0.2 + i * 0.55 for i in range(4)]
t_mini = T["tsar"] - 0.75; t_flight = E["tsar"] - 0.55; t_ev = W("run", "every", 0, 0.55); t_drop = W("run", "megat", 0, 0.25) - 0.1
t_boom = E["run"] + 0.6; t_end = T["end"]; t_hp = T["hp"] + 0.3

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

# ---------------- hook: hit on frame 1, a whoosh per cut ----------------
put(hit(0.9), 0.0)
for c in cuts[1:]: put(whoosh(0.3), c - 0.15, 0.25, rng.uniform(-0.5, 0.5))

# ---------------- lagoon: water + a far flock, under every lagoon shot ----------------
lag = np.zeros(N); w = lpf(noise(dur + 1), 900)[:N]; w *= 0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * np.arange(N) / SR) ** 2
for a, b in [(KTq, T["chiron"]), (T["bomb"], T["tsar"]), (t_end, dur)]: lag += w * span_env(a, b, 0.4, 0.4)
lag = lag.copy(); out[0] += lag * 0.05; out[1] += np.roll(lag, 900) * 0.05
for k in range(26):
    tk = rng.uniform(KTq, T["chiron"] - 1)
    if not (T["food"] < tk < T["liver"]): put(honk(rng.uniform(420, 640)), tk, 0.025, rng.uniform(-0.9, 0.9))
# egg: taps, the crack, a peep
for i in range(4): put(lpf(noise(0.05), 2500) * dec(0.05, 90), t_egg - 0.5 + i * 0.13, 0.25, 0.3)
put(bp(noise(0.25), 1500, 6000) * dec(0.25, 25), t_egg + 0.12, 0.35, 0.3)
for i in range(3): put(np.sin(2 * np.pi * np.cumsum(np.linspace(3200, 4200, int(0.09 * SR))) / SR) * ar(int(0.09 * SR), 0.01, 0.04), t_egg + 0.8 + i * 0.25, 0.08, 0.3)
# food: water splash under the shrimp, liver: a rising shimmer
put(bp(noise(0.8), 800, 5000) * dec(0.8, 5), T["food"] + 0.2, 0.08)
sh = sum(np.sin(2 * np.pi * f * tt(2.2)) for f in (880, 1320, 1760, 2640)) * ar(int(2.2 * SR), 1.2, 0.8)
put(sh, T["liver"] + 0.2, 0.025)
# pale: a sad deflating slide
d = 1.4; put(np.sin(2 * np.pi * np.cumsum(np.linspace(520, 180, int(d * SR))) / SR) * ar(int(d * SR), 0.05, 0.4), W("pale", "fade", 0, 0.6) + 0.3, 0.06)
# gulps
for g_ in t_g4: put(gulp(), g_ + 0.15, 0.35)
put(gulp(), t_mini + 0.1, 0.4)

# ---------------- Chiron: a W16 idle with blips, then launch ----------------
def engine(d, rpm, g=1.0):
    t = tt(d); f = 16 / 2 * rpm(t) / 60   # W16, four-stroke: 8 fires per rev
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = sum(np.sin(k * ph + rng.uniform(0, 6)) / k ** 0.8 for k in range(1, 9)) + 0.6 * lpf(noise(d), 600) * (0.5 + 0.5 * np.sin(ph / 2))
    return lpf(s, 3500) * g
idle = lambda t: 900 + 2600 * (np.exp(-((t - 0.9) / 0.25) ** 2) + np.exp(-((t - 2.2) / 0.25) ** 2))
d = t_hp - T["chiron"]; put(norm(engine(d, idle)) * ar(int(d * SR), 0.3, 0.05), T["chiron"], 0.2)
d = T["bomb"] - t_hp
launch = lambda t: 1500 + 4800 * (1 - np.exp(-t * 2.5)) - 1800 * ((t % 1.2) < 0.08) * (t > 1)
put(norm(engine(d, launch)) * ar(int(d * SR), 0.02, 0.4), t_hp, 0.3)
put(bp(noise(d), 200, 2000) * ar(int(d * SR), 0.1, 0.5), t_hp, 0.05)   # tyre roar + dust

# ---------------- bomb / Tsar: the tune is gone, a sub drone, a rumble with the shake ----------------
d = t_flight - T["bomb"] + 0.5; dr = (np.sin(2 * np.pi * 41 * tt(d)) + 0.5 * np.sin(2 * np.pi * 61.5 * tt(d))) * ar(int(d * SR), 1.2, 0.4)
put(dr, T["bomb"], 0.12)
d = t_flight - T["tsar"]; put(lpf(noise(d), 120) * ar(int(d * SR), 0.05, 0.3), T["tsar"], 0.5)
put(hit(1.0), T["tsar"], 0.6)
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
