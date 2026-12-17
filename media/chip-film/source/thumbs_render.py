# Clean frames for the 3 thumbnails (1080x1920, no overlays): /tmp/bv/bin/python thumbs_render.py -> build/thumb_*.png
import sys, os; sys.argv = [sys.argv[0], "none"]
import chip as C, bpy
from mathutils import Vector as V
C.build(); hk = C.HAND["keys"]; c, n, f, s_ = hk["c"], hk["n"], hk["f"], hk["s"]
T = {l["key"]: C.at(l["key"]) for l in C.LINES}
def shot(name, t, cam=None):
    C.state(t)
    if cam: C.look(*cam)
    C.render_to(os.path.join(C.OUT, f"thumb_{name}.png"), 1.0, 48)
shot("chip", 194.2, (c + n * 0.15 - f * 0.11 - s_ * 0.04, c + n * 0.01, 36))      # the chip resting on the sand in his palm
shot("sand", 4.0)                                                                    # the handful of sand
shot("pkg", T["dies"] + 6.6)                                                         # the finished package
man = V((0.0, 0.0, 1.25)); shot("man", 2.0, (man + V((0.3, -1.9, 0.05)), man + V((-0.05, 0, -0.02)), 34))   # him, holding it out
