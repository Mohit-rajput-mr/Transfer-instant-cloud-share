"""Sound for the test: voice in a small room, his steps, cloth, a soft clock and night air, and a small own tune. All made here."""
import numpy as np, soundfile as sf, json
SR = 48000; D = 11.8; n = int(SR * D); out = np.zeros((n, 2)); R = np.random.default_rng(4)
def lp(x, f):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (q / f) ** 6), len(x))
def bp(x, a, b): return lp(x, b) - lp(x, a)
def put(x, t, g=1., pan=0., bus=None):
    b = out if bus is None else bus; i = int(t * SR); m = min(len(x), n - i)
    if m > 0: b[i:i + m, 0] += x[:m] * g * np.cos((pan + 1) * np.pi / 4) * 1.414; b[i:i + m, 1] += x[:m] * g * np.sin((pan + 1) * np.pi / 4) * 1.414
def env(m, a, d): t = np.arange(m) / SR; return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def ir(sec, bright, seed): r = np.random.default_rng(seed); m = int(sec * SR); return np.stack([lp(r.standard_normal(m), bright) * np.exp(-np.arange(m) / SR / (sec / 6)) for _ in (0, 1)], 1)
def verb(x, h, g):
    m = len(x) + len(h); y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(h, m, axis=0), m, axis=0)[:len(x)]; return y * g * np.sqrt((x ** 2).mean() / max((y ** 2).mean(), 1e-12))
# voice
V = np.zeros((n, 2)); L = {l['key']: l for l in json.load(open('vo/lines.json'))['lines']}
for k, t in {'hi': 2.80, 'code': 5.10, 'go': 8.65}.items():
    y, sr = sf.read(f'vo/{k}.wav'); y = np.interp(np.arange(int(len(y) * SR / sr)) * sr / SR, np.arange(len(y)), y); y = y / np.abs(y).max(); y = np.tanh(y * 1.5) / np.tanh(1.5); put(y, t, .62, 0, V)
V += verb(V, ir(.35, 4500, 1), .10)
# steps on wood, then on the rug
F = np.zeros((n, 2)); steps = [(0.02, -.6, 1), (.40, -.55, 1), (.80, -.42, 1), (1.20, -.28, .7), (1.60, -.15, .5), (2.00, -.05, .5), (2.42, .03, .45), (2.80, 0, .35)]
for t, p, w in steps:
    m = int(.28 * SR); q = np.arange(m) / SR; x = lp(R.standard_normal(m), 420) * env(m, .002, .035) * 5 + np.sin(2 * np.pi * (92 + R.uniform(-8, 8)) * q) * env(m, .002, .045) * .8 + w * bp(R.standard_normal(m), 900, 2600) * env(m, .001, .012) * 1.0; put(x, t, .17 * (.65 + .35 * w), p, F)
    m = int(.22 * SR); put(bp(R.standard_normal(m), 1500, 5000) * np.sin(np.linspace(0, np.pi, m)) ** 2, max(0, t - .2), .018, p, F)
for t, g in ((2.62, 1.2), (2.9, 1), (4.35, .8), (5.1, 1.1), (6.1, 1.1), (7.0, 1.3), (8.1, 1.1), (8.7, 1), (10.4, .9)): m = int(.34 * SR); put(bp(R.standard_normal(m), 700, 4200) * np.sin(np.linspace(0, np.pi, m)) ** 2, t, .035 * g, .1, F)
out += F + verb(F, ir(.4, 3000, 2), .28)
# music: soft plucks and a warm pad (C maj9 -> A min9 -> F maj9 -> G)
M = np.zeros((n, 2)); hz = lambda k: 440 * 2 ** ((k - 69) / 12)
def pluck(k, d=1.6): m = int(d * SR); q = np.arange(m) / SR; f = hz(k); return (np.sin(2 * np.pi * f * q) + .32 * np.sin(4 * np.pi * f * q) * np.exp(-q * 5) + .14 * np.sin(2 * np.pi * f * 3.01 * q) * np.exp(-q * 9)) * env(m, .004, .42)
for b, (t0, ch) in enumerate(((0, (48, 55, 64, 71, 74)), (2.95, (45, 52, 60, 67, 71)), (5.9, (41, 48, 57, 64, 67)), (8.85, (43, 50, 59, 64, 74)))):
    m = int(3.6 * SR); q = np.arange(m) / SR; e = np.minimum(1, q / .8) * np.minimum(1, (3.6 - q) / .9)
    for j, k in enumerate(ch): put(sum(np.sin(2 * np.pi * hz(k) * c * q + j) for c in (.997, 1.003)) * e, t0, .016 / (1 + .2 * j), (-1) ** j * .4, M)
    for i, j in enumerate((0, 2, 3, 4, 2, 3, 4, 3)): put(pluck(ch[j] + 12 * (j > 0)), t0 + i * .36875, .042 if i else .055, (-.35, .3, -.15, .4)[i % 4], M)
for i, k in enumerate((84, 88, 91, 96, 100)): put(pluck(k, 1.8), 7.18 + i * .075, .040, -.2 + .15 * i, M)                       # the moon twinkles
for i, k in enumerate((88, 95)): put(pluck(k, 1.4), 10.78 + i * .07, .05, .1, M)                                                 # the wink
M += verb(M, ir(1.8, 5000, 3), .45)
en = lp(np.abs(V).mean(1), 6); duck = 1 - .42 * np.clip(en / .07, 0, 1); out += M * duck[:, None] * 1.25
air = np.stack([lp(R.standard_normal(n), 260) for _ in (0, 1)], 1); out += air * .012
for i in range(24): m = int(.05 * SR); put(bp(R.standard_normal(m), 1800, 3600) * env(m, .0005, .006), .25 + i * .5, .020 if i % 2 else .015, .55)
out += V; t = np.arange(n) / SR; out *= (np.minimum(1, t / .12) * np.minimum(1, (D - t) / .5))[:, None]; pk = np.abs(out).max(); out *= .84 / pk; sf.write('score.wav', out, SR, subtype='PCM_16'); print('peak in', round(20 * np.log10(pk), 1), 'rms dB', round(20 * np.log10(np.sqrt((out ** 2).mean())), 1))
