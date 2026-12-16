#!/usr/bin/env python3
"""EVERY BOUNCE MAKES 2 — the sound, every bounce placed from the sim's own event log (make_events.cjs) on its frame.
Our own synthesis, nothing sampled.
  split — a ball bounces off the ring and splits: a bright struck-steel "tink"; its note is set by where on the ring it hit
          (the ring is a harp: two octaves of a pentatonic scale round the circle), panned to the place
  strain — from "no room left" to the crack: a low groan that swells as they squeeze in; the steel creaks at the end
  crack — the ring snaps: a crack, a low boom, the steel shards ringing
  burst — the 2,048 pour down: a rattle of glass on glass that thins out as the heap settles, a click per hard landing
  end   — the answer: a warm chord
usage: python3 split_sound.py events.json score.wav DURATION"""
import json, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile
FS = 48000
ev_path, out_path, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
D = json.load(open(ev_path)); EV = D["ev"]; CRACK = D["crack"]
NS = int(DUR * FS) + FS; L = np.zeros(NS); R = np.zeros(NS); rng = np.random.default_rng(2048)
t_ = lambda n: np.arange(n) / FS
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=FS, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=FS, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=FS, output="sos"), x)
def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * FS))
    if i >= NS or i < 0 or gain <= 0: return
    n = min(len(sig), NS - i); L[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 - pan)); R[i:i + n] += sig[:n] * gain * np.sqrt(0.5 * (1 + pan))
PENTA = [0, 2, 4, 7, 9]
def note(step, base=293.66): o, k = divmod(step, 5); return base * 2 ** (o + PENTA[k] / 12)
def tink(f, seed):
    r = np.random.default_rng(seed); n = int(0.7 * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.2) + 0.35 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt / 0.06) + 0.15 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt / 0.02)
    v += 0.25 * hp(r.standard_normal(n), 4000) * np.exp(-tt / 0.0012); v *= 1 - np.exp(-tt / 0.0006); return v / np.max(np.abs(v))
def click(f, seed, dur=0.05):
    r = np.random.default_rng(seed); n = int(dur * FS); tt = t_(n)
    v = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.008) + 0.5 * np.sin(2 * np.pi * f * 2.3 * tt) * np.exp(-tt / 0.004) + 0.4 * hp(r.standard_normal(n), 3000) * np.exp(-tt / 0.0015)
    return v / np.max(np.abs(v))
pan = lambda x: float(np.clip((x - 540) / 450, -1, 1)) * 0.7
def dens(ts, w=0.25): ts = np.asarray(ts); return (np.searchsorted(ts, ts + w / 2) - np.searchsorted(ts, ts - w / 2)) / w
# every bounce: its note from the angle on the ring (0 at the top, clockwise), 10 steps = 2 octaves round the circle
sp = [e for e in EV if e["k"] == "split"]; sd = dens([e["t"] for e in sp])
TK = {k: [tink(note(k), 50 + 7 * k + v) for v in range(3)] for k in range(10)}
for i, (e, d) in enumerate(zip(sp, sd)):
    a = (np.arctan2(e["nx"], -e["ny"]) / (2 * np.pi)) % 1.0; k = int(a * 10) % 10
    place(TK[k][i % 3], e["t"], 0.34 * min(1.0, (2.5 / max(d, 1e-6)) ** 0.5), pan(540 + 450 * e["nx"]))
# strain: from the moment the ring is full (no room left) to the crack, a groan that swells as they squeeze in, and creaks at the end
FULL = next(e["t"] for e in EV if e["k"] == "full"); GL = CRACK - FULL
n = int((GL + 0.2) * FS); tt = t_(n); u = np.clip(tt / GL, 0, 1)
groan = lp(rng.standard_normal(n), 140, 4) * 6 + np.sin(2 * np.pi * np.cumsum(40 + 18 * u + 3 * np.sin(2 * np.pi * 2.3 * tt)) / FS) * 0.6
place(groan * (0.15 + 0.85 * u ** 2) * np.clip(tt / 1.0, 0, 1) * np.exp(-np.maximum(tt - GL, 0) / 0.03), FULL, 0.5)
for j, dt in enumerate([2.1, 1.4, 0.9, 0.55, 0.3, 0.12]):
    m = int(0.25 * FS); ts = t_(m); f0 = 900 + 260 * j
    cr = bp(rng.standard_normal(m), f0, f0 * 1.6) * np.exp(-ts / 0.05) * (1 + 0.6 * np.sin(2 * np.pi * 37 * ts))
    place(cr / np.max(np.abs(cr)), CRACK - dt, 0.18 + 0.05 * j, (j % 3 - 1) * 0.5)
# crack: snap + boom + shards ringing
n = int(3.5 * FS); tt = t_(n)
snap = hp(rng.standard_normal(n), 1500) * np.exp(-tt / 0.03) + bp(rng.standard_normal(n), 300, 3000) * np.exp(-tt / 0.12) * 0.6
boom = np.sin(2 * np.pi * np.cumsum(42 + 60 * np.exp(-tt / 0.06)) / FS) * np.exp(-tt / 0.7)
ring = sum(np.sin(2 * np.pi * f * tt + k) * np.exp(-tt / (0.9 - 0.1 * k)) for k, f in enumerate([523.0, 1187.0, 1873.0, 2671.0])) / 4
place(snap / np.max(np.abs(snap)), CRACK, 0.9); place(boom, CRACK, 0.9); place(ring, CRACK + 0.01, 0.25, -0.3)
# burst: glass rattle — many tiny clicks, densest as they hit the heap, thinning as it settles; hard landings click louder
CK = [click(2200 + 140 * k, 300 + k, 0.03) for k in range(12)]
tt0 = 0.25
while tt0 < 4.5:
    rate = 900 * np.exp(-max(tt0 - 0.9, 0) / 0.7) * min(1.0, tt0 / 0.6)
    place(CK[rng.integers(12)], CRACK + tt0, 0.05 * float(rng.uniform(0.5, 1.0)), float(rng.uniform(-0.8, 0.8)))
    tt0 += float(rng.exponential(1.0 / max(rate, 4)))
lands = [e for e in EV if e["k"] == "land"]; ld = dens([e["t"] for e in lands])
for i, (e, d) in enumerate(zip(lands, ld)): place(click(1200 + 6 * (i % 40), 700 + i), e["t"], 0.16 * min(1.0, (6.0 / max(d, 1e-6)) ** 0.5), pan(e["x"]))
# the answer: a chord as 2,048 comes up (film.js: the answer at crack + 1.4 s)
n = int(4.6 * FS); tt = t_(n)
chord = sum(np.sin(2 * np.pi * f * tt + k) for k, f in enumerate([146.83, 220.0, 293.66, 369.99, 440.0, 587.33])) / 6
chord *= np.clip(tt / 0.3, 0, 1) * np.exp(-np.maximum(tt - 1.8, 0) / 1.3); place(lp(chord, 2600), CRACK + 1.4, 0.4)
bed = lp(rng.standard_normal(NS), 300) * 0.012; L += bed; R += bed
def reverb(x):
    n = int(1.4 * FS); ir = rng.standard_normal(n) * np.exp(-t_(n) / 0.3); ir = lp(ir, 6000); ir /= np.sqrt(np.sum(ir ** 2)); return signal.fftconvolve(x, ir)[:len(x)]
L = L + 0.22 * reverb(L); R = R + 0.22 * reverb(R); L = hp(L, 30); R = hp(R, 30)
st = np.stack([L, R], 1)[: int(DUR * FS)]
fade = np.ones(len(st)); k = int(0.8 * FS); fade[-k:] = np.linspace(1, 0, k) ** 2; st *= fade[:, None]
body = st[int(2 * FS): int(CRACK * FS)]; st *= 0.15 / np.sqrt(np.mean(body ** 2)); st = 0.95 * np.tanh(st / 0.95)
wavfile.write(out_path, FS, (st * 32767).astype(np.int16))
def seg(a, b): x = st[int(a * FS): int(b * FS)].mean(1); return round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
print("wrote", out_path, round(len(st) / FS, 2), "s | dB 0-10", seg(0, 10), "| 10-20", seg(10, 20), "| 20-crack", seg(20, CRACK), "| crack+0-2", seg(CRACK, CRACK + 2), "| end", seg(CRACK + 2, DUR))
