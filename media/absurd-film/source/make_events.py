import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; E = {l["key"]: l["at"] + l["dur"] for l in d["lines"]}
cuts = [2.25, A["shave"], A["mistake"], A["fish"], A["walk"], A["walk"] + 1.6, A["whisper"] + 0.6, A["back"], E["back"] + 0.05, A["now"], A["task"], A["horse"]]   # shot changes in story.js
ev = [{"t": round(c, 2), "k": "move"} for c in cuts] + [{"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print("music off", round(A["horse"] + 1.45, 2), round(A["end"], 2))
