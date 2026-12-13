# Light UI sounds for kit/synth.py (events.json): a soft whoosh on each cut and the end chord. The mouse's own sounds
# (switch snaps, wheel ticks, shutter, blips, ball) come from sfx.py → extra.wav, cued from the picture.
import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}
ev = []; add = lambda t, k: ev.append({"t": round(t, 3), "k": k})
for k in [l["key"] for l in d["lines"]][1:-1]: add(A[k], "move")
add(A["end"], "end")
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print(len(ev), "events", d["duration"])
