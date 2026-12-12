# Sound design for the engine film, synthesized (no samples), from sfx_cues.json (dumped from story.js by dump_theta.cjs,
# so every sound sits on the frame that causes it): a full combustion bang for EVERY cylinder firing on screen
# (sharp crack + low thump + rumble + exhaust rush; shorter when they come fast), the can's slowed-down boom and the
# lid's landing, the three piston-demo blasts, the igniter crackle, the coil arc, the starter, the radiator fan.
# Rules (VIDEO_PLAYBOOK): no metallic ring or rattle, only a slight bass lift. Writes extra.wav (48 kHz stereo);
# kit/synth.py mixes it with the bed and the voice.
import json, wave
import numpy as np

SR = 48000
CUES = json.load(open("sfx_cues.json"))
DUR = json.load(open("vo/lines.json"))["duration"]
N = int(DUR * SR) + SR
out = np.zeros((2, N))
rng = np.random.default_rng(7)


def lp(x, fc):   # one-pole low-pass, run twice (12 dB/oct)
    a = np.exp(-2 * np.pi * fc / SR)
    for _ in range(2):
        y = np.empty_like(x); z = 0.0
        b = 1 - a
        # vectorised IIR via scipy-free cumulative trick is unstable; plain loop on short signals is fine
        for i in range(len(x)):
            z = b * x[i] + a * z; y[i] = z
        x = y
    return x


try:
    from scipy.signal import butter, sosfilt
    def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    def lpf(x, fc, order=2): return sosfilt(butter(order, fc, "lowpass", fs=SR, output="sos"), x)
    def hpf(x, fc, order=2): return sosfilt(butter(order, fc, "highpass", fs=SR, output="sos"), x)
except ImportError:
    def lpf(x, fc, order=2): return lp(x, fc)
    def hpf(x, fc, order=2): return x - lp(x, fc)
    def bp(x, lo, hi, order=2): return lpf(hpf(x, lo), hi)


def env(n, a, k):   # attack a (s), exponential decay rate k (1/s)
    t = np.arange(n) / SR
    return np.clip(t / max(a, 1e-4), 0, 1) * np.exp(-k * t), t


def bang(weight=1.0, tail=1.0):
    """One combustion bang. weight: size (1 = hero, slowed-down), tail: 0..1 length scale (shorter when firings come fast)."""
    L = int(SR * (0.12 + 0.6 * tail))
    nz = rng.standard_normal(L)
    # 1) crack: the pressure front, a few ms of bright noise
    e, t = env(L, 0.0004, 380)
    crack = bp(nz, 900, 5000) * e * 0.55
    # 2) thump: a falling low tone (the chamber's punch), no ring: it dies within ~0.25 s
    f = 42 + 95 * np.exp(-t * 30)
    e2, _ = env(L, 0.002, 9 + 14 * (1 - tail))
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * e2 * 1.0
    # 3) rumble: low noise body
    e3, _ = env(L, 0.004, 6 + 16 * (1 - tail))
    rumble = lpf(rng.standard_normal(L), 220) * e3 * 2.2
    # 4) exhaust rush: the gas leaving, a breath of mid noise slightly after the crack
    e4, _ = env(L, 0.02, 14 + 10 * (1 - tail))
    rush = bp(rng.standard_normal(L), 250, 1400) * e4 * 0.35
    s = crack + thump + rumble * (0.6 + 0.4 * weight) + rush
    s = np.tanh(s * (1.2 + 0.8 * weight)) * weight
    fade = np.clip((L - np.arange(L)) / (0.03 * SR), 0, 1)
    return s * fade


def put(sig, t0, g=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i >= N or g <= 0: return
    if i < 0: sig, i = sig[-i:], 0
    s = sig[: N - i] * g
    out[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41
    out[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41


fires = sorted([c for c in CUES if c["k"] == "fire"], key=lambda c: c["t"])
HERO = {"valves", "cam", "s1", "s2", "s3", "s4", "spark", "four", "hook", "count", "fly"}
for j, c in enumerate(fires):
    nxt = fires[j + 1]["t"] - c["t"] if j + 1 < len(fires) else 1.0
    prv = c["t"] - fires[j - 1]["t"] if j else 1.0
    gap = min(nxt, prv)
    tail = float(np.clip((gap - 0.06) / 0.6, 0.08, 1.0))          # a bang never smears into the next one
    weight = 1.0 if c["n"] == 1 else 0.85
    g = 0.95 if c["key"] in HERO else 0.7                           # under the system explanations the bangs sit a little lower
    if c["key"] == "s3": weight, g, tail = 1.25, 1.1, 1.0            # "Spark!": the power stroke, the biggest single bang
    if c["key"] in ("end", "waste"): g = 0.5
    pan = 0.0 if c["n"] == 1 else (-0.35, -0.12, 0.12, 0.35)[c["cyl"]]   # cylinder 1 (front) left … 4 right, as on screen
    put(bang(weight, tail), c["t"], g, pan)

for c in CUES:
    k, t0 = c["k"], c["t"]
    if k == "boom":   # the can, shown 4× slowed: a deep, long whump (slowed sound drops in pitch and stretches)
        L = int(2.6 * SR); e, t = env(L, 0.003, 2.2)
        f = 26 + 60 * np.exp(-t * 6)
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * e * 1.2
        rum = lpf(rng.standard_normal(L), 160) * env(L, 0.01, 1.6)[0] * 3.0
        crack = bp(rng.standard_normal(L), 400, 2600) * env(L, 0.0008, 60)[0] * 0.7
        flame = bp(rng.standard_normal(L), 200, 900) * np.sin(np.pi * np.clip(t / 1.4, 0, 1)) ** 2 * 0.35   # the flame's roar, slowed
        put(np.tanh((body + rum + crack + flame) * 1.6) * 1.15, t0)
    elif k == "clank":   # the tin lid lands on the floor: dull taps, damped (no ring), three small bounces
        for d, g in ((0.0, 0.5), (0.11, 0.28), (0.19, 0.15), (0.24, 0.08)):
            L = int(0.09 * SR); e, t = env(L, 0.0005, 70)
            s = bp(rng.standard_normal(L), 700, 3200) * e + np.sin(2 * np.pi * 180 * t) * np.exp(-t * 60) * 0.4
            put(s, t0 + d, g, 0.15)
    elif k == "drip":
        L = int(0.05 * SR); t = np.arange(L) / SR
        put(np.sin(2 * np.pi * np.cumsum(700 + 900 * t / 0.05) / SR) * np.exp(-t * 90), t0, 0.12)
    elif k in ("canspark", "arc"):   # high-voltage crackle: sharp clicks with jitter
        until = c["until"]; tt = t0
        while tt < until:
            L = int(0.012 * SR); e, _ = env(L, 0.0002, 700)
            put(hpf(rng.standard_normal(L), 2500) * e, tt, 0.22 if k == "canspark" else 0.12, rng.uniform(-0.2, 0.2))
            tt += rng.uniform(0.02, 0.07) if k == "canspark" else rng.uniform(0.05, 0.16)
    elif k == "blast":   # the piston demo: a bang in the closed tin
        put(bang(1.15, 0.9), t0, 1.0)
    elif k in ("scrape", "slide"):
        L = int(c["dur"] * SR); t = np.arange(L) / SR
        s = bp(rng.standard_normal(L), 300 if k == "scrape" else 500, 1200) * np.sin(np.pi * t / c["dur"]) ** 2
        put(s, t0, 0.08)
    elif k == "starter":   # motor whine (pinion teeth) with the chug of each compression stroke
        L = int((c["until"] - t0) * SR); t = np.arange(L) / SR
        ramp = np.clip(t / 0.35, 0, 1)
        f = 25 + 85 * ramp
        ph = np.cumsum(f) / SR
        saw = lpf(2 * (ph % 1) - 1, 900)
        chug = 0.55 + 0.45 * np.abs(np.sin(np.pi * np.cumsum(320 * ramp / 180) / SR))
        s = (saw * 0.5 + lpf(rng.standard_normal(L), 600) * 0.25) * chug * np.clip((L - np.arange(L)) / (0.08 * SR), 0, 1)
        put(s, t0, 0.5, -0.25)
    elif k == "fan":
        L = int((c["until"] - t0) * SR); t = np.arange(L) / SR
        s = bp(rng.standard_normal(L), 200, 2500) * np.clip(t / 0.6, 0, 1) * np.clip((L - np.arange(L)) / (0.4 * SR), 0, 1)
        put(s, t0, 0.07, -0.3)

# slight bass shelf only, then level
low = lpf(out, 120, 2) if out.ndim == 1 else np.stack([lpf(out[0], 120, 2), lpf(out[1], 120, 2)])
out = out + 0.25 * low
out = out[:, : int(DUR * SR)]
out *= 0.7 / max(1e-6, np.abs(out).max())
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s,", len(fires), "bangs")
