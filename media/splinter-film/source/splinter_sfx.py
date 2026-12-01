# Splinter sound design → extra.wav. Times copied from story_c.js (const T = {...}): wood scrape + the splinter catching,
# tweezers clicks and the pull, the deep "too far" thud, germ fizz, swelling stretch, white cells blips, pressure pulses,
# the pop through the skin, day ticks, the pluck, and a soft inside-the-body drone for the cutaway shots.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); T_ = np.arange(N) / SR; rng = np.random.default_rng(9)
A = lambda k: L[k]["at"]
T = dict(catchA=1.15, awayA=1.7, upA=2.3, twIn=2.6, twGrab=3.35, twOut=4.6, shalA=A("a1"), shalGrab=A("a1") + 2.6, shalOut=A("a1") + 4.6, deepA=A("l2"), tryA=A("l2") + 2.6, tryGrab=A("l2") + 3.6,
         bactA=A("a2"), swellA=A("l3"), pusA=A("l3") + 3.0, cellsA=A("a3"), pressA=A("l4"), wallA=A("a4"), breakA=A("a4") + 3.6, outA=A("l5"), pluck=A("l5") + 3.4, healA=A("l5") + 4.6, handA=A("a5"), clA=A("cl"), clB=A("cl") + 3.7)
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
def whoosh(dur, lo=300, hi=3000): n = int(dur * SR); x = np.linspace(0, 1, n); return filt(noise(n), lo, hi) * np.sin(np.pi * x) ** 2
def click(f0=3200, d=0.02): n = int(0.06 * SR); x = np.arange(n) / SR; return (np.sin(2 * np.pi * f0 * x) + 0.5 * np.sin(2 * np.pi * f0 * 1.7 * x)) * env(n, 0.0005, d)
def thud(f=60, d=0.25): n = int(0.8 * SR); x = np.arange(n) / SR; return np.sin(2 * np.pi * f * x * (1 - 0.3 * x)) * env(n, 0.003, d)
# shot logic (same as story_c.js): inside shots get a soft body drone
cut = ((T_ > T["shalA"]) & (T_ < T["tryA"])) | ((T_ > T["bactA"]) & (T_ < T["swellA"])) | ((T_ > T["pusA"]) & (T_ < T["breakA"]))
cs = np.convolve(cut.astype(float), np.ones(int(0.3 * SR)) / int(0.3 * SR), "same")
out += (filt(noise(N), 40, 260) * 0.045 + np.sin(2 * np.pi * 48 * T_) * 0.012) * cs
out += filt(noise(N), 300, 3000) * 0.006 * (1 - cs)
for t0 in (T["shalA"], T["bactA"], T["pusA"], T["tryA"], T["swellA"], T["breakA"], T["handA"]): put(whoosh(0.8, 150, 2500), t0 - 0.45, 0.3)
# the wall: finger dragging over rough wood, then the splinter catching (sharp crack + flinch)
n = int(T["catchA"] * SR); put(filt(noise(n), 600, 5000) * (0.4 + 0.6 * (rng.random(n) > 0.7)) * np.linspace(0.3, 1, n), 0.0, 0.08)
put(filt(noise(int(0.12 * SR)), 1500, 9000) * env(int(0.12 * SR), 0.001, 0.02), T["catchA"], 0.5); put(thud(110, 0.12), T["catchA"], 0.4); put(whoosh(0.5, 400, 3000), T["awayA"], 0.2)
# tweezers: in, click shut, the pull (wood sliding out of skin), out
for (a, g, o) in ((T["twIn"], T["twGrab"], T["twOut"]), (T["shalA"] + 1, T["shalGrab"], T["shalOut"])):
    put(whoosh(0.6, 500, 4000), a, 0.15, 0.3); put(click(3800, 0.015), g, 0.45); n = int((o - g) * SR); put(filt(noise(n), 800, 4000) * np.sin(np.pi * np.linspace(0, 1, n)) * 0.6, g + 0.1, 0.18)
# too deep: tweezers clack on the skin and slip
put(whoosh(0.6, 500, 4000), T["tryA"], 0.15); put(click(3000, 0.02), T["tryGrab"], 0.45); put(click(3400, 0.01), T["tryGrab"] + 0.12, 0.3); put(filt(noise(int(0.25 * SR)), 1000, 6000) * env(int(0.25 * SR), 0.005, 0.06), T["tryGrab"] + 0.05, 0.15)
put(thud(55, 0.4), T["deepA"] + 1.5, 0.45)                              # the splinter sinks deep
# germs: a fizz that grows
n = int((T["swellA"] - T["bactA"]) * SR); put(filt(noise(n), 3000, 9000) * (rng.random(n) > 0.92) * np.linspace(0, 1, n), T["bactA"], 0.12)
# swelling: a slow skin-stretch creak, rising
n = int(3.2 * SR); x = np.arange(n) / SR; put(np.sin(2 * np.pi * np.cumsum(90 + 60 * x / x[-1]) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * x)) * np.sin(np.pi * x / x[-1]), T["swellA"] + 0.3, 0.08)
put(filt(noise(n), 50, 400) * np.sin(np.pi * x / x[-1]), T["swellA"] + 0.3, 0.2)
# white cells: blips as they arrive and engulf germs
for k in range(40): t0 = T["pusA"] + rng.random() * (T["pressA"] - T["pusA"]); m = int(0.07 * SR); f0 = rng.uniform(450, 1000); put(np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f0 * 1.5, m)) / SR) * env(m, 0.004, 0.03), t0, 0.06, rng.uniform(-0.6, 0.6))
# pressure: deep pulses with the arrows, then the wall tightening
for t0 in np.arange(T["pressA"] + 0.4, T["breakA"], 1 / 0.95): put(thud(48, 0.3), t0, 0.5); put(filt(noise(int(0.3 * SR)), 60, 300) * env(int(0.3 * SR), 0.01, 0.1), t0, 0.2)
# breaking through the skin: a wet pop
put(filt(noise(int(0.15 * SR)), 300, 2500) * env(int(0.15 * SR), 0.002, 0.03), T["breakA"] - 0.2, 0.5); put(click(1200, 0.03), T["breakA"] - 0.2, 0.3)
# days passing: a tick for each day (2 → 9)
for d in range(3, 10): put(click(1800, 0.01), T["outA"] + (T["healA"] + 1 - T["outA"]) * (d - 2) / 7, 0.12)
# the pluck
put(whoosh(0.6, 500, 4000), T["pluck"] - 1.2, 0.15); put(click(3800, 0.015), T["pluck"], 0.45); put(filt(noise(int(0.3 * SR)), 1000, 5000) * env(int(0.3 * SR), 0.005, 0.08), T["pluck"] + 0.1, 0.2)
# the soft ending: whooshes into the two closing shots, then a warm, slow pad (A major) that swells and dies away with the fade
for t0 in (T["clA"], T["clB"]): put(whoosh(1.2, 120, 1800), t0 - 0.6, 0.22)
n = N - int(T["clA"] * SR); x = np.arange(n) / SR; envp = np.clip(x / 2.5, 0, 1) * np.clip((n / SR - x) / 4.0, 0, 1) ** 1.5
pad = sum(np.sin(2 * np.pi * f * x + ph) for f, ph in ((110, 0), (164.8, 1), (220, 2), (277.2, 3), (329.6, 4))) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.25 * x))
put(filt(pad, None, 1500) * envp, T["clA"], 0.035)
mix = out / max(1e-6, np.abs(out).max()) * 0.7
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s")
