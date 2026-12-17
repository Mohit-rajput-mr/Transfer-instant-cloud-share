#!/usr/bin/env python3
"""EVERY HIT SPLITS A BALL — the sound (jaws-film: the clapping blades, with music; from the swing-film v2 copy), every hit placed from the sim's own event log
(make_events.cjs) on its frame. Our own synthesis, nothing sampled.
  bang  — jaws-film: the blades bang twice a cycle — shut (a clap: snare-clap + a bright steel clash) and open, flat onto both plates
          (a kick + a low clang + the bass). So the film plays its own backbeat: kick · clap · kick · clap, in A minor (Am · F · C · G).
          (below, from swing-film v2:) every time the paddle slams flush onto a plate: a steel clang + a kick. The bangs ARE the beat of the
          music (owner 2026-12-17: "satisfying music which properly syncs with each bang"): one bang per beat (BEAT 0.75 s, 80 bpm),
          a 4-bar loop in D (D · Bm · G · A), one chord per bar of 4 bangs. The bass note lands on each bang; layers come in as the
          count grows (pad → bass → plucked arpeggio in 8ths → offbeat hats → claps → 16ths when it is full), a riser into the break.
          Split tinks stay in D major pentatonic, so they sit in the key
  start — rod: the bar slides down from its block (a servo whir, a clunk as it locks); bell: the bell's pivot starts to rock
  drop  — the first ball drops in: a glass plink
  split — the bar / bell hits a ball and it splits: a bright glass "tink"; its note is set by how high in the tank it happened
          (two octaves of a pentatonic scale, low at the bottom), panned to the place
  bell  — (bell mode) each swing: a soft low "whomp" as it turns at each end
  strain — v3: from "no room left" to the break: a low groan that swells as they squeeze in; the steel creaks at the end
  crack  — v3: the tank breaks: a snap, a low boom, the steel ringing, concrete crumbling; then the balls pour down (a glass
           rattle, hard landings click louder)
  end    — the answer: a warm chord
usage: python3 ball_sound.py events.json score.wav"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile
FS = 48000
ev_path, out_path = sys.argv[1], sys.argv[2]
D = json.load(open(ev_path)); EV = D["ev"]; MODE = D["mode"]; OVER = D["over"]; STOP = D["stop"]; CRACK = D.get("crack", -1); DUR = D["end"]
NS = int(DUR * FS) + FS; L = np.zeros(NS); R = np.zeros(NS); rng = np.random.default_rng(1024)
t_ = lambda n: np.arange(n) / FS
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=FS, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=FS, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=FS, output="sos"), x)
def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * FS))
    if i >= NS or i < 0 or gain <= 0: return
    n = min(len(sig), NS - i); L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan)); R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))
PENTA = [0, 2, 4, 7, 9]
def note(step, base=261.63): o, k = divmod(step, 5); return base * 2 ** (o + PENTA[k] / 12)
def tink(f, seed):
    r = np.random.default_rng(seed); n = int(0.6 * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.16) + 0.35 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt / 0.05) + 0.15 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt / 0.018)
    v += 0.25 * hp(r.standard_normal(n), 4000) * np.exp(-tt / 0.0012); v *= 1 - np.exp(-tt / 0.0006); return v / np.max(np.abs(v))
def click(f, seed, dur=0.05):
    r = np.random.default_rng(seed); n = int(dur * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.008) + 0.5 * np.sin(2 * np.pi * f * 2.3 * tt) * np.exp(-tt / 0.004) + 0.4 * hp(r.standard_normal(n), 3000) * np.exp(-tt / 0.0015)
    return v / np.max(np.abs(v))
pan = lambda x: float(np.clip((x - 540) / 450, -1, 1)) * 0.7
def dens(ts, w=0.25): ts = np.asarray(ts); return (np.searchsorted(ts, ts + w / 2) - np.searchsorted(ts, ts - w / 2)) / w
# the machine starts
if MODE == "rod":   # servo whir 0.2–1.5 s as the bar slides down, a clunk as it locks (sim: ROD0 0.2, TDN 1.3)
    n = int(1.3 * FS); tt = t_(n); u = tt / 1.3; sp = 6 * u * (1 - u)
    wh = (np.sin(2 * np.pi * np.cumsum(180 + 260 * sp) / FS) * 0.5 + 0.3 * bp(rng.standard_normal(n), 600, 2400)) * sp / 1.5
    place(wh, 0.2, 0.25)
    n = int(0.5 * FS); tt = t_(n); clunk = np.sin(2 * np.pi * 95 * tt) * np.exp(-tt / 0.06) + 0.5 * bp(rng.standard_normal(n), 300, 2500) * np.exp(-tt / 0.02)
    place(clunk / np.max(np.abs(clunk)), 1.5, 0.45)
for e in EV:
    if e["k"] == "drop": place(tink(note(9), 7), e["t"] + 0.32, 0.3)   # (it falls ~0.3 s before it lands)
# ---------------------------------------------------------------- the music, on the bangs (swing-film v2)
mf = lambda m: 440.0 * 2 ** ((m - 69) / 12)
BANGS = [e["t"] for e in EV if e["k"] == "slam"]; CLAP0 = next(e for e in EV if e["k"] == "slam")["clap"]; BEAT = BANGS[1] - BANGS[0]
GRID = list(BANGS); 
while GRID[-1] < DUR + 1: GRID.append(GRID[-1] + BEAT)
GRID = [g for g in GRID if g < CRACK - 1e-6]            # the rhythm stops with the break
FULLT = next(e["t"] for e in EV if e["k"] == "full")
DBLT = [e["t"] for e in EV if e["k"] == "double"]; dbl_at = lambda t: sum(1 for x in DBLT if x <= t)
CH = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]]; ROOT = [33, 29, 36, 31]   # Am · F · C · G
def pluck(f, dec=0.28, dur=0.9, bright=1.0):
    n = int(dur * FS); tt = t_(n); v = sum((0.6 ** k) * bright ** k * np.sin(2 * np.pi * f * (k + 1) * tt) * np.exp(-tt / (dec / (1 + 0.6 * k))) for k in range(5))
    return v * (1 - np.exp(-tt / 0.003)) / 1.6
def bassn(f, dur=0.7):
    n = int(dur * FS); tt = t_(n); v = np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * tt) + 0.12 * np.sin(2 * np.pi * 3 * f * tt)
    return v * (1 - np.exp(-tt / 0.004)) * np.exp(-tt / 0.32)
def kick():
    n = int(0.35 * FS); tt = t_(n); return np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-tt / 0.03)) / FS) * np.exp(-tt / 0.12)
def clang(seed):
    r = np.random.default_rng(seed); n = int(0.9 * FS); tt = t_(n); f = mf(50)
    v = sum(a * np.sin(2 * np.pi * f * m * tt + r.uniform(0, 6)) * np.exp(-tt / d) for m, a, d in [(1, 1, 0.35), (2.0, 0.6, 0.25), (2.92, 0.45, 0.16), (4.17, 0.3, 0.09), (5.4, 0.25, 0.05)])
    v += 0.8 * hp(r.standard_normal(n), 2500) * np.exp(-tt / 0.006); return v / np.max(np.abs(v))
def hat(seed):
    r = np.random.default_rng(seed); n = int(0.08 * FS); tt = t_(n); return hp(r.standard_normal(n), 7000, 4) * np.exp(-tt / 0.022)
def clap(seed):
    r = np.random.default_rng(seed); n = int(0.3 * FS); tt = t_(n); env = sum(np.exp(-np.maximum(tt - d, 0) / 0.012) * (tt >= d) for d in (0, 0.011, 0.023)) + 0.5 * np.exp(-tt / 0.09)
    return bp(r.standard_normal(n), 900, 2600) * env / 3
def pad(ch, dur, cut):
    n = int(dur * FS); tt = t_(n); v = np.zeros(n)
    for m in ch + [ch[0] - 12]:
        for dt_ in (-0.12, 0, 0.12):
            f = mf(m + dt_); v += sum(np.sin(2 * np.pi * f * k * tt + k) / k for k in range(1, 7))
    v = lp(v, cut, 2) / 12; a = min(0.35, dur / 3); env = np.clip(tt / a, 0, 1) * np.clip((dur - tt) / a, 0, 1); return v * env
KK, CL, HT, CP = kick(), [clang(900 + k) for k in range(4)], [hat(950 + k) for k in range(4)], [clap(970 + k) for k in range(2)]
# intro: a soft pad on D and a swell into the first bang
place(pad(CH[0], BANGS[0] + 0.2, 900), 0.0, 0.10)
n = int(BANGS[0] * FS); tt = t_(n); sw = bp(rng.standard_normal(n), 800, 5000) * (tt / BANGS[0]) ** 3; place(sw, 0.0, 0.05)
for k, tb in enumerate(GRID):
    bar, beat = k // 4, k % 4; ci = bar % 4; d = dbl_at(tb); full = tb >= FULLT; sq = np.clip((tb - FULLT) / max(CRACK - FULLT, 1), 0, 1)
    # the bang itself: steel clang + kick (every one), louder as the machine works harder
    isclap = (k % 2 == 0) == (CLAP0 == 1)
    if isclap: place(CP[k % 2], tb, 0.42); place(hp(CL[k % 4], 900), tb, 0.30)       # shut: clap + a bright clash
    else: place(KK, tb, 0.6); place(CL[k % 4], tb, 0.22, 0.3 if k % 4 == 1 else -0.3)   # open, flat on the plates: kick + low clang
    if beat == 0: place(pad(CH[ci], 4 * BEAT + 0.3, 700 + 1600 * sq + 60 * d), tb, 0.08 + 0.03 * min(d, 8) / 8)
    if not isclap: place(bassn(mf(ROOT[ci])), tb, 0.32 if d >= 1 else 0.2)
    else: place(bassn(mf(ROOT[ci] + 12), 0.3), tb + BEAT / 2, 0.12 if d >= 2 else 0)
    if d >= 3:   # plucked arpeggio: 8ths, then 16ths once full
        sub = 4 if full else 2; pat = [0, 1, 2, 1, 2, 0, 1, 2]
        for j in range(sub):
            m = CH[ci][pat[(beat * sub + j) % len(pat)]] + (12 if (j % 2 == 1 and full) else 0)
            place(pluck(mf(m), 0.22 if full else 0.3), tb + j * BEAT / sub, 0.10 if j else 0.13, 0.3 * (-1) ** j)
    if d >= 5: place(HT[k % 4], tb + BEAT / 2, 0.06, 0.25)
    if full: place(HT[(k + 1) % 4], tb + BEAT / 4, 0.03, -0.25); place(HT[(k + 2) % 4], tb + 3 * BEAT / 4, 0.03, -0.25)
    if d >= 8 and not isclap: place(KK, tb + BEAT * 0.75, 0.3)                       # a pickup kick
# riser into the break (last 4 beats): noise sweeping up + a rising tone
RL = 4 * BEAT; n = int(RL * FS); tt = t_(n); u = tt / RL
rs = bp(rng.standard_normal(n), 600, 7000) * u ** 2 + 0.3 * np.sin(2 * np.pi * np.cumsum(mf(57) * 2 ** (u * 2)) / FS) * u ** 2
place(rs, CRACK - RL, 0.14)
# after the break: the D chord rings out with a slow arpeggio, fading
for j in range(12):
    tb = CRACK + 1.2 + j * BEAT / 2; place(pluck(mf([57, 60, 64, 69][j % 4]), 0.5, 1.4), tb, 0.10 * (1 - j / 14))
place(pad(CH[0], DUR - CRACK, 1400), CRACK + 0.4, 0.10)
# every hit: a tink, its note from the height in the tank (y 460 top … 1160 bottom of the V)
sp = [e for e in EV if e["k"] == "split"]; sd = dens([e["t"] for e in sp])
TK = {k: [tink(note(k), 50 + 7 * k + v) for v in range(3)] for k in range(10)}
for i, (e, d) in enumerate(zip(sp, sd)):
    k = int(np.clip((1160 - e["y"]) / 700 * 10, 0, 9))
    place(TK[k][i % 3], e["t"], 0.24 * min(1.0, (2.5 / max(d, 1e-6)) ** 0.5), pan(e["x"]))
# the bell: a soft whomp at each end of its swing (sim: BT 1.8 s, sin swing → ends at t = BT/4 + k·BT/2)
if MODE == "bell":
    n = int(0.5 * FS); tt = t_(n); wm = lp(rng.standard_normal(n), 220, 3) * np.exp(-tt / 0.12) * 4 + np.sin(2 * np.pi * 70 * tt) * np.exp(-tt / 0.15)
    wm /= np.max(np.abs(wm)); BT = 1.8; tb = BT / 4; k = 0
    while tb < STOP + 0.2: place(wm, tb, 0.22, 0.4 if k % 2 == 0 else -0.4); tb += BT / 2; k += 1
# v3 strain: from "no room left" to the break, a groan that swells as they squeeze in, and creaks at the end
if CRACK > 0:
    FULL = next(e["t"] for e in EV if e["k"] == "full"); GL = CRACK - FULL
    n = int((GL + 0.2) * FS); tt = t_(n); u = np.clip(tt / GL, 0, 1)
    groan = lp(rng.standard_normal(n), 140, 4) * 6 + np.sin(2 * np.pi * np.cumsum(40 + 18 * u + 3 * np.sin(2 * np.pi * 2.3 * tt)) / FS) * 0.6
    place(groan * (0.15 + 0.85 * u ** 2) * np.clip(tt / 1.0, 0, 1) * np.exp(-np.maximum(tt - GL, 0) / 0.03), FULL, 0.5)
    for j, dt in enumerate([2.4, 1.7, 1.1, 0.7, 0.4, 0.15]):          # (film.js: hairline cracks creep in over the last ~2 s)
        m = int(0.25 * FS); ts = t_(m); f0 = 900 + 260 * j
        cr = bp(rng.standard_normal(m), f0, f0 * 1.6) * np.exp(-ts / 0.05) * (1 + 0.6 * np.sin(2 * np.pi * 37 * ts))
        place(cr / np.max(np.abs(cr)), CRACK - dt, 0.18 + 0.05 * j, (j % 3 - 1) * 0.5)
    # the break: snap + boom + the steel ringing + concrete crumbling
    n = int(3.5 * FS); tt = t_(n)
    snap = hp(rng.standard_normal(n), 1500) * np.exp(-tt / 0.03) + bp(rng.standard_normal(n), 300, 3000) * np.exp(-tt / 0.12) * 0.6
    boom = np.sin(2 * np.pi * np.cumsum(42 + 60 * np.exp(-tt / 0.06)) / FS) * np.exp(-tt / 0.7)
    ring = sum(np.sin(2 * np.pi * f * tt + k) * np.exp(-tt / (0.9 - 0.1 * k)) for k, f in enumerate([523.0, 1187.0, 1873.0, 2671.0])) / 4
    crum = bp(rng.standard_normal(n), 150, 1800) * np.exp(-tt / 0.35) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 13 * tt)))
    place(snap / np.max(np.abs(snap)), CRACK, 0.9); place(boom, CRACK, 0.9); place(ring, CRACK + 0.01, 0.25, -0.3); place(crum / np.max(np.abs(crum)), CRACK + 0.02, 0.3, 0.2)
    # the pour: glass rattle — many tiny clicks, densest as they hit the heap, thinning as it settles
    CK = [click(2200 + 140 * k, 300 + k, 0.03) for k in range(12)]; tt0 = 0.25
    while tt0 < 5.0:
        rate = 900 * np.exp(-max(tt0 - 1.0, 0) / 0.8) * min(1.0, tt0 / 0.6)
        place(CK[rng.integers(12)], CRACK + tt0, 0.05 * float(rng.uniform(0.5, 1.0)), float(rng.uniform(-0.8, 0.8))); tt0 += float(rng.exponential(1.0 / max(rate, 4)))
lands = [e for e in EV if e["k"] == "land"]; ld = dens([e["t"] for e in lands])
for i, (e, d) in enumerate(zip(lands, ld)): place(click(1100 + 6 * (i % 40), 700 + i), e["t"], 0.16 * min(1.0, (6.0 / max(d, 1e-6)) ** 0.5), pan(e["x"]))
# the answer: a chord as the final count comes up (film.js: at crack + 1.2 s)
n = int(4.6 * FS); tt = t_(n)
chord = sum(np.sin(2 * np.pi * f * tt + k) for k, f in enumerate([110.0, 164.81, 220.0, 261.63, 329.63, 440.0])) / 6
chord *= np.clip(tt / 0.3, 0, 1) * np.exp(-np.maximum(tt - 1.8, 0) / 1.3); place(lp(chord, 2600), CRACK + 1.2, 0.4)
bed = lp(rng.standard_normal(NS), 300) * 0.012; L += bed; R += bed
def reverb(x):
    n = int(1.2 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.25); ir = lp(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2)); return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.2 * reverb(L); R = R + 0.2 * reverb(R); L = hp(L, 30); R = hp(R, 30)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
body = st[int(2 * FS): int(CRACK * FS)]; st *= 0.15 / np.sqrt(np.mean(body ** 2)); st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b): x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | dB 0-10", seg(0, 10), "| 10-25", seg(10, 25), "| 25-crack", seg(25, CRACK), "| crack+0-2", seg(CRACK, CRACK + 2), "| end", seg(CRACK + 2, DUR))
