# Set-tuning server: srv.py <jobdir> <expr that builds>    (each .job file is python run inside the built scene)
import sys, os, time, glob, traceback
from room import *
import importlib
d, sets = sys.argv[1], sys.argv[2].split(","); start(); t0 = time.time()
S = bpy.context.scene; S.render.resolution_x, S.render.resolution_y = 1920, 1080
def shot(name, p, g, fov, rs=.5, smp=16): t = time.time(); look(p, g, fov); render_to(os.path.join(OUT, name + ".png"), rs, smp); log.write("%s %.1f s\n" % (name, time.time() - t)); log.flush()
for s in sets: exec(open(os.path.join(ROOT, "set_" + s + ".py")).read())
print("ready", round(time.time() - t0, 1), flush=True); open(os.path.join(d, "ready"), "w").close()
while True:
    for p in sorted(glob.glob(os.path.join(d, "*.job"))):
        q = p[:-4]; os.rename(p, q + ".run"); log = open(q + ".log", "w")
        try: exec(compile(open(q + ".run").read(), q, "exec"), globals())
        except Exception: log.write(traceback.format_exc())
        log.close(); os.rename(q + ".run", q + ".done")
    time.sleep(.2)
