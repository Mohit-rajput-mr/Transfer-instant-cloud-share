# events.json for kit/synth.py (voice + our own music bed + extra.wav). Cue times come from story.js (tcues.json, by dump_cues.cjs).
import json
d = json.load(open("vo/lines.json"))
json.dump({"events": [], "vo": {l["key"]: l["at"] for l in d["lines"]}, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print("events.json", d["duration"])
