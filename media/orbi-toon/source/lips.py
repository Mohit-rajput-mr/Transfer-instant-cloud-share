"""mouth shapes from the voice itself: how loud (open) and how bright (wide), 48 a second"""
import json, numpy as np, soundfile as sf
F = 48; out = {'fps': F}
for l in json.load(open('vo/lines.json'))['lines']:
    y, sr = sf.read(f"vo/{l['key']}.wav"); n = int(len(y) / sr * F) + 2; e, c = [], []
    for i in range(n):
        s = y[max(0, int((i - .8) / F * sr)):int((i + .8) / F * sr)]
        if len(s) < 200: e.append(0); c.append(.5); continue
        S = np.abs(np.fft.rfft(s * np.hanning(len(s)))); f = np.fft.rfftfreq(len(s), 1 / sr); b = (f > 150) & (f < 5000); e.append(np.sqrt((s ** 2).mean())); c.append((S[b] * f[b]).sum() / max(S[b].sum(), 1e-9))
    e = np.array(e); e = np.clip((e / np.percentile(e, 92) - .10) / .9, 0, 1) ** .75; c = np.clip((np.array(c) - 600) / 1500, 0, 1); k = np.array([.25, .5, .25]); e = np.convolve(e, k, 'same'); c = np.convolve(c, k, 'same'); e[0] = e[-1] = 0; out[l['key']] = [[round(float(a), 3), round(float(b), 3)] for a, b in zip(e, c)]
json.dump(out, open('vo/lips.json', 'w'))
