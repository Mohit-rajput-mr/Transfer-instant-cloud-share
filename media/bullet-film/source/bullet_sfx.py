# The slow bullet — sound design; every time is copied from the formula story.js uses for that picture.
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


def crack(g=1.0):   # revolver shot in a hard room: supersonic-ish crack + muzzle boom + room slap
    n = int(1.8 * SR); tt = np.arange(n) / SR
    s = filt(noise(n), 1200, 14000) * env(n, 0.0002, 0.006) * 1.6
    s += np.sin(2 * np.pi * (70 + 120 * np.exp(-tt * 40)) * tt) * np.exp(-tt / 0.09) * 1.1
    s += filt(noise(n), 80, 1200) * env(n, 0.001, 0.07) * 0.9
    for d, a in ((0.031, 0.35), (0.057, 0.25), (0.09, 0.18)): m = int(d * SR); s[m:] += s[:n - m] * a * 0.5
    s += filt(noise(n), 200, 4000) * env(n, 0.02, 0.55) * 0.12
    return s * g
def ringrun(d, g=1.0):   # the bullet scraping round the steel ring: a rising metallic whine + ring resonance
    n = int(d * SR); tt = np.arange(n) / SR; f = 900 + 700 * tt / d
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25 + np.sin(2 * np.pi * np.cumsum(f * 2.73) / SR) * 0.08
    s += filt(noise(n), 2500, 9000) * 0.35
    s *= np.minimum(1, tt / 0.05) * np.minimum(1, (d - tt) / 0.05).clip(0)
    for fr_ in (1180, 2390, 3870): s += np.sin(2 * np.pi * fr_ * tt) * 0.05 * np.minimum(1, tt / 0.3)
    return s * 0.6 * g
def thud(g=1.0):   # hit: a dull body thump
    n = int(0.5 * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * (60 + 50 * np.exp(-tt * 30)) * tt) * np.exp(-tt / 0.08) + filt(noise(n), 100, 1500) * env(n, 0.001, 0.03) * 0.6) * g
def switch(g=1.0):   # big breaker: the room lights go out
    n = int(1.2 * SR); tt = np.arange(n) / SR
    s = filt(noise(n), 300, 6000) * env(n, 0.0005, 0.01) * 1.2 + np.sin(2 * np.pi * 55 * tt) * np.exp(-tt / 0.25) * 0.6
    s += filt(noise(n), 30, 200) * env(n, 0.003, 0.4) * 0.5
    return s * g
def drone(d, g=1.0, f=55):
    n = int(d * SR); tt = np.arange(n) / SR; e = np.minimum(1, np.minimum(tt / 1.0, (d - tt) / 1.0)).clip(0)
    s = np.sin(2 * np.pi * f * tt) * 0.5 + np.sin(2 * np.pi * f * 1.5 * tt + 0.3) * 0.18 + filt(noise(n), 40, 300) * 0.15
    return s * e * 0.35 * g
def tick(g=1.0, f=3200):
    n = int(0.05 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.004) + filt(noise(n), 3000, 12000) * env(n, 0.0003, 0.003) * 0.4) * 0.35 * g
def hitbass(g=1.0):
    n = int(2.0 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * (42 + 40 * np.exp(-tt * 8)) * tt) * np.exp(-tt / 0.7) + filt(noise(n), 30, 250) * np.exp(-tt / 0.2) * 0.5) * 0.7 * g
def riser(d, g=1.0):
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), 300, 9000) * (tt / d) ** 2 * 0.35 * g
def swell(d, g=1.0):   # warm chord swell (future self)
    n = int(d * SR); tt = np.arange(n) / SR; e = np.sin(np.pi * np.minimum(1, tt / d)) ** 1.2
    s = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((110, 0.4), (164.8, 0.3), (220, 0.25), (277.2, 0.15), (329.6, 0.12)))
    return s * e * 0.3 * g
T0 = fr("l1", 0.3); T1 = fr("l2", 0.75); T2 = T1 + 0.12
place(drone(T0, 0.5, 49), 0.0)                       # room tone
place(tick(0.6, 1800), T0 - 0.35)                    # hammer cocked
place(crack(1.0), T0); place(ringrun(T1 - T0 - 0.05, 0.9), T0 + 0.04)
place(whoosh(0.35, 600, 9000), T1 - 0.1); place(thud(1.0), T2)
place(hitbass(0.6), fr("l3", 0.32))                  # cut to black
for i in range(26): place(tick(0.25, 2600), fr("l3", 0.32) + i * (at("l4") - fr("l3", 0.32)) * 0.75 / 26)   # typing
place(switch(1.0), at("l4"))
place(drone(at("l11") - at("l4"), 0.9, 41.2), at("l4"))
for k in range(30): place(tick(0.18), at("l4") + 0.4 + k * (at("l5") - at("l4") - 0.4) / 30)     # day counter
for k_ in (0.0, 0.33, 0.62): place(whoosh(0.4, 200, 3000), fr("l5", k_) - 0.15); place(tick(0.6, 2200), fr("l5", k_) + 0.1)
place(riser(at("l7") - fr("l6", 0.3), 0.7), fr("l6", 0.3))
place(hitbass(1.0), at("l7")); place(crack(0.25), at("l7"))
for i in range(24): place(tick(0.12, 3000), at("l8") + i * 1.4 / 24)                  # people appear
place(tick(0.5, 1500), fr("l9", 0.3)); place(hitbass(0.5), fr("l9", 0.55))
place(tick(0.6, 1200), at("l10") + 0.1)
place(riser(1.2, 0.5), fr("l11", 0.25)); place(swell(at("end") - at("l11"), 0.9), at("l11"))
for k_ in (0.0, 0.28, 0.56): place(tick(0.5, 2000), fr("l12", k_) + 0.1)
for k in range(66): place(tick(0.15, 2800), at("l13") + k * (fr("l13", 0.6) - at("l13")) / 66)
place(hitbass(0.5), fr("l13", 0.6))
out += filt(noise(N), 60, 700) * 0.003
out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
