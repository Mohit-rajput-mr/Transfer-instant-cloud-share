# "World's Most Secret Base: What Area 51 Was Really Hiding" - 16:9, Blender (bpy, Cycles). Facts: ../FACTS.md · shots: ../STORYBOARD.md
#   /tmp/bv/bin/python area51.py still t1,t2 [rs] [samples] · frames a b [rs] [samples] · serve <jobdir>
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extra import *
NOW = {"t": 0.0}; Q = {}
SETS = dict(MAPS=build_maps, HNG=None, DOORS=None, LAB=build_lab, TV=build_tv, SIL=build_sil, BAR=build_bar, TOY=build_toy, PIT=build_pit, FEN=build_fence, HEAT=build_heat, DEC=build_decoy, COURT=build_court, BASE=build_base, COV=build_covered, ATOM=build_atom)
STN += list(SETS) + ["TER", "MTN", "LAKE", "SCRUB", "F117", "F117N", "A12", "A12F", "MIG", "U2", "CONNY", "BEECH", "SAT", "BUL", "UFOS", "UFO1", "TOYP", "ROAD", "SUV", "GLOW", "PM1", "PM2", "PSEC", "PMIL", "PLAZ", "POWN", "PDOC"]
def build():
    import time; t0 = time.time(); start(); mats(); build_terrain(coll("TER"), coll("MTN"), (900, 3300)); build_desert(coll("LAKE"), coll("SCRUB")); AS.build_sky(); build_hangar(coll("HNG"), coll("DOORS")); build_jets(); build_ufos(); print("sets", round(time.time() - t0), "s", flush=True)
    for k, f in SETS.items():
        if f and (not ONLY or k in ONLY): f(coll(k)); print(k, round(time.time() - t0), "s", flush=True)
    for k, c in (("m1", "PM1"), ("m2", "PM2"), ("sec", "PSEC"), ("mil", "PMIL"), ("laz", "PLAZ"), ("own", "POWN"), ("doc", "PDOC")): Q[k] = avatar(k, "p" + k, coll(c), (0, 0, 0), 0)
    ob = [o for o in coll("PMIL").objects if o.type == "MESH"]; print("mil", [(o.name, [m.name for m in o.data.materials]) for o in ob]); uniform(ob); cap(ob[0]); dull(X["f117"].children[0], .10, .7)
    for m in bpy.data.materials: m.use_backface_culling = False
ONLY = [x for x in os.environ.get("ONLY", "").split(",") if x]
def stage(*n): show_only(*n)
def group(k): return lambda f: (GROUPS.append((k, f)), f)[1]
def w(k, word, n=0, frac=.5, d=-.12): return WW(k, word, n, frac) + d
def seq(t, s0, s1, *S):
    """Shots inside one line: (start, function(x0, x1))."""
    i = max([j for j, s in enumerate(S) if t >= s[0]] or [0]); S[i][1](S[i][0], S[i + 1][0] if i + 1 < len(S) else s1)
def cam(t, x, y, p0, p1, g0, g1=None, f0=40, f1=None, shake=0.0, sf=.5, lin_=.6):
    u = span(t, x, y); u = lerp(sm(u), u, lin_); p, g = V(p0).lerp(V(p1), u), V(g0).lerp(V(g1 or g0), u)
    if shake: p = p + shake * V((noise.noise(V((t * sf, 1, 0))), noise.noise(V((t * sf, 2, 0))), noise.noise(V((t * sf, 3, 0))))); g = g + shake * 1.3 * V((noise.noise(V((t * sf, 4, 0))), 0, noise.noise(V((t * sf, 5, 0)))))
    look(p, g, lerp(f0, f1 if f1 is not None else f0, u))
def dof(g, f=2.8): W_["dof"] = (V(g), f)
def pose(P, clip, t, **k): act(P, clip, t, **k)
def reset_state():
    vt(); EXP(0.0); moonlight(0); X["hday"].data.energy = 0; AS.SK["sun"].hide_render = True; AS.SK["sun"].light_linking.receiver_collection = None; setv(X["term"], "R", 1e4); setv(X["term"], "rim", 0); air_((.5, .6, .75), 38000, 0); doors(0); hlight(1); [setattr(o, "hide_render", False) for o in X.get("aliens", [])]; X.get("sunhi") and setattr(X["sunhi"], "hide_render", True)
exec(open(os.path.join(ROOT, "shots.py")).read())
exec(open(os.path.join(ROOT, "run.py")).read())
