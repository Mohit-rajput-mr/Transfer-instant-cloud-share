# BEFORE JOBS EXISTED — the soundtrack, synthesised from scratch (no samples, no reference audio).
# A light, plucky explainer groove (marimba / kalimba / bass / shaker) whose mood follows the story sections:
# bright hook → curious bones → drum-driven hunt → gentle afternoon → firelight night → tense minor "trap" → warm ending.
# Sound design (alarm, pops, whooshes, chimes, snap, tick-tock, crackle, birds) is timed from the same line timings
# story.js uses. The voice ducks the music. Writes score.wav.  Run: python3 ancient_score.py  (LINES=vo/est.json for a draft)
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


# ---------------------------------------------------------------- instruments
def marimba(m, d=0.9, g=0.3):
    t = tt(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.45) + 0.35 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t / 0.06) + 0.12 * np.sin(2 * np.pi * f * 9.9 * t) * np.exp(-t / 0.02)
    return x * np.minimum(1, t / 0.002) * g


def kalimba(m, d=1.6, g=0.25):
    t = tt(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.9) + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.08) + 0.1 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / 0.4)
    return x * np.minimum(1, t / 0.003) * g


def bass(m, d=0.5, g=0.35):
    t = tt(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    return x * np.minimum(1, t / 0.008) * np.exp(-t / (d * 0.6)) * g


def pad(ms, d, g=0.12):
    t = tt(d); x = np.zeros_like(t)
    for m in ms:
        for det in (-0.12, 0.12):
            f = hz(m + det); ph = rng.random() * 6.28
            x += sum(np.sin(2 * np.pi * f * h * t + ph) / h for h in (1, 2, 3, 4))
    x = bp(x, None, 1800)
    e = np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 0.8)
    return x * e * g / len(ms)


def kick(g=0.5):
    t = tt(0.35); f = 120 * np.exp(-t * 18) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12) * g


def shaker(g=0.08):
    n = int(0.09 * SR); return bp(noise(n), 5000, 12000) * env(n, 0.01, 0.025) * g


def tom(m=45, g=0.4):
    t = tt(0.5); f = hz(m) * (1 + 0.6 * np.exp(-t * 30))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18) + 0.2 * bp(noise(len(t)), 200, 2000) * np.exp(-t / 0.03)) * g


def clap(g=0.25):
    n = int(0.25 * SR); x = bp(noise(n), 900, 5000)
    e = sum(env(n, 0.001, 0.008) * (np.arange(n) >= int(k * 0.011 * SR)) for k in range(3)) + env(n, 0.001, 0.08)
    return x * e * g


# ---------------------------------------------------------------- sections & moods
SEC = [("a1", "hook"), ("b1", "bones"), ("c1", "day"), ("d1", "hunt"), ("e1", "count"), ("f1", "afternoon"), ("g2", "net"),
       ("h1", "night"), ("i1", "sleep"), ("j2", "day"), ("j3", "trap"), ("k1", "deal"), ("l1", "you"), ("l7", "warm"), ("end", "outro")]
SEC = [(A(k), m) for k, m in SEC if k in L]
def mood(t):
    m = SEC[0][1]
    for a, s in SEC:
        if t >= a - 0.25: m = s
    return m

MAJ = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62]]       # C  Am  F  G
CUR = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]]       # Am F  C  G (curious)
MIN = [[45, 57, 60, 64], [38, 57, 62, 65], [40, 56, 59, 64], [45, 57, 60, 64]]       # Am Dm E  Am (trap)
NIGHT = [[41, 57, 60, 64], [36, 55, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62]]     # Fmaj7 C F G
CFG = {  # chords, bpm, layers
    "hook": (MAJ, 104, "mar bass kick shk clap"), "bones": (CUR, 96, "mar bass shk"), "day": (MAJ, 104, "mar bass kick shk"),
    "hunt": (CUR, 112, "mar bass tom shk kick"), "count": (MAJ, 104, "mar bass kick shk clap"), "afternoon": (MAJ, 88, "kal bass pad"),
    "net": (MAJ, 96, "kal mar bass shk"), "night": (NIGHT, 72, "kal pad"), "sleep": (NIGHT, 60, "pad"),
    "trap": (MIN, 96, "mar bass tick pad"), "deal": (MIN, 84, "bass pad tick"), "you": (MAJ, 100, "mar bass kick shk"),
    "warm": (MAJ, 92, "kal mar bass pad"), "outro": (MAJ, 104, "mar bass kick shk clap"),
}
ARP = [0, 2, 1, 3, 2, 1, 3, 2]   # index into chord tones (1..3) per 8th

t = 0.0; bar = 0
while t < DUR - 0.5:
    md = mood(t); ch, bpm, lay = CFG[md]; b8 = 30 / bpm; c = ch[(bar // 2) % 4]
    lay = lay.split()
    intro = t < A("a2") - 0.2 if "a2" in L else False
    for i in range(8):
        tn = t + i * b8
        if tn >= DUR: break
        if "mar" in lay and not intro: place(music, marimba(c[1 + ARP[i] % 3] + (12 if i % 4 == 3 else 0), g=0.20), tn, pan=0.3 * np.sin(i), send=0.2)
        if "kal" in lay and i % 2 == 0: place(music, kalimba(c[1 + (i // 2) % 3] + 12, g=0.16), tn, pan=-0.3 + 0.2 * (i % 3), send=0.4)
        if "shk" in lay and not intro: place(music, shaker(0.06 if i % 2 else 0.035), tn, pan=0.4)
        if "tick" in lay: place(music, marimba(96 if i % 2 == 0 else 91, 0.08, 0.08), tn, pan=0.5 if i % 2 else -0.5)
        if "kick" in lay and i in (0, 4) and not intro: place(music, kick(0.45), tn)
        if "clap" in lay and i in (2, 6) and not intro: place(music, clap(0.16), tn, send=0.2)
        if "tom" in lay and i in (0, 3, 5, 6): place(music, tom(45 if i < 5 else 50, 0.3), tn, pan=-0.2 + 0.1 * i, send=0.15)
    if "bass" in lay and not intro:
        for i, s in enumerate((0, 3, 4, 6)): place(music, bass(c[0] - 12 + (12 if i == 2 else 0), b8 * 2, 0.32), t + s * b8)
    if "pad" in lay: place(music, pad(c, 8 * b8 + 0.6, 0.10 if md != "sleep" else 0.13), t, send=0.5)
    t += 8 * b8; bar += 1

# ---------------------------------------------------------------- sound design
def whoosh(d=0.5, g=0.12, up=True):
    n = int(d * SR); t_ = np.arange(n) / SR; x = noise(n)
    sw = (t_ / d) if up else (1 - t_ / d)
    out = np.zeros(n)
    for k in range(0, n, 2048):
        f = 400 + 3000 * sw[k]; seg = x[k:k + 2048 + 512]
        out[k:k + 2048] = bp(seg, f * 0.6, min(f * 1.6, 20000))[:len(out[k:k + 2048])]
    return out * np.sin(np.pi * t_ / d) ** 2 * g


def pop(g=0.18, f0=700):
    t_ = tt(0.12); f = f0 * (1 + 2 * np.exp(-t_ * 60))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t_ / 0.03) * g


def chime(ms, g=0.18):
    out = np.zeros(int(2.2 * SR))
    for k, m in enumerate(ms):
        s = kalimba(m, 2.0, g); i = int(k * 0.07 * SR); out[i:i + len(s)] += s[: len(out) - i]
    return out


def beep(f=2100, d=0.12, g=0.14):
    t_ = tt(d); return np.sign(np.sin(2 * np.pi * f * t_)) * 0.5 * np.minimum(1, (d - t_) / 0.01) * g


def snap(g=0.6):
    n = int(0.6 * SR); fit = lambda x: np.pad(x, (0, max(0, n - len(x))))[:n]
    return (bp(noise(n), 1500, 9000) * env(n, 0.0005, 0.02) + fit(kick(1.0)) * 0.8 + fit(tom(38, 0.6))) * g


def boing(g=0.2):
    t_ = tt(0.6); f = 180 + 120 * np.sin(2 * np.pi * 9 * t_) * np.exp(-t_ * 4)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t_ / 0.25) * g


def thud(g=0.4):
    t_ = tt(0.4); return (np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t_ * 8) + 40) / SR) * np.exp(-t_ / 0.1) + 0.3 * bp(noise(len(t_)), 100, 800) * np.exp(-t_ / 0.05)) * g


def chirp(g=0.05):
    t_ = tt(0.18); f = 3200 + 1600 * np.sin(np.pi * t_ / 0.18); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t_ / 0.18) ** 2 * g


def crackle(d):
    n = int(d * SR); x = np.zeros(n)
    for _ in range(int(d * 9)):
        i = rng.integers(0, n - 2000); x[i:i + 600] += bp(noise(600), 1500, 7000) * env(600, 0.0003, 0.004) * rng.uniform(0.2, 1)
    x += bp(noise(n), 80, 400) * 0.08
    return x * np.minimum(1, np.arange(n) / SR / 0.5) * np.minimum(1, (n - np.arange(n)) / SR / 0.5)


def ok(k): return k in L

# a whoosh on every new section, a paper-flip on every cut
keys = [l["key"] for l in D["lines"]]
for k in keys[1:]: place(sfx, whoosh(0.35, 0.05), A(k) - 0.3, pan=rng.uniform(-.4, .4))
for a, _ in SEC[1:]: place(sfx, whoosh(0.7, 0.12), a - 0.6, send=0.3)
# hook
if ok("a1"):
    for k in range(4): place(sfx, pop(0.15, 600 + 100 * k), A("a1") + 0.2 + k * 0.05)
if ok("a2"):
    for k in range(10): place(sfx, beep(), A("a2") + 0.6 + k * 0.25 + (0.12 if k % 2 else 0))
if ok("a3"):
    for i in range(6): place(sfx, pop(0.14, 500 + 60 * i), A("a3") + 0.3 + i * 0.38)
if ok("a5"):
    for i in range(int(L["a5"]["dur"] * 8)): place(sfx, marimba(100, 0.05, 0.05), A("a5") + i / 8, pan=0.4)
    place(sfx, whoosh(L["a5"]["dur"], 0.15, True), A("a5"), send=0.4)
if ok("a6"):
    for k in range(3): place(sfx, pop(0.12, 400), F("a6", 0.45) + k * 0.45 + 0.2)
    for k in range(10): place(sfx, chirp(), A("a6") + rng.uniform(0, L["a6"]["dur"]), pan=rng.uniform(-.8, .8), send=0.3)
if ok("a9"):
    place(sfx, bp(noise(int(L["a9"]["dur"] * SR)), 400, 5000) * 0.03, A("a9"))                    # rain
    place(sfx, thud(0.3), A("a9") + 0.6, send=0.6)                                                   # thunder-ish
if ok("a11"): place(sfx, whoosh(0.3, 0.18), F("a11", 0.55)); place(sfx, chime([72, 76, 79], 0.12), F("a11", 0.72))
for k, at_ in (("a12", (0.45, 0.62, 0.79)),):
    if ok(k):
        for a in at_: place(sfx, pop(0.16, 500), F(k, a))
if ok("a14"): place(sfx, boing(0.12), F("a14", 0.55))
# bones
if ok("b1"):
    for i in range(int(L["b1"]["dur"] * 2.5)): place(sfx, bp(noise(int(0.15 * SR)), 2000, 8000) * env(int(0.15 * SR), 0.03, 0.05) * 0.04, A("b1") + i / 2.5)
if ok("b8"): place(sfx, chime([72, 76, 79, 84], 0.18), A("b8") + 0.4, send=0.5); place(sfx, whoosh(0.3, 0.2), A("b8") + 0.2)
if ok("b11"): place(sfx, boing(0.1), F("b11", 0.3))
if ok("b13"): place(sfx, chime([67, 72, 76], 0.12), F("b13", 0.5), send=0.5)
# day / hunt
if ok("c1"):
    for k in range(8): place(sfx, chirp(), A("c1") + rng.uniform(0, L["c1"]["dur"]), pan=rng.uniform(-.8, .8), send=0.3)
if ok("c8"):
    for i in range(3): place(sfx, pop(0.1, 900), A("c8") + 0.5 + i * 0.35)
if ok("d2"): place(sfx, whoosh(0.4, 0.2), F("d2", 0.2)); place(sfx, thud(0.45), F("d2", 0.8)); place(sfx, boing(0.12), F("d2", 0.82))
if ok("d6"): place(sfx, thud(0.3), F("d6", 0.3))
if ok("d8"): place(sfx, chime([72, 76, 79], 0.12), F("d8", 0.4))
# the count
if ok("e8"):
    for i in range(17): place(sfx, marimba(84 + (i % 5), 0.1, 0.06), A("e8") + 0.1 + i * (L["e8"]["dur"] * 0.35 / 17))
    place(sfx, chime([72, 76, 79, 84, 88], 0.2), F("e8", 0.6), send=0.5)
if ok("e11"):
    for i in range(3): place(sfx, pop(0.14, 600), F("e11", 0.35 + i * 0.17))
if ok("e13"): place(sfx, chime([76, 79, 84], 0.16), F("e13", 0.55), send=0.5)
if ok("e15"): place(sfx, thud(0.35), A("e15") + 0.15, send=0.8)
# afternoon / net
if ok("f9"):
    for i, m in enumerate([79, 81, 84, 81, 79, 76, 79, 84, 86, 84]):
        tn = A("f9") + 0.4 + i * 0.45; t_ = tt(0.5); f = hz(m)
        place(sfx, np.sin(2 * np.pi * f * t_ + 0.3 * np.sin(2 * np.pi * 5 * t_)) * np.minimum(1, t_ / 0.06) * np.exp(-t_ / 0.4) * 0.07 + bp(noise(len(t_)), f, f * 2) * 0.01 * np.exp(-t_ / 0.2), tn, send=0.6)
if ok("g2"):
    for i in range(3): place(sfx, whoosh(0.2, 0.1), F("g2", 0.3) + i * 0.4)
if ok("g4"): place(sfx, boing(0.18), F("g4", 0.5))
if ok("g6"): place(sfx, chime([72, 76, 79], 0.12), F("g6", 0.45))
# night
for k in ("h1", "h5", "h6", "h7", "h9", "i1"):
    if ok(k): place(sfx, crackle(L[k]["dur"] + 0.4), A(k) - 0.2, g=0.5, pan=0.1)
if ok("h5"): place(sfx, chime([76, 79, 84], 0.16), F("h5", 0.6), send=0.6)
if ok("h9"): place(sfx, chime([84, 88, 91, 96], 0.1), F("h9", 0.3), send=0.8)
if ok("i5"):
    for k in range(3): place(sfx, marimba(96, 0.05, 0.04), A("i5") + k)
# trap / deal
if ok("j3"): place(sfx, thud(0.2), F("j3", 0.4))
if ok("j6"): place(sfx, snap(0.5), F("j6", 0.5), send=0.5)
if ok("j8"): place(sfx, thud(0.35), F("j8", 0.55)); place(sfx, marimba(60, 0.2, 0.2), F("j8", 0.56))
if ok("j10"): place(sfx, thud(0.3), F("j10", 0.5), send=0.6)
if ok("k4"): place(sfx, pop(0.14, 300), F("k4", 0.8))
if ok("k7"):
    for k in range(6): place(sfx, beep(), A("k7") + 0.3 + k * 0.25 + (0.12 if k % 2 else 0))
# you vs them
if ok("l1"):
    for i in range(24): place(sfx, marimba(84 + i % 7, 0.06, 0.05), A("l1") + 0.1 + i * L["l1"]["dur"] * 0.7 / 24)
for k in ("l2", "l3", "l4"):
    if ok(k): place(sfx, pop(0.12, 700), A(k) + 0.2); place(sfx, pop(0.12, 500), F(k, 0.5))
if ok("l5"): place(sfx, chime([72, 76, 79, 84], 0.16), F("l5", 0.4), send=0.5)
if ok("end"):
    place(sfx, chime([72, 76, 79, 84, 88], 0.2), A("end") + 0.8, send=0.6); place(sfx, pop(0.2, 800), A("end") + 2.2)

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
