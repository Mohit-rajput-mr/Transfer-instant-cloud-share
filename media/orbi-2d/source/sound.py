"""python sound.py : voice + small sounds + our own tune -> score.wav; all times come from film.py"""
import numpy as np, soundfile as sf, json, sys, subprocess
T = json.loads(subprocess.check_output([sys.executable, 'film.py', 'times'])); S1, S2, END, VO = T['S1'], T['S2'], T['END'], T['VO']; SR = 48000; n = int(SR * END); R = np.random.default_rng(4); out = np.zeros((n, 2))
def lp(x, f): X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (q / f) ** 6), len(x))
def bp(x, a, b): return lp(x, b) - lp(x, a)
def put(x, t, g=1., pan=0., b=None):
    b = out if b is None else b; i = int(max(0, t) * SR); m = min(len(x), n - i)
    if m > 0: b[i:i + m, 0] += x[:m] * g * np.cos((pan + 1) * np.pi / 4) * 1.414; b[i:i + m, 1] += x[:m] * g * np.sin((pan + 1) * np.pi / 4) * 1.414
def env(m, a, d): t = np.arange(m) / SR; return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def noise(d): return R.standard_normal(int(d * SR))
def verb(x, sec, br, g, seed): r = np.random.default_rng(seed); m = int(sec * SR); h = np.stack([lp(r.standard_normal(m), br) * np.exp(-np.arange(m) / SR / (sec / 6)) for _ in (0, 1)], 1); k = len(x) + m; y = np.fft.irfft(np.fft.rfft(x, k, axis=0) * np.fft.rfft(h, k, axis=0), k, axis=0)[:len(x)]; return y * g * np.sqrt((x ** 2).mean() / max((y ** 2).mean(), 1e-12))
def whoosh(d): m = int(d * SR); return bp(noise(d), 500, 3800) * np.sin(np.linspace(0, np.pi, m)) ** 2
def pop(f, d=.16): m = int(d * SR); t = np.arange(m) / SR; return np.sin(2 * np.pi * f * (t + .02 * (1 - np.exp(-t * 40)))) * env(m, .002, .035)
hz = lambda k: 440 * 2 ** ((k - 69) / 12)
def pluck(k, d=1.6): m = int(d * SR); q = np.arange(m) / SR; f = hz(k); return (np.sin(2 * np.pi * f * q) + .32 * np.sin(4 * np.pi * f * q) * np.exp(-q * 5) + .14 * np.sin(2 * np.pi * f * 3.01 * q) * np.exp(-q * 9)) * env(m, .004, .42)
V = np.zeros((n, 2)); DU = {}
for k, t in VO.items(): y, sr = sf.read(f'vo/{k}.wav'); DU[k] = len(y) / sr; y = np.interp(np.arange(int(len(y) * SR / sr)) * sr / SR, np.arange(len(y)), y); y = y / np.abs(y).max(); put(np.tanh(y * 1.5) / np.tanh(1.5), t, .60, 0, V)
V += verb(V, .3, 4500, .07, 1); F = np.zeros((n, 2)); idea = VO['a'] + DU['a'] * .70
t = 0
while t < idea - .45:                                                          # pencil: short strokes, lifted at every line end like the hand
    if (t % 1.7) < 1.44: put(bp(noise(.075), 2200, 7500) * env(int(.075 * SR), .012, .03), t, .035 * R.uniform(.6, 1.2), -.15, F)
    t += .092
put(whoosh(.26), idea - .08, .05, .2, F); put(pop(620), idea + .15, .22, .3, F)
for i, k in enumerate((84, 88, 91, 96)): put(pluck(k, 1.6), idea + .17 + i * .06, .05, .3, F)
put(whoosh(.42), S1 - .2, .08, 0, F); put(whoosh(.42), S2 - .2, .08, 0, F); put(pop(180, .2), S1 + .12, .20, .3, F); b0 = S1 + .35 + DU['b'] * .46; put(whoosh(.22), S1 + .3, .05, .3, F); put(whoosh(.24), S1 + .4 + DU['b'] * .42, .05, .3, F)
for i in range(9): put(bp(noise(.09), 1800, 6000) * env(int(.09 * SR), .02, .03), S1 + .45 + i * .085, .025, .3, F)
for i in range(5): put(pop(330 * 2 ** (i * 2.4 / 12)), b0 + i * .13 + .06, .17, .1 + i * .12, F)
m = int(.6 * SR); q = np.arange(m) / SR; put(np.sin(2 * np.pi * (420 * q + 480 * q ** 2)) * np.sin(np.linspace(0, np.pi, m)) ** 2, b0 + .75, .035, .4, F); put(pluck(96), b0 + 1.35, .07, .5, F)
sys.argv = ['x']; import film
dd = np.arange(0, 1.72, .002); V_ = 420; TS = 1.72; ds = np.where(dd < TS - .5, V_ * dd, V_ * (TS - .5) + V_ * (dd - TS + .5) - V_ * (dd - TS + .5) ** 2); half = np.floor(ds / (140 / .56) * 2)
for t in [0.] + list(dd[1:][np.diff(half) > 0]) + [1.70]: m = int(.26 * SR); q = np.arange(m) / SR; put(lp(noise(.26), 420)[:m] * env(m, .002, .035) * 5 + np.sin(2 * np.pi * 95 * q) * env(m, .002, .045) * .8, S2 + t, .11, -.4 + .25 * t, F)
put(whoosh(.3), S2 + 1.76, .04, .2, F); put(whoosh(.22), VO['c'] + DU['c'] * .66, .04, .2, F); put(pluck(95), VO['c'] + DU['c'] + .3, .06, .2, F); put(pluck(100), VO['c'] + DU['c'] + .37, .05, .2, F)
out += F + verb(F, .4, 3500, .2, 2); M = np.zeros((n, 2)); bar = 2.4; CH = ((48, 55, 64, 71, 74), (45, 52, 60, 67, 71), (41, 48, 57, 64, 67), (43, 50, 59, 64, 74))
for b in range(int(END / bar) + 1):
    ch = CH[b % 4]; m = int((bar + .7) * SR); q = np.arange(m) / SR; e = np.minimum(1, q / .6) * np.minimum(1, (bar + .7 - q) / .7)
    for j, k in enumerate(ch): put(sum(np.sin(2 * np.pi * hz(k) * c * q + j) for c in (.997, 1.003)) * e, b * bar, .015 / (1 + .2 * j), (-1) ** j * .4, M)
    for i, j in enumerate((0, 2, 3, 4, 2, 3, 4, 3)): put(pluck(ch[j] + 12 * (j > 0)), (b + i / 8) * bar, .040 if i else .055, (-.35, .3, -.15, .4)[i % 4], M)
    for i in range(4): put(bp(noise(.05), 5000, 11000) * env(int(.05 * SR), .001, .012), (b + i / 4 + .125) * bar, .018, .2, M)
M += verb(M, 1.6, 5000, .4, 3); en = lp(np.abs(V).mean(1), 6); out += M * (1 - .45 * np.clip(en / .07, 0, 1))[:, None] * 1.1; out += V
t = np.arange(n) / SR; out *= (np.minimum(1, t / .05) * np.minimum(1, (END - t) / .6))[:, None]; pk = np.abs(out).max(); sf.write('score.wav', out * .84 / pk, SR, subtype='PCM_16'); print('end', END, 'peak', round(20 * np.log10(pk), 1))
