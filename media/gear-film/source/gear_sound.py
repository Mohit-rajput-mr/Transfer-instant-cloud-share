#!/usr/bin/env python3
"""GEAR vs MARBLES v2 — the sound, every effect placed from the sim's own event log (make_events.cjs → events.json), so each
sound sits on the frame where it happens. Our own synthesis, nothing sampled. One sound per action:
  crush  — a glass marble cracking: a bright noise snap + two or three glassy pings (smaller marble → higher), a soft thump
  spawn  — a new marble popping in: a short rising bubble "bloop", tuned to a pentatonic note by colour
  clack  — marble on marble: a tiny glass click, louder for harder hits
  wall   — marble on the steel ring: a short metallic tick
  tick   — the gear's teeth meshing with the ring: a mechanical ratchet click per ring tooth, plus a low whirr bed
  double — the marbles have doubled (2, 4, 8 …): a two-note chime that climbs one step higher every doubling
  tooth  — the gear gains its two teeth: a soft bell under the chime
  strain — the last seconds: the brass groans, and each crack that runs across the gear ticks and splinters
  crack  — the gear breaks: a snap, a low boom, a metal ring, the shards clattering, the marbles slumping
usage: python3 gear_sound.py events.json score.wav DURATION"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

FS = 48000
ev_path, out_path, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
D = json.load(open(ev_path)); EV = D["ev"]; CRACK = D["crack"]
NS = int(DUR * FS) + FS
L = np.zeros(NS); R = np.zeros(NS)
rng = np.random.default_rng(1216)
t_ = lambda n: np.arange(n) / FS
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=FS, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=FS, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=FS, output="sos"), x)
def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * FS));
    if i >= NS or gain <= 0: return
    n = min(len(sig), NS - i); g_l = gain * np.sqrt(0.5 * (1 - pan)); g_r = gain * np.sqrt(0.5 * (1 + pan))
    L[i:i + n] += sig[:n] * g_l; R[i:i + n] += sig[:n] * g_r
pan_x = lambda x: float(np.clip((x - 540) / 540, -1, 1)) * 0.45
def density(times, win=0.25):
    times = np.asarray(times); idx = np.searchsorted(times, times - win / 2), np.searchsorted(times, times + win / 2)
    return (idx[1] - idx[0]) / win
PENTA = [0, 2, 4, 7, 9]
def note(step, base=220.0): o, k = divmod(step, 5); return base * 2 ** (o + PENTA[k] / 12)

# ---------------------------------------------------------------- crush: glass cracking (variants per size class and colour)
def crush_v(size, seed):
    r = np.random.default_rng(seed); n = int(0.16 * FS); tt = t_(n)
    snap = bp(r.standard_normal(n), 1800, 9000) * np.exp(-tt / 0.006)                       # the crack
    grit = bp(r.standard_normal(n), 700, 4000) * np.exp(-tt / 0.022) * 0.45                 # crumbling glass
    f0 = 2300 * (8.5 / size) ** 0.6 * (0.9 + 0.2 * r.random())
    pings = sum(a * np.sin(2 * np.pi * f0 * m * tt + r.random() * 6) * np.exp(-tt / d) for m, a, d in [(1, 0.35, 0.05), (1.53, 0.22, 0.035), (2.41, 0.14, 0.022)])
    thump = np.sin(2 * np.pi * 95 * tt) * np.exp(-tt / 0.02) * 0.35 * min(1, size / 8.5)
    v = snap * 0.9 + grit + pings + thump; v[:24] *= np.linspace(0, 1, 24); return v / np.max(np.abs(v))
CRV = {(sz, k): crush_v(sz, 100 + 13 * k + int(sz * 7)) for sz in (3.0, 4.5, 6.0, 8.5) for k in range(6)}
cr = [e for e in EV if e["k"] == "crush"]; ct = np.array([e["t"] for e in cr]); cd = density(ct)
for e, dens in zip(cr, cd):
    sz = min((3.0, 4.5, 6.0, 8.5), key=lambda s: abs(s - e.get("r", 8.5)))
    g = 0.5 * min(1.0, (6.0 / max(dens, 1e-6)) ** 0.5) * (0.7 + 0.3 * min(1, e.get("r", 8.5) / 8.5))
    place(CRV[(sz, (e["c"] + int(e["t"] * 97)) % 6)], e["t"], g, pan_x(e["x"]))
# a dense crunch texture when hundreds break per second (the gear grinding through the pile)
crate = np.zeros(NS); np.add.at(crate, np.clip((ct * FS).astype(int), 0, NS - 1), 1.0)
env = np.sqrt(np.convolve(crate, np.ones(int(0.08 * FS)) / 0.08, mode="same") / 1200.0).clip(0, 1)
tex = bp(rng.standard_normal(NS), 900, 7000) * 0.5 + bp(rng.standard_normal(NS), 250, 900) * 0.3
L += tex * env * 0.22; R += tex * env * 0.22

# ---------------------------------------------------------------- spawn: a bubble pop, tuned by colour (pentatonic)
def bloop(f):
    n = int(0.07 * FS); tt = t_(n); ff = f * (1 + 0.55 * (1 - np.exp(-tt / 0.012)))
    return np.sin(2 * np.pi * np.cumsum(ff) / FS) * np.exp(-tt / 0.018) * (1 - np.exp(-tt / 0.0015))
SPV = [bloop(note(10 + k, 220.0)) for k in range(7)]
sp = [e for e in EV if e["k"] == "spawn"]; st = np.array([e["t"] for e in sp]); sd = density(st)
for e, dens in zip(sp, sd): place(SPV[e["c"]], e["t"], 0.16 * min(1.0, (4.0 / max(dens, 1e-6)) ** 0.5), pan_x(e["x"]))

# ---------------------------------------------------------------- clack (glass on glass) and wall (glass on steel)
def click(f, d, seed):
    r = np.random.default_rng(seed); n = int(0.03 * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) + 0.4 * np.sin(2 * np.pi * f * 2.7 * tt) * np.exp(-tt / (d * 0.6)) + 0.3 * hp(r.standard_normal(n), 3000) * np.exp(-tt / 0.002)
    return v / np.max(np.abs(v))
CLK = [click(3200 + 260 * k, 0.006, 300 + k) for k in range(5)]; WLK = [click(1900 + 170 * k, 0.012, 400 + k) for k in range(5)]
for kind, bank, g0, vref in [("clack", CLK, 0.12, 1800.0), ("wall", WLK, 0.1, 1600.0)]:
    es = [e for e in EV if e["k"] == kind]; ts = np.array([e["t"] for e in es]); dd = density(ts)
    for j, (e, dens) in enumerate(zip(es, dd)):
        g = g0 * min(1.0, e.get("v", 1000) / vref) * min(1.0, (25.0 / max(dens, 1e-6)) ** 0.5)
        place(bank[j % 5], e["t"], g, pan_x(e["x"]))

# ---------------------------------------------------------------- the gear: a ratchet click per ring tooth + a whirr bed
def ratchet(seed):
    r = np.random.default_rng(seed); n = int(0.035 * FS); tt = t_(n)
    v = bp(r.standard_normal(n), 900, 3500) * np.exp(-tt / 0.004) + 0.6 * np.sin(2 * np.pi * 520 * tt) * np.exp(-tt / 0.008)
    return v / np.max(np.abs(v))
RAT = [ratchet(500 + k) for k in range(4)]
tk = [e for e in EV if e["k"] == "tick"]; tt_ = np.array([e["t"] for e in tk]); td = density(tt_, 0.5)
for j, (e, dens) in enumerate(zip(tk, td)): place(RAT[j % 4], e["t"], 0.13 * min(1.0, (30.0 / max(dens, 1e-6)) ** 0.4) * (0.7 + 0.3 * (e.get("z", 8) / 60)), 0.0)
# whirr: the mesh rate (ticks per second) as a low hum
rate = np.zeros(NS); np.add.at(rate, np.clip((tt_ * FS).astype(int), 0, NS - 1), 1.0)
rate = np.convolve(rate, np.ones(int(0.5 * FS)) / 0.5, mode="same"); fm = np.maximum(rate, 1.0)
ph = 2 * np.pi * np.cumsum(fm) / FS
hum = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * (rate > 0.5) * np.clip(rate / 40, 0, 1) * 0.07
L += hum; R += hum

# ---------------------------------------------------------------- tooth + double: bell under a rising two-note chime
def bell(f, d=0.9):
    n = int(1.6 * FS); tt = t_(n)
    v = sum(a * np.sin(2 * np.pi * f * m * tt) * np.exp(-tt / (d * dd)) for m, a, dd in [(1, 1.0, 1.0), (2.0, 0.45, 0.6), (2.76, 0.25, 0.4), (5.4, 0.12, 0.2)])
    v *= 1 - np.exp(-tt / 0.002); return v / np.max(np.abs(v))
for e in [e for e in EV if e["k"] == "tooth"]:
    place(bell(note(int(round((e["z"] - 10) / 2)), 165.0), 1.2), e["t"], 0.1, 0.0)
for e in [e for e in EV if e["k"] == "double"]:
    d = e["d"]; g = 0.26 if d <= 6 else 0.2
    place(bell(note(4 + d, 220.0), 0.7), e["t"], g, -0.15)
    place(bell(note(6 + d, 220.0), 0.9), e["t"] + 0.09, g * 0.9, 0.15)

# ---------------------------------------------------------------- strain: the brass groans; each crack ticks and splinters
n = int(2.8 * FS); tt = t_(n); u = np.clip(tt / 2.6, 0, 1)
grf = 70 + 60 * u ** 2 + 8 * np.sin(2 * np.pi * 3.1 * tt) * u
groan = sum(a * np.sin(2 * np.pi * np.cumsum(grf * m) / FS) for m, a in [(1, 1.0), (2.03, 0.5), (3.11, 0.3), (4.7, 0.15)])
groan = lp(groan * (1 + 0.6 * bp(rng.standard_normal(n), 20, 60) * 8), 1200) * u ** 2
creak = bp(rng.standard_normal(n), 400, 1600) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * tt) ** 8) * u ** 3 * 0.6
sv = groan / np.max(np.abs(groan)) + creak; sv[-int(0.2 * FS):] *= np.linspace(1, 0, int(0.2 * FS))
place(sv, CRACK - 2.6, 0.22)
def splinter(seed):
    r = np.random.default_rng(seed); n = int(0.5 * FS); tt = t_(n); v = np.zeros(n)
    for k in range(9):
        i0 = int((0.03 * k + 0.012 * r.random()) * FS); m = n - i0; t2 = t_(m)
        v[i0:] += bp(r.standard_normal(m), 1500, 7000) * np.exp(-t2 / 0.004) * (1 - k / 10)
    v += sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.12) for f, a in [(1240, 0.3), (1915, 0.2)]); return v / np.max(np.abs(v))
for j, tl in enumerate(D.get("lines", [])): place(splinter(800 + j), tl, 0.3, (j / 3 - 1) * 0.4)

# ---------------------------------------------------------------- the crack
n = int(5.0 * FS); tt = t_(n)
snap = bp(rng.standard_normal(n), 600, 12000) * np.exp(-tt / 0.012) * 1.2
boom = np.sin(2 * np.pi * np.cumsum(48 + 40 * np.exp(-tt / 0.08)) / FS) * np.exp(-tt / 0.45) * 1.1
ring_ = sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, a, d in [(212, 0.5, 1.4), (487, 0.4, 1.0), (811, 0.3, 0.8), (1293, 0.2, 0.6), (2017, 0.12, 0.4)])
crack = snap + boom + ring_; place(crack / np.max(np.abs(crack)), CRACK, 1.0)
# shards: a clatter of brass pieces bouncing away
r2 = np.random.default_rng(77)
for k in range(26):
    t0 = CRACK + 0.05 + 1.6 * r2.random() ** 1.6; f = 900 + 2600 * r2.random(); m = int(0.12 * FS); t2 = t_(m)
    cl = np.sin(2 * np.pi * f * t2) * np.exp(-t2 / 0.03) + 0.5 * np.sin(2 * np.pi * f * 2.3 * t2) * np.exp(-t2 / 0.015) + 0.4 * hp(r2.standard_normal(m), 2500) * np.exp(-t2 / 0.003)
    place(cl / np.max(np.abs(cl)), t0, 0.16 * (1 - (t0 - CRACK) / 2.2), float(r2.uniform(-0.6, 0.6)))
# the marbles slump into the space the gear left: a long glassy pour
n = int(3.0 * FS); tt = t_(n)
pour = (bp(rng.standard_normal(n), 1500, 8000) * 0.6 + bp(rng.standard_normal(n), 300, 1500) * 0.4) * (1 - np.exp(-tt / 0.08)) * np.exp(-tt / 0.9)
place(pour, CRACK + 0.05, 0.25)

# ---------------------------------------------------------------- the room: a soft bed, a little reverb, limit, normalise
bed = lp(rng.standard_normal(NS), 400) * 0.02; L += bed; R += bed
def reverb(x):
    n = int(1.1 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.25); ir = lp(ir, 5000); ir /= np.sqrt(np.sum(ir ** 2))
    return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.16 * reverb(L); R = R + 0.16 * reverb(R)
L = hp(L, 30); R = hp(R, 30)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
# master: set the body of the film (5 s … the crack) to a steady loudness, then a soft limiter for the peaks (the crack)
body = st[int(5 * FS): int(CRACK * FS)]; st *= 0.16 / np.sqrt(np.mean(body ** 2))
st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b):
    x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | level dB: 0-5", seg(0, 5), "| 10-15", seg(10, 15), "| 20-25", seg(20, 25), "| strain", seg(CRACK - 2.5, CRACK), "| crack", seg(CRACK, CRACK + 2), "| end", seg(DUR - 3, DUR))
