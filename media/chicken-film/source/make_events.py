import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
ev = [{"t": round(A[k], 2), "k": "move"} for k in ["l4", "l10", "l13", "l19", "l22", "l26", "l28", "l30"]] + [{"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
