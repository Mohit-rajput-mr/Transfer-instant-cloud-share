# Engine sound for the film: one low thump each time a cylinder fires (a 4-cylinder fires every 180° of crank, so the
# rhythm follows the picture exactly, from theta.json), only while the engine is running and burning. Mixed into score.wav.
import json, wave
import numpy as np
SR = 48000
TH = json.load(open("theta.json")); dt, th = TH["dt"], np.array(TH["th"])
L = {l["key"]: l for l in json.load(open("vo/lines.json"))["lines"]}
at = lambda k: L[k]["at"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
w = wave.open("score.wav"); n = w.getnframes(); mix = np.frombuffer(w.readframes(n), dtype=np.int16).reshape(-1, 2).astype(float) / 32768; w.close()
N = len(mix); eng = np.zeros(N); rng = np.random.default_rng(4)
def thump(f0=55, dur=0.16, g=1.0):
    m = int(dur * SR); t = np.arange(m) / SR
    s = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.2 * np.exp(-t * 40))) / SR) * np.exp(-t * 22)
    nz = rng.standard_normal(m); nz = np.convolve(nz, np.ones(24) / 24, "same") * np.exp(-t * 45)
    return (s * 0.8 + nz * 0.5) * g
def put(sig, t0, g=1.0):
    i = int(t0 * SR)
    if i < 0 or i >= N: return
    s = sig[: N - i]; eng[i:i + len(s)] += s * g
# running sections (no firing during the can/piston/crank teaching, the stroke demo has its own bang, the starter cranks silently first)
def running(t):
    if t < at("can"): return 1.0
    if at("four") <= t < at("orbi"):
        if at("start") <= t < fr("start", 0.5): return 0.0
        return 0.55
    return 0.0
for j in range(1, len(th)):
    a, b = th[j - 1] / 180, th[j] / 180
    if np.floor(b) > np.floor(a):
        t = j * dt; g = running(t)
        if g > 0:
            rate = (th[j] - th[j - 1]) / dt / 180  # firings per second
            put(thump(48 + min(rate, 40) * 1.2, 0.14 if rate < 20 else 0.08), t, g * (0.6 if rate > 25 else 1.0))
# the can's bang and the stroke-demo power stroke
def boom(g=1.0):
    m = int(1.2 * SR); t = np.arange(m) / SR; nz = rng.standard_normal(m)
    lo = np.convolve(nz, np.ones(60) / 60, "same")
    return (lo * 3 * np.exp(-t * 5) + np.sin(2 * np.pi * 42 * t) * np.exp(-t * 6)) * g
put(boom(1.0), fr("can", 0.36)); put(boom(0.7), at("s3") + 0.05)
tt = fr("piston", 0.3)
while tt < at("crank") - 0.2: put(thump(50, 0.3, 1.4), tt); tt += 1.6
# starter whirr
m = int((fr("start", 0.62) - fr("start", 0.3)) * SR); t = np.arange(m) / SR
put(np.sin(2 * np.pi * (120 * t + 30 * t * t)) * 0.25 * np.clip(t / 0.1, 0, 1) * np.clip((t[-1] - t) / 0.1, 0, 1) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * t)), fr("start", 0.3))
eng = np.tanh(eng * 0.9) * 0.45
# duck under the voice a little (the voice is already in mix; use mix level as a guide)
lvl = np.convolve(np.abs(mix[:, 0]), np.ones(4800) / 4800, "same"); duck = 1 - 0.4 * np.clip(lvl * 8, 0, 1)
mix[:, 0] += eng * duck; mix[:, 1] += eng * duck
mix *= 0.89 / np.max(np.abs(mix))
w = wave.open("score.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
print("engine sound mixed")
