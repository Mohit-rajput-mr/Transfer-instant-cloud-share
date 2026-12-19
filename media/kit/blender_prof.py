# Measures the render cost along the film (one small still every 3.2 s, rs 0.35, 8 samples) and writes source/cost.json,
# which render-blender.yml uses ("balance": "cost.json") to give every one of the 20 shards the same amount of work.
# Re-run it whenever the timeline or a heavy scene changes, with NOTHING else running (other jobs skew the timings).
# Usage, inside a film's source/:  /tmp/bv/bin/python <film>.py probe kit/blender_prof.py      (~10 min for a 6-min film)
import time, json
seg = 3.2; n = int(DUR / seg) + 1; prof = []
for i in range(n):
    a = i * seg; b = min(DUR + 0.6, (i + 1) * seg); state((a + b) / 2)
    t0 = time.time(); render_to(os.path.join(OUT, "prof_tmp.png"), 0.35, 8); prof.append([round(a, 2), round(b, 2), round(time.time() - t0, 2)])
json.dump({"note": "seconds per still (rs 0.35, 8 samples) by film time; only the ratios matter", "profile": prof}, open(os.path.join(ROOT, "cost.json"), "w"), indent=0)
print("PROF DONE", len(prof), sum(p[2] for p in prof))
