# test timings before the voice is complete: real durations where a line exists, else 2.6 words/s
import json, os, wave
at, out = 0.35, []
for l in json.load(open("script.json")):
    f = f"vo/{l['key']}.wav"; d = wave.open(f).getnframes() / 24000 if os.path.exists(f) else len(l["text"].split()) / 2.7
    out.append({"key": l["key"], "text": l["text"], "dur": round(d, 3), "at": round(at, 2)}); at += d + l["gap"]
json.dump({"sr": 24000, "lines": out, "duration": round(at + 1.8, 2)}, open("vo/lines.json", "w"), indent=1); print([(o["key"], o["at"]) for o in out], at)
