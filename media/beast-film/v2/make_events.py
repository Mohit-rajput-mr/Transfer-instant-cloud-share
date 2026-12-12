# events.json for kit/synth.py: a soft whoosh on every cut to a new beat, a hit on the title, the end sting. The film's own
# physical sounds are in beast_sfx.py (extra.wav), timed from ev_story.json (node evdump.cjs).
import json
d = json.load(open("vo/lines.json")); A = {l["key"]: l["at"] for l in d["lines"]}; EV = json.load(open("ev_story.json"))
ev = [{"t": round(A[k], 2), "k": "move"} for k in A if k not in ("hook", "end")]
ev += [{"t": round(EV["titleIn"], 2), "k": "word"}, {"t": round(A["end"], 2), "k": "end"}]
json.dump({"events": sorted(ev, key=lambda e: e["t"]), "vo": A, "duration": d["duration"]}, open("events.json", "w"), indent=1)
print(len(ev), "events")
