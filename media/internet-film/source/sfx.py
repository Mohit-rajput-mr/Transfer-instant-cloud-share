# Sound design for the internet film, synthesized (no samples), timed from the voice (vo/lines.json, vo/words.json) and
# the beat times in net.py's state(). Writes extra.wav (effects) and music.wav (a light, playful bed), 48 kHz stereo,
# for kit/synth.py. Room: a far city at night, the phone's tiny crowd. Radio: a soft shimmer pulsing with the rings.
# Street: light ticks down the cable. Sea floor: deep water and bubbles; the cable ship's engine. Fibre: one blip per
# "1" (silence for "0"). Packets: a snip, paper and a lick of each envelope. Router: a stamp per envelope. Download /
# upload: falling / rising sweeps. Stadium: the crowd, the kick, the net, the roar. Globe: a swell of notification
# blips. 1969: tube-light hum, two teletype strikes, the crash buzzer. 1989: a disk drive. Data centre: fans.
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
d_ = json.load(open("vo/lines.json")); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
WD = json.load(open("vo/words.json")) if os.path.exists("vo/words.json") else {}
def W(k, word, n=0):
    hits = [w for w in WD.get(k, []) if w[0].lower().strip(",.?!:;").startswith(word.lower())]
    return T[k] + (hits[n][1] if len(hits) > n else 0.0)
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(23)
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
def whoosh(t0, d=1.0, g=0.14): put(noise(d, 200, 5000) * np.linspace(0, 1, int(d * SR)) ** 2 * env(int(d * SR), 0.05, 0.2), t0 - d * 0.8, g)
def blip(f, t0, g, pan=0.0, d=0.06): put(tone(f, d) * dec(d, 60), t0, g, pan)

# the cuts (net.py's fill() times): a whoosh under each flash
tm_not = W("a_not", "The"); tm_glue = W("a_glue", "And"); tm_up = W("a_down", "Upload"); tm_r2 = W("a_radio2", "But"); tm_push = W("a_push", "millions")
for h in (tm_not, T["q_where"], T["a_ocean"], T["a_fibre"], T["a_pack"], T["a_route"], T["a_glue"], tm_glue, T["q_live"], tm_push, T["q_who"], T["a_lo"], T["a_rules"],
          T["a_nobody"], T["q_built"], tm_r2, T["a_ticket"], T["a_need"], T["end"]): whoosh(h)

# ---- the city at night (room and street): far traffic, a soft wind; the phone's tiny crowd while the game plays
city = win(0, tm_not, 0.3) + win(T["q_where"], T["a_ocean"], 0.4) + win(tm_glue, T["q_live"], 0.4) + win(T["q_built"], tm_r2, 0.3) + win(T["a_ticket"], T["a_need"], 0.4)
bed(60, 500, 0, dur, 0.05, 0.4, city * (0.8 + 0.2 * np.sin(2 * np.pi * tt / 9)))
bed(800, 3000, 0, dur, 0.01, 0.4, city)
for t0 in np.sort(rng.uniform(T["q_where"], T["a_ocean"], 4)): put(noise(2.5, 150, 1200) * env(int(2.5 * SR), 0.4, 0.5), t0, 0.04, rng.uniform(-0.8, 0.8))   # a car passing
crowd_ph = win(0, tm_not, 0.3) + win(tm_glue, T["q_updown"], 0.3) + win(T["a_stream"], T["q_live"], 0.3)
bed(400, 2500, 0, dur, 0.012, 0.3, crowd_ph * (0.7 + 0.3 * np.sin(2 * np.pi * tt * 0.4)))

# ---- radio: a shimmer pulsing as the rings leave the phone (and come back for download)
rad = win(T["a_radio"], T["a_street"] + 1.0, 0.4) + win(T["a_down"], tm_up, 0.3)
puls = 0.5 + 0.5 * np.sin(2 * np.pi * tt * 0.8 * 8 / 4)
put((tone(1760, dur) + 0.5 * tone(2640, dur))[:N] * (rad * puls)[: int(dur * SR)] * 0.006, 0, 1.0, 0.2)
for t0 in np.arange(T["a_radio"] + 0.1, T["a_street"], 1.25): put(sweep(900, 1500, 0.5) * env(int(0.5 * SR), 0.2, 0.6), t0, 0.012, -0.2)
for t0 in np.arange(T["a_down"] + 0.1, tm_up, 1.0): put(sweep(1500, 700, 0.5) * env(int(0.5 * SR), 0.2, 0.6), t0, 0.016, 0.2)       # download: falling
for t0 in np.arange(tm_up + 0.1, T["a_stream"], 0.8): put(sweep(700, 1600, 0.45) * env(int(0.45 * SR), 0.2, 0.6), t0, 0.016, -0.2)   # upload: rising
# light ticks running down the cable and under the street
for t0 in np.arange(T["a_street"] + 0.3, T["a_ocean"], 0.11): blip(3000 + 400 * rng.random(), t0, 0.01, rng.uniform(-0.4, 0.4), 0.02)

# ---- the sea floor: deep water, slow bubbles; the cable ship's engine far above
sea = win(T["a_ocean"], T["a_fibre"], 0.4) + win(tm_r2, T["a_ticket"], 0.4)
bed(30, 220, 0, dur, 0.12, 0.4, sea * (0.8 + 0.2 * np.sin(2 * np.pi * tt * 0.15)))
for t0 in np.sort(np.concatenate([rng.uniform(T["a_ocean"], T["a_fibre"], 14), rng.uniform(tm_r2, T["a_ticket"], 10)])):
    put(sweep(500, 1400, 0.05) * dec(0.05, 50), t0, 0.03, rng.uniform(-0.6, 0.6))
put((tone(48, 6) + 0.6 * tone(96, 6) + 0.3 * tone(144, 6))[: int(6 * SR)] * env(int(6 * SR), 0.2, 0.3), tm_r2, 0.05)

# ---- one glass thread: a soft hum of light, then one blip for every "1" passing (the pulses run 8 units/s, a bit is 6)
fib = win(T["a_fibre"], T["a_pack"], 0.4)
put((tone(523.25, dur) * 0.5 + tone(784, dur) * 0.3)[:N] * fib[: int(dur * SR)] * 0.008, 0, 1.0)
BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0]
t0 = W("a_bits", "Light"); k = 0
while t0 < T["a_pack"] - 0.2:
    if BITS[k % len(BITS)]: blip(1318.5, t0, 0.05, 0.0, 0.09)
    t0 += 6.0 / 8.0; k += 1

# ---- packets: the frame cut (a snip), each piece into its envelope (paper), labels stamped
put(noise(0.12, 2000, 9000) * dec(0.12, 40), T["a_pack"] + 0.4, 0.08)
for k in range(12):
    t0 = W("a_pack", "packets") + k * 0.09; put(noise(0.18, 600, 6000) * env(int(0.18 * SR), 0.1, 0.7), t0, 0.04, -0.5 + k * 0.08)
for k in range(12): put(noise(0.04, 300, 2000) * dec(0.04, 70) + 0.4 * tone(220, 0.04) * dec(0.04, 70), W("a_pack", "address") + 0.15 + k * 0.05, 0.06)
# ---- the router: one stamp per envelope as it stops to be read (net.py: u = t*0.32 + k/9, read at u 0.45..0.55)
ex = win(T["a_route"], T["a_glue"], 0.3); bed(120, 1500, 0, dur, 0.04, 0.3, ex)
for k in range(9):
    n0 = np.ceil(T["a_route"] * 0.32 + k / 9 - 0.5)
    for n in range(int(n0), int(n0) + 4):
        t0 = (n + 0.5 - k / 9) / 0.32
        if T["a_route"] < t0 < T["a_glue"]: put(noise(0.05, 200, 1800) * dec(0.05, 60) + 0.5 * tone(180, 0.05) * dec(0.05, 60), t0, 0.07, 0.1)
# ---- back together: a rising run, a 'pop' when it plays
for i in range(12): blip(523.25 * 2 ** (i / 12 * 1.5), T["a_glue"] + 0.8 + i * (tm_glue - T["a_glue"] - 1.0) / 12, 0.03, -0.4 + i * 0.07)
put(tone(1046.5, 0.8) * dec(0.8, 4) + 0.6 * tone(1568, 0.8) * dec(0.8, 5), tm_glue, 0.06)

# ---- the stadium: the crowd's roar bed, the kick, the net, the big cheer
st = win(T["q_live"], tm_push, 0.4)
gl = W("a_push", "goal")
bed(250, 2500, 0, dur, 0.06, 0.4, st * (0.75 + 0.25 * np.sin(2 * np.pi * tt * 0.3)))
put(norm(lpf(rng.standard_normal(int(0.12 * SR)), 300)) * dec(0.12, 30), gl - 0.4, 0.3)          # the kick
put(noise(0.5, 1000, 6000) * env(int(0.5 * SR), 0.05, 0.8), gl + 0.6, 0.08)                         # the net
put(noise(3.5, 300, 3500) * env(int(3.5 * SR), 0.15, 0.6), gl + 0.5, 0.22)                         # the roar
for t0 in np.arange(T["a_live"] + 0.4, T["a_push"], 0.25): blip(880, t0, 0.012, 0.5, 0.04)          # the camera's packets leaving
# ---- millions of phones: a swell of notification blips
for k in range(140):
    t0 = tm_push + 1.6 * (k / 140) ** 0.6 + rng.uniform(0, 0.15)
    blip(rng.choice([1568, 1760, 2093, 2349]), t0, 0.012, rng.uniform(-0.9, 0.9), 0.05)

# ---- 1969: tube lights humming, the teletype strikes L, O, the crash buzzer
lab = win(T["q_who"], T["a_1969"], 0.3) + win(T["a_lo"], T["a_nobody"], 0.3)
put((tone(120, dur) * 0.6 + tone(240, dur) * 0.3)[:N] * lab[: int(dur * SR)] * 0.01, 0, 1.0)
tl, to = W("a_lo", "login") + 0.9, W("a_lo", "computer")
for t0 in (tl, tl + 0.7): put(noise(0.06, 500, 5000) * dec(0.06, 50) + tone(300, 0.06) * dec(0.06, 60) * 0.6, t0, 0.2, -0.2)
put((np.sign(tone(220, 1.6)) * 0.5 + tone(440, 1.6) * 0.3) * env(int(1.6 * SR), 0.02, 0.2) * (0.5 + 0.5 * np.sign(tone(7, 1.6))), to, 0.05)
put(noise(0.4, 300, 3000) * env(int(0.4 * SR), 0.2, 0.6), T["a_rules"] + 0.3, 0.05)                  # paper
for k in range(10): put(noise(0.03, 800, 4000) * dec(0.03, 90), T["a_web"] + 0.4 + k * 0.11 + rng.uniform(0, 0.05), 0.04, 0.3)   # the disk drive
put(tone(15700, 3.0) * env(int(3.0 * SR), 0.2, 0.3), T["a_web"] + 0.2, 0.003)                     # CRT whine
# ---- networks: a gentle chord swell; the globe: a soft shimmer
put(sum(tone(f, 4.5) for f in (523.25, 659.25, 784, 1046.5)) * env(int(4.5 * SR), 0.4, 0.5), T["a_nobody"] + 0.3, 0.008)
# ---- the SIM tray: a click out; the router lights: blips
put(noise(0.03, 1500, 8000) * dec(0.03, 150), T["a_ticket"] + 0.4, 0.1); put(noise(0.03, 1500, 8000) * dec(0.03, 150), T["a_ticket"] + 1.2, 0.08)
for k in range(4): blip(2093, W("a_ticket", "Wi") + 0.7 + k * 0.12, 0.02, 0.3, 0.04)
# ---- the data centre: fans and a server whine
dc = win(tm_not, T["q_where"], 0.3) + win(T["a_need"], T["end"], 0.4)
bed(100, 1200, 0, dur, 0.08, 0.4, dc); put(tone(3100, dur)[:N] * dc[: int(dur * SR)] * 0.004, 0, 1.0, 0.4)
# ---- the end: light racing round the world and back
put(sweep(300, 2400, 1.2) * env(int(1.2 * SR), 0.3, 0.2), T["end"] + 0.6, 0.03); put(sweep(2400, 300, 1.2) * env(int(1.2 * SR), 0.2, 0.4), T["end"] + 1.8, 0.03)

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music: a light, curious bed (F - Dm - Bb - C), a plucked pulse; lifts at the end
M = np.zeros((2, N))
def pad(f, d, g):
    n = int(d * SR); x = np.arange(n) / SR; s = np.zeros(n)
    for h, a in ((1, 1), (2, 0.3), (3, 0.12), (5, 0.04)):
        s += a * (np.sin(2 * np.pi * f * h * x * 1.003) + np.sin(2 * np.pi * f * h * x * 0.997))
    return lpf(s, 1800) * env(n, 0.3, 0.4) * g
nt = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = [(65, 69, 72), (62, 65, 69), (58, 62, 65), (60, 64, 67)]
bar = 4.4; t0 = 0.0; i = 0
while t0 < dur:
    for m in CH[i % 4]: put(pad(nt(m), bar + 1.0, 0.035), t0, 1.0, rng.uniform(-0.3, 0.3), M)
    put(pad(nt(CH[i % 4][0] - 12), bar + 1.0, 0.05), t0, 1.0, 0.0, M)
    t0 += bar; i += 1
pl = lambda f: tone(f, 0.25) * dec(0.25, 14)
t0 = T["a_radio"]; k = 0
while t0 < dur - 1.5:
    c = CH[int(t0 // bar) % 4]; put(pl(nt(c[k % 3] + 12)), t0, 0.02 * (1.0 if t0 < T["a_need"] else 1.35), (-0.3 if k % 2 else 0.3), M); t0 += bar / 8; k += 1
M *= (1 - 0.6 * win(gl + 0.4, gl + 2.5, 0.3))[None, :]   # the goal roar stands alone
wr("extra.wav", out); wr("music.wav", M)
print("extra.wav music.wav", round(N / SR, 1))
