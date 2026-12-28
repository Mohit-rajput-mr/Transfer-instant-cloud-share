from core import *; from robot import *; from stone import *
import sys
reset_core(); make_camera(); cl = coll("SH"); build_shaft(cl); build_door(cl); rb = coll("ROB"); build_robot(rb); world(0, 0, 1, 0.0); OUTD="/tmp/claude-0/s/755306860853/scratchpad/pyr/"
bpy.context.scene.view_settings.exposure = 0.6
def shot(n, p, g, f, up=None):
    look_up(p, g, f, up) if up else look(p, g, f); render_to(OUTD + n, 0.45, 20)
UP = (0, 0.637, 0.771)
shaft_open(False); pose_robot(YS - 0.72, 0.0, 1.0); pose_snake(-0.02)
shot("sh0.png", (0.02, YS - 0.36 + 0.10, 0.125), (0, YS, 0.10), 62)        # what the robot's camera sees
shaft_open(True); pose_robot(YS - 1.9, 0.45, 1.0); area_light("fill", (1.1, YS - 1.2, 0.9), (0, YS - 1.6, 0.1), 0.7, 3.0, (0.8, 0.88, 1.0), cl); shot("sh1.png", (0.75, YS - 1.55, 0.24), (0.0, YS - 1.62, 0.09), 34, UP)
shaft_open(False); pose_robot(YS - 1.2, 0.3, 0.0, led=0); pose_snake(0.0, light=0)
pl = point_light("in", (-0.03, YS + TS + 0.03, 0.15), 0.20, (1, .95, .9), cl, 0.004); shot("sh2.png", (-0.02, YS + TS + 0.012, 0.150), (0.03, YS + TS + 0.12, 0.0), 62)
