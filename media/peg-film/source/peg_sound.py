#!/usr/bin/env python3
"""EVERY PEG MAKES 2 — the sound, every hit and landing placed from the model's own event log (make_events.cjs) on its frame.
Our own synthesis, nothing sampled.
  hit  — a marble splits on a peg: a bright struck-metal "tink", one pentatonic step higher for every row down the board (the
         cascade climbs as it spreads), panned to the peg's place
  land — a marble drops into its bin: a small glass click on the pile, a little higher as the pile grows
  end  — the pegs light up row by row (Pascal's triangle): a rising chime per row, then a warm chord
usage: python3 peg_sound.py events.json score.wav DURATION"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile
FS = 48000
ev_path, out_path, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
D = json.load(open(ev_path)); EV = D["ev"]; END = D["end"]; N = D["rows"]
NS = int(DUR * FS) + FS; L = np.zeros(NS); R = np.zeros(NS); rng = np.random.default_rng(1010)
t_ = lambda n: np.arange(n) / FS
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=FS, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=FS, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=FS, output="sos"), x)
def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * FS))
    if i >= NS or gain <= 0: return
    n = min(len(sig), NS - i); L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan)); R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))
PENTA = [0, 2, 4, 7, 9]
def note(step, base=261.63): o, k = divmod(step, 5); return base * 2 ** (o + PENTA[k] / 12)
def tink(f, seed):
    r = np.random.default_rng(seed); n = int(0.6 * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.16) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt / 0.05) + 0.2 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt / 0.02)
    v += 0.3 * hp(r.standard_normal(n), 4000) * np.exp(-tt / 0.0012); v *= 1 - np.exp(-tt / 0.0006); return v / np.max(np.abs(v))
def click(f, seed):
    r = np.random.default_rng(seed); n = int(0.05 * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.008) + 0.5 * np.sin(2 * np.pi * f * 2.3 * tt) * np.exp(-tt / 0.004) + 0.4 * hp(r.standard_normal(n), 3000) * np.exp(-tt / 0.0015)
    return v / np.max(np.abs(v))
pan = lambda x: float(np.clip((x - 540) / 450, -1, 1)) * 0.6
def dens(ts, w=0.2): ts = np.asarray(ts); return (np.searchsorted(ts, ts + w / 2) - np.searchsorted(ts, ts - w / 2)) / w
hits = [e for e in EV if e["k"] == "hit"]; hd = dens([e["t"] for e in hits])
TK = {k: [tink(note(k), 50 + 7 * k + v) for v in range(3)] for k in range(N)}
for i, (e, d) in enumerate(zip(hits, hd)): place(TK[e["row"]][i % 3], e["t"], 0.32 * min(1.0, (3.0 / max(d, 1e-6)) ** 0.5), pan(e["x"]))
lands = [e for e in EV if e["k"] == "land"]; ld = dens([e["t"] for e in lands])
CK = [click(1500 + 90 * k, 300 + k) for k in range(8)]
for i, (e, d) in enumerate(zip(lands, ld)): place(CK[min(7, e["slot"] // 32)], e["t"], 0.2 * min(1.0, (6.0 / max(d, 1e-6)) ** 0.5), pan(e["x"]))
# the reveal: a chime per row as the pegs light up (film.js: row k glows at END + 1.0 + 0.18 k), then a chord
for k in range(N): place(tink(note(5 + k), 900 + k), END + 1.0 + 0.18 * k, 0.22, (k / (N - 1) - 0.5) * 0.4)
n = int(4.5 * FS); tt = t_(n)
chord = sum(np.sin(2 * np.pi * f * tt + k) for k, f in enumerate([130.81, 196.0, 261.63, 329.63, 392.0, 523.25])) / 6
chord *= np.clip(tt / 0.4, 0, 1) * np.exp(-np.maximum(tt - 1.6, 0) / 1.3); place(lp(chord, 2600), END + 1.6, 0.42)
boom = np.sin(2 * np.pi * np.cumsum(55 + 25 * np.exp(-tt / 0.05)) / FS) * np.exp(-tt / 0.4); place(boom, END + 1.6, 0.35)
bed = lp(rng.standard_normal(NS), 300) * 0.015; L += bed; R += bed
def reverb(x):
    n = int(1.4 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.3); ir = lp(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2)); return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.2 * reverb(L); R = R + 0.2 * reverb(R); L = hp(L, 30); R = hp(R, 30)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
body = st[int(2 * FS): int(END * FS)]; st *= 0.15 / np.sqrt(np.mean(body ** 2)); st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b): x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | dB 0-5", seg(0, 5), "| 5-12", seg(5, 12), "| 12-END", seg(12, END), "| reveal", seg(END + 1, END + 4))
