#!/usr/bin/env python3
"""EVERY DOMINO TIPS 2 — the sound, every hit placed from the model's own event log (make_events.cjs) on its frame. Our own
synthesis, nothing sampled.
  hit    — every domino that is knocked: a sharp clack (a click + a short body ring), and a soft struck note one pentatonic step
           higher for every doubling; all the lines of one generation are hit together, so the clacks stack (tiny jitter, spread
           wider in stereo as the lines spread), louder slowly with the count
  riser  — over the last doublings a breath of noise rises in pitch to the end
  end    — all 1,024 land flat at the same instant: one big clap, a low boom, a chord; then a shimmer as the light runs out again
usage: python3 domino_sound.py events.json score.wav DURATION"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile
FS = 48000
ev_path, out_path, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
D = json.load(open(ev_path)); GR = D["groups"]; END = D["end"]; GENS = D["gens"]; GT = D["genT"]
NS = int(DUR * FS) + FS; L = np.zeros(NS); R = np.zeros(NS); rng = np.random.default_rng(2026)
t_ = lambda n: np.arange(n) / FS
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=FS, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=FS, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=FS, output="sos"), x)
def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * FS))
    if i < 0 or i >= NS or gain <= 0: return
    n = min(len(sig), NS - i); L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan)); R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))
PENTA = [0, 2, 4, 7, 9]
def note(step, base=392.0): o, k = divmod(step, 5); return base * 2 ** (o + PENTA[k] / 12)
def clack(seed, f=2300):
    r = np.random.default_rng(seed); n = int(0.06 * FS); tt = t_(n)
    v = bp(r.standard_normal(n), 2500, 7500) * np.exp(-tt / 0.0016) + 0.55 * np.sin(2 * np.pi * f * (1 + 0.08 * r.random()) * tt) * np.exp(-tt / 0.006)
    v += 0.35 * np.sin(2 * np.pi * 760 * (1 + 0.1 * r.random()) * tt) * np.exp(-tt / 0.01)
    return v / np.max(np.abs(v))
def tone(f):
    n = int(0.35 * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.09) + 0.3 * np.sin(2 * np.pi * f * 3.0 * tt) * np.exp(-tt / 0.03); v *= 1 - np.exp(-tt / 0.001); return v / np.max(np.abs(v))
CK = [clack(100 + k) for k in range(24)]; TN = [tone(note(g)) for g in range(GENS + 2)]
for gi, e in enumerate(GR):
    g, n, t = e["gen"], e["n"], e["t"]
    if e["leaf"]: continue                                    # the last 1,024: the big clap below
    nv = min(n, 16); width = min(0.85, 0.12 * g); jit = 0.0004 + 0.00025 * g
    gain = 0.42 * (1 + 0.22 * np.log2(max(n, 1))) / np.sqrt(nv)
    for v in range(nv): place(CK[(gi * 7 + v) % 24], t + jit * rng.standard_normal(), gain, width * (2 * rng.random() - 1))
    place(TN[g], t, 0.16, 0.0)
# riser: from the 6th doubling to the end
t0 = GT[6]; n = int((END - t0) * FS); tt = t_(n); u = tt / (END - t0)
nz = rng.standard_normal(n); rise = np.zeros(n); blk = 2400
for i in range(0, n, blk):
    f = 300 + 5200 * u[i] ** 2; seg = nz[max(0, i - 600):i + blk]; y = bp(seg, f, f * 1.6); rise[i:i + blk] = y[-len(rise[i:i + blk]):]
rise *= u ** 2.2 * 0.5; place(rise, t0, 1.0)
# the end: all 1,024 land at once
n = int(0.5 * FS); tt = t_(n)
clap = hp(rng.standard_normal(n), 900) * np.exp(-tt / 0.03) + 0.5 * bp(rng.standard_normal(n), 300, 1500) * np.exp(-tt / 0.06)
for v in range(24): place(CK[v], END + 0.0015 * rng.standard_normal(), 0.22, 0.9 * (2 * rng.random() - 1))
place(clap / np.max(np.abs(clap)), END, 0.9)
n = int(3.0 * FS); tt = t_(n); boom = np.sin(2 * np.pi * np.cumsum(48 + 30 * np.exp(-tt / 0.06)) / FS) * np.exp(-tt / 0.7); place(boom, END, 0.75)
n = int(5.5 * FS); tt = t_(n)
chord = sum(np.sin(2 * np.pi * f * tt + k) for k, f in enumerate([98.0, 146.83, 196.0, 246.94, 293.66, 392.0])) / 6
chord *= np.clip(tt / 0.25, 0, 1) * np.exp(-np.maximum(tt - 1.8, 0) / 1.5); place(lp(chord, 2400), END, 0.5)
# the replay (film.js: a light runs out along every path from END + 1.0 over 1.3 s): a rising shimmer of the generation notes
for g in range(GENS + 1): place(tone(note(g + 5)), END + 1.0 + 1.3 * g / GENS, 0.2, (g / GENS - 0.5) * 0.6)
bed = lp(rng.standard_normal(NS), 260) * 0.012; L += bed; R += bed
def reverb(x):
    n = int(1.6 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.35); ir = lp(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2)); return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.22 * reverb(L); R = R + 0.22 * reverb(R); L = hp(L, 28); R = hp(R, 28)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
body = st[int(2 * FS): int(END * FS)]; st *= 0.15 / np.sqrt(np.mean(body ** 2)); st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b): x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | dB 0-5", seg(0, 5), "| 5-12", seg(5, 12), "| 12-END", seg(12, END), "| end", seg(END, END + 1), "| after", seg(END + 1, END + 4))
