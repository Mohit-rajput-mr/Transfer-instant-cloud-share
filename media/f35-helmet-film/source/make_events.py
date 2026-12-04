import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
cuts = ["tail", "jet", "six", "updown", "seat", "proj", "down", "symb", "why", "keep", "scan", "cost", "loop"]   # shot changes in story.js
ev = [{"t": round(A[k], 2), "k": "move"} for k in cuts] + [{"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
