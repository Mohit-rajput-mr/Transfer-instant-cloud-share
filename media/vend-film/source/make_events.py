# events.json for kit/synth.py (music bed + voice) and cues.json for vend_sfx.py (the film's own sounds).
# Cue times and every coin sound come from story.js itself (window.TCUES + window.SND, dumped headless into tcues.json).
import json
d = json.load(open("vo/lines.json")); L = {l["key"]: l for l in d["lines"]}
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
ev = [{"t": round(at(k), 2), "k": "word"} for k in ("n2", "n4", "n6", "n7", "n14", "n18")] + [{"t": round(at("mo"), 2), "k": "end"}]
json.dump({"events": ev, "vo": {k: L[k]["at"] for k in L}, "duration": d["duration"]}, open("events.json", "w"), indent=1)
X = json.load(open("tcues.json")); C = dict(X["T"]); C["duration"] = d["duration"]; C["snd"] = X["SND"]
for k in ("n13", "n14", "n15", "n17", "n18", "mo"): C[k] = at(k)
C["val_ok"] = fr("n15", 0.6)
json.dump(C, open("cues.json", "w"), indent=1); print(len(ev), "events,", len(C["snd"]), "coin sounds")
