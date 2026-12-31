# After new lines were put into a finished film: tune the pause before each old line so it moves by whole frames (its old pictures are reused).
#   python3 mkgap.py <lines.json of the finished film>      writes gaps.json; run mkvo.py land before and after
import json, sys
O = {l["key"]: l["at"] for l in json.load(open(sys.argv[1]))["lines"]}; N = json.load(open("vo/lines.json"))["lines"]; SC = {l["key"]: l["gap"] for l in json.load(open("script.json"))}; import os
G = json.load(open("gaps.json")) if os.path.exists("gaps.json") else {}; g = G.setdefault("land", {}); O["e_half"] = O["e_dose"] + 4.70; at = N[0]["at"]; g["e_dose"] = .36
for a, b in zip(N, N[1:]):
    at += a["dur"]; gap = g.get(a["key"], SC[a["key"]])
    if b["key"] in O and a["key"] not in O: d = at + gap - O[b["key"]]; gap += round(d / .04) * .04 - d; g[a["key"]] = round(gap, 5)
    at += gap
json.dump(G, open("gaps.json", "w"), indent=1); print(g)
