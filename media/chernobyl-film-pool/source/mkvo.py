# Lines -> one voice track and vo/lines.json for this cut:  mkvo.py land|port   (takes live in vo/<key>.wav; run words.py after it)
import json, os, sys
import numpy as np, soundfile as sf
cut = sys.argv[1]; S = [l for l in json.load(open("script.json")) if l["cut"] in (cut, "both")]; at, out, sr = 0.3, [], 24000; buf = []
G = json.load(open("gaps.json")).get(cut, {}) if os.path.exists("gaps.json") else {}
for l in S:
    p = f"vo/{l['key']}.wav"
    if os.path.exists(p): y, sr = sf.read(p)
    else: y = np.zeros(int(sr * len((l.get("say") or l["text"]).split()) / 2.75)); print("no take yet:", l["key"])
    out.append({"key": l["key"], "text": l["text"], "at": round(at, 3), "dur": round(len(y) / sr, 3)}); buf.append((at, y)); at += len(y) / sr + G.get(l["key"], l["gap"])
D = round(at + 2.2, 2); w = np.zeros(int(D * sr) + 1)
for a, y in buf: i = int(a * sr); w[i:i + len(y)] += y
sf.write("vo/voice.wav", w, sr, subtype="PCM_16"); json.dump({"sr": sr, "lines": out, "duration": D}, open("vo/lines.json", "w"), indent=1); print(cut, "duration", D)
