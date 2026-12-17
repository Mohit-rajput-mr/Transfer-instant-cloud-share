# The film's own sounds and music, synthesized (no samples). Cue times come from story.js (tcues.json) and the voice (vo/lines.json).
#   extra.wav  (48 kHz stereo) — sound design: sea surface, the dive (vents roar, water floods in), the blow (high-pressure air),
#              hull creaks on the way down, reactor hum + steam + turbine whine, electrolysis bubbles, cavitation crackle vs the slow
#              propeller, the distant ship heard on sonar, the mast breaking the surface, the warship passing overhead.
#   music.wav  (48 kHz stereo) — a slow, deep bed in D minor (pads + sub + soft bell) that darkens with depth.
import json, wave
import numpy as np
SR = 48000
X = json.load(open("tcues.json")); T = X["T"]; DUR = X["dur"]
L = {l["key"]: l for l in json.load(open("vo/lines.json"))["lines"]}
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
N = int(SR * DUR); t_all = np.arange(N) / SR; rng = np.random.default_rng(5)
out = np.zeros((2, N))

def lp(x, k):
    k = max(1, int(k)); c = np.cumsum(np.concatenate([[0], x])); y = (c[k:] - c[:-k]) / k; return np.concatenate([y, np.full(k - 1, y[-1])])
def lp1(x, fc):   # one-pole low-pass (fc may be an array)
    a = np.exp(-2 * np.pi * np.broadcast_to(fc, x.shape) / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = a[i] * s + (1 - a[i]) * x[i]; y[i] = s
    return y
def seg(d): return np.arange(int(d * SR)) / SR
def noise(n, k=1): x = lp(rng.standard_normal(n), k); return x / (np.abs(x).max() + 1e-9)
def env(n, a, r): e = np.ones(n); a, r = max(1, int(a * SR)), max(1, int(r * SR)); e[:a] *= np.linspace(0, 1, a)[:n]; e[-r:] *= np.linspace(1, 0, r)[-min(r, n):]; return e
def place(sig, t0, g=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N: return
    if i < 0: sig = sig[-i:]; i = 0
    s = sig[: N - i]; out[0, i:i + len(s)] += s * g * (1 - pan); out[1, i:i + len(s)] += s * g * (1 + pan)
def win(t, a, b, fi, fo): return np.clip((t - a) / fi, 0, 1) * np.clip((b - t) / fo, 0, 1)
def bubbles(d, rate, f0=500, f1=1600, g=1.0):   # each bubble: a short rising-pitch sine blip (the Minnaert resonance)
    n = int(d * SR); y = np.zeros(n); k = int(rate * d)
    for _ in range(k):
        i = rng.integers(0, max(1, n - 4000)); f = rng.uniform(f0, f1); tt = seg(rng.uniform(0.02, 0.06))
        y[i:i + len(tt)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 2.5 * tt / tt[-1])) / SR) * np.exp(-tt * 60) * rng.uniform(0.3, 1)
    return y * g

# ---- ambience: open sea above water, a low muffled ocean below (darker with depth); near silence in the deep dark
sub_y = None
surf = noise(N, 6) * 0.5 + noise(N, 40) * 0.8
swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t_all) * np.sin(2 * np.pi * 0.07 * t_all + 1)
under0 = T["dive"] + 0.8
place(surf * swell * np.clip((under0 - t_all) / 1.0, 0, 1) * 0.10, 0)                        # waves on the surface
deep = noise(N, 300) * 1.0 + noise(N, 90) * 0.4
k_under = np.clip((t_all - T["dive"] - 0.3) / 1.2, 0, 1) * (1 - win(t_all, fr("s22", 0.62), end("s22") + 0.05, 0.25, 0.25))
dark = win(t_all, T["dark"], T["up0"], 1.2, 1.5)
place(deep * k_under * (0.9 - 0.55 * dark) * 0.35, 0)
place(surf * swell * win(t_all, fr("s22", 0.62), end("s22") + 0.05, 0.25, 0.25) * 0.12, 0)     # the mast camera hears the sea up top (wind + wash)

# ---- the dive: vents open (a roar of escaping air), then sea floods in through the holes (rumble + bubbles)
d = T["sunk"] - T["dive"]; tt = seg(d + 1.0)
roar = noise(len(tt), 3) * env(len(tt), 0.05, 1.2) * np.exp(-tt * 0.6); place(roar, T["dive"], 0.22, 0.1)
flood = noise(len(tt), 80) * env(len(tt), 0.4, 1.0); place(flood, T["dive"] + 0.3, 0.35, -0.1)
place(bubbles(d + 1.0, 90, 300, 1200), T["dive"] + 0.4, 0.12)
place(np.sin(2 * np.pi * 70 * tt) * env(len(tt), 0.05, 0.4) * np.exp(-tt * 3), T["dive"], 0.25)   # the valves thump open
# ---- the blow: a hard high-pressure hiss, water pushed out
d = T["risen"] - T["blow"]; tt = seg(d + 0.6)
hiss = noise(len(tt), 1) * env(len(tt), 0.08, 0.6); place(hiss, T["blow"], 0.14, 0.15)
place(noise(len(tt), 60) * env(len(tt), 0.3, 0.6), T["blow"] + 0.2, 0.3)
place(bubbles(d + 0.6, 120, 250, 900), T["blow"] + 0.2, 0.12)
# ---- trim pumps: a soft electric hum while water moves fore ↔ aft
tt = seg(L["s4"]["dur"]); place((np.sin(2 * np.pi * 120 * tt) * 0.6 + np.sin(2 * np.pi * 240 * tt) * 0.3) * env(len(tt), 0.4, 0.6), at("s4"), 0.035, -0.2)
# ---- the descent: the hull groans and ticks as the pressure grows
for i, tc in enumerate(np.linspace(at("s5") + 0.5, end("s7"), 9)):
    tt = seg(1.6); f = rng.uniform(55, 95); g = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.25 * np.sin(2 * np.pi * 0.7 * tt))) / SR)
    g = g * (1 + 0.5 * noise(len(tt), 20)) * env(len(tt), 0.3, 0.8); place(g, tc, 0.12 + 0.02 * i, rng.uniform(-0.4, 0.4))
    tt2 = seg(0.08); place(np.sin(2 * np.pi * rng.uniform(1800, 3200) * tt2) * np.exp(-tt2 * 70), tc + 0.9, 0.05, rng.uniform(-0.5, 0.5))
# ---- the plant: reactor coolant pump hum, steam hiss, turbine whine, the shaft
a0, a1 = at("s9") + 1.0, end("s12") + 0.4; tt = seg(a1 - a0)
place((np.sin(2 * np.pi * 60 * tt) * 0.7 + np.sin(2 * np.pi * 180 * tt) * 0.2) * env(len(tt), 0.8, 0.8), a0, 0.08)
s0 = fr("s11", 0.0); tt = seg(a1 - s0); place(noise(len(tt), 2) * env(len(tt), 0.5, 0.8) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.5 * tt)), s0, 0.05, -0.2)
w = 2 * np.pi * np.cumsum(np.linspace(900, 1500, len(tt))) / SR; place((np.sin(w) + 0.3 * np.sin(2 * w)) * env(len(tt), 1.0, 0.8), s0, 0.012, 0.2)
# ---- electrolysis: fine fizz of bubbles in the cell, hydrogen burbling out over the side
a0, a1 = at("s13") - 0.3, end("s14"); place(bubbles(a1 - a0, 220, 1500, 4200) * env(int((a1 - a0) * SR), 0.5, 0.5), a0, 0.07, -0.15)
place(bubbles(end("s14") - at("s14"), 40, 300, 900), at("s14"), 0.12, 0.2)
# ---- silence: the sound wave (one soft low "whoom" per ring), cavitation crackle vs the slow quiet propeller
for i in range(3):
    tt = seg(1.4); place(np.sin(2 * np.pi * np.cumsum(140 * np.exp(-tt * 1.2) + 50) / SR) * np.exp(-tt * 2.5), fr("s16", 0.1) + i * 1.5, 0.12)
a0, a1 = T["fast"], T["slow"]; n = int((a1 - a0) * SR); cr = np.zeros(n)
for i in rng.integers(0, n - 2000, int((a1 - a0) * 380)):
    tt = seg(rng.uniform(0.002, 0.006)); cr[i:i + len(tt)] += noise(len(tt), 1) * np.exp(-tt * 900) * rng.uniform(0.3, 1)
tt = seg(a1 - a0); thr = np.sin(2 * np.pi * 22 * 3 * tt / (2 * np.pi) * 2 * np.pi / 1) * 0  # (placeholder kept silent)
place(cr * env(n, 0.1, 0.2), a0, 0.5, -0.1); place(noise(n, 4) * env(n, 0.1, 0.2) * (0.6 + 0.4 * np.sin(2 * np.pi * 10.5 * tt)), a0, 0.07)   # 3 blades × 3.5 rev/s
tt = seg(end("s18") - T["slow"] + 0.3); place(noise(len(tt), 120) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.6 * tt)) * env(len(tt), 0.3, 0.6), T["slow"], 0.12)   # a slow soft thrum
# ---- rubber mounts / tiles: a machine knock that dies before it gets out
for i in range(3): tt = seg(0.5); place(np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * (6 + 10 * i)), fr("s19", 0.1) + i * 0.9, 0.15)
# ---- sonar: the distant ship's propeller (a slow chug, band-limited), passive, faint; the towed array streams out
a0, a1 = at("s21") - 0.3, T["up0"]; tt = seg(a1 - a0)
chug = noise(len(tt), 25) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.2 * tt)) ** 4 * env(len(tt), 1.0, 0.6); place(chug, a0, 0.22, 0.3)
tt = seg(4.0); place(noise(len(tt), 15) * env(len(tt), 0.5, 1.5) * 0.5, at("s20") + 0.5, 0.06, -0.3)
# ---- the rise: a rushing sweep upward, then the mast breaks the surface (splash), mast motor whine
tt = seg(T["up1"] - T["up0"] + 0.5); place(noise(len(tt), 20) * env(len(tt), 0.6, 0.6), T["up0"], 0.15)
tt = seg(1.2); place(noise(len(tt), 2) * np.exp(-tt * 4) * env(len(tt), 0.01, 0.4), T["mast"] + 0.9, 0.1, 0.1)
tt = seg(1.6); place(np.sin(2 * np.pi * np.cumsum(np.linspace(300, 520, len(tt))) / SR) * env(len(tt), 0.2, 0.3), T["mast"] - 0.1, 0.02, -0.2)
# ---- the warship passes overhead: its propellers grow loud, peak right above, fade (with a slight doppler drop)
a0, a1 = at("s23") - 0.5, DUR; tt = seg(a1 - a0); tp = T["pass"] - a0
lev = 1 / (1 + ((tt - tp) / 1.6) ** 2); f = 5.2 * (1 - 0.06 * np.tanh((tt - tp) / 1.2))
ph = 2 * np.pi * np.cumsum(f) / SR; shipS = noise(len(tt), 12) * (0.45 + 0.55 * np.sin(ph) ** 6) + 0.6 * np.sin(2 * np.pi * np.cumsum(38 * f / 5.2) / SR)
place(shipS * lev * env(len(tt), 0.5, 1.5), a0, 0.4, 0.0)

# ================= music: a slow deep bed in D minor that darkens with depth =================
M = np.zeros((2, N))
def m2f(m): return 440 * 2 ** ((m - 69) / 12)
CH = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67]]   # Dm · Bb · F · C
BAR = 6.0
for b in range(int(DUR / BAR) + 1):
    c = CH[b % 4]; tt = seg(BAR + 2.0); pad = np.zeros(len(tt))
    for m in c[1:]:
        for det in (-0.08, 0.08): pad += np.sin(2 * np.pi * m2f(m + det) * tt + rng.uniform(0, 6)) + 0.25 * np.sin(4 * np.pi * m2f(m + det) * tt)
    pad *= env(len(tt), 2.0, 2.0) / 8; sub = np.sin(2 * np.pi * m2f(c[0] - 12) * tt) * env(len(tt), 1.0, 2.0) * 0.6
    i = int(b * BAR * SR); s = (pad + sub)[: max(0, N - i)]; M[0, i:i + len(s)] += s; M[1, i:i + len(s)] += s * 0.95
    for j, m in enumerate([c[2] + 12, c[3] + 12, c[4] + 12, c[3] + 12]):   # a soft bell motif (4 notes per bar)
        tb = seg(2.5); bell = (np.sin(2 * np.pi * m2f(m) * tb) + 0.3 * np.sin(2 * np.pi * m2f(m) * 2.76 * tb)) * np.exp(-tb * 2.2)
        k0 = int((b * BAR + j * BAR / 4) * SR); s = bell[: max(0, N - k0)] * 0.12; pan = 0.3 * (-1) ** j; M[0, k0:k0 + len(s)] += s * (1 - pan); M[1, k0:k0 + len(s)] += s * (1 + pan)
# bells drop out in the deep dark and in the "silence" chapter, the bed thins under the warship
bell_k = 1 - 0.85 * win(t_all, at("s16"), end("s19"), 1, 1) - 0.85 * dark
M *= (0.55 + 0.45 * np.clip(bell_k, 0, 1))
M *= 1 - 0.6 * win(t_all, at("s23"), DUR + 1, 1.0, 1.0)
M *= np.clip(t_all / 1.5, 0, 1) * np.clip((DUR - t_all) / 2.5, 0, 1)
M = M / np.abs(M).max() * 0.5

def wr(fn, x):
    x = np.tanh(x * 1.2) / np.tanh(1.2) if np.abs(x).max() > 1 else x
    with wave.open(fn, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x.T, -1, 1) * 32767).astype(np.int16).tobytes())
wr("extra.wav", out * 1.0); wr("music.wav", M)
print("extra.wav + music.wav", round(DUR, 2), "s, peak", round(float(np.abs(out).max()), 3))
