# THE FIRST 30 MINUTES — the soundtrack, synthesised from scratch (no samples, no reference audio). Engine from the AI film:
# a dark bed (drone + strings + a heartbeat pulse) whose tension follows the countdown, sound design timed from the same
# formulas the picture uses (story.js / rooms.js / you.js), the voice ducking the music, one hall reverb. Writes score.wav.
# Run: python3 nuke_score.py   (LINES=vo/est.json for a draft before the voice is finished)
import json, os, wave
import numpy as np
from scipy.signal import oaconvolve, resample_poly, butter, sosfilt

SR = 48000
D = json.load(open(os.environ.get("LINES", "vo/lines.json"))); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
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


# ---------------------------------------------------------------- the arc of the film (tension 0..1)
A = at
G0 = A("h2") - 0.15; CUT = 5.95                                       # the hook cuts to black at CUT; the globe opens at G0
TEN = curve([(0, .55), (CUT, .9), (CUT + .01, .2), (G0 + 0.6, .2), (G0 + 1.0, .7), (A("h3"), .6), (A("d1"), .45), (A("d4"), .6), (A("n1"), .8), (A("n3"), .4),
             (A("n4"), .5), (A("p1"), .7), (A("p4"), 1.0), (A("m1"), .7), (A("m3"), .9), (A("m4"), .6), (A("c1"), .55), (A("c4"), .75),
             (A("y1"), .3), (A("y2"), .95), (A("y4"), .7), (A("y6"), .55), (A("z1"), .05), (A("z2"), .3), (A("end"), .5), (DUR, .3)])
BEAT_ON = curve([(0, 0), (G0 + 1.2, 0), (G0 + 2.2, .6), (A("d1"), .35), (A("n1"), .7), (A("n3"), .2), (A("p1"), .6), (A("p4"), 1),
                 (A("m1"), .55), (A("m3"), .8), (A("c1"), .4), (A("c4"), .6), (A("y1"), 0), (A("y2") + 1, .9), (A("y5"), .6), (A("y6"), .4),
                 (A("z1") - .3, .4), (A("z1"), 0), (DUR, 0)])

# ---------------------------------------------------------------- music: F minor, 60 BPM, i–VI–III–VII, 2 bars a chord
BPM = 60; BEAT = 60 / BPM; SEG = 8 * BEAT
CH = [[41, 56, 60, 65, 68], [37, 56, 61, 65, 68], [44, 56, 60, 63, 68], [39, 55, 58, 63, 67]]
DAWN = [44, 56, 60, 63, 68, 72, 75]                         # T+30:00 — the sun comes up, the chord opens to A-flat major


def pad_note(f, d, cut, g):      # band-limited soft saw, two detuned voices, slow attack — low strings
    tt = tt_(d); s = np.zeros_like(tt)
    for n_ in range(1, 14):
        if f * n_ > 9000: break
        a = (1 / n_) / (1 + (f * n_ / cut) ** 2)
        for det in (-0.003, 0.003): s += a * np.sin(2 * np.pi * f * (1 + det) * n_ * tt + n_ * 1.3 + det * 400)
    e = np.minimum(1, tt / 2.0) * np.minimum(1, (d - tt) / 2.0).clip(0)
    return s * e * g


for i in range(int(DUR / SEG) + 1):
    t0 = i * SEG; ch = CH[i % 4]
    if t0 > A("z2") - 1: break
    lvl = lv(TEN, t0 + SEG / 2); cut = 500 + 1800 * lvl
    d = min(SEG + 2.5, A("z2") + 1.5 - (t0 - 0.8))
    if d < 1: continue
    for j, m in enumerate(ch[1:]):
        place(music, pad_note(hz(m), d, cut, 0.017 * (0.35 + lvl)), t0 - 0.8, pan=(-0.5, 0.5, -0.2, 0.2)[j], send=0.5)
    tt = tt_(d); f0 = hz(ch[0])                                  # sub drone, slow beating (two close sines)
    place(music, (np.sin(2 * np.pi * f0 * tt) + np.sin(2 * np.pi * (f0 + 0.35) * tt) * 0.8 + 0.2 * np.sin(4 * np.pi * f0 * tt))
          * np.minimum(1, tt / 1.5) * np.minimum(1, (d - tt) / 1.5).clip(0) * 0.08 * (0.4 + lvl), t0 - 0.8)
d = DUR - A("z2") + 0.5                                         # the dawn chord, under the last lines and the end card
for j, m in enumerate(DAWN[1:]):
    place(music, pad_note(hz(m), d, 2200, 0.016), A("z2") - 0.3, pan=(j % 3 - 1) * 0.5, send=0.7)
tt = tt_(d); place(music, np.sin(2 * np.pi * hz(32) * tt) * np.minimum(1, tt / 3) * np.clip((d - tt) / 3, 0, 1) * 0.08, A("z2") - 0.3)

# heartbeat pulse: a "lub-dub" sub thump; the heart speeds up with the tension (54 → 96 bpm)
t0 = 0.0
while t0 < DUR:
    g = lv(BEAT_ON, t0); rate = 54 + 42 * lv(TEN, t0)
    if g > 0.03:
        for off, a_ in ((0, 1.0), (0.28, 0.6)):
            tt = tt_(0.4); f = 46 + 30 * np.exp(-tt * 25)
            place(music, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9) * 0.32 * g * a_, t0 + off)
            place(music, bp(noise(len(tt)), 60, 400) * env(len(tt), 0.002, 0.03) * 0.08 * g * a_, t0 + off)
    t0 += 60 / rate

# high string tremolo when the tension peaks (> 0.75)
for t0 in np.arange(0, DUR, 0.125):
    g = (lv(TEN, t0) - 0.75) * 4
    if g <= 0: continue
    seg = int(t0 / SEG); m = CH[seg % 4][4] + 12
    tt = tt_(0.2); place(music, np.sin(2 * np.pi * hz(m) * tt) * env(len(tt), 0.01, 0.06) * 0.03 * g, t0, pan=0.4, send=0.4)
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

def klaxon(d, g=1.0):                # an alarm: square two-tone, 2 Hz, band-limited
    tt = tt_(d); f = np.where((tt * 2) % 1 < 0.5, 620, 520)
    return bp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 300, 3500) * np.minimum(1, tt / 0.02) * np.clip((d - tt) / 0.1, 0, 1) * 0.3 * g


def ping(g=1.0, f=1250):             # a radar / sonar ping with a long tail
    tt = tt_(2.2); return (np.sin(2 * np.pi * f * tt) * np.exp(-tt * 2.6) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt) * np.exp(-tt * 5)) * np.minimum(1, tt / 0.004) * 0.25 * g


def rumble(d, g=1.0, lo=30, hi=220):  # a rocket / jet roar: low filtered noise, slow swell
    tt = tt_(d); return bp(noise(len(tt)), lo, hi, 2) * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 0.7 * g


def tape(d, g=1.0):                  # an old tape: hiss + wow (slow pitch wobble on a low hum)
    tt = tt_(d); return (bp(noise(len(tt)), 3000, 12000) * 0.15 + np.sin(2 * np.pi * 60 * tt + 2 * np.sin(2 * np.pi * 0.7 * tt)) * 0.12) * np.minimum(1, tt / 0.3) * np.clip((d - tt) / 0.3, 0, 1) * g


def alert_tone(g=1.0):               # a phone emergency alert (our own): a harsh 2-tone burst + the buzz of the vibration motor
    d = 0.9; tt = tt_(d); f = np.where(tt % 0.3 < 0.15, 853, 1046)
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.25 + np.sin(2 * np.pi * f * tt / 1) * 0.3
    vib = np.sin(2 * np.pi * 165 * tt) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 7 * tt))) * 0.35
    return bp(s, 400, 5000) * np.minimum(1, tt / 0.01) * np.clip((d - tt) / 0.04, 0, 1) * g + vib * g * 0.5


def steps(n, dt, g=1.0, lo=120, hi=2500):     # footsteps on wood/concrete
    out = np.zeros(int((n * dt + 0.5) * SR))
    for i in range(n):
        m = int(0.15 * SR); s = bp(noise(m), lo, hi) * env(m, 0.002, 0.03) + np.sin(2 * np.pi * 90 * np.arange(m) / SR) * env(m, 0.002, 0.05) * 0.6
        j = int((i * dt + rng.uniform(-0.03, 0.03)) * SR); j = max(0, j); out[j:j + m] += s[: len(out) - j] * rng.uniform(0.7, 1)
    return out * g


def wind(d, g=1.0):                  # wind with gusts
    tt = tt_(d); x = noise(len(tt)); gust = 0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * tt) * np.sin(2 * np.pi * 0.31 * tt + 1)
    return bp(x, 200, 1600) * gust * np.minimum(1, tt / 2) * np.clip((d - tt) / 2, 0, 1) * g


# ---------------------------------------------------------------- sound design, shot by shot (times from story.js / rooms.js / you.js)
# the hook: a far blast, its roar growing as the dust wall rolls in, wind, debris — then a hard cut to silence at CUT
place(sfx, boom(0.8, 34), 0.0, send=0.6); place(sfx, rumble(CUT + 0.3, 0.7, 22, 160), 0.0, send=0.3)
rr = rumble(2.4, 1.0, 30, 400); place(sfx, rr * np.linspace(0.2, 1.4, len(rr)), CUT - 2.4, send=0.2)
place(sfx, wind(CUT - 2.6 + 1.0, 0.7), 2.6, send=0.2); place(sfx, grains(CUT - 4.2, 90, 0.18, 1200, 6000), 4.2, send=0.2)
place(sfx, crackle(CUT - 4.6, 60, 0.25), 4.6, send=0.2); place(sfx, riser(2.2, 0.35), CUT - 2.2, send=0.3)
for k in range(5): place(sfx, whoosh(0.35, 300, 4000, 0.35), 4.6 + k * 0.27, pan=(-1) ** k * 0.6)   # debris flying past
lt = G0 + 0.8                                                        # the launch flash
place(sfx, boom(0.9, 46), lt - 0.05, send=0.4); place(sfx, rumble(9, 0.9), lt - 0.3, send=0.3)
place(sfx, riser(2.0, 0.25), lt - 2.0, send=0.3)
for k in range(int((A("d1") - G0 - 1.2) / 1.0)): place(sfx, tick(0.25), G0 + 1.2 + k, pan=0.5)     # the T+ clock starts
place(sfx, chirps(A("d2") - A("d1"), 6, 0.08), A("d1"), pan=-0.3, send=0.3)                        # satellites stare
place(sfx, whoosh(1.2, 300, 6000, 0.5), A("d2") - 0.6, send=0.3); place(sfx, hum(A("d3") - A("d2"), 60, 0.04), A("d2"))   # IR view
place(sfx, whoosh(1.5, 200, 3000, 0.5), A("d3") - 0.6, send=0.3)
# NORAD: the alarm, the room, the keys
place(sfx, klaxon(2.5, 0.5), A("n1") - 0.2, send=0.6); place(sfx, hum(A("n2") - A("n1") + 0.5, 120, 0.05), A("n1") - 0.25)
for k in range(30): place(sfx, click(rng.uniform(1800, 2600), 0.18, 0.004), A("n1") + 1.5 + k * 0.11 + rng.uniform(0, 0.05), pan=-0.4)
place(sfx, steps(8, 0.45, 0.35, 150, 2000), A("n1") + 0.8, pan=0.3, send=0.2)
for k in range(4): place(sfx, ping(0.7), A("n2") + k * 2.0, pan=(k % 2 - 0.5) * 0.4, send=0.5)                  # radar
place(sfx, tape(A("n4") - A("n3"), 0.6), A("n3") - 0.25); place(sfx, relay(0.6), A("n3") - 0.2)               # 1979 tape
place(sfx, hum(A("p1") - A("n4"), 50, 0.07), A("n4") - 0.25); place(sfx, bp(noise(int(0.4 * SR)), 9000, 15000) * 0.02, A("n4"))   # 1983 CRT
for k in range(5): place(sfx, zap(0.18, 700, 0.18), A("n4") + 1.2 + k * 0.9, pan=0.2)                       # СТАРТ blinks
# the President, the football, the biscuit, the choice
place(sfx, steps(6, 0.5, 0.35, 100, 1800), A("p1") + 0.3, pan=-0.2, send=0.3); place(sfx, boom(0.25, 70), A("p1") - 0.2)
place(sfx, relay(0.9), A("p2") + 2.2, pan=0.1); place(sfx, relay(0.8), A("p2") + 2.5, pan=-0.1)               # case latches
place(sfx, shutter(0.5), A("p3") + 0.8); place(sfx, bell(84, 1.5, 0.15), A("p3") + 0.9, send=0.5)            # card out
for k in range(4): place(sfx, tick(0.6, 2600), A("p4") + 0.6 + k * 1.6, send=0.2)                           # decide: loud ticks
# missile defence
place(sfx, whoosh(1.8, 150, 2500, 0.5), A("m1") - 0.8, send=0.3); place(sfx, rumble(A("m2") - A("m1"), 0.25, 40, 160), A("m1"))
for k in range(3): place(sfx, boom(0.4, 55), A("m2") + 0.6 + k * 0.7, pan=(k - 1) * 0.5, send=0.4); place(sfx, rumble(4, 0.5), A("m2") + 0.6 + k * 0.7)
hit = A("m4") - 0.25 - 1.2; place(sfx, riser(1.5, 0.35), hit - 1.5); place(sfx, boom(1.0, 60), hit, send=0.6)  # bullet hits bullet
place(sfx, grains(A("c1") - A("m4"), 120, 0.15, 3000, 9000), A("m4"), send=0.5)                              # decoys glitter
# command posts: jet engines and radio
place(sfx, rumble(A("c4") - A("c1"), 0.12, 60, 900), A("c1") - 0.25)
for k in range(int((A("c4") - A("c1")) / 3)): place(sfx, bp(noise(int(0.5 * SR)), 1200, 3500) * env(int(0.5 * SR), 0.01, 0.15) * 0.05, A("c1") + k * 3 + rng.uniform(0, 1), pan=0.5)
for k in range(10): place(sfx, ping(0.12, 1900), A("c2") + 1 + k * 0.9, pan=-0.4)                          # the 5-mile wire, VLF blips
# the blast door: warning beeps, the hydraulics, the heavy stop
dc = A("c4") + 2.9
for k in range(6): place(sfx, click(980, 0.4, 0.06), A("c4") - 0.2 + k * 0.5, send=0.5)
place(sfx, hum(3.0, 47, 0.12, 0.5, 0.3), A("c4") + 0.05); place(sfx, rumble(3.0, 0.4, 25, 120), A("c4") + 0.05)
place(sfx, boom(1.1, 40), dc, send=0.9); place(sfx, relay(0.8), dc + 0.35, send=0.6)
place(sfx, wind(A("y1") - dc, 0.06), dc)
# you: the phone
place(sfx, hum(A("y2") - A("y1"), 60, 0.02), A("y1") - 0.25)
for k in range(3): place(sfx, alert_tone(0.75), A("y2") + 0.05 + k * 1.1, send=0.25)
for k in range(int((A("y4") - A("y2") - 4) / 1.0)): place(sfx, tick(0.3), A("y2") + 4 + k, pan=0.4)        # 38 minutes
place(sfx, steps(9, 0.32, 0.4, 100, 2200), A("y4") + 0.3, send=0.3)                                      # down the stairs
place(sfx, hum(A("y6") - A("y4"), 60, 0.025), A("y4"))
place(sfx, wind(A("z1") - A("y6") + 0.5, 0.25), A("y6") - 0.25, send=0.3); place(sfx, grains(A("z1") - A("y6"), 60, 0.05, 2000, 7000), A("y6"))
# T+30:00 — almost silence, one sub swell, then the dawn
place(sfx, riser(1.2, 0.15), A("z1") - 1.2); place(sfx, boom(0.35, 38), A("z1"), send=0.8)
for k, m in enumerate([56, 63, 68, 72, 75]): place(sfx, bell(m, 4.5, 0.25), A("end") + k * 0.06, pan=(k - 2) * .25, send=0.8)
# ---------------------------------------------------------------- voice
vo = np.zeros(N, np.float32)
for ln in D["lines"]:
    fn = f"vo/{ln['key']}.wav"
    if not os.path.exists(fn): continue
    w = wave.open(fn); sr = w.getframerate(); ch_ = w.getnchannels()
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
gate = np.where((T >= CUT) & (T < G0 + 0.02), 0.0, 1.0).astype(np.float32); gate = np.convolve(gate, np.ones(48, np.float32) / 48, 'same')   # the hard cut: silence
music *= gate; sfx *= gate; wet *= gate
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

