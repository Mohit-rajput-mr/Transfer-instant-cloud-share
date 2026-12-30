from sets2 import *
cs = {k: coll(k) for k in ("FLOOD", "TUN", "TAB", "INS")}; build_flood(cs["FLOOD"]); build_tunnel(cs["TUN"]); build_table(cs["TAB"]); build_inside(cs["INS"])
def only(k): [setattr(v, "hide_render", n != k) for n, v in cs.items()]
