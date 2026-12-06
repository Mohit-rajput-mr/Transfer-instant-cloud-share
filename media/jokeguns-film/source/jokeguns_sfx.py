# Ranking the funniest joke guns — sound design (extra.wav) + events.json for kit/synth.py.
# Every time comes from sfxt.json, which story.js logs from the same K5..K1 / EV values the picture uses:
#   DBG=sfxt LOG=1 RS=0.1 node kit/render.cjs still 0.1 <empty dir> | grep -o "SFXT.*" | sed 's/^SFXT//' > sfxt.json
# Real gun sounds (dry click, blasts, pump racks, the 16-barrel boom, the rapid burst) plus the comedy layer the reference
# leans on: slide whistle on the fall, a bonk, a vine-boom when a rank lands, a boing on the juice launch, TV beep on the bars.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); DUR = D["duration"]
X = json.load(open("sfxt.json")); K5, K4, K3, K2, K1 = (X[k] for k in ("K5", "K4", "K3", "K2", "K1"))
L = {l["key"]: l["at"] for l in D["lines"]}; LE = {l["key"]: l["at"] + l["dur"] for l in D["lines"]}
N = int(DUR * SR); rng = np.random.default_rng(7); TT = np.arange(N) / SR
clamp = lambda x, a=0.0, b=1.0: np.minimum(b, np.maximum(a, x))
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    Xf = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: Xf /= 1 + (f / hi) ** order
    if lo: Xf /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(Xf, len(x))
def mx(*xs):
    m = max(len(x) for x in xs); o = np.zeros(m)
    for x in xs: o[: len(x)] += x
    return o
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) < 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]
    out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.6); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.6)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
noise = lambda n: rng.standard_normal(n)
def tone(f, d, a=0.004, dec=0.15, g=0.25): n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt) * env(n, a, dec) * g
def sweep(f0, f1, d, g=0.2, vib=0.0, a=0.01):
    n = int(d * SR); tt = np.arange(n) / SR; f = f0 * (f1 / f0) ** (tt / d) * (1 + vib * np.sin(2 * np.pi * 6 * tt))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, tt / a) * np.minimum(1, (d - tt) / 0.03) * g
def reverb(x, rt=0.6, wet=0.3):   # open courtyard: stone walls answer
    x = np.asarray(x); n = int(rt * SR); ir = noise(n) * np.exp(-np.arange(n) / SR * 6.9 / rt); ir = filt(ir, 150, 6000); ir /= np.sqrt((ir ** 2).sum())
    M = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, M) * np.fft.rfft(ir, M), M); z = np.zeros(len(x) + n); z[: len(x)] = x
    return z + y * wet
def clank(f=900, d=0.25, g=0.2):
    n = int(d * SR); return sum(tone(f * m, d, 0.0005, d * 0.3 / m ** 0.4, g * w) for m, w in [(1, 1), (1.47, 0.6), (2.09, 0.4), (2.9, 0.25)]) + filt(noise(n), 2000, 9000) * env(n, 0.0003, 0.004) * g
def blast(g=1.0, big=1.0, rt=0.9):   # muzzle report: N-wave crack + body + low thump, then the walls
    n = int(0.5 * SR * big); m = int(0.0015 * SR); s = np.zeros(n); s[:m] = np.linspace(1, -1, m)
    s += filt(noise(n), 200, 7000) * env(n, 0.0004, 0.03 * big) * 0.9 + filt(noise(n), 30, 250) * env(n, 0.001, 0.09 * big) * 1.4
    return reverb(s, rt * big ** 0.5, 0.35) * g
def rack(g=0.35):   # pump: back (slide + clack), forward (clack)
    a = mx(filt(noise(int(0.07 * SR)), 1500, 7000) * env(int(0.07 * SR), 0.005, 0.03) * 0.3, clank(1700, 0.08, 0.5))
    return mx(a, np.concatenate([np.zeros(int(0.13 * SR)), clank(2100, 0.08, 0.6)])) * g
def dry(g=0.4): return mx(clank(3200, 0.05, 0.6), filt(noise(int(0.02 * SR)), 2500, 10000) * env(int(0.02 * SR), 0.0002, 0.003)) * g
def thud(g=0.6, d=0.4): n = int(d * SR); return mx(filt(noise(n), 25, 220) * env(n, 0.002, d * 0.25), filt(noise(n), 300, 2500) * env(n, 0.001, 0.02) * 0.4) * g
def bonk(g=0.6):   # cartoon metal bonk: a hollow tube struck, pitch dropping a touch
    n = int(0.7 * SR); tt = np.arange(n) / SR; f = 620 * (1 - 0.12 * (1 - np.exp(-tt * 8)))
    s = sum(np.sin(2 * np.pi * np.cumsum(f * h) / SR) * w * np.exp(-tt * (5 + 3 * h)) for h, w in ((1, 1), (2.76, 0.4), (5.4, 0.2)))
    return reverb(s + filt(noise(n), 1500, 8000) * env(n, 0.0002, 0.004) * 0.6, 0.5, 0.3) * g
def vineboom(g=0.7):   # the meme boom: a sub drop + a struck low note with a long ring
    n = int(1.6 * SR); tt = np.arange(n) / SR; f = 55 + 70 * np.exp(-tt * 14)
    s = np.tanh(2.5 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-tt * 2.2) + filt(noise(n), 40, 900) * env(n, 0.001, 0.05) * 0.6
    return reverb(s, 1.4, 0.4) * g
def boing(g=0.4, d=0.6):   # spring: fast-wobbling pitch that decays
    n = int(d * SR); tt = np.arange(n) / SR; f = 180 + 260 * np.exp(-tt * 3) * (1 + 0.5 * np.sin(2 * np.pi * 16 * tt))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 3.5) * np.minimum(1, tt / 0.004) * g
def whoosh(d=0.7, lo=250, hi=5000, g=0.3): n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), lo, hi) * np.sin(np.pi * tt / d) ** 2 * g
def squish(g=0.4):   # carton crushed: wet crackle + a pop
    n = int(0.35 * SR); return mx(filt(noise(n), 400, 4000) * env(n, 0.002, 0.07) * (0.6 + 0.4 * np.sign(np.sin(np.arange(n) / SR * 2 * np.pi * 70))), tone(140, 0.2, 0.002, 0.05, 0.8)) * g
def glass(g=0.4, k=26):
    s = np.zeros(int(1.6 * SR))
    for i in range(k):
        c = mx(*(tone(f, 0.25, 0.0003, 0.05 + 0.08 * rng.random(), 0.3) for f in rng.uniform(2500, 7000, 3))); j = int(rng.random() ** 1.6 * 1.2 * SR); s[j:j + len(c)] += c[: len(s) - j] * (0.4 + rng.random())
    return reverb(s + filt(noise(len(s)), 2000, 11000) * env(len(s), 0.0005, 0.06) * 1.2, 0.6, 0.3) * g
def wood_crash(g=0.7):
    n = int(1.4 * SR); s = filt(noise(n), 80, 4000) * env(n, 0.002, 0.18) * 1.2
    for i in range(14): c = clank(300 + 700 * rng.random(), 0.12, 0.5); j = int(rng.random() * 0.9 * SR); s[j:j + len(c)] += c[: n - j]
    return reverb(s, 0.8, 0.35) * g
def beep(f=1000, d=0.2, g=0.08): n = int(d * SR); tt = np.arange(n) / SR; return np.sign(np.sin(2 * np.pi * f * tt)) * np.minimum(1, tt / 0.003) * np.minimum(1, (d - tt) / 0.003) * g
def steps(t0, t1, rate=1.9, g=0.12, pan=0.0):
    for t in np.arange(t0, t1, 1 / rate): place(mx(thud(0.5, 0.12), filt(noise(int(0.08 * SR)), 1500, 6000) * env(int(0.08 * SR), 0.001, 0.015) * 0.3), t, g * (0.8 + 0.4 * rng.random()), pan)

# ---------- ambience: open courtyard air, a far bird now and then ----------
out += np.stack([filt(noise(N), 60, 900) * 0.007] * 2) * clamp((X["BARS"] - TT) / 0.05)
for t0 in np.arange(3, X["BARS"] - 2, 9.7): place(sum(sweep(3200 + 400 * k, 4200 + 300 * k, 0.09, 0.012) for k in range(1)), t0 + rng.random() * 3, pan=rng.uniform(-0.8, 0.8))
for t0 in np.arange(3, X["BARS"] - 2, 9.7): place(sweep(4400, 3600, 0.08, 0.01), t0 + 4 + rng.random(), pan=rng.uniform(-0.8, 0.8))

# ---------- ranks land: a vine-boom on "Ayo", a hit on the others ----------
for key, t in (("4", K4["a"]), ("3", K3["a"]), ("2", K2["a"]), ("1", L["l33"] + 0.1)):
    place(vineboom(0.75) if key == "4" else mx(thud(0.5, 0.5), tone(98, 0.6, 0.002, 0.25, 0.6)), t, 0.8)

# ---------- #5 big silencer: two dry clicks (nothing comes out), it gets taken off, dropped: slide whistle + BONK ----------
for e in X["EV"]:
    if e["s"]: place(dry(0.5), e["t"])
place(clank(1300, 0.15, 0.2), K5["inspect0"])
for t in np.arange(K5["uns0"], K5["uns1"], 0.16): place(mx(clank(2600 + 300 * rng.random(), 0.04, 0.12), filt(noise(int(0.05 * SR)), 2000, 7000) * env(int(0.05 * SR), 0.002, 0.02) * 0.08), t, pan=0.2)
steps(K5["walk0"], K5["walk1"], 2.2, 0.15, -0.3)
place(filt(noise(int(0.4 * SR)), 100, 900) * env(int(0.4 * SR), 0.05, 0.15) * 0.08, K5["lift1"] - 0.3)   # strain breath
place(sweep(1400, 380, K5["land"] - K5["drop"] + 0.05, 0.11, vib=0.02), K5["drop"])                     # slide whistle down
place(bonk(0.9), K5["land"]); place(thud(0.9, 0.6), K5["land"] + 0.01); place(whoosh(1.4, 100, 1500, 0.12), K5["land"] + 0.02)
place(filt(noise(int(1.2 * SR)), 1500, 8000) * (rng.random(int(1.2 * SR)) > 0.995) * 0.6, K5["land"] + 0.15)   # little fire crackle

# ---------- #4 hula-hoop pumps: every blast + its rack; the double, the spin, the drum, then he unloads ----------
for e in X["EV"]:
    if e["seg"] == 4: place(blast(0.55, 0.9), e["t"], pan=rng.uniform(-0.3, 0.3)); place(rack(0.28), e["t"] + 0.08, pan=0.1)
place(rack(0.4), K4["yank"])
place(whoosh(K4["spin1"] - K4["spin0"], 300, 3000, 0.1), K4["spin0"])
place(clank(700, 0.3, 0.3), K4["bend1"]); place(mx(clank(1100, 0.1, 0.5), dry(0.3)), K4["drum1"])
for t in np.arange(K4["drum0"], K4["drum1"], 0.11): place(clank(2400, 0.04, 0.08), t)   # drum ratchet

# ---------- #3 sixteen barrels: hinge, shells, sixteen trigger clicks, the boom, he's thrown flat ----------
place(mx(clank(500, 0.4, 0.15), filt(noise(int(0.4 * SR)), 300, 2000) * env(int(0.4 * SR), 0.05, 0.12) * 0.05), K3["open0"])
place(clank(900, 0.2, 0.4), K3["open1"]); place(mx(clank(800, 0.2, 0.5), thud(0.4, 0.2)), K3["shut"])
for t in np.arange(K3["open1"] + 0.6, K3["shut"] - 0.4, 0.27): place(mx(clank(1900 + 400 * rng.random(), 0.05, 0.12), filt(noise(int(0.03 * SR)), 800, 4000) * env(int(0.03 * SR), 0.001, 0.01) * 0.05), t, pan=0.15)
place(filt(noise(int(0.5 * SR)), 200, 2000) * env(int(0.5 * SR), 0.05, 0.15) * 0.06, K3["shoulder"])
for i in range(16): place(dry(0.32), K3["sw0"] + (K3["sw1"] - K3["sw0"]) * i / 15)
place(blast(1.0, 2.2, 1.4), K3["fire"]); place(filt(noise(int(2.5 * SR)), 20, 120) * env(int(2.5 * SR), 0.003, 0.7) * 1.1, K3["fire"])
place(whoosh(0.7, 150, 2500, 0.3), K3["fire"] + 0.05); place(thud(1.0, 0.7), K3["down"]); place(tone(3800, 2.5, 0.2, 1.2, 0.025), K3["fire"] + 0.2)   # ears ring

# ---------- #2 juice box: squeeze, plant, stomp → BOING → he sails over the tower → lands in the cart ----------
place(filt(noise(int(0.3 * SR)), 1200, 6000) * env(int(0.3 * SR), 0.01, 0.08) * 0.08, K2["push"])
place(thud(0.3, 0.2), K2["place0"] + 0.6)
place(squish(0.6), K2["land"]); place(boing(0.5), K2["land"] + 0.02); place(blast(0.5, 1.2), K2["land"])
fl = K2["crash"] - K2["land"]; place(sweep(500, 1900, fl * 0.5, 0.06, vib=0.01), K2["land"] + 0.1); place(sweep(1900, 420, fl * 0.5, 0.06, vib=0.01), K2["land"] + 0.1 + fl * 0.5)
place(whoosh(fl, 200, 3500, 0.15), K2["land"] + 0.1)
place(wood_crash(0.8), K2["crash"]); place(thud(0.9, 0.6), K2["crash"]); place(glass(0.2, 10), K2["crash"] + 0.05)

# ---------- #1 the ring gun: finger in the hole (boop), sensor beep, then the fast burst, bottles, "stop it" ----------
place(filt(noise(int(0.3 * SR)), 200, 2500) * env(int(0.3 * SR), 0.01, 0.1) * 0.06, K1["turn0"])
place(sweep(300, 700, 0.18, 0.12), K1["fing0"] + 0.4)                     # boop
place(beep(2000, 0.08, 0.05), K1["push0"]); place(beep(2600, 0.08, 0.05), K1["push0"] + 0.15)
for e in X["EV"]:
    if e["seg"] == 1: place(blast(0.28, 0.45, 0.6), e["t"], pan=rng.uniform(-0.2, 0.2)); place(clank(4200, 0.08, 0.03), e["t"] + 0.35 + 0.2 * rng.random(), pan=0.4)  # brass tinkles
place(glass(0.55), X["tBot"])
# ---------- colour bars: the TV tone, cut at the end card ----------
place(beep(1000, L["end"] - X["BARS"] - 0.05, 0.05), X["BARS"])

out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
cuts = [K4["a"], K3["a"], K2["a"], K1["a"]]
ev = [{"t": round(c, 2), "k": "move"} for c in cuts] + [{"t": round(L["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": L, "duration": DUR}, open("events.json", "w"), indent=1)
print("extra.wav", DUR, "s")
