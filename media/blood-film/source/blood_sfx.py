# Blood vessels — sound design; every time is copied from the formula story.js uses for that picture.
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
tt = np.arange(N) / SR; out += filt(noise(N), 80, 900) * 0.006
# ---- l1: vessels step out (fr .15–.5), fall into a heap and coil (fr .7 → l2)
place(whoosh(1.4, 300, 4000) * 0.8, fr("l1", 0.15)); place(slide(1.0, 0.6), fr("l1", 0.2))
for i in range(7): place(squish(0.9), fr("l1", 0.7) + i * (at("l2") - fr("l1", 0.7)) / 7, pan=0.4)
place(wind(at("l2") + 2, 0.7), 0.0)
# ---- l2: lead (at+0 → +1.2), whole field (at+0.5 → fr .75), camera rise, "≈ 100 m"
place(zip_(1.2, 0.8), at("l2")); place(zip_(fr("l2", 0.75) - at("l2") - 0.5, 1.0), at("l2") + 0.5); place(whoosh(2.5, 200, 3000) * 0.7, at("l2") + 0.2); place(ding(1320, 0.8), fr("l2", 0.55))
# ---- l3: cut to the vessel body; heartbeat (story: beat = sin(t·7.3)^6 → peaks at t = (π/2 + 2πn)/7.3)
place(whoosh(0.8, 500, 6000), at("l3") - 0.35)
n0 = math.ceil((at("l3") * 7.3 - math.pi / 2) / (2 * math.pi)); tb = (math.pi / 2 + 2 * math.pi * n0) / 7.3
while tb < at("l4"): place(heart(0.9), tb - 0.05); tb += 2 * math.pi / 7.3
place(ding(1500, 0.6), fr("l3", 0.3))
# ---- l4: inside the capillary: low flow rumble, a squish for each red cell passing (speed 14 µm/s, every 9.5 µm)
place(wind(at("l5") - at("l4"), 1.6, 40, 300), at("l4")); place(whoosh(0.9, 800, 8000), at("l4") - 0.4)
x = at("l4") + 0.3
while x < at("l5"): place(squish(0.7), x, pan=0.2); x += 9.5 / 14
# ---- l5: the body winds into a ball (→ fr .4), flash; New York: wind, strand rises
tb5 = fr("l5", 0.4); place(whoosh(tb5 - at("l5"), 300, 5000), at("l5")); place(boom(0.9), tb5 - 0.05); place(wind(at("l6") - tb5 + 0.5, 1.5, 100, 2000), tb5); place(zip_(at("l6") - tb5, 0.9), tb5 + 0.3)
# ---- l6: globe to the Grand Canyon (→ fr .45), cut to the canyon
tb6 = fr("l6", 0.45); place(whoosh(1.2, 200, 3000), at("l6") - 0.3); place(zip_(tb6 - at("l6"), 0.8), at("l6")); place(whoosh(0.8, 500, 6000), tb6 - 0.3); place(wind(at("l7") - tb6 + 0.4, 1.8, 80, 1500), tb6); place(zip_(at("l7") - tb6, 0.8), tb6)
# ---- l7: round the globe; a tick when each place name changes
place(whoosh(1.0, 300, 5000), at("l7") - 0.3); place(zip_(at("l8") - at("l7"), 0.5), at("l7"))
# ---- l8: the loop closes at New York (fr .5) + counter; the strand comes back down round the man; flash at l9 − 0.05
place(ding(1760, 1.0), fr("l8", 0.45)); place(whoosh(at("l9") - fr("l8", 0.3), 200, 4000) * 1.2, fr("l8", 0.3)); place(boom(0.7), at("l9") - 0.08)
# ---- l9: more loops: counters change at kk = 1, 2, 3 (kk = prog(t, at+0.2, end+0.6)·3)
for i in (1, 2, 3): place(ding(1320 + 220 * i, 0.9), at("l9") + 0.2 + (L["l9"]["dur"] + 0.4) * i / 3 - 0.02)
place(zip_(L["l9"]["dur"] + 0.4, 0.6), at("l9") + 0.2)
# ---- l10: a soft swell under the number
n = int(3 * SR); x = np.arange(n) / SR; place((np.sin(2 * np.pi * 220 * x) + 0.5 * np.sin(2 * np.pi * 330 * x)) * np.sin(np.pi * x / 3) ** 2 * 0.06, at("l10"))
# ---- l11: back on the field: the heartbeat (beat = sin((t − at)·6.6)^8), wind, fading out with the film
place(wind(DUR - at("l11"), 0.8), at("l11")); place(whoosh(1.0, 300, 4000), at("l11") - 0.3)
tb = at("l11") + (math.pi / 2) / 6.6; k = 0
while tb < DUR - 1.0: place(heart(0.8 * max(0.2, 1 - k * 0.05)), tb - 0.05); tb += 2 * math.pi / 6.6; k += 1
out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
