# Gotthard v2 sound design, synced to story.js timings (vo/lines.json): writes extra.wav (48 kHz stereo), mixed by
# kit/synth.py under the music + voice. Every sound belongs to something on screen:
# valley wind + birds · train rumble, rail clicks, motor hum · the climb: motor strain, wheel screech, sparks, the slide
# back · track sections clanking down · cabin hum + clock ticks · pickaxe clinks · TBM spin-up, grinding, crunch ·
# breathing in the heat · fan + air rush · water bursts + splashes · membrane rustle, drain gurgle · two horns, rush,
# freeze sting · bore rumble · brakes, power-down, alarm · passage ticks · decades clock · many fronts · breakthrough
# crash + debris · wide wind over the Alps.
import json, wave
import numpy as np

SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); T = np.arange(N) / SR
rng = np.random.default_rng(23)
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
def seg(a, b, fi=0.4, fo=0.4): return np.clip((T - a) / fi, 0, 1) * np.clip((b - T) / fo, 0, 1)
def noise(n): return rng.standard_normal(n)
def bed(a, b, sig_fn, g, fi=0.5, fo=0.5, pan=0.0):
    n = int((b - a + 0.01) * SR); s = sig_fn(n) * np.clip(np.arange(n) / SR / fi, 0, 1) * np.clip((b - a - np.arange(n) / SR) / fo, 0, 1); place(s, a, g, pan)


def clink(g=1.0, f0=2300):  # steel pick on rock: a bright ring + a gritty crunch
    n = int(0.5 * SR); tt = np.arange(n) / SR
    ring = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, d in [(f0, 0.08), (f0 * 1.63, 0.05), (f0 * 2.7, 0.03)])
    return (ring * 0.5 + filt(noise(n), 600, 7000) * np.exp(-tt / 0.03)) * g


def boom(g=1.0, f0=34):
    n = int(3.0 * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * np.cumsum(f0 + 80 * np.exp(-tt * 7)) / SR) * env(n, 0.003, 0.7)
    return (s + filt(noise(n), 30, 1200) * env(n, 0.002, 0.45) * 1.2) * g


def whoosh(d=0.8, lo=200, hi=5000):
    n = int(d * SR); tt = np.arange(n) / SR; e = np.sin(np.pi * tt / d) ** 2
    return filt(noise(n), lo, hi) * e


def tick(f=3200, d=0.008):
    n = int(0.04 * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt) * np.exp(-tt / d)


def horn(d=1.2, f=(370, 466)):  # a two-tone electric loco horn
    n = int(d * SR); tt = np.arange(n) / SR; e = np.minimum(1, tt / 0.05) * np.minimum(1, (d - tt) / 0.12)
    s = sum(np.sign(np.sin(2 * np.pi * ff * tt)) * 0.5 + np.sin(2 * np.pi * ff * 2 * tt) * 0.3 for ff in f)
    return filt(s, 150, 3500) * e


def train_run(a, b, speed, g=1.0, pan=0.0):  # rumble + clickety-clack of the rail joints at the given speed (m/s)
    n = int((b - a) * SR); tt = np.arange(n) / SR
    r = filt(noise(n), 40, 500) * 0.6 + filt(noise(n), 1500, 6000) * 0.05
    per = 25.0 / max(speed, 1)                                   # a joint every 25 m, two bogies → clack-clack
    ph = (tt % per); clack = np.exp(-ph / 0.012) + np.exp(-((tt + 0.18 * per) % per) / 0.012) * 0.8
    c = filt(noise(n), 300, 3000) * clack * 0.7
    hum = np.sin(2 * np.pi * 110 * tt) * 0.04 + np.sin(2 * np.pi * 220 * tt) * 0.02
    s = (r + c + hum) * np.clip(tt / 0.6, 0, 1) * np.clip((b - a - tt) / 0.6, 0, 1); place(s, a, g, pan)


# ---------- 1: the valley + the train ----------
t1 = fr("l1", 0.5)
bed(0, at("l4"), lambda n: filt(noise(n), 80, 900) * (0.6 + 0.4 * np.sin(np.arange(n) / SR * 0.7)), 0.05, 0.3, 0.4)            # mountain wind
for i in range(9): place(np.sin(2 * np.pi * np.cumsum(np.full(int(0.12 * SR), 3800 + 600 * np.sin(i))) / SR) * env(int(0.12 * SR), 0.01, 0.04), 0.6 + i * 0.47 + (i % 3) * 0.13, 0.025, (i % 3 - 1) * 0.8)  # birds
train_run(0.0, t1, 28, 0.55)
place(whoosh(1.6, 120, 3000), t1 - 0.8, 0.35, -0.4)
train_run(t1, at("l2"), 28, 0.25)
# the rails slam down section by section, the train blasts past
for k in range(12): place(clink(0.5, 700 + k * 25) + boom(0.12, 55)[: int(0.5 * SR)], 0.6 + k * 0.09 + 0.36, 1.0, 0.3 - k * 0.04)   # story: a = 0.6 + k*0.09, lands +0.36
place(whoosh(1.3, 100, 4000), 2.15, 0.5, 0.6)   # story: train passes the camera ~2.4 s
# ---------- 2: the climb that fails (strain, screech, sparks, slide), then the zigzag clanks into place ----------
a2, b2 = at("l2"), lerp(at("l2"), at("l3"), 0.55)   # story: climb ends at lerp(l2, l3, 0.55)
n = int((b2 - a2) * SR); tt = np.arange(n) / SR; k = tt / (b2 - a2)
f = np.where(k < 0.45, lerp(140, 260, k / 0.45), np.where(k < 0.72, 290 + 30 * np.sin(tt * 40), lerp(260, 90, np.clip((k - 0.72) / 0.28, 0, 1))))
motor = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25 + np.sign(np.sin(2 * np.pi * np.cumsum(f * 2) / SR)) * 0.05
place(filt(motor, 60, 2500) * np.clip(tt / 0.2, 0, 1), a2, 0.55)
slip = (k > 0.42) & (k < 0.74); sc = filt(noise(n), 2500, 9000) * slip * (0.7 + 0.3 * np.sin(tt * 90)) + np.sin(2 * np.pi * 3100 * tt + np.sin(tt * 30) * 4) * slip * 0.15
place(sc, a2, 0.4, 0.2)
spark = filt((rng.random(n) < 0.004) * noise(n), 3000, 12000) * slip; place(spark, a2, 0.6, 0.2)
ks = a2 + 0.72 * (b2 - a2); place(filt(noise(int(1.6 * SR)), 50, 700) * env(int(1.6 * SR), 0.1, 0.6), ks, 0.45)          # rolling back
place(boom(0.35, 45), b2 - 0.15, 1.0)                                                                                   # thump at the bottom
for i in range(10): place(clink(0.35, 900 + i * 40) + boom(0.08, 60)[: int(0.5 * SR)], b2 + 0.1 + i * 0.16 + 0.3, 1.0, (i % 2 - 0.5) * 0.8)   # story: part i lands at t1 + 0.1 + i*0.16 + ~0.3
train_run(b2 + 1.7, at("l3"), 6, 0.2)
# ---------- 3: cabin hum + a clock racing, then the mountain opens ----------
a3, b3 = at("l3"), fr("l3", 0.42)
bed(a3, b3, lambda n: filt(noise(n), 60, 400) + np.sin(2 * np.pi * 100 * np.arange(n) / SR) * 0.1, 0.18)
for i in range(int((b3 - a3) * 6)): place(tick(2600 if i % 2 else 2200, 0.01), a3 + i / 6, 0.12)
place(whoosh(1.4, 100, 2500), b3 - 0.5, 0.4); place(boom(0.3, 30), b3 + 0.1)
bed(b3, at("l4"), lambda n: np.sin(2 * np.pi * 55 * np.arange(n) / SR) * 0.4 + filt(noise(n), 200, 2000) * 0.2, 0.12)
x = np.arange(int(2.5 * SR)) / SR; place(np.sin(2 * np.pi * np.cumsum(300 + 500 * x / 2.5) / SR) * np.sin(np.pi * x / 2.5) * 0.1, b3 + 0.5)   # the glowing line drawn
# ---------- 4a: a mountain-thick wall erupts from the ground ----------
n = int(1.8 * SR); tt = np.arange(n) / SR; place(filt(noise(n), 25, 400) * np.minimum(1, tt / 0.1) * np.exp(-tt / 0.9) * 1.2 + np.sin(2 * np.pi * 30 * tt) * np.exp(-tt / 0.8) * 0.6, at("l4") - 0.1, 0.7)
place(boom(0.8, 26), at("l4") + 0.95)
# ---------- 4: pickaxes ----------
a4 = at("l4"); t4a = fr("l4", 0.5)
for w in range(4):                      # the wall gag: four tiny workers, phase w*0.27, quiet + distant
    kk = 0
    while True:
        th = a4 + (kk + 0.76 - w * 0.27) / 0.9
        if th > t4a: break
        if th > a4: place(clink(0.18, 2300 + 120 * w), th, 1.0, (w - 1.5) * 0.4)
        kk += 1
kk = 0
while True:                              # the close-up: one worker, full volume
    th = a4 + (kk + 0.76) / 0.9
    if th > at("l5"): break
    if th > t4a: place(clink(0.5, 2100 + 150 * (kk % 3)), th, 1.0, 0.2); place(filt(noise(int(0.3 * SR)), 200, 3000) * env(int(0.3 * SR), 0.005, 0.08), th + 0.02, 0.2)
    kk += 1
bed(a4, at("l5"), lambda n: filt(noise(n), 40, 300), 0.08)                                                              # tunnel air
# ---------- 5a: the TBM falls out of the sky and lands ----------
TL5 = at("l5") + 1.5                     # story: the TBM falls from at(l5)-0.2 and lands at at(l5)+1.5
x = np.arange(int(1.7 * SR)) / SR; place(filt(noise(len(x)), 300, 3000) * (x / 1.7) ** 2 * 0.5, at("l5") - 0.2, 0.4)     # falling whistle-rush
place(boom(1.0, 24), TL5); place(filt(noise(int(1.5 * SR)), 100, 4000) * env(int(1.5 * SR), 0.003, 0.4), TL5, 0.6)
# ---------- 5–6: the TBM ----------
a5 = TL5 + 0.3; b6 = at("l7"); n = int((b6 - a5) * SR); tt = np.arange(n) / SR; sp = np.clip(tt / 1.2, 0, 1)   # story: spin-up after landing
motor = np.sin(2 * np.pi * np.cumsum(40 + 50 * sp) / SR) * 0.5 + np.sin(2 * np.pi * np.cumsum(80 + 100 * sp) / SR) * 0.2
grind = filt(noise(n), 80, 1500) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 1.6 * tt * 6 / 6.28))) * sp
crunch = filt((rng.random(n) < 0.0015) * noise(n) * 8, 200, 5000) * sp
place((motor * 0.5 + grind * 0.8 + crunch * 0.4) * np.clip((b6 - a5 - tt) / 0.6, 0, 1), a5, 0.5)
place(whoosh(2.5, 60, 1500), at("l6") - 0.2, 0.3)
# ---------- 7: heat: drone + laboured breathing ----------
a7, b7 = at("l7"), at("l8"); n = int((b7 - a7) * SR); tt = np.arange(n) / SR
breath = filt(noise(n), 300, 2500) * np.clip(np.sin(tt * 5.5 / 2), 0, 1) ** 2
place(breath * 0.25 + np.sin(2 * np.pi * 48 * tt) * 0.12 * (tt / (b7 - a7)), a7, 1.0)
# ---------- 8: the fan spins up, air rushes ----------
a8, b8 = at("l8"), at("l9"); n = int((b8 - a8) * SR); tt = np.arange(n) / SR; sp = np.clip(tt / 0.8, 0, 1)
place((np.sin(2 * np.pi * np.cumsum(30 + 100 * sp) / SR * 9) * 0.1 + filt(noise(n), 300, 4000) * 0.5 * sp) * np.clip((b8 - a8 - tt) / 0.5, 0, 1), a8, 0.35, 0.4)
place(whoosh(1.2, 400, 6000), a8 + 0.2, 0.3)
# ---------- 9: water ----------
a9, b9 = at("l9"), at("l10")
for c in range(7): place(filt(noise(int((b9 - a9) * SR)), 800, 9000) * np.clip(np.arange(int((b9 - a9) * SR)) / SR / 0.05, 0, 1) * np.clip((b9 - a9 - c * 0.18 - np.arange(int((b9 - a9) * SR)) / SR) / 0.4, 0, 1), a9 + c * 0.18, 0.08, (c % 3 - 1) * 0.7)
place(boom(0.15, 70), a9 + 0.3)
for i in range(14): place(filt(noise(int(0.2 * SR)), 400, 4000) * env(int(0.2 * SR), 0.003, 0.05), a9 + 0.4 + i * 0.21 + rng.random() * 0.1, 0.18, rng.random() - 0.5)  # splashes
# ---------- 10: membrane rustle, lining, drains gurgle ----------
a10, m10 = at("l10"), fr("l10", 0.5)
place(filt(noise(int(1.6 * SR)), 1500, 9000) * env(int(1.6 * SR), 0.2, 0.7), a10 + 0.2, 0.18)
place(boom(0.25, 50), m10 - 0.4)
n = int((at("l11") - m10) * SR); tt = np.arange(n) / SR; place(filt(noise(n), 150, 900) * (0.5 + 0.5 * np.sin(tt * 23) * np.sin(tt * 7)) * np.clip(tt / 0.4, 0, 1), m10, 0.22)
# ---------- 11: two trains, one track: horns, rushing roar, freeze sting ----------
a11 = at("l11"); tf = lerp(at("l11"), end("l11"), 0.92)
train_run(a11, tf, 30, 0.35, -0.5); train_run(a11 + 0.05, tf, 31, 0.35, 0.5)
place(horn(1.3), a11 + 0.4, 0.22, -0.6); place(horn(1.1, (330, 415)), a11 + 0.9, 0.22, 0.6); place(horn(1.6), tf - 1.7, 0.25, -0.5)
place(whoosh(1.0, 80, 4000)[::-1], tf - 1.0, 0.4)
n = int(1.2 * SR); tt = np.arange(n) / SR; place(np.sin(2 * np.pi * 70 * tt) * np.exp(-tt / 0.6) * 0.6 + np.sin(2 * np.pi * 1200 * tt) * np.exp(-tt / 0.3) * 0.08, tf, 0.6)
# the crash itself
place(boom(1.1, 30), tf); place(filt(noise(int(2.0 * SR)), 300, 9000) * env(int(2.0 * SR), 0.002, 0.35), tf, 0.7)
for i in range(16): place(clink(0.25, 500 + i * 90), tf + 0.05 + rng.random() * 0.8, 1.0, rng.random() * 2 - 1)
# ---------- 12: a second tube bores in ----------
a12 = at("l12"); n = int(L["l12"]["dur"] * 0.6 * SR); place(filt(noise(n), 30, 300) * np.sin(np.pi * np.arange(n) / n), a12, 0.35); place(whoosh(1.2), fr("l12", 0.5), 0.2)
# ---------- 13: brakes, power-down, alarm; then up through the rock ----------
a13, b13 = at("l13"), fr("l13", 0.5)
n = int(1.4 * SR); tt = np.arange(n) / SR; place(np.sin(2 * np.pi * (2400 - 600 * tt) * tt) * 0.15 * np.exp(-tt / 0.9) + filt(noise(n), 2000, 8000) * 0.2 * np.exp(-tt / 0.7), a13, 0.5)
n = int(1.5 * SR); tt = np.arange(n) / SR; place(np.sin(2 * np.pi * np.cumsum(400 * np.exp(-tt * 1.5) + 40) / SR) * np.exp(-tt / 1.0) * 0.3, a13 + 0.6, 0.6)
for i in range(int((b13 - a13 - 1.2) * 2.5)): place(np.sin(2 * np.pi * 880 * np.arange(int(0.15 * SR)) / SR) * 0.3, a13 + 1.2 + i * 0.4, 0.4)
place(whoosh(2.2, 60, 2000), b13 - 0.2, 0.4)
# ---------- 14: passages tick in ----------
a14 = at("l14"); for_n = 24
for i in range(for_n): place(tick(1800 + i * 40, 0.006), a14 + (fr("l14", 0.75) - a14) * (i / for_n) ** 0.8, 0.25, (i % 2 - 0.5) * 0.6)
# ---------- 15: one slow heading, years ticking ----------
a15, b15 = at("l15"), at("l16"); bed(a15, b15, lambda n: filt(noise(n), 25, 160), 0.3)
for i in range(int((b15 - a15) * 4)): place(tick(1500, 0.01), a15 + i / 4, 0.15)
# ---------- 16: many fronts at once ----------
a16, b16 = at("l16"), at("l17")
for j, p in enumerate([-0.8, -0.3, 0.3, 0.8]): bed(a16 + 0.4 + j * 0.3, b16, lambda n: filt(noise(n), 30, 250), 0.18, 0.5, 0.4, p)
place(whoosh(1.0, 100, 2000), a16 + 0.2, 0.25)
# ---------- 17: grinding closer → breakthrough ----------
a17, tb = at("l17"), fr("l17", 0.35)
n = int((tb - a17) * SR); tt = np.arange(n) / SR; place(filt(noise(n), 40, 900) * (tt / max(tt[-1], 1e-3)) ** 1.5 + np.sin(2 * np.pi * 45 * tt) * 0.3 * tt / max(tt[-1], 1e-3), a17, 0.5)
place(boom(1.0, 28), tb); place(filt(noise(int(2.5 * SR)), 150, 6000) * env(int(2.5 * SR), 0.005, 0.7), tb, 0.6)
for i in range(30): place(filt(noise(int(0.15 * SR)), 300, 5000) * env(int(0.15 * SR), 0.002, 0.04), tb + 0.2 + rng.random() * 1.6, 0.3, rng.random() * 2 - 1)   # rocks landing
n = int(3 * SR); tt = np.arange(n) / SR; place(np.sin(2 * np.pi * 196 * tt) * 0.0 + filt(noise(n), 40, 260) * np.exp(-tt / 1.5) * 0.4, tb + 0.4)
# ---------- 18: wide air over the Alps, a long swell ----------
a18 = at("l18"); bed(a18, DUR, lambda n: filt(noise(n), 100, 1600) * 0.5, 0.18, 1.0, 1.5)
place(whoosh(3.0, 60, 1800), a18 - 0.3, 0.35)

out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
pcm = (np.clip(out.T, -1, 1) * 32767).astype("<i2")
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("extra.wav", DUR, "s, peak", round(peak, 2))
