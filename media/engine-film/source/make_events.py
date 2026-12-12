# Light UI sounds for kit/synth.py (events.json): a soft whoosh on each cut and the end chord. All the engine's own
# sounds (every firing, the can, the piston demo, starter, fan) come from sfx.py → extra.wav, cued from the picture.
import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
ev = []; add = lambda t, k: ev.append({"t": round(t, 3), "k": k})
keys = [l["key"] for l in d["lines"]]
for k in keys[1:-1]:
    if k not in ("s2", "s3", "s4"): add(A[k], "move")     # the four strokes run as one shot: no whoosh between them
add(A["end"], "end")
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print(len(ev), "events", d["duration"])
