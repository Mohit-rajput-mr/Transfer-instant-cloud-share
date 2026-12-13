# events.json for kit/synth.py (soft whoosh on each new beat, hits on the pump counts, end sting) and cues.json for
# gas_sfx.py (the film's own physical sounds). Times come from the same formulas as story.js (vo/lines.json).
import json
d = json.load(open("vo/lines.json")); L = {l["key"]: l for l in d["lines"]}
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a
ev = [{"t": round(at(k), 2), "k": "move"} for k in L if k not in ("hook", "end", "more")]
ev += [{"t": round(at("more") + 0.3, 2), "k": "word"}, {"t": round(fr("more", 0.42), 2), "k": "word"}, {"t": round(fr("more", 0.66), 2), "k": "word"}]
ev += [{"t": round(fr("charge", 0.15) + 0.9, 2), "k": "click"}, {"t": round(end("charge"), 2), "k": "done"}, {"t": round(at("end"), 2), "k": "end"}]
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": {k: L[k]["at"] for k in L}, "duration": d["duration"]}, open("events.json", "w"), indent=1)
cues = {"stuck": fr("hook", 0.72), "pump": at("one") + 0.2, "flow": fr("meter", 0.12), "line": at("line"), "canopy": fr("canopy", 0.18),
        "store": fr("store", 0.2), "more": at("more"), "dust": at("dust"), "wash": at("wash") - 0.3, "washEnd": end("wash"), "chg": fr("charge", 0.15),
        "texas": at("texas"), "hat": fr("texas", 0.45), "pickup": fr("texas", 0.6), "endMeter": end("meter"), "duration": d["duration"]}
json.dump(cues, open("cues.json", "w"), indent=1)
print(len(ev), "events")
