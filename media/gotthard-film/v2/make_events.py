import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
ev = [{"t": round(A[k], 2), "k": "move"} for k in ["l4", "l5", "l7", "l9", "l11", "l12", "l13", "l15", "l17", "l18"]] + [{"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
