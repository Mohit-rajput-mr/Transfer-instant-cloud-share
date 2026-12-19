# Sound design for the EUV film, synthesized (no samples), timed from the voice (vo/lines.json, vo/words.json)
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

# ---- fab / containers: clean-room air handlers, a far forklift beep
fb = swin("fab"); bed(300, 4000, 0.03, fb); hum(((120, 0.3), (240, 0.15)), 0.004, fb)
ct = swin("cont"); bed(60, 600, 0.05, ct)
for t0 in WS("a_ship", {"forty", "three"}): put(tone(1200, 0.18) * dec(0.18, 10), t0 + 0.1, 0.03, 0.5)
# ---- wave lesson: pond plinks on the ripple, a rising sweep up the colours, a soft shimmer for EUV
wv = swin("wave"); bed(200, 2000, 0.01, wv)
for t0 in WS("a_waves", {"ripples", "pond", "wavelength"}): put(sweep(1400, 500, 0.25) * dec(0.25, 14), t0, 0.06, rng.uniform(-0.3, 0.3))
for t0 in WS("a_colors", {"red", "blue", "violet", "ultraviolet"}): blip(523.25, t0 + 0.05, 0.03)
te = W("a_euv", "extreme")
if te: put(sweep(800, 4000, 1.6) * env(int(1.6 * SR), 0.2, 0.5), te, 0.02)
for t0 in WS("a_pen", {"crayon"}): put(noise(0.5, 1500, 6000) * env(int(0.5 * SR), 0.1, 0.6), t0 + 0.3, 0.05)
# ---- air / vacuum: a hiss that dies as the air is pumped out; a thud for glass
ar = swin("air"); bed(400, 5000, 0.02, ar)
for t0 in WS("a_air", {"swallows"}): put(lpf(noise(0.3, 60, 800), 500) * dec(0.3, 12), t0 + 0.2, 0.12)
tv = W("a_air", "vacuum")
if tv: put(noise(2.2, 300, 6000) * np.linspace(1, 0, int(2.2 * SR)) ** 2, tv, 0.06)
# ---- tin: a metal tap; melting bubbles; droplet ticks at the nozzle
for t0 in WS("a_tin", {"tin", "cans", "solder"}): put(sum(tone(f, 0.6) * dec(0.6, 9 + i * 3) for i, f in enumerate((1720, 2650, 4100))), t0 + 0.05, 0.025)
for a, b in spans("tin"):
    if "a_melt" in T and a < E["a_melt"] and b > T["a_melt"]:
        for t0 in np.sort(rng.uniform(max(a, T["a_melt"]) + 0.5, min(b, E["a_melt"]), 24)): put(tone(rng.uniform(300, 700), 0.05) * dec(0.05, 60), t0, 0.02, rng.uniform(-0.5, 0.5))
dr = swin("drop"); bed(50, 300, 0.05, dr)
for a, b in spans("drop"):
    for t0 in np.arange(a + 0.2, b, 0.2): put(noise(0.04, 2000, 10000) * dec(0.04, 120) + 0.3 * tone(3500, 0.04) * dec(0.04, 100), t0, 0.05, rng.uniform(-0.2, 0.2))
# ---- atom: a hum that rises with heat; a bright pop per flash
at = swin("atom"); hum(((220, 0.3), (330, 0.2)), 0.005, at)
for t0 in WS("a_whytin", {"rips", "flash", "kicked", "settles"}): put(tone(1975.5, 0.3) * dec(0.3, 12), t0 + 0.05, 0.04)
# ---- laser hall: amplifier hum, a charging whine per stage, cooling water
la = swin("laser"); hum(((50, 0.6), (100, 0.4), (150, 0.2)), 0.012, la); bed(800, 3000, 0.006, la)
for i, t0 in enumerate(WS("a_amp", {"five", "amplifiers", "stronger", "thousand", "watts"})): put(sweep(300 + 150 * i, 600 + 300 * i, 0.8) * env(int(0.8 * SR), 0.2, 0.4), t0, 0.02)
# ---- vessel: hiss of hydrogen; a soft double pop per hit; plasma crackle
ve = swin("vessel"); bed(1500, 9000, 0.012, ve); hum(((60, 0.4),), 0.006, ve)
for a, b in spans("vessel"):
    for t0 in np.arange(a + 0.3, b, 0.33):
        put(noise(0.02, 1000, 6000) * dec(0.02, 200), t0, 0.03, rng.uniform(-0.2, 0.2)); put(noise(0.08, 300, 9000) * dec(0.08, 50), t0 + 0.06, 0.05, rng.uniform(-0.2, 0.2))
tp = W("a_hit", "plasma")
if tp: put(sweep(200, 3000, 1.2) * env(int(1.2 * SR), 0.1, 0.5), tp, 0.03)
# ---- mirrors: glassy chord for the choir; heat hiss for the lost light
mm = swin("ml"); hum(((1046.5, 0.4), (1568, 0.2)), 0.003, mm)
tc = W("a_choir", "singing")
if tc: chord(tc - 1.5, (523.25, 659.25, 784, 1046.5), 4.0, 0.014)
tl = W("a_lost", "heat")
if tl: put(noise(1.6, 2000, 8000) * env(int(1.6 * SR), 0.3, 0.6), tl, 0.03)
for t0 in WS("a_count", {"seventy", "again"}): blip(1318.5, t0 + 0.05, 0.03)
# ---- mask / scan: light whooshes; a stage glide and jump
for w in ("bounces", "shadow"):
    t0 = W("a_mask", w)
    if t0: whoosh(t0 + 0.6, 1.0, 0.07)
for t0 in WS("a_scan", {"glide", "jump"}): put(sweep(180, 90, 0.5) * env(int(0.5 * SR), 0.1, 0.5), t0, 0.05)
# ---- coat: drips, a spinning whirr, the oven hum
for t0 in WS("a_coat", {"drops"}): [put(tone(900 - 80 * i, 0.06) * dec(0.06, 50), t0 + 0.2 + 0.22 * i, 0.04) for i in range(4)]
ts = W("a_coat", "spins")
if ts:
    d = max(0.5, (E.get("a_spread", ts + 4) - ts)); n = int(d * SR); x = np.arange(n) / SR
    put(bp(noise(d, 100, 4000), 500, 1800) * (0.6 + 0.4 * np.sin(2 * np.pi * 40 * x)) * env(n, 0.15, 0.25), ts, 0.04)
tb = W("a_spread", "baked")
if tb: put(tone(80, 2.2) * env(int(2.2 * SR), 0.2, 0.4), tb, 0.02)
tb2 = W("a_peb", "baked")
if tb2: put(tone(80, 2.0) * env(int(2.0 * SR), 0.2, 0.4), tb2, 0.02)
# ---- nanoscale cross-section: a glassy shimmer; photon sparkles; developer wash; plasma roar
xs = swin("xs"); hum(((1318.5, 0.5), (1975.5, 0.3)), 0.004, xs * (0.6 + 0.4 * np.sin(2 * np.pi * tt * 0.5)))
te2 = W("a_expose", "light")
if te2:
    for t0 in np.sort(rng.uniform(te2, te2 + 2.5, 40)): blip(2400 + 1600 * rng.random(), t0, 0.008, rng.uniform(-0.6, 0.6), 0.02)
tw = W("a_develop", "washes")
if tw: put(noise(2.0, 200, 3000) * env(int(2.0 * SR), 0.3, 0.5), tw - 0.2, 0.05)
tpl = W("a_etch", "plasma")
if tpl: put(noise(3.0, 150, 5000) * env(int(3.0 * SR), 0.2, 0.4), tpl, 0.05)
for t0 in WS("a_two", {"coat", "print", "wash", "dig", "fill", "polish"}): click(t0 + 0.05, 0.1)
# ---- bath: bubbles; cmp: a grinding pad
ba = swin("bath"); bed(200, 1200, 0.015, ba)
for a, b in spans("bath"):
    for t0 in np.sort(rng.uniform(a, b, int((b - a) * 6))): put(sweep(500, 1200, 0.04) * dec(0.04, 70), t0, 0.015, rng.uniform(-0.5, 0.5))
cm = swin("cmp"); bed(60, 900, 0.05, cm * (0.8 + 0.2 * np.sin(2 * np.pi * tt * 1.5)))
# ---- nano / bit: hum; a click on every one / zero / on
nano = swin("nano"); hum(((1318.5, 0.5), (1975.5, 0.3), (2637, 0.15)), 0.005, nano * (0.6 + 0.4 * np.sin(2 * np.pi * tt * 0.5)))
bi = swin("bit"); hum(((110, 0.4), (220, 0.2)), 0.005, bi)
for t0 in WS("a_volt", {"one", "zero"}) + WS("a_switch", {"one", "on"}): click(t0 + 0.05, 0.12)
tsw = W("a_switch", "billions", 1)
if tsw:
    for t0 in np.arange(tsw, min(dur - 0.5, tsw + 3.0), 0.06): blip(1568 * 2 ** (rng.integers(0, 6) / 6), t0, 0.006, rng.uniform(-0.8, 0.8), 0.03)
# ---- the end: a swell
if "a_end" in T: chord(W("a_end", "precise") or T["a_end"], (261.6, 392, 523.25, 659.25), 5.0, 0.012)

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
t0 = T.get("a_machine", 4.0); k = 0; tend = T.get("q_bits", dur)
while t0 < dur - 1.5:
    c = CH[int(t0 // bar) % 4]; put(pl(nt(c[k % 3] + 12)), t0, 0.018 * (1.0 if t0 < tend else 1.35), (-0.3 if k % 2 else 0.3), M); t0 += bar / 8; k += 1
wr("extra.wav", out); wr("music.wav", M)
print("extra.wav music.wav", round(N / SR, 1))
