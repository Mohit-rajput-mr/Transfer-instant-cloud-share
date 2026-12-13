# events.json for kit/synth.py (music bed + voice) and cues.json for pizza_sfx.py (the film's own sounds).
# Times use the same formulas as story.js (vo/lines.json).
import json
d = json.load(open("vo/lines.json")); L = {l["key"]: l for l in d["lines"]}
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
ev = [{"t": round(at(k), 2), "k": "word"} for k in ("n10", "n13", "n21")]
json.dump({"events": ev, "vo": {k: L[k]["at"] for k in L}, "duration": d["duration"]}, open("events.json", "w"), indent=1)
flip = fr("n1", 0.86); C = {"open": fr("n1", 0.55), "pour": flip + 0.35, "cnt0": at("n4") + 0.6, "cnt1": at("n5") + 0.2, "flick": fr("n6", 0.55), "slam": at("n7") + 0.3 + 0.22,
     "sweep": fr("n7", 0.45), "shop": at("n8") - 0.15, "pourC": fr("n9", 0.18), "glint": fr("n9", 0.72), "drop": at("n13") + 0.55, "later": at("n14") - 0.1, "kick": at("n16") + 0.6,
     "dump": fr("n18", 0.6), "kneel": at("n19") + 0.1, "hold": fr("n20", 0.62), "sold": at("n22"), "flick2": fr("n23", 0.55), "knock": 0.5, "duration": d["duration"]}
json.dump(C, open("cues.json", "w"), indent=1); print(len(ev), "events")
