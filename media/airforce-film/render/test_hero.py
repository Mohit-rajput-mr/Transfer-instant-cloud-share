import sys, os, math, time; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
sc = reset(); setup_render(sc, 540, 960, 32); sc.view_settings.exposure = -1.6
make_sky(sc, 30, 215)
ter = terrain(size=80000, n=420, base=-150)
af, ms = load_glb("af1.glb", M["af1_len"]); af.location = (-4300, 2700, 4650)
camera(sc, (-4300+85, 2700-95, 4650+22), (-4300-4, 2700+2, 4650+3), 34)
sc.render.filepath = "/tmp/claude-0/s/606568581550/scratchpad/hero1.png"
t0=time.time(); bpy.ops.render.render(write_still=True); print("RENDER", time.time()-t0)
