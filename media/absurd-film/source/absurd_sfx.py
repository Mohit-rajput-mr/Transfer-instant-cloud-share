# The nuclear neighbor — sound design (extra.wav). Synthesised from each source's physics, plus two whispered "Tuesday"s
# (Chatterbox, whisperised: voice excitation replaced by breath noise through the same spectral envelope). Every time is
# copied from the formula story.js uses for that picture.
import json, wave
import numpy as np, soundfile as sf, librosa
SR = 48000
D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; DUR = D["duration"]
N = int(DUR * SR); rng = np.random.default_rng(42)
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]
clamp = lambda x, a=0.0, b=1.0: np.minimum(b, np.maximum(a, x))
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
def mixs(*xs):   # sum signals of different lengths
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
def gate(a, b, fade=0.25): return clamp((T - a) / fade) * clamp((b - T) / fade)
def bell(f, d=1.2, g=0.2): return sum(tone(f * m, d, 0.001, d * 0.35 / m ** 0.5, g * w) for m, w in [(1, 1), (2.76, 0.4), (5.4, 0.2), (8.9, 0.1)])
def chirp(f0, f1, d, g=0.1):
    n = int(d * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * tt / d; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 2 * g

# ---------- story times (copied from story.js) ----------
T_SH = [at("shave") + 0.35, end("shave") + 0.05]; tg = T_SH[1] + 0.35
ta = at("mistake") + 0.1
TB0, TB1, T1 = 0.45, 2.35, 3.15   # story.js: time-lapse build, S1a end
t0 = at("fish")
tw = at("walk"); tWb = tw + 1.6
tqH = end("whisper") + 0.1
tqD = at("back") + 0.4; tz = end("back") + 0.05
T8 = at("now") + 0.15
th = at("horse"); tb = th + 1.45; tturn = tb + 1.3
OUT = [(0, at("mistake")), (at("fish"), at("whisper") + 0.6), (th, at("end"))]   # outdoor shots

# ---------- ambience outdoors: birds, a far tower roar (low, steady) + steam hiss; indoors: room tone ----------
g_out = sum(gate(a, b, 0.05) for a, b in OUT)
roar = (filt(noise(N), 30, 160) * 0.05 + filt(noise(N), 1500, 6000) * 0.008) * clamp((T - 2.35) / 0.6)   # the towers only roar once built
out += np.stack([roar * g_out] * 2)
t = 0.4
while t < DUR:
    if any(a < t < b for a, b in OUT):
        f = 2600 + 1600 * rng.random(); k = rng.integers(2, 5)
        for j in range(k): place(chirp(f, f * (1.25 + 0.3 * rng.random()), 0.06 + 0.04 * rng.random(), 0.035), t + j * 0.09, pan=rng.uniform(-0.8, 0.8))
    t += 0.5 + rng.random() * 1.1
room = filt(noise(N), 80, 900) * 0.006; out += np.stack([room * (1 - g_out)] * 2)

# ---------- S1b: a tiny nervous gulp as he blinks ----------
place(mixs(chirp(420, 180, 0.12, 0.12), tone(160, 0.1, 0.002, 0.03, 0.08)), T1 + 0.55)

# ---------- S1a: the time-lapse build — sped-up site noise: a rising rumble, ratchet clanks on every concrete lift ----------

n = int((TB1 - TB0) * SR); tt = np.arange(n) / SR; k = tt / tt[-1]
place(filt(noise(n), 40, 400) * np.sin(np.pi * k) ** 0.6 * (0.6 + 0.4 * k) * 0.22 + chirp(180, 900, TB1 - TB0, 0.03), TB0)   # fast-forward rumble + rising whirr
for i in range(24):   # one clank per lift (story.js: 40.5 m in 1.7 m lifts)
    tc = TB0 + (TB1 - TB0) * (i / 24) ** 1.1
    place(mixs(tone(900 + 300 * rng.random(), 0.12, 0.001, 0.03, 0.06), filt(noise(int(0.05 * SR)), 1200, 7000) * env(int(0.05 * SR), 0.001, 0.01) * 0.12), tc, pan=rng.uniform(-0.5, 0.5))
place(mixs(tone(110, 0.6, 0.002, 0.2, 0.2), filt(noise(int(0.5 * SR)), 50, 600) * env(int(0.5 * SR), 0.002, 0.12) * 0.25), TB1)   # the finished "thunk"

# ---------- S2: the clipper ----------
place(whoosh(0.35, 600, 5000, 0.12), T_SH[0] - 0.35, pan=0.5)
place(mixs(tone(2000, 0.03, 0.0005, 0.006, 0.2), filt(noise(int(0.02 * SR)), 1500, 8000) * 0.1), T_SH[0] - 0.32)   # switch click
a, b = T_SH[0] - 0.3, T_SH[1] + 0.3
g = gate(a, b, 0.04); load = gate(T_SH[0], T_SH[1], 0.08)
f = 118 - 8 * load                                                              # motor drags when it bites into hair
ph = np.cumsum(f) / SR; saw = 2 * (ph % 1) - 1
buzz = filt(saw, 90, 3500) * 0.18 + filt(np.sign(np.sin(2 * np.pi * ph * 2)), 200, 2500) * 0.05
crunch = filt(noise(N), 2500, 9000) * 0.11 * load * (0.6 + 0.4 * np.abs(np.sin(np.pi * T * 9)))
out += np.stack([(buzz * g + crunch) * 1.0] * 2)
# (no shine bell: the owner found the scalp glint odd — removed with the sprite)                         # the shine
for c in [T_SH[1] + 0.62]: place(tone(1700, 0.06, 0.001, 0.02, 0.05), c)          # blink 'tick'

# ---------- S3: arms snap into the X (cloth whip), head shakes, the wrong-answer buzzer ----------
place(whoosh(0.22, 800, 7000, 0.22), ta - 0.02); place(filt(noise(int(0.05 * SR)), 300, 3000) * env(int(0.05 * SR), 0.001, 0.015) * 0.35, ta + 0.2)
for k in range(4): place(whoosh(0.18, 1200, 6000, 0.05), ta + 0.3 + k * 0.224, pan=0.4 * (-1) ** k)
n = int(0.32 * SR); tt = np.arange(n) / SR; bz = np.sign(np.sin(2 * np.pi * 98 * tt)) * 0.6 + np.sign(np.sin(2 * np.pi * 104 * tt)) * 0.4
bz = filt(bz, 60, 2400) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.32 - tt) / 0.03) * 0.11
place(bz, end("mistake") + 0.03); place(bz, end("mistake") + 0.4)

# ---------- S4: the mailbox ----------
for k in range(int(1.45 * 3.5)): place(filt(noise(int(0.04 * SR)), 400, 4000) * env(int(0.04 * SR), 0.001, 0.01) * 0.12, t0 + k / 3.5, pan=-0.3)   # trout flaps
def creak(d, f0, f1, g=0.08):
    n = int(d * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * tt / d + 6 * np.sin(2 * np.pi * 23 * tt); p = np.cumsum(f) / SR
    return filt(np.sign(np.sin(2 * np.pi * p)) * (0.5 + 0.5 * np.sin(2 * np.pi * p * 7)), 300, 3500) * np.sin(np.pi * tt / d) * g
place(creak(0.35, 380, 520), t0 + 0.25)
place(filt(noise(int(0.6 * SR)), 1800, 7000) * np.sin(np.linspace(0, np.pi, int(0.6 * SR))) * 0.06, t0 + 0.8)     # fish slides on steel
def clank(g=0.25): return mixs(sum(tone(f, 0.5, 0.0005, 0.08 + 0.1 * i, g * w) for i, (f, w) in enumerate([(820, 1), (1370, 0.6), (2210, 0.4), (3120, 0.2)])), filt(noise(int(0.03 * SR)), 1000, 6000) * env(int(0.03 * SR), 0.0005, 0.008) * 0.2)
place(clank(0.2), t0 + 1.95)
place(creak(0.22, 900, 1300, 0.05), t0 + 2.1); place(clank(0.08), t0 + 2.35)                               # flag up
place(bell(3520, 0.5, 0.05), t0 + 2.4)                                                                      # smug sparkle

# ---------- S5: walking backwards — a tape-rewind warble, then footsteps played in reverse (toe → heel, swelling in) ----------
n = int(0.6 * SR); tt = np.arange(n) / SR; place(filt(noise(n), 300, 3000) * np.sin(2 * np.pi * (6 + 20 * tt) * tt) ** 2 * np.sin(np.pi * tt / 0.6) * 0.12, tw - 0.05)
step = filt(noise(int(0.12 * SR)), 120, 2500) * env(int(0.12 * SR), 0.002, 0.03) * 0.35; step += tone(90, 0.12, 0.002, 0.03, 0.2)
rstep = step[::-1]
t = tw + 0.15
while t < at("whisper") + 0.5: place(rstep * (0.6 if t < tWb else 0.8), t - 0.1, pan=0.2 * np.sin(t * 5)); t += 0.55
place(creak(0.5, 300, 420, 0.06), tWb + 1.0); [place(bell(f, 0.8, 0.05), tWb + 1.05 + i * 0.07) for i, f in enumerate([2349, 2793, 2349, 3136])]   # shop-door bell

# ---------- S6/S7: whispered "Tuesday" (hero), then back (dentist, lower, closer) ----------
def whisperise(path, shift=0.0):
    y, sr = librosa.load(path, sr=SR); y = librosa.effects.pitch_shift(y, sr=SR, n_steps=shift) if shift else y
    S = librosa.stft(y, n_fft=1024, hop_length=256); mag = np.abs(S)
    env_ = np.apply_along_axis(lambda c: np.convolve(c, np.ones(9) / 9, "same"), 0, mag)          # spectral envelope, harmonics smeared out
    ph = np.exp(2j * np.pi * rng.random(S.shape)); w = librosa.istft(env_ * ph, hop_length=256, length=len(y))
    w = filt(w, 900, 9000, 2); return w / np.abs(w).max()
place(whisperise("sfx/tuesday_hero.wav") * 0.22, tqH, pan=-0.1)
place(whisperise("sfx/tuesday_doc.wav", -2.0) * 0.16, tqD, pan=0.15)
# ---------- shock: whip zoom + "dun-dun-DUN" ----------
place(whoosh(0.25, 300, 6000, 0.25), tz - 0.12)
def brass(f, d, g):
    n = int(d * SR); tt = np.arange(n) / SR; s = sum(np.sin(2 * np.pi * f * h * tt) / h ** 1.1 for h in range(1, 9)); return filt(s, 60, 2500) * env(n, 0.01, d * 0.5) * g
place(brass(98, 0.3, 0.12), tz); place(brass(92.5, 0.3, 0.12), tz + 0.25); place(brass(73.4, 1.1, 0.16), tz + 0.55)

# ---------- S8: the transformation — shimmer rising with the white line, the mirror pops on, patient's nervous whimper ----------
n = int(0.85 * SR); tt = np.arange(n) / SR; shim = sum(np.sin(2 * np.pi * (1800 + 1400 * tt / 0.85) * k * tt + k) / k for k in (1, 1.5, 2.01)) * 0.03 * np.sin(np.pi * tt / 0.85)
place(shim + filt(noise(n), 4000, 12000) * 0.02 * np.sin(np.pi * tt / 0.85), T8)
for i, f in enumerate([1568, 2093, 2637, 3136, 4186]): place(bell(f, 0.6, 0.05), T8 + 0.1 + i * 0.12)
place(mixs(chirp(300, 900, 0.09, 0.2), filt(noise(int(0.05 * SR)), 500, 4000) * env(int(0.05 * SR), 0.001, 0.01) * 0.2), T8 + 0.85)   # pop!
place(chirp(520, 430, 0.5, 0.05), T8 + 1.3, pan=0.4)

# ---------- S9: paper on steel ----------
place(filt(noise(int(0.4 * SR)), 2000, 9000) * np.sin(np.linspace(0, np.pi, int(0.4 * SR))) ** 2 * 0.05, at("task") + 0.05)

# ---------- S10: suspense — a low swelling drone from the roof reveal, the horse snorts as it turns, a final hit ----------
TF = tturn + 1.2   # the FAAAH: the horse has turned and stares at us
n = int((TF - tb) * SR); tt = np.arange(n) / SR; k = tt / tt[-1]
drone = (np.sin(2 * np.pi * 55 * tt) + 0.5 * np.sin(2 * np.pi * 58.3 * tt) + 0.3 * np.sin(2 * np.pi * 110.5 * tt)) * k ** 1.5 * 0.08
strings = sum(np.sin(2 * np.pi * f * tt + np.sin(2 * np.pi * 5 * tt) * 0.02 * f / 100) for f in (622, 659, 698)) * 0.012 * k ** 2
place(drone + strings, tb)
n = int(0.45 * SR); tt = np.arange(n) / SR; snort = filt(noise(n), 200, 1800) * (np.sin(np.pi * tt / 0.45) ** 0.5) * (1 + 0.6 * np.sin(2 * np.pi * 28 * tt)) * 0.12
place(snort, tturn + 0.4, pan=0.2)
import soundfile as sf
fa, fsr = sf.read("sfx/faah.wav"); fa = fa.mean(1) if fa.ndim > 1 else fa; assert fsr == SR
fa = fa[: int(2.9 * SR)] * np.minimum(1, (2.9 - np.arange(int(min(len(fa), 2.9 * SR))) / SR) / 0.15)   # trim the silent tail, fade
pk = np.abs(out).max(); place(fa * pk * 1.05 / np.abs(fa).max(), TF)   # owner's "long faah" (funny ending sting), as loud as the loudest sfx

out = np.nan_to_num(out); peak = np.abs(out).max(); out *= 0.92 / max(peak, 1e-6)
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s")
