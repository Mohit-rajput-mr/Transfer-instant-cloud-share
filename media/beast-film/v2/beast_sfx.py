# The President's car, sound design → extra.wav (48 kHz stereo), all synthesized here (no samples, no reference audio).
# Times come from ev_story.json (the picture's own EV numbers, dumped by evdump.cjs) and the same fr()/at() formulas
# story.js uses, so every sound lands on its frame.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
EV = json.load(open("ev_story.json"))
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
N = int(DUR * SR); T = np.arange(N) / SR; rng = np.random.default_rng(9)
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def put(sig, t, g=1.0, pan=0.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N or j <= 0: return
    if i < 0: sig = sig[-i:]; i = 0
    s = sig[: j - i]; out[0, i:j] += s * g * (1 - max(pan, 0)); out[1, i:j] += s * g * (1 + min(pan, 0))
def env(n, a, d): x = np.arange(n) / SR; return np.minimum(1, x / max(a, 1e-4)) * np.exp(-x / d)
def noise(n): return rng.standard_normal(n)
def tone(f, n): return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, (n,))) / SR)
def seg(a, b, fi=0.3, fo=0.3): return np.clip((T - a) / fi, 0, 1) * np.clip((b - T) / fo, 0, 1)
n_ = lambda s: int(s * SR)

# ---- sound kit
def gunshot(dist=1.0):     # muzzle crack + body + a street echo tail
    n = n_(1.4); x = np.arange(n) / SR
    crack = filt(noise(n), 900, 9000) * env(n, 0.0003, 0.006)
    body = filt(noise(n), 60, 1200) * env(n, 0.001, 0.05) + tone(90 * np.exp(-x * 8) + 40, n) * env(n, 0.001, 0.08) * 0.8
    s = crack * (1.2 / dist) + body
    for d, g in ((0.11, 0.35), (0.23, 0.2), (0.41, 0.1)): k = n_(d); s[k:] += filt(s[:-k], 100, 3000) * g
    return s
def whizz(d=0.35):         # a round passing, slowed
    n = n_(d); x = np.linspace(0, 1, n); return filt(noise(n), 1500, 7000) * np.sin(np.pi * x) ** 3
def glass_crack():
    n = n_(1.2); s = filt(noise(n), 2500, 12000) * env(n, 0.0005, 0.02) * 1.4
    for k in range(40):   # tinkling shards
        t0 = rng.random() * 0.9; m = n_(0.05); f0 = rng.uniform(3000, 7500); i = n_(t0)
        s[i:i + m] += tone(f0, m) * env(m, 0.0005, 0.012) * rng.uniform(0.1, 0.3)
    return s
def clunk(f0, d=0.15, bright=3000):
    n = n_(0.6); x = np.arange(n) / SR
    return tone(f0, n) * env(n, 0.001, d) + 0.5 * tone(f0 * 2.76, n) * env(n, 0.001, d * 0.5) + filt(noise(n), 200, bright) * env(n, 0.001, 0.012)
def metal_slam(f0=110):
    n = n_(1.6); x = np.arange(n) / SR
    ring = sum(tone(f0 * r, n) * env(n, 0.001, dd) * g for r, dd, g in ((1, 0.5, 1), (2.37, 0.3, 0.5), (4.1, 0.15, 0.3), (6.8, 0.08, 0.2)))
    return ring * 0.6 + filt(noise(n), 80, 2500) * env(n, 0.001, 0.04) * 1.2 + tone(48, n) * env(n, 0.003, 0.12)
def ping(): return clunk(2300, 0.25, 6000) * 0.8
def boom(size=1.0):
    n = n_(4.0); x = np.arange(n) / SR
    low = filt(noise(n), 20, 180) * env(n, 0.005, 0.9 * size) * 2.2 + tone(38 * np.exp(-x * 0.6), n) * env(n, 0.003, 0.7) * 1.6
    mid = filt(noise(n), 200, 4000) * env(n, 0.002, 0.25)
    return low + mid
def hiss(n, lo=1500, hi=9000): return filt(noise(n), lo, hi)
def motor(d, f0=220):      # power-window motor whine
    n = n_(d); x = np.linspace(0, 1, n)
    return (tone(f0 * (1 + 0.08 * x), n) * 0.4 + tone(f0 * 2 * (1 + 0.08 * x), n) * 0.2 + filt(noise(n), 300, 2000) * 0.3) * np.sin(np.pi * x) ** 0.3
def engine(a, b, rpm0=900, rpm1=1400, g=0.25, pan=0.0):   # V8 rumble: firing pulses + intake noise
    n = n_(b - a); x = np.linspace(0, 1, n); f = (rpm0 + (rpm1 - rpm0) * x) / 60 * 4
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.35 + tone(f / 2, n) * 0.5
    s = filt(s, 30, 380) + filt(noise(n), 60, 600) * 0.25
    put(s * np.clip(x * 6, 0, 1) * np.clip((1 - x) * 6, 0, 1), a, g, pan)
def beep(f=2100, d=0.09): n = n_(d); return tone(f, n) * env(n, 0.002, d * 0.8)
def pop(): n = n_(0.5); x = np.arange(n) / SR; return filt(noise(n), 100, 3000) * env(n, 0.001, 0.03) + tone(140 * np.exp(-x * 20) + 60, n) * env(n, 0.001, 0.06)

# ---- bed: London street air (distant traffic), off on the studio stage (jet beat)
street = filt(noise(N), 40, 900) * 0.018 + filt(noise(N), 1500, 6000) * 0.004
studio = seg(at("jet") - 0.25, at("tyres") - 0.25, 0.15, 0.15)
out += street * (1 - studio) + filt(noise(N), 30, 200) * 0.01 * studio

# ---- HOOK: window motor, a shot, the round hits and goes through the glass
put(motor(1.0), EV["rollUp"] - 0.1, 0.18, -0.3)
put(gunshot(1.6), fr("hook", 0.64), 0.55, -0.5); put(whizz(0.5), EV["hookShot"] - 0.45, 0.25, -0.3)
put(glass_crack(), EV["hookShot"], 0.6, 0.1)
# ---- GLASS: every layer lands (glass rings higher, plastic is dull)
for i, t0 in enumerate(EV["layers"]):
    put(clunk(1500, 0.08, 7000) if i % 2 == 0 else clunk(420, 0.05, 1500), t0, 0.35, 0.15)
# ---- CATCH: shot and crack outside; slowed crunch through the layers, caught with a thump
put(gunshot(1.6), at("catch") - 0.05, 0.5, -0.5); put(glass_crack(), EV["catchHit"], 0.45)
n = n_(EV["catchStop"] - EV["catchIn"]); x = np.linspace(0, 1, n)
put(filt(noise(n), 80, 1400) * (1 - x) ** 0.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * x)) + tone(70 * (1 - 0.5 * x), n) * 0.4, EV["catchIn"], 0.4)
put(clunk(95, 0.3, 800), EV["catchStop"], 0.6)
# ---- DOOR: three shots straight through thin metal
for t0 in EV["doorShots"]: put(gunshot(1.4), t0 - 0.25, 0.45, -0.4); put(ping(), t0, 0.4, 0.1)
# ---- ARMOR: heavy plates slam home; the heavy door swings open
for i, t0 in enumerate(EV["plates"]): put(metal_slam([120, 150, 90][i]), t0, 0.55)
n = n_(1.1); put(filt(noise(n), 100, 700) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, EV["doorOpen"] - 0.2, 0.25); put(clunk(70, 0.25, 600), EV["doorOpen"] - 0.25, 0.5)
# ---- TYRES: two shots, the tyre bursts and hisses down
for i, t0 in enumerate(EV["tyreShots"]): put(gunshot(1.5), t0 - 0.2, 0.45, -0.5); put(pop(), t0, 0.6 - 0.2 * i)
n = n_(1.6); put(hiss(n, 800, 7000) * env(n, 0.01, 0.6), EV["tyreShots"][0] + 0.02, 0.22)
# ---- RUN-FLAT: the ring clanks in; the rubber squashes; driving on it
put(metal_slam(260), EV["ringIn"], 0.35)
n = n_(0.8); put(filt(noise(n), 60, 500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, EV["flatRun"], 0.35)
engine(EV["driveOn"], end("runflat") + 0.3, 800, 1500, 0.3)
n = n_(end("runflat") - EV["driveOn"]); put(filt(noise(n), 300, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * 3 * np.arange(n) / SR)) ** 2 * 0.5, EV["driveOn"], 0.12)
# ---- BOMB: an engine approaching; the case's light beeps (each blink, same as the picture: (t*3) % 1 < 0.5)
engine(at("bomb") - 0.25, EV["bombBoom"] - 0.3, 900, 700, 0.3, -0.2)
for k in range(int((at("bomb") - 0.25) * 3) + 1, int((EV["bombBoom"]) * 3) + 1): put(beep(), k / 3, 0.07, 0.2)
# ---- PLATE: the plate slides in, the bolts run home; the blast, deflected
n = n_(1.0); put(filt(noise(n), 200, 2000) * np.sin(np.pi * np.linspace(0, 1, n)), EV["plateUp"], 0.25); put(metal_slam(70), EV["plateUp"] + 1.0, 0.45)
for i in range(24): put(clunk(900 + 60 * (i % 5), 0.03, 5000), EV["plateUp"] + 0.9 + 0.7 * (i + 0.5) / 24, 0.15, (i % 2) * 0.4 - 0.2)
put(boom(1.2), EV["bombBoom"], 1.0)
for k in range(30): put(clunk(rng.uniform(400, 1400), 0.04, 4000), EV["bombBoom"] + 0.4 + rng.random() * 1.6, 0.12, rng.uniform(-0.7, 0.7))
# ---- GAS / SEAL: the gas hisses in; the cabin seals; its own air flows
n = n_(end("gas") - at("gas") + 2.5); put(hiss(n, 400, 4000) * np.clip(np.linspace(0, 3, n), 0, 1), at("gas") - 0.3, 0.09)
put(clunk(80, 0.2, 500), EV["sealClose"], 0.5); n = n_(0.6); put(hiss(n, 2000, 8000) * env(n, 0.002, 0.15), EV["sealClose"] + 0.05, 0.2)
n = n_(end("seal") - fr("seal", 0.48)); put(hiss(n, 3000, 9000) * 0.6 * (0.7 + 0.3 * np.sin(2 * np.pi * 0.5 * np.arange(n) / SR)), fr("seal", 0.48), 0.06)
# ---- WINDOW: the driver's window motor, three inches; the bag bumps
put(motor(1.0, 200), EV["winDown"] - 0.2, 0.2, -0.2)
n = n_(0.35); put(filt(noise(n), 300, 5000) * env(n, 0.002, 0.08) + filt(noise(n), 60, 300) * env(n, 0.002, 0.05), EV["bagBump"], 0.35)
# ---- WEIGHT: the scales settle and beep
for t0, d in ((EV["w1"], 0.8), (EV["w2"], 1.6)):
    for k in range(10): put(beep(1500 + 40 * k, 0.03), t0 + d * (k / 10) ** 0.6, 0.04)
    put(beep(2400, 0.18), t0 + d, 0.12)
n = n_(1.6); put(filt(noise(n), 40, 300) * np.sin(np.pi * np.linspace(0, 1, n)), EV["w2"], 0.3)
# ---- SINK: springs creak and groan, the floor hits the road and scrapes
n = n_(EV["sinkHit"] - EV["sinkGo"]); x = np.linspace(0, 1, n)
put((tone(180 + 60 * np.sin(2 * np.pi * 2.3 * x), n) * 0.3 + filt(noise(n), 100, 900) * 0.6) * x ** 1.5, EV["sinkGo"], 0.3)
put(metal_slam(60), EV["sinkHit"], 0.8); put(boom(0.3) * 0.5, EV["sinkHit"], 0.5)
n = n_(0.9); put(filt(noise(n), 1500, 7000) * env(n, 0.002, 0.25), EV["sinkHit"], 0.25)
# ---- TRUCK: hydraulic lift, the chassis rolls in, the body comes down onto it
n = n_(1.2); x = np.linspace(0, 1, n); put((tone(120 + 140 * x, n) * 0.35 + filt(noise(n), 200, 1500) * 0.3) * np.sin(np.pi * x) ** 0.5, EV["bodyUp"], 0.25)
engine(EV["bodyUp"] + 0.5, EV["bodyUp"] + 1.9, 700, 600, 0.35, 0.3)
put(metal_slam(55), EV["bodyDown"] + 1.1, 0.6)
# ---- SPOT / TWIN: engines going by; the swap
engine(at("spot") - 0.25, end("spot") + 0.3, 1000, 1300, 0.3, -0.3)
engine(at("twin") - 0.25, end("twin") + 0.3, 1100, 1300, 0.28, -0.25); engine(at("twin") - 0.25, end("twin") + 0.3, 1050, 1250, 0.24, 0.25)
n = n_(1.8); put(filt(noise(n), 150, 2500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, EV["twinSwap"], 0.2)
# ---- EXTRAS: camera blip, tear-gas pops, fridge seal and hum
put(beep(3200, 0.06), EV["nvOn"], 0.12); put(beep(4200, 0.05), EV["nvOn"] + 0.09, 0.1)
for j, t0 in enumerate(EV["gasFire"]):
    for i in range(3): put(pop(), t0 + i * 0.06, 0.45, -0.4 if j == 0 else 0.4)
    n = n_(2.0); put(hiss(n, 600, 5000) * env(n, 0.01, 0.6), t0, 0.12)
n = n_(0.25); put(filt(noise(n), 200, 3000) * env(n, 0.002, 0.05), EV["fridgeOpen"], 0.3)
n = n_(end("extras") + 0.3 - EV["fridgeOpen"]); put(tone(100, n) * 0.3 + tone(200, n) * 0.1, EV["fridgeOpen"], 0.05)
# ---- BEAST: a low swell into the name
n = n_(2.5); x = np.linspace(0, 1, n); put(filt(noise(n), 40, 400) * x ** 2, EV["titleIn"] - 2.5, 0.25); put(boom(0.5) * 0.6, EV["titleIn"], 0.5)

ref = np.percentile(np.abs(out), 99.97) + 1e-6
mix = np.tanh(out / ref * 0.9) * 0.8   # soft limiter: the blast does not push every other sound down
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s")
