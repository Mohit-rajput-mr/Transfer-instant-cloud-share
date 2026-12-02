# ENGINE LAB — the whole soundtrack, synthesised: every engine is built from its own cylinders' exhaust pulses, timed from the
# SAME rpm curve and the SAME firing angles as story.js / engines.js, plus an original racing track. Writes score.wav (48 kHz).
# Physics of the sound: each power stroke releases a pressure pulse into the exhaust; the pulse train's rate (cylinders ×
# rpm / 120 for a 4-stroke) is the engine's fundamental, the firing INTERVALS give its character (even = smooth scream,
# uneven = burble / potato), and the pipes are resonators (a pipe of length L rings at c / 2L).
import json, math, re, wave
import numpy as np
SR = 48000
T0, SEG, FIN = 2.6, 8.6, 7.0
eng_src = open("engines.js").read()
ORDER = json.loads(re.search(r"export const ORDER = (\[.*?\]);", eng_src).group(1).replace("'", '"'))
N = len(ORDER); TF = T0 + N * SEG; DUR = json.load(open("vo/lines.json"))["duration"]; NS = int(DUR * SR)
rng = np.random.default_rng(11)

# ---------------------------------------------------------------- the engines (firing angles copied from engines.js by evaluating the same rules)
def inline(n, order): return [((k * 720 / n), 0, 1) for k, _ in enumerate(order)]           # (fire°, bank group, pipe group)
E = {
  "single": dict(fire=[0], idle=1300, red=8500, body=95, pipe=2.2, bright=0.7, cyc=720),
  "vtwin": dict(fire=[0, 405], idle=900, red=5800, body=70, pipe=2.4, bright=0.6, cyc=720),
  "i3": dict(fire=[0, 240, 480], idle=850, red=6800, body=120, pipe=2.0, bright=0.9, cyc=720),
  "i4": dict(fire=[0, 180, 360, 540], idle=800, red=8000, body=150, pipe=1.8, bright=1.0, cyc=720, intake=1),
  "boxer4": dict(fire=[0, 180, 360, 540], idle=750, red=7000, body=110, pipe=2.1, bright=0.8, cyc=720, unequal=0.0035),
  "i6": dict(fire=[k * 120 for k in range(6)], idle=700, red=7200, body=160, pipe=1.9, bright=1.1, cyc=720, turbo=1),
  "vr6": dict(fire=[k * 120 for k in range(6)], idle=750, red=6800, body=140, pipe=2.0, bright=1.0, cyc=720, unequal=0.0012),
  "flat6": dict(fire=[k * 120 for k in range(6)], idle=900, red=9000, body=180, pipe=1.6, bright=1.35, cyc=720, intake=1),
  "v8": dict(fire=[k * 90 for k in range(8)], banks=[0, 1, 1, 0, 1, 0, 0, 1], idle=650, red=6600, body=85, pipe=2.4, bright=0.85, cyc=720, burble=1),
  "v10": dict(fire=[k * 72 for k in range(10)], idle=900, red=8700, body=200, pipe=1.4, bright=1.5, cyc=720, intake=1),
  "v12": dict(fire=[k * 60 for k in range(12)], idle=950, red=9000, body=220, pipe=1.3, bright=1.6, cyc=720, intake=1),
  "w16": dict(fire=[(i * 45 * 7) % 720 for i in range(16)], idle=800, red=6700, body=110, pipe=2.2, bright=1.0, cyc=720, turbo=4),
  "radial9": dict(fire=[0, 400, 80, 480, 160, 560, 240, 640, 320], idle=600, red=2600, body=55, pipe=2.8, bright=0.6, cyc=720, prop=1),
  "opposed": dict(fire=[0, 120, 240], idle=600, red=2400, body=60, pipe=2.6, bright=0.55, cyc=360, turbo=1, diesel=1),
  "h16": dict(fire=[(i * 45 + (0 if i < 8 else 22)) % 720 for i in range(16)], idle=1100, red=10500, body=230, pipe=1.2, bright=1.7, cyc=720, intake=1),
  "x24": dict(fire=[(i * 210) % 720 for i in range(24)], idle=600, red=3200, body=70, pipe=2.5, bright=0.8, cyc=720, prop=1, turbo=1),
}
def rpm_at(e, u):   # == story.js rpmAt
  I, R = e["idle"], e["red"]
  if u < 2.2: return I * (1 + 0.03 * math.sin(u * 7))
  if u < 2.75: k = (u - 2.2) / 0.55; return I + (R * 0.55 - I) * math.sin(math.pi * min(1, k)) ** 0.7
  if u < 6.75: k = (u - 2.75) / 4.0; return I + (R - I) * (1 - (1 - k) ** 1.8) * (0.9 + 0.1 * k)
  if u < 7.3: return R * (0.985 + 0.015 * math.sin(u * 60))
  k = (u - 7.3) / 1.3; return I + (R - I) * math.exp(-k * 3.2)
FILM_IDLE, FILM_RED = 150, 1200          # == story.js: the slow-motion clock shared with the picture
def film_rpm(e, u): return rpm_at(e, u)       # real speed: the same clock as story.js
def load_at(u): return 1.0 if 2.75 < u < 7.3 else 0.7 if 2.2 < u < 2.75 else 0.22

def filt(x, lo=None, hi=None, order=4):
  X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
  if hi: X /= 1 + (f / hi) ** order
  if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
  return np.fft.irfft(X, len(x))
def comb(x, delay_s, fb=0.55):          # a pipe: feedback delay (resonances at c / 2L)
  d = max(1, int(delay_s * SR)); y = x.copy()
  for i in range(d, len(y)): y[i] += fb * y[i - d]
  return y

def engine_track(key, seg_len, u0=0.0):   # u0 < 0: the track starts before the section (the intro), on the same clock
  e = E[key]; n = int((seg_len - u0) * SR); out = np.zeros((2, n)); body = np.zeros(n); crackle = np.zeros(n)
  # true crank angle: integrate rpm at audio rate (deg)
  u = u0 + np.arange(n) / SR; um = np.arange(int(seg_len * 1000) + 2) * 0.001; frm = np.array([film_rpm(e, x) for x in um])
  thm = np.concatenate([[0], np.cumsum(frm[:-1] * 6 * 0.001)])                       # θ at each ms (== thetaVis)
  th = np.where(u < 0, film_rpm(e, 0) * 6 * u, np.interp(np.maximum(u, 0), um, thm)); rpm = np.interp(np.maximum(u, 0), um, np.array([rpm_at(e, x) for x in um])); cyc = e["cyc"]
  banks = e.get("banks", [0] * len(e["fire"]))
  bankSig = [np.zeros(n), np.zeros(n)]
  # one pulse per power stroke: a sharp pressure step + the pipe's damped ring (frequency rises a little with gas temperature)
  for ci, f0 in enumerate(e["fire"]):
    k0 = math.ceil((th[0] - f0) / cyc);
    while True:
      ang = f0 + k0 * cyc; idx = np.searchsorted(th, ang)
      if idx >= n: break
      t0 = idx + (int(e.get("unequal", 0) * SR) if ci % 2 else 0)
      if t0 >= n: break
      ld = load_at(u[idx]); r = rpm[idx] / e["red"]; amp = (0.35 + 0.65 * ld) * (0.6 + 0.4 * r)
      L = int(0.06 * SR); tt = np.arange(L) / SR
      fb = e["body"] * (0.7 + 0.8 * r); thump = np.sin(2 * np.pi * (fb * (1 + 1.2 * np.exp(-tt * 80))) * tt) * np.exp(-tt / (0.016 - 0.011 * r))
      click = filt(rng.standard_normal(L), 900, 9000) * np.exp(-tt / 0.0018) * (0.5 + e["bright"] * 0.4 * ld)
      p = (thump * 1.2 + click) * amp * (1 + 0.06 * rng.standard_normal())
      seg = bankSig[banks[ci]]; m = min(L, n - t0); seg[t0:t0 + m] += p[:m]
      # overrun: on lift-off, unburnt fuel pops in the hot pipe
      if 7.3 < u[idx] < 8.2 and rng.random() < 0.10 * e["bright"]:
        bl = int(0.04 * SR); b2 = rng.standard_normal(bl) * np.exp(-np.arange(bl) / SR / 0.008) * 1.8; mm = min(bl, n - t0); crackle[t0:t0 + mm] += b2[:mm]
      k0 += 1
  for b in range(2): bankSig[b] = comb(filt(bankSig[b], 30, 10000), e["pipe"] / 343 * (1 + 0.07 * b), 0.3)
  ex = bankSig[0] + bankSig[1] * (1.0 if e.get("banks") else 0)
  if e.get("burble"): ex = bankSig[0] * 1.0 + bankSig[1] * 0.85
  # intake howl: a resonant tube excited by the pulse train, brighter at high rpm
  if e.get("intake"): ex += filt(comb(ex * 0.25, 0.0021, 0.7), 600, 4000) * np.clip((rpm / e["red"]) ** 2, 0, 1) * 0.6
  # turbos: a whine that follows boost (lags the throttle), a blow-off flutter on lift-off
  if e.get("turbo"):
    boost = np.clip(np.convolve(np.clip((rpm / e["red"] - 0.3) / 0.7, 0, 1) * (u > 2.75) * (u < 7.3), np.ones(9600) / 9600, "same"), 0, 1)
    f = 3000 + 5000 * boost; ph = np.cumsum(f) / SR; ex += np.sin(2 * np.pi * ph) * boost * 0.05 * e["turbo"] ** 0.5
    i0 = int((7.3 - u0) * SR); bl = int(0.6 * SR); fl = filt(rng.standard_normal(bl), 800, 6000) * np.exp(-np.arange(bl) / SR / 0.25) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 28 * np.arange(bl) / SR))) * 0.4
    if i0 + bl < n: ex[i0:i0 + bl] += fl
  # propeller: blade-pass hum (2 blades) + wash
  if e.get("prop"):
    bp = np.gradient(th) * SR / 360 * 2; ph = np.cumsum(bp) / SR; ex += (np.sin(2 * np.pi * ph) + 0.4 * np.sin(4 * np.pi * ph)) * 0.18 + filt(rng.standard_normal(n), 100, 1500) * 0.06 * rpm / e["red"]
  if e.get("diesel"): ex += filt(rng.standard_normal(n), 2000, 7000) * 0.02   # injector clatter bed
  mech = filt(rng.standard_normal(n), 3000, 9000) * 0.012 * (rpm / e["red"])      # valvetrain / chain
  mono = ex + crackle + mech
  mono /= (np.percentile(np.abs(mono), 99.7) + 1e-6)
  env = np.clip(np.minimum((u - u0) / 0.35, (seg_len - u) / 0.35), 0, 1)
  pan = 0.15 * np.sin(u * 0.6)
  out[0] = mono * env * (1 - pan); out[1] = mono * env * (1 + pan)
  return out * 0.55

# ---------------------------------------------------------------- an original racing track: 128 BPM, A minor, drums + bass + arp + pad
def music(dur):
  n = int(dur * SR); t = np.arange(n) / SR; o = np.zeros(n); bpm = 128; beat = 60 / bpm
  def kick(): L = int(0.35 * SR); tt = np.arange(L) / SR; f = 50 + 120 * np.exp(-tt * 30); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7)
  def snare(): L = int(0.25 * SR); tt = np.arange(L) / SR; return (filt(rng.standard_normal(L), 1500, 9000) * np.exp(-tt * 18) * 0.6 + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 25) * 0.4)
  def hat(): L = int(0.06 * SR); tt = np.arange(L) / SR; return filt(rng.standard_normal(L), 7000, 15000) * np.exp(-tt * 60) * 0.25
  K, Sn, Ht = kick(), snare(), hat()
  prog_ = [57, 53, 48, 55]   # A F C G (MIDI roots)
  def put(sig, at, g):
    i = int(at * SR); m = min(len(sig), n - i)
    if m > 0: o[i:i + m] += sig[:m] * g
  nb = int(dur / beat)
  for b in range(nb):
    tb = b * beat; bar = b // 4; root = prog_[bar % 4]; inten = 0.4 if tb < T0 + 0.5 else 1.0
    put(K, tb, 0.9 * inten)
    if b % 4 in (1, 3): put(Sn, tb, 0.55 * inten)
    for s in (0, 0.5): put(Ht, tb + s * beat, 0.5 * inten)
    # bass: off-beat saw stabs
    for s in (0.5,):
      L = int(beat * 0.45 * SR); tt = np.arange(L) / SR; f = 440 * 2 ** ((root - 12 - 69) / 12); saw = 2 * ((f * tt) % 1) - 1
      put(filt(saw, None, 900) * np.exp(-tt * 6), tb + s * beat, 0.32 * inten)
    # arp: root, minor third/third, fifth, octave in 16ths
    for s, iv in enumerate([0, 7, 12, 7]):
      L = int(beat * 0.22 * SR); tt = np.arange(L) / SR; f = 440 * 2 ** ((root + iv + 12 - 69) / 12)
      put((np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 + np.sin(2 * np.pi * f * 2 * tt) * 0.3) * np.exp(-tt * 14), tb + s * beat / 4, 0.05 * inten)
  # pad: sustained chords per bar
  for bar in range(nb // 4 + 1):
    root = prog_[bar % 4]; tb = bar * 4 * beat; L = int(4 * beat * SR); tt = np.arange(L) / SR; ch = sum(np.sin(2 * np.pi * 440 * 2 ** ((root + iv - 69) / 12) * tt + iv) for iv in (0, 3 if root in (57,) else 4, 7, 12))
    put(filt(ch, None, 2500) * np.minimum(1, tt / 0.6) * np.minimum(1, (4 * beat - tt) / 0.6) * 0.035, tb, 1)
  # risers into each engine's pull (a noise sweep, 1.5 s before the hard pull at u = 2.75)
  for i in range(N):
    ts = T0 + i * SEG + 2.75 - 1.5; L = int(1.5 * SR); tt = np.arange(L) / SR; x = rng.standard_normal(L)
    sw = np.array([0.0]); y = filt(x, 400, 9000) * (tt / 1.5) ** 2 * 0.12; put(y, ts, 1)
  return o

mus = music(DUR); mus /= np.abs(mus).max() + 1e-9
out = np.zeros((2, NS))
for i, key in enumerate(ORDER):
  # engine 1 starts at t = 0 (idling under the title)
  tr = engine_track(key, SEG + 0.3, -T0 if i == 0 else 0.0); i0 = 0 if i == 0 else int((T0 + i * SEG) * SR)
  m = min(tr.shape[1], NS - i0); out[:, i0:i0 + m] += tr[:, :m]
  print(key, "ok", flush=True)
# intro: the first engine idling under the title
pass   # (the intro is now the start of engine 1's own track: see the loop above)
# finale: all 16 at constant FILM_RED, θ = (t − TF)·rpm·6 + j·50 — exactly the picture's formula, one bang per spark
nf = int(FIN * SR); fin = np.zeros(nf); tt = np.arange(nf) / SR
for j, key in enumerate(ORDER):
  e = E[key]; fr2 = e["red"]; th = tt * fr2 * 6 + j * 50
  for f0 in e["fire"]:
    k0 = math.ceil((th[0] - f0) / e["cyc"])
    while True:
      idx = int(math.ceil(((f0 + k0 * e["cyc"]) - j * 50) / (fr2 * 6) * SR))
      if idx >= nf: break
      if idx >= 0:
        L = int(0.05 * SR); q = np.arange(L) / SR; p = (np.sin(2 * np.pi * e["body"] * 1.05 * q) * np.exp(-q / 0.012) + rng.standard_normal(L) * np.exp(-q / 0.0015) * 0.4) * 0.25
        m = min(L, nf - idx); fin[idx:idx + m] += p[:m]
      k0 += 1
fin = comb(filt(fin, 30, 10000), 0.006, 0.3); fin /= np.abs(fin).max() + 1e-9
fin *= np.clip(np.minimum(tt / 0.5, (FIN - tt) / 1.2), 0, 1); i0 = int(TF * SR); m = min(nf, NS - i0); out[:, i0:i0 + m] += np.vstack([fin, fin])[:, :m] * 0.6
# music under the engines: ducks while an engine is at the hard pull
duck = np.ones(NS); tt = np.arange(NS) / SR
for i in range(N): a = T0 + i * SEG; duck -= 0.6 * np.clip(np.minimum((tt - a - 2.6) / 0.3, (a + 7.45 - tt) / 0.4), 0, 1)
mix = out * 1.6 + np.vstack([filt(mus, 70, None, 2), filt(mus, 70, None, 2)]) * 0.13 * duck
mix[:, int((TF + FIN) * SR):] *= 0.6
# loudness: a compressor (50 ms RMS envelope, ratio ~3:1 above −30 dB) + make-up gain, then a soft limiter (tanh) —
# a few sharp pops used to set the peak and left the engines whisper-quiet
mono = mix.mean(0); w = int(0.05 * SR); env = np.sqrt(np.convolve(mono ** 2, np.ones(w) / w, "same") + 1e-9)
thr = 0.03; gain = np.where(env > thr, (env / thr) ** (-2 / 3), 1.0); gain = np.convolve(gain, np.ones(w) / w, "same")
mix = mix * gain; mix *= 0.16 / (np.sqrt((mix ** 2).mean()) + 1e-9)
mix = np.tanh(mix * 1.6) / np.tanh(1.6) * 0.95
with wave.open("score.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix.T, -1, 1) * 32767).astype("<i2").tobytes())
print("score.wav", DUR, "s")
