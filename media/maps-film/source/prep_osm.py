# Turns the OpenStreetMap download (osm/sf.json buildings + roads, osm/parts.json building parts / multipolygons) of
# downtown San Francisco into city.json in local metres (x east, y north, origin 37.786 N, -122.4025 E).
# Data © OpenStreetMap contributors (ODbL). Usage: python3 prep_osm.py
import json, math
LAT0, LON0 = 37.786, -122.4025
KX = math.cos(math.radians(LAT0)) * 111320.0; KY = 110540.0
def P(n): return (round((n["lon"] - LON0) * KX, 1), round((n["lat"] - LAT0) * KY, 1))
nodes, ways, rels = {}, {}, []
for f in ("osm/sf.json", "osm/parts.json"):
    for e in json.load(open(f))["elements"]:
        if e["type"] == "node": nodes[e["id"]] = e
        elif e["type"] == "way":
            if "tags" in e or e["id"] not in ways: ways[e["id"]] = e
        else: rels.append(e)
def num(s):
    try: return float(str(s).replace("m", "").replace("'", "").split(";")[0].split()[0])
    except Exception: return None
def height(tg):
    h = num(tg.get("height")); lv = num(tg.get("building:levels"))
    if h is None and lv is not None: h = lv * 3.6 + (0 if "building:part" in tg else 1.5)
    mh = num(tg.get("min_height")); ml = num(tg.get("building:min_level"))
    if mh is None and ml is not None: mh = ml * 3.6
    return h, mh or 0.0
def ring(ids):
    pts = [P(nodes[i]) for i in ids if i in nodes]
    if len(pts) > 3 and pts[0] == pts[-1]: pts = pts[:-1]
    return pts if len(pts) >= 3 else None
def area(r): return 0.5 * abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r))))
def join(wids):
    """Chain open member ways of a multipolygon into closed rings."""
    segs = [list(ways[w]["nodes"]) for w in wids if w in ways]; out = []
    while segs:
        cur = segs.pop(0)
        while cur[0] != cur[-1]:
            for i, s in enumerate(segs):
                if s[0] == cur[-1]: cur += s[1:]; segs.pop(i); break
                if s[-1] == cur[-1]: cur += s[::-1][1:]; segs.pop(i); break
            else: break
        if cur[0] == cur[-1]: out.append(cur)
    return out
B = []   # [ring, h, min_h, kind ("b" outline / "p" part), roof, colour tag]
def add(r, tg, kind):
    if not r or area(r) < 12: return
    h, mh = height(tg)
    B.append(dict(r=r, h=h, mh=mh, k=kind, roof=tg.get("roof:shape", ""), c=tg.get("building:colour", tg.get("colour", "")), n=tg.get("name", "")))
for w in ways.values():
    tg = w.get("tags", {})
    if "building:part" in tg and tg.get("building:part") != "no": add(ring(w["nodes"]), tg, "p")
    elif "building" in tg: add(ring(w["nodes"]), tg, "b")
for r_ in rels:
    tg = r_.get("tags", {})
    if not ("building" in tg or "building:part" in tg): continue
    outers = [m["ref"] for m in r_.get("members", []) if m["type"] == "way" and m.get("role", "outer") in ("outer", "")]
    for rg in join(outers): add(ring(rg), tg, "p" if "building:part" in tg else "b")
# an outline that holds building parts is drawn by its parts only
def inside(pt, r):
    x, y = pt; c = False
    for i in range(len(r)):
        (x1, y1), (x2, y2) = r[i - 1], r[i]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c
parts = [b for b in B if b["k"] == "p"]
pc = [(sum(p[0] for p in b["r"]) / len(b["r"]), sum(p[1] for p in b["r"]) / len(b["r"])) for b in parts]
keep = []
for b in B:
    if b["k"] == "b":
        xs = [p[0] for p in b["r"]]; ys = [p[1] for p in b["r"]]
        if any(min(xs) <= c[0] <= max(xs) and min(ys) <= c[1] <= max(ys) and inside(c, b["r"]) for c in pc): continue
    keep.append(b)
DRIVE = {"motorway": 4, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2, "residential": 1, "unclassified": 1,
         "motorway_link": 1, "trunk_link": 1, "primary_link": 1, "secondary_link": 1, "tertiary_link": 1}
R = []
for w in ways.values():
    tg = w.get("tags", {}); c = tg.get("highway")
    if c not in DRIVE: continue
    ids = [i for i in w["nodes"] if i in nodes]
    if len(ids) < 2: continue
    lanes = num(tg.get("lanes")) or DRIVE[c] * (1 if tg.get("oneway") == "yes" else 2)
    lay = int(num(tg.get("layer")) or 0); br = tg.get("bridge") in ("yes", "viaduct")
    z0 = 7.0 * lay if lay > 0 else (6.5 if br else (-6.0 if tg.get("tunnel") == "yes" else 0.0))
    R.append(dict(ids=ids, p=[P(nodes[i]) for i in ids], c=c, lanes=int(min(lanes, 6)), ow=tg.get("oneway") == "yes", br=br,
                  lay=lay, z0=z0, n=tg.get("name", ""), ref=tg.get("ref", ""), id=w["id"]))
# heights: elevated / sunken roads keep their level; a road that is level 0 itself but joins an elevated road at an end
# (a ramp) slopes from that end's height to the other end's (two passes so ramp chains settle)
nz = {}
for r in R:
    if r["z0"] != 0:
        for i in r["ids"]: nz[i] = r["z0"] if abs(r["z0"]) > abs(nz.get(i, 0)) else nz[i]
for _ in range(3):
    for r in R:
        if r["z0"] != 0: continue
        za, zb = nz.get(r["ids"][0], 0.0), nz.get(r["ids"][-1], 0.0)
        if za == 0 and zb == 0: continue
        if r["c"].endswith("_link") or r["c"] in ("motorway", "trunk"):
            L_ = [0.0]
            for (x1, y1), (x2, y2) in zip(r["p"], r["p"][1:]): L_.append(L_[-1] + math.hypot(x2 - x1, y2 - y1))
            r["zs"] = [round(za + (zb - za) * l / max(L_[-1], 1e-6), 2) for l in L_]
for r in R:
    if "zs" not in r: r["zs"] = [r["z0"]] * len(r["p"])
    for i, z in zip(r["ids"], r["zs"]):
        if z != 0 and nz.get(i, 0) == 0: nz[i] = z
# chains for the cars: follow a way into the next one with the same name / ref (or the only continuation)
starts = {}
for k, r in enumerate(R): starts.setdefault(r["ids"][0], []).append(k)
used = set(); CH = []
for k, r in enumerate(R):
    if k in used: continue
    ch = [k]; used.add(k); cur = r
    while True:
        nxt = [j for j in starts.get(cur["ids"][-1], []) if j not in used and (R[j]["n"] == cur["n"] and R[j]["ref"] == cur["ref"])]
        if not nxt: break
        used.add(nxt[0]); ch.append(nxt[0]); cur = R[nxt[0]]
    CH.append(ch)
for r in R: del r["ids"]
json.dump(dict(origin=[LAT0, LON0], credit="© OpenStreetMap contributors, ODbL", b=keep, r=R, ch=CH), open("city.json", "w"), separators=(",", ":"))
nh = sum(1 for b in keep if b["h"] is not None)
print("buildings", len(keep), "with height", nh, "parts", len(parts), "roads", len(R))
import os; print(os.path.getsize("city.json") // 1024, "KB")
