import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; D = {l["key"]: l["dur"] for l in d["lines"]}
fr = lambda k, a: A[k] + D[k] * a
ev = []; add = lambda t, k: ev.append({"t": round(t, 2), "k": k})
add(fr("hook", 0.05), "word"); add(fr("hook", 0.6), "strike")                 # title; the line drives straight through
for k in ["climb", "flat", "machine", "hot", "water", "twin", "split", "meet"]: add(A[k], "move")
add(fr("climb", 0.6), "move"); add(fr("climb", 0.75), "click"); add(fr("flat", 0.3), "lid"); add(fr("flat", 0.55), "done")
add(fr("machine", 0.45), "move"); add(fr("machine", 0.8), "click"); add(fr("hot", 0.25), "click"); add(fr("hot", 0.7), "launch")
add(fr("water", 0.45), "move"); [add(fr("water", 0.5 + 0.1 * i), "click") for i in range(4)]; add(fr("water", 0.88), "click")
add(fr("twin", 0.32), "move"); [add(fr("escape", 0.1 + 0.13 * i), "tap") for i in range(4)]; add(fr("escape", 0.62), "move")
add(fr("split", 0.3), "click"); add(fr("split", 0.5), "launch"); add(fr("meet", 0.3) + 0.1, "burn"); add(fr("meet", 0.62), "done")
add(A["orbi"] + 0.1, "word"); add(fr("orbi", 0.55), "tap"); add(fr("orbi2", 0.48), "launch"); add(fr("orbi2", 0.72), "arrive"); add(fr("orbi2", 0.8), "click"); add(A["end"], "end")
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
