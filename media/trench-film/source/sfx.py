# Sound design for the trench film, synthesized (no samples), timed from the voice (vo/lines.json) and the picture's
# own beat times in trench.py. Writes extra.wav (effects) and music.wav (a sombre bed), both 48 kHz stereo, for kit/synth.py.
# 1916 from the air: far artillery and wind. The rewind to 1914: a reversed whoosh. Dig: spade bites and earth thrown.
# Rain: a hiss with drops, far thunder, water trickling in. Trench foot: slow squelching steps. Works: planks, sandbags,
# a hand pump. Slump: earth sliding. Sniper: a crack and a ricochet. Dugout: the war muffled overhead, earth trickling.
# Ration party: steps in the wet, tins knocking. Wire: a taut creak in the wind. Zigzag: a far machine-gun burst.
# Traverse: the shell (whistle, bang, debris falling). End: wind and the guns far away.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
LN = {l["key"]: (l["at"], l["dur"]) for l in json.load(open("vo/lines.json"))["lines"]}
dur = json.load(open("vo/lines.json"))["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(7)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
hpf = lambda x, fc: sosfilt(butter(2, fc, "highpass", fs=SR, output="sos"), x)
norm = lambda a: a / (np.abs(a).max() + 1e-9)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    b = out if buf is None else buf
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
def dec(d, k): return np.exp(-np.arange(int(d * SR)) / SR * k)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
tt = np.arange(N) / SR
def win(a, b, fade=0.3):
    w = np.zeros(N); w[max(0, int(a * SR)):min(N, int(b * SR))] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)

# ---- far guns: low booms with a long rumble tail (the whole film except the dugout, where they are felt through the roof)
def boom(d=2.6, lo=30, hi=220, k=2.2):
    return norm(lpf(rng.standard_normal(int(d * SR)), hi) * dec(d, k) + 0.6 * np.sin(2 * np.pi * lo * np.arange(int(d * SR)) / SR) * dec(d, 3.5))
for t0 in list(np.arange(0.8, 10.5, 1.7) + rng.uniform(-0.4, 0.4, 6)) + [34.0, 46.5, 53.8, 78.2, 84.0, 92.5, 95.3]:
    put(boom(), t0, rng.uniform(0.10, 0.2), rng.uniform(-0.6, 0.6))
for t0 in (62.0, 63.9, 65.6):   # overhead, in the dugout: a thump and a fine trickle of earth from the roof
    put(boom(1.8, 25, 140, 3.0), t0, 0.32, 0.0); put(noise(1.6, 2500, 7000) * dec(1.6, 2.0) * env(int(1.6 * SR), 0.2, 0.5), t0 + 0.15, 0.04, 0.2)

# ---- wind (outside) and the rain bed
gust = 0.55 + 0.45 * np.sin(2 * np.pi * tt / 7.3) * np.sin(2 * np.pi * tt / 3.1 + 1)
wind = norm(bp(rng.standard_normal(N), 120, 900)) * gust * 0.045 + norm(bp(rng.standard_normal(N), 900, 3000)) * gust ** 2 * 0.01
wind *= 1 - 0.85 * win(61.3, 67.6, 0.5)
put(wind, 0, 1.0, -0.15); put(np.roll(wind, 9000), 0, 1.0, 0.15)
rain_w = win(16.9, 28.5, 1.2)
r_bed = norm(bp(rng.standard_normal(N), 1500, 9000)) * 0.05 + norm(bp(rng.standard_normal(N), 300, 1500)) * 0.025
drops = np.zeros(N); k = 0
while k < N: drops[k] = rng.uniform(0.2, 1.0); k += int(rng.exponential(0.004) * SR) + 1
drops = bp(drops, 2000, 8000) * 0.5
put((r_bed + drops * 0.06) * rain_w, 0, 1.0, -0.2); put(np.roll((r_bed + drops * 0.06) * rain_w, 7000), 0, 1.0, 0.2)
put(boom(5.0, 22, 120, 0.9), 18.6, 0.22, 0.4)   # thunder
trick = norm(bp(rng.standard_normal(int(4.5 * SR)), 300, 2500)) * (0.6 + 0.4 * np.sin(2 * np.pi * np.arange(int(4.5 * SR)) / SR * 6.3)) * env(int(4.5 * SR), 0.3, 0.4)
put(trick, 17.6, 0.05, -0.3)

# ---- the rewind to 1914: a reversed whoosh rising into a soft hit
wsh = noise(1.6, 200, 5000) * np.linspace(0, 1, int(1.6 * SR)) ** 2.5
put(wsh, 9.8, 0.22); put(noise(0.25, 60, 400) * dec(0.25, 18), 11.4, 0.25)

# ---- digging: spade bites (a gritty scrape into soil), the earth thrown onto the bank
for i, t0 in enumerate(np.arange(12.25, 16.1, 0.62)):
    bite = noise(0.18, 500, 4000) * dec(0.18, 22); bite[: int(0.12 * SR)] += 0.5 * noise(0.12, 80, 400) * dec(0.12, 30)
    put(bite, t0, 0.32, -0.2); put(noise(0.4, 150, 1500) * env(int(0.4 * SR), 0.2, 0.6) * dec(0.4, 5), t0 + 0.3, 0.14, 0.25)

# ---- wet steps (trench foot beat, the ration party later)
def squelch():
    d = 0.32; s = noise(d, 200, 2200) * env(int(d * SR), 0.15, 0.7) * dec(d, 9); return s + 0.4 * noise(d, 60, 300) * dec(d, 25)
for t0 in np.arange(22.4, 28.4, 0.9): put(squelch(), t0 + rng.uniform(-0.05, 0.05), 0.2, rng.uniform(-0.2, 0.2))
for t0 in np.arange(67.8, 75.8, 0.48): put(squelch(), t0 + rng.uniform(-0.06, 0.06), 0.16, rng.uniform(-0.4, 0.4))
for t0 in (68.9, 70.4, 72.6, 74.1):   # mess tins knocking on a pack
    put(norm(np.sin(2 * np.pi * 1850 * np.arange(int(0.25 * SR)) / SR) + 0.6 * np.sin(2 * np.pi * 2730 * np.arange(int(0.25 * SR)) / SR)) * dec(0.25, 28), t0, 0.05, 0.3)

# ---- the works: planks laid (wood knocks), sandbags (heavy soft thuds), the hand pump
def knock(): d = 0.22; return norm(bp(rng.standard_normal(int(d * SR)), 180, 1600)) * dec(d, 30) + 0.5 * np.sin(2 * np.pi * 210 * np.arange(int(d * SR)) / SR) * dec(d, 24)
def bagthud(): d = 0.35; return norm(lpf(rng.standard_normal(int(d * SR)), 260)) * dec(d, 16) + 0.3 * noise(d, 600, 2500) * dec(d, 40)
for t0 in np.linspace(30.4, 32.6, 6): put(knock(), t0, 0.28, rng.uniform(-0.3, 0.3))
for a_, b_, n_ in ((38.0, 40.8, 8), (43.0, 44.4, 4), (44.3, 45.9, 4), (47.6, 51.0, 9), (51.0, 53.4, 7), (67.8, 70.6, 10)):
    for t0 in np.linspace(a_ + 0.1, b_ - 0.1, n_): put(bagthud(), t0 + rng.uniform(-0.05, 0.05), 0.3, rng.uniform(-0.4, 0.4))
for t0 in np.arange(32.9, 35.4, 0.8):   # pump: a squeak up, a gush down
    put(norm(np.sin(2 * np.pi * np.cumsum(np.linspace(700, 1100, int(0.2 * SR))) / SR)) * env(int(0.2 * SR), 0.2, 0.5), t0, 0.04, 0.3)
    put(noise(0.35, 300, 2000) * env(int(0.35 * SR), 0.1, 0.6), t0 + 0.4, 0.09, 0.3)
put(noise(1.9, 60, 900) * env(int(1.9 * SR), 0.15, 0.5), 35.6, 0.3, -0.1)   # the wall slumps
put(bagthud(), 46.4, 0.35)                                                  # he steps up onto the fire step

# ---- sniper: the crack, the round striking (a ricochet whine), then the periscope rising
crack = norm(hpf(rng.standard_normal(int(0.06 * SR)), 1500)) * dec(0.06, 90)
put(crack, 55.9, 0.5, 0.5); put(boom(1.2, 60, 600, 5), 56.0, 0.12, 0.6)
ric = np.sin(2 * np.pi * np.cumsum(np.linspace(3200, 1700, int(0.55 * SR))) / SR) * dec(0.55, 6)
put(ric, 56.05, 0.08, 0.2)
put(noise(0.5, 400, 3000) * env(int(0.5 * SR), 0.3, 0.5), 57.9, 0.07, -0.2)

# ---- dugout: a candle-lit hush; the lamp's tiny hiss
put(noise(5.5, 3000, 9000) * env(int(5.5 * SR), 0.1, 0.2), 61.7, 0.006)

# ---- camera rising out of the communication trench (whoosh), the wire creaking in the wind
put(noise(1.6, 150, 3500) * env(int(1.6 * SR), 0.5, 0.45), 73.5, 0.18)
for t0 in (76.2, 77.6, 78.9):
    d = 0.9; n = int(d * SR); f = np.linspace(420, 380, n) * (1 + 0.01 * norm(lpf(rng.standard_normal(n), 20)))
    put(np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * norm(bp(rng.standard_normal(n), 5, 30))) * env(n, 0.3, 0.5), t0, 0.025, rng.uniform(-0.5, 0.5))

# ---- zigzag: a machine gun far down the line, sweeping (bursts of 6-8)
for t0 in (81.0, 82.1):
    for j in range(7):
        put(norm(lpf(rng.standard_normal(int(0.07 * SR)), 2500)) * dec(0.07, 55), t0 + j * 0.1, 0.18, -0.4 + j * 0.12)

# ---- the shell into the next bay: whistle in, the bang, earth falling back
wh = np.sin(2 * np.pi * np.cumsum(np.linspace(1400, 520, int(1.3 * SR))) / SR) * np.linspace(0.2, 1, int(1.3 * SR)) ** 2
put(wh, 85.8, 0.06, 0.3)
bang = norm(lpf(rng.standard_normal(int(3.5 * SR)), 900) * dec(3.5, 2.4) + 0.8 * np.sin(2 * np.pi * 38 * np.arange(int(3.5 * SR)) / SR) * dec(3.5, 2.8))
put(bang, 87.1, 0.9, 0.1)
for j in range(26): put(noise(0.12, 300, 3000) * dec(0.12, 30), 87.6 + rng.exponential(0.9), rng.uniform(0.02, 0.07), rng.uniform(-0.7, 0.7))

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music: a slow sombre bed in D minor (low strings, a soft muffled drum that walks in for the works), a lift at the end
M = np.zeros((2, N))
def pad(f, d, g):
    n = int(d * SR); x = np.arange(n) / SR; s = np.zeros(n)
    for h, a in ((1, 1), (2, 0.35), (3, 0.15), (4, 0.08)):
        s += a * (np.sin(2 * np.pi * f * h * x * 1.002) + np.sin(2 * np.pi * f * h * x * 0.998))
    return lpf(s, 1400) * env(n, 0.35, 0.4) * g
nt = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = [(50, 53, 57), (46, 50, 53), (48, 52, 55), (45, 49, 52)]    # Dm  Bb  C  A
bar = 6.0; t0 = 0.0; i = 0
while t0 < dur:
    for m in CH[i % 4]: put(pad(nt(m), bar + 1.0, 0.05), t0, 1.0, rng.uniform(-0.3, 0.3), M)
    put(pad(nt(CH[i % 4][0] - 12), bar + 1.0, 0.07), t0, 1.0, 0.0, M)
    t0 += bar; i += 1
drum = lambda: norm(lpf(rng.standard_normal(int(0.4 * SR)), 180)) * dec(0.4, 10)
for tb in np.arange(30.0, 61.0, 1.0): put(drum(), tb, 0.08 * (0.6 + 0.4 * ((tb - 30) / 31)), 0.0, M)
for tb in np.arange(91.0, dur - 2, 1.0): put(drum(), tb, 0.06, 0.0, M)
M *= (1 - 0.8 * win(86.8, 89.5, 0.3))[None, :]   # the bang stands alone
wr("extra.wav", out); wr("music.wav", M)
print("extra.wav music.wav", round(N / SR, 1))
