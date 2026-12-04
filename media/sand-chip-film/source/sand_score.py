# HOW DOES SAND THINK? — the full soundtrack, synthesised from scratch (no samples). A slow cinematic bed in D minor
# whose energy follows the acts, risers into every big reveal and impacts on them, sound design timed from the same
# formulas story.js / act*.js use for the picture, the voice from vo/ with the music ducked under it, one shared
# reverb. Writes score.wav (48 kHz stereo).  Run:  python3 sand_score.py   (needs numpy + scipy)
import json, wave
import numpy as np
from scipy.signal import oaconvolve, resample_poly, butter, sosfilt

SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); T = np.arange(N, dtype=np.float32) / SR
rng = np.random.default_rng(7)
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
music = np.zeros((2, N), np.float32); sfx = np.zeros((2, N), np.float32); verb = np.zeros((2, N), np.float32)


def curve(pts):          # [(time, value), ...] → per-sample envelope
    x, y = zip(*sorted(pts)); return np.interp(T, x, y).astype(np.float32)


def lv(c, t): return float(c[min(N - 1, max(0, int(t * SR)))])


def place(buf, sig, t0, g=1.0, pan=0.0, send=0.0):
    i0 = int(round(t0 * SR))
    if i0 >= N or i0 + len(sig) <= 0 or g == 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0].astype(np.float32) * g
    lg, rg = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    buf[0, j0:j0 + len(s)] += s * lg; buf[1, j0:j0 + len(s)] += s * rg
    if send: verb[0, j0:j0 + len(s)] += s * lg * send; verb[1, j0:j0 + len(s)] += s * rg * send


def bp(x, lo=None, hi=None, order=2):
    if lo and hi: sos = butter(order, [lo, hi], "bandpass", fs=SR, output="sos")
    elif hi: sos = butter(order, hi, "lowpass", fs=SR, output="sos")
    else: sos = butter(order, lo, "highpass", fs=SR, output="sos")
    return sosfilt(sos, x)


def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
def noise(n): return rng.standard_normal(n)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def tt_(d): return np.arange(int(d * SR)) / SR


# ---------------------------------------------------------------- the arc of the film (0..1 per layer)
A = at
PAD = curve([(0, 0), (2.0, .55), (A("a6"), .6), (A("a6") + 2, .9), (A("b1"), .6), (A("b5"), .8), (A("c1") + .6, 1), (A("c3"), .7),
             (A("d1"), .7), (A("e1"), .8), (A("e4") + 3, 1), (A("f1"), .6), (A("f3") + 2, .95), (A("g1"), .7), (A("h1"), .7),
             (A("i1"), .85), (A("i2") + .3, .8), (A("i2") + 2.2, .3), (A("j1") - .4, .35), (A("j1"), .95), (A("j2") + 2, 1),
             (A("k1"), .45), (A("k2"), .5), (A("k3"), .8), (A("k4"), 1), (A("end") + 1.5, .9), (DUR, .0)])
PULSE = curve([(0, 0), (A("a5"), 0), (A("a5") + 1, .3), (A("b1"), .45), (A("b5"), .6), (A("c1") + .5, 0), (A("c3"), 0), (A("c3") + 1, .4),
               (A("d1"), .6), (A("e1"), .75), (A("e4"), 1), (A("f1"), .35), (A("f3") + 2, .7), (A("g1"), .55), (A("h1"), .6),
               (A("h3"), .8), (A("i1"), 1), (A("i2") + .2, 1), (A("i2") + 2.0, 0), (A("j1") - .1, 0), (A("j1"), .8), (A("j2"), 1),
               (A("k1") - .3, 1), (A("k1"), 0), (A("k2") + 1, .25), (A("k3"), .55), (A("k4"), .75), (A("end"), .4), (A("end") + 1, 0)])
DRUM = curve([(0, 0), (A("b2"), 0), (A("b2") + .5, .25), (A("b5") + .8, .3), (A("c1") + .5, 0), (A("e3"), 0), (A("e3") + .5, .7),
              (A("e4") + 3.5, .8), (A("f1"), 0), (A("f3") + 2, 0), (A("f3") + 2.1, .5), (A("f4"), .4), (A("g1"), 0), (A("h3") + 1, 0),
              (A("h3") + 2, .8), (A("i1"), .9), (A("i2") + .4, .8), (A("i2") + 1.6, 0), (A("j1"), 0), (A("j1") + .1, .9),
              (A("j2"), 1), (A("k1") - .3, 1), (A("k1"), 0), (A("k4"), 0), (A("k4") + 1, .55), (A("end"), .5), (A("end") + .5, 0)])
BRIGHT = curve([(0, 700), (A("a6"), 1400), (A("b1"), 1200), (A("c1") + .6, 2600), (A("d1"), 1800), (A("e4"), 3500), (A("f1"), 1400),
                (A("f3") + 2, 3000), (A("g1"), 1800), (A("h3"), 2600), (A("i1"), 3800), (A("i2") + .2, 3800), (A("i2") + 2.2, 500),
                (A("j1") - .3, 600), (A("j1"), 3000), (A("j2"), 4200), (A("k1"), 900), (A("k3"), 2200), (A("k4"), 3800), (DUR, 2000)])

# ---------------------------------------------------------------- music: D minor, 80 BPM, i–VI–III–VII, 2 bars a chord
BPM = 80; BEAT = 60 / BPM; BAR = 4 * BEAT; SEG = 2 * BAR
CH = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [41, 53, 57, 60, 65], [43, 55, 59, 62, 67]]
FINAL = [38, 50, 57, 62, 66, 69, 74]                        # the end resolves to D major (bright, a picardy lift)


def pad_note(f, d, cut, g):      # band-limited soft saw, two detuned voices, slow attack — a string/synth pad
    tt = tt_(d); s = np.zeros_like(tt)
    for n_ in range(1, 14):
        if f * n_ > 9000: break
        a = (1 / n_) / (1 + (f * n_ / cut) ** 2)
        for det in (-0.0035, 0.0035): s += a * np.sin(2 * np.pi * f * (1 + det) * n_ * tt + n_ * 1.3 + det * 400)
    e = np.minimum(1, tt / 1.6) * np.minimum(1, (d - tt) / 1.8).clip(0)
    return s * e * g


nseg = int(DUR / SEG) + 1
for i in range(nseg):
    t0 = i * SEG; ch = CH[i % 4]
    if t0 > A("k4") + 2 - 1.0: break
    lvl, cut = lv(PAD, t0 + SEG / 2), lv(BRIGHT, t0 + SEG / 2)
    if lvl < 0.02: continue
    d = min(SEG + 2.0, A("k4") + 2 + 1.6 - (t0 - 0.6))
    for j, m in enumerate(ch[1:]):
        place(music, pad_note(hz(m), d, cut, 0.020 * lvl), t0 - 0.6, pan=(-0.55, 0.55, -0.25, 0.25, 0, 0.4)[j % 6], send=0.5)
    # sub drone on the root
    tt = tt_(d); f0 = hz(ch[0] - 12 if ch[0] > 40 else ch[0])
    place(music, (np.sin(2 * np.pi * f0 * tt) + 0.25 * np.sin(4 * np.pi * f0 * tt)) * np.minimum(1, tt / 1.2) * np.minimum(1, (d - tt) / 1.5).clip(0) * 0.10 * lvl, t0 - 0.6)
# the last chord rings on under the end card
d = DUR - (A("k4") + 2) + 1
for j, m in enumerate(FINAL[1:]):
    place(music, pad_note(hz(m), d, 2600, 0.018), A("k4") + 2, pan=(j % 3 - 1) * 0.5, send=0.6)

# arpeggio pulse: 16ths, plucked glass/triangle, ping-pong delay
arp = [1, 3, 2, 4, 3, 1, 4, 2]
for i, t0 in enumerate(np.arange(0.0, DUR, BEAT / 4)):
    g = lv(PULSE, t0)
    if g < 0.02: continue
    seg = int(t0 / SEG); ch = CH[seg % 4] if t0 < A("k4") + 2 else FINAL
    m = ch[arp[i % 8] % len(ch)] + 12 + (12 if (i // 16) % 4 == 3 and g > .7 else 0)
    tt = tt_(0.5); f = hz(m)
    s = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt + 1) + 0.12 * np.sin(2 * np.pi * 3 * f * tt)) * env(len(tt), 0.002, 0.11)
    acc = 1.0 if i % 4 == 0 else 0.7
    place(music, s * 0.045 * g * acc, t0, pan=0.35 if i % 2 else -0.35, send=0.25)
    place(music, s * 0.018 * g * acc, t0 + BEAT * 0.75, pan=-0.6 if i % 2 else 0.6)        # dotted-8th echo

# cinematic drums: a deep kick on 1 and 3, a low tom roll before downbeats, a soft snare/clap on 3 when full
for i, t0 in enumerate(np.arange(0.0, DUR, BEAT)):
    g = lv(DRUM, t0)
    if g < 0.03: continue
    if i % 2 == 0:
        tt = tt_(0.7); f = 42 + 90 * np.exp(-tt * 30)
        place(music, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5.5) * 0.42 * g, t0)
        place(music, bp(noise(len(tt)), 80, 900) * env(len(tt), 0.001, 0.03) * 0.15 * g, t0)
    if i % 4 == 2 and g > 0.45:
        tt = tt_(0.5); s = bp(noise(len(tt)), 700, 6000) * env(len(tt), 0.001, 0.09) + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 25) * 0.5
        place(music, s * 0.16 * g, t0, pan=0.05, send=0.5)
    if i % 8 == 7 and g > 0.6:
        for r in range(3):
            tt = tt_(0.45); f = 75 + 40 * np.exp(-tt * 18)
            place(music, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 0.22 * g, t0 + r * BEAT / 3, pan=(r - 1) * 0.4, send=0.2)
    # ticking hat on the 16ths when the pulse is high
    if lv(PULSE, t0) > 0.6:
        for r in range(4):
            nh = int(0.04 * SR); h = bp(noise(nh), 7000, None) * env(nh, 0.0005, 0.008)
            place(music, h * (0.05 if r % 2 else 0.03) * g, t0 + r * BEAT / 4, pan=0.3)


# ---------------------------------------------------------------- sound-design building blocks
def riser(d, g=1.0):                 # noise sweeping up + a rising tone, ends exactly at d
    tt = tt_(d); k = (tt / d) ** 2
    x = noise(len(tt)); out = np.zeros_like(tt); nb = 24
    for b in range(nb):              # piecewise-swept band-pass
        i0, i1 = b * len(tt) // nb, (b + 1) * len(tt) // nb; c = 300 + 7000 * ((b + .5) / nb) ** 2
        out[i0:i1] = bp(x[max(0, i0 - 2000):i1], c * 0.6, c * 1.6)[-(i1 - i0):]
    tone = np.sin(2 * np.pi * np.cumsum(110 + 660 * k) / SR) * 0.3
    return (out * 0.6 + tone) * k * g


def boom(g=1.0, f0=58):              # a cinematic impact: sub drop + a body thump + a noise crack
    tt = tt_(3.0); f = f0 * (0.55 + 0.45 * np.exp(-tt * 3))
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.3)
    body = bp(noise(len(tt)), 60, 700) * env(len(tt), 0.001, 0.12)
    crack = bp(noise(len(tt)), 2000, 9000) * env(len(tt), 0.0005, 0.02)
    return (sub * 0.9 + body * 0.5 + crack * 0.25) * g


def whoosh(d=0.8, lo=250, hi=5000, g=1.0):
    tt = tt_(d); return bp(noise(len(tt)), lo, hi) * np.sin(np.pi * tt / d) ** 2 * 0.5 * g


def click(f=2400, g=1.0, dec=0.006):
    tt = tt_(0.09); return (np.sin(2 * np.pi * f * tt) * np.exp(-tt / dec) + bp(noise(len(tt)), 1500, 9000) * env(len(tt), 0.0003, dec)) * 0.5 * g


def relay(g=1.0):                    # a solid switch: two clacks (contact + bounce)
    return (click(1700, 1, 0.004) + np.concatenate([np.zeros(int(0.012 * SR)), click(2300, 0.5, 0.003)])[: int(0.09 * SR)]) * g


def zap(d=0.35, f=900, g=1.0):       # an electric arc: buzzy, jittery, bright
    tt = tt_(d); fm = f * (1 + 0.3 * np.sin(2 * np.pi * 57 * tt)) * (1 + 0.15 * noise(len(tt)).cumsum() / np.sqrt(len(tt)))
    s = np.sign(np.sin(2 * np.pi * np.cumsum(fm) / SR)) * 0.3 + bp(noise(len(tt)), 2000, 10000) * 0.5
    return bp(s, 300, 9000) * env(len(tt), 0.003, d / 2.5) * g


def hum(d, f=100, g=1.0, a=0.3, r=0.4):   # mains/electric hum with harmonics
    tt = tt_(d); s = sum(np.sin(2 * np.pi * f * k * tt + k) / k ** 1.2 for k in range(1, 8))
    return s * np.minimum(1, tt / a) * np.clip((d - tt) / r, 0, 1) * g


def bell(m, d=2.5, g=1.0):           # glassy bell / crystal (inharmonic partials)
    tt = tt_(d); f = hz(m); s = 0
    for p, a, dec in ((1, 1, 1.2), (2.76, .45, .6), (5.4, .25, .3), (8.93, .12, .15)): s = s + a * np.sin(2 * np.pi * f * p * tt) * np.exp(-tt / dec)
    return s * np.minimum(1, tt / 0.002) * 0.3 * g


def tick(g=1.0, f=3200):             # a clock tick: tiny wooden/metal knock
    tt = tt_(0.06); return (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.004) + np.sin(2 * np.pi * f * 0.47 * tt) * np.exp(-tt / 0.007) * 0.6) * 0.5 * g


def crackle(d, rate=40, g=1.0):      # fire / molten crackle: random tiny pops over a soft roar
    n = int(d * SR); s = bp(noise(n), 80, 900) * 0.25
    for _ in range(int(d * rate)):
        i = rng.integers(0, n - 2000); m = int(rng.uniform(0.002, 0.012) * SR); s[i:i + m] += bp(noise(m), 1500, 9000) * env(m, 0.0002, 0.002) * rng.uniform(0.3, 1.2)
    tt = np.arange(n) / SR; return s * np.minimum(1, tt / 0.5) * np.clip((d - tt) / 0.5, 0, 1) * g


def grains(d, rate, g=1.0, lo=2500, hi=11000):   # many tiny particles (sand pouring, a swarm of blocks)
    n = int(d * SR); s = np.zeros(n)
    for _ in range(int(d * rate)):
        i = rng.integers(0, max(1, n - 1500)); m = int(rng.uniform(0.001, 0.006) * SR); s[i:i + m] += noise(m) * env(m, 0.0002, 0.0015) * rng.uniform(0.2, 1)
    tt = np.arange(n) / SR; return bp(s, lo, hi) * np.sin(np.pi * tt / d) ** 0.6 * g


def shutter(g=1.0):                  # a camera shutter: two snaps 60 ms apart
    a = click(1300, 1, 0.005) + bp(noise(int(0.09 * SR)), 800, 6000) * env(int(0.09 * SR), 0.0005, 0.01) * 0.6
    return (np.concatenate([a, np.zeros(int(0.06 * SR)), a * 0.7])) * g


def chirps(d, rate, g=1.0):          # data: short sine blips at random pitches
    n = int(d * SR); s = np.zeros(n)
    for _ in range(int(d * rate)):
        i = rng.integers(0, max(1, n - 3000)); m = int(0.03 * SR); tt = np.arange(m) / SR
        s[i:i + m] += np.sin(2 * np.pi * rng.choice([1760, 2093, 2349, 2637, 3136]) * tt) * env(m, 0.001, 0.008)
    return s * g


# ---------------------------------------------------------------- Act A: sand → silicon
place(sfx, grains(3.2, 260, 0.5, 3000, 12000), 0.1, pan=0.1, send=0.2)                 # a1: a grain of sand, the faint sand around it
place(sfx, whoosh(2.0, 60, 600, 1.2), 0.0)                                              # a low wind under the title
place(sfx, grains(1.6, 500, 0.6), at("a2") - 0.1, pan=-0.2)                             # a2: grains rain into the crucible…
place(sfx, crackle(L["a2"]["dur"] + 2.3, 50, 0.9), at("a2") + 0.2, send=0.2)             # …and melt: roar and crackle
place(sfx, hum(2.6, 55, 0.12, 0.6, 1.0), at("a2") + 0.3)                                # furnace hum
for k, m in enumerate([81, 88, 93, 100]): place(sfx, bell(m, 3.0, 0.45 - k * .06), at("a3") + k * 0.55, pan=(k % 2 - .5) * .6, send=0.7)   # a3: the crystal grows (glassy)
place(sfx, whoosh(2.8, 150, 2000, 0.6), at("a3") + 0.4)                                 # the boule turning up out of the melt
a4d = L["a4"]["dur"]; a4b = at("a5") - 0.1 - (at("a4") - 0.1)                           # a4 shot length (story.js) — the wire saw cuts over its first 55 %
tt = tt_(a4b * 0.55); saw = bp(noise(len(tt)), 3000, 9000) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * tt) ** 2) * np.sin(np.pi * tt / tt[-1]) ** 0.4
place(sfx, saw * 0.35, at("a4") - 0.1, pan=0.15, send=0.2)
place(sfx, whoosh(0.9, 1500, 9000, 0.6), at("a4") - 0.1 + a4b * 0.55)                   # the wafers fan out
place(sfx, click(3600, 0.5), at("a4") - 0.1 + a4b * 0.6)
# a5: the stepper flashes every field (fields cross at N = (n+1)·prog(T, .05, .72)^1.5, ~44 fields)
a5a, a5b = at("a5") - 0.1, at("a6") - 0.1; nf = 44; last = -1
for i in range(int((a5b - a5a) * 1000)):
    t_ = a5a + i / 1000; Tn = (t_ - a5a) / (a5b - a5a); u = min(1, max(0, (Tn - 0.05) / 0.67)); Nn = int((nf + 1) * u ** 1.5)
    if Nn != last and 0 < Nn <= nf: pn = rng.uniform(-.3, .3); place(sfx, zap(0.07, 1400, 0.22), t_, pan=pn, send=0.3); place(sfx, click(5200, 0.25, 0.003), t_, pan=pn)
    last = Nn
place(sfx, hum(a5b - a5a, 120, 0.06, 0.3, 0.6), a5a)
place(sfx, riser(at("a6") + 0.2 - (at("a6") - 2.4), 0.6), at("a6") - 2.4)              # a6: it can think — a lift
place(sfx, boom(0.45, 70), at("a6") + 0.2, send=0.5)
for k, m in enumerate([74, 81, 86, 90]): place(sfx, bell(m, 3.5, 0.35), at("a6") + 0.25 + k * 0.12, pan=(k - 1.5) * .3, send=0.8)

# ---------------------------------------------------------------- Act B: the phone, then zooming in
place(sfx, whoosh(1.0, 200, 3000, 0.7), at("b1") - 0.5)
place(sfx, chirps(1.2, 6, 0.12), at("b1") + 0.4, pan=0.3)                               # the phone screen wakes
for k in ("b2", "b3", "b4"): place(sfx, whoosh(1.0, 300, 7000, 0.9), at(k) - 0.55, pan=0.2)   # each zoom step
place(sfx, riser(at("b5") + 0.8 - (at("b4") - 0.1), 0.55), at("b4") - 0.1)              # b4 → b5 → into the chip
place(sfx, whoosh(2.4, 100, 4000, 1.4), at("b5") + 0.2)                                 # the descent through the layers
place(sfx, riser(at("c1") + 0.6 - (at("b5") + 0.8), 0.5), at("b5") + 0.8)

# ---------------------------------------------------------------- Act C: the transistor
place(sfx, boom(0.9, 52), at("c1") + 0.6, send=0.6)                                     # the transistor revealed
place(sfx, hum(at("c2") - at("c1"), 60, 0.05, 1.0, 0.5), at("c1") + 0.6)
place(sfx, grains(3.5, 900, 0.25, 4000, 12000), at("c2") + 0.2, send=0.3)                # c2: twenty billion — a fizz of countless switches
for k in range(5): place(sfx, relay(0.6), fr("c3", 0.35 + k * 0.12), pan=(-1) ** k * 0.2)   # c3: on / off / on / off
place(sfx, relay(1.0), at("c4") + 0.2); place(sfx, zap(0.4, 700, 0.35), at("c4") + 0.25, send=0.3); place(sfx, hum(L["c4"]["dur"] + .3, 100, 0.10, 0.25, 0.3), at("c4") + 0.3)   # c4: ON
place(sfx, relay(1.0), at("c5") + 0.2); tt = tt_(1.2); place(sfx, np.sin(2 * np.pi * np.cumsum(180 * np.exp(-tt * 2.5)) / SR) * np.exp(-tt * 2.5) * 0.25, at("c5") + 0.2)   # c5: OFF (power-down)
place(sfx, chirps(L["c6"]["dur"], 14, 0.12), at("c6") + 0.3, pan=-0.2, send=0.4)          # c6: ones and zeros everywhere
place(sfx, whoosh(3.0, 200, 3000, 0.5), at("c6") + 0.5)

# ---------------------------------------------------------------- Act D: logic gates
for k, (f, n_) in {"d1": (0.35, 2), "d2": (0.1, 1), "d3": (0.25, 2), "d4": (0.3, 1)}.items():
    for j in range(n_): place(sfx, relay(0.7), fr(k, f + j * 0.18), pan=(j - .5) * .5)
    place(sfx, zap(0.3, 1000, 0.18), fr(k, f + n_ * 0.18 + 0.05), send=0.3)
place(sfx, bell(86, 2, 0.35), at("d2") + 0.25, send=0.6); place(sfx, bell(88, 2, 0.35), fr("d3", 0.75), send=0.6)
place(sfx, grains(L["d5"]["dur"] + 0.5, 600, 0.3, 3000, 11000), at("d5"), send=0.3)     # d5: the field of gates lights up
place(sfx, riser(2.2, 0.35), at("e1") - 2.3)

# ---------------------------------------------------------------- Act E: arithmetic → ALU
place(sfx, boom(0.4, 75), at("e1") - 0.05, send=0.4)
for j in range(4): place(sfx, relay(0.5), fr("e1", 0.3 + j * 0.1), pan=(j % 2 - .5) * .5)
place(sfx, bell(81, 2.2, 0.4), fr("e1", 0.8), send=0.6); place(sfx, bell(85, 2.2, 0.3), fr("e1", 0.82), send=0.6)
for j, op in enumerate(range(4)):                                                        # e2: + − × ÷ tiles land
    place(sfx, click(1500 + j * 300, 0.6, 0.008), fr("e2", 0.12 + j * 0.2)); place(sfx, bell(76 + j * 3, 1.5, 0.22), fr("e2", 0.15 + j * 0.2), send=0.5)
place(sfx, chirps(L["e3"]["dur"] + 0.5, 30, 0.14), at("e3"), pan=0.2, send=0.4)          # e3: the skyline pulses
place(sfx, riser(3.0, 0.5), at("e4") - 0.1)
place(sfx, grains(3.0, 2600, 0.55, 1500, 9000), at("e4") - 0.1, send=0.3)                # e4: the skyline swarms into a block
place(sfx, whoosh(3.0, 120, 2500, 0.9), at("e4") - 0.1)
SC = min(1, (at("f1") - at("e4")) / 4.6)                                                 # actE.js alu(): offsets scale with the shot
place(sfx, boom(0.8, 55), at("e4") - 0.1 + 3.2 * SC, send=0.5)                                # the lid lands (lid y lerps in over ta+2.8 → 3.6)
place(sfx, bell(74, 3, 0.35), at("e4") - 0.1 + 3.55 * SC, send=0.7)                          # "ALU"

# ---------------------------------------------------------------- Acts F–G: memory and programs
place(sfx, hum(L["f1"]["dur"] + L["f2"]["dur"] + 1.5, 150, 0.06, 0.6, 0.6), at("f1"))   # the loop hums while it holds the bit
place(sfx, zap(0.4, 800, 0.3), fr("f1", 0.55), send=0.4)                                 # the signal enters
for j in range(6): place(sfx, tick(0.25, 2600), fr("f1", 0.62) + j * 0.33, pan=(j % 2 - .5) * .6)   # …and runs round the loop
place(sfx, bell(86, 2.5, 0.35), at("f2") + 0.2, send=0.7)                                # memorised
tlib = at("f3") - 0.1 + min(2.0, (at("f4") - at("f3")) * 0.45)
place(sfx, riser(2.0, 0.5), tlib - 2.0); place(sfx, boom(0.75, 60), tlib, send=0.6); place(sfx, whoosh(3.5, 150, 4000, 0.9), tlib + 0.2)  # the library flash, then the aisle
place(sfx, bell(79, 3, 0.3), at("f4") + 0.1, send=0.7)
place(sfx, hum(L["g1"]["dur"] + 0.5, 50, 0.07, 0.8, 1.0), at("g1"))                       # g1: idle — just a low hum, nothing moves
for k in ("g2", "g3"):                                                                   # program cards turn into bits and fly into memory
    for j in range(5): place(sfx, whoosh(0.45, 1500, 8000, 0.45), fr(k, 0.15 + j * 0.15), pan=(j % 3 - 1) * 0.4)
    place(sfx, chirps(L[k]["dur"] * 0.7, 18, 0.12), fr(k, 0.2), pan=-0.2, send=0.3)

# ---------------------------------------------------------------- Acts H–I: the clock (ticks follow actH.js clock() exactly)
def period_at(t):
    if at("h1") - 0.1 <= t < at("h2") - 0.1: return 0.6, min(1, max(0, (t - (at("h1") - 0.1) - 1.0) / 0.4))
    if t < at("h3") - 0.1: return 0.9, 1
    if t < at("i1") - 0.1: ta = at("h3") - 0.1; return max(0.03, 0.9 / (0.7 + np.exp((t - ta) * 1.35) * 0.47)), 1
    if t < at("i2") - 0.1: return 0.03, 1
    if t < at("i3") - 0.1:
        ta = at("i2") - 0.1; s = min(1, max(0, (t - ta) / 2.2)); s = s * s * (3 - 2 * s); return 0.03 + (1.0 - 0.03) * s, 1
    if t < at("j1") - 0.1: return 1.0, 0.6
    return None, 0


last = None
for i in range(int((at("h1") - 0.1) * 1000), int((at("j1") - 0.1) * 1000)):
    t_ = i / 1000; p, on = period_at(t_)
    if p is None: break
    k = int(t_ // p)
    if last is not None and k != last and on > 0.05:
        if p > 0.07: place(sfx, tick(0.55 * on * (1 if p >= 0.5 else 0.7)), t_, pan=-0.15, send=0.35)
        if p >= 0.5: place(sfx, hum(0.25, 220, 0.05 * on, 0.005, 0.2), t_, send=0.3)
    last = k
# when the ticks blur together they become a rising whine (the 3 GHz blur), and fall again as time slows
seg_a, seg_b = int((at("h3") + 2.0) * SR), int((at("i2") - 0.1 + 2.2) * SR)
tt = np.arange(seg_b - seg_a) / SR; tabs = tt + seg_a / SR
fw = np.array([1 / period_at(x)[0] for x in tabs[::480]]); fw = np.interp(np.arange(len(tt)), np.arange(0, len(tt), 480)[: len(fw)], fw)
fw = np.clip(fw, 1, 34) * 14
whine = (np.sin(2 * np.pi * np.cumsum(fw) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(fw * 2.01) / SR)) * np.clip((fw - 120) / 250, 0, 1)
place(sfx, whine * 0.09, seg_a / SR, send=0.3)
place(sfx, bell(86, 2.5, 0.3), at("h1") + 1.0, send=0.6)                                 # the control unit starts
for j, st in enumerate(["F", "D", "E", "W"]): place(sfx, zap(0.25, 600 + 250 * j, 0.15), fr("h2", 0.18 + j * 0.2), pan=(j - 1.5) * .3, send=0.3)   # fetch decode execute write
place(sfx, boom(0.6, 62), fr("h3", 0.6), send=0.5)                                       # "3,000,000,000 a second"
place(sfx, grains(1.4, 1500, 0.3), fr("h3", 0.6))
place(sfx, whoosh(3.5, 80, 1500, 0.8), at("i1") + 0.3)                                   # i1: the world outside freezes
tsd = at("i2") - 0.1                                                                     # i2: time slows (a tape-stop dive + a low thud)
tt = tt_(2.2); place(sfx, np.sin(2 * np.pi * np.cumsum(440 * np.exp(-tt * 1.8) + 30) / SR) * np.minimum(1, tt / 0.05) * np.exp(-tt * 0.9) * 0.18, tsd, send=0.4)
place(sfx, boom(0.7, 45), tsd + 2.2, send=0.6)
tsw = at("i2") - 0.1 + 2.0                                                               # the stopwatch HUD shows from ta+2
place(sfx, whoosh(L["i3"]["dur"] + 0.8, 200, 2500, 0.55), at("i3") + 0.2, pan=0.3)      # i3: the long walk to RAM
d4 = L["i4"]["dur"] + 0.9; tt = tt_(d4); place(sfx, hum(d4, 41, 0.12, 0.5, 0.6), at("i4")); place(sfx, bp(noise(len(tt)), 60, 400) * 0.15 * np.minimum(1, tt / .5) * np.clip((tt[-1] - tt) / .6, 0, 1), at("i4"))   # i4: storage, days away
place(sfx, riser(1.6, 0.35), at("i5") + 0.3); place(sfx, boom(0.5, 70), at("i5") + 1.9, send=0.5)   # i5: the cache rises next to the core
place(sfx, bell(81, 2.5, 0.4), at("i6") + 0.15, send=0.7); place(sfx, bell(88, 2.5, 0.25), at("i6") + 0.2, send=0.7)   # "the cache"

# ---------------------------------------------------------------- Acts J–K: a computer, everywhere; a face; sand again
place(sfx, riser(1.6, 0.45), at("j1") - 1.6); place(sfx, boom(0.85, 55), at("j1") - 0.1, send=0.6)
place(sfx, shutter(0.8), fr("j1", 0.3), pan=0.3)                                         # the camera
place(sfx, chirps(1.0, 10, 0.15), fr("j1", 0.6), pan=-0.3); place(sfx, bell(86, 2, 0.25), fr("j1", 0.62), send=0.5)   # the screen lights up
place(sfx, whoosh(2.5, 100, 3000, 1.0), at("j2") - 0.3)                                  # j2: into the supercomputer hall
dj = L["j2"]["dur"] + 0.6; place(sfx, hum(dj, 50, 0.08, 0.4, 0.5), at("j2")); tt = tt_(dj); place(sfx, bp(noise(len(tt)), 300, 3000) * 0.07 * np.minimum(1, tt / .4) * np.clip((dj - tt) / .5, 0, 1), at("j2"), send=0.2)   # fans
place(sfx, whoosh(1.6, 200, 4000, 0.6), at("k1") - 0.3)                                  # k1: back to the sea of switches
place(sfx, chirps(L["k1"]["dur"], 24, 0.1), at("k1") + 0.2, send=0.4)
place(sfx, chirps(L["k2"]["dur"] + .3, 40, 0.12), at("k2"), pan=0.2, send=0.4)          # k2: the dot-matrix face assembles
place(sfx, whoosh(2.0, 150, 3000, 0.7), fr("k3", 0.62) - 0.4)                            # k3: out to the globe at 62 %
place(sfx, riser(1.8, 0.4), at("k4") - 1.8); place(sfx, boom(0.7, 50), at("k4") - 0.1, send=0.7)   # k4: back to the grain of sand
place(sfx, grains(3.0, 220, 0.35, 3000, 12000), at("k4") + 0.3, send=0.3)
for k, m in enumerate([74, 78, 81, 86, 90]): place(sfx, bell(m, 4, 0.3), at("k4") + 1.0 + k * 0.35, pan=(k - 2) * .3, send=0.8)   # the circuit inside glows
place(sfx, boom(0.6, 60), at("end") - 0.05, send=0.6)                                    # end card
for k, m in enumerate([62, 69, 74, 78, 81]): place(sfx, bell(m, 4.5, 0.3), at("end") + k * 0.06, pan=(k - 2) * .25, send=0.8)

# ---------------------------------------------------------------- voice
vo = np.zeros(N, np.float32)
for ln in D["lines"]:
    w = wave.open(f"vo/{ln['key']}.wav"); sr = w.getframerate(); ch_ = w.getnchannels()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if ch_ == 2: x = x.reshape(-1, 2).mean(1)
    if sr != SR: g_ = np.gcd(sr, SR); x = resample_poly(x, SR // g_, sr // g_).astype(np.float32)
    voiced = x[np.abs(x) > 0.01]; x = x / max(1e-4, float(np.sqrt(np.mean(voiced ** 2))) if len(voiced) else 1.0) * 0.16   # level-match every line
    i0 = int(ln["at"] * SR); n_ = min(len(x), N - i0); vo[i0:i0 + n_] += x[:n_]
vo = bp(vo, 70, None, 2).astype(np.float32)
vo = np.tanh(vo * 2.2) / 2.2                                                             # gentle saturation / compression
verb[0] += vo * 0.08; verb[1] += vo * 0.08

# ---------------------------------------------------------------- one shared hall reverb (stereo, 3.2 s)
ln_ = int(3.2 * SR); ti = np.arange(ln_) / SR
ir = [bp(noise(ln_), 150, 7000) * np.exp(-ti * 2.1) * (1 - np.exp(-ti * 200)) for _ in range(2)]
ir = [x / np.sqrt((x ** 2).sum()) * 0.6 for x in ir]
wet = np.stack([oaconvolve(verb[c], ir[c])[:N] for c in range(2)]).astype(np.float32)

# ---------------------------------------------------------------- mix: duck the music under the voice
pres = (np.abs(vo) > 0.015).astype(np.float32)
k_ = int(0.3 * SR); pres = np.convolve(pres, np.ones(k_, np.float32) / k_, "same"); pres = np.clip(pres * 4, 0, 1)
k_ = int(0.25 * SR); pres = np.convolve(pres, np.ones(k_, np.float32) / k_, "same")
music *= 1 - 0.6 * pres; sfx *= 1 - 0.5 * pres; wet *= 1 - 0.45 * pres
mix = music * 1.0 + sfx * 0.8 + wet * 0.5
mix[0] += vo; mix[1] += vo
fade = np.clip(T / 0.05, 0, 1) * np.clip((DUR - T) / 2.0, 0, 1)
mix = mix * fade
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix *= 0.89 / np.max(np.abs(mix))
with wave.open("score.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix.T, -1, 1) * 32767).astype("<i2").tobytes())
rms = lambda x: round(float(np.sqrt(np.mean(x ** 2))), 4)
print("score.wav", DUR, "s  rms mix", rms(mix), "vo", rms(vo), "music", rms(music), "sfx", rms(sfx))
