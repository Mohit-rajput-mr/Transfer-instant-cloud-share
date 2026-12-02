# 300 hens — sound design. Every animal sound is synthesised from its acoustics (no samples); every time is copied
# from the formula story.js uses for that picture.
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
def formant(x, fs, bws, gains):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); H = np.zeros_like(f)
    for fc, bw, g in zip(fs, bws, gains): H += g / (1 + ((f - fc) / (bw / 2)) ** 2)
    return np.fft.irfft(X * H, len(x))
def cluck(g=1.0, f0=420, dur=0.11, rough=0.25, seed=0):   # a hen's "buk": a pulse train at f0 with a fast falling pitch, through the vocal tract formants
    r = np.random.default_rng(seed); n = int(dur * SR); tt = np.arange(n) / SR
    f = f0 * (1.25 - 0.45 * tt / dur) * (1 + 0.04 * r.standard_normal()); ph = np.cumsum(f) / SR
    src = np.sign(np.sin(2 * np.pi * ph)) * (1 + rough * r.standard_normal(n)) ; env = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 0.6 * np.exp(-tt / (dur * 0.8))
    y = formant(src * env, [900, 1900, 3100], [500, 700, 900], [1.0, 0.7, 0.3]); return y / (np.abs(y).max() + 1e-9) * 0.35 * g
def bawk(g=1.0, seed=0):   # the "buk-buk-bu-KAAAWK" after laying / alarm
    out2 = np.zeros(int(1.2 * SR)); t0 = 0
    for k, (f0, d) in enumerate([(430, 0.07), (440, 0.07), (450, 0.07), (520, 0.38)]): c = cluck(1.0, f0, d, 0.35, seed + k); i = int(t0 * SR); out2[i:i + len(c)] += c; t0 += d + 0.06
    return out2 * g
def murmur(d, g=1.0, n=40, seed=1):   # a contented flock: many soft clucks and trills at random
    r = np.random.default_rng(seed); o = np.zeros(int(d * SR))
    for k in range(int(n * d)): c = cluck(r.uniform(0.15, 0.5), r.uniform(330, 520), r.uniform(0.06, 0.13), 0.3, seed * 100 + k); i = int(r.uniform(0, d - 0.2) * SR); o[i:i + len(c)] += c * (0.6 + 0.4 * np.sin(np.pi * i / len(o)))
    return o * g
def hawk(g=1.0):   # red-tailed hawk: a hoarse descending "kee-eeee-arr", ~2.5 s, 3 kHz falling to 1.8 kHz with noisy roughness
    n = int(2.4 * SR); tt = np.arange(n) / SR; f = 3100 - 1300 * (tt / 2.4) ** 1.5; ph = np.cumsum(f) / SR
    s = np.sin(2 * np.pi * ph) + 0.5 * np.sin(4 * np.pi * ph); s *= (1 + 0.6 * filt(noise(n), 50, 400)); env = np.minimum(1, tt / 0.15) * np.exp(-((tt - 0.7) / 1.1) ** 2)
    return filt(s * env, 1200, 6000) * 0.22 * g
def crickets(d, g=1.0):   # field crickets: 4.5 kHz carrier, 3 pulses per chirp, ~2 chirps/s
    n = int(d * SR); tt = np.arange(n) / SR; car = np.sin(2 * np.pi * 4500 * tt); chirp = ((tt * 2.1) % 1 < 0.12) * (np.sin(2 * np.pi * 30 * tt) > 0)
    return filt(car * chirp, 3000, 7000) * 0.05 * g
def rake(g=1.0):   # a hen's foot raking dry soil
    n = int(0.12 * SR); return (filt(noise(n), 1500, 9000) * env(n, 0.002, 0.03) + filt(noise(n), 200, 1200) * env(n, 0.001, 0.02) * 0.6) * 0.4 * g
def flutter(d, g=1.0):   # wing flaps in a dust bath: noise amplitude-modulated at ~12 Hz
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), 300, 4000) * (0.5 + 0.5 * np.sin(2 * np.pi * 12 * tt)) ** 2 * np.sin(np.pi * tt / d) * 0.25 * g
def pellets(d, g=1.0, rate=600):   # granular pour: hundreds of tiny clicks with a hiss under them
    n = int(d * SR); o = filt(noise(n), 2000, 8000) * 0.03; r = np.random.default_rng(3)
    for k in range(int(rate * d)): i = int(r.uniform(0, d) * SR); m = int(0.004 * SR); o[i:i + m] += filt(noise(m), 2500, 9000)[:len(o[i:i + m])] * r.uniform(0.05, 0.2)
    return o * np.sin(np.pi * np.arange(n) / n) ** 0.5 * g
def latch(g=1.0):
    n = int(0.25 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 2200 * tt) * np.exp(-tt / 0.01) + np.sin(2 * np.pi * 900 * tt) * np.exp(-tt / 0.03) * 0.6 + filt(noise(n), 1000, 6000) * env(n, 0.0005, 0.01)) * 0.45 * g
def creak(d=0.9, g=1.0):
    n = int(d * SR); tt = np.arange(n) / SR; f = 180 + 60 * np.sin(2 * np.pi * 1.3 * tt); s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (1 + 0.5 * noise(n) * 0.2)
    return formant(s * np.sin(np.pi * tt / d), [600, 1400], [200, 300], [1, 0.6]) * 0.08 * g
def engine(d, g=1.0, approach=0.5):   # a pickup passing: firing harmonics (~35 Hz × 4 cyl) + tyre noise, Doppler + distance
    n = int(d * SR); tt = np.arange(n) / SR; x = (tt / d - approach) * 40; dist = np.sqrt(x ** 2 + 16); v = 12
    dop = 1 + (-np.sign(x) * v / 343) * 0.8; f = 70 * dop; ph = np.cumsum(f) / SR
    s = sum(np.sin(2 * np.pi * k * ph) / k for k in range(1, 7)) + filt(noise(n), 300, 2500) * 0.8
    return s / dist * 2.5 * 0.2 * g
tt = np.arange(N) / SR
# ---- outdoor bed: wind + a contented flock, all film (quieter at night), crickets at night (l10 second half, l11–l12, l28–l29)
out += filt(noise(N), 60, 700) * 0.008
place(murmur(DUR, 0.5, 6, 2), 0)
place(crickets(end("l12") - fr("l10", 0.5) + 1, 1), fr("l10", 0.5)); place(crickets(at("l30") - fr("l28", 0.4), 1), fr("l28", 0.4))
# ---- l1–l3: a few hens, then 300 (louder flock as they pour out: n = 3 → 300 over l2), the fence boards fall (each a thud)
place(cluck(0.6, 430, 0.1, 0.25, 1), fr("l1", 0.5)); place(cluck(0.5, 470, 0.09, 0.25, 2), fr("l1", 0.7))
place(murmur(end("l3") - at("l2") + 1, 1.0, 30, 5), at("l2"))
tb3 = fr("l3", 0.45)
for k in range(24): place(thunk(0.35), tb3 + 0.35 + (k * 0.618 % 1) * 0.6 + 0.25, pan=-0.6 + 1.2 * (k * 0.37 % 1))
place(bawk(0.5, 9), tb3 + 0.2)
# ---- l7: raking dirt (rakes every 0.4 s from at(l7), as story.js); l8 the netting (a whoosh) and the flock walking
for r in range(12): place(rake(1.0), at("l7") + r * 0.4, pan=0.2 if r % 2 else -0.2)
place(whoosh(1.0, 300, 4000), at("l8") + 0.2)
# ---- l10: the hawk (its call as it circles, alarm bawks when it dives at fr .3), then night
place(hawk(1.0), at("l10") + 0.1); place(bawk(0.8, 21), fr("l10", 0.32)); place(bawk(0.6, 22), fr("l10", 0.36), pan=0.5)
# ---- l11: the shed rises (rumble), the cloth (a rattle), the bolt + hook (latch clicks), digging (rakes), l12 calm
place(whoosh(1.4, 80, 1200) * 1.5, at("l11"))
ta, tbb, tc = fr("l11", 0.2), fr("l11", 0.45), fr("l11", 0.65)
place(latch(0.8), ta + 0.3); place(latch(1.0), tbb + 0.3); place(latch(0.7), tbb + 0.6)
for r in range(10): place(rake(0.8), tc + r * 0.25, pan=-0.3)
# ---- l14: hens hop onto the roosts (wing flaps), l16–l17 a hen lays: the egg-song
for i in range(8): place(flutter(0.25, 0.5), at("l14") + i * 0.05 * 5, pan=(i % 3 - 1) * 0.4)
place(bawk(0.7, 31), fr("l17", 0.7))
# ---- l19: winter wind; l21 the timer clicks over and the bulb comes on (fr .3)
place(filt(noise(int(4 * SR)), 200, 2500) * 0.05, at("l19")); place(latch(0.4), fr("l21", 0.3))
# ---- l22: the feeders/waterers drop in (12 + 5 taps over fr 0 → .4), the pecking-order squabble (fr .6)
for i in range(17): place(click(0.6), at("l22") + (L["l22"]["dur"] * 0.4) * i / 17, pan=(i % 5 - 2) * 0.2)
place(bawk(0.7, 41), fr("l22", 0.6)); place(flutter(0.5, 0.8), fr("l22", 0.62))
# ---- l23: the bag tips (at+0.3 → +1.2) and the pellets pour (from at+1.0, 260 × 8 ms)
place(slide(0.8, 0.6), at("l23") + 0.3); place(pellets(260 * 0.008 + 0.4, 1.0), at("l23") + 1.0)
# ---- l26–l27: the dust bath (rakes + flutter every 0.35 s)
for r in range(14): place(flutter(0.3, 0.7), at("l26") + r * 0.35); place(rake(0.6), at("l26") + r * 0.35 + 0.1)
# ---- l28–l29: dusk, the door swings shut (fr .35 → .5) and latches, the count ticks
place(creak(0.9, 1.0), fr("l29", 0.35)); place(latch(1.0), fr("l29", 0.5))
for i in range(12): place(click(0.25), fr("l29", 0.55) + i * (L["l29"]["dur"] * 0.25) / 12)
# ---- l31–l32: the egg stand; the truck passes (z from PD/2−14 to PD/2+40 over l32: closest ≈ 35 % through)
place(engine(L["l32"]["dur"] + 1.5, 1.0, 0.4), at("l32"))
out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
