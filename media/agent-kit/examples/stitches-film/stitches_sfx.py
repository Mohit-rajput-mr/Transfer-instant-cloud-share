# Stitches sound design → extra.wav. Every time below is copied from story_c.js (const T = {...}) and the gait in story_a.js,
# so each sound lands on its picture: footsteps, needle pierces + thread zips, the thread pulled tight, the snip, the dive
# into the skin, inflammation pulses, cell blips, collagen twangs, branching vessels, a heartbeat, day ticks, stitch removal.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); T_ = np.arange(N) / SR; rng = np.random.default_rng(5)
A = lambda k: L[k]["at"]
E = lambda k: L[k]["at"] + L[k]["dur"]
T = dict(sewA=1.6, sewB=5.2, tightA=5.25, tightB=6.35, sciIn=6.4, snip=7.15, cutA=A("a1") - 0.1, inflA=A("l2"), cellsA=A("a2") - 0.3, collA=A("l3"), yelA=A("l3"), coll2A=A("a3") - 0.3,
         vesA=A("l4"), capA=A("a4") - 0.3, healA=A("l5"), remA=A("l5") + 2.4, outA=A("a5") - 0.2)
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def put(sig, t, g=1.0, pan=0.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N or j <= 0: return
    s = sig[: j - i]; out[0, i:j] += s * g * (1 - max(pan, 0)); out[1, i:j] += s * g * (1 + min(pan, 0))
def env(n, a, d): x = np.arange(n) / SR; return np.minimum(1, x / max(a, 1e-4)) * np.exp(-x / d)
def noise(n): return rng.standard_normal(n)
def seg(a, b, fi=0.3, fo=0.3): return np.clip((T_ - a) / fi, 0, 1) * np.clip((b - T_) / fo, 0, 1)
# outdoor air (on the leg) and the inside drone (cutaway shots) — same shot logic as the picture
cut = ((T_ > T["cutA"]) & (T_ < T["inflA"])) | ((T_ > T["cellsA"]) & (T_ < T["collA"])) | ((T_ > T["coll2A"]) & (T_ < T["vesA"])) | ((T_ > T["capA"]) & (T_ < T["healA"]))
cs = np.convolve(cut.astype(float), np.ones(int(0.25 * SR)) / int(0.25 * SR), "same")
air = filt(noise(N), 200, 2500) * 0.012; out += air * (1 - cs)
inside = (filt(noise(N), 30, 220) * 0.05 + np.sin(2 * np.pi * 55 * T_) * 0.01) * cs; out += inside
# (no footsteps: the legs stand still since the owner's 2026-12-01 note)  # footsteps were: the gait in story_a.js (0.95 Hz, two feet → a step every 0.526 s) at the start and the walk-off
def step(): n = int(0.18 * SR); return filt(noise(n), 80, 1800) * env(n, 0.003, 0.03) + np.sin(2 * np.pi * 70 * np.arange(n) / SR) * env(n, 0.002, 0.04) * 0.6
# sewing: 10 bites between sewA and sewB; each: a thread zip (over the top) then the needle pierce (at 55 % of the slot)
slot = (T["sewB"] - T["sewA"]) / 10
for k in range(10):
    t0 = T["sewA"] + k * slot; n = int(slot * 0.55 * SR)
    zip_ = filt(noise(n), 2500, 9000) * np.linspace(0.2, 1, n) * env(n, 0.01, 0.15); put(zip_, t0, 0.12, 0.2)
    pier = filt(noise(int(0.08 * SR)), 600, 4000) * env(int(0.08 * SR), 0.001, 0.012) + np.sin(2 * np.pi * 900 * np.arange(int(0.08 * SR)) / SR) * env(int(0.08 * SR), 0.001, 0.008) * 0.5
    put(pier, t0 + slot * 0.55, 0.35)
# pulled tight: a rising squeak + a skin squish
n = int((T["tightB"] - T["tightA"]) * SR); x = np.arange(n) / SR; f = 500 + 900 * x / x[-1]
put(np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.4 + 0.6 * (np.sin(2 * np.pi * 23 * x) > 0)) * np.minimum(1, x / 0.1) * 0.6, T["tightA"], 0.05)
put(filt(noise(int(0.4 * SR)), 100, 700) * env(int(0.4 * SR), 0.05, 0.15), T["tightB"] - 0.25, 0.2)
# scissors: in (whoosh), opening click, the snip (two metallic clicks), the tail falling
def whoosh(dur, lo=300, hi=3000): n = int(dur * SR); x = np.linspace(0, 1, n); return filt(noise(n), lo, hi) * np.sin(np.pi * x) ** 2
def click(f0=3200, d=0.02): n = int(0.06 * SR); return (np.sin(2 * np.pi * f0 * np.arange(n) / SR) + 0.5 * np.sin(2 * np.pi * f0 * 1.7 * np.arange(n) / SR)) * env(n, 0.0005, d)
put(whoosh(0.6), T["sciIn"], 0.2, 0.4); put(click(2600), T["snip"] - 0.2, 0.25); put(click(3400, 0.03), T["snip"], 0.5); put(click(4100, 0.02), T["snip"] + 0.03, 0.35); put(whoosh(0.7, 500, 2500), T["snip"] + 0.1, 0.1, 0.5)
# into the skin: dive whoosh + low boom at each cut-in
for t0 in (T["cutA"], T["cellsA"], T["coll2A"], T["capA"]):
    put(whoosh(0.9, 150, 2200), t0 - 0.5, 0.35); n = int(1.2 * SR); put(np.sin(2 * np.pi * 45 * np.arange(n) / SR) * env(n, 0.01, 0.35), t0, 0.5)
for t0 in (T["inflA"], T["collA"], T["vesA"], T["healA"]): put(whoosh(0.7, 200, 3000), t0 - 0.35, 0.25)
# the clot forming: small wet pops
for k in range(16): t0 = T["cutA"] + 1 + rng.random() * 2.5; n = int(0.05 * SR); put(filt(noise(n), 300, 2000) * env(n, 0.002, 0.015), t0, 0.15, rng.uniform(-0.5, 0.5))
# inflammation: three swelling pulses (squelch) as it reddens
for k in range(3): t0 = T["inflA"] + 0.4 + k * 1.1; n = int(0.6 * SR); put(filt(noise(n), 60, 500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 3, t0, 0.35)
# white cells crawling: bubbly blips; fibroblasts arriving
for k in range(30): t0 = T["cellsA"] + rng.random() * 6; n = int(0.07 * SR); f0 = rng.uniform(500, 1100); put(np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f0 * 1.6, n)) / SR) * env(n, 0.004, 0.03), t0, 0.07, rng.uniform(-0.6, 0.6))
# collagen spun: soft stringy twangs as fibres appear
for k in range(22):
    t0 = T["coll2A"] + rng.random() * (T["vesA"] - T["coll2A"]); n = int(0.35 * SR); f0 = rng.uniform(180, 420); x = np.arange(n) / SR
    put((np.sin(2 * np.pi * f0 * x) + 0.4 * np.sin(2 * np.pi * f0 * 2.01 * x)) * env(n, 0.003, 0.12), t0, 0.05, rng.uniform(-0.5, 0.5))
# yellow fill on the surface: a soft wet swell
put(filt(noise(int(2 * SR)), 80, 900) * np.sin(np.pi * np.linspace(0, 1, int(2 * SR))) ** 2, T["collA"] + 0.2, 0.12)
# vessels branching: wet crackle bursts; then a heartbeat under the new blood flow
for k in range(18): t0 = T["vesA"] + rng.random() * 4; n = int(0.12 * SR); put(filt(noise(n), 400, 3000) * env(n, 0.002, 0.03) * (rng.random(n) > 0.6), t0, 0.25, rng.uniform(-0.5, 0.5))
beat = lambda: np.sin(2 * np.pi * 52 * np.arange(int(0.25 * SR)) / SR) * env(int(0.25 * SR), 0.005, 0.07)
for t0 in np.arange(T["capA"] + 0.3, T["healA"] - 0.2, 60 / 72): put(beat(), t0, 0.55); put(beat(), t0 + 0.28, 0.3)
# healing: a tick for each day on the counter (day 4 → 14 between healA and remA)
for d in range(5, 15): t0 = T["healA"] + (T["remA"] - T["healA"]) * (np.arccos(1 - 2 * (d - 4) / 10) / np.pi); put(click(1800, 0.01), t0, 0.12)
# removal: a snip per stitch (0.2 s apart) and a light pluck as it lifts out
for k in range(10): t0 = T["remA"] + k * 0.2; put(click(3600, 0.015), t0, 0.25); n = int(0.12 * SR); put(np.sin(2 * np.pi * 1300 * np.arange(n) / SR) * env(n, 0.001, 0.03), t0 + 0.12, 0.08)
mix = out / max(1e-6, np.abs(out).max()) * 0.7
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s")
