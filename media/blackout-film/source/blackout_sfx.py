# The blackout bomb — sound design (extra.wav), synthesised from each source's physics. Every time is copied from the
# formula story.js uses for that picture; the arc / zap times come from the thread simulation (sfxt.json, logged by story.js).
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
X = json.load(open("sfxt.json"))
N = int(DUR * SR); rng = np.random.default_rng(7)
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
clamp = lambda x, a=0.0, b=1.0: np.minimum(b, np.maximum(a, x))
out = np.zeros((2, N)); T = np.arange(N) / SR
def filt(x, lo=None, hi=None, order=4):
    Xf = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: Xf /= 1 + (f / hi) ** order
    if lo: Xf /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(Xf, len(x))
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) < 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]
    out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.6); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.6)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
noise = lambda n: rng.standard_normal(n)
def tone(f, d, a=0.004, dec=0.15, g=0.25): n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt) * env(n, a, dec) * g
def whoosh(d=0.7, lo=250, hi=5000, g=0.3): n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), lo, hi) * np.sin(np.pi * tt / d) ** 2 * g
def gate(a, b, fade=0.25): return clamp((T - a) / fade) * clamp((b - T) / fade)
def clank(f=900, d=0.25, g=0.2):   # metal hit: a few inharmonic modes + a click
    n = int(d * SR); return sum(tone(f * m, d, 0.0005, d * 0.3 / m ** 0.4, g * w) for m, w in [(1, 1), (1.47, 0.6), (2.09, 0.4), (2.9, 0.25)]) + filt(noise(n), 2000, 9000) * env(n, 0.0003, 0.004) * g
def crack(d=0.35, g=0.5):   # electric arc: broadband crack + 100 Hz buzz + sizzle tail
    n = int(d * SR); tt = np.arange(n) / SR
    bang = filt(noise(n), 60, 9000) * env(n, 0.0005, 0.03) * 1.2
    buzz = np.sign(np.sin(2 * np.pi * 100 * tt)) * filt(noise(n), 200, 4000) * 0.5 * env(n, 0.002, d * 0.45)
    sizz = filt(noise(n), 3000, 12000) * env(n, 0.01, d * 0.6) * 0.35
    return (bang + buzz + sizz) * g

# ---------- story times (copied from story.js) ----------
S = dict(cbu=at("cbu") - 0.15, may=at("may") - 0.15, map=fr("may", 0.8), spins=at("spins") - 0.15, chute=at("chute") - 0.15, spools=at("spools") - 0.15, km=at("km") - 0.15,
         drift=at("drift") - 0.15, short=at("short") - 0.15, off=at("off") - 0.15, used=at("used") - 0.15, cobweb=at("cobweb") - 0.15, sweep=at("sweep") - 0.15, breeze=at("breeze") - 0.15, back=at("back") - 0.15, end=at("end"))
tFin = fr("cbu", 0.52); tb = fr("may", 0.55); tr = fr("may", 0.68)
tSplit = fr("spins", 0.33); tSpill = fr("spins", 0.36); tPop = fr("chute", 0.78)
tTrip = fr("off", 0.28); tRe = fr("off", 0.66); GUST = X["gust"]; ZAP = X["zap"]

# ---------- high altitude: wind on the bomb, a deep rumble; the jets' engines ----------
AIR = gate(0, S["drift"], 0.05) + gate(S["back"], DUR, 0.05)
wind = filt(noise(N), 80, 1400) * 0.05 + filt(noise(N), 20, 90) * 0.06
wind *= 1 + 0.4 * np.sin(2 * np.pi * 0.23 * T)
mapq = gate(S["map"], S["spins"], 0.1)   # the map from space is quiet
out += np.stack([wind * AIR * (1 - 0.8 * mapq)] * 2)
# air rush on the bomb's skin (close shots): band-passed, flutter at the roll rate
rush = filt(noise(N), 500, 4500) * 0.04 * (1 + 0.5 * np.sin(2 * np.pi * 0.9 / (2 * np.pi) * T * 6))
out += np.stack([rush * gate(0.2, S["may"], 0.3)] * 2)
place(whoosh(0.4, 600, 7000, 0.12), tFin - 0.05); place(clank(1400, 0.2, 0.08), tFin + 0.02, pan=-0.3); place(clank(1550, 0.2, 0.07), tFin + 0.07, pan=0.3); place(clank(1300, 0.2, 0.07), tFin + 0.11)
def jets(a, b, g=1.0):   # F404s without afterburner: broad roar, a whine at the fan blade rate, slow beating between the jets
    n = int((b - a) * SR); tt = np.arange(n) / SR
    roar = filt(noise(n), 40, 900) * 0.11 + filt(noise(n), 900, 5000) * 0.025
    whine = sum(np.sin(2 * np.pi * f * tt + 3 * np.sin(2 * np.pi * 0.3 * tt)) for f in (2380, 2412, 3610)) * 0.004
    e = clamp(tt / 0.3) * clamp((b - a - tt) / 0.2)
    return (roar * (1 + 0.15 * np.sin(2 * np.pi * 0.7 * tt)) + whine) * e * g
place(jets(S["may"], S["map"]), S["may"])
place(jets(S["back"], S["end"] + 0.5), S["back"])
# bay doors: hydraulic whirr, then the doors bang open; release: the ejector's clack
n = int(0.6 * SR); tt = np.arange(n) / SR; place(np.sin(2 * np.pi * (180 + 90 * tt) * tt) * 0.05 * np.sin(np.pi * tt / 0.6) + filt(noise(n), 300, 1500) * 0.02, tb)
place(clank(420, 0.5, 0.18), tb + 0.6); place(clank(620, 0.3, 0.2), tr); place(whoosh(0.8, 200, 3000, 0.15), tr + 0.05)
for t2 in (S["back"] + 1.0,): place(clank(420, 0.5, 0.16), t2 + 0.6)

# ---------- the map: five pings, then the country powering down ----------
for i in range(5): place(tone(1046.5 * (1.12 ** i), 0.5, 0.002, 0.12, 0.06) + tone(2093 * (1.12 ** i), 0.5, 0.002, 0.08, 0.02), fr("may", 0.86) + i * 0.08)
a, b = fr("out", 0.45), end("out") + 0.2; n = int((b - a + 0.6) * SR); tt = np.arange(n) / SR; k = clamp(tt / (b - a))
f = 120 * (1 - 0.8 * k); down = sum(np.sin(2 * np.pi * np.cumsum(f * h) / SR) / h for h in (1, 2, 3, 5)) * 0.07 * (1 - k ** 3) * clamp(tt / 0.1)
place(down + filt(noise(n), 1500, 7000) * 0.015 * (rng.random(n) < 0.002).astype(float) * 40 * (1 - k), a)
for i in range(14): place(tone(3000, 0.03, 0.001, 0.008, 0.03), a + (b - a) * i / 14)   # counter ticks

# ---------- the spin, the split, the spill ----------
a = at("spins"); n = int((tSplit - a + 0.1) * SR); tt = np.arange(n) / SR; k = tt / (tSplit - a)
whirr = filt(noise(n), 200, 3000) * (0.3 + 0.7 * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(2 + 40 * k ** 2) / SR))) * k * 0.12
place(whirr, a)
place(filt(noise(int(0.6 * SR)), 50, 8000) * env(int(0.6 * SR), 0.0005, 0.06) * 0.6, tSplit)   # linear-cutting charge: a sharp crack
place(clank(700, 0.4, 0.15), tSplit + 0.02, pan=-0.4); place(clank(880, 0.4, 0.12), tSplit + 0.04, pan=0.4)
for i in range(70): place(clank(1800 + 1500 * rng.random(), 0.08, 0.02 * rng.random()), tSpill + rng.random() * 0.9, pan=rng.uniform(-0.9, 0.9))   # cans tumbling out
place(whoosh(1.2, 300, 6000, 0.2), tSpill)
for i in range(18): place(filt(noise(int(0.12 * SR)), 300, 2500) * env(int(0.12 * SR), 0.005, 0.03) * 0.05, tSpill + 0.9 + rng.random() * 1.5, pan=rng.uniform(-0.8, 0.8))   # chutes blooming

# ---------- the bomblet: cloth flutter, the cap pops, the spools buzz out ----------
fl = filt(noise(N), 150, 1200) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * T)) * 0.05 * gate(S["chute"], S["drift"], 0.2)
out += np.stack([fl] * 2)
# the chute deploys (story.js shotChute: tD = chute + 0.12): top cap tick, the canopy streams out, then snaps full
tD = S["chute"] + 0.12
place(clank(3100, 0.08, 0.06), tD); place(whoosh(0.42, 400, 6000, 0.1), tD + 0.02)
place(filt(noise(int(0.18 * SR)), 60, 900) * env(int(0.18 * SR), 0.004, 0.05) * 0.4, tD + 0.62)
place(clank(2200, 0.15, 0.12), tPop); place(filt(noise(int(0.1 * SR)), 800, 6000) * env(int(0.1 * SR), 0.0005, 0.01) * 0.35, tPop)
for i in range(60):
    t0 = tPop + 0.05 + rng.random() * 1.8; d = 0.25 + rng.random() * 0.4; n = int(d * SR); tt = np.arange(n) / SR
    place(filt(noise(n), 1500, 7000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (60 + 40 * rng.random()) * tt))) * np.sin(np.pi * tt / d) * 0.02, t0, pan=rng.uniform(-0.9, 0.9))
for i in range(22): place(tone(2400, 0.03, 0.001, 0.008, 0.025), at("km") + 0.4 + (end("km") - 0.6 - at("km")) * i / 22)

# ---------- the switchyard at night: 100 Hz transformer hum, corona fizz; arcs; the trip; the failed reclose ----------
hum = sum(np.sin(2 * np.pi * 100 * h * T + h) / h ** 1.3 for h in (1, 2, 3, 4, 6)) * 0.035 + filt(noise(N), 4000, 12000) * 0.006
live = gate(S["drift"], tTrip, 0.08) + gate(tRe, tRe + 0.3, 0.02) * 0.8
out += np.stack([hum * live] * 2)
for t0 in X["arcs"]: place(crack(0.4, 0.45 + 0.2 * rng.random()), t0, pan=rng.uniform(-0.6, 0.6))
n = int(1.2 * SR); tt = np.arange(n) / SR; f = 100 * np.exp(-tt * 2.2); place(sum(np.sin(2 * np.pi * np.cumsum(f * h) / SR) / h for h in (1, 2, 3)) * 0.06 * np.exp(-tt * 1.5), tTrip)
place(clank(160, 0.6, 0.35), tTrip); place(clank(210, 0.5, 0.25), tTrip + 0.05, pan=0.5)
place(clank(190, 0.4, 0.25), tRe); place(crack(0.5, 0.8), tRe + 0.02); place(clank(160, 0.6, 0.3), tRe + 0.3)
out += np.stack([filt(noise(N), 150, 900) * 0.008 * gate(tTrip + 0.2, S["used"], 0.3)] * 2)   # silence after: only night air

# ---------- the morning: birds, a light breeze; sweeping; the gust lifts it all; ZAP ----------
MORN = gate(S["used"], S["back"], 0.05)
out += np.stack([filt(noise(N), 100, 2000) * 0.012 * MORN] * 2)
def chirp(f0, f1, d, g=0.1): n = int(d * SR); tt = np.arange(n) / SR; ff = f0 + (f1 - f0) * tt / d; return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.sin(np.pi * tt / d) ** 2 * g
t = S["used"] + 0.3
while t < S["back"] - 0.5:
    f0 = 2800 + 1500 * rng.random()
    for j in range(rng.integers(2, 5)): place(chirp(f0, f0 * (1.2 + 0.3 * rng.random()), 0.06 + 0.04 * rng.random(), 0.03), t + j * 0.09, pan=rng.uniform(-0.8, 0.8))
    t += 0.6 + rng.random() * 1.2
# brooms on gravel: a scratch on every stroke of every visible worker (phase formula from crew.js)
for i in range(12):
    w = 2.1 + 0.25 * ((i * 0.61) % 1); ph0 = i * 1.3; t = S["sweep"]
    while t < GUST + 0.4:
        ph = t * w + ph0; nxt = (np.floor(ph / np.pi) + 1) * np.pi; t = nxt / w
        if t > GUST + 0.4: break
        d = 0.28; n = int(d * SR); tt = np.arange(n) / SR
        place(filt(noise(n), 1200, 7000) * np.sin(np.pi * tt / d) ** 1.5 * (0.5 + 0.5 * rng.random(n) ** 3) * 0.05 / (1 + i * 0.15), t, pan=((i % 4) - 1.5) * 0.4)
n = int(3.4 * SR); tt = np.arange(n) / SR; gust = filt(noise(n), 120, 3000) * clamp(tt / 0.6) * clamp((3.4 - tt) / 1.6) * 0.22
place(gust + filt(noise(n), 2500, 8000) * clamp(tt / 0.6) * clamp((3.4 - tt) / 1.6) * 0.04, GUST - 0.1)
for t0 in ZAP: place(crack(0.7, 1.0), t0)
# five nights later: the jets back (above), a low ominous swell into the end card
n = int((S["end"] - S["back"]) * SR); tt = np.arange(n) / SR; place((np.sin(2 * np.pi * 41.2 * tt) + 0.5 * np.sin(2 * np.pi * 61.7 * tt)) * 0.06 * (tt / tt[-1]) ** 1.5, S["back"])

out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
