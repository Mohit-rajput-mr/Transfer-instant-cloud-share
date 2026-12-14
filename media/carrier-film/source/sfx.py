# Sound design for the carrier film, synthesized (no samples), cued from the picture (sfx_cues.json via dump_cues.cjs):
# wind and sea under everything, water rushing in as the fishing boat goes under, the jet idling on the catapult, a hiss and
# a rising roar for the launch (2.6 s), the approach roar, a deep thump and the hydraulic rush as the cable stops the jet,
# full power for the missed landing, the lift's motor hum, the low drone of the machinery deep below.
# No metallic ring; slight bass lift only (VIDEO_PLAYBOOK). Writes extra.wav (48 kHz stereo); kit/synth.py mixes it.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
C = json.load(open("sfx_cues.json")); T = C["T"]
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
def roar(d, a=0.2, r=0.4, lo=60, hi=1800):   # a jet engine: broadband rush with a low rumble
    n = int(d * SR); x = rng.standard_normal(n); return norm(bp(x, lo, hi) + 0.8 * lpf(rng.standard_normal(n), 120)) * env(n, a, r)
def whine(d, f0=1800, f1=2400, a=0.3, r=0.3):
    n = int(d * SR); f = np.linspace(f0, f1, n); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) * 0.3 + norm(bp(rng.standard_normal(n), f0 * 0.8, f0 * 1.6))) * env(n, a, r)
def thump(d=0.5, f=55):
    n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt * (1 - 0.3 * tt / d)) * np.exp(-tt * 9)

# the open sea: wind and water, all through
n = N; bed = norm(lpf(rng.standard_normal(n), 500)) * 0.5 + norm(bp(rng.standard_normal(n), 800, 3000)) * 0.12
bed *= 0.75 + 0.25 * np.sin(np.arange(n) / SR * 0.4); put(bed, 0, 0.10)
# the fishing boat floods and goes under
s0, s1 = T["sink"]; d = s1 - s0 + 1.5; n = int(d * SR)
put(norm(bp(rng.standard_normal(n), 150, 1400)) * env(n, 0.5, 0.3), s0, 0.30); put(thump(0.8, 45), s0 + 0.6 * (s1 - s0), 0.25)
# the jet waiting on the catapult (idle whine), the launch (steam hiss + roar), the jet away
L, TL = C["launch"], C["TL"]
put(whine(L - (T["xcat"][0] - 3) + 0.3, 1700, 1750, 0.3, 0.1), T["xcat"][0] - 3, 0.05, -0.2)
n = int(1.2 * SR); put(norm(bp(rng.standard_normal(n), 2500, 8000)) * env(n, 0.05, 0.8), L - 0.05, 0.10)
put(roar(TL + 3.5, 0.15, 0.6), L - 0.2, 0.42); put(thump(0.7, 40), L + TL, 0.18)
# the landing jet: approach roar growing, the trap (thump + hydraulic rush as the cable pays out)
tr, TT = C["trap"], C["TT"]
put(roar(6.0, 0.8, 0.05), tr - 6.0, 0.30, 0.2)
put(thump(0.6, 50), tr, 0.45); n = int((TT + 0.6) * SR); put(norm(bp(rng.standard_normal(n), 200, 1200)) * env(n, 0.05, 0.5), tr, 0.22)
put(roar(TT, 0.05, 0.8, 80, 900), tr, 0.18)
# the missed landing: touchdown, full power, away
b = C["bolt"]; put(roar(3.0, 0.7, 0.05), b - 3.0, 0.25); put(thump(0.3, 70), b, 0.2); put(roar(5.5, 0.05, 0.7), b, 0.45, -0.2)
# the lift's motor, the machinery deep below
l0, l1 = T["lift"]; n = int((l1 - l0) * SR); tt = np.arange(n) / SR; put((np.sin(2 * np.pi * 95 * tt) * 0.5 + norm(bp(rng.standard_normal(n), 300, 900)) * 0.3) * env(n, 0.2, 0.3), l0, 0.08)
x0, x1 = T["xin"]; n = int((x1 - x0) * SR); tt = np.arange(n) / SR; put((np.sin(2 * np.pi * 48 * tt) + 0.5 * np.sin(2 * np.pi * 96.5 * tt)) * env(n, 0.3, 0.3), x0, 0.06)

out = np.tanh(out * 1.1) * 0.9
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", round(N / SR, 1), "s, peak", round(float(np.abs(out).max()), 2))
