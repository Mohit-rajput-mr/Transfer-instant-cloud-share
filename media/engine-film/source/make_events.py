import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; D = {l["key"]: l["dur"] for l in d["lines"]}
fr = lambda k, a: A[k] + D[k] * a
ev = []; add = lambda t, k: ev.append({"t": round(t, 2), "k": k})
keys = [l["key"] for l in d["lines"]]
for k in keys[1:-1]: add(A[k], "move")
add(fr("hook", 0.12), "word"); add(fr("hook", 0.86), "strike")
# the can: the drop, the bang (timed exactly as story.js: drop 0.2 → bang 0.36)
add(fr("can", 0.2), "tap"); add(fr("can", 0.36), "word"); add(fr("can", 0.36), "lid")
# piston: a blast every 1.6 s from 0.3 of the line
t = fr("piston", 0.3)
while t < A["crank"] - 0.2: add(t, "strike"); t += 1.6
add(fr("crank", 0.25), "click"); add(fr("crank", 0.62), "click"); add(fr("crank", 0.4), "word")
add(fr("valves", 0.35), "click"); add(fr("valves", 0.55), "click")
add(fr("cam", 0.12), "click"); add(fr("cam", 0.5), "click"); add(fr("cam", 0.6), "click")
add(A["s1"] + 0.1, "tap"); add(A["s2"] + 0.1, "tap"); add(A["s3"] + 0.05, "word"); add(A["s3"] + 0.05, "strike"); add(A["s4"] + 0.1, "tap"); add(fr("s4", 0.8), "done")
add(fr("spark", 0.05), "click"); add(fr("spark", 0.4), "launch"); add(fr("spark", 0.85), "arrive")
add(fr("four", 0.62), "click"); add(fr("fly", 0.3), "click")
add(fr("fuel", 0.02), "click"); add(fr("fuel", 0.38), "click"); add(fr("fuel", 0.68), "done")
add(fr("throttle", 0.25), "tap"); add(fr("throttle", 0.62), "word")
add(fr("heat", 0.02), "launch"); add(fr("heat", 0.3), "word"); add(fr("heat", 0.62), "click")
add(fr("oil", 0.3), "click"); add(fr("oil", 0.58), "click")
add(fr("exhaust", 0.08), "click"); add(fr("exhaust", 0.6), "click")
add(fr("start", 0.3), "launch"); add(fr("start", 0.66), "click"); add(fr("start", 0.78), "click")
add(fr("count", 0.5), "click"); add(fr("count", 0.75), "word")
add(fr("waste", 0.1), "launch"); add(fr("waste", 0.55), "done")
add(A["orbi"], "word"); add(fr("orbi", 0.3), "lid")
for w in range(4): add(fr("orbi", 0.55) + w * 0.65, "launch"); add(fr("orbi", 0.55) + w * 0.65 + 0.9, "arrive")
add(fr("orbi2", 0.05), "click"); add(fr("orbi2", 0.2), "strike"); add(fr("orbi2", 0.55), "launch"); add(fr("orbi2", 0.55) + 0.9, "arrive"); add(fr("orbi2", 0.8), "burn")
add(A["end"], "end")
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print(len(ev), "events", d["duration"])
