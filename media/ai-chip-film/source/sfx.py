# Sound design for the AI-chip film, synthesized (no samples), timed from the voice (vo/lines.json, vo/words.json)
# and the picture (vo/stations.json, written by `ai.py probe sfxmap.py`: which station is on screen when, and every
# colour-flash cut). Writes extra.wav (effects) and music.wav (a warm, curious bed), 48 kHz stereo, for kit/synth.py.
# Works for both cuts: a line the short leaves out simply has no sound.
# Room: a far city. Nano: a glassy shimmer. ENIAC: mains hum, tube buzz, relay clicks, a tube popping. Bulbs: a
# switch click per on/off. Adder: a tick per signal, a bright ding for the answer. Bench: a quiet lab, a warm chord
# for 1947. Package: sand hiss, a tick per count. Fab: clean-room air, a light whoosh through the mask. Drop: laser
# zaps on tin. AI: a soft digital air, token pops, flowing blips, a swarm for the cores, a rising score, word pops.
# Data centre: fans. End: a swell.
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

# ---- every cut (a colour flash) gets a soft whoosh
for h in ST["fills"]: whoosh(h)

# ---- the room at night: a far city, very low
bed(60, 500, 0.04, swin("city") * (0.8 + 0.2 * np.sin(2 * np.pi * tt / 9)))
# ---- the nanoscale: a glassy shimmer
nano = swin("nano")
hum(((1318.5, 0.5), (1975.5, 0.3), (2637, 0.15)), 0.006, nano * (0.6 + 0.4 * np.sin(2 * np.pi * tt * 0.5)), 0.2)
bed(3000, 9000, 0.008, nano)
# the switch in the nanoscale: a soft electric zap at every "on"/"off"
for t0 in WS("a_trans", {"on", "off"}) + WS("a_dumb", {"on", "off"}) + WS("a_know", {"switch"}): put(noise(0.12, 800, 6000) * env(int(0.12 * SR), 0.05, 0.8), t0, 0.04)

# ---- ENIAC: mains hum, tube buzz, relays; a tube pops when they 'burned out'
en = swin("eniac")
hum(((60, 0.6), (120, 0.5), (180, 0.25), (240, 0.12)), 0.02, en)
bed(1500, 5000, 0.006, en * (0.7 + 0.3 * np.sin(2 * np.pi * tt * 3.1)))
for a, b in spans("eniac"):
    for t0 in np.sort(rng.uniform(a + 0.4, b - 0.3, int((b - a) * 2.2))): click(t0, 0.05, rng.uniform(-0.8, 0.8))
tb = W("a_hot", "burned")
if tb: put(noise(0.08, 400, 7000) * dec(0.08, 40), tb + 0.15, 0.25, 0.3); put(noise(0.9, 2000, 8000) * env(int(0.9 * SR), 0.02, 0.9), tb + 0.2, 0.04, 0.3)
tf = W("a_hot", "fix")
if tf: click(tf, 0.12, 0.2); click(tf + 0.18, 0.1, 0.2)

# ---- bulbs: a switch click on every on / off / number
bul = swin("bulbs"); hum(((100, 0.4), (200, 0.2)), 0.006, bul)
for t0 in WS("a_bulb", {"off", "on"}): click(t0 + 0.05, 0.16)
for t0 in WS("a_bit", {"four"}): [click(t0 + 0.25 + i * 0.15, 0.1, -0.45 + i * 0.3) for i in range(4)]
for t0 in WS("a_count", {"zero", "one", "two", "three"}): click(t0 + 0.05, 0.13, rng.uniform(-0.4, 0.4))
te = W("a_elec", "electricity")
if te: put(sweep(300, 1200, 0.6) * env(int(0.6 * SR), 0.2, 0.5), te, 0.04)

# ---- adder: soft board hum, a tick per signal, the answer's ding
ad = swin("adder"); hum(((220, 0.3), (330, 0.15)), 0.005, ad)
for t0 in WS("a_conv", {"zero", "one"}): click(t0 + 0.05, 0.1)
for k in ("a_gates", "a_rule"):
    if k in T:
        for t0 in np.arange(T[k] + 1.0, E[k], 0.45): blip(880 * 2 ** (rng.integers(0, 4) / 4), t0, 0.018, rng.uniform(-0.5, 0.5), 0.05)
t3 = W("a_three", "three")
if t3: ding(t3, 0.06)
for t0 in WS("q_whymany", {"two", "four"}): blip(1318.5, t0 + 0.05, 0.03)

# ---- the bench, 1947: a quiet lab, a warm chord, electrons trickling
be = swin("bench"); bed(80, 600, 0.025, be)
chord(W("a_1947", "1947") if "a_1947" in T else None, (261.6, 329.6, 392, 523.25), 3.5, 0.012)
for t0 in np.arange(T.get("a_trans", 1e9) + 0.5, min(E.get("a_better", 0), dur), 0.13):
    if be[int(t0 * SR)] > 0.5 or nano[int(t0 * SR)] > 0.5: blip(2400 + 600 * rng.random(), t0, 0.006, rng.uniform(-0.5, 0.5), 0.02)
chord(W("a_ic", "big"), (392, 493.9, 587.3), 2.0, 0.01)

# ---- package: sand hiss; a tick per count
pk = swin("pkg"); bed(2000, 8000, 0.01, pk)
ts_ = W("a_sand", "sand")
if ts_: put(noise(1.6, 1500, 9000) * env(int(1.6 * SR), 0.2, 0.6), ts_, 0.05)
for t0 in WS("a_count2", {"few", "thousands", "millions", "billion"}): blip(1568, t0 + 0.05, 0.05); blip(2093, t0 + 0.12, 0.03)

# ---- fab: clean-room air, a whoosh of light through the mask; the drop: tin-drop zaps
fb = swin("fab"); bed(300, 4000, 0.03, fb)
tl = W("a_print", "light")
if tl: put(sweep(200, 2400, 1.0) * env(int(1.0 * SR), 0.3, 0.4), tl, 0.03)
for w in ("shines", "shrink"):
    t0 = W("a_mask", w)
    if t0: whoosh(t0 + 0.8, 1.2, 0.09)
for t0 in WS("a_layers", {"wash", "etch", "fill", "repeat"}): put(noise(0.3, 400, 3000) * env(int(0.3 * SR), 0.1, 0.7), t0, 0.06)
dr = swin("drop"); bed(50, 300, 0.05, dr)
for a, b in spans("drop"):
    for t0 in np.arange(a + 0.2, b, 0.2): put(noise(0.04, 2000, 10000) * dec(0.04, 120) + 0.3 * tone(3500, 0.04) * dec(0.04, 100), t0, 0.05, rng.uniform(-0.2, 0.2))

# ---- size zoom: a long falling tone as we shrink from a hair to a germ to a transistor
tz = T.get("a_nano")
if tz: put(sweep(900, 220, E["a_germ"] - tz) * env(int((E["a_germ"] - tz) * SR), 0.1, 0.2), tz, 0.008)

# ---- AI: a soft digital air; tokens pop; numbers ripple; the network flows; a swarm of cores; the scores rise
ai = swin("ai"); bed(1000, 6000, 0.006, ai); hum(((110, 0.4), (165, 0.2)), 0.006, ai)
tq = W("q_france", "capital")
if tq: [blip(f, W("q_france", "Hey") + 0.1 + i * 0.07, 0.03, 0.2) for i, f in enumerate((1568, 2093))]
for i, t0 in enumerate(np.linspace(W("a_tokens", "tokens") or 0, (W("a_tokens", "tokens") or 0) + 1.2, 6) if "a_tokens" in T else []):
    put(tone(700 + 120 * i, 0.08) * dec(0.08, 40), t0, 0.06, -0.5 + i * 0.2)
if "a_numbers" in T:
    for t0 in np.arange(T["a_numbers"] + 0.8, E["a_numbers"], 0.07): blip(2000 + 1500 * rng.random(), t0, 0.006, rng.uniform(-0.7, 0.7), 0.02)
for k in ("a_net", "a_learn", "a_params", "a_mult"):
    if k in T:
        for t0 in np.arange(T[k] + 0.4, E[k], 0.18): blip(660 * 2 ** (rng.integers(0, 8) / 4), t0, 0.01, rng.uniform(-0.8, 0.8), 0.05)
ta = W("a_attn", "capital", 0)
if ta: chord(ta, (523.25, 659.25, 784), 2.5, 0.012)
if "a_parallel" in T:
    for k in range(260):
        t0 = T["a_parallel"] + 1.0 + (E["a_parallel"] - T["a_parallel"] - 1.2) * rng.random()
        blip(rng.choice([1046.5, 1318.5, 1568, 2093, 2637]), t0, 0.006, rng.uniform(-0.9, 0.9), 0.04)
tp = W("a_prob", "score")
if tp: put(sweep(300, 1400, 2.2) * env(int(2.2 * SR), 0.1, 0.3), tp, 0.02)
tpp = W("a_prob", "Paris")
if tpp: ding(tpp + 0.1, 0.05)
for t0 in WS("a_next", {"one", "next", "piece"}): put(tone(1318.5, 0.1) * dec(0.1, 30), t0 + 0.05, 0.04)
tpa = W("a_paris", "Paris")
if tpa: ding(tpa, 0.05)

# ---- why small: heat and a leak hiss; the data centre's fans
th = W("a_hard2", "hot")
if th: put(noise(2.0, 2000, 9000) * env(int(2.0 * SR), 0.3, 0.6), th, 0.03)
dc = swin("dc"); bed(100, 1200, 0.08, dc); hum(((3100, 1.0),), 0.003, dc, 0.4)
# ---- the end: a swell
if "end" in T: chord(W("end", "plus") or T["end"], (261.6, 392, 523.25, 659.25), 5.0, 0.012)

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music: a warm, curious bed (C - Am - F - G), a plucked pulse after the opening question; lifts at the end
M = np.zeros((2, N))
def pad(f, d, g):
    n = int(d * SR); x = np.arange(n) / SR; s = np.zeros(n)
    for h, a in ((1, 1), (2, 0.3), (3, 0.12), (5, 0.04)):
        s += a * (np.sin(2 * np.pi * f * h * x * 1.003) + np.sin(2 * np.pi * f * h * x * 0.997))
    return lpf(s, 1800) * env(n, 0.3, 0.4) * g
nt = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = [(60, 64, 67), (57, 60, 64), (53, 57, 60), (55, 59, 62)]
bar = 4.8; t0 = 0.0; i = 0
while t0 < dur:
    for m in CH[i % 4]: put(pad(nt(m), bar + 1.0, 0.032), t0, 1.0, rng.uniform(-0.3, 0.3), M)
    put(pad(nt(CH[i % 4][0] - 12), bar + 1.0, 0.045), t0, 1.0, 0.0, M)
    t0 += bar; i += 1
pl = lambda f: tone(f, 0.25) * dec(0.25, 14)
t0 = T.get("a_tiny", 4.0); k = 0; tend = T.get("a_journey", dur)
while t0 < dur - 1.5:
    c = CH[int(t0 // bar) % 4]; put(pl(nt(c[k % 3] + 12)), t0, 0.018 * (1.0 if t0 < tend else 1.35), (-0.3 if k % 2 else 0.3), M); t0 += bar / 8; k += 1
wr("extra.wav", out); wr("music.wav", M)
print("extra.wav music.wav", round(N / SR, 1))
