# Sound design for the pipeline film, synthesized (no samples), cued from the picture (sfx_cues.json via dump_cues.cjs).
# Desert: a dry wind bed that breathes, far gusts; at dawn a welding arc (the frying crackle of a stick weld) and a generator hum.
# Time-lapse (the day in fast motion): a clock ticking fast and a rising air swell. Steel warming: small metallic "tinks" and creaks.
# Touch: a short hiss on contact. Inside the steel: a low drone whose shimmer rises in pitch as the atoms heat up.
# Anchor: a falling whoosh and a heavy concrete thud. Push / buckle: deep metal groan, the bang of the pipe jumping sideways, thuds on sand.
# Fatigue: one creak per bend, day and night. Crack: a sharp crack, then the hiss and gush of oil under pressure.
# Loop: whooshes through the flights; slide: a soft PTFE scrape; Alaska: a colder, whistling wind; quake: a deep rumble and debris.
# Also writes music.wav: a warm desert bed (D minor pads, a hand-drum pulse that builds, a lift at the loop), ducked under key moments.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
C = json.load(open("sfx_cues.json")); L = C["L"]; EV = C["ev"]; CUTS = C["cuts"]
at = lambda k: L[k][0]; end = lambda k: L[k][0] + L[k][1]
dur = C["duration"]; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(7)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
hpf = lambda x, fc: sosfilt(butter(2, fc, "highpass", fs=SR, output="sos"), x)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    b = out if buf is None else buf
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
norm = lambda a: a / (np.abs(a).max() + 1e-9)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
def win(a, b, fade=0.08):   # a 0..1 gate over [a, b) with short fades
    w = np.zeros(N); i0, i1 = max(0, int(a * SR)), min(N, int(b * SR)); w[i0:i1] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)
S = lambda i: (CUTS[i], CUTS[i + 1] if i + 1 < len(CUTS) else dur)
tt = np.arange(N) / SR

# ---- wind: desert (shots 0-17, 20) and Alaska (18, 19, colder and whistling)
ak = win(S(18)[0], S(19)[1], 0.4)
gust = 0.55 + 0.45 * np.sin(2 * np.pi * tt / 7.3) * np.sin(2 * np.pi * tt / 3.1 + 1)
w1 = norm(bp(rng.standard_normal(N), 120, 900)) * gust; w2 = norm(bp(rng.standard_normal(N), 900, 3200)) * gust ** 2
whistle = np.sin(2 * np.pi * np.cumsum(820 + 120 * np.sin(2 * np.pi * tt / 2.7)) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * tt / 1.9))
inside = win(S(5)[0], S(6)[0] + 0.5 * (S(6)[1] - S(6)[0]), 0.4)                       # no wind inside the steel
wind = (w1 * 0.05 + w2 * 0.012) * (1 - ak) * (1 - 0.9 * inside) + (w1 * 0.07 + w2 * 0.03 + whistle * 0.006) * ak
put(wind, 0, 1.0, -0.15); put(np.roll(wind, 9000), 0, 1.0, 0.15)

# ---- dawn: the welding arc (frying crackle) + a generator's hum far off
a, b = S(2); n = int((b - a) * SR); t2 = np.arange(n) / SR
pops = np.zeros(n); k = 0
while k < n: pops[k] = rng.uniform(0.3, 1.0) * (1 if rng.random() < 0.8 else 2.2); k += int(rng.exponential(0.006) * SR) + 1
fry = norm(bp(pops, 1800, 9000)) * (0.8 + 0.2 * np.sin(2 * np.pi * 3 * t2)) + norm(bp(rng.standard_normal(n), 3000, 8000)) * 0.25
put(norm(fry) * env(n, 0.05, 0.1), a, 0.16, 0.25)
hum = sum(np.sin(2 * np.pi * 50 * h * t2) / h ** 1.4 for h in (1, 2, 3, 4, 6)); put(norm(lpf(hum, 400)) * env(n, 0.2, 0.2), a, 0.03, -0.5)

# ---- time-lapse: fast clock ticks + a rising air swell (open, sun, fatigue, breathe after the hand, slide, legs)
def tick(f=2600):
    m = int(0.025 * SR); x = np.arange(m) / SR; return norm(bp(rng.standard_normal(m), f * 0.7, f * 1.4) * np.exp(-x * 260))
for a, b in [S(0), S(3), S(11), (EV["breatheFast"], S(17)[1]), S(14), S(15)]:
    q = a + 0.3
    while q < b - 0.3: put(tick(2600 if int(q * 4) % 2 else 1900), q, 0.035, 0.3); q += 0.25
    n = int((b - a) * SR); put(noise(b - a, 300, 2400) * np.linspace(0.2, 1, n) ** 2 * env(n, 0.1, 0.15), a, 0.025)

# ---- steel warming: little tinks and creaks (sun, grow, joint, slide, legs)
def tink(f):
    m = int(0.35 * SR); x = np.arange(m) / SR
    return norm(sum(np.sin(2 * np.pi * f * r * x) * np.exp(-x * (18 + 10 * r)) for r in (1, 2.76, 5.4)) + bp(rng.standard_normal(m), 2000, 6000) * np.exp(-x * 120) * 0.3)
def creak(d, f0=70, g=1.0):
    m = int(d * SR); x = np.arange(m) / SR; f = f0 * (1 + 0.25 * np.sin(2 * np.pi * x / d * 1.3)) + 6 * np.sin(2 * np.pi * 23 * x)
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.6 + 0.4 * rng.random(m)); return norm(lpf(s, 900)) * env(m, 0.15, 0.3) * g
for i in (3, 6, 7, 14, 15):
    a, b = S(i)
    for q in np.sort(rng.uniform(a + 0.4, b - 0.3, 3 if i in (3, 7) else 2)): put(tink(rng.uniform(1400, 3200)), q, 0.05, rng.uniform(-0.6, 0.6))
    put(creak(0.9, rng.uniform(55, 90)), rng.uniform(a + 0.5, b - 1.0), 0.03, rng.uniform(-0.4, 0.4))

# ---- touch: a short hiss when the palm meets 60 °C steel, a gasp of air as he pulls back
m = int(0.5 * SR); put(noise(0.5, 3000, 9000) * np.exp(-np.arange(m) / SR * 7), EV["touchOn"] + 0.05, 0.06, 0.2)
m = int(0.35 * SR); put(noise(0.35, 400, 2500) * env(m, 0.05, 0.6), EV["touchOff"], 0.05, 0.2)

# ---- inside the steel: low drone, a shimmer that rises with the heat (atoms) and fades out as we leave (grow)
a, b = S(5); b2 = S(6)[0] + 0.5 * (S(6)[1] - S(6)[0]); n = int((b2 - a) * SR); x = np.arange(n) / SR; heat = np.clip((x / (b - a) - 0.6) / 0.38, 0, 1)
drone = sum(np.sin(2 * np.pi * f * x + p) for f, p in ((55, 0), (82.5, 1), (110, 2))) / 3
shim = np.sin(2 * np.pi * np.cumsum(880 + 900 * heat + 40 * np.sin(2 * np.pi * 7 * x)) / SR) * (0.2 + 0.8 * heat) * (1 + 0.6 * np.sin(2 * np.pi * (12 + 30 * heat) * x))
put((drone * 0.6 + shim * 0.25) * env(n, 0.15, 0.25), a, 0.07)

# ---- anchor: a falling whoosh and a heavy concrete thud (+ dust hiss)
def thud(f=48, d=0.9):
    m = int(d * SR); x = np.arange(m) / SR; return norm(np.sin(2 * np.pi * np.cumsum(f + 60 * np.exp(-x * 25)) / SR) * np.exp(-x * 6) + lpf(rng.standard_normal(m), 300) * np.exp(-x * 14) * 0.8)
m = int(0.45 * SR); put(noise(0.45, 200, 2400) * np.linspace(0, 1, m) ** 2, EV["drop"] - 0.45, 0.06)
put(thud(), EV["drop"], 0.32); m = int(1.8 * SR); put(noise(1.8, 800, 5000) * env(m, 0.02, 0.8), EV["drop"] + 0.05, 0.03)

# ---- push: a deep strained groan that grows; buckle: groan, the bang of the jump, thuds on the sand
a, b = S(9); put(creak(b - EV["shoves"] + 0.3, 42, 1.0), EV["shoves"] - 0.3, 0.07, -0.1)
put(creak(1.6, 38), EV["bows"] - 1.4, 0.08); put(thud(60, 0.7), EV["bows"] + 0.15, 0.25); put(tink(900), EV["bows"] + 0.17, 0.08)
for j in range(7): put(thud(70, 0.4), EV["bows"] + 0.25 + abs((440 + j * 20) - 500) / 120, 0.07, (j - 3) / 4)

# ---- fatigue: one creak at each bend, day and night
a, b = S(11); days = EV["fatigueDays"]
for d in range(int(days * 2) + 1):
    q = a + (d / (days * 2)) * (b - a)
    if a + 0.2 < q < b - 0.3: put(creak(0.6, 60 + 15 * (d % 2)), q, 0.06, (-0.3 if d % 2 else 0.3))

# ---- crack: a sharp crack, then the hiss and gush of oil under pressure, pattering on the sand
m = int(0.3 * SR); x = np.arange(m) / SR; put(norm(hpf(rng.standard_normal(m), 900) * np.exp(-x * 60) + np.sin(2 * np.pi * 180 * x) * np.exp(-x * 30)), EV["cracks"], 0.22)
a, b = EV["oil"], S(12)[1]; n = int((b - a + 0.6) * SR); x = np.arange(n) / SR
gush = norm(bp(rng.standard_normal(n), 250, 2500)) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * x) * np.sin(2 * np.pi * 2.3 * x)) + norm(bp(rng.standard_normal(n), 3000, 9000)) * 0.5
put(gush * env(n, 0.04, 0.25), a, 0.12, 0.2)
pat = np.zeros(n); k = 0
while k < n: pat[k] = rng.uniform(0.2, 1); k += int(rng.exponential(0.012) * SR) + 1
put(norm(bp(pat, 600, 4000)) * env(n, 0.1, 0.25), a + 0.5, 0.05, 0.5)

# ---- the flights (joint second half, loop): whooshes
def whoosh(d):
    m = int(d * SR); x = np.arange(m) / SR; e = np.sin(np.pi * x / d) ** 2
    return norm(bp(rng.standard_normal(m), 300, 3000)) * e
a, b = S(13); put(whoosh(b - a), a, 0.07)
a, b = S(7); put(whoosh((b - a) * 0.6), a + (b - a) * 0.4, 0.05)

# ---- slide: a soft scrape of the shoe on its PTFE pad; force: a falling tone as the push drops
a, b = S(14); n = int((b - a) * SR); put(noise(b - a, 1200, 5000) * (0.4 + 0.6 * np.abs(np.sin(np.pi * np.arange(n) / n))) * env(n, 0.2, 0.2), a, 0.02, 0.3)
a, b = S(16); n = int((b - a) * SR); x = np.arange(n) / SR
put(np.sin(2 * np.pi * np.cumsum(220 * np.exp(-1.2 * np.clip((x - 0.4 * (b - a)), 0, None))) / SR) * env(n, 0.1, 0.3), a, 0.018)

# ---- quake: a deep rumble that rolls in, cracking ground, debris; the pipe's steel scraping across its beams
q = EV["shoved"]; n = int(4.5 * SR); x = np.arange(n) / SR
rum = norm(lpf(rng.standard_normal(n), 70)) * np.exp(-((x - 1.2) / 1.1) ** 2) + norm(lpf(rng.standard_normal(n), 220)) * np.exp(-((x - 1.0) / 0.8) ** 2) * 0.6
put(rum, q - 0.6, 0.55)
for j in range(10): put(thud(90 + 30 * rng.random(), 0.3), q + 0.2 + j * 0.18 + rng.uniform(0, 0.1), 0.05, rng.uniform(-0.7, 0.7))
m = int(1.4 * SR); put(noise(1.4, 700, 3500) * env(m, 0.1, 0.4), EV["slid"] - 0.6, 0.05, -0.2)

# ---- music: D minor warm pads, a hand-drum pulse that builds; lifts at the loop; ducked under the bang, crack and quake
M = np.zeros((2, N))
def pad(f, d, g):
    n = int(d * SR); t2 = np.arange(n) / SR; vib = 1 + 0.003 * np.sin(2 * np.pi * 4.6 * t2)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR; x = sum(np.sin(ph * k + k) / k ** 1.5 for k in range(1, 8))
    return lpf(x, 1600) * env(n, 0.35, 0.35) * g
mt = lambda m: 440 * 2 ** ((m - 69) / 12)
prog1 = [(38, 41, 45), (34, 38, 41), (36, 40, 43), (33, 36, 40)]      # Dm Bb C Am (the problem)
prog2 = [(38, 42, 45), (43, 47, 50), (36, 40, 43), (45, 49, 52)]      # D G C A (the solution, brighter)
bar = 3.4; q = 0.0; i = 0
while q < dur:
    pr = prog1 if q < at("loop") else prog2; ch = pr[i % 4]
    for j, m in enumerate(ch): put(pad(mt(m + 12), bar + 0.7, 0.07 if j == 0 else 0.04), q, 1.0, (j - 1) * 0.45, M)
    put(pad(mt(ch[0]), bar + 0.7, 0.09), q, 1.0, 0, M); q += bar; i += 1
def drum(f=110):
    m = int(0.35 * SR); x = np.arange(m) / SR; return norm(np.sin(2 * np.pi * np.cumsum(f + 90 * np.exp(-x * 40)) / SR) * np.exp(-x * 11) + bp(rng.standard_normal(m), 900, 4000) * np.exp(-x * 60) * 0.25)
for a, b, per in ((at("grow"), at("buckle"), 0.85), (at("buckle"), at("loop"), 0.425), (at("legs"), at("alaska"), 0.425), (at("end") - 0.5, dur - 2.5, 0.85)):
    q = a; k2 = 0
    while q < b:
        put(drum(110 if k2 % 4 == 0 else 160), q, 0.09 if k2 % 4 == 0 else 0.05, 0.1 * ((k2 % 2) * 2 - 1), M); q += per; k2 += 1
for k in ["loop", "end"]:
    n = int(2.0 * SR); put(noise(2.0, 3000, 9000) * np.linspace(0, 1, n) ** 3, at(k) - 2.0, 0.02, 0, M)
duck = np.ones(N)
for a, b in ((EV["drop"] - 0.2, EV["drop"] + 1.0), (EV["bows"] - 0.2, EV["bows"] + 1.5), (EV["cracks"] - 0.2, EV["cracks"] + 1.2), (EV["shoved"] - 0.4, EV["shoved"] + 2.8)):
    duck = np.minimum(duck, 1 - 0.65 * win(a, b, 0.25))
M *= duck[None, :]
put(pad(mt(38), 6, 0.16), at("end") + L["end"][1] - 1.5, 1.0, 0, M); put(pad(mt(50), 6, 0.07), at("end") + L["end"][1] - 1.5, 1.0, 0, M)

def wr(name, buf):
    buf = buf / max(1.0, np.abs(buf).max() / 0.95)
    w = wave.open(name, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(buf.T, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
wr("extra.wav", out); wr("music.wav", M * 0.9)
print("extra.wav music.wav", round(N / SR, 1))
