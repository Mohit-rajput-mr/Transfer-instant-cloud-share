# The film's own sounds, synthesized (no samples) → extra.wav (48 kHz stereo), mixed in by kit/synth.py.
# Night crickets on the porch, knocks, 4,000 pennies raining on stone (one click per coin), counting clicks, the door slam,
# three pings off the cap, the sweep, the shop (fridge hum, ovens), pennies on the counter, the door kicked open,
# a bucket dumped on tile, the shiny 1982, three pennies at his back.
import json, wave
import numpy as np
SR = 48000; C = json.load(open("cues.json")); N = int(SR * C["duration"]); rng = np.random.default_rng(7)
out = np.zeros((2, N))
def lp(x, k):
    k = max(1, int(k)); c = np.cumsum(np.concatenate([[0], x])); y = (c[k:] - c[:-k]) / k; return np.concatenate([y, np.full(k - 1, y[-1])])
def env(n, a, r): e = np.ones(n); a, r = int(a * SR), int(r * SR); e[:a] *= np.linspace(0, 1, max(1, a))[:n]; e[-r:] *= np.linspace(1, 0, r)[-min(r, n):]; return e
def place(sig, t0, g=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N or i < 0: return
    s = sig[: N - i]; out[0, i:i + len(s)] += s * g * (1 - pan); out[1, i:i + len(s)] += s * g * (1 + pan)
def seg(d): return np.arange(int(d * SR)) / SR
def noise(n, k): x = lp(rng.standard_normal(n), k); return x / (np.abs(x).max() + 1e-9)
def clink(f=None, d=0.06):   # a cent hitting a hard surface: two inharmonic partials, fast decay
    f = f or rng.uniform(3800, 7600); t = seg(d); return (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 2.76 * t) + 0.3 * np.sin(2 * np.pi * f * 5.4 * t)) * np.exp(-t * rng.uniform(55, 90))
def thud(g=1.0, f0=60, d=0.5):
    t = seg(d); return (np.sin(2 * np.pi * np.cumsum(f0 + 70 * np.exp(-t * 28)) / SR) * np.exp(-t * 10) + noise(len(t), 8) * np.exp(-t * 40) * 0.4) * g
def rain(t0, dur, n, g, pan=0.0, floor=1.0):   # n coins landing over dur (dense in the middle), + a soft rolling bed
    for i in range(n):
        u = rng.beta(2, 3) * dur; place(clink(rng.uniform(3000, 7000) * floor), t0 + u, g * rng.uniform(0.3, 1), pan + rng.uniform(-0.5, 0.5))
    t = seg(dur + 0.8); place(noise(len(t), 2) * env(len(t), 0.1, 0.7) * np.exp(-t * 0.6), t0, g * 0.6, pan)
dur = C["duration"]; shop = C["shop"]
# porch: crickets (pulsed high tones) + a far street hum, until the shop
t = seg(shop); cr = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0.3) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.7 * t) > 0.6)
cr2 = np.sin(2 * np.pi * 3900 * t) * (np.sin(2 * np.pi * 31 * t + 1) > 0.4) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.53 * t + 2) > 0.65)
place(cr * env(len(t), 0.5, 0.4), 0, 0.012, -0.5); place(cr2 * env(len(t), 0.5, 0.4), 0, 0.01, 0.5); place(noise(len(t), 60) * env(len(t), 0.5, 0.4), 0, 0.03)
for i in range(3): place(thud(0.9, 120, 0.25), C["knock"] + i * 0.32, 0.35, 0.1)   # knock knock knock
place(noise(int(0.8 * SR), 30) * env(int(0.8 * SR), 0.1, 0.5), C["open"], 0.12)   # the door swings
rain(C["pour"] + 0.35, 2.6, 1600, 0.07, 0, 0.75)   # slow-motion pour: deeper, longer
# counting: soft clicks of coins onto the stacks
T0, T1 = C["cnt0"], C["cnt1"]
for j in range(int((T1 - T0) * 7)): place(clink(rng.uniform(2500, 4000), 0.04), T0 + j / 7 + rng.uniform(0, 0.05), 0.06, 0.25)
def clank(t0, g=0.5):   # an empty steel bucket dropped on stone: a dull hit + a ringing shell + a short rattle
    t = seg(1.2); ring = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in ((420, 5, 0.5), (1130, 7, 0.35), (2310, 11, 0.2), (3470, 14, 0.12))); place(thud(1.2, 70, 0.4), t0, g); place(ring, t0, g * 0.5)
    for k in range(4): place(ring[: int(0.25 * SR)] * 0.5, t0 + 0.09 + k * 0.07 * (0.8 ** k), g * 0.25 * 0.6 ** k)
for i in range(3): place(clink(5200 + i * 300, 0.12), C["flick"] + i * 0.32 + 0.36, 0.28, 0); place(clink(), C["flick"] + i * 0.32 + 0.36 + 0.55, 0.15, 0.2)   # each penny pings off the cap, then hits the stone
clank(C["drop0"] + 0.42, 0.45)   # Brock drops the empty bucket
place(thud(1.4, 48, 0.8), C["slam"], 0.8); place(noise(int(0.3 * SR), 3) * np.exp(-seg(0.3) * 18), C["slam"], 0.3)   # SLAM
t = seg(3.0); place(noise(len(t), 4) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.6 * t)) * env(len(t), 0.2, 0.5), C["sweep"], 0.08); rain(C["sweep"], 3.0, 300, 0.035, 0.2, 0.8)
# shop: fridge hum + oven roar bed
t = seg(dur - shop); bed = np.sin(2 * np.pi * 60 * t) * 0.4 + np.sin(2 * np.pi * 120 * t) * 0.2 + noise(len(t), 25) * 0.6
home = (t > C["later"] - 0.5 - shop) & (t < C["n16"] - shop); bed[home] = 0   # the rich kid's hallway: no shop hum
place(bed * env(len(t), 0.6, 1.0), shop, 0.03)
place(noise(int(0.5 * SR), 10) * env(int(0.5 * SR), 0.02, 0.3), shop - 0.6, 0.05)   # the shop door
rain(C["pourC"], 1.5, 700, 0.06, -0.1, 1.0)
t = seg(1.6); place(np.sin(2 * np.pi * 2637 * t) * np.exp(-t * 3) * 0.5 + np.sin(2 * np.pi * 3951 * t) * np.exp(-t * 4) * 0.3, C["glint"], 0.05)   # a faint ring on the glint
place(clink(6200, 0.05), C["clipJ"] + 0.06, 0.25)   # the paper clip snaps onto the magnet
place(clink(3400, 0.04), C["scl"] + 0.064, 0.12); t = seg(0.12); place(np.sin(2 * np.pi * 2900 * t) * env(len(t), 0.005, 0.02), C["scl"] + 0.6, 0.06)   # the coin on the scale, its beep
place(thud(1.5, 40, 0.9), C["kick"], 0.8); place(noise(int(0.4 * SR), 2) * np.exp(-seg(0.4) * 12), C["kick"], 0.35)   # the kick on the steel plate
place(thud(1.1, 55, 0.5), C["kick"] + 0.2, 0.5); place(noise(int(0.25 * SR), 1) * np.exp(-seg(0.25) * 20), C["kick"] + 0.2, 0.15)   # the door hits its stop, the glass rattles
t = seg(2.2); bell = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in ((2093, 2.2, 0.5), (2637, 2.6, 0.35), (4186, 3.5, 0.2))) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 4.1 * t)))
place(bell, C["kick"] + 0.05, 0.12, -0.2)   # the shop bell jangles
rain(C["dump"], 1.6, 1800, 0.07, 0, 0.9); clank(C["dump"] + 2.5 + 0.43, 0.45)   # Leo lets his bucket drop too
for j in range(int((C["hold"] - C["kneel"] - 1.4) * 6)): place(clink(rng.uniform(2500, 4000), 0.04), C["kneel"] + 1.4 + j / 6, 0.05, -0.25)
t = seg(1.6); place((np.sin(2 * np.pi * 5274 * t) * np.exp(-t * 3) * 0.4 + np.sin(2 * np.pi * 3951 * t) * np.exp(-t * 2.5) * 0.35 + np.sin(2 * np.pi * 7902 * t) * np.exp(-t * 6) * 0.2), C["hold"] + 0.05, 0.09)   # the shiny one: a bright ring
place(noise(int(0.5 * SR), 4) * env(int(0.5 * SR), 0.35, 0.12), C["hold"] - 0.4, 0.05)   # a rising swish as it goes up
place(clink(4200, 0.08), C["rel"] + 0.16, 0.2); place(clink(3600, 0.05), C["rel"] + 0.24, 0.08)   # flashback: the 1982 cent drops onto the pennies
t = seg(1.2); place(np.sin(2 * np.pi * 3951 * t) * np.exp(-t * 4) * 0.3, C["rel"] + 0.18, 0.04)
t = seg(C["swap"] - C["sold"]); place(noise(len(t), 30) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.8 * t)) * env(len(t), 0.3, 0.3), C["sold"], 0.06)   # the saleroom murmurs
place(thud(1.3, 160, 0.3), C["ham"], 0.7); place(clink(1800, 0.05), C["ham"], 0.3)   # the hammer: hardwood on hardwood
for j in range(140): place(noise(int(0.02 * SR), 1) * np.exp(-seg(0.02) * 200), C["ham"] + 0.25 + rng.beta(1.5, 3) * 2.2, 0.06 * rng.uniform(0.4, 1), rng.uniform(-0.7, 0.7))   # applause
for i in range(3): place(clink(5600 - i * 200, 0.1), C["flick2"] + i * 0.15 + 0.35, 0.22, 0.2); place(clink(), C["flick2"] + i * 0.15 + 0.85, 0.12, 0.3)
pk = np.abs(out).max(); out *= min(1, 0.8 / pk); x = (out.T * 32767).astype(np.int16)
w = wave.open("extra.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes()); w.close()
print("extra.wav", round(N / SR, 1), "s, peak", round(float(np.abs(out).max()), 2))
