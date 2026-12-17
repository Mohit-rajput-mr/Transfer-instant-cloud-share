# Clean frames for the 3 thumbnails (1080x1920, no overlays, no logo): /tmp/bv/bin/python thumbs_render.py -> build/thumb_*.png
import os
import chip as C, bpy
from mathutils import Vector as V
C.build(); hk = C.HAND["keys"]; c, n, f, s_ = hk["c"], hk["n"], hk["f"], hk["s"]
def render(name): C.render_to(os.path.join(C.OUT, f"thumb_{name}.png"), 1.0, 48)
def open_chip():   # the chip in his palm with the lid off (die + memory stacks show; no maker's mark)
    C.state(194.2); C.PK["lid"].hide_render = True; C.PK["mark"].hide_render = True
C.state(4.0); cam = C.W_["cam"]; P, Rr, A = cam.location.copy(), cam.rotation_euler.copy(), cam.data.angle
render("sand")
open_chip(); cam.location, cam.rotation_euler, cam.data.angle = P, Rr, A; render("chip_same")            # same framing as the sand
open_chip(); C.look(c + n * 0.15 - f * 0.11 - s_ * 0.04, c + n * 0.01, 34); render("chip")
man = V((0.0, 0.0, 1.25)); C.state(2.0); C.look(man + V((0.3, -1.9, 0.05)), man + V((-0.05, 0, -0.02)), 34); render("man")
