# Sound design for the YouTube-algorithm film, synthesized (no samples), timed from the voice (vo/lines.json, vo/words.json)
# and the picture (vo/stations.json, written by `ytalgo.py probe sfxmap.py`: which station is on screen when, and every
# colour-flash cut). Writes extra.wav (effects) and music.wav (a bright, curious pulse), 48 kHz stereo, for kit/synth.py.
# Works for both cuts: a line the short leaves out simply has no sound.
# Trailer: a hit on the opening frame, a whoosh per fast cut. Deck: a soft digital air, a flutter of cards, sort ticks, map
# pings. Room: a far city, phone taps. Data centre: fans. Ripple: a rising ping per circle. End: a swell.
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
d_ = json.load(open("vo/lines.json")); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
WD = json.load(open("vo/words.json")) if os.path.exists("vo/words.json") else {}
ST = json.load(open("vo/stations.json"))
def W(k, word, n=0):
    if k not in T: return None
    hits = [w for w in WD.get(k, []) if w[0].lower().strip(",.?!:;").startswith(word.lower())]
    return T[k] + (hits[n][1] if len(hits) > n else 0.0)
def WS(k, words):
    """Every time one of `words` is said in line k (in order)."""
    if k not in T: return []
    return [T[k] + w[1] for w in WD.get(k, []) if w[0].lower().strip(",.?!:;") in words]
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(31)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
norm = lambda a: a / (np.abs(a).max() + 1e-9)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    if t0 is None: return
    b = out if buf is None else buf
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
def dec(d, k): return np.exp(-np.arange(int(d * SR)) / SR * k)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
tone = lambda f, d: np.sin(2 * np.pi * f * np.arange(int(d * SR)) / SR)
sweep = lambda f0, f1, d: np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, int(d * SR))) / SR)
tt = np.arange(N) / SR
def win(a, b, fade=0.3):
    w = np.zeros(N)
    if a is None or b is None: return w
    w[max(0, int(a * SR)):min(N, int(b * SR))] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)
SEQ = ST["stations"] + [["", ST["dur"]]]
def swin(name, fade=0.35):
    w = np.zeros(N)
    for (s, a), (_, b) in zip(SEQ[:-1], SEQ[1:]):
        if s == name: w += win(a, b, fade)
    return np.clip(w, 0, 1)
def spans(name): return [(a, b) for (s, a), (_, b) in zip(SEQ[:-1], SEQ[1:]) if s == name]
def bed(lo, hi, g, mask):
    x = norm(bp(rng.standard_normal(N), lo, hi)) * mask * g
    put(x, 0, 1.0, -0.15); put(np.roll(x, 7000), 0, 1.0, 0.15)
def hum(fs, g, mask, pan=0.0):
    s = sum(a * np.sin(2 * np.pi * f * tt) for f, a in fs); put(s * mask * g, 0, 1.0, pan)
def whoosh(t0, d=1.0, g=0.12): put(noise(d, 200, 5000) * np.linspace(0, 1, int(d * SR)) ** 2 * env(int(d * SR), 0.05, 0.2), t0 - d * 0.8, g)
def blip(f, t0, g, pan=0.0, d=0.06): put(tone(f, d) * dec(d, 60), t0, g, pan)
def click(t0, g=0.12, pan=0.0): put(noise(0.025, 1500, 9000) * dec(0.025, 160) + 0.5 * tone(140, 0.025) * dec(0.025, 120), t0, g, pan)
def ding(t0, g=0.05): put(sum(tone(f, 1.4) * dec(1.4, 3 + i) for i, f in enumerate((1046.5, 1568, 2093))), t0, g)
def chord(t0, fs, d, g): put(sum(tone(f, d) for f in fs) * env(int(d * SR), 0.3, 0.5), t0, g)
def ping(f, t0, g, pan=0.0, d=0.5): put((tone(f, d) + 0.3 * tone(f * 2.01, d)) * dec(d, 9), t0, g, pan)
def tap(t0, g=0.05): put(noise(0.012, 2500, 9000) * dec(0.012, 300) + 0.4 * tone(900, 0.012) * dec(0.012, 250), t0, g)

# ---- the opening frame: a deep hit + a rising shimmer (the thumbnail), then every fast trailer cut gets a whoosh + tick
put(lpf(noise(1.2, 30, 400), 180) * dec(1.2, 3.5) + tone(55, 1.2) * dec(1.2, 3.0), 0.0, 0.35)
put(sweep(500, 2500, 1.2) * env(int(1.2 * SR), 0.4, 0.4), 0.05, 0.015)
for h in ST["fills"]:
    whoosh(h, 0.6 if h < T.get("q_hook", 6) else 1.0, 0.1)
    if h < T.get("q_hook", 6): put(lpf(noise(0.25, 40, 600), 300) * dec(0.25, 14), h, 0.12)
# ---- deck (card wall, ranking, map): a soft digital air; a flutter of cards when they fly; ticks while they sort; pings for the map
dk = swin("deck"); bed(2000, 9000, 0.006, dk); hum(((220, 0.25), (330, 0.18), (440, 0.1)), 0.003, dk * (0.6 + 0.4 * np.sin(2 * np.pi * tt * 0.25)))
def flutter(a, b, rate, g):
    for t0 in np.sort(rng.uniform(a, b, max(1, int((b - a) * rate)))): put(noise(0.02, 1500, 7000) * dec(0.02, 180), t0, g * rng.uniform(0.5, 1.0), rng.uniform(-0.7, 0.7))
if "a_step1" in T: flutter(T["a_step1"] + 0.12 * (E["a_step1"] - T["a_step1"]), T["a_step1"] + 0.6 * (E["a_step1"] - T["a_step1"]), 40, 0.03)
if "a_step2" in T:
    a, b = T["a_step2"], E["a_step2"]; flutter(a + 0.35 * (b - a), a + 0.72 * (b - a), 30, 0.025)
    for i, t0 in enumerate(np.linspace(a + 0.05, a + 0.3 * (b - a), 10)): blip(660 + 60 * i, t0, 0.012, -0.5 + i * 0.1, 0.05)
    ping(1046.5, a + 0.74 * (b - a), 0.03)
for i, t0 in enumerate(WS("a_map", {"cooking", "car"})): ping((784, 988)[i % 2], t0 + 0.05, 0.03, (-0.4, 0.4)[i % 2])
if "a_map" in T: [ping(523.25 * 2 ** (k / 12), T["a_map"] + 0.3 * (E["a_map"] - T["a_map"]) + 0.12 * k, 0.012, -0.8 + 0.2 * k, 0.3) for k in range(8)]
if "a_you" in T: put(sweep(300, 600, 2.0) * env(int(2.0 * SR), 0.3, 0.5), T["a_you"] + 0.5, 0.012)
for t0 in WS("q_score", {"clicks"}) + WS("a_clicks", {"click", "clicking"}): tap(t0 + 0.05, 0.06)
tcb = W("a_clicks", "clickbait")
if tcb: put(sweep(600, 200, 0.5) * dec(0.5, 5), tcb, 0.04)
t12 = W("a_2012", "dropped")
if t12: put(sweep(700, 300, 0.8) * env(int(0.8 * SR), 0.1, 0.5), t12, 0.03)
th = W("a_2012", "happier")
if th: chord(th, (523.25, 659.25, 784), 1.6, 0.012)
# ---- room: a far city at night; a tap on the screen at every UI change
rm = swin("city"); bed(80, 900, 0.03, rm); bed(1200, 5000, 0.004, rm)
for t0 in WS("a_signals", {"clicks", "likes", "dislikes", "shares", "not"}): tap(t0 + 0.04, 0.05)
for t0 in WS("a_survey", {"survey", "one", "five", "four"}): tap(t0 + 0.04, 0.05)
ts_ = W("a_survey", "stars")
if ts_: [blip(1318.5 * 2 ** (k / 12), ts_ + 0.08 * k, 0.02, -0.4 + 0.2 * k, 0.08) for k in range(5)]
# ---- data centre: fans and a mains hum
dc = swin("dc"); bed(100, 2500, 0.05, dc); hum(((50, 0.5), (100, 0.3)), 0.006, dc)
# ---- ripple: a soft ping as each circle reaches more people, higher at hundreds / thousands / millions
for i, w in enumerate(("hundreds", "thousands", "millions")):
    t0 = W("a_grow", w)
    if t0: ping((659.25, 784, 1046.5)[i], t0 + 0.05, 0.035); put(sweep(200, 900 + 300 * i, 0.8) * env(int(0.8 * SR), 0.2, 0.5), t0 - 0.3, 0.015)
for a, b in spans("ripple"):
    for t0 in np.arange(a + 0.4, b - 0.2, 0.7): ping(1568 * 2 ** (rng.integers(0, 5) / 12), t0, 0.006, rng.uniform(-0.6, 0.6), 0.6)
tst = W("a_shrink", "stops")
if tst: put(sweep(600, 250, 0.9) * env(int(0.9 * SR), 0.1, 0.5), tst, 0.025)
# ---- the end: a swell
if "a_end" in T: chord(W("a_end", "Orbi") or T["a_end"], (261.6, 392, 523.25, 659.25), 5.0, 0.012)

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music: a bright, curious pulse (Am - F - C - G), a plucked arpeggio from the first second (the trailer drives it), lifts at the end
M = np.zeros((2, N))
def pad(f, d, g):
    n = int(d * SR); x = np.arange(n) / SR; s = np.zeros(n)
    for h, a in ((1, 1), (2, 0.3), (3, 0.12), (5, 0.04)):
        s += a * (np.sin(2 * np.pi * f * h * x * 1.003) + np.sin(2 * np.pi * f * h * x * 0.997))
    return lpf(s, 1800) * env(n, 0.3, 0.4) * g
nt = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = [(57, 60, 64), (53, 57, 60), (60, 64, 67), (55, 59, 62)]
bar = 4.0; t0 = 0.0; i = 0
while t0 < dur:
    for m in CH[i % 4]: put(pad(nt(m), bar + 1.0, 0.03), t0, 1.0, rng.uniform(-0.3, 0.3), M)
    put(pad(nt(CH[i % 4][0] - 12), bar + 1.0, 0.045), t0, 1.0, 0.0, M)
    t0 += bar; i += 1
pl = lambda f: tone(f, 0.22) * dec(0.22, 15)
kick = lambda: lpf(tone(60, 0.25) * dec(0.25, 16), 200)
t0 = 0.0; k = 0
while t0 < dur - 1.5:
    c = CH[int(t0 // bar) % 4]; put(pl(nt(c[k % 3] + 12)), t0, 0.016 * (1.25 if t0 > T.get("q_creator", dur) else 1.0), (-0.3 if k % 2 else 0.3), M)
    if k % 4 == 0: put(kick(), t0, 0.05, 0.0, M)
    t0 += bar / 8; k += 1
wr("extra.wav", out); wr("music.wav", M)
print("extra.wav music.wav", round(N / SR, 1))
