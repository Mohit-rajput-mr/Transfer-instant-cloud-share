import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; D = {l["key"]: l["dur"] for l in d["lines"]}
fr = lambda k, a: A[k] + D[k] * a
ev = []; add = lambda t, k: ev.append({"t": round(t, 2), "k": k})
for k in A:
    if k not in ("hook", "end"): add(A[k], "move")
# shots: tracer whoosh + impact
for i in range(3): add(fr("hook", 0.12 + i * 0.03), "strike")
add(fr("hook", 0.3), "click"); add(fr("hook", 0.47), "word"); add(fr("hook", 0.57), "word")
add(fr("hook", 0.7), "strike"); add(fr("hook", 0.78), "word")
for i in range(9): add(fr("glass", 0.1 + i * 0.083), "tap")
add(fr("catch", 0.05), "strike"); add(fr("catch", 0.22), "word"); add(fr("catch", 0.5), "click"); add(fr("catch", 0.8), "done")
for i in range(5): add(fr("door", 0.06 + i * 0.045), "strike")
for i in range(3): add(fr("door", 0.6 + i * 0.08), "click")
for i in range(4): add(fr("armor", 0.3 + i * 0.13), "word")
add(fr("jet", 0.22), "word"); add(fr("jet", 0.58), "word"); add(fr("jet", 0.72), "done")
add(fr("tyres", 0.2), "strike"); add(fr("tyres", 0.38), "burn")
add(fr("runflat", 0.1), "click"); add(fr("runflat", 0.5), "burn"); add(fr("runflat", 0.72), "done")
add(fr("bomb", 0.5), "tap"); add(fr("bomb", 0.7), "tap"); add(fr("bomb", 0.9), "tap")
add(fr("plate", 0.25), "word"); add(fr("plate", 0.5), "lid"); add(fr("plate", 0.55), "burn")
add(fr("gas", 0.3), "burn"); add(fr("seal", 0.15), "done"); add(fr("seal", 0.5), "click")
add(fr("window", 0.1), "click"); add(fr("window", 0.35), "tap"); add(fr("window", 0.8), "word")
add(fr("weight", 0.45), "launch"); 
for i in range(5): add(fr("weight", 0.6 + i * 0.07), "tap")
add(fr("sink", 0.6), "word"); add(fr("sink", 0.62), "lid")
add(fr("truck", 0.1), "launch"); add(fr("truck", 0.3), "word"); add(fr("truck", 0.85), "word")
add(fr("high", 0.55), "word"); add(fr("spot", 0.5), "click"); add(fr("twin", 0.3), "launch"); add(fr("twin", 0.65), "word")
add(fr("extras", 0.05), "click"); add(fr("extras", 0.4), "strike"); add(fr("extras", 0.45), "strike"); add(fr("extras", 0.7), "click")
add(fr("beast", 0.05), "done"); add(fr("beast", 0.62), "word")
add(fr("orbi", 0.1), "tap"); add(fr("orbi", 0.55), "click"); add(fr("orbi", 0.7), "arrive")
add(fr("orbi2", 0.33), "word"); add(fr("orbi2", 0.6), "burn"); add(A["end"], "end")
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
