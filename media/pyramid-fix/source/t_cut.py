from core import *; from giza import *
import time; reset_core(); make_camera(); t0=time.time(); cl = coll("CUT"); build_giza(cl, west_only=True, name="cz"); build_desert(cl, cut=True); build_cut(cl); print("built", time.time() - t0)
OUTD="/tmp/claude-0/s/755306860853/scratchpad/pyr/"; bpy.context.scene.view_settings.exposure = -0.3
world(0.4, 0, 0.75, 0.6, cam_rgb=(0.010,0.013,0.018), cam_mix=1.0, cam_light=1); set_haze(s=0.0, dens=0); sun_light("sun", (-0.70, 0.30, -0.55), 2.2, (1, 0.92, 0.82), cl, 1.0)
def shot(n, p, g, f): t1 = time.time(); look(p, g, f); render_to(OUTD + n, 0.5, 16); print(n, time.time() - t1)
mat_val(G["void"], 0.0); shot("ct0.png", (260, 90, 78), (0, 0, 50), 38)
mat_val(G["void"], 0.12); shot("ct1.png", (95, 45, 50), (0, 8, 42), 40)
