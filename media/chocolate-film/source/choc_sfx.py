# Infinite chocolate — sound design, timed from the same formulas as story.js (playTrick: cut 1 at k 0.02–0.24,
# cut 2 at k 0.26–0.42, swap 0.44–0.72, the extra square pops at k 0.86 and lands on the pile at ~k 0.95).
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); rng = np.random.default_rng(5)
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
lerp = lambda a, b, k: a + (b - a) * k
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) < 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]
    out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.6); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.6)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
noise = lambda n: rng.standard_normal(n)
def snap(g=1.0):   # chocolate snapping: a sharp dry crack + a few crumbs
    n = int(0.35 * SR); s = filt(noise(n), 1500, 12000) * env(n, 0.0005, 0.018) * 1.4 + filt(noise(n), 300, 3000) * env(n, 0.001, 0.05) * 0.5
    for k in range(4): c = int(rng.uniform(0.03, 0.2) * SR); m = int(0.02 * SR); s[c:c + m] += filt(noise(m), 2000, 10000) * env(m, 0.0003, 0.004) * 0.4
    return s * g
def thunk(g=1.0):  # knife on the board
    n = int(0.25 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / 0.03) + filt(noise(n), 200, 2500) * env(n, 0.001, 0.02)) * g
def slide(d, g=1.0):   # a piece sliding on the board
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), 800, 6000) * np.sin(np.pi * tt / d) ** 2 * 0.25 * g
def ding(f=1320, g=1.0):
    n = int(0.9 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.01 * tt)) * env(n, 0.003, 0.25) * 0.25 * g
def click(g=1.0):
    n = int(0.08 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt / 0.006) + filt(noise(n), 1500, 8000) * env(n, 0.0005, 0.006)) * 0.5 * g
def whoosh(d=0.6, lo=300, hi=5000):
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), lo, hi) * np.sin(np.pi * tt / d) ** 2 * 0.3
K = dict(d0=0.02, d1=0.24, v0=0.27, v1=0.43, m0=0.46, m1=0.72, s0=0.75, s1=0.86, p1=1.0)   # same as story.js
def stroke(ta, tb, g=1.0):     # knife: comes down (45 %), rocks through, lifts — crunch while the edge is in the chocolate
    place(thunk(0.55 * g), ta + 0.42 * (tb - ta)); place(snap(g), ta + 0.36 * (tb - ta)); place(snap(0.55 * g), ta + 0.5 * (tb - ta), pan=0.3)
def trick(i, ta, tb, g=1.0, diag=False):
    T = lambda k: ta + k * (tb - ta)
    if diag: stroke(T(K["d0"]), T(K["d1"]), g)
    stroke(T(K["v0"]), T(K["v1"]), g)
    place(slide((tb - ta) * (K["m1"] - K["m0"]), g), T(K["m0"])); place(whoosh((tb - ta) * 0.24, 500, 5000) * g, T(K["m0"] + 0.02), pan=-0.5)
    place(click(0.8 * g), T(K["m1"]), pan=-0.4)
    stroke(T(K["s0"]), T(K["s1"]), 0.8 * g); place(ding(1320 + 110 * i, g), T(K["s1"] + 0.02)); place(click(g), T(K["p1"] - 0.01), pan=0.5)
tt = np.arange(N) / SR; out += filt(noise(N), 80, 900) * 0.01
trick(0, 0.5, end("l1") + 2.8, diag=True)
trick(1, at("l2") + 0.1, end("l2") + 2.2)
tm = (at("l3") + at("l4")) / 2; trick(2, at("l3"), tm - 0.05, 0.85); trick(3, tm, at("l4") - 0.05, 0.85)
n = int(1.0 * SR); x = np.arange(n) / SR; place(np.sin(2 * np.pi * np.cumsum(600 - 380 * x) / SR) * env(n, 0.01, 0.5) * 0.25, at("l4") + 0.6)
place(slide(2.4, 0.8), at("l5") + 0.8); place(click(0.8), at("l5") + 2.0); place(click(0.8), at("l5") + 3.2)
for i in range(4): place(ding(1500 + 120 * i, 0.5), at("l6") + 0.4 + i * 0.25)
for i in range(4): place(whoosh(0.9, 600, 6000) * 0.6, at("l7") + 0.3 + i * 0.35); place(click(1.1), at("l7") + 1.5 + i * 0.35, pan=0.3)
place(ding(1760, 1.2), fr("l7", 0.45))
place(ding(1320, 0.9), at("l8") + 0.2); place(ding(1980, 0.7), at("l8") + 0.35)
ta, tb = at("l9"), at("end") - 0.2; d = (tb - ta) / 5
for i in range(5): trick(1 + i, ta + i * d, ta + (i + 1) * d - 0.02, 0.75)
out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
