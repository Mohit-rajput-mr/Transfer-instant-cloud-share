from core import *; from giza import *
reset_core(); make_camera(); cl = coll("GZ"); import time; t0 = time.time(); MM=build_giza(cl); neighbours(cl, MM); build_desert(cl); print("built", time.time() - t0)
OUTD="/tmp/claude-0/s/755306860853/scratchpad/pyr/"; bpy.context.scene.view_settings.exposure = -0.5
world(0.4, 0, 0, 1.0); set_haze((0.62,0.60,0.58),0.9); sun_light("sun", (-0.62, 0.50, -0.42), 3.6, (1, 0.90, 0.76), cl, 0.6)
def shot(n, p, g, f): t1 = time.time(); look(p, g, f); render_to(OUTD + n, 0.5, 16); print(n, time.time() - t1)
shot("gz0.png", (300, 210, 16), (-60, -60, 48), 40)
shot("gz1.png", (24, 128, 3.2), (4, 90, 34), 46)
shot("gz2.png", (250, 330, 190), (0, 0, 45), 36)
