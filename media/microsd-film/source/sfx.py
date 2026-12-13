# Sound design for the microSD film, synthesized (no samples), cued from the picture (sfx_cues.json via dump_cues.cjs):
# a soft lift as the card leaves the fingertip, an airy whoosh as the parts float apart, eight small ticks as the chips settle
# back into their stack, a fine scribe as the block is cut, slides for each part pulled out (block, chunk, cell), a crackle of
# electrons while writing, a quiet hum while the read current flows, and the parts clicking home at the end.
# No metallic ring; slight bass lift only (VIDEO_PLAYBOOK). Writes extra.wav (48 kHz stereo); kit/synth.py mixes it.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
C = json.load(open("sfx_cues.json")); T, R = C["T"], C["R"]
N = int(C["duration"] * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(5)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
def put(sig, t0, g=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    out[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; out[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
def whoosh(d, lo=300, hi=2500, up=True):
    n = int(d * SR); x = rng.standard_normal(n); f = np.linspace(0, 1, n); f = f if up else f[::-1]
    a = bp(x, lo, lo * 2) * (1 - f) + bp(x, hi / 2, hi) * f; return a * env(n, 0.45, 0.5) / (np.abs(a).max() + 1e-9)
def tick(f=2400, d=0.05):
    n = int(d * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) * 0.4 + bp(rng.standard_normal(n), 1500, 5000)) * np.exp(-tt * 90)
def thump(d=0.25, f=70):
    n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt * (1 - 0.3 * tt / d)) * np.exp(-tt * 18)
def slide(d, lo=180, hi=900):
    n = int(d * SR); a = bp(rng.standard_normal(n), lo, hi); return a * env(n, 0.3, 0.6) / (np.abs(a).max() + 1e-9)

put(whoosh(1.2, 200, 1200), T["lower"][0], 0.25)                   # card lifts off the fingertip
put(whoosh(0.9, 400, 4000), T["xray"][0], 0.12)                    # body turns to glass
put(whoosh(1.8, 250, 2200), T["apart"][0] - 0.1, 0.35)             # parts float apart
put(thump(), T["apart"][1], 0.25)
for i in range(8): put(tick(2000 + 90 * i), T["close"][0] + 0.25 + i * (T["close"][1] - T["close"][0] - 0.3) / 8, 0.18, -0.3 + 0.08 * i)
n = int(0.7 * SR); put(bp(rng.standard_normal(n), 3000, 9000) * env(n, 0.1, 0.4), T["cut"] - 0.35, 0.10)   # the cut
put(slide(1.6), T["lift"][0], 0.30); put(thump(0.3, 60), T["lift"][1] - 0.1, 0.18)
put(slide(1.0, 400, 1600), T["slice"][0], 0.22, 0.3)
put(slide(1.0, 300, 1200), T["chunk"][0], 0.25, -0.2)
put(slide(0.8, 500, 2000), T["cellOut"][0], 0.22, 0.2)
for i in range(6): put(tick(1400 + 150 * i, 0.04), T["open"][0] + 0.5 + i * 0.28, 0.13, -0.4 + 0.16 * i)   # rings named
put(whoosh(0.8, 300, 1500, False), T["shut"][0], 0.15)
# writing: a soft crackle of electrons tunnelling in (sparse ticks)
w0, w1 = T["write"]; k = w0
while k < w1: put(tick(3200 + rng.uniform(-600, 600), 0.015), k, 0.06 * rng.uniform(0.5, 1), rng.uniform(-0.5, 0.5)); k += rng.uniform(0.04, 0.12)
# levels: one small step per charge level
for i in range(8): put(tick(900 + 120 * i, 0.06), C["lvA"] + i * (C["lvB"] - C["lvA"]) / 8, 0.12)
# read current: a quiet electric hum with a slow shimmer
a, b = C["flow"]; n = int((b - a) * SR); tt = np.arange(n) / SR
hum = (np.sin(2 * np.pi * 110 * tt) * 0.5 + np.sin(2 * np.pi * 220 * tt) * 0.25 + 0.15 * bp(rng.standard_normal(n), 2000, 6000)) * (0.7 + 0.3 * np.sin(2 * np.pi * 3 * tt))
put(hum * env(n, 0.1, 0.2), a, 0.07)
# the way home: slides, the shell clicks back, the card settles on the fingertip
put(slide(1.0, 300, 1200), R["chunk"][0], 0.2); put(slide(1.0, 400, 1600), R["front"][0], 0.18); put(slide(1.2), R["sink"][0], 0.22)
put(whoosh(1.2, 250, 2200, False), R["shell"][0], 0.3); put(tick(1800, 0.07), R["shell"][1] - 0.05, 0.25); put(thump(0.3, 80), R["shell"][1] - 0.05, 0.2)
put(whoosh(1.4, 200, 1000, False), R["lift"][0], 0.2)
out /= max(1.0, np.abs(out).max() / 0.9)
w = wave.open("extra.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out.T * 32767).astype(np.int16).tobytes()); w.close(); print("extra.wav", N / SR)
