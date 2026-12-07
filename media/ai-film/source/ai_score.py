# HOW DOES AI THINK? — the soundtrack, synthesised from scratch (no samples, no reference audio). Same engine as the sand
# film: a cinematic bed whose energy follows the acts, risers and impacts on reveals, sound design timed from the same
# formulas the picture uses (story.js / act*.js), the voice ducking the music, one hall reverb. Writes score.wav (48 kHz).
# Run: python3 ai_score.py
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
PAD = curve([(0, 0), (1.5, .5), (A("a3"), .55), (A("a4"), .8), (A("t1"), .6), (A("t3"), .8), (A("n1"), .7), (A("n2"), .9), (A("n3"), .5),
             (A("n4"), 1), (A("at1"), .6), (A("p1"), .7), (A("p3"), .6), (A("r1"), .45), (A("r2"), .6), (A("r4"), 1), (A("g1"), .9),
             (A("g2"), .7), (A("g4"), .85), (A("g5"), 1), (A("g6"), .7), (A("w1"), .35), (A("w2"), .3), (A("e1"), 1), (A("end") + 1.5, .9), (DUR, .0)])
PULSE = curve([(0, 0), (A("a4"), 0), (A("a4") + 1, .4), (A("t1"), .45), (A("n1"), .6), (A("n2"), .7), (A("n3"), .2), (A("n4"), 1),
               (A("at1"), .5), (A("p1"), .6), (A("p2"), .8), (A("p3"), .6), (A("r1"), .2), (A("r2"), .5), (A("r4"), 1), (A("g1"), .4),
               (A("g2"), .8), (A("g3"), .9), (A("g5"), 1), (A("g6"), .8), (A("w1") - .2, .8), (A("w1"), 0), (A("e1"), 0), (A("e1") + 1, .5), (A("end") + 1, 0)])
DRUM = curve([(0, 0), (A("a4"), 0), (A("a4") + .4, .4), (A("t1"), .2), (A("n1"), .3), (A("n2"), .6), (A("n3"), 0), (A("n4"), .9),
              (A("at1"), .2), (A("p2"), .5), (A("p3"), .3), (A("r1"), 0), (A("r3"), .4), (A("r4"), .9), (A("g1"), .6), (A("g2"), .5),
              (A("g4"), .7), (A("g5"), 1), (A("g6"), .7), (A("w1") - .2, .7), (A("w1"), 0), (A("e1"), 0), (A("e1") + 1, .5), (A("end"), .4), (A("end") + .5, 0)])
BRIGHT = curve([(0, 800), (A("a4"), 1800), (A("t3"), 2600), (A("n2"), 3000), (A("n4"), 3800), (A("at1"), 2000), (A("p2"), 2800), (A("r1"), 1200),
                (A("r4"), 3800), (A("g1"), 2600), (A("g5"), 4200), (A("w1"), 900), (A("e1"), 2400), (DUR, 2000)])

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
    if t0 > A("e1") + 2 - 1.0: break
    lvl, cut = lv(PAD, t0 + SEG / 2), lv(BRIGHT, t0 + SEG / 2)
    if lvl < 0.02: continue
    d = min(SEG + 2.0, A("e1") + 2 + 1.6 - (t0 - 0.6))
    for j, m in enumerate(ch[1:]):
        place(music, pad_note(hz(m), d, cut, 0.020 * lvl), t0 - 0.6, pan=(-0.55, 0.55, -0.25, 0.25, 0, 0.4)[j % 6], send=0.5)
    # sub drone on the root
    tt = tt_(d); f0 = hz(ch[0] - 12 if ch[0] > 40 else ch[0])
    place(music, (np.sin(2 * np.pi * f0 * tt) + 0.25 * np.sin(4 * np.pi * f0 * tt)) * np.minimum(1, tt / 1.2) * np.minimum(1, (d - tt) / 1.5).clip(0) * 0.10 * lvl, t0 - 0.6)
# the last chord rings on under the end card
d = DUR - (A("e1") + 2) + 1
for j, m in enumerate(FINAL[1:]):
    place(music, pad_note(hz(m), d, 2600, 0.018), A("e1") + 2, pan=(j % 3 - 1) * 0.5, send=0.6)

# arpeggio pulse: 16ths, plucked glass/triangle, ping-pong delay
arp = [1, 3, 2, 4, 3, 1, 4, 2]
for i, t0 in enumerate(np.arange(0.0, DUR, BEAT / 4)):
    g = lv(PULSE, t0)
    if g < 0.02: continue
    seg = int(t0 / SEG); ch = CH[seg % 4] if t0 < A("e1") + 2 else FINAL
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


# ---------------------------------------------------------------- sound design, act by act (times from story.js)
sh = lambda k: at(k) - 0.1                                                           # every shot starts 0.1 s before its line
# A: the phone. Keys tap while the question is typed (chat1 in story.js: a1 + 0.4 → end(a1) − 0.6), a send whoosh, the answer streams
ts, te = at("a1") + 0.4, end("a1") - 0.6; nq = 20
for j in range(nq): place(sfx, click(3000 + (j % 3) * 400, 0.35, 0.004), ts + j * (te - ts) / nq + rng.uniform(-0.02, 0.02), pan=0.15)
place(sfx, whoosh(0.4, 800, 6000, 0.6), end("a1") - 0.2, pan=0.2)
place(sfx, chirps(2.6, 9, 0.08), end("a1") + 0.2, pan=-0.1)
place(sfx, grains(L["a3"]["dur"] + 0.6, 400, 0.25, 3000, 10000), at("a3") + 0.7, send=0.3)          # a3: the letters turn into numbers
place(sfx, riser(at("t1") - sh("a4"), 0.5), sh("a4")); place(sfx, whoosh(1.8, 120, 3500, 1.0), sh("a4") + 0.6)   # a4: dive into the chip
place(sfx, boom(0.6, 60), sh("t1"), send=0.5)
# T: the laser cut (story: sweep ta+0.5 → ta+2.2), tiles separate, columns unroll, the map
tt = tt_(1.7); place(sfx, (bp(noise(len(tt)), 2500, 9000) * 0.25 + np.sin(2 * np.pi * 1800 * tt) * 0.05) * np.minimum(1, tt / .05) * np.clip((1.7 - tt) / .1, 0, 1), sh("t1") + 0.5, pan=0.1, send=0.2)
for i in range(6): place(sfx, click(1400 + i * 120, 0.5, 0.01), sh("t1") + 0.6 + i * 0.28 + 0.5, pan=(i - 2.5) * 0.15)
place(sfx, chirps(2.0, 24, 0.1), sh("t2") + 0.2, send=0.3); place(sfx, whoosh(1.6, 300, 5000, 0.5), sh("t2") + 0.2)
place(sfx, whoosh(2.2, 150, 3000, 0.8), sh("t3") + 0.2); place(sfx, bell(86, 3, 0.3), sh("t3") + 2.3, send=0.7)
place(sfx, bell(81, 2.5, 0.3), sh("t4") + 0.6, send=0.7); place(sfx, whoosh(0.8, 300, 4000, 0.6), sh("t4") + (at("n1") - at("t4")) * 0.5); place(sfx, bell(85, 2.5, 0.3), sh("t4") + (at("n1") - at("t4")) * 0.5 + 0.7, send=0.7)
# N: the network wakes, the counter, one dial (a knurled click per detent as it turns), all of it firing
place(sfx, riser(1.4, 0.4), sh("n1") - 1.2); place(sfx, boom(0.6, 55), sh("n1") + 0.2, send=0.5)
place(sfx, grains(L["n1"]["dur"] + 0.6, 900, 0.22, 3000, 11000), sh("n1") + 0.3, send=0.3)
place(sfx, grains(L["n2"]["dur"], 2000, 0.18, 4000, 12000), sh("n2") + 0.2, send=0.2)
for j in range(9): place(sfx, click(2200, 0.45, 0.006), sh("n3") + j * 0.13, pan=0.1)
place(sfx, bell(79, 2, 0.35), sh("n3") + 1.4, send=0.6); place(sfx, bell(86, 2, 0.3), sh("n3") + 1.9, send=0.6)
place(sfx, riser(1.2, 0.35), sh("n4") - 1.1); place(sfx, boom(0.8, 50), sh("n4") + 0.1, send=0.6); place(sfx, grains(L["n4"]["dur"] + 0.5, 3000, 0.35, 2500, 12000), sh("n4") + 0.1, send=0.3)
# attention: soft shimmer as beams appear; "river" chime; the meaning pops
for i in range(1, 6): place(sfx, bell(74 + i * 2, 1.8, 0.16), sh("at1") + 0.3 + i * 0.15, pan=(i - 3) * 0.2, send=0.6)
place(sfx, whoosh(1.0, 400, 5000, 0.4), sh("at2") + 1.0); place(sfx, bell(88, 2.5, 0.35), sh("at2") + 2.4, send=0.7)
place(sfx, bell(86, 2, 0.3), sh("at2") + 4.0, send=0.6); place(sfx, click(900, 0.4, 0.02), sh("at2") + 4.0, pan=0.4)
# P: bars grow, the pick, then the rounds (pick() splits the shot 0.42/0.24/0.18/0.16)
place(sfx, riser(1.8, 0.3), sh("p1") + 0.4)
D_ = at("p3") - at("p2"); s_ = sh("p2")
for j, f_ in enumerate([0.42, 0.24, 0.18, 0.16]):
    place(sfx, chirps(f_ * D_ * 0.35, 18, 0.08), s_, pan=-0.2); place(sfx, bell(81 + j * 2, 1.4, 0.3), s_ + f_ * D_ * 0.45, send=0.5); place(sfx, whoosh(0.4, 600, 6000, 0.4), s_ + f_ * D_ * 0.55); s_ += f_ * D_
place(sfx, chirps(L["p3"]["dur"], 8, 0.08), sh("p3") + 0.2, pan=0.1)
# R: dials spinning (ratchets), the mountain of pages, the wrong guess (buzz) then right (chime), the red wave back, learning
for j in range(14): place(sfx, click(1800 + (j % 4) * 300, 0.3, 0.005), sh("r1") + j * 0.11, pan=(j % 2 - .5) * .6)
place(sfx, boom(0.45, 65), sh("r1") + 1.6, send=0.5)
tt = tt_(2.4); place(sfx, bp(noise(len(tt)), 1500, 8000) * 0.12 * np.minimum(1, tt / .4) * np.clip((2.4 - tt) / .6, 0, 1), sh("r2"), send=0.3)   # pages rustle
tt = tt_(0.35); place(sfx, (np.sign(np.sin(2 * np.pi * 140 * tt)) * 0.08) * np.exp(-tt * 6), sh("r2") + 3.0, send=0.2)     # wrong: a low buzz
place(sfx, bell(86, 2, 0.35), sh("r2") + 3.6, send=0.6)
place(sfx, whoosh(L["r3"]["dur"] + 0.4, 2000, 150, 0.6), sh("r3") + 0.1); place(sfx, hum(L["r3"]["dur"], 80, 0.06, 0.3, 0.4), sh("r3"))
place(sfx, grains(L["r4"]["dur"] + 0.6, 2500, 0.25, 2500, 12000), sh("r4"), send=0.3); place(sfx, riser(L["r4"]["dur"] + 0.8, 0.45), sh("r4"))
# G: the chip. The cold plate lifts (module(): ta+0.6 → 2.2), cores flash all at once (cpuGpu(): 40 % of the shot), the tensor
# step (tensor(): flash ta+1.4 → 1.9), memory stacks part (memory(): ta+1.2 → 2.6), the data hall's air and fans
place(sfx, boom(0.85, 48), sh("g1") + 0.05, send=0.6); place(sfx, whoosh(1.6, 100, 2500, 0.6), sh("g1") + 0.6); place(sfx, hum(2.0, 100, 0.06, 0.6, 0.6), sh("g1") + 1.6)
for j in range(8): place(sfx, click(1000, 0.35, 0.02), sh("g2") + 0.05 + j / 3, pan=-0.4)
place(sfx, grains(2.0, 6000, 0.35, 3000, 12000), sh("g2") + 0.4 * (at("g3") - at("g2")), pan=0.4, send=0.3); place(sfx, zap(0.5, 900, 0.25), sh("g2") + 0.4 * (at("g3") - at("g2")), pan=0.4, send=0.3)
place(sfx, whoosh(1.2, 200, 3000, 0.4), sh("g3")); place(sfx, boom(0.55, 70), sh("g3") + 1.4, send=0.5); place(sfx, bell(88, 2.2, 0.35), sh("g3") + 1.45, send=0.6)
place(sfx, grains(1.6, 1500, 0.25, 3000, 11000), sh("g4") + 0.2); place(sfx, whoosh(1.4, 300, 4000, 0.5), sh("g4") + 1.2)
dh = at("g6") - at("g5") + 0.3; tt = tt_(dh); place(sfx, bp(noise(len(tt)), 200, 2500) * 0.09 * np.minimum(1, tt / .5) * np.clip((dh - tt) / .5, 0, 1), sh("g5"), send=0.3); place(sfx, hum(dh, 50, 0.07, 0.4, 0.5), sh("g5"))
place(sfx, whoosh(2.0, 100, 4000, 0.9), sh("g5")); place(sfx, riser(at("g6") - at("g5") - 0.2, 0.25), sh("g5"))
place(sfx, whoosh(2.4, 120, 4000, 0.9), sh("g6")); place(sfx, chirps(L["g6"]["dur"], 20, 0.1), sh("g6") + 1.0, send=0.4)
# W: the wrong answer. Keys, send, the answer, then a soft "error" two-note when the red flag shows (w2 + 0.6)
for j in range(14): place(sfx, click(3000 + (j % 3) * 400, 0.3, 0.004), sh("w1") + 0.2 + j * 0.09, pan=0.15)
place(sfx, whoosh(0.4, 800, 6000, 0.5), sh("w1") + 1.6)
tt = tt_(0.5)
for j, f_ in enumerate([494, 392]): place(sfx, np.sin(2 * np.pi * f_ * tt) * np.exp(-tt * 7) * 0.12, at("w2") + 0.6 + j * 0.16, send=0.4)
# E: back to the grain of sand, the circuit glows, end card
place(sfx, riser(1.8, 0.4), sh("e1") - 1.7); place(sfx, boom(0.7, 50), sh("e1"), send=0.7)
place(sfx, grains(3.0, 220, 0.3, 3000, 12000), sh("e1") + 0.3, send=0.3)
for k, m in enumerate([74, 78, 81, 86, 90]): place(sfx, bell(m, 4, 0.3), sh("e1") + 0.8 + k * 0.3, pan=(k - 2) * .3, send=0.8)
place(sfx, boom(0.6, 60), at("end") - 0.05, send=0.6)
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

