# Sound design for the carrier film v2, synthesized (no samples), cued from the picture (sfx_cues.json via dump_cues.cjs):
# wind and sea under everything, a soft whoosh on every cut and a tick for each CARRIER KIT item, the jet landing on the boat
# and the boat going under, the ship being flattened, the catapult (steam hiss + roar, 2 s), approach roars, traps (thump +
# hydraulic rush), touchdowns at full power, bolters, the lift's hum, reactor hum, a quiet room tone on board.
# No metallic ring; slight bass lift only (VIDEO_PLAYBOOK). Writes extra.wav (48 kHz stereo); kit/synth.py mixes it.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
C = json.load(open("sfx_cues.json")); T = C["T"]; Wd = C["w"]
N = int(C["duration"] * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(7)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
def put(sig, t0, g=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    out[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; out[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
norm = lambda a: a / (np.abs(a).max() + 1e-9)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
def roar(d, a=0.2, r=0.4, lo=60, hi=1800):   # a jet engine: broadband rush with a low rumble
    n = int(d * SR); return norm(bp(rng.standard_normal(n), lo, hi) + 0.8 * lpf(rng.standard_normal(n), 120)) * env(n, a, r)
def thump(d=0.5, f=55):
    n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt * (1 - 0.3 * tt / d)) * np.exp(-tt * 9)
def whoosh(d=0.45):
    n = int(d * SR); f = np.linspace(400, 2400, n); x = rng.standard_normal(n); y = np.zeros(n)
    for k in range(0, n, 2400): y[k:k + 2400] = bp(x[k:k + 2400], f[k] * 0.6, f[k] * 1.4)
    return norm(y) * env(n, 0.55, 0.45)
def tick():
    n = int(0.09 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 1320 * tt) + 0.4 * np.sin(2 * np.pi * 1980 * tt)) * np.exp(-tt * 45)

# the open sea: wind and water, all through
n = N; bed = norm(lpf(rng.standard_normal(n), 500)) * 0.5 + norm(bp(rng.standard_normal(n), 800, 3000)) * 0.12
bed *= 0.75 + 0.25 * np.sin(np.arange(n) / SR * 0.4); put(bed, 0, 0.09)
for c in C["cuts"][1:]: put(whoosh(), c - 0.3, 0.05)
for k in C["kit"]: put(tick(), k, 0.10)
# the jet sets down on the boat; the boat floods and goes under
L0 = T["land"]; put(roar(L0 + 0.8, 0.3, 0.5), 0, 0.30, -0.2); put(thump(0.5, 60), L0, 0.35); put(noise(1.2, 300, 3000) * env(int(1.2 * SR), 0.02, 0.8), L0, 0.15)
s0, s1 = T["sink"]; d = s1 - s0 + 1.5; put(noise(d, 150, 1400) * env(int(d * SR), 0.4, 0.3), s0, 0.30); put(thump(0.8, 45), s0 + 0.6 * (s1 - s0), 0.25)
# the giant ship flattened: a deep groan and a slam
f0, f1 = T["flat"]; d = f1 - f0; nn = int(d * SR); tt = np.arange(nn) / SR
put((np.sin(2 * np.pi * (38 + 10 * tt / d) * tt) + 0.6 * noise(d, 60, 400)) * env(nn, 0.2, 0.2), f0, 0.25); put(thump(0.8, 40), f1, 0.4)
# the catapult: idle whine, steam hiss, roar, the jet away
L, TL = T["launch"], C["TL"]
n = int(1.4 * SR); put(noise(1.4, 2500, 8000) * env(n, 0.05, 0.8), L - 0.05, 0.12)
put(roar(TL + 3.5, 0.15, 0.6), L - 0.6, 0.45); put(thump(0.7, 40), L + TL, 0.2)
# the first trap: approach roar, thump, hydraulic rush
tr, TT = T["trap"], C["TT"]
put(roar(4.0, 0.8, 0.05), tr - 4.0, 0.30, 0.2); put(thump(0.6, 50), tr, 0.5)
n = int((TT + 0.6) * SR); put(noise(TT + 0.6, 200, 1200) * env(n, 0.05, 0.5), tr, 0.22); put(roar(TT, 0.05, 0.8, 80, 900), tr, 0.2)
# touchdowns at full power: the missed hook (scrape), the crazy-part trap, the bolter
for td, catch in ((T["mtd"], False), (T["ctd"] + 0.2, True), (T["btd"], False)):
    put(roar(2.5, 0.7, 0.05), td - 2.5, 0.28); put(thump(0.35, 70), td, 0.3)
    put(roar(4.5, 0.05, 0.7), td, 0.45, -0.2)
    if catch: put(thump(0.6, 48), td, 0.45); n = int(2.2 * SR); put(noise(2.2, 200, 1200) * env(n, 0.05, 0.5), td, 0.22)
    else: n = int(0.8 * SR); put(noise(0.8, 2000, 7000) * env(n, 0.02, 0.6), td, 0.10)
# the lift's motor, the reactors' hum, the escorts, the room on board
l0, l1 = T["lift"]; n = int((l1 - l0) * SR); tt = np.arange(n) / SR; put((np.sin(2 * np.pi * 95 * tt) * 0.5 + noise(l1 - l0, 300, 900) * 0.3) * env(n, 0.2, 0.3), l0, 0.10)
x0 = C["cuts"][29] if len(C["cuts"]) > 30 else l1 + 8; x1 = C["cuts"][30] if len(C["cuts"]) > 30 else x0 + 5
n = int((x1 - x0) * SR); tt = np.arange(n) / SR; put((np.sin(2 * np.pi * 48 * tt) + 0.5 * np.sin(2 * np.pi * 96.5 * tt)) * env(n, 0.2, 0.2), x0, 0.10)
sb = T["subs"]; n = int(3 * SR); put(noise(3, 80, 700) * env(n, 0.3, 0.5), sb, 0.18)
r0, r1 = Wd["room"], Wd["end"]; n = int((r1 - r0) * SR); put(noise(r1 - r0, 100, 600) * env(n, 0.05, 0.05), r0, 0.05)
e0 = Wd["end"]; put(roar(4.0, 0.3, 0.5), e0, 0.3, 0.3)

out = np.tanh(out * 1.1) * 0.9
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", round(N / SR, 1), "s, peak", round(float(np.abs(out).max()), 2))
