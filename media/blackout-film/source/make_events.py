import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; E = {l["key"]: l["at"] + l["dur"] for l in d["lines"]}
fr = lambda k, a: A[k] + (E[k] - A[k]) * a
cuts = [A["cbu"] - 0.15, A["may"] - 0.15, fr("may", 0.8), A["spins"] - 0.15, A["chute"] - 0.15, A["drift"] - 0.15, A["short"] - 0.15, A["off"] - 0.15, A["used"] - 0.15, A["cobweb"] - 0.15, A["sweep"] - 0.15, A["breeze"] - 0.15, A["back"] - 0.15]   # shot changes in story.js
ev = [{"t": round(c, 2), "k": "move"} for c in cuts] + [{"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": ev, "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
