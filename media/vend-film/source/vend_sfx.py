# The film's own sounds, synthesized (no samples) → extra.wav (48 kHz stereo), mixed in by kit/synth.py.
# Every coin hit, cradle tip, magnet catch and drop comes from the physics sim (cues.json "snd"), placed at its film time;
# in slow motion a hit is pitched down and rings longer. Plus: break-room hum, the slot, the return button and lever,
# the validator's coil tone and verdict beeps, the credit beep, the spiral motor, the can landing.
import json, wave
import numpy as np
SR = 48000; C = json.load(open("cues.json")); N = int(SR * C["duration"]); rng = np.random.default_rng(11)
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
def clink(f, d=0.08, dec=70):   # metal on metal: inharmonic partials, fast decay
    t = seg(d); return (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 2.76 * t) + 0.3 * np.sin(2 * np.pi * f * 5.4 * t)) * np.exp(-t * dec)
def tick(d=0.02, k=2): t = seg(d); return noise(len(t), k) * np.exp(-t * 300)
def thud(f0=60, d=0.5):
    t = seg(d); return np.sin(2 * np.pi * np.cumsum(f0 + 70 * np.exp(-t * 28)) / SR) * np.exp(-t * 10) + noise(len(t), 8) * np.exp(-t * 40) * 0.4
def beep(f, d, g=1.0): t = seg(d); return np.sin(2 * np.pi * f * t) * env(len(t), 0.004, 0.02) * g
PITCH = {"q": 4300, "d": 5400, "cu": 3300, "wa": 2600, "lead": 1700}   # lead: a dull, low knock
for e in C["snd"]:
    t, k, coin, slow = e["t"], e["k"], e["coin"], max(e["slow"], 0.05)
    sm = slow < 0.5; f = PITCH.get(coin, 4000) * (0.55 if sm else 1.0); dec = 70 * (0.35 if sm else 1.0)
    if k == "hit":
        g = min(1.0, 0.25 + e["v"] * 1.5)
        if coin == "tok": place(tick(0.03, 3), t, 0.25 * g, 0.1)   # plastic: a dull tick, no ring
        else: place(clink(f * rng.uniform(0.95, 1.05), 0.25 if sm else 0.1, dec), t, 0.12 * g, 0.1)
    elif k == "cradle": place(tick(0.04, 4), t, 0.2, 0.15); place(clink(1800, 0.06, 90), t + 0.02, 0.05, 0.15)   # the balance tips: a brass click
    elif k == "magIn" and coin == "q": t2 = seg(1.0); place(noise(len(t2), 40) * env(len(t2), 0.3, 0.6), t - 0.2, 0.05)   # a low swish into the magnet
    elif k == "stuck": place(thud(140, 0.25), t, 0.35, 0.1); place(clink(2200, 0.12, 40), t, 0.12, 0.1)   # steel snaps onto the magnet
    elif k in ("reject", "accept"): place(clink(f * 1.1, 0.12, dec), t, 0.08, -0.1)
    elif k == "pinned": place(tick(0.03, 2), t, 0.3, 0.1); place(clink(2600, 0.08, 80), t + 0.01, 0.08, 0.1)   # the pin snaps into the hole
    elif k == "returned" and coin != "q": place(clink(f * 0.9, 0.15, 45), t, 0.12, -0.15)
dur = C["duration"]
# break room: fridge compressor hum + air, everywhere; the drinks machine's own compressor slightly louder inside the mech
t = seg(dur); bed = np.sin(2 * np.pi * 60 * t) * 0.35 + np.sin(2 * np.pi * 120 * t) * 0.15 + noise(len(t), 30) * 0.5
place(bed * env(len(t), 1.0, 2.0), 0, 0.025)
# the quarter goes in: a short scrape at the slot, then it drops onto the entry chute
t = seg(0.35); place(noise(len(t), 2) * env(len(t), 0.05, 0.15) * (0.6 + 0.4 * np.sin(2 * np.pi * 60 * t)), C["ins"] + 0.45, 0.07)
place(clink(4300, 0.12, 50), C["ins"] + 0.95, 0.12)
# coin return: the red button, the lever, the coins landing in the cup
place(tick(0.03, 2), C["press"], 0.4, 0.2); place(thud(300, 0.12), C["press"] + 0.02, 0.25, 0.2)
place(thud(110, 0.35), C["sweep"], 0.35); place(clink(1500, 0.1, 50), C["sweep"] + 0.03, 0.1)
for i, dt in enumerate((0.25, 0.42, 0.58)): place(clink((3600, 5200, 2600)[i], 0.2, 35), C["cup"] + dt, 0.13, 0.2)
# the newer machine: coil tone while the coin rolls between the coils, then accept (two rising beeps) / reject (a low buzz)
t = seg(C["val_ok"] - C["val"]); place(np.sin(2 * np.pi * 1200 * t) * 0.3 * env(len(t), 0.3, 0.3) * (0.7 + 0.3 * np.sin(2 * np.pi * 6 * t)), C["val"], 0.04)
place(beep(1760, 0.08), C["val_ok"], 0.08); place(beep(2349, 0.12), C["val_ok"] + 0.1, 0.08)
t = seg(0.45); place(np.sign(np.sin(2 * np.pi * 180 * t)) * env(len(t), 0.01, 0.1), C["ca"] + 0.6, 0.05)
# the soda box: the bottle cap drops through the hole, a can slides out of the open side
place(clink(2400, 0.08, 70), C["cap"] + 0.35, 0.09); place(thud(90, 0.4), C["canOut"] + 0.3, 0.3, -0.2); place(noise(int(0.3 * SR), 3) * np.exp(-seg(0.3) * 9), C["canOut"] + 0.05, 0.05, -0.2)
# the bigger coin knocks against the slot; the plastic disc slips in with a dull tick
place(clink(3000, 0.06, 90), C["bigIn"] + 0.95, 0.09); place(tick(0.02, 1), C["tokIn"] + 0.8, 0.12)
place(clink(3900, 0.25, 30), C["worn"] + 0.25, 0.14, 0.2)
pk = np.abs(out).max(); out *= min(1, 0.8 / pk); x = (out.T * 32767).astype(np.int16)
w = wave.open("extra.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes()); w.close()
print("extra.wav", round(N / SR, 1), "s, peak", round(float(np.abs(out).max()), 2))
