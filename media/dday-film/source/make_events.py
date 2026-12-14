# events.json for kit/synth.py: no UI sounds in this film (the sound design is all in extra.wav), only the voice times.
import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
json.dump({"events": [], "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print("events.json", d["duration"])
