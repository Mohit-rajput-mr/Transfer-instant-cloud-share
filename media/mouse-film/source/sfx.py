# Sound design for the mouse film, synthesized (no samples), from sfx_cues.json (dumped from story.js by dump_cues.cjs,
# so every sound sits on the frame that causes it): soft shutter ticks for the sensor's frames, the flip, the LED hum,
# the microswitch's crisp snap down and lighter snap back, the scroll wheel's detent ticks, report blips, the ball
# mouse's rolling rumble, and a low "lost" tone on glass. No metallic ring; slight bass lift only (VIDEO_PLAYBOOK).
# Writes extra.wav (48 kHz stereo); kit/synth.py mixes it with the bed and the voice.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
CUES = json.load(open("sfx_cues.json"))
DUR = json.load(open("vo/lines.json"))["duration"]
N = int(DUR * SR) + SR
out = np.zeros((2, N))
rng = np.random.default_rng(11)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
hpf = lambda x, fc: sosfilt(butter(2, fc, "highpass", fs=SR, output="sos"), x)


def env(n, a, k):
    t = np.arange(n) / SR
    return np.clip(t / max(a, 1e-4), 0, 1) * np.exp(-k * t), t


def put(sig, t0, g=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i >= N or g <= 0: return
    if i < 0: sig, i = sig[-i:], 0
    s = sig[: N - i] * g
    out[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41
    out[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41


def snap(bright=1.0, body=1.0):   # a microswitch: a 2-ms crack, a plastic knock and a tiny body thump
    L = int(0.08 * SR); e, t = env(L, 0.0002, 900)
    crack = hpf(rng.standard_normal(L), 2500) * e * 0.9 * bright
    knock = bp(rng.standard_normal(L), 900, 3500) * env(L, 0.0004, 160)[0] * 0.6
    thump = np.sin(2 * np.pi * 140 * t) * np.exp(-t * 70) * 0.5 * body
    return np.tanh((crack + knock + thump) * 1.4)


for c in CUES:
    k, t0 = c["k"], c["t"]
    if k == "shutter":   # the sensor's frames: soft ticks (it is silent in reality; this is the film's pulse)
        L = int(0.025 * SR); e, _ = env(L, 0.0003, 400)
        put(bp(rng.standard_normal(L), 3000, 9000) * e, t0, 0.08, rng.uniform(-0.15, 0.15))
    elif k == "flip":    # the mouse turned over: a short whoosh + the body set down
        L = int(0.7 * SR); t = np.arange(L) / SR
        put(bp(rng.standard_normal(L), 300, 2400) * np.sin(np.pi * np.clip(t / 0.6, 0, 1)) ** 2, t0, 0.18)
        put(snap(0.2, 1.3), t0 + 0.85, 0.25)
    elif k == "ledon":   # the LED: a faint electrical swell
        L = int(1.4 * SR); t = np.arange(L) / SR
        put((np.sin(2 * np.pi * 220 * t) * 0.5 + np.sin(2 * np.pi * 330 * t) * 0.3) * np.clip(t / 0.25, 0, 1) * np.exp(-t * 2.4), t0, 0.06)
    elif k == "down":    # the snap you hear and feel: the hero sound
        put(snap(1.0, 1.0), t0, 0.75)
    elif k == "up":      # the strip springing back: lighter, higher
        put(snap(0.7, 0.4), t0, 0.42)
    elif k == "tick":    # scroll-wheel detent: a small dry tick
        L = int(0.02 * SR); e, t = env(L, 0.0002, 600)
        put(bp(rng.standard_normal(L), 1500, 6000) * e + np.sin(2 * np.pi * 420 * t) * np.exp(-t * 300) * 0.3, t0, 0.22, -0.1)
    elif k == "blip":    # one report sent: a soft digital blip
        L = int(0.04 * SR); t = np.arange(L) / SR
        put(np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 90) * np.clip(t / 0.002, 0, 1), t0, 0.07, rng.uniform(-0.2, 0.2))
    elif k == "roll":    # the rubber ball rolling: a low grainy rumble with roller clicks
        L = int((c["until"] - t0) * SR); t = np.arange(L) / SR
        s = lpf(rng.standard_normal(L), 380) * (0.7 + 0.3 * np.sin(2 * np.pi * 1.3 * t)) * np.clip(t / 0.4, 0, 1) * np.clip((L - np.arange(L)) / (0.4 * SR), 0, 1)
        put(s, t0, 0.35)
        tt = t0 + 0.2
        while tt < c["until"] - 0.2:
            Lc = int(0.015 * SR); e, _ = env(Lc, 0.0003, 500); put(bp(rng.standard_normal(Lc), 1200, 4000) * e, tt, 0.07, 0.2); tt += rng.uniform(0.09, 0.16)
    elif k in ("whoosh", "glide"):   # the long zoom in / the mouse slid across: a soft air rush
        L = int(c["dur"] * SR); t = np.arange(L) / SR
        s = bp(rng.standard_normal(L), 250 if k == "whoosh" else 600, 2200 if k == "whoosh" else 3000) * np.sin(np.pi * t / c["dur"]) ** 2
        put(s, t0, 0.2 if k == "whoosh" else 0.06)
    elif k == "lost":    # nothing to track: a low falling tone
        L = int(0.9 * SR); t = np.arange(L) / SR
        f = 220 * np.exp(-t * 0.9)
        put(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3) * np.clip(t / 0.02, 0, 1), t0, 0.15)

low = np.stack([lpf(out[0], 120), lpf(out[1], 120)])
out = out + 0.25 * low
out = out[:, : int(DUR * SR)]
out *= 0.7 / max(1e-6, np.abs(out).max())
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s,", len(CUES), "cues")
