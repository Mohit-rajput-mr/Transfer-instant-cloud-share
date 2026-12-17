# Sound design for the chip film, synthesized (no samples), timed from the voice (vo/lines.json) and the picture's own
# beat times in chip.py. Writes extra.wav (effects) and music.wav (a calm, curious synth bed), 48 kHz stereo, for kit/synth.py.
# Beach: waves and wind. Into the grain / the atoms: soft whooshes. Furnace: a deep roar with arc crackle. Puller: a low
# machine hum. Saw: the wire's thin whine. Fab: filtered air. EUV: tin drops ticking, two laser zaps, the plasma's bloom.
# Nano: the etch plasma hiss, step ticks while the counter runs, switch clicks. Counter: a rising tick run. Wires: hum.
# Maths: bit blips. Data centre: fans. End: waves again.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
d_ = json.load(open("vo/lines.json")); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(11)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
hpf = lambda x, fc: sosfilt(butter(2, fc, "highpass", fs=SR, output="sos"), x)
norm = lambda a: a / (np.abs(a).max() + 1e-9)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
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
    w = np.zeros(N); w[max(0, int(a * SR)):min(N, int(b * SR))] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)
def bed(lo, hi, a, b, g, fade=0.4, mod=None):
    x = norm(bp(rng.standard_normal(N), lo, hi)) * win(a, b, fade) * g
    if mod is not None: x *= mod
    put(x, 0, 1.0, -0.15); put(np.roll(x, 7000), 0, 1.0, 0.15)
def whoosh(t0, d=1.2, g=0.16): put(noise(d, 200, 5000) * np.linspace(0, 1, int(d * SR)) ** 2 * env(int(d * SR), 0.05, 0.2), t0 - d * 0.8, g)

# the handoffs between scales (same times as chip.py's state())
h1 = T["quartz"] + 2.4; h2 = T["furnace"] + 0.05; h5 = E["pull"] - 2.3; h7 = E["ingot"] + 0.5; h9 = T["dust"] + 0.1; h10 = E["dust"] + 0.4
h11 = T["tin"] + 1.6; h12 = T["euv"] + 1.6; h13 = E["mask"] + 0.3; h14 = T["switch"]; h16 = E["wires"] + 0.3; h17 = E["dies"] + 0.6
h18 = E["matrix"] + 0.4; h19 = T["end"] + 2.6
for h in (h1, h5, h10, h12, h13, h14, h16, h17, h18): whoosh(h)

# ---- beach: waves (slow swells of filtered noise) and wind, at the start and the end
swell = 0.5 + 0.5 * np.sin(2 * np.pi * tt / 6.5) ** 2
beach = win(0, h1, 0.6) + win(h19 - 0.3, dur + 1, 0.8)
bed(200, 1800, 0, dur + 1, 0.06, 0.5, swell * beach); bed(1500, 6000, 0, dur + 1, 0.02, 0.5, swell ** 3 * beach)
bed(100, 700, 0, dur + 1, 0.02, 0.5, beach)
for t0 in np.arange(1.0, h1, 3.2): put(noise(1.8, 1500, 7000) * env(int(1.8 * SR), 0.1, 0.8) * dec(1.8, 1.2), t0, 0.03, rng.uniform(-0.5, 0.5))   # foam fizz
# grains trickling in his hand
for k in range(60): put(noise(0.02, 3000, 9000) * dec(0.02, 120), 2.0 + rng.uniform(0, 3), rng.uniform(0.01, 0.04), rng.uniform(-0.3, 0.3))

# ---- furnace: a deep roar with the arcs crackling
fu = win(h2 - 0.2, T["pure"] + 0.2, 0.4)
bed(40, 300, 0, dur, 0.16, 0.4, fu * (0.8 + 0.2 * np.sin(2 * np.pi * tt * 0.7)))
for t0 in np.sort(rng.uniform(h2, T["pure"], 70)): put(noise(0.03, 1500, 8000) * dec(0.03, 140), t0, rng.uniform(0.02, 0.08), rng.uniform(-0.6, 0.6))
put(noise(0.7, 300, 3000) * env(int(0.7 * SR), 0.1, 0.6), E["furnace"] - 0.4, 0.08)   # CO gas leaving: a breath out

# ---- the puller: a steady low machine hum, a faint high whine of the lift motor while it pulls
pu = win(T["melt"] - 0.4, h5, 0.4) + win(E["pull"] + 0.6, h7, 0.3)
put((0.6 * tone(100, dur) + 0.3 * tone(200, dur) + 0.15 * tone(300, dur))[:N] * pu[: int(dur * SR)] * 0.03, 0, 1.0)
put(tone(1240, dur)[:N] * win(T["pull"], h5, 0.5)[: int(dur * SR)] * 0.006, 0, 1.0, 0.3)
put(noise(0.25, 800, 4000) * dec(0.25, 20), T["melt"] + 2.4, 0.05)   # the seed touches: a soft hiss

# ---- the wire saw: a thin whine and a wet hiss while the wires run
sw = win(h7, T["slice"] + 2.8, 0.3)
put((tone(2350, dur) + 0.5 * tone(4700, dur))[:N] * sw[: int(dur * SR)] * 0.008, 0, 1.0, -0.2)
bed(2000, 8000, 0, dur, 0.035, 0.3, sw)
for j in range(12): put(noise(0.05, 2000, 7000) * dec(0.05, 60), T["slice"] + 2.8 + j * 0.07, 0.04, 0.4 - j * 0.06)   # wafers fanning: a riffle
put(tone(2637, 1.6) * dec(1.6, 2.5) * 0.5 + tone(3951, 1.6) * dec(1.6, 3.5) * 0.25, T["slice"] + 4.0, 0.05)              # the mirror wafer: a glint

# ---- the fab: filtered air from the ceiling everywhere, quieter inside the machine
fab = win(h9 - 4.5, h9, 0.4) + win(h10, h11, 0.4) + win(h12, h13, 0.4)
bed(150, 2500, 0, dur, 0.05, 0.4, fab)
bed(50, 200, 0, dur, 0.06, 0.4, win(T["asml"], h11, 0.5) + win(h12, h13, 0.5))   # the scanner's low rumble

# ---- tin drops: ticks speeding up, the two laser pulses (a zap), the plasma's bloom, the light streaming out
tp = T["laser"] + 1.0; tm = T["laser"] + 3.0
for t0 in np.arange(h11, tp, 0.18): put(tone(3200, 0.03) * dec(0.03, 150), t0, 0.04, 0.2)
def zap(t0, g):
    put(sweep(4200, 600, 0.22) * dec(0.22, 12), t0, g, -0.3); put(noise(0.15, 1000, 8000) * dec(0.15, 25), t0, g * 0.6, -0.3)
zap(tp - 0.05, 0.12); zap(tm - 0.05, 0.2)
put(norm(lpf(rng.standard_normal(int(2.5 * SR)), 400)) * dec(2.5, 1.6), tm, 0.35)                     # plasma: a deep bloom
put(noise(2.0, 2000, 9000) * env(int(2.0 * SR), 0.05, 0.6), tm + 0.05, 0.05)
put((tone(880, 4.0) + 0.7 * tone(1318.5, 4.0) + 0.5 * tone(1760, 4.0)) * env(int(4.0 * SR), 0.3, 0.5) * (0.6 + 0.4 * tone(5.5, 4.0)), T["euv"], 0.015)   # EUV shimmer
for t0 in (T["mirror"] + 0.3, T["mask"] + 0.4, T["mask"] + 2.6): put(tone(2093, 1.2) * dec(1.2, 3), t0, 0.03, rng.uniform(-0.4, 0.4))   # light bouncing: pings
# the wafer printed field by field (chip.py: done = 2.5u + 55u^3 from T.mask+3.4 to h13): a soft stage click per field
tq = T["mask"] + 3.4; uu = np.linspace(0, 1, 4000); dn = 2.5 * uu + 55 * uu ** 3
for n in range(1, 57):
    k = int(np.searchsorted(dn, n))
    if k < len(uu): put(tone(2400, 0.02) * dec(0.02, 300) + 0.5 * tone(700, 0.02) * dec(0.02, 200), tq + uu[k] * (h13 - tq), 0.03, rng.uniform(-0.2, 0.2))

# ---- nano: the exposure (a hum), the etch plasma (hiss), the repeat counter (step ticks), the switch (clicks), the bacterium (wet)
put(tone(196, 2.5) * env(int(2.5 * SR), 0.3, 0.4) * 0.5, T["resist"] + 2.2, 0.06)
put(noise(4.5, 1200, 7000) * env(int(4.5 * SR), 0.2, 0.3) * (0.7 + 0.3 * tone(9, 4.5)), T["etch"] + 0.3, 0.06)
for k in range(40):
    t0 = T["repeat"] + 0.6 + k * (E["repeat"] - T["repeat"] - 0.8) / 40
    put(tone(1500 + 15 * k, 0.025) * dec(0.025, 160), t0, 0.04, 0.3)
for t0 in (T["switch"] + 2.2, T["switch"] + 3.4, T["switch"] + 4.6):
    put(norm(hpf(rng.standard_normal(int(0.02 * SR)), 2000)) * dec(0.02, 220) + 0.4 * tone(900, 0.02) * dec(0.02, 200), t0, 0.12)
for t0 in np.arange(T["switch"] + 2.2, E["switch"], 0.22): put(tone(620, 0.08) * dec(0.08, 50), t0, 0.015, -0.3)   # current flowing: a soft pulse
put(noise(2.5, 100, 900) * env(int(2.5 * SR), 0.3, 0.6) * (0.6 + 0.4 * tone(3, 2.5)), T["germ"] + 1.0, 0.05)

# ---- the counter: ticks racing upward
for k in range(60):
    t0 = T["count"] + 0.3 + 3.2 * (k / 60) ** 0.7
    put(tone(1200 + 25 * k, 0.02) * dec(0.02, 200), t0, 0.035, 0.0)
put(tone(1568, 1.2) * dec(1.2, 3) + 0.5 * tone(2349, 1.2) * dec(1.2, 4), T["count"] + 3.6, 0.04)
bed(60, 250, 0, dur, 0.05, 0.4, win(T["wires"], h16, 0.5))   # the wiring: an electric hum

# ---- wafer, saw, package: the dicing blade's whine, the die picked up, the lid closing
put(sweep(3000, 3400, 1.8) * env(int(1.8 * SR), 0.1, 0.2), T["dies"] + 1.6, 0.012, 0.2)
put(noise(0.3, 400, 2500) * dec(0.3, 15), T["dies"] + 3.5, 0.06); put(noise(0.12, 200, 1200) * dec(0.12, 30) + 0.5 * tone(160, 0.12) * dec(0.12, 30), E["dies"] - 0.1, 0.18)

# ---- the maths: bit blips (a little 8-bit motif), the sum chime, the grid's busy shimmer
for i in range(8): put(tone(523.25 * 2 ** (i / 12 * 2), 0.07) * dec(0.07, 40), T["adds"] + 1.6 + i * 0.17, 0.03, -0.4 + i * 0.1)
put(tone(1046.5, 1.0) * dec(1.0, 3) + 0.6 * tone(1568, 1.0) * dec(1.0, 4), T["adds"] + 3.1, 0.04)
for k in range(90): put(tone(rng.choice([1046.5, 1174.7, 1318.5, 1568, 1760]), 0.05) * dec(0.05, 60), T["matrix"] + rng.uniform(0, h18 - T["matrix"]), 0.012, rng.uniform(-0.7, 0.7))

# ---- the data centre: fans, a high whine from the servers
dc = win(h18, h19, 0.4)
bed(100, 1200, 0, dur, 0.09, 0.4, dc); put(tone(3100, dur)[:N] * dc[: int(dur * SR)] * 0.004, 0, 1.0, 0.4)

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music: a calm, curious bed (soft pads in C - Am - F - G), a light pulse from the fab on, lifting at the end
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
    for m in CH[i % 4]: put(pad(nt(m), bar + 1.0, 0.04), t0, 1.0, rng.uniform(-0.3, 0.3), M)
    put(pad(nt(CH[i % 4][0] - 12), bar + 1.0, 0.06), t0, 1.0, 0.0, M)
    t0 += bar; i += 1
pl = lambda f: tone(f, 0.25) * dec(0.25, 14)   # a soft plucked pulse, eighth notes
t0 = T["fab"]; k = 0
while t0 < h19 - 1:
    c = CH[int(t0 // bar) % 4]; put(pl(nt(c[k % 3] + 12)), t0, 0.025 * (1.0 if t0 < h18 else 1.3), (-0.3 if k % 2 else 0.3), M); t0 += bar / 8; k += 1
M *= (1 - 0.6 * win(tm - 0.1, tm + 1.5, 0.3))[None, :]   # the plasma stands alone
wr("extra.wav", out); wr("music.wav", M)
print("extra.wav music.wav", round(N / SR, 1))
