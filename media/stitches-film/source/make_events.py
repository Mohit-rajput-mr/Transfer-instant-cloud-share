import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
ev = [{"t": round(A["l1"] + 0.05, 2), "k": "word"}, {"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
