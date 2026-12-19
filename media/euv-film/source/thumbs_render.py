# Clean frames for the thumbnails (no overlays, no brand), in the cut's own shape, from each shot's own camera:
#   ASPECT=land /tmp/bv/bin/python thumbs_render.py   -> build/thumb_land_*.png (1920x1080)
#   ASPECT=port /tmp/bv/bin/python thumbs_render.py   -> build/thumb_port_*.png (1080x1920)
import os, sys
sys.argv = [sys.argv[0]]
import euv as C, bpy
C.build(); A = C.ASPECT; ONLY = os.environ.get("THUMB")
def no_brand():
    for o in bpy.data.objects:
        if o.name.startswith(("r_poster", "dc_screen", "txt_OrbiTran", "c_scr")): o.hide_render = True
from mathutils import Vector as V
def shot(name, t, cam=None):
    if ONLY and name not in ONLY.split(","): return
    C.state(t); no_brand()
    if cam: C.look(*cam)
    C.render_to(os.path.join(C.OUT, f"thumb_{A}_{name}.png"), 1.0, 48)
tm = C.WW("a_hit", "main", frac=0.55); tp = C.WW("a_hit", "first", frac=0.3)
sh = V((0, 0, 0)) if not C.LAND else V((-45, 0, 0))   # landscape: the flash on the right half, words on the left
shot("plasma", tm + 0.12, (V((-70, -300, 40)) + sh, V((15, 0, 0)) + sh, 30))
shot("drops", tp - 0.3, (V((-30, -95, 18)), V((0, 0, C.HT["drop"].location.z)), 30))
shot("machine", C.FR("a_machine", 0.5))
shot("wafer", C.FR("a_scan", 0.6))
shot("copper", C.FR("a_floors", 0.3))
print("thumbs rendered", A)
