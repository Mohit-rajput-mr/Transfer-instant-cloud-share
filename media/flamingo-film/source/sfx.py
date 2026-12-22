# Sound design + music for the flamingo film, synthesized here (no samples) except the screams (vo/crowd, our own
# Chatterbox takes; only the wordless ones: owner 2026-12-22, no script after "TSAR FLAMBOMBA!"). Timed from vo/lines.json +
# vo/words.json and the shots' own beats, the same way flamingo.py times the picture.
import json, os, wave, glob
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"   # a line re-voiced later never moves the effects off the picture
d_ = json.load(open(LK("lines"))); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
WD = json.load(open(LK("words"))) if os.path.exists("vo/words.json") else {}
def W(k, word, n=0, frac=0.5):
    hits = [w for w in WD.get(k, []) if w[0].lower().strip(",.?!:;'").startswith(word.lower())]
    return T[k] + hits[n][1] if len(hits) > n else T[k] + frac * (E[k] - T[k])
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); mus = np.zeros((2, N)); crowd = np.zeros((2, N)); rng = np.random.default_rng(7)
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

# ---------------- timing (mirrors flamingo.py: SHOTS, T_EAT, TG/TT/TK) ----------------
EAT = [(1.15, 1.08), (2.23, 1.02), (3.25, 1.00)]; TX, TB, TP = 4.25, 5.86, 6.18; S_GREY, S_FOOD, S_BOMB, S_TSAR, S_LIFT, S_FLY, S_FALL, S_RUN, S_BOOM, S_CLOUD = 7.10, 10.10, 14.85, 20.00, 23.50, 24.45, 25.75, 26.45, 27.65, 29.75
t_pop = W("grey", "hatch", 0, 0.6) - 0.02; TC = [S_FOOD + x for x in (0.42, 0.86, 1.28, 1.68)]; t_fill = W("food", "called", 0, 0.7) - 0.05; t_pink = W("food", "carot", 0, 0.8) + 0.62
TG, TT, TK = 17.05, 17.72, 18.36; TL = TK + 1.18; t_tr = W("tsar", "tsar", 0, 0.4) - 0.03; t_fb = W("tsar", "flamb", 0, 0.6); t_ign = S_LIFT + 0.20; t_drop = S_FLY + 0.52; t_bl = S_BOOM + 0.12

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

def metal(f0, d=0.7, k=7):
    """Struck hollow steel: inharmonic partials that die at their own speeds."""
    t = tt(d); return norm(sum(np.sin(2 * np.pi * f0 * r * t + r) * np.exp(-t * k * (0.6 + 0.35 * i)) / (1 + 0.5 * i) for i, r in enumerate((1, 1.51, 2.26, 2.97, 4.12, 5.43, 6.8))) + 0.5 * bp(noise(d), 1500, 7000) * dec(d, 70))
def beakclap(): return norm(bp(noise(0.05), 900, 4200) * dec(0.05, 110) + 0.8 * np.sin(2 * np.pi * 720 * tt(0.05)) * dec(0.05, 90))
def bite(): return norm(bp(noise(0.12), 700, 5200) * dec(0.12, 45) + 0.9 * np.sin(2 * np.pi * np.cumsum(np.linspace(760, 260, int(0.12 * SR))) / SR) * dec(0.12, 32))
def pop_(f0=500, d=0.09): t = tt(d); return np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.3 * t / d)) / SR) * np.sin(np.pi * t / d) ** 0.7 * dec(d, 12)
def bubble(f0=300): t = tt(0.16); return np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.1 * (t / 0.16) ** 2)) / SR) * np.sin(np.pi * t / 0.16) * dec(0.16, 8)
def slide(d, f0, f1): t = tt(d); return np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, len(t))) / SR + 0.6 * np.sin(2 * np.pi * 7 * t)) * ar(len(t), 0.03, 0.05)
def sparkle(d, seed=1):
    r = np.random.default_rng(seed); y = np.zeros(int(d * SR) + SR)
    for k in range(int(26 * d)): f = 2 ** (r.integers(0, 24) / 12) * 1046; g = np.sin(2 * np.pi * f * tt(0.3)) * dec(0.3, 16); i = int(r.uniform(0, d) * SR); y[i:i + len(g)] += g * r.uniform(0.3, 1)
    return y

# ---------------- the yard: breeze, songbirds ----------------
yd = np.zeros(N); w = lpf(noise(dur + 1), 700)[:N]; w *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.17 * np.arange(N) / SR) ** 2
for a_, b_ in [(0.0, S_GREY), (S_BOMB, S_FLY)]: yd += w * span_env(a_, b_, 0.1, 0.15)
out[0] += yd * 0.04; out[1] += np.roll(yd, 700) * 0.04
def chirp(f0):
    d = rng.uniform(0.06, 0.12); t = tt(d); f = f0 * (1 + 0.35 * np.sin(np.pi * t / d)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * ar(len(t), 0.01, 0.04)
for a_, b_ in [(0.0, S_GREY - 0.3), (S_BOMB, S_TSAR)]:
    for k in range(int((b_ - a_) * 2.0)):
        t0 = rng.uniform(a_, b_); f0 = rng.uniform(2600, 4800)
        for j in range(rng.integers(2, 5)): put(chirp(f0), t0 + j * 0.13, 0.02, rng.uniform(-0.8, 0.8))
put(whoosh(0.5), 0.62, 0.13)                                    # her head swings down
# ---------------- each berry: beak opens, bite, lift, toss, snap, swallow ----------------
for i, (a, d) in enumerate(EAT):
    put(pop_(330), a + 0.12 * d, 0.05); put(bite(), a + 0.33 * d, 0.32, 0.1); put(whoosh(0.22), a + 0.42 * d, 0.07)
    put(pop_(620 + 60 * i), a + 0.61 * d, 0.13); put(beakclap(), a + 0.735 * d, 0.20); put(gulp(), a + 0.80 * d, 0.34)
# ---------------- x-ray: the berries tumble in one after the other, then the blue rises ----------------
put(whoosh(0.35), TX - 0.1, 0.12); put(np.sin(2 * np.pi * 96 * tt(1.9)) * ar(int(1.9 * SR), 0.1, 0.3) * (1 + 0.4 * np.sin(2 * np.pi * 9 * tt(1.9))), TX, 0.035)
for i in range(14): t_ = TX + 0.95 + 0.055 * i; put(bubble(260 + 22 * i), t_, 0.13, rng.uniform(-0.3, 0.3)); put(lpf(noise(0.05), 900) * dec(0.05, 60), t_, 0.10)
d = TP - TB + 0.10; put(slide(d, 240, 980), TB, 0.10); put(sum(bubble(f) for f in (300, 420, 560)), TB + 0.08, 0.10)
put(bp(noise(0.5), 500, 6000) * dec(0.5, 11), TP, 0.26); put(hit(0.6), TP, 0.28); put(sparkle(0.6, 3), TP + 0.05, 0.022); put(honk(560, 0.28), TP + 0.36, 0.10)
# ---------------- the stage: airy pad, the egg ----------------
d = S_BOMB - S_GREY; pad = sum(np.sin(2 * np.pi * f * tt(d) + p) for f, p in ((220, 0), (277.2, 1), (329.6, 2))) * ar(int(d * SR), 0.3, 0.3)
put(lpf(pad, 1200), S_GREY, 0.028); put(whoosh(0.4), S_GREY - 0.2, 0.18)
put(norm(lpf(noise(0.12), 700) * dec(0.12, 40) + np.sin(2 * np.pi * 240 * tt(0.12)) * dec(0.12, 35)), S_GREY + 0.22, 0.28)
for x in (0.02, 0.34, 0.62):
    t_ = S_GREY + 0.55 + x; put(norm(lpf(noise(0.05), 1500) * dec(0.05, 80)), t_ - 0.02, 0.18)
    for j in range(6): put(bp(noise(0.02), 2500, 9000) * dec(0.02, 200), t_ + 0.012 * j + rng.uniform(0, 0.01), 0.22, 0.2)
put(bp(noise(0.22), 1500, 8000) * dec(0.22, 26), t_pop, 0.42); put(pop_(300, 0.14), t_pop, 0.35); put(whoosh(0.45), t_pop, 0.10, 0.4)
for i, x in enumerate((0.40, 0.62, 1.0, 1.12)): put(np.sin(2 * np.pi * np.cumsum(np.linspace(3300 + 90 * i, 4300, int(0.09 * SR))) / SR) * ar(int(0.09 * SR), 0.01, 0.04), t_pop + x, 0.09, 0.1)
# ---------------- shrimp: fly in, snap, swallow; pigment fills her; POOF ----------------
put(whoosh(0.35), S_FOOD - 0.15, 0.14)
for k, t_ in enumerate(TC): put(whoosh(0.42), t_ - 0.45, 0.13, 0.6); put(beakclap(), t_ + 0.02, 0.34); put(gulp(), t_ + 0.12, 0.24)
put(whoosh(0.3), 12.0, 0.10)
for k in range(5): put(bubble(240 + 30 * k), 12.0 + 0.62 + 0.17 * k, 0.14)
d = t_pink - t_fill; put(slide(d, 220, 1100), t_fill, 0.085); [put(bubble(300 + 60 * k), t_fill + d * k / 7, 0.10, rng.uniform(-0.4, 0.4)) for k in range(7)]
put(bp(noise(0.5), 400, 5500) * dec(0.5, 9), t_pink, 0.32); put(hit(0.6), t_pink, 0.32); put(sparkle(0.5, 5), t_pink + 0.03, 0.030)
# ---------------- the bomb in the bowl ----------------
put(whoosh(0.35, False), S_BOMB - 0.15, 0.10); put(pop_(420), S_BOMB + 0.80, 0.07); put(pop_(520), S_BOMB + 1.15, 0.07)   # head tilts: hm? hm?
put(whoosh(0.4), TG - 0.42, 0.09); put(metal(520, 0.5, 9), TG + 0.02, 0.26); put(metal(390, 0.6, 8), TG + 0.13, 0.16, 0.2); put(beakclap(), TG + 0.05, 0.2)
put(whoosh(0.4), TT - 0.12, 0.2); put(slide(TK - TT, 500, 1500) * np.hanning(int((TK - TT) * SR)), TT, 0.05)
for k in range(4): put(whoosh(0.13), TT + 0.05 + 0.15 * k, 0.07, 0.3)                                      # it spins in the air
put(metal(610, 0.35, 12), TK + 0.08, 0.18); put(beakclap(), TK + 0.20, 0.42)
g_ = gulp(); put(resample_poly(g_, 3, 2), TK + 0.27, 0.5); put(slide(TL - TK - 0.25, 420, 110), TK + 0.25, 0.11); [put(lpf(noise(0.12), 500) * dec(0.12, 25), TK + 0.3 + 0.16 * k, 0.16) for k in range(5)]
put(metal(170, 1.3, 3.2), TL, 0.42); put(hit(0.9), TL, 0.42); put(honk(700, 0.16), TL + 0.42, 0.13)         # CLUNK in the belly; hic
# ---------------- the change: the tune is gone, a sub drone and a rumble swell with her ----------------
d = S_LIFT - S_TSAR + 0.4; put((np.sin(2 * np.pi * 41 * tt(d)) + 0.5 * np.sin(2 * np.pi * 61.5 * tt(d))) * ar(int(d * SR), 0.8, 0.4), S_TSAR, 0.12)
d = t_tr - S_TSAR; tm_ = tt(d); u_ = tm_ / d
put(lpf(noise(d), 130) * u_ ** 1.5, S_TSAR, 0.8); put(np.sin(2 * np.pi * np.cumsum(110 + 950 * u_ ** 2) / SR) * (1 + 0.6 * np.sin(2 * np.pi * np.cumsum(4 + 34 * u_) / SR)) * u_ * ar(len(tm_), 0.05, 0.02) + 0.35 * bp(noise(d), 1500, 7000) * u_ ** 2.5, S_TSAR, 0.13)
k_ = 0.0
while k_ < d - 0.05: put(metal(230 + 260 * k_ / d, 0.25, 16), S_TSAR + k_, 0.03 + 0.10 * k_ / d, rng.uniform(-0.4, 0.4)); k_ += 0.22 - 0.14 * k_ / d
put(hit(1.0), t_tr, 0.85); put(bp(noise(0.45), 300, 4000) * dec(0.45, 10), t_tr, 0.4); put(metal(150, 1.6, 2.4), t_tr + 0.02, 0.45)
put(hit(1.0), t_fb, 0.65); put(metal(300, 0.8, 6), t_fb, 0.34, 0.4); put(metal(240, 0.8, 6), t_fb + 0.05, 0.34, -0.4); put(whoosh(0.35), t_fb - 0.05, 0.25)
k = np.ones(N); i0, i1 = int((T['tsar'] - 0.05) * SR), int(23.6 * SR); k[i0:i1] = 0.55; k = np.convolve(k, np.ones(2400) / 2400, 'same'); out *= k   # his shout rides on top
put(honk(520, 0.22), t_fb + 0.80, 0.14)   # proud of the new nose
# ---------------- lift-off ----------------
put(slide(0.3, 300, 140), S_LIFT, 0.08); put(bp(noise(0.3), 1500, 6000) * ar(int(0.3 * SR), 0.2, 0.05), S_LIFT + 0.05, 0.10)
d = S_FLY - t_ign + 0.1; e_ = ar(int(d * SR), 0.03, 0.25); put(lpf(noise(d), 160) * e_ * 3.5 + bp(noise(d), 200, 2400) * e_ * (0.7 + 0.3 * np.sin(2 * np.pi * 23 * tt(d))), t_ign, 0.42); put(hit(1.0), t_ign, 0.7)
t_ = tt(0.95); put(slide(0.95, 900, 420) * (1 + 0.5 * np.sin(2 * np.pi * 9 * t_)), t_ign + 0.08, 0.05, -0.5); put(whoosh(0.5, False), t_ign + 0.3, 0.16, -0.4)   # the keeper goes flying
# ---------------- flight: wind + rocket; the drop: latch, whistle ----------------
d = S_FALL - S_FLY; put(bp(noise(d), 250, 2200) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.7 * tt(d))) * ar(int(d * SR), 0.05, 0.05), S_FLY, 0.16); put(lpf(noise(d), 200) * ar(int(d * SR), 0.05, 0.05) * 3, S_FLY, 0.24)
put(honk(480, 0.30), S_FLY + 0.12, 0.17); put(metal(420, 0.4, 14), t_drop - 0.04, 0.34); put(norm(lpf(noise(0.2), 400) * dec(0.2, 20)), t_drop, 0.4)
d = S_BOOM - t_drop; t_ = tt(d); wh = np.sin(2 * np.pi * np.cumsum(2300 * np.exp(-t_ * 0.36) + 25 * np.sin(2 * np.pi * 5 * t_)) / SR); put(wh * ar(len(t_), 0.35, 0.02) * (0.5 + 0.5 * t_ / d), t_drop + 0.1, 0.10)
d = S_RUN - S_FALL; put(bp(noise(d), 400, 3500) * np.linspace(0.4, 1, int(d * SR)) * ar(int(d * SR), 0.03, 0.05), S_FALL, 0.22)
# ---------------- the people: real voices only (our 16 crowd takes), from the moment the narrator stops. First far below her,
# then we are among them, then the city goes and they go with it ----------------
CR = json.load(open("vo/crowd/crowd.json")) if os.path.exists("vo/crowd/crowd.json") else []; cr = {}
for c in CR:
    y, sr = sf.read(c["f"]); y = resample_poly(y, SR, sr); y = y / (np.sqrt((y ** 2).mean()) + 1e-6) * 0.12; q = np.abs(y); i0 = int(np.argmax(q > 0.04)); cr[c["f"][-6:-4]] = y[max(0, i0 - 200):]
def pit(y, k): return resample_poly(y, 100, int(100 * k))
def say(n, t0, g, pan=0.0, k=1.0, far=0.0, end=None):
    if n not in cr: return
    y = pit(cr[n], k); end = end or S_CLOUD + 0.1; y = y[: int(max(0.05, end - t0) * SR)].copy(); f = min(len(y), int(0.05 * SR)); y[-f:] *= np.linspace(1, 0, f)
    if far > 0: y = lpf(y, 3200 - 1900 * far); e = np.concatenate([y, np.zeros(int(0.5 * SR))]); [e.__setitem__(slice(int(dl * SR), int(dl * SR) + len(y)), e[int(dl * SR):int(dl * SR) + len(y)] + y * a) for dl, a in ((0.11, 0.4), (0.23, 0.25), (0.37, 0.15))]; y = e
    put(y, t0, g, pan, buf=crowd)
# far below, one after the other: they have seen her
for n, t0, g, p, k in (("01", 23.95, 0.9, -0.3, 1.0), ("02", 24.35, 0.6, 0.6, 1.1), ("12", 24.75, 0.9, 0.4, 1.05), ("09", 25.05, 0.7, -0.7, 1.0), ("06", 25.15, 0.8, 0.1, 0.92), ("14", 25.35, 0.9, -0.5, 1.0), ("02", 25.60, 0.9, 0.5, 0.9), ("11", 25.75, 1.0, -0.2, 1.0), ("00", 25.80, 1.0, 0.3, 1.0)): say(n, t0, g, p, k, far=0.8 - 0.45 * (t0 - 23.95) / 2, end=S_RUN + 0.3)
# among them: everybody at once
for n, t0, g, p, k in (("08", 26.42, 1.7, -0.5, 1.0), ("02", 26.45, 1.8, 0.4, 1.08), ("00", 26.50, 1.6, 0.0, 1.0), ("11", 26.55, 1.5, -0.8, 1.12), ("13", 26.62, 1.5, 0.7, 1.0), ("06", 26.70, 1.8, -0.2, 0.9), ("15", 26.75, 1.2, 0.8, 0.95), ("14", 26.80, 1.4, -0.6, 1.1), ("02", 26.95, 1.7, 0.2, 0.85), ("03", 27.00, 1.2, 0.5, 1.05), ("09", 27.05, 1.6, -0.4, 1.0), ("06", 27.20, 1.8, 0.6, 1.2), ("11", 27.25, 1.6, 0.1, 0.92)): say(n, t0, g, p, k)
for i in range(34): say(("02", "06", "11", "14", "00")[i % 5], S_RUN + rng.uniform(-0.2, 0.9), rng.uniform(0.35, 0.8), rng.uniform(-1, 1), rng.uniform(0.78, 1.3), far=rng.uniform(0.1, 0.5))
for k in np.arange(S_RUN, S_BOOM, 0.06): put(lpf(noise(0.06), 700) * dec(0.06, 60), k + rng.uniform(0, 0.05), 0.10, rng.uniform(-0.6, 0.6))
# ---------------- the flash: one breath of nothing; then the blast, and the city comes down ----------------
i0 = int((S_BOOM + 0.01) * SR); out[:, i0:] = 0; crowd[:, i0:] = 0
d = dur - t_bl; tb_ = tt(d); bl = norm(lpf(noise(d), 80)) * np.exp(-tb_ * 0.45) + np.sin(2 * np.pi * np.cumsum(42 * np.exp(-tb_ * 0.35) + 6) / SR) * np.exp(-tb_ * 0.7) * 0.9 + bp(noise(d), 150, 2200) * np.exp(-tb_ * 2.0) * 0.7 + lpf(noise(d), 320) * np.exp(-tb_ * 0.45) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.9 * tb_) ** 2)
put(norm(bl) * ar(len(bl), 0.006, 1.2), t_bl, 1.35)
for i in range(9): say(("02", "06", "11")[i % 3], S_BOOM + 0.14 + 0.10 * i, 1.3, rng.uniform(-0.9, 0.9), rng.uniform(0.85, 1.2), end=S_CLOUD - 0.25)       # still screaming as it comes
d = S_CLOUD - S_BOOM + 0.2; put(bp(noise(d), 120, 1500) * np.linspace(0, 1, int(d * SR)) ** 2 * ar(int(d * SR), 0.05, 0.25), S_BOOM + 0.2, 0.55)   # the wall rolling at us
for i in range(46):   # towers folding: steel groans, concrete, glass
    t0 = S_BOOM + 0.65 + 1.5 * (i / 46) + rng.uniform(-0.03, 0.03); p = rng.uniform(-0.9, 0.9); put(norm(lpf(noise(0.35), 420) * dec(0.35, 11)), t0, rng.uniform(0.15, 0.34), p); put(bp(noise(0.18), 900, 5200) * dec(0.18, 24), t0 + 0.02, rng.uniform(0.06, 0.16), -p)
    if i % 5 == 0: put(metal(rng.uniform(70, 130), 1.0, 3.0), t0, 0.17, p)
    if i % 3 == 0: [put(np.sin(2 * np.pi * rng.uniform(3000, 7500) * tt(0.10)) * dec(0.10, 40), t0 + rng.uniform(0, 0.3), 0.025, rng.uniform(-1, 1)) for _ in range(5)]
# she flies out of the dust, looks back, looks at us
d = 1.7; t_ = tt(d); put((bp(noise(d), 200, 2400) + lpf(noise(d), 220) * 2) * np.interp(t_, [0, 1.25, 1.7], [0.05, 1, 0.45]), S_CLOUD, 0.22); d = dur - S_CLOUD - 1.6; put(lpf(noise(d), 260) * ar(int(d * SR), 0.01, 0.8) * 2, S_CLOUD + 1.6, 0.10)
put(honk(560, 0.35), S_CLOUD + 1.50, 0.18); put(pop_(900, 0.07), S_CLOUD + 2.75, 0.13)

# ---------------- music: a light plucked tune (D major) until she has swallowed the bomb; back, small, on the last look ----------------
notes = [62, 66, 69, 74, 69, 66, 64, 67, 71, 74, 71, 67, 62, 66, 69, 73]
bpm = 112; step = 60 / bpm / 2; cache = {}
def mfreq(m): return 440 * 2 ** ((m - 69) / 12)
for a, b in [(0.0, TK), (S_CLOUD + 1.9, dur - 0.4)]:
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
k = np.ones(N); i0, i1 = int(TK * SR), int((TK + 0.12) * SR); k[i0:i1] = np.linspace(1, 0, i1 - i0); k[i1:int((S_CLOUD + 1.9) * SR)] = 0; mus *= k
def wr(fn, x):
    x = np.clip(x, -1, 1); sf.write(fn, x.T.astype(np.float32), SR, subtype="PCM_16")
pk = max(np.abs(out + crowd).max(), 1e-9); ED = json.load(open("edit.json")) if os.path.exists("edit.json") else {}
gain = lambda k: ED.get("layers", {}).get(k, True) * ED.get("volume", {}).get(k, 1)   # the crowd and the effects are their own layers
wr("extra.wav", (out * gain("effects") + crowd * gain("crowd")) / pk * 0.95); wr("music.wav", mus / (np.abs(mus).max() + 1e-9) * 0.9)
print("extra.wav music.wav", round(dur, 2), "boom", round(t_bl, 2), "crowd", len(cr))
