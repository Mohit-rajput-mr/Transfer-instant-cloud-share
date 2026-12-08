# USB tape — sound design (synthesized, no samples); every time comes from the same formulas as story.js.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); rng = np.random.default_rng(9)
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
out = np.zeros((2, N)); T = np.arange(N) / SR
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) < 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]
    out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.6); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.6)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
noise = lambda n: rng.standard_normal(n)
def tick(g=1.0, f=3200):   # tweezers / metal tick
    n = int(0.06 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.004) + filt(noise(n), 2500, 12000) * env(n, 0.0003, 0.003)) * 0.5 * g
def peel(d, g=1.0):        # tape: a soft sticky crackle that slides
    n = int(d * SR); tt = np.arange(n) / SR; c = filt(noise(n), 1800, 9000) * (rng.random(n) < 0.05) * 2.5
    return (filt(noise(n), 900, 7000) * 0.18 + c) * np.sin(np.pi * tt / d) ** 1.5 * 0.35 * g
def plugin(g=1.0):         # USB plug seating: scrape, then the latch click
    n = int(0.32 * SR); tt = np.arange(n) / SR; s = filt(noise(n), 1200, 6000) * np.clip(tt / 0.2, 0, 1) * (tt < 0.22) * 0.25
    k = int(0.22 * SR); m = int(0.1 * SR); s[k:k + m] += (np.sin(2 * np.pi * 1900 * tt[:m]) * np.exp(-tt[:m] / 0.008) + filt(noise(m), 1500, 9000) * env(m, 0.0003, 0.006)) * 0.9
    s[k:k + m] += np.sin(2 * np.pi * 140 * tt[:m]) * np.exp(-tt[:m] / 0.03) * 0.5
    return s * g
def chime(fs=(784, 988, 1175), g=1.0):   # airport PA chime (three soft bells)
    o = np.zeros(int(2.8 * SR))
    for i, f in enumerate(fs): n = int(1.8 * SR); tt = np.arange(n) / SR; o[int(i * 0.42 * SR):][:n] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2 * tt)) * env(n, 0.005, 0.5)
    return filt(o, 300, 4000) * 0.12 * g
def blip(f, g=1.0, d=0.07):   # digital data chirp
    n = int(d * SR); tt = np.arange(n) / SR; return np.sign(np.sin(2 * np.pi * (f + 2000 * tt) * tt)) * env(n, 0.002, d / 3) * 0.05 * g
def bonk(g=1.0, f=210):   # a soft cartoon "bonk" (an icon hitting the tape)
    n = int(0.22 * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + 0.8 * np.exp(-tt / 0.02))) / SR) * env(n, 0.001, 0.06) * 0.45 * g
def whoosh(d=0.6, lo=300, hi=5000, g=1.0):
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), lo, hi) * np.sin(np.pi * tt / d) ** 2 * 0.3 * g
def sting(g=1.0):        # juice jacking: a low dark hit + a falling detuned tone
    n = int(2.2 * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * 52 * tt) * np.exp(-tt / 0.5) * 0.8 + filt(noise(n), 40, 400) * env(n, 0.002, 0.25) * 0.6
    s += (np.sin(2 * np.pi * np.cumsum(330 - 90 * tt) / SR) + np.sin(2 * np.pi * np.cumsum(337 - 92 * tt) / SR)) * env(n, 0.02, 0.8) * 0.12
    return s * g
def ding(f=1320, g=1.0):
    n = int(0.9 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.01 * tt)) * env(n, 0.003, 0.25) * 0.25 * g
def register(g=1.0):    # a cash-till "ka-ching" (two bells + a drawer thunk)
    n = int(1.1 * SR); tt = np.arange(n) / SR; s = filt(noise(n), 80, 900) * env(n, 0.002, 0.05) * 0.6
    for f, d in ((2637, 0.0), (3136, 0.09)): m = n - int(d * SR); s[int(d * SR):] += (np.sin(2 * np.pi * f * tt[:m]) + 0.5 * np.sin(2 * np.pi * f * 2.76 * tt[:m])) * env(m, 0.001, 0.3) * 0.2
    return s * g
def hum(a, b, f=100, g=1.0):    # power: a soft electric hum with a sweetener
    i0, i1 = int(a * SR), int(min(b, DUR) * SR); tt = T[i0:i1]; d = b - a
    s = (np.sin(2 * np.pi * f * tt) * 0.5 + np.sin(2 * np.pi * 2 * f * tt) * 0.25 + np.sin(2 * np.pi * 3 * f * tt) * 0.1) * np.clip((tt - a) / 0.4, 0, 1) * np.clip((b - tt) / 0.4, 0, 1)
    out[:, i0:i1] += s * 0.05 * g

# ---- l1: tweezers bring the tape (k: fr .15 → .62), let go and pull away (fr .66 → .9)
place(whoosh(0.5, 800, 6000, 0.5), fr("l1", 0.12)); place(peel(L["l1"]["dur"] * 0.47, 1.0), fr("l1", 0.15)); place(tick(0.9), fr("l1", 0.6)); place(tick(0.6, 2700), fr("l1", 0.67)); place(whoosh(0.5, 900, 7000, 0.4), fr("l1", 0.68))
# ---- l2: highlight dings
place(ding(1320, 0.6), at("l2") + 0.2); place(ding(1760, 0.6), fr("l2", 0.45))
# ---- l3: airport ambience (room tone, distant rumble, PA chime), the plug clicks in (fr .62 → .86)
a3, a6 = at("l3"), at("l6")
i0, i1 = int((a3 - 0.3) * SR), int(a6 * SR); amb = filt(noise(i1 - i0), 60, 1200) * 0.035 + filt(noise(i1 - i0), 30, 120) * 0.05
fade = np.clip((np.arange(i1 - i0) / SR) / 0.6, 0, 1) * np.clip(((i1 - i0) / SR - np.arange(i1 - i0) / SR) / 0.4, 0, 1); out[:, i0:i1] += amb * fade
place(chime(g=0.9), a3 + 0.15, pan=-0.2); place(whoosh(0.9, 200, 3000, 0.7), a3 - 0.2)
place(plugin(1.0), fr("l3", 0.86) - 0.22)
# ---- l4: x-ray reveal (fr .3 → .5), the chip starts blinking / data streams (fr .6 →)
place(whoosh(0.8, 300, 4000, 0.8), fr("l4", 0.28))
for k in np.arange(fr("l4", 0.5), a6 - 0.3, 1 / 3): place(blip(900, 0.6), k, pan=-0.4)
for k in np.arange(fr("l4", 0.62), a6 - 0.2, 0.19): place(blip(rng.uniform(1300, 2600), 0.9), k, pan=rng.uniform(-0.5, 0.5))
# ---- l5: JUICE JACKING sting
place(sting(1.0), at("l5") + 0.02)
# ---- l6: back to the plug — the shell lifts (0 → .35), four callouts pop (fr .45 + n * .22)
place(whoosh(0.7, 400, 6000, 0.8), at("l6") - 0.2); place(tick(0.8, 2200), at("l6") + 0.05)
for n in range(4): place(ding(1320 + 220 * n, 0.45), fr("l6", 0.45) + n * 0.22 + 0.1, pan=-0.5 + n * 0.33)
# ---- l7: power hum on the outer pins; l8: data chirps; l9: tape slides over, data bonks against it
hum(at("l7") + 0.2, at("l10"), 100, 1.0)
for k in np.arange(at("l8") + 0.2, fr("l9", 0.3), 0.21): place(blip(rng.uniform(1200, 2400), 0.8), k, pan=rng.uniform(-0.4, 0.4))
place(peel(L["l9"]["dur"] * 0.32, 1.0), at("l9")); place(tick(0.7), fr("l9", 0.33))
t0 = fr("l9", 0.3) - 0.6   # same as story.js data(t, 1, 1, t0): icon n reaches its stop at t0 + n*0.16 + (stopZ + 8 mm) / 7 mm/s
TAPE_BACK = 6.9 - 4.3; FRONT = 6.9 + 4.3; sz = 1.05
KINDS = ["photo", "pass", "bug", "key", "photo", "bug", "pass", "photo"]
DIR = [-1 if KINDS[n % 8] == "bug" else 1 for n in range(12)]
for n in range(12):    # same as story.js data(): stolen files stop at the tape's back edge, bugs at its front edge
    slot = sum(1 for x in DIR[:n] if x == DIR[n])
    if DIR[n] > 0: stop = TAPE_BACK - sz * 0.55 - (slot % 3) * 0.2; ts = t0 + n * 0.16 + (stop + 8) / 7
    else: stop = FRONT + sz * 0.55 + (slot % 2) * 0.2; ts = t0 + n * 0.16 + (22 - stop) / 7
    if ts < at("l10"): place(bonk(0.55, 190 + 25 * (n % 5)), ts, pan=-0.2 if n % 2 else 0.2)
place(ding(988, 0.7), fr("l9", 0.36))
# ---- l10: back at the kiosk: soft low "slow" tone
n = int(1.2 * SR); x = np.arange(n) / SR; place(np.sin(2 * np.pi * np.cumsum(520 - 200 * x) / SR) * env(n, 0.01, 0.5) * 0.2, fr("l10", 0.3))
place(whoosh(0.7, 200, 3000, 0.6), at("l10") - 0.2); place(chime(g=0.5), at("l10") + 0.1, pan=0.3)
# ---- l11: $15 → ka-ching; 2¢ → a tiny coin tick
place(whoosh(0.7, 400, 6000, 0.7), at("l11") - 0.2); place(register(1.0), fr("l11", 0.1)); place(tick(0.9, 4200), fr("l11", 0.6)); place(ding(2093, 0.8), fr("l11", 0.6) + 0.05)
out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
