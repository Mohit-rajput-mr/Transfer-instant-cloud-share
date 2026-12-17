# Clean frames for the 3 thumbnails (1080x1920, no overlays, no brand): /tmp/bv/bin/python thumbs_render.py -> build/thumb_*.png
import os, sys
sys.argv = [sys.argv[0]]
import net as C, bpy
from mathutils import Vector as V
C.build(); T = {l["key"]: l["at"] for l in C.LINES}
ONLY = os.environ.get("THUMB")
def render(name):
    if ONLY and name not in ONLY.split(","): return
    C.render_to(os.path.join(C.OUT, f"thumb_{name}.png"), 1.0, 40)
def no_brand():
    for o in bpy.data.objects:
        if o.name.startswith(("r_poster", "dc_screen", "txt_OrbiTran")): o.hide_render = True
# 1. his phone playing the live game, held at the window (the phone big)
C.state(T["q_why"] + 1.0); no_brand(); C.phone_cam(0, 0, 1, 0.21, 0.21, 40, dy=-0.004); render("phone")
# 2. the sea-floor cable's cut end, glass threads glowing
C.state(T["a_ocean"] + 4.5); no_brand(); C.ocean_state(T["a_ocean"] + 4.5, xray=0.0, tips=1.0)
O = C.OCN; R_ = bpy.context.scene.render; R_.resolution_y = R_.resolution_x   # square, for the zoom bubble
C.look(O + V((0.088, -0.085, 0.062)), O + V((0.122, 0, 0.012)), 40); render("cable"); R_.resolution_y = 1920
O = C.OCN; C.look(O + V((-1.6, -1.3, 0.75)), O + V((-0.35, 0, 0.02)), 44); render("seafloor")
# 3. one glass thread with light pulses next to a hair, 1s and 0s
t = T["a_bits"] + 2.0; C.state(t); no_brand(); C.fibre_state(t, speed=8.0, bits=1.0, glow=1.0); C.FB["hair"].hide_render = False
for o in C.FB["d1"] + C.FB["d0"]: o.hide_render = True
F = C.FIB; C.look_up(F + V((-12, -34, 40)), F + V((8, 10, 2)), 52, V((1, 0, 0))); render("fibre")
