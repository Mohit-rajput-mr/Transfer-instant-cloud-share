# Sound design for the D-Day bunker film, synthesized (no samples), cued from the picture (sfx_cues.json via dump_cues.cjs).
# Under everything: wind and distant surf; inside the casemate a low room tone. Then: the field-phone crank and ring, naval guns
# (distant thuds that arrive later than their flashes), shells landing close (crack, boom, debris rain, dust hiss), the bunker
# shaking, a bomber stream's drone (beating propellers), bomb carpet far inland, MG42 bursts (the "zipper": 20 rounds/s, each a
# sharp crack + mechanical clack), brass cases tinkling on the concrete, the barrel change (latch, hiss of the hot barrel), smoke
# and muffled battle, the crate dragged on concrete, the destroyer's guns, the blast into the slit (ringing ears + muffled world),
# running in the trench (boots, breath, heartbeat). Also writes music.wav: a dark, slow bed (low strings drone in D minor,
# pulses that tighten with the tension). Writes extra.wav (48 kHz stereo); kit/synth.py mixes them with the voice.
import json, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
C = json.load(open("sfx_cues.json")); TT = C["TT"]; L = C["L"]
at = lambda k: L[k][0]; end = lambda k: L[k][0] + L[k][1]
N = int(C["duration"] * SR) + SR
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
def boom(d=2.5, f=38, bright=1.0):   # an explosion: a sharp crack, a deep body, a long rumbling tail
    n = int(d * SR); tt = np.arange(n) / SR
    crack = hpf(rng.standard_normal(n), 1500) * np.exp(-tt * 60) * 0.6 * bright
    body = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.5 * np.exp(-tt * 12))) / SR) * np.exp(-tt * 3.5)
    rum = lpf(rng.standard_normal(n), 180) * np.exp(-tt * 1.4) * 2.5
    mid = bp(rng.standard_normal(n), 200, 2500) * np.exp(-tt * 8) * 1.2 * bright
    return norm(crack + body + norm(rum) * 0.9 + norm(mid) * 0.6)
def thud_far(d=3.0):   # a naval gun heard from kilometres away: a soft low thump with a rolling tail
    n = int(d * SR); tt = np.arange(n) / SR
    return norm(lpf(rng.standard_normal(n), 120) * np.exp(-tt * 1.8) + 0.8 * np.sin(2 * np.pi * 34 * tt) * np.exp(-tt * 5))
def debris(d=2.0):   # dirt and stones raining down, dust trickling
    n = int(d * SR); x = np.zeros(n)
    for k in range(int(80 * d)):
        i = int(rng.random() ** 1.6 * (n - 2000)); m = int(SR * (0.004 + 0.01 * rng.random()))
        x[i:i + m] += bp(rng.standard_normal(m), 900, 6000) * np.exp(-np.arange(m) / (m * 0.3)) * (0.3 + rng.random())
    return norm(x + noise(d, 2000, 9000) * env(n, 0.05, 0.8) * 0.15)
def mg_shot():   # one MG42 round from behind the gun: the crack, the bolt slam, a short ring of the barrel jacket
    n = int(0.06 * SR); tt = np.arange(n) / SR
    crack = hpf(rng.standard_normal(n), 900) * np.exp(-tt * 130)
    slam = np.sin(2 * np.pi * 180 * tt) * np.exp(-tt * 90) * 0.8 + bp(rng.standard_normal(n), 2500, 5000) * np.exp(-tt * 200) * 0.5
    return crack + slam
def tink():   # a brass case on concrete
    n = int(0.18 * SR); tt = np.arange(n) / SR; f = 3000 + rng.random() * 2500
    return (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt * (28 + rng.random() * 20))
def drone(d):   # a bomber stream: many 4-engine planes, beating propellers, far away
    n = int(d * SR); tt = np.arange(n) / SR; x = np.zeros(n)
    for k in range(16):
        f = 62 + rng.random() * 14; x += np.sin(2 * np.pi * f * tt + rng.random() * 6) * (0.6 + 0.4 * np.sin(2 * np.pi * (0.3 + rng.random()) * tt))
        x += 0.4 * np.sign(np.sin(2 * np.pi * f * 2 * tt + rng.random() * 6)) * 0.2
    x = lpf(x, 400) + bp(rng.standard_normal(n), 100, 800) * 0.6
    return norm(x)
def step():
    n = int(0.12 * SR); tt = np.arange(n) / SR; return lpf(rng.standard_normal(n), 900) * np.exp(-tt * 40) + np.sin(2 * np.pi * 70 * tt) * np.exp(-tt * 35) * 0.6
def breath(d=0.7, inhale=True):
    n = int(d * SR); x = bp(rng.standard_normal(n), 500 if inhale else 300, 3000 if inhale else 1800); return norm(x) * np.sin(np.linspace(0, np.pi, n)) ** 2
def heart(t0, t1, bpm, g):
    tq = t0
    while tq < t1:
        for o, a in ((0, 1), (0.22, 0.6)):
            n = int(0.15 * SR); tt = np.arange(n) / SR; put(np.sin(2 * np.pi * 50 * tt) * np.exp(-tt * 28) * a, tq + o, g)
        tq += 60 / bpm
def whoosh(d=0.45):
    n = int(d * SR); x = rng.standard_normal(n); y = np.zeros(n); f = np.linspace(300, 1800, n)
    for k in range(0, n, 2400): y[k:k + 2400] = bp(x[k:k + 2400], f[k] * 0.6, f[k] * 1.4)
    return norm(y) * env(n, 0.55, 0.45)

dur = C["duration"]; cuts = C["cuts"]
inside_w = [(0, TT["fleet"]), (at("phone"), at("headed")), (at("gun"), TT["fan"]), (at("floor"), TT["fields"]), (at("missed"), at("craft")),
            (at("sergeant"), at("destroyer")), (at("dive"), at("cliff"))]
ins = np.zeros(N)
for a, b in inside_w: ins[int(a * SR):int(b * SR)] = 1
ins = np.clip(lpf(ins, 8), 0, 1)
# ---- beds: wind + far surf outside; low room tone inside
wind = norm(lpf(rng.standard_normal(N), 380)) * (0.7 + 0.3 * np.sin(np.arange(N) / SR * 0.31)) * 0.5 + norm(bp(rng.standard_normal(N), 500, 2200)) * 0.12
surf = norm(lpf(rng.standard_normal(N), 900)) * (0.55 + 0.45 * np.clip(np.sin(np.arange(N) / SR * 0.9), 0, 1) ** 3)
room = norm(lpf(rng.standard_normal(N), 140)) * 0.6 + np.sin(2 * np.pi * 50 * np.arange(N) / SR) * 0.03
bed = (wind * 0.08 + surf * 0.05) * (1 - 0.6 * ins) + room * 0.05 * ins
put(bed, 0, 1.0)
for c in cuts[1:]: put(whoosh(), c - 0.25, 0.035)
# ---- open: far gunfire rumble on the horizon, gulls of the morning, a distant ship's horn
put(thud_far(4), 1.0, 0.08, 0.3); put(thud_far(4), 3.4, 0.06, -0.3)
n = int(4 * SR); tt = np.arange(n) / SR; put((np.sin(2 * np.pi * 98 * tt) + 0.5 * np.sin(2 * np.pi * 147 * tt)) * env(n, 0.15, 0.3), TT["fleet"] + 0.3, 0.03, 0.6)
# ---- phone: crank (ratchet) and the ring
a = at("phone");
for k in range(14): put(bp(rng.standard_normal(int(0.03 * SR)), 1500, 5000) * np.exp(-np.arange(int(0.03 * SR)) / 300), a + 0.1 + k * 0.07, 0.07, 0.3)
n = int(0.9 * SR); tt = np.arange(n) / SR; put(np.sign(np.sin(2 * np.pi * 22 * tt)) * np.sin(2 * np.pi * 900 * tt) * env(n, 0.02, 0.1) * 0.3, a + 1.2, 0.06, 0.3)
# ---- naval guns: flashes far away, the thuds arriving ~20 s later is too long for film: we keep 0.6 s, and the shells landing
for k in range(10): put(thud_far(3), TT["fire"] + k * 0.45 + rng.random() * 0.2, 0.18, rng.random() - 0.5)
for t0, big in C["SHELLS"]:
    put(boom(3.0, 34, 1.0), t0, 0.32 * big, (rng.random() - 0.5) * 0.8)
    put(debris(2.2), t0 + 0.08, 0.10 * big * (0.5 + 0.5 * ins[min(N - 1, int(t0 * SR))]))
    n = int(0.4 * SR); put(noise(0.4, 1000, 5000) * np.exp(-np.arange(n) / SR * 14), t0 - 0.35, 0.05)   # the incoming shriek
# ---- the bombers: the drone builds, the bomb carpet far inland (felt more than heard)
d = end("missed") - at("planes") + 1.5; n = int(d * SR); put(drone(d) * env(n, 0.35, 0.25), at("planes") - 0.8, 0.22)
for t0 in C["BOMBS"]: put(boom(3.5, 30, 0.4), t0 + 0.25, 0.08, (rng.random() - 0.5))
# ---- the landing craft engines (diesel chug, far), through the binoculars
n = int((end("stakes") - at("craft") + 1) * SR); tt = np.arange(n) / SR
put(norm(lpf(rng.standard_normal(n), 200) * (1 + 0.6 * np.sign(np.sin(2 * np.pi * 9 * tt)))) * env(n, 0.3, 0.2), at("craft"), 0.06, 0.4)
# ---- MG42 bursts: 20 rounds a second, each a crack + slam; cases tinkle; the room echoes
for a, b in C["BURSTS"]:
    k = 0; tq = a
    while tq < b:
        put(mg_shot() * (0.85 + 0.3 * rng.random()), tq, 0.42, 0.05)
        if rng.random() < 0.7: put(tink(), tq + 0.35 + rng.random() * 0.25, 0.05, -0.3 + rng.random() * 0.4)
        tq += 0.05; k += 1
    n = int(0.8 * SR); put(lpf(rng.standard_normal(n), 600) * np.exp(-np.arange(n) / SR * 5), b, 0.08)   # the room's tail
# ---- red barrel: a hiss of hot steel; the swap: latch clack, slide, the hot barrel drops (hiss), the new one locks
put(noise(3.0, 3000, 9000) * env(int(3.0 * SR), 0.2, 0.3), at("red") + 0.2, 0.03)
s = TT["swap"]
for o, g in ((-0.05, 0.2), (0.6, 0.12), (1.3, 0.25)):
    n = int(0.08 * SR); put(bp(rng.standard_normal(n), 1200, 6000) * np.exp(-np.arange(n) / SR * 60) + np.sin(2 * np.pi * 320 * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 50), s + o, g)
put(noise(1.2, 3500, 9000) * env(int(1.2 * SR), 0.05, 0.7), s + 0.7, 0.05)
# ---- smoke: the world goes muffled; distant shouts are noise bursts, low rumble
d = at("ranges") - at("smoke"); n = int(d * SR); put(norm(lpf(rng.standard_normal(n), 250)) * env(n, 0.3, 0.3), at("smoke"), 0.10)
# ---- the crawl: crate dragged on concrete, knees and elbows on the floor, hard breathing
d = end("crawl") - at("crawl"); n = int(d * SR); tt = np.arange(n) / SR
put(norm(bp(rng.standard_normal(n), 150, 1200)) * (0.5 + 0.5 * np.clip(np.sin(2 * np.pi * 2 * tt), 0, 1)) * env(n, 0.1, 0.1), at("crawl"), 0.12, -0.2)
for k in range(int(d / 0.6)): put(breath(0.5, k % 2 == 0), at("crawl") + k * 0.6, 0.06)
# ---- the destroyer: engines rumble, the hull scraping sand, the forward gun turning (motor whine), the shot
d = end("destroyer") - at("destroyer") + 1; n = int(d * SR); put(norm(lpf(rng.standard_normal(n), 150)) * env(n, 0.3, 0.1), at("destroyer"), 0.14)
n = int(1.6 * SR); put(norm(bp(rng.standard_normal(n), 80, 900)) * env(n, 0.2, 0.4), TT["scrape"] + 0.2, 0.2)
n = int(1.2 * SR); tt = np.arange(n) / SR; put(np.sin(2 * np.pi * np.cumsum(300 + 80 * tt) / SR) * env(n, 0.1, 0.2) * 0.5, TT["aim"] + 0.2, 0.05)
put(boom(4.0, 30, 1.6), TT["ddFire"], 0.65); put(debris(3.0), TT["ddFire"] + 0.05, 0.3)
n = int(3.5 * SR); tt = np.arange(n) / SR; put(np.sin(2 * np.pi * 3900 * tt) * np.exp(-tt * 0.9) * env(n, 0.01, 0.5), TT["ddFire"] + 0.2, 0.05)   # ears ringing
# ---- the cliff: wind on the bluff, grappling ropes, distant rifle fire; behind you: boots on the trench lip
for k in range(8): put(boom(0.25, 400, 1.0)[: int(0.25 * SR)], at("cliff") + 0.5 + k * 0.55 + rng.random() * 0.3, 0.05, 0.6)
for k in range(5): put(step(), TT["behind"] + 0.2 + k * 0.3, 0.12, 0.4)
# ---- run: boots on duckboards, breath, heartbeat
d = end("run") - at("run"); k = 0
while k * 0.17 < d: put(step(), at("run") + k * 0.17, 0.16, (-1) ** k * 0.1); k += 1
for k in range(int(d / 0.45) + 1): put(breath(0.4, k % 2 == 0), at("run") + k * 0.45, 0.10)
heart(at("knees") - 0.5, at("knees") + 3.5, 110, 0.10); heart(at("run"), end("run") + 0.5, 150, 0.12)
# ---- night: distant waves, far shell fire, many engines
put(thud_far(4), at("night") + 0.4, 0.06, -0.4)

# ---- the music: dark low strings in D minor, a slow pulse that tightens, silence on the blast
M = np.zeros((2, N)); tt = np.arange(N) / SR
def string(f, d, g, pan=0):
    n = int(d * SR); t2 = np.arange(n) / SR; vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t2)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR; x = sum(np.sin(ph * k) / k ** 1.3 for k in range(1, 9))
    x = lpf(x, 1200) * env(n, 0.3, 0.35); return x * g
prog = [(38, 41, 45), (34, 38, 41), (36, 40, 43), (33, 37, 40)]   # Dm, Bb, C, A (midi bass notes)
mt = lambda m: 440 * 2 ** ((m - 69) / 12)
bar = 4.0; tq = 0.0; i = 0
while tq < dur:
    ch = prog[i % 4]
    for j, m in enumerate(ch): put(string(mt(m), bar + 0.6, 0.11 if j == 0 else 0.06, (j - 1) * 0.4), tq, 1.0, 0, M)
    put(string(mt(ch[0] - 12), bar + 0.6, 0.12), tq, 1.0, 0, M)
    tq += bar; i += 1
# pulses: low taiko-like hits, faster as the danger grows
def drum():
    n = int(0.6 * SR); t2 = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(55 + 60 * np.exp(-t2 * 30)) / SR) * np.exp(-t2 * 7) + lpf(rng.standard_normal(n), 300) * np.exp(-t2 * 25) * 0.3
pul = [(at("headed"), at("gun"), 1.0), (at("craft"), at("knees"), 0.75), (at("knees"), end("knees"), 0.5), (at("ammo"), at("dive"), 0.45), (at("cliff"), end("run"), 0.4)]
for a, b, per in pul:
    tq = a
    while tq < b: put(drum(), tq, 0.16, 0, M); tq += per
# a rising shimmer (bowed cymbal) into the twists
for k in ["planes", "craft", "destroyer", "cliff", "night"]:
    n = int(2.0 * SR); put(noise(2.0, 4000, 10000) * np.linspace(0, 1, n) ** 3, at(k) - 2.0, 0.03, 0, M)
# silence: the blast (ears ringing), then back in
for a, b in ((TT["ddFire"], TT["ddFire"] + 2.2),):
    w = np.ones(N); i0, i1 = int(a * SR), int(b * SR); w[i0:i1] = 0.05; w = np.clip(lpf(w, 3), 0.05, 1); M *= w
# the end: a long low chord
put(string(mt(26), 6, 0.2), at("night"), 1.0, 0, M); put(string(mt(38), 6, 0.1), at("night"), 1.0, 0, M)

def wr(name, buf):
    buf = buf / max(1.0, np.abs(buf).max() / 0.95)
    w = wave.open(name, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(buf.T, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
wr("extra.wav", out); wr("music.wav", M * 0.9)
print("extra.wav music.wav", round(N / SR, 1))
