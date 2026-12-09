# Quake vs bullet train — sound design; every time is copied from the formula story.js uses for that picture.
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

import math
def heart(g=1.0):    # lub-dub: two low thumps 0.28 s apart
    n = int(0.6 * SR); tt = np.arange(n) / SR; s = np.zeros(n)
    for d, a in ((0.0, 1.0), (0.28, 0.7)):
        m = tt >= d; u = tt[m] - d; s[m] += np.sin(2 * np.pi * (55 + 25 * np.exp(-u * 30)) * u) * np.exp(-u / 0.07) * a
    return filt(s, 25, 400) * 0.9 * g
def zip_(d, g=1.0, f0=900, f1=2600):   # the strand running out: a rising filtered rush
    n = int(d * SR); tt = np.arange(n) / SR; x = filt(noise(n), 400, 7000) * np.sin(np.pi * tt / d) ** 1.5 * 0.35
    return x * g
def wind(d, g=1.0, lo=60, hi=900):
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), lo, hi) * np.minimum(1, np.minimum(tt / 0.6, (d - tt) / 0.6)).clip(0) * 0.12 * g
def boom(g=1.0):
    n = int(1.6 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * (48 + 30 * np.exp(-tt * 4)) * tt) * np.exp(-tt / 0.5) + filt(noise(n), 40, 300) * np.exp(-tt / 0.3) * 0.6) * 0.5 * g
def squish(g=1.0):
    n = int(0.12 * SR); tt = np.arange(n) / SR; return filt(noise(n), 300, 1800) * np.sin(np.pi * tt / 0.12) ** 2 * 0.25 * g

tt = np.arange(N) / SR
A_ = [(at("l5"), 0), (at("l8"), 14), (at("l11"), 15), (at("l13"), 17), (at("l14"), 38), (at("l15"), 60)]
def Tq(t):
    if t <= A_[0][0]: return 0.0
    for (a, x), (b, y) in zip(A_, A_[1:]):
        if t < b: return x + (y - x) * (t - a) / (b - a)
    return 60.0
kmh = lambda q: 320 if q < 16 else max(0, 320 - 2.9 * (q - 16))
def grind(d, g=1.0, f=2400):   # metal on metal: a screech with partials + noise
    n = int(d * SR); x = np.arange(n) / SR; w = 1 + 0.04 * np.sin(2 * np.pi * 7 * x)
    s = sum(np.sin(2 * np.pi * f * k * w * x + k) / k for k in (1, 1.51, 2.27)) * 0.12 + filt(noise(n), 2500, 9000) * 0.25
    return s * np.minimum(1, np.minimum(x / 0.05, (d - x) / 0.2)).clip(0) * g
def rumble(d, g=1.0, lo=20, hi=140):
    n = int(d * SR); x = np.arange(n) / SR; s = filt(noise(n), lo, hi) * (0.7 + 0.3 * np.sin(2 * np.pi * 1.3 * x)); return s * np.minimum(1, np.minimum(x / 0.8, (d - x) / 1.0)).clip(0) * g
def crack(g=1.0):
    n = int(1.2 * SR); x = np.arange(n) / SR
    return (filt(noise(n), 900, 9000) * env(n, 0.0005, 0.03) * 1.2 + filt(noise(n), 40, 600) * env(n, 0.002, 0.35) + np.sin(2 * np.pi * (38 + 40 * np.exp(-x * 6)) * x) * np.exp(-x / 0.6)) * 0.6 * g
def buzz(d, g=1.0):   # an electric arc on a 50 Hz east-Japan grid: crackle + 100 Hz buzz
    n = int(d * SR); x = np.arange(n) / SR; s = np.sign(np.sin(2 * np.pi * 100 * x)) * 0.15 + filt(noise(n), 1500, 12000) * (rng.random(n) < 0.02) * 3.0
    s += filt(noise(n), 300, 5000) * 0.3; return s * np.minimum(1, np.minimum(x / 0.01, (d - x) / 0.1)).clip(0) * g
def hum(d, g=1.0): n = int(d * SR); x = np.arange(n) / SR; return (np.sin(2 * np.pi * 100 * x) + 0.4 * np.sin(2 * np.pi * 200 * x)) * 0.05 * g * np.ones(n)
def hiss(d, g=1.0): n = int(d * SR); x = np.arange(n) / SR; return filt(noise(n), 1800, 11000) * np.exp(-x / (d * 0.4)) * np.minimum(1, x / 0.02) * 0.5 * g
def beep(f=1760, d=0.12, g=1.0): n = int(d * SR); x = np.arange(n) / SR; return np.sin(2 * np.pi * f * x) * np.minimum(1, np.minimum(x / 0.004, (d - x) / 0.02)).clip(0) * 0.18 * g
# ---- the train: a rolling bed whenever we are on/in the train, loudness with speed; louder outside, muffled inside
def train_bed(a, b, inside, g=1.0):
    n = int((b - a) * SR); x = np.arange(n) / SR + a
    sp = np.array([kmh(Tq(v)) for v in x[:: SR // 50]]); sp = np.interp(np.arange(n), np.arange(len(sp)) * (SR // 50), sp) / 320
    s = filt(noise(n), 40, 260 if inside else 1600) * (0.6 if inside else 0.9) + filt(noise(n), 2000, 7000) * (0.0 if inside else 0.25)
    s *= sp * np.minimum(1, np.minimum((x - a) / 0.08, (b - x) / 0.08)).clip(0); place(s * 0.35 * g, a)
SH = {   # shot windows copied from story.js
 "landO": (0.0, fr("l1", 0.55)),   # v2 opener: the E5 nose at 320, close
 "landA": (at("l2"), fr("l3", 0.42)), "cabA": (fr("l3", 0.42), at("l4")), "cabB": (fr("l5", 0.5), at("l6")), "landB": (at("l6"), fr("l6", 0.45)),
 "cabC": (at("l13"), at("l14")), "landC": (fr("l14", 0.3), at("l16")), "cabD": (at("l18"), DUR) }
for k, (a, b) in SH.items(): train_bed(a, b, k.startswith("cab"), 1.4 if k.startswith("cab") else 1.0)
# whooshes on the cuts
for c in [fr("l1", 0.55), at("l2"), at("l3"), fr("l3", 0.42), at("l4"), at("l5"), at("l6"), fr("l6", 0.45), at("l7"), at("l8"), fr("l8", 0.45), at("l9"), fr("l10", 0.4), at("l11"), fr("l11", 0.55), at("l12"), fr("l12", 0.27), fr("l12", 0.52), fr("l12", 0.78), at("l13"), at("l14"), fr("l14", 0.3), at("l15"), at("l16"), at("l17"), at("l18")]:
    place(whoosh(0.5, 600, 6000) * 0.35, c - 0.25, pan=0.3 if int(c) % 2 else -0.3)
# v2: the head-on approach in l6 roars past
place(whoosh(1.6, 200, 4000) * 0.6, fr("l6", 0.45) - 1.2)
# ---- l1: the sea floor tears
place(crack(1.0), fr("l1", 0.6)); place(rumble(3.5, 1.6), fr("l1", 0.58))
# ---- l4: the locked plates slip (uSnap from k .62)
place(rumble(2.0, 0.6, 20, 90), at("l4") + 0.3); place(crack(1.1), fr("l4", 0.64))
# ---- l5 → l15: the clock ticks on every whole quake-second
prev = 0
for i in range(int(at("l5") * 100), int(at("l17") * 100)):
    t0 = i / 100; q = int(Tq(t0))
    if q != prev and q <= 60: place(beep(2400, 0.03, 0.5), t0); prev = q
# ---- l7: P wave (a fast soft thud) then S wave (heavy rumble)
place(rumble(1.2, 0.7, 60, 300), fr("l7", 0.1)); place(rumble(4.0, 1.6, 18, 120), fr("l7", 0.45))
# ---- l8: P touches the sensor: blip; the seismometer feels it
place(beep(1320, 0.15, 1.0), fr("l8", 0.3)); place(rumble(2.0, 0.5, 40, 200), fr("l8", 0.45))
# ---- l9: the pick, the window, the estimate
place(beep(1760, 0.1), fr("l9", 0.15)); place(beep(1760, 0.1), fr("l9", 0.45)); place(beep(2093, 0.25, 1.2), fr("l9", 0.62)); place(beep(2637, 0.3, 1.2), fr("l9", 0.83))
# ---- l10 → l11: substation hum, the blade opens (k .15) with an arc, lights die
a, b = fr("l10", 0.4), fr("l11", 0.55); place(hum(b - a, 1.0), a)
op = at("l11") + 0.15 * (fr("l11", 0.55) - at("l11")); arc_end = at("l11") + (0.15 + 0.55 * 0.6) * (fr("l11", 0.55) - at("l11"))
place(thunk(1.2), op); place(buzz(arc_end - op, 0.9), op); place(thunk(0.8), arc_end)
# map: substations go dark (one click each)
for i in range(24): place(click(0.35), at("l11") + 1.0 + abs(i - 13) * 0.06)
# ---- l12: wire dies (panto hum cut), relay drops (clunk), brakes: air vent + disc squeal, the map dots turn red
place(train_bed and hum(0.5 + 0.0, 1.4), at("l12")); place(whoosh(1.0, 1500, 8000) * 0.5, fr("l12", 0.27) - 0.2)
place(thunk(1.0), fr("l12", 0.27) + 0.25 * (fr("l12", 0.52) - fr("l12", 0.27))); place(click(1.2), fr("l12", 0.27) + 0.27 * (fr("l12", 0.52) - fr("l12", 0.27)))
place(hiss(1.4, 1.0), fr("l12", 0.4)); place(grind(fr("l12", 0.78) - fr("l12", 0.52), 0.5, 3100), fr("l12", 0.52))
for i in range(27): place(click(0.25), fr("l12", 0.78) + i * 0.03)
# ---- l13: the cup slides
place(slide(1.4, 0.8), fr("l13", 0.2))
# ---- l14/l15: the S wave arrives: deep rumble under the train, the viaduct shudders
place(rumble(2.0, 1.0), at("l14") + 0.4); place(rumble(at("l16") - fr("l14", 0.3), 2.2, 16, 110), fr("l14", 0.3)); place(boom(0.8), fr("l14", 0.42))
# ---- l16: the wheel lifts (k .15), the guide rides the rail (k > .52): screech + sparks
place(thunk(0.9), fr("l16", 0.2)); place(grind(at("l17") - fr("l16", 0.52), 0.9, 1900), fr("l16", 0.52))
# ---- l17: the facts land
for k_ in (0.0, 0.34, 0.62): place(boom(0.35), fr("l17", k_))
out += filt(noise(N), 60, 700) * 0.004
out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
