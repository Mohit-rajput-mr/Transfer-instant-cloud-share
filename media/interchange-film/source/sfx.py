# Sound design for the interchange film, synthesized (no samples), from sfx_cues.json (dumped from story.js by dump_cues.cjs,
# so every sound follows the picture): the road roar rises with the cars near the camera and falls with its height, the
# cabin hum when we ride in the car, a pass-by for each car that goes close to the camera (louder and slower for trucks),
# a soft air rush for each build sweep, and a tape-like rewind. No metallic ring; slight bass lift only (VIDEO_PLAYBOOK).
# Writes extra.wav (48 kHz stereo); kit/synth.py mixes it with the bed and the voice.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
CUES = json.load(open("sfx_cues.json"))
DUR = json.load(open("vo/lines.json"))["duration"]
N = int(DUR * SR) + SR
out = np.zeros((2, N))
rng = np.random.default_rng(7)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)


def put(sig, t0, g=1.0, pan=0.0):
    i = int(round(t0 * SR))
    if i >= N or g <= 0: return
    if i < 0: sig, i = sig[-i:], 0
    s = sig[: N - i] * g
    out[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41
    out[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41


def brown(n):
    x = np.cumsum(rng.standard_normal(n)); x -= lpf(x, 8); return x / (np.abs(x).max() + 1e-9)


# continuous layers from the amb samples (every 0.2 s), interpolated to audio rate
A = [c for c in CUES if c["k"] == "amb"]
ta = np.array([c["t"] for c in A]); tt = np.arange(N) / SR
near = np.interp(tt, ta, [min(1.0, c["n"] / 10) for c in A])
high = np.interp(tt, ta, [c["h"] for c in A])
car = np.interp(tt, ta, [c["car"] for c in A])
roar = lpf(brown(N), 900) + 0.25 * bp(rng.standard_normal(N), 300, 1400)
gRoar = (0.06 + 0.55 * near) / (1 + high / 35) * (1 - car)
cab = lpf(brown(N), 160) * 1.2 + 0.18 * bp(rng.standard_normal(N), 180, 520) + 0.05 * np.sin(2 * np.pi * 52 * tt)
gCab = 0.32 * car
wind = bp(rng.standard_normal(N), 180, 900) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.13 * tt + 1))
gWind = 0.05 * np.clip((high - 50) / 60, 0, 1) * (1 - car)
bed = roar * gRoar + cab * gCab + wind * gWind
out[0] += bed; out[1] += np.roll(bed, 240)   # a 5-ms offset: a little width

inCar = lambda t: np.interp(t, ta, [c["car"] for c in A])
for c in CUES:
    k, t0 = c["k"], c["t"]
    if k == "pass" and inCar(t0) < 0.4:   # a car going by: a band of road noise that swells and fades, with a slight pitch fall
        w = 0.9 if c["truck"] else 0.55; L = int(w * 2.4 * SR); t = np.arange(L) / SR - w * 1.2
        e = np.exp(-(t / (w * 0.45)) ** 2)
        lo = 160 if c["truck"] else 260
        s = bp(rng.standard_normal(L), lo, lo * 6) * e * (1 + 0.3 * np.tanh(-t / 0.2))
        put(s, t0 - w * 1.2, (0.42 if c["truck"] else 0.26) / (1 + c["d"] / 7), c["pan"])
    elif k == "sweep":   # the road builds itself: a soft rising air rush and a low settle at the end
        L = int(c["dur"] * SR); t = np.arange(L) / SR
        s = bp(rng.standard_normal(L), 350, 3000) * np.sin(np.pi * t / c["dur"]) ** 2
        put(s, t0, 0.16)
        Ls = int(0.6 * SR); ts = np.arange(Ls) / SR
        put(np.sin(2 * np.pi * 62 * ts) * np.exp(-ts * 7) * np.clip(ts / 0.02, 0, 1), t0 + c["dur"] * 0.85, 0.18)
    elif k == "rewind":  # time runs back: a fluttering, falling rush
        L = int(c["dur"] * SR); t = np.arange(L) / SR
        s = bp(rng.standard_normal(L), 500, 4500) * (0.6 + 0.4 * np.sin(2 * np.pi * (14 - 8 * t / c["dur"]) * t)) * np.sin(np.pi * t / c["dur"]) ** 1.5
        put(s, t0, 0.14)

low = np.stack([lpf(out[0], 120), lpf(out[1], 120)])
out = out + 0.25 * low
out = out[:, : int(DUR * SR)]
out *= 0.7 / max(1e-6, np.abs(out).max())
with wave.open("extra.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(out.T, -1, 1) * 32767).astype(np.int16).tobytes())
print("extra.wav", round(DUR, 2), "s,", len(CUES), "cues")
