# Copyright check (owner 2026-12-07): how much of our voice script is word-for-word from the reference transcript.
# A line counts as copied when ≥60% of its words sit in 5-word runs that also appear in the reference. Run from media/: python3 kit/script_copy_check.py
import json, re, sys, difflib, glob
def words(s): return re.findall(r"[a-z0-9']+", s.lower())
def strings(o):
    if isinstance(o, str): yield o
    elif isinstance(o, dict):
        for k, v in o.items():
            if k in ("emo","voice","exag","cfg","speed","file","id","key"): continue
            yield from strings(v)
    elif isinstance(o, list):
        for v in o: yield from strings(v)
films = {"usbtape":"usb-tape-film/source/script.json","absurd":"absurd-film/source/script.json","blackout":"blackout-film/source/script.json","blood":"blood-film/source/script.json",
 "chicken":"chicken-film/source/script.json","chocolate":"chocolate-film/source/script.json","gotthard":"gotthard-film/v2/script.json",
 "hamster":"hamster-film/source/script.json","jokeguns":"jokeguns-film/source/script.json","beachhole":"beachhole-film/source/script.json",
 "splinter":"splinter-film/source/script.json","stitches":"stitches-film/source/script.json","sand-chip":"sand-chip-film/source/script.json",
 "f35":"f35-helmet-film/source/script.json","trauma":"trauma-film/source/script.json"}
import os
for f, p in films.items():
    if not os.path.exists(p): p = glob.glob(f"{f}*-film/source/script.json") or glob.glob(f"{f}*/source/script.json"); p = p[0] if p else None
    d = p.split("/")[0]; ref = open(f"{d}/reference/transcript.txt").read().split("\n",1)[-1]
    ours = [s for s in strings(json.load(open(p))) if len(words(s)) >= 4]
    R = words(ref); N = 5; rg = {tuple(R[i:i+N]) for i in range(len(R)-N+1)}
    tot = cov = 0; same = []
    for s in ours:
        W = words(s); hit = [False]*len(W)
        for i in range(len(W)-N+1):
            if tuple(W[i:i+N]) in rg: hit[i:i+N] = [True]*N
        tot += len(W); cov += sum(hit)
        if len(W) and sum(hit)/len(W) >= 0.6: same.append(s)
    print(f"{f:10s} ref {len(R):4d} words | ours {tot:4d} words | copied word-for-word {100*cov/max(tot,1):3.0f}% | lines ≥60% copied: {len(same)}/{len(ours)}")
    for s in same[:3]: print("      e.g.", s[:110])
