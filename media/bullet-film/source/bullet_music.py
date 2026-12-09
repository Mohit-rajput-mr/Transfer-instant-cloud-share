# The slow bullet — our own score (composed here, no samples): dark E-minor tension → hit on "what changes everything" →
# driving half-time beat (152/76 BPM) → lift to a hopeful major progression for the future self. Writes music.wav.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]; N = int(DUR * SR)
at = lambda k: L[k]["at"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
rng = np.random.default_rng(3); out = np.zeros((2, N)); tt = np.arange(N) / SR
BPM = 152; B = 60 / BPM
mid = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, lo=None, hi=None, o=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** o
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** o
    return np.fft.irfft(X, len(x))
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]; out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.5); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.5)
def piano(m, d=2.5, g=1.0):
    n = int(d * SR); t = np.arange(n) / SR; f = mid(m); s = np.zeros(n)
    for h in range(1, 9): fh = f * h * np.sqrt(1 + 0.0004 * h * h); s += np.sin(2 * np.pi * fh * t) * np.exp(-t * (0.9 + h * 0.6)) / h ** 1.1
    return s * np.minimum(1, t / 0.004) * 0.35 * g
def pad(ms, d, g=1.0):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for dt in (-0.07, 0.0, 0.08): ph = 2 * np.pi * mid(m) * (1 + dt / 100) * t; s += (2 * ((ph / (2 * np.pi)) % 1) - 1)
    s = filt(s, 80, 1400, 2); e = np.minimum(1, np.minimum(t / 1.2, (d - t) / 1.0)).clip(0)
    return s * e * 0.05 * g / len(ms)
def sub(m, d, g=1.0):
    n = int(d * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * mid(m) * t) * np.minimum(1, t / 0.01) * np.exp(-t / (d * 0.8)) * 0.5 * g
def kick(g=1.0):
    n = int(0.5 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (45 * t + 90 / 25 * (1 - np.exp(-t * 25)))) * np.exp(-t / 0.18) * 0.9 * g
def snare(g=1.0):
    n = int(0.4 * SR); t = np.arange(n) / SR; return (filt(rng.standard_normal(n), 1200, 9000) * np.exp(-t / 0.09) * 0.5 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.4) * g
def hat(g=1.0, d=0.04):
    n = int(0.12 * SR); t = np.arange(n) / SR; return filt(rng.standard_normal(n), 7000, None) * np.exp(-t / d) * 0.18 * g
def hit(g=1.0):
    n = int(3 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * (35 + 60 * np.exp(-t * 6)) * t) * np.exp(-t / 0.9) + filt(rng.standard_normal(n), 60, 3000) * np.exp(-t / 0.5) * 0.35) * 0.8 * g
def riser(d, g=1.0):
    n = int(d * SR); t = np.arange(n) / SR; return filt(rng.standard_normal(n), 400, 8000) * (t / d) ** 2.5 * 0.25 * g
T0 = fr("l1", 0.3); DARK = at("l4"); DROP = at("l7"); LIFT = at("l11"); END = at("end")
# 1) opening: low drone + heartbeat-like sub pulse in 8ths (E), tense high string (B) after the shot
place(pad([28, 40, 47], DARK + 1.0, 1.4), 0)
for k in range(int(DARK / (2 * B))): place(sub(28, B * 1.6, 0.5 + 0.3 * (k * 2 * B > T0)), k * 2 * B)
place(pad([71, 74], DARK - T0, 0.6), T0)
# 2) dark: slow piano motif E–G–F#–D# over Em, sub pulse, ticking hats in quarters
motif = [64, 67, 66, 63, 64, 67, 71, 70]
t = DARK; i = 0
while t < DROP - 0.5: place(piano(motif[i % 8] - 12 * (i % 2 == 1 and False), 3.0, 0.9), t, pan=0.2 * np.sin(i)); place(piano(40, 3, 0.5), t) if i % 4 == 0 else None; t += 4 * B; i += 1
place(pad([40, 47, 52, 55], DROP - DARK, 1.3), DARK)
for k in range(int((DROP - DARK) / B)): place(hat(0.5, 0.02), DARK + k * B, pan=0.4)
place(riser(DROP - fr("l6", 0.3), 1.0), fr("l6", 0.3))
# 3) drop: hit, then half-time beat (kick 1, snare 3 of each 4-beat bar at 152) + 8th hats + sub line, Em–C–G–D
place(hit(1.0), DROP)
prog1 = [(40, [52, 55, 59]), (36, [48, 52, 55]), (43, [50, 55, 59]), (38, [50, 54, 57])]   # Em C G D
prog2 = [(36, [52, 55, 60]), (43, [50, 55, 59]), (38, [50, 54, 57]), (40, [52, 55, 59])]   # C G D Em (lift)
bar = 4 * B * 2   # one chord = 2 bars of 4 beats
t = DROP + 0.6; i = 0
while t < END - 0.2:
    lift = t >= LIFT; root, ch = (prog2 if lift else prog1)[i % 4]
    place(sub(root, bar * 0.95, 0.9), t); place(pad([m + 12 for m in ch] + ([ch[0] + 24] if lift else []), bar + 0.6, 1.6 if lift else 1.1), t)
    for b in range(8):
        tb = t + b * B
        if b % 4 == 0: place(kick(1.0), tb)
        if b % 4 == 2: place(snare(0.8), tb)
        place(hat(0.6 if b % 2 else 0.9), tb); place(hat(0.35), tb + B / 2, pan=-0.3)
        if lift: place(piano([ch[0], ch[1], ch[2], ch[1]][b % 4] + 24, 1.2, 0.35), tb + B / 2, pan=0.4)
    if not lift: place(piano(ch[2] + 12, 3, 0.5), t, pan=-0.2)
    t += bar; i += 1
place(riser(LIFT - fr("l10", 0.4), 0.7), fr("l10", 0.4)); place(hit(0.6), LIFT)
place(hit(0.5), fr("l13", 0.6))
# room: short stereo reverb (exp-decaying noise IR)
ir_n = int(1.6 * SR); ir = rng.standard_normal((2, ir_n)) * np.exp(-np.arange(ir_n) / SR / 0.45) * 0.035
for c in range(2):
    Lc = N + ir_n; F = np.fft.rfft(out[c], Lc) * np.fft.rfft(ir[c], Lc); out[c] = out[c] + np.fft.irfft(F, Lc)[:N]
e = np.clip(tt / 0.05, 0, 1) * np.clip((DUR - tt) / 2.0, 0, 1); out *= e
out *= 0.9 / np.abs(out).max()
with wave.open("music.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out.T * 32767).astype("<i2").tobytes())
print("music.wav", DUR)
