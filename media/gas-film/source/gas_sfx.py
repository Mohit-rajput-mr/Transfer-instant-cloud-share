# The film's own sounds, synthesized (no samples) → extra.wav (48 kHz stereo), mixed in by kit/synth.py.
# Wind over the plains, the car running dry, pumps landing, the pump motor and the meter's ticks, the car wash,
# the charger's hum, the flag. Times from cues.json (make_events.py).
import json, wave
import numpy as np
SR = 48000; C = json.load(open("cues.json")); N = int(SR * C["duration"]); rng = np.random.default_rng(5)
out = np.zeros((2, N))
def lp(x, k):
    k = max(1, int(k)); c = np.cumsum(np.concatenate([[0], x])); y = (c[k:] - c[:-k]) / k; return np.concatenate([y, np.full(k - 1, y[-1])])
def env(n, a, r): e = np.ones(n); a, r = int(a * SR), int(r * SR); e[:a] *= np.linspace(0, 1, max(1, a))[:n]; e[-r:] *= np.linspace(1, 0, r)[-min(r, n):]; return e
def place(sig, t0, g=1.0, pan=0.0):
    i = int(t0 * SR); 
    if i >= N: return
    s = sig[: N - i]; out[0, i:i + len(s)] += s * g * (1 - pan); out[1, i:i + len(s)] += s * g * (1 + pan)
def seg(a, b): return np.arange(int((b - a) * SR)) / SR
def thud(g=1.0, f0=60):
    t = seg(0, 0.5); return (np.sin(2 * np.pi * np.cumsum(f0 + 70 * np.exp(-t * 28)) / SR) * np.exp(-t * 10) + lp(rng.standard_normal(len(t)), 8) * np.exp(-t * 40) * 0.3) * g
def noise(n, k): x = lp(rng.standard_normal(n), k); return x / (np.abs(x).max() + 1e-9)
# wind: whole film, slow gusts
n = N; w = noise(n, 30) * (0.6 + 0.4 * lp(rng.standard_normal(n), SR * 2) / 0.02).clip(0.2, 1.4); w2 = noise(n, 60)
out[0] += w * 0.05; out[1] += w2 * 0.05
# the hero car: engine (sawtooth ~ 95 Hz, low-passed) then a sputter and silence at "stuck"
t = seg(0, C["stuck"] + 0.4); f = 95 + 6 * np.sin(t * 2.1); ph = np.cumsum(f) / SR; eng = lp(2 * (ph % 1) - 1, 18) * 0.5
cut = np.ones(len(t)); s0 = C["stuck"] - 1.6
mask = t > s0; sp = (np.sin(2 * np.pi * 7 * t) > 0.2).astype(float); cut[mask] = sp[mask] * np.clip(1 - (t[mask] - s0) / 1.8, 0, 1)
place(eng * lp(cut, 200) * env(len(t), 0.4, 0.2), 0, 0.22, -0.1)
place(noise(int(1.4 * SR), 4) * env(int(1.4 * SR), 0.2, 0.6) * 0.5, C["stuck"] - 1.2, 0.16, 0.2)   # tyres on the gravel shoulder
# passing traffic on the highway: doppler whooshes
for k in range(16):
    t0 = 0.8 + k * 1.9 + rng.uniform(0, 0.8); d = 1.6; tt = seg(0, d); e = np.exp(-((tt - d / 2) / 0.32) ** 2)
    place(noise(len(tt), 6 + 10 * k % 7) * e, t0, 0.07 if t0 < 30 else 0.035, (-0.6 + 1.2 * tt / d)[len(tt) // 2] * 0 + (0.4 if k % 2 else -0.4))
# the pump lands; then the eight; then the six canopies and pumps of the big field
place(thud(1.0), C["pump"] + 0.75, 0.5)
for i in range(8): place(thud(0.6, 70), C["canopy"] + 0.5 + i * 0.12 + 0.55, 0.28, -0.5 + i / 7)
place(thud(1.0, 45), C["canopy"] + 1.0, 0.35)
for i in range(6): place(thud(0.8, 50), C["more"] + 0.2 + i * 0.25 + 0.8, 0.25)
# store rising: a low swell
tt = seg(0, 1.8); place(np.sin(2 * np.pi * 42 * tt) * np.sin(np.pi * tt / 1.8) + noise(len(tt), 40) * 0.4 * np.sin(np.pi * tt / 1.8), C["store"], 0.25)
# the pump motor (submersible turbine) and the meter: one tick every 0.1 gal (1.02 gal/s shown)
d = C["endMeter"] - C["flow"]; tt = seg(0, d); hum = (np.sin(2 * np.pi * 120 * tt) * 0.6 + np.sin(2 * np.pi * 240 * tt) * 0.25 + noise(len(tt), 20) * 0.2) * env(len(tt), 0.4, 0.5)
place(hum, C["flow"], 0.12)
tk = seg(0, 0.02); tick = np.sin(2 * np.pi * 3200 * tk) * np.exp(-tk * 400)
k = 0
while k / 10.2 < d - 0.2: place(tick, C["flow"] + k / 10.2, 0.12, 0.2); k += 1
# a car wash: brushes (swishing noise), water jets (hiss), the blowers at the end
d = C["washEnd"] - C["wash"] - 0.8; tt = seg(0, d)
sw = noise(len(tt), 3) * (0.55 + 0.45 * np.sin(2 * np.pi * 2.4 * tt)) * env(len(tt), 0.5, 0.8)
place(sw, C["wash"] + 0.8, 0.1, -0.2); place(noise(len(tt), 1) * env(len(tt), 0.5, 0.8), C["wash"] + 0.8, 0.05, 0.3)
# the charger: a rising electric hum
tt = seg(0, 3.6); f = 180 + 60 * tt / 3.6; place((np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + np.sin(2 * np.pi * np.cumsum(2 * f) / SR) * 0.2) * env(len(tt), 0.3, 0.6), C["chg"] + 1.2, 0.06)
# Texas: flag flapping, the hat landing, the pickup's V8
tt = seg(0, 5.5); flap = noise(len(tt), 2) * (np.abs(np.sin(2 * np.pi * 1.6 * tt)) ** 3) * env(len(tt), 0.6, 0.8); place(flap, C["texas"] + 0.2, 0.12, 0.4)
place(thud(1.2, 38), C["hat"] + 0.95, 0.5)
tt = seg(0, 2.4); ph = np.cumsum(55 + 10 * tt) / SR; v8 = lp(2 * (ph % 1) - 1, 25) * (1 + 0.3 * np.sin(2 * np.pi * 27 * tt)) * env(len(tt), 0.3, 0.8); place(v8, C["pickup"], 0.22, -0.3)
out = np.clip(out, -1, 1); x = (out.T * 32767).astype(np.int16)
w = wave.open("extra.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes()); w.close()
print("extra.wav", round(N / SR, 1), "s, peak", round(float(np.abs(out).max()), 2))
