# THE KING AND THE HEN — soundtrack synthesised from scratch (no samples, no reference audio).
# Dark D-minor court strings + harp, our own synthetic hen sounds, feather rips timed to story.js plucks.
# Run: python3 trauma_score.py  (LINES=vo/est.json for a draft)
import json, os, wave
import numpy as np
from scipy.signal import oaconvolve, resample_poly, butter, sosfilt

SR = 48000
D = json.load(open(os.environ.get("LINES", "vo/lines.json"))); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); T = np.arange(N, dtype=np.float32) / SR
rng = np.random.default_rng(11)
A = lambda k: L[k]["at"]; E = lambda k: L[k]["at"] + L[k]["dur"]; F = lambda k, a: L[k]["at"] + L[k]["dur"] * a
music = np.zeros((2, N), np.float32); sfx = np.zeros((2, N), np.float32); verb = np.zeros((2, N), np.float32)


def place(buf, sig, t0, g=1.0, pan=0.0, send=0.0):
    i0 = int(round(t0 * SR))
    if i0 >= N or i0 + len(sig) <= 0 or g == 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0].astype(np.float32) * g
    lg, rg = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    buf[0, j0:j0 + len(s)] += s * lg; buf[1, j0:j0 + len(s)] += s * rg
    if send: verb[0, j0:j0 + len(s)] += s * lg * send; verb[1, j0:j0 + len(s)] += s * rg * send


def bp(x, lo=None, hi=None, order=2):
    if lo and hi: sos = butter(order, [lo, hi], "bandpass", fs=SR, output="sos")
    elif hi: sos = butter(order, hi, "lowpass", fs=SR, output="sos")
    else: sos = butter(order, lo, "highpass", fs=SR, output="sos")
    return sosfilt(sos, x)


def tt(d): return np.arange(int(d * SR)) / SR
def noise(n): return rng.standard_normal(n)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)



# ---------------------------------------------------------------- instruments (dark court: low strings, harp, timpani)
def saw(f, n):
    ph = np.cumsum(np.full(n, f / SR)); return 2 * (ph % 1) - 1
def strings(ms, d, g=0.1):
    n = int(d * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for m in ms:
        for det in (-0.12, 0, 0.11): x += saw(hz(m + det) * (1 + 0.003 * np.sin(2 * np.pi * 5.2 * t)), n)
    x = bp(x, 60, 1400, 2); e = np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.2)
    return x * e * g / len(ms)
def harp(m, d=2.0, g=0.18):
    n = int(d * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * hz(m) * k * t) * np.exp(-t * (2.5 + k * 1.5)) / k for k in (1, 2, 3, 4))
    return x * np.minimum(1, t / 0.003) * g
def timp(m=38, g=0.5, d=1.6):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * hz(m) * t * (1 + 0.05 * np.exp(-t * 8))) * np.exp(-t * 2.5) + bp(noise(n), 80, 600) * np.exp(-t * 25) * 0.4) * g
def heart(g=0.45):
    n = int(0.35 * SR); t = np.arange(n) / SR; b = np.sin(2 * np.pi * 52 * t) * np.exp(-t * 18)
    out = np.zeros(int(0.6 * SR)); out[:n] += b; out[int(0.22 * SR):int(0.22 * SR) + n] += b * 0.7; return out * g
def rip(g=0.3):   # a feather torn out: short bright noise tear
    n = int(0.12 * SR); t = np.arange(n) / SR
    return bp(noise(n), 1500, 9000) * np.exp(-t * 40) * (1 + 0.6 * np.sin(2 * np.pi * 90 * t)) * g
def squawk(d=0.5, g=0.35, f0=900):   # our own synthetic hen cry: FM chirp with formant
    n = int(d * SR); t = np.arange(n) / SR
    f = f0 * (1 + 0.5 * np.sin(np.pi * t / d)) * (1 + 0.04 * np.sin(2 * np.pi * 31 * t))
    ph = np.cumsum(f / SR) * 2 * np.pi; x = np.sin(ph + 2.2 * np.sin(ph * 2)) + 0.3 * noise(n)
    return bp(x, 500, 4500) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.5 * g
def cluck(g=0.2):
    n = int(0.09 * SR); t = np.arange(n) / SR; return bp(np.sin(2 * np.pi * 420 * t * (1 - t * 2)) + 0.3 * noise(n), 250, 2500) * np.exp(-t * 35) * g
def flap(d=0.25, g=0.2):
    n = int(d * SR); t = np.arange(n) / SR; return bp(noise(n), 200, 2500) * np.abs(np.sin(2 * np.pi * 9 * t)) * g
def tick(g=0.15, f=3200):
    n = int(0.04 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * f * t) * np.exp(-t * 120) * g
def step(g=0.3):
    n = int(0.18 * SR); t = np.arange(n) / SR; return (bp(noise(n), 80, 900) * np.exp(-t * 30) + np.sin(2 * np.pi * 70 * t) * np.exp(-t * 25)) * g
def thud(g=0.5):
    n = int(0.5 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 60 * t * (1 + np.exp(-t * 20))) * np.exp(-t * 9) + bp(noise(n), 100, 1500) * np.exp(-t * 30) * 0.5) * g
def whoosh(d=0.6, g=0.15):
    n = int(d * SR); t = np.arange(n) / SR; return bp(noise(n), 300, 3000) * np.sin(np.pi * t / d) ** 2 * g
def boom(g=0.6):
    n = int(3 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 42 * t) * np.exp(-t * 1.4) + bp(noise(n), 40, 400) * np.exp(-t * 3) * 0.6) * g
def coin(g=0.2):
    n = int(0.8 * SR); t = np.arange(n) / SR; return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in ((2600, 6), (3900, 8), (5300, 11))) * g
def ok(k): return k in L

# ---------------------------------------------------------------- music: D minor, sections follow the story
Dm = [[38, 50, 53, 57], [34, 46, 50, 53], [36, 48, 52, 55], [33, 45, 49, 52]]   # Dm Bb C A
bar = 4.0; t0 = 0.0; i = 0
while t0 < DUR - 1:
    ch = Dm[i % 4]; tense = ok("a2") and A("a2") <= t0 < A("a7") + 1
    soft = ok("a11") and A("a11") <= t0 < A("a17")
    modern = ok("b2") and A("b2") <= t0 < (A("b7") if ok("b7") else DUR)
    place(music, strings(ch, bar + 1.2, 0.10 if not tense else 0.14), t0, send=0.4)
    arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12]
    step_ = 0.5 if not tense else 0.25
    for j in range(int(bar / step_)):
        if soft or modern or j % (1 if tense else 2) == 0:
            place(music, harp(arp[j % 4] + (12 if soft else 0), 1.5, 0.12 if not tense else 0.07), t0 + j * step_, pan=0.3 * np.sin(j), send=0.5)
    if tense or modern: place(music, timp(ch[0], 0.35), t0, send=0.3)
    t0 += bar; i += 1

# ---------------------------------------------------------------- sound design
NPL = 46
if ok("a2") and ok("a7"):
    s_, e_ = A("a2") + 0.6, A("a7") + L["a7"]["dur"] * 0.45
    for j in range(NPL):
        tj = s_ + (e_ - s_) * (j / (NPL - 1)) ** 0.85
        place(sfx, rip(0.22 + 0.1 * rng.random()), tj, pan=0.3, send=0.2)
        if j % 3 == 0: place(sfx, cluck(0.15), tj + 0.05, pan=-0.2)
    t_ = A("a2")
    while t_ < e_: place(sfx, heart(0.35), t_); t_ += 0.85 - 0.3 * min(1, (t_ - A("a2")) / (e_ - A("a2")))
if ok("a1"):
    for k in range(6): place(sfx, flap(0.25, 0.18), A("a1") + 0.2 + k * 0.3)
    place(sfx, squawk(0.6, 0.25, 850), A("a1") + 0.4, send=0.4)
if ok("a3"):
    place(sfx, squawk(1.2, 0.5, 1000), A("a3") - 0.05, send=0.6); place(sfx, squawk(0.7, 0.35, 1150), A("a3") + 1.1, send=0.6)
if ok("a4"):
    for k in range(int(L["a4"]["dur"] / 0.22)): place(sfx, flap(0.22, 0.28), A("a4") + k * 0.22, pan=np.sin(k))
    place(sfx, squawk(0.5, 0.3, 950), A("a4") + 0.3, send=0.5)
if ok("a5"):
    for k in range(int(L["a5"]["dur"] / 0.3)): place(sfx, flap(0.25, 0.18), A("a5") + k * 0.3)
if ok("a6"): place(sfx, whoosh(1.5, 0.06), A("a6"))
if ok("a7"):
    rel = A("a7") + L["a7"]["dur"] * 0.5
    place(sfx, whoosh(0.45, 0.2), rel); place(sfx, thud(0.6), rel + 0.45, send=0.5); place(sfx, squawk(0.3, 0.25, 800), rel + 0.5)
if ok("a8"):
    for k in range(6): place(sfx, cluck(0.07), A("a8") + 0.3 + k * 0.5)
if ok("a10"): place(sfx, harp(86, 2.5, 0.15), F("a10", 0.6), send=0.8)
if ok("a11"):
    tk = A("a11") + L["a11"]["dur"] * 0.55
    for k in range(9):
        r = rng.random() * 0.35; fall = np.sqrt(2 * 1000 / 2600)
        for b in range(3): place(sfx, tick(0.12 * 0.5 ** b, 2600 + 400 * rng.random()), tk + r + fall + b * 0.12)
if ok("a13"):
    w = L["a13"]["dur"] * 0.45
    for k in range(4): place(sfx, cluck(0.12), A("a13") + k * w / 4)
    for k in range(9): place(sfx, tick(0.18, 1800), A("a13") + w + k * L["a13"]["dur"] * 0.5 / 9)
for key in ("a14", "a15"):
    if ok(key):
        for k in range(int(L[key]["dur"] / 0.55)): place(sfx, step(0.25), A(key) + k * 0.55, pan=-0.2)
if ok("a14"):
    for k in range(4): place(sfx, tick(0.1, 2800), A("a14") + L["a14"]["dur"] * 0.45 + k * 0.25 + 0.35)
if ok("a16"):
    for k in range(int(L["a16"]["dur"] * 0.55 / 0.55)): place(sfx, step(0.2), A("a16") + k * 0.55)
    for k in range(3): place(sfx, cluck(0.08), F("a16", 0.7) + k * 0.4)
if ok("b1"): place(sfx, boom(0.7), F("b1", 0.35), send=0.6)
if ok("b2"):
    for f in (0.38, 0.58, 0.8): place(sfx, whoosh(0.4, 0.2), F("b2", f)); place(sfx, thud(0.25), F("b2", f) + 0.45)
if ok("b3"): place(sfx, coin(0.25), F("b3", 0.35) + 0.6, send=0.5)
if ok("b6"):
    for f in (0, 1 / 3, 2 / 3): place(sfx, whoosh(0.3, 0.15), F("b6", f) - 0.15)
if ok("b7"): place(sfx, boom(0.4), F("b7", 0.45), send=0.7)
if ok("end"): place(sfx, harp(74, 3, 0.2), A("end") + 0.1, send=0.8); place(sfx, timp(38, 0.4), A("end") + 1.0)

# ---------------------------------------------------------------- voice
vo = np.zeros(N, np.float32)
for ln in D["lines"]:
    fn = f"vo/{ln['key']}.wav"
    if not os.path.exists(fn): continue
    w = wave.open(fn); sr = w.getframerate(); ch_ = w.getnchannels()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if ch_ == 2: x = x.reshape(-1, 2).mean(1)
    if sr != SR: g_ = np.gcd(sr, SR); x = resample_poly(x, SR // g_, sr // g_).astype(np.float32)
    voiced = x[np.abs(x) > 0.01]; x = x / max(1e-4, float(np.sqrt(np.mean(voiced ** 2))) if len(voiced) else 1.0) * 0.16
    i0 = int(ln["at"] * SR); n_ = min(len(x), N - i0); vo[i0:i0 + n_] += x[:n_]
vo = bp(vo, 70, None, 2).astype(np.float32)
vo = np.tanh(vo * 2.2) / 2.2
verb[0] += vo * 0.04; verb[1] += vo * 0.04

# ---------------------------------------------------------------- room reverb (stereo, 1.8 s)
ln_ = int(1.8 * SR); ti = np.arange(ln_) / SR
ir = [bp(noise(ln_), 200, 8000) * np.exp(-ti * 3.2) * (1 - np.exp(-ti * 300)) for _ in range(2)]
ir = [x / np.sqrt((x ** 2).sum()) * 0.5 for x in ir]
wet = np.stack([oaconvolve(verb[c], ir[c])[:N] for c in range(2)]).astype(np.float32)

# ---------------------------------------------------------------- mix: duck music under the voice
pres = (np.abs(vo) > 0.015).astype(np.float32)
k_ = int(0.3 * SR); pres = np.convolve(pres, np.ones(k_, np.float32) / k_, "same"); pres = np.clip(pres * 4, 0, 1)
k_ = int(0.25 * SR); pres = np.convolve(pres, np.ones(k_, np.float32) / k_, "same")
music = bp(music, 40, None, 2).astype(np.float32)
music *= 1 - 0.55 * pres; sfx *= 1 - 0.3 * pres; wet *= 1 - 0.4 * pres
mix = music * 0.3 + sfx * 0.8 + wet * 0.4
mix[0] += vo; mix[1] += vo
fade = np.clip(T / 0.3, 0, 1) * np.clip((DUR - T) / 1.5, 0, 1)
mix = np.tanh(mix * fade * 1.2) / np.tanh(1.2)
mix *= 0.89 / np.max(np.abs(mix))
with wave.open("score.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix.T, -1, 1) * 32767).astype("<i2").tobytes())
rms = lambda x: round(float(np.sqrt(np.mean(x ** 2))), 4)
print("score.wav", round(DUR, 1), "s  rms mix", rms(mix), "vo", rms(vo), "music", rms(music), "sfx", rms(sfx))
# the farm reads score.m4a (score.wav itself is too big for git at this length)
os.system("ffmpeg -y -loglevel error -i score.wav -c:a aac -b:a 320k score.m4a")
