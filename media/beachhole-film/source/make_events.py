# events.json for kit/synth.py: the voice start times, a soft hit on the first word, whooshes on the big cuts, the end card.
import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; C = json.load(open("cues.json"))["T"]
ev = [{"t": round(A["r1"] + 0.05, 2), "k": "word"}]
for k in ("sea", "up", "race", "build", "cube", "open", "tower", "scour", "junk", "warn", "ramp", "house", "plus", "drain", "coming", "through", "roof", "congr"):
    ev.append({"t": round(C[k], 2), "k": "move"})
ev.append({"t": round(A["end"], 2), "k": "end"})
json.dump({"events": ev, "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
