# vo/lip.json: mouth-open envelope per line at 60 per second (0..1), from each vo/<key>.wav. Run after kit/vo.py.
import json, numpy as np, soundfile as sf
L = json.load(open("vo/lines.json"))["lines"]; out = {}
for l in L:
    y, sr = sf.read(f"vo/{l['key']}.wav"); y = y if y.ndim == 1 else y.mean(1)
    hop = sr // 60; n = len(y) // hop; rms = np.array([np.sqrt(np.mean(y[i * hop:(i + 2) * hop] ** 2)) for i in range(n)])
    rms = np.convolve(rms, np.ones(3) / 3, "same"); e = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1) ** 0.7
    e[e < 0.08] = 0; out[l["key"]] = [round(float(v), 2) for v in e]
json.dump(out, open("vo/lip.json", "w")); print(len(out), "lines")
