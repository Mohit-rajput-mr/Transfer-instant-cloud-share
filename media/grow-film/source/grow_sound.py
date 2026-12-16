#!/usr/bin/env python3
"""EVERY BOUNCE, IT GROWS — the sound, every bounce placed from the sim's own event log (make_events.cjs), on its frame.
Our own synthesis, nothing sampled.
  bounce — a struck-glass / marimba note; the bigger the ball, the LOWER the note (a bigger body rings lower), on a pentatonic
           scale, so the film is one long falling melody that speeds up; plus a soft thud that gets heavier as the ball grows
  fit    — the ball fills the ring: a deep thump, a warm chord, a shimmer as the shine runs round the ring
usage: python3 grow_sound.py events.json score.wav DURATION"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile
FS = 48000
ev_path, out_path, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
D = json.load(open(ev_path)); EV = D["ev"]; FIT = D["fit"]; RR, R0 = D["R"], D["r0"]
NS = int(DUR * FS) + FS; L = np.zeros(NS); R = np.zeros(NS); rng = np.random.default_rng(2026)
t_ = lambda n: np.arange(n) / FS
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=FS, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=FS, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=FS, output="sos"), x)
def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * FS))
    if i >= NS or gain <= 0: return
    n = min(len(sig), NS - i); L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan)); R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))
PENTA = [0, 2, 4, 7, 9]
def note(step, base=196.0): o, k = divmod(step, 5); return base * 2 ** (o + PENTA[k] / 12)
def marimba(f, r):
    n = int(1.2 * FS); tt = t_(n); d = 0.5 * (196 / f) ** 0.35
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) + 0.35 * np.sin(2 * np.pi * f * 3.93 * tt) * np.exp(-tt / (d * 0.25)) + 0.12 * np.sin(2 * np.pi * f * 9.2 * tt) * np.exp(-tt / (d * 0.08))
    v += 0.25 * hp(rng.standard_normal(n), 3000) * np.exp(-tt / 0.0015)                       # the glassy tick of the hit
    w = r / RR; v += (0.2 + 0.9 * w) * np.sin(2 * np.pi * (70 + 60 * (1 - w)) * tt) * np.exp(-tt / (0.03 + 0.08 * w))   # the thud: heavier as it grows
    v *= 1 - np.exp(-tt / 0.0008); return v / np.max(np.abs(v))
bs = [e for e in EV if e["k"] == "bounce"]; bt = np.array([e["t"] for e in bs])
dens = (np.searchsorted(bt, bt + 0.15) - np.searchsorted(bt, bt - 0.15)) / 0.3
STEPS = 18; cache = {}
for e, dn in zip(bs, dens):
    s = int(round(STEPS * (1 - np.log(e["r"] / R0) / np.log(RR / R0)))); s = max(0, min(STEPS, s))
    if s not in cache: cache[s] = marimba(note(s), e["r"])
    g = 0.42 * min(1.0, (3.0 / max(dn, 1e-6)) ** 0.5) * (0.55 + 0.45 * min(1.0, e["v"] / 1800))
    place(cache[s], e["t"], g, float(np.clip((e["x"] - 540) / 540, -1, 1)) * 0.5)
# the fit
n = int(5.0 * FS); tt = t_(n)
thump = np.sin(2 * np.pi * np.cumsum(46 + 30 * np.exp(-tt / 0.06)) / FS) * np.exp(-tt / 0.5) + bp(rng.standard_normal(n), 100, 1500) * np.exp(-tt / 0.02) * 0.5
place(thump / np.max(np.abs(thump)), FIT, 0.8)
chord = sum(np.sin(2 * np.pi * f * tt + k) for k, f in enumerate([98.0, 146.83, 196.0, 246.94, 293.66, 392.0])) / 6
chord *= np.clip(tt / 0.5, 0, 1) * np.exp(-np.maximum(tt - 1.6, 0) / 1.4); place(lp(chord, 2500), FIT + 0.1, 0.4)
sh = sum(np.sin(2 * np.pi * note(15 + k) * tt) * np.exp(-np.maximum(tt - 0.12 * k, 0) / 0.5) * (tt > 0.12 * k) for k in range(8)) / 4
place(sh, FIT + 0.45, 0.12)
wh = bp(rng.standard_normal(int(2.6 * FS)), 400, 3000); w_t = t_(len(wh)); wh *= np.sin(np.pi * np.clip(w_t / 2.4, 0, 1)) ** 2; place(wh, FIT + 0.4, 0.1)
bed = lp(rng.standard_normal(NS), 300) * 0.015; L += bed; R += bed
def reverb(x):
    n = int(1.6 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.35); ir = lp(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2)); return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.22 * reverb(L); R = R + 0.22 * reverb(R); L = hp(L, 30); R = hp(R, 30)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
body = st[int(3 * FS): int(FIT * FS)]; st *= 0.15 / np.sqrt(np.mean(body ** 2)); st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b): x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | dB 0-10", seg(0, 10), "| 20-30", seg(20, 30), "| last 5 s", seg(FIT - 5, FIT), "| fit", seg(FIT, FIT + 2))
