# After swapping a voice take in vo/: recompute vo/lines.json positions exactly as kit/vo.py does (start 0.35 s, each line
# then its gap), without regenerating any take.
import json, soundfile as sf
S = json.load(open("script.json")); out, at = [], 0.35
for l in S:
    d = sf.info(f"vo/{l['key']}.wav").duration
    out.append({"key": l["key"], "text": l["text"], "dur": round(d, 3), "at": round(at, 2)}); at += d + l["gap"]
sr = sf.info("vo/hook.wav").samplerate
json.dump({"sr": sr, "lines": out, "duration": round(at + 1.8, 2)}, open("vo/lines.json", "w"), indent=1)
print("duration", round(at + 1.8, 2))
