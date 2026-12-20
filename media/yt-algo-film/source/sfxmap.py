# Probe for the sound design: run as `ytalgo.py probe sfxmap.py`. Samples state() every 0.04 s and writes
# vo/stations.json: which station is on screen when, and the centre of every colour flash (a cut).
import json as _j
_cur = []; _fl = []
_so = show_only
def show_only(*names):
    _cur[:] = list(names); _so(*names)
_ov0 = ov
def ov(kind, **kw):
    if kind == "fill": _fl.append(round(kw["t0"] + 9, 2))
    return _ov0(kind, **kw)
_seq = []; t = 0.0
while t < DUR:
    _cur[:] = []; state(t)
    s = _cur[0] if _cur else ""
    if not _seq or _seq[-1][0] != s: _seq.append([s, round(t, 2)])
    t += 0.04
_j.dump({"stations": _seq, "fills": sorted(set(_fl)), "dur": DUR}, open(os.path.join(ROOT, "vo", "stations.json"), "w"))
print("stations", len(_seq), "fills", len(set(_fl)))
