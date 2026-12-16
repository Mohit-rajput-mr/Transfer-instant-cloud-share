#!/usr/bin/env python3
"""GEAR vs MARBLES — the sound, every effect placed from the sim's own event log (make_events.cjs → events.json), so each
sound sits on the frame where it happens. Our own synthesis, nothing sampled. One sound per action:
  crush  — a glass marble cracking: a bright noise snap + two or three glassy pings (smaller marble → higher), a soft thump
  spawn  — a new marble popping in: a short rising bubble "bloop", tuned to a pentatonic note by colour
  clack  — marble on marble: a tiny glass click, louder for harder hits
  wall   — marble on the steel ring: a short metallic tick
  tick   — the gear's teeth meshing with the ring: a mechanical ratchet click per ring tooth, plus a low whirr bed
  tooth  — the gear gains a tooth: a bell note that climbs the scale as the gear grows
  milestone (100 / 1,000 / 10,000 crushed): a sparkle swell
  lock   — the perfect fit: a heavy metal clunk, a shimmer chord, the whoosh of the turn
usage: python3 gear_sound.py events.json score.wav DURATION"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

FS = 48000
ev_path, out_path, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
D = json.load(open(ev_path)); EV = D["ev"]; LOCK = D["lock"]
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

# ---------------------------------------------------------------- tooth: a bell note that climbs as the gear grows
def bell(f, d=0.9):
    n = int(1.6 * FS); tt = t_(n)
    v = sum(a * np.sin(2 * np.pi * f * m * tt) * np.exp(-tt / (d * dd)) for m, a, dd in [(1, 1.0, 1.0), (2.0, 0.45, 0.6), (2.76, 0.25, 0.4), (5.4, 0.12, 0.2)])
    v *= 1 - np.exp(-tt / 0.002); return v / np.max(np.abs(v))
for e in [e for e in EV if e["k"] == "tooth"]:
    z = e["z"]; step = int(round(15 * (z - 9) / 51)); place(bell(note(step, 330.0)), e["t"], 0.17 if z < 60 else 0.0, 0.0)

# ---------------------------------------------------------------- milestones: a sparkle swell at 100, 1,000, 10,000 crushed
def sparkle(seed):
    r = np.random.default_rng(seed); n = int(1.2 * FS); out = np.zeros(n)
    for k in range(18):
        f = note(15 + r.integers(0, 10), 220.0); i0 = int(r.random() * 0.5 * FS); m = n - i0; tt = t_(m)
        out[i0:] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.18) * 0.5
    sw = hp(r.standard_normal(n), 4000) * np.exp(-((t_(n) - 0.25) / 0.2) ** 2) * 0.4; v = out + sw; return v / np.max(np.abs(v))
for k, m in enumerate((100, 1000, 10000)):
    hit = [e for e in cr if e.get("n") == m]
    if hit: place(sparkle(700 + k), hit[0]["t"], 0.2 + 0.05 * k, 0.0)

# ---------------------------------------------------------------- lock: the perfect fit
n = int(4.5 * FS); tt = t_(n)
clunk = (np.sin(2 * np.pi * 58 * tt) * np.exp(-tt / 0.25) * 1.0 + bp(rng.standard_normal(n), 120, 1800) * np.exp(-tt / 0.03) * 0.8
         + sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, a, d in [(182, 0.5, 1.2), (411, 0.35, 0.9), (689, 0.25, 0.7), (1043, 0.15, 0.5)]))
place(clunk / np.max(np.abs(clunk)), LOCK, 0.9)
chord = sum(np.sin(2 * np.pi * f * tt + k) for k, f in enumerate([261.63, 329.63, 392.0, 523.25, 659.25])) / 5
chord *= np.clip(tt / 0.6, 0, 1) * np.exp(-np.maximum(tt - 1.5, 0) / 1.6)
place(lp(chord, 3000) , LOCK + 0.25, 0.32)
wh = bp(rng.standard_normal(int(3.2 * FS)), 300, 2500); w_t = t_(len(wh)); wh *= np.sin(np.pi * np.clip(w_t / 3.0, 0, 1)) ** 2
place(wh, LOCK + 0.6, 0.18)

# ---------------------------------------------------------------- the room: a soft bed, a little reverb, limit, normalise
bed = lp(rng.standard_normal(NS), 400) * 0.02; L += bed; R += bed
def reverb(x):
    n = int(1.1 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.25); ir = lp(ir, 5000); ir /= np.sqrt(np.sum(ir ** 2))
    return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.16 * reverb(L); R = R + 0.16 * reverb(R)
L = hp(L, 30); R = hp(R, 30)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
# master: set the body of the film (5 s … the lock) to a steady loudness, then a soft limiter for the peaks (the lock clunk)
body = st[int(5 * FS): int(LOCK * FS)]; st *= 0.16 / np.sqrt(np.mean(body ** 2))
st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b):
    x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | level dB: 0-5", seg(0, 5), "| 10-15", seg(10, 15), "| 25-30", seg(25, 30), "| 45-50", seg(45, 50), "| lock", seg(LOCK, LOCK + 2), "| end", seg(DUR - 3, DUR))
