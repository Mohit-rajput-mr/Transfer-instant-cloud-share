# Clean frames for the thumbnails (no overlays, no brand), in the cut's own shape:
#   ASPECT=land /tmp/bv/bin/python thumbs_render.py   -> build/thumb_land_*.png (1920x1080)
#   ASPECT=port /tmp/bv/bin/python thumbs_render.py   -> build/thumb_port_*.png (1080x1920)
import os, sys
sys.argv = [sys.argv[0]]
import ai as C, bpy
from mathutils import Vector as V
C.build(); A = C.ASPECT; ONLY = os.environ.get("THUMB")
def render(name):
    if ONLY and name not in ONLY.split(","): return
    C.render_to(os.path.join(C.OUT, f"thumb_{A}_{name}.png"), 1.0, 48)
def no_brand():
    for o in bpy.data.objects:
        if o.name.startswith(("r_poster", "dc_screen", "txt_OrbiTran", "c_scr")): o.hide_render = True
def at(k, u): return C.FR(k, u)
# 1. a germ lying on a field of transistors
C.state(at("a_giant", 0.8)); no_brand()
N_ = C.NANO; g = N_ + V((1100, 1200, 300)); d1 = V((-200, -3800, 2700)); C.look(g + d1 * (0.62 if C.LAND else 0.8), g + V((0, 0, -120)), 45); render("germ")
# 2. the ENIAC room, tubes glowing
C.state(at("a_eniac", 0.3)); no_brand(); E_ = C.ENI
C.look(E_ + V((-4.3, -5.6, 1.6)), E_ + V((-4.3, 3.0, 1.35)), 64 if C.LAND else 70); render("eniac")
# 3. today's chip (package, no mark), for the bubble
C.state(at("a_count2", 0.95)); no_brand(); K = C.PKG
C.look(K + V((0.05, -0.11, 0.09)), K + V((0, 0, 0.002)), 36); render("chip")
# 4. one bulb, lit
C.state(at("a_bulb", 0.75)); no_brand(); c3 = C.BU["bulbs"][3]["c"] + V((0, 0, 0.1)); C.set_bulb(C.BU["bulbs"][3], 0.45)
sh = V((-0.085, 0, 0)) if C.LAND else V((0, 0, 0))   # landscape: the bulb on the right third, the words on the left
C.look(c3 + V((-0.07, -0.33, 0.08)) + sh, c3 + V((0, 0, -0.005)) + sh, 34 if C.LAND else 40); render("bulb")
# 5. the AI chip's thousands of cores, lit
C.state(at("a_parallel", 0.75)); no_brand(); render("cores")
print("thumbs rendered", A)
