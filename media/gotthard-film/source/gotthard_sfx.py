# Gotthard sound design → extra.wav. Alps: high wind and air; the climb: a rail rhythm (wheel clacks); the glass mountain: a
# low airy drone; the cutters: a slow grinding rumble with rock crackle; the heat: a low hum, then a fan spinning up and an air
# rush; water: bursts and a hiss; two tubes: two trains passing in opposite directions (doppler); the split: drilling layers;
# the breakthrough: silence, a crack, a deep rumble and falling rock; Orbi: room tone.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); T = np.arange(N) / SR
rng = np.random.default_rng(31)
at = lambda k: L[k]["at"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def seg(a, b, fi=0.4, fo=0.4): return np.clip((T - a) / fi, 0, 1) * np.clip((b - T) / fo, 0, 1)
def bed(x, g, w=0.012, pan=0.0): out[0] += x * g * (1 - max(pan, 0)); out[1] += np.roll(x, int(w * SR)) * g * (1 + min(pan, 0))
noise = rng.standard_normal(N)
# wind over the Alps (hook, climb, flat-terrain)
wind = seg(0, fr("climb", 0.6), 0.2, 0.5) * (0.6 + 0.4 * np.sin(2 * np.pi * T / 7.0) ** 2); bed(filt(noise, 150, 900) * 0.05 * wind, 1, 0.025)
# rail rhythm while the train's light climbs
rr = seg(at("climb"), fr("climb", 0.6), 0.3, 0.3); clk = np.zeros(N)
for t0 in np.arange(at("climb"), fr("climb", 0.6), 0.42):
    for dt in (0.0, 0.09):
        i = int((t0 + dt) * SR); j = min(N, i + 1600)
        if i < N: clk[i:j] += np.exp(-np.arange(j - i) / 300.0) * np.sin(2 * np.pi * 900 * np.arange(j - i) / SR)
bed(clk * 0.08 * rr, 1, 0.004)
# glass-mountain drone (flat, twin, split)
gl = np.clip(seg(at("flat"), at("machine"), 0.5, 0.4) + seg(fr("twin", 0.32), fr("escape", 0.62), 0.4, 0.4) + seg(at("split"), at("meet"), 0.4, 0.4), 0, 1)
bed(sum(np.sin(2 * np.pi * f * T + i) for i, f in enumerate((55.0, 82.4, 110.0, 164.8))) * 0.018 * gl + filt(noise, 2000, 6000) * 0.006 * gl, 1, 0.03)
# cutters: grinding rumble + crackle
cu = seg(fr("machine", 0.45), at("hot"), 0.3, 0.3); bed(filt(noise, 40, 220) * 0.12 * cu * (0.7 + 0.3 * np.sin(2 * np.pi * T * 1.3)), 1, 0.01)
cr = (rng.random(N) > 0.9985) * rng.standard_normal(N); bed(filt(cr, 1500, 7000) * 0.6 * cu, 1, 0.0)
# heat hum, then fan spin-up and an air rush
hum = seg(at("hot"), at("water"), 0.4, 0.3); bed(np.sin(2 * np.pi * 60 * T) * 0.01 * hum + filt(noise, 80, 300) * 0.02 * hum, 1, 0.02)
fan = seg(fr("hot", 0.7), at("water"), 0.6, 0.3); fspeed = np.clip((T - fr("hot", 0.7)) / 1.5, 0, 1)
bed((filt(noise, 300, 2500) * 0.05 + np.sin(2 * np.pi * (40 + 60 * fspeed) * T) * 0.01) * fan, 1, 0.02)
# water: bursts and hiss, then drips on the membrane
wa = seg(at("water"), fr("water", 0.45), 0.15, 0.3); bed(filt(noise, 1200, 8000) * 0.05 * wa, 1, 0.015)
dr = np.zeros(N)
for t0 in np.arange(fr("water", 0.5), at("twin"), 0.23):
    i = int((t0 + rng.random() * 0.1) * SR); j = min(N, i + 2400); f0 = 1400 + rng.random() * 900
    if i < N: dr[i:j] += np.exp(-np.arange(j - i) / 500.0) * np.sin(2 * np.pi * f0 * np.arange(j - i) / SR * (1 + np.arange(j - i) / 9000))
bed(dr * 0.05, 1, 0.003)
# two trains passing in opposite directions
for c, d in ((fr("twin", 0.55), 1), (fr("twin", 0.85), -1)):
    env = np.exp(-((T - c) / 0.9) ** 2); x = filt(noise, 100, 900) * env * 0.12; bed(x, 1, 0.01, pan=0.6 * d * np.sign(1))
# split: drilling layers, staggered
for i, k in enumerate([0.5, 0.58, 0.66, 0.74, 0.82]):
    s = seg(fr("split", k), at("meet"), 0.3, 0.4); bed(filt(noise, 60 + 30 * i, 300 + 50 * i) * 0.03 * s * (0.6 + 0.4 * np.sin(2 * np.pi * (3 + i) * T)), 1, 0.01 * i)
# breakthrough: near-silence, crack, rumble, falling rock
b0 = fr("meet", 0.3) + 0.1
crack = np.exp(-np.clip(T - b0, 0, None) / 0.05) * (T >= b0); bed(filt(noise, 800, 9000) * 0.5 * crack, 1, 0.0)
rumble = np.exp(-np.clip(T - b0, 0, None) / 2.2) * (T >= b0); bed(filt(noise, 25, 160) * 0.35 * rumble, 1, 0.02)
fall = np.zeros(N)
for _ in range(60):
    t0 = b0 + 0.2 + rng.random() * 2.5; i = int(t0 * SR); j = min(N, i + 3000)
    if i < N: fall[i:j] += np.exp(-np.arange(j - i) / 400.0) * filt(rng.standard_normal(j - i), 200, 2500) * (0.3 + rng.random())
bed(fall * 0.12, 1, 0.006)
# Orbi room tone
orbi = seg(at("orbi"), DUR, 0.3, 1.0); bed(filt(noise, 60, 400) * 0.03 * orbi, 1, 0.03)
mix = out / max(1e-6, np.abs(out).max()) * 0.6
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s")
