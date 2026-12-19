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
for name, k, u in (("plasma", "a_hit", 0.75), ("machine", "a_mask", 0.35), ("wafer", "a_scan", 0.6), ("copper", "a_floors", 0.3), ("drops", "a_drops", 0.5)):
    if ONLY and name not in ONLY.split(","): continue
    C.state(C.FR(k, u)); no_brand(); C.render_to(os.path.join(C.OUT, f"thumb_{A}_{name}.png"), 1.0, 48)
print("thumbs rendered", A)
