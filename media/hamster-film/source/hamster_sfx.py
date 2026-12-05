# The hamster in the wall — sound design (extra.wav), synthesised from each source's physics.
# Every time comes from sfxt.json, which story.js logs from the same K / T / whip / gait values the picture uses
# (run: LOG=1 RS=0.1 node kit/render.cjs still 0.1 <dir> | grep SFXT > sfxt.json). All times are SCREEN times:
# inside the slow-motion window [K.slow0, K.slow1] story time runs at SLOWK, so the first crack is heard at K.crack1Screen.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); DUR = D["duration"]
X = json.load(open("sfxt.json")); K, T = X["K"], X["T"]
N = int(DUR * SR); rng = np.random.default_rng(5); TT = np.arange(N) / SR
clamp = lambda x, a=0.0, b=1.0: np.minimum(b, np.maximum(a, x))
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    Xf = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: Xf /= 1 + (f / hi) ** order
    if lo: Xf /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(Xf, len(x))
def mx(*xs):   # sum signals of different lengths
    m = max(len(x) for x in xs); o = np.zeros(m)
    for x in xs: o[: len(x)] += x
    return o
def place(sig, t0, g=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N or i0 + len(sig) < 0: return
    j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]
    out[0, j0:j0 + len(s)] += s * g * (1 - pan * 0.6); out[1, j0:j0 + len(s)] += s * g * (1 + pan * 0.6)
def env(n, a, d): tt = np.arange(n) / SR; return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
noise = lambda n: rng.standard_normal(n)
def tone(f, d, a=0.004, dec=0.15, g=0.25): n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * f * tt) * env(n, a, dec) * g
def whoosh(d=0.7, lo=250, hi=5000, g=0.3, rise=False):
    n = int(d * SR); tt = np.arange(n) / SR; s = filt(noise(n), lo, hi) * np.sin(np.pi * tt / d) ** 2
    if rise: s = filt(noise(n), lo, hi) * (tt / d) ** 2 * clamp((d - tt) / 0.03)
    return s * g
def gate(a, b, fade=0.08): return clamp((TT - a) / fade) * clamp((b - TT) / fade)
def reverb(x, rt=0.5, wet=0.3):   # small concrete room: exponentially decaying noise impulse response
    n = int(rt * SR); ir = noise(n) * np.exp(-np.arange(n) / SR * 6.9 / rt); ir = filt(ir, 200, 6000); ir /= np.sqrt((ir ** 2).sum())
    y = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(ir, len(x) + n))[: len(x) + n]; z = np.zeros(len(x) + n); z[: len(x)] = x
    return z + y * wet
def clank(f=900, d=0.25, g=0.2):
    n = int(d * SR); return sum(tone(f * m, d, 0.0005, d * 0.3 / m ** 0.4, g * w) for m, w in [(1, 1), (1.47, 0.6), (2.09, 0.4), (2.9, 0.25)]) + filt(noise(n), 2000, 9000) * env(n, 0.0003, 0.004) * g
def zap(d=0.35, g=0.5):   # electric arc: broadband snap + 100 Hz buzz + sizzle
    n = int(d * SR); tt = np.arange(n) / SR
    bang = filt(noise(n), 60, 9000) * env(n, 0.0005, 0.02) * 1.2
    buzz = np.sign(np.sin(2 * np.pi * 100 * tt)) * filt(noise(n), 200, 4000) * 0.5 * env(n, 0.002, d * 0.45)
    sizz = filt(noise(n), 3000, 12000) * env(n, 0.01, d * 0.6) * 0.35
    return (bang + buzz + sizz) * g
def whipcrack(g=1.0, slow=1.0):
    # the cracker passes Mach 1: a ~1 ms N-wave (sonic boom), a hiss of torn air, then the room answers
    m = int(0.0012 * SR / slow); nw = np.linspace(1, -1, m); n = int(0.06 * SR / slow)
    s = np.zeros(n); s[:m] = nw; s += filt(noise(n), 1500, 12000 * slow) * env(n, 0.0002, 0.006 / slow) * 0.5
    return reverb(s, 0.45 / slow ** 0.3, 0.35) * g
def swish(d=0.32, g=0.25):   # the thong whistles through the air, pitch rising as the loop speeds toward the tip
    n = int(d * SR); tt = np.arange(n) / SR; k = tt / d; out_ = np.zeros(n)
    for i in range(8):   # band-pass slices sweeping up
        a, b = int(n * i / 8), int(n * (i + 1) / 8); f = 400 + 3500 * (i / 8) ** 2; seg = filt(noise(n), f, f * 2.2)[a:b]; out_[a:b] = seg
    return filt(out_, 300, 9000) * k ** 2 * clamp((d - tt) / 0.02) * g
def squeak(f0=3600, d=0.18, g=0.12, up=1.25):   # hamster: a narrow chirp with fast vibrato
    n = int(d * SR); tt = np.arange(n) / SR; f = f0 * (1 + (up - 1) * np.sin(np.pi * tt / d)) * (1 + 0.04 * np.sin(2 * np.pi * 38 * tt))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return s * np.sin(np.pi * tt / d) ** 1.5 * g

ROOM = gate(K["dive1"], K["out0"] + 0.25, 0.03) + gate(K["faster"] - 0.08, K["ping"] - 0.05, 0.03)   # story.js `inRoom` (screen time)
OUTS = 1 - ROOM
SLOW = gate(K["slow0"], K["slow1"], 0.03)

# ---------- ambience: a quiet flat outside; the room behind the wall: concrete air, a ticking alarm clock ----------
out += np.stack([filt(noise(N), 80, 1200) * 0.006 * OUTS + filt(noise(N), 40, 400) * 0.012 * ROOM * (1 - SLOW)] * 2)
for t0 in np.arange(K["dive1"], DUR, 0.5):   # alarm clock escapement (2 ticks/s), only heard in the room, not during its ring
    if ROOM[min(N - 1, int(t0 * SR))] > 0.5 and not (T["punch"] < t0 < T["punch"] + 1.0): place(clank(4200, 0.03, 0.006), t0, pan=-0.5)

# ---------- S1: he reaches in (cloth, the charger rattles), it clicks home (K.plug) ----------
place(filt(noise(int(1.2 * SR)), 300, 3000) * np.sin(np.linspace(0, np.pi, int(1.2 * SR))) * 0.03, 0.2)
plug = K["plug"]
place(filt(noise(int(0.12 * SR)), 1500, 8000) * env(int(0.12 * SR), 0.01, 0.04) * 0.08, plug - 0.12)   # blades scrape the contacts
place(mx(clank(2600, 0.06, 0.12), clank(1800, 0.08, 0.08)), plug)                                         # the snap
place(mx(tone(1318.5, 0.35, 0.003, 0.12, 0.05), tone(1975.5, 0.4, 0.003, 0.14, 0.04)), plug + 0.35)        # the phone's charging chime
# ---------- S2: the dive into the socket: rising air, mains hum swelling, then black ----------
place(whoosh(K["dive1"] - K["dive0"], 200, 6000, 0.35, rise=True), K["dive0"])
n = int((K["dive1"] - K["dive0"]) * SR); tt = np.arange(n) / SR; k = tt / tt[-1]
place(sum(np.sin(2 * np.pi * 60 * h * tt) / h for h in (1, 2, 3, 5)) * 0.08 * k ** 2, K["dive0"])
place(filt(noise(int(0.4 * SR)), 30, 200) * env(int(0.4 * SR), 0.003, 0.12) * 0.5, K["dive1"])         # through: a soft low thump

# ---------- S3: the cowboy snores (cowboy.js: breathe = sin(2πt/3.2), inhale while it rises) ----------
n = int((T["punch"] - K["dive1"] + 0.05) * SR); tt = np.arange(n) / SR + K["dive1"]
ph = np.cos(2 * np.pi * tt / 3.2); inh = clamp(ph * 1.5)
flutter = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 32 * tt))
snore = filt(noise(n), 70, 500) * flutter * inh * 0.22 + filt(noise(n), 300, 2500) * clamp(-ph) * 0.03
place(snore, K["dive1"])

# ---------- S4: the blades punch through the plaster (T.punch), debris, the alarm clock rings, he jolts awake ----------
p = K["plug"]   # v2 (as the reference): the blades break through the room's left wall the moment the plug clicks in
place(reverb(filt(noise(int(0.5 * SR)), 30, 3000) * env(int(0.5 * SR), 0.001, 0.07), 0.6, 0.4) * 0.45, p + 0.02)
place(filt(noise(int(0.8 * SR)), 800, 7000) * env(int(0.8 * SR), 0.002, 0.15) * 0.14, p + 0.03, pan=0.5)   # plaster crunch, small (through the wall)
for i in range(40):   # chunks hitting the floor (story.js debris: thrown at the plug, ~0.3–0.9 s to land)
    place(mx(clank(900 + 1600 * rng.random(), 0.06, 0.03 + 0.04 * rng.random()), filt(noise(int(0.05 * SR)), 500, 5000) * env(int(0.05 * SR), 0.0005, 0.008) * 0.05),
          p + 0.3 + 0.6 * rng.random() ** 1.5, g=0.4, pan=0.3 + 0.5 * rng.random())   # small chunks, heard through the wall
p = T["punch"]
a, b = p + 0.04, p + 0.95   # machinesAt(): the bell clock rings (hammer ≈ 18 Hz)
for t0 in np.arange(a, b, 1 / 18): place(mx(clank(2350, 0.12, 0.05), clank(2870, 0.1, 0.03)), t0, pan=-0.6)
place(filt(noise(int(0.25 * SR)), 300, 3000) * env(int(0.25 * SR), 0.01, 0.07) * 0.12, T["jolt"])       # a sharp breath in
def creak(d, g=0.12):   # wooden chair joints: stick-slip pulses through the frame's resonances
    n = int(d * SR); tt = np.arange(n) / SR; rate = 55 + 30 * np.sin(np.pi * tt / d); ph_ = np.cumsum(rate) / SR
    pul = (np.diff(np.floor(ph_), prepend=0) > 0).astype(float) * (0.5 + rng.random(n))
    return sum(filt(pul, f * 0.85, f * 1.15) for f in (380, 720, 1150)) * np.sin(np.pi * tt / d) * g * 30
place(creak(0.5), T["jolt"] + 0.05); place(creak(1.0, 0.14), T["standA"] + 0.05)
# the whip, dragged up as he stands: a slap on the floor, a flick (the simulation's own speed peaks)
for c in X["cracks"]:
    if T["jolt"] < c < T["crack1"] - 0.5: place(whipcrack(0.18), c)
place(filt(noise(int(0.2 * SR)), 100, 1500) * env(int(0.2 * SR), 0.002, 0.05) * 0.15, T["standA"] + 0.4)

# ---------- S5–S6: wind-up swish, then SLOW MOTION: the crack stretched into a deep boom ----------
c1s = K["crack1Screen"]
place(swish(0.3, 0.22), K["slow0"] - 0.28)
n = int((K["slow1"] - K["slow0"]) * SR); tt = np.arange(n) / SR
place(filt(noise(n), 40, 400) * np.sin(np.pi * tt / tt[-1]) * 0.25, K["slow0"])                         # time stretches: a low rushing drone
place(filt(noise(int(0.5 * SR)), 25, 120) * env(int(0.5 * SR), 0.01, 0.12) * 0.7, K["slow0"] + 0.04)    # heartbeat
place(whipcrack(0.9), c1s); place(whipcrack(0.8, slow=X["SLOWK"]), c1s + 0.005)                         # the crack, and its slowed shadow
place(filt(noise(int(1.2 * SR)), 25, 180) * env(int(1.2 * SR), 0.003, 0.35) * 0.6, c1s)                 # sub boom under it
place(squeak(4200, 0.22, 0.16, 1.4), K["slow1"] + 0.03, pan=-0.2)                                        # the hamster's startle

# ---------- S7b–S8: a nervous squeak at the turn; the dash (gait steps, two pads per stride); the leap ----------
place(squeak(3300, 0.14, 0.1, 1.15), K["turn"] - 0.25); place(squeak(3800, 0.1, 0.08, 1.3), K["turn"] + 0.05)
for s in X["steps"]:
    if s < K["jump0"]: place(filt(noise(int(0.03 * SR)), 150, 2500) * env(int(0.03 * SR), 0.001, 0.008) * 0.12, s, pan=rng.uniform(-0.2, 0.2))
    elif s > K["jump1"] and ROOM[min(N - 1, int(s * SR))] > 0.5: place(clank(3600 + 800 * rng.random(), 0.05, 0.012), s, pan=0.2)   # paws on steel rungs
place(whoosh(0.35, 400, 5000, 0.14), K["jump0"]); place(squeak(4400, 0.09, 0.08, 1.2), K["jump0"] + 0.03)
place(mx(clank(1700, 0.4, 0.14), clank(1180, 0.5, 0.1)), K["jump1"], pan=0.3)                               # lands: the wheel rings

# ---------- the machine: wheel rumble + rung rattle ∝ ω; axle squeak once per turn; belt; dynamo whine (rotor = ω·r1/r2) ----------
om = np.interp(TT, np.arange(len(X["om"])) * X["omDt"], X["om"]); k_om = clamp(om / 1.7)
rung = np.cumsum(om * 72 / (2 * np.pi)) / SR; ticks = (np.diff(np.floor(rung), prepend=0) > 0).astype(float)
rattle = filt(ticks * (0.4 + rng.random(N)), 1500, 7000) * 1.2
rumble = filt(noise(N), 40, 220) * 0.06 * k_om
rev = np.cumsum(om / (2 * np.pi)) / SR; sq = np.exp(-((rev % 1) - 0.3) ** 2 / 0.0008) * np.sin(2 * np.pi * 1150 * TT) * 0.025
rot = np.cumsum(om * X["beltR"][0] / X["beltR"][1] * 60) / SR   # dynamo tone: rotor turns × pole-pass harmonic
whine = (np.sin(2 * np.pi * rot) * 0.6 + np.sin(4 * np.pi * rot) * 0.3 + np.sin(6 * np.pi * rot) * 0.15) * 0.03 * k_om
hum = np.sign(np.sin(2 * np.pi * 100 * TT)) * 0.008 * k_om
mach = (rattle * 0.5 + rumble + sq + whine + hum) * ROOM
out[0] += mach * 0.9; out[1] += mach * 1.1

# ---------- S10: x-ray shimmer, the "Dynamo" callout, arcs; S11: current up the copper; S12: into the blades ----------
g0, p0 = K["gen0"], K["pipe0"]
place(whoosh(0.6, 2000, 12000, 0.08), g0 + 0.7); place(tone(1760, 0.2, 0.002, 0.05, 0.05), g0 + 0.9)
for i in range(16): place(zap(0.16, 0.12 + 0.1 * rng.random()), g0 + 0.95 + (p0 - g0 - 1.0) * rng.random(), pan=rng.uniform(-0.4, 0.4))
n = int((K["out0"] - p0) * SR); tt = np.arange(n) / SR; k = tt / tt[-1]; f = 220 + 900 * k ** 1.5
place(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * filt(noise(n), 300, 6000) * 0.05 * clamp(tt / 0.2) + np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * 0.02, p0)
place(tone(1760, 0.2, 0.002, 0.05, 0.05), p0 + 0.3)
for i in range(6): place(zap(0.2, 0.25), p0 + 0.75 * (K["out0"] - p0) + 0.4 * rng.random())
place(whoosh(0.3, 300, 8000, 0.3, rise=True), K["out0"]); place(zap(0.8, 0.45), K["out0"] + 0.25)
# ---------- S13: the pulse zips down the cable (CG.k 0 → 1 over [out0+0.25, phone0]) ----------
a, b = K["out0"] + 0.25, K["phone0"]; n = int((b - a) * SR); tt = np.arange(n) / SR; k = tt / tt[-1]; f = 900 - 500 * k
place((np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.03 + filt(noise(n), 2000, 9000) * 0.02) * clamp(tt / 0.1) * clamp((b - a - tt) / 0.3), a)
# ---------- S14: his phone — 25 %, a small sigh of a haptic; S15 "Faster!" crack 2, sprint, arcs; S16 ping 26 % ----------
place(filt(noise(int(0.08 * SR)), 120, 260) * env(int(0.08 * SR), 0.003, 0.03) * 0.15, K["phone0"] + 0.6)
c2 = [c for c in X["cracks"] if abs(c - K["crack2"]) < 0.3][0]
place(swish(0.3, 0.22), c2 - 0.3); place(whipcrack(1.0), c2); place(filt(noise(int(0.8 * SR)), 25, 160) * env(int(0.8 * SR), 0.003, 0.25) * 0.4, c2)
place(squeak(4600, 0.16, 0.12, 1.3), c2 + 0.12)
for i in range(14): place(zap(0.18, 0.2 + 0.15 * rng.random()), K["crack2"] + 0.5 + (K["ping"] - K["crack2"] - 0.6) * rng.random(), pan=rng.uniform(-0.5, 0.5))
place(mx(tone(1568, 0.6, 0.002, 0.2, 0.09), tone(2093, 0.7, 0.002, 0.25, 0.07)), K["ping"])

out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
# events.json for kit/synth.py (music bed + soft whooshes on the cuts) — cut times copied from story.js's shot list
L = {l["key"]: l["at"] for l in D["lines"]}
cuts = [K["dive1"], K["slow0"], L["wheel"] + 1.45, K["turn"] + 0.12, K["jump0"] + 0.12, K["gen0"], K["pipe0"], K["phone0"], K["faster"] - 0.08, K["crack2"] + 0.45]
ev = [{"t": round(c, 2), "k": "move"} for c in cuts] + [{"t": round(L["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": L, "duration": DUR}, open("events.json", "w"), indent=1)
print("extra.wav", DUR, "s; crack1 screen", round(c1s, 3), "crack2", c2)
