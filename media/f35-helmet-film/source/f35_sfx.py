# F-35 helmet — sound design. Synthesised from the physics of each source (no samples); every time is copied from the
# formula story.js uses for that picture (at / fr / headYaw / scan rings / counter).
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); rng = np.random.default_rng(35)
at = lambda k: L[k]["at"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
clamp = lambda x, a=0.0, b=1.0: np.minimum(b, np.maximum(a, x))
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(clamp(x))
prog = lambda t, a, b: clamp((t - a) / (b - a))
out = np.zeros((2, N)); T = np.arange(N) / SR
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) < 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]
    out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.6); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.6)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
noise = lambda n: rng.standard_normal(n)
def tone(f, d, a=0.004, dec=0.15, g=0.25):
    n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt) * env(n, a, dec) * g
def whoosh(d=0.7, lo=250, hi=5000, g=0.3):
    n = int(d * SR); tt = np.arange(n) / SR; return filt(noise(n), lo, hi) * np.sin(np.pi * tt / d) ** 2 * g
def gate(a, b, fade=0.25):   # 0..1 over [a, b] with soft edges, sample-accurate
    return clamp((T - a) / fade) * clamp((b - T) / fade)

# ---- 1. inside the cockpit: F135 cruise heard through the canopy = low broadband rumble + air-conditioning hiss +
#         a faint compressor whine (blade-pass ≈ 1.9 kHz, slowly wandering), panel buzz. Gated to the interior shots.
inside = [(fr("hook", 0.4), at("jet")), (at("seat"), at("why")), (at("keep"), at("scan")), (at("loop"), at("end"))]
g_in = sum(gate(a, b) for a, b in inside)
rumble = filt(noise(N), 25, 260) * 0.55 + filt(noise(N), 300, 1200) * 0.06
hiss = filt(noise(N), 2500, 9000) * 0.05
whine = np.sin(2 * np.pi * np.cumsum(1900 + 25 * np.sin(T * 0.37)) / SR) * 0.012
cab = (rumble + hiss + whine) * g_in
out += np.stack([cab, filt(noise(N), 25, 260) * 0.55 * g_in + hiss * 0.9 + whine])  # decorrelated L/R rumble

# ---- 2. outside, the hook (first 40 %): wind over the canopy + the engine behind; slight buffet = the camera shake
g_out = gate(0, fr("hook", 0.4), 0.3)
wind = filt(noise(N), 150, 3500) * (0.35 + 0.1 * np.sin(T * 7.3)) * g_out
out += np.stack([wind, filt(noise(N), 150, 3500) * 0.35 * g_out])

# ---- 3. the flyby (jet line): camera at (16, −4.5, z) beside the jet, z = −70 → +45 m with ease() over [at(jet), at(six)+0.3].
#         Level = 1/r², pitch = Doppler of the camera–jet closing speed (c = 343 m/s), roar = low-passed noise + combustion crackle.
a0, a1 = at("jet"), at("six") + 0.3
x = clamp((T - a0) / (a1 - a0)); ez = np.where(x < 0.5, 4 * x ** 3, 1 - (-2 * x + 2) ** 3 / 2); z = -70 + 115 * ez   # hd.js ease()
r = np.sqrt(z ** 2 + 16 ** 2 + 4.5 ** 2); vr = np.gradient(r) * SR      # radial speed (m/s), negative = approaching
fb = gate(a0 - 0.3, a1 + 1.5, 0.6) * (16 / r) ** 1.2
dopp = 343 / (343 + np.clip(vr, -300, 300))
roar = filt(noise(N), 40, 900) * 1.0 + filt(noise(N), 900, 4000) * 0.35
# Doppler: resample the roar along a warped time axis
idx = np.clip(np.cumsum(dopp), 0, N - 1); roar_d = np.interp(idx, np.arange(N), roar)
crack = (rng.random(N) < 0.002) * rng.standard_normal(N) * 3; crack = filt(crack, 300, 6000)
fly = (roar_d + crack * 0.3) * fb * 0.9
pan = np.clip(-z / 30, -1, 1)
out[0] += fly * (1 - pan * 0.5); out[1] += fly * (1 + pan * 0.5)
# the "why" flyby (camera follows, constant distance): steady distant roar
g_why = gate(at("why"), at("keep"), 0.4); out += np.stack([filt(noise(N), 40, 1200) * 0.3 * g_why] * 2)

# ---- 4. six / das: macro on the aperture (a soft electronic tick when its glow lights), then the five others light
for i in range(6):
    t0 = fr("six", 0.35) if i == 5 else fr("das", 0.05 + i * 0.1)
    place(tone(2400 + i * 180, 0.4, 0.002, 0.08, 0.16), t0, pan=(i - 2.5) * 0.25)

# ---- 5. holo space (updown → pick): low drone; each DAS cone opens with a rising chirp at its kc() start;
#         the sphere stitches together (granular shimmer); the 40° × 30° piece locks (two-tone beep)
ha, hb = at("updown"), at("seat")
drone = (np.sin(2 * np.pi * 55 * T) * 0.5 + np.sin(2 * np.pi * 82.4 * T) * 0.3 + filt(noise(N), 60, 400) * 0.3) * gate(ha, hb, 0.6) * 0.12
out += np.stack([drone, drone])
starts = [fr("updown", 0.1), fr("updown", 0.35), fr("updown", 0.45), fr("updown", 0.7), fr("sides", 0.15), fr("sides", 0.45)]
for i, s in enumerate(starts):
    n = int(0.5 * SR); tt = np.arange(n) / SR; f = 500 + 900 * tt / 0.5
    place(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.02, 0.2) * 0.12 + whoosh(0.5, 800, 6000, 0.08), s, pan=(-1) ** i * 0.4)
ss = at("sphere") - 0.3; n = int(2.2 * SR); sh = np.zeros(n)
for k in range(140):
    c = int(rng.uniform(0, 2.0) * SR); m = int(0.03 * SR)
    if c + m < n: sh[c:c + m] += np.sin(2 * np.pi * rng.uniform(2000, 6000) * np.arange(m) / SR) * env(m, 0.002, 0.008)
place(sh * 0.05 * np.linspace(0.3, 1, n), ss)
place(tone(1320, 0.25, 0.003, 0.08, 0.2), fr("pick", 0.15)); place(tone(1760, 0.4, 0.003, 0.12, 0.2), fr("pick", 0.15) + 0.12)

# ---- 6. seat: the transmitter's AC magnetic field (FL.uK ramps fr .2 → .6) — a clean hum with a slow beat
hs = smooth(prog(T, fr("seat", 0.2), fr("seat", 0.6))) * gate(at("seat"), at("proj"), 0.4)
hum = (np.sin(2 * np.pi * 120 * T) + 0.5 * np.sin(2 * np.pi * 240.7 * T) + 0.2 * np.sin(2 * np.pi * 360 * T)) * (0.8 + 0.2 * np.sin(T * 2 * np.pi * 0.7))
out += np.stack([hum * hs * 0.06] * 2)
# sensors: the head-angle readout ticks every 2° of headYaw = −38·smooth(prog(t, fr .25, fr .7))
yaw = 38 * smooth(prog(T, fr("sensors", 0.25), fr("sensors", 0.7))); yaw[(T < at("sensors")) | (T >= at("proj"))] = 0
steps = np.floor(yaw / 2); ticks = np.nonzero(np.diff(steps) > 0)[0]
for i in ticks: place(tone(3200, 0.05, 0.0005, 0.006, 0.12), i / SR, pan=-0.3)

# ---- 7. projectors power up (beam k: fr .25 → .6): a rising electrical whine + fan; fov cards land (two clicks)
pa, pb = fr("proj", 0.25), fr("proj", 0.6); n = int((at("down") - pa) * SR); tt = np.arange(n) / SR
k = np.clip(tt / (pb - pa), 0, 1); f = 300 + 2700 * k ** 2
place(np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.02 + 0.05 * k) * np.clip((len(tt) / SR - tt) / 0.4, 0, 1) + filt(noise(n), 400, 3000) * 0.02 * k, pa)
place(tone(2000, 0.08, 0.0005, 0.01, 0.2), fr("fov", 0.05)); place(tone(2400, 0.08, 0.0005, 0.01, 0.2), fr("fov", 0.05) + 0.12)

# ---- 8. the jet burns away (hook fr .4, down fr .3, loop fr .3): a soft air-whoosh + the IR sensor "bloom" (filtered sweep)
for t0 in (fr("hook", 0.4), fr("down", 0.3), fr("loop", 0.3)):   # the dissolve ring starts
    place(whoosh(1.2, 200, 3000, 0.35), t0 - 0.2); n = int(1.0 * SR); tt = np.arange(n) / SR
    place(np.sin(2 * np.pi * np.cumsum(180 + 600 * tt) / SR) * env(n, 0.15, 0.5) * 0.08, t0)
# tail window opens (k: fr .35 → .6)
place(whoosh(1.0, 300, 4000, 0.25), fr("tail", 0.33))

# ---- 9. symbology: soft HUD beeps as the symbols come up, then a target box lock
for i, d in enumerate([0.05, 0.12, 0.2, 0.3]): place(tone(1800 + i * 200, 0.12, 0.001, 0.03, 0.12), fr("symb", d), pan=0.2)
place(tone(2600, 0.2, 0.001, 0.05, 0.14), fr("symb", 0.6)); place(tone(2600, 0.2, 0.001, 0.05, 0.14), fr("symb", 0.6) + 0.15)

# ---- 10. lag: the picture drags (head swings 55·sin(1.6 u)): a smeared swish on every swing; predict: a crisp lock
for key in ("lag", "predict"):
    u0 = at("keep"); t = at(key)
    while t < (at("predict") if key == "lag" else at("scan")):
        place(whoosh(0.6, 500 if key == "lag" else 1500, 4000, 0.12 if key == "lag" else 0.06), t, pan=0.4 * np.sign(np.cos((t - u0) * 1.6)))
        t += np.pi / 1.6
place(tone(2200, 0.2, 0.001, 0.05, 0.15), fr("predict", 0.2))

# ---- 11. the head scan: two laser rings (structured light) — a buzz whose pitch follows ring height,
#          ry = lerp(top, bot, 0.5 − 0.5·cos(u·2π·1.5)), u over [at(scan), at(cost)]
sa, sb = at("scan"), at("cost"); g = gate(sa, sb, 0.3); u = np.clip((T - sa) / (sb - sa), 0, 1)
pos = 0.5 - 0.5 * np.cos(u * 2 * np.pi * 1.5)
buzz = np.sin(2 * np.pi * np.cumsum(420 + 260 * (1 - pos)) / SR); buzz = np.sign(buzz) * np.abs(buzz) ** 0.3
out += np.stack([filt(buzz, 300, 3000) * g * 0.035] * 2)
place(tone(3000, 0.3, 0.001, 0.08, 0.1), sb - 0.25)

# ---- 12. cost: the counter rolls to $399,000/400,000 (ticks), a soft register chime when it lands
for i in range(24): place(tone(2600, 0.04, 0.0005, 0.005, 0.08), fr("cost", 0.05) + i * (L["cost"]["dur"] * 0.5) / 24)
place(tone(1568, 1.0, 0.003, 0.35, 0.18) + tone(2093, 1.0, 0.003, 0.3, 0.12), fr("cost", 0.58))

out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
