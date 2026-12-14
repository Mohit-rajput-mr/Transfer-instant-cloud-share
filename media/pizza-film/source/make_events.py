# events.json for kit/synth.py (music bed + voice) and cues.json for pizza_sfx.py (the film's own sounds).
# Times use the same formulas as story.js (vo/lines.json).
import json
d = json.load(open("vo/lines.json")); L = {l["key"]: l for l in d["lines"]}
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
ev = [{"t": round(at(k), 2), "k": "word"} for k in ("n10", "n13b", "n21")]
json.dump({"events": ev, "vo": {k: L[k]["at"] for k in L}, "duration": d["duration"]}, open("events.json", "w"), indent=1)
# the cue times come from story.js itself (window.TCUES, dumped by a headless load into tcues.json): one source of truth
T = json.load(open("tcues.json")); C = dict(T); C["slam"] = T["slam"] + 0.22; C["knock"] = T["cold"] + 0.7; C["duration"] = d["duration"]; C["n16"] = at("n16")
json.dump(C, open("cues.json", "w"), indent=1); print(len(ev), "events,", len(C), "cues")
