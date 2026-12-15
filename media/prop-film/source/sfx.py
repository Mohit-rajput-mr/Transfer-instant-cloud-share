# Sound design for the propeller-gun film, synthesized (no samples), cued from the picture (sfx_cues.json via dump_cues.cjs).
# In the air: the rotary engine (9 cylinders at 20 rev/s: a 90 Hz buzz with the blades' 40 Hz beat), wind and wire whistle.
# The Hotchkiss (7.5 rounds/s) and the LMG 08 (8.3 rounds/s): each round a crack + bolt clack, outdoors (no room tail).
# Slow motion: the world pitched down to a low drone; each round a deep slowed boom; at the blade: wood splintering (no wedges),
# a ricochet ping off steel (wedges); the test stand: the motor and the stand gun, then the hard-jacketed round smashing the
# wedge (slowed crunch + steel shards). Engine failure: coughs, sputter, stop, then only wind. The meadow: birds, wind in grass.
# The works: room tone, the engine turned by hand (ratchet clicks), the cam's follower ticking on each bump, the gun's shot.
# Also writes music.wav: a WWI-flavoured bed (low strings in E minor, a field-drum pulse that builds). Writes extra.wav.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
C = json.load(open("sfx_cues.json")); L = C["L"]
at = lambda k: L[k][0]; end = lambda k: L[k][0] + L[k][1]
N = int(C["duration"] * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(11)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
hpf = lambda x, fc: sosfilt(butter(2, fc, "highpass", fs=SR, output="sos"), x)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    b = out if buf is None else buf
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
norm = lambda a: a / (np.abs(a).max() + 1e-9)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
def win(a, b, fade=0.08):   # a 0..1 gate over [a, b) with short fades
    w = np.zeros(N); i0, i1 = max(0, int(a * SR)), min(N, int(b * SR)); w[i0:i1] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)

def shot(bright=1.0):   # one MG round heard close outdoors: crack, bolt clack, a short low punch
    n = int(0.09 * SR); tt = np.arange(n) / SR
    crack = hpf(rng.standard_normal(n), 1200) * np.exp(-tt * 140) * bright
    punch = np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 45) * 0.9
    clack = bp(rng.standard_normal(n), 2200, 5000) * np.exp(-np.maximum(0, tt - 0.03) * 220) * (tt > 0.03) * 0.5
    return norm(crack + punch + clack)
def slowboom(d=1.6):   # a round fired in slow motion: deep, stretched, with a long soft tail
    n = int(d * SR); tt = np.arange(n) / SR
    body = np.sin(2 * np.pi * np.cumsum(32 + 40 * np.exp(-tt * 5)) / SR) * np.exp(-tt * 2.6)
    air = lpf(rng.standard_normal(n), 260) * np.exp(-tt * 2.0)
    return norm(body + norm(air) * 0.7)
def splinter(d=0.9):   # wood cracking and splinters rattling, slowed
    n = int(d * SR); tt = np.arange(n) / SR; x = lpf(rng.standard_normal(n), 900) * np.exp(-tt * 9) * 1.2
    for k in range(40):
        i = int(rng.random() ** 1.5 * (n - 4000)); m = int(SR * (0.006 + 0.02 * rng.random()))
        x[i:i + m] += bp(rng.standard_normal(m), 300, 2500) * np.exp(-np.arange(m) / (m * 0.3)) * (0.3 + rng.random())
    return norm(x)
def ping(f0=2600, d=1.4):   # a ricochet off steel, slowed: a bright clang that whines away
    n = int(d * SR); tt = np.arange(n) / SR; f = f0 * (1 - 0.35 * tt / d)
    ring = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 3) + 0.4 * np.sin(2 * np.pi * np.cumsum(f * 2.41) / SR) * np.exp(-tt * 5)
    hit = hpf(rng.standard_normal(n), 2000) * np.exp(-tt * 60)
    return norm(ring + hit)
def crunch(d=2.2):   # hardened steel smashing a wedge in slow motion: metal tearing, low crunch, fragments
    n = int(d * SR); tt = np.arange(n) / SR
    tear = bp(rng.standard_normal(n), 400, 3000) * np.exp(-tt * 3.5) * (1 + 0.6 * np.sin(2 * np.pi * 13 * tt))
    low = np.sin(2 * np.pi * np.cumsum(45 + 30 * np.exp(-tt * 4)) / SR) * np.exp(-tt * 2.2)
    x = norm(tear) + low * 0.9
    for k in range(25):
        i = int(rng.random() * (n - 30000)); m = int(SR * 0.4); tq = np.arange(m) / SR; f = 1800 + 3000 * rng.random()
        x[i:i + m] += np.sin(2 * np.pi * f * tq) * np.exp(-tq * 12) * 0.12
    return norm(x)
def boom(d=2.5):   # a plane hitting the ground far away
    n = int(d * SR); tt = np.arange(n) / SR
    return norm(lpf(rng.standard_normal(n), 160) * np.exp(-tt * 1.8) + 0.7 * np.sin(2 * np.pi * 36 * tt) * np.exp(-tt * 4))
def click(f=2400):
    n = int(0.03 * SR); tt = np.arange(n) / SR; return bp(rng.standard_normal(n), f * 0.6, f * 1.5) * np.exp(-tt * 300) + np.sin(2 * np.pi * f * 0.5 * tt) * np.exp(-tt * 200) * 0.4
def whoosh(d=0.45, lo=300, hi=1800):
    n = int(d * SR); x = rng.standard_normal(n); y = np.zeros(n); f = np.linspace(lo, hi, n)
    for k in range(0, n, 2400): y[k:k + 2400] = bp(x[k:k + 2400], f[k] * 0.6, f[k] * 1.4)
    return norm(y) * env(n, 0.55, 0.45)
def chirp(t0, g):   # a small bird
    n = int(0.12 * SR); tt = np.arange(n) / SR; f = 3800 + 1500 * np.sin(np.pi * tt / 0.12) * (rng.random() + 0.5)
    put(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.2, 0.4), t0, g, rng.random() - 0.5)

dur = C["duration"]; cuts = C["cuts"] + [dur]; S = lambda i: (cuts[i], cuts[i + 1])
tt = np.arange(N) / SR
# ---- the engine bed: one long rotary drone, gated by where a running engine is heard and how loud
def rotary(rps, lvl):   # rps(t) array, lvl(t) array: 9 cylinders fire 4.5 times a rev (90 Hz at 20 rev/s); 2 blades beat at 40 Hz
    ph = 2 * np.pi * np.cumsum(rps) / SR
    buzz = np.sign(np.sin(4.5 * ph)) * 0.35 + np.sin(4.5 * ph) * 0.4 + 0.25 * np.sin(9 * ph + 0.4)
    beat = 0.6 + 0.4 * np.sin(2 * ph)
    rough = bp(rng.standard_normal(N), 80, 1400)
    x = lpf(buzz * beat, 900) + norm(rough) * 0.25 * beat
    return norm(x) * lvl
rps = np.full(N, 20.0); lvl = np.zeros(N)
FLY = [(0, 0.55), (1, 0.6), (2, 0.4), (3, 0.0), (4, 0.45), (5, 0.45), (6, 0.35), (7, 0.45), (8, 0.25), (9, 0.0), (10, 0.0), (11, 0.4), (12, 0.45), (17, 0.0), (18, 0.45), (19, 0.5)]
for i, g in FLY: lvl += win(*S(i)) * g
# Garros's engine: dies at TE (coughs, runs down), silence after; the airfield shot: idling (slower)
te = C["TE"]; rps[int(S(8)[0] * SR):int(S(8)[1] * SR)] = 10
i0 = int(te * SR); k = np.arange(N - i0) / SR; rps[i0:] = np.where(k < 1.6, 20 * np.maximum(0.05, 1 - k / 1.6), 0.5); lvl[i0:] *= np.clip(1 - k / 1.8, 0, 1)
i1 = int(S(17)[0] * SR); rps[i1:] = 20; lvl[i1:] = 0; lvl += win(*S(18)) * 0.45 + win(*S(19)) * 0.5
out += rotary(rps, lvl)[None, :] * 0.22
for k2 in range(5): put(lpf(rng.standard_normal(int(0.18 * SR)), 500) * np.exp(-np.arange(int(0.18 * SR)) / SR * 14), te - 0.6 + k2 * 0.33 + rng.random() * 0.1, 0.25)   # coughs
# ---- slow motion: a pitched-down engine throb + air, under the slow shots
for a, b, kk, _ in C["slow"]:
    n = int((b - a) * SR); t2 = np.arange(n) / SR
    thr = np.sin(2 * np.pi * 28 * t2) * (0.6 + 0.4 * np.sin(2 * np.pi * max(0.15, 40 * kk) * t2)) + lpf(rng.standard_normal(n), 120) * 2
    put(norm(thr) * env(n, 0.04, 0.06), a, 0.16)
    put(noise((b - a), 200, 900) * env(n, 0.05, 0.08), a, 0.05)
# the gap shot (×30): each blade swishes past (a blade every 0.75 s of film)
a, b = S(17); tq = a
while tq < b: put(whoosh(0.5, 150, 700), tq, 0.12, 0.2); tq += 0.75
# ---- wind: in the air (stronger in the dive, the inverted flip, the glide), a gentle breeze on the ground
air = win(0, S(13)[0]) + win(S(17)[0], dur)
wind = norm(lpf(rng.standard_normal(N), 500)) * (0.7 + 0.3 * np.sin(tt * 0.37)) + norm(bp(rng.standard_normal(N), 900, 3000)) * 0.15
gust = 1 + 1.5 * win(C["TFLIP"] - 0.3, C["TBACK"] + 0.8, 0.4) + 1.2 * win(te, S(13)[0], 0.5)
out += (wind * (0.05 * air * gust + 0.025 * (1 - air)))[None, :]
n = int((S(13)[0] - te) * SR); put(np.sin(2 * np.pi * np.cumsum(1500 + 300 * np.sin(np.arange(n) / SR * 0.8)) / SR) * env(n, 0.3, 0.3), te + 0.2, 0.008)   # the wires whistle in the glide
for c in C["cuts"][1:]: put(whoosh(), c - 0.25, 0.03)
# ---- guns
for t0 in C["MSF"]: put(shot(), t0, 0.45 * (1.0 if t0 < at("aim") else 0.7), 0.1)
for t0 in C["STD"]: put(shot(0.8), t0, 0.3, -0.2)
for t0 in C["FKF"]: put(shot(1.1), t0, 0.42 * (0.85 if t0 < at("end") else 0.6), 0.05)
for tb, tc, hit in C["SLO"]:
    put(slowboom(), tb, 0.30)
    if hit == 1: put(splinter(), tc, 0.30, 0.2)
    elif hit == 2: put(ping(2400 + 800 * rng.random()), tc, 0.22, 0.3)
    else: put(whoosh(0.6, 200, 900), tc - 0.2, 0.06)
for t0 in C["GAP"]: put(slowboom(1.2), t0, 0.32)
for t0 in C["RODP"]: put(shot(0.9), t0, 0.3)
put(boom(3.0), C["killHit"] + 3.2, 0.25, -0.3); put(boom(3.0), C["avHit"] + 4.0, 0.18, 0.3)
# hits on the Albatros / the Avro: fabric and wood being torn by the rounds
for base in (C["killHit"], C["avHit"]):
    for k2 in range(6): put(click(900 + 600 * rng.random()), base + k2 * 0.1, 0.12, 0.4)
# ---- the flip: engine strains, the drum clatters; the kick back in: a thump on the fuselage
put(whoosh(1.2, 120, 900), C["TFLIP"] - 0.3, 0.15)
put(lpf(rng.standard_normal(int(0.25 * SR)), 300) * np.exp(-np.arange(int(0.25 * SR)) / SR * 18), C["TBACK"] + 0.6, 0.25)
# ---- the meadow (caught): birds, grass, distant boots
a, b = S(13)
for k2 in range(14): chirp(a + 0.3 + rng.random() * (b - a - 0.6), 0.012)
for k2 in range(8): n = int(0.12 * SR); put(lpf(rng.standard_normal(n), 700) * np.exp(-np.arange(n) / SR * 40), a + 1.0 + k2 * 0.42, 0.05, 0.5)
# ---- the test stand: an electric motor whine + the prop's whoosh (copy), then the smash in slow motion
a, b = S(14); n = int((b - a) * SR); t2 = np.arange(n) / SR
put(norm(np.sin(2 * np.pi * 240 * t2) + 0.4 * np.sin(2 * np.pi * 480 * t2) + 0.3 * bp(rng.standard_normal(n), 100, 600) * (0.6 + 0.4 * np.sin(2 * np.pi * 8 * t2))) * env(n, 0.05, 0.05), a, 0.08)
put(crunch(), C["smash"], 0.55)
# ---- the works: room tone, the engine turned by hand (ratchet), the follower ticking on each bump
a, b = S(16); n = int((b - a) * SR); put(norm(lpf(rng.standard_normal(n), 160)) * env(n, 0.05, 0.05), a, 0.05)
tq = a + 0.4
while tq < at("cam") - 0.4: put(click(1800), tq, 0.07, -0.2); tq += 0.35
tq = at("cam") - 0.4 + 0.2
while tq < b: put(click(3200), tq, 0.10, 0.2); put(click(1200), tq + 0.05, 0.06, 0.2); tq += 1.4   # a bump every half turn: 1.4 s per blade pass in this slowed sequence

# ---- the music: E minor low strings + a field-drum pulse that builds; it drops out under the slow-motion moments
M = np.zeros((2, N))
def string(f, d, g):
    n = int(d * SR); t2 = np.arange(n) / SR; vib = 1 + 0.004 * np.sin(2 * np.pi * 5.0 * t2)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR; x = sum(np.sin(ph * k) / k ** 1.3 for k in range(1, 9))
    return lpf(x, 1400) * env(n, 0.3, 0.35) * g
mt = lambda m: 440 * 2 ** ((m - 69) / 12)
prog = [(40, 43, 47), (36, 40, 43), (38, 42, 45), (35, 39, 42)]   # Em, C, D, B
bar = 3.2; tq = 0.0; i = 0
while tq < dur:
    ch = prog[i % 4]
    for j, m in enumerate(ch): put(string(mt(m), bar + 0.6, 0.10 if j == 0 else 0.05), tq, 1.0, (j - 1) * 0.4, M)
    put(string(mt(ch[0] - 12), bar + 0.6, 0.10), tq, 1.0, 0, M); tq += bar; i += 1
def snare():   # a field drum stroke
    n = int(0.25 * SR); t2 = np.arange(n) / SR
    return norm(bp(rng.standard_normal(n), 1500, 7000) * np.exp(-t2 * 22) + np.sin(2 * np.pi * 190 * t2) * np.exp(-t2 * 30) * 0.8)
def kick():
    n = int(0.5 * SR); t2 = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(50 + 70 * np.exp(-t2 * 30)) / SR) * np.exp(-t2 * 8)
for a, b, per in ((at("aim"), at("strange"), 0.8), (at("garros"), at("engine"), 0.4), (at("copy"), at("fokker"), 0.4), (at("fodder"), dur - 2.5, 0.2)):
    tq = a; k2 = 0
    while tq < b:
        put(snare() * (1.0 if k2 % 4 == 0 else 0.55), tq, 0.06, 0.1, M)
        if k2 % 4 == 0: put(kick(), tq, 0.12, 0, M)
        tq += per; k2 += 1
for k in ["strange", "garros", "fokker", "fodder"]:
    n = int(2.0 * SR); put(noise(2.0, 4000, 10000) * np.linspace(0, 1, n) ** 3, at(k) - 2.0, 0.025, 0, M)
duck = np.ones(N)
for a, b, kk, _ in C["slow"]: duck = np.minimum(duck, 1 - 0.7 * win(a, b, 0.3))
duck = np.minimum(duck, 1 - 0.6 * win(te, S(13)[0], 0.5))   # quiet glide
M *= duck[None, :]
put(string(mt(28), 5, 0.18), at("end"), 1.0, 0, M); put(string(mt(40), 5, 0.08), at("end"), 1.0, 0, M); put(string(mt(47), 5, 0.06), at("end"), 1.0, 0, M)

def wr(name, buf):
    buf = buf / max(1.0, np.abs(buf).max() / 0.95)
    w = wave.open(name, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(buf.T, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
wr("extra.wav", out); wr("music.wav", M * 0.9)
print("extra.wav music.wav", round(N / SR, 1))
